---
name: "ptcg-bundle-handoff"
description: "ptcg-tw-sim 在 leon-pc（主力）或 wilson-pc（備援）要把雲端做好的 commit 推上 GitHub、請站長部署、查 CI／站台版本、或換機核對時使用；機器與 git 步驟以本 skill 為準，其餘沿用 ptcg-push。"
---

# ptcg-tw-sim：兩台電腦的 git 交接與部署（2026-09-29 起 leon-pc 主力、AI 可代做 git 同步）

權威：repo `IRON_RULES.md` **Rule 67、Rule 71、Rule 80**。本 skill 只管「commit 怎麼從雲端到 GitHub、站長怎麼部署、怎麼驗收」；
版本號、changelog、守衛、全套測試等照 `ptcg-push`／`ptcg-full-suite`。**對話、思考、註解一律繁體中文。**

## 一、電腦稱呼與現況

- **主力＝leon-pc**（Windows 主機名 `leon-nb-hp`；2026-09 當機、2026-09-29 修好後改回主力）；**備援＝wilson-pc**。
  先用 `get_device_info` 的 deviceName 確認現在連的是哪一台，再往下做。
- 兩台的 repo 都在 `E:\ptcg-tw-sim`，remote 都是 `https://github.com/suenz001/ptcg-tw-sim.git`（**無 token**），push 都走 Windows 憑證管理員（`credential.helper=manager`）。
  - leon-pc 原本 remote 內嵌 token＋`~/.gitconfig` 有 `credential.helper=store`（明碼 `~/.git-credentials`）；2026-09-29 經站長同意已清掉（remote 改網址、移除 store、刪 `.git-credentials`），舊 token 由站長 rotate。
  - 任何時候**不讀、不顯示 token**；回報 remote 一律遮住（PowerShell：`git remote -v | % { $_ -replace '//[^@/\s]+@','//***@' }`）。
- SSH 金鑰：兩台都在 `D:\ai\ssh-key-2026-02-11.key`（不在 repo）。`D:\ai` 另有憑證檔與個人帳單 —— **不讀、不回報內容**，只用 `Test-Path`。
- leon-pc 的連線工具可能只有 Windows-MCP PowerShell（沒有 device_bash）⇒ git 就用 PowerShell 跑（每次呼叫約 60 秒上限，不可在裡面 `Start-Sleep` 等很久；要等就用雲端 Bash 的 `sleep`）；
  唯讀與 pull 先設 `$env:GIT_TERMINAL_PROMPT='0'`（push 不要設，以免擋住憑證管理員的登入視窗）。

## 二、⛔ 紅線

1. **絕不代跑** `update-tournament.bat`／`redeploy-oracle.bat`／`update-admin-full.bat`。站長：「務必不要動到正式站的內容」。
2. **git 寫入（2026-09-29 站長改規則）**：AI 可以在站長電腦上代做 `pull --ff-only`、fetch bundle、`merge --ff-only`、`push origin main`。
   仍然禁止：`push --force`／`reset --hard`／`git add -A`／改寫歷史／動站長未 commit 的檔。merge 不是 fast-forward ⇒ 停下來回報。
3. `git add -A`／`git add .` 永遠禁止（repo 有 firebase-admin-key、`_transfer/` 沒被 ignore 等），commit 逐一列檔；禁止裸 `git clean -X`。
   ⚠ 雲端 clone 也照這條：2026-10-03 我在 `/tmp/ptcgclone` 用過 `git add -A`（乾淨 clone 沒出事，但不可當慣例）⇒ commit 前 `git status --short` 看清楚再具名 add。
4. commit author/committer `Wilson <ueishun@gmail.com>`，訊息結尾照 system reminder 的 Co-Authored-By 與 Claude-Session 兩行。

## 三、交接流程（雲端 clone → bundle → 站長電腦 push）

```bash
# 雲端 clone（例：/tmp/ptcgclone），BASE 寫死上一版 sha，不用 HEAD~ 推算
git branch --show-current                  # ⚠⚠ 必須印出 main（見下方 detached HEAD 事故）
git log --oneline -1                       # 確認 HEAD 就是要推的那一版
git bundle create /mnt/user-data/outputs/<名稱>.bundle <BASE>..main
git bundle verify /mnt/user-data/outputs/<名稱>.bundle
git bundle list-heads /mnt/user-data/outputs/<名稱>.bundle   # sha 必須等於上面 HEAD
```
⚠⚠ **detached HEAD 事故（2026-10-03）**：跑全套後 clone 的 HEAD 變成 detached，我在 detached HEAD 上 `commit --amend`（守衛補強），
再從 `main` 打 bundle ⇒ 推上去的是**沒補強的舊 commit**。修法：`git checkout main` 後把差異另補一顆 commit（已推送的不 amend）。
⇒ commit／amend 前一律 `git branch --show-current`，bundle 後一律 `list-heads` 核對。

1. 傳檔：`device_commit_files`（stagedPath ＝ `/mnt/user-data/outputs/<名稱>.bundle`）寫到 `E:\ptcg-tw-sim\_transfer\<名稱>.bundle`
   （或先 `SendUserFile`（display: attach）取 `file_uuid` 再 commit；同名覆蓋用 `force: true`）；需要時兩邊 sha256 比對一致。
2. 驗：`git ls-remote origin main` 仍是 BASE（**站長可能正在跑 bat，推之前一定要確認**）；
   站長本機 `git log -1` 必須已經是 BASE —— **bundle 需要本機已有 BASE**，本機落後就先 `git pull --ff-only`（repo 是公開的，pull 不需登入）。
3. 在站長電腦上（AI 代做，或給站長在 cmd `cd /d E:\ptcg-tw-sim` 後貼）：
   ```
   git pull --ff-only            （本機已在 BASE 就可省略）
   git fetch _transfer\<名稱>.bundle main:refs/remotes/bundle/main
   git merge --ff-only bundle/main
   git push origin main
   ```
   Windows-MCP PowerShell 一次跑完的寫法：
   `cd E:\ptcg-tw-sim; git fetch _transfer/<名稱>.bundle main:refs/remotes/bundle/main 2>&1 | Out-Null; git merge --ff-only bundle/main 2>&1 | Select-Object -Last 1; git push origin main 2>&1 | Select-Object -Last 1; git log --oneline -1 origin/main`
   push 前先用 SendUserMessage 告訴站長：若跳出 Git Credential Manager 登入視窗請選瀏覽器登入。push 後確認遠端是新 sha。

## 四、雲端容器（/tmp/ptcgclone）跑全套與量測

- 全套：`rm -rf /tmp/sb; git worktree prune; (setsid nohup node scripts/run-tests.mjs --no-subst --sandbox-root /tmp/sb > log 2>&1 &)`，**跑前先 commit**（沙盒取 commit 的內容）；約 25 分鐘。
  Bash `sleep` 一次最多 600 秒，分段等；最後看 `【FAIL / TIMEOUT】` 區塊。
- 已知抖動（單獨重跑會過才算）：`test-evolve-iid-regression`（TIMEOUT，單跑約 10 分鐘、1000 seeds）、`test-home-layout-switch`（TIMEOUT）、`test-v6301`、`test-v6242`。
- Playwright：`/opt/pw-browsers/chromium-1194/chrome-linux/chrome`（加 `--no-sandbox`）；跑守衛 E 段要設 `PW_EXECUTABLE=` 這個路徑。
  ⚠ `test-v6297`／`test-v6303` 的量測子程序不吃 `PW_EXECUTABLE` ⇒ 設了反而假紅（不設就 ENV-SKIP，全套裡就是這樣）。
- tsc：`npx tsc --noEmit -p .` 計 `error TS` 數，必須 0。
- 免疫測試網＋harness（動引擎時修改前後各跑一次）：`scripts/test-ai-sim-harness.mjs` ＋ `scripts/test-*immun*.mjs`。
- bump：`python3 <scratch>/bump.py spec.json`，spec 的 `prev_sha` 完整 40 碼、`files` 只列 `src/`、`static/`（oracle-admin 不列，test-v6272 ⑩ 只比這兩處）；
  對外 changelog 不寫 admin 功能（Rule 80）。bump 中斷就 `git checkout HEAD -- <files>` 還原。
- 雲端 `gh api` 對這個 repo 會 403 ⇒ 查 CI 一律在站長電腦上（見第六節）。

## 五、換機核對（唯讀）與部署必需但不在 git 的檔

換機或「改回某台」時依序回報：
- 本機 `git log -1` vs `git ls-remote origin main`；落後數用 GitHub compare API（`/compare/<本機sha>...main` 的 ahead_by／behind_by）。
- `git status --porcelain -uno`（追蹤檔修改）、未追蹤檔只給分類摘要、`git stash list`。
- remote 是否內嵌 token（遮住）、`git config --show-origin --get-all credential.helper`（看有沒有 `store`）、`~/.git-credentials` 只 Test-Path。
- `oracle-admin\redeploy-oracle.bat`（`cd /d D:\ai` 後 ssh 跑 VM 的 `~/redeploy-oracle.sh`）、`oracle-admin\oracle_admin_update.sh`（`update-tournament.bat` 會 scp 它上 VM）存在與 sha256。
  2026-09-29 leon-pc 原檔：redeploy-oracle.bat `fbe3f17f…`、oracle_admin_update.sh `0300f315…`。
  其他電腦沒有就從備份 `H:\我的雲端硬碟\遊戲開發\ptcg-tw-sim\oracle-admin` 補，再用 `sha256sum` 與 VM 上那份比對一致才算數。
- SSH 金鑰 `D:\ai\ssh-key-2026-02-11.key` 存在。
`firebase-admin-key.json` 只在 VM `/opt/ptcg/api/` 有用，本機那份被 .gitignore 擋、部署用不到。
給站長 cmd 指令時：**不要 `dir /s` 掃雲端硬碟、不要 robocopy 大量輸出**（都會卡住）；要整個 repo 就 `git clone`。

## 六、部署與驗收

1. 部署順序（站長自己跑，都在 `E:\ptcg-tw-sim\oracle-admin\`）：**先 `update-tournament.bat`（伺服器＋admin.html），再 `redeploy-oracle.bat`（玩家前端）**。不再叫他跑 update-admin-full.bat（Rule 67）。
   只動 IRON_RULES／文件的 commit 不需要跑 bat。
2. 查 CI（雲端 proxy 擋 GitHub API 403）⇒ 在站長電腦上：
   `$r = Invoke-RestMethod "https://api.github.com/repos/suenz001/ptcg-tw-sim/actions/runs?per_page=4"; $r.workflow_runs | % { "{0} {1} {2} {3}" -f $_.head_sha.Substring(0,8), $_.name, $_.status, $_.conclusion }`
   要看 jobs：`(Invoke-RestMethod $run.jobs_url).jobs`。只看 build 與 deploy 的 `conclusion`，**不看時長**；Deploy 通常 20～25 分鐘。
3. 測試站／正式站版本：抓 `https://www.ptcg-tw-sim.com/changelog.html` grep `ver-badge">v[0-9.]*` 取第一則，必須是本版。
4. 站長回報「看不到新功能」：先查 `git log -1`（站長 repo）vs `git ls-remote origin main`，查清楚再下結論。