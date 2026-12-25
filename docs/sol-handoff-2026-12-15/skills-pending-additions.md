# 2026-12-15 提給站長的 skill 補充（若 skills/ 內的 SKILL.md 還沒有這些內容，以這份＋鐵律 Rule 97～99 為準）

## ptcg-server-admin-change 補充
- 唯讀 ssh：從 Windows PowerShell 跑 `ssh -i D:\ai\ssh-key-2026-02-11.key -o BatchMode=yes -o ConnectTimeout=10 ubuntu@140.245.109.103 '<指令>'`；遠端指令用單引號，避免括號與 % 格式字串被 PowerShell 吃掉。
- 部署後驗：`cat /opt/ptcg/web/site-version.txt`、`grep -c <哨兵> /opt/ptcg/api/server.js`、`pm2 logs ptcg-api --nostream --lines 2000 | grep -F <log 字>`。
- 新功能零成本收件、ESM 宿主、收件碼 HMAC＋秘密檔、三態偏好：見鐵律 Rule 97。
- 用真 Express 掛「出貨碼本尊」＋真 HTTP 驗（範本 test-v6726 A 組）。
- handler 名單式守衛（test-v6659、test-v6724）新增 helper 要補替身（Rule 40）。
- 小秘書權限維護流程：見鐵律 Rule 99。

## ptcg-guard-hygiene 補充
- 見鐵律 Rule 98（oracle-client 不可多 import、還原表 gen、styleBlockOf、{@const}、changelog 不用「你」、PREV_ALLOWED 含三個 static/changelog*.html）。
- 停全套重跑順序：停掉 → 改完 commit → rm 沙盒 → 再 git worktree prune → 重跑。
- 在 worktree 跑 git 加 `-c gc.auto=0`。

# 2026-12-25 補充（已直接寫進 skills/ 的 ptcg-version-review、ptcg-server-admin-change、ptcg-push）
- ⭐⭐ **不公開 ≠ 不用寫紀錄**（站長 2026-12-25，鐵律 Rule 88 第 5 點）：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」。
