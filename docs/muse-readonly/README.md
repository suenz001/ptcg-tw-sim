# 小秘書（muse）唯讀入口

主機上兩支程式的 repo 副本位於本目錄，repo 部署不會自動覆寫它們：
- `/usr/local/bin/ptcg-readonly-api`（`ptcg-readonly-api.sh`）為 SSH 強制指令。
- `/usr/local/bin/ptcg-ro-battle.mjs`（`ptcg-ro-battle.mjs.txt`）處理對戰紀錄。

## v6.730／server v2.11（2026-12-18）

站長裁定只擴充錦標賽紀錄。一般對戰完整逐動作復盤存在玩家瀏覽器，伺服器僅有結果等部分資料，本版無新增一般對戰儲存或讀取。

以既有 muse SSH 帳號送出 GET 路徑，沿用帳號及權杖，無需新憑證。三支外部可用的強制指令維持原名：

| 指令 | 說明 |
|---|---|
| `/api/ro/battle-matches?source=tourn&days=7&limit=50` | 最近 1～30 天已歸檔賽事；清單最多 200 個對局，預設 50。 |
| `/api/ro/battle-replay?matchId=ID` | 半回合盤面與原有對戰 log。 |
| `/api/ro/battle-steps?matchId=ID` | 已保存的逐動作盤面，由主機解壓後去識別。 |

清單參數：
- `since`（包含）／`until`（不包含）為 Unix 毫秒時間，範圍依賽事歸檔完成時間，最早只開放距今 30 天。未指定時依 days 算起點。
- `archetype=RULE_ID` 比對任一側目前系統原型規則，可由既有原型統計取得 ruleId。加 `onlyWins=1` 限該原型確實獲勝，不能單獨使用。
- `offset=N` 可跳過指定數量的符合條件對局（0～20000）。建議以回應 `nextCursor` 接續，每頁保留第一次回應的 since/until、source、archetype 與 onlyWins。cursor 與 offset 不可同傳；即使 matches 為空，只要 hasMore=true 仍續讀 nextCursor。nextOffset 只在已完成跳過且有結果時提供。
- 每次最多處理 4 份賽事歸檔、400 場候選對局；排序依 finishedAt 降冪、歸檔 _id 升冪。同場沿用歸檔的輪次及場次順序。避免使用不斷增加的 offset 重掃。
- 各筆含 matchId、eventId、eventName、finishedAt、matchEndedAt、community、playerCount、format、round、idx、rounds、turns、p1name、p2name、p1Archetype、p2Archetype、winner（p1／p2／null）。turns 缺紀錄回 null，原型欄位為 {ruleId,name} 或 null；無命中規則時 name 為未分類。排除輪空、未進場判勝、雙未進場與未完賽。
- 系統原型依目前規則與歸檔報名牌組判定，規則更新後重讀舊場可能分類不同。跨頁請維持同一組查詢參數並以 matchId 去重。

## 負載及隱私

- 自動讀取安排於台北 04:00～08:00；主機端 18:30～24:00 完全拒絕對戰紀錄請求。循序單一請求、間隔至少 1.5 秒，遇 429／503 適度退避。
- 索引 `tournamentArchives.ro_tourn_finished_at_id`（{finishedAt:-1,_id:1}）已獲站長同意，主機實測查詢計畫使用 IXSCAN。索引不存在時停止，無全表掃描備援。既有一般對戰 endedAt_-1 不需變更。
- 內部 GET `/api/ro/battle-matches`、`/api/ro/tourn-match-access`、`/api/ro/tourn-step-batches` 限本機直接連線並驗證既有唯讀權杖，不開放一般玩家或代理來源。伺服器啟動時零新增查詢與計時器；原型沿用既有快取。
- 回傳僅公開顯示名與系統分類，遞迴移除 email／ip／uid／裝置／權杖等欄位，字串內 email/IP 亦遮蔽。玩家自行公開的暱稱仍屬公開資料。
- 復盤只讀已歸檔且保存的資料。缺少舊步驟不能推定完整；超過 400 批／16 MiB 壓縮資料／64 MiB HTTP 或解壓資料時明確回錯誤。可嘗試半回合 replay。
- 伺服器尚未更新時，舊 days/limit 清單與半回合 replay 保持相容，新分頁、原型篩選及 steps 需先完成更新（避免舊步驟路徑觸發補寫）。
- 2026-12-17 曾修正 SSH stdout 於 process.exit 前只送出 64 KiB 的問題；本版保留等待輸出回呼的行為。舊版實測 replay 626697 bytes、steps 5135256 bytes。
