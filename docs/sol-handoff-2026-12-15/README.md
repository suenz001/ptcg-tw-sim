# 交接給 sol 6.2（2026-12-15，Claude 交接）

站長 Wilson 維護 www.ptcg-tw-sim.com（repo `E:\ptcg-tw-sim`，GitHub `suenz001/ptcg-tw-sim`）。
**一律繁體中文**（思考、註解、回報都要）。

## 一、目前狀態
- main ＝ `4708d559`（v6.726 程式＋鐵律 Rule 97～99），正式站 **6.726**、伺服器補丁 **v2.08**，站長已部署並驗過。
- 最近幾版：v6.719 錦標賽回放鎖、v6.720 sol 審查補強、v6.721 公開 champions 加牌組原型／代表卡／四強、
  v6.722～v6.724（sol 做的手機卡圖、牌組投稿、名片互動）、v6.725 小秘書唯讀讀 admin 統計、
  v6.726 好友邀請進房＋名片投稿互動預設顯示＋手機名片榮譽省略時段＋配對成功／開局擲幣音效。
- 已知：`test-v6707-deck-image.mjs` 在雲端容器固定紅（下載檔名），與改動無關；`test-v6370`、`test-v6371` 負載下偶發，單跑會過。
- 沒有未完成的工作。v6.726 的審查未修項：無（P2、P3 都同版修完）。

## 二、必讀（依序）
1. `IRON_RULES.md`（repo 根）——**全部鐵律**，最新是 Rule 97～99：
   - Rule 92：任何改版都不可加重伺服器負擔（站長：最重要）。
   - Rule 82／96：每版都要獨立審查＋複審；審查意見（P1～P3）**一次修完**再跑一次全套、一次複審。
   - Rule 97：新功能零成本收件、ESM 宿主（沒有 require）、收件碼要有伺服器秘密、三態偏好遇舊前端。
   - Rule 98：舊守衛抽原文實跑的地雷（oracle-client.ts 不可多 import、還原表要重產、styleBlockOf、`{@const}`、changelog 不用「你」）。
   - Rule 99：小秘書（muse）的權限清單——只讀，加權限要先問站長。
2. 本資料夾 `skills/`：Claude 用的 17 支 ptcg skill 全文（SKILL.md），流程以這些為準：
   - `ptcg-full-suite`（跑全套）、`ptcg-version-review`（每版審查）、`ptcg-push`／`ptcg-bundle-handoff`（推送與部署）、
     `ptcg-server-admin-change`（伺服器補丁與 28 把鎖、要站長跑哪支 bat）、`ptcg-guard-hygiene`／`ptcg-guard-quality`（守衛不可安慰劑）、
     `ptcg-engine-change-wiring`、`ptcg-card-audit`、`ptcg-rulings-first`、`ptcg-new-set-release`、`ptcg-vm-infra` 等。
   - `skills-pending-additions.md`：2026-12-15 提給站長、可能還沒存進 skill 的補充（內容已在鐵律 Rule 97～99）。
3. `docs/changelog-internal.md`：每版內部紀錄（最新在最上面）。

## 三、絕對規則（站長原話整理）
- 修正前後都要跑 harness 與免疫測試網（`scripts/test-ai-sim-harness.mjs`、`scripts/test-*immun*.mjs`），push 前全套（`node scripts/run-tests.mjs`）＋ CI 綠。
- **AI 絕不代跑部署 bat**（update-tournament.bat、redeploy-oracle.bat 由站長自己跑）；不讀 `D:\ai`、不讀憑證或權杖內容；git 具名列檔。
- 例外（2026-12-11）：可 `ssh -i D:\ai\ssh-key-2026-02-11.key ubuntu@140.245.109.103` 做**唯讀**檢查；重啟 pm2、改 nginx／cloudflared、寫資料庫、建索引、刪資料要先問站長；只用 -i 指向金鑰，不讀、不複製、不貼金鑰內容。
- 「切勿 AI 幻覺或自己亂搞」；不明白直接問站長；查得到的事實自己查。
- 卡片事實只用 `static/cards` 台灣官方中文卡面；規則只用 `PTCG RULES/PTCG_RULES.md`；只維護 H／I／J 標。
- admin／積分賽／內部 hidden 版不寫對外 changelog；對外 changelog 只寫玩家看得到的改動。
- 「務必確保我沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」。正式 MongoDB 8.2.9 單機、無多文件交易。
- 玩家端有任何改動就要 bump 版本（`python3 scripts/bump-version.py spec.json`）。
- 站長工作節奏：一路做到跑完（改完、測試、push）才停下來請他部署驗收。

## 四、部署對照
- 伺服器補丁（`oracle-admin/server_admin_patch.js`）或 admin 有改 ⇒ 請站長跑 `update-tournament.bat`。
- 玩家前端（`src/`、`static/`）有改 ⇒ 再加 `redeploy-oracle.bat`。順序：先 update-tournament 再 redeploy-oracle。

## 五、v6.726 新東西的位置
- 好友邀請進房：伺服器哨兵 `v208-friend-room-invite`（POST /api/friends/room-invite、中介層 `_frRinvRoomsMw` 掛在 `_roomsCombinedMw` 前）；
  前端 `src/lib/friends/room-invite.ts`（globalThis 掛勾 `__ptcgRoomInviteHook`）、`RoomInviteFriends.svelte`（等待室）、`RoomInvitePrompt.svelte`（確認視窗）；
  收件碼秘密檔 `/opt/ptcg/api/.room-invite-secret`（600，已建立）。
- 名片投稿互動三態：哨兵 `v208-profile-post-engagement-default`；`showPostEngagementSetAt`、前端 `postEngagementExplicit`。
- 守衛：`scripts/test-v6726-friend-invite-profile-sfx.mjs`；還原表 `scripts/lib/revert-v6726-friend-invite.mjs`（鏈由 v6725 的 IfPresent 呼叫）。
