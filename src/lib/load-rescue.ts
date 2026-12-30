/**
 * ⭐v6.775 頁面程式載入失敗的自救（玩家 2026-12-28／29 回報：手機上除了首頁和卡牌，每一頁都是「500 Internal Error」）。
 *   主機沒有回錯誤，是手機裡存的程式檔壞了或抓失敗。瀏覽器會把 /_app/immutable/ 的回應記很久，「強制更新」只清得掉 Service Worker 的快取，
 *   清不掉瀏覽器自己的那一份 ⇒ 這裡用建置時的指紋找出壞掉的檔，用 cache:'reload' 只重抓那幾檔。
 *   ・只在真的載入失敗時才跑；同一個分頁 10 分鐘內只自動跑一次，不會一直重新整理，也不會在主機出狀況時狂抓。
 *   ・畫面上附一行短代碼 ⇒ 玩家截圖就看得出是哪一個檔、什麼錯。不送任何資料回主機。
 */
import { isChunkLoadError } from '$lib/sw-policy';
import { VERSION } from '$lib/version';

const KEY = 'ptcg_load_rescue_at';
const GAP_MS = 600_000;
let last = '';

/** 錯誤 ⇒ 一行代碼（純函式）：L＝檔案抓不到（附檔名）；E＝程式執行出錯（附錯誤訊息開頭）。 */
export function loadErrorCode(err: unknown): string {
  const e = err as { name?: unknown; message?: unknown } | null | undefined;
  const msg = String(e?.message ?? err ?? '').replace(/\s+/g, ' ').trim();
  if (isChunkLoadError(msg)) return 'L ' + (/immutable\/([\w./-]+\.(?:js|css))/.exec(msg)?.[1] ?? '?');
  return 'E ' + (String(e?.name ?? 'Error') + ': ' + msg).slice(0, 120);
}
export function noteLoadError(err: unknown): void { last = loadErrorCode(err); }
export function lastLoadError(): string { return last; }

/** 一次修復最多送幾個請求（整站約 80 個檔；瀏覽器存著的好檔不會真的連出去，壞掉的才重抓）。超過就停手，算沒修好。 */
export const REPAIR_MAX = 120;
let repairing = false;
/** 正在修 ⇒ 版面那邊的「自動重新整理」先不要動（會打斷）。 */
export function repairBusy(): boolean { return repairing; }

/** 建置時產生的檔案指紋（scripts/asset-hash.mjs）：v＝版本；files[檔名]＝[SHA-256 前 16 碼, 它靜態引用的檔名]。 */
export interface AssetHashes { v: string; files: Record<string, [string, string[]]> }
interface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]>; loaded?: () => string[]; version?: string }
async function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }
/** 這一頁已經要過的程式檔。 */
function pageAssets(): string[] { return typeof performance === 'undefined' ? [] : performance.getEntriesByType('resource').map((r) => r.name); }
async function hashOf(b: ArrayBuffer): Promise<string> { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

/**
 * ⭐v6.777 逐檔修（sol 第二次複審 P2-3、P2-4）：用建置時的指紋判斷哪一檔壞掉，只重抓壞掉的那幾檔。
 *   ・先看壞掉那一檔、它會用到的檔案、這一頁要過的檔案；錯誤訊息沒說是哪一檔（Safari、內容截斷）而且前面都沒找到壞的 ⇒ 整份清單看一遍。
 *     存著的那一份指紋對 ⇒ 不送請求。
 *   ・抓回來的也要核對指紋（只下載一半、空白、被換成別的網頁都不算數）；對了才蓋掉存著的那一份，蓋不進去就算失敗，原本的不會少。
 *   ・主機上的版本跟這一頁不同 ⇒ 'newer'（網站更新過，整個換成新版）。只有這一種情況會清快取。
 *   ・其他任何一檔弄不好 ⇒ 'failed'，什麼都不動。主機出狀況時每個玩家也只多問一兩次。
 *   cache:'reload' 的程式檔請求 Service Worker 不經手（見 service-worker.ts）⇒ 拿到的是主機上的，瀏覽器自己存的那一份也會一起換掉。
 */
export async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {
  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores, loaded = pageAssets, version = VERSION } = d;
  if (repairing) return 'failed';
  repairing = true;
  try {
    const end = now() + total;
    let sent = 0;
    /** 抓一份；時間到就中斷那個請求，連讀內容的時間也算。 */
    const get = async (u: string, cache: RequestCache): Promise<ArrayBuffer | null> => {
      if (++sent > REPAIR_MAX || now() >= end) return null;
      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));
      try { const r = await f(u, { cache, signal: c.signal }); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } finally { clearTimeout(t); }
    };
    const raw = await get(new URL('asset-hash.json?_r=' + now(), page).href, 'no-store');
    if (!raw) return 'failed';
    const man = JSON.parse(new TextDecoder().decode(raw)) as AssetHashes;   // 不是我們的檔案（例：免費 Wi-Fi 的登入頁）⇒ 解析失敗 ⇒ failed
    if (typeof man?.v !== 'string' || !man.files || typeof man.files !== 'object') return 'failed';
    if (man.v !== version) return 'newer';
    const root = new URL('_app/immutable/', page).href, want = new Set<string>();
    const add = (n: string, deep: boolean) => { const e = man.files[n]; if (!e || want.has(n)) return; want.add(n); if (deep) e[1].forEach((x) => add(x, true)); };
    const bad = /^L ([\w./-]+)$/.exec(code)?.[1];
    if (bad) { if (!man.files[bad]) return 'failed'; add(bad, true); }
    for (const u of loaded()) if (u.startsWith(root)) add(u.slice(root.length).split('?')[0], false);
    const kept = await stores().catch(() => [] as Cache[]);
    let mended = 0;
    const fix = async (n: string): Promise<boolean> => {
      const u = root + n, good = async (b: ArrayBuffer | null) => !!b && (await hashOf(b)) === man.files[n][0];
      const own: Cache[] = [];
      let ok = true;
      for (const c of kept) { const r = await c.match(u); if (r) { own.push(c); if (!(await good(await r.arrayBuffer()))) ok = false; } }
      // 指名壞掉的那一檔一定重抓一次：Service Worker 那份是好的，也可能是瀏覽器自己那份壞了
      if (n !== bad && own.length && ok) return true;                       // 存著的是好的
      if (n !== bad && !own.length && await good(await get(u, 'default'))) return true;   // 沒存：瀏覽器自己的那一份是好的（沒有就順便抓好）
      let b = await get(u, 'reload');
      if (!(await good(b)) && own.length) b = await get(u + '?_r=1', 'reload');   // 還在用舊的 Service Worker ⇒ 換個網址才繞得過
      if (!b || !(await good(b))) return false;
      for (const c of own) await c.put(u, new Response(b, { headers: { 'content-type': n.endsWith('.css') ? 'text/css' : 'text/javascript' } }));   // 寫不進去會丟例外 ⇒ failed
      mended++;
      return true;
    };
    const run = async (names: string[]): Promise<boolean> => {
      for (let i = 0; i < names.length; i += 6) if ((await Promise.all(names.slice(i, i + 6).map(fix))).some((x) => !x)) return false;
      return true;
    };
    if (!(await run([...want]))) return 'failed';
    if (!bad && !mended && !(await run(Object.keys(man.files).filter((n) => !want.has(n))))) return 'failed';
    return 'fixed';
  } catch { return 'failed'; } finally { repairing = false; }
}

/** 版面原本那一次「抓不到程式檔就重新整理」可以做嗎：15 秒內不重複；正在修、剛修過、或瀏覽器記不住時間 ⇒ 不做（否則會一直重新整理）。 */
export function mayChunkReload(now = Date.now()): boolean {
  if (repairing) return false;
  try {
    if (now - Number(sessionStorage.getItem(KEY) || 0) < GAP_MS || now - Number(sessionStorage.getItem('ptcg_chunk_reload_ts') || 0) < 15000) return false;
    sessionStorage.setItem('ptcg_chunk_reload_ts', String(now));
    return sessionStorage.getItem('ptcg_chunk_reload_ts') === String(now);
  } catch { return false; }
}

/** 可以自動救一次嗎（同一個分頁 10 分鐘一次；離線、存不了紀錄 ⇒ 不自動）。 */
export function mayAutoRescue(now = Date.now()): boolean {
  try {
    // L＝檔案抓不到；SyntaxError＝檔案抓到了但內容壞掉（只下載一半）
    if (!navigator.onLine || !/^(L |E SyntaxError)/.test(last)) return false;
    return now - Number(sessionStorage.getItem(KEY) || 0) >= GAP_MS;
  } catch { return false; }
}
/** 開始修之前就記：修到一半被關掉、被打斷也算用掉這一次，不會一直重來。記不下來 ⇒ 回 false，不自動修。 */
export function markRescued(now = Date.now()): boolean {
  try { sessionStorage.setItem(KEY, String(now)); return sessionStorage.getItem(KEY) === String(now); } catch { return false; }
}
