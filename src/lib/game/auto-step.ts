import type { GameState } from './types';

/**
 * ⭐v6.745 這個盤面經過幾次「時間到、電腦自動收尾」（只有積分賽個人計時會有；其他對局恆為 0）。
 *   自動收尾是對「伺服器當下的盤面」條件寫入的 ⇒ 次數比較少的盤面一定是收尾之前的舊盤面：
 *   推送端不可拿它蓋掉房間、收端要直接改用次數較多的那一份（只比 log 長度分不出來：被收尾的一方可能本機多做了幾手）。
 */
export function autoStepCount(g: Pick<GameState, 'rankedClock'> | null | undefined): number {
  const n = g?.rankedClock?.auto;
  return typeof n === 'number' && Number.isInteger(n) && n > 0 ? n : 0;
}
