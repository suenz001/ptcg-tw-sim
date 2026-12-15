---
name: "ptcg-guard-hygiene"
description: "每次要為 ptcg-tw-sim 寫守衛、寫突變測試、做跨卡/跨規則收斂，或補一個卡包的新卡時使用。收錄守衛假綠的四種型態、突變測試的紀律、補卡的完整流程（先看卡圖確認 H/I/J、新卡包偵測、ex 進化來源、四支守衛的定點數字與卡圖縮圖），以及 device_bash 掛掉時的 PowerShell 操作手冊。"
---

# PTCG 守衛衛生與收斂紀律

姊妹篇：repo 根的 **`IRON_RULES.md`**、skill **`ptcg-push`**（部署）、**`ptcg-card-audit`**（找 bug）、
**`ptcg-vm-infra`**（線上環境與效能）。本篇補的是**「守衛本身是不是安慰劑」**與**收斂的副作用**。

**思考過程與註解一律繁體中文。數字一律現查（Rule 46），禁憑印象、禁抄上一版。**

---

## ⭐⭐⭐ 守衛假綠的四種型態（v6.390/v6.391 一次踩到全部四種）

### 型態一：定位用的字串取法本身就是壞的

```js
const style = src.slice(src.indexOf('<' + 'style'));   // ⛔
const style = src.slice(src.lastIndexOf('<' + 'style')); // ✅
```

`src/routes/game/+page.svelte` 的 `<svelte:head>` 裡有一段 `{@html '…'}` **注入樣式**，
那個開頭字面排在真標籤**之前**。用 `indexOf` 會從那裡開始切
⇒ 中間 4,900 行的 markup／JS 被當成 CSS 餵進 parser（實測多出 **3,668 條垃圾規則**），
**而且不會報錯**。

⚠⚠ 更糟的是：當時那支守衛的「解析出 > 3000 條規則」下限，**正好是靠這些垃圾才過得了**
（修好後真 CSS 只有 1,637 條）。也就是說「修對反而被罰」。

**檢查表**：任何用 `indexOf` / `lastIndexOf` / `slice` 定位區塊的守衛，都要問：
1. 這個字面在檔案裡出現幾次？（現查，不要猜）
2. 取到的區塊放進 fail-closed 檢查會不會過？
   （正確切出來的樣式區塊裡**不可能**再有一個結束標籤 —— 有就是切歪了）
3. 依賴這個區塊的「數量下限」是不是用垃圾湊出來的？

⭐ 同型實例（v6.464）：用 `/<img\b[^>]*?>/` 擷取 `<img>` 標籤，遇到屬性裡的 `onpointerenter={(e)=>…}` 會在 `=>` 的 `>` 提早截斷
⇒ 52 個標籤只數到 48 個，而且被截掉的那幾個的接線檢查**直接漏掉**。改用 `/<img\b(?:=>|[^>])*>/`，並補「拿掉一個 use:retryImg 必須被抓到」的掃描器正對照。

### 型態二：恆真式（條件永遠成立）

```js
// ⛔ C1 已經斷言「BASE 沒有群組規則」⇒ 下面的「來源紅」對 11 個情境必定全中 ⇒ reds >= 11 恆真
for (…) { if (高度不同) reds++; if (來源不是群組規則) reds++; }
chk('BASE 全部不成立', reds >= SCENES.length);

// ✅ 拆成分項，而且其中一項要是**正對照**
chk('來源必須 11/11 紅', sourceReds === SCENES.length);
chk('高度必須 0/11 紅（本版不准改到任何高度）', heightReds === 0);
```

判準：**把這條斷言的左右兩邊寫下來，問「有沒有可能不成立」**。答不出具體的反例就是恆真式。
⭐ 正對照也一樣：`ok(typeof 20083 !== 'string')` 這種「餵字面量給 typeof」的正對照是恆真式 —— **正對照必須呼叫與正式斷言同一支判準函式**（v6.616 D6 的 `badId`、完整性守衛的 `unruledFaces`）。

### 型態三：死契約（比錯東西，永遠綠）

```js
// ⛔ decls 存的是**值**（'60vh'），不是 'max-height:60vh'
chk('不可以寫死高度', !/max-height:\s*[\d.]+vh/.test(decls['max-height']?.value));
// ✅ 正面表列
chk('高度只能來自變數', /^var\(\s*--scroll-list-max\b/.test(decls['max-height']?.value));
```

⭐ **死契約只有突變測試抓得到**。這一條是突變測試 M3 抓出來的。
⭐ 同型（v6.616）：守衛建卡池時先 `String(c.id)` 再比 ⇒ 卡檔裡的 id 被寫成數字也照樣綠（前端卻查不到那張卡）。**型別本身要對原物件斷言**。

### 型態四：兩個分支必有一個是死的

```js
// ⛔ 同一次 applyAction 不可能同時「開了 picker（能量還是 6）」又「能量少 1」
chk('要丟 1 個能量', r.pend !== null || r.atkEnergy === 5);
// ✅ 先現查走的是哪一條路徑，然後寫成確定的期望值
chk('能量 6 → 5，且沒有留下 pendingSelection', r.atkEnergy === 5 && r.pend === null);
```

---

## ⭐⭐ fail-closed 一定要**真的**走得到那個檢查點

```js
// matchOne 在「最右複合選擇器不 match」時就提早 return -1，
// 祖先端的 null 檢查（element selector／邏輯偽類）根本走不到 ⇒ fail-open。
matchOne(t, { self: new Set(), ancestors: [], media: [] })   // ⛔ 永遠 -1
matchOne(t, { self: 最右那些 class, ancestors: [], media: [] }) // ✅ 流程走得完
```

⭐ 通則：**寫完 fail-closed 的探測，要先確認它在「現況」下真的會走到那個 return null**。
方法：故意塞一條不支援的形態進去，看它紅不紅（突變測試 M15 就是幹這個的）。

⚠ 另一半：收集到的 unsupported 要**過濾成「可能影響這個元素的」**，否則整份 CSS 裡
一堆 `.bench-slot img{max-height:…}` 都會被收進來 ⇒ 那條斷言變成「永遠紅」。
判準：最右複合選擇器的 class 全都在 `ctx.self` 裡才算數。

---

## ⭐⭐⭐ 突變測試的紀律

### ⛔⛔ 絕不可以與全套測試並行

突變測試會**暫時改壞**受測檔案（`+page.svelte`、`effects.ts`、卡表…）。
如果同時在跑 `npm test`，其他守衛會讀到壞掉的檔案 ⇒ **一整輪結果全部作廢**。
v6.390 就是這樣白跑了一輪 34 分鐘，而且差點把 9 支假紅當成真問題去修。
⚠ 同理：全套在跑的時候**不要同時跑 Playwright 量測或 vite build**（CPU 被搶 ⇒ 好幾支 120 秒 TIMEOUT 假紅，單獨重跑都綠）。
⚠ 全套跑的時候**也不要改工作樹**再拿舊結果去推；改了就停掉重跑。停全套用 `kill $(pgrep -f "^node scripts/run-tests.mjs")`
（`pkill -f` 會殺到自己的 shell，exit 144）。雲端容器可能中途被回收，等很久時先 `pgrep` 確認 runner 還活著。
⚠ 全套負載下的已知偶發紅：test-v6370、test-v6371、test-v6172（TIMEOUT）、test-evolve-iid-regression —— 單獨重跑綠才算數。

### 必備的四件事

1. **process 級還原**：`process.on('exit', restore)` ＋ `process.on('SIGINT', …)`。
   只有 `try/finally` 的話，Ctrl-C 會留下壞掉的檔案，而且下一支守衛會莫名其妙地紅。
2. **還原檢查**：跑完逐位元比對所有受測檔案，再跑一次守衛確認回綠。
3. **錨點要綁唯一鍵**：
   ```js
   // ⛔ 「將這隻寶可夢恢復「10」HP。」站上有 7 個既有 key，會改到別張卡
   s.replace('將這隻寶可夢恢復「10」HP。', '…')
   // ✅ 綁 id
   s.replace(/("id": "19720"[\s\S]{0,1200}?"effect": ")[^"]*(")/, '$1…$2')
   ```
4. **「突變沒命中錨點」要報 ❌**，不可以靜默跳過 —— 否則守衛看起來有守、其實沒突變。
   ⚠ JSON 快照的突變用「讀成物件 → 改指定鍵 → 寫回」，不要用字串取代第一個出現處（v6.616 「把能量回收改名」第一次就改到別的地方，突變沒命中卻看起來像存活）。

### 負對照（不得誤紅）的探針要挑對

```js
// ⛔ 這個探針會讓「現查條數」正當地翻紅 ⇒ 假的誤紅
'.__probe__{ max-height:33vh; overflow-y:auto; }'
// ✅ 真的與契約無關
'.__probe__{ color:#fff; }'
```

### 多檔突變

判準有一半在 lib 裡的話，**只突變資料檔守不到 lib 的退化**。
把 `FILES = { P: 受測檔, L: lib }` 一起備份／還原，並補「把 lib 改回舊寫法」的突變。

---

## ⭐⭐ 補卡會用意想不到的方式弄紅舊守衛（v6.616 一次四支以上）

- **現查挑 fixture 的守衛會挑到新卡**：test-v6348 的靶是「第一張 HP≥200 的基礎寶可夢」，被新補的萊希拉姆ex 20084（HP 230）搶到，
  B4 累計 240 打倒它 ⇒ 前置條件改成 HP>240（Rule 40：意圖不變，把前置條件寫對）。挑 fixture 時就要寫「足以撐過本守衛所有傷害」的條件。
- 釘張數的快照（test-v6232、test-v6241 ⑨）、「既有逐字等於 BASE」（test-v6615、test-v6391 E4b）、整檔位元組釘（test-v6609 P 的 effects.ts）
  ⇒ 本版出一張還原表（例 `scripts/lib/revert-v6616-svi-mp.mjs`：changelog 三檔＋effects.ts 位元組還原，外加 `revertV6616Index`／`revertV6616Map`
  資料層還原與 `V6616_MP_IDS`／`V6616_SVI_IDS` 單一來源），舊守衛先套它再比；changelog 部分接進 `revert-v6609-changelog` 與 test-v6610 `rdP`（最新一版最先還原）。
- lint 類：test-v6251 lint B 會抓名稱含 Basic 的新函式（例 `discardBasicEnergyToBenchPost`）⇒ 白名單寫明「基本**能量**」。
- `test-evolution-chain-integrity` F（同名寶可夢跨印刷 stage／evolvesFrom 一致）紅了 ⇒ **先看卡圖**，九成是新資料錯（v6.616 超能豔鴕），不是守衛錯。

## ⭐⭐ 整檔／整區「逐位元等於 BASE」的守衛遇到本版的全版面改動

test-v6441（藍桌墊）、test-v6293（對戰版面分支）、test-v6439（/cards 頁）這類守衛會「剝哨兵＋套還原表」後要求逐位元等於某個舊 BASE（Rule 40：保留原意，不放寬）。
- 本版改動**在哨兵外**：照各守衛原本的 LATER／還原鏈加條目（每條恰命中 1 次）。
- 本版改動**跨進哨兵內**（例如 v6.464 把藍桌墊哨兵裡的 `<img>` 也改成縮圖）：放進 LATER 會因為哨兵先被剝掉而命中 0 次 ⇒
  要在**剝除之前**先把整檔還原成上一版。v6.464 的作法：共用表 `scripts/lib/revert-v6464-thumbs.mjs`（`V6464_GAME_PAIRS`／`V6464_CARDS_PAIRS`／`revertPairs`），三支守衛共用（Rule 38）。
  ⚠ 那張表是 **v6.463 的快照**，之後版本的改動**不要**加進去；需要時另開同型的一張。
- 還原對一律用工具產生：difflib 對「上一版 blob vs 工作樹」逐 hunk 取最小唯一上下文，**當場驗證依序套用後逐位元等於上一版**才寫進守衛。
  ⚠ 改了對外 changelog 用詞（例如審查後改字）就要**重產**還原表並重新驗證。

---

## ⭐⭐⭐ 收斂（群組化）的副作用：**新加的每一個屬性**（IRON_RULES Rule 49）

把 N 條規則併成一條群組規則時，風險**不在「值算錯」，而在「多給了一個屬性」**。

v6.390 把 7 個可捲清單併起來，順手加了 `min-height:0`（那 7 個 class 原本都沒有）。
兩條「刻意保留為不捲」的覆寫只蓋了 `max-height` 與 `overflow` ⇒ `min-height` 留在 `0`。
`.retreat-grid` 在手機直式是 `.selection-modal`（flex column）的**直接子元素**，
被壓縮後 `overflow-y:visible` 讓內容溢出蓋到 sticky 的 `.sel-footer`
＝ **v5.299 修掉的玩家回報會回來**。

**檢查表**：群組規則的**每一個宣告** × 既有的**每一條覆寫** ⇒ 那條覆寫有沒有蓋到這個宣告？
沒蓋到 ⇒ 那個元素會拿到群組規則的值，而它原本是沒有這個屬性的。

⚠ 守衛必須**逐屬性**算 computed，不能只算「主角那一個」。
v6.390 的守衛只算了 `max-height`／`overflow-y`，11 個情境全綠，`min-height` 的回歸一條都沒守到。

⚠ 另一個容易漏的：`touch-action:pan-y` **不含 pinch-zoom** ⇒ 整格都是卡圖的清單會失去雙指縮放。
要保留縮放就寫 `touch-action: pan-y pinch-zoom`。

---

## ⭐⭐⭐ `ATTACK_PRE` 的 key **沒有印刷維度**

key 是「卡名｜招式名」。同名同招出第二種印刷時：

- 寫死傷害的註冊（例如 `SELF_DISCARD_UNITS_BATCH` 的第 3 欄）**會打壞其中一版**。
- 正解是走 `faceAttackDamage` / `faceAttackEffect` 印刷閘（讀出招那張卡自己的卡面）。

**補卡時必查**（一支腳本就好）：
```js
// 對每張新卡的每個招式，找站上同名同招、但 damage 或 effect 不同的既有卡
// 有 ⇒ 必須實跑證明引擎讀的是自己的卡面，不能只看守衛綠
```
實例：M-P 的 `皮卡丘ex｜十萬伏特` 是 200＋丟光能量，MC 版是 120 無效果；
`皮卡丘ex｜打雷` M-P 200 vs SVM 220。兩者都走印刷閘 ⇒ 實跑確認各自 200／200。
⭐ 新卡面的招式若與既有卡**逐字相同**，就指向既有中央 helper（v6.616 svi_wave1.ts：coinStatusPost／chooseOppPokemonDamage／coinHeadsMultiplyPre／defIsExPre／discardOppActiveEnergyPost）；
既有實作若是某張卡內嵌的匿名函式，先抽成中央 helper（例 `discardBasicEnergyToBenchPost(label)`），並用 BASE 引擎對原卡做 log／pending 逐字零回歸比對。

---

## ⭐⭐ 補一個卡包／補漏收印刷的完整流程

### ⭐⭐⭐ 0. 先看卡圖，官網 detail 頁的欄位不可盡信（IRON_RULES Rule 90，v6.616）

站長：「只有h i j標要收 收之前，先確認是不是h i j標！ 這是最基本的」。
- 官網把**舊商品裡的重印**標成「現在還能用的標記」，不是卡上印的：S4a 阿球顯示 I、AS5D 觀光客顯示 J（實為 D）、
  AC1a 能量再利用顯示 I（實印 A）、SVI 訓練家顯示 I／J（實印 G）、基本能量顯示 J（卡上無標記）。
  官方「標準」篩選（`list/?regulation=1`）用的是同一份資料，一樣不可信。
- 其他欄位也錯過：SVI 超能豔鴕 11317 官網「基礎」→ 卡圖「1階進化 從飄飄雛進化」；SVI 密勒頓 11313 官網弱點【火】→ 卡圖【鬥】。
- ⇒ **收不收看卡圖左下角的標記**；站上沒有的新卡面再逐張核 HP／屬性／階段與進化來源／招式名稱費用傷害效果／弱點／抵抗／撤退。
  做法：`imageUrl` 下載（curl 加 UA）→ PIL 裁切（標記約 y 0.92～0.98、x 0～0.45；階段在左上角）→ 拼成 4～5 欄的圖 → Read 看。
- 收錄範圍（站長裁定）：只收印 H／I／J 的；同名同卡面重印不另收；舊譯名／附角色名（老大的指令（赤日）、寶可齒輪3.0…）視為重印；
  只差一個字的官方筆誤不收（謝米 #10749）；朱紫戰術牌組 SVT* 不收；已退標的不管。
- `test-evolution-chain-integrity` F 比官網單一欄位可靠 —— 它紅了先看卡圖。

### ⭐⭐ 0b. 新卡包偵測（v6.616）

- `node scripts/refresh-official-set-manifest.mjs --write --delay 300`（約 8～10 分鐘）除了站上卡包，還讀官方檢索頁的**商品清單**
  （`input.expansionCode`；代號大小寫不敏感，svhk＝SVHK），未收錄商品用 `regulation=1` 列卡、逐張比對重印。
- 重印判準**只有一份**：`scripts/lib/official-reprint-match.mjs` 的 `findSameFace`（寶可夢比階段／HP／屬性／弱點／抵抗／撤退／招式名稱費用傷害效果／特性；
  訓練家與能量比名稱與種類；名稱去空白與【】、**不去括號**；evolvesFrom 與 tags 刻意不比，parseCard 單張讀不準）。
- 快照 `scripts/data/official-set-manifest.json`：
  - `products[code]` = `{label, covered, standardCount, reprintOf: {官方id: {site, name}}, newFaces}`
  - `productsNotCollected[code]` = `{reason, ruledAt, ruledNewFaces}` —— **reason 只寫站長原話＋可驗證的實測事實，不可以替站長下結論**（審查 P1 實例）；
    站長還沒表態的卡不能寫成「站長裁定」，先問；`ruledNewFaces` 釘住裁定當時的卡面，之後同商品多出的新卡面照樣紅。
  - `printedMarkOverrides[id]` = `{name, officialMark, printed, verifiedAt, note}`：官網標 H／I／J、卡圖印的不是（人工看圖），refresh 原樣保留。
- 離線守衛 `test-official-set-completeness` ②③ 檢查這三者（含正對照，共用同一支 `unruledFaces`／`findSameFace`）。
- 新卡包的發售日：官網商品分頁 `/tw/card-search/?pageNo=N` 的 `<time class="relaseDate" datetime="MM-DD-YYYY">`；index.json 填對 releaseDate，卡牌資料庫選單就會依發售日排（`src/lib/cards/set-order.ts`）。

1. **現查差集**：`E:\ptcg-tw-sim-local\__m6a\manifest_full.json`（官方快照；2026-10-01 起 `__m6a/` 已搬出 repo）vs `static/cards/*.json`。
   重抓快照：`node scripts/refresh-official-set-manifest.mjs --write`。
2. **抓卡面**：`scripts/scrape/scrape-set.js <代號> --delay 450`（整包），或 `scripts/scrape/parse-card.js` ＋ `fetch-card.js`，
   自己寫迴圈時加 **delay 450ms** 與 **重試**（官方站會偶發 502）。
3. **分標**：站長規則「只處理 H／I／J，G 標不在標準賽範圍」⇒ 抓回來先看 `regulationMark` 分佈，**再用卡圖逐張確認**（第 0 步）。
   ⚠ 官方 detail 頁給的 `setCode` 是 `M-P`，站上卡表是**按標拆檔**的 `M-P-J` ⇒ 必須改寫。
3b. ⭐⭐⭐ **進化來源 `evolvesFrom`：ex 不是從同名的非 ex 卡進化**（站長多次提醒「你會弄錯」的老錯）
   - ex 是**平行**的一張卡，和同名非 ex 卡**同一階**，從**前一階**進化：
     `魔幻假面喵ex`（2 階）← `蒂蕾喵`（1 階），**不是** ← `魔幻假面喵`；
     `索羅亞克ex`（1 階）← `索羅亞`（基礎），**不是** ← `索羅亞克`；
     `伊布ex`（基礎）**沒有** `evolvesFrom`。超級進化同理：`超級耿鬼ex`（2 階）← `鬼斯通`。
   - ⚠ 官網 detail 頁的文字**沒有**「從XX進化」（印在卡圖上）；要讀 detail 頁「**進化**」面板的整條進化鏈（get_page_text 讀得到），
     或看卡圖左上角（最可靠）。**不可以**從卡名去掉「ex」推出來，也不可以抄同名非 ex 卡的 `evolvesFrom` 以外的推論。
   - 欄位慣例：ex 卡 `subtype: "ex"`、`stage: "Basic"/"Stage1"/"Stage2"`；非 ex 進化卡 `subtype` 與 `stage` 同為 `"Stage1"/"Stage2"`。
     化石進化的 1 階（始祖小鳥、原蓋海龜…）`evolvesFrom` 是同名的**訓練家卡**（陳舊的○○化石）。
   - 填錯的後果：牌組裡放了同名非 ex 卡就能直接進化上去、正確的前一階反而不能進化（引擎進化判定讀 `evolvesFrom`）。
   - **【已有守衛】** `scripts/test-evolves-from-integrity.mjs`（在 `npm test` 鏈裡）：H/I/J 的 1／2 階一定有來源、基礎一定沒有、
     來源剛好低一階（化石 ← 訓練家卡）、ex 不可從「去掉 ex（與『超級』）後的同名卡」進化。補完卡先單獨跑它與 `test-evolution-chain-integrity`。
4. **併進卡表**：
   ⚠⚠⚠ **卡片 `id` 一律是字串**（v6.616 第一版 M-P 17 張寫成數字 ⇒ 前端 `pool.set(c.id)` 存數字 key、查卡一律 `String(cardId)`
   ⇒ 牌組有它就判「還沒載入」一直全量重載；守衛因為先 `String()` 再比而沒抓到＝安慰劑。test-v6616 D6 掃全卡庫型別）。
   ⚠ 各檔縮排不同（現查）：MT*／M-P-I／SVI 縮排 2、M-P-J 與 index.json 縮排 1，皆無檔尾換行；manifest 縮排 1＋檔尾換行。
   ⚠ 改單張卡的欄位時保住原本的鍵順序（刪鍵、加鍵都會讓 diff 變醜，也可能被位元組守衛抓到）。
   ⚠⚠ **寫回之前先做空操作自證** —— 把讀進來的物件原樣序列化，必須與原文**逐位元相同**。
   用 `JSON.stringify(x, null, 2) + '\n'` 套在縮排 1 的檔案會把整檔重排 ⇒ diff 幾萬行、review 完全失效。
5. **`static/card-set-map.json`**：⚠ 它是 **Python `json.dumps` 風格的單行**
   （`{"9758": "SV5K", …}`，冒號與逗號後各一個空格），而且**鍵的順序不是數值升序**。
   ⇒ 讀取用 `JSON.parse`，**寫入一律走文字層追加**（JS 物件的整數型鍵會被自動排序 ⇒ 整檔重排）。
6. **`static/cards/index.json`**：`cardCount` / `count` / `supertypeCounts` 現查重算；新卡包加在最後（`code`、`name` 照官網原文、`regulationMark`、`releaseDate`、`coverImageUrl`、`scrapedAt`）。
7. **四支守衛的定點數字**（不改就會紅）：
   | 守衛 | 守什麼 |
   |---|---|
   | `test-v6193` | index.json 與檔案同步、手工欄位沒被重生洗掉 |
   | `test-v6194` | 對玩家的張數 ＝ 資料層 − 下架卡 |
   | `test-v6232` | index.json 定點數字 ＝ 實際檔案（v6.616 起 M-P-I／M-P-J 都是自洽＋下限） |
   | `test-v6241` ⑨ | 跨版本校驗和（既有卡包的張數沒被動到） |
   ⭐ **前三支照 Rule 40 收斂成結構判準**（現查推導 ＋「只准增加」下限），不要再寫死數字。
   ⭐ 第四支語意就是跨版本釘住 ⇒ 只更新數字，而「既有 N 筆逐字未動」改由
   **新版守衛的 BASE blob 逐字比對**接手（`JSON.stringify(head.slice(0, base.length)) === JSON.stringify(base)`）。
8. **`test-v6272` 的 `PREV_ALLOWED`**：`assert.deepStrictEqual(diff.sort(), PREV_ALLOWED)` 是**嚴格相等**
   ⇒ 新檔要 `git add` 進 index（`git diff --name-only` 只看 tracked；症狀：清單看起來全對卻紅），
   而且要插在**排序後**的正確位置（`'static/cards/M-P-J.json'` 排在 `'MF.json'` **之前**：`-` 0x2D < `F` 0x46）。
   ⭐ `python3 scripts/bump-version.py spec.json` 會依 spec 的 `allowed` 自動處理（每版只留最近 12 版歷史）。
9. **全覆蓋斷言**（不要只守本版登記的那幾招）：
   對新卡的**每一個** attack —— 有 effect ⇒ key 必須在 `ATTACK_PRE`/`ATTACK_POST` 裡；訓練家 ⇒ `TRAINER_EFFECTS` 裡；
   已註冊且卡面與既有印刷不同 ⇒ 實跑證明讀的是自己的卡面。
   ⚠ 沒有這一條的話，「其餘 N 張零程式碼」永遠只是註解裡的宣稱。
   ⚠ 新卡包也要逐欄（含 `tags`）跟同名既有印刷比對（v6.615 漏 ACE SPEC tags ⇒ 一副 1 張限制失效）。
10. ⭐ **卡圖縮圖（v6.464 起）**：新卡上線後，**由 AI 自己**在站長電腦跑（站長 2026-11-22 授權，鐵律 Rule 93；細節見 skill ptcg-new-set-release 第 7 節）
    `python scripts\gen-card-thumbs.py --out E:\ptcg-tw-sim-img`（冪等，只抓缺的、寫 `_failed.txt`；主工作樹只能讀，卡表未更新就用 `git show origin/main:` 抽到 `E:\ptcg-tw-sim-local\` 再跑），
    再到 `E:\ptcg-tw-sim-img` 具名列檔 `git add --pathspec-from-file=<清單>` → commit → push（GitHub Pages 自動上線）。
    沒跑也不會破圖（`img-retry` 會 0 延遲改官方原圖），只是新卡少了加速。
    ⚠ 新卡的 imageUrl 若不是 `asia.pokemon-card.com/(tw|hk)/card-img/*.png`，縮圖不適用（前端原樣用官方網址）；
    要擴充格式就**同時**改 `src/lib/cards/thumb.ts` 的 `THUMB_PATTERN` 與產生器的 `THUMB_RE`（test-v6464 B1 逐字比對）。
11. **部署（站長自己跑）**：卡庫有變動 ⇒ 先 `update-tournament.bat`（重建錦標賽卡池）再 `redeploy-oracle.bat`，最後縮圖。

---

## ⭐⭐ `device_bash` 掛掉時的 PowerShell 操作手冊

`sandbox-helper: no Plan9 drive shares mounted` ⇒ 改用 `mcp__remote-devices__Windows-MCP__PowerShell`。

- **每個指令開頭**加 `$OutputEncoding=[Console]::OutputEncoding=[System.Text.Encoding]::UTF8;`
  （不加就是中文亂碼）。讀檔一律 `Get-Content -Encoding UTF8`。
- **工具的 timeout 實測上限約 60 秒**（`timeout` 參數給再大也一樣）
  ⇒ 長工作用 `Start-Process cmd.exe /c "… > log.txt 2>&1" -WindowStyle Hidden` 背景跑，再輪詢 log。
  （例：縮圖產生 5221 張約 50 分鐘、縮圖 repo 推送 290MB 約 5 分鐘，都是這樣跑。Python 背景跑時設 `$env:PYTHONIOENCODING='utf-8'`。）
- **引號地獄**：`node -e "…"` 含引號會被 PowerShell 解析壞 ⇒ **一律寫成 .mjs 檔再跑**。
- **`device_commit_files` 有快取**：同一個 `stagedPath` 第二次 commit **不會覆蓋**（`force:true` 也沒用）
  ⇒ 改檔重送一律**換 stagedPath 檔名**（`x.mjs` → `x-r2.mjs`）。
  ⚠ 症狀是「我明明改好了，跑出來還是舊行為」—— 先 `Select-String` 驗一下檔案內容。
- **不可以印 `package.json` 的 `scripts.test`**（700+ 段的超長單行會炸 context）。
- `git status` 預設會列幾百個未追蹤檔 ⇒ 一律加 `--porcelain -uno`。
- ⚠ `git push` 在 PowerShell 裡會因為 git 把進度寫到 stderr 而回 exit 1 —— 
  **看 `main -> main` 那一行判斷成功**，不要看 exit code。
- ⚠ `Get-Process` 的 `CreationDate`/`StartTime` **不可靠**（實測會顯示成別的進程的時間）
  ⇒ 不要從時間戳推論「這支跑了多久」；要看命令列就用
  `Get-CimInstance Win32_Process -Filter "Name='node.exe'"`。

### ⭐⭐ 舊守衛「抽原文實跑」的地雷（鐵律 Rule 98，v6.726）

- `src/lib/game/oracle-client.ts` **不可多 import**：test-v6245／v6246／v6392 把整檔轉成 CJS 實跑，新 import 會變 `require` 炸掉；test-v6217 抽 `oracleListRoomsCombined` 原文只注入 `oracleApi`。新功能由新模組載入時掛到 `globalThis`（例 `__ptcgRoomInviteHook`），oracle-client 讀掛勾；新守衛補「沒多 import」「掛勾就是本尊」。
- 位元組釘還原鏈：`python3 /tmp/gen715.py <repo> <BASE> scripts/lib/revert-vNNNN-xxx.mjs NNNN <上一版>`；上一版 `revertVxxxxIfPresent` 開頭先呼叫新版；test-v6265 F4d（oracle-client）與 test-v6371 探針 prelude 一起接。**改過 src 就重產還原表**。
- 樣式區塊一律 `styleBlockOf()`（scripts/lib/svelte-style-block.mjs），`lastIndexOf('<style')` 會被 test-v6392 擋。
- Svelte 5 `{@const}` 只能是 `{#each}`／`{#if}` 等區塊的直接子節點。
- 對外 changelog 不用第二人稱「你」（test-changelog-size-and-archive ⑫）；bump 時 test-v6272 `PREV_ALLOWED` 要含三個 `static/changelog*.html`，並把 bump 填的 wip sha 換回上一版 sha。
- 要停掉全套重跑：TaskStop → 改完 commit／amend → `rm -rf 沙盒` → **再** `git worktree prune` → 重跑（順序反了 run-tests 會因殘留 worktree 登記失敗）。
- 在 worktree 跑 git 加 `-c gc.auto=0`（審查子代理跑 `git log -S` 曾觸發背景打包）。

### 跑全套測試

雲端 `/tmp/ptcgclone`（或其 worktree）：先 commit，再 `rm -rf /tmp/sb && git worktree prune && node scripts/run-tests.mjs --workers 3 --sandbox-root /tmp/sb`（背景跑、寫 log），約 25～31 分鐘；
沙盒沒有 build/ ⇒ 用到 Playwright 的守衛（`grep -l PTCG_ACCEPTANCE_BUILD scripts/test-*.mjs` ＋ test-v6612）會 SHALLOW-SKIP，全套後要 `npx vite build` 再逐支單跑（build 完成看 `✔ done`，不要用 grep "error" 判斷）。
`test-evolve-iid-regression` 在沙盒常 TIMEOUT，要單獨跑（1000 seeds 通過）。詳見 `ptcg-full-suite`。
站長電腦：同一支 `scripts/run-tests.mjs`（**不要**直接 `npm test`）。

---

## ⭐ 註解不是安全區（IRON_RULES Rule 47／48）

這個 repo 有大量守衛是**用字串位置定位**的，所以：

- Svelte 註解裡不可以寫 `{#if` / `{#each` / `{#await` 的字面（`test-v6107` 數 depth 會永遠不歸零）。
- CSS／Svelte 註解裡不可以寫樣式或腳本標籤的開頭字面
  （7 支守衛用 `lastIndexOf` 取樣式區塊，註解裡出現一次就會把起點往後推，**7 支一起翻紅**，
   而且訊息全是「抽不到 CSS 規則」，看起來像 CSS 壞了）。
- 要在註解裡提到它們，就寫「樣式區塊」「條件區塊」這種**中文描述**。
- 原始碼裡不要留零寬字元的字面（regex 一律寫 `\u200b` 這種跳脫）。

---

## ⭐ 送審給獨立審查者時要附什麼

審查者在容器裡看不到站長的機器 ⇒ 先把材料 stage 出來（雲端 worktree 則直接給 repo 路徑與 BASE／HEAD sha）：

1. **diff**（⚠ 排除 `package.json` —— test chain 是 700+ 段的單行，diff 會印兩次共 60KB）
2. 新增／改動的守衛與 lib 全文
3. **卡面原始資料**（抓回來的 JSON）—— 沒有這個，審查者無法查證「helper 選對了沒」
4. 明確告訴它：**只准讀檔、不准碰 device 工具、不准跑測試**（全套可能正在跑）；git 指令加 `-c gc.auto=0`，**不要用 `git log -S`**（會觸發 auto gc）。
5. 附上站長原話清單，請它檢查快照／紀錄裡有沒有「替站長下結論」的文字。

⭐ 審查者的結論**一律自行查證**。v6.391 的三個 🔴 裡：
兩個成立（`min-height` 回歸、`indexOf` 假標籤），一個實跑後降級為 🟡（多印刷風險現況沒踩到）。
2026-10-01 fable 5.1 的效能審查 8 項裡，第 1 項（SW 預快取鍵）實測後修正為「install 白工」而非「每次回源」；第 3 項（/match/enter 附盤面）評估後因遮蔽邏輯分歧風險不做。
v6.616 Opus 審查兩個 P1 都成立（M-P 17 張 id 是數字、SVTM 裁定理由替站長下結論）；修完一定要複審。