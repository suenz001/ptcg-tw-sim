/**
 * ⭐v6.756 積分賽「不動的時間」（站長 2026-12-23：比照錦標賽，全站統一、後台可調，預設 3 分鐘）。純函式，守衛直接實跑。
 *   ・判負由伺服器做（每 30 秒掃一次對戰中的房間，盤面沒有任何變化超過時間就判，見 v147-casual-idle-progress）。以前用的是房主自己上次拉的時間（1～5 分鐘）
 *     ⇒ 每場不同、對手也不知道；現在積分賽房一律用配對當下記下的分鐘數。
 *   ・這裡只負責畫面上的倒數提醒：分鐘數用開局登記帶回來的那一份，和伺服器判的一樣。
 */
import type { GameState } from '../game/types';
import { actionResponsibility } from '../game/action-responsibility';

export const RANKED_IDLE_DEFAULT_MIN = 3;
/** 剩這麼多秒開始提醒。 */
export const RANKED_IDLE_WARN_SEC = 60;

/** 伺服器給的分鐘數（1～5）；沒有或不合法 ⇒ 0。 */
export function parseRankedIdleMinutes(v: unknown): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 5 ? v : 0;
}
/** 這一場用幾分鐘：開局登記帶回來的 → 房間建立時寫的 → 預設 3 分鐘。 */
export function rankedIdleMinutes(bound: number, roomSec: unknown): number {
  return parseRankedIdleMinutes(bound) || parseRankedIdleMinutes(typeof roomSec === 'number' ? roomSec / 60 : 0) || RANKED_IDLE_DEFAULT_MIN;
}
/** 現在在等哪一個座位（系統處理中 ⇒ null；兩個人都有事要做 ⇒ 照伺服器判負的順序：先看座位 0 的獎賞卡、再看座位 1 的，才不會有人沒被提醒就被判負）。setupSeat：開局階段的判斷由呼叫端給。 */
export function rankedIdleSeat(g: GameState | null | undefined, setupSeat: (g: GameState) => 0 | 1 | -1): 0 | 1 | null {
  if (!g) return null;
  if (g.phase === 'setup') { const s = setupSeat(g); return s === 0 || s === 1 ? s : null; }
  const who = actionResponsibility(g);
  if (who.length === 1) return who[0];
  return who.length === 2 ? ((g.pendingPrizes?.[0] ?? 0) > 0 ? 0 : (g.pendingPrizes?.[1] ?? 0) > 0 ? 1 : null) : null;
}
/**
 * 還剩幾秒。seenAgoMs＝這台瀏覽器看到盤面最後一次變化到現在多久；gameNow＝跟伺服器對過時的現在（還沒對過 ⇒ null，只用看到的時間）。
 *   對戰中每一手都會寫紀錄 ⇒ 重新整理之後用紀錄的時間接著算，不會重新起算；開局擺寶可夢不寫紀錄 ⇒ 只用看到的時間。
 */
export function rankedIdleLeftSec(g: GameState, minutes: number, gameNow: number | null, seenAgoMs: number): number {
  const limit = minutes * 60_000, last = g.phase === 'playing' && g.log?.length ? Number(g.log[g.log.length - 1]?.timestamp) || 0 : 0;
  const bySeen = limit - Math.max(0, seenAgoMs), byLog = gameNow !== null && last ? limit - Math.max(0, gameNow - last) : bySeen;
  return Math.max(0, Math.ceil(Math.min(bySeen, byLog) / 1000));
}
/**
 * ⭐v6.767 開局準備的總時間（站長 2026-12-26：有人故意拖著不放寶可夢）。判負與取消都由伺服器做，這裡只算畫面上的倒數。
 *   一直輪到同一個座位 ⇒ 從輪到他的那一刻起算，換出場寶可夢不會重新算；-1（雙方都還沒準備好）⇒ 用另一個上限，到了取消這一場。
 */
export interface RankedSetupWait { key: string; at: number }
/** 「還在等同一個人」的識別：座位＋對方已完成的步驟（-1 ⇒ 雙方的）。只看做了就回不去的步驟；和伺服器 setupWaitKey 同一套。 */
export function rankedSetupKey(g: GameState, seat: 0 | 1 | -1): string {
  const o = g as unknown as Record<string, unknown>;
  const step = (i: number) => ['setupDone', 'openingDone', 'mulliganCounts', 'pendingMulliganDraw', 'mulliganRevealConfirmed', 'mulliganPostBenchOpen'].map((k) => String(Array.isArray(o[k]) ? (o[k] as unknown[])[i] : '')).join(',');
  return String(g.id || '') + '|' + seat + '|' + (seat === -1 ? step(0) + '|' + step(1) : step(1 - seat));
}
/**
 * 還在等同一個人 ⇒ 沿用原本的起點；變了 ⇒ 從剛才那一筆紀錄起算。
 *   第一次看到（重新整理、換裝置）⇒ 用紀錄推算：輪到某個座位，是因為對方完成了一個步驟（自己的步驟、換出場寶可夢都不算）。算不出來 ⇒ null。
 */
export function rankedSetupWait(prev: RankedSetupWait | null, g: GameState | null | undefined, seat: 0 | 1 | -1): RankedSetupWait | null {
  if (!g || g.phase !== 'setup') return null;
  const key = rankedSetupKey(g, seat);
  if (prev?.key === key) return prev;
  const live = !!prev && prev.key.startsWith(String(g.id || '') + '|'), me = seat === -1 ? undefined : g.players?.[seat]?.name;
  const step = (l: GameState['log'][number]) => (Number(l.timestamp) || 0) > 0 && !/選擇了出場寶可夢|需等對手按下/.test(l.message);
  const mine = (l: GameState['log'][number]) => seat !== -1 && (l.playerIndex === seat || (l.playerIndex == null && l.message === `${me} 完成準備。`));
  const last = [...(g.log ?? [])].reverse().find((l) => step(l) && (live || !mine(l)));
  return last ? { key, at: Number(last.timestamp) } : null;
}
/** 還剩幾秒。limit：伺服器給的 [輪到自己, 雙方] 分鐘數（舊伺服器沒有 ⇒ null，不顯示）。 */
export function rankedSetupLeftSec(w: RankedSetupWait | null, seat: 0 | 1 | -1, limit: number[] | undefined, gameNow: number): number | null {
  const min = Number(limit?.[seat === -1 ? 1 : 0]) || 0;
  return w && min > 0 ? Math.max(0, Math.min(min * 60, Math.ceil((w.at + min * 60_000 - gameNow) / 1000))) : null;
}
