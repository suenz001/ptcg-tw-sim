/**
 * ⭐v6.747 只讀地取得某位會員的牌組（積分賽頁選牌組用）。
 *   判準全部沿用對戰頁／牌組頁的中央函式（歸屬、跨帳號、雲端版本、合併），但**不寫任何東西**（不存本機、不改歸屬、不記版本）⇒ 不可能弄壞牌組；
 *   真正的同步仍由牌組頁與對戰頁做。
 */
import type { Deck } from './types';
import { loadDecks, sortDecks } from './storage';
import { canGameDeckFastHit, hasDeckOwnershipRecord, isCrossAccountOwnership, isUntouchedStarterStub, planMemberDeckSync, readDeckOwnership } from './member-sync';
import { checkCloudDecksRev, loadDecksFromCloud, readLocalDecksRevUid } from './cloud';

function localOf(uid: string) {
  const ownership = readDeckOwnership(), hasRec = hasDeckOwnershipRecord(), legacy = readLocalDecksRevUid();
  const cross = isCrossAccountOwnership(uid, ownership, hasRec, legacy);
  const local = cross ? [] : loadDecks();
  const fast = canGameDeckFastHit({ uid, ownership, hasOwnershipRecord: hasRec, legacyCloudRevUid: legacy, isCrossAccount: cross, localCount: local.length });
  return { ownership, hasRec, legacy, cross, local, fast };
}
const show = (decks: Deck[], ownership: ReturnType<typeof readDeckOwnership>) =>
  sortDecks(decks.filter((x) => ownership.kind === 'member' || !isUntouchedStarterStub(x, ownership)));

/** 本機那份就是這位會員的 ⇒ 立刻可用（零雲端讀取）；不是 ⇒ null，要讀雲端。 */
export function readMemberDecksLocal(uid: string): Deck[] | null {
  try { const l = localOf(uid); return l.fast ? show(l.local, l.ownership) : null; } catch { return null; }
}
/** 與雲端核對過的牌組：沒變 ⇒ 1 次讀取；變了或本機不是這位會員的 ⇒ 讀整批並在記憶體裡合併。讀不到雲端 ⇒ 用本機那份。 */
export async function readMemberDecks(uid: string): Promise<Deck[]> {
  let l: ReturnType<typeof localOf>;
  try { l = localOf(uid); } catch { return []; }
  try {
    if (l.fast && (await checkCloudDecksRev(uid, l.local.length)).unchanged) return show(l.local, l.ownership);
    const cloud = await loadDecksFromCloud(uid);
    // 本機是別的帳號的 ⇒ planMemberDeckSync 只留匿名期間自己建的，前一個帳號的一副都不列
    return sortDecks(planMemberDeckSync({ uid, localDecks: loadDecks(), cloudDecks: cloud, ownership: l.ownership, hasOwnershipRecord: l.hasRec, legacyCloudRevUid: l.legacy }).mergedDecks);
  } catch { return show(l.local, l.ownership); }
}
