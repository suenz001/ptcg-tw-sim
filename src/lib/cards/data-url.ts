// ⭐v6.509 卡包資料檔的網址（唯一出口）：?v= 帶「檔案內容雜湊」，不是網站版本號。
//   站長 2026-10-07：「卡片資料沒變就不用重新下載。以後只有補新卡包時才會重抓」。
//   雜湊在建置時由 vite.config.js 的 cardDataHashes() 算好，以 __CARD_DATA_HASHES__ 注入。
//   ⚠ 沒有注入（例：守衛用 esbuild 直接打包、或檔案不在清單裡）⇒ 退回網站版本號（＝舊行為，最壞只是多下載一次）。
import { VERSION } from '$lib/version';

declare const __CARD_DATA_HASHES__: Record<string, string> | undefined;

/** 取得某個資料檔（相對於站台根目錄，例：'cards/M3.json'、'card-set-map.json'）的快取版本字串。 */
export function cardDataVer(rel: string, hashes?: Record<string, string> | null): string {
  const m = hashes !== undefined ? hashes : (typeof __CARD_DATA_HASHES__ !== 'undefined' ? __CARD_DATA_HASHES__ : null);
  const h = m && typeof m[rel] === 'string' ? m[rel] : '';
  return h ? 'c' + h : VERSION;
}

/** 完整網址：`${base}/${rel}?v=<內容雜湊>` */
export function cardDataUrl(base: string, rel: string): string {
  return `${base}/${rel}?v=${encodeURIComponent(cardDataVer(rel))}`;
}

// >>> v6682-card-data-verify
// ⭐v6.682 卡包資料的內容驗證（玩家回報：v6.681 的診斷碼「缺 20220(M-P-J:已載入/卡包裡沒有(n152))」）。
//   網址的 ?v= 是內容雜湊，原本假設「命中就一定是對的內容」；但部署途中（新網頁已上線、卡包檔還是舊的）抓到的舊內容
//   會被當成新網址的內容，永久存在 service worker 的卡包快取（Cloudflare 邊緣也可能存著）⇒ 更新網站也救不回來。
//   現在每次下載都比對雜湊；對不上就繞過所有快取重抓一次（多一個網址參數 r；同一網址 10 分鐘內最多一次），還是對不上就當成舊資料交給呼叫端（照用、稍後重抓）。
//   ⚠ 只有內容真的對不上時才多一次請求；平常零額外請求（不加重伺服器負擔）。
/** 網址上「繞過快取重抓」的參數名（service worker 存快取時會把它拿掉，存回原本的網址）。 */
export const CARD_DATA_BUST_PARAM = 'r';
/** ⭐v6.682（審查 P2-1）同一個網址多久才可以再繞過快取重抓一次：重抓必定穿過 CDN 打到原點，
 *  內容一直不符時（部署不完整等）不可以每次退避結束就打一次（200 人同時開著對戰＝每分鐘 200 次原點請求）。 */
export const CARD_DATA_BUST_MIN_INTERVAL_MS = 10 * 60 * 1000;
/** 重抓本身沒拿到回應（網路失敗）時，隔多久可以再試（複審 P3-1：不要因為一次斷線就讓已知錯的資料多頂 10 分鐘）。 */
export const CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS = 60 * 1000;
const _lastBust = new Map<string, number>();
/** 建置時算好的內容雜湊（10 碼 SHA-1）；沒有就回 ''（不驗證）。 */
export function cardDataHash(rel: string, hashes?: Record<string, string> | null): string {
  const m = hashes !== undefined ? hashes : (typeof __CARD_DATA_HASHES__ !== 'undefined' ? __CARD_DATA_HASHES__ : null);
  return m && typeof m[rel] === 'string' ? m[rel] : '';
}
/** 內容的 10 碼 SHA-1（與 vite.config.js 的 cardDataHashes 同算法）；環境沒有 crypto.subtle 回 null（不驗證）。 */
export async function cardDataSha1Hex10(buf: ArrayBuffer): Promise<string | null> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) return null;
  try {
    const d = new Uint8Array(await subtle.digest('SHA-1', buf));
    let hex = '';
    for (const b of d) hex += b.toString(16).padStart(2, '0');
    return hex.slice(0, 10);
  } catch { return null; }
}
function _rebuild(buf: ArrayBuffer, res: Response, extra?: Record<string, string>): Response {
  const h = new Headers(res.headers);
  h.delete('content-length'); h.delete('content-encoding');
  if (extra) for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Response(buf, { status: res.status, statusText: res.statusText, headers: h });
}
/**
 * 下載卡包資料檔（唯一出口：卡池 pool.ts 與卡牌資料庫頁共用）。回傳 Response：
 *   - 內容雜湊相符（或沒有雜湊可比、或是 service worker 退回的舊資料）⇒ 原樣內容
 *   - 不符 ⇒ 繞過快取重抓一次（cache:'no-store'＋網址加 r＝時間；同一個網址 10 分鐘內最多一次）；相符就回新的
 *   - 重抓還是不符（或 10 分鐘內已重抓過）⇒ 回第一份內容，標頭加 X-PTCG-Stale: 1、X-PTCG-Verify: bad（呼叫端當舊資料：照用、不快取、稍後重抓）；
 *     重抓本身網路失敗（含離線時 SW 退回舊資料）⇒ 只標 X-PTCG-Stale、60 秒後可再試； 原點回錯誤碼 ⇒ X-PTCG-Verify: VH＋狀態碼
 */
export async function fetchCardData(base: string, rel: string, fetchFn: typeof fetch = fetch, init?: RequestInit, hashes?: Record<string, string> | null): Promise<Response> {
  const url = `${base}/${rel}?v=${encodeURIComponent(cardDataVer(rel, hashes))}`;
  const res = await fetchFn(url, init);
  const want = cardDataHash(rel, hashes);
  if (!want || !res.ok || res.headers?.get?.('X-PTCG-Stale') === '1' || typeof res.arrayBuffer !== 'function' || typeof Response === 'undefined') return res;
  const buf = await res.arrayBuffer();
  const got = await cardDataSha1Hex10(buf);
  if (got === null || got === want) return _rebuild(buf, res);
  // 同一個網址 CARD_DATA_BUST_MIN_INTERVAL_MS 內只繞過快取重抓一次；其餘直接當舊資料（不上網）
  const last = _lastBust.get(url);
  if (last !== undefined && Date.now() - last < CARD_DATA_BUST_MIN_INTERVAL_MS) return _rebuild(buf, res, { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': 'bad' });
  _lastBust.set(url, Date.now());
  let why = 'net';   // 重抓本身失敗（網路）⇒ 只標舊資料，診斷碼不寫成「內容不符」（審查 P3-3）
  let gotReply = false;   // ⭐v6.683 重抓有沒有真的從網路拿到回應（SW 離線退回的舊資料不算）
  try {
    // no-store：不讀也不寫瀏覽器 HTTP 快取（帶 r 的網址每次都不同，存了也用不到；審查 P3-1）
    const res2 = await fetchFn(`${url}&${CARD_DATA_BUST_PARAM}=${Date.now()}`, { ...(init ?? {}), cache: 'no-store' });
    const offline = res2.headers?.get?.('X-PTCG-Stale') === '1';   // SW 離線時退回的舊資料 ⇒ 等於沒上到網路
    gotReply = !offline;
    if (!res2.ok) why = 'VH' + res2.status;   // ⭐v6.683 原點回錯誤碼 ⇒ 診斷碼記 VH＋狀態碼（V＝第一份內容不符、H＝重抓回錯誤碼；v6.682 未修 P3）
    else if (typeof res2.arrayBuffer === 'function') {
      const buf2 = await res2.arrayBuffer();
      if ((await cardDataSha1Hex10(buf2)) === want) return _rebuild(buf2, res2);
      if (!offline) why = 'bad';   // 原點回來的內容還是不符
    }
  } catch (e) {
    // 沒拿到回應（網路失敗、逾時中止）⇒ 不算一次完整重抓：60 秒後就可以再試
    _lastBust.set(url, Date.now() - CARD_DATA_BUST_MIN_INTERVAL_MS + CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS);
    if (init?.signal?.aborted) throw e;   // 呼叫端的逾時中止照樣往上丟
  }
  // ⭐v6.683（v6.682 未修 P3）：重抓時剛好離線、SW 退回舊資料 ⇒ 也算沒上到網路，60 秒後就可以再試（不鎖滿 10 分鐘）
  if (!gotReply) _lastBust.set(url, Date.now() - CARD_DATA_BUST_MIN_INTERVAL_MS + CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS);
  return _rebuild(buf, res, why === 'net' ? { 'X-PTCG-Stale': '1' } : { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': why });
}
// <<< v6682-card-data-verify
