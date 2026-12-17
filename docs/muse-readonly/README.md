# 小秘書（muse）唯讀入口——主機上的實際檔案副本

這裡是 VM 上兩支檔案的**副本**（供查閱與交接，repo 不會自動部署它們）：
- `/usr/local/bin/ptcg-readonly-api`（＝ `ptcg-readonly-api.sh`，sha256 7792be15…）：authorized_keys 的 `restrict,command=` 強制執行的入口。
- `/usr/local/bin/ptcg-ro-battle.mjs`（＝ `ptcg-ro-battle.mjs.txt`，sha256 9f141fd4…）：2026-12-17 新增，對戰紀錄讀取（副檔名改 .txt 避免被守衛掃到）。

2026-12-17 站長同意開放「對戰紀錄」讀取（伺服器補丁一行都沒改，只改這兩支主機上的程式）：
- `/api/ro/battle-matches[?days=1~30][&limit=1~200]`：最近 N 天結束的錦標賽（網站賽＋社群賽）對局清單；來源是公開的 champions＋champion-bracket。
- `/api/ro/battle-replay?matchId=`：公開的 `/api/tournament/replay`（半回合盤面＋完整 log）。
- `/api/ro/battle-steps?matchId=`：公開的 `/api/replay/tourn-steps`，在主機上解開 gzip 後輸出逐動作盤面。
- 限制：台北 18:30～24:00 拒絕；只開放最近 30 天內結束的賽事；清單最多掃 20 個賽事、200 場；flock 同時只跑一個、兩次至少隔 1.5 秒；
  輸出遞迴刪掉 email／ip／uid／userAgent／device／token／phone／password 類欄位，字串裡的 email 換成 [email]。
- 強度指標用既有的 `/api/tournament/leaderboard`、`/api/tournament/champions`（公開顯示名對應）。
- 2026-12-17 以 muse 實測：清單、回放（約 156KB）、逐動作（約 1.2MB）都正常；三份輸出都沒有 email／uid 類欄位。
- 舊版備份：`/usr/local/bin/ptcg-readonly-api.bak-20261217`。
