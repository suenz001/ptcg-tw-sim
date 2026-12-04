/**
 * ⭐v6.680 盤面上出現的所有卡號（唯一一份；對戰頁的補載與診斷碼共用）。
 *   從 v5.921／v6.677 的 ensurePoolForStateIds 抽出來：戰鬥位、備戰、手牌、牌庫、棄牌、獎賞、
 *   附加的能量／道具、進化前的卡，以及場上的競技場（含傳說競技場的另一半）。
 *   錦標賽伺服器把對手隱藏區換成佔位 id（__HIDDEN__），那不是真卡 ⇒ 不收。
 * 零 import 的葉子模組。
 */
export const HIDDEN_CARD_ID = '__HIDDEN__';

type InstLike = {
  cardId?: unknown;
  energyAttached?: unknown;
  toolAttached?: { cardId?: unknown } | null;
  extraTools?: unknown;
  evolvedFromStack?: unknown;
} | null | undefined;

export function collectStateCardIds(state: unknown, fieldOnly = false): string[] {
  const s = state as { players?: unknown; activeStadium?: InstLike; activeStadiumPartner?: InstLike } | null;
  const ps = s && s.players;
  if (!Array.isArray(ps)) return [];
  const ids: string[] = [];
  const pushInst = (it: InstLike) => {
    if (!it) return;
    if (it.cardId && String(it.cardId) !== HIDDEN_CARD_ID) ids.push(String(it.cardId));
    if (Array.isArray(it.energyAttached)) for (const e of it.energyAttached) if (e && e.cardId) ids.push(String(e.cardId));
    if (it.toolAttached && it.toolAttached.cardId) ids.push(String(it.toolAttached.cardId));
    if (Array.isArray(it.extraTools)) for (const t of it.extraTools) if (t && t.cardId) ids.push(String(t.cardId));
    if (Array.isArray(it.evolvedFromStack)) for (const x of it.evolvedFromStack) if (x && x.cardId) ids.push(String(x.cardId));
  };
  pushInst(s!.activeStadium);
  pushInst(s!.activeStadiumPartner);
  const zones = fieldOnly ? ['bench'] : ['bench', 'hand', 'deck', 'discard', 'prizes'];
  for (const pl of ps as Record<string, unknown>[]) {
    if (!pl) continue;
    pushInst(pl.active as InstLike);
    for (const z of zones) {
      const arr = pl[z];
      if (Array.isArray(arr)) for (const it of arr) pushInst(it as InstLike);
    }
  }
  return ids;
}
