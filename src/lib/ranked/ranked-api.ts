/**
 * ⭐ v6.693 積分賽（第一期）玩家端 API。伺服器：server_admin_patch.js v1.90（/api/ranked/*）與 v1.91（/api/ranked-match/*）。
 *
 * ⚠⚠ 站長要求（2026-12-06）：「務必確保我沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」。
 *   ⇒ 本模組的任何請求，只有在 rankedEntryRequested() 為真時才會發出：
 *      B 版只認隱藏網址 `?ranked=1`（站長／測試名單自己打開測試用）；C 版再加 admin 公開旗標。
 *   一般玩家打開網站時，這裡一個請求都不發。
 *   ⭐v6.742 起（站長 2026-12-21 正式開放）：已登入玩家進線上對戰大廳（或人在積分賽房裡）時讀一次狀態，不輪詢；
 *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。
 *
 * 排隊／配對／建房沿用 $lib/casual-match/match-api.ts（kind = 'ranked'，回應形狀與一般自動配對相同）。
 */
import { auth } from '$lib/firebase';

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
  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */
  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean } | null;
  frames?: string[];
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

/** 網址是不是帶了隱藏參數 ?ranked=1（舊測試入口；⭐v6.742 起線上大廳本身就是正式入口，見 game 頁 rkEntry）。純函式，不發請求。 */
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

/** 打開積分賽入口時讀一次（不輪詢）。 */
export async function rankedStatus(): Promise<RankedStatus | null> {
  const r = await call('GET', '/api/ranked/status');
  return r.ok ? (r.data as RankedStatus) : null;
}

/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */
export async function rankedBind(roomCode: string): Promise<boolean> {
  const r = await call('POST', '/api/ranked/bind', { roomCode });
  return r.ok && !!(r.data && r.data.bound);
}

/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */
export async function rankedReport(roomCode: string, gameId = ''): Promise<{ ok: boolean; status: number; result: RankedResultView | null; error: string }> {
  // ⭐v6.700 附上這一局的對局 id：同一個玩家連續配到同一個房號、舊局的回報晚到時，伺服器用它找回原配對（舊伺服器會忽略這個欄位）
  const r = await call('POST', '/api/ranked/report', gameId ? { roomCode, gameId } : { roomCode });
  return { ok: r.ok, status: r.status, result: (r.data && r.data.result) || null, error: (r.data && r.data.error) || '' };
}

const BLOCK_TEXT: Record<string, string> = {
  'not-started': '開局前就結束',
  'early-idle': '第 2 回合前因無回應判負',
  'daily-cap': '已達今日計分上限',
  'pair-cap': '今天和這位對手的計分場數已達上限',
  'unverifiable': '平手或無法判定勝負',
  'abandoned': '對局沒有正常結束',
  'game-changed': '不是配對時的那一局',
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
