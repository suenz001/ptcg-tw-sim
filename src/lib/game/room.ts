/**
 * Firestore 房間管理（v2.269 重構：座位制 lobby）
 *
 * 路徑：rooms/{roomCode}  （4 碼大寫房號）
 *
 * Schema v2（2026-04-29 起）：
 *   roomName: string                          ← 房間名稱
 *   hostUid / hostName                        ← 房主（建房者；維持房權只用於關房）
 *   status: 'lobby' | 'playing' | 'ended'
 *   seats: Seat[10]                           ← [p1, p2, spectator×8]
 *   gameState: GameState | null
 *   schemaVersion: 2                          ← v2.269 起；v1 舊房間應由 UI 顯示「不相容」並強制離開
 *   createdAt / updatedAt
 *
 * Seat：
 *   role: 'p1' | 'p2' | 'spectator'
 *   uid: string | null                        ← null = 空位
 *   name: string | null
 *   deckEntries: DeckEntry[] | null           ← p1/p2 才會用；spectator 永遠 null
 *   ready: boolean                            ← 只 p1/p2 有意義；spectator 永遠 false
 *
 * 雙方 P1/P2 都 ready 時，P1 或 P2 任一 client 都可觸發 startGame（status 從 lobby → playing）。
 * v2.72 起 startGame 用 Firestore runTransaction，內部 read-then-write 確保只有一方寫入 gameState；
 * 解決 host (P1) 關瀏覽器後 P2 卡死的殭屍房間 bug。
 */

import { db, auth } from '$lib/firebase';
import {
  doc, setDoc, updateDoc, onSnapshot, getDoc, getDocs, serverTimestamp,
  collection, query, where, limit, orderBy, addDoc, deleteDoc, deleteField,
  runTransaction,
} from 'firebase/firestore';
import type { GameState } from './types';
import type { Card } from '$lib/cards/types';
// v4.60 checkAndAcceptRestart transaction calls createGame internally
import { agreedReplayShare } from './replay-policy';
import { createGame } from './engine';
import { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）
import { gameClockNow } from './server-clock';   // ⭐v6.565 棄權／離開的終局紀錄也蓋遊戲時鐘（計時器用它當對局結束時刻；leaf，無循環）
import { shouldSkipStalePush, mergeForSetupPush } from './sync-guards';  // v5.465：pushGameState 終態/防舊守衛（鏡射 Oracle）；v6.309 setup 推送端合併（鏡射 Oracle）

export type DeckEntry = { cardId: string; count: number };

export type SeatRole = 'p1' | 'p2' | 'spectator';

export interface Seat {
  role: SeatRole;
  uid: string | null;
  /**
   * v4.961：玩家 sign-in email（若 firebase auth.currentUser.email 有值）。
   *   - null = anonymous user 或舊版房間（v4.961 前建立的）
   *   - 用於 admin 追蹤玩家身份；client UI 不直接顯示此欄位
   */
  email?: string | null;
  name: string | null;
  deckEntries: DeckEntry[] | null;
  /**
   * v6.267 套牌戰績：這個座位目前選用的牌組 id（＝`Deck.id`，client 端的穩定 UUID）。
   *   - undefined / null ＝ 沒有選牌組、或是 v6.267 之前建立的房間（舊房不回填）。
   *   - 伺服器 `/api/match-result` 會從房間 seat 把它補進 matchRecords，
   *     `GET /api/deck-stats?deckId=` 才查得到這副牌的勝率。
   *   ⚠⚠ **只能寫入、不改變 `Deck.id` 的產生方式**（`crypto.randomUUID()`）——
   *     「戰績跟著這副牌走」整個建立在那個 id 不會變之上。
   *   ⚠ 座位被清空／換人坐時**必須一起清掉**，否則新玩家的對局會被記到前一位
   *     玩家的牌組上（見下方所有 `deckEntries: null, deckId: null` 的地方）。
   */
  deckId?: string | null;
  ready: boolean;
  /** 本局準備時同意對手在復盤查看隱藏牌。舊版未送出時視為未同意。 */
  replayShare?: boolean;
  /** v3.75：本玩家在贏擲幣時希望先攻 / 後攻 / 隨機（對手看不到自己選什麼）。
   *  預設 'random' — 等同舊版行為。 */
  firstChoicePreference?: 'random' | 'first' | 'second' | 'opponent';
}

export interface RoomData {
  roomName: string;
  hostUid: string;
  hostName: string;
  status: 'lobby' | 'playing' | 'ended';
  seats: Seat[];
  /**
   * v2.46：去重的房內成員 uid 列表（從 seats 自動推導）。
   * Firestore rules 無法直接迭代 array of objects 來檢查 seat[i].uid，
   * 故維護這個 flat 列表給 rules 用 `request.auth.uid in memberUids` 判斷。
   * 任何寫入 seats 的地方都必須同時更新此欄位（用 computeMemberUids 工具）。
   */
  memberUids: string[];
  gameState: GameState | null;
  schemaVersion: number;
  createdAt?: unknown;
  updatedAt?: unknown;
  /**
   * v2.73 心跳機制：每個座位玩家 client 每 15s 更新自己那格時間戳；
   * 沒在房內的玩家不會更新 → 對手 lastSeenAt 老舊代表離線；
   * room.updatedAt 也會被 heartbeat bump，所以 updatedAt > 5min 即代表整房沒人活著。
   */
  heartbeats?: { [seatIdx: number]: unknown };
  /**
   * v3.96 再來一局對稱設計：對戰結束後雙方各自獨立點按鈕，都點了自動重置房間。
   *   - rematchReady[0]: P1 是否已按下「再來一局」
   *   - rematchReady[1]: P2 是否已按下「再來一局」
   * 任一方 client 在 handleRoomUpdate 偵測到雙方都 true → 觸發 checkAndAcceptRematch
   *   （firestore transaction 確保只執行一次）→ 重置房間到 lobby 狀態。
   * （v3.95 的 rematchRequest 已廢棄改用此 schema — v3.96 取代）
   */
  rematchReady?: { [seatIdx: number]: boolean };
  /**
   * v3.992 觀戰開關（P1/P2 可改）：true / undefined → 對戰進行中時允許觀戰加入；
   * false → 此房對戰中不對外顯示在「對戰中房間」列表，spectator 也不能新加入。
   * 注意：lobby 階段不受此欄位影響（lobby 永遠公開供 P1/P2 加入；spectator 也可在 lobby 入坐）。
   */
  spectatorsAllowed?: boolean;
  // v4.60 propose-restart symmetric flow
  restartProposed?: { [seatIdx: number]: boolean };
  restartProposedAt?: number;
  restartProposalCount?: number;
  restartRejectedAt?: number;
  /** ⭐v6.582 這次重開提議是「認輸並提議重新開局」⇒ 認輸的座位（0/1）；一般提議為 null／缺席 */
  restartConcededBy?: number | null;
  // v5.180 propose-return-to-room symmetric flow (回房間選牌組)
  returnRoomProposed?: { [seatIdx: number]: boolean };
  returnRoomProposedAt?: number;
  returnRoomProposalCount?: number;
  returnRoomRejectedAt?: number;
  /**
   * v4.75 練習模式：host 開房時可勾選「允許悔棋」(預設 false)。
   * 雙方都在此房 = 雙方都同意此房為練習房。對戰中可請求悔棋（對手同意制）。
   * Immutable — 開房後不能改（避免戰鬥中切換造成 state 混亂）。
   */
  allowUndo?: boolean;
  /**
   * v5.329 房主可設定「對手閒置多久判定獲勝」秒數（60~300，30 秒一格，預設 180 = 3 分鐘）。
   *   房內 setIdleTimeout 寫入；雙方 client 讀同一欄位當門檻。undefined → fallback 180。
   */
  idleTimeoutSec?: number;
  /** v5.003：私密房旗標 — undefined 或 true = 公開（顯示在大廳列表）；
   *  false = 私密（不出現在 subscribeOpenRooms 結果，只能透過房號加入）。 */
  visible?: boolean;
  autoMatch?: boolean;   // ⭐v6.645 自動配對開的房（等待中不列在大廳）
  /**
   * v4.75 悔棋請求（runtime negotiation state）。
   * - fromSeatIdx: 發起方座位 (0=P1, 1=P2)
   * - actionDesc: 對方上一手描述（給被請求方 modal 看「對方要悔什麼動作」）
   * - status: 'pending'=等待中、'agreed'=同意、'rejected'=拒絕
   * 流程：requester 設 pending → opponent 設 agreed/rejected → requester 處理後 clear
   */
  undoRequest?: {
    fromSeatIdx: number;
    actionDesc: string;
    status: 'pending' | 'agreed' | 'rejected';
    /** ⭐v6.321 發起時的 game.id（舊 client 不帶；對手端只在同一局顯示 modal） */
    gameId?: string;
  };
  /**
   * v5.390 悔棋一次性標記：發起方同意悔棋後用 pushUndoRollback 寫入 rollback 狀態時 bump 此時間戳。
   *   對手端 handleRoomUpdate 偵測到此值遞增 → 無條件套用該（log 較短的）rollback 狀態一次，
   *   繞過收端 stale guard（否則倒退狀態被當舊封包擋掉 → 毀棋失效）。
   */
  lastUndoApplyAt?: number;
}

export interface Room extends RoomData {
  roomId: string;
}

export const SEAT_LAYOUT_VERSION = 2;
export const TOTAL_SEATS = 10;
export const SPECTATOR_SEATS = 8;

// ── 工具 ─────────────────────────────────────────────────────────────────────

/** 產生 4 碼房號（排除易混淆字符 0/O/I/1） */
export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function emptySeats(): Seat[] {
  const seats: Seat[] = [
    { role: 'p1', uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const },
    { role: 'p2', uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const },
  ];
  for (let i = 0; i < SPECTATOR_SEATS; i++) {
    seats.push({ role: 'spectator', uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const });
  }
  return seats;
}

/**
 * v2.46：從 seats 推導 memberUids（去重 + 過濾 null）。
 * Firestore rules 用此欄位做成員驗證。
 */
function computeMemberUids(seats: Seat[]): string[] {
  const set = new Set<string>();
  for (const s of seats) {
    if (s.uid) set.add(s.uid);
  }
  return Array.from(set);
}

/** 找出 seats 中 uid 對應的座位索引；找不到回 -1 */
export function findMySeatIdx(seats: Seat[], uid: string | null): number {
  if (!uid) return -1;
  for (let i = 0; i < seats.length; i++) {
    if (seats[i].uid === uid) return i;
  }
  return -1;
}

/** 計算 entries 加總張數（entries 是「種類」，不是「總張數」） */
export function countDeckCards(entries: DeckEntry[] | null | undefined): number {
  if (!entries) return 0;
  return entries.reduce((sum, e) => sum + (e.count ?? 0), 0);
}

/** 雙方 P1/P2 都坐人且 ready 時為 true */
export function bothPlayersReady(seats: Seat[]): boolean {
  const p1 = seats[0], p2 = seats[1];
  return !!(p1.uid && p2.uid && p1.ready && p2.ready
    && countDeckCards(p1.deckEntries) === 60
    && countDeckCards(p2.deckEntries) === 60);
}

// ── CRUD ─────────────────────────────────────────────────────────────────────

/** 建立新房間（host 預設坐 P1，無牌組、未準備）；回傳房號
 *  v5.003: visible 預設 true（公開房，出現在大廳列表）；false = 私密房 */
export async function createRoom(
  roomName: string,
  hostName: string,
  allowUndo: boolean = false,  // v4.75 練習模式：host 開房時可勾選
  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）
  extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const code = generateRoomCode();
  const seats = emptySeats();
  // host 預設坐 P1
  // v4.961：寫入 sign-in email（若有），admin 用此欄位追蹤玩家
  const myEmail = auth.currentUser?.email ?? null;
  seats[0] = { role: 'p1', uid, email: myEmail, name: hostName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };

  const data: RoomData = {
    roomName: roomName.trim() || `${hostName} 的房間`,
    hostUid: uid,
    hostName,
    status: 'lobby',
    seats,
    memberUids: computeMemberUids(seats), // v2.46
    gameState: null,
    schemaVersion: SEAT_LAYOUT_VERSION,
    // v4.75：練習房旗標（預設 false = 標準房，不可悔棋）
    ...(allowUndo ? { allowUndo: true } : {}),
    // v5.003：私密房旗標（預設 true = 公開，只在 false 時寫入省 doc 大小）
    ...(visible === false ? { visible: false } : {}),
    ...(extra?.autoMatch === true ? { autoMatch: true } : {}),   // ⭐v6.645
  };
  await setDoc(doc(db, 'rooms', code), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return code;
}

/** Guest 加入房間 — 預設坐第一個空 spectator 位 */
export async function joinRoom(
  roomCode: string,
  guestName: string,
  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳
  _exp?: { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } },
): Promise<Room & { own?: SeatOwn; fresh?: boolean }> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const ref = doc(db, 'rooms', roomCode.toUpperCase().trim());
  const snap = await getDoc(ref);

  if (!snap.exists()) throw new Error('找不到房間，請確認房號');
  const data = snap.data() as Partial<RoomData>;
  if ((data.schemaVersion ?? 1) < SEAT_LAYOUT_VERSION) {
    throw new Error('此房間是舊版本，請對方建立新房間');
  }
  // v3.992：允許 status='playing' 房間加入觀戰（前提：spectatorsAllowed !== false）
  if (data.status === 'ended') throw new Error('此房對戰已結束');
  // ⭐v6.525：自己本來就坐在這間房 ⇒ 不受「未開放觀戰」限制（與 room-oracle.ts 同步）
  if (data.status === 'playing' && data.spectatorsAllowed === false && findMySeatIdx((data.seats ?? []) as Seat[], uid) < 0) {
    throw new Error('此房對戰中未開放觀戰');
  }
  const seats = (data.seats ?? []) as Seat[];

  // v2.274：若我殘留在房內（前次沒清掉座位），更新名字後 return
  //   不再像舊版直接 return（避免改名重進時座位仍顯示舊名）
  const existingIdx = findMySeatIdx(seats, uid);
  if (existingIdx >= 0) {
    const newSeats = seats.map((s, i) => i === existingIdx ? { ...s, name: guestName } : s);
    await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
    return { ...(data as RoomData), seats: newSeats, roomId: snap.id };
  }

  // v5.127：lobby 階段優先填對戰位 P1/P2（玩家加入默認當對戰者，非觀戰）。
  //   原 v3.992 邏輯先填觀戰位導致每次玩家都要手動點「移到對戰位」。
  //   playing 階段保持只能坐觀戰位（PTCG 規則：對戰中不可中途接手）。
  let targetIdx = -1;
  if (data.status === 'lobby') {
    // lobby：優先填 P1/P2
    for (let i = 0; i < 2; i++) {
      if (seats[i].uid === null) { targetIdx = i; break; }
    }
  }
  // 找第一個空觀戰位（seats[2..9]）— lobby 對戰位都滿 / playing 階段才走此路
  if (targetIdx === -1) {
    for (let i = 2; i < seats.length; i++) {
      if (seats[i].uid === null) { targetIdx = i; break; }
    }
  }
  if (targetIdx === -1) throw new Error(data.status === 'playing' ? '觀戰位已滿' : '房間已滿');

  // v4.961：寫入 sign-in email
  const myEmail = auth.currentUser?.email ?? null;
  const newSeats = seats.map((s, i) => {
    if (i !== targetIdx) return s;
    return { ...s, replayShare: false, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
  });

  await updateDoc(ref, {
    seats: newSeats,
    memberUids: computeMemberUids(newSeats), // v2.46
    updatedAt: serverTimestamp(),
  });
  return { ...(data as RoomData), seats: newSeats, roomId: snap.id };
}

/** 移動到指定座位（須為空位）；自己原本座位會清空 */
export async function takeSeat(
  roomCode: string,
  targetIdx: number,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  if (targetIdx < 0 || targetIdx >= TOTAL_SEATS) throw new Error('座位編號錯誤');

  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  if (data.status !== 'lobby') throw new Error('房間已開始，無法移動座位');

  const seats = data.seats;
  const myIdx = findMySeatIdx(seats, uid);
  if (myIdx === targetIdx) return; // 同一位
  if (seats[targetIdx].uid !== null) throw new Error('該座位已被占用');

  const myName = myIdx >= 0 ? seats[myIdx].name : null;
  // v4.961：移位也帶上 sign-in email
  const myEmail = auth.currentUser?.email ?? null;
  const newSeats = seats.map((s, i) => {
    if (i === myIdx) {
      // 清空原座位
      return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
    }
    if (i === targetIdx) {
      return { ...s, replayShare: false, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
    }
    return s;
  });

  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
}

/** 在當前座位設定牌組；只有 P1/P2 才有用 */
export async function setSeatDeck(
  roomCode: string,
  deckEntries: DeckEntry[],
  /** v6.267：這副牌的 `Deck.id`（套牌戰績用）。沒帶＝清成 null，與舊行為等價。 */
  deckId?: string | null,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;

  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0) throw new Error('你不在此房間');
  if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設牌組');

  const newSeats = data.seats.map((s, i) =>
    i === myIdx ? { ...s, replayShare: false, deckEntries, deckId: deckId ?? null, ready: false } : s
  );
  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
}

/** 切換準備狀態 */
export async function setSeatReady(
  roomCode: string,
  ready: boolean,
  replayShare = false,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;

  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0) throw new Error('你不在此房間');
  if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');
  if (data.status !== 'lobby' || data.gameState) throw new Error('對戰已開始');
  const seat = data.seats[myIdx];
  if (ready && countDeckCards(seat.deckEntries) !== 60) {
    throw new Error('請先選擇 60 張牌組');
  }

  const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready, replayShare: ready && replayShare === true } : s);
  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
}

/** v3.75：設定我的先後攻偏好（贏擲幣時生效；對手看不到） */
export async function setSeatFirstChoice(
  roomCode: string,
  choice: 'random' | 'first' | 'second' | 'opponent',
  _made?: number,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;

  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0) throw new Error('你不在此房間');
  if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設先後攻偏好');

  const newSeats = data.seats.map((s, i) =>
    i === myIdx ? { ...s, firstChoicePreference: choice } : s
  );
  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
}

/**
 * v3.992 設定本房是否允許觀戰（P1/P2 可改；spectator 不行）。
 *   - lobby 階段：true 對 spectator join 無影響（永遠允許）
 *   - playing 階段：true 才會出現在「對戰中房間」列表 + 允許 spectator 新加入
 */
export async function setSpectatorsAllowed(roomCode: string, allowed: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可改觀戰開關');
  await updateDoc(ref, {
    spectatorsAllowed: allowed,
    updatedAt: serverTimestamp(),
  });
}

/**
 * v5.329 設定房間「對手閒置判定獲勝」秒數（只有 P1/P2 可改；clamp 60~300、snap 30 秒）。
 *   雙方 client 從 roomData.idleTimeoutSec 讀同一門檻；undefined → fallback 180。
 */
export async function setIdleTimeout(roomCode: string, sec: number): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const clamped = Math.min(300, Math.max(60, Math.round(sec / 30) * 30));
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可改閒置判定時間');
  await updateDoc(ref, {
    idleTimeoutSec: clamped,
    updatedAt: serverTimestamp(),
  });
}

// ── v4.75 練習模式悔棋 API（連線對戰）─────────────────────────────────
/**
 * 發起悔棋請求 — 只有對手能看到並選擇同意/拒絕。
 * @param actionDesc 對方上一手描述（給對手 modal 顯示）
 */
export async function requestUndo(
  roomCode: string,
  fromSeatIdx: number,
  actionDesc: string,
  gameId?: string,   // ⭐v6.321 發起時的 game.id（Firestore 不能寫 undefined ⇒ 有值才放）
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  await updateDoc(ref, {
    undoRequest: {
      fromSeatIdx,
      actionDesc,
      status: 'pending',
      ...(gameId ? { gameId } : {}),
    },
    updatedAt: serverTimestamp(),
  });
}

/** 對手同意悔棋 — 發起方收到 status='agreed' 後會 pushGameState(snapshot) */
export async function agreeUndo(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  if (!data.undoRequest || data.undoRequest.status !== 'pending') return;
  await updateDoc(ref, {
    'undoRequest.status': 'agreed',
    updatedAt: serverTimestamp(),
  });
}

/** 對手拒絕悔棋 — 發起方收到 status='rejected' 後該 snapshot 的按鈕消失 */
export async function rejectUndo(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  if (!data.undoRequest || data.undoRequest.status !== 'pending') return;
  await updateDoc(ref, {
    'undoRequest.status': 'rejected',
    updatedAt: serverTimestamp(),
  });
}

/** 清掉悔棋請求 — 發起方在收到 agreed/rejected 處理完後呼叫 */
export async function clearUndoRequest(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  await updateDoc(ref, {
    undoRequest: null,
    updatedAt: serverTimestamp(),
  });
}

/**
 * v2.274：離開房間 — 從 seats 清空自己的座位。
 * v2.275：清空後若整個房間沒人（所有 seats[].uid 都 null），自動刪除房間 doc。
 *   注意：messages subcollection 不會被 deleteDoc 連帶刪除（Firestore 限制），
 *   會殘留但因為 room doc 沒了也不會被 list；下次同房號生成時舊訊息可能干擾，
 *   但房號是 4 碼隨機 + 排除易混字，撞號機率極低，先不處理。
 */
/**
 * v5.225 宣告對手棄權 — 玩家手動觸發（對手 3 分鐘無動作後出現按鈕）。
 * 鏡射 leaveRoom 的 forfeit 邏輯但 winner = 自己（mySeatIdx）。
 * 寫入 status='ended' + gameState.phase='game-over' + winner=自己。
 */
/**
 * v5.605：宣告對手棄權前，用最新伺服器盤面確認真的還在等對手動作（鏡射 room-oracle 同名 helper）。
 */
function _waitingOnOpp(gs: any, seat: 0 | 1): boolean {
  if (!gs) return false;
  const opp = (1 - seat) as 0 | 1;
  // v5.699：與 room-oracle._waitingOnOpp 一致——setup 階段(我已準備、對手沒)也算等對手；
  //   playing 期間補上「待拿獎賞卡(pendingPrizes)」這一關(漏判→某些拿獎賞時機誤判不等對手)。
  if (gs.phase === 'setup') { const sd = gs.setupDone || []; return !!sd[seat] && !sd[opp]; }
  if (gs.phase !== 'playing') return false;
  if (gs.pendingSelection) return gs.pendingSelection.actorIdx === opp;
  const pp = gs.pendingPrizes;
  if (pp && (pp[opp] || 0) > 0) return true;
  if (pp && (pp[seat] || 0) > 0) return false;
  const oppP = gs.players?.[opp], meP = gs.players?.[seat];
  if (oppP && oppP.active == null && (oppP.bench?.length ?? 0) > 0) return true;
  if (meP && meP.active == null && (meP.bench?.length ?? 0) > 0) return false;
  return gs.activePlayerIndex === opp;
}
export async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) return false;
  const data = snap.data() as RoomData;
  if (data.status !== 'playing' || !data.gameState) return false;
  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx !== mySeatIdx) return false; // 防呆：呼叫者必須是 mySeatIdx 本人
  const myGs = data.gameState;
  // v5.605：對手其實已行動(我方畫面 stale)→ 不判，回傳 false 讓前端重新同步+提示
  if (!_waitingOnOpp(myGs as any, mySeatIdx)) return false;
  if (stillOk && !stillOk(myGs as GameState)) return false;   // ⭐v6.751
  const oppIdx = (1 - mySeatIdx) as 0 | 1;
  const oppName = myGs.players?.[oppIdx]?.name ?? `P${oppIdx + 1}`;
  const myName = myGs.players?.[mySeatIdx]?.name ?? `P${mySeatIdx + 1}`;
  const forfeitGame = {
    ...myGs,
    phase: 'game-over' as const,
    winner: mySeatIdx,
    winReason: `${oppName} 3 分鐘無回應，被宣告棄權`,
    log: [
      ...(myGs.log ?? []),
      { turn: myGs.turn, playerIndex: null, message: `${oppName} 3 分鐘無回應，${myName} 宣告對手棄權獲勝`, timestamp: gameClockNow() },
    ],
  };
  await updateDoc(ref, {
    gameState: JSON.parse(JSON.stringify(forfeitGame)),
    status: 'ended',
    updatedAt: serverTimestamp(),
  });
  return true;
}

/** ⭐v6.525（與 room-oracle.ts 同名，型別用）：Firestore 版（測試站）不自動釋放舊房 ⇒ 一發 Firestore 讀寫都不做（讀取額度很緊）。 */
export async function releaseLobbySeat(_roomCode: string, _expected?: unknown, _made?: number): Promise<boolean> {
  return false;
}
/** ⭐v6.774（與 room-oracle.ts 同名，型別用）：測試站沒有好友邀請。 */
export const SEAT_FULL_MSG = '對戰位已滿';
/** ⭐v6.775 Firestore 版的進房不支援「指定座位＋核對房間」⇒ 好友的加入／觀戰／邀請在這個後端不開放（對戰頁先看這個，不會誤走 Firestore）。 */
export const FRIEND_SEAT_OK = false;
export async function closeRoomIfAlone(_roomCode: string, _own?: SeatOwn): Promise<boolean> { return false; }
/** ⭐v6.776（與 room-oracle.ts 同名，型別用）：這個後端沒有好友進房。 */
export interface SeatOwn { uid: string; made: number; at?: number }
export function seatRetryable(_err: unknown): boolean { return false; }
export async function undoSeat(_roomCode: string, _own: SeatOwn | undefined): Promise<boolean> { return false; }
export async function seatedRoom(_roomCode: string, _own: SeatOwn): Promise<{ room: Room; idx: number } | null> { return null; }

// >>> v6687-firestore-leave
export async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<GameState | void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return runTransaction(db, async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists() || auth.currentUser?.uid !== uid) return;
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0) return;
    if (forfeitGameId !== undefined) {
      const myGs = data.gameState;
      if (typeof forfeitGameId !== 'string' || !forfeitGameId || data.status !== 'playing' || myGs?.id !== forfeitGameId || myIdx > 1) return;
      const winnerIdx = (1 - myIdx) as 0 | 1;
      const myName = myGs.players?.[myIdx]?.name ?? ('P' + (myIdx + 1));
      const forfeitGame = {
        ...myGs,
        phase: 'game-over' as const,
        winner: winnerIdx,
        winReason: '對手承認技不如人，先行離開了',
        log: [
          ...(myGs.log ?? []),
          { turn: myGs.turn, playerIndex: null, message: myName + ' 中途離開遊戲，對手獲勝', timestamp: gameClockNow() },
        ],
      };
      tx.update(ref, { gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended', updatedAt: serverTimestamp() });
      return forfeitGame;
    }
    // 以交易當下的座位為準，開打後只清除自己占用的觀戰位。
    if (data.status !== 'lobby' && myIdx < 2) return;
    const newSeats = data.seats.map((s, i) =>
      i === myIdx ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s
    );
    if (data.status === 'lobby' && newSeats.every(s => s.uid === null)) tx.delete(ref);
    else tx.update(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });
  });
}
// <<< v6687-firestore-leave

/**
 * 啟動遊戲。
 *
 * v2.72 改：原本只 P1 client 呼叫；若 host (P1) 直接關瀏覽器，P2 永遠卡在
 *   「雙方已準備，遊戲即將開始⋯」殭屍狀態。改成 P1/P2 任一方都可呼叫，
 *   用 Firestore transaction 防止雙方同時寫造成不同 gameState 競爭：
 *   tx 內 read 後再 check status==='lobby' && !gameState，否則 abort。
 *
 * 若回傳 false 代表 transaction abort（通常是對方已先寫入 gameState），
 * 呼叫端不必再做事，onSnapshot 會帶來最終狀態。
 */
// ── v3.96 再來一局（對稱設計） ──────────────────────────────────────────
/**
 * v3.96 設定我自己的再來一局 ready 狀態。
 *   雙方各自獨立 toggle；雙方都 true 時 client 端會偵測並 trigger checkAndAcceptRematch。
 */
export async function setRematchReady(roomCode: string, ready: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');

  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('房間不存在');
  const data = snap.data() as RoomData;
  const myIdx = findMySeatIdx(data.seats, uid);
  if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可使用再來一局');

  const cur = data.rematchReady ?? {};
  const newReady = { ...cur, [myIdx]: ready };
  await updateDoc(ref, {
    rematchReady: newReady,
    updatedAt: serverTimestamp(),
  });
}

/**
 * v3.96 檢查雙方是否都 ready，若是則重置房間到 lobby。
 *   - 用 firestore transaction 確保只執行一次（任一方 client 看到雙方 ready 後都會 trigger，
 *     transaction 內讀-比-寫的原子性保證後到的 transaction 看到 rematchReady 已清空就 abort）
 *   - 重置內容：清 gameState、status='lobby'、ready=false、保留 deckEntries、清 rematchReady
 */
export async function checkAndAcceptRematch(roomCode: string): Promise<boolean> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const data = snap.data() as RoomData;
      const ready = data.rematchReady ?? {};
      // 雙方都 true 才執行 — 確保只有一邊 transaction 真正執行 reset
      if (!ready[0] || !ready[1]) return false;

      const newSeats = data.seats.map(s => ({ ...s, ready: false }));
      tx.update(ref, {
        gameState: null,
        status: 'lobby',
        seats: newSeats,
        memberUids: computeMemberUids(newSeats),
        rematchReady: deleteField(),
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    console.error('[checkAndAcceptRematch] transaction failed:', err);
    return false;
  }
}


// v4.60 propose restart during a game (symmetric, like v3.96 rematch)
export async function proposeRestart(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not logged in');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('room missing');
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can propose restart');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    // v4.601: per-game cap removed at user request — no upper limit
    const count = data.restartProposalCount ?? 0;
    const cur = data.restartProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const newProposed = { ...cur, [myIdx]: true };
    tx.update(ref, {
      restartProposed: newProposed,
      restartProposedAt: Date.now(),
      restartProposalCount: count + 1,
      restartRejectedAt: deleteField(),
      restartConcededBy: deleteField(),   // ⭐v6.582 一般提議 ⇒ 不是認輸
      updatedAt: serverTimestamp(),
    });
  });
}

// >>> v6582-concede-restart
/** ⭐v6.582 認輸並提議重新開局（與 room-oracle.ts 同語義，同一筆交易） */
export async function concedeAndProposeRestart(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not logged in');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('room missing');
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can concede');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    const cur = data.restartProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const conceded = buildConcededGame(data.gameState as any, myIdx, gameClockNow());
    if (!conceded) throw new Error('game already over');
    tx.update(ref, {
      gameState: JSON.parse(JSON.stringify(conceded)),
      status: 'ended',
      restartProposed: { [myIdx]: true },
      restartProposedAt: Date.now(),
      restartProposalCount: (data.restartProposalCount ?? 0) + 1,
      restartRejectedAt: deleteField(),
      restartConcededBy: myIdx,
      updatedAt: serverTimestamp(),
    });
  });
}
// <<< v6582-concede-restart

export async function respondRestart(roomCode: string, accept: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not logged in');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('room missing');
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can respond');
    const cur = data.restartProposed ?? {};
    if (!cur[1 - myIdx]) throw new Error('opponent did not propose');
    if (accept) {
      tx.update(ref, {
        restartProposed: { ...cur, [myIdx]: true },
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(ref, {
        restartProposed: deleteField(),
        restartProposedAt: deleteField(),
        restartRejectedAt: Date.now(),
        restartConcededBy: deleteField(),   // ⭐v6.582（審查 P3-1）提議結束就清掉認輸標記
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function cancelRestart(roomCode: string): Promise<void> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data() as RoomData;
    if (!data.restartProposed) return;
    tx.update(ref, {
      restartProposed: deleteField(),
      restartProposedAt: deleteField(),
      restartConcededBy: deleteField(),   // ⭐v6.582 一併清認輸標記
      updatedAt: serverTimestamp(),
    });
  });
}

// ── v5.180 propose-return-to-room (回房間選牌組) ── 仿 proposeRestart pattern ───
export async function proposeReturnToRoom(roomCode: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not logged in');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('room missing');
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can propose');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    const count = data.returnRoomProposalCount ?? 0;
    const cur = data.returnRoomProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const newProposed = { ...cur, [myIdx]: true };
    tx.update(ref, {
      returnRoomProposed: newProposed,
      returnRoomProposedAt: Date.now(),
      returnRoomProposalCount: count + 1,
      returnRoomRejectedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function respondReturnToRoom(roomCode: string, accept: boolean): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('not logged in');
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('room missing');
    const data = snap.data() as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can respond');
    const cur = data.returnRoomProposed ?? {};
    if (!cur[1 - myIdx]) throw new Error('opponent did not propose');
    if (accept) {
      tx.update(ref, {
        returnRoomProposed: { ...cur, [myIdx]: true },
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(ref, {
        returnRoomProposed: deleteField(),
        returnRoomProposedAt: deleteField(),
        returnRoomRejectedAt: Date.now(),
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function cancelReturnToRoom(roomCode: string): Promise<void> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data() as RoomData;
    if (!data.returnRoomProposed) return;
    tx.update(ref, {
      returnRoomProposed: deleteField(),
      returnRoomProposedAt: deleteField(),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function checkAndAcceptReturnToRoom(roomCode: string): Promise<boolean> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const data = snap.data() as RoomData;
      const p = data.returnRoomProposed ?? {};
      if (!p[0] || !p[1]) return false;
      // 清空 gameState + 雙方 ready=false + status=waiting → 回房間選牌組介面
      const newSeats = data.seats.map(s => ({ ...s, ready: false }));
      // v5.183: status 改 'lobby' 而非 'waiting' — onRoom L4187 偵測 status==='lobby' && !gameState
      //   才會自動 game=null (跟 rematch 同 path)。'waiting' 會讓玩家卡死。
      tx.update(ref, {
        status: 'lobby',
        gameState: deleteField(),
        seats: newSeats,
        returnRoomProposed: deleteField(),
        returnRoomProposedAt: deleteField(),
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    console.error('[checkAndAcceptReturnToRoom] failed:', err);
    return false;
  }
}

export async function checkAndAcceptRestart(roomCode: string, pool: Map<string, Card>): Promise<boolean> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const data = snap.data() as RoomData;
      const p = data.restartProposed ?? {};
      if (!p[0] || !p[1]) return false;
      const p1 = data.seats[0];
      const p2 = data.seats[1];
      if (!p1.deckEntries || !p2.deckEntries) return false;
      // ⚠ 'opponent'（先後手交給對手決定）本來就是 seats.firstChoicePreference 的合法值，
      //   createGame 的 firstChoicePreferences 也收它 —— 這裡的型別註記漏寫，runtime 一直都對。
      const prefs: ['random'|'first'|'second'|'opponent', 'random'|'first'|'second'|'opponent'] = [
        p1.firstChoicePreference ?? 'random',
        p2.firstChoicePreference ?? 'random',
      ];
      const newGame = createGame(
        { name: p1.name ?? 'P1', entries: p1.deckEntries },
        { name: p2.name ?? 'P2', entries: p2.deckEntries },
        pool,
        // v6.057：與建局端一致，放行互動式開局
        { firstChoicePreferences: prefs },
      );
      tx.update(ref, {
        gameState: JSON.parse(JSON.stringify({ ...newGame, replayShared: data.gameState?.replayShared === true })),
        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中
        restartProposed: deleteField(),
        restartProposedAt: deleteField(),
        restartConcededBy: deleteField(),
        rematchReady: deleteField(),        // ⭐v6.582（審查 P3-2）重開了就清掉「再來一局」的殘留
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    console.error('[checkAndAcceptRestart] failed:', err);
    return false;
  }
}

export async function startGame(
  roomCode: string,
  gameState: GameState,
): Promise<boolean> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const data = snap.data() as RoomData;
      // 已被對方先寫過 → abort，避免覆蓋對方的 gameState
      if (data.status !== 'lobby') return false;
      if (data.gameState) return false;
      // 每輪重試都取交易內最新座位，贏得建局的一方也使用這份盤面。
      gameState.replayShared = agreedReplayShare(data.seats);
      tx.update(ref, {
        gameState: JSON.parse(JSON.stringify(gameState)),
        status: 'playing',
        updatedAt: serverTimestamp(),
      });
      return true;
    });
  } catch (err) {
    // v6.055 診斷：原本錯誤只進 console，UI 完全無聲 → 玩家只看到「⏳ 雙方已準備」卡住。
    //   留一份給對戰頁顯示在畫面上（純診斷，不影響任何流程）。
    (globalThis as unknown as { __ptcgStartGameError?: string }).__ptcgStartGameError =
      (err as Error)?.message ?? String(err);
    console.error('startGame transaction failed:', err);
    return false;
  }
}

/** 監聽房間狀態，回傳取消訂閱函式 */
export function subscribeRoom(
  roomCode: string,
  callback: (room: Room | null) => void
): () => void {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  return onSnapshot(
    ref,
    snap => {
      if (!snap.exists()) { callback(null); return; }
      callback({ ...(snap.data() as RoomData), roomId: snap.id });
    },
    err => { console.error('[Room] snapshot error:', err); callback(null); }
  );
}

/**
 * 監聽所有可加入的 lobby 房間（status='lobby'）。
 * v2.52：加殭屍房間（stale = updatedAt > 10 分鐘前）過濾顯示 + 被動清理。
 *   原因：玩家直接關電腦/瀏覽器不會觸發 leaveRoom → 房間 doc 永遠殘留。
 *   anon 登入每次 uid 不同，重啟後也無法認回「我的舊房間」自己刪。
 *   解：任何進 lobby 的玩家順手把 stale 房間 delete 掉（rules 已放寬允許）。
 */
const ROOM_STALE_THRESHOLD_MS = 10 * 60 * 1000;  // 10 分鐘

/**
 * v2.73：清掉非 lobby 的殭屍房（playing/ended，updatedAt > 5min）。
 * 邏輯：subscribeOpenRooms 主 query 只看 lobby；playing 房不在玩家瀏覽清單，
 *   但若整房沒人持續 heartbeat，updatedAt 老化 → 視為殭屍房。
 *   此處用 getDocs 一次性掃，刪除 5 分鐘內無 heartbeat 的非 lobby 房。
 *   每次玩家進大廳會被觸發一次（fire-and-forget），不影響大廳渲染。
 */
async function cleanupStaleNonLobbyRooms(): Promise<void> {
  const now = Date.now();
  const threshold = HEARTBEAT_STALE_MS;
  // 不能用 where('status','!=','lobby')（Firestore 不支援單一 != 在組合 query）
  // 改成兩條：playing / ended
  // v2.81：只清 playing 殭屍房；ended 房永久保留供 admin 查歷史對戰
  for (const status of ['playing'] as const) {
    try {
      const q = query(collection(db, 'rooms'), where('status', '==', status), limit(50));
      const snap = await getDocs(q);
      snap.forEach(d => {
        const data = d.data() as RoomData;
        const updatedAtSec = (data.updatedAt as { seconds?: number } | null | undefined)?.seconds;
        if (typeof updatedAtSec !== 'number') return;
        if (now - updatedAtSec * 1000 > threshold) {
          deleteDoc(doc(db, 'rooms', d.id)).catch(() => { /* rules deny → ignore */ });
        }
      });
    } catch { /* ignore */ }
  }
}

export function subscribeOpenRooms(
  callback: (rooms: Room[], raw?: Room[]) => void,   // v6.525：第二個參數＝未過濾的原始列表（Oracle 版才有；Firestore 版不給）
  onError?: (err: Error) => void,
  _pace?: () => number,   // v6.778：Oracle 版的輪詢間隔；Firestore 是推送，用不到
): () => void {
  // v3.992：同時返回 lobby + playing 房間（playing 房需 spectatorsAllowed !== false）
  //   client 端依 status 分組顯示；spectatorsAllowed 用 client filter（避免 composite index）
  const q = query(
    collection(db, 'rooms'),
    where('status', 'in', ['lobby', 'playing']),
    limit(80),
  );
  return onSnapshot(
    q,
    snap => {
      const now = Date.now();
      const rooms: Room[] = [];
      const staleRoomIds: string[] = [];
      snap.forEach(d => {
        const data = d.data() as RoomData;
        // 過濾舊版本房間
        if ((data.schemaVersion ?? 1) < SEAT_LAYOUT_VERSION) return;
        // v3.992：playing 房需 spectatorsAllowed !== false 才公開（undefined 視為 true）
        if (data.status === 'playing' && data.spectatorsAllowed === false) return;
        // v5.003：私密房 (visible === false) 不出現在大廳列表，只能透過房號加入
        if (data.visible === false) return;
        if (data.status === 'lobby' && (data as { autoMatch?: boolean }).autoMatch === true) return;   // ⭐v6.645 自動配對房等待中不列出
        // v5.393：房主(座位0)心跳過期 > 3min 的 lobby 死房不列出（可逆，房主回來自動重現）
        if (isLobbyHostDead(data)) return;
        // v5.463：開房超過 10 分鐘的 lobby 房不列出（房主長掛分頁的殭屍練習房；用 createdAt 因 updatedAt 被心跳 bump）
        if (isLobbyTooOld(data)) return;
        // stale 過濾：lobby 用 10 min（v2.52），playing 用 heartbeat 閾值 5 min（v2.73）
        const updatedAtSec = (data.updatedAt as { seconds?: number } | null | undefined)?.seconds;
        if (typeof updatedAtSec === 'number') {
          const ageMs = now - updatedAtSec * 1000;
          const staleMs = data.status === 'lobby' ? ROOM_STALE_THRESHOLD_MS : HEARTBEAT_STALE_MS;
          if (ageMs > staleMs) {
            if (data.status === 'lobby') staleRoomIds.push(d.id);  // 只主動清 lobby 殭屍
            return;  // 不顯示
          }
        }
        rooms.push({ ...data, roomId: d.id });
      });
      // client-side 排序：createdAt 新→舊
      rooms.sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | null | undefined)?.seconds ?? Infinity;
        const tb = (b.createdAt as { seconds?: number } | null | undefined)?.seconds ?? Infinity;
        return tb - ta;
      });
      callback(rooms);
      // 被動清理：發 deleteDoc 對 stale 房間（fire-and-forget；rules 已允許）
      // 不 await，不 block lobby 顯示；失敗（rules 拒絕）也忽略
      for (const roomId of staleRoomIds) {
        deleteDoc(doc(db, 'rooms', roomId)).catch(() => { /* ignore */ });
      }
      // v2.73：另外掃 playing/ended 殭屍房（updatedAt > 5min，含心跳停止情況）
      //   不在 onSnapshot 主流程，每次 lobby 重整時 fire-and-forget 一次 query
      cleanupStaleNonLobbyRooms().catch(() => { /* ignore */ });
    },
    err => {
      console.error('[Room] list error:', err);
      onError?.(err);
      callback([]);
    }
  );
}

// ── v2.73 殭屍房間心跳機制 ─────────────────────────────────────────────
/**
 * 「無心跳即殭屍」門檻：超過此時間沒收到對手心跳 → UI 視為離線。
 * 5 分鐘比較保守，避免短暫網路抖動誤判。
 */
export const HEARTBEAT_STALE_MS = 5 * 60 * 1000;

/**
 * 心跳寫入：玩家 client 在房內時每 15 秒呼叫一次，更新
 *   1) seats.{idx}.lastSeenAt 邏輯位置（透過 heartbeats.{idx} 實現，
 *      避免 array element update 麻煩）
 *   2) room.updatedAt（讓 lobby 殭屍掃也能依 updatedAt 判定整房 alive）
 *
 * @param roomCode 房號
 * @param seatIdx 自己的 seat index（0=P1, 1=P2, 2~9=spectator）
 */
export async function heartbeat(roomCode: string, seatIdx: number): Promise<void> {
  const ref = doc(db, 'rooms', roomCode.toUpperCase());
  try {
    await updateDoc(ref, {
      [`heartbeats.${seatIdx}`]: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    // rules 拒絕（房間已被刪 / 我已被踢）— 不噴錯，靜默
    console.warn('[heartbeat] failed (room may have been removed):', err);
  }
}

/**
 * 判定指定座位是否「心跳過期」。
 *   - 沒 heartbeats 紀錄（舊版房 / 剛建立還沒第一次 heartbeat）→ false（不視為 stale）
 *   - 有紀錄但超過 thresholdMs 沒更新 → true
 */
export function isSeatStale(
  roomData: RoomData,
  seatIdx: number,
  thresholdMs: number = HEARTBEAT_STALE_MS,
): boolean {
  const hb = roomData.heartbeats?.[seatIdx];
  if (hb == null) return false;
  // v5.393：兼容兩種後端心跳格式 — Oracle 存 Date.now() 數字(ms)；Firebase 存 serverTimestamp {seconds}。
  let lastMs: number | undefined;
  if (typeof hb === 'number') lastMs = hb;
  else if (typeof (hb as { seconds?: number }).seconds === 'number') lastMs = (hb as { seconds: number }).seconds * 1000;
  if (typeof lastMs !== 'number') return false;
  return Date.now() - lastMs > thresholdMs;
}

/**
 * v5.393：大廳「房主掛機/斷線」分級門檻。房主在房內每 60s 送一次心跳（僅 lobby 送），
 *   關分頁/斷線/手機背景則停。用心跳判斷房主在線比用「開房時間」精準。
 * - AWAY（>90s）：大廳該房顯示灰點「房主可能離開」（仍列出，可能只是暫離/手機背景）。
 * - STALE（>3min）：視為死房，從大廳列表隱藏（可逆 — 房主回來心跳恢復就重新出現）。
 */
export const LOBBY_HOST_AWAY_MS = 90 * 1000;
export const LOBBY_HOST_STALE_MS = 3 * 60 * 1000;
/**
 * v5.463：大廳「開房過久」門檻。lobby 房開房（createdAt）超過此時間，即使房主心跳仍新，
 *   也從大廳列表隱藏 — 避免房主長期掛著分頁、沒人加入的殭屍練習房永遠佔住列表。
 *   為何用 createdAt 而非 updatedAt：心跳每 15s 會 bump updatedAt，故 updatedAt 永遠是新的，
 *   只有 createdAt（開房當下）能反映「這房已掛多久」。可逆：房間仍存在，房主仍可用房號讓人加入。
 */
export const LOBBY_MAX_AGE_MS = 10 * 60 * 1000;

/** 大廳死房判定：lobby 且房主(座位 0)不在或心跳過期 > STALE → 不列出。 */
export function isLobbyHostDead(room: RoomData): boolean {
  if (room.status !== 'lobby') return false;
  if (!room.seats?.[0]?.uid) return true;
  return isSeatStale(room, 0, LOBBY_HOST_STALE_MS);
}

/**
 * v5.463：大廳房「開房過久」判定 — lobby 且 createdAt 超過 maxAgeMs → 不列出（可逆）。
 *   兼容兩後端 createdAt 格式：Oracle 存 number(ms)；Firebase 存 serverTimestamp {seconds}。
 *   無法解析 createdAt → 回 false（安全預設，不隱藏）。
 */
export function isLobbyTooOld(room: RoomData, maxAgeMs: number = LOBBY_MAX_AGE_MS): boolean {
  if (room.status !== 'lobby') return false;
  const c = room.createdAt as unknown;
  let createdMs: number | undefined;
  if (typeof c === 'number') createdMs = c;
  else if (c && typeof (c as { seconds?: number }).seconds === 'number') createdMs = (c as { seconds: number }).seconds * 1000;
  if (typeof createdMs !== 'number') return false;
  return Date.now() - createdMs > maxAgeMs;
}

/** 房主在線狀態（UI 小圓點）：心跳 < AWAY = online，否則 away。 */
export function hostPresence(room: RoomData): 'online' | 'away' {
  return isSeatStale(room, 0, LOBBY_HOST_AWAY_MS) ? 'away' : 'online';
}

/**
 * v2.732：刪除整個房間 doc（解散按鈕用）。
 * Rules 已放寬「updatedAt > 5min 任何 auth 用戶可刪」，所以對手心跳停 5 分鐘後可呼叫成功。
 */
export async function deleteRoom(roomCode: string): Promise<void> {
  await deleteDoc(doc(db, 'rooms', roomCode.toUpperCase()));
}

/** 推送最新 GameState 到 Firestore（遊戲中由 P1/P2 發起 action 後使用） */
export async function pushGameState(
  roomCode: string,
  gameState: GameState,
  opts?: { mySeat?: 0 | 1 | null },
): Promise<void> {
  // v5.465：改 runTransaction read-then-write + shouldSkipStalePush 守衛（鏡射 Oracle pushGameState）。
  //   防「輸方補位 push 蓋掉勝方 game-over 終態」與一般 stale 覆蓋。悔棋 rollback 走 pushUndoRollback 繞過。
  const ref = doc(db, 'rooms', roomCode);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? (snap.data() as { gameState?: GameState | null }).gameState : null;
    if (shouldSkipStalePush(gameState, cur)) return; // 我方較舊／終態保護 → 略過寫入，不 regress 房間
    const toWrite = mergeForSetupPush(gameState, cur, opts?.mySeat);   // ⭐v6.309 setup 推送端合併（鏡射 Oracle，說明見 room-oracle.ts）
    tx.update(ref, {
      gameState: JSON.parse(JSON.stringify(toWrite)),
      status: toWrite.phase === 'game-over' ? 'ended' : 'playing',
      updatedAt: serverTimestamp(),
    });
  });
}

// >>> v6745-push-if
/** ⭐v6.745 有條件推送（鏡射 Oracle，說明見 room-oracle.ts）。 */
export async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {
  const ref = doc(db, 'rooms', roomCode);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!ok((snap.exists() ? (snap.data() as { gameState?: GameState | null }).gameState : null) ?? null)) return false;
    tx.update(ref, { gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing', updatedAt: serverTimestamp() });
    return true;
  });
}
// <<< v6745-push-if

/**
 * v5.390 悔棋專用推送（Firebase）。
 *   悔棋 rollback 會把「較舊（log 較短）」狀態寫回，必須繞過 pushGameState 的單調防舊邏輯，
 *   否則 rollback 永遠寫不進房間。atomic：同一次 updateDoc 寫 gameState + 清 undoRequest +
 *   bump lastUndoApplyAt 一次性標記（避免分兩次寫被 onSnapshot 合併送達的時序雷）。
 */
export async function pushUndoRollback(roomCode: string, gameState: GameState): Promise<void> {
  await updateDoc(doc(db, 'rooms', roomCode), {
    gameState: JSON.parse(JSON.stringify(gameState)),
    status: gameState.phase === 'game-over' ? 'ended' : 'playing',
    undoRequest: null,
    lastUndoApplyAt: Date.now(),
    updatedAt: serverTimestamp(),
  });
}

// ── 聊天室（v2.272 Phase 2）──────────────────────────────────────────
/**
 * 路徑：rooms/{roomCode}/messages/{msgId}
 *
 * 訊息保留：純前端訂閱顯示（不做主動清理）；房主關房時可考慮一併清掉訊息（目前未做）。
 */

export interface ChatMessage {
  id: string;
  uid: string;
  name: string;
  text: string;
  createdAt?: { seconds?: number } | null;
}

const MAX_MESSAGE_LENGTH = 200;
const MESSAGES_LIMIT = 100;

export async function sendMessage(
  roomCode: string,
  senderName: string,
  text: string,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('尚未登入');
  const trimmed = text.trim();
  if (!trimmed) return;
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`訊息超過 ${MAX_MESSAGE_LENGTH} 字`);
  }
  const ref = collection(db, 'rooms', roomCode.toUpperCase(), 'messages');
  await addDoc(ref, {
    uid,
    name: senderName,
    text: trimmed,
    createdAt: serverTimestamp(),
  });
}

/** 訂閱聊天訊息（最近 100 筆，依 createdAt 升序） */
export function subscribeMessages(
  roomCode: string,
  callback: (msgs: ChatMessage[]) => void,
): () => void {
  const q = query(
    collection(db, 'rooms', roomCode.toUpperCase(), 'messages'),
    orderBy('createdAt', 'asc'),
    limit(MESSAGES_LIMIT),
  );
  return onSnapshot(
    q,
    snap => {
      const msgs: ChatMessage[] = [];
      snap.forEach(d => {
        msgs.push({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) });
      });
      callback(msgs);
    },
    err => { console.error('[Chat] subscribe error:', err); callback([]); }
  );
}
