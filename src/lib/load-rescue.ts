/**
 * ⭐v6.775 頁面程式載入失敗的自救（玩家 2026-12-28／29 回報：手機上除了首頁和卡牌，每一頁都是「500 Internal Error」）。
 *   主機沒有回錯誤，是手機裡存的程式檔壞了或抓失敗。瀏覽器會把 /_app/immutable/ 的回應記很久，「強制更新」只清得掉 Service Worker 的快取，
 *   清不掉瀏覽器自己的那一份 ⇒ 這裡用 cache:'reload' 逐檔重抓，把壞掉的那一份蓋掉。
 *   ・只在真的載入失敗時才跑；同一個分頁 10 分鐘內只自動跑一次，不會一直重新整理，也不會在主機出狀況時狂抓。
 *   ・畫面上附一行短代碼 ⇒ 玩家截圖就看得出是哪一個檔、什麼錯。不送任何資料回主機。
 */
import { isChunkLoadError } from '$lib/sw-policy';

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

/** 這個檔案內容裡引用到的其他程式檔（純函式；相對路徑換成絕對網址）。 */
export function referencedAssets(text: string, url: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/["'(]((?:\.{1,2}\/|\/)?[\w./-]*?[\w-]+\.[\w-]{6,}\.(?:js|css)|\.{1,2}\/(?:chunks|nodes|entry|assets)?\/?[\w-]+\.(?:js|css))["')]/g)) {
    try { const u = new URL(m[1], url); if (u.origin === new URL(url).origin && u.pathname.includes('/_app/immutable/')) out.add(u.origin + u.pathname); } catch { /* 不是網址 */ }
  }
  return [...out];
}

/** 一次修復最多重抓幾個檔（現在整站約 125 個；從壞掉的那一檔開始找，通常只會用到幾十個）。 */
export const REPAIR_MAX = 160;
let repairing = false;
/** 正在修 ⇒ 版面那邊的「自動重新整理」先不要動（會打斷）。 */
export function repairBusy(): boolean { return repairing; }

interface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]> }
async function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }

/**
 * ⭐v6.776 逐檔修（sol 複審 P2-5）：從壞掉的那一檔開始，連同它引用到的檔案，一個一個繞過快取重抓；抓到好的才蓋掉存著的那一份。
 *   ・任何一檔抓不到 ⇒ 馬上停手、回 'failed'：存著的東西一個都沒少，主機出狀況時全站玩家也只會各多問兩三次，不會一起重抓整站。
 *   ・壞掉的那一檔在主機上已經沒有了，而且最新的首頁也不再用它 ⇒ 'newer'（網站更新過，要整個換成新版）。
 *   ・全部抓到 ⇒ 'fixed'，重新整理就好，不必清快取。
 *   網址帶 _r 的請求 Service Worker 不經手（見 service-worker.ts），所以拿到的一定是主機上的。
 */
export async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {
  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores } = d;
  if (repairing) return 'failed';
  repairing = true;
  try {
    const end = now() + total, seen = new Set<string>(), kept = await stores().catch(() => [] as Cache[]);
    /** 抓一份；時間到就中斷那個請求。回 null＝抓不到、404＝主機上沒有。 */
    const get = async (u: string, html = false): Promise<string | 404 | null> => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));
      try {
        const r = await f(u, { cache: 'reload', signal: c.signal });
        if (r.status === 404) return 404;
        if (!r.ok || (!html && !/javascript|css/.test(r.headers.get('content-type') ?? ''))) return null;
        return await r.text();
      } catch { return null; } finally { clearTimeout(t); }
    };
    /** 重抓一個程式檔。壞檔可能同時存在兩個地方：Service Worker 的、瀏覽器自己的（認原網址）⇒ 兩邊都要換掉，只換一邊重新整理後還是壞的（審查實測）。
     *  Service Worker 有存 ⇒ 先繞過它抓到好的，才拿掉它那一份、用原網址再抓一次（瀏覽器自己的才會更新），最後放回去；第二次抓不到就放第一次的，不會少一份。 */
    const grab = async (u: string): Promise<string | 404 | null> => {
      const own: Cache[] = [];
      for (const c of kept) if (await c.match(u).catch(() => undefined)) own.push(c);
      let t = await get(own.length ? u + '?_r=1' : u);
      if (typeof t === 'string' && own.length) {
        for (const c of own) await c.delete(u).catch(() => false);
        const again = await get(u);
        if (typeof again === 'string') t = again;
      }
      if (typeof t === 'string') for (const c of own) await c.put(u, new Response(t, { headers: { 'content-type': u.endsWith('.css') ? 'text/css' : 'text/javascript' } })).catch(() => { /* 空間不足：存著的還是舊的那份 */ });
      return t;
    };
    const home = await get(page + '?_r=' + now(), true);   // 不重複的參數：不然會拿到存著的舊首頁，誤以為主機正常
    if (typeof home !== 'string') return 'failed';
    // HTML 裡的寫法是 "./_app/immutable/…" 或 href="/_app/…"
    const list = [...new Set([...home.matchAll(/[\w./-]*_app\/immutable\/[\w./-]+\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];
    if (!list.some((u) => u.includes('/entry/'))) return 'failed';   // 不是我們的首頁（例：免費 Wi-Fi 的登入頁）
    const name = /^L ((?:nodes|chunks|entry|assets)\/[\w.-]+)$/.exec(code)?.[1];
    let wave = list;
    if (name) {
      const u = new URL('_app/immutable/' + name, page).href, t = await grab(u);
      seen.add(u);
      if (t === null) return 'failed';
      if (t === 404) {
        const refs = new Set<string>();
        for (const e of list.filter((x) => x.includes('/entry/') && x.endsWith('.js'))) { const b = await get(e + '?_r=1'); if (typeof b !== 'string') return 'failed'; refs.add(e); referencedAssets(b, e).forEach((x) => refs.add(x)); }
        return refs.has(u) ? 'failed' : 'newer';   // 新首頁還在用它卻抓不到 ⇒ 主機缺檔，換新版也沒用
      }
      wave = referencedAssets(t, u);
    }
    while (wave.length) {
      const next = new Set<string>();
      for (let i = 0; i < wave.length;) {
        if (now() >= end) return 'failed';
        const room = REPAIR_MAX - seen.size;
        if (room <= 0) return 'fixed';   // 到上限了：抓過的都是好的
        const part: string[] = [];
        while (i < wave.length && part.length < Math.min(6, room)) { const u = wave[i++]; if (!seen.has(u)) { seen.add(u); part.push(u); } }
        const got = await Promise.all(part.map(grab));
        if (got.some((t) => typeof t !== 'string')) return 'failed';
        got.forEach((t, k) => { if (part[k].endsWith('.js')) referencedAssets(t as string, part[k]).forEach((x) => next.add(x)); });
      }
      wave = [...next].filter((u) => !seen.has(u));
    }
    return 'fixed';
  } finally { repairing = false; }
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
/** 修完（成敗都算）才記：太早記，被重新整理打斷就等於沒救過。記不下來 ⇒ 回 false，不自動重新整理。 */
export function markRescued(now = Date.now()): boolean {
  try { sessionStorage.setItem(KEY, String(now)); return sessionStorage.getItem(KEY) === String(now); } catch { return false; }
}
