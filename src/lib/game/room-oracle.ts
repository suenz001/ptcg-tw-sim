/**
 * v4.62 Phase 3b — Oracle backend equivalent of room.ts.
 *
 * 同樣 export 介面（22 個 function + types + constants），但內部用 oracle-client.ts
 * 走 fetch 取代 Firestore。Phase 3c 設 vite alias 在 build 時切換。
 *
 * 跟 room.ts 差異：
 *   - auth: oracleAuth() 而非 firebase auth.currentUser
 *   - onSnapshot → oraclePollRoom (800ms polling)
 *   - runTransaction → oracleTransaction helper (optimistic lock retry)
 *   - serverTimestamp() → Date.now() (server 端會自動 set updatedAt)
 *   - deleteField() → 設為 null (前端 readers 用 ?? 處理)
 *   - subcollection messages → top-level messages collection
 */
import {
  oracleAuth, oracleApi, oracleGetRoom, oracleUpsertRoom, oracleDeleteRoom,
  oracleListRooms, oraclePollRoom, oracleListMessages, oracleCurrentUid,
  oracleListRoomsCombined, ROOMS_UNCHANGED, ROOMS_COMBINED_UNSUPPORTED,
  // ⭐⭐⭐v6.245 逾時判別與「失敗有狀態副作用」的放寬值
  isOracleTimeout, oracleErrorStatus, ORACLE_SIDEEFFECT_TIMEOUT_MS,
  // ⭐⭐⭐v6.246 「因為 body 大而放寬過預算」的逾時不吃重試額度（見下方 oracleTx）
  isOracleUploadBudgetTimeout,
  // ⭐⭐⭐v6.270 休閒 PUT 上行增量：哨兵在＝送 patch；缺席／熔斷＝送全量（行為與 v6.269 逐字相同）
  deltaPutBase, oracleUpsertRoomDelta,
  OracleRoomIdentityChanged,
  type OracleRoom, type OracleUpsertResult,
} from './oracle-client';
// v4.961：oracle mode 也有 firebase auth（signInAnonymously / sign-in upgrade），
// 拿 email 寫進 seat 給 admin 追蹤玩家身份。
import { auth } from '$lib/firebase';
import type { GameState } from './types';
import type { Card } from '$lib/cards/types';
import { agreedReplayShare } from './replay-policy';
import { createGame } from './engine';
import { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）
import { gameClockNow } from './server-clock';   // ⭐v6.565 棄權／離開的終局紀錄也蓋遊戲時鐘（計時器用它當對局結束時刻；leaf，無循環）
import { shouldSkipStalePush, mergeForSetupPush } from './sync-guards';
import { adoptOrKeep } from '$lib/ui/stale-keep';

// ── re-export types & const from room.ts ────────────────────────────────────
export type { Room, RoomData, Seat, SeatRole, DeckEntry, ChatMessage } from './room';
export {
  SEAT_LAYOUT_VERSION, TOTAL_SEATS, SPECTATOR_SEATS, HEARTBEAT_STALE_MS,
  generateRoomCode, findMySeatIdx, countDeckCards, bothPlayersReady, isSeatStale,
  LOBBY_HOST_AWAY_MS, LOBBY_HOST_STALE_MS, hostPresence,
} from './room';

import type { Room, RoomData, Seat, DeckEntry, ChatMessage } from './room';
import {
  findMySeatIdx, generateRoomCode, countDeckCards,
  SEAT_LAYOUT_VERSION, SPECTATOR_SEATS, isLobbyHostDead, isLobbyTooOld,
} from './room';

// ── private helpers ─────────────────────────────────────────────────────────

/** v2.46：從 seats 推導 memberUids（去重 + 過濾 null）。 */
function computeMemberUids(seats: Seat[]): string[] {
  const set = new Set<string>();
  for (const s of seats) {
    if (s.uid) set.add(s.uid);
  }
  return Array.from(set);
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
 * Optimistic lock retry — 取代 firestore runTransaction。
 *
 * ⭐⭐⭐v6.245 逾時**不當成硬失敗**，直接走這裡**既有的 409 重試路徑**：
 *   迴圈的每一輪都是「先 `oracleGetRoom` 重新拉最新盤面 → 對**新**盤面重跑 `fn` → 再寫」，
 *   所以重試本身就是「重新同步再重做」，**不是把同一包 40~48KB 原樣重送**。
 *   （原樣重送對 4.4 kbps 的玩家＝每 30 秒砍一次、永遠傳不完，比不加逾時更糟。）
 * ⚠ 上限：逾時最多只吃掉 **1 次**重試（與 409 的 5 次分開計數），並用比 409 更長的退避，
 *   避免自我重呼叫失控（上行真的塞死時，最多 2×timeout 就會把錯誤丟給呼叫端＝解鎖 UI）。
 * ⚠ 重新拉盤面那一發是 GET（body 幾乎為 0）—— 塞住的是**上行**，所以它拉得回來。
 */
const TX_TIMEOUT_RETRY_MAX = 1;
async function oracleTx(
  roomCode: string,
  fn: (data: RoomData) => RoomData | Promise<RoomData>,
  opts?: { timeoutMs?: number; expectedUid?: string; initialRoom?: OracleRoom },
): Promise<RoomData> {
  let timeoutRetries = 0;
  for (let attempt = 0; attempt < 5; attempt++) {
    const room = (attempt === 0 ? opts?.initialRoom : undefined) ?? await oracleGetRoom(roomCode);
    if (!room) throw new Error('room not found');
    const data = room as unknown as RoomData;
    const ver = (room as OracleRoom)._version;
    // ⭐⭐⭐v6.270 差分基底必須在跑 `fn` **之前**快照（fn 可能就地改動 room 物件）。
    //   哨兵缺席／熔斷時回 null ⇒ 下面走 oracleUpsertRoom，請求與 v6.269 逐字相同。
    //   每一輪 attempt 都重新快照 ⇒ 409 後的下一輪自然是「重 GET 重 diff」。
    //   ⚠ `typeof` 防衛：test-v6245/v6246 的 oracleTx 抽取 harness 只注入四個既有識別字、
    //     test-v6265 的 CJS stub 也沒有這兩支 —— 識別字缺席時走全量（＝那些守衛驗的 BASE 行為）。
    const dpBase = (typeof deltaPutBase === 'function') ? deltaPutBase(room as unknown as Record<string, unknown>) : null;
    const newData = await fn(data);
    let result: OracleUpsertResult;
    try {
      result = (dpBase !== null && typeof oracleUpsertRoomDelta === 'function')
        ? await oracleUpsertRoomDelta(roomCode, newData as unknown as Record<string, unknown>, ver, dpBase, opts)
        : await oracleUpsertRoom(roomCode, newData as unknown as Record<string, unknown>, ver, opts);
    } catch (err) {
      // ⭐⭐⭐v6.246 「因為封包大而放寬過預算」的逾時**不吃重試額度**：重試是把同樣大小的 body
      //   對新盤面再送一次，在上行塞死時只會把 UI 再鎖同樣長的一段（48KB＋120 秒預算 ⇒ 玩家要等
      //   241 秒）。直接把錯誤丟給呼叫端＝提早解鎖 UI，剩下的交給 v6.212 的自癒。
      //   ⚠ 基底預算的逾時（輪詢 GET／小型寫入／60 秒逃生口）行為**完全不變**，仍吃 1 次重試。
      if (!isOracleTimeout(err) || isOracleUploadBudgetTimeout(err)
          || timeoutRetries >= TX_TIMEOUT_RETRY_MAX) throw err;
      timeoutRetries++;
      await new Promise(r => setTimeout(r, 1000 * timeoutRetries));
      continue;   // ← 下一輪必定先重新同步（迴圈開頭的 oracleGetRoom），再對新盤面重做
    }
    if ('ok' in result) return result.room as unknown as RoomData;
    // conflict → retry after small backoff
    await new Promise(r => setTimeout(r, 50 * (attempt + 1)));
  }
  throw new Error('oracleTx: max retries exhausted');
}

/**
 * ⭐⭐⭐v6.265「這一輪 attempt 到底有沒有做那件事」的**唯一**判準（旗標的中央收斂點）。
 *
 * ── 這在修什麼（玩家回報：練習模式對戰手牌無預警重洗）─────────────────────
 * `oracleTx` 內部是**重試迴圈**：409（CAS 輸掉）與逾時都會「重新拉盤面 → 對**新**盤面
 * 重跑 closure → 再寫一次」。但四支呼叫端的旗標（`started` / `didReset`）都宣告在
 * `oracleTx` **外面**、而且每個 attempt **不歸零** —— 只要有任何一輪跑到那一行，
 * 回傳值就永遠是 true，即使真正寫進房間的是**別人**的資料。
 *
 * `startGame` 的後果最嚴重：
 *   attempt1 判定「我要建局」→ `started = true` → PUT 輸掉 CAS（對手先建好了）
 *   → attempt2 讀到房間已有 gameState → closure 原樣寫回（不再建局）
 *   → **但回傳值仍是 true** ⇒ 輸家也以為自己贏了 ⇒ 採用自己的 phantom 局
 *   → 幾秒後輪詢送來 canonical 局（不同 id）⇒ `resolveRoomUpdate` 判 adopt
 *   ⇒ **玩家的手牌整份被換掉＝「無預警重洗」**。
 *
 * ⚠ 為什麼修了很多次還在：Firestore 版（`room.ts` 的 `runTransaction`）回傳值取自
 *   **最終那一輪 closure**，語意本來就是對的 ⇒ github.io 測試站（Firebase 後端）
 *   **永遠重現不了**，只有 .com 正式站（vite 的 oracleSwapPlugin 換成 room-oracle）會發生。
 *
 * ⚠ 觸發前提是「第一發 PUT 沒能在 6 秒內 commit」（`shouldAttemptStartGame` 給 P2 的
 *   fallback grace），而那正是 v6.245 實錄過的族群：開局那一包 48KB 上行實測 86.954 秒才送達。
 *
 * ── 這支做什麼 ────────────────────────────────────────────────────────────
 * 把旗標搬進來，並在**每個 attempt 開頭歸零** ⇒ 回傳的 `marked` 恆等於
 * 「最後那一輪（＝真正被寫進房間的那一輪）closure 的結論」。
 * ⚠ 四支呼叫端一律走這裡、不再各寫一套 —— 同型缺口從此只有一個地方要修。
 * ⚠ 刻意**不**把 `fn` 宣告成 async：維持「呼叫 → 直接回傳」的同一顆 microtask，
 *   一般對局（沒有任何衝突）的行為逐位元不變。
 */
async function oracleTxFlagged(
  roomCode: string,
  fn: (data: RoomData, mark: () => void) => RoomData | Promise<RoomData>,
  opts?: { timeoutMs?: number },
): Promise<{ room: RoomData; marked: boolean }> {
  let marked = false;
  const room = await oracleTx(roomCode, (data) => {
    marked = false;                          // ⭐ 每個 attempt 重判：旗標絕不可以跨輪殘留
    return fn(data, () => { marked = true; });
  }, opts);
  return { room, marked };
}

async function getMyUid(): Promise<string> {
  const { uid } = await oracleAuth();
  return uid;
}

// >>> v6687-retry-room-entry
/** 只有進房或建房時，重簽身分後可用新身分重新計算座位，最多一次。 */
async function withRoomEntryUid<T>(enter: (uid: string) => Promise<T>): Promise<T> {
  const uid = await getMyUid();
  try {
    return await enter(uid);
  } catch (error) {
    if (!(error instanceof OracleRoomIdentityChanged)) throw error;
    return enter(await getMyUid());
  }
}
// <<< v6687-retry-room-entry

// ── CRUD ────────────────────────────────────────────────────────────────────

export async function createRoom(
  roomName: string,
  hostName: string,
  allowUndo: boolean = false,  // v4.75 練習模式
  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）
  extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）；⭐v6.776 onMade：這次開的是哪一間、用哪個身分
): Promise<string> {
  return withRoomEntryUid(uid => createRoomForUid(uid, roomName, hostName, allowUndo, visible, extra));
}

/** ⭐v6.774 對戰位滿了的訊息（畫面用它判斷要不要問「改成觀戰」）。 */
export const SEAT_FULL_MSG = '對戰位已滿';

async function createRoomForUid(
  uid: string, roomName: string, hostName: string, allowUndo: boolean, visible: boolean, extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void },
): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateRoomCode();
    const seats = emptySeats();
    // v4.961：寫入 sign-in email（若有）— 從 firebase auth 拿（即使是 oracle mode）
    const myEmail = auth.currentUser?.email ?? null;
    seats[0] = { role: 'p1', uid, email: myEmail, name: hostName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
    const data: Record<string, unknown> = {
      roomName: roomName.trim() || (hostName + ' 的房間'),
      hostUid: uid,
      hostName,
      status: 'lobby',
      seats,
      memberUids: computeMemberUids(seats),
      gameState: null,
      schemaVersion: SEAT_LAYOUT_VERSION,
      ...(allowUndo ? { allowUndo: true } : {}),
      // v5.003：私密房旗標（預設 true = 公開，只在 false 時寫入省 doc 大小）
      ...(visible === false ? { visible: false } : {}),
      ...(extra?.autoMatch === true ? { autoMatch: true } : {}),   // ⭐v6.645
    };
    // upsert with no expectedVersion → creates if missing
    // ⚠v6.245 建房失敗**有狀態副作用**（伺服器其實建好了、client 卻以為失敗 → 換房號再建一間
    //   ⇒ 大廳出現孤兒房）⇒ 逾時放寬到 60 秒，慢網路不該被誤殺。房間初始 doc 很小（沒有盤面）。
    const result = await oracleUpsertRoom(code, data, undefined, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid });
    if ('ok' in result && result.room._version === 1) { extra?.onMade?.({ uid, made: Number(result.room.createdAt) || 0 }); return code; }
    // hit existing room code → retry with new code
  }
  throw new Error('無法產生唯一房號');
}

/** ⭐v6.775 這個後端的進房支援「指定座位＋核對房間」（好友的加入／觀戰／邀請只在這裡開放；Firestore 版沒有，見 room.ts）。 */
export const FRIEND_SEAT_OK = true;
/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */
/** ⭐v6.777 first：坐對戰位時一起寫入的先後攻偏好（不必坐下後再寫一次）；note：這次有沒有真的送出「坐下」、坐哪一個位子（失敗時呼叫端才知道能不能還）。 */
export interface SeatExpect { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } }
/** ⭐v6.776 這個座位是「哪個房間身分、在哪一間（建立時間）」坐下的 ⇒ 之後要把它還回去，只能動這一個。 */
export interface SeatOwn { uid: string; made: number; at?: number }
/** 指定座位進房的結果：own＝坐下的身分與房間；fresh＝這一次才坐下（不是本來就在裡面）。 */
export type SeatedRoom = Room & { own?: SeatOwn; fresh?: boolean };
/** 純判準（守衛直接實跑）：指定了座位時，這一刻能不能坐。回空字串＝可以。 */
export function seatIssue(cur: Pick<RoomData, 'status' | 'seats' | 'createdAt' | 'spectatorsAllowed'> & { autoMatch?: boolean }, uid: string, want: 'player' | 'watch', exp: SeatExpect = {}): string {
  const seats = cur.seats ?? [], mine = findMySeatIdx(seats, uid);
  if (exp.made && cur.createdAt !== exp.made) return '這個房間已經關閉了';
  if (cur.status === 'ended') return '此房對戰已結束';
  if (mine >= 0 && (want === 'player') === (mine < 2)) return '';   // 本來就坐在要的位子 ⇒ 回去就好（不重寫、不換位）
  if (mine >= 0 && mine < 2) return '你已經坐在這間房的對戰位';
  // ⭐v6.776 在觀戰位、這次要坐對戰位 ⇒ 跟新進來的人用同一套核對（邀請人還在不在、配對房、開打了沒）
  if (exp.by && seats[0]?.uid !== exp.by && seats[1]?.uid !== exp.by) return '邀請你的人已經離開房間';
  if (cur.status === 'lobby' && cur.autoMatch === true) return '這是配對的房間，開打之後才能觀戰';
  if (want === 'watch') return cur.spectatorsAllowed === false ? '房主沒有開放觀戰' : '';
  if (cur.status !== 'lobby') return '房間已經開始對戰';
  return seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '';
}
/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */
export async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<SeatedRoom> {
  const code = roomCode.toUpperCase().trim();
  return withRoomEntryUid(uid => joinRoomForUid(uid, code, guestName, want, exp));
}

async function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<SeatedRoom> {
  const room = await oracleGetRoom(code);
  if (!room) throw new Error('找不到房間，請確認房號');
  const data = room as unknown as RoomData;
  if ((data.schemaVersion ?? 1) < SEAT_LAYOUT_VERSION) {
    throw new Error('此房間是舊版本，請對方建立新房間');
  }
  if (data.status === 'ended') throw new Error('此房對戰已結束');
  // ⭐v6.525：自己本來就坐在這間房（回到自己的房）⇒ 不是觀戰，不受「未開放觀戰」限制（原本對戰中回不去自己的對局）。
  if (data.status === 'playing' && data.spectatorsAllowed === false && findMySeatIdx(data.seats ?? [], uid) < 0) {
    throw new Error('此房對戰中未開放觀戰');
  }

  // ⭐v6.776 指定了座位、而且已經坐在那個位子（重試、換頁接手）⇒ 不再寫一次
  if (want) {
    const at = findMySeatIdx(data.seats ?? [], uid);
    if (at >= 0 && (want === 'player') === (at < 2) && !seatIssue(data, uid, want, exp)) return { ...(data as Room), roomId: code, own: { uid, made: Number(data.createdAt) || 0, at }, fresh: false };
  }
  const was = findMySeatIdx(data.seats ?? [], uid);   // 進來之前坐哪裡（逾時重做時第二輪會看到自己已經坐著，不能在交易裡判斷）
  const note = exp?.note;
  return await oracleTx(code, (cur) => {
    if (note) delete note.own;   // 每一輪重算：上一輪沒寫進去的不算
    const seats = cur.seats ?? [];
    const existingIdx = findMySeatIdx(seats, uid);
    // ⭐v6.775 每一輪交易都用最新的房間重新核對（第一次讀到之後可能已經關觀戰、結束、換人或同房號換了一間）
    const issue = want ? seatIssue(cur, uid, want, exp) : '';
    if (issue) throw new Error(issue);
    const moveUp = want === 'player' && existingIdx >= 2;   // 我在觀戰位、這次要坐對戰位 ⇒ 換過去，原本的觀戰位還回去
    if (existingIdx >= 0 && !moveUp) {
      // 殘留座位 → 更新名字
      const newSeats = seats.map((s, i) => i === existingIdx ? { ...s, name: guestName } : s);
      return { ...cur, seats: newSeats, memberUids: computeMemberUids(newSeats) };
    }
    // v5.127：lobby 階段優先填對戰位 P1/P2（同 room.ts 修法）
    let targetIdx = -1;
    if (cur.status === 'lobby' && want !== 'watch') {
      // lobby：優先填 P1/P2
      for (let i = 0; i < 2; i++) {
        if (seats[i].uid === null) { targetIdx = i; break; }
      }
    }
    if (targetIdx === -1 && want === 'player') throw new Error(SEAT_FULL_MSG);   // ⭐v6.774 由畫面問要不要改成觀戰
    // 找第一個空觀戰位（lobby 對戰位都滿 / playing 階段才走此路）
    if (targetIdx === -1) {
      for (let i = 2; i < seats.length; i++) {
        if (seats[i].uid === null) { targetIdx = i; break; }
      }
    }
    if (targetIdx === -1) throw new Error(cur.status === 'playing' ? '觀戰位已滿' : '房間已滿');
    // v4.961：寫入 sign-in email
    const myEmail = auth.currentUser?.email ?? null;
    const newSeats = seats.map((s, i) => {
      if (moveUp && i === existingIdx) return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
      if (i !== targetIdx) return s;
      return { ...s, replayShare: false, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: (i < 2 && exp?.first) || ('random' as const) };
    });
    if (note) note.own = { uid, made: Number(cur.createdAt) || 0, at: targetIdx };
    return { ...cur, seats: newSeats, memberUids: computeMemberUids(newSeats) };
    // ⚠v6.245 進場＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒（慢網路不該被誤殺）。
  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid }).then(updated => ({ ...updated, roomId: code, own: { uid, made: Number(updated.createdAt) || 0, at: findMySeatIdx(updated.seats ?? [], uid) }, fresh: findMySeatIdx(updated.seats ?? [], uid) !== was }));
}

/** ⭐v6.776 入座失敗是不是「連線問題」（可以再按一次）；房間沒了、滿了、關觀戰這些不是。 */
export function seatRetryable(err: unknown): boolean {
  return isOracleTimeout(err) || err instanceof TypeError || (oracleErrorStatus(err) ?? 0) >= 500 || /max retries exhausted/.test(String((err as Error)?.message ?? ''));
}
/** ⭐v6.776 剛剛坐下、但不該進去了 ⇒ 只把「那一次坐下的那個座位」還回去：身分換了、同房號換了一間、對戰已經開始的對戰位、已經換到別的位子，一律不動。 */
export async function undoSeat(roomCode: string, own: SeatOwn | undefined): Promise<boolean> {
  if (!own?.uid || !own.made || oracleCurrentUid() !== own.uid) return false;
  const KEEP = new Error('keep');
  try {
    await oracleTx(roomCode.toUpperCase(), (cur) => {
      const seats = cur.seats ?? [];
      const i = findMySeatIdx(seats, own.uid);
      if (cur.createdAt !== own.made || i < 0 || i !== own.at || (i < 2 && cur.status !== 'lobby')) throw KEEP;
      const ns = seats.map((s, k) => (k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));
      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };
    }, { expectedUid: own.uid });
    return true;
  } catch (err) { if (err !== KEEP) console.warn('[oracle undoSeat]', err); return false; }
}
/** ⭐v6.776 換頁之後接手剛才坐下的座位：只讀一次，不再寫。座位不在了、換了一間 ⇒ null。 */
export async function seatedRoom(roomCode: string, own: SeatOwn): Promise<{ room: Room; idx: number } | null> {
  const code = roomCode.toUpperCase(), uid = await getMyUid();
  const room = uid === own.uid ? await oracleGetRoom(code) : null;
  if (!room || typeof room !== 'object') return null;
  const data = room as unknown as RoomData, idx = findMySeatIdx(data.seats ?? [], uid);
  return idx >= 0 && data.createdAt === own.made && data.status !== 'ended' ? { room: { ...data, roomId: code } as Room, idx } : null;
}

export async function takeSeat(roomCode: string, targetIdx: number): Promise<void> {
  const uid = await getMyUid();
  if (targetIdx < 0 || targetIdx >= 10) throw new Error('座位編號錯誤');
  await oracleTx(roomCode.toUpperCase(), (data) => {
    if (data.status !== 'lobby') throw new Error('房間已開始，無法移動座位');
    const seats = data.seats;
    const myIdx = findMySeatIdx(seats, uid);
    if (myIdx === targetIdx) return data;
    if (seats[targetIdx].uid !== null) throw new Error('該座位已被占用');
    const myName = myIdx >= 0 ? seats[myIdx].name : null;
    // v4.961：移位也帶上 sign-in email
    const myEmail = auth.currentUser?.email ?? null;
    const newSeats = seats.map((s, i) => {
      if (i === myIdx) {
        return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
      }
      if (i === targetIdx) {
        return { ...s, replayShare: false, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };
      }
      return s;
    });
    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };
    // ⚠v6.245 入座＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒。
  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS });
}

/**
 * v6.267：連同 `deckId` 一起寫進座位。
 *   伺服器 v6.266 的 `/api/match-result` 會從房間 seat 把 deckId 補進 matchRecords
 *   （**兩側都補得到**——payload 只有送出的那一側知道自己用哪一副）。
 * ⚠ 沒帶 deckId 時寫 null（與 v6.266 的行為等價：欄位查不到就什麼都不記）。
 */
export async function setSeatDeck(roomCode: string, deckEntries: DeckEntry[], deckId?: string | null): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0) throw new Error('你不在此房間');
    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設牌組');
    const newSeats = data.seats.map((s, i) =>
      i === myIdx ? { ...s, replayShare: false, deckEntries, deckId: deckId ?? null, ready: false } : s
    );
    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };
  });
}

export async function setSeatReady(roomCode: string, ready: boolean, replayShare = false): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0) throw new Error('你不在此房間');
    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');
    if (data.status !== 'lobby' || data.gameState) throw new Error('對戰已開始');
    const seat = data.seats[myIdx];
    if (ready && countDeckCards(seat.deckEntries) !== 60) {
      throw new Error('請先選擇 60 張牌組');
    }
    const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready, replayShare: ready && replayShare === true } : s);
    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };
  });
}

export async function setSeatFirstChoice(roomCode: string, choice: 'random' | 'first' | 'second' | 'opponent', made?: number): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (made && data.createdAt !== made) throw new Error('這個房間已經換了一間');   // ⭐v6.777 同房號的新房不動
    if (myIdx < 0) throw new Error('你不在此房間');
    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設先後攻偏好');
    const newSeats = data.seats.map((s, i) =>
      i === myIdx ? { ...s, firstChoicePreference: choice } : s
    );
    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };
  });
}

export async function setSpectatorsAllowed(roomCode: string, allowed: boolean): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可改觀戰開關');
    return { ...data, spectatorsAllowed: allowed };
  });
}

/**
 * v5.329 設定房間「對手閒置判定獲勝」秒數 — Oracle 版（clamp 60~300、snap 30 秒）。
 */
export async function setIdleTimeout(roomCode: string, sec: number): Promise<void> {
  const uid = await getMyUid();
  const clamped = Math.min(300, Math.max(60, Math.round(sec / 30) * 30));
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可改閒置判定時間');
    return { ...data, idleTimeoutSec: clamped };
  });
}

/**
 * v5.225 宣告對手棄權 — Oracle 版本，鏡射 room.ts 同名函式。
 */
/**
 * v5.605：宣告對手棄權前，用「最新伺服器盤面」確認真的還在等對手動作。
 *   防「對手其實已補位/行動，但我方畫面 stale 沒同步 → 仍宣告獲勝 / 反被誤判」的情況。
 *   邏輯鏡射 +page.svelte isWaitingOnOpponent。
 */
function _waitingOnOpp(gs: any, seat: 0 | 1): boolean {
  if (!gs) return false;
  const opp = (1 - seat) as 0 | 1;
  // v5.697：setup 階段——我已放置+準備、對手還沒 → 等對手（與前端 isWaitingOnOpponent 一致；
  //   修對手 setup 掛機無法宣告棄權。startGame 已設 room status='playing',故 claim 的 status gate 會過）。
  if (gs.phase === 'setup') { const sd = gs.setupDone || []; return !!sd[seat] && !sd[opp]; }
  if (gs.phase !== 'playing') return false;
  if (gs.pendingSelection) return gs.pendingSelection.actorIdx === opp;
  // v5.698：待拿獎賞卡（pendingPrizes）→ 由該方拿取（與前端 isWaitingOnOpponent / 錦標賽 tCurrentActorSeat 一致）。
  const pp = gs.pendingPrizes;
  if (pp && (pp[opp] || 0) > 0) return true;
  if (pp && (pp[seat] || 0) > 0) return false;
  const oppP = gs.players?.[opp], meP = gs.players?.[seat];
  if (oppP && oppP.active == null && (oppP.bench?.length ?? 0) > 0) return true;
  if (meP && meP.active == null && (meP.bench?.length ?? 0) > 0) return false;
  return gs.activePlayerIndex === opp;
}

export async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {
  const uid = oracleCurrentUid();
  if (!uid) return false;
  const code = roomCode.toUpperCase();
  try {
    await oracleTx(code, (cur) => {
      if (cur.status !== 'playing' || !cur.gameState) throw new Error('NOT_PLAYING');
      const myIdx = findMySeatIdx(cur.seats, uid);
      if (myIdx !== mySeatIdx) throw new Error('NOT_ME');
      const myGs = cur.gameState;
      // v5.605：以最新伺服器盤面再驗證——對手其實已行動(我方畫面 stale)→ 不判
      if (!_waitingOnOpp(myGs as any, mySeatIdx)) throw new Error('OPP_ACTED');
      if (stillOk && !stillOk(myGs as GameState)) throw new Error('OPP_ACTED');   // ⭐v6.751 積分賽「連續 3 回合沒操作」：對手剛回來動過 ⇒ 不判
      const oppIdx = (1 - mySeatIdx) as 0 | 1;
      const oppName = myGs.players?.[oppIdx]?.name ?? ('P' + (oppIdx + 1));
      const myName = myGs.players?.[mySeatIdx]?.name ?? ('P' + (mySeatIdx + 1));
      const forfeitGame = {
        ...myGs,
        phase: 'game-over' as const,
        winner: mySeatIdx,
        winReason: oppName + ' 長時間無回應，被宣告棄權',
        log: [
          ...(myGs.log ?? []),
          { turn: myGs.turn, playerIndex: null, message: oppName + ' 長時間無回應，' + myName + ' 宣告對手棄權獲勝', timestamp: gameClockNow() },
        ],
      };
      return { ...cur, gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended' };
    });
    return true;
  } catch (err: any) {
    if (err && (err.message === 'OPP_ACTED' || err.message === 'NOT_PLAYING' || err.message === 'NOT_ME')) return false;
    console.warn('[oracle claimOpponentForfeit]', err);
    return false;
  }
}

// >>> v6525-release-lobby
/**
 * ⭐v6.525 開新房時釋放自己留在大廳的舊房（Fable 審查 P2-3）：**只在交易當下仍是 lobby** 才把我的座位清掉。
 *   ⚠ 不走 leaveRoom：leaveRoom 會重新讀狀態，若舊房剛好轉成對戰中（對手準備好自動開局）就走「投降判對手勝」。
 *   ⚠ 清空後不刪房：房主位空了大廳就不列（isLobbyHostDead），伺服器 5 分鐘後清掉；
 *     刪房要另外一發、中間有人加入就會把他的房刪掉（leaveRoom 既有的競態，這裡不複製）。
 */
export async function releaseLobbySeat(roomCode: string, expected?: { uid: string; room: OracleRoom }, made?: number): Promise<boolean> {
  const uid = expected?.uid ?? oracleCurrentUid();
  if (!uid || oracleCurrentUid() !== uid) return false;
  const NOT_LOBBY = new Error('not-lobby');
  try {
    await oracleTx(roomCode.toUpperCase(), (cur) => {
      if (cur.status !== 'lobby' || (expected && cur.createdAt !== expected.room.createdAt) || (made && cur.createdAt !== made)) throw NOT_LOBBY;   // ⭐v6.777 made：同房號的新房不動
      const seats = cur.seats ?? [];
      const i = findMySeatIdx(seats, uid);
      if (i < 0) throw NOT_LOBBY;
      const ns = seats.map((s, k) =>
        k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s
      );
      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };
    }, { expectedUid: uid, initialRoom: expected?.room });
    return true;
  } catch (err) {
    if (err !== NOT_LOBBY) console.warn('[oracle releaseLobbySeat]', err);
    return false;
  }
}
// <<< v6525-release-lobby
/** ⭐v6.774 好友邀請沒有人接受：房裡只剩我一個人（對戰位、觀戰位都沒有別人）而且還沒開打，才把座位還回去。剛好有人進來 ⇒ 不動，回 false。 */
export async function closeRoomIfAlone(roomCode: string, own?: SeatOwn): Promise<boolean> {
  const uid = oracleCurrentUid();
  if (!uid || (own && own.uid !== uid)) return false;   // ⭐v6.776 own：只收當初開的那一間、那個身分
  const KEEP = new Error('keep');
  try {
    await oracleTx(roomCode.toUpperCase(), (cur) => {
      const seats = cur.seats ?? [];
      const i = findMySeatIdx(seats, uid);
      if ((own && cur.createdAt !== own.made) || cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;
      const ns = seats.map((s, k) => (k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));
      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };
    }, { expectedUid: uid });
    return true;
  } catch (err) {
    if (err !== KEEP) console.warn('[oracle closeRoomIfAlone]', err);
    return false;
  }
}

export async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<GameState | void> {
  const uid = oracleCurrentUid();
  if (!uid) return;
  const code = roomCode.toUpperCase();
  try {
    const room = await oracleGetRoom(code);
    if (!room) return;
    const data = room as unknown as RoomData;
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0) return;
    // v4.499 playing 期間棄賽 — 設 gameState.phase='game-over' + winner=對手 + status='ended'
    if (forfeitGameId !== undefined) {
      if (typeof forfeitGameId !== 'string' || !forfeitGameId || data.status !== 'playing' || data.gameState?.id !== forfeitGameId
        || myIdx > 1 || oracleCurrentUid() !== uid) return;
      const staleSurrender = new Error('stale-surrender');
      const committed = await oracleTx(code, (cur) => {
        if (cur.status !== 'playing' || cur.createdAt !== data.createdAt || cur.gameState?.id !== forfeitGameId
          || findMySeatIdx(cur.seats, uid) !== myIdx) throw staleSurrender;
        const myGs = cur.gameState;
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
        return { ...cur, gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended' };
      }, { expectedUid: uid }).catch(error => { if (error !== staleSurrender) throw error; });
      const final = committed?.gameState;
      if (final?.id === forfeitGameId && final.phase === 'game-over') return final;
      return;
    }
    // ⭐⭐⭐v6.197 觀戰者離開房間要真的把觀戰位還回去。
    //   舊碼在這裡是 `if (data.status !== 'lobby') return;` —— 對戰中（playing）的觀戰者
    //   按下「離開」之後，伺服器上他還坐在那個觀戰位：觀戰位只有 8 個，殘留會把後面的人
    //   擋在「觀戰位已滿」外面，memberUids 也一直帶著他。
    //   ⚠ 只放行觀戰位（>= 2）：P1/P2 在 playing 的離場語義是上面那段「棄賽判對手勝」，
    //     這裡一個字都不可以碰到他們。
    //   ⚠ 交易內要**重新**找一次自己的座位（上面讀到的 data 可能已經過期）。
    if (data.status !== 'lobby') {
      if (myIdx < 2) return;
      const staleSpectator = new Error('stale-spectator');
      await oracleTx(code, (cur) => {
        const seats = cur.seats ?? [];
        const i = findMySeatIdx(seats, uid);
        if (i < 2 || cur.createdAt !== data.createdAt) throw staleSpectator;
        const ns = seats.map((s, k) =>
          k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s
        );
        return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };
      }, { expectedUid: uid }).catch(error => { if (error !== staleSpectator) throw error; });
      return;
    }
    // 用交易最新資料清席，避免配對取消和開局交錯時覆寫新座位或刪掉對戰房。
    await releaseLobbySeat(code, { uid, room });
  } catch (err) {
    console.warn('[oracle leaveRoom]', err);
  }
}

// ── Rematch (v3.96 對稱設計) ─────────────────────────────────────────

export async function setRematchReady(roomCode: string, ready: boolean): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('只有 P1/P2 可使用再來一局');
    const cur = data.rematchReady ?? {};
    const newReady = { ...cur, [myIdx]: ready };
    return { ...data, rematchReady: newReady };
  });
}

export async function checkAndAcceptRematch(roomCode: string): Promise<boolean> {
  try {
    // ⭐v6.265 同型缺口：旗標一律走 oracleTxFlagged（每個 attempt 重判）。
    const { marked: didReset } = await oracleTxFlagged(roomCode.toUpperCase(), (data, mark) => {
      const ready = data.rematchReady ?? {};
      if (!ready[0] || !ready[1]) return data;
      const newSeats = data.seats.map(s => ({ ...s, ready: false }));
      mark();
      // delete field via null (前端 ?? 處理)
      return {
        ...data,
        gameState: null,
        status: 'lobby',
        seats: newSeats,
        memberUids: computeMemberUids(newSeats),
        rematchReady: null,
      } as unknown as RoomData;
    });
    return didReset;
  } catch (err) {
    console.error('[checkAndAcceptRematch] failed:', err);
    return false;
  }
}

// ── Restart (v4.60 對局中重新開局) ────────────────────────────────────

export async function proposeRestart(roomCode: string): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can propose restart');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    const count = data.restartProposalCount ?? 0;
    const cur = data.restartProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const newProposed = { ...cur, [myIdx]: true };
    return {
      ...data,
      restartProposed: newProposed,
      restartProposedAt: Date.now(),
      restartProposalCount: count + 1,
      restartRejectedAt: null,
      restartConcededBy: null,   // ⭐v6.582 一般提議 ⇒ 不是認輸
    } as unknown as RoomData;
  });
}

// >>> v6582-concede-restart
/**
 * ⭐v6.582 認輸並提議重新開局（同一筆交易）：
 *   ① 這一局立刻結束、對手獲勝（status='ended'，跟投降離開同一種正式結果，對戰紀錄照常記）；
 *   ② 同時送出重新開局提議（restartProposed[我]=true、count+1 ⇒ 對手端 phantom 防護會放行新局）；
 *   ③ restartConcededBy 標記是誰認輸，對手端的詢問視窗據此改寫文案。
 *   對手同意 ⇒ checkAndAcceptRestart 用同一副牌組重開；拒絕／逾時 ⇒ 停在結算畫面（認輸不收回）。
 */
export async function concedeAndProposeRestart(roomCode: string): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can concede');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    const cur = data.restartProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const conceded = buildConcededGame(data.gameState as any, myIdx, gameClockNow());
    if (!conceded) throw new Error('game already over');
    return {
      ...data,
      gameState: JSON.parse(JSON.stringify(conceded)),
      status: 'ended',
      restartProposed: { [myIdx]: true },
      restartProposedAt: Date.now(),
      restartProposalCount: (data.restartProposalCount ?? 0) + 1,
      restartRejectedAt: null,
      restartConcededBy: myIdx,
    } as unknown as RoomData;
  });
}
// <<< v6582-concede-restart

export async function respondRestart(roomCode: string, accept: boolean): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can respond');
    const cur = data.restartProposed ?? {};
    if (!cur[1 - myIdx]) throw new Error('opponent did not propose');
    if (accept) {
      return { ...data, restartProposed: { ...cur, [myIdx]: true } } as unknown as RoomData;
    }
    return {
      ...data,
      restartProposed: null,
      restartProposedAt: null,
      restartRejectedAt: Date.now(),
      restartConcededBy: null,   // ⭐v6.582（審查 P3-1）提議結束就清掉認輸標記
    } as unknown as RoomData;
  });
}

export async function cancelRestart(roomCode: string): Promise<void> {
  try {
    await oracleTx(roomCode.toUpperCase(), (data) => {
      if (!data.restartProposed) return data;
      return { ...data, restartProposed: null, restartProposedAt: null, restartConcededBy: null } as unknown as RoomData;   // ⭐v6.582 一併清認輸標記
    });
  } catch (err) {
    console.warn('[cancelRestart]', err);
  }
}

export async function checkAndAcceptRestart(roomCode: string, pool: Map<string, Card>): Promise<boolean> {
  try {
    // ⭐v6.265 同型缺口：旗標一律走 oracleTxFlagged（每個 attempt 重判）。
    const { marked: didReset } = await oracleTxFlagged(roomCode.toUpperCase(), (data, mark) => {
      const p = data.restartProposed ?? {};
      if (!p[0] || !p[1]) return data;
      const p1 = data.seats[0];
      const p2 = data.seats[1];
      if (!p1.deckEntries || !p2.deckEntries) return data;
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
      mark();
      return {
        ...data,
        gameState: JSON.parse(JSON.stringify({ ...newGame, replayShared: data.gameState?.replayShared === true })),
        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中（一般重開本來就是 playing，不變）
        restartProposed: null,
        restartProposedAt: null,
        restartConcededBy: null,
        rematchReady: null,         // ⭐v6.582（審查 P3-2）認輸後有人先按了「再來一局」⇒ 重開了就清掉，不帶到下一局
      } as unknown as RoomData;
    });
    return didReset;
  } catch (err) {
    console.error('[checkAndAcceptRestart] failed:', err);
    return false;
  }
}

// ── v5.182 propose-return-to-room (回房間選牌組) — Oracle 版仿 restart pattern ─

export async function proposeReturnToRoom(roomCode: string): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can propose');
    if (data.status !== 'playing' || !data.gameState) throw new Error('game not in progress');
    const count = data.returnRoomProposalCount ?? 0;
    const cur = data.returnRoomProposed ?? {};
    if (cur[myIdx] || cur[1 - myIdx]) throw new Error('proposal already in progress');
    const newProposed = { ...cur, [myIdx]: true };
    return {
      ...data,
      returnRoomProposed: newProposed,
      returnRoomProposedAt: Date.now(),
      returnRoomProposalCount: count + 1,
      returnRoomRejectedAt: null,
    } as unknown as RoomData;
  });
}

export async function respondReturnToRoom(roomCode: string, accept: boolean): Promise<void> {
  const uid = await getMyUid();
  await oracleTx(roomCode.toUpperCase(), (data) => {
    const myIdx = findMySeatIdx(data.seats, uid);
    if (myIdx < 0 || myIdx > 1) throw new Error('only P1/P2 can respond');
    const cur = data.returnRoomProposed ?? {};
    if (!cur[1 - myIdx]) throw new Error('opponent did not propose');
    if (accept) {
      return { ...data, returnRoomProposed: { ...cur, [myIdx]: true } } as unknown as RoomData;
    }
    return {
      ...data,
      returnRoomProposed: null,
      returnRoomProposedAt: null,
      returnRoomRejectedAt: Date.now(),
    } as unknown as RoomData;
  });
}

export async function cancelReturnToRoom(roomCode: string): Promise<void> {
  try {
    await oracleTx(roomCode.toUpperCase(), (data) => {
      if (!data.returnRoomProposed) return data;
      return { ...data, returnRoomProposed: null, returnRoomProposedAt: null } as unknown as RoomData;
    });
  } catch (err) {
    console.warn('[cancelReturnToRoom]', err);
  }
}

export async function checkAndAcceptReturnToRoom(roomCode: string): Promise<boolean> {
  try {
    // ⭐v6.265 同型缺口：旗標一律走 oracleTxFlagged（每個 attempt 重判）。
    const { marked: didReset } = await oracleTxFlagged(roomCode.toUpperCase(), (data, mark) => {
      const p = data.returnRoomProposed ?? {};
      if (!p[0] || !p[1]) return data;
      const newSeats = data.seats.map(s => ({ ...s, ready: false }));
      mark();
      return {
        ...data,
        // v5.183: status 'waiting' → 'lobby' (同 rematch path, onRoom L4187 偵測)
        status: 'lobby',
        gameState: null,
        seats: newSeats,
        returnRoomProposed: null,
        returnRoomProposedAt: null,
      } as unknown as RoomData;
    });
    return didReset;
  } catch (err) {
    console.error('[checkAndAcceptReturnToRoom] failed:', err);
    return false;
  }
}

// ── Game flow ───────────────────────────────────────────────────────────────

export async function startGame(roomCode: string, gameState: GameState): Promise<boolean> {
  try {
    const { room, marked } = await oracleTxFlagged(roomCode.toUpperCase(), (data, mark) => {
      if (data.status !== 'lobby') return data;
      if (data.gameState) return data;
      // 每輪重試都取交易內最新座位，贏得建局的一方也使用這份盤面。
      gameState.replayShared = agreedReplayShare(data.seats);
      // ⭐v6.761 寫入途中對方剛好離開（這一輪是撞版本後重做）⇒ 不開一局對面沒有人的對戰
      if (Array.isArray(data.seats) && data.seats.length > 1 && (!data.seats[0]?.uid || !data.seats[1]?.uid)) return data;
      mark();
      return {
        ...data,
        gameState: JSON.parse(JSON.stringify(gameState)),
        status: 'playing',
      };
      // ⚠v6.245 開局＝封包最大（整包盤面）且「失敗有狀態副作用」⇒ 逾時放寬到 60 秒。
    }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS });
    // ⭐⭐⭐v6.265【結構性複驗】以 `oracleTx` 回傳的**最終房間**為準：房間裡的那一局是不是我這一局。
    //   為什麼要多這一層（而不是只把旗標歸零）：`marked` 只回答「最後一輪有沒有寫」，
    //   而我們真正要問的是「房間現在採用的是誰的局」。這一條**結構上**涵蓋
    //   409／逾時／「PUT 其實送達了只是回應逾時」等所有路徑，不必逐條列舉失敗形狀
    //   —— 逐條列舉正是這個 bug 反覆漏掉的原因。
    //   ⭐ 順帶救回一條原本會誤判的：我方 PUT 已送達、只是回應逾時 ⇒ 房間就是我這一局
    //     ⇒ `marked` 會是 false（重試那一輪不再建局），但這裡判得出 won = true。
    // ⚠ fail-safe：伺服器的 PUT 回應若沒把 `gameState` 帶回來（欄位缺席／舊伺服器／回應被裁切），
    //   `finalId` 會是 undefined ⇒ 退回 `marked`（此時已是 per-attempt 的正確值）。
    //   **絕不可以**因為讀不到一個欄位就把建局整個關掉（那會是比原 bug 更大的事故）。
    const finalId = (room as unknown as { gameState?: { id?: unknown } | null } | null | undefined)
      ?.gameState?.id;
    if (typeof finalId === 'string' && typeof gameState.id === 'string') {
      if (finalId !== gameState.id) return false;
      gameState.replayShared = room.gameState?.replayShared === true;
      return true;
    }
    return marked;
  } catch (err) {
    // v6.055 診斷：同 room.ts —— 留一份錯誤給 UI 顯示，否則建局失敗完全無聲。
    (globalThis as unknown as { __ptcgStartGameError?: string }).__ptcgStartGameError =
      (err as Error)?.message ?? String(err);
    console.error('[oracle startGame]', err);
    return false;
  }
}

export async function pushGameState(
  roomCode: string,
  gameState: GameState,
  opts?: { mySeat?: 0 | 1 | null },
): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => {
    // v5.346：回退防護 — 防止「stale 本地 push 覆蓋房間更新的狀態」。
    //   根因：optimistic UI 讓玩家在前一個 push（如寶芬/搜尋的 pending 狀態）尚未 commit 前就點了
    //   下一步，兩個 pushGameState 的 oracleTx 可能 out-of-order commit（後到的是『較早』狀態），
    //   把房間洗回舊狀態 → 對手畫面回退/沒顯示、自己端 pending 被 poll 讀回重觸發（寶芬畫面再閃一次）。
    //   修法：playing 期間，若我方 gameState 比房間現有『嚴格較舊』(log 長度為單調序) → 不覆蓋，
    //   保留房間較新狀態（idempotent；本地稍後由 poll 收斂到較新）。不擋等長，避免雙端互卡。
    const cur = (data as unknown as { gameState?: GameState | null }).gameState;
    if (shouldSkipStalePush(gameState, cur)) {
      return data; // 我方較舊 → 略過寫入，不 regress 房間（邏輯抽至 sync-guards.shouldSkipStalePush）
    }
    // ⭐⭐⭐v6.309 setup 期間先與房間現況做「每座位同源、單調」合併再寫（sync-guards.mergeForSetupPush）：
    //   我這一半恆用我的、對手那一半取房間與我之中較前進的 ⇒ 我的舊 push 再也蓋不掉對手較新的一半
    //   （玩家回報：補抽到的牌被洗回牌庫）。零額外請求：用的就是這一輪 oracleTx 本來就讀到的 cur；
    //   409 重試的每一輪都對新 cur 重算（純函式）。非 setup／不同局／不知座位 ⇒ 原樣（與 v6.308 逐字相同）。
    //   ⚠ `typeof` 防衛：test-v6265/v6270/v6279 的 CJS stub 只給 sync-guards 一個 shouldSkipStalePush ——
    //     識別字缺席時走原樣（＝那些守衛驗的 BASE 行為），同 v6.270 deltaPutBase 的寫法。
    const toWrite = (typeof mergeForSetupPush === 'function') ? mergeForSetupPush(gameState, cur, opts?.mySeat) : gameState;
    return {
      ...data,
      gameState: JSON.parse(JSON.stringify(toWrite)),
      status: toWrite.phase === 'game-over' ? 'ended' : 'playing',
    };
  });
}

// >>> v6745-push-if
/** ⭐v6.745 有條件推送：對「伺服器當下的盤面」判斷 ok 才寫（與寫入同一個 CAS 交易）；不符 ⇒ 一個位元都不寫、回 false。 */
export async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {
  const SKIP = new Error('push-if-skip');
  try {
    await oracleTx(roomCode.toUpperCase(), (data) => {
      if (!ok((data as unknown as { gameState?: GameState | null }).gameState ?? null)) throw SKIP;
      return { ...data, gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing' };
    });
    return true;
  } catch (e) { if (e === SKIP) return false; throw e; }
}
// <<< v6745-push-if

/**
 * v5.390 悔棋專用推送（Oracle）。
 *   ⚠️ 故意「不」套用 pushGameState 的單調 stale guard — 悔棋 rollback 的 log 比房間現有短，
 *   若走一般 push 會被那道 guard 擋掉、根本寫不進房間（正式站毀棋失效的直接根因）。
 *   atomic：同一個 oracleTx 寫 gameState + 清 undoRequest + bump lastUndoApplyAt 一次性標記。
 */
export async function pushUndoRollback(roomCode: string, gameState: GameState): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => ({
    ...data,
    gameState: JSON.parse(JSON.stringify(gameState)),
    status: gameState.phase === 'game-over' ? 'ended' : 'playing',
    undoRequest: undefined,
    lastUndoApplyAt: Date.now(),
  }));
}

// ── Subscribe (polling) ─────────────────────────────────────────────────────

/**
 * v6.216③:休閒對戰盤面輪詢的自適應檔位（純函式，守衛直接實跑）。
 *   - 觀戰者:4000 / 6000(背景) — v5.777 既有行為不變。
 *   - 對戰者背景分頁:2500 — v5.359 既有行為不變。
 *   - 對戰者前景:等對手動作維持 500(快檔不變);「明確等待自己輸入」時降到 1000。
 *   查證(v6.216):自己回合時對手仍可能寫盤面的路徑裡,唯一需要即時反映的是
 *   「我方效果把選擇權交給對手」(pendingSelection / pendingChainQueue)——由 caller 的
 *   waitingSelfInput 定義排除(盤面上有任何 pending 就不算等待自己輸入,比逐項判 actorIdx
 *   更保守);其餘(對手投降/悔棋請求/心跳)皆低頻事件,晚半秒看到無感。
 */
export function computeCasualRoomPollMs(bg: boolean, spectator: boolean, waitingSelfInput: boolean): number {
  if (spectator) return bg ? 6000 : 4000;
  if (bg) return 2500;
  return waitingSelfInput ? 1000 : 500;
}

export function subscribeRoom(roomCode: string, callback: (room: Room | null) => void, isSpectator?: () => boolean, isWaitingSelfInput?: () => boolean): () => void {
  const code = roomCode.toUpperCase();
  return oraclePollRoom(code, (room) => {
    if (!room) { callback(null); return; }
    callback({ ...(room as unknown as RoomData), roomId: code });
    // v5.347：自適應輪詢間隔 — 前景(分頁可見)時加快、對手動作更即時；
    //   背景(document.hidden)時放慢以省手機電量/行動數據。
    //   只改 cadence，不動 callback/merge/push；callback 仍只在 _version 變化時觸發。
  }, () => {
    // v6.216③:檔位決策收斂到 computeCasualRoomPollMs;isWaitingSelfInput 缺席或丟例外
    //   一律當 false ⇒ 行為退回 v5.777/v5.359 的 500/2500/4000/6000,絕不因新參數變慢。
    const bg = (typeof document !== 'undefined' && document.hidden);
    let waiting = false;
    try { waiting = isWaitingSelfInput?.() === true; } catch { waiting = false; }
    return computeCasualRoomPollMs(bg, isSpectator?.() === true, waiting);
  });
}

/**
 * v6.217①② 大廳列表的「client 端顯示過濾+排序」(從 subscribeOpenRooms 抽出的純函式)。
 * ⚠ 這一段**每個 tick 都要重跑**——即使伺服器回 204(內容沒變):
 *   isLobbyHostDead(心跳 3 分鐘過期)與 isLobbyTooOld(開房超過 10 分鐘)都是「拿當下
 *   時間跟房間欄位比」的判斷,資料不變、時間也會走,死房/殭屍房要靠重跑才會從列表消失。
 */
export function filterAndSortOpenRooms(all: OracleRoom[]): Room[] {
  const rooms = all
    .filter(r => {
      if ((r.schemaVersion ?? 1) < SEAT_LAYOUT_VERSION) return false;
      if (r.status === 'playing' && r.spectatorsAllowed === false) return false;
      // v5.004：私密房 (visible === false) 不出現在大廳列表，只能透過房號加入
      if (r.visible === false) return false;
      // ⭐v6.645 自動配對開的房：等待中（兩人還在進房、帶牌組）不列出，免得路人搶先坐進空位；開打後照常列在「對戰中」供觀戰
      if (r.status === 'lobby' && (r as { autoMatch?: boolean }).autoMatch === true) return false;
      // v5.393：房主(座位0)心跳過期 > 3min 的 lobby 死房不列出（可逆）
      if (isLobbyHostDead(r as unknown as RoomData)) return false;
      // v5.463：開房超過 10 分鐘的 lobby 房不列出（房主長掛分頁的殭屍練習房；用 createdAt 因 updatedAt 被心跳 bump）
      if (isLobbyTooOld(r as unknown as RoomData)) return false;
      return true;
    })
    .map(r => ({ ...(r as unknown as RoomData), roomId: r._id }) as Room);
  rooms.sort((a, b) => {
    const ta = (a.createdAt as number) ?? 0;
    const tb = (b.createdAt as number) ?? 0;
    return tb - ta;
  });
  return rooms;
}

export function subscribeOpenRooms(callback: (rooms: Room[], raw?: Room[]) => void, onError?: (err: Error) => void, pace: () => number = () => 4000): () => void {
  // >>> v6525-my-old-rooms
  // ⭐v6.525：除了「給別人看的」過濾後列表，也把**未過濾**的原始列表交出去（房主自己的房被死房／過久／私密房規則
  //   藏起來時仍要能回去；見 casual-reclaim.ts）。只做 _id → roomId 的形狀轉換，不過濾、不排序。
  //   ⚠ 寫在函式裡面（同 v6467 的理由）：多支舊守衛是把這支函式原文抽出來實跑的。
  const rawRooms = (all: OracleRoom[]): Room[] => (Array.isArray(all) ? all : []).map(r => ({ ...(r as unknown as RoomData), roomId: r._id }) as Room);
  // <<< v6525-my-old-rooms
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let _inFlight = false;   // ⭐v6.467 回前景補抓時不可以跟在途的那一發重疊
  // >>> v6467-hidden-poll
  // ⭐v6.467（全站 audit 2026-10-03）：分頁**隱藏**時降頻，回到前景**立刻補抓一發**（前景節奏一個字都不改）。
  //   原本背景照打（Chrome 要隱藏滿 5 分鐘才會自己節流）。回前景立刻補抓 ⇒ 玩家看到的畫面不會比原本晚。
  //   ⚠ 寫在函式裡面（不抽成模組層 helper）：多支舊守衛是把這支函式原文抽出來實跑的；沒有 document 時一律當前景。
  const _hidden = (): boolean => { try { return typeof document !== 'undefined' && document.visibilityState === 'hidden'; } catch { return false; } };
  const _onVisible = (poke: () => void): (() => void) => {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return () => {};
    const h = () => { if (!_hidden()) poke(); };
    document.addEventListener('visibilitychange', h);
    return () => { try { document.removeEventListener('visibilitychange', h); } catch { /* ignore */ } };
  };
  // <<< v6467-hidden-poll
  // ⭐⭐⭐v6.177 同一條「載入時不要清空已顯示資料」的紀律（與錦標賽賽程同型）：
  //   舊寫法 `.catch(() => [])` 把「請求失敗」偽裝成「伺服器說沒有房間」——
  //   callback([]) 之後大廳的房間列表整個消失，還顯示成「目前沒有公開房間」
  //   （openRoomsErr 同時被清成 ''），玩家完全看不出是連線問題；而且每 2 秒重跑一次。
  //   ⚠ 一定要用 null 而不是 [] 來表達失敗，否則「伺服器權威地說沒有房間」與「抓不到」
  //     就分不出來（v6.138 的同型教訓）。
  //   ⚠⚠ 逐 kind 保留、**不是**整發放棄：若 'playing' 這一支長期壞掉而 'lobby' 正常，
  //     整發放棄會讓休閒大廳完全凍結（新開的房永遠看不到）——Fable 5 審查點名。
  let _lastLobby: OracleRoom[] | null = null;
  let _lastPlaying: OracleRoom[] | null = null;
  // ⭐v6.217①② 合併+增量輪詢狀態機:
  //   _combinedMode: null=還沒探測 / true=伺服器支援(一發拿兩組+204 增量) / false=退回兩支舊輪詢。
  //   ⚠ 判定「不支援」只認 ROOMS_COMBINED_UNSUPPORTED 哨兵(=200 但沒有 combined:true 旗標);
  //     網路錯誤**不算**不支援——尖峰時最容易網路錯誤,若因此永久退回兩支舊輪詢,
  //     減量效果會在最需要它的時候消失。
  let _combinedMode: boolean | null = null;
  let _lastH: string | null = null;
  let _lastAll: OracleRoom[] | null = null;
  const legacyTick = async () => {
    if (!alive) return;
    _inFlight = true;   // ⭐v6.469 舊協定也記在途（回前景補抓才不會疊發；Fable 審查 v6.467 第 3 點）
    try {
      const [lobbyRes, playingRes] = await Promise.all([
        oracleListRooms('lobby').catch(() => null),
        oracleListRooms('playing').catch(() => null),
      ]);
      const lobby = adoptOrKeep<OracleRoom[] | null>(_lastLobby, lobbyRes as OracleRoom[] | null).data;
      const playing = adoptOrKeep<OracleRoom[] | null>(_lastPlaying, playingRes as OracleRoom[] | null).data;
      if (lobbyRes !== null) _lastLobby = lobbyRes as OracleRoom[];
      if (playingRes !== null) _lastPlaying = playingRes as OracleRoom[];
      // 從來沒有成功過（兩邊都還是 null）⇒ 這一發沒有任何可顯示的資料，不 callback，
      //   讓畫面維持既有的「載入中／空狀態」，而不是被填成假的「目前沒有公開房間」。
      if (lobby === null && playing === null) {
        _inFlight = false;
        if (alive) timer = setTimeout(legacyTick, _hidden() ? 10000 : pace());
        return;
      }
      { const _all = [...(lobby ?? []), ...(playing ?? [])] as OracleRoom[]; callback(filterAndSortOpenRooms(_all), rawRooms(_all)); }   // v6525-my-old-rooms：多給未過濾的原始列表
    } catch (err) {
      console.warn('[subscribeOpenRooms]', err);
      onError?.(err as Error);
    }
    _inFlight = false;
    if (alive) timer = setTimeout(legacyTick, _hidden() ? 10000 : pace());
  };
  const tick = async () => {
    if (!alive) return;
    if (_combinedMode === false) { void legacyTick(); return; }  // 防禦:切換後 tick 不該再被排到
    _inFlight = true;
    try {
      const r = await oracleListRoomsCombined(_lastH);
      if (r === ROOMS_COMBINED_UNSUPPORTED) {
        // 舊伺服器(或 middleware 沒 hoist 成功):**這一發就**改跑舊的兩支輪詢,不空等一輪;
        // legacyTick 自己排程,本 tick 從此不再進場。
        _combinedMode = false;
        void legacyTick();
        return;
      }
      _combinedMode = true;
      if (r === ROOMS_UNCHANGED) {
        // 204:內容沒變 ⇒ 沿用上一包原始資料**重跑過濾**(死房/殭屍房判定是時間函數,見
        // filterAndSortOpenRooms 的說明)。理論上第一發不帶 h 不可能拿到 204;防禦性起見
        // 沒有上一包就當作「這一發沒資料」,維持畫面既有狀態。
        if (_lastAll !== null) callback(filterAndSortOpenRooms(_lastAll), rawRooms(_lastAll));
      } else {
        _lastAll = r.rooms;
        _lastH = r.h;
        callback(filterAndSortOpenRooms(r.rooms), rawRooms(r.rooms));
      }
    } catch (err) {
      // 網路失敗:不清空、不退回舊協定(v6.177 紀律+上方 _combinedMode 說明);
      // 有上一包就重跑過濾讓列表維持可見。
      console.warn('[subscribeOpenRooms]', err);
      onError?.(err as Error);
      if (_lastAll !== null) callback(filterAndSortOpenRooms(_lastAll), rawRooms(_lastAll));
    }
    _inFlight = false;
    if (alive) timer = setTimeout(tick, _hidden() ? 10000 : pace());
  };
  tick();
  // ⭐v6.467 回前景：在途就不動（它回來後會用前景節奏排下一發）；否則取消排好的那發、立刻補抓。
  //   ⭐v6.469：舊協定（伺服器不支援合併時的退路）原本不補抓，隱藏時排好的 10 秒那發會讓列表最多晚 10 秒
  //     （Fable 審查指出）⇒ legacyTick 也記在途，回前景同樣取消排程、立刻補抓。
  const _offVis = _onVisible(() => {
    if (!alive || _inFlight || !timer) return;
    clearTimeout(timer); timer = null;
    if (_combinedMode === false) void legacyTick(); else void tick();
  });
  return () => {
    alive = false;
    _offVis();
    if (timer) clearTimeout(timer);
  };
}

// ── Heartbeat ───────────────────────────────────────────────────────────────

export async function heartbeat(roomCode: string, seatIdx: number): Promise<void> {
  try {
    await oracleTx(roomCode.toUpperCase(), (data) => {
      const hbs: Record<number, number> = { ...(data.heartbeats as Record<number, number> ?? {}) };
      hbs[seatIdx] = Date.now();
      return { ...data, heartbeats: hbs as unknown as RoomData['heartbeats'] };
    });
  } catch (err) {
    console.warn('[oracle heartbeat]', err);
  }
}

export async function deleteRoom(roomCode: string): Promise<void> {
  await oracleDeleteRoom(roomCode.toUpperCase());
}

// ── v4.75 練習模式悔棋 API（連線對戰）─────────────────────────────────
export async function requestUndo(
  roomCode: string,
  fromSeatIdx: number,
  actionDesc: string,
  gameId?: string,   // ⭐v6.321 發起時的 game.id（房間 doc 是不透明 JSON：伺服器原樣存、不必先上）
): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => ({
    ...data,
    undoRequest: { fromSeatIdx, actionDesc, status: 'pending', ...(gameId ? { gameId } : {}) } as unknown as RoomData['undoRequest'],
  }));
}

export async function agreeUndo(roomCode: string): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => {
    if (!data.undoRequest || data.undoRequest.status !== 'pending') return data;
    return {
      ...data,
      undoRequest: { ...data.undoRequest, status: 'agreed' } as RoomData['undoRequest'],
    };
  });
}

export async function rejectUndo(roomCode: string): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => {
    if (!data.undoRequest || data.undoRequest.status !== 'pending') return data;
    return {
      ...data,
      undoRequest: { ...data.undoRequest, status: 'rejected' } as RoomData['undoRequest'],
    };
  });
}

export async function clearUndoRequest(roomCode: string): Promise<void> {
  await oracleTx(roomCode.toUpperCase(), (data) => ({
    ...data,
    undoRequest: undefined,
  }));
}

// ── Messages ────────────────────────────────────────────────────────────────

const MAX_MESSAGE_LENGTH = 200;
const MESSAGES_LIMIT = 100;

export async function sendMessage(roomCode: string, senderName: string, text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error('訊息超過 ' + MAX_MESSAGE_LENGTH + ' 字');
  }
  // server.js 目前不收 name 欄位，先把 senderName 塞進 kind 欄位（簡化做法）
  // Phase 3c polish 時擴 server API 增加 name field
  await oracleApi('/api/rooms/' + roomCode.toUpperCase() + '/messages', {
    method: 'POST',
    body: { text: trimmed, kind: 'chat:' + senderName },
  });
}

export function subscribeMessages(roomCode: string, callback: (msgs: ChatMessage[]) => void): () => void {
  const code = roomCode.toUpperCase();
  let alive = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  // v6.216②:增量輪詢——記住最後一則訊息的 createdAt,下一發帶 ?since=;伺服器沒有比 since
  //   新的訊息時回 204(oracleListMessages 回 null)→ 這一發不 callback、畫面維持原樣。
  //   有新訊息時伺服器仍回「全量最新 100 則」(格式與舊版逐字一致)⇒ 合併/顯示邏輯零改動。
  //   ⚠ 輪詢節奏：有人說話的 60 秒內 1.5s，安靜之後 4s（v6.773，見下方 _quiet）。
  //   ⚠ 第一發不帶 since(lastTs=0)⇒ 進房仍載入完整聊天記錄;舊 client 不帶 since 時
  //     伺服器 fail-open 回全量(向後相容)。
  //   ⚠ 同一毫秒兩則訊息時 $gt 可能暫時漏掉後寫入的那則——下一則新訊息出現時的全量回應
  //     會自動補回,且既有 oraclePollMessages 本就同樣以 > 判新,非本版新增的邊界。
  let lastTs = 0;
  let _inFlight = false;   // ⭐v6.467 見 v6467-hidden-poll
  // ⭐v6.773 聊天佔對戰請求約三分之一，但多數時間沒人說話 ⇒ 安靜滿 60 秒改 4 秒問一次；
  //   收到新訊息、自己送出、打開聊天視窗（後兩者由頁面發 ptcg:chat-active）⇒ 立刻回到 1.5 秒。盤面輪詢完全不受影響。
  let _activeAt = Date.now();
  const _quiet = (): boolean => Date.now() - _activeAt >= 60000;
  // >>> v6467-hidden-poll-chat
  // ⭐v6.467（全站 audit 2026-10-03）：分頁**隱藏**時降頻，回到前景**立刻補抓一發**（前景節奏一個字都不改）。
  //   原本背景照打（Chrome 要隱藏滿 5 分鐘才會自己節流）。回前景立刻補抓 ⇒ 玩家看到的畫面不會比原本晚。
  //   ⚠ 寫在函式裡面（不抽成模組層 helper）：多支舊守衛是把這支函式原文抽出來實跑的；沒有 document 時一律當前景。
  const _hidden = (): boolean => { try { return typeof document !== 'undefined' && document.visibilityState === 'hidden'; } catch { return false; } };
  const _onVisible = (poke: () => void): (() => void) => {
    if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return () => {};
    const h = () => { if (!_hidden()) poke(); };
    document.addEventListener('visibilitychange', h);
    return () => { try { document.removeEventListener('visibilitychange', h); } catch { /* ignore */ } };
  };
  // <<< v6467-hidden-poll-chat
  const tick = async () => {
    if (!alive) return;
    _inFlight = true;
    try {
      const messages = lastTs > 0
        ? await oracleListMessages(code, MESSAGES_LIMIT, lastTs)
        : await oracleListMessages(code, MESSAGES_LIMIT);
      if (messages !== null) {
        for (const m of messages) { if (m.createdAt > lastTs) { lastTs = m.createdAt; _activeAt = Date.now(); } }
        const msgs: ChatMessage[] = messages.map((m) => ({
          id: m._id ?? (m.createdAt + '-' + m.uid),
          uid: m.uid,
          name: (m.kind?.startsWith('chat:') ? m.kind.slice(5) : null) ?? m.uid.slice(0, 8),
          text: m.text,
          createdAt: { seconds: Math.floor(m.createdAt / 1000) },
        }));
        callback(msgs);
      }
    } catch (err) {
      console.warn('[subscribeMessages]', err);
    }
    _inFlight = false;
    if (alive) timer = setTimeout(tick, _hidden() ? 5000 : _quiet() ? 4000 : 1500);
  };
  tick();
  const _pokeNow = () => {
    if (!alive || _inFlight || !timer) return;
    clearTimeout(timer); timer = null; void tick();
  };
  const _offVis = _onVisible(_pokeNow);
  const _onActive = () => { const q = _quiet(); _activeAt = Date.now(); if (q) _pokeNow(); };
  const _win = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null;
  _win?.addEventListener('ptcg:chat-active', _onActive);
  return () => {
    alive = false;
    _offVis();
    _win?.removeEventListener('ptcg:chat-active', _onActive);
    if (timer) clearTimeout(timer);
  };
}
