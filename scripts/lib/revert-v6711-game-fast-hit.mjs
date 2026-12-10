// v6.711 歷史守衛的精確還原，逐區塊回到 v6.710（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6712IfPresent } from './revert-v6712-ranked-season.mjs';   // ⭐v6.712：先還原更新的一版

export const V6711_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.711';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.710';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/decks/cloud.ts": [
  [
   "const DECKS_REV_LS_KEY = 'ptcg_decks_cloud_rev_v1';\n// >>> v6711-rev-consistency\n// ⭐v6.711（審查 P2-3）：bump 失敗時記下「這位會員欠一次 bump」，下次同步前重試。\n//   沒有它的話：牌組已寫進雲端、meta 的 rev 卻沒變 ⇒ 其他裝置比對 rev 相同，一直看不到這次修改。\n//   旗標是一組 uid（複審 P3-4：同一台裝置兩個帳號各欠一次，不可互相蓋掉）。\nconst DECKS_REV_BUMP_PENDING_LS_KEY = 'ptcg_decks_rev_bump_pending_v1';\n/** 補 bump 最多等這麼久（複審 P2-A：Web SDK 離線時 setDoc 不會失敗、會一直等到連線，不可以擋住頁面）。 */\nexport const RETRY_BUMP_TIMEOUT_MS = 3000;\nfunction readBumpPendingSet(): string[] {\n  try {\n    const raw = localStorage.getItem(DECKS_REV_BUMP_PENDING_LS_KEY);\n    if (!raw) return [];\n    if (raw.startsWith('[')) { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : []; }\n    return [raw];   // 舊格式（單一 uid）\n  } catch { return []; }\n}\nfunction setBumpPending(uid: string, pending: boolean): void {\n  try {\n    const set = new Set(readBumpPendingSet());\n    if (pending) set.add(uid); else set.delete(uid);\n    if (set.size) localStorage.setItem(DECKS_REV_BUMP_PENDING_LS_KEY, JSON.stringify([...set].slice(-10)));\n    else localStorage.removeItem(DECKS_REV_BUMP_PENDING_LS_KEY);\n  } catch { /* ignore */ }\n}\nfunction isBumpPending(uid: string): boolean { return readBumpPendingSet().includes(uid); }\n/** 記下「這位會員欠一次 bump」（雲端牌組已寫入，但這次沒能 bump；例：牌組公佈欄匯入途中換了帳號）。 */\nexport function markDecksRevBumpPending(uid: string): void { if (uid) setBumpPending(uid, true); }\n/**\n * 這位會員有沒有欠一次 bump；有就補（成功才清旗標）。平常 0 讀 0 寫。\n *   ⚠ 補 bump 只更新雲端 meta，**不把新 rev 記到本機**，而且清掉本機 rev（複審 P1-A）：\n *     欠 bump 期間另一台裝置可能改過牌組；把新 rev 記到本機等於宣稱本機是最新，會跳過該做的整批重讀。\n *     清掉 ⇒ 接下來一定整批重讀，讀取前取得的 rev 就是剛補的那一個，與快照一致。\n *   ⚠ 最多等 RETRY_BUMP_TIMEOUT_MS；逾時就當作還欠著、繼續往下（離線時不會卡住頁面）。\n */\nexport async function retryPendingDecksRevBump(uid: string): Promise<void> {\n  if (!uid || !isBumpPending(uid)) return;\n  let timer: ReturnType<typeof setTimeout> | null = null;\n  await Promise.race([\n    bumpCloudDecksRev(uid, { markLocal: false }),\n    new Promise<void>((r) => { timer = setTimeout(r, RETRY_BUMP_TIMEOUT_MS); }),\n  ]);\n  if (timer) clearTimeout(timer);\n}\n// <<< v6711-rev-consistency\n\n",
   "const DECKS_REV_LS_KEY = 'ptcg_decks_cloud_rev_v1';\n\n"
  ],
  [
   "\n/**\n * 讀雲端 meta 的 rev；文件不存在/欄位缺 → null；**讀取失敗 → undefined**（⭐v6.711 複審 P3-1：\n * 失敗不可以當成「meta 不存在」，否則記錄時會直接 bump 一次、讓其他裝置各多重讀一次）。呼叫端一律當「要全拉」。\n */\nexport async function readCloudDecksRev(uid: string): Promise<string | null | undefined> {\n  try {\n",
   "\n/** 讀雲端 meta 的 rev；文件不存在/欄位缺/讀取失敗 → null（呼叫端一律當「要全拉」）。 */\nexport async function readCloudDecksRev(uid: string): Promise<string | null> {\n  try {\n"
  ],
  [
   "  } catch {\n    return undefined;\n  }\n",
   "  } catch {\n    return null;\n  }\n"
  ],
  [
   "export async function cloudDecksUnchanged(uid: string, localDeckCount: number): Promise<boolean> {\n  return (await checkCloudDecksRev(uid, localDeckCount)).unchanged;\n}\n\n/**\n * ⭐v6.711 同 cloudDecksUnchanged，但把讀到的雲端 rev 一起回傳（undefined＝這次沒讀 meta）。\n *   整批讀取「之前」讀到的 rev 才能拿來記錄（審查 P2-2）：先整批讀、再讀 meta 的話，中間另一台裝置\n *   改了牌組 ⇒ 本機記下新 rev、手上卻是舊牌組，之後比對永遠相同、永遠不重讀。\n *   記錄「讀取前」的 rev：期間若有人改過，下次比對不同 ⇒ 自然重讀（安全方向），而且整批讀取少 1 次 meta 讀取。\n */\nexport async function checkCloudDecksRev(uid: string, localDeckCount: number): Promise<{ unchanged: boolean; cloudRev: string | null | undefined }> {\n  if (!(localDeckCount > 0)) return { unchanged: false, cloudRev: undefined };   // 本地空/異常 → 必全拉（0 讀）\n  const localRev = readLocalDecksRev(uid);\n",
   "export async function cloudDecksUnchanged(uid: string, localDeckCount: number): Promise<boolean> {\n  if (!(localDeckCount > 0)) return false;        // 本地空/異常 → 必全拉（快取損毀防護；0 讀）\n  const localRev = readLocalDecksRev(uid);\n"
  ],
  [
   "  const localRev = readLocalDecksRev(uid);\n  if (!localRev) return { unchanged: false, cloudRev: undefined };                // 首次/換裝置/換帳號/隱私模式 → 必全拉（0 讀）\n  const cloudRev = await readCloudDecksRev(uid);   // 1 讀\n",
   "  const localRev = readLocalDecksRev(uid);\n  if (!localRev) return false;                     // 首次/換裝置/換帳號/隱私模式 → 必全拉（0 讀）\n  const cloudRev = await readCloudDecksRev(uid);   // 1 讀\n"
  ],
  [
   "  const cloudRev = await readCloudDecksRev(uid);   // 1 讀\n  return { unchanged: typeof cloudRev === 'string' && cloudRev === localRev, cloudRev };\n}\n\n/** ⭐v6.711 整批讀取之前取得雲端 rev（剛才已讀過就沿用，不再讀）。讀取失敗 → undefined（記錄時再讀一次）。 */\nexport async function revBeforeFullPull(uid: string, known: string | null | undefined): Promise<string | null | undefined> {\n  return known !== undefined ? known : readCloudDecksRev(uid);\n}\n",
   "  const cloudRev = await readCloudDecksRev(uid);   // 1 讀\n  return cloudRev !== null && cloudRev === localRev;\n}\n"
  ],
  [
   "/** 每次雲端牌組寫入（存檔/刪除/順序補寫/首次上傳）後呼叫：bump meta 並同步本地記錄。 */\nexport async function bumpCloudDecksRev(uid: string, opt: { markLocal?: boolean } = {}): Promise<void> {\n  const rev = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);\n",
   "/** 每次雲端牌組寫入（存檔/刪除/順序補寫/首次上傳）後呼叫：bump meta 並同步本地記錄。 */\nexport async function bumpCloudDecksRev(uid: string): Promise<void> {\n  const rev = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);\n"
  ],
  [
   "    await setDoc(doc(db, 'users', uid, 'meta', 'decks'), { rev, updatedAt: serverTimestamp() }, { merge: true });\n    if (opt.markLocal === false) clearLocalDecksRev();   // ⭐v6.711 補 bump：本機不是最新 ⇒ 下次整批重讀\n    else writeLocalDecksRev(uid, rev);\n    setBumpPending(uid, false);\n  } catch {\n",
   "    await setDoc(doc(db, 'users', uid, 'meta', 'decks'), { rev, updatedAt: serverTimestamp() }, { merge: true });\n    writeLocalDecksRev(uid, rev);\n  } catch {\n"
  ],
  [
   "  } catch {\n    // meta 沒寫成 → 本地記錄作廢，下次全拉。\n    //   ⚠ 補 bump（markLocal:false）失敗時不清（複審 P3-2）：雲端 meta 沒變，上次整批讀取記下的本機 rev 仍然一致；\n    //     清掉的話，寫入一直被拒（例：寫入額度用完）時每次進頁都會整批重讀。\n    if (opt.markLocal !== false) clearLocalDecksRev();\n    setBumpPending(uid, true);                     // ⭐v6.711：欠一次 bump，下次同步前補\n  }\n",
   "  } catch {\n    clearLocalDecksRev();                          // meta 沒寫成 → 本地記錄作廢，下次全拉\n  }\n"
  ],
  [
   " */\nexport async function recordCloudDecksRev(uid: string, opt?: { revBefore: string | null | undefined }): Promise<void> {\n  try {\n",
   " */\nexport async function recordCloudDecksRev(uid: string): Promise<void> {\n  try {\n"
  ],
  [
   "  try {\n    // ⭐v6.711：呼叫端給了「整批讀取之前」的 rev 就用它（不再讀，也不會記到比牌組還新的 rev）。\n    //   給了但那次讀取失敗（undefined）⇒ 直接不記（複審 P3-1：整批讀完才讀 meta 又會回到記到比牌組新的 rev 的競態）。\n    //   沒給（舊呼叫方式）才在這裡讀 1 次。\n    const rev = opt ? opt.revBefore : await readCloudDecksRev(uid);\n    if (rev) writeLocalDecksRev(uid, rev);\n",
   "  try {\n    const rev = await readCloudDecksRev(uid);      // 1 讀\n    if (rev) writeLocalDecksRev(uid, rev);\n"
  ],
  [
   "    if (rev) writeLocalDecksRev(uid, rev);\n    else if (rev === null) await bumpCloudDecksRev(uid);   // 一次性遷移：meta 確實不存在才建（1 寫）\n    else clearLocalDecksRev();                     // 讀取失敗：不記也不 bump，下次整批重讀\n  } catch {\n",
   "    if (rev) writeLocalDecksRev(uid, rev);\n    else await bumpCloudDecksRev(uid);             // 一次性遷移：建 meta（1 寫）\n  } catch {\n"
  ]
 ],
 "src/lib/decks/member-sync.ts": [
  [
   "\n// >>> v6711-game-fast-hit\n/**\n * ⭐v6.711 對戰頁「雲端牌組沒變就不重拉」的前提（唯一判準；對戰頁只呼叫這一支）。\n *   成立時對戰頁只讀 1 次 users/{uid}/meta/decks 比對 rev；不成立就整批 getDocs（每副牌 1 次讀取）。\n *   ① 本機歸屬紀錄＝這位會員 ⇒ 可以。\n *      v6.657～v6.710 另外要求「沒有待上傳／待刪除」；但 rev 相同時本機＝上次合併結果＋本機修改，\n *      整批合併的結果也一樣（本機較新的保留、待刪除的不顯示）⇒ 不必為此重讀（審查 P2：「改牌 → 去對戰測試 →\n *      再回來改」期間，以前每開一場都整批重讀，直到回牌組頁按存檔）。\n *   ② 本機**完全沒有**歸屬紀錄、而 rev 紀錄屬於這位會員 ⇒ 也可以：v6.657（2026-11-17）之前登入的裝置，\n *      以及之後只在對戰頁（錦標賽登入表單）登入過的裝置；對戰頁從不寫歸屬紀錄，只有牌組頁會寫。\n *      跳過時顯示的牌組，與 v6.710 每次整批合併後的顯示結果相同（例外：只有本機有的空白預設牌組，呼叫端濾掉）。\n *      ⚠ v6.657 只用條件 ① ⇒ 這類會員每次開對戰都整批重讀\n *        （Firestore 每日讀取在 11/17～11/18 從約 2 萬跳到 4.5～5.9 萬，之後一直維持 3～5 萬）。\n *   ⚠ 有紀錄但屬於匿名（登出過）的裝置**不放行**：登出隔離不清 rev 紀錄，本機牌組可能只剩匿名牌組。\n *   rev 是否真的相同由 checkCloudDecksRev 另外判斷（本機 rev 紀錄必須屬於這位會員且等於雲端）。\n */\nexport function canGameDeckFastHit(p: {\n  uid: string;\n  ownership: LocalDeckOwnership;\n  hasOwnershipRecord: boolean;\n  legacyCloudRevUid: string | null;\n  isCrossAccount: boolean;\n  localCount: number;\n}): boolean {\n  if (!p.uid || p.isCrossAccount || !(p.localCount > 0)) return false;\n  const o = p.ownership;\n  if (o.kind === 'member' && o.memberUid === p.uid) return true;\n  return !p.hasOwnershipRecord && p.legacyCloudRevUid === p.uid;\n}\n// <<< v6711-game-fast-hit\n\nexport function isCrossAccountOwnership(\n",
   "\nexport function isCrossAccountOwnership(\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.711';\n",
   " */\nexport const VERSION = '6.710';\n"
  ]
 ],
 "src/routes/deck-posts/+page.svelte": [
  [
   "  import { newDeck, upsertDeck, loadDecks } from '$lib/decks/storage';\n  import { syncDeckToCloud, readLocalDecksRevUid, bumpCloudDecksRev, markDecksRevBumpPending } from '$lib/decks/cloud';   // ⭐v6.711 匯入後更新 rev\n  import {\n",
   "  import { newDeck, upsertDeck, loadDecks } from '$lib/decks/storage';\n  import { syncDeckToCloud, readLocalDecksRevUid } from '$lib/decks/cloud';\n  import {\n"
  ],
  [
   "        void syncDeckToCloud(u.uid, d)\n          .then(() => {\n            markMemberCloudPushSucceeded(u.uid, [d.id], [d]);\n            // ⭐v6.711（審查 P2-1）：寫了雲端牌組就要更新 rev，否則其他裝置比對 rev 相同、看不到這副匯入的牌\n            //   匯入途中換了帳號／登出 ⇒ 不在這裡替舊帳號 bump（會清掉新帳號的本機 rev），改記「舊帳號欠一次」，它下次同步前補\n            if (auth.currentUser?.uid !== u.uid) { markDecksRevBumpPending(u.uid); return; }\n            return bumpCloudDecksRev(u.uid);\n          })\n          .catch(() => { /* 離線時靜默，已記於 pendingUpsertIds 待同步 */ });\n",
   "        void syncDeckToCloud(u.uid, d)\n          .then(() => { markMemberCloudPushSucceeded(u.uid, [d.id], [d]); })\n          .catch(() => { /* 離線時靜默，已記於 pendingUpsertIds 待同步 */ });\n"
  ]
 ],
 "src/routes/decks/+page.svelte": [
  [
   "  import { syncDeckToCloud, removeDeckFromCloud, loadDecksFromCloud,\n    checkCloudDecksRev, revBeforeFullPull, retryPendingDecksRevBump, recordCloudDecksRev, bumpCloudDecksRev, readLocalDecksRevUid, clearLocalDecksRev } from '$lib/decks/cloud';  // v6.273 讀取減量；⭐v6.711 rev 與牌組快照一致\n  import {\n",
   "  import { syncDeckToCloud, removeDeckFromCloud, loadDecksFromCloud,\n    cloudDecksUnchanged, recordCloudDecksRev, bumpCloudDecksRev, readLocalDecksRevUid, clearLocalDecksRev } from '$lib/decks/cloud';  // v6.273 讀取減量\n  import {\n"
  ],
  [
   "\n        await retryPendingDecksRevBump(uid);   // ⭐v6.711 上次欠的 rev 先補（平常 0 讀 0 寫）\n        if (!authCurrent()) return;\n        let knownCloudRev: string | null | undefined = undefined;\n        if (canCheckUnchanged) {\n",
   "\n        if (canCheckUnchanged) {\n"
  ],
  [
   "        if (canCheckUnchanged) {\n          const chk = await checkCloudDecksRev(uid, local.length);\n          knownCloudRev = chk.cloudRev;\n          if (!authCurrent()) return;\n",
   "        if (canCheckUnchanged) {\n          const unchanged = await cloudDecksUnchanged(uid, local.length);\n          if (!authCurrent()) return;\n"
  ],
  [
   "          if (!authCurrent()) return;\n          if (chk.unchanged) {\n            decks = sortDecks(loadDecks());\n",
   "          if (!authCurrent()) return;\n          if (unchanged) {\n            decks = sortDecks(loadDecks());\n"
  ],
  [
   "\n        const revBefore = await withTimeout(revBeforeFullPull(uid, knownCloudRev)).catch(() => undefined);   // ⭐v6.711 整批讀取「之前」的 rev（逾時／失敗 ⇒ 記錄時再讀）\n        if (!authCurrent()) return;\n        const cloud = await withTimeout(loadDecksFromCloud(uid));\n",
   "\n        const cloud = await withTimeout(loadDecksFromCloud(uid));\n"
  ],
  [
   "        } else if (cloud.length > 0 && failedUploadIds.length === 0 && failedDeleteIds.length === 0) {\n          await recordCloudDecksRev(uid, { revBefore });\n        }\n",
   "        } else if (cloud.length > 0 && failedUploadIds.length === 0 && failedDeleteIds.length === 0) {\n          await recordCloudDecksRev(uid);\n        }\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  // v4.925：雲端 sync — 同帳號切換時 game 頁需重載牌組\n  import { loadDecksFromCloud, checkCloudDecksRev, revBeforeFullPull, retryPendingDecksRevBump, recordCloudDecksRev, readLocalDecksRevUid } from '$lib/decks/cloud';  // v6.273 讀取減量；⭐v6.711 rev 與牌組快照一致\n  import {\n",
   "  // v4.925：雲端 sync — 同帳號切換時 game 頁需重載牌組\n  import { loadDecksFromCloud, cloudDecksUnchanged, recordCloudDecksRev, readLocalDecksRevUid } from '$lib/decks/cloud';  // v6.273 讀取減量\n  import {\n"
  ],
  [
   "    filterDecksForAnonView,\n    canGameDeckFastHit,   // ⭐v6.711 對戰頁不重拉的前提（唯一判準）\n    isUntouchedStarterStub,\n  } from '$lib/decks/member-sync';\n",
   "    filterDecksForAnonView,\n  } from '$lib/decks/member-sync';\n"
  ],
  [
   "          //   （與 /decks 共用同一套 rev 記錄）；跨帳號或有待補傳時走完整比對。\n          // ⭐v6.711 前提改由中央 canGameDeckFastHit 判斷（補回 v6.657 之前就登入、沒有歸屬紀錄的裝置）\n          const canFastHit = canGameDeckFastHit({\n            uid: u.uid, ownership, hasOwnershipRecord: hasOwnerRec, legacyCloudRevUid: legacyRevUid,\n            isCrossAccount: isCross, localCount: local.length,\n          });\n          await retryPendingDecksRevBump(u.uid);   // ⭐v6.711 上次欠的 rev 先補（平常 0 讀 0 寫；最多等 3 秒，補了就清本機 rev ⇒ 下面整批重讀）\n          if (!authCurrent()) return;\n",
   "          //   （與 /decks 共用同一套 rev 記錄）；跨帳號或有待補傳時走完整比對。\n          const canFastHit = !isCross\n            && ownership.kind === 'member'\n            && ownership.memberUid === u.uid\n            && ownership.pendingUpsertIds.length === 0\n            && ownership.pendingDeleteIds.length === 0\n            && local.length > 0;\n          const unchanged = canFastHit ? await cloudDecksUnchanged(u.uid, local.length) : false;\n          if (!authCurrent()) return;\n"
  ],
  [
   "          if (!authCurrent()) return;\n          const chk = canFastHit ? await checkCloudDecksRev(u.uid, local.length) : { unchanged: false, cloudRev: undefined };\n          if (!authCurrent()) return;\n          if (chk.unchanged) {\n            // ⭐v6.711：等 meta 期間其他分頁可能改過牌組 ⇒ 重讀本機；只有本機有、沒動過的空白預設牌組不顯示（同整批合併）\n            //   ⚠ 沒有歸屬紀錄時，雲端也有的空白預設牌組同樣會被濾掉（整批合併會顯示雲端那份）；只差一副空牌組的外觀，接受。\n            const own = readDeckOwnership();\n            if (own.kind === 'member' && own.memberUid !== u.uid) { decks = []; return; }   // 同整批分支的保險（跨分頁換帳號）\n            decks = sortDecks(loadDecks().filter((d) => own.kind === 'member' || !isUntouchedStarterStub(d, own)));\n          } else {\n",
   "          if (!authCurrent()) return;\n          if (unchanged) {\n            decks = sortDecks(local);\n          } else {\n"
  ],
  [
   "          } else {\n            const revBefore = await revBeforeFullPull(u.uid, chk.cloudRev);   // ⭐v6.711 整批讀取「之前」的 rev\n            if (!authCurrent()) return;\n            const cloud = await loadDecksFromCloud(u.uid);\n",
   "          } else {\n            const cloud = await loadDecksFromCloud(u.uid);\n"
  ],
  [
   "            saveDecks(decks);\n            if (cloud.length > 0) void recordCloudDecksRev(u.uid, { revBefore });  // v6.273：全拉完成 → 記下 rev（⭐v6.711：讀取前的那一個）\n          }\n",
   "            saveDecks(decks);\n            if (cloud.length > 0) void recordCloudDecksRev(u.uid);  // v6.273：全拉完成 → 記下當下雲端 rev\n          }\n"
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
  let text = revertV6712IfPresent(path, normEol(String(source)));
  const pairs = V6711_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6711 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
