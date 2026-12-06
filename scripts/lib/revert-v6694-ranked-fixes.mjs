// v6.694 歷史守衛的精確還原，逐區塊回到 v6.693（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6695IfPresent } from './revert-v6695-ranked-settle.mjs';   // ⭐v6.695：還原鏈由新到舊，先退回 v6.694

export const V6694_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.694';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.693';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "        }\n        // ⭐v1.92 一般與積分賽自動配對互斥（積分賽佇列在後面的 v191 區塊宣告；處理請求時早已初始化）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        const cur = _cmQueue.get(me.uid);\n",
   "        }\n        const cur = _cmQueue.get(me.uid);\n"
  ],
  [
   "    }\n    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。rankedSeasons 只有幾十筆，不需要索引。 */\n    async function _rkCurrentSeason(nowMs) {\n",
   "    }\n    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。 */\n    async function _rkCurrentSeason(nowMs) {\n"
  ],
  [
   "    }\n    /** ⭐v1.92 排隊／配對用的目前賽季：30 秒快取＋同時到期合併成一次讀取（輪詢路徑不可每次讀 DB）。admin 改賽季時清掉。 */\n    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;\n    async function _rkSeasonCached(nowMs) {\n      if (nowMs - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > nowMs)) return _rkSeasonCache.season;\n      if (_rkSeasonInFlight) return _rkSeasonInFlight;\n      const gen = _rkSeasonGen;\n      // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取\n      const p = (async () => { const se = await _rkCurrentSeason(nowMs); if (gen === _rkSeasonGen) _rkSeasonCache = { at: Date.now(), season: se }; return se; })();\n      _rkSeasonInFlight = p;\n      try { return await p; } finally { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; }\n    }\n    /** ⭐v1.92 定級判準只有這一份（狀態頁、排隊、結算共用）：本季計分場數 < 定級場數。 */\n    const _rkIsPlacement = (cfg, games) => (Number(games) || 0) < cfg.placementGames;\n    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n",
   "    }\n    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n"
  ],
  [
   "      return { _id: _rkPlayerId(season._id, email), seasonId: season._id, email, rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol,\n        games: 0, wins: 0, losses: 0, peakTier: -1, peakRating: null, createdAt: nowMs, lastPlayedAt: null, ver: 0, lastMatch: null };\n    }\n",
   "      return { _id: _rkPlayerId(season._id, email), seasonId: season._id, email, rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol,\n        games: 0, wins: 0, losses: 0, peakTier: -1, peakRating: null, createdAt: nowMs, lastPlayedAt: null };\n    }\n"
  ],
  [
   "    /**\n     * ⭐v1.92 套用一場積分賽結果：可續做的記帳流程（不依賴 MongoDB 交易——正式站是否為副本集無法確認）。\n     *   ① 先確保雙方玩家資料存在（upsert，ver 從 0 起算），讀出快照。\n     *   ② 依快照算好雙方「完整的新值」（分數、場數、勝敗、每日／同組計數、最高階級），連同快照的 ver 寫進\n     *      rankedMatches（status:'pending'，以配對 id 為 _id ⇒ 同一場只會有一份計畫；撞 duplicate key 就讀回同一份計畫續做）。\n     *   ③ 逐方套用：updateOne({ _id, ver: 快照 ver }, { $set: 新值＋ver+1＋lastMatch }) —— 版本比對成功才寫，\n     *      所以重試不會重複套用，也不會拿舊快照蓋掉別場的結果；比對失敗時若 lastMatch 已是本場 ⇒ 視為已套用。\n     *      其他場先改了這位玩家（理論上不會：同一人同時只能有一場進行中）⇒ status:'conflict'，交給 admin。\n     *   ④ 雙方都套用後才把比賽標成 scored／unscored、配對標成 done。中途任何一步失敗 ⇒ 下次回報或排隊補算時從斷點續做。\n     *   回傳 { ok, already, scored, blockReason, before, after, status }。\n     */\n",
   "    /**\n     * 套用一場積分賽結果（冪等：rankedMatches 以配對 id 為 _id，重複回報只會撞 duplicate key）。\n     *   winnerIdx：0＝pairing.a 贏，1＝pairing.b 贏。scoredBlockReason：非空 ⇒ 記錄但不計分。\n     *   回傳 { ok, already, scored, a:{before,after}, b:{...} }。\n     */\n"
  ],
  [
   "    async function _rkApplyResult(pairing, winnerIdx, meta, cfg, nowMs) {\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n      if (existing) return _rkResumeMatch(existing, nowMs, true);\n      const season = await db.collection(RK_SEASON_COLL).findOne({ _id: pairing.seasonId });\n",
   "    async function _rkApplyResult(pairing, winnerIdx, meta, cfg, nowMs) {\n      const season = await db.collection(RK_SEASON_COLL).findOne({ _id: pairing.seasonId });\n"
  ],
  [
   "      const pids = emails.map((e) => _rkPlayerId(season._id, e));\n      for (let i = 0; i < 2; i++) {\n        const { _id, ...init } = _rkNewPlayer(season, emails[i], nowMs);\n        await db.collection(RK_PLAYER_COLL).updateOne({ _id }, { $setOnInsert: init }, { upsert: true });\n      }\n      const docs = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: pids } }).toArray();\n",
   "      const pids = emails.map((e) => _rkPlayerId(season._id, e));\n      const docs = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: pids } }).toArray();\n"
  ],
  [
   "      const docs = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: pids } }).toArray();\n      // 既有資料以新玩家預設為底合併；分數欄位不是有限數一律回到初始值，避免 NaN 擴散\n      const players = pids.map((id, i) => {\n",
   "      const docs = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: pids } }).toArray();\n      // 既有資料以新玩家預設為底合併；分數欄位不是有限數（例：之前只有不計分場）一律回到初始值，避免 NaN 擴散\n      const players = pids.map((id, i) => {\n"
  ],
  [
   "        const d = docs.find((x) => x._id === id);\n        const p = d ? { ...base, ...d } : base;\n        if (![p.rating, p.rd, p.vol].every(Number.isFinite)) { p.rating = RK_INIT.rating; p.rd = RK_INIT.rd; p.vol = RK_INIT.vol; }\n",
   "        const d = docs.find((x) => x._id === id);\n        if (!d) return base;\n        const p = { ...base, ...d };\n        if (![p.rating, p.rd, p.vol].every(Number.isFinite)) { p.rating = RK_INIT.rating; p.rd = RK_INIT.rd; p.vol = RK_INIT.vol; }\n"
  ],
  [
   "        if (![p.rating, p.rd, p.vol].every(Number.isFinite)) { p.rating = RK_INIT.rating; p.rd = RK_INIT.rd; p.vol = RK_INIT.vol; }\n        p._fromVer = d && Number.isInteger(d.ver) ? d.ver : null;   // null ⇒ 舊資料沒有 ver 欄位（Mongo 的 { ver: null } 也比得到「欄位不存在」）\n        return p;\n",
   "        if (![p.rating, p.rd, p.vol].every(Number.isFinite)) { p.rating = RK_INIT.rating; p.rd = RK_INIT.rd; p.vol = RK_INIT.vol; }\n        return p;\n"
  ],
  [
   "      });\n      // 當成 Mongo 欄位名 ⇒ 不可含「.」「$」\n",
   "      });\n      // 每日上限（以台北日期計）\n      // 當成 Mongo 欄位名 ⇒ 不可含「.」「$」\n"
  ],
  [
   "      }\n      // 雙方的「完整新值」（絕對值，不用 $inc ⇒ 重放也不會多加）\n      const plan = players.map((p, i) => {\n        const set = { lastPlayedAt: nowMs, lastMatch: pairing._id, ver: (p._fromVer || 0) + 1 };\n        if (scored) {\n",
   "      }\n      // 先寫比賽紀錄（冪等閘）；撞 duplicate key ⇒ 這場已經處理過\n      const matchDoc = {\n        _id: pairing._id, seasonId: season._id, roomCode: pairing.roomCode, gameId: meta.gameId || null,\n        a: emails[0], b: emails[1], winner: winnerIdx, winReason: meta.winReason || '', finalTurn: meta.finalTurn || null,\n        scored, blockReason: blockReason || null, held: meta.reviewHold === true, applied: false,\n        before, after, reportedBy: meta.reportedBy || null, createdAt: nowMs, voided: false,\n      };\n      try { await db.collection(RK_MATCH_COLL).insertOne(matchDoc); }\n      catch (e) { if (e && e.code === 11000) return { ok: true, already: true }; throw e; }\n      // 更新雙方（場數、勝敗、最高階級只在計分時變動；不計分場只記 lastPlayedAt）\n      const placementDone = (p, gamesAfter) => gamesAfter >= cfg.placementGames;\n      for (let i = 0; i < 2; i++) {\n        const p = players[i];\n        const set = { seasonId: season._id, email: emails[i], lastPlayedAt: nowMs };\n        const inc = {};\n        if (scored) {\n"
  ],
  [
   "          const gamesAfter = (p.games || 0) + 1;\n          Object.assign(set, { rating: after[i].rating, rd: after[i].rd, vol: after[i].vol, games: gamesAfter,\n            wins: (p.wins || 0) + (i === winnerIdx ? 1 : 0), losses: (p.losses || 0) + (i === winnerIdx ? 0 : 1) });\n          const sameDay = p.daily && p.daily.day === day;\n",
   "          const gamesAfter = (p.games || 0) + 1;\n          Object.assign(set, { rating: after[i].rating, rd: after[i].rd, vol: after[i].vol });\n          inc.games = 1;\n          inc[i === winnerIdx ? 'wins' : 'losses'] = 1;\n          const sameDay = p.daily && p.daily.day === day;\n"
  ],
  [
   "          set.daily = { day, n: (sameDay ? p.daily.n : 0) + 1, pairs };\n          if (!_rkIsPlacement(cfg, gamesAfter)) {\n            const t = after[i].tier;\n",
   "          set.daily = { day, n: (sameDay ? p.daily.n : 0) + 1, pairs };\n          if (placementDone(p, gamesAfter)) {\n            const t = after[i].tier;\n"
  ],
  [
   "            const t = after[i].tier;\n            set.peakTier = !Number.isInteger(p.peakTier) || t > p.peakTier ? t : p.peakTier;\n            set.peakRating = p.peakRating == null || after[i].rating > p.peakRating ? after[i].rating : p.peakRating;\n          }\n",
   "            const t = after[i].tier;\n            if (!Number.isInteger(p.peakTier) || t > p.peakTier) set.peakTier = t;\n            if (p.peakRating == null || after[i].rating > p.peakRating) set.peakRating = after[i].rating;\n          }\n"
  ],
  [
   "        }\n        return { pid: pids[i], fromVer: p._fromVer, set };\n      });\n      const matchDoc = {\n        _id: pairing._id, seasonId: season._id, roomCode: pairing.roomCode, gameId: meta.gameId || null,\n        a: emails[0], b: emails[1], winner: winnerIdx, winReason: meta.winReason || '', finalTurn: meta.finalTurn || null,\n        scored, blockReason: blockReason || null, held: meta.reviewHold === true,\n        status: 'pending', plan, appliedA: false, appliedB: false,\n        before, after, reportedBy: meta.reportedBy || null, createdAt: nowMs, voided: false,\n      };\n      try { await db.collection(RK_MATCH_COLL).insertOne(matchDoc); }\n      catch (e) {\n        if (!(e && e.code === 11000)) throw e;\n        // 另一個請求同時建好計畫 ⇒ 用那一份續做（只會套用一次）\n        const other = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n        return _rkResumeMatch(other, nowMs, true);\n      }\n",
   "        }\n        const onInsert = { createdAt: p.createdAt || nowMs };\n        // 不計分場也會建立玩家資料 ⇒ 補上初始分數欄位（計分時這些欄位在 $set，不可重複）\n        if (!scored) Object.assign(onInsert, { rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol, games: 0, wins: 0, losses: 0 });\n        if (!('peakTier' in set)) onInsert.peakTier = -1;\n        if (!('peakRating' in set)) onInsert.peakRating = null;\n        const upd = { $set: set, $setOnInsert: onInsert };\n        if (Object.keys(inc).length) upd.$inc = inc;\n        await db.collection(RK_PLAYER_COLL).updateOne({ _id: pids[i] }, upd, { upsert: true });\n      }\n"
  ],
  [
   "      }\n      return _rkResumeMatch(matchDoc, nowMs, false);\n    }\n    /** 依 rankedMatches 的計畫逐方套用（冪等、可從斷點續做）。 */\n    async function _rkResumeMatch(m, nowMs, already) {\n      if (!m) return { ok: false, error: '找不到比賽紀錄' };\n      const out = () => ({ ok: true, already, scored: !!m.scored, blockReason: m.blockReason || null, before: m.before, after: m.after, status: m.status });\n      if (m.status === 'scored' || m.status === 'unscored' || m.status === 'conflict') return out();\n      if (!Array.isArray(m.plan)) {\n        // v6.692／v6.693 的舊格式（沒有計畫）：雙方寫完才有 applied:true ⇒ 視為完成；否則無法安全續做 ⇒ conflict 交給 admin\n        const fin = m.applied === true ? (m.scored ? 'scored' : 'unscored') : 'conflict';\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: fin } });\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: fin === 'conflict' ? 'conflict' : 'done', doneAt: nowMs } });\n        m.status = fin;\n        return out();\n      }\n      for (let i = 0; i < 2; i++) {\n        const flag = i === 0 ? 'appliedA' : 'appliedB';\n        if (m[flag]) continue;\n        const pl = m.plan[i];\n        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set });\n        if (!r || !r.matchedCount) {\n          const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid }, { projection: { lastMatch: 1, ver: 1 } });\n          if (!cur || cur.lastMatch !== m._id) {\n            await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', conflictAt: nowMs } });\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', doneAt: nowMs } });\n            console.warn('[ranked] settle conflict:', m._id, pl.pid);\n            m.status = 'conflict';\n            return out();\n          }\n        }\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: true } });\n        m[flag] = true;\n      }\n      const finalStatus = m.scored ? 'scored' : 'unscored';\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: finalStatus, settledAt: nowMs } });\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: 'done', doneAt: nowMs } });\n      m.status = finalStatus;\n      return out();\n    }\n",
   "      }\n      // applied：雙方分數都寫完才標記；中途失敗的場次留 applied:false 給 admin 工具（D 版）找出來修\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: pairing._id }, { $set: { applied: true } });\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id }, { $set: { status: 'done', doneAt: nowMs } });\n      return { ok: true, already: false, scored, blockReason: blockReason || null, before, after };\n    }\n"
  ],
  [
   "      if (!room || room.status !== 'ended') return { error: '對局還沒結束' };\n      // ⭐v1.92 房間實例：房號可能被重用 ⇒ 建立時間必須是房主回報房號時記下的那一間\n      if (pairing.roomCreatedAt != null && room.createdAt !== pairing.roomCreatedAt) return { error: '房間已不是這場配對的房間', code: 'room-changed' };\n      const st = room.gameState;\n",
   "      if (!room || room.status !== 'ended') return { error: '對局還沒結束' };\n      const st = room.gameState;\n"
  ],
  [
   "      if (!s0 || !s1 || s0 === s1) return { error: '房間座位與配對不符' };\n      // 同 verifyProfileMatchWinner：兩個座位必須是不同的連線身分（Oracle 房間座位 uid，不是 Firebase uid）\n      if (!seats[0].uid || !seats[1].uid || seats[0].uid === seats[1].uid) return { error: '房間座位與配對不符' };\n",
   "      if (!s0 || !s1 || s0 === s1) return { error: '房間座位與配對不符' };\n      // 同 verifyProfileMatchWinner：兩個座位必須是不同的連線身分\n      if (!seats[0].uid || !seats[1].uid || seats[0].uid === seats[1].uid) return { error: '房間座位與配對不符' };\n"
  ],
  [
   "      if (!set.has(s0) || !set.has(s1)) return { error: '房間座位與配對不符' };\n      // ⭐v1.92 首局綁定：開局時（/api/ranked/bind）記下的對局 id 與座位 email（依座位順序）⇒ 必須是同一局、同一組座位。\n      //   座位只比 email（Firebase 驗證過）：對戰中認回座位（/api/my-room/reclaim-seat）會換成新的連線 uid，不能拿 uid 比。\n      //   email 存成陣列，不當 Mongo 欄位名（含「.」）。\n      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };\n      if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return { error: '房間座位與配對不符', code: 'seat-changed' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n",
   "      if (!set.has(s0) || !set.has(s1)) return { error: '房間座位與配對不符' };\n      // 配對已登記本局的對局 id（B 版開局時寫入）⇒ 房間裡必須是同一局\n      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n"
  ],
  [
   "      const finalTurn = Number.isInteger(st.turn) ? st.turn : null;\n      // ⭐v1.92「有沒有真的開局」看引擎的 setupDone（雙方都完成開局準備）；準備階段的回合數本來就是 1，不能用 turn 判斷。\n      //   第 2 回合以前的「無回應」判負不計分（沿用 verifyProfileMatchWinner）。\n      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true;\n      let blockReason = '';\n",
   "      const finalTurn = Number.isInteger(st.turn) ? st.turn : null;\n      // 沿用一般對戰的勝方驗證規則（verifyProfileMatchWinner）：\n      //   還沒進入第 1 回合（雙方都沒完成開局）不計分；第 2 回合以前的「無回應」判負不計分。\n      let blockReason = '';\n"
  ],
  [
   "      let blockReason = '';\n      if (!started) blockReason = 'not-started';\n      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分\n      else if (!pairing.gameId) blockReason = 'unbound';\n      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n",
   "      let blockReason = '';\n      if (finalTurn == null || finalTurn < 1) blockReason = 'not-started';\n      else if (/無回應/.test(winReason) && finalTurn < 2) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n"
  ],
  [
   "      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n    }\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n    const RK_LOBBY_GIVEUP_MS = 10 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢\n    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    async function _rkVoidPairing(p, reason, nowMs) {\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs } });\n      return { state: 'void', reason };\n    }\n    /**\n     * ⭐v1.92 唯一的結算入口（回報與排隊前補算共用）。\n     *   ⇒ { state: 'final', match } 已計分或不計分；{ state: 'void', reason } 作廢；{ state: 'playing' } 對局仍在進行（依實際活動判斷）。\n     *   DB 失敗會丟出（呼叫端回 5xx，下次從斷點續做）。\n     */\n    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      if (!p) return { state: 'void', reason: 'missing' };\n      if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };\n      if (p.status === 'conflict') return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n      if (existing) {\n        const r = await _rkResumeMatch(existing, nowMs, true);\n        if (!r.ok) throw new Error(r.error || '續做結算失敗');\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      }\n      if (p.status !== 'playing') return { state: 'final', match: null };\n      const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n      const sameRoom = !!room && (p.roomCreatedAt == null || room.createdAt === p.roomCreatedAt);\n      if (sameRoom && room.status === 'ended') {\n        const j = _rkJudgeRoom(p, room);\n        if (j.error) return _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs);\n        const r = await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: reportedBy || 'auto' }, cfg, nowMs);\n        if (!r.ok) throw new Error(r.error || '結算失敗');\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      }\n      if (!sameRoom) return _rkVoidPairing(p, 'room-gone', nowMs);\n      if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) return _rkVoidPairing(p, 'never-started', nowMs);\n      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n      if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) return _rkVoidPairing(p, 'stale', nowMs);\n      return { state: 'playing' };\n    }\n",
   "      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n    }\n"
  ],
  [
   "          if (p) me = { rating: Math.round(p.rating), games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0,\n            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null };\n",
   "          if (p) me = { rating: Math.round(p.rating), games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0,\n            placement: (p.games || 0) < cfg.placementGames, tier: (p.games || 0) < cfg.placementGames ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null };\n"
  ],
  [
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: ['playing', 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n",
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: ['playing', 'done', 'void'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n"
  ],
  [
   "        if (pairing.a.email !== email && pairing.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        const cfg = await _rkGetConfig();\n",
   "        if (pairing.a.email !== email && pairing.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        // ⭐v1.91：已作廢（平手、沒開打、房間不見）⇒ 回「不計分」，不要讓晚到的一方看到「不是積分賽房間」\n        if (pairing.status === 'void') return res.json({ rankedApi: 1, ok: true, already: true, result: _rkVoidView(pairing) });\n        if (pairing.status === 'done') {\n          const m = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n          return res.json({ rankedApi: 1, ok: true, already: true, result: m ? _rkResultView(m, email) : null });\n        }\n        const room = await db.collection('rooms').findOne({ _id: code },\n          { projection: { status: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1 } });\n        const j = _rkJudgeRoom(pairing, room);\n        if (j.error) {\n          // ⭐v1.91：房間已結束卻判不出勝負（平手、座位不符…）⇒ 這場作廢、不計分，不讓玩家卡在「還沒結算」\n          if (room && room.status === 'ended') {\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'unverifiable', doneAt: Date.now() } });\n            return res.json({ rankedApi: 1, ok: true, already: false, result: _rkVoidView({ voidReason: 'unverifiable' }) });\n          }\n          return res.status(409).json({ rankedApi: 1, error: j.error });\n        }\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        const cfg = await _rkGetConfig();\n        const st = await _rkSettlePairing(pairing, cfg, Date.now(), email);\n        if (st.state === 'playing') return res.status(409).json({ rankedApi: 1, error: '對局還沒結束' });\n        if (st.state === 'void') return res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkVoidView({ voidReason: st.reason }) });\n        const m = st.match;\n        // 雙方尚未都套用完成（不該發生：失敗會丟出）⇒ 不顯示已計分，請稍後重試\n        if (!m || (m.status !== 'scored' && m.status !== 'unscored' && m.status !== 'conflict')) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkResultView(m, email) });\n      } catch (e) {\n",
   "        const cfg = await _rkGetConfig();\n        const r = await _rkApplyResult(pairing, j.winnerIdx, { ...j, reportedBy: email }, cfg, Date.now());\n        if (!r.ok) return res.status(409).json({ rankedApi: 1, error: r.error || '無法計分' });\n        const m = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n        res.json({ rankedApi: 1, ok: true, already: !!r.already, result: m ? _rkResultView(m, email) : null });\n      } catch (e) {\n"
  ],
  [
   "    });\n    // ⭐v1.92 POST /api/ranked/bind：積分賽對局「雙方完成開局」時，雙方 client 各送一次。\n    //   伺服器讀房間確認：同一間房（建立時間）、座位是配對雙方、雙方都完成開局且已進入對戰 ⇒ 鎖定第一次正式開局的對局 id 與座位 email（依座位順序）。\n    //   之後換局（重新開局、再來一局、返回房間後重開）的結果一律不計。每場最多 2 次請求。\n    app.post('/api/ranked/bind', async (req, res) => {\n      try {\n        const id = await tournIdentity(req);\n        if (!id || id.error || !id.verified || !id.email) return res.status(401).json({ rankedApi: 1, error: '請先登入帳號' });\n        const email = _rkEmail(id.email);\n        if (!_rkRate('bind:' + email, 30, 60000)) return res.status(429).json({ rankedApi: 1, error: '操作太頻繁，請稍後再試' });\n        const code = typeof (req.body && req.body.roomCode) === 'string' ? req.body.roomCode.trim().toUpperCase().slice(0, 12) : '';\n        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        const p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });\n        if (!p) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        if (p.gameId) return res.json({ rankedApi: 1, ok: true, bound: true, gameId: p.gameId });\n        const room = await db.collection('rooms').findOne({ _id: code }, { projection: RK_ROOM_PROJ });\n        if (!room || (p.roomCreatedAt != null && room.createdAt !== p.roomCreatedAt)) return res.status(409).json({ rankedApi: 1, error: '房間已不是這場配對的房間' });\n        const st = room.gameState || {};\n        const seats = Array.isArray(room.seats) ? room.seats : [];\n        const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);\n        const okSeats = s0 && s1 && s0 !== s1 && new Set([s0, s1]).size === 2 && [s0, s1].every((e) => e === p.a.email || e === p.b.email)\n          && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;\n        if (!okSeats) return res.status(409).json({ rankedApi: 1, error: '房間座位與配對不符' });\n        // 雙方完成開局準備、而且已經進入對戰（換手牌揭示等準備階段結束）才登記\n        const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && st.phase === 'playing';\n        if (!started || typeof st.id !== 'string' || !st.id) return res.status(409).json({ rankedApi: 1, error: '對局還沒正式開始' });\n        const seatEmails = [s0, s1];\n        // 只綁第一次（gameId 仍是 null 才寫）⇒ 之後再送都不會改寫\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },\n          { $set: { gameId: st.id.slice(0, 80), seatEmails, boundAt: Date.now() } });\n        const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }, { projection: { gameId: 1 } });\n        res.json({ rankedApi: 1, ok: true, bound: !!(cur && cur.gameId), gameId: cur ? cur.gameId : null });\n      } catch (e) {\n        console.warn('[ranked] bind failed:', e && e.message);\n        res.status(500).json({ rankedApi: 1, error: '積分賽開局登記失敗' });\n      }\n    });\n    /** 作廢配對的結算畫面（不計分）。 */\n",
   "    });\n    /** 作廢配對的結算畫面（不計分）。 */\n"
  ],
  [
   "    function _rkVoidView(p) {\n      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'\n        : p.voidReason === 'game-changed' ? 'game-changed' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n",
   "    function _rkVoidView(p) {\n      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n"
  ],
  [
   "      const b = m.before && m.before[i], a = m.after && m.after[i];\n      return { gameId: m.gameId || null, scored: !!m.scored && m.status !== 'conflict', voided: !!m.voided, blockReason: m.status === 'conflict' ? 'conflict' : (m.blockReason || null), won: m.winner === i,\n        before: b ? Math.round(b.rating) : null, after: a ? Math.round(a.rating) : null,\n",
   "      const b = m.before && m.before[i], a = m.after && m.after[i];\n      return { gameId: m.gameId || null, scored: !!m.scored, voided: !!m.voided, blockReason: m.blockReason || null, won: m.winner === i,\n        before: b ? Math.round(b.rating) : null, after: a ? Math.round(a.rating) : null,\n"
  ],
  [
   "          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          return res.json({ rankedApi: 1, ok: true, id: sid });\n",
   "          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });\n          return res.json({ rankedApi: 1, ok: true, id: sid });\n"
  ],
  [
   "          await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id }, { $set: { endedEarly: true, endAt: Math.max(now, s.startAt) } });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          return res.json({ rankedApi: 1, ok: true });\n",
   "          await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id }, { $set: { endedEarly: true, endAt: Math.max(now, s.startAt) } });\n          return res.json({ rankedApi: 1, ok: true });\n"
  ],
  [
   "    //   負擔：佇列只在記憶體；查詢狀態不讀 DB。只有「加入」讀資料（設定、賽季、玩家分數、一般對戰場數、進行中配對），\n    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。\n    //   ⭐v1.92：結算一律走 A 區塊的 _rkSettlePairing；資格只算伺服器核實過的真人線上對局（見 _rqCasualGames）。\n    // ═══════════════════════════════════════════════════════════════════════════\n",
   "    //   負擔：佇列只在記憶體；查詢狀態不讀 DB。只有「加入」讀資料（設定、賽季、玩家分數、一般對戰場數、進行中配對），\n    //   以及「回報房號」讀一次房間、寫一筆配對。索引只在第一次有人加入積分賽時才建（未開啟前一個都不建）。\n    // ═══════════════════════════════════════════════════════════════════════════\n"
  ],
  [
   "    const RQ_QUEUE_MAX = 500;\n    const RQ_VERIFY_GRACE_MS = 30000;        // 建房回報的「驗證中」最多再寬限這麼久（超過視同建房逾時）\n    const RQ_ROOM_RE = /^[A-Z0-9]{4,8}$/;\n",
   "    const RQ_QUEUE_MAX = 500;\n    const RQ_STALE_PAIRING_MS = 3 * 3600 * 1000;   // 「進行中」的配對超過這麼久仍沒結算 ⇒ 作廢，不再擋玩家排隊\n    const RQ_LOBBY_GIVEUP_MS = 10 * 60 * 1000;     // 房間停在等待中超過這麼久 ⇒ 這場沒開打，作廢\n    const RQ_ROOM_RE = /^[A-Z0-9]{4,8}$/;\n"
  ],
  [
   "    }\n    /** 第一次有人加入積分賽才建 rankedPairings 的索引（集合很小，建立很快）；建好才放行依賴它的查詢，失敗下次重試。 */\n    let _rqIdxPromise = null;\n    async function _rqEnsureIndexes() {\n      if (!_rqIdxPromise) {\n        _rqIdxPromise = Promise.all([\n          db.collection(RK_PAIR_COLL).createIndex({ roomCode: 1, createdAt: -1 }),\n          db.collection(RK_PAIR_COLL).createIndex({ 'a.email': 1, status: 1 }),\n          db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),\n        ]).then(() => true, (e) => { console.warn('[ranked] pairing index failed:', e && e.message); _rqIdxPromise = null; return false; });\n      }\n      return _rqIdxPromise;\n    }\n",
   "    }\n    /** 第一次有人加入積分賽才建索引（best-effort、只建一次）。 */\n    let _rqIdxStarted = false;\n    function _rqEnsureIndexes() {\n      if (_rqIdxStarted) return;\n      _rqIdxStarted = true;\n      try {\n        db.collection(RK_PAIR_COLL).createIndex({ roomCode: 1, createdAt: -1 }).catch(() => {});\n        db.collection(RK_PAIR_COLL).createIndex({ 'a.email': 1, status: 1 }).catch(() => {});\n        db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }).catch(() => {});\n      } catch (e) { _rqIdxStarted = false; }\n    }\n"
  ],
  [
   "    }\n    /**\n     * ⭐v1.92 一般對戰場數：只算「伺服器核實過終局」的真人線上對局。\n     *   核實＝/api/match-result 的 verifyProfileMatchWinner 通過（v6.660 起）：房間 status ended、game-over、\n     *   對局 id 與紀錄 _id 相同（＝以對局 id 去重，雙方回報是同一筆）、兩個座位是不同連線身分、勝方以自己的登入憑證回報、\n     *   第 1 回合以後、第 2 回合前「無回應」不算。紀錄的 p1／p2 email 由伺服器從房間座位補上（不是回報者自填）⇒ 同一場雙方都算到。\n     *   不算：單機／AI（mode 不是 online 或 vsAI）、未核實的統計戰報、積分賽房的對局（以配對綁定的對局 id 排除）。\n     *   ⚠ 只「檢查」索引、不建立：matchRecords 很大，partial 索引由 admin 在離峰時手動建立（/api/admin/ranked/indexes）。\n     *     建立中（buildUUID）、隱藏、形狀不符的都不算；查詢一律用索引名稱 hint，hint 失敗回「尚未就緒」，絕不退回無 hint 查詢。\n     */\n    const RQ_ELIG_IDX = [\n      { name: 'rk_elig_p1', key: { 'p1.email': 1, profileVerifiedWinner: 1 } },\n      { name: 'rk_elig_p2', key: { 'p2.email': 1, profileVerifiedWinner: 1 } },\n    ];\n    const RQ_ELIG_PARTIAL = { profileVerifiedWinner: { $exists: true } };\n    let _rqCasualIdx = { at: 0, ok: false }, _rqCasualIdxInFlight = null;\n    function _rqEligIdxOk(idx) {\n      return RQ_ELIG_IDX.every((want) => (idx || []).some((x) => x && x.name === want.name && !x.hidden && !x.buildUUID\n        && JSON.stringify(x.key) === JSON.stringify(want.key)\n        && x.partialFilterExpression && JSON.stringify(x.partialFilterExpression) === JSON.stringify(RQ_ELIG_PARTIAL)));\n    }\n    async function _rqCasualIndexReady(force) {\n      const now = Date.now();\n",
   "    }\n    /** 一般對戰場數（真人線上、打到第 2 回合以上）：只用 v6.659 的 email 稀疏索引；索引不在 ⇒ 回 null（不做全表掃描）。 */\n    //   ⚠ 這裡只「檢查」不「建立」：matchRecords 很大，建索引要由 admin 在離峰時手動觸發（/api/admin/ranked/indexes）。\n    //     建立中（帶 buildUUID）或隱藏的索引不算；查詢用 hint 指定那一支索引，絕不讓 planner 改走全表掃描。\n    let _rqCasualIdx = { at: 0, keys: null };\n    async function _rqCasualIndexKeys(force) {\n      const now = Date.now();\n"
  ],
  [
   "      const now = Date.now();\n      if (!force && now - _rqCasualIdx.at < (_rqCasualIdx.ok ? 3600000 : 10000)) return _rqCasualIdx.ok;\n      if (!force && _rqCasualIdxInFlight) return _rqCasualIdxInFlight;\n      const p = (async () => {\n        let ok = false;\n        try { ok = _rqEligIdxOk(await db.collection('matchRecords').indexes()); } catch (e) { ok = false; }\n        _rqCasualIdx = { at: Date.now(), ok };\n        return ok;\n      })();\n      if (!force) _rqCasualIdxInFlight = p;\n      try { return await p; } finally { if (_rqCasualIdxInFlight === p) _rqCasualIdxInFlight = null; }\n    }\n",
   "      const now = Date.now();\n      if (!force && now - _rqCasualIdx.at < (_rqCasualIdx.keys ? 3600000 : 10000)) return _rqCasualIdx.keys;\n      let keys = null;\n      try {\n        const idx = await db.collection('matchRecords').indexes();\n        const pick = (f) => { const i = (idx || []).find((x) => x && x.key && x.name && Object.keys(x.key)[0] === f && !x.hidden && !x.buildUUID); return i ? i.name : null; };\n        const k1 = pick('p1.email'), k2 = pick('p2.email');\n        keys = k1 && k2 ? { p1: k1, p2: k2 } : null;\n      } catch (e) { keys = null; }\n      _rqCasualIdx = { at: now, keys };\n      return keys;\n    }\n"
  ],
  [
   "      if (need <= 0) return 0;\n      if (!(await _rqCasualIndexReady())) return null;\n      // 積分賽房的對局不算（這個人最近 200 場積分賽配對綁定的對局 id；走 a.email／b.email 索引）\n      const mine = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': email }, { 'b.email': email }] }, { projection: { gameId: 1 } })\n        .sort({ createdAt: -1 }).limit(200).toArray();\n      const rankedIds = mine.map((x) => x.gameId).filter((x) => typeof x === 'string' && x);\n      const base = { ...RQ_ELIG_PARTIAL, mode: 'online', vsAI: { $ne: true }, ...(rankedIds.length ? { _id: { $nin: rankedIds } } : {}) };\n      try {\n",
   "      if (need <= 0) return 0;\n      const keys = await _rqCasualIndexKeys();\n      if (!keys) return null;\n      // 只算真的打過的線上對局：有房號（排除單機 AI）且打到第 2 回合以上（排除開局就離開／沒進場）\n      const base = { roomCode: { $type: 'string', $ne: '' }, finalTurn: { $gte: 2 } };\n      try {\n"
  ],
  [
   "        const [n1, n2] = await Promise.all([\n          db.collection('matchRecords').countDocuments({ ...base, 'p1.email': email }, { limit: need, maxTimeMS: 3000, hint: RQ_ELIG_IDX[0].name }),\n          db.collection('matchRecords').countDocuments({ ...base, 'p2.email': email }, { limit: need, maxTimeMS: 3000, hint: RQ_ELIG_IDX[1].name }),\n        ]);\n",
   "        const [n1, n2] = await Promise.all([\n          db.collection('matchRecords').countDocuments({ ...base, 'p1.email': email }, { limit: need, maxTimeMS: 3000, hint: keys.p1 }),\n          db.collection('matchRecords').countDocuments({ ...base, 'p2.email': email }, { limit: need, maxTimeMS: 3000, hint: keys.p2 }),\n        ]);\n"
  ],
  [
   "      } catch (e) {\n        // 索引被刪、改名或還在建（hint 失敗）⇒ 清掉快取，回「尚未就緒」；絕不改成不帶 hint 重查\n        _rqCasualIdx.at = 0;\n",
   "      } catch (e) {\n        // 索引還沒建好、被刪掉或改名（hint 失敗）⇒ 清掉快取，回「尚未就緒」；絕不改成不帶 hint 重查\n        _rqCasualIdx.at = 0;\n"
  ],
  [
   "    }\n    // admin：查看／建立資格檢查要用的 matchRecords partial 索引（只收已核實的對局，體積很小；建立請在離峰時按）\n    app.get('/api/admin/ranked/indexes', async (req, res) => {\n",
   "    }\n    // admin：查看／建立資格檢查要用的 matchRecords 索引（建立請在離峰時按；索引沿用 v6.659 的形狀）\n    app.get('/api/admin/ranked/indexes', async (req, res) => {\n"
  ],
  [
   "        if (!(await _rkAdmin(req, res))) return;\n        const ready = await _rqCasualIndexReady(true);\n        res.json({ rankedApi: 1, ok: true, ready, building: _rqIdxBuilding });\n      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取索引狀態失敗' }); }\n",
   "        if (!(await _rkAdmin(req, res))) return;\n        const keys = await _rqCasualIndexKeys(true);\n        res.json({ rankedApi: 1, ok: true, ready: !!keys });\n      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取索引狀態失敗' }); }\n"
  ],
  [
   "        // 背景建立（不等它完成），兩支都結束才解鎖；完成後 GET 會回 ready\n        Promise.allSettled(RQ_ELIG_IDX.map((x) => db.collection('matchRecords').createIndex(x.key, { name: x.name, partialFilterExpression: RQ_ELIG_PARTIAL }))).then((rs) => { for (const r of rs) if (r.status === 'rejected') console.warn('[ranked] index build failed:', r.reason && r.reason.message); })\n          .finally(() => { _rqIdxBuilding = false; _rqCasualIdx.at = 0; });\n",
   "        // 背景建立（不等它完成），兩支都結束才解鎖；完成後 GET 會回 ready\n        Promise.allSettled([\n          db.collection('matchRecords').createIndex({ 'p1.email': 1, winner: 1 }, { sparse: true }),\n          db.collection('matchRecords').createIndex({ 'p2.email': 1, winner: 1 }, { sparse: true }),\n        ]).then((rs) => { for (const r of rs) if (r.status === 'rejected') console.warn('[ranked] index build failed:', r.reason && r.reason.message); })\n          .finally(() => { _rqIdxBuilding = false; _rqCasualIdx.at = 0; });\n"
  ],
  [
   "    });\n    function _rqRange(cfg, e, now) {\n",
   "    });\n    /**\n     * 結算或作廢一筆「進行中」的配對（加入時遇到舊配對、或回報時共用）。\n     *   房間結束 ⇒ 依房間計分；房間不見了／停在等待中太久／配對太舊 ⇒ 作廢（不計分）。\n     *   回傳 { settled: true }（已不再擋排隊）或 { settled: false }（對局還在進行）。\n     */\n    async function _rqSettlePairing(p, cfg, now) {\n      if (!p || p.status !== 'playing') return { settled: true };\n      let room = null;\n      try {\n        room = await db.collection('rooms').findOne({ _id: p.roomCode },\n          { projection: { status: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1 } });\n      } catch (e) { return { settled: false }; }\n      if (room && room.status === 'ended') {\n        const j = _rkJudgeRoom(p, room);\n        if (!j.error) { await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: 'auto' }, cfg, now); return { settled: true }; }\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'unverifiable', doneAt: now } });\n        return { settled: true };\n      }\n      const tooOld = now - (p.createdAt || 0) > RQ_STALE_PAIRING_MS;\n      const neverStarted = (!room || room.status === 'lobby') && now - (p.createdAt || 0) > RQ_LOBBY_GIVEUP_MS;\n      if (!room || tooOld || neverStarted) {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: !room ? 'room-gone' : tooOld ? 'stale' : 'never-started', doneAt: now } });\n        return { settled: true };\n      }\n      return { settled: false };\n    }\n    function _rqRange(cfg, e, now) {\n"
  ],
  [
   "    }\n    /** ⭐v1.92 排隊中的人還能不能被配：仍看得到積分賽、在開放時段、還是同一個賽季（停用、時段結束、換季後不再新配）。 */\n    function _rqStillEligible(cfg, season, e, now) {\n      return _rkVisibleFor(cfg, e.email) && _rkWindowState(cfg, now).open && !!season && season._id === e.seasonId && season.endAt > now;\n    }\n    function _rqSweep(now) {\n",
   "    }\n    function _rqSweep(now) {\n"
  ],
  [
   "      for (const [mid, m] of _rqMatches) {\n        if (m.phase === 'verifying' && now > m.deadline + RQ_VERIFY_GRACE_MS) m.phase = 'create';   // 驗證卡住 ⇒ 交給下面的建房逾時\n        if (m.phase === 'accept' && now > m.deadline) {\n",
   "      for (const [mid, m] of _rqMatches) {\n        if (m.phase === 'accept' && now > m.deadline) {\n"
  ],
  [
   "    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n    //   成本：沒有新加入時每秒最多跑一次；有人加入（dirty）時當下跑一次。佇列上限 500 ⇒ 每次最壞約 25 萬次記憶體比較。\n    function _rqTryPair(cfg, now, force, season) {\n      if (!force && !_rqPairDirty && now - _rqPairAt < 1000) return;\n",
   "    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n    function _rqTryPair(cfg, now, force) {\n      if (!force && !_rqPairDirty && now - _rqPairAt < 1000) return;\n"
  ],
  [
   "      _rqPairDirty = false; _rqPairAt = now;\n      const waiting = [..._rqQueue.values()].filter((e) => !_rqByUid.has(e.uid) && _rqStillEligible(cfg, season, e, now)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n",
   "      _rqPairDirty = false; _rqPairAt = now;\n      const waiting = [..._rqQueue.values()].filter((e) => !_rqByUid.has(e.uid)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n"
  ],
  [
   "        const oppInfo = { opponentNick: opp.nick };\n        const oppPlacement = _rkIsPlacement(cfg, opp.games);\n        if (cfg && cfg.showOppTier) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n",
   "        const oppInfo = { opponentNick: opp.nick };\n        if (cfg && cfg.showOppTier) oppInfo.opponentTier = opp.placement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating) oppInfo.opponentRating = opp.placement ? null : Math.round(opp.rating);\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n"
  ],
  [
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        const season = await _rkSeasonCached(now);\n        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n",
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        _rqEnsureIndexes();\n        const season = await _rkCurrentSeason(now);\n        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n"
  ],
  [
   "        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n",
   "        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n"
  ],
  [
   "        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: 'playing' }, { 'b.email': me.email, status: 'playing' }] }).limit(3).toArray();\n        for (const ap of act) {\n          const st = await _rkSettlePairing(ap, cfg, now, 'auto');\n          if (st.state === 'playing') return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + ap.roomCode + '）');\n        }\n        // 結算完才讀分數與場數（補算後的最新值）\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n",
   "        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n"
  ],
  [
   "        if (played < cfg.minCasualGames) return _rqErr(res, 403, 'ranked-eligibility', '參加積分賽前，需要先完成 ' + cfg.minCasualGames + ' 場一般線上對戰（目前 ' + played + ' 場）');\n        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：\n        //   途中按了取消、另一個分頁已經排進去或配到、一般自動配對中、時段或設定已變\n        const cfg2 = await _rkGetConfig();\n        const now2 = Date.now();\n        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        if (!_rkVisibleFor(cfg2, me.email) || !_rkWindowState(cfg2, now2).open) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n",
   "        if (played < cfg.minCasualGames) return _rqErr(res, 403, 'ranked-eligibility', '參加積分賽前，需要先完成 ' + cfg.minCasualGames + ' 場一般線上對戰（目前 ' + played + ' 場）');\n        // 有尚未結算的積分賽對局 ⇒ 先結算（房間已結束就計分；沒開打／太舊就作廢）；仍在進行 ⇒ 不能排\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: 'playing' }, { 'b.email': me.email, status: 'playing' }] }).limit(3).toArray();\n        for (const ap of act) {\n          const s = await _rqSettlePairing(ap, cfg, now);\n          if (!s.settled) return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + ap.roomCode + '）');\n        }\n        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg, now));   // 讀資料途中按了取消\n        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n"
  ],
  [
   "        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n        _rqQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id });\n        _rqPairDirty = true;\n",
   "        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n        const placement = !p || (p.games || 0) < cfg.placementGames;\n        _rqQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now, lastSeen: now, rating, placement, ip: _rqIp(req), seasonId: season._id });\n        _rqPairDirty = true;\n"
  ],
  [
   "        _rqPairDirty = true;\n        _rqTryPair(cfg2, now2, false, season);   // dirty ⇒ 當下跑一次\n        res.json(_rqView(me.uid, cfg2, now2));\n      } catch (e) { console.warn('[ranked] join failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '加入積分賽失敗'); }\n",
   "        _rqPairDirty = true;\n        _rqTryPair(cfg, now, true);\n        res.json(_rqView(me.uid, cfg, now));\n      } catch (e) { console.warn('[ranked] join failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '加入積分賽失敗'); }\n"
  ],
  [
   "        _rqSweep(now);\n        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n        const season = await _rkSeasonCached(now);\n        if (e && !_rqByUid.has(me.uid) && !_rqStillEligible(cfg, season, e, now)) {\n          _rqDropUser(me.uid, !_rkWindowState(cfg, now).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now);\n        }\n        _rqTryPair(cfg, now, false, season);\n        res.json(_rqView(me.uid, cfg, now));\n",
   "        _rqSweep(now);\n        // 開放時段結束 ⇒ 還在搜尋的人移出（已配到的照常完成）\n        if (e && !_rqByUid.has(me.uid) && !_rkWindowState(cfg, now).open) _rqDropUser(me.uid, '積分賽開放時段已結束', now);\n        _rqTryPair(cfg, now);\n        res.json(_rqView(me.uid, cfg, now));\n"
  ],
  [
   "        const e = _rqQueue.get(me.uid); if (e) e.lastSeen = now;\n        // ⭐v1.92 停用、時段結束或換季的瞬間 ⇒ 還沒開房的配對直接取消（不產生新的正式配對）\n        const _se = await _rkSeasonCached(now);\n        if (m.phase !== 'accept') return res.json(_rqView(me.uid, cfg, now));   // 讀賽季期間狀態變了\n        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n          m.phase = 'cancelled'; m.doneAt = now;\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.json(_rqView(me.uid, cfg, now));\n        }\n        if (body.accept === true) {\n",
   "        const e = _rqQueue.get(me.uid); if (e) e.lastSeen = now;\n        if (body.accept === true) {\n"
  ],
  [
   "        }\n        _rqTryPair(cfg, now, false, await _rkSeasonCached(now));\n        res.json(_rqView(me.uid, cfg, now));\n",
   "        }\n        _rqTryPair(cfg, now);\n        res.json(_rqView(me.uid, cfg, now));\n"
  ],
  [
   "        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase\n        const _se = await _rkSeasonCached(now);\n        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n",
   "        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n"
  ],
  [
   "        let _room = null;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n",
   "        let _room = null;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n"
  ],
  [
   "        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        {\n          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（賽季已在標記前讀好，這裡沒有 await）\n          if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n            m.phase = 'cancelled'; m.doneAt = now;\n            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n          }\n        }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n",
   "        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n"
  ],
  [
   "        const sameIp = !!(m.a.ip && m.a.ip !== 'unknown' && m.a.ip === m.b.ip);\n        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時由 /api/ranked/bind 鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt != null ? _room.createdAt : null,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n          a: { email: m.a.email, rating: m.a.rating }, b: { email: m.b.email, rating: m.b.rating }, sameIp };\n",
   "        const sameIp = !!(m.a.ip && m.a.ip !== 'unknown' && m.a.ip === m.b.ip);\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, status: 'playing', createdAt: now,\n          a: { email: m.a.email, rating: m.a.rating }, b: { email: m.b.email, rating: m.b.rating }, sameIp };\n"
  ]
 ],
 "src/lib/ranked/ranked-api.ts": [
  [
   "\n/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */\nexport async function rankedBind(roomCode: string): Promise<boolean> {\n  const r = await call('POST', '/api/ranked/bind', { roomCode });\n  return r.ok && !!(r.data && r.data.bound);\n}\n\n/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */\n",
   "\n/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */\n"
  ],
  [
   "  'abandoned': '對局沒有正常結束',\n  'game-changed': '不是配對時的那一局',\n  'conflict': '結算異常，已交由管理員處理',\n  'unbound': '開局沒有完成登記',\n};\n",
   "  'abandoned': '對局沒有正常結束',\n};\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.694';\n",
   " */\nexport const VERSION = '6.693';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（只在隱藏網址 ?ranked=1 才發請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n",
   "  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（只在隱藏網址 ?ranked=1 才發請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n"
  ],
  [
   "    void rankedStatus().then((st) => { rkStatus = st; });\n  });\n  // ⭐v6.694 積分賽房的對局「雙方都完成開局」⇒ 登記一次（伺服器鎖定第一次正式開局的對局，之後換局不計分）\n  let rkBoundFor = '';\n  $effect(() => {\n    const g = game as any;\n    if (!rkRoomCode || roomCode !== rkRoomCode || !g || rkBoundFor === rkRoomCode) return;\n    const sd = g.setupDone;\n    if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return;\n    rkBoundFor = rkRoomCode;\n    const code = rkRoomCode;\n    // 沒登記成功的對局不計分 ⇒ 對戰中每 5 秒重試，最多 10 次（房間狀態可能比本機晚一點寫進伺服器）\n    void (async () => {\n      for (let i = 0; i < 10; i++) {\n        if (await rankedBind(code)) return;\n        if (rkRoomCode !== code || (game as any)?.phase === 'game-over') return;\n        await new Promise((res) => setTimeout(res, 5000));\n      }\n    })();\n  });\n",
   "    void rankedStatus().then((st) => { rkStatus = st; });\n  });\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.694\n",
   "6.693\n"
  ]
 ]
};

export function revertV6694IfPresent(path, source) {
  let text = revertV6695IfPresent(path, normEol(String(source)));
  const pairs = V6694_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6694 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
