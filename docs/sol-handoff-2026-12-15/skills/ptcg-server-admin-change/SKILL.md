---
name: "ptcg-server-admin-change"
description: "改 ptcg-tw-sim 的 oracle-admin/server_admin_patch.js 或 admin.html（尤其錦標賽區塊的 28 把 sha 鎖）、或要告訴站長跑哪支 bat 時使用；部署 bat 對照以本支為準。"
---

# 改伺服器補丁／admin 頁的完整流程（server_admin_patch.js、admin.html）

權威來源：repo 根 `IRON_RULES.md` **Rule 67（部署 bat）／Rule 68（錦標賽區塊 28 把鎖）／Rule 80（admin 不寫對外 changelog）**。
**思考過程、註解、回報一律繁體中文。**

---

## ⭐⭐⭐ 零、admin 的改動不寫進對外 changelog（站長 2026-10-04）

- 站長：「有關於admin的任何功能更新，都不要寫在changelog中，這些事情不需要讓玩家知道」。
- ⭐⭐ **不公開 ≠ 不用寫紀錄**（站長 2026-12-25，鐵律 Rule 88 第 5 點）：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」。
  ⇒ 每次改伺服器或後台，都要在後台「更新紀錄」留一條白話說明：有升版 ⇒ spec 的 `title`、`body` 必填，升版工具自動寫進 `CL_ADMIN_ONLY_ENTRIES`；只更新伺服器、沒升前端版號 ⇒ 自己加一條（當時的前端版號、`dup:true`、標題註明 server vX）。守衛 test-v6763。
- 詳細內容寫 `docs/changelog-internal.md`（站長看不到這份，不能只寫這裡）。⭐ 2026-10-14 起站長再擴大：「admin的更新，與遊戲內容無關的更新就不用寫在changelog了」
  ⇒ 升版用 `python3 scripts/bump-version.py spec.json`，spec 加 `"hidden": true`：三個對外 changelog 檔都不動、test-v6264 pin 不前移，
  version.ts／SITE_VERSION_HINT／內部 changelog 照常。（舊作法「寫中性的內部維護字樣」作廢。）
- ⚠ hidden 版本若改了 `src/`、`static/`：verify-deploy ②③ 用 changelog 第一則版本判斷前端部署 ⇒ 會誤報「已部署」；
  bump 工具會印 WARNING，回報站長時寫「請以頁首版本號 vX 驗收」。
- 玩家端更新紀錄只顯示每版大標題（v6.567）；完整內容在 admin「📋 更新記錄」分頁。
- 已出版的條目要改寫 ⇒ `test-v6264` F1 的 `PUBLIC_REWORDS` 逐字登記「改寫後、改寫前」，且只在 BASE 仍是舊字樣時套用。
- bump spec 的 `allowed` 只列 `src/`、`static/`：`test-v6272` ⑩ 只比 `git diff -- src static`，列 `oracle-admin/admin.html` 會紅。

---

## ⭐⭐⭐ 一、部署 bat 的真相（以本支為準，覆蓋 ptcg-push 的舊對照）

| bat | 會不會先同步 GitHub | 上傳什麼 |
|---|---|---|
| `update-tournament.bat` | ✅ `git fetch origin` ＋ `git reset --hard origin/main` | server_admin_patch.js ＋ admin.html ＋ 引擎 bundle（重啟 pm2） |
| `update-admin-full.bat` | ❌ **完全沒有 git 指令** | 站長電腦 repo **現有**的 admin.html ＋ server_admin_patch.js |
| `redeploy-oracle.bat` | （另查） | 玩家前端（src/、static/） |

- ⚠⚠ 2026-09-23 事故：我 push admin v1.77 後站長跑 `update-admin-full.bat`，他本機 repo 還停在上一版 ⇒ 上傳舊檔 ⇒ 看不到按鈕。
- **站長裁定**：以後 admin-only／server-only 的版本一律請他跑 **`update-tournament.bat`**；玩家前端有改才另加 `redeploy-oracle.bat`。
  回報部署步驟時**不要再寫 update-admin-full.bat**。
- 站長說「看不到新功能」時，**先查再回答**：
  ```bash
  cd $HOME/mnt/ptcg-tw-sim && git log --oneline -1 HEAD; git ls-remote origin main
  grep -n "PTCG Oracle Admin v1" oracle-admin/admin.html | head -2
  grep -c "v150-daily-tournament" oracle-admin/server_admin_patch.js   # 換成本版的哨兵名
  ```
  - 本機 HEAD ≠ origin/main ⇒ 叫他跑 update-tournament.bat（它會自己同步）。
  - 版本對了但畫面沒變 ⇒ Ctrl+F5（admin.html 會被快取）。
  - 新面板若靠某支新端點的哨兵（例 `dailyApi:1`）才顯示 ⇒ 請他 F12 → Network 看那一筆的狀態碼（404＝補丁沒上／403＝權限／200＝前端問題）。
- 給步驟前先 `grep -niE "git |scp|pm2" oracle-admin/*.bat` 確認 bat 真的做那件事，不憑記憶。
- ⛔ 絕不代跑任何 bat（兩段式部署：AI 只 push，站長自己跑）。
- 伺服器改動（含已推送、尚未部署的）一律送獨立審查（站長 2026-10-03：「伺服器降載也要補審查」）；
  ⭐ 2026-10-06 起審查者一律 **Opus 5.5**（Agent model: "opus"），站長：「fable額度快用光了，請不要用fable審查」。

---

## ⭐⭐⭐ 二、錦標賽區塊的 28 把鎖（Rule 68）

錦標賽區塊 ＝ `TAIL_ANCHOR = "app.get('/api/tournament"` 到檔尾；第二把指紋從
`TEV_ANCHOR = "const TEVENTS = db.collection('tournamentEvents');"` 起算（sha ＋ JS 字串長度）。
18 支守衛內嵌這三個字面值（tail sha／tev sha／tev len），合計 28 把鎖；另有 revert-chain
`scripts/lib/tourn-revert-v6291 → 6292 → 6365 → 6381 → 6384 → v150 → … → v154`。

### 0. 先問：能不能放在 TAIL_ANCHOR **之前**？
v6.282 好友區塊就是插在第一支 `/api/tournament` 端點之前 ⇒ 一把鎖都不動。
只要不需要改到錦標賽區塊裡既有的一行，就優先這樣放（Express 端點註冊順序不影響不同路徑）。

### 1. 純新增 ⇒ 哨兵
```js
    // >>> v150-daily-tournament
    …
    // <<< v150-daily-tournament
    // 管理員：轉換賽事階段        ← 下一行直接接原本的內容
```
⚠ **收尾哨兵後面不可以多一個空行** —— 剝除 regex 會吃掉「`// <<< tag\n`」，多的空行留下來 ⇒ test-v6303 H3 逐位元比對紅。

### 2. 行內改動 ⇒ `scripts/lib/sap-revert-admin-vNNN.mjs`
```js
export const ADMIN_VNNN_INLINE_PAIRS = [[本版的樣子, 前版的樣子]];
export function revertAdminVNNN(src) { /* 每組命中 ≠ 1 就 assert throw */ }
```
接進 `test-v6303-ui-batch.mjs` H3 的還原鏈**最前面**（Rule 54 由新到舊）：
`revertV6381(revertAdminV146(revertCasualIdleV147(revertAdminV148(revertAdminVNNN(SAP_RAW)))))`。
原文用 python 從檔案精準切出來存檔，再 `json.dumps` 寫進 mjs，**不手打**（用 difflib 產生整份還原對、當場驗證能逐位元還原最穩）。

### 3. 新增 `scripts/lib/tourn-revert-vNNN.mjs`
- `revertVNNN(block)`：剝本版哨兵＋套 sap pairs（**直接 import sap 那一份的 pairs**，不抄第二份，Rule 38）；
  還原後斷言不再含本版痕跡；一處都沒還原到就 throw。
- `OLD_TAIL_SHA_V6384 = NEW_TAIL_SHA_V6384`（上一版的值）、`NEW_TAIL_SHA_VNNN`／`NEW_TEV_SHA_VNNN`／`NEW_TEV_LEN_VNNN`（先放 placeholder，腳本算好填入）。
- re-export：`TAIL_ANCHOR`、`TEV_ANCHOR`、`revertV6384`、`revertV6381`、`revertV6365`、`stripDeclaredBlocksNewerThan`、`OLD_*_V6365`。
- ⚠⚠ `revertToV6292`／`revertToV6291` **必須自己包一層**：`(b) => _toV6292(revertVNNN(b))`。直接 re-export 舊的 ⇒ test-v6381 C3 紅。
- 提供 `revertToV6365(b) = revertV6365(revertV6381(revertToV6384(b)))` —— test-v6379 D3 的豁免檢查要求 lib 檔內出現 `revertV6365(` 等字樣。

### 4. 五支消費者串上新的一節
test-v6276／test-v6291／test-v6292／test-v6303／test-v6381：
```js
import { revertVNNN, revertV6384 as _rv6384, revertV6381 as _rv6381, … } from './lib/tourn-revert-vNNN.mjs';
const revertV6384 = (b) => _rv6384(revertVNNN(b));   // ⭐鏈又長一節（既有呼叫點一個字都不必改）
```
用到 `NEW_*_V6384` 當「現行值」的地方改 import `NEW_*_VNNN as NEW_*_CUR`。
同步改：
- `test-v6292` 的 meta 斷言（檢查三支 import 路徑的字串）→ 新 lib 路徑。
- `test-v6379` D3：`OLD_VALUES` 加上一版的 tail／tev（它們現在是舊值）、`LIB_DECL` 加新 lib、`size === N+1`。
- 新端點用到的 helper 在舊 harness（v6276、v6291、v6188…）裡缺定義時，補替身。

### 5. 重釘 18 支守衛的字面值
```python
# 舊 tail／tev sha 全域替換；長度只換 `const (TOURN_LEN\w*|TEV_LEN\w*|NEW_TEV_LEN_VNNN) = 舊值`
```
算新值：
```js
const cur = src.replace(/\r\n/g,'\n');   // ⚠ 一律 LF
sha(cur.slice(cur.indexOf(TAIL_ANCHOR)))；const tev = cur.slice(cur.indexOf(TEV_ANCHOR))；sha(tev)、tev.length
```
（2026-10-03 v1.54 現行值：tail `64c15bd2…5a57`、tev `98679fb3…6aea46ff`、len 239306；以檔案實算為準。）

### 6. 新守衛的 D 組（照抄）
- D1 現行 ＝ 新值（tail／tev／len）
- D2 revertVNNN 後**逐位元**回上一版的值
- D3 自驗：把本版一個字元改掉 ⇒ D1 指紋對不上（非恆真）
- D4 上一版舊值在 scripts/ 下**零殘留**（還原鏈宣告端除外）
- D5 五支消費者都 import 新 lib 且呼叫 `revertVNNN(`

### 7. ⚠⚠ 每改一次錦標賽區塊就要重釘一次
審查者的建議、文案修正……**所有伺服器端改動全部做完才重釘**。本版重釘三次，白白多跑三輪全套。

### 8. 降載改動（只少做事、輸出逐位元不變）的證明法（v1.54）
- 把新舊兩版的同一段程式抽出來，接同一份假 DB 實跑，斷言回應逐欄位相同、查詢／計算次數新版較少。
- in-flight 合併：失敗時所有等待者一起 reject 且清掉在途旗標；合併鍵要涵蓋所有會影響輸出的維度；個人化欄位在合併段之外各自算。
- 依賴資料格式的前提（例 `/event` 用主鍵 `${eventId}__${uid}` 取報名）請站長在正式 DB 實查一次（見第七節指令）。

---

## 三、其他地雷（Rule 68 第 8 點）

- ⭐ **test-v6292 A4**（v6.566 踩過）：任何新的 `TROOMS`／`TMATCH`／`TREGS`… 寫入路徑都必須包在 `// >>> v6NNN-xxx` 哨兵內，
  而且 filter 要帶 CAS 條件（例：`{ _id, 'gameState.phase': { $ne: 'game-over' } }`），否則 A4 紅。
- ⭐ **test-v6244 ⑫**：`$unset` 只准用在 TMATCH；其他集合要清欄位一律 `$set: { 欄位: null }`。
- ⭐ room-oracle 系列 harness（test-v6265／v6270／v6279／v6310／v6525／v6197）會替身伺服器端 import：
  新增一個 import（例 `./server-clock`）就要在每支補 stub（`'./server-clock': { gameClockNow: () => Date.now() }`；v6197 是當 `new Function` 參數注入）。

- `TCHAMPS`／`TARCHIVE` 在 create 端點**之後**才 `const` 宣告 ⇒ handler 執行期讀沒事，**註冊當下不可讀**（TDZ）。
- **test-v6110**：server patch 不可出現「官方賽」（連註解、regex 字面都掃）。
- **anti-pattern-lint V**：`canApplyEffectToTarget` 的 attack-effect／ability-effect 呼叫必須表態 `counterPlacement` ⇒ 包裝函式做成必填參數。
- admin.html 的 `api()` 對非 2xx 回 `{ error: 整包 body 字串 }` ⇒ **4xx 只回 `{ error }`**，夾別的欄位會讓 alert 變成 700 字元 JSON。
- admin.html 是 `<script type="module">`：inline onclick 只能呼叫掛在 `window` 的函式（`window.monSetXxx = async function…`），不可寫模組層變數（test-admin-inline-handler-scope）。
- **VM 是 UTC** ⇒ 台北時間固定 `+480 分`＋`getUTC*`：
  ```js
  const t = new Date(nowMs + 480*60000);
  Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), hh, mm) - 480*60000
  ```
- `_id: 'evt_' + Date.now().toString(36)` 只有毫秒精度 ⇒ 連建多筆要加 `seq` 後綴（`seq` 省略時維持舊格式）；
  **不要寫「等時鐘前進」的 while 迴圈**（守衛凍結 `Date.now` 會無限迴圈、卡死 180 秒）。
- 連點／兩個分頁同時按 ⇒ 伺服器端 in-flight 旗標（`let busy`＋try/finally），前端 `btn.disabled` 只擋同一分頁。
- 場次編號這類「只存在名稱字串裡」的資料：掃**所有**來源（TEVENTS 含已結束、TCHAMPS、TARCHIVE），濾掉社群賽（`createdByPlayer`／`communityEvent`），
  每個來源 `sort desc ＋ limit ＋ projection`；掃不到就 fail-closed（不要從 1 開始猜）。
- 新功能面板要能分辨「舊伺服器」：新端點回哨兵（例 `dailyApi: 1`），拿不到就**整塊不顯示**。

---

## 四、Firestore `config/*` 共用文件（admin ↔ 玩家端）

- `config/cardPolicy` 同時放卡牌政策（allowedMarks／lockedSets，伺服器與玩家端都讀）與 v6.472 的 `thumbSource`（全站卡圖來源：'official'＝官方原圖，其他＝縮圖站）。
  掛在同一份文件是為了**不增加玩家端讀取**（policy-loader 本來就讀它，有 10 分鐘 localStorage 快取）。
- ⚠ 寫這份文件一律 `setDoc(..., { merge: true })`：整份覆寫會把別的欄位洗掉（v6.472 起卡牌政策「儲存／清除」都已改 merge）。
- 讀端（server `_syncCardPolicy`、玩家 `setCardPolicy`）只取需要的欄位 ⇒ 多出欄位不影響合法性判定。
- 卡圖來源切換：admin「📡 監控」→「🖼️ 卡圖來源（全站）」（`monSetThumbSrc`）；玩家最慢 10 分鐘＋重新整理才生效；第一次進站那一頁可能新舊混用。
- Firestore 讀取額度很緊（免費 50,000／日）⇒ 新增玩家端讀取前先想能不能掛在既有文件上。

---

## 五、守衛寫法（伺服器端實跑真 handler）

```js
const block = sentinelBlock(PATCH, 'vNNN-tag');                       // 抽哨兵區塊（長度下限斷言）
const ep = appHandler(PATCH, "app.post('/api/…/create',", '端點');    // 大括號配對抽既有端點
new Function('app','TEVENTS','TCHAMPS','TARCHIVE','tournIdentity','isTournAdmin', block + '\n' + ep)(
  fakeApp, fakeColl(events), fakeColl(champs), fakeColl(archives), async () => id, () => admin);
```
- 假 Mongo 只做真的用到的（`find(filter,{projection}).sort().limit().toArray()`、`insertOne` 撞 _id 就 throw）。
- 前端：`fnSrc(HTML, 'tevCreateDaily')` 抽出來，用 `new Function('window','tevDailyPreset','confirm','alert','api',…)` 注入替身**實跑**；
  模組層級常數（例 `TEV_ST_LABELS`）連宣告一起抽，**不要在守衛裡抄一份**。admin 寫 Firestore 的函式同法注入假 `setDoc`／`doc`／`dbF`，斷言只寫該寫的欄位且 `merge: true`（test-v6472 C3）。
- 安慰劑實例（都真的踩過）：
  - 「原始碼含 `confirm(`」⇒ `if (false && !confirm(…))` 存活 ⇒ 改行為端。
  - 「確認視窗含 19:00」⇒ 名稱本身就含 19:00，恆真 ⇒ 改驗「報名截止」＋日期。
  - HEAD-FAIL 讀不存在的 lib 檔 ⇒ 整支 throw（Rule 41）⇒ try 包成那一條紅。
  - 排序方向／掃描上限／無編號同名／_id 格式／邊界值 ⇒ 都要有**行為**斷言，不能只靠 D1 位元組釘撐著。
- 零回歸：抽 BASE 版本的同一支端點跑同一份 body，逐欄位比對（含邊界：maxPlayers 上限 64、`roundCountdownMin='0'`、單敗不帶瑞士欄位）。

---

## 五之二、積分賽（ranked）區塊與還原鏈（v6.695～v6.712）

- 積分賽程式在 TAIL_ANCHOR 之前（不碰錦標賽 28 把鎖），用哨兵 `// >>> v2NN-xxx` 框住；伺服器版本號只寫在註解（Wilson 用 `grep -c "v2.01" /opt/ptcg/api/server.js` 驗部署）。
- 守衛用 `scripts/lib/ranked-harness-v6698.mjs` 的 `loadRanked(source, seed, { identity, fault })` 跑真 handler；假 Mongo 不吃 projection、有 deleteMany／deleteOne／$push（$each／$slice）。
- 讀碼事實：rankedPairings 資料庫只有 playing／settling／done／void／conflict（accept／create／verifying 只在記憶體）；rankedMatches 有 pending／scored／unscored／conflict／reverted／released；結算只檢查 conflict 的比賽，不檢查配對。
- 管理鎖（_rkManageBusy 等）：**檢查與設定之間不可有 await**，一進來就同步設定、finally 只釋放自己的鎖（v6.712 複審抓到）。
- **還原鏈**：每版用 `/tmp/gen703.py <repo> <BASE> scripts/lib/revert-vNNNN-xxx.mjs <ver> <prev>` 產生還原表（difflib 最小唯一上下文，當場驗證能逐位元還原）；新一版要讓**前一版的還原函式先呼叫它**（revertV6710IfPresent → revertV6711IfPresent → revertV6712IfPresent），鏈頭在 `revert-v6707-draw-log.mjs`。舊守衛（v6272／v6281／v6219／v6303 H3／v6657／v6658／v6704…）靠它讀回舊版原文；直接呼叫中間一節的守衛也要拿得到原文，所以把新版掛在前一版函式的開頭最穩。
- admin 頁版本（`<title>` 與 h1）每版 +0.01；守衛不可釘死版本號（寫 ≥ 且兩處一致）。
- 積分賽相關改動一律 hidden（只寫 docs/changelog-internal.md）；只動伺服器／admin 時只需 update-tournament.bat。

## 六、溝通

- 動到錦標賽區塊的版本 ⇒ **一開始就跟站長報預估時間**（重釘＋全套約 1～2 小時），中途用 SendUserMessage 報進度。
- 產品問題（例：被刪除的編號要不要重用、能不能預建明天）列在最後一起問，不要自己改設計。

---

## 七、給站長在 VM 上跑的指令

- 站長用遠端主控台：**一次一行、可直接貼進 bash**；Mongo shell 語法直接貼會 `syntax error`（2026-10-04 踩過）。
- **VM 沒有 mongosh** ⇒ 用伺服器自帶的 Node＋mongodb 驅動，URI 從 `/opt/ptcg/api/.env` 取、掃所有 DB 找集合（只讀範例，2026-10-04 實跑可用）：
  ```
  cd /opt/ptcg/api && node -e 'const fs=require("fs");const u=(fs.readFileSync(".env","utf8").match(/mongodb(\+srv)?:\/\/[^\s"\x27]+/)||[])[0];const {MongoClient}=require("mongodb");(async()=>{const c=await MongoClient.connect(u);for(const d of (await c.db().admin().listDatabases()).databases){const db=c.db(d.name);if(!(await db.listCollections({name:"tournamentRegistrations"}).toArray()).length)continue;const col=db.collection("tournamentRegistrations");console.log(d.name,"total",await col.estimatedDocumentCount(),"mismatch",await col.countDocuments({$expr:{$ne:["$_id",{$concat:["$eventId","__","$uid"]}]}}))}await c.close()})().catch(e=>console.log("ERR",e.message))'; cd ~
  ```
  （2026-10-04 結果：`ptcg total 20601 mismatch 0`；資料庫名是 `ptcg`。）
- 只讀、避免對大集合全表掃描；必要的一次性掃描先說明影響。
- 2026-12-11 起站長允許 AI 自己 `ssh -i D:\ai\ssh-key-2026-02-11.key ubuntu@140.245.109.103` 做**唯讀**檢查（從 Windows-MCP PowerShell 跑，加 `-o BatchMode=yes -o ConnectTimeout=10`，遠端指令用單引號、避免括號與 `%` 格式字串被 PowerShell 吃掉）。重啟 pm2、改 nginx／cloudflared、寫 DB、建索引、刪資料要先問站長。部署後驗：`cat /opt/ptcg/web/site-version.txt`、`grep -c <哨兵> /opt/ptcg/api/server.js`、`pm2 logs ptcg-api --nostream --lines 2000 | grep -F <log 字>`。

---

## 八、新功能不加負擔、ESM 宿主、收件碼要有秘密（鐵律 Rule 97，v6.726）

- 要讓玩家「收到」東西：**不開新輪詢**，搭既有輪詢的便車。範例：大廳合併輪詢多帶 `&iv=<收件碼>`，中介層用 `layer.handle.name === '_roomsCombinedMw'` 找到合併輪詢、splice 到它正前方，log 印 `hoisted=true/false`。
  - 第一行一定是「記憶體一筆都沒有 ⇒ `return next()`」，守衛用 Proxy 數 req 讀取次數＝0。
  - 204 快取：h 接 `~簽章`；簽章同 ⇒ 還原 h（照樣 204）；不同 ⇒ 拿掉 h 逼一次 200（`req.url` 與 `req.originalUrl` 都要改，合併輪詢讀 originalUrl）；包 `res.json` 只在 `body.combined === true` 時加欄位。
- 宿主是 **ESM，沒有 require**：`const cr = await import('crypto')`、`await import('fs')` 放在 async 函式裡；新區塊跑 `scripts/lib/free-names-check.mjs`（含正對照），內建全域缺了補進 lib。
- 拿來辨識某人的碼一律 HMAC-SHA256＋主機秘密檔（`mode 0o600`、`flag:'wx'`、只有 ENOENT 才新建、寫不進去記 log 退回記憶體），由本來就帶身分的回應（`/api/player-profile/me`）發給本人；沒秘密的 `_frHash` 會被判 P2。
- 三態偏好遇到舊前端：舊版每次存檔都寫預設值 ⇒ 明確選擇另寫 `…SetAt`，新前端帶 `…Explicit:true`，伺服器只認有 SetAt 的值。
- 用真 Express 起本機伺服器、把**出貨碼本尊**（合併輪詢區塊＋本版區塊）掛上去，用真 HTTP 驗（範本 test-v6726 A 組）。
- handler 名單式守衛（test-v6659、test-v6724 用 `new Function(名單…)`）：handler 多用一個 helper ⇒ 在名單補名稱或替身（Rule 40），註解寫明版本與原因。

## 九、小秘書（muse）唯讀權限（鐵律 Rule 99）

- 現況：VM `muse` 帳號無 sudo，公鑰前綴 `restrict,command="/usr/local/bin/ptcg-readonly-api"`；唯讀程式只開六條本機 GET（公開 champions＋三支 admin 牌組統計）；權杖檔 `/opt/ptcg/api/.readonly-stats-token`（ubuntu:muse 640），`requireFirebaseAdmin` 開頭的唯讀閘只放行本機＋權杖＋GET；`admin@ptcg-tw-sim.com` 只設 emailVerified。
- 加新權限：先問站長 → 備份唯讀程式 `.bak-YYYYMMDD` → `sudo -u muse` 實測 → 外部帶權杖必須 401 → 更新鐵律 Rule 99 表與長期記憶。權杖／金鑰內容不讀不印。