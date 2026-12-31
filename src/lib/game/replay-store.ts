// ⭐v6.560 復盤資料的瀏覽器儲存（IndexedDB）＋檔案匯出入（gzip）。
//
// ⚠ 為什麼不是玩家建議的 cookie：cookie 一個上限 4KB，而且每一次連線都會被送到伺服器；
//   一場復盤壓縮後約 30～60KB ⇒ 用瀏覽器自己的資料庫（IndexedDB），效果一樣是「不用另外存檔」。
// ⭐ 站長裁定保留最近 10 場（MAX_SAVED_REPLAYS）。
// ⭐ 進行中的對局另存一份（IN_PROGRESS_ID），中途重新整理頁面時可以接著記，不會只剩後半場。
//
// 所有函式都不會 throw：瀏覽器不支援／私密模式寫不進去 ⇒ 回 null／false，呼叫端照常運作。

import { validateReplayData, type ReplayData, type ReplayMeta, type ReplayStep } from './replay-record';
import { replayFileName, isLocalReplayKind } from './replay-label';   // ⭐v6.600 下載檔名與「本機對戰不留紀錄」的唯一判準

export const MAX_SAVED_REPLAYS = 10;
const DB_NAME = 'ptcg-tw-sim-replays';
const STORE = 'replays';
const IN_PROGRESS_ID = '__in_progress__';

export interface SavedReplayInfo { id: string; meta: ReplayMeta; bytes: number }

// ── gzip（瀏覽器內建 CompressionStream；沒有就存原文）──────────────────────────
export async function gzipText(text: string): Promise<Uint8Array> {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream === 'undefined') return raw;
  try {
    const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch { return raw; }
}
/**
 * ⭐v6.681 匯入復盤檔的大小上限（sol 6.2 審查 P3：原本整檔讀入、完整解壓，沒有上限）。
 *   實測（AI 對打 8 局、122～207 步）：每步約 15KB JSON、壓縮後整局 37～64KB。
 *   上限步數 4000（MAX_REPLAY_STEPS）× 每步 30KB（實測的兩倍）＝ 120MB ⇒ JSON（解壓後，或未壓縮的檔案）上限 120MB；gzip 壓縮檔上限 30MB。
 *   未壓縮的檔案（沒有 CompressionStream 的瀏覽器下載的、玩家自己解壓的 JSON）走 JSON 上限，合法長局不會被擋（審查 P3-4）。
 */
export const REPLAY_FILE_MAX_BYTES = 30 * 1024 * 1024;
export const REPLAY_JSON_MAX_BYTES = 120 * 1024 * 1024;
/** 是不是 gzip（前兩個位元組 1f 8b）。 */
export function isGzipBytes(head: Uint8Array): boolean { return head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b; }
/** ⭐v6.681 匯入檔案的大小上限（唯一判準；頁面讀檔前與 parseReplayBytes 共用）：gzip 用壓縮檔上限，原文用 JSON 上限。head＝檔案前兩個位元組。 */
export function replayImportByteLimit(head: Uint8Array): number { return isGzipBytes(head) ? REPLAY_FILE_MAX_BYTES : REPLAY_JSON_MAX_BYTES; }
/** gzip 或原文都能讀（看前兩個位元組 1f 8b）。maxOut：解壓後超過就中止（不會整份解完才發現）。 */
export async function gunzipText(bytes: Uint8Array, maxOut = Infinity): Promise<string> {
  if (isGzipBytes(bytes)) {
    if (typeof DecompressionStream === 'undefined') throw new Error('這個瀏覽器太舊，無法讀取壓縮的復盤檔');
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
    const reader = stream.getReader();
    // 逐塊解碼（stream:true 會把跨區塊的多位元組字元留到下一塊）⇒ 不必另外拼一份完整的位元組副本（審查 P3-4：手機記憶體）
    const dec = new TextDecoder();
    const parts: string[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxOut) { try { await reader.cancel(); } catch { /* ignore */ } throw new Error('檔案解壓後太大，不像是復盤檔'); }
      parts.push(dec.decode(value, { stream: true }));
    }
    parts.push(dec.decode());
    return parts.join('');
  }
  if (bytes.length > maxOut) throw new Error('檔案太大，不像是復盤檔');
  return new TextDecoder().decode(bytes);
}

/** 檔案（下載的復盤檔，或玩家自己解壓的 JSON）→ 復盤資料；不合格回 { error }。 */
export async function parseReplayBytes(bytes: Uint8Array): Promise<{ data: ReplayData } | { error: string }> {
  if (bytes.length > replayImportByteLimit(bytes)) return { error: '檔案太大，不像是復盤檔' };   // ⭐v6.681
  let text: string;
  try { text = await gunzipText(bytes, REPLAY_JSON_MAX_BYTES); } catch (e) { return { error: e instanceof Error ? e.message : '無法解壓縮' }; }
  let obj: unknown;
  try { obj = JSON.parse(text); } catch { return { error: '檔案不是有效的復盤檔（格式錯誤）' }; }
  const why = validateReplayData(obj);
  return why ? { error: why } : { data: obj as ReplayData };
}

// ── IndexedDB ────────────────────────────────────────────────────────────
// 舊版未記錄擁有者，保留原資料庫，避免將它指派給後來登入的帳號。
function openDb(owner: string): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (!owner || typeof indexedDB === 'undefined') return resolve(null);
      const req = indexedDB.open(DB_NAME + ':' + owner, 1);
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}
function tx<T>(db: IDBDatabase, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const t = db.transaction(STORE, mode);
      const s = t.objectStore(STORE);
      const r = fn(s);
      t.oncomplete = () => resolve(r ? (r.result as T) : null);
      t.onerror = () => resolve(null);
      t.onabort = () => resolve(null);
    } catch { resolve(null); }
  });
}
/** ⭐v6.681 寫入用：交易真的完成才回 true（中止、錯誤、儲存空間不足都回 false）。原本 tx 對寫入不分成功失敗都回 null。 */
function txWrite(db: IDBDatabase, fn: (s: IDBObjectStore) => void): Promise<boolean> {
  return new Promise((resolve) => {
    let t: IDBTransaction | null = null;
    try {
      t = db.transaction(STORE, 'readwrite');
      t.oncomplete = () => resolve(true);
      t.onerror = () => resolve(false);
      t.onabort = () => resolve(false);
      fn(t.objectStore(STORE));
    } catch {
      // 審查 P3-3：fn 中途丟錯（例如 put 的 DataCloneError）時，前面排好的刪除不可以自動送出 ⇒ 整筆中止
      try { t?.abort(); } catch { /* 已結束 */ }
      resolve(false);
    }
  });
}
interface Row { id: string; meta?: ReplayMeta; gz: Uint8Array; savedAt: number; gameId?: string }

/** ⭐v6.757 存檔與更正依序執行：同一局先後存兩次、或更正比存檔早到時，不會互相漏看。 */
let _tail: Promise<unknown> = Promise.resolve();
function inOrder<T>(fn: () => Promise<T>): Promise<T> { const p = _tail.then(fn, fn); _tail = p.catch(() => {}); return p; }

/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */
export function saveReplay(data: ReplayData, owner: string): Promise<string | null> { return inOrder(() => saveReplayNow(data, owner)); }
async function saveReplayNow(data: ReplayData, owner: string): Promise<string | null> {
  const db = await openDb(owner); if (!db) return null;
  try {
    const gz = await gzipText(JSON.stringify(data));
    // 審查 P3-2：讀舊紀錄失敗（null）不可以當成空清單——那樣不刪重複、不輪替，卻回報已存 ⇒ 直接算沒存到（空的 store 回 []，分得出來）
    const rows = await tx<Row[]>(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>);
    if (!rows) return null;
    const all = rows.filter((r) => r.id !== IN_PROGRESS_ID);
    const id = 'r_' + data.meta.savedAt + '_' + String(data.meta.gameId).slice(0, 12);
    const dupes = all.filter((r) => r.meta?.gameId === data.meta.gameId).map((r) => r.id);
    const locals = all.filter((r) => isLocalReplayKind(r.meta?.kind)).map((r) => r.id);   // ⭐v6.600 舊的本機紀錄順便清掉
    const keep = all.filter((r) => !dupes.includes(r.id) && !locals.includes(r.id)).sort((a, b) => b.savedAt - a.savedAt);
    const drop = keep.slice(MAX_SAVED_REPLAYS - 1).map((r) => r.id);
    const ok = await txWrite(db, (s) => {
      for (const x of [...dupes, ...locals, ...drop]) s.delete(x);
      s.put({ id, meta: data.meta, gz, savedAt: data.meta.savedAt } as Row);
      s.delete(IN_PROGRESS_ID);
    });
    return ok ? id : null;
  } catch { return null; } finally { db.close(); }
}

/** 最近的復盤（新→舊），只回摘要。 */
export async function listReplays(owner: string): Promise<SavedReplayInfo[]> {
  const db = await openDb(owner); if (!db) return [];
  try {
    // ⭐v6.600 站長：本機的對戰（本機雙人、vs AI）完全不需要復盤紀錄 ⇒ v6.563 以前留下的舊紀錄不列出（存新的一場時順便清掉）
    const all = ((await tx<Row[]>(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>)) ?? []).filter((r) => r.id !== IN_PROGRESS_ID && r.meta && !isLocalReplayKind(r.meta.kind));
    return all.sort((a, b) => b.savedAt - a.savedAt).slice(0, MAX_SAVED_REPLAYS).map((r) => ({ id: r.id, meta: r.meta as ReplayMeta, bytes: r.gz?.byteLength ?? 0 }));
  } finally { db.close(); }
}

/**
 * ⭐v6.757 用伺服器計分的勝敗更正這台裝置的回放標示（已存的舊回放也會修好）。只改摘要，不動盤面；資料沒變就不寫。
 *   讀和寫在同一筆交易裡，不會蓋掉同時在存的回放。回傳更正了幾份。
 */
export function correctReplayResults(truth: readonly ReplayTruth[], owner: string): Promise<number> { return inOrder(() => correctNow(truth, owner)); }
export interface ReplayTruth { gameId?: string | null; won: boolean | null; oppNick?: string }
/** 摘要改成這個勝敗；有改才回 true。 */
export function applyReplayResult(m: ReplayMeta, won: boolean): boolean {
  const result = won ? 'win' as const : 'loss' as const;
  if ((m.viewerSeat !== 0 && m.viewerSeat !== 1) || m.result === result) return false;
  m.result = result; m.winnerName = (won === (m.viewerSeat === 0) ? m.p1name : m.p2name) ?? null;
  return true;
}
async function correctNow(truth: readonly ReplayTruth[], owner: string): Promise<number> {
  const want = new Map<string, ReplayTruth>();
  for (const t of truth) if (t.gameId && typeof t.won === 'boolean') want.set(t.gameId, t);
  if (!want.size) return 0;
  const db = await openDb(owner); if (!db) return 0;
  let n = 0;
  try {
    const ok = await txWrite(db, (s) => {
      const req = s.getAll() as IDBRequest<Row[]>;
      req.onsuccess = () => {
        for (const r of req.result) {
          const t = r.meta ? want.get(String(r.meta.gameId).slice(0, 80)) : undefined;
          if (r.id === IN_PROGRESS_ID || !r.meta || !t) continue;
          const m = { ...r.meta };
          // 舊資料可能缺少座位標記，仍保留對手名稱的交叉檢查。
          const own = m.viewerSeat === 1 ? m.p2name : m.p1name, opp = m.viewerSeat === 1 ? m.p1name : m.p2name;
          if (t.oppNick && own === t.oppNick && opp !== t.oppNick) continue;
          if (!applyReplayResult(m, t.won === true)) continue;
          s.put({ ...r, meta: m });
          n++;
        }
      };
    });
    return ok ? n : 0;
  } catch { return 0; } finally { db.close(); }
}

export async function loadReplay(id: string, owner: string): Promise<ReplayData | null> {
  const db = await openDb(owner); if (!db) return null;
  try {
    const row = await tx<Row>(db, 'readonly', (s) => s.get(id) as IDBRequest<Row>);
    if (!row?.gz) return null;
    const r = await parseReplayBytes(new Uint8Array(row.gz));
    if (!('data' in r)) return null;
    if (row.meta?.result) { r.data.meta.result = row.meta.result; r.data.meta.winnerName = row.meta.winnerName; }   // ⭐v6.757 摘要更正過勝敗 ⇒ 下載的檔也一致
    return r.data;
  } catch { return null; } finally { db.close(); }
}

export async function deleteReplay(id: string, owner: string): Promise<boolean> {
  const db = await openDb(owner); if (!db) return false;
  try { await tx(db, 'readwrite', (s) => { s.delete(id); }); return true; } finally { db.close(); }
}

/** 進行中的對局：存目前為止的步驟（只留一份，換局就覆蓋）。 */
export function saveInProgress(gameId: string, steps: ReplayStep[], owner: string): Promise<void> {
  return inOrder(() => saveProgressNow(gameId, steps, owner));
}
async function saveProgressNow(gameId: string, steps: ReplayStep[], owner: string): Promise<void> {
  const db = await openDb(owner); if (!db) return;
  try {
    const gz = await gzipText(JSON.stringify(steps));
    await tx(db, 'readwrite', (s) => { s.put({ id: IN_PROGRESS_ID, gameId, gz, savedAt: Date.now() } as Row); });
  } catch { /* 寫不進去就算了 */ } finally { db.close(); }
}
/** 重新整理後接著記：只有同一局（gameId 相同）才拿得到。 */
export async function loadInProgress(gameId: string, owner: string): Promise<ReplayStep[] | null> {
  const db = await openDb(owner); if (!db) return null;
  try {
    const row = await tx<Row>(db, 'readonly', (s) => s.get(IN_PROGRESS_ID) as IDBRequest<Row>);
    if (!row?.gz || row.gameId !== gameId) return null;
    const arr = JSON.parse(await gunzipText(new Uint8Array(row.gz)));
    return Array.isArray(arr) ? (arr as ReplayStep[]) : null;
  } catch { return null; } finally { db.close(); }
}

/** 下載復盤檔（gzip 壓縮的 JSON）。 */
export async function downloadReplayFile(data: ReplayData): Promise<void> {
  const gz = await gzipText(JSON.stringify(data));
  const d = new Date(data.meta.savedAt);
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const url = URL.createObjectURL(new Blob([gz as BlobPart], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = replayFileName(data.meta, ymd);   // ⭐v6.600 勝敗＋雙方牌組（舊檔沒有這些資訊 ⇒ 維持舊格式）
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
