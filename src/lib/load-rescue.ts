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

/** 一發最多等 ms；時間到就放棄（網路卡住時不會一直鎖著按鈕）。 */
async function within<T>(p: Promise<T>, ms: number): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]); } finally { clearTimeout(t); }
}
/**
 * 從最新的首頁 HTML 開始，把用得到的程式檔全部繞過快取重抓一次。最多 120 個檔、約 20 秒。
 *   首頁都抓不到（沒網路、主機掛了）⇒ 丟錯，什麼都不清。
 *   clear：抓到首頁之後先清掉 Service Worker 的快取 —— 它對程式檔是「有存就直接給」，不清的話重抓拿到的還是同一份壞檔（審查實測）。
 */
export async function refetchAssets(page: string, f: typeof fetch = fetch, clear: () => Promise<unknown> = clearSwCaches, now: () => number = Date.now, each = 8000): Promise<number> {
  const end = now() + 20_000, seen = new Set<string>(), opt = { cache: 'reload' as const };
  let ok = 0;
  // 加一個不會重複的參數：Service Worker 存著首頁，不加的話主機掛了也會拿到舊的那一份，誤以為主機正常（審查實測）
  const home = new URL(page); home.searchParams.set('_r', String(Date.now()));
  const html = await within((async () => { const r0 = await f(home.href, opt); if (!r0.ok) throw new Error('HTTP ' + r0.status); return r0.text(); })(), each);
  await within(Promise.resolve(clear()), 2500).catch(() => { /* 清不掉也照樣重抓 */ });
  // HTML 裡的寫法是 "./_app/immutable/…" 或 href="/_app/…"
  let wave = [...new Set([...html.matchAll(/[\w./-]*_app\/immutable\/[\w./-]+\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];
  while (wave.length && seen.size < 120 && now() < end) {
    const next: string[] = [];
    for (let i = 0; i < wave.length && seen.size < 120 && now() < end; i += 6) {
      const part = wave.slice(i, i + 6).filter((u) => !seen.has(u));
      part.forEach((u) => seen.add(u));
      await Promise.all(part.map(async (u) => {
        try { const t = await within((async () => { const r = await f(u, opt); return r.ok ? r.text() : null; })(), each); if (t === null) return; ok++; if (u.endsWith('.js')) next.push(...referencedAssets(t, u)); } catch { /* 這一檔抓不到就算了 */ }
      }));
    }
    wave = [...new Set(next)].filter((u) => !seen.has(u));
  }
  return ok;
}

async function clearSwCaches(): Promise<void> { if (typeof caches !== 'undefined') await Promise.all((await caches.keys()).map((n) => caches.delete(n))); }

/** 可以自動救一次嗎（同一個分頁 10 分鐘一次；離線、存不了紀錄 ⇒ 不自動）。 */
export function mayAutoRescue(now = Date.now()): boolean {
  try {
    // L＝檔案抓不到；SyntaxError＝檔案抓到了但內容壞掉（只下載一半）
    if (!navigator.onLine || !/^(L |E SyntaxError)/.test(last)) return false;
    return now - Number(sessionStorage.getItem(KEY) || 0) >= GAP_MS;
  } catch { return false; }
}
/** 重抓完、要重新整理之前才記（＋layout 原本那一次自動重新整理可能會打斷重抓；太早記就等於沒救過）。記不下來 ⇒ 回 false，不自動重新整理。 */
export function markRescued(now = Date.now()): boolean {
  try { sessionStorage.setItem(KEY, String(now)); return sessionStorage.getItem(KEY) === String(now); } catch { return false; }
}
