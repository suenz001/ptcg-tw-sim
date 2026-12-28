---
name: ptcg-push
description: "Use this skill EVERY time the user wants to commit and push changes to the ptcg-tw-sim repo or its sibling ptcg-tw-sim-admin repo. Triggers on push, 推上去, commit, bump version, deploy, release, 出新版, 更新記錄, changelog, 守衛紅了, 守衛過期, 同步落後, bat 要跑哪一支, 正式站沒更新, or whenever a code-editing turn ends with files needing deployment. Encodes which bat deploys WHAT (redeploy-oracle.bat = 玩家前端; 休閒對戰跑前端引擎), the 實測正式站 acceptance test, the Python git-plumbing pipeline, the Windows-MCP PowerShell fallback when device_bash is down, BASE-blob rebuilds, bump 四配套, running the full npm test in batches, sandbox traps, deploy green-light via GitHub API conclusion, server-before-client ordering, guard BASE_SHA must live on main, and the changelog three-step 搬運."
---

# PTCG push & deploy

Deployment skill for the SvelteKit + Firebase project at `E:\ptcg-tw-sim`
(bash mount `/sessions/<id>/mnt/ptcg-tw-sim`). Same conventions for `E:\ptcg-tw-sim-admin`.

姊妹篇：repo 根的 **`IRON_RULES.md`（Rule 24~45）** ＋ skill **`ptcg-card-audit`**（怎麼找 bug、
怎麼寫不是安慰劑的守衛）。動 `effects.ts` / `engine.ts` / `+page.svelte` 前先讀 IRON_RULES。

## 兩段式部署（責任邊界）

- **① 測試站（我負責）**：用本 skill push 到 GitHub `main` → deploy.yml 自動部署到
  **https://suenz001.github.io/ptcg-tw-sim/**。我的工作止於「push + 等 Deploy 綠燈」。
- **② 正式站（Wilson 負責）**：他在測試站確認後，本機跑 bat 上 **www.ptcg-tw-sim.com**。
  **我絕不代跑、不碰正式站。**

### ⚠⚠ 主站是 **VM 上的 nginx**，不是 GitHub Pages

**www.ptcg-tw-sim.com 由 VM 的 nginx 服務**（證據：把檔案寫進 `/opt/ptcg/web`
就能在 `www.ptcg-tw-sim.com` 抓到）。GitHub Pages 只是**測試站**。

⚠ 曾有子代理宣稱「主站是 GitHub Pages、已經自動部署完成」—— **錯**，
而且這種錯會讓人以為改動已經上線而不去提醒站長跑 bat。
**子代理連「主站部署在哪」都會說錯，一律自行核對。**

## ⭐⭐⭐⭐ 三支 bat **各自部署什麼**（2026-09-15 我搞錯過，害三版沒上線 → IRON_RULES Rule 43）

| bat | 真正做的事 | **部署到哪** | 會不會先同步 git |
|---|---|---|---|
| **`redeploy-oracle.bat`** | ssh 進 VM 跑 `~/redeploy-oracle.sh`：git 同步 → `npm run build` → `rsync --delete` 到 `/opt/ptcg/web/` | ⭐⭐ **玩家端前端**（SvelteKit 站台、首頁 changelog、**前端引擎**） | **在 VM 上**同步（見 Rule 44） |
| **`update-tournament.bat`** | 本機 `git fetch origin` + `git reset --hard origin/main` → `node scripts/build-server-engine.mjs` → scp | **錦標賽伺服器權威引擎**（`server-engine.cjs`＋`tournament-pool.json`）＋ `server_admin_patch.js` ＋ `admin.html` | ⭐ **會**（本機） |
| `update-admin-full.bat` | 只 scp `admin.html` ＋ `server_admin_patch.js` ＋ `oracle_admin_update.sh` ＋ icons | **admin 後台**（是 `update-tournament.bat` 的**子集**，⛔ **完全不碰玩家前端**） | ⚠⚠ **不會** |
| `update-admin-only.bat` | 只 scp `admin.html` | admin 後台 | ⚠⚠ **不會** |

### ⭐⭐⭐ 最關鍵的那句話（我就是漏了這句才出事）

**休閒對戰跑的是「玩家瀏覽器裡的前端引擎」，只有錦標賽才是伺服器權威。**

⇒ 只要動了 `src/lib/game/**`（引擎、卡片效果），
**`redeploy-oracle.bat` 與 `update-tournament.bat` 兩支都必跑** —— 缺 `redeploy-oracle.bat`
就是「只有錦標賽的玩家吃到修正，休閒對戰完全沒變」。
順序：先 `update-tournament.bat`（server）再 `redeploy-oracle.bat`（client）。

**部署清單的判準表**：

| 改到什麼 | 必跑 |
|---|---|
| `src/lib/game/**`（引擎、卡片效果） | `update-tournament.bat` ＋ **`redeploy-oracle.bat`** |
| `src/routes/**`、`src/lib/*.ts`、`static/*`（含 changelog） | **`redeploy-oracle.bat`** |
| `oracle-admin/server_admin_patch.js`、`oracle-admin/admin.html` | `update-tournament.bat`（超集且會同步 git） |
| `static/cards/*`（卡池） | `update-tournament.bat` ＋ `redeploy-oracle.bat` |
| 只改 `docs/`、`IRON_RULES.md` | 不必跑 bat |

### ⛔⛔ 2026-09-15 的事故（別再犯）

我在 v6.385 的內部紀錄寫「跑 `update-tournament.bat`＋`update-admin-full.bat`（**前端與首頁
changelog**），**不必**跑 `redeploy-oracle.bat`」，v6.386 又照抄一次。
⇒ **v6.384／v6.385／v6.386 三版的玩家端前端一版都沒上線**，正式站的 changelog 第一則卡在
**v6.382**，而站長以為早就部署好了。休閒對戰整整三版沒吃到引擎修正。

- ⚠⚠ **寫部署段之前，一律重新 `cat` 那幾支 bat，禁憑印象、禁抄上一版的部署段。**
  上一版的部署段可能就是錯的（這次就是連錯兩版）。
- ⚠ 「只動引擎、沒動 `server_admin_patch.js`」**不是**跳過 `redeploy-oracle.bat` 的理由 ——
  引擎同時活在玩家前端 bundle 裡。

### ⭐⭐⭐ 驗收：**bat 沒報錯 ≠ 部署成功**

```bash
curl -s https://www.ptcg-tw-sim.com/changelog.html | head -c 400   # 正式站第一則的版本號
curl -s https://suenz001.github.io/ptcg-tw-sim/changelog.html | head -c 400   # 測試站
curl -s https://www.ptcg-tw-sim.com/_app/version.json             # 時間戳有沒有變
```

**兩邊第一則的版本號不一樣，就是還沒部署完**，不管 bat 印了什麼。
每次告訴站長「可以跑 bat」之後，等他回報跑完，**要實測這一項再宣布完成**。
（在 Wilson 機器上用 `Invoke-WebRequest -UseBasicParsing`；雲端 curl 會被代理擋。）

### ⚠⚠ 其他注意事項

- ⚠⚠⚠ **站長的本機工作樹會落後**（曾停在 v6.258 而 HEAD 已是 v6.260）
  ⇒ 跑兩支 admin bat 會把**舊檔**上傳到伺服器，而且**不會有任何警告**。
  ⭐ 通則：只要牽涉 `server_admin_patch.js` 或 `admin.html`，一律叫站長跑 `update-tournament.bat`。
- `update-tournament.bat` 會 **pm2 restart（斷線 2~5 秒）** ⇒ **離峰、無錦標賽進行中時跑。**
- 卡在 `Unlink of file 'admin.html' failed` ⇒ 先跑 repo 根的 `fix-git-lock.bat`。
- `git reset --hard` 會丟掉本機未提交的修改 ⇒ **能用 bat 就用 bat，不要叫站長手打 git。**
- ⭐ **任何人（含子代理、含我自己的記憶）給的 bat 清單一律自己核對一次** ——
  `grep` `oracle-admin/*.bat` 裡的 `scp` / `ssh` / `/opt/ptcg`，看它到底送了哪些檔、送到哪裡。

## ⚠⚠ VM 的 `~/redeploy-oracle.sh` 曾用 `git pull` ⇒ 必然衝突（2026-09-15 已改掉）

**症狀**（站長跑 `redeploy-oracle.bat` 時）：

```
error: Your local changes to the following files would be overwritten by merge:
        src/lib/home-video.json
        static/home-video.json
Aborting
*** Build / Deploy FAILED ***
```

**根因**：`scripts/fetch-latest-video.mjs`（v6.166 首頁「最新影片」）在 **build 時**抓 YouTube RSS，
寫回 `src/lib/home-video.json` 與 `static/home-video.json` —— **這兩個檔是 git 追蹤的**
⇒ VM 上每 build 一次工作樹就髒一次，下次 `git pull` **必然**衝突。
之前沒爆只是因為抓到的值碰巧沒變；站長 9/14 上傳新影片後值變了，當場炸。

- ⭐ **已修**：VM 的 `~/redeploy-oracle.sh` 第 5 行改成
  `git fetch origin && git reset --hard origin/main`（備份在 `~/redeploy-oracle.sh.bak`）。
  這正是 `update-tournament.bat` 本來的寫法 ⇒ 三支部署腳本同一個判準（Rule 38）。
- ⭐ **通則：部署腳本同步 repo 一律 `fetch` + `reset --hard`，不要用 `pull`。**
  部署目錄是拋棄式建置產物，本機改動沒有一個是該保留的。
- ⚠ 排查「是不是真的有人改過」：`git diff --ignore-cr-at-eol --numstat`
  —— 檔案從清單裡消失＝純 CRLF/LF 差異，安全可丟。
- ⚠ `~/redeploy-oracle.sh` **不在 repo 裡**，改它要請站長在 VM 上執行，
  且必須「備份 ＋ 行號與內容雙重錨定」：
  `cp ~/x.sh ~/x.sh.bak && sed -i '5s|^git pull$|…|' ~/x.sh && cat -n ~/x.sh`
- ⚠⚠ 站長常常**人已經在 VM 的 ssh session 裡**（提示字元 `ubuntu@instance-20260211-1158`），
  這時給他的指令**不要再包一層 ssh**（金鑰不在 VM 上，必然 `Permission denied`）。
  **先看他貼回來的提示字元再決定指令要不要帶 ssh。**

### ⭐⭐⭐ 部署順序：**「client 送新欄位、server 要認」的改動一律 server 先上**

⚠⚠ 只要這一版是「前端開始送一個新欄位、後端要讀它」，**必須先讓 server 端上線**，
再讓前端上線。順序反了會**產生永久髒資料**。

**實例（v6.261 休閒診斷指紋）**：若只跑 `redeploy-oracle.bat` 讓**前端先上線**，
VM 上的**舊 server** 會把休閒模式的診斷列寫成**沒有 `mode` 欄位**的紀錄；
那些列之後被 `$ne: 'casual'` **永久歸進錦標賽批**，資料髒掉而且**事後無法回頭分**。

⇒ 出這種版時，在 push 後的告知裡**明寫 bat 的執行順序**，不要只列「要跑哪幾支」。

⚠ 另一種同型：**改到 `engine.ts` 的 `RESOLVE_SELECTION` / `sanitizeSelectedIids` 閘**時，
錦標賽伺服器端要重建 `server-engine.cjs` 並跑 `update-tournament.bat` 才生效
—— 在那之前線上賽事端跑的是**比較寬鬆的舊版**（是 fail-open，不是 fail-closed），
**要在告知裡明講**。

## Top-level 流程

1. 編輯程式碼（大檔用 BASE-blob + os.write，見 Rule 3）
2. **push 前跑完整 `npm test`**（在 /tmp 沙盒，見「push 前驗證」）— deploy build job 會跑完整
   npm test，改 effectKey/斷言弄壞既有 test 會 build fail
3. **bump 四配套**（見下一節，缺一必紅）
4. changelog → 見最末尾「首頁 changelog 撰寫規範」（判準比「玩家可見」更嚴）
   ⚠ **v6.264 起首頁 changelog 改成兩檔結構**，見最末尾「新結構」一節
5. 用 **Python git-plumbing pipeline** commit + push（禁 raw git add/commit）
   ⚠ **device_bash 掛掉時改走 Windows-MCP PowerShell**，那裡 `git add/commit/push` 可直接用（見下節）
6. **用 GitHub API 的 `conclusion` 欄位驗 Deploy 綠燈**（不靠時長、不誤判紅綠）
7. 派 **Opus 5 對抗性審查**（重大改動）＋ 寫長期記憶 ＋ 告知站長要跑哪幾支 bat
8. ⭐ 站長回報跑完 bat 後，**實測正式站 changelog 第一則的版本號**才算真的收尾

## ⭐⭐ `device_bash` 掛掉時的替代管道：Windows-MCP PowerShell（2026-09-15 起）

**症狀**：`mcp__remote-devices__device_bash` 回
`sandbox-helper: no Plan9 drive shares mounted under /mnt/.virtiofs-root/shared`
（微軟 2026-09-08 的 Windows 更新造成）。
`device_list_dir` / `device_stage_files` / `device_commit_files` **仍然可用**。

**替代**：`ToolSearch(query="select:mcp__remote-devices__Windows-MCP__PowerShell,mcp__remote-devices__Windows-MCP__FileSystem")`

- ⚠ **每次呼叫上限約 50 秒**（device 層 60s 斷線），**不可以在裡面 `Start-Sleep`**。
  要等就用**雲端 Bash 的 `sleep`** 再回頭呼叫 PowerShell 輪詢。
- ⚠ 每次是新的 shell ⇒ 每個指令都要先 `Set-Location 'E:\ptcg-tw-sim';`。
- ⭐ 長工作（完整 npm test 約 20 分鐘、免疫網約 20 分鐘）用
  `Start-Process node -ArgumentList '...' -WorkingDirectory 'E:\ptcg-tw-sim' -WindowStyle Hidden -PassThru`
  背景跑，再輪詢 `Get-Content x.out.txt -Tail 3 -Encoding UTF8`。
- ⭐ **`git` 完全可用**（`git add` 具名列檔／`commit -F`／`push` 都正常，
  不需要 Python plumbing —— 那條規則是為了繞過 mount 的 broken index，PowerShell 沒這問題）。
  LF→CRLF 警告是 `core.autocrlf=true` 的常態，不是錯誤。
- ⚠⚠ **`ssh` 在這個工具下捕捉不到任何輸出**（stdout/stderr 都空，重導檔也拿不到）
  ⇒ 要診斷 VM 只能請站長自己貼。
- ⭐ GitHub API 查 CI：雲端 Bash 的 curl 被代理擋（403），要用站長機器上的
  `Invoke-RestMethod -Uri 'https://api.github.com/repos/suenz001/ptcg-tw-sim/actions/runs?per_page=4' -Headers @{'User-Agent'='ps'}`。
- ⭐ 寫 patch 腳本用 `Windows-MCP__FileSystem` 的 `mode:'write'`（UTF-8 乾淨），
  再用 PowerShell `node __m6a\xxx.mjs` 跑 —— 比在 PowerShell 裡塞多行字串可靠得多。

### ⭐ CRLF 檔案做 patch：必須用行號，不能用字串比對

`docs/changelog-internal.md`、`IRON_RULES.md` 都是 **CRLF**。
用 JS 模板字串（LF）做 `s.split(a).length-1` 比對 ⇒ **恆為 0 次命中**，錯誤訊息長得像「找不到」。
另外像 `### 【七】部署` 這種標題在多版本段落裡會**命中好幾次**。

⭐ 正解：

1. 先偵測行尾：`(raw.match(/(?<!\r)\n/g)||[]).length !== 0` ⇒ 混用就中止
2. `raw.split('\r\n')` 成陣列
3. **錨點逐字核對**幾個關鍵行號（`expect(97, '### 【六】沒有動的')`），對不上就 `process.exit(1)`
4. `L.splice(行號-1, 幾行, ...新內容)` —— **先改行號大的再改小的**，避免漂移
5. `L.join('\r\n')` 寫回

## ⭐⭐⭐ bump 的**四配套**（漏一項 build 必紅）

1. `src/lib/version.ts` 的 `VERSION`
2. `oracle-admin/admin.html` 的 **`window.SITE_VERSION_HINT`**（`test-v6272` 有「版本一致」斷言）
3. `scripts/test-v6272-firestore-read-reduction.mjs` 的 **`PREV_SHA`（＝上一版 sha）**
   ＋ **`PREV_ALLOWED`**（本版動到的 `src/` 與 `static/` 檔案清單，**JS 預設 sort 後的順序**）
   ⚠ `-`(0x2D) < `.`(0x2E) ⇒ `changelog-archive.html` < `changelog-bodies.html` < `changelog.html`
4. `scripts/test-v6264-changelog-lazy-body.mjs` 的 **`BASE_SHA`（＝上一版 sha）**
   —— 只有「本版動了 changelog」時需要前移；admin-only 版由 F0 短路涵蓋

⭐ 再加兩項檢查：
- **這一版有沒有踩到別人 pin 死的版本號／整檔 sha256／逐字 blob 比對**（見「守衛的兩條紀律」E 與 F）
- ⭐⭐ **每一個 `BASE_SHA` / `PREV_SHA` 都要是「留在 main 上的那一顆」**（見紀律 E 的第二半）

⚠ **純文件版（只改 `IRON_RULES.md` / `docs/`）不必 bump** ——
沒動 `src/` 與 `static/` ⇒ `test-v6272 ⑩` 的差集不變、`test-v6264 F` 走同一條路徑。
但**只改 changelog 文字**（在 `static/`）**仍要 bump**（SW 會餵舊的 changelog.html）。

## CRITICAL iron rules（全都被違反過）

### Rule 1: Svelte 模板特殊字元必須 HTML-entity 跳脫
`src/routes/**/*.svelte` 的**模板區**（非 &lt;script&gt;）出現 `{ } < >` 會讓 vite-plugin-svelte
build fail。changelog/help 文字一律寫 `&#123; &#125; &lt; &gt;` 或全形 `｛｝＜＞`。

### Rule 2: 禁 `git status` / `git add` / `git commit`（**限 bash mount 管道**）
mounted `.git/index` 會回 `fatal: unknown index entry format`。一律用下方 Python pipeline
（`GIT_INDEX_FILE` 溫度 index）。
⚠⚠ 除了會壞掉之外，**`git status` 還會刷新 mount 的 index**，讓後續判斷更不可信。
要知道「遠端現在在哪」用 **`git ls-remote origin main`**。
⭐ **例外：走 Windows-MCP PowerShell 時這條不適用** —— 那是 Windows 原生 git，
`git status/add/commit/push` 全部正常（但 `git add -A` 仍然禁止，見下）。

### Rule 2b: ⚠⚠⚠ **`git add -A` / `git add .` 永遠禁止**
repo 根長期躺著大量未追蹤檔：`scripts/tmp*.mjs`、`_repro*`、`sim_*.ts`、
`src/lib/game/ai.ts.backup`、`static/music/*.mp3`、`oracle-admin/icons/*.png`、
以及 **`oracle-admin/firebase-admin-key.json`（Firebase 服務帳號金鑰）**。
⇒ **commit 一律具名列檔**，並在 commit 前斷言 `git diff --cached --name-only` 的檔數等於預期。

### Rule 3: 大檔用 BASE-blob 改，禁 disk 讀寫後再讀
`effects.ts`(>1MB)/`routes/+page.svelte`/`game/+page.svelte`(1.4MB)：mount 讀取會 mid-UTF8
截斷。一律 `git cat-file -p <BASE>:<path>` 讀 → Python replace → `os.O_WRONLY|O_TRUNC|O_CREAT`
+ os.write 寫。**Edit 工具改 .ts 會 NUL 損壞**（連小檔也是）。
⚠ **站長的本機工作樹也可能同步落後** ⇒ **一律以 BASE blob 為準，不要以 mount 的檔案內容為準。**

### Rule 4: ⭐push script 內用 `files={}` 從 BASE-blob 確定性重建每個檔
**這是最容易踩雷、也最重要的一條**：改完 code 到 push 之間，某些操作會讓 mount 的小 .ts 檔
**還原回 BASE**（丟失剛改的內容）。**正確做法**：push script 裡對**每一個**要改的檔，用
`head(path)` 讀 BASE blob + 套用**與編輯時完全相同的 `rep()` replace**，得到確定性的修後
bytes 放進 `files` dict。只有「新檔」(test) 才 disk_read。
⚠⚠ **`files` 的 key 不得重複指派** —— 同一個檔被兩段各自 `head()` 重建、後面那段蓋掉前面 ⇒
前一段的修改**靜默消失**（v6.328 真的踩到）。
⇒ 用 `def put(p, c): assert p not in files, p; files[p] = c`，**不要直接 `files[p] = …`**。

### Rule 5: push 失敗在**新 commit** 修（別 force-push）；先分清 build 掛 vs deploy 掛
見下方「Deploy 綠燈驗證」——build 掛=我的 code；deploy-pages@v4 掛=Pages 服務端 transient。

### Rule 6: ⚠⚠ 用 `git push <sha>:refs/heads/main` 推之後，**後續 patch 的 base 必須是那個 sha**

標準 pipeline 是直寫 `.git/refs/heads/main`。但當 mount 上 `.git/HEAD.lock` 殘留且沙盒
**無權刪除**時，會改走 `git push <commit-sha>:refs/heads/main` 繞過 ——
**這條指令不會更新本地 ref**，`git rev-parse HEAD` 仍指向前一版。

**事故（v6.126）**：下一版照慣例用 `git cat-file -p HEAD:<path>` 當 base，讀到**兩版之前**的
內容，**把上一版的整批改動無聲回捲**。是上一版的守衛從 9 PASS 掉到 4 PASS 才發現。

**規則**：
1. 只要這一版是用 sha push 的，**下一版的 `BASE` 一律寫死那個完整 sha**，禁用 `HEAD:`。
2. `commit-tree -p <parent>` 的 parent 同理。
3. **每次 patch 完，先跑上一版的守衛當金絲雀**。
4. push 完把 sha 記在回應裡，下一輪要用。
5. **斷線／重派之後**：先 `git ls-remote origin main` 拿遠端 sha。⚠ **絕不用 `git status`**。

```python
BASE = '8036faddec8d1f70224eacb048a23ec37f02c140'   # ⚠ 上一版的 sha，不是 HEAD
def head(p):
    return subprocess.run(['git','-C',REPO,'cat-file','-p',BASE+':'+p],
                          capture_output=True).stdout.decode('utf-8')
...
subprocess.run(['git','-C',REPO,'commit-tree',tree,'-p',BASE], ...)
```

⭐ **push 之後一定要做的兩件事**：
1. `git diff --name-only <BASE> <SHA>` —— 確認差異檔案清單**剛好等於**你打算改的那幾個。
2. 逐檔 `git cat-file -p <SHA>:<f> | sha256sum` 對照**沙盒工作樹**的 sha256 ——
   確認推上去的內容與你實測過的內容**逐位元相同**。

### ⚠⚠ Rule 7: 告訴站長「可以跑 bat」之後，**不要再在同一個工作樹上開下一版**
部署 bat 的 `git reset --hard origin/main` **以 GitHub 為唯一真相** ⇒
本機任何「已 commit 但還沒 push」的東西都會被清掉（v6.383 真的發生，靠 `git reflog` 撿回來）。
真的要接著做，先跟他說一聲「我手上還有沒推的東西，先別跑 bat」。

## push 前驗證（跑完整 npm test）

⭐ v6.772 起 GitHub 上的測試拆成 4 份同時跑（test (1)～(4)），與 build、deploy 全綠才算過，約 20 分鐘；本機改用 `scripts/run-tests.mjs`，見 `ptcg-full-suite`。以下為較早的說明。

deploy build job = `npm ci → 補裝 rollup/esbuild → anti-pattern-lint → coverage →
**完整 npm test** → vite build`。本機 `npm run build` **不含** npm test。

⚠ 完整 `npm test` 已 **720 步**（2026-09），而且後段（v6.23x 傷害預估、v6.30x）單支就要
20~40 秒 ⇒ **一批 8~14 支**跑，避開沙盒 ~170s bash timeout。
遇到 `exit 124` 就**把批次切一半**，不要當成守衛壞掉。
⭐ 走 PowerShell 管道時用 `__m6a/v384_runall.mjs` 那種 runner 背景跑整條 chain（約 20 分鐘），
輪詢輸出檔的「進度 N/720，紅 M」。

### 沙盒重建（Linux）
mount 的 node_modules 可能是 Windows binary。在 `/tmp/wNNN`：
`git archive <BASE> | tar -x -C /tmp/wNNN`，
node_modules **獨立放 `/tmp/nmNNN`**（對 mount 的 `node_modules/*` 逐一 `ln -sfn`），
再把 `@esbuild` 換成真的 linux-x64：
`curl -sSL "https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-<VER>.tgz" | tar xz -C /tmp/nmNNN/@esbuild/linux-x64 --strip-components=1`
（VER 從 `node_modules/esbuild/package.json`），然後
`ln -sfn /tmp/nmNNN /tmp/wNNN/node_modules`、`export ESBUILD_BINARY_PATH=/tmp/nmNNN/@esbuild/linux-x64/bin/esbuild`。
驗環境：`node scripts/test-selection-ui.mjs`。

### ⭐⭐⭐ 沙盒**一定要有 `.git`** —— 用 `objects/info/alternates`，**不要 fetch**
沒有 `.git` 的沙盒會讓這幾支變成**假訊號**：
`test-lib-strip-comments` / `test-lib-strip-markup-sections`（**假紅**）、
`test-v6272 ⑩`（SHALLOW-SKIP ＝ **假綠**）、`test-v6264 F`（同上）、`test-v6265 F4/F5`、
`test-v6309` 的 HEAD-FAIL 對照。
`git fetch` 走 mount **超過兩分鐘還跑不完**（工具上限 ~170 秒 ⇒ 一定逾時）。正解三行：

```bash
cd /tmp/wNNN && git init -q
echo /sessions/<id>/mnt/ptcg-tw-sim/.git/objects > .git/objects/info/alternates
git update-ref refs/heads/main <BASE_SHA> && git symbolic-ref HEAD refs/heads/main
```
⇒ 三秒完成。⚠ 補上 `.git` 之後**要把先前跑過的批次重跑**。

### ⭐⭐ 兩張「免疫測試網」（走 PowerShell 管道時的等價做法）
`%TEMP%\lf340`（**完整** clone）＋ `%TEMP%\sh385`（**淺** clone，depth 1），
`core.autocrlf=false`、從 commit sha 拉、node_modules 用 junction。
⇒ 完整那張驗「有歷史時 HEAD-FAIL 真的在跑」，淺那張驗「CI 的淺複製環境不會假紅」。
用 `__m6a/v386_net.mjs <sha> <dir> <tag>` 這種 runner 背景跑，輪詢 `v386_net_<tag>.out.txt`。

### ⚠⚠ 沙盒維運的三個坑
- **`/tmp` 只有 ~9.6G**。滿了以後 esbuild 只會說 `no space left on device`，
  看起來像那支守衛壞了。**先 `df -h /tmp`**，清掉舊沙盒。
- ⚠⚠⚠ **清舊沙盒前先確認 `node_modules` 不是 symlink 指過去** ——
  曾 `rm -rf /tmp/w328` 把 `/tmp/w331/node_modules` 一起弄斷（`Cannot find package 'esbuild'`）。
  ⭐ 所以上面才要求 node_modules 放 `/tmp/nmNNN`，**別串成依賴鏈**。
- **`npx tsc` 會抓到別的 tsc**（印「This is not the tsc command you are looking for」）
  ⇒ 一律 `node node_modules/typescript/bin/tsc --noEmit -p .`，且先
  `node ./node_modules/.bin/svelte-kit sync`（否則 TS5083 短路）。
  **基準：54 條既有錯、TS2304 = 0。**

⚠ 背景 nohup 在沙盒 sleep 間會被 SIGKILL；用前台分批跑。
**改 effectKey/斷言前必 `grep scripts/` 找有無既有 test 斷言舊值並同步更新。**

---

# ⭐⭐ CI 的真實保護面（2026-08-29 查清楚，別再假設）

- `deploy.yml` 的 `actions/checkout@v4` **沒有 `with:`** ⇒ 用預設 **`fetch-depth: 1`**（淺複製）。
  任何需要「讀歷史 blob」的守衛在 CI 上都拿不到歷史。
- `iron-rules-audit.yml` 是 **`continue-on-error: true`** ⇒ **它從不擋 deploy**。

⇒ ⭐ **真正的保護只有 `deploy.yml` 的 build job 跑的完整 `npm test`。**
⇒ ⭐⭐ **新守衛一定要進 `package.json` 的 test chain；只加進 `iron-rules-audit.sh` 等於沒加。**

⚠ 曾有 **8 支守衛**在淺複製環境下 SKIP 或**靜默掏空** ——
最惡劣的寫法是 `catch { console.log(); return; }`：**PASS 條數不變、外表看不出來**。

⭐ 已建中央 helper **`scripts/lib/base-blob.mjs`**：拿不到歷史 blob 時
印 `⚠⚠ SHALLOW-SKIP` 並在結尾做總結；**不可 fail-open**。

🔨 **待辦**：`fetch-depth: 0` **尚未上**。要先確認「完整 clone 下整條 test chain 全綠」才能上。
⭐ 現在有了「沙盒 alternates」＋「兩張免疫網」，**每一版都可以在完整歷史下先驗一遍**。

---

# ⭐⭐ 守衛的兩條紀律

## E. ⭐⭐ **過期的版本 pin 會靜默失效** —— 守衛絕不可以 pin 死版本號

一條斷言若寫成「首頁 changelog 第一則必須是 **v6.2XX**」或「`BASE_SHA` ＝ **某一版的 sha**」，
那**在那一版被取代的當下，它就不再守任何東西了** —— 而且**不會紅**。

**實例**：`test-v6265` 的 server pin **自 v6.268 起就沒在守**，到 **v6.270 才炸出來**。
⚠ **CI 的淺複製會讓它 SKIP，所以在 CI 上看不出來。**

⭐ **修法：改成「不綁版本」的等價條件** —— 單調遞減／tail sha256／「≥ 某版且兩邊一致」。
⚠ 變體：**pin 整檔 sha256** —— 合法改一個常數就誤紅。只鎖「不許變的那個區塊」。

### ⭐⭐⭐ E-2：`BASE_SHA` 必須是**留在 `main` 上的那一顆**（IRON_RULES **Rule 45**）

2026-09-15 Fable 5 複審 v6.386 抓到：`test-v6386` 的 `BASE_SHA` 填了 `82f40f57`
（v6.385 **amend 前**的中途 commit）。

```
git branch -a --contains 82f40f57   →（空，不在任何分支）
git branch -a --contains e0f26950   → main / origin/main
```

懸空 commit 不被任何 ref 保護 ⇒ 本機 `git gc` 之後消失 ⇒ `hasBaseCommit()` 轉成
`SHALLOW-SKIP` ⇒ **整個 HEAD-FAIL 靜默失效，而守衛看起來還是全綠**。

- ⭐ 每次寫或 bump `BASE_SHA`／`PREV_SHA` 必驗：
  **`git branch -a --contains <sha>` 一定要印得出 `main`。**
- ⭐ 在該常數上方把這條規範與驗法**寫死在註解裡**，讓下一版的人看得到。
- ⚠ 最容易踩到的情境：本版 push 過一次、發現問題後 `commit --amend` 再 force push
  —— **新的 sha 才在 main 上**，而我手上記著的往往是 amend 前那顆。
- ⚠⚠ **通則：「守衛全綠」不等於「守衛有在守」。** 會 skip 的區段（淺複製、缺歷史、缺檔案）
  必須在輸出印出 SKIP，而且**每一版都要確認它沒有在本機 skip**。

## F. ⭐ 既有守衛被本版弄紅了 —— **先假設守衛是對的**

⭐ **預設紀律：照它說的修，絕不用「放寬判準／加白名單／改斷言」讓它變綠**，
除非能提出**行為端證明**說明為什麼這個案例確實安全。
實例：v6.266 被 `test-v6229`／`test-v6119`／`test-v6240` 抓；
v6.269 被 `test-admin-helper-scope` 的 acorn 掃描抓到跨 IIFE runtime 炸彈。

### ⭐⭐⭐ 但有一類例外（IRON_RULES **Rule 40**）：**意圖沒被破壞，只是觀測點被本版蓋住**
判準只有一句：**「它原本要守的那個意圖，本版有沒有破壞掉？」** v6.331 一次遇到三種：

1. **釘死字面量** —— `test-v6175` 把 AI 保險絲的 payload 釘成字面量 `[]`，改走中央 helper 就紅。
   ✅ 改成「`[]` **或** `aiStuckSelectionPayload(...)`」二選一（**不可放寬成「任意運算式」**，
   那樣寫成 `undefined` 也會綠），並補反安慰劑：換成 `undefined` 必須紅。
2. **整檔逐字 pin** —— `test-v6265` **F4 把 `engine.ts` 逐字釘在某版 blob**。
   ⚠⚠ **凡是要動 `engine.ts` 的版本都會被它擋**（在有完整歷史的環境）。
   ✅ 照該檔既有慣例，本版的合法新增用 `// >>> vNNNN-xxx` / `// <<< vNNNN-xxx` 哨兵框起來，
   寫一個剝除器，剝掉之後仍必須逐字等於 BASE blob；⭐ **並斷言「剝除後真的有變」**
   （`ok(s2 !== s1, 'vNNNN 的哨兵不在了（剝除器過期）')`）——
   沒有這一條，日後哨兵被刪掉，剝除器會靜默變成 no-op。
   ⚠⚠ **寫剝除器的註解時，不要把被釘住的那行字面量原樣抄進註解** ——
   會讓 `count(...)` 或 `find(l => l.includes(...))` 型的守衛多抓到註解行而假紅（v6.385 踩過）。
3. **新防護層把舊守衛的觀測點蓋住** —— `test-v6330` C3 斷言「送做不到的層數之後不可以是
   『pending 關掉且沒退化』」，但 v6.331 的中央閘會先把它退回。
   ✅ 改成**兩層各自驗**：走 `applyAction` 驗新的第一層，**直呼 `RESOLVERS.get(key)`** 驗第二層。
   ⚠ 只改成驗第一層＝**把上一版的修正守空了**。

⭐ **通則：加防護層時要主動去看「哪幾支舊守衛的斷言路徑被我擋掉了」。**

⚠ 反過來也要警覺：**新加的守衛若一次都沒紅過，先懷疑它是安慰劑**
（見 `ptcg-card-audit` 的「守衛安慰劑十三種型態」）。

---

## The Python git-plumbing pipeline（refined 範本）

```python
import os, subprocess, tempfile
REPO='/sessions/<id>/mnt/ptcg-tw-sim'
BASE='<上一版的完整 sha>'
def head(p):
    r=subprocess.run(['git','-C',REPO,'cat-file','-p',BASE+':'+p],capture_output=True); assert r.returncode==0,r.stderr.decode(); return r.stdout.decode('utf-8')
def rep(s,a,b,n=1):
    c=s.count(a); assert c==n, f'期望 {n} 次，實際 {c} 次：{a[:80]!r}'; return s.replace(a,b)
files={}
def put(p,c):
    assert p not in files, f'⛔ 同一個檔被指派兩次：{p}'   # ⚠ Rule 4 的靜態檢查
    files[p]=c

put('src/lib/version.ts', rep(head('src/lib/version.ts'), "VERSION = '6.330'", "VERSION = '6.331'"))
put('oracle-admin/admin.html', rep(head('oracle-admin/admin.html'), "SITE_VERSION_HINT = '6.330'", "SITE_VERSION_HINT = '6.331'"))
# … 其餘檔案同理；新 test 檔才從沙盒 disk_read

idx = tempfile.mktemp(suffix='.idx')
env = dict(os.environ, GIT_INDEX_FILE=idx)
def g(a):
    r=subprocess.run(['git','-C',REPO]+a,capture_output=True,env=env)
    if r.returncode: raise SystemExit(' '.join(a)+'\n'+r.stderr.decode())
    return r.stdout
g(['read-tree', BASE])                      # ⚠ 先 seed，否則 write-tree 產空 tree、commit 刪光所有檔
for p,c in files.items():
    sha = subprocess.run(['git','-C',REPO,'hash-object','-w','--stdin'],
                         input=c.encode('utf-8'), capture_output=True, env=env).stdout.decode().strip()
    g(['update-index','--add','--cacheinfo', f'100644,{sha},{p}'])
tree = g(['write-tree']).decode().strip()
c = subprocess.run(['git','-C',REPO,'commit-tree',tree,'-p',BASE], input=MSG.encode('utf-8'),
                   capture_output=True, env=env)
sha = c.stdout.decode().strip()
# push：優先直寫 ref；HEAD.lock 殘留時改走 push <sha>:refs/heads/main（⚠ 見 Rule 6）
subprocess.run(['git','-C',REPO,'push','origin',f'{sha}:refs/heads/main'])
```

**不可動的 invariants**：`GIT_INDEX_FILE` 唯一 temp path；`read-tree <BASE>` 先 seed；
`hash-object -w --stdin` 用 bytes。CRLF：`game/+page.svelte` 工作樹 CRLF、BASE blob LF；
BASE-blob 流程自然給 LF(diff 乾淨)。**`.bat` 必須 CRLF；`admin.html` 必須 LF。**

⚠⚠ **雲端 session 有時 push 不出去** —— 這時就把 commit 建好（寫進 ref），
**請站長自己 push**，不要硬試。

### ⚠⚠ bat 掛在 `index.lock: File exists` 的真根因
訊息叫人「關掉 VS Code/SourceTree」是**誤導** —— 實際是**孤兒 `git reset --hard` 程序卡死**。
判準：**看累計 CPU**（跑了 7 小時、累計 CPU 只有 1 秒、隔 6 秒再看完全沒動 ⇒ 卡死）。
修法：`Stop-Process -Id <pid> -Force` → 刪 `.git\index.lock` 與 `.git\HEAD.lock` → `git rev-parse HEAD` 驗證。
`reset --hard` 只寫工作樹與 index、**不寫 object db**，中途 kill 不會壞資料。

## ⭐Deploy 綠燈驗證（用 API conclusion,別靠時長、別誤判紅綠）

**時長會騙人**：deploy 掛的 run 仍顯示 3m+(時間花在 build job)。**只看 `conclusion`**。
- `.../actions/workflows/deploy.yml/runs?per_page=1` → run 的 `conclusion`(success/failure)。
- `.../actions/runs/<id>/jobs` → **build** 與 **deploy** 兩 job 各自的 `conclusion`。
  ⚠ **兩個都要是 success 才算綠燈**；build 完成後 deploy 還會排隊 1~2 分鐘，別太早下結論。
- 兩類根因：① **build 掛** = 我的 code/test 問題 → 看哪個 step、grep 既有 test。
  ⭐⭐ 例外（IRON_RULES Rule 95，v6.672 2026-11-27）：**本機（含乾淨 clone＋Node 20＋`npm ci`）綠、CI 穩定紅、本版沒動那支守衛** ⇒ 先懷疑 **CI 的套件版本不是 lock 的版本**，不要先當偶發、也不要先懷疑測試鏈副作用。
  排查：①CI log 的安裝步驟有沒有「changed／removed N packages」②`npm view <套件> version` 查 CI 當天最新版 ③本機 `npm i <套件>@<那版>` 實跑重現 ④修 CI 讓它回到 lock（不要改守衛去配合漂移版本）。
  實例：舊的補裝步驟 `npm install … --no-save --no-package-lock` 忽略 lock 重算整棵樹（changed 198），svelte 5.59.2（lock 5.55.4）讓 test-lib-strip-markup-sections D-4 只在 CI 紅。
  現行做法：workflow 補裝平台 binary 一律走 `scripts/ci-ensure-platform-binaries.mjs`（只缺時照 lock 版本補、補完驗證頂層版本＝lock，漂移就紅）；run 步驟禁 `--no-package-lock`／不帶版本的 `npm install`／`npm update`（test-v6380 C2～C6 守）。
  ② **build 全綠、deploy-pages@v4 掛**（~12s 快 fail，annotation="Deployment failed, try again later."）
  = **GitHub Pages 服務端 transient** → **等 5-10 分鐘再空 commit 重觸發**（同 HEAD tree）。
- 用 `.../check-runs/<deploy_job_check_run_id>/annotations` 讀確切 error（annotations API 公開）。

### ⚠⚠ 綠燈驗證的實務限制（工具會靜默失敗）
- `mcp__workspace__web_fetch` 打 **`api.github.com` / `raw.githubusercontent.com` 會回空白**。
- in-app 瀏覽器 `preview_start` 打 `api.github.com` 會**逾時 180 秒**。
- ⭐ 沙盒 `node -e "fetch('https://api.github.com/…')…"` 可用；
  ⭐ 雲端 Bash 的 `curl` 打 api.github.com **被代理擋（403）**；
  ⭐ 站長機器的 PowerShell `Invoke-RestMethod` 可用。

⇒ ⚠⚠ **絕不可以因為「拿不到資料」就宣稱綠燈。**
拿不到就**老實說拿不到**，請站長自己看一眼。「查不到 ⇒ 大概沒事」是最容易釀成事故的推論。

## 版本/快取（別憑印象怪快取,別誤判部署失敗）
測試站/正式站有 Service Worker 嚴重快取，頁面徽章可能是快取舊版。**真正部署版本**查
`raw.githubusercontent.com/suenz001/ptcg-tw-sim/main/src/lib/version.ts`。
⭐ 要確認「**線上到底跑哪一份 code**」最可靠的方法是 **curl 線上 bundle 找關鍵字串並計次**。
⭐ 要確認「**正式站部署到哪一版**」最快的方法是 `curl /changelog.html` 看第一則的版本號。
**Wilson 回報 bug 與你的測試矛盾時,先用完整流程重現、再問他實際情境,別擅自歸咎快取。**

## Common build 失敗對照
| 錯誤 | 原因 | 修 |
|---|---|---|
| `Expected token }` / `<` in .svelte | 模板文字未跳脫 `{ } <` | `&#123; &#125; &lt;` |
| `Cannot find name 'X'`(VALUE) | 漏 import/漏參數 | 補 import；tsc 抓 TS2304 |
| `TS2300 Duplicate identifier` | 同一個 helper import 了兩次 | build 15 秒就掛；本機先 `tsc --noEmit` 看 TS2300 |
| `unknown index entry format` | 用了 broken .git/index | `GIT_INDEX_FILE` temp |
| build 綠但頁面舊版 | GitHub Pages/SW 快取 | 強制更新按鈕/Ctrl+Shift+R；查 raw version.ts |
| Run npm test step 掛 | 改 effectKey/斷言弄壞既有 test | grep scripts/ 同步斷言 |
| 既有守衛 `test-v6xxx` 突然紅 | ①base 抓錯 ②真的違規 ③pin 的版本過期 ④觀測點被新層蓋住 | 先讀守衛在斷言什麼（見紀律 F） |
| `no space left on device` | 沙盒 `/tmp` 滿了 | `df -h /tmp`、清舊沙盒 |
| `Cannot find package 'esbuild'` | node_modules symlink 被連坐刪掉 | 重建 `/tmp/nmNNN` |
| 本機重現 CI build 失敗卻出現奇怪的 base path 錯 | `cmd /c "set X=v && npm run build"` 的 `&&` 前空格被吃進變數值 | 用正確語法，別把假象當根因 |

## push 後告知 Wilson
`v<版本> push commit <sha>` + 一句摘要 + 「Deploy build+deploy 兩個 job 都是 success」+
**明確的 bat 清單與順序**（依上方「部署清單的判準表」，**不要抄上一版**）。
純 test/註解/純文件版不必提 bat。
⚠ 若這一版有「client 新欄位 / server 要認」的相依，**明寫 server 先**。
⚠ 動到 `server_admin_patch.js` / `admin.html` / `engine.ts` 的閘 ⇒ 提醒**挑離峰**跑。
⭐ **等他回報跑完，實測正式站 `/changelog.html` 第一則的版本號**，對得上才宣布完成。
⭐ **我先前講錯的話要主動更正**：報告最前面先寫「我先前說 X，讀完碼發現不是」，
不要讓錯誤結論留在站長腦裡。

## ptcg-tw-sim-admin
同 pipeline，改 REPO path；同 broken-index。多半只動 `+page.svelte` + `version.ts`。

## 補齊漏收卡/印刷(完整性)
- 官方 asia.pokemon-card.com/tw 的 card-search **list 頁 server-rendered**、
  detail 頁 client-rendered(web_fetch 回空)。
  ⭐ 現成工具：`node scripts/scrape/scrape-set.js <SET> --delay 700`
  （會走分頁收 id、逐張抓 detail、最後套 古代/未來/ACE SPEC tag filter），輸出 `static/cards/<SET>.json`。
  ⚠ 先抓到 `__m6a/` 暫存做 audit，確認要實裝什麼之後再放進 `static/cards` ＋ 登記 `index.json`。
- 只補 HIJ。多為既有卡的另一印刷。
- ⭐ **新卡包的「重印 vs 新卡」audit**：對每張卡算「效果指紋」
  （`abilities[].effect`／`attacks[].name|cost|damage|effect`／`rulesText`／hp／type／weakness／retreat），
  與全卡池同名卡比對 ⇒ 分三類：①純重印（指紋逐字相同，零工作量）②同名但不同（**實質是新卡**）③全新卡名。
  ⚠ **卡片事實只能取 `abilities[].effect` / `attacks[].effect` / `rulesText`，不可用 `.text`。**
- **clone 建卡分兩種,別搞混**:
  ① **同號**(same setCode+collectorNumber):=同一張卡,直接 clone 換 id 安全。
  ② **新編號/同名**: **絕不可用「同名第一張」clone!** 同名寶可夢常有多屬性/多招式印刷,
     選錯=屬性/招式全錯。**必抓官方 detail 精配**（屬性=energy icon 檔名；招式名=`.skillName`）。
- **clone 後必做 audit**:重抓官方每張的 type+招式,diff clone 來源。
  ⚠ M-P 卡分 M-P-H/I/J 三檔,三檔都要掃。
- clone 欄位:換 id/collectorNumber/setCode/scrapedAt；
  ⚠ imageUrl 官方格式 = `card-img/tw{id補零8位}.png` → 用新 id 重算。
- ⚠ **`index.json` 絕不可用 `build-sets-index.js` 重生**（會退回原始 set 名/封面/去掉 releaseDate）
  → load BASE JSON 只手術改該 set 的張數。
- ⚠⚠⚠ **自造的 id 一律要有非數字字元**（官方 id 全是純數字）——
  v6.093 自己捏了 `19624~19626` 當「兩張合一場地卡」的右半，那三個號碼其實是官方
  M-P 209~211，害三張官方卡**一個多月補不進來**（v6.328/v6.329 才拆兩版修好）。
  新的自造 id 一律用「左半 id ＋ `-1`」這種形狀。
- ⚠⚠ **遷移表與新語義不可同版共存** —— 一版裡同時「把舊 id 遷移成新 id」又「把舊 id 讓給新卡」，
  遷移表會把新卡吃掉（`migrateCardId` 掛在 storage/cloud/**engine createGame**/deck-posts，
  永久且無條件）。**拆兩版。**
- ⚠ 選遷移判準時先問：**「判錯的時候，玩家看不看得見？」**
  形狀判準（有沒有左半、有沒有新右半）判錯 ⇒ 牌組張數不等 ⇒ 驗證明確提示；
  時間戳判準判錯 ⇒ **靜默改壞**。⇒ 一律選失效方向可見的那個。
  ⚠ 而且**時間戳描述的是「資料什麼時候被存」，不是「資料是哪個年代的格式」**
  —— 匯入路徑會讓這兩件事脫鉤（新時間戳配舊 entries）。
- 大 JSON push 用 hash-object 讀 bytes。

### B-1. ⭐⭐⭐ 想知道一支腳本怎麼用，先 `head -30` 讀檔頭，**不要試跑**
`node scripts/build-sets-index.js --help` 那支腳本**完全不解析 argv** ⇒ 直接執行完整重生，
把 `index.json` 手工整理的欄位全部洗回原始碼版。**【已根治】** 現在有參數閘 + 守衛。

### B-2. ⭐⭐⭐ 大量資料在瀏覽器 ↔ 本地之間搬運，一定要用校驗和對帳
572 筆配對分十幾批貼回來，**其中 1 筆手抄錯**。固定做法：**兩邊各算一次校驗和再比對**
（筆數 / 新 id 總和 / 來源 id 總和 / 編號總和）。**不要靠肉眼複查幾百筆。**

### B-3. ⭐⭐ 補卡的 diff 必須跟「全站所有 id」比，不能只跟同名 set 檔比
**【已有守衛】** `test-card-db-integrity.mjs` 的「cardId 全站唯一」。

### B-4. ⭐⭐ index.json 手術式更新 ＋ 「這次沒動到的卡包欄位必須與 BASE 完全相同」斷言

### B-5. ⭐ 官方 `.skillName` 含 **U+200C 零寬字元**，不剝掉「同名 + 同招式集」永遠對不上。
⚠ 更嚴重：**effectKey 是「卡名|招式名」逐字比對**，零寬字元看不見卻會讓 reg 永遠對不上。
**【已有守衛】** `test-card-db-integrity.mjs`。

### B-6. ⭐ 任何 `static/cards` 的新增或修改，都必須跑 `update-tournament.bat` **＋ `redeploy-oracle.bat`**
（卡池同時活在伺服器端 `tournament-pool.json` 與玩家前端）

### B-7. ⭐ 跨子系統重用函式時，**欄位名要一個一個核對**
v6.107 沿用錦標賽的 `version`，但**休閒房的版本欄位是 `_version`**
⇒「資料庫判了勝負、但兩邊玩家的畫面都不會更新」。**欄位契約不會自動跟著搬。**

### B-8. ⭐ Deploy 紅燈：看 `conclusion` 欄位，不要看時長

### B-9. ⭐ 新增的動態 `<img>` 一律要掛 `use:retryImg={{ url, width }}`
**【已有守衛】** `test-v6101-img-retry.mjs` 是白名單豁免制。

### B-10. ⭐⭐ 子代理斷線的風險控制：**把大任務拆成多版**
⚠ **`SendMessage` 工具不一定存在** ⇒ 子代理一旦斷線，上下文全部消失（曾 84 個工具呼叫白做）。
⭐ 拆成多個可獨立 push 的版本；斷線後先 `git ls-remote origin main`；
交接時把「BASE sha ＋ 已改哪些檔 ＋ 每個檔的 `rep()` 字串」寫在回應裡。

### B-11. ⭐⭐ 重大改動必派**對抗性審查者**（Opus 5 或 Fable 5、全新 context、對抗性 prompt）
實作者自報「全綠」，仍屢次被獨立審查抓到真問題。**自報綠燈不是驗收。**
⭐ 給審查者的 prompt 要附：**可用的執行管道**（device_bash 掛掉時要明寫「只能用 Windows-MCP
PowerShell、每次 50 秒上限、不要跑 npm test」）、BASE sha ＋ HEAD sha、diff 檔、
**明確的攻擊方向清單**（新軟鎖／過度阻擋／守衛安慰劑／被放寬的既有守衛／changelog 誇大），
並要求「找不到就誠實說找不到，並列出沒能驗到的盲區」。
⭐⭐ **審查者的指控也要自己實跑複驗**（v6.331／v6.386 的指控我都自己重現過才動手修）。
⭐ 要求審查者做**突變測試**時，明講「非破壞式」：把 `src` 複製到 `%TEMP%` 後在副本上突變，repo 不動。

### B-12. ⭐⭐ 守衛不得 pin 死版本號；`BASE_SHA` 必須在 main 上；既有守衛翻紅要照修（見紀律 E、F）

### B-13. ⭐⭐⭐ 叫站長跑 bat 之前，先確認兩件事
1. **那支 bat 會不會自己同步 git** —— 只有 `update-tournament.bat` 會（本機）。
   其餘兩支 admin bat **直接 scp 本機那份（可能落後的）檔**。
2. ⭐⭐ **那支 bat 到底部署到哪** —— 見最上方的表。
   `update-admin-full.bat` **不是**前端，`redeploy-oracle.bat` 才是。

---

⭐⭐⭐ 首頁 changelog 撰寫規範（v6.121 站長交辦，已由守衛鎖住）

站長原話：「首頁 changelog 的寫法應該是要給所有玩家看的扼要改版內容，而不是針對我（網站作者）
的說明」「與遊戲內容或網站內容無關的改版內容（或是玩家不需要知道的、只有我這個網站作者需要
知道的），就不用顯示在首頁 changelog」。

三層架構（出版本時照這個順序寫）：
1. `docs/changelog-internal.md` ← **先寫這裡**。根因、卡面查證、機制名、部署注意事項、
   守衛設計、踩到的坑，全部寫進去。不在 `static/` 底下 ⇒ 不打包進網站。
2. `static/changelog.html`（首頁）← 只放「玩家需要知道的那一兩句」。
3. `static/changelog-archive.html`（公開的完整歷史）← 首頁新增一則就把最舊一則搬進去。
⚠ **v6.264 起多了第四個檔 `static/changelog-bodies.html`** —— 見最下方「新結構」。

⭐⭐ **不公開 ≠ 不用寫紀錄**（站長 2026-12-25，鐵律 Rule 88 第 5 點）：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」。
不放首頁的版本（下面第 ② 條）一律出成 hidden 版，並寫進後台「更新紀錄」（升版工具依 spec 的 `title`、`body` 自動寫；只更新伺服器的改版要自己加）。推送前跑 `node scripts/test-v6763-admin-changelog.mjs`。

三條硬規範：

① **公告語氣，不得出現第二人稱（你／妳／您）。**
   ✗「會連問你兩次能量」→ ✓「會連續要求選兩次能量」；
   ✗「牌組檢查會提醒你補齊」→ ✓「牌組檢查會提示補齊」。

② **與遊戲／網站內容無關、或玩家不需要知道的 ⇒ 整則都不要放上首頁。**
   判準只有一句：「玩家看了之後，有任何要做的事、或感受得到的規則差異嗎？」
   被整則移除的例子：純伺服器內部調整、「更新記錄自己」的 meta 條目、純後台修正、
   **公平性／作弊類 bug 的修正**（寫出來等於教人怎麼鑽）。

③ **每則 40~80 字，格式＝「一句話 ＋ 必要提醒」。** 只留三類：
   ① 需要玩家自己動手的指示 ② 生效範圍限制 ③ 卡面規則裁定與 ⚠ 反向提醒。
   砍掉：原因說明、機制名稱、檔名、實裝進度數字、伺服器／部署細節。

⚠⚠ **⭐ 不要為了好念而寫成「一刀切」的敘述** —— v6.331 首頁原本寫
「視窗會直接關閉、**效果完全沒有結算**」，但 38 個 resolver 裡至少 6 個是
「**靜默幫玩家選了第一個選項**」（效果確實結算了，只是不是玩家選的）
⇒ 那句話對那 6 張卡是**錯的**（對抗性審查抓到）。
⭐ **通則：內部檔寫對了、首頁卻寫成一刀切，就是在對玩家講錯話。
寫首頁那句之前，回頭看一次自己在 internal 裡列的分類。**

⚠ **HTML 裡不可以用 markdown 的 `**` 星號**（會顯示字面星號）；不得巢狀 `<div>`。

**純內容改動也要 bump 版本號**（SW 會繼續餵舊的 changelog.html）；
但**只改 `docs/` 或 `IRON_RULES.md` 的純文件版不必 bump**。

守衛 `scripts/test-changelog-size-and-archive.mjs`（13 項）：
則數 ≤35／首頁 <40KB／封存連結用 `__BASE__`／封存頁 ≥200 則／**技術用語黑名單**
（根因・中央收斂・守衛・resolver・effectKey・commit・bundle・TS2304・helper・程式碼・
重構・降載・資料庫查詢・輪詢・索引・projection・API）／每則有標題／第二人稱／
站長專屬題材／每則 ≤150 字・合計 ≤5000 字／內部詳細版存在且純文字量 > 首頁 2 倍。
⚠ v6.264 起黑名單／markdown／class 這幾條**都改成兩份檔案一起掃**。

**頁尾不要寫死數字**（「最近 50 次更新／更早的紀錄（189 則）」以後會過期）。

---

## ⭐⭐ 首頁 changelog 的**新結構**（v6.264 起）

⚠ **舊制的結構性問題**：「首頁固定 50 則、1 進 1 出」看起來是穩態，其實會**單向長大**
（新條目平均比被擠出去的多約 800 B），曾逼近 60KB 門檻只剩 4 bytes。

⭐ **v6.264 改法**：首頁只內嵌**最新 12 則**的完整內文；更舊的只留標題，
內文搬到 `static/changelog-bodies.html`，玩家**展開時才 fetch**。
（現行政策值在 `scripts/lib/changelog-policy.mjs`：首頁保留 **35 則**、內嵌 12 則。）

### ⭐⭐⭐ 出版時的**三步搬運**（漏做任何一步，`test-v6264` 的 A4 會印出差集並紅燈）
① 新條目**連內文**寫進 `changelog.html` 最上面（`<details open>`），
   並把原本的第一則從 `<details open>` 改成 `<details>`。
② 把**第 13 則**（＝原本的第 12 則）的內文搬進 `changelog-bodies.html` 最上面，
   該則的 `<details>` 補上 `data-ver="vX.YYY"`。
③ **最舊一則**整則搬進 `changelog-archive.html` 最前面
   （標題脫掉 `data-ver` ＋ 從 bodies 取回內文塞回 `</summary>\n` 之後），
   並從 `changelog-bodies.html` 刪掉那一則的內文。

⚠⚠ **步驟②的空白要逐位元對齊** —— `test-v6264 F1` 會把它**還原**回去逐位元比對：
內嵌形狀是 `</summary>\n        <div class="log-body">…</div>\n      </details>`，
懶載入形狀是 `</summary>\n      </details>`。
⇒ 剝掉內文時**要連前面那 8 個空白一起剝**（regex 寫 `[ ]*<div class="log-body">…`），
否則會留下一行空白 ⇒ 「v6.XXX 還原後與 BASE 不同」。

⚠ 其他配套：size 守衛已收緊成 **< 40KB**；`changelog-bodies.html` 已加進 Service Worker 的
`HEAVY_MEDIA`（＝不預快取）。⚠ `changelog-bodies.html` 目前約 37KB／40KB 上限，
**接近上限，之後要想搬運策略**。