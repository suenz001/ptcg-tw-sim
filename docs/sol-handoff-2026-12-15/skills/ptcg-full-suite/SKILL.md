---
name: "ptcg-full-suite"
description: "在 ptcg-tw-sim 本機跑全套守衛驗收（push 前、審查後、改完守衛）時使用：用 scripts/run-tests.mjs 平行跑、怎麼看驗收判準、沙盒與突變測試怎麼跑。取代 ptcg-push 里過時的「分批跑 npm test」。"
---

# ptcg-tw-sim 本機全套驗收（平行 runner）

⚠⚠ **這支取代下列已過時的段落，看到一律以本支為準**：
- `ptcg-push` 的「push 前驗證（跑完整 npm test）」**整節**
  （「一批 8~14 支」、`/tmp/wNNN` 沙盒、`__m6a/v384_runall.mjs`、兩張免疫測試網）
- `ptcg-push` 的 front-matter 描述裡的 "running the full npm test in batches"
- `ptcg-guard-quality` 收尾檢查表裡的 `__m6a/run_all_tests.mjs`（序列跑，約 35 分）

權威來源：repo 根的 **`IRON_RULES.md` Rule 58／59／60／66／70**。
**思考過程與註解一律用繁體中文。**

---

## 一行指令

```powershell
# 在站長機器上（Windows），背景跑，約 12.5 分
Start-Process -FilePath 'node' -ArgumentList 'scripts\run-tests.mjs','--report','E:\sb\__rt\full.json' `
  -WorkingDirectory 'E:\ptcg-tw-sim' -RedirectStandardOutput 'E:\sb\full.log' `
  -RedirectStandardError 'E:\sb\full.err' -WindowStyle Hidden
```

⚠ Windows-MCP PowerShell 每次呼叫約 50~60 秒上限，**不可以在裡面 `Start-Sleep`** ——
要等就用**雲端 Bash 的 `sleep`**（`timeout` 參數可到 600000ms）再回頭輪詢。

輪詢：
```powershell
Get-Content 'E:\sb\full.log' -Encoding UTF8 -Tail 5
```

---

## ⭐⭐⭐ 驗收判準（這幾行全部要對，缺一不可）

```
跑了 738 / 738 支
FAIL / TIMEOUT : 0
escape（沙盒外寫入，硬判準）: 0
主樹差異（硬判準）: 0
沙盒回復失敗（硬判準）: 0
skip 標記（三種各自逐支與基準比對）: SHALLOW=0 次／PLATFORM=6 次／ENV=5 次，共 6 支
```

- **`跑了 N / N`** 兩邊要相等（少跑就是 chain 斷掉了）。（2026-09-23 時全套是 766 支。）
- **`leak`** 是**列報不擋**（目前約 88 支，都是守衛的 esbuild 暫存殘檔，已經被回復掂掉）。
- **`已授權例外`**（主樹差異那一行後面）每次數字不一樣是正常的
  （`node_modules\.cache` 的 mtime）。
- **`skip 標記` 三種不可以混**：
  | 標記 | 意思 | 來源 |
  |---|---|---|
  | `SHALLOW-SKIP` | 拿不到 git 歷史 | `scripts/lib/base-blob.mjs` |
  | `PLATFORM-SKIP` | 作業系統做不到 | test-v6263 ④ 等 |
  | `ENV-SKIP` | 執行環境缺東西（**CI 上會 throw**） | `scripts/lib/env-skip.mjs` |
  | `GIT-UNCLEAR` | 分不出是「物件不在」還是「環境壞了」的 git 失敗 | `base-blob.mjs`（Rule 60） |

  數字與基準不同 ⇒ 逐支看明細，**不要放寬判準**。

⚠ `exit code` 也要看：`bad = FAIL + escape + 主樹硬差異 + 沒跑到 + 回復失敗 + 基準差異`。

---

## ⭐⭐ 本機全套綠 ≠ CI 綠：CI 的套件版本必須等於 lock（IRON_RULES Rule 95，2026-11-27）

- 本機全套用的是 node_modules（＝lock 版本）；CI 若有任何步驟讓相依樹離開 lock，本機全綠也擋不住 CI 紅。
- v6.672 實例：deploy.yml 的補裝步驟帶 `--no-package-lock` ⇒ CI 依 package.json 範圍重抓最新版（changed 198 packages），svelte 5.59.2 讓 test-lib-strip-markup-sections D-4 只在 CI 紅。
- 現行：補裝走 `scripts/ci-ensure-platform-binaries.mjs`（缺時照 lock 補＋頂層版本漂移就紅）。
- CI 穩定紅、本機綠時的第一步：看 CI log 安裝步驟的「changed／removed」、`npm view` 查當天最新版、本機裝那版重現；修 CI，不改守衛。
- 要升級套件另開一版：改 package.json／lock、本機跑全套，再推。

## ⭐⭐ Linux VM 跑法（只有使用者電腦的 Linux VM／device_bash 可用時；IRON_RULES Rule 66／70）

站長的 Windows PowerShell 不可用、只剩 `device_bash`（Linux，連得到 mount 的 repo）時：

### 0. ⚠⚠ 先確認沙盒還在 —— `/tmp` 會被清空
VM 重啟後 `/tmp` 整個是空的（沙盒、`/tmp/ebx`、`/tmp/prun.mjs` 全沒了）。開工前先 `ls /tmp/wNNN`。
重建（約 1 分鐘）：
```bash
mkdir -p /tmp/wNNN && cd $HOME/mnt/ptcg-tw-sim && git archive <BASE_SHA> | tar -x -C /tmp/wNNN
ln -sfn $HOME/mnt/ptcg-tw-sim/node_modules /tmp/wNNN/node_modules
V=$(node -p "require('$HOME/mnt/ptcg-tw-sim/node_modules/esbuild/package.json').version")
mkdir -p /tmp/ebx && curl -sL "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-$V.tgz" | tar -xz -C /tmp/ebx
cd /tmp/wNNN && git init -q && echo "$HOME/mnt/ptcg-tw-sim/.git/objects" > .git/objects/info/alternates \
  && git update-ref refs/heads/main <BASE_SHA> && git symbolic-ref HEAD refs/heads/main && git read-tree HEAD
```
第二根（`/tmp/wNNNa`）同法建，改完的檔逐一 `cp` 過去並 `cmp` 確認；新檔兩邊都要 `git add -N`（讓讀 ls-files 的守衛看得到）。
⭐ 每開新版：兩邊都 `git update-ref refs/heads/main <BASE_SHA>` ＋ `git read-tree HEAD`
（index 停在舊 sha 會讓 test-v6272 ⑩、lint-eol-anchors 等讀 ls-files 的守衛給假訊號）。

### 1. ⚠⚠ 機器只有 **2 核**、背景程序會被殺
- `nproc` = 2 ⇒ **兩根沙盒就好**；開到 4 根反而更慢（2026-09-23 實測：每批只推進 3～5 支）。
- **device_bash 呼叫一結束，它啟動的背景程序就會被殺**（`setsid nohup … &` 也一樣）⇒ 不能丟背景跑再輪詢。
  一律前景：`timeout 178 node /tmp/prun.mjs --budget 150`，工具呼叫帶 `timeout_ms: 180000`，重複直到「剩餘 0」。

### 2. 環境變數
`ESBUILD_BINARY_PATH=/tmp/ebx/package/bin/esbuild`（版本須與 node_modules 的 esbuild 相同）；
Playwright 需 `LD_LIBRARY_PATH=$HOME/xlibs/usr/lib/x86_64-linux-gnu`。

### 3. 平行 runner `/tmp/prun.mjs`
從 package.json 的 test chain 解析清單，每根沙盒一個 worker，進度寫 `/tmp/done.txt`（只記 OK）。
⚠ 失敗或超時的那一支每批都會重排到最前面佔住一個 worker —— 查清楚之後手動寫入 done.txt（註明理由）再繼續。
⚠ 預算到時會 SIGKILL 仍在跑的守衛；每批之後 `git diff --name-only HEAD` 檢查沙盒有沒有被改寫，異常就 `git show HEAD:<file>` 還原。

### 4. 慢測試（單跑時間，2 核實測）
- `test-v6375`／`test-v6376`：各約 50 秒 ⇒ 單跑一次即可。
- `test-evolve-iid-regression`（1000 局）：約 170 秒 ⇒ **單跑剛好在工具上限內**，不必再拆 10 段；
  若超時才改用 `.evo_chunk.mjs` 分段（S0/S1），**1000 seeds 全部 passed 才算**。動 engine.ts 的版本**不可以跳過**；只動前端的版本可以不跑，但回報要明講沒跑。
- v62xx 段（v6237～v63xx）每支 60～150 秒，是整輪最慢的一段。

### 5. 已知不是回歸的紅（逐一單跑確認後才可跳過，並在回報裡寫明）
- `test-base-blob-git-errors`：本機 git 2.34.1 的錯誤訊息與 CI 不同（環境性偽紅）。
- **`test-v6394-tsc-clean`**：mount 的 node_modules 只有 **win32** 的 `@rollup/rollup-*` ⇒ `svelte-kit sync` 失敗 ⇒ tsc 找不到 `.svelte-kit/tsconfig.json`。
  CI 上會綠；本版沒動 src/ 才可以這樣判定，有動就要想別的方法驗 tsc（不可以對 mount 的 node_modules 做 npm install）。
- 平行偽紅（單跑綠）：lint-eol-anchors、test-v6377、test-v6378、test-v6370、test-v6371、test-v6263。

### 6. 殘檔污染（跑之前先清）
- 被 SIGKILL 的 `test-v6378` 會留下 `scripts/.v6378-tmp-*.mjs` ⇒ `test-v6379` D3「舊指紋零殘留」假紅。`rm -f scripts/.v6378-tmp-*.mjs`。
- 根目錄的 `write_v2306.cjs` 也是別支守衛的殘檔（會被 tsc 掃到）。
- commit 清單用 `git diff --name-only --diff-filter=d HEAD`（排除已刪的殘檔），並排除 `oracle-admin/check-health.bat`（行尾假差異）。

### 7. 其他
- tsc：`node node_modules/typescript/bin/tsc --noEmit -p .`（先 svelte-kit sync）；
  `.svelte` 語法可用 `node -e "require('svelte/compiler').compile(src,{generate:'client'})"` 快驗。
- ⚠ mount repo 的 `git diff --name-only HEAD` 會列一大堆假差異（index 不可信）⇒ 不可以據此判斷站長的工作樹狀態。
- ⚠⚠ **子代理（審查者）不可以在沙盒裡跑 `scripts/run-tests.mjs`** —— 它會在沙盒內建 git worktree
  （實例：`/tmp/w407/E:\sb`）、留下 index.lock。派審查時要明講：只可 `cp -r` 到自己的 `/tmp/rv-xxx` 做突變、不可改主沙盒；
  也要告訴它 `/tmp` 只剩幾 GB、機器只有 2 核、正在跑全套。
  審查回來後自己檢查 `git worktree list` 與兩個沙盒的檔案是否一致。

---

## 常用參數

| 參數 | 預設 | 用途 |
|---|---|---|
| `--workers` | 6 | 平行度。實測 6→8 只快 0.3 分而 wall 落在雜訊內 ⇒ 維持 6 |
| `--heavy-top` | 4 | 重量級同時最多 1 支。實測 4→1 **變慢 4.7%** ⇒ 維持 4 |
| `--drives` | P,Q,R,S,T,U | subst 磁碟機代號（隔離「硬寫 `/tmp/...`」的守衛） |
| `--sandbox-root` | E:\sb | 沙盒實體位置（`E:\sb\wN\repo`） |
| `--only a,b,c` | — | **除錯子集**，不是驗收 |
| `--keep` | — | 跑完保留沙盒與 subst（接著要跑 mutcheck 時用） |
| `--report <path>` | — | 逐支 JSON（含 `ms`、`pass/fail`、`outFp/numFp` 雙指紋） |
| `--baseline <path>` | — | 與舊報表逐支比對 |
| `--dump-out <dir>` | — | 把每支的完整輸出存檔（限 sandbox-root 底下） |
| `--clean-residue --apply` | — | 殘檔清理器（預設 dry-run；禁裸 `git clean -X`） |

⚠ **`--only` 不是驗收** —— runner 會印「這**不是**驗收用的全套」。

---

## 沙盒機制（踩到問題時才需要知道；IRON_RULES Rule 58／59）

每個 worker 一個沙盒：`git worktree add --detach` ＋ `node_modules` junction ＋
**逐檔位元組複製**主樹內容（**不用 `git checkout`**：`core.autocrlf=true` 下
blob 是 LF 而工作樹是 CRLF，站內有近百支守衛做 EOL 比對）。

三件**不可以動**的事：
1. 清單只能從 `package.json` 的 `scripts.test` 解析（中央判準在
   `scripts/lib/chain-parse.mjs`，`test-runner-and-chain-hygiene` 在守）。
2. **沙盒的 repo 必須在代號的子目錄**（`P:\repo`，不是 `P:\`）——
   `dirname('P:\src')` 回 `'P:\'`（磁碟機根一定帶尾斜線），會把 `src` 切成 `rc`。
3. **`snapLevel` 必須在 `isFile()` 之前擋掉 SKIP_DIRS** —— worktree 裡的 `.git` 是**檔案**。

### ⭐⭐ 重用沙盒（`--keep`）的 HEAD／index 對齊（Rule 59）
重用時用 `git reset --mixed <headSha>`（移動 HEAD ＋ 重寫 index、**不碰工作樹**），
**不可以**用 `checkout`：工作樹已經被同步成主樹位元組（含未 commit 改動與未追蹤檔），
checkout 必定 `Aborting`。舊版把它吞在空 catch 裡 ⇒ 沙盒的 HEAD／index **永遠停在舊 sha**
⇒ 讀 `git ls-files` 的守衛（`lint-eol-anchors`、`test-v6130`、`test-v6272`、`test-v6378`、
`lib/eol-agnostic.mjs`）**整批漏掃新檔**，而三道驗收全盲。

⭐ 現在有後置斷言：`rev-parse HEAD === headSha`、`diff --cached --quiet HEAD`、
以及同步後的 `ls-files --deleted` 必須為空。跟著的守衛是
`scripts/test-sandbox-head-index.mjs`（＋ `mutcheck-sandbox-head-index.mjs`）。

### ⚠ `index.lock` 殘檔
`reset` 失敗會重試一次，兩次都失敗才 throw。訊息提到 `index.lock` 時：
先確認沒有 git 行程在跑，再看 `.git/worktrees/*/index.lock` 有沒有**陳年殘檔**
（0 位元組、mtime 很舊）—— 實測碰過一顆被舊的空 catch 吞了一整天的。
**搬走（rename）而不是刪掉**，留証。

---

## 突變測試（mutcheck-*.mjs）怎麼跑

它們是**破壞式**的（會暫時改寫 repo 裡的檔），**不在 `npm test` chain 上**
（`test-runner-and-chain-hygiene` 的 A1 在守這件事）。

```powershell
# ① 先用 runner 把沙盒同步好（任何一支 --only 都行，重點是 --keep）
node scripts\run-tests.mjs --workers 1 --drives P --only scripts/test-xxx.mjs --keep
# ② 在沙盒裡跑，**不要在主樹跑**
Start-Process -FilePath 'node' -ArgumentList 'scripts\mutcheck-xxx.mjs' `
  -WorkingDirectory 'P:\repo' -RedirectStandardOutput 'E:\sb\m.log' `
  -RedirectStandardError 'E:\sb\m.err' -WindowStyle Hidden
```

⚠ **絕不與全套並行** —— 會造成一整輪假紅、白跑十幾分鐘。
（Linux VM：建一個只含被突變檔＋守衛＋lib 的小副本（例 `/tmp/mNNN`，node_modules 與 static/cards 用 symlink），
用 python「恰好 1 次」替換改檔 → 跑守衛 → `cp` 還原，逐個突變記錄紅在哪幾條；
⚠ 突變錨點命中 0 次要當場修錨點重跑，不可當成「存活」或「紅」。）

---

## ⚠⚠⚠ 本機全綠不等於 CI 會綠

站內有**整段**守衛是 `PLATFORM-SKIP`：在 Windows 上結構性無效，**只有 CI（ubuntu）會跑**。
最典型的是 `test-v6263-shallow-clone-ci-guards` 的 ④：把 `git` 換成 `#!/bin/sh\nexit 1`
的 PATH shim，實跑 5 支守衛並斷言**條數完全相同**。
Windows 的 `execFileSync` 走 CreateProcess、只認 `.exe`/`.com` ⇒ 那一段在本機從來沒跑過。

⭐ **動到那種段落所守的東西時，本機的 738/738 不構成證據。**
驗法（`device_bash` 就是 Linux）：
```bash
cd $HOME/mnt/ptcg-tw-sim
mkdir -p /tmp/shim && printf '#!/bin/sh\nexit 1\n' > /tmp/shim/git && chmod +x /tmp/shim/git
node scripts/test-vXXXX.mjs                       # real
PATH=/tmp/shim:$PATH node scripts/test-vXXXX.mjs  # nogit：條數與 exit 都必須一樣
```
⚠ mount 的 `node_modules` 是 **Windows binary** ⇒ 需要 esbuild 的守衛要設 `ESBUILD_BINARY_PATH`
指到 linux 版（見上方 Linux VM 跑法），否則會爆。

（2026-09-19 實例：改 `base-blob.mjs` 的失敗語意，本機 738/738 全綠、CI 的 `npm test` 紅。）

---

## CI 現況（v6.772 起，與下面舊段落不同時以這裡為準）

- `Deploy to GitHub Pages`＝build、test (1)～(4)、deploy，六個都綠才算過，約 20 分鐘。測試由 `scripts/ci-shard.mjs` 依 `scripts/lib/ci-durations.json` 分成 4 份同時跑；聯集一定等於整條鏈。
- 每一份各自先跑 `svelte-kit sync`；守衛不可以依賴別支測試順便產生的檔案（Rule 103）。
- 站長電腦（Windows）全套約 55 分，只有 `test-v6740`、`test-v6721`、`test-v6735` 是那台電腦的環境紅；GitHub 上是綠的。

## CI 的真實保護面（現況）

- `deploy.yml` 的 `actions/checkout@v4` 現在是 **`fetch-depth: 0`（完整 clone）** ——
  那批讀歷史的守衛在 CI 上真的會跑。⭐ **`SHALLOW-SKIP` 在 CI 上應該恆為 0。**
  ⚠ 改這裡要同步改 `test-v6263` 的 ⑥（它把現況釘住）。
- `iron-rules-audit.yml` 是 `continue-on-error: true` ⇒ **它從不擋 deploy**。
- ⇒ **真正的保護只有 `deploy.yml` build job 跑的完整 `npm test`**。
  **新守衛一定要進 `package.json` 的 test chain；只加進 `iron-rules-audit.sh` 等於沒加。**
- 過渡期旗標：deploy.yml 的 npm test step 設了 `PTCG_ALLOW_ENV_SKIP: '1'`，
  因為 `playwright` 還不在 devDependencies。**CI 裝好 chromium-headless-shell 之後要把那兩行刪掉**，
  那 10 支有 PW 段的守衛（v6285／6286／6293／6296／6297／6301／6302／6303／6304／6306）才算真的在守。
- 驗綠燈：GitHub API `runs?head_sha=<sha>` → Deploy 那個 run 的 `jobs`，build 與 deploy 兩個 job 的 `conclusion` 都要 `success`
  （token 只讀出來用，不可修改 remote URL）。build job 通常要 12～15 分鐘，每 85 秒輪詢一次即可。

---

## 讀歷史 blob 的失敗分類（Rule 60，踩到 `GIT-UNCLEAR` 時看）

`scripts/lib/base-blob.mjs` 的 `classifyGitFailure` 把 git 失敗分三類：

| 類別 | 判準 | 處理 |
|---|---|---|
| `miss` | 「物件／路徑不在」白名單 | 靜默 `ok:false`（⇒ 呼叫端 `SHALLOW-SKIP`） |
| `env` | 「環境壞了」黑名單（`not a git repository`、`index.lock`、`ENOENT`…） | **throw** |
| `unclear` | 兩邊都對不上（典型：git 可執行但 exit≠0 且沒有 stderr） | `ok:false` ＋ 印 `GIT-UNCLEAR` 並計數 |

⚠ **不能用 exit code 分辨** —— 實測四種情境全部 exit 128，只能看 stderr 的文字。
⚠ 順序是 **env 優先於 miss**。
⭐ 看到 `GIT-UNCLEAR` 不是紅燈，但要去看那一次 git 到底發生什麼事（訊息裡有完整指令）。

---

## 收尾檢查表

- [ ] `node ./node_modules/.bin/svelte-kit sync` →
      `node node_modules/typescript/bin/tsc --noEmit -p .`（基準：54 條既有錯、**TS2304 = 0**）
- [ ] `node scripts/run-tests.mjs` 全套 ⇒ 上方五行判準全部對（Linux VM 則照上方跑法：剩餘 0、FAIL 0，已知偽紅逐一單跑確認）
- [ ] 動到 engine.ts ⇒ `test-evolve-iid-regression` 的 1000 seeds 全過
- [ ] 新守衛的 `mutcheck-*`（或手動突變）在**沙盒**跑完全殺（不與全套並行）
- [ ] 動到 `PLATFORM-SKIP` 段落所守的東西 ⇒ **另外在 Linux 上實跑驗一次**
- [ ] commit 具名列檔（⚠ `git add -A` / `git add .` 永遠禁止）＋push
- [ ] 只看 GitHub API 的 `conclusion`：build 與 deploy 兩個 job 都要 success
- [ ] 要是這版要跑很久（動錦標賽區塊、動 engine），**一開始就跟站長報預估時間**