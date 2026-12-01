// v6.682 的精確歷史還原（卡包資料內容雜湊驗證：data-url.ts、pool.ts、sw-policy.ts、service-worker.ts、卡牌資料庫頁），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 d0e69876（v6.681）。
// 鏈：revert-v6681 的 revertV6681IfPresent 會先呼叫本檔；本檔先呼叫 revert-v6683。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6683IfPresent } from './revert-v6683-refetch-tail.mjs';   // v6.683 由新到舊

export const V6682_PAIRS = {
 "src/lib/cards/data-url.ts": [
  [
   "}\n\n// >>> v6682-card-data-verify\n// ⭐v6.682 卡包資料的內容驗證（玩家回報：v6.681 的診斷碼「缺 20220(M-P-J:已載入/卡包裡沒有(n152))」）。\n//   網址的 ?v= 是內容雜湊，原本假設「命中就一定是對的內容」；但部署途中（新網頁已上線、卡包檔還是舊的）抓到的舊內容\n//   會被當成新網址的內容，永久存在 service worker 的卡包快取（Cloudflare 邊緣也可能存著）⇒ 更新網站也救不回來。\n//   現在每次下載都比對雜湊；對不上就繞過所有快取重抓一次（多一個網址參數 r；同一網址 10 分鐘內最多一次），還是對不上就當成舊資料交給呼叫端（照用、稍後重抓）。\n//   ⚠ 只有內容真的對不上時才多一次請求；平常零額外請求（不加重伺服器負擔）。\n/** 網址上「繞過快取重抓」的參數名（service worker 存快取時會把它拿掉，存回原本的網址）。 */\nexport const CARD_DATA_BUST_PARAM = 'r';\n/** ⭐v6.682（審查 P2-1）同一個網址多久才可以再繞過快取重抓一次：重抓必定穿過 CDN 打到原點，\n *  內容一直不符時（部署不完整等）不可以每次退避結束就打一次（200 人同時開著對戰＝每分鐘 200 次原點請求）。 */\nexport const CARD_DATA_BUST_MIN_INTERVAL_MS = 10 * 60 * 1000;\n/** 重抓本身沒拿到回應（網路失敗）時，隔多久可以再試（複審 P3-1：不要因為一次斷線就讓已知錯的資料多頂 10 分鐘）。 */\nexport const CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS = 60 * 1000;\nconst _lastBust = new Map<string, number>();\n/** 建置時算好的內容雜湊（10 碼 SHA-1）；沒有就回 ''（不驗證）。 */\nexport function cardDataHash(rel: string, hashes?: Record<string, string> | null): string {\n  const m = hashes !== undefined ? hashes : (typeof __CARD_DATA_HASHES__ !== 'undefined' ? __CARD_DATA_HASHES__ : null);\n  return m && typeof m[rel] === 'string' ? m[rel] : '';\n}\n/** 內容的 10 碼 SHA-1（與 vite.config.js 的 cardDataHashes 同算法）；環境沒有 crypto.subtle 回 null（不驗證）。 */\nexport async function cardDataSha1Hex10(buf: ArrayBuffer): Promise<string | null> {\n  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;\n  if (!subtle) return null;\n  try {\n    const d = new Uint8Array(await subtle.digest('SHA-1', buf));\n    let hex = '';\n    for (const b of d) hex += b.toString(16).padStart(2, '0');\n    return hex.slice(0, 10);\n  } catch { return null; }\n}\nfunction _rebuild(buf: ArrayBuffer, res: Response, extra?: Record<string, string>): Response {\n  const h = new Headers(res.headers);\n  h.delete('content-length'); h.delete('content-encoding');\n  if (extra) for (const [k, v] of Object.entries(extra)) h.set(k, v);\n  return new Response(buf, { status: res.status, statusText: res.statusText, headers: h });\n}\n/**\n * 下載卡包資料檔（唯一出口：卡池 pool.ts 與卡牌資料庫頁共用）。回傳 Response：\n *   - 內容雜湊相符（或沒有雜湊可比、或是 service worker 退回的舊資料）⇒ 原樣內容\n *   - 不符 ⇒ 繞過快取重抓一次（cache:'no-store'＋網址加 r＝時間；同一個網址 10 分鐘內最多一次）；相符就回新的\n *   - 重抓還是不符（或 10 分鐘內已重抓過）⇒ 回第一份內容，標頭加 X-PTCG-Stale: 1、X-PTCG-Verify: bad（呼叫端當舊資料：照用、不快取、稍後重抓）；\n *     重抓本身網路失敗 ⇒ 只標 X-PTCG-Stale\n */\nexport async function fetchCardData(base: string, rel: string, fetchFn: typeof fetch = fetch, init?: RequestInit, hashes?: Record<string, string> | null): Promise<Response> {\n  const url = `${base}/${rel}?v=${encodeURIComponent(cardDataVer(rel, hashes))}`;\n  const res = await fetchFn(url, init);\n  const want = cardDataHash(rel, hashes);\n  if (!want || !res.ok || res.headers?.get?.('X-PTCG-Stale') === '1' || typeof res.arrayBuffer !== 'function' || typeof Response === 'undefined') return res;\n  const buf = await res.arrayBuffer();\n  const got = await cardDataSha1Hex10(buf);\n  if (got === null || got === want) return _rebuild(buf, res);\n  // 同一個網址 CARD_DATA_BUST_MIN_INTERVAL_MS 內只繞過快取重抓一次；其餘直接當舊資料（不上網）\n  const last = _lastBust.get(url);\n  if (last !== undefined && Date.now() - last < CARD_DATA_BUST_MIN_INTERVAL_MS) return _rebuild(buf, res, { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': 'bad' });\n  _lastBust.set(url, Date.now());\n  let why = 'net';   // 重抓本身失敗（網路）⇒ 只標舊資料，診斷碼不寫成「內容不符」（審查 P3-3）\n  try {\n    // no-store：不讀也不寫瀏覽器 HTTP 快取（帶 r 的網址每次都不同，存了也用不到；審查 P3-1）\n    const res2 = await fetchFn(`${url}&${CARD_DATA_BUST_PARAM}=${Date.now()}`, { ...(init ?? {}), cache: 'no-store' });\n    if (res2.ok && typeof res2.arrayBuffer === 'function') {\n      const buf2 = await res2.arrayBuffer();\n      if ((await cardDataSha1Hex10(buf2)) === want) return _rebuild(buf2, res2);\n      if (res2.headers?.get?.('X-PTCG-Stale') !== '1') why = 'bad';   // 原點回來的內容還是不符\n    }\n  } catch (e) {\n    // 沒拿到回應（網路失敗、逾時中止）⇒ 不算一次完整重抓：60 秒後就可以再試\n    _lastBust.set(url, Date.now() - CARD_DATA_BUST_MIN_INTERVAL_MS + CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS);\n    if (init?.signal?.aborted) throw e;   // 呼叫端的逾時中止照樣往上丟\n  }\n  return _rebuild(buf, res, why === 'bad' ? { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': 'bad' } : { 'X-PTCG-Stale': '1' });\n}\n// <<< v6682-card-data-verify\n",
   "}\n"
  ]
 ],
 "src/lib/cards/pool.ts": [
  [
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key, res.headers?.get?.('X-PTCG-Verify') === 'bad' ? 'V' : 'S'); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n",
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key, 'S'); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n"
  ],
  [
   "  try {\n    try { res = await fetchCardData(base, rel, fetchFn, ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'N'); throw e; }\n    if (!res.ok) { _noteFail(key, 'H' + res.status); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }\n",
   "  try {\n    try { res = await fetchFn(cardDataUrl(base, rel), ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'N'); throw e; }\n    if (!res.ok) { _noteFail(key, 'H' + res.status); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }\n"
  ],
  [
   "export const CARD_DATA_FETCH_TIMEOUT_MS = 20000;\n// ⭐v6.680 why（診斷碼用）：N＝網路錯誤、T＝逾時中止、H＋狀態碼、J＝內容不是預期的 JSON、S＝service worker 退回舊資料、⭐v6.682 V＝內容與雜湊不符（重抓也一樣）\nconst _fail = new Map<string, { until: number; n: number; why: string }>();\n",
   "export const CARD_DATA_FETCH_TIMEOUT_MS = 20000;\n// ⭐v6.680 why（診斷碼用）：N＝網路錯誤、T＝逾時中止、H＋狀態碼、J＝內容不是預期的 JSON、S＝service worker 退回舊資料\nconst _fail = new Map<string, { until: number; n: number; why: string }>();\n"
  ],
  [
   "// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache（每次版本 bump 觸發 cache miss）\nimport { fetchCardData } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據；⭐v6.682 下載時驗證內容雜湊（唯一出口）\n// v6.193：已下架的重複卡 id 要先對照回保留版，否則對照表查不到 → 卡包永遠載不進來。\n",
   "// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache（每次版本 bump 觸發 cache miss）\nimport { cardDataUrl } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據\n// v6.193：已下架的重複卡 id 要先對照回保留版，否則對照表查不到 → 卡包永遠載不進來。\n"
  ]
 ],
 "src/lib/sw-policy.ts": [
  [
   "  return /\\/cards\\/[^/]+\\.json$/.test(pathname) || pathname.endsWith('/card-set-map.json');\n}\n/** ⭐v6.682 卡包資料的快取鍵：拿掉「繞過快取重抓」的參數 r（data-url.ts CARD_DATA_BUST_PARAM），重抓到的正確內容存回原本的網址、蓋掉錯的那份。 */\nexport function cardDataCacheKey(href: string): string {\n  const u = new URL(href);\n  u.searchParams.delete('r');\n  return u.href;\n}\n",
   "  return /\\/cards\\/[^/]+\\.json$/.test(pathname) || pathname.endsWith('/card-set-map.json');\n}\n"
  ]
 ],
 "src/service-worker.ts": [
  [
   "            const keys = (await dc.keys()).map((r) => r.url);\n            for (const u of staleCardDataUrls(keys, key)) await dc.delete(u);\n          } catch { /* 空間不足等：不影響回應 */ }\n",
   "            const keys = (await dc.keys()).map((r) => r.url);\n            for (const u of staleCardDataUrls(keys, event.request.url)) await dc.delete(u);\n          } catch { /* 空間不足等：不影響回應 */ }\n"
  ],
  [
   "          try {\n            await dc.put(key, response.clone());\n            const keys = (await dc.keys()).map((r) => r.url);\n",
   "          try {\n            await dc.put(event.request, response.clone());\n            const keys = (await dc.keys()).map((r) => r.url);\n"
  ],
  [
   "      const dc = await caches.open(CARD_DATA_CACHE);\n      // ⭐v6.682 網址帶 r＝頁面驗證內容不符、要繞過快取重抓（data-url.ts fetchCardData）⇒ 不讀快取；抓到的存回原本的網址（蓋掉錯的那份）\n      const bust = url.searchParams.has('r');\n      const key = bust ? cardDataCacheKey(event.request.url) : event.request.url;\n      const hit = bust ? undefined : await dc.match(event.request);\n      if (hit) return hit;\n",
   "      const dc = await caches.open(CARD_DATA_CACHE);\n      const hit = await dc.match(event.request);\n      if (hit) return hit;\n"
  ],
  [
   "import { build, files, prerendered, version } from '$service-worker';\nimport { cachesToDelete, CARD_DATA_CACHE, cardDataCacheKey, isCardDataPath, staleCardDataUrls } from '$lib/sw-policy';\nimport { resolveClickUrl } from '$lib/notify-core'; // v6.022 通知點擊導頁(base path 由 scope 推)\n",
   "import { build, files, prerendered, version } from '$service-worker';\nimport { cachesToDelete, CARD_DATA_CACHE, isCardDataPath, staleCardDataUrls } from '$lib/sw-policy';\nimport { resolveClickUrl } from '$lib/notify-core'; // v6.022 通知點擊導頁(base path 由 scope 推)\n"
  ]
 ],
 "src/routes/cards/+page.ts": [
  [
   "  const [cardsRes, indexRes] = await Promise.all([\n    fetchCardData(base, `cards/${setCode}.json`, fetch),\n    fetchCardData(base, 'cards/index.json', fetch)\n  ]);\n",
   "  const [cardsRes, indexRes] = await Promise.all([\n    fetch(cardDataUrl(base, `cards/${setCode}.json`)),\n    fetch(cardDataUrl(base, 'cards/index.json'))\n  ]);\n"
  ],
  [
   "        try {\n          const r = await fetchCardData(base, `cards/${s.code}.json`, fetch);\n          if (!r.ok) return [] as Card[];\n",
   "        try {\n          const r = await fetch(cardDataUrl(base, `cards/${s.code}.json`));\n          if (!r.ok) return [] as Card[];\n"
  ],
  [
   "    policyP.catch(() => {});\n    const indexRes = await fetchCardData(base, 'cards/index.json', fetch);\n    if (!indexRes.ok) throw new Error(`Failed to load sets index: HTTP ${indexRes.status}`);\n",
   "    policyP.catch(() => {});\n    const indexRes = await fetch(cardDataUrl(base, 'cards/index.json'));\n    if (!indexRes.ok) throw new Error(`Failed to load sets index: HTTP ${indexRes.status}`);\n"
  ],
  [
   "  if (!setCode) {\n    const res = await fetchCardData(base, 'cards/index.json', fetch);\n    if (!res.ok) throw new Error(`Failed to load sets index: HTTP ${res.status}`);\n",
   "  if (!setCode) {\n    const res = await fetch(cardDataUrl(base, 'cards/index.json'));\n    if (!res.ok) throw new Error(`Failed to load sets index: HTTP ${res.status}`);\n"
  ],
  [
   "// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache\nimport { fetchCardData } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據；⭐v6.682 下載時驗證內容雜湊（唯一出口）\n// v6.194：已對玩家下架的卡不得出現在卡牌資料庫（唯一述詞，見 $lib/cards/visibility）。\n",
   "// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache\nimport { cardDataUrl } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據\n// v6.194：已對玩家下架的卡不得出現在卡牌資料庫（唯一述詞，見 $lib/cards/visibility）。\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6682_MARKERS = {"src/lib/cards/data-url.ts": [0], "src/lib/cards/pool.ts": [0, 1, 2], "src/lib/sw-policy.ts": [0], "src/service-worker.ts": [0, 1, 2], "src/routes/cards/+page.ts": [0, 1, 2]};

export function revertV6682IfPresent(path, source) {
  let text = revertV6683IfPresent(path, normEol(String(source)));   // ⭐v6.683 由新到舊：先退回 v6.682
  const pairs = V6682_PAIRS[path];
  if (!pairs || V6682_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6682 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
