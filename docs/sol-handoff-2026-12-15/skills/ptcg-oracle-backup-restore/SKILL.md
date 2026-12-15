---
name: "ptcg-oracle-backup-restore"
description: "ptcg-tw-sim 的 Oracle A 主機（正式站）備份到 B 主機（冷備份）、驗證備份可還原、以及 A 掛掉時在 B 上還原的完整流程與踩坑紀錄。Use when Wilson 說：備份主機、備份到 B、冷備份、異地備份、mongodump、還原、restore、災難復原、A 主機掛了、切到備用主機、定期備份、備份排程。"
---

# ptcg-tw-sim：Oracle A → B 冷備份與還原

2026-12-05 第一次執行成功（台灣 04:39～04:58，約 20 分鐘），A 主機全程零影響。本 skill 記錄可直接重用的流程、腳本與踩過的坑。

---

## ⛔ 最高原則（Wilson 原話：「千萬不能造成原本的主機當機」）

1. **A 是正式站，一切以 A 不受影響為優先。** 只在深夜離峰做（台灣 03:00～06:00），開始前檢查錦標賽與流量。
2. **動手前一定要 Wilson 同意**（他的常駐規則：只診斷不動手，要先取得同意）。同意後可在他睡覺時自主完成，但必須自帶看門狗與中止條件。
3. **B 不是空的備用機**：B 上跑著 Wilson 十幾個其他專案（bwlife、jianghu、greenleaf、moto-oil-bookings、yeahcrystal-orders、tw-stock-dashboard、reportportal、ollama、好幾條 cloudflared 隧道…）。冷備份**只在 B 建資料夾**，**不裝軟體**（尤其不裝 Docker：會改 iptables，可能影響 B 其他服務）、不動 B 任何現有服務。
4. **A 還活著時，B 上絕對不能啟動：**
   - **cloudflared（ptcg 的 token）**：B 會直接加入同一條隧道接玩家流量，部分玩家連到資料舊的 B
   - **ptcg-api**：錦標賽排程跑兩份，Web Push 用同一組 VAPID 金鑰 → 玩家收到重複通知
   - **交易機器人**（openclaw-gateway、carry_bot / shadow_tracker 的 cron）：兩台同時下單

---

## 主機資訊

| | A（正式站）| B（備用，另一個 Oracle 帳號）|
|---|---|---|
| IP | 140.245.109.103 | 138.2.65.31 |
| 登入 | `ubuntu`，金鑰 `D:\ai\ssh-key-2026-02-11.key` | `ubuntu`，金鑰 `D:\ai\ssh-key-2026-02-20.key` |
| 沙盒可用的金鑰副本 | `E:\oracle\oracle.key` | `E:\oracle\oracle_b.key` |
| 規格 | A1.Flex 4 OCPU / 24 GB、ARM、新加坡、Ubuntu 24.04 | A1.Flex 4 OCPU / 24 GB、ARM、新加坡、**Ubuntu 22.04** |
| 磁碟 | 46.6 GB | 150 GB（2026-12 可用約 114 GB）|

- 沙盒只掛載 `E:\oracle`，讀不到 D 槽。新金鑰要請 Wilson `copy` 到 `E:\oracle`。
- 每次 bash 呼叫前都要重新複製金鑰到 `/tmp` 並 `chmod 600`（沙盒重啟會清掉）：
  ```bash
  cp -f /sessions/*/mnt/oracle/oracle.key /tmp/oracle.key && chmod 600 /tmp/oracle.key
  cp -f /sessions/*/mnt/oracle/oracle_b.key /tmp/oracle_b.key && chmod 600 /tmp/oracle_b.key
  SA="-i /tmp/oracle.key -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=10 -o LogLevel=ERROR"
  SB="-i /tmp/oracle_b.key -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o ConnectTimeout=10 -o LogLevel=ERROR"
  ```
- **A → B 直傳用 SSH agent forwarding**，B 的金鑰不落地在 A：
  ```bash
  eval $(ssh-agent -s) >/dev/null; ssh-add /tmp/oracle_b.key
  ssh -A $SA ubuntu@140.245.109.103 'ssh -o BatchMode=yes -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null ubuntu@138.2.65.31 hostname'
  ssh-agent -k
  ```

### A 上的元件
- MongoDB：Docker 容器 `ptcg-mongodb`，映像 `mongo:latest`（2026-12 = **8.2.9**），restart=unless-stopped。帳密**每次動態**從 `sudo docker exec ptcg-mongodb env` 取 `MONGO_INITDB_ROOT_USERNAME/PASSWORD`，**絕不寫死、絕不寫進任何文件或記憶**。
- 容器內有 `mongodump` / `mongorestore` 100.17.0，A 主機上沒有。
- ptcg-api：pm2 fork 單一 instance，`/opt/ptcg/api/server.js`，聽 `127.0.0.1:3000`。
- 其他：nginx（`/etc/nginx/sites-enabled/ptcg`）、cloudflared（`/etc/systemd/system/cloudflared.service`，`--token` 模式）、openclaw-gateway（使用者 systemd 服務，Linger=yes）、交易機器人 cron（ubuntu crontab）、selfprobe（root crontab）。

### B 上的連接埠占用（2026-12-05）
| port | 狀態 |
|---|---|
| 80 | **被 B 的 nginx 占用** |
| 3000 | **被 B 上另一個 node 程式占用** |
| 443、27017 | 空閒 |

---

## 備份流程（已驗證可用）

### 0. 開始前檢查（不符合就停下來，不要硬做）
- 台灣時間是否深夜；錦標賽 `tournamentMatches status:playing` 是否 0；報名中賽事的截止時間是否遠在備份之後
- 過去 1 分鐘請求數與 5xx；本機 API `curl http://127.0.0.1:80/api/tournament/event` 應回 **401**、約 0.001 秒
- A 磁碟可用 > 10 GB（dump 暫存約 4 GB）；B 磁碟足夠

### 1. mongodump（A 背景執行 + 看門狗）
**一律把腳本寫成檔案再 scp 執行**（見坑 #1），並用 nohup 背景跑，不依賴 Claude 的連線。

```bash
#!/bin/bash
set -u
TS=$(date -u +%Y%m%d_%H%M); DIR=/var/tmp/ptcg-backup-$TS
mkdir -p $DIR && chmod 700 $DIR; LOG=$DIR/dump.log; echo "$DIR" > /var/tmp/ptcg-backup-current
MU=$(sudo docker exec ptcg-mongodb env | grep ROOT_USERNAME | cut -d= -f2)
MP=$(sudo docker exec ptcg-mongodb env | grep ROOT_PASSWORD | cut -d= -f2)
ionice -c3 nice -n 19 sudo docker exec ptcg-mongodb nice -n 19 mongodump \
  -u "$MU" -p "$MP" --authenticationDatabase admin --db ptcg \
  --archive --gzip --numParallelCollections=1 > $DIR/ptcg.archive.gz 2>> $LOG &
DPID=$!; bad=0
while kill -0 $DPID 2>/dev/null; do
  r=$(curl -s -o /dev/null -w "%{http_code} %{time_starttransfer}" --max-time 5 http://127.0.0.1:80/api/tournament/event)
  code=${r% *}; t=${r#* }
  if [ "$code" != "401" ] || awk -v b=$t 'BEGIN{exit !(b>1.0)}'; then bad=$((bad+1)); echo "看門狗警告 $bad: $code $t" >> $LOG; else bad=0; fi
  if [ $bad -ge 3 ]; then sudo pkill -x mongodump; kill $DPID; echo ABORTED > $DIR/STATUS; exit 1; fi
  sleep 5
done
wait $DPID && echo DONE > $DIR/STATUS || echo FAILED > $DIR/STATUS
```
- 2026-12-05 實績：13.9 GB 原始資料 → **2.8 GB**，約 **6 分鐘**；看門狗約 70 次 0 警告；A load 最高約 2.1。
- 筆數清單：`grep "done dumping" dump.log | sed -E 's/.*done dumping .ptcg\.([^ ]+). \(([0-9]+) documents?\)/\1 \2/' > dump_counts.txt`

### 2. 打包檔案與設定（同樣 ionice/nice）
- 內容：`/opt/ptcg`（排除 logs）、`/home/ubuntu/.openclaw`、`/home/ubuntu/.pm2`（排除 logs）、`/home/ubuntu/.config/systemd`、`/etc/nginx`、`/etc/logrotate.d/nginx`、`/etc/systemd/system/cloudflared.service`、`/etc/systemd/system/pm2-ubuntu.service`、`/etc/sysctl.d/99-cloudflared-quic.conf`、`/etc/systemd/journald.conf`
- 另存 `meta/`：`docker inspect ptcg-mongodb`、mongod 版本、映像 tag/id、ubuntu 與 root 的 crontab、`pm2 jlist`、`dpkg --get-selections`、各元件版本、openclaw-gateway 服務檔
- `sudo tar -czf files.tar.gz ...` → 約 1.1 GB、2 分鐘；`.pm2/*.sock` 的 "socket ignored" 訊息正常
- `sha256sum ptcg.archive.gz files.tar.gz > SHA256SUMS`

### 3. 傳到 B
```bash
# 在 A 上執行（ssh -A 進來）
BS="ssh -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR -o BatchMode=yes -o ServerAliveInterval=30"
$BS ubuntu@138.2.65.31 "mkdir -p /home/ubuntu/ptcg-backup/$NAME && chmod 700 /home/ubuntu/ptcg-backup /home/ubuntu/ptcg-backup/$NAME"
ionice -c3 nice -n 19 rsync -a --partial --bwlimit=30000 -e "$BS" $D/ptcg.archive.gz $D/files.tar.gz $D/SHA256SUMS $D/dump_counts.txt $D/dump.log ubuntu@138.2.65.31:/home/ubuntu/ptcg-backup/$NAME/
$BS ubuntu@138.2.65.31 "cd /home/ubuntu/ptcg-backup/$NAME && chmod 600 * && sha256sum -c SHA256SUMS"
```
- 實績：約 4 GB、137 秒。`--partial` 讓中斷後可續傳。

### 4. 還原驗證（在 B 上，不碰 A）
在備份資料夾內用**官方免安裝執行檔**，不安裝任何套件：
- mongod：`https://fastdl.mongodb.org/linux/mongodb-linux-aarch64-ubuntu2204-8.2.9.tgz`（約 115 MB）
- mongorestore：`https://fastdl.mongodb.org/tools/db/mongodb-database-tools-ubuntu2204-arm64-100.17.0.tgz`（約 63 MB）
- ⚠ B 是 **Ubuntu 22.04**，要抓 `ubuntu2204` 版；A 的版本升級後要同步改版本號。

```bash
nice -n 19 ionice -c3 $T/bin/mongod --dbpath $T/data --bind_ip 127.0.0.1 --port 27099 --wiredTigerCacheSizeGB 1 --logpath $T/mongod.log --fork
nice -n 19 ionice -c3 $T/bin/mongorestore --uri mongodb://127.0.0.1:27099 --archive=$B/ptcg.archive.gz --gzip --numParallelCollections=1 --numInsertionWorkersPerCollection=2 > $T/restore.out 2>&1
$T/bin/mongod --dbpath $T/data --shutdown; rm -rf $T     # 用完立刻刪
```
- 判準：`restore.out` 最後一行 `N document(s) restored successfully. 0 document(s) failed` 的 **N 必須等於 `dump_counts.txt` 加總**。2026-12-05：1,335,009 = 1,335,009，0 失敗。
- 實績：約 3 分鐘、還原後 4.7 GB；B load 最高約 3.9（nice 19，B 其他服務優先）。
- 想要逐表比對：在刪除暫存前另抓 mongosh 執行檔，逐表 `countDocuments()` 對照 `dump_counts.txt`（**不要靠解析 mongorestore 的逐表輸出**，見坑 #4）。

### 5. 收尾（不可省略）
- **刪除 A 上的暫存**（含資料庫與所有機密）：`sudo rm -rf /var/tmp/ptcg-backup-* /var/tmp/ptcg_*.sh /var/tmp/ptcg-backup-current`
- 確認 A：pm2 ptcg-api online、mongo Up、nginx/cloudflared active、備份期間 5xx 與 loop-lag、selfprobe 最慢值、對外 200
- **如果 ptcg-api 的 restarts 數字變了，一定要查清楚是不是備份造成的**：比對 pm2 `pm_uptime`、`server.js` 修改時間、nginx error.log 的 `connect() failed` 時間點。2026-12-05 那兩次重啟是維護 AI 的部署（12:41、17:48 UTC），在備份之前。
- 報告寫到 `E:\oracle\backup_<日期>_A_to_B_report.md`，用 present_files 交付。

---

## 踩過的坑

1. **引號地獄**：`ssh host '...'` 裡再包 awk/sed 的反引號、雙引號會壞（`unexpected EOF while looking for matching`）。⇒ **腳本一律寫成本機檔案 → scp → 遠端執行**。
2. **nohup 背景程式讓 ssh 卡住**：`nohup ./x.sh >/dev/null 2>&1 &` 仍可能讓 ssh 等到逾時。⇒ 本機端 ssh 要加 `</dev/null`，或用 `timeout 30 ssh ... </dev/null` 查狀態。被逾時中斷後**先查狀態，不要重跑**（非冪等）。
3. **bash 工具預設 120 秒逾時**：長時間監看要設 `timeout_ms: 600000`，迴圈間隔約 50 秒。
4. **mongorestore 100.17 的輸出格式**不含 `finished restoring X (N documents, M failures)`，用 regex 逐表解析會全部抓不到而誤判 MISMATCH。⇒ 用總筆數判定，或用 mongosh 逐表 count。
5. **`pgrep -af mongodump` 會匹配到自己的 shell 指令**（指令字串含 mongodump），看起來像有殘留程序。⇒ 用 `pgrep -x mongodump`。
6. **B 的時區是 CST（台灣），A 是 UTC**，log 時間對照要換算。
7. 一開始想在 A 上做還原驗證：大量寫入會跟正式資料庫搶同一顆開機磁碟 ⇒ 改到 B 做。

---

## 機密資料提醒

備份內含 MongoDB 帳密、**cloudflared 隧道 token**、Firebase 管理金鑰、Web Push VAPID 私鑰、**交易機器人 API 金鑰**。
- B 對外服務多，風險比 A 高。備份資料夾權限 700、檔案 600。
- 建議 Wilson 把交易所 API 金鑰設成只允許 A 的 IP。
- 不要把任何機密值寫進報告、skill 或記憶。

---

## 在 B 上還原（A 確定掛掉才做）

1. **確認 A 已停機**（或在 Oracle 主控台把 A 停掉）—— 否則見最高原則 #4
2. MongoDB 8.2.9：二選一
   - 裝 Docker 跑 `mongo:8.2.9`（**固定版本，不要用 latest**），帳密照 `meta/mongo-container-inspect.json`；先評估 Docker 改 iptables 對 B 其他服務的影響
   - 或免安裝 mongod 搭配自建 systemd 服務（不動 iptables）
3. `mongorestore --archive=ptcg.archive.gz --gzip --drop` 還原
4. 解 `files.tar.gz` 的 `/opt/ptcg`，`npm ci` 裝 API 依賴；**ptcg-api 改用 3000 以外的 port**（例如 3100），MongoDB 連線指向 B
5. 把 ptcg 的 nginx server 區塊**加進 B 現有的 nginx**（80 已被占用，不能另起 nginx），upstream 改新 port，`nginx -t` 後 reload
6. `npm i -g pm2@7`，啟動 ptcg-api，`pm2 save`、`pm2 startup`
7. 建**獨立的** `cloudflared-ptcg.service`（token 取自備份的 `cloudflared.service`），**不要改 B 原本的 `cloudflared.service`**；啟動後確認 `https://www.ptcg-tw-sim.com/` 回 200、本機 API 回 401
8. 交易機器人與 openclaw：**確定 A 永久無法使用**、並確認交易所 IP 白名單後才啟用
9. 每一步驗證；完成後請維護 AI 確認錦標賽排程、推播與 Firebase 都正常

---

## 定期備份（尚未設定，Wilson 2026-12-05 選擇「先做一次」）

若日後要排程：把步驟 1～3＋收尾寫成 A 上的 cron（深夜、`flock -n` 防重疊、看門狗沿用），B 端保留最近 N 份（每份約 4 GB），並定期在 B 做一次還原驗證。A→B 認證不能靠 agent forwarding，需在 A 放一把**僅限寫入 B 備份資料夾**的專用金鑰（B 的 authorized_keys 加 `command=` / `restrict` 限制）—— 這是安全取捨，要先問 Wilson。

