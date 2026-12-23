// ⭐v6.755 「現在有沒有在配對」：全站外框（+layout）只看這一個開關，有在配對才載入配對小列的程式 ⇒ 沒在配對的人不多下載、不多一個請求。
import { writable } from 'svelte/store';
export const matchDockOn = writable(false);
/** 畫面上已經有這一種配對的完整狀態（積分賽頁的卡片、線上大廳的卡片）⇒ 小列不重複顯示。由那些卡片自己登記。 */
export const matchInline = writable<Record<'casual' | 'ranked', number>>({ casual: 0, ranked: 0 });
export function showMatchInline(k: 'casual' | 'ranked'): () => void {
  matchInline.update((v) => ({ ...v, [k]: v[k] + 1 }));
  return () => matchInline.update((v) => ({ ...v, [k]: v[k] - 1 }));
}
