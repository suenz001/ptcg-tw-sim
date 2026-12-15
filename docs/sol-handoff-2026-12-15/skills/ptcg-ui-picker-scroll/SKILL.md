---
name: "ptcg-ui-picker-scroll"
description: "ptcg-tw-sim 對戰頁選擇視窗（picker）與全站彈出視窗的版面規格、捲動規則、手機背景捲動鎖、iPhone 動態島安全區與 ✕ 返回判準、Playwright 量測做法；改任何視窗外觀、按鈕列、捲動行為、手機頁首或關閉／返回按鈕時使用。"
---

# 選擇視窗與彈出視窗：規格、捲動、量測

適用 ptcg-tw-sim（E:\ptcg-tw-sim）。手機版面沒被要求就不要動；站長定的規則逐字遵守。

## 規格只寫在哨兵區塊（src/routes/game/+page.svelte）
- 桌機 `/* >>> v6449-picker-shell */`：尺寸 token `--pk-s/m/l` = 480／760／960、卡圖 `--pk-card` 96（牌庫全覽 72）、85dvh 視窗內捲、按鈕列黏底、次要在左主要在右、遮罩 .82。
- 手機直式 `/* >>> v6450-picker-sheet */`（最後一個 `@media (max-width: 600px) and (orientation: portrait)` 區塊尾端）：底部 sheet 100vw／85dvh、只有 sheet 捲、一列 卡片 4／寶可夢 3／牌庫全覽 5、按鈕等寬 ≥44px、footer 吃安全區。
- **不可以新增 `@media`**（媒體查詢數量被守衛釘住）。新版桌墊主題在 `v6441-blue-css` 第 13 節，用 `.battle-root:has(.playmat.layout-blue)`，選擇器拆開寫、**不用 `:is()`**（test-v6441 範圍檢查以逗號切）。動了非藍桌墊區塊後，test-v6441 的 LATER 清單用 `/tmp/pw/regen_later.py` 重產。
- 攻擊前數字／是否視窗有「取消出招」（只清 preAttackDiscard，不送動作），在最左、與「否」之間留空。

## 捲動規則（站長 2026-09-30）
- 桌機對戰頁選擇視窗：**滑鼠停在卡片區滾動只捲卡片，移到卡片區外面才捲得動整個視窗**。所有清單走群組規則 `.scroll-list, .sel-grid, .full-deck-list, .retreat-grid … { min-height:0; overflow-y:auto; overscroll-behavior:contain; max-height:var(--scroll-list-max) }`；調高度只改 `--scroll-list-max`，個別 class 不可再寫 max-height／overflow-y（會把群組規則蓋成死碼）。守衛 test-v6457 D4。
- 非對戰頁（首頁／卡牌資料庫／牌組編輯／牌組公布欄）的全畫面遮罩一律 `use:pageScrollLock`（`src/lib/page-scroll-lock.ts`），一個 action 兩套規則：
  - 手機（`(hover: none) and (pointer: coarse)`）v6.457：開著就整頁鎖死——body fixed＋top 負捲動量、引用計數（視窗上疊放大圖）、解鎖捲回原位。
  - 桌機 v6.458 站長裁定「**外面才捲整頁**」：掛 wheel 攔截，判準唯一一份 `shouldBlockWheel`——滑鼠在視窗**裡面**只捲裡面捲得動的東西，全都捲不動（內容不夠長／已到底）就擋，**絕不**捲到後面；在**外面**（遮罩本身、或標 `data-scroll-outside` 的透明背景鈕）照捲整頁；Ctrl＋滾輪不擋。
  - 遮罩裡另有「點了會關」的透明背景元素時一定要標 `data-scroll-outside`（例：牌組編輯戰績視窗 `.ds-backdrop`）。
  - 可捲內容區加 `overscroll-behavior: contain`。**禁止各頁自己改 body.style.position、自己攔 wheel**。對戰頁手機直式另有 `body.mp-locked`，不要混用。
- 動到 /decks 桌機 CSS 會讓 test-v6213 的桌機指紋紅、動到 /cards 會讓 test-v6439 逐位元比對紅 ⇒ 依 IRON_RULES Rule 40 在守衛裡登記本版改動、逐字還原後比對（鎖不變鬆），不要直接換指紋。首頁 test-home-layout-switch 要求 `.modalInner {` 後第一行是 `background: #fff`。

## ⭐⭐⭐ iPhone 動態島／瀏海（安全區）與 ✕ 返回（v6.618，IRON_RULES Rule 91）
站長 2026-11-02：「手機版，單卡頁的圖片顯示上方部分太多，導致會被iphone動態島擋住(或是被模糊處理)，也沒有X的關閉按鈕返回原本的卡變瀏覽頁面，請參考卡片檢視的頁面的做法」。

### 安全區
- 只讀 `var(--safe-top／--safe-bottom／--safe-left／--safe-right, 0px)`（唯一來源 `src/routes/+layout.svelte`，test-v6187）；**不寫 `env(safe-area-inset-*)`**。
- app.html 是 `viewport-fit=cover`＋`black-translucent` ⇒ 從主畫面開啟時內容延伸到狀態列底下。**頁首、貼頂的 fixed／sticky 元素都要自己讓開**：`padding-top: calc(16px + var(--safe-top, 0px))`、`top: calc(var(--safe-top, 0px) + 8px)`、`right: calc(var(--safe-right, 0px) + 10px)`。新頁面順手檢查頁首。
- /cards 卡片視窗的做法：遮罩 `padding-top/bottom: calc(var(--safe-*) + 1rem)`、`.modalInner` 的 `max-height` 用 dvh 扣掉安全區與內距、`.close` 是 sticky 的 2.8rem 圓鈕（v6.598）。

### 只給手機的東西：不要只靠 `html:not([data-ui-wide])`
- `data-ui-wide`（≥1024 網頁版）是 layout 掛載後由 `trackWideAttr` 寫上 ⇒ **桌機 hydrate 前會先套到手機前綴規則**。只改顏色的規則（v6498 哨兵）看不出來；**會改版面的規則會跳版**（v6.618 第一版：桌機頁首 16px→24px，SEO 頁 CLS，審查 P3-1）。
- 正解：讓位寫在**基底規則**（網頁版 `@media (min-width:1024px)` 本來就覆寫；桌機 `--safe-top` 是 0）。
- 只給手機的元素（✕）：`onMount` 後依 `matchMedia(WIDE_QUERY)`（`$lib/site-theme`，斷點只有一份）決定 `showClose`；連動的讓位用 `class:has-close={showClose}`。⇒ 預渲染 HTML 在桌機不會閃。
- 頁面樣式的位置限制：單卡頁新規則若含 `--ui-*` 要放在桌機 `@media` 區塊**之後**（test-v6475 S7）；v6498 哨兵區塊只准顏色宣告；不新增 `@media`。

### ✕／「關閉回到上一頁」判準（`$lib/cards/card-page.ts`）
- `cardPagePrevUrl({type, fromHref}, referrer, kept)`：整頁載入（afterNavigate `type:'enter'`、from 為 null）用 `document.referrer`；站內用戶端導航用 `nav.from`（referrer 不會更新）；**popstate 一律用 kept**——倒退回本頁時 `nav.from` 是「剛離開、排在後面的那一頁」。
  - 踩過：直接進單卡頁 → 點麵包屑到 /cards → 返回 → ✕ ⇒ 被當成「上一頁是 /cards」而 `history.back()`，**直接離開網站**（審查 P2-1）。
  - kept 來自頁面的 `export const snapshot = { capture: () => prevUrl, restore: (v) => {...} }`；kit 在 afterNavigate **之前**還原（client.js restore_snapshot → after_navigate_callbacks），Svelte 5 runes 元件的 `export const` 讀得到。
- `cardPageBackTarget`：上一頁是同站 `${base}/cards`（含 github.io base）且 `history.length > 1` ⇒ `history.back()`（保留卡包／篩選／捲動／視窗）；其餘一律 `goto(${base}/cards?set=代號)`。不要猜。
- /cards 的 `.modalInner` 會 `stopPropagation` ⇒ 視窗裡的連結 kit 攔截不到 ⇒ **整頁導航** ⇒ 走 referrer。
- ⚠ 正式站 Referrer-Policy 未查證；若 no-referrer 只會退化成 goto 卡包列表。

### 驗收
- 測試站 github.io 的 migration／beta 橫幅沒讓開安全區、而且會蓋在頁面 fixed ✕ 上 ⇒ **頁首外觀請站長在正式站驗收，回報時主動提醒**。

## CSS 坑（踩過的）
- Svelte 特異度：`.btn-act.secondary` 是 (0,3,0)，單一 class 覆寫會輸 ⇒ 寫滿 `.btn-act.secondary.pre-attack-cancel`。
- flex 彈簧 `::before` 會先吃光剩餘空間，`margin-right:auto` 變死宣告 ⇒ `.sel-footer:has(> .x)::before{order:-2}`。
- 負 margin-bottom 會縮內容區（按鈕列蓋到說明）⇒ `.selection-modal:has(> .sel-footer){padding-bottom:0}`。
- flex-basis 0 的等寬按鈕，1px 框線不均分 ⇒ 主按鈕補透明 1px 框。
- `max-height` 預設是 content-box，內距＋框線會超出 ⇒ `box-sizing:border-box`。
- 被 `.dragged` 的遮罩要透明且 `pointer-events:none`；Svelte 會刪掉以 `.dragged` 開頭的規則 ⇒ 寫出祖先。
- 手機前綴 `:global(html:not([data-ui-wide]))` 的規則特異度 (0,3,1) 高於桌機 `@media` 裡的單 class ⇒ hydrate 前會蓋過桌機規則（見上）。

## 量測（版面判準一律實際量）
- 字串判準只當輔助；fable 複審抓到的三個缺口（間距死宣告、拖開透明被蓋、content-box 超出）字串守衛全部守不到。
- 對戰頁 CSS：`scripts/lib/zoom-modal-fixture.mjs` 的 `extractCss`＋`pageHtml` 做 fixture，量 getBoundingClientRect／computed style，HEAD-FAIL 量測也對上一版。
- 中央模組行為：esbuild 把 `page-scroll-lock.ts` 打成 IIFE（globalName）塞進 fixture 頁面，直接呼叫 action 再量；一定要有正對照（destroy 之後同動作會捲）。
- 守衛載入 TS 純函式：esbuild `stdin: { contents, resolveDir: <原目錄>, loader: 'ts' }`，**不要在 `src/` 底下寫暫存檔**（全套平行跑時別的守衛會掃到）。
- 手機捲動：用 CDP `Input.dispatchTouchEvent`（touchStart → 多次 touchMove → touchEnd）真手指拖曳；`synthesizeScrollGesture` 在 headless 不會捲。拖完等慣性停下（約 1 秒）再讀位置。量「背景第一列的畫面位置」比量 scrollY 準（body fixed 時 scrollY 會變 0）。
- 桌機滾輪：`page.mouse.move` 到點上再 `page.mouse.wheel`；先用 elementFromPoint 確認點到的是想要的元素（黏底按鈕列常蓋住格子下緣）。
- ⭐ **模擬 iPhone 動態島**：Chromium 的 `env()` 永遠是 0 ⇒ 覆寫全站唯一來源 `--safe-top`。
  - ⛔ `addInitScript(() => document.documentElement.appendChild(style))` **不會生效**（v6.618 第一張截圖就沒讓位，差點以為重現不了）。
  - ✅ `addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const st = document.createElement('style'); st.textContent = 'html:root{--safe-top:59px !important}'; document.head.appendChild(st); }))`，**先 `getComputedStyle(document.documentElement).getPropertyValue('--safe-top')` 確認是 59px 再截圖**。
  - iPhone 15：viewport 393×852、安全區 59px、島體約 top 11px、126×37（截圖時可畫黑色圓角方塊與紅色虛線標示）。
  - 網頁版的 SiteTopBar 自己也讀 `--safe-top` ⇒ 比較「有無安全區」時量**相對於 `main`** 的位置。
  - 判斷「✕ 壓到文字」用 `Range.selectNodeContents(el).getClientRects()` 取文字框；區塊元素 rect 含讓位 padding 會誤判。
  - 返回流程用真瀏覽器跑：卡片視窗 →「📄 單卡頁」→ ✕ 要回到 `?set=…&card=…` 且視窗打開；直接進入 → ✕ 到 `?set=…`；直接進入 → 點麵包屑 → `goBack()` → ✕ 要到 `?set=…`（沒修時會退到 about:blank）。
- 真頁面重現：ptcgdev 起 `npx vite dev --host 127.0.0.1 --port 5173`（setsid nohup，第一次編譯要等），卡牌資料庫單包網址 `/cards?set=M6`；跑全套前先 `pkill -f "[v]ite dev"`。雲端也可以 `npx vite build` 後用靜態伺服器服務 build/（Playwright 腳本要放在 repo 目錄內才找得到 playwright 模組；`waitUntil:'domcontentloaded'` 再等選擇器，networkidle 會逾時）。
- 雲端跑 PW 守衛：`PW_EXECUTABLE=/opt/pw-browsers/chromium-1194/chrome-linux/chrome`；此時 test-v6297／v6303／v6304（與 v6370 A5）在 v6.447 原版就紅（瀏覽器版本差），不是改壞；沒設時它們 ENV-SKIP。
- 每條判準逐一突變確認會紅，再加正對照（沒修時量得到問題）。

## 流程雜項
- `scripts/bump-version.py` 會自己把 spec 的 `test` 加進 package.json 測試鏈，**不要再手動加**（v6.618 重複登記）。

## 參考守衛
test-v6449-picker-desktop-shell、test-v6450-picker-mobile-sheet、test-v6453-picker-measure、test-v6454-review-fixes、test-v6455-review-followups、test-v6457-page-scroll-lock、test-v6458-desktop-wheel-outside、test-v6598-mobile-modal-top、test-v6618-card-page-mobile-close。IRON_RULES Rule 74、76、91 有同內容。