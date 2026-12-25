---
name: "ptcg-version-review"
description: "ptcg-tw-sim 每一版（不論大小）推送前的審查流程：送 Opus 5.5 獨立審查、處理 P1～P3、複審、src 有動就重跑全套、紀錄寫進 changelog-internal。"
---

# 每一版都審查（站長 2026-10-11，IRON_RULES Rule 82）

站長逐字：「最近的更新是否都有經過審查？因為我發現幾乎每次審查都會發現錯誤，所以一定都要審查」。
**思考過程、回報一律繁體中文。** 「小事不送」（舊 Rule 80 的一句）已作廢。

## 位置（每版固定順序）

改動 → 新守衛（HEAD-FAIL 逐條紅、正對照兩版綠、自己做 ≥5 個突變全殺）→ bump → `npm run build` →
全套（約 30～40 分鐘，不動主樹）→ **審查** → 修 → **同一位審查者複審** → src 有動 ⇒ 全套重跑 → commit → push origin main → CI（build／deploy／audit）全綠 → 回報站長（含要跑哪支 bat）。

### 升版工具（v6.567 起收進 repo）
- `python3 scripts/bump-version.py spec.json`；spec：`ver`、`test`（新守衛檔名，接到 package.json test 鏈尾）、`title`（玩家唯一看得到的大標題，≤40 字、不含 `<`）、`lead`（摘要）、`body`（細節）、`allowed`（本版改到的 src/static 檔，給 test-v6272 ⑩）、`allowedNote`、`internal`（內部 changelog，`{PREV}` 會換成上一版 sha）、`hidden`。
- 上一版＝HEAD（工具自己讀）。對外 changelog 條目 ≤150 字（test-changelog-size-and-archive ⑧）。
- ⭐⭐ **不公開 ≠ 不用寫紀錄**（站長 2026-12-25，鐵律 Rule 88 第 5 點）：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」。
  - hidden 版的 `title`、`body` 必填，用站長看得懂的白話寫 ⇒ 升版工具自動加進 `admin.html` 的 `CL_ADMIN_ONLY_ENTRIES`（後台「更新紀錄」），沒填就中止。
  - 只更新伺服器、沒有升前端版號 ⇒ 不會跑升版工具，要自己加一條（當時的前端版號、`dup:true`、標題註明 server vX）。
  - 不寫檔名、函式名、IP、路徑、權杖。守衛 `test-v6763-admin-changelog.mjs` 核對內部紀錄的每一版在後台都查得到。
  - 錯誤實例：v6.567～v6.762 有 27 個 hidden 版、5 次伺服器改版只寫內部檔，站長在後台查不到，v6.763 才補齊。
- ⭐ **`"hidden": true`**：admin 的更新、與遊戲內容無關的更新（站長 2026-10-14）⇒ 不寫對外 changelog，**寫進後台「更新紀錄」**。改了 src/static 卻 hidden 時 verify-deploy ②③ 不準，回報寫「以頁首版本號驗收」。
- 玩家端只看大標題（首頁 changelogTitlesOnly、封存頁 CSS）；摘要與細節只在 admin「📋 更新記錄」。大標題必須緊接版本徽章。

### 全套操作
- `rm -rf /tmp/sb && git worktree prune` 後 `node scripts/run-tests.mjs --workers 3 --sandbox-root /tmp/sb`（背景跑、寫 log）。
- 新檔保持 **untracked**，不要 `git add -N`（i-t-a 檔沙盒會跳過）。
- 停全套：`ps -C node -o pid=,args= | awk '$0 ~ /run-tests\.mjs/ {print $1}' | xargs -r kill`（`pkill -f` 會殺到自己的 shell，exit 144）。
- 已知負載型 flake：test-v6370、test-v6371（單跑會過）。

- 可以先開全套再送審（審查者在自己的 scratchpad 實驗）；審查要求改 src 時，先停全套（用上面的 ps＋awk），改完再整套重跑。
- 全套紅了要先單跑確認（anti-pattern-lint 紅會連帶讓 test-lint-crlf-neutral、test-lib-strip-comments 在全套裡紅）。
- 修正之後只動 docs 或守衛的診斷字串 ⇒ 單跑受影響的那支即可，不必整套重跑。

## 送審的提示詞要點

- 審查者一律 **Opus 5.5**（Agent 工具 `model: "opus"`、`subagent_type: general-purpose`）。站長 2026-10：「fable額度快用光了，請不要用fable審查，改由opus 5.5審查」。
- 指明 repo、BASE sha；可以審未提交的 diff（`git diff`＋新檔清單）；**禁止**：跑 run-tests.mjs、改 /tmp/ptcgclone、git 寫入；實驗一律複製到審查者自己的暫存目錄。
- 說清楚本版做了什麼、依據（直接判例／類推／站長裁定）。
- 指定要特別檢查的點：
  - 新條件會不會誤觸其他情境；
  - 中央判準有沒有第二份（Rule 38：AI、svelte、server 也要 grep）；
  - 同類卡有沒有漏網（只看 H/I/J live 卡，卡面以 static/cards 為準）；
  - 守衛有沒有安慰劑（恆真、正對照無效、餵的值讓兩條路徑碰巧同值）。
- 要求行為實測佐證（例：全部 H/I/J 招式 × 指定盤面 BASE/HEAD 比對），回報格式：等級／位置／問題／重現／修法，最後說能不能推。

## ⭐⭐⭐ 一次修完，不要修一個跑一輪（站長 2026-12-01，IRON_RULES Rule 96）

站長逐字：「我建議以後要修都一起修，因為每次測試都要測試、審查很久」。
- 實例：v6.682 收到報告後修一項就重跑全套、送一次複審，複審又提小問題再修再跑 ⇒ 全套重跑 4 次（每次約 30 分鐘）、複審 3 輪，最後還留一個小問題。
- 規定：
  - 報告（含 P3）全部讀完、自己重現後，**一次修完**所有要修的項目（不修的寫理由）⇒ 只跑**一次**全套、送**一次**複審。
  - 複審若只提 P3：能在同一輪順手修就一起修完再跑全套；否則記下來**併進下一版**，不要為單一小問題另起一輪，也不單獨出版。
  - 全套正在跑又要改 src：先把這一輪所有已知修改都做完，再停掉重跑，不要每改一處就重開一次。
  - 下一版開工時，先把上一版留下的 P3 清單一起帶進來修。
- 不變的事：每版都審查（Rule 82）、src 有動就重跑全套、push 前全套＋CI 綠。這條是批次處理，不是少審少測。

## 收到報告後

- **審查結論一律自己重現**（子代理會錯，也會抓到我的洞）。審查者建議「改行為」⇒ 先查判例（ptcg-rulings-first），不是審查者說了就改。
- P1／P2 一定修；P3 能順手就修（註解、log、守衛缺口），不修要寫理由——而且**全部一起修完才重跑**（見上方 Rule 96）。
- 審查者的**存活突變**＝守衛缺口 ⇒ 補守衛條目，再把那個突變做一次確認會紅。
- 縱深防禦（中央閘已擋、resolver 再擋）造成的存活突變是等價突變，誠實記錄。
- 複審：用 SendMessage 回給同一位審查者，給新 sha 與 `git diff 舊 新`。全套之後才發現的修正（例：lint）也要再複審一輪。

## 紀錄（docs/changelog-internal.md 該版節）

- 回報站長時說明這一版的紀錄寫在哪裡（首頁＋後台，或只有後台）。
- 審查者、P1／P2／P3 各幾條、每條怎麼處理、每一輪複審結論、src 有動是否已重跑全套、全套結果（支數、FAIL 0）。
- 守衛條數、HEAD-FAIL 紅了哪幾條、突變殺幾個存活幾個（存活的理由）。
- 類推方向（例：退化後的卡若有反擊會觸發）明寫「類推」。

## 實績（為什麼一定要審）

- v6.525：P1 幽靈 P2 座位＋4 個 P2。admin v1.83 沒送審，補審後 v1.84 修。
- v6.527：中央清單擴張後 engine 迴圈多寫 log。
- v6.530：咒詛炸彈「後寫的贏」P1 ⇒ v6.531 中央出口通則。
- v6.532：高溫燃燒器／百萬噸吹風機「只有免疫目標時不能用」的 gate 半邊沒有守衛、霍米加旗標合併沒有守衛（兩個存活突變）；全套又抓到 engine 直接 import 卡檔（anti-pattern-lint O）⇒ 改經 effects.ts 轉接後第三輪複審。
- v6.567：封存頁 41 則顯示錯（CSS 讓摘要裡每個 <b> 都顯示、11 則句中粗體被當標題），守衛全綠沒抓到 ⇒ 逐則真瀏覽器量測＋「大標題緊接徽章」斷言。