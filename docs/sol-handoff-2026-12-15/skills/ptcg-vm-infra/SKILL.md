---
name: "ptcg-vm-infra"
description: "ptcg-tw-sim 線上站的 VM／nginx／cloudflared／MongoDB 基礎設施操作與效能診斷。Use EVERY time Wilson 提到 lag、卡頓、玩家抱怨慢、502、網站打不開、伺服器慢、玩家停在舊版、要改 nginx／cloudflared／pm2 設定、要看監控 dump、要判斷「是我們的問題還是玩家網路」、或問「RTT 是不是變差了」「Firestore 讀取為什麼快爆額度」，或要讓網站更快、卡圖載入、縮圖。"
---

# ptcg-tw-sim 基礎設施操作與效能診斷

站台：`www.ptcg-tw-sim.com`｜repo：`E:\ptcg-tw-sim`（bash mount `/sessions/<id>/mnt/ptcg-tw-sim`）

這支 skill 管**線上環境**（VM／nginx／cloudflared／pm2／MongoDB）與**效能診斷**。
搭配 `ptcg-push`（git 與部署流程）、`ptcg-card-audit`（卡片 bug）。
**思考過程一律用繁體中文外顯。**

---

## ⛔ 四條絕對紅線

1. **動任何 VM 設定或旗標前，先讀官方文件確認它在「當前執行模式」下有效。禁憑印象。**
2. **絕不拿玩家的體驗做實驗。** 禁「先開著看看會不會更糟」。
3. **絕不代跑任何 .bat。** 兩段式部署：AI 只 push 到 GitHub，站長自己跑部署。
4. **改線上設定前，先在碰不到玩家的地方用真環境驗過**（見下方「安全驗證法」）。

---

## ⭐⭐⭐ 2026-10-01 站長裁定與效能架構（v6.462～v6.464，IRON_RULES Rule 78）

**站長裁定（不要再提案）**
- **長輪詢（admin 📡 旗標）維持關閉**：站長以前測過沒用，甚至可能更慢。
- **不改 VM 的 nginx、也不改 Cloudflare 規則來做效能**（太麻煩）。
⇒ 效能只能從**前端程式、build 後處理、伺服器程式（server_admin_patch.js）、獨立靜態 repo** 下手。

**量測事實**：台灣 HiNet 到我們的站走 CF SJC，每個請求約 0.3～0.43 秒（即使 CF HIT）；node 內處理 0.2ms
⇒ 瓶頸是**請求次數與序列等待（waterfall）**，不是伺服器 CPU。

**三項已上線的架構**
1. **v6.462 SW**：前端用 `?v=${VERSION}` 抓的資料檔（`/cards/*.json`、`/card-set-map.json`、`/changelog.html`、`/ai-playbooks/*.json`）
   **不在 install 預快取**，改執行期 cache-first（`VERSIONED_DATA` ＋ 必須有 `v` 參數）。
   ⚠ Cache API 的 match 預設**連 query 一起比**：無 query 的預快取永遠不會被帶 `?v=` 的請求命中。新增帶 `?v=` 的資料檔要加進 `VERSIONED_DATA`。守衛 test-v6462。
2. **v6.463 route-preload**：`npm run build` 在 seo-prerender-meta 之後跑 `scripts/route-preload.mjs`，替 ssr=false 路由殼（tournament／cards／decks／deck-posts／friends.html）
   補該頁 layout＋路由節點＋靜態 import 閉包的 modulepreload。**不碰 index.html／404.html**（可能是 fallback）、**不預載 CSS**（`preload as=style` 量到會重複下載）。
   本機量測（300ms RTT、50Mbps）：/tournament 冷進站畫面 3.15→2.78 秒。新增 ssr=false 頁面要加進 `ROUTE_HTML`。守衛 test-v6463。
3. **v6.464 卡圖縮圖 repo**：`suenz001/ptcg-tw-sim-img`（GitHub Pages，`https://suenz001.github.io/ptcg-tw-sim-img/w450/<tw|hk 檔名>.webp`），站長電腦 clone 在 `E:\ptcg-tw-sim-img`。
   - 450px、WebP q80，平均約 53KB（官方 PNG 平均 427KB）；全部 5221 張約 292MB。一局約 46 張不同卡：19.6MB → 2.4MB。
   - **為什麼不放 Oracle 主機**：走 CF SJC（約 0.43 秒／張）且跟對戰 API 搶同一條隧道；GitHub Pages 經 Fastly 新加坡 HIT 約 0.07 秒。官方 CloudFront 對台灣每次 Miss（0.4～1.2 秒）。
   - 判準唯一一份：`src/lib/cards/thumb.ts`（`cardThumb`／`isCardThumb`／`THUMB_PATTERN`）＝ `scripts/gen-card-thumbs.py` 的 `THUMB_RE`。
   - **小尺寸 `<img>` 一律 `src={cardThumb(X)} use:retryImg={X}`**；`img-retry.ts` 遇縮圖失敗 **0 延遲**改官方原圖（少了 use:retryImg 就沒有退路）。
   - 放大檢視（zoom-img／lightbox／detailImg／pv-img）、卡片 SEO 頁 `/card/[id]`、手機場地背景（background-image 沒有退路）維持官方原圖。
   - ⭐ **補新卡包後**（2026-11-22 起由 AI 自己做，鐵律 Rule 93）：站長電腦跑 `python scripts\gen-card-thumbs.py --out E:\ptcg-tw-sim-img`（冪等，只抓缺的；8 workers 約 1.7 張/秒），
     再到 `E:\ptcg-tw-sim-img` `git add w450 && git commit && git push`（大推送用 Start-Process 背景跑、寫 log，PowerShell 工具 60 秒上限）。沒跑不會壞，只是新卡走官方原圖。
   - GitHub Pages 限制：網站 1GB、建議每月流量 100GB（約 190 萬次縮圖下載）。
   - 現況（2026-11-22）：admin 全站卡圖來源設為**官方原圖**，縮圖只當備用方案。
   - PNG／WebP 解碼時間差不多（15～18ms，CPU 1/4）⇒ 效益在下載，不會改善解碼卡頓。

**評估後刻意不做**：`/match/enter` 回應附盤面（要在第二個端點重寫 /state 的遮蔽與身分判定，分歧＝盤面外洩或隱形手牌）；
大廳 /event 與 /bracket 並行（只早 0.3 秒、牽動亂序守衛）；AI 模組動態 import（gzip 只省 16KB）；card-set-map.json 加 Cache-Control（要改 nginx，站長不做）。

**量測工具**（雲端容器可連 suenz001.github.io 與 asia.pokemon-card.com）：
- 冷進站瀑布圖：Playwright＋CDP `Network.emulateNetworkConditions`（latency 300、50Mbps）＋`Emulation.setCPUThrottlingRate`、`serviceWorkers:'block'`，量 `performance.getEntriesByType('resource')` 與畫面文字出現時間。
- 站長端真實延遲：Windows-MCP PowerShell 的 `Invoke-WebRequest` ＋ Stopwatch，看 `X-Cache`／`X-Served-By`／`CF-RAY`。

---

## 🔴🔴🔴 已定案的效能真因（2026-08-23，別重推）

```
台灣玩家 → Cloudflare 美西 SJC（149ms）→ CF 內網 → 新加坡 → cloudflared → nginx(5ms) → node(5ms)
```

從台灣 HiNet 出口實測：`cf-ray` **15/15 落 SJC**；同一秒打 Cloudflare 自家（Enterprise zone）落 **TPE**。

| 量測 | 值 |
|---|---|
| 台灣 ↔ SJC | **149 ms** |
| 台灣 → 新加坡（我們的 VM）直連 | **85 ms** |
| 玩家 wire(TTFB) 中位 | **262 ms** |
| 尖峰 nginx 平均 / 等 node | **5~7 ms / 5 ms** |
| 尖峰 CPU | **19%**（load 0.75 / 4 核） |
| 尖峰請求量 | 每小時 45 萬（約 127 req/s） |

**成因**：Free/Pro/Business 方案的 HiNet 流量被導美西，TPE 實務上要 Enterprise（社群共識，無官方文件）。
⇒ **機器完全清白。唯一可行方向是「減少往返次數與位元組」—— 每省一趟 = 省 149ms 起跳。**

已評估**否決**的方向：
- ❌ **直連 origin（仍走橘雲）**：繞美西照舊，卻多 IP 裸奔／防火牆／憑證三類風險。
- ❌ **同機第二個 cloudflared 副本**：官方文件 `only one cloudflared instance is allowed per host`，
  且副本不做流量分配（送往地理最近者），同機無效。
- ❌ **`--ha-connections`**：`--token`（遠端管理）模式**不支援**，加了服務起不來（曾造成整站斷線）。
- ❌ **nginx `gzip_types`**：實測玩家端拿到的已是 Cloudflare 壓好的 Brotli
  （`service-worker.js` 217,964 → 11,797），開了只影響 origin→邊緣，**玩家一毫秒都不會變快**。
- ⚠ **API 走灰雲子網域**（262ms → 85ms）：技術可行但 **CORS preflight 會吃掉一半收益**
  （預檢快取鍵含 query string，`/state?v=N` 每發都 miss ⇒ 變兩趟）。
  解法是把易變參數搬到自訂標頭。優先序低於「減量」，目前不做。

---

## 真實架構

- **VM**：Oracle `VM.Standard.A1.Flex`，**4 OCPU，Ampere ARM**，`ap-singapore-1`，公網 IP `140.245.109.103`
  → 固定效能、**無 burstable credit**
- **pm2 fork_mode 單一 instance**：`restart` = 全站 1~2 秒 502
  ⚠ **不可改 cluster mode**（會打死進程內長輪詢的 EventEmitter 與各種 in-process 快取）
- **cloudflared**：4 條 HA、QUIC、落在新加坡（`location=sin*`）、`--token` 遠端管理模式
- 設定檔：`/etc/nginx/nginx.conf`、`/etc/nginx/sites-enabled/ptcg`、`/etc/systemd/system/cloudflared.service`
- 灰度旗標在 mongo `tournamentConfig`：`longPoll`、`redactState`、`minClientVer`、`noShowTune`
- **卡圖縮圖**不在這台：在 GitHub Pages 的 `suenz001/ptcg-tw-sim-img`（見上方 2026-10-01 段）。

---

## ⭐⭐ 安全驗證法（改 nginx 一律照這個流程）

**先在同一台 nginx 上另開一份只綁本機的測試 server block**：

```nginx
server {
    listen 127.0.0.1:8081;       # ⚠ 非 default_server、防火牆沒開該埠 ⇒ 接不到玩家流量
    server_name _cachetest;
    root /opt/ptcg/web;
    ... 要驗的設定 ...
}
```
`nginx -t && nginx -s reload` → **對 8081 與 80 逐路徑對照** → 確認每一條都符合預期 → 才改正式那份 → 拆掉測試檔。

⭐ 這比在沙盒模擬可靠（真實 nginx 版本、真實檔案、真實 location 結構），又比「改了再看」安全。
⭐ 這一招證實過關鍵事實：**map 回傳空字串時 nginx 不會加上空標頭**
（`/api/*` 與卡牌 JSON 完全沒多出標頭）—— **這種「不會有副作用」的宣稱一定要實測，不能推論。**

### 安全變更清單
1. **先備份**，⚠⚠ nginx 備份**絕不可放 `/etc/nginx/sites-enabled/`**
   （`include sites-enabled/*` 會把備份也載入 ⇒ 重複 server 區塊 ⇒ 啟動失敗）。放 `~/nginx-bak/`。
2. **先確認還原指令能用**，再動手。
3. 風險分級：`nginx -s reload` **零停機**｜`systemctl restart cloudflared` **斷線 2~5 秒（只在離峰）**｜`pm2 restart` **全站 502**
4. **一次只動一樣，中間隔一分鐘驗證。**
5. 驗收**必須從外部驗**（經過 CDN）。
   ⚠ 在 VM 上 `curl /cdn-cgi/trace` 必然回 `colo=SIN`（機器就在新加坡），**看不出台灣玩家的情況**。
6. 改完驗：`curl -s -o /dev/null -w "%{http_code} %{time_starttransfer}s\n" http://127.0.0.1:80/api/tournament/event`
   （`401` 正確＝沒帶權杖；`502` 才是壞了）＋ 對外 `https://www.ptcg-tw-sim.com/` 要 200。

---

## 目前已套用的正確設定

### nginx upstream keepalive（TIME-WAIT 2524 → 30）
```nginx
upstream node_backend { server 127.0.0.1:3000; keepalive 32; keepalive_timeout 3s; }
```
＋ `proxy_pass http://node_backend;` ＋ `proxy_set_header Connection "";`
⚠ `keepalive_timeout 3s` 必須 **< node 預設 keepAliveTimeout 5s**，否則撿到半關閉連線 ⇒ 偶發 502。

### HTML `Cache-Control`（根治 SW 抓到舊 HTML）
```nginx
map $sent_http_content_type $ptcg_cc { default ""; "~*text/html" "no-cache"; }
# location / 與 location = /cards 各加：add_header Cache-Control $ptcg_cc always;
location ^~ /_app/immutable/  { add_header Cache-Control "public, max-age=31536000, immutable" always; }
location = /_app/version.json { add_header Cache-Control "no-cache" always; }
location = /service-worker.js { add_header Cache-Control "no-cache" always; }
```
⚠ `add_header` **只在「當層沒有任何 add_header」時才繼承父層** ⇒ 每個 location 各自宣告最安全；
`location /api/` **刻意不加**（node 已有自己的標頭）。
（`/cards/*.json` 線上實測有 `max-age=86400` 且 CF HIT；`/card-set-map.json` 沒有 Cache-Control、CF DYNAMIC —— 站長不改 nginx，所以維持。）

### 計時 log 只記慢請求（每天 200~300MB → 幾乎為零）
```nginx
map $request_time $ptcg_slow { default 0; "~^[1-9]" 1; }
access_log /var/log/nginx/ptcg-time.log ptcgtime if=$ptcg_slow;
```
（`~^[1-9]` 同時涵蓋 `1.x`~`9.x` 與 `15.8` 這種兩位數秒。）
清空：`sudo truncate -s 0 <log> && sudo nginx -s reopen`（nginx 用 O_APPEND，truncate 安全）。

### Cloudflare Cache Rules（曾害玩家永遠拿不到新版）
「Cache `/_app/*` forever」會把 **`/_app/version.json`** 一起永久快取。
必須加兩條 **Bypass cache**（Cache eligibility ＋ Browser TTL 都選 Bypass）：
`/service-worker.js`、`/_app/version.json`，且 **Place at 必須是 `Last`**（後蓋前）。
驗證：`cf-cache-status` 出現 `BYPASS` 或 `DYNAMIC` 都算成功，`HIT` 才是失敗。

---

## ⭐⭐⭐ 玩家停在舊版的真因（v6.222 已修）

`src/service-worker.ts` 的 install 用 `cache.add(url)` ——
⚠ **MDN：`Cache.add()` 等同 `fetch(url)` → `cache.put`，而 fetch 預設 `cache:'default'`＝先查 HTTP 快取。**
而站台 HTML 原本**完全沒有 `Cache-Control`** ⇒ 瀏覽器啟發式快取
⇒ **把舊 HTML 存進新版 precache** ⇒ 冷啟動 cache-first 回舊版。

- ⚠⚠ `hardRefreshNow()` 清得掉 **Cache API**，**清不掉瀏覽器 HTTP 快取**（JS 做不到）。
- ⚠⚠ **不只影響「強制更新」按鈕 —— 每一次日常更新的 install 都可能被下毒。**
- 症狀是**間歇性**的（「再按一次就好了」），因為啟發式快取有時效。
- 修法：`cache.add(new Request(絕對URL, { cache: 'reload' }))`
  ⚠ **必須保住 v5.354 的 `Promise.allSettled` ＋ 個別 `cache.add`**
  （`addAll` 任一失敗＝install 整個失敗＝玩家永遠釘死在舊版，比退版更嚴重）
  ⚠ 必須保住 v5.966／v5.365 的「不預快取 `/card/*`／重媒體」（install 約 9MB，暴增會造成手機白屏）
  ⚠ v6.462 起帶 `?v=` 的資料檔也不預快取（見上方 2026-10-01 段）。
- 伺服器端配套：HTML 補 `Cache-Control: no-cache`（見上）。

---

# ⭐⭐⭐ 「指標變差了」——警報前必做的**四道分層檢定**（2026-08-30 事故）

**事故經過**：健康組 RTT 中位 `157~184ms`（基線）→ **8/29 329ms** → **8/30 346ms**。
我直接跟站長說「各版本都高 ⇒ **像是共享路徑（Cloudflare／隧道／VM）的問題**」。
站長非常緊張（逐字：「請你**趕快確認原因** RTT翻倍是不是有可能造成我們錦標賽lag 請你趕快處理」）。

**真相：純粹是組成效應（Simpson's paradox），完全沒有劣化。**
SJC（美西）的常態延遲是 TPE 的 **2.5 倍**，而 **SJC 佔比**從平常的 11~27%
跳到 **8/29 45%、8/30 56%** ⇒ pooled 中位自然被拉高。

## ⭐ 四道檢定（**依序全部做完才可以發警報**）

### ① 分層比較（最關鍵）——**同一個分組內部**逐日有沒有變？
實測逐日中位：
```
TPE : 141 / 148 / 126 / 131 / 128 / 126 ms
SJC : 336 / 328 / 330 / 334 / 340 / 337 ms
```
⇒ **每一個 colo 內部都完全沒變** ⇒ 不是劣化，是組成改變。

### ② 反面對照——會不會是「台灣玩家被改路由到美西」？
跨期比對 **21 個帳號**：**0 個**從 TPE 換到 SJC ⇒ **台灣玩家沒有被改路由**。
（若真有路由劣化，同一批帳號的 colo 必須看得到遷移。）

### ③ 同時段校正——當日資料是截斷的
當天資料只到 **17:03**，而前一天是整天。⇒ 兩天都只取 `00:00~17:03` 重算，
8/29 pooled 中位變成 **166ms**，**回到基線**。
⭐ **只要「今天」還沒過完，就一定要裁掉昨天的同段以外時間再比。**

### ④ 看「玩家真的會抱怨」的指標，**不要看中位數**
`slow-rtt` 率（分母＝**健康取樣筆數**）逐日：
```
8/22 .114 | 8/23 .239 | 8/24 .370 | 8/25 .500 | 8/26 .456
8/27 .177 | 8/28 .176 | 8/29 .292 | 8/30 .100
```
⇒ **8/30 是全期最低**。中位數在漲，慢請求率反而在跌。

## ⭐⭐ 通則
- **中位數會被組成拉動；要證明「真的變慢」必須在分層內部看。**
- 分層維度優先序：**colo → 玩家（帳號）→ 版本 → 時段**。
- **在四道檢定做完之前，不要對站長說「像是共享路徑的問題」** ——
  這句話會讓他立刻進入緊急狀態，而且會把他推去動 VM／Cloudflare 設定（＝拿玩家做實驗）。
  正確的說法是：「數字有變動，我正在做分層比對，先不要動任何設定。」

---

## 效能診斷方法論（吃過大虧換來的）

### ⭐ 判斷「共享路徑」還是「個人網路」——看跨玩家同步性
多人在**同一個 2 分鐘窗**同時變慢 ⇒ **共享路徑**。個人網路**不可能同步**。
⚠ 但這條的**前提是「同一個分層內」** —— 見上面的四道分層檢定，先排除組成效應。

### ⭐ 「新增了很多呼叫」不等於變慢 —— 先量呼叫次數
曾假設約 40 個新加的特性消除閘拖垮伺服器。實測否證：都有早退 ⇒ 全池掃描增量 **0**
（前後同為 0.286 次/action）；applyAction 阻塞 0.793 vs 0.798 ms。

### ⭐ 量級檢核：差兩個數量級的假說直接淘汰
尖峰事件迴圈使用率僅 **2.4%**，要排出 2.5 秒需接近 100% ⇒ **淘汰，不要硬湊**。

### ⭐⭐ 「慢」不等於「阻塞」：`await` 的 I/O 慢**不會**佔住事件迴圈
只有**同步的 CPU 工作**會佔住事件迴圈。一支 handler 花 15 秒在 `await fetch/listUsers`，
事件迴圈完全是空閒的，玩家一點都不會被拖到。

**案例 1（舊）**：`/api/admin/stats` 曾 15 秒 —— 實測是 `listUsers` 循序掃 50 頁 HTTPS（**I/O**），
掃描期間**事件迴圈最大延遲僅 1.09ms**。

**案例 2（2026-08-30，我又犯了同一個錯）**：看到
`/api/admin/firebase/users-all` **15.7 秒／1.24 MB**，我跟站長說了兩句話，**兩句都錯**：
- ✗「這是漏掉的**第 6 個無上限 Firestore 讀取**」
  → **錯**。它是 **Firebase Auth 的 `listUsers`**，**不是 Firestore 讀取、不吃 Firestore 讀取額度**。
- ✗「15 秒會佔住事件迴圈 ⇒ 拖累錦標賽」
  → **錯**。那 15 秒幾乎全是 `await` 網路 I/O，事件迴圈實測 **max 1.7 ms**，**從來不會擋錦標賽**。

⭐ **通則 A：看到 `/api/...firebase/...` 不要假設是 Firestore —— 先讀那支 handler 的實作。**
⭐ **通則 B：要主張「阻塞」，必須拿出事件迴圈延遲的實測值**（`monitorEventLoopDelay` /
   `setInterval` 漂移量測），不可以從「耗時很久」推論。

**案例 3（2026-10-01，正面案例）**：每分鐘 :16 秒的卡頓，站長同意後對正式 node 做 80 秒 CPU 取樣
（SIGUSR1 開本機 inspector，先存檔再非同步關閉），抓到 `/api/tournament/bracket` 快取過期時 `TMATCH.find` 沒 projection、
解整份對戰紀錄的 BSON（0.6 秒），且大廳輪詢同步到同一秒。修法：projection＋in-flight 合併（server patch v1.52）。

### ⭐ 502 的分佈 ≠ 流量的分佈
502 樣本偏錦標賽時段，但**實際流量 94% 是休閒對戰** ⇒ 要減量就砍休閒。

### ⭐ null 結果要連同「測試當下的情境」一起記
長輪詢「開關無差異」是在**沒有壅塞時**測的 ⇒ **不可外推到壅塞情境**。
（站長 2026-10-01 裁定：長輪詢維持關閉，不要再提案。）

### ⭐ 指紋次數上升，先問「是不是能報的人變多了」
看趨勢前先做**分母校正**。曾誤以為 300→407 是惡化，校正後其實是每人 2.08→0.74 遞減。
同理：「99.2% 回報來自舊版」是**異常回報**的分佈（舊版判準寬、報得多）；
看無偏的**②-d 健康對照組**才知道實情（44 筆裡 35 筆是最新版）。

### ⭐ 數字也會說謊（連子代理回報的都是）
曾收到「126~184ms/token」，獨立審查實測是 **0.05~0.16ms**（差三個數量級）。
⇒ **效能數字必須附量測腳本與量測對象的 sha**，否則審查者一律自行實測。
⇒ 沙盒 CPU 約比 VM 慢 10 倍（且 VM 是 ARM）⇒ 要換算。
⇒ 2026-10-01 fable 審查說「SW 預快取鍵對不上 ⇒ 卡包每次回源」只對一半：實測執行期會寫入、第二次 0 請求；真正的損失是 install 白抓。**子代理結論一律自己補做正反兩面的實測。**

### ⭐⭐ 否定型驗證必須配「真的觸發得了」的正對照
把 log 改成「只記慢請求」後，**正對照連續失敗兩次**：
用 `curl --limit-rate` 拉 7.9KB 與 217KB 的檔案**都測不出慢請求**
—— 檔案太小，kernel socket 送出緩衝區一口氣收下，**nginx 根本沒有等待**。
改用 **5MB 音樂檔**才逼出 `$request_time 2.593`。
- ⚠ **「過濾後沒東西」與「過濾器壞掉」長得一模一樣。**
- ⚠ 設計正對照要問：**我這個手段真的會讓被測系統進入那個狀態嗎？**
- ⚠ `nginx -s reload` 後**舊 worker 用舊設定把在途請求做完** ⇒ log 殘留 reload 當秒的紀錄，
  **那不是過濾失效**；只看 reload 之後新發的請求。

### ⭐ 提議壓縮／快取優化前，先量「玩家實際收到什麼」
CDN 可能早就做完了（Cloudflare 已經給玩家 Brotli）。

---

## ⭐ VM 健康基準值（2026-08-30 實測，日後直接拿來對照）

```
本機探針      34,566 筆／24 小時，每筆 0.001~0.004 秒，**零筆超過 1 秒**
最慢的探針    0.53 秒
load average  0.79 / 0.56 / 0.48        （4 核 ⇒ 使用率約 20%）
nginx 慢請求  整天只有 41 筆；最慢的前四名**全部是 admin 端點**
玩家的 PUT    1.4~1.8 秒，但其中「等 node」只有 0.008 秒 ⇒ 又是玩家上行
cloudflared   since 2026-08-22 08:06:09 UTC（沒有重連）
```

⭐⭐ **單一判準：`srv`（node 在 Express 裡待了多久）** ——
全程 **1~2 ms ＝ 伺服器清白**，剩下的時間都在 node 外面（上行／CDN／隧道）。
⚠ 玩家 PUT 慢而 `等node` 極短 ⇒ **玩家上行**（已定案，見長期記憶 v6.245/246），不要重推。

---

# ⭐⭐ Firestore 讀取額度的真兇型態（2026-08-30 實案，v6.272/6.273）

站長的 Firestore 讀取**天天 45,000~48,000**（免費額度 50,000），快要爆掉。

⚠⚠ **我第一輪估「玩家端 1,500~2,500/日」，差了 20 倍**（Fable 也一起估錯）。

## ⭐ 真兇＝**每次頁面 mount 的固定讀取**（不是對戰、不是熱門功能）

| 讀取 | 觸發時機 | 成本 |
|---|---|---|
| `config/homeChangelog` `getDoc` | **每次首頁 mount**，**不分匿名/登入** | 1 讀／次 |
| `users/{uid}/decks` `getDocs` | **每次進 `/decks`**，**含匿名** | **N 副＝N 讀** |

⚠⚠ **`config/homeChangelog` 用 REST 實查回 404 ＝ 那份文件根本不存在。**
全站每天花上萬次讀取，去確認一個不存在的東西。
（Firestore 的「文件不存在」**照樣計 1 次讀取**。）

## ⭐⭐ 通則：估「每次 X」的成本，一定要先找出「X 每天發生幾次」的**站內錨點**

**關鍵錨點**：`src/lib/tracking.ts` 的註解記載
「每 page load 一發 `setDoc`，當時寫入量 **2.7 萬/日**」
⇒ **全站每天約 2~3 萬次頁面載入**。

⭐ **反推比正推可靠**：與其從「我猜有多少人用這個功能」正推，
不如找一個**已知量**（寫入量、tracking 數、流量錨點）反推出「每天發生幾次」。
**先找錨點，再乘。沒有錨點就不要報數字。**

結果：**92 讀 → 4 讀**（單次頁面路徑）。

## ⭐ 證明「線上到底跑的是哪一份程式」——直接 curl 線上 bundle 找字串

```
curl 線上 chunk → grep 關鍵字串計次
www.ptcg-tw-sim.com/game 的 chunk：onSnapshot ×0、firestore ×0、/api/rooms ×10
⇒ 正式站的房間確實走 Oracle（不是 Firestore）
```
⭐ 比讀 repo 原始碼可靠（repo 可能有死碼、也可能還沒部署）。

## ⭐ Firestore 官方計費規則（`https://cloud.google.com/firestore/pricing`）

- `count()` 聚合：**每 1000 個索引項算 1 次讀取**（很便宜，可用來取代抓全部再 `.length`）。
- ⚠⚠ **offset 分頁：每一個被跳過的文件都算一次讀取**
  ⇒ **Firestore 絕不可以照 Mongo 那樣用 skip/offset 分頁**，要用 cursor（`startAfter`）。
- `onSnapshot`：**每次結果集有文件新增或更新都算一次讀取**（不是只算第一次）。
- 文件不存在的 `getDoc` 也算 1 次讀取。

## ⭐⭐⭐ Firestore 讀取歸因（2026-12-09 實證，v6.710／v6.711）

- **「用量洞察」「查詢洞察」只看得到伺服器端（Admin SDK）**；玩家瀏覽器的 getDoc／getDocs 走監聽通道，官方明寫不列入。洞察 3,411 讀 vs 總量 4.6 萬 ⇒ 差額全在玩家端。
- **最有力的證據是發版日對齊**：GCP Firestore「用量」頁 → 讀取作業 → 最近 30 天每日總計（每天台灣 16:00 重設）。11/17（v6.657 上線）從 2 萬跳到 4.5～5.9 萬 ⇒ 直接 diff 那一版。
- 監控頁依 API 方法分：BatchGetDocuments 全天不停＝伺服器 `doc().get()` 輪詢；Key Visualizer 鍵範圍擠成一列，分不出集合。
- 查詢洞察列伺服器查詢形狀與讀取作業數（例：feedbacks LIMIT 2000 每 6 小時 3 次）。
- 網址：`console.cloud.google.com/firestore/databases/-default-/{usage,query-insights,monitoring,key-visualizer}?authuser=2&project=ptcg-tw-sim`。
- 修法原則：伺服器固定輪詢改單一 onSnapshot（＋每 6 小時重建）；後台統計改 count()；明細用游標分頁（不可 offset）；玩家端「沒變就不重拉」的前提要確認**每個進入點都寫得出那個前提**（v6.657 的歸屬紀錄只有牌組頁寫，對戰頁永遠整批重讀）。
- ⚠ **firestore.rules 可能與正式站不一致**（站長會直接在 Console 改）：改 rules 前先逐行比對 Console 規則頁（`console.firebase.google.com/u/2/project/ptcg-tw-sim/firestore/databases/-default-/security/rules`；Monaco 的 JS 讀取被擋，用捲動＋get_page_text）。rules 要站長在 Console 發布，bat 不會帶上。

---

## 三支儀器（不必守在電腦前）

**1. `X-Srv-Ms`** — node 內部耗時，離峰基準 **0.2~5ms**
```bash
curl -s -D - -o /dev/null http://127.0.0.1:80/api/tournament/event | grep -i x-srv-ms
```
玩家的 `wire` 減去它 ＝ **node 外面**的時間。

**2. nginx `$request_time` log** → `/var/log/nginx/ptcg-time.log`（現在只記 >1 秒）
格式 `$time_iso8601 $request_time $upstream_response_time $status $request_uri`
⚠⚠ **記 UTC，台灣要 +8（台灣 21:00 ＝ log 的 13:00）**。

**3. 自動本機探針**（cron 每分鐘、`flock -n` 防重疊、`curl --max-time 10`）
`/opt/ptcg/selfprobe.sh` → `/var/log/ptcg-selfprobe.log`，每 15 秒一筆，**離峰基準約 0.001 秒**。
負載 4 req/分（尖峰流量的 0.06%）、170KB/天。
⚠ **cron 週期性任務一定要 `flock -n` ＋ curl `--max-time`** —— 否則站台出事時請求卡住，
cron 會愈積愈多支，正好在最脆弱的時候雪上加霜。
拆除：`sudo crontab -l | grep -v selfprobe | sudo crontab -`

**一鍵報告**：`E:\ptcg-tw-sim\oracle-admin\dump-perf.bat`（ssh 跑 `/opt/ptcg/perf-report.sh`）
**玩家端**：`oracle-admin/dump-monitor.bat` → `E:\ptcg-tw-sim\tournament-dumps\`（⚠ 含玩家 email）

**判讀**：nginx 與探針在尖峰仍 0.00X 秒 ⇒ **在 cloudflared／Cloudflare／公網**；跳到秒級 ⇒ **在我們機器裡**。
⚠ 判讀 dump 的 RTT／延遲欄位前，**先做上面的四道分層檢定**。

---

## 診斷指令備忘

```bash
ss -tan | awk 'NR>1{print $1}' | sort | uniq -c | sort -rn      # 連線狀態
curl -s http://169.254.169.254/opc/v1/instance/ | grep -i shape; nproc
ls -lt /opt/ptcg/api/server.js.bak.* | grep Aug                  # 部署史（⚠ head/tail 會切掉關鍵區間）
sudo journalctl -u cloudflared --since "<日期>" | grep -iE "register|reconnect|err" | tail -30
```
⚠ cloudflared log 的 `context canceled` / `canceled by remote code 0` ＝**玩家關頁面**，不是故障。

---

## ⚠⚠ 給站長的指令要「可貼、單行、可還原」

站長用**遠端控制**操作 VM ⇒ **貼多行指令時換行會被吃掉**（兩行黏一起、靜默不執行），
而且**無法把終端機輸出複製出來**。

1. **一次給一行**，每步附「預期輸出」。
2. 長輸出 ⇒ `<指令> > /opt/ptcg/web/<亂數>.txt 2>&1`，我用 web fetch 讀
   `https://www.ptcg-tw-sim.com/<亂數>.txt`，**看完立刻請他 `sudo rm`**。
   ⚠ 只放時間數字與路徑，**不放帳號密碼／token**。
3. ⚠ `sed` 不要用複雜樣式（容易被貼歪而靜默不匹配）⇒ **用行號定位**，
   **先只印出結果給他確認**，確認對了才給套用指令。
4. ⚠ **他貼設定檔前要提醒遮掉憑證**（曾整串印出 cloudflared 的 `--token`）。
5. ⚠⚠ **Windows 的 `.bat` 必須是 CRLF 行尾**。用 Write 工具寫出來是 LF，
   cmd 會把行拆錯，症狀是莫名的「`'某某' 不是內部或外部命令`」。
   確認：`file xxx.bat` 要看到 `with CRLF line terminators`；
   產生：bash 的 `printf '...\r\n...' > file.bat`。
   ⚠ cmd 對 `=`、`|`、引號解析脆弱 ⇒ **模仿 `oracle-admin/redeploy-oracle.bat` 的寫法**，不要自創複雜一行式。
6. SSH：`ssh -i ssh-key-2026-02-11.key ubuntu@140.245.109.103`
   ⚠ 金鑰不在 repo 內；`~/Downloads` 那把權限被 Windows 擋住無法用。
   ⭐ **2026-12-11 站長授權 Claude 直連**：從站長電腦的 Windows-MCP PowerShell 跑
   `ssh -i D:\ai\ssh-key-2026-02-11.key -o BatchMode=yes -o ConnectTimeout=10 ubuntu@140.245.109.103 "指令"`。
   - 可直接做：唯讀檢查（查核腳本、`bash -lc 'pm2 ls'`、log、索引、慢請求、`cat /opt/ptcg/web/site-version.txt`、`grep -o 'v2\.0[0-9]' /opt/ptcg/api/server.js`）。
   - 要先問站長：重啟 pm2、改 nginx／cloudflared、寫資料庫、建索引、刪資料。部署 bat 仍由站長自己跑。
   - 只用 `-i` 指向金鑰：不讀、不複製、不貼出金鑰內容，不在 D:\ai 做別的事（這是「不得讀 D:\ai」規則的唯一例外）。
   - pm2 在非互動 ssh 找不到 ⇒ 用 `bash -lc 'pm2 ls'`。

### ⭐ 回報「指標變差」給站長時的措辭紀律
站長會**立刻緊張並要求馬上處理**。所以：
- **未經四道分層檢定，不要把「疑似共享路徑問題」說出口。**
- 先講「還在分層比對，**先不要動任何設定**」，再給結論。
- 結論要同時附上**分層內部的逐日數字**與 **slow-rtt 率**，不要只給中位數。

---

## 交付紀律

- ⚠ **絕不執行 `git status` / `git add` / `git commit`**（mount 的 `.git/index` 已損壞）→ Python git plumbing。
  （2026-10 起主流程是雲端 `/tmp/ptcgclone` 做好 commit → git bundle → leon-pc fetch／merge --ff-only／push，見 `ptcg-bundle-handoff`。）
- ⚠ BASE 必須是**寫出來的 sha**，禁 `HEAD:`；推完後每個後續 patch 的 BASE 都是剛推的那個 sha。
- ⚠ 大檔（`server_admin_patch.js`、`+page.svelte`、`effects.ts`、`engine.ts`、`admin.html`）
  一律 `git cat-file -p <BASE>:<path>` 重建，**禁用 Edit 工具**。
- ⚠ 守衛必須 **HEAD-FAIL** ＋ **正對照** ＋ **突變測試**，且**斷言到行為層**，禁「只驗字串存在」。
  ⚠ 「因為程式碼區塊不存在所以紅」是**很弱的 HEAD-FAIL**，接近安慰劑。
  ⚠⚠ **守衛不可以 pin 死版本號**（「首頁第一則必須是 v6.2XX」「BASE_SHA ＝某版」）——
  那一版被取代後就不再守任何東西。詳見 `ptcg-push` skill 的「過期的版本 pin」。
- ⚠ push 前跑**完整全套**（`scripts/run-tests.mjs`，見 `ptcg-full-suite`）；`tsc` 新 TS2304 必須 0。
- ⚠ 驗綠燈**只看 GitHub API 的 `conclusion`**（build 與 deploy 兩個 job），**絕不看時長**。
- ⚠ 站長要求：**重大改版**才請 Fable 獨立審查；審查者**一律自行查證**。
- 部署對照以 `ptcg-server-admin-change` 為準：`redeploy-oracle.bat`＝玩家前端；`update-tournament.bat`＝錦標賽伺服器 patch。**全部由站長自己跑。**
- 卡圖縮圖 repo 的推送由 AI 在 leon-pc 代做（`E:\ptcg-tw-sim-img`），不需要站長跑 bat；GitHub Pages 自動部署。