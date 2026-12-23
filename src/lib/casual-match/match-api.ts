/**
 * ⭐ v6.645 休閒線上對戰「⚡ 自動配對」的前端 API（伺服器 server_admin_patch.js v1.85 的 /api/casual-match/*）。
 *
 * 站長裁定（2026-11-15）：只做標準賽、配對成功要雙方按接受、開房後開放觀戰、
 *   盡量避免連續同一個對手（真的沒人還是要配）、封鎖名單不配、限定登入玩家。
 *
 * 流程（伺服器只管佇列，不建房間）：
 *   join（帶牌組，伺服器跑標準賽檢查）→ poll 每 3 秒：searching
 *   → found（雙方按接受，15 秒）→ 先排隊的人拿到 host：用既有建房流程開房、回報房號 → 對方拿到 join＋房號，用既有加入流程進房
 *   → 進房後雙方自動帶入牌組、按準備 ⇒ 既有流程自動開局。
 *
 * ⚠ 只有正式站（有 VITE_ORACLE_API_URL）才有伺服器；GitHub Pages 測試站沒有 ⇒ casualMatchAvailable() 為 false，入口整個不顯示。
 * ⚠ 匿名玩家一律不發請求（伺服器也會擋）。
 */
import { auth } from '$lib/firebase';
import type { User } from 'firebase/auth';
import type { DeckEntry } from '$lib/decks/types';

export type CasualMatchState = 'idle' | 'searching' | 'found' | 'host' | 'wait-host' | 'hosting' | 'join';

export interface CasualMatchView {
  casualMatchApi: 1;
  state: CasualMatchState;
  waitingCount: number;
  matchId?: string;
  opponentNick?: string;
  accepted?: boolean;
  msLeft?: number;
  waitedMs?: number;
  roomCode?: string;
  notice?: string | null;
  /** ⭐v6.693 積分賽（/api/ranked-match/*）才有：對手階級索引（定級中為 null）、對手分數（admin 開啟才有） */
  rankedApi?: 1;
  opponentTier?: number | null;
  opponentRating?: number | null;
  nextOpenAt?: number | null;
  /** ⭐v6.756 積分賽房主：這一場輪到自己時最多可以不動幾分鐘 */
  idleMin?: number;
}

export type CasualMatchResult =
  | { ok: true; view: CasualMatchView }
  | { ok: false; message: string; code: string; status: number; /** ⭐v6.751 ranked-busy：還沒結束的那一場的房號 */ roomCode?: string };

function apiBase(): string {
  return (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';
}

/** 這個 build 有沒有自動配對伺服器（測試站沒有）。 */
export function casualMatchAvailable(): boolean { return !!apiBase(); }

/** 各狀態下多久查一次（站長最在意伺服器負擔：搜尋中 3 秒；找到對手後要即時，1 秒）。 */
export function casualMatchPollMs(state: CasualMatchState): number {
  if (state === 'found' || state === 'host' || state === 'wait-host') return 1000;
  if (state === 'searching') return 3000;
  return 0;   // idle／hosting／join：不再輪詢
}

/** ⭐v6.676 自動配對請求的上限（毫秒）。 */
export const CASUAL_MATCH_FETCH_TIMEOUT_MS = 15000;
/** ⭐v6.676 取登入憑證的上限（毫秒；與 tApi 的 6 秒相同）。 */
export const CASUAL_MATCH_TOKEN_TIMEOUT_MS = 6000;

/** ⭐v6.693 配對種類：一般自動配對（/api/casual-match/*）或積分賽（/api/ranked-match/*）；兩者回應形狀相同。 */
export type MatchKind = 'casual' | 'ranked';
const MATCH_PATH: Record<MatchKind, string> = { casual: '/api/casual-match/', ranked: '/api/ranked-match/' };

// >>> v6752-match-account
/**
 * ⭐v6.752（Sol 6.2 複審 v6.751 P2-4）一次配對流程的身分：開始配對當下的帳號＋流程代號。
 *   以前每個請求都用「送出當下」登入的帳號 ⇒ 配對中換帳號時，替舊帳號送的取消會變成取消新帳號的配對，舊帳號反而留在佇列裡。
 *   ・who：這一輪從頭到尾都用同一個帳號的憑證；帳號已經換掉 ⇒ 查詢、接受、回報一律不送，只有取消照舊帳號送（一樣只有一個請求）。
 *   ・cid：自動清理（關頁、換帳號、遲到的回應）的取消帶上它 ⇒ 伺服器只取消這一次加入的，不碰別的分頁或剛重新開始的配對。
 *     ⭐v6.753 格式「分頁代號-第幾次」：玩家自己按取消時改帶 mcid ⇒ 伺服器照舊全部取消，只有「同一個分頁之後又重新開始的那一次」不受晚到的取消影響。
 */
const TAB_ID = Math.random().toString(36).slice(2, 12).padEnd(10, '0');
let flowSeq = 0;
export interface MatchFlow { who: User | null; cid: string }
/** cid：接手別頁已經開始的那一輪時帶入（積分賽頁 → 對戰頁），其他情形不給。 */
export function newMatchFlow(cid?: string): MatchFlow {
  return { who: auth.currentUser, cid: cid || TAB_ID + '-' + (++flowSeq).toString(36) };
}
export const MATCH_ACCOUNT_CHANGED = 'account-changed';
const accountChanged = { ok: false as const, message: '登入的帳號已經變更，請重新開始配對', code: MATCH_ACCOUNT_CHANGED, status: 0 };
// <<< v6752-match-account

async function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean; timeoutMs?: number; who?: User | null; signal?: AbortSignal } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {
  // ⭐v6.700 呼叫端可以給更短的上限（積分賽建房確認：請求不可超過剩下的確認期限）；沒給 ⇒ 與原本相同
  const _t0 = Date.now();
  const _lim = (ms: number) => (typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? Math.max(1, Math.min(ms, opts.timeoutMs - (Date.now() - _t0))) : ms);
  const base = apiBase();
  if (!base) return { ok: false, message: '這個網站沒有連線對戰伺服器', code: 'no-api', status: 0 };
  const u = opts.who !== undefined ? opts.who : auth.currentUser;
  const moved = () => opts.who !== undefined && path !== 'leave' && auth.currentUser?.uid !== u?.uid;
  if (moved()) return accountChanged;
  if (!u || u.isAnonymous) return { ok: false, message: '自動配對限定登入的玩家使用', code: 'casual-match-auth', status: 0 };
  let token = '';
  // ⭐v6.676（審查 P2-1）取登入憑證也要有上限：手機從背景回來憑證剛好過期時，換新憑證的請求可能一直不回（tApi v6.167 同一個坑）
  //   逾時多半只是網路慢 ⇒ 回 network（複審 P3-C）；憑證真的拿不到（丟錯／空值）才回「請重新登入」
  const TOKEN_TIMEOUT = '__token_timeout__';
  try {
    let t: ReturnType<typeof setTimeout> | undefined;
    token = await Promise.race([u.getIdToken(), new Promise<string>((res) => { t = setTimeout(() => res(TOKEN_TIMEOUT), _lim(CASUAL_MATCH_TOKEN_TIMEOUT_MS)); })]).finally(() => { if (t) clearTimeout(t); });
  } catch { token = ''; }
  if (token === TOKEN_TIMEOUT) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };
  if (moved()) return accountChanged;   // 等憑證的時候換了帳號
  if (!token) return { ok: false, message: '登入狀態失效，請重新登入', code: 'casual-match-auth', status: 0 };
  let res: Response;
  // ⭐v6.676（v6.675 審查 P3-4）請求原本沒有上限：手機從背景回來時連線可能吊很久，
  //   「開始配對」會一直停在「準備中…」不能按。給 CASUAL_MATCH_FETCH_TIMEOUT_MS，逾時當成網路不穩。
  //   （keepalive 的離開通知不加：頁面關掉時本來就不等它回來）
  const ctl = !opts.keepalive && typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), _lim(CASUAL_MATCH_FETCH_TIMEOUT_MS)) : null;   // ⭐v6.700 扣掉取憑證已花的時間
  let j: Record<string, unknown> | null = null;
  const stop = () => ctl?.abort();
  if (opts.signal?.aborted) stop(); else opts.signal?.addEventListener('abort', stop);
  try {
    try {
      res = await fetch(base + MATCH_PATH[kind] + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(body),
        keepalive: opts.keepalive === true,
        ...(ctl ? { signal: ctl.signal } : {}),
      });
    } catch {
      return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };
    }
    try { j = (await res.json()) as Record<string, unknown>; } catch { j = null; }
    // ⭐v6.676（審查 P3-1）讀回應讀到一半逾時被中止 ⇒ 是連線問題，不是「伺服器不支援」
    if (!j && ctl?.signal.aborted) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };
  } finally { if (timer) clearTimeout(timer); opts.signal?.removeEventListener('abort', stop); }
  if (!j || j.casualMatchApi !== 1) {
    // 5xx（伺服器重啟中、閘道錯誤）⇒ 連線問題，不是「不支援」（審查 P3-6）
    if (res.status >= 500) return { ok: false, message: '連線不穩或伺服器忙碌，請稍後再試', code: 'network', status: res.status };
    // 沒有哨兵 ⇒ 伺服器還沒更新到有自動配對的版本
    return { ok: false, message: '伺服器尚未支援自動配對', code: 'unsupported', status: res.status };
  }
  if (!res.ok) return { ok: false, message: String(j.error || '自動配對失敗'), code: String(j.code || 'error'), status: res.status, roomCode: typeof j.roomCode === 'string' ? j.roomCode : undefined };
  return { ok: true, view: j as unknown as CasualMatchView };
}

export function casualMatchJoin(deckEntries: DeckEntry[], deckName: string, name: string, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> {
  return post('join', { deckEntries: deckEntries.map((e) => ({ cardId: String(e.cardId), count: Number(e.count) || 0 })), deckName, name, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind);
}
export function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }
/** ⭐v6.755 同時排兩種時一次查完兩邊（server v2.26）：請求數與只排一種時一樣。伺服器還沒更新 ⇒ both＝false，呼叫端改成各查各的。 */
export async function matchPollBoth(flows: Record<MatchKind, MatchFlow | undefined>, signal?: AbortSignal): Promise<{ both: boolean; casual: CasualMatchResult; ranked: CasualMatchResult }> {
  const cid = (k: MatchKind) => (flows[k] ? { cid: flows[k]!.cid } : {});
  const r = await post('queue-poll', { casual: cid('casual'), ranked: cid('ranked') }, { who: (flows.casual ?? flows.ranked)?.who, signal });
  if (!r.ok) return { both: r.code !== 'unsupported', casual: r, ranked: r };
  const q = (r.view as CasualMatchView & { ranked?: CasualMatchView | null }).ranked;
  return { both: true, casual: r, ranked: q?.casualMatchApi === 1 ? { ok: true, view: q } : { ok: false, message: '連線不穩或伺服器忙碌，請稍後再試', code: 'network', status: 0 } };
}
export function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }
export function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode, ...(flow ? { cid: flow.cid } : {}) }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }
/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消帶 mcid ⇒ 一律取消，見 MatchFlow）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */
export function casualMatchLeave(opts: { keepalive?: boolean; flow?: MatchFlow; auto?: boolean; fail?: boolean; matchId?: string; report?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {
  return post('leave', { ...(opts.flow && !opts.report ? (opts.auto ? { cid: opts.flow.cid } : { mcid: opts.flow.cid }) : {}), ...(opts.fail ? { fail: true, ...(opts.matchId ? { matchId: opts.matchId } : {}), ...(opts.report ? { report: true } : {}) } : {}) }, { keepalive: opts.keepalive, who: opts.flow?.who }, kind);
}

/** 自動配對開出來的房間名稱（大廳「對戰中」列表與觀戰看得到）。 */
export function casualMatchRoomName(hostName: string, guestName: string, kind: MatchKind = 'casual'): string {
  const a = (hostName || '玩家').slice(0, 12), b = (guestName || '玩家').slice(0, 12);
  return kind === 'ranked' ? `🏆 積分賽：${a} vs ${b}` : `⚡ 自動配對：${a} vs ${b}`;
}
