/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

// v4.26 PWA service worker — SvelteKit auto-registers this on production builds.
// 使用 $service-worker 虛擬模組取得 build / files / prerendered / version。
import { build, files, prerendered, version } from '$service-worker';
import { cachesToDelete, CARD_DATA_CACHE, cardDataCacheKey, isCardDataPath, staleCardDataUrls } from '$lib/sw-policy';
import { resolveClickUrl } from '$lib/notify-core'; // v6.022 通知點擊導頁(base path 由 scope 推)

// Cast self to ServiceWorkerGlobalScope so TS knows the SW APIs.
const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE_NAME = `ptcg-tw-sim-${version}`;

// 預快取資源：
//   build      — JS/CSS bundle（hash-named，不變）
//   prerendered — 靜態頁面（首頁 / about 等）
//   files      — static/ 下的檔案（manifest, icons, cards JSON, BGM 等）
// v5.365：封面(covers ~7MB) / 音樂(music ~10MB) 從「安裝時預快取」拿掉，改成「用到才快取」
//   （fetch handler 的 network-first 會在首次 fetch 時自動寫入快取）。原本安裝要一次抓 ~21MB，
//   會跟前景「載入卡池」搶頻寬、拖慢首次載入（玩家回報卡『載入卡池中』~30 秒）。改後安裝只預快取
//   app 本體 + 卡牌(~4MB 內)，安裝輕量、不搶頻寬；封面/音樂第一次用到時才下載並快取。
// v6.100：changelog-archive.html（完整更新歷史，~174KB）只有玩家點「查看完整更新歷史」時才需要，
//   不該在每位訪客安裝 SW／每次版本更新時就背景預抓 —— 那會抵銷本版把首頁 changelog
//   從 173KB 降到 34KB 的用意。改成「用到才快取」（與 covers／music 同一條路）。
// v6.264：changelog-bodies.html（首頁保留則數裡「較舊那些」的補充說明；v6.332 起約 22.5KB）同理 ——
//   它只有在玩家真的展開較舊那幾則時才需要，若留在 PRECACHE 就等於把本版搬出去的位元組
//   原封不動搬回每位訪客的 install，白做一場。改成「用到才快取」（fetch handler 的
//   network-first 會在首次 fetch 時寫入快取，之後離線也讀得到）。
const HEAVY_MEDIA = (u: string) => u.includes('/covers/') || u.includes('/music/') || u.includes('changelog-archive') || u.includes('changelog-bodies');
// v5.966：/card/ 子樹是 SEO 預渲染頁（3,839 張卡片頁，build/card ~73MB、近 8000 個請求）。
//   之前把整包 prerendered（含全部 /card/ 頁）丟進「安裝時預快取」→ 首次進站 SW install 要一次抓 ~73MB，
//   與前景 app bundle / Firestore 搶頻寬 → 手機白屏很久；且 CACHE_NAME 含 version，幾乎每日出版都讓回訪
//   使用者重抓整包（GitHub Pages max-age=600 幫不上忙）。這些卡片頁改走 fetch handler 的 network-first
//   （用到才快取），SEO 爬蟲也是直接抓、不需預快取。install 從 ~82MB 降到 ~9MB。
const IS_CARD_PAGE = (u: string) => u.includes('/card/');
// >>> v6462-sw-versioned-runtime
// v6.462：「帶 ?v=版本 抓的資料檔」不再於 install 預快取（fable 5.1 審查＋本機 Playwright 實測，2026-10-01）。
//   前端一律用 `?v=${VERSION}` 抓這些檔（pool.ts／cards/+page.ts／+page.svelte／ai-playbook.ts），
//   而 Cache API 的 match 預設**連 query 一起比** ⇒ install 存的「無 query」那份**從來沒被用過**
//   （實測：precache 有 /cards/M2.json，fetch /cards/M2.json?v=6.461 照樣打回伺服器）。
//   代價卻是每次出新版 install 都要抓 48 個卡包＋對照表（5.1MB／gzip 約 551KB），跟進站搶頻寬；
//   超過一天沒來的玩家（HTTP 快取 max-age=86400 已過期）是真的整包重下載。
//   改法：install 不抓；這些路徑在 fetch 時照舊走「cache-first（完整 URL 含 ?v=）→ 沒有才 network 並寫入」
//   —— 與 v6.461 以前玩家實際得到的行為**完全相同**（實測第二次 fetch 0 個伺服器請求），只是少了 install 那包白工。
//   ⚠ 只認「有 v 參數」的請求才 cache-first：版本號變了 URL 就變，不會拿到舊版資料（與現況相同的保證）。
const VERSIONED_DATA = (u: string) =>
  (u.startsWith('/cards/') && u.endsWith('.json')) ||
  u === '/card-set-map.json' ||
  u === '/changelog.html' ||
  (u.startsWith('/ai-playbooks/') && u.endsWith('.json'));
// <<< v6462-sw-versioned-runtime
// >>> v6467-sw-crawler-only
// ⭐v6.467（全站 audit 2026-10-03）：只給搜尋引擎／社群爬蟲用的檔不必在每位玩家的 install 預快取
//   （og-image.png 約 100KB、sitemap-cards.xml 約 580KB、sitemap.xml、robots.txt、Google 驗證頁）。
//   幾乎每天出版 ⇒ 超過一天沒來的玩家每次 install 都重抓、跟進站搶頻寬。玩家的畫面從來不會載入它們；
//   萬一被請求，fetch handler 照舊 network-first（用到才快取）。
//   ⚠ 用 endsWith：測試站（GitHub Pages）的路徑前面帶 base path。
const CRAWLER_ONLY = (u: string) => u.endsWith('/og-image.png') || u.endsWith('.xml') || u.endsWith('/robots.txt') || u.endsWith('/llms.txt') || /\/google[0-9a-f]+\.html$/.test(u);
// <<< v6467-sw-crawler-only
const PRECACHE: string[] = [...build, ...files.filter(f => !HEAVY_MEDIA(f) && !VERSIONED_DATA(f) && !CRAWLER_ONLY(f)), ...prerendered.filter(p => !IS_CARD_PAGE(p) && !CRAWLER_ONLY(p))];

// v6.222 根治「強制更新後又退回舊版」（站長手機實測：按強制更新→6.221→關 App 重開→退回 6.219）。
//   真因鏈（實測 www.ptcg-tw-sim.com 回應標頭）：`/` 等 HTML **沒有 Cache-Control** ⇒ 瀏覽器套
//   「啟發式新鮮度」（約為距 Last-Modified 時間的 10%，RFC 9111 §4.2.2）；而 `cache.add(url)`
//   功能等同 `fetch(url)` 成功後 `cache.put`（MDN Cache.add），fetch 預設 cache 模式 'default'
//   **會先查瀏覽器 HTTP 快取** ⇒ 新版 SW install 把 HTTP 快取裡的**舊版 HTML** 存進新版 cache ⇒
//   冷啟動（PWA start_url='/'，在 PRECACHE 裡、cache-first）回舊 HTML → 舊 chunk hash → 版本退回。
//   hardRefreshNow() 清得掉 Cache API，**清不掉瀏覽器 HTTP 快取**（JS 做不到），所以清完快取
//   下一次 install 又被同一份舊 HTML 下毒 —— 這也是監控裡大量玩家長期停在舊版的來路。
//   修法＝MDN Request.cache 文件的標準 cache-busting 寫法：`new Request(url, { cache: 'reload' })`
//   —— 繞過 HTTP 快取直接回源，並順手更新 HTTP 快取。
//   ⚠ **只對 prerendered HTML 做**（每版僅個位數的小檔，install 增加的流量 <0.2MB）：
//     - build（/_app/immutable/ hash 命名不可變）強制回源＝每版白抓 ~9MB、拖慢 install，不做；
//     - files（cards JSON 等，伺服器明示 max-age=86400）沿用既有語義，不多抓 ~4MB。
//   ⚠ 用絕對 URL：相對路徑在部分執行環境（含 Node 測試 harness）的 Request 建構子會丟例外。
//   ⚠ try/catch：萬一舊瀏覽器對 cache 選項丟例外，退回 v6.221 的預設語義 —— 寧可退回舊行為，
//     也不可讓 install 掛掉（v5.354 教訓：install 失敗＝玩家釘死在舊版）。
//   ⚠ /sitemap-cards.xml（~563KB，給搜尋引擎爬蟲）**不**強制回源：它不是 app 殼層、
//     內容舊一點無害，強制回源只會讓每次 install 多抓 563KB（違反 install 輕量原則）。
const FRESH_HTML = new Set(prerendered.filter((p) => !IS_CARD_PAGE(p) && !p.endsWith('.xml')));
function freshRequest(url: string): Request | string {
  try {
    return new Request(new URL(url, sw.location.href).href, { cache: 'reload' });
  } catch {
    return url; // 退回預設語義，不阻斷 install
  }
}

sw.addEventListener('install', (event) => {
  async function addAll() {
    const cache = await caches.open(CACHE_NAME);
    // v5.354：逐一容錯快取（取代 cache.addAll 的原子性）。
    //   原 addAll 任一 URL fetch 失敗 → 整個 install 失敗 → 新版 SW 永遠裝不起來，
    //   使用者卡在舊版快取（玩家回報「修了好幾版卻沒生效」的真因：/cards/ 被 nginx 轉成
    //   http 觸發混合內容封鎖 → addAll reject → 站台釘死在舊版 v5.347）。
    //   改 Promise.allSettled + 個別 cache.add：個別檔失敗只略過該檔，不阻斷整體更新。
    //   app 本體（build/prerendered，皆 https）一定快取成功；卡牌等 runtime 仍走 network-first。
    //   v6.222：prerendered HTML 走 freshRequest（cache:'reload' 強制回源），其餘維持原語義。
    await Promise.allSettled(PRECACHE.map((url) => cache.add(FRESH_HTML.has(url) ? freshRequest(url) : url)));
  }
  event.waitUntil(addAll());
  // skipWaiting：新版 SW install 完馬上 activate，不等舊版斷線
  sw.skipWaiting();
});

sw.addEventListener('activate', (event) => {
  async function deleteOld() {
    // v5.968 version-skew：保留現行版 + 最近一個舊版 cache（不再全刪），讓開著舊 HTML 的分頁
    //   lazy import 舊 hash chunk 仍能命中舊 cache，不會 404 白屏。
    const keys = await caches.keys();
    for (const key of cachesToDelete(keys, CACHE_NAME)) await caches.delete(key);
    // 馬上接管現有 client（避免新版 active 後第一次 reload 才生效）
    await sw.clients.claim();
  }
  event.waitUntil(deleteOld());
});

sw.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // v6.130 音樂完全繞過 SW（不 respondWith → 走瀏覽器原生 fetch + HTTP cache + Range）。
  //   ⚠ 理由不是省空間，是 CACHE_NAME 含 version、activate 只保留現行版+前一版 → 本站幾乎日更，
  //     音樂若走「用到才快取」，每次出版快取就蒸發，常聽的玩家會反覆重抓 5.5MB。
  //     原生 HTTP cache 跨 SW 版本存活，之後都是 304 revalidate。
  //   ⚠ 另一層：媒體元素首個請求通常帶 Range → GitHub Pages 回 206，而 cache.put() 對 206 會 reject
  //     （現行 `status === 200` gate 剛好擋掉，不會炸，但也代表音樂其實從沒被快取成功）；
  //     且 cache.match() 預設無視 Range、會把整包 200 回給帶 Range 的請求，Safari 媒體管線可能播不動。
  //     早退後這兩條路徑都不存在。代價：音樂不支援離線播放（可接受）。
  if (event.request.url.includes('/music/')) return;

  const url = new URL(event.request.url);

  // 跳過跨域（Firebase / Google APIs / pokemon-card.com 卡圖等）— 直接走網路
  if (url.origin !== sw.location.origin) return;

  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手
  if (url.searchParams.has('_r') || (event.request.cache === 'reload' && url.pathname.includes('/_app/immutable/'))) return;

  // 跳過開發伺服器 hot reload 通道
  if (url.pathname.startsWith('/@vite') || url.pathname.startsWith('/__vite')) return;

  // ⭐⭐⭐v6.149 **API 一律不進 SW**（事故驅動，2026-08-09 網站賽-61 R6 閒置誤判）
  //   `/api/tournament/…` 是**同源**路徑，原本會落到下面的 network-first：成功寫進 cache、
  //   ⚠ 這行刻意寫成「…」而不是星號 —— 在 `//` 行註解裡寫 `/` 加星號會被「先剝區塊註解」的
  //     掃描器當成 block comment 開頭，一路吃掉底下的真程式碼（本版守衛就是這樣抓到我的）。
  //   **失敗就把同 URL 的舊 200 回給頁面**。連鎖後果：
  //     ① `tApi` 拿到假成功 → `_tLastPollOkAt` 被更新 ⇒ 唯一偵測斷線的「6 秒輪詢停擺看門狗」
  //        永遠不會 fire ⇒ 玩家失聯八分鐘，畫面停在舊盤面、零提示。
  //     ② 進場時抓的 `v=-1` 全量也被快取，而兩個看門狗的救援都是 `v=-1` 且**繞過版本檢查
  //        直接覆蓋 game** ⇒ 斷線時會把盤面倒轉回開局快照 —— 自癒機制變成餵毒機制。
  //     ③ `unchanged` 回應帶 `serverNow`，吃到快取版會把時鐘校到過去。
  //   對戰狀態、賽事、聊天全部是「即時且會變」的資料，**沒有任何一條該被離線快取**。
  if (url.pathname.startsWith('/api/')) return;

  // >>> v6509-card-data-cache
  // ⭐v6.509 卡包資料：專用快取、cache-first、跨版本保留（網址帶內容雜湊 ⇒ 命中就一定是對的內容）。
  //   換新雜湊時把同一個檔的舊網址刪掉；網路失敗時退回任何一份同路徑的舊資料（離線也能開）。
  if (isCardDataPath(url.pathname) && url.searchParams.has('v')) {
    event.respondWith((async () => {
      const dc = await caches.open(CARD_DATA_CACHE);
      // ⭐v6.682 網址帶 r＝頁面驗證內容不符、要繞過快取重抓（data-url.ts fetchCardData）⇒ 不讀快取；抓到的存回原本的網址（蓋掉錯的那份）
      const bust = url.searchParams.has('r');
      const key = bust ? cardDataCacheKey(event.request.url) : event.request.url;
      const hit = bust ? undefined : await dc.match(event.request);
      if (hit) return hit;
      try {
        const response = await fetch(event.request);
        if (response.status === 200) {
          try {
            await dc.put(key, response.clone());
            const keys = (await dc.keys()).map((r) => r.url);
            for (const u of staleCardDataUrls(keys, key)) await dc.delete(u);
          } catch { /* 空間不足等：不影響回應 */ }
        }
        return response;
      } catch {
        const old = await dc.match(event.request, { ignoreSearch: true });
        // ⭐v6.677 退回的是舊資料（可能不含新卡）⇒ 加標頭讓頁面知道：照用、但不快取，之後還要重抓（src/lib/cards/pool.ts）
        if (old) { const h = new Headers(old.headers); h.set('X-PTCG-Stale', '1'); h.delete('content-length'); h.delete('content-encoding'); return new Response(old.body, { status: old.status, statusText: old.statusText, headers: h }); }
        throw new Error('offline and not cached: ' + url.pathname);
      }
    })());
    return;
  }
  // <<< v6509-card-data-cache

  async function respond(): Promise<Response> {
    const cache = await caches.open(CACHE_NAME);

    // v5.968 version-skew：hash 命名不可變資源(/_app/immutable/)先跨「全部」cache 查詢(含保留的前一版)，
    //   命中即回 → 開著舊 HTML 的分頁載入舊 chunk 不會因新版已 activate 刪掉當前版沒有的舊 hash 而 404。
    if (url.pathname.includes('/immutable/')) {
      const anyCached = await caches.match(event.request);
      if (anyCached) return anyCached;
    }

    // build/files/prerendered 走 cache-first（資源不變、最快）
    //   v6.462：帶 ?v= 的版本化資料檔同樣 cache-first（以完整 URL 比對；第一次 miss 會由下面 network-first 寫入）。
    if (PRECACHE.includes(url.pathname) || (VERSIONED_DATA(url.pathname) && url.searchParams.has('v'))) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
    }

    // 其他同源：network-first，網路失敗才回 cache
    try {
      const response = await fetch(event.request);
      // 成功才寫 cache（避免快取 4xx/5xx）
      if (response.status === 200) {
        try {
          await cache.put(event.request, response.clone());
        } catch {
          // cache.put 可能因 storage quota 等失敗，忽略不阻塞 response
        }
      }
      return response;
    } catch {
      // 離線：回 cache 命中（若有）
      const cached = await cache.match(event.request);
      if (cached) return cached;
      // SPA fallback：navigation 請求回首頁 prerendered HTML
      if (event.request.mode === 'navigate') {
        const indexCached = await cache.match('/');
        if (indexCached) return indexCached;
      }
      throw new Error('offline and not cached: ' + url.pathname);
    }
  }

  event.respondWith(respond());
});

// v6.023 階段2 Web Push：伺服器推播進來（分頁關閉／iOS 凍結時的唯一途徑）。
//   payload 由後端 sendPushToUids 送出：{ title, body, tag, requireInteraction }。
//   ⚠userVisibleOnly 訂閱下**必須**顯示通知，否則瀏覽器會警告甚至撤銷訂閱 → 解析失敗也給預設文案。
sw.addEventListener('push', (event) => {
  let data: { title?: string; body?: string; tag?: string; requireInteraction?: boolean; kind?: string; id?: string } = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* 非 JSON → 用預設 */ }
  const title = data.title || '🔔 錦標賽通知';
  const icon = new URL('icons/icon-192.png', sw.registration.scope.endsWith('/') ? sw.registration.scope : sw.registration.scope + '/').href;
  event.waitUntil(sw.registration.showNotification(title, {
    body: data.body || '請回到賽事頁查看。',
    tag: data.tag || 'ptcg-t-push',
    icon,
    requireInteraction: data.requireInteraction === true,
    // ⭐v6.774 好友邀請：記住邀請 ID，點通知時才知道要開對戰頁（格式不對 ⇒ 當成一般通知）
    data: data.kind === 'friend-invite' && /^[0-9a-z]{4,40}$/.test(String(data.id)) ? { finv: data.id } : undefined,
  }));
});

// 訂閱過期／被瀏覽器輪替時自動重訂（否則玩家會悄悄收不到推播）。
//   ⚠此處拿不到使用者身分（無法呼叫需驗證的 subscribe 端點），僅重新向瀏覽器訂閱；
//   真正的「送新訂閱到伺服器」由前端下次開啟頁面時的 subscribePush() 補上（它會 upsert）。
sw.addEventListener('pushsubscriptionchange', (event) => {
  const ev = event as ExtendableEvent & { oldSubscription?: PushSubscription };
  ev.waitUntil((async () => {
    try {
      const old = ev.oldSubscription;
      const key = old && (old.options as { applicationServerKey?: ArrayBuffer } | undefined)?.applicationServerKey;
      if (key) await sw.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    } catch { /* 下次開頁由前端重訂 */ }
  })());
});

// v6.022 錦標賽通知：點擊通知 → 聚焦既有分頁並用 SPA 導頁（不整頁 reload，避免重載整個 app 資源）。
//   ⚠與 precache / cachesToDelete / version-skew 完全正交：不碰任何 cache 邏輯。
sw.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const finv = (event.notification.data as { finv?: string } | null | undefined)?.finv;   // ⭐v6.774
  const url = finv ? new URL('game?finv=' + finv, resolveClickUrl(sw.registration.scope)).href : resolveClickUrl(sw.registration.scope);
  event.waitUntil((async () => {
    const cs = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // ⭐v6.775 好友邀請：先找開著的對戰頁／錦標賽頁，由它檢查能不能進去（正在對戰就不會換頁）；都沒有 ⇒ 另開一個視窗，不蓋掉別的頁面還沒存的內容。
    //   用新的訊息種類：舊版網頁不認得就忽略，邀請仍會從它原本的輪詢出現。
    if (finv) {
      const pages = cs.filter((c) => c.url.startsWith(sw.registration.scope) && /\/(game|tournament)(\.html)?\/?$/.test(new URL(c.url).pathname));
      const page = pages.find((c) => (c as WindowClient).focused) ?? pages.find((c) => (c as WindowClient).visibilityState === 'visible') ?? pages[0];
      if (!page) { await sw.clients.openWindow(url); return; }
      try { await page.focus(); } catch { /* 部分平台 focus 受限 */ }
      page.postMessage({ type: 'ptcg-friend-invite', url });
      return;
    }
    const target = cs.find((c) => c.url.startsWith(sw.registration.scope)) ?? cs[0];
    if (target) {
      try { await target.focus(); } catch { /* 部分平台 focus 受限，仍送導頁訊息 */ }
      target.postMessage({ type: 'ptcg-notify-nav', url });
    } else {
      await sw.clients.openWindow(url);
    }
  })());
});
