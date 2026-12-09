/**
 * Cloud sync helpers for the deck editor.
 *
 * Each user's decks live at:
 *   Firestore: users/{uid}/decks/{deckId}
 *
 * Requires Anonymous Auth to be enabled in the Firebase Console
 * (Authentication → Sign-in method → Anonymous → Enable).
 */

import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  getDocs,
  collection,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '$lib/firebase';
import { migrateDeck } from './cardIdMigration';
import type { Deck } from './types';

/** Push a single deck to Firestore (create or overwrite). */
export async function syncDeckToCloud(uid: string, deck: Deck): Promise<void> {
  const ref = doc(db, 'users', uid, 'decks', deck.id);
  // JSON round-trip strips `undefined` values which Firestore rejects
  const clean = JSON.parse(JSON.stringify(deck));
  await setDoc(ref, clean);
}

/** Remove a deck from Firestore. */
export async function removeDeckFromCloud(uid: string, deckId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'decks', deckId));
}

/** Fetch all decks for a user from Firestore. Returns [] if none. */
export async function loadDecksFromCloud(uid: string): Promise<Deck[]> {
  const snap = await getDocs(collection(db, 'users', uid, 'decks'));
  // v5.301: 自動 jp_id → tw_id migration (M5 等已從日版升級為台版)
  return snap.docs.map((d) => migrateDeck(d.data() as Deck));
}

// ── v6.273 Firestore 讀取減量：牌組雲端「版本代號」meta ─────────────────────
// 背景：每次進 /decks（含匿名）與進對戰頁（Google 帳號）都整批 getDocs 拉
//   users/{uid}/decks —— 每副牌 1 讀（30 副＝30 讀），是全站第二大宗讀取。
// 做法：users/{uid}/meta/decks 單一文件記 rev（每次雲端牌組寫入後 bump），
//   client 把「上次全拉時看到的 rev」記在 localStorage；進頁時先讀 1 次 meta，
//   rev 沒變（且本地牌組非空）→ 直接用 localStorage 牌組，省掉整批 getDocs。
// ⚠⚠ 安全原則（牌組絕不能消失/被舊資料覆蓋）：所有邊界一律 fail-open「整批全拉」——
//   無本地 rev（首次/換裝置/隱私模式）、本地牌組為空（快取損毀）、換帳號（uid 不符）、
//   meta 不存在、meta 讀取失敗 → 全部照舊 getDocs＋merge。
//   跳過分支只會沿用「上次 merge 後存進 localStorage 的牌組」，不寫任何雲端資料。
//   meta 放獨立子集合 users/{uid}/meta/（不是 decks/ 底下），舊版 client 的 getDocs
//   永遠看不到它，不會把 meta 誤當一副牌。

const DECKS_REV_LS_KEY = 'ptcg_decks_cloud_rev_v1';
// >>> v6711-rev-consistency
// ⭐v6.711（審查 P2-3）：bump 失敗時記下「這位會員欠一次 bump」，下次同步前重試。
//   沒有它的話：牌組已寫進雲端、meta 的 rev 卻沒變 ⇒ 其他裝置比對 rev 相同，一直看不到這次修改。
//   旗標是一組 uid（複審 P3-4：同一台裝置兩個帳號各欠一次，不可互相蓋掉）。
const DECKS_REV_BUMP_PENDING_LS_KEY = 'ptcg_decks_rev_bump_pending_v1';
/** 補 bump 最多等這麼久（複審 P2-A：Web SDK 離線時 setDoc 不會失敗、會一直等到連線，不可以擋住頁面）。 */
export const RETRY_BUMP_TIMEOUT_MS = 3000;
function readBumpPendingSet(): string[] {
  try {
    const raw = localStorage.getItem(DECKS_REV_BUMP_PENDING_LS_KEY);
    if (!raw) return [];
    if (raw.startsWith('[')) { const a = JSON.parse(raw); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x) : []; }
    return [raw];   // 舊格式（單一 uid）
  } catch { return []; }
}
function setBumpPending(uid: string, pending: boolean): void {
  try {
    const set = new Set(readBumpPendingSet());
    if (pending) set.add(uid); else set.delete(uid);
    if (set.size) localStorage.setItem(DECKS_REV_BUMP_PENDING_LS_KEY, JSON.stringify([...set].slice(-10)));
    else localStorage.removeItem(DECKS_REV_BUMP_PENDING_LS_KEY);
  } catch { /* ignore */ }
}
function isBumpPending(uid: string): boolean { return readBumpPendingSet().includes(uid); }
/** 記下「這位會員欠一次 bump」（雲端牌組已寫入，但這次沒能 bump；例：牌組公佈欄匯入途中換了帳號）。 */
export function markDecksRevBumpPending(uid: string): void { if (uid) setBumpPending(uid, true); }
/**
 * 這位會員有沒有欠一次 bump；有就補（成功才清旗標）。平常 0 讀 0 寫。
 *   ⚠ 補 bump 只更新雲端 meta，**不把新 rev 記到本機**，而且清掉本機 rev（複審 P1-A）：
 *     欠 bump 期間另一台裝置可能改過牌組；把新 rev 記到本機等於宣稱本機是最新，會跳過該做的整批重讀。
 *     清掉 ⇒ 接下來一定整批重讀，讀取前取得的 rev 就是剛補的那一個，與快照一致。
 *   ⚠ 最多等 RETRY_BUMP_TIMEOUT_MS；逾時就當作還欠著、繼續往下（離線時不會卡住頁面）。
 */
export async function retryPendingDecksRevBump(uid: string): Promise<void> {
  if (!uid || !isBumpPending(uid)) return;
  let timer: ReturnType<typeof setTimeout> | null = null;
  await Promise.race([
    bumpCloudDecksRev(uid, { markLocal: false }),
    new Promise<void>((r) => { timer = setTimeout(r, RETRY_BUMP_TIMEOUT_MS); }),
  ]);
  if (timer) clearTimeout(timer);
}
// <<< v6711-rev-consistency

function readLocalDecksRev(uid: string): string | null {
  try {
    const raw = localStorage.getItem(DECKS_REV_LS_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { uid?: unknown; rev?: unknown };
    if (o?.uid !== uid) return null;             // 換帳號 → 視同無記錄（必全拉）
    return typeof o.rev === 'string' && o.rev ? o.rev : null;
  } catch {
    return null;                                  // 隱私模式/損毀 → 無記錄（必全拉）
  }
}

function writeLocalDecksRev(uid: string, rev: string): void {
  try { localStorage.setItem(DECKS_REV_LS_KEY, JSON.stringify({ uid, rev })); } catch { /* 寫不進去無妨：下次全拉 */ }
}

/** 讀取本地 rev 記錄所屬的會員 uid（用於跨帳號切換與舊版升級歸屬判斷）。 */
export function readLocalDecksRevUid(): string | null {
  try {
    const raw = localStorage.getItem(DECKS_REV_LS_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as { uid?: unknown };
    return typeof o?.uid === 'string' && o.uid ? o.uid : null;
  } catch {
    return null;
  }
}

/** 清掉本地 rev 記錄（之後進頁必定全拉）。 */
export function clearLocalDecksRev(): void {
  try { localStorage.removeItem(DECKS_REV_LS_KEY); } catch { /* ignore */ }
}

/**
 * 讀雲端 meta 的 rev；文件不存在/欄位缺 → null；**讀取失敗 → undefined**（⭐v6.711 複審 P3-1：
 * 失敗不可以當成「meta 不存在」，否則記錄時會直接 bump 一次、讓其他裝置各多重讀一次）。呼叫端一律當「要全拉」。
 */
export async function readCloudDecksRev(uid: string): Promise<string | null | undefined> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'meta', 'decks'));
    if (!snap.exists()) return null;
    const r = (snap.data() as { rev?: unknown })?.rev;
    return typeof r === 'string' && r ? r : null;
  } catch {
    return undefined;
  }
}

/**
 * 進頁時判斷「雲端牌組自上次全拉後有沒有變」。
 * 回傳 true（花 1 次讀取）才可跳過整批 getDocs；任何不確定一律回 false（照舊全拉）。
 */
export async function cloudDecksUnchanged(uid: string, localDeckCount: number): Promise<boolean> {
  return (await checkCloudDecksRev(uid, localDeckCount)).unchanged;
}

/**
 * ⭐v6.711 同 cloudDecksUnchanged，但把讀到的雲端 rev 一起回傳（undefined＝這次沒讀 meta）。
 *   整批讀取「之前」讀到的 rev 才能拿來記錄（審查 P2-2）：先整批讀、再讀 meta 的話，中間另一台裝置
 *   改了牌組 ⇒ 本機記下新 rev、手上卻是舊牌組，之後比對永遠相同、永遠不重讀。
 *   記錄「讀取前」的 rev：期間若有人改過，下次比對不同 ⇒ 自然重讀（安全方向），而且整批讀取少 1 次 meta 讀取。
 */
export async function checkCloudDecksRev(uid: string, localDeckCount: number): Promise<{ unchanged: boolean; cloudRev: string | null | undefined }> {
  if (!(localDeckCount > 0)) return { unchanged: false, cloudRev: undefined };   // 本地空/異常 → 必全拉（0 讀）
  const localRev = readLocalDecksRev(uid);
  if (!localRev) return { unchanged: false, cloudRev: undefined };                // 首次/換裝置/換帳號/隱私模式 → 必全拉（0 讀）
  const cloudRev = await readCloudDecksRev(uid);   // 1 讀
  return { unchanged: typeof cloudRev === 'string' && cloudRev === localRev, cloudRev };
}

/** ⭐v6.711 整批讀取之前取得雲端 rev（剛才已讀過就沿用，不再讀）。讀取失敗 → undefined（記錄時再讀一次）。 */
export async function revBeforeFullPull(uid: string, known: string | null | undefined): Promise<string | null | undefined> {
  return known !== undefined ? known : readCloudDecksRev(uid);
}

/** 每次雲端牌組寫入（存檔/刪除/順序補寫/首次上傳）後呼叫：bump meta 並同步本地記錄。 */
export async function bumpCloudDecksRev(uid: string, opt: { markLocal?: boolean } = {}): Promise<void> {
  const rev = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  try {
    await setDoc(doc(db, 'users', uid, 'meta', 'decks'), { rev, updatedAt: serverTimestamp() }, { merge: true });
    if (opt.markLocal === false) clearLocalDecksRev();   // ⭐v6.711 補 bump：本機不是最新 ⇒ 下次整批重讀
    else writeLocalDecksRev(uid, rev);
    setBumpPending(uid, false);
  } catch {
    // meta 沒寫成 → 本地記錄作廢，下次全拉。
    //   ⚠ 補 bump（markLocal:false）失敗時不清（複審 P3-2）：雲端 meta 沒變，上次整批讀取記下的本機 rev 仍然一致；
    //     清掉的話，寫入一直被拒（例：寫入額度用完）時每次進頁都會整批重讀。
    if (opt.markLocal !== false) clearLocalDecksRev();
    setBumpPending(uid, true);                     // ⭐v6.711：欠一次 bump，下次同步前補
  }
}

/**
 * 整批全拉（getDocs）完成後呼叫：把「當下的雲端 rev」記到本地。
 * meta 還不存在（老帳號一次性遷移）→ 建立它（1 寫），之後每次進頁只要 1 讀。
 * ⚠ 只在「雲端確實有牌組」時呼叫（雲端空集合不建 meta，純過路匿名訪客零額外讀寫）。
 */
export async function recordCloudDecksRev(uid: string, opt?: { revBefore: string | null | undefined }): Promise<void> {
  try {
    // ⭐v6.711：呼叫端給了「整批讀取之前」的 rev 就用它（不再讀，也不會記到比牌組還新的 rev）。
    //   給了但那次讀取失敗（undefined）⇒ 直接不記（複審 P3-1：整批讀完才讀 meta 又會回到記到比牌組新的 rev 的競態）。
    //   沒給（舊呼叫方式）才在這裡讀 1 次。
    const rev = opt ? opt.revBefore : await readCloudDecksRev(uid);
    if (rev) writeLocalDecksRev(uid, rev);
    else if (rev === null) await bumpCloudDecksRev(uid);   // 一次性遷移：meta 確實不存在才建（1 寫）
    else clearLocalDecksRev();                     // 讀取失敗：不記也不 bump，下次整批重讀
  } catch {
    clearLocalDecksRev();
  }
}
