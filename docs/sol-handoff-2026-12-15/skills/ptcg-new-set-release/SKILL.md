---
name: "ptcg-new-set-release"
description: "ptcg-tw-sim 新擴充包上架（例：2026-12-04 波導探求者 M7）時的完整流程：偵測、爬蟲暫存、資料檢查、看卡圖核標記、併表、官方判例、分批實裝、驗收部署。"
---

# 新擴充包上架流程（ptcg-tw-sim）

站長原話（2026-11-07）：「務必抓取推出的新卡和卡包，並且完成卡牌功能實裝，並符合官方的規則與判例，降低錯誤」。
思考、註解、回報一律繁體中文。卡片事實**只用台灣官方中文卡面**（static/cards，或官網 detail 頁抓回來的暫存檔）；日文／外部 wiki 只能拿來「預習有哪些機制」，不可當實裝依據。
姊妹 skill：ptcg-guard-hygiene（補卡細節與守衛紀律）、ptcg-card-audit（找 bug）、ptcg-rulings-first（規則先查判例）、ptcg-engine-change-wiring（改引擎）、ptcg-full-suite、ptcg-version-review、ptcg-push／ptcg-bundle-handoff。

工具都在 `scripts/new-set/`（v6.632 建立、拿 M6／M6a 演練過）。工具只讀、不改卡表；`.new-set/` 是暫存資料夾（已在 .gitignore）。

---

## 0. 發售前

- 官網消息頁（asia.pokemon-card.com/tw/info/）確認發售日與商品代號（M7＝波導探求者，2026-12-04 五）。
- `node scripts/refresh-official-set-manifest.mjs`（不加 --write 只看報告）：官方商品清單出現新代號就代表卡片檢索已上架。
- 預習官網專頁公開的卡與機制（例：名字有 Z 的超級進化 ex）。⚠ 只是預習，實裝一律等台灣卡面。

## 1. 抓卡到暫存（不要直接寫 static/cards）

```
node scripts/scrape/scrape-set.js M7 --out .new-set/M7 --delay 450
```
- 官網偶發 502／429 會自動退避重試；最後印「N ok, M failed」，failed 不是 0 就用 `--resume` 補抓。
- 打錯參數會直接中止（fail-closed）。

## 2. 資料檢查（⛔ 全部處理完才往下）

```
node scripts/new-set/audit-new-set.mjs M7 --staging .new-set/M7/M7.json --md .new-set/M7/audit.md
```
- **A1 新的規則標記（例如 K）⇒ 立刻停下來問站長**。站上只維護 H／I／J；新標記收不收、要不要加進標準賽是站長的決定，不可自己改 regulation.js。
- A2 id 一律字串、不可撞站上 id。A3 進化：1／2 階一定有來源、階段剛好差 1、**ex 從前一階進化，不從同名非 ex**（站長多次提醒）。A4 兩張合一（collectorNumber 有逗號）要拆 `<id>-1` 右半（自造 id 不可是純數字）。A5 欄位完整（訓練家卡面在 rulesText；特性在 abilities[].effect）。A6 超級進化 ex（含 Zex／Xex）列出來核對。A7 收錄編號缺號要確認是刻意不收還是漏抓。

## 3. 看卡圖核對（只在混標商品才做）

站長（2026-11-07）：「卡圖對照圖 如果是波導探求者這類擴充包的新卡，就不用比對版本了，避免浪費ai token，一定都是J標不會錯，比較需要比對的是舊卡或是戰術牌組那種混了很多標的卡在一起的才有需要比對」
- **全新擴充包（例：波導探求者）⇒ 跳過這一步**，不拼對照圖、不看卡圖核標記；其他欄位照第 2 步 audit 檢查。
- **舊卡補漏、重印、戰術牌組等混了很多標記的商品 ⇒ 才看**（鐵律 Rule 90：官網欄位不可盡信），而且只拼要看的那幾張：
```
python3 scripts/new-set/mark-montage.py .new-set/<代號>/<代號>.json .new-set/<代號>/montage --only-ids 1,2,3
```
- 逐張 Read 產出的 PNG：每格上方是「資料寫的標記／階段」，下面是卡圖實印的。不一樣＝官網欄位錯，以卡圖為準（printedMarkOverrides）。`_failed.txt` 有東西＝那幾張還沒核對。
- 進化來源對照官網 detail 頁「進化」面板（parse-card.js 讀層級，不是取前一個名字）；audit A3 已會擋 ex 從同名非 ex 進化。

## 4. 併表

照 skill ptcg-guard-hygiene「補一個卡包」第 4～8 點做：寫回前空操作自證格式、card-set-map.json 走文字層追加、index.json 外科式插入（releaseDate 填官網發售日，卡包選單依它排序）、regulation.js 與 src/lib/cards/regulation.ts 各加一行（標記經站長確認後）、四支定點守衛與 test-v6272 PREV_ALLOWED。
併完再跑一次 audit（不帶 --staging）與 `node scripts/test-evolves-from-integrity.mjs`、`node scripts/test-evolution-chain-integrity.mjs`。

## 5. 官方判例

```
node scripts/new-set/fetch-official-qa.mjs --set M7 --write
```
- ⚠ 官網判例**列表翻頁會重疊**（2026-11-07 實測：全列表 1164 筆只有 1124 筆不重複，重翻也一樣）⇒ 工具改用卡名逐一查；報告裡「可能不完整」的卡名要到官網手動確認。
- 每一條都用 applyAction 實跑比對（範本：scripts/test-v6632-m6a-official-qa.mjs，含 HEAD-FAIL 子行程跑 BASE 引擎）。規則書 PTCG RULES/PTCG_RULES.md 沒收錄的要補。
- **發售後官方會陸續補判例**（M6a 9/16 發售，判例 10 月才出）⇒ 發售後 2～6 週內定期重跑，看「新出現」。

## 6. 分批實裝

- audit B 段的「待實裝」就是清單。順序：①卡面與既有卡逐字相同（範本）→ ②新機制。
- ⚠ 範本可能本身是錯的（v6.064 好啦魷｜拍落照抄錯範本）：audit 會標「範本 N 個、K 種不同寫法」，寫法不一致時先找裁定紀錄、挑有註解說明的那份，必要時先收斂既有卡。
- ⛔ B2 同名同招不同卡面 ⇒ 必須走 faceAttackDamage／faceAttackEffect 印刷閘並實跑兩張；B3／B4 同名特性／訓練家不同卡面 ⇒ 以名稱為 key 的既有效果會直接套錯，先處理。
- ⚠ 主動特性以**卡名**為 key 註冊（regA／regAByName）：卡面跟舊卡一模一樣的新卡也**不會自動生效**，要為新卡名另外註冊（audit B3 會列「主動特性未註冊」）。
- 新機制先查判例（ptcg-rulings-first）；卡面有歧義問站長，不自己猜。
- 未實裝的物品／支援者／道具會自動 fail-closed；競技場要登記 PENDING_STADIUMS。不可以讓卡打得出來卻沒效果（silent stub）。
- 每批：HEAD-FAIL＋正對照守衛（正對照挑「已驗證正確」的既有卡）、harness＋免疫網、`node scripts/coverage-unimplemented.mjs` 招式未實裝要回到 0。
- 超級進化 Z ex：中央 isMegaExCard（卡名以「超級」開頭＋subtype ex）已涵蓋 Zex／Xex（test-v6632-new-set-kit D 組），卡面寫「超級進化寶可夢ex」的效果一律用它，不要用卡名 regex 自己判。
- 「只可依據某特性放置於場上」的卡（例：海豚俠ex｜全能靈魂）：從牌庫直接進化走中央 canDeckEvolveOnto、互換走 isAllPowerSoulBlocked（v6.632／v6.633）；新卡若有同型限制，一律接這兩支。

## 7. 驗收與部署

- 全套（ptcg-full-suite）、Opus 獨立審查（ptcg-version-review）、推送、CI 綠。
- 卡庫有變動時請站長依序跑：update-tournament.bat → redeploy-oracle.bat（AI 絕不代跑 bat）。
- ⭐ **新卡縮圖由 AI 自己做**（站長 2026-11-22 授權，鐵律 Rule 93）：推送後在站長電腦（Windows-MCP PowerShell）跑 `gen-card-thumbs.py` 並推縮圖 repo `E:\ptcg-tw-sim-img`，不再交給站長。
  - 主工作樹 `E:\ptcg-tw-sim` 只能讀（可 `git fetch`）；卡表還沒更新時用 `git show origin/main:<path>` 把腳本與新卡的 `static/cards/*.json` 抽到 `E:\ptcg-tw-sim-local\<暫存>` 再跑，接著用主工作樹卡表整個再跑一次補其他缺的（冪等）。
  - 長工作用 `Start-Process cmd.exe /c "… > log 2>&1"` 背景跑（工具 60 秒上限），檢查「失敗 0」與 `_failed.txt` 為空。
  - 縮圖 repo 具名列檔：`git ls-files --others --exclude-standard` 產清單（確認全是 `w450/*.webp`）→ `git add --pathspec-from-file=<清單>` → commit（寫張數）→ 背景 push，看 `HEAD -> main`；最後抽一張 `https://suenz001.github.io/ptcg-tw-sim-img/w450/<檔名>.webp` 確認 200。
  - 現況：admin 卡圖來源設官方原圖、縮圖是備用；仍要補齊，切回縮圖時新卡才不缺圖。

## 演練紀錄（2026-11-07，v6.632）

- M6 重爬 110 張與站上已修正資料逐欄位一致（只差兩張合一的右半）。
- 用 M6 進資料庫當天的 src 跑 audit：待實裝 83、自動生效 7；拍落那張會被標出寫法不一致。
- M6a 37 條判例 34 條一致、3 條不一致已修（借招自身條件減費、化隱 × 弱點倍率、整人變身排除全能靈魂）。