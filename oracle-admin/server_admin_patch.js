// === ORACLE ADMIN ENDPOINTS === v1.77 (v6.605 帳號處分管理)
// === ORACLE ADMIN ENDPOINTS === v1.76 (v6.603 錦標賽賽季)
// === ORACLE ADMIN ENDPOINTS === v1.75 (v6.602 管理預設牌組)
// === ORACLE ADMIN ENDPOINTS === v1.74 (v6.601 我的錦標賽對戰清單回傳自己的勝敗)
// === ORACLE ADMIN ENDPOINTS === v1.73 (v6.592 錦標賽個人操作時計，預設關閉)
// === ORACLE ADMIN ENDPOINTS === v1.72 (v6.589 admin 完整帳號統計；名單仍保留上限，站長同意增加 Auth 分頁查詢)
// === ORACLE ADMIN ENDPOINTS === v1.45 (v6.302 好友清單多回 roomId: 站長回報好友在休閒房但【加入房間】鈕是暗的; 真因=v6.301 靠 playerIdentity 的 uid 比對,而 uid 只有「一場對局結束」才寫入、又是 Oracle 匿名 JWT 的 per-瀏覽器 uid(換裝置/清資料/401 續簽都會換)、且該表 2026-09-02 才上線 ⇒ 命中率很差。改由**伺服器用 email 比對**(rooms.seats[].email 一直都在 DB 裡,v6.220 只是不下發): 沿用大廳列表端點同一條查詢 rooms status $in[lobby,playing] .limit(100).sort updatedAt -1 走既有索引 status:1,updatedAt:-1(本版零新索引), projection 只取 _id 與 seats.email 絕不撈 gameState; 只看 p1/p2 兩座位; 一發固定查詢(100 好友仍是 1 發)+全站共用 5 秒快照+in-flight 合併; 回應**只多一個 roomId 字串**,絕不回房名/房主/對手/email(房名房主由 client 從自己的 openRooms 取); 只有 accepted 才帶。⚠⚠「欄位不存在」(伺服器答不出來 ⇒ client 退回 uid 比對) 與「欄位是 null」(查過了,不在任何房 ⇒ 按鈕灰掉) 語義不同,索引自驗沒過一律不寫欄位。⚠⚠ 安全性**沒有**變好:seats[].email 同樣是 client 自報 ⇒ 冒名把自己的房標成好友的房仍做得到(email 還比 uid 更好猜)⇒ 房名與房主名一定要顯示。錦標賽區塊逐位元未動) v1.44 (v6.300 好友清單多回布林 inTournament: tournamentEvents{status:running} -> tournamentMatches{eventId:$in,status:playing} -> tournamentRegistrations{eventId:$in,uid:$in} 反向對 uid->email; 三發固定查詢與好友人數無關; 索引缺席一律 false 絕不 COLLSCAN) v1.43 (v6.295 好友備註名 aliasByA/aliasByB + list 暱稱優先序: alias > TREGS 最新報名暱稱 > friendships 快照 > 玩家) v1.42 (v6.292 把 v6.291 的 verified 閘補到同型的其他 6 支端點:/drop(可以讓別人棄賽,而且棄賽不可逆 ⇒ 最嚴重)、/unregister(刪別人的報名)、/cancel-proposal(⚠v6.291 的紀錄寫「已被 ev.proposerUid!==id.uid 大幅限縮」是**判錯了**:playerId 就是拿來冒充發起者的,那道檢查一點都擋不住 ⇒ 可以取消別人發起的社群賽)、/chat(冒名發言,暱稱取自受害者的報名暱稱)、/match/enter(替別人進場:建房+status 轉 playing+gameStartedAt ⇒ 把別人的對局時鐘提前轉開)、/match/forfeit(替別人投降 ⇒ 即時判負)。沿用 v6.291 的 helper tournRequireVerified（不重複定義）,每支各接一行,且一律放在任何 DB 操作之前。查證(站長裁定「可用性優先於版本一致性」):這 5 支的 client 請求體從第一版(v5.551/v5.553/v5.554/v5.568/v5.635/v6.188)至今從來沒帶過 playerId(git log -G 逐版比對),拿不到 token 時 tournIdentity 本來就回 401「需要登入」 ⇒ 本閘對真玩家是 no-op。/propose(有 !id.email 擋)、/join、/action、/still-here(已有 doc.matchId && !verified)、/reset(根本沒叫 tournIdentity,是固定名稱的測試房)、/clientdiag(純遙測,未驗證身分只會污染統計)一個字都不動。守衛 scripts/test-v6292-tourn-verified-gate2.mjs 行為端實跑;錦標賽區塊除這 6 行之外逐位元未動(revert-diff 串接 v6.291 證明),14 把 sha256 鎖重釘新值(一把都沒拿掉)) ← v1.41 (v6.291 錦標賽報名可被冒名修正:tournIdentity 在沒有 Bearer 時會退回 req.body.playerId 並回 verified:false(那條 fallback 是給測試房的 /join,/still-here,/action,/reset 用的),而 /register,/register-and-checkin,/checkin 從來沒有檢查 verified;玩家 uid 又由 /bracket 公開回傳 ⇒ 拄一個 uid 就能帶自己的 60 張牌把別人報名進去,受害者本人再報名會撞 409 「你已經報名了」⇒ 報不了名。新增 helper tournRequireVerified(插在 tournIdentity 正下方,**在兩把區塊 sha256 鎖的錪點之前**),三支端點各接一行 ⇒ 403 + code:tourn-needs-verified + 可行動文案 + console.warn(端點與 uid 前 8 碼,不記完整 uid/email)。查證:這三支的請求體從 v6.048 至今從來沒帶過 playerId,拿不到 token 時 tournIdentity 本來就回 401「需要登入」⇒ 本閘不會多擋任何真玩家(站長裁定:可用性優先)。守衛 scripts/test-v6291-tourn-verified-gate.mjs 行為端實跑;錦標賽區塊除這 3 行之外逐位元未動(revert-diff 證明)) ← v1.40 (v6.289 解除封鎖也一併刪私聊:站長裁定 unblock 的語義是「關係歸零」,與 v1.39 的 remove 同一條紀律 ⇒ unblock 的 deleteOne 真刪那一列之後(deletedCount>0)接同一支 _frPurgeDm(fid,'unblock');冷卻內「還原成 rejected」的分支列還在 ⇒ 不刪。守衛 scripts/test-v6289-unblock-purge.mjs 行為端實跑:lobby 逐 id 不少、別段 dm 不少、冷卻內不刪、deletedCount=0 不刪、purge 丟例外仍 200。錦標賽區塊逐位元未動) ← v1.39 (v6.288 remove→_frPurgeDm) ← v1.38 (v6.287 好友私聊【P0：伺服器端＋admin 檢視，玩家完全無感】:站長需求「好友要能在沒有開房間的狀況下直接密語私聊」。新增 PTCG-FRIENDS-DM 區塊(插在 FRIENDS 區塊之後、/api/tournament/join 之前 ⇒ 錦標賽區塊三把 sha256 鎖逐位元未動):POST /api/friends/dm/send {fid,text}／GET /api/friends/dm/list?fid=&since=&before=(since>0 且無新訊息 ⇒ 204 零 body,沿用 v6.216 手法;首發回最新 50 則＋before 分頁)／GET /api/friends/admin/dm[?fid=](isTournAdmin,總覽＋展開)／GET+POST /api/friends/admin/dm-config(子開關 friendsConfig.dm,⚠預設 false,關閉 503 不帶哨兵)。訊息沿用 tournamentChat,room='dm:'+fid;查證:全 repo 會刪／改 tournamentChat 的只有 pruneLobbyChat 與 admin chat/clear 兩處且都只過濾 room:'lobby' ⇒ 私聊不會被誤刪;既有 {room,ts} 索引正好是 {room,ts>since} 要的。⚠⚠ TTL:MongoDB 只刪 BSON Date 型別 ⇒ tournamentClientDiag 的 ts 是 Date.now() 數字,那個 7 天 TTL 從未生效(另案不修);私聊一律 expireAt:new Date(now+90天)＋{expireAt:1} expireAfterSeconds:0(lobby 訊息沒有此欄位不受影響)。每次讀寫都走 _frFindMine(fid 由兩個 email 就算得出來,只驗 room key 等於沒驗);只有 accepted 才能收發,其餘 403(被封鎖方看到的與被解除好友相同);被封鎖方 send 回 200 但一個位元都不寫。防濫用:200 字、\s+ 折單空白、每人 1.2 秒 1 則＋每分鐘 20＋每天 500(記憶體 Map)。玩家端白名單 _frDmPublic {id,mine,text,ts} 永不含 email;admin 端 _frDmAdminRow 可含 email(兩條白名單分開)。admin 總覽 aggregate 在 mongod 分組、node 端逐筆走中央 adminScanYield(app.locals,取不到 503)、硬上限 500 段對話 truncated 誠實回報;friendships 補 {fid:1} 索引。哨兵 friendsDm:1。全程零刪除／零改寫既有資料。) | 前版 v1.37 (v6.286 好友功能對抗性審查六修：nick 不再吃 playerIdentity／rejected 列不可 remove／冷卻只擋被拒方／500 固定文案；v6.282 好友功能【P0：純伺服器端，玩家完全無感】:計劃書 docs/plan-friends-feature.md 站長已核准。本版只上伺服器端、src/ 只動 version.ts、不做任何 client UI —— 鐵律:白名單會丟掉 client 送來的新欄位,server 必須先上。①新 collection `friendships`(_id=兩個正規化(trim+小寫)email 排序串接 a|b;欄位 a/b/status(pending|accepted|blocked|rejected)/requester/blockedBy/nickA/nickB/addedVia(battle|email)/fid/createdAt/updatedAt;索引 {a:1,status:1}{b:1,status:1} 比照 v6.240/v6.266 只在啟動時 lazy createIndex、不 await、.catch() 兜底)。②新 collection `playerIdentity`(_id=email,uid=最近 uid,uids=最近 5 個 {uid,at},nick=最近暱稱):**為什麼需要**——大廳列表回應只有 seats[].uid(email 已被 v1.20 _stripSeatEmails17 剝成 null),好友表以 email 為 key ⇒ 好友清單回應必須附上每個好友目前的 uid,client 才比對得出「哪一間是好友的房」(B 級在線狀態,零新輪詢)。**接點**=/api/match-result 的 PTCG-MATCH-EMAIL-ENRICH 段:那一發 findOne 本來就投影 seats.uid+seats.email,且 v6.220 起線上 client 送來的 email 一律 null ⇒ _needEmail 恆真 ⇒ 每場線上對局都會發 ⇒ 零額外查詢、不在熱路徑(每場一次)、fire-and-forget(不 await、.catch());暱稱取 payload 的 p1/p2.name(同索引對應 seats[0]/[1]),刻意不動 enrich 段的 projection(test-v6266 C2 逐字鎖住它)。**不選** PUT /api/rooms 回填 middleware:那是每個動作都走的熱路徑(佔全站 94% 流量),建房 POST 又在核心 server.js(不在 repo)沒有掛點,而兩邊的 seat.email 同樣是 client 自報、可信度相同。查證:makePlayerDoc **不存 uid**(只有 name/email/cardCounts/deckId)⇒ uid 只能從 seats[] 拿。⚠⚠ 查證時發現計劃書的一個假設不成立:正式站 seats[].uid 是 **Oracle 匿名 JWT 發的 per-瀏覽器 uid**(oracle-client.ts /api/auth/anonymous → localStorage ptcg_oracle_uid),不是 Firebase uid,換裝置/清資料/401 續簽都會換 ⇒ 對照表記的是「最近一次完成對局的瀏覽器」,並附最近 5 個 uids 給 client 一起比對;P1 動工前要知道這件事。③六支端點 /api/friends/{list,request,accept,reject,remove,block,unblock}(＋admin GET/POST /api/friends/admin/config —— ⚠ 交辦原寫 /api/tournament/admin/friendsconfig,但 test-v6272 ⑨/v6265/v6275 三把 sha256 鎖以第一支 /api/tournament 的 app.get 字面當錦標賽區塊起點(連註解都算),掛在那個字首會把錨點往前挪、三把鎖全紅;改掛 /api/friends 字首、gate 仍是 isTournAdmin):全部要求 Firebase ID token 驗過且有 email(走同 closure 的 tournIdentity),匿名/playerId fallback 一律 401 code=friends-auth-required;request 三種入口 {roomCode}(伺服器從 rooms.seats[0/1] 取對方 email,要求者必須以驗過的 email 對上其中一位對戰位、不信 client 送的 uid)/{matchId}(錦標賽:tournamentMatches._id → p1uid/p2uid 對上我的 Firebase uid → TREGS `${eventId}__${oppUid}` 取對方 email;TMATCH 被 v0.58 清掃時退到 tournamentArchives `arch_<eventId>`)/{email}(輸入 email 加好友)。④⚠⚠隱私:**所有 /api/friends/* 回應一律不含 email**,回應建構走唯一白名單 _frPublic()(fid/status/nick/uid/uids/requestedByMe/blockedByMe/via/at);對外識別碼 fid=pair id 的 FNV 雜湊(24 hex),handler 一律再用 a/b=我 過濾 ⇒ fid 不是憑證;暱稱來源禁用 tournIdentity 的 email 前綴 fallback(那是半個 email)。守衛用含 email 的假資料實跑七支 handler,序列化後掃 `@`。⑤防濫用:同一對 pending 只准一筆(_id 唯一;對方已先邀我 ⇒ 直接成立);被拒後 24 小時冷卻(留一列 status=rejected+rejectedAt,記憶體會在重啟後消失所以落地;list 不回它);好友上限 100 雙方各自 countDocuments(limit 101,走索引);被封鎖方的所有請求靜默失敗(回 200 但 DB 一個位元都不動,且 remove/unblock 都不讓他刪掉封鎖列);{email} 入口每人每分鐘 3 次、每天 30 次(記憶體 Map,限流在查詢之前消耗);查無此帳號明講 code=friends-no-such-account(站長裁定)—— 先查 playerIdentity(零網路),查不到才走 Firebase **Auth** getUserByEmail(⚠ Auth 不是 Firestore,不吃讀取額度;正負結果都快取 10 分鐘)。⑥開關 tournamentConfig.friendsConfig.enabled **預設 false**(比照長輪詢/redactState 灰度先例;10 秒快取);關閉時端點回 503 且**不帶哨兵**(比照 v6.266 deck-stats 自我停用);開啟時所有成功回應帶哨兵 friendsApi:1 ⇒ 下一版 client 靠它決定顯不顯示 UI;admin 端點不受開關 gate(否則關了就打不開)。⑦⚠⚠絕不拖累錦標賽(pm2 fork_mode 單 instance):所有查詢走索引且有硬上限(list 上限 250 筆;playerIdentity 走 _id $in);唯一的逐筆迴圈仍掛中央 adminScanYield 每 200 筆讓路;⚠⚠ 跨 IIFE:adminScanYield 在 firebase-admin 的 then-callback 內、端點在錦標賽 IIFE ⇒ 本版新掛 app.locals._adminScanYield、handler 執行時才取、取不到一律 fail-closed 回 503 code=friends-helper-missing(v0.94/v1.01/v6.269 三次事故);benchmark(scripts/perf-v6282-friends-eventloop.mjs)量 handler 的事件迴圈阻塞 p50/p99/max。⚠ 區塊插在第一支 /api/tournament 的 app.get 之前 ⇒ 錦標賽區塊逐位元未動(test-v6272 ⑨ 與 test-v6278 I1 兩把 sha256 鎖原封不動)。⚠⚠ 全程沒有任何刪除或改寫既有資料的路徑:remove/unblock 只 deleteOne friendships 自己那一列;matchRecords/rooms/TREGS/TARCHIVE 一個位元都沒改。⚠ 站長已裁定:key=email/B 級在線狀態/解除=真刪除/不推播/上限 100/錦標賽入口本版只要端點支援/查無此帳號明講+限流/零 Firebase 讀寫。) | 前版 v1.35 (v6.281 Firestore 讀取減量【定案輪】:admin feedbacks 快取 TTL 5 分鐘 → 30 分鐘(站長裁定)。2026-09-02 用三份真實資料交叉定案讀取額度的去向:①Firebase「用量與帳單」:讀取 2.8 萬/5 萬(56.6%),截圖時間台灣 9/2 02:48;官方配額 reset around midnight Pacific time(=台灣 15:00)⇒ 該週期已跑 11h48m ⇒ 全天推估 4 萬多讀。②Firestore「用量洞察」30 天:總讀取 94,811(每天約 3,160),其中 /feedbacks 佔 92,129(97.2%)、全部 users/*/decks 加總僅約 1,100、/rooms 452 —— 實際每天 4 萬多 ⇒ 30 天應為 120 萬 ⇒ **儀表板只顯示 7.9%**;官方明文「Queries that return zero results incur a cost of one read operation. This usage is billed but does not appear in the usage dashboard.」⇒ 看不見的大宗是首頁 config/homeChangelog 這份 404 文件(約 3.7 萬讀/天、佔免費額度 74%),client 端本版已把負結果快取 6 小時 → 30 天+綁站台版本(src/lib/home-changelog-cache.ts;v6.273 的 6 小時 TTL 對「一天來一次」的玩家是零命中)。③admin 總覽:意見總數 341 筆 ⇒ 92,129÷341≈269 次全撈(每天約 9 次)≈每天 3,070 讀 ⇒ **儀表板看得到的讀取幾乎全是 admin 的 feedbacks 全撈**。本檔的修法:只把 FEEDBACKS_TTL_MS 由 5 分鐘改 30 分鐘 ⇒ admin 掛著總覽/意見分頁的日子由每天約 9 輪全撈降到約 1.5 輪(每輪 341 讀),約省 2,500 讀/天。⚠ FEEDBACKS_CAP=2000 刻意不動:意見總數 341 遠低於上限,現況不會截斷;動了反而可能讓「未回覆數」失真,且沒有實際收益。⚠ invalidateFeedbacksCache 原封不動 —— admin 回覆/刪除後仍立刻看到;single-flight、「過期先回舊值背景刷新」、unrepliedAt/unrepliedTruncated 回應欄位全部保留。⚠⚠ 錦標賽區塊逐位元未動(本版只改一個常數與本註解)。) | 前版 v1.34 (v6.278 休閒 PUT 上行增量【伺服器端 3a:深路徑】:v6.268(server)+v6.270(client)上線後實測只省 26~40%,真因**不是層數不夠而是深度不夠** —— buildRoomPatch 只做兩層(top 與 gameState.<子鍵>),而 GameState.players 是一個**陣列**裝著雙方完整盤面(src/lib/game/types.ts:766 players:[PlayerState,PlayerState])⇒ 任何一個動作都會 set['gameState.players']=整包約 10KB,delta 真正省到的只有 log。伺服器端 _dpApplyPatch 的 splitPath 又寫死最多兩段、且明確拒絕寫進陣列(throw dp-set-into-nonobject)⇒ **client 就算想送深路徑也送不出去**。本版把伺服器端的門打開,讓 gameState.players.0.hand / gameState.players.1.active.damage 這種路徑可用。⚠⚠ **client 這一版不會送深路徑 ⇒ 玩家完全無感**(站長已裁定 server 先上是硬約束)。⚠⚠ 最大風險是寫壞玩家盤面,六道防護:①兩層路徑(segs<=2)走**與 v1.29 逐字相同**的既有分支 ⇒ 舊 client(v6.270~v6.277)的 patch 逐位元不變;②深路徑(segs>=3)才走新走訪器,中間節點**必須已存在**且是物件/陣列,**絕不自動建**(自動建=憑空生出盤面)⇒ 不存在一律 throw 退全量;③父節點是陣列時 segment 必須是**規範的非負整數字串**(禁前導 0/負號/小數/科學記號)且 **< 既有長度** ⇒ 陣列永遠不會被寫成物件({0:…})、永遠不會 sparse、**不允許擴張**(bench 加一隻這種長度變動,client 一律改送整個陣列當一個值 ⇒ 那是「對父物件的一次 set」不是「寫進陣列」);④父節點是陣列時**禁止 del**(刪元素會留洞=sparse);⑤路徑段數上限 _DP_MAX_PATH_SEGS=8 ＋既有 set/del<=256、logAppend<=512、hash 1M 字元、遞迴深度 32 全部保留;⑥__proto__/constructor/prototype 三個名字在 _dpBadSeg 一律拒(v1.29 已擋,本版逐條實測)。⭐ **最後防線 canonical hash 複驗維持有效**:伺服器套完 patch 重建全量、hash 與 client 送的 fullHash 不符一律 deltaReject ⇒ 任何走訪器的漏洞都會在這裡被攔下來改送全量。⚠ 哨兵:**deltaPut 維持 1**(v6.270 client 的判斷是 `deltaPut === 1` 嚴格比較,改成 2 會讓 v6.270~v6.277 全部靜默退回全量=上行倒退),新協定另掛 **deltaPutDeep:1**;舊 client 只讀 deltaPut、對多出來的 key 無感(守衛抽 v6.270 的 _noteDeltaPutSentinel 實跑證明)。⭐ kill switch 不變:_DELTA_PUT_ENABLED=false ⇒ 兩個哨兵一起消失、全站回全量。⚠ 落庫仍是全量 doc、CAS/_version/長輪詢/下行 logSince 全不動;v1.20 email 回填規則原封不動;錦標賽區塊逐位元未動(守衛以內嵌 sha256 鎖住)。玩家端零改動(src/ 只動 version.ts)。) | 前版 v1.33 (v6.276 套牌戰績【伺服器端 P3a：錦標賽勝率】:v6.266 的 /api/deck-stats 錦標賽欄一直回 not-collected(累積中),本版把它變成真數字。站長已核准動 TREGS 報名寫入路徑。三件事:①報名端收 deckId —— /register、/register-and-checkin、/propose 三個 TREGS.insertOne 各加一個**條件式** deckId 欄位(client v6.277+ 才會送;沒送/不合格/淨化 helper 取不到 ⇒ **欄位缺席**,絕不寫 null,絕不因 deckId 擋報名;⚠⚠ 淨化走 app.locals._sanitizeDeckId —— sanitizeDeckId 定義在 firebase-admin 的 then-callback 內,錦標賽是**另一個 IIFE**,直接呼叫會 ReferenceError(v0.94/v1.01/v6.269 同型事故),handler 執行時才取、取不到 fail-closed 不寫)。②歸檔帶下去 —— recordTournamentArchive 的 players[] 對「reg 有 deckId」的玩家附加 deckId(其餘欄位逐字不動)。③/api/deck-stats 錦標賽段 —— 從 tournamentArchives(永久歸檔,自包含 players[]+matches[];TMATCH 會被 v0.58 排程清掃且無 deckId 對照,不能當來源)算,口徑與 /api/admin/deck-archetype-stats 錦標賽側完全一致(非 bye 且有 winnerUid 才計;平手場無 winnerUid ⇒ 不計,draws 恆 0);對手原型直接拿歸檔 players[].deckEntries(本來就是陣列形狀)走 v6.229 中央 archetypeNameOf,絕不抄第二份分類。⚠⚠ 絕不拖累錦標賽(pm2 fork_mode 單 instance)四道:新 sparse 索引 {players.deckId:1}(multikey,舊歸檔無此欄 ⇒ 索引從 0 筆長);索引缺席時**只把錦標賽段 fail-closed 回 not-collected、休閒段照常**(不像 matchRecords 整支停用);cursor 逐筆+players/matches 逐元素走中央 adminScanYield 每 200 讓路;硬上限 DECK_STATS_TARCH_CAP=300 場歸檔(超過 truncated:true 誠實回報)。⚠ 回應相容:tournament 物件前六個 key(status/games/wins/losses/draws/winRate)順序不變,新 key(since/vsArchetype/events/scanned/truncated/scanCap)一律附加在後;查無資料維持 status not-collected ⇒ 舊 client(v6.267 寫死顯示「累積中」)行為零改變;tournament.since=v6.276,不做歷史回填(email+牌表近似比對會誤配)。⚠ 錦標賽區塊只有上述 ①② 兩類共 6 處**純 additive** 插入,守衛 test-v6276 以「revert-diff」證明:把這 6 處逐字還原後,區塊 sha256 與 v6.265~v6.275 一路未動的 54cd1226… 逐位元相同。⚠⚠ 全程沒有任何刪除或改寫既有資料的路徑。) | 前版 v1.32 (v6.275 /api/admin/firebase/users-all 的 15 秒同步等待與雙份 Auth 全量掃描收斂:站長 dump 的 nginx 計時 log(2026-08-30)抓到 users-all 一發 15.7 秒/回應 1.24MB —— v6.272 的枚舉漏了它(當時只掃 Firestore 讀取字面,而它是 Firebase **Auth** 的 listUsers 逐頁全量掃描,不消耗 Firestore 讀取額度,但 TTL 過期後的第一發要**同步等**整輪循序 HTTPS 掃描)。修法:掃描收斂為單一來源 getRawUsersCached()(5 分鐘 TTL+single-flight+過期先回舊值背景刷新,比照 v1.19),/api/admin/stats 與 users-all 共用同一輪掃描(Auth 請求數減半);補 50,000 安全上限(與 v1.19 同值),截斷回 capped:true 且 admin 畫面標明(絕不靜默截斷);?refresh=1 仍同步等最新資料;映射迴圈每 200 筆走中央 adminScanYield 讓路(v6.242 手法)。聚合與映射的欄位程式碼逐字保留(口徑不變)。⚠ v1.19 已實測 15 秒幾乎全是 await 網路 I/O,事件迴圈不被佔住⇒ 不卡玩家;本版修的是 admin 白等與 Auth 請求量,並把 5 萬筆上限的同步映射段也掛上讓路。錦標賽區塊(第一支 /api/tournament 端點起至檔尾)逐位元未動,守衛以內嵌 sha256 鎖住。) | 前版 v1.31 (v6.272 Firestore 讀取減量【P1：admin 端止血】:站長回報 Firebase 免費額度逼近上限,而吃緊的是「讀取數」。三處止血 —— /api/admin/firebase/rooms 加伺服器端上限(比照 v1.22 Oracle 分頁的哨兵做法,絕不靜默截斷);每房 count() messages 改預設不算(?msgCounts=1 才算);feedbacks 全撈改快取(比照 v1.19 getUsersStatsCached)。⚠⚠ 並更正 v0.20 那行錯誤註解:Admin SDK 繞過的是安全規則,讀取照樣計費。) + v1.30 (v6.269 admin「📡 監控」分頁的【🎮 休閒對戰批】子表:站長交辦「把休閒批加進 admin 的 📡 分頁」——v6.261 只做在 dump 的【②-e】區塊,站長每次要看得跑 dump-monitor.bat。⚠ 複驗 v6.261「後端已備好 ?mode=casual」這句話:**只成立一半** —— `_wantCasual`/`q.mode` 確實有,但 `q` 只餵給 `rows`(.limit(120) 明細);byReason 的來源寫死 `_aggAll.filter(!isCasualReason)`、sampleRttRows 寫死 `mode:{$ne:'casual'}` ⇒ 帶了參數也**拿不到任何休閒統計**。⇒ 本版補一條**完全獨立**的路徑:新增 `_buildCasualDiagReport(coll,since,hours)`(＋`_casualUaShort`/`_casualQuant`,兩支逐字對齊 dump 的 uaShort/quant,守衛拿同一批 UA 對跑兩邊),端點在 `q.mode = …` 之後**早退**⇒ 錦標賽那一整段(byReason/slowRtt/sample/rows)**逐位元未動**(守衛以內嵌 sha256 4848 字元鎖住)。⚠⚠ **絕不可拖累錦標賽**(pm2 fork_mode 單 instance)⇒ 三道:①cursor 逐筆不 toArray;②每 200 筆走中央 adminScanYield 讓路(v6.242:cursor 只解決記憶體、讓路才解決時間);③硬上限 CASUAL_DIAG_SCAN_CAP=5000,超過回 capped:true(**不靜默截斷**)。實測(沙盒 5000 筆,正式 VM 約快 10 倍):總耗時約 31ms、讓路 25 次、阻塞 p50 1.1ms/p99 3.8ms;拿掉讓路的突變體讓路 **0 次**、max 阻塞 29~33ms。⚠⚠ **跨 IIFE**:helper 必須與中央 adminScanYield 同一個 closure(firebase-admin 區塊內),而端點在檔尾另一個 IIFE ⇒ 掛 `app.locals._buildCasualDiagReport`、handler 執行時才取(v0.94/v1.01 兩次線上事故;本版實際踩到,是既有守衛 test-admin-helper-scope 的 acorn 掃描抓到的),取不到一律 **fail-closed 回 503**。⚠ 早退排在 isTournAdmin gate **之後**(休閒明細含玩家 email)。回應帶哨兵 `casualApi:1` ⇒ 畫面分得出「伺服器舊版」與「真的 0 筆」。⚠ 沒有新端點/新 collection/新索引(沿用 tournamentClientDiag 與 7 天 TTL)。⚠⚠ admin 畫面上**印出**四條判讀警語:①母體不同不可相加或比較 ②只有已登入 email 帳號的休閒玩家會送 ③倖存者偏差(要 10 發成功推送才送得出指紋 ⇒ 上行完全爆掉的人看不見) ④「對手棄權」是頻率下界不是上界。⚠ 玩家端零改動(src/ 只動 version.ts)) + v1.29 (v6.268 休閒 PUT 上行增量【伺服器端先行】:新增 PTCG-DELTA-PUT 區塊 -- 收 {patchProto:1,patch,fullHash,expectedVersion},套在 DB 現 doc 的 client 視角上重建全量、canonical hash(遞迴排序鍵)複驗後原樣交給既有核心 PUT;GET /api/rooms/:code 回應加哨兵 deltaPut:1(=kill switch,撤 _DELTA_PUT_ENABLED 全站自動回全量);任何一步失敗回 deltaReject 讓 client 送全量;本版 client 還不會送 patch,玩家完全無感;落庫仍是全量 doc、下行一個字不動) + v1.28 (v6.266 套牌戰績【伺服器端 P1】:玩家許願「牌組列表的 ✕ 旁邊放一個 🔍,看這一副牌的休閒勝率/錦標賽勝率/對各原型勝率」,且「勝敗紀錄跟著套牌走,更新套牌不重置、按 ✕ 刪除才消失」。⭐**跟著檔案走天然成立、零遷移零覆寫**:Deck.id 早就是 client 端 crypto.randomUUID() 的穩定 UUID(src/lib/decks/storage.ts:65-80),upsertDeck 依 id 就地更新(:47-56)⇒ 編輯不換 id;複製/匯入走 newDeck()=新 UUID ⇒ 勝率天然不跟。既有牌組全部都有 id。本版只做**伺服器端**三件事(站長同意 server 先上;白名單會丟掉 client 送來的新欄位,順序反了 client 上了也收不到):①makePlayerDoc 白名單收 deckId ——⚠⚠**沒送就一個位元都不動**(絕不寫 deckId:null;欄位缺席才是「舊列/本機對戰」的唯一表示法,寫 null 會被 sparse 索引收進去),守衛用 JSON.stringify 逐字比對證明舊 payload 產出的 doc 與 v6.265 逐位元相同(含 key 順序);②**房間 seat enrich**併進既有那一發 findOne(projection 加 seats.deckId)——⚠⚠不能只靠 payload:/api/match-result 是 $setOnInsert,只有先送到的那一發會落地,而每個 client 只知道自己用哪一副牌(對手的 deckId 在對手的 localStorage)⇒ 只靠 payload 慢的那一側永遠缺;成本=**零額外查詢**(v6.220 起 seats[].email 不下發玩家端 ⇒ 線上 client 送來的 email 一律 null ⇒ 那個條件本來就恆真、這一發本來每場就會發);seats[].deckId 是**下一版 client 才會寫入**的欄位,現在補不到就什麼都不寫;③新端點 **GET /api/deck-stats?deckId=**(免登入+per-IP 30/min 限流:deckId 是猜不到的 UUID=憑證,而牌組存在玩家 localStorage、伺服器根本沒有「這副牌屬於誰」的對照,要求登入也判不出誰有權看)。⚠⚠**絕不可拖累錦標賽**(pm2 是 fork_mode 單 instance ⇒ 同一個 node 行程)⇒ 四道防線:(a)兩支 **sparse** 索引 {p1.deckId:1}/{p2.deckId:1}(⚠一定要 sparse:matchRecords 已 18.5 萬筆舊列沒有這個欄位,非 sparse 會把每一筆都以 null 鍵收進索引;sparse ⇒ **索引從 0 筆開始長**),比照 v6.240 只在服務啟動時建一次、不 await、.catch() 兜底,建構跑在 mongod 行程、node 端零阻塞;(b)⚠⚠**端點自驗索引存在,否則自我停用**(回 503 且不帶哨兵)——無索引=對 18.5 萬筆 COLLSCAN=上百 MB 的連續阻塞,絕不可以上;listIndexes 成功快取 60s、失敗退避 10s;(c)cursor 逐筆(不 toArray)+每 200 筆走中央 adminScanYield 讓路(v6.242:cursor 只解決記憶體、**讓路才解決時間**);(d)硬上限 5000 筆(超過回 truncated:true)+per-deckId 60s 快取+per-IP 限流。⚠休閒勝率口徑=**只算線上對戰**(站長裁定):沿用中央 buildCasualCleanFilter ⇒ roomCode 有值才算(vsAI 與本機雙人一律不計入)、離開場只排除 finalTurn<=2。⚠⚠buildCasualCleanFilter 回傳的物件**自己就帶一個 $or**(離開場那條),deckId 的 $or 直接塞同一層會把它整條覆蓋掉 ⇒ 一律用 $and 併。⚠⚠對手原型**不可以**把 cardCounts 物件直接丟給 archetypeNameOf:它第一行是 `if (!entries || !entries.length) return null`,那是為 deckEntries **陣列**寫的;matchRecords 存的是 cardCounts **物件**,.length 恆為 undefined ⇒ 每一筆都回 null、整張表靜默全空(不報錯、不 500,只是永遠沒資料)。⭐修法是**轉形狀不是抄一份分類邏輯**:先把 {cardId:張數} 轉成 [{cardId,count}],再走 v6.229 的**中央** archetypeNameOf ⇒ 全站分類語義只有一份(抄第二份會讓同一副牌在不同畫面被分到不同原型,也會讓 v6.229 守衛的單一錨點突變測試失效——那支守衛在本版實際抓到過我);端點放在同一個 IIFE 內也是這個理由。⚠端點回應帶哨兵 **deckStatsApi:1**,下一版 client 用 typeof===number 判斷伺服器支不支援,缺席就把放大鏡整個藏起來。⚠**錦標賽勝率本版沒有資料來源**(要收得到得先讓 TREGS 報名紀錄與 tournamentArchives 的 players[] 也帶 deckId,那會動到錦標賽寫入路徑)⇒ 回 tournament.status=`not-collected` 讓 client 顯示「累積中」,而不是顯示 0 勝 0 敗騙玩家。⚠**既有牌組不做歷史回填**(回填只能靠「email+60 張完全吻合」的近似比對,會誤配到別人的牌組)⇒ 回應帶 since:`v6.266`,UI 之後要明講「自 v6.266 起計」。⚠白名單建構:回應只有數字與**原型名稱字串**,對手的 email/暱稱/房號/牌表一個位元都不出去。⚠⚠全程沒有任何刪除或改寫既有資料的路徑:matchRecords 舊列一筆不動、沒有 deleteMany、沒有 TTL、沒有欄位改寫;錦標賽區塊**逐位元未動**(守衛以 diff 證明)) + v1.27 (v6.261 休閒對戰終於有診斷指紋:client 端的 _tSendClientDiag 從 v0.77 起開頭就是 `if (!isTournament || isTournSpectator || !tActiveRoom) return;` ⇒ tournamentClientDiag 這張表(含 v6.213 的健康對照組)**從來只涵蓋錦標賽路徑**,而休閒對戰佔全站 94% 流量 ⇒「dump 裡沒有」不等於「沒發生」(對手誤拿棄權勝量不到頻率、v6.245~v6.249 的休閒同步修正沒有任何線上資料可驗成效)。本版**不新增端點、不新增 collection、不新增索引**:休閒批走同一支 POST /api/tournament/clientdiag、同一張 tournamentClientDiag、同一個 7 天 TTL,靠 reason 的 `casual-` 前綴分帳(casual-slow-push／casual-perf-sample／casual-forfeit-claim)。⚠⚠ **兩批數字永遠不可以相加**(休閒是 client-authoritative、每動作上傳整包盤面 40~48KB;錦標賽是 /action ——母體不同):①insertOne 多寫一個 mode 欄位(casual|tournament,由 reason 前綴推導);②GET /api/tournament/admin/clientdiag 預設只回 mode!=casual(`q.mode = {$ne:'casual'}`,**舊列沒有這個欄位也會被 $ne 收進來**⇒ v6.260 以前的每一個數字逐字不變、可以跟舊 dump 對帳),要看休閒批得明確帶 ?mode=casual;③byReason／sampleAgg 在 aggregate 之後先整批濾掉 casual(既有那兩行 filter 一個字都沒動);④sampleRttRows 的查詢補 mode:{$ne:'casual'}(SAMPLE_REASONS 新增了 casual-perf-sample,不補就會污染健康對照組)。⚠ 容量:休閒批每場最多 3 發、每個頁面實例最多 6 發,client 端還有 10% 的取樣骰與「p95≥5 秒才報」的門檻;以線上實測的房間量級推估約 +30~100 筆/日,7 天 TTL 下 collection 由約 5 千筆成長到約 1 萬筆 ⇒ 既有 {ts:1} TTL 索引的範圍掃描仍在毫秒級,**刻意不加新索引**(寫入放大換不到可觀測的收益)。⚠⚠ 玩家端熱路徑零接觸:寫入仍是既有那一支 fail-silent 端點,沒有任何新的同步工作) + v1.26 (v6.244 賽事日期的時間基準更正:名人堂/個人戰績/奪冠報告圖顯示的「日期」原本取 finishedAt=**冠軍產生時間**,但網站賽 21:00(台灣時間)開打、決賽常打過台灣的午夜 ⇒ 8/26 舉辦的賽事會被記成 8/27(站長回報:網站賽-95)。改以 **startedAt=開賽時間**(_seedEventBracketImpl 寫入,語義=報到結束、賽程產生、第1輪開打)為賽事日期。⭐**純顯示層、零資料遷移**:①recordChampion 從本版起多寫一個 startedAt(新欄位,既有 874 筆一個欄位都沒改寫);②/api/tournament/champions 對「缺欄的舊紀錄」在**讀取端**用同一場賽事的歸檔補(_id:{$in:[arch_<eventId>]},projection 只取 eventId/startedAt/createdAt,不碰 players/matches;沒有缺欄就完全不發這一發查詢 ⇒ 舊紀錄補完後這條路徑自動消失);③_aggregateArchives 顯示用的 date 改 a.startedAt||a.createdAt||finishedAt;④/api/admin/player-profile 的賽事列表多回 startedAt;⑤champions/restore-from-archive 的 $setOnInsert 補 startedAt。⚠ 刻意不動 winsAt/champOfficialAt/champCommunityAt/lastFinishedAt —— 那些不是顯示欄位,是排行榜同分時的近期性 tie-break,改了會靜默動到榜單順序。⚠ finishedAt 一個都沒拿掉:兩個時間的語義從此分開,註解逐處寫明「開賽時間」vs「冠軍產生時間」。⚠ 時區:顯示端(admin.html / src/lib/tournament/event-date.ts)固定 UTC+8 並用 getUTC*,不再吃執行環境時區(伺服器在新加坡剛好也是 +8,但玩家瀏覽器不一定)。⚠⚠ 全程沒有任何刪除或改寫既有欄位的路徑) + v1.25 (v6.243 `/api/admin/stats/players/:email` 的 `recentLimit` **查證後判定不必改**,本版只更正註解與內部文件。v6.242 的掃描筆記把這一支列為「同一份資料同時餵了常用卡 Top 20 ＋ 勝率走勢」——**寫錯了**。實測(守衛 scripts/test-v6243-player-detail-scope.mjs 把 handler 抽出來真的跑):①`recentLimit` 只套在 `find(...).sort({endedAt:-1}).limit(recentLimit)` 這一條,產物只有 `recentMatches`(畫面上的「最近 N 場對戰」表格)=純顯示;②`summary` 與 `topCards`(常用卡 Top 20)走的是**另外兩支 mongo aggregate**,`$match` 只有 email 條件、之後沒有任何 $limit/$skip/$sample ⇒ 本來就是該玩家的生涯全量;③個人戰績頁**根本沒有「勝率走勢」這個區塊**(admin.html 的 showPlayerDetail 只有總覽卡片＋最近 N 場表格＋常用卡 Top 20＋儲存的牌組)。⇒ 聚合程式碼、顯示上限、快取、口徑一律不動。⚠ 特別記下**不可以**做的那個修法:把顯示列表也改成全量 ——每筆 matchRecord 都帶雙方 60 張的 cardCounts,守衛的突變測試實測回應體積會變 **4.7 倍**(137 場的假資料:6,579 → 30,650 bytes),而 admin 只要點一次玩家 email 就會打這一支。⚠ 事件迴圈:這支 handler 的 node 端**沒有逐筆迴圈**(統計在 mongod 行程算完才回,node 端只物化 30+1+≤50 筆),沒有地方掛得上 v6.242 的中央 adminScanYield;守衛用「v6.242 那兩支偵測得到 cursor 迴圈」當正對照,證明偵測器不是安慰劑。⚠ `/api/admin/player-profile` 的 tournamentArchives `.limit(200)` 一併查證:全站 tournamentArchives 僅 875 筆(站長 2026-08-27 於 VM 實測),且該查詢有 `players.email` 過濾 ⇒ 單一玩家的上界就是全站賽事數,要撞到 200 必須是「一個人參加過全站 23% 的賽事」⇒ **現況不會失真,本版不動**,改以守衛鎖住「不得被改小、不得拿掉 email 過濾、projection 不得把 deckEntries 讀回來」。⚠⚠ 全程沒有任何刪除資料的路徑) + v1.24 (v6.242 休閒側 matchRecords 的 limit(20000) 移除,牌組原型【總表】/deck-archetype-stats 與【明細】/deck-archetype-detail 的休閒來源改 cursor 逐筆全量:與 v6.240/v6.241 同一類——這兩支是**統計聚合**(原型使用次數/勝率、原型內每張卡的採用率與條件勝率差),限制筆數不是「少顯示幾列」而是讓統計數字本身失真(只算最新 20000 場)。聚合程式碼一字未動,只換「資料怎麼來」。⚠⚠ 但這一支與 v6.241 有一個關鍵差異:**cursor 解決記憶體(O(1))、不解決時間**。實測(bench 腳本附在守衛內):mongo 一批(16MB/443B 約 8000 筆)進到 node 之後,批內每次 cursor.next() 都是**已解決的 promise**,await 只排空 microtask、事件迴圈不會去跑玩家的 socket 回呼 ⇒ 純 cursor 仍會整批連續阻塞(沙盒 20 萬筆:阻塞 max 200ms、p50 172ms)。⇒ 新增中央 adminScanYield():每 200 筆 setImmediate 一次(check 階段的 macrotask,會讓 pending I/O 先跑) ⇒ 同一份資料阻塞 max 降到 14.8ms/p99 6.6ms(沙盒;正式 VM 約快 10 倍 ⇒ 約 1.5ms),總耗時只多 1.5%。⚠ 對照:**改前**的 limit(20000).toArray() 其實是一發 470ms 的連續同步阻塞(沙盒),所以這一版是連玩家端的既有風險一起修掉,不是新增風險。⚠ 保留既有 ?since(全部時間/7/30/90 天,預設全部時間)不另起爐灶、60s TTL 快取與 buildCasualCleanFilter淨化規則一律不動;scanned.casualMatches / scannedSrc 誠實回報實際掃了幾筆。admin.html 的 MI_SCAN_CAP.casual 由 20000 改 Infinity(兩個資料源都已無查詢上限,留著 20000 會在matchRecords 超過 2 萬筆之後永遠誤報「已達伺服器查詢上限」而關掉趨勢箭頭)。⚠⚠ 全程沒有任何刪除資料的路徑) + v1.23 (v6.241 牌組原型【統計】與【明細】兩支端點移除 tournamentArchives 的 limit(200):與 v6.240 同一類毛病——那兩支都是**統計聚合**(原型使用次數/勝率、原型內每張卡的採用率與條件勝率差),限制筆數不是「少顯示幾列」而是讓統計數字本身失真(只算最新 200 場歸檔)。⚠ 兩支都改 cursor 逐筆吃、**不 toArray**:歸檔 doc 含 players[].deckEntries(每場 N×60 張),整包讀進玩家共用的 node 行程正是 v6.240 抓到的 1.1GB 事故;回應大小只跟原型數/卡種數有關,與掃幾場無關。⚠ 刻意不搬去 mongo aggregate:分類走 node 端 deckToSets/classifyDeck,搬過去會變成兩份口徑、同一副牌會被分到不同原型。明細端點新增 scannedSrc(掃了幾筆來源資料)當儀器;admin.html 的 MI_SCAN_CAP.tourn 由 200 改成 Infinity(否則歸檔一超過 200 場就會誤報「已達查詢上限」)。⚠ 休閒側的 limit(20000) 維持不動(不在本次裁定範圍),MI_SCAN_CAP.casual 仍會誠實示警。⚠⚠ 全程沒有任何刪除資料的路徑) + v1.22 (v6.240 admin 兩支「撈太多」的端點改伺服器端分頁:①/api/admin/oracle/rooms 已結束房 8 萬多筆、原本 find().toArray() 無上限且 projection 帶 gameState.log⇒ 一次回數百 MB、admin 分頁當掉;改 skip/limit 分頁(每頁 50)+updatedAt 時間範圍(7d/30d/90d/all)+伺服器端搜尋(房號/房名/玩家名/email/卡名,卡名→cardId 解析在伺服器端沿用 v6.218 手法)+lazy createIndex{status:1,updatedAt:-1};counts 套同一時間範圍;⚠沒帶 ?page= 一律走 v1.21 舊路徑(舊 client 零影響),回應帶 paged 哨兵讓新前端分辨舊伺服器。②/api/tournament/admin/stats 與 /api/admin/champion-report 的 limit(500) 是**統計失真**不是顯示截斷(賽事總覽/冠軍榜/玩家戰績/主力寶可夢使用率全在前端拿整包 archives 算):stats 改分頁+回 total,前端逐頁累積成全量再聚合;champion-report 直接移除 limit 並改 cursor 逐筆聚合(不把含 deckEntries 的全部歸檔讀進 node)。⚠⚠ 全程沒有任何刪除資料的路徑——tournamentArchives/tournamentChampions 沒有 TTL 索引、沒有 deleteMany、沒有任何排程會動它們,唯一的刪除點是 admin 手按的『🗑️ 刪除』(deleteOne)) + v1.21 (v6.229 admin「🎮 Oracle 對戰」房間列表的牌組標籤改用【牌組原型】分類——與一般對戰大廳同一份結果:registerDeckRules IIFE 內抽出中央 archetypeNameOf(entries,nameMap,rules)(回傳語義:字串(含'未分類')=有牌表且已比對完成;null=還不知道(沒牌表/卡名對照或規則庫沒載入)),/api/rooms-archetypes 的 nameOf 改為薄轉呼叫它(行為逐字不變,v6115 守衛照跑),另掛 app.locals._archetypeEnrichRooms 供 IIFE 外的 /api/admin/oracle/rooms 在 enrichSeats 後為每個 seat 就地補 archetype 欄位。admin 不套大廳「只限 playing/gameState.phase」兩條防狙擊限制——admin 本來就有 🃏 牌組 modal 可看整副牌,等待中/已結束房也要能分類(這也是不直接打 /api/rooms-archetypes 的原因:那支刻意不回非 playing 房,admin 的 ended 房會永遠「還不知道」)。handler 執行時才從 app.locals 取(v0.94 教訓),helper 未掛上或 enrich 失敗→不加欄位,admin 前端視同「還不知道」退回舊 ⚔️ 主力打手 badge(Firebase 分頁與舊伺服器同一條退路,行為不變)。效能:nameMap 全行程只載一次、rules 走 30s TTL(規則 CRUD 即 invalidateRulesCache),之後每副牌只是純記憶體 set 運算,整份列表一次 enrich 不做 per-seat await;守衛附 benchmark(Rule 32)) + v1.20 (v6.220 休閒對戰減量+隱私兩件:①對戰紀錄 gameState.log 增量下發——log 佔房間 doc ~60% 且隨對局線性成長(第9回合202則≈29.2KB),而輪詢絕大多數回應的 log 前綴與 client 已有的逐字相同。新 rooms-out middleware 包裝 res.json:client(v6.220+)輪詢帶 logSince=<已有則數>&logh=<前綴鏈雜湊(FNV-1a 雙32bit,每則 JSON.stringify 逐字元+分隔符)>,伺服器對自己 log 前 n 則算同款雜湊**逐字相同才**把 log 換成 log.slice(n) 並附 logDelta{since,total,fh};fh=完整 log 的鏈雜湊,client 重組後必須複驗,驗不過丟棄並立刻改抓全量(端到端第二道防線,擋中途突變/競態/演算法漂移)。fail-open 全表:舊 client 不帶參數/參數解析不了/悔棋致 n>len/等長但前綴雜湊不同/gameState 或 log 缺席/轉換任何例外→一律回全量,行為與 v6.219 逐字相同;auth/404/?since=ver 的 204 全部留在核心端點,本層只轉換「已要送出的 body」。⚠沿 v0.71 教訓:只動下發、**不動儲存**——房間 doc 的 log 仍完整,回放/悔棋/finalLog 不受影響。②seats[].email 不再下發玩家端(GET /api/rooms/:code、GET /api/rooms、PUT 回應、v1.17 combined 列表全剝;它原本會把對手/觀戰者/大廳所有人的 email 下發到別人的瀏覽器,4房實測2房有)。DB 內保留(admin 以 email join 三邊)。配套A:PUT 寫入前把 DB 既有 seat.email 回填進 incoming seats(uid 相同且 incoming 沒帶時)——client 是「GET 整包→改→PUT 整包」,GET 剝掉後寫回會把 DB 的 email 洗光,回填才守得住。配套B:/api/match-result 改由伺服器從房間 doc 補 p1/p2 email(新舊 client 讀到的 seats email 都已是 null;舊 client 若有送 email 以送來的值優先=行為不變);admin 端點 /api/admin/* 不經此層、完全不受影響。⚠hoist 同 v1.11/v1.16/v1.17;兩支 mw 有任一沒 hoist 成功則整組停用(旗標),避免「GET 已剝但 PUT 沒回填」的半套狀態把 email 洗掉。pm2 log 驗證行:`[rooms] rooms-out transform middleware (v1.20) hoisted=true`) + v1.19 (v6.219 admin 總覽提速:/api/admin/stats 的 users 統計改快取——nginx 計時 log 全站最慢前三筆全是這支(14.7~15.9 秒,全部耗在 node)。真因:adminAuth.listUsers(1000) 逐頁抓全部使用者(上限 50,000=50 頁),每頁一趟**循序** HTTPS 往返≈50×~300ms≈15 秒。⚠實測判定是 await 網路 I/O 非同步阻塞:同步聚合段 50k 筆沙盒僅 ~51ms(≈VM ~5ms)、50 頁循序 await 重演期間事件迴圈超額延遲 max 1.7ms ⇒ 不卡玩家(pm2 fork 單執行緒也安全),慢的只有 admin 這一發;但每開總覽就白等 15 秒+對 Firebase Auth 打 ~50 發。修:比照 v0.95 users-all 先例=5 分鐘 TTL+single-flight+過期先回舊值背景刷新(除進程重啟後第一發外 admin 不再等掃描);⭐掃描與聚合程式碼一字未動(口徑不變),只改「何時算」;回應多帶 users.at,admin 總覽標示資料時間;oracle/firebase rooms/feedback 統計不快取維持即時) + v1.18 (v6.218 牌組公布欄關鍵字搜尋:GET /api/deck-posts 新增 ?q=——空白(含全形)分隔多 token 一律 AND;單 token 命中=牌組名/作者/簡介/原型名 含該字 ∨ 牌組內含「卡名含該字」的卡 ∨ 該篇留言含該字,全部部分比對。⭐卡名→cardId 解析放**伺服器端**:TPOOL 就是完整卡池(含官方 name),不必叫 client 為搜尋載 4.6MB 卡片DB、也沒有 id 清單塞爆 URL 的問題。留言命中=先查 deckPostComments distinct postId 再併主查詢(一次 distinct,不是每篇一查的 N+1)。⚠q 缺席時 tokens=[],查詢物件與舊版完全相同 ⇒ 列表既有行為零影響;⚠快取鍵改用 [sort,page,pageSize,arche,tourn,tokens](RegExp 經 JSON.stringify 會變 {} ⇒ 不同搜尋會撞同一鍵,$regex 一律用字串形式);搜尋另設 60/min per-IP 限流;回應恆帶 q 欄位當哨兵——舊伺服器沒有,前端據此明講「伺服器尚未支援搜尋」,而不是靜默回未過濾列表騙玩家。中文部分比對用 $regex 不用 text index(mongo 中文分詞切不出詞);現量級 96 篇投稿/26 則留言,regex 在 {status:1,createdAt:-1} 索引挑出的集合內過濾即可,不值得預算 searchBlob——過度工程) + v1.17 (v6.217 休閒大廳列表輪詢減量:新 middleware 攔 GET /api/rooms?status=lobby,playing——①合併:client 一發同時要 lobby+playing($in 查詢,與核心端點同 projection/sort),大廳輪詢請求數砍半;②增量化:回應帶內容 digest h,client 下一發帶 ?h=,內容沒變回 204 零 body。digest 全欄位計算、只剔已知噪音欄位(updatedAt/_version/對局協商欄位;⚠lobby 房 heartbeats 保留——isLobbyHostDead 靠它,playing 房剔除),漏剔噪音只會多回 200 絕不 stale。⚠回應必帶 combined:true 哨兵:核心端點會把 "lobby,playing" 當字面值回空陣列,client 靠這個旗標分辨「新伺服器」與「舊伺服器」,拿不到就自動退回兩支舊輪詢(fail-open 不能靠 next()——next 會回空列表,v6.177 教訓:空列表會被誤讀成「伺服器權威說沒房間」)。⚠hoist 同 v1.11/v1.16;純函式 digest 零依賴(ESM host 無 require)。pm2 log 驗證行:`[rooms] combined-list middleware (v1.17) hoisted=true`) + v1.16 (v6.216 尖峰請求減量兩件(伺服器端):①gzip 壓縮等級 6(zlib 預設)→1(速度檔)——尖峰 115 req/s 幾乎全是輪詢 JSON,level 1 的壓縮 CPU 約為預設的 1/2~1/3,JSON 壓縮率仍有 ~5-7×(體積約 +15%),threshold 1024 與 SSE filter 全部保留;②休閒對戰聊天輪詢增量化——新 middleware 攔 GET /api/rooms/:code/messages?since=<ms>,用 findOne+projection 只判斷「有沒有比 since 新的訊息」:沒有→直接回 204(零 body);有→next() 交給既有端點回全量(回應格式/排序/limit 與舊行為逐字一致,前端合併零改動)。⚠fail-open 三層:舊 client 不帶 since/since 解析不了/middleware 內任何錯誤→一律 next() 走既有全量端點,舊版聊天絕不會壞。⚠與 v1.11 gzip 同手法把 layer hoist 到第一個 route layer 之前(既有 messages route 註冊在 patch 之前,不搬永遠輪不到),搬不動就 warn 放棄(退化成全量,功能不受影響)。⚠hoist 到 route 之前拿不到 express 的 req.query→自己 parse query string;路徑判斷用 req.originalUrl/req.url 不用 req.path(同 v1.11 的 expressInit 原型問題)。pm2 log 驗證行:`[rooms] chat since-204 middleware (v1.16) hoisted=true`) + v1.15 (v6.199 錦標賽排行榜可看到前 20 名:/api/tournament/leaderboard 新增 ?limit= 參數(1~20)。⭐先定位再動手——五個榜「都只顯示前五名」的截斷點**不在前端**,前端的 each 是伺服器回幾筆就畫幾筆,真正的 slice(0,5) 有兩處、都在這支端點裡(topN 與 communityHost);只在前端加下拉會完全沒有效果。⚠**沒帶 limit 仍然回 5**:線上還有被 Service Worker 卡住舊 bundle 的 client,那些頁面照單全收伺服器回的筆數,預設放大到 20 會讓他們的版面無聲變長 ⇒ 向後相容優先,放大只發生在有明確要求的新 client。⚠**快取只存上限那一份**(_LB_MAX=20),回應時才切片 —— 若改成 per-limit 快取,每多一種筆數就多一次全 TARCHIVE 聚合;現在不管幾種 limit,60 秒內都只掃一次。⚠ 兩支 helper 與端點定義在**同一個作用域**(緊鄰 _aggregateArchives),沒有 v0.94/v1.01 的跨 IIFE 問題;都是純函式、無外部相依,守衛可以抽出來真的跑) + v1.14 (v6.189 收尾兩件事：①**棄賽情境的完賽公告不再說謊** —— checkRoundAdvance 在 winners 被濾成 0 時一律播「最後一場雙方皆未進場」，但 v6.188 之後同一個出口還有另外三種成因（兩人都棄賽 doubleDrop／時限平手 draw／本輪勝方全部棄賽被 dropped 濾掉），玩家看到的結論會與賽程表上的標記互相矛盾。改成依實際旗標措辭（新 helper noChampionReason）。⚠ 只改字：判定邏輯、旗標、寫入一個字都沒動；新增的 _droppedWinners 只是計數，不參與任何判斷。⚠ 刻意**不**分辨「未進場」與「雙方閒置逾時」—— 這兩件事在資料上共用 doubleNoShow 旗標（v6.156 只把『系統死角』拆出去），沒有旗標可判就不硬猜，措辭同時涵蓋兩者。②**/checkin 收進 seed 序列鎖** —— v6.188 只把新的 register-and-checkin 收進 runInSeedChain，既有的 /checkin 還停在 v0.46 的做法（讀 status → 寫 checkedIn，兩步之間沒有互斥）。殘窗是真的：報到端點讀到 status==='checkin' 之後、寫入之前，排程器可能剛好 CAS 成 bracket_ready 並開始 seed，而 seed 讀 TREGS 是在鎖內 ⇒ 那筆 checkedIn 寫得再快也已經來不及被讀到，玩家收到 200 卻沒被排進賽程（v0.46 想擋的正是這件事，但『端點要求 status===checkin』是一次**讀**、不是原子寫，擋不住）。收進同一條鎖之後兩者被序列化：報到先拿到鎖 ⇒ 寫入必定早於 seed 讀 TREGS；seed 先拿到鎖 ⇒ 報到重讀已是 bracket_ready ⇒ 明確 409。同一類臨界區從此只有一套做法。⚠⚠ 效能與死鎖都查過才收：鎖內只有 3 個本機 mongo 操作（重讀 status／讀 reg／寫 checkedIn），**權杖驗證 tournIdentity（會打 Firebase，是這支端點最慢的一段）與事件解析一律留在鎖外**；鎖內不呼叫 seedEventBracket/runInSeedChain，不可能自己等自己；runInSeedChain 對 rejection 有 `.then(()=>{},()=>{})` 兜底，單一報到失敗不會卡住整條鏈。報到尖峰 30~50 人同時按，排隊的是毫秒級 DB 操作，不是網路往返) + v1.13 (v6.188 錦標賽兩件事,共用同一份 TREGS 報名紀錄所以同版出:①**補報名＋直接報到** POST /api/tournament/register-and-checkin —— 報到階段對未報名者開放,驗證完全複用 /register(60 張/暱稱/coinPref/maxPlayers),**單筆 insertOne** 一次寫到位(checkedIn:true+lateJoin:true),不做兩段。⚠⚠ TOCTOU 用兩道關死:整段跑在 **seed 序列鎖 runInSeedChain** 內(與 _seedEventBracketImpl 讀 TREGS 互斥)+ **寫入後重讀 status**,已非 checkin 就把剛寫的 reg 刪掉回 409 ⇒ 只會有「被收進賽程」或「明確被拒」兩種結局,絕不會有「顯示成功卻沒排進賽程」。單靠重讀不夠——若 seed 已把 regs 讀進記憶體,刪 reg 也擋不住它把人排進去,序列鎖就是為了排除這個交錯。窗口關閉點沿用既有 checkin→bracket_ready 的 CAS,不新增關閉邏輯。既有報名者/被 autoRemovedConflict 剔除者一律 409。②**中途棄賽** POST /api/tournament/drop —— 採方案 B **移出配對池**(官方 Play! Pokémon 做法),不是「照排然後自動判勝」(照排會把棄賽者勝率打到 0.25 地板、拖累所有前對手的 OWP,且每輪隨機一人白拿 3 分)。⭐真因:src/lib/tournament/swiss.ts 的 dropped 欄位/pairSwissRound 過濾/buildSwissPlayersFromMatches 參數**早就全部寫好了**,只是 advanceSwiss 從來沒把 dropped 從 TREGS 傳進去 ⇒ 這一版就是把那條線接上。棄賽**不可逆**(本檔刻意沒有任何取消棄賽端點,誤按由站長後台處理);既有戰績保留、對手 OWP 不受影響(先 computeStandings 全員再 filter);Top Cut 種子濾掉 dropped;單淘汰的 winners 也濾掉 dropped;對戰中棄賽走既有 forfeit 收場;**兩人都棄賽用新旗標 doubleDrop,絕不重用 doubleNoShow**(v6.156 教訓:那旗標語意是「兩人都沒出現」,混用會讓對帳分不出掛機與棄賽);admin rematch 遇 dropped 玩家一律 409;歸檔補 dropped/droppedAt/lateJoin/doubleDrop/dropForfeit。⚠⚠**順手修一個現行就會炸的既有 bug**:存活 <=1 時 TENG.seedTopCut 回 [],而 mongodb 的 insertMany([]) **會 throw** ⇒ advanceSwiss 拋例外 ⇒ 賽事永久卡死。改為存活 <=1 直接判冠軍完賽(站長裁定③),並在兩個 insertMany 前都加空陣列守衛) + v1.12 (v6.184 玩家端診斷回報不再被靜默切掉:/api/tournament/clientdiag 的儲存上限 2048 → 8192 字元,並新增 truncated/rawLen 兩個欄位。真因是 v6.179 拆出 perf.res.seg 之後 payload 變長,最近一批 dump 有 16 筆剛好卡在 2048、全部集中在 v6.179/180/182 —— 被切掉的一定是尾端的 perf/env,而切過的字串不再是合法 JSON,/api/tournament/admin/clientdiag 建 slowRtt 表時對 JSON.parse 失敗是**直接略過** ⇒ 那幾列**不會出現在 RTT 表上**、且 perf 內容已毀,剛好毀掉尾巴最重那位玩家的全部四段資料。⚠ 上限不是拿掉是放大(它擋的是 client 灌爆 DB):實測 payload 結構上界約 4.1KB(非 svelteWarn 1.8KB + v6.171 的 svelteWarn.first 3×700 字元 2.3KB),8KB 有 2 倍餘裕;7 天 TTL 下實測 993 筆/週(~142 筆/日),放大後只有那 1.6% 的列會變長,總量由 ~744KB 升到 ~780KB,即使全部塞滿 8KB 也只有 8.1MB。⚠ 完全不影響頻寬——client 本來就送完整 payload,上限只決定**存多少**。⚠ truncated/rawLen 一律寫入(不是只有被切時才寫):欄位缺席只能代表「這是舊列」,不可以被讀成「這列沒被切」) + v1.11 (v6.178 休閒對戰終於有 gzip:v0.72 加了 compression、v0.75 修好了「載入」(ESM host 沒有 require),但**順序**一直是錯的——oracle_admin_update.sh 把整段 patch 插在 app.listen() 之前,而 /api/rooms、/api/rooms/:code(含 PUT/DELETE/messages)全部是在 start() 裡遠早於本段就註冊完的;Express 依註冊順序逐層走 layer,掛在 stack 尾端的 app.use(compression()) 對這些路由**永遠輪不到**(它們在更前面就把回應 end 掉)。⇒ 佔全站 94% 流量的休閒對戰從頭到尾沒有壓縮:實測 /api/rooms/:CODE 26.9KB/req、/api/rooms 11.8KB/req,而有 gzip 的 /api/tournament/state 只有 1.9KB/req。修法:app.use 之後把剛掛上的 layer 從 stack 尾端 splice 到**第一個 route layer 之前**(不是 index 0——前面還有 Express 的 query/expressInit 與 cors/express.json,expressInit 才會裝上 express 的 request 原型)。⚠ 因此 filter 內一律用 req.originalUrl/req.url,**不准用 req.path**。⚠ SSE 兩道排除:Content-Type text/event-stream + 路徑以 /stream 結尾(/api/rooms/:code/stream 等),gzip 會緩衝、會把即時串流打死。⚠ 搬不動就原樣留在尾端並 warn,退化成 v0.75 行為,絕不讓服務起不來。驗證:pm2 log 有一行 `[tournament] gzip compression enabled (v1.11) hoisted=true`;false 就是沒生效。⚠⚠ 這一版**沒有**動 gameState.log 的儲存端截斷——回放在投降/時限/閒置判負場是靠房間 gameState.log 當 fallback,且快照的 logLen 是 finalLog 的索引,截了會缺行、也會對不上。) + v1.10 (v6.160 錦標賽報到的 client 版本閘:線上仍有停在 v6.141/v6.144 的 client(Service Worker 對 /tournament 是 cache-first ⇒ 卡住舊 bundle ⇒ 拿不到任何修正,而且會拖累對手)。報到是最好的攔截點——比賽還沒開始,重載零代價。後端只做三件事:①新灰度旗標 tournamentConfig.minClientVer{enabled,min}(**預設關閉且 min 為空 ⇒ 不擋任何人**),經 /event 回 minClientVer 給 client;②/checkin 收下並記錄 client 版本到 reg doc 的 clientVer;③admin GET/POST /api/tournament/admin/minclientver。⚠⚠⚠ **後端永遠不因為版本拒絕報到** —— 擋人的判斷全在 client 且處處 fail-open(沒設門檻/版本解析不了/剛按過更新仍太舊/報到剩不到30秒(v6.162 由 90 秒調整) → 一律放行),視窗上也永遠有『先不更新,直接報到』的逃生口。站長裁定:本站是練習站,可用性優先於版本一致性,寧可放一個舊 client 進來也不要把人擋在賽外。⚠⚠ 門檻**只對 v6.160 以上的 client 生效**——更舊的 bundle 根本沒有那段判斷程式碼、也不會送 ver;想找出那些人請看 clientVer==='pre-gate'(沒帶 ver 就是 v6.159 以下)。⚠ 門檻是十進位小數語義(見 src/lib/version-compare.ts),'6.15' 與 '6.150' 相等;admin 改門檻最長 ~13 秒生效(minVerConfig 10s TTL + /event 3s 共用快取)) + v1.09 (v6.159 只加量測不做效能修正:admin 的 clientdiag 端點把 client 新回報的 perf 區塊(tApi 四段拆分 token/網路/JSON解析/總計、tAdopt 採納耗時、tAdopt→下一個 animation frame 的重繪代理、longtask 統計)與裝置等級(hardwareConcurrency/deviceMemory)一起帶給 admin 監控分頁 —— 錦標賽的『卡』修了十幾版都在修伺服器,而伺服器指標一直全綠;新結論是瓶頸可能在 client 主執行緒,而 v6.151 的 rtt 從 tApi 進函式起算、包含 getIdToken 與 res.json() 解析,根本不是純網路時間。⚠ 舊版 client 的 payload 沒有這些欄位 ⇒ 一律可能是 null/undefined,顯示端必須容忍) + v1.08 (根治錦標賽「開局死角」:雙方都按過準備、盤面卻停在 setup 不開打。真因是 engine 的 tryAdvanceToPlaying 為 **edge-triggered** —— 只在 applyAction 的 4 個 handler 結尾被呼叫,本檔呼叫次數為 0。當「讓推進條件湊齊的最後一筆狀態變化」走的是不呼叫它的路徑(線上 setup 合併 mergeSetupMonotonic／CAS 寫回／版本 skew 補寫),而兩位玩家都以為在等對方、不會再送任何 action ⇒ 沒有任何人會來推它,房間就一路卡到閒置判負(v6.156 改判 pending-admin 待站長裁定)。⇒ 閒置掃描掃到 phase='setup' 的房間時,主動跑一次 TENG.tryAdvanceToPlaying(level-triggered);推得動就 **CAS 寫回**+bump 版本+更新 lastActionAt+在房間 log 留一則系統訊息,本輪不判任何人輸贏。推不動(條件真的沒滿足)則原樣落回 v6.156 的 pending-admin 行為。⚠ 需跑 update-tournament.bat 重建 server-engine.cjs(新 export);舊 bundle 沒有這個函式時 fail-open 並 warn 一次) + v1.07 (admin 監控分頁的後端:新增 GET /api/tournament/admin/clientdiag —— 把 client 端回傳的異常指紋(slow-rtt/stale-version/invisible-hand/setup-watchdog-repeat/manual-sync)整理成**各指紋的次數與受影響人數** + slow-rtt 的往返時間分佈 + 最近 N 筆明細。v0.77 起這些資料一直寫進 tournamentClientDiag,但**從來沒有讀的地方**——『很卡』的回報只能靠玩家口述還原,這支就是把它接出來) + v1.06 (玩家端盤面遮蔽改為**預設關閉的灰度旗標**(站長裁定:本站是練習性質不是專業競賽站,對手手牌被 devtools 看到沒關係;為了防這件事去動對戰核心路徑不划算)。旗標關閉時**玩家端**回應與 v6.149 完全相同(不遮、不剝 privateMessage、/state 認不出座位也不回 401)。⚠ **觀戰端不受旗標影響、永遠遮**——那是 v6.149 就有的既有行為(而且 v6.150 才把牌庫與獎賞一起補上)。/action 與 /join 的 verified 身分要求也保留:那擋的是「替對手送動作」,不是偷看,是會直接破壞別人對局的。開關存 tournamentConfig.redactState,admin 端點 GET/POST /api/tournament/admin/redact) + v1.05 (錦標賽 /state 長輪詢(預設**關閉**的灰度功能):版本相符時不立刻回,掛起最多 25 秒等盤面變動,盤面一變就立刻回 ⇒ 對手動作的可視延遲由「最多一個輪詢週期」降到 ~RTT,而且請求數反而下降(一發請求覆蓋 25 秒)。喚醒有兩條路:①/action 寫入成功後 in-process 通知 ②掛起期間每 1.5 秒自己查一次版本(保險——pm2 若是 cluster 模式,寫入與掛起可能在不同 process,通知跨不過去;scheduler 的判負/時限寫入也不經 /action)。掛起數有上限,超過就立即回、退化成原本的短輪詢。開關存 tournamentConfig.longPoll,admin 端點 GET/POST /api/tournament/admin/longpoll 可切換;**client 只有在伺服器宣告已啟用時才會送 wait=1**,所以旗標關著的時候行為與上一版完全相同。⚠ 開之前必須在測試站實測三件事:①pm2 是不是單一 instance ②cloudflared 隧道與 Express 會不會砍掉 25 秒的閒置連線 ③50 條掛起連線 VM 撐不撐得住) + v1.04 (錦標賽對戰收尾三項:①**伺服器權威 currentActorSeat**——/action 寫入時把 actorSeat 存進房間 doc 頂層,/state(含 unchanged 精簡回應)一併回傳,client 的閒置倒數**方向**改讀它、本地推算只當 fallback。根治 v6.149 事故的「我看到對方在倒數、伺服器其實在倒數我」鏡像:兩邊各自用自己那份盤面推算,只要 client 版本落後就必然對不上。②**判負前 60 秒警告**——推播給該動作方(client 全掛時 web-push 是唯一到得了的通道)+ 在房間 log 塞一則系統訊息(會 bump 版本,順便打醒「還活著但版本卡住」的 client);per-match 原子搶占冪等,**不動 lastActionAt**(動了等於幫掛機方把倒數重置);只在最後 60 秒才讀完整 doc,v6.119 的降載不受影響。③建局/重建房時一併寫入初始 actorSeat) + v1.03 (錦標賽玩家端盤面遮蔽:/state 與 /action 原本直接回整份 gameState,只有 /spectate/state 會蓋手牌 ⇒ 對戰中任一方能讀到對手的手牌內容、牌庫順序、獎賞內容(roomId 由 /bracket 公開回傳,連猜都不用猜)。新增中央 _stateForSeat:只遮對手的 hand/deck/prizes 內容(長度與 iid 一律保留);game-over 攤牌不遮;面朝上的獎賞不遮;效果已合法揭示給我看的卡不遮(pendingSelection/pendingChainQueue 中 actorIdx=我 且 sourcePlayerIdx=對手者,但 concealed=true 的「不看正面」一律不放行);火箭隊的貓老大ex|高傲指令 picker 在 client 端攔截、那個時間點沒有 pending → 依卡面條件式放行對手牌庫頂 10 張。對手的 log privateMessage(搜牌/看牌的具體卡名)一併剝除。座位只認 verified(Bearer token 驗過)的 uid——/state 回應本來就含 seats(=雙方 uid),若採信 playerId fallback 任何人都能填對手 uid 換到未遮蔽盤面;同理 /action 與 /join 在正式賽房改為一律要求 verified(未驗證身分本來就能替對手送動作)。/spectate/state 收斂到同一條出口(原本只蓋 hand,牌庫順序與獎賞照送)並拒絕當事人觀戰自己的房。認不出座位的正式賽房請求回 401(不回一份連自己都遮的盤面);無 matchId 的測試房維持原行為) + v1.02 (修「點了支援型寶可夢卻沒從未分類清單消失」:真根因在前端 —— POST /admin/support-pokemon **漏帶 Content-Type: application/json**(全站 20 個 POST 只有這 2 個漏),express.json() 因此不解析 body → 後端 req.body.names 不是陣列 → 舊寫法『不是陣列就當空陣列』**靜默把整份清單存成空的、還回 ok:true**,使用者只看到「點了沒反應」且完全查不出原因。後端改為:body 未被解析 / names 不是陣列一律回 400 並講明原因 —— 「使用者要清空」送空陣列,與「body 沒收到」必須分得出來;前端則在 api() 統一自動補 header(字串 body 才補,FormData 不能碰)) + v1.01 (hotfix:牌組原型統計一按就『getCardNameMap is not defined』——v1.00 新增的 getPokemonNameSet() 定義在所有 IIFE 之外,但它呼叫的 getCardNameMap 當時還關在 registerStatsEndpoints 的 IIFE 內,外層看不到 → 整個 deck-archetype-stats 端點 500。把 getCardNameMap + _cardNamePromise 一起移到外層(IIFE 內原有 caller 靠閉包仍讀得到,與 v0.94 同一手法)。⚠這是 v0.94 的鏡像事故:當時是『helper 在 IIFE 內、caller 在外』,這次是『helper 在外、它依賴的東西在 IIFE 內』。node --check 只驗語法、既有守衛只逐一點名少數 helper,兩者都抓不到 → 本版把守衛改成**通用**掃描:凡定義在 IIFE 外的函式,其呼叫到的本檔函式必須也在外層可見) + v1.00 (牌組原型「未分類高頻卡」只列**寶可夢**+可維護的「支援型寶可夢」排除清單:原本把老大的指令/莉莉艾的決意/基本能量這些每副牌都有的通用卡也列進去,對「該開什麼新規則」毫無鑑別度。①卡片屬性表補 isPokemon(⚠supertype 值是 'Pokemon' **沒有重音**,寫成 'Pokémon' 會整份比不中變空清單) ②新增 getPokemonNameSet() 把 cardId→卡名 與 cardId→屬性 接起來(cardFreq 的 key 是卡名不是 cardId) ③新 collection deckRuleSettings 存支援型清單(吉雉雞ex/喵喵ex 這類功能性寶可夢同樣沒有鑑別度),存 mongo 而非寫死因為環境會變 ④端點 GET/POST /admin/support-pokemon,改清單即清統計快取。⚠**先過濾再 slice(20)**——反過來會先被通用卡佔滿名額) + v0.99 (Wilson 更正 v0.98 的選擇:社群賽開辦通知**跳過正在對戰中的玩家**。新增 getBusyUids() 同時查錦標賽 TMATCH(status:playing 的 p1uid/p2uid)與休閒 rooms(status:playing 的 memberUids/hostUid);⚠休閒房必須加 updatedAt 15 分鐘時間窗——status:'playing' 會有殭屍殘留(startZombieRoomCleanup 正在清的就是這種),不加時間窗的話一個幾天前卡住的房間會讓那兩位玩家從此永遠收不到通知。broadcastPush 的 excludeUid/excludeUids 合併成單一 $nin 避免條件互相覆蓋) + v0.98 (社群賽開辦通知:玩家發起社群賽時廣播推播給全站(排除發起者本人、已關閉此類通知者不推)。新增 broadcastPush(推給所有訂閱者,對比 sendPushToUids 是推給指定 uid)+ /push/prefs 端點(偏好**必須存伺服器**——推播是伺服器主動發的,只存 localStorage 沒有意義;同一玩家多裝置用 updateMany 一次更新,偏好是人層級不是裝置層級)。⚠欄位缺席視為開啟($ne:false),因 Wilson 裁定新通知預設開,否則既有訂閱者全部收不到=功能等於沒上線。單次推播 cap 500 防訂閱數暴增時送爆) + v0.97 (Wilson 裁定取消社群賽發起者冷卻:原本的 30 分鐘冷卻其實從未生效——判斷依據 myLast[0].finishedAt,但全檔 12 個 status:'finished' 的寫入點沒有任何一處寫過 TEVENTS.finishedAt,線上行為一直都是沒有冷卻。整段移除讓程式碼與實際一致,不留誤導人的死碼;濫用防護仍靠「全站同時僅 1 場社群賽」) + v0.96 (修 admin 賽事統計的『官方賽/社群自辦賽』篩選完全無效——每一場都被歸成官方賽:/api/tournament/admin/stats 的 archives.map **沒有把 communityEvent 回傳給前端**(歸檔本身有存),前端拿到 undefined 自然全判官方。一併補回 format。通則:新增前端篩選條件時必須回頭確認端點有回傳該欄位,已加資料契約守衛) + v0.95 (玩家帳號改「伺服器一次撈完＋5分鐘快取＋single-flight」端點 /firebase/users-all:原本前端自己跑 while(pageToken) 迴圈、每頁還只抓 100 筆,帳號一多就是十幾次瀏覽器↔VM↔Firebase 往返 → 載入極慢;伺服器端單頁可抓 1000 筆且與 Firebase 延遲低一個量級。這同時根治「名單重複顯示」:前端兩條路徑(primeEmailMap 背景預熱 + loadUsers)各自寫 allUsers 又不共用 guard,先開房間分頁再進玩家帳號必定整批 concat 兩次) + v0.94 (hotfix:buildCasualCleanFilter/getCardAttrMap 兩個 helper 誤放進 registerMatchRecords 的 IIFE 內,而牌組原型【統計】與【明細】兩個端點在該 IIFE 之外 → 一點就 ReferenceError『buildCasualCleanFilter is not defined』。移到 IIFE 之前的外層(IIFE 內既有 caller 靠閉包仍讀得到)。⚠node --check 只驗語法、單元測試只抽函式文字執行,兩者都抓不到跨 closure 的作用域問題;已補結構守衛斷言 helper 必須定義在 IIFE 之外) + v0.93 (Wilson 拍板:牌組原型多規則同時命中時改用【條件較嚴格者優先】自動判定,不必再手填優先序。嚴格度=includes+excludes+includeIds+excludeIds 的條件總數(更多約束=更特定=優先);優先序降為同嚴格度時的 tie-break、UI 隱藏但欄位保留。兩個統計端點新增 multiHit 計數(有幾副牌同時命中>=2條規則)——為 0 就代表規則本來就互斥、完全不用管優先序。⚠classifyDeck 是總表與明細共用的中央函式,兩者必須同版否則同一副牌會被分到不同原型) + v0.92 (牌組原型明細:GET /api/admin/deck-archetype-detail?ruleId= —— 點選原型後展開①代表 60 張(採用率排序+眾數張數+貪婪湊60,同名4張/ACE SPEC 1張上限,基本能量無上限)②只看獲勝場次的 60 張③【遺珠之憾】推薦。⭐遺珠指標**不是**沿用既有的全域卡牌勝率(那個被原型效應與玩家實力完全混雜、無法回答『這張卡值不值得放』),改用**同一原型內的條件勝率差**:含此卡的勝率 Wilson 90%單尾下界 − 不含此卡的勝率,自動壓抑小樣本;排除必含卡/基本能量/已進 60 張者,出現率窗口 8~60%、雙側樣本各 >=8。回應含 per-card n/inclusion/wr_with/wr_without 供人工判讀是否為子變體。單次掃描算完三塊,60s TTL 快取) + v0.91 (休閒統計淨化規則收斂 buildCasualCleanFilter 單一來源[原 regex 在 2.3 卡牌勝率與牌組原型統計各寫一份=漂移風險] + Wilson 拍板調整:『中途離開致勝』場改為【只排除 finalTurn<=2】,雙方各完成 2 個完整回合後(finalTurn>=3)的離開場仍納入統計——原本一律排除,會把「打到一半才斷線」的真實對局也丟掉。finalTurn 語義查證:engine 只在後攻結束回合時 +1,故 turn>=3 ⇔ 雙方各完成 2 回合) + v0.90 (玩家總覽補「曾使用過的暱稱」:跨四個來源彙整去重——休閒對戰顯示名(matchRecords 該側 name,用 $addToSet 併進既有 aggregate 零額外查詢)、錦標賽報名暱稱(TREGS)、賽事歸檔當時暱稱(TARCHIVE players[].name)、Firebase 帳號顯示名;每個暱稱標來源與最後使用時間,依最近使用排序) + v0.89 (admin 牌組原型統計:GET /api/admin/deck-archetype-stats?source=casual|tourn|all —— 依 deckRules 分類每一副牌,回每個原型的使用次數/勝/負/平/勝率+未分類彙總+未分類高頻主力卡(供 Wilson 就地開新規則)。休閒源 matchRecords 沿用既有淨化規則(只算有房號的對戰以排 AI/本機、排除中途離開致勝場、可設 since);錦標賽源 tournamentArchives(排除 bye/無勝方);兩者分開統計並排顯示。統計即時算+60s TTL 快取(規則一改即刻生效,免重算批次);比對走批次2 的同一份 deckMatchesRule 不另寫) + v0.88 (admin 牌組原型規則引擎:新 collection deckRules{name,includes[],excludes[],includeIds[],excludeIds[],priority,enabled} + CRUD + 命中預覽端點。規則以【卡名】比對(Wilson 拍板:同名 reprint 極多,用 cardId 每條規則要枚舉所有印刷版本且新卡一出就靜默失準),必要時可用 includeIds/excludeIds 鎖特定印刷版本。cardId→卡名對照從 tournament-pool.json lazy 載入(CJS/ESM 雙寫法,v0.75 教訓)。preview 端點對最近 N 場休閒對戰即時試算命中數,讓 Wilson 存檔前就發現打錯卡名。統計端點在批次3) + v0.87 (admin 玩家總覽:新增 GET /api/admin/player-profile?email= —— 一次回該玩家跨【休閒對戰(matchRecords)／錦標賽(tournamentArchives)／意見回饋(Firestore feedbacks)／儲存牌組數】的完整摘要,供 admin 任一頁點 email 直接開玩家檔案。四路平行查詢無 N+1、TARCHIVE 以 projection 排除 deckEntries 大欄位、per-email 30s 記憶體快取(比照 leaderboard 60s 先例);明細一律由既有端點懶載,不在此端點膨脹) + v0.86 (推播診斷+缺口修補:①GET push/status 回本人訂閱筆數/通道host/登記時間/現行VAPID公鑰前綴 ②POST push/selftest 由伺服器實際推一則給自己並回 per-endpoint statusCode(60s節流)——這兩支才能分清『訂閱沒登記到伺服器』與『有訂閱但推不到』 ③修缺口:admin 手動把賽事切到報到/進行中時,原本不推播、也不設 checkInDeadline/roundStartedAt(致報到階段永不結束、可進場推播與未進場判負全失效)→ 比照排程器自動轉換補齊 ④sendPushToUids 非404/410錯誤補 console.warn,不再全部靜默) + v0.85 (錦標賽推播通知 Web Push:只推②低頻事件[報到開始/本輪可進場],換手不推降載;web-push CJS/ESM 雙寫法+vapid.json 缺檔自動停用;訂閱端點 push/subscribe|unsubscribe|pubkey;失效訂閱 404/410 自動清;可進場用 enterPushedAt 原子搶占去重) + v0.84 (錦標賽:報名暱稱預填——/event 的 me 附上 lastName=最近一次報名暱稱[從已抓 myRegs 取最新,零額外查詢;從沒報過退帳號顯示名 id.name],前端未報名任何賽事時預填,免每次重打) + v0.83 (錦標賽對戰回放-半回合快照[Fable審補強:重賽deleteMany清舊快照/game-over不重存/濾舊格避混排/投降場finalLog+finalState讀房間fallback]+攤牌手牌獎賞+log逐步:snapshot 觸發由回合邊界改 activePlayerIndex 換手邊界=先攻/後攻各存一格+開局(setup→playing)格;key _t{turn}_p{active}唯一(與舊 _t{turn} 不衝突);新增 logLen 存 log 長度→前端逐步切片 finalLog 讓對戰log跟隨回放進度;/replay 依 logLen 排序回 activePlayerIndex+logLen) + v0.81 (錦標賽對戰回放-Phase1後端:①逐回合盤面快照存獨立 collection tournamentReplayTurns(不塞TMATCH避免既有無projection查詢讀放大;TTL 90天自動過期;冪等upsert;/action 回合邊界 fire-and-forget 不await;strip log佔73%,逐回合文字由finalLog供);②公開 GET /replay?matchId= 回 snapshots+finalLog+finalState(攤牌不redact手牌,Wilson決策;gate:賽事已歸檔或該場done才開放,比照match-log)。純新增,不動對戰/判負熱路徑讀取。前端回放檢視器Phase2另做) + v0.80 (錦標賽:每場比賽顯示觀戰人數——觀戰者輪詢 /spectate/state 當心跳,記錄 per-room distinct uid(8s內),/bracket 每場 playing match 即時算 viewers 回傳(不含2位對戰者,他們走/state);前端賽程表 VS👁 旁顯示(N)=N人觀戰中。純顯示,記憶體心跳 map 上限200房+lazy prune) + v0.79 (錦標賽:①/bracket 支援官方+社群賽並行——前端改每個進行中賽事各抓一次(帶eventId,伺服器本就 per-eventId 快取);②/bracket 每場 match 補 roomId(僅 status='playing' 才回,done/pending 回 null 免殘留)供前端把觀戰按鈕併入賽程表 VS(點 VS👁 即觀戰);移除獨立觀戰清單輪詢降載,/spectate/list 端點保留向後相容) + v0.78 (錦標賽:輪空(bye)玩家的大廳也顯示本輪進場倒數+可觀戰提示——/event 回應新增 myBye{round,enterOpenAt};僅在無 myMatch 時以單一 $in 查詢我本輪 bye match(status=done,bye,p1uid=我),讓輪空者知道其他對戰何時開打、可去觀戰。純顯示不影響配對/判負) + v0.77 (錦標賽:新增 client 端診斷回傳端點 /api/tournament/clientdiag——client 只在真異常指紋[隱形手牌/setup看門狗連續觸發/手動同步]才回傳一小包,寫 tournamentClientDiag[TTL 7天自動清];tournIdentity 驗證+per-uid 60s 記憶體節流+body 2KB cap+fail-silent,與對戰路徑完全隔離不影響) + v0.76 (錦標賽:非報名者(已登入)聊天暱稱改用【最近一次錦標賽報名的暱稱=個人資料分頁名稱】,不再顯示 email 帳號名;從沒報過賽事才退回 email 前綴;5分鐘記憶體快取避免每則訊息查 TREGS) + v0.75 (錦標賽:修 v0.72 gzip 從未生效根因——整段 patch 包在 import().then(async) 內=ESM host 無 require,v0.72 gzip 只用 require 載 compression 拋 require-is-not-defined 被吞→gzip 沒開;compression 套件其實已裝。修:改比照 TENG 的 try-require→catch-dynamic-import 雙寫法,ESM host 用 await import。裝後 JSON 壓 6~9× 降頻寬改善進場 lag) + v0.74 (錦標賽：修 setup 開局「一方 mulligan 補抽後加備戰(mpb)、對手還沒放出場」時 currentActorSeat 因 mpb 最優先誤把 mpb 擁有者當唯一該動作者→3分鐘誤判他閒置敗,且對手放置UI被誤 gate 掉→deadlock(信諺vs慶仔實例)。修:mpb 但對手未 setupDone→回 -1(雙方都可動作、閒置判負不單判、mpb 鍵與對手放置 UI 都啟用),對手已 setupDone 才由 mpb 擁有者單獨;前後端 setupActorSeat 逐行同步) + v0.73 (錦標賽：修「官方賽已淘汰出局的玩家卻無法報名新社群賽」——防同時被兩場召喚的衝突判據,由『在其他未結束賽事有任何對戰』收緊為『有【進行中(status!=done)】的對戰』;已出局者(對戰皆done)不算衝突,可正常報名新賽事;仍在比者維持原行為[移出新場、保留舊場],Fable 三輪審過的並行防護不動) + v0.72 (錦標賽降載:回應 gzip 壓縮(防呆 require compression,未裝自動略過;SSE/小回應不壓;瀏覽器自動解壓前端不用改)——盤面/大廳/聊天 JSON 壓 ~6-9×降頻寬;VM 需 npm install compression 才生效) + v0.71 (錦標賽降載:對戰 log 佔完整盤面~73%(長對局累積數百行);/state /action /spectate 回應只送最近 60 行 log(TROOMS 儲存盤面+finalLog 快照仍完整);前端動畫游標改用 timestamp 偵測新事件故截尾透明) + v0.70 (錦標賽：官方賽與社群賽改為可【並行】舉辦——移除 v0.45 全域自動順延+propose 的官方賽避讓(1h/進行中禁辦);為避免同一玩家被兩場同時召喚,改在 seedEventBracket 開賽配對前移除「已在開賽時間較早且未結束的其他賽事報到」的重複玩家(保留較早的、取消較晚的=本場),標 autoRemovedConflict+公告) + v0.69 (錦標賽降載續:/event(大廳最重端點,原每呼叫8~12次mongo含N+1)共用重查詢加 3s TTL 快取+per-user改批次查詢;/bracket 的 standings 重算(O(n²)OWP/OOWP)加 3s TTL 快取(per event,含20上限淘汰)——輪次交替 ~50 人同時回大廳打 /bracket 不再各自重算,只算一次;currentRound/status 變即失效;per-user mine 回應時再貼) + v0.68 (錦標賽降載+社群:①/state 端點加 client 版本比對(v=cv)——相符只回精簡 unchanged(免序列化/傳輸整個 gameState),先以 projection 排除 gameState 取輕量 doc 比版本,不同才第二次查完整盤面→對戰中每 1.2s×N 人輪詢大降 CPU/頻寬/mongo傳輸;②/spectate/state 同加版本比對(相符免深拷貝蓋手牌);③對戰中大廳聊天輪詢由每 1.2s 改每 ~6s(前端);④聊天室放寬:賽事期間只要已登入即可留言(不限報名者,未報名仍顯示暱稱);⑤社群賽避讓官方賽事的禁辦期由開賽前 2h 縮為 1h) + v0.67 (錦標賽：修 setup 階段閒置判負漏洞——閒置判負原要求「雙方都已進場」才判,但 setup 時若一方已進場鋪好場在線等待、另一方掛著卻還沒按「進入對戰」,該掛著方逃過 3 分鐘閒置判負、只受 8 分鐘未進場保護→在線方空等且輪到自己時反被判(丞龍 vs 承瀚 實例)。修:setup 階段只要「該動作方」逾時未動作且【對手已進場】即判該方敗(currentActorSeat 於 setup 一律回未完成 setup 那方,故被判者必為掛著方);對局中維持雙方都進場才判) + v0.66 (錦標賽：大廳聊天室懶載入——/chat 改成 since=0/初始回「最新」一頁(原回最舊80則要多輪才追到最新、費流量又慢)；新增 ?before=ts 上滑載更舊 + hasMore 旗標；前端預設只載最新一頁，滑到頂才續載舊訊息，省流量+載入快) + v0.65 (錦標賽：admin 編輯賽事設定新增「賽制」選項——可在開賽前(draft/registration)把單敗淘汰⇄瑞士制互改+設瑞士輪數/TopCut;已開賽則 disabled 且後端 gate 回 409(賽程已依賽制產生)。/event/update 接收 format/swissRounds/topCut) + v0.64 (錦標賽：/event/status 端點加防護——已開賽/已結束(checkin/bracket_ready/running/finished)的賽事禁止退回 draft/registration[會讓排程器因 registrationCloseAt 已過而重新產生賽程、刪掉進行中對戰並從第1輪重排,毀掉比賽];回 409 提示改用強制結束後重建。Wilson 手滑在進行中賽事按「開放報名」觸發) + v0.63 (錦標賽：勝負公告統一用「獲勝」取代「(自動)晉級」——因有瑞士制(無晉級/淘汰概念),投降/未進場/閒置/時限/管理員裁定的公告把「自動晉級」「勝出並自動晉級」改為「獲勝」,避免玩家誤會;瑞士制分支本就用獲勝) + v0.62 (錦標賽：setup『誰該動作』判定改成與實際 engine gating 一致——放出場階段依 PTCG 規則 mulligan 較少方先放+按準備(較多方需等),雙方都 setupDone 後才進揭示確認/補抽;修正 v0.60 用 mulligan 旗標判序錯誤,並讓前端 isMyTurn/提示共用同邏輯→提示與敗場判定一致) + v0.61 (錦標賽名人堂可看當初賽程：/champions 補回傳 eventId；新增公開 GET /api/tournament/champion-bracket?eventId= 從歸檔 TARCHIVE 取該賽事每輪 matches+勝負(winner 由 winnerUid 對 p1/p2uid 導出)，供前端名人堂點選後翻頁顯示) + v0.60 (錦標賽：修 setup 階段「等對方補抽」倒數到時誤判雙敗——閒置判負用的 currentActorSeat 在 setup 只看 setupDone，雙方都 false 就回 -1 雙敗，完全忽略 mulligan 子階段；實況是只有一方欠補抽/確認揭示、對手只是在等，卻被一起判雙敗。修：setup 先判 mulligan 待辦(pendingMulliganDraw/mulliganRevealConfirmed/mulliganPostBenchOpen)，只有欠 mulligan 的一方算「該動作」→ 單判該方敗、等待方獲勝；mulligan 都完成才退回看 setupDone) + v0.59 (錦標賽名人堂可從歸檔還原：新增 /admin/champions/restore-from-archive[從 TARCHIVE 重建 TCHAMPS,只補缺漏不覆蓋既有,救回被誤刪的冠軍];歸檔 recordTournamentArchive 補存 communityEvent 旗標供還原;admin.html 名人堂管理加「♻️從歸檔還原」鈕) + v0.58 (錦標賽：定期清掃「已結束賽事底下、沒打完(非done)的對戰」殘留——賽事 finished 後不清 TMATCH，致這種 pending 對戰累積、被監控誤算成「等開打」死資料(排程器本就以 listOpenEvents 排除 finished，故這些殘留零功能影響、不會幽靈開打)；scheduler 每~5分刪除 finished 賽事的非done對戰，一次涵蓋正常完賽/force-finish/取消所有結束路徑+自動清掉歷史殘留) + v0.57 (錦標賽：大廳聊天效能——①為 tournamentChat 建 {room,ts} 索引,讓 /chat 的 ts>since+sort 走索引範圍掃描,不再每次全表掃+記憶體排序[訊息越多越慢→高流量輪詢拖慢];②scheduler 每~5 分鐘定期修剪大廳聊天,只保留最近 800 則,避免 collection 無限長大) + v0.56 (錦標賽：修『打到一半被判未進場』——進場標記 entered 原是 read-modify-write 整包寫回,兩人同時進場時後者用讀到的舊值覆蓋掉前者的旗標→某方進場記錄遺失→未進場 tick 誤判已開打的對局[實例 Eg vs Gali]。修(A根因)進場端改原子 positional $set 只更新自己座位+建 match 時初始化 entered:[false,false];修(B保險)未進場判負前若房間 gameState 已 playing/game-over[雙方都完成 setup 確實到場]即不判未進場) + v0.55 (錦標賽：社群賽發起公告措辭微調[「就自動開賽（人越多越熱鬧）」→「就能開賽」] + 新增 /api/tournament/cancel-proposal[發起者本人，報名階段且報名人數未達門檻時可手動取消社群賽；原子搶占 status=registration→finished 防與 scheduler 開賽競態；不收 30 分冷卻、釋放全站 1 場名額] + /event 每場補 isProposer 旗標供前端顯示取消鈕) + v0.54 (錦標賽：社群賽發起公告文字修正——募集窗口會跑滿,期間都可報名,時間到達門檻才開賽[非一達標即開],避免『集滿即開賽』誤導) + v0.53 (錦標賽：玩家發起社群賽[createdByPlayer]——/propose 限email帳號/全站同時僅1場/發起者30分冷卻/官方賽事開賽前2h內或未結束時禁止/選format+募集窗口15-30-60分/自動報名發起者;募集截止響應<門檻 or 報到<門檻自動取消;門檻單淘汰4瑞士8;名人堂冠軍帶 communityEvent 旗標) + v0.52 (錦標賽：修瑞士制排名把『剛配好還沒打的下一輪 pending 對戰』誤當雙敗計分[GG 1-1/aa 0-2 應為 1-0/0-1]——buildSwissPlayersFromMatches 改只計已結束;伺服器把 status 一併傳入) + v0.51 (錦標賽：瑞士制報到結束(確定簽到人數)時,在聊天室系統廣播——本場選手數、預計瑞士輪數、取前幾名進 Top Cut) + v0.50 (錦標賽：瑞士制階段的未進場/閒置判負文字改成不用「淘汰/晉級」字眼[輸贏都繼續比賽,雙未進場以雙敗處理];cut 階段下一輪廣播用 Top Cut 字樣) + v0.49 (錦標賽：/event events[] 補 format/swissRounds/topCut,讓大廳賽事卡正確顯示『瑞士制』而非一律單敗) + v0.48 (錦標賽：/bracket 回傳瑞士制即時排名表 standings[名次/戰績/積分/OWP] + event.format/phase/swissRounds/topCut + 每場 phase,供前端顯示瑞士排名與輪次標籤) + v0.47 (錦標賽：新增瑞士制+單淘汰Top Cut賽制[format='swiss-then-cut']——建賽事可選瑞士制,輪數/切牌依人數自動且admin可覆寫,每輪依戰績配對避重賽、勝3負0不平手、破同分OWP/OOWP,打完固定輪數依排名取前K名進單敗淘汰;純函式來自bundle TENG.*,單敗淘汰行為完全不變) + v0.46 (錦標賽：報到截止 seed 改原子搶占 checkin→bracket_ready，修『報到回200但 seedEventBracket 已讀完 regs→沒被排進賽程』的 TOCTOU 競態 + 防重疊 tick 重複 seed 洗掉賽程) + v0.45 (錦標賽：較晚賽事自動順延——若有開賽時間較早且尚未結束的其他賽事仍在進行，接近開賽前 10 分鐘內自動把本場開賽順延 10 分鐘並在聊天室公告，直到前場結束，避免同一玩家被兩場同時要求進場) + v0.44 (錦標賽：對局時限改官方「打完剩餘回合」制[時間到先打完當前回合，後攻方再結束他的下一個回合才比獎賞] + 平手自動判雙敗[雙方淘汰、下一輪對手輪空，不需管理員]) + v0.43 (錦標賽：/spectate/list 排除自己參賽的場,防參賽者誤觀戰自己對局看不到手牌) + v0.42 (錦標賽：/admin/match-log 取某場逐回合log供賽事統計下鑽) + v0.41 (錦標賽：/event events[] 補 myName+checkInDeadline 供前端每場卡片) + v0.40 (錦標賽：可同時公布多場賽事(時間不重疊)，玩家各自報名；scheduler 迴圈所有開放賽事；端點吃 eventId) + v0.36 (錦標賽：/event+/state 回 serverNow 給前端對時(倒數同步) + /chat 回 clearedAt(admin清空即時生效))
// v0.35 (錦標賽：報名 coinPref 先後攻偏好 + admin /match/restart 重賽 + 完整賽事歸檔 tournamentArchives 永久保存)
// v0.34 (錦標賽：報名名單回 deckText 可複製匯入 + 未進場判負勝方房間設 game-over 顯示勝利畫面)
// v0.33 (錦標賽名人堂：歷屆冠軍 TCHAMPS + /champions 公開列表 + admin 編輯/刪除)
// v0.32 (錦標賽：/state 回 lastActionAt 給等待方倒數 + admin 強制裁定任意場 /admin/pending-matches + /admin/event/force-finish 安全閥)
// v0.31 (錦標賽：投降即時判負 /match/forfeit + 閒置逾3分鐘自動判負 currentActorSeat)
// v0.30 (admin v1.25 — 1.4 勝因分佈：離開類依 finalTurn<=1 細分「第一回合離開(開房掛機)」vs「中途離開(認輸)」；「取得所有獎勵牌」正名「取得所有獎賞卡」) (v0.29 — admin v1.23 — 對戰歷史全站搜尋：match-records 加 q(房號/玩家名/email 模糊 regex) + cardIds(牌組含此卡) 全站篩選) (v0.28 — admin v1.15 — 意見回饋 email 改「當前頁批次 uid 查詢」端點 /users/lookup，免載全量 users) (v0.27 — admin v1.12 — 2.3 卡牌勝率排除「玩家中途離開」獲勝場：臨時離開/斷線不代表真實卡牌勝率) (v0.26 — winrate/archetype 加 ?since 時間範圍篩選 24h/7d/不限) (v0.25 — 2.3 卡牌→代表牌組聚合端點 archetype)
// Inserted before app.listen() by oracle_admin_install.sh (or _update.sh)
//
// Changes:
//   v0.2 - Auth: admin token → Firebase ID token + email whitelist (ADMIN_EMAILS env)
//   v0.2 - Room list includes gameState summary (turn, winner, winReason, phase, prizeRemain)
//   v0.2 - Added /api/admin/whoami for client login verification
//   v0.3 - Sortable user columns, status badges, winner highlight, message count
//   v0.4 - Overview 三大類別、意見回覆/刪除 API、card name translation
//   v0.5 - 加 ZOMBIE ROOM CLEANUP 區塊（檔尾），每 5 分鐘掃 MongoDB 清殭屍房
//   v0.6 - rooms API enrich seat 加 email/isAnonymous/provider（admin v0.78）—
//          bypass listUsers cache 可能遺漏，用 adminAuth.getUsers() 即時 lookup +
//          5 分鐘 TTL 避免 N+1。
//   v0.7 - enrichSeats 認 'anon_*' prefix 為 session anon id（client 自產，非 Firebase
//          Auth uid），不查 Firebase。修 v0.6 全部誤標「已刪除」的 bug。
//   v0.71 - 修 enrichSeats session-anon 分支強制覆蓋 email/displayName=null，會把
//          v4.961 client 寫的 seat.email 蓋掉。改為由 `...s` spread 保留 client 寫入值。
//   v0.8  - zombie cleanup 加 ended 房 90 天 retention（之前永久保留，避免 db 無限成長）。
//   v0.9  - matchRecords Phase 1（client game-over fire POST /api/match-result 永久存 MongoDB
//          matchRecords collection，admin 用 GET /api/admin/match-records 讀）。
//          IMPORTANT: 必須跟 requireFirebaseAdmin 同閉包，故 inline 在主 .then() 內。
//   v0.10 - matchRecords schema: cardIds → cardCounts (張數 Object) for 牌組 modal 顯示「× N」。
//          validateRecord 兩種都接受 (backward compat 給 v5.005 舊客戶端 + 已存的 2 筆測試資料)。
//   v0.11 - matchRecords: 加 DELETE /api/admin/match-records/:matchId (測試資料清理用)；
//          ?mode=online/local filter 改用 roomCode 有無判斷（玩家語意：有房號=線上、無=本機）。
//   v0.12 - Phase 2a Tier 1 統計：加 GET /api/admin/stats/overview (1.1-1.4) +
//          GET /api/admin/stats/cards (1.5-1.8) + cardTags collection CRUD（支援型寶可夢標記）。
//   v0.13 - Phase 2b Tier 2 統計：加 5 個 endpoints
//          GET /api/admin/stats/players (2.1 玩家排行榜)
//          GET /api/admin/stats/players/:email (2.2 個人戰績頁)
//          GET /api/admin/stats/cards/winrate (2.3 卡牌勝率)
//          GET /api/admin/stats/heatmap (2.4 時段熱力圖 — Asia/Taipei tz)
//          GET /api/admin/stats/trends (2.5 對戰量趨勢 — day/week/month)

// >>> v181-unhandled-rejection-guard
// ⭐server v1.81（2026-11-14 擴容審查 P1-2）：VM 上的 server.js 與本補丁都沒有攔截「沒有人接住的 Promise 錯誤」。
//   Node 15 起它預設會讓整個進程結束 ⇒ pm2 重啟 ⇒ 全站斷線數秒、記憶體裡的回放緩衝／座位心跳／快取全部清空。
//   這裡只記一行 log、不讓進程結束（平常完全不會執行，零負擔）。每分鐘最多印 20 行，避免灌爆 pm2 log（v5.636 教訓）。
//   ⚠ 只攔 unhandledRejection；uncaughtException 不攔（同步例外後進程狀態不可信，交給 pm2 重啟比較安全）。
if (typeof process !== 'undefined' && process && typeof process.on === 'function' && !globalThis.__ptcgUnhandledRejectionGuard) {
  globalThis.__ptcgUnhandledRejectionGuard = true;
  let _urWin = 0, _urN = 0, _urDropped = 0;
  process.on('unhandledRejection', (reason) => {
    const _now = Date.now();
    if (_now - _urWin > 60000) {
      if (_urDropped > 0) console.error('[unhandledRejection] 上一分鐘另有 ' + _urDropped + ' 筆未印出');
      _urWin = _now; _urN = 0; _urDropped = 0;
    }
    if (_urN >= 20) { _urDropped++; return; }
    _urN++;
    try { console.error('[unhandledRejection]', (reason && (reason.stack || reason.message)) || String(reason)); } catch (_e) { /* 印 log 失敗也不能拋 */ }
  });
}
// <<< v181-unhandled-rejection-guard
import('firebase-admin').then(async ({ default: admin }) => {
  const fs = await import('fs');
  if (!admin.apps.length) {
    const keyPath = '/opt/ptcg/api/firebase-admin-key.json';
    if (fs.existsSync(keyPath)) {
      const key = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
      admin.initializeApp({ credential: admin.credential.cert(key) });
      console.log('[admin] firebase-admin initialized for project:', key.project_id);
    } else {
      console.warn('[admin] firebase-admin-key.json not found; firebase admin endpoints disabled');
    }
  }
  const fbInitialized = admin.apps.length > 0;
  const adminAuth = fbInitialized ? admin.auth() : null;
  const adminDb = fbInitialized ? admin.firestore() : null;

  // Parse ADMIN_EMAILS whitelist
  const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
    .split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  if (ADMIN_EMAILS.length === 0) {
    console.warn('[admin] ADMIN_EMAILS env var not set — no one can access admin (set in .env)');
  } else {
    console.log('[admin] Whitelist:', ADMIN_EMAILS.join(', '));
  }

  // Firebase ID token auth middleware
  async function requireFirebaseAdmin(req, res, next) {
    if (!fbInitialized || !adminAuth) {
      return res.status(503).json({ error: 'firebase admin not initialized' });
    }
    const authHeader = req.headers.authorization || '';
    const m = authHeader.match(/^Bearer\s+(.+)$/);
    if (!m) {
      return res.status(401).json({ error: 'missing Authorization Bearer token' });
    }
    try {
      const decoded = await adminAuth.verifyIdToken(m[1]);
      const email = (decoded.email || '').toLowerCase();
      if (!email || !ADMIN_EMAILS.includes(email)) {
        return res.status(403).json({ error: 'not in admin whitelist: ' + (decoded.email || 'no email') });
      }
      req.adminUser = { uid: decoded.uid, email: decoded.email };
      next();
    } catch (err) {
      return res.status(401).json({ error: 'invalid token: ' + err.message });
    }
  }
  function requireFb(req, res, next) {
    if (!fbInitialized) return res.status(503).json({ error: 'firebase admin disabled (key missing)' });
    next();
  }
  function tsToMillis(v) {
    if (!v) return v;
    if (typeof v === 'number') return v;
    if (v.toMillis) return v.toMillis();
    if (v._seconds) return v._seconds * 1000;
    return v;
  }

  // ── v0.6 (admin v0.78): seat enrich — 對每個 seat.uid 用 adminAuth.getUsers() ────
  //   batch lookup，回傳 email / isAnonymous / provider，bypass listUsers cache 的可能
  //   遺漏。5 分鐘 TTL 避免重複查（rooms API 每次叫都跑 enrich 會慢）。
  const userInfoCache = new Map();  // uid -> { info, ts }
  const USER_INFO_TTL = 5 * 60 * 1000;  // 5 min

  async function lookupUserInfoBatch(uids) {
    const out = new Map();
    if (!adminAuth) return out;
    const now = Date.now();
    const toFetch = [];
    for (const uid of uids) {
      const c = userInfoCache.get(uid);
      if (c && now - c.ts < USER_INFO_TTL) {
        out.set(uid, c.info);
      } else {
        toFetch.push(uid);
      }
    }
    // 批次 lookup，每批 100（getUsers API 上限）
    for (let i = 0; i < toFetch.length; i += 100) {
      const batch = toFetch.slice(i, i + 100).map(uid => ({ uid }));
      try {
        const result = await adminAuth.getUsers(batch);
        for (const u of result.users) {
          const info = {
            email: u.email || null,
            displayName: u.displayName || null,
            isAnonymous: !u.providerData || u.providerData.length === 0,
            provider: (u.providerData && u.providerData[0] && u.providerData[0].providerId) || 'anonymous',
            disabled: !!u.disabled,
          };
          userInfoCache.set(u.uid, { info, ts: now });
          out.set(u.uid, info);
        }
        // notFound：uid 在 Firebase Auth 已被刪除（殘留在房間 seats 內）
        for (const nf of (result.notFound || [])) {
          if (nf.uid) {
            const info = { email: null, displayName: null, isAnonymous: false, provider: 'not-found', disabled: false };
            userInfoCache.set(nf.uid, { info, ts: now });
            out.set(nf.uid, info);
          }
        }
      } catch (e) {
        console.warn('[admin] getUsers batch failed:', e.message);
      }
    }
    return out;
  }

  // v0.7：判斷 uid 是否為 client 自產 session anon id（前綴 `anon_`）。
  //   這些 id 由 main-site client 給未登入訪客用，跟 Firebase Auth uid 是不同 namespace —
  //   丟給 adminAuth.getUsers() 一定 notFound（會被誤標「已刪除」）。
  //   先 filter 掉，不浪費 6 個 batch call。
  function isSessionAnonUid(uid) {
    return typeof uid === 'string' && uid.startsWith('anon_');
  }

  // 給 rooms 陣列的 seats 加 email / isAnonymous / provider 欄位
  async function enrichSeats(rooms) {
    if (!adminAuth || !Array.isArray(rooms) || rooms.length === 0) return rooms;
    // v0.7：分流 — session anon (anon_*) 不查 Firebase，其他才丟 batch lookup
    const firebaseUidSet = new Set();
    for (const r of rooms) {
      for (const s of (r.seats || [])) {
        if (s && s.uid && !isSessionAnonUid(s.uid)) firebaseUidSet.add(s.uid);
      }
    }
    const uidMap = firebaseUidSet.size > 0
      ? await lookupUserInfoBatch([...firebaseUidSet])
      : new Map();
    for (const r of rooms) {
      r.seats = (r.seats || []).map(s => {
        if (!s || !s.uid) return s;
        // v0.7：session anon 直接給 session-anon provider，不算「已刪除」
        // v0.71 修：原本強制 email=null/displayName=null 會把 v4.961 client 寫的
        //   seat.email 覆蓋掉。改為「不主動覆蓋」— 由 `...s` spread 保留 client 寫的值，
        //   只 enrich isAnonymous/provider/disabled 三個 server 推斷的欄位。
        if (isSessionAnonUid(s.uid)) {
          return {
            ...s,
            isAnonymous: true,
            provider: 'session-anon',
            disabled: false,
          };
        }
        const u = uidMap.get(s.uid);
        if (u) {
          // v0.71：firebase auth 拿到的 email 優先；若 lookup 沒 email 但 client 寫了 seat.email，
          //   保留 client 寫的（fallback）。display name 同理。
          return {
            ...s,
            email: u.email ?? s.email ?? null,
            displayName: u.displayName ?? s.displayName ?? null,
            isAnonymous: u.isAnonymous,
            provider: u.provider,
            disabled: u.disabled,
          };
        }
        return s;
      });
    }
    return rooms;
  }

  // gameState 摘要：抽 turn / winner / winReason / phase / prizeRemain
  function summarizeRoom(r) {
    const gs = r.gameState || null;
    if (gs) {
      r.gameStateSummary = {
        turn: gs.turn ?? null,
        winner: gs.winner ?? null,
        winReason: gs.winReason ?? null,
        phase: gs.phase ?? null,
        prizeRemain: (gs.players || []).map(p => Array.isArray(p?.prize) ? p.prize.length : null),
        logCount: Array.isArray(gs.log) ? gs.log.length : 0,
      };
    } else {
      r.gameStateSummary = null;
    }
    delete r.gameState;
    return r;
  }

  // ── whoami ────────────────────────────────────────────────────────
  app.get('/api/admin/whoami', requireFirebaseAdmin, (req, res) => {
    res.json({ ok: true, user: req.adminUser });
  });

  // ── v1.19 (v6.219) users 統計快取（/api/admin/stats 提速）→ v1.32 (v6.275) 收斂單一掃描來源 ──
  // v1.19 前情：nginx 計時 log（2026-08-22）全站最慢前三筆全是 /api/admin/stats（14.7~15.9 秒、
  //   全在 node 內）。真因：users 統計用 adminAuth.listUsers(1000) 逐頁「循序」掃全部使用者
  //   （~N 頁 × ~300ms）。v1.19 已實測：這 15 秒幾乎全是 await 的網路 I/O，事件迴圈不被佔住
  //   （同步聚合段 50k 筆沙盒僅 ~51ms ≈ VM ~5ms）⇒ 不卡玩家；但 admin 要白等、Auth 要挨 N 發。
  // ⚠⚠ v1.32 (v6.275)：站長 dump 的 nginx log（2026-08-30）顯示 /api/admin/firebase/users-all
  //   一發 15.7 秒、回應 1.24MB —— v0.95 的它與 v1.19 的這裡**各自**維護一份互不相通的
  //   listUsers 全量掃描：users-all 在 TTL 過期後的第一發要**同步等**整輪掃描（沒有 v1.19 的
  //   「過期先回舊值」），且 admin 開頁（總覽＋玩家帳號）要對 Firebase Auth 掃**兩輪**。
  //   本版把「掃描」收斂成單一來源 getRawUsersCached()：
  //   ① 5 分鐘 TTL ＋ single-flight ＋ 過期先回舊值、背景刷新（v1.19 的手法，兩支共用）；
  //   ② /api/admin/stats 與 /api/admin/firebase/users-all 共用同一份 raw ⇒ Auth 掃描輪數減半；
  //   ③ 補上 users-all 原本沒有的 50,000 安全上限（與 v1.19 同值）；被截斷時回 capped:true，
  //      admin 畫面標明（絕不靜默截斷，v6.240／v6.272 慣例）；
  //   ④ ?refresh=1 仍**同步等**最新資料（站長刪帳號後按 Refresh 要立刻看到）。
  //   ⚠ listUsers 是 Firebase **Auth** 不是 Firestore：不消耗 Firestore 讀取額度（v6.272 的
  //     枚舉漏掉它，正是因為當時只掃 Firestore 讀取字面）；它的問題是「慢」與「循序請求數」。
  //   ⚠ 統計聚合（aggregateUsersStats）與列表映射（users-all 的欄位）程式碼逐字保留，口徑不變。
  const USERS_STATS_TTL_MS = 5 * 60 * 1000;   // raw 掃描的 TTL（沿用 v1.19／v0.95 的 5 分鐘）
  const RAW_USERS_MAX = 50000;                // 原始帳號名單保留上限；完整統計不受此值截斷
  const _rawUsersCache = { at: 0, users: null, capped: false, inFlight: null };

  /** 完整掃描僅保留名單上限內的原始資料，其餘只加入 UID 統計。 */
  async function scanAllAuthUsers() {
    const users = [];
    const stats = createUsersStatsAccumulator();
    const seenTokens = new Set();
    let pageToken = undefined, scanned = 0;
    do {
      const result = await adminAuth.listUsers(1000, pageToken);
      // 名單維持原本以整頁為單位的保護；統計一律繼續到最後一頁。
      if (users.length < RAW_USERS_MAX) users.push(...result.users);
      for (const u of result.users) stats.add(u);
      scanned += result.users.length;
      pageToken = result.pageToken;
      if (pageToken && seenTokens.has(pageToken)) throw new Error('帳號分頁游標重複，未更新統計');
      if (pageToken) seenTokens.add(pageToken);
      await new Promise(resolve => setImmediate(resolve));
    } while (pageToken);
    const at = Date.now();
    return { users, capped: scanned > users.length, at, stats: stats.finish(at) };
  }

  /**
   * raw 使用者清單（單一來源）：TTL 內直接回；過期先回舊值、背景刷新；
   * force=true（?refresh=1）一律等「正在進行／新發起」的掃描完成才回。
   * 冷啟動（進程重啟後第一發）沒有舊值可回，只能等第一輪掃完（與 v1.19 相同）。
   */
  async function getRawUsersCached(force) {
    const now = Date.now();
    if (!force && _rawUsersCache.users && now - _rawUsersCache.at < USERS_STATS_TTL_MS) {
      return _rawUsersCache;                            // 新鮮：直接回
    }
    if (!_rawUsersCache.inFlight) {                     // single-flight：同時多發只掃一輪
      _rawUsersCache.inFlight = scanAllAuthUsers()
        .then((r) => { _rawUsersCache.users = r.users; _rawUsersCache.capped = r.capped; _rawUsersCache.at = r.at; _rawUsersCache.stats = r.stats; return r; })
        .finally(() => { _rawUsersCache.inFlight = null; });
    }
    if (!force && _rawUsersCache.users) {
      // 過期但有舊值：先回舊值，讓刷新在背景跑完（失敗只記 log，下一發再試）
      _rawUsersCache.inFlight.catch((e) => console.warn('[admin] users 掃描背景刷新失敗:', e && e.message));
      return _rawUsersCache;
    }
    await _rawUsersCache.inFlight;                      // 冷啟動或 force：等掃描完成
    return _rawUsersCache;
  }

  /** users 統計聚合 —— 算法與 v0.4→v1.19 的原始碼一字不差（口徑不變），完整掃描與小型正對照共用同一個累計器。 */
  function createUsersStatsAccumulator() {
    const h24 = Date.now() - 86400000;
    const uniqUids = new Set(), memberUids = new Set(), active24hUids = new Map();
    return {
      add(u) {
        uniqUids.add(u.uid);
        if (u.email) memberUids.add(u.uid);
        const ts = u.metadata.lastSignInTime ? new Date(u.metadata.lastSignInTime).getTime() : 0;
        if (ts > h24) active24hUids.set(u.uid, Math.max(active24hUids.get(u.uid) || 0, ts));
      },
      finish(at) {
        // 完成時才判斷24h邊界，長掃描也與資料時間一致。
        let active24h = 0;
        for (const ts of active24hUids.values()) if (ts > at - 86400000) active24h++;
        return { enabled: true, total: uniqUids.size, members: memberUids.size,
          anonymous: uniqUids.size - memberUids.size, active24h,
          at, complete: true };
      },
    };
  }
  function aggregateUsersStats(allUsers, at) {
    const stats = createUsersStatsAccumulator();
    for (const u of allUsers) stats.add(u);
    return stats.finish(at);
  }

  // 累計結果在完整掃描成功後一次發布，同一輪請求共用同一份物件。
  async function getUsersStatsCached() {
    const raw = await getRawUsersCached(false);
    return raw.stats;
  }

  // ── v1.31 (v6.272) feedbacks 快取（Firestore 讀取減量）──────────────
  // 為什麼：「未回覆數」需要 client-side filter（Firestore 不支援
  //   「reply == null OR reply 這個欄位不存在」的 OR），所以 /api/admin/stats 原本
  //   **每開一次總覽就把 feedbacks 整包撈回來**；/api/admin/firebase/feedback 也是全撈。
  //   ⚠⚠ Firestore 是「讀幾份文件算幾次」，Admin SDK **不豁免**
  //   （它繞過的是安全規則，不是計費）—— 見 https://cloud.google.com/firestore/pricing
  //   「Free tier … Document reads 50,000 per day」。
  // 修法：完全比照 v1.19 的 getUsersStatsCached —— 結果快取 ＋ single-flight ＋
  //   「過期先回舊值、背景刷新」。**查詢與欄位映射一字未動**，只是「什麼時候讀」改變。
  //   ⚠ admin 自己按回覆／刪除後必須立刻看到 ⇒ 那兩支端點會呼叫 invalidateFeedbacksCache()。
  //   ⚠ 另加一道 2000 筆安全上限（原註解說「通常 < 200 筆」，但無上限就是無上限），
  //     回應帶 truncated 讓畫面標示，**絕不靜默截斷**（v6.218／v6.240 教訓）。
  const FEEDBACKS_TTL_MS = 30 * 60 * 1000;  // v1.35 (v6.281)：5 分鐘 → 30 分鐘，與 USERS_STATS_TTL_MS 脫鉤（詳見檔頭）
  const FEEDBACKS_CAP = 2000;
  const _feedbacksCache = { at: 0, data: null, inFlight: null };

  async function computeFeedbacksAll() {
    // ↓ 排序與欄位映射與 v0.4 的原始碼一字不差，只多了 .limit(FEEDBACKS_CAP)
    const snap = await adminDb.collection('feedbacks')
      .orderBy('createdAt', 'desc').limit(FEEDBACKS_CAP).get();
    const items = snap.docs.map(d => {
      const data = d.data();
      return {
        id: d.id, ...data,
        createdAt: tsToMillis(data.createdAt),
        updatedAt: tsToMillis(data.updatedAt),
        repliedAt: tsToMillis(data.repliedAt),
      };
    });
    return { items, truncated: items.length >= FEEDBACKS_CAP, at: Date.now() };
  }

  async function getFeedbacksCached() {
    const now = Date.now();
    if (_feedbacksCache.data && now - _feedbacksCache.at < FEEDBACKS_TTL_MS) {
      return _feedbacksCache.data;                     // 新鮮：直接回（0 次 Firestore 讀取）
    }
    if (!_feedbacksCache.inFlight) {                   // single-flight：同時多發只撈一輪
      _feedbacksCache.inFlight = computeFeedbacksAll()
        .then((data) => { _feedbacksCache.data = data; _feedbacksCache.at = data.at; return data; })
        .finally(() => { _feedbacksCache.inFlight = null; });
    }
    if (_feedbacksCache.data) {
      // 過期但有舊值：先回舊值，讓刷新在背景跑完（失敗只記 log，下一發再試）
      _feedbacksCache.inFlight.catch((e) => console.warn('[admin] feedbacks 背景刷新失敗:', e && e.message));
      return _feedbacksCache.data;
    }
    return _feedbacksCache.inFlight;                   // 冷啟動：等第一次撈
  }

  /** admin 自己改動 feedbacks 之後叫它，讓下一發一定重新讀（不然站長會看到自己的回覆消失）。 */
  function invalidateFeedbacksCache() { _feedbacksCache.at = 0; _feedbacksCache.data = null; }

  // ── Combined stats v0.4 (含三大類別) ───────────────────────────────
  app.get('/api/admin/stats', requireFirebaseAdmin, async (req, res) => {
    try {
      const h24 = Date.now() - 86400000;

      // ── Oracle (mongo) ──
      const [oLobby, oPlaying, oEnded, oNew24h, msgCount] = await Promise.all([
        db.collection('rooms').countDocuments({ status: 'lobby' }),
        db.collection('rooms').countDocuments({ status: 'playing' }),
        db.collection('rooms').countDocuments({ status: 'ended' }),
        db.collection('rooms').countDocuments({ createdAt: { $gt: h24 } }),
        db.collection('messages').countDocuments({}),
      ]);
      const oTotal = oLobby + oPlaying + oEnded;

      // ── Firebase ──
      let firebase = { enabled: false };
      let users = { enabled: false };
      let feedback = { enabled: false };
      if (fbInitialized) {
        // rooms 統計
        try {
          const [lobbySnap, playingSnap, endedSnap] = await Promise.all([
            adminDb.collection('rooms').where('status', '==', 'lobby').count().get(),
            adminDb.collection('rooms').where('status', '==', 'playing').count().get(),
            adminDb.collection('rooms').where('status', '==', 'ended').count().get(),
          ]);
          // 24h 新增（用 updatedAt 替代 createdAt 因為 firestore Timestamp 比較需要特殊處理）
          const since = admin.firestore.Timestamp.fromMillis(h24);
          const new24hSnap = await adminDb.collection('rooms').where('updatedAt', '>', since).count().get();
          firebase = {
            enabled: true,
            lobby: lobbySnap.data().count,
            playing: playingSnap.data().count,
            ended: endedSnap.data().count,
            new24h: new24hSnap.data().count,
            total: lobbySnap.data().count + playingSnap.data().count + endedSnap.data().count,
          };
        } catch (e) { firebase = { enabled: true, error: e.message }; }

        // users 統計 → v1.19 改走快取（見上方 getUsersStatsCached；聚合算法一字未動）
        try {
          users = await getUsersStatsCached();
        } catch (e) { users = { enabled: true, error: e.message }; }

        // feedback 統計
        try {
          const since = admin.firestore.Timestamp.fromMillis(h24);
          const [totalSnap, new24hSnap] = await Promise.all([
            adminDb.collection('feedbacks').count().get(),
            adminDb.collection('feedbacks').where('createdAt', '>', since).count().get(),
          ]);
          // 未回覆數：需要 client-side filter，因為 firestore 不支援 OR (reply == null OR reply does not exist)
          // 改抓全部 doc 內存計算（feedback 通常 < 200 筆，可接受）
          // ⚠⚠ v1.31 (v6.272)：這一行原本是 `adminDb.collection('feedbacks').get()`
          //   —— **每開一次總覽分頁就把整個 collection 讀一次**，是 Firebase 讀取額度的
          //   實際消耗者之一。改走 getFeedbacksCached()（TTL 5 分鐘），filter 條件逐字不變。
          //   total / new24h 仍走 count() aggregation（各 1 次讀取、永遠精確、算法一字未動），
          //   只有「未回覆數」是快取值 ⇒ 回應多帶 unrepliedAt 讓畫面標示資料時間。
          const _fbAll = await getFeedbacksCached();
          const unreplied = _fbAll.items.filter(d => !d.reply).length;
          feedback = {
            enabled: true,
            total: totalSnap.data().count,
            new24h: new24hSnap.data().count,
            unreplied,
            unrepliedAt: _fbAll.at,
            unrepliedTruncated: _fbAll.truncated,
          };
        } catch (e) { feedback = { enabled: true, error: e.message }; }
      }

      res.json({
        oracle: { total: oTotal, lobby: oLobby, playing: oPlaying, ended: oEnded, new24h: oNew24h, messages: msgCount },
        firebase, users, feedback,
      });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // ── v0.21: Firestore 寫入 audit ────────────────────────────────
  // 列各 top-level collection 的 total + 過去 1h / 24h 內新增/更新 doc 數
  // 用 aggregate count() query，每個 query 只算 1 read，總成本約 5×N reads
  // 目的：定位寫入暴量元兇（v5.072 後 users 不應該再寫，但寫入仍高 → 找其他 collection）
  //
  // v0.22：timestamp query 加 ISO string fallback — decks 等 client 寫的 collection
  //   schema 用 new Date().toISOString() 而非 serverTimestamp → 直接 Timestamp 比對 fail
  //   ISO string lex sort 跟時間順序一致，string '>' compare 完全 work
  app.get('/api/admin/firestore-write-audit', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const now = Date.now();
      const h1Ts = admin.firestore.Timestamp.fromMillis(now - 3600000);
      const h24Ts = admin.firestore.Timestamp.fromMillis(now - 86400000);
      const h1Iso = new Date(now - 3600000).toISOString();
      const h24Iso = new Date(now - 86400000).toISOString();

      async function tryCount(query) {
        try {
          const s = await query.count().get();
          return s.data().count;
        } catch (e) {
          return { error: e.message };
        }
      }

      // v0.22：嘗試兩種 timestamp 比對 — Timestamp 失敗 fallback 試 ISO string
      async function tryCountWithFallback(collRef, field, tsValue, isoValue) {
        const r1 = await tryCount(collRef.where(field, '>', tsValue));
        if (typeof r1 === 'number') return r1;
        // Timestamp 比對失敗 → 嘗試 ISO string 比對
        const r2 = await tryCount(collRef.where(field, '>', isoValue));
        if (typeof r2 === 'number') return r2;
        // 兩種都失敗（field 不存在 / 其他錯誤）
        return r1;
      }

      async function auditCollection(collRef, name) {
        const row = { collection: name };
        row.total = await tryCount(collRef);
        row.createdAt_1h = await tryCountWithFallback(collRef, 'createdAt', h1Ts, h1Iso);
        row.createdAt_24h = await tryCountWithFallback(collRef, 'createdAt', h24Ts, h24Iso);
        row.updatedAt_1h = await tryCountWithFallback(collRef, 'updatedAt', h1Ts, h1Iso);
        row.updatedAt_24h = await tryCountWithFallback(collRef, 'updatedAt', h24Ts, h24Iso);
        return row;
      }

      // 列出全部 top-level collections
      const colls = await adminDb.listCollections();
      const results = [];
      for (const coll of colls) {
        results.push(await auditCollection(coll, coll.id));
      }

      // 也查已知的 subcollection groups
      const knownGroups = ['decks', 'messages', 'chats'];
      for (const grp of knownGroups) {
        try {
          const grpRef = adminDb.collectionGroup(grp);
          const row = await auditCollection(grpRef, `(group) ${grp}`);
          results.push(row);
        } catch (e) {
          results.push({ collection: `(group) ${grp}`, error: e.message });
        }
      }

      // 排序：1h 寫入數最多的在前（讓元兇浮上）
      results.sort((a, b) => {
        const aH = (typeof a.createdAt_1h === 'number' ? a.createdAt_1h : 0)
                 + (typeof a.updatedAt_1h === 'number' ? a.updatedAt_1h : 0);
        const bH = (typeof b.createdAt_1h === 'number' ? b.createdAt_1h : 0)
                 + (typeof b.updatedAt_1h === 'number' ? b.updatedAt_1h : 0);
        return bH - aH;
      });

      res.json({ at: now, h1_window_ms: 3600000, h24_window_ms: 86400000, results });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });


  // ── Feedback reply / delete ─────────────────────────────────────
  app.put('/api/admin/firebase/feedbacks/:id/reply', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const { reply } = req.body || {};
      if (typeof reply !== 'string' || !reply.trim()) {
        return res.status(400).json({ error: 'reply required' });
      }
      await adminDb.collection('feedbacks').doc(req.params.id).update({
        reply: reply.trim(),
        repliedAt: admin.firestore.FieldValue.serverTimestamp(),
        repliedBy: req.adminUser.email,
      });
      invalidateFeedbacksCache();   // v1.31：站長寫完回覆必須立刻看得到，不能等 TTL
      res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.delete('/api/admin/firebase/feedbacks/:id', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      await adminDb.collection('feedbacks').doc(req.params.id).delete();
      invalidateFeedbacksCache();   // v1.31：刪掉的那則必須立刻從列表消失
      res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // ── Oracle MongoDB ────────────────────────────────────────────────
  // v1.22（v6.240）「🎮 Oracle 對戰」房間列表改【伺服器端分頁 ＋ 時間範圍 ＋ 伺服器端搜尋】。
  //   事故：已結束房間累積到 8 萬多筆，而這支端點原本是 find(_filter)…**完全沒有上限**，
  //   projection 還帶著 gameState.log（房間 doc 的大宗，第 9 回合就 ~29KB）
  //   ⇒ 一次回傳數百 MB，站長一點「✅ 已結束」就讀到當掉。
  //   ⚠ 分頁**一定要在伺服器端做**（skip/limit）—— 撈 8 萬筆回前端再 slice 正是當掉的原因。
  //   ⚠ 向後相容：**沒帶 ?page= 就完全走 v1.21 的舊路徑**（不 skip/limit、counts 不套時間範圍），
  //     舊 admin.html／舊快取頁面的行為逐字不變；新 admin.html 一律帶 page/pageSize/range。
  // v1.22 分頁查詢的形狀＝status 等值 ＋ updatedAt 範圍 ＋ sort updatedAt desc ⇒ 複合索引 {status:1,updatedAt:-1}。
  //   ⚠ rooms 已累積 8 萬多筆，而本檔既有的索引沒有一條是它的（只有 _id）——
  //     沒有這條，分頁會退化成整集合掃描 ＋ 記憶體排序。
  //   索引不改變查詢結果（只換 query plan），且比照 TEVENTS/TREGS 的先例
  //   **只在服務啟動時建一次**、best-effort（已存在即略過），不放進 request handler。
  try { db.collection('rooms').createIndex({ status: 1, updatedAt: -1 }).catch(() => { /* best-effort，已存在即略過 */ }); } catch (e) { /* db 尚未就緒時略過，不影響服務啟動 */ }
  app.get('/api/admin/oracle/rooms', requireFirebaseAdmin, async (req, res) => {
    // ⚠ 這幾個常數與 helper 刻意放在 handler **內部**：既有守衛（v6.229 原型一致性）
    //   是「把 app.get(...) 整段抽出來真的跑」，handler 依賴外層變數會讓它抽出空殼。
    const ROOMS_RANGE_MS = { '7d': 7 * 86400000, '30d': 30 * 86400000, '90d': 90 * 86400000 };
    const ROOMS_MAX_PAGE_SIZE = 200;
    const ROOMS_LEGACY_CAP = 2000;   // 沒帶 ?page= 的舊 client 上限（見下方 else 分支的說明）
    // >>> v146-admin-arch-search
    // v1.46 原型搜尋最多掃幾間房（依 updatedAt 由新到舊）。只在 q 對上某個原型名稱時才掃，
    //   而且只取 _id ＋ seats.deckEntries（不帶 gameState.log）；超過上限時回應帶 archScan.capped，
    //   前端明講「只掃了最近 N 間」—— 絕不靜默截斷（v6.218／v6.240 同一條紀律）。
    const ROOMS_ARCH_SCAN_CAP = 5000;
    // <<< v146-admin-arch-search
    const _escapeRegExpLiteral = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try {
      // v1.18: 接受 ?status=playing|lobby|ended → 只撈該 status 子集（admin 進行中分頁 Refresh 加速）。
      const _sq = (req.query.status || '').trim();
      const _filter = (_sq && _sq !== 'all') ? { status: _sq } : {};
      // v1.22 時間範圍：一律用 updatedAt（與 sort 同一個欄位，才走得到上面那條索引）。
      //   'all' 或認不得的值 → 不加條件（＝舊行為）。
      const _range = String(req.query.range || 'all');
      const _win = ROOMS_RANGE_MS[_range] || 0;
      const _since = _win ? (Date.now() - _win) : 0;
      if (_since) _filter.updatedAt = { $gte: _since };
      // v1.22 搜尋改伺服器端 —— 分頁之後前端手上只有 50 筆，本機搜尋只搜得到那一頁。
      const _q = String(req.query.q || '').trim();
      // >>> v146-admin-arch-search
      let _archScan = null;   // v1.46：有做原型搜尋時回報掃描範圍（前端據此提示是否被截斷）
      // <<< v146-admin-arch-search
      if (_q) {
        const _rx = new RegExp(_escapeRegExpLiteral(_q), 'i');
        const _or = [{ _id: _rx }, { roomName: _rx }, { 'seats.name': _rx }, { 'seats.email': _rx }];
        // 牌組搜尋：卡名→cardId 的解析放**伺服器端**（沿用 v6.218 牌組公布欄的做法），
        //   client 不必為了搜尋去載 4.6MB 卡片DB。⚠ 上限 2000 個 id，避免 $in 無限膨脹。
        try {
          const _nm = await getCardNameMap();
          const _lc = _q.toLowerCase(); const _ids = [];
          for (const _e of _nm) {
            if (String(_e[1]).toLowerCase().includes(_lc)) { _ids.push(String(_e[0])); if (_ids.length >= 2000) break; }
          }
          if (_ids.length) _or.push({ 'seats.deckEntries.cardId': { $in: _ids } });
        } catch (e) { console.warn('[admin] rooms 卡名搜尋略過:', e && e.message); }
        // >>> v146-admin-arch-search
        // v1.46 牌組原型搜尋（含「未分類」）：原型是即時算的、不在文件裡 ⇒ 先在同一個狀態／時間範圍內
        //   把房間的牌表撈出來分類，命中的房號再併進 $or。helper 在 registerDeckRules IIFE 的
        //   app.locals（handler 執行時才取，v0.94 教訓）；沒掛上或失敗 ⇒ 略過，其他搜尋照常。
        try {
          const _locals = app.locals || {};
          // v1.49：掃描＋分類改走中央 _archetypeScanIds（邊掃邊讓路；v1.46 的 limit(5000).toArray() 會卡住全站約 1 秒）
          const _nameHit = _locals._archetypeNameMatches, _scanIds = _locals._archetypeScanIds;
          if (typeof _nameHit === 'function' && typeof _scanIds === 'function' && await _nameHit(_q)) {
            const _base = { ..._filter };   // 此時還沒有 $or ＝ 只有 status／updatedAt 條件
            const _cur = db.collection('rooms')
              .find(_base, { projection: { _id: 1, 'seats.deckEntries': 1 } })
              .sort({ updatedAt: -1 });
            const _r = await _scanIds(_cur, ROOMS_ARCH_SCAN_CAP, _q,
              (d) => (Array.isArray(d && d.seats) ? d.seats : []).map((s) => (s && s.deckEntries) || null));
            const _aids = _r.ids;
            if (_aids.length) _or.push({ _id: { $in: _aids } });
            _archScan = { scanned: _r.scanned, cap: ROOMS_ARCH_SCAN_CAP,
              capped: _r.scanned >= ROOMS_ARCH_SCAN_CAP, matched: _aids.length };
          }
        } catch (e) { console.warn('[admin] rooms 原型搜尋略過:', e && e.message); }
        // <<< v146-admin-arch-search
        _filter.$or = _or;
      }
      const _projection = {
        _id: 1, roomName: 1, hostName: 1, hostUid: 1, status: 1,
        seats: 1, memberUids: 1, createdAt: 1, updatedAt: 1,
        _version: 1, schemaVersion: 1, spectatorsAllowed: 1,
        'gameState.turn': 1,
        'gameState.winner': 1,
        'gameState.winReason': 1,
        'gameState.phase': 1,
        'gameState.players.prize': 1,
        'gameState.log': 1,
      };
      const _pageRaw = req.query.page;
      const _paged = _pageRaw != null && String(_pageRaw) !== '';
      let _total = null, _page = 1, _pageSize = 50, _totalPages = 1;
      let _cur = db.collection('rooms').find(_filter, { projection: _projection }).sort({ updatedAt: -1 });
      if (_paged) {
        _pageSize = Math.min(Math.max(1, Math.floor(Number(req.query.pageSize)) || 50), ROOMS_MAX_PAGE_SIZE);
        _total = await db.collection('rooms').countDocuments(_filter);
        _totalPages = Math.max(1, Math.ceil(_total / _pageSize));
        _page = Math.min(Math.max(1, Math.floor(Number(_pageRaw)) || 1), _totalPages);
        _cur = _cur.skip((_page - 1) * _pageSize).limit(_pageSize);
      } else {
        // ⚠⚠ 舊路徑（沒帶 page）現在只剩「瀏覽器快取到舊 admin.html」會走到，
        //   但它會讓 node 一口氣把 8 萬筆含 gameState.log 的 doc 讀進記憶體
        //   （實測序列化前就 ~1.2GB，沙盒直接被 OOM kill）——那是**共用的 API 行程**，
        //   有機會把玩家一起拖下水（Rule 30：絕不拿玩家的體驗當實驗）。
        //   ⇒ 加一道 ROOMS_LEGACY_CAP 上限；counts 仍是全量真值，回應另帶 truncated 講明白，
        //     絕不靜默回一份截斷的列表假裝是全部（v6.218 哨兵教訓）。
        _cur = _cur.limit(ROOMS_LEGACY_CAP);
      }
      const rooms = await _cur.toArray(); // v0.20: 拿掉 limit 300 — Oracle 主機沒額度限制
      rooms.forEach(summarizeRoom);
      // v0.3: 用單一 aggregation 算每房間訊息數
      try {
        const codes = rooms.map(r => r._id);
        const counts = await db.collection('messages').aggregate([
          { $match: { roomCode: { $in: codes } } },
          { $group: { _id: '$roomCode', count: { $sum: 1 } } },
        ]).toArray();
        const m = Object.fromEntries(counts.map(c => [c._id, c.count]));
        for (const r of rooms) r.messageCount = m[r._id] || 0;
      } catch (e) {
        console.warn('[admin] oracle messageCount agg failed:', e.message);
      }
      // v0.6: 用 adminAuth.getUsers() 直接 enrich 每個 seat.uid 的 email / isAnonymous
      await enrichSeats(rooms);
      // v1.21：牌組原型 enrich —— 與大廳 /api/rooms-archetypes 走同一份分類（archetypeNameOf）。
      //   helper 掛在 registerDeckRules IIFE 的 app.locals，handler 執行時才取（v0.94 教訓）；
      //   還沒掛上（載入順序異常）或失敗 → 不加欄位，admin 前端視同「還不知道」退回舊 badge。
      try {
        const _archEnrich = (app.locals || {})._archetypeEnrichRooms;
        if (typeof _archEnrich === 'function') await _archEnrich(rooms);
      } catch (e) { console.warn('[admin] oracle rooms archetype enrich failed:', e.message); }
      // v1.18: 三狀態計數（cheap countDocuments，與 rooms 子集無關），供 toolbar 顯示。
      // v1.22: 有帶時間範圍時計數要套**同一個**範圍，否則 toolbar 的「已結束 (82431)」
      //   會和列表的「共 312 筆」互相矛盾。沒帶 range ⇒ 與 v1.21 逐字相同的全量計數。
      let counts = { lobby: 0, playing: 0, ended: 0 };
      try {
        const _cf = (s) => (_since ? { status: s, updatedAt: { $gte: _since } } : { status: s });
        const [lobby, playing, ended] = await Promise.all([
          db.collection('rooms').countDocuments(_cf('lobby')),
          db.collection('rooms').countDocuments(_cf('playing')),
          db.collection('rooms').countDocuments(_cf('ended')),
        ]);
        counts = { lobby, playing, ended };
      } catch (e) { console.warn('[admin] oracle counts failed:', e.message); }
      // ⚠ paged 是**哨兵**：新 admin.html 靠它分辨「伺服器支援分頁」與「舊伺服器」。
      //   舊伺服器不會有這個欄位 → 前端自動退回舊的前端切頁（v6.218 教訓：不可以
      //   靜默回一份未分頁的結果，讓前端誤以為那就是全部）。
      res.json({ rooms, counts, paged: _paged, truncated: (!_paged && rooms.length >= ROOMS_LEGACY_CAP),
        total: _total, page: _page, pageSize: _pageSize, totalPages: _totalPages, range: _range, q: _q, archScan: _archScan });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/oracle/rooms/:code', requireFirebaseAdmin, async (req, res) => {
    try {
      const room = await db.collection('rooms').findOne({ _id: req.params.code.toUpperCase() });
      res.json({ room });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/oracle/messages/:code', requireFirebaseAdmin, async (req, res) => {
    try {
      const messages = await db.collection('messages')
        .find({ roomCode: req.params.code.toUpperCase() })
        .sort({ createdAt: 1 }).limit(500).toArray();
      res.json({ messages });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.delete('/api/admin/oracle/rooms/:code', requireFirebaseAdmin, async (req, res) => {
    try {
      const code = req.params.code.toUpperCase();
      await db.collection('rooms').deleteOne({ _id: code });
      await db.collection('messages').deleteMany({ roomCode: code });
      res.json({ ok: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // v0.19: DELETE Firebase room (含 messages subcollection cascade)
  //   原本 admin.html 只能刪 Oracle room，Firebase rooms 因 firestore rules v2.81
  //   設定「ended 房永久保留」而無刪除路徑。zombie ended 房積累時無法清理。
  //   此 endpoint 使用 firebase-admin SDK 繞過 client-side rules（admin 全權）。
  //   先 batch 刪 messages 子集合，再刪 room doc（Firestore 不會自動 cascade）。
  app.delete('/api/admin/firebase/rooms/:code', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const code = req.params.code.toUpperCase();
      const msgsRef = adminDb.collection('rooms').doc(code).collection('messages');
      let totalDeleted = 0;
      while (true) {
        const snap = await msgsRef.limit(400).get();
        if (snap.empty) break;
        const batch = adminDb.batch();
        snap.docs.forEach(d => batch.delete(d.ref));
        await batch.commit();
        totalDeleted += snap.size;
        if (snap.size < 400) break;
      }
      await adminDb.collection('rooms').doc(code).delete();
      res.json({ ok: true, code, deletedMessages: totalDeleted });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // ── Firebase Firestore ────────────────────────────────────────────
  // v1.31（v6.272）Firestore 讀取減量【P1：admin 端止血】—— 純伺服器端，玩家零改動。
  //
  // ⚠⚠ **更正一行錯誤註解**：v0.20 在下面那行寫的「admin SDK 不吃 client quota」是**錯的**。
  //   Firebase Admin SDK 繞過的是 **Firestore 安全規則（firestore.rules）**；
  //   **文件讀取照樣計費，照樣吃掉專案每日 50,000 次的免費讀取額度**。
  //   出處 https://cloud.google.com/firestore/pricing（2026-08-30 查證）：
  //     ・「Free tier … Document reads 50,000 per day」
  //     ・「There is a minimum charge of one document read for each query that you perform」
  //     ・「For aggregation queries such as count(), sum(), and avg(), you are charged for
  //        index entries read by the query … you are charged one read operation for each
  //        batch of up to 1000 index entries read by a query」
  //        ⇒ 一間房的 messages 少於 1000 則時，一次 count() 就是 **1 次讀取**。
  //
  // 事故：已結束的房 rules v2.81 起**永久保留**，而這支端點原本按「✅ 已結束 / 全部」
  //   是 **無上限 .get()**，再對每一間房各打一次 count() ⇒ 每點一次 ≈ 2 × N 次讀取，
  //   N 只會越長越大。站長回報 Firebase 額度逼近上限，這裡是最大宗。
  // 修法：比照 v1.22（v6.240）Oracle 分頁 —— **伺服器端加上限 ＋ 回應帶哨兵欄位**。
  //   ⚠⚠ 絕不靜默截斷（v6.218／v6.240 教訓：不可以讓站長以為看到的是全部）。
  //   ⚠⚠ Firestore **不可以照 Mongo 那樣 skip 分頁**：同一份官方文件明講
  //     「when you send a query that includes an offset, you are charged a read for each
  //      skipped document」⇒ offset 分頁比全撈還貴。所以這裡**只用 limit**。
  //   ⚠ 每房 count() 改成**預設不算**（?msgCounts=1 才算）。admin.html 自 v0.3 起
  //     對 `messageCount === undefined` 就有既有退路（畫成「💬 訊息」按鈕），
  //     所以關掉它不會有壞掉的畫面；要看數字時前端有按鈕可開（並標明會多花讀取）。
  app.get('/api/admin/firebase/rooms', requireFirebaseAdmin, requireFb, async (req, res) => {
    // ⚠ 常數刻意放在 handler **內部**：既有守衛（v6.229／v6.240）是把 app.get(...) 整段
    //   抽出來真的跑，handler 依賴外層變數會讓它抽出空殼。
    const FB_ROOMS_CAP_DEFAULT = 300;   // 上限依據見下方 res.json 上面的說明
    const FB_ROOMS_CAP_MAX = 1000;
    try {
      // v1.18: ?status= 過濾。
      const _sq = (req.query.status || '').trim();
      const _capRaw = Math.floor(Number(req.query.cap));
      const _cap = Math.min(Number.isFinite(_capRaw) && _capRaw > 0 ? _capRaw : FB_ROOMS_CAP_DEFAULT, FB_ROOMS_CAP_MAX);
      // ⚠ 排序欄位要**誠實回報**：帶 where 時 orderBy('updatedAt') 需要複合索引
      //   {status,updatedAt}，而 firestore.indexes.json 只宣告了 {status,createdAt}
      //   ⇒ 依序退階。退階**不會多花讀取**：缺索引的查詢回 FAILED_PRECONDITION，
      //   在讀到任何文件之前就被拒絕。
      //   ⚠⚠ 最後那層沒有 orderBy 的 limit 會照文件 id 取樣（等於隨機取 N 間房）——
      //   那種情況一定要讓前端知道，否則站長會以為自己看的是「最近的房」。
      let _orderedBy = 'updatedAt';
      let snap;
      if (_sq && _sq !== 'all') {
        const _q0 = adminDb.collection('rooms').where('status', '==', _sq);
        try {
          snap = await _q0.orderBy('updatedAt', 'desc').limit(_cap).get();
        } catch (e1) {
          try {
            snap = await _q0.orderBy('createdAt', 'desc').limit(_cap).get();
            _orderedBy = 'createdAt';
          } catch (e2) {
            snap = await _q0.limit(_cap).get();
            _orderedBy = '__name__';
          }
        }
      } else {
        snap = await adminDb.collection('rooms').orderBy('updatedAt', 'desc').limit(_cap).get();
      }
      const rooms = snap.docs.map(d => {
        const data = d.data();
        const r = {
          _id: d.id,
          ...data,
          updatedAt: tsToMillis(data.updatedAt),
          createdAt: tsToMillis(data.createdAt),
        };
        summarizeRoom(r);
        return r;
      });
      // v1.18: status 過濾時排序欄位不一定是 updatedAt → JS 一律補 updatedAt desc 排序。
      if (_sq && _sq !== 'all') rooms.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      // v0.3: 並行用 count() aggregation 拿每房間訊息數（subcollection）
      // ⚠⚠ v1.31：這一段是 **N 次額外 Firestore 讀取**（每房 1 次 count()，官方計費見上方註解）。
      //   改成預設**不算**，?msgCounts=1 才算 —— 而且只對這份已經套過上限的清單算，
      //   最多就是 _cap 次。前端不給這個參數時 messageCount 會是 undefined，
      //   admin.html 的既有分支會畫成「💬 訊息」按鈕（點進去才真的讀那一房的訊息）。
      const _msgCounts = String(req.query.msgCounts || '') === '1';
      if (_msgCounts) {
        try {
          await Promise.all(rooms.map(async r => {
            try {
              const snap = await adminDb.collection('rooms').doc(r._id).collection('messages').count().get();
              r.messageCount = snap.data().count;
            } catch { r.messageCount = 0; }
          }));
        } catch (e) {
          console.warn('[admin] firebase messageCount failed:', e.message);
        }
      }
      // v0.6: 用 adminAuth.getUsers() 直接 enrich 每個 seat.uid 的 email / isAnonymous
      await enrichSeats(rooms);
      // v1.18: 永遠回全量三狀態計數（cheap count() aggregation），供 toolbar 顯示。
      let counts = { lobby: 0, playing: 0, ended: 0 };
      try {
        const [l, p, e2] = await Promise.all([
          adminDb.collection('rooms').where('status', '==', 'lobby').count().get(),
          adminDb.collection('rooms').where('status', '==', 'playing').count().get(),
          adminDb.collection('rooms').where('status', '==', 'ended').count().get(),
        ]);
        counts = { lobby: l.data().count, playing: p.data().count, ended: e2.data().count };
      } catch (e) { console.warn('[admin] firebase counts failed:', e.message); }
      // ⚠⚠ 哨兵欄位（比照 v1.22 的 paged／truncated）：
      //   capped     → 新伺服器才有；舊 admin.html 拿不到它就照舊行為（不會誤判）。
      //   matchedTotal → 目前這個 status 篩選底下的**全量真值**（來自上面的 count()，
      //                  與清單上限無關）⇒ 前端才能寫出「顯示最新 300 / 共 5,231」。
      //   truncated  → 有沒有被截斷。**絕不靜默截斷讓站長以為是全部**。
      //   orderedBy  → 這 N 筆是「依哪個欄位取的最前面 N 筆」。退到 '__name__' 時
      //                等於隨機取樣，畫面必須講明白。
      // 【上限 300 的依據】admin.html 每頁 50 筆 ⇒ 300 = 6 頁，足夠一眼掃過最近的活動；
      //   300（清單）+ 3（counts）≈ 303 次讀取／點一次，佔每日 50,000 次免費額度的 0.6%，
      //   站長一天點 100 次也只用掉 ~60%。原本「已結束全撈 × 2」是隨房數線性成長、無上界。
      //   不夠看時前端可以帶 ?cap=（硬上限 FB_ROOMS_CAP_MAX = 1000）。
      const _matchedTotal = (_sq && _sq !== 'all')
        ? (counts[_sq] != null ? counts[_sq] : null)
        : ((counts.lobby || 0) + (counts.playing || 0) + (counts.ended || 0));
      res.json({ rooms, counts, capped: true, cap: _cap, orderedBy: _orderedBy,
        msgCounts: _msgCounts, matchedTotal: _matchedTotal,
        truncated: rooms.length >= _cap || (_matchedTotal != null && _matchedTotal > rooms.length) });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/firebase/rooms/:code', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const doc = await adminDb.collection('rooms').doc(req.params.code.toUpperCase()).get();
      if (!doc.exists) return res.json({ room: null });
      const data = doc.data();
      const room = {
        _id: doc.id,
        ...data,
        updatedAt: tsToMillis(data.updatedAt),
        createdAt: tsToMillis(data.createdAt),
      };
      res.json({ room });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/firebase/messages/:code', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const code = req.params.code.toUpperCase();
      const snap = await adminDb.collection('rooms').doc(code).collection('messages')
        .orderBy('createdAt', 'asc').limit(500).get();
      const messages = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          ...data,
          createdAt: tsToMillis(data.createdAt),
        };
      });
      res.json({ messages });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/firebase/users', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const pageToken = req.query.pageToken;
      const result = await adminAuth.listUsers(100, pageToken);
      const users = result.users.map(u => ({
        uid: u.uid, email: u.email || null, emailVerified: u.emailVerified,
        displayName: u.displayName || null,
        anonymous: u.providerData.length === 0,
        createdAt: u.metadata.creationTime,
        lastSignIn: u.metadata.lastSignInTime,
        disabled: u.disabled,
      }));
      res.json({ users, pageToken: result.pageToken || null });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });


  // ══ v0.95 玩家帳號：一次撈完 + 記憶體快取（取代前端逐頁 pageToken 迴圈）══════════
  // 為什麼：前端原本自己跑 while(pageToken) 迴圈，而且每頁只抓 100 筆 —— 帳號一多就是
  //   十幾次「瀏覽器 → VM → Firebase」的往返，載入要等很久。伺服器與 Firebase 之間
  //   的延遲低一個量級，且每頁可抓到 1000 筆，改在這裡跑完再一次回傳快得多。
  // ⚠⚠ v1.32 (v6.275)：改吃中央 getRawUsersCached()（定義見 v1.19→v1.32 區塊）——
  //   ① TTL 過期不再同步等 15 秒級掃描（過期先回舊值、背景刷新；nginx 計時 log 2026-08-30
  //      的兩發 14.6／15.7 秒就是過期後的同步等待）；
  //   ② 與 /api/admin/stats 共用同一輪掃描（原本兩支各自掃一輪）；
  //   ③ 補 50,000 安全上限，被截斷回 capped:true（admin 畫面標明，絕不靜默截斷）；
  //   ④ ?refresh=1 仍同步等最新資料（刪帳號後按 Refresh 要立刻看到）。
  //   欄位映射與 v0.95 逐字相同；映射迴圈每 200 筆走中央 adminScanYield 讓路（v6.242 手法：
  //   50k 上限的最壞情況同步映射是數十 ms 級，讓路後事件迴圈單次阻塞降到毫秒級）。
  // 映射結果的 per-掃描 memo：同一份 raw 只映射一次
  const _usersAllView = { at: -1, users: null };

  async function mapRawUsersForList(rawUsers) {
    const out = [];
    for (const u of rawUsers) {
      out.push({
        uid: u.uid, email: u.email || null, emailVerified: u.emailVerified,
        displayName: u.displayName || null,
        anonymous: u.providerData.length === 0,
        createdAt: u.metadata.creationTime,
        lastSignIn: u.metadata.lastSignInTime,
        disabled: u.disabled,
      });
      const _y = adminScanYield(out.length); if (_y) await _y;   // ⚠ 每 200 筆讓路（v6.242）
    }
    return out;
  }

  app.get('/api/admin/firebase/users-all', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const force = String(req.query.refresh || '') === '1';
      const raw = await getRawUsersCached(force);
      if (_usersAllView.at !== raw.at) {
        _usersAllView.users = await mapRawUsersForList(raw.users);
        _usersAllView.at = raw.at;
      }
      res.json({ users: _usersAllView.users, cachedAt: raw.at, cached: true, capped: !!raw.capped });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // v0.28: 批次 uid → email 查詢（意見回饋分頁只查「當前頁可見」的少數 uid，免載全量 users）。
  //   重用 lookupUserInfoBatch（5 分鐘 TTL 快取 + adminAuth.getUsers 每批 100）。
  //   body: { uids: string[] } → res: { emails: { [uid]: email|null } }（null=匿名/查無）。
  app.post('/api/admin/firebase/users/lookup', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const raw = Array.isArray(req.body && req.body.uids) ? req.body.uids : [];
      const uids = raw.filter(u => typeof u === 'string').slice(0, 200);  // 上限保護
      const emails = {};
      const realUids = [];
      for (const uid of uids) {
        if (isSessionAnonUid(uid)) emails[uid] = null;  // client 自產 anon id，無 Firebase email
        else realUids.push(uid);
      }
      if (realUids.length) {
        const info = await lookupUserInfoBatch(realUids);
        for (const uid of realUids) {
          const i = info.get(uid);
          emails[uid] = (i && i.email) || null;
        }
      }
      res.json({ emails });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/firebase/users/:uid/decks', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      const snap = await adminDb.collection('users').doc(req.params.uid).collection('decks').get();
      const decks = snap.docs.map(d => {
        const data = d.data();
        return {
          id: d.id, name: data.name,
          entryCount: (data.entries || []).reduce((s, e) => s + (e.count || 0), 0),
          createdAt: tsToMillis(data.createdAt),
          updatedAt: tsToMillis(data.updatedAt),
          entries: data.entries,
        };
      });
      res.json({ decks });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  app.get('/api/admin/firebase/feedback', requireFirebaseAdmin, requireFb, async (req, res) => {
    try {
      // v0.4: 不限上限（fetch all），讓 client 顯示完整列表
      // ⚠⚠ v1.31 (v6.272)：這裡原本每點一次「💬 意見回饋」分頁就把整個 collection
      //   讀一次（N 次 Firestore 讀取）。改走 getFeedbacksCached()：排序（createdAt desc）
      //   與欄位映射一字未動，TTL 5 分鐘內是 0 次讀取。
      //   回應多帶 at / truncated，讓畫面標示資料時間與「有沒有被 2000 筆上限截斷」。
      const _fbAll = await getFeedbacksCached();
      res.json({ feedback: _fbAll.items, at: _fbAll.at, truncated: _fbAll.truncated, cached: true });
    } catch (err) { res.status(500).json({ error: err.message }); }
  });

  // ═════════════════════════════════════════════════════════════════════════════
  // v0.9 MATCH RECORDS Phase 1
  //   inline 在主 .then() 內，才能用 requireFirebaseAdmin closure。
  //   POST /api/match-result   (公開 + rate-limit；client game-over fire)
  //   GET  /api/admin/match-records (admin auth)
  // ═════════════════════════════════════════════════════════════════════════════
  // ⚠v0.94：以下兩個 helper 必須定義在 registerMatchRecords 的 IIFE **之外** ——
  //   牌組原型「統計」與「明細」兩個端點在該 IIFE 之外，放進去會 ReferenceError。
  //   （IIFE 內的既有 caller 靠閉包仍然讀得到，所以往外移是安全的。）
  // ══ v0.92 卡片屬性表（湊 60 張時判斷「同名 4 張上限」的例外）════════════
  //   基本能量無張數上限、ACE SPEC 整副只能 1 張 —— 這兩個例外必須查卡片屬性才知道。
  //   ⚠不能用錦標賽段的 TPOOL（在另一個閉包，admin 段取不到會 ReferenceError），
  //     這裡從同一份 tournament-pool.json 自建輕量屬性表（CJS/ESM 雙寫法，v0.75 教訓）。
  let _cardAttrPromise = null;
  function getCardAttrMap() {
    if (!_cardAttrPromise) {
      _cardAttrPromise = (async () => {
        const P = '/opt/ptcg/api/tournament/tournament-pool.json';
        let poolObj = null;
        try { poolObj = require(P); }
        catch (e1) {
          try { const _fs = await import('fs'); poolObj = JSON.parse(_fs.readFileSync(P, 'utf8')); }
          catch (e2) { console.warn('[deck-detail] 卡片屬性表載入失敗:', e2 && e2.message); return new Map(); }
        }
        const m = new Map();
        for (const k of Object.keys(poolObj || {})) {
          const c = poolObj[k];
          if (!c) continue;
          m.set(String(k), {
            basicEnergy: c.supertype === 'Energy' && c.subtype === 'Basic',
            aceSpec: Array.isArray(c.tags) && c.tags.includes('ACE SPEC'),
            // v1.00 未分類高頻卡只列寶可夢用。⚠值是 'Pokemon'（**沒有重音符**），
            //   寫成 'Pokémon' 會全部比不中、整個清單變空。
            isPokemon: c.supertype === 'Pokemon',
          });
        }
        return m;
      })();
    }
    return _cardAttrPromise;
  }

  // ══ v1.01 cardId → 卡名對照 ═══════════════════════════════════════════
  //   ⚠**必須定義在所有 IIFE 之外**（v1.01 事故）：v1.00 新增的 getPokemonNameSet()
  //     在外層，但它呼叫的 getCardNameMap 當時還關在 registerStatsEndpoints 的 IIFE 內，
  //     外層完全看不到 → 一按「計算統計」就 ReferenceError『getCardNameMap is not defined』。
  //     IIFE 內原有的 caller 靠閉包仍讀得到外層，所以往外移是安全的（與 v0.94 同一手法）。
  //   ⚠CJS/ESM 雙寫法：本 patch 可能被插進 ESM host，那裡沒有 require（v0.75 gzip 教訓）。
  let _cardNamePromise = null;
  function getCardNameMap() {
    if (!_cardNamePromise) {
      _cardNamePromise = (async () => {
        const P = '/opt/ptcg/api/tournament/tournament-pool.json';
        let poolObj = null;
        try { poolObj = require(P); }
        catch (e1) {
          try { const _fs = await import('fs'); poolObj = JSON.parse(_fs.readFileSync(P, 'utf8')); }
          catch (e2) { console.warn('[deck-rules] 卡池載入失敗，規則比對將無法運作:', e2 && e2.message); return new Map(); }
        }
        const m = new Map();
        for (const k of Object.keys(poolObj || {})) {
          const c = poolObj[k];
          if (c && c.name) m.set(String(k), String(c.name));
        }
        console.log('[deck-rules] 卡名對照載入:', m.size, 'cards');
        return m;
      })();
    }
    return _cardNamePromise;
  }

  // ══ v1.00 寶可夢卡名集合 ═════════════════════════════════════════════
  //   未分類高頻卡的統計 key 是**卡名**（deckToSets 產出的 sets.names），
  //   而屬性表的 key 是 cardId → 需要用 cardId→卡名 對照把兩者接起來。
  //   用途：未分類高頻卡只列寶可夢，把老大的指令／莉莉艾的決意／基本能量這類
  //   「每副牌都有」的通用卡濾掉——它們對「該開什麼新規則」毫無鑑別度。
  let _pokemonNamePromise = null;
  function getPokemonNameSet() {
    if (!_pokemonNamePromise) {
      _pokemonNamePromise = (async () => {
        const [nameMap, attrMap] = await Promise.all([getCardNameMap(), getCardAttrMap()]);
        const s = new Set();
        for (const [cardId, name] of nameMap.entries()) {
          const a = attrMap.get(String(cardId));
          if (a && a.isPokemon && name) s.add(String(name));
        }
        return s;
      })();
    }
    return _pokemonNamePromise;
  }

  // ══ v1.00 「支援型寶可夢」排除清單 ══════════════════════════════════════
  //   吉雉雞ex、喵喵ex 這類幾乎每副牌都會放的功能性寶可夢，出現在「未分類高頻卡」
  //   同樣沒有鑑別度（它們不代表任何特定牌組）。清單由 Wilson 自行維護。
  //   存 mongo 而非寫死：新的支援型寶可夢會隨環境變動，寫死就得改程式碼重新部署。
  function getSupportPokemonCol() { return db.collection('deckRuleSettings'); }
  async function getSupportPokemonNames() {
    try {
      const doc = await getSupportPokemonCol().findOne({ _id: 'supportPokemon' });
      return new Set((doc && Array.isArray(doc.names) ? doc.names : []).map((x) => String(x)));
    } catch { return new Set(); }
  }

  // ══ v0.91 休閒統計「資料淨化」單一來源 ══════════════════════════════════
  //   原本這組條件在「2.3 卡牌勝率」與「牌組原型統計」各手寫一份，v0.39 補措辭時就得改兩處
  //   ＝典型漂移風險。收斂成一個 helper，兩邊共用。
  //
  //   ① excludeAI：只算「有房號」的對戰。client 端的 vsAI 旗標不可靠（v0.98 玩家規則），
  //      有房號＝線上對玩家；本機對戰（含本機 vs AI）一律排除。
  //   ② 中途離開致勝場（Wilson v0.91 裁定）：
  //      ・finalTurn <= 2 → **排除**。這段常見情形是「房主開了局卻不在」或對手一看開局就跑，
  //        勝負與牌組實力無關，會污染統計。
  //      ・finalTurn >= 3 → **納入**。雙方各已完成 2 個完整回合、都實際操作過，
  //        中途斷線仍是一場有意義的對局。
  //      ⚠finalTurn 是「完整回合數」不是半回合：engine 只在**後攻方**結束回合時才 +1，
  //        故先攻與後攻的第 1 回合 finalTurn 都是 1；turn>=3 ⇔ 雙方各完成 2 回合。
  //      ⚠舊資料若無 finalTurn 欄位，$gte 判定為 false → 維持「排除」的舊行為（向後相容）。
  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;
  const CASUAL_NOSHOW_RE = /無回應/;   // v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）
  // >>> v160-noshow-all
  // ⭐v1.60（站長 2026-10-11：套牌戰績、玩家戰績也要排除第一回合沒進場的場次）：「第一回合就無回應判負」的排除子句**只有這一份**，
  //   牌組原型（buildCasualCleanFilter 的 archNoShow）、套牌戰績、玩家戰績（admin 玩家統計／玩家檔案）都用它。
  function casualNoShowExcludeClause() {
    return { $or: [{ winReason: { $not: CASUAL_NOSHOW_RE } }, { finalTurn: { $gte: 2 } }] };
  }
  // <<< v160-noshow-all
  function buildCasualCleanFilter(opts) {
    const o = opts || {};
    const q = {};
    if (o.excludeAI !== false) q.roomCode = { $type: 'string' };
    if (o.since) q.endedAt = { $gte: o.since };
    if (o.winnerOnly) q.winner = { $in: [0, 1] };
    q.$or = [
      { winReason: { $not: CASUAL_LEAVE_RE } },   // 不是離開場 → 一律納入（含無 winReason 的舊場）
      { finalTurn: { $gte: 3 } },                 // 是離開場但雙方各已完成 2 回合 → 仍納入
    ];
    // >>> v159-arch-noshow
    // ⭐v1.59 牌組原型專用（opts.archNoShow）：第一回合就以「無回應，被宣告棄權」結束 ⇒ 有一方根本沒進場／沒動作 ⇒ 不算勝負。
    //   ⚠ engine 的 turn 只在**後攻方**結束回合時 +1（初始 1，setup 階段也是 1）⇒ finalTurn === 1＝雙方都還在第一回合；
    //     finalTurn 2＝雙方都已打完第一回合 ⇒ 照算（Fable 審查更正：第一稿寫成 < 3 會連第二回合的無回應都排掉）。
    //   休閒的無回應判負字樣：「X 3 分鐘無回應，被宣告棄權」（room.ts）「X 長時間無回應，被宣告棄權」（room-oracle.ts，含 setup 掛機）。
    //   ⚠ 沒帶 archNoShow 的呼叫端（玩家戰績、套牌戰績…）回傳的查詢與 v1.58 逐位元相同。
    if (o.archNoShow) {
      const leaveOr = q.$or; delete q.$or;
      q.$and = [{ $or: leaveOr }, casualNoShowExcludeClause()];   // v1.60：子句收進中央（輸出與 v1.59 逐位元相同）
    }
    // <<< v159-arch-noshow
    return q;
  }
  // >>> v6626-clean-filter-bridge
  app.locals._buildCasualCleanFilter = buildCasualCleanFilter;
  // <<< v6626-clean-filter-bridge

  // ══ v6.242：admin 全量掃描的「讓路」節拍（Rule 30：絕不可讓玩家變慢）══════════
  //   ⚠⚠ cursor 只解決**記憶體**（同時駐留由 O(N) 變 O(1)），**不解決時間**：
  //     mongo 是一批一批送的（16MB / 每筆約 443B ≈ 上萬筆），一批進到 node 之後，
  //     批內每一次 cursor.next() 都是「**已解決**的 promise」⇒ `await` 只排空 microtask，
  //     事件迴圈**不會**回頭去跑玩家的 socket 回呼 ⇒ 整批期間玩家一律被擋住。
  //     實測（守衛內附 bench，沙盒 20 萬筆）：純 cursor 阻塞 max 200ms / p50 172ms。
  //   ⇒ 每 N 筆讓出一次。用 setImmediate（check 階段的 **macrotask**）而不是 await null／
  //     Promise.resolve()（那兩個只是 microtask，對 I/O 完全沒有幫助）。
  //     同一份資料改後阻塞 max 14.8ms / p99 6.6ms（沙盒；正式 VM 約快 10 倍 ⇒ ~1.5ms），
  //     總耗時只增加約 1.5%。
  //   ⚠ N 不是越小越好：每次 setImmediate 都是一輪事件迴圈，200 在「阻塞夠短」與
  //     「額外開銷可忽略」之間；實測 500 的 p99 是 20.3ms、200 是 6.6ms、總時間差 1%。
  const ADMIN_SCAN_YIELD_EVERY = 200;
  /** 回 Promise（該讓路了）或 null（還不用）。呼叫端寫 `const y = adminScanYield(n); if (y) await y;`
   *  —— 回 null 而不是 Promise.resolve()，是為了在不讓路的那 199 筆連 microtask 都不排。 */
  function adminScanYield(n) {
    if (n % ADMIN_SCAN_YIELD_EVERY !== 0) return null;
    return new Promise((resolve) => setImmediate(resolve));
  }
  // >>> v149-loop-lag-log
  // ══ v1.49（2026-09-21）事件迴圈卡頓紀錄 ══════════════════════════════════════════════
  //   實錄：錦標賽玩家回報 lag。nginx 慢請求紀錄裡，台灣 21:22:13／21:35:40 各有一批「不同房間、不同種類」
  //   的請求**同一秒**一起結束、每筆都在 node 裡等了 1.0～1.2 秒 ⇒ 那一刻事件迴圈整個被同步運算卡住。
  //   其中兩批的元兇是 admin 的原型搜尋（v1.46，見 _archetypeScanIds）；但 17:44:13 那批找不到元兇
  //   ——本機探針 15 秒才一筆，測不到 1 秒級的短卡頓。
  //   ⇒ 每 500ms 量一次計時器遲到多少；遲到 ≥ 300ms 就印一行（**自帶 ISO 時間**，pm2 log 沒有時間戳），
  //     之後拿去跟 nginx 的 ptcg-time.log 對時間就知道是誰卡住全站。成本：每 500ms 一次空回呼。
  //   ⚠ unref：不能讓這個計時器擋住行程結束（測試／重啟）。
  (function startLoopLagLog() {
    const LAG_TICK_MS = 500, LAG_WARN_MS = 300;
    let expect = Date.now() + LAG_TICK_MS;
    const t = setInterval(() => {
      const now = Date.now();
      const lag = now - expect;
      expect = now + LAG_TICK_MS;
      if (lag >= LAG_WARN_MS) console.warn('[loop-lag] ' + new Date(now).toISOString() + ' 事件迴圈卡住約 ' + lag + 'ms');
    }, LAG_TICK_MS);
    if (t && typeof t.unref === 'function') t.unref();
  })();
  // <<< v149-loop-lag-log
  // >>> v179-push-yield
  // ══ v1.79（2026-11-06）推播分批送出：不讓「推播給全站」卡住整台伺服器 ══════════════════════
  //   實錄（主機檢查 2026-11-06）：11/5 三次「玩家發起社群賽」（POST /api/tournament/propose）之後 1 秒內，
  //   全站 30～70 個平常 1～10ms 的請求（房間、聊天、錦標賽狀態）同一秒一起卡約 1.1 秒。
  //   真因：broadcastPush／sendPushToUids 用 `subs.map(async row => sendNotification(...))` 一口氣發給所有訂閱者；
  //   web-push 的 sendNotification 在發出 HTTPS 之前，要先**同步**做完 payload 加密（ECDH＋AES-GCM）與 VAPID 簽章
  //   （VM 實測每筆約 0.75ms），訂閱數已達 427 ⇒ 同一個 tick 裡同步做完幾百筆，再同時開幾百條 TLS 連線。
  //   ⇒ 這裡把 web-push 模組的 sendNotification 換成「排隊送」：同時最多 PUSH_MAX_INFLIGHT 筆在路上，
  //     每一筆都在自己的 setImmediate 才開始（加密＋開連線），送完一筆才補下一筆 ⇒ 事件迴圈每次只被佔用一小段，
  //     TLS 握手與 DNS 查詢也被分散（同時最多 16 條）。
  //   ・時效性推播優先：一次只送幾筆的（報到、進場、60 秒判負警告、推播自測）排在全站廣播前面。
  //   ・推播內容、對象、失效訂閱清除（404／410）完全不變：呼叫端拿到的 Promise 結果與原本相同（成功值／錯誤原封轉交）。
  //   ・某個推播服務一直不回應時，那一格最多佔 PUSH_SLOT_TIMEOUT_MS（5 秒）就讓給下一筆（原本的請求不取消，結果照常轉交）
  //     ⇒ 不會因為幾個卡住的端點讓之後所有推播（含報到、進場通知）排不出去。
  //   ・放在錦標賽區塊之前、以「同一個模組物件」生效：錦標賽區塊的 require('web-push')／import('web-push').default
  //     拿到的就是這裡改過的物件（Node 的模組快取），錦標賽區塊本身一個字都沒動（28 把鎖不受影響）。
  //   ・設定掛在 wp.__ptcgPushQueue（守衛用來調小逾時；也可在 VM 上看 stats()）。重複執行不會重複包裝。
  ;(async function installPushQueue() {
    try {
      let wp = null;
      try { wp = require('web-push'); }
      catch (_eReq) { try { wp = (await import('web-push')).default; } catch (_eImp) { wp = null; } }
      // ⭐v1.80（複審 P3-1）：拿不到可用的 web-push 時也明講（例：沒有 require、裝到 4.x 純 ESM 沒有 default export）
      if (!wp || typeof wp.sendNotification !== 'function') { console.warn('[push] 推播排隊未啟用：web-push 載入失敗或沒有 default export（4.x ESM？請維持 3.x）'); return; }
      if (wp.__ptcgPushQueue) return;
      const raw = wp.sendNotification;
      const cfg = { maxInflight: 16, slotTimeoutMs: 5000, urgentBatchMax: 32, requestTimeoutMs: 30000 };   // PUSH_MAX_INFLIGHT／PUSH_SLOT_TIMEOUT_MS／v1.80 請求逾時
      // 兩條佇列（審查 P2-1）：同一段同步程式裡一起呼叫進來的算「一批」；小批（≤ urgentBatchMax，例如報到、進場、
      //   60 秒判負警告、推播自測）排進 urgent，大批（全站廣播）排進 bulk ⇒ 時效性推播不會排在幾百筆廣播後面。
      const urgent = [], bulk = [];
      let batch = null;
      // >>> v189-push-stats
      // ⭐server v1.89（v6.674，站長回報「有開通知卻收不到」）：推播送出的結果原本只有「非 404／410 的失敗」才印一行，
      //   被 Apple／Google 退回而清掉的失效訂閱（404／410）完全沒有紀錄 ⇒ 事後查不出推了多少、收了多少。
      //   改成每 60 秒（有送過才印）彙整一行：送出、成功、失效清除（404／410）、其他失敗（依代碼分）。
      //   ⚠ 只累加記憶體裡的計數，不查資料庫、不改推播內容與對象；計時器 unref，不會讓程序多活。
      const tally = { n: 0, ok: 0, gone: 0, other: {} };
      const pushTally = (code) => {
        tally.n++;
        if (typeof code === 'number' && code >= 200 && code < 300) tally.ok++;
        else if (code === 404 || code === 410) tally.gone++;
        else tally.other[code] = (tally.other[code] || 0) + 1;
      };
      const flushTally = () => {
        if (!tally.n) return;
        const o = Object.entries(tally.other).map(([k, v]) => k + '×' + v).join(' ');
        console.log('[push] 最近 60 秒：送出 ' + tally.n + '、成功 ' + tally.ok + '、失效訂閱清除（404/410）' + tally.gone + (o ? '、其他失敗 ' + o : ''));
        tally.n = 0; tally.ok = 0; tally.gone = 0; tally.other = {};
      };
      // ⚠ 計時器在下面「排隊真的啟用」之後才建（審查 P3-5）；「送出」也含玩家按的推播自測。
      // <<< v189-push-stats
      let inflight = 0, doneTotal = 0, peakQueue = 0;
      const pump = () => {
        while (inflight < cfg.maxInflight && (urgent.length || bulk.length)) {
          const job = urgent.length ? urgent.shift() : bulk.shift();
          inflight++;
          let released = false;
          const release = () => { if (released) return; released = true; inflight--; pump(); };
          setImmediate(() => {
            const call = (a) => { try { return Promise.resolve(raw.apply(wp, a)); } catch (e) { return Promise.reject(e); } };
            let p = call(job.args);
            // ⭐v1.80：很舊的 web-push（3.4.3 以前；3.4.4 才有 timeout）不認得 timeout 選項，會直接 reject「'timeout' is an invalid option」
            //   ⇒ 這一筆改用呼叫端原本的參數重送，之後全部不再補逾時（行為退回 v1.79，推播照樣送得出去）。
            if (job.args !== job.rawArgs) {
              p = p.catch((e) => {
                if (!/'timeout' is an invalid option/.test(String(e && e.message))) throw e;
                cfg.requestTimeoutMs = 0;
                return call(job.rawArgs);
              });
            }
            const timer = setTimeout(release, cfg.slotTimeoutMs);
            if (timer && typeof timer.unref === 'function') timer.unref();
            // >>> v189-push-stats
            p.then((r) => { pushTally(r && r.statusCode ? r.statusCode : 201); }, (e) => { pushTally(e && e.statusCode ? e.statusCode : (/timeout|ETIMEDOUT/i.test(String(e && e.message)) ? 'timeout' : 'error')); });
            // <<< v189-push-stats
            p.then(job.resolve, job.reject).finally(() => { clearTimeout(timer); doneTotal++; release(); });
          });
        }
      };
      const queuedSendNotificationRef = function queuedSendNotification(...args) {
        // ⭐v1.80：沒指定逾時就補 30 秒（web-push 預設沒有逾時，推播服務卡住時連線會一直掛著、越積越多）
        //   逾時＝這筆推播失敗（web-push 會 reject、呼叫端照原本的失敗處理記一筆 log），不影響其他推播。
        //   ⚠ 不改呼叫端傳進來的物件（複製一份）；呼叫端自己有給 timeout 就照它的。
        const opt = args[2] && typeof args[2] === 'object' ? args[2] : {};
        const sendArgs = cfg.requestTimeoutMs > 0 && opt.timeout == null
          ? [args[0], args[1], { ...opt, timeout: cfg.requestTimeoutMs }, ...args.slice(3)]
          : args;
        return new Promise((resolve, reject) => {
          if (!batch) {
            const b = batch = [];
            queueMicrotask(() => {   // 這一段同步程式結束 ⇒ 這一批收尾，依大小分到兩條佇列
              batch = null;
              (b.length <= cfg.urgentBatchMax ? urgent : bulk).push(...b);
              const q = urgent.length + bulk.length;
              if (q > peakQueue) peakQueue = q;
              pump();
            });
          }
          batch.push({ args: sendArgs, rawArgs: args, resolve, reject });
        });
      };
      try { wp.sendNotification = queuedSendNotificationRef; } catch (_eRo) { /* 嚴格模式下唯讀物件會 throw，下面一起判斷 */ }
      // ⭐v1.80（審查 P2-1）：web-push 4.x 是純 ESM，require() 拿到的是唯讀的模組命名空間 ⇒ 上面的賦值會**靜默無效**。
      //   沒換成功就明講（排隊與逾時都沒生效，推播照舊一次送出），不可以印「已啟用」誤導排查。VM 請維持 web-push 3.x。
      if (wp.sendNotification !== queuedSendNotificationRef) {
        console.warn('[push] 推播排隊未啟用（web-push 模組唯讀，可能是 4.x 的 ESM 版；請維持 3.x），推播照舊一次送出');
        return;
      }
      // >>> v189-push-stats
      const _tallyTimer = setInterval(flushTally, 60000);
      if (_tallyTimer && typeof _tallyTimer.unref === 'function') _tallyTimer.unref();
      // <<< v189-push-stats
      wp.__ptcgPushQueue = { cfg, stats: () => ({ inflight, urgent: urgent.length, bulk: bulk.length, doneTotal, peakQueue }), tally: () => ({ ...tally, other: { ...tally.other } }), flushTally };   // v189-push-stats：tally／flushTally 給守衛用
      console.log('[push] 推播改為排隊送出（同時最多 ' + cfg.maxInflight + ' 筆，每筆逾時 ' + cfg.requestTimeoutMs + 'ms）');
    } catch (e) { console.warn('[push] 推播排隊未啟用（照舊一次送出）:', e && e.message); }
  })();
  // <<< v179-push-yield

  // ══ v1.28（v6.266）套牌戰績 GET /api/deck-stats 的兩支索引 ═════════════════
  //   查詢形狀＝`$or:[{'p1.deckId':X},{'p2.deckId':X}]` ⇒ 兩支單欄索引，planner 走 index union。
  //   ⚠⚠ **一定要 sparse**：matchRecords 已累積 18 萬筆，那些舊列沒有 deckId 這個欄位；
  //     非 sparse 索引會把每一筆都以 null 鍵收進去（索引白白多 18 萬個 entry，
  //     而且 `{'p1.deckId': null}` 這種查詢會掃到全部舊列）。sparse ⇒ 索引**從 0 筆開始長**，
  //     只有 v6.266 之後真的帶 deckId 的新列才進去。
  //   ⚠ 不阻塞事件迴圈：索引的實際建構跑在 **mongod 行程**，node 這端只是送一發非同步命令；
  //     這裡不 await、`.catch()` 兜底，且比照 rooms/TEVENTS 的先例**只在服務啟動時建一次**、
  //     絕不放進 request handler。
  //   ⚠ 索引不改變任何查詢結果（只換 query plan），既有 18.5 萬筆一個位元都沒動。
  //   ⚠⚠ 位置刻意**不**放在 rooms 索引旁邊：test-v6240 的抽取器把「rooms 索引那一行到
  //     /api/admin/oracle/rooms 註冊之間」整段當成 pre 區段抽出來執行（並斷言只建 1 條索引），
  //     插在那裡會讓那支既有守衛紅（本版實際踩過）。放在 matchRecords 自己的區塊旁邊也更合理。
  try {
    db.collection('matchRecords').createIndex({ 'p1.deckId': 1 }, { sparse: true }).catch(() => { /* best-effort，已存在即略過 */ });
    db.collection('matchRecords').createIndex({ 'p2.deckId': 1 }, { sparse: true }).catch(() => { /* best-effort，已存在即略過 */ });
  } catch (e) { /* db 尚未就緒時略過，不影響服務啟動 */ }

  // ══ v1.33（v6.276）錦標賽勝率的 sparse 索引 ═════════════════════════════════
  //   查詢形狀＝{'players.deckId': X}（multikey）。⚠⚠ 一定要 sparse：既有 ~875 筆歸檔的
  //   players[] 沒有 deckId 欄位 ⇒ 索引**從 0 筆開始長**，只收 v6.276 之後的新歸檔。
  //   同上一段：只在服務啟動時建一次、不 await、catch 兜底；實際建構跑在 mongod 行程。
  try {
    db.collection('tournamentArchives').createIndex({ 'players.deckId': 1 }, { sparse: true }).catch(() => { /* best-effort，已存在即略過 */ });
  } catch (e) { /* db 尚未就緒時略過，不影響服務啟動 */ }

  // ══ v1.28（v6.266）deckId 的單一淨化出口 ═════════════════════════════════════
  //   ⚠⚠ 定義在**所有 IIFE 之外**：消費端有兩個且分屬不同 closure ——
  //     makePlayerDoc（registerMatchRecords IIFE 內）與 GET /api/deck-stats
  //     （registerStatsEndpoints IIFE 內）。放進任何一個 IIFE 都會讓另一邊
  //     ReferenceError（v0.94／v1.01 兩次線上事故就是這樣炸的；node --check 抓不到）。
  //   ⚠ 允許的字元集刻意涵蓋 client 端 newDeck() 的**兩種** id：
  //     ①`crypto.randomUUID()`（36 字元，含 `-`）
  //     ②沒有 randomUUID 時的 fallback `d_<base36>_<base36>`（含 `_`）
  //     —— 只收白名單字元，長度 8~64；不合格一律回 null（**不是**丟例外、也不是回 400，
  //     見 /api/match-result 的用法：戰績本身絕不可以因為一個附加欄位寫不進去）。
  const DECK_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
  function sanitizeDeckId(v) {
    if (typeof v !== 'string') return null;
    const t = v.trim();
    return DECK_ID_RE.test(t) ? t : null;
  }
  // ⭐v6.276：把淨化出口掛上 app.locals 供【錦標賽 IIFE】使用 —— 錦標賽區塊是**另一個**
  //   closure（v0.94／v1.01／v6.269 的跨 IIFE 教訓），在那裡直接呼叫 sanitizeDeckId 會
  //   ReferenceError。消費端（/register 等）一律 handler 執行時才取，取不到 fail-closed
  //   ＝不寫 deckId（絕不因此擋報名）。
  try { app.locals = app.locals || {}; app.locals._sanitizeDeckId = sanitizeDeckId; } catch (e) { /* app 尚未就緒時略過 */ }
  // ⭐v6.282 好友功能：把中央讓路節拍掛上 app.locals 供【錦標賽 IIFE】內的 /api/friends/* 使用 ——
  //   同 v6.269 的跨 IIFE 教訓（adminScanYield 在本 closure，端點在另一個 IIFE）；消費端
  //   handler 執行時才取、取不到 fail-closed 回 503（絕不 fail-open 成「沒有讓路的迴圈」）。
  try { app.locals = app.locals || {}; app.locals._adminScanYield = adminScanYield; } catch (e) { /* app 尚未就緒時略過 */ }

    // ══ ⭐⭐⭐v6.269 休閒批的彙總（admin 📡 分頁的「🎮 休閒」子表）══════════════════
  //   ⚠ v6.261 雖然備好了 `?mode=casual`，但那個參數**只換掉 `rows`（120 筆明細）的來源**：
  //     byReason 走 `_aggAll.filter(!isCasualReason)`、sampleRttRows 寫死 `mode:{$ne:'casual'}`
  //     ⇒ 帶了 `?mode=casual` 也**拿不到任何休閒統計**（次數／上行分佈／棄權宣告全是空的）。
  //     所以本版不是「把既有回應換個 mode」，而是補一條**完全獨立**的路徑。
  //   ⭐ 錦標賽那一整段（byReason／slowRtt／sample／rows）一個位元都沒動 —— 走的是早退，
  //     守衛用內嵌 sha256 逐位元證明。
  //   ⚠⚠ 絕不可拖累錦標賽（pm2 是 fork_mode 單 instance ⇒ 與錦標賽同一個 node 行程）：
  //     ① cursor 逐筆（**不 toArray**）⇒ 同時駐留的記憶體是 O(1)；
  //     ② 每 200 筆走中央 `adminScanYield` 讓路（v6.242 的實測結論：
  //        **cursor 只解決記憶體、讓路才解決時間** —— 批內 `cursor.next()` 是已解決的
  //        promise，`await` 只排空 microtask，事件迴圈不會回頭跑玩家的 socket 回呼）；
  //     ③ 硬上限 `CASUAL_DIAG_SCAN_CAP` 筆，超過回 `capped:true` 讓畫面明講「只算了最近 N 筆」
  //        （**不可以**靜默截斷 —— 那會讓統計數字自己失真而沒人知道，v6.240~v6.242 的教訓）。
  //   ⚠ 量級：v6.261 估 +30~100 筆/日、7 天 TTL ⇒ 正常情況一次掃幾百筆，上限是保險不是常態。
  const CASUAL_DIAG_SCAN_CAP = 5000;
  const CASUAL_DIAG_ROWS_SHOWN = 120;
  // ⚠ 逐字對齊 oracle-admin/tournament/dump-client-monitor.cjs 的 uaShort()／quant()，
  //   否則 admin 畫面與 dump 的同一個數字會對不起來（兩份口徑漂移正是 v6.213/v6.261 要防的）。
  function _casualUaShort(ua) {
    if (!ua) return '(未知)';
    const s = String(ua);
    if (/iPhone|iPad|iPod/.test(s)) return 'iOS / Safari 系';
    if (/Android/.test(s)) return 'Android';
    if (/Windows/.test(s)) return 'Windows';
    if (/Macintosh|Mac OS/.test(s)) return 'macOS';
    if (/Linux/.test(s)) return 'Linux';
    return s.slice(0, 30);
  }
  function _casualQuant(arr, q) {
    if (!arr || !arr.length) return null;
    const a = arr.slice().sort(function (x, y) { return x - y; });
    return a[Math.min(a.length - 1, Math.floor(a.length * q))];
  }
  /**
   * ⚠⚠ 回傳的每一個數字都**只算休閒列**，永遠不可以跟錦標賽那幾塊相加或互相比較：
   *   ・錦標賽走 /action（伺服器權威推進，一次往返＝一個動作）；
   *   ・休閒是 client-authoritative（一個動作＝把整包盤面 40~48KB PUT 上去，最多 5 輪 GET+PUT）。
   * ⚠ 母體再縮一層：**只有已登入 email 帳號的休閒玩家會送**（tournIdentity 丟棄匿名身分）。
   * ⚠ 倖存者偏差：client 要累積 10 發**成功**推送才可能送出指紋
   *   ⇒ **上行完全爆掉的人在這裡看不見**（他們連指紋都送不出來）。
   * @param coll  tournamentClientDiag（傳進來而不是吃閉包，守衛才能餵假的 collection 實跑）
   */
  async function _buildCasualDiagReport(coll, since, hours) {
    const out = {
      hours: hours, mode: 'casual', casualApi: 1,   // casualApi ＝哨兵：舊伺服器沒有這個欄位
      rows: 0, players: 0, truncated: 0, scanned: 0, scanCap: CASUAL_DIAG_SCAN_CAP, capped: false,
      byReason: [], byVersion: [], byPlatform: [],
      push: { rowsWithPush: 0, p50med: null, p95med: null, p95max: null, maxmax: null, fail: 0 },
      forfeitClaim: { total: 0, granted: 0, rejected: 0, unknown: 0 },
      list: [],
      note: '休閒批與錦標賽批是兩個母體（client-authoritative 整包 PUT vs /action 伺服器權威），'
        + '兩邊的數字永遠不可以相加或互相比較。母體只涵蓋已登入 email 帳號的休閒玩家，'
        + '而且要累積 10 發成功推送才送得出指紋（上行完全爆掉的人看不見）。',
    };
    const uids = Object.create(null);
    const rMap = new Map(), verMap = new Map(), uaMap = new Map();
    const p50s = [], p95s = [], maxs = [];
    const cur = coll.find({ ts: { $gte: since }, mode: 'casual' }).sort({ ts: -1 }).limit(CASUAL_DIAG_SCAN_CAP);
    let scanned = 0;
    while (await cur.hasNext()) {
      const r = await cur.next();
      scanned++;
      // ⚠ 逐字對齊 dump 的 parseDiag()：**空字串也算解析不出來**（不是「這列內容是空物件」）。
      //   寫成 `JSON.parse(r.diag || '{}')` 會把空 diag 當成合法列 ⇒ 截斷數少算。
      let o = null;
      try { o = (r && r.diag) ? JSON.parse(r.diag) : null; } catch (e) { o = null; }
      if (!o || typeof o !== 'object') { o = null; }
      // ⚠ 截斷判定與 dump 的 classifyTrunc 同調：伺服器旗標 or JSON.parse 失敗。
      //   ⚠ 欄位缺席**不可以**被讀成「這列沒被切」（那只代表這是 v6.184 以前的舊列）。
      if ((r && r.truncated === true) || !o) out.truncated++;
      if (r && r.uid) uids[r.uid] = 1;
      const rk = (r && r.reason) || '(未標)';
      rMap.set(rk, (rMap.get(rk) || 0) + 1);
      const ver = (o && typeof o.ver === 'string') ? o.ver : '(未知)';
      verMap.set(ver, (verMap.get(ver) || 0) + 1);
      const plat = _casualUaShort(o && o.env && o.env.ua);
      uaMap.set(plat, (uaMap.get(plat) || 0) + 1);
      const ph = (o && o.push && typeof o.push === 'object') ? o.push : null;
      if (ph) {
        out.push.rowsWithPush++;
        if (typeof ph.p50 === 'number' && isFinite(ph.p50) && ph.p50 >= 0) p50s.push(ph.p50);
        if (typeof ph.p95 === 'number' && isFinite(ph.p95) && ph.p95 >= 0) p95s.push(ph.p95);
        if (typeof ph.max === 'number' && isFinite(ph.max) && ph.max >= 0) maxs.push(ph.max);
        // ⚠ 失敗／逾時那幾發**沒有**進 p50/p95（進去會把分佈整個灌爆），所以要單獨累加。
        if (typeof ph.fail === 'number' && isFinite(ph.fail)) out.push.fail += ph.fail;
      }
      if (rk === 'casual-forfeit-claim') {
        out.forfeitClaim.total++;
        const c = (o && o.claim && typeof o.claim === 'object') ? o.claim : null;
        if (!c || typeof c.granted !== 'boolean') out.forfeitClaim.unknown++;
        else if (c.granted) out.forfeitClaim.granted++;
        else out.forfeitClaim.rejected++;
      }
      if (out.list.length < CASUAL_DIAG_ROWS_SHOWN) {
        out.list.push({
          ts: (r && r.ts) || 0, email: (r && r.email) || null, room: (r && r.room) || '', reason: rk,
          ver: (o && typeof o.ver === 'string') ? o.ver : null,
          push: ph, claim: (o && o.claim) || null,
          truncated: !!(r && r.truncated === true),
          rawLen: (r && typeof r.rawLen === 'number' && isFinite(r.rawLen)) ? r.rawLen : null,
          diag: (r && r.diag) || '',
        });
      }
      const _y = adminScanYield(scanned); if (_y) await _y;   // ⚠ 每 200 筆讓路（v6.242）
    }
    out.scanned = scanned;
    out.rows = scanned;
    out.capped = scanned >= CASUAL_DIAG_SCAN_CAP;
    out.players = Object.keys(uids).length;
    out.push.p50med = _casualQuant(p50s, 0.5);
    out.push.p95med = _casualQuant(p95s, 0.5);
    out.push.p95max = p95s.length ? Math.max.apply(null, p95s) : null;
    out.push.maxmax = maxs.length ? Math.max.apply(null, maxs) : null;
    const _toArr = function (m, key) {
      return [...m.entries()].map(function (e) { const o2 = { n: e[1] }; o2[key] = e[0]; return o2; })
        .sort(function (a, b) { return b.n - a.n; });
    };
    out.byReason = _toArr(rMap, 'reason');
    out.byVersion = _toArr(verMap, 'ver');
    out.byPlatform = _toArr(uaMap, 'platform');
    return out;
  }
  // ⚠⚠ 跨 IIFE 橋接（v0.94／v1.01 的教訓，與 v6.229 的 _archetypeEnrichRooms 同一手法）：
  //   本 helper 必須定義在**這個**區塊（中央 adminScanYield 在這裡），
  //   但消費端 `/api/tournament/admin/clientdiag` 在檔尾的另一個 IIFE 裡、看不到這個 closure
  //   ⇒ 掛 app.locals，由那邊在 **handler 執行時**才取（註冊時取會拿到 undefined）。
  app.locals = app.locals || {};
  app.locals._buildCasualDiagReport = _buildCasualDiagReport;

  (function registerMatchRecords() {
    // Rate-limit POST /api/match-result：避免惡意 client 灌資料
    const MR_RATE_WINDOW = 60 * 1000;
    const MR_RATE_MAX = 10;           // 每分鐘最多 10 筆 per IP（正常一場結束才 1 筆）
    const mrRateBuckets = new Map();

    function mrRateLimitCheck(ip) {
      const now = Date.now();
      const arr = (mrRateBuckets.get(ip) || []).filter(t => now - t < MR_RATE_WINDOW);
      if (arr.length >= MR_RATE_MAX) {
        mrRateBuckets.set(ip, arr);
        return false;
      }
      arr.push(now);
      mrRateBuckets.set(ip, arr);
      return true;
    }

    // 讀 JSON body helper
    function mrReadJsonBody(req) {
      return new Promise((resolve, reject) => {
        if (req.body && typeof req.body === 'object') return resolve(req.body);
        let data = '';
        req.on('data', chunk => { data += chunk; if (data.length > 100 * 1024) { reject(new Error('payload too large')); req.destroy(); } });
        req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
        req.on('error', reject);
      });
    }

    // 驗證 payload — 必要欄位 + 型別 sanity
    // v0.10: 接受 cardCounts (新格式 Record<id,count>) 或 cardIds (舊格式 string[])，兩者擇一即可
    function mrValidateRecord(rec) {
      if (!rec || typeof rec !== 'object') return 'payload not object';
      if (typeof rec.matchId !== 'string' || !rec.matchId) return 'matchId required';
      if (typeof rec.endedAt !== 'number' || rec.endedAt < 0) return 'endedAt required';
      if (rec.winner !== null && rec.winner !== 0 && rec.winner !== 1) return 'winner must be 0|1|null';
      if (typeof rec.finalTurn !== 'number') return 'finalTurn required';
      if (!rec.p1 || !rec.p2) return 'p1/p2 required';
      for (const side of ['p1', 'p2']) {
        const s = rec[side];
        if (typeof s.name !== 'string') return side + '.name required';
        const hasCounts = s.cardCounts && typeof s.cardCounts === 'object' && !Array.isArray(s.cardCounts);
        const hasIds = Array.isArray(s.cardIds);
        if (!hasCounts && !hasIds) return side + '.cardCounts or .cardIds required';
        if (hasCounts) {
          const keys = Object.keys(s.cardCounts);
          if (keys.length > 100) return side + '.cardCounts has too many keys';
          for (const k of keys) {
            if (typeof s.cardCounts[k] !== 'number' || s.cardCounts[k] < 0 || s.cardCounts[k] > 60) {
              return side + '.cardCounts[' + k + '] out of range (0-60)';
            }
          }
        }
        if (hasIds && s.cardIds.length > 100) return side + '.cardIds too long';
      }
      if (rec.mode !== 'local' && rec.mode !== 'online') return 'mode must be local|online';
      return null;
    }

    // v0.10: 把 client 端 p1/p2 payload 整成存進 DB 的 doc shape
    //   - 接受 cardCounts (新) 或 cardIds (舊)
    //   - 若兩者都沒 → 存空 cardCounts {}
    //   - 字元限長：name 60, email 120
    //   - cardCounts 最多 100 keys，每個 count 0-60（validate 已過濾，這裡再 sanitize 一次）
    function mrEmail(raw) {
      return typeof raw === 'string' ? raw.trim().toLowerCase() || null : null;
    }
    function makePlayerDoc(p) {
      const doc = {
        name: String(p.name).substring(0, 60),
        email: mrEmail(p.email)?.slice(0, 120) || null,
        cardCounts: {},
      };
      if (p.cardCounts && typeof p.cardCounts === 'object' && !Array.isArray(p.cardCounts)) {
        // 直接 sanitize cardCounts
        const keys = Object.keys(p.cardCounts).slice(0, 100);
        for (const k of keys) {
          const v = Number(p.cardCounts[k]);
          if (Number.isFinite(v) && v > 0 && v <= 60) {
            doc.cardCounts[String(k)] = Math.floor(v);
          }
        }
      } else if (Array.isArray(p.cardIds)) {
        // 舊客戶端 fallback：cardIds[] → cardCounts (每張視為 1)
        for (const id of p.cardIds.slice(0, 100)) {
          doc.cardCounts[String(id)] = 1;
        }
      }
      // v1.28（v6.266）套牌戰績：收下 client 送來的 deckId（牌組的穩定 UUID）。
      // ⚠⚠ **只有真的送來且合格才加這個欄位** —— 沒送就一個位元都不動，
      //   舊 payload 產出的 doc 與 v6.265 逐位元相同（守衛 test-v6266 的【正對照】
      //   用 JSON.stringify 逐字比對過，含 key 的順序）。
      // ⚠ 絕不寫 `doc.deckId = null`：欄位缺席才是「這是舊列／本機對戰」的唯一表示法，
      //   寫成 null 會讓 sparse 索引把它收進去（sparse 只跳過**缺席**，不跳過 null）。
      const _did = sanitizeDeckId(p && p.deckId);
      if (_did) doc.deckId = _did;
      return doc;
    }

    // >>> PTCG-PLAYER-IDENTITY-START (守衛 test-v6282-friends-p0.mjs 會把這一段抽出來實跑)
    // v1.36（v6.282）好友功能 P0：`playerIdentity` 對照表（email ↔ 最近 uid ↔ 最近暱稱）。
    //   為什麼需要：大廳列表回應裡只有 seats[].uid（email 已被 v1.20 剝成 null），而好友表以
    //   email 為 key ⇒ 好友清單回應要附上每個好友「目前的 uid」，client 才比對得出哪一間是好友的房。
    //   ⭐ 接點＝下方 /api/match-result 的 PTCG-MATCH-EMAIL-ENRICH 段：那一發 findOne 本來就
    //     一起投影 seats.uid＋seats.email（v6.220 起線上 client 送來的 email 一律 null ⇒ _needEmail
    //     恆真 ⇒ 每一場線上對局都會發），這裡只是把已經在手上的 uid/email 順手寫進對照表 ⇒
    //     **零額外查詢、不在熱路徑（每場一次、game-over 才發）、fire-and-forget（不 await、.catch()）**。
    //   ⚠ 不選 PUT /api/rooms 的回填 middleware：那是每個動作都會走的熱路徑（佔全站 94% 流量），
    //     而建房 POST 在核心 server.js（不在 repo 內）沒有掛點；兩者的 seat.email 同樣是 client
    //     自報（Firebase auth.currentUser.email），可信度相同，沒有選它的理由。
    //   ⚠ makePlayerDoc 不存 uid（只有 name/email/cardCounts/deckId）⇒ uid 只能從 seats[] 拿。
    //   ⚠⚠ uid 的真身：正式站的 seats[].uid 是 Oracle 匿名 JWT 發的 per-瀏覽器 uid（localStorage
    //     ptcg_oracle_uid），不是 Firebase uid；換裝置／清資料／401 續簽都會換 ⇒ 這張表記的是
    //     「最近一次完成對局的瀏覽器」，並保留最近 5 個（uids）給 client 一起比對。
    //   ⚠ 只記 p1/p2；email 不合格或 uid 缺席一律跳過；任何失敗都不影響戰績寫入。
    //   ⚠⚠ v1.37（v6.286）對抗性審查【2】：**不再寫 nick**。/api/match-result 沒有任何身分驗證（只有 IP 限流＋
    //     形狀檢查），payload 的 p1/p2.name 與 rooms.seats[].email 都是 client 自報 ⇒ 任何人 POST 一發就能把
    //     受害者在所有人好友名單裡的顯示名改掉（審查者用 harness 實證）。暱稱改由 friendships 自己的 nickA/nickB
    //     快照供應（見 _frPublic）。`names` 參數保留是為了不動 enrich 段的呼叫行（守衛 test-v6282 F1/F3 逐字鎖），
    //     helper 內**忽略**它。⚠ uid 同樣來自這條未驗證路徑（seats[].uid＋seats[].email 都是 client 自報）——
    //     本版保留（大廳「好友的房」標示靠它），但它只能當提示、不能當身分憑證；根治需要 client 改送自己的
    //     Oracle uid 到驗過 token 的 /api/friends/list（server 先上），見 docs/changelog-internal.md v6.286。
    //   ⚠ 既有 playerIdentity 文件裡已寫入的 nick 欄位原樣保留（不刪不改），只是不再有任何消費點。
    function recordPlayerIdentity(db, seats, _namesIgnored) {
      try {
        if (!db || !Array.isArray(seats)) return 0;
        const now = Date.now();
        let n = 0;
        for (let i = 0; i < 2 && i < seats.length; i++) {
          const s = seats[i];
          if (!s || typeof s !== 'object') continue;
          const em = (typeof s.email === 'string') ? s.email.trim().toLowerCase() : '';
          const uid = (typeof s.uid === 'string') ? s.uid.trim() : '';
          if (!em || em.length > 254 || em.indexOf('@') <= 0 || !uid || uid.length > 128) continue;
          const $set = { uid, uidAt: now, updatedAt: now };   // v1.37：不再寫 nick（理由見上）
          n++;
          Promise.resolve().then(() => db.collection('playerIdentity').updateOne(
            { _id: em },
            { $set, $setOnInsert: { createdAt: now }, $push: { uids: { $each: [{ uid, at: now }], $slice: -5 } } },
            { upsert: true },
          )).catch(() => { /* fire-and-forget：對照表寫失敗不影響戰績 */ });
        }
        return n;
      } catch (e) { return 0; }
    }
    // <<< PTCG-PLAYER-IDENTITY-END

    // >>> v6660-verified-profile-win
    async function verifyProfileMatchWinner(req, doc, room) {
      const state = room && room.gameState;
      if (!adminAuth || doc.mode !== 'online' || doc.vsAI || room?.status !== 'ended' ||
          state?.phase !== 'game-over' || state.id !== doc._id || state.winner !== doc.winner ||
          (state.winner !== 0 && state.winner !== 1)) return null;
      const [first, second] = Array.isArray(room.seats) ? room.seats : [];
      if (!first?.uid || !second?.uid || first.uid === second.uid) return null;
      const firstEmail = mrEmail(first.email);
      const secondEmail = mrEmail(second.email);
      if (firstEmail && firstEmail === secondEmail) return null;
      const email = state.winner === 0 ? firstEmail : secondEmail;
      const token = /^Bearer\s+(.+)$/.exec(req.headers.authorization || '')?.[1];
      if (!email || !token || !Number.isInteger(state.turn) || state.turn < 1 ||
          (typeof state.winReason === 'string' && /無回應/.test(state.winReason) && state.turn < 2)) return null;
      try {
        const identity = await adminAuth.verifyIdToken(token);
        if (identity.firebase?.sign_in_provider === 'anonymous' ||
            mrEmail(identity.email) !== email) return null;
        return { email, winner: state.winner, finalTurn: state.turn,
          winReason: typeof state.winReason === 'string' ? state.winReason.slice(0, 200) : '' };
      } catch (_e) { return null; }
    }
    // <<< v6660-verified-profile-win

    app.post('/api/match-result', async (req, res) => {
      const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();
      if (!mrRateLimitCheck(ip)) {
        return res.status(429).json({ error: '請求過於頻繁（每分鐘最多 10 筆）' });
      }
      let body;
      try { body = await mrReadJsonBody(req); }
      catch (e) { return res.status(400).json({ error: 'JSON body 解析失敗：' + e.message }); }

      const err = mrValidateRecord(body);
      if (err) return res.status(400).json({ error: err });

      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });

      try {
        // 用 matchId 為 _id，upsert 防重複（client 端可能多次 fire）。
        const doc = {
          _id: body.matchId,
          roomCode: typeof body.roomCode === 'string' ? body.roomCode.trim().toUpperCase().slice(0, 12) || null : null,
          mode: body.mode,
          vsAI: !!body.vsAI,
          aiSide: typeof body.aiSide === 'number' ? body.aiSide : null,
          winner: body.winner,
          winReason: typeof body.winReason === 'string' ? body.winReason.substring(0, 200) : '',
          finalTurn: body.finalTurn,
          durationMs: typeof body.durationMs === 'number' ? body.durationMs : 0,
          startedAt: typeof body.startedAt === 'number' ? body.startedAt : null,
          endedAt: body.endedAt,
          p1: makePlayerDoc(body.p1),
          p2: makePlayerDoc(body.p2),
          ip,  // for abuse audit
          createdAt: new Date(),
        };
        // >>> v159-first-seat
        // ⭐v1.59（站長 2026-10-10：牌組原型要另外算「先攻／後攻勝率」）：client（v6.524 起）送 firstPlayerIdx ⇒ 記 firstSeat（0＝p1 先攻）。
        //   ⚠ 只有 0／1 才寫；沒送（舊 client）就一個位元都不動，doc 與 v1.58 逐位元相同（欄位缺席＝不知道誰先攻）。
        if (body.firstPlayerIdx === 0 || body.firstPlayerIdx === 1) doc.firstSeat = body.firstPlayerIdx;
        // <<< v159-first-seat
        // >>> v193-ranked-record-mark
        // ⭐v1.93 積分賽房的對局標成 ranked（⭐v1.94 起不再用於資格，留給之後的統計分開積分賽對局）。判準：房號在記憶體的積分賽房名單上（v190 區塊的 _rkIsRankedRoom，
        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。
        //   不採信玩家端旗標（偽造會讓對手的紀錄被誤分類）。重啟後名單還沒載入時寫進來的紀錄，由結算時依對局 id 補標，
        //   配對上也記著對局 id（gameId／recGameId）。一般對局的紀錄一個欄位都不多。
        //   ⭐v1.95 房號在名單上只是「候選」：要等下面戰報本來就做的那一次房間讀取，由 v190 區塊的 _rkRecordIsRanked 核對房間實例與對局 id
        //   （舊積分賽房結束後同房號開的一般房不會被誤標；晚到的正確積分戰報以鎖定的首局 id 認回）。不多讀 DB。
        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;
        const _rkCand = doc.mode === 'online' && !!doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode);
        let _rkRoomSeen = null;
        // <<< v193-ranked-record-mark
        let verifiedWin = null;
        // >>> PTCG-MATCH-EMAIL-ENRICH-START (守衛會抽出實跑)
        // 線上紀錄的 Email 取自房間座位，查不到時保留 null。上報及終局核實共用既有房間查詢。
        // v1.28(v6.266): **deckId 併進同一發 findOne**(套牌戰績)。
        //   ⚠⚠ 為什麼一定要走「房間 seat」而不能只靠 payload：/api/match-result 是
        //     `$setOnInsert` ⇒ **只有先送到的那一發會落地**，而每個 client 只知道
        //     「自己」用了哪一副牌(對手的 deckId 在對手瀏覽器的 localStorage 裡)
        //     ⇒ 只靠 payload 的話，慢的那一側永遠缺 deckId、對局有一半會是瘸的。
        //   ⚠ seats[].deckId 是 **client 下一版才會寫入**的欄位(本版 server 先上;
        //     白名單會丟掉 client 送來的新欄位，所以順序不能反)。現在補不到 ⇒ 什麼都不寫。
        //   ⚠ 一律 fail-open：查不到／欄位不合格／DB 掛 → 戰績照常寫入，只是少一個欄位。
        // 線上身分須由房間補齊。查不到時省略上報者自填的 Email。
        if (doc.mode === 'online') {
          doc.p1.email = null;
          doc.p2.email = null;
        }
        try {
          const _needDeckId = !doc.p1.deckId || !doc.p2.deckId;
          if (doc.roomCode && (doc.mode === 'online' || _needDeckId)) {
            const _rm = await db.collection('rooms').findOne(
              { _id: doc.roomCode },
              { projection: { 'seats.uid': 1, 'seats.email': 1, 'seats.deckId': 1, status: 1, ...((typeof _rkCand !== 'undefined' && _rkCand) ? { createdAt: 1 } : {}),
                'gameState.id': 1, 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1 } },
            );
            if (typeof _rkCand !== 'undefined' && _rkCand) _rkRoomSeen = _rm || null;   // ⭐v1.95 積分賽候選：留下這次讀到的房間給下面核對
            const _st = _rm && Array.isArray(_rm.seats) ? _rm.seats : [];
            if (doc.mode === 'online') {
              doc.p1.email = mrEmail(_st[0]?.email)?.slice(0, 120) || null;
              doc.p2.email = mrEmail(_st[1]?.email)?.slice(0, 120) || null;
              verifiedWin = await verifyProfileMatchWinner(req, doc, _rm);
            }
            // 牌組 ID 保留舊版相容性：上報者已提供合法牌組時，房間只補另一側空值。
            if (!doc.p1.deckId && _st[0]) { const _d = sanitizeDeckId(_st[0].deckId); if (_d) doc.p1.deckId = _d; }
            if (!doc.p2.deckId && _st[1]) { const _d = sanitizeDeckId(_st[1].deckId); if (_d) doc.p2.deckId = _d; }
            // v1.36(v6.282) 好友功能:playerIdentity 對照表(email ↔ 最近 uid ↔ 暱稱)順手寫 —— 同一發 findOne
            //   已把 seats.uid+seats.email 拿在手上 ⇒ 零額外查詢;helper 內 fire-and-forget。
            //   typeof 守衛:test-v6220/test-v6266 只用 db/doc/sanitizeDeckId 把這一段抽出來跑,那裡沒有這支 helper。
            if (typeof recordPlayerIdentity === 'function') recordPlayerIdentity(db, _st, [doc.p1 && doc.p1.name, doc.p2 && doc.p2.name]);
          }
        } catch (_e) { /* email/deckId 補寫失敗不影響戰績寫入 */ }
        // <<< PTCG-MATCH-EMAIL-ENRICH-END
        const write = { $setOnInsert: doc };
        if (verifiedWin) {
          // 後到的已驗證勝方上報可補記勝場，並校正早到的舊版戰報終局欄位。
          write.$set = { profileVerifiedWinner: verifiedWin.email, roomCode: doc.roomCode, mode: 'online',
            vsAI: false, winner: verifiedWin.winner, finalTurn: verifiedWin.finalTurn, winReason: verifiedWin.winReason };
          for (const key of Object.keys(write.$set)) delete doc[key];
        }
        // >>> v193-ranked-record-mark-write
        // ⭐v1.93 紀錄可能已由對手先寫入（$setOnInsert 不會再寫）⇒ ranked 走 $set（同一欄位不可同時出現在兩邊）
        //   ⭐v1.95 判準只有一份（v190 區塊的 _rkRecordIsRanked）：用上面戰報那一次讀到的房間核對房間實例與對局 id
        const _rkRec = app.locals && app.locals.ptcgRankedRecord;
        if (_rkCand && typeof _rkRec === 'function' && _rkRec(doc.roomCode, _rkRoomSeen, body.matchId)) write.$set = { ...(write.$set || {}), ranked: true };
        // <<< v193-ranked-record-mark-write
        // upsert — 已存在的 matchId 不會 dup（同場 game-over 多次觸發保護）
        const result = await db.collection('matchRecords').updateOne(
          { _id: body.matchId },
          write,
          { upsert: true }
        );
        const inserted = result.upsertedCount === 1;
        if (inserted) {
          console.log('[match-record] new match ' + body.matchId + ' p1=' + doc.p1.name + ' vs p2=' + doc.p2.name + ' winner=' + body.winner + ' from ' + ip);
        }
        res.json({ ok: true, inserted });
      } catch (e) {
        console.warn('[match-record] insert error:', e.message);
        res.status(500).json({ error: '寫入失敗: ' + e.message });
      }
    });

    app.get('/api/admin/match-records', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const limit = Math.min(parseInt(req.query.limit) || 50, 500);
      const skip = parseInt(req.query.skip) || 0;
      // v0.29：改用 $and 組合條件，支援「全站搜尋」q（房號/玩家名/email 模糊）+ cardIds（牌組含此卡）。
      const and = [];
      // mode filter（roomCode 判斷：有房號=線上、無=本機）
      if (req.query.mode === 'online') and.push({ roomCode: { $type: 'string' } });
      else if (req.query.mode === 'local') and.push({ roomCode: null });
      if (req.query.since) and.push({ endedAt: { $gte: parseInt(req.query.since) } });
      // 向後相容：舊 email 精確 filter
      if (req.query.email) and.push({ $or: [{ 'p1.email': req.query.email }, { 'p2.email': req.query.email }] });
      // v0.29 全站搜尋：q 對 房號/p1+p2 的 name/email 做 case-insensitive 模糊比對；
      //   cardIds（client 把寶可夢名解析成的卡 id 清單）對 p1/p2.cardCounts 做「含此卡」比對（牌組搜尋）。
      const q = String(req.query.q || '').trim();
      const cardIds = req.query.cardIds
        ? String(req.query.cardIds).split(',').map(s => s.trim()).filter(Boolean).slice(0, 300)
        : [];
      // >>> v148-admin-match-arch
      // v1.48：q 對上某條原型規則名（或「未分類」）時，在同一組篩選（模式／時間／email，尚未加 q）裡
      //   依 endedAt 由新到舊最多掃 MR_ARCH_SCAN_CAP 筆（只取 _id＋雙方 cardCounts），命中的 _id 併進 $or。
      //   原型是即時算的、不在文件裡 ⇒ 只能這樣掃；被截斷時 archScan.capped=true，前端一定要講明白。
      const MR_ARCH_SCAN_CAP = 5000;
      let _mArchScan = null;
      let _mArchIds = null;
      //   ⚠ 整段包 try：原型掃描失敗就略過（其他搜尋照常），絕不可讓 reject 逃出 handler（請求會掛住）。
      try {
        // v1.49：掃描＋分類改走中央 _archetypeScanIds（邊掃邊讓路，不再 limit(5000).toArray() 卡住全站）
        if (q && app.locals && typeof app.locals._archetypeNameMatches === 'function'
            && typeof app.locals._archetypeScanIds === 'function'
            && typeof app.locals._matchRecordEntriesList === 'function'
            && await app.locals._archetypeNameMatches(q)) {
          const _baseF = and.length ? { $and: and.slice() } : {};
          const _cur = db.collection('matchRecords')
            .find(_baseF, { projection: { _id: 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1 } })
            .sort({ endedAt: -1 });
          const _r = await app.locals._archetypeScanIds(_cur, MR_ARCH_SCAN_CAP, q, app.locals._matchRecordEntriesList);
          _mArchIds = _r.ids;
          _mArchScan = { scanned: _r.scanned, cap: MR_ARCH_SCAN_CAP, capped: _r.scanned >= MR_ARCH_SCAN_CAP, matched: _mArchIds.length };
        }
      } catch (e) {
        console.warn('[admin match-records] archetype scan skipped:', e && e.message);
        _mArchIds = null; _mArchScan = null;
      }
      // <<< v148-admin-match-arch
      if (q || cardIds.length) {
        const or = [];
        if (q) {
          const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          or.push({ roomCode: rx }, { 'p1.name': rx }, { 'p2.name': rx }, { 'p1.email': rx }, { 'p2.email': rx });
        }
        for (const id of cardIds) {
          or.push({ ['p1.cardCounts.' + id]: { $gt: 0 } }, { ['p2.cardCounts.' + id]: { $gt: 0 } });
        }
        // >>> v148-admin-match-arch
        if (_mArchIds && _mArchIds.length) or.push({ _id: { $in: _mArchIds } });
        // <<< v148-admin-match-arch
        if (or.length) and.push({ $or: or });
      }
      const filter = and.length ? { $and: and } : {};
      try {
        const [records, total] = await Promise.all([
          db.collection('matchRecords')
            .find(filter)
            .sort({ endedAt: -1 })
            .skip(skip)
            .limit(limit)
            .toArray(),
          db.collection('matchRecords').countDocuments(filter),
        ]);
        // >>> v148-admin-match-arch
        // v1.48：每筆補 p1/p2.archetype（失敗就不補 ⇒ 前端退回「⚔️ 主力打手」，列表照常）
        try {
          if (app.locals && typeof app.locals._archetypeEnrichMatchRecords === 'function') {
            await app.locals._archetypeEnrichMatchRecords(records);
          }
        } catch (e) { console.warn('[admin match-records] archetype enrich failed:', e && e.message); }
        // <<< v148-admin-match-arch
        res.json({ records, total, limit, skip, archScan: _mArchScan });
      } catch (e) {
        console.warn('[admin match-records] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // v0.11：DELETE 單筆 — admin 測試資料清理用，避免污染後續 Phase 2 統計
    app.delete('/api/admin/match-records/:matchId', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const matchId = String(req.params.matchId || '').trim();
      if (!matchId) return res.status(400).json({ error: 'matchId required' });
      try {
        const result = await db.collection('matchRecords').deleteOne({ _id: matchId });
        if (result.deletedCount === 0) {
          return res.status(404).json({ error: 'matchRecord not found: ' + matchId });
        }
        console.log('[match-record] deleted matchId=' + matchId + ' by admin=' + (req.adminUser?.email || 'unknown'));
        res.json({ ok: true, deletedCount: result.deletedCount });
      } catch (e) {
        console.warn('[match-record delete] error:', e.message);
        res.status(500).json({ error: '刪除失敗: ' + e.message });
      }
    });

    console.log('[match-records] v0.2 endpoints registered: POST /api/match-result + GET/DELETE /api/admin/match-records');
  })();

  // ═════════════════════════════════════════════════════════════════════════════
  // v0.12 Phase 2a — Tier 1 統計 endpoints + cardTags collection
  //   GET /api/admin/stats/overview  (1.1 總場次 / 1.2 先攻後攻勝率 / 1.3 對戰時長回合 / 1.4 勝因)
  //   GET /api/admin/stats/cards     (1.5-1.8 卡牌使用率原始資料，admin 端做 supertype 分群)
  //   GET /api/admin/cards/tags      (列出所有 cardTags — 給 admin 端 cache)
  //   POST /api/admin/cards/tags/:cardId  (toggle/upsert tag — 給「⭐ 標支援型」按鈕用)
  // ═════════════════════════════════════════════════════════════════════════════
  (function registerStatsEndpoints() {
    // >>> v161-first-seat
    // ⭐v1.61（站長 2026-10-11「1 要改」）：1.2 先攻後攻勝率原本把 p1（建房者）當先攻 ⇒ 錯。
    //   v1.59 起 matchRecords 記了 firstSeat（0＝p1 先攻、1＝p2 先攻；v6.524 以前的對戰沒有）。
    //   只算知道誰先攻的場；firstWin＝勝方座位等於先攻座位，secondWin＝勝方是另一個座位，draws 沿用原本 winner===null 的口徑。
    //   回應欄位改名（firstWin／secondWin），舊的 p1Win／p2Win 不再回 ⇒ admin 靠欄位名分辨新舊伺服器，不會把錯的數字當成先攻。
    const FIRST_SEAT_KNOWN = { firstSeat: { $in: [0, 1] } };
    const FIRST_MOVER_GROUP = {
      _id: null,
      firstWin: { $sum: { $cond: [{ $and: [{ $in: ['$winner', [0, 1]] }, { $eq: ['$winner', '$firstSeat'] }] }, 1, 0] } },
      secondWin: { $sum: { $cond: [{ $and: [{ $in: ['$winner', [0, 1]] }, { $ne: ['$winner', '$firstSeat'] }] }, 1, 0] } },
      draws: { $sum: { $cond: [{ $eq: ['$winner', null] }, 1, 0] } },
    };
    // <<< v161-first-seat
    // 1.1-1.4 對戰總覽 — 單一 aggregate 跑 N 個 $facet
    // v0.12 + 全局 ?mode=online|local 過濾（玩家要區分線上 vs 本機統計）
    app.get('/api/admin/stats/overview', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const now = Date.now();
      const ONE_DAY = 24 * 60 * 60 * 1000;
      // 全局 mode filter — 在 $facet 之前先過濾
      const baseMatch = {};
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      try {
        const pipeline = [];
        if (Object.keys(baseMatch).length > 0) pipeline.push({ $match: baseMatch });
        pipeline.push({ $facet: {
            // 1.1 總場次 — 各類別 count
            totals: [
              { $group: {
                _id: null,
                all: { $sum: 1 },
                online: { $sum: { $cond: [{ $and: [{ $ne: ['$roomCode', null] }, { $ne: ['$roomCode', ''] }] }, 1, 0] } },
                local: { $sum: { $cond: [{ $or: [{ $eq: ['$roomCode', null] }, { $eq: ['$roomCode', ''] }] }, 1, 0] } },
                vsAI: { $sum: { $cond: ['$vsAI', 1, 0] } },
                humanOnly: { $sum: { $cond: ['$vsAI', 0, 1] } },
              }},
              { $project: { _id: 0 } },
            ],
            new24h: [{ $match: { endedAt: { $gte: now - ONE_DAY } } }, { $count: 'n' }],
            // v0.25：前 24h（24–48h 前）給 1.1 成長率比較
            new24hPrev: [{ $match: { endedAt: { $gte: now - 2 * ONE_DAY, $lt: now - ONE_DAY } } }, { $count: 'n' }],
            new7d: [{ $match: { endedAt: { $gte: now - 7 * ONE_DAY } } }, { $count: 'n' }],
            new30d: [{ $match: { endedAt: { $gte: now - 30 * ONE_DAY } } }, { $count: 'n' }],
            // 1.2 先攻後攻勝率（可選 filter：只看真人對戰）
            firstMover: [
              { $match: FIRST_SEAT_KNOWN },
              { $group: FIRST_MOVER_GROUP },   // v161-first-seat：用真正的先攻座位 firstSeat（原：p1 當先攻）
              { $project: { _id: 0 } },
            ],
            firstMoverHumanOnly: [
              { $match: { $and: [{ vsAI: { $ne: true } }, FIRST_SEAT_KNOWN] } },
              { $group: FIRST_MOVER_GROUP },   // v161-first-seat：用真正的先攻座位 firstSeat（原：p1 當先攻）
              { $project: { _id: 0 } },
            ],
            firstMoverOnlineOnly: [
              { $match: { $and: [{ roomCode: { $type: 'string' } }, { vsAI: { $ne: true } }, FIRST_SEAT_KNOWN] } },
              { $group: FIRST_MOVER_GROUP },   // v161-first-seat：用真正的先攻座位 firstSeat（原：p1 當先攻）
              { $project: { _id: 0 } },
            ],
            // 1.3 對戰時長 / 回合（avg + bucket histogram）
            durationAvg: [
              { $match: { durationMs: { $gt: 0 } } },
              { $group: { _id: null, avg: { $avg: '$durationMs' }, count: { $sum: 1 } } },
              { $project: { _id: 0 } },
            ],
            durationHistogram: [
              { $match: { durationMs: { $gt: 0 } } },
              { $bucket: {
                groupBy: '$durationMs',
                boundaries: [0, 300000, 600000, 900000, 1200000, 1500000, 1800000, 2400000, 3000000, 3600000],
                default: '60+',
                output: { count: { $sum: 1 } },
              }},
            ],
            turnsAvg: [
              { $match: { finalTurn: { $gt: 0 } } },
              { $group: { _id: null, avg: { $avg: '$finalTurn' }, count: { $sum: 1 } } },
              { $project: { _id: 0 } },
            ],
            turnsDistribution: [
              { $match: { finalTurn: { $gt: 0 } } },
              { $group: { _id: '$finalTurn', count: { $sum: 1 } } },
              { $sort: { _id: 1 } },
              { $limit: 40 },  // turn 1 - 40, 超過會被截
            ],
            // 1.4 勝因分佈
            winReasons: [
              { $match: { winReason: { $ne: '' } } },
              // v0.30: 加入「是否第一回合(含開局設置)結束」維度，讓 1.4 勝因分佈能區分
              //   第一回合離開(開房者掛機) vs 其他回合離開(中途認輸放棄)。finalTurn<=1 視為第一回合。
              { $group: { _id: { r: '$winReason', ft: { $lte: ['$finalTurn', 1] } }, count: { $sum: 1 } } },
              { $sort: { count: -1 } },
              { $limit: 100 },
            ],
          }});
        const [agg] = await db.collection('matchRecords').aggregate(pipeline).toArray();

        const unwrap = (arr, fallback) => (arr && arr[0]) ? arr[0] : fallback;
        const unwrapCount = (arr) => (arr && arr[0]) ? arr[0].n : 0;

        res.json({
          total: unwrap(agg.totals, { all: 0, online: 0, local: 0, vsAI: 0, humanOnly: 0 }),
          new24h: unwrapCount(agg.new24h),
          new24hPrev: unwrapCount(agg.new24hPrev),
          new7d: unwrapCount(agg.new7d),
          new30d: unwrapCount(agg.new30d),
          firstMover: {
            all: unwrap(agg.firstMover, { firstWin: 0, secondWin: 0, draws: 0 }),   // v161-first-seat
            humanOnly: unwrap(agg.firstMoverHumanOnly, { firstWin: 0, secondWin: 0, draws: 0 }),
            onlineHumanOnly: unwrap(agg.firstMoverOnlineOnly, { firstWin: 0, secondWin: 0, draws: 0 }),
          },
          duration: {
            avgMs: unwrap(agg.durationAvg, { avg: 0 }).avg || 0,
            sampleCount: unwrap(agg.durationAvg, { count: 0 }).count || 0,
            histogram: agg.durationHistogram || [],
          },
          turns: {
            avg: unwrap(agg.turnsAvg, { avg: 0 }).avg || 0,
            sampleCount: unwrap(agg.turnsAvg, { count: 0 }).count || 0,
            distribution: agg.turnsDistribution || [],
          },
          winReasons: (agg.winReasons || []).map(x => ({ reason: x._id.r, firstTurn: !!x._id.ft, count: x.count })),  // v0.30: 帶出 firstTurn 供客戶端細分離開類
        });
      } catch (e) {
        console.warn('[stats overview] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // 1.5-1.8 卡牌使用率（admin 端做 supertype/subtype/pokemonType 分群）
    //   server 純算 cardId → { totalCount, deckCount }，回傳前 N 筆。
    //   admin 端拿到後用 cardInfoMap 補名稱 + supertype 等資訊。
    app.get('/api/admin/stats/cards', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const limit = Math.max(1, parseInt(req.query.limit) || 100); // v0.20: 拿掉 default 300 + cap 1000 — Oracle 無額度限制；client 仍 pagination limit=50
      // 可選 mode filter（線上 only / 本機 only）
      const matchStage = {};
      if (req.query.mode === 'online') matchStage.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') matchStage.roomCode = null;
      // 可選 since filter
      if (req.query.since) matchStage.endedAt = { $gte: parseInt(req.query.since) };

      try {
        const pipeline = [];
        if (Object.keys(matchStage).length > 0) pipeline.push({ $match: matchStage });
        pipeline.push(
          // 同時展開 p1 + p2 牌組（兩邊都算）
          { $project: { decks: [
            { cardCounts: '$p1.cardCounts' },
            { cardCounts: '$p2.cardCounts' },
          ]}},
          { $unwind: '$decks' },
          // cardCounts: {cardId: count} → array of {k, v}
          { $project: { entries: { $objectToArray: '$decks.cardCounts' } } },
          { $unwind: '$entries' },
          { $group: {
            _id: '$entries.k',
            totalCount: { $sum: '$entries.v' },  // 累計總張數
            deckCount: { $sum: 1 },              // 出現在幾副牌組
          }},
          { $sort: { totalCount: -1 } },
          { $limit: limit },
          { $project: { _id: 0, cardId: '$_id', totalCount: 1, deckCount: 1 } },
        );

        const [cards, deckCountAgg] = await Promise.all([
          db.collection('matchRecords').aggregate(pipeline).toArray(),
          // 總共有幾副牌組（= matches × 2）— 用來算 deck usage %
          db.collection('matchRecords').countDocuments(matchStage),
        ]);
        const totalDecks = deckCountAgg * 2;

        res.json({
          cards,
          totalDecks,
          generatedAt: Date.now(),
        });
      } catch (e) {
        console.warn('[stats cards] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // cardTags：admin 標記某張卡為「支援型」等 tag（用於 1.6 分群顯示）
    //   document shape: { _id: cardId, tags: ['support', ...], updatedAt, updatedBy }
    app.get('/api/admin/cards/tags', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      try {
        const docs = await db.collection('cardTags').find({}).toArray();
        const tagMap = {};
        for (const d of docs) tagMap[d._id] = d.tags || [];
        res.json({ tags: tagMap });
      } catch (e) {
        console.warn('[card tags get] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // POST body: { tag: 'support', action: 'add' | 'remove' }
    app.post('/api/admin/cards/tags/:cardId', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const cardId = String(req.params.cardId || '').trim();
      if (!cardId) return res.status(400).json({ error: 'cardId required' });
      let body;
      try {
        body = await new Promise((resolve, reject) => {
          if (req.body && typeof req.body === 'object') return resolve(req.body);
          let data = '';
          req.on('data', c => { data += c; if (data.length > 10 * 1024) { reject(new Error('payload too large')); req.destroy(); } });
          req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
          req.on('error', reject);
        });
      } catch (e) { return res.status(400).json({ error: 'JSON body 解析失敗：' + e.message }); }
      const tag = String(body?.tag || '').trim();
      const action = String(body?.action || 'add');
      if (!tag || !/^[a-z_]+$/i.test(tag) || tag.length > 30) return res.status(400).json({ error: 'invalid tag (alphanumeric, ≤30 chars)' });
      if (action !== 'add' && action !== 'remove') return res.status(400).json({ error: 'action must be add|remove' });
      try {
        const now = new Date();
        const admin = req.adminUser?.email || 'unknown';
        const update = action === 'add'
          ? { $addToSet: { tags: tag }, $set: { updatedAt: now, updatedBy: admin } }
          : { $pull: { tags: tag }, $set: { updatedAt: now, updatedBy: admin } };
        await db.collection('cardTags').updateOne({ _id: cardId }, update, { upsert: true });
        const doc = await db.collection('cardTags').findOne({ _id: cardId });
        res.json({ ok: true, cardId, tags: doc?.tags || [] });
      } catch (e) {
        console.warn('[card tags post] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // ────────────────────────────────────────────────────────────────────────
    // v0.13 Phase 2b — 5 個 Tier 2 endpoints
    // ────────────────────────────────────────────────────────────────────────

    // 2.1 玩家排行榜 — 用 p1/p2 email 聚合，含勝/負/平/勝率
    //   ?mode=online|local (default 全部)
    //   ?excludeAI=true (default false — true 則排除 vsAI 場)
    //   ?minMatches=N (default 1 — 最少對戰場次，過濾雜訊)
    app.get('/api/admin/stats/players', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const baseMatch = {};
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      // v0.17: excludeAI 改用「roomCode 有值 OR vsAI != true」— 線上對戰一律算真人（不可能有 AI 配對）
      //   背景：v0.16 diagnostic 顯示 134 筆線上對戰被 client 誤標 vsAI=true（aiPlayerIndex 殘留 bug）
      //   roomCode 才是線上對戰 source of truth，繞過 vsAI 旗標誤判
      if (req.query.excludeAI === 'true') {
        baseMatch.$or = [
          { roomCode: { $type: 'string' } },  // 線上對戰必為真人
          { vsAI: { $ne: true } },             // 本機非 AI 場
        ];
      }
      const minMatches = Math.max(1, parseInt(req.query.minMatches) || 1);
      try {
        const pipeline = [];
        if (Object.keys(baseMatch).length > 0) pipeline.push({ $match: baseMatch });
        pipeline.push({ $match: casualNoShowExcludeClause() });   // v160-noshow-all：第一回合沒進場不算
        pipeline.push({ $facet: {
          // v0.15 P1 視角：email 為主鍵；email 缺則用 name (prefix "name:" 避免與 email 碰撞)
          //   實況：多數玩家為 Firebase 匿名登入（無 email），但有 displayName。
          //   PM2 log 確認 asP1=0 asP2=0 而 match log 有 p1=ええ vs p2=雷電獸來了!! 等多場
          //   → 完全沒 email、name 為唯一身份。改 name fallback 才能呈現排行。
          //   AI 玩家以 name 開頭含 '🤖' 排除（vsAI 旗標其實上層 baseMatch 已擋了，這層作雙保險）
          asP1: [
            // 必須有 name 才有資格上榜（AI 玩家用 '🤖 AI 對手' 此處不擋，靠 baseMatch.vsAI 擋）
            { $match: { 'p1.name': { $nin: [null, ''] } } },
            { $group: {
              _id: { $ifNull: ['$p1.email', { $concat: ['name:', '$p1.name'] }] },
              name: { $last: '$p1.name' },
              email: { $last: '$p1.email' },
              matches: { $sum: 1 },
              wins: { $sum: { $cond: [{ $eq: ['$winner', 0] }, 1, 0] } },
              losses: { $sum: { $cond: [{ $eq: ['$winner', 1] }, 1, 0] } },
              draws: { $sum: { $cond: [{ $eq: ['$winner', null] }, 1, 0] } },
              // v0.39 中離：p1 為敗方(winner=1) 且 winReason 含「中途離開」→ p1 該場中離
              midLeaves: { $sum: { $cond: [ { $and: [ { $eq: ['$winner', 1] }, { $regexMatch: { input: { $ifNull: ['$winReason', ''] }, regex: '中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開', options: 'i' } } ] }, 1, 0 ] } },
            }},
          ],
          asP2: [
            { $match: { 'p2.name': { $nin: [null, ''] } } },
            { $group: {
              _id: { $ifNull: ['$p2.email', { $concat: ['name:', '$p2.name'] }] },
              name: { $last: '$p2.name' },
              email: { $last: '$p2.email' },
              matches: { $sum: 1 },
              wins: { $sum: { $cond: [{ $eq: ['$winner', 1] }, 1, 0] } },
              losses: { $sum: { $cond: [{ $eq: ['$winner', 0] }, 1, 0] } },
              draws: { $sum: { $cond: [{ $eq: ['$winner', null] }, 1, 0] } },
              // v0.39 中離：p2 為敗方(winner=0) 且 winReason 含「中途離開」→ p2 該場中離
              midLeaves: { $sum: { $cond: [ { $and: [ { $eq: ['$winner', 0] }, { $regexMatch: { input: { $ifNull: ['$winReason', ''] }, regex: '中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開', options: 'i' } } ] }, 1, 0 ] } },
            }},
          ],
        }});
        const [agg] = await db.collection('matchRecords').aggregate(pipeline).toArray();
        // merge p1 + p2 by composite key (server-side JS) — key 即 _id，可能是 email 或 "name:xxx"
        const merged = new Map();
        for (const src of [agg.asP1, agg.asP2]) {
          for (const row of (src || [])) {
            const key = row._id;
            if (!merged.has(key)) merged.set(key, { key, email: row.email || null, name: row.name, matches: 0, wins: 0, losses: 0, draws: 0, midLeaves: 0 });
            const m = merged.get(key);
            m.matches += row.matches;
            m.wins += row.wins;
            m.losses += row.losses;
            m.draws += row.draws;
            m.midLeaves += row.midLeaves || 0;
            if (row.name) m.name = row.name;  // 後寫贏（取最新 name）
            if (row.email && !m.email) m.email = row.email;  // 補 email
          }
        }
        // v0.15 過濾掉 AI 玩家（'🤖 AI 對手' / '玩家 1' 等 default name 也 OK — 至少能看）
        //   注意：vsAI=true 在 baseMatch 已過濾整場，這裡額外擋名字含 🤖 的兜底
        const isAIPlayer = (n) => typeof n === 'string' && n.includes('🤖');
        const list = [...merged.values()]
          .filter(p => p.matches >= minMatches)
          .filter(p => !isAIPlayer(p.name))  // v0.15 排除 AI 玩家
          .map(p => {
            const decisive = p.wins + p.losses;  // 排除平局算勝率
            p.winRate = decisive > 0 ? p.wins / decisive : null;
            return p;
          })
          .sort((a, b) => b.matches - a.matches);
        // v0.15 diagnostic — 部署後可用 PM2 log 觀察排行榜資料分佈
        const _p1Count = (agg.asP1 || []).length;
        const _p2Count = (agg.asP2 || []).length;
        const _withEmail = list.filter(p => p.email).length;
        // v0.16 完整診斷 — 各階段 record 數，找出資料在哪一步被過濾掉
        //   執行 4 個獨立 countDocuments，每個 ~10ms，admin 統計用 OK
        const [totalAll, onlineAll, localAll, vsAIAll, nonAIAll, afterBaseMatch] = await Promise.all([
          db.collection('matchRecords').countDocuments({}),
          db.collection('matchRecords').countDocuments({ roomCode: { $type: 'string' } }),
          db.collection('matchRecords').countDocuments({ roomCode: null }),
          db.collection('matchRecords').countDocuments({ vsAI: true }),
          db.collection('matchRecords').countDocuments({ vsAI: { $ne: true } }),
          db.collection('matchRecords').countDocuments(baseMatch),
        ]);
        // 取 1 筆 sample 看實際 shape（檢查 p1.name / p1.email 等 field 結構）
        const sample = await db.collection('matchRecords').findOne(baseMatch, {
          projection: { _id: 1, roomCode: 1, vsAI: 1, mode: 1, winner: 1, 'p1.name': 1, 'p1.email': 1, 'p2.name': 1, 'p2.email': 1, endedAt: 1 },
          sort: { endedAt: -1 },
        });
        const fullDebug = {
          asP1Count: _p1Count,
          asP2Count: _p2Count,
          mergedCount: list.length,
          withEmail: _withEmail,
          // v0.16 新增
          query: { mode: req.query.mode || 'all', excludeAI: req.query.excludeAI === 'true' },
          dataBreakdown: {
            totalRecords: totalAll,
            onlineRecords: onlineAll,
            localRecords: localAll,
            vsAIRecords: vsAIAll,
            nonAIRecords: nonAIAll,
            afterBaseMatchFilter: afterBaseMatch,
          },
          sampleAfterBaseMatch: sample,
        };
        console.log('[stats players] q=' + JSON.stringify({mode:req.query.mode,excludeAI:req.query.excludeAI}) + ' total=' + totalAll + ' online=' + onlineAll + ' local=' + localAll + ' nonAI=' + nonAIAll + ' afterFilter=' + afterBaseMatch + ' asP1=' + _p1Count + ' asP2=' + _p2Count + ' merged=' + list.length + ' withEmail=' + _withEmail);
        res.json({ players: list, generatedAt: Date.now(), debug: fullDebug });
      } catch (e) {
        console.warn('[stats players] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // 2.2 個人戰績頁 — 最近 N 場（顯示）+ 生涯總戰績 + 常用卡 Top 20（統計）
    //   path param: :email
    //   ?recent=30 (default，上限 200)
    // ⚠⚠ v6.243 查證（原註解寫「勝率走勢」，那個區塊根本不存在，v6.242 的掃描筆記照著它誤判成統計失真）：
    //   `recentLimit` **只**控制下面那一條 find 的顯示筆數，產物只有 recentMatches
    //   （admin 畫面上的「最近 N 場對戰」表格）。summary 與 topCards 走的是另外兩支 aggregate，
    //   $match 只有 email 條件、之後沒有任何 $limit ⇒ 本來就是這位玩家的**生涯全量**。
    //   ⚠ 因此**不要**把 recentMatches 改成全量：每筆 matchRecord 都帶雙方 60 張的 cardCounts，
    //     實測回應體積會變 4.7 倍，而 admin 點一次玩家 email 就會打這一支。
    //   守衛：scripts/test-v6243-player-detail-scope.mjs
    app.get('/api/admin/stats/players/:email', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const email = decodeURIComponent(String(req.params.email || '')).trim();
      if (!email) return res.status(400).json({ error: 'email required' });
      const recentLimit = Math.min(parseInt(req.query.recent) || 30, 200);
      try {
        // 玩家所有對戰（p1.email 或 p2.email match）
        const playerMatches = await db.collection('matchRecords').find({
          $or: [{ 'p1.email': email }, { 'p2.email': email }],
        }).sort({ endedAt: -1 }).limit(recentLimit).toArray();

        // summary（全部對戰，不限 recentLimit）
        const summaryPipeline = [
          { $match: { $and: [{ $or: [{ 'p1.email': email }, { 'p2.email': email }] }, casualNoShowExcludeClause()] } },   // v160-noshow-all：第一回合沒進場不算（最近對戰列表照列）
          { $project: {
            isP1: { $eq: ['$p1.email', email] },
            winner: 1,
            cardCounts: { $cond: [{ $eq: ['$p1.email', email] }, '$p1.cardCounts', '$p2.cardCounts'] },
          }},
          { $project: {
            isWin: { $or: [
              { $and: ['$isP1', { $eq: ['$winner', 0] }] },
              { $and: [{ $not: '$isP1' }, { $eq: ['$winner', 1] }] },
            ]},
            isLoss: { $or: [
              { $and: ['$isP1', { $eq: ['$winner', 1] }] },
              { $and: [{ $not: '$isP1' }, { $eq: ['$winner', 0] }] },
            ]},
            isDraw: { $eq: ['$winner', null] },
            cardCounts: 1,
          }},
        ];
        const [counts] = await db.collection('matchRecords').aggregate([
          ...summaryPipeline,
          { $group: {
            _id: null,
            matches: { $sum: 1 },
            wins: { $sum: { $cond: ['$isWin', 1, 0] } },
            losses: { $sum: { $cond: ['$isLoss', 1, 0] } },
            draws: { $sum: { $cond: ['$isDraw', 1, 0] } },
          }},
        ]).toArray();

        // 常用卡 Top 20（從玩家牌組的 cardCounts 聚合）
        const topCards = await db.collection('matchRecords').aggregate([
          ...summaryPipeline,
          { $project: { entries: { $objectToArray: '$cardCounts' } } },
          { $unwind: '$entries' },
          { $group: {
            _id: '$entries.k',
            totalCount: { $sum: '$entries.v' },
            deckCount: { $sum: 1 },
          }},
          { $sort: { totalCount: -1 } },
          { $limit: 50 },
          { $project: { _id: 0, cardId: '$_id', totalCount: 1, deckCount: 1 } },
        ]).toArray();

        const summary = counts || { matches: 0, wins: 0, losses: 0, draws: 0 };
        delete summary._id;
        const decisive = (summary.wins || 0) + (summary.losses || 0);
        summary.winRate = decisive > 0 ? summary.wins / decisive : null;

        res.json({
          email, summary,
          recentMatches: playerMatches,
          topCards,
        });
      } catch (e) {
        console.warn('[stats player detail] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // 2.3 卡牌勝率 — 該卡在勝方牌組出現次數 / 在所有牌組出現次數
    //   ?mode=online (default 全部，但建議用 online)
    //   ?minDecks=10 (default — 至少 N 副才算統計顯著)
    //   ?excludeAI=true (default true — AI 對戰會污染勝率)
    app.get('/api/admin/stats/cards/winrate', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      // v0.91：改用中央 buildCasualCleanFilter（含「離開場 finalTurn>=3 仍納入」的新規則）
      const baseMatch = { winner: { $in: [0, 1] } };  // 只算分出勝負的場（排除平局）
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      // 預設排除 AI 對戰（AI 勝率不應算入統計）
      const excludeAI = req.query.excludeAI !== 'false';
      // v0.98: 玩家規則 — 「只要有 roomCode 就不是 AI」.
      //   vsAI field 不可靠 (client 寫入可能誤判), 改用 roomCode 存在判定.
      //   excludeAI=true 等同 「只算有房號的對戰」(本機 vs 玩家也排除, 因為 client 端不太可靠分辨).
      if (excludeAI) baseMatch.roomCode = { $type: 'string' };
      // v0.26：時間範圍篩選（避免新卡包後仍看舊統計）— ?since=<ms epoch> → endedAt >= since
      if (req.query.since) baseMatch.endedAt = { $gte: parseInt(req.query.since) };
      // v0.27：排除「玩家中途離開」獲勝的場 — winReason 形如「<玩家名> 中途離開」
      //   （臨時有事/斷線等非實力因素，會污染真實卡牌勝率）。
      //   $not + regex：同時保留 winReason 不存在的舊場（不影響歷史資料）。
      // v0.91：離開場改由中央 helper 判定（finalTurn<=2 排除、>=3 納入），不再整類排除
      Object.assign(baseMatch, { $or: buildCasualCleanFilter({}).$or });
      baseMatch.$and = [casualNoShowExcludeClause()];   // v161-noshow-cards：第一回合沒進場不算（站長 2026-10-11「3 一起排出」）
      const minDecks = Math.max(1, parseInt(req.query.minDecks) || 5);
      try {
        const pipeline = [
          { $match: baseMatch },
          // 同時展開 p1 + p2 兩副牌，標記是否為勝方
          { $project: {
            decks: [
              { cardCounts: '$p1.cardCounts', isWinner: { $eq: ['$winner', 0] } },
              { cardCounts: '$p2.cardCounts', isWinner: { $eq: ['$winner', 1] } },
            ],
          }},
          { $unwind: '$decks' },
          { $project: {
            entries: { $objectToArray: '$decks.cardCounts' },
            isWinner: '$decks.isWinner',
          }},
          { $unwind: '$entries' },
          { $group: {
            _id: '$entries.k',
            totalDecks: { $sum: 1 },
            winDecks: { $sum: { $cond: ['$isWinner', 1, 0] } },
          }},
          // v0.93: 拿掉 minDecks server-side filter — admin 合併 canonical (老大的指令多版本)
          //   後再 filter, 否則同名多版本各自被 filter 留下太少, 數字小不合理.
          //   limit 也從 1000 提升到 10000.
          { $project: {
            _id: 0,
            cardId: '$_id',
            totalDecks: 1,
            winDecks: 1,
            winRate: { $cond: [{ $gt: ['$totalDecks', 0] }, { $divide: ['$winDecks', '$totalDecks'] }, 0] },
          }},
          { $sort: { totalDecks: -1 } },
          { $limit: 10000 },
        ];
        const cards = await db.collection('matchRecords').aggregate(pipeline).toArray();
        // v0.97: 完整 diagnostic — 顯示資料源 breakdown
        //   (Wilson v0.94 diag 看到 totalMatchRecords=8 才發現是排除 AI 後樣本太少,
        //    不是統計 bug. 本版加 absolute db 數字 + 各 filter 後數字, 一眼看清)
        let diagnostics = {};
        try {
          const [diag] = await db.collection('matchRecords').aggregate([
            { $facet: {
              allDb: [{ $count: 'n' }],
              afterFilter: [{ $match: baseMatch }, { $count: 'n' }],
              vsAITotal: [{ $match: { vsAI: true } }, { $count: 'n' }],
              nonAITotal: [{ $match: { vsAI: { $ne: true } } }, { $count: 'n' }],
              onlineTotal: [{ $match: { roomCode: { $type: 'string' } } }, { $count: 'n' }],
              localTotal: [{ $match: { roomCode: null } }, { $count: 'n' }],
              withCardCountsFilter: [
                { $match: baseMatch },
                { $match: { $or: [
                  { 'p1.cardCounts': { $exists: true, $not: { $size: 0 } } },
                  { 'p2.cardCounts': { $exists: true, $not: { $size: 0 } } },
                ] } },
                { $count: 'n' },
              ],
              sampleP1: [
                { $match: { 'p1.cardCounts': { $exists: true } } },
                { $limit: 1 },
                { $project: { _id: 0, sampleSize: { $size: { $objectToArray: { $ifNull: ['$p1.cardCounts', {}] } } } } },
              ],
            }},
          ]).toArray();
          diagnostics = {
            // 資料源 absolute
            dbTotalAllTime: diag.allDb?.[0]?.n || 0,
            dbVsAI: diag.vsAITotal?.[0]?.n || 0,
            dbNonAI: diag.nonAITotal?.[0]?.n || 0,
            dbOnline: diag.onlineTotal?.[0]?.n || 0,
            dbLocal: diag.localTotal?.[0]?.n || 0,
            // 當前 filter 後
            afterFilterCount: diag.afterFilter?.[0]?.n || 0,
            withCardCountsCount: diag.withCardCountsFilter?.[0]?.n || 0,
            // 樣本
            sampleP1CardCountSize: diag.sampleP1?.[0]?.sampleSize || 0,
            topCardTotalDecks: cards[0]?.totalDecks || 0,
            cardsReturnedCount: cards.length,
            // 當前查詢
            currentMode: req.query.mode || 'all',
            currentExcludeAI: excludeAI,
            currentMinDecks: minDecks,
          };
        } catch (de) { diagnostics = { error: de.message }; }
        res.json({ cards, minDecks, mode: req.query.mode || 'all', excludeAI, generatedAt: Date.now(), diagnostics });
      } catch (e) {
        console.warn('[stats winrate] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // v0.23：2.3 卡牌→代表牌組聚合。給定一組 cardId（同 canonical 的多版本），
    //   找出「含其中任一張」的所有牌組（p1/p2 cardCounts 任一），聚合每張卡的
    //   出現牌組數 (deckCount) 與張數分佈 (countDist)，admin 端再依 canonical 合併、
    //   取眾數張數、貪婪湊成代表性 60 張牌組。mode 與 excludeAI 鏡射 winrate（玩家從
    //   winrate 表點進來，scope 一致＝只算有房號的對戰）。
    app.get('/api/admin/stats/cards/archetype', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const idSet = String(req.query.ids || '')
        .split(',').map(x => x.trim()).filter(Boolean).slice(0, 50);
      if (idSet.length === 0) return res.status(400).json({ error: 'ids 必填（逗號分隔 cardId）' });
      const baseMatch = {};
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      const excludeAI = req.query.excludeAI !== 'false';
      if (excludeAI) baseMatch.roomCode = { $type: 'string' };  // 同 winrate：只算有房號
      // v0.24：只從獲勝牌組篩選 — 排除平局 + unwind 後只留「勝方」那一副牌
      const winnerOnly = req.query.winnerOnly === 'true';
      if (winnerOnly) baseMatch.winner = { $in: [0, 1] };
      // v0.26：時間範圍篩選 — ?since=<ms epoch> → endedAt >= since（與 winrate 同）
      if (req.query.since) baseMatch.endedAt = { $gte: parseInt(req.query.since) };
      try {
        const pipeline = [
          { $match: baseMatch },
          // 展開 p1 + p2 兩副牌，標記是否為勝方
          { $project: { decks: [
            { cc: '$p1.cardCounts', win: { $eq: ['$winner', 0] } },
            { cc: '$p2.cardCounts', win: { $eq: ['$winner', 1] } },
          ] } },
          { $unwind: '$decks' },
        ];
        // winnerOnly：unwind 後只留勝方那副
        if (winnerOnly) pipeline.push({ $match: { 'decks.win': true } });
        pipeline.push(
          { $project: { entries: { $objectToArray: { $ifNull: ['$decks.cc', {}] } } } },
          // 只保留「含目標卡（任一 variant id）」的牌組
          { $match: { 'entries.k': { $in: idSet } } },
          { $facet: {
            // 符合的牌組總數（樣本數）
            totalDecks: [ { $count: 'n' } ],
            // 每張卡 → deckCount + 張數分佈
            cards: [
              { $unwind: '$entries' },
              { $group: { _id: { card: '$entries.k', cnt: '$entries.v' }, n: { $sum: 1 } } },
              { $group: {
                _id: '$_id.card',
                deckCount: { $sum: '$n' },
                countDist: { $push: { cnt: '$_id.cnt', n: '$n' } },
              }},
              { $sort: { deckCount: -1 } },
              { $limit: 3000 },
            ],
          }},
        );
        const [agg] = await db.collection('matchRecords').aggregate(pipeline).toArray();
        const totalDecks = agg && agg.totalDecks && agg.totalDecks[0] ? agg.totalDecks[0].n : 0;
        const cards = ((agg && agg.cards) || []).map(c => ({
          cardId: c._id, deckCount: c.deckCount, countDist: c.countDist,
        }));
        res.json({ totalDecks, cards, ids: idSet, mode: req.query.mode || 'all', excludeAI, winnerOnly, generatedAt: Date.now() });
      } catch (e) {
        console.warn('[stats archetype] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // 2.4 時段熱力圖 — 24 小時 × 7 星期幾 對戰量分佈
    //   使用 Asia/Taipei 時區（玩家活動時間貼合台灣）
    //   ?mode=online|local
    // v0.94: 玩家儲存的牌組 list (從 Firestore users/{uid}/decks)
    app.get('/api/admin/users/by-email/:email/decks', requireFirebaseAdmin, requireFb, async (req, res) => {
      try {
        const email = req.params.email;
        if (!email || !email.includes('@')) return res.status(400).json({ error: 'email 必填' });
        const user = await adminAuth.getUserByEmail(email).catch(() => null);
        if (!user) return res.status(404).json({ error: 'Firebase Auth 找不到此 email' });
        const snap = await adminDb.collection('users').doc(user.uid).collection('decks').get();
        const decks = snap.docs.map(d => {
          const data = d.data() || {};
          return {
            id: data.id || d.id,
            name: data.name || '(未命名)',
            entries: data.entries || [],
            updatedAt: data.updatedAt || null,
          };
        });
        res.json({ uid: user.uid, decks });
      } catch (e) {
        console.warn('[users/decks] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // ══ v0.87 玩家總覽（admin 批次1）══════════════════════════════════════════
    //   GET /api/admin/player-profile?email=xxx
    //   目的：admin 任何頁面點玩家 email → 一頁看完他的所有資料。
    //   為什麼用 email 當主鍵：它是**唯一**能同時 join 休閒對戰(matchRecords 只存 email 不存 uid)、
    //     錦標賽(TREGS/TARCHIVE 有 email)、Firebase 帳號 三邊的欄位。回饋(feedbacks)只有 uid，
    //     故先用 email 換 uid 再查。⚠本機對戰的 P2／匿名玩家沒有 email，天生無法建檔（已知限制）。
    //   效能：四路平行 Promise、零迴圈查詢；TARCHIVE 排除 players.deckEntries（每筆 60 張，讀放大主因）；
    //     per-email 30s 記憶體快取（比照 leaderboard 60s／userInfo 5min 既有先例），上限 200 筆防長大。
    const _profileCache = new Map();
    app.get('/api/admin/player-profile', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const email = String((req.query && req.query.email) || '').trim();
      if (!email || !email.includes('@')) return res.status(400).json({ error: 'email 必填' });
      const now = Date.now();
      const cached = _profileCache.get(email);
      if (cached && now - cached.at < 30000) return res.json({ ...cached.data, cached: true });
      try {
        const MR = db.collection('matchRecords');
        const ARCH = db.collection('tournamentArchives');
        const REGS = db.collection('tournamentRegistrations');
        const orMe = { $or: [{ 'p1.email': email }, { 'p2.email': email }] };

        // ① Firebase 帳號（可能不存在：純本機玩家用過 email 但沒註冊）
        const pAuth = (typeof adminAuth !== 'undefined' && adminAuth)
          ? adminAuth.getUserByEmail(email).catch(() => null) : Promise.resolve(null);

        // ② 休閒對戰戰績（沿用 stats/players/:email 的判勝邏輯，含 AI 場，另回 online-only 一份）
        const pCasual = MR.aggregate([
          { $match: { $and: [orMe, casualNoShowExcludeClause()] } },   // v160-noshow-all：第一回合沒進場不算
          { $project: {
            isP1: { $eq: ['$p1.email', email] }, winner: 1, vsAI: 1, roomCode: 1, endedAt: 1,
            // v0.90：順便收集這位玩家在對戰中用過的顯示名（$addToSet 天然去重，不必另開查詢）
            myName: { $cond: [{ $eq: ['$p1.email', email] }, '$p1.name', '$p2.name'] },
          }},
          { $project: {
            online: { $ne: ['$roomCode', null] },
            isWin: { $or: [ { $and: ['$isP1', { $eq: ['$winner', 0] }] }, { $and: [{ $not: '$isP1' }, { $eq: ['$winner', 1] }] } ] },
            isLoss: { $or: [ { $and: ['$isP1', { $eq: ['$winner', 1] }] }, { $and: [{ $not: '$isP1' }, { $eq: ['$winner', 0] }] } ] },
            isDraw: { $eq: ['$winner', null] },
            endedAt: 1, myName: 1,
          }},
          { $group: {
            _id: null,
            matches: { $sum: 1 },
            wins: { $sum: { $cond: ['$isWin', 1, 0] } },
            losses: { $sum: { $cond: ['$isLoss', 1, 0] } },
            draws: { $sum: { $cond: ['$isDraw', 1, 0] } },
            onlineMatches: { $sum: { $cond: ['$online', 1, 0] } },
            onlineWins: { $sum: { $cond: [{ $and: ['$online', '$isWin'] }, 1, 0] } },
            onlineLosses: { $sum: { $cond: [{ $and: ['$online', '$isLoss'] }, 1, 0] } },
            firstAt: { $min: '$endedAt' },
            lastAt: { $max: '$endedAt' },
            names: { $addToSet: '$myName' },
          }},
        ]).toArray();

        // ③ 錦標賽：已歸檔賽事逐場戰績（projection 排除 deckEntries 大欄位）
        const pArch = ARCH.find(
          { 'players.email': email },
          { projection: { eventName: 1, finishedAt: 1, startedAt: 1, format: 1, playerCount: 1,
                          championUid: 1, championName: 1, communityEvent: 1,
                          'players.uid': 1, 'players.email': 1, 'players.name': 1, 'players.deckName': 1,
                          matches: 1 } },
        ).sort({ finishedAt: -1 }).limit(200).toArray();

        // ④ 報名紀錄（含未結束賽事；只取輕量欄位）
        const pRegs = REGS.find({ email }, { projection: { eventId: 1, name: 1, deckName: 1, checkedIn: 1, registeredAt: 1 } })
          .sort({ registeredAt: -1 }).limit(50).toArray();

        const [authUser, casualArr, archives, regs] = await Promise.all([pAuth, pCasual, pArch, pRegs]);

        // ⑤ 回饋與儲存牌組數（要 uid，故須等 authUser）
        let feedbacks = [], feedbackCount = 0, savedDeckCount = null, uid = authUser ? authUser.uid : null;
        if (uid && typeof adminDb !== 'undefined' && adminDb) {
          const [fbSnap, deckSnap] = await Promise.all([
            adminDb.collection('feedbacks').where('uid', '==', uid).get().catch(() => null),
            adminDb.collection('users').doc(uid).collection('decks').get().catch(() => null),
          ]);
          if (fbSnap) {
            const all = fbSnap.docs.map((d) => {
              const x = d.data() || {};
              return { id: d.id, content: String(x.content || '').slice(0, 400),
                       createdAt: tsToMillis(x.createdAt), reply: x.reply ? String(x.reply).slice(0, 400) : null,
                       repliedAt: tsToMillis(x.repliedAt) };
            }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            feedbackCount = all.length;
            feedbacks = all.slice(0, 5);
          }
          if (deckSnap) savedDeckCount = deckSnap.size;
        }

        const c = casualArr[0] || { matches: 0, wins: 0, losses: 0, draws: 0, onlineMatches: 0, onlineWins: 0, onlineLosses: 0, firstAt: null, lastAt: null };
        delete c._id;
        const dec = (c.wins || 0) + (c.losses || 0);
        c.winRate = dec > 0 ? c.wins / dec : null;
        const odec = (c.onlineWins || 0) + (c.onlineLosses || 0);
        c.onlineWinRate = odec > 0 ? c.onlineWins / odec : null;

        // 錦標賽逐賽事戰績：用該玩家的 uid（歸檔內 players 有 uid）比對 matches 的 winnerUid
        const tourn = { events: 0, wins: 0, losses: 0, championships: 0, list: [] };
        for (const a of archives) {
          const me = (a.players || []).find((p) => p && p.email === email);
          if (!me) continue;
          let w = 0, l = 0;
          for (const m of (a.matches || [])) {
            if (!archTournMatchCounts(m)) continue;   // v160-noshow-all（原：非 bye；下面另判有勝方）
            const inIt = m.p1uid === me.uid || m.p2uid === me.uid;
            if (!inIt || !m.winnerUid) continue;
            if (m.winnerUid === me.uid) w++; else l++;
          }
          const champ = a.championUid && me.uid && a.championUid === me.uid;
          tourn.events++; tourn.wins += w; tourn.losses += l; if (champ) tourn.championships++;
          tourn.list.push({ eventId: String(a._id || '').replace(/^arch_/, ''), eventName: a.eventName || '',
                            // v6.244：startedAt＝開賽時間（admin 列表的「日期」欄用這個）；
                            //   finishedAt＝冠軍產生時間，欄位保留不動。
                            startedAt: a.startedAt || a.createdAt || null,
                            finishedAt: a.finishedAt || a.startedAt || null, format: a.format || null,
                            playerCount: a.playerCount || null, communityEvent: !!a.communityEvent,
                            deckName: me.deckName || '', regName: me.name || '', wins: w, losses: l, champion: !!champ });
        }
        const tdec = tourn.wins + tourn.losses;
        tourn.winRate = tdec > 0 ? tourn.wins / tdec : null;

        // ── v0.90 曾使用過的暱稱（去重）──────────────────────────────────────
        //   同一位玩家在不同情境會用不同名字：休閒對戰的顯示名、每場賽事的報名暱稱、
        //   Firebase 帳號顯示名。這裡全部彙整、去重，並標明來源與最後使用時間，
        //   方便從舊 log／舊截圖裡的名字反查是同一個人。
        const nickMap = new Map();
        const addNick = (raw, src, at) => {
          const n = String(raw || '').trim();
          if (!n) return;
          const cur = nickMap.get(n) || { name: n, sources: [], lastAt: null };
          if (!cur.sources.includes(src)) cur.sources.push(src);
          if (at && (!cur.lastAt || at > cur.lastAt)) cur.lastAt = at;
          nickMap.set(n, cur);
        };
        for (const n of (c.names || [])) addNick(n, '對戰', c.lastAt || null);
        for (const r of regs) addNick(r.name, '報名', r.registeredAt || null);
        for (const e of tourn.list) addNick(e.regName, '賽事', e.finishedAt || null);
        if (authUser && authUser.displayName) addNick(authUser.displayName, '帳號', null);
        const nicknames = [...nickMap.values()].sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
        delete c.names;   // 明細已彙整進 nicknames，不重複傳

        const data = {
          email, uid, nicknames,
          account: authUser ? {
            uid: authUser.uid, displayName: authUser.displayName || null,
            emailVerified: !!authUser.emailVerified, disabled: !!authUser.disabled,
            createdAt: authUser.metadata ? Date.parse(authUser.metadata.creationTime) || null : null,
            lastSignInAt: authUser.metadata ? Date.parse(authUser.metadata.lastSignInTime) || null : null,
          } : null,
          casual: c,
          tournament: tourn,
          regs,
          feedbackCount, feedbacks,
          savedDeckCount,
        };
        _profileCache.set(email, { at: now, data });
        if (_profileCache.size > 200) { const k = _profileCache.keys().next().value; _profileCache.delete(k); }
        res.json(data);
      } catch (e) {
        console.warn('[player-profile] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // ══ v0.88 牌組原型規則引擎（admin 批次2）══════════════════════════════════
    //   Wilson 需求：自訂「必須含哪些卡 AND 不能含哪些卡」來識別牌組原型，
    //   例：祭典熱舞 = 含【果蜜蟲】【角金魚】且不含【蜜集大蛇ex】。
    //   ⭐用**卡名**比對（Wilson 拍板）：同一張卡的印刷版本極多（一個補充包就可能 30+ 張同名 clone），
    //     用 cardId 每條規則都要枚舉所有版本、且**每次出新印刷規則就會靜默漏掉**。
    //     真的需要區分同名不同效果的卡時，才用選填的 includeIds/excludeIds 鎖特定 cardId。
    //   資料來源：休閒對戰 matchRecords.p{1,2}.cardCounts（cardId→張數，每場雙方各 60 張全紀錄）
    //     與錦標賽 tournamentArchives.players[].deckEntries（批次3 使用）。
    const TRULES = db.collection('deckRules');
    // v6.119：deckRules 幾乎不變，但這裡以前每次 cache-miss 都重查一次 mongo。
    //   ⚠ miss 比想像多：setup 階段的房間永遠不會進 _roomArchCache（見下方 phase gate），
    //   所以大廳只要有一間房在開局，每輪輪詢都會觸發一次 TRULES 查詢。
    //   加 30 秒 TTL；規則 CRUD 時主動失效（比原本「本端點結果已被 per-room 快取 5 分鐘」更即時）。
    let _rulesCache = { at: 0, rules: null };
    function invalidateRulesCache() { _rulesCache = { at: 0, rules: null }; }
    async function getEnabledRulesCached() {
      const now = Date.now();
      if (_rulesCache.rules && now - _rulesCache.at < 30000) return _rulesCache.rules;
      const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();
      _rulesCache = { at: now, rules };
      return rules;
    }


    /** 把一副牌的 cardCounts / deckEntries 正規化成 {names:Set, ids:Set}。 */
    function deckToSets(cardCounts, nameMap) {
      const ids = new Set(), names = new Set();
      if (!cardCounts) return { ids, names };
      const keys = Array.isArray(cardCounts)
        ? cardCounts.map((e) => e && e.cardId)          // deckEntries 形式 [{cardId,count}]
        : Object.keys(cardCounts);                       // cardCounts 形式 {cardId: 張數}
      for (const k of keys) {
        if (k == null) continue;
        const id = String(k);
        ids.add(id);
        const nm = nameMap.get(id);
        if (nm) names.add(nm);
      }
      return { ids, names };
    }

    /** 單條規則比對。includes/excludes 用卡名；includeIds/excludeIds 用 cardId（選填，鎖特定印刷版本）。 */
    function deckMatchesRule(sets, rule) {
      for (const n of (rule.includes || [])) if (!sets.names.has(n)) return false;
      for (const n of (rule.excludes || [])) if (sets.names.has(n)) return false;
      for (const i of (rule.includeIds || [])) if (!sets.ids.has(String(i))) return false;
      for (const i of (rule.excludeIds || [])) if (sets.ids.has(String(i))) return false;
      return true;
    }
    /** 休閒對戰某一側的勝負：winner 為 0(=p1 勝) / 1(=p2 勝) / null(平局)。 */
    function casualSideResult(winner, isP1) {
      if (winner === null || winner === undefined) return 'draw';
      if (winner !== 0 && winner !== 1) return 'draw';
      return ((isP1 && winner === 0) || (!isP1 && winner === 1)) ? 'win' : 'loss';
    }
    /** 錦標賽某一側的勝負：以 winnerUid 是否等於該側 uid 判定（字串比對，防型別不一致）。 */
    function tournSideResult(winnerUid, uid) {
      return String(winnerUid) === String(uid) ? 'win' : 'loss';
    }
    // >>> v159-arch-noshow
    // ⭐v1.59（站長 2026-10-10）：「牌組原型算勝負的方式，如果第一回合有玩家沒進場，不應該將勝負納入計算」。
    //   ⇒ 牌組原型（環境報告圖／原型明細／對戰矩陣）三支端點的錦標賽側共用這一支：非 bye、有勝方、**而且不是未進場判勝（noShow）**。
    //   ⚠ 只管牌組原型統計；玩家戰績、排行榜、套牌戰績（deck-stats）維持原口徑（站長未要求，另外確認）。
    function archTournMatchCounts(m) {
      return !!m && !m.bye && !!m.winnerUid && !m.noShow;
    }
    // <<< v159-arch-noshow
    /**
     * 規則的「嚴格度」＝條件總數。條件越多代表描述越特定，
     * 例如「含A且含B」比「只含A」更能精確描述一副牌，命中兩者時應歸給前者。
     */
    function ruleStrictness(r) {
      return (r.includes || []).length + (r.excludes || []).length
           + (r.includeIds || []).length + (r.excludeIds || []).length;
    }
    /**
     * 多規則同時命中時決定主原型；回 {rule, all[]}。零命中回 {rule:null}。
     * v0.93 排序改三段（Wilson 拍板）：
     *   ① 嚴格度高者優先 —— 自動判定「大原型 vs 子變體」，使用者不必手填優先序
     *   ② 嚴格度相同 → priority 小者優先（欄位保留為 tie-break，UI 已隱藏）
     *   ③ 仍相同 → _id 字典序（穩定排序，避免同分時順序隨資料庫回傳順序飄動）
     * ⚠本函式同時被「原型統計總表」與「原型明細」使用，改動會同時影響兩邊（刻意如此，
     *   兩者若不同版，同一副牌會在總表與明細被分到不同原型）。
     */
    // >>> v156-deck-rule-rank
    // ── v1.56（2026-10-07）牌組原型「序位」（站長需求，逐字）：「之前在做牌組原型分類的時候，少了序位的方式，
    //   導致現在多個牌組有相同的牌的時候，會以設定的牌的多寡來分類，例如有兩套牌組都設定了同一張超級袋獸ex，
    //   卻有可能是不同的牌組。因此需要幫一些常見和不常出現的牌組設定序位高低，比較高的只要有符合內容就優先判定，
    //   比較低的要完全吻合，且高序位的牌組都未判定，才判定為本牌組」。
    //   ⇒ 規則多一個 rank（整數，越大越先判定；沒設＝0）。同時命中多條時：
    //     ① rank 大者優先（高序位只要符合就拿走，不管條件數）
    //     ② rank 相同 → 沿用 v0.93：條件數多者優先 → priority 小者 → _id 字典序
    //   「符合」的定義不變（必含卡全部都有、排除卡一張都沒有）。舊規則都沒有 rank ⇒ 全部是 0 ⇒ 分類結果與 v1.55 完全相同。
    // ⭐v1.57（站長 2026-10-07：「請幫我先把預設的序位設為 50，這樣我才好增加比預設高或是比預設低的牌組」）：
    //   沒設序位的規則一律當 50（DEFAULT_RULE_RANK）；明確填 0 就是 0（不會被當成「沒填」）。
    function ruleRank(r) {
      const v = r ? r.rank : undefined;
      if (v === undefined || v === null || v === '') return 50;   // 預設序位（DEFAULT_RULE_RANK 由這裡導出，數字只寫這一處）
      const n = Number(v);
      return Number.isFinite(n) ? n : 50;
    }
    const DEFAULT_RULE_RANK = ruleRank(null);
    // <<< v156-deck-rule-rank
    function classifyDeck(sets, rules) {
      const all = [];
      for (const r of rules) if (deckMatchesRule(sets, r)) all.push(r);
      if (!all.length) return { rule: null, all: [] };
      all.sort((a, b) =>
        ruleRank(b) - ruleRank(a)   // ⭐v1.56 序位優先（v156-deck-rule-rank）
        || ruleStrictness(b) - ruleStrictness(a)
        || (a.priority || 0) - (b.priority || 0)
        || String(a._id).localeCompare(String(b._id)));
      return { rule: all[0], all };
    }
    // 供批次3 統計端點重用（同一份比對邏輯，避免兩處漂移）
    app.locals = app.locals || {};
    app.locals._deckRuleHelpers = { getCardNameMap, deckToSets, deckMatchesRule, classifyDeck, ruleStrictness, ruleRank, casualSideResult, tournSideResult };   // v1.56 多 ruleRank

    function sanitizeRule(b) {
      const arr = (v) => (Array.isArray(v) ? v : String(v || '').split(/[\n,，]/))
        .map((x) => String(x || '').trim()).filter(Boolean).slice(0, 30);
      const name = String((b && b.name) || '').trim().slice(0, 40);
      if (!name) return { error: '請填規則名稱' };
      const includes = arr(b.includes), excludes = arr(b.excludes);
      const includeIds = arr(b.includeIds), excludeIds = arr(b.excludeIds);
      if (!includes.length && !includeIds.length) return { error: '至少要有一張「必須包含」的卡，否則會match到所有牌組' };
      return {
        doc: {
          name, includes, excludes, includeIds, excludeIds,
          priority: Number.isFinite(Number(b.priority)) ? Number(b.priority) : 100,
          // ⭐v1.56 序位（v156-deck-rule-rank）：整數、夾在 -99～99；⭐v1.57 沒填＝50（DEFAULT_RULE_RANK，走 ruleRank 同一份判準）
          rank: Math.max(-99, Math.min(99, Math.round(ruleRank(b)))),
          enabled: b.enabled !== false,
          note: String((b && b.note) || '').slice(0, 200),
        },
      };
    }

    app.get('/api/admin/deck-rules', requireFirebaseAdmin, async (req, res) => {
      try {
        const rules = await TRULES.find({}).sort({ priority: 1, name: 1 }).toArray();
        res.json({ rules });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.post('/api/admin/deck-rules', requireFirebaseAdmin, async (req, res) => {
      try {
        const s = sanitizeRule(req.body || {});
        if (s.error) return res.status(400).json({ error: s.error });
        const id = String((req.body && req.body.id) || '').trim()
          || ('rule_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7));
        const doc = { ...s.doc, updatedAt: Date.now(), updatedBy: ((req.adminUser && req.adminUser.email) || null) };
        await TRULES.updateOne({ _id: id }, { $set: doc }, { upsert: true });
        invalidateRulesCache();   // v6.119：規則一改就讓 rooms-archetypes 的 30s 快取立刻失效
        res.json({ ok: true, id, rule: { _id: id, ...doc } });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.delete('/api/admin/deck-rules', requireFirebaseAdmin, async (req, res) => {
      try {
        const id = String((req.query && req.query.id) || '');
        if (!id) return res.status(400).json({ error: '需要 id' });
        await TRULES.deleteOne({ _id: id });
        invalidateRulesCache();   // v6.119：規則一改就讓 rooms-archetypes 的 30s 快取立刻失效
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // >>> v157-rank50-migrate
    // ⭐v1.57 一次性遷移（站長：「之前已經設定好的牌組牌型原則也幫我改一下預設為50」）：
    //   沒有序位（v1.56 之前存的）或序位是 0（v1.56 的舊預設）的規則 ⇒ 存成 50。
    //   只跑一次：完成後在 deckRuleSettings 記一筆 rank50Migrated，之後站長刻意改回 0 的規則不會再被改掉。
    //   失敗只記 log（ruleRank 本來就把「沒有序位」當 50，分類結果不受影響）。
    Promise.resolve().then(async () => {
      const META = getSupportPokemonCol();
      if (await META.findOne({ _id: 'rank50Migrated' })) return;
      const r = await TRULES.updateMany({ $or: [{ rank: { $exists: false } }, { rank: null }, { rank: 0 }] },
        { $set: { rank: DEFAULT_RULE_RANK } });
      await META.updateOne({ _id: 'rank50Migrated' }, { $set: { at: Date.now(), modified: (r && r.modifiedCount) || 0 } }, { upsert: true });
      invalidateRulesCache();
      console.log('[deck-rules] v1.57 序位預設 50 遷移完成：' + ((r && r.modifiedCount) || 0) + ' 條');
    }).catch((e) => console.warn('[deck-rules] v1.57 序位遷移失敗（分類照常，沒有序位的規則一律當 50）:', e && e.message));
    // <<< v157-rank50-migrate

    // 命中預覽：存檔前先對最近 N 場（雙方各一副）試算，讓打錯卡名當場就看得出來（全滅＝0 命中）。
    app.post('/api/admin/deck-rules/preview', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      try {
        const s = sanitizeRule(req.body || {});
        if (s.error) return res.status(400).json({ error: s.error });
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 200, 20), 1000);
        const nameMap = await getCardNameMap();
        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });
        // 卡名有效性檢查：規則裡打錯／不存在的卡名，直接指出來（最常見的 0 命中原因）
        const known = new Set(nameMap.values());
        const unknown = [...s.doc.includes, ...s.doc.excludes].filter((n) => !known.has(n));
        const recent = await db.collection('matchRecords')
          .find({}, { projection: { 'p1.cardCounts': 1, 'p1.name': 1, 'p1.email': 1, 'p2.cardCounts': 1, 'p2.name': 1, 'p2.email': 1, endedAt: 1, roomCode: 1 } })
          .sort({ endedAt: -1 }).limit(limit).toArray();
        let decks = 0, hits = 0;
        const samples = [];
        // ⭐v1.56（v156-deck-rule-rank）：除了「符合」幾副，也算「實際會被分到本規則」幾副——
        //   拿目前啟用中的其他規則（編輯中的那條換成表單內容）一起跑中央 classifyDeck；
        //   被序位較高（或同序位、條件較多）的規則拿走的，依那條規則名稱統計，讓站長調序位時看得到效果。
        const editId = String((req.body && req.body.id) || '').trim();
        const others = (await getEnabledRulesCached()).filter((r) => String(r._id) !== editId);
        const cand = { ...s.doc, _id: editId || '__preview__' };
        const pool = s.doc.enabled ? [...others, cand] : others;
        let wins = 0;
        const lostTo = new Map();
        for (const m of recent) {
          for (const side of ['p1', 'p2']) {
            const p = m[side];
            if (!p || !p.cardCounts || !Object.keys(p.cardCounts).length) continue;
            decks++;
            const sets = deckToSets(p.cardCounts, nameMap);
            if (deckMatchesRule(sets, s.doc)) {
              hits++;
              if (samples.length < 8) samples.push({ name: p.name || '', email: p.email || null, endedAt: m.endedAt || null, roomCode: m.roomCode || null });
              const c = classifyDeck(sets, pool);
              if (c.rule === cand) wins++;
              else if (c.rule) lostTo.set(c.rule.name || '?', (lostTo.get(c.rule.name || '?') || 0) + 1);
            }
          }
        }
        const lost = [...lostTo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([name, n]) => ({ name, n }));
        res.json({ ok: true, scannedMatches: recent.length, scannedDecks: decks, hits, wins, lost, samples, unknownCardNames: unknown });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ══ v0.92 牌組原型「明細」：代表 60 張 / 勝場版 / 遺珠之憾 ═══════════════
    //   Wilson 需求：點選某個原型後，看到「依我的規則分類出來、最多人用的 60 張」，
    //   可切換成只看獲勝場次，並推薦沒進 60 張但值得搭配的 15 張，且能一鍵複製牌表。
    //
    //   ⭐為什麼不沿用既有的「2.3 卡牌勝率」來做推薦（Fable 5 稽核結論）：
    //     那張表的分母是全站的 deck-場次，沒有按牌組原型分層 → 一張卡的勝率同時被
    //     「它所屬原型的強度」與「使用它的玩家實力」支配，量不到卡本身的邊際貢獻；
    //     且雙方都帶同一張卡時同時 +1 勝 +1 負，熱門通用卡會被機械性拉向 50%。
    //     正確的統計量是**同一原型內的條件勝率差**（把原型當分層變數，控制掉最大的混雜）：
    //         Δ = P(勝 | 本原型 且 含卡c) − P(勝 | 本原型 且 不含卡c)
    //     再對前項取 Wilson score 的 90% 單尾下界，讓小樣本自動被壓低，
    //     不必另設「勝率差要多大才算數」這種武斷門檻。
    const _archDetailCache = new Map();

    /** Wilson score 區間下界（單尾）。n=0 回 0。用於壓抑小樣本的高勝率假象。 */
    function wilsonLower(w, n, z) {
      if (!n) return 0;
      const p = w / n, z2 = z * z;
      const denom = 1 + z2 / n;
      const centre = p + z2 / (2 * n);
      const margin = z * Math.sqrt((p * (1 - p) + z2 / (4 * n)) / n);
      return Math.max(0, (centre - margin) / denom);
    }

    /** 卡名正規化：去掉括號註解，讓「老大的指令（烏羽）」等同名不同插畫合併成同一張。 */
    function normCardName(n) {
      return String(n || '').replace(/[（(][^）)]*[）)]/g, '').trim() || String(n || '');
    }

    app.get('/api/admin/deck-archetype-detail', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const ruleId = String((req.query && req.query.ruleId) || '');
      if (!ruleId) return res.status(400).json({ error: '需要 ruleId' });
      const source = String(req.query.source) === 'tourn' ? 'tourn' : 'casual';
      const since = req.query.since ? parseInt(req.query.since) : 0;
      const excludeAI = req.query.excludeAI !== 'false';
      const ck = ruleId + '|' + source + '|' + since + '|' + excludeAI;
      const now = Date.now();
      const hit = _archDetailCache.get(ck);
      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });
      try {
        const nameMap = await getCardNameMap();
        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });
        const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();
        const target = rules.find((r) => String(r._id) === ruleId);
        if (!target) return res.status(404).json({ error: '找不到這條規則（可能已刪除）' });

        // 規則的必含卡（恆 100% 出現，不可能有「不含」對照組）→ 遺珠候選要排除
        const mustHave = new Set((target.includes || []).map(normCardName));

        // per-卡名 累積器
        const C = new Map();   // 卡名 → { repId, repCount, nWith, wWith, dist:Map(張數→n), distWin:Map }
        const bump = (name, cardId, copies, isWin, countWin) => {
          let e = C.get(name);
          if (!e) { e = { name, ids: new Map(), nWith: 0, wWith: 0, dist: new Map(), distWin: new Map() }; C.set(name, e); }
          e.ids.set(String(cardId), (e.ids.get(String(cardId)) || 0) + 1);
          e.nWith++; if (isWin) e.wWith++;
          e.dist.set(copies, (e.dist.get(copies) || 0) + 1);
          if (countWin) e.distWin.set(copies, (e.distWin.get(copies) || 0) + 1);
        };
        let decks = 0, wins = 0, losses = 0, draws = 0, winDecks = 0;
        // v6.241：掃了幾筆來源資料（錦標賽＝歸檔場數／休閒＝對戰場數）。
        //   統計端點一旦有上限就會靜默失真，把「實際掃了幾筆」回出去才看得見。
        let scannedSrc = 0;

        /** 把一副牌（cardCounts 物件 或 deckEntries 陣列）累積進統計。 */
        function absorb(cardsRef, result) {
          const sets = deckToSets(cardsRef, nameMap);
          const cls = classifyDeck(sets, rules);            // ⚠只算一次（分類是本端點最重的運算）
          if (!cls.rule || String(cls.rule._id) !== ruleId) return;
          decks++;
          const isWin = result === 'win';
          if (isWin) { wins++; winDecks++; } else if (result === 'loss') losses++; else draws++;
          // 同一卡名可能有多個印刷版本 → 先併成「卡名 → 總張數」
          const byName = new Map();
          const entries = Array.isArray(cardsRef)
            ? cardsRef.map((x) => [x && x.cardId, x && x.count])
            : Object.keys(cardsRef).map((k) => [k, cardsRef[k]]);
          for (const [cid, cnt] of entries) {
            if (cid == null) continue;
            const nm = normCardName(nameMap.get(String(cid)) || '');
            if (!nm) continue;
            const cur = byName.get(nm) || { copies: 0, id: String(cid) };
            cur.copies += Number(cnt) || 0;
            byName.set(nm, cur);
          }
          for (const [nm, v] of byName) bump(nm, v.id, v.copies, isWin, isWin);
        }

        if (source === 'casual') {
          const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow
          // v6.242：**移除 limit(20000)** —— 與 v6.241 對錦標賽側的處理同一個理由：
          //   這支算的是「這個原型內每張卡的採用率／眾數張數／條件勝率差」＝**統計聚合**，
          //   限制筆數不是「少顯示幾列」，而是讓統計數字本身失真（只算最新 20000 場）。
          // ⚠ 改 cursor 逐筆（不 toArray）＋ 每 200 筆 adminScanYield 讓路，
          //   理由與實測數字見 adminScanYield 的註解（cursor 解決記憶體、讓路才解決時間）。
          // ⚠ 下面的聚合（雙方各一副 → absorb）**一字未動**，避免出現兩份口徑。
          const _cursor = db.collection('matchRecords')
            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })
            .sort({ endedAt: -1 });
          for await (const m of _cursor) {
            scannedSrc++;
            const _y = adminScanYield(scannedSrc); if (_y) await _y;
            for (const side of ['p1', 'p2']) {
              const cc = m[side] && m[side].cardCounts;
              if (!cc || !Object.keys(cc).length) continue;
              absorb(cc, casualSideResult(m.winner, side === 'p1'));
            }
          }
        } else {
          const q = {};
          if (since) q.finishedAt = { $gte: since };
          // v6.241：**移除 limit(200)**。這支算的是「這個原型內每張卡的採用率／眾數張數／
          //   條件勝率差（遺珠之憾）」＝**統計聚合**，不是列表顯示；限制筆數不是「少顯示幾列」，
          //   而是讓**統計數字本身失真**（只算最新 200 場歸檔）。回應大小只跟卡種數有關、
          //   與掃了幾場歸檔無關 ⇒ 拿掉上限不會讓回應變肥。
          // ⚠ 改用 cursor 逐筆吃（同 v6.240 champion-report 的手法），**不 toArray**：
          //   歸檔 doc 內含 players[].deckEntries（每場 N×60 張），整包讀進**玩家共用的**
          //   node 行程正是 v6.240 抓到的 1.1GB 事故（Rule 30：不可讓 admin 拖累玩家）。
          // ⚠ 刻意**不**搬去 mongo aggregate：分類走的是本檔 node 端的 deckToSets/classifyDeck，
          //   搬過去會變成「總表一份、明細一份」兩套口徑，同一副牌會被分到不同原型。
          const _cursor = db.collection('tournamentArchives').find(q).sort({ finishedAt: -1 });
          for await (const a of _cursor) {
            scannedSrc++;
            const deckByUid = new Map();
            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);
            for (const m of (a.matches || [])) {
              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）
              for (const uid of [m.p1uid, m.p2uid]) {
                if (!uid) continue;
                const entries = deckByUid.get(String(uid));
                if (!entries || !entries.length) continue;
                absorb(entries, tournSideResult(m.winnerUid, uid));
              }
            }
          }
        }

        if (!decks) {
          const empty = { ruleId, name: target.name, source, since, scannedSrc, sample: { decks: 0, wins: 0, losses: 0, draws: 0 },
                          cards: [], representative60: [], representative60Win: [], winSample: 0, hiddenGems: [] };
          _archDetailCache.set(ck, { at: now, data: empty });
          return res.json(empty);
        }

        // 眾數張數（只在「有放這張卡」的牌組內取）＋ 代表印刷版本 id
        const modeOf = (m) => {
          let best = 0, bestN = -1;
          for (const [cnt, n] of m) if (n > bestN || (n === bestN && cnt > best)) { best = cnt; bestN = n; }
          return best;
        };
        const cards = [...C.values()].map((e) => {
          let repId = null, repN = -1;
          for (const [id, n] of e.ids) if (n > repN) { repId = id; repN = n; }
          return {
            name: e.name, repCardId: repId,
            inclusion: e.nWith / decks,
            modalCount: modeOf(e.dist),
            modalCountWin: e.distWin.size ? modeOf(e.distWin) : null,
            nWith: e.nWith, wWith: e.wWith,
            nWithout: decks - e.nWith, wWithout: wins - e.wWith,
            isInclude: mustHave.has(e.name),
            _distWinN: [...e.distWin.values()].reduce((a, b) => a + b, 0),
          };
        }).sort((a, b) => b.inclusion - a.inclusion || b.nWith - a.nWith);

        // 貪婪湊 60（同名 4 張上限；ACE SPEC 整副 1 張；基本能量無上限）
        // ⚠TPOOL 定義在錦標賽段的另一個閉包，admin 段取不到（用了會 ReferenceError）→ 走本段自建的屬性表
        const attrMap = await getCardAttrMap();
        const isBasicEnergy = (id) => !!(id != null && attrMap.get(String(id))?.basicEnergy);
        const isAceSpec = (id) => !!(id != null && attrMap.get(String(id))?.aceSpec);
        function build60(list, useWinMode) {
          const picked = []; let total = 0, aceUsed = false;
          for (const c of list) {
            if (total >= 60) break;
            let copies = useWinMode ? (c.modalCountWin ?? c.modalCount) : c.modalCount;
            if (!copies) continue;
            if (isAceSpec(c.repCardId)) { if (aceUsed) continue; copies = 1; }
            else if (!isBasicEnergy(c.repCardId)) copies = Math.min(copies, 4);
            if (copies > 60 - total) copies = 60 - total;   // 尾端調整：砍張數優於漏整張卡
            picked.push({ name: c.name, repCardId: c.repCardId, copies, inclusion: c.inclusion });
            total += copies;
            if (isAceSpec(c.repCardId)) aceUsed = true;
          }
          // 湊不滿（4 張 cap 砍過後可能 <60）→ 用採用率最高的基本能量補（唯一無上限、永遠合法）
          if (total < 60) {
            const be = picked.find((p) => isBasicEnergy(p.repCardId)) || list.find((c) => isBasicEnergy(c.repCardId));
            if (be) {
              const inList = picked.find((p) => p.repCardId === be.repCardId);
              if (inList) inList.copies += (60 - total);
              else picked.push({ name: be.name, repCardId: be.repCardId, copies: 60 - total, inclusion: be.inclusion });
              total = 60;
            }
          }
          return { list: picked, total };
        }
        const rep = build60(cards, false);
        const repWin = build60(cards.filter((c) => c._distWinN > 0)
          .sort((a, b) => (b._distWinN / (winDecks || 1)) - (a._distWinN / (winDecks || 1)) || b.nWith - a.nWith), true);
        const in60 = new Set(rep.list.map((x) => x.name));

        // ── 遺珠之憾：同原型內條件勝率差（Wilson 下界 − 基線）──
        const gems = cards.filter((c) =>
            !in60.has(c.name) && !c.isInclude && !isBasicEnergy(c.repCardId)
            && c.inclusion >= 0.08 && c.inclusion <= 0.60
            && c.nWith >= 8 && c.nWithout >= 8)
          .map((c) => {
            const wrWith = c.nWith ? c.wWith / c.nWith : 0;
            const wrWithout = c.nWithout ? c.wWithout / c.nWithout : 0;
            return { name: c.name, repCardId: c.repCardId, modalCount: c.modalCount,
                     nWith: c.nWith, inclusion: c.inclusion, wrWith, wrWithout,
                     score: wilsonLower(c.wWith, c.nWith, 1.64) - wrWithout };
          })
          .filter((g) => g.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 15);

        const data = {
          ruleId, name: target.name, source, since, scannedSrc,
          sample: { decks, wins, losses, draws }, winSample: winDecks,
          cards: cards.map((c) => { const { _distWinN, ...rest } = c; return rest; }).slice(0, 120),
          representative60: rep.list, representative60Total: rep.total,
          representative60Win: repWin.list, representative60WinTotal: repWin.total,
          hiddenGems: gems,
        };
        _archDetailCache.set(ck, { at: now, data });
        if (_archDetailCache.size > 50) { const k = _archDetailCache.keys().next().value; _archDetailCache.delete(k); }
        res.json(data);
      } catch (e) {
        console.warn('[deck-archetype-detail] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // ══ v0.89 牌組原型統計（admin 批次3）══════════════════════════════════════
    //   單位＝「每場對戰的每一側牌組」＝1 筆使用（一場貢獻 2 筆），勝負記到各側。
    //   休閒與錦標賽**分開**統計（資料品質不同：休閒含 AI/本機，錦標賽是正式對局）。
    //   即時計算 + 60s 快取：規則一改就立刻反映，不需要重算批次、也不會有落地欄位失效問題。
    const _archStatsCache = new Map();
    // ══ v6.111 奪冠報告資料端點（給 admin 的「匯出奪冠報告圖」用）══════════════
    //   卡面上的定位：這支只回**分類結果**（每場的冠軍／四強 → 牌組原型），**不回 deckEntries**。
    //   賽事名稱／時間／人數／賽制／matches 前端已經有一份（/api/tournament/admin/stats
    //   的 tournStatsCache），再傳一次會很肥（每場 N×60 張卡）。前端用 eventId + uid 對照即可。
    //
    //   ⭐ 為什麼放在 registerDeckRules 這個 IIFE 內：分類要用 deckToSets/classifyDeck/TRULES/
    //     getCardNameMap，它們都在這個作用域。**不可以**為了「放在錦標賽區塊比較順」而把分類
    //     邏輯抄一份過去——classifyDeck 的註解已經寫明：總表與明細若不同版，同一副牌會被分到
    //     不同原型。名次推導反過來走 app.locals（同一個理由，方向相反）。
    //   ⚠ 作用域陷阱（v0.94/v1.01 兩次事故）：跨 IIFE 的東西一律在 **handler 執行時**才從
    //     app.locals 取，不要在註冊時就解構——那時另一個 IIFE 可能還沒跑完。
    // ── v6.115 大廳「對戰中的房間」牌組原型標籤 ────────────────────────────────
    // 玩家許願：在房間外就能看出裡面雙方在打什麼牌組，想學特定牌組的人比較好找對局觀戰。
    //
    // ⭐ 為什麼一定在後端算：分類規則存在 mongo 的 deckRules，讀取端點掛 requireFirebaseAdmin
    //    （admin 私有），前端拿不到；而且分類要吃整副 60 張牌表，那是隱藏資訊，不能送到大廳。
    //    本端點**只回原型名稱字串**，牌表一張都不出去（白名單建構，不是 delete 私有欄位）。
    //    放在 registerDeckRules 這個 IIFE 內是因為 deckToSets/classifyDeck/TRULES/getCardNameMap
    //    都在這個作用域 —— 不可以為了「放在房間區塊比較順」而把分類邏輯抄第二份
    //    （classifyDeck 的註解已寫明：兩份若不同版，同一副牌會被分到不同原型）。
    //
    // ⚠⚠ 兩條刻意的限制：
    //   ① 只處理 status === 'playing' 的房間。等待中的房間雙方已選牌組但還沒開打，
    //      先看到對方牌組再決定加不加入＝牌組狙擊（Wilson 裁定：只對戰中顯示）。
    //   ② 連 playing 房也要 gameState.phase === 'playing' 才回。開局放置階段對戰畫面本身是
    //      oppHidden（雙方互相看不到場面），若大廳先報出牌組，玩家另開一個分頁就能依對手
    //      牌組決定自己的開局策略。
    //
    // 回傳語義（前端靠這個分辨兩種「沒有」）：
    //   ・字串（含 '未分類'）＝ 有牌表且已比對完成
    //   ・null / 該 roomId 不在回應裡 ＝ 還不知道（未開打、規則庫沒載入、房間不存在）
    const _roomArchCache = new Map();   // roomId -> { at, p1, p2 }；一場對戰內牌組不會變
    // ── v6.229 中央分類出口：大廳標籤與 admin 房間列表共用同一份結果 ────────────
    //   回傳語義（兩個消費端都靠它分辨兩種「沒有」，前端不可把 null 當「未分類」）：
    //   ・字串（含 '未分類'）＝ 有牌表且已比對完成
    //   ・null ＝ 還不知道（沒牌表／卡名對照或規則庫沒載入）
    function archetypeNameOf(entries, nameMap, rules) {
      if (!entries || !entries.length) return null;         // 沒牌表 ＝ 不知道
      if (!nameMap.size || !rules.length) return null;      // 規則庫沒載入 ＝ 不知道
      const c = classifyDeck(deckToSets(entries, nameMap), rules);
      return c.rule ? (c.rule.name || '未分類') : '未分類'; // 有牌表就一定給得出答案
    }
    // ── v6.229 admin「🎮 Oracle 對戰」房間列表的原型 enrich ──────────────────
    //   /api/admin/oracle/rooms 定義在本 IIFE 之外 ⇒ 掛 app.locals、handler 執行時才取
    //   （v0.94 教訓：不可在註冊時解構）。admin 不套大廳的「只限 playing／phase」兩條
    //   防狙擊限制——admin 本來就有 🃏 牌組 modal 可看整副牌，等待中／已結束房也要能分類。
    //   效能：nameMap 全行程只載一次、rules 走 30s TTL（規則 CRUD 即失效），
    //   之後每副牌只是純記憶體 set 運算；整份列表一次 enrich，不做 per-seat await。
    app.locals = app.locals || {};
    app.locals._archetypeEnrichRooms = async (roomsArr) => {
      const nameMap = await getCardNameMap();
      const rules = nameMap.size ? await getEnabledRulesCached() : [];
      for (const r of (roomsArr || [])) {
        const seats = Array.isArray(r && r.seats) ? r.seats : [];
        for (const s of seats) {
          if (s) s.archetype = archetypeNameOf(s.deckEntries, nameMap, rules);
        }
      }
    };
    // >>> v146-admin-arch-search
    // ── v1.46（2026-09-21）admin 房間搜尋也能搜【牌組原型名稱】（含「未分類」）──────────────
    //   站長需求（逐字）：「Oracle 對戰的搜尋功能，應該也要能搜尋排組原型的名稱，這樣子我只要去
    //   已結束的分頁，搜尋 未分類，這樣我就可以快速把還沒分類的排組原型建立起來」。
    //   背景：v6.240 起搜尋改在伺服器端做（分頁後前端只有 50 筆），而原型是**即時算出來的**
    //   （不存在 rooms 文件裡，規則一改結果就變）⇒ Mongo 查不到它，原型搜尋從那時起就失效了。
    //   ⇒ 兩支 helper，分類一律走本 IIFE 的中央 archetypeNameOf（Rule 38：不另寫一份分類）：
    //   ・_archetypeNameMatches(q)：q 有沒有對上任何一條啟用中規則的名稱或「未分類」
    //     （對不上就完全不掃，一般的玩家名／房號搜尋零額外成本）。
    //   ・_archetypeMatchRoomIds(docs, q)：對傳進來的房間（只需 _id ＋ seats.deckEntries）逐座位分類，
    //     回傳任一座位原型名稱包含 q 的房號。null（還不知道）一律不算命中。
    app.locals._archetypeNameMatches = async (q) => {
      const lc = String(q || '').trim().toLowerCase();
      if (!lc) return false;
      if ('未分類'.includes(lc)) return true;
      const nameMap = await getCardNameMap();
      if (!nameMap.size) return false;
      const rules = await getEnabledRulesCached();
      return rules.some((r) => r && r.name && String(r.name).toLowerCase().includes(lc));
    };
    //   v1.49：原本的 _archetypeMatchRoomIds（先 toArray 再同步分類）已由中央 _archetypeScanIds 取代。
    // <<< v146-admin-arch-search
    // >>> v148-admin-match-arch
    // ── v1.48（2026-09-21）admin 📜 對戰歷史改用【牌組原型】＋可搜原型 ──────────────────────────
    //   站長選項（逐字）：「對戰歷史改用原型」。舊版每列只顯示前端猜的「⚔️ 主力打手」
    //   （detectMainFromCardCounts），和 🎮 Oracle 對戰／牌組原型統計用的分類不是同一份。
    //   ⇒ 對戰紀錄的 p1/p2.cardCounts 一律走本 IIFE 的中央 archetypeNameOf（Rule 38：不另寫分類）。
    //   ⚠ cardCounts 是 {cardId: 張數} 物件，archetypeNameOf 要 [{cardId,count}]（它用 .length 判「沒牌表」）
    //     ⇒ 形狀轉換與牌組原型統計的 ccToEntries 相同（純形狀轉換，不含任何分類判準）。
    const _mrEntries = (cc) => (cc && typeof cc === 'object' && !Array.isArray(cc)
      ? Object.entries(cc).map(([cardId, count]) => ({ cardId, count }))
      : []);
    //   就地替每筆紀錄的 p1/p2 補 archetype（字串含「未分類」＝已比對；null＝還不知道）。
    app.locals._archetypeEnrichMatchRecords = async (records) => {
      const nameMap = await getCardNameMap();
      const rules = nameMap.size ? await getEnabledRulesCached() : [];
      for (const r of (records || [])) {
        for (const k of ['p1', 'p2']) {
          const p = r && r[k];
          if (p && typeof p === 'object') p.archetype = archetypeNameOf(_mrEntries(p.cardCounts), nameMap, rules);
        }
      }
    };
    //   v1.49：對戰紀錄要分類的兩副牌表（p1、p2）；原型搜尋交給中央 _archetypeScanIds（邊掃邊讓路）。
    app.locals._matchRecordEntriesList = (r) => ['p1', 'p2'].map((k) => (r && r[k] ? _mrEntries(r[k].cardCounts) : null));
    // <<< v148-admin-match-arch
    // >>> v149-arch-scan-yield
    // ── v1.49 ⭐ 原型搜尋的掃描＋分類一律走這支（邊掃邊讓路）──────────────────────────────
    //   實錄（nginx，台灣 21:22:13 與 21:35:40）：admin「已結束＋搜 未分類」的請求花 1.24／1.27 秒，
    //   同一秒全站其他請求（錦標賽 state／event／chat、休閒輪詢）全部在 node 裡等了 1.0～1.06 秒。
    //   真因：v1.46 用 `.limit(5000).toArray()` 一口氣拉 5000 間房，再同步逐座位分類 ⇒
    //   整段沒有讓出事件迴圈（違反 v6.242 的 Rule 30：admin 全量掃描絕不可讓玩家變慢）。
    //   v1.48 的對戰歷史原型搜尋是同一個寫法，同一個問題。
    //   ⇒ 兩個端點改成共用本 helper：cursor 逐筆（batchSize 200）＋每 200 筆 adminScanYield 讓路＋
    //     分類也在同一個迴圈裡做（不再先整包進記憶體再分類）。分類仍走中央 archetypeNameOf（Rule 38）。
    //   cursor：還沒加 limit 的查詢游標（本 helper 自己數到 cap 就停）；
    //   entriesListOf(doc)：回傳這份文件要分類的牌表陣列（每個元素是 [{cardId,count}]）。
    //   回傳 { ids, scanned }。null（還不知道）一律不算命中。
    //   ⚠ adminScanYield 在外層作用域；用 typeof 取，拿不到時退回同節拍的 setImmediate（守衛抽取時用）。
    const _archYield = (n) => ((typeof adminScanYield === 'function')
      ? adminScanYield(n)
      : ((n % 200 !== 0) ? null : new Promise((r) => setImmediate(r))));
    app.locals._archetypeScanIds = async (cursor, cap, q, entriesListOf) => {
      const lc = String(q || '').trim().toLowerCase();
      if (!lc || !cursor) return { ids: [], scanned: 0 };
      const nameMap = await getCardNameMap();
      const rules = nameMap.size ? await getEnabledRulesCached() : [];
      const ids = [];
      let scanned = 0;
      const handle = (doc) => {
        const hit = (entriesListOf(doc) || []).some((en) => {
          const a = archetypeNameOf(en, nameMap, rules);
          return a != null && String(a).toLowerCase().includes(lc);
        });
        if (hit) ids.push(doc._id);
      };
      if (typeof cursor[Symbol.asyncIterator] === 'function') {
        if (typeof cursor.batchSize === 'function') cursor.batchSize(200);
        for await (const doc of cursor) {
          if (scanned >= cap) break;
          scanned++;
          const _y = _archYield(scanned); if (_y) await _y;
          handle(doc);
        }
      } else {
        // 只有測試替身會走到這裡（真的 mongodb FindCursor 一定可以 async 迭代）；分類仍逐 200 筆讓路
        const arr = await cursor.limit(cap).toArray();
        for (const doc of arr) {
          if (scanned >= cap) break;
          scanned++;
          const _y = _archYield(scanned); if (_y) await _y;
          handle(doc);
        }
      }
      return { ids, scanned };
    };
    // <<< v149-arch-scan-yield
    // ══ v1.28（v6.266）套牌戰績（P1，只有伺服器端）：GET /api/deck-stats?deckId= ══
    //   玩家許願：牌組列表的 ✕ 旁邊放一個 🔍，看這一副牌的休閒勝率／對各原型勝率。
    //   ⭐ 「勝敗紀錄跟著套牌走」天然成立：Deck.id 是 client 端 `crypto.randomUUID()`
    //     產的穩定 UUID（src/lib/decks/storage.ts:65-80），`upsertDeck` 依 id 就地更新
    //     （:47-56）⇒ 編輯不換 id；複製／匯入走 `newDeck()`＝新 UUID ⇒ 勝率天然不跟。
    //     **零遷移、零覆寫**，既有牌組本來就都有 id。
    //
    //   ⭐ 為什麼放在這個 IIFE 內（與 v6.229/v6.111 同一個理由）：對手原型分類要用
    //     deckToSets／classifyDeck／TRULES／getCardNameMap，它們都在這個作用域。
    //     **不可以**為了「放在 match-record 區塊比較順」而把分類邏輯抄第二份 ——
    //     classifyDeck 的註解已寫明：兩份若不同版，同一副牌會被分到不同原型。
    //
    //   ⚠⚠ 事件迴圈（站長最在意的紅線；pm2 是 **fork_mode 單 instance** ⇒ 這支端點與
    //     錦標賽跑在**同一個 node 行程**，任何連續阻塞都會直接變成錦標賽的 lag）。
    //     四道防線，缺一不可：
    //       ① 兩支 **sparse** 索引（見檔案上方的服務啟動段）⇒ IXSCAN 而不是 COLLSCAN。
    //       ② **啟動自驗：沒有索引就自我停用**（回 503）。無索引 ＝ 對 18.5 萬筆
    //          matchRecords 做 COLLSCAN，那是上百 MB 的連續阻塞，絕不可以上線。
    //       ③ cursor 逐筆（不 toArray）＋ 每 200 筆走中央 adminScanYield 讓路
    //          （v6.242：cursor 只解決記憶體、**讓路才解決時間**）。
    //       ④ 硬上限 DECK_STATS_SCAN_CAP 筆 ＋ per-deckId 60s 快取 ＋ per-IP 限流。
    //
    //   ⚠ 免登入（站長覆核中）：deckId 是 client 端產的 UUID、猜不到 ⇒ 它本身就是憑證；
    //     而且牌組存在玩家 localStorage，伺服器根本沒有「這副牌屬於誰」的對照，
    //     就算要求登入也判斷不出誰有權看。改以「不可猜 ＋ 限流」防刷。
    //   ⚠ 白名單建構：回應只有數字與**原型名稱字串**；對手的 email／暱稱／房號／
    //     牌表一個位元都不出去（同 /api/rooms-archetypes 的原則）。
    const DECK_STATS_SCAN_CAP = 5000;      // 單發最多掃幾筆（超過就 truncated:true 誠實回報）
    const DECK_STATS_TTL = 60000;          // per-deckId 快取（比照 v0.89 統計端點的 60s）
    const DS_RATE_WINDOW = 60 * 1000, DS_RATE_MAX = 30;
    const _deckStatsCache = new Map();     // deckId -> { at, data }
    const _dsRateBuckets = new Map();      // ip -> number[]
    function dsRateLimitCheck(ip) {
      const now = Date.now();
      const arr = (_dsRateBuckets.get(ip) || []).filter((t) => now - t < DS_RATE_WINDOW);
      if (arr.length >= DS_RATE_MAX) { _dsRateBuckets.set(ip, arr); return false; }
      arr.push(now); _dsRateBuckets.set(ip, arr);
      if (_dsRateBuckets.size > 5000) {                       // lazy prune，別讓 map 無限長大
        for (const [k, v] of _dsRateBuckets) if (!v.length || now - v[v.length - 1] > DS_RATE_WINDOW) _dsRateBuckets.delete(k);
      }
      return true;
    }
    // ⚠⚠ 索引自驗。**沒有索引就不可以查**（見上面第②道防線）。
    //   listIndexes 本身也不能每發都打 ⇒ 成功結果快取 60s；失敗結果退避 10s
    //   （剛開機時索引可能還在建，不要一次失敗就整天停用，也不要狂打 listIndexes）。
    let _dsIndexOk = { at: 0, ok: false };
    async function deckStatsIndexReady() {
      const now = Date.now();
      if (_dsIndexOk.ok && now - _dsIndexOk.at < DECK_STATS_TTL) return true;
      if (!_dsIndexOk.ok && _dsIndexOk.at && now - _dsIndexOk.at < 10000) return false;
      try {
        const idx = await db.collection('matchRecords').indexes();
        const keys = (idx || []).map((i) => JSON.stringify(i && i.key));
        const ok = keys.includes('{"p1.deckId":1}') && keys.includes('{"p2.deckId":1}');
        _dsIndexOk = { at: now, ok };
        if (!ok) console.warn('[deck-stats] 缺 p1.deckId／p2.deckId 索引 ⇒ 端點自我停用（避免 COLLSCAN 拖垮錦標賽）');
        return ok;
      } catch (e) { _dsIndexOk = { at: now, ok: false }; return false; }
    }
    // ══ ⭐v6.276（P3a）錦標賽勝率 ═══════════════════════════════════════════════
    //   資料來源＝tournamentArchives（永久歸檔、自包含 players[]＋matches[]；TMATCH 會被
    //   v0.58 排程清掃、且沒有 deckId 對照，不能當來源）。口徑與 /api/admin/deck-archetype-stats
    //   的錦標賽側完全一致：**非 bye 且有勝方**的對局才計（平手場沒有 winnerUid ⇒ 不計）。
    //   ⚠ 上線前的歸檔沒有 players[].deckId ⇒ 查不到＝維持 status:'not-collected'（累積中），
    //     絕不做歷史回填（email＋牌表吻合的近似比對會誤配到別人的牌組）。
    //   ⚠⚠ 索引缺席時只把錦標賽段 fail-closed 成 not-collected，休閒段照常回應 ——
    //     對舊 client 的可見行為與 BASE 完全相同；但絕不容許無索引查詢
    //     （COLLSCAN 會把含 deckEntries 的大 doc 整批吃進 node）。
    const DECK_STATS_TARCH_CAP = 300;      // 單發最多掃幾場歸檔（超過 truncated:true 誠實回報）
    let _dsTarchIdxOk = { at: 0, ok: false };
    async function deckStatsTarchIndexReady() {
      const now = Date.now();
      if (_dsTarchIdxOk.ok && now - _dsTarchIdxOk.at < DECK_STATS_TTL) return true;
      if (!_dsTarchIdxOk.ok && _dsTarchIdxOk.at && now - _dsTarchIdxOk.at < 10000) return false;
      try {
        const idx = await db.collection('tournamentArchives').indexes();
        const keys = (idx || []).map((i) => JSON.stringify(i && i.key));
        const ok = keys.includes('{"players.deckId":1}');
        _dsTarchIdxOk = { at: now, ok };
        if (!ok) console.warn('[deck-stats] 缺 players.deckId 索引 ⇒ 錦標賽段 fail-closed（維持 not-collected）');
        return ok;
      } catch (e) { _dsTarchIdxOk = { at: now, ok: false }; return false; }
    }
    app.get('/api/deck-stats', async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();
      if (!dsRateLimitCheck(ip)) return res.status(429).json({ error: '請求過於頻繁（每分鐘最多 30 次）' });
      const deckId = sanitizeDeckId(req.query && req.query.deckId);
      if (!deckId) return res.status(400).json({ error: 'deckId required' });
      // ⚠⚠ 自我停用：回 503 且**不帶 deckStatsApi 哨兵** ⇒ client 一律當「伺服器不支援」處理。
      if (!(await deckStatsIndexReady())) return res.status(503).json({ error: 'deck-stats 尚未就緒（索引未建立）' });
      const now = Date.now();
      const hit = _deckStatsCache.get(deckId);
      if (hit && now - hit.at < DECK_STATS_TTL) return res.json({ ...hit.data, cached: true });
      try {
        const nameMap = await getCardNameMap();
        const rules = nameMap.size ? await getEnabledRulesCached() : [];   // 30s TTL
        // ── 休閒勝率口徑＝**只算線上對戰**（站長裁定）────────────────────────
        //   沿用中央 buildCasualCleanFilter（單一來源）：`roomCode:{$type:'string'}`
        //   ⇒ vsAI 與本機雙人一律不計入；離開場只排除 finalTurn<=2（v0.91 裁定）。
        //   ⚠⚠ buildCasualCleanFilter 回傳的物件**自己就帶一個 `$or`**（離開場那條），
        //     直接把 deckId 的 $or 塞進同一層會把它整條**覆蓋掉** ⇒ 一律用 $and 併。
        const q = { $and: [buildCasualCleanFilter({ archNoShow: true }), { $or: [{ 'p1.deckId': deckId }, { 'p2.deckId': deckId }] }] };   // v160-noshow-all：第一回合沒進場不算
        // ⚠⚠ **不可以**把 cardCounts 物件直接丟給 archetypeNameOf：它的第一行是
        //   `if (!entries || !entries.length) return null`，那是為 deckEntries **陣列**寫的；
        //   matchRecords 存的是 cardCounts **物件**，`.length` 恆為 undefined
        //   ⇒ 每一筆都會回 null、整張表**靜默全空**（不報錯、不 500，只是永遠沒有資料）。
        // ⭐ 修法是「轉形狀」不是「抄一份分類邏輯」：先把 {cardId: 張數} 轉成
        //   [{cardId,count}]（deckToSets 兩種形狀都吃），再走 v6.229 的**中央**
        //   archetypeNameOf ⇒ 全站分類語義只有一份（含「null ＝ 還不知道」的回傳語義），
        //   與 admin 房間列表／大廳標籤／牌組原型統計是同一份結果。
        //   ⚠ 抄第二份會讓同一副牌在不同畫面被分到不同原型（classifyDeck 的註解已寫明），
        //     而且會讓 v6.229 守衛的「單一錨點」突變測試失效。
        const ccToEntries = (cc) => (cc && typeof cc === 'object' && !Array.isArray(cc)
          ? Object.entries(cc).map(([cardId, count]) => ({ cardId, count }))
          : []);
        const oppArchetypeOf = (cc) => archetypeNameOf(ccToEntries(cc), nameMap, rules);
        const overall = { games: 0, wins: 0, losses: 0, draws: 0 };
        const byArch = new Map();
        let scanned = 0, truncated = false;
        const _cursor = db.collection('matchRecords')
          .find(q, { projection: { 'p1.deckId': 1, 'p2.deckId': 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })
          .sort({ endedAt: -1 });
        for await (const m of _cursor) {
          if (scanned >= DECK_STATS_SCAN_CAP) { truncated = true; break; }
          scanned++;
          const _y = adminScanYield(scanned); if (_y) await _y;   // ⚠ 每 200 筆讓路（v6.242）
          // 這副牌坐哪一側。⚠ 不採信查詢條件、自己再判一次（v6.009 教訓）。
          const isP1 = !!(m.p1 && m.p1.deckId === deckId);
          const isP2 = !!(m.p2 && m.p2.deckId === deckId);
          if (!isP1 && !isP2) continue;
          const r = casualSideResult(m.winner, isP1);            // 雙方同一副牌時以 p1 側為準
          overall.games++;
          if (r === 'win') overall.wins++; else if (r === 'loss') overall.losses++; else overall.draws++;
          // 對手原型。⚠ null ＝「還不知道」，一律**不記帳**，絕不可以混進「未分類」那一列。
          const opp = isP1 ? m.p2 : m.p1;
          const an = oppArchetypeOf(opp && opp.cardCounts);
          if (an === null) continue;
          const v = byArch.get(an) || { games: 0, wins: 0, losses: 0, draws: 0 };
          v.games++;
          if (r === 'win') v.wins++; else if (r === 'loss') v.losses++; else v.draws++;
          byArch.set(an, v);
        }
        const wr = (w, l) => ((w + l) > 0 ? w / (w + l) : null);
        // ── ⭐v6.276 錦標賽勝率（來源與口徑見上方 DECK_STATS_TARCH_CAP 的說明）────────
        //   ⚠ 迴圈變數刻意用 _ta／_tm（不是 _cursor／m）：G2 守衛以「for await (const m of
        //     _cursor)」計數全檔 cursor 逐筆處，名字撞上會讓那支守衛失準。
        const _tourn = {
          status: 'not-collected', games: 0, wins: 0, losses: 0, draws: 0, winRate: null,
          // ⭐ 新欄位一律附加在**既有六個 key 之後**：舊 client（v6.267）的 normalize 只讀
          //   已知欄位，且畫面上錦標賽欄寫死「累積中」⇒ 舊 client 行為零改變。
          since: 'v6.276', vsArchetype: [], events: 0, scanned: 0, truncated: false, scanCap: DECK_STATS_TARCH_CAP,
        };
        if (await deckStatsTarchIndexReady()) {
          const tByArch = new Map();
          let _tn = 0;                                   // 讓路節拍計數（players＋matches 逐元素）
          const _tc = db.collection('tournamentArchives')
            .find({ 'players.deckId': deckId },
                  { projection: { 'players.uid': 1, 'players.deckId': 1, 'players.deckEntries': 1, matches: 1 } })
            .sort({ finishedAt: -1 });
          for await (const _ta of _tc) {
            if (_tourn.events >= DECK_STATS_TARCH_CAP) { _tourn.truncated = true; break; }
            _tourn.events++;
            // 這副牌在這場賽事屬於哪個 uid。⚠ 不採信查詢條件、自己再判一次（v6.009 教訓）。
            const _myUids = new Set(); const _entriesByUid = new Map();
            for (const _tp of ((_ta && _ta.players) || [])) {
              if (!_tp || _tp.uid == null) continue;
              _tn++; const _y1 = adminScanYield(_tn); if (_y1) await _y1;   // ⚠ 每 200 個元素讓路（v6.242）
              _entriesByUid.set(String(_tp.uid), Array.isArray(_tp.deckEntries) ? _tp.deckEntries : []);
              if (_tp.deckId === deckId) _myUids.add(String(_tp.uid));
            }
            if (!_myUids.size) continue;
            for (const _tm of ((_ta && _ta.matches) || [])) {
              _tn++; const _y2 = adminScanYield(_tn); if (_y2) await _y2;   // ⚠ 每 200 個元素讓路（v6.242）
              // 口徑同 /api/admin/deck-archetype-stats 錦標賽側：非 bye、有勝方、不是未進場判勝（v160-noshow-all 走中央述詞）才計。
              if (!archTournMatchCounts(_tm)) continue;
              const _p1Mine = _tm.p1uid != null && _myUids.has(String(_tm.p1uid));
              const _p2Mine = _tm.p2uid != null && _myUids.has(String(_tm.p2uid));
              if (!_p1Mine && !_p2Mine) continue;
              const _myUid = _p1Mine ? String(_tm.p1uid) : String(_tm.p2uid);  // 雙方同副牌時以 p1 側為準（同休閒）
              const _r = tournSideResult(_tm.winnerUid, _myUid);
              _tourn.games++;
              if (_r === 'win') _tourn.wins++; else _tourn.losses++;           // 平手場已被「有勝方」濾掉 ⇒ draws 恆 0
              // 對手原型：歸檔的 deckEntries 本來就是陣列形狀，直接走 v6.229 的中央 archetypeNameOf。
              const _oppUid = _p1Mine ? _tm.p2uid : _tm.p1uid;
              const _oppEntries = _oppUid != null ? _entriesByUid.get(String(_oppUid)) : null;
              const _an = (_oppEntries && _oppEntries.length) ? archetypeNameOf(_oppEntries, nameMap, rules) : null;
              if (_an === null) continue;                 // 「還不知道」一律不記帳（同休閒段）
              const _tv = tByArch.get(_an) || { games: 0, wins: 0, losses: 0, draws: 0 };
              _tv.games++;
              if (_r === 'win') _tv.wins++; else _tv.losses++;
              tByArch.set(_an, _tv);
            }
          }
          _tourn.scanned = _tn;
          if (_tourn.games > 0) {
            _tourn.status = 'ok';
            _tourn.winRate = wr(_tourn.wins, _tourn.losses);
            _tourn.vsArchetype = [...tByArch.entries()]
              .map(([name, v]) => ({ name, games: v.games, wins: v.wins, losses: v.losses, draws: v.draws, winRate: wr(v.wins, v.losses) }))
              .sort((a, b) => b.games - a.games || String(a.name).localeCompare(String(b.name)));
          }
        }
        const data = {
          ok: true,
          // ⭐ 哨兵：舊伺服器沒有這個欄位 ⇒ 下一版 client 用
          //   `typeof body.deckStatsApi === 'number'` 判斷「伺服器支援了嗎」，
          //   缺席就把放大鏡整個藏起來（不要顯示一張全 0 的表騙玩家）。
          deckStatsApi: 1,
          deckId,
          casual: {
            scope: 'online-only',        // 站長裁定：vsAI 與本機雙人不計入
            games: overall.games, wins: overall.wins, losses: overall.losses, draws: overall.draws,
            winRate: wr(overall.wins, overall.losses),
          },
          vsArchetype: [...byArch.entries()]
            .map(([name, v]) => ({ name, games: v.games, wins: v.wins, losses: v.losses, draws: v.draws, winRate: wr(v.wins, v.losses) }))
            .sort((a, b) => b.games - a.games || String(a.name).localeCompare(String(b.name))),
          // ⭐v6.276（P3a）：錦標賽勝率上線 —— TREGS 報名與歸檔 players[] 從本版起帶 deckId。
          //   查得到資料 ⇒ status:'ok'＋真數字；查不到（含上線前的賽事）⇒ 維持
          //   status:'not-collected'（舊 client 顯示「累積中」，行為與 v6.266 相同）。
          tournament: _tourn,
          // ⚠ 誠實回報：既有牌組**不做歷史回填**（回填只能靠「email＋60 張吻合」的近似比對，
          //   會誤配到別人的牌組）⇒ 統計一律「自 v6.266 起算」。
          since: 'v6.266',
          scanned, truncated, scanCap: DECK_STATS_SCAN_CAP, at: now,
        };
        _deckStatsCache.set(deckId, { at: now, data });
        if (_deckStatsCache.size > 500) {
          for (const [k, v] of _deckStatsCache) if (now - v.at > DECK_STATS_TTL) _deckStatsCache.delete(k);
        }
        res.json({ ...data, cached: false });
      } catch (e) {
        console.warn('[deck-stats] error:', e.message);
        res.status(500).json({ error: String((e && e.message) || e) });
      }
    });

    app.get('/api/rooms-archetypes', async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      try {
        const ids = String(req.query.ids || '').split(',')
          .map((s) => String(s || '').trim().toUpperCase())
          .filter((s) => /^[A-Z0-9]{1,8}$/.test(s))
          .slice(0, 40);
        if (!ids.length) return res.json({ rooms: {} });
        const now = Date.now();
        const out = {};
        const need = [];
        for (const id of ids) {
          const hit = _roomArchCache.get(id);
          if (hit && now - hit.at < 300000) out[id] = { p1: hit.p1, p2: hit.p2 };
          else need.push(id);
        }
        if (need.length) {
          const nameMap = await getCardNameMap();
          const rules = nameMap.size ? await getEnabledRulesCached() : [];   // v6.119：30s TTL
          const docs = await db.collection('rooms').find(
            { _id: { $in: need }, status: 'playing' },
            { projection: { 'seats.deckEntries': 1, 'gameState.phase': 1, status: 1 } },
          ).toArray();
          // v6.229：改走中央 archetypeNameOf —— admin 房間列表與這裡必須是同一份分類結果
          const nameOf = (entries) => archetypeNameOf(entries, nameMap, rules);
          for (const r of docs) {
            if (!r.gameState || r.gameState.phase !== 'playing') continue;   // ⚠ 限制②
            const seats = Array.isArray(r.seats) ? r.seats : [];
            const p1 = nameOf(seats[0] && seats[0].deckEntries);
            const p2 = nameOf(seats[1] && seats[1].deckEntries);
            _roomArchCache.set(String(r._id), { at: now, p1, p2 });
            out[String(r._id)] = { p1, p2 };   // ⭐ 白名單：只有這兩個字串會離開伺服器
          }
          if (_roomArchCache.size > 500) {
            for (const [k, v] of _roomArchCache) if (now - v.at > 600000) _roomArchCache.delete(k);
          }
        }
        res.json({ rooms: out });
      } catch (e) {
        res.status(500).json({ error: String((e && e.message) || e) });
      }
    });

    app.get('/api/admin/champion-report', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      try {
        const since = req.query.since ? parseInt(req.query.since) : 0;
        const nameMap = await getCardNameMap();
        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });
        const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();
        const detectCut = (app.locals || {})._detectCutPlacements;
        const q = {};
        if (since) q.finishedAt = { $gte: since };
        // v6.240：**移除 limit(500)**。這支是「冠軍／四強 → 牌組原型」的**統計聚合**，
        //   限制筆數不是「少顯示幾列」，是讓**統計數字本身失真**（只算最新 500 場）。
        //   ⚠ 改用 cursor 逐筆處理，不把全部歸檔（含 players[].deckEntries，每場 N×60 張）
        //     一次 toArray 讀進 node 記憶體；回應本來就只回每場一小包摘要，不會變大。
        const _cursor = db.collection('tournamentArchives').find(q).sort({ finishedAt: -1 });
        const archetypeOf = (entries) => {
          if (!entries || !entries.length) return null;
          const c = classifyDeck(deckToSets(entries, nameMap), rules);
          return c.rule ? (c.rule.name || null) : null;
        };
        const events = [];
        let _scanned = 0;
        for await (const a of _cursor) {
          _scanned++;
          events.push(((a) => {
          const deckByUid = new Map();
          for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);
          const champUid = a.championUid ? String(a.championUid) : null;
          // ⚠ detectCut 拿不到（載入順序異常）時一律回「判不出名次」，不要自己補一套。
          const cut = (typeof detectCut === 'function' && a.matches)
            ? detectCut(a.matches) : { finals: new Set(), top4: new Set(), top8: new Set() };
          const top4 = [...(cut.top4 || [])].map((uid) => ({
            uid: String(uid), archetype: archetypeOf(deckByUid.get(String(uid))),
          }));
          return {
            eventId: a.eventId,
            championUid: champUid,
            championArchetype: champUid ? archetypeOf(deckByUid.get(champUid)) : null,
            finals: [...(cut.finals || [])].map(String),
            top4,
            // 名次推不出來時（決賽非單一場＝賽程結構異常）明確標出來，讓圖上可以誠實說明，
            // 而不是靜默把那場當成「沒有四強」。
            placementsOk: (cut.top4 || new Set()).size > 0,
          };
        })(a));
        }
        res.json({ events, scannedEvents: _scanned, ruleCount: rules.length, generatedAt: Date.now() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.get('/api/admin/deck-archetype-stats', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const source = ['casual', 'tourn', 'all'].includes(String(req.query.source)) ? String(req.query.source) : 'all';
      const since = req.query.since ? parseInt(req.query.since) : 0;
      const excludeAI = req.query.excludeAI !== 'false';
      const ck = source + '|' + since + '|' + excludeAI;
      const now = Date.now();
      const hit = _archStatsCache.get(ck);
      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });
      try {
        const nameMap = await getCardNameMap();
        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });
        const rules = (await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray());
        const mk = () => ({ usage: 0, wins: 0, losses: 0, draws: 0 });
        const stat = { casual: new Map(), tourn: new Map() };
        const unclassified = { casual: { usage: 0, wins: 0, losses: 0, draws: 0, cardFreq: new Map() },
                               tourn: { usage: 0, wins: 0, losses: 0, draws: 0, cardFreq: new Map() } };
        const scanned = { casualMatches: 0, casualDecks: 0, tournEvents: 0, tournDecks: 0 };
        // v0.93：有幾副牌同時命中 >=2 條規則。為 0 就代表規則彼此互斥、完全不需要優先序。
        let multiHit = 0;

        /** 把一副牌歸類並記帳。result: 'win'|'loss'|'draw' */
        function tally(bucket, cardsRef, result) {
          const sets = deckToSets(cardsRef, nameMap);
          const c = classifyDeck(sets, rules);
          if (c.all.length >= 2) multiHit++;
          const target = c.rule ? (stat[bucket].get(String(c.rule._id)) || stat[bucket].set(String(c.rule._id), mk()).get(String(c.rule._id)))
                                : unclassified[bucket];
          target.usage++;
          if (result === 'win') target.wins++; else if (result === 'loss') target.losses++; else target.draws++;
          if (!c.rule) {   // 未分類：記錄高頻卡，方便 Wilson 就地開新規則
            for (const n of sets.names) unclassified[bucket].cardFreq.set(n, (unclassified[bucket].cardFreq.get(n) || 0) + 1);
          }
        }

        // ── 休閒（matchRecords）──沿用既有淨化規則（v0.98 只算有房號＝排 AI 與本機；v0.27/0.39 排中途離開）
        if (source === 'casual' || source === 'all') {
          // v0.91：改用中央 buildCasualCleanFilter（單一來源，含離開場 finalTurn 門檻）
          const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow
          // v6.242：**移除 limit(20000)** —— 同明細端點：這是「每個原型的使用次數／勝負／
          //   勝率」的統計聚合，限制筆數＝統計數字本身失真（只算最新 20000 場）。
          // ⚠ cursor 逐筆（不 toArray）＋ 每 200 筆 adminScanYield 讓路（見該函式註解）。
          // ⚠ 下面的聚合（tally）**一字未動**；淨化規則仍走中央 buildCasualCleanFilter。
          const _cursor = db.collection('matchRecords')
            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })
            .sort({ endedAt: -1 });
          for await (const m of _cursor) {
            scanned.casualMatches++;
            const _y = adminScanYield(scanned.casualMatches); if (_y) await _y;
            for (const side of ['p1', 'p2']) {
              const cc = m[side] && m[side].cardCounts;
              if (!cc || !Object.keys(cc).length) continue;
              scanned.casualDecks++;
              tally('casual', cc, casualSideResult(m.winner, side === 'p1'));
            }
          }
        }

        // ── 錦標賽（tournamentArchives）──每場非 bye 且有勝方的對局，雙方各記一副（報名鎖定的那副）
        if (source === 'tourn' || source === 'all') {
          const q = {};
          if (since) q.finishedAt = { $gte: since };
          // v6.241：**移除 limit(200)** —— 與明細端點同一個理由：這是「每個原型的使用次數／
          //   勝負／勝率」的統計聚合，限制筆數＝統計數字本身失真（只算最新 200 場）。
          //   同樣改 cursor 逐筆，不把含 deckEntries 的整批歸檔 toArray 進記憶體。
          const _cursor = db.collection('tournamentArchives').find(q).sort({ finishedAt: -1 });
          for await (const a of _cursor) {
            scanned.tournEvents++;
            const deckByUid = new Map();
            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);
            for (const m of (a.matches || [])) {
              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）
              for (const uid of [m.p1uid, m.p2uid]) {
                if (!uid) continue;
                const entries = deckByUid.get(String(uid));
                if (!entries || !entries.length) continue;
                scanned.tournDecks++;
                tally('tourn', entries, tournSideResult(m.winnerUid, uid));
              }
            }
          }
        }

        // v1.00 未分類高頻卡的兩道過濾（在輸出階段做，不影響 tally 效能；
        //   清單一改也不必重掃資料）：①只留寶可夢 ②排除玩家自訂的支援型寶可夢。
        const [pokeNames, supportNames] = await Promise.all([getPokemonNameSet(), getSupportPokemonNames()]);
        const pack = (bucket) => {
          const out = [];
          for (const r of rules) {
            const v = stat[bucket].get(String(r._id));
            if (!v) continue;
            const dec = v.wins + v.losses;
            out.push({ ruleId: String(r._id), name: r.name, usage: v.usage, wins: v.wins, losses: v.losses,
                       draws: v.draws, winRate: dec > 0 ? v.wins / dec : null, sampleOk: v.usage >= 10 });
          }
          out.sort((a, b) => b.usage - a.usage);
          const u = unclassified[bucket];
          const udec = u.wins + u.losses;
          // ⚠先過濾再 slice(15) —— 反過來的話會先被通用卡佔滿名額、寶可夢一張都不剩。
          const allFreq = [...u.cardFreq.entries()].sort((a, b) => b[1] - a[1]);
          const topCards = allFreq
            .filter(([name]) => pokeNames.has(name) && !supportNames.has(name))
            .slice(0, 20)
            .map(([name, n]) => ({ name, decks: n }));
          // 一併回報「被濾掉幾張」，讓人知道清單有在作用（不然會懷疑是不是壞了）
          const filteredOut = {
            nonPokemon: allFreq.filter(([n]) => !pokeNames.has(n)).length,
            support: allFreq.filter(([n]) => pokeNames.has(n) && supportNames.has(n)).length,
          };
          return { rows: out, unclassified: { usage: u.usage, wins: u.wins, losses: u.losses, draws: u.draws,
                   winRate: udec > 0 ? u.wins / udec : null, topCards, filteredOut } };
        };

        const data = { source, since, excludeAI, ruleCount: rules.length, scanned, multiHit,
                       casual: (source === 'tourn') ? null : pack('casual'),
                       tourn: (source === 'casual') ? null : pack('tourn') };
        _archStatsCache.set(ck, { at: now, data });
        if (_archStatsCache.size > 50) { const k = _archStatsCache.keys().next().value; _archStatsCache.delete(k); }
        res.json(data);
      } catch (e) {
        console.warn('[deck-archetype-stats] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // v1.00 支援型寶可夢清單（未分類高頻卡的排除名單）
  app.get('/api/admin/support-pokemon', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    try { res.json({ names: [...(await getSupportPokemonNames())].sort() }); }
    catch (e) { res.status(500).json({ error: e.message }); }
  });
  app.post('/api/admin/support-pokemon', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    try {
      // ⚠v1.02:原本寫成「不是陣列就當空陣列」,結果 body 根本沒被解析時
      //   (前端漏帶 Content-Type: application/json,express.json() 就不解析)
      //   會**靜默把整份清單存成空的**、還回 ok:true —— 使用者只看到「點了沒反應」。
      //   「使用者真的要清空」與「body 沒收到」必須分得出來:前者送 names: [],
      //   後者連 names 這個欄位都沒有 → 一律回 400 講清楚原因。
      if (!req.body || typeof req.body !== 'object') {
        return res.status(400).json({ error: '請求 body 未被解析（是否漏了 Content-Type: application/json？）' });
      }
      if (!Array.isArray(req.body.names)) {
        return res.status(400).json({ error: 'names 必須是陣列（清空請送空陣列 []）' });
      }
      const raw = req.body.names;
      // 去重、去空白、上限 300（避免誤貼整份牌表）
      const names = [...new Set(raw.map((x) => String(x || '').trim()).filter(Boolean))].slice(0, 300);
      await getSupportPokemonCol().updateOne({ _id: 'supportPokemon' },
        { $set: { names, updatedAt: Date.now() } }, { upsert: true });
      _archStatsCache.clear();   // 清單一改，統計要立刻反映
      res.json({ ok: true, names });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  // >>> v157-reclassify
  // ⭐v1.57（站長 2026-10-07）：「我常常更新規則，因此冠軍的牌組原型規則不一定是最新的」「牌組公布欄也有這個狀況，
  //   希望我在 admin 牌組原則那邊，提供我一個一鍵更新的按鈕，去更新之前儲存有相關牌組判定的部分（可能別的地方也有），都採用最新的判定」。
  //   盤點（本版查過）：牌型「存進資料庫」的只有牌組公布欄（deckPosts.archetype，投稿當下算的）；
  //   大廳／房間列表／對戰紀錄／原型統計／奪冠報告／套牌戰績都是讀取時用規則現算，但有幾份結果快取（最長 10 分鐘）。
  //   ⇒ ① classify-decks：給一批牌表、用「當下最新、不經快取」的規則分類（歷屆賽事冠軍牌型用）
  //      ② reclassify-stored：公布欄每一篇用最新規則重算並寫回；順便清掉本 IIFE 所有原型結果快取。
  //   ⚠ 分類一律走本 IIFE 的中央 archetypeNameOf（Rule 38：不另寫一份分類）。
  async function freshRulesForReclassify() {
    invalidateRulesCache();
    return TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();
  }
  // 公布欄存的語義與投稿時的 dpClassify 相同：命中＝規則名、沒命中／不知道＝''（不存「未分類」字樣）
  function storedPostArchetype(entries, nameMap, rules) {
    const a = archetypeNameOf(entries, nameMap, rules);
    return (a && a !== '未分類') ? a : '';
  }
  function normDeckEntries(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const e of arr.slice(0, 120)) {
      if (!e || typeof e !== 'object') continue;
      const cid = String(e.cardId == null ? '' : e.cardId);
      const n = Number(e.count);
      if (!/^[0-9A-Za-z_-]{1,40}$/.test(cid) || !Number.isFinite(n) || n < 1 || n > 60) continue;
      out.push({ cardId: cid, count: Math.round(n) });
    }
    return out;
  }
  app.post('/api/admin/deck-rules/classify-decks', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    try {
      const decks = (req.body && Array.isArray(req.body.decks)) ? req.body.decks : null;
      if (!decks) return res.status(400).json({ error: 'decks 必須是陣列' });
      if (decks.length > 1000) return res.status(400).json({ error: '一次最多 1000 副' });
      const nameMap = await getCardNameMap();
      if (!nameMap.size) return res.status(503).json({ error: '卡名對照還沒載入，請稍後再試' });
      const rules = await freshRulesForReclassify();
      const results = {};
      let n = 0;
      for (const d of decks) {
        n++;
        const _y = _archYield(n); if (_y) await _y;
        const key = String((d && d.key) || '').slice(0, 80);
        if (!key) continue;
        results[key] = archetypeNameOf(normDeckEntries(d.entries), nameMap, rules);   // null＝不知道（沒牌表）
      }
      res.json({ ok: true, rulesCount: rules.length, results, at: Date.now() });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
  let _reclassifyBusy = false;
  app.post('/api/admin/deck-rules/reclassify-stored', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    if (_reclassifyBusy) return res.status(409).json({ error: '上一次重新判定還在跑，請稍候' });
    _reclassifyBusy = true;
    try {
      const nameMap = await getCardNameMap();
      // ⚠ 卡名對照沒載入時 archetypeNameOf 一律回 null ⇒ 會把每一篇都寫成 ''（整批洗掉）⇒ 擋下來
      if (!nameMap.size) return res.status(503).json({ error: '卡名對照還沒載入，請稍後再試' });
      const rules = await freshRulesForReclassify();
      const DP = db.collection('deckPosts');
      const cursor = DP.find({}, { projection: { entries: 1, archetype: 1, deckName: 1 } });
      if (typeof cursor.batchSize === 'function') cursor.batchSize(200);
      let scanned = 0, changed = 0;
      const samples = [], byName = {};
      let ops = [];
      const now = Date.now();
      const flush = async () => { if (ops.length) { await DP.bulkWrite(ops, { ordered: false }); ops = []; } };
      for await (const doc of cursor) {
        scanned++;
        const _y = _archYield(scanned); if (_y) await _y;
        const to = storedPostArchetype(normDeckEntries(doc.entries), nameMap, rules);
        const from = String(doc.archetype || '');
        if (to === from) continue;
        changed++;
        byName[to || '（未分類）'] = (byName[to || '（未分類）'] || 0) + 1;
        if (samples.length < 20) samples.push({ deckName: String(doc.deckName || ''), from, to });
        ops.push({ updateOne: { filter: { _id: doc._id }, update: { $set: { archetype: to, archetypeAt: now } } } });
        if (ops.length >= 200) await flush();
      }
      await flush();
      // 讀取時現算的地方：清掉結果快取 ⇒ 大廳、房間列表、原型統計、明細、套牌戰績下次讀取就是新規則
      _archDetailCache.clear(); _archStatsCache.clear(); _roomArchCache.clear(); _deckStatsCache.clear();
      res.json({ ok: true, rulesCount: rules.length, scanned, changed, byName, samples, at: now });
    } catch (e) { res.status(500).json({ error: e.message }); }
    finally { _reclassifyBusy = false; }
  });
  // <<< v157-reclassify
  // >>> v158-arch-matchups
  // ⭐v1.58（站長 2026-10-10）：「抓前20名使用率的牌組，如多龍巴魯托牌組對上 N的索羅亞克、呆呆王、超級龍頭地鼠等
  //   同樣是前20名使用率的牌組，彼此間的勝率」「我輸入牌組原型名稱，就能產生該牌組對前20名使用率的牌組的勝率分析」。
  //   ⇒ 唯讀統計端點：每一場對戰把**雙方**都分類，記「列方原型 對 欄方原型」的勝／負／和。
  //   口徑刻意與 /api/admin/deck-archetype-stats 完全相同（同一套淨化條件、同一份規則查詢、同一支 classifyDeck、
  //   同一支 casualSideResult／tournSideResult、同樣「每場每一側＝1 筆使用」）⇒ usage 逐原型等於環境報告圖，
  //   前 N 名的排名也就跟環境報告圖一致（守衛拿同一份假 DB 實跑兩支端點逐原型比對）。
  //   ⚠ 前 N 名、「其他」欄、指定牌組那一列都在前端（admin 的純函式 mxBuild）用這份原始計數算，伺服器不做選擇 ⇒
  //     換 N、換牌組都不必重掃資料庫；這裡只回計數，牌表一張都不出去。
  //   ⚠ 一場只有一側有牌表 ⇒ 那一側照樣記使用（與環境報告圖一致），但不記對戰（不知道對手是誰）。
  //   鍵：命中規則＝規則 _id 字串；沒命中＝'_u'（未分類）。
  const _archMatchupCache = new Map();
  const ARCH_MU_UNCLASSIFIED = '_u';
  // >>> v159-first-seat
  // ⭐v1.59 錦標賽的先攻座位：歸檔沒有記 ⇒ 讀 tournamentMatches 那一局最後盤面的 finalState.firstPlayerIdx（房間座位 0＝p1uid）。
  //   ⚠ 那份文件很大（整份最後盤面＋對戰紀錄），投影也擋不住磁碟讀取 ⇒ **每個賽事只讀一次**，結果存進小表 archTurnOrder
  //     （_id＝eventId，map＝{ 'round|idx': 0|1 }；讀不到＝不寫進 map），之後只讀小表。一次最多讀 budget 個賽事，逐筆讓路。
  //   只有正常結束、留有 finalState 的局才知道誰先攻；未進場、閒置判負、管理員判定等當作不知道（不進先後攻統計）。
  const archTurnCol = () => db.collection('archTurnOrder');
  async function archTurnBuild(eventId) {
    const map = {};
    let n = 0;
    const cur = db.collection('tournamentMatches').find({ eventId, status: 'done' },
      { projection: { round: 1, idx: 1, 'finalState.firstPlayerIdx': 1 } });
    for await (const tm of cur) {
      n++; const _y = adminScanYield(n); if (_y) await _y;
      const f = tm && tm.finalState ? tm.finalState.firstPlayerIdx : undefined;
      if (f === 0 || f === 1) map[tm.round + '|' + tm.idx] = f;
    }
    await archTurnCol().updateOne({ _id: eventId }, { $set: { map, at: Date.now() } }, { upsert: true });
    return map;
  }
  /** 回 { maps: Map(eventId → map), missing: 還沒建的賽事數（補完 budget 之後） } */
  async function archTurnLoad(eventIds, budget) {
    const maps = new Map();
    for (let i = 0; i < eventIds.length; i += 500) {
      const docs = await archTurnCol().find({ _id: { $in: eventIds.slice(i, i + 500) } }).toArray();
      for (const d of docs) maps.set(d._id, d.map || {});
    }
    let left = Math.max(0, budget | 0);
    for (const id of eventIds) {
      if (maps.has(id) || left <= 0) continue;
      maps.set(id, await archTurnBuild(id)); left--;
    }
    return { maps, missing: eventIds.filter((id) => !maps.has(id)).length };
  }
  let _archTurnBusy = false;
  app.post('/api/admin/arch-turn-backfill', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    if (_archTurnBusy) return res.status(409).json({ error: '上一批還在補，請稍候' });
    _archTurnBusy = true;
    try {
      const max = Math.max(1, Math.min(20, parseInt(req.body && req.body.max) || 10));
      const ids = (await db.collection('tournamentArchives').find({}, { projection: { eventId: 1 } }).sort({ finishedAt: -1 }).toArray())
        .map((a) => a.eventId).filter((x) => x != null);
      const t = await archTurnLoad(ids, max);
      _archMatchupCache.clear();
      res.json({ ok: true, total: ids.length, remaining: t.missing });
    } catch (e) { res.status(500).json({ error: e.message }); }
    finally { _archTurnBusy = false; }
  });
  // <<< v159-first-seat
  app.get('/api/admin/deck-archetype-matchups', requireFirebaseAdmin, async (req, res) => {
    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
    const source = ['casual', 'tourn', 'all'].includes(String(req.query.source)) ? String(req.query.source) : 'all';
    const since = req.query.since ? (parseInt(req.query.since) || 0) : 0;
    const excludeAI = req.query.excludeAI !== 'false';
    const ck = source + '|' + since + '|' + excludeAI;
    const now = Date.now();
    const hit = _archMatchupCache.get(ck);
    if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });
    try {
      const nameMap = await getCardNameMap();
      if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });
      // 與 deck-archetype-stats 同一份查詢（啟用中、依 priority）——不走 30 秒規則快取，規則一改立刻反映
      const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();
      const mkBucket = () => ({ usage: {}, pairs: {}, turnOrder: {} });   // v159：turnOrder[原型] = { first:[勝,負,和], second:[勝,負,和] }
      const out = { casual: mkBucket(), tourn: mkBucket() };
      const scanned = { casualMatches: 0, casualDecks: 0, casualPairs: 0, tournEvents: 0, tournDecks: 0, tournPairs: 0,
                        casualTurnKnown: 0, tournTurnKnown: 0 };   // v159：知道誰先攻的對戰場數
      const keyOf = (deckRef) => {
        const c = classifyDeck(deckToSets(deckRef, nameMap), rules);
        return c.rule ? String(c.rule._id) : ARCH_MU_UNCLASSIFIED;
      };
      const RIDX = { win: 0, loss: 1, draw: 2 };
      const addUsage = (b, k, result) => {
        const u = b.usage[k] || (b.usage[k] = [0, 0, 0]);
        u[RIDX[result]]++;
      };
      const addPair = (b, row, col, result) => {
        const r = b.pairs[row] || (b.pairs[row] = {});
        const c = r[col] || (r[col] = [0, 0, 0]);
        c[RIDX[result]]++;
      };
      // >>> v159-first-seat
      // ⭐v1.59 先攻／後攻：firstSeat＝0（p1 先攻）／1（p2 先攻）／null（不知道 ⇒ 不記）。每一側各記在自己原型的 first 或 second。
      const addTurn = (b, k, slot, result) => {
        const t = b.turnOrder[k] || (b.turnOrder[k] = { first: [0, 0, 0], second: [0, 0, 0] });
        t[slot][RIDX[result]]++;
      };
      /** 先攻／後攻：keys＝tallyMatch 已分類好的雙方原型（不再分類，純加法）。至少一側有牌表才算「知道誰先攻」。 */
      const tallyTurn = (bucket, sides, statKey, firstSeat, keys) => {
        if (firstSeat !== 0 && firstSeat !== 1) return;
        if (keys[0] === null && keys[1] === null) return;
        scanned[statKey + 'TurnKnown']++;
        sides.forEach((sd, i) => { if (keys[i] !== null) addTurn(out[bucket], keys[i], i === firstSeat ? 'first' : 'second', sd.result); });
      };
      // <<< v159-first-seat
      /** 一場對戰：sides = [{ deck, result }, { deck, result }]（deck 可能缺）；firstSeat：0／1／null（v1.59） */
      const tallyMatch = (bucket, sides, statKey, firstSeat) => {
        const b = out[bucket];
        const keys = sides.map((sd) => (sd.deck ? keyOf(sd.deck) : null));
        tallyTurn(bucket, sides, statKey, firstSeat, keys);
        sides.forEach((sd, i) => { if (keys[i] !== null) { scanned[statKey + 'Decks']++; addUsage(b, keys[i], sd.result); } });
        if (keys[0] !== null && keys[1] !== null) {
          scanned[statKey + 'Pairs']++;
          addPair(b, keys[0], keys[1], sides[0].result);
          addPair(b, keys[1], keys[0], sides[1].result);
        }
        return keys;
      };
      const hasDeck = (d) => !!d && (Array.isArray(d) ? d.length > 0 : Object.keys(d).length > 0);

      // ── 休閒：與 deck-archetype-stats 同一支 buildCasualCleanFilter、同樣只取牌表與勝方 ──
      if (source === 'casual' || source === 'all') {
        const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow
        const cur = db.collection('matchRecords')
          .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, firstSeat: 1 } })
          .sort({ endedAt: -1 });
        for await (const m of cur) {
          scanned.casualMatches++;
          const _y = adminScanYield(scanned.casualMatches); if (_y) await _y;
          const sides = ['p1', 'p2'].map((side) => {
            const cc = m[side] && m[side].cardCounts;
            return { deck: hasDeck(cc) ? cc : null, result: casualSideResult(m.winner, side === 'p1') };
          });
          tallyMatch('casual', sides, 'casual', (m.firstSeat === 0 || m.firstSeat === 1) ? m.firstSeat : null);
        }
      }

      // ── 錦標賽：與 deck-archetype-stats 同樣只算非 bye、有勝方的對局；牌組＝報名鎖定的那副 ──
      if (source === 'tourn' || source === 'all') {
        const q = {};
        if (since) q.finishedAt = { $gte: since };
        const cur = db.collection('tournamentArchives')
          .find(q, { projection: { eventId: 1, bestOf: 1, 'players.uid': 1, 'players.deckEntries': 1, 'matches.bye': 1, 'matches.noShow': 1,
                                   'matches.round': 1, 'matches.idx': 1,
                                   'matches.winnerUid': 1, 'matches.p1uid': 1, 'matches.p2uid': 1 } })
          .sort({ finishedAt: -1 });
        // v159-first-seat：歸檔沒有記誰先攻 ⇒ 先把要算的對局收齊，再到 tournamentMatches 讀那一局最後盤面的 firstPlayerIdx
        //   （房間座位 0＝p1uid；只有正常結束、留有 finalState 的局才知道，其餘當作不知道）。
        const pend = [];
        let nm = 0;
        for await (const a of cur) {
          scanned.tournEvents++;
          const deckByUid = new Map();
          for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);
          for (const m of (a.matches || [])) {
            if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）
            nm++;
            const _y = adminScanYield(nm); if (_y) await _y;
            const sides = [m.p1uid, m.p2uid].map((uid) => {
              const d = uid ? deckByUid.get(String(uid)) : null;
              return { deck: hasDeck(d) ? d : null, result: tournSideResult(m.winnerUid, uid) };
            });
            // ⚠ 分類與計數照 v1.58 在這個逐場讓路的迴圈裡做（Fable 審查：搬到後面一次做完會變成 0.5～1 秒同步卡頓）；
            //   先攻座位要等下面讀完快取表才知道 ⇒ 這裡先記下分類結果，後面只做加法。
            const keys = tallyMatch('tourn', sides, 'tourn', null);
            pend.push({ eventId: a.eventId, round: m.round, idx: m.idx, sides, keys, multi: (a.bestOf || 1) > 1 });
          }
        }
        // 先後攻資料：讀 archTurnOrder 快取表；還沒建的賽事每次最多順手補 3 場（新賽事一天約 2 場 ⇒ 平常就補得上），
        //   歷史賽事由「補齊錦標賽先後攻資料」按鈕分批補（/api/admin/arch-turn-backfill）。
        // ⚠ 補齊端點或另一個分頁正在讀大表 ⇒ 這次不順手補（不重複讀同一份大文件；Fable 審查）
        const _bud = _archTurnBusy ? 0 : 3;
        if (_bud) _archTurnBusy = true;
        let tt;
        try { tt = await archTurnLoad([...new Set(pend.map((p) => p.eventId).filter((x) => x != null))], _bud); }
        finally { if (_bud) _archTurnBusy = false; }
        scanned.tournTurnEventsMissing = tt.missing;
        let np = 0;
        for (const p of pend) {
          np++; const _y2 = adminScanYield(np); if (_y2) await _y2;
          const em = tt.maps.get(p.eventId);
          // ⚠ 多局制（bestOf > 1）的最後盤面只代表最後一局的先後攻，不能代表整場 ⇒ 當作不知道
          const f = (em && !p.multi) ? em[p.round + '|' + p.idx] : undefined;
          tallyTurn('tourn', p.sides, 'tourn', (f === 0 || f === 1) ? f : null, p.keys);
        }
      }

      // 規則名稱（只列有出現的，依 priority 原順序）
      const seen = new Set();
      for (const bk of ['casual', 'tourn']) for (const k of Object.keys(out[bk].usage)) seen.add(k);
      const names = {};
      for (const r of rules) { const id = String(r._id); if (seen.has(id)) names[id] = r.name || ''; }
      const data = { source, since, excludeAI, ruleCount: rules.length, scanned, names,
                     unclassifiedKey: ARCH_MU_UNCLASSIFIED,
                     casual: (source === 'tourn') ? null : out.casual,
                     tourn: (source === 'casual') ? null : out.tourn, at: now };
      _archMatchupCache.set(ck, { at: now, data });
      if (_archMatchupCache.size > 30) { const k0 = _archMatchupCache.keys().next().value; _archMatchupCache.delete(k0); }
      res.json(data);
    } catch (e) {
      console.warn('[deck-archetype-matchups] error:', e.message);
      res.status(500).json({ error: e.message });
    }
  });
  // <<< v158-arch-matchups

  app.get('/api/admin/stats/heatmap', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const baseMatch = {};
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      try {
        const pipeline = [];
        if (Object.keys(baseMatch).length > 0) pipeline.push({ $match: baseMatch });
        pipeline.push(
          { $match: { endedAt: { $gt: 0 } } },
          { $project: {
            // $endedAt 是 Date.now() millisecond，$toDate 轉成 Date
            dayOfWeek: { $dayOfWeek: { date: { $toDate: '$endedAt' }, timezone: 'Asia/Taipei' } },  // 1-7 (1=Sunday)
            hour: { $hour: { date: { $toDate: '$endedAt' }, timezone: 'Asia/Taipei' } },           // 0-23
          }},
          { $group: {
            _id: { day: '$dayOfWeek', hour: '$hour' },
            count: { $sum: 1 },
          }},
          { $project: { _id: 0, day: '$_id.day', hour: '$_id.hour', count: 1 } },
        );
        const cells = await db.collection('matchRecords').aggregate(pipeline).toArray();
        res.json({ cells, timezone: 'Asia/Taipei', generatedAt: Date.now() });
      } catch (e) {
        console.warn('[stats heatmap] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    // 2.5 對戰量趨勢 — 按天/週/月 分桶
    //   ?mode=online|local
    //   ?granularity=day|week|month (default day)
    //   ?days=30 (default — 看近 N 天；max 365)
    app.get('/api/admin/stats/trends', requireFirebaseAdmin, async (req, res) => {
      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });
      const baseMatch = {};
      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };
      else if (req.query.mode === 'local') baseMatch.roomCode = null;
      const days = Math.min(365, Math.max(1, parseInt(req.query.days) || 30));
      const granularity = ['day', 'week', 'month'].includes(req.query.granularity) ? req.query.granularity : 'day';
      const fmt = granularity === 'day' ? '%Y-%m-%d' : (granularity === 'week' ? '%G-W%V' : '%Y-%m');
      try {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        const pipeline = [
          { $match: { ...baseMatch, endedAt: { $gte: cutoff } } },
          { $project: {
            bucket: { $dateToString: { date: { $toDate: '$endedAt' }, format: fmt, timezone: 'Asia/Taipei' } },
            isOnline: { $cond: [{ $or: [{ $eq: ['$roomCode', null] }, { $eq: ['$roomCode', ''] }] }, false, true] },
            vsAI: { $ifNull: ['$vsAI', false] },
          }},
          { $group: {
            _id: '$bucket',
            total: { $sum: 1 },
            online: { $sum: { $cond: ['$isOnline', 1, 0] } },
            local: { $sum: { $cond: ['$isOnline', 0, 1] } },
            vsAI: { $sum: { $cond: ['$vsAI', 1, 0] } },
          }},
          { $sort: { _id: 1 } },
          { $project: { _id: 0, bucket: '$_id', total: 1, online: 1, local: 1, vsAI: 1 } },
        ];
        const buckets = await db.collection('matchRecords').aggregate(pipeline).toArray();
        res.json({ buckets, granularity, days, mode: req.query.mode || 'all', generatedAt: Date.now() });
      } catch (e) {
        console.warn('[stats trends] error:', e.message);
        res.status(500).json({ error: e.message });
      }
    });

    console.log('[stats] v0.2 endpoints registered (Phase 2a + 2b): /api/admin/stats/{overview,cards,players,players/:email,cards/winrate,heatmap,trends} + /api/admin/cards/tags');
  })();

  console.log('[admin] v0.13 endpoints registered (firebase ' + (fbInitialized ? 'ON' : 'OFF') + ', matchRecords cardCounts + DELETE + roomCode mode filter, Phase 2a + 2b stats + cardTags)');
}).catch(err => {
  console.error('[admin] firebase-admin import failed:', err);
});

// === TW DECK CODE IMPORT === v0.1
// 公開 endpoint（無需 admin auth）— 玩家貼台灣官網 deck code 自動解析牌組。
// 對應 client: src/routes/decks/+page.svelte 的「🎫 官網代碼匯入」按鈕。
//
// 官網 URL pattern: https://asia.pokemon-card.com/tw/deck-build/recipe/{code}/
//   - 直接 SSR 出完整牌組 HTML，無需走 JS API
//   - HTML 內每張卡有 <a href="/tw/card-search/detail/<numericId>/">卡名</a>
//     + 緊接 setCode collectorNumber + count 數字
//
// Cache: 5 分鐘 TTL（同 code 不重複爬官網）
// Rate-limit: 5 reqs/min per IP（防爬蟲行為，避免被官網封 IP）
// User-Agent: 偽裝正常瀏覽器
(function registerTwDeckImport() {
  const DECK_CACHE_TTL = 5 * 60 * 1000;
  const RATE_WINDOW = 60 * 1000;
  const RATE_MAX = 5;
  const deckCache = new Map();           // code -> { entries, fetchedAt }
  const rateBuckets = new Map();          // ip -> [timestamps]

  function rateLimitCheck(ip) {
    const now = Date.now();
    const arr = (rateBuckets.get(ip) || []).filter(t => now - t < RATE_WINDOW);
    if (arr.length >= RATE_MAX) {
      rateBuckets.set(ip, arr);
      return false;
    }
    arr.push(now);
    rateBuckets.set(ip, arr);
    return true;
  }

  // Parse 官網 deck-recipe HTML 抽出每張卡的 cardId/setCode/number/count
  function parseDeckHtml(html) {
    const entries = [];
    // 找所有 <a href="/tw/card-search/detail/<id>/"> 鏈接
    const linkRegex = /href="(?:https?:\/\/asia\.pokemon-card\.com)?\/tw\/card-search\/detail\/(\d+)\/?"[^>]*>([^<]+)<\/a>/g;
    const positions = [];
    let m;
    while ((m = linkRegex.exec(html)) !== null) {
      positions.push({ id: m[1], name: m[2].trim(), endIdx: linkRegex.lastIndex });
    }
    for (let i = 0; i < positions.length; i++) {
      const cur = positions[i];
      const nextStart = i + 1 < positions.length ? html.indexOf('href=', cur.endIdx) : html.length;
      const segment = html.substring(cur.endIdx, nextStart > 0 ? nextStart : html.length);
      // setCode + collectorNumber pattern: 字母數字組合，後面接 數字/[數字或字母]
      //   e.g. "M4 002/083" / "SVTM 001/022" / "SVM WAT"
      const setMatch = segment.match(/>\s*([A-Za-z0-9\-]+)\s+(\d+\/[\w\d]+|[A-Z]+)\s*</);
      // count: 1~60 範圍內的整數（卡片張數，能量卡最多 59）
      const countMatch = segment.match(/>\s*(\d{1,2})\s*</);
      if (!countMatch) continue;
      const count = parseInt(countMatch[1], 10);
      if (!count || count > 60) continue;
      entries.push({
        cardId: cur.id,
        name: cur.name,
        setCode: setMatch ? setMatch[1] : null,
        collectorNumber: setMatch ? setMatch[2] : null,
        count,
      });
    }
    return entries;
  }

  app.get('/api/decode-tw-deck/:code', async (req, res) => {
    const code = req.params.code;
    // 代碼格式驗證：XXXXXX-XXXXXX-XXXXXX
    if (!/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(code)) {
      return res.status(400).json({ error: '代碼格式錯誤（應為 XXXXXX-XXXXXX-XXXXXX）' });
    }
    // Rate-limit
    const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();
    if (!rateLimitCheck(ip)) {
      return res.status(429).json({ error: '請求過於頻繁，請稍候再試（每分鐘最多 5 次）' });
    }
    // Cache hit
    const cached = deckCache.get(code);
    if (cached && Date.now() - cached.fetchedAt < DECK_CACHE_TTL) {
      return res.json({ code, entries: cached.entries, cached: true });
    }
    // Fetch 官網
    // v6.224：外部 fetch 加逾時保護 —— Node 的 fetch 預設沒有時間上限，官網掛住時
    //   玩家會無限期乾等（nginx 計時 log 2026-08-23 實測有一筆 11.974 秒才回 200，
    //   全部耗在等官網）。逾時取 20 秒而非 10 秒：既然官網慢到 12 秒仍能成功回應，
    //   10 秒會把「慢但能成功」的匯入切成失敗；20 秒也仍低於 nginx proxy 預設 60 秒，
    //   由本端先逾時、回覆對玩家有意義的訊息。用 AbortController + setTimeout
    //   （相容所有支援全域 fetch 的 Node 版本），無論成敗都 clearTimeout 不留 handle。
    const FETCH_TIMEOUT_MS = 20 * 1000;
    const fetchAbort = new AbortController();
    const fetchTimer = setTimeout(() => fetchAbort.abort(), FETCH_TIMEOUT_MS);
    try {
      const url = 'https://asia.pokemon-card.com/tw/deck-build/recipe/' + code + '/';
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
        signal: fetchAbort.signal,
      });
      if (!r.ok) {
        return res.status(r.status === 404 ? 404 : 502).json({ error: '官網回應異常 (HTTP ' + r.status + ')' });
      }
      const html = await r.text();
      const entries = parseDeckHtml(html);
      if (entries.length === 0) {
        return res.status(422).json({ error: 'HTML 解析失敗（可能代碼無效或官網結構變動）' });
      }
      deckCache.set(code, { entries, fetchedAt: Date.now() });
      const totalCards = entries.reduce((s, e) => s + e.count, 0);
      console.log('[deck-import] ' + code + ' → ' + entries.length + ' 種卡 (' + totalCards + ' 張) from ' + ip);
      res.json({ code, entries, cached: false });
    } catch (err) {
      // v6.224：逾時（AbortError／TimeoutError）給玩家看得懂的訊息 ——
      //   AbortError 的原文（This operation was aborted）對玩家沒有意義。
      if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
        console.warn('[deck-import] fetch timeout ' + FETCH_TIMEOUT_MS + 'ms: ' + code);
        return res.status(504).json({ error: '官網回應太慢，請稍後再試' });
      }
      console.warn('[deck-import] fetch error:', err.message);
      res.status(500).json({ error: '無法連線到官網: ' + err.message });
    } finally {
      clearTimeout(fetchTimer);
    }
  });

  console.log('[deck-import] v0.1 endpoint /api/decode-tw-deck/:code registered');
})();

// === TW OFFICIAL DECK CODE EXPORT === v0.1 (v4.973 主站 - 牌組編輯器「📤 匯出為官網代碼」)
//
// 流程（透過抓 deckCreate.js / HTML 反推）：
//   1. GET https://asia.pokemon-card.com/tw/deck-build/
//      → 拿 Set-Cookie 的 PHPSESSID + HTML 內 <input name="token" value="..."> CSRF token
//   2. POST /tw/deck-build/beforecheck/ (form-urlencoded, deckData[N][cardId/cardName/count])
//      → response {"success":{"code":200,"errors":[]}}；errors 非空代表牌組違規（不到 60 / 違反賽季 etc）
//   3. POST /tw/deck-build/register/ (form-urlencoded, token=...&deckData=<JSON.stringify(array)>)
//      → 302 redirect to /tw/deck-build/code/?deckCode=XXXXXX-XXXXXX-XXXXXX
//
// 注意：register/ 會在官網 DB 永久寫入這筆牌組，所以 rate-limit 比 import 嚴：
//   - 3 reqs/min per IP（防爛用）
//   - 12 reqs/hour per IP（每天上限 ~288 次以避免我們 IP 被官網風控）
//
// 沒 cache — 同樣 deck 每次 export 拿到的 deckCode 不同（官網每次都 register 新 entry）。
// 玩家在 client 端拿到 code 後應該自己留存，不要無限 re-export。
//
// User-Agent 偽裝 Chrome（同 import endpoint）。
(function registerTwDeckExport() {
  const RATE_MIN_WINDOW = 60 * 1000;
  const RATE_MIN_MAX = 3;
  const RATE_HR_WINDOW = 60 * 60 * 1000;
  const RATE_HR_MAX = 12;
  const exportRateBuckets = new Map(); // ip -> [timestamps]
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  function rateLimitExport(ip) {
    const now = Date.now();
    // 雙窗：min + hr
    const arr = (exportRateBuckets.get(ip) || []).filter(t => now - t < RATE_HR_WINDOW);
    const minCount = arr.filter(t => now - t < RATE_MIN_WINDOW).length;
    if (minCount >= RATE_MIN_MAX) {
      exportRateBuckets.set(ip, arr);
      return { ok: false, reason: '請求過於頻繁（每分鐘最多 3 次）' };
    }
    if (arr.length >= RATE_HR_MAX) {
      exportRateBuckets.set(ip, arr);
      return { ok: false, reason: '每小時匯出上限已達（最多 12 次）' };
    }
    arr.push(now);
    exportRateBuckets.set(ip, arr);
    return { ok: true };
  }

  // 驗證 entries：cardId 純數字 / cardName 非空 / count 1~60 / 總數 ≤ 60
  function validateEntries(entries) {
    if (!Array.isArray(entries) || entries.length === 0) return '牌組空白';
    if (entries.length > 60) return '卡牌種類超過 60';
    let total = 0;
    for (const e of entries) {
      if (!e || typeof e !== 'object') return 'entry 格式錯誤';
      if (!/^\d+$/.test(String(e.cardId))) return `cardId 須為純數字（收到 "${e.cardId}"）`;
      if (typeof e.cardName !== 'string' || !e.cardName.trim()) return 'cardName 不可空白';
      if (e.cardName.length > 50) return `cardName 過長（${e.cardName}）`;
      const c = Number(e.count);
      if (!Number.isInteger(c) || c < 1 || c > 60) return `count 須為 1~60 整數（收到 ${e.count}）`;
      total += c;
    }
    if (total > 60) return `總卡數超過 60（目前 ${total}）`;
    return null;
  }

  // Express 預設不 parse 自訂 JSON body，server.js 應該已掛 express.json()；保險起見手動讀 stream。
  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      if (req.body && typeof req.body === 'object') return resolve(req.body);
      let data = '';
      req.on('data', chunk => { data += chunk; if (data.length > 100 * 1024) { reject(new Error('payload too large')); req.destroy(); } });
      req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
      req.on('error', reject);
    });
  }

  // 從 Set-Cookie header 抽 Cookie 字串（PHPSESSID=...; otherCookie=...）
  function cookiesFromResponse(r) {
    // Node 18+ has getSetCookie(); fallback to raw header parse
    const arr = (typeof r.headers.getSetCookie === 'function')
      ? r.headers.getSetCookie()
      : (r.headers.get('set-cookie') ? [r.headers.get('set-cookie')] : []);
    return arr.filter(Boolean).map(c => c.split(';')[0]).join('; ');
  }

  app.post('/api/encode-tw-deck', async (req, res) => {
    const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();
    const rateRes = rateLimitExport(ip);
    if (!rateRes.ok) {
      return res.status(429).json({ error: rateRes.reason });
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return res.status(400).json({ error: 'JSON body 解析失敗：' + e.message });
    }
    const entries = body && body.entries;
    const errMsg = validateEntries(entries);
    if (errMsg) {
      return res.status(400).json({ error: errMsg });
    }
    // v6.230：三段外部 fetch 加逾時保護（比照 v6.224 的 /api/decode-tw-deck）——
    //   Node 的 fetch 預設沒有時間上限，官網任一段掛住時玩家會無限期乾等，
    //   而且三段接續、風險比單一 fetch 更高。單段逾時取 20 秒：本端點實測成功案例
    //   三段合計僅 1.2~1.4 秒（nginx 計時 log 2026-08-25，樣本少且只記 >1 秒者），
    //   但同一官網主機在匯入端實測過 11.974 秒仍成功回 200（v6.224），故保守沿用
    //   20 秒，避免把「慢但能成功」的匯出切成失敗。三段「各自」計時（各有自己的
    //   20 秒，不共用同一顆 timer），另設 50 秒總預算。
    //   ⚠ 總預算依據（v6.231 更正）：nginx 的 /api/ 是 proxy_read_timeout 24h
    //   （2026-08-22 VM 實查），不會在 60 秒切斷；真正的上游天花板是 Cloudflare
    //   邊緣代理（約 100 秒回 524）。要守住的排序是
    //     後端總預算 50s ＜ 前端逾時 55s ＜ Cloudflare ~100s
    //   ——沒有總預算時最壞情況三段相加 60 秒 ＞ 前端 55 秒，玩家會先被前端切斷、
    //   看不到本端的分段訊息。代價：前兩段合計超過 30 秒時，第三段會被剩餘預算
    //   壓縮（理論下限約 10 秒）；實測成功案例三段合計僅 1.2~1.4 秒，屬刻意取捨。
    const STEP_TIMEOUT_MS = 20 * 1000;
    const TOTAL_BUDGET_MS = 50 * 1000;
    const exportDeadline = Date.now() + TOTAL_BUDGET_MS;
    const stepTimers = [];
    let timeoutStage = '';
    let timeoutMsg = '官網回應太慢，請稍後再試';
    // 每段 fetch 前呼叫：回傳該段專用的 abort signal；逾時值＝min(單段, 剩餘總預算)。
    // 逾時訊息在 timer 真正觸發時才寫入 —— 只有實際逾時的那一段會決定回覆內容。
    // timer 不逐段提前清（已完成段的 abort 是 no-op、訊息會被真正逾時的那段覆寫），
    // 統一在外層 finally 清光，任何 return 路徑都不留 handle。
    const armStep = (stage, msg) => {
      const ac = new AbortController();
      const ms = Math.max(1, Math.min(STEP_TIMEOUT_MS, exportDeadline - Date.now()));
      stepTimers.push(setTimeout(() => { timeoutStage = stage; timeoutMsg = msg; ac.abort(); }, ms));
      return ac.signal;
    };
    try {
      // Step 1: GET /tw/deck-build/ → cookie + token
      const r1 = await fetch('https://asia.pokemon-card.com/tw/deck-build/', {
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-TW,zh;q=0.9,en;q=0.8',
        },
        signal: armStep('step1-token-page', '官網回應太慢（官網頁面載入逾時），請稍後再試；牌組尚未發行'),
      });
      if (!r1.ok) {
        return res.status(502).json({ error: '官網拿 token 失敗 (HTTP ' + r1.status + ')' });
      }
      const cookieHeader = cookiesFromResponse(r1);
      const html = await r1.text();
      const tokenMatch = html.match(/<input[^>]*name="token"[^>]*value="([^"]+)"/);
      if (!tokenMatch) {
        return res.status(502).json({ error: '官網 token 抽取失敗（HTML 結構變動？）' });
      }
      const token = tokenMatch[1];

      // Step 2: POST beforecheck/ — 驗證 entries 合法
      const checkBody = new URLSearchParams();
      entries.forEach((e, i) => {
        checkBody.set(`deckData[${i}][cardId]`, String(e.cardId));
        checkBody.set(`deckData[${i}][cardName]`, String(e.cardName));
        checkBody.set(`deckData[${i}][count]`, String(e.count));
      });
      const r2 = await fetch('https://asia.pokemon-card.com/tw/deck-build/beforecheck/', {
        method: 'POST',
        headers: {
          'User-Agent': UA,
          'Accept': 'application/json, text/javascript, */*; q=0.01',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          'Origin': 'https://asia.pokemon-card.com',
          'Referer': 'https://asia.pokemon-card.com/tw/deck-build/',
          'Cookie': cookieHeader,
        },
        body: checkBody.toString(),
        signal: armStep('step2-beforecheck', '官網回應太慢（牌組驗證逾時），請稍後再試；牌組尚未發行'),
      });
      if (!r2.ok) {
        return res.status(502).json({ error: 'beforecheck/ HTTP ' + r2.status });
      }
      const checkJson = await r2.json().catch(() => null);
      const checkErrors = checkJson && checkJson.success && Array.isArray(checkJson.success.errors) ? checkJson.success.errors : null;
      if (checkErrors === null) {
        return res.status(502).json({ error: 'beforecheck/ response 結構異常（' + JSON.stringify(checkJson).substring(0, 200) + '）' });
      }
      if (checkErrors.length > 0) {
        return res.status(422).json({ error: '官網拒絕此牌組：' + checkErrors.join('; '), officialErrors: checkErrors });
      }

      // Step 3: POST register/ — 真正寫入，拿 deckCode
      const deckJsonStr = JSON.stringify(entries.map(e => ({
        cardId: String(e.cardId),
        cardName: String(e.cardName),
        count: Number(e.count),
      })));
      const regBody = new URLSearchParams();
      regBody.set('token', token);
      regBody.set('deckData', deckJsonStr);
      const r3 = await fetch('https://asia.pokemon-card.com/tw/deck-build/register/', {
        method: 'POST',
        headers: {
          'User-Agent': UA,
          'Accept': 'text/html,application/xhtml+xml',
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'Origin': 'https://asia.pokemon-card.com',
          'Referer': 'https://asia.pokemon-card.com/tw/deck-build/',
          'Cookie': cookieHeader,
        },
        body: regBody.toString(),
        redirect: 'manual',
        signal: armStep('step3-register', '官網回應太慢（牌組發行逾時）——牌組可能已在官網發行成功但未能取得代碼；若重試，官網會多產生一份新的牌組紀錄'),
      });
      if (r3.status !== 302) {
        return res.status(502).json({ error: 'register/ 預期 302 但拿到 HTTP ' + r3.status });
      }
      const location = r3.headers.get('location') || '';
      const codeMatch = location.match(/deckCode=([A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6})/);
      if (!codeMatch) {
        return res.status(502).json({ error: 'register/ redirect 無 deckCode（location=' + location.substring(0, 200) + '）' });
      }
      const deckCode = codeMatch[1];
      const totalCards = entries.reduce((s, e) => s + Number(e.count), 0);
      console.log('[deck-export] ' + deckCode + ' ← ' + entries.length + ' 種卡 (' + totalCards + ' 張) from ' + ip);
      res.json({ deckCode, totalKinds: entries.length, totalCards });
    } catch (err) {
      // v6.230：逾時（AbortError／TimeoutError）給玩家看得懂的訊息（比照 v6.224 匯入端）——
      //   AbortError 原文（This operation was aborted）對玩家沒有意義；依逾時發生的
      //   段落給不同提示（第三段 register/ 已對官網送出發行請求、結果不明，特別提醒）。
      if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
        console.warn('[deck-export] fetch timeout at ' + (timeoutStage || 'unknown') + ' from ' + ip);
        return res.status(504).json({ error: timeoutMsg });
      }
      console.warn('[deck-export] fetch error:', err.message);
      res.status(500).json({ error: '無法連線到官網: ' + err.message });
    } finally {
      // 無論成敗（含所有提前 return 分支）都清掉三段的逾時 timer，不留 handle
      for (const t of stepTimers) clearTimeout(t);
    }
  });

  console.log('[deck-export] v0.1 endpoint POST /api/encode-tw-deck registered');
})();

// === ZOMBIE ROOM CLEANUP === v0.3 (Oracle 主機無 firebase 額度限制，頻率提高)
// 定期清理 MongoDB 殭屍房間，避免 lobby 一堆死房 + playing 房雙方斷線後永遠卡在那。
// v0.2：加 ended 房 90 天 retention（之前永久保留，但歷史資料無限累積會吃 disk）。
// v0.3：firebase 額度限制已不適用（搬到 Oracle 主機）— 頻率提高、lobby 閾值降低，避免殭屍堆積。
//
// 規則（v0.3 更新）：
//   - status='lobby' 且 updatedAt > 5 min 前 → 清掉（從 10 min 降到 5 min — 玩家關瀏覽器沒解房）
//   - status='playing' 且 updatedAt > 5 min 前 → 清掉（雙方都斷線，心跳全停；不改避免殺活房）
//   - status='ended' 且 updatedAt > 90 天 前 → 清掉
//   - 連帶清掉孤兒 messages（roomCode 對應的 room 已被清掉）
//
// 啟動延遲 15s 跑首次（從 30s 降），之後每 2 分鐘掃一次（從 5 min 降）。
(function startZombieRoomCleanup() {
  const ZOMBIE_INTERVAL_MS = 2 * 60 * 1000;             // v0.3: 每 2 分鐘掃（從 5 → 2）
  const LOBBY_STALE_MS = 5 * 60 * 1000;                 // v0.3: lobby 5 分鐘無動作（從 10 → 5）
  // ⭐ v1.03：5 分鐘 → 20 分鐘。原本 playing 房 5 分鐘沒寫入就整個刪掉，但「對手掛機、我在等」
  //   的場景雙方都零寫入（對戰中不送心跳），於是房間在閒置判負門檻（最長 5 分鐘）之後很快被
  //   蒸發 —— 玩家按宣告鈕只會拿到「對手其實已經行動了」，沒有人被判勝負。
  //   現在由 startCasualIdleForfeit 先把它判成 game-over + ended（玩家看得到結果），
  //   這裡只負責清「連判都判不出來」的真殭屍（actor=-1/null，例如雙方都掉線）。
  const PLAYING_STALE_MS = 20 * 60 * 1000;              // playing 20 分鐘無動作才刪（v1.03 從 5 分鐘拉長）
  const ENDED_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;  // ended 房保留 90 天（不改）

  async function sweepZombies() {
    if (typeof db === 'undefined' || !db) return;
    try {
      const now = Date.now();
      const lobbyCutoff = now - LOBBY_STALE_MS;
      const playingCutoff = now - PLAYING_STALE_MS;
      const endedCutoff = now - ENDED_RETENTION_MS;     // v0.2

      // 一次性查出殭屍 room IDs（lobby + playing + ended retention 合併 query）
      // 注意：updatedAt 在 mongo 內存的是 number（毫秒 epoch），由 oracle server.js 寫入時就是 Date.now()
      const zombies = await db.collection('rooms').find(
        {
          $or: [
            { status: 'lobby', updatedAt: { $lt: lobbyCutoff } },
            { status: 'playing', updatedAt: { $lt: playingCutoff } },
            { status: 'ended', updatedAt: { $lt: endedCutoff } },  // v0.2: 90 天 retention
          ],
        },
        { projection: { _id: 1, status: 1, updatedAt: 1 } }
      ).toArray();

      if (zombies.length === 0) return;

      const codes = zombies.map(r => r._id);
      // 並行刪除 rooms + 對應 messages
      const [roomResult, msgResult] = await Promise.all([
        db.collection('rooms').deleteMany({ _id: { $in: codes } }),
        db.collection('messages').deleteMany({ roomCode: { $in: codes } }),
      ]);

      const lobbyCount = zombies.filter(r => r.status === 'lobby').length;
      const playingCount = zombies.filter(r => r.status === 'playing').length;
      const endedCount = zombies.filter(r => r.status === 'ended').length;  // v0.2
      console.log(
        '[zombie-cleanup] 清掉 ' + roomResult.deletedCount + ' 個房 ' +
        '(lobby:' + lobbyCount + ', playing:' + playingCount + ', ended>90d:' + endedCount + ') + ' +
        msgResult.deletedCount + ' 則孤兒訊息'
      );
    } catch (err) {
      console.warn('[zombie-cleanup] sweep error:', err.message || err);
    }
  }

  // 啟動：延遲 15 秒讓 server.js / mongo 連線完整 init，之後每 2 分鐘掃一次（v0.3 提高頻率）
  setTimeout(() => {
    sweepZombies();
    setInterval(sweepZombies, ZOMBIE_INTERVAL_MS);
  }, 15 * 1000);
  console.log('[zombie-cleanup] v0.4 已啟動：lobby>5min / playing>20min / ended>90天 自動清，每 2 分鐘掃一次');
})();

// ════════════════════════════════════════════════════════════════════════════
// v0.31 錦標賽 — 伺服器權威（測試，限定 /game/tournament）
//   引擎跑在伺服器：收動作 → applyAction → 存 tournamentRooms collection → 回傳唯一盤面。
//   引擎 bundle + 卡池放 /opt/ptcg/api/tournament/（server-engine.cjs + tournament-pool.json）。
//   ★ 獨立 collection、獨立路由；載入失敗只停用錦標賽，正常對戰/admin 完全不受影響（金絲雀）。
// ════════════════════════════════════════════════════════════════════════════
(async () => {
  try {
    const TDIR = '/opt/ptcg/api/tournament';
    let TENG, poolObj;
    try {
      // CJS host
      TENG = require(TDIR + '/server-engine.cjs');
      poolObj = require(TDIR + '/tournament-pool.json');
    } catch (eReq) {
      // ESM host
      const _m = await import(TDIR + '/server-engine.cjs');
      TENG = (_m.default && _m.default.createGame) ? _m.default : _m;
      const _fs = await import('fs');
      poolObj = JSON.parse(_fs.readFileSync(TDIR + '/tournament-pool.json', 'utf8'));
    }
    // >>> v6340-card-policy
    // ⭐⭐⭐ v6.340 卡牌政策：伺服器端與玩家端讀**同一份** Firestore `config/cardPolicy`。
    //   ⚠ 目前吃到這份政策的伺服器端路徑：**牌組公布欄的一般投稿**（dpValidateDeck）、
    //     以及 server patch v1.53 起的**錦標賽報名**（/register、/register-and-checkin、/propose，走 tournDeckIssue，
    //     見 v153-tourn-deck-validate 區塊；站長 2026-10-02 核准）。
    //     ⚠ 只擋「新的報名」：報到與開戰（makeGame）仍只看 60 張，已報名的人不受影響；
    //       牌組公布欄的錦標賽投稿（`const bad = tournament ? null : dpValidateDeck(...)`）也維持跳過。
    //   ⚠ fail-closed：讀不到／格式壞掉 ⇒ 維持 bundle 內建的預設值（H/I/J ＋ M6a 鎖住），
    //     **絕不放寬**。舊 bundle 沒有 setCardPolicy ⇒ 直接跳過（跑 update-tournament.bat 即可）。
    //   ⚠ 跨 IIFE：adminDb 在 firebase-admin 的 then-callback 內（另一個 closure），這裡拿不到
    //     ⇒ 自己再取一次 firestore handle（initializeApp 已在那邊做過，這裡不重複初始化）。
    const CARD_POLICY_POLL_MS = 60 * 1000;
    async function _syncCardPolicy() {
      try {
        if (!TENG || typeof TENG.setCardPolicy !== 'function') return;   // 舊 bundle
        const _fa = (await import('firebase-admin')).default;
        if (!_fa.apps.length) {                                          // 沒有金鑰／還沒 initializeApp
          // ⚠ 開機時錦標賽 IIFE 很可能跑在 firebase-admin 的 initializeApp 之前
          //   ⇒ 第一次同步會靜默略過。出個聲，免得以為政策有生效。
          console.warn('[card-policy] firebase-admin 尚未就緒，這一輪同步略過（下一輪會再試）');
          return;
        }
        const snap = await _fa.firestore().collection('config').doc('cardPolicy').get();
        if (!snap.exists) { if (typeof TENG.resetCardPolicy === 'function') TENG.resetCardPolicy(); return; }
        const d = snap.data() || {};
        const def = TENG.DEFAULT_CARD_POLICY || { allowedMarks: ['H', 'I', 'J'], lockedSets: ['M6a'] };
        const ok = TENG.setCardPolicy({
          allowedMarks: Array.isArray(d.allowedMarks) ? d.allowedMarks : def.allowedMarks,
          lockedSets: Array.isArray(d.lockedSets) ? d.lockedSets : def.lockedSets,
        });
        if (!ok) console.warn('[card-policy] config/cardPolicy 內容不合格，維持現值');
      } catch (e) {
        console.warn('[card-policy] 同步失敗（維持現值）:', (e && e.message) || e);
      }
    }
    // ⚠⚠ 不可以無條件 await：這一段在錦標賽 IIFE 的最前面，後面才註冊 /api/tournament 的路由。
    //   Firestore 若不通，firebase-admin 會退避重試（總時間可到分鐘級）⇒ 整組錦標賽路由
    //   在那段時間都是 404（Fable 5.1 對抗性審查抓到）。給它 5 秒，逾時就先走、讓計時器接手。
    await Promise.race([
      _syncCardPolicy(),
      new Promise((r) => { const _t0 = setTimeout(r, 5000); if (_t0 && _t0.unref) _t0.unref(); }),
    ]);
    try { const _t = setInterval(_syncCardPolicy, CARD_POLICY_POLL_MS); if (_t && _t.unref) _t.unref(); } catch (e) { /* noop */ }
    console.log('[card-policy] v6.340 已啟動：每 ' + (CARD_POLICY_POLL_MS / 1000) + ' 秒同步一次 config/cardPolicy');
    // <<< v6340-card-policy
    const TPOOL = new Map(Object.entries(poolObj));
    const TROOMS = db.collection('tournamentRooms');
    // ⭐⭐⭐ v6.213【③ per-request 伺服器處理時間】—— **只加量測，不動任何業務邏輯**。
    //   問題：client 量到的 `perf.api.net`（送出 → 第一個位元組）把「Cloudflare／隧道／線路慢」
    //   與「Node 自己處理慢」**綁死**。伺服器端指標一直全綠，但那是 pm2/系統層的平均值，
    //   對不上「某一發請求」；而 client 只看得到往返總和 ⇒ 兩邊永遠兜不起來（v6.134 的老問題）。
    //   ⇒ 在回應標頭帶上這一發**在 Express 裡待了多久**（進中介層 → 準備送出 header）。
    //     client 收下寫進診斷 payload 的 `perf.srv`，`net - srv` 就是純線路時間。
    //   ⚠ 負擔：每個請求兩次 process.hrtime.bigint()、一次 setHeader、一個閉包。
    //     以 50 人同時對戰、每人 ~1 發/1.2 秒估算約 42 req/s ⇒ 量級是**每秒數十微秒**。
    //     沒有 I/O、沒有 await、沒有計時器、不碰 DB。
    //   ⚠ 這支**只掛在 /api/tournament**（app.use 的路徑前綴），休閒對戰路由完全不經過。
    //   ⚠ 註冊位置必須在本 IIFE 的所有 /api/tournament 路由**之前**（Express 依註冊順序走 layer；
    //     v1.11 gzip 那次事故就是掛在 stack 尾端永遠輪不到）。這裡是本區塊第一行 app.use。
    //   ⚠ 長輪詢 `/state?wait=1` 會 by design 掛起最多 25 秒 ⇒ 那一發的 X-Srv-Ms 也會是 ~25000。
    //     client 端的 `_tRecordApiSegments` 本來就把 wait=1 整發排除（v6.159），`srv` 與 `net`
    //     的母體因此**完全一致**、可以直接相減。
    //   ⚠ 同源（頁面與 API 都在 www.ptcg-tw-sim.com）⇒ 不需要 Access-Control-Expose-Headers。
    const SRV_MS_HEADER = 'X-Srv-Ms';
    app.use('/api/tournament', function _srvTimingMw(req, res, next) {
      try {
        const _t0 = process.hrtime.bigint();
        const _origWriteHead = res.writeHead;
        // ⚠ 一定要包 writeHead 而不是掛 res.on('finish')：finish 是**送出之後**才觸發，
        //   那時候 header 早就寫死了，setHeader 會拋 ERR_HTTP_HEADERS_SENT。
        res.writeHead = function () {
          try {
            if (!res.headersSent) {
              res.setHeader(SRV_MS_HEADER, (Number(process.hrtime.bigint() - _t0) / 1e6).toFixed(1));
            }
          } catch (e) { /* 量測絕不影響回應 */ }
          return _origWriteHead.apply(this, arguments);
        };
      } catch (e) { /* 量測絕不影響回應 */ }
      next();
    });
    console.log('[tournament] per-request timing header enabled (v6.213) header=' + SRV_MS_HEADER);
    // v0.71 降載：對戰 log 佔完整盤面約 73%(一場打久了累積數百行)。/state /action /spectate 回應只送最近
    //   TOURN_LOG_CAP 行 log(儲存於 TROOMS 的盤面 + onMatchGameOver 的 finalLog 快照仍保留完整)。前端動畫游標
    //   已改用 timestamp 偵測新事件(非 log 長度),故截尾對前端透明、動畫/音效不受影響。
    const TOURN_LOG_CAP = 60;
    function _capLog(gs) {
      if (!gs || !Array.isArray(gs.log) || gs.log.length <= TOURN_LOG_CAP) return gs;
      return { ...gs, log: gs.log.slice(-TOURN_LOG_CAP) };
    }
    // ── v6.153 玩家端遮蔽的總開關（**預設關閉**）──────────────────────────────
    // 站長裁定：本站是練習性質、不是專業競賽站，對手手牌被 devtools 看到沒關係；
    //   為了防這件事去動對戰核心路徑（picker、卡效果、身分驗證）不划算。
    // ⚠ 這個旗標**只管玩家視角**（seat 0/1）。觀戰視角（seat = -1）不受它影響、永遠遮 ——
    //   那是 v6.149 就有的既有行為（v6.150 只是把牌庫與獎賞一起補上）。
    // ⚠ `_redactFlag` 由 `/state` 每 10 秒刷新一次（對戰中每 1.2 秒就有一發，快取一定新鮮）；
    //   其他呼叫點（/action、/join、/spectate）讀的是這份快取，不必各自 await。
    //   伺服器剛啟動、還沒有任何 /state 進來時是 false ＝ 安全的預設。
    let _redactFlag = false, _redactAt = 0;
    function _redactOn() { return _redactFlag; }
    async function redactEnabled() {
      const now = Date.now();
      if (now - _redactAt < 10000) return _redactFlag;
      try {
        const d = await TCONFIG.findOne({ _id: 'redactState' });
        _redactFlag = !!(d && d.enabled === true);   // 只有明確 true 才算開
      } catch (e) { /* 讀不到就維持現值 */ }
      _redactAt = now;
      return _redactFlag;
    }
    // ── v6.150 REDACT BLOCK BEGIN ──
    // 玩家端盤面遮蔽（公平性）。/state 與 /action 原本直接回傳整份 doc.gameState，
    // 只有 /spectate/state 會蓋手牌 ⇒ 對戰中任一方用 devtools 就能讀到對手的手牌內容、
    // 牌庫順序、獎賞內容。規則每一條都對應卡面或既有 UI 行為，不是「一律蓋掉」：
    //   ① 只遮**對手**的 hand / deck / prizes 的**內容**；長度、iid 一律保留
    //      （對戰頁有雙方手牌張數 chip、牌庫/獎賞張數；iid 保留才不會動到卡片守恆守衛）。
    //   ② phase === 'game-over' 不遮 —— 攤牌，與 /replay 的既有決策一致；
    //      也讓對戰結束時 client 上報的 matchRecords 牌組統計維持正確。
    //   ③ 面朝上的獎賞（faceUp）本來就雙方可見 → 不遮。
    //   ④ 效果已合法揭示給我看的卡不遮：pendingSelection / pendingChainQueue 裡
    //      actorIdx === 我 且 sourcePlayerIdx === 對手 的那幾筆（枇琶、能量撢子、
    //      莉莉艾的蝶結萌虻、配樂之笛…）。params 裡點名的 iid 逐一放行；
    //      hand-discard / hand-choose 則整手牌放行（UI 會畫「對手手牌其餘 N 張」）。
    //      ⚠ params.concealed === true（卡面「在不看正面的情況下」）一律**不**放行 ——
    //        遮蔽在這裡剛好與卡面同向（UI 端本來就畫卡背）。
    //      ⚠ 故意不用 params key 白名單（validIids / top5Iids / candidateIids …）——
    //        那種白名單一定漂移（IRON_RULES Rule 25／28）。改成把 params 底下所有字串收起來，
    //        對手隱藏區某張卡的 iid 若**完整相符**就放行（完整字串比對，不用 indexOf 以免誤中）。
    //   ⑤ 火箭隊的貓老大ex｜高傲指令的完整版 picker 在 client 端攔截（直接讀對手牌庫頂
    //      10 張），那個時間點還沒有 pendingSelection ⇒ 依卡面條件式放行牌庫頂 10 張。
    //   ⑥ 對手的 log privateMessage（「搜到 XX 加入手牌」這種只給本人看的版本）一併剝除 ——
    //      client 只是靠 playerIndex 決定顯示哪一版，資料本身早就在 payload 裡了。
    //   ⑦ 座位只認 **verified**（Bearer token 驗過）的 uid。playerId fallback 可以隨便填 uid，
    //      而 /state 回應本來就含 seats（＝雙方 uid）⇒ 若採信 fallback，任何人都能填對手 uid
    //      換到未遮蔽盤面，遮蔽等於沒做。
    //   ⑧ 認不出座位的（正式賽房）⇒ 兩邊都遮（fail-closed，觀戰端就是走這條）；
    //      沒有 matchId 的測試房（TOURNAMENT-TEST，走 playerId fallback）維持原樣不遮。
    const TREDACT_CARD_ID = '__HIDDEN__';   // 與 /spectate/state 同一個佔位 id
    const TSEAT_NO_REDACT = -2;             // 「這個房不做遮蔽」的哨兵值（測試房）
    function _redactInst(c) {
      const o = { iid: c.iid, cardId: TREDACT_CARD_ID, damage: 0, energyAttached: [] };
      if (c.faceUp) o.faceUp = true;
      return o;
    }
    function _collectStrings(v, out, depth) {
      if (depth > 6 || out.size > 20000) return;
      if (typeof v === 'string') { out.add(v); return; }
      if (Array.isArray(v)) { for (const x of v) _collectStrings(x, out, depth + 1); return; }
      if (v && typeof v === 'object') { for (const k of Object.keys(v)) _collectStrings(v[k], out, depth + 1); }
    }
    function _pendingReveal(gs, seat) {
      const opp = 1 - seat;
      const iids = new Set();
      let oppHandAll = false;
      const list = [];
      if (gs.pendingSelection) list.push(gs.pendingSelection);
      if (Array.isArray(gs.pendingChainQueue)) for (const q of gs.pendingChainQueue) { if (q) list.push(q); }
      for (const ps of list) {
        if (!ps || ps.actorIdx !== seat || ps.sourcePlayerIdx !== opp) continue;
        const params = ps.params || {};
        if (params.concealed === true) continue;
        _collectStrings(params, iids, 0);
        if (ps.type === 'hand-discard' || ps.type === 'hand-choose') oppHandAll = true;
      }
      return { iids: iids, oppHandAll: oppHandAll };
    }
    function _cardHasAttackNamed(inst, atkName) {
      if (!inst) return false;
      const card = TPOOL.get(String(inst.cardId));
      const atks = (card && card.attacks) || [];
      for (const a of atks) { if (a && a.name === atkName) return true; }
      return false;
    }
    function _oppDeckTopReveal(gs, seat) {
      if (!gs || gs.phase !== 'playing' || gs.activePlayerIndex !== seat) return 0;
      const me = gs.players[seat], opp = gs.players[1 - seat];
      if (!me || !opp || !me.active) return 0;
      if (_cardHasAttackNamed(me.active, '高傲指令')) return 10;
      // 狐大盜｜技能大盜（engine gate：手牌 0）可複製對手場上寶可夢的招式；若對手場上有帶
      //   「高傲指令」的寶可夢，同一個 client picker 也需要對手牌庫頂 10 張才畫得出來。
      if (_cardHasAttackNamed(me.active, '技能大盜') && ((me.hand || []).length === 0)) {
        const pokes = [opp.active].concat(opp.bench || []);
        for (const p of pokes) { if (_cardHasAttackNamed(p, '高傲指令')) return 10; }
      }
      return 0;
    }
    function _redactZone(arr, keepIids, keepAll) {
      if (!Array.isArray(arr)) return arr;
      if (keepAll) return arr;
      return arr.map(function (c) { return (c && !keepIids.has(c.iid)) ? _redactInst(c) : c; });
    }
    /**
     * 牌庫專用：遮蔽之外**還要打亂順序**。
     * 為什麼：iid 是刻意保留的（卡片守恆守衛、動畫 diff 都靠它），但棄牌區與場上是公開區 ——
     *   任何「曾經公開過的卡」被效果洗回牌庫後，它的 iid↔卡片對應對方早就知道了。
     *   照原順序回傳牌庫 ⇒ 對手能算出那張卡在牌庫第幾位、還能跨輪詢一路追蹤。
     *   實體遊戲裡洗回去就是不知道位置，這是超出規則的資訊。
     * ⚠ 排序必須是**確定性**的（依 iid 字典序），不能用亂數 —— 同一份盤面每次回應都要給出
     *   同樣的順序，否則 client 每次輪詢都會看到牌庫「換了一批卡」。
     * ⚠ 被放行的卡（pending 點名 / 高傲指令的牌庫頂 N 張）維持**原本的索引**，否則
     *   「牌庫頂 10 張」會指到別的地方。
     */
    function _redactDeckZone(arr, keepIids) {
      if (!Array.isArray(arr)) return arr;
      const hiddenIdx = [];
      for (let i = 0; i < arr.length; i++) { const c = arr[i]; if (c && !keepIids.has(c.iid)) hiddenIdx.push(i); }
      if (hiddenIdx.length === 0) return arr;
      const hidden = hiddenIdx.map(function (i) { return arr[i]; })
        .sort(function (a, b) { return a.iid < b.iid ? -1 : (a.iid > b.iid ? 1 : 0); });
      const out = arr.slice();
      for (let k = 0; k < hiddenIdx.length; k++) out[hiddenIdx[k]] = _redactInst(hidden[k]);
      return out;
    }
    /** 剝除「不是給這個座位看」的 privateMessage；seat 非 0/1（觀戰）⇒ 全部剝除。 */
    function _redactLogForSeat(gs, seat) {
      if (!gs || !Array.isArray(gs.log)) return gs;
      let changed = false;
      const log = gs.log.map(function (e) {
        if (!e || e.privateMessage == null) return e;
        if ((seat === 0 || seat === 1) && e.playerIndex === seat) return e;
        changed = true;
        const o = Object.assign({}, e);
        delete o.privateMessage;
        return o;
      });
      return changed ? Object.assign({}, gs, { log: log }) : gs;
    }
    /** seat: 0/1 = 該座位玩家視角；TSEAT_NO_REDACT = 不遮；其他（-1）= 認不出身分/觀戰 ⇒ 兩邊都遮。 */
    function _redactStateForSeat(gs, seat) {
      if (!gs || !Array.isArray(gs.players) || gs.players.length < 2) return gs;
      if (seat === TSEAT_NO_REDACT) return gs;
      // v6.153 旗標關閉 ⇒ 玩家視角原樣回（＝ v6.149 行為）。觀戰視角（-1）不受旗標影響。
      if ((seat === 0 || seat === 1) && !_redactOn()) return gs;
      if (gs.phase === 'game-over') return gs;
      const mine = (seat === 0 || seat === 1);
      const sides = mine ? [1 - seat] : [0, 1];
      const rv = mine ? _pendingReveal(gs, seat) : { iids: new Set(), oppHandAll: false };
      const topN = mine ? _oppDeckTopReveal(gs, seat) : 0;
      const players = gs.players.slice();
      for (const idx of sides) {
        const p = players[idx];
        if (!p) continue;
        const deckKeep = new Set(rv.iids);
        if (topN > 0 && Array.isArray(p.deck)) for (const c of p.deck.slice(0, topN)) { if (c) deckKeep.add(c.iid); }
        const prizeKeep = new Set(rv.iids);
        if (Array.isArray(p.prizes)) for (const c of p.prizes) { if (c && c.faceUp) prizeKeep.add(c.iid); }
        players[idx] = Object.assign({}, p, {
          hand: _redactZone(p.hand, rv.iids, rv.oppHandAll),
          deck: _redactDeckZone(p.deck, deckKeep),
          prizes: _redactZone(p.prizes, prizeKeep, false),
        });
      }
      // >>> v6429-dtk-redact
      // v6.429：deckTopKnown（自己擺到牌庫頂、自己知道的那幾張 iid）只給擺牌的那一方。
      //   對手側／觀戰視角要剝掉：它等於用另一個欄位再送一次「重排前的真實牌庫頂順序」
      //   （_redactDeckZone 刻意依 iid 重排牌庫就是為了不洩漏這個）。
      //   淺層複製（gs 換成新物件，不改 DB 物件）；純新增、用哨兵框住（test-v6303 H3 等整檔 pin 的慣例）。
      if (gs.deckTopKnown && typeof gs.deckTopKnown === 'object') {
        const dtk = Object.assign({}, gs.deckTopKnown);
        for (const idx of sides) delete dtk[idx === 0 ? 'p1' : 'p2'];
        gs = Object.assign({}, gs, { deckTopKnown: dtk });
      }
      // <<< v6429-dtk-redact
      return _redactLogForSeat(Object.assign({}, gs, { players: players }), seat);
    }
    /** 玩家端唯一出口：先截 log 再遮（兩者都只做淺層複製，不改 DB 裡的物件）。 */
    function _stateForSeat(gs, seat) { return _redactStateForSeat(_capLog(gs), seat); }
    // ── v6.150 REDACT BLOCK END ──
    /** 請求者在這個房間的座位；正式賽房只認 verified 身分，否則 -1（呼叫端自行決定拒絕或雙邊遮）。 */
    async function _viewerSeat(req, doc) {
      if (!doc || !doc.matchId) return TSEAT_NO_REDACT;   // 測試房：維持原行為
      let id = null;
      try { id = await tournIdentity(req); } catch (e) { id = null; }
      if (!id || id.error || !id.verified || !Array.isArray(doc.seats)) return -1;
      const s = doc.seats.indexOf(id.uid);
      return (s === 0 || s === 1) ? s : -1;
    }
    console.log('[tournament] engine + pool loaded:', TPOOL.size, 'cards');
    // ── A1：身分驗證（重用 admin 既有 firebase-admin + /opt/ptcg/api/firebase-admin-key.json）──
    let TADMIN = null;
    try { TADMIN = (await import('firebase-admin')).default; } catch (e) { console.warn('[tournament] firebase-admin import failed (auth fallback to playerId):', e && e.message); }
    async function tournIdentity(req) {
      const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
      const m = /^Bearer\s+(.+)$/.exec(h);
      if (TADMIN && TADMIN.apps && TADMIN.apps.length && m) {
        try {
          const dec = await TADMIN.auth().verifyIdToken(m[1]);
          if (dec.firebase && dec.firebase.sign_in_provider === 'anonymous') return { error: '錦標賽不開放匿名帳號，請用 email 帳號登入', code: 403 };
          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');
          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true, emailVerified: dec.email_verified === true };
        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }
      }
      const pid = (req.body && req.body.playerId) || (req.query && req.query.playerId);
      if (pid) return { uid: String(pid), email: null, name: String((req.body && req.body.name) || '玩家').slice(0, 24), verified: false };
      return { error: '需要登入', code: 401 };
    }
    // ── v6.291 TOURN VERIFIED GATE BEGIN ──
    /**
     * ⭐⭐⭐v6.291 報名／報到類端點的「身分必須是已驗證」閘。
     *
     * 【漏洞】`tournIdentity` 在**沒有 Bearer token** 時會退回 `req.body.playerId`／
     *   `req.query.playerId` 並回 `verified:false`。那條 fallback 是給**測試房**用的
     *   （/join、/still-here、/action、/reset 才會送 playerId，而 /join、/action、
     *   /still-here 各自有 `doc.matchId && !verified ⇒ 403` 把正式賽房擋掉）。
     *   但 `/register`、`/register-and-checkin`、`/checkin` **從來沒有檢查 `verified`**，
     *   而玩家 uid 又由 `/bracket` 公開回傳 ⇒ 任何人抄一個 uid、用
     *   `playerId=<受害者 uid>` 打 /register 並附上**自己的 60 張牌**，就能把別人報名進去。
     *   受害者本人真的要報名時會撞「你已經報名了（牌組已鎖定，整賽不可更換）」⇒ **報不了名**；
     *   沒發現的話會被排進賽程、**用攻擊者的牌組比賽**。
     *
     * 【⚠⚠⚠ 站長更高的裁定（v6.160）】「本站是練習站，可用性優先於版本一致性，
     *   寧可放一個舊 client 進來也不要把人擋在賽外」⇒ 這道閘擋到真玩家的話，比漏洞本身更慘。
     *   v6.291 逐一核對過所有呼叫點與 git 歷史，確認它對真玩家是 **no-op**：
     *     ① 這三支端點的請求體（tournEnroll／tLateJoin／tCheckinCommit）從 v6.048 至今
     *        **從來沒有帶過 playerId**；帶 playerId 的只有 /still-here、/join、/action、/reset，
     *        那四支不在本閘範圍內、一個字都不動。
     *     ② 拿不到 token 又沒帶 playerId 時，`tournIdentity` 早就回
     *        `{ error: '需要登入', code: 401 }` ⇒ 真玩家在「取不到 token」的情況下
     *        **本來就已經被擋**，本閘沒有讓任何人多被擋一次。
     *     ③ token 過期／無效時 `tournIdentity` 回 401「登入憑證無效或過期，請重新登入」，
     *        也走不到這裡。
     *   ⇒ 唯一會被這道閘擋下的，是「沒有 token 卻硬帶 playerId」的偽造請求。
     *
     * 【HTTP 碼】用 403 而不是 401，理由有二：
     *   ・同一區塊既有的三處相同判斷（/join、/action、/still-here 的
     *     `doc.matchId && !verified`）就是回 403，沿用同一種慣例，不製造第二套判準；
     *   ・401 在這支伺服器已經被 `tournIdentity` 用來表示「憑證無效／過期」，
     *     而 client 的輪詢路徑只把 401 認成 `tAuthLost`（v6.150）—— 兩個訊號分開比較好查。
     *   ⚠ client 的 `tApi` 對非 2xx 一律 throw `${status}: ${body}`，呼叫端會把它顯示在
     *     `tError` ⇒ **不會有無訊息畫面**；所以訊息本身必須寫成「玩家看得懂、知道怎麼自救」。
     *
     * 【log】被擋下來時記一行 `console.warn`，讓站長能在 pm2 log 分辨
     *   「真的有人在冒名」與「我們誤擋了真玩家」。
     *   ⚠ 只記 uid 前 8 碼，**絕不記完整 uid、絕不記 email**（v6.220 隱私紀律）。
     *
     * @param {object|null} id  tournIdentity(req) 的回傳
     * @param {object} res      express response
     * @param {string} ep       端點短名（只進 log，不進回應）
     * @returns {boolean} true ＝ 已經回應完畢，呼叫端必須立刻 `return`
     */
    function tournRequireVerified(id, res, ep) {
      if (id && id.verified === true) return false;
      // ⚠ 前 8 碼足夠讓站長把同一個來源的多次嘗試串起來，又不足以還原身分。
      const _uid8 = String((id && id.uid) || '').slice(0, 8);
      console.warn('[tournament] verified-gate blocked ep=' + ep + ' uid8=' + (_uid8 || '(none)'));
      res.status(403).json({
        error: '請先用 email 帳號登入後再報名／報到；若剛才已經登入過，請重新整理頁面再試一次。',
        code: 'tourn-needs-verified',
      });
      return true;
    }
    // ── v6.291 TOURN VERIFIED GATE END ──

    // >>> v6605-account-moderation
    // 第一階段僅限制發言與參賽入口；已完成報到的賽程、重連與退出不受影響。
    function createAccountModeration(collection, auth, isProtected, now = () => Date.now()) {
      const scopes = ['chat', 'tournament-entry'];
      let indexes;
      const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
      const text = (value, max, required = false) => {
        if (typeof value !== 'string' || value.length > max || (required && !value.trim())) fail(400, '文字欄位格式或長度不正確');
        return value.trim();
      };
      const uid = value => text(value, 128, true);
      const caseId = value => { if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(value)) fail(400, '處分識別碼格式不正確'); return value; };
      async function ready() {
        if (!indexes) indexes = Promise.all([
          collection.createIndex({subjectUid:1, scope:1, revokedAt:1, expiresAt:1}, {name:'moderation_active'}),
          collection.createIndex({subjectUid:1, createdAt:-1, _id:-1}, {name:'moderation_history'}),
        ]).catch(e => { indexes = null; throw e; });
        await indexes;
      }
      async function target(input, byUid = false) {
        const key = text(input, 320, true);
        let user;
        try { user = !byUid && key.includes('@') ? await auth.getUserByEmail(key) : await auth.getUser(uid(key)); }
        catch (e) { if (e.code === 'auth/user-not-found') fail(404, '找不到此帳號'); throw e; }
        if (!user || !user.uid || !user.email) fail(400, '此功能僅適用已註冊的 Email 帳號');
        return {uid:user.uid, email:user.email, name:user.displayName || '', disabled:!!user.disabled,
          protected:isProtected(user)};
      }
      async function active(subjectUid, scope) {
        await ready();
        // 不快取允許結果：管理員寫入成功後，下一次受限操作直接查詢索引。
        return collection.find({subjectUid:uid(subjectUid), ...(scope ? {scope} : {}), revokedAt:null,
          $or:[{expiresAt:null}, {expiresAt:{$gt:now()}}]}).sort({createdAt:-1, _id:-1}).limit(101).toArray();
      }
      async function history(subjectUid, cursor) {
        await ready();
        const filter = {subjectUid:uid(subjectUid)};
        if (cursor) {
          if (!Number.isSafeInteger(cursor.at) || cursor.at < 0) fail(400, '歷史分頁格式不正確');
          const id = caseId(cursor.id);
          filter.$or = [{createdAt:{$lt:cursor.at}}, {createdAt:cursor.at, _id:{$lt:id}}];
        }
        const rows = await collection.find(filter).sort({createdAt:-1, _id:-1}).limit(21).toArray();
        const items = rows.slice(0,20), last = items[items.length-1];
        return {items, next:rows.length > 20 ? {at:last.createdAt, id:last._id} : null};
      }
      async function grant(body, actor) {
        await ready();
        const id = caseId(body.requestId), subjectUid = uid(body.subjectUid);
        if (!scopes.includes(body.scope)) fail(400, '處分範圍不正確');
        const expiresAt = body.expiresAt;
        if (expiresAt !== null && (!Number.isSafeInteger(expiresAt) || !Number.isFinite(new Date(expiresAt).getTime()))) fail(400, '到期時間不正確');
        const publicReason = text(body.publicReason, 300, true), privateNote = text(body.privateNote, 2000), evidence = text(body.evidence, 2000);
        const requestKey = JSON.stringify([subjectUid, body.scope, expiresAt, publicReason, privateNote, evidence, actor.uid]);
        const prior = await collection.findOne({_id:id});
        const retry = row => { if (row.requestKey !== requestKey) fail(409, '同一識別碼已用於不同內容，請重新查詢再操作'); return row; };
        if (prior) return retry(prior);
        const user = await target(subjectUid,true);
        if (subjectUid === actor.uid || user.protected) fail(403, '不能處分自己或管理員帳號');
        const at = now();
        if (expiresAt !== null && expiresAt <= at) fail(400, '到期時間必須在未來');
        const row = {_id:id, subjectUid, subjectEmail:user.email, scope:body.scope, createdAt:at, expiresAt,
          publicReason, privateNote, evidence, createdBy:{uid:actor.uid, email:actor.email}, requestKey,
          revokedAt:null, revokedBy:null, revokeReason:null};
        try { await collection.insertOne(row); }
        catch (e) { if (e.code !== 11000) throw e; const existing = await collection.findOne({_id:id}); if (!existing) throw e; return retry(existing); }
        return row;
      }
      async function revoke(body, actor) {
        await ready();
        const id = caseId(body.caseId), subjectUid = uid(body.subjectUid), reason = text(body.reason, 300, true);
        const row = await collection.findOne({_id:id, subjectUid});
        if (!row) fail(404, '找不到指定帳號的處分');
        // 解除以單一文件 CAS 保存稽核，重送不得覆寫第一次解除者及原因。
        await collection.updateOne({_id:id, subjectUid, revokedAt:null}, {$set:{revokedAt:now(), revokedBy:{uid:actor.uid,email:actor.email}, revokeReason:reason}});
        const saved = await collection.findOne({_id:id, subjectUid});
        if (!saved || saved.revokedAt === null) throw new Error('revoke not confirmed');
        if (saved.revokedBy.uid !== actor.uid || saved.revokeReason !== reason) fail(409, '此處分已由其他操作解除，請重新查詢原始解除紀錄');
        return saved;
      }
      return {target, active, history, grant, revoke};
    }
    // 與 Firebase admin 區塊為不同 IIFE；使用本區既有 TADMIN 與中央 isTournAdmin，延遲到請求時存取。
    const moderationAuth = {
      getUser: id => { if (!TADMIN || !TADMIN.apps.length) throw new Error('auth unavailable'); return TADMIN.auth().getUser(id); },
      getUserByEmail: email => { if (!TADMIN || !TADMIN.apps.length) throw new Error('auth unavailable'); return TADMIN.auth().getUserByEmail(email); },
    };
    const accountModeration = createAccountModeration(db.collection('accountSanctions'), moderationAuth, user => isTournAdmin({verified:true,email:user.email}));
    async function moderationRequireAdmin(req, res, next) {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({error:id.error});
        if (!isTournAdmin(id)) return res.status(403).json({error:'需要管理員權限'});
        req.adminUser = {uid:id.uid,email:id.email};
        return next();
      } catch (e) { moderationError(res,e); }
    }
    const moderationError = (res, e) => res.status(e.status || 503).json({error:e.status ? e.message : '處分服務暫時無法使用，請稍後再試'});
    app.post('/api/admin/moderation/lookup', moderationRequireAdmin, async (req, res) => {
      try {
        const user = await accountModeration.target((req.body || {}).query);
        const active = await accountModeration.active(user.uid);
        const history = await accountModeration.history(user.uid);
        res.set('Cache-Control','no-store');
        res.json({moderationApi:1, user, active:active.slice(0,100), activeTruncated:active.length > 100, ...history});
      } catch (e) { moderationError(res,e); }
    });
    app.post('/api/admin/moderation/history', moderationRequireAdmin, async (req, res) => {
      try { const b = req.body || {}; res.set('Cache-Control','no-store'); res.json({moderationApi:1, ...await accountModeration.history(b.subjectUid,b.cursor)}); }
      catch (e) { moderationError(res,e); }
    });
    app.post('/api/admin/moderation/grant', moderationRequireAdmin, async (req, res) => {
      try { const item = await accountModeration.grant(req.body || {},req.adminUser); res.set('Cache-Control','no-store'); res.json({moderationApi:1,item}); }
      catch (e) { moderationError(res,e); }
    });
    app.post('/api/admin/moderation/revoke', moderationRequireAdmin, async (req, res) => {
      try { const item = await accountModeration.revoke(req.body || {},req.adminUser); res.set('Cache-Control','no-store'); res.json({moderationApi:1,item}); }
      catch (e) { moderationError(res,e); }
    });
    // 註冊順序必須早於私訊、兩個聊天室 handler 及公布欄留言。
    const moderationRoutes = new Map([
      ['/api/tournament/chat','chat'], ['/api/friends/dm/send','chat'], ['/api/deck-posts-comments','chat'],
      ['/api/tournament/register','tournament-entry'], ['/api/tournament/register-and-checkin','tournament-entry'],
      ['/api/tournament/checkin','tournament-entry'], ['/api/tournament/propose','tournament-entry'],
    ]);
    app.use(async function accountModerationGate(req, res, next) {
      // 與 Express 預設大小寫不敏感／可有尾斜線的路由語意一致。
      const path = String(req.path || '').replace(/\/+$/,'').toLowerCase();
      const scope = req.method === 'POST' ? moderationRoutes.get(path) : null;
      if (!scope) return next();
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({error:id.error});
        if (!id.verified || !id.uid) return res.status(403).json({error:'請先登入 Email 帳號再操作'});
        const rows = await accountModeration.active(id.uid,scope);
        if (rows.length) {
          const row = rows[0];
          const end = rows.some(x => x.expiresAt === null) ? null : Math.max(...rows.map(x => x.expiresAt));
          const until = rows.length > 100 ? '多筆處分生效中，完整期限請洽管理員' : end === null ? '永久，直到管理員解除所有有效處分' : new Date(end).toLocaleString('zh-TW',{timeZone:'Asia/Taipei'}) + '（台灣時間）';
          const label = scope === 'chat' ? '發言權限暫停' : '暫停新報名、補報、報到與發起社群賽';
          return res.status(403).json({error:label + '。期限：' + until + '。最近一筆原因：' + row.publicReason + '。如有疑問請聯絡站長。'});
        }
        return next();
      } catch (e) { moderationError(res,e); }
    });
    // <<< v6605-account-moderation
    // ── 工具：用雙方真實牌組建一局完整遊戲（引擎 createGame → setup 階段）──
    function makeGame(decks, names, prefs) {
      const d0 = { name: (names && names[0]) || 'P1', entries: decks[0] };
      const d1 = { name: (names && names[1]) || 'P2', entries: decks[1] };
      const fc = Array.isArray(prefs) ? [prefs[0] || 'random', prefs[1] || 'random'] : ['random', 'random'];
      // v6.057：錦標賽放行互動式開局（伺服器權威；client 送 OPENING_* → 這裡 applyAction）
      //   ⚠需跑 update-tournament.bat 重建 server-engine.cjs 才生效。
      return TENG.createGame(d0, d1, TPOOL, { firstChoicePreferences: fc });
    }
    // ── v6.151 IDLE WARN BLOCK BEGIN ──
    /**
     * v6.151 判負前 60 秒警告的**窗口判斷 + 冪等搶占**。
     * ⚠ 這一段刻意抽成函式而不是寫在 scheduler 迴圈裡：那個迴圈的輕量讀早退
     *   （`if (now <= _lastLight + idleMin * 60000) continue;`）被 v6.119 的守衛用
     *   「輕量讀後 600 字元的窗口」比對字面，把判斷內聯進去會把早退擠出窗口 ⇒ 假紅。
     * ⚠ 冪等判準用 `idleWarnAt < lastAt` 而不是「存在與否」—— 對手一動作 lastActionAt
     *   就前進，**下一個閒置窗口必須能再警告一次**。
     * 回傳「這一次有沒有真的送出警告」（給守衛與測試用）。
     */
    async function maybeIdleWarn60(m, idleMin, now, lastAt) {
      const deadline = lastAt + idleMin * 60000;
      if (!(now > deadline - 60000 && now <= deadline)) return false;
      const claim = await TMATCH.updateOne(
        { _id: m._id, $or: [{ idleWarnAt: { $exists: false } }, { idleWarnAt: { $lt: lastAt } }] },
        { $set: { idleWarnAt: now } });
      if (!claim || claim.modifiedCount !== 1) return false;
      try { await idleWarn60(m, idleMin, now); } catch (e) { console.warn('[tournament] idle warn failed:', e && e.message); }
      return true;
    }
    /**
     * v6.151 閒置判負前 60 秒警告。
     * ① 推播給「該動作的那一方」—— client 連線全掛時 web-push 是唯一到得了的通道。
     * ② 在房間 log 塞一則系統訊息 —— 這會 bump 版本，順便打醒「還活著但版本卡住」的 client
     *    （盤面一變，前端的自癒路徑就會跑）。
     * ⚠ **不動 lastActionAt** —— 動了就等於幫掛機方把閒置倒數重置。
     * ⚠ 讀的是完整 doc（不能用 projection：整包寫回會把 log 永久洗掉，v6.119 教訓）。
     */
    async function idleWarn60(m, idleMin, now) {
      const room = await TROOMS.findOne({ _id: m.roomId });
      const gs = room && room.gameState;
      if (!gs || gs.phase === 'game-over') return;
      const actor = currentActorSeat(gs);
      const targets = [];
      if (actor === 0 || actor === 1) targets.push(actor);
      else if (actor === -1) { targets.push(0); targets.push(1); }   // -1 = 雙方都該動作
      else return;
      const names = [m.p1name, m.p2name];
      const who = (targets.length === 2) ? '雙方' : (names[targets[0]] || '一方');
      const og = JSON.parse(JSON.stringify(gs));
      if (!Array.isArray(og.log)) og.log = [];
      og.log.push({ turn: og.turn || 0, playerIndex: null, timestamp: now,
        message: '\u23f0 ' + who + ' 再約 60 秒未行動就會被判負（閒置 ' + idleMin + ' 分鐘）' });
      // ⚠⚠ 必須 CAS（Fable 5 審查抓到）：這是全檔第一個「**非終局**」的整包寫回。
      //   讀 doc 到寫回之間有數十毫秒窗口，而這個時機（剛要提醒玩家）正是他最可能突然
      //   送出動作的時候。沒有 CAS 會把玩家剛寫進去的動作整個蓋掉，**而且版本號一樣**
      //   （都是 room.version + 1）⇒ client 的 `?v=cv` 版本比對全回 unchanged，
      //   那條自癒完全失效，只剩新鮮度看門狗能救（而本版剛好把它從 8 秒放寬到 20 秒）。
      //   CAS 未命中 ⇒ 對方剛動作過 ⇒ 他根本沒閒置，連推播都不該發。
      const _wr = await TROOMS.updateOne({ _id: m.roomId, version: room.version },
        { $set: { gameState: og, version: (room.version || 1) + 1, updatedAt: now } });
      if (!_wr || _wr.matchedCount === 0) return;
      for (const seat of targets) {
        const uid = (seat === 0) ? m.p1uid : m.p2uid;
        const oppName = (seat === 0) ? m.p2name : m.p1name;
        if (!uid) continue;
        sendPushToUids([uid], {
          title: '\u23f0 剩約 60 秒就會被判負',
          body: '第 ' + m.round + ' 輪對戰' + (oppName ? '（對手：' + oppName + '）' : '') + ' 輪到你行動，請立即回到對戰。',
          tag: 'ptcg-t-idle-' + m._id,
          requireInteraction: true,
        });
      }
    }
    // ── v6.151 IDLE WARN BLOCK END ──

    // ── 伺服器權威 actor gate：防止玩家替對手送動作 ──
    function canSeatAct(gs, seat, action) {
      if (!gs || gs.phase === 'game-over') return false;
      const t = action && action.type;
      const SELF = (action && Object.prototype.hasOwnProperty.call(action, 'senderIdx'))
        || t === 'RESOLVE_SELECTION' || t === 'TAKE_PRIZES' || t === 'SEND_NEW_ACTIVE';
      if (gs.phase === 'setup') return SELF;          // setup 只收自我識別動作
      if (gs.phase !== 'playing') return false;
      if (SELF) return true;
      if (gs.pendingSelection) return gs.pendingSelection.actorIdx === seat;
      if (gs.pendingPrizes && (gs.pendingPrizes[seat] || 0) > 0) return true;
      if (gs.players[seat] && gs.players[seat].active === null) return true;
      return gs.activePlayerIndex === seat;
    }
    // v0.31：閒置判負用 — 算「當前該動作的座位」(沿用 canSeatAct 的優先序)。回傳 0/1；setup 雙方都未完成回 -1；無法判定回 null。
    function currentActorSeat(gs) {
      if (!gs || gs.phase === 'game-over') return null;
      if (gs.phase === 'setup') {
        // v0.62：setup「誰該動作」要和實際 engine gating + UI 提示一致(原 v0.60 用 mulligan 旗標判,但揭示/補抽
        //   其實 gate 在 setupDone 之後,順序不對)。正確：①放出場階段(尚未雙方 setupDone)→ 依 PTCG 規則
        //   mulligan「較少」方先放戰鬥場+按準備,較多方需等(engine PLACE_ACTIVE 擋 myMul>oppMul && !setupDone[opp])
        //   →較少方未準備=較少方該動(較多方在等);②雙方都 setupDone 後才進揭示確認/補抽,欠者該動。
        const sd0 = !!(gs.setupDone && gs.setupDone[0]), sd1 = !!(gs.setupDone && gs.setupDone[1]);
        // v6.053 批4：互動式開局（閃焰王牌｜瞬間爆發力）尚未定案 → 該動作的是「還要做選擇」那一側。
        //   ⚠必須排在下面的 mulligan 次數比較之前。實測（v6.053 前的碼）：
        //     openingChoicePending=[true,false]、mulliganCounts=[1,0]、雙方 setupDone=false 時，
        //     舊邏輯走 m0!==m1 分支回傳 lessIdx=1 —— 但座位 1 已經選完在等，且被引擎的
        //     opening gate 擋住什麼都不能做 → 3 分鐘後**等待方**被誤判閒置敗。
        //     這是 v0.60/v0.62/v0.67/v0.74 同款事故的第五種路徑。
        //   ⚠判準含「尚未 setupDone」：舊版 client 沒有 opening 流程，會直接 PLACE_ACTIVE +
        //     FINISH_SETUP，它的 openingChoicePending 永遠停在 true；只看 pending 會把
        //     「其實已經完成」的舊 client 誤判成掛機（與引擎 effectiveOpeningDone 同一判準）。
        //   ⚠與前端 setupActorSeat 逐行同步。
        const oc = gs.openingChoicePending;
        const oPend0 = !!(oc && oc[0]) && !sd0;
        const oPend1 = !!(oc && oc[1]) && !sd1;
        if (oPend0 || oPend1) {
          if (oPend0 && !oPend1) return 0;
          if (oPend1 && !oPend0) return 1;
          return -1;
        }
        const pmd = gs.pendingMulliganDraw || [0, 0];
        const mrc = gs.mulliganRevealConfirmed || [true, true];
        const mpb = gs.mulliganPostBenchOpen || [false, false];
        // v5.911：mulligan 補抽後加備戰(mpb) 是「已按過準備、擁有者必須完成」的動作。
        //   v0.74 修:但若【對手尚未 setupDone(還欠放出場)】則對手也欠必要動作→回 -1(雙方都該動作;
        //   -1 時 isMyTurn 雙方皆 true→mpb 擁有者仍拿得到按鈕[不回歸 v5.911]、對手放置 UI 也啟用[解 deadlock];
        //   閒置判負對 -1 不單判任一方,待在線方動作後 actor 自動收斂到掛機方座位再單判)。對手已 setupDone 才由 mpb 擁有者單獨。
        const p0mpb = !!mpb[0], p1mpb = !!mpb[1];
        if (p0mpb || p1mpb) { if (p0mpb && !p1mpb) return sd1 ? 0 : -1; if (p1mpb && !p0mpb) return sd0 ? 1 : -1; return -1; }
        if (!(sd0 && sd1)) {
          const m0 = (gs.mulliganCounts && gs.mulliganCounts[0]) || 0;
          const m1 = (gs.mulliganCounts && gs.mulliganCounts[1]) || 0;
          if (m0 === m1) { if (!sd0 && !sd1) return -1; return !sd0 ? 0 : 1; }
          const lessIdx = m0 < m1 ? 0 : 1;
          if (!(lessIdx === 0 ? sd0 : sd1)) return lessIdx;
          const moreIdx = 1 - lessIdx;
          if (!(moreIdx === 0 ? sd0 : sd1)) return moreIdx;
        }
        const owes = (i) => (Number(pmd[i]) > 0) || !mrc[i];
        if (owes(0) || owes(1)) {
          const b0 = owes(0), b1 = owes(1);
          if (b0 && !b1) return 0;
          if (b1 && !b0) return 1;
          return -1;
        }
        return -1;
      }
      if (gs.phase !== 'playing') return null;
      if (gs.pendingSelection && (gs.pendingSelection.actorIdx === 0 || gs.pendingSelection.actorIdx === 1)) return gs.pendingSelection.actorIdx;
      if (gs.pendingPrizes && (gs.pendingPrizes[0] || 0) > 0) return 0;
      if (gs.pendingPrizes && (gs.pendingPrizes[1] || 0) > 0) return 1;
      // >>> v6539-promote-order
      // ⭐v6.539 站長裁定（2026-10-12 第 5 項）＋官方 Q&A（PTCG_RULES L410／L893／L1671）：雙方戰鬥寶可夢同時昏厥、雙方都有備戰時，
      //   由「下一個回合的玩家」（1 − activePlayerIndex）先派出，另一方等它派完（引擎 SEND_NEW_ACTIVE 會退回等待方）。
      //   ⇒ 這時該動作的是下一個回合的玩家；原本一律回 0，等待方會被當成掛機。判準與前端 modal-slots.ts promoteWaitSeat 相同。
      if (gs.players && gs.players[0] && gs.players[1] && gs.players[0].active === null && gs.players[1].active === null
          && Array.isArray(gs.players[0].bench) && gs.players[0].bench.length > 0 && Array.isArray(gs.players[1].bench) && gs.players[1].bench.length > 0
          && (gs.activePlayerIndex === 0 || gs.activePlayerIndex === 1)) return 1 - gs.activePlayerIndex;
      // <<< v6539-promote-order
      if (gs.players && gs.players[0] && gs.players[0].active === null) return 0;
      if (gs.players && gs.players[1] && gs.players[1].active === null) return 1;
      return (gs.activePlayerIndex === 0 || gs.activePlayerIndex === 1) ? gs.activePlayerIndex : null;
    }
    // ════════════════════════════════════════════════════════════════════════
    // v1.03 ⭐ 休閒線上對戰「閒置自動判負」（Wilson 裁定：改成伺服器自動判，門檻沿用房主設定）
    // ════════════════════════════════════════════════════════════════════════
    // 玩家回報：一般（休閒）對戰遇到掛機的人，掛十分鐘都沒有任何結果。
    //
    // 為什麼會這樣（三個獨立斷點，任一個都足以致死）：
    //   ① 休閒原本只有「手動宣告」制：等待方要自己按「宣告對手棄權獲勝」。
    //   ② 那個按鈕**只渲染在桌機版面**，手機直式版完全沒有（同版一併補上）。
    //   ③ 對戰中 client 不送心跳（v2.83 為避免與 pushGameState race），而「對手掛機、我在等」
    //      時雙方都零寫入 ⇒ 房間的 updatedAt 不再更新 ⇒ **startZombieRoomCleanup 在 5 分鐘後
    //      把整個房間刪掉**。房沒了之後按宣告鈕只會拿到「對手其實已經行動了」的錯誤訊息，
    //      沒有人被判勝負、掛機者零代價。這就是「掛十分鐘沒結果」的完整解釋。
    //
    // ⭐ 中央收斂：判「現在該誰動作」**直接複用錦標賽的 currentActorSeat**（同一個 scope）。
    //    那個函式已被 v0.60/v0.62/v0.67/v0.74/v6.053 五次事故淬鍊過，正確處理
    //    setup／mulligan 不對稱／互動式開局（閃焰王牌）各子階段 —— 休閒過去的判定
    //    （前端 _waitingOnOpp）從未跟上這些修正，正是「開局掛機完全無解」的原因。
    //    ⚠ 絕對不要在這裡另寫一份判定，那就是新一輪漂移的開始。
    //
    // 安全設計：
    //   ・actor 為 -1（雙方都該動作）或 null（判不出來）→ **不判**，留給殭屍清掃。
    //   ・只把房間寫成 game-over + status:'ended'（**不刪房**），雙方都能看到結果畫面。
    //   ・門檻＝房主設定的 idleTimeoutSec（60~300，預設 180），與畫面上那行說明一致。
    //   ・多加 15 秒緩衝，避免和前端「剛好在門檻邊緣送出動作」打架。
    // >>> v147-casual-idle-progress
    // ═══════════════════════════════════════════════════════════════════════
    // v1.47（v6.425）⭐ 休閒閒置判負改用「盤面進度時鐘」（玩家回報 EU3Y：對手掛機 11 分鐘沒被判負）
    // ═══════════════════════════════════════════════════════════════════════
    // 實錄（admin 診斷的 gameState）：YT 最後一個動作 18:45:32，盤面之後一個字都沒變，
    //   諺爸 等到 18:56:50 自己離開 ⇒ 閒置 11 分 18 秒，門檻上限才 5 分 15 秒，卻從沒被判。
    //   同一段時間 pm2 log 裡其他房照常被判（掃描本身有在跑、也沒有 sweep error）。
    //
    // v1.03 的舊掃描有三個結構性盲點（任一個都能讓「某一間」永遠判不到）：
    //   ① 閒置時鐘＝房間的 updatedAt。但休閒房**任何一發 PUT 都會把 updatedAt 蓋成現在**
    //      （server.js 的 PUT 無條件 `$set updatedAt: Date.now()`），而 client 的 oracleTx
    //      即使盤面沒變（stale 守衛原樣回傳）也照樣送出 PUT ⇒ 「沒有進度的寫入」會把閒置時鐘歸零。
    //   ② 查詢 `updatedAt < now-60s` 再 `.limit(200)`、沒有排序：走 {status, updatedAt:-1} 索引時
    //      回傳順序是「最近的先」，閒置最久、最該判的那幾間反而排在名額之外。
    //   ③ 重入鎖 `running` 沒有逾時：只要有一輪資料庫查詢永遠沒回來，之後全部 tick 都直接 return，
    //      直到 pm2 重啟都不會再判任何人（而且完全沒有 log）。
    //
    // ⭐ 修法（一次收斂三個盲點）：
    //   ・閒置時鐘改成「**盤面指紋**最後一次改變的那一刻」（伺服器時鐘）。
    //     指紋＝整份 gameState 去掉純中繼欄位（版本戳記／log 內容只取長度與最後一則）後的雜湊。
    //     ⇒ 沒有進度的 PUT 不再歸零；有任何真實動作（盤面任何一格改變）一定歸零。
    //     ⚠ 錯誤一律往「不判」的方向：指紋算錯（例如鍵順序變了）只會被當成「有進度」＝晚判，
    //       絕不會把正在動作的人判負。
    //   ・掃描清單改成「所有 status=playing 的房」只取 _id/_version/updatedAt/idleTimeoutSec
    //     （極小），**只有 _version 變了的房**才去拉 gameState 重算指紋 ⇒ 沒有名額問題，
    //     也不比舊版多拉資料（舊版每 tick 拉最多 200 份完整 gameState）。
    //   ・重入鎖加逾時（5 分鐘）：卡死的那一輪不會永久封鎖後面所有 tick。
    //   ・判負前再讀一次整間房，確認版本與指紋都沒變，寫入時用 _version 樂觀鎖 ——
    //     讀到之後對方剛好動作了，更新不會命中，下一輪用新值重算。
    //   ・可觀測性：每 20 輪（約 10 分鐘）印一行統計；樂觀鎖沒命中也印一行 ——
    //     EU3Y 查了很久的原因之一，就是舊版對「為什麼沒判」一句話都沒說。
    // ⚠ 行為差異（刻意）：房間層級的欄位（undoRequest／restartRequest／returnRequest 等）不在指紋內
    //   （指紋只看 gameState）。舊版因為任何 PUT 都會重計時而「順便」把它們算成進度；新版不會。
    //   actor 在這些請求期間盤面仍可操作、也可取消請求，所以不構成誤判。
    // ⚠ 判「該誰動作」仍然直接複用 currentActorSeat（見上方 v1.03 註解，絕不另寫一份）。
    // ⚠ 純函式 casualIdleFingerprint / casualIdleTrack / casualIdleDue 不引用任何外部狀態
    //   （scripts/test-v6425-casual-idle-progress-clock.mjs 會把它們抽出來直接執行）。
    function casualIdleFingerprint(gs) {
      if (!gs || typeof gs !== 'object') return 'none';
      const log = Array.isArray(gs.log) ? gs.log : [];
      const last = log.length ? log[log.length - 1] : null;
      // 純中繼欄位：不代表任何玩家動作，排除（漏排只會「晚判」，不會誤判）
      const rest = {};
      for (const k of Object.keys(gs).sort()) {
        if (k === 'log' || k === '_clientVerP0' || k === '_clientVerP1') continue;
        rest[k] = gs[k];
      }
      const s = JSON.stringify(rest) + '|' + log.length + '|' + JSON.stringify(last && last.message);
      // FNV-1a 32 位元 ×2（正反兩向）⇒ 64 位元級的碰撞機率，零依賴
      let h1 = 0x811c9dc5, h2 = 0x811c9dc5;
      for (let i = 0; i < s.length; i++) {
        h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
        h2 = Math.imul(h2 ^ s.charCodeAt(s.length - 1 - i), 0x01000193) >>> 0;
      }
      return s.length + ':' + h1.toString(16) + h2.toString(16);
    }
    // prev：上一輪的追蹤紀錄（沒有就是 undefined）；cur：{ ver, fp, updatedAt }（updatedAt 是伺服器蓋的）；
    // now：伺服器現在時間。回傳新的追蹤紀錄 { ver, fp, progressAt }。
    // ⚠ updatedAt 缺席／不是有限數字時一律用 now（＝從現在重新計時，只會晚判；審查指出用 0 會「一看到就判」）。
    function casualIdleTrack(prev, cur, now) {
      const at = (typeof cur.updatedAt === 'number' && isFinite(cur.updatedAt)) ? cur.updatedAt : now;
      // 第一次看到（含 pm2 重啟後）：保守地以 updatedAt 當進度時間（它 ≥ 真正的最後進度 ⇒ 只會晚判）
      if (!prev) return { ver: cur.ver, fp: cur.fp, progressAt: at };
      // 指紋變了＝有真實進度 ⇒ 進度時間＝這一發寫入的時間
      if (prev.fp !== cur.fp) return { ver: cur.ver, fp: cur.fp, progressAt: at };
      // 只有版本變、盤面沒變（沒有進度的 PUT）⇒ 進度時間**不動**
      return { ver: cur.ver, fp: cur.fp, progressAt: prev.progressAt };
    }
    // 門檻＝房主設定 idleTimeoutSec（clamp 60~300，預設 180）＋ graceMs
    function casualIdleDue(ent, idleTimeoutSec, now, graceMs) {
      if (!ent) return false;
      const sec = Math.min(300, Math.max(60, Number(idleTimeoutSec) || 180));
      return now > (Number(ent.progressAt) || 0) + sec * 1000 + graceMs;
    }
    (function startCasualIdleForfeit() {
      const TICK_MS = 30 * 1000;          // 每 30 秒掃一次（門檻最短 60 秒，取樣要夠密）
      const GRACE_MS = 15 * 1000;         // 門檻外的緩衝
      const SCAN_CAP = 5000;              // 單輪最多看幾間（只取 4 個小欄位；遠大於實際對戰中房數）
      const FETCH_BATCH = 20;             // 版本有變的房，一次最多批次拉幾份 gameState（v1.49：50→20，每批同步反序列化＋雜湊約 20ms，批與批之間 await 讓路）
      const STALE_LOCK_MS = 5 * 60 * 1000; // 重入鎖逾時：卡死的一輪不得永久封鎖後續 tick
      const track = new Map();            // roomId → { ver, fp, progressAt }
      let runningSince = 0;               // 重入鎖：0＝沒在跑
      const STAT_EVERY = 20;              // 每幾輪印一次統計（30 秒 × 20 ＝ 10 分鐘）
      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;
      async function sweepCasualIdle() {
        if (typeof db === 'undefined' || !db) return;
        const startedAt = Date.now();
        if (runningSince && startedAt - runningSince < STALE_LOCK_MS) { statLockSkip++; return; }
        if (runningSince) console.warn('[casual-idle] 上一輪已卡住 ' + Math.round((startedAt - runningSince) / 1000) + ' 秒，解除重入鎖');
        const myRun = startedAt;
        runningSince = myRun;
        try {
          const col = db.collection('rooms');
          const rows = await col.find(
            { status: 'playing' },
            { projection: { _id: 1, _version: 1, updatedAt: 1, idleTimeoutSec: 1 } }
          ).limit(SCAN_CAP).toArray();
          const seen = new Set();
          const changed = [];
          for (const r of rows) {
            seen.add(r._id);
            const ent = track.get(r._id);
            if (!ent || ent.ver !== r._version) changed.push(r._id);
          }
          for (const id of Array.from(track.keys())) if (!seen.has(id)) track.delete(id);
          // 只有版本變了的房才拉 gameState 重算指紋
          for (let i = 0; i < changed.length; i += FETCH_BATCH) {
            const ids = changed.slice(i, i + FETCH_BATCH);
            const docs = await col.find(
              { _id: { $in: ids }, status: 'playing' },
              { projection: { _id: 1, _version: 1, updatedAt: 1, gameState: 1 } }
            ).toArray();
            for (const d of docs) {
              track.set(d._id, casualIdleTrack(track.get(d._id), {
                ver: d._version, fp: casualIdleFingerprint(d.gameState), updatedAt: d.updatedAt,
              }, Date.now()));
            }
          }
          const now = Date.now();
          let due = 0;
          for (const r of rows) {
            const ent = track.get(r._id);
            if (!ent || ent.ver !== r._version) continue;              // 這一輪中途又被寫了 ⇒ 下一輪再說
            if (!casualIdleDue(ent, r.idleTimeoutSec, now, GRACE_MS)) continue;
            due++;
            // 判負前再讀一次整間房：版本與指紋都必須還是同一份
            const room = await col.findOne(
              { _id: r._id },
              { projection: { _id: 1, gameState: 1, _version: 1, status: 1, idleTimeoutSec: 1 } }
            );
            if (!room || room.status !== 'playing' || room._version !== ent.ver) continue;
            const gs = room.gameState;
            if (!gs || gs.phase === 'game-over') continue;
            if (casualIdleFingerprint(gs) !== ent.fp) continue;
            const actor = currentActorSeat(gs);
            // -1（雙方都欠動作）/ null（判不出）→ 不判任何一方
            if (actor !== 0 && actor !== 1) continue;
            const sec = Math.min(300, Math.max(60, Number(room.idleTimeoutSec) || 180));
            const winSeat = (1 - actor);
            const nameOf = (i) => (gs.players && gs.players[i] && gs.players[i].name) || ('P' + (i + 1));
            const loserName = nameOf(actor), winnerName = nameOf(winSeat);
            const mins = Math.round(sec / 60 * 10) / 10;
            const reason = loserName + ' 閒置逾 ' + mins + ' 分鐘無動作，' + winnerName + ' 獲勝';
            const og = JSON.parse(JSON.stringify(gs));
            og.phase = 'game-over';
            og.winner = winSeat;
            og.winReason = reason;
            og.log = (Array.isArray(og.log) ? og.log : []).concat([
              { turn: og.turn, playerIndex: null, message: '⏰ ' + reason },
            ]);
            // ⚠⚠ 休閒房的版本欄位是 **_version**（不是 version，那是錦標賽 TROOMS 的欄位名）。
            //   client 的輪詢只在 `room._version !== lastVersion` 才回呼 ⇒ 一定要 bump，否則雙方都看不到結果，
            //   而且掛機者醒來時用舊 _version 的 PUT 會把 game-over 整包蓋回 playing。
            const wr = await col.updateOne(
              { _id: r._id, _version: ent.ver, status: 'playing' },
              { $set: { gameState: og, status: 'ended', _version: (ent.ver || 0) + 1, updatedAt: now } }
            );
            if (wr && wr.modifiedCount === 0) {                          // 樂觀鎖沒命中＝對方剛好動作了
              statCasMiss++;
              console.log('[casual-idle] ' + r._id + ' 判負前被寫入（樂觀鎖沒命中），下一輪重算');
              continue;
            }
            track.delete(r._id);
            statJudged++;
            console.log('[casual-idle] ' + r._id + ' → ' + reason);
          }
          if (++tickNo % STAT_EVERY === 0) {
            console.log('[casual-idle] stat rooms=' + rows.length + ' changed=' + changed.length + ' due=' + due
              + ' judged=' + statJudged + ' casMiss=' + statCasMiss + ' lockSkip=' + statLockSkip + '（最近 ' + STAT_EVERY + ' 輪）');
            statJudged = 0; statCasMiss = 0; statLockSkip = 0;
          }
        } catch (err) {
          console.warn('[casual-idle] sweep error:', (err && err.message) || err);
        } finally {
          if (runningSince === myRun) runningSince = 0;                // 只解自己的鎖（逾時後被接手的舊輪不可解新輪的鎖）
        }
      }
      console.log('[casual-idle] v1.1 已啟動：休閒房盤面無進度逾房主設定（60~300 秒）自動判負，每 30 秒掃一次');
      setTimeout(() => { sweepCasualIdle(); setInterval(sweepCasualIdle, TICK_MS); }, 20 * 1000);
    })();
    // <<< v147-casual-idle-progress

    // 強制 senderIdx/playerIdx = 自己 seat，防偽造替對手操作
    function normalizeAction(action, seat) {
      const a = Object.assign({}, action);
      if (Object.prototype.hasOwnProperty.call(a, 'senderIdx')) a.senderIdx = seat;
      if (a.type === 'TAKE_PRIZES') a.playerIdx = seat;
      if ((a.type === 'RESOLVE_SELECTION' || a.type === 'SEND_NEW_ACTIVE') && a.senderIdx == null) a.senderIdx = seat;
      return a;
    }
    // doc：{ _id, seats:[pid0,pid1], names:[n0,n1], decks:[e0,e1], gameState, version, updatedAt }
    function freshDoc(room) {
      return { _id: room, seats: [null, null], names: [null, null], decks: [null, null], gameState: null, version: 0, updatedAt: Date.now() };
    }
    async function maybeStartGame(room, doc) {
      if (doc.gameState) return doc;
      if (doc.seats[0] && doc.seats[1] && doc.decks[0] && doc.decks[1]) {
        let gs;
        try { gs = makeGame(doc.decks, doc.names); }
        catch (e) { throw new Error('建立對局失敗(牌組可能含未支援卡): ' + (e && e.message)); }
        const nv = (doc.version || 0) + 1;
        await TROOMS.updateOne({ _id: room }, { $set: { gameState: gs, version: nv, updatedAt: Date.now() } });
        doc.gameState = gs; doc.version = nv;
      }
      return doc;
    }

    // ── gzip 壓縮 ─────────────────────────────────────────────────────────────
    // v0.72 起:回應多為 JSON(盤面/大廳/聊天/房間),gzip 壓縮率 ~6-9×,大幅省頻寬。
    //   ①防呆:compression 套件未安裝→try/catch 略過,不影響服務(VM 需 npm install compression 才生效)。
    //   ②threshold 1KB:精簡回應(v0.68 unchanged、204、{ok:true})免壓,省 CPU。
    //   ③瀏覽器自動送 Accept-Encoding:gzip 並自動解壓,前端無需改。
    //   ④zlib 的壓縮是跑在 libuv threadpool、不是 event loop ⇒ 不會把 event loop 拖住。
    //
    // ⚠⚠⚠ v1.11(v6.178)真正的修正:**把 compression 搬到第一個路由之前**。
    //   v0.75 只修好了「載入」(ESM host 沒有 require),沒有修「順序」:
    //   oracle_admin_update.sh 把整段 patch 插在 `app.listen()` 之前,而休閒對戰的
    //   `/api/rooms`、`/api/rooms/:code`(含 PUT/DELETE/messages)全部是在 start() 裡、
    //   遠早於本段就 app.get/app.put 註冊完的。Express 依 **註冊順序** 逐層走 layer,
    //   掛在 stack 尾端的 compression 對這些路由永遠輪不到 —— 它們在更前面就把回應 end 掉了。
    //   ⇒ 佔全站 94% 流量的休閒對戰從頭到尾沒有 gzip:實測 /api/rooms/:CODE 26.9KB/req、
    //     /api/rooms 11.8KB/req,而有 gzip 的 /api/tournament/state 只有 1.9KB/req。
    //   修法:app.use 之後,把剛掛上的那個 layer 從 stack 尾端搬到 **第一個 route layer 之前**。
    //   ⚠ 為什麼是「第一個 route 之前」而不是 index 0:stack 最前面是 Express 自己的
    //     query / expressInit,接著才是 cors / express.json。expressInit 才會把 express 的
    //     request 原型(req.path 等)裝上去;插在它們之前會拿到還沒被 express 加工過的 req。
    //     插在第一個 app.get/app.post 之前,同時滿足「在所有路由之前」與「在內建 middleware 之後」。
    //   ⚠ 所以 filter 內一律用 req.originalUrl / req.url(原生 http 就有),**不准用 req.path**。
    //   ⚠ 搬不動(拿不到 stack、或找不到任何 route layer)就原樣留在尾端並 warn ——
    //     退化成 v0.75 行為(錦標賽有 gzip、休閒沒有),絕不因此讓服務起不來。
    //   ⚠ SSE 一律不壓(gzip 會緩衝,即時串流會被打死):
    //     ①Content-Type text/event-stream ②路徑以 /stream 結尾
    //       (/api/rooms/:code/stream、/api/rooms/:code/messages/stream)。
    //     兩條都要,因為 filter 是在寫 header 時才跑,不能只賭 Content-Type 一定已經設好。
    //   驗證:pm2 log 會有一行 `[tournament] gzip ... hoisted=true`;false 就是沒生效。
    // >>> PTCG-GZIP-HOIST-BLOCK-START  (守衛 test-v6178-rooms-gzip-hoist.mjs 會把這一段抽出來實跑)
    try {
      // v0.75 根因修:整段 patch 包在 import(...).then(async () => {}) 內 = ESM host,沒有 require。
      //   比照上方 TENG 載入:try require(CJS host) → catch 用 dynamic import(ESM host,default=compression 函式,含 .filter)。
      let _compression;
      try { _compression = require('compression'); }
      catch (_eReq) { _compression = (await import('compression')).default; }
      const _gzipMw = _compression({
        // v1.16(v6.216)①: 壓縮等級固定 1(zlib 最快檔)。不設時 zlib 預設 level 6,CPU 成本約為
        //   level 1 的 2~3 倍;而輪詢 JSON 這種高重複文本 level 1 仍有 ~5-7× 壓縮率(體積約 +15%)。
        //   尖峰 115 req/s 幾乎全是輪詢 ⇒ 整機壓縮 CPU 直接砍半以上,回應體積端玩家無感。
        level: 1,
        threshold: 1024,
        filter: (req, res) => {
          const _ct = String((res && res.getHeader && res.getHeader('Content-Type')) || '');
          if (_ct.includes('text/event-stream')) return false;
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _path = _url.split('?')[0];
          if (/\/stream$/.test(_path)) return false;
          return _compression.filter(req, res);
        },
      });
      app.use(_gzipMw);
      // 把剛掛上的 layer 搬到第一個 route layer 之前(Express 4 = app._router,Express 5 = app.router;
      // ⚠ Express 4 的 app.router 是會 throw 的 deprecated getter,所以一律先試 _router 且各自包 try)。
      let _stack = null;
      try { _stack = (app._router && app._router.stack) || null; } catch (_e1) { _stack = null; }
      if (!_stack) { try { _stack = (app.router && app.router.stack) || null; } catch (_e2) { _stack = null; } }
      let _hoisted = false, _firstRouteIdx = -1;
      if (Array.isArray(_stack)) {
        const _selfIdx = _stack.map((l) => (l && l.handle)).lastIndexOf(_gzipMw);
        _firstRouteIdx = _stack.findIndex((l) => !!(l && l.route));
        if (_selfIdx > 0 && _firstRouteIdx >= 0 && _firstRouteIdx < _selfIdx) {
          const _layer = _stack.splice(_selfIdx, 1)[0];
          _stack.splice(_firstRouteIdx, 0, _layer);
          _hoisted = true;
        }
      }
      console.log('[tournament] gzip compression enabled (v1.11) hoisted=' + _hoisted
        + ' firstRouteIdx=' + _firstRouteIdx
        + ' stackLen=' + (Array.isArray(_stack) ? _stack.length : -1));
      if (!_hoisted) {
        console.warn('[tournament] gzip 沒能搬到路由之前 —— /api/rooms/* 仍不會被壓縮(退化成 v0.75 行為)');
      }
    } catch (e) {
      console.warn('[tournament] gzip 啟用失敗,略過(不影響服務):', e && e.message);
    }
    // <<< PTCG-GZIP-HOIST-BLOCK-END

    // ── v1.16(v6.216)② 休閒對戰聊天輪詢增量化 ────────────────────────────────────────
    // 背景:休閒對戰聊天每 1.5s GET /api/rooms/:code/messages 抓全量 100 則,而絕大多數時間
    //   根本沒有新訊息(v6.178 實測休閒對戰佔全站 94% 流量)。
    // 作法:client(v6.216+)帶 ?since=<最後一則 createdAt(ms)>。本 middleware 只用
    //   findOne+projection 判斷「有沒有比 since 新的訊息」(比全量查詢+序列化便宜一個量級):
    //   - 沒有 → 直接回 204(零 body) ⇒ 聊天輪詢絕大多數請求由數 KB JSON 變成 204。
    //   - 有   → next() 交給既有端點回全量(格式/排序/limit 與舊行為逐字一致,前端合併零改動)。
    // ⚠ fail-open 三層:舊 client 不帶 since / since 解析不了 / middleware 內任何錯誤
    //   → 一律 next() 走既有全量端點,舊版聊天絕不會壞。
    // ⚠ 與 v1.11 gzip 同手法 hoist 到第一個 route layer 之前(既有 messages route 註冊在
    //   patch 之前,不搬永遠輪不到);搬不動就 warn 放棄(退化成全量,功能不受影響)。
    // ⚠ hoist 到 route 之前拿不到 express 的 req.query(那是 route 層才保證的)→自己 parse
    //   query string;路徑判斷用 req.originalUrl/req.url,不准用 req.path(v1.11 同一個雷)。
    // >>> PTCG-CHAT-SINCE-BLOCK-START  (守衛 test-v6216-peak-request-reduction.mjs 會把這一段抽出來實跑)
    try {
      const _chatSinceMw = async (req, res, next) => {
        try {
          if (String((req && req.method) || '').toUpperCase() !== 'GET') return next();
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _qi = _url.indexOf('?');
          const _path = _qi >= 0 ? _url.slice(0, _qi) : _url;
          const _m = /^\/api\/rooms\/([^\/]+)\/messages$/.exec(_path);
          if (!_m) return next();
          const _qs = _qi >= 0 ? _url.slice(_qi + 1) : '';
          let _sinceRaw = null;
          for (const _kv of _qs.split('&')) {
            if (_kv.indexOf('since=') === 0) { _sinceRaw = _kv.slice(6); break; }
          }
          if (_sinceRaw === null || _sinceRaw === '') return next(); // 舊 client 不帶 since → 全量(fail-open)
          const _since = Number(_sinceRaw);
          if (!Number.isFinite(_since) || _since < 0) return next(); // 解析不了 → 全量(fail-open)
          const _code = decodeURIComponent(_m[1]).toUpperCase();
          const _hasNew = await db.collection('messages').findOne(
            { roomCode: _code, createdAt: { $gt: _since } },
            { projection: { _id: 1 } },
          );
          if (_hasNew) return next();      // 有新訊息 → 既有端點回全量(格式不變)
          return res.status(204).end();    // 沒新訊息 → 204 零 body
        } catch (_e) { return next(); }    // 任何錯誤 → fail-open 全量
      };
      app.use(_chatSinceMw);
      let _cs = null;
      try { _cs = (app._router && app._router.stack) || null; } catch (_e1) { _cs = null; }
      if (!_cs) { try { _cs = (app.router && app.router.stack) || null; } catch (_e2) { _cs = null; } }
      let _csHoisted = false;
      if (Array.isArray(_cs)) {
        const _mi = _cs.map((l) => (l && l.handle)).lastIndexOf(_chatSinceMw);
        const _fr = _cs.findIndex((l) => !!(l && l.route));
        if (_mi > 0 && _fr >= 0 && _fr < _mi) {
          const _ly = _cs.splice(_mi, 1)[0];
          _cs.splice(_fr, 0, _ly);
          _csHoisted = true;
        }
      }
      console.log('[rooms] chat since-204 middleware (v1.16) hoisted=' + _csHoisted);
      if (!_csHoisted) {
        console.warn('[rooms] chat since-204 沒能搬到路由之前 —— 聊天維持全量(功能不受影響)');
      }
    } catch (e) {
      console.warn('[rooms] chat since-204 啟用失敗,略過(不影響服務):', e && e.message);
    }
    // <<< PTCG-CHAT-SINCE-BLOCK-END

    // ── v1.17(v6.217)① 休閒大廳列表:合併兩支輪詢+內容未變回 204 ────────────────
    // 背景:大廳頁每 2 秒打兩支 GET /api/rooms?status=lobby / ?status=playing(v6.178 實測
    //   11.8KB/req 級),而列表「對玩家有意義的內容」變動頻率遠低於 2 秒。
    // 作法:client(v6.217+)改打一支 GET /api/rooms?status=lobby,playing[&h=<上次 digest>]。
    //   核心端點會把 'lobby,playing' 當字面值查 ⇒ 必回空陣列,所以這個 query 形狀可以安全
    //   當「新協定哨兵」。本 middleware 攔下它,用 $in 一次查兩種狀態(與核心端點同一份
    //   projection:剔除 seats.deckEntries 與 gameState、limit/sort 同款),算「顯示內容 digest」:
    //   - client 帶的 h 與 digest 相同 → 204(零 body) ⇒ 大廳輪詢絕大多數請求零位元組。
    //   - 不同(或沒帶 h)→ 200 {rooms, combined:true, h}。⚠ combined:true 是 client 用來分辨
    //     「新伺服器合併回應」與「舊伺服器把 'lobby,playing' 當字面值回的空列表」的哨兵,
    //     拿掉它 client 會誤判成不支援而退回兩支舊輪詢(功能沒壞,減量歸零)。
    // ⭐ digest 的方向性(fail-safe):**全欄位都算**(鍵排序後 stringify),只剔除「已知高頻
    //   噪音欄位」——updatedAt/_version(每次心跳與盤面寫入都 bump)與對局內協商欄位
    //   (undoRequest/rematchReady/restartProposed* 等,大廳列表不顯示)。
    //   ⚠ lobby 房的 heartbeats **必須保留**:前端 isLobbyHostDead 靠它把死房從列表移走,
    //     剔了會讓「房主其實還活著」的房被 client 端的舊心跳快照誤判成死房而消失;
    //     playing 房的 heartbeats 剔除(列表顯示用不到,卻每 60 秒 bump 一次)。
    //   漏剔噪音欄位的後果只是「多回幾次 200」(=退化成現狀),永遠不會讓玩家看到過期列表。
    // ⚠ fail-open:非這個 query 形狀/沒帶 Authorization(讓核心 requireAuth 回 401)/任何
    //   錯誤 → 一律 next() 走核心端點;舊 client 的單一 status 輪詢完全不受影響。
    // ⚠ hoist 同 v1.11/v1.16 手法(核心 /api/rooms route 註冊在本 patch 之前,不搬永遠輪
    //   不到);搬不動就 warn 放棄——client 收不到 combined:true 會自動退回兩支舊輪詢。
    // pm2 log 驗證行:`[rooms] combined-list middleware (v1.17) hoisted=true`
    // >>> PTCG-ROOMS-COMBINED-BLOCK-START  (守衛 test-v6217-lobby-combined-and-alert.mjs 會把這一段抽出來實跑)
    try {
      // 大廳列表顯示不需要的「對局內高頻/協商欄位」——digest 一律剔除(⚠ heartbeats 另有
      // lobby/playing 分流,不在此清單)。漏剔=多回 200(現狀);多剔=可能回 stale 列表,禁。
      const _ROOMS_DIGEST_NOISE = ['updatedAt', '_version', 'gameState', 'undoRequest', 'lastUndoApplyAt',
        'rematchReady', 'restartProposed', 'restartProposedAt', 'restartProposalCount', 'restartRejectedAt',
        'returnRoomProposed', 'returnRoomProposedAt', 'returnRoomRejectedAt'];
      // 純函式:列表 → digest 字串(FNV-1a 雙 32bit,零依賴——本檔跑在 ESM host,沒有 require('crypto'))。
      // 碰撞的後果只是「內容變了卻回了一次 204」,而內容再變 digest 就再變,下一發即自癒。
      const _roomsListDigest = (rooms) => {
        let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0;
        const mix = (s) => {
          for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
            h2 = Math.imul(h2 ^ ((c + 131) & 0xffff), 16777619) >>> 0;
          }
        };
        for (const r of (rooms || [])) {
          const t = {};
          for (const k of Object.keys(r || {}).sort()) {
            if (_ROOMS_DIGEST_NOISE.indexOf(k) >= 0) continue;
            if (k === 'heartbeats' && r.status !== 'lobby') continue;  // playing 房心跳=噪音;lobby 房心跳=死房判定資料
            t[k] = r[k];
          }
          mix(JSON.stringify(t) || ''); mix('|');
        }
        return h1.toString(16) + '-' + h2.toString(16) + '-' + (rooms ? rooms.length : 0);
      };
      // v1.20(v6.220):seats[].email 不下發給玩家端(詳見下方 PTCG-ROOMS-OUT 區塊)。
      //   本 middleware 直接回應、輪不到 rooms-out 的 res.json 包裝,所以自帶同款剝除;
      //   digest 仍以未剝除的原 doc 計算(email 不隨時間變動,不影響 204 判定)。
      const _stripSeatEmails17 = (room) => {
        if (!room || typeof room !== 'object' || !Array.isArray(room.seats)) return room;
        let _has = false;
        for (const s of room.seats) { if (s && typeof s === 'object' && s.email != null) { _has = true; break; } }
        if (!_has) return room;
        return { ...room, seats: room.seats.map((s) => (s && typeof s === 'object' && s.email != null) ? { ...s, email: null } : s) };
      };
      // >>> v154-rooms-inflight
      // ⭐server v1.54（全站 audit 2026-10-03）：大廳列表的查詢對**所有人都一樣**，原本每個請求各查一次 DB、
      //   各解 100 間房的 BSON、各算一次 digest、各剝一次 email。改成「同時抵達的請求共用同一次查詢」
      //   （in-flight 合併，不加任何 TTL 快取 ⇒ 結果不會比原本舊；查完就丟，下一個請求重新查）。
      //   ⚠ 失敗時這一批都拿到同一個錯誤 ⇒ 照原本的 catch → next() 走核心端點（fail-open 不變）。
      let _roomsCombinedInflight = null;
      const _roomsCombinedShared = () => {
        if (_roomsCombinedInflight) return _roomsCombinedInflight;
        _roomsCombinedInflight = (async () => {
          const _rooms = await db.collection('rooms')
            .find({ status: { $in: ['lobby', 'playing'] } }, { projection: { 'seats.deckEntries': 0, gameState: 0 } })
            .limit(100).sort({ updatedAt: -1 }).toArray();
          return { dg: _roomsListDigest(_rooms), rooms: _rooms.map(_stripSeatEmails17) };
        })();
        _roomsCombinedInflight.then(() => { _roomsCombinedInflight = null; }, () => { _roomsCombinedInflight = null; });
        return _roomsCombinedInflight;
      };
      // <<< v154-rooms-inflight
      const _roomsCombinedMw = async (req, res, next) => {
        try {
          if (String((req && req.method) || '').toUpperCase() !== 'GET') return next();
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _qi = _url.indexOf('?');
          const _path = _qi >= 0 ? _url.slice(0, _qi) : _url;
          if (_path !== '/api/rooms') return next();
          const _qs = _qi >= 0 ? _url.slice(_qi + 1) : '';
          let _status = null, _h = null;
          for (const _kv of _qs.split('&')) {
            if (_kv.indexOf('status=') === 0) _status = decodeURIComponent(_kv.slice(7));
            else if (_kv.indexOf('h=') === 0) _h = decodeURIComponent(_kv.slice(2));
          }
          if (_status !== 'lobby,playing') return next();  // 舊 client 的單一 status → 核心端點(fail-open)
          // 沒帶 token → 交給核心 requireAuth 回 401(本 middleware 不自己驗簽:大廳列表本來就
          // 對所有匿名登入者開放,這裡只擋「連 header 都沒有」的裸請求,語義與核心端點一致)。
          const _auth = String((req && req.headers && req.headers.authorization) || '');
          if (_auth.indexOf('Bearer ') !== 0) return next();
          const { dg: _dg, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight
          if (_h && _h === _dg) return res.status(204).end();  // 內容沒變 → 零 body
          return res.status(200).json({ rooms: _out, combined: true, h: _dg });
        } catch (_e) { return next(); }  // 任何錯誤 → fail-open 走核心端點
      };
      app.use(_roomsCombinedMw);
      let _rc = null;
      try { _rc = (app._router && app._router.stack) || null; } catch (_e1) { _rc = null; }
      if (!_rc) { try { _rc = (app.router && app.router.stack) || null; } catch (_e2) { _rc = null; } }
      let _rcHoisted = false;
      if (Array.isArray(_rc)) {
        const _mi = _rc.map((l) => (l && l.handle)).lastIndexOf(_roomsCombinedMw);
        const _fr = _rc.findIndex((l) => !!(l && l.route));
        if (_mi > 0 && _fr >= 0 && _fr < _mi) {
          const _ly = _rc.splice(_mi, 1)[0];
          _rc.splice(_fr, 0, _ly);
          _rcHoisted = true;
        }
      }
      console.log('[rooms] combined-list middleware (v1.17) hoisted=' + _rcHoisted);
      if (!_rcHoisted) {
        console.warn('[rooms] combined-list 沒能搬到路由之前 —— client 會自動退回兩支舊輪詢(功能不受影響)');
      }
    } catch (e) {
      console.warn('[rooms] combined-list 啟用失敗,略過(不影響服務):', e && e.message);
    }
    // <<< PTCG-ROOMS-COMBINED-BLOCK-END

    // ── v1.20(v6.220) 休閒房間回應出口統一轉換:log 增量下發 + seats[].email 剝除 ──────
    // 【減量】GET /api/rooms/:code?logSince=<n>&logh=<前綴鏈雜湊>:
    //   gameState.log 佔房間 doc ~60% 且隨對局線性成長,輪詢絕大多數回應的 log 前綴與
    //   client 已有的逐字相同。伺服器對自己 log 的前 n 則算同一鏈雜湊,**相同才**把 log
    //   換成 log.slice(n) 並附 logDelta{since,total,fh}(fh=完整 log 鏈雜湊,client 重組後複驗)。
    //   fail-open 全表:舊 client 不帶參數/解析不了/n 超界(悔棋)/前綴雜湊不同(等長但內容不同)/
    //   gameState 或 log 缺席/任何例外 → 一律回全量,行為與 v6.219 逐字相同。
    // 【隱私】GET /api/rooms/:code、GET /api/rooms、PUT /api/rooms/:code 的回應把 seats[].email
    //   置為 null(DB 內保留;/api/admin/* 不經此層)。配套:PUT 寫入前把 DB 既有 email 回填進
    //   incoming seats(client 是 GET 整包→改→PUT 整包,不回填會把 DB 的 email 洗光)。
    // ⚠ 做法是包裝 res.json(不自己查 DB、不自己驗身分):auth/404/?since=ver 的 204 全部留在
    //   核心端點;本層只轉換「已經要送出去的 body」,轉換途中任何例外 → 原 body 原樣送出。
    // ⚠ hoist 同 v1.11/v1.16/v1.17;req.query 在 route 層之前不可用 → 自己 parse query string;
    //   路徑判斷用 req.originalUrl/req.url,不准用 req.path。
    // ⚠ 兩支 mw 有任一沒 hoist 成功 → _roomsOutActive 維持 false,兩支都自動停用(單純 next()),
    //   避免「GET 已剝 email 但 PUT 沒回填」的半套狀態把 DB 的 email 洗掉。
    // pm2 log 驗證行:`[rooms] rooms-out transform middleware (v1.20) hoisted=true`
    // >>> PTCG-ROOMS-OUT-BLOCK-START  (守衛 test-v6220-log-delta-and-email-privacy.mjs 會把這一段抽出來實跑)
    try {
      let _roomsOutActive = false;  // 兩支 mw 都 hoist 成功才啟用(見上方 ⚠)
      // 純函式:seats[].email → null(shallow copy,不動原 doc;完全沒 email 就原物回傳)
      const _stripSeatEmails = (room) => {
        if (!room || typeof room !== 'object' || !Array.isArray(room.seats)) return room;
        let _has = false;
        for (const s of room.seats) { if (s && typeof s === 'object' && s.email != null) { _has = true; break; } }
        if (!_has) return room;
        return { ...room, seats: room.seats.map((s) => (s && typeof s === 'object' && s.email != null) ? { ...s, email: null } : s) };
      };
      // 純函式:log 前 n 則的鏈雜湊(FNV-1a 雙 32bit;每則 JSON.stringify 逐字元累積、每則之後
      // 混入分隔符)。⚠ 與 client 端 oracle-client.ts 的 logChainHash **逐字元同演算法**,
      // 守衛用同一份資料實跑兩端比對輸出;JSON round-trip(stringify→parse→stringify)保序保值,
      // 所以兩端對同一份 log 必得同雜湊,差一個字元就整包退回全量。
      // >>> v154-log-chain-resume
      // ⭐server v1.54（全站 audit 2026-10-03）：鏈雜湊改成「可以從中間狀態接著算」。
      //   原本增量判斷先算 _logChainHash(log, logSince)、相符後再從頭算一次 _logChainHash(log, log.length)
      //   ⇒ 前 logSince 則被 JSON.stringify＋逐字雜湊兩遍。FNV 鏈是累加的，第二遍完全是第一遍的延伸，
      //   改成接著第一遍的狀態算剩下的幾則 ⇒ 輸出逐位元相同、CPU 少一半。
      const _logChainRun = (log, from, to, st) => {
        let h1 = st.h1, h2 = st.h2;
        for (let i = from; i < to; i++) {
          const s = JSON.stringify(log[i]) ?? 'null';
          for (let j = 0; j < s.length; j++) {
            const c = s.charCodeAt(j);
            h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
            h2 = Math.imul(h2 ^ ((c + 131) & 0xffff), 16777619) >>> 0;
          }
          h1 = Math.imul(h1 ^ 10, 16777619) >>> 0;
          h2 = Math.imul(h2 ^ 10, 16777619) >>> 0;
        }
        return { h1, h2 };
      };
      const _logChainFmt = (st, n) => st.h1.toString(16) + '-' + st.h2.toString(16) + '-' + n;
      // <<< v154-log-chain-resume
      const _logChainHash = (log, n) => _logChainFmt(_logChainRun(log, 0, n, { h1: 0x811c9dc5 >>> 0, h2: 0xcbf29ce4 >>> 0 }), n);
      // 純函式:對「即將送出的 body」做轉換。任何路徑都回傳完整合法 body;
      // 增量條件不滿足=只剝 email、log 原樣全量。
      const _transformRoomsBody = (body, kind, logSince, logh) => {
        if (!body || typeof body !== 'object') return body;
        if (kind === 'list') {
          if (!Array.isArray(body.rooms)) return body;
          return { ...body, rooms: body.rooms.map(_stripSeatEmails) };
        }
        if (!body.room || typeof body.room !== 'object') return body;
        let room = _stripSeatEmails(body.room);
        let delta = null;
        if (kind === 'get' && logSince !== null && typeof logh === 'string' && logh !== '') {
          const gs = room.gameState;
          const log = gs && Array.isArray(gs.log) ? gs.log : null;
          const _st0 = (log && Number.isInteger(logSince) && logSince > 0 && logSince <= log.length) ? _logChainRun(log, 0, logSince, { h1: 0x811c9dc5 >>> 0, h2: 0xcbf29ce4 >>> 0 }) : null;   // ⭐v1.54 見 v154-log-chain-resume
          if (_st0 && _logChainFmt(_st0, logSince) === logh) {
            delta = { since: logSince, total: log.length, fh: _logChainFmt(_logChainRun(log, logSince, log.length, _st0), log.length) };
            room = { ...room, gameState: { ...gs, log: log.slice(logSince) } };
          }
        }
        return delta ? { ...body, room, logDelta: delta } : { ...body, room };
      };
      const _roomsOutMw = (req, res, next) => {
        try {
          if (!_roomsOutActive) return next();
          const _method = String((req && req.method) || '').toUpperCase();
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _qi = _url.indexOf('?');
          const _path = _qi >= 0 ? _url.slice(0, _qi) : _url;
          let _kind = null;
          if (_path === '/api/rooms' && _method === 'GET') _kind = 'list';
          else if (/^\/api\/rooms\/[^\/]+$/.test(_path)) {
            if (_method === 'GET') _kind = 'get';
            else if (_method === 'PUT') _kind = 'put';
          }
          if (!_kind) return next();
          let _logSince = null, _logh = null;
          if (_kind === 'get' && _qi >= 0) {
            for (const _kv of _url.slice(_qi + 1).split('&')) {
              if (_kv.indexOf('logSince=') === 0) { const _v = Number(_kv.slice(9)); _logSince = Number.isFinite(_v) ? Math.floor(_v) : null; }
              else if (_kv.indexOf('logh=') === 0) { try { _logh = decodeURIComponent(_kv.slice(5)); } catch (_e) { _logh = null; } }
            }
          }
          const _origJson = res.json.bind(res);
          res.json = (body) => {
            let _out = body;
            try { _out = _transformRoomsBody(body, _kind, _logSince, _logh); }
            catch (_e) { _out = body; }   // 轉換失敗 → 原 body 全量送出(fail-open)
            return _origJson(_out);
          };
          return next();
        } catch (_e) { return next(); }
      };
      // PUT 寫入前回填 email(見上方【隱私】配套)。incoming seat 有 uid、沒帶 email,且 DB 同
      // 座位是同一個 uid 且有 email → 回填;uid 不同(換人/離座/清位)一律不回填。
      const _roomsPutKeepEmailMw = async (req, res, next) => {
        try {
          if (!_roomsOutActive) return next();
          if (String((req && req.method) || '').toUpperCase() !== 'PUT') return next();
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _path = (_url.indexOf('?') >= 0 ? _url.slice(0, _url.indexOf('?')) : _url);
          const _m = /^\/api\/rooms\/([^\/]+)$/.exec(_path);
          if (!_m) return next();
          const _seats = req.body && req.body.data && Array.isArray(req.body.data.seats) ? req.body.data.seats : null;
          if (!_seats) return next();
          let _need = false;
          for (const s of _seats) { if (s && typeof s === 'object' && s.uid && s.email == null) { _need = true; break; } }
          if (!_need) return next();
          const _code = decodeURIComponent(_m[1]).toUpperCase();
          const _cur = await db.collection('rooms').findOne({ _id: _code }, { projection: { 'seats.uid': 1, 'seats.email': 1 } });
          const _old = _cur && Array.isArray(_cur.seats) ? _cur.seats : [];
          for (let i = 0; i < _seats.length; i++) {
            const s = _seats[i], o = _old[i];
            if (s && typeof s === 'object' && s.uid && s.email == null && o && o.uid === s.uid && o.email != null) {
              s.email = o.email;
            }
          }
          return next();
        } catch (_e) { return next(); }   // 回填失敗 → 照常寫入(絕不擋對戰)
      };
      app.use(_roomsOutMw);
      app.use(_roomsPutKeepEmailMw);
      let _ro = null;
      try { _ro = (app._router && app._router.stack) || null; } catch (_e1) { _ro = null; }
      if (!_ro) { try { _ro = (app.router && app.router.stack) || null; } catch (_e2) { _ro = null; } }
      let _roHoisted = 0;
      if (Array.isArray(_ro)) {
        for (const _h of [_roomsOutMw, _roomsPutKeepEmailMw]) {
          const _mi = _ro.map((l) => (l && l.handle)).lastIndexOf(_h);
          const _fr = _ro.findIndex((l) => !!(l && l.route));
          if (_mi > 0 && _fr >= 0 && _fr < _mi) {
            const _ly = _ro.splice(_mi, 1)[0];
            _ro.splice(_fr, 0, _ly);
            _roHoisted++;
          }
        }
      }
      _roomsOutActive = (_roHoisted === 2);
      console.log('[rooms] rooms-out transform middleware (v1.20) hoisted=' + _roomsOutActive);
      if (!_roomsOutActive) {
        console.warn('[rooms] rooms-out 沒能搬到路由之前 —— 兩支一起停用:回應維持全量且 email 照舊(功能不受影響)');
      }
    } catch (e) {
      console.warn('[rooms] rooms-out 啟用失敗,略過(不影響服務):', e && e.message);
    }
    // <<< PTCG-ROOMS-OUT-BLOCK-END

    // ── v1.29(v6.268) 休閒 PUT 上行增量【伺服器端先行;client 下一版才會送】──────────────
    // 背景:v6.245/v6.246 定案「尖峰卡頓慢在**玩家上行**」(nginx 實錄 86.954s 的 409 PUT
    //   request_length=48285;408+upstream=- 的請求根本沒送達 node)。下行 v6.220 已增量化,
    //   上行仍是每次整包 30~48KB。v6.264 沙盒對 1,690 次真實推送重放實測:
    //   兩層欄位 patch + log 只送 append => p50 30.0KB->1.5KB、p90 46.9KB->4.5KB(省 93~96%)。
    // 信任模型不變:伺服器把 patch 套在「DB 現 doc 的 client 視角」上重建**全量**,
    //   以 canonical hash(遞迴排序鍵,免疫 BSON/JS 鍵序漂移)複驗後,把 req.body 改寫成
    //   與舊 client 全量 PUT **同形**的 { data, expectedVersion },原樣交給既有核心 PUT
    //   (CAS/_version bump/長輪詢/回應格式全不動)。**落庫仍是全量 doc,形狀不變。**
    // 協定(client v6.269+ 才會送;本版玩家完全無感):
    //   PUT body = { patchProto:1, expectedVersion:<n>, fullHash:'h1-h2',
    //                patch:{ set:{ '<top>' 或 '<top>.<sub>': 值 }, del:[路徑...], logAppend:[...] } }
    //   回應三態:
    //     版本不符 -> 409 { conflict:true, currentVersion, deltaReject:1, deltaReason:'version' }
    //               (刻意**不回 room** -- 免得繞過 v1.20 的 email 剝除;client 重新 GET 再送全量)
    //     hash 不符/格式不對/停用/任何例外 -> 422 { deltaReject:1, deltaReason:'hash'|'bad-patch'|'disabled'|'error' }
    //     正常 -> 改寫 req.body 後 next() => 核心 PUT 的既有回應 { ok, version, room }
    //   GET /api/rooms/:code 的 { room } 回應加哨兵 deltaPut:1。
    //   ⭐ 伺服器端 kill switch:把下面 _DELTA_PUT_ENABLED 改 false 重佈 => 哨兵消失、
    //   全站 client 自動回全量;殘留的在途 patch PUT 也由本層回 422 deltaReject,
    //   **絕不會流進核心 PUT**(那會變成 400 missing data)。
    // 基底=「client 視角」而不是裸 DB doc:client 看到的 room 是 res.json 序列化 + v1.20
    //   email 剝除後的樣子 => 基底 = JSON round-trip(_dpStripSeatEmails(doc))。重建成功後
    //   再按 v1.20 _roomsPutKeepEmailMw 的同款規則把 email 從 DB doc 回填(同 uid 才回填);
    //   不做回填的話 delta PUT 會把 DB 的 email 洗成 null(v1.20 那支回填 mw 排在本層之前,
    //   看到的還是 patchProto body、幫不上忙)。
    //   ⚠ client 端(下一版)的 fullHash 必須對 JSON.parse(JSON.stringify(newData)) 計算,
    //     與伺服器的 JSON 視角定義一致(undefined 欄位被丟掉、Date 變字串)。
    // fail-open 全表:沒帶 patchProto -> 原樣 next()(舊 client 的 body 逐位元不變);
    //   路徑不匹配(含 /api/tournament/*) -> 原樣 next();帶 patchProto 但任何一步失敗
    //   -> deltaReject(client 改送全量,行為退回 v6.267)。
    // 事件迴圈:套用+雜湊是純 CPU,有三道上限(patch 條數/遞迴深度/雜湊字元數),
    //   超限一律 deltaReject;p99 實測見守衛 test-v6268-delta-put-server.mjs 的 perf 節。
    // >>> PTCG-DELTA-PUT-BLOCK-START  (守衛 test-v6268-delta-put-server.mjs 會把這一段抽出來實跑)
    try {
      const _DELTA_PUT_ENABLED = true;   // ⭐ kill switch:改 false 重佈=全站自動回全量
      const _DP_MAX_SET = 256, _DP_MAX_DEL = 256, _DP_MAX_LOGAPPEND = 512;   // patch 條數上限
      const _DP_MAX_MIX = 1000000;       // canonical hash 工作量上限(字元數;實測 48KB doc 約 5 萬字元)
      const _DP_MAX_DEPTH = 32;          // 遞迴深度上限
      const _dpBadSeg = (s) => (typeof s !== 'string' || s === '' || s.length > 256
        || s === '__proto__' || s === 'constructor' || s === 'prototype');
      // ⭐v1.34(v6.278) 深路徑:段數上限與「總長度」上限(先擋長度才 split,免得惡意超長字串先配置記憶體)。
      //   合法路徑的長度上界 = 8 段 × 256 字元 + 7 個點 = 2055 ⇒ 2100 對**任何合法路徑**都不會誤擋,
      //   對 v1.29 的兩層路徑更是遠遠寬鬆(上界 513)⇒ 舊 client 行為零改變。
      const _DP_MAX_PATH_SEGS = 8, _DP_MAX_PATH_LEN = 2100;
      // ⭐v1.34 陣列索引判定:必須是**規範的**十進位非負整數字串。
      //   拒:'' / '-1' / '+1' / '1.5' / '1e3' / ' 1' / '01'(前導 0) / 超過 9 位數 / 非數字字元。
      //   回傳 -1 表示「不是合法索引」(呼叫端一律 throw ⇒ deltaReject 退全量)。
      const _dpArrIdx = (s) => {
        if (typeof s !== 'string' || s.length === 0 || s.length > 9) return -1;
        for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c < 48 || c > 57) return -1; }
        if (s.length > 1 && s.charCodeAt(0) === 48) return -1;   // '01' / '007' 一律拒(非規範形式)
        return Number(s);
      };
      // 純函式:seats[].email -> null(與 v1.20 _stripSeatEmails 同款;算 client 視角基底用)
      const _dpStripSeatEmails = (room) => {
        if (!room || typeof room !== 'object' || !Array.isArray(room.seats)) return room;
        let _has = false;
        for (const s of room.seats) { if (s && typeof s === 'object' && s.email != null) { _has = true; break; } }
        if (!_has) return room;
        return { ...room, seats: room.seats.map((s) => (s && typeof s === 'object' && s.email != null) ? { ...s, email: null } : s) };
      };
      // 純函式:canonical hash(FNV-1a 雙 32bit)。物件鍵**遞迴排序**後才餵進雜湊 =>
      //   MongoDB 回傳的鍵序(BSON 插入序)與 client 端物件鍵序不同也得同雜湊;陣列保序。
      //   超過 _DP_MAX_MIX 字元或 _DP_MAX_DEPTH 層 -> throw(呼叫端接住回 deltaReject)。
      const _dpCanonHash = (v) => {
        let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0, n = 0;
        const mix = (s) => {
          n += s.length;
          if (n > _DP_MAX_MIX) throw new Error('dp-hash-too-big');
          for (let i = 0; i < s.length; i++) {
            const c = s.charCodeAt(i);
            h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
            h2 = Math.imul(h2 ^ ((c + 131) & 0xffff), 16777619) >>> 0;
          }
        };
        const ser = (x, d) => {
          if (d > _DP_MAX_DEPTH) throw new Error('dp-hash-too-deep');
          if (x === null || x === undefined) { mix('n'); return; }
          const t = typeof x;
          if (t === 'boolean') { mix(x ? 't' : 'f'); return; }
          if (t === 'number') { mix(Number.isFinite(x) ? 'd' + String(x) : 'n'); return; }
          if (t === 'string') { mix('s' + JSON.stringify(x)); return; }
          if (Array.isArray(x)) { mix('['); for (const it of x) { ser(it, d + 1); mix(','); } mix(']'); return; }
          if (t === 'object') {
            const ks = Object.keys(x).sort();
            mix('{');
            for (const k of ks) {
              if (x[k] === undefined) continue;   // JSON.stringify 會丟掉 undefined 欄位 => 兩端視角一致
              mix(JSON.stringify(k) + ':'); ser(x[k], d + 1); mix(',');
            }
            mix('}');
            return;
          }
          mix('n');   // function/symbol 等不該出現的型別 -> 當 null(JSON 視角)
        };
        ser(v, 0);
        return h1.toString(16) + '-' + h2.toString(16);
      };
      // 純函式:把 patch 套在 base 上(就地改;base 必須是私有 clone)。
      //   ⭐v1.34(v6.278):路徑由「最多兩層」放寬到最多 _DP_MAX_PATH_SEGS(8)段,並支援**陣列索引**
      //   (gameState.players.0.hand / gameState.players.1.active.damage)。
      //   ⚠⚠ **向後相容是硬約束**:segs<=2 的分支與 v1.29 **逐字相同**(連 undefined/null 自動建物件
      //   這個舊語義都保留),舊 client(v6.270~v6.277)的 patch 因此逐位元不變。
      //   深路徑(segs>=3)才走新的走訪器,規則全部 fail-closed —— 任何一條不符一律 throw,
      //   呼叫端回 deltaReject,client 改送全量(=今天已在線上跑的路徑,絕不會比 BASE 更糟)。
      const _dpApplyPatch = (base, patch) => {
        const set = patch && typeof patch === 'object' ? patch.set : null;
        const del = patch && typeof patch === 'object' ? patch.del : null;
        const logAppend = patch && typeof patch === 'object' ? patch.logAppend : null;
        if (set != null && (typeof set !== 'object' || Array.isArray(set))) throw new Error('dp-bad-set');
        if (del != null && !Array.isArray(del)) throw new Error('dp-bad-del');
        if (logAppend != null && !Array.isArray(logAppend)) throw new Error('dp-bad-logappend');
        const delArr = del || [], setKeys = set ? Object.keys(set) : [], appendArr = logAppend || [];
        if (setKeys.length > _DP_MAX_SET || delArr.length > _DP_MAX_DEL || appendArr.length > _DP_MAX_LOGAPPEND) throw new Error('dp-too-many');
        const splitPath = (p) => {
          if (typeof p !== 'string') throw new Error('dp-bad-path');
          if (p.length > _DP_MAX_PATH_LEN) throw new Error('dp-bad-path');   // 先擋長度再 split
          const segs = p.split('.');
          if (segs.length > _DP_MAX_PATH_SEGS) throw new Error('dp-bad-path');
          // _dpBadSeg 已擋 ''/超長/__proto__/constructor/prototype;split 後每段必無 '.'
          for (const s of segs) { if (_dpBadSeg(s)) throw new Error('dp-bad-path'); }
          return segs;
        };
        // ⭐v1.34 走到「最後一段的父節點」。六道防護的①②在這裡:
        //   ①中間節點**必須已經存在**且是物件或陣列 —— 絕不自動建(自動建=憑空生出盤面);
        //   ②父節點是陣列時 segment 必須是規範非負整數字串且 < 既有長度(禁擴張、禁 sparse)。
        const _dpParentOf = (root, segs) => {
          let cur = root;
          for (let i = 0; i < segs.length - 1; i++) {
            const s = segs[i];
            if (Array.isArray(cur)) {
              const idx = _dpArrIdx(s);
              if (idx < 0 || idx >= cur.length) throw new Error('dp-bad-index');
              cur = cur[idx];
            } else if (cur !== null && typeof cur === 'object') {
              // hasOwnProperty:絕不沿著原型鏈走(toString/valueOf 之類一律當「不存在」)
              if (!Object.prototype.hasOwnProperty.call(cur, s)) throw new Error('dp-missing-node');
              cur = cur[s];
            } else {
              throw new Error('dp-set-into-nonobject');
            }
            if (cur === null || typeof cur !== 'object') throw new Error('dp-set-into-nonobject');
          }
          return cur;
        };
        for (const p of delArr) {
          const segs = splitPath(p);
          if (segs.length === 1) { delete base[segs[0]]; continue; }
          if (segs.length === 2) {   // ⚠ 兩層:與 v1.29 逐字相同(含「父不是純物件就靜默略過」)
            const o = base[segs[0]];
            if (o && typeof o === 'object' && !Array.isArray(o)) delete o[segs[1]];
            continue;
          }
          const par = _dpParentOf(base, segs);
          // ④父節點是陣列時**禁止 del** —— delete arr[i] 會留一個洞(sparse array)
          if (Array.isArray(par)) throw new Error('dp-del-into-array');
          delete par[segs[segs.length - 1]];
        }
        for (const p of setKeys) {
          const segs = splitPath(p);
          if (segs.length === 1) { base[segs[0]] = set[p]; continue; }
          if (segs.length === 2) {   // ⚠ 兩層:與 v1.29 逐字相同(含 undefined/null 自動建物件的舊語義)
            let o = base[segs[0]];
            if (o === undefined || o === null) { o = {}; base[segs[0]] = o; }
            if (typeof o !== 'object' || Array.isArray(o)) throw new Error('dp-set-into-nonobject');
            o[segs[1]] = set[p];
            continue;
          }
          const par = _dpParentOf(base, segs);
          const last = segs[segs.length - 1];
          if (Array.isArray(par)) {
            // ③寫進陣列:索引必須合法且**在既有長度內** => 陣列不會變物件、不會 sparse、不會被擴張。
            //   長度真的要變(例如備戰加一隻)時,client 一律改送**整個陣列當一個值**
            //   (那是「對父物件的一次 set」,走的是上面的 par[last]=… 或兩層分支),不走這裡。
            const idx = _dpArrIdx(last);
            if (idx < 0 || idx >= par.length) throw new Error('dp-bad-index');
            par[idx] = set[p];
            continue;
          }
          par[last] = set[p];
        }
        if (appendArr.length > 0) {
          const gs = base.gameState;
          if (!gs || typeof gs !== 'object' || !Array.isArray(gs.log)) throw new Error('dp-no-log');
          gs.log = gs.log.concat(appendArr);
        }
        return base;
      };
      const _dpMw = async (req, res, next) => {
        try {
          const _method = String((req && req.method) || '').toUpperCase();
          const _url = String((req && (req.originalUrl || req.url)) || '');
          const _qi = _url.indexOf('?');
          const _path = _qi >= 0 ? _url.slice(0, _qi) : _url;
          const _m = /^\/api\/rooms\/([^\/]+)$/.exec(_path);
          if (!_m) return next();   // 含 /api/tournament/* 在內,一律原樣通過
          if (_method === 'GET') {
            // 哨兵:只在啟用時、且回應是 { room } 形狀時加(404/204/list 都不動)。
            // ⚠⚠ deltaPut **必須維持 1**:v6.270 client 的判斷是 `b.deltaPut === 1` 嚴格比較
            //   (src/lib/game/oracle-client.ts 的 _noteDeltaPutSentinel),改成 2 會讓
            //   v6.270~v6.277 全部靜默退回全量 = 上行位元組數倒退。深路徑另掛 deltaPutDeep:1,
            //   舊 client 對多出來的 key 完全無感(守衛抽它的判斷式實跑證明)。
            if (!_DELTA_PUT_ENABLED) return next();
            try {
              const _oj = res.json.bind(res);
              res.json = (body) => (body && typeof body === 'object' && body.room && typeof body.room === 'object')
                ? _oj({ ...body, deltaPut: 1, deltaPutDeep: 1 }) : _oj(body);
            } catch (_e) { /* 包不上就算了 => 沒有哨兵 = client 視同不支援(全量) */ }
            return next();
          }
          if (_method !== 'PUT') return next();
          const _b = req.body;
          if (!_b || typeof _b !== 'object' || _b.patchProto !== 1) return next();   // 舊 client:逐位元原樣通過
          // ── 從這裡起是 delta PUT:任何失敗都回 deltaReject,絕不流進核心 PUT ──
          if (!_DELTA_PUT_ENABLED) return res.status(422).json({ deltaReject: 1, deltaReason: 'disabled' });
          const _ev = _b.expectedVersion;
          if (!Number.isInteger(_ev) || _ev < 1) return res.status(422).json({ deltaReject: 1, deltaReason: 'bad-patch' });
          if (typeof _b.fullHash !== 'string' || !/^[0-9a-f]{1,8}-[0-9a-f]{1,8}$/.test(_b.fullHash)
              || !_b.patch || typeof _b.patch !== 'object') {
            return res.status(422).json({ deltaReject: 1, deltaReason: 'bad-patch' });
          }
          const _code = decodeURIComponent(_m[1]).toUpperCase();
          const _doc = await db.collection('rooms').findOne({ _id: _code });
          if (!_doc || _doc._version !== _ev) {
            return res.status(409).json({ conflict: true, currentVersion: _doc ? (_doc._version ?? null) : null, deltaReject: 1, deltaReason: 'version' });
          }
          // 基底=client 視角(JSON round-trip = res.json 的序列化基準;email 剝除同 v1.20)
          const _base = JSON.parse(JSON.stringify(_dpStripSeatEmails(_doc)));
          const _rebuilt = _dpApplyPatch(_base, _b.patch);
          if (_dpCanonHash(_rebuilt) !== _b.fullHash) {
            return res.status(422).json({ deltaReject: 1, deltaReason: 'hash' });
          }
          // email 回填(v1.20 _roomsPutKeepEmailMw 同款規則:同 uid 且 DB 有 email 才回填)
          if (Array.isArray(_rebuilt.seats) && Array.isArray(_doc.seats)) {
            for (let i = 0; i < _rebuilt.seats.length; i++) {
              const s = _rebuilt.seats[i], o = _doc.seats[i];
              if (s && typeof s === 'object' && s.uid && s.email == null && o && typeof o === 'object' && o.uid === s.uid && o.email != null) {
                s.email = o.email;
              }
            }
          }
          // 改寫成與舊 client 全量 PUT 同形,交給既有核心 PUT(CAS/_version bump/回應全不動)
          req.body = { data: _rebuilt, expectedVersion: _ev };
          return next();
        } catch (_e) {
          // fail-open:帶 patchProto 的一律 deltaReject(client 改送全量);其餘原樣通過
          try {
            if (req && req.body && typeof req.body === 'object' && req.body.patchProto === 1 && res && !res.headersSent) {
              return res.status(422).json({ deltaReject: 1, deltaReason: 'error' });
            }
          } catch (_e2) { /* fallthrough */ }
          return next();
        }
      };
      app.use(_dpMw);
      // hoist 到第一個 route layer 之前(同 v1.11/v1.16/v1.17/v1.20 的成熟手法;
      // 核心 /api/rooms 路由註冊在本 patch 之前,不搬永遠輪不到)
      let _dps = null;
      try { _dps = (app._router && app._router.stack) || null; } catch (_e1) { _dps = null; }
      if (!_dps) { try { _dps = (app.router && app.router.stack) || null; } catch (_e2) { _dps = null; } }
      let _dpHoisted = false;
      if (Array.isArray(_dps)) {
        const _mi = _dps.map((l) => (l && l.handle)).lastIndexOf(_dpMw);
        const _fr = _dps.findIndex((l) => !!(l && l.route));
        if (_mi > 0 && _fr >= 0 && _fr < _mi) {
          const _ly = _dps.splice(_mi, 1)[0];
          _dps.splice(_fr, 0, _ly);
          _dpHoisted = true;
        }
      }
      console.log('[rooms] delta-put middleware (v1.29) hoisted=' + _dpHoisted + ' enabled=' + _DELTA_PUT_ENABLED
        + ' deepSegs=' + _DP_MAX_PATH_SEGS);   // ⭐v1.34:前綴逐字保留(test-v6268 A1 靠它定位)
      if (!_dpHoisted) {
        console.warn('[rooms] delta-put 沒能搬到路由之前 -- 哨兵不會出現、殘留 patch PUT 會被核心端點 400(client 退回全量);服務不受影響');
      }
    } catch (e) {
      console.warn('[rooms] delta-put 啟用失敗,略過(不影響服務):', e && e.message);
    }
    // <<< PTCG-DELTA-PUT-BLOCK-END

    // >>> PTCG-FRIENDS-BLOCK-START  (守衛 test-v6282-friends-p0.mjs 會把這一段抽出來實跑)
    // ══ v1.36（v6.282）好友功能【P0：純伺服器端，玩家完全無感】═══════════════════════
    //   計劃書 docs/plan-friends-feature.md（站長已核准）。本版只上伺服器端：
    //   ① `friendships` collection（key＝兩個正規化 email 排序串接）＋ `playerIdentity`
    //      （email ↔ 最近 uid ↔ 最近暱稱；更新接點在 /api/match-result 的 enrich 段，零額外查詢）
    //   ② 六支端點 /api/friends/{list,request,accept,reject,remove,block,unblock}
    //   ③ kill switch friendsConfig.enabled（⚠ 預設 false）＋ admin GET/POST /api/friends/admin/config
    //      （⚠ 交辦原本寫 /api/tournament/admin/friendsconfig；但 test-v6272 ⑨／v6265／v6275 三把鎖以
    //        **第一支 /api/tournament 的 app.get 字面**當錦標賽區塊的起點（連註解裡的字面都算），放在那個
    //        字首下會把錨點往前挪、三把鎖全紅；用 app.route 繞字面又是在躲守衛 ⇒ 改掛 /api/friends 字首，
    //        gate 仍是 isTournAdmin）；關閉時端點回 503 且**不帶哨兵**（比照 v6.266）
    //   ④ 哨兵 friendsApi:1 ⇒ 下一版 client 靠它決定顯不顯示 UI
    //   ⚠⚠ 隱私最高優先：**所有回應一律不含 email**（只回暱稱、uid、fid）。
    //     用 email 加好友的人本來就知道那個 email，但在對戰中加的好友絕不該因此得知
    //     對方 email ⇒ 規則一致才安全。回應建構一律走白名單 _frPublic()。
    //   ⚠⚠ 絕不可拖累錦標賽（pm2 fork_mode 單 instance ⇒ 同一個 node 行程）：
    //     ・所有查詢走索引且有硬上限（{a:1,status:1}/{b:1,status:1}；playerIdentity 走 _id $in）
    //     ・唯一的逐筆迴圈（好友清單 ≤ 100＋待確認）仍掛中央 adminScanYield 每 200 筆讓路
    //     ・adminScanYield 在 firebase-admin 的 then-callback 內（另一個 closure）⇒ 走
    //       app.locals._adminScanYield、handler 執行時才取、取不到 fail-closed 回 503
    //       （v0.94／v1.01／v6.269 三次跨 IIFE 事故）
    //   ⚠ 本區塊位置在第一支 /api/tournament 的 app.get 之前 ⇒ 錦標賽區塊逐位元未動
    //     （test-v6272 ⑨／test-v6278 I1 兩把 sha256 鎖都不動）。
    //   ⚠ 同一個 closure 內可直接用的：tournIdentity（Firebase ID token 驗證）、isTournAdmin、
    //     TADMIN（firebase-admin；查無此帳號時的 Auth fallback，⚠ Auth 不是 Firestore，不吃讀取額度）。
    //   ⚠⚠ 站長裁定不可更動：key＝email／B 級在線狀態／解除＝真刪除／不推播／上限 100／
    //     錦標賽入口本版只要端點支援（{matchId}）／查無此帳號明講＋限流／零 Firebase 讀寫。
    //   ⚠ 站長裁定之外、本版自己補的兩個決定（見 docs/changelog-internal.md）：
    //     (a) status 多一個 `rejected`：被拒絕後 24 小時冷卻需要落地（記憶體會在重啟後消失），
    //         留一列 status=rejected+rejectedAt 是最省的做法；list 一律不回 rejected。
    //     (b) 對方已先送出邀請給我、我再送邀請給對方 ⇒ 直接成立（雙方都要 ⇒ 沒有理由再等一次確認）。
    //   ══ v1.37（v6.286）對抗性審查六修（守衛 scripts/test-v6286-friends-hardening.mjs 逐條行為端實跑）══
    //     【2】_frPublic 的 nick 不再吃 playerIdentity.nick（那張表由未驗證的 /api/match-result 寫入，可被冒名竄改），
    //         改用 friendships 自己的 nickA/nickB 快照（建立時＝seat/報名/Auth 名，accept 時被驗過 token 的暱稱覆寫）；
    //         {email} 入口的 nick 也不再吃 playerIdentity（對照表只當「帳號存在」的零網路判據）。
    //     【3】remove 對 status=rejected 一律 409（否則被拒方拿 fid 刪掉列就能立刻重送＝兩步繞過 24 小時冷卻）；
    //         block→unblock 同型繞過：block 時保留 rejectedAt，unblock 在冷卻期內只把列還原成 rejected、不刪。
    //     【4】所有 500 路徑固定文案（Mongo E11000 訊息會帶 _id="a@x|b@y" ⇒ 原文只進伺服器 log）。
    //     【5】冷卻只擋**被拒的那一方**（requester）；拒絕方自己想邀回去 ⇒ 放行。
    //   ══ v1.39（v6.288）站長裁定「解除好友就連對話一起刪」（守衛 scripts/test-v6288-friends-dm-ui.mjs 行為端實跑）══
    //     ・remove 在 friendships 那一列**真的刪掉之後**（deletedCount > 0），一併 deleteMany({ room: 'dm:' + fid })。
    //       ⚠⚠ 這是全站唯一被授權刪除既有資料的路徑，room 用**等值**比對（不是前綴／正則）⇒ 'lobby' 與別段對話一筆都碰不到。
    //     ・刪對話失敗**不可**讓 remove 整支失敗（關係已經刪了）：_frPurgeDm 自己 try/catch、只 log。
    //     ・block **不刪**（站長裁定：封鎖可以解除）。
    //   ══ v1.40（v6.289）站長裁定「解除封鎖（真刪分支）也一併刪對話」（守衛 scripts/test-v6289-unblock-purge.mjs 行為端實跑）══
    //     ・unblock 有兩條路徑：冷卻外＝deleteOne 真刪那一列（關係歸零）⇒ deletedCount > 0 之後接同一支 _frPurgeDm(fid, 'unblock')；
    //       冷卻內＝updateOne 還原成 rejected（列還在，只是回到「被拒絕過」）⇒ **不刪**對話（刪除授權只綁「那一列真的刪掉」）。
    //       ⚠ 帶 rejectedAt 的 blocked 列在封鎖前必是 rejected（block 只在 cur.status === 'rejected' 時帶 rejectedAt），
    //         而 rejected 列在本列生命週期內不可能 accepted 過（reject 只收 pending）⇒ 冷卻內分支底下本來就不會有私聊，語義自洽。
    //   ══ v1.41（v6.295）好友備註名 ＋ 可信的「最新暱稱」（守衛 scripts/test-v6295-friends-alias-nick.mjs 行為端實跑）══
    //     【A】備註名（LINE 那種「我自己幫這位好友取的名字」）：存 friendships **同一列**的 aliasByA／aliasByB
    //         （依既有 a/b 排序語義：a 那一側的人給對方取的名字存 aliasByA）。新端點 POST /api/friends/alias {fid, alias}。
    //       ⚠⚠⚠ **對方絕對看不到我給他取的備註名** —— 這是本版最重要的安全性質：
    //         ・_frPublic 只回「我這一側」那一個欄位（doc.a === me ? aliasByA : aliasByB），對方那一側連讀都不讀；
    //         ・admin 端點（_frDmAdminRow／dm 總覽／dm 展開）用的是**逐欄 projection**，一律不含 alias
    //           （站長不需要看玩家的私人備註，也避免誤洩）。
    //       ⚠ 只准 status === 'accepted'；被封鎖方一律靜默 200 且 DB 一個位元都不動（與 accept／reject／remove 同紀律）。
    //       ⚠ 空字串／全空白 ＝ 清除備註名（$unset），且**只 $unset 我自己那一側**，絕不碰對方的欄位。
    //     【B】「最後一次使用的暱稱」：唯一可信來源＝tournamentRegistrations（TREGS）以 **email** 為鍵取最新一筆。
    //       ⭐ 自己重新查證過（2026-09-03，BASE eba051fc）：
    //         ・TREGS 的三支寫入點（/register、/register-and-checkin、社群賽 /propose 的發起者自動報名）
    //           都寫 `email: id.email || null`，而 `tournIdentity` **只有 Firebase ID token 驗過**那條分支才給 email；
    //           未驗證的 playerId fallback 寫死 `email: null`。
    //         ・掃過本檔全部 179 個歷史版本：有 tournIdentity 的 161 個版本**全部**是
    //           `if (pid) return { uid: String(pid), email: null, ...`；另外 18 個版本連 tournamentRegistrations 都還不存在。
    //         ⇒ **冒名報名寫進去的列 email 必定是 null**，用 email 當鍵一筆都撈不到它們
    //           ⇒ v6.291 之前的舊資料同樣安全，**不需要時間下限**（加了反而砍掉老玩家真正的最新暱稱）。
    //       ⚠ TREGS 的 email 沒有正規化（直接來自 token），本查詢走等值 $in ⇒ 大小寫不同就查無 ⇒ 退回快照（fail-graceful）。
    //       ⚠⚠ TREGS 只有 {uid:1}／{eventId:1} 兩個索引（v6.119），**沒有 email 索引** ⇒ 本版 lazy 建
    //         {email:1, registeredAt:-1, name:1}（把 name 也放進去 ⇒ 查詢被索引涵蓋，不必 FETCH 帶著 60 張牌表的大 doc），
    //         並比照 v6.266 deckStatsIndexReady 做**索引自驗**：查不到索引就整段跳過（暱稱退回快照），**絕不 COLLSCAN**。
    //       ⚠⚠ 絕不拖累：list 已有 FR_LIST_CAP 上限，TREGS 是**一發** $in 批次查詢（絕不 per-friend 各查一次），
    //         逐筆迴圈掛中央 adminScanYield。
    //     ⭐ list 的顯示優先序＝① 我給的 alias → ② TREGS 最新報名暱稱 → ③ friendships 的 nickA/nickB 快照 → ④「玩家」；
    //       ②③④ 收在 `nick` 這一個欄位，① 另外用 `alias` 欄位回傳（**伺服器不合併**，下一版 UI 才能顯示「原暱稱：xxx」）。
    //     ⚠⚠ 絕不退回吃 playerIdentity.nick（v6.286【2】的裁定：那張表由零身分驗證的 /api/match-result 寫入）。
    //   ══ v1.44（v6.300）好友清單多回一個布林 `inTournament`（守衛 scripts/test-v6300-friends-intournament.mjs 行為端實跑）══
    //     站長需求：好友選單要加【加入房間】鈕；好友正在**錦標賽**對戰時不給加入，改提示「正在錦標賽對戰中」。
    //     ⭐ 站長裁定：本版**只做伺服器端這一個布林**（打開清單當下的快照即可，不要即時）；按鈕與提示是下一版 client 的事。
    //   ⚠⚠⚠ 隱私：`inTournament` **只是布林** —— 絕不回賽事名稱／對手／房號／matchId／uid。
    //     只有 status === 'accepted' 的關係才帶這個欄位（被封鎖／待確認／送出中一律不帶，維持既有可見度規則）。
    //   ⭐⭐ 怎麼從 email 走到「正在錦標賽對戰中」（⚠ 這裡刻意走**反方向**，理由見下）：
    //     ① tournamentEvents `{ status: 'running' }`         → 進行中的賽事 id（既有索引 `{status:1}`）
    //     ② tournamentMatches `{ eventId: $in, status: 'playing' }` → 正在打的 p1uid/p2uid（既有索引 `{eventId:1,status:1}`）
    //     ③ tournamentRegistrations `{ eventId: $in, uid: $in }`    → uid → email（既有索引 `{eventId:1}`）
    //   ⚠⚠ **為什麼不是 email → uid**：v6.295 建的 TREGS 索引是 `{email:1, registeredAt:-1, name:1}`，**不含 uid**
    //     ⇒ 拿 email 去查 uid 會 FETCH，而 TREGS 每一列都帶 60 張牌表、且是玩家的**全部歷史報名**（無上限）。
    //     反過來從「進行中賽事」出發，被 `{eventId:1}` 索引框住 ⇒ 只碰到這幾場賽事的報名列（≈ 賽事人數），
    //     **完全不必動任何索引**（本版一支索引都沒有新增，v6.295 的 D8 逐字斷言不受影響）。
    //   ⚠⚠ 絕不 N+1：三發查詢的次數與好友人數**完全無關**（100 個好友仍是 1／1／1 發），
    //     而且沒有賽事在進行時 ① 之後直接收工（②③ 零查詢）—— 那是絕大多數時間的情況。
    //   ⚠⚠ 絕不新增輪詢：只搭在既有的 GET /api/friends/list 那一發上（v6.118 的教訓：
    //     `game/+page.svelte` 的 `!isTournament` gate 就是「每個開著錦標賽頁的玩家每 2 秒兩支 /api/rooms」的事故修正）。
    //     再加一層**全站共用的 5 秒快照**（FR_TOURN_TTL_MS）＋ in-flight 合併 ⇒ 同時段多少人開清單都只打一次。
    //   ⚠⚠ 索引自驗（比照 v6.266 deckStatsIndexReady／v6.295 _frRegIndexReady）：三支索引**任一不在 ⇒ 整段跳過**，
    //     `inTournament` 一律 false，**一次查詢都不發**（絕不 COLLSCAN 這三張永久累積的大表）。
    //   ⚠ 查不到 uid→email 對照（例如那筆報名的 email 是 null＝未驗證身分的 playerId fallback 寫的）⇒ false（fail-closed）。
    //     TREGS 的 email 沒有正規化 ⇒ 這裡一律過 `_frNormEmail`（trim＋小寫）再比對。
    //   ⚠ 只認 `status: 'playing'`（已配到房間、真的在打）；`pending`＝已配對但還沒進場，不算「正在對戰中」。
    //   == v1.45（v6.302）好友清單多回 `roomId`（守衛 scripts/test-v6302-friend-room-by-email.mjs 行為端實跑）==
    //     ⚠⚠ 站長實測回報：好友明明在一般休閒對戰中，好友列的【🚪 加入房間】鈕卻是暗的、按不下去。
    //     ⭐ 複驗過的真因（v6.301 是**純瀏覽器端**比對：拿 playerIdentity 的 uid 去對 openRooms[].seats[].uid）：
    //       ① `recordPlayerIdentity` 的**唯一**接點是 /api/match-result 的 PTCG-MATCH-EMAIL-ENRICH 段
    //          ⇒ 一個人的 uid **只有在「一場對局結束」時**才會被寫進對照表；
    //       ② 正式站 seats[].uid 是 **Oracle 匿名 JWT 的 per-瀏覽器 uid**（oracle-client.ts 的
    //          /api/auth/anonymous ＋ localStorage `ptcg_oracle_uid`）⇒ 換裝置／清資料／401 續簽都會換一個；
    //       ③ `playerIdentity` 2026-09-02（v6.282）才上線，當時資料只累積了兩天。
    //       ⇒ 拿「上一場結束時記到的 uid」去比對「這一場正在進行的房間」，命中率本來就很差。
    //     ⭐⭐ 站長裁定的修法：**改由伺服器用 email 比對**。伺服器手上一直都有 `rooms.seats[].email`
    //       （v1.20／v6.220 只是不再**下發**給瀏覽器，DB 裡從來沒少過），而好友關係本來就以 email 為 key
    //       ⇒ 完全不受 uid 漂移影響。client 拿到 roomId 之後自己去 `openRooms` 找那一間房，
    //       房名／房主／status（lobby／playing）都是**當下這一秒**的值（大廳本來就每 2 秒更新一次）。
    //     ⚠⚠⚠ 隱私：回應**只多一個 `roomId` 字串** —— 絕不回房名／房主／對手／任何 email。
    //       房名與房主一律由 client 從它自己的 `openRooms` 取（那份資料它本來就有）。
    //     ⚠ 只有 status === 'accepted' 的關係才帶（維持既有可見度規則，與 `inTournament` 同一條紀律）。
    //     ⭐⭐ **「欄位不存在」與「欄位是 null」語義不同**（client 就是靠這個分辨的）：
    //       ・**欄位缺席** ＝ 伺服器沒有能力回答（舊伺服器／本版索引自驗沒過／查詢出錯）
    //         ⇒ client 退回 v6.301 的 uid 比對（那只是相容退路，不是常態路徑）；
    //       ・**null** ＝ 伺服器查過了，這位好友此刻**不在**任何 lobby／playing 房 ⇒ client 直接把按鈕灰掉。
    //       ⇒ 快照拿不到（`_frRoomsByEmail` 回 null）時**一個 roomId 欄位都不寫**，絕不寫成 null。
    //     ⭐ 查詢＝**大廳列表端點本來就在打的同一條**（v1.17 的 `_roomsCombinedMw`）：
    //       `rooms.find({status:{$in:['lobby','playing']}}).limit(100).sort({updatedAt:-1})`
    //       ⇒ 走 v1.22（v6.240）在服務啟動時建的既有複合索引 **{status:1, updatedAt:-1}**
    //         （status 是 $in 的前導欄位、updatedAt 正好是排序欄位 ⇒ 每個 status 值各掃一段索引範圍再合併排序，
    //          既不 COLLSCAN、也不做記憶體排序）。**本版一支索引都沒有新增。**
    //       ⚠⚠ projection 只取 `_id` 與 `seats.email` —— **絕不撈 `gameState`**（v6.240 的教訓：
    //         房間 doc 的大宗是 gameState.log，第 9 回合就約 29KB，整批讀進 node ＝ 阻塞事件迴圈）。
    //     ⚠⚠ 絕不 N+1：**固定一發**查詢，次數與好友人數完全無關（100 個好友仍然只有 1 發）。
    //     ⭐ 沿用 v6.300 的全站共用 5 秒快照 ＋ in-flight 合併 ⇒ 同時段多少人開好友清單都只打一次。
    //     ⚠⚠ 絕不新增輪詢：只搭在既有的 GET /api/friends/list 那一發上（v6.118 的教訓）。
    //     ⚠ 只看 p1／p2 兩個座位（與 client 的 `FRIEND_SEAT_SLOTS` 一致）：座位 2 以後是觀戰位，
    //       好友在觀戰位時他自己也只是旁觀者，把那種情況標成「他在這間房」會誤導。
    //     ⚠⚠⚠ **安全性並沒有變好**（⭐ 更正 v6.301 `src/lib/friends/friend-rooms.ts` 註解裡那一段的說明）：
    //       uid 那條路（零身分驗證的 /api/match-result 寫 playerIdentity）確實從此影響不到這個功能，
    //       但 `rooms.seats[].email` 同樣是 **client 自報**的（`src/lib/game/room-oracle.ts` 建房／入座時寫入；
    //       v1.20 的 `_roomsPutKeepEmailMw` 只在 incoming **沒帶** email 時才從 DB 回填 ⇒ 帶了就以 client 為準）
    //       ⇒「有人把自己房間的座位填上別人的 email、讓那間房被標成好友的房」這件事**仍然做得到**，
    //       而且 email 比不透明的 Oracle uid **更容易知道**。
    //       ⇒ **配對到的房間一定要把房名與房主名顯示出來**讓玩家自己判斷（站長裁定，也是好體驗）——
    //         這條規定不因為換成 email 比對而放寬。
    const FR_COLL = 'friendships';
    const FR_ID_COLL = 'playerIdentity';
    const FR_CFG_ID = 'friendsConfig';
    const FR_MAX_FRIENDS = 100;                       // 站長裁定：好友上限
    const FR_REJECT_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 站長裁定：被拒後 24 小時冷卻
    const FR_EMAIL_RATE_MIN = 3, FR_EMAIL_RATE_DAY = 30; // 站長裁定：{email} 入口每人每分鐘 3 次、每天 30 次
    const FR_CFG_TTL_MS = 10000;                      // 開關快取（比照 redactEnabled 的 10 秒）
    const FR_LIST_CAP = FR_MAX_FRIENDS + 150;         // list 查詢硬上限：100 好友＋待確認/送出/封鎖
    const FR_AUTH_LOOKUP_TTL_MS = 10 * 60 * 1000;     // Firebase Auth getUserByEmail 快取（正負結果都快取）
    const FR_EMAIL_RE = /^[^\s@\/\\"'<>]{1,64}@[^\s@\/\\"'<>]{1,190}$/;
    // ⭐v1.41【B】「最後一次使用的暱稱」的唯一可信來源（理由見區塊開頭）。⚠ 用字面而不是引用錦標賽區塊的 TREGS 常數：
    //   那個常數宣告在本區塊**之後**，而守衛會單獨抽本區塊出來實跑（引用會 TDZ／ReferenceError）——
    //   與 _frPurgeDm 直接用字面 'tournamentChat' 是同一條紀律。
    const FR_REG_COLL = 'tournamentRegistrations';
    const FR_REG_IDX = { email: 1, registeredAt: -1, name: 1 };   // ⭐ 含 name ⇒ 查詢被索引涵蓋，不必 FETCH 帶 60 張牌表的大 doc
    const FR_REG_IDX_KEY = '{"email":1,"registeredAt":-1,"name":1}';
    const FR_REG_IDX_TTL_MS = 60000;    // 索引自驗：成功結果快取 60 秒
    const FR_REG_IDX_RETRY_MS = 10000;  // 索引自驗：失敗退避 10 秒（剛開機索引可能還在建）
    const FR_ALIAS_MAX_LEN = 20;        // ⭐v1.41【A】備註名上限（站長裁定）
    // ⭐v1.44【v6.300】「好友正在錦標賽對戰中」：同樣用字面而不是引用錦標賽區塊的 TEVENTS／TMATCH／TREGS 常數
    //   （那些宣告在本區塊**之後** ⇒ 引用會 TDZ；守衛也會單獨抽本區塊出來實跑）。
    const FR_EV_COLL = 'tournamentEvents';
    const FR_MATCH_COLL = 'tournamentMatches';
    const FR_EV_IDX_KEY = '{"status":1}';                  // 既有索引（錦標賽區塊建）
    const FR_MATCH_IDX_KEY = '{"eventId":1,"status":1}';   // 既有索引（錦標賽區塊建）
    const FR_REG_EV_IDX_KEY = '{"eventId":1}';             // 既有索引（錦標賽區塊建）
    const FR_TOURN_TTL_MS = 5000;      // 全站共用快照：站長裁定「打開時的快照即可，不要即時」
    const FR_TOURN_EV_CAP = 20;        // 同時進行中的賽事硬上限
    const FR_TOURN_MATCH_CAP = 500;    // 進行中賽事的 playing 對戰硬上限
    const FR_TOURN_REG_CAP = 2000;     // 進行中賽事的報名列硬上限
    // ⭐v1.45【v6.302】「好友此刻所在的休閒房」：沿用大廳列表端點的同一條查詢與同一條**既有**索引。
    const FR_ROOM_COLL = 'rooms';
    const FR_ROOM_IDX_KEY = '{"status":1,"updatedAt":-1}';   // 既有索引（v1.22／v6.240 在服務啟動時建，本版不新增）
    const FR_ROOM_STATUSES = ['lobby', 'playing'];           // ⚠ 與 _roomsCombinedMw 的 $in 逐字相同
    const FR_ROOM_CAP = 100;                                 // ⚠ 與大廳列表端點的 .limit(100) 同一個上限
    const FR_ROOM_SEAT_SLOTS = 2;                            // ⚠ 只看 p1／p2（與 client 的 FRIEND_SEAT_SLOTS 一致）
    const FR_ROOM_TTL_MS = 5000;                             // 全站共用快照（沿用 v6.300 的 5 秒）
    // ── 索引：比照 v6.240／v6.266 先例 —— 只在服務啟動時 lazy 建一次、不 await、.catch() 兜底 ──
    //   實際建構跑在 mongod 行程；collection 從 0 筆開始長，node 端零阻塞。
    try {
      db.collection(FR_COLL).createIndex({ a: 1, status: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
      db.collection(FR_COLL).createIndex({ b: 1, status: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
      db.collection(FR_REG_COLL).createIndex({ email: 1, registeredAt: -1, name: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    } catch (e) { /* db 尚未就緒時略過，不影響服務啟動 */ }
    /** email 正規化：trim＋小寫；不合格回 null。⚠ 全站唯一的 key 出口，friendships._id/a/b 與 playerIdentity._id 都靠它。 */
    function _frNormEmail(v) {
      if (typeof v !== 'string') return null;
      const t = v.trim().toLowerCase();
      if (!t || t.length > 254 || !FR_EMAIL_RE.test(t)) return null;
      return t;
    }
    /** 同一對只有一筆：兩個正規化 email 排序後串接。 */
    function _frPairId(e1, e2) { return e1 < e2 ? (e1 + '|' + e2) : (e2 + '|' + e1); }
    /** 對外用的不透明識別碼（回應只回這個，絕不回 _id/a/b —— 那三個都含 email）。 */
    function _frFid(pairId) { return _frHash(pairId).slice(0, 24); }
    function _frHash(s) {
      // FNV-1a 雙 32bit（與 v1.20 logh 同款手法）—— 不需要 crypto 也能在 ESM/CJS host 都跑；
      // fid 只是「在我自己的好友列裡挑一筆」的識別碼，不是安全憑證（handler 一律再用 a/b＝我 過濾）。
      let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x7fffffff;
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
        h2 ^= (c * 31 + i) & 0xffff; h2 = Math.imul(h2, 0x01000193) >>> 0;
      }
      const h3 = Math.imul(h1 ^ h2, 0x9e3779b1) >>> 0;
      return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + h3.toString(16).padStart(8, '0');
    }
    function _frNick(v) { return (typeof v === 'string' && v.trim()) ? v.trim().slice(0, 40) : null; }
    /**
     * ⭐v1.41【A】備註名淨化。回 '' 代表「清除備註名」（呼叫端 $unset）。
     *   ・只收字串（數字／物件一律當空 ⇒ 清除，不讓 '[object Object]' 落地，比照 _frDmText）；
     *   ・控制字元（C0／DEL／C1）換成空白後再折疊 —— 換行會把名單排版打爛；
     *   ・**零寬字元**（U+200B~U+200F／U+2060／U+FEFF）直接刪除 —— 看不見卻會讓字串永遠不相等（v6.116 教訓）；
     *   ・\s+ 折成單空白、trim；
     *   ・上限 FR_ALIAS_MAX_LEN 字，用 Array.from 以**碼位**計數，不會把 emoji 從中間切成半個。
     */
    function _frAlias(v) {
      if (typeof v !== 'string') return '';
      const t = v.replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      return t ? Array.from(t).slice(0, FR_ALIAS_MAX_LEN).join('') : '';
    }
    /** v1.37【4】唯一的 500 出口：固定文案，原始訊息只進伺服器 log（Mongo 的 E11000 訊息會把 _id＝兩個 email 吐出來）。 */
    function _frFail(res, e, where) {
      try { console.warn('[friends] ' + where + ' error:', (e && e.message) || String(e)); } catch (_) { /* log 失敗不影響回應 */ }
      res.status(500).json({ error: '好友功能暫時無法使用，請稍後再試', code: 'friends-error' });
    }
    /** v1.37【2】Firebase Auth displayName 也套同一條「不得等於 email 前綴」規則（Auth 的 displayName 是使用者自己設的，理論上不會等於前綴；保險）。 */
    function _frAuthNick(name, email) {
      const n = _frNick(name);
      if (!n) return null;
      if (email && n === String(email).split('@')[0]) return null;
      return n;
    }
    /** tournIdentity 的 name 在沒有 displayName 時會退成 email 前綴 —— 那等於半個 email，禁用。 */
    function _frMyNick(id) {
      const n = _frNick(id && id.name);
      if (!n) return null;
      if (id && id.email && n === String(id.email).split('@')[0]) return null;
      return n;
    }
    // ── 開關（⚠ 預設 false；只有 tournamentConfig.friendsConfig.enabled === true 才開）──
    let _frCfgFlag = false, _frCfgAt = 0;
    async function friendsEnabled() {
      const now = Date.now();
      if (now - _frCfgAt < FR_CFG_TTL_MS) return _frCfgFlag;
      try {
        const d = await db.collection('tournamentConfig').findOne({ _id: FR_CFG_ID });
        _frCfgFlag = !!(d && d.enabled === true);
      } catch (e) { /* 讀不到就維持現值 */ }
      _frCfgAt = now;
      return _frCfgFlag;
    }
    // ── {email} 入口限流（記憶體；比照 clientdiag 的 per-uid 節流）──────────────────
    const _frEmailRate = new Map();   // key(email of requester) -> { m: [ts...], d: [ts...] }
    function _frEmailRateCheck(me, now) {
      now = typeof now === 'number' ? now : Date.now();
      if (_frEmailRate.size > 5000) {   // lazy prune：只留最近一天內有活動的
        for (const [k, v] of _frEmailRate) { if (!v.d.length || now - v.d[v.d.length - 1] > 86400000) _frEmailRate.delete(k); }
      }
      const r = _frEmailRate.get(me) || { m: [], d: [] };
      r.m = r.m.filter((t) => now - t < 60000);
      r.d = r.d.filter((t) => now - t < 86400000);
      if (r.m.length >= FR_EMAIL_RATE_MIN || r.d.length >= FR_EMAIL_RATE_DAY) { _frEmailRate.set(me, r); return false; }
      r.m.push(now); r.d.push(now); _frEmailRate.set(me, r);
      return true;
    }
    // ── 身分：一律要求 Firebase ID token 驗過且有 email；匿名／playerId fallback 一律 401 ──
    async function _frAuth(req, res) {
      let id = null;
      try { id = await tournIdentity(req); } catch (e) { id = null; }
      const email = id && !id.error && id.verified ? _frNormEmail(id.email) : null;
      if (!email) { res.status(401).json({ error: '好友功能需要以 email 帳號登入', code: 'friends-auth-required' }); return null; }
      return { uid: String(id.uid), email, nick: _frMyNick(id) };
    }
    /** 端點共用前置：開關（503 不帶哨兵）→ 身分（401）→ 讓路 helper（503 fail-closed）。回 null 表示已回應。 */
    async function _frGate(req, res) {
      if (typeof db === 'undefined' || !db) { res.status(503).json({ error: 'db not ready', code: 'friends-db-not-ready' }); return null; }
      if (!(await friendsEnabled())) { res.status(503).json({ error: '好友功能尚未開放', code: 'friends-disabled' }); return null; }
      const me = await _frAuth(req, res);
      if (!me) return null;
      // ⚠⚠ 跨 IIFE：adminScanYield 在 firebase-admin 的 then-callback 內；handler 執行時才取，取不到 fail-closed。
      const y = app.locals && app.locals._adminScanYield;
      if (typeof y !== 'function') { res.status(503).json({ error: '好友功能尚未就緒（讓路 helper 未掛載）', code: 'friends-helper-missing' }); return null; }
      me.yield = y;
      return me;
    }
    // ── 回應白名單（⚠⚠ 唯一的對外形狀；守衛把含 email 的假資料丟進來、序列化後掃 `@`）──
    //   v1.37【2】nick 只用 friendships 自己的 nickA/nickB 快照：playerIdentity.nick 由未驗證的 /api/match-result 寫入，
    //   任何人都能把它改成任意字串（冒名）。uid/uids 仍來自 playerIdentity（同一條未驗證路徑）⇒ 只當大廳提示用。
    function _frPublic(doc, me, ident) {
      const otherEmail = doc.a === me ? doc.b : doc.a;
      const otherNick = doc.a === me ? doc.nickB : doc.nickA;
      const idn = ident && ident.get(otherEmail);
      const uids = idn && Array.isArray(idn.uids) ? [...new Set(idn.uids.map((u) => u && u.uid).filter((u) => typeof u === 'string'))] : [];
      return {
        fid: doc.fid || _frFid(doc._id),
        status: doc.status,
        nick: _frNick(otherNick) || '玩家',
        // ⚠⚠⚠ 只回**我這一側**的備註名（a 那一側的人取的名字放 aliasByA）。對方那一側連讀都不讀
        //   ⇒ 對方永遠看不到我給他取的名字（守衛 test-v6295【A3】兩側哨兵互掃）。
        alias: _frAlias(doc.a === me ? doc.aliasByA : doc.aliasByB) || null,
        uid: (idn && typeof idn.uid === 'string') ? idn.uid : null,
        uids,
        requestedByMe: doc.requester === me,
        blockedByMe: doc.status === 'blocked' && doc.blockedBy === me,
        via: doc.addedVia || null,
        at: doc.updatedAt || doc.createdAt || null,
      };
    }
    async function _frCountAccepted(email) {
      const c = db.collection(FR_COLL);
      const n1 = await c.countDocuments({ a: email, status: 'accepted' }, { limit: FR_MAX_FRIENDS + 1 });
      const n2 = await c.countDocuments({ b: email, status: 'accepted' }, { limit: FR_MAX_FRIENDS + 1 });
      return n1 + n2;
    }
    // ── ⭐v1.41【B】索引自驗（比照 v6.266 deckStatsIndexReady）────────────────────────
    //   ⚠⚠ **沒有索引就不可以查**：tournamentRegistrations 是永久累積、而且每一列都帶 60 張牌表的大 collection，
    //   全表掃會把它整批吃進 node（＝阻塞事件迴圈，錦標賽與休閒對戰都在同一個行程）。
    //   成功快取 60 秒、失敗退避 10 秒（剛開機索引可能還在建，不要一次失敗就整天停用，也不要每發都打）。
    let _frRegIdxOk = { at: 0, ok: false };
    async function _frRegIndexReady() {
      const now = Date.now();
      if (_frRegIdxOk.ok && now - _frRegIdxOk.at < FR_REG_IDX_TTL_MS) return true;
      if (!_frRegIdxOk.ok && _frRegIdxOk.at && now - _frRegIdxOk.at < FR_REG_IDX_RETRY_MS) return false;
      try {
        const list = await db.collection(FR_REG_COLL).indexes();
        const ok = (list || []).some((i) => i && JSON.stringify(i.key) === FR_REG_IDX_KEY);
        _frRegIdxOk = { at: now, ok };
        if (!ok) console.warn('[friends] 缺 ' + FR_REG_COLL + ' ' + FR_REG_IDX_KEY + ' 索引 ⇒ 最新暱稱這一段自我停用（退回快照，絕不全表掃）');
        return ok;
      } catch (e) { _frRegIdxOk = { at: now, ok: false }; return false; }
    }
    /**
     * ⭐v1.41【B】批次取「每個 email 最後一次報名時填的暱稱」。
     *   ⚠⚠ **一發** aggregate（$in 陣列），絕不 per-friend 各查一次（N+1）；hint 綁死上面那支索引 ⇒ 走索引掃描。
     *   ⚠ 索引不在 ⇒ 回空 Map（呼叫端自然退回 friendships 快照）—— fail-closed，不是 fail-open 去掃全表。
     *   ⚠ 取回的 name 一律過 _frAuthNick（＝不得等於自己 email 的前綴）—— 全站「絕不用 email 前綴當顯示名」的同一條紀律。
     *   @param {string[]} emails 已正規化（小寫）的對方 email，長度 ≤ FR_LIST_CAP
     *   @param {(n:number)=>Promise|null} y 中央讓路節拍
     */
    async function _frLatestNicks(emails, y) {
      const out = new Map();
      if (!Array.isArray(emails) || !emails.length) return out;
      if (!(await _frRegIndexReady())) return out;
      const rows = await db.collection(FR_REG_COLL).aggregate([
        { $match: { email: { $in: emails } } },
        { $sort: { email: 1, registeredAt: -1 } },
        { $group: { _id: '$email', name: { $first: '$name' } } },
      ], { hint: FR_REG_IDX, allowDiskUse: false }).toArray();
      let k = 0;
      for (const r of (rows || [])) {
        const key = (r && typeof r._id === 'string') ? r._id.trim().toLowerCase() : null;
        const nm = key ? _frAuthNick(r.name, key) : null;
        if (key && nm) out.set(key, nm);
        const w = y(++k); if (w) await w;
      }
      return out;
    }
    // ── ⭐v1.44【v6.300】「正在錦標賽對戰中」：索引自驗 ＋ 三發固定查詢 ＋ 全站共用 5 秒快照 ──────
    //   ⚠⚠ **三支索引任一不在就不可以查**：tournamentEvents／tournamentMatches／tournamentRegistrations
    //   都是永久累積（TREGS 每列還帶 60 張牌表），全表掃會把它們整批吃進 node ＝ 阻塞事件迴圈，
    //   而錦標賽與休閒對戰都在同一個行程（pm2 fork_mode 單 instance）。
    //   成功快取 60 秒、失敗退避 10 秒（沿用 v6.295 的兩個常數，剛開機索引可能還在建）。
    let _frTournIdxOk = { at: 0, ok: false };
    async function _frTournIdxReady() {
      const now = Date.now();
      if (_frTournIdxOk.ok && now - _frTournIdxOk.at < FR_REG_IDX_TTL_MS) return true;
      if (!_frTournIdxOk.ok && _frTournIdxOk.at && now - _frTournIdxOk.at < FR_REG_IDX_RETRY_MS) return false;
      let ok = false, miss = '';
      try {
        const has = async (coll, key) => ((await db.collection(coll).indexes()) || []).some((i) => i && JSON.stringify(i.key) === key);
        if (!(await has(FR_EV_COLL, FR_EV_IDX_KEY))) miss = FR_EV_COLL + ' ' + FR_EV_IDX_KEY;
        else if (!(await has(FR_MATCH_COLL, FR_MATCH_IDX_KEY))) miss = FR_MATCH_COLL + ' ' + FR_MATCH_IDX_KEY;
        else if (!(await has(FR_REG_COLL, FR_REG_EV_IDX_KEY))) miss = FR_REG_COLL + ' ' + FR_REG_EV_IDX_KEY;
        else ok = true;
      } catch (e) { ok = false; miss = '（indexes() 失敗）'; }
      _frTournIdxOk = { at: now, ok };
      if (!ok) console.warn('[friends] 缺 ' + miss + ' 索引 ⇒ 「正在錦標賽對戰中」這一段自我停用（inTournament 一律 false，絕不全表掃）');
      return ok;
    }
    /**
     * ⭐v1.44【v6.300】掃出「此刻正在錦標賽對戰中」的 email 集合。
     *   ⚠⚠ 三發**固定**查詢（與好友人數完全無關）；沒有賽事在進行 ⇒ ② ③ 零查詢。
     *   ⚠ 索引不在 ⇒ 回 null（呼叫端一律 false）—— fail-closed，不是 fail-open 去掃全表。
     *   @param {(n:number)=>Promise|null} y 中央讓路節拍
     */
    async function _frTournPlayingScan(y) {
      if (!(await _frTournIdxReady())) return null;
      const evs = await db.collection(FR_EV_COLL).find({ status: 'running' }, { projection: { _id: 1 } }).limit(FR_TOURN_EV_CAP).toArray();
      const evIds = (evs || []).map((e) => e && e._id).filter((v) => v !== undefined && v !== null);
      if (!evIds.length) return new Set();   // 沒有賽事在進行 ⇒ 全部 false（② ③ 一發都不打）
      const ms = await db.collection(FR_MATCH_COLL).find({ eventId: { $in: evIds }, status: 'playing' },
        { projection: { p1uid: 1, p2uid: 1 } }).limit(FR_TOURN_MATCH_CAP).toArray();
      const uids = new Set();
      let k = 0;
      for (const m of (ms || [])) {
        if (m && typeof m.p1uid === 'string' && m.p1uid) uids.add(m.p1uid);
        if (m && typeof m.p2uid === 'string' && m.p2uid) uids.add(m.p2uid);
        const w = y(++k); if (w) await w;   // ⚠ 每 200 筆讓路（v6.242）
      }
      if (!uids.size) return new Set();
      const regs = await db.collection(FR_REG_COLL).find({ eventId: { $in: evIds }, uid: { $in: [...uids] } },
        { projection: { uid: 1, email: 1 } }).limit(FR_TOURN_REG_CAP).toArray();
      const out = new Set();
      let j = 0;
      for (const r of (regs || [])) {
        // ⚠ 再驗一次 uid（$in 是索引外的殘餘過濾，這裡不靠 mongo 幫我保證）＋ email 正規化後才進集合。
        if (r && typeof r.uid === 'string' && uids.has(r.uid)) {
          const e = _frNormEmail(r.email);
          if (e) out.add(e);
        }
        const w = y(++j); if (w) await w;   // ⚠ 每 200 筆讓路（v6.242）
      }
      return out;
    }
    let _frTournSnap = { at: 0, emails: null };
    let _frTournInflight = null;
    /** 全站共用的 5 秒快照 ＋ in-flight 合併：同時段多少人開好友清單，都只打一輪那三發查詢。 */
    async function _frTournPlayingEmails(y) {
      const now = Date.now();
      if (_frTournSnap.at && now - _frTournSnap.at < FR_TOURN_TTL_MS) return _frTournSnap.emails;
      if (_frTournInflight) return _frTournInflight;
      _frTournInflight = (async () => {
        let emails = null;
        try { emails = await _frTournPlayingScan(y); } catch (e) { emails = null; }   // ⚠ 出錯一律 fail-closed
        _frTournSnap = { at: Date.now(), emails };
        _frTournInflight = null;
        return emails;
      })();
      return _frTournInflight;
    }
    // ── ⭐v1.45【v6.302】「好友此刻所在的休閒房」：索引自驗 ＋ 一發固定查詢 ＋ 全站共用 5 秒快照 ──────
    //   ⚠⚠ **沒有索引就不可以查**：rooms 已累積 8 萬多筆（v6.240 實測），而這條查詢帶 sort
    //   ⇒ 沒索引會退化成整集合掃描＋記憶體排序，那是把休閒對戰與錦標賽一起卡住
    //   （pm2 fork_mode 單 instance，同一個 node 行程）。
    //   ⚠⚠ 索引不在時回 **null**，而呼叫端會因此**完全不寫 roomId 欄位** ⇒ client 退回 v6.301 的 uid 比對，
    //     **不是**把所有好友的按鈕都灰掉。這正是「欄位不存在」與「欄位是 null」必須分開的理由。
    //   成功快取 60 秒、失敗退避 10 秒（沿用 v6.295／v6.300 的兩個常數，剛開機索引可能還在建）。
    let _frRoomIdxOk = { at: 0, ok: false };
    async function _frRoomIdxReady() {
      const now = Date.now();
      if (_frRoomIdxOk.ok && now - _frRoomIdxOk.at < FR_REG_IDX_TTL_MS) return true;
      if (!_frRoomIdxOk.ok && _frRoomIdxOk.at && now - _frRoomIdxOk.at < FR_REG_IDX_RETRY_MS) return false;
      let ok = false;
      try {
        const list = await db.collection(FR_ROOM_COLL).indexes();
        ok = (list || []).some((i) => i && JSON.stringify(i.key) === FR_ROOM_IDX_KEY);
      } catch (e) { ok = false; }
      _frRoomIdxOk = { at: now, ok };
      if (!ok) console.warn('[friends] 缺 ' + FR_ROOM_COLL + ' ' + FR_ROOM_IDX_KEY + ' 索引 ⇒ 「好友所在的房間」這一段自我停用（回應不帶 roomId ⇒ client 退回舊比對，絕不 COLLSCAN）');
      return ok;
    }
    /**
     * ⭐v1.45【v6.302】掃出「email → 此刻所在的休閒房房號」。
     *   ⚠⚠ **一發**固定查詢（與好友人數完全無關）；projection 只取 _id 與 seats.email，**絕不撈 gameState**。
     *   ⚠ 索引不在 ⇒ 回 null（呼叫端**不寫欄位**）—— fail-graceful，不是 fail-open 去掃全表。
     *   ⚠ 只看 p1／p2 兩個座位；同一個 email 理論上不會同時坐兩間房，真的重複時採「先到先得」，
     *     而查詢已依 updatedAt 由新到舊排序 ⇒ 留下的是最近有活動的那一間，行為穩定不抖動。
     *   ⚠ 逐座位走中央 adminScanYield（100 房 × 2 座位 ＝ 200 ⇒ 滿載時正好讓路一次）。
     *   @param {(n:number)=>Promise|null} y 中央讓路節拍
     */
    async function _frRoomScan(y) {
      if (!(await _frRoomIdxReady())) return null;
      const rooms = await db.collection(FR_ROOM_COLL)
        .find({ status: { $in: FR_ROOM_STATUSES } }, { projection: { _id: 1, 'seats.email': 1 } })
        .limit(FR_ROOM_CAP).sort({ updatedAt: -1 }).toArray();
      const out = new Map();
      let k = 0;
      for (const r of (rooms || [])) {
        const code = (r && (typeof r._id === 'string' || typeof r._id === 'number')) ? String(r._id) : '';
        const seats = (r && Array.isArray(r.seats)) ? r.seats : [];
        const n = code ? Math.min(FR_ROOM_SEAT_SLOTS, seats.length) : 0;
        for (let i = 0; i < n; i++) {
          const e = _frNormEmail(seats[i] && seats[i].email);
          if (e && !out.has(e)) out.set(e, code);
          const w = y(++k); if (w) await w;   // ⚠ 每 200 個座位讓路（v6.242）
        }
      }
      return out;
    }
    let _frRoomSnap = { at: 0, byEmail: null };
    let _frRoomInflight = null;
    /** 全站共用的 5 秒快照 ＋ in-flight 合併：同時段多少人開好友清單，都只打一發那個 rooms 查詢。 */
    async function _frRoomsByEmail(y) {
      const now = Date.now();
      if (_frRoomSnap.at && now - _frRoomSnap.at < FR_ROOM_TTL_MS) return _frRoomSnap.byEmail;
      if (_frRoomInflight) return _frRoomInflight;
      _frRoomInflight = (async () => {
        let m = null;
        try { m = await _frRoomScan(y); } catch (e) { m = null; }   // ⚠ 出錯一律當「答不出來」⇒ 呼叫端不寫欄位
        _frRoomSnap = { at: Date.now(), byEmail: m };
        _frRoomInflight = null;
        return m;
      })();
      return _frRoomInflight;
    }
    // ── 目標解析：{roomCode}（休閒房，伺服器從 seats[] 取對方 email）／{matchId}（錦標賽）／{email} ──
    async function _frResolveTarget(body, me, res) {
      const b = body || {};
      if (typeof b.roomCode === 'string' && b.roomCode.trim()) {
        const code = b.roomCode.trim().toUpperCase().slice(0, 16);
        const room = await db.collection('rooms').findOne({ _id: code }, { projection: { 'seats.uid': 1, 'seats.email': 1, 'seats.name': 1 } });
        if (!room || !Array.isArray(room.seats)) { res.status(404).json({ error: '找不到這個房間', code: 'friends-room-not-found' }); return null; }
        // 只認 p1/p2 兩個對戰位；要求者必須就是其中一位（以驗過的 email 比對，不信 client 送來的 uid）
        const s0 = room.seats[0] || {}, s1 = room.seats[1] || {};
        const e0 = _frNormEmail(s0.email), e1 = _frNormEmail(s1.email);
        let mine = -1;
        if (e0 === me.email) mine = 0; else if (e1 === me.email) mine = 1;
        if (mine < 0) { res.status(403).json({ error: '只能對自己對戰過的對手送出好友邀請', code: 'friends-not-in-room' }); return null; }
        const opp = mine === 0 ? s1 : s0, oppEmail = mine === 0 ? e1 : e0;
        if (!opp || !opp.uid) { res.status(409).json({ error: '對戰位上沒有對手', code: 'friends-opponent-missing' }); return null; }
        if (!oppEmail) { res.status(409).json({ error: '對方沒有以 email 帳號登入，無法加為好友', code: 'friends-opponent-anonymous' }); return null; }
        return { email: oppEmail, nick: _frNick(opp.name), myNick: _frNick((mine === 0 ? s0 : s1).name), via: 'battle' };
      }
      if (typeof b.matchId === 'string' && b.matchId.trim()) {
        const mid = b.matchId.trim().slice(0, 120);
        let oppUid = null, oppName = null, eventId = null, myName = null;
        const m = await db.collection('tournamentMatches').findOne({ _id: mid }, { projection: { eventId: 1, p1uid: 1, p2uid: 1, p1name: 1, p2name: 1 } });
        if (m) {
          eventId = m.eventId;
          if (m.p1uid === me.uid) { oppUid = m.p2uid; oppName = m.p2name; myName = m.p1name; }
          else if (m.p2uid === me.uid) { oppUid = m.p1uid; oppName = m.p1name; myName = m.p2name; }
          else { res.status(403).json({ error: '只能對自己對戰過的對手送出好友邀請', code: 'friends-not-in-match' }); return null; }
        } else {
          // TMATCH 會被 v0.58 排程清掃 ⇒ 退到永久歸檔（_id 形狀 evId_r<round>_m<idx>）
          const mm = /^(.+)_r(\d+)_m(\d+)$/.exec(mid);
          const arch = mm ? await db.collection('tournamentArchives').findOne({ _id: 'arch_' + mm[1] },
            { projection: { eventId: 1, 'players.uid': 1, 'players.email': 1, 'players.name': 1, 'matches.round': 1, 'matches.idx': 1, 'matches.p1uid': 1, 'matches.p2uid': 1 } }) : null;
          const am = arch && Array.isArray(arch.matches) ? arch.matches.find((x) => x && String(x.round) === mm[2] && String(x.idx) === mm[3]) : null;
          if (!am) { res.status(404).json({ error: '找不到這場對戰', code: 'friends-match-not-found' }); return null; }
          eventId = arch.eventId;
          if (am.p1uid === me.uid) oppUid = am.p2uid; else if (am.p2uid === me.uid) oppUid = am.p1uid;
          else { res.status(403).json({ error: '只能對自己對戰過的對手送出好友邀請', code: 'friends-not-in-match' }); return null; }
          const pl = (arch.players || []).find((p) => p && p.uid === oppUid);
          if (pl) { oppName = pl.name; }
          if (pl && pl.email) {
            const oe = _frNormEmail(pl.email);
            if (!oe) { res.status(409).json({ error: '對方沒有 email 帳號，無法加為好友', code: 'friends-opponent-anonymous' }); return null; }
            return { email: oe, nick: _frNick(oppName), myNick: null, via: 'battle' };
          }
        }
        if (!oppUid) { res.status(409).json({ error: '對戰位上沒有對手（輪空）', code: 'friends-opponent-missing' }); return null; }
        const reg = await db.collection('tournamentRegistrations').findOne({ _id: eventId + '__' + oppUid }, { projection: { email: 1, name: 1 } });
        const oe = _frNormEmail(reg && reg.email);
        if (!oe) { res.status(409).json({ error: '對方沒有 email 帳號，無法加為好友', code: 'friends-opponent-anonymous' }); return null; }
        return { email: oe, nick: _frNick(reg.name) || _frNick(oppName), myNick: _frNick(myName), via: 'battle' };
      }
      if (typeof b.email === 'string' && b.email.trim()) {
        const te = _frNormEmail(b.email);
        if (!te) { res.status(400).json({ error: 'email 格式不正確', code: 'friends-bad-email' }); return null; }
        // ⭐ 站長裁定：查無此帳號**明講**＋限流（每人每分鐘 3 次、每天 30 次）；限流在查詢之前消耗。
        if (!_frEmailRateCheck(me.email)) { res.status(429).json({ error: '用 email 加好友的次數過於頻繁（每分鐘 3 次、每天 30 次）', code: 'friends-rate-limited' }); return null; }
        if (te === me.email) { res.status(400).json({ error: '不能加自己為好友', code: 'friends-self' }); return null; }
        // 先查對照表（零網路），查不到才走 Firebase Auth（⚠ Auth 不是 Firestore，不吃讀取額度；有快取）
        // v1.37【2】：對照表只當「帳號存在」的判據，**不再拿它的 nick**（可被冒名竄改）；nick 留空，
        //   對方 accept 時會用驗過 token 的暱稱補上（accept 端既有邏輯）。Auth 路徑的 displayName 是可信來源，照用。
        const idn = await db.collection(FR_ID_COLL).findOne({ _id: te }, { projection: { _id: 1 } });
        if (idn) return { email: te, nick: null, myNick: null, via: 'email' };
        const au = await _frAuthLookup(te);
        if (!au.exists) { res.status(404).json({ error: '查無此 email 的帳號', code: 'friends-no-such-account' }); return null; }
        return { email: te, nick: _frAuthNick(au.name, te), myNick: null, via: 'email' };
      }
      res.status(400).json({ error: '需要 roomCode、matchId 或 email 其中之一', code: 'friends-bad-request' });
      return null;
    }
    const _frAuthCache = new Map();   // email -> { at, exists, name }
    async function _frAuthLookup(email) {
      const now = Date.now();
      const c = _frAuthCache.get(email);
      if (c && now - c.at < FR_AUTH_LOOKUP_TTL_MS) return c;
      if (_frAuthCache.size > 2000) _frAuthCache.clear();
      let out = { at: now, exists: false, name: null };
      try {
        if (TADMIN && TADMIN.apps && TADMIN.apps.length) {
          const u = await TADMIN.auth().getUserByEmail(email);
          out = { at: now, exists: !!(u && u.uid), name: (u && u.displayName) || null };
        }
      } catch (e) {
        // user-not-found ⇒ 明確不存在；其他錯誤（網路）不快取太久：視為不存在但 30 秒後可重試
        const nf = e && (e.code === 'auth/user-not-found' || /not.?found/i.test(String(e.message || '')));
        out = { at: nf ? now : now - FR_AUTH_LOOKUP_TTL_MS + 30000, exists: false, name: null };
      }
      _frAuthCache.set(email, out);
      return out;
    }
    // ── 端點 ─────────────────────────────────────────────────────────────────
    // GET /api/friends/list：我的好友（accepted）＋待我確認（pending 且我不是 requester）＋我送出的（pending 且我是 requester）＋我封鎖的
    app.get('/api/friends/list', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const q = { $or: [{ a: me.email }, { b: me.email }], status: { $in: ['accepted', 'pending', 'blocked'] } };
        const cur = c.find(q, { projection: { _id: 1, a: 1, b: 1, status: 1, requester: 1, blockedBy: 1, nickA: 1, nickB: 1, aliasByA: 1, aliasByB: 1, addedVia: 1, createdAt: 1, updatedAt: 1, fid: 1 } }).limit(FR_LIST_CAP);
        const docs = []; let n = 0;
        for await (const d of cur) {
          if (d.status === 'blocked' && d.blockedBy !== me.email) continue;   // 被封鎖方看不到任何痕跡
          docs.push(d);
          const y = me.yield(++n); if (y) await y;
        }
        // email → 最近 uid（供 client 比對大廳 seats[].uid；一發 $in，走 _id 索引）
        const others = docs.map((d) => (d.a === me.email ? d.b : d.a));
        const ident = new Map();
        if (others.length) {
          const ic = db.collection(FR_ID_COLL).find({ _id: { $in: others } }, { projection: { _id: 1, uid: 1, uids: 1 } }).limit(FR_LIST_CAP);   // v1.37：不再讀 nick
          let k = 0;
          for await (const d of ic) { ident.set(d._id, d); const y = me.yield(++k); if (y) await y; }
        }
        // ⭐v1.41【B】「最後一次使用的暱稱」：一發批次查詢（⚠ 絕不 per-friend 各查一次）；沒索引 ⇒ 回空 Map ⇒ 全部退回快照。
        const latest = await _frLatestNicks(others, me.yield);
        // ⭐v1.44【v6.300】「正在錦標賽對戰中」：全站共用 5 秒快照（三發固定查詢，與好友人數無關；索引缺席 ⇒ null ⇒ 一律 false）。
        const tplay = await _frTournPlayingEmails(me.yield);
        // ⭐v1.45【v6.302】「這位好友此刻所在的休閒房」：全站共用 5 秒快照（一發固定查詢，與好友人數無關）。
        //   ⚠⚠ 回 null ＝ 伺服器答不出來（索引沒過／查詢出錯）⇒ 底下**一個 roomId 欄位都不寫**
        //     ⇒ client 退回 v6.301 的 uid 比對；有 Map ⇒ 查不到的人明確寫 null（client 據此把按鈕灰掉）。
        const rmap = await _frRoomsByEmail(me.yield);
        const friends = [], incoming = [], outgoing = [], blocked = [];
        for (const d of docs) {
          const p = _frPublic(d, me.email, ident);
          // ⭐v1.41 顯示優先序：① p.alias（我給的備註名，**伺服器不合併**，留給 UI 套用並同時顯示「原暱稱」）
          //   → ② TREGS 最新報名暱稱 → ③ friendships 的 nickA/nickB 快照（_frPublic 已填）→ ④「玩家」（_frPublic 已填）。
          const _oe = d.a === me.email ? d.b : d.a;
          const _ln = latest.get(_oe);
          if (_ln) p.nick = _ln;
          // ⭐v1.44【v6.300】⚠⚠ 只有 accepted 才帶 inTournament（被封鎖／待確認／送出中一律不帶這個欄位）；
          //   ⚠⚠⚠ 只回布林，絕不回賽事名稱／對手／房號／matchId／uid。
          if (d.status === 'accepted') {
            p.inTournament = !!(tplay && tplay.has(_oe));
            // ⭐v1.45【v6.302】⚠⚠⚠ 只回**房號字串**，絕不回房名／房主／對手／任何 email。
            //   ⚠⚠ 「欄位不存在」≠「欄位是 null」：rmap 為 null（伺服器答不出來）⇒ 連 key 都不寫；
            //     rmap 有值但這位好友不在任何 lobby／playing 房 ⇒ 明確寫 null。
            if (rmap) p.roomId = rmap.get(_oe) || null;
            friends.push(p);
          }
          else if (d.status === 'pending') (d.requester === me.email ? outgoing : incoming).push(p);
          else if (d.status === 'blocked') blocked.push(p);
        }
        res.json({ friendsApi: 1, me: { uid: me.uid, nick: me.nick }, friends, incoming, outgoing, blocked, limit: FR_MAX_FRIENDS, truncated: docs.length >= FR_LIST_CAP });
      } catch (e) { _frFail(res, e, 'list'); }
    });
    // POST /api/friends/request {roomCode} | {matchId} | {email}
    app.post('/api/friends/request', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const tgt = await _frResolveTarget(req.body, me, res); if (!tgt) return;
        if (tgt.email === me.email) return res.status(400).json({ error: '不能加自己為好友', code: 'friends-self' });
        const c = db.collection(FR_COLL);
        const pid = _frPairId(me.email, tgt.email);
        const now = Date.now();
        const cur = await c.findOne({ _id: pid });
        // ⚠ 封鎖：被封鎖方的任何請求**靜默失敗**（回 200 但 DB 一個位元都不動，不讓對方知道被封鎖）
        if (cur && cur.status === 'blocked') {
          if (cur.blockedBy === me.email) return res.status(409).json({ error: '你已封鎖對方，請先解除封鎖', code: 'friends-blocked-by-you', friendsApi: 1 });
          return res.json({ ok: true, friendsApi: 1, status: 'pending' });
        }
        if (cur && cur.status === 'accepted') return res.json({ ok: true, friendsApi: 1, status: 'accepted', already: true, fid: cur.fid || _frFid(pid) });
        if (cur && cur.status === 'pending') {
          if (cur.requester === me.email) return res.json({ ok: true, friendsApi: 1, status: 'pending', already: true, fid: cur.fid || _frFid(pid) });
          // 對方已先邀我 ⇒ 雙方都要 ⇒ 直接成立（同時檢查雙方上限）
          if (await _frCountAccepted(me.email) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '好友已達上限（' + FR_MAX_FRIENDS + ' 人）', code: 'friends-limit-reached', friendsApi: 1 });
          if (await _frCountAccepted(tgt.email) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '對方的好友已達上限', code: 'friends-target-full', friendsApi: 1 });
          await c.updateOne({ _id: pid, status: 'pending' }, { $set: { status: 'accepted', acceptedAt: now, updatedAt: now } });
          return res.json({ ok: true, friendsApi: 1, status: 'accepted', fid: cur.fid || _frFid(pid) });
        }
        // v1.37【5】冷卻只擋**被拒的那一方**（rejected 列的 requester）；拒絕方自己想邀回去 ⇒ 放行（建立新的 pending，requester 換成他）。
        if (cur && cur.status === 'rejected' && cur.requester === me.email && typeof cur.rejectedAt === 'number' && now - cur.rejectedAt < FR_REJECT_COOLDOWN_MS) {
          return res.status(429).json({ error: '對方最近拒絕過這個邀請，24 小時後才能再送出', code: 'friends-cooldown', friendsApi: 1 });
        }
        if (await _frCountAccepted(me.email) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '好友已達上限（' + FR_MAX_FRIENDS + ' 人）', code: 'friends-limit-reached', friendsApi: 1 });
        if (await _frCountAccepted(tgt.email) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '對方的好友已達上限', code: 'friends-target-full', friendsApi: 1 });
        const a = me.email < tgt.email ? me.email : tgt.email, b = me.email < tgt.email ? tgt.email : me.email;
        const nickA = a === me.email ? (tgt.myNick || me.nick) : tgt.nick;
        const nickB = b === me.email ? (tgt.myNick || me.nick) : tgt.nick;
        const doc = { _id: pid, fid: _frFid(pid), a, b, status: 'pending', requester: me.email, blockedBy: null, nickA: nickA || null, nickB: nickB || null, addedVia: tgt.via, createdAt: cur ? (cur.createdAt || now) : now, updatedAt: now };
        // ⚠ 用 replaceOne+upsert 而不是 insertOne：rejected 冷卻期滿要重用同一列（同一對只准一筆）
        await c.replaceOne({ _id: pid }, doc, { upsert: true });
        res.json({ ok: true, friendsApi: 1, status: 'pending', fid: doc.fid });
      } catch (e) { _frFail(res, e, 'request'); }
    });
    /**
     * v1.39 刪掉一段關係的私聊（站長裁定：解除好友就連對話一起刪）。⚠⚠ 全站唯一被授權刪除既有資料的路徑。
     *   ・room 一律 **等值** 'dm:' + fid（fid 先驗格式；絕不用前綴／$regex）⇒ room:'lobby' 與其他 fid 的對話一筆都碰不到。
     *   ・失敗只 log、回 -1，**絕不 throw**（呼叫端的關係列已經刪掉，這裡失敗不能讓 remove／unblock 整支變 500）。
     *   ・字面 'tournamentChat'／'dm:' 與 DM 區塊的 FR_DM_COLL／FR_DM_ROOM_PREFIX 相同（守衛比對）；不直接引用那兩個 const，
     *     因為 DM 區塊在本區塊之後、且守衛會單獨抽本區塊實跑（引用會變 TDZ／ReferenceError）。
     */
    async function _frPurgeDm(fid, why) {
      if (typeof fid !== 'string' || !/^[0-9a-f]{8,32}$/.test(fid)) return 0;
      try {
        const r = await db.collection('tournamentChat').deleteMany({ room: 'dm:' + fid });
        return (r && typeof r.deletedCount === 'number') ? r.deletedCount : 0;
      } catch (e) {
        console.warn('[friends] purge dm failed (' + why + ', fid=' + fid + '): ' + (e && e.message));
        return -1;
      }
    }
    /** 用 fid 在「我自己的列」裡找那一筆（a/b＝我 ⇒ 走索引；fid 只在這個小集合內過濾）。 */
    async function _frFindMine(c, me, fid) {
      if (typeof fid !== 'string' || !/^[0-9a-f]{8,32}$/.test(fid)) return null;
      return await c.findOne({ fid, $or: [{ a: me }, { b: me }] });
    }
    // POST /api/friends/accept {fid}
    app.post('/api/friends/accept', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const cur = await _frFindMine(c, me.email, req.body && req.body.fid);
        if (!cur) return res.status(404).json({ error: '找不到這筆邀請', code: 'friends-not-found', friendsApi: 1 });
        if (cur.status === 'blocked') return res.json({ ok: true, friendsApi: 1 });   // 靜默
        if (cur.status !== 'pending' || cur.requester === me.email) return res.status(409).json({ error: '這筆邀請不是待你確認的狀態', code: 'friends-not-pending', friendsApi: 1 });
        const other = cur.a === me.email ? cur.b : cur.a;
        if (await _frCountAccepted(me.email) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '好友已達上限（' + FR_MAX_FRIENDS + ' 人）', code: 'friends-limit-reached', friendsApi: 1 });
        if (await _frCountAccepted(other) >= FR_MAX_FRIENDS) return res.status(409).json({ error: '對方的好友已達上限', code: 'friends-target-full', friendsApi: 1 });
        const now = Date.now();
        const $set = { status: 'accepted', acceptedAt: now, updatedAt: now };
        if (me.nick) $set[cur.a === me.email ? 'nickA' : 'nickB'] = me.nick;
        await c.updateOne({ _id: cur._id, status: 'pending' }, { $set });
        res.json({ ok: true, friendsApi: 1, status: 'accepted', fid: cur.fid });
      } catch (e) { _frFail(res, e, 'accept'); }
    });
    // POST /api/friends/reject {fid}：留一列 rejected（24 小時冷卻的依據；list 不回它）
    app.post('/api/friends/reject', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const cur = await _frFindMine(c, me.email, req.body && req.body.fid);
        if (!cur) return res.status(404).json({ error: '找不到這筆邀請', code: 'friends-not-found', friendsApi: 1 });
        if (cur.status === 'blocked') return res.json({ ok: true, friendsApi: 1 });
        if (cur.status !== 'pending' || cur.requester === me.email) return res.status(409).json({ error: '這筆邀請不是待你確認的狀態', code: 'friends-not-pending', friendsApi: 1 });
        const now = Date.now();
        await c.updateOne({ _id: cur._id, status: 'pending' }, { $set: { status: 'rejected', rejectedAt: now, updatedAt: now } });
        res.json({ ok: true, friendsApi: 1, status: 'rejected', fid: cur.fid });
      } catch (e) { _frFail(res, e, 'reject'); }
    });
    // POST /api/friends/remove {fid}：⭐ 真刪除（deleteOne）friendships 那一列；v1.39 起成功後一併刪 room='dm:'+fid 的私聊（_frPurgeDm）
    app.post('/api/friends/remove', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const cur = await _frFindMine(c, me.email, req.body && req.body.fid);
        if (!cur) return res.status(404).json({ error: '找不到這位好友', code: 'friends-not-found', friendsApi: 1 });
        if (cur.status === 'blocked') {
          if (cur.blockedBy === me.email) return res.status(409).json({ error: '這是封鎖狀態，請用解除封鎖', code: 'friends-use-unblock', friendsApi: 1 });
          return res.json({ ok: true, friendsApi: 1 });   // 被封鎖方：靜默，且**絕不**讓他刪掉封鎖列
        }
        // v1.37【3】rejected 列是 24 小時冷卻的唯一依據 —— 冷卻期內誰都不能 remove（被拒方拿 request 回應裡的 fid 刪掉它就能立刻重送）；
        //   冷卻已過才准刪（那時本來就可以重送，刪掉等於歸零）。
        if (cur.status === 'rejected' && typeof cur.rejectedAt === 'number' && Date.now() - cur.rejectedAt < FR_REJECT_COOLDOWN_MS) {
          return res.status(409).json({ error: '這筆邀請已被拒絕，24 小時內無法移除或重送', code: 'friends-not-removable', friendsApi: 1 });
        }
        const del = await c.deleteOne({ _id: cur._id, $or: [{ a: me.email }, { b: me.email }] });
        // v1.39 站長裁定：解除好友就連對話一起刪 —— 只在那一列**真的刪掉**之後才刪；失敗只 log（_frPurgeDm 不 throw）。
        if (del && del.deletedCount > 0) await _frPurgeDm(cur.fid || _frFid(cur._id), 'remove');
        res.json({ ok: true, friendsApi: 1, removed: true });
      } catch (e) { _frFail(res, e, 'remove'); }
    });
    // POST /api/friends/block {fid} | {roomCode} | {matchId} | {email}：任何狀態都可封鎖（沒有關係也可以）
    app.post('/api/friends/block', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const now = Date.now();
        let cur = null, other = null, nick = null, via = null;
        if (req.body && typeof req.body.fid === 'string') {
          cur = await _frFindMine(c, me.email, req.body.fid);
          if (!cur) return res.status(404).json({ error: '找不到這位玩家', code: 'friends-not-found', friendsApi: 1 });
          other = cur.a === me.email ? cur.b : cur.a;
        } else {
          const tgt = await _frResolveTarget(req.body, me, res); if (!tgt) return;
          if (tgt.email === me.email) return res.status(400).json({ error: '不能封鎖自己', code: 'friends-self', friendsApi: 1 });
          other = tgt.email; nick = tgt.nick; via = tgt.via;
          cur = await c.findOne({ _id: _frPairId(me.email, other) });
        }
        if (cur && cur.status === 'blocked') {
          if (cur.blockedBy === me.email) return res.json({ ok: true, friendsApi: 1, status: 'blocked', already: true, fid: cur.fid });
          return res.json({ ok: true, friendsApi: 1 });   // 對方已封鎖我：靜默（不覆蓋、不透露）
        }
        const pid = _frPairId(me.email, other);
        const a = me.email < other ? me.email : other, b = me.email < other ? other : me.email;
        const doc = {
          _id: pid, fid: _frFid(pid), a, b, status: 'blocked', requester: cur ? cur.requester : me.email, blockedBy: me.email,
          nickA: cur ? cur.nickA : (a === me.email ? me.nick : nick), nickB: cur ? cur.nickB : (b === me.email ? me.nick : nick),
          addedVia: cur ? cur.addedVia : via, createdAt: cur ? (cur.createdAt || now) : now, updatedAt: now, blockedAt: now,
        };
        // v1.37【3】從 rejected 轉成 blocked 時把 rejectedAt 帶著走：unblock 時才有依據把冷卻還原（否則 block→unblock＝繞過冷卻）
        if (cur && cur.status === 'rejected' && typeof cur.rejectedAt === 'number') doc.rejectedAt = cur.rejectedAt;
        await c.replaceOne({ _id: pid }, doc, { upsert: true });
        res.json({ ok: true, friendsApi: 1, status: 'blocked', fid: doc.fid });
      } catch (e) { _frFail(res, e, 'block'); }
    });
    // POST /api/friends/unblock {fid}：只有封鎖方可解除；解除＝真刪除那一列（關係歸零，要重新邀請）；v1.40 起真刪分支一併刪 room='dm:'+fid 的私聊（_frPurgeDm）
    app.post('/api/friends/unblock', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const cur = await _frFindMine(c, me.email, req.body && req.body.fid);
        if (!cur || cur.status !== 'blocked') return res.status(404).json({ error: '找不到這筆封鎖', code: 'friends-not-found', friendsApi: 1 });
        if (cur.blockedBy !== me.email) return res.json({ ok: true, friendsApi: 1 });   // 被封鎖方：靜默
        // v1.37【3】這一列在封鎖前是 rejected 且冷卻未過 ⇒ 還原成 rejected（保留 rejectedAt／requester），不刪 —— 否則被拒方
        //   用「block 再 unblock」兩步就能把冷卻清掉。冷卻已過 ⇒ 照舊真刪除（關係歸零）。
        const _now = Date.now();
        if (typeof cur.rejectedAt === 'number' && _now - cur.rejectedAt < FR_REJECT_COOLDOWN_MS) {
          await c.updateOne({ _id: cur._id, status: 'blocked', blockedBy: me.email }, { $set: { status: 'rejected', blockedBy: null, updatedAt: _now } });
          return res.json({ ok: true, friendsApi: 1, removed: true });
        }
        const del = await c.deleteOne({ _id: cur._id, status: 'blocked', blockedBy: me.email });
        // v1.40 站長裁定：解除封鎖（真刪分支）也連對話一起刪 —— 與 remove 同一條紀律：只在那一列**真的刪掉**之後才刪；失敗只 log（_frPurgeDm 不 throw）。
        //   ⚠ 上面冷卻內「還原成 rejected」的分支已經 return，走不到這裡 ⇒ 列還在就不刪。
        if (del && del.deletedCount > 0) await _frPurgeDm(cur.fid || _frFid(cur._id), 'unblock');
        res.json({ ok: true, friendsApi: 1, removed: true });
      } catch (e) { _frFail(res, e, 'unblock'); }
    });
    // POST /api/friends/alias {fid, alias}：⭐v1.41【A】我自己幫這位好友取的備註名（LINE 那種）。
    //   ⚠⚠⚠ **對方絕對看不到** —— 只寫／只讀我這一側的欄位（a 那一側寫 aliasByA），_frPublic 也只回我這一側。
    //   ⚠ 只准 accepted（pending／rejected／我封鎖的都不是「好友」⇒ 409）；被封鎖方靜默 200 且零寫入。
    //   ⚠ 空字串／全空白／非字串 ⇒ $unset **我自己那一側**（清除備註名），絕不動對方的欄位、也絕不動 status／nickA／nickB。
    app.post('/api/friends/alias', async (req, res) => {
      try {
        const me = await _frGate(req, res); if (!me) return;
        const c = db.collection(FR_COLL);
        const cur = await _frFindMine(c, me.email, req.body && req.body.fid);
        if (!cur) return res.status(404).json({ error: '找不到這位好友', code: 'friends-not-found', friendsApi: 1 });
        if (cur.status === 'blocked' && cur.blockedBy !== me.email) return res.json({ ok: true, friendsApi: 1 });   // 靜默：一個位元都不寫
        if (cur.status !== 'accepted') return res.status(409).json({ error: '只能為好友設定備註名', code: 'friends-alias-not-friend', friendsApi: 1 });
        const alias = _frAlias(req.body && req.body.alias);
        const field = cur.a === me.email ? 'aliasByA' : 'aliasByB';
        const now = Date.now();
        if (alias) await c.updateOne({ _id: cur._id, status: 'accepted' }, { $set: { [field]: alias, updatedAt: now } });
        else await c.updateOne({ _id: cur._id, status: 'accepted' }, { $unset: { [field]: '' }, $set: { updatedAt: now } });
        res.json({ ok: true, friendsApi: 1, fid: cur.fid || _frFid(cur._id), alias: alias || null });
      } catch (e) { _frFail(res, e, 'alias'); }
    });
    // ── admin：開關（比照 redact／longpoll 的 isTournAdmin gate；⚠ 不受開關本身 gate，否則關了就打不開）──
    //   ⚠ 路徑掛在 /api/friends 字首（理由見區塊開頭 ③）。
    app.get('/api/friends/admin/config', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        _frCfgAt = 0;
        res.json({ enabled: await friendsEnabled(), friendsApi: 1, maxFriends: FR_MAX_FRIENDS });
      } catch (e) { _frFail(res, e, 'admin-config'); }
    });
    app.post('/api/friends/admin/config', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        if (typeof b.enabled !== 'boolean') return res.status(400).json({ error: '需要 enabled（true/false）' });
        await db.collection('tournamentConfig').updateOne({ _id: FR_CFG_ID }, { $set: { enabled: b.enabled, updatedAt: Date.now() } }, { upsert: true });
        _frCfgAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, enabled: await friendsEnabled(), friendsApi: 1 });
      } catch (e) { _frFail(res, e, 'admin-config'); }
    });
    console.log('[friends] endpoints registered (v1.45) enabled-by-default=false');
    // <<< PTCG-FRIENDS-BLOCK-END

    // >>> PTCG-FRIENDS-DM-BLOCK-START  (守衛 test-v6287-friends-dm.mjs 會把 FRIENDS 區塊＋這一段一起抽出來實跑)
    // ══ v1.38（v6.287）好友私聊【P0：純伺服器端＋admin 檢視，玩家完全無感】═══════════════════
    //   站長需求：「好友要能在沒有開房間的狀況下，直接密語私聊」。本版只上伺服器端（src/ 只動 version.ts），
    //   鐵律：client 送新欄位一律 server 先上；下一版 client 靠哨兵 friendsDm:1 決定顯不顯示聊天面板。
    //   站長已裁定：admin 完全看得到私聊內容（比照休閒房聊天）／即時性 3 秒且只在聊天視窗開著時輪詢
    //   （沿用 v6.216 的 204 零 body 手法）／對戰中未讀提示本版不做／全部 Oracle MongoDB、零 Firebase。
    //   ① 訊息存哪：沿用 tournamentChat，room key＝'dm:' + fid（fid＝v6.282 的 pair hash）。
    //      ⭐ 自己查證過的三件事（2026-09-02，BASE 5271432d）：
    //        ・既有索引 {room:1, ts:1}（v0.57，在錦標賽區塊啟動時建、best-effort catch）正好就是 {room, ts>since} 要走的索引。
    //        ・全 repo 會刪／改 tournamentChat 的地方只有兩處，且都只過濾 room:'lobby'：
    //            pruneLobbyChat 的 deleteMany({ room:'lobby', ts:{$lt} })、
    //            POST /api/tournament/admin/chat/clear 的 deleteMany({ room:'lobby' })。
    //          ⇒ 'dm:*' 不會被誤刪（守衛把這兩段出貨碼抽出來對假資料實跑，斷言 dm 筆數不變）。
    //        ・doc 只存 side:'a'|'b'（相對 pair id）**不存 email**；玩家端回應只回 {id, mine, text, ts}。
    //   ② ⚠⚠⚠ TTL 的陷阱：MongoDB 的 TTL monitor **只會刪 BSON Date 型別**的欄位；tournamentClientDiag 的
    //      TTL 索引建在 ts 上，而 ts 存的是 Date.now()（數字）⇒ 那個「7 天自動清」從來沒有生效過（另案，本版不修）。
    //      ⇒ 私聊一律寫 expireAt: new Date(now + 90 天)，並在 tournamentChat 上建 {expireAt:1}+expireAfterSeconds:0
    //         （既有 lobby 訊息沒有 expireAt 欄位 ⇒ TTL monitor 不會碰它們；索引建構跑在 mongod 行程、不 await、.catch() 兜底）。
    //   ③ 端點（全部掛在 /api/friends 字首 —— 錦標賽區塊的三把 sha256 鎖以第一支 /api/tournament 的 app.get 字面當錨點，
    //      本區塊整段插在 FRIENDS 區塊之後、/api/tournament/join 之前 ⇒ 錦標賽區塊逐位元未動）：
    //        POST /api/friends/dm/send {fid, text}
    //        GET  /api/friends/dm/list?fid=&since=&before=   —— since>0 且無新訊息 ⇒ 204 零 body；首發回最新 50 則＋before 分頁
    //        GET  /api/friends/admin/dm[?fid=&before=]        —— isTournAdmin；總覽（誰對誰、幾則、最後時間）／展開單一對話
    //        GET/POST /api/friends/admin/dm-config             —— 子開關 friendsConfig.dm（⚠ 預設 false）
    //      ⚠⚠ fid 由兩個已知 email 就算得出來 ⇒ 每次讀寫都走 _frFindMine（a/b＝我 過濾）；只驗 room key 等於沒驗。
    //      只有 status==='accepted' 才能收發，其餘 403（含「關係已不存在」：被封鎖方看到的與被解除好友一模一樣，不洩漏封鎖）；
    //      被封鎖方 send ⇒ 回 200 但一個位元都不寫（比照既有靜默失敗）。
    //   ④ 防濫用：200 字（與兩套既有聊天一致）；\s+ 折單空白；每人 1.2 秒 1 則＋每分鐘 20 則＋每天 500 則（記憶體 Map，
    //      比照 _frEmailRateCheck）；限流在文字驗證之後、DB 查詢之前消耗。
    //   ⑤ 開關：friendsConfig.dm 子開關（預設 false）；關閉 ⇒ 503 且**不帶哨兵**；順序＝好友總開關 → dm 子開關 → 身分
    //      （兩個開關都關著時連 Firebase token 都不驗）。admin 端點不受開關 gate（否則關了就打不開）。
    //   ⑥ ⚠⚠ 絕不拖累錦標賽（pm2 fork_mode 單 instance）：玩家端每發最多 50 則、走 {room,ts} 索引；
    //      admin 總覽用 aggregate 在 mongod 行程分組（$match 前綴 → $group → $sort → $limit 硬上限＋1），node 端只逐筆
    //      走中央 adminScanYield（app.locals，取不到 fail-closed 503）；超過上限回 truncated:true（絕不靜默截斷）；
    //      friendships 補 {fid:1} 索引（admin 用 fid $in 反查 a/b；玩家端仍走 a/b 索引）。
    //   ⑦ 兩條白名單分開：玩家端 _frDmPublic() 永不含 email；admin 端 _frDmAdminRow() 可含 email（admin 本來就到處有 email）。
    //   ⚠⚠ 本區塊沒有任何刪除或改寫既有資料的路徑（只 insertOne 進 tournamentChat、只 $set friendsConfig.dm）；
    //      v1.39 起唯一的刪除在 FRIENDS 區塊的 remove → _frPurgeDm（等值 room:'dm:'+fid）；v1.40 起 unblock 的真刪分支也接同一支。
    //   ⚠ P1（client 聊天面板）動工前要知道：純文字渲染禁 {@html}；輪詢只在面板開著時 3 秒一發、關掉零請求；
    //      since 用「我已有的最後一則 ts」；204 不帶哨兵是正常（哨兵只在 200 上）；同一對玩家永遠用同一個 fid，但 remove（v1.39）／unblock 真刪（v1.40）都會把對話刪掉 ⇒ 加回後從零開始。
    const FR_DM_COLL = 'tournamentChat';                  // ⭐ 沿用（理由見 ①）
    const FR_DM_ROOM_PREFIX = 'dm:';
    const FR_DM_TTL_MS = 90 * 24 * 60 * 60 * 1000;         // 保留 90 天（站長裁定）
    const FR_DM_MAX_LEN = 200;                             // 與 /api/tournament/chat、休閒房聊天一致
    const FR_DM_PAGE = 50;                                 // 玩家端每發最多 50 則
    const FR_DM_RATE_GAP_MS = 1200, FR_DM_RATE_MIN = 20, FR_DM_RATE_DAY = 500;   // 每人 1.2 秒 1 則／每分鐘 20／每天 500
    const FR_DM_ADMIN_CONV_CAP = 500;                      // admin 總覽硬上限（對話數）
    const FR_DM_ADMIN_PAGE = 200;                          // admin 展開單一對話每發最多 200 則
    // ── 索引：比照 FRIENDS 區塊 —— 只在服務啟動時 lazy 建一次、不 await、.catch() 兜底 ──
    //   ⚠ {expireAt:1}+expireAfterSeconds:0 才是「到點就刪」的正確寫法（tournamentReplayTurns 同款）；
    //     既有 lobby 訊息沒有 expireAt 欄位 ⇒ TTL monitor 不會碰它們。
    try {
      db.collection(FR_DM_COLL).createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { /* best-effort，已存在即略過 */ });
      db.collection(FR_COLL).createIndex({ fid: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    } catch (e) { /* db 尚未就緒時略過，不影響服務啟動 */ }
    // ── 子開關（⚠ 預設 false；只有 tournamentConfig.friendsConfig.dm === true 才開；10 秒快取同 friendsEnabled）──
    let _frDmFlag = false, _frDmAt = 0;
    async function friendsDmEnabled() {
      const now = Date.now();
      if (now - _frDmAt < FR_CFG_TTL_MS) return _frDmFlag;
      try {
        const d = await db.collection('tournamentConfig').findOne({ _id: FR_CFG_ID });
        _frDmFlag = !!(d && d.dm === true);
      } catch (e) { /* 讀不到就維持現值 */ }
      _frDmAt = now;
      return _frDmFlag;
    }
    /** 端點共用前置：好友總開關（503）→ dm 子開關（503，不帶哨兵）→ 身分／讓路（_frGate）。回 null 表示已回應。 */
    async function _frDmGate(req, res) {
      if (typeof db === 'undefined' || !db) { res.status(503).json({ error: 'db not ready', code: 'friends-db-not-ready' }); return null; }
      if (!(await friendsEnabled())) { res.status(503).json({ error: '好友功能尚未開放', code: 'friends-disabled' }); return null; }
      if (!(await friendsDmEnabled())) { res.status(503).json({ error: '好友私聊尚未開放', code: 'friends-dm-disabled' }); return null; }
      return await _frGate(req, res);
    }
    // ── 限流（記憶體；key＝我的 email）：1.2 秒間隔＋每分鐘 20＋每天 500 ──
    const _frDmRate = new Map();   // email -> { last, m: [ts...], d: [ts...] }
    function _frDmRateCheck(me, now) {
      now = typeof now === 'number' ? now : Date.now();
      if (_frDmRate.size > 5000) {   // lazy prune：只留最近一天內有活動的
        for (const [k, v] of _frDmRate) { if (!v.d.length || now - v.d[v.d.length - 1] > 86400000) _frDmRate.delete(k); }
      }
      const r = _frDmRate.get(me) || { last: 0, m: [], d: [] };
      r.m = r.m.filter((t) => now - t < 60000);
      r.d = r.d.filter((t) => now - t < 86400000);
      let why = null;
      if (now - r.last < FR_DM_RATE_GAP_MS) why = 'gap';
      else if (r.m.length >= FR_DM_RATE_MIN) why = 'minute';
      else if (r.d.length >= FR_DM_RATE_DAY) why = 'day';
      if (why) { _frDmRate.set(me, r); return why; }
      r.last = now; r.m.push(now); r.d.push(now); _frDmRate.set(me, r);
      return null;
    }
    /** 文字正規化：只收字串（數字／物件一律當空白 ⇒ 400，不讓 '[object Object]' 落地）；\s+ 折成單空白、trim、截 200 字。 */
    function _frDmText(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, FR_DM_MAX_LEN) : ''; }
    /** 找「我有權讀寫的那一段關係」：_frFindMine（a/b＝我）＋ 必須 accepted。回 {cur, room, side} 或 {deny}。 */
    async function _frDmResolve(me, fid) {
      const c = db.collection(FR_COLL);
      const cur = await _frFindMine(c, me.email, fid);
      // ⚠ 關係不存在／pending／rejected／被我封鎖 ⇒ 403 同一個 code（被封鎖方看到的與被解除好友一模一樣，不洩漏封鎖）
      if (!cur) return { deny: 'not-friends' };
      if (cur.status === 'blocked' && cur.blockedBy !== me.email) return { deny: 'silent', cur };   // 被封鎖方：靜默
      if (cur.status !== 'accepted') return { deny: 'not-friends', cur };
      const rfid = cur.fid || _frFid(cur._id);
      return { cur, room: FR_DM_ROOM_PREFIX + rfid, side: cur.a === me.email ? 'a' : 'b', fid: rfid };
    }
    // ── 玩家端回應白名單（⚠⚠ 唯一的對外形狀；永不含 email／side／room）──
    function _frDmPublic(m, mySide) {
      return { id: String(m._id), mine: m.side === mySide, text: typeof m.text === 'string' ? m.text : '', ts: typeof m.ts === 'number' ? m.ts : 0 };
    }
    // ── admin 端回應白名單（可含 email —— admin 專用；與玩家端那份分開，守衛分別斷言）──
    function _frDmAdminRow(m, pair) {
      const from = pair ? (m.side === 'a' ? pair.a : pair.b) : null;
      return { id: String(m._id), side: m.side === 'a' ? 'a' : 'b', from: from || null, text: typeof m.text === 'string' ? m.text : '', ts: typeof m.ts === 'number' ? m.ts : 0, expireAt: (m.expireAt instanceof Date) ? m.expireAt.getTime() : null };
    }
    // ── 端點 ─────────────────────────────────────────────────────────────────
    // POST /api/friends/dm/send {fid, text}
    app.post('/api/friends/dm/send', async (req, res) => {
      try {
        const me = await _frDmGate(req, res); if (!me) return;
        const text = _frDmText(req.body && req.body.text);
        if (!text) return res.status(400).json({ error: '訊息不可空白', code: 'friends-dm-empty', friendsDm: 1 });
        // 限流在文字驗證之後、DB 查詢之前消耗（打錯字不吃額度；洪水不打到 DB）
        const now = Date.now();
        const why = _frDmRateCheck(me.email, now);
        if (why) return res.status(429).json({ error: why === 'gap' ? '發言太快，請稍候' : (why === 'minute' ? '每分鐘最多 ' + FR_DM_RATE_MIN + ' 則私聊' : '今天的私聊額度已用完（每天 ' + FR_DM_RATE_DAY + ' 則）'), code: 'friends-dm-rate-' + why, friendsDm: 1 });
        const r = await _frDmResolve(me, req.body && req.body.fid);
        if (r.deny === 'silent') return res.json({ ok: true, friendsDm: 1 });   // 被封鎖方：回 200 但一個位元都不寫
        if (r.deny) return res.status(403).json({ error: '只能和目前的好友私聊', code: 'friends-dm-not-friends', friendsDm: 1 });
        // ⭐⭐ expireAt 必須是 Date（TTL 只刪 Date 型別；守衛正對照：改成數字要紅）
        const doc = { room: r.room, side: r.side, text, ts: now, expireAt: new Date(now + FR_DM_TTL_MS) };
        const ins = await db.collection(FR_DM_COLL).insertOne(doc);
        res.json({ ok: true, friendsDm: 1, id: String((ins && ins.insertedId) || doc._id || ''), ts: now });
      } catch (e) { _frFail(res, e, 'dm-send'); }
    });
    // GET /api/friends/dm/list?fid=&since=&before=
    //   since>0：只回比 since 新的（升序，最多 50）；**沒有新訊息 ⇒ 204 零 body**（v6.216 手法；client 只在面板開著時 3 秒一發）。
    //   since=0：回「最新」一頁（before>0 ⇒ ts<before 的更舊一頁）＋ hasMore。
    app.get('/api/friends/dm/list', async (req, res) => {
      try {
        const me = await _frDmGate(req, res); if (!me) return;
        const q0 = req.query || {};
        const r = await _frDmResolve(me, typeof q0.fid === 'string' ? q0.fid : '');
        if (r.deny) return res.status(403).json({ error: '只能和目前的好友私聊', code: 'friends-dm-not-friends', friendsDm: 1 });
        const since = Math.max(0, Number(q0.since) || 0);
        const before = Math.max(0, Number(q0.before) || 0);
        const c = db.collection(FR_DM_COLL);
        const proj = { projection: { _id: 1, side: 1, text: 1, ts: 1 } };
        if (since > 0) {
          const docs = await c.find({ room: r.room, ts: { $gt: since } }, proj).sort({ ts: 1 }).limit(FR_DM_PAGE).toArray();
          if (!docs.length) return res.status(204).end();
          return res.json({ friendsDm: 1, fid: r.fid, messages: docs.map((m) => _frDmPublic(m, r.side)), serverNow: Date.now() });
        }
        const q = { room: r.room };
        if (before > 0) q.ts = { $lt: before };
        const docs = (await c.find(q, proj).sort({ ts: -1 }).limit(FR_DM_PAGE).toArray()).reverse();
        const hasMore = docs.length > 0 ? (await c.countDocuments({ room: r.room, ts: { $lt: docs[0].ts } }, { limit: 1 })) > 0 : false;
        res.json({ friendsDm: 1, fid: r.fid, messages: docs.map((m) => _frDmPublic(m, r.side)), hasMore, serverNow: Date.now() });
      } catch (e) { _frFail(res, e, 'dm-list'); }
    });
    // ── admin：檢視（isTournAdmin；不受開關 gate）──
    //   GET /api/friends/admin/dm            總覽：每段對話一列 {fid, a, b, nickA, nickB, status, count, first, last}
    //   GET /api/friends/admin/dm?fid=&before= 展開：該對話最新 200 則（before 分頁）
    app.get('/api/friends/admin/dm', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready', code: 'friends-db-not-ready' });
        const y = app.locals && app.locals._adminScanYield;   // ⚠⚠ 跨 IIFE：handler 執行時才取，取不到 fail-closed
        if (typeof y !== 'function') return res.status(503).json({ error: '讓路 helper 未掛載', code: 'friends-helper-missing' });
        const q0 = req.query || {};
        const c = db.collection(FR_DM_COLL), fc = db.collection(FR_COLL);
        if (typeof q0.fid === 'string' && q0.fid) {
          if (!/^[0-9a-f]{8,32}$/.test(q0.fid)) return res.status(400).json({ error: 'fid 格式不對', friendsDm: 1 });
          const pair = await fc.findOne({ fid: q0.fid }, { projection: { _id: 1, fid: 1, a: 1, b: 1, status: 1, nickA: 1, nickB: 1 } });
          const before = Math.max(0, Number(q0.before) || 0);
          const q = { room: FR_DM_ROOM_PREFIX + q0.fid };
          if (before > 0) q.ts = { $lt: before };
          const docs = (await c.find(q, { projection: { _id: 1, side: 1, text: 1, ts: 1, expireAt: 1 } }).sort({ ts: -1 }).limit(FR_DM_ADMIN_PAGE).toArray()).reverse();
          const out = []; let n = 0;
          for (const m of docs) { out.push(_frDmAdminRow(m, pair)); const w = y(++n); if (w) await w; }
          const hasMore = docs.length > 0 ? (await c.countDocuments({ room: q.room, ts: { $lt: docs[0].ts } }, { limit: 1 })) > 0 : false;
          return res.json({ friendsDm: 1, fid: q0.fid, pair: pair ? { a: pair.a, b: pair.b, nickA: pair.nickA || null, nickB: pair.nickB || null, status: pair.status } : null, messages: out, hasMore, page: FR_DM_ADMIN_PAGE });
        }
        // 總覽：分組在 mongod 行程做（$match 前綴走 {room,ts} 索引 → $group → $sort last desc → $limit 硬上限＋1）
        const groups = await c.aggregate([
          { $match: { room: { $regex: '^' + FR_DM_ROOM_PREFIX } } },
          { $group: { _id: '$room', count: { $sum: 1 }, first: { $min: '$ts' }, last: { $max: '$ts' } } },
          { $sort: { last: -1 } },
          { $limit: FR_DM_ADMIN_CONV_CAP + 1 },
        ]).toArray();
        const truncated = groups.length > FR_DM_ADMIN_CONV_CAP;
        if (truncated) groups.length = FR_DM_ADMIN_CONV_CAP;
        const rows = []; let n = 0;
        for (const g of groups) {
          rows.push({ fid: String(g._id).slice(FR_DM_ROOM_PREFIX.length), count: g.count, first: g.first, last: g.last });
          const w = y(++n); if (w) await w;
        }
        // fid → a/b（走 {fid:1} 索引；一發 $in，硬上限同對話數）
        const pairs = new Map();
        if (rows.length) {
          const cur = fc.find({ fid: { $in: rows.map((r) => r.fid) } }, { projection: { _id: 1, fid: 1, a: 1, b: 1, status: 1, nickA: 1, nickB: 1 } }).limit(FR_DM_ADMIN_CONV_CAP);
          let k = 0;
          for await (const d of cur) { pairs.set(d.fid, d); const w = y(++k); if (w) await w; }
        }
        const conversations = rows.map((r) => {
          const p = pairs.get(r.fid);
          return { fid: r.fid, a: p ? p.a : null, b: p ? p.b : null, nickA: p ? (p.nickA || null) : null, nickB: p ? (p.nickB || null) : null, status: p ? p.status : 'gone', count: r.count, first: r.first, last: r.last };
        });
        res.json({ friendsDm: 1, enabled: await friendsEnabled(), dm: await friendsDmEnabled(), conversations, truncated, cap: FR_DM_ADMIN_CONV_CAP, retentionDays: Math.round(FR_DM_TTL_MS / 86400000) });
      } catch (e) { _frFail(res, e, 'admin-dm'); }
    });
    // ── admin：子開關（比照 /api/friends/admin/config；⚠ 不受開關 gate）──
    app.get('/api/friends/admin/dm-config', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        _frCfgAt = 0; _frDmAt = 0;
        res.json({ enabled: await friendsEnabled(), dm: await friendsDmEnabled(), friendsDm: 1, retentionDays: Math.round(FR_DM_TTL_MS / 86400000) });
      } catch (e) { _frFail(res, e, 'admin-dm-config'); }
    });
    app.post('/api/friends/admin/dm-config', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        if (typeof b.dm !== 'boolean') return res.status(400).json({ error: '需要 dm（true/false）' });
        await db.collection('tournamentConfig').updateOne({ _id: FR_CFG_ID }, { $set: { dm: b.dm, dmUpdatedAt: Date.now() } }, { upsert: true });
        _frCfgAt = 0; _frDmAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, enabled: await friendsEnabled(), dm: await friendsDmEnabled(), friendsDm: 1 });
      } catch (e) { _frFail(res, e, 'admin-dm-config'); }
    });
    console.log('[friends] dm endpoints registered (v1.38) dm-enabled-by-default=false');
    // <<< PTCG-FRIENDS-DM-BLOCK-END
    // >>> v162-casual-reclaim
    // ⭐server v1.62（v6.525，站長 2026-10-11：玩家回報「開房後把網頁關掉重開、重新登入，舊房間進不去」；
    //   站長：「要讓開房的房主可以回去他開過房的舊房間（當然如果他要開新房間也是可以的）」）。
    //   休閒房的座位只用 Oracle 匿名 uid 認人；uid 存在瀏覽器 localStorage，換瀏覽器／無痕／清資料就換一個
    //   ⇒ 回到自己的房會被當成新玩家，坐進 P2 位等一個永遠不會回來的「自己」（＝「進房對手沒反應」）。
    //   玩家端讀到的房間資料 seats[].email 一律被剝掉（v6.220 隱私），所以「用登入 email 認回座位」只能在伺服器做：
    //   ① GET  /api/my-room      ：驗過 Firebase 身分 ⇒ 回「我的 email 現在坐在哪一間房」（只看 p1／p2，
    //      沿用好友功能的 5 秒全站共用快照 _frRoomsByEmail，不多打 DB；索引不在 ⇒ 回應不帶 roomId，絕不 COLLSCAN）。
    //   ② POST /api/my-room/reclaim-seat ：{ roomCode, uid } 驗過 Firebase 身分，且該房 p1／p2 某一座位的 email
    //      與登入 email 相同 ⇒ 把那個座位的 uid 換成呼叫端現在的 Oracle uid（memberUids、hostUid、心跳一起更新），
    //      用 _version 做 CAS（與 PUT /api/rooms/:code 同一個樂觀鎖）。只動 uid，不動名字、牌組、準備狀態、盤面。
    //   ⚠ 只回房號，不回房名／對手／email（房名由 client 從大廳列表或 GET /api/rooms/:code 取）。
    //   ⚠ 不依賴好友功能的開關（friendsEnabled）：這是休閒對戰的功能，好友關閉時也要能用。
    //   ⚠ 安全性：PUT /api/rooms/:code 本來就沒有成員檢查（既有狀況），這兩支只會「比原本更嚴」——
    //      認回座位必須持有該 email 的 Firebase 登入憑證；呼叫端自報的 uid 只能綁到「自己 email 的座位」上。
    const CASUAL_RECLAIM_CAS_TRIES = 4;
    const CASUAL_CODE_RE = /^[A-Z0-9]{1,16}$/;
    async function _casualMe(req, res) {
      if (typeof db === 'undefined' || !db) { res.status(503).json({ error: 'db not ready', code: 'casual-db-not-ready' }); return null; }
      let id = null;
      try { id = await tournIdentity(req); } catch (e) { id = null; }
      const email = id && !id.error && id.verified ? _frNormEmail(id.email) : null;
      if (!email) { res.status(401).json({ error: '需要以 email 帳號登入', code: 'casual-auth-required' }); return null; }
      return { email };
    }
    /** 純函式：該房 p1／p2 中 email 與我相同、而且**還有人坐著**（uid 非空）的座位（多個時取較小的索引）；沒有回 -1。
     *  ⚠ uid 是空的＝那個座位已經離開（離座時 email 可能還殘留）⇒ 不可以認回（不然會把自己拉回已經離開的房）。 */
    function casualSeatByEmail(seats, email) {
      const ss = Array.isArray(seats) ? seats : [];
      for (let i = 0; i < Math.min(FR_ROOM_SEAT_SLOTS, ss.length); i++) {
        if (ss[i] && ss[i].uid && _frNormEmail(ss[i].email) === email) return i;
      }
      return -1;
    }
    /**
     * 純函式：算出認回座位要寫的 $set（不含 _version／updatedAt）。
     *   回 { ok:true, set, changed } 或 { ok:false, status, code, error }。
     *   ⚠ 同一個 uid 已經坐在本房另一個位置（典型：之前被當成新玩家坐進 P2，或先點了觀戰）：
     *     觀戰位（≥2）⇒ 一律清掉（觀戰者本來就可以隨時離席）；
     *     對戰位 ⇒ lobby 清空（還給別人）、對戰中拒絕（不可以動到對局中的座位）。（Fable 審查 P2-1）
     *   ⚠ 心跳整個物件覆寫（不用 'heartbeats.N' 點路徑）：heartbeats 是 null／數字時點路徑會讓整筆更新失敗（Fable 審查 P2-4，真 mongod 實證）。
     */
    function casualReclaimPlan(room, email, uid, now) {
      const st = room && room.status;
      if (st !== 'lobby' && st !== 'playing') return { ok: false, status: 409, code: 'casual-room-closed', error: '這間房已經結束或關閉了' };
      const seats = Array.isArray(room.seats) ? room.seats : [];
      const idx = casualSeatByEmail(seats, email);
      if (idx < 0) return { ok: false, status: 403, code: 'casual-not-your-room', error: '這間房沒有你的座位' };
      if (seats[idx].uid === uid) return { ok: true, set: {}, changed: false, seatIdx: idx };
      const oldUid = seats[idx].uid;
      const other = seats.findIndex((s, i) => i !== idx && s && s.uid === uid);
      if (other >= 0 && other < FR_ROOM_SEAT_SLOTS && st !== 'lobby') return { ok: false, status: 409, code: 'casual-seat-conflict', error: '你在這間房已經有另一個對戰座位' };
      const next = seats.map((s, i) => {
        if (i === idx) return { ...s, uid };
        if (i === other) return { ...s, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' };
        return s;
      });
      const hb = room.heartbeats;
      const hbs = Object.assign({}, (hb && typeof hb === 'object') ? hb : {});
      hbs[idx] = now;
      const set = { seats: next, memberUids: [...new Set(next.map((s) => s && s.uid).filter(Boolean))], heartbeats: hbs };
      if (room.hostUid === oldUid) set.hostUid = uid;
      return { ok: true, set, changed: true, seatIdx: idx };
    }
    app.get('/api/my-room', async (req, res) => {
      try {
        const me = await _casualMe(req, res); if (!me) return;
        const y = (app.locals && typeof app.locals._adminScanYield === 'function') ? app.locals._adminScanYield : () => null;
        const m = await _frRoomsByEmail(y);
        if (!m) return res.json({ myRoomApi: 1 });   // 答不出來（索引不在／查詢失敗）⇒ 不帶 roomId
        const code = m.get(me.email) || null;
        if (!code) return res.json({ myRoomApi: 1, roomId: null });
        // 快照最多 5 秒舊、而且只記 email→房號 ⇒ 用主鍵再確認一次：房還在、狀態對、那個座位還有人坐（離座的不算）
        const cur = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, 'seats.uid': 1, 'seats.email': 1 } });
        const okRoom = !!cur && (cur.status === 'lobby' || cur.status === 'playing') && casualSeatByEmail(cur.seats, me.email) >= 0;
        if (okRoom) return res.json({ myRoomApi: 1, roomId: code });
        // ⭐Fable 審查 P2-2：快照只記「最新一間有我 email 的房」、不看座位有沒有人坐 ⇒ 最新那間是我已經離開的房時，
        //   真正還坐著的舊房會被蓋掉。只有這種情況才另外掃一次（同一條走索引的查詢、同一個上限），只認有人坐的座位。
        if (!(await _frRoomIdxReady())) return res.json({ myRoomApi: 1 });
        const list = await db.collection('rooms')
          .find({ status: { $in: FR_ROOM_STATUSES } }, { projection: { _id: 1, 'seats.uid': 1, 'seats.email': 1 } })
          .limit(FR_ROOM_CAP).sort({ updatedAt: -1 }).toArray();
        const hit = (list || []).find((r) => casualSeatByEmail(r && r.seats, me.email) >= 0);
        return res.json({ myRoomApi: 1, roomId: hit ? String(hit._id) : null });
      } catch (e) {
        console.warn('[casual] my-room 失敗:', e && e.message);
        return res.status(500).json({ error: '查詢失敗', code: 'casual-error' });
      }
    });
    app.post('/api/my-room/reclaim-seat', async (req, res) => {
      try {
        const me = await _casualMe(req, res); if (!me) return;
        const b = req.body || {};
        const code = String(b.roomCode || '').toUpperCase().trim();
        const uid = typeof b.uid === 'string' ? b.uid.trim() : '';
        if (!CASUAL_CODE_RE.test(code)) return res.status(400).json({ error: '房號格式不正確', code: 'casual-bad-code' });
        if (!uid || uid.length > 128) return res.status(400).json({ error: '缺少身分', code: 'casual-bad-uid' });
        const col = db.collection('rooms');
        for (let t = 0; t < CASUAL_RECLAIM_CAS_TRIES; t++) {
          const cur = await col.findOne({ _id: code }, { projection: { status: 1, seats: 1, hostUid: 1, heartbeats: 1, _version: 1 } });
          if (!cur) return res.status(404).json({ error: '找不到這間房（可能已經被清掉了）', code: 'casual-room-not-found' });
          const now = Date.now();
          const plan = casualReclaimPlan(cur, me.email, uid, now);
          if (!plan.ok) return res.status(plan.status).json({ error: plan.error, code: plan.code });
          if (!plan.changed) return res.json({ myRoomApi: 1, ok: true, seatIdx: plan.seatIdx, changed: false });
          const r = await col.updateOne({ _id: code, _version: cur._version },
            { $set: { ...plan.set, _version: (cur._version || 0) + 1, updatedAt: now } });
          if (r && r.matchedCount === 1) return res.json({ myRoomApi: 1, ok: true, seatIdx: plan.seatIdx, changed: true });
        }
        return res.status(409).json({ error: '房間正在更新，請再試一次', code: 'casual-busy' });
      } catch (e) {
        console.warn('[casual] reclaim-seat 失敗:', e && e.message);
        return res.status(500).json({ error: '認回座位失敗', code: 'casual-error' });
      }
    });
    console.log('[casual] reclaim endpoints registered (v1.62)');
    // <<< v162-casual-reclaim

    app.post('/api/tournament/join', async (req, res) => {
      try {
        const room = String((req.body && req.body.room) || 'TOURNAMENT-TEST');
        const _id = await tournIdentity(req);
        if (_id.error) return res.status(_id.code || 401).json({ error: _id.error });
        const pid = _id.uid;
        const name = _id.name;
        const deckEntries = req.body && req.body.deckEntries;
        if (!Array.isArray(deckEntries) || deckEntries.length === 0) return res.status(400).json({ error: '請先選擇牌組' });
        let doc = await TROOMS.findOne({ _id: room });
        if (!doc) { doc = freshDoc(room); await TROOMS.insertOne(doc); }
        // v6.150 正式賽房（有 matchId）一律要求 verified：seat 是用 doc.seats.indexOf(pid) 算的，
        //   而 pid 在沒有 Bearer token 時來自未驗證的 playerId ⇒ 任何人填上對手 uid 就能拿到
        //   「以對手視角遮蔽」的盤面（＝對手的手牌/牌庫/獎賞全開），也能覆寫該座位的暱稱與牌組。
        //   正式賽的進場路徑本來就是 /match/enter，不會走到這裡。
        if (doc.matchId && !_id.verified) return res.status(403).json({ error: '請用 email 帳號登入後再操作' });
        // v0.41 自我修復：舊版 doc 可能缺 names/decks 陣列（preset 時期殘留）→ 補齊避免 undefined[idx]
        doc.seats = Array.isArray(doc.seats) ? doc.seats : [null, null];
        doc.names = Array.isArray(doc.names) ? doc.names : [null, null];
        doc.decks = Array.isArray(doc.decks) ? doc.decks : [null, null];
        let seat = doc.seats.indexOf(pid);
        if (seat < 0) {
          if (doc.seats[0] == null) seat = 0;
          else if (doc.seats[1] == null) seat = 1;
          else return res.status(409).json({ error: '測試房已滿(2人)，請按「重置房」或換另一台/瀏覽器。' });
        }
        doc.seats[seat] = pid; doc.names[seat] = name; doc.decks[seat] = deckEntries;
        // 整陣列寫回（避免 dotted $set 在缺欄位時把 names/decks 建成物件而非陣列）
        await TROOMS.updateOne({ _id: room }, { $set: { seats: doc.seats, names: doc.names, decks: doc.decks, updatedAt: Date.now() } });
        doc = await maybeStartGame(room, doc);
        return res.json({ seat, gameState: _stateForSeat(doc.gameState, doc.matchId ? seat : TSEAT_NO_REDACT), version: doc.version, waiting: !doc.gameState, seats: doc.seats, names: doc.names });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ── v6.152 LONGPOLL BLOCK BEGIN ──
    // `/state?wait=1`：版本相符時**不立刻回**，掛起最多 maxWaitMs 等盤面變動。
    // ⚠ 預設關閉。開之前要在測試站確認三件事（見檔頭 v1.05 說明）。
    // ⚠ 喚醒有兩條路，缺一不可：
    //   ① `/action` 寫入成功後的 in-process 通知（快，~RTT）
    //   ② 掛起期間每 pollMs 自己查一次版本（保險）——pm2 若是 cluster，寫入與掛起可能落在
    //      不同 process，通知跨不過去；scheduler 的判負／時限寫入也不經 `/action`。
    //      沒有這條，那些情況會一路等到逾時才回。
    // ⭐⭐⭐v6.160 報到版本閘（灰度旗標，預設**關閉**）。
    //   ⚠⚠ 預設 `enabled:false` 且 `min:''` —— 沒設定就**不擋任何人**。這條 fail-open 是硬約束：
    //     被擋在報到之外的玩家＝那場比賽他打不了，代價遠高於放一個舊 client 進來。
    //   ⚠⚠⚠ 這個門檻**只對 v6.160 以上的 client 有效** —— 擋人的判斷寫在 client，
    //     而 v6.159 以下的 bundle 根本沒有那段程式碼。想找出那些人請看 reg doc 的
    //     `clientVer`：沒帶 ver 的報到會被記成 `'pre-gate'`，那就是 v6.159 以下。
    //   ⚠ 門檻語義是十進位小數（見 src/lib/version-compare.ts），故 '6.15' 與 '6.150' 相等。
    const TMINVER_DEFAULT = { enabled: false, min: '' };
    const TMINVER_RE = /^\d{1,4}\.\d{1,9}$/;
    let _mvCfg = null, _mvCfgAt = 0;
    async function minVerConfig() {
      const now = Date.now();
      if (_mvCfg && now - _mvCfgAt < 10000) return _mvCfg;
      let doc = null;
      try { doc = await TCONFIG.findOne({ _id: 'minClientVer' }); } catch (e) { /* 讀不到就用預設（關閉） */ }
      const cfg = Object.assign({}, TMINVER_DEFAULT, doc || {});
      cfg.enabled = cfg.enabled === true;                 // 只有明確 true 才算開
      // ⚠ Mongo 可能存成數字（6.150 → '6.15'）。十進位語義下兩者相等，不會靜默降級；
      //   但仍要過 regex，垃圾值一律變空字串 ⇒ client 解析不出來 ⇒ 不擋任何人。
      cfg.min = TMINVER_RE.test(String(cfg.min == null ? '' : cfg.min)) ? String(cfg.min) : '';
      _mvCfg = cfg; _mvCfgAt = now;
      return cfg;
    }
    // ⭐⭐⭐v6.214② 未進場判負的「容許窗」分鐘數 —— **判定端與顯示端的單一來源**。
    //   ⚠⚠ 這支必須被**兩個地方**呼叫，而且只能有這一支：
    //     ①排程器的未進場判負（真正會判人輸的那一段）
    //     ②/event 回給玩家的 `noShowDeadline`（大廳上「請於 X:XX 內進場」那個倒數）
    //   兩邊如果各算各的，玩家就會看到「還剩 2 分鐘」卻被判負 —— 那正是站長最在意的誤判。
    //
    //   語義（每一條都是為了「絕不誤判」而寫的）：
    //     ・`tune.enabled !== true` ⇒ 直接回 base ⇒ **與 v6.213 逐字相同**（灰度可一鍵退回）。
    //     ・`Math.min(base, …)` ⇒ 只會**縮短**，永遠不會把賽事設定的窗拉長
    //       （站長把某場的 noShowMin 設成 2 分時，全域設定不可以把它變回 3 分）。
    //     ・`Math.max(NOSHOW_FLOOR_MIN, …)` ⇒ **硬地板**，admin 誤填 0.1 也不會生效。
    //     ・數值不合法（NaN／<=0）⇒ 回 base，不是回 0（回 0 等於「一開放進場就判負」）。
    //   ⚠ 純函式、零外部相依 ⇒ 守衛可以把它整段抽出來真的跑。
  //   ⚠⚠ **位置**：這支必須定義在錦標賽這個 IIFE **裡面**。第一版誤放在
  //     `import('firebase-admin').then(...)` 那個 callback 內（就在 buildCasualCleanFilter 旁邊），
  //     那是**兄弟作用域** —— `node --check` 過、單元測試也全綠（守衛是把函式字串抽出來自己跑的），
  //     但線上一呼叫就 ReferenceError：/event 直接 500、排程器整段 tick 從這一行之後全部跳過
  //     ⇒ 未進場/閒置/時限判負與輪次推進全失效。這是 v0.94 / v1.01 的第三次重演。
  //     守衛已補一條 acorn 作用域斷言（定義的函式鏈必須是每個呼叫點的前綴）。
    const NOSHOW_FLOOR_MIN = 2;
    function noShowGraceMin(evNoShowMin, tune) {
      const base = Number(evNoShowMin) > 0 ? Number(evNoShowMin) : 5;   // 逐字沿用既有 fallback
      if (!tune || tune.enabled !== true) return base;
      const want = Number(tune.minutes);
      if (!isFinite(want) || want <= 0) return base;
      return Math.min(base, Math.max(NOSHOW_FLOOR_MIN, want));
    }

    // ⭐⭐⭐v6.214② 未進場容許窗的全域設定（站長可在 admin「📡監控」分頁自行微調，不必出新版）。
    //   ⚠ 與其他灰度旗標不同，這一支**預設就是開的** —— 站長裁定「縮短判定窗」，
    //     預設關著等於這一版什麼都沒做。要退回 v6.213 的 5 分鐘只要把它關掉即可。
    //   ⚠ 3 分鐘的依據（不是拍腦袋）：
    //     ①站上既有的 `idleForfeitMin` 預設就是 **3 分鐘** —— 那是判「已經在對戰中、
    //       輪到你動作卻沒動作」的人。未進場者手上的資訊更明確（有 Web Push
    //       「⚔️ 第 N 輪可進場」requireInteraction ＋大廳一直在跑的「請於 X:XX 內進場」倒數），
    //       用同一個 3 分鐘是對稱的、不會比既有標準嚴格。
    //     ②硬地板 2 分鐘 ＋ 只會縮短不會拉長（見 noShowGraceMin）。
    //   ⚠⚠ 我們**沒有**玩家實際進場時間的分佈可以佐證 —— TMATCH 只存 entered 布林。
    //     本版順手補記 `enteredAt`（純遙測、不參與任何判定），下一版起就有真實分佈可以再調。
    const TNS_DEFAULT = { enabled: true, minutes: 3 };
    let _nsCfg = null, _nsCfgAt = 0;
    async function noShowConfig() {
      const now = Date.now();
      if (_nsCfg && now - _nsCfgAt < 10000) return _nsCfg;
      let doc = null;
      try { doc = await TCONFIG.findOne({ _id: 'noShowTune' }); } catch (e) { /* 讀不到就用預設 */ }
      const cfg = Object.assign({}, TNS_DEFAULT, doc || {});
      cfg.enabled = cfg.enabled !== false;                       // 只有明確 false 才算關
      const _m = Number(cfg.minutes);
      cfg.minutes = (isFinite(_m) && _m > 0) ? Math.max(NOSHOW_FLOOR_MIN, Math.min(60, _m)) : TNS_DEFAULT.minutes;
      _nsCfg = cfg; _nsCfgAt = now;
      return cfg;
    }
    const TLP_DEFAULT = { enabled: false, maxWaitMs: 25000, pollMs: 1500, maxHold: 200 };
    let _lpCfg = null, _lpCfgAt = 0;
    async function lpConfig() {
      const now = Date.now();
      if (_lpCfg && now - _lpCfgAt < 10000) return _lpCfg;
      let doc = null;
      try { doc = await TCONFIG.findOne({ _id: 'longPoll' }); } catch (e) { /* 讀不到就用預設（關閉） */ }
      const cfg = Object.assign({}, TLP_DEFAULT, doc || {});
      cfg.enabled = cfg.enabled === true;                                   // 只有明確 true 才算開
      cfg.maxWaitMs = Math.max(1000, Math.min(60000, Number(cfg.maxWaitMs) || TLP_DEFAULT.maxWaitMs));
      cfg.pollMs = Math.max(300, Math.min(10000, Number(cfg.pollMs) || TLP_DEFAULT.pollMs));
      cfg.maxHold = Math.max(1, Math.min(2000, Number(cfg.maxHold) || TLP_DEFAULT.maxHold));
      _lpCfg = cfg; _lpCfgAt = now;
      return cfg;
    }
    // 掛起中的等待者：roomId → Set<finish>。⚠ 用自己維護的 Map 而不是 EventEmitter，
    //   才數得出「現在掛著幾條」——要有上限，否則一波連線就把 VM 的 socket 吃光。
    const _lpWaiters = new Map();
    let _lpHeld = 0;
    function _lpNotify(room) {
      const set = _lpWaiters.get(room);
      if (!set) return;
      for (const fn of Array.from(set)) { try { fn('event'); } catch (e) { /* 單一等待者失敗不影響其他 */ } }
    }
    /** 掛起等待「這個房間的版本不再等於 cv」。回傳喚醒原因：event / poll / timeout / closed / full。 */
    async function _lpWait(room, cv, cfg, req) {
      if (_lpHeld >= cfg.maxHold) return 'full';   // 退化成原本的短輪詢，不是壞掉
      _lpHeld++;
      let timer = null, poller = null, finish = null, onClose = null;
      try {
        return await new Promise((resolve) => {
          let done = false;
          finish = (why) => { if (done) return; done = true; resolve(why); };
          let set = _lpWaiters.get(room);
          if (!set) { set = new Set(); _lpWaiters.set(room, set); }
          set.add(finish);
          timer = setTimeout(() => finish('timeout'), cfg.maxWaitMs);
          poller = setInterval(async () => {
            try {
              const d = await TROOMS.findOne({ _id: room }, { projection: { version: 1 } });
              if (!d || d.version !== cv) finish('poll');
            } catch (e) { /* 忽略單次查詢失敗，下一輪再試 */ }
          }, cfg.pollMs);
          // client 中途離開（關頁、切換對戰）⇒ 立刻釋放，不要佔著連線等滿逾時
          onClose = () => finish('closed');
          try { req.on('close', onClose); } catch (e) { /* */ }
        });
      } finally {
        _lpHeld--;
        if (timer) clearTimeout(timer);
        if (poller) clearInterval(poller);
        if (onClose) { try { req.off ? req.off('close', onClose) : req.removeListener('close', onClose); } catch (e) { /* */ } }
        const set = _lpWaiters.get(room);
        if (set && finish) { set.delete(finish); if (set.size === 0) _lpWaiters.delete(room); }
      }
    }
    // ── v6.152 LONGPOLL BLOCK END ──

    // >>> v6459-clientdiag-sweep
    // ⭐server patch v1.51（2026-10-01）tournamentClientDiag 真正的 7 天保留（取代從未生效的 TTL 索引）
    //   ⚠⚠ 事實：錦標賽區塊裡 TCDIAG 在 ts 上建的 TTL 索引（7 天）**從來沒刪過任何一筆**——
    //     MongoDB 的 TTL 只認 BSON Date 型別，而寫入端存的是 `ts: Date.now()`（數字）⇒ 這張表只增不減。
    //   ⇒ 這裡改用定時清掃：刪掉 ts 早於 7 天前的列。那支 {ts:1} 索引照樣存在，剛好讓範圍刪除走索引。
    //   ⚠ 為什麼不改寫入端加 expireAt：寫入端在錦標賽區塊內（28 把 sha 鎖），而這個清掃放在區塊外就夠了（零把鎖要動）。
    //   ⚠ 讀取端（admin 📡 分頁、dump-client-monitor.cjs）的時間範圍上限本來就是 168 小時 ⇒ 刪掉 7 天前的列，任何報表結果都不變。
    //   ⚠ 分批刪（每批 2000 筆、批間讓路 200ms）：第一次上線要清的是累積了幾個月的舊列，一次 deleteMany 可能卡住 mongo。
    //   ⚠ 失敗只 warn（這是清潔工，不可以影響任何玩家請求）；同時只跑一輪（in-flight 旗標）。
    {
      const CD_COLL = db.collection('tournamentClientDiag');
      const CD_KEEP_MS = 7 * 24 * 3600 * 1000;
      const CD_BATCH = 2000;
      let _cdBusy = false;
      const _cdSweep = async () => {
        if (_cdBusy) return;
        _cdBusy = true;
        let total = 0;
        try {
          const cutoff = Date.now() - CD_KEEP_MS;
          for (let round = 0; round < 500; round++) {
            const ids = (await CD_COLL.find({ ts: { $lt: cutoff } }, { projection: { _id: 1 } }).limit(CD_BATCH).toArray()).map((d) => d._id);
            if (!ids.length) break;
            const r = await CD_COLL.deleteMany({ _id: { $in: ids } });
            total += (r && r.deletedCount) || 0;
            if (ids.length < CD_BATCH) break;
            await new Promise((ok) => setTimeout(ok, 200));
          }
          if (total) console.log('[v6459-clientdiag-sweep] 刪除 7 天前的診斷列', total, '筆');
        } catch (e) {
          console.warn('[v6459-clientdiag-sweep] 清掃失敗（不影響服務）', e && e.message);
        } finally {
          _cdBusy = false;
        }
      };
      const _cdT1 = setTimeout(_cdSweep, 60 * 1000);           // 啟動 1 分鐘後先清一次（避開開機尖峰）
      const _cdT2 = setInterval(_cdSweep, 3600 * 1000);        // 之後每小時一次
      if (_cdT1 && _cdT1.unref) _cdT1.unref();
      if (_cdT2 && _cdT2.unref) _cdT2.unref();
      app.locals = app.locals || {};
      app.locals._clientDiagSweep = _cdSweep;                  // 守衛與 admin 手動觸發用
    }
    // <<< v6459-clientdiag-sweep
    // ── v6.170 CONNECTION RESILIENCE BLOCK BEGIN ──
    /**
     * ⭐⭐⭐v6.170【對手心跳】—— 「鏡像效應」的解藥。
     *
     * v6.159 的資料說得很清楚：`stale-version` 指紋 138 筆裡，**94 筆發生在對手回合、
     * 108 筆自己的輪詢是健康的** ⇒ 多數玩家喊「卡住」其實是**對面那個人斷線**的投影。
     * 一個爛連線讓兩個人一起喊卡，而喊卡的那一位什麼問題都沒有，只看到畫面不動。
     *
     * ⇒ 記錄「每個座位上一次向伺服器要盤面是什麼時候」，讓等待方知道自己在等什麼。
     * ⚠ 心跳記在請求**抵達**當下，不是回應當下 —— 長輪詢會刻意把請求掛起 8~25 秒，
     *   記在回應端的話，一個健康的等待者看起來就會像斷線了 25 秒。
     * ⚠ in-memory：與 `_lpWaiters`／觀戰心跳同一個前提（pm2 fork 單 instance）。
     *   重啟後 map 是空的 ⇒ **一律回「不知道」而不是一個大數字**，否則重啟那一瞬間
     *   全場每個人都會看到「對手連線不穩」——誤報一次，這個提示以後就沒人信了。
     */
    const _seatSeen = new Map();
    function _seatSeenMark(room, seat) {
      if (seat !== 0 && seat !== 1) return;
      // 上限保護：一輪賽事最多幾十個房間，400 是很寬鬆的天花板。超過就丟最舊的鍵。
      if (_seatSeen.size > 400) { const k = _seatSeen.keys().next().value; _seatSeen.delete(k); }
      _seatSeen.set(room + '|' + seat, Date.now());
    }
    /**
     * 對手安靜了幾秒（未達門檻回 0 ＝ 不提示）。
     * ⚠⚠ 門檻由**伺服器自己的長輪詢設定**推導，不讓 client 拿一個寫死的數字去猜：
     *   站長把 maxWaitMs 從 25 秒改成 8 秒（或改回去），寫死門檻的那一版就會開始誤報。
     *   一個健康的長輪詢客戶端最壞情況是「掛滿 maxWaitMs ＋ 一個往返 ＋ 下一次節流」，
     *   所以門檻取 `maxWaitMs * 2 + 8 秒`，且不低於 20 秒（短輪詢是 1.2 秒一發，20 秒＝漏了 16 發）。
     */
    function _oppQuietSec(room, mySeat, lpCfg) {
      if (mySeat !== 0 && mySeat !== 1) return 0;
      const t = _seatSeen.get(room + '|' + (1 - mySeat));
      if (!t) return 0;                       // 沒紀錄 ⇒ 不知道 ⇒ 不提示（fail-closed）
      const quiet = Date.now() - t;
      const hold = (lpCfg && lpCfg.enabled) ? (Number(lpCfg.maxWaitMs) || 0) : 0;
      const th = Math.max(20000, hold * 2 + 8000);
      return quiet >= th ? Math.round(quiet / 1000) : 0;
    }

    /**
     * ⭐⭐⭐v6.170【動作冪等鍵】—— 這一版的主菜。
     *
     * 問題：`POST /action` 逾時或連線斷掉時，玩家**根本不知道那一發有沒有送到**。
     * v6.169 的行為是「回滾樂觀畫面 ＋ 跳一行紅字『動作可能未送達，請重試』」，
     * 也就是把這個不確定性**原封不動丟給玩家**。玩家如果重按，就有機率把同一個動作
     * 套用兩次（附兩次能量、抽兩次牌）；如果不按，動作就真的遺失、然後被閒置判負。
     * ⇒ 只要動作可以安全地自動重送，「間歇性斷流」的代價就從「毀掉一局」降到「延遲幾秒」。
     *
     * 做法：client 對**一個使用者手勢**產生一個 actId，跨所有重送 attempt **保持同一個**；
     * 伺服器把已套用的 actId 記在房間 doc 裡，重送時認出來就不再套用、直接回最新盤面。
     *
     * ⚠⚠⚠ 去重紀錄與盤面**寫在同一次 CAS updateOne 的 $set 裡**（原子），這是整個設計的地基：
     *   兩發同 actId 並發 → 兩發都讀到舊 doc、都沒看到 actId、都算了一次 applyAction，
     *   但 CAS（filter 帶 version）只有一發寫得進去；落敗那發回 stale、client 用**同一個 actId**
     *   重送 → 這次讀到的 doc 已含該 actId → 回 duplicate。**淨結果永遠只套用一次。**
     * ⚠ 用 `recentActs.s0` / `recentActs.s1` 的**點路徑** $set：只碰自己座位那一格，
     *   對手的紀錄一個位元都不會動（也就不可能被對手的動作沖掉，見下面的 TTL 說明）。
     * ⚠ 其他寫盤面的地方（閒置判負／時限／投降／管理員裁定／setup 自癒）用的都是
     *   `$set: {gameState, version, ...}` —— `$set` 只覆蓋列出的欄位，`recentActs`
     *   會原樣留著，所以那些路徑不會抹掉去重歷史（已逐一比對過那 8 個寫入點）。
     * ⚠ 舊 client 不會送 actId ⇒ 完全退回 v6.169 的行為（不查重、不寫紀錄），fail-open。
     */
    // 淘汰一律**只看年齡**：client 端的重送窗上限是 25 秒（見 +page.svelte 的 TACT_RETRY_MS），
    //   120 秒的保存期是它的 4.8 倍 ⇒ 在途的重送絕不可能被淘汰掉。
    //   （若改成「只留最近 N 筆」，對手一個手忙腳亂的回合就能把我在途的紀錄沖掉 ⇒ 重複套用。
    //     這正是 Fable 5 審查抓到的第一個洞；點路徑 $set ＋ 年齡淘汰同時堵掉它。）
    const TACT_RING_TTL_MS = 120000;
    const TACT_RING_MAX = 100;      // 純粹是 doc 大小的天花板（120 秒內超過 100 個動作才會碰到）
    function _actDupHit(doc, seat, actId) {
      if (!actId) return null;
      const ring = (doc && doc.recentActs && doc.recentActs['s' + seat]) || [];
      for (const e of ring) if (e && e.i === actId) return { v: e.v, t: e.t };
      return null;
    }
    function _actRingPush(doc, seat, actId, version, now) {
      const ring = (doc && doc.recentActs && doc.recentActs['s' + seat]) || [];
      const next = [];
      for (const e of ring) {
        if (!e || e.i === actId) continue;
        if (now - (e.t || 0) > TACT_RING_TTL_MS) continue;
        next.push(e);
      }
      next.push({ i: String(actId).slice(0, 64), v: version, t: now });
      while (next.length > TACT_RING_MAX) next.shift();
      return next;
    }
    /**
     * 冪等動作核心。**刻意抽成不碰 express/身分/遮蔽的純邏輯**，守衛才能真的把它跑起來
     * 驗「同一個 actId 送兩次只套用一次」，而不是只驗某個字串存在
     * （v6.154 的教訓：22 條守衛全綠、分頁卻打不開）。
     * ⚠⚠ 查重必須排在 canAct **之前**：重送抵達時動作早就套用完、已經輪到對手了，
     *   先跑 canAct 會回「現在不是你能操作的時機」—— 那等於把一個**成功的動作**
     *   回報成錯誤給玩家看，正好是這一版要修掉的病。
     */
    async function tActionApplyOnce(doc, seat, actId, deps) {
      const dup = _actDupHit(doc, seat, actId);
      if (dup) {
        const fresh = await deps.reload();
        return { kind: 'duplicate', gs: (fresh && fresh.gameState) || doc.gameState, version: fresh ? fresh.version : doc.version };
      }
      if (!deps.canAct(doc.gameState)) return { kind: 'notyourturn', gs: doc.gameState, version: doc.version };
      let newGs;
      try { newGs = deps.applyAction(doc.gameState); }
      catch (e) { return { kind: 'invalid', message: (e && e.message) || String(e), gs: doc.gameState, version: doc.version }; }
      if (newGs === doc.gameState) return { kind: 'rejected', gs: doc.gameState, version: doc.version };
      const now = deps.now();
      const nv = doc.version + 1;
      const set = { gameState: newGs, version: nv, updatedAt: now, lastActionAt: now, actorSeat: deps.actorSeat(newGs) };
      // >>> v6592-player-clock-action
      if (doc.matchId && typeof playerClockRuntime !== 'undefined' && playerClockRuntime) {
        set.playerClock = playerClockRuntime.calculate(doc, newGs);
        if (set.playerClock) set.playerClock.stalled = [false, false];
      }
      // <<< v6592-player-clock-action
      if (actId) set['recentActs.s' + seat] = _actRingPush(doc, seat, actId, nv, now);
      const wr = await deps.cas(doc.version, set);
      if (!wr || wr.matchedCount === 0) {
        const fresh = await deps.reload();
        return { kind: 'stale', gs: (fresh && fresh.gameState) || doc.gameState, version: fresh ? fresh.version : doc.version };
      }
      // >>> v164-replay-step-hook
      // >>> v6592-player-clock-remember
      if (doc.matchId && typeof playerClockRuntime !== 'undefined' && playerClockRuntime) playerClockRuntime.remember(doc, set.playerClock || null);
      // <<< v6592-player-clock-remember
      // ⭐server v1.64：錦標賽回放逐動作記錄（定義在下方 v164-replay-steps）。只在寫入成功的這一個出口；typeof ⇒ 守衛單獨抽出本函式時不存在也不會壞；
      //   記錄只是 push 進記憶體、例外一律吞掉 ⇒ 絕不影響對戰。
      if (doc.matchId && typeof tReplayOnApplied === 'function') { try { tReplayOnApplied(doc, newGs, nv); } catch (_e) { /* 絕不影響對戰 */ } }
      // <<< v164-replay-step-hook
      return { kind: 'applied', gs: newGs, version: nv, prevGs: doc.gameState };
    }
    // ── v6.170 CONNECTION RESILIENCE BLOCK END ──
    // >>> v164-replay-steps
    // ⭐server v1.64（v6.561，站長 2026-10-13：「也請你順便把錦標賽復盤也改成每個動作一格」）：錦標賽回放的逐動作資料。
    //   以前只有 snapshotTurn（錦標賽區塊內，每半回合一份完整盤面）⇒ 回放一格就是半個回合。
    //   ⚠ 刻意放在錦標賽區塊（TAIL_ANCHOR）之前、端點路徑也不用錦標賽前綴 ⇒ 錦標賽區塊 28 把鎖一把都不動；
    //     掛鉤只在 tActionApplyOnce（v6.170 純函式，也在區塊之前）寫入成功的那一個出口，用 typeof 呼叫（守衛單獨抽出來跑時不存在也不會壞）。
    //   做法：每個成功套用的動作，把盤面（去掉 log，與 snapshotTurn 同形）先放在記憶體；換半回合／終局／累積 40 格時，
    //     把那幾格 JSON gzip 成一包寫進 tournamentReplaySteps（每半回合一筆，不是每個動作一筆）。
    //   ⚠ 對戰路徑零 await：記錄只是 push 進陣列；壓縮用非同步 zlib.gzip、寫入 fire-and-forget，失敗就算了（回放端退回半回合格）。
    //   ⚠ 伺服器重啟時記憶體裡那半回合會遺失 ⇒ 前端合併時那半回合保留原本的半回合格（不會缺一段）。
    //   ⚠ 重賽重用 matchId：每包記 at（第一格的時間），讀取時只取 at ≥ TMATCH.gameStartedAt 的包（不必動區塊內的 deleteMany）。
    //   ⚠ 引擎是純函式（IRON_RULES Rule 72）：newGs 之後不會被改寫 ⇒ 記憶體裡只放淺拷貝。
    //   讀取端 GET /api/replay/tourn-steps：開放條件與 /api/tournament/replay 完全相同（已結束或賽事已歸檔）；
    //     回傳 base64 的 gzip 包，由瀏覽器自己解壓（伺服器不做解壓＋再壓縮）；回哨兵 replayStepsApi:1，舊伺服器 404 ⇒ 前端照用半回合格。
    const TREPSTEP = db.collection('tournamentReplaySteps');
    TREPSTEP.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { /* TTL best-effort */ });
    TREPSTEP.createIndex({ matchId: 1, firstVer: 1 }).catch(() => { /* best-effort */ });
    const REPLAY_STEPS_ENABLED = true;   // 出事一鍵關（只關記錄；讀取端照常回已存的）
    const REPLAY_STEPS_TTL_MS = 90 * 24 * 3600 * 1000;   // 與 snapshotTurn 的 REPLAY_TTL_MS 相同（90 天）
    const REPLAY_STEPS_MAX_PER_BATCH = 40;
    const REPLAY_STEPS_MAX_BUFFERS = 200;   // 同時進行中的對局上限（超過就先寫出最久沒動的那一場）。⭐server v1.81：128→200（目標 200 人以上同時參賽＋並行社群賽；每場緩衝在換手時就寫出，通常只有幾格）
    const REPLAY_STEPS_IDLE_FLUSH_MS = 10 * 60 * 1000;   // 某場 10 分鐘沒有新動作（投降／判負／中斷）⇒ 寫出
    const _rsBuf = new Map();   // matchId → { eventId, ap, lastAt, steps: [] }
    let _rsLastSweep = 0;
    let _rsZlib = null;
    try { _rsZlib = await import('node:zlib'); } catch (_e) { _rsZlib = null; }
    function _rsGzip(text) {
      return new Promise((resolve) => {
        if (!_rsZlib || typeof _rsZlib.gzip !== 'function') return resolve(Buffer.from(text, 'utf8'));
        _rsZlib.gzip(Buffer.from(text, 'utf8'), { level: 6 }, (err, out) => resolve(err ? Buffer.from(text, 'utf8') : out));
      });
    }
    /** 把某一場記憶體裡的格子寫出去（回傳 Promise；呼叫端可以不等）。 */
    function tReplayStepsFlush(matchId) {
      const b = _rsBuf.get(matchId);
      if (!b || !b.steps.length) { _rsBuf.delete(matchId); return Promise.resolve(); }
      const steps = b.steps; b.steps = [];
      if (b.ended) _rsBuf.delete(matchId);
      let text;
      try { text = JSON.stringify(steps); } catch (_e) { return Promise.resolve(); }
      return _rsGzip(text).then((gz) => TREPSTEP.insertOne({
        _id: matchId + '_s' + steps[0].ver,
        matchId, eventId: b.eventId || null,
        at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,
        expireAt: new Date(Date.now() + REPLAY_STEPS_TTL_MS),
      })).catch(() => { /* 重複 _id／寫入失敗：回放端退回半回合格 */ });
    }
    function _rsSweep(now) {
      if (now - _rsLastSweep < 60 * 1000) return;
      _rsLastSweep = now;
      for (const [mid, b] of _rsBuf) if (now - b.lastAt > REPLAY_STEPS_IDLE_FLUSH_MS) { b.ended = true; tReplayStepsFlush(mid); }
    }
    /** tActionApplyOnce 寫入成功後呼叫：只記 playing（setup 的秘密佈局不記；終局由 /replay 的 finalState 補）。 */
    function tReplayOnApplied(doc, newGs, version) {
      if (!REPLAY_STEPS_ENABLED || !doc || !doc.matchId || !newGs) return;
      const matchId = String(doc.matchId);
      const now = Date.now();
      _rsSweep(now);
      let b = _rsBuf.get(matchId);
      if (newGs.phase !== 'playing') {
        if (b) { b.ended = true; tReplayStepsFlush(matchId); }
        return;
      }
      const ap = (newGs.activePlayerIndex == null ? 0 : newGs.activePlayerIndex);
      if (b && (b.ap !== ap || b.steps.length >= REPLAY_STEPS_MAX_PER_BATCH)) tReplayStepsFlush(matchId);
      if (!b || !_rsBuf.has(matchId)) {
        if (_rsBuf.size >= REPLAY_STEPS_MAX_BUFFERS) {
          let oldId = null, oldAt = Infinity;
          for (const [mid, x] of _rsBuf) if (x.lastAt < oldAt) { oldAt = x.lastAt; oldId = mid; }
          if (oldId) { _rsBuf.get(oldId).ended = true; tReplayStepsFlush(oldId); }
        }
        b = { eventId: doc.eventId || null, ap, lastAt: now, steps: [] };
        _rsBuf.set(matchId, b);
      }
      b.ap = ap; b.lastAt = now;
      const state = Object.assign({}, newGs); state.log = [];
      b.steps.push({ turn: newGs.turn || 1, activePlayerIndex: ap, logLen: Array.isArray(newGs.log) ? newGs.log.length : 0, ver: version, at: now, state });
    }
    /** Mongo 讀回來的二進位（bson Binary／Uint8Array／Buffer）→ Buffer。
     *  ⚠ 一律照 byteOffset／byteLength 取（Buffer 常是大塊共用記憶體的一小段；Binary 的 buffer 可能比內容大，要用 value()）。 */
    function _rsToBuf(g) {
      try {
        if (!g) return null;
        if (Buffer.isBuffer(g)) return g;
        if (typeof g.value === 'function') { const v = g.value(true); if (v instanceof Uint8Array) return Buffer.from(v.buffer, v.byteOffset, v.byteLength); }
        if (g instanceof Uint8Array) return Buffer.from(g.buffer, g.byteOffset, g.byteLength);
      } catch (_e) { /* 讀不出來就略過這一包 */ }
      return null;
    }
    app.get('/api/replay/tourn-steps', async (req, res) => {
      try {
        const matchId = String((req.query && req.query.matchId) || '').slice(0, 200);
        if (!matchId) return res.status(400).json({ error: '需要 matchId' });
        // ⚠ TMATCH／TARCHIVE 在錦標賽區塊裡才宣告（同一個 try 區塊）：註冊當下不可讀，請求進來時早已初始化
        const m = await TMATCH.findOne({ _id: matchId }, { projection: { eventId: 1, status: 1, gameStartedAt: 1 } });
        if (!m) return res.status(404).json({ error: '找不到這場對戰' });
        const arch = await TARCHIVE.findOne({ _id: 'arch_' + m.eventId }, { projection: { _id: 1 } });
        if (!arch && m.status !== 'done') return res.status(403).json({ error: '此對戰尚未結束,暫不開放回放' });
        if (_rsBuf.has(matchId)) { _rsBuf.get(matchId).ended = true; await tReplayStepsFlush(matchId); }
        const since = Number(m.gameStartedAt) || 0;
        const docs = await TREPSTEP.find({ matchId, at: { $gte: since } }, { projection: { gz: 1, firstVer: 1 } }).sort({ firstVer: 1 }).limit(400).toArray();
        const batches = docs.map((d) => { const buf = _rsToBuf(d.gz); return buf ? buf.toString('base64') : ''; }).filter(Boolean);
        res.json({ replayStepsApi: 1, batches });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // <<< v164-replay-steps
    // >>> v165-chat-pin-and-times
    // ⭐server v1.65（v6.562，站長 2026-10-13）：
    //   ① 錦標賽大廳聊天室的「置頂公告」：admin 賽事分頁設定一則，玩家在聊天室最上方看得到（可按 X 隱藏；換一則新公告會再出現）。
    //   ② 賽程表每一場的「對局總時間」：站長要找出拖時間的對局（gameStartedAt＝第一位玩家進場建局 → endedAt＝分出勝負）。
    //   ⚠ 刻意放在錦標賽區塊（TAIL_ANCHOR）之前、路徑不用錦標賽前綴 ⇒ 錦標賽區塊 28 把鎖這兩項一把都不動。
    //   ⚠ 讀取量：公告存在 tournamentConfig 一份文件（記憶體快取 15 秒）；對局時間每個賽事一次 find（只取 6 個欄位，快取 15 秒＋在途合併）。
    //     前端只在聊天室／賽程表本來就在輪詢時順帶抓、而且自己節流（30 秒一次），不新增常駐輪詢。
    //   ⚠ TMATCH／TARCHIVE 在錦標賽區塊裡才宣告（同一個 try 區塊）：handler 執行期才讀，註冊當下不讀。
    const TPIN_DOC_ID = 'chatPin';
    const TPIN_MAX_LEN = 500;
    const TPIN_CACHE_MS = 15 * 1000;
    let _tpinCache = null;   // { at, pin }
    async function tChatPinGet() {
      const now = Date.now();
      if (_tpinCache && now - _tpinCache.at < TPIN_CACHE_MS) return _tpinCache.pin;
      const d = await db.collection('tournamentConfig').findOne({ _id: TPIN_DOC_ID }, { projection: { text: 1, updatedAt: 1 } });
      const text = d && typeof d.text === 'string' ? d.text.trim() : '';
      const pin = text ? { id: String(d.updatedAt || 0), text, at: Number(d.updatedAt) || 0 } : null;
      _tpinCache = { at: now, pin };
      return pin;
    }
    app.get('/api/tourn-chat-pin', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        res.json({ pinApi: 1, pin: await tChatPinGet() });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    app.post('/api/tourn-chat-pin', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        if (typeof b.text !== 'string') return res.status(400).json({ error: '需要 text（空字串＝取消置頂）' });
        const text = b.text.replace(/\r\n/g, '\n').trim();
        if (text.length > TPIN_MAX_LEN) return res.status(400).json({ error: '公告最多 ' + TPIN_MAX_LEN + ' 字（目前 ' + text.length + ' 字）' });
        const now = Date.now();
        await db.collection('tournamentConfig').updateOne({ _id: TPIN_DOC_ID },
          { $set: { text, updatedAt: now, updatedBy: String(id.email || id.uid || '') } }, { upsert: true });
        _tpinCache = null;   // 立刻生效，不等 15 秒快取
        res.json({ ok: true, pinApi: 1, pin: await tChatPinGet() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    const TMT_CACHE_MS = 15 * 1000;
    const _tmtCache = new Map();     // eventId → { at, rows:[{ r, i, st, s, e }] }
    const _tmtInflight = new Map();  // eventId → Promise（同時醒來的請求只查一次）
    async function tMatchTimesRows(eventId) {
      const now = Date.now();
      const c = _tmtCache.get(eventId);
      if (c && now - c.at < TMT_CACHE_MS) return c.rows;
      if (_tmtInflight.has(eventId)) return _tmtInflight.get(eventId);
      const p = (async () => {
        try {
          let ms = await TMATCH.find({ eventId }, { projection: { round: 1, idx: 1, status: 1, bye: 1, gameStartedAt: 1, endedAt: 1 } }).limit(2000).toArray();
          // 賽事已被刪除（/event/delete 會清掉 TMATCH）⇒ 改讀永久歸檔裡的同一份欄位（v1.65 起歸檔才有時間；更早的歸檔沒有 ⇒ 不顯示）
          if (!ms.length) {
            const arch = await TARCHIVE.findOne({ _id: 'arch_' + eventId }, { projection: { matches: 1 } });
            ms = (arch && Array.isArray(arch.matches)) ? arch.matches.slice(0, 2000) : [];
          }
          const rows = ms.filter((m) => m && !m.bye && Number(m.gameStartedAt) > 0)
            .map((m) => ({ r: m.round, i: m.idx, st: m.status, s: Number(m.gameStartedAt), e: Number(m.endedAt) || 0 }));
          if (_tmtCache.size > 200) _tmtCache.clear();   // 上限（每個賽事一筆，正常只有個位數）
          _tmtCache.set(eventId, { at: Date.now(), rows });
          return rows;
        } finally { _tmtInflight.delete(eventId); }
      })();
      _tmtInflight.set(eventId, p);
      return p;
    }
    /** 一場的時間：已結束＝endedAt − gameStartedAt；進行中＝現在 − gameStartedAt（live）。缺資料或不合理（負值、超過 12 小時）⇒ 不回。 */
    function tMatchTimeOf(row, now) {
      const LIM = 12 * 3600 * 1000;
      if (row.st === 'done') { const d = row.e - row.s; return (row.e > 0 && d >= 0 && d <= LIM) ? { r: row.r, i: row.i, ms: d, live: false } : null; }
      if (row.st === 'playing') { const d = now - row.s; return (d >= 0 && d <= LIM) ? { r: row.r, i: row.i, ms: d, live: true } : null; }
      return null;
    }
    app.get('/api/tourn-match-times', async (req, res) => {
      try {
        const eventId = String((req.query && req.query.eventId) || '').slice(0, 120);
        if (!eventId) return res.status(400).json({ error: '需要 eventId' });
        const rows = await tMatchTimesRows(eventId);
        const now = Date.now();
        res.set('Cache-Control', 'no-store');
        res.json({ matchTimesApi: 1, serverNow: now, times: rows.map((x) => tMatchTimeOf(x, now)).filter(Boolean) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // <<< v165-chat-pin-and-times
    // >>> v166-my-tourn-matches
    // ⭐server v1.66（v6.563，站長 2026-10-13 18:21：「你看看能不能把錦標賽的對戰也讓玩家可以在這邊找到自己最近的錦標賽復盤紀錄」）：
    //   GET /api/my-tourn-matches ⇒ 登入玩家自己最近 10 場「已結束、非輪空、有開打」的錦標賽對戰（給開始對戰頁的復盤清單用；觀看走既有 /api/tournament/replay）。
    //   ⚠ 刻意放在錦標賽區塊（TAIL_ANCHOR）之前、路徑不用錦標賽前綴 ⇒ 28 把鎖不動。
    //   ⚠ 這裡直接用 db.collection('tournamentMatches')（＝錦標賽區塊裡的 TMATCH 同一個 collection）：建索引在**註冊當下**就會跑，
    //     而 TMATCH 是錦標賽區塊裡才宣告的 const（TDZ）⇒ 不可以在這裡碰 TMATCH 這個名字。
    //   ⚠ 查詢一定要有索引：tournamentMatches 會一直累積（每場還帶整份終局盤面），沒有索引就是全表掃描。
    //     ⇒ 建 { p1uid:1, gameStartedAt:-1 } 與 { p2uid:1, gameStartedAt:-1 }，$or 兩支各走一個索引、依開打時間合併排序。
    //   ⚠ 只回公開資訊（雙方暱稱、賽事名稱、輪次、勝方），不回 uid；未登入（匿名／驗證失敗）回空清單＋needLogin。
    //   ⚠ 每位玩家 30 秒記憶體快取＋在途合併（開始對戰頁每次進來會問一次）。
    const _mtmCol = db.collection('tournamentMatches');
    //   ⚠（Opus 審查 P2-2／P2-3）兩個索引一次建好（只掃一次全表；⚠ 註解裡不寫建索引的函式名：test-v6119／v6120／v6240 逐行掃該字樣必須帶 catch）；查詢前自驗兩個索引都在（比照 v1.44 慣例：索引缺席一律不查、不 COLLSCAN），
    //     驗不過就回空清單，10 分鐘後再驗一次。⚠ 部署請避開比賽時段（第一次建索引會掃整個 collection）。
    const MTM_IDX_KEYS = [JSON.stringify({ p1uid: 1, gameStartedAt: -1 }), JSON.stringify({ p2uid: 1, gameStartedAt: -1 })];
    _mtmCol.createIndexes([{ key: { p1uid: 1, gameStartedAt: -1 } }, { key: { p2uid: 1, gameStartedAt: -1 } }]).catch(() => { /* best-effort；下面自驗 */ });
    let _mtmIdxOk = false, _mtmIdxAt = 0, _mtmIdxCheck = null;
    async function mtmIndexesReady() {
      if (_mtmIdxOk) return true;
      if (_mtmIdxCheck) return _mtmIdxCheck;   // 同時進來的請求等同一次檢查（否則第二個人會在檢查完成前被當成「索引不在」）
      const now = Date.now();
      if (now - _mtmIdxAt < 10 * 60 * 1000 && _mtmIdxAt > 0) return false;
      _mtmIdxAt = now;
      _mtmIdxCheck = (async () => {
        try {
          const have = ((await _mtmCol.indexes()) || []).map((i) => JSON.stringify(i && i.key));
          _mtmIdxOk = MTM_IDX_KEYS.every((k) => have.includes(k));
        } catch (e) { _mtmIdxOk = false; }
        if (!_mtmIdxOk) console.warn('[my-tourn-matches] 索引還沒建好，先不查（避免全表掃描）');
        return _mtmIdxOk;
      })();
      try { return await _mtmIdxCheck; } finally { _mtmIdxCheck = null; }
    }
    const MTM_LIMIT = 10;
    const MTM_CACHE_MS = 30 * 1000;
    const _mtmCache = new Map();     // uid → { at, list }
    const _mtmInflight = new Map();  // uid → Promise
    async function myTournMatchesOf(uid) {
      const now = Date.now();
      const c = _mtmCache.get(uid);
      if (c && now - c.at < MTM_CACHE_MS) return c.list;
      if (_mtmInflight.has(uid)) return _mtmInflight.get(uid);
      const p = (async () => {
        try {
          if (!(await mtmIndexesReady())) return [];
          // 未進場（noShow／doubleNoShow）雖然有 gameStartedAt（第一位玩家進場時寫）但沒有對局 ⇒ 不列（Opus 審查 P3-2）
          const ms = await _mtmCol.find({ $or: [{ p1uid: uid }, { p2uid: uid }], status: 'done', bye: { $ne: true }, noShow: { $ne: true }, doubleNoShow: { $ne: true }, gameStartedAt: { $gt: 0 } },
            { projection: { eventId: 1, round: 1, idx: 1, p1name: 1, p2name: 1, winnerName: 1, winnerUid: 1, gameStartedAt: 1, endedAt: 1 } })
            .sort({ gameStartedAt: -1 }).limit(MTM_LIMIT).toArray();
          const evIds = [...new Set(ms.map((m) => String(m.eventId || '')).filter(Boolean))];
          const names = new Map();
          if (evIds.length) {
            const evs = await db.collection('tournamentEvents').find({ _id: { $in: evIds } }, { projection: { name: 1 } }).toArray();
            for (const e of evs) names.set(String(e._id), String(e.name || ''));
            const miss = evIds.filter((x) => !names.has(x));
            if (miss.length) {   // 賽事被刪掉 ⇒ 用永久歸檔裡的名稱
              const ars = await db.collection('tournamentArchives').find({ _id: { $in: miss.map((x) => 'arch_' + x) } }, { projection: { eventName: 1 } }).toArray();
              for (const a of ars) names.set(String(a._id).slice(5), String(a.eventName || ''));
            }
          }
          const list = ms.map((m) => ({
            matchId: String(m._id), eventName: names.get(String(m.eventId)) || '', round: m.round,
            p1name: m.p1name || '', p2name: m.p2name || '', winnerName: m.winnerName || null, at: Number(m.endedAt) || Number(m.gameStartedAt) || 0,
            // ⭐server v1.74（v6.601，站長 2026-10-25：「我的錦標賽對戰也要標勝敗」）：自己這一場的結果（winnerUid 只在伺服器比對，不回傳 uid）。
            //   判法與賽事戰績既有的寫法相同：有勝者 ⇒ 是不是自己；沒有勝者（時限雙敗、雙方棄權）⇒ draw（前端顯示「雙敗」）。
            //   ⚠（審查 P3-2）只有 winnerName 沒有 winnerUid（很早期的資料或手動改過 DB）⇒ 不回 result（不標，免得標籤寫雙敗、說明行卻有勝者）。
            ...(m.winnerUid ? { result: String(m.winnerUid) === uid ? 'win' : 'loss' } : (m.winnerName ? {} : { result: 'draw' })),
          }));
          if (_mtmCache.size > 5000) _mtmCache.clear();
          _mtmCache.set(uid, { at: Date.now(), list });
          return list;
        } finally { _mtmInflight.delete(uid); }
      })();
      _mtmInflight.set(uid, p);
      return p;
    }
    app.get('/api/my-tourn-matches', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const id = await tournIdentity(req);
        if (!id || id.error || !id.uid || !id.verified) return res.json({ myTournApi: 1, needLogin: true, matches: [] });
        res.json({ myTournApi: 1, matches: await myTournMatchesOf(String(id.uid)) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // <<< v166-my-tourn-matches
    // >>> v6592-player-clock
    // 個人操作時計：預設關閉；只由伺服器保存時間與執行必要收尾。
    const PLAYER_CLOCK_ID = 'playerClock';
    const playerClockRuntime = typeof TENG.createPlayerClockRuntime === 'function' ? TENG.createPlayerClockRuntime({
      now: Date.now,
      pool: TPOOL,
      loadPolicy: () => db.collection('tournamentConfig').findOne({ _id: PLAYER_CLOCK_ID }),
      savePolicy: (policy) => db.collection('tournamentConfig').updateOne(
        { _id: PLAYER_CLOCK_ID }, { $set: policy }, { upsert: true }),
      activeRooms: async () => {
        // >>> v183-clock-active-rooms
        // ⭐server v1.83（擴容審查 P2-5）：原本 `{ status: 'playing' }` 沒有可用索引（TMATCH 的索引都以 eventId 開頭）⇒ 每 5 秒全集合掃描
        //   （目前 3.5 萬筆、只增不減）。改成先取進行中賽事（很少），再用 eventId＋status 走現有索引。只在個人時計啟用時才會跑。
        const _runEvIds = (await db.collection('tournamentEvents').find({ status: 'running' }, { projection: { _id: 1 } }).toArray()).map((e) => e._id);
        if (!_runEvIds.length) return [];
        const matches = await db.collection('tournamentMatches').find(
          { eventId: { $in: _runEvIds }, status: 'playing' }, { projection: { roomId: 1 } }).limit(512).toArray();
        // <<< v183-clock-active-rooms
        return matches.map(m => m.roomId).filter(Boolean);
      },
      loadRoom: id => TROOMS.findOne({ _id: id }),
      commit: async (doc, next, clock, automatic) => {
        const now = Date.now();
        const changed = next !== doc.gameState;
        const nv = doc.version + 1;
        const set = { playerClock: clock, version: nv, updatedAt: now };
        if (changed) {
          next = Object.assign({}, next, { log: [...(next.log || []), {
            turn: next.turn, playerIndex: null, timestamp: now,
            message: '⏱ 個人操作時間已到，電腦完成必要收尾動作。',
          }] });
          set.gameState = next;
          set.actorSeat = currentActorSeat(next);
          set.lastActionAt = now;
        }
        const wr = await TROOMS.updateOne(
          { _id: doc._id, version: { $eq: doc.version }, 'gameState.phase': 'playing', timeLimitTurn: doc.timeLimitTurn ?? null }, { $set: set });
        if (!wr || !wr.matchedCount) return false;
        _lpNotify(doc._id);
        if (changed && automatic) {
          tReplayOnApplied(doc, next, nv);
          if (doc.gameState.activePlayerIndex !== next.activePlayerIndex) snapshotTurn(doc.matchId, doc.eventId, next);
          if (next.phase === 'game-over') await onMatchGameOver(doc, next);
        }
        return true;
      },
      warn: message => console.warn('[player-clock] ' + message),
      notifyPolicyChange: ids => { for (const id of ids) _lpNotify(id); },
    }) : null;
    app.get('/api/tourn-player-clock', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        if (!playerClockRuntime) return res.status(503).json({ error: '伺服器引擎尚未更新' });
        await playerClockRuntime.refresh();
        if (!playerClockRuntime.ready()) return res.status(503).json({ error: '設定讀取失敗，狀態未知' });
        res.set('Cache-Control', 'no-store');
        res.json({ playerClockApi: 1, policy: playerClockRuntime.currentPolicy() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tourn-player-clock', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        if (!playerClockRuntime) return res.status(503).json({ error: '伺服器引擎尚未更新' });
        const policy = await playerClockRuntime.configure(req.body && req.body.enabled, req.body && req.body.minutes);
        res.json({ ok: true, playerClockApi: 1, policy });
        void playerClockRuntime.refresh();
      } catch (e) { res.status(400).json({ error: e.message }); }
    });
    if (playerClockRuntime) {
      const refreshClock = setInterval(() => { void playerClockRuntime.refresh(); }, 5000);
      const tickClock = setInterval(() => { void playerClockRuntime.tick(); }, 250);
      if (refreshClock.unref) refreshClock.unref();
      if (tickClock.unref) tickClock.unref();
      // 等整個 IIFE 完成，才可以使用下方的 TMATCH／回放與終局函式。
      setTimeout(() => { void playerClockRuntime.refresh(); }, 1000).unref();
    }
    // <<< v6592-player-clock
    // >>> v167-time-limit-verdict
    // ⭐server v1.67（v6.566，站長 2026-10-14）：「錦標賽如果雙方對局超過25分鐘，會以剩下獎賞卡少的那方獲勝，我希望增加切換的功能，
    //   可以讓我調整 錦標賽要使用 超過25分鐘時，獎賞卡少的那方獲勝 or 雙方皆判敗，然後再幫我預設，錦標賽是 超過25分鐘，
    //   後攻玩家結束回合後，如果未分出勝負，雙方皆判敗」。
    //   ・'double-loss'（預設）：最後回合（後攻方結束他的下一個回合）打完仍未分出勝負 ⇒ 雙方皆判敗（不比獎賞卡）。
    //   ・'prizes'：舊規則 ⇒ 剩餘獎賞卡少的一方獲勝；相同 ⇒ 雙方皆判敗。
    //   ・「最後回合」的機制（時間到先標記、後攻方結束回合才判）兩種模式完全相同，只差最後怎麼判。
    //   ・每一場在「時間到、標記最後回合」那一刻記下當時的模式（TMATCH.timeLimitVerdict），之後站長切換不影響已經宣布的場次。
    //   ⚠ 放在錦標賽區塊（TAIL_ANCHOR）之前、路徑不用錦標賽前綴 ⇒ 設定本身不動 28 把鎖；套用在錦標賽區塊的時限判定那幾行（另有還原表）。
    //   ⚠ 讀取量：tournamentConfig 一份文件，記憶體快取 10 秒；只有時限掃描（每 30 秒、而且只有超時的場次）和 admin 會讀。
    const TLV_DOC_ID = 'timeLimitVerdict';
    const TLV_MODES = ['double-loss', 'prizes'];
    const TLV_DEFAULT = 'double-loss';
    let _tlvCache = null;   // { at, mode }
    async function tTimeLimitVerdict() {
      const now = Date.now();
      if (_tlvCache && now - _tlvCache.at < 10000) return _tlvCache.mode;
      let mode = TLV_DEFAULT;
      try {
        const d = await db.collection('tournamentConfig').findOne({ _id: TLV_DOC_ID }, { projection: { mode: 1 } });
        if (d && TLV_MODES.includes(d.mode)) mode = d.mode;
      } catch (e) { /* 讀不到就用預設（雙方皆判敗） */ }
      _tlvCache = { at: now, mode };
      return mode;
    }
    app.get('/api/tourn-time-limit-verdict', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        res.set('Cache-Control', 'no-store');
        res.json({ tlvApi: 1, mode: await tTimeLimitVerdict(), defaultMode: TLV_DEFAULT, modes: TLV_MODES });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tourn-time-limit-verdict', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const mode = req.body && req.body.mode;
        if (!TLV_MODES.includes(mode)) return res.status(400).json({ error: 'mode 只能是 double-loss 或 prizes' });
        await db.collection('tournamentConfig').updateOne({ _id: TLV_DOC_ID },
          { $set: { mode, updatedAt: Date.now(), updatedBy: String(id.email || id.uid || '') } }, { upsert: true });
        _tlvCache = null;   // 立刻生效，不等 10 秒快取
        res.json({ ok: true, tlvApi: 1, mode: await tTimeLimitVerdict() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // <<< v167-time-limit-verdict
    // >>> v176-tournament-seasons
    let seasonServiceInstance;
    function seasonService() {
      if (!TENG.createSeasonService) throw new Error('請先更新賽季引擎');
      return seasonServiceInstance || (seasonServiceInstance = TENG.createSeasonService(db.collection('tournamentSeasonState')));
    }
    const seasonRankCache = new Map(), seasonRankFlight = new Map();
    let seasonRankEpoch = 0;
    function seasonRankInvalidate() { seasonRankEpoch++; seasonRankCache.clear(); seasonRankFlight.clear(); }
    app.get('/api/admin-tourn-seasons', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error || !isTournAdmin(id)) return res.status(403).json({error:'需要管理員權限'});
        const s = await seasonService().load(true);
        res.set('Cache-Control','no-store');
        res.json({seasonApi:1,revision:s.revision,seasons:s.seasons,pending:s.pending});
      } catch(e) { res.status(503).json({error:e.message}); }
    });
    app.post('/api/admin-tourn-seasons', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error || !isTournAdmin(id)) return res.status(403).json({error:'需要管理員權限'});
        const b = req.body || {};
        if (b.preview === true) return res.json(await seasonService().preview(b));
        const s = await seasonService().commit(b,String(id.uid || id.email));
        seasonRankInvalidate();
        res.json({ok:true,seasonApi:1,revision:s.revision,seasons:s.seasons,pending:s.pending});
      } catch(e) { res.status(409).json({error:e.message}); }
    });
    // <<< v176-tournament-seasons
    // >>> v175-managed-presets
    let managedPresetService;
    function presetService() {
      if (!TENG.createPresetService || !TENG.parsePresetText || !TENG.presetPublicCatalog || !Array.isArray(TENG.PRESET_DECKS)) throw new Error('請先更新伺服器引擎');
      return managedPresetService || (managedPresetService = TENG.createPresetService(db.collection('managedPresetDecks'), TENG.PRESET_DECKS));
    }
    let presetCache = null, presetFlight = null;
    app.get('/api/preset-decks', async (req, res) => {
      try {
        if (!presetCache || Date.now() - presetCache.at > 30000) {
          if (!presetFlight) presetFlight = presetService().read().then(d => ({ at: Date.now(), data: TENG.presetPublicCatalog(d) })).finally(() => { presetFlight = null; });
          const next = await presetFlight;
          if (!presetCache || next.data.revision >= presetCache.data.revision) presetCache = next;
        }
        res.set('Cache-Control', 'no-cache');
        res.json(presetCache.data);
      } catch (e) { res.status(503).json({ error: e.message }); }
    });
    app.get('/api/admin-preset-decks', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error || !isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
        res.set('Cache-Control', 'no-store');
        const d = await presetService().read();
        res.json({ revision: d.revision, decks: d.decks });
      } catch (e) { res.status(503).json({ error: e.message }); }
    });
    app.post('/api/admin-preset-decks', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error || !isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
        const b = req.body || {};
        const parse = () => TENG.parsePresetText(b.name, b.text, TPOOL);
        if (b.action === 'preview') {
          const d = parse();
          return res.json({ deck: d, cards: d.entries.map(e => ({ name: TPOOL.get(e.cardId).name, setCode: TPOOL.get(e.cardId).setCode, collectorNumber: TPOOL.get(e.cardId).collectorNumber, cardId: e.cardId, count: e.count })) });
        }
        const d = await presetService().mutate(b, String(id.uid || id.email), parse);
        presetCache = { at: Date.now(), data: TENG.presetPublicCatalog(d) };
        res.json({ ok: true, revision: d.revision });
      } catch (e) { res.status(400).json({ error: e.message }); }
    });
    // <<< v175-managed-presets
    // >>> v153-tourn-deck-validate
    // ⭐⭐ server patch v1.53（2026-10-02，站長核准）：錦標賽報名的牌組改在伺服器端也跑完整規則。
    //   以前 /register、/register-and-checkin、/propose 只檢查 60 張 ⇒ 改過的前端或很舊的快取版本
    //   可以用「沒有基礎寶可夢／同名超過 4 張／ACE SPEC 超過 1 張／不能使用的卡」報名。
    //   ⚠ 規則**只有一份**：引擎 bundle 匯出的 validateDeck（src/lib/decks/validation.ts，與牌組編輯器、
    //     前端 v6.465 的 tDeckSubmitError、牌組公布欄 dpValidateDeck 同一支）；卡牌政策沿用 v6.340 的同步（TENG.setCardPolicy）。
    //   ⚠ 只擋「新的報名」：已經報名的人、報到、開戰（makeGame）一律不動（站長：不可讓人比賽中途被判出局）。
    //   ⚠ 純記憶體計算（60 張、不讀 DB），只在報名類端點各跑一次；對戰路徑完全不經過這裡。
    //   ⚠ 舊 bundle 沒有 validateDeck ⇒ 只檢查卡片存在（同 dpValidateDeck 的 fail-open）；驗證器本身丟例外 ⇒ 不擋。
    //   回傳 null ＝ 合法；否則回傳給玩家看的錯誤字串（格式與前端 tDeckSubmitError 一致）。
    function tournDeckIssue(entries, deckName) {
      if (!Array.isArray(entries)) return null;   // 60 張檢查在呼叫端（deckCount）
      const norm = [];
      for (const e of entries) {
        const cid = String(e && e.cardId != null ? e.cardId : '');
        if (!TPOOL.get(cid)) return '牌組含有本站沒有的卡片（id ' + cid + '）';
        norm.push({ cardId: cid, count: Number(e.count) || 0 });
      }
      if (!TENG || typeof TENG.validateDeck !== 'function') return null;
      try {
        const r = TENG.validateDeck({ id: 'treg', name: String(deckName || '牌組'), entries: norm, createdAt: 0, updatedAt: 0 }, TPOOL);
        // ⚠ 欄位名是 legal（不是 valid）—— 寫錯會恆為 undefined ⇒ 整條靜默失效（dpValidateDeck 同一個坑）
        if (r && r.legal === false && Array.isArray(r.issues) && r.issues.length) return '牌組不符合規則：' + r.issues.join('；');
      } catch (_e) { /* 驗證器本身出錯不擋報名 */ }
      return null;
    }
    // <<< v153-tourn-deck-validate
    // >>> v155-home-tourn-summary
    // ⭐server v1.55（v6.479 首頁網頁版右欄「錦標賽動態」小卡）：**免登入**的唯讀賽事摘要。
    //   首頁不載 Firebase Auth（v5.971 起首屏不帶 firebase），所以不能打要身分的 /api/tournament/event。
    //   ⚠ 只回公開資訊：賽事名稱、階段、報名人數／上限、報名截止時間、目前輪次、是否社群賽。
    //     不回任何玩家暱稱、uid、提案人、牌組（openList 原始文件含 proposerUid／proposerName ⇒ 逐欄挑選，絕不整份回傳）。
    //   ⚠ 資料取自 getEventShared()（與 /event 共用 3 秒快取＋在途合併）⇒ 不增加任何 DB 查詢型態。
    //   ⚠ 刻意放在錦標賽區塊（TAIL_ANCHOR）之前、路徑也不用錦標賽前綴 ⇒ 錦標賽區塊 28 把鎖一把都不動。
    //     getEventShared 是同一個 try 區塊裡的函式宣告（提升）；_eventShared 等 let 在請求進來時早已初始化。
    //   ⚠ 回哨兵 homeTournApi:1 ⇒ 前端拿不到（舊伺服器 404／測試站沒有 API）就整張卡不顯示。
    app.get('/api/home/tourn-summary', async (req, res) => {
      try {
        const shared = await getEventShared();
        const events = shared.openList
          .filter((_e) => _e && typeof _e.status === 'string' && _e.status !== 'draft' && _e.status !== 'finished')
          .map((_e) => ({ name: String(_e.name || ''), status: _e.status, regCount: shared.regCounts[_e._id] || 0, maxPlayers: _e.maxPlayers || null, registrationCloseAt: _e.registrationCloseAt || null, currentRound: _e.currentRound || 0, community: !!_e.createdByPlayer }));
        res.set('Cache-Control', 'no-store');
        res.json({ homeTournApi: 1, serverNow: Date.now(), events });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // <<< v155-home-tourn-summary
    // >>> v168-chat-dedupe
    // ⭐server v1.68（v6.575，站長 2026-10-16）：「錦標賽聊天室 應該要禁止玩家連續傳送一模一樣的對話內容，造成洗版」。
    //   同一個帳號送出的內容跟他自己上一則**成功送出**的「比對鍵」相同、且在 10 分鐘內 ⇒ 429「請勿連續傳送相同的內容」，不寫入。
    //   比對鍵（只拿來比，寫進 DB 的文字照原端點不變）：NFKC（全形英數→半形）→ 拿掉零寬字元 → 空白壓一格 → 去頭尾 → 英文轉小寫 → 前 200 字
    //   ⇒「hi」「HI」「ｈｉ」「hi＋零寬空白」都算同一句（審查 P3：原本只壓空白，改大小寫或夾零寬字元就繞過）。
    //   系統管理員不受限（公告可能要重發；判準直接用區塊內的 isTournAdmin，不另抄一份）；
    //   未驗證身分（沒有 token、只帶 playerId）不進比對 ⇒ 交給原端點回 403（審查 P3：否則可拿 429 探測別人上一則說了什麼）。
    //   ⚠ 刻意做成「同路徑、先註冊」的前置 handler，放在錦標賽區塊（TAIL_ANCHOR）之前 ⇒ 原本的 /api/tournament/chat
    //     一個字都不動（28 把鎖不必重釘）。Express 依註冊順序執行：這裡判斷完呼叫 next() 就交給原端點。
    //   ⚠ 任何判斷不了的情況（沒有內容、身分驗不過、例外）一律 next() ⇒ 由原端點照舊回錯誤，不製造第二套判準。
    //   ⚠ 「上一則」只在原端點真的回 { ok: true } 時才記（被限速、被擋下的不算），存在記憶體（pm2 單一 fork）；
    //     重啟後第一則不比對（可接受：只是少擋一次）。上限 5000 個帳號，超過就整個清空重來（不會無限長大）。
    const CHAT_DUP_WINDOW_MS = 10 * 60 * 1000;
    const _chatLastText = new Map();   // uid -> { text, ts }
    const chatDupKey = (t) => String(t || '').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 200);
    app.post('/api/tournament/chat', async (req, res, next) => {
      try {
        const text = chatDupKey(req.body && req.body.text);
        if (!text) return next();
        const id = await tournIdentity(req);
        if (!id || id.error || !id.uid || id.verified !== true) return next();
        if (isTournAdmin(id)) return next();
        const last = _chatLastText.get(id.uid);
        if (last && last.text === text && Date.now() - last.ts < CHAT_DUP_WINDOW_MS) {
          return res.status(429).json({ error: '請勿連續傳送相同的內容', code: 'chat-duplicate' });
        }
        const _json = res.json.bind(res);
        res.json = (body) => {
          if (body && body.ok === true) {
            if (_chatLastText.size >= 5000) _chatLastText.clear();
            _chatLastText.set(id.uid, { text, ts: Date.now() });
          }
          return _json(body);
        };
        return next();
      } catch (_e) { return next(); }
    });
    // <<< v168-chat-dedupe
    // >>> v170-deck-post-replays
    // ⭐server v1.70（v6.583，站長 2026-10-17）：牌組公布欄的投稿可以附上「這副牌的對戰紀錄」，給其他玩家學習。
    //   站長裁定：①錦標賽回放＋一般對戰復盤兩種一起做 ②一般對戰復盤裡對手的名字一律改成「對手」
    //   ③每篇投稿不限場次 ④vs AI（與本機雙人）的復盤不開放 ⑤admin 要能個別移除附加的回放。
    //   ・錦標賽：只存 matchId 參照（回放資料本來就在伺服器，看的時候走既有 /api/tournament/replay）。
    //     附加時驗證：投稿者確實是那場的選手、那場已結束且真的有開打、那場登記的牌組與這篇投稿**完全相同**。
    //   ・一般對戰：玩家上傳瀏覽器裡的復盤檔（gzip）。伺服器解壓、驗格式，只收線上對戰（vs AI／本機雙人不收），
    //     **不相信檔案自報的遮蔽旗標**：每一格與終局都用 replay-share.ts 重新遮一次（對手手牌、未翻開的獎賞卡、雙方牌庫），
    //     對戰紀錄拿掉對手的私有訊息、對手名字（所有格子出現過的聯集）一律改成「對手」（只換前後是邊界的地方），
    //     並檢查投稿者那一側看得到的卡全都在這篇投稿的牌組裡。檔案是玩家端產生的，畫面標示「玩家上傳」。
    //     ⚠ 處理在主執行緒：全站同時只處理一份、解壓／壓縮用非同步版、每 20 格讓出事件迴圈（錦標賽同一個程序）。
    //   ・移除：投稿者本人或 admin，軟刪（status: 'removed'），清單與檔案端點立即不再提供。
    //   ⚠ 刻意放在錦標賽區塊（TAIL_ANCHOR）之前、路徑用 /api/deck-posts-replays（連字號前綴，避開 /api/deck-posts/:id）⇒ 28 把鎖不動。
    //   ⚠ 錦標賽區塊裡的 const（TMATCH、DPOSTS…）在註冊當下還在 TDZ ⇒ 這裡一律自己拿 db.collection(…) 的 handle（同一個 collection）。
    //   ⚠ 一般對戰復盤的上傳用 application/octet-stream 原始位元組（不經 express.json 的大小上限），自己讀串流並設上限。
    const _dprCol = db.collection('deckPostReplays');
    const _dprPosts = db.collection('deckPosts');
    const _dprMatches = db.collection('tournamentMatches');
    _dprCol.createIndexes([{ key: { postId: 1, status: 1, createdAt: 1 } }]).catch(() => { /* best-effort */ });
    const DPR_UPLOAD_MAX = 512 * 1024;          // 上傳的壓縮檔上限（一般一場 30～60KB）
    const DPR_RAW_MAX = 8 * 1024 * 1024;        // 解壓後上限（防壓縮炸彈；一場正常對局約 2～3MB）
    const DPR_STEPS_MAX = 4000;                 // 與 replay-record.ts 的 MAX_REPLAY_STEPS 一致
    const _dprBuckets = new Map();
    function dprRate(key, windowMs, max) {
      const now = Date.now();
      const arr = (_dprBuckets.get(key) || []).filter((t) => now - t < windowMs);
      if (arr.length >= max) { _dprBuckets.set(key, arr); return false; }
      arr.push(now); _dprBuckets.set(key, arr);
      if (_dprBuckets.size > 5000) { for (const [k, v] of _dprBuckets) if (!v.length || now - v[v.length - 1] > 3600000) _dprBuckets.delete(k); }
      return true;
    }
    let _dprZlib = null;
    async function dprZlib() { if (!_dprZlib) _dprZlib = await import('node:zlib'); return _dprZlib; }
    /** 只認 email 帳號（verified）；拿不到回 null */
    async function dprSoftId(req) {
      try { const id = await tournIdentity(req); return (id && !id.error && id.verified) ? id : null; } catch (_e) { return null; }
    }
    /** 投稿（只取需要的欄位）；刪除的當不存在 */
    async function dprPost(postId) {
      if (!postId || typeof postId !== 'string' || postId.length > 80) return null;
      const p = await _dprPosts.findOne({ _id: postId }, { projection: { uid: 1, status: 1, entries: 1 } });
      return (p && p.status !== 'deleted') ? p : null;
    }
    /** 牌組 → cardId 張數表（忽略其他欄位、同 cardId 合併） */
    function dprCounts(entries) {
      const m = new Map();
      for (const e of (Array.isArray(entries) ? entries : [])) {
        if (!e) continue;
        const cid = String(e.cardId == null ? '' : e.cardId); const n = Number(e.count);
        if (!cid || !Number.isFinite(n) || n <= 0) continue;
        m.set(cid, (m.get(cid) || 0) + n);
      }
      return m;
    }
    function dprSameDeck(a, b) {
      const x = dprCounts(a), y = dprCounts(b);
      if (x.size === 0 || x.size !== y.size) return false;
      for (const [k, v] of x) if (y.get(k) !== v) return false;
      return true;
    }
    /** 某位玩家在某場賽事登記的牌組：先看報名表，查不到再看永久歸檔 */
    async function dprRegDeck(eventId, uid) {
      const r = await db.collection('tournamentRegistrations').findOne({ _id: eventId + '__' + uid }, { projection: { deckEntries: 1 } });
      if (r && Array.isArray(r.deckEntries) && r.deckEntries.length) return r.deckEntries;
      const a = await db.collection('tournamentArchives').findOne({ _id: 'arch_' + eventId }, { projection: { players: 1 } });
      const me = a && Array.isArray(a.players) ? a.players.find((p) => p && p.uid === uid) : null;
      return (me && Array.isArray(me.deckEntries)) ? me.deckEntries : null;
    }
    /** 一場錦標賽對局能不能被當成「有開打、已結束」的回放 */
    function dprMatchPlayable(m) {
      return !!m && m.status === 'done' && m.bye !== true && m.noShow !== true && m.doubleNoShow !== true && Number(m.gameStartedAt) > 0;
    }
    function dprResultOf(winnerSide, mySide) {
      if (winnerSide !== 0 && winnerSide !== 1) return 'draw';
      return winnerSide === mySide ? 'win' : 'lose';
    }
    // ── 一般對戰復盤：淨化規則只有一份（src/lib/deck-posts/replay-share.ts，經引擎 bundle 匯出成 TENG.share*）──
    //   ⚠ 舊 bundle（還沒跑 update-tournament.bat 重建）沒有這幾支 ⇒ 上傳一律 503（fail-closed：寧可不收，也不可以收下沒淨化的檔）。
    function dprShareReady() {
      return !!(TENG && ['shareReplayHeader', 'shareOpponentNames', 'shareSanitizeState', 'shareSanitizeLog', 'shareSanitizeMeta', 'shareDeckCounts'].every((k) => typeof TENG[k] === 'function'));
    }
    const dprYield = () => new Promise((r) => setImmediate(r));
    let _dprBusy = 0;   // 全站同時只處理一份上傳（處理時每 20 格讓出事件迴圈，錦標賽不會被卡住）
    function dprReadBody(req, max) {
      return new Promise((resolve, reject) => {
        if (Buffer.isBuffer(req.body)) return req.body.length > max ? reject(new Error('too-large')) : resolve(req.body);
        // ⚠ 只看 readableEnded（串流真的被讀完）。不可以看 req.complete：Node 只要整個 body 已經收到就設 true（還沒有人讀），
        //   handler 先 await 身分與投稿查詢，小檔案早就收完 ⇒ 會被誤判成「被讀走」⇒ 415（v6.583 正式站實例：一般對戰復盤全部「上傳格式錯誤」）。
        if (req.readableEnded) return reject(new Error('consumed'));   // 已被別的 body parser 讀走（例如送成 JSON）⇒ 不會再有 end 事件，直接拒收
        const chunks = []; let n = 0, over = false;
        // ⭐審查 P3：慢慢送 body 會一直佔著「同時只處理一份」的名額 ⇒ 20 秒讀不完就放棄
        const timer = setTimeout(() => { reject(new Error('timeout')); try { req.destroy(); } catch (_e) { /* */ } }, 20000);
        // ⭐複審 P3-3：超過上限不馬上 destroy（socket 一關，413 送不出去，前端只會看到「連線失敗」）⇒ 先回 413、剩下的 body 繼續讀掉丟棄；
        //   惡意的超大 body 由上面的 20 秒計時器收尾。
        req.on('data', (c) => { if (over) return; n += c.length; if (n > max) { over = true; chunks.length = 0; reject(new Error('too-large')); } else chunks.push(c); });
        req.on('end', () => { clearTimeout(timer); if (!over) resolve(Buffer.concat(chunks)); });
        req.on('error', (e) => { clearTimeout(timer); reject(new Error('aborted')); });
        // ⭐複審 P2-1：上游若曾 pause 過串流，on('data') 不會自動 resume ⇒ 會一路等到 20 秒逾時（期間佔著上傳名額）
        req.resume();
      });
    }
    function dprPublic(d, canRemove) {
      return { id: d._id, kind: d.kind, matchId: d.kind === 'tournament' ? d.matchId : null, label: d.label || '', result: d.result || 'draw',
        turns: d.turns || null, steps: d.steps || null, createdAt: d.createdAt || 0, canRemove: !!canRemove };
    }
    // 清單（公開）：投稿被下架時只有本人與 admin 看得到
    app.get('/api/deck-posts-replays', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const post = await dprPost(String((req.query && req.query.postId) || ''));
        const id = await dprSoftId(req);
        const isOwner = !!(id && post && post.uid === id.uid), isAdmin = !!(id && isTournAdmin(id));
        if (!post || (post.status !== 'published' && !isOwner && !isAdmin)) return res.status(404).json({ error: '找不到這篇投稿' });
        const docs = await _dprCol.find({ postId: post._id, status: 'active' }, { projection: { gz: 0 } }).sort({ createdAt: 1 }).limit(500).toArray();
        res.json({ dprApi: 1, canAttach: isOwner, isAdmin, items: docs.map((d) => dprPublic(d, isOwner || isAdmin)) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // 投稿者可以附加的錦標賽對局（最近 30 場；附上「牌組是否相同」「是否已附加」）
    app.get('/api/deck-posts-replays/candidates', async (req, res) => {
      try {
        res.set('Cache-Control', 'no-store');
        const id = await dprSoftId(req);
        if (!id) return res.status(401).json({ error: '請用 email 帳號登入' });
        const post = await dprPost(String((req.query && req.query.postId) || ''));
        if (!post || post.uid !== id.uid) return res.status(403).json({ error: '只有投稿者可以附加對戰紀錄' });
        if (!dprRate('c:' + id.uid, 60000, 20)) return res.status(429).json({ error: '請求過於頻繁' });
        if (!(await mtmIndexesReady())) return res.json({ dprApi: 1, matches: [] });   // 索引沒好 ⇒ 不做全表掃描（沿用 v1.66）
        const ms = await _dprMatches.find({ $or: [{ p1uid: id.uid }, { p2uid: id.uid }], status: 'done', bye: { $ne: true }, noShow: { $ne: true }, doubleNoShow: { $ne: true }, gameStartedAt: { $gt: 0 } },
          { projection: { eventId: 1, round: 1, p1uid: 1, p2uid: 1, p1name: 1, p2name: 1, winnerUid: 1, finalTurn: 1, gameStartedAt: 1, endedAt: 1 } })
          .sort({ gameStartedAt: -1 }).limit(30).toArray();
        const attached = new Set((await _dprCol.find({ postId: post._id, status: 'active', kind: 'tournament' }, { projection: { matchId: 1 } }).toArray()).map((d) => d.matchId));
        const decks = new Map(); const names = new Map();
        for (const evId of [...new Set(ms.map((m) => String(m.eventId || '')).filter(Boolean))]) {
          decks.set(evId, await dprRegDeck(evId, id.uid));
          const ev = await db.collection('tournamentEvents').findOne({ _id: evId }, { projection: { name: 1 } });
          const ar = ev ? null : await db.collection('tournamentArchives').findOne({ _id: 'arch_' + evId }, { projection: { eventName: 1 } });
          names.set(evId, String((ev && ev.name) || (ar && ar.eventName) || ''));
        }
        res.json({ dprApi: 1, matches: ms.map((m) => {
          return { matchId: String(m._id), eventName: names.get(String(m.eventId)) || '', round: m.round || null,
            result: m.winnerUid ? (m.winnerUid === id.uid ? 'win' : 'lose') : 'draw', turns: m.finalTurn || null,
            at: Number(m.endedAt) || Number(m.gameStartedAt) || 0, sameDeck: dprSameDeck(decks.get(String(m.eventId)), post.entries), attached: attached.has(String(m._id)) };
        }) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // 附加一場錦標賽回放
    app.post('/api/deck-posts-replays/tournament', async (req, res) => {
      try {
        const id = await dprSoftId(req);
        if (!id) return res.status(401).json({ error: '請用 email 帳號登入' });
        const b = req.body || {};
        const post = await dprPost(String(b.postId || ''));
        if (!post || post.uid !== id.uid) return res.status(403).json({ error: '只有投稿者可以附加對戰紀錄' });
        if (!dprRate('a:' + id.uid, 60000, 20)) return res.status(429).json({ error: '操作太頻繁，請稍候再試' });
        const matchId = String(b.matchId || '').slice(0, 120);
        const m = matchId ? await _dprMatches.findOne({ _id: matchId }, { projection: { eventId: 1, round: 1, p1uid: 1, p2uid: 1, winnerUid: 1, finalTurn: 1, status: 1, bye: 1, noShow: 1, doubleNoShow: 1, gameStartedAt: 1 } }) : null;
        if (!m) return res.status(404).json({ error: '找不到這場對戰' });
        if (m.p1uid !== id.uid && m.p2uid !== id.uid) return res.status(403).json({ error: '只能附加自己打過的對戰' });
        if (!dprMatchPlayable(m)) return res.status(400).json({ error: '這場對戰還沒結束或沒有開打，沒有回放' });
        if (!dprSameDeck(await dprRegDeck(String(m.eventId), id.uid), post.entries)) return res.status(400).json({ error: '這場對戰登記的牌組跟這篇投稿的牌組不一樣' });
        const dup = await _dprCol.findOne({ postId: post._id, status: 'active', kind: 'tournament', matchId }, { projection: { _id: 1 } });
        if (dup) return res.status(409).json({ error: '這場對戰已經附加過了' });
        const ev = await db.collection('tournamentEvents').findOne({ _id: String(m.eventId) }, { projection: { name: 1 } });
        const ar = ev ? null : await db.collection('tournamentArchives').findOne({ _id: 'arch_' + String(m.eventId) }, { projection: { eventName: 1 } });
        const evName = String((ev && ev.name) || (ar && ar.eventName) || '網站賽');
        const now = Date.now();
        const doc = { _id: 'dpr_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10), postId: post._id, uid: id.uid, kind: 'tournament', matchId,
          label: evName + (m.round ? '・第 ' + m.round + ' 輪' : ''), result: m.winnerUid ? (m.winnerUid === id.uid ? 'win' : 'lose') : 'draw', turns: m.finalTurn || null,
          status: 'active', createdAt: now };
        await _dprCol.insertOne(doc);
        if (app.locals && app.locals._deckPostReplayInvalidate) app.locals._deckPostReplayInvalidate();
        res.json({ ok: true, item: dprPublic(doc, true) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // 附加一份一般對戰復盤（body＝復盤檔的 gzip 原始位元組）
    app.post('/api/deck-posts-replays/upload', async (req, res) => {
      let mine = false;
      try {
        const id = await dprSoftId(req);
        if (!id) return res.status(401).json({ error: '請用 email 帳號登入' });
        const post = await dprPost(String((req.query && req.query.postId) || ''));
        if (!post || post.uid !== id.uid) return res.status(403).json({ error: '只有投稿者可以附加對戰紀錄' });
        if (!dprShareReady()) return res.status(503).json({ error: '伺服器還在更新，暫時不能上傳，請稍後再試' });
        if (!dprRate('u:' + id.uid, 60000, 10) || !dprRate('ud:' + id.uid, 86400000, 100)) return res.status(429).json({ error: '上傳太頻繁，請稍候再試' });
        if (_dprBusy > 0) return res.status(429).json({ error: '伺服器正在處理別的上傳，請幾秒後再試' });
        _dprBusy++; mine = true;
        let buf;
        try { buf = await dprReadBody(req, DPR_UPLOAD_MAX); } catch (e) {
          const m = e && e.message;
          // ⭐複審 P3-5：415 附上診斷（正式站的 server.js 看不到；若還是 415，一次上傳就看得出是哪個 parser 先讀走了 body）
          if (m === 'consumed') return res.status(415).json({ error: '上傳格式錯誤', diag: { body: typeof req.body, ended: !!req.readableEnded } });
          if (m === 'timeout') return res.status(408).json({ error: '上傳逾時，請再試一次' });
          if (m === 'too-large') return res.status(413).json({ error: '復盤檔太大' });
          return res.status(400).json({ error: '上傳中斷，請再試一次' });   // 複審 P3-4：連線中斷不再說成「檔案太大」
        }
        if (!buf || buf.length < 2) return res.status(400).json({ error: '沒有收到復盤檔' });
        const z = await dprZlib();
        let text;
        try {
          text = (buf[0] === 0x1f && buf[1] === 0x8b)
            ? (await new Promise((ok, ng) => z.gunzip(buf, { maxOutputLength: DPR_RAW_MAX }, (e, r) => (e ? ng(e) : ok(r))))).toString('utf8')
            : (buf.length > DPR_RAW_MAX ? null : buf.toString('utf8'));
        } catch (_e) { text = null; }
        if (text == null) return res.status(400).json({ error: '復盤檔無法解壓縮（或解壓後太大）' });
        let obj; try { obj = JSON.parse(text); } catch (_e) { return res.status(400).json({ error: '復盤檔格式錯誤' }); }
        text = null;
        const h = TENG.shareReplayHeader(obj);
        if (h.error) return res.status(400).json({ error: h.error });
        if (obj.snapshots.length > DPR_STEPS_MAX) return res.status(400).json({ error: '復盤檔太長' });
        const seat = h.seat;
        const names = TENG.shareOpponentNames(obj, seat);
        const deck = TENG.shareDeckCounts(post.entries);
        let kinds = 0;
        const snaps = [];
        for (let i = 0; i < obj.snapshots.length; i++) {
          const sn = obj.snapshots[i];
          const r = TENG.shareSanitizeState(sn.state, seat, names, deck);
          if (r.error) return res.status(400).json({ error: r.error });
          kinds = Math.max(kinds, r.kinds);
          snaps.push({ turn: sn.turn, activePlayerIndex: sn.activePlayerIndex == null ? null : sn.activePlayerIndex, logLen: sn.logLen, ...(sn.at != null ? { at: sn.at } : {}), state: r.state });
          obj.snapshots[i] = null;
          if (i % 20 === 19) await dprYield();
        }
        const fr = TENG.shareSanitizeState(obj.finalState, seat, names, deck);
        if (fr.error) return res.status(400).json({ error: fr.error });
        kinds = Math.max(kinds, fr.kinds);
        if (kinds < 3) return res.status(400).json({ error: '這份復盤看得到的卡太少，無法確認是這副牌組' });
        const data = { format: obj.format, v: obj.v, meta: TENG.shareSanitizeMeta(obj, seat, names), finalLog: TENG.shareSanitizeLog(obj.finalLog, seat, names), finalState: fr.state, snapshots: snaps };
        obj = null;
        const gameId = data.meta.gameId || '';
        if (gameId) {
          const dup = await _dprCol.findOne({ postId: post._id, status: 'active', kind: 'casual', gameId }, { projection: { _id: 1 } });
          if (dup) return res.status(409).json({ error: '這場對戰已經附加過了' });
        }
        await dprYield();
        const gz = await new Promise((ok, ng) => z.gzip(Buffer.from(JSON.stringify(data), 'utf8'), (e, r) => (e ? ng(e) : ok(r))));
        const w = fr.state.winner;
        const now = Date.now();
        const doc = { _id: 'dpr_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10), postId: post._id, uid: id.uid, kind: 'casual',
          gameId: gameId || null, label: '一般對戰', result: dprResultOf(w, seat), turns: data.meta.finalTurn || Number(fr.state.turn) || null, steps: snaps.length,
          bytes: gz.length, gz: gz.toString('base64'), status: 'active', createdAt: now };
        await _dprCol.insertOne(doc);
        if (app.locals && app.locals._deckPostReplayInvalidate) app.locals._deckPostReplayInvalidate();
        res.json({ ok: true, item: dprPublic(doc, true) });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
      finally { if (mine) _dprBusy--; }
    });
    // 一般對戰復盤的檔案（已改過對手名字的 gzip）
    app.get('/api/deck-posts-replays/file', async (req, res) => {
      try {
        const rid = String((req.query && req.query.id) || '').slice(0, 80);
        const d = rid ? await _dprCol.findOne({ _id: rid, status: 'active', kind: 'casual' }) : null;
        if (!d || !d.gz) return res.status(404).json({ error: '找不到這份對戰紀錄（可能已被移除）' });
        const post = await dprPost(String(d.postId));
        if (!post) return res.status(404).json({ error: '找不到這份對戰紀錄（可能已被移除）' });
        if (post.status !== 'published') {
          const id = await dprSoftId(req);
          if (!(id && (post.uid === id.uid || isTournAdmin(id)))) return res.status(404).json({ error: '找不到這份對戰紀錄（可能已被移除）' });
        }
        res.set('Cache-Control', 'no-store');
        res.set('Content-Type', 'application/octet-stream');
        res.send(Buffer.from(d.gz, 'base64'));
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // 移除（投稿者本人或 admin；軟刪）
    app.post('/api/deck-posts-replays/remove', async (req, res) => {
      try {
        const id = await dprSoftId(req);
        if (!id) return res.status(401).json({ error: '請用 email 帳號登入' });
        const rid = String((req.body && req.body.id) || '').slice(0, 80);
        const d = rid ? await _dprCol.findOne({ _id: rid, status: 'active' }, { projection: { postId: 1 } }) : null;
        if (!d) return res.status(404).json({ error: '找不到這份對戰紀錄（可能已被移除）' });
        const post = await _dprPosts.findOne({ _id: String(d.postId) }, { projection: { uid: 1 } });
        const admin = isTournAdmin(id);
        if (!admin && !(post && post.uid === id.uid)) return res.status(403).json({ error: '只有投稿者或管理員可以移除' });
        await _dprCol.updateOne({ _id: rid, status: 'active' }, { $set: { status: 'removed', removedAt: Date.now(), removedBy: admin && !(post && post.uid === id.uid) ? 'admin' : 'owner', gz: null } });   // 移除時連檔案內容一起清掉（用 $set 清成 null：test-v6244／v6340 ⑫ 不准新增欄位刪除的寫法）
        if (app.locals && app.locals._deckPostReplayInvalidate) app.locals._deckPostReplayInvalidate();
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: 'unavailable' }); }
    });
    // <<< v170-deck-post-replays

    // >>> v171-deck-post-replay-stats
    // v1.71／v6.588：只讀統計 active 附件；普通列表僅對當頁批次計數，不逐篇請求。
    // 依紀錄排序必須先計數再分頁；Mongo lookup 只回 count，不載入復盤 gz 或私人欄位。
    app.locals = app.locals || {};
    app.locals._deckPostReplayStats = async function ({ query, sort, page, pageSize }) {
      const projection = { entries: 0, uid: 0, email: 0, entriesHash: 0 };
      if (sort.replayCount) {
        const pipeline = [
          { $match: query },
          { $lookup: { from: 'deckPostReplays', let: { pid: '$_id' }, pipeline: [
            { $match: { status: 'active', $expr: { $eq: ['$postId', '$$pid'] } } },
            { $count: 'n' },
          ], as: '_replayStats' } },
          { $addFields: { replayCount: { $ifNull: [{ $arrayElemAt: ['$_replayStats.n', 0] }, 0] } } },
          { $sort: sort },
          { $facet: { docs: [{ $skip: (page - 1) * pageSize }, { $limit: pageSize }, { $project: { ...projection, _replayStats: 0 } }], total: [{ $count: 'n' }] } },
        ];
        const result = (await _dprPosts.aggregate(pipeline).toArray())[0];
        return [result ? result.docs : [], result && result.total[0] ? result.total[0].n : 0];
      }
      const [docs, total] = await Promise.all([
        _dprPosts.find(query, { projection }).sort(sort).skip((page - 1) * pageSize).limit(pageSize).toArray(),
        _dprPosts.countDocuments(query),
      ]);
      if (docs.length) {
        const counts = await _dprCol.aggregate([
          { $match: { postId: { $in: docs.map(d => d._id) }, status: 'active' } },
          { $group: { _id: '$postId', n: { $sum: 1 } } },
        ]).toArray();
        const byId = new Map(counts.map(d => [d._id, d.n]));
        for (const doc of docs) doc.replayCount = byId.get(doc._id) || 0;
      }
      return [docs, total];
    };
    // <<< v171-deck-post-replay-stats
    // >>> v178-seo-meta-and-sitemaps
    // v1.78：公開牌組動態 Sitemap、社群分享 SSR 預覽頁（LINE/Discord Open Graph + JSON-LD）、實戰環境熱門牌組統計
    let _seoSitemapCache = { xml: '', exp: 0 };
    let _seoMetaCache = { data: null, exp: 0 };
    // v6.626：冷快取的並行請求共用同一次查詢，失敗後允許重試。
    const _seoSingleFlight = load => {
      let pending = null;
      return () => {
        if (!pending) pending = Promise.resolve().then(load).finally(() => { pending = null; });
        return pending;
      };
    };
    const _seoXmlEsc = v => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
    const _seoHtmlEsc = v => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const _seoCardImgUrl = cid => {
      const id = String(cid || '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (!id) return 'https://www.ptcg-tw-sim.com/og-banner.jpg';
      const card = TPOOL.get(id);
      return card && /^https:\/\//.test(String(card.imageUrl || '')) ? String(card.imageUrl) : 'https://www.ptcg-tw-sim.com/og-banner.jpg';
    };

    const _seoLoadSitemap = _seoSingleFlight(async () => {
        const now = Date.now();
        const posts = await _dprPosts.find(
          { status: 'published' },
          { projection: { _id: 1, title: 1, archetype: 1, updatedAt: 1, createdAt: 1 } }
        ).sort({ createdAt: -1 }).limit(500).toArray();
        const today = new Date().toISOString().slice(0, 10);
        const urls = [
          `  <url><loc>https://www.ptcg-tw-sim.com/deck-posts</loc><lastmod>${today}</lastmod><changefreq>hourly</changefreq><priority>0.9</priority></url>`,
        ];
        const archSet = new Set();
        for (const p of posts) {
          const a = String(p.archetype || '').trim();
          if (a && a !== '其他 / 未分類' && a.length <= 40 && archSet.size < 100) archSet.add(a);
        }
        for (const a of archSet) {
          const loc = `https://www.ptcg-tw-sim.com/deck-posts?q=${encodeURIComponent(a)}`;
          urls.push(`  <url><loc>${_seoXmlEsc(loc)}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.8</priority></url>`);
        }
        for (const p of posts) {
          const pid = String(p._id || '').replace(/[^a-zA-Z0-9_-]/g, '');
          if (!pid) continue;
          const ts = Number(p.updatedAt || p.createdAt) || now;
          const dStr = new Date(ts).toISOString().slice(0, 10);
          const locPost = `https://www.ptcg-tw-sim.com/deck-posts?post=${encodeURIComponent(pid)}`;
          const locShare = `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(pid)}`;
          urls.push(`  <url><loc>${_seoXmlEsc(locPost)}</loc><lastmod>${dStr}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);
          urls.push(`  <url><loc>${_seoXmlEsc(locShare)}</loc><lastmod>${dStr}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);
        }
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
        _seoSitemapCache = { xml, exp: Date.now() + 10 * 60 * 1000 };
        return xml;
    });

    app.get('/api/sitemap-decks.xml', async (req, res) => {
      try {
        const now = Date.now();
        if (_seoSitemapCache.xml && now < _seoSitemapCache.exp) {
          res.set('Content-Type', 'application/xml; charset=utf-8');
          res.set('Cache-Control', 'public, max-age=600');
          return res.send(_seoSitemapCache.xml);
        }
        const xml = await _seoLoadSitemap();
        res.set('Content-Type', 'application/xml; charset=utf-8');
        res.set('Cache-Control', 'public, max-age=600');
        res.send(xml);
      } catch (e) {
        res.status(503).set('Cache-Control', 'no-store').set('Content-Type', 'text/plain; charset=utf-8').send('unavailable');
      }
    });

    app.get('/api/deck-share/:id', async (req, res) => {
      try {
        const pid = String((req.params && req.params.id) || '').slice(0, 80);
        const p = pid ? await _dprPosts.findOne({ _id: pid, status: 'published' }) : null;
        if (!p) return res.status(404).set('Content-Type', 'text/html; charset=utf-8').send('<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>找不到牌組 — 寶可夢集換式卡牌 台灣線上對戰模擬器</title></head><body><p>找不到這份公開牌組（可能已下架）。<a href="https://www.ptcg-tw-sim.com/deck-posts">返回牌組公布欄</a></p></body></html>');
        const entries = Array.isArray(p.entries) ? p.entries : [];
        const totalCards = entries.reduce((sum, e) => sum + (Number(e && e.count) || 0), 0);
        const topNames = entries.slice(0, 8).map(e => {
          const c = TPOOL.get(String(e.cardId));
          const nm = (e && e.name) || (c && c.name) || String(e.cardId || '');
          return `${nm}×${Number(e.count) || 1}`;
        }).join('、');
        const arch = p.archetype ? `【${p.archetype}】` : '';
        const title = `${p.deckName || '公開牌組'} ${arch} — 牌組卡表與實戰復盤｜PTCG 繁中線上對戰模擬器`.replace(/\s+/g, ' ');
        const descRaw = p.notes ? String(p.notes).replace(/\s+/g, ' ').trim().slice(0, 110) : `收錄 ${topNames} 等共 ${totalCards} 張卡牌。`;
        const desc = `${p.authorName || '玩家'} 分享的繁中標準賽制 60 張牌組配置：${descRaw} 可一鍵匯入模擬器進行免費線上對戰與起手測試。`;
        const coverImg = _seoCardImgUrl(p.coverCardId || (entries[0] && entries[0].cardId));
        const targetUrl = `https://www.ptcg-tw-sim.com/deck-posts?post=${encodeURIComponent(String(p._id))}`;
        const shareUrl = `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(String(p._id))}`;
        const jsonLd = JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'DiscussionForumPosting',
          headline: String(p.deckName || '公開牌組'),
          description: desc,
          image: coverImg,
          datePublished: new Date(Number(p.createdAt) || Date.now()).toISOString(),
          dateModified: new Date(Number(p.updatedAt || p.createdAt) || Date.now()).toISOString(),
          author: { '@type': 'Person', name: String(p.authorName || '玩家') },
          mainEntityOfPage: targetUrl,
        }).replace(/</g, '\\u003c');
        const listItems = entries.map(e => {
          const cid = String((e && e.cardId) || '').replace(/[^a-zA-Z0-9_-]/g, '');
          const c = TPOOL.get(cid);
          const nm = (e && e.name) || (c && c.name) || cid;
          const cnt = Number(e && e.count) || 1;
          return `<li><a href="https://www.ptcg-tw-sim.com/card/${_seoHtmlEsc(cid)}/">${_seoHtmlEsc(nm)} (#${_seoHtmlEsc(cid)})</a> × ${cnt}</li>`;
        }).join('\n        ');
        const html = `<!doctype html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${_seoHtmlEsc(title)}</title>
  <meta name="description" content="${_seoHtmlEsc(desc)}" />
  <link rel="canonical" href="${_seoHtmlEsc(targetUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="寶可夢集換式卡牌 台灣線上對戰模擬器" />
  <meta property="og:title" content="${_seoHtmlEsc(title)}" />
  <meta property="og:description" content="${_seoHtmlEsc(desc)}" />
  <meta property="og:url" content="${_seoHtmlEsc(shareUrl)}" />
  <meta property="og:image" content="${_seoHtmlEsc(coverImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${_seoHtmlEsc(title)}" />
  <meta name="twitter:description" content="${_seoHtmlEsc(desc)}" />
  <meta name="twitter:image" content="${_seoHtmlEsc(coverImg)}" />
  <script type="application/ld+json">${jsonLd}</script>
  <style>
    body { font-family: system-ui, -apple-system, "Noto Sans TC", sans-serif; background: #0d1117; color: #e6edf3; margin: 0; padding: 24px 16px; line-height: 1.6; }
    main { max-width: 760px; margin: 0 auto; background: #161b22; border: 1px solid #30363d; border-radius: 14px; padding: 22px; }
    h1 { font-size: 1.35rem; margin: 0 0 8px; color: #f0f6fc; }
    .meta { color: #8b949e; font-size: 0.9rem; margin-bottom: 14px; }
    .cta { display: inline-block; background: #238636; color: #fff; text-decoration: none; font-weight: 700; padding: 10px 18px; border-radius: 8px; margin: 10px 0 18px; }
    .note { white-space: pre-wrap; background: #0d1117; border: 1px solid #21262d; padding: 12px; border-radius: 8px; margin-bottom: 16px; }
    ul { columns: 2; padding-left: 20px; }
    li { margin-bottom: 4px; }
    a { color: #58a6ff; }
    @media (max-width: 600px) { ul { columns: 1; } }
  </style>
</head>
<body>
  <main>
    <h1>${_seoHtmlEsc(p.deckName || '公開牌組')} ${_seoHtmlEsc(arch)}</h1>
    <div class="meta">作者：${_seoHtmlEsc(p.authorName || '玩家')} ｜ 卡牌總數：${totalCards} 張 ｜ ❤️ ${Number(p.likeCount) || 0} ｜ ⬇ ${Number(p.downloadCount) || 0}</div>
    <a class="cta" href="${_seoHtmlEsc(targetUrl)}">▶ 在模擬器開啟互動卡表、實戰復盤與一鍵匯入</a>
    ${p.notes ? `<div class="note">${_seoHtmlEsc(String(p.notes))}</div>` : ''}
    <h2>完整 60 張牌組卡表（點擊可查看單卡效果與大圖）</h2>
    <ul>
        ${listItems}
    </ul>
    <p><a href="https://www.ptcg-tw-sim.com/deck-posts">← 返回牌組公布欄與熱門 Meta 排行</a> ｜ <a href="https://www.ptcg-tw-sim.com/">寶可夢 PTCG 繁中線上對戰模擬器首頁</a></p>
  </main>
</body>
</html>`;
        res.set('Content-Type', 'text/html; charset=utf-8');
        res.set('Cache-Control', 'public, max-age=300');
        res.send(html);
      } catch (e) {
        res.status(500).set('Content-Type', 'text/plain; charset=utf-8').send('unavailable');
      }
    });

    const _seoLoadMeta = _seoSingleFlight(async () => {
        const now = Date.now();
        if (typeof app.locals._buildCasualCleanFilter !== 'function' || typeof app.locals._archetypeEnrichMatchRecords !== 'function') throw new Error('統計尚未就緒');
        const _metaCleanFilter = app.locals._buildCasualCleanFilter({ excludeAI: true, archNoShow: true, winnerOnly: true });
        const [postAgg, recentMatches] = await Promise.all([
          _dprPosts.aggregate([
            { $match: { status: 'published', archetype: { $exists: true, $nin: ['', '其他 / 未分類', null] } } },
            { $group: {
              _id: '$archetype',
              postCount: { $sum: 1 },
              topCutCount: { $sum: { $cond: [{ $eq: ['$tournament.placementLabel', '冠軍'] }, 1, 0] } },
              likes: { $sum: { $ifNull: ['$likeCount', 0] } },
              downloads: { $sum: { $ifNull: ['$downloadCount', 0] } },
              sampleCardId: { $first: '$coverCardId' },
            } },
            { $sort: { postCount: -1, topCutCount: -1, downloads: -1, likes: -1 } },
            { $limit: 16 },
          ]).toArray(),
          db.collection('matchRecords').find(
            _metaCleanFilter,
            { projection: { winner: 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1, endedAt: 1 } }
          ).sort({ endedAt: -1 }).limit(500).toArray(),
        ]);
        if (recentMatches.length) await app.locals._archetypeEnrichMatchRecords(recentMatches);
        const statsMap = new Map();
        const ensure = name => {
          const k = String(name || '').trim();
          if (!k || k === '其他 / 未分類' || k === '未分類') return null;
          let r = statsMap.get(k);
          if (!r) {
            r = { archetype: k, postCount: 0, likes: 0, downloads: 0, topCutCount: 0, winCount: 0, lossCount: 0, matchCount: 0, coverCardId: '' };
            statsMap.set(k, r);
          }
          return r;
        };
        for (const g of postAgg) {
          const r = ensure(g._id);
          if (!r) continue;
          r.postCount = Number(g.postCount) || 0;
          r.topCutCount = Number(g.topCutCount) || 0;
          r.likes = Number(g.likes) || 0;
          r.downloads = Number(g.downloads) || 0;
          if (g.sampleCardId) r.coverCardId = String(g.sampleCardId);
        }
        for (const mr of recentMatches) {
          if (!mr || (mr.winner !== 0 && mr.winner !== 1)) continue;
          const seats = [mr.p1, mr.p2];
          for (let i = 0; i < 2; i++) {
            const r = ensure(seats[i] && seats[i].archetype);
            if (!r) continue;
            r.matchCount++;
            if (mr.winner === i) r.winCount++;
            else r.lossCount++;
          }
        }
        const items = [...statsMap.values()]
          .filter(r => r.postCount > 0 || r.topCutCount > 0 || r.matchCount >= 3)
          .map(r => {
            const dec = r.winCount + r.lossCount;
            return {
              archetype: r.archetype,
              postCount: r.postCount,
              topCuts: r.topCutCount,
              topCutCount: r.topCutCount,
              games: dec,
              wins: r.winCount,
              losses: r.lossCount,
              matchCount: dec,
              winRate: dec >= 5 ? +(r.winCount / dec).toFixed(4) : null,
              score: r.postCount * 3 + r.topCutCount * 8 + Math.min(dec, 60) + Math.floor(r.downloads / 3),
            };
          })
          .sort((a, b) => b.score - a.score || b.postCount - a.postCount)
          .slice(0, 12);
        const payload = { metaApi: 1, updatedAt: now, items };
        _seoMetaCache = { data: payload, exp: Date.now() + 30 * 60 * 1000 };
        return payload;
    });

    app.get('/api/meta-stats', async (req, res) => {
      try {
        const now = Date.now();
        if (_seoMetaCache.data && now < _seoMetaCache.exp) {
          res.set('Cache-Control', 'public, max-age=1800');
          return res.json(_seoMetaCache.data);
        }
        const payload = await _seoLoadMeta();
        res.set('Cache-Control', 'public, max-age=1800');
        res.json(payload);
      } catch (e) {
        res.status(503).set('Cache-Control', 'no-store').json({ error: 'unavailable' });
      }
    });
    // <<< v178-seo-meta-and-sitemaps
    // >>> v185-casual-automatch
    // ⭐⭐ server v1.85（2026-11-15 站長需求）：休閒線上對戰「⚡ 自動配對」。
    //   站長裁定：①只做標準賽（牌組必須通過與錦標賽報名同一支 tournDeckIssue 的檢查）②配對成功要雙方按「接受」
    //   ③開出來的房間開放觀戰 ④盡量避免連續配到同一個對手，但真的沒有別人時還是要配；封鎖名單裡的人不配對 ⑤限定登入玩家。
    //   設計（站長最在意「不可加重伺服器負擔造成玩家 lag」）：
    //   ・佇列只放在記憶體（pm2 單一 fork 行程）；查詢狀態完全不讀資料庫。只有「加入配對」讀一次好友表（封鎖名單，走 a/b＋status 索引）。
    //     pm2 重啟 ⇒ 佇列清空，玩家下一次查詢拿到 idle，前端顯示「配對已中斷，請重新開始」。
    //   ・伺服器**不建房間**：配對成功、雙方接受後指定先排隊的人當房主，房主用既有的建房流程開房、回報房號，
    //     客人下一次查詢拿到房號，用既有的加入流程進房 ⇒ 房間格式、觀戰、聊天、斷線處理全部沿用，沒有第二份規則。
    //   ・各階段都有逾時：沒在查詢的人 15 秒後移出佇列；接受 15 秒；房主建房 25 秒；任何一段失敗，沒做錯的那一方自動回到佇列（保留原本的排隊順序）。
    //   ・回應帶哨兵 casualMatchApi: 1（前端用它分辨「伺服器還沒更新」）。
    const CM_POLL_STALE_MS = 75000;      // 超過這麼久沒查詢 ⇒ 視為離開（審查 P2-3：背景分頁／手機切走時計時器會被節流，15 秒太短；配到之後仍有接受時限把關）
    const CM_ACCEPT_MS = 15000;          // 「找到對手」接受時限
    const CM_CREATE_MS = 25000;          // 房主建房並回報房號的時限
    const CM_DONE_KEEP_MS = 60000;       // 配對完成後保留多久（讓客人拿到房號）
    const CM_REPEAT_WAIT_MS = 15000;     // 只剩上一場的對手時，雙方都等滿這麼久才配
    const CM_LAST_OPP_KEEP_MS = 30 * 60 * 1000;   // 「上一場的對手」記多久
    const CM_QUEUE_MAX = 500;            // 佇列上限（防濫用；正常不會碰到）
    const CM_ROOM_RE = /^[A-Z0-9]{4,8}$/;
    const _cmQueue = new Map();          // uid -> { uid, email, nick, joinedAt, lastSeen, blocked: Set<email> }
    const _cmMatches = new Map();        // matchId -> { id, a, b, hostUid, phase, createdAt, deadline, acc: {uid: true|false}, roomCode, doneAt }
    const _cmByUid = new Map();          // uid -> matchId（進行中的配對）
    const _cmNotice = new Map();         // uid -> { msg, at }（回到佇列的原因，查一次就清）
    const _cmLastOpp = new Map();        // email -> { opp: email, at }
    let _cmSeq = 0;
    let _cmPairDirty = false, _cmPairAt = 0;   // 審查 P3-1：佇列有變動才配對；只剩時間觸發（上一場對手等滿 15 秒）的情形最多每秒一次
    const _cmLeaveEpoch = new Map();   // uid -> 次數（審查 P3-4：join 在等封鎖名單時送了 leave ⇒ 這次 join 作廢）
    function _cmNick(s) { const t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 24); return t || '玩家'; }
    function _cmIsBlocked(x, y) { return !!((x.blocked && x.blocked.has(y.email)) || (y.blocked && y.blocked.has(x.email))); }
    function _cmIsRepeat(x, y, now) {
      const lx = _cmLastOpp.get(x.email), ly = _cmLastOpp.get(y.email);
      return !!((lx && lx.opp === y.email && now - lx.at < CM_LAST_OPP_KEEP_MS) || (ly && ly.opp === x.email && now - ly.at < CM_LAST_OPP_KEEP_MS));
    }
    /** 某人回到佇列（保留原本的 joinedAt ＝ 排隊順序不變），附上原因給他下一次查詢看。 */
    function _cmRequeue(entry, msg, now) {
      _cmByUid.delete(entry.uid);
      if (!_cmQueue.has(entry.uid)) _cmQueue.set(entry.uid, { ...entry, lastSeen: now });
      _cmPairDirty = true;
      if (msg) _cmNotice.set(entry.uid, { msg, at: now });
    }
    function _cmDropUser(uid, msg, now) {
      _cmByUid.delete(uid);
      _cmQueue.delete(uid);
      if (msg) _cmNotice.set(uid, { msg, at: now });
    }
    /** 清掉逾時的人與配對；冪等，每次端點呼叫都先跑一次（佇列很小，純記憶體）。 */
    function _cmSweep(now) {
      for (const [mid, m] of _cmMatches) {
        if (m.phase === 'accept' && now > m.deadline) {
          // 接受逾時：有按接受的回佇列，沒按的移出
          for (const p of [m.a, m.b]) {
            if (m.acc[p.uid] === true) _cmRequeue(p, '對手沒有接受，繼續為你配對', now);
            else _cmDropUser(p.uid, '沒有在時限內接受，已退出配對', now);
          }
          m.phase = 'cancelled'; m.doneAt = now;
        } else if (m.phase === 'create' && now > m.deadline) {
          // 房主沒在時限內開好房：客人回佇列、房主移出
          const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;
          _cmRequeue(guest, '對手開房失敗，繼續為你配對', now);
          _cmDropUser(host.uid, '開房逾時，已退出配對', now);
          m.phase = 'cancelled'; m.doneAt = now;
        }
        if ((m.phase === 'done' || m.phase === 'cancelled') && now - (m.doneAt || now) > CM_DONE_KEEP_MS) {
          _cmMatches.delete(mid);
          for (const p of [m.a, m.b]) if (_cmByUid.get(p.uid) === mid) _cmByUid.delete(p.uid);
        }
      }
      for (const [uid, e] of _cmQueue) {
        if (_cmByUid.has(uid)) continue;   // 配對中的人由配對的逾時處理
        if (now - e.lastSeen > CM_POLL_STALE_MS) _cmQueue.delete(uid);
      }
      for (const [k, v] of _cmNotice) if (now - v.at > CM_DONE_KEEP_MS) _cmNotice.delete(k);
      if (_cmLastOpp.size > 5000) for (const [k, v] of _cmLastOpp) if (now - v.at > CM_LAST_OPP_KEEP_MS) _cmLastOpp.delete(k);
    }
    /** 先到先配：依排隊順序，每個人找第一個可以配的；上一場的對手只在雙方都等滿 CM_REPEAT_WAIT_MS 且沒有別人時才配。 */
    function _cmTryPair(now, force) {
      if (!force && !_cmPairDirty && now - _cmPairAt < 1000) return;
      _cmPairDirty = false; _cmPairAt = now;
      const waiting = [..._cmQueue.values()].filter((e) => !_cmByUid.has(e.uid)).sort((x, y) => x.joinedAt - y.joinedAt);
      const used = new Set();
      for (let i = 0; i < waiting.length; i++) {
        const x = waiting[i];
        if (used.has(x.uid)) continue;
        let pick = null, repeat = null;
        for (let j = i + 1; j < waiting.length; j++) {
          const y = waiting[j];
          if (used.has(y.uid) || y.email === x.email || _cmIsBlocked(x, y)) continue;
          if (_cmIsRepeat(x, y, now)) { if (!repeat) repeat = y; continue; }
          pick = y; break;
        }
        if (!pick && repeat && now - x.joinedAt >= CM_REPEAT_WAIT_MS && now - repeat.joinedAt >= CM_REPEAT_WAIT_MS) pick = repeat;
        if (!pick) continue;
        used.add(x.uid); used.add(pick.uid);
        const id = 'cm' + now.toString(36) + (++_cmSeq).toString(36);
        const m = { id, a: { ...x }, b: { ...pick }, hostUid: x.uid, phase: 'accept', createdAt: now, deadline: now + CM_ACCEPT_MS, acc: {}, roomCode: null, doneAt: 0 };
        _cmMatches.set(id, m);
        _cmByUid.set(x.uid, id); _cmByUid.set(pick.uid, id);
      }
    }
    /** 給某個人看的狀態（唯一的對外形狀；不含任何 email／uid）。 */
    function _cmView(uid, now) {
      const base = { casualMatchApi: 1, waitingCount: [..._cmQueue.keys()].filter((u) => !_cmByUid.has(u)).length };
      const n = _cmNotice.get(uid);
      const notice = n ? n.msg : null;
      if (n) _cmNotice.delete(uid);
      const mid = _cmByUid.get(uid);
      const m = mid ? _cmMatches.get(mid) : null;
      if (m && m.phase !== 'cancelled') {
        const me = m.a.uid === uid ? m.a : m.b, opp = me === m.a ? m.b : m.a;
        const isHost = m.hostUid === uid;
        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, opponentNick: opp.nick, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };
        if (m.phase === 'create') return { ...base, state: isHost ? 'host' : 'wait-host', matchId: m.id, opponentNick: opp.nick, msLeft: Math.max(0, m.deadline - now), notice };
        if (m.phase === 'done') return { ...base, state: isHost ? 'hosting' : 'join', matchId: m.id, opponentNick: opp.nick, roomCode: m.roomCode, notice };
      }
      if (_cmQueue.has(uid)) { const e = _cmQueue.get(uid); return { ...base, state: 'searching', waitedMs: now - e.joinedAt, notice }; }
      return { ...base, state: 'idle', notice };
    }
    /** 登入閘：一律要求 Firebase ID token 驗過且有 email（匿名在 tournIdentity 就回 403）。 */
    async function _cmAuth(req, res) {
      let id = null;
      try { id = await tournIdentity(req); } catch (e) { id = null; }
      if (!id || id.error || !id.verified || !id.email) {
        res.status((id && id.code === 403) ? 403 : 401).json({ casualMatchApi: 1, error: '自動配對限定登入的玩家使用', code: 'casual-match-auth' });
        return null;
      }
      return { uid: String(id.uid), email: String(id.email).trim().toLowerCase() };
    }
    async function _cmLoadBlocked(email) {
      const out = new Set();
      try {
        const docs = await db.collection(FR_COLL).find({ $or: [{ a: email, status: 'blocked' }, { b: email, status: 'blocked' }] }, { projection: { a: 1, b: 1 } }).limit(500).toArray();
        for (const d of docs) out.add(d.a === email ? d.b : d.a);
      } catch (e) { /* 讀不到封鎖名單 ⇒ 不擋配對（封鎖本來就是 best-effort 的社交功能） */ }
      return out;
    }
    app.post('/api/casual-match/join', async (req, res) => {
      try {
        const me = await _cmAuth(req, res); if (!me) return;
        const now = Date.now();
        _cmSweep(now);
        const body = req.body || {};
        const entries = Array.isArray(body.deckEntries) ? body.deckEntries : null;
        const total = entries ? entries.reduce((s, e) => s + (Number(e && e.count) || 0), 0) : 0;
        if (!entries || total !== 60) return res.status(400).json({ casualMatchApi: 1, error: '牌組必須剛好 60 張', code: 'casual-match-deck' });
        let issue = null;
        try { issue = tournDeckIssue(entries, body.deckName); } catch (e) { return res.status(503).json({ casualMatchApi: 1, error: '伺服器卡表尚未就緒，請稍後再試', code: 'casual-match-not-ready' }); }
        if (issue) return res.status(400).json({ casualMatchApi: 1, error: '自動配對只開放標準賽牌組。' + issue, code: 'casual-match-deck' });
        {
          // 已經在配對流程中（等接受／等開房）⇒ 冪等回目前狀態；上一場已完成或取消的紀錄 ⇒ 清掉後重新排隊
          const _mid = _cmByUid.get(me.uid), _m = _mid ? _cmMatches.get(_mid) : null;
          if (_m && (_m.phase === 'accept' || _m.phase === 'create')) return res.json(_cmView(me.uid, now));
          _cmByUid.delete(me.uid);
        }
        // ⭐v1.92 一般與積分賽自動配對互斥（積分賽佇列在後面的 v191 區塊宣告；處理請求時早已初始化）
        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });
        const cur = _cmQueue.get(me.uid);
        if (!cur && _cmQueue.size >= CM_QUEUE_MAX) return res.status(503).json({ casualMatchApi: 1, error: '目前配對的人太多，請稍後再試', code: 'casual-match-full' });
        const _ep = _cmLeaveEpoch.get(me.uid) || 0;
        const blocked = await _cmLoadBlocked(me.email);
        if ((_cmLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_cmView(me.uid, now));   // 等封鎖名單時已經取消 ⇒ 不放回佇列
        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）
        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });
        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur ? cur.joinedAt : now, lastSeen: now, blocked });
        _cmPairDirty = true;
        _cmTryPair(now, true);
        res.json(_cmView(me.uid, now));
      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }
    });
    app.post('/api/casual-match/poll', async (req, res) => {
      try {
        const me = await _cmAuth(req, res); if (!me) return;
        const now = Date.now();
        const e = _cmQueue.get(me.uid);
        if (e) e.lastSeen = now;
        _cmSweep(now);
        _cmTryPair(now);
        res.json(_cmView(me.uid, now));
      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }
    });
    app.post('/api/casual-match/accept', async (req, res) => {
      try {
        const me = await _cmAuth(req, res); if (!me) return;
        const now = Date.now();
        _cmSweep(now);
        const body = req.body || {};
        const m = _cmMatches.get(String(body.matchId || ''));
        if (!m || _cmByUid.get(me.uid) !== m.id || m.phase !== 'accept') return res.json(_cmView(me.uid, now));
        const e = _cmQueue.get(me.uid); if (e) e.lastSeen = now;
        if (body.accept === true) {
          m.acc[me.uid] = true;
          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + CM_CREATE_MS; }
        } else {
          // 拒絕：自己退出配對；對手回佇列
          const opp = m.a.uid === me.uid ? m.b : m.a;
          m.phase = 'cancelled'; m.doneAt = now;
          _cmDropUser(me.uid, null, now);
          _cmRequeue(opp, '對手沒有接受，繼續為你配對', now);
        }
        _cmTryPair(now);
        res.json(_cmView(me.uid, now));
      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }
    });
    app.post('/api/casual-match/room', async (req, res) => {
      try {
        const me = await _cmAuth(req, res); if (!me) return;
        const now = Date.now();
        _cmSweep(now);
        const body = req.body || {};
        const code = String(body.roomCode || '').toUpperCase();
        const m = _cmMatches.get(String(body.matchId || ''));
        if (!m || m.hostUid !== me.uid || m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });
        if (!CM_ROOM_RE.test(code)) return res.status(400).json({ casualMatchApi: 1, error: '房號格式不正確', code: 'casual-match-room' });
        // 審查 P3-2：確認這間房真的是房主自己剛開的（座位 0 是他的 email、還在等待中），不能拿別人的房號（例如別人的私密房）來配。
        //   只讀一份小投影；每場配對只有這一次。⚠ 座位的 uid 是各瀏覽器的匿名身分，不能拿 Firebase uid 比 ⇒ 比 email（建房時寫入）。
        let _room = null;
        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }
        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? String(_room.seats[0].email || '').trim().toLowerCase() : '';
        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) return res.status(409).json({ ..._cmView(me.uid, now), error: '找不到你剛建立的房間', code: 'casual-match-room-check' });
        if (m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間的這段時間配對逾時／被取消
        m.roomCode = code; m.phase = 'done'; m.doneAt = now;
        _cmQueue.delete(m.a.uid); _cmQueue.delete(m.b.uid);
        _cmLastOpp.set(m.a.email, { opp: m.b.email, at: now });
        _cmLastOpp.set(m.b.email, { opp: m.a.email, at: now });
        res.json(_cmView(me.uid, now));
      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }
    });
    app.post('/api/casual-match/leave', async (req, res) => {
      try {
        const me = await _cmAuth(req, res); if (!me) return;
        const now = Date.now();
        _cmSweep(now);
        _cmLeaveEpoch.set(me.uid, (_cmLeaveEpoch.get(me.uid) || 0) + 1);
        if (_cmLeaveEpoch.size > 5000) _cmLeaveEpoch.clear();
        const mid = _cmByUid.get(me.uid);
        const m = mid ? _cmMatches.get(mid) : null;
        if (m && (m.phase === 'accept' || m.phase === 'create')) {
          const opp = m.a.uid === me.uid ? m.b : m.a;
          m.phase = 'cancelled'; m.doneAt = now;
          _cmRequeue(opp, '對手取消了配對，繼續為你配對', now);
        }
        _cmDropUser(me.uid, null, now);
        res.json(_cmView(me.uid, now));
      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }
    });
    // <<< v185-casual-automatch

    // >>> v187-player-profile
    // ══ server v1.87（v6.653）玩家個人名片與官方卡牌圓圈頭像 ════════════════════════
    //   ・collection：playerProfiles（_id＝正規化 email）
    //   ・唯一不可逆公開識別碼：profileKey（_profHash20 20 碼 hex，ESM host 零相依）→ 所有公開 API 一律零 email
    //   ・選卡範圍：TPOOL 全部開放（寶可夢／訓練家／能量皆可），僅存 { cardId, x, y, zoom }
    //   ・代表榮譽：後端只從 tournamentArchives 推導（網站賽 冠軍/亞軍/4強/8強 + 社群賽冠軍），最多掛 10 筆
    //   ・未報名時的錦標賽聊天室暱稱：透過 pre-TAIL middleware 在管理員/本場已報名之外套用個人檔案暱稱
    //     （完全不改動 TAIL 區塊，TOURN_TAIL_SHA256 逐位元維持原值）
    const PROF_COLL = 'playerProfiles';
    const PROF_NICK_MAX = 16;
    const PROF_BIO_MAX = 100;
    const PROF_MAX_HONORS = 10;
    const PROF_CARD_HW = 1212 / 868;
    const PROF_TTL_MS = 60 * 1000;
    const PROF_AUTH_TTL_MS = 10 * 60 * 1000;
    const PROF_FRAME_CATALOG = [
      // 榮耀殿堂 (5)
      { id: 'admin_gold', name: '👑 聖金冠翼' },
      { id: 'champion_master', name: '🏆 大師桂冠' },
      { id: 'sponsor_diamond', name: '💎 太晶星鑽' },
      { id: 'premier_trophy', name: '🏅 紅白冠軍球' },
      { id: 'rainbow_rare', name: '🌈 虹彩超稀有' },
      // 屬性王牌 (5)
      { id: 'flame_flare', name: '🔥 熾焰龍翼' },
      { id: 'emerald_leaf', name: '🌿 奇異藤花' },
      { id: 'aqua_wave', name: '🌊 蒼海湧浪' },
      { id: 'psychic_nebula', name: '🔮 超能星環' },
      { id: 'shadow_phantom', name: '👻 幽影鬼火' },
      // 萌耳精靈 (5)
      { id: 'cyber_neon', name: '⚡ 電氣萌耳' },
      { id: 'eevee_fluff', name: '🦊 絨耳褐尾' },
      { id: 'fairy_ribbon', name: '🎀 仙子緞帶' },
      { id: 'gengar_grin', name: '😈 暗紫鬼耳' },
      { id: 'snorlax_cozy', name: '💤 慵懶藍耳' },
      // 經典珍藏 (5)
      { id: 'dragon_crest', name: '🐉 古龍金鱗' },
      { id: 'frost_glacier', name: '❄️ 冰晶雪冠' },
      { id: 'steel_gear', name: '⚙️ 鋼鐵齒輪' },
      { id: 'sakura_spring', name: '🌸 緋櫻吹雪' },
      { id: 'moon_eclipse', name: '🌗 日月雙曜' },
    ];
    const PROF_VALID_FRAMES = new Set(PROF_FRAME_CATALOG.map((f) => f.id));
    const _profSummaryCache = new Map(); // email -> { at, data }
    const _profSummaryInFlight = new Map();
    const _profGoogleCache = new Map();  // uid -> { at, googleVerified }
    const _profRateMap = new Map();      // key -> ts
    const _profChatRate = new Map();     // fallback chat rate limiter
    const PROF_WIN_INDEX = { profileVerifiedWinner: 1 };
    const PROF_WIN_INDEX_RETRY_MS = 10 * 1000;
    const PROF_WIN_QUERY_MAX_MS = 3000;
    let _profWinIndexStatus = null;
    let _profWinIndexCheck = null;
    let _profWinIndexCreation = null;

    try {
      db.collection(PROF_COLL).createIndex({ profileKey: 1 }, { unique: true, sparse: true }).catch(() => {});
      db.collection(PROF_COLL).createIndex({ uid: 1 }).catch(() => {});
      db.collection(PROF_COLL).createIndex({ nickLower: 1 }).catch(() => {});
      db.collection('tournamentArchives').createIndex({ 'players.email': 1 }, { sparse: true }).catch(() => {});
      db.collection('tournamentArchives').createIndex({ 'players.name': 1 }, { sparse: true }).catch(() => {});
      db.collection('tournamentEvents').createIndex({ proposerName: 1 }, { sparse: true }).catch(() => {});
    } catch (_e) { /* db 尚未就緒時略過 */ }
    _profEnsureWinIndex();

    function _profEnsureWinIndex() {
      if (_profWinIndexCreation) return;
      try {
        _profWinIndexCreation = db.collection('matchRecords').createIndex(PROF_WIN_INDEX, { sparse: true })
          .catch(() => {}).finally(() => { _profWinIndexCreation = null; });
      } catch (_e) { /* 索引狀態檢查會再試 */ }
    }

    async function _profWinIndexReady() {
      const now = Date.now();
      const status = _profWinIndexStatus;
      if (status && now - status.at < (status.ok ? PROF_TTL_MS : PROF_WIN_INDEX_RETRY_MS)) return status.ok;
      if (_profWinIndexCheck) return _profWinIndexCheck;
      if (_profWinIndexCreation) return false;
      const pending = (async () => {
        let ok = false;
        try {
          const indexes = await db.collection('matchRecords').indexes({ maxTimeMS: PROF_WIN_QUERY_MAX_MS });
          const matching = indexes.filter(({ key }) => key?.profileVerifiedWinner === 1 && Object.keys(key).length === 1);
          ok = matching.some(({ hidden, buildUUID }) => !hidden && !buildUUID);
          if (matching.length === 0) _profEnsureWinIndex();
        } catch (e) {
          if (e?.code === 26) _profEnsureWinIndex(); // 集合尚未建立
        }
        _profWinIndexStatus = { ok, at: Date.now() };
        return ok;
      })();
      _profWinIndexCheck = pending;
      try { return await pending; }
      finally { _profWinIndexCheck = null; }
    }

    function _profClampFrame(raw) {
      if (typeof raw !== 'string') return null;
      const id = raw.trim();
      return PROF_VALID_FRAMES.has(id) ? id : null;
    }

    function _profHash20(str) {
      let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x7fffffff, h3 = 0x9e3779b9;
      for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
        h2 ^= (c * 31 + i) & 0xffff; h2 = Math.imul(h2, 0x01000193) >>> 0;
        h3 ^= (c * 131 + i * 7) & 0xffff; h3 = Math.imul(h3, 0x85ebca6b) >>> 0;
      }
      return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') + h3.toString(16).padStart(8, '0')).slice(0, 20);
    }
    function _profKeyForEmail(email) {
      const em = _frNormEmail(email);
      if (!em) return '';
      return _profHash20('ptcg_prof_key:' + em);
    }
    function _profCleanText(raw, maxLen) {
      if (typeof raw !== 'string') return '';
      return Array.from(raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, maxLen).join('');
    }
    function _profCleanBio(raw) {
      if (typeof raw !== 'string') return '';
      // 保留最多兩個換行，濾除控制字元與過多空白
      const norm = raw.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim();
      return Array.from(norm).slice(0, PROF_BIO_MAX).join('');
    }
    function _profClampCrop(raw) {
      if (!raw || typeof raw !== 'object') return null;
      const cid = String(raw.cardId || '').trim();
      if (!cid) return null;
      const zRaw = Number(raw.zoom);
      const zoom = Math.round(Math.min(3.5, Math.max(1, Number.isFinite(zRaw) ? zRaw : 1.4)) * 1000) / 1000;
      const minX = 0.5 / zoom;
      const maxX = 1 - minX;
      const minY = 0.5 / (zoom * PROF_CARD_HW);
      const maxY = 1 - minY;
      const xRaw = Number(raw.x);
      const yRaw = Number(raw.y);
      const x = Math.round(Math.min(maxX, Math.max(minX, Number.isFinite(xRaw) ? xRaw : 0.5)) * 10000) / 10000;
      const y = Math.round(Math.min(maxY, Math.max(minY, Number.isFinite(yRaw) ? yRaw : 0.34)) * 10000) / 10000;
      return { cardId: cid, x, y, zoom };
    }
    async function _profVerifyAuth(req, { required = false } = {}) {
      const h = (req.headers && (req.headers.authorization || req.headers.Authorization)) || '';
      const m = /^Bearer\s+(.+)$/.exec(h);
      if (!m) return required ? { error: '請先登入帳號', code: 401 } : null;
      if (TADMIN && TADMIN.apps && TADMIN.apps.length) {
        try {
          const dec = await TADMIN.auth().verifyIdToken(m[1]);
          if (dec.firebase && dec.firebase.sign_in_provider === 'anonymous') {
            return required ? { error: '匿名帳號尚未建立完整登入資料，請先登入或綁定帳號', code: 403 } : null;
          }
          const email = _frNormEmail(dec.email || '');
          if (!email) return required ? { error: '此帳號沒有可用的 email', code: 403 } : null;
          const fb = dec.firebase || {};
          const hasGoogle = fb.sign_in_provider === 'google.com' || !!(fb.identities && fb.identities['google.com']);
          if (dec.uid) {
            _profGoogleCache.set(dec.uid, { at: Date.now(), googleVerified: !!hasGoogle });
            if (_profGoogleCache.size > 2000) _profGoogleCache.clear();
          }
          return {
            uid: dec.uid,
            email,
            name: String(dec.name || '').trim().slice(0, PROF_NICK_MAX),
            googleVerified: !!hasGoogle,
            verified: true,
          };
        } catch (_e) {
          return required ? { error: '登入憑證無效或過期，請重新登入', code: 401 } : null;
        }
      }
      // 測試環境或無 TADMIN 時交由 tournIdentity 檢查（但禁止非驗證 token 改寫正式檔案）
      if (!required) return null;
      return { error: '登入驗證服務未就緒', code: 503 };
    }
    async function _profIsGoogleVerified(uid, storedFlag) {
      if (storedFlag === true) return true;
      if (!uid || !(TADMIN && TADMIN.apps && TADMIN.apps.length)) return !!storedFlag;
      const c = _profGoogleCache.get(uid);
      if (c && (Date.now() - c.at) < PROF_AUTH_TTL_MS) return c.googleVerified;
      try {
        const u = await TADMIN.auth().getUser(uid);
        const gv = !!(u && Array.isArray(u.providerData) && u.providerData.some((p) => p && p.providerId === 'google.com'));
        _profGoogleCache.set(uid, { at: Date.now(), googleVerified: gv });
        if (_profGoogleCache.size > 2000) _profGoogleCache.clear();
        return gv;
      } catch (_e) {
        return !!storedFlag;
      }
    }
    async function _profLoadSummary(email, forceRefresh = false) {
      const em = _frNormEmail(email);
      if (!em) return { champOfficial: 0, champCommunity: 0, casualOnlineWins: 0, tournamentWins: 0, totalWins: 0, honors: [], lastDisplayName: '', lastUid: '' };
      const cached = _profSummaryCache.get(em);
      if (!forceRefresh && cached && (Date.now() - cached.at) < PROF_TTL_MS) return cached.data;
      const inflight = _profSummaryInFlight.get(em);
      if (inflight) return inflight;
      const pending = _profReadSummary(em);
      _profSummaryInFlight.set(em, pending);
      try {
        const data = await pending;
        if (!data.winIndexUnavailable) {
          if (_profSummaryCache.size >= 1500) _profSummaryCache.delete(_profSummaryCache.keys().next().value);
          _profSummaryCache.set(em, { at: Date.now(), data });
        }
        return data;
      } finally {
        _profSummaryInFlight.delete(em);
      }
    }
    async function _profReadCasualWins(em) {
      if (!(await _profWinIndexReady())) return null;
      const ready = _profWinIndexStatus;
      if (!ready?.ok) return null;
      try {
        return await db.collection('matchRecords').countDocuments({
          profileVerifiedWinner: em, mode: 'online', vsAI: { $ne: true }, roomCode: /\S/,
          $or: [{ winReason: { $not: /無回應/ } }, { finalTurn: { $gte: 2 } }],
        }, { hint: PROF_WIN_INDEX, maxTimeMS: PROF_WIN_QUERY_MAX_MS });
      } catch (e) {
        // 索引可能在就緒檢查後才被移除，這時維持名片可用並等候索引重建。
        if (e?.code !== 2 || !/hint provided does not correspond to an existing index/i.test(e.message || '')) throw e;
        if (_profWinIndexStatus === ready) {
          _profWinIndexStatus = { ok: false, at: Date.now() };
          _profEnsureWinIndex();
        }
        return null;
      }
    }

    async function _profReadSummary(em) {
      const archColl = db.collection('tournamentArchives');
      const [archives, countedWins] = await Promise.all([
        archColl.find(
          { 'players.email': { $in: [em] } },
          { projection: { eventId: 1, eventName: 1, finishedAt: 1, startedAt: 1, createdAt: 1, communityEvent: 1, championUid: 1, players: 1, matches: 1 } }
        ).toArray(),
        _profReadCasualWins(em),
      ]);
      const casualOnlineWins = countedWins ?? 0;
      const cutFn = (app.locals && typeof app.locals._detectCutPlacements === 'function')
        ? app.locals._detectCutPlacements
        : (() => ({ finals: new Set(), top4: new Set(), top8: new Set() }));
      let champOfficial = 0, champCommunity = 0, tournamentWins = 0, lastDisplayName = '', lastUid = '', lastFin = -1;
      const honors = [];
      for (const a of archives) {
        const isComm = !!a.communityEvent;
        const fin = a.finishedAt || 0;
        const evDate = a.startedAt || a.createdAt || fin || 0;
        const emailByUid = new Map();
        const myArchUids = new Set();
        for (const p of (a.players || [])) {
          if (p && p.uid && p.email) emailByUid.set(p.uid, _frNormEmail(p.email));
        }
        const champEmail = a.championUid ? emailByUid.get(a.championUid) : null;
        const cut = !isComm ? cutFn(a.matches || []) : { finals: new Set(), top4: new Set(), top8: new Set() };
        for (const p of (a.players || [])) {
          if (!p || _frNormEmail(p.email) !== em) continue;
          if (p.uid) myArchUids.add(String(p.uid));
          if (fin >= lastFin) {
            lastFin = fin;
            if (p.name) lastDisplayName = String(p.name);
            if (p.uid) lastUid = String(p.uid);
          }
          const isChamp = champEmail === em;
          let placementLabel = '';
          if (isChamp) {
            placementLabel = '冠軍';
            if (isComm) champCommunity++; else champOfficial++;
          } else if (!isComm) {
            if (cut.finals && cut.finals.has(p.uid)) placementLabel = '亞軍';
            else if (cut.top4 && cut.top4.has(p.uid)) placementLabel = '4強';
            else if (cut.top8 && cut.top8.has(p.uid)) placementLabel = '8強';
          }
          if (placementLabel && a.eventId) {
            honors.push({
              eventId: String(a.eventId),
              eventName: String(a.eventName || '錦標賽').slice(0, 48),
              date: evDate,
              kind: isComm ? 'comm' : 'site',
              placementLabel,
            });
          }
        }
        for (const m of (a.matches || [])) {
          if (!m || m.bye || m.noShow || m.doubleNoShow || !m.winnerUid) continue;
          if (myArchUids.has(String(m.winnerUid))) tournamentWins++;
        }
      }
      const totalWins = casualOnlineWins + tournamentWins;
      honors.sort((x, y) => (y.date || 0) - (x.date || 0));
      return { champOfficial, champCommunity, casualOnlineWins, tournamentWins, totalWins, honors, lastDisplayName, lastUid,
        winIndexUnavailable: countedWins === null };
    }
    async function _profEmailByUid(uid) {
      const u = String(uid || '').trim();
      if (!u) return { email: null, fallbackNick: '' };
      const prof = await db.collection(PROF_COLL).findOne({ uid: u }, { projection: { _id: 1, nick: 1 } });
      if (prof && prof._id) return { email: _frNormEmail(prof._id), fallbackNick: prof.nick || '' };
      const reg = await db.collection(FR_REG_COLL).find({ uid: u, email: { $ne: null } }, { projection: { email: 1, name: 1 } }).sort({ registeredAt: -1 }).limit(1).toArray();
      if (reg && reg[0] && reg[0].email) return { email: _frNormEmail(reg[0].email), fallbackNick: reg[0].name || '' };
      const idn = await db.collection(FR_ID_COLL).findOne({ $or: [{ uid: u }, { 'uids.uid': u }] }, { projection: { _id: 1 } });
      if (idn && idn._id) return { email: _frNormEmail(idn._id), fallbackNick: '' };
      return { email: null, fallbackNick: '' };
    }
    async function _profResolveTarget(spec, viewerEmail) {
      if (!spec || typeof spec !== 'object') return { email: null, fallbackNick: '', uid: '' };
      const s = spec;
      // ① profileKey 直接對應（零 email）
      if (s.profileKey) {
        const doc = await db.collection(PROF_COLL).findOne({ profileKey: String(s.profileKey).trim() }, { projection: { _id: 1, nick: 1, uid: 1 } });
        if (doc && doc._id) return { email: _frNormEmail(doc._id), fallbackNick: doc.nick || '', uid: doc.uid || '' };
      }
      // ② 好友清單 fid（需登入且本人為雙方之一，且不被被封鎖保護洩漏）
      if (s.fid && viewerEmail) {
        const fdoc = await db.collection(FR_COLL).findOne({ fid: String(s.fid).trim() }, { projection: { a: 1, b: 1, status: 1, blockedBy: 1, nickA: 1, nickB: 1 } });
        if (fdoc && (fdoc.a === viewerEmail || fdoc.b === viewerEmail)) {
          if (fdoc.status === 'blocked' && fdoc.blockedBy !== viewerEmail) return { email: null, fallbackNick: '', uid: '' };
          const other = fdoc.a === viewerEmail ? fdoc.b : fdoc.a;
          const fb = fdoc.a === viewerEmail ? (fdoc.nickB || '') : (fdoc.nickA || '');
          return { email: _frNormEmail(other), fallbackNick: fb, uid: '' };
        }
      }
      // ③ 休閒線上房間／等待室（roomCode + targetUid / seatIdx；有 targetUid 時絕不改用另一人的座位資料）
      if (s.roomCode) {
        const rc = String(s.roomCode).trim().toUpperCase().slice(0, 12);
        const rm = await db.collection('rooms').findOne({ _id: rc }, { projection: { seats: 1 } });
        if (rm && Array.isArray(rm.seats)) {
          const tu = typeof s.targetUid === 'string' ? s.targetUid.trim() : '';
          if (tu) {
            const seat = rm.seats.find((x) => x && x.uid === tu);
            if (seat && seat.email) return { email: _frNormEmail(seat.email), fallbackNick: seat.name || '', uid: tu };
            const byU = await _profEmailByUid(tu);
            return { email: byU.email, fallbackNick: (seat && seat.name) || _profCleanText(s.fallbackNick || '', 32) || byU.fallbackNick || '', uid: tu };
          }
          if (s.seatIdx !== undefined && s.seatIdx !== null && s.seatIdx !== '') {
            const idx = Number(s.seatIdx);
            const seat = (Number.isInteger(idx) && idx >= 0 && idx < rm.seats.length) ? rm.seats[idx] : null;
            if (seat) {
              if (seat.email) return { email: _frNormEmail(seat.email), fallbackNick: seat.name || '', uid: seat.uid || '' };
              if (seat.uid) {
                const byU = await _profEmailByUid(seat.uid);
                return { email: byU.email, fallbackNick: seat.name || byU.fallbackNick || '', uid: seat.uid };
              }
            }
          }
        }
      }
      // ④ 錦標賽對戰房（tournRoom + seatIdx；絕不解析殘留測試房 TOURNAMENT-TEST，找不到房時退回 mr_<eventId>_r<round>_m<idx>）
      let eid = s.eventId ? String(s.eventId).trim() : '';
      let eRound = s.round;
      let eIdx = s.idx;
      let eSide = s.side;
      if (s.tournRoom) {
        const trId = String(s.tournRoom).trim();
        const idx = Number(s.seatIdx);
        if (trId && trId !== 'TOURNAMENT-TEST') {
          const mr = /^mr_(.+)_r(\d+)_m(\d+)$/.exec(trId);
          if (mr && (idx === 0 || idx === 1)) {
            if (!eid) eid = mr[1];
            if (eRound === undefined || eRound === null || eRound === '') eRound = Number(mr[2]);
            if (eIdx === undefined || eIdx === null || eIdx === '') eIdx = Number(mr[3]);
            if (eSide !== 'p1' && eSide !== 'p2') eSide = idx === 0 ? 'p1' : 'p2';
          }
          const tr = await db.collection('tournamentRooms').findOne({ _id: trId }, { projection: { seats: 1, names: 1 } });
          if (tr && Array.isArray(tr.seats) && (idx === 0 || idx === 1) && tr.seats[idx]) {
            const tu = String(tr.seats[idx]);
            const byU = await _profEmailByUid(tu);
            return { email: byU.email, fallbackNick: (tr.names && tr.names[idx]) || byU.fallbackNick || _profCleanText(s.fallbackNick || '', 32), uid: tu };
          }
        }
      }
      // ⑤ 錦標賽賽程表場次 / 瑞士排名 / 大廳冠軍（eventId + round/idx/side OR standingName OR champOnly）
      if (eid) {
        let targetUid = '';
        let fbNick = _profCleanText(s.fallbackNick || '', 32);
        if (eRound !== undefined && eRound !== null && eRound !== '' && eIdx !== undefined && eIdx !== null && eIdx !== '' && (eSide === 'p1' || eSide === 'p2')) {
          const mid = eid + '_r' + Number(eRound) + '_m' + Number(eIdx);
          const md = await db.collection('tournamentMatches').findOne({ _id: mid }, { projection: { p1uid: 1, p2uid: 1, p1name: 1, p2name: 1 } });
          if (md) {
            targetUid = eSide === 'p1' ? (md.p1uid || '') : (md.p2uid || '');
            fbNick = (eSide === 'p1' ? md.p1name : md.p2name) || fbNick;
          } else {
            const arch = await db.collection('tournamentArchives').findOne({ _id: 'arch_' + eid }, { projection: { matches: 1, players: 1 } });
            const am = arch && Array.isArray(arch.matches) ? arch.matches.find((m) => Number(m.round) === Number(eRound) && Number(m.idx) === Number(eIdx)) : null;
            if (am) {
              targetUid = eSide === 'p1' ? (am.p1uid || '') : (am.p2uid || '');
              fbNick = (eSide === 'p1' ? am.p1name : am.p2name) || fbNick;
              const ap = targetUid && Array.isArray(arch.players) ? arch.players.find((p) => p && p.uid === targetUid) : null;
              if (ap && ap.email) return { email: _frNormEmail(ap.email), fallbackNick: ap.name || fbNick, uid: targetUid };
            }
          }
        } else if (s.hofChamp === '1' || s.hofChamp === true) {
          const ch = await db.collection('tournamentChampions').findOne({ eventId: eid }, { projection: { championUid: 1, championName: 1 } });
          if (ch && ch.championUid) {
            targetUid = ch.championUid;
            fbNick = ch.championName || fbNick;
          }
          const arch = await db.collection('tournamentArchives').findOne({ _id: 'arch_' + eid }, { projection: { championUid: 1, championName: 1, players: 1 } });
          if (arch) {
            const cu = targetUid || arch.championUid || '';
            const ap = cu && Array.isArray(arch.players) ? arch.players.find((p) => p && p.uid === cu) : null;
            if (ap && ap.email) return { email: _frNormEmail(ap.email), fallbackNick: ap.name || arch.championName || fbNick, uid: cu };
            if (!targetUid && cu) targetUid = cu;
            if (!fbNick && arch.championName) fbNick = arch.championName;
          }
        } else if (s.standingName) {
          const sn = String(s.standingName).trim();
          fbNick = sn || fbNick;
          const reg = await db.collection(FR_REG_COLL).findOne({ eventId: eid, name: sn }, { projection: { email: 1, uid: 1, name: 1 } });
          if (reg) {
            if (reg.email) return { email: _frNormEmail(reg.email), fallbackNick: reg.name || sn, uid: reg.uid || '' };
            if (reg.uid) targetUid = reg.uid;
          }
        }
        if (targetUid) {
          const reg = await db.collection(FR_REG_COLL).findOne({ eventId: eid, uid: targetUid }, { projection: { email: 1, name: 1 } });
          if (reg && reg.email) return { email: _frNormEmail(reg.email), fallbackNick: reg.name || fbNick, uid: targetUid };
          const byU = await _profEmailByUid(targetUid);
          return { email: byU.email, fallbackNick: fbNick || byU.fallbackNick, uid: targetUid };
        }
      }
      // ⑥ 牌組公布欄作者（postId）
      if (s.postId) {
        const dp = await db.collection('deckPosts').findOne({ _id: String(s.postId).trim(), status: 'published' }, { projection: { uid: 1, authorName: 1 } });
        if (dp && dp.uid) {
          const byU = await _profEmailByUid(dp.uid);
          return { email: byU.email, fallbackNick: dp.authorName || byU.fallbackNick || '', uid: dp.uid };
        }
      }
      // ⑦ 錦標賽聊天室 / 通用 targetUid
      if (s.targetUid) {
        const tu = String(s.targetUid).trim();
        const byU = await _profEmailByUid(tu);
        return { email: byU.email, fallbackNick: _profCleanText(s.fallbackNick || '', 32) || byU.fallbackNick || '', uid: tu };
      }
      // ⑧ 排行榜玩家名稱（lbNick）
      if (s.lbNick) {
        const ln = String(s.lbNick).trim();
        const prof = await db.collection(PROF_COLL).findOne({ nickLower: ln.toLowerCase() }, { projection: { _id: 1, nick: 1, uid: 1 } });
        if (prof && prof._id) return { email: _frNormEmail(prof._id), fallbackNick: prof.nick || ln, uid: prof.uid || '' };
        const arch = await db.collection('tournamentArchives').find({ 'players.name': ln }, { projection: { players: 1 } }).sort({ finishedAt: -1 }).limit(1).toArray();
        if (arch && arch[0] && Array.isArray(arch[0].players)) {
          const mp = arch[0].players.find((p) => p && p.name === ln && p.email);
          if (mp && mp.email) return { email: _frNormEmail(mp.email), fallbackNick: mp.name || ln, uid: mp.uid || '' };
        }
        const commEv = await db.collection('tournamentEvents').find({ proposerName: ln, createdBy: { $ne: null } }, { projection: { createdBy: 1 } }).sort({ createdAt: -1 }).limit(1).toArray();
        if (commEv && commEv[0] && commEv[0].createdBy) {
          return { email: _frNormEmail(commEv[0].createdBy), fallbackNick: ln, uid: '' };
        }
        return { email: null, fallbackNick: ln, uid: '' };
      }
      return { email: null, fallbackNick: _profCleanText(s.fallbackNick || '', 32), uid: '' };
    }
    async function _profBuildPublicCard(targetEmail, fallbackNick, fallbackUid, viewerEmail) {
      const em = _frNormEmail(targetEmail);
      if (!em) {
        return {
          playerProfileApi: 1,
          found: false,
          profileKey: '',
          nick: fallbackNick || '玩家',
          bio: '',
          avatar: null,
          avatarFrame: null,
          googleVerified: false,
          champOfficial: 0,
          champCommunity: 0,
          totalWins: 0,
          showTotalWins: false,
          showOfficialCrowns: false,
          showCommunityCrowns: false,
          pinnedHonors: [],
          canFriend: false,
          friendStatus: 'unavailable',
        };
      }
      const [doc, summary] = await Promise.all([
        db.collection(PROF_COLL).findOne({ _id: em }),
        _profLoadSummary(em),
      ]);
      const uidForGoogle = (doc && doc.uid) || fallbackUid || summary.lastUid || '';
      const googleVerified = await _profIsGoogleVerified(uidForGoogle, doc && doc.googleVerified);
      const honorByEvent = new Map(summary.honors.map((h) => [h.eventId, h]));
      const pinnedIds = Array.isArray(doc && doc.pinnedHonorIds) ? doc.pinnedHonorIds : [];
      const pinnedHonors = [];
      for (const eid of pinnedIds) {
        const h = honorByEvent.get(String(eid));
        if (h && pinnedHonors.length < PROF_MAX_HONORS) pinnedHonors.push(h);
      }
      const nick = (doc && doc.nick) || fallbackNick || summary.lastDisplayName || '玩家';
      const friendFeatureOn = await friendsEnabled();
      let friendStatus = friendFeatureOn ? 'none' : 'unavailable';
      let canFriend = false;
      if (viewerEmail === em) {
        friendStatus = 'self';
      } else if (viewerEmail && friendFeatureOn) {
          const pid = _frPairId(viewerEmail, em);
          const fdoc = await db.collection(FR_COLL).findOne({ _id: pid }, { projection: { status: 1, requester: 1, blockedBy: 1 } });
          if (!fdoc) {
            friendStatus = 'none';
            canFriend = true;
          } else if (fdoc.status === 'accepted') {
            friendStatus = 'accepted';
          } else if (fdoc.status === 'pending') {
            friendStatus = fdoc.requester === viewerEmail ? 'pending_out' : 'pending_in';
            canFriend = fdoc.requester !== viewerEmail; // 對方已先送出 ⇒ 可直接成為好友
          } else if (fdoc.status === 'blocked') {
            if (fdoc.blockedBy === viewerEmail) friendStatus = 'blocked_by_me';
            else { friendStatus = 'none'; canFriend = true; } // 保護封鎖者：不洩漏被封鎖狀態
          } else {
            // rejected
            friendStatus = 'none';
            canFriend = true;
          }
      }
      const showTotalWins = !(doc && doc.showTotalWins === false);
      const showOfficialCrowns = !(doc && doc.showOfficialCrowns === false);
      const showCommunityCrowns = !(doc && doc.showCommunityCrowns === false);
      return {
        playerProfileApi: 1,
        found: true,
        profileKey: (doc && doc.profileKey) || _profKeyForEmail(em),
        nick,
        bio: (doc && doc.bio) || '',
        avatar: _profClampCrop(doc && doc.avatar),
        avatarFrame: _profClampFrame(doc && doc.avatarFrame),
        googleVerified: !!googleVerified,
        champOfficial: showOfficialCrowns ? summary.champOfficial : 0,
        champCommunity: showCommunityCrowns ? summary.champCommunity : 0,
        totalWins: showTotalWins ? summary.totalWins : 0,
        showTotalWins,
        showOfficialCrowns,
        showCommunityCrowns,
        pinnedHonors,
        canFriend,
        friendStatus,
      };
    }

    // ── Middleware：未報名錦標賽聊天室顯示名稱同步個人名片暱稱（不動 TAIL 區塊）──
    app.use(async function _profTournChatMw(req, res, next) {
      try {
        if (req.method !== 'POST' || req.path !== '/api/tournament/chat') return next();
        const id = await tournIdentity(req);
        if (!id || id.error || !id.verified || !id.email) return next();
        if (typeof isTournAdmin === 'function' && isTournAdmin(id)) return next();
        const openEv = await db.collection('tournamentEvents').find({ status: { $in: ['registration', 'checkin', 'running'] } }, { projection: { _id: 1 } }).toArray();
        const openIds = openEv.map((e) => e._id);
        if (openIds.length) {
          const regc = await db.collection(FR_REG_COLL).findOne({ eventId: { $in: openIds }, uid: id.uid }, { projection: { _id: 1, name: 1 } });
          if (regc && regc.name) return next();
        }
        const em = _frNormEmail(id.email);
        const prof = em ? await db.collection(PROF_COLL).findOne({ _id: em }, { projection: { nick: 1 } }) : null;
        if (!prof || !prof.nick) return next();
        const text = String((req.body && req.body.text) || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        if (!text) return res.status(400).json({ error: '訊息不可空白' });
        const rateMap = (typeof _chatRate !== 'undefined') ? _chatRate : _profChatRate;
        const now = Date.now();
        if (now - (rateMap.get(id.uid) || 0) < 1200) return res.status(429).json({ error: '發言太快，請稍候' });
        rateMap.set(id.uid, now);
        if (rateMap.size > 3000) rateMap.clear();
        await db.collection('tournamentChat').insertOne({ room: 'lobby', uid: id.uid, name: prof.nick, text, ts: now });
        return res.json({ ok: true });
      } catch (_e) {
        return next(); // 任何例外 fail-open 走原本的聊天 handler
      }
    });

    // GET /api/player-profile/me：讀取本人名片設定＋後端核實的可選代表榮譽清單
    app.get('/api/player-profile/me', async (req, res) => {
      try {
        const me = await _profVerifyAuth(req, { required: true });
        if (me.error) return res.status(me.code || 401).json({ playerProfileApi: 1, error: me.error });
        const em = me.email;
        const profiles = db.collection(PROF_COLL);
        let [doc, summary, lastReg] = await Promise.all([
          profiles.findOne({ _id: em }),
          _profLoadSummary(em, req.query.refresh === '1'),
          db.collection(FR_REG_COLL).find({ email: em, name: { $nin: ['', null] } }, { projection: { name: 1 } }).sort({ registeredAt: -1 }).limit(1).toArray(),
        ]);
        if (!doc?.profileKey) {
          const profileKey = _profKeyForEmail(em);
          if (!doc) {
            try {
              await profiles.updateOne({ _id: em },
                { $setOnInsert: { profileKey, uid: me.uid, createdAt: Date.now() } }, { upsert: true });
            } catch (e) {
              if (e?.code !== 11000) throw e;
              // 另一個請求可能已經建檔，下方統一讀回並驗證分享代號。
            }
          } else {
            await profiles.updateOne({ _id: em, profileKey: { $in: [null, ''] } }, { $set: { profileKey } });
          }
          doc = await profiles.findOne({ _id: em });
          if (!doc?.profileKey) throw new Error('個人名片分享代號未寫入');
        }
        const defaultNick = (lastReg[0] && lastReg[0].name) || summary.lastDisplayName || me.name || '';
        const validSet = new Set(summary.honors.map((h) => h.eventId));
        const rawPinned = Array.isArray(doc && doc.pinnedHonorIds) ? doc.pinnedHonorIds : [];
        const pinnedHonorIds = rawPinned.map(String).filter((eid) => validSet.has(eid)).slice(0, PROF_MAX_HONORS);
        return res.json({
          playerProfileApi: 1,
          profile: {
            profileKey: (doc && doc.profileKey) || _profKeyForEmail(em),
            nick: (doc && doc.nick) || '',
            defaultNick,
            bio: (doc && doc.bio) || '',
            avatar: _profClampCrop(doc && doc.avatar),
            avatarFrame: _profClampFrame(doc && doc.avatarFrame),
            googleVerified: !!(me.googleVerified || (doc && doc.googleVerified)),
            champOfficial: summary.champOfficial,
            champCommunity: summary.champCommunity,
            casualOnlineWins: summary.casualOnlineWins,
            tournamentWins: summary.tournamentWins,
            totalWins: summary.totalWins,
            showTotalWins: !(doc && doc.showTotalWins === false),
            showOfficialCrowns: !(doc && doc.showOfficialCrowns === false),
            showCommunityCrowns: !(doc && doc.showCommunityCrowns === false),
            pinnedHonorIds,
            availableHonors: summary.honors,
          },
        });
      } catch (e) {
        console.warn('[player-profile] me failed:', e && e.message);
        res.status(500).json({ playerProfileApi: 1, error: '讀取個人名片失敗，請稍後重試' });
      }
    });

    // POST /api/player-profile/save：儲存本人暱稱、自我介紹、官方卡片圓圈頭像、展示偏好與代表榮譽
    app.post('/api/player-profile/save', async (req, res) => {
      try {
        const me = await _profVerifyAuth(req, { required: true });
        if (me.error) return res.status(me.code || 401).json({ playerProfileApi: 1, error: me.error });
        const em = me.email;
        const now = Date.now();
        const prevRate = _profRateMap.get('save:' + em) || 0;
        if (now - prevRate < 800) return res.status(429).json({ playerProfileApi: 1, error: '儲存太頻繁，請稍候再試' });
        _profRateMap.set('save:' + em, now);
        if (_profRateMap.size > 3000) _profRateMap.clear();

        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const nick = _profCleanText(b.nick || '', PROF_NICK_MAX);
        const bio = _profCleanBio(b.bio || '');
        let avatar = null;
        if (b.avatar !== null && b.avatar !== undefined) {
          avatar = _profClampCrop(b.avatar);
          if (!avatar) return res.status(400).json({ playerProfileApi: 1, error: '頭像卡片格式不正確' });
          if (typeof TPOOL !== 'undefined' && TPOOL instanceof Map && TPOOL.size > 0 && !TPOOL.has(avatar.cardId)) {
            return res.status(400).json({ playerProfileApi: 1, error: '找不到指定的官方卡片，請重新選擇' });
          }
        }
        const summary = await _profLoadSummary(em, true);
        const validIds = new Set(summary.honors.map((h) => h.eventId));
        const seenHonor = new Set();
        const pinnedHonorIds = [];
        if (Array.isArray(b.pinnedHonorIds)) {
          for (const rawId of b.pinnedHonorIds) {
            const eid = String(rawId || '').trim();
            if (!eid || seenHonor.has(eid) || !validIds.has(eid)) continue;
            seenHonor.add(eid);
            pinnedHonorIds.push(eid);
            if (pinnedHonorIds.length >= PROF_MAX_HONORS) break;
          }
        }
        const pKey = _profKeyForEmail(em);
        const updateDoc = {
          profileKey: pKey,
          uid: me.uid,
          nick,
          nickLower: nick ? nick.toLowerCase() : '',
          bio,
          avatar,
          pinnedHonorIds,
          googleVerified: !!me.googleVerified,
          updatedAt: now,
        };
        const onInsert = { createdAt: now };
        for (const field of ['showTotalWins', 'showOfficialCrowns', 'showCommunityCrowns']) {
          if (typeof b[field] === 'boolean') updateDoc[field] = b[field];
          else onInsert[field] = true;
        }
        const profiles = db.collection(PROF_COLL);
        await profiles.updateOne(
          { _id: em },
          { $set: updateDoc, $setOnInsert: onInsert },
          { upsert: true }
        );
        const current = await profiles.findOne({ _id: em });
        const honorByEvent = new Map(summary.honors.map((h) => [h.eventId, h]));
        return res.json({
          playerProfileApi: 1,
          ok: true,
          profile: {
            profileKey: pKey,
            nick,
            bio,
            avatar,
            avatarFrame: _profClampFrame(current?.avatarFrame),
            googleVerified: !!me.googleVerified,
            champOfficial: summary.champOfficial,
            champCommunity: summary.champCommunity,
            casualOnlineWins: summary.casualOnlineWins,
            tournamentWins: summary.tournamentWins,
            totalWins: summary.totalWins,
            showTotalWins: current?.showTotalWins !== false,
            showOfficialCrowns: current?.showOfficialCrowns !== false,
            showCommunityCrowns: current?.showCommunityCrowns !== false,
            pinnedHonorIds,
            availableHonors: summary.honors,
            pinnedHonors: pinnedHonorIds.map((eid) => honorByEvent.get(eid)).filter(Boolean),
          },
        });
      } catch (e) {
        console.warn('[player-profile] save failed:', e && e.message);
        res.status(500).json({ playerProfileApi: 1, error: '儲存個人名片失敗，請稍後重試' });
      }
    });

    // GET /api/player-profile/view：公開名片檢視（支援多種上下文定位，永不回傳 email）
    app.get('/api/player-profile/view', async (req, res) => {
      try {
        const viewer = await _profVerifyAuth(req, { required: false });
        const viewerEmail = viewer && viewer.email ? viewer.email : null;
        const resolved = await _profResolveTarget(req.query || {}, viewerEmail);
        const card = await _profBuildPublicCard(resolved.email, resolved.fallbackNick, resolved.uid, viewerEmail);
        return res.json(card);
      } catch (e) {
        console.warn('[player-profile] view failed:', e && e.message);
        res.status(500).json({ playerProfileApi: 1, error: '無法載入玩家名片' });
      }
    });

    // POST /api/player-profile/batch：列表與聊天室輕量預載（僅 nick / avatar / profileKey / googleVerified，零 email）
    app.post('/api/player-profile/batch', async (req, res) => {
      try {
        const viewer = await _profVerifyAuth(req, { required: false });
        const viewerEmail = viewer && viewer.email ? viewer.email : null;
        const now = Date.now();
        const bKey = 'batch:' + (viewerEmail || req.ip || 'anon');
        const prevBatch = _profRateMap.get(bKey) || 0;
        if (now - prevBatch < 300) return res.status(429).json({ playerProfileApi: 1, error: '請求過於頻繁，請稍候再試' });
        _profRateMap.set(bKey, now);
        if (_profRateMap.size > 3000) _profRateMap.clear();
        const items = (req.body && Array.isArray(req.body.items)) ? req.body.items.slice(0, 40) : [];
        const profiles = {};
        if (!items.length) return res.json({ playerProfileApi: 1, profiles });
        const emailByTag = new Map();
        for (let i = 0; i < items.length; i++) {
          const it = items[i];
          if (!it || typeof it !== 'object') continue;
          const k = String(it.k || i).slice(0, 80);
          const resT = await _profResolveTarget(it, viewerEmail);
          if (resT && resT.email) emailByTag.set(k, resT);
        }
        const emails = [...new Set([...emailByTag.values()].map((x) => x.email).filter(Boolean))];
        const docsMap = new Map();
        if (emails.length) {
          const docs = await db.collection(PROF_COLL).find({ _id: { $in: emails } }, { projection: { _id: 1, profileKey: 1, nick: 1, avatar: 1, avatarFrame: 1, googleVerified: 1 } }).toArray();
          for (const d of docs) docsMap.set(_frNormEmail(d._id), d);
        }
        for (const [k, resT] of emailByTag.entries()) {
          const d = docsMap.get(resT.email);
          profiles[k] = {
            profileKey: (d && d.profileKey) || _profKeyForEmail(resT.email),
            nick: (d && d.nick) || resT.fallbackNick || '',
            avatar: _profClampCrop(d && d.avatar),
            avatarFrame: _profClampFrame(d && d.avatarFrame),
            googleVerified: !!(d && d.googleVerified),
          };
        }
        return res.json({ playerProfileApi: 1, profiles });
      } catch (e) {
        console.warn('[player-profile] batch failed:', e && e.message);
        res.status(500).json({ playerProfileApi: 1, error: '載入頭像摘要失敗' });
      }
    });

    // POST /api/player-profile/friend-request：從玩家名片直接送出好友申請（復用 friendships 與同一套隱私/冷卻/上限規則）
    app.post('/api/player-profile/friend-request', async (req, res) => {
      try {
        if (!(await friendsEnabled())) return res.status(503).json({ error: '好友功能尚未開放', friendsApi: 1 });
        const me = await _profVerifyAuth(req, { required: true });
        if (me.error) return res.status(me.code || 401).json({ error: me.error, friendsApi: 1 });
        const em = me.email;
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const resolved = await _profResolveTarget(b.target && typeof b.target === 'object' ? b.target : b, em);
        if (!resolved || !resolved.email) return res.status(404).json({ error: '無法識別該玩家帳號', code: 'profile-target-missing', friendsApi: 1 });
        const tgtEmail = _frNormEmail(resolved.email);
        if (!tgtEmail) return res.status(404).json({ error: '無法識別該玩家帳號', code: 'profile-target-missing', friendsApi: 1 });
        if (tgtEmail === em) return res.status(400).json({ error: '不能加自己為好友', code: 'friends-self', friendsApi: 1 });

        const c = db.collection(FR_COLL);
        const pid = _frPairId(em, tgtEmail);
        const now = Date.now();
        const cur = await c.findOne({ _id: pid });
        if (cur && cur.status === 'blocked') {
          if (cur.blockedBy === em) return res.status(409).json({ error: '你已封鎖對方，請先解除封鎖', code: 'friends-blocked-by-you', friendsApi: 1 });
          return res.json({ ok: true, friendsApi: 1, status: 'pending' }); // 靜默保護封鎖者
        }
        if (cur && cur.status === 'accepted') return res.json({ ok: true, friendsApi: 1, status: 'accepted', already: true, fid: cur.fid || _frFid(pid) });
        if (cur && cur.status === 'pending') {
          if (cur.requester === em) return res.json({ ok: true, friendsApi: 1, status: 'pending', already: true, fid: cur.fid || _frFid(pid) });
          const [cntMe, cntTgt] = await Promise.all([
            c.countDocuments({ $or: [{ a: em }, { b: em }], status: 'accepted' }),
            c.countDocuments({ $or: [{ a: tgtEmail }, { b: tgtEmail }], status: 'accepted' }),
          ]);
          if (cntMe >= FR_MAX_FRIENDS) return res.status(409).json({ error: '你的好友人數已達上限（' + FR_MAX_FRIENDS + ' 人）', friendsApi: 1 });
          if (cntTgt >= FR_MAX_FRIENDS) return res.status(409).json({ error: '對方的好友人數已達上限', friendsApi: 1 });
          await c.updateOne({ _id: pid }, { $set: { status: 'accepted', updatedAt: now, acceptedAt: now } });
          return res.json({ ok: true, friendsApi: 1, status: 'accepted', fid: cur.fid || _frFid(pid) });
        }
        if (cur && cur.status === 'rejected' && cur.requester === em && (now - (cur.rejectedAt || 0)) < FR_REJECT_COOLDOWN_MS) {
          return res.status(429).json({ error: '對方最近才婉拒過你的邀請，請於 24 小時後再試', code: 'friends-rejected-cooldown', friendsApi: 1 });
        }
        const cntMyFriends = await c.countDocuments({ $or: [{ a: em }, { b: em }], status: 'accepted' });
        if (cntMyFriends >= FR_MAX_FRIENDS) return res.status(409).json({ error: '你的好友人數已達上限（' + FR_MAX_FRIENDS + ' 人）', friendsApi: 1 });

        const [myProf, tgtProf] = await Promise.all([
          db.collection(PROF_COLL).findOne({ _id: em }, { projection: { nick: 1 } }),
          db.collection(PROF_COLL).findOne({ _id: tgtEmail }, { projection: { nick: 1 } }),
        ]);
        const myNick = (myProf && myProf.nick) || _frNick(me.name) || '玩家';
        const tgtNick = (tgtProf && tgtProf.nick) || _frNick(resolved.fallbackNick) || '玩家';
        const isA = em < tgtEmail;
        const fid = _frFid(pid);
        await c.updateOne(
          { _id: pid },
          {
            $set: {
              a: isA ? em : tgtEmail,
              b: isA ? tgtEmail : em,
              fid,
              status: 'pending',
              requester: em,
              nickA: isA ? myNick : tgtNick,
              nickB: isA ? tgtNick : myNick,
              addedVia: String(b.via || 'profile').slice(0, 24),
              blockedBy: null,
              blockedAt: null,
              rejectedAt: null,
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true }
        );
        return res.json({ ok: true, friendsApi: 1, status: 'pending', fid });
      } catch (e) {
        console.warn('[player-profile] friend-request failed:', e && e.message);
        res.status(500).json({ error: '送出好友申請失敗，請稍後重試', friendsApi: 1 });
      }
    });

    // GET /api/admin/player-profile/frame：Admin 查詢玩家目前特殊頭像外框
    app.get('/api/admin/player-profile/frame', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!id?.verified || id.error) {
          return res.status(401).json({ error: id?.error || '請先登入帳號', playerProfileApi: 1 });
        }
        if (!isTournAdmin(id)) {
          return res.status(403).json({ error: '只有管理員可管理頭像特殊外框', playerProfileApi: 1 });
        }
        const em = _frNormEmail(String((req.query && req.query.email) || ''));
        if (!em) return res.status(400).json({ error: '請提供有效的玩家 email', playerProfileApi: 1 });
        const doc = await db.collection(PROF_COLL).findOne(
          { _id: em },
          { projection: { _id: 1, avatarFrame: 1, nick: 1, frameUpdatedAt: 1 } },
        );
        return res.json({
          playerProfileApi: 1,
          ok: true,
          email: em,
          avatarFrame: _profClampFrame(doc && doc.avatarFrame),
          nick: (doc && doc.nick) || '',
          frameUpdatedAt: (doc && doc.frameUpdatedAt) || null,
          frames: PROF_FRAME_CATALOG,
        });
      } catch (e) {
        console.warn('[player-profile] admin frame get failed:', e && e.message);
        res.status(500).json({ error: '查詢頭像外框失敗', playerProfileApi: 1 });
      }
    });

    // POST /api/admin/player-profile/frame：Admin 指定玩家 email 套用／移除特殊頭像外框（即時清快取）
    app.post('/api/admin/player-profile/frame', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!id?.verified || id.error) {
          return res.status(401).json({ error: id?.error || '請先登入帳號', playerProfileApi: 1 });
        }
        if (!isTournAdmin(id)) {
          return res.status(403).json({ error: '只有管理員可設定頭像特殊外框', playerProfileApi: 1 });
        }
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const em = _frNormEmail(String(b.email || ''));
        if (!em) return res.status(400).json({ error: '請提供有效的玩家 email', playerProfileApi: 1 });
        const rawFrame = b.avatarFrame;
        const cleanFrame = _profClampFrame(rawFrame);
        if (!Object.hasOwn(b, 'avatarFrame') || (rawFrame !== null && !cleanFrame)) {
          return res.status(400).json({ error: '請指定有效的頭像外框，移除時請傳 null', playerProfileApi: 1 });
        }
        const now = Date.now();
        await db.collection(PROF_COLL).updateOne(
          { _id: em },
          {
            $set: {
              profileKey: _profKeyForEmail(em),
              avatarFrame: cleanFrame,
              frameUpdatedAt: now,
              frameUpdatedBy: _frNormEmail(id.email || '') || 'admin',
            },
            $setOnInsert: { createdAt: now },
          },
          { upsert: true },
        );
        _profSummaryCache.delete(em);
        return res.json({
          playerProfileApi: 1,
          ok: true,
          email: em,
          avatarFrame: cleanFrame,
          frameUpdatedAt: now,
        });
      } catch (e) {
        console.warn('[player-profile] admin frame save failed:', e && e.message);
        res.status(500).json({ error: '設定頭像外框失敗', playerProfileApi: 1 });
      }
    });
    // <<< v187-player-profile
    // >>> v190-ranked
    // ═══════════════════════════════════════════════════════════════════════════
    // ⭐v1.90（v6.692）積分賽：伺服器端設定、賽季、計分（Glicko-2）、結果驗證。
    //   規格：Claude 專案文件「積分賽-第一期規格」（站長 2026-12-06 定稿）。
    //   ・總開關預設關閉；關閉時只有 admin 設定的「測試名單」看得到積分賽。
    //   ・對戰本身走前端運算（同一般對戰）。伺服器只做配對（B 版）、驗證結果、記分，
    //     對戰中不新增任何請求；結果回報每場最多 2 次（雙方各一次，同一場只計一次）。
    //   ・資料一律存 Oracle MongoDB（不碰 Firestore 額度）。
    //   ・放在錦標賽區塊（第一支 /api/tournament 端點）之前 ⇒ 不動錦標賽的 sha 鎖。
    // ═══════════════════════════════════════════════════════════════════════════
    const RK_CFG_COLL = 'rankedConfig';
    const RK_SEASON_COLL = 'rankedSeasons';
    const RK_PLAYER_COLL = 'rankedPlayers';
    const RK_MATCH_COLL = 'rankedMatches';
    const RK_PAIR_COLL = 'rankedPairings';
    const RK_TZ_OFFSET_MIN = 480;   // 台北 UTC+8（VM 是 UTC）
    // 頭像外框 id 白名單：直接引用玩家名片區塊的 PROF_VALID_FRAMES（判準只有一份，Rule 38）
    const RK_FRAME_IDS = [...PROF_VALID_FRAMES];
    // 站長 2026-12-06 確認的預設值（全部 admin 可調）
    const RK_DEFAULT_CONFIG = Object.freeze({
      enabled: false,                 // 總開關（預設關）
      testers: [],                    // 測試名單 email（總開關關閉時仍看得到）
      // 開放時段（台北時間）。day：0=日…6=六，指「開始時刻」那天；end <= start 表示跨午夜
      windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }],
      placementGames: 5,              // 定級賽場數
      tiers: [                        // 階級（門檻＝該階最低分；第一階門檻固定 -Infinity 意義，存 0）
        { name: '青銅', min: 0, frame: 'steel_gear' },
        { name: '白銀', min: 1500, frame: 'frost_glacier' },
        { name: '黃金', min: 1650, frame: 'dragon_crest' },
        { name: '白金', min: 1800, frame: 'moon_eclipse' },
        { name: '鑽石', min: 1950, frame: 'rainbow_rare' },
        { name: '大師', min: 2100, frame: 'flame_flare' },
      ],
      dailyScoredCap: 30,             // 每人每日計分上限
      dayResetHour: 0,                // 「每日」上限的換日時刻（台北，0＝午夜；設 3 則 03:00 換日，跟開放時段結束對齊）
      pairDailyScoredCap: 3,          // 同組對手每日計分上限
      seasonResetRatio: 0.5,          // 季末往 1500 拉回的比例（0＝不拉回，1＝全部回到 1500）
      leaderboardSize: 100,
      showOppTier: true,              // 對戰中顯示對手階級
      showOppRating: false,           // 對戰中顯示對手分數
      matchRange: 100,                // 配對：初始分數差
      matchRangeStep: 50,             // 每等 15 秒放寬
      matchRangeMax: 400,
      blockSameIp: true,              // 同 IP 不配對
      reportButton: false,            // 「回報問題」按鈕（預設關）
      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）
    });
    const _rkClampInt = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d; };
    const _rkHHMM = (v, d) => (typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)) ? v : d;
    const _rkEmail = (v) => { const s = typeof v === 'string' ? v.trim().toLowerCase() : ''; return /^[^\s@]{1,64}@[^\s@]{1,190}$/.test(s) ? s : ''; };
    /** admin 送來的設定一律夾制／白名單化；缺欄位補預設。回傳全新物件（不改輸入）。 */
    function _rkSanitizeConfig(raw) {
      const r = raw && typeof raw === 'object' ? raw : {};
      const D = RK_DEFAULT_CONFIG;
      const out = {};
      out.enabled = r.enabled === true;
      out.testers = Array.isArray(r.testers) ? [...new Set(r.testers.map(_rkEmail).filter(Boolean))].slice(0, 50) : [];
      const wins = Array.isArray(r.windows) ? r.windows : D.windows;
      out.windows = wins.slice(0, 14).map((w) => {
        const days = Array.isArray(w && w.days) ? [...new Set(w.days.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort((x, y) => x - y) : [];
        return { days, start: _rkHHMM(w && w.start, '10:00'), end: _rkHHMM(w && w.end, '03:00') };
      }).filter((w) => w.days.length);   // start === end ＝ 從 start 起開放 24 小時
      out.placementGames = _rkClampInt(r.placementGames, 0, 50, D.placementGames);
      const tiers = Array.isArray(r.tiers) && r.tiers.length ? r.tiers : D.tiers;
      out.tiers = tiers.slice(0, 12).map((t, i) => ({
        name: (typeof (t && t.name) === 'string' && t.name.trim()) ? t.name.trim().slice(0, 12) : ('第' + (i + 1) + '階'),
        min: i === 0 ? 0 : _rkClampInt(t && t.min, 0, 5000, 1500),
        frame: RK_FRAME_IDS.includes(t && t.frame) ? t.frame : null,
      }));
      // 門檻必須嚴格遞增；不遞增的整份退回預設（避免 admin 打錯造成階級錯亂）
      for (let i = 1; i < out.tiers.length; i++) if (out.tiers[i].min <= out.tiers[i - 1].min) { out.tiers = D.tiers.map((t) => ({ ...t })); break; }
      out.dailyScoredCap = _rkClampInt(r.dailyScoredCap, 1, 500, D.dailyScoredCap);
      out.dayResetHour = _rkClampInt(r.dayResetHour, 0, 23, D.dayResetHour);
      out.pairDailyScoredCap = _rkClampInt(r.pairDailyScoredCap, 1, 100, D.pairDailyScoredCap);
      const rr = Number(r.seasonResetRatio);
      out.seasonResetRatio = Number.isFinite(rr) ? Math.min(1, Math.max(0, rr)) : D.seasonResetRatio;
      out.leaderboardSize = _rkClampInt(r.leaderboardSize, 10, 500, D.leaderboardSize);
      out.showOppTier = r.showOppTier === undefined ? D.showOppTier : r.showOppTier === true;
      out.showOppRating = r.showOppRating === true;
      out.matchRange = _rkClampInt(r.matchRange, 10, 2000, D.matchRange);
      out.matchRangeStep = _rkClampInt(r.matchRangeStep, 0, 1000, D.matchRangeStep);
      out.matchRangeMax = Math.max(out.matchRange, _rkClampInt(r.matchRangeMax, 10, 5000, D.matchRangeMax));
      out.blockSameIp = r.blockSameIp === undefined ? D.blockSameIp : r.blockSameIp === true;
      out.reportButton = r.reportButton === true;
      out.keepPrevSeasonFrames = r.keepPrevSeasonFrames === true;
      return out;
    }
    let _rkCfgCache = null, _rkCfgAt = 0, _rkCfgInFlight = null, _rkCfgGen = 0, _rkCfgOk = false;
    /** 設定（同時到期的請求合併成一次讀取；讀不到 ⇒ 預設＝關閉，30 秒後再試）。
     *  ⭐v1.95 成功讀到一次之後就以行程內的值為準、不再定期重讀：設定只能經 admin 端點改，而那支端點在同一個行程裡
     *  同步更新這份快取（pm2 單一行程）⇒ 停用狀態下每個行程最多只讀一次 rankedConfig。直接改資料庫的設定要重啟才生效。 */
    async function _rkGetConfig(force) {
      const now = Date.now();
      if (!force && _rkCfgCache && (_rkCfgOk || now - _rkCfgAt < 30000)) return _rkCfgCache;
      if (!force && _rkCfgInFlight) return _rkCfgInFlight;
      // _rkCfgGen：讀取期間 admin 存了新設定 ⇒ 這次讀到的是舊值，不可蓋掉快取
      const gen = _rkCfgGen;
      const p = (async () => {
        let fresh, ok = false;
        try {
          const doc = await db.collection(RK_CFG_COLL).findOne({ _id: 'main' });
          fresh = _rkSanitizeConfig(doc && doc.config); ok = true;
        } catch (e) { fresh = _rkCfgCache || _rkSanitizeConfig(null); }
        if (gen !== _rkCfgGen) return _rkCfgCache || fresh;
        _rkCfgCache = fresh; _rkCfgAt = Date.now(); _rkCfgOk = ok || _rkCfgOk;
        return fresh;
      })();
      if (!force) _rkCfgInFlight = p;
      try { return await p; } finally { if (_rkCfgInFlight === p) _rkCfgInFlight = null; }
    }
    /** 這個人看不看得到積分賽：總開關開，或在測試名單上。 */
    function _rkVisibleFor(cfg, email) {
      if (!cfg) return false;
      if (cfg.enabled) return true;
      const em = _rkEmail(email);
      return !!em && cfg.testers.includes(em);
    }
    const _rkMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
    /** 現在（毫秒）是否在開放時段內；回傳 { open, nextOpenAt }（nextOpenAt：7 天內下一次開放的時刻，找不到為 null）。 */
    function _rkWindowState(cfg, nowMs) {
      const local = new Date(nowMs + RK_TZ_OFFSET_MIN * 60000);
      const dow = local.getUTCDay();
      const minOfDay = local.getUTCHours() * 60 + local.getUTCMinutes();
      const dayStartMs = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - RK_TZ_OFFSET_MIN * 60000;
      let open = false, nextOpenAt = null;
      for (const w of (cfg && cfg.windows) || []) {
        const s = _rkMin(w.start), e = _rkMin(w.end);
        const cross = e <= s;
        // 今天開始的時段
        if (w.days.includes(dow) && minOfDay >= s && (cross || minOfDay < e)) open = true;
        // 昨天開始、跨午夜延續到今天的時段
        if (cross && w.days.includes((dow + 6) % 7) && minOfDay < e) open = true;
        for (let k = 0; k <= 7; k++) {
          const d = (dow + k) % 7;
          if (!w.days.includes(d)) continue;
          const at = dayStartMs + k * 86400000 + s * 60000;
          if (at > nowMs && (nextOpenAt === null || at < nextOpenAt)) nextOpenAt = at;
        }
      }
      return { open, nextOpenAt };
    }
    /** 分數 ⇒ 階級索引。 */
    function _rkTierIndex(cfg, rating) {
      let idx = 0;
      const tiers = (cfg && cfg.tiers) || RK_DEFAULT_CONFIG.tiers;
      for (let i = 0; i < tiers.length; i++) if (rating >= tiers[i].min) idx = i;
      return idx;
    }
    // ── Glicko-2（Glickman 2012, http://www.glicko.net/glicko/glicko2.pdf）──
    //   單場即時更新（每場算一個 rating period）。系統常數 τ=0.5。
    const RK_G2_SCALE = 173.7178;
    const RK_G2_TAU = 0.5;
    const RK_INIT = Object.freeze({ rating: 1500, rd: 350, vol: 0.06 });
    function _rkGlicko2(me, opp, score) {
      const mu = (me.rating - 1500) / RK_G2_SCALE, phi = me.rd / RK_G2_SCALE, sigma = me.vol;
      const muJ = (opp.rating - 1500) / RK_G2_SCALE, phiJ = opp.rd / RK_G2_SCALE;
      const g = 1 / Math.sqrt(1 + 3 * phiJ * phiJ / (Math.PI * Math.PI));
      const E = 1 / (1 + Math.exp(-g * (mu - muJ)));
      const v = 1 / (g * g * E * (1 - E));
      const delta = v * g * (score - E);
      // 波動率迭代（Illinois 法）
      const a = Math.log(sigma * sigma);
      const f = (x) => {
        const ex = Math.exp(x);
        return ex * (delta * delta - phi * phi - v - ex) / (2 * Math.pow(phi * phi + v + ex, 2)) - (x - a) / (RK_G2_TAU * RK_G2_TAU);
      };
      let A = a, B;
      if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
      else { let k = 1; while (f(a - k * RK_G2_TAU) < 0 && k < 100) k++; B = a - k * RK_G2_TAU; }
      let fA = f(A), fB = f(B), it = 0;
      while (Math.abs(B - A) > 1e-6 && it++ < 100) {
        const C = A + (A - B) * fA / (fB - fA), fC = f(C);
        if (fC * fB <= 0) { A = B; fA = fB; } else fA = fA / 2;
        B = C; fB = fC;
      }
      const sigmaNew = Math.exp(A / 2);
      const phiStar = Math.sqrt(phi * phi + sigmaNew * sigmaNew);
      const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
      const muNew = mu + phiNew * phiNew * g * (score - E);
      return {
        rating: Math.round((muNew * RK_G2_SCALE + 1500) * 100) / 100,
        rd: Math.round(Math.min(350, Math.max(30, phiNew * RK_G2_SCALE)) * 100) / 100,
        vol: Math.round(Math.min(0.2, Math.max(0.01, sigmaNew)) * 1e6) / 1e6,
      };
    }
    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。rankedSeasons 只有幾十筆，不需要索引。 */
    async function _rkCurrentSeason(nowMs) {
      try {
        return await db.collection(RK_SEASON_COLL).findOne(
          { startAt: { $lte: nowMs }, endAt: { $gt: nowMs }, endedEarly: { $ne: true } },
          { sort: { startAt: -1 } });
      } catch (e) { return undefined; }   // ⭐v1.93 讀取失敗 ≠ 沒有賽季：不寫快取，呼叫端不據此移出排隊的人
    }
    /** ⭐v1.92 排隊／配對用的目前賽季：30 秒快取＋同時到期合併成一次讀取（輪詢路徑不可每次讀 DB）。admin 改賽季時清掉。 */
    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;
    /** ⭐v1.93 賽季在「這個時刻」是否仍有效（快取或合併中的讀取可能是截止前讀到的）。 */
    const _rkSeasonLive = (se, t) => (se && se.startAt <= t && se.endAt > t && se.endedEarly !== true ? se : null);
    async function _rkSeasonCached(nowMs) {
      // ⭐v1.93 ①回傳前一律用回傳當下的時間重驗（跨過截止時間的舊值不交給呼叫端）
      //   ②等待期間 admin 改了賽季（_rkSeasonGen 變了）⇒ 這次的值作廢、重讀一次；仍在變動 ⇒ 回 null（呼叫端當成沒有賽季，稍後再試）
      for (let k = 0; k < 2; k++) {
        const gen = _rkSeasonGen;
        const t0 = Date.now();
        let se;
        if (t0 - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > t0)) se = _rkSeasonCache.season;
        else {
          if (!_rkSeasonInFlight) {
            // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取
            const p = (async () => { const x = await _rkCurrentSeason(Date.now()); if (x !== undefined && gen === _rkSeasonGen) _rkSeasonCache = { at: Date.now(), season: x }; return x; })();
            _rkSeasonInFlight = p;
            p.then(() => { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; }, () => { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; });
          }
          se = await _rkSeasonInFlight;
        }
        if (gen === _rkSeasonGen) return se === undefined ? undefined : _rkSeasonLive(se, Date.now());
      }
      return null;
    }
    /**
     * ⭐v1.95 等待之後的設定＋賽季（排隊、輪詢、接受、建房共用同一個判準）：等待期間 admin 改了設定或賽季（代次變了，含提早結束、改名）
     *   ⇒ 重讀；回傳時兩者都對應「回傳當下」的代次，呼叫端從拿到結果到入列／寫入之間不可再有等待。
     *   se 是等待前讀到的賽季（undefined＝讀取失敗），sg／cg 是讀它們時的代次。仍在變動 ⇒ null（呼叫端回 503 請重試）。
     */
    async function _rkCtxAfterWait(cfg, cg, se, sg) {
      for (let k = 0; k < 3; k++) {
        if (cg === _rkCfgGen && sg === _rkSeasonGen) return { cfg, season: se ? _rkSeasonLive(se, Date.now()) : se };
        cg = _rkCfgGen; sg = _rkSeasonGen;
        cfg = await _rkGetConfig();
        se = await _rkSeasonCached();
      }
      return null;
    }
    /** ⭐v1.92 定級判準只有這一份（狀態頁、排隊、結算共用）：本季計分場數 < 定級場數。 */
    const _rkIsPlacement = (cfg, games) => (Number(games) || 0) < cfg.placementGames;
    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;
    /** 同組對手每日計數的鍵（當成 Mongo 欄位名 ⇒ 不可含「.」「$」）。⭐v1.93 抽成一份，admin 處置衝突共用。 */
    const _rkPairKey = (emails) => [...emails].sort().join('|').replace(/%/g, '%25').replace(/\./g, '%2E').replace(/\$/g, '%24');
    /** 台北日期字串 YYYY-MM-DD（每日上限用；resetHour 點之前算前一天）。 */
    const _rkDayKey = (ms, resetHour) => new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000).toISOString().slice(0, 10);
    function _rkNewPlayer(season, email, nowMs) {
      return { _id: _rkPlayerId(season._id, email), seasonId: season._id, email, rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol,
        games: 0, wins: 0, losses: 0, peakTier: -1, peakRating: null, createdAt: nowMs, lastPlayedAt: null, ver: 0, lastMatch: null };
    }
    /** 本季已解鎖的外框（依本季最高階級；定級完成才算）。keepPrev 開啟時，加上上一季最高階級的外框。 */
    function _rkUnlockedFrames(cfg, curPlayer, prevPlayer) {
      const out = new Set();
      const add = (peak) => { if (Number.isInteger(peak)) for (let i = 0; i <= peak && i < cfg.tiers.length; i++) if (cfg.tiers[i].frame) out.add(cfg.tiers[i].frame); };
      if (curPlayer) add(curPlayer.peakTier);
      if (cfg.keepPrevSeasonFrames && prevPlayer) add(prevPlayer.peakTier);
      return [...out];
    }
    /**
     * ⭐v1.92 套用一場積分賽結果：可續做的記帳流程（不依賴 MongoDB 交易——正式站是否為副本集無法確認）。
     *   ① 先確保雙方玩家資料存在（upsert，ver 從 0 起算），讀出快照。
     *   ② 依快照算好雙方「完整的新值」（分數、場數、勝敗、每日／同組計數、最高階級），連同快照的 ver 寫進
     *      rankedMatches（status:'pending'，以配對 id 為 _id ⇒ 同一場只會有一份計畫；撞 duplicate key 就讀回同一份計畫續做）。
     *   ③ 逐方套用：updateOne({ _id, ver: 快照 ver }, { $set: 新值＋ver+1＋lastMatch }) —— 版本比對成功才寫，
     *      所以重試不會重複套用，也不會拿舊快照蓋掉別場的結果；比對失敗時若 lastMatch 已是本場 ⇒ 視為已套用。
     *      其他場先改了這位玩家（理論上不會：同一人同時只能有一場進行中）⇒ status:'conflict'，交給 admin。
     *   ④ 雙方都套用後才把比賽標成 scored／unscored、配對標成 done。中途任何一步失敗 ⇒ 下次回報或排隊補算時從斷點續做。
     *   回傳 { ok, already, scored, blockReason, before, after, status }。
     */
    async function _rkApplyResult(pairing, winnerIdx, meta, cfg, nowMs) {
      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });
      if (existing) return _rkResumeMatch(existing, nowMs, true);
      const season = await db.collection(RK_SEASON_COLL).findOne({ _id: pairing.seasonId });
      if (!season) return { ok: false, error: '找不到賽季' };
      const day = _rkDayKey(nowMs, cfg.dayResetHour);
      const emails = [pairing.a.email, pairing.b.email];
      const pids = emails.map((e) => _rkPlayerId(season._id, e));
      for (let i = 0; i < 2; i++) {
        const { _id, ...init } = _rkNewPlayer(season, emails[i], nowMs);
        await db.collection(RK_PLAYER_COLL).updateOne({ _id }, { $setOnInsert: init }, { upsert: true });
      }
      const docs = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: pids } }).toArray();
      // 既有資料以新玩家預設為底合併；分數欄位不是有限數一律回到初始值，避免 NaN 擴散
      const players = pids.map((id, i) => {
        const base = _rkNewPlayer(season, emails[i], nowMs);
        const d = docs.find((x) => x._id === id);
        const p = d ? { ...base, ...d } : base;
        if (![p.rating, p.rd, p.vol].every(Number.isFinite)) { p.rating = RK_INIT.rating; p.rd = RK_INIT.rd; p.vol = RK_INIT.vol; }
        p._fromVer = d && Number.isInteger(d.ver) ? d.ver : null;   // null ⇒ 舊資料沒有 ver 欄位（Mongo 的 { ver: null } 也比得到「欄位不存在」）
        return p;
      });
      const pairKey = _rkPairKey(emails);
      const _rkDayN = (p) => (p.daily && p.daily.day === day ? p.daily.n : 0);
      const _rkPairN = (p) => (p.daily && p.daily.day === day && p.daily.pairs ? (p.daily.pairs[pairKey] || 0) : 0);
      let blockReason = meta.blockReason || '';
      if (!blockReason && (_rkDayN(players[0]) >= cfg.dailyScoredCap || _rkDayN(players[1]) >= cfg.dailyScoredCap)) blockReason = 'daily-cap';
      if (!blockReason && _rkPairN(players[0]) >= cfg.pairDailyScoredCap) blockReason = 'pair-cap';
      const scored = !blockReason && meta.reviewHold !== true;
      const before = players.map((p) => ({ rating: p.rating, rd: p.rd, vol: p.vol, tier: _rkTierIndex(cfg, p.rating) }));
      let after = before;
      if (scored) {
        after = [
          _rkGlicko2(players[0], players[1], winnerIdx === 0 ? 1 : 0),
          _rkGlicko2(players[1], players[0], winnerIdx === 1 ? 1 : 0),
        ].map((x) => ({ ...x, tier: _rkTierIndex(cfg, x.rating) }));
      }
      // 雙方的「完整新值」（絕對值，不用 $inc ⇒ 重放也不會多加）
      const plan = players.map((p, i) => {
        const set = { lastPlayedAt: nowMs, lastMatch: pairing._id, ver: (p._fromVer || 0) + 1 };
        if (scored) {
          const gamesAfter = (p.games || 0) + 1;
          Object.assign(set, { rating: after[i].rating, rd: after[i].rd, vol: after[i].vol, games: gamesAfter,
            wins: (p.wins || 0) + (i === winnerIdx ? 1 : 0), losses: (p.losses || 0) + (i === winnerIdx ? 0 : 1) });
          const sameDay = p.daily && p.daily.day === day;
          const pairs = sameDay && p.daily.pairs ? { ...p.daily.pairs } : {};
          pairs[pairKey] = (pairs[pairKey] || 0) + 1;
          set.daily = { day, n: (sameDay ? p.daily.n : 0) + 1, pairs };
          if (!_rkIsPlacement(cfg, gamesAfter)) {
            const t = after[i].tier;
            set.peakTier = !Number.isInteger(p.peakTier) || t > p.peakTier ? t : p.peakTier;
            set.peakRating = p.peakRating == null || after[i].rating > p.peakRating ? after[i].rating : p.peakRating;
          }
        }
        // ⭐v1.93 prev：套用前的快照（admin 處置衝突時用來精確退回；其他欄位一律以增量處理）
        const prev = { rating: p.rating, rd: p.rd, vol: p.vol, games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0,
          peakTier: Number.isInteger(p.peakTier) ? p.peakTier : -1, peakRating: p.peakRating == null ? null : p.peakRating };
        return { pid: pids[i], fromVer: p._fromVer, set, prev };
      });
      const matchDoc = {
        _id: pairing._id, seasonId: season._id, roomCode: pairing.roomCode, gameId: meta.gameId || null,
        a: emails[0], b: emails[1], winner: winnerIdx, winReason: meta.winReason || '', finalTurn: meta.finalTurn || null,
        scored, blockReason: blockReason || null, held: meta.reviewHold === true,
        status: 'pending', plan, appliedA: false, appliedB: false,
        before, after, reportedBy: meta.reportedBy || null, createdAt: nowMs, voided: false,
      };
      try { await db.collection(RK_MATCH_COLL).insertOne(matchDoc); }
      catch (e) {
        if (!(e && e.code === 11000)) throw e;
        // 另一個請求同時建好計畫 ⇒ 用那一份續做（只會套用一次）
        const other = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });
        return _rkResumeMatch(other, nowMs, true);
      }
      return _rkResumeMatch(matchDoc, nowMs, false);
    }
    const RK_MATCH_FINAL = ['scored', 'unscored', 'conflict', 'reverted', 'released'];
    /** ⭐v1.95 還沒結束的配對：playing（對戰中）、settling（已接受終局依據、記帳中，不能再作廢）。 */
    const RK_PAIR_LIVE = ['playing', 'settling'];
    /** 這場兩位玩家的 rankedPlayers _id（新格式取計畫；舊格式由賽季＋email 推）。 */
    const _rkMatchPids = (m) => (Array.isArray(m.plan) ? m.plan.map((x) => x.pid) : [_rkPlayerId(m.seasonId, m.a), _rkPlayerId(m.seasonId, m.b)]);
    /** ⭐v1.93 對局紀錄標成積分賽（⭐v1.94 起只供之後的統計用，不用於資格）：以對局 id（matchRecords 的 _id，有索引）標記；紀錄還沒寫進來就不動（由 /api/match-result 依房號標）。 */
    async function _rkMarkRecord(gameId) {
      if (typeof gameId !== 'string' || !gameId) return false;
      const r = await db.collection('matchRecords').updateOne({ _id: gameId }, { $set: { ranked: true } });
      return !!(r && r.matchedCount);
    }
    /**
     * ⭐v1.93 比賽已到終態 ⇒ 補齊其餘終態（全部冪等，任何一步失敗都可以重來）：
     *   ・衝突：雙方玩家資料加上「保留」標記（處置完成前不能排下一場、不上公開榜）＋配對標 conflict。
     *   ・已計分／不計分：配對標 done。
     *   ・對局紀錄標成積分賽（只成功一次後就記在比賽上，之後不再寫）。
     */
    async function _rkSealMatch(m, nowMs) {
      if (m.status === 'conflict') {
        for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });
        // ⭐ 補標期間 admin 可能已經處置完（解除了保留）⇒ 重讀；已不是 conflict 就把剛補的保留撤掉（不留下永久保留）
        const now = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id }, { projection: { status: 1, resolveAction: 1 } });
        if (now && now.status !== 'conflict') { Object.assign(m, now); return _rkSealMatch(m, nowMs); }
        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: RK_PAIR_LIVE } }, { $set: { status: 'conflict', doneAt: nowMs } });
      } else {
        // 已計分／不計分 ⇒ done；admin 撤銷或只解除保留 ⇒ void。配對可能停在 playing 或 conflict（處置中途中斷）。
        const fin = (m.status === 'reverted' || m.status === 'released')
          ? { status: 'void', voidReason: m.status === 'reverted' ? 'admin-reverted' : 'admin-released', doneAt: nowMs }
          : { status: 'done', doneAt: nowMs };
        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { $set: fin });
        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）
        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id } });
      }
      if (m.gameId && m.recMarked !== true && (await _rkMarkRecord(m.gameId))) {
        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { recMarked: true } });
        m.recMarked = true;
      }
    }
    /** ⭐v1.95 比賽在這個請求等待期間已被別的請求（另一次回報、admin 處置）寫成終態 ⇒ 重讀，照最新的終態補齊收尾。 */
    async function _rkReloadFinal(m, nowMs) {
      const fresh = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id });
      if (!fresh) throw new Error('找不到比賽紀錄');
      for (const k of Object.keys(m)) if (!(k in fresh)) delete m[k];
      Object.assign(m, fresh);
      if (!RK_MATCH_FINAL.includes(m.status)) throw new Error('比賽狀態更新失敗');
      await _rkSealMatch(m, nowMs);
    }
    /**
     * 衝突：⭐v1.95 先以條件更新寫比賽終態（只有還沒到終態才寫；admin 已處置、或別的請求已寫成終態 ⇒ 不覆寫，改照最新狀態收尾），
     *   再由收尾補雙方「保留」與配對（中途失敗時，重試會從終態分支補齊；補保留後會重讀，已處置就撤回）。
     */
    async function _rkMarkConflict(m, side, nowMs) {
      const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });
      if (!r || !r.matchedCount) return _rkReloadFinal(m, nowMs);
      m.status = 'conflict'; m.conflictAt = nowMs; m.conflictSide = side;
      console.warn('[ranked] settle conflict:', m._id, side);
      await _rkSealMatch(m, nowMs);
    }
    /** 依 rankedMatches 的計畫逐方套用（冪等、可從斷點續做）。 */
    async function _rkResumeMatch(m, nowMs, already) {
      if (!m) return { ok: false, error: '找不到比賽紀錄' };
      const out = () => ({ ok: true, already, scored: !!m.scored, blockReason: m.blockReason || null, before: m.before, after: m.after, status: m.status });
      // ⭐v1.93 終態也要補齊配對終態（上一次可能在寫配對前中斷）
      if (RK_MATCH_FINAL.includes(m.status)) { await _rkSealMatch(m, nowMs); return out(); }
      if (!Array.isArray(m.plan)) {
        // v6.692／v6.693 的舊格式（沒有計畫）：雙方寫完才有 applied:true ⇒ 視為完成；否則無法安全續做 ⇒ conflict 交給 admin
        if (m.applied === true) {
          const st = m.scored ? 'scored' : 'unscored';
          const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: st } });
          if (!r || !r.matchedCount) await _rkReloadFinal(m, nowMs);
          else { m.status = st; await _rkSealMatch(m, nowMs); }
        } else await _rkMarkConflict(m, -1, nowMs);
        return out();
      }
      for (let i = 0; i < 2; i++) {
        const flag = i === 0 ? 'appliedA' : 'appliedB';
        if (m[flag]) continue;
        const pl = m.plan[i];
        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set });
        if (!r || !r.matchedCount) {
          const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid }, { projection: { lastMatch: 1, ver: 1 } });
          if (!cur || cur.lastMatch !== m._id) {
            // ⭐v1.93 可能是另一個請求（回報與補算同時）已經把這場套用完：重讀比賽，以最新狀態為準
            const fresh = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id });
            if (fresh && (fresh[flag] === true || RK_MATCH_FINAL.includes(fresh.status))) {
              Object.assign(m, fresh);
              if (RK_MATCH_FINAL.includes(m.status)) { await _rkSealMatch(m, nowMs); return out(); }
              continue;
            }
            await _rkMarkConflict(m, i, nowMs);
            return out();
          }
        }
        // ⭐v1.95 條件更新：比賽已被寫成終態（例如 admin 已處置）⇒ 不再動旗標，照最新終態收尾
        const fr = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { [flag]: true } });
        if (!fr || !fr.matchedCount) { await _rkReloadFinal(m, nowMs); return out(); }
        m[flag] = true;
      }
      const finalStatus = m.scored ? 'scored' : 'unscored';
      const fs = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: finalStatus, settledAt: nowMs } });
      if (!fs || !fs.matchedCount) { await _rkReloadFinal(m, nowMs); return out(); }
      m.status = finalStatus;
      await _rkSealMatch(m, nowMs);
      return out();
    }
    /**
     * ⭐v1.93 admin 處置衝突：finish＝把沒套用的一方補上；revert＝把已套用的一方退回。
     *   一律以「這場的增量」套在玩家目前的值上（中間若有別場已完成，保留那些結果）；
     *   玩家資料自這場之後沒有變動（ver 剛好接得上）時，rd／vol／最高階級用計畫或快照的精確值。
     *   每一方套用時寫入 resolveMark ⇒ 中途失敗重來不會套兩次。全部完成才解除雙方的保留標記。
     */
    async function _rkResolveConflict(m, action, cfg, nowMs, by) {
      if (!m) return { ok: false, error: '找不到比賽' };
      // 同一動作之前已完成（或中途中斷在收尾）⇒ 重跑收尾（配對終態＋解除保留），冪等
      if (m.status !== 'conflict') {
        if (m.resolveAction === action) { await _rkSealMatch(m, nowMs); return { ok: true, status: m.status, ...(m.resolveInexact && Object.keys(m.resolveInexact).length ? { inexact: m.resolveInexact } : {}) }; }
        return { ok: false, error: '這場不是待處置的衝突' };
      }
      if (action !== 'release' && !Array.isArray(m.plan)) return { ok: false, error: '舊格式紀錄沒有計畫，無法自動補算或撤銷；請用「只解除保留」' };
      // ⭐ 處置中鎖：寫入 resolving＝動作；另一種動作進行中（或中斷後留下）⇒ 拒絕，避免 finish／revert 交錯造成錯誤計分
      //   release（只解除保留、不動分數）不受鎖限制：補算／撤銷因永久性錯誤卡住時，仍有出口
      const lk = await db.collection(RK_MATCH_COLL).updateOne(action === 'release' ? { _id: m._id, status: 'conflict' } : { _id: m._id, status: 'conflict', resolving: { $in: [null, action] } }, { $set: { resolving: action } });
      if (!lk || !lk.matchedCount) return { ok: false, error: '這場已有另一種處置在進行（' + (m.resolving || '?') + '），請用同一個動作重試' };
      if (action === 'release') {
        // 只解除保留、這場不計分；不動任何人的分數（舊格式紀錄沒有計畫時唯一的出口；需要補分請另外手動處理）
        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status: 'released', resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action } });
        m.status = 'released'; m.resolveAction = action;
        await _rkSealMatch(m, nowMs);
        return { ok: true, status: 'released' };
      }
      const want = action === 'finish';
      const inexact = {};   // ⭐v1.95 用增量套用、沒辦法用計畫精確值的欄位（玩家在這場之後有別場結果）
      for (let i = 0; i < 2; i++) {
        const flag = i === 0 ? 'appliedA' : 'appliedB';
        if (!!m[flag] === want) continue;
        const pl = m.plan[i];
        const mark = m._id + '|' + i + '|' + action;
        const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid });
        if (!cur) return { ok: false, error: '找不到玩家資料：' + pl.pid };
        // 已套用：這次處置寫過（resolveMark），或補上時這場本來就已套用（lastMatch 是本場、且不是撤銷過的）
        const done = cur.resolveMark === mark || (want && cur.lastMatch === m._id && cur.resolveMark !== m._id + '|' + i + '|revert');
        // ⭐v1.95 補上時玩家資料自這場的快照之後完全沒變（ver 與計畫的起點相同）⇒ 直接套用整份計畫（分數、RD、波動率、勝敗、每日計數、最高階級都是精確值）
        const curVer = Number.isInteger(cur.ver) ? cur.ver : null;
        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {
          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, { $set: { ...pl.set, resolveMark: mark } });
          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };
        } else if (!done) {
          const sg = want ? 1 : -1;
          const prev = pl.prev || null;
          const ver = Number.isInteger(cur.ver) ? cur.ver : 0;
          const set = { ver: ver + 1, resolveMark: mark };
          if (m.scored && pl.set && Number.isFinite(pl.set.rating)) {
            const before = m.before && m.before[i] ? m.before[i] : (prev || {});
            const dR = pl.set.rating - (Number(before.rating) || 0);
            const exactRevert = !want && cur.lastMatch === m._id && cur.ver === (pl.fromVer || 0) + 1 && !!prev;
            set.rating = Math.round(((Number(cur.rating) || 0) + sg * dR) * 100) / 100;
            set.games = Math.max(0, (cur.games || 0) + sg);
            const w = m.winner === i ? 1 : 0;
            set.wins = Math.max(0, (cur.wins || 0) + sg * w);
            set.losses = Math.max(0, (cur.losses || 0) + sg * (1 - w));
            const d = pl.set.daily;
            const pk = _rkPairKey([m.a, m.b]);
            if (d && cur.daily && cur.daily.day === d.day) {
              const pairs = { ...(cur.daily.pairs || {}) };
              pairs[pk] = Math.max(0, (pairs[pk] || 0) + sg);
              set.daily = { day: d.day, n: Math.max(0, (cur.daily.n || 0) + sg), pairs };
            } else if (d && want && (!cur.daily || String(cur.daily.day) < d.day)) {
              set.daily = { day: d.day, n: 1, pairs: { [pk]: 1 } };   // 補上時玩家當天還沒有計數 ⇒ 從這場開始算
            }
            if (exactRevert) { set.rd = prev.rd; set.vol = prev.vol; set.peakTier = prev.peakTier; set.peakRating = prev.peakRating; }
            else inexact[i === 0 ? 'a' : 'b'] = ['rd', 'vol', 'peakTier', 'peakRating'];   // 增量套用：分數、場數、勝敗、每日計數是精確的；這幾欄只能近似
            if (want && !_rkIsPlacement(cfg, set.games)) {
              const t = _rkTierIndex(cfg, set.rating);
              set.peakTier = !Number.isInteger(cur.peakTier) || t > cur.peakTier ? t : cur.peakTier;
              set.peakRating = cur.peakRating == null || set.rating > cur.peakRating ? set.rating : cur.peakRating;
            }
          }
          if (want) { set.lastMatch = m._id; set.lastPlayedAt = nowMs; }
          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: set });
          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };
        }
        // 非精確欄位跟著這一方的旗標一起寫進比賽（中途中斷重來時，已套用的那一方不會再算一次，紀錄仍留著）
        const side = i === 0 ? 'a' : 'b';
        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: want, ...(inexact[side] ? { ['resolveInexact.' + side]: inexact[side] } : {}) } });
        m[flag] = want;
        if (inexact[side]) m.resolveInexact = { ...(m.resolveInexact || {}), [side]: inexact[side] };
      }
      const status = want ? (m.scored ? 'scored' : 'unscored') : 'reverted';
      const allInexact = m.resolveInexact && typeof m.resolveInexact === 'object' ? m.resolveInexact : {};
      const hasInexact = Object.keys(allInexact).length > 0;
      const fw = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status, resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action, ...(want ? {} : { voided: true }) } });
      if (!fw || !fw.matchedCount) { const now2 = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id }); if (!now2 || now2.resolveAction !== action) return { ok: false, error: '這場已被另一個處置完成' }; Object.assign(m, now2); }
      else { m.status = status; m.resolveAction = action; }
      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）
      return { ok: true, status: m.status, ...(hasInexact ? { inexact: allInexact } : {}) };
    }
    /** ⭐v1.93 玩家是否因衝突被保留（不能排隊；C 版公開榜單也必須濾掉）。判準只有這一份。 */
    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);
    /**
     * 驗證房間終局並決定勝方（不信任 client 的勝負欄位，只讀房間）。
     *   ⇒ { winnerIdx(相對 pairing.a/b), winReason, finalTurn, gameId, blockReason } 或 { error }
     */
    function _rkJudgeRoom(pairing, room) {
      if (!room || room.status !== 'ended') return { error: '對局還沒結束' };
      // ⭐v1.92 房間實例：房號可能被重用 ⇒ 建立時間必須是房主回報房號時記下的那一間
      if (pairing.roomCreatedAt != null && room.createdAt !== pairing.roomCreatedAt) return { error: '房間已不是這場配對的房間', code: 'room-changed' };
      // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：不以同房號的最新快照補認
      if (pairing.roomCreatedAt == null || room.createdAt == null) return { error: '房間實例資料不足', code: 'room-instance-missing' };
      const st = room.gameState;
      if (!st || st.phase !== 'game-over' || (st.winner !== 0 && st.winner !== 1)) return { error: '對局還沒結束' };
      const seats = Array.isArray(room.seats) ? room.seats : [];
      const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);
      if (!s0 || !s1 || s0 === s1) return { error: '房間座位與配對不符' };
      // 同 verifyProfileMatchWinner：兩個座位必須是不同的連線身分（Oracle 房間座位 uid，不是 Firebase uid）
      if (!seats[0].uid || !seats[1].uid || seats[0].uid === seats[1].uid) return { error: '房間座位與配對不符' };
      const set = new Set([pairing.a.email, pairing.b.email]);
      if (!set.has(s0) || !set.has(s1)) return { error: '房間座位與配對不符' };
      // ⭐v1.92 首局綁定：開局時（/api/ranked/bind）記下的對局 id 與座位 email（依座位順序）⇒ 必須是同一局、同一組座位。
      //   座位只比 email（Firebase 驗證過）：對戰中認回座位（/api/my-room/reclaim-seat）會換成新的連線 uid，不能拿 uid 比。
      //   email 存成陣列，不當 Mongo 欄位名（含「.」）。
      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };
      if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return { error: '房間座位與配對不符', code: 'seat-changed' };
      const winnerEmail = st.winner === 0 ? s0 : s1;
      const winnerIdx = winnerEmail === pairing.a.email ? 0 : 1;
      const winReason = typeof st.winReason === 'string' ? st.winReason.slice(0, 200) : '';
      const finalTurn = Number.isInteger(st.turn) ? st.turn : null;
      // ⭐v1.92「有沒有真的開局」看引擎的 setupDone（雙方都完成開局準備）；準備階段的回合數本來就是 1，不能用 turn 判斷。
      //   第 2 回合以前的「無回應」判負不計分（沿用 verifyProfileMatchWinner）。
      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true;
      let blockReason = '';
      if (!started) blockReason = 'not-started';
      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分
      else if (!pairing.gameId) blockReason = 'unbound';
      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';
      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };
    }
    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1,
      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };
    const RK_LOBBY_GIVEUP_MS = 10 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢
    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢
    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */
    async function _rkVoidPairing(p, reason, nowMs, room) {
      // ⭐v1.93 記下作廢當下房間裡的對局 id（recGameId）：沒綁定、作廢的積分賽房對局也不算一般對戰
      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;
      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });
      if (!r || !r.matchedCount) return null;
      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }
      _rkRoomsDone(p.roomCode, nowMs, p._id);
      _rkVoidPending.delete(p._id);
      return { state: 'void', reason };
    }
    /**
     * ⭐v1.92 唯一的結算入口（回報與排隊前補算共用）。
     *   ⇒ { state: 'final', match } 已計分或不計分；{ state: 'void', reason } 作廢；{ state: 'playing' } 對局仍在進行（依實際活動判斷）。
     *   DB 失敗會丟出（呼叫端回 5xx，下次從斷點續做）。
     *   ⭐v1.95 結算與作廢只有一個有效結果：讀到終局後，先以條件更新把配對從 playing 改成 settling 並寫入「已接受的終局依據」
     *   （勝方、對局 id、結束原因…）；作廢只認 playing ⇒ 兩者互斥。之後的回報、排隊補算、重試、重啟都照這份依據續做。
     */
    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {
      let waited = null;
      for (let k = 0; k < 8; k++) {
        if (!p) return { state: 'void', reason: 'missing' };
        // ⭐v1.93 衝突的配對也走續做（終態分支會補齊雙方的保留標記）；⭐v1.95 作廢的配對也先查（admin 撤銷／解除保留後的收尾）
        const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });
        if (existing) {
          const r = await _rkResumeMatch(existing, nowMs, true);
          if (!r.ok) throw new Error(r.error || '續做結算失敗');
          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };
        }
        if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };
        if (p.status === 'settling') {
          // ⭐v1.96 記帳前先標 applying（之後首局鎖定不能再改寫依據），再讀最新的依據（鎖定可能剛把 unbound 改成有首局）
          if (p.applying !== true) {
            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });
            p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });
            continue;
          }
          const v = p.verdict;
          if (!v || (v.winnerIdx !== 0 && v.winnerIdx !== 1)) throw new Error('結算依據不完整');
          const r = await _rkApplyResult(p, v.winnerIdx, v.meta && typeof v.meta === 'object' ? v.meta : {}, cfg, Number(v.at) || nowMs);
          if (!r.ok) throw new Error(r.error || '結算失敗');
          _rkRoomsDone(p.roomCode, nowMs, p._id);
          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };
        }
        if (p.status !== 'playing') return { state: 'final', match: null };
        // ⭐v1.96 結果不明而被取消的配對（建房寫入後回應與確認都失敗，接著逾時／停用／取消）：從沒交付給對手 ⇒ 作廢（不會作廢已交付開打的局）
        if (_rkVoidPending.has(p._id)) {
          const v = await _rkVoidPairing(p, 'cancelled', nowMs);
          if (v) return v;
          p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });
          continue;
        }
        // ⭐v1.96 這場配對還沒鎖定首局：①鎖定正在進行（房間寫入掛勾或前端登記）⇒ 先等它（每個鎖定只等一次）；
        //   ②掛勾看到了開局證據但鎖定寫入失敗 ⇒ 用它留下的證據自己再鎖一次（失敗就丟出，回 5xx 讓回報重試；不判 unbound）
        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;
        if (le && le.lockP && le.lockP !== waited) { waited = le.lockP; await le.lockP; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }
        if (le && le.lockFail) {
          const ev = le.lockFail;
          await _rkLockFirstGame(p._id, p.roomCreatedAt, ev, nowMs, 'server-retry');
          if (le.lockFail === ev) le.lockFail = null;
          p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });
          continue;
        }
        const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });
        const sameRoom = !!room && (p.roomCreatedAt == null || room.createdAt === p.roomCreatedAt);
        let voided;
        if (sameRoom && room.status === 'ended') {
          const j = _rkJudgeRoom(p, room);
          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);
          else if (!p.gameId && le && le.lockP && le.lockP !== waited) continue;   // ⭐v1.96 判定途中有新的鎖定開始 ⇒ 先回去等它
          else {
            const verdict = { winnerIdx: j.winnerIdx, meta: { ...j, reportedBy: reportedBy || 'auto' }, at: nowMs };
            // ⭐v1.96 條件也核對首局 id：判定時拿的是舊快照（期間首局剛鎖定）⇒ 條件不成立、重讀後用最新的首局重新判定（不會寫入錯的 unbound）
            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });
            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }
            voided = null;   // 別的請求先作廢、先接受了終局，或首局剛鎖定 ⇒ 重讀
          }
        } else if (!sameRoom) voided = await _rkVoidPairing(p, 'room-gone', nowMs);
        else if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) voided = await _rkVoidPairing(p, 'never-started', nowMs, room);
        else {
          const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;
          if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) voided = await _rkVoidPairing(p, 'stale', nowMs, room);
          else return { state: 'playing' };
        }
        if (voided) return voided;
        p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });
      }
      throw new Error('結算狀態持續變動，請稍後再試');
    }
    // ── ⭐v1.93 積分賽房名單（記憶體）──────────────────────────────────────────────
    //   房號 → { pid, roomCreatedAt, doneAt }；_rkBindWatch：還沒鎖定首局的積分賽房號。
    //   用途：①房間 PUT 寫入成功後，伺服器自己讀一次房間鎖定首局（不靠前端晚到的 /api/ranked/bind）；
    //         ②/api/match-result 把積分賽房的對局紀錄標成 ranked（供之後的統計分開）；③回報／登記先查名單，不在名單的房號不讀 DB。
    //   ⚠ 名單是空的（所有一般房、沒開過積分賽的每一間房）⇒ 兩處都只多一次 size 檢查，不讀 DB、不排計時器。
    //   名單在配對寫入時加入；重啟後第一次有人用積分賽的回報／登記／排隊時，從 DB 載入一次（rankedPairings 的 status 索引）。
    /** ⭐v1.93 積分賽完全停用（總開關關閉且測試名單空白）：輪詢／接受／回報房號／取消都不讀賽季、不查配對；回報／登記不載入名單。 */
    const _rkDisabled = (cfg) => !cfg || (!cfg.enabled && !(cfg.testers && cfg.testers.length));
    // ⭐v1.96 名單以「配對」為單位：同一個房號被重用時，新配對成為目前那一筆，舊配對掛在 prev（最多保留 3 筆）。
    //   收尾、移除待鎖定、在途回呼一律核對配對 id（房號相同也只動自己那一筆）；戰報分類逐筆比對（舊局晚到的戰報、新一般房都分得出來）。
    const _rkRooms = new Map();
    const _rkBindWatch = new Set();
    // ⭐v1.96 結果不明（寫入後才失敗、確認也失敗）而被取消的配對 id：之後任何一次積分賽請求（結算、建房、取消）都會再試著作廢它，直到成功
    const _rkVoidPending = new Set();
    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）
    const RK_ROOM_LIVE_MAX_MS = 3 * 3600 * 1000;  // 進行中最多當 3 小時的積分賽房（被放棄的配對不讓同房號的一般房被誤標、被多讀 DB）
    let _rkRoomsLoad = null, _rkRoomsReady = false;
    /** 這個房號底下屬於配對 pid 的那一筆（目前或較舊的）。 */
    function _rkRoomEntry(code, pid) {
      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.pid === pid) return e;
      return null;
    }
    /** 這一筆是否仍在保留期內（進行中最多 3 小時；結束後 30 分鐘）。 */
    const _rkEntryLive = (e, t) => !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);
    function _rkRoomsPut(p) {
      if (!p || !p.roomCode) return;
      const cur = _rkRooms.get(p.roomCode);
      const same = _rkRoomEntry(p.roomCode, p._id);
      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報
      const fields = { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(),
        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),
        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null };
      if (same) { Object.assign(same, fields); if (same !== cur) return; }   // 已有這一筆 ⇒ 原地更新；較舊的那一筆不影響目前的待鎖定
      else if (cur && cur.createdAt > fields.createdAt) {
        // 較舊的配對（載入順序晚到）⇒ 插在目前那一筆後面
        let tail = cur; while (tail.prev && tail.prev.createdAt > fields.createdAt) tail = tail.prev;
        tail.prev = { ...fields, prev: tail.prev || null };
        let n = 0; for (let x = cur; x; x = x.prev) if (++n >= 3) { x.prev = null; break; }
        return;
      } else {
        const e = { ...fields, prev: cur || null };
        let n = 0; for (let x = e; x; x = x.prev) if (++n >= 3) { x.prev = null; break; }
        _rkRooms.set(p.roomCode, e);
      }
      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);
      if (_rkRooms.size > 2000) {
        const t = Date.now();
        for (const [k, v] of _rkRooms) { let live = false; for (let x = v; x; x = x.prev) if (!x.doneAt || _rkEntryLive(x, t)) { live = true; break; } if (!live) _rkRooms.delete(k); }
      }
    }
    /** ⭐v1.96 這個房號底下、這個玩家參加的那一場配對（目前或較舊的；最新的優先）。 */
    function _rkRoomFor(code, email) {
      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.a === email || e.b === email) return e;
      return null;
    }
    /** 配對 pid 結束：只標它自己那一筆；它是目前那一筆才移出待鎖定（舊配對收尾不會動到同房號的新配對）。 */
    function _rkRoomsDone(code, nowMs, pid) {
      const cur = _rkRooms.get(code);
      const e = _rkRoomEntry(code, pid);
      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();
      if (e && e === cur) _rkBindWatch.delete(code);
    }
    /** 移出待鎖定：只有 pid 是這個房號目前那一筆時才動。 */
    function _rkWatchDrop(code, pid) {
      const cur = _rkRooms.get(code);
      if (cur && cur.pid === pid) _rkBindWatch.delete(code);
    }
    /** 這個房號是不是（仍在保留期內的）積分賽房（任何一筆）。 */
    function _rkIsRankedRoom(code) {
      if (!_rkRooms.size || typeof code !== 'string') return false;
      const t = Date.now();
      for (let e = _rkRooms.get(code); e; e = e.prev) if (_rkEntryLive(e, t)) return true;
      return false;
    }
    /**
     * ⭐v1.95 這筆對局紀錄是不是積分賽房的對局（/api/match-result 唯一判準）。只用戰報本來就做的那一次房間讀取（room），不另讀 DB：
     *   ・房號在名單上，且戰報讀到的房間就是某一筆配對記下的那一間（建立時間相同）⇒ 是；
     *   ・房號已被重用（建立時間不同）或房間已清掉 ⇒ 只有對局 id 等於那一筆配對鎖定的首局才算（晚到的正確積分戰報）；
     *   ・⭐v1.96 同房號有新舊兩筆配對時逐筆比對；不採信玩家端旗標。
     */
    function _rkRecordIsRanked(code, room, gameId) {
      if (!_rkIsRankedRoom(code)) return false;
      const t = Date.now();
      for (let e = _rkRooms.get(code); e; e = e.prev) {
        if (!_rkEntryLive(e, t)) continue;
        if (e.gameId && typeof gameId === 'string' && gameId === e.gameId) return true;
        if (room && room.createdAt != null && e.roomCreatedAt != null && room.createdAt === e.roomCreatedAt) return true;
      }
      return false;
    }
    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）
    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; }
    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */
    function _rkRoomsEnsure() {
      if (_rkRoomsReady) return Promise.resolve(true);
      if (!_rkRoomsLoad) {
        _rkRoomsLoad = (async () => {
          const cut = Date.now() - RK_ROOM_KEEP_MS;
          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1 } };
          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();
          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();
          for (const p of [...recent, ...live].sort((x, y) => (Number(x.createdAt) || 0) - (Number(y.createdAt) || 0))) _rkRoomsPut(p);
          _rkRoomsReady = true;
          return true;
        })().catch((e) => { console.warn('[ranked] rooms load failed:', e && e.message); _rkRoomsLoad = null; return false; });
      }
      return _rkRoomsLoad;
    }
    /**
     * ⭐v1.95 首局鎖定的開局證據（唯一判準：房間寫入掛勾用「寫入成功的內容」、/api/ranked/bind 用讀到的房間，兩邊共用）。
     *   座位是配對雙方（email 不同、連線 uid 都在且不同）、雙方完成開局準備、已離開換手牌等準備階段（對戰中或已分出勝負）、有對局 id。
     *   ⇒ { gameId, seatEmails } 或 { error }。房間實例（建立時間）由呼叫端各自比對。
     */
    function _rkStartEvidence(emails, room) {
      const st = (room && room.gameState) || {};
      const seats = room && Array.isArray(room.seats) ? room.seats : [];
      const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);
      const okSeats = s0 && s1 && s0 !== s1 && [s0, s1].every((e) => e === emails[0] || e === emails[1])
        && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;
      if (!okSeats) return { error: '房間座位與配對不符' };
      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && (st.phase === 'playing' || st.phase === 'game-over');
      if (!started || typeof st.id !== 'string' || !st.id) return { error: '對局還沒正式開始' };
      return { gameId: st.id.slice(0, 80), seatEmails: [s0, s1] };
    }
    /** ⭐v1.96 已鎖定首局時的不計分原因（同 _rkJudgeRoom 的後段：第 2 回合以前的無回應判負不計分）。 */
    const _rkBoundBlockReason = (meta) => (/無回應/.test(String(meta.winReason || '')) && (meta.finalTurn == null || meta.finalTurn < 2) ? 'early-idle' : '');
    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */
    async function _rkLockFirstGame(pid, roomCreatedAt, ev, nowMs, by) {
      await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'playing', gameId: null, roomCreatedAt },
        { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server' } });
      let cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1, applying: 1, verdict: 1 } });
      // ⭐v1.96 同一時間另一個請求已經接受了終局、但判成 unbound（它判定時首局還沒鎖上）：
      //   只要還沒開始記帳（applying）、而且依據裡的對局就是這一局 ⇒ 補上首局並改寫依據的 blockReason（條件寫入，與記帳互斥）
      const vm = cur && cur.verdict && cur.verdict.meta;
      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {
        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },
          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': _rkBoundBlockReason(vm) } });
        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });
      }
      if (cur && (cur.gameId || cur.status !== 'playing')) {
        // ⭐v1.96 只動這場配對自己那一筆（同房號的新配對照常待鎖定）
        _rkWatchDrop(cur.roomCode, pid);
        const e = cur.roomCode ? _rkRoomEntry(cur.roomCode, pid) : null;
        if (e && cur.gameId) e.gameId = cur.gameId;
      }
      return cur && cur.gameId ? cur.gameId : null;
    }
    /**
     * ⭐v1.93 首局鎖定（/api/ranked/bind 備援；重啟後掛勾名單還沒載入時靠它）。
     *   同一間房（建立時間相同；配對沒記建立時間 ⇒ 安全拒絕）＋開局證據（_rkStartEvidence）⇒ 鎖定。
     *   ⇒ { ok:true, gameId } 或 { ok:false, status, error }。
     */
    async function _rkBindFirstGame(p, nowMs, by) {
      if (p.gameId) { _rkWatchDrop(p.roomCode, p._id); return { ok: true, gameId: p.gameId }; }
      if (p.roomCreatedAt == null) return { ok: false, status: 409, error: '房間實例資料不足' };
      const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });
      // 房號已被重用（建立時間不同）⇒ 這間房不會再是這場配對 ⇒ 移出待鎖定（之後同房號的 PUT 不再讀 DB）
      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkWatchDrop(p.roomCode, p._id); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }
      const ev = _rkStartEvidence([p.a.email, p.b.email], room);
      if (ev.error) return { ok: false, status: 409, error: ev.error };
      const gid = await _rkLockFirstGame(p._id, p.roomCreatedAt, ev, nowMs, by);
      return gid ? { ok: true, gameId: gid } : { ok: false, status: 409, error: '開局登記失敗' };
    }
    /**
     * 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一配對同時只跑一個；寫入內容還沒開局就不讀 DB）。
     *   ⭐v1.95 開局證據直接取「這一次寫入成功的內容」（全量 PUT 的 data；差分 PUT 由差分中介層重組成同形的 data），
     *   不再事後重讀房間（重讀時可能已經打完，造成沒鎖到首局）。房間實例用寫入內容的建立時間比對；
     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。
     *   ⭐v1.96 看到開局證據的當下（任何等待之前）就把鎖定掛在那一筆配對上（e.lockP）：結算讀到還沒鎖定的配對時先等它，
     *   不會在鎖定途中把正常對局判成 unbound。在途回呼收尾時一律核對配對 id。
     */
    function _rkAfterRoomPut(code, body) {
      if (!_rkBindWatch.has(code)) return Promise.resolve();
      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）
      const d = body && body.data;
      const g = d && d.gameState;
      if (!g || typeof g !== 'object') return Promise.resolve();
      const sd = g.setupDone;
      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || (g.phase !== 'playing' && g.phase !== 'game-over')) return Promise.resolve();
      const e = _rkRooms.get(code);
      if (!e) { _rkBindWatch.delete(code); return Promise.resolve(); }
      if (e.lockP) return Promise.resolve();   // 這一筆配對已有鎖定在途
      // 被放棄太久的配對 ⇒ 不再為它讀 DB
      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return Promise.resolve(); }
      if (e.doneAt || e.roomCreatedAt == null || !e.a || !e.b) { _rkBindWatch.delete(code); return Promise.resolve(); }
      const ev = _rkStartEvidence([e.a, e.b], d);
      if (ev.error) return Promise.resolve();   // 座位還不對（換人、重連中）⇒ 等下一次寫入
      const job = (async () => {
        let ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;
        if (ca === undefined) {
          const r = await db.collection('rooms').findOne({ _id: code }, { projection: { createdAt: 1 } });
          ca = r ? r.createdAt : null;
        }
        // 房號已被重用（不是這場配對記下的那一間）⇒ 這場配對不再看這個房號
        if (ca !== e.roomCreatedAt) { if (ca != null) _rkWatchDrop(code, e.pid); return; }
        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');
        if (e.lockFail) e.lockFail = null;
      })().catch((err) => { e.lockFail = ev; console.warn('[ranked] server bind failed:', err && err.message); });   // ⭐v1.96 留下證據給結算重鎖
      e.lockP = job;
      return job.then(() => { if (e.lockP === job) e.lockP = null; });
    }
    // 掛在所有路由之前：只看 PUT /api/rooms/:code；名單空的時候第一行就放行（零成本）。在回應送出後才做事，絕不擋對戰。
    const _rkRoomPutMw = (req, res, next) => {
      if (_rkBindWatch.size === 0) return next();
      try {
        if (String((req && req.method) || '').toUpperCase() !== 'PUT') return next();
        const _url = String((req && (req.originalUrl || req.url)) || '');
        const _m = /^\/api\/rooms\/([^\/?]+)(?:\?|$)/.exec(_url);
        if (!_m) return next();
        const code = decodeURIComponent(_m[1]).toUpperCase();
        if (!_rkBindWatch.has(code)) return next();
        res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) _rkAfterRoomPut(code, req.body).catch(() => {}); });
      } catch (e) { /* 掛勾失敗不影響房間寫入 */ }
      return next();
    };
    app.use(_rkRoomPutMw);
    {
      // 搬到第一個路由之前（同 rooms-out 的寫法）；搬不動 ⇒ 掛勾不生效，首局改由 /api/ranked/bind 備援
      let _st = null;
      try { _st = (app._router && app._router.stack) || (app.router && app.router.stack) || null; } catch (e) { _st = null; }
      let _ok = false;
      if (Array.isArray(_st)) {
        const _mi = _st.map((l) => (l && l.handle)).lastIndexOf(_rkRoomPutMw);
        const _fr = _st.findIndex((l) => !!(l && l.route));
        if (_mi > 0 && _fr >= 0 && _fr < _mi) { _st.splice(_fr, 0, _st.splice(_mi, 1)[0]); _ok = true; }
      }
      console.log('[ranked] room-put bind hook (v1.93) hoisted=' + _ok);
    }
    const _rkReportBuckets = new Map();
    function _rkRate(key, max, winMs) {
      const now = Date.now();
      const arr = (_rkReportBuckets.get(key) || []).filter((t) => now - t < winMs);
      if (arr.length >= max) { _rkReportBuckets.set(key, arr); return false; }
      arr.push(now); _rkReportBuckets.set(key, arr);
      if (_rkReportBuckets.size > 5000) for (const k of _rkReportBuckets.keys()) { _rkReportBuckets.delete(k); if (_rkReportBuckets.size <= 4000) break; }
      return true;
    }

    // GET /api/ranked/status：玩家打開積分賽分頁時讀一次（不輪詢）
    app.get('/api/ranked/status', async (req, res) => {
      try {
        const now = Date.now();
        const cfg = await _rkGetConfig();
        // 總開關關閉、測試名單也是空的 ⇒ 不必驗身分，直接回不可見
        if (!cfg.enabled && !cfg.testers.length) return res.json({ rankedApi: 1, visible: false });
        let email = null;
        if (/^Bearer\s+/.test(String(req.headers.authorization || ''))) {
          const id = await tournIdentity(req);
          if (id && id.verified && id.email) email = _rkEmail(id.email);
        }
        const visible = _rkVisibleFor(cfg, email);
        if (!visible) return res.json({ rankedApi: 1, visible: false });
        const win = _rkWindowState(cfg, now);
        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次
        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });
        const season = await _rkSeasonCached(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB
        let me = null, frames = [];
        if (season && email) {
          const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, email) });
          if (p) me = { rating: Math.round(p.rating), games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0,
            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),
            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null, hold: _rkOnHold(p) };
          let prev = null;
          if (cfg.keepPrevSeasonFrames) {
            const ps = await db.collection(RK_SEASON_COLL).find({ startAt: { $lt: season.startAt } }, { projection: { _id: 1 } }).sort({ startAt: -1 }).limit(1).toArray();
            if (ps[0]) prev = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(ps[0]._id, email) }, { projection: { peakTier: 1 } });
          }
          frames = _rkUnlockedFrames(cfg, p, prev);
        }
        res.json({
          rankedApi: 1, visible: true, enabled: cfg.enabled, open: win.open, nextOpenAt: win.nextOpenAt,
          windows: cfg.windows,
          season: season ? { id: season._id, name: season.name, startAt: season.startAt, endAt: season.endAt } : null,
          tiers: cfg.tiers.map((t) => ({ name: t.name, min: t.min, frame: t.frame })),
          placementGames: cfg.placementGames,
          showOppTier: cfg.showOppTier, showOppRating: cfg.showOppRating, reportButton: cfg.reportButton,
          me, frames,
        });
      } catch (e) {
        console.warn('[ranked] status failed:', e && e.message);
        res.status(500).json({ rankedApi: 1, error: '讀取積分賽狀態失敗' });
      }
    });

    // POST /api/ranked/report：積分賽對局結束時，雙方 client 各送一次（同一場只計一次）
    app.post('/api/ranked/report', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!id || id.error || !id.verified || !id.email) return res.status(401).json({ rankedApi: 1, error: '請先登入帳號' });
        const email = _rkEmail(id.email);
        if (!_rkRate('rep:' + email, 20, 60000)) return res.status(429).json({ rankedApi: 1, error: '回報過於頻繁，請稍後再試' });
        const code = typeof (req.body && req.body.roomCode) === 'string' ? req.body.roomCode.trim().toUpperCase().slice(0, 12) : '';
        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });
        // ⭐v1.93 先查記憶體名單：不是積分賽房 ⇒ 不讀 DB；停用且這個行程從沒載入過名單 ⇒ 連名單都不載入（零配對查詢）
        //   ⭐v1.95 名單已載入時先查名單（不在名單 ⇒ 連設定都不讀）；依賴查詢在索引建好之後才執行
        if (_rkRoomsReady && !_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });
        const cfg = await _rkGetConfig();
        if (_rkDisabled(cfg) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });
        if (!(await _rqEnsureIndexes()) || !(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });
        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });
        // ⭐v1.96 名單上同房號的配對裡有這個人 ⇒ 直接用配對 id 查（主鍵，不排序；同房號被重用時也查得到自己那一場）
        const _re = _rkRoomFor(code, email);
        const pairing = _re ? await db.collection(RK_PAIR_COLL).findOne({ _id: _re.pid })
          : await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: [...RK_PAIR_LIVE, 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });
        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });
        if (pairing.a.email !== email && pairing.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });
        const st = await _rkSettlePairing(pairing, cfg, Date.now(), email);
        if (st.state === 'playing') return res.status(409).json({ rankedApi: 1, error: '對局還沒結束' });
        if (st.state === 'void') return res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkVoidView({ voidReason: st.reason }) });
        const m = st.match;
        // 雙方尚未都套用完成（不該發生：失敗會丟出）⇒ 不顯示已計分，請稍後重試。⭐v1.95 admin 撤銷／解除保留的終態也照常回結果（不計分）
        if (!m || !RK_MATCH_FINAL.includes(m.status)) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });
        res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkResultView(m, email) });
      } catch (e) {
        console.warn('[ranked] report failed:', e && e.message);
        res.status(500).json({ rankedApi: 1, error: '積分賽結果回報失敗' });
      }
    });
    // ⭐v1.92 POST /api/ranked/bind：積分賽對局「雙方完成開局」時，雙方 client 各送一次。
    //   伺服器讀房間確認：同一間房（建立時間）、座位是配對雙方、雙方都完成開局且已進入對戰 ⇒ 鎖定第一次正式開局的對局 id 與座位 email（依座位順序）。
    //   之後換局（重新開局、再來一局、返回房間後重開）的結果一律不計。每場最多 2 次請求。
    app.post('/api/ranked/bind', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!id || id.error || !id.verified || !id.email) return res.status(401).json({ rankedApi: 1, error: '請先登入帳號' });
        const email = _rkEmail(id.email);
        if (!_rkRate('bind:' + email, 30, 60000)) return res.status(429).json({ rankedApi: 1, error: '操作太頻繁，請稍後再試' });
        const code = typeof (req.body && req.body.roomCode) === 'string' ? req.body.roomCode.trim().toUpperCase().slice(0, 12) : '';
        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });
        // ⭐v1.93 主流程已由伺服器在房間 PUT 之後自己鎖定；這支只是備援（也負責重啟後載入名單）。不在名單 ⇒ 不讀 DB；
        //   停用且這個行程從沒載入過名單 ⇒ 不載入（零配對查詢）
        if (_rkRoomsReady && !_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });
        if (!_rkRoomsReady && _rkDisabled(await _rkGetConfig())) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });
        if (!(await _rqEnsureIndexes()) || !(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '積分賽開局登記暫時無法使用' });
        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });
        // ⭐v1.96 名單上有這個人的配對 ⇒ 用配對 id 查（主鍵）並核對仍在進行、房號相同；查不到才退回依房號查
        const _be = _rkRoomFor(code, email);
        // ⭐v1.96 前端登記也是鎖定：任何等待之前就掛上 lockP（結算讀到還沒鎖定的配對時會等它；同一份開局證據判準）
        let _release = null;
        if (_be && !_be.lockP) { const _gp = new Promise((r) => { _release = r; }); _be.lockP = _gp; _gp.then(() => { if (_be.lockP === _gp) _be.lockP = null; }); }
        try {
        let p = _be ? await db.collection(RK_PAIR_COLL).findOne({ _id: _be.pid }) : null;
        if (p && (p.status !== 'playing' || p.roomCode !== code)) p = null;
        if (!p && !_be) p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });
        if (!p) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });
        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });
        const b = await _rkBindFirstGame(p, Date.now(), 'client');
        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });
        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId });
        } finally { if (_release) _release(); }
      } catch (e) {
        console.warn('[ranked] bind failed:', e && e.message);
        res.status(500).json({ rankedApi: 1, error: '積分賽開局登記失敗' });
      }
    });
    /** 作廢配對的結算畫面（不計分）。 */
    function _rkVoidView(p) {
      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'
        : p.voidReason === 'game-changed' ? 'game-changed' : (p.voidReason === 'admin-reverted' || p.voidReason === 'admin-released') ? 'admin-reverted' : 'abandoned';
      return { scored: false, voided: false, blockReason: br, won: false,
        before: null, after: null, tierBefore: null, tierAfter: null, gameId: null };
    }
    /** 結算畫面用：以「我」的角度回傳這場的分數變化。gameId：計分的是哪一局（玩家端比對，避免「再來一局」誤顯示上一局的結果）。 */
    function _rkResultView(m, email) {
      const i = m.a === email ? 0 : 1;
      const b = m.before && m.before[i], a = m.after && m.after[i];
      const notScored = m.status === 'conflict' || m.status === 'reverted' || m.status === 'released';
      return { gameId: m.gameId || null, scored: !!m.scored && !notScored, voided: !!m.voided, blockReason: m.status === 'conflict' ? 'conflict' : notScored ? 'admin-reverted' : (m.blockReason || null), won: m.winner === i,
        before: b ? Math.round(b.rating) : null, after: a ? Math.round(a.rating) : null,
        tierBefore: b ? b.tier : null, tierAfter: a ? a.tier : null };
    }

    // ── admin：設定、賽季 ──
    /** admin 端點驗證（同一區塊的 player-profile admin 端點寫法：tournIdentity＋isTournAdmin；requireFirebaseAdmin 不在這個作用域）。 */
    async function _rkAdmin(req, res) {
      const id = await tournIdentity(req);
      if (!id || id.error || !id.verified) { res.status(401).json({ rankedApi: 1, error: (id && id.error) || '請先登入帳號' }); return null; }
      if (!isTournAdmin(id)) { res.status(403).json({ rankedApi: 1, error: '只有管理員可以管理積分賽' }); return null; }
      return id;
    }
    app.get('/api/admin/ranked/config', async (req, res) => {
      try {
        if (!(await _rkAdmin(req, res))) return;
        const cfg = await _rkGetConfig(true);
        res.json({ rankedApi: 1, ok: true, config: cfg, defaults: RK_DEFAULT_CONFIG, frameIds: RK_FRAME_IDS });
      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取積分賽設定失敗' }); }
    });
    app.post('/api/admin/ranked/config', async (req, res) => {
      try {
        const adm = await _rkAdmin(req, res); if (!adm) return;
        // 以現有設定為底合併（只送部分欄位不會把其他設定洗回預設），再整份夾制
        // 直接讀 DB（不走會吞錯誤的快取路徑）：讀失敗就回 500，絕不拿預設值合併後蓋掉既有設定
        let curDoc;
        try { curDoc = await db.collection(RK_CFG_COLL).findOne({ _id: 'main' }); }
        catch (e) { return res.status(500).json({ rankedApi: 1, error: '讀取現有積分賽設定失敗，未儲存' }); }
        const cur = _rkSanitizeConfig(curDoc && curDoc.config);
        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};
        const cfg = _rkSanitizeConfig({ ...cur, ...patch });
        await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' },
          { $set: { config: cfg, updatedAt: Date.now(), updatedBy: adm.email } }, { upsert: true });
        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;
        res.json({ rankedApi: 1, ok: true, config: cfg });
      } catch (e) { res.status(500).json({ rankedApi: 1, error: '儲存積分賽設定失敗' }); }
    });
    app.get('/api/admin/ranked/seasons', async (req, res) => {
      try {
        if (!(await _rkAdmin(req, res))) return;
        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96
        const list = await db.collection(RK_SEASON_COLL).find({}).sort({ startAt: -1 }).limit(50).toArray();
        res.json({ rankedApi: 1, ok: true, seasons: list, now: Date.now() });
      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取賽季失敗' }); }
    });
    let _rkSeasonBusy = false;
    app.post('/api/admin/ranked/seasons', async (req, res) => {
      if (!(await _rkAdmin(req, res))) return;
      if (_rkSeasonBusy) return res.status(409).json({ rankedApi: 1, error: '另一個賽季操作正在進行，請稍後再試' });
      _rkSeasonBusy = true;
      try {
        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96 重疊檢查走 startAt 索引
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        const now = Date.now();
        if (b.action === 'create') {
          const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '';
          const startAt = Number(b.startAt), endAt = Number(b.endAt);
          if (!name) return res.status(400).json({ rankedApi: 1, error: '請填賽季名稱' });
          if (!Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt <= startAt) return res.status(400).json({ rankedApi: 1, error: '賽季起訖時間不正確' });
          if (endAt <= now) return res.status(400).json({ rankedApi: 1, error: '結束時間已經過了' });
          const overlap = await db.collection(RK_SEASON_COLL).findOne({ startAt: { $lt: endAt }, endAt: { $gt: startAt }, endedEarly: { $ne: true } });
          if (overlap) return res.status(400).json({ rankedApi: 1, error: '和既有賽季「' + overlap.name + '」時間重疊' });
          const sid = 'rs_' + now.toString(36);
          // ⭐v1.93 賽季查詢都依 startAt 排序 ⇒ 建賽季時順便建索引（集合只有幾十筆；admin 操作才會走到）
          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }
          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });
          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;
          return res.json({ rankedApi: 1, ok: true, id: sid });
        }
        if (b.action === 'end') {
          const s = await db.collection(RK_SEASON_COLL).findOne({ _id: String(b.id || '') });
          if (!s) return res.status(404).json({ rankedApi: 1, error: '找不到賽季' });
          if (s.endAt <= now || s.endedEarly) return res.status(400).json({ rankedApi: 1, error: '這個賽季已經結束了' });
          await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id }, { $set: { endedEarly: true, endAt: Math.max(now, s.startAt) } });
          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;
          return res.json({ rankedApi: 1, ok: true });
        }
        if (b.action === 'rename') {
          const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '';
          if (!name) return res.status(400).json({ rankedApi: 1, error: '請填賽季名稱' });
          const r = await db.collection(RK_SEASON_COLL).updateOne({ _id: String(b.id || '') }, { $set: { name } });
          if (!r.matchedCount) return res.status(404).json({ rankedApi: 1, error: '找不到賽季' });
          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;   // ⭐v1.93 改名也清快取（狀態頁顯示新名稱）
          return res.json({ rankedApi: 1, ok: true });
        }
        res.status(400).json({ rankedApi: 1, error: '未知的操作' });
      } catch (e) {
        res.status(500).json({ rankedApi: 1, error: '賽季操作失敗' });
      } finally { _rkSeasonBusy = false; }
    });
    // ⭐v1.93 衝突處置：列出待處置的比賽（rankedMatches { status } 索引）；finish／revert 見 _rkResolveConflict
    app.get('/api/admin/ranked/conflicts', async (req, res) => {
      try {
        if (!(await _rkAdmin(req, res))) return;
        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96 走 rankedMatches.status 索引
        const list = await db.collection(RK_MATCH_COLL).find({ status: 'conflict' }, { projection: { plan: 0 } }).limit(100).toArray();
        res.json({ rankedApi: 1, ok: true, conflicts: list });
      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取衝突清單失敗' }); }
    });
    let _rkResolveBusy = false;
    app.post('/api/admin/ranked/conflicts', async (req, res) => {
      const adm = await _rkAdmin(req, res); if (!adm) return;
      if (_rkResolveBusy) return res.status(409).json({ rankedApi: 1, error: '另一個處置正在進行，請稍後再試' });
      _rkResolveBusy = true;
      try {
        const b = req.body && typeof req.body === 'object' ? req.body : {};
        if (b.action !== 'finish' && b.action !== 'revert' && b.action !== 'release') return res.status(400).json({ rankedApi: 1, error: '未知的操作' });
        const m = await db.collection(RK_MATCH_COLL).findOne({ _id: String(b.matchId || '') });
        if (!m) return res.status(404).json({ rankedApi: 1, error: '找不到比賽' });
        const r = await _rkResolveConflict(m, b.action, await _rkGetConfig(true), Date.now(), adm.email);
        if (!r.ok) return res.status(409).json({ rankedApi: 1, error: r.error });
        res.json({ rankedApi: 1, ok: true, status: r.status, ...(r.inexact ? { inexact: r.inexact } : {}) });
      } catch (e) {
        console.warn('[ranked] resolve failed:', e && e.message);
        res.status(500).json({ rankedApi: 1, error: '處置失敗（可重試，不會重複套用）' });
      } finally { _rkResolveBusy = false; }
    });
    // <<< v190-ranked
    // >>> v191-ranked-queue
    // ═══════════════════════════════════════════════════════════════════════════
    // ⭐v1.91（v6.693）積分賽 B 版：排隊、配對、建房。
    //   沿用 v185 休閒自動配對的流程與回應形狀（前端共用同一套建房／進房／自動準備），差別只有：
    //   ・資格：看得到積分賽（總開關或測試名單）、在開放時段、有進行中的賽季、沒有被禁賽（⭐v1.94 起不看一般對戰場數）、
    //     沒有尚未結算的積分賽對局、牌組通過標準賽檢查（同錦標賽報名 tournDeckIssue）。
    //   ・配對：分數差在範圍內（每等 15 秒放寬，有上限）；同 IP 不配（Cloudflare 的真實 IP，只放記憶體，不寫 DB）；
    //     封鎖名單不影響配對（站長 2026-12-06）。
    //   ・房主回報房號時才寫入 rankedPairings（status: 'playing'）＝伺服器記錄的正式配對，結果回報（A 版）只認這筆。
    //   負擔：佇列只在記憶體；查詢狀態不讀 DB。只有「加入」讀資料（設定、賽季、玩家分數、進行中配對），
    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。
    //   ⭐v1.92：結算一律走 A 區塊的 _rkSettlePairing；⭐v1.94 起不再檢查一般對戰場數（站長裁定）。
    // ═══════════════════════════════════════════════════════════════════════════
    const RQ_POLL_STALE_MS = 75000;
    const RQ_ACCEPT_MS = 15000;
    const RQ_CREATE_MS = 25000;
    const RQ_DONE_KEEP_MS = 60000;
    const RQ_RANGE_STEP_MS = 15000;          // 每等這麼久，分數範圍放寬 cfg.matchRangeStep
    const RQ_QUEUE_MAX = 500;
    const RQ_VERIFY_GRACE_MS = 30000;        // 建房回報的「驗證中」最多再寬限這麼久（超過視同建房逾時）
    const RQ_ROOM_RE = /^[A-Z0-9]{4,8}$/;
    const _rqQueue = new Map();      // uid -> { uid, email, nick, joinedAt, lastSeen, rating, ip, seasonId }
    const _rqMatches = new Map();    // matchId -> { id, a, b, hostUid, phase, createdAt, deadline, acc, roomCode, doneAt }
    const _rqByUid = new Map();
    const _rqNotice = new Map();
    const _rqLeaveEpoch = new Map();
    // ⭐v1.95 已寫入正式配對的建房回報（matchId -> { hostUid, roomCode, at }）：配對從記憶體清掉之後，房主重送同一個房號仍回成功（回應遺失時）
    const _rqRoomDone = new Map();
    const RQ_ROOM_DONE_KEEP_MS = 10 * 60 * 1000;
    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;
    function _rqIp(req) {
      const h = (req && req.headers) || {};
      const cf = h['cf-connecting-ip'];
      if (cf) return String(cf).trim();
      const ip = String(h['x-forwarded-for'] || (req && req.ip) || '').split(',')[0].trim();
      // 本機位址（只經過 nginx、沒有 Cloudflare 標頭）不能拿來比對，否則所有人都會被當成同 IP
      if (!ip || /^(127\.|::1$|::ffff:127\.|localhost$)/.test(ip)) return 'unknown';
      return ip;
    }
    /** 第一次有人加入積分賽才建 rankedPairings 的索引（集合很小，建立很快）；建好才放行依賴它的查詢，失敗下次重試。 */
    let _rqIdxPromise = null;
    async function _rqEnsureIndexes() {
      if (!_rqIdxPromise) {
        _rqIdxPromise = Promise.all([
          db.collection(RK_PAIR_COLL).createIndex({ roomCode: 1, createdAt: -1 }),
          db.collection(RK_PAIR_COLL).createIndex({ 'a.email': 1, status: 1 }),
          db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),
          // ⭐v1.93 名單載入（status＋doneAt）、衝突清單（rankedMatches.status）、賽季排序（startAt）
          db.collection(RK_PAIR_COLL).createIndex({ status: 1, doneAt: -1 }),
          db.collection(RK_MATCH_COLL).createIndex({ status: 1 }),
          db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }),
        ]).then(() => true, (e) => { console.warn('[ranked] pairing index failed:', e && e.message); _rqIdxPromise = null; return false; });
      }
      return _rqIdxPromise;
    }
    // ⭐v1.94 站長裁定（2026-12-07）：取消「先打滿 N 場一般對戰」的資格門檻——只要登入註冊帳號就能參加積分賽。
    //   積分賽沒有獎勵，只是讓強的玩家互相切磋的參考；門檻要掃 matchRecords（約 51 萬筆）並另建索引，成本不值得。
    //   ⇒ 不再查 matchRecords、不需要 rk_elig 索引，也移除 admin 建立該索引的端點。
    function _rqRange(cfg, e, now) {
      const steps = cfg.matchRangeStep > 0 ? Math.floor(Math.max(0, now - e.joinedAt) / RQ_RANGE_STEP_MS) : 0;
      return Math.min(cfg.matchRangeMax, cfg.matchRange + steps * cfg.matchRangeStep);
    }
    /** 這兩個人可不可以配：分數差在任一方目前的範圍內、不同 email、同 IP 擋（設定開啟時）、同一賽季。 */
    function _rqCanPair(cfg, x, y, now) {
      if (x.email === y.email || x.seasonId !== y.seasonId) return false;
      if (cfg.blockSameIp && x.ip && x.ip !== 'unknown' && x.ip === y.ip) return false;
      const diff = Math.abs(x.rating - y.rating);
      return diff <= Math.max(_rqRange(cfg, x, now), _rqRange(cfg, y, now));
    }
    /** ⭐v1.96 取消一場配對（唯一入口：逾時、停用、跨季、對手取消、房主取消都走這裡）。
     *  建房寫入結果不明（commitUnknown）⇒ 記進作廢待辦（_rkVoidPending），之後任何一次積分賽請求都會再試著作廢資料庫那一筆，直到成功。 */
    function _rqCancel(m, now) {
      m.phase = 'cancelled'; m.doneAt = now;
      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }
    }
    /** ⭐v1.96 處理作廢待辦：那一筆還是 playing（從沒交付給對手）⇒ 作廢；不存在或已經不是 playing ⇒ 移出待辦。失敗留著下次再試，不丟錯。 */
    //   同一時間只跑一份（共用在途的 Promise，DB 慢的時候不會因為多次輪詢而重複查詢）。
    //   ⭐v1.96 已有一份在跑 ⇒ 等它跑完；它開跑之後才加進來的 id 還在待辦 ⇒ 再跑一輪（呼叫端剛加的 id 不會被延後到下一次請求）。
    let _rqFlushP = null;
    async function _rqFlushVoids(now) {
      if (_rqFlushP) { await _rqFlushP; if (!_rkVoidPending.size) return; if (_rqFlushP) return _rqFlushP; }
      return _rqFlushRun(now);
    }
    function _rqFlushRun(now) {
      if (_rqFlushP) return _rqFlushP;
      _rqFlushP = (async () => {
        for (const id of [..._rkVoidPending].slice(0, 5)) {
          try {
            const got = await db.collection(RK_PAIR_COLL).findOne({ _id: id }, { projection: { status: 1, roomCode: 1 } });
            if (got && got.status === 'playing') {
              const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });
              if (r && r.matchedCount) _rkRoomsDone(got.roomCode, now, id);
            } else if (!got) {
              // 讀不到：這場的寫入還在途（建房處理器之後會自己收尾）⇒ 留著；不在途 ⇒ 確定沒有寫進去
              const mm = _rqMatches.get(id);
              if (mm && mm.inserting) continue;
            }
            _rkVoidPending.delete(id);
          } catch (e) { /* 留在待辦，下一次積分賽請求再試 */ }
        }
      })().finally(() => { _rqFlushP = null; });
      return _rqFlushP;
    }
    function _rqRequeue(entry, msg, now) {
      _rqByUid.delete(entry.uid);
      if (!_rqQueue.has(entry.uid)) _rqQueue.set(entry.uid, { ...entry, lastSeen: now });
      _rqPairDirty = true;
      if (msg) _rqNotice.set(entry.uid, { msg, at: now });
    }
    function _rqDropUser(uid, msg, now) {
      _rqByUid.delete(uid); _rqQueue.delete(uid);
      if (msg) _rqNotice.set(uid, { msg, at: now });
    }
    /** ⭐v1.92 排隊中的人還能不能被配：仍看得到積分賽、在開放時段、還是同一個賽季（停用、時段結束、換季後不再新配）。 */
    function _rqStillEligible(cfg, season, e, now) {
      return _rkVisibleFor(cfg, e.email) && _rkWindowState(cfg, now).open && !!season && season._id === e.seasonId && season.endAt > now;
    }
    function _rqSweep(now) {
      for (const [mid, m] of _rqMatches) {
        if (m.phase === 'verifying' && now > m.deadline + RQ_VERIFY_GRACE_MS) m.phase = 'create';   // 驗證卡住 ⇒ 交給下面的建房逾時
        if (m.phase === 'accept' && now > m.deadline) {
          for (const p of [m.a, m.b]) {
            if (m.acc[p.uid] === true) _rqRequeue(p, '對手沒有接受，繼續配對', now);
            else _rqDropUser(p.uid, '沒有在時限內接受，已退出配對', now);
          }
          _rqCancel(m, now);
        } else if (m.phase === 'create' && now > m.deadline) {
          const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;
          _rqRequeue(guest, '對手開房失敗，繼續配對', now);
          _rqDropUser(host.uid, '開房逾時，已退出配對', now);
          _rqCancel(m, now);
        }
        if ((m.phase === 'done' || m.phase === 'cancelled') && now - (m.doneAt || now) > RQ_DONE_KEEP_MS) {
          _rqMatches.delete(mid);
          for (const p of [m.a, m.b]) if (_rqByUid.get(p.uid) === mid) _rqByUid.delete(p.uid);
        }
      }
      for (const [uid, e] of _rqQueue) {
        if (_rqByUid.has(uid)) continue;
        if (now - e.lastSeen > RQ_POLL_STALE_MS) _rqQueue.delete(uid);
      }
      for (const [k, v] of _rqNotice) if (now - v.at > RQ_DONE_KEEP_MS) _rqNotice.delete(k);
      for (const [k, v] of _rqRoomDone) if (now - v.at > RQ_ROOM_DONE_KEEP_MS) _rqRoomDone.delete(k);
    }
    /** 建立一場配對；x 是先排隊的一方（同時排隊時 x 優先）⇒ 先排隊的人當房主。 */
    function _rqMakeMatch(x, pick, now) {
      const id = 'rq' + now.toString(36) + (++_rqSeq).toString(36);
      // 先排隊的人當房主
      const first = x.joinedAt <= pick.joinedAt ? x : pick, second = first === x ? pick : x;
      _rqMatches.set(id, { id, a: { ...first }, b: { ...second }, hostUid: first.uid, phase: 'accept', createdAt: now, deadline: now + RQ_ACCEPT_MS, acc: {}, roomCode: null, doneAt: 0 });
      _rqByUid.set(x.uid, id); _rqByUid.set(pick.uid, id);
    }
    /** ⭐v1.93 新加入的人只跟目前等待中的人比一次（O(n)），不重跑整個佇列。 */
    function _rqTryPairOne(cfg, now, season, x) {
      if (!x || _rqByUid.has(x.uid) || !_rqStillEligible(cfg, season, x, now)) return;
      let pick = null;
      for (const y of _rqQueue.values()) {
        if (y.uid === x.uid || _rqByUid.has(y.uid) || !_rqStillEligible(cfg, season, y, now) || !_rqCanPair(cfg, x, y, now)) continue;
        const dy = Math.abs(y.rating - x.rating), dp = pick ? Math.abs(pick.rating - x.rating) : Infinity;
        if (dy < dp || (dy === dp && y.joinedAt < pick.joinedAt)) pick = y;
      }
      if (pick) _rqMakeMatch(pick, x, now);   // 等待中的人先排隊 ⇒ 由他當房主（同一毫秒也一樣）
    }
    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */
    //   ⭐v1.93 成本：完整配對每秒最多跑一次（輪詢觸發；不再因為有人加入就重跑整個佇列——新加入的人走 _rqTryPairOne）。
    //   佇列上限 500 ⇒ 每次最壞約 25 萬次記憶體比較（實測見 test-v6695 L1）。
    function _rqTryPair(cfg, now, force, season) {
      if (!force && now - _rqPairAt < 1000) return;
      _rqPairDirty = false; _rqPairAt = now;
      const waiting = [..._rqQueue.values()].filter((e) => !_rqByUid.has(e.uid) && _rqStillEligible(cfg, season, e, now)).sort((x, y) => x.joinedAt - y.joinedAt);
      const used = new Set();
      for (let i = 0; i < waiting.length; i++) {
        const x = waiting[i];
        if (used.has(x.uid)) continue;
        let pick = null;
        for (let j = 0; j < waiting.length; j++) {
          const y = waiting[j];
          if (j === i || used.has(y.uid) || !_rqCanPair(cfg, x, y, now)) continue;
          if (!pick || Math.abs(y.rating - x.rating) < Math.abs(pick.rating - x.rating)) pick = y;
        }
        if (!pick) continue;
        used.add(x.uid); used.add(pick.uid);
        _rqMakeMatch(x, pick, now);
      }
    }
    /** 對外狀態（與 v185 casual-match 同一個形狀＋rankedApi；不含 email／uid／IP）。 */
    function _rqView(uid, cfg, now) {
      const base = { casualMatchApi: 1, rankedApi: 1, waitingCount: [..._rqQueue.keys()].filter((u) => !_rqByUid.has(u)).length };
      const n = _rqNotice.get(uid);
      const notice = n ? n.msg : null;
      if (n) _rqNotice.delete(uid);
      const mid = _rqByUid.get(uid);
      const m = mid ? _rqMatches.get(mid) : null;
      if (m && m.phase !== 'cancelled') {
        const me = m.a.uid === uid ? m.a : m.b, opp = me === m.a ? m.b : m.a;
        const isHost = m.hostUid === uid;
        const oppInfo = { opponentNick: opp.nick };
        const oppPlacement = _rkIsPlacement(cfg, opp.games);
        if (cfg && cfg.showOppTier) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);
        if (cfg && cfg.showOppRating) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);
        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };
        if (m.phase === 'create' || m.phase === 'verifying') return { ...base, state: isHost ? 'host' : 'wait-host', matchId: m.id, ...oppInfo, msLeft: Math.max(0, m.deadline - now), notice };
        if (m.phase === 'done') return { ...base, state: isHost ? 'hosting' : 'join', matchId: m.id, ...oppInfo, roomCode: m.roomCode, notice };
      }
      if (_rqQueue.has(uid)) { const e = _rqQueue.get(uid); return { ...base, state: 'searching', waitedMs: now - e.joinedAt, notice }; }
      return { ...base, state: 'idle', notice };
    }
    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */
    async function _rqViewAuto(uid, now) {
      const mid = _rqByUid.get(uid);
      return _rqView(uid, mid && _rqMatches.has(mid) ? await _rkGetConfig() : null, now);
    }
    /** 牌組送檢資料（卡號:張數，排序後串起來；C 版用來核對本局實際使用的牌組）。 */
    const _rqDeckSig = (entries) => entries.map((e) => String(e && e.cardId).slice(0, 20) + ':' + (Number(e && e.count) || 0)).sort().join(',').slice(0, 2000);
    function _rqErr(res, status, code, error, extra) { return res.status(status).json({ casualMatchApi: 1, rankedApi: 1, error, code, ...(extra || {}) }); }
    async function _rqAuth(req, res) {
      let id = null;
      try { id = await tournIdentity(req); } catch (e) { id = null; }
      if (!id || id.error || !id.verified || !id.email) { _rqErr(res, (id && id.code === 403) ? 403 : 401, 'ranked-auth', '積分賽限定登入的玩家參加'); return null; }
      // ⭐v1.95 id.verified 只表示登入憑證驗證成功；積分賽另外要求同一顆憑證的 email_verified（tournIdentity 解出的 emailVerified，不另外查 Firebase）
      if (id.emailVerified !== true) { _rqErr(res, 403, 'ranked-email', '積分賽限定已完成 Email 驗證的帳號參加'); return null; }
      return { uid: String(id.uid), email: _rkEmail(id.email) };
    }
    app.post('/api/ranked-match/join', async (req, res) => {
      try {
        const me = await _rqAuth(req, res); if (!me) return;
        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就捕捉取消代次
        const _ep = _rqLeaveEpoch.get(me.uid) || 0;
        const now = Date.now();
        const _cg0 = _rkCfgGen;   // ⭐v1.96 讀設定時的代次（之後還有等待索引、賽季 ⇒ 入列前以它判斷設定有沒有改過）
        const cfg = await _rkGetConfig();
        if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden', '積分賽尚未開放');
        _rqSweep(now);
        {
          const _mid = _rqByUid.get(me.uid), _m = _mid ? _rqMatches.get(_mid) : null;
          if (_m && (_m.phase === 'accept' || _m.phase === 'create' || _m.phase === 'verifying')) return res.json(_rqView(me.uid, cfg, now));
          _rqByUid.delete(me.uid);
        }
        const win = _rkWindowState(cfg, now);
        if (!win.open) return _rqErr(res, 403, 'ranked-closed', '現在不是積分賽開放時段', { nextOpenAt: win.nextOpenAt });
        const body = req.body || {};
        const entries = Array.isArray(body.deckEntries) ? body.deckEntries : null;
        const total = entries ? entries.reduce((s, e) => s + (Number(e && e.count) || 0), 0) : 0;
        if (!entries || total !== 60) return _rqErr(res, 400, 'ranked-deck', '牌組必須剛好 60 張');
        let issue = null;
        try { issue = tournDeckIssue(entries, body.deckName); } catch (e) { return _rqErr(res, 503, 'ranked-not-ready', '伺服器卡表尚未就緒，請稍後再試'); }
        if (issue) return _rqErr(res, 400, 'ranked-deck', '積分賽只開放標準賽牌組。' + issue);
        const cur = _rqQueue.get(me.uid);
        if (cur) { cur.lastSeen = now; return res.json(_rqView(me.uid, cfg, now)); }   // 已在排隊 ⇒ 冪等
        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');
        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');
        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');
        // ⭐v1.96 依賴查詢（賽季排序、進行中配對、玩家資料）一律在索引建好之後才發
        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');
        const _sg = _rkSeasonGen, _cg = _cg0;   // ⭐v1.95 讀賽季時的代次（之後的等待中 admin 結束賽季 ⇒ 入列前重讀）
        const season = await _rkSeasonCached(now);
        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');
        if (!(await _rkRoomsEnsure())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');
        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排
        // ⭐v1.93 conflict 的配對也走一次結算（終態分支補標雙方保留；v6.694 留下的衝突沒有保留標記）
        // ⭐v1.95 記帳中（settling）的配對也要補算（照已接受的終局依據續做），否則中斷後沒人回報就永遠停在半途
        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { 'b.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }] }).limit(5).toArray();
        for (const ap of act) {
          const st = await _rkSettlePairing(ap, cfg, now, 'auto');
          if (st.state === 'playing') return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + ap.roomCode + '）');
        }
        // 結算完才讀分數與場數（補算後的最新值）
        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },
          { projection: { rating: 1, games: 1, banned: 1, holds: 1 } });
        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');
        // ⭐v1.93 有一場結果待管理員處置（衝突）⇒ 處置完成前不能排下一場（避免帶著半套用的分數繼續比）
        //   ⭐v1.95 保留標記逐一按比賽 id 核對：那場已處置完（終態不是衝突，只是收尾中斷）⇒ 補齊收尾（只解除那一場的保留，不動其他場）
        let holds = p && Array.isArray(p.holds) ? p.holds : [];
        if (holds.length) {
          for (const hid of holds.slice(0, 5)) {
            const hm = await db.collection(RK_MATCH_COLL).findOne({ _id: hid });
            if (hm && RK_MATCH_FINAL.includes(hm.status) && hm.status !== 'conflict') await _rkSealMatch(hm, Date.now());
          }
          const p2 = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) }, { projection: { holds: 1 } });
          holds = p2 && Array.isArray(p2.holds) ? p2.holds : [];
        }
        if (holds.length) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');
        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：
        //   途中按了取消、另一個分頁已經排進去或配到、一般自動配對中、時段或設定已變
        //   ⭐v1.95 等待期間 admin 改了設定或賽季 ⇒ 重讀，確認仍是同一個賽季而且有效
        const _ctx = await _rkCtxAfterWait(cfg, _cg, season, _sg);
        if (!_ctx || _ctx.season === undefined) return _rqErr(res, 503, 'ranked-not-ready', '積分賽設定剛更新，請再試一次');
        const cfg2 = _ctx.cfg;
        const now2 = Date.now();
        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));
        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));
        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');
        // ⭐v1.93 跨過截止時間：賽季以「現在」重驗（等待期間季末、admin 結束賽季）
        const _entry = { email: me.email, seasonId: season._id };
        if (!_rqStillEligible(cfg2, _ctx.season ? _rkSeasonLive(_ctx.season, now2) : null, _entry, now2)) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');
        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');
        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;
        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries) };
        _rqQueue.set(me.uid, ent);
        _rqTryPairOne(cfg2, now2, season, ent);   // ⭐v1.93 只拿新來的人配一次
        res.json(_rqView(me.uid, cfg2, now2));
      } catch (e) { console.warn('[ranked] join failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '加入積分賽失敗'); }
    });
    app.post('/api/ranked-match/poll', async (req, res) => {
      try {
        const me = await _rqAuth(req, res); if (!me) return;
        // ⭐v1.96 有待作廢的結果不明配對 ⇒ 順手再試一次（只有積分賽玩家的輪詢會走到；待辦是空的就零成本）
        if (_rkVoidPending.size) await _rqFlushVoids(Date.now());
        const now = Date.now();
        // ⭐v1.95 這個人不在排隊、也沒有配對 ⇒ 輪詢沒有事可做：不讀設定、不讀賽季（停用時直接呼叫也零 DB）
        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return res.json(_rqView(me.uid, null, now));
        const _cg = _rkCfgGen;
        const cfg = await _rkGetConfig();
        // ⭐v1.93 停用或這個人看不到積分賽 ⇒ 不讀賽季、不跑配對；還在搜尋的人移出（已配到的由接受／建房流程自行取消）
        if (_rkDisabled(cfg) || !_rkVisibleFor(cfg, me.email)) {
          if (_rqQueue.size || _rqMatches.size) {
            _rqSweep(now);
            if (_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) _rqDropUser(me.uid, '積分賽目前沒有開放', now);
          }
          return res.json(_rqView(me.uid, cfg, now));
        }
        const _sg = _rkSeasonGen;
        const _se = await _rkSeasonCached(now);
        // ⭐v1.95 等待之後同一判準：設定或賽季在等待中改過 ⇒ 重讀
        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);
        if (!_ctx) return res.json(_rqView(me.uid, cfg, Date.now()));
        const season = _ctx.season;
        const now2 = Date.now();   // ⭐v1.93 等待之後一律用新的時間
        const e = _rqQueue.get(me.uid);
        if (e) e.lastSeen = now2;
        _rqSweep(now2);
        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）
        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看
        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(_ctx.cfg, season, e, now2)) {
          _rqDropUser(me.uid, !_rkWindowState(_ctx.cfg, now2).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now2);
        }
        _rqTryPair(_ctx.cfg, now2, false, season);
        res.json(_rqView(me.uid, _ctx.cfg, now2));
      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }
    });
    app.post('/api/ranked-match/accept', async (req, res) => {
      try {
        const me = await _rqAuth(req, res); if (!me) return;
        const body = req.body || {};
        const mid0 = String(body.matchId || '');
        const _m0 = _rqMatches.get(mid0);
        // ⭐v1.95 不是自己的配對（或已不存在）⇒ 沒有事可做：不讀設定（停用時直接呼叫也零 DB）
        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now()));
        const _cg = _rkCfgGen;
        const cfg0 = await _rkGetConfig();
        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）
        const _sg = _rkSeasonGen;
        const _se0 = (!_rkDisabled(cfg0) && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;
        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });
        // ⭐v1.95 等待之後同一判準（設定或賽季改過 ⇒ 重讀）
        const _ctx = await _rkCtxAfterWait(cfg0, _cg, _se0, _sg);
        if (!_ctx || _ctx.season === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '積分賽設定剛更新，請再按一次' });
        const _se = _ctx.season;
        const cfg = _ctx.cfg;
        const now = Date.now();   // 等待之後的時間
        _rqSweep(now);
        const m = _rqMatches.get(mid0);
        if (!m || _rqByUid.get(me.uid) !== m.id || m.phase !== 'accept' || now > m.deadline) return res.json(_rqView(me.uid, cfg, now));
        const e = _rqQueue.get(me.uid); if (e) e.lastSeen = now;
        // ⭐v1.92 停用、時段結束或換季的瞬間 ⇒ 還沒開房的配對直接取消（不產生新的正式配對）
        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {
          _rqCancel(m, now);
          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);
          return res.json(_rqView(me.uid, cfg, now));
        }
        if (body.accept === true) {
          m.acc[me.uid] = true;
          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + RQ_CREATE_MS; }
        } else {
          const opp = m.a.uid === me.uid ? m.b : m.a;
          _rqCancel(m, now);
          _rqDropUser(me.uid, null, now);
          _rqRequeue(opp, '對手沒有接受，繼續配對', now);
        }
        if (_se) _rqTryPair(cfg, now, false, _se);   // ⭐v1.93 不再等待（用上面讀好的賽季）；沒有賽季不跑（不浪費節流窗口）
        res.json(_rqView(me.uid, cfg, now));
      } catch (e) { _rqErr(res, 500, 'ranked-error', '回覆配對失敗'); }
    });
    /** ⭐v1.95 建房回報的「已寫入」判斷：資料庫裡同一個配對 id 的那一筆，房號、房間建立時間、雙方都跟這次回報相同。 */
    const _rqSamePairing = (got, want) => !!got && got.roomCode === want.roomCode && got.roomCreatedAt === want.roomCreatedAt
      && !!got.a && !!got.b && got.a.email === want.a.email && got.b.email === want.b.email;
    /** ⭐v1.95 配對已取消（逾時、停用、跨季、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。
     *  ⭐v1.96 走作廢待辦：這次作廢失敗也不會遺失，之後的積分賽請求（結算、建房、取消）會再試。 */
    async function _rqVoidIfCommitted(m, now) {
      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }
      if (_rkVoidPending.size) await _rqFlushVoids(now);
    }
    /** ⭐v1.95 回報成功的回應（配對已從記憶體清掉時用；同 _rqView 的 hosting 形狀）。 */
    const _rqHostingView = (mid, code) => ({ casualMatchApi: 1, rankedApi: 1, waitingCount: [..._rqQueue.keys()].filter((u) => !_rqByUid.has(u)).length,
      state: 'hosting', matchId: mid, roomCode: code, notice: null });
    app.post('/api/ranked-match/room', async (req, res) => {
      try {
        const me = await _rqAuth(req, res); if (!me) return;
        let now = Date.now();
        const body = req.body || {};
        const code = String(body.roomCode || '').toUpperCase();
        const mid = String(body.matchId || '');
        const m = _rqMatches.get(mid);
        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消
        //   ⭐v1.96 回應依「原配對＋房號」產生（玩家之後又開始排隊、_rqByUid 已換成別的配對時，仍回這場的確認結果）
        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) return res.json(_rqHostingView(mid, code));
        if (!m) {
          const d = _rqRoomDone.get(mid);
          // ⭐v1.96 讀取時就驗有效期限（不等掃除）：過期一律安全拒絕
          if (d && now - d.at > RQ_ROOM_DONE_KEEP_MS) _rqRoomDone.delete(mid);
          else if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));
          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）
          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });
        }
        // 上一次回報還在處理中（例如前端等太久先逾時重送）⇒ 結果還不確定，請前端稍後再送同一個房號（不可當成失敗收掉房間）
        if (m.hostUid === me.uid && m.phase === 'verifying') return res.status(503).json({ ...(await _rqViewAuto(me.uid, now)), error: '房間確認中，請稍候', code: 'ranked-pending' });
        if (m.hostUid !== me.uid || m.phase !== 'create') {
          if (m.hostUid === me.uid && m.phase === 'cancelled' && _rkVoidPending.size) await _rqFlushVoids(now);
          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });
        }
        const cfg = await _rkGetConfig();
        _rqSweep(now);
        if (m.phase !== 'create') {
          if (m.phase === 'cancelled') await _rqVoidIfCommitted(m, now);
          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });
        }
        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');
        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase。停用或看不到 ⇒ 不讀（下面直接取消）
        const _cg = _rkCfgGen, _sg = _rkSeasonGen;
        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;
        now = Date.now();
        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });
        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原
        m.phase = 'verifying';
        try {
        // 同 v185：確認房間是房主自己剛開的（座位 0 是他的 email、還在等待中）
        let _room = null;
        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }
        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';
        // ⭐v1.93 等待之後：重讀設定；⭐v1.95 改用同一個判準（設定或賽季在等待中改過，含改名、結束 ⇒ 重讀）；取新的時間重驗
        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);
        now = Date.now();
        const cfgR = _ctx ? _ctx.cfg : cfg;
        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消
        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送
        if (!_ctx || _ctx.season === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }
        {
          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（從這裡到寫入之間沒有 await）
          const _seNow = _ctx.season ? _rkSeasonLive(_ctx.season, now) : null;
          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {
            _rqCancel(m, now);
            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);
            if (_rkVoidPending.size) await _rqFlushVoids(now);   // ⭐v1.96 上一次寫入結果不明 ⇒ 停用／跨季的取消也把那一筆作廢
            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });
          }
        }
        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }
        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房
        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }
        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存
        const sameIp = !!(m.a.ip && m.a.ip !== 'unknown' && m.a.ip === m.b.ip);
        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時鎖定
        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,
          status: 'playing', createdAt: now, gameId: null, seatEmails: null,
          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null }, sameIp };
        _rkRoomsPut(pairing);   // ⭐v1.93 先放進積分賽房名單（寫入成功但這裡收到失敗時，回報與掛勾仍認得這間房）
        // ⭐v1.95 寫入結果不明（寫入後才失敗、重送撞到同一個 id）⇒ 用配對 id 讀回來確認：同一筆 ⇒ 視為成功續做交付；
        //   確定沒有 ⇒ 照原本當失敗；讀不到 ⇒ 標記「結果不明」交給重送（取消時若真的寫進去了會作廢）
        m.commitUnknown = true;
        m.inserting = true;   // ⭐v1.96 寫入在途（作廢待辦讀不到這一筆時不可以移出待辦）
        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }
        catch (e) {
          let got;
          try { got = await db.collection(RK_PAIR_COLL).findOne({ _id: pairing._id }); } catch (e2) { throw e; }
          if (!got) { m.commitUnknown = false; throw e; }
          if (!_rqSamePairing(got, pairing)) {
            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆、取消配對
            _rqCancel(m, Date.now());
            _rkRoomsDone(code, m.doneAt, pairing._id);   // 這次回報的房號不是正式配對的房間 ⇒ 移出積分賽房名單
            const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;
            _rqRequeue(guest, '對手開房失敗，繼續配對', m.doneAt); _rqDropUser(host.uid, '開房失敗，已退出配對', m.doneAt);
            try { await _rqVoidIfCommitted(m, m.doneAt); } catch (e2) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }
            return res.status(409).json({ ..._rqView(me.uid, cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });
          }
        }
        if (m.phase !== 'verifying') {
          // 寫入期間被取消 ⇒ 剛寫的配對立刻作廢，不要讓雙方被「還有一場沒結束」擋住
          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });
          m.commitUnknown = false; m.inserting = false;
          _rkVoidPending.delete(pairing._id);
          _rkRoomsDone(code, now, pairing._id);
          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });
        }
        m.commitUnknown = false;
        m.inserting = false;
        m.roomCode = code; m.phase = 'done'; m.doneAt = now;
        _rqRoomDone.set(m.id, { hostUid: m.hostUid, roomCode: code, at: now });
        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }
        } finally { m.inserting = false; if (m.phase === 'verifying') m.phase = 'create'; }
        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);
        res.json(_rqView(me.uid, cfg, now));
      } catch (e) { console.warn('[ranked] room failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '建立積分賽房間失敗'); }
    });
    app.post('/api/ranked-match/leave', async (req, res) => {
      try {
        const me = await _rqAuth(req, res); if (!me) return;
        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就遞增取消代次 ⇒ 等待中的加入一定看得到
        _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);
        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();
        // ⭐v1.95 不在排隊、也沒有配對 ⇒ 沒有東西可取消：不讀設定（停用時直接呼叫也零 DB）
        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return res.json(_rqView(me.uid, null, Date.now()));
        const cfg = await _rkGetConfig();
        const now = Date.now();
        _rqSweep(now);
        const mid = _rqByUid.get(me.uid);
        const m = mid ? _rqMatches.get(mid) : null;
        if (m && (m.phase === 'accept' || m.phase === 'create' || m.phase === 'verifying')) {
          const opp = m.a.uid === me.uid ? m.b : m.a;
          _rqCancel(m, now);
          _rqRequeue(opp, '對手取消了配對，繼續配對', now);
          _rqDropUser(me.uid, null, now);   // ⭐v1.95 先移出再等待（等待中同一人新的加入不會被這次取消移出）
          // ⭐v1.95 寫入結果不明的配對被取消 ⇒ 資料庫若真的有那一筆就作廢（不復活、不卡位）
          try { await _rqVoidIfCommitted(m, now); } catch (e) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }
          return res.json(_rqView(me.uid, cfg, Date.now()));
        }
        _rqDropUser(me.uid, null, now);
        res.json(_rqView(me.uid, cfg, now));
      } catch (e) { _rqErr(res, 500, 'ranked-error', '取消配對失敗'); }
    });
    // <<< v191-ranked-queue

    app.get('/api/tournament/state', async (req, res) => {
      try {
        const room = String(req.query.room || 'TOURNAMENT-TEST');
        const cv = Number(req.query.v);
        // v0.68 降載：先取「不含 gameState 大欄位」的輕量 doc 比對版本。client 版本相符(cv===version)→
        //   回精簡 unchanged(免序列化/傳輸整個盤面,亦免從 mongo 拉大欄位),大幅降低對戰中每 1.2s×N 人
        //   輪詢的 CPU/頻寬。僅版本不同(或 cv<0 強制重抓)才第二次查詢取完整 gameState。
        let light = await TROOMS.findOne({ _id: room }, { projection: { gameState: 0 } });
        if (!light) return res.json({ version: -1, waiting: true });
        // ⭐v6.170 對手心跳：在**這裡**（請求剛抵達、長輪詢還沒掛起）記下我這一座位還活著。
        //   `s` 是 client 自報的座位；只影響「要不要顯示連線提示」這件純視覺的事，
        //   既不進遮蔽判定、也不碰閒置判負，所以不需要（也刻意不做）身分驗證——
        //   /state 在遮蔽關閉時本來就不驗身分，為了一個提示去加 verifyIdToken 是本末倒置。
        const _hbSeat = Number(req.query.s);
        _seatSeenMark(room, _hbSeat);
        // ── v6.152 長輪詢：版本相符 且 client 明確要求 且 旗標已開 → 掛起等盤面變動 ──
        //   旗標關著時這一整段不會執行，行為與上一版逐字相同。
        const _lpCfgNow = await lpConfig();
        await redactEnabled();   // v6.153 順便刷新遮蔽旗標（10 秒快取）
        let _waited = 0;
        if (_lpCfgNow.enabled && String(req.query.wait || '') === '1'
            && Number.isFinite(cv) && cv >= 0 && cv === light.version) {
          const _lpT0 = Date.now();
          const _why = await _lpWait(room, cv, _lpCfgNow, req);
          if (_why === 'closed') return;              // client 走了，不要再寫回應（會 ERR_STREAM_WRITE_AFTER_END）
          _waited = Date.now() - _lpT0;
          if (_why !== 'full') {
            light = await TROOMS.findOne({ _id: room }, { projection: { gameState: 0 } });
            if (!light) return res.json({ version: -1, waiting: true });
          }
        }
        if (Number.isFinite(cv) && cv >= 0 && cv === light.version) {
          const _un = { version: light.version, unchanged: true, seats: light.seats, names: light.names, lastActionAt: light.lastActionAt || null, idleForfeitMin: light.idleForfeitMin || 3, serverNow: Date.now() };
          // ⭐v6.170 對手安靜太久 ⇒ 帶一個秒數給 client 顯示「對手連線不穩」。
          //   ⚠ 未達門檻／沒紀錄時**整個欄位省略**（不是回 0 或 false）——
          //     client 的判準是「有這個欄位才提示」，省略即 fail-closed，舊 client 也自然無感。
          const _oq = _oppQuietSec(room, _hbSeat, _lpCfgNow);
          if (_oq) _un.oppQuietSec = _oq;
          // ⚠ 欄位缺席（v6.151 部署前就已開打的房、或測試房）**不要**回 null ——
          //   client 會把 null 當成權威的「無人該動作」而不是「伺服器沒講」，閒置倒數會整條消失。
          //   而挂機中的房永遠不會有 /action 來補寫這個欄位 ⇒ 正好在最需要倒數的情境失效。
          //   省略這個鍵，client 的 `'actorSeat' in r` 判準就會自然退回本地推算。
          if (typeof light.actorSeat === 'number') _un.actorSeat = light.actorSeat;
          // >>> v6592-player-clock-light
          _un.playerClock = playerClockRuntime ? playerClockRuntime.publicClock(light.playerClock) : null;
          _un.playerClockRevision = playerClockRuntime ? playerClockRuntime.currentPolicy().changedAt : 0;
          // <<< v6592-player-clock-light
          // v6.152：longPoll 告訴 client「伺服器已啟用長輪詢」（它據此決定要不要送 wait=1 並放寬逾時）；
          //   waited 則是這一發實際掛了多久（0 = 沒掛起）。
          _un.longPoll = _lpCfgNow.enabled;
          if (_waited) _un.waited = _waited;
          return res.json(_un);
        }
        const doc = await TROOMS.findOne({ _id: room });
        if (!doc) return res.json({ version: -1, waiting: true });
        // v6.153 ⚠ 遮蔽關閉時**完全不做身分判定**，直接走「不遮」的哨兵值。
        //   只把 401 關掉是不夠的：`_viewerSeat` 認不出座位會回 -1，而 -1 在 _redactStateForSeat
        //   裡是「觀戰視角 ⇒ 兩邊都遮」——玩家會拿到一份連自己手牌都是卡背的 200，
        //   而且因為不是 401，前端的 tAuthLost 橫幅與「刷新 token 自救」入口都不會出現（靜默壞盤面）。
        //   順帶：關閉時省掉每一發完整回應的 verifyIdToken 開銷。
        const _vseat = _redactOn() ? await _viewerSeat(req, doc) : TSEAT_NO_REDACT;
        // v6.150 ⚠ 認不出座位時**不能**回一份雙邊都遮的 200 —— client 會照單全收，
        //   玩家自己的手牌整排變成卡背（正是 clientdiag 在抓的「隱形手牌」指紋）。
        //   回 401 讓前端走既有的失聯處理與重新登入，比靜默給錯盤面誠實。
        if (_vseat === -1) return res.status(401).json({ error: '登入狀態已失效，請重新登入後再回到對戰' });
        // v6.151 actorSeat：完整回應這裡有盤面，直接用同一支 currentActorSeat 現算（最權威，
        //   也不依賴 doc 欄位存不存在）；unchanged 精簡回應沒有盤面，才讀存下來的欄位。
        const _actorSeat = doc.gameState ? currentActorSeat(doc.gameState) : null;
        // >>> v6592-player-clock-full
        const _playerClock = playerClockRuntime ? playerClockRuntime.publicClock(doc.playerClock) : null;
        const _playerClockRevision = playerClockRuntime ? playerClockRuntime.currentPolicy().changedAt : 0;
        // <<< v6592-player-clock-full
        const _oqFull = _oppQuietSec(room, _hbSeat, _lpCfgNow);   // v6.170 同上：0 ⇒ 省略欄位
        res.json({ longPoll: _lpCfgNow.enabled, waited: _waited || undefined, gameState: _stateForSeat(doc.gameState, _vseat), version: doc.version, seats: doc.seats, names: doc.names, actorSeat: _actorSeat, waiting: !doc.gameState, lastActionAt: doc.lastActionAt || null, idleForfeitMin: doc.idleForfeitMin || 3, serverNow: Date.now(), oppQuietSec: _oqFull || undefined, playerClock: _playerClock, playerClockRevision: _playerClockRevision });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.post('/api/tournament/action', async (req, res) => {
      try {
        const room = String((req.body && req.body.room) || 'TOURNAMENT-TEST');
        const _id = await tournIdentity(req);
        if (_id.error) return res.status(_id.code || 401).json({ error: _id.error });
        const pid = _id.uid;
        const action = req.body && req.body.action;
        const doc = await TROOMS.findOne({ _id: room });
        if (!doc) return res.status(404).json({ error: 'no room' });
        const seat = doc.seats.indexOf(pid);
        if (seat < 0) return res.status(403).json({ error: '你不在這個房間' });
        // v6.150 正式賽房一律要求 verified 身分：tournIdentity 的 playerId fallback 可以隨便填 uid，
        //   而雙方 uid 就在 /state 的 seats 裡 ⇒ 未驗證身分本來就能替對手送動作、也能換到未遮蔽盤面。
        if (doc.matchId && !_id.verified) return res.status(403).json({ error: '請用 email 帳號登入後再操作' });
        const _vseat = doc.matchId ? seat : TSEAT_NO_REDACT;   // v6.150 回應一律走遮蔽出口
        const gs = doc.gameState;
        if (!gs) return res.json({ error: '對局尚未開始', waiting: true, version: doc.version });
        if (!action || !action.type) return res.status(400).json({ error: 'no action' });
        // >>> v6592-player-clock-gate
        if (doc.matchId && playerClockRuntime && playerClockRuntime.blocked(doc, seat)) {
          void playerClockRuntime.work(room).catch(() => { console.warn('[player-clock] 接管讀寫失敗，等待重新同步'); });
          return res.json({ error: '操作時間已到，電腦正在完成必要收尾', gameState: _stateForSeat(gs, _vseat), version: doc.version });
        }
        // <<< v6592-player-clock-gate
        // ⭐v1.67 對局時限的最後回合已打完（後攻方結束了他的下一個回合 ⇒ turn 已超過宣布當下的值）⇒ 不再接受任何動作，等時限掃描判定。
        if (doc.matchId && typeof doc.timeLimitTurn === 'number' && gs.phase === 'playing' && typeof gs.turn === 'number' && gs.turn > doc.timeLimitTurn) {
          return res.json({ error: '對局時限已到，最後回合已結束，等待判定結果', gameState: _stateForSeat(gs, _vseat), version: doc.version });
        }
        // ⭐⭐⭐v6.170 冪等鍵（client 產生，跨所有重送 attempt 不變）。舊 client 不送 ⇒ 空字串 ⇒
        //   `tActionApplyOnce` 不查重也不寫紀錄，行為與 v6.169 逐字相同（fail-open）。
        const actId = String((req.body && req.body.actId) || '').slice(0, 64);
        const _verdict = await tActionApplyOnce(doc, seat, actId, {
          reload: function () { return TROOMS.findOne({ _id: room }); },
          canAct: function (g) { return canSeatAct(g, seat, action); },
          applyAction: function (g) { return TENG.applyAction(g, normalizeAction(action, seat), TPOOL); },
          // v6.151 伺服器權威 actorSeat：寫盤面的同時把「現在輪到誰」一起存進 doc 頂層。
          actorSeat: currentActorSeat,
          now: Date.now,
          // v5.598 樂觀並發控制（CAS）：filter 帶 version，只在版本沒被其他並發動作改寫時才寫入。
          cas: function (expectVer, set) { return TROOMS.updateOne({ _id: room, version: expectVer }, { $set: set }); },
        });
        if (_verdict.kind === 'duplicate') {
          // ⭐ 重送抵達、而這個動作**早就成功套用過**了 ⇒ 回最新盤面，不是回錯誤。
          //   這一行就是「玩家網路斷了 12 秒卻不會毀掉一局」的差別所在。
          return res.json({ duplicate: true, gameState: _stateForSeat(_verdict.gs, _vseat), version: _verdict.version, actorSeat: _verdict.gs ? currentActorSeat(_verdict.gs) : null });
        }
        if (_verdict.kind === 'notyourturn') return res.json({ error: '現在不是你能操作的時機', gameState: _stateForSeat(_verdict.gs, _vseat), version: _verdict.version });
        if (_verdict.kind === 'invalid') return res.json({ error: '動作無效：' + _verdict.message, gameState: _stateForSeat(_verdict.gs, _vseat), version: _verdict.version });
        if (_verdict.kind === 'rejected') return res.json({ rejected: true, gameState: _stateForSeat(_verdict.gs, _vseat), version: _verdict.version });
        if (_verdict.kind === 'stale') return res.json({ rejected: true, stale: true, gameState: _stateForSeat(_verdict.gs, _vseat), version: _verdict.version });
        const newGs = _verdict.gs;
        const nv = _verdict.version;
        _lpNotify(room);   // v6.152 盤面已寫入 → 立刻叫醒掛在這個房間的長輪詢（~RTT 就看得到）
        // v0.82 回放:半回合快照(先攻/後攻各一格)——activePlayerIndex 改變=回合換手邊界;開局(setup→playing)也存一格。fire-and-forget 不 await 不影響回應。
        if (doc.matchId) {
          const _enteredPlay = gs.phase !== 'playing' && newGs.phase === 'playing';
          const _halfTurnBoundary = newGs.activePlayerIndex !== gs.activePlayerIndex;
          if (_enteredPlay || _halfTurnBoundary) snapshotTurn(doc.matchId, doc.eventId, newGs);
        }
        if (newGs.phase === 'game-over' && doc.matchId) { try { await onMatchGameOver(doc, newGs); } catch (e) { console.warn('[tournament] match advance failed:', e && e.message); } }
        res.json({ gameState: _stateForSeat(newGs, _vseat), version: nv, actorSeat: currentActorSeat(newGs) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ── v6.156 STILL HERE BLOCK BEGIN ──
    /**
     * v6.156「我還在」：閒置判負倒數剩 60 秒時 client 彈確認框，玩家按下去就重置倒數。
     * 站長裁定：①點了就重置、**不限次數** ②所有閒置情境都彈 ③死角點了仍卡住 → 改判平手＋通知站長。
     *
     * ⚠⚠ **只有「該動作的那一方」能重置**（這一條交接文件沒寫，是實作時查證後補的）：
     *   閒置倒數的語意就是「該動作方沒動作」。若放行等待方呼叫，等待方就能替**掛機的對手**
     *   無限續命 —— 判負機制直接失效，而且是對手幫他做的，掛機者本人什麼都不用做。
     *   `actor === -1`（雙方都該動作＝死角）時兩邊都放行，那正是這個功能要救的情境。
     * ⚠ 只 `$set: { lastActionAt }`，**不整包寫回 gameState**（v6.151 idleWarn60 的教訓：
     *   非終局的整包寫回一定要 CAS，否則會蓋掉玩家剛送出的動作、而且版本號一樣讓自癒失效）。
     *   只碰一個純量欄位 ⇒ 不需要 CAS。**也刻意不 bump version** —— 盤面一個位元都沒變，
     *   bump 了只會讓兩邊 client 各抓一份完整盤面，白花流量。
     * ⚠ 對局時限已到（timeLimitReached）之後**不再重置**：否則拖延方每 3 分鐘點一次，
     *   「打完最後回合」就永遠打不完，對局時限這個天花板形同虛設。
     */
    app.post('/api/tournament/still-here', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const room = String((req.body && req.body.room) || '');
        if (!room) return res.status(400).json({ error: '缺少房間' });
        const doc = await TROOMS.findOne({ _id: room });
        if (!doc) return res.status(404).json({ error: '房間不存在' });
        // 正式賽房一律要求已驗證身分（與 /action、/join 同一標準：擋「替對手按我還在」）
        if (doc.matchId && !id.verified) return res.status(403).json({ error: '請重新登入後再試' });
        const seat = Array.isArray(doc.seats) ? doc.seats.indexOf(id.uid) : -1;
        if (seat !== 0 && seat !== 1) return res.status(403).json({ error: '你不在這場對戰中' });
        const gs = doc.gameState;
        if (!gs || gs.phase === 'game-over') return res.json({ ok: false, reason: 'game-over' });
        const actor = currentActorSeat(gs);
        if (!(actor === seat || actor === -1)) return res.json({ ok: false, reason: 'not-your-turn' });
        if (doc.matchId) {
          const _m = await TMATCH.findOne({ _id: doc.matchId }, { projection: { timeLimitReached: 1 } });
          if (_m && _m.timeLimitReached) return res.json({ ok: false, reason: 'time-limit' });
        }
        const now = Date.now();
        await TROOMS.updateOne({ _id: room }, { $set: { lastActionAt: now } });
        res.json({ ok: true, lastActionAt: now, actorSeat: (typeof actor === 'number' ? actor : null) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ── v6.156 STILL HERE BLOCK END ──

    app.post('/api/tournament/reset', async (req, res) => {
      try {
        const room = String((req.body && req.body.room) || 'TOURNAMENT-TEST');
        const prev = await TROOMS.findOne({ _id: room });
        const nv = ((prev && prev.version) || 0) + 1;
        // v6.170 房間重建 ⇒ 一併清掉冪等去重紀錄（留著不會造成錯誤——actId 是 UUID，
        //   舊紀錄只可能讓一個「屬於上一局的重送」被正確地擋下來——但留著純粹是垃圾）。
        await TROOMS.updateOne({ _id: room }, { $set: { seats: [null, null], names: [null, null], decks: [null, null], gameState: null, version: nv, updatedAt: Date.now(), recentActs: { s0: [], s1: [] } } }, { upsert: true });
        res.json({ ok: true, version: nv, waiting: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // v0.77 客戶端診斷回傳(client 端 desync 定根因/確認用)——client 只在真異常指紋才回傳,寫 tournamentClientDiag
    //   (TTL 7天自動清)。tournIdentity 驗證擋匿名 + per-uid 60s 記憶體節流 + body 8KB cap(v6.184 由 2KB 放大) + fail-silent,絕不影響對戰路徑。
    const TCDIAG = db.collection('tournamentClientDiag');
    TCDIAG.createIndex({ ts: 1 }, { expireAfterSeconds: 604800 }).catch(() => { /* TTL index best-effort */ });
    // ⭐⭐⭐ v6.213【② 低頻無條件取樣的指紋】——**唯一來源**，admin 端點與
    //   oracle-admin/tournament/dump-client-monitor.cjs 都必須用同一份清單。
    //   ⚠⚠ 這一類 reason 是「健康對照組」，**不是異常**。把它混進既有的
    //     byReason／slowRtt／版本分佈裡看，會讓**所有既有數字失真**（分母突然多了一批
    //     完全健康的樣本）—— v6.198 的教訓就是分母污染會讓人做出相反的結論。
    //     ⇒ 從查詢層就分開，不是在畫面上再挑。
    //   ⭐v6.261 休閒批也有自己的健康對照組（casual-perf-sample）——同樣是「不是異常」，
    //     一樣要從查詢層就排除在異常統計之外。
    const SAMPLE_REASONS = ['perf-sample', 'casual-perf-sample'];
    function isSampleReason(r) { return SAMPLE_REASONS.indexOf(String(r || '')) >= 0; }
    // ⭐⭐⭐v6.261 休閒批的判準：reason 以 `casual-` 為前綴（client 端 CASUAL_DIAG_REASONS 全部照這個規則命名）。
    //   ⚠⚠ 休閒與錦標賽是**兩個母體**：休閒是 client-authoritative、每個動作上傳整包盤面（40~48KB），
    //     錦標賽走 /action 由伺服器權威推進 —— 「一次往返」的定義根本不同 ⇒ **兩批數字永遠不可以相加**。
    //   ⚠ 分帳一律從**查詢層**做（同 v6.213 的紀律），不是在畫面上再挑。
    //   ⭐ /api/tournament/admin/clientdiag 的預設是 `q.mode = { $ne: 'casual' }`＝錦標賽批，
    //     而且**把沒有 mode 欄位的舊列也收進來**（欄位缺席＝v6.260 以前的舊列，不是休閒）
    //     ⇒ v6.260 以前的每一個數字逐字不變、可以跟舊 dump 對帳。
    //     要看休閒批必須明確帶 `?mode=casual`，或用 oracle-admin/tournament/dump-client-monitor.cjs。
    const CASUAL_REASON_PREFIX = 'casual-';
    function isCasualReason(r) { return String(r || '').indexOf(CASUAL_REASON_PREFIX) === 0; }
    // ⭐⭐v6.160 節流 key 由 uid 改成 **uid|reason**。
    //   原本 per-uid 不分 reason 會讓「後送的那一則」被前一則吃掉，而後送的往往才是真訊號：
    //     ・既有案例（v6.155 已在 client 端繞過）：剛按過手動同步 ⇒ 緊接著的 setup-watchdog-repeat 被丟掉。
    //     ・v6.160 新案例：checkin-update-prompted（開視窗）→ 玩家幾秒內按下選擇 ⇒
    //       checkin-update-skipped / checkin-stale-after-update **必然**落在同一個 60 秒窗內 ⇒ 100% 被丟掉，
    //       而 checkin-stale-after-update 正是這一版最該追的一則（＝清了快取還是舊版）。
    //   每個 reason 各自 60 秒，防洪水的效果不變（單一玩家仍無法用同一種指紋洗版）。
    const _cdiagThrottle = new Map();  // `${uid}|${reason}` -> lastAt(記憶體節流)
    // ⭐⭐⭐v6.184 診斷 payload 上限 2048 → 8192，而且**截斷不再靜默**。
    //   事故：v6.179 把 `perf.res.seg`（連線分段）拆出來之後，最近一批 dump 有 16 筆剛好卡在
    //   2048 字元 —— 全部集中在 v6.179/180/182，其中一位玩家（尾巴最重的那位）的**四段資料
    //   整組不見**。真兇是 v6.171 的 `svelteWarn.first`（最多 3 筆 × 700 字元的 stack）：
    //   payload 的 key 順序是 … perf → svelteWarn → env，超過上限被切掉的一定是尾端，
    //   而**切過的字串不再是合法 JSON** ⇒ /admin/clientdiag 建 slowRtt 那張表時，
    //   JSON.parse 失敗的列是「直接略過」⇒ 那幾列**不會出現在 RTT 表上**，
    //   而且 perf 四段資料已經毀掉、任何工具都算不回來。
    //   ⚠ 措辭要精確（Fable 5 審查更正，已自行查證）：`byReason` 統計 group 的是獨立的
    //     `reason` 欄位，「最近 120 筆明細」也是原樣吐 diag 字串 ⇒ **那兩處看得到**；
    //     看不到的是 RTT 表，以及那筆 payload 裡真正有價值的 perf/env 內容。
    //   ⚠ 上限存在的理由沒有變（擋 client 灌爆 DB），所以不是拿掉而是放大：
    //     實測 payload 的結構上界 ≈ 非 svelteWarn 1.8KB ＋ svelteWarn 2.3KB ≈ 4.1KB，8KB 有 2 倍餘裕。
    //   ⚠⚠ 這**不會**增加任何頻寬：client 本來就把完整 payload 送上來，2048 只影響「存多少」。
    //   ⚠⚠ 一律回傳 `truncated` / `rawLen` 兩個欄位（**不是只有被切時才寫**）——
    //     欄位缺席只能代表「這是 v6.184 之前的舊列」，不可以被讀成「這列沒被切」。
    function _cdiagPack(body) {
      let raw;
      try { raw = JSON.stringify(body || {}); } catch (e) { raw = null; }   // 循環參照 / toJSON 拋錯
      // JSON.stringify(undefined) 會回 undefined（不是字串）⇒ 一律正規化，絕不讓 .length 炸。
      if (typeof raw !== 'string') raw = '{}';
      const LIMIT = 8192;   // 8KB。⚠ 改這個數字要同步 oracle-admin/tournament/dump-client-monitor.cjs 的 DIAG_CAP。
      if (raw.length <= LIMIT) return { s: raw, truncated: false, rawLen: raw.length };
      // ⚠⚠ slice 切的是 **UTF-16 code unit**，emoji（surrogate pair）可能被切成兩半。
      //   JSON.stringify 從 ES2019 起是 well-formed（孤兒 surrogate 會被跳脫成 \udXXX 六個字元），
      //   所以孤兒 surrogate **只可能**由這一刀製造出來，而且只會落在最後一個 code unit。
      //   實測 Buffer.from('ab\uD83D','utf8') → 61 62 ef bf bd（替換成 U+FFFD，不會 throw），
      //   所以留著也不至於讓 insertOne 爆掉；但既然一個判斷就能完全避免，就避免。
      //   （這個切法在 v6.184 之前的 slice(0, 2048) 也一樣存在，不是這一版新引入的。）
      let cut = LIMIT;
      const _last = raw.charCodeAt(cut - 1);
      if (_last >= 0xD800 && _last <= 0xDBFF) cut = LIMIT - 1;   // 高位 surrogate 落在尾端 ⇒ 退一格
      return { s: raw.slice(0, cut), truncated: true, rawLen: raw.length };
    }
    app.post('/api/tournament/clientdiag', async (req, res) => {
      try {
        const _id = await tournIdentity(req);
        if (_id.error) return res.json({ ok: false });  // 未驗證靜默丟棄,不擋
        const uid = _id.uid, now = Date.now();
        const _thKey = uid + '|' + String((req.body && req.body.reason) || '');   // v6.160 per-(uid,reason)
        if (now - (_cdiagThrottle.get(_thKey) || 0) < 60000) return res.json({ ok: true, throttled: true });  // 每種指紋各自 60s
        _cdiagThrottle.set(_thKey, now);
        // key 變細了（uid × reason），上限跟著放大；仍是 FIFO 淘汰最舊的一筆。
        if (_cdiagThrottle.size > 2000) { const k = _cdiagThrottle.keys().next().value; _cdiagThrottle.delete(k); }  // 防 map 無限長大
        const _p = _cdiagPack(req.body);   // v6.184：8KB cap，且把「有沒有被切／原本多長」一起存下來
        // ⭐v6.261 `mode` 由 reason 前綴推導（**伺服器推導，不採信 client 送上來的 mode 欄位**：
        //   reason 本來就決定了分帳，多一個可被偽造的欄位只會多一種對不起來的可能）。
        //   ⚠ v6.260 以前的舊列沒有這個欄位 ⇒ 查詢端一律用 `{$ne:'casual'}` 把它們收進錦標賽批（欄位缺席＝舊列，不是休閒）。
        await TCDIAG.insertOne({ ts: now, uid, email: _id.email || null, room: String((req.body && req.body.room) || ''), reason: String((req.body && req.body.reason) || ''), mode: isCasualReason((req.body && req.body.reason)) ? 'casual' : 'tournament', diag: _p.s, truncated: _p.truncated, rawLen: _p.rawLen });
        res.json({ ok: true });
      } catch (e) { try { res.json({ ok: false }); } catch (_e2) { /* */ } }
    });

    // ── v6.154 admin 監控：把 client 回傳的異常指紋讀出來 ──────────────────
    // v0.77 起這些資料一直在寫，但**從來沒有讀的地方** —— 「很卡」的回報只能靠玩家口述還原。
    // 回三塊：①各指紋的次數與**受影響人數**（人數比次數重要：同一人重複觸發不代表全站問題）
    //         ②slow-rtt 的往返時間分佈（伺服器端指標不含隧道排隊與玩家網路，這才對得上體感）
    //         ③最近 N 筆明細（diag 是 client 存的 JSON 字串，原樣回傳給 admin 頁展開）
    app.get('/api/tournament/admin/clientdiag', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const hours = Math.max(1, Math.min(168, Number(req.query.hours) || 24));
        const since = Date.now() - hours * 3600000;
        const q = { ts: { $gte: since } };
        const _wantCasual = String(req.query.mode || '') === 'casual';   // v6.261 分帳見 isCasualReason
        q.mode = _wantCasual ? 'casual' : { $ne: 'casual' };
        // ⭐⭐⭐v6.269 休閒批走**完全獨立**的一條路徑（早退）；理由與紀律見 _buildCasualDiagReport。
        //   ⚠⚠ 跨 IIFE：那支 helper 必須定義在 firebase-admin 區塊內（中央 adminScanYield 在那裡），
        //     而本區塊是**另一個** IIFE ⇒ 一律在 **handler 執行時**從 app.locals 取
        //     （v0.94／v1.01 兩次線上事故；node --check 抓不到跨 closure 的作用域問題）。
        //   ⚠ 取不到一律 **fail-closed 回 503**：絕不退回去跑一份沒有讓路節拍的掃描。
        if (_wantCasual) {
          const _cb = (app.locals || {})._buildCasualDiagReport;
          if (typeof _cb !== 'function') return res.status(503).json({ error: '休閒批彙總尚未就緒（伺服器仍在啟動，或 admin 區塊尚未載入完成）' });
          return res.json(await _cb(TCDIAG, since, hours));
        }
        if (req.query.reason) q.reason = String(req.query.reason);
        else q.reason = { $nin: SAMPLE_REASONS };   // v6.213 見檔案下方 SAMPLE_REASONS 的說明
        const rows = await TCDIAG.find(q).sort({ ts: -1 }).limit(120).toArray();
        // ⚠ 統計要對**整個時間窗**算，不能只算上面那 120 筆（不然數字會被 limit 截斷而失真）
        const _aggAll = await TCDIAG.aggregate([
          { $match: { ts: { $gte: since } } },
          { $group: { _id: '$reason', n: { $sum: 1 }, uids: { $addToSet: '$uid' } } },
        ]).toArray();
        const agg = _aggAll.filter(function (a) { return !isCasualReason(a._id); });   // v6.261 休閒批整批拿掉
        const byReason = agg
          .filter(function (a) { return !isSampleReason(a._id); })   // v6.213 分帳：這一份只留**異常**
          .map(function (a) { return { reason: a._id || '(未標)', n: a.n, players: (a.uids || []).length }; })
          .sort(function (x, y) { return y.n - x.n; });
        // slow-rtt 的往返時間：diag 內的 poll.rtt（v6.151 起才有）
        const rttRows = await TCDIAG.find({ ts: { $gte: since }, reason: 'slow-rtt' }).sort({ ts: -1 }).limit(200).toArray();
        const p95s = [];
        for (const r of rttRows) {
          try {
            const d = JSON.parse(r.diag || '{}');
            const rt = d && d.poll && d.poll.rtt;
            if (rt && typeof rt.p95 === 'number') p95s.push({
              ts: r.ts, email: r.email || null, p50: rt.p50, p95: rt.p95, max: rt.max, n: rt.n,
              // ⭐v6.159：client 把往返拆成 token/網路/JSON 解析/總計，另外回報 tAdopt 採納耗時、
              //   重繪代理與 longtask ⇒ 這才分得出「網路慢」與「這台裝置的主執行緒慢」。
              //   ⚠ 舊版 client 送上來的 payload **沒有** perf / env.hc / env.dm ⇒ 一律可能不存在。
              //     這裡一律正規化成 null（不要留 undefined：JSON.stringify 會把欄位整個吃掉，
              //     顯示端就分不出「舊 client」與「這欄真的是 0」）。
              perf: (d && d.perf) || null,
              hc: (d && d.env && typeof d.env.hc === 'number') ? d.env.hc : null,
              dm: (d && d.env && typeof d.env.dm === 'number') ? d.env.dm : null,
            });
          } catch (e) { /* 舊格式或壞掉的 payload 直接略過 */ }
        }
        // ⭐⭐⭐v6.213 分帳：取樣列走**完全獨立**的一份 aggregate、一份查詢、一份陣列。
        //   刻意不共用 byReason／p95s —— 共用就等於把健康樣本混進「異常次數」與「最慢的玩家」，
        //   那兩張表的意義會整個變掉（分母污染，v6.198 的教訓）。⚠ 兩邊的數字永遠不可相加。
        const sampleAgg = agg.filter(function (a) { return isSampleReason(a._id); });
        const sampleTotals = sampleAgg.reduce(function (acc, a) {
          acc.n += a.n; (a.uids || []).forEach(function (u) { acc.uidSet[u] = 1; }); return acc;
        }, { n: 0, uidSet: {} });
        // ⚠⚠ v6.261 這一發**必須**補 mode 條件：SAMPLE_REASONS 從此含 'casual-perf-sample'，
        //   不補就會把休閒的健康樣本混進錦標賽的健康對照組（正是 v6.213 要防的分母污染，只是換了一批）。
        const sampleRttRows = await TCDIAG.find({ ts: { $gte: since }, mode: { $ne: 'casual' }, reason: { $in: SAMPLE_REASONS } }).sort({ ts: -1 }).limit(200).toArray();
        const samplePerf = [];
        const _extract = function (r, out) {
          try {
            const d = JSON.parse(r.diag || '{}');
            const rt = d && d.poll && d.poll.rtt;
            out.push({
              ts: r.ts, email: r.email || null, reason: r.reason || '',
              p50: (rt && typeof rt.p50 === 'number') ? rt.p50 : null,
              p95: (rt && typeof rt.p95 === 'number') ? rt.p95 : null,
              max: (rt && typeof rt.max === 'number') ? rt.max : null,
              n: (rt && typeof rt.n === 'number') ? rt.n : null,
              perf: (d && d.perf) || null,
              hc: (d && d.env && typeof d.env.hc === 'number') ? d.env.hc : null,
              dm: (d && d.env && typeof d.env.dm === 'number') ? d.env.dm : null,
              ver: (d && typeof d.ver === 'string') ? d.ver : null,
            });
          } catch (e) { /* 被截斷／壞掉的 payload 直接略過 */ }
        };
        for (const r of sampleRttRows) _extract(r, samplePerf);
        res.json({
          hours: hours, byReason: byReason, slowRtt: p95s,
          // ⭐⭐⭐v6.213 健康對照組（低頻無條件取樣）。⚠ **不可以**與 byReason／slowRtt 相加。
          //   n=0 有兩種完全不同的可能：①這段期間真的沒有人中籤（1% × 場次數）
          //   ②玩家的畫面還沒更新到 v6.213 —— 看 `rows` 裡的 ver 分佈才分得出來。
          sample: {
            reasons: SAMPLE_REASONS,
            n: sampleTotals.n,
            players: Object.keys(sampleTotals.uidSet).length,
            perf: samplePerf,
            note: '低頻無條件取樣（每場對戰 1%）＝健康對照組，與異常指紋分開統計，兩者不可加總。',
          },
          rows: rows.map(function (r) {
            // ⭐v6.184：把伺服器寫入時記下的截斷痕跡一併回給畫面。
            //   ⚠ 舊列沒有這兩個欄位 ⇒ truncated 一律正規化成布林（undefined 會被
            //     JSON.stringify 整個吃掉，畫面就分不出「舊列」與「這列沒被切」）。
            return {
              ts: r.ts, email: r.email || null, room: r.room || '', reason: r.reason || '', diag: r.diag || '',
              truncated: r.truncated === true,
              rawLen: (typeof r.rawLen === 'number' && isFinite(r.rawLen)) ? r.rawLen : null,
            };
          }),
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ════════════════════════════════════════════════════════════════════
    // Phase1-B：賽事 collections + 報名（一次一 active 賽事；單敗淘汰 Bo1）
    // ════════════════════════════════════════════════════════════════════
    const TEVENTS = db.collection('tournamentEvents');
    // v6.120：TEVENTS 原本**除了 _id 完全沒有索引**，但 status 是全站最常被過濾的欄位
    //   （listOpenEvents 的 $ne:'finished'、排程器每 tick 的 find({status:'running'})、
    //     社群賽的 createdByPlayer + status）。賽事只增不減，久了每次都是全集合掃描。
    //   索引不改變查詢結果（只換 query plan），且只在服務啟動時建一次。
    TEVENTS.createIndex({ status: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    const TREGS = db.collection('tournamentRegistrations');
    // >>> v183-event-lastnick-cache
    // ⭐server v1.83（2026-11-14 擴容審查 P2-4）：/event 每 3 秒都查一次「本人最近一次有暱稱的報名」（索引只有 uid ⇒ mongod 要取出
    //   這個人歷來所有報名再排序），而它只在報名／取消報名時才會變。⇒ 每人記憶體快取 60 秒；三支報名端點寫入、取消報名、
    //   報名失敗回滾、刪除賽事時清掉（刪除賽事會影響很多人 ⇒ 整個清空）。上限 5000 人，超過就整個清空重來（不會無限長大）。
    //   回傳形狀與原本 `TREGS.find(...).toArray()` 完全相同（陣列，最多 1 筆）。
    //   ⚠ 失效點寫成 `if (typeof evLastNickInvalidateV183 === 'function') …`：既有守衛會把單一報名端點抽出來實跑（沒有這支 helper），
    //     正式環境一定有定義；快取失效本來就是 best-effort（最壞 60 秒後自己過期）。
    //   ⭐（審查 P3-1）世代號：查詢在途時若發生失效（例如同時報名），回來的舊結果不寫回快取（避免舊暱稱再被快取 60 秒）。
    const _evLastNickCacheV183 = new Map();
    const EV_LASTNICK_TTL_MS_V183 = 60000;
    let _evLastNickGenV183 = 0;
    function evLastNickInvalidateV183(uid) { _evLastNickGenV183++; if (uid == null) _evLastNickCacheV183.clear(); else _evLastNickCacheV183.delete(String(uid)); }
    async function evLastNickV183(uid) {
      const k = String(uid);
      const now = Date.now();
      const c = _evLastNickCacheV183.get(k);
      if (c && (now - c.at) < EV_LASTNICK_TTL_MS_V183) return c.rows;
      const gen = _evLastNickGenV183;
      const rows = await TREGS.find({ uid, name: { $nin: [null, ''] } }, { projection: { name: 1, registeredAt: 1 } }).sort({ registeredAt: -1 }).limit(1).toArray();
      if (gen !== _evLastNickGenV183) return rows;   // 在途期間有失效 ⇒ 這次結果照用，但不快取
      if (_evLastNickCacheV183.size >= 5000) _evLastNickCacheV183.clear();
      _evLastNickCacheV183.set(k, { rows, at: now });
      return rows;
    }
    // <<< v183-event-lastnick-cache
    // v6.119 效能：TREGS 從來沒有索引，但它是**永久累積**的（正常完賽不刪報名，
    //   而且 v0.84 預填暱稱、v0.90 聊天暱稱都刻意依賴歷史報名）。熱路徑全是全表掃：
    //     ・/event 每人每 3 秒 find({ uid })          ← 最痛，人數 × 歷屆報名量
    //     ・getEventShared 的 countDocuments({ eventId })、報到名單 find({ eventId })
    //   索引不可能改變查詢結果（只換 query plan），且只在服務啟動時建一次（部署本來就會重啟）。
    TREGS.createIndex({ uid: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    TREGS.createIndex({ eventId: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    const TADMIN_EMAILS = (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
    function isTournAdmin(id) { return !!(id && id.verified && id.email && TADMIN_EMAILS.includes(String(id.email).toLowerCase())); }
    // v0.40 多賽事：可同時公布多場（時間不重疊），玩家各自報名。
    //   listOpenEvents＝所有未結束賽事；getEventById＝精確定位；resolveEventFromReq＝端點優先吃 body/query 的 eventId，
    //   無 eventId 時 fallback getActiveEvent（向後相容尚未多賽事化的舊前端）。
    async function listOpenEvents() {
      return await TEVENTS.find({ status: { $ne: 'finished' } }).sort({ createdAt: 1 }).toArray();
    }
    async function getEventById(eventId) {
      if (!eventId) return null;
      return await TEVENTS.findOne({ _id: String(eventId) });
    }
    // 舊前端相容：多場開放時挑「最該顯示」的一場（running > checkin > bracket_ready > registration > draft，同階取 createdAt 最早）。
    const _EV_RANK = { running: 0, checkin: 1, bracket_ready: 2, registration: 3, draft: 4 };
    // v6.120 中央收斂：把「挑最該顯示的一場」的排序抽成純函式，讓 /event 可以直接餵 3 秒快取的
    //   openList（不必再打一次未快取的 listOpenEvents）。getActiveEvent 改呼叫它 ⇒ 排序規則只有
    //   一份，兩條路徑不會漂移。
    //   ⚠ **必須 slice() 再 sort**：呼叫端可能傳進來的是 _eventShared.openList（快取物件本身），
    //     in-place 排序會把快取的順序改成「顯示優先序」，而 /event 回傳的 events 清單依賴
    //     原本的 createdAt 順序 ⇒ 會靜默改變前端賽事列表的排列。
    function pickActiveFromList(list) {
      if (!list || !list.length) return null;
      const all = list.slice();
      all.sort((a, b) => ((_EV_RANK[a.status] != null ? _EV_RANK[a.status] : 9) - (_EV_RANK[b.status] != null ? _EV_RANK[b.status] : 9)) || ((a.createdAt || 0) - (b.createdAt || 0)));
      return all[0];
    }
    async function getActiveEvent() {
      return pickActiveFromList(await listOpenEvents());
    }
    // 端點解析目標賽事：優先 body/query 的 eventId（多賽事化的 admin/前端），否則 fallback 舊單場行為。
    async function resolveEventFromReq(req) {
      const eid = (req.body && req.body.eventId) || (req.query && req.query.eventId) || null;
      if (eid) return await getEventById(eid);
      return await getActiveEvent();
    }
    // v0.34：把 deckEntries 轉成可貼回「編輯我的牌組」匯入功能的文字格式
    function deckEntriesToText(entries, deckName) {
      const lines = ['// ' + (deckName || '牌組'), ''];
      if (Array.isArray(entries)) {
        for (const e of entries) {
          const c = TPOOL.get(String(e.cardId));
          if (c) lines.push(e.count + ' ' + (c.name || '') + ' ' + (c.setCode || '') + ' ' + (c.collectorNumber || ''));
          else lines.push(e.count + ' (未知卡 ' + e.cardId + ')');
        }
      }
      return lines.join('\n');
    }
    function deckCount(entries) {
      if (!Array.isArray(entries)) return -1;
      let n = 0; for (const e of entries) n += (e && e.count) || 0; return n;
    }

    // 玩家：目前賽事 + 我的報名狀態
    // 玩家：報到（僅報到階段；已報名者才能報到）
    app.post('/api/tournament/checkin', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'checkin')) return;   // ⭐⭐⭐v6.291 冒名報名閘（helper 定義在 tournIdentity 正下方）
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(409).json({ error: '目前沒有賽事' });
        if (ev.status !== 'checkin') return res.status(409).json({ error: '目前不在報到階段' });
        // ⭐⭐v6.160 記錄報到當下的 client 版本。
        //   ⚠⚠ **後端永遠不因為版本拒絕報到** —— 擋人的判斷只在 client，且處處 fail-open。
        //     在這裡加 gate 等於製造「玩家自己救不了自己」的死路，硬約束明文禁止。
        //   ⭐ 沒帶 ver ＝ 對方是 v6.159 以下的舊 bundle（那些版本的報到請求不送這個欄位）。
        //     這是目前**唯一**能識別出「線上還有誰停在版本閘之前」的訊號，一定要留下來。
        const _rawVer = (req.body && typeof req.body.ver === 'string') ? req.body.ver.trim().slice(0, 16) : '';
        const _clientVer = _rawVer ? (TMINVER_RE.test(_rawVer) ? _rawVer : 'invalid') : 'pre-gate';
        // ⭐⭐⭐v6.189：報到收進**同一條 seed 序列鎖**（v6.188 只收了補報名端點，
        //   同一類臨界區留兩套做法本身就是隱患）。原本的殘窗：這裡讀到 status==='checkin' 之後、
        //   TREGS 寫入之前，排程器可能剛好 CAS 成 bracket_ready 並開始 seed —— 而 seed 讀 TREGS
        //   是在鎖內，寫得再快也來不及，玩家會拿到 200 卻沒被排進賽程。
        //   收進鎖之後只剩兩種結局：報到先拿到鎖 ⇒ 寫入必定早於 seed 讀 TREGS ⇒ 一定在賽程裡；
        //   seed 先拿到鎖 ⇒ 報到拿到鎖時重讀已非 checkin ⇒ 明確 409。
        //   ⚠⚠ **權杖驗證與事件解析一律留在鎖外**：tournIdentity 會打 Firebase，是這支端點最慢的一段，
        //     收進鎖等於讓每個人排隊等別人的網路往返。鎖內只有 3 個本機 mongo 操作。
        //   ⚠ 不可重入：鎖內完全不呼叫 seedEventBracket / runInSeedChain，不會自己等自己。
        // ⚠⚠ Fable 5 審查（中）：收進全域序列鎖之後，一個**掛住不 settle** 的 mongo 操作
        //   會凍結**所有人**的報到（driver 預設 socketTimeoutMS=0 即無限，TCP 半開就是這型態）。
        //   runInSeedChain 只對 **rejection** 有兌底，對「永不 settle」沒辦法 ⇒ 臨界區自帶上限，
        //   逾時就 reject（鏈會繼續往下走，排在後面的人不會被連坐）。
        //   ⚠ 計時在**拿到鎖之後**才開始（寫在 fn 內），不會把「排隊等 seed」算進來誤殺。
        //   ⚠ 逾時不會取消底層寫入 ⇒ 可能「看到錯誤但其實已報到」，再按一次就拿到 200；
        //     反過來的「回 200 卻沒進賽程」才是不能接受的，這裡沒有製造那種情況。
        const CHECKIN_LOCK_CAP_MS = 15000;
        const out = await runInSeedChain(() => {
          const _job = (async () => {
          // 臨界區內一律重讀（鎖外讀到的 status 都可能已經過期）。
          const _fresh = await TEVENTS.findOne({ _id: ev._id }, { projection: { status: 1 } });
          if (!_fresh || _fresh.status !== 'checkin') return { code: 409, error: '報到已截止，本場賽程即將產生。' };
          const reg = await TREGS.findOne({ _id: ev._id + '__' + id.uid });
          if (!reg) return { code: 409, error: '你未報名本賽事，無法報到' };
          if (reg.autoRemovedConflict) return { code: 409, error: '你仍在其他進行中的賽事，本場已自動取消你的報名（避免同時被兩場召喚，待其他賽事結束後可再參加）。' };
          await TREGS.updateOne({ _id: reg._id }, { $set: { checkedIn: true, clientVer: _clientVer, checkedInAt: Date.now() } });
          return { ok: true };
          })();
          // Promise.race 會對兩邊都掛 handler，所以 _job 就算晚一步 reject 也不會變成 unhandledRejection。
          let _t = null;
          const _cap = new Promise((_r, _rj) => { _t = setTimeout(() => _rj(new Error('報到暫時無法處理（資料庫沒有回應），請再按一次')), CHECKIN_LOCK_CAP_MS); });
          return Promise.race([_job, _cap]).finally(() => { if (_t) clearTimeout(_t); });
        });
        if (out && out.ok) return res.json({ ok: true });
        return res.status((out && out.code) || 409).json({ error: (out && out.error) || '報到失敗' });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.69 降載：/event 是大廳最重端點——原每次呼叫 8~12 次 mongo(對每個開放賽事各 findOne+countDocuments
    //   的 N+1、重複 listOpenEvents、每個 running event 各一次 TMATCH.findOne)。輪次交替 ~50 人同時在大廳每 3s
    //   打一次 → 尖峰。改:①「共用重查詢」(所有使用者相同:開放賽事清單+每場 regCount+running events)3s TTL 快取;
    //   ②per-user(我的報名/我的對戰)改單次批次查詢(我的所有報名一次抓、跨 running 賽事用 $in 一次抓我的對戰),
    //   取代 N+1 findOne。使用者自身狀態(registered/checkedIn/myMatch)仍每請求新鮮,只有聚合(清單/count)快取 ≤3s。
    let _eventShared = { at: 0, openList: [], regCounts: {}, runningEvents: [] };
    const EVENT_SHARED_TTL_MS = 3000;
    // >>> v154-event-shared-inflight
    // ⭐server v1.54（全站 audit 2026-10-03）：3 秒快取過期的那一刻，同時抵達的請求原本**各自**重填一次
    //   （listOpenEvents ＋ 每場一次 countDocuments ＋ running 清單，全部序列）。改成：
    //   ① 同時抵達的共用同一次重填（in-flight 合併；TTL 與快取內容完全不變）；
    //   ② 重填內部改並行：running 清單與 listOpenEvents 同時發、各場 count 同時發。
    //   ⚠ 失敗時這一批拿到同一個錯誤（原本是各自失敗）；下一個請求重新嘗試。
    let _eventSharedInflight = null;
    // <<< v154-event-shared-inflight
    async function getEventShared() {
      const now = Date.now();
      if (_eventShared.at && (now - _eventShared.at) <= EVENT_SHARED_TTL_MS) return _eventShared;
      if (_eventSharedInflight) return _eventSharedInflight;   // ⭐v1.54
      _eventSharedInflight = (async () => {   // ⭐v1.54
        const [openList, runningEvents] = await Promise.all([listOpenEvents(), TEVENTS.find({ status: 'running' }).toArray()]);   // ⭐v1.54 並行
        const regCounts = {};
        const _counts = await Promise.all(openList.map((_e) => TREGS.countDocuments({ eventId: _e._id })));   // ⭐v1.54 並行
        openList.forEach((_e, _i) => { regCounts[_e._id] = _counts[_i]; });
        _eventShared = { at: now, openList, regCounts, runningEvents };
        return _eventShared;
      })();
      try { return await _eventSharedInflight; } finally { _eventSharedInflight = null; }
    }
    app.get('/api/tournament/event', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        // v6.120 降載：/event 是全站最高頻的端點（每人每 3 秒）。原本第一行 resolveEventFromReq
        //   會走 getActiveEvent → listOpenEvents，也就是**每個請求各一次未快取的**
        //   `TEVENTS.find({ status: { $ne: 'finished' } })`；而下一行的 getEventShared() 早就把
        //   **同一份清單**快取了 3 秒。改成先取 shared、再從 shared.openList 解析現行賽事。
        //   ⚠ 只改這個唯讀端點。`resolveEventFromReq` 本身一個字都不動 —— register/checkin/
        //     admin 那些**會寫入**的端點仍走未快取的新鮮讀取，絕不用 3 秒前的狀態做寫入決策。
        //   ⚠ 帶了 eventId 但不在開放清單裡（例如查看已結束的賽事）→ 仍用 getEventById 精確補查，
        //     行為與原本的 resolveEventFromReq 完全相同。
        const shared = await getEventShared();
        const _reqEid = (req.body && req.body.eventId) || (req.query && req.query.eventId) || null;
        let ev;
        if (_reqEid) ev = shared.openList.find((e) => e._id === String(_reqEid)) || await getEventById(_reqEid);
        else ev = pickActiveFromList(shared.openList);
        // per-user：一次抓我的所有報名（取代原對每個開放賽事各一次 findOne 的 N+1）
        // v6.119 降載：以前這裡把「本人所有歷屆報名」的完整 doc（含各 60 張 deckEntries）
        //   整包拉回來，但 handler 只用到 eventId/name/deckName/checkedIn/autoRemovedConflict/
        //   registeredAt，**只有「當前賽事那一筆」需要 deckEntries**（算 deckCount）。
        //   老玩家累積數十筆報名 ≈ 每 3 秒白拉上百 KB。改成 projection 掉 deckEntries，
        //   需要的那一筆再用 _id 點查補回（走主鍵，極便宜）。
        // >>> v154-event-myregs
        // ⭐server v1.54（全站 audit 2026-10-03）：原本每 3 秒把本人**全部歷屆報名**整批讀回來（TREGS 只增不減，
        //   老玩家數百筆、隨時間線性變大），實際只用到「開放中賽事（＋這次查的那場）」的幾筆，和「最近一次的暱稱」。
        //   改成兩發並行：① 用主鍵 `${eventId}__${uid}`（三支報名端點都用這個 _id）只取那幾筆，順便帶回 deckEntries
        //   （省掉原本的 _regDeck 補查）；② 取最近一次有暱稱的那一筆（只投影 name／registeredAt、limit 1）。
        //   ⚠ 輸出欄位與原本逐一相同；同一 registeredAt 的極端並列時暱稱取哪一筆可能不同（原本也沒有定義）。
        const _myRegIds = [...new Set([...shared.openList.map((_e) => _e._id), ...(ev ? [ev._id] : [])])].map((_eid) => String(_eid) + '__' + id.uid);
        const [myRegs, _lastRegs] = await Promise.all([
          _myRegIds.length ? TREGS.find({ _id: { $in: _myRegIds } }).toArray() : Promise.resolve([]),
          evLastNickV183(id.uid),   // ⭐v1.83 每人 60 秒快取（報名／取消時清掉）
        ]);
        // <<< v154-event-myregs
        const myRegBy = new Map(myRegs.map((r) => [r.eventId, r]));
        let me = { registered: false, checkedIn: false };
        if (ev) {
          const reg = myRegBy.get(ev._id);
          if (reg) me = { registered: true, checkedIn: !!reg.checkedIn, deckCount: deckCount(reg.deckEntries), name: reg.name, deckName: reg.deckName || null, autoRemovedConflict: !!reg.autoRemovedConflict, dropped: !!reg.dropped, lateJoin: !!reg.lateJoin };   // ⭐v1.54 deckEntries 隨主鍵查詢一起回來
        }
        // v0.84 預填暱稱:附「最近一次報名的暱稱」供前端未報名任何賽事時預填;從沒報過退帳號顯示名 id.name
        const _lastReg = _lastRegs[0];   // ⭐v1.54 改由資料庫排序取最新一筆
        me.lastName = (_lastReg && _lastReg.name) || id.name || null;
        let regCount = 0;
        if (ev) regCount = (shared.regCounts[ev._id] != null) ? shared.regCounts[ev._id] : await TREGS.countDocuments({ eventId: ev._id });
        // myMatch：跨所有 running 賽事，一次 $in 查詢我的未完成對戰（取代每 running event 各一次 findOne）
        let myMatch = null;
        // ⭐v6.214②：讀一次設定給下面的 noShowDeadline 用。讀不到就傳 null ⇒ noShowGraceMin
        //   回 base ⇒ 與 v6.213 逐字相同（fail-open：設定掛掉時只會變回比較寬鬆的舊值）。
        let _nsTuneForEvent = null;
        try { _nsTuneForEvent = await noShowConfig(); } catch (e) { /* 用 base */ }
        if (shared.runningEvents.length) {
          const _runIds = shared.runningEvents.map((e) => e._id);
          const _myMatches = await TMATCH.find({ eventId: { $in: _runIds }, status: { $ne: 'done' }, p1uid: { $ne: null }, p2uid: { $ne: null }, $or: [{ p1uid: id.uid }, { p2uid: id.uid }] }).toArray();
          for (const _e of shared.runningEvents) {
            const mm = _myMatches.find((m) => m.eventId === _e._id && m.round === _e.currentRound);
            if (mm) {
              const cdMin = (_e.roundCountdownMin != null ? _e.roundCountdownMin : 3);
              // ⭐v6.214②：這裡算的是玩家**看到的**倒數，必須與排程器判負用的是同一支函式、
              //   同一份設定，否則就會出現「畫面說還有 2 分鐘、伺服器已經判你輸」。
              const nsMin = noShowGraceMin(_e.noShowMin, _nsTuneForEvent);
              const enterOpenAt = (_e.roundStartedAt || 0) + cdMin * 60000;
              const mySeat = (mm.p1uid === id.uid) ? 0 : 1;
              myMatch = { matchId: mm._id, eventId: _e._id, round: mm.round, oppName: (mm.p1uid === id.uid ? mm.p2name : mm.p1name), enterOpenAt, noShowDeadline: enterOpenAt + nsMin * 60000, entered: !!(mm.entered && mm.entered[mySeat]), roomId: mm.roomId || null };
              break;
            }
          }
        }
        // v0.40：附上所有開放中賽事清單（多賽事前端用；舊前端忽略此欄、仍讀單一 event）
        const _events = shared.openList.map((_e) => {
          const _reg = myRegBy.get(_e._id);
          return { _id: _e._id, name: _e.name, status: _e.status, maxPlayers: _e.maxPlayers, regCount: shared.regCounts[_e._id] || 0, registrationOpenAt: _e.registrationOpenAt || null, registrationCloseAt: _e.registrationCloseAt || null, roundLimitMin: _e.roundLimitMin, currentRound: _e.currentRound, rounds: _e.rounds, championName: _e.championName || null, registered: !!_reg, checkedIn: !!(_reg && _reg.checkedIn), autoRemovedConflict: !!(_reg && _reg.autoRemovedConflict), dropped: !!(_reg && _reg.dropped), lateJoin: !!(_reg && _reg.lateJoin), myDeckName: (_reg && _reg.deckName) || null, myName: (_reg && _reg.name) || null, checkInDeadline: _e.checkInDeadline || null, format: _e.format || 'single-elim', swissRounds: _e.swissRounds || null, topCut: _e.topCut || null, createdByPlayer: !!_e.createdByPlayer, minPlayers: _e.minPlayers || null, proposerName: _e.proposerName || null, isProposer: !!(_e.proposerUid && _e.proposerUid === id.uid) };
        });
        // v0.78 輪空玩家也看倒數:無 myMatch 時查我本輪的輪空 match(bye,p1uid=我),回輪次進場窗(enterOpenAt)供前端顯示倒數+提示可觀戰。
        let myBye = null;
        if (!myMatch && shared.runningEvents.length) {
          const _runIdsB = shared.runningEvents.map((e) => e._id);
          const _byes = await TMATCH.find({ eventId: { $in: _runIdsB }, bye: true, p1uid: id.uid }).toArray();
          for (const _e of shared.runningEvents) {
            const _bm = _byes.find((m) => m.eventId === _e._id && m.round === _e.currentRound);
            if (_bm) { const _cd = (_e.roundCountdownMin != null ? _e.roundCountdownMin : 3); myBye = { eventId: _e._id, round: _bm.round, enterOpenAt: (_e.roundStartedAt || 0) + _cd * 60000 }; break; }
          }
        }
        // ⭐v6.160 報到版本閘門檻。關閉／未設定 ⇒ 回空字串 ⇒ client 不擋任何人。
        //   ⚠ 這個值最長會有 ~13 秒的延遲才生效（minVerConfig 10 秒 TTL ＋ /event 3 秒共用快取），
        //     admin 改完別急著判定「沒生效」。
        let _mvc = null;
        try { _mvc = await minVerConfig(); } catch (e) { /* 讀不到 ⇒ 當作沒設定，不擋人 */ }
        const _minClientVer = (_mvc && _mvc.enabled) ? (_mvc.min || '') : '';
        res.json({ event: ev || null, me, regCount, isAdmin: isTournAdmin(id), myMatch, myBye, events: _events, minClientVer: _minClientVer, serverNow: Date.now() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 玩家：報名（鎖定牌組，一帳號一名額）
    app.post('/api/tournament/register', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'register')) return;   // ⭐⭐⭐v6.291 冒名報名閘（helper 定義在 tournIdentity 正下方）
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(409).json({ error: '目前沒有開放報名的賽事' });
        if (ev.status !== 'registration') return res.status(409).json({ error: '目前不在報名階段' });
        const deckEntries = req.body && req.body.deckEntries;
        if (deckCount(deckEntries) !== 60) return res.status(400).json({ error: '牌組需為 60 張' });
        { const _deckBad = tournDeckIssue(deckEntries, req.body && req.body.deckName); if (_deckBad) return res.status(400).json({ error: _deckBad }); }   // ⭐v1.53 完整規則（/register）
        const nickname = String((req.body && req.body.name) || '').replace(/\s+/g, ' ').trim().slice(0, 16);
        if (!nickname) return res.status(400).json({ error: '請填寫錦標賽暱稱' });
        const regId = ev._id + '__' + id.uid;
        const existing = await TREGS.findOne({ _id: regId });
        if (existing) return res.status(409).json({ error: '你已經報名了（牌組已鎖定，整賽不可更換）' });
        // 人數上限（maxPlayers=null 表示不限）
        if (ev.maxPlayers != null) {
          const cnt = await TREGS.countDocuments({ eventId: ev._id });
          if (cnt >= ev.maxPlayers) return res.status(409).json({ error: '報名人數已滿（' + ev.maxPlayers + ' 人）' });
        }
        const deckName = String((req.body && req.body.deckName) || '').slice(0, 40);
        const cp = String((req.body && req.body.coinPref) || 'random');
        const coinPref = (cp === 'first' || cp === 'second') ? cp : 'random'; // 硬幣勝出時 先攻/後攻/隨機
        // ⭐v6.276 套牌戰績（P3a）：client（v6.277+）報名可附 deckId。⚠⚠ 純 additive ——
        //   沒送／不合格／淨化 helper 取不到（跨 IIFE：v0.94/v1.01/v6.269 教訓，handler 執行時
        //   才從 app.locals 取）⇒ **欄位缺席**（絕不寫 null；缺席才是「舊 client」的唯一表示法，
        //   也才不會被歸檔側的 sparse 索引收進去）。既有欄位一個字都不動、絕不因 deckId 擋報名。
        const _sanDid = (app.locals && app.locals._sanitizeDeckId) || null;
        const _deckId = _sanDid ? _sanDid(req.body && req.body.deckId) : null;
        await TREGS.insertOne({ _id: regId, eventId: ev._id, uid: id.uid, email: id.email || null, name: nickname, deckName, deckEntries, coinPref, checkedIn: false, registeredAt: Date.now(), ...(_deckId ? { deckId: _deckId } : {}) });
        if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(id.uid);   // ⭐v1.83 最近暱稱快取失效
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ⭐⭐⭐v6.188 補報名＋直接報到（站長核准，網站賽與社群賽都開放）。
    //   報到階段才發現「啊我忘了報名」的人，過去只能乾等下一場；此時賽程還沒產生，收進來零成本。
    //   ⚠⚠ 這支端點唯一的死線是「絕不能有顯示成功卻沒排進賽程」：
    //     ①驗證**完全複用** /register（60 張、暱稱、coinPref、maxPlayers）—— 不另寫一套會漂移的規則。
    //     ②**單筆 insertOne** 一次寫到位（checkedIn:true ＋ lateJoin:true），不做「先報名再報到」兩段
    //       （兩段之間掉線＝報了名沒報到，比不給補報還糟）。
    //     ③整段跑在 **seed 序列鎖** 內，與 _seedEventBracketImpl 讀 TREGS 互斥；
    //       寫入後**再讀一次 status**，已非 checkin 就把剛寫的 reg 刪掉並回 409。
    //       兩者合起來只會有兩種結局：**要嘛被收進賽程、要嘛明確被拒**。
    //       （單靠重讀是不夠的：若 seed 已把 regs 讀進記憶體，我們刪了 reg 它照樣把人排進賽程
    //         ⇒ 那才是最惡劣的「TREGS 沒人、TMATCH 有人」孤兒。序列鎖就是為了排除這個交錯。）
    //   ⚠ 窗口關閉點沿用既有那次 checkin→bracket_ready 的 CAS，這裡不新增任何關閉邏輯。
    app.post('/api/tournament/register-and-checkin', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'register-and-checkin')) return;   // ⭐⭐⭐v6.291 冒名報名閘（helper 定義在 tournIdentity 正下方）
        // ⚠ 走 resolveEventFromReq（TEVENTS.findOne 新鮮讀），**不是** /event 那份 3 秒共用快取——
        //   會寫入的端點絕不用 3 秒前的狀態做決策（見 getEventShared 上方註解）。
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(409).json({ error: '目前沒有賽事' });
        if (ev.status !== 'checkin') return res.status(409).json({ error: '目前不在報到階段' });
        // ── 驗證：與 /register 逐條相同 ──
        const deckEntries = req.body && req.body.deckEntries;
        if (deckCount(deckEntries) !== 60) return res.status(400).json({ error: '牌組需為 60 張' });
        { const _deckBad = tournDeckIssue(deckEntries, req.body && req.body.deckName); if (_deckBad) return res.status(400).json({ error: _deckBad }); }   // ⭐v1.53 完整規則（/register-and-checkin）
        const nickname = String((req.body && req.body.name) || '').replace(/\s+/g, ' ').trim().slice(0, 16);
        if (!nickname) return res.status(400).json({ error: '請填寫錦標賽暱稱' });
        const deckName = String((req.body && req.body.deckName) || '').slice(0, 40);
        const cp = String((req.body && req.body.coinPref) || 'random');
        const coinPref = (cp === 'first' || cp === 'second') ? cp : 'random';
        const _rawVer = (req.body && typeof req.body.ver === 'string') ? req.body.ver.trim().slice(0, 16) : '';
        const _clientVer = _rawVer ? (TMINVER_RE.test(_rawVer) ? _rawVer : 'invalid') : 'pre-gate';
        // ⭐v6.276：deckId 同 /register（純 additive；沒送／不合格／取不到 helper ⇒ 欄位缺席）。
        const _sanDid = (app.locals && app.locals._sanitizeDeckId) || null;
        const _deckId = _sanDid ? _sanDid(req.body && req.body.deckId) : null;
        const regId = ev._id + '__' + id.uid;
        const out = await runInSeedChain(async () => {
          // 臨界區內一律重讀，鎖外讀到的值都可能過期。
          const _fresh0 = await TEVENTS.findOne({ _id: ev._id }, { projection: { status: 1 } });
          if (!_fresh0 || _fresh0.status !== 'checkin') return { code: 409, error: '報到已截止，本場賽程即將產生。' };
          const existing = await TREGS.findOne({ _id: regId });
          if (existing) {
            // 三條分支之二：被衝突剔除者一律拒絕（與 /checkin 同一套說法，不給他從側門回來）。
            if (existing.autoRemovedConflict) return { code: 409, error: '你仍在其他進行中的賽事，本場已自動取消你的報名（避免同時被兩場召喚，待其他賽事結束後可再參加）。' };
            // 三條分支之一：既有報名者走既有 /checkin，不從這裡蓋掉他鎖定的牌組。
            return { code: 409, error: '你已經報名了（牌組已鎖定），請直接按「✋ 我要報到」。' };
          }
          // 三條分支之三：人數上限（maxPlayers=null 表不限）—— 與 /register 同一條規則。
          if (ev.maxPlayers != null) {
            const cnt = await TREGS.countDocuments({ eventId: ev._id });
            if (cnt >= ev.maxPlayers) return { code: 409, error: '報名人數已滿（' + ev.maxPlayers + ' 人）' };
          }
          const _now = Date.now();
          await TREGS.insertOne({
            _id: regId, eventId: ev._id, uid: id.uid, email: id.email || null, name: nickname,
            deckName, deckEntries, coinPref, checkedIn: true, lateJoin: true,
            registeredAt: _now, checkedInAt: _now, clientVer: _clientVer,
            ...(_deckId ? { deckId: _deckId } : {}),
          });
          if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(id.uid);   // ⭐v1.83 最近暱稱快取失效（遲到報名）
          // ⚠⚠ 這一手把 TOCTOU 關死：窗口若在我們寫入的同時關上，就把自己收回去並明確拒絕。
          const _fresh1 = await TEVENTS.findOne({ _id: ev._id }, { projection: { status: 1 } });
          if (!_fresh1 || _fresh1.status !== 'checkin') {
            await TREGS.deleteOne({ _id: regId });
            if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(id.uid);   // ⭐v1.83 最近暱稱快取失效（回滾）
            return { code: 409, error: '報到已截止，本場賽程即將產生。' };
          }
          return { ok: true };
        });
        if (out && out.ok) return res.json({ ok: true, lateJoin: true });
        return res.status((out && out.code) || 409).json({ error: (out && out.error) || '補報名失敗' });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.53 玩家發起社群賽。
    app.post('/api/tournament/propose', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!id.email) return res.status(403).json({ error: '發起社群賽需要 email 帳號（不開放匿名）' });
        const b = req.body || {};
        const now = Date.now();
        const deckEntries = b.deckEntries;
        if (deckCount(deckEntries) !== 60) return res.status(400).json({ error: '牌組需為 60 張' });
        { const _deckBad = tournDeckIssue(deckEntries, b.deckName); if (_deckBad) return res.status(400).json({ error: _deckBad }); }   // ⭐v1.53 完整規則（/propose）
        const nickname = String(b.nickname || '').replace(/\s+/g, ' ').trim().slice(0, 16);
        if (!nickname) return res.status(400).json({ error: '請填寫錦標賽暱稱' });
        const fmt = (b.format === 'swiss' || b.format === 'swiss-then-cut') ? 'swiss-then-cut' : 'single-elim';
        // v0.95 新增 5 分鐘：給「已經在聊天室約好人、只想快點走完流程」的情境。
        //   ⚠白名單與前端的下拉必須同時更新，否則前端送 5 會被這裡靜默 fallback 成 30。
        const rallyMin = [5, 15, 30, 60].includes(Number(b.rallyMin)) ? Number(b.rallyMin) : 30;
        const minPlayers = fmt === 'swiss-then-cut' ? 8 : 4;
        // 全站同時僅 1 個社群賽
        const liveComm = await TEVENTS.findOne({ createdByPlayer: true, status: { $ne: 'finished' } });
        if (liveComm) return res.status(409).json({ error: '目前已有一場社群賽進行中，請等它結束後再發起。' });
        // v0.97 Wilson 裁定：**取消發起者冷卻**，社群賽可連續發起。
        //   ⚠原本這裡有一段「30 分鐘冷卻」，但它其實**從來沒有生效過**——判斷依據是
        //   `myLast[0].finishedAt`，而全檔 12 個把賽事設成 status:'finished' 的寫入點
        //   **沒有任何一處**寫過 TEVENTS.finishedAt（finishedAt 只寫進 TCHAMPS / TARCHIVE）。
        //   也就是說線上行為一直都是「沒有冷卻」，這段只是誤導人的死碼，直接移除讓程式碼與實際一致。
        //   濫用防護仍在：**全站同時只允許 1 場社群賽**（上面那道 liveComm 檢查）。
        // v0.70：官方＋社群賽改為可並行舉辦，原「官方賽事避讓」(開賽前 1h / 進行中禁辦) 已移除。
        //   同一玩家被兩場同時召喚的問題改由 seedEventBracket 開賽配對前自動移除較晚那場的重複玩家處理。
        // 建賽事 + 自動把發起者報名
        const ev = {
          _id: 'evt_' + now.toString(36) + Math.random().toString(36).slice(2, 6),
          createdAt: now,
          name: String(b.eventName || (nickname + ' 的社群賽')).slice(0, 60),
          format: fmt, bestOf: 1,
          createdByPlayer: true, proposerUid: id.uid, proposerName: nickname, minPlayers,
          status: 'registration',
          registrationOpenAt: null, registrationCloseAt: now + rallyMin * 60000,
          maxPlayers: null, roundLimitMin: 25, noShowMin: 5, roundCountdownMin: 3,
          checkInEnabled: true, currentRound: 0,
          createdBy: id.email || id.uid,
        };
        if (fmt === 'swiss-then-cut') { ev.swissRounds = 0; ev.topCut = 0; ev.phase = 'swiss'; }
        await TEVENTS.insertOne(ev);
        // ⭐v6.276：發起者自動報名同樣可附 deckId（純 additive；規則同 /register）。
        const _sanDid = (app.locals && app.locals._sanitizeDeckId) || null;
        const _deckId = _sanDid ? _sanDid(b.deckId) : null;
        const cp0 = String(b.coinPref || 'random');
        await TREGS.insertOne({ _id: ev._id + '__' + id.uid, eventId: ev._id, uid: id.uid, email: id.email || null, name: nickname, deckName: String(b.deckName || '').slice(0, 40), deckEntries, coinPref: (cp0 === 'first' || cp0 === 'second') ? cp0 : 'random', checkedIn: false, registeredAt: now, ...(_deckId ? { deckId: _deckId } : {}) });
        if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(id.uid);   // ⭐v1.83 最近暱稱快取失效
        await postSystemChat('📣 玩家發起社群賽「' + ev.name + '」（' + (fmt === 'swiss-then-cut' ? '瑞士制+TopCut' : '單淘汰') + '）！募集 ' + rallyMin + ' 分鐘、期間都可報名，時間到達 ' + minPlayers + ' 人以上就能開賽，快來「響應」報名～');
        // v0.98 推播給全站（排除發起者本人；已關閉此類通知者不推）。
        //   Wilson 裁定內容＝賽事名稱＋賽制與開賽門檻＋募集剩餘時間（不含發起人暱稱），
        //   （原 v0.98 是「對戰中也推」，Wilson 於 v0.99 更正為跳過。）
        //   fire-and-forget：推播失敗絕不能影響賽事建立本身。
        //   v0.99 Wilson 更正:**跳過正在對戰中的玩家**(錦標賽與休閒皆是),不打擾比賽中的人。
        void (async () => {
          const busy = await getBusyUids();
          await broadcastPush({
            title: '📣 有人發起社群賽',
            body: ev.name + '｜' + (fmt === 'swiss-then-cut' ? '瑞士制+TopCut' : '單淘汰')
              + '・滿 ' + minPlayers + ' 人開賽・' + rallyMin + ' 分鐘內募集',
            tag: 'ptcg-t-community',
            url: '/game?tournament=1',
          }, { excludeUid: id.uid, excludeUids: busy, prefKey: 'notifyCommunity' });
        })();
        res.json({ ok: true, event: ev });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 玩家：退賽（僅報名階段）
    app.post('/api/tournament/unregister', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'unregister')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        const ev = await resolveEventFromReq(req);
        if (!ev || ev.status !== 'registration') return res.status(409).json({ error: '目前無法退賽' });
        await TREGS.deleteOne({ _id: ev._id + '__' + id.uid });
        if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(id.uid);   // ⭐v1.83 最近暱稱快取失效（取消報名）
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // v0.55 發起者取消社群賽（僅 createdByPlayer 社群賽、報名階段、報名人數未達門檻；
    //   原子搶占 status registration→finished 防與 scheduler 開賽競態；釋放全站 1 場名額）
    app.post('/api/tournament/cancel-proposal', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'cancel-proposal')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        const ev = await resolveEventFromReq(req);
        if (!ev || !ev.createdByPlayer) return res.status(404).json({ error: '找不到社群賽' });
        if (ev.proposerUid !== id.uid) return res.status(403).json({ error: '只有發起者本人可以取消這場社群賽' });
        if (ev.status !== 'registration') return res.status(409).json({ error: '比賽已開始，無法取消' });
        const minP = ev.minPlayers || 4;
        const regN = await TREGS.countDocuments({ eventId: ev._id });
        if (regN >= minP) return res.status(409).json({ error: '報名人數已達門檻（' + regN + '/' + minP + ' 人），比賽即將開始，無法取消' });
        // 原子搶占：只有「仍在 registration」才取消，避免與排程器同一刻開賽的競態
        const r = await TEVENTS.updateOne({ _id: ev._id, status: 'registration' }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } });
        if (r.matchedCount !== 1) return res.status(409).json({ error: '比賽狀態剛變更，無法取消（可能已達門檻開賽）' });
        await postSystemChat('🚫 發起者取消了社群賽「' + ev.name + '」（報名 ' + regN + '/' + minP + ' 人，未達門檻）。');
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 管理員：建立賽事
    // v6.153 玩家端遮蔽開關（預設關閉）。⚠ 開啟前請留意：遮蔽會讓「前端自己攔截去讀對手隱藏區」
    //   的卡片相依浮現（v6.150 已修過 concealed picker 那一類，但無法保證沒有漏網的）。
    app.get('/api/tournament/admin/redact', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        res.json({ enabled: await redactEnabled() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/redact', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        if (typeof b.enabled !== 'boolean') return res.status(400).json({ error: '需要 enabled（true/false）' });
        await TCONFIG.updateOne({ _id: 'redactState' }, { $set: { enabled: b.enabled } }, { upsert: true });
        _redactAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, enabled: await redactEnabled() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v6.152 長輪詢灰度開關。⚠ 開之前務必在測試站實測：pm2 instance 數／隧道 idle timeout／連線數。
    //   held 是「現在掛著幾條」，開啟後拿它觀察負載。
    app.get('/api/tournament/admin/longpoll', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        res.json({ config: await lpConfig(), held: _lpHeld, rooms: _lpWaiters.size });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/longpoll', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        const $set = {};
        if (typeof b.enabled === 'boolean') $set.enabled = b.enabled;
        if (b.maxWaitMs != null) $set.maxWaitMs = Number(b.maxWaitMs);
        if (b.pollMs != null) $set.pollMs = Number(b.pollMs);
        if (b.maxHold != null) $set.maxHold = Number(b.maxHold);
        if (Object.keys($set).length === 0) return res.status(400).json({ error: '沒有可更新的欄位（enabled / maxWaitMs / pollMs / maxHold）' });
        await TCONFIG.updateOne({ _id: 'longPoll' }, { $set }, { upsert: true });
        _lpCfgAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, config: await lpConfig() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ⭐⭐⭐v6.214② 未進場容許窗（**預設開啟**；關掉就退回 v6.213 的行為）。
    //   ⚠ 這支只調「未進場容許窗」，不動休息倒數 roundCountdownMin、也不動閒置判負 idleForfeitMin
    //     ——那兩個是 per-event 設定，請在「賽事設定」裡改。
    app.get('/api/tournament/admin/noshow', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        res.json({ config: await noShowConfig(), floorMin: NOSHOW_FLOOR_MIN, defaultMin: TNS_DEFAULT.minutes });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/noshow', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        const $set = {};
        if (typeof b.enabled === 'boolean') $set.enabled = b.enabled;
        if (b.minutes != null && b.minutes !== '') {
          const _m = Number(b.minutes);
          // ⚠ 明確回 400 而不是靜默夾到地板：「站長想設 1 分鐘」與「系統只給 2 分鐘」必須分得出來。
          if (!isFinite(_m) || _m < NOSHOW_FLOOR_MIN || _m > 60) {
            return res.status(400).json({ error: '容許窗需為 ' + NOSHOW_FLOOR_MIN + ' ~ 60 分鐘（硬地板是為了不誤判正常玩家）' });
          }
          $set.minutes = _m;
        }
        if (Object.keys($set).length === 0) return res.status(400).json({ error: '沒有可更新的欄位（enabled / minutes）' });
        await TCONFIG.updateOne({ _id: 'noShowTune' }, { $set }, { upsert: true });
        _nsCfgAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, config: await noShowConfig() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ⭐⭐⭐v6.160 報到版本閘（預設關閉的灰度旗標）。
    //   ⚠⚠ 這支只設定「門檻」；**擋人的判斷全在 client**，而且每一條失敗路徑都 fail-open。
    //     所以即使把 min 誤填成 '99.0'，結果也只是所有玩家被提示一次、按逃生鈕照樣報到，
    //     不會有人被鎖在賽外。（admin 頁會拿現行部署版本對照並紅字警告。）
    //   ⚠⚠ 門檻**只對 v6.160 以上的 client 生效** —— 更舊的 bundle 沒有那段程式碼。
// >>> v6384-public-min-client-version
    // ⭐⭐⭐v6.384 休閒（一般）對戰的版本閘：建立房間／加入／觀戰之前也要比對得到版本。
    //   ⚠⚠ 門檻與錦標賽**共用同一份設定**（站長 2026-09-14 裁定）⇒ 這一支只是把既有的
    //     `minVerConfig()` 開一個**公開**出口，站上仍然只有一份判準（Rule 38）。
    //     絕不可以在這裡自己讀 TCONFIG 或自己寫一份預設值 —— 那就是第二份判準。
    //   ⚠⚠ **公開＝不驗身分**：休閒對戰可以匿名玩，而站長裁定「所有人都擋（含匿名）」，
    //     匿名玩家沒有 Firebase token ⇒ 這支不能要求認證。回應只有「門檻版本號」這個
    //     公開常數，不含任何玩家資料、不因請求者而異 ⇒ 沒有任何可洩漏的東西。
    //   ⚠⚠ 擋人的判斷一樣**全部在 client**、每一條失敗路徑都 fail-open（v6.160 的硬約束
    //     原封不動延用）：這支端點掛掉、回 500、回 HTML、回垃圾值 ⇒ client 解析不出來
    //     ⇒ `isClientTooOld` 回 false ⇒ **不擋任何人**。所以 catch 也回「不擋」的形狀，
    //     而不是回 500 —— 讓 client 少一條要處理的例外路徑。
    //   ⚠ `Cache-Control: max-age=10` 與 `minVerConfig()` 自己的 10 秒記憶體快取同級：
    //     站長在後台改門檻後，最壞 10 秒（快取）＋10 秒（CDN）內全站生效。
    app.get('/api/client-min-version', async (req, res) => {
      try {
        const cfg = await minVerConfig();
        res.set('Cache-Control', 'public, max-age=10');
        res.json({ enabled: cfg.enabled === true, min: cfg.min || '' });
      } catch (e) {
        // fail-open：讀不到設定就回「沒有門檻」，client 於是不擋任何人。
        res.json({ enabled: false, min: '' });
      }
    });
// <<< v6384-public-min-client-version
    app.get('/api/tournament/admin/minclientver', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        res.json({ config: await minVerConfig() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/minclientver', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const b = req.body || {};
        const $set = {};
        if (typeof b.enabled === 'boolean') $set.enabled = b.enabled;
        if (b.min != null) {
          // ⚠ 一律存成**字串**。存成數字的話 6.150 會被 Mongo 收成 6.15；十進位語義下雖然相等，
          //   但 admin 頁再讀回來會顯示成 '6.15'，看起來像被偷改過。
          const _m = String(b.min).trim();
          if (_m !== '' && !TMINVER_RE.test(_m)) return res.status(400).json({ error: '版本格式需為 主版.次版（例 6.160）' });
          $set.min = _m;
        }
        if (Object.keys($set).length === 0) return res.status(400).json({ error: '沒有可更新的欄位（enabled / min）' });
        // 開啟但沒有有效門檻 ＝ 什麼都擋不到，直接講明而不是靜默假開。
        if ($set.enabled === true) {
          const _eff = ($set.min != null) ? $set.min : ((await minVerConfig()).min || '');
          if (!TMINVER_RE.test(_eff)) return res.status(400).json({ error: '要啟用請同時填寫最低版本（例 6.160）' });
        }
        await TCONFIG.updateOne({ _id: 'minClientVer' }, { $set }, { upsert: true });
        _mvCfgAt = 0;   // 立刻失效，不必等 10 秒快取
        res.json({ ok: true, config: await minVerConfig() });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/event/create', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可建立賽事' });
        // v0.40：移除「一次只辦一個」限制 — 可同時公布多場（時間不重疊），玩家各自報名。
        const b = req.body || {};
        // ⭐v1.50：組賽事文件＋寫入 DB 收斂成中央 insertTournamentEvent（見 v150-daily-tournament 區塊）——
        //   每日一鍵建立（/event/create-daily）走**同一份**，欄位與預設值永遠不會兩邊漂移（Rule 38）。
        const ev = await insertTournamentEvent(b, id);
        res.json({ ok: true, event: ev });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // >>> v150-daily-tournament
    // ⭐⭐ server patch v1.50／admin v1.77：每日固定網站賽「一鍵建立」（站長需求）
    //
    // 站長每天手動建兩場：「網站賽-N【19:00 單敗淘汰】」與「網站賽-N+1【21:00 瑞士制】」。
    // ⚙ 場次編號只存在**名稱字串**裡（系統沒有編號欄位）⇒ 自動接號＝掃「官方賽事的名稱」取最大號 +1。
    //   ⚠ 一定要濾掉社群自辦賽（createdByPlayer／communityEvent）：玩家可以自訂賽名，會汙染編號。
    //   ⚠ 掃三個來源：賽事（TEVENTS，含已結束的）、名人堂（TCHAMPS）、歸檔（TARCHIVE）——
    //     只掃其中一個，會在「賽事被手動刪掉」或「賽事還沒完賽」時接到重複的號。
    // ⚙ 時間一律用**台北時間**算（VM 的 TZ 是 UTC，用 new Date().getHours() 會差 8 小時）。
    // ⚙ 系統沒有「開始時間」欄位：名稱裡的 19:00／21:00 ＝**報名截止時間**（到點 → 報到 → 倒數 → 開打）。
    // ⚙ 站長裁定（3 問）：報名開始留空（＝立即開放）；其他參數沿用最近一場同賽制的網站賽；按下後先跳確認視窗。
    const TDAILY_TZ_MIN = 480;                       // 台北 UTC+8
    const TDAILY_SCAN_LIMIT = 300;                   // 每個來源只掃最近 300 筆（每天 2 場 ⇒ 約 150 天），不做全集合掃描
    const TDAILY_SLOTS = [
      { hour: 19, minute: 0, label: '單敗淘汰', format: 'single-elim' },
      { hour: 21, minute: 0, label: '瑞士制', format: 'swiss' },
    ];
    // 名稱 → 場次編號（全形－、破折號都認）。沒有編號回 null。
    //   ⚠ 只認 v6.110 更名後的現行場次名（test-v6110 守著「使用者可見字串不得出現舊稱」）；
    //   實查線上名人堂，現行賽事名一律是「網站賽-N」，而更早的舊名編號都比現行小 ⇒ 不影響接號。
    const TDAILY_NAME_RE = /^\s*網站賽\s*[-－—]\s*(\d{1,5})/;
    function dailyNoOf(name) {
      const m = TDAILY_NAME_RE.exec(String(name == null ? '' : name));
      if (!m) return null;
      const n = Number(m[1]);
      return Number.isFinite(n) && n > 0 ? n : null;
    }
    function dailySlotHHMM(slot) {
      const hh = String(slot.hour), mm = String(slot.minute);
      return (hh.length < 2 ? '0' + hh : hh) + ':' + (mm.length < 2 ? '0' + mm : mm);
    }
    function dailyEventName(no, slot) { return '網站賽-' + no + '【' + dailySlotHHMM(slot) + ' ' + slot.label + '】'; }
    /** 「今天（台北）的 HH:MM」的 epoch 毫秒。⚠ 不讀伺服器時區，全程 getUTC*。 */
    function dailySlotCloseAt(nowMs, slot) {
      const shifted = new Date(Number(nowMs) + TDAILY_TZ_MIN * 60000);
      return Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), slot.hour, slot.minute, 0, 0)
        - TDAILY_TZ_MIN * 60000;
    }
    /** 三個來源各掃最近 N 筆，回 { evs（賽事，含設定欄位）, maxNo（目前最大場次編號；掃不到＝0）}。 */
    async function dailyScanSources() {
      const evs = await TEVENTS.find({ createdByPlayer: { $ne: true } },
        { projection: { name: 1, status: 1, format: 1, registrationCloseAt: 1, createdAt: 1,
          maxPlayers: 1, roundLimitMin: 1, noShowMin: 1, roundCountdownMin: 1, swissRounds: 1, topCut: 1, topCutAuto: 1, swissRoundsAuto: 1 } })   // ⭐v1.65 topCutAuto／swissRoundsAuto
        .sort({ createdAt: -1 }).limit(TDAILY_SCAN_LIMIT).toArray();
      const chs = await TCHAMPS.find({ communityEvent: { $ne: true } }, { projection: { eventName: 1, finishedAt: 1 } })
        .sort({ finishedAt: -1 }).limit(TDAILY_SCAN_LIMIT).toArray();
      const ars = await TARCHIVE.find({ communityEvent: { $ne: true } }, { projection: { eventName: 1, finishedAt: 1 } })
        .sort({ finishedAt: -1 }).limit(TDAILY_SCAN_LIMIT).toArray();
      let maxNo = 0;
      const bump = (n) => { if (n != null && n > maxNo) maxNo = n; };
      for (const e of evs) bump(dailyNoOf(e && e.name));
      for (const c of chs) bump(dailyNoOf(c && c.eventName));
      for (const a of ars) bump(dailyNoOf(a && a.eventName));
      return { evs, maxNo };
    }
    /** 最近一場**同賽制的網站賽**的設定（站長裁定：參數沿用它）；一場都沒有 ⇒ null（用系統預設）。 */
    function dailySettingsFrom(evs, formatRaw) {
      const fmt = (formatRaw === 'swiss' || formatRaw === 'swiss-then-cut') ? 'swiss-then-cut' : 'single-elim';
      const src = (evs || []).find((e) => e && e.format === fmt && dailyNoOf(e.name) != null);
      if (!src) return null;
      return {
        from: String(src.name || ''),
        maxPlayers: (src.maxPlayers == null ? '' : src.maxPlayers),
        roundLimitMin: src.roundLimitMin, noShowMin: src.noShowMin, roundCountdownMin: src.roundCountdownMin,
        // ⭐v1.65 只沿用「站長手填」的輪數與 Top Cut：開賽時自動算出的值會被存進賽事（swissRoundsAuto／topCutAuto），
        //   舊賽事沒有旗標也一律視為自動 ⇒ 留空、照新規則依人數算（否則自動規則永遠不會生效）
        swissRounds: (Number(src.swissRounds) > 0 && src.swissRoundsAuto === false ? Number(src.swissRounds) : ''),
        topCut: (Number(src.topCut) > 0 && src.topCutAuto === false ? Number(src.topCut) : ''),
      };
    }
    /**
     * 今天要建的兩場（預覽與建立走**同一份**，避免視窗上寫 A、實際建 B）。
     * ⚠ 已建立（同一天同一時段已有網站賽）或時段已過 ⇒ willCreate:false，而且**不吃編號**。
     * ⚠ 時段已過不自動建：報名截止在過去 ⇒ 排程器會立刻公布賽程開賽（玩家根本還沒報名）。
     */
    async function buildDailyPlan(nowMs) {
      const scan = await dailyScanSources();
      let no = scan.maxNo;
      const slots = [];
      for (const slot of TDAILY_SLOTS) {
        const closeAt = dailySlotCloseAt(nowMs, slot);
        const dup = scan.evs.find((e) => Number(e.registrationCloseAt) === closeAt && dailyNoOf(e && e.name) != null);
        const past = closeAt <= Number(nowMs);
        const willCreate = !dup && !past;
        if (willCreate) no += 1;
        slots.push({
          hhmm: dailySlotHHMM(slot), label: slot.label, format: slot.format, closeAt,
          name: willCreate ? dailyEventName(no, slot) : null,
          exists: dup ? String(dup.name || '') : null, existsStatus: dup ? String(dup.status || '') : null,
          past, willCreate, settings: willCreate ? dailySettingsFrom(scan.evs, slot.format) : null,
        });
      }
      return { maxNo: scan.maxNo, slots, names: slots.filter((s) => s.willCreate).map((s) => s.name) };
    }
    /**
     * 賽事文件的**唯一**組裝與寫入點（/event/create 與 /event/create-daily 共用）。
     * ⚙ 內容逐字沿用 v0.40 以來的 create 端點，只是搬成函式（行為零改變）。
     */
    async function insertTournamentEvent(b, id, seq) {
      const regOpen = Number(b.registrationOpenAt) > 0 ? Number(b.registrationOpenAt) : null;
      const regClose = Number(b.registrationCloseAt) > 0 ? Number(b.registrationCloseAt) : null;
      const initStatus = (regOpen && regOpen > Date.now()) ? 'draft' : 'registration';
      const ev = {
        // ⚠ 一鍵建立會**連建兩場**：_id 只有毫秒精度，同一毫秒的第二場會 duplicate key ⇒ 第 2 場起加序號後綴。
        //   ⚙ seq 省略（既有 /event/create 走這條）時逐字維持 v0.40 以來的格式。
        _id: 'evt_' + Date.now().toString(36) + (seq ? '_' + seq : ''),
        createdAt: Date.now(),
        name: String(b.name || '錦標賽').slice(0, 60),
        format: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? 'swiss-then-cut' : 'single-elim', bestOf: 1,
        // 瑞士制(swiss-then-cut)專屬：swissRounds/topCut 為 0 = 「依人數自動」(seed 時算)，admin 填數字則覆寫；phase 隨賽程 swiss→cut。
        swissRounds: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? (Number(b.swissRounds) > 0 ? Number(b.swissRounds) : 0) : undefined,
        topCut: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? (Number(b.topCut) > 0 ? Number(b.topCut) : 0) : undefined,
        // ⭐v1.65：站長有沒有手填（建立當下就知道意圖；開賽時只有 Auto===false 才照填的數字，其餘依人數重算）
        swissRoundsAuto: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? !(Number(b.swissRounds) > 0) : undefined,
        topCutAuto: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? !(Number(b.topCut) > 0) : undefined,
        phase: (b.format === 'swiss' || b.format === 'swiss-then-cut') ? 'swiss' : undefined,
        status: initStatus,
        registrationOpenAt: regOpen, registrationCloseAt: regClose,
        maxPlayers: (b.maxPlayers == null || b.maxPlayers === '' || Number(b.maxPlayers) <= 0) ? null : Math.min(64, Number(b.maxPlayers)),
        roundLimitMin: Number(b.roundLimitMin) > 0 ? Number(b.roundLimitMin) : 25,
        noShowMin: Number(b.noShowMin) > 0 ? Number(b.noShowMin) : 5,
        roundCountdownMin: (b.roundCountdownMin != null && b.roundCountdownMin !== '' && Number(b.roundCountdownMin) >= 0) ? Number(b.roundCountdownMin) : 3,
        checkInEnabled: b.checkInEnabled !== false,
        currentRound: 0,
        createdBy: id.email || id.uid, createdAt: Date.now(),
      };
      await TEVENTS.insertOne(ev);
      return ev;
    }
    app.get('/api/tournament/admin/daily-preset', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const now = Date.now();
        const plan = await buildDailyPlan(now);
        // dailyApi 哨兵：舊伺服器沒有這支端點 ⇒ admin 頁拿不到 ⇒ 整塊面板不顯示（而不是顯示一個按下去會錯的鈕）。
        res.json({ ok: true, dailyApi: 1, now, tzOffsetMin: TDAILY_TZ_MIN, maxNo: plan.maxNo, slots: plan.slots });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ⚠ 同一時間只允許一個「一鍵建立」在跑：兩個 admin 分頁同時按，兩邊會各自算出同一份 plan
    //   並各建兩場（四場、兩兩同名）。前端的 btn.disabled 只擋得住同一個分頁（fable 審查）。
    let _dailyCreateBusy = false;
    app.post('/api/tournament/admin/event/create-daily', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可建立賽事' });
        if (_dailyCreateBusy) return res.status(409).json({ error: '另一個「一鍵建立」還在處理中，請稍候再試（避免重複建立）。' });
        _dailyCreateBusy = true;
        try {
        const plan = await buildDailyPlan(Date.now());
        // ⚙ fail-closed：掃不到任何「網站賽-N」就不猜，否則會建出「網站賽-1」。
        // ⚠ 409 只回 { error }：admin 的 api() 對非 2xx 是把**整包 body 當字串**丟進 alert，
        //   夾帶 slots 會讓站長看到 700 字元的 JSON、真正的人話被埋在裡面（fable 審查實測）。
        if (!plan.maxNo) return res.status(409).json({ error: '找不到既有的「網站賽-N」場次編號，無法自動接號；請先手動建一場。' });
        // 樂觀鎖：預覽到按下之間若又建了別的賽事（或跨過時段），不默默建出不一樣的東西。
        const expected = Array.isArray(req.body && req.body.expectedNames) ? req.body.expectedNames.map(String) : null;
        if (expected && expected.join('|') !== plan.names.join('|')) {
          return res.status(409).json({
            error: '按下按鈕之前編號或時段變了（你看到的：' + (expected.join('、') || '無')
              + '；現在：' + (plan.names.join('、') || '無') + '）。請重新整理後再試。' });
        }
        if (!plan.names.length) {
          return res.status(409).json({ error: '今天這兩場都不需要建立（已建立或時段已過）。' });
        }
        // ⚠ **必須序列建立**（for…of 逐場 await）：建立端點沒有去重，並行送會撞同一個毫秒 _id。
        const created = [];
        for (const s of plan.slots) {
          if (!s.willCreate) continue;
          const st = s.settings || {};
          const ev = await insertTournamentEvent({
            name: s.name,
            maxPlayers: st.maxPlayers == null ? '' : st.maxPlayers,
            roundLimitMin: st.roundLimitMin, noShowMin: st.noShowMin, roundCountdownMin: st.roundCountdownMin,
            registrationOpenAt: '',              // 站長裁定：留空＝按下去就開放報名
            registrationCloseAt: s.closeAt,      // 名稱上的 19:00／21:00（台北時間）
            format: s.format, swissRounds: st.swissRounds, topCut: st.topCut,
          }, id, created.length);   // ⚠ seq：同一毫秒建第二場才不會撞 _id
          created.push({ _id: ev._id, name: ev.name, registrationCloseAt: ev.registrationCloseAt, format: ev.format,
            createdAt: ev.createdAt, settingsFrom: st.from || null });
        }
        res.json({ ok: true, created, skipped: plan.slots.filter((s) => !s.willCreate).map((s) => ({
          hhmm: s.hhmm, reason: s.exists ? ('已經建過：' + s.exists) : '今天這個時段已經過了',
        })) });
        } finally { _dailyCreateBusy = false; }
      } catch (e) {
        // ⚠ 第 1 場建好、第 2 場失敗時要講明白（只回 500 會讓站長以為一場都沒建，回頭又按一次）。
        res.status(500).json({ error: e.message + '（若已經建到一半，請重新整理賽事列表確認；再按一次不會重複建立同一時段）' });
      }
    });
    // <<< v150-daily-tournament
    // 管理員：轉換賽事階段
    app.post('/api/tournament/admin/event/status', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(404).json({ error: '沒有進行中的賽事' });
        const st = String((req.body && req.body.status) || '');
        const valid = ['draft', 'registration', 'checkin', 'bracket_ready', 'running', 'finished'];
        if (!valid.includes(st)) return res.status(400).json({ error: 'invalid status' });
        // v0.64 防護：已開賽/已結束的賽事禁止退回「報名中/籌備中」——否則排程器會因 registrationCloseAt
        //   已過而把賽事重新產生賽程(刪掉目前對戰、從第 1 輪重排)，毀掉進行中的比賽。
        //   (Wilson 手滑在進行中的賽事按了「開放報名」→ 差點整場被重排。)
        const _startedStatuses = ['checkin', 'bracket_ready', 'running', 'finished'];
        const _preStartStatuses = ['draft', 'registration'];
        if (_startedStatuses.includes(ev.status) && _preStartStatuses.includes(st) && st !== ev.status) {
          const _stLabel = ({ checkin: '簽到中', bracket_ready: '賽程已公布', running: '進行中', finished: '已結束' })[ev.status] || ev.status;
          return res.status(409).json({ error: '賽事已進入「' + _stLabel + '」階段，不可退回「' + (st === 'draft' ? '籌備中' : '報名中') + '」——這會讓系統重新產生賽程、刪掉進行中的對戰並從第 1 輪重排。如需重辦請改用「強制結束」後重新建立賽事。' });
        }
        // v0.86 缺口修補：手動切換階段原本只寫 status，會漏掉排程器自動轉換時一併設定的欄位——
        //   ① 切到 checkin 沒有 checkInDeadline → 報到階段永遠不會結束（:3740 的 gate 讀該欄位），
        //      而且不會推播「開放報到」（推播①唯一觸發點在排程器的自動轉換）。
        //   ② 切到 running 沒有 roundStartedAt → 「本輪可進場」推播與未進場判負都讀該欄位，雙雙失效。
        const _set86 = { status: st };
        const _cdMin86 = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
        if (st === 'checkin' && !ev.checkInDeadline) _set86.checkInDeadline = Date.now() + Math.max(1, _cdMin86) * 60000;
        if (st === 'running' && !ev.roundStartedAt) _set86.roundStartedAt = Date.now();
        await TEVENTS.updateOne({ _id: ev._id }, { $set: _set86 });
        if (st === 'checkin' && ev.status !== 'checkin') {
          try {
            await postSystemChat('🔔 「' + ev.name + '」開放報到！請於 ' + Math.max(1, _cdMin86) + ' 分鐘內按「我要報到」，逾時未報到者不列入賽程。');
            const _pr86 = await TREGS.find({ eventId: ev._id }).project({ uid: 1 }).toArray();
            sendPushToUids(_pr86.map((r) => r.uid).filter(Boolean), {
              title: '🏆 ' + ev.name + ' 開放報到',
              body: '請於 ' + Math.max(1, _cdMin86) + ' 分鐘內完成報到，逾時將無法參賽。',
              tag: 'ptcg-t-checkin-' + ev._id,
            });
          } catch (e) { /* 推播/公告失敗不影響賽事 */ }
        }
        res.json({ ok: true, status: st });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // v0.38 管理員：即時修改賽事參數 + 名稱（建錯名稱／已有人報名時皆可改，不影響既有報名）
    app.post('/api/tournament/admin/event/update', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(404).json({ error: '沒有進行中的賽事' });
        const b = req.body || {};
        const set = {};
        if (typeof b.name === 'string' && b.name.trim()) set.name = b.name.trim().slice(0, 60);
        if (b.maxPlayers !== undefined) set.maxPlayers = (b.maxPlayers == null || b.maxPlayers === '' || Number(b.maxPlayers) <= 0) ? null : Math.min(64, Number(b.maxPlayers));
        if (b.roundLimitMin !== undefined && Number(b.roundLimitMin) > 0) set.roundLimitMin = Number(b.roundLimitMin);
        if (b.noShowMin !== undefined && Number(b.noShowMin) > 0) set.noShowMin = Number(b.noShowMin);
        if (b.roundCountdownMin !== undefined && b.roundCountdownMin !== '' && Number(b.roundCountdownMin) >= 0) set.roundCountdownMin = Number(b.roundCountdownMin);
        if (b.registrationOpenAt !== undefined) set.registrationOpenAt = Number(b.registrationOpenAt) > 0 ? Number(b.registrationOpenAt) : null;
        if (b.registrationCloseAt !== undefined) set.registrationCloseAt = Number(b.registrationCloseAt) > 0 ? Number(b.registrationCloseAt) : null;
        if (b.checkInEnabled !== undefined) set.checkInEnabled = b.checkInEnabled !== false;
        // v0.65 賽制可在「開賽前」(draft/registration)變更；已開賽不可改(賽程已依賽制產生，改了會與既有賽程矛盾)。
        if (b.format !== undefined && b.format !== null && b.format !== '') {
          const newFmt = (b.format === 'swiss' || b.format === 'swiss-then-cut') ? 'swiss-then-cut' : 'single-elim';
          const curFmt = ev.format || 'single-elim';
          const preStart = (ev.status === 'draft' || ev.status === 'registration');
          if (newFmt !== curFmt && !preStart) {
            return res.status(409).json({ error: '賽事已開始，無法變更賽制（賽程已依原賽制產生）。如需更改請用「強制結束」後重新建立賽事。' });
          }
          if (preStart) {
            set.format = newFmt;
            if (newFmt === 'swiss-then-cut') {
              set.swissRounds = Number(b.swissRounds) > 0 ? Number(b.swissRounds) : 0;  // 0=依人數自動
              set.topCut = Number(b.topCut) > 0 ? Number(b.topCut) : 0;
              set.swissRoundsAuto = !(Number(b.swissRounds) > 0); set.topCutAuto = !(Number(b.topCut) > 0);   // ⭐v1.65 編輯時一併記下是不是手填
              set.phase = 'swiss';
            }
            // 切回單敗淘汰：只改 format；瑞士欄位(swissRounds/topCut/phase)在 format=single-elim 時引擎一律忽略，保留無害。
          }
        }
        if (!Object.keys(set).length) return res.status(400).json({ error: '沒有要更新的欄位' });
        await TEVENTS.updateOne({ _id: ev._id }, { $set: set });
        res.json({ ok: true, set: set });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 管理員：刪除賽事（含報名）
    app.post('/api/tournament/admin/event/delete', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(404).json({ error: '沒有進行中的賽事' });
        await TREGS.deleteMany({ eventId: ev._id });
        if (typeof evLastNickInvalidateV183 === 'function') evLastNickInvalidateV183(null);   // ⭐v1.83 刪除賽事影響很多人 ⇒ 整個清空
        await TMATCH.deleteMany({ eventId: ev._id });
        await TEVENTS.deleteOne({ _id: ev._id });
        res.json({ ok: true }); // 註：tournamentArchives 永久歸檔不刪
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 管理員：列出目前賽事的報名名單
    app.get('/api/tournament/admin/event/registrations', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.json({ event: null, regs: [] });
        const regs = await TREGS.find({ eventId: ev._id }).toArray();
        res.json({ event: ev, regs: regs.map((r) => ({ uid: r.uid, email: r.email, name: r.name, checkedIn: !!r.checkedIn, deckCount: deckCount(r.deckEntries), deckText: deckEntriesToText(r.deckEntries, r.deckName), registeredAt: r.registeredAt })) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // v0.40 管理員：列出所有開放中（未結束）賽事 — 多賽事管理用（admin 頁切換顯示）
    app.get('/api/tournament/admin/events', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const evs = await listOpenEvents();
        const out = [];
        for (const e of evs) {
          const cnt = await TREGS.countDocuments({ eventId: e._id });
          out.push({ _id: e._id, name: e.name, status: e.status, maxPlayers: e.maxPlayers, regCount: cnt, roundLimitMin: e.roundLimitMin, noShowMin: e.noShowMin, roundCountdownMin: e.roundCountdownMin, registrationOpenAt: e.registrationOpenAt || null, registrationCloseAt: e.registrationCloseAt || null, currentRound: e.currentRound, rounds: e.rounds, createdAt: e.createdAt || 0 });
        }
        res.json({ events: out });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ── Phase1-C：大廳聊天室（全站登入者共用 room='lobby'）──
    const TCHAT = db.collection('tournamentChat');
    const TCONFIG = db.collection('tournamentConfig'); // v0.36 聊天清空標記等
    const _chatRate = new Map(); // uid -> last post ts（記憶體限速）
    /**
     * v6.144【中央收斂】取某個 uid「最近一次錦標賽報名時填的暱稱」。
     *
     * ⚠ 這是全站「該顯示什麼名字」的單一來源。`tournIdentity` 回的 `name` 在 Firebase token
     *   沒有 displayName 時會退成 **email 前綴**（`dec.email.split('@')[0]`），拿它當顯示名
     *   等於把帳號名貼在公開頁面上 —— 玩家回報牌組公布欄顯示的就是 email 前綴。
     *   v0.76 早就為聊天室做了正確的版本，但只寫在那一支 handler 裡，公布欄沒接到；
     *   本版抽成 helper，聊天與公布欄共用同一份（禁再抄第三份）。
     *
     * 回 null 代表這個人從沒報名過任何賽事，caller 自行決定 fallback。
     */
    async function getLastRegisteredNick(uid) {
      if (!uid) return null;
      // >>> v184-nick-unify
      // ⭐server v1.84：與 /event 的 evLastNickV183 收斂成同一份（同一個查詢、同一個快取）。
      //   原本這裡另有一份 5 分鐘快取、而且不排除空暱稱（最近一次報名沒填名字就回 null），報名／取消時也不會失效
      //   ⇒ 改名後聊天與牌組公布欄最多 5 分鐘才換。現在：最近一次「有填」的報名暱稱、60 秒快取、報名與取消時立即失效。
      try {
        const lr = await evLastNickV183(uid);
        return (lr[0] && lr[0].name) || null;
      } catch (_e) { return null; }   // best-effort：查不到就當沒報過
      // <<< v184-nick-unify
    }
    // v0.57 大廳聊天效能：①建 {room,ts} 索引→/chat 的 `ts > since` + sort 走索引範圍掃描，不再每次全表掃+記憶體排序
    //   （訊息越多越慢，高流量下每位玩家每 3s 都打一次會拖垮）。索引建立冪等，重啟重複呼叫安全。
    TCHAT.createIndex({ room: 1, ts: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    // ②定期修剪：大廳只保留最近 N 則，避免 tournamentChat 無限長大（錦標賽狂發系統訊息）。
    let _lastChatPruneAt = 0;
    async function pruneLobbyChat() {
      const KEEP = 800;  // 前端本來也只顯示最近 200，伺服器保留 800 綽綽有餘
      const total = await TCHAT.countDocuments({ room: 'lobby' });
      if (total <= KEEP) return;
      const cut = await TCHAT.find({ room: 'lobby' }).sort({ ts: -1 }).skip(KEEP).limit(1).toArray();
      if (cut.length) {
        const r = await TCHAT.deleteMany({ room: 'lobby', ts: { $lt: cut[0].ts } });
        if (r.deletedCount) console.log('[chat-prune] 大廳聊天修剪 ' + r.deletedCount + ' 則（保留最近 ' + KEEP + '）');
      }
    }
    // >>> v154-chat-meta-cache
    // ⭐server v1.54（全站 audit 2026-10-03）：/chat 每人每 3 秒一發，原本每發都先讀一次 TCONFIG chatMeta、
    //   **讀完才查**聊天（兩段序列 DB 往返）。clearedAt 唯一的寫入點是同一個行程裡的 /admin/chat/clear
    //   （pm2 單一 fork）⇒ 改成記憶體值：清除時同步更新（零延遲生效），讀取 60 秒才回 DB 確認一次（保險：
    //   萬一有人從 mongo shell 直接改）。
    let _chatMeta = { at: 0, clearedAt: 0 };
    const CHAT_META_TTL_MS = 60 * 1000;
    async function chatClearedAt() {
      if (_chatMeta.at && (Date.now() - _chatMeta.at) <= CHAT_META_TTL_MS) return _chatMeta.clearedAt;
      const cfg = await TCONFIG.findOne({ _id: 'chatMeta' });
      _chatMeta = { at: Date.now(), clearedAt: (cfg && cfg.clearedAt) || 0 };
      return _chatMeta.clearedAt;
    }
    // <<< v154-chat-meta-cache
    app.get('/api/tournament/chat', async (req, res) => {
      try {
        const since = Number(req.query.since) || 0;
        const before = Number(req.query.before) || 0; // v0.66 懶載入：before>0=上滑載更舊；since=before=0=初始載「最新」一頁
        const clearedAt = await chatClearedAt();   // ⭐v1.54 見 v154-chat-meta-cache
        let docs, hasMore;
        if (since > 0) {
          // 增量輪詢：只回比 since 新的訊息（升序），高頻輪詢低流量。
          docs = await TCHAT.find({ room: 'lobby', ts: { $gt: since } }).sort({ ts: 1 }).limit(80).toArray();
        } else {
          // 初始/上滑：取 ts<before（before=0→無上限=最新）的「最近」一頁，降序撈再反轉成升序顯示。
          //   原本 since=0 回「最舊」80 則 → 玩家要等多輪才追到最新（費流量又慢）；改回最新一頁。
          const q = { room: 'lobby' };
          if (before > 0) q.ts = { $lt: before };
          docs = (await TCHAT.find(q).sort({ ts: -1 }).limit(80).toArray()).reverse();
          // 還有沒有更舊的（供前端決定是否在往上滑時續載）。
          hasMore = docs.length > 0 ? (await TCHAT.countDocuments({ room: 'lobby', ts: { $lt: docs[0].ts } })) > 0 : false;
        }
        const out = { messages: docs.map((m) => ({ id: String(m._id), name: m.name, text: m.text, ts: m.ts, uid: m.uid, sys: !!m.sys, admin: !!m.admin })), clearedAt, serverNow: Date.now() };
        if (hasMore !== undefined) out.hasMore = hasMore;
        res.json(out);
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/chat', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'chat')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        const text = String((req.body && req.body.text) || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        if (!text) return res.status(400).json({ error: '訊息不可空白' });
        // 只有報名者（或管理員）可發言；未報名僅能觀看
        // v0.40 多賽事：在任一開放中賽事報名者即可發言
        // v0.68：賽事期間放寬——只要已登入(tournIdentity 已驗證身分)即可留言，不限報名者。
        //   報名者顯示其報名暱稱、未報名者顯示帳號暱稱(id.name)。
        const _openEv = await listOpenEvents();
        const _openIds = _openEv.map((e) => e._id);
        const regc = _openIds.length ? await TREGS.findOne({ eventId: { $in: _openIds }, uid: id.uid }) : null;
        const now = Date.now();
        if (now - (_chatRate.get(id.uid) || 0) < 1200) return res.status(429).json({ error: '發言太快，請稍候' });
        _chatRate.set(id.uid, now);
        const isAdm = isTournAdmin(id);  // v0.31：管理員發言統一顯示「系統管理員」+ admin 標記(前端專屬顏色+icon)
        // v0.76 聊天暱稱：①管理員固定「系統管理員」②本場報名者用報名暱稱 regc.name
        //   ③其餘(未報名/賽事間空檔)改用【最近一次錦標賽報名的暱稱】(=個人資料分頁名稱),而非 email 帳號名;
        //   從沒報過任何賽事才退回 email 前綴(不露完整 email)。5 分鐘記憶體快取避免每則訊息查 TREGS。
        let chatName;
        if (isAdm) chatName = '系統管理員';
        else if (regc && regc.name) chatName = regc.name;
        else {
          // v6.144：收斂到 getLastRegisteredNick（原本這段 inline 版是全站唯一一份，
          //   公布欄因此沒接到、顯示成 email 前綴）。行為等價。
          const _nick = await getLastRegisteredNick(id.uid);
          chatName = _nick || (id.email ? String(id.email).split('@')[0] : (id.name || '玩家'));
        }
        await TCHAT.insertOne({ room: 'lobby', uid: id.uid, name: chatName, text, ts: now, admin: isAdm || undefined });
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.post('/api/tournament/admin/chat/clear', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        await TCHAT.deleteMany({ room: 'lobby' });
        const _clearedAt = Date.now();   // ⭐v1.54 同一個值寫 DB 與記憶體
        await TCONFIG.updateOne({ _id: 'chatMeta' }, { $set: { clearedAt: _clearedAt } }, { upsert: true });
        _chatMeta = { at: Date.now(), clearedAt: _clearedAt };   // ⭐v1.54 見 v154-chat-meta-cache
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });


    // ════════════════════════════════════════════════════════════════════
    // Phase1-D：賽程引擎（單敗淘汰 Bo1，含 bye 湊 2 次方，伺服器權威自動晉級）
    // ════════════════════════════════════════════════════════════════════
    const TMATCH = db.collection('tournamentMatches');

    // ══ v0.85 錦標賽推播通知（Web Push）══════════════════════════════════════════
    //   只推兩個低頻事件：①報到開始 ②本輪可進場（每人每輪各一次）。
    //   ⚠「換手」不推（Wilson 決策：避免對戰熱路徑推播量壓垮主機，改由前端本地通知處理）。
    //   ⚠載入比照 TENG/compression 的 CJS/ESM 雙寫法（v0.75 教訓：patch 包在 ESM import() 內時
    //     單用 require 會拋 require-is-not-defined 被吞→功能靜默失效）。
    //   私鑰在 VM 的 /opt/ptcg/api/vapid.json（chmod 600，不進 git）；缺檔/未裝套件則自動停用推播，
    //   絕不影響賽事流程。
    const TPUSH = db.collection('tournamentPushSubs');
    // ⭐v1.67 推播偏好的「帳號層級」那一份（_id＝uid）。站長 2026-10-14 回報：手機關掉了社群賽通知，偶爾還是收到。
    //   真因：偏好原本只寫在每一筆訂閱（裝置）上，而 client 每次登記推播都把**自己那台** localStorage 的值送上來
    //   （沒動過＝預設開）⇒ 另一台從沒動過勾選的裝置一登記，就用 updateMany 把同一個帳號**所有裝置**改回「開」。
    //   修法：帳號層級存一份（只有玩家親手切換才寫）；新登記的訂閱繼承它；client 改成「讀伺服器」而不是「用本機預設值覆蓋伺服器」。
    const TPUSHPREF = db.collection('tournamentPushPrefs');
    TPUSH.createIndex({ 'sub.endpoint': 1 }).catch(() => { /* ⭐v1.67 /push/subscribe 依端點清掉其他帳號的訂閱：有索引就不必掃整個集合 */ });
    try { await TPUSH.createIndex({ uid: 1 }); } catch (e) { /* 索引已存在 */ }
    let _webpush = null;
    try {
      try { _webpush = require('web-push'); }
      catch (_eReq) { _webpush = (await import('web-push')).default; }
      let _vapid = null;
      try { _vapid = require('/opt/ptcg/api/vapid.json'); }
      catch (_eV) { const _fs2 = await import('fs'); _vapid = JSON.parse(_fs2.readFileSync('/opt/ptcg/api/vapid.json', 'utf8')); }
      if (_webpush && _vapid && _vapid.publicKey && _vapid.privateKey) {
        _webpush.setVapidDetails(_vapid.subject || 'mailto:ueishun@gmail.com', _vapid.publicKey, _vapid.privateKey);
        console.log('[tournament] web-push ready (推播已啟用)');
      } else { _webpush = null; console.warn('[tournament] vapid.json 不完整 → 推播停用'); }
    } catch (e) { _webpush = null; console.warn('[tournament] web-push 未啟用（未裝套件或無 vapid.json）:', e && e.message); }

    // 推播給一批 uid。失效訂閱(404/410)自動清除。fire-and-forget：任何錯誤都不影響賽事流程。
    /**
     * v0.99 取得「此刻正在對戰中」的玩家 uid（廣播通知要跳過他們，免得干擾比賽）。
     *
     * 兩個來源都要查：
     *   ① 錦標賽對戰 TMATCH.status === 'playing' → p1uid / p2uid
     *   ② 休閒對戰 rooms.status === 'playing' → memberUids / hostUid
     *
     * ⚠**必須加 updatedAt 時間窗**：`status:'playing'` 會有殭屍殘留
     *   （startZombieRoomCleanup 就是在清這種東西，清掃有間隔、且掃不到剛卡住的）。
     *   不加時間窗的話，一個幾天前卡住的房間會讓那兩位玩家**從此再也收不到通知**。
     *   取 **15 分鐘**：既有的殭屍判定是「playing 5 分鐘無動作」（PLAYING_STALE_MS），
     *   15 分鐘足以涵蓋清掃間隔內尚未被清掉的殘留，又不會讓玩家被誤鎖太久。
     *   ⚠不能直接引用 PLAYING_STALE_MS —— 它定義在 startZombieRoomCleanup 的 IIFE 內，
     *     跨閉包取不到（這個坑踩過，見 test-admin-helper-scope）。
     */
    async function getBusyUids(windowMs = 15 * 60 * 1000) {
      const since = Date.now() - windowMs;
      const busy = new Set();
      try {
        const ms = await TMATCH.find(
          { status: 'playing' },
          { projection: { p1uid: 1, p2uid: 1 } }
        ).limit(200).toArray();
        for (const m of ms) { if (m.p1uid) busy.add(String(m.p1uid)); if (m.p2uid) busy.add(String(m.p2uid)); }
      } catch (e) { console.warn('[push] getBusyUids tourn failed', e && e.message); }
      try {
        const rooms = await db.collection('rooms').find(
          { status: 'playing', updatedAt: { $gte: since } },
          { projection: { memberUids: 1, hostUid: 1 } }
        ).limit(200).toArray();
        for (const r of rooms) {
          if (r.hostUid) busy.add(String(r.hostUid));
          if (Array.isArray(r.memberUids)) for (const u of r.memberUids) if (u) busy.add(String(u));
        }
      } catch (e) { console.warn('[push] getBusyUids casual failed', e && e.message); }
      return busy;
    }

    /**
     * v0.98 廣播型推播：推給**所有**有訂閱、且沒有關閉該類通知的人。
     *
     * 與 sendPushToUids 的差別：那支是「推給指定的幾個 uid」（報到／進場，對象明確）；
     * 這支是「推給全站」，用於社群賽開辦這種公告型事件。
     *
     * @param payload      推播內容
     * @param excludeUid   要排除的單一 uid（通常是發起者自己）
     * @param excludeUids  要排除的一組 uid（v0.99：正在對戰中的玩家，避免干擾比賽）
     * @param prefKey      訂閱文件上的偏好欄位名；用 `$ne: false` 判定
     *                     → **未設定過的舊訂閱視為開啟**（Wilson 裁定新通知預設開，
     *                       否則既有玩家全部收不到、功能等於沒上線）
     * @param cap          單次推播上限，防未來訂閱數暴增時一次送爆
     *                     ⭐v1.80：500 → 5000。訂閱 3 個月內 25 → 427，照這速度幾週內就超過 500，超過後會**悄悄**只推給其中 500 人
     *                     （沒有排序、沒有錯誤訊息）。v1.79 起推播排隊送出（同時最多 16 筆），人數多不會加重卡頓。
     */
    async function broadcastPush(payload, { excludeUid = null, excludeUids = null, prefKey = null, cap = 5000 } = {}) {
      if (!_webpush) return { sent: 0 };
      try {
        // v0.99：單一排除與批次排除合併成同一個 $nin，避免兩個條件互相覆蓋掉
        const excl = new Set(excludeUids ? [...excludeUids] : []);
        if (excludeUid) excl.add(String(excludeUid));
        const q = {};
        if (excl.size) q.uid = { $nin: [...excl] };
        if (prefKey) q[prefKey] = { $ne: false };
        // ⭐v1.80：只取送推播用得到的欄位（端點與金鑰在 sub、清除失效訂閱用 _id），人數變多時少解一點 BSON
        let subs = await TPUSH.find(q, { projection: { _id: 1, uid: 1, sub: 1 } }).limit(cap).toArray();
        // ⭐v1.67（Opus 審查 P1-2）：同一個推播端點可能還掛在別的帳號底下（舊資料）⇒ 依端點去重；
        //   而且只要有任何一筆把這個端點標成「關」，就不推（寧可少推，不可以推給關掉的人）。
        if (prefKey && subs.length) {
          const offEps = new Set();
          try {
            const offs = await TPUSH.find({ [prefKey]: false }, { projection: { 'sub.endpoint': 1 } }).limit(5000).toArray();
            for (const o of offs) if (o && o.sub && o.sub.endpoint) offEps.add(String(o.sub.endpoint));
          } catch (e) { /* 讀不到就只做去重 */ }
          const seen = new Set();
          subs = subs.filter((row) => {
            const ep = row && row.sub && row.sub.endpoint ? String(row.sub.endpoint) : '';
            if (!ep || offEps.has(ep) || seen.has(ep)) return false;
            seen.add(ep); return true;
          });
        }
        if (!subs.length) return { sent: 0 };
        const body = JSON.stringify(payload);
        await Promise.allSettled(subs.map(async (row) => {
          try { await _webpush.sendNotification(row.sub, body); }
          catch (err) {
            const code = err && err.statusCode;
            if (code === 404 || code === 410) { try { await TPUSH.deleteOne({ _id: row._id }); } catch (e2) { /* */ } }
            else console.warn('[push] broadcast failed', code, err && err.message);
          }
        }));
        return { sent: subs.length };
      } catch (e) {
        console.warn('[push] broadcast error', e && e.message);
        return { sent: 0 };
      }
    }

    async function sendPushToUids(uids, payload) {
      if (!_webpush || !Array.isArray(uids) || uids.length === 0) return;
      try {
        const subs = await TPUSH.find({ uid: { $in: uids } }).toArray();
        if (!subs.length) return;
        const body = JSON.stringify(payload);
        await Promise.allSettled(subs.map(async (row) => {
          try { await _webpush.sendNotification(row.sub, body); }
          catch (err) {
            const code = err && err.statusCode;
            if (code === 404 || code === 410) { try { await TPUSH.deleteOne({ _id: row._id }); } catch (e2) { /* */ } }
            // v0.86：其餘錯誤原本完全靜默（403 VAPID 金鑰不符、400 payload 問題、逾時…）→ 補 log，
            //   否則推播失敗在 VM 上完全查不出來。
            else { try { console.warn('[push] send fail uid=' + row.uid + ' code=' + code + ' ' + String((err && err.body) || (err && err.message) || '').slice(0, 200)); } catch (e3) { /* */ } }
          }
        }));
      } catch (e) { /* 推播永不影響賽事 */ }
    }

    // 訂閱／取消訂閱端點（前端開啟通知時呼叫）
    app.post('/api/tournament/push/subscribe', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const sub = req.body && req.body.subscription;
        if (!sub || !sub.endpoint) return res.status(400).json({ error: 'bad subscription' });
        const key = id.uid + '__' + Buffer.from(String(sub.endpoint)).toString('base64').slice(-40);
        // ⭐v1.67 新裝置（或瀏覽器換了推播端點）繼承帳號層級的偏好；沒有帳號層級紀錄 ⇒ 不寫（維持「缺席＝開啟」）
        const _set = { uid: id.uid, sub, ts: Date.now() };
        try {
          const _pp = await TPUSHPREF.findOne({ _id: id.uid });
          if (_pp && typeof _pp.notifyCommunity === 'boolean') _set.notifyCommunity = _pp.notifyCommunity;
        } catch (e) { /* 讀不到偏好不影響登記 */ }
        await TPUSH.updateOne({ _id: key }, { $set: _set }, { upsert: true });
        // ⭐v1.67（Opus 審查 P1-2）：同一台裝置（同一個推播端點）換登入別的帳號時，舊帳號那一筆還掛著 ⇒ 舊帳號的通知（含社群賽）照推到這台。
        //   推播端點代表「這台裝置的這個瀏覽器」，同一時間只屬於一個帳號 ⇒ 刪掉其他帳號掛在同一個端點上的訂閱。
        try { await TPUSH.deleteMany({ 'sub.endpoint': String(sub.endpoint), uid: { $ne: id.uid } }); } catch (e) { /* best-effort */ }
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.98 推播偏好：**必須存在伺服器**——推播是伺服器主動發的，只存 localStorage 沒有意義。
    //   目前只有一個 notifyCommunity（社群賽開辦通知）；欄位缺席＝視為開啟（預設開）。
    app.post('/api/tournament/push/prefs', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const b = req.body || {};
        const set = {};
        if (typeof b.notifyCommunity === 'boolean') set.notifyCommunity = b.notifyCommunity;
        if (!Object.keys(set).length) return res.status(400).json({ error: '沒有可更新的偏好' });
        // ⭐v1.67（Opus 審查 P1-3）：v6.565 以前的 client 每次登記推播都會**無條件**送自己那台的值（沒動過＝開）、不帶 src。
        //   新版 client 一律帶 src（'user'＝玩家親手切換／'sync'＝補送）。不帶 src 的請求只接受「關」（玩家想關的方向永遠安全）；
        //   「開」一律忽略（沒有任何紀錄時本來就是開，忽略不會少推）⇒ 舊 client 不會再把別台的「關」改回開。
        const _src = typeof b.src === 'string' ? b.src : '';
        if (!_src && set.notifyCommunity === true) return res.json({ ok: true, ignored: true, prefs: {} });
        // ⭐v1.67 帳號層級先寫（之後新登記的裝置繼承它；GET 讀它）
        await TPUSHPREF.updateOne({ _id: id.uid }, { $set: Object.assign({ updatedAt: Date.now() }, set) }, { upsert: true });
        // 同一個玩家可能有多台裝置（多筆訂閱）→ 一次全部更新，偏好是「人」層級不是「裝置」層級
        const r = await TPUSH.updateMany({ uid: id.uid }, { $set: set });
        res.json({ ok: true, updated: r.modifiedCount || 0, prefs: set });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ⭐v1.67 讀帳號層級的推播偏好（client 登記推播後用它同步勾選框，不再拿本機預設值覆蓋伺服器）。
    //   known=false ⇒ 這個帳號從沒在新版切換過（舊資料）⇒ client 只有在「本機明確設定過」時才補送一次。
    app.get('/api/tournament/push/prefs', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const _pp = await TPUSHPREF.findOne({ _id: id.uid });
        const known = !!_pp && typeof _pp.notifyCommunity === 'boolean';
        res.set('Cache-Control', 'no-store');
        res.json({ prefsApi: 1, known, notifyCommunity: known ? _pp.notifyCommunity : true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.post('/api/tournament/push/unsubscribe', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const ep = req.body && req.body.endpoint;
        if (ep) await TPUSH.deleteOne({ _id: id.uid + '__' + Buffer.from(String(ep)).toString('base64').slice(-40) });
        else await TPUSH.deleteMany({ uid: id.uid });
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 公開端點：前端取 VAPID 公鑰（公鑰可公開；私鑰永不外流）
    app.get('/api/tournament/push/pubkey', async (req, res) => {
      try {
        if (!_webpush) return res.json({ enabled: false, publicKey: null });
        let pk = null;
        try { pk = require('/opt/ptcg/api/vapid.json').publicKey; }
        catch (_e) { const _fs3 = await import('fs'); pk = JSON.parse(_fs3.readFileSync('/opt/ptcg/api/vapid.json', 'utf8')).publicKey; }
        res.json({ enabled: !!pk, publicKey: pk || null });
      } catch (e) { res.json({ enabled: false, publicKey: null }); }
    });
    // v0.86 診斷①：本人在伺服器上的訂閱現況。前端診斷面板顯示，用來揪出「本機有訂閱、伺服器沒登記」。
    app.get('/api/tournament/push/status', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const rows = await TPUSH.find({ uid: id.uid }).toArray();
        let pk = null;
        try { pk = require('/opt/ptcg/api/vapid.json').publicKey; }
        catch (_e) { try { const _fs4 = await import('fs'); pk = JSON.parse(_fs4.readFileSync('/opt/ptcg/api/vapid.json', 'utf8')).publicKey; } catch (_e2) { /* */ } }
        res.json({
          enabled: !!_webpush,
          vapidPrefix: pk ? String(pk).slice(0, 16) : null,
          subs: rows.map((r) => {
            let host = '';
            try { host = new URL(r.sub && r.sub.endpoint).hostname; } catch (e) { /* */ }
            return { host, ts: r.ts || 0 };
          }),
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.86 診斷②：伺服器實際推一則給自己，回 per-endpoint 狀態碼。
    //   2xx = 已交給 Apple/Google 推播服務（沒跳出＝裝置端 SW 或系統設定問題）；
    //   403 = VAPID 金鑰不符（舊訂閱綁舊公鑰）；410/404 = 訂閱已失效（本次會順手清掉）。
    const _pushTestThrottle = new Map();
    app.post('/api/tournament/push/selftest', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!_webpush) return res.json({ ok: false, enabled: false, results: [] });
        const now = Date.now();
        if (now - (_pushTestThrottle.get(id.uid) || 0) < 60000) return res.json({ ok: false, throttled: true, results: [] });
        _pushTestThrottle.set(id.uid, now);
        if (_pushTestThrottle.size > 500) { const k = _pushTestThrottle.keys().next().value; _pushTestThrottle.delete(k); }
        const rows = await TPUSH.find({ uid: id.uid }).toArray();
        const body = JSON.stringify({ title: '🔔 伺服器推播測試', body: '這則是由賽事伺服器推送的。看得到就代表關掉 App 時也收得到報到與進場通知。', tag: 'ptcg-t-selftest' });
        const results = [];
        for (const row of rows) {
          let host = '';
          try { host = new URL(row.sub && row.sub.endpoint).hostname; } catch (e) { /* */ }
          try { const r2 = await _webpush.sendNotification(row.sub, body); results.push({ host, code: (r2 && r2.statusCode) || 201 }); }
          catch (err) {
            const code = (err && err.statusCode) || 0;
            if (code === 404 || code === 410) { try { await TPUSH.deleteOne({ _id: row._id }); } catch (e2) { /* */ } }
            results.push({ host, code, err: String((err && err.body) || (err && err.message) || '').slice(0, 80) });
          }
        }
        res.json({ ok: true, sent: results.length, results });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.81 對戰回放:逐回合盤面快照存獨立 collection(不塞TMATCH避免既有無projection查詢讀放大);TTL 90天;冪等upsert;fire-and-forget。
    const TREPLAY = db.collection('tournamentReplayTurns');
    TREPLAY.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { /* TTL index best-effort */ });
    // v6.119：回放快照是全站最大的 collection 之一（90 天 × 每半回合一份完整盤面），
    //   但 find({ matchId })（看回放，行為公開端點）與 deleteMany({ matchId })（重賽清舊局）
    //   以前都是全表掃。
    TREPLAY.createIndex({ matchId: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    const REPLAY_SNAPSHOT_ENABLED = true;  // 出事一鍵關
    const REPLAY_TTL_MS = 90 * 24 * 3600 * 1000;
    function snapshotTurn(matchId, eventId, gs) {
      if (!REPLAY_SNAPSHOT_ENABLED || !matchId || !gs) return;
      if (gs.phase === 'game-over') return;  // v0.83 game-over 由 finalState 補末格,不重複存(消 logLen tie/重複畫面)
      try {
        const turn = gs.turn || 1;
        const ap = (gs.activePlayerIndex == null ? 0 : gs.activePlayerIndex);  // 半回合行動方(先攻/後攻)
        const logLen = Array.isArray(gs.log) ? gs.log.length : 0;  // v0.82 存 log 長度→前端逐步切片 finalLog(每半回合各自進度)
        const state = Object.assign({}, gs); state.log = [];  // strip log(佔~73%;逐回合文字由 finalLog 供)
        // key 每半回合唯一:同 turn 的先攻/後攻靠 activePlayerIndex 區分,不碰撞(舊 v0.81 的 _t{turn} 格式不同→不衝突)
        TREPLAY.updateOne({ _id: matchId + '_t' + turn + '_p' + ap }, { $setOnInsert: { matchId, eventId: eventId || null, turn, activePlayerIndex: ap, logLen, state, createdAt: Date.now(), expireAt: new Date(Date.now() + REPLAY_TTL_MS) } }, { upsert: true }).catch(() => { /* fire-and-forget,缺回合回放端 fallback */ });
      } catch (e) { /* 絕不影響對戰 */ }
    }
    try { await TMATCH.createIndex({ eventId: 1 }); } catch (e) { /* v0.70：去重查詢走 eventId,建索引(best-effort) */ }
    // v6.120：排程器每 30 秒對每個 running 賽事做 find({ eventId, status }) / find({ eventId, round, status })。
    //   TMATCH 隨賽事場次永久累積，單靠 eventId 索引仍要把該賽事所有輪次的 match 全撈出來再過濾。
    TMATCH.createIndex({ eventId: 1, status: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    TMATCH.createIndex({ eventId: 1, round: 1 }).catch(() => { /* best-effort，已存在即略過 */ });
    const TCHAMPS = db.collection('tournamentChampions'); // v0.33 名人堂（歷屆冠軍）
    const TARCHIVE = db.collection('tournamentArchives'); // v0.35 完整賽事歸檔（永久保存，刪賽事不影響）
    // 每輪動態配對：⌊n/2⌋ 場對戰；n 為奇數 → 落單 1 人輪空保送下一輪（優先給「還沒輪空過的人」，避免同一人連續被保送）。
    //   players: [{ uid, name, byes }]（byes＝至今累計輪空次數）。回傳本輪 match 陣列（含輪空 match，status='done'）。
    function buildRoundMatches(players, evId, roundNum) {
      const pool = players.slice();
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }  // 洗牌公平配對
      const matches = []; let idx = 0; let byePlayer = null;
      if (pool.length % 2 === 1) {
        // 落單 1 人輪空：挑「輪空次數最少」者（洗牌後同分取先者）
        let mn = Infinity, bi = 0;
        for (let i = 0; i < pool.length; i++) { const b = (pool[i].byes || 0); if (b < mn) { mn = b; bi = i; } }
        byePlayer = pool.splice(bi, 1)[0];
      }
      for (let i = 0; i + 1 < pool.length; i += 2) {
        const a = pool[i], b = pool[i + 1];
        matches.push({ _id: evId + '_r' + roundNum + '_m' + idx, eventId: evId, round: roundNum, idx, p1uid: a.uid, p1name: a.name, p2uid: b.uid, p2name: b.name, roomId: null, winnerUid: null, winnerName: null, status: 'pending', bye: false, entered: [false, false] }); idx++;
      }
      if (byePlayer) {
        matches.push({ _id: evId + '_r' + roundNum + '_m' + idx, eventId: evId, round: roundNum, idx, p1uid: byePlayer.uid, p1name: byePlayer.name, p2uid: null, p2name: null, roomId: null, winnerUid: byePlayer.uid, winnerName: byePlayer.name, status: 'done', bye: true }); idx++;
      }
      return matches;
    }
    // v0.50：瑞士制(swiss)階段判定文字用「不淘汰」措辭；cut 階段與單敗用原本「晉級/淘汰」。
    function swissPhase(ev) { return !!(ev && ev.format === 'swiss-then-cut' && ev.phase === 'swiss'); }
    // >>> v6381-swiss-continue-note
    // ⭐v6.381（丁）B-5 站長裁定：雙敗公告要讓玩家知道「瑞士制下還能繼續打」。
    //   ⚠ 措辭與 v6.156 閒置雙敗那一句**逐字相同**（站上已經在用這個說法）⇒ 三處共用同一份，
    //     以後只會有一種講法，不會再出現「同一件事兩種措辭」。
    //   ⚠ postSystemChat 會 slice(0, 200)：三處原句都 < 100 字，加上這 14 字仍遠低於上限。
    //   ⚠ 非瑞士制回空字串 ⇒ 單淘汰的公告**逐字不變**（本版對單淘汰是零行為改變）。
    function swissContinueNote(ev) { return swissPhase(ev) ? '（瑞士制：雙方仍可繼續比賽）' : ''; }
    // <<< v6381-swiss-continue-note
    // >>> v188-noshow-auto-drop
    // ⭐server v1.88（v6.671，玩家建議＋站長裁定 2026-11-24）：瑞士輪未進場時，若該玩家**本場之前**已有 1 敗以上 ⇒ 自動棄賽，
    //   後續輪次不再排入配對（省得對手每輪空等「倒數＋遲到容許」）。
    //   站長裁定：①「敗」＝沒贏的都算（一般敗、未進場敗、平手／時限雙敗、雙方未進場、雙方棄賽）；②只看本場之前（0 敗的人未進場只判負，還有一次機會）；
    //   ③所有瑞士輪都適用（網站賽與社群賽）。單淘汰／複賽不經過這裡（swissPhase 才呼叫）。
    //   ⚠ 只在「判未進場」那一刻跑一次（每位未進場者一個帶 projection 的小查詢），不在任何輪詢熱路徑上 ⇒ 不加重伺服器負擔（鐵律 Rule 92）。
    //   ⚠ 必須在推進輪次（advanceOrFinish／checkRoundAdvance）**之前**寫入 dropped，否則下一輪會先把他排進去。
    //   ⚠ 沿用 /api/tournament/drop 的條件式搶占（dropped:{$ne:true}）⇒ 已經手動棄賽的不重複公告。
    async function noShowAutoDropV188(ev, m, uid, name) {
      if (!swissPhase(ev) || !uid) return false;   // name 參數保留給呼叫端對照（公告在呼叫端）
      const prior = await TMATCH.find(
        { eventId: ev._id, _id: { $ne: m._id }, status: 'done', bye: { $ne: true }, $or: [{ p1uid: uid }, { p2uid: uid }] },
        { projection: { winnerUid: 1 } }).toArray();
      const nonWins = prior.filter((x) => x.winnerUid !== uid).length;
      if (nonWins < 1) return false;
      const _claim = await TREGS.updateOne({ _id: ev._id + '__' + uid, dropped: { $ne: true } },
        { $set: { dropped: true, droppedAt: Date.now(), droppedReason: 'noShow' } });
      if (!_claim || _claim.modifiedCount !== 1) return false;
      return true;   // 公告由呼叫端併進判負公告（同一則講清楚，不會出現「已棄賽」又「雙方仍繼續」的矛盾）
    }
    // 判負公告裡「自動棄賽」那一段的文字（單一來源；單方／雙方未進場共用）
    function noShowAutoDropNoteV188(names) {
      return names.length ? ('🏳 ' + names.join('、') + ' 之前已有敗場，依規則自動棄賽，後續輪次不再排入配對。') : '';
    }
    // <<< v188-noshow-auto-drop
    async function postSystemChat(text) {
      try { await TCHAT.insertOne({ room: 'lobby', uid: 'system', name: '系統', text: String(text).slice(0, 200), ts: Date.now(), sys: true }); }
      catch (e) { /* best-effort 通知 */ }
    }
    // v0.70 R1：全域 seed 序列鎖——所有 seed 呼叫(tick / admin 手動 / bracket_ready 回收)排隊執行，使
    //   「衝突去重查詢 + TMATCH.insertMany」對其他 seed 為原子，杜絕 admin 手動 seed 與 tick seed 並發的雙重召喚殘窗。
    let _seedChain = Promise.resolve();
    // ⭐⭐v6.188 中央：把一段工作排進 seed 序列鎖。原本只有 seedEventBracket 用得到，
    //   v6.188 的「補報名＋直接報到」必須排進**同一條鎖**：補報的 insertOne 若能與
    //   _seedEventBracketImpl 讀 TREGS 交錯，就會出現「玩家看到報到成功、卻沒被排進賽程」
    //   （v0.46 那次 TOCTOU 的翻版）。排進同一條鎖之後兩者互斥。
    function runInSeedChain(fn) {
      const _p = _seedChain.then(fn, fn);
      _seedChain = _p.then(() => {}, () => {});  // rejection 不卡住鏈
      return _p;
    }
    async function seedEventBracket(ev, opts) {
      return await runInSeedChain(() => _seedEventBracketImpl(ev, opts));
    }
    async function _seedEventBracketImpl(ev, opts) {
      opts = opts || {};
      // v0.70 R1b：臨界區內重讀狀態——序列鎖只防交錯,不防「排在後面的 seed 對已 running 事件重跑 deleteMany+insertMany
      //   洗掉賽程 + 重發公告」(admin POST /bracket 無 status guard、與 tick seed 同時排隊)。已 running/finished 直接放棄
      //   (回 alreadySeeded,呼叫端靜默);admin 要刻意重排走 opts.force。
      const _fresh = await TEVENTS.findOne({ _id: ev._id }, { projection: { status: 1 } });
      if (!_fresh) return { error: '賽事不存在' };
      if ((_fresh.status === 'running' || _fresh.status === 'finished') && !opts.force) return { ok: false, alreadySeeded: true };
      let regs = await TREGS.find({ eventId: ev._id }).toArray();
      if (opts.checkedInOnly) regs = regs.filter((r) => r.checkedIn);  // 報到制：只列入「已報到」者，排除報名但沒到的人
      const _rawHadRemoved = regs.some((r) => r.autoRemovedConflict);  // v0.70 C1 加固：這場曾因衝突剔過人
      regs = regs.filter((r) => !r.autoRemovedConflict);  // v0.70 R4：已被判衝突移除者持久排除(不再重判/重公告/回歸配對)
      // v0.70：官方＋社群賽可並行——本場開賽配對前，移除「已在其他未結束賽事中被召喚(TMATCH 有其對戰)」的重複玩家。
      //   ⭐判據用 TMATCH(被召喚的事實來源)——非 checkedIn(關報到制的賽事恆 false 會漏)、非預定開賽時間(seed 順序交錯會漏)。
      //   只有「真的 seed 出對戰」的場才算衝突(較早場若報名不足取消/無對戰不會誤剔)。R1 序列鎖+R2 fail-closed 保證原子與安全。
      let _conflictRemoved = false;
      try {
        if (regs.length) {
          const _myUidSet = new Set(regs.map((r) => r.uid));
          const _liveOthers = await TEVENTS.find({ _id: { $ne: ev._id }, status: { $ne: 'finished' } }, { projection: { _id: 1 } }).toArray();
          const _liveIds = _liveOthers.map((o) => o._id);
          if (_liveIds.length) {
            const _myUids = Array.from(_myUidSet);
            const _theirMatches = await TMATCH.find({ eventId: { $in: _liveIds }, status: { $ne: 'done' }, $or: [{ p1uid: { $in: _myUids } }, { p2uid: { $in: _myUids } }] }, { projection: { p1uid: 1, p2uid: 1 } }).toArray();  // v0.73：只算【進行中(未done)】的對戰→已淘汰出局者(對戰皆done)不算衝突,可正常報名參加新賽事(修「官方賽已出局卻無法報名新社群賽」)
            const _conflictUids = new Set();
            for (const m of _theirMatches) {
              if (m.p1uid && _myUidSet.has(m.p1uid)) _conflictUids.add(m.p1uid);
              if (m.p2uid && _myUidSet.has(m.p2uid)) _conflictUids.add(m.p2uid);
            }
            if (_conflictUids.size) {
              _conflictRemoved = true;
              const _removedNames = regs.filter((r) => _conflictUids.has(r.uid)).map((r) => r.name || '玩家');
              await TREGS.updateMany({ eventId: ev._id, uid: { $in: Array.from(_conflictUids) } }, { $set: { checkedIn: false, autoRemovedConflict: true } });
              regs = regs.filter((r) => !_conflictUids.has(r.uid));
              await postSystemChat('⚠️ 「' + ev.name + '」開賽：' + _removedNames.join('、') + ' 仍在其他進行中的賽事，為避免同時被召喚，已自本場移除（待該場結束即可再參賽）。');
            }
          }
        }
      } catch (e) {
        // v0.70 R2：去重是唯一防線 → fail-closed。查詢失敗一律放棄本次 seed(保留 bracket_ready，由 R3 回收重試)，絕不 fail-open。
        console.warn('[tournament] seed conflict-check failed → 放棄本次 seed 稍後重試:', ev && ev._id, e && e.message);
        return { error: '衝突檢查失敗，稍後重試', retry: true };
      }
      if (regs.length < 2) return { error: '至少需要 2 位' + (opts.checkedInOnly ? '報到者' : '報名者'), conflictBelowMin: _conflictRemoved || _rawHadRemoved };
      const players = regs.map((r) => ({ uid: r.uid, name: r.name || '玩家', byes: 0 }));
      const sw = ev.format === 'swiss-then-cut';  // 瑞士制（單敗淘汰時 sw=false，行為完全不變）
      // ⭐v1.65（Fable 審查 P1-1）：只有站長**明確手填**（建立／編輯時寫下 swissRoundsAuto／topCutAuto === false）才照存下的數字；
      //   其餘一律依人數重算 —— 含 v1.64 以前一鍵建立「沿用上一場開賽時自動算出的值」而沒有旗標的賽事（否則今晚開賽又把 6 輪＋8 強釘成手填）。
      const _manualRounds = ev.swissRoundsAuto === false && ev.swissRounds > 0;
      const _manualCut = ev.topCutAuto === false && ev.topCut > 0;
      const swissRounds = sw ? (_manualRounds ? ev.swissRounds : TENG.swissRoundsForCount(players.length)) : 0;
      const topCut = sw ? (_manualCut ? ev.topCut : TENG.topCutSizeForCount(players.length, swissRounds)) : 0;   // ⭐v1.65 帶入實際瑞士輪數（超過 5 輪不取 16 強，見 swiss.ts）
      const rounds = sw ? swissRounds : Math.max(1, Math.ceil(Math.log2(players.length)));  // 單敗＝⌈log2(N)⌉；瑞士＝固定輪數
      const matches = buildRoundMatches(players, ev._id, 1);  // 第 1 輪（瑞士=隨機配對，與單敗第 1 輪相同）
      if (sw) matches.forEach((m) => { m.phase = 'swiss'; });
      await TMATCH.deleteMany({ eventId: ev._id });
      await TMATCH.insertMany(matches);
      // 報到制：休息時間已用於報到 → 第 1 輪立即可進場（roundStartedAt 回推 cdMin，使 enterOpenAt=now）
      const cdMin = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
      const roundStartedAt = opts.immediateEnter ? (Date.now() - cdMin * 60000) : Date.now();
      const _set = { status: 'running', currentRound: 1, rounds, roundStartedAt, startedAt: Date.now() };
      if (sw) { _set.swissRounds = swissRounds; _set.topCut = topCut; _set.topCutAuto = !_manualCut; _set.swissRoundsAuto = !_manualRounds; _set.phase = 'swiss'; }   // ⭐v1.65 記下輪數／Top Cut 是不是自動算的（一鍵建立只沿用手填的值）
      await TEVENTS.updateOne({ _id: ev._id }, { $set: _set });
      // v0.51：瑞士制確定簽到人數後，廣播預計輪次數 + 取前幾名晉級。
      if (sw) {
        const _tc = Math.min(topCut, players.length);
        await postSystemChat('🎲 「' + ev.name + '」採【瑞士制 + Top Cut】！共 ' + players.length + ' 名選手出賽 → 先打 ' + swissRounds + ' 輪瑞士制（全員每輪都打、不淘汰，依戰績配對）→ 依積分排名取前 ' + _tc + ' 名進入單敗淘汰 Top Cut，決出冠軍。');
      }
      return { ok: true, rounds, players: players.length };
    }
    // 名人堂：賽事誕生冠軍時永久記錄（以 eventId 為鍵 upsert，重複完賽不重覆）
    //  ⚠⚠ v6.244 時間欄位的語義（別再混用）：
    //    ・startedAt ＝ **開賽時間**（賽程產生、第 1 輪開打）＝ 這場賽事「是哪一天辦的」＝ 顯示用的賽事日期。
    //    ・finishedAt ＝ **冠軍產生時間**（決賽結束那一刻）。網站賽 21:00（台灣時間）開打、
    //      決賽常跨過午夜 ⇒ 拿它當賽事日期會把 8/26 的比賽記成 8/27（站長 2026-08-27 回報：網站賽-95）。
    //  ⭐ startedAt 是本版才開始寫的**新欄位**，既有 874 筆一個欄位都不動；
    //    舊紀錄由 /api/tournament/champions 讀取時去歸檔補（見該端點），零資料遷移。
    async function recordChampion(ev, champUid, champName) {
      if (!ev || !champUid) return;
      try {
        const reg = await TREGS.findOne({ eventId: ev._id, uid: champUid });
        const playerCount = await TREGS.countDocuments({ eventId: ev._id });
        await TCHAMPS.updateOne({ _id: 'champ_' + ev._id }, { $set: {
          _id: 'champ_' + ev._id, eventId: ev._id, eventName: ev.name || '錦標賽',
          championUid: champUid, championName: champName || (reg && reg.name) || '冠軍',
          deckName: (reg && reg.deckName) || '', playerCount: playerCount || 0,
          startedAt: ev.startedAt || ev.createdAt || null,   // 開賽時間（賽事日期用這個）
          finishedAt: Date.now(),                            // 冠軍產生時間（⚠ 不是賽事日期）
          communityEvent: !!ev.createdByPlayer,
        } }, { upsert: true });
      } catch (e) { /* best-effort 名人堂 */ }
    }
    // >>> v181-round-advance-projection
    // ⭐server v1.81（2026-11-14 擴容審查 P0-1）：已結束的對戰紀錄存著整份 finalState＋finalLog（正式機平均約 40KB／份）。
    //   推進輪次（checkRoundAdvance）、瑞士制配對（advanceSwiss）、單淘汰下一輪、賽事歸檔原本都讀完整文件再丟掉，
    //   同步 BSON 解碼會卡住事件迴圈（200 人一輪 100 場時，後段每結束一場卡 0.1～0.5 秒；時限到同時判多場更久）。
    //   ⇒ 四處都只取實際用到的欄位（做法同 v1.52 的 BRACKET_MATCH_PROJ_V152）。四處都是純讀、絕不寫回 TMATCH。
    //   projection 直接寫在各自的 find 裡（不抽成外部常數：既有守衛會把單一函式抽出來實跑，外部常數會變成未定義）。
    //   ⚠ 以後這四處要多用一個欄位，必須同時加進對應的 projection（守衛 test-v181 逐欄位比對新舊兩版輸出）。
    // <<< v181-round-advance-projection
    // >>> v181-gameover-cas
    // ⭐server v1.81（2026-11-14 擴容審查 P2-2）：排程器判負／時限判定把 game-over 盤面整包寫回房間時沒有版本 CAS。
    //   玩家的動作若剛好落在「讀房間」與「寫回」之間，/action 寫出 version+1，判負又用同一個版本號蓋掉
    //   ⇒ 同版本號、不同內容，該玩家畫面停住。改成：先以 version 為條件寫房間，命中才寫對戰紀錄並推進輪次；
    //   沒命中（版本已被改過）⇒ 這一場本次不判，下一次掃描（30 秒）用新盤面重新判斷（不增加任何查詢）。
    //   寫入拋錯 ⇒ 沿用舊行為照判（best-effort，與原本 try/catch 吞錯一致）。
    //   ⭐（Fable 審查 P1-1）判決（要寫進 TMATCH 的欄位＋之後要不要推進）跟盤面**同一次**寫進房間（pendingVerdictV181，綁新版本號）：
    //   若之後 TMATCH 寫入拋錯、或進程剛好在兩個 await 之間結束，v6.212 對帳看到「房間 game-over、對戰仍 playing」時照它補寫並推進，
    //   不會因為雙敗／雙方閒置／死角沒有勝方而整輪卡住。綁版本號：重賽會把房間版本往上推，舊判決不會被補到新對局。
    //   verdict = { set: TMATCH 的 $set, adv: 'advance'（advanceOrFinish）| 'round'（checkRoundAdvance）| 'none', wUid, wName }
    async function casGameOverV181(roomId, room, buildOg, now, verdict) {
      try {
        const og = buildOg();
        const filter = { _id: roomId };
        if (room && room.version != null) filter.version = room.version;
        const nv = ((room && room.version) || 1) + 1;
        const $set = { gameState: og, version: nv, updatedAt: now };
        if (verdict && verdict.set) $set.pendingVerdictV181 = { v: nv, set: verdict.set, adv: verdict.adv || 'none', wUid: verdict.wUid == null ? null : verdict.wUid, wName: verdict.wName == null ? null : verdict.wName };
        const r = await TROOMS.updateOne(filter, { $set });
        if (r && r.matchedCount === 0) { console.warn('[tournament] v1.81 終局 CAS 沒命中（玩家剛好有動作），下一次掃描重判 room=' + roomId); return false; }
        return true;
      } catch (e) { return true; }
    }
    // <<< v181-gameover-cas
    // 完整賽事歸檔（永久保存：日期/名稱/人數/玩家名/牌組內容/勝敗，供日後資料庫運用）
    async function recordTournamentArchive(ev) {
      if (!ev) return;
      try {
        const regs = await TREGS.find({ eventId: ev._id }).toArray();
        const matches = await TMATCH.find({ eventId: ev._id }, { projection: { round: 1, idx: 1, p1uid: 1, p1name: 1, p2uid: 1, p2name: 1, winnerUid: 1, winnerName: 1, status: 1, bye: 1, noShow: 1, doubleNoShow: 1, draw: 1, gameDraw: 1, deadlockDraw: 1, forfeit: 1, idleForfeit: 1, timeLimit: 1, adminResolved: 1, doubleDrop: 1, dropForfeit: 1, gameStartedAt: 1, endedAt: 1 } }).sort({ round: 1, idx: 1 }).toArray();   // ⭐v1.81 只取歸檔用到的欄位
        await TARCHIVE.updateOne({ _id: 'arch_' + ev._id }, { $set: {
          _id: 'arch_' + ev._id, eventId: ev._id, eventName: ev.name || '錦標賽',
          createdAt: ev.createdAt || null, startedAt: ev.startedAt || ev.createdAt || null, finishedAt: Date.now(),
          format: ev.format || 'single-elim', bestOf: ev.bestOf || 1, playerCount: regs.length,
          championUid: ev.championUid || null, championName: ev.championName || null, communityEvent: !!ev.createdByPlayer,
          // ⭐v6.188 歸檔補 dropped/lateJoin：少了它，事後對帳看到「某人第 3 輪起憑空消失」
          //   會完全解釋不了（棄賽？被剔除？系統掉人？），對帳鏈就斷在這裡。
          // ⭐v6.276 套牌戰績（P3a）：報名有帶 deckId 的玩家，歸檔也帶下去（/api/deck-stats 的
          //   錦標賽勝率從歸檔算）。⚠⚠ 純 additive：reg 沒有 deckId ⇒ 欄位缺席（絕不寫 null，
          //   sparse 索引 {'players.deckId':1} 才不會把舊形狀收進去）；其餘欄位逐字不動。
          players: regs.map((r) => ({ uid: r.uid, name: r.name, email: r.email || null, deckName: r.deckName || '', coinPref: r.coinPref || 'random', dropped: !!r.dropped, droppedAt: r.droppedAt || null, lateJoin: !!r.lateJoin, deckEntries: r.deckEntries || [], ...(typeof r.deckId === 'string' && r.deckId ? { deckId: r.deckId } : {}) })),
          matches: matches.map((m) => ({ round: m.round, idx: m.idx, p1uid: m.p1uid, p1name: m.p1name, p2uid: m.p2uid, p2name: m.p2name, winnerUid: m.winnerUid, winnerName: m.winnerName, status: m.status, bye: !!m.bye, noShow: !!m.noShow, doubleNoShow: !!m.doubleNoShow, draw: !!m.draw, gameDraw: !!m.gameDraw, deadlockDraw: !!m.deadlockDraw, forfeit: !!m.forfeit, idleForfeit: !!m.idleForfeit, timeLimit: !!m.timeLimit, adminResolved: !!m.adminResolved, doubleDrop: !!m.doubleDrop, dropForfeit: !!m.dropForfeit, gameStartedAt: m.gameStartedAt || null, endedAt: m.endedAt || null })),   // ⭐v1.65 對局時間也進歸檔（賽事被刪掉後名人堂賽程仍看得到）
        } }, { upsert: true });
        // >>> v6603-season-archive
        seasonRankInvalidate();
        // <<< v6603-season-archive
      } catch (e) { /* best-effort 歸檔 */ }
    }
    // 某場結束（winner 已由 caller 設好）→ 交給 checkRoundAdvance 判斷本輪是否打完、要不要動態建下一輪或產生冠軍。
    //   （動態賽制：不再預建整棵樹、不填 parent；下一輪在本輪全部完成時才用贏家名單建立。）
    async function advanceOrFinish(m, winnerUid, winnerName) {
      await checkRoundAdvance(m.eventId);
    }
    // 瑞士配對 → TMATCH docs（沿用單敗 match 結構；p2=null=Bye 直接 done+判 p1 勝，積分由 buildSwissPlayersFromMatches 重建）。
    function pairingsToMatches(pairings, evId, round, phase, nameOf) {
      const out = []; let idx = 0;
      for (const pr of pairings) {
        const base = { _id: evId + '_r' + round + '_m' + idx, eventId: evId, round, idx, phase, roomId: null };
        if (pr.p2 == null) {
          out.push({ ...base, p1uid: pr.p1, p1name: nameOf(pr.p1), p2uid: null, p2name: null, winnerUid: pr.p1, winnerName: nameOf(pr.p1), status: 'done', bye: true });
        } else {
          out.push({ ...base, p1uid: pr.p1, p1name: nameOf(pr.p1), p2uid: pr.p2, p2name: nameOf(pr.p2), winnerUid: null, winnerName: null, status: 'pending', bye: false, entered: [false, false] });
        }
        idx++;
      }
      return out;
    }
    // ⭐v6.188 把「把房間盤面推成 game-over」抽成中央 helper（投降／裁定／判負各自複製貼上已經三份）。
    // >>> v183-force-gameover-cas
    // ⭐server v1.83（擴容審查 P2-2 剩下的兩處）：棄賽（_forceGameOver）與未進場判負的「把房間寫成 game-over」原本是無條件整包寫回。
    //   這兩種是人為或規則確定的結果（一定要寫成），但若玩家的動作剛好落在「讀房間」與「寫回」之間，/action 寫出 version+1、
    //   這裡又用同一個版本號蓋掉 ⇒ 同版本號、不同內容，畫面停住。⇒ 以 version 為條件寫，沒命中就重讀再試（最多 3 次）；
    //   正常情況第一次就命中，查詢數與原本相同。build(room) 回 null ＝ 不需要寫（例如已經是 game-over）。
    async function forceRoomGameOverV183(roomId, build, now) {
      for (let _try = 0; _try < 3; _try++) {
        const room = await TROOMS.findOne({ _id: roomId });
        if (!room || !room.gameState) return false;
        const og = build(room);
        if (!og) return false;
        const filter = { _id: roomId };
        if (room.version != null) filter.version = room.version;
        const r = await TROOMS.updateOne(filter, { $set: { gameState: og, version: (room.version || 1) + 1, updatedAt: now != null ? now : Date.now() } });
        if (!(r && r.matchedCount === 0)) return true;
      }
      // ⭐（審查 P3-2）結果是確定的、一定要寫成 ⇒ 三次都衝突時最後補一發不帶版本條件、用 $inc 推版本（不會產生重複的版本號）
      try {
        const room = await TROOMS.findOne({ _id: roomId });
        const og = room && room.gameState ? build(room) : null;
        if (!og) return false;
        await TROOMS.updateOne({ _id: roomId }, { $set: { gameState: og, updatedAt: now != null ? now : Date.now() }, $inc: { version: 1 } });
        console.warn('[tournament] v1.83 終局寫房間連續 3 次版本衝突，改用 $inc 強制寫入 room=' + roomId);
        return true;
      } catch (e) { return false; }
    }
    // <<< v183-force-gameover-cas
    async function _forceGameOver(m, winSeat, reason) {
      if (!m || !m.roomId) return;
      try {
        await forceRoomGameOverV183(m.roomId, (room) => {   // ⭐v1.83 版本 CAS＋重試
          const og = JSON.parse(JSON.stringify(room.gameState));
          og.phase = 'game-over';
          og.winner = (winSeat === 0 || winSeat === 1) ? winSeat : null;
          og.winReason = reason;
          return og;
        });
      } catch (e) { /* best-effort */ }
    }
    // ⭐⭐⭐v6.188 站長裁定③：只剩 1 位未棄賽者 ⇒ 直接判該人冠軍完賽。
    //   ⚠⚠ 這同時修掉一個**現行就會炸**的既有 bug：存活 <= 1 時 TENG.seedTopCut 回 []，
    //     而 mongodb 的 insertMany([]) **會 throw**（Invalid BulkOperation, Batch cannot be empty）
    //     ⇒ advanceSwiss 整支拋例外 ⇒ 賽事永久卡在最後一輪，沒有任何路徑救得回來。
    async function finishSwissWithSurvivor(ev, survivor) {
      await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', championUid: survivor ? survivor.uid : null, championName: survivor ? survivor.name : null } });
      if (survivor) {
        await recordChampion(ev, survivor.uid, survivor.name);
        await recordTournamentArchive({ ...ev, championUid: survivor.uid, championName: survivor.name });
        await postSystemChat('🏆 其餘選手皆已棄賽，「' + (survivor.name || '?') + '」獲得冠軍，賽事結束！');
      } else {
        await recordTournamentArchive(ev);
        await postSystemChat('⚠️ 全部選手皆已棄賽，賽事結束（無冠軍）。');
      }
    }
    // ⭐⭐v6.188「棄賽當下」的即時完賽檢查（advanceSwiss 內另有一份是「輪次結束時」的檢查；
    //   兩個時機都要有：在輪次之間棄賽時沒有任何一輪會結束，只靠 advanceSwiss 那份會卡住）。
    async function finishIfLastSurvivor(eventId) {
      const ev = await TEVENTS.findOne({ _id: eventId });
      if (!ev || ev.status !== 'running') return;
      const regs = await TREGS.find({ eventId, checkedIn: true }).toArray();
      const alive = regs.filter((r) => !r.dropped && !r.autoRemovedConflict);
      if (alive.length > 1) return;
      // 還有沒打完的對戰 ⇒ 交給既有流程收（絕不硬砍別人正在打的局）。
      const _open = await TMATCH.countDocuments({ eventId, status: { $ne: 'done' } });
      if (_open > 0) return;
      const champ = alive[0] || null;
      await TEVENTS.updateOne({ _id: eventId }, { $set: { status: 'finished', championUid: champ ? champ.uid : null, championName: champ ? champ.name : null } });
      if (champ) {
        await recordChampion(ev, champ.uid, champ.name);
        await recordTournamentArchive({ ...ev, championUid: champ.uid, championName: champ.name });
        await postSystemChat('🏆 其餘選手皆已棄賽，「' + (champ.name || '?') + '」獲得冠軍，賽事結束！');
      } else {
        await recordTournamentArchive(ev);
        await postSystemChat('⚠️ 全部選手皆已棄賽，賽事結束（無冠軍）。');
      }
    }
    // 瑞士制晉級：本輪打完 → 由所有瑞士輪 TMATCH 重建 standings → 未達輪數配下一瑞士輪、達到則依排名取前 K 進 Top Cut(單敗)。
    async function advanceSwiss(ev, cur) {
      const swissMatches = await TMATCH.find({ eventId: ev._id, phase: 'swiss' }, { projection: { round: 1, p1uid: 1, p2uid: 1, winnerUid: 1, bye: 1, status: 1 } }).toArray();   // ⭐v1.81 只取配對用到的欄位
      const regs = await TREGS.find({ eventId: ev._id, checkedIn: true }).toArray();
      const nameOf = (uid) => { const r = regs.find((x) => x.uid === uid); return (r && r.name) || '玩家'; };
      const players = TENG.buildSwissPlayersFromMatches(
        swissMatches.map((m) => ({ round: m.round, p1uid: m.p1uid, p2uid: m.p2uid, winnerUid: m.winnerUid, bye: !!m.bye, status: m.status })),
        // ⭐⭐⭐v6.188 接線：`dropped` 一直存在於 src/lib/tournament/swiss.ts（欄位 L17、
        //   pairSwissRound 的過濾 L94、buildSwissPlayersFromMatches 的參數 L155 都寫好了），
        //   **就是沒有人把它從 TREGS 傳進來** ⇒ 棄賽者照樣被排進下一輪。這一行就是那條斷掉的線。
        regs.map((r) => ({ uid: r.uid, name: r.name || '玩家', dropped: !!r.dropped })),
      );
      const alive = players.filter((p) => !p.dropped);
      const swissRounds = (ev.swissRounds > 0) ? ev.swissRounds : TENG.swissRoundsForCount(players.length);
      const cdMin = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
      // 站長裁定③：只剩 1 位未棄賽 ⇒ 直接判冠軍完賽（也不可能再配得出對手）。
      if (alive.length <= 1) return await finishSwissWithSurvivor(ev, alive[0] || null);
      if (cur < swissRounds) {
        const next = cur + 1;
        const pairings = TENG.pairSwissRound(players, next);
        const _swMatches = pairingsToMatches(pairings, ev._id, next, 'swiss', nameOf);
        if (!_swMatches.length) return await finishSwissWithSurvivor(ev, alive[0] || null);  // ⚠ insertMany([]) 會 throw
        await TMATCH.insertMany(_swMatches);
        await TEVENTS.updateOne({ _id: ev._id }, { $set: { currentRound: next, roundStartedAt: Date.now() } });
        await postSystemChat('⚔️ 瑞士制第 ' + next + ' / ' + swissRounds + ' 輪配對完成！休息倒數 ' + cdMin + ' 分鐘，時間到才可進場。');
      } else {
        const standings = TENG.computeStandings(players);
        // ⭐⭐v6.188 站長裁定②：棄賽者從 Top Cut 資格剔除。
        //   ⚠ **先 computeStandings(全部人) 再 filter** —— OWP/OOWP 要靠棄賽者的戰績才算得對，
        //     先把人拿掉會讓所有跟他打過的人 OWP 失真（這正是不採「照排＋自動判勝」方案的理由）。
        const cutPool = standings.filter((s) => !s.dropped);
        const K = (ev.topCut > 0) ? ev.topCut : TENG.topCutSizeForCount(cutPool.length);
        const next = cur + 1;
        const _cutMatches = pairingsToMatches(TENG.seedTopCut(cutPool, K), ev._id, next, 'cut', nameOf);
        if (!_cutMatches.length) return await finishSwissWithSurvivor(ev, cutPool[0] || null);  // ⚠ 存活 <= 1：seedTopCut 回 [] ⇒ insertMany 會 throw
        await TMATCH.insertMany(_cutMatches);
        await TEVENTS.updateOne({ _id: ev._id }, { $set: { phase: 'cut', currentRound: next, roundStartedAt: Date.now() } });
        await postSystemChat('🏆 瑞士制 ' + swissRounds + ' 輪結束！依積分(破同分 OWP/OOWP)取前 ' + K + ' 名進入單敗淘汰 Top Cut，休息倒數 ' + cdMin + ' 分鐘後開打！');
      }
    }
    // 本輪全部 done → 收集贏家（含輪空者）。剩 1 人＝冠軍完賽；>1 人＝動態建下一輪（每輪只 1 人輪空，優先未輪空者）。
    // ⭐v6.189 只改文案的 helper：winners 被濾成 0 的成因不只一種，公告要照實際旗標講。
    //   ①doubleNoShow —— 雙方皆未出賽。⚠ 這個旗標同時被「兩人都沒進場」與「兩人都閒置逾時」
    //     兩條路徑寫入（v6.156 只把『系統死角』拆成 deadlockDraw 出去），資料上分不出來 ⇒
    //     措辭同時涵蓋兩者，不硬猜。
    //   ②doubleDrop —— v6.188 的「兩人都棄賽」。原本的文案會把棄賽說成未進場，直接誤導玩家。
    //   ③draw / timeLimit —— 時限到而平手。
    //   ④droppedWinners > 0 —— 本輪明明有人贏，但勝方全部棄賽（v6.188 的 dropped 過濾）。
    //   ⚠ 本函式**只產生字串**，不讀寫 DB、不參與任何判定。
    function noChampionReason(ms, droppedWinners) {
      if (droppedWinners > 0) return droppedWinners > 1 ? '本輪勝出的選手都已棄賽' : '最後一場的勝方已棄賽';
      const noWin = (ms || []).filter((m) => !m.winnerUid);
      if (!noWin.length) return '本輪沒有可晉級的選手';
      // >>> v6365-gamedraw-wording
      //   ⑤v6.365 gameDraw —— 對局中依規則判出的平手（雙方同時符合敗北條件）。
      //     既有的 'draw' 措辭寫死「時限到」，用在規則平手上是假話 ⇒ 另開一種措辭。
      //   ⚠ 寫成「前置早退」而不是改下一行：既有的 kinds 分類與四種措辭**一個字都沒動**；
      //     混合成因（一場規則平手、一場棄賽）也照舊路徑走涵蓋式措辭。
      if (noWin.length > 0 && noWin.every((m) => m.gameDraw)) {
        return (noWin.length > 1 ? '最後各場' : '最後一場') + '平手（雙方同時符合敗北條件）⇒ 雙敗';
      }
      // <<< v6365-gamedraw-wording
      const kinds = new Set(noWin.map((m) => (m.doubleDrop ? 'drop' : ((m.draw || m.timeLimit) ? 'draw' : (m.doubleNoShow ? 'noshow' : 'other')))));
      if (kinds.size === 1) {
        const pfx = noWin.length > 1 ? '最後各場' : '最後一場';
        for (const only of kinds) {
          if (only === 'drop') return pfx + '雙方皆棄賽';
          if (only === 'draw') return pfx + '平手（時限到，雙方未分出勝負）';
          if (only === 'noshow') return pfx + '雙方皆未出賽（未進場或閒置逾時）';
        }
      }
      return '最後一輪沒有任何人勝出（棄賽／未出賽／平手）';
    }
    async function checkRoundAdvance(eventId) {
      const ev = await TEVENTS.findOne({ _id: eventId });
      if (!ev || ev.status !== 'running') return;
      const cur = ev.currentRound;
      const curMatches = await TMATCH.find({ eventId, round: cur }, { projection: { status: 1, winnerUid: 1, winnerName: 1, gameDraw: 1, doubleDrop: 1, draw: 1, timeLimit: 1, doubleNoShow: 1 } }).toArray();   // ⭐v1.81 只取判斷本輪結束與公告措辭用到的欄位
      if (!curMatches.length) return;
      if (curMatches.some((m) => m.status !== 'done')) return;  // 本輪還沒打完
      // 瑞士制階段：走瑞士晉級(重算 standings→配下一輪/進 Top Cut)。cut 階段與純單敗都走下方原邏輯。
      if (ev.format === 'swiss-then-cut' && ev.phase === 'swiss') { return await advanceSwiss(ev, cur); }
      // 收集本輪贏家（雙未進場的場無 winner → 兩人皆淘汰，不列入）
      const winners = [];
      for (const m of curMatches) { if (m.winnerUid) winners.push({ uid: m.winnerUid, name: m.winnerName }); }
      // ⭐⭐v6.188 站長裁定⑤：單淘汰／Top Cut 階段也可棄賽（語意＝投降）。棄賽者即使本輪贏了
      //   也不再被排進下一輪 —— 否則他會一路輪空到決賽，把整個賽程打壞。
      //   ⚠ 這裡只影響「還沒建的下一輪」，已完成輪次的勝負一個字都不動（裁定④：勝場保留）。
      let _droppedWinners = 0;  // v6.189：只給公告文案用的計數，不參與任何判定。
      if (winners.length) {
        try {
          const _droppedRegs = await TREGS.find({ eventId, dropped: true }, { projection: { uid: 1 } }).toArray();
          if (_droppedRegs.length) {
            const _dset = new Set(_droppedRegs.map((r) => r.uid));
            for (let i = winners.length - 1; i >= 0; i--) { if (_dset.has(winners[i].uid)) { winners.splice(i, 1); _droppedWinners++; } }
          }
        } catch (e) { /* 查不到棄賽名單 ⇒ 維持原行為，絕不因此卡住賽程 */ }
      }
      if (winners.length <= 1) {
        const champ = winners[0] || null;
        await TEVENTS.updateOne({ _id: eventId }, { $set: { status: 'finished', championUid: champ ? champ.uid : null, championName: champ ? champ.name : null } });
        if (champ) {
          await recordChampion(ev, champ.uid, champ.name);
          await recordTournamentArchive({ ...ev, championUid: champ.uid, championName: champ.name });
          await postSystemChat('🏆 賽事結束！冠軍：' + (champ.name || '?') + ' 🎉 恭喜！');
        } else {
          await recordTournamentArchive(ev);
          await postSystemChat('⚠️ 賽事結束（' + noChampionReason(curMatches, _droppedWinners) + '，無冠軍）。');
        }
        return;
      }
      // 還有 >1 人 → 建下一輪。算每人至今累計輪空數（輪空優先給最少者）。
      const allMatches = await TMATCH.find({ eventId }, { projection: { bye: 1, winnerUid: 1, phase: 1 } }).toArray();   // ⭐v1.81 只取輪空計數用到的欄位
      const byeCount = {};
      // cut 階段(swiss-then-cut)只計 cut 期 Bye；純單敗 ev.phase 為空 → 計全部(行為不變)。
      for (const m of allMatches) { if (m.bye && m.winnerUid && (!ev.phase || m.phase === ev.phase)) byeCount[m.winnerUid] = (byeCount[m.winnerUid] || 0) + 1; }
      const next = cur + 1;
      const nextPlayers = winners.map((w) => ({ uid: w.uid, name: w.name, byes: byeCount[w.uid] || 0 }));
      const nextMatches = buildRoundMatches(nextPlayers, eventId, next);
      if (ev.phase) nextMatches.forEach((m) => { m.phase = ev.phase; });  // cut 階段標記，供 byeCount 範圍判定
      await TMATCH.insertMany(nextMatches);
      await TEVENTS.updateOne({ _id: eventId }, { $set: { currentRound: next, roundStartedAt: Date.now() } });
      const cd = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
      await postSystemChat((ev.format === 'swiss-then-cut' && ev.phase === 'cut') ? ('⚔️ Top Cut 下一輪賽程已產生！休息倒數 ' + cd + ' 分鐘，時間到才可進場。') : ('⚔️ 第 ' + next + ' 輪賽程已產生！休息倒數 ' + cd + ' 分鐘，時間到才可進場。'));
    }
    // 對局結束 → 記勝者 + 晉級
    async function onMatchGameOver(doc, gs) {
      if (!doc.matchId) return;
      const m = await TMATCH.findOne({ _id: doc.matchId });
      if (!m || m.status === 'done') return;
      const wSeat = (gs.winner === 0 || gs.winner === 1) ? gs.winner : null;
      // >>> v6365-tournament-draw-double-loss
      // ⭐⭐⭐v6.365 站長裁定 六-2（逐字）：「錦標賽平手就等於雙敗，千萬不要由管理員判定，
      //   管理員不可能隨時在線上，而且目前已經有雙敗的機制」。
      //   ⚠ 這裡**沿用站上既有的雙敗機制**，不是新發明第二套。既有三條路徑的資料形狀完全一致：
      //     ・v0.44 對局時限平手（本檔下方 `timeLimit: true, draw: true` ⇒ advanceOrFinish(m, null, null)）
      //     ・v6.188 兩人都棄賽（`doubleDrop`）
      //     ・未進場雙缺席（`doubleNoShow`）
      //     ⇒ TMATCH 寫 `status:'done'` ＋ `winnerUid:null`（＋成因旗標），然後照常推進輪次。
      //   計分端 src/lib/tournament/swiss.ts 的 buildSwissPlayersFromMatches 對這個形狀**現成**：
      //     「有 winner=勝負已定；無 winner 但 status==='done'=雙敗」⇒ 雙方各記一筆 'L'、都不得分
      //     （所以本版一個字都不必動 swiss.ts，也不需要動用沒人寫入的 SwissResult 'T'）。
      //   ⚠ 成因旗標用**新的** `gameDraw`，刻意不重用 doubleNoShow／doubleDrop／timeLimit
      //     （v6.156／v6.188 的明訓：旗標混用會讓事後對帳分不出成因）。通用的 `draw` 照寫
      //     —— 賽果頁與 noChampionReason 已經在讀它。
      //   ⚠⚠ 只認 v6.361 的 `isDraw === true`。其他「game-over 卻沒有勝方」的狀態（資料不一致、
      //     系統死角 deadlockDraw）**維持現行行為**：不結算、交給既有對帳與站長，
      //     絕不自作主張把兩個無辜的人都判敗。
      if (wSeat == null && gs.isDraw === true) {
        const _drawClaim = await TMATCH.updateOne({ _id: m._id, status: { $ne: 'done' } }, { $set: { winnerUid: null, winnerName: null, status: 'done', draw: true, gameDraw: true,
          finalLog: Array.isArray(gs.log) ? gs.log : [], finalState: gs, finalWinReason: gs.winReason || null, finalTurn: gs.turn || null, endedAt: Date.now() } });
        // 條件式搶占：沒搶到代表別的路徑（投降／棄賽／時限）已經收掉這一場 ⇒ 不重複公告、不重複推進。
        if (!_drawClaim || _drawClaim.matchedCount !== 1) return;
        const _evNote = await TEVENTS.findOne({ _id: m.eventId });   // ⭐v6.381 B-5：只為了措辭，判定完全不看它
        await postSystemChat('\u2696\ufe0f 第 ' + m.round + ' 輪 ' + (m.p1name || 'P1') + ' vs ' + (m.p2name || 'P2') + '：雙方同時符合敗北條件，本局平手 ⇒ 依站長裁定以「雙敗」處理（雙方各記一敗，不需管理員裁定）。' + swissContinueNote(_evNote));
        await advanceOrFinish(m, null, null);
        return;
      }
      // <<< v6365-tournament-draw-double-loss
      if (wSeat == null) return;
      const winnerUid = doc.seats[wSeat]; const winnerName = (doc.names && doc.names[wSeat]) || '';
      // v0.37 永久快照：把最終盤面 + 逐回合對戰 log 寫進 match 紀錄，供日後 debug（即使房間被清也留得住）。
      // >>> v183-gameover-claim
      // ⭐server v1.83（審查 P3-3，既有競態）：比照平手那條路改成條件式搶占——讀到對戰之後，若棄賽／投降／管理員裁定已先把它收掉，
      //   這裡不可以把結果蓋回、也不可以再推進一次輪次（沒搶到 ⇒ 直接結束）。
      const _winClaim = await TMATCH.updateOne({ _id: m._id, status: { $ne: 'done' } }, { $set: { winnerUid, winnerName, status: 'done',
        finalLog: Array.isArray(gs.log) ? gs.log : [], finalState: gs, finalWinReason: gs.winReason || null, finalTurn: gs.turn || null, endedAt: Date.now() } });
      if (!_winClaim || _winClaim.matchedCount !== 1) return;
      // <<< v183-gameover-claim
      await advanceOrFinish(m, winnerUid, winnerName);
    }

    // 管理員：產生賽程（報名名單 → 隨機種子 → 單敗淘汰，含 bye）
    app.post('/api/tournament/admin/bracket/seed', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(404).json({ error: '沒有進行中的賽事' });
        const r = await seedEventBracket(ev);
        if (r.alreadySeeded) return res.status(409).json({ error: '賽事已開賽（賽程已存在）。如需重排請用強制重建。' });
        if (r.error) return res.status(400).json({ error: r.error });
        await postSystemChat('🔔 「' + ev.name + '」賽程已公布，第 1 輪開始！');
        res.json({ ok: true, rounds: r.rounds, players: r.players });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 賽程表
    // v0.69 降載：/bracket 的 standings 重算(buildSwissPlayersFromMatches + computeStandings,O(n²) OWP/OOWP)
    //   原每次呼叫都算;輪次交替時 ~50 人同時回大廳每 9s 打一次 → 重算風暴。改 3s TTL 快取(per event):
    //   多人同時打只算一次;currentRound/status 變(輪次推進)即刻失效。per-user 的 mine 旗標於回應時再貼(便宜 O(n))。
    const _bracketCache = new Map(); // eventId -> { at, round, status, matchesRaw, standingsRaw(含uid) }
    // v0.80 觀戰人數:觀戰者輪詢 /spectate/state 當心跳;countSpectators=最近 8s 內 distinct uid 數(2位對戰者走 /state 不計入)。
    const _specHeartbeat = new Map(); // room -> Map<uid, lastSeenTs>
    const SPEC_HEARTBEAT_STALE_MS = 8000;
    function markSpectator(room, uid) {
      if (!room || !uid) return;
      let m = _specHeartbeat.get(room);
      if (!m) { m = new Map(); _specHeartbeat.set(room, m); }
      m.set(uid, Date.now());
      if (_specHeartbeat.size > 200) { const k = _specHeartbeat.keys().next().value; if (k !== room) _specHeartbeat.delete(k); }  // 防記憶體長大
    }
    function countSpectators(room) {
      const m = _specHeartbeat.get(room);
      if (!m) return 0;
      const now = Date.now(); let n = 0;
      for (const [uid, ts] of m) { if (now - ts <= SPEC_HEARTBEAT_STALE_MS) n++; else m.delete(uid); }
      if (m.size === 0) _specHeartbeat.delete(room);
      return n;
    }
    // >>> v152-bracket-light
    // ⭐⭐⭐server patch v1.52（2026-10-01 實測，站長同意對正式 node 行程做 80 秒 CPU 取樣）：
    //   9/28 起本機探針每分鐘第 16 秒附近慢 0.3～1.2 秒。取樣抓到那一刻整整 0.6 秒都在解 MongoDB 的 BSON，
    //   來源是本端點快取過期時的 `TMATCH.find({ eventId })` —— **沒有 projection**。打完的對戰紀錄裡存著
    //   `finalState`（整份最終盤面）與 `finalLog`（整份對戰紀錄，見 handleFinished 的 updateOne），
    //   賽程表卻只用到十幾個小欄位 ⇒ 每 3 秒一次把幾十局的完整盤面從 DB 解出來再丟掉。
    //   再加上一群停在大廳的玩家輪詢被同步到同一秒（存取紀錄 :15～17 秒的 /bracket 是平常的 3～4 倍），
    //   快取同時過期時好幾發各自去讀 ⇒ 疊成一次明顯的卡頓（同一秒的出牌動作被拖慢）。
    //   修法：① 只讀賽程表與排名真的用到的欄位（回應內容逐欄位不變）；② 同一份查詢正在路上時，後到的直接
    //   等同一個 Promise（in-flight 合併），結果一律唯讀共用（下面只做 filter／map，不改陣列與元素）。
    //   ⚠ 只用在 /bracket；推進輪次、歸檔等寫入路徑照舊讀完整文件。
    const BRACKET_MATCH_PROJ_V152 = Object.freeze({ round: 1, idx: 1, phase: 1, p1uid: 1, p2uid: 1, p1name: 1, p2name: 1, winnerName: 1, winnerUid: 1, status: 1, bye: 1, roomId: 1 });
    const BRACKET_REG_PROJ_V152 = Object.freeze({ uid: 1, name: 1, dropped: 1 });
    const _bracketInflightV152 = new Map();
    function bracketFindShared(key, run) {
      const _p0 = _bracketInflightV152.get(key);
      if (_p0) return _p0;
      const _p = Promise.resolve().then(run).finally(() => { if (_bracketInflightV152.get(key) === _p) _bracketInflightV152.delete(key); });
      _bracketInflightV152.set(key, _p);
      return _p;
    }
    // <<< v152-bracket-light
    // >>> v182-bracket-version
    // ⭐server v1.82（2026-11-14 擴容審查 P1-1）：/bracket 回應是「整場賽事所有輪次的對戰＋整張排名表」，200 人 6 輪約 104KB，
    //   換輪後大廳每人每 9 秒抓一次，而內容只在有對局結束時才變。比照 /state 的 ?v=：回應附內容簽章 bv，
    //   前端下一發帶 ?bv=；簽章相同 ⇒ 只回 { unchanged, bv, viewers }（請求數不變，省掉兩次 map、JSON 化、gzip 與傳輸）。
    //   ・簽章＝快取重建時對 [matchesRaw, standingsRaw] 算一次（每 3 秒最多一次）＋每個請求對 event 小物件算一次；
    //     mine（每人不同，但簽章相同＝資料相同，前端沿用自己上一份）與 viewers（即時值）不進簽章，viewers 隨 unchanged 另外帶。
    //   ・舊前端不帶 bv ⇒ 照舊拿完整回應（只多一個 bv 欄位）。FNV-1a 雙 32 位元（本檔是 ESM host，沒有 crypto）；
    //     碰撞的後果只是「內容變了卻回了一次 unchanged」，內容再變簽章就再變（同 v1.17 /api/rooms 的 digest）。
    function bracketDigestV182(str) {
      let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0;
      const t = String(str);
      for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
        h2 = Math.imul(h2 ^ ((c + 131) & 0xffff), 16777619) >>> 0;
      }
      return h1.toString(16) + h2.toString(16) + '-' + t.length.toString(36);
    }
    const bracketMatchKeyV182 = (m) => m.round + ':' + m.idx + ':' + (m.phase || '');
    // <<< v182-bracket-version
    const BRACKET_TTL_MS = 3000;
    app.get('/api/tournament/bracket', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.json({ event: null, matches: [] });
        const _now = Date.now();
        let _cache = _bracketCache.get(ev._id);
        if (!_cache || (_now - _cache.at) > BRACKET_TTL_MS || _cache.round !== ev.currentRound || _cache.status !== ev.status) {
          // ⭐server v1.54（全站 audit）：v1.52 只合併了「查詢」；同時醒來的 k 個請求原本各自再做一次排名計算
          //   （buildSwissPlayersFromMatches＋computeStandings）與整理 ⇒ 連「查詢＋計算＋寫快取」整段一起合併，等待者直接拿成品（輸出逐位元相同）。
          _cache = await bracketFindShared('c:' + ev._id + ':' + ev.currentRound + ':' + ev.status, async () => {   // ⭐v1.54
          const matches = await bracketFindShared('m:' + ev._id, () => TMATCH.find({ eventId: ev._id }, { projection: BRACKET_MATCH_PROJ_V152 }).sort({ round: 1, idx: 1 }).toArray());   // ⭐v1.52 只讀用得到的欄位＋同時過期只讀一次
          // v0.48：瑞士制賽事附即時排名表(由 swiss 階段對戰紀錄重建 → computeStandings)。
          let standingsRaw = null;
          if (ev.format === 'swiss-then-cut') {
            try {
              const regs = await bracketFindShared('r:' + ev._id, () => TREGS.find({ eventId: ev._id, checkedIn: true }, { projection: BRACKET_REG_PROJ_V152 }).toArray());   // ⭐v1.52 同上（報名文件含 60 張牌表）
              const players = TENG.buildSwissPlayersFromMatches(
                matches.filter((m) => m.phase === 'swiss').map((m) => ({ round: m.round, p1uid: m.p1uid, p2uid: m.p2uid, winnerUid: m.winnerUid, bye: !!m.bye, status: m.status })),
                regs.map((r) => ({ uid: r.uid, name: r.name || '玩家', dropped: !!r.dropped })),
              );
              standingsRaw = TENG.computeStandings(players).map((p) => ({
                uid: p.uid, rank: p.rank, name: p.name, matchPoints: p.matchPoints, dropped: !!p.dropped,
                w: p.results.filter((r) => r === 'W' || r === 'BYE').length,
                l: p.results.filter((r) => r === 'L').length,
                owp: Math.round(p.owp * 1000) / 10,
                oowp: Math.round(p.oowp * 1000) / 10,
              }));
            } catch (e) { standingsRaw = null; }
          }
          const matchesRaw = matches.map((m) => ({ round: m.round, idx: m.idx, phase: m.phase || null, p1uid: m.p1uid, p2uid: m.p2uid, p1name: m.p1name, p2name: m.p2name, winnerName: m.winnerName, winnerUid: m.winnerUid, status: m.status, bye: m.bye, roomId: m.roomId || null }));
          const _built = { at: _now, round: ev.currentRound, status: ev.status, matchesRaw, standingsRaw, sigV182: bracketDigestV182(JSON.stringify([matchesRaw, standingsRaw])) };   // ⭐v1.54 原本直接寫 _cache；⭐v1.82 附內容簽章（每次重建算一次）
          _bracketCache.set(ev._id, _built);
          // v0.69：上限 20 個 event(防歷史/社群賽 eventId 累積漏記憶體);超過刪最舊(插入序)。
          if (_bracketCache.size > 20) { const _oldest = _bracketCache.keys().next().value; if (_oldest !== ev._id) _bracketCache.delete(_oldest); }
          return _built;   // ⭐v1.54
          });   // ⭐v1.54
        }
        const _evOutV182 = { _id: ev._id, name: ev.name, status: ev.status, currentRound: ev.currentRound, rounds: ev.rounds, championName: ev.championName || null, format: ev.format || 'single-elim', phase: ev.phase || null, swissRounds: ev.swissRounds || null, topCut: ev.topCut || null };
        // >>> v182-bracket-unchanged
        // ⚠ 混入 uid（審查 P1-1）：回應裡的 mine 依 uid 而定；同一分頁換帳號時前端若沿用上一個帳號的 bv，不可回 unchanged（否則沿用別人的 mine ⇒ 進場按鈕被藏）。
        const _bvV182 = String(_cache.sigV182 || '') + '.' + bracketDigestV182(String(id.uid || '') + '|' + JSON.stringify(_evOutV182));
        if (_cache.sigV182 && typeof req.query.bv === 'string' && req.query.bv === _bvV182) {
          const _vw = {};
          for (const m of _cache.matchesRaw) if (m.status === 'playing' && m.roomId) _vw[bracketMatchKeyV182(m)] = countSpectators(m.roomId);
          return res.json({ unchanged: true, bv: _bvV182, viewers: _vw });
        }
        // <<< v182-bracket-unchanged
        res.json({
          bv: _bvV182,   // ⭐v1.82 內容簽章（前端下一發帶 ?bv=）
          event: _evOutV182,
          matches: _cache.matchesRaw.map((m) => ({ round: m.round, idx: m.idx, phase: m.phase, p1name: m.p1name, p2name: m.p2name, winnerName: m.winnerName, winner: (m.winnerUid && m.winnerUid === m.p1uid) ? 'p1' : (m.winnerUid && m.winnerUid === m.p2uid) ? 'p2' : null, status: m.status, bye: m.bye, mine: (m.p1uid === id.uid || m.p2uid === id.uid), roomId: m.status === 'playing' ? (m.roomId || null) : null, viewers: (m.status === 'playing' && m.roomId) ? countSpectators(m.roomId) : 0 })),
          standings: _cache.standingsRaw ? _cache.standingsRaw.map((s) => ({ rank: s.rank, name: s.name, matchPoints: s.matchPoints, w: s.w, l: s.l, owp: s.owp, oowp: s.oowp, dropped: !!s.dropped, mine: s.uid === id.uid })) : null,
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 觀戰：列出進行中的對戰（任何登入者可看）
    app.get('/api/tournament/spectate/list', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.json({ matches: [] });
        // v0.43：排除「自己參賽」的對戰 — 參賽者不該觀戰自己的對局(會拿到 redact 手牌→誤以為變觀戰看不到手牌)。
        const ms = await TMATCH.find({ eventId: ev._id, status: 'playing', roomId: { $ne: null }, p1uid: { $ne: id.uid }, p2uid: { $ne: id.uid } }).toArray();
        res.json({ matches: ms.map((m) => ({ roomId: m.roomId, round: m.round, p1name: m.p1name, p2name: m.p2name })) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 觀戰：取對局盤面（雙方手牌 redact 成卡背，防作弊；觀戰者不可操作）
    app.get('/api/tournament/spectate/state', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        const room = String(req.query.room || '');
        const cv = Number(req.query.v);
        // v0.68 降載：先比對版本，相符則免深拷貝蓋手牌，回精簡 unchanged。
        const light = await TROOMS.findOne({ _id: room }, { projection: { gameState: 0 } });
        if (!light) return res.json({ version: -1, waiting: true });
        // v6.150：當事人不得走觀戰端點。/spectate/list 從 v0.43 就排除自己的場、前端也有防呆，
        //   但端點本身沒擋 —— 房號是 /bracket 公開回傳的，對戰中的玩家直接打這裡就繞過了玩家端遮蔽。
        if (Array.isArray(light.seats) && light.seats.indexOf(id.uid) >= 0) return res.status(403).json({ error: '不能觀戰自己的對戰' });
        markSpectator(room, id.uid);  // v0.80 觀戰人數:記錄此觀戰者心跳
        if (Number.isFinite(cv) && cv >= 0 && cv === light.version) {
          return res.json({ version: light.version, unchanged: true, seats: [null, null], names: light.names, spectate: true });
        }
        const doc = await TROOMS.findOne({ _id: room });
        if (!doc || !doc.gameState) return res.json({ version: -1, waiting: true });
        // v6.150：收斂到玩家端同一條中央出口（seat=-1 ⇒ 雙方的 hand/deck/prizes 都遮、
        //   privateMessage 全剝除）。原本只蓋 hand —— **牌庫順序與獎賞內容照樣送給觀戰者**，
        //   而房號是公開的，等於玩家端的遮蔽可以整條繞過。log 截尾也由 _capLog 一併處理。
        res.json({ gameState: _stateForSeat(doc.gameState, -1), version: doc.version, seats: [null, null], names: doc.names, spectate: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 進入我這輪的對戰（建/取伺服器權威房）
    app.post('/api/tournament/match/enter', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'match/enter')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        // v0.40 多賽事：玩家可能同時報名多場 → 跨所有「進行中」賽事找「我這輪可進場」的對戰。
        const _runEv = await TEVENTS.find({ status: 'running' }).toArray();
        let ev = null, m = null;
        for (const _e of _runEv) {
          const _mm = await TMATCH.findOne({ eventId: _e._id, round: _e.currentRound, status: { $ne: 'done' }, p1uid: { $ne: null }, p2uid: { $ne: null }, $or: [{ p1uid: id.uid }, { p2uid: id.uid }] });
          if (_mm) { ev = _e; m = _mm; break; }
        }
        if (!ev) return res.json({ error: '賽事尚未開始或已結束' });
        if (!m) return res.json({ error: '你目前沒有可進行的對戰（可能在等對手、等下一輪、或已淘汰）' });
        // 倒數休息 gate：到 enterOpenAt 才可進場
        const cdMin = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
        const enterOpenAt = (ev.roundStartedAt || 0) + cdMin * 60000;
        if (Date.now() < enterOpenAt) return res.json({ error: '本輪休息倒數中，時間到才可進場', enterOpenAt });
        // 標記本人已進場（未進場判負用）— v0.56 原子化：兩人同時進場時不可 read-modify-write 整包覆蓋
        //   (曾致先進場者旗標被後進場者讀到的舊值覆蓋→打到一半被誤判未進場)。先確保 entered 為陣列，
        //   再用 positional $set 只更新自己那一格，兩座位互不干擾。
        const mySeat0 = (id.uid === m.p1uid) ? 0 : 1;
        await TMATCH.updateOne({ _id: m._id, entered: { $exists: false } }, { $set: { entered: [false, false] } });
        await TMATCH.updateOne({ _id: m._id }, { $set: { ['entered.' + mySeat0]: true } });
        // ⭐v6.214② **純遙測**：第一次進場的時刻。目前站上完全沒有「玩家實際多久才進場」的資料
        //   （TMATCH 只有 entered 布林），所以「容許窗要縮到幾分鐘」只能用既有門檻推論。
        //   ⚠ 這個欄位**不參與任何判定**（未進場判負一律只看 entered），純粹是為了讓下一次
        //     調整有真實分佈可以依據。只寫第一次（條件是那一格還是 null）。
        try {
          await TMATCH.updateOne({ _id: m._id, enteredAt: { $exists: false } }, { $set: { enteredAt: [null, null] } });
          await TMATCH.updateOne({ _id: m._id, ['enteredAt.' + mySeat0]: null }, { $set: { ['enteredAt.' + mySeat0]: Date.now() } });
        } catch (e) { /* 遙測失敗絕不可以擋住玩家進場 */ }
        let roomId = m.roomId;
        if (!roomId) {
          roomId = 'mr_' + m._id;
          const reg1 = await TREGS.findOne({ _id: ev._id + '__' + m.p1uid });
          const reg2 = await TREGS.findOne({ _id: ev._id + '__' + m.p2uid });
          if (!reg1 || !reg2) return res.status(500).json({ error: '找不到玩家牌組' });
          let gs;
          try { gs = makeGame([reg1.deckEntries, reg2.deckEntries], [m.p1name, m.p2name], [reg1.coinPref || 'random', reg2.coinPref || 'random']); }
          catch (e) { return res.status(500).json({ error: '建立對局失敗（牌組可能含未支援卡）：' + e.message }); }
          // v5.597 競態修正：兩位玩家(或玩家+觀戰)幾乎同時 enter 時，都會讀到 m.roomId=null 而各自
          //   makeGame()（各自洗牌/擲幣＝兩個不同對局），原本用 $set 後者覆蓋前者 → 兩端拿到「同版本號
          //   但內容不同」的分歧狀態，版本式 adopt 永遠收斂不了 → 其中一方卡死/觀戰拿到瞬時 null 卡在等待。
          //   改為 $setOnInsert：gameState 等建局欄位只在「第一次 insert」寫入，並發的第二次 enter 不覆蓋，
          //   兩端必收斂到同一局。upsert 的 insert 在 MongoDB 層級是原子的（同 _id 只有一個 insert 成功）。
          await TROOMS.updateOne({ _id: roomId }, {
            $setOnInsert: { _id: roomId, seats: [m.p1uid, m.p2uid], names: [m.p1name, m.p2name], decks: [reg1.deckEntries, reg2.deckEntries], gameState: gs, version: 1, matchId: m._id, eventId: ev._id, lastActionAt: Date.now(), idleForfeitMin: (ev.idleForfeitMin > 0 ? ev.idleForfeitMin : 3), actorSeat: currentActorSeat(gs) },   // v6.151 初始 actorSeat
            $set: { updatedAt: Date.now() },
          }, { upsert: true });
          await TMATCH.updateOne({ _id: m._id }, { $set: { roomId, status: 'playing', gameStartedAt: Date.now() } });
        }
        const seat = (id.uid === m.p1uid) ? 0 : 1;
        res.json({ roomId, seat });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 玩家投降：對戰中按「投降離開」→ 立即判對手勝 + 晉級（不必等對局時限）
    app.post('/api/tournament/match/forfeit', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'match/forfeit')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        // v0.40 多賽事：跨所有進行中賽事找我「對戰中」的場
        const _runEv = await TEVENTS.find({ status: 'running' }).toArray();
        let ev = null, m = null;
        for (const _e of _runEv) {
          const _mm = await TMATCH.findOne({ eventId: _e._id, status: 'playing', $or: [{ p1uid: id.uid }, { p2uid: id.uid }] });
          if (_mm) { ev = _e; m = _mm; break; }
        }
        if (!ev || !m) return res.json({ ok: true, note: '無進行中對戰' });
        if (!m) return res.json({ ok: true, note: '無進行中對戰' });
        const mySeat = (id.uid === m.p1uid) ? 0 : 1;
        const winSeat = 1 - mySeat;
        const wUid = winSeat === 0 ? m.p1uid : m.p2uid, wName = winSeat === 0 ? m.p1name : m.p2name;
        const lName = mySeat === 0 ? m.p1name : m.p2name;
        // >>> v184-forfeit-resolve-cas
        // ⭐server v1.84（擴容審查剩下的小事）：投降比照 /drop 改成條件式寫入——只有這一場「仍在對戰中」才寫成投降。
        //   從上面的 findOne 到這裡之間，這一場可能已經被別的路徑收掉（正常打完、時限判定、對手同時投降、棄賽）；
        //   原本無條件覆寫 ⇒ 會把已經判好的結果改成投降，而且房間／公告／推進輪次會再做一次。沒搶到 ⇒ 什麼都不做。
        //   ⭐（審查 P3-5）房間盤面已經是 game-over 而且**勝負已定**（winner 是 0／1 或平手；只是 TMATCH 還沒寫入、等對帳補寫）⇒ 也不寫投降，
        //     免得勝方按「投降離開」把結果翻掉。沒有勝方的 game-over（對帳會印「需人工確認」的死角）照舊允許投降收尾。
        //   只投影三個小欄位；投降是低頻動作，不影響負載。
        if (m.roomId) { const _rpV184 = await TROOMS.findOne({ _id: m.roomId }, { projection: { 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.isDraw': 1 } }); const _gV184 = _rpV184 && _rpV184.gameState; if (_gV184 && _gV184.phase === 'game-over' && (_gV184.winner === 0 || _gV184.winner === 1 || _gV184.isDraw === true)) return res.json({ ok: true, note: '對戰已結束' }); }
        const _fwV184 = await TMATCH.updateOne({ _id: m._id, status: 'playing' }, { $set: { winnerUid: wUid, winnerName: wName, status: 'done', forfeit: true, endedAt: Date.now() } });   // ⭐v1.65 endedAt：賽程表顯示對局時間
        if (_fwV184 && _fwV184.matchedCount === 0) return res.json({ ok: true, note: '對戰已結束' });
        // <<< v184-forfeit-resolve-cas
        if (m.roomId) { try { await forceRoomGameOverV183(m.roomId, (room) => { const og = JSON.parse(JSON.stringify(room.gameState)); og.phase = 'game-over'; og.winner = winSeat; og.winReason = (lName || '對手') + ' 投降，' + wName + ' 勝'; return og; }, Date.now()); } catch (e) { /* best-effort */ } }   // ⭐v1.83（審查 P2-1）版本 CAS＋重試
        await postSystemChat('🏳 ' + (lName || '一方') + ' 投降，' + wName + ' 獲勝。');
        await advanceOrFinish(m, wUid, wName);
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ⭐⭐⭐v6.188 中途棄賽（瑞士制＝退出後續配對；單淘汰＝投降退出）。
    //   採**方案 B：移出配對池**，而不是「照排然後自動判勝」——
    //   照排會把棄賽者勝率壓到 0.25 地板、連帶拖累**所有前對手的 OWP**，
    //   而且每輪都有一個人白拿 3 分。移出配對池才是官方 Play! Pokémon 的做法。
    //   ⚠⚠ 站長裁定①：**棄賽不可逆**。本檔刻意**沒有**任何取消棄賽的端點，
    //     誤按的個案由站長在後台處理；玩家端唯一的保護是按下去前的確認框。
    app.post('/api/tournament/drop', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (tournRequireVerified(id, res, 'drop')) return;   // ⭐⭐⭐v6.292 冒名閘（helper 定義在 tournIdentity 正下方，v6.291）
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(409).json({ error: '目前沒有賽事' });
        if (ev.status === 'finished') return res.status(409).json({ error: '賽事已結束，無法棄賽' });
        // ⚠ 措辭要誠實（Fable 審查）：/unregister 只在 registration 階段開放，
        //   報到階段叫人去「退賽」等於指了一條不存在的路。
        if (ev.status !== 'running') return res.status(409).json({ error: ev.status === 'registration' ? '賽事尚未開賽，請改用賽事卡片上的「退賽」取消報名' : '賽事尚未開賽，此階段無法棄賽' });
        const reg = await TREGS.findOne({ _id: ev._id + '__' + id.uid });
        if (!reg) return res.status(409).json({ error: '你未參加本賽事' });
        if (reg.dropped) return res.status(409).json({ error: '你已經棄賽了（棄賽無法復原）' });
        const _now = Date.now();
        // ⚠ 條件式更新搶占：只有真的把 dropped 從「非 true」翻成 true 的那一次才往下收尾，
        //   防連點造成重複公告／重複收場（v6.140「刪除連點 → 成功卻報錯」的同族防護）。
        const _claim = await TREGS.updateOne({ _id: reg._id, dropped: { $ne: true } }, { $set: { dropped: true, droppedAt: _now } });
        if (!_claim || _claim.modifiedCount !== 1) return res.status(409).json({ error: '你已經棄賽了（棄賽無法復原）' });
        const myName = reg.name || '一位選手';
        await postSystemChat('🏳 ' + myName + ' 已中途棄賽，後續輪次不再排入配對。');
        // 收掉我當前尚未結束的那一場（含還沒進場的 pending）—— 否則本輪永遠打不完。
        const m = await TMATCH.findOne({ eventId: ev._id, status: { $in: ['pending', 'playing'] }, $or: [{ p1uid: id.uid }, { p2uid: id.uid }] });
        if (m) {
          const mySeat = (id.uid === m.p1uid) ? 0 : 1;
          const oppUid = mySeat === 0 ? m.p2uid : m.p1uid;
          const oppName = mySeat === 0 ? m.p2name : m.p1name;
          const oppReg = oppUid ? await TREGS.findOne({ _id: ev._id + '__' + oppUid }) : null;
          const oppDropped = !!(oppReg && oppReg.dropped);
          // ⚠⚠v6.188（Fable 審查抓到）：從 findOne 到 updateOne 之間，這一場可能已經被別的路徑收掉
          //   （正常打完的 onMatchGameOver、對手同時投降、雙方同時棄賽交錯）。沒有 CAS 就會**無條件
          //   覆寫已經 done 的結果** —— 最壞是「我正贏、盤面剛判我勝，我同時按棄賽」把自己的勝場
          //   改寫成對手 forfeit 勝。⇒ 兩處 updateOne 都加 status 條件，沒搶到就不做任何收場副作用
          //   （不推 game-over、不公告），直接交給既有流程。reg 端的 dropped 早就是條件式搶占了。
          const _mFilter = { _id: m._id, status: { $in: ['pending', 'playing'] } };
          if (!oppUid || oppDropped) {
            // ⚠⚠ 兩人都棄賽 ⇒ 雙敗，用**新旗標 doubleDrop**。
            //   **絕不重用 doubleNoShow**：那個旗標在賽果頁與歸檔裡的語意是「兩人都沒出現」，
            //   混用會讓事後對帳分不出「棄賽」與「掛機沒出現」（v6.156 明確教訓）。
            //   計分邏輯 swiss.ts 現成：status==='done' 且 winnerUid===null ⇒ 雙方各記一敗、都不得分。
            const _w = await TMATCH.updateOne(_mFilter, { $set: { status: 'done', winnerUid: null, winnerName: null, doubleDrop: true, endedAt: Date.now() } });   // ⭐v1.65 endedAt
            if (_w && _w.matchedCount === 1) {
              await _forceGameOver(m, null, '雙方皆已棄賽，本場雙敗');
              await postSystemChat('🏳 第 ' + m.round + ' 輪 ' + (m.p1name || 'P1') + ' vs ' + (m.p2name || 'P2') + '：雙方皆已棄賽，本場以雙敗處理。');
            }
          } else {
            // 對戰中棄賽 ⇒ 沿用既有 /match/forfeit 的收場方式（對手勝 + 房間盤面推成 game-over）。
            const _w = await TMATCH.updateOne(_mFilter, { $set: { winnerUid: oppUid, winnerName: oppName, status: 'done', forfeit: true, dropForfeit: true, endedAt: Date.now() } });   // ⭐v1.65 endedAt
            if (_w && _w.matchedCount === 1) {
              await _forceGameOver(m, 1 - mySeat, myName + ' 棄賽，' + oppName + ' 勝');
              await postSystemChat('🏳 ' + myName + ' 棄賽，本場由 ' + oppName + ' 獲勝。');
            }
          }
          await checkRoundAdvance(ev._id);
        } else {
          // 沒有進行中的對戰（例如輪次之間的休息時間）⇒ 本輪不需要收尾。
          await checkRoundAdvance(ev._id);
        }
        await finishIfLastSurvivor(ev._id);
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：裁定平手場(時限到雙方獎賞相同)的勝者
    app.post('/api/tournament/admin/match/resolve', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可裁定' });
        const matchId = String((req.body && req.body.matchId) || '');
        const winnerSeat = Number(req.body && req.body.winnerSeat);
        const m = await TMATCH.findOne({ _id: matchId });
        if (!m) return res.status(404).json({ error: '找不到該場次' });
        if (m.status === 'done') return res.status(409).json({ error: '該場次已結束' });
        if (winnerSeat !== 0 && winnerSeat !== 1) return res.status(400).json({ error: 'winnerSeat 需 0 或 1' });
        const wUid = winnerSeat === 0 ? m.p1uid : m.p2uid, wName = winnerSeat === 0 ? m.p1name : m.p2name;
        if (!wUid) return res.status(400).json({ error: '該座位無玩家，無法判勝' });
        // >>> v184-forfeit-resolve-cas
        // ⭐server v1.84：管理員裁定同樣改條件式——上面檢查過「未結束」之後若剛好被別的路徑收掉，就不覆寫、不重複公告與推進。
        const _rwV184 = await TMATCH.updateOne({ _id: m._id, status: { $ne: 'done' } }, { $set: { winnerUid: wUid, winnerName: wName, status: 'done', adminResolved: true, endedAt: Date.now() } });   // ⭐v1.65 endedAt
        if (_rwV184 && _rwV184.matchedCount === 0) return res.status(409).json({ error: '該場次已結束' });
        // <<< v184-forfeit-resolve-cas
        if (m.roomId) { try { await forceRoomGameOverV183(m.roomId, (room) => { const og = JSON.parse(JSON.stringify(room.gameState)); og.phase = 'game-over'; og.winner = winnerSeat; og.winReason = '管理員裁定：' + wName + ' 勝'; return og; }, Date.now()); } catch (e) { /* best-effort */ } }   // ⭐v1.83（審查 P2-1）版本 CAS＋重試
        await postSystemChat('⚖️ 管理員裁定：' + wName + ' 獲勝。');
        await advanceOrFinish(m, wUid, wName);
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：列出所有「未結束」場次（強制裁定卡死場用，不限平手）
    app.get('/api/tournament/admin/pending-matches', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.json({ pending: [] });
        const ms = await TMATCH.find({ eventId: ev._id, status: { $ne: 'done' } }).sort({ round: 1, idx: 1 }).toArray();
        res.json({ pending: ms.map((m) => ({ matchId: m._id, round: m.round, idx: m.idx, p1name: m.p1name, p2name: m.p2name, hasP1: !!m.p1uid, hasP2: !!m.p2uid, status: m.status })) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：重賽（從擲硬幣重新開始該場對局；只限尚未結束的場）（⭐v1.69 站長 2026-10-16 裁定：玩家看得到的系統訊息統一寫「擲硬幣」）
    app.post('/api/tournament/admin/match/restart', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const matchId = String((req.body && req.body.matchId) || '');
        const m = await TMATCH.findOne({ _id: matchId });
        if (!m) return res.status(404).json({ error: '找不到該場次' });
        if (m.status === 'done') return res.status(409).json({ error: '已結束的場次無法重賽（請改用強制裁定／完賽）' });
        if (!m.p1uid || !m.p2uid) return res.status(400).json({ error: '此場尚未湊齊兩位玩家，無法重賽' });
        const ev = await TEVENTS.findOne({ _id: m.eventId });
        const reg1 = await TREGS.findOne({ _id: m.eventId + '__' + m.p1uid });
        const reg2 = await TREGS.findOne({ _id: m.eventId + '__' + m.p2uid });
        if (!reg1 || !reg2) return res.status(500).json({ error: '找不到玩家牌組' });
        // ⭐v6.188 棄賽不可逆：rematch 會 $unset 一整排結果旗標並把場子重新開打，
        //   對已棄賽的玩家等於把他抓回賽程（而他很可能早就離線了）⇒ 一律擋下。
        if (reg1.dropped || reg2.dropped) return res.status(409).json({ error: '此場有玩家已中途棄賽，無法重賽（需先在資料庫清除該玩家的 dropped 標記）' });
        let gs;
        try { gs = makeGame([reg1.deckEntries, reg2.deckEntries], [m.p1name, m.p2name], [reg1.coinPref || 'random', reg2.coinPref || 'random']); }
        catch (e) { return res.status(500).json({ error: '建立對局失敗：' + e.message }); }
        const roomId = m.roomId || ('mr_' + m._id);
        const prev = await TROOMS.findOne({ _id: roomId });
        await TROOMS.updateOne({ _id: roomId }, { $set: { _id: roomId, seats: [m.p1uid, m.p2uid], names: [m.p1name, m.p2name], decks: [reg1.deckEntries, reg2.deckEntries], gameState: gs, version: ((prev && prev.version) || 0) + 1, matchId: m._id, eventId: m.eventId, updatedAt: Date.now(), lastActionAt: Date.now(), recentActs: { s0: [], s1: [] }, idleForfeitMin: (ev && ev.idleForfeitMin > 0 ? ev.idleForfeitMin : 3), actorSeat: currentActorSeat(gs), timeLimitTurn: null } }, { upsert: true });   // v6.151 初始 actorSeat；⭐v1.67（Opus 複審 P1）重賽沿用同一個房間 ⇒ 清掉上一局的最後回合標記（設 null：/action 只認數字），否則新對局一打到那個回合數就被 /action 擋住
        await TMATCH.updateOne({ _id: m._id }, { $set: { roomId, status: 'playing', winnerUid: null, winnerName: null, gameStartedAt: Date.now(), entered: [true, true] }, $unset: { noShow: '', doubleNoShow: '', forfeit: '', idleForfeit: '', timeLimit: '', adminResolved: '', timeLimitReached: '', timeLimitTurn: '', timeLimitCalledAt: '', timeLimitVerdict: '', draw: '', doubleDrop: '', dropForfeit: '' } });
        await TREPLAY.deleteMany({ matchId: m._id }).catch(() => {});  // v0.83 重賽重用 matchId→清舊局快照,避免 $setOnInsert 冪等把兩局混成一場
        await postSystemChat('🔄 管理員將「' + m.p1name + ' vs ' + m.p2name + '」重新開賽（從擲硬幣重新開始）。');
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：強制完賽（賽事卡死的最終安全閥；可指定冠軍 seat，或無冠軍結束）
    app.post('/api/tournament/admin/event/force-finish', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.status(404).json({ error: '沒有進行中的賽事' });
        const champUid = (req.body && req.body.championUid) || null;
        const champName = (req.body && req.body.championName) || null;
        await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', championUid: champUid, championName: champName, forceFinished: true } });
        if (champUid) await recordChampion(ev, champUid, champName);
        await recordTournamentArchive({ ...ev, championUid: champUid, championName: champName });
        await postSystemChat(champName ? ('🏆 管理員強制完賽，冠軍：' + champName) : '⚠️ 管理員強制結束賽事（無冠軍）。');
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 名人堂：歷屆冠軍列表（公開，登入即可看）
    app.get('/api/tournament/champions', async (req, res) => {
      try {
        // v0.85：官方賽與社群賽各取最近 100 位冠軍(原為混合上限 200 → 某類多時會擠掉另一類)。
        //   communityEvent!=true(含缺欄/false/null)=官方賽；communityEvent=true=社群自辦賽。前端依同旗標分流渲染。
        const _officialC = await TCHAMPS.find({ communityEvent: { $ne: true } }).sort({ finishedAt: -1 }).limit(100).toArray();
        const _communityC = await TCHAMPS.find({ communityEvent: true }).sort({ finishedAt: -1 }).limit(100).toArray();
        const cs = _officialC.concat(_communityC);
        // ⭐v6.244：名人堂顯示的日期＝**開賽日**（startedAt），不是冠軍產生時間（finishedAt）。
        //   startedAt 是本版才開始寫進 TCHAMPS 的新欄位 ⇒ 舊紀錄在**讀取端**用同一場賽事的
        //   歸檔（TARCHIVE，_id = 'arch_' + eventId）補上，**零資料遷移、不改寫任何既有文件**。
        //   ⚠ 效能：這一發只在真的有缺欄時才發、只吃 _id 索引、projection 只取 3 個小欄位
        //     （不碰 players/matches 這兩個大欄位）；等舊紀錄都補完欄位後，_needIds 為空、
        //     這一發會自動消失。⚠ finishedAt 照舊回傳、欄位一個都沒拿掉。
        const _needIds = [];
        for (const c of cs) if (!c.startedAt && c.eventId) _needIds.push('arch_' + c.eventId);
        const _startByEvent = new Map();
        if (_needIds.length) {
          const _arcs = await TARCHIVE.find({ _id: { $in: _needIds } },
            { projection: { eventId: 1, startedAt: 1, createdAt: 1 } }).toArray();
          for (const a of _arcs) _startByEvent.set(String(a.eventId), a.startedAt || a.createdAt || 0);
        }
        res.json({ champions: cs.map((c) => ({ id: c._id, eventId: c.eventId, eventName: c.eventName, championName: c.championName, deckName: c.deckName || '', playerCount: c.playerCount || 0, startedAt: c.startedAt || _startByEvent.get(String(c.eventId)) || 0, finishedAt: c.finishedAt || 0, communityEvent: !!c.communityEvent })) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.61 公開：名人堂點選 → 取該賽事「當初賽程」(從歸檔 TARCHIVE，永久保存)。回每輪 matches + 勝負，前端翻頁顯示。
    app.get('/api/tournament/champion-bracket', async (req, res) => {
      try {
        const eid = String((req.query && req.query.eventId) || '');
        if (!eid) return res.status(400).json({ error: '缺少 eventId' });
        const a = await TARCHIVE.findOne({ _id: 'arch_' + eid });
        if (!a) return res.status(404).json({ error: '找不到該賽事的賽程歸檔' });
        const ms = (a.matches || []).slice().sort((x, y) => (x.round - y.round) || (x.idx - y.idx));
        const rounds = ms.reduce((mx, m) => Math.max(mx, m.round || 1), 1);
        res.json({
          eventName: a.eventName || '錦標賽', championName: a.championName || null,
          playerCount: a.playerCount || 0, finishedAt: a.finishedAt || 0, format: a.format || 'single-elim', rounds,
          matches: ms.map((m) => ({
            round: m.round, idx: m.idx, p1name: m.p1name || null, p2name: m.p2name || null, bye: !!m.bye, status: m.status || 'done',
            winner: (m.winnerUid && m.winnerUid === m.p1uid) ? 'p1' : ((m.winnerUid && m.winnerUid === m.p2uid) ? 'p2' : null),
          })),
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // ── v0.66 玩家戰績聚合 helpers ──────────────────────────────────────────
    // 從某場 matches 推導 Top Cut 名次（決賽/4強/8強）。回傳 { finals, top4, top8 }（皆 Set<uid>）。
    function _detectCutPlacements(matches) {
      const out = { finals: new Set(), top4: new Set(), top8: new Set() };
      if (!matches || !matches.length) return out;
      const byRound = new Map(); let maxRound = 0;
      for (const m of matches) { const r = m.round || 1; if (!byRound.has(r)) byRound.set(r, []); byRound.get(r).push(m); if (r > maxRound) maxRound = r; }
      const playersIn = (r) => { const s = new Set(); for (const m of (byRound.get(r) || [])) { if (m.bye) { if (m.p1uid) s.add(m.p1uid); continue; } if (m.p1uid) s.add(m.p1uid); if (m.p2uid) s.add(m.p2uid); } return s; };
      const winnersIn = (r) => { const s = new Set(); for (const m of (byRound.get(r) || [])) if (m.winnerUid) s.add(m.winnerUid); return s; };
      const nonByeCount = (r) => (byRound.get(r) || []).filter((m) => !m.bye).length;
      const subset = (a, b) => { for (const x of a) if (!b.has(x)) return false; return true; };
      if (nonByeCount(maxRound) !== 1) return out;             // 非單一決賽場 → 結構異常，保守不判
      out.finals = playersIn(maxRound);
      const sr = maxRound - 1;
      if (byRound.has(sr) && nonByeCount(sr) <= 2 && subset(out.finals, winnersIn(sr))) {
        out.top4 = playersIn(sr);
        const qr = maxRound - 2;
        if (byRound.has(qr) && nonByeCount(qr) >= 3 && nonByeCount(qr) <= 4 && subset(out.top4, winnersIn(qr))) {
          out.top8 = playersIn(qr);
        }
      }
      return out;
    }
    // ⭐ v6.111：名次推導是**唯一來源**，掛到 app.locals 供「奪冠報告」端點重用。
    //   ⚠ 絕對不要在別處再抄一份 —— 這個函式的保守條件（決賽必須是單一場、四強必須是
    //   決賽兩人的上一輪、八強同理）是刻意寫死的；抄一份出去、哪天只改一邊，
    //   兩處就會對同一場賽事算出不同名次，而且沒有任何錯誤訊息。
    app.locals = app.locals || {};
    app.locals._detectCutPlacements = _detectCutPlacements;

    // ════════════════════════════════════════════════════════════════════
    // v6.138 批次1：牌組公布欄（deckPosts）後端
    //
    // 設計定案見 docs/牌組公布欄-設計定案.md。四項 Wilson 拍板：
    //   ① 名次標示＝冠軍／亞軍／四強（單敗淘汰沒有季軍賽，3 與 4 名本來就分不出）
    //   ② 賽事投稿鎖定「比賽當時那副」（報名時已存進 TREGS.deckEntries → 歸檔 players[]）
    //   ③ 先發後審：即時上架，admin 可下架
    //   ④ 名次投稿只開網站賽（champion-report 的名次推導本來就排除社群賽）
    //
    // ⚠ 整段包在自己的 try/catch 內。這裡是**賽事段閉包內部**（要用 tournIdentity /
    //   TPOOL / TARCHIVE / TEVENTS / _detectCutPlacements），而賽事段的外層 catch 一掛
    //   會連「休閒閒置自動判負」一起停用 —— 所以本段任何 throw 都必須就地吞掉，
    //   絕不能往上冒泡。
    // ════════════════════════════════════════════════════════════════════
    try {
      const DPOSTS = db.collection('deckPosts');
      const DPLIKES = db.collection('deckPostLikes');
      const DPDOWNS = db.collection('deckPostDownloads');
      // v6.182 留言板：留言另存一張表（軟刪），deckPosts 上的 commentCount 只是非正規化快照。
      const DPCOMM = db.collection('deckPostComments');
      // 列表查詢的三種排序都要索引；status 一定在 filter 裡。
      DPOSTS.createIndex({ status: 1, createdAt: -1 }).catch(() => { /* best-effort */ });
      DPOSTS.createIndex({ status: 1, likeCount: -1 }).catch(() => { /* best-effort */ });
      DPOSTS.createIndex({ status: 1, downloadCount: -1 }).catch(() => { /* best-effort */ });
      // ⭐v6.185 「最新留言」排序 —— 沒有這條索引就會整表掃描 + 記憶體排序。
      DPOSTS.createIndex({ status: 1, lastCommentAt: -1 }).catch(() => { /* best-effort */ });

      /**
       * ⭐⭐v6.185 一次性回填 lastCommentAt（啟動時 fire-and-forget，冪等）。
       *
       * ⚠ 為什麼一定要有這個：v6.182 起就有留言了，但那些投稿的 doc **沒有 lastCommentAt**
       *   這個欄位。mongo 的 descending 把「欄位缺席」當 null 排在 0 之後 ⇒
       *   **已經有留言的舊投稿會排在「完全沒有留言」的新投稿後面**，正好是反的。
       *   靠站長手動打 /api/admin/deck-posts/recount 才會好 —— 那是個沒有按鈕的端點，
       *   等於這個功能上線當天就是壞的。所以改成自己補。
       * ⚠ 冪等：補完之後就不再有缺席的 doc ⇒ 下次啟動第一個查詢就回 0 筆、直接結束。
       * ⚠ 全程 best-effort：任何一步失敗只會讓排序退化成「舊投稿排最後」，
       *   絕不能讓整個 deckPosts 區段註冊失敗（那會連公布欄都打不開）。
       */
      async function dpBackfillLastCommentAt() {
        const stale = await DPOSTS.find({ lastCommentAt: { $exists: false } }, { projection: { _id: 1 } }).limit(5000).toArray();
        if (!stale.length) return 0;
        const rows = await DPCOMM.aggregate([
          { $match: { status: { $ne: 'deleted' } } },
          { $group: { _id: '$postId', last: { $max: '$createdAt' } } },
        ]).toArray();
        const lm = new Map(rows.map((x) => [x._id, x.last || 0]));
        let n = 0;
        for (const p of stale) {
          await DPOSTS.updateOne({ _id: p._id }, { $set: { lastCommentAt: lm.get(p._id) || 0 } });
          n++;
        }
        _dpListCache.clear();
        return n;
      }
      Promise.resolve().then(dpBackfillLastCommentAt).then((n) => {
        if (n) console.log('[deck-posts] lastCommentAt 回填完成：' + n + ' 筆（v6.185 一次性，之後不再執行）');
      }).catch((e) => console.warn('[deck-posts] lastCommentAt 回填失敗（可改用 admin 的 recount 端點）:', e && e.message));
      DPOSTS.createIndex({ uid: 1 }).catch(() => { /* best-effort */ });
      DPOSTS.createIndex({ 'tournament.eventId': 1, uid: 1 }).catch(() => { /* best-effort */ });
      DPLIKES.createIndex({ postId: 1 }).catch(() => { /* best-effort */ });
      DPDOWNS.createIndex({ postId: 1 }).catch(() => { /* best-effort */ });
      // 留言列表恆為「某一篇 × 未刪除 × 依時間」⇒ 這支複合索引就是全部查詢的形狀。
      DPCOMM.createIndex({ postId: 1, status: 1, createdAt: -1 }).catch(() => { /* best-effort */ });
      DPCOMM.createIndex({ uid: 1, createdAt: -1 }).catch(() => { /* best-effort */ });

      const DP_MAX_NOTES = 200;
      const DP_MAX_NAME = 40;
      const DP_TOURN_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;   // 賽後 30 天內可投稿
      const DP_PER_DAY = 3;          // 每人每日投稿上限
      const DP_ALIVE_CAP = 10;       // 每人未刪投稿總量上限
      const DP_POST_COOLDOWN = 60 * 1000;
      const DP_LIST_TTL = 30 * 1000;
      // v6.182 留言板。⚠ 這三個值是 Wilson 可調的政策參數，改動請一併更新前端的 COMMENT_MAX。
      const DP_CMT_MAX = 300;        // 單則留言字數上限（trim 後計算）
      const DP_CMT_PAGE = 50;        // 一次回幾則（預設值；上限 100）
      const DP_CMT_PER_MIN = 10;     // 每人每分鐘可送出的留言數
      const DP_CMT_RESERVED_NAME = '系統管理員';   // 只有 admin 的留言可以掛這個名字
      const DP_PLACEMENT = { CHAMPION: '冠軍', FINALS: '亞軍', TOP4: '四強' };

      // ── 限流：記憶體滑動窗（比照 rateLimitExport / mrRateLimitCheck 的既有慣例，本檔無 Redis）──
      const _dpBuckets = new Map();   // key -> [timestamps]
      function dpRate(key, windowMs, max) {
        const now = Date.now();
        const arr = (_dpBuckets.get(key) || []).filter((t) => now - t < windowMs);
        if (arr.length >= max) { _dpBuckets.set(key, arr); return false; }
        arr.push(now); _dpBuckets.set(key, arr);
        // ⚠ 淘汰要**先刪已過期的**。舊寫法按插入序砍 1000 個 key，被大量假 key 灌爆時
        //   會把別人（和自己）還在生效的投稿冷卻一起刪掉 —— 限流反而被沖掉。
        if (_dpBuckets.size > 5000) {
          for (const [k, v] of _dpBuckets) if (!v.length || now - v[v.length - 1] > 3600000) _dpBuckets.delete(k);
          if (_dpBuckets.size > 5000) { for (const k of _dpBuckets.keys()) { _dpBuckets.delete(k); if (_dpBuckets.size <= 4000) break; } }
        }
        return true;
      }
      // ⚠ 正式站走 cloudflared tunnel，origin 看到的 req.ip 是 localhost。
      //   但 x-forwarded-for 的**第一段是 client 可以任意填的**（Cloudflare 是 append 到尾端），
      //   拿它當限流 key ⇒ 每個請求換一個假 IP 就完全穿透。CF-Connecting-IP 由 Cloudflare
      //   覆寫、外部偽造不了，優先用它。（Fable 5 review 指出）
      /**
       * 退回一次 dpRate 的額度。
       * ⚠ 投稿冷卻在**任何驗證之前**就被消耗，所以「挑錯牌組被退回」也會吃掉 60 秒
       *   —— 玩家換一副合法的立刻撞 429，看起來像系統在刁難他（Fable 5 review 指出）。
       *   純粹是使用者輸入不合法時才退，濫用者送出的請求仍然照算。
       */
      function dpRateRefund(key) {
        const arr = _dpBuckets.get(key);
        if (arr && arr.length) arr.pop();
      }
      function dpIp(req) {
        const h = req.headers || {};
        const cf = h['cf-connecting-ip'];
        if (cf) return String(cf).trim();
        return String(h['x-forwarded-for'] || req.ip || '').split(',')[0].trim() || 'unknown';
      }

      // ── 身分：投稿／按讚／計數一律要 verified（tournIdentity 對沒帶 token 的請求會回
      //    verified:false 的 playerId 身分，那種身分可以隨便捏造 uid ⇒ 不能拿來當唯一鍵）──
      async function dpIdentity(req) {
        const id = await tournIdentity(req);
        if (!id || id.error) return { error: (id && id.error) || '需要登入', code: (id && id.code) || 401 };
        if (!id.verified) return { error: '請用 email 帳號登入後再操作', code: 403 };
        return id;
      }
      // 只讀身分：拿不到就回 null，不當錯誤（公開讀允許未登入）
      async function dpIdentitySoft(req) {
        try { const id = await tournIdentity(req); return (id && !id.error && id.verified) ? id : null; }
        catch (_e) { return null; }
      }

      // ── entries 正規化：只留 {cardId, count}，丟掉 role 等前端欄位 ──
      function dpNormalizeEntries(raw) {
        if (!Array.isArray(raw) || raw.length === 0 || raw.length > 120) return null;
        const merged = new Map();
        for (const e of raw) {
          if (!e || typeof e !== 'object') return null;
          const cid = String(e.cardId == null ? '' : e.cardId);
          const n = Number(e.count);
          // >>> v6685-deck-post-card-id
          // 雙連競技場的另一半由站內卡池分配獨立卡號（例如 19622-1）。
          // 只放行卡池已收錄的非純數字卡號，舊數字卡號交給既有牌組驗證。
          if (!/^[0-9]+$/.test(cid) && !TPOOL.has(cid)) return null;
          // <<< v6685-deck-post-card-id
          if (!Number.isInteger(n) || n < 1 || n > 60) return null;
          merged.set(cid, (merged.get(cid) || 0) + n);
        }
        const out = [...merged.entries()].map(([cardId, count]) => ({ cardId, count }));
        out.sort((a, b) => (a.cardId < b.cardId ? -1 : a.cardId > b.cardId ? 1 : 0));
        return out;
      }

      // ── 牌組合法性：走引擎 bundle 匯出的**同一支** validateDeck（src/lib/decks/validation.ts）──
      //   ⚠ 絕不在這裡抄一份規則。同名 4 張／重印例外／ACE SPEC 1 張／兩張合一偶數
      //      這些規則只要有第二份實作就一定漂移（v0.88／v0.93 的 classifyDeck 是同一個教訓）。
      //   ⚠ fail-open：舊版 server-engine.cjs 還沒 export validateDeck（要跑
      //      update-tournament.bat 重建）。此時只做結構檢查就放行 —— 投稿一副不合法的牌組
      //      後果是內容品質，不是安全漏洞；讓功能在舊 bundle 上直接 500 才是真的糟。
      function dpValidateDeck(entries, deckName) {
        const total = entries.reduce((n, e) => n + e.count, 0);
        if (total !== 60) return '牌組必須剛好 60 張（目前 ' + total + ' 張）';
        for (const e of entries) if (!TPOOL.get(e.cardId)) return '牌組含有本站沒有的卡片（id ' + e.cardId + '）';
        if (typeof TENG.validateDeck !== 'function') return null;   // 舊 bundle：只做結構檢查
        try {
          const r = TENG.validateDeck({ id: 'dp', name: deckName || '牌組', entries, createdAt: 0, updatedAt: 0 }, TPOOL);
          // ⚠ 欄位名是 legal（不是 valid）—— 寫錯會恆為 undefined ⇒ 驗證整條靜默失效
          if (r && r.legal === false && Array.isArray(r.issues) && r.issues.length) return r.issues[0];
        } catch (_e) { /* 驗證器本身出錯不擋投稿 */ }
        return null;
      }

      // ── 內容 hash：同一人重複投稿同一副牌時去重。不用 crypto（v0.75：ESM host 沒有 require）──
      function dpHash(entries) {
        const s = entries.map((e) => e.cardId + 'x' + e.count).join(',');
        let h1 = 0x811c9dc5, h2 = 0x01000193;
        for (let i = 0; i < s.length; i++) {
          const c = s.charCodeAt(i);
          h1 = ((h1 ^ c) * 16777619) >>> 0;
          h2 = ((h2 + c) * 2654435761) >>> 0;
        }
        return h1.toString(36) + h2.toString(36) + '_' + s.length;
      }

      // ── 序列化白名單：uid / email 絕不出現在任何公開回應 ──
      //   （比照 /api/rooms-archetypes 與 champion-report 的既有作法：逐欄挑，不 spread 整份 doc）
      function dpPublic(doc, extra) {
        const o = {
          id: doc._id,
          authorName: doc.authorName || '玩家',
          deckName: doc.deckName || '牌組',
          notes: doc.notes || '',
          archetype: doc.archetype || '',
          cardTotal: doc.cardTotal || 0,
          likeCount: doc.likeCount || 0,
          downloadCount: doc.downloadCount || 0,
          // ⚠ 留言數走 deckPosts 上的非正規化欄位，**列表頁絕不可以為了它去查 deckPostComments**
          //   —— 那就是每頁 20 次的 N+1（v6.119 讀放大的同一個教訓）。
          //   夾在 0 以下是防守性的：真正的權威是明細表，admin 的 recount 端點負責修正漂移。
          commentCount: Math.max(0, doc.commentCount || 0),
          replayCount: Math.max(0, doc.replayCount || 0),
          // ⭐v6.185 最近一則留言時間（0 = 從來沒有留言）。「最新留言」排序就是照它排。
          lastCommentAt: Math.max(0, doc.lastCommentAt || 0),
          createdAt: doc.createdAt || 0,
          tournament: doc.tournament
            ? { eventId: doc.tournament.eventId, eventName: doc.tournament.eventName, finishedAt: doc.tournament.finishedAt || 0, placementLabel: doc.tournament.placementLabel }
            : null,
        };
        if (extra) for (const k of Object.keys(extra)) o[k] = extra[k];
        return o;
      }

      // ── 原型分類：重用 admin 段的 classifyDeck（跨 IIFE helper 一律在**執行時**才從
      //    app.locals 取，不可在註冊時解構 —— v0.94／v1.01 兩次事故都是這樣炸的）──
      async function dpClassify(entries) {
        try {
          const H = (app.locals || {})._deckRuleHelpers;
          if (!H || typeof H.classifyDeck !== 'function' || typeof H.deckToSets !== 'function') return '';
          const rules = await db.collection('deckRules').find({ enabled: { $ne: false } }).toArray();
          if (!rules.length) return '';
          if (typeof H.getCardNameMap !== 'function') return '';
          const nameMap = await H.getCardNameMap();
          // ⚠ 簽名是 deckToSets(cardCounts, nameMap)，且回傳是 { rule, all } —— 不是 { name }。
          //    這兩個介面我一開始都寫錯，查了實作才對上（別憑印象接中央 helper）。
          const sets = H.deckToSets(entries, nameMap);
          const hit = H.classifyDeck(sets, rules);
          return (hit && hit.rule && hit.rule.name) ? String(hit.rule.name) : '';
        } catch (_e) { return ''; }
      }

      // ── v6.218 關鍵字搜尋 ─────────────────────────────────────────────
      //   語意（站長拍板三條）：①同一個輸入框自動判斷 ②部分比對（「路卡利歐」要中
      //   「超級路卡利歐ex」）③空白分隔多條件一律 AND。單 token 命中（OR）＝
      //   牌組名∨作者∨簡介∨原型名 含該字，∨ 牌組裡有卡名含該字的卡，∨ 該篇留言含該字。
      //   ⚠ 搜尋必須是伺服器端的、涵蓋全部投稿 —— 公布欄分頁載入，前端只篩得到當頁。
      //   ⚠ 卡名→cardId 解析放伺服器端：TPOOL 就是完整卡池（含官方 name）。
      let _dpCardNamePairs = null;   // [{ id, n }]，n=小寫卡名；卡池行程內不變 ⇒ 建一次
      function dpCardNamePairs() {
        if (!_dpCardNamePairs) {
          _dpCardNamePairs = [];
          for (const [cid, c] of TPOOL) {
            if (c && c.name) _dpCardNamePairs.push({ id: String(cid), n: String(c.name).toLowerCase() });
          }
        }
        return _dpCardNamePairs;
      }
      /** 輸入字串 → token 陣列：空白（含全形 \u3000）分隔、小寫、去重、每個截 30 字、最多 5 個。 */
      function dpSearchTokens(raw) {
        const s = String(raw == null ? '' : raw).slice(0, 80);
        const out = [];
        for (const t of s.split(/[\s\u3000]+/)) {
          const tok = t.trim().toLowerCase().slice(0, 30);
          if (tok && !out.includes(tok)) out.push(tok);
          if (out.length >= 5) break;
        }
        return out;
      }
      /** regex 特殊字元逐字轉義 —— 玩家輸入「+」「(」不可以變成語法錯誤或萬用比對。 */
      function dpSearchEscape(tok) { return String(tok).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
      /** 卡名含 token（部分比對、不分大小寫）的所有 cardId。 */
      function dpCardIdsForToken(tok, pairs) {
        const ids = [];
        for (const p of pairs) if (p.n.includes(tok)) ids.push(p.id);
        return ids;
      }
      /**
       * 單一 token 的 $or 條件（純函式，守衛直接抽出來跑行為）。
       * ⚠ $regex 一律用**字串形式**：RegExp 物件經 JSON.stringify 會變 {}，
       *   拿去組快取鍵時不同搜尋會撞成同一份快取。
       */
      function dpTokenOr(tok, cardIds, commentPostIds) {
        const re = { $regex: dpSearchEscape(tok), $options: 'i' };
        return {
          $or: [
            { deckName: re },
            { authorName: re },
            { notes: re },
            { archetype: re },
            { 'entries.cardId': { $in: cardIds || [] } },
            { _id: { $in: commentPostIds || [] } },
          ],
        };
      }

      // ════════ 公開讀 ════════
      const _dpListCache = new Map();   // key -> { at, payload }
      app.locals = app.locals || {};
      app.locals._deckPostReplayInvalidate = () => _dpListCache.clear();
      app.get('/api/deck-posts', async (req, res) => {
        try {
          // ⚠ 正式站走 Cloudflare tunnel，公開 GET 曾被快取住（index.json 被快取 4 天）。
          res.set('Cache-Control', 'no-store');
          // ⭐v6.185 新增 comments =「最新留言」：lastCommentAt 由新增/刪除留言時維護的
          //   非正規化欄位（**絕不 N+1 去查 deckPostComments**，那是 v6.119 的讀放大教訓）。
          //   ⚠ 沒有任何留言的投稿 lastCommentAt = 0 ⇒ 一律排在所有「有留言」的投稿之後，
          //     彼此再依 createdAt 由新到舊 ⇒ 名次完全確定，不會每次重整就亂跳。
          const sort = ({
            new: { createdAt: -1 },
            likes: { likeCount: -1, createdAt: -1 },
            downloads: { downloadCount: -1, createdAt: -1 },
            comments: { lastCommentAt: -1, createdAt: -1 },
            replays: { replayCount: -1, createdAt: -1, _id: 1 },
          })[String((req.query && req.query.sort) || 'new')] || { createdAt: -1 };
          const replayStats = typeof (app.locals || {})._deckPostReplayStats === 'function';
          const page = Math.max(1, Math.min(200, parseInt((req.query && req.query.page) || '1', 10) || 1));
          const pageSize = Math.max(1, Math.min(50, parseInt((req.query && req.query.pageSize) || '20', 10) || 20));
          const q = { status: 'published' };
          const arche = String((req.query && req.query.archetype) || '').slice(0, 60);
          if (arche) q.archetype = arche;
          if (String((req.query && req.query.tournamentOnly) || '') === '1') q.tournament = { $ne: null };
          // v6.218 關鍵字搜尋：q 缺席時 qTokens=[] ⇒ 整段搜尋邏輯不執行，查詢物件與舊版完全相同。
          const qTokens = dpSearchTokens((req.query && req.query.q) || '');
          if (qTokens.length && !dpRate('s:' + dpIp(req), 60000, 60)) return res.status(429).json({ error: '搜尋太頻繁，請稍候再試' });
          // ⚠ 快取鍵不可放 q 物件本身：$and 裡若混進 RegExp，JSON.stringify 會把它變 {}，
          //   不同搜尋就撞成同一份快取。改放 token 原文（$regex 也一律用字串形式，雙保險）。
          const ck = JSON.stringify([sort, page, pageSize, arche, q.tournament ? 1 : 0, qTokens]);
          const hit = _dpListCache.get(ck);
          if (hit && Date.now() - hit.at < DP_LIST_TTL) return res.json(hit.payload);
          if (qTokens.length) {
            // 留言命中：先查留言表拿 postId 集合，再併進主查詢 —— 一次 distinct，
            //   不是每篇一查的 N+1（v6.119 讀放大教訓）。deckPostComments 目前只有幾十則、
            //   沒有 text 索引 ⇒ 這是小集合掃描；搜尋是玩家主動觸發＋60/min 限流＋30 秒
            //   列表快取，付得起。若量級成長到數萬再考慮 searchBlob／索引，現在做是過度工程。
            const pairs = dpCardNamePairs();
            q.$and = await Promise.all(qTokens.map(async (tok) => {
              let cIds = [];
              try {
                cIds = await DPCOMM.distinct('postId', { status: { $ne: 'deleted' }, text: { $regex: dpSearchEscape(tok), $options: 'i' } });
              } catch (_se) { /* 留言查詢失敗只是「留言命中」這一路少了，其餘 OR 分支照常 */ }
              return dpTokenOr(tok, dpCardIdsForToken(tok, pairs), cIds);
            }));
          }
          // ⚠ 列表**不回 entries**：每筆 60 張 × 每頁 20 筆是純浪費（v6.119 的讀放大教訓）。
          const [docs, total] = replayStats
            ? await app.locals._deckPostReplayStats({ query: q, sort, page, pageSize })
            : await Promise.all([
            DPOSTS.find(q, { projection: { entries: 0, uid: 0, email: 0, entriesHash: 0 } }).sort(sort).skip((page - 1) * pageSize).limit(pageSize).toArray(),
            DPOSTS.countDocuments(q),
          ]);
          // ⚠ q 欄位是**哨兵**：舊伺服器的回應沒有它，前端據此分辨「伺服器還不支援搜尋」。
          const payload = { posts: docs.map((d) => dpPublic(d)), total, page, pageSize, q: qTokens.join(' '), ...(replayStats ? { replayStats: 1 } : {}) };
          _dpListCache.set(ck, { at: Date.now(), payload });
          if (_dpListCache.size > 200) _dpListCache.clear();
          res.json(payload);
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      app.get('/api/deck-posts/:id', async (req, res) => {
        try {
          res.set('Cache-Control', 'no-store');
          if (!dpRate('d:' + dpIp(req), 60000, 60)) return res.status(429).json({ error: '請求過於頻繁' });
          const doc = await DPOSTS.findOne({ _id: String(req.params.id), status: 'published' });
          if (!doc) return res.status(404).json({ error: '找不到這篇投稿' });
          const id = await dpIdentitySoft(req);
          const extra = { entries: (doc.entries || []).map((e) => ({ cardId: e.cardId, count: e.count })) };
          if (id) {
            const [lk, dn] = await Promise.all([
              DPLIKES.findOne({ _id: doc._id + '__' + id.uid }, { projection: { _id: 1 } }),
              DPDOWNS.findOne({ _id: doc._id + '__' + id.uid }, { projection: { _id: 1 } }),
            ]);
            extra.likedByMe = !!lk; extra.downloadedByMe = !!dn; extra.mine = (doc.uid === id.uid);
          }
          res.json({ post: dpPublic(doc, extra) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ════════ 投稿（一般）════════
      async function dpInsert(id, { deckName, entries, notes, tournament, authorName }) {
        const norm = dpNormalizeEntries(entries);
        if (!norm) return { error: '牌組資料格式不正確', code: 400 };
        // ⚠ 賽事名次投稿的牌組來自**伺服器歸檔**，不是 client 送的。而報名端點當初只驗
        //   「60 張」（沒跑 validateDeck），所以歸檔那副在今天的標準下可能已經不合法
        //   （卡片輪替、或報名時就沒驗）。若在這裡擋下來，玩家會拿著真名次卻永遠投不出去，
        //   而設計上又規定必須用那副 —— 等於把合法使用者關在門外。
        //   ⇒ 賽事路徑只做結構檢查，合法性不擋（Fable 5 review 指出，我查證報名端點
        //     3568／3596 行確實只有 deckCount !== 60）。
        const bad = tournament ? null : dpValidateDeck(norm, deckName);
        if (bad) return { error: bad, code: 400 };
        const hash = dpHash(norm);
        // ⚠ 去重要帶 eventId 維度：同一副 60 張連兩場拿名次是常態，兩篇投稿的內容一樣但
        //   代表不同賽事。只比 hash 會讓第二場永遠 409，而 eligibility 又顯示「可投稿」。
        const dupQ = { uid: id.uid, entriesHash: hash, status: { $ne: 'deleted' } };
        dupQ['tournament.eventId'] = tournament ? tournament.eventId : null;
        const dup = await DPOSTS.findOne(dupQ, { projection: { _id: 1 } });
        if (dup) return { error: '你已經投稿過同樣內容的牌組了', code: 409 };
        const now = Date.now();
        const [dayCount, aliveCount] = await Promise.all([
          DPOSTS.countDocuments({ uid: id.uid, createdAt: { $gt: now - 86400000 } }),
          DPOSTS.countDocuments({ uid: id.uid, status: { $ne: 'deleted' } }),
        ]);
        if (dayCount >= DP_PER_DAY) return { error: '今天的投稿次數已達上限（每日 ' + DP_PER_DAY + ' 篇）', code: 429 };
        if (aliveCount >= DP_ALIVE_CAP) return { error: '你的投稿數已達上限（' + DP_ALIVE_CAP + ' 篇），請先刪除舊的', code: 429 };
        const doc = {
          _id: 'dp_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10),
          status: 'published',
          uid: id.uid,
          email: id.email || null,
          // ⚠ 賽事投稿要用「**報名這場賽事時填的暱稱**」（歸檔的 players[].name），
          //   不是帳號當下的顯示名 —— 玩家改過帳號暱稱時，公布欄上的名字才會跟賽程表對得起來。
          //   一般投稿由呼叫端帶「最近一次報名的暱稱」；都沒有才退回 id.name
          //   （⚠ 那可能是 email 前綴，是最後手段而不是預設值）。
          authorName: String(authorName || id.name || '玩家').slice(0, 24),
          deckName: String(deckName || '牌組').slice(0, DP_MAX_NAME),
          notes: String(notes || '').slice(0, DP_MAX_NOTES),
          entries: norm,
          entriesHash: hash,
          archetype: await dpClassify(norm),
          cardTotal: norm.reduce((n, e) => n + e.count, 0),
          tournament: tournament || null,
          // 記錄這篇進來時完整驗證有沒有開（舊 bundle 期間為 false）→ 事後可回溯補驗／清理
          validated: typeof TENG.validateDeck === 'function',
          likeCount: 0,
          downloadCount: 0,
          commentCount: 0,
          // ⭐v6.185 **一定要寫 0 而不是留空**：mongo 的 descending 排序把「欄位缺席」
          //   當成 null 排在 0 之後 ⇒ 新舊投稿會分裂成兩群，無留言者的相對名次就不穩定。
          lastCommentAt: 0,
          createdAt: now,
          updatedAt: now,
        };
        await DPOSTS.insertOne(doc);
        _dpListCache.clear();
        return { doc };
      }

      app.post('/api/deck-posts', async (req, res) => {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('p:' + id.uid, DP_POST_COOLDOWN, 1)) return res.status(429).json({ error: '投稿太頻繁，請稍候再試' });
          const b = req.body || {};
          if (JSON.stringify(b).length > 32768) return res.status(413).json({ error: '資料過大' });
          // v6.144：一般投稿的顯示名預設用「最近一次報名的暱稱」。
          //   ⚠ 不能直接用 id.name —— token 沒 displayName 時它是 email 前綴（玩家回報的就是這個）。
          const _defaultNick = await getLastRegisteredNick(id.uid);
          const r = await dpInsert(id, {
            deckName: b.deckName, entries: b.entries, notes: b.notes, tournament: null,
            authorName: _defaultNick || undefined,
          });
          if (r.error) {
            // 400 = 內容不合格（牌組不合法／格式錯）⇒ 不該扣冷卻，否則玩家換一副就撞 429。
            // 409/429 是「你已經投過了／太頻繁」⇒ 照扣。
            if (r.code === 400) dpRateRefund('p:' + id.uid);
            return res.status(r.code).json({ error: r.error });
          }
          res.json({ ok: true, id: r.doc._id });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ── 刪除：本人軟刪（明細表保留，計數可對帳）──
      app.delete('/api/deck-posts/:id', async (req, res) => {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('x:' + id.uid, 60000, 10)) return res.status(429).json({ error: '操作過於頻繁' });
          const r = await DPOSTS.updateOne({ _id: String(req.params.id), uid: id.uid, status: { $ne: 'deleted' } }, { $set: { status: 'deleted', updatedAt: Date.now() } });
          if (!r.matchedCount) return res.status(404).json({ error: '找不到你的這篇投稿' });
          _dpListCache.clear();
          res.json({ ok: true });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ════════ 按讚／收藏計數 ════════
      //   ⚠ 唯一鍵 postId__uid：insert 撞 DuplicateKey 就代表按過了。
      //     每帳號每篇恆為 0 或 1，client 重放幾次都一樣 —— 這是不靠 client 誠實的關鍵。
      async function dpToggle(coll, field, postId, uid, on) {
        const key = postId + '__' + uid;
        if (on) {
          try { await coll.insertOne({ _id: key, postId, uid, at: Date.now() }); }
          catch (e) { if (e && e.code === 11000) return false; throw e; }
          await DPOSTS.updateOne({ _id: postId }, { $inc: { [field]: 1 } });
          return true;
        }
        const r = await coll.deleteOne({ _id: key });
        if (!r.deletedCount) return false;
        await DPOSTS.updateOne({ _id: postId }, { $inc: { [field]: -1 } });
        return true;
      }

      async function dpLikeHandler(req, res, on) {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('l:' + id.uid, 60000, 30)) return res.status(429).json({ error: '操作過於頻繁' });
          const postId = String(req.params.id);
          const doc = await DPOSTS.findOne({ _id: postId, status: 'published' }, { projection: { _id: 1 } });
          if (!doc) return res.status(404).json({ error: '找不到這篇投稿' });
          const changed = await dpToggle(DPLIKES, 'likeCount', postId, id.uid, on);
          if (changed) _dpListCache.clear();
          const cur = await DPOSTS.findOne({ _id: postId }, { projection: { likeCount: 1 } });
          res.json({ ok: true, changed, likeCount: (cur && cur.likeCount) || 0, likedByMe: on });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }
      app.post('/api/deck-posts/:id/like', (req, res) => dpLikeHandler(req, res, true));
      app.delete('/api/deck-posts/:id/like', (req, res) => dpLikeHandler(req, res, false));

      // 下載計數：語意是「多少個**不同帳號**拿過」，不是「按了幾次」。
      //   未登入者照樣可以匯入，只是不計數（回 204）。
      app.post('/api/deck-posts/:id/download', async (req, res) => {
        try {
          const id = await dpIdentitySoft(req);
          if (!id) return res.status(204).end();
          if (!dpRate('n:' + id.uid, 60000, 30)) return res.status(204).end();
          const postId = String(req.params.id);
          const doc = await DPOSTS.findOne({ _id: postId, status: 'published' }, { projection: { _id: 1 } });
          if (!doc) return res.status(404).json({ error: '找不到這篇投稿' });
          const changed = await dpToggle(DPDOWNS, 'downloadCount', postId, id.uid, true);
          if (changed) _dpListCache.clear();
          const cur = await DPOSTS.findOne({ _id: postId }, { projection: { downloadCount: 1 } });
          res.json({ ok: true, changed, downloadCount: (cur && cur.downloadCount) || 0 });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ── 編輯投稿的顯示名稱與說明 ─────────────────────────────────────
      //   Wilson 指定：投稿後仍可隨時改「顯示的玩家名稱」與「說明內容」。
      //   ⚠ **`entries` 與 `deckName` 永遠不可改**：換皮繼承讚的風險在**牌組內容**
      //     —— 拿一篇高讚投稿把 60 張換掉，讚數就白白繼承了。這是當初把投稿設計成
      //     immutable 的唯一理由。顯示名稱與說明文字不影響「這是哪一副牌」，可以開放；
      //     內容不當則有 admin 下架機制（先發後審）兜底。
      //   ⚠ 路徑維持 /:id/rename（兩段，不會被 `/:id` 單段 pattern 吃掉）。雖然現在管兩個
      //     欄位、名字略窄，但路徑是已上線的 API，改名的破壞性大於命名精確性。
      app.post('/api/deck-posts/:id/rename', async (req, res) => {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('r:' + id.uid, 60000, 10)) return res.status(429).json({ error: '操作過於頻繁' });
          const b = req.body || {};
          const $set = { updatedAt: Date.now() };
          // 兩個欄位都是「有送才改」：只想改說明的人不必連名字一起送。
          if (b.authorName !== undefined) {
            const nm = String(b.authorName || '').trim().slice(0, 24);
            if (!nm) return res.status(400).json({ error: '名稱不能空白' });
            $set.authorName = nm;
          }
          if (b.notes !== undefined) $set.notes = String(b.notes || '').slice(0, DP_MAX_NOTES);
          if ($set.authorName === undefined && $set.notes === undefined) {
            return res.status(400).json({ error: '沒有要修改的內容' });
          }
          const r = await DPOSTS.updateOne(
            { _id: String(req.params.id), uid: id.uid, status: { $ne: 'deleted' } },
            { $set },
          );
          if (!r.matchedCount) return res.status(404).json({ error: '找不到你的這篇投稿' });
          _dpListCache.clear();
          res.json({ ok: true, authorName: $set.authorName, notes: $set.notes });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ════════ 留言板（v6.182）════════
      //
      // ⚠⚠⚠ 路徑用**獨立前綴** `/api/deck-posts-comments`，絕不寫成 `/api/deck-posts/comments`。
      //   Express 依註冊順序比對，上面的 `/api/deck-posts/:id` 是**單段** pattern，會把任何
      //   同段數的 `/api/deck-posts/具名字串` 整個吃掉，而且回的是 404「找不到這篇投稿」
      //   —— v6.138 的 tournament-eligibility 就是這樣 100% 打不到的。這裡沿用當時定下的
      //   解法（`/api/deck-posts-mine`、`/api/deck-posts-tournament/*` 同一套）：換前綴，
      //   讓遮蔽在**結構上不可能發生**，而不是靠「記得註冊順序」。
      //   守衛 scripts/test-v6182-deck-post-comments.mjs 會把全檔的註冊路徑照順序抓出來，
      //   用行為端的 router 模擬真的跑一次比對（不是驗字串），而且模擬器本身先用一組
      //   「已知會被遮蔽」的合成路由表自我驗證過。

      /**
       * 留言內容正規化（**純函式**，守衛直接跑真值）。回 `{ text }` 或 `{ error }`。
       * ⚠ 先把 \r\n 收斂成 \n 再 trim —— 否則「只按了幾個換行」會被當成有內容送出去。
       */
      function dpCommentNormalize(raw) {
        const t = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').trim();
        if (!t) return { error: '留言不能空白' };
        if (t.length > DP_CMT_MAX) return { error: '留言最多 ' + DP_CMT_MAX + ' 字（目前 ' + t.length + ' 字）' };
        return { text: t };
      }

      /**
       * 公開序列化：與 dpPublic 同一個原則 —— **uid / email 絕不出現在任何公開回應**。
       * `mine` 由伺服器比對後只回布林值，前端拿不到別人的 uid。
       */
      function dpCommentPublic(doc, viewerUid) {
        return {
          id: doc._id,
          postId: doc.postId,
          authorName: doc.authorName || '玩家',
          text: doc.text || '',
          createdAt: doc.createdAt || 0,
          admin: !!doc.admin,
          mine: !!(viewerUid && doc.uid === viewerUid),
        };
      }

      /** 列出某一篇投稿的留言。公開讀（未登入也看得到），只是拿不到 mine/isAdmin。 */
      async function dpCommentList(req, res) {
        try {
          res.set('Cache-Control', 'no-store');
          const postId = String((req.query && req.query.postId) || '');
          if (!postId) return res.status(400).json({ error: '缺少 postId' });
          if (!dpRate('cl:' + dpIp(req), 60000, 120)) return res.status(429).json({ error: '請求過於頻繁' });
          // 只有 published 的投稿才看得到留言：被站長下架或作者刪掉的投稿，留言也要跟著消失。
          const post = await DPOSTS.findOne({ _id: postId, status: 'published' }, { projection: { _id: 1, commentCount: 1 } });
          if (!post) return res.status(404).json({ error: '找不到這篇投稿' });
          const before = Number((req.query && req.query.before) || 0) || 0;
          const limit = Math.max(1, Math.min(100, parseInt((req.query && req.query.limit) || String(DP_CMT_PAGE), 10) || DP_CMT_PAGE));
          const q = { postId, status: { $ne: 'deleted' } };
          if (before > 0) q.createdAt = { $lt: before };
          // 降序撈最新一頁再反轉成升序顯示（比照大廳聊天 /api/tournament/chat 的既有作法：
          //   初次載入要看到**最新**的留言，不是最舊的）。
          const docs = (await DPCOMM.find(q, { projection: { email: 0 } }).sort({ createdAt: -1 }).limit(limit).toArray()).reverse();
          const hasMore = docs.length
            ? (await DPCOMM.countDocuments({ postId, status: { $ne: 'deleted' }, createdAt: { $lt: docs[0].createdAt } })) > 0
            : false;
          const viewer = await dpIdentitySoft(req);
          res.json({
            comments: docs.map((d) => dpCommentPublic(d, viewer && viewer.uid)),
            hasMore,
            total: Math.max(0, post.commentCount || 0),
            // 站長要能刪掉任何一則留言（先發後審的公開版面必須有管理手段）。
            //   ⚠ 這只是**畫不畫按鈕**的提示；真正的授權在 dpCommentDelete 裡，不靠 client。
            isAdmin: !!(viewer && isTournAdmin(viewer)),
          });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }

      /**
       * 新增留言。**只有登入（且 verified）的玩家可以留言**。
       *
       * ⚠ 三段的順序是刻意的（v6.140 的教訓：限流在驗證之前就被消耗，玩家把內容改好之後
       *   立刻撞 429，看起來像系統在刁難他）：
       *     ① 身分 → ② **純同步、不碰 DB 的內容驗證** → ③ 通過了才消耗限流額度。
       *   ⚠ **但 404 不退額度**。第一版寫成「404 也 dpRateRefund」，被 Fable 5 review 指出
       *     那讓淨消耗變成 0 —— 一個登入帳號拿不存在的 postId 跑迴圈，每發都吃一次
       *     verifyIdToken ＋ 一次 findOne，限流卻永遠不會觸發。v6.140 要救的是
       *     「內容不合格 → 改好再送」那種情境（400），而 400 在 ② 就擋掉、本來就沒消耗；
       *     404 不是那種情境（投稿真的不存在／已下架），吃掉 1/10 格完全可以接受。
       */
      async function dpCommentCreate(req, res) {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          const b = req.body || {};
          if (JSON.stringify(b).length > 8192) return res.status(413).json({ error: '資料過大' });
          const postId = String(b.postId || '');
          if (!postId) return res.status(400).json({ error: '缺少 postId' });
          const norm = dpCommentNormalize(b.text);
          if (norm.error) return res.status(400).json({ error: norm.error });
          if (!dpRate('c:' + id.uid, 60000, DP_CMT_PER_MIN)) return res.status(429).json({ error: '留言太頻繁，請稍候再試' });
          const post = await DPOSTS.findOne({ _id: postId, status: 'published' }, { projection: { _id: 1 } });
          if (!post) return res.status(404).json({ error: '找不到這篇投稿' });
          const isAdm = isTournAdmin(id);
          // 顯示名沿用 v6.144 定下的規則：最近一次報名賽事時填的暱稱 > 帳號暱稱。
          //   ⚠ 不能直接用 id.name —— token 沒 displayName 時它是 email 前綴。
          const nick = isAdm ? null : await getLastRegisteredNick(id.uid);
          // ⚠ authorName 來自玩家自己填的報名暱稱 ⇒ 有人可以取名叫「系統管理員」，
          //   留言就會頂著跟站長一模一樣的名字出現（只差一個紅色樣式，玩家分不出來）。
          //   （Fable 5 review 指出；大廳聊天 v0.31 有同一個缺口，那邊另案處理。）
          let nm = String(nick || id.name || '玩家').slice(0, 24);
          if (!isAdm && nm.replace(/[\s\u3000]/g, '') === DP_CMT_RESERVED_NAME) nm = '玩家';
          const now = Date.now();
          const doc = {
            _id: 'dc_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10),
            postId,
            uid: id.uid,
            email: id.email || null,
            authorName: isAdm ? DP_CMT_RESERVED_NAME : nm,
            admin: isAdm || false,
            text: norm.text,
            status: 'published',
            createdAt: now,
          };
          await DPCOMM.insertOne(doc);
          // ⚠ 計數只在**真的寫進去之後**才 +1，而且與 dpCommentDelete 的 -1 嚴格配對
          //   （只有 published → deleted 這個轉換才減）⇒ 連點刪除不會把它扣成負的。
          //   權威永遠是 deckPostComments；/api/admin/deck-posts/recount 用明細重算修正漂移。
          // ⚠⚠ 這一段**必須自己吞掉錯誤**。留言已經寫進去了，這裡再 throw 會讓外層回 500，
          //   玩家看到「失敗」就再送一次 ⇒ 同一則留言變兩則。計數只是快照，壞了 recount 修得回來；
          //   「已經成功卻回報失敗」修不回來（Fable 5 review 指出）。
          //   ⭐v6.185 lastCommentAt 用 **$max** 不是 $set —— 兩則留言幾乎同時寫入時
          //     $set 會讓「後寫入但時間較早」那一發把較新的值蓋回去（時間戳倒退）；
          //     $max 天生單調，永遠只會前進。
          try {
            await DPOSTS.updateOne({ _id: postId }, { $inc: { commentCount: 1 }, $max: { lastCommentAt: now } });
            _dpListCache.clear();         // 列表上要顯示留言數 ⇒ 30 秒快取要作廢
          } catch (_ce) { console.warn('[deck-posts] commentCount +1 failed（recount 可修）:', _ce && _ce.message); }
          res.json({ ok: true, comment: dpCommentPublic(doc, id.uid) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }

      /**
       * 刪除留言：**作者本人或 admin**。軟刪（明細保留，計數可對帳）。
       *
       * ⚠ **必須冪等**。v6.140 踩過「刪除連點 → 第二發找不到目標就噴 404」——
       *   玩家看到的是「明明刪掉了卻報錯」。這裡「找不到」與「已經是 deleted」一律回 200
       *   `changed:false`，只有真正發生轉換時才 `changed:true` 並把 commentCount -1。
       * ⚠ 限流：**no-op 也照算**。退額度會讓「拿假 cid 跑迴圈」的淨消耗變成 0
       *   （Fable 5 review 指出）；連點兩下吃兩格、上限 30/分鐘，實務上綽綽有餘。
       */
      async function dpCommentDelete(req, res) {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('cx:' + id.uid, 60000, 30)) return res.status(429).json({ error: '操作過於頻繁' });
          const cid = String((req.params && req.params.cid) || '');
          const c = await DPCOMM.findOne({ _id: cid });
          if (!c) return res.json({ ok: true, changed: false });
          const isAdm = isTournAdmin(id);
          if (c.uid !== id.uid && !isAdm) return res.status(403).json({ error: '只能刪除自己的留言' });
          const r = await DPCOMM.updateOne(
            { _id: cid, status: { $ne: 'deleted' } },
            { $set: { status: 'deleted', deletedAt: Date.now(), deletedBy: (c.uid === id.uid ? 'author' : 'admin') } },
          );
          const changed = !!(r && r.matchedCount);
          if (changed) {
            // 同 dpCommentCreate：計數失敗不可以害得「已經刪掉」被回報成失敗。
            // ⭐⭐v6.185 lastCommentAt 的漂移只可能發生在「刪掉的剛好是最後一則」——
            //   $max 沒有反向操作，只能重算。這裡**用明細重算**：對單一 postId 取還活著的
            //   最新一則（已有索引 {postId,status,createdAt}，是一次 limit(1) 的點查詢，
            //   不是列表頁的 N+1 —— 刪除是低頻的單筆操作，這一次查詢完全付得起）。
            //   全都刪光就寫回 0（不是 unset —— 見上面「欄位缺席會排到 0 之後」的理由）。
            try {
              const _newest = await DPCOMM.find({ postId: c.postId, status: { $ne: 'deleted' } })
                .sort({ createdAt: -1 }).limit(1).toArray();
              const _lca = (_newest && _newest[0] && _newest[0].createdAt) || 0;
              await DPOSTS.updateOne({ _id: c.postId }, { $inc: { commentCount: -1 }, $set: { lastCommentAt: _lca } });
              _dpListCache.clear();
            } catch (_ce) { console.warn('[deck-posts] commentCount -1 failed（recount 可修）:', _ce && _ce.message); }
          }
          res.json({ ok: true, changed, postId: c.postId });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }

      app.get('/api/deck-posts-comments', dpCommentList);
      app.post('/api/deck-posts-comments', dpCommentCreate);
      app.delete('/api/deck-posts-comments/:cid', dpCommentDelete);

      // ════════ 賽事名次投稿 ════════
      //   client 只送 eventId。名次與牌組**全部由伺服器從歸檔推導**，
      //   沒有任何一條路徑可以讓玩家自報名次或換掉牌組。
      async function dpEligibility(uid) {
        const out = [];
        const since = Date.now() - DP_TOURN_WINDOW_MS;
        const detectCut = (app.locals || {})._detectCutPlacements;   // ⚠ 執行時取，不在註冊時解構
        const archives = await TARCHIVE.find(
          { finishedAt: { $gt: since }, communityEvent: { $ne: true }, 'players.uid': uid },
          { projection: { 'players.uid': 1, matches: 1, championUid: 1, eventName: 1, eventId: 1, finishedAt: 1, communityEvent: 1 } },
        ).sort({ finishedAt: -1 }).limit(20).toArray();
        for (const a of archives) {
          const label = dpPlacementOf(a, uid, detectCut);
          if (!label) continue;
          out.push({ eventId: a.eventId || String(a._id || '').replace(/^arch_/, ''), eventName: a.eventName || '賽事', finishedAt: a.finishedAt || 0, placementLabel: label });
        }
        return out;
      }

      // 名次判定（純函式，守衛可直接驗）。回 null＝此人沒有可投稿的名次。
      //   ⚠ placementsOk=false（賽程結構推不出名次，例如最後一輪不只一場）時 **fail-closed**：
      //     只放行冠軍 —— championUid 是歸檔的明確欄位，不靠推導。
      function dpPlacementOf(archive, uid, detectCut) {
        if (!archive || !uid) return null;
        if (archive.communityEvent === true) return null;                 // ④ 只開網站賽
        if (archive.championUid && archive.championUid === uid) return DP_PLACEMENT.CHAMPION;
        if (typeof detectCut !== 'function') return null;
        let cut = null;
        try { cut = detectCut(archive.matches || []); } catch (_e) { return null; }
        if (!cut || !cut.finals || !cut.top4) return null;
        // ⚠ _detectCutPlacements 是為**單敗淘汰**設計的保守推導。瑞士制邊角
        //   （cut 覆寫成 top2、小人數瑞士）會讓「最後一輪瑞士」被當成四強輪，
        //   把整輪的人（含輪空者，playersIn 會把 bye 的 p1 也算進去）標成「四強」。
        //   統計頁算錯還能人工看出來，這裡是**自動鑄造公開頭銜**，標準不同 ⇒ 要求結構
        //   恰好是標準四強：決賽 2 人、四強 4 人。任何一邊對不上就 fail-closed 回冠軍那條路。
        //   （Fable 5 review 指出，我查證歸檔確實有存 format 且瑞士制邊角成立。）
        if (cut.finals.size !== 2 || cut.top4.size !== 4) return null;
        if (cut.finals.has(uid)) return DP_PLACEMENT.FINALS;              // 打進決賽但不是冠軍 ⇒ 亞軍
        if (cut.top4.has(uid)) return DP_PLACEMENT.TOP4;                  // ① 3、4 名分不出 ⇒ 一律「四強」
        return null;
      }

      // ⚠⚠⚠ 路徑用獨立前綴 /api/deck-posts-tournament/*，**不是** /api/deck-posts/xxx。
      //   Express 依註冊順序比對，`/api/deck-posts/:id` 是單段 pattern，會把任何
      //   `/api/deck-posts/具名子路徑` 整個吃掉 —— 第一版寫成 /api/deck-posts/tournament-eligibility
      //   時它 100% 打不到，而且回的是 404「找不到這篇投稿」，連錯誤 log 都不會有
      //   （Fable 5 code review 抓到）。改前綴比「小心註冊順序」可靠：日後再加
      //   「我的投稿」之類的具名 GET 也不會重蹈覆轍。
      // 「我的投稿」：含被 admin 下架（hidden）與自己刪掉（deleted）的，讓玩家知道發生什麼事。
      //   ⚠ 路徑同樣用 /api/deck-posts-mine 這種獨立前綴，**不能**寫成 /api/deck-posts/mine
      //     —— 那會被上面的 `/:id` 單段 pattern 整個吃掉（v6.138 踩過一次）。
      app.get('/api/deck-posts-mine', async (req, res) => {
        try {
          res.set('Cache-Control', 'no-store');
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('m:' + id.uid, 60000, 30)) return res.status(429).json({ error: '請求過於頻繁' });
          const docs = await DPOSTS.find({ uid: id.uid }, { projection: { entries: 0, email: 0, entriesHash: 0 } })
            .sort({ createdAt: -1 }).limit(100).toArray();
          // status 是自己的資料，回給本人沒有洩漏問題（dpPublic 白名單不含它，這裡顯式補上）
          res.json({ posts: docs.map((d) => dpPublic(d, { status: d.status })) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      app.get('/api/deck-posts-tournament/eligibility', async (req, res) => {
        try {
          res.set('Cache-Control', 'no-store');
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('e:' + id.uid, 60000, 20)) return res.status(429).json({ error: '請求過於頻繁' });
          const list = await dpEligibility(id.uid);
          const posted = list.length
            ? await DPOSTS.find({ uid: id.uid, status: { $ne: 'deleted' }, 'tournament.eventId': { $in: list.map((x) => x.eventId) } }, { projection: { 'tournament.eventId': 1 } }).toArray()
            : [];
          const done = new Set(posted.map((p) => p.tournament && p.tournament.eventId));
          res.json({ events: list.map((x) => ({ ...x, alreadyPosted: done.has(x.eventId) })) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      app.post('/api/deck-posts-tournament/submit', async (req, res) => {
        try {
          const id = await dpIdentity(req);
          if (id.error) return res.status(id.code).json({ error: id.error });
          if (!dpRate('t:' + id.uid, 60000, 1)) return res.status(429).json({ error: '操作太頻繁，請稍候再試' });
          const eventId = String((req.body && req.body.eventId) || '');
          if (!eventId) return res.status(400).json({ error: '缺少 eventId' });
          const a = await TARCHIVE.findOne({ _id: 'arch_' + eventId });
          if (!a) return res.status(404).json({ error: '找不到這場賽事的歸檔' });
          if (a.communityEvent === true) return res.status(403).json({ error: '社群自辦賽暫不開放名次投稿，可改用一般投稿' });
          if (!a.finishedAt || Date.now() - a.finishedAt > DP_TOURN_WINDOW_MS) return res.status(403).json({ error: '這場賽事已超過投稿期限（賽後 30 天內）' });
          const label = dpPlacementOf(a, id.uid, (app.locals || {})._detectCutPlacements);
          if (!label) return res.status(403).json({ error: '這場賽事沒有查到你的四強以上名次' });
          const me = (a.players || []).find((p) => p && p.uid === id.uid);
          if (!me || !Array.isArray(me.deckEntries) || !me.deckEntries.length) return res.status(404).json({ error: '找不到你在這場賽事登記的牌組' });
          const dup = await DPOSTS.findOne({ uid: id.uid, 'tournament.eventId': eventId, status: { $ne: 'deleted' } }, { projection: { _id: 1 } });
          if (dup) return res.status(409).json({ error: '你已經投稿過這場賽事的牌組了' });
          // ② 牌組固定用歸檔那副，client 送什麼都不採用
          const r = await dpInsert(id, {
            deckName: me.deckName || '牌組',
            authorName: me.name,              // 報名這場賽事時填的暱稱
            entries: me.deckEntries,
            notes: String((req.body && req.body.notes) || '').slice(0, DP_MAX_NOTES),
            tournament: { eventId, eventName: a.eventName || '網站賽', finishedAt: a.finishedAt || 0, placementLabel: label },
          });
          if (r.error) return res.status(r.code).json({ error: r.error });
          res.json({ ok: true, id: r.doc._id, placementLabel: label });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // ════════ admin（③ 先發後審：下架／復原／計數對帳）════════
      app.get('/api/admin/deck-posts', async (req, res) => {
        try {
          const id = await tournIdentity(req);
          if (!isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
          const q = {};
          const st = String((req.query && req.query.status) || '');
          if (st) q.status = st;
          const docs = await DPOSTS.find(q, { projection: { entries: 0 } }).sort({ createdAt: -1 }).limit(300).toArray();
          res.json({ posts: docs.map((d) => ({ ...dpPublic(d), status: d.status, email: d.email || '', updatedAt: d.updatedAt || 0 })) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });
      async function dpAdminSetStatus(req, res, status) {
        try {
          const id = await tournIdentity(req);
          if (!isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
          const r = await DPOSTS.updateOne({ _id: String(req.params.id) }, { $set: { status, updatedAt: Date.now() } });
          if (!r.matchedCount) return res.status(404).json({ error: '找不到這篇投稿' });
          _dpListCache.clear();
          res.json({ ok: true });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }
      app.post('/api/admin/deck-posts/:id/hide', (req, res) => dpAdminSetStatus(req, res, 'hidden'));
      app.post('/api/admin/deck-posts/:id/restore', (req, res) => dpAdminSetStatus(req, res, 'published'));
      // v6.144 回填：把既有投稿裡「當初退成 email 前綴」的顯示名，換成該玩家最近一次報名的暱稱。
      //   ⚠ 判準必須精確：**只改 `authorName === email 的 @ 前面那段`** 的投稿。
      //     那正是 tournIdentity fallback 的產物；玩家自己改過的名字不會剛好等於它，
      //     所以這條件不會覆蓋任何人手動設定的名稱。查不到報名暱稱的一律略過（不亂編）。
      app.post('/api/admin/deck-posts/backfill-names', async (req, res) => {
        try {
          const id = await tournIdentity(req);
          if (!isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
          const dry = String((req.query && req.query.dry) || '') === '1';
          const docs = await DPOSTS.find({ status: { $ne: 'deleted' } },
            { projection: { _id: 1, uid: 1, email: 1, authorName: 1 } }).toArray();
          const changed = [];
          const skipped = { notEmailPrefix: 0, noNick: 0, sameName: 0 };
          for (const d of docs) {
            const prefix = d.email ? String(d.email).split('@')[0] : '';
            if (!prefix || d.authorName !== prefix) { skipped.notEmailPrefix++; continue; }
            const nick = await getLastRegisteredNick(d.uid);
            if (!nick) { skipped.noNick++; continue; }
            if (nick === d.authorName) { skipped.sameName++; continue; }
            changed.push({ id: d._id, from: d.authorName, to: nick });
            if (!dry) await DPOSTS.updateOne({ _id: d._id }, { $set: { authorName: String(nick).slice(0, 24), updatedAt: Date.now() } });
          }
          if (!dry && changed.length) _dpListCache.clear();
          res.json({ ok: true, dryRun: dry, scanned: docs.length, changed: changed.length, skipped, detail: changed.slice(0, 50) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // 計數對帳：likeCount/downloadCount/commentCount 都是非正規化快照，權威永遠是明細表。
      //   ⚠ 抽成具名函式是為了讓守衛能把它抽出來**真的跑一遍**（先人為製造漂移再驗它修好），
      //     而不是只斷言「檔案裡有出現 commentCount 這個字」。
      async function dpAdminRecount(req, res) {
        try {
          const id = await tournIdentity(req);
          if (!isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
          const [likes, downs, cmts] = await Promise.all([
            DPLIKES.aggregate([{ $group: { _id: '$postId', n: { $sum: 1 } } }]).toArray(),
            DPDOWNS.aggregate([{ $group: { _id: '$postId', n: { $sum: 1 } } }]).toArray(),
            // ⚠ 留言是**軟刪**，對帳一定要先濾掉 deleted，否則「重算」反而會把已刪的算回來。
            //   ⭐v6.185 同一趟順便算出每篇的最新留言時間（$max）⇒ lastCommentAt 也能對帳。
            DPCOMM.aggregate([{ $match: { status: { $ne: 'deleted' } } }, { $group: { _id: '$postId', n: { $sum: 1 }, last: { $max: '$createdAt' } } }]).toArray(),
          ]);
          const lm = new Map(likes.map((x) => [x._id, x.n]));
          const dm = new Map(downs.map((x) => [x._id, x.n]));
          const cm = new Map(cmts.map((x) => [x._id, x.n]));
          const km = new Map(cmts.map((x) => [x._id, x.last || 0]));
          const all = await DPOSTS.find({}, { projection: { _id: 1, likeCount: 1, downloadCount: 1, commentCount: 1, lastCommentAt: 1 } }).toArray();
          let fixed = 0;
          for (const p of all) {
            const l = lm.get(p._id) || 0, d = dm.get(p._id) || 0, c = cm.get(p._id) || 0, k = km.get(p._id) || 0;
            // ⭐v6.185 lastCommentAt 一併對帳。⚠ 比對用 `!==` 而不是「有值才修」——
            //   舊投稿的欄位是**缺席**（undefined），`(p.lastCommentAt || 0) !== 0` 為 false，
            //   若只在不等時才寫就永遠補不進去；所以缺席時額外強制回填一次。
            const needBackfill = typeof p.lastCommentAt !== 'number';
            if (needBackfill || (p.likeCount || 0) !== l || (p.downloadCount || 0) !== d
                || (p.commentCount || 0) !== c || (p.lastCommentAt || 0) !== k) {
              await DPOSTS.updateOne({ _id: p._id }, { $set: { likeCount: l, downloadCount: d, commentCount: c, lastCommentAt: k } });
              fixed++;
            }
          }
          _dpListCache.clear();
          res.json({ ok: true, checked: all.length, fixed });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      }
      app.post('/api/admin/deck-posts/recount', dpAdminRecount);

      // admin 留言巡檢：跨投稿看最近的留言（含已刪），站長要能一眼掃過公開版面上的內容。
      //   ⚠ 刪除不另開 admin 端點 —— 直接用 /api/deck-posts-comments/:cid，
      //     授權在 dpCommentDelete 內部（作者或 admin），兩條路徑不會漂移。
      app.get('/api/admin/deck-posts-comments', async (req, res) => {
        try {
          const id = await tournIdentity(req);
          if (!isTournAdmin(id)) return res.status(403).json({ error: '需要管理員權限' });
          const q = {};
          const pid = String((req.query && req.query.postId) || '');
          if (pid) q.postId = pid;
          const st = String((req.query && req.query.status) || '');
          if (st) q.status = st;
          const docs = await DPCOMM.find(q).sort({ createdAt: -1 }).limit(300).toArray();
          res.json({ comments: docs.map((d) => ({ ...dpCommentPublic(d, null), status: d.status || 'published', email: d.email || '' })) });
        } catch (e) { res.status(500).json({ error: e && e.message }); }
      });

      // 守衛與未來的管理端會用到；比照 _detectCutPlacements 的作法掛出去。
      app.locals._dpPlacementOf = dpPlacementOf;
      // ⚠ fail-open 必須出聲。v3.84「以為版權素材移掉了」、v6.130「以為 autoplay 有效」
      //   都是同一類靜默失效 —— 沒有訊號就沒有人會發現驗證其實沒開。
      if (typeof TENG.validateDeck !== 'function') {
        console.warn('[deck-posts] ⚠ 目前的 server-engine.cjs 沒有 validateDeck → 牌組完整驗證停用'
          + '（只驗 60 張與卡片存在）。請跑 update-tournament.bat 重建 bundle。');
      }
      console.log('[deck-posts] endpoints registered');
    } catch (_dpe) {
      console.warn('[deck-posts] init failed → 牌組公布欄停用（賽事與對戰不受影響）:', _dpe && _dpe.message);
    }

    // 把多筆 archives 聚合成 Map<email, stat>。
    function _aggregateArchives(archives) {
      const acc = new Map();
      const ensure = (email) => { if (!acc.has(email)) acc.set(email, { email, displayName: '', lastFinishedAt: -1, champOfficial: 0, champOfficialAt: -1, champCommunity: 0, champCommunityAt: -1, wins: 0, winsAt: -1, losses: 0, finals: 0, finalsAt: -1, top4: 0, top4At: -1, top8: 0, top8At: -1, communityEntered: 0, officialEntered: 0, eventsPlayed: 0, events: [] }); return acc.get(email); };
      const _mx = (a, b) => (a > b ? a : b);
      for (const a of archives) {
        const emailByUid = new Map();
        for (const p of (a.players || [])) if (p.email) emailByUid.set(p.uid, p.email);
        const fin = a.finishedAt || 0; const isComm = !!a.communityEvent;
        // ⭐v6.244：顯示用的「賽事日期」＝**開賽時間**（跨午夜的決賽不該把日期推到隔天）。
        //   ⚠ 下面那些 *At（winsAt / champOfficialAt / lastFinishedAt）刻意**維持 fin**：
        //     它們不是顯示欄位，是排行榜同分時的「誰比較近期」tie-break，改了會動到榜單順序。
        const evDate = a.startedAt || a.createdAt || fin;
        const cut = !isComm ? _detectCutPlacements(a.matches || []) : { finals: new Set(), top4: new Set(), top8: new Set() };
        const evW = new Map(), evL = new Map();
        for (const m of (a.matches || [])) {
          if (m.bye) continue;
          if (m.winnerUid && m.p1uid && m.p2uid) {
            const lUid = m.winnerUid === m.p1uid ? m.p2uid : m.p1uid;
            const we = emailByUid.get(m.winnerUid), le = emailByUid.get(lUid);
            if (we) { const sw = ensure(we); sw.wins++; sw.winsAt = _mx(sw.winsAt, fin); evW.set(we, (evW.get(we) || 0) + 1); }
            if (le) { ensure(le).losses++; evL.set(le, (evL.get(le) || 0) + 1); }
          } else if (m.status === 'done' && m.p1uid && m.p2uid && !m.winnerUid) {
            const a1 = emailByUid.get(m.p1uid), a2 = emailByUid.get(m.p2uid);
            if (a1) { ensure(a1).losses++; evL.set(a1, (evL.get(a1) || 0) + 1); }
            if (a2) { ensure(a2).losses++; evL.set(a2, (evL.get(a2) || 0) + 1); }
          }
        }
        const champEmail = a.championUid ? emailByUid.get(a.championUid) : null;
        for (const p of (a.players || [])) {
          if (!p.email) continue;
          const s = ensure(p.email);
          s.eventsPlayed++; if (isComm) s.communityEntered++; else s.officialEntered++;
          if (fin > s.lastFinishedAt) { s.lastFinishedAt = fin; s.displayName = p.name || s.displayName; }
          const isChamp = champEmail === p.email;
          if (isChamp) { if (isComm) { s.champCommunity++; s.champCommunityAt = _mx(s.champCommunityAt, fin); } else { s.champOfficial++; s.champOfficialAt = _mx(s.champOfficialAt, fin); } }
          if (!isComm) { if (cut.finals.has(p.uid)) { s.finals++; s.finalsAt = _mx(s.finalsAt, fin); } if (cut.top4.has(p.uid)) { s.top4++; s.top4At = _mx(s.top4At, fin); } if (cut.top8.has(p.uid)) { s.top8++; s.top8At = _mx(s.top8At, fin); } }
          let result = '';
          if (isChamp) result = '冠軍';
          else if (!isComm && cut.finals.has(p.uid)) result = '亞軍';
          else if (!isComm && cut.top4.has(p.uid)) result = '4強';
          else if (!isComm && cut.top8.has(p.uid)) result = '8強';
          s.events.push({ eventId: a.eventId || null, eventName: a.eventName || '錦標賽', date: evDate,   // ⭐v1.86 帶賽事代號：個人參賽紀錄可直接點開那場的賽程（/champion-bracket）
             format: a.format || 'single-elim', communityEvent: isComm, wins: evW.get(p.email) || 0, losses: evL.get(p.email) || 0, result });
        }
      }
      return acc;
    }

    // ── v0.66 公開：排行榜（各榜前 N；依 email 聚合、顯示最後暱稱、不回 email）──
    //   v0.68：加 60 秒記憶體快取——排行榜只在賽事結束才變,掃全 TARCHIVE 聚合較重,降低 Oracle 負載。
    //   ⭐v1.15（v6.199）：筆數改由 client 指定 ?limit=（1~_LB_MAX）。
    //     ⚠ **沒帶 limit 一律回 5** —— 線上仍有被 Service Worker 卡住舊 bundle 的 client,
    //       它們是伺服器回幾筆就畫幾筆,預設放大會讓那些人的版面無聲變長。向後相容優先。
    //     ⚠ 快取一律存「_LB_MAX 筆」那一份,回應時才切片 ⇒ 不管同時有幾種 limit,
    //       60 秒內都只掃一次 TARCHIVE（不會因為多一種筆數就多一次全表聚合）。
    const _LB_MAX = 20;
    const _LB_DEFAULT = 5;
    function _lbClampLimit(raw) {
      const n = Math.floor(Number(raw));
      if (!Number.isFinite(n) || n < 1) return _LB_DEFAULT;
      return n > _LB_MAX ? _LB_MAX : n;
    }
    //     ⚠ 回傳 limit 給 client:舊伺服器不認識 ?limit= 也不會回這個欄位 ⇒ 新前端據此判斷
    //       「這台伺服器支援不支援」,不支援就不畫那顆下拉(不留一顆按了沒反應的控制項)。
    function _lbSliceResult(full, limit) {
      if (!full) return full;
      const cut = (a) => (Array.isArray(a) ? a.slice(0, limit) : a);
      const ch = full.champions || {};
      // ⚠ 先 spread 再覆寫:將來端點多加一個榜卻忘了改這裡,那個榜會**原樣送出**(只是沒切片),
      //   而不是被白名單靜默丟掉 —— 「多送幾筆」看得見,「整個榜消失」看不見。
      return {
        ...full,
        champions: { ...ch, official: cut(ch.official), community: cut(ch.community) },
        wins: cut(full.wins), top8: cut(full.top8), finals: cut(full.finals),
        communityHost: cut(full.communityHost),
        limit,
      };
    }
    // >>> v6603-season-rank
    let seasonIndexes;
    async function ensureSeasonIndexes() {
      if (!seasonIndexes) seasonIndexes = Promise.all([
        TARCHIVE.createIndex({startedAt:1}), TARCHIVE.createIndex({createdAt:1}),
        TEVENTS.createIndex({createdByPlayer:1,createdAt:1})
      ]).catch(e => { seasonIndexes = null; throw e; });
      await seasonIndexes;
    }
    async function seasonArchivesFor(startAt,endAt) {
      const query = TENG.seasonArchiveQuery(startAt,endAt);
      const options = {projection:{'players.deckEntries':0}};
      if (startAt===0 || !query.$or) return TARCHIVE.find(query,options).toArray();
      const chunks = [];
      for (let i=0;i<query.$or.length;i++) {
        let cursor = TARCHIVE.find(query.$or[i],options);
        if (i<2) {
          const field=i===0?'startedAt':'createdAt';
          cursor=cursor.hint({[field]:1}).min({[field]:startAt}).max({[field]:endAt===null?8640000000000000:endAt});
        }
        chunks.push(await cursor.toArray());
      }
      return chunks.flat();
    }
    // <<< v6603-season-rank
    app.get('/api/tournament/leaderboard', async (req, res) => {
      try {
        const _limit = _lbClampLimit(req.query && req.query.limit);
        const state = await seasonService().load();
        const selectedSeason = req.query && req.query.seasonId;
        if (selectedSeason !== undefined && (typeof selectedSeason !== 'string' || !state.seasons.some(s => s.id === selectedSeason))) return res.status(400).json({error:'找不到賽季，請重新載入'});
        const window = TENG.seasonWindow(state, selectedSeason);
        const key = state.revision + ':' + window.season.id;
        const cached = seasonRankCache.get(key);
        if (cached && Date.now()-cached.at < 60000) return res.json(_lbSliceResult(cached.data,_limit));
        if (seasonRankFlight.has(key)) return res.json(_lbSliceResult(await seasonRankFlight.get(key),_limit));
        if (seasonRankFlight.size >= 8) throw new Error('排行榜更新中，請稍後重試');
        const epoch = seasonRankEpoch;
        const compute = async () => {
        await ensureSeasonIndexes();
        const archives = await seasonArchivesFor(window.season.startAt,window.endAt);
        const all = [..._aggregateArchives(archives).values()];
        const topN = (key, atKey) => all.filter((x) => x[key] > 0).sort((a, b) => (b[key] - a[key]) || ((b[atKey] || 0) - (a[atKey] || 0))).slice(0, _LB_MAX).map((x) => ({ displayName: x.displayName || '（未命名）', count: x[key] }));
        const commEvents = await TEVENTS.find(TENG.seasonHostQuery(window.season.startAt, window.endAt)).toArray();
        const hostMap = new Map();
        for (const ev of commEvents) { const e = ev.createdBy; if (!e) continue; if (!hostMap.has(e)) hostMap.set(e, { displayName: ev.proposerName || e, count: 0, last: -1 }); const h = hostMap.get(e); h.count++; if ((ev.createdAt || 0) > h.last) { h.last = ev.createdAt || 0; h.displayName = ev.proposerName || h.displayName; } }
        const communityHost = [...hostMap.values()].sort((a, b) => (b.count - a.count) || ((b.last || 0) - (a.last || 0))).slice(0, _LB_MAX).map((x) => ({ displayName: x.displayName, count: x.count }));
        const result = { seasonApi:1, season:window.season, seasons:state.seasons, seasonRevision:state.revision, champions: { official: topN('champOfficial', 'champOfficialAt'), community: topN('champCommunity', 'champCommunityAt') }, wins: topN('wins', 'winsAt'), top8: topN('top8', 'top8At'), finals: topN('finals', 'finalsAt'), communityHost };
        if (seasonRankCache.size >= 8) seasonRankCache.delete(seasonRankCache.keys().next().value);
        if (epoch === seasonRankEpoch) seasonRankCache.set(key, { at:Date.now(), data:result });
        return result;
        };
        const flight = compute(); seasonRankFlight.set(key,flight);
        try { res.json(_lbSliceResult(await flight, _limit)); }
        finally { if (seasonRankFlight.get(key)===flight) seasonRankFlight.delete(key); }
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ── v0.66 個人資料（需登入；只回本人 email 的聚合戰績）──
    app.get('/api/tournament/profile', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!id.email) return res.status(403).json({ error: '需要 email 帳號才能查看個人戰績' });
        const archives = await TARCHIVE.find({ 'players.email': id.email }, { projection: { 'players.deckEntries': 0 } }).toArray();
        const s = _aggregateArchives(archives).get(id.email);
        if (!s) return res.json({ email: id.email, displayName: id.name || String(id.email).split('@')[0], championsOfficial: 0, championsCommunity: 0, finals: 0, top4: 0, top8: 0, communityEntered: 0, totalWins: 0, totalLosses: 0, eventsPlayed: 0, events: [] });
        res.json({ email: s.email, displayName: s.displayName || '（未命名）', championsOfficial: s.champOfficial, championsCommunity: s.champCommunity, finals: s.finals, top4: s.top4, top8: s.top8, communityEntered: s.communityEntered, totalWins: s.wins, totalLosses: s.losses, eventsPlayed: s.eventsPlayed, events: s.events.slice().sort((a, b) => (b.date || 0) - (a.date || 0)) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // 管理員：編輯名人堂紀錄（冠軍名/賽事名/牌組名）
    app.post('/api/tournament/admin/champions/update', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const cid = String((req.body && req.body.id) || '');
        if (!cid) return res.status(400).json({ error: '缺少 id' });
        const set = {};
        if (req.body && typeof req.body.championName === 'string') set.championName = req.body.championName.slice(0, 40);
        if (req.body && typeof req.body.eventName === 'string') set.eventName = req.body.eventName.slice(0, 60);
        if (req.body && typeof req.body.deckName === 'string') set.deckName = req.body.deckName.slice(0, 60);
        if (!Object.keys(set).length) return res.status(400).json({ error: '無可更新欄位' });
        const r = await TCHAMPS.updateOne({ _id: cid }, { $set: set });
        if (!r.matchedCount) return res.status(404).json({ error: '找不到該紀錄' });
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：刪除名人堂紀錄
    app.post('/api/tournament/admin/champions/delete', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const cid = String((req.body && req.body.id) || '');
        if (!cid) return res.status(400).json({ error: '缺少 id' });
        await TCHAMPS.deleteOne({ _id: cid });
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.59 管理員：從賽事歸檔(TARCHIVE,永久保存)還原名人堂(TCHAMPS) — 救回被誤刪的冠軍。
    //   只用 $setOnInsert 補回「缺漏」的紀錄,不覆蓋既有(避免蓋掉 admin 手動改過的)。冪等可重跑。
    app.post('/api/tournament/admin/champions/restore-from-archive', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const archives = await TARCHIVE.find({}).toArray();
        let restored = 0;
        for (const a of archives) {
          if (!a || !a.championUid) continue;  // 無冠軍(雙敗/取消)場不還原
          const cid = 'champ_' + a.eventId;
          const champPlayer = (a.players || []).find((p) => p.uid === a.championUid);
          const r = await TCHAMPS.updateOne({ _id: cid }, { $setOnInsert: {
            _id: cid, eventId: a.eventId, eventName: a.eventName || '錦標賽',
            championUid: a.championUid, championName: a.championName || (champPlayer && champPlayer.name) || '冠軍',
            deckName: (champPlayer && champPlayer.deckName) || '', playerCount: a.playerCount || 0,
            startedAt: a.startedAt || a.createdAt || null,          // v6.244 開賽時間＝賽事日期
            finishedAt: a.finishedAt || Date.now(),                 // 冠軍產生時間（⚠ 不是賽事日期）
            communityEvent: !!a.communityEvent,
          } }, { upsert: true });
          if (r.upsertedCount) restored++;
        }
        res.json({ ok: true, restored });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：賽事統計 — 回傳所有賽事歸檔(TARCHIVE) + 名人堂(TCHAMPS)，前端用卡片索引聚合各項數據
    // v0.42 管理員：取某場對戰的逐回合 log（賽事統計下鑽用）
    //   優先 TMATCH.finalLog（自然結束的場 v0.37 已快照），fallback 房間 mr_<matchId>.gameState.log
    //   （投降/時限/未進場等沒走 onMatchGameOver 的場，log 仍在房間盤面裡）。
    app.get('/api/tournament/admin/match-log', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        let matchId = req.query.matchId ? String(req.query.matchId) : '';
        if (!matchId && req.query.eventId && req.query.round != null && req.query.idx != null) {
          matchId = String(req.query.eventId) + '_r' + Number(req.query.round) + '_m' + Number(req.query.idx);
        }
        if (!matchId) return res.status(400).json({ error: '需要 matchId 或 eventId+round+idx' });
        const m = await TMATCH.findOne({ _id: matchId });
        let log = (m && Array.isArray(m.finalLog)) ? m.finalLog : null;
        let winReason = (m && m.finalWinReason) || null;
        let turn = (m && m.finalTurn) || null;
        let p1name = m ? m.p1name : null, p2name = m ? m.p2name : null, winnerName = m ? m.winnerName : null, status = m ? m.status : null;
        if (!log || !log.length) {
          const room = await TROOMS.findOne({ _id: 'mr_' + matchId });
          if (room && room.gameState) {
            if (Array.isArray(room.gameState.log)) log = room.gameState.log;
            winReason = winReason || room.gameState.winReason || null;
            turn = turn || room.gameState.turn || null;
            if (!p1name && room.names) { p1name = room.names[0] || null; p2name = room.names[1] || null; }
          }
        }
        res.json({ matchId, p1name, p2name, winnerName, status, winReason, turn, log: log || [], found: !!(log && log.length) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    // ── v0.67 公開：對戰戰報（文字 log）—— 只開放已結束(已歸檔)賽事，剝除私有訊息防作弊 ──
    // v0.81 對戰回放:公開端點,回逐回合盤面快照+finalLog(文字)+finalState(攤牌,不 redact 手牌——Wilson 決策)。
    //   gate:賽事已歸檔(TARCHIVE) 或 這場已 done 才開放(防偷看進行中);比照 match-log。缺快照的舊場前端 fallback 成文字。
    app.get('/api/tournament/replay', async (req, res) => {
      try {
        const matchId = String((req.query && req.query.matchId) || '');
        if (!matchId) return res.status(400).json({ error: '需要 matchId' });
        const m = await TMATCH.findOne({ _id: matchId });
        if (!m) return res.status(404).json({ error: '找不到這場對戰' });
        const arch = await TARCHIVE.findOne({ _id: 'arch_' + m.eventId }, { projection: { _id: 1 } });
        if (!arch && m.status !== 'done') return res.status(403).json({ error: '此對戰尚未結束,暫不開放回放' });
        let snaps = await TREPLAY.find({ matchId }).sort({ logLen: 1, turn: 1 }).toArray();  // v0.82 依 log 長度=時序排(先攻/後攻各半回合正確順序)
        // v0.83 有新格式(logLen 半回合快照)就只回新格,避免與舊 v0.81 整回合格混排錯亂;純舊資料場整批回(前端 turn fallback)
        if (snaps.some((x) => x.logLen != null)) snaps = snaps.filter((x) => x.logLen != null);
        // v0.83 finalLog/finalState fallback:投降/時限/閒置判負場沒走 onMatchGameOver→m.finalLog/finalState 空,補讀房間 gameState(與快照 logLen 同一份 log 累積,索引對得上)
        let finalLog = Array.isArray(m.finalLog) ? m.finalLog : [];
        let fs = null; if (m.finalState) { fs = Object.assign({}, m.finalState); fs.log = []; }
        if (!finalLog.length || !fs) {
          const _room = await TROOMS.findOne({ _id: 'mr_' + matchId });
          if (_room && _room.gameState) {
            if (!finalLog.length && Array.isArray(_room.gameState.log)) finalLog = _room.gameState.log;
            if (!fs) { fs = Object.assign({}, _room.gameState); fs.log = []; }
          }
        }
        res.json({
          meta: { matchId, eventId: m.eventId, p1name: m.p1name || null, p2name: m.p2name || null, winnerName: m.winnerName || null, finalWinReason: m.finalWinReason || null, finalTurn: m.finalTurn || null, round: m.round, endedAt: m.endedAt || null },
          finalLog,
          finalState: fs,
          snapshots: snaps.map((x) => ({ turn: x.turn, activePlayerIndex: (x.activePlayerIndex == null ? null : x.activePlayerIndex), logLen: (x.logLen == null ? null : x.logLen), state: x.state })),
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    app.get('/api/tournament/match-log', async (req, res) => {
      try {
        const eventId = String((req.query && req.query.eventId) || '');
        const round = Number(req.query && req.query.round);
        const idx = Number(req.query && req.query.idx);
        if (!eventId || !Number.isFinite(round) || !Number.isFinite(idx)) return res.status(400).json({ error: '需要 eventId + round + idx' });
        // 只開放已結束(已歸檔 TARCHIVE)的賽事，進行中不給（防偷看作弊）
        const arch = await TARCHIVE.findOne({ _id: 'arch_' + eventId }, { projection: { _id: 1 } });
        if (!arch) return res.status(403).json({ error: '此賽事尚未結束，暫不開放戰報' });
        const matchId = eventId + '_r' + round + '_m' + idx;
        const m = await TMATCH.findOne({ _id: matchId });
        let log = (m && Array.isArray(m.finalLog)) ? m.finalLog : null;
        let turn = (m && m.finalTurn) || null;
        let p1name = m ? m.p1name : null, p2name = m ? m.p2name : null, winnerName = m ? m.winnerName : null;
        if (!log || !log.length) {
          const room = await TROOMS.findOne({ _id: 'mr_' + matchId });
          if (room && room.gameState && Array.isArray(room.gameState.log)) {
            log = room.gameState.log; turn = turn || room.gameState.turn || null;
            if (!p1name && room.names) { p1name = room.names[0] || null; p2name = room.names[1] || null; }
          }
        }
        // 公開只回 public message（剝除 privateMessage：搜牌/手牌等隱藏資訊）
        const pub = (log || []).map((e) => ({ turn: e.turn, playerIndex: e.playerIndex, message: e.message || '', sourceIid: e.sourceIid || null }));
        res.json({ matchId, p1name, p2name, winnerName, turn, log: pub, found: !!(log && log.length) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });

    app.get('/api/tournament/admin/stats', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        // v6.240：**移除 limit(500)** —— 改成伺服器端分頁，前端逐頁累積回全量再聚合。
        //   ⚠ 這裡的統計（總覽／冠軍榜／玩家戰績／主力寶可夢使用率／賽果分佈）是
        //     **前端拿整包 archives 算的**，所以舊的 limit(500) 不只是「歷屆賽事列表少了幾列」，
        //     連上面那些**數字本身都是錯的**（只算最新 500 場）。分頁＋累積才算得到全量。
        //   ⚠ 向後相容：沒帶 ?page= ⇒ page=1 / pageSize=500 ⇒ archives 與 v1.21 逐字相同。
        //     （champions 這個欄位 admin.html 從未讀取——名人堂走 /api/tournament/champions——
        //       所以一併把它的 500 上限也拿掉，不會影響任何既有讀者。）
        const _pgRaw = (req.query && req.query.page);
        const _pgOn = _pgRaw != null && String(_pgRaw) !== '';
        const _pgSize = _pgOn
          ? Math.min(Math.max(1, Math.floor(Number(req.query.pageSize)) || 200), 500)
          : 500;
        const _arcTotal = await TARCHIVE.countDocuments({});
        const _arcPages = Math.max(1, Math.ceil(_arcTotal / _pgSize));
        const _arcPage = _pgOn ? Math.min(Math.max(1, Math.floor(Number(_pgRaw)) || 1), _arcPages) : 1;
        const archives = await TARCHIVE.find({}).sort({ finishedAt: -1 })
          .skip((_arcPage - 1) * _pgSize).limit(_pgSize).toArray();
        // 名人堂只在第 1 頁回（逐頁重傳同一份沒有意義）。沒帶 page 的舊 client 必定是第 1 頁 ⇒ 有值。
        const champions = _arcPage === 1 ? await TCHAMPS.find({}).sort({ finishedAt: -1 }).toArray() : [];
        res.json({
          total: _arcTotal, page: _arcPage, pageSize: _pgSize, totalPages: _arcPages, paged: _pgOn,
          archives: archives.map((a) => ({
            eventId: a.eventId, eventName: a.eventName || '錦標賽',
            createdAt: a.createdAt || null, startedAt: a.startedAt || a.createdAt || null, finishedAt: a.finishedAt || 0,
            playerCount: a.playerCount || 0,
            // v0.96 這兩個欄位原本沒回傳 → admin 的「官方賽／社群自辦賽」篩選拿到的永遠是
            //   undefined，於是每一場都被歸類成官方賽。歸檔本身有存（recordTournamentArchive
            //   寫 communityEvent: !!ev.createdByPlayer），純粹是這裡的 map 漏掉。
            //   ⚠新增前端篩選條件時，一定要回頭確認端點真的有回傳那個欄位。
            communityEvent: !!a.communityEvent, format: a.format || null,
            championUid: a.championUid || null, championName: a.championName || null,
            players: (a.players || []).map((p) => ({ uid: p.uid, name: p.name, email: p.email || '', deckName: p.deckName || '', coinPref: p.coinPref || 'random', deckEntries: p.deckEntries || [] })),
            matches: (a.matches || []).map((m) => ({ round: m.round, idx: m.idx, p1uid: m.p1uid, p1name: m.p1name, p2uid: m.p2uid, p2name: m.p2name, winnerUid: m.winnerUid, winnerName: m.winnerName, status: m.status, bye: !!m.bye, noShow: !!m.noShow, doubleNoShow: !!m.doubleNoShow, draw: !!m.draw, gameDraw: !!m.gameDraw, deadlockDraw: !!m.deadlockDraw, forfeit: !!m.forfeit, idleForfeit: !!m.idleForfeit, timeLimit: !!m.timeLimit, adminResolved: !!m.adminResolved })),
          })),
          champions: champions.map((c) => ({ eventId: c.eventId, eventName: c.eventName, championUid: c.championUid, championName: c.championName, deckName: c.deckName || '', playerCount: c.playerCount || 0, finishedAt: c.finishedAt || 0 })),
        });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：刪除某場賽事的歸檔（連同名人堂紀錄）— 測試賽事清除，刪除後完全不計入賽事統計
    app.post('/api/tournament/admin/stats/archive/delete', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const eventId = String((req.body && req.body.eventId) || '');
        if (!eventId) return res.status(400).json({ error: '缺少 eventId' });
        await TARCHIVE.deleteOne({ _id: 'arch_' + eventId });
        // >>> v6603-season-delete
        seasonRankInvalidate();
        // <<< v6603-season-delete
        await TCHAMPS.deleteOne({ _id: 'champ_' + eventId });  // 一併移除名人堂該筆，統計與冠軍榜都不再計入
        res.json({ ok: true });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // 管理員：列出待裁定平手場
    app.get('/api/tournament/admin/tie-matches', async (req, res) => {
      try {
        const id = await tournIdentity(req);
        if (id.error) return res.status(id.code || 401).json({ error: id.error });
        if (!isTournAdmin(id)) return res.status(403).json({ error: '只有管理員可操作' });
        const ev = await resolveEventFromReq(req);
        if (!ev) return res.json({ ties: [] });
        const ties = await TMATCH.find({ eventId: ev._id, status: 'tie' }).toArray();
        res.json({ ties: ties.map((m) => ({ matchId: m._id, round: m.round, p1name: m.p1name, p2name: m.p2name })) });
      } catch (e) { res.status(500).json({ error: e.message }); }
    });
    // v0.40：把單一賽事的排程處理抽成 per-event，scheduler 迴圈所有開放賽事 → 多場同時並行推進。
    async function _processEventTick(ev) {
        const now = Date.now();
        // v0.70：移除 v0.45「全域自動順延」——官方＋社群賽改為可並行舉辦，賽事依排定時間開賽、不再等前一場結束。
        //   同一玩家被兩場同時召喚改由 seedEventBracket 開賽配對前「移除較晚那場的重複玩家」處理（保留較早的那場）。
        if (ev.status === 'draft' && ev.registrationOpenAt && now >= ev.registrationOpenAt) {
          await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'registration' } });
          await postSystemChat('📋 「' + ev.name + '」報名開始！快來報名～');
          return;
        }
        if (ev.status === 'registration' && ev.registrationCloseAt && now >= ev.registrationCloseAt) {
          // v0.53 社群賽：募集截止先檢查「響應(報名)人數 ≥ 門檻」，不足直接取消（不需管理員）。
          if (ev.createdByPlayer) {
            const _regN = await TREGS.countDocuments({ eventId: ev._id });
            if (_regN < (ev.minPlayers || 4)) {
              await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } });
              await postSystemChat('🚫 社群賽「' + ev.name + '」響應不足（' + _regN + '/' + (ev.minPlayers || 4) + '），募集取消。');
              return;
            }
          }
          const cdMin0 = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
          if (ev.checkInEnabled !== false && cdMin0 > 0) {
            // 報到制：先進「報到階段」，給 cdMin 分鐘讓參賽者按報到鈕；逾時未報到者不列入賽程
            await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'checkin', checkInDeadline: now + cdMin0 * 60000 } });
            await postSystemChat('🔔 「' + ev.name + '」報名截止！請於 ' + cdMin0 + ' 分鐘內按「我要報到」，逾時未報到者不列入賽程。');
            // v0.85 推播①：報到開始 → 推給本場所有已報名者（fire-and-forget，不 await 不阻塞 tick）
            try {
              const _pr = await TREGS.find({ eventId: ev._id }).project({ uid: 1 }).toArray();
              sendPushToUids(_pr.map((r) => r.uid).filter(Boolean), {
                title: '🏆 ' + ev.name + ' 開放報到',
                body: '請於 ' + cdMin0 + ' 分鐘內完成報到，逾時將無法參賽。',
                tag: 'ptcg-t-checkin-' + ev._id,
              });
            } catch (e) { /* 推播失敗不影響賽事 */ }
          } else {
            // 無報到制（admin 關閉 或 休息時間=0）→ 沿用舊行為：直接以全部報名者開賽
            const r = await seedEventBracket(ev);
            if (r.ok) await postSystemChat('🔔 「' + ev.name + '」報名截止，賽程已公布，第 1 輪開始！');
            else if (r.retry) { /* R2：去重查詢失敗，下次 tick 重試 */ }
            else if (r.conflictBelowMin) { await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } }); await postSystemChat('🚫 「' + ev.name + '」多數選手仍在其他進行中的賽事，可出賽人數不足，本場取消。'); }
            else if (r.alreadySeeded) { /* R1b：已被其他路徑 seed → 靜默 */ }
            else if (!ev._closeWarned) { await TEVENTS.updateOne({ _id: ev._id }, { $set: { _closeWarned: true } }); await postSystemChat('⚠️ 「' + ev.name + '」報名人數不足 2 人，請管理員處理。'); }
          }
          return;
        }
        // v0.70 R3：bracket_ready 卡死回收——正常 CAS→bracket_ready 後同 tick 立即 seed→running；若 seed 因去重查詢
        //   逾時(retry)或 insertMany 後 crash 使 event 卡 bracket_ready，>90s 後重試 seed(seedEventBracket 先 deleteMany 冪等)。
        //   避免卡死場殘留的 match 讓其玩家被之後每場永久剔除(幽靈佔有)。
        if (ev.status === 'bracket_ready') {
          if (now - Number(ev.bracketReadyAt || ev.startedAt || ev.createdAt || 0) > 90000) {
            const r = await seedEventBracket(ev, { checkedInOnly: true, immediateEnter: true });
            if (r.ok) { await postSystemChat('⚔️ 「' + ev.name + '」賽程已產生，第 1 輪開始，可直接進場！'); }
            else if (r.retry) { /* 續等下次回收 */ }
            else if (r.conflictBelowMin) { await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } }); await recordTournamentArchive(ev); await postSystemChat('🚫 「' + ev.name + '」可出賽人數不足，本場取消。'); }
            else if (r.alreadySeeded) { /* R1b：已被其他路徑 seed → 靜默 */ }
            else { /* crash 回收失敗且無足夠人:一律取消,刻意不走「1人發冠軍」(避免不戰而冠) */ await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', championUid: null, championName: null } }); await recordTournamentArchive(ev); await postSystemChat('⚠️ 「' + ev.name + '」無法產生賽程，賽事取消。'); }
          }
          return;
        }
        // 報到截止 → 以「已報到者」產生賽程開賽（排除報名但沒到的人，第 1 輪即可進場）
        if (ev.status === 'checkin' && ev.checkInDeadline && now >= ev.checkInDeadline) {
          // v0.53 社群賽：報到截止先檢查「報到人數 ≥ 門檻」，不足直接取消。
          // ⚠⚠v6.188（Fable 審查抓到）：這段的「數人數」與「取消」原本在鎖外、也不是 CAS，
          //   與新的補報名端點會有真實競態 —— 數到 3/4 的同時有人補報成功（他的兩次 status 重讀
          //   都還是 checkin ⇒ 回 200），下一秒賽事卻因為「少他一人」被取消。那就多出第三種結局，
          //   直接打臉補報端點宣稱的「要嘛被收進賽程、要嘛明確被拒」。
          //   ⇒ 整段排進**同一條 seed 序列鎖**：補報若排在前面，這裡數得到他（湊滿門檻就不取消）；
          //     排在後面則他會看到 finished 而被明確拒絕。取消的寫入一併加上 status:'checkin' 條件，
          //     避免與下方的 CAS 互踩。
          if (ev.createdByPlayer) {
            const _ciFail = await runInSeedChain(async () => {
              const _ciN = await TREGS.countDocuments({ eventId: ev._id, checkedIn: true });
              if (_ciN >= (ev.minPlayers || 4)) return null;
              const _r = await TEVENTS.updateOne({ _id: ev._id, status: 'checkin' }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } });
              return (_r && _r.matchedCount === 1) ? _ciN : null;
            });
            if (_ciFail != null) {
              await postSystemChat('🚫 社群賽「' + ev.name + '」報到不足（' + _ciFail + '/' + (ev.minPlayers || 4) + '），取消開賽。');
              return;
            }
          }
          // v0.46：原子搶占 checkin → bracket_ready（過渡狀態，seed 成功後 seedEventBracket 內改 running）。
          //   (A) 防 TOCTOU 競態：搶占瞬間「報到窗口」即關閉（checkin 端點要求 status==='checkin'），
          //       之後到的報到一律回 409，杜絕「報到回 200 但 seedEventBracket 已讀完 regs → 沒被排進賽程」
          //       （玩家以為報到成功卻直接沒得玩）。搶占成功後才會去讀 regs，確保有報到者都被收進賽程。
          //   (B) 防重疊 tick 重複 seed：只有成功把 checkin→bracket_ready 的那次 tick 繼續（matchedCount===1）；
          //       其餘 tick 看到 status 已非 checkin → matchedCount===0 → return，避免 deleteMany+重洗重配洗掉賽程。
          const _claim = await TEVENTS.updateOne({ _id: ev._id, status: 'checkin' }, { $set: { status: 'bracket_ready', bracketReadyAt: now } });
          if (!_claim || _claim.matchedCount !== 1) return;
          const r = await seedEventBracket(ev, { checkedInOnly: true, immediateEnter: true });
          if (r.retry) return;  // R2：去重查詢失敗 → 保留 bracket_ready，由 R3 回收重試
          if (r.alreadySeeded) return;  // R1b：已被其他路徑 seed → 靜默(不重排/不取消)
          if (r.ok) {
            await postSystemChat('⚔️ 報到結束！依 ' + r.players + ' 名已報到者產生賽程，第 1 輪開始，可直接進場！');
          } else if (r.conflictBelowMin) {
            // C1：多數報到者仍在其他進行中賽事被移除、可出賽者不足 → 取消(不發不戰而冠)
            await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', cancelled: true, championUid: null, championName: null } });
            await recordTournamentArchive(ev);
            await postSystemChat('🚫 「' + ev.name + '」多數選手仍在其他進行中的賽事，可出賽人數不足，本場取消（待其他賽事結束後可另行開賽）。');
          } else {
            const checked = await TREGS.find({ eventId: ev._id, checkedIn: true }).toArray();
            if (checked.length === 1) {
              await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', championUid: checked[0].uid, championName: checked[0].name } });
              await recordChampion(ev, checked[0].uid, checked[0].name);
              await recordTournamentArchive({ ...ev, championUid: checked[0].uid, championName: checked[0].name });
              await postSystemChat('🏆 僅 1 人報到，「' + (checked[0].name || '?') + '」直接獲得冠軍！');
            } else {
              await TEVENTS.updateOne({ _id: ev._id }, { $set: { status: 'finished', championUid: null, championName: null } });
              await recordTournamentArchive(ev);
              await postSystemChat('⚠️ 報到人數不足 2 人，賽事取消。');
            }
          }
          return;
        }
        // v0.85 推播②：本輪可進場（enterOpenAt 已到、尚未進場者）。每場每人各一次，用 enterPushedAt 去重。
        //   放在未進場判負之前：這正是「休息倒數結束、該進場了」的時刻。
        if (_webpush && ev.status === 'running' && ev.roundStartedAt) {
          try {
            const _cdM = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
            const _openAt = ev.roundStartedAt + _cdM * 60000;
            if (now >= _openAt) {
              const _due = await TMATCH.find({
                eventId: ev._id, round: ev.currentRound, status: { $ne: 'done' },
                p1uid: { $ne: null }, p2uid: { $ne: null }, enterPushedAt: { $exists: false },
              }).toArray();
              for (const m of _due) {
                // 原子搶占：只有搶到的 tick 會推，避免重疊 tick 重複推播
                const _claim = await TMATCH.updateOne({ _id: m._id, enterPushedAt: { $exists: false } }, { $set: { enterPushedAt: now } });
                if (!_claim || _claim.modifiedCount !== 1) continue;
                const _e0 = !!(m.entered && m.entered[0]), _e1 = !!(m.entered && m.entered[1]);
                const _targets = [];
                if (!_e0 && m.p1uid) _targets.push({ uid: m.p1uid, opp: m.p2name });
                if (!_e1 && m.p2uid) _targets.push({ uid: m.p2uid, opp: m.p1name });
                for (const t of _targets) {
                  sendPushToUids([t.uid], {
                    title: '⚔️ 第 ' + m.round + ' 輪可進場' + (t.opp ? '｜對手：' + t.opp : ''),
                    body: '點此進入對戰。未在時限內進場將被判負。',
                    tag: 'ptcg-t-enter-' + m._id,
                    requireInteraction: true,
                  });
                }
              }
            }
          } catch (e) { /* 推播失敗不影響賽事 */ }
        }
        // 未進場判負：倒數(roundCountdownMin)+遲到容許(noShowMin) 過後，本輪未進場者判負
        if (ev.status === 'running' && ev.roundStartedAt) {
          const cdMin = (ev.roundCountdownMin != null ? ev.roundCountdownMin : 3);
          // ⭐⭐⭐v6.214②：與 /event 回給玩家的倒數共用同一支 noShowGraceMin ＋ 同一份設定。
          //   ⚠ 讀設定失敗 ⇒ 傳 null ⇒ 回 base（＝ v6.213 的 5 分鐘）＝**比較寬鬆**的方向，
          //     絕不會因為設定讀不到而把人提早判負。
          let _nsTune = null;
          try { _nsTune = await noShowConfig(); } catch (e) { /* 用 base */ }
          const nsMin = noShowGraceMin(ev.noShowMin, _nsTune);
          const deadline = ev.roundStartedAt + (cdMin + nsMin) * 60000;
          if (now > deadline) {
            const pend = await TMATCH.find({ eventId: ev._id, round: ev.currentRound, status: { $ne: 'done' }, p1uid: { $ne: null }, p2uid: { $ne: null } }).toArray();
            let _adAnyV188 = false;   // v188-noshow-auto-drop：本次有人被自動棄賽 ⇒ 迴圈後比照 /drop 檢查是否只剩一人
            for (const m of pend) {
              let e0 = !!(m.entered && m.entered[0]), e1 = !!(m.entered && m.entered[1]);
              // v0.56 防呆：對局若其實已開打(房間 gameState 進入 playing/game-over = 雙方都完成 setup 確實到場)，
              //   不可因 entered 旗標異常而誤判未進場(根因已於進場端原子化修正，此為第二道保險)。
              if ((!e0 || !e1) && m.roomId) {
                try { const _rm = await TROOMS.findOne({ _id: m.roomId }, { projection: { 'gameState.phase': 1 } }); const _ph = _rm && _rm.gameState && _rm.gameState.phase;  /* v6.119：這裡是純讀（只看 phase、不寫回），可安全 projection；下面設 game-over 的那次仍讀完整 doc */ if (_ph === 'playing' || _ph === 'game-over') { e0 = true; e1 = true; } } catch (e) { /* best-effort */ }
              }
              if (e0 && e1) continue; // 雙方都進場 = 對戰中，不判負
              if (e0 || e1) {
                const wUid = e0 ? m.p1uid : m.p2uid, wName = e0 ? m.p1name : m.p2name, lName = e0 ? m.p2name : m.p1name;
                await TMATCH.updateOne({ _id: m._id }, { $set: { winnerUid: wUid, winnerName: wName, status: 'done', noShow: true } });
                // >>> v188-noshow-auto-drop
                let _adLoserV188 = false;
                try { if (await noShowAutoDropV188(ev, m, e0 ? m.p2uid : m.p1uid, lName)) { _adAnyV188 = true; _adLoserV188 = true; } } catch (_adE) { console.warn('[tournament] 未進場自動棄賽失敗 match=' + m._id + ' :: ' + (_adE && _adE.message)); }
                // <<< v188-noshow-auto-drop
                // v0.34：勝方已進場(卡在 setup 等待)→把房間設 game-over 讓勝方看到勝利畫面 + 返回賽事大廳
                if (m.roomId) { try { await forceRoomGameOverV183(m.roomId, (room) => { if (room.gameState.phase === 'game-over') return null; const winSeat = e0 ? 0 : 1; const og = JSON.parse(JSON.stringify(room.gameState)); og.phase = 'game-over'; og.winner = winSeat; og.winReason = (lName || '對手') + ' 未進場，判定你獲勝'; return og; }, now); } catch (e) { /* best-effort */ } }   // ⭐v1.83 版本 CAS＋重試
                await postSystemChat(swissPhase(ev) ? ('⏰ ' + (lName || '一方') + ' 未進場，本場由 ' + wName + ' 獲勝' + (_adLoserV188 /* v188-noshow-auto-drop */ ? '。' + noShowAutoDropNoteV188([lName || '一方']) : '（瑞士制：雙方仍繼續後續輪次）。')) : ('⏰ ' + (lName || '一方') + ' 未進場判負，' + wName + ' 獲勝。'));
                await advanceOrFinish(m, wUid, wName);
              } else {
                await TMATCH.updateOne({ _id: m._id }, { $set: { status: 'done', winnerUid: null, doubleNoShow: true } });
                // >>> v188-noshow-auto-drop
                const _adNamesV188 = [];
                for (const [_adU, _adN] of [[m.p1uid, m.p1name], [m.p2uid, m.p2name]]) {
                  try { if (await noShowAutoDropV188(ev, m, _adU, _adN)) { _adAnyV188 = true; _adNamesV188.push(_adN || '一位選手'); } } catch (_adE) { console.warn('[tournament] 未進場自動棄賽失敗 match=' + m._id + ' :: ' + (_adE && _adE.message)); }
                }
                // <<< v188-noshow-auto-drop
                await postSystemChat(swissPhase(ev) ? ('⏰ 本場雙方皆未進場，以雙敗處理' + (_adNamesV188.length === 2 ? '。' : _adNamesV188.length === 1 ? '（另一位仍可繼續比賽）。' : '（瑞士制：雙方仍可繼續比賽）。') + noShowAutoDropNoteV188(_adNamesV188)) : '⏰ 本場雙方皆未進場，雙淘汰，無人晉級。');   // v188-noshow-auto-drop：依自動棄賽結果改寫括號
                await checkRoundAdvance(ev._id);
              }
            }
            // >>> v188-noshow-auto-drop
            if (_adAnyV188) { try { await finishIfLastSurvivor(ev._id); } catch (_adE) { /* 與 /drop 相同的收尾；失敗不影響本次判負 */ } }
            // <<< v188-noshow-auto-drop
          }
        }
        // 閒置判負：對局中(雙方都已進場)，輪到動作的一方逾 idleForfeitMin(預設3)分鐘無動作 → 判負(含斷線)。
        if (ev.status === 'running') {
          const idleMin = (ev.idleForfeitMin > 0 ? ev.idleForfeitMin : 3);
          const playingI = await TMATCH.find({ eventId: ev._id, status: 'playing', roomId: { $ne: null } }).toArray();
          for (const m of playingI) {
            // ── v6.119 降載：先用「輕量讀」判掉「還沒到閒置門檻」的絕大多數情況 ──────────
            //   以前每 30 秒對**每一場** playing match 都整份 TROOMS doc 拉出來（gameState 的 log
            //   佔約 73%），只為了算 currentActorSeat。30 人賽 ≈ 15 場 × 每 30 秒 × 數百 KB。
            //   ⚠⚠ **不能**直接對下面那個 findOne 加 projection：判負分支會
            //     `JSON.parse(JSON.stringify(gs))` 整包寫回（見下方 og），projection 過的殘缺盤面
            //     寫回去會把 log 永久洗掉 → 投降/閒置場的回放（靠房間 gameState.log fallback）會壞。
            //   所以改成兩段式：輕量讀只做門檻判斷，**過了門檻才走原本一字未改的完整路徑**，
            //   判負與否的每一個決策仍由完整 doc 決定 ⇒ 零行為變更。
            //   門檻判斷用的 fallback 鏈與下面的 `last` 逐字相同；_light 為 null（房不見了）就
            //   直接落到完整讀，由原本的 `!gs → continue` 處理。
            const _light = await TROOMS.findOne({ _id: m.roomId }, { projection: { lastActionAt: 1, updatedAt: 1, 'gameState.phase': 1 } });
            // ── ⭐⭐⭐v6.212 GAMEOVER RECONCILE BLOCK BEGIN（level-triggered 對帳）──────
            //   /action 只在**那一次請求**裡呼叫 onMatchGameOver，而且外面包著 try/catch
            //   只印一行 warn 就吞掉（edge-triggered）。它一旦拋錯，對戰紀錄就永遠停在
            //   status:'playing' —— /event 的 myMatch 是用 status:{$ne:'done'} 濾的，
            //   於是玩家明明贏了，大廳還是一直畫著「⚔️ 回到對戰」，而且沒有任何人會再試一次。
            //   下一輪也不會排（checkRoundAdvance 要本輪全部 done）＝「新一輪等很久」。
            //   ⇒ 比照 v6.157 的做法改成 level-triggered：每次掃描都拿「房間實際 phase」
            //     跟「對戰紀錄 status」對帳，對不上就**補跑一次** onMatchGameOver（它本身
            //     對 m.status==='done' 冪等，補跑不會重複結算）。
            //   ⚠ 這裡的 projection 只是**純讀**（判 phase），不會被寫回；下面判負分支要整包
            //     寫回的那個 findOne 仍然讀完整 doc（v6.119 的注意事項）。
            //   ⚠ 房間已 game-over 卻沒有勝方（平手／系統死角）：那些路徑都會自己寫 TMATCH，
            //     走到這裡代表資料不一致，**不自作主張判勝負**，只出聲讓站長看得到。
            if (_light && _light.gameState && _light.gameState.phase === 'game-over') {
              const _rcRoom = await TROOMS.findOne({ _id: m.roomId });
              const _rcGs = _rcRoom && _rcRoom.gameState;
              if (_rcGs && _rcGs.phase === 'game-over') {
                // >>> v181-reconcile-pending-verdict
                // ⭐server v1.81（Fable 審查 P1-1）：排程器先 CAS 寫房間、再寫 TMATCH；兩者之間失敗時，房間上留有同版本的判決 ⇒ 照它補寫並推進。
                //   ⚠ 一定要 v === 房間版本（重賽會推高版本，舊判決作廢）；TMATCH 以 status:'playing' 為條件，補寫不會蓋掉已寫好的結果。
                const _pv = _rcRoom.pendingVerdictV181;
                if (_pv && _pv.set && _pv.v === _rcRoom.version) {
                  try {
                    const _pr = await TMATCH.updateOne({ _id: m._id, status: 'playing' }, { $set: _pv.set });
                    if (_pr && _pr.modifiedCount > 0) {
                      console.warn('[tournament] \u2699 對帳：依房間上的判決補寫對戰結果 match=' + m._id);
                      if (_pv.adv === 'advance') await advanceOrFinish(m, _pv.wUid, _pv.wName);
                      else if (_pv.adv === 'round') await checkRoundAdvance(ev._id);
                    }
                  } catch (_pvE) {
                    console.warn('[tournament] \u26a0 對帳補寫判決失敗 match=' + m._id + ' :: ' + (_pvE && _pvE.message));
                  }
                  continue;
                }
                // <<< v181-reconcile-pending-verdict
                // >>> v6365-reconcile-draw
                // ⭐v6.365 六-2：平手（v6.361 的 isDraw）現在**有結果**了（雙敗）⇒ 也要補跑結算，
                //   否則 /action 那一次呼叫失敗時，平手場照樣永遠停在 status:'playing'。
                //   ⚠ 寫成「多一條前置分支」而不是改既有那一行的條件：既有的 winner 0/1 分支、
                //   以及下面「無勝方只出聲不判」的 else 都**一個字都沒動**。
                if (_rcGs.isDraw === true) {
                  try {
                    await onMatchGameOver(_rcRoom, _rcGs);
                    console.warn('[tournament] \u2699 對帳：房間已平手 game-over 但對戰仍是 playing → 補跑雙敗結算 match=' + m._id);
                  } catch (_rcE) {
                    console.warn('[tournament] \u26a0 對帳補跑平手雙敗失敗 match=' + m._id + ' :: ' + (_rcE && _rcE.message));
                  }
                } else
                // <<< v6365-reconcile-draw
                if (_rcGs.winner === 0 || _rcGs.winner === 1) {
                  try {
                    await onMatchGameOver(_rcRoom, _rcGs);
                    console.warn('[tournament] \u2699 對帳：房間已 game-over 但對戰仍是 playing → 補跑結算 match=' + m._id);
                  } catch (_rcE) {
                    console.warn('[tournament] \u26a0 對帳補跑結算失敗 match=' + m._id + ' :: ' + (_rcE && _rcE.message));
                  }
                } else if (!global.__ptcgReconcileNoWinnerWarned) {
                  global.__ptcgReconcileNoWinnerWarned = true;
                  console.warn('[tournament] \u26a0 房間已 game-over 且無勝方，但對戰仍是 playing（需人工確認）match=' + m._id);
                }
              }
              continue;   // 已結束的房間本來就不進閒置判負（原本由下方 gs.phase==='game-over' 的 continue 處理）
            }
            // ── ⭐v6.212 GAMEOVER RECONCILE BLOCK END ──────────────────────────────
            if (_light) {
              const _lastLight = _light.lastActionAt || _light.updatedAt || m.gameStartedAt || now;
              await maybeIdleWarn60(m, idleMin, now, _lastLight);   // v6.151 判負前 60 秒警告（只在最後 60 秒才讀完整 doc）
              if (now <= _lastLight + idleMin * 60000) continue;
            }
            const room = await TROOMS.findOne({ _id: m.roomId });
            const gs = room && room.gameState;
            if (!gs || gs.phase === 'game-over') continue;
            const last = room.lastActionAt || room.updatedAt || m.gameStartedAt || now;
            if (now <= last + idleMin * 60000) continue;
            // ── ⭐v6.157 SETUP ADVANCE BLOCK BEGIN（開局死角的 level-triggered 補推）──────────
            //   engine 的 tryAdvanceToPlaying 是 setup→playing 五個條件的守門員，但它是
            //   **edge-triggered**：只在 applyAction 的 4 個 handler 結尾被呼叫。當「讓條件湊齊的
            //   最後一筆狀態變化」走的是不呼叫它的路徑（線上 setup 合併 mergeSetupMonotonic／
            //   CAS 寫回／版本 skew 補寫），而兩位玩家都以為在等對方、不會再送任何 action，
            //   ⇒ **永遠沒有人來推它**，房間一路停在 setup 直到被閒置掃描判掉。
            //   ⇒ 掃到 setup 房就自己跑一次（level-triggered）。
            //   ⚠ 這不是繞過規則：條件沒滿足時 tryAdvanceToPlaying **原樣回傳**（冪等、安全），
            //     所以推不動的情況行為與本版之前一字不差（照樣落到下面的 pending-admin 分支）。
            //   ⚠ fail-open：舊的 server-engine.cjs 還沒 export tryAdvanceToPlaying（要跑
            //     update-tournament.bat 重建）。比照 validateDeck 的既有寫法判型別後跳過，
            //     但**必須出聲**（v3.84／v6.130 教訓：沒有訊號就沒有人會發現功能其實沒開）。
            //     只 warn 一次：伺服器引擎是所有對局共用，每 30 秒對每一場印一行會灌爆 pm2 log
            //     （v5.636 就是這樣把 error.log 灌爆的）。
            if (gs.phase === 'setup') {
              if (typeof TENG.tryAdvanceToPlaying !== 'function') {
                if (!global.__ptcgSetupAdvanceWarned) {
                  global.__ptcgSetupAdvanceWarned = true;
                  console.warn('[tournament] \u26a0 目前的 server-engine.cjs 沒有 tryAdvanceToPlaying'
                    + ' \u2192 開局死角自動補推停用。請跑 update-tournament.bat 重建 bundle。');
                }
              } else if (typeof room.version === 'number') {
                let advanced = null;
                try { advanced = TENG.tryAdvanceToPlaying(gs); }
                catch (e) { console.warn('[tournament] setup 補推失敗:', e && e.message); }
                // ⚠ 判「有沒有真的推進」用 phase，不用物件同一性：條件不滿足時引擎回傳的是**同一個**
                //   state 參考，但未來若改成回淺拷貝，比同一性就會靜默失效（v6.148 gate⑤b 的教訓）。
                if (advanced && advanced.phase === 'playing') {
                  const og = JSON.parse(JSON.stringify(advanced));
                  if (!Array.isArray(og.log)) og.log = [];
                  og.log.push({ turn: og.turn || 0, playerIndex: null, timestamp: now,
                    message: '\u2699\ufe0f 雙方都已完成準備，但盤面沒有自動開始 \u2192 由伺服器接手推進到對戰階段。' });
                  // ⚠⚠ 必須 CAS（同 v6.151 idleWarn60）：這是**非終局**的整包寫回。讀 doc 到寫回之間
                  //   玩家可能剛好送出動作，沒有 CAS 會把它整個蓋掉，**而且版本號一樣**（都是
                  //   room.version + 1）⇒ client 的 ?v=cv 版本比對全回 unchanged、自癒完全失效。
                  //   CAS 未命中 ⇒ 盤面本來就在動 ⇒ 這一場根本不是死角，下一輪掃描再說。
                  // ⚠ lastActionAt **一定要更新**：剛把行動權交給先手方，閒置倒數必須從現在重新起算，
                  //   否則 30 秒後的下一輪掃描會拿「卡住那段時間」直接把剛拿到行動權的人判負。
                  const _adv = await TROOMS.updateOne({ _id: m.roomId, version: room.version },
                    { $set: { gameState: og, version: room.version + 1, updatedAt: now, lastActionAt: now, actorSeat: currentActorSeat(og) } });
                  if (_adv && _adv.matchedCount > 0) {
                    await postSystemChat('\u2699\ufe0f 第 ' + m.round + ' 輪 ' + (m.p1name || 'P1') + ' vs ' + (m.p2name || 'P2')
                      + '：雙方都已完成準備、盤面卻沒有自動開始，已由伺服器推進到對戰階段，請雙方回到對戰。');
                  }
                  // ⚠ 本輪**不判任何人輸贏**：行動權才剛給出去，要重新給滿一整個閒置時限。
                  continue;
                }
              }
            }
            // ── ⭐v6.157 SETUP ADVANCE BLOCK END ──
            const actor = currentActorSeat(gs);
            // v0.67 進場門檻：一般情況(對局中/雙方都該動)仍要求「雙方都已進場」才判(單方未進場由未進場判負處理)。
            //   setup 階段例外——只要「該鋪場/該準備的一方」逾時未動作、且【對手已進場】(在線空等)，
            //   即使該動作方尚未按「進入對戰」也判其敗。修丞龍 vs 承瀚：承瀚 setup 掛著卻因原 both-entered
            //   gate 逃過 3 分鐘閒置、只受 8 分鐘未進場保護→在線的丞龍空等、之後輪到自己反被判。
            //   註：currentActorSeat 於 setup 一律回傳「尚未完成 setup 的那方」，故被判者必為掛著方、非在線方。
            const e0 = !!(m.entered && m.entered[0]), e1 = !!(m.entered && m.entered[1]);
            let allowJudge = e0 && e1;
            if (!allowJudge && gs.phase === 'setup' && (actor === 0 || actor === 1)) {
              const oppEntered = actor === 0 ? e1 : e0; // 對手(勝方)在線
              if (oppEntered) allowJudge = true;
            }
            if (!allowJudge) continue;
            if (actor === 0 || actor === 1) {
              const winSeat = 1 - actor;
              const wUid = winSeat === 0 ? m.p1uid : m.p2uid, wName = winSeat === 0 ? m.p1name : m.p2name, lName = actor === 0 ? m.p1name : m.p2name;
              const _vsIdle = { winnerUid: wUid, winnerName: wName, status: 'done', idleForfeit: true, endedAt: Date.now() };   // ⭐v1.81 判決同時記在房間上（對帳可補寫）
              if (!(await casGameOverV181(m.roomId, room, () => { const og = JSON.parse(JSON.stringify(gs)); og.phase = 'game-over'; og.winner = winSeat; og.winReason = (lName || '一方') + ' 閒置逾 ' + idleMin + ' 分鐘判負，' + wName + ' 勝'; return og; }, now, { set: _vsIdle, adv: 'advance', wUid, wName }))) continue;   // ⭐v1.81 先 CAS 寫房間：玩家剛好在讀與寫之間送出動作 ⇒ 本次不判，30 秒後的下一次掃描用新盤面重判
              await TMATCH.updateOne({ _id: m._id }, { $set: _vsIdle });   // ⭐v1.65 endedAt（v1.81：欄位同 _vsIdle）
              await postSystemChat(swissPhase(ev) ? ('⏰ ' + (lName || '一方') + ' 閒置逾 ' + idleMin + ' 分鐘判負，本場由 ' + wName + ' 獲勝（瑞士制：雙方仍繼續後續輪次）。') : ('⏰ ' + (lName || '一方') + ' 閒置逾 ' + idleMin + ' 分鐘判負，' + wName + ' 獲勝。'));
              await advanceOrFinish(m, wUid, wName);
            } else if (actor === -1) {
              // ⭐v6.156 站長裁定③：setup 階段**雙方都已按過準備、卻誰也推不動**的死角，
              //   不是「兩個人都在掛機」而是系統把局面卡住了 —— 用雙敗處理等於處罰兩個無辜的人。
              //   ⇒ 改判**平手**（winnerUid: null + draw），並在聊天室請站長人工裁定。
              //   ⚠ 刻意**不重用** doubleNoShow：那個旗標在賽果頁與歸檔裡的語意是「兩人都沒出現」，
              //     混用會讓事後對帳分不出「掛機」與「系統卡住」。
              const _sd = gs.setupDone || [];
              const _deadlock = gs.phase === 'setup' && !!_sd[0] && !!_sd[1];
              // ⚠⚠ Fable 5 審查（嚴重）：死角場**不能**設成 status:'done' ——
              //   `admin/match/resolve` 開頭就 `if (m.status === 'done') return 409`，
              //   `admin/pending-matches` 也只列 `status: { $ne: 'done' }` ⇒ 設成 done 之後
              //   這場既不會出現在待裁定清單、也無法被裁定端點改判，「請站長人工裁定」
              //   會變成純文案，實質仍是雙淘汰。
              //   ⇒ 用 **'pending-admin'**：閒置／時限掃描都只找 `status: 'playing'`，不會再重複觸發；
              //     pending 清單（$ne 'done'）會列出它；resolve（status 非 done）可以裁定。
              const _vsDbl = _deadlock
                ? { status: 'pending-admin', winnerUid: null, draw: true, deadlockDraw: true, deadlockAt: now }
                : { status: 'done', winnerUid: null, doubleNoShow: true };   // ⭐v1.81 判決同時記在房間上（對帳可補寫）
              if (!(await casGameOverV181(m.roomId, room, () => { const og = JSON.parse(JSON.stringify(gs)); og.phase = 'game-over'; og.winner = null; og.winReason = _deadlock ? '雙方皆已完成準備卻無人可行動（系統死角），本場改判平手，待站長人工裁定' : ('雙方皆閒置逾 ' + idleMin + ' 分鐘，雙淘汰'); return og; }, now, { set: _vsDbl, adv: _deadlock ? 'none' : 'round' }))) continue;   // ⭐v1.81 先 CAS 寫房間：玩家剛好在讀與寫之間送出動作 ⇒ 本次不判，30 秒後的下一次掃描用新盤面重判
              await TMATCH.updateOne({ _id: m._id }, { $set: _vsDbl });
              await postSystemChat(_deadlock ? ('\u2696\ufe0f 第 ' + m.round + ' 輪 ' + (m.p1name || 'P1') + ' vs ' + (m.p2name || 'P2') + '：雙方皆已完成準備卻無人可行動（系統死角），本場暫記**平手**並保留給管理員裁定 —— 請到 admin 的「待裁定場次」處理，處理完賽程才會往下走。') : (swissPhase(ev) ? ('⏰ 本場雙方皆閒置逾 ' + idleMin + ' 分鐘，以雙敗處理（瑞士制：雙方仍可繼續比賽）。') : ('⏰ 本場雙方皆閒置逾 ' + idleMin + ' 分鐘，雙淘汰，無人晉級。')));
              // ⚠ 死角場**不推進輪次**：它還沒有結果，等站長裁定完由 resolve 那條路徑推進。
              //   （單淘汰下若照推，這兩個人會直接從賽程消失。）
              if (!_deadlock) await checkRoundAdvance(ev._id);
            }
          }
        }
        // v0.44 對局時限：官方「打完剩餘回合」制 + 平手自動判雙敗。
        //   時間到先標記、進行最後回合；打到「後攻方結束他的下一個回合」(gs.turn 前進過時間到當下值)才比獎賞。
        //   turn 只在後攻方 END_TURN +1 → 「gs.turn > timeLimitTurn」同時涵蓋官方兩情況：
        //   (a)先攻方回合喊停→先攻打完+後攻補一完整回合；(b)後攻方回合喊停→後攻打完即可。免追蹤誰先攻。
        if (ev.status === 'running') {
          const limitMin = (ev.roundLimitMin > 0 ? ev.roundLimitMin : 25);
          const playing = await TMATCH.find({ eventId: ev._id, status: 'playing', roomId: { $ne: null }, gameStartedAt: { $ne: null } }).toArray();
          // >>> v181-time-limit-chat-merge
          // ⭐server v1.81（擴容審查 P2-3）：時限一到，同一次掃描可能有幾十場同時「進行最後回合」，原本每場各發一則系統聊天，
          //   會洗掉大廳聊天（只留 800 則）。改成同一次掃描收集起來、迴圈結束後合併發送；只有一場時文字與原本逐字相同。
          const _tlAnnounceV181 = [];
          try {
          // <<< v181-time-limit-chat-merge
          for (const m of playing) {
            if (now <= m.gameStartedAt + limitMin * 60000) continue;
            // ── v6.120 降載：兩段式讀取（同 v6.119 閒置判負的做法）─────────────────────
            //   時限一到，**該輪還在打的每一場**都會走到這裡，每 30 秒各拉一份完整 gameState
            //   （log 佔約 73%）。而絕大多數 tick 只是在等「後攻方結束他的下一個回合」，
            //   判斷只需要 phase 與 turn 兩個純量。
            //   ⚠⚠ **不能**直接對下面那支 findOne 加 projection：底下三個判定分支都會
            //     `JSON.parse(JSON.stringify(gs))` 把盤面整包 `$set` 回去，殘缺盤面寫回會永久
            //     洗掉 log（回放靠它）。所以只加「輕量早退」，**過了早退就走原本一字未改的完整讀取**，
            //     真正的判定（平手/比獎賞/標記時限）全部仍由完整 doc 決定 ⇒ 零行為變更。
            //   早退條件與下面原本的 continue 條件逐字對應：
            //     (a) 房間不存在 / 無盤面 / 已 game-over → 原本就 continue
            //     (b) 已標記時限、且最後回合還沒打完 → 原本就 continue
            //   `_lt` 為 null（房間不見了）也直接 continue，等同原本 `!gs → continue`。
            const _lt = await TROOMS.findOne({ _id: m.roomId }, { projection: { 'gameState.phase': 1, 'gameState.turn': 1 } });
            const _ltgs = _lt && _lt.gameState;
            if (!_ltgs || _ltgs.phase === 'game-over') continue;
            if (m.timeLimitReached && typeof _ltgs.turn === 'number' && _ltgs.turn <= (m.timeLimitTurn || 0)) continue;
            const room = await TROOMS.findOne({ _id: m.roomId });
            const gs = room && room.gameState;
            if (!gs || gs.phase === 'game-over') continue;
            // 第一次到時限 → 標記 + 記下當下 turn，進行最後回合（不立即比、不動盤面，避免干擾雙方出招的版本 CAS）
            if (!m.timeLimitReached) {
              const turnAtCall = (typeof gs.turn === 'number') ? gs.turn : 0;
              // ⭐v1.67 這一場用哪一種判法，在宣布最後回合的這一刻記下來（之後站長切換不影響已經宣布的場次）
              const _tlvMode = await tTimeLimitVerdict();
              await TMATCH.updateOne({ _id: m._id }, { $set: { timeLimitReached: true, timeLimitTurn: turnAtCall, timeLimitCalledAt: now, timeLimitVerdict: _tlvMode } });
              // >>> v6566-room-time-limit-turn
              // ⭐v1.67（Opus 審查 P2-2）：房間頂層也記一份 ⇒ /action 用已經讀到的房間 doc 就能擋「最後回合打完後」的動作（零額外讀取）。
              //   不擋的話，後攻方結束回合到下一次掃描（最多 30 秒）之間，先攻方還能繼續出招拿下最後一張獎賞卡，推翻「未分出勝負 ⇒ 雙敗」。
              //   條件式寫入：已經 game-over 的房間不寫（只加一個頂層欄位、不碰盤面與 version）。
              try { await TROOMS.updateOne({ _id: m.roomId, 'gameState.phase': { $ne: 'game-over' } }, { $set: { timeLimitTurn: turnAtCall } }); } catch (e) { /* best-effort：沒寫到就退回 30 秒掃描 */ }
              // <<< v6566-room-time-limit-turn
              _tlAnnounceV181.push({ name: m.p1name + ' vs ' + m.p2name, mode: _tlvMode });   // ⭐v1.81 迴圈結束後合併發送
              continue;
            }
            // 最後回合尚未打完（後攻方還沒結束他的下一個回合）→ 繼續等
            if (typeof gs.turn === 'number' && gs.turn <= (m.timeLimitTurn || 0)) continue;
            // 最後回合已結束 → 依這一場記下的判法（⭐v1.67）。
            //   沒記 ⇒ 一定是 v1.67 之前就宣布最後回合的場次（v1.67 起宣布時一定會記），當時公告寫的是「依雙方剩餘獎賞卡判定」⇒ 照公告用 prizes（Opus 審查 P2-1）。
            const _tlvM = TLV_MODES.includes(m.timeLimitVerdict) ? m.timeLimitVerdict : 'prizes';
            const p0rem = ((gs.players[0] && gs.players[0].prizes) || []).length;
            const p1rem = ((gs.players[1] && gs.players[1].prizes) || []).length;
            if (_tlvM === 'double-loss' || p0rem === p1rem) {
              // 雙方皆判敗（雙方淘汰，不需管理員）。bracket 對「無 winner 場」天生支援：兩人皆不晉級、下一輪對手輪空。
              //   'double-loss'：不比獎賞卡；'prizes'：雙方剩餘獎賞卡相同才會走到這裡。
              const _dl = _tlvM === 'double-loss';
              const _vsTl = { status: 'done', winnerUid: null, winnerName: null, timeLimit: true, draw: true, endedAt: now };   // ⭐v1.81 判決同時記在房間上
              if (!(await casGameOverV181(m.roomId, room, () => { const og = JSON.parse(JSON.stringify(gs)); og.phase = 'game-over'; og.winner = null; og.winReason = _dl ? '對局時限到，最後回合結束後仍未分出勝負 → 雙方皆判敗（雙方淘汰）' : '對局時限到，最後回合結束後雙方剩餘獎賞卡相同 → 自動判雙敗（雙方淘汰）'; return og; }, now, { set: _vsTl, adv: 'advance', wUid: null, wName: null }))) continue;   // ⭐v1.81 先 CAS 寫房間：玩家剛好在讀與寫之間送出動作 ⇒ 本次不判，30 秒後的下一次掃描用新盤面重判
              await TMATCH.updateOne({ _id: m._id }, { $set: _vsTl });
              await postSystemChat((_dl ? '⏰ 對局時限到，最後回合結束後仍未分出勝負 → 雙方皆判敗' : '⏰ 對局時限到，最後回合結束後仍平手 → 自動判雙敗') + (swissPhase(ev) ? swissContinueNote(ev) : '，雙方淘汰（下一輪對手輪空）') + '。');
              await advanceOrFinish(m, null, null);
              continue;
            }
            const winSeat = (p0rem < p1rem) ? 0 : 1;
            const wUid = winSeat === 0 ? m.p1uid : m.p2uid, wName = winSeat === 0 ? m.p1name : m.p2name;
            const _vsTlw = { winnerUid: wUid, winnerName: wName, status: 'done', timeLimit: true, endedAt: now };   // ⭐v1.81 判決同時記在房間上
            if (!(await casGameOverV181(m.roomId, room, () => { const og = JSON.parse(JSON.stringify(gs)); og.phase = 'game-over'; og.winner = winSeat; og.winReason = '對局時限到（最後回合結束），依取得獎賞卡數判定（取得較多者勝）：' + wName + ' 勝'; return og; }, now, { set: _vsTlw, adv: 'advance', wUid, wName }))) continue;   // ⭐v1.81 先 CAS 寫房間：玩家剛好在讀與寫之間送出動作 ⇒ 本次不判，30 秒後的下一次掃描用新盤面重判
            await TMATCH.updateOne({ _id: m._id }, { $set: _vsTlw });
            await postSystemChat('⏰ 對局時限到（最後回合結束）：' + wName + ' 取得的獎賞卡較多（剩餘較少），獲勝。');
            await advanceOrFinish(m, wUid, wName);
          }
          // >>> v181-time-limit-chat-merge
          } finally {
            const _tlTail = (mode) => (mode === 'prizes' ? '依雙方剩餘獎賞卡判定。' : '若仍未分出勝負，雙方皆判敗。');
            for (const mode of [...new Set(_tlAnnounceV181.map((x) => x.mode))]) {
              const grp = _tlAnnounceV181.filter((x) => x.mode === mode);
              const msg = grp.length === 1
                ? ('⏰ 「' + grp[0].name + '」對局時限(' + limitMin + '分)到！進行最後回合：後攻方結束他的下一個回合後，' + _tlTail(mode))
                : ('⏰ ' + grp.length + ' 場對局時限(' + limitMin + '分)到（' + grp.slice(0, 3).map((x) => '「' + (x.name.length > 20 ? x.name.slice(0, 19) + '…' : x.name) + '」').join('、') + (grp.length > 3 ? ' 等' : '') + '）！進行最後回合：後攻方結束他的下一個回合後，' + _tlTail(mode));
              try { await postSystemChat(msg); } catch (_e) { /* best-effort 公告 */ }
            }
          }
          // <<< v181-time-limit-chat-merge
        }
    }
    // v0.58 清掉「已結束賽事底下、沒打完(非 done)的對戰」殘留。這種 pending 對戰在賽事 finished 後
    //   不再被排程器處理(listOpenEvents 排除 finished)，但會一直被監控算成「等開打」且累積成死資料。
    //   定期掃(每~5分)刪除，涵蓋所有結束路徑+自動清歷史殘留。賽事歸檔(recordTournamentArchive)在
    //   finish 當下已快照，故刪除 live TMATCH 殘留不影響歷史。
    let _lastStaleMatchSweepAt = 0;
    async function sweepFinishedEventLeftoverMatches() {
      const finished = await TEVENTS.find({ status: 'finished' }).toArray();
      if (!finished.length) return;
      const ids = finished.map((e) => e._id);
      const r = await TMATCH.deleteMany({ eventId: { $in: ids }, status: { $ne: 'done' } });
      if (r.deletedCount) console.log('[stale-match-sweep] 清掉已結束賽事殘留的未完成對戰 ' + r.deletedCount + ' 筆');
    }
    async function tournamentSchedulerTick() {
      try {
        const evs = await listOpenEvents();
        for (const ev of evs) {
          try { await _processEventTick(ev); }
          catch (e) { console.warn('[tournament] event tick failed:', ev && ev._id, e && e.message); }
        }
      } catch (e) { console.warn('[tournament] scheduler tick failed:', e && e.message); }
      // v0.57 順帶定期修剪大廳聊天（每 ~5 分鐘一次，避免無限長大拖慢 /chat）
      if (Date.now() - _lastChatPruneAt > 5 * 60000) { _lastChatPruneAt = Date.now(); try { await pruneLobbyChat(); } catch (e) { /* best-effort */ } }
      // v0.58 順帶清掉已結束賽事殘留的未完成對戰（避免一直被算成「等開打」死資料 + 累積）
      if (Date.now() - _lastStaleMatchSweepAt > 5 * 60000) { _lastStaleMatchSweepAt = Date.now(); try { await sweepFinishedEventLeftoverMatches(); } catch (e) { /* best-effort */ } }
    }
    // v0.70：重入鎖——tick 內若有 DB 慢查詢,setInterval 不等前次完成→避免兩 tick 重疊造成不同賽事並發 seed
    //   (v0.46 CAS 只防同場;並發 seed 會讓 seed 前去重的 TMATCH 判據誤判)。單一 in-flight。
    let _schedTicking = false;
    setInterval(async () => {
      // >>> v6603-season-tick
      try { await seasonService().load(); } catch(e) { console.warn('[season] 無法檢查換季排程'); }
      // <<< v6603-season-tick
      if (_schedTicking) return;
      _schedTicking = true;
      try { await tournamentSchedulerTick(); } catch (e) { /* tick 內各步驟已自帶 try/catch */ } finally { _schedTicking = false; }
    }, 30000);
    console.log('[tournament] endpoints registered: join/state/action/reset + event/register/unregister + chat + bracket/seed/match-enter + admin event/chat');
  } catch (_te) {
    console.warn('[tournament] init failed → 錦標賽停用；⚠ 休閒閒置自動判負也住在這個區塊內，會一併停用（其餘正常對戰/admin 不受影響）:', _te && _te.message);
  }
})();

// === ORACLE ADMIN PATCH END ===
// 上面這行是 oracle_admin_update.sh 用的 patch 結尾標記，請勿刪除。
// install script 會 strip 從 patch 起點 marker 到本 END marker 之間的全部內容，
// 避免歷史殘留 IIFE 堆疊。（起點 marker 名字故意不寫在這裡，避免 sanity check 誤把
// 註解內的字串提及當成第 2 個真實 marker — v0.82 修。）
