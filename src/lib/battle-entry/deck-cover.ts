// ⭐v6.778 牌組縮圖用哪一張卡。牌組清單只有卡號、沒有卡名 ⇒ 對戰頁載入卡片資料時順便算好、記在這台瀏覽器（不另外載資料）；
//   內建預組先用產生好的對照表（scripts/gen-preset-covers.mjs）；都沒有 ⇒ 用牌組的第一張。
import { writable } from 'svelte/store';
import { PRESET_COVERS } from './preset-covers';

export interface CoverDeck { id?: string; name?: string; entries?: { cardId: string; count?: number }[] }
type CardLike = { name?: string; supertype?: string };
const KEY = 'ptcg_deck_cover_v1';
let memo: Record<string, string> | null = null;
function saved(): Record<string, string> {
  if (!memo) { try { memo = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { memo = {}; } }
  return memo as Record<string, string>;
}
/** 算出新的縮圖就加一，畫面跟著換。 */
export const coverRev = writable(0);

/** 牌組名稱裡提到的寶可夢（名稱長的優先）→ ex → 張數最多的寶可夢。有任何一張卡還沒載入 ⇒ null（之後再算）。 */
export function chooseCover(d: CoverDeck, cardOf: (id: string) => CardLike | undefined): string | null {
  let best = '', score = -1;
  for (const e of d.entries ?? []) {
    const c = cardOf(String(e.cardId));
    if (!c) return null;
    if (c.supertype !== 'Pokemon' || !c.name) continue;
    const s = ((d.name ?? '').includes(c.name) ? 1000 + c.name.length * 10 : 0) + (/ex$/.test(c.name) ? 100 : 0) + (e.count ?? 0);
    if (s > score) { score = s; best = String(e.cardId); }
  }
  return best;
}
export function learnCovers(decks: CoverDeck[], cardOf: (id: string) => CardLike | undefined): void {
  const m = saved(); let changed = false;
  for (const d of decks) {
    if (!d.id) continue;
    const id = chooseCover(d, cardOf);
    if (id && m[d.id] !== id) { m[d.id] = id; changed = true; }
  }
  if (!changed) return;
  const keys = Object.keys(m);
  for (const k of keys.slice(0, Math.max(0, keys.length - 300))) delete m[k];
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* 記不住 ⇒ 下次再算 */ }
  coverRev.update((n) => n + 1);
}
export function deckCoverId(d: CoverDeck | null | undefined): string {
  if (!d) return '';
  const has = (id: string | undefined) => (id && d.entries?.some((e) => String(e.cardId) === id) ? id : '');   // 牌組改過、那張拿掉了 ⇒ 不用
  return has(d.id ? saved()[d.id] : '') || has(d.id ? PRESET_COVERS[d.id] : '') || String(d.entries?.[0]?.cardId ?? '');
}
