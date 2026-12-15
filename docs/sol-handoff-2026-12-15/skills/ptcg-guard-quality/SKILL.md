---
name: "ptcg-guard-quality"
description: "寫或修 ptcg-tw-sim 守衛（scripts/test-*.mjs、mutcheck-*.mjs）時使用：避免假綠、確保本機與 CI 判準一致、處理位元組釘與變更範圍鎖。"
---

# ptcg-tw-sim 守衛品質：假綠型態與 CI 對齊

本專案的守衛（`scripts/test-*.mjs`）是唯一的回歸防線。**一條假綠的守衛比沒有守衛更糟**——
它會讓人以為那件事被守住了。以下每一條都是實際踩過的坑。
**思考過程與註解一律用繁體中文。**

---

## ⛔ 最高優先：「本機綠、CI 紅」的四種型態

本機全綠但 CI 紅，**幾乎都不是回歸**，而是「本機有、CI 沒有」的前置狀態差異。
每一種的共同教訓是：**判準不可以依賴任何只存在於本機工作樹的東西。**

### ① 正對照靠「未追蹤的檔」撐著
守衛的正對照去讀實體檔案來證明「偵測器真的會命中」，而唯一命中的那個檔
**沒有被 git 追蹤**（只存在於站長的工作樹）⇒ CI checkout 上根本沒有那個檔，
正對照回傳空陣列 ⇒ 紅。

**修法：正對照餵人造字串給同一個偵測器，不碰任何實體檔案。**
```js
const PROBE_BAD = "src/x.ts(1,1): error TS2322: ...";   // 人造的「壞」樣本
const PROBE_OK  = "這只是一行普通輸出";                  // 人造的「好」樣本
chk('A1b ★ 正對照：偵測器對壞樣本必定命中', detect(PROBE_BAD).length === 1);
chk('A1c ★ 反對照：偵測器對好樣本不得命中（擋住恆真式）', detect(PROBE_OK).length === 0);
```
正反對照要成對出現：只有正對照擋不住「恆真式」，只有反對照擋不住「恆假式」。

### ② 前置狀態只有本機有（build 產物、sync 產物）
CI 的 workflow 是 `npm test` 跑在 `npm run build` **之前**。
所以任何 build／sync 才會產生的東西，在測試階段都不存在。

實例：根 `tsconfig.json` 的 `extends` 指向 `.svelte-kit/tsconfig.json`（`svelte-kit sync` 產生）。
CI 上那個檔不存在 ⇒ `TS5083`，而且 **tsc 會退回「掃當前目錄所有檔」的模式**，
把 repo 根目錄的暫存 `.cjs` 也一起編 ⇒ 紅的根本不是要守的東西。

**修法：守衛自己把前置狀態補齊（冪等操作，本機也照跑），再加哨兵確認補齊成功。**
```js
try { execFileSync(process.execPath, [SVELTE_KIT, 'sync'], { cwd: ROOT, stdio: 'pipe' }); } catch (e) { syncErr = ... }
chk('A0b ★ 哨兵：sync 之後 extends 目標必須存在', existsSync(join(ROOT, '.svelte-kit/tsconfig.json')), syncErr);
```

### ③ 行尾（CRLF vs LF）
工作樹是 **CRLF**，git blob 一律 **LF**。
所有「字面比對／區塊抽取／剝除器」都要先 `normEol`，否則本機全部落空、CI 正常（或相反）。
用腳本改檔時也要**現查該檔的行尾**再決定寫入什麼：
```js
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const fix = (s) => s.replace(/\r?\n/g, eol);
```

### ④ ⭐⭐⭐ 整段守衛是 `PLATFORM-SKIP`：**只在 CI 跑，本機永遠看不到**

站內有整段行為端**在 Windows 上結構性無效**，於是大聲 PLATFORM-SKIP，由 CI（ubuntu）當守門人。
最典型的是 `test-v6263-shallow-clone-ci-guards` 的 ④：它把 `git` 換成
`#!/bin/sh\nexit 1` 的 **PATH shim**，實跑 5 支守衛並斷言**條數完全相同**。
Windows 的 `execFileSync` 走 CreateProcess、只認 `.exe`/`.com`，套不上無副檔名的 shim
⇒ 那一段在本機**從來沒有執行過**。

⚠⚠ **後果**：動到那種段落所守的東西時，本機的「全套 738/738 全綠」**完全不構成證據**。
（2026-09-19 實例：改 `scripts/lib/base-blob.mjs` 的失敗語意，本機全綠、CI 的 `npm test` 紅 ——
因為那個 shim 是「git 可執行但失敗、**沒有任何 stderr**」，被我歸成「環境異常 ⇒ throw」。）

**修法（動中央 helper 的失敗語意之前一定要做）**：
1. **先 grep「誰在依賴舊語意」**，特別注意 `PLATFORM-SKIP` / `SHALLOW-SKIP` 附近的斷言。
2. **在 Linux 上實跑一次同樣的情境**（`device_bash` 就是 Linux），比對受影響守衛的
   `real` 與 `nogit` 條數：
   ```bash
   mkdir -p /tmp/shim && printf '#!/bin/sh\nexit 1\n' > /tmp/shim/git && chmod +x /tmp/shim/git
   node scripts/test-vXXXX.mjs                      # real
   PATH=/tmp/shim:$PATH node scripts/test-vXXXX.mjs # nogit：條數與 exit 都必須一樣
   ```
3. 把那個情境寫成**表格測試**釘住（純函式、跨平台跑得到），不要只靠 CI 當發現機制。

### ⭐ 驗證方式：在本機模擬 CI
不要用推上去看 CI 的方式試錯。把本機獨有的東西**暫時搬走**再跑守衛：
```powershell
Move-Item .svelte-kit E:\ptcg-tw-sim-local\_sk_bak -Force
node scripts\test-vXXXX.mjs      # 必須照樣綠
Move-Item E:\ptcg-tw-sim-local\_sk_bak .svelte-kit -Force
```
未追蹤檔同理（`Move-Item scripts\廢棄檔.mjs E:\ptcg-tw-sim-local\ -Force`）。
⚠ 暫存一律放 repo 外的 `E:\ptcg-tw-sim-local\`（舊的 `__m6a/` 已於 2026-10-01 搬到 `E:\ptcg-tw-sim-local\__m6a\`，**不要在 repo 裡重建**）。

---

## 假綠型態（寫守衛時逐條自問）

1. **字串取法壞掉** —— 抽不到區塊就回空字串，斷言「空字串不含 X」永遠成立。
   ⇒ 抽取器一律 **fail-closed**：抽不到就 `throw`，不可以靜默回傳空值。
2. **恆真式** —— 判準本身永遠成立（例如比較兩個型別上不可能相等的值）。
   ⇒ 每個否定型斷言都要配**正對照**。
3. **死契約** —— 守的是一段已經沒有人呼叫的死碼。
   ⇒ HEAD-FAIL 必須是**行為層**的，「因為程式碼區塊不存在所以紅」是很弱的 HEAD-FAIL。
4. **兩分支必有一死** —— `if (A) 斷言1 else 斷言2`，其中一邊在現況下永遠不會執行。
   ⇒ 用哨兵確認兩邊都摸得到，或拆成兩條。
5. **⭐ 判準只檢查「字串存在」，不檢查斷言還有沒有效力**（2026-09-19 獨立審查抓到）。
   靜態守衛寫成「原始碼裡必須出現 `rev-parse HEAD` 和 `diff --cached --quiet`」時，
   把後面的 `if (…) throw` 改成 `if (false && …) throw`（最自然的「暫時關掉來 debug
   然後忘了打開」）守衛照樣全綠。
   ⇒ 判準要是「指令出現 **而且** 其後 N 字內有 `throw new Error` **而且** 條件不是恆假
   （`if (false`／`if (0`）」。
6. **⭐ 窗口型判準沒有截斷** —— 第一個 probe 的「往後 N 字」窗口若不截到下一個指令，
   會**借用**第二個斷言的 `throw` 而永遠通過 ⇒ 兩條 probe 不獨立。
   ⇒ 窗口一律截到下一個 probe 的錨點為止，並用突變證明它。
7. **⭐⭐ 任何 `catch {}` 都要問「它實際上吞掉的是什麼」**，而不是相信旁邊那行註解說的。
   寫 catch 的時候就去**實際製造一次**那個例外，看看訊息是不是你以為的那個。
   （2026-09-19 兩個實例：`createSandbox` 的 `catch { /* tree 相同時是 no-op */ }` 其實吞的是
   「工作樹有髒檔，checkout 被擋」；`base-blob._git` 的 `catch { return {ok:false} }`
   把「不是 git repo／index.lock／git 不在 PATH」全吞成「拿不到歷史」。）
8. **⭐⭐ 「掃描母體變小了」對 exit code／條數／指紋三道驗收是完全盲的。**
   凡是會改變母體的東西（`.git/index`、檔案清單、live set），都要有一條**獨立的
   母體下限／一致性斷言**。（實例：沙盒的 index 停在舊 sha ⇒ `git ls-files` 少 6 個檔
   ⇒ `lint-eol-anchors` 整批漏掃，而它自己的 `MIN_SCANNED = 800` 對 906→900 也擋不住。）
9. **⭐⭐ 掃描窗口取「固定 N 個字元」會吃到兄弟元素**（2026-09-21，v6.423）——
   test-v6420 的 overlay 掃描器取 900 字元判斷「有沒有掛 use:modalDrag」，新放在回合橫幅**後面**的
   對手回合按鈕被算成回合橫幅的一部分 ⇒ C3 誤判。⇒ 一律取**元素自己的子樹**（div 開合配對，
   上限照舊），修完要在 BASE 上重跑確認沒有因此放寬。
10. **⭐⭐ 前置不成立就恆綠**（2026-09-21，v6.423）—— 「拖曳後的 click 必須被吃掉」在 BASE 上
    因為**根本拖不動**、click 本來就不會發生而綠。⇒ 否定型行為斷言先斷言前置（真的有拖動）。
11. **⭐⭐ 用 regex 猜使用者輸入的內容**（2026-09-21，v6.422）—— 用 `/，([^，]+) 獲勝！$/` 從紀錄裡取
    玩家名字，名字本身含全形逗號（伺服器只截長度）時就切斷 ⇒ 正確的宣告被誤改。⇒ 有真值（兩位玩家的
    實際名字）就拿真值比對，互為後綴時取較長者；守衛要有「名字含分隔字元」的樣本。

### ⚠ 判紅不可以用輸出字串
```js
return { red: /FAIL/.test(out) };   // ❌ 守衛結尾本來就會印「PASS 19 / FAIL 0」⇒ 恆真
return { red: false };              // ✅ 看 exit code：execFileSync 沒 throw ＝ 綠
```
突變測試的 `runGuard()` 一律看 **exit code**；守衛整支拋例外也算紅。
判「某一條有沒有紅」要用逐條樣式：`new RegExp('^\\s*FAIL ' + esc(id) + '\\b', 'm')`。

---

## 正對照要**逐項**給，不要餵「多項全犯」的樣本

⭐ 這是 2026-09-19 獨立審查抓到的、最容易寫錯的一條。

判準函式回傳「違規清單」時，正對照若餵一個同時違反三項的樣本並斷言 `length >= 2`，
**掏空其中任何一項偵測之後它仍會回 2 條 ⇒ 照樣綠**（安慰劑型態 12 的變形：
餵了一個「讀它 vs 不讀它答案相同」的輸入）。

**正解：每個偵測各一條正對照，每個樣本只違反一項，並斷言「恰好 1 條 + 點名那一項」。**
```js
const hit = offenders(SAMPLE("只違反 checkout 那一項的 body"));
chk('A1b ★ 正對照①：⇒ 恰好 1 條，且指的是 checkout',
  hit.length === 1 && /checkout/.test(hit[0]), JSON.stringify(hit));
```
⚠ **判別式本身也要真的有鑑別力**：`miss.length === 1 && /HEAD/.test(miss[0])` 裡的 `/HEAD/`
是裝飾——兩則訊息（「缺 HEAD 比對」「缺 index==HEAD 比對」）**都含 HEAD**。改成 `/rev-parse/`。

---

## 突變測試（mutcheck-*.mjs）紀律

- **絕不與全套測試並行**——會造成一整輪假紅、白跑半小時。
- **在沙盒裡跑**（`node scripts/run-tests.mjs --setup-only --workers 1 --drives P` 之後
  `cd P:\repo`），不要在主樹跑：它是破壞式的。
  （在使用者的 Linux VM 上則用第二沙盒 `/tmp/w407a` 改檔、跑完 `cp /tmp/w407/<檔>` 還原。）
- 每個突變都要指定**期望紅在哪一條**，否則「紅了但紅錯地方」會被當成通過；
  同時宣告**哪幾條必須維持綠**（證明斷言之間各自獨立）。
- ⭐⭐ **anchor 必須斷言「恰好出現 1 次」**，不是 `includes`：
  不唯一時 `replace` 只改掉第一處 ⇒ 突變只做了一半，「紅在預期那一條」成立的原因
  就不是你以為的那個。
  ```js
  const n = orig.split(m.from).length - 1;
  assert.strictEqual(n, 1, `${m.id}：anchor 出現 ${n} 次（需要恰好 1 次）`);
  ```
- ⚠ anchor 一律用**單行** ＋ `String.raw`：這些檔是 CRLF，跨行 anchor 用 `'\n'` 接會對不上；
  而 regex 字面裡的 `\s`、`\{` 寫在一般字串裡會被 JS 吃掉一層跳脫。
  需要一次改兩行時，把被改的程式碼**寫成同一行**（並在註解說明原因）。
- 至少要有一條 `N1`：**只改註解，不得誤紅**。
- 結尾一定要有**逐位元還原檢查** ＋ **還原後複驗回綠**。
- ⭐ **誠實標註哪些 `green` 宣告是結構上恆綠**（例如對 A 組的突變下，B 組因為完全不讀那個檔
  而必然維持綠）——它們不構成獨立性證據，不要讓「N/N 全殺」聽起來比實際強。
- ⭐ **突變要落在「你想守的那個邊際帶」**：只往「regex 看得見的方向」突變，
  證明的只是「regex 會在字串消失時翻紅」，不是「判準守得住語意」。
  補一組「語意壞掉但字串還在」的突變（`if (false && …)`、`catch { /* 註解 */ }`、
  `catch (e) { }`、把呼叫搬進 helper）。
- **等價突變要誠實標記**，不要為了湊「全殺」而補假條件。
- ⭐⭐ **存活的突變一律分三類處理**（2026-09-21）：
  ① 守衛漏洞 ⇒ 補一條**行為端**斷言（例：「hasUnresolvedKnockout 不掃備戰」只有靜態條紅 ⇒
     補 掘地兔｜地震 的備戰 zombie 盤面＋全招式掃描）；
  ② 等價突變 ⇒ 寫進守衛檔頭（例：`centralVerdictIsDrawV6421` 放寬成任何勝負都收回，同勝方重判結果相同）；
  ③ 被突變證實是**死碼**的分支 ⇒ 直接刪掉（例：regex 版的 `sameNames` 保護永遠不會觸發）。
- ⭐ 旗標型防護（例：拖曳後吃掉下一個 click）要有「旗標會過期」的突變與對應條目
  （拖曳被 pointercancel 中斷、沒有產生 click ⇒ 下一次真點擊不可被吃掉）。

---

## 位元組釘與「變更範圍鎖」

站內有幾支守衛對某個檔做「相對 BASE 逐位元相符」的釘子
（例：`test-v6297` 的 G1 釘 `friends/+page.svelte`、`test-v6441`【A】釘 `game/+page.svelte`）。
**只要動到被釘的檔，這些守衛就會紅。**
⭐ engine.ts 的整檔釘（test-v6265 F4c、test-v6375 F0b）已於 2026-10-01 退休（站長裁定，Rule 77）。

### 正確的處理（Rule 40：判準往上移，不放寬）
**不可以**把逐位元比對降級成結構斷言。兩種正確做法：

**(a) 白名單式還原**——明列本版的合法改動，套用後**仍然**要求 sha256 完全相符：
```js
const BASE_MIGRATIONS = {
  'src/routes/friends/+page.svelte': [
    ['舊字面', '新字面'],   // 附版本號與理由
  ],
};
const hits = baseText.split(from).length - 1;
assert.strictEqual(hits, 1, '錨點必須恰好命中 1 次');   // fail-closed
```
清單本身就是「誰在什麼時候動過這個檔」的稽核紀錄。

**(b) 還原器收斂成中央 helper**——同一版的還原內容若有兩支以上守衛需要，
放進 `scripts/lib/` 的中央 helper，各守衛 import 同一份（Rule 38）。
還原器要 fail-closed：任一組錨點不是恰好命中 1 次就 `throw`。

### ⛔ engine.ts 不再需要每版還原器（2026-10-01 起）
改 engine.ts 只要：哨兵框住改動 ＋ 本版自己的行為守衛（HEAD-FAIL／正對照／突變）。
**不要**再產生 `engine-strip-vNNNN.mjs`、**不要**去接 test-v6265／v6375／v6371 的剝除鏈（已不存在）。
現存只剩 `engine-strip-v6419.mjs`、`engine-strip-v6421.mjs`：test-v6361 H 段、test-v6369 D 段用它們先剝掉
這兩版合法新增的呼叫點，再數「全站唯一 drain 點」；剝除器過期（throw）時用 try/catch 視為**紅**，不可變成恆真。
細節見 `ptcg-engine-change-wiring`。

### ⚠ 新防護層會蓋住舊守衛的觀測點（Rule 40 第 3 型，2026-09-21 再踩一次）
v6.422 在終局清掉殘留 picker 之後，test-v6419 E1「終局佇列仍留著別人的 picker」必紅。
⇒ **不放寬**，改成兩層各自驗：行為（別人的 picker 沒被當成取獎賞結清）＋結構（v6419 的 `_restQ` 過濾式逐字）
＋新層本身（終局不得留 picker）。

### ⚠ 抽取式探針的模組層相依
`test-v6371` 會把 `test-v6265` 的 F4 家族（F4a／b／d／e，**F4c 已退休**）逐字抽出來組成獨立模組跑，
檔案開頭的 `import` 不在抽取範圍內 ⇒ F4 家族若改用新的 helper，要同時加進它的 prelude，
否則會紅在 `xxx is not defined`。它的突變對照現在改 `oracle-client.ts`（`ORACLE_API_TIMEOUT_MS`），不再改 engine。

---

## 其他變更範圍鎖

### `test-v6441` 的 LATER（`src/routes/game/+page.svelte` 整檔釘）
動到對戰頁（不是藍桌墊的改動）⇒ test-v6441【A】「剝除本版改動後與 BASE（v6.440）逐位元相同」會紅（v6.459 踩到）。
⇒ 用 difflib 對**上一版的 blob** 產生 `[本版, 上一版]` pairs：每組在目前文字恰好命中 1 次、套完逐位元等於上一版（當場 assert），
插在 `const LATER = [` 的**最前面**（由新到舊），附一行版本註解。藍桌墊自己的改動一律寫進哨兵，不進 LATER。

### `test-v6272` 的 PREV_ALLOWED
「相對上一版，src/ 與 static/ 只有這些檔不同」的宣告清單。動了玩家端就要把檔案列進去。
⚠ 比對是 `deepStrictEqual`，**兩邊都要排序**（`[...PREV_ALLOWED].sort()`）——
否則新檔必須被插在字典序的正確位置才會綠，而陣列裡夾著每一版的說明註解，
維護者很自然會加在自己那段註解底下。
⚠ 每版前移時 `PREV_SHA` 要換成上一版**留在 main 上**的 sha（Rule 45），舊清單轉成註解保留當歷史；
  src/static 的**新檔**要先 `git update-index --add` 進沙盒 index，否則 ⑩ 紅。

### 版本號三者一致（test-v6387 A4）
`src/lib/version.ts` ＝ `oracle-admin/admin.html` 的 `SITE_VERSION_HINT` ＝ changelog 第一則徽章。
⚠⚠ **只要玩家端（src/ 或 static/）有任何改動就一定要 bump**（站長 2026-09-16、IRON_RULES Rule 50：
他是靠首頁版本號驗收部署，「行為零變化」不是不 bump 的理由）。
純工具版（只動 `scripts/`、`package.json`、`IRON_RULES.md`、`docs/`）才不 bump。

---

## 收尾檢查表

- [ ] `node node_modules/typescript/bin/tsc --noEmit -p .` 零新錯誤（`test-v6394` 在守；
      先 `node ./node_modules/.bin/svelte-kit sync`，基準是 54 條既有錯、TS2304 = 0）
- [ ] `npx vite build` 通過（在 Linux VM 上可用 `svelte/compiler` 的 `compile` 快驗 .svelte 語法）
- [ ] ⭐ **全套用平行 runner**：`node scripts/run-tests.mjs`（約 10～15 分，見 IRON_RULES Rule 58；不分快慢兩條，站長裁定 Rule 77）。
      **不要**再分批跑 `npm test`，也不要用舊的 `__m6a/run_all_tests.mjs`（序列跑法，約 35 分；`__m6a` 已搬出 repo）。
      驗收看這幾行全部為 0：`FAIL / TIMEOUT`、`escape`、`主樹差異（硬判準）`、`沙盒回復失敗`，
      而 `skip 標記` 要與基準逐支一致（目前 SHALLOW=0／PLATFORM=6／ENV=5，共 6 支）。
      （只有使用者 Linux VM 可用時，照 `ptcg-full-suite` 的「Linux VM 跑法」。）
- [ ] ⚠ 動到「只在 CI 跑」的段落（PLATFORM-SKIP）所守的東西時，**本機全綠不算數** ——
      照上面 ④ 的做法在 Linux 上實跑一次。
- [ ] 新守衛的 HEAD-FAIL：把改動檔換回 BASE blob 實跑，報告寫出 BASE 的 PASS／FAIL 數與紅的條目（Rule 41，不整支 throw）
- [ ] 新守衛的突變測試全過（**在沙盒跑、不與全套並行**），存活突變照上面三類處理
- [ ] 重大修改（引擎判定、勝負、獎賞）派 fable 5.1 獨立審查並自行重現它的指控；小事（純前端收斂、
      Playwright＋突變可驗的）不派，節約 token（站長 2026-09-21）
- [ ] commit ＋ push（⚠ `git add -A` / `git add .` 永遠禁止，一律具名列檔）
- [ ] **只看 GitHub API 的 `conclusion`**：build 與 deploy 兩個 job 都要 success
      （deploy 顯示 `skipped` ＝ build 紅了）
- [ ] ⚠⚠ **工作區必須乾淨才可以叫站長跑 bat**——`update-tournament.bat` 會
      `git reset --hard origin/main`，未 push 的改動會被清光（踩過一次）