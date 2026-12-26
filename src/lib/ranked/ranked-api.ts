/**
 * ⭐ v6.693 積分賽（第一期）玩家端 API。伺服器：server_admin_patch.js v1.90（/api/ranked/*）與 v1.91（/api/ranked-match/*）。
 *
 * ⚠⚠ 站長要求（2026-12-06）：「務必確保我沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」。
 *   ⇒ 本模組的任何請求，只有在 rankedEntryRequested() 為真時才會發出：
 *      B 版只認隱藏網址 `?ranked=1`（站長／測試名單自己打開測試用）；C 版再加 admin 公開旗標。
 *   一般玩家打開網站時，這裡一個請求都不發。
 *   ⭐v6.742 起（站長 2026-12-21 正式開放）：總開關打開後所有登入玩家可用。
 *   ⭐v6.746 起：對戰頁只有從積分賽頁進來（?ranked=1）或人在積分賽房裡才讀一次狀態，不輪詢；一般線上大廳一個請求都不發。
 *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。
 *
 * 排隊／配對／建房沿用 $lib/casual-match/match-api.ts（kind = 'ranked'，回應形狀與一般自動配對相同）。
 */
import { auth } from '$lib/firebase';
import { parseRankedClockMinutes } from './ranked-clock';
import { parseRankedIdleMinutes } from './ranked-idle';

export interface RankedTier { name: string; min: number; frame: string | null }
export interface RankedStatus {
  rankedApi: 1;
  visible: boolean;
  enabled?: boolean;
  open?: boolean;
  nextOpenAt?: number | null;
  season?: { id: string; name: string; startAt: number; endAt: number } | null;
  tiers?: RankedTier[];
  placementGames?: number;
  /** 開放時段（台北時間；伺服器 v1.90 起就有回） */
  windows?: { days: number[]; start: string; end: string }[];
  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */
  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean; todayScored?: number;
    /** ⭐v6.765 太久沒打會扣分（管理員有開、而且分數高於門檻或這一輪已經扣過才有）：nextAt＝下一次扣分的時刻、pts＝這一輪已扣幾分 */
    decay?: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null };
    /** ⭐v6.765 太久沒打，暫時不列入排行榜 */
    offBoard?: boolean } | null;
  /** ⭐v6.743 每人每日計分上限 */
  dailyScoredCap?: number;
  frames?: string[];
  /** ⭐v6.746 錦標賽名次獎勵積分（沒開 ⇒ 沒有這個欄位）：[冠軍, 亞軍, 四強]、最少上場人數、每季上限 */
  reward?: { site: number[]; comm: number[]; minSite: number; minComm: number; cap: number };
  /** ⭐v6.745 個人計時：每人每場總額度（分鐘；0＝沒開） */
  clockMin?: number;
  /** ⭐v6.767 開局準備的時間上限（分鐘）[輪到自己, 雙方都沒準備好]；舊伺服器沒有這個欄位 */
  setupMin?: number[];
  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */
  seasonError?: boolean;
  /** ⭐v6.764 自己還沒打完的那一場的房號（正在對戰、座位還在才有；舊伺服器沒有這個欄位） */
  unfinished?: string;
  /** ⭐v6.743 名片編輯器讀狀態時帶 frame:true 才有：自己選戴的積分賽外框、管理員外框是否生效 */
  myFrame?: { rankedFrame: string | null; adminFrame: boolean };
}
/** ⭐v6.743 排行榜的一列（伺服器白名單：不含 email） */
export interface RankedBoardRow {
  rank: number; nick: string; profileKey: string;
  avatar: { cardId: string; x: number; y: number; zoom: number } | null; avatarFrame: string | null;
  tier: number; rating: number; wins: number; losses: number;
}
export interface RankedBoard {
  visible: boolean;
  season?: { id: string; name: string } | null;
  size?: number;
  /** 上榜門檻（打滿定級場數，而且至少 1 場） */
  minGames?: number;
  /** ⭐v6.765 幾天沒打就暫時不列入（0＝沒有這條規則） */
  idleDays?: number;
  updatedAt?: number;
  myRank?: number | null;
  /** ⭐v6.755 自己的 PR（1～99；null＝還沒統計到或人數不足；舊伺服器沒有這個欄位） */
  myPct?: number | null;
  rows?: RankedBoardRow[];
}
/** ⭐v6.743 最近 20 場的一列。state：scored 計分／unscored 不計分／voided 作廢／pending 結算中 */
export interface RankedHistoryRow {
  at: number | null; won: boolean | null;
  state: 'scored' | 'unscored' | 'voided' | 'pending';
  blockReason: string | null; before: number | null; after: number | null;
  /** 自己當時還在定級（計分了，但定級完成前不顯示分數） */
  placing?: boolean;
  oppNick: string; oppTier: number | null;
  /** ⭐v6.747 計分的是哪一局（對得到這台瀏覽器存的回放才顯示回放鈕；舊伺服器沒有這個欄位） */
  gameId?: string | null;
}
export interface RankedResultView {
  /** 計分的是哪一局（伺服器記下的 gameState.id；作廢時為 null） */
  gameId?: string | null;
  scored: boolean; voided: boolean; blockReason: string | null; won: boolean;
  before: number | null; after: number | null; tierBefore: number | null; tierAfter: number | null;
}

function apiBase(): string {
  return (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';
}

/** 網址是不是帶了隱藏參數 ?ranked=1（⭐v6.747 起：積分賽頁配對成功後換到對戰頁時帶上；見 game 頁 rkEntry）。純函式，不發請求。 */
export function rankedEntryRequested(search: string | null | undefined): boolean {
  if (!search) return false;
  try { return new URLSearchParams(search).get('ranked') === '1'; } catch { return false; }
}

async function token(): Promise<string> {
  const u = auth.currentUser;
  if (!u || u.isAnonymous) return '';
  try {
    let t: ReturnType<typeof setTimeout> | undefined;
    const r = await Promise.race([u.getIdToken(), new Promise<string>((res) => { t = setTimeout(() => res(''), 6000); })]).finally(() => { if (t) clearTimeout(t); });
    return r || '';
  } catch { return ''; }
}

async function call(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: any }> {
  const base = apiBase();
  if (!base) return { ok: false, status: 0, data: null };
  const tk = await token();
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), 15000) : null;
  try {
    const res = await fetch(base + path, {
      method,
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(tk ? { Authorization: 'Bearer ' + tk } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      ...(ctl ? { signal: ctl.signal } : {}),
    });
    let data: any = null;
    try { data = await res.json(); } catch { data = null; }
    if (!data || data.rankedApi !== 1) return { ok: false, status: res.status, data: null };
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  } finally { if (timer) clearTimeout(timer); }
}

/** 打開積分賽入口時讀一次（不輪詢）。⭐v6.743 名片編輯器帶 frame:true（多回 myFrame）。 */
export async function rankedStatus(opts?: { frame?: boolean }): Promise<RankedStatus | null> {
  const r = await call('GET', '/api/ranked/status' + (opts && opts.frame ? '?frame=1' : ''));
  return r.ok ? (r.data as RankedStatus) : null;
}

/** ⭐v6.743 本季排行榜（伺服器全站共用 60 秒快取）；有登入就多回「我的名次」。打開積分賽頁時讀一次，不輪詢。 */
export async function rankedLeaderboard(): Promise<RankedBoard | null> {
  const r = await call('GET', '/api/ranked/leaderboard');
  return r.ok ? (r.data as RankedBoard) : null;
}

/** ⭐v6.746 錦標賽獎勵的一筆 */
export interface RankedRewardRow { at: number | null; event: string; place: 'champion' | 'runnerUp' | 'top4'; points: number; status: 'pending' | 'applied' | 'skipped'; skip: string | null }
/** ⭐v6.743 本人本季最近 20 場（要登入）。打開積分賽頁時讀一次，不輪詢。 */
export async function rankedHistory(): Promise<{ visible: boolean; rows: RankedHistoryRow[]; rewards: RankedRewardRow[] } | null> {
  const r = await call('GET', '/api/ranked/history');
  if (!r.ok || !r.data) return null;
  return { visible: r.data.visible === true, rows: Array.isArray(r.data.rows) ? r.data.rows : [], rewards: Array.isArray(r.data.rewards) ? r.data.rewards : [] };
}

/** ⭐v6.743 戴上（或卸下：null）已解鎖的積分賽階級外框。 */
export async function rankedSetFrame(frame: string | null): Promise<{ ok: boolean; error: string; avatarFrame: string | null; adminFrame: boolean }> {
  const r = await call('POST', '/api/ranked/frame', { frame });
  return { ok: r.ok, error: (r.data && r.data.error) || (r.ok ? '' : '設定外框失敗，請稍後再試'),
    avatarFrame: (r.data && r.data.avatarFrame) || null, adminFrame: !!(r.data && r.data.adminFrame) };
}

/** ⭐v6.743 最近 20 場「不計分」的原因（與結算畫面同一份文字表 BLOCK_TEXT）。 */
export function rankedBlockText(reason: string | null | undefined): string {
  return reason && BLOCK_TEXT[reason] ? BLOCK_TEXT[reason] : '';
}

/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */
export async function rankedBind(roomCode: string): Promise<{ ok: boolean; clockMin: number; idleMin: number; gameId: string }> {
  const r = await call('POST', '/api/ranked/bind', { roomCode });
  // ⭐v6.745 clockMin：這一場的個人總時數（分鐘；0＝不計時；舊伺服器沒有這個欄位 ⇒ 0）
  return { ok: r.ok && !!(r.data && r.data.bound), clockMin: parseRankedClockMinutes(r.data && r.data.clockMin), idleMin: parseRankedIdleMinutes(r.data && r.data.idleMin), gameId: String((r.data && r.data.gameId) || '') };
}

/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */
export async function rankedReport(roomCode: string, gameId = '', rp = ''): Promise<{ ok: boolean; status: number; result: RankedResultView | null; error: string; replay: number }> {
  // ⭐v6.700 附上這一局的對局 id：同一個玩家連續配到同一個房號、舊局的回報晚到時，伺服器用它找回原配對（舊伺服器會忽略這個欄位）
  const r = await call('POST', '/api/ranked/report', { ...(gameId ? { roomCode, gameId } : { roomCode }), ...(rp ? { rp } : {}) });
  return { ok: r.ok, status: r.status, result: (r.data && r.data.result) || null, error: (r.data && r.data.error) || '', replay: Number(r.data && r.data.replay) || 0 };
}

/** ⭐v6.762 整場紀錄（見 ranked-replay-upload.ts）：第二位玩家先問還缺不缺。 */
export async function rankedReplayWant(room: string, game: string): Promise<boolean> {
  const r = await call('GET', '/api/ranked/replay-want?room=' + encodeURIComponent(room) + '&game=' + encodeURIComponent(game));
  return r.ok && r.data.want === true;
}
export async function rankedReplaySend(room: string, game: string, partial: boolean, bytes: Uint8Array): Promise<void> {
  const base = apiBase(), tk = base ? await token() : '';
  if (!tk) return;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 60000);
  try {
    await fetch(base + '/api/ranked/replay?room=' + encodeURIComponent(room) + '&game=' + encodeURIComponent(game) + (partial ? '&part=1' : ''),
      { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', Authorization: 'Bearer ' + tk }, body: bytes as BodyInit, signal: ctl.signal });
  } finally { clearTimeout(timer); }
}

const BLOCK_TEXT: Record<string, string> = {
  'not-started': '開局前就結束',
  'early-idle': '第 2 回合前因無回應判負',
  'daily-cap': '已達今日計分上限',
  'pair-cap': '今天和這位對手的計分場數已達上限',
  'unverifiable': '平手或無法判定勝負',
  'abandoned': '對局沒有正常結束',
  'game-changed': '不是配對時的那一局',
  'setup-timeout': '雙方都沒有準備好',   // ⭐v6.767
  'conflict': '結算異常，已交由管理員處理',
  'unbound': '開局沒有完成登記',
  'admin-reverted': '管理員已撤銷這場結果',   // ⭐v6.695
  'seat-changed': '座位與開局時不同',   // ⭐v6.701
};
/** 結算畫面上的一行字（不含「你」）。 */
export function rankedResultText(r: RankedResultView | null, tiers: RankedTier[] | null | undefined): string {
  if (!r) return '';
  if (r.voided) return '🏆 積分賽：這場已被管理員作廢';
  if (!r.scored) return '🏆 積分賽：本場不計分' + (r.blockReason && BLOCK_TEXT[r.blockReason] ? '（' + BLOCK_TEXT[r.blockReason] + '）' : '');
  if (r.before == null || r.after == null) return '';
  const d = r.after - r.before;
  const tierName = (i: number | null) => (i != null && tiers && tiers[i] ? tiers[i].name : '');
  const up = r.tierAfter != null && r.tierBefore != null && r.tierAfter > r.tierBefore ? `，升上${tierName(r.tierAfter)}` : '';
  return `🏆 積分賽：${r.before} → ${r.after}（${d >= 0 ? '+' : ''}${d}）${up}`;
}
