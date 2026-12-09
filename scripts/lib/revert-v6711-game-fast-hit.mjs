// v6.711 歷史守衛的精確還原，逐區塊回到 v6.710（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';

export const V6711_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.711';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.710';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/decks/member-sync.ts": [
  [
   "\n// >>> v6711-game-fast-hit\n/**\n * ⭐v6.711 對戰頁「雲端牌組沒變就不重拉」的前提（唯一判準；對戰頁只呼叫這一支）。\n *   成立時對戰頁只讀 1 次 users/{uid}/meta/decks 比對 rev；不成立就整批 getDocs（每副牌 1 次讀取）。\n *   ① 本機歸屬紀錄＝這位會員、沒有待上傳／待刪除 ⇒ 可以（v6.657 起的條件）。\n *   ② 本機**完全沒有**歸屬紀錄、而 rev 紀錄屬於這位會員 ⇒ 也可以：這是 v6.657（2026-11-17）之前就登入、\n *      之後沒再進過牌組頁的裝置，本機牌組就是上次整批讀取合併後的結果，語意與 v6.656 完全相同。\n *      ⚠ v6.657 只把條件 ① 加在對戰頁，但對戰頁從不寫歸屬紀錄 ⇒ 這類會員每次開對戰都整批重讀\n *        （Firestore 每日讀取在 11/17～11/18 從約 2 萬跳到 4.5～5.9 萬，之後一直維持 3～5 萬）。\n *   ⚠ 有紀錄但屬於匿名（登出過）的裝置**不放行**：登出隔離不清 rev 紀錄，本機牌組可能只剩匿名牌組。\n *   rev 是否真的相同由 cloudDecksUnchanged 另外判斷（本機 rev 紀錄必須屬於這位會員且等於雲端）。\n */\nexport function canGameDeckFastHit(p: {\n  uid: string;\n  ownership: LocalDeckOwnership;\n  hasOwnershipRecord: boolean;\n  legacyCloudRevUid: string | null;\n  isCrossAccount: boolean;\n  localCount: number;\n}): boolean {\n  if (!p.uid || p.isCrossAccount || !(p.localCount > 0)) return false;\n  const o = p.ownership;\n  if (o.kind === 'member' && o.memberUid === p.uid\n    && o.pendingUpsertIds.length === 0 && o.pendingDeleteIds.length === 0) return true;\n  return !p.hasOwnershipRecord && p.legacyCloudRevUid === p.uid;\n}\n// <<< v6711-game-fast-hit\n\nexport function isCrossAccountOwnership(\n",
   "\nexport function isCrossAccountOwnership(\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.711';\n",
   " */\nexport const VERSION = '6.710';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "    filterDecksForAnonView,\n    canGameDeckFastHit,   // ⭐v6.711 對戰頁不重拉的前提（唯一判準）\n  } from '$lib/decks/member-sync';\n",
   "    filterDecksForAnonView,\n  } from '$lib/decks/member-sync';\n"
  ],
  [
   "          //   （與 /decks 共用同一套 rev 記錄）；跨帳號或有待補傳時走完整比對。\n          // ⭐v6.711 前提改由中央 canGameDeckFastHit 判斷（補回 v6.657 之前就登入、沒有歸屬紀錄的裝置）\n          const canFastHit = canGameDeckFastHit({\n            uid: u.uid, ownership, hasOwnershipRecord: hasOwnerRec, legacyCloudRevUid: legacyRevUid,\n            isCrossAccount: isCross, localCount: local.length,\n          });\n          const unchanged = canFastHit ? await cloudDecksUnchanged(u.uid, local.length) : false;\n",
   "          //   （與 /decks 共用同一套 rev 記錄）；跨帳號或有待補傳時走完整比對。\n          const canFastHit = !isCross\n            && ownership.kind === 'member'\n            && ownership.memberUid === u.uid\n            && ownership.pendingUpsertIds.length === 0\n            && ownership.pendingDeleteIds.length === 0\n            && local.length > 0;\n          const unchanged = canFastHit ? await cloudDecksUnchanged(u.uid, local.length) : false;\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.711\n",
   "6.710\n"
  ]
 ]
};

export function revertV6711IfPresent(path, source) {
  let text = normEol(String(source));
  const pairs = V6711_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6711 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
