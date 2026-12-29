/**
 * ⭐ v6.726 好友「邀請進房」—— 被邀請方的收件匣（站長 2026-12-14）。
 *
 * 需求：房主在自己開好的一般對戰房裡，把好友直接邀請進來；好友的視窗跳出確認鈕，按下就進房。
 *
 * ── ⚠⚠⚠ 效能紅線：**零新輪詢** ───────────────────────────────────────────────
 *   被邀請方要「收到」邀請，只靠線上大廳**本來就在跑**的那一支房間列表輪詢
 *   （`oracleListRoomsCombined`，前景 2 秒一發、內容沒變回 204）：
 *     ・登入的玩家在大廳時，那一發多帶一個 `&iv=<收件碼>`（24 個十六進位字元）；
 *     ・伺服器只有在「此刻真的有人被邀請」時才看這個參數（沒有任何邀請時第一行就放行，零成本）；
 *       這位玩家有邀請 ⇒ 那一發回 200 並多帶 `inv`（房號、邀請人名字、剩幾毫秒）。
 *   ⇒ 不新增任何計時器、不新增任何請求。本模組**零 timer、零 fetch、零 import**。
 *
 * ── 收件碼 ─────────────────────────────────────────────────────────────────
 *   伺服器用秘密算（HMAC-SHA256，見 server v2.08 `_frRinvKeyFor`），登入時由 GET /api/player-profile/me 發給本人；
 *   **client 不自己算**（審查 P2-1：用公開的 uid 就能算出別人的收件碼 ⇒ 可以偷看別人的邀請）。
 *   伺服器只在「對方是你的好友、你坐在那間等待中的房」才會放邀請進去；
 *   被邀請方畫面一定顯示房名與房主名（同 friend-rooms.ts 的規定），自己決定要不要進。
 */

/** 一筆邀請（伺服器 `inv` 陣列的白名單形狀）。 */
export interface RoomInvite {
  /** 邀請識別碼（同一筆邀請重複收到不會重複跳窗）。 */
  id: string;
  /** 舊伺服器才有；新伺服器按接受、核對過才給房號 ⇒ 空字串。 */
  roomId: string;
  /** 好友關係的編號（跟好友名單同一個）⇒ 要邀請的人剛好也邀了我時，直接接受他那一筆，不必再開一間房。 */
  fid: string;
  /** 邀請人顯示名稱（房間座位上的名字）。 */
  from: string;
  /** ⭐v6.774 對戰邀請或觀戰邀請（舊伺服器沒有這個欄位 ⇒ 對戰）。 */
  kind: 'duel' | 'watch';
  /** ⭐v6.774 房名與房主（伺服器自帶 ⇒ 不在大廳、沒有房間列表時也能顯示；舊伺服器＝空字串）。 */
  room: string;
  host: string;
  /** 本機時鐘的過期時間（ms）＝ 收到時的 Date.now() ＋ 伺服器給的剩餘毫秒。 */
  expAt: number;
}

/** 伺服器給的剩餘時間上限（v6.774 起伺服器是 180 秒；多收的一律夾到這裡）。 */
export const ROOM_INVITE_MAX_TTL_MS = 180_000;

// ── 模組層狀態（大廳列表輪詢讀寫；畫面訂閱）──────────────────────────────────
let probeKey: string | null = null;
// ⭐v6.775 兩個來源（大廳列表、/event）共用一個先後順序：每送出一發就領一個號碼，回來時號碼比已採用的舊 ⇒ 丟掉。
//   epoch：每次登入（含同一帳號登出再登入）加一，舊登入送出的回應全部作廢。
let epoch = 0, sentSeq = 0, appliedSeq = 0;
export interface InviteTicket { q: string; epoch: number; seq: number }
/** 送出一發之前領號碼；q 是要多帶的參數（沒有收件碼 ⇒ 空字串）。 */
export function inviteTicket(): InviteTicket { return { q: roomInviteProbeQuery(), epoch, seq: ++sentSeq }; }
function fresh(t: InviteTicket): boolean {
  if (!probeKey || t.epoch !== epoch || t.q !== roomInviteProbeQuery() || t.seq < appliedSeq) return false;
  appliedSeq = t.seq;
  return true;
}
let current: RoomInvite[] = [];
const listeners = new Set<(list: RoomInvite[]) => void>();

/** 設定（或清掉）這個瀏覽器的收件碼。null ⇒ 大廳輪詢不帶 iv（＝收不到邀請，也不多送任何位元組）。 */
export function setRoomInviteProbe(key: string | null): void {
  const next = key && /^[0-9a-f]{24}$/.test(key) ? key : null;
  if (next !== probeKey) { epoch++; appliedSeq = sentSeq; }
  probeKey = next;
  if (!probeKey && current.length) { current = []; emit(); }
}

/** 大廳列表輪詢要多帶的 query 片段（沒有收件碼 ⇒ 空字串）。 */
export function roomInviteProbeQuery(): string {
  return probeKey ? '&iv=' + probeKey + '&ic=3' : '';   // ic=2：看得懂觀戰邀請；ic=3：而且不需要房號（v6.774 帶 ic=2 但一定要房號）
}

function emit(): void {
  for (const fn of listeners) { try { fn(current); } catch { /* 畫面錯誤不影響輪詢 */ } }
}

/**
 * 消毒伺服器的 `inv`（純函式，守衛直接實跑）。不是陣列 ⇒ 空清單；每筆欄位不合格就丟掉；最多 5 筆。
 */
export function sanitizeRoomInvites(raw: unknown, now: number): RoomInvite[] {
  if (!Array.isArray(raw)) return [];
  const out: RoomInvite[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const o = r as Record<string, unknown>;
    const id = typeof o.id === 'string' ? o.id : '';
    const roomId = typeof o.roomId === 'string' ? o.roomId.toUpperCase() : '';
    const from = typeof o.from === 'string' ? o.from.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 40) : '';
    const ttl = typeof o.ttl === 'number' && Number.isFinite(o.ttl) ? Math.max(0, Math.min(ROOM_INVITE_MAX_TTL_MS, o.ttl)) : 0;
    if (!/^[0-9a-z]{4,40}$/.test(id) || (roomId && !/^[A-Z0-9]{3,16}$/.test(roomId)) || ttl <= 0) continue;
    const txt = (v: unknown) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 60) : '');
    out.push({ id, roomId, fid: typeof o.fid === 'string' && /^[0-9a-f]{8,32}$/.test(o.fid) ? o.fid : '', from: from || '好友', kind: o.kind === 'watch' ? 'watch' : 'duel', room: txt(o.room), host: txt(o.host), expAt: now + ttl });
    if (out.length >= 5) break;
  }
  return out;
}

/**
 * 大廳列表輪詢收到 200 回應時呼叫（伺服器回 204 ⇒ 不呼叫，沿用上一份，靠 expAt 自己過期）。
 * 回應裡沒有 `inv` ＝ 此刻沒有給我的邀請。
 */
export function ingestRoomInvites(raw: unknown, now: number = Date.now(), sent?: InviteTicket | string): boolean {
  const late = !!probeKey && !!sent && typeof sent !== 'string' && sent.epoch === epoch && sent.seq < appliedSeq;   // 只是晚到（不是換帳號、沒登入）⇒ 告訴大廳這一份沒採用
  if (!probeKey || (typeof sent === 'string' ? sent !== roomInviteProbeQuery() : !!sent && !fresh(sent))) return !late;   // ⭐v6.774 送出那一發之後換了帳號 ⇒ 丟掉
  adopt(sanitizeRoomInvites(raw, now), now);
  return true;
}
/** ⭐v6.774 `/api/tournament/event` 順便帶回來的邀請（錦標賽頁、打 AI、看回放時的收件管道；同一發回應，不多查）。⭐v6.775 兩邊給的都是完整清單 ⇒ 較新的那一發整份取代。 */
export function ingestEventInvites(raw: unknown, t: InviteTicket, now: number = Date.now()): void { if (fresh(t)) adopt(sanitizeRoomInvites(raw, now), now); }
function adopt(next: RoomInvite[], now: number): void {
  if (next.length === 0 && current.length === 0) return;
  // 同一筆沿用比較早到期的那個時間（回應慢的那一發算出來的會偏晚）
  current = next.map((n) => { const o = current.find((c) => c.id === n.id); return o && o.expAt > now && o.expAt < n.expAt ? { ...n, expAt: o.expAt } : n; });
  emit();
}

export function subscribeRoomInvites(fn: (list: RoomInvite[]) => void): () => void {
  listeners.add(fn);
  try { fn(current); } catch { /* ignore */ }
  return () => { listeners.delete(fn); };
}

/** 房間列表裡跟邀請有關的最小形狀（大廳的 Room 物件）。 */
export interface InviteRoomLike {
  roomId?: string;
  status?: string;
  roomName?: string;
  seats?: ReadonlyArray<{ uid?: string | null; name?: string | null } | null | undefined>;
}

export interface RoomInvitePick {
  invite: RoomInvite;
  roomName: string;
  hostName: string;
}

/**
 * 決定要跳哪一筆邀請（純函式，守衛直接實跑）：
 *   ・沒過期、沒被我按掉；
 *   ・房間此刻還在大廳的**未過濾**列表裡（私密房也算）而且是等待中（lobby）；
 *   ・兩個對戰位還有空位，而且我不在裡面。
 * 多筆時取最新收到的那筆（清單後面的較新）。
 * ⭐v6.774 新伺服器的邀請自帶房名與房主 ⇒ 沒有房間列表（不在大廳）也能跳；在大廳看得到那間房時，仍用列表判斷是不是已經開打或坐滿。
 */
export function pickRoomInvite(
  invites: ReadonlyArray<RoomInvite>,
  rooms: ReadonlyArray<InviteRoomLike | null | undefined>,
  dismissed: { has(id: string): boolean },
  now: number,
  myUid: string | null | undefined,
): RoomInvitePick | null {
  if (!invites.length) return null;
  const byId = new Map<string, InviteRoomLike>();
  for (const r of rooms) { if (r && typeof r.roomId === 'string') byId.set(r.roomId.toUpperCase(), r); }
  for (let i = invites.length - 1; i >= 0; i--) {
    const inv = invites[i];
    if (!inv || inv.expAt <= now || dismissed.has(inv.id)) continue;
    const room = inv.roomId ? byId.get(inv.roomId) : undefined;
    if (!room) {
      if (!inv.host) continue;   // 舊伺服器：一定要在列表裡找得到
      return { invite: inv, roomName: inv.room || inv.host, hostName: inv.host };
    }
    if (inv.kind === 'watch') {
      if (myUid && Array.isArray(room.seats) && room.seats.some((s) => s && s.uid === myUid)) continue;
      return { invite: inv, roomName: inv.room || inv.host, hostName: inv.host };
    }
    if (room.status !== 'lobby') continue;
    const seats = Array.isArray(room.seats) ? room.seats.slice(0, 2) : [];
    if (myUid && seats.some((s) => s && s.uid === myUid)) continue;
    const taken = seats.filter((s) => s && s.uid).length;
    if (taken >= 2 && !inv.host) continue;   // ⭐v6.774 新伺服器：坐滿了仍顯示，按接受時問要不要改成觀戰
    const hostName = (seats[0] && typeof seats[0].name === 'string' && seats[0].name.trim()) || inv.from;
    const roomName = (typeof room.roomName === 'string' && room.roomName.trim()) || hostName;
    return { invite: inv, roomName, hostName };
  }
  return null;
}

/**
 * 給 oracle-client.ts 用的掛勾：那支檔案被多支舊守衛轉成 CJS 實跑，不能多 import ⇒ 改由本模組載入時掛到 globalThis。
 * （遊戲頁靜態 import 本模組，大廳輪詢開始前一定已經掛好。）
 */
export const ROOM_INVITE_HOOK_KEY = '__ptcgRoomInviteHook';
(globalThis as Record<string, unknown>)[ROOM_INVITE_HOOK_KEY] = { probeQuery: roomInviteProbeQuery, ticket: inviteTicket, ingest: (raw: unknown, t?: InviteTicket | string) => ingestRoomInvites(raw, Date.now(), t), same: (t: InviteTicket) => { fresh(t); } };

/** ⚠ 只給守衛用。 */
export function __resetRoomInvitesForTest(): void {
  probeKey = null; current = []; listeners.clear(); epoch++; sentSeq = appliedSeq = 0;
}
