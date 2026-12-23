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
