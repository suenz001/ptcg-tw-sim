// 僅供伺服器／建置期使用（$lib/server 慣例：絕不會被打包進 client bundle）。
// 讀 static/cards 全部版本 JSON，建立 id→card 對照表（首次呼叫建一次，跨 prerender 全程快取）。
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Card } from '$lib/cards/types';
// v6.194：下架卡不產生卡片頁、也不進 sitemap（唯一述詞）。
import { isHiddenFromPlayers, applyHiddenCountsToSets } from '$lib/cards/visibility';
import { isCardMarkStandardLegal } from '$lib/cards/regulation';

const DIR = join(process.cwd(), 'static', 'cards');
// v6.333 Rule 38：原本這裡有一份 local `STD_MARKS`（＝第三份 H/I/J 複本）。
// 唯一來源已收斂到 $lib/cards/regulation 的 isCardMarkStandardLegal（無標 fail-closed）。
let _map: Map<string, Card> | null = null;

export function getCardMap(): Map<string, Card> {
  if (_map) return _map;
  const m = new Map<string, Card>();
  for (const f of readdirSync(DIR)) {
    if (!f.endsWith('.json') || f === 'index.json') continue;
    let arr: Card[];
    try { arr = JSON.parse(readFileSync(join(DIR, f), 'utf8')) as Card[]; } catch { continue; }
    for (const c of arr) if (c && c.id != null) m.set(String(c.id), c);
  }
  _map = m;
  return m;
}

// Phase 1 預渲染範圍：所有標準 H/I/J 卡 id（含寶可夢／訓練家／能量）。
export function getStdCardIds(): string[] {
  const ids: string[] = [];
  for (const [id, c] of getCardMap()) {
    if (isHiddenFromPlayers(id)) continue;   // v6.194：已對玩家下架
    // v6.333 Rule 38：改呼叫全站唯一述詞（無標 fail-closed），不再自己比對集合。
    if (isCardMarkStandardLegal(c.regulationMark)) ids.push(id);
  }
  return ids;
}

// ⭐ v6.617：單卡頁的「出自於卡包」要卡包名稱／封面／發售日 ⇒ 讀 static/cards/index.json（建置期一次）。
//   張數先扣掉下架卡（applyHiddenCountsToSets，與 /cards 同一支）⇒ 單卡頁寫的「N 張」＝點進去看到的張數（審查 P2-1：M-P-J 141 vs 139）。
import type { SetLite } from '$lib/cards/cover-url';
let _sets: Map<string, SetLite> | null = null;
export function getSetSummary(code: string): SetLite | null {
  if (!_sets) {
    _sets = new Map();
    try {
      for (const s of applyHiddenCountsToSets(JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')) as (SetLite & { cardCount: number })[])) {
        _sets.set(s.code, { code: s.code, name: s.name, releaseDate: s.releaseDate ?? null, cardCount: s.cardCount, coverImageUrl: s.coverImageUrl });
      }
    } catch { /* 讀不到就不顯示卡包卡片（單卡頁其餘內容照常） */ }
  }
  return _sets.get(code) ?? null;
}

// ⭐ v6.773：單卡頁互連與卡包目錄（/card/sets/）。全部在建置期算好寫進靜態頁 ⇒ 執行期零請求、零計算。
export interface CardLink { id: string; name: string; no: string }
export interface CardLinks { same: CardLink[]; from: CardLink[]; to: CardLink[]; prev: CardLink | null; next: CardLink | null }
const SAME_MAX = 12;   // 同名卡最多列幾張（基本能量有幾十種印刷，全列只會讓每一頁變大）
const toLink = (c: Card): CardLink => ({ id: String(c.id), name: c.name, no: `${c.setCode} ${c.collectorNumber}` });
let _idx: { bySet: Map<string, Card[]>; byName: Map<string, Card[]>; evolvesTo: Map<string, Card[]> } | null = null;
function linkIndex() {
  if (_idx) return _idx;
  const bySet = new Map<string, Card[]>(), byName = new Map<string, Card[]>(), evolvesTo = new Map<string, Card[]>();
  const add = (m: Map<string, Card[]>, k: string, c: Card) => { const a = m.get(k); if (a) a.push(c); else m.set(k, [c]); };
  for (const id of getStdCardIds()) {
    const c = getCardMap().get(id)!;
    add(bySet, String(c.setCode), c);
    add(byName, c.name, c);
    if (c.evolvesFrom) add(evolvesTo, c.evolvesFrom, c);
  }
  const no = (c: Card) => { const n = parseInt(String(c.collectorNumber), 10); return Number.isFinite(n) ? n : 1e9; };
  for (const a of bySet.values()) a.sort((x, y) => no(x) - no(y) || String(x.id).localeCompare(String(y.id), 'en', { numeric: true }));
  _idx = { bySet, byName, evolvesTo };
  return _idx;
}
/** 每個卡名只留一張（最後一張＝較新的印刷），進化線才不會同一隻列好幾次。 */
const onePerName = (cs: Card[]): CardLink[] => [...new Map(cs.map((c) => [c.name, c])).values()].map(toLink);
export function getCardLinks(card: Card): CardLinks {
  const { bySet, byName, evolvesTo } = linkIndex();
  const set = bySet.get(String(card.setCode)) ?? [];
  const i = set.findIndex((c) => String(c.id) === String(card.id));
  return {
    // 同一個收集編號的不同閃法只列一張（畫面上看起來會是重複的連結）
    same: [...new Map((byName.get(card.name) ?? []).filter((c) => String(c.id) !== String(card.id) && toLink(c).no !== toLink(card).no).map((c) => [toLink(c).no, toLink(c)])).values()].slice(-SAME_MAX).reverse(),
    from: card.evolvesFrom ? onePerName(byName.get(card.evolvesFrom) ?? []) : [],
    to: onePerName(evolvesTo.get(card.name) ?? []),
    prev: i > 0 ? toLink(set[i - 1]) : null,
    next: i >= 0 && i < set.length - 1 ? toLink(set[i + 1]) : null,
  };
}
/** 卡包目錄：新的在前；沒有發售日的特典卡排最後。只列「真的有單卡頁」的卡包。 */
export function getDirectorySets(): SetLite[] {
  return [...linkIndex().bySet.keys()].map((code) => getSetSummary(code)).filter((s): s is SetLite => !!s)
    .sort((a, b) => String(b.releaseDate ?? '').localeCompare(String(a.releaseDate ?? '')) || a.code.localeCompare(b.code));
}
export function getDirectoryCards(code: string): CardLink[] { return (linkIndex().bySet.get(code) ?? []).map(toLink); }
