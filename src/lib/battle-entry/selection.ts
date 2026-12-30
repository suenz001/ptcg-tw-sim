// ⭐v6.778 對戰入口共用的牌組選擇：對戰、積分賽、錦標賽三個分頁共用同一副「我的牌組」，下次進來帶入上次用的。
//   ・只存在這台瀏覽器，不發任何請求；依帳號分開記（換帳號不會帶到別人的）。
//   ・AI 的牌組（ai）、同機雙人玩家 2 的牌組（hot）各自另外記，不會互相蓋掉。
//   ・記住的那副已經被刪掉或下架 ⇒ 顯示成「還沒選」，不可以默默換成別副。
export type PickSlot = 'my' | 'ai' | 'hot';

const keyOf = (uid: string, slot: PickSlot) => `ptcg_battle_pick_v1:${uid || 'guest'}:${slot}`;
/** v6.747～v6.777 積分賽頁自己記的那一副（只當第一次的預設值） */
const OLD_RANKED_DECK = 'ptcg-tw-sim:rankedLastDeck';

export function readPick(uid: string, slot: PickSlot): string {
  try {
    const v = localStorage.getItem(keyOf(uid, slot));
    if (v !== null) return v;
    return slot === 'my' && uid ? localStorage.getItem(OLD_RANKED_DECK) ?? '' : '';
  } catch { return ''; }
}
export function savePick(uid: string, slot: PickSlot, id: string): void {
  try { localStorage.setItem(keyOf(uid, slot), id); } catch { /* 記不住不影響這一次 */ }
}

/** 搜尋牌組：不分大小寫、忽略空白。 */
export function deckMatches(name: string, query: string): boolean {
  const n = (s: string) => s.toLowerCase().replace(/\s+/g, '');
  return n(name).includes(n(query));
}
