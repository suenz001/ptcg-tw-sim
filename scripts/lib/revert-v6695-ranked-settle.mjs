// v6.695 歷史守衛的精確還原，逐區塊回到 v6.694（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6696IfPresent } from './revert-v6696-ranked-no-casual-min.mjs';   // ⭐v6.696：還原鏈由新到舊，先退回 v6.695

export const V6695_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.695';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.694';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "        // <<< v159-first-seat\n        // >>> v193-ranked-record-mark\n        // ⭐v1.93 積分賽房的對局標成 ranked（一般對戰資格不算）。判準：房號在記憶體的積分賽房名單上（v190 區塊的 _rkIsRankedRoom，\n        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。\n        //   不採信玩家端旗標（一方偽造會讓對手的一般場數也少算）。重啟後名單還沒載入時寫進來的紀錄，由結算時依對局 id 補標，\n        //   資格查詢另以配對記下的對局 id 排除。一般對局的紀錄一個欄位都不多。\n        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n        if (doc.mode === 'online' && doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode)) doc.ranked = true;\n        // <<< v193-ranked-record-mark\n        let verifiedWin = null;\n",
   "        // <<< v159-first-seat\n        let verifiedWin = null;\n"
  ],
  [
   "        }\n        // >>> v193-ranked-record-mark-write\n        // ⭐v1.93 紀錄可能已由對手先寫入（$setOnInsert 不會再寫）⇒ ranked 走 $set（同一欄位不可同時出現在兩邊）\n        if (doc.ranked === true) { delete doc.ranked; write.$set = { ...(write.$set || {}), ranked: true }; }\n        // <<< v193-ranked-record-mark-write\n        // upsert — 已存在的 matchId 不會 dup（同場 game-over 多次觸發保護）\n",
   "        }\n        // upsert — 已存在的 matchId 不會 dup（同場 game-over 多次觸發保護）\n"
  ],
  [
   "        if ((_cmLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_cmView(me.uid, now));   // 等封鎖名單時已經取消 ⇒ 不放回佇列\n        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur ? cur.joinedAt : now, lastSeen: now, blocked });\n",
   "        if ((_cmLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_cmView(me.uid, now));   // 等封鎖名單時已經取消 ⇒ 不放回佇列\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur ? cur.joinedAt : now, lastSeen: now, blocked });\n"
  ],
  [
   "          { sort: { startAt: -1 } });\n      } catch (e) { return undefined; }   // ⭐v1.93 讀取失敗 ≠ 沒有賽季：不寫快取，呼叫端不據此移出排隊的人\n    }\n",
   "          { sort: { startAt: -1 } });\n      } catch (e) { return null; }\n    }\n"
  ],
  [
   "    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;\n    /** ⭐v1.93 賽季在「這個時刻」是否仍有效（快取或合併中的讀取可能是截止前讀到的）。 */\n    const _rkSeasonLive = (se, t) => (se && se.startAt <= t && se.endAt > t && se.endedEarly !== true ? se : null);\n    async function _rkSeasonCached(nowMs) {\n",
   "    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;\n    async function _rkSeasonCached(nowMs) {\n"
  ],
  [
   "    async function _rkSeasonCached(nowMs) {\n      // ⭐v1.93 ①回傳前一律用回傳當下的時間重驗（跨過截止時間的舊值不交給呼叫端）\n      //   ②等待期間 admin 改了賽季（_rkSeasonGen 變了）⇒ 這次的值作廢、重讀一次；仍在變動 ⇒ 回 null（呼叫端當成沒有賽季，稍後再試）\n      for (let k = 0; k < 2; k++) {\n        const gen = _rkSeasonGen;\n        const t0 = Date.now();\n        let se;\n        if (t0 - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > t0)) se = _rkSeasonCache.season;\n        else {\n          if (!_rkSeasonInFlight) {\n            // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取\n            const p = (async () => { const x = await _rkCurrentSeason(Date.now()); if (x !== undefined && gen === _rkSeasonGen) _rkSeasonCache = { at: Date.now(), season: x }; return x; })();\n            _rkSeasonInFlight = p;\n            p.then(() => { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; }, () => { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; });\n          }\n          se = await _rkSeasonInFlight;\n        }\n        if (gen === _rkSeasonGen) return se === undefined ? undefined : _rkSeasonLive(se, Date.now());\n      }\n      return null;\n    }\n",
   "    async function _rkSeasonCached(nowMs) {\n      if (nowMs - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > nowMs)) return _rkSeasonCache.season;\n      if (_rkSeasonInFlight) return _rkSeasonInFlight;\n      const gen = _rkSeasonGen;\n      // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取\n      const p = (async () => { const se = await _rkCurrentSeason(nowMs); if (gen === _rkSeasonGen) _rkSeasonCache = { at: Date.now(), season: se }; return se; })();\n      _rkSeasonInFlight = p;\n      try { return await p; } finally { if (_rkSeasonInFlight === p) _rkSeasonInFlight = null; }\n    }\n"
  ],
  [
   "    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n    /** 同組對手每日計數的鍵（當成 Mongo 欄位名 ⇒ 不可含「.」「$」）。⭐v1.93 抽成一份，admin 處置衝突共用。 */\n    const _rkPairKey = (emails) => [...emails].sort().join('|').replace(/%/g, '%25').replace(/\\./g, '%2E').replace(/\\$/g, '%24');\n    /** 台北日期字串 YYYY-MM-DD（每日上限用；resetHour 點之前算前一天）。 */\n",
   "    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n    /** 台北日期字串 YYYY-MM-DD（每日上限用；resetHour 點之前算前一天）。 */\n"
  ],
  [
   "      });\n      const pairKey = _rkPairKey(emails);\n      const _rkDayN = (p) => (p.daily && p.daily.day === day ? p.daily.n : 0);\n",
   "      });\n      // 當成 Mongo 欄位名 ⇒ 不可含「.」「$」\n      const pairKey = [...emails].sort().join('|').replace(/%/g, '%25').replace(/\\./g, '%2E').replace(/\\$/g, '%24');\n      const _rkDayN = (p) => (p.daily && p.daily.day === day ? p.daily.n : 0);\n"
  ],
  [
   "        }\n        // ⭐v1.93 prev：套用前的快照（admin 處置衝突時用來精確退回；其他欄位一律以增量處理）\n        const prev = { rating: p.rating, rd: p.rd, vol: p.vol, games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0,\n          peakTier: Number.isInteger(p.peakTier) ? p.peakTier : -1, peakRating: p.peakRating == null ? null : p.peakRating };\n        return { pid: pids[i], fromVer: p._fromVer, set, prev };\n      });\n",
   "        }\n        return { pid: pids[i], fromVer: p._fromVer, set };\n      });\n"
  ],
  [
   "    }\n    const RK_MATCH_FINAL = ['scored', 'unscored', 'conflict', 'reverted', 'released'];\n    /** 這場兩位玩家的 rankedPlayers _id（新格式取計畫；舊格式由賽季＋email 推）。 */\n    const _rkMatchPids = (m) => (Array.isArray(m.plan) ? m.plan.map((x) => x.pid) : [_rkPlayerId(m.seasonId, m.a), _rkPlayerId(m.seasonId, m.b)]);\n    /** ⭐v1.93 對局紀錄標成積分賽（一般對戰資格不算）：以對局 id（matchRecords 的 _id，有索引）標記；紀錄還沒寫進來就不動（由 /api/match-result 依房號標）。 */\n    async function _rkMarkRecord(gameId) {\n      if (typeof gameId !== 'string' || !gameId) return false;\n      const r = await db.collection('matchRecords').updateOne({ _id: gameId }, { $set: { ranked: true } });\n      return !!(r && r.matchedCount);\n    }\n    /**\n     * ⭐v1.93 比賽已到終態 ⇒ 補齊其餘終態（全部冪等，任何一步失敗都可以重來）：\n     *   ・衝突：雙方玩家資料加上「保留」標記（處置完成前不能排下一場、不上公開榜）＋配對標 conflict。\n     *   ・已計分／不計分：配對標 done。\n     *   ・對局紀錄標成積分賽（只成功一次後就記在比賽上，之後不再寫）。\n     */\n    async function _rkSealMatch(m, nowMs) {\n      if (m.status === 'conflict') {\n        for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });\n        // ⭐ 補標期間 admin 可能已經處置完（解除了保留）⇒ 重讀；已不是 conflict 就把剛補的保留撤掉（不留下永久保留）\n        const now = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id }, { projection: { status: 1, resolveAction: 1 } });\n        if (now && now.status !== 'conflict') { Object.assign(m, now); return _rkSealMatch(m, nowMs); }\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: 'playing' }, { $set: { status: 'conflict', doneAt: nowMs } });\n      } else {\n        // 已計分／不計分 ⇒ done；admin 撤銷或只解除保留 ⇒ void。配對可能停在 playing 或 conflict（處置中途中斷）。\n        const fin = (m.status === 'reverted' || m.status === 'released')\n          ? { status: 'void', voidReason: m.status === 'reverted' ? 'admin-reverted' : 'admin-released', doneAt: nowMs }\n          : { status: 'done', doneAt: nowMs };\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: ['playing', 'conflict'] } }, { $set: fin });\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id } });\n      }\n      if (m.gameId && m.recMarked !== true && (await _rkMarkRecord(m.gameId))) {\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { recMarked: true } });\n        m.recMarked = true;\n      }\n    }\n    /** 衝突：先在雙方資料標「保留」，再寫比賽終態，最後補配對（中途失敗時，重試會從終態分支補齊）。 */\n    async function _rkMarkConflict(m, side, nowMs) {\n      m.status = 'conflict';\n      for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });\n      console.warn('[ranked] settle conflict:', m._id, side);\n      await _rkSealMatch(m, nowMs);\n    }\n    /** 依 rankedMatches 的計畫逐方套用（冪等、可從斷點續做）。 */\n",
   "    }\n    /** 依 rankedMatches 的計畫逐方套用（冪等、可從斷點續做）。 */\n"
  ],
  [
   "      const out = () => ({ ok: true, already, scored: !!m.scored, blockReason: m.blockReason || null, before: m.before, after: m.after, status: m.status });\n      // ⭐v1.93 終態也要補齊配對終態（上一次可能在寫配對前中斷）\n      if (RK_MATCH_FINAL.includes(m.status)) { await _rkSealMatch(m, nowMs); return out(); }\n      if (!Array.isArray(m.plan)) {\n",
   "      const out = () => ({ ok: true, already, scored: !!m.scored, blockReason: m.blockReason || null, before: m.before, after: m.after, status: m.status });\n      if (m.status === 'scored' || m.status === 'unscored' || m.status === 'conflict') return out();\n      if (!Array.isArray(m.plan)) {\n"
  ],
  [
   "        // v6.692／v6.693 的舊格式（沒有計畫）：雙方寫完才有 applied:true ⇒ 視為完成；否則無法安全續做 ⇒ conflict 交給 admin\n        if (m.applied === true) {\n          m.status = m.scored ? 'scored' : 'unscored';\n          await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: m.status } });\n          await _rkSealMatch(m, nowMs);\n        } else await _rkMarkConflict(m, -1, nowMs);\n        return out();\n",
   "        // v6.692／v6.693 的舊格式（沒有計畫）：雙方寫完才有 applied:true ⇒ 視為完成；否則無法安全續做 ⇒ conflict 交給 admin\n        const fin = m.applied === true ? (m.scored ? 'scored' : 'unscored') : 'conflict';\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: fin } });\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: fin === 'conflict' ? 'conflict' : 'done', doneAt: nowMs } });\n        m.status = fin;\n        return out();\n"
  ],
  [
   "          if (!cur || cur.lastMatch !== m._id) {\n            // ⭐v1.93 可能是另一個請求（回報與補算同時）已經把這場套用完：重讀比賽，以最新狀態為準\n            const fresh = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id });\n            if (fresh && (fresh[flag] === true || RK_MATCH_FINAL.includes(fresh.status))) {\n              Object.assign(m, fresh);\n              if (RK_MATCH_FINAL.includes(m.status)) { await _rkSealMatch(m, nowMs); return out(); }\n              continue;\n            }\n            await _rkMarkConflict(m, i, nowMs);\n            return out();\n",
   "          if (!cur || cur.lastMatch !== m._id) {\n            await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', conflictAt: nowMs } });\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', doneAt: nowMs } });\n            console.warn('[ranked] settle conflict:', m._id, pl.pid);\n            m.status = 'conflict';\n            return out();\n"
  ],
  [
   "      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: finalStatus, settledAt: nowMs } });\n      m.status = finalStatus;\n",
   "      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: finalStatus, settledAt: nowMs } });\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id }, { $set: { status: 'done', doneAt: nowMs } });\n      m.status = finalStatus;\n"
  ],
  [
   "      m.status = finalStatus;\n      await _rkSealMatch(m, nowMs);\n      return out();\n",
   "      m.status = finalStatus;\n      return out();\n"
  ],
  [
   "    }\n    /**\n     * ⭐v1.93 admin 處置衝突：finish＝把沒套用的一方補上；revert＝把已套用的一方退回。\n     *   一律以「這場的增量」套在玩家目前的值上（中間若有別場已完成，保留那些結果）；\n     *   玩家資料自這場之後沒有變動（ver 剛好接得上）時，rd／vol／最高階級用計畫或快照的精確值。\n     *   每一方套用時寫入 resolveMark ⇒ 中途失敗重來不會套兩次。全部完成才解除雙方的保留標記。\n     */\n    async function _rkResolveConflict(m, action, cfg, nowMs, by) {\n      if (!m) return { ok: false, error: '找不到比賽' };\n      // 同一動作之前已完成（或中途中斷在收尾）⇒ 重跑收尾（配對終態＋解除保留），冪等\n      if (m.status !== 'conflict') {\n        if (m.resolveAction === action) { await _rkSealMatch(m, nowMs); return { ok: true, status: m.status }; }\n        return { ok: false, error: '這場不是待處置的衝突' };\n      }\n      if (action !== 'release' && !Array.isArray(m.plan)) return { ok: false, error: '舊格式紀錄沒有計畫，無法自動補算或撤銷；請用「只解除保留」' };\n      // ⭐ 處置中鎖：寫入 resolving＝動作；另一種動作進行中（或中斷後留下）⇒ 拒絕，避免 finish／revert 交錯造成錯誤計分\n      //   release（只解除保留、不動分數）不受鎖限制：補算／撤銷因永久性錯誤卡住時，仍有出口\n      const lk = await db.collection(RK_MATCH_COLL).updateOne(action === 'release' ? { _id: m._id, status: 'conflict' } : { _id: m._id, status: 'conflict', resolving: { $in: [null, action] } }, { $set: { resolving: action } });\n      if (!lk || !lk.matchedCount) return { ok: false, error: '這場已有另一種處置在進行（' + (m.resolving || '?') + '），請用同一個動作重試' };\n      if (action === 'release') {\n        // 只解除保留、這場不計分；不動任何人的分數（舊格式紀錄沒有計畫時唯一的出口；需要補分請另外手動處理）\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status: 'released', resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action } });\n        m.status = 'released'; m.resolveAction = action;\n        await _rkSealMatch(m, nowMs);\n        return { ok: true, status: 'released' };\n      }\n      const want = action === 'finish';\n      for (let i = 0; i < 2; i++) {\n        const flag = i === 0 ? 'appliedA' : 'appliedB';\n        if (!!m[flag] === want) continue;\n        const pl = m.plan[i];\n        const mark = m._id + '|' + i + '|' + action;\n        const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid });\n        if (!cur) return { ok: false, error: '找不到玩家資料：' + pl.pid };\n        // 已套用：這次處置寫過（resolveMark），或補上時這場本來就已套用（lastMatch 是本場、且不是撤銷過的）\n        const done = cur.resolveMark === mark || (want && cur.lastMatch === m._id && cur.resolveMark !== m._id + '|' + i + '|revert');\n        if (!done) {\n          const sg = want ? 1 : -1;\n          const prev = pl.prev || null;\n          const ver = Number.isInteger(cur.ver) ? cur.ver : 0;\n          const set = { ver: ver + 1, resolveMark: mark };\n          if (m.scored && pl.set && Number.isFinite(pl.set.rating)) {\n            const before = m.before && m.before[i] ? m.before[i] : (prev || {});\n            const dR = pl.set.rating - (Number(before.rating) || 0);\n            const exactRevert = !want && cur.lastMatch === m._id && cur.ver === (pl.fromVer || 0) + 1 && !!prev;\n            set.rating = Math.round(((Number(cur.rating) || 0) + sg * dR) * 100) / 100;\n            set.games = Math.max(0, (cur.games || 0) + sg);\n            const w = m.winner === i ? 1 : 0;\n            set.wins = Math.max(0, (cur.wins || 0) + sg * w);\n            set.losses = Math.max(0, (cur.losses || 0) + sg * (1 - w));\n            const d = pl.set.daily;\n            const pk = _rkPairKey([m.a, m.b]);\n            if (d && cur.daily && cur.daily.day === d.day) {\n              const pairs = { ...(cur.daily.pairs || {}) };\n              pairs[pk] = Math.max(0, (pairs[pk] || 0) + sg);\n              set.daily = { day: d.day, n: Math.max(0, (cur.daily.n || 0) + sg), pairs };\n            } else if (d && want && (!cur.daily || String(cur.daily.day) < d.day)) {\n              set.daily = { day: d.day, n: 1, pairs: { [pk]: 1 } };   // 補上時玩家當天還沒有計數 ⇒ 從這場開始算\n            }\n            if (exactRevert) { set.rd = prev.rd; set.vol = prev.vol; set.peakTier = prev.peakTier; set.peakRating = prev.peakRating; }\n            if (want && !_rkIsPlacement(cfg, set.games)) {\n              const t = _rkTierIndex(cfg, set.rating);\n              set.peakTier = !Number.isInteger(cur.peakTier) || t > cur.peakTier ? t : cur.peakTier;\n              set.peakRating = cur.peakRating == null || set.rating > cur.peakRating ? set.rating : cur.peakRating;\n            }\n          }\n          if (want) { set.lastMatch = m._id; set.lastPlayedAt = nowMs; }\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: set });\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        }\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: want } });\n        m[flag] = want;\n      }\n      const status = want ? (m.scored ? 'scored' : 'unscored') : 'reverted';\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status, resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action, ...(want ? {} : { voided: true }) } });\n      m.status = status; m.resolveAction = action;\n      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）\n      return { ok: true, status };\n    }\n    /** ⭐v1.93 玩家是否因衝突被保留（不能排隊；C 版公開榜單也必須濾掉）。判準只有這一份。 */\n    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);\n    /**\n",
   "    }\n    /**\n"
  ],
  [
   "      if (pairing.roomCreatedAt != null && room.createdAt !== pairing.roomCreatedAt) return { error: '房間已不是這場配對的房間', code: 'room-changed' };\n      // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：不以同房號的最新快照補認\n      if (pairing.roomCreatedAt == null || room.createdAt == null) return { error: '房間實例資料不足', code: 'room-instance-missing' };\n      const st = room.gameState;\n",
   "      if (pairing.roomCreatedAt != null && room.createdAt !== pairing.roomCreatedAt) return { error: '房間已不是這場配對的房間', code: 'room-changed' };\n      const st = room.gameState;\n"
  ],
  [
   "    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    async function _rkVoidPairing(p, reason, nowMs, room) {\n      // ⭐v1.93 記下作廢當下房間裡的對局 id（recGameId）：沒綁定、作廢的積分賽房對局也不算一般對戰\n      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（資格查詢另有 recGameId 排除） */ } }\n      _rkRoomsDone(p.roomCode, nowMs);\n      return { state: 'void', reason };\n",
   "    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    async function _rkVoidPairing(p, reason, nowMs) {\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs } });\n      return { state: 'void', reason };\n"
  ],
  [
   "      if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };\n      // ⭐v1.93 衝突的配對也走下面的續做（終態分支會補齊雙方的保留標記；v6.694 留下的衝突沒有這個標記）\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n",
   "      if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };\n      if (p.status === 'conflict') return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n"
  ],
  [
   "        const j = _rkJudgeRoom(p, room);\n        if (j.error) return _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n        const r = await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: reportedBy || 'auto' }, cfg, nowMs);\n",
   "        const j = _rkJudgeRoom(p, room);\n        if (j.error) return _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs);\n        const r = await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: reportedBy || 'auto' }, cfg, nowMs);\n"
  ],
  [
   "        if (!r.ok) throw new Error(r.error || '結算失敗');\n        _rkRoomsDone(p.roomCode, nowMs);\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n",
   "        if (!r.ok) throw new Error(r.error || '結算失敗');\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n"
  ],
  [
   "      if (!sameRoom) return _rkVoidPairing(p, 'room-gone', nowMs);\n      if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) return _rkVoidPairing(p, 'never-started', nowMs, room);\n      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n",
   "      if (!sameRoom) return _rkVoidPairing(p, 'room-gone', nowMs);\n      if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) return _rkVoidPairing(p, 'never-started', nowMs);\n      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n"
  ],
  [
   "      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n      if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) return _rkVoidPairing(p, 'stale', nowMs, room);\n      return { state: 'playing' };\n",
   "      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n      if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) return _rkVoidPairing(p, 'stale', nowMs);\n      return { state: 'playing' };\n"
  ],
  [
   "      return { state: 'playing' };\n    }\n    // ── ⭐v1.93 積分賽房名單（記憶體）──────────────────────────────────────────────\n    //   房號 → { pid, roomCreatedAt, doneAt }；_rkBindWatch：還沒鎖定首局的積分賽房號。\n    //   用途：①房間 PUT 寫入成功後，伺服器自己讀一次房間鎖定首局（不靠前端晚到的 /api/ranked/bind）；\n    //         ②/api/match-result 把積分賽房的對局紀錄標成 ranked（一般對戰資格不算）；③回報／登記先查名單，不在名單的房號不讀 DB。\n    //   ⚠ 名單是空的（所有一般房、沒開過積分賽的每一間房）⇒ 兩處都只多一次 size 檢查，不讀 DB、不排計時器。\n    //   名單在配對寫入時加入；重啟後第一次有人用積分賽的回報／登記／排隊時，從 DB 載入一次（rankedPairings 的 status 索引）。\n    /** ⭐v1.93 積分賽完全停用（總開關關閉且測試名單空白）：輪詢／接受／回報房號／取消都不讀賽季、不查配對；回報／登記不載入名單。 */\n    const _rkDisabled = (cfg) => !cfg || (!cfg.enabled && !(cfg.testers && cfg.testers.length));\n    const _rkRooms = new Map();\n    const _rkBindWatch = new Set();\n    const _rkBindBusy = new Set();\n    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）\n    const RK_ROOM_LIVE_MAX_MS = 3 * 3600 * 1000;  // 進行中最多當 3 小時的積分賽房（被放棄的配對不讓同房號的一般房被誤標、被多讀 DB）\n    let _rkRoomsLoad = null, _rkRoomsReady = false;\n    function _rkRoomsPut(p) {\n      if (!p || !p.roomCode) return;\n      _rkRooms.set(p.roomCode, { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(), doneAt: p.status === 'playing' ? 0 : (Number(p.doneAt) || Date.now()) });\n      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n      if (_rkRooms.size > 2000) { const cut = Date.now() - RK_ROOM_KEEP_MS; for (const [k, v] of _rkRooms) if (v.doneAt && v.doneAt < cut) _rkRooms.delete(k); }\n    }\n    function _rkRoomsDone(code, nowMs) {\n      const e = _rkRooms.get(code);\n      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();\n      _rkBindWatch.delete(code);\n    }\n    /** 這個房號是不是（仍在保留期內的）積分賽房。 */\n    function _rkIsRankedRoom(code) {\n      if (!_rkRooms.size || typeof code !== 'string') return false;\n      const e = _rkRooms.get(code);\n      const t = Date.now();\n      return !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛一個函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') app.locals.ptcgRankedRoom = _rkIsRankedRoom;\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n    function _rkRoomsEnsure() {\n      if (_rkRoomsReady) return Promise.resolve(true);\n      if (!_rkRoomsLoad) {\n        _rkRoomsLoad = (async () => {\n          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: 'playing' }, proj).limit(2000).toArray();\n          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n          for (const p of [...recent, ...live]) if (!_rkRooms.has(p.roomCode) || p.status === 'playing') _rkRoomsPut(p);\n          _rkRoomsReady = true;\n          return true;\n        })().catch((e) => { console.warn('[ranked] rooms load failed:', e && e.message); _rkRoomsLoad = null; return false; });\n      }\n      return _rkRoomsLoad;\n    }\n    /**\n     * ⭐v1.93 首局鎖定（唯一判準：房間 PUT 之後的伺服器掛勾與 /api/ranked/bind 共用）。\n     *   同一間房（建立時間相同；配對沒記建立時間 ⇒ 安全拒絕）、座位是配對雙方、雙方完成開局且已進入對戰 ⇒\n     *   鎖定對局 id 與依座位順序的 email（gameId 仍是 null 才寫，只寫一次；之後重開、再來一局、晚到的登記都不能取代）。\n     *   ⇒ { ok:true, gameId } 或 { ok:false, status, error }。\n     */\n    async function _rkBindFirstGame(p, nowMs, by) {\n      if (p.gameId) { _rkBindWatch.delete(p.roomCode); return { ok: true, gameId: p.gameId }; }\n      if (p.roomCreatedAt == null) return { ok: false, status: 409, error: '房間實例資料不足' };\n      const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n      // 房號已被重用（建立時間不同）⇒ 這間房不會再是這場配對 ⇒ 移出待鎖定（之後同房號的 PUT 不再讀 DB）\n      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkBindWatch.delete(p.roomCode); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }\n      const st = room.gameState || {};\n      const seats = Array.isArray(room.seats) ? room.seats : [];\n      const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);\n      const okSeats = s0 && s1 && s0 !== s1 && [s0, s1].every((e) => e === p.a.email || e === p.b.email)\n        && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;\n      if (!okSeats) return { ok: false, status: 409, error: '房間座位與配對不符' };\n      // 雙方完成開局準備、而且已經進入對戰（換手牌揭示等準備階段結束）才登記\n      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && st.phase === 'playing';\n      if (!started || typeof st.id !== 'string' || !st.id) return { ok: false, status: 409, error: '對局還沒正式開始' };\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },\n        { $set: { gameId: st.id.slice(0, 80), seatEmails: [s0, s1], boundAt: nowMs, boundBy: by || 'server' } });\n      const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }, { projection: { gameId: 1 } });\n      if (cur && cur.gameId) _rkBindWatch.delete(p.roomCode);\n      return cur && cur.gameId ? { ok: true, gameId: cur.gameId } : { ok: false, status: 409, error: '開局登記失敗' };\n    }\n    /** 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一房號同時只跑一個；寫入內容還沒開局就不讀 DB）。 */\n    async function _rkAfterRoomPut(code, body) {\n      if (!_rkBindWatch.has(code) || _rkBindBusy.has(code)) return;\n      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）\n      const g = body && body.data && body.data.gameState;\n      if (!g || typeof g !== 'object') return;\n      const sd = g.setupDone;\n      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return;\n      const e = _rkRooms.get(code);\n      if (!e) { _rkBindWatch.delete(code); return; }\n      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return; }\n      _rkBindBusy.add(code);\n      try {\n        const p = await db.collection(RK_PAIR_COLL).findOne({ _id: e.pid });\n        if (!p || p.status !== 'playing') { _rkBindWatch.delete(code); return; }\n        await _rkBindFirstGame(p, Date.now(), 'server');\n      } catch (err) { console.warn('[ranked] server bind failed:', err && err.message); }\n      finally { _rkBindBusy.delete(code); }\n    }\n    // 掛在所有路由之前：只看 PUT /api/rooms/:code；名單空的時候第一行就放行（零成本）。在回應送出後才做事，絕不擋對戰。\n    const _rkRoomPutMw = (req, res, next) => {\n      if (_rkBindWatch.size === 0) return next();\n      try {\n        if (String((req && req.method) || '').toUpperCase() !== 'PUT') return next();\n        const _url = String((req && (req.originalUrl || req.url)) || '');\n        const _m = /^\\/api\\/rooms\\/([^\\/?]+)(?:\\?|$)/.exec(_url);\n        if (!_m) return next();\n        const code = decodeURIComponent(_m[1]).toUpperCase();\n        if (!_rkBindWatch.has(code)) return next();\n        res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) _rkAfterRoomPut(code, req.body).catch(() => {}); });\n      } catch (e) { /* 掛勾失敗不影響房間寫入 */ }\n      return next();\n    };\n    app.use(_rkRoomPutMw);\n    {\n      // 搬到第一個路由之前（同 rooms-out 的寫法）；搬不動 ⇒ 掛勾不生效，首局改由 /api/ranked/bind 備援\n      let _st = null;\n      try { _st = (app._router && app._router.stack) || (app.router && app.router.stack) || null; } catch (e) { _st = null; }\n      let _ok = false;\n      if (Array.isArray(_st)) {\n        const _mi = _st.map((l) => (l && l.handle)).lastIndexOf(_rkRoomPutMw);\n        const _fr = _st.findIndex((l) => !!(l && l.route));\n        if (_mi > 0 && _fr >= 0 && _fr < _mi) { _st.splice(_fr, 0, _st.splice(_mi, 1)[0]); _ok = true; }\n      }\n      console.log('[ranked] room-put bind hook (v1.93) hoisted=' + _ok);\n    }\n",
   "      return { state: 'playing' };\n    }\n"
  ],
  [
   "        const win = _rkWindowState(cfg, now);\n        const season = await _rkSeasonCached(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB\n        let me = null, frames = [];\n",
   "        const win = _rkWindowState(cfg, now);\n        const season = await _rkCurrentSeason(now);\n        let me = null, frames = [];\n"
  ],
  [
   "            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null, hold: _rkOnHold(p) };\n          let prev = null;\n",
   "            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null };\n          let prev = null;\n"
  ],
  [
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        // ⭐v1.93 先查記憶體名單：不是積分賽房 ⇒ 不讀 DB；停用且這個行程從沒載入過名單 ⇒ 連名單都不載入（零配對查詢）\n        const cfg = await _rkGetConfig();\n        if (_rkDisabled(cfg) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        if (!(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: ['playing', 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n",
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: ['playing', 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n"
  ],
  [
   "        if (pairing.a.email !== email && pairing.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        const st = await _rkSettlePairing(pairing, cfg, Date.now(), email);\n",
   "        if (pairing.a.email !== email && pairing.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        const cfg = await _rkGetConfig();\n        const st = await _rkSettlePairing(pairing, cfg, Date.now(), email);\n"
  ],
  [
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        // ⭐v1.93 主流程已由伺服器在房間 PUT 之後自己鎖定；這支只是備援（也負責重啟後載入名單）。不在名單 ⇒ 不讀 DB；\n        //   停用且這個行程從沒載入過名單 ⇒ 不載入（零配對查詢）\n        if (_rkDisabled(await _rkGetConfig()) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        if (!(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '積分賽開局登記暫時無法使用' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        const p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });\n",
   "        if (!code) return res.status(400).json({ rankedApi: 1, error: '缺少房號' });\n        const p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });\n"
  ],
  [
   "        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        const b = await _rkBindFirstGame(p, Date.now(), 'client');\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId });\n      } catch (e) {\n",
   "        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        if (p.gameId) return res.json({ rankedApi: 1, ok: true, bound: true, gameId: p.gameId });\n        const room = await db.collection('rooms').findOne({ _id: code }, { projection: RK_ROOM_PROJ });\n        if (!room || (p.roomCreatedAt != null && room.createdAt !== p.roomCreatedAt)) return res.status(409).json({ rankedApi: 1, error: '房間已不是這場配對的房間' });\n        const st = room.gameState || {};\n        const seats = Array.isArray(room.seats) ? room.seats : [];\n        const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);\n        const okSeats = s0 && s1 && s0 !== s1 && new Set([s0, s1]).size === 2 && [s0, s1].every((e) => e === p.a.email || e === p.b.email)\n          && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;\n        if (!okSeats) return res.status(409).json({ rankedApi: 1, error: '房間座位與配對不符' });\n        // 雙方完成開局準備、而且已經進入對戰（換手牌揭示等準備階段結束）才登記\n        const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && st.phase === 'playing';\n        if (!started || typeof st.id !== 'string' || !st.id) return res.status(409).json({ rankedApi: 1, error: '對局還沒正式開始' });\n        const seatEmails = [s0, s1];\n        // 只綁第一次（gameId 仍是 null 才寫）⇒ 之後再送都不會改寫\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },\n          { $set: { gameId: st.id.slice(0, 80), seatEmails, boundAt: Date.now() } });\n        const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }, { projection: { gameId: 1 } });\n        res.json({ rankedApi: 1, ok: true, bound: !!(cur && cur.gameId), gameId: cur ? cur.gameId : null });\n      } catch (e) {\n"
  ],
  [
   "      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'\n        : p.voidReason === 'game-changed' ? 'game-changed' : (p.voidReason === 'admin-reverted' || p.voidReason === 'admin-released') ? 'admin-reverted' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n",
   "      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'\n        : p.voidReason === 'game-changed' ? 'game-changed' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n"
  ],
  [
   "      const b = m.before && m.before[i], a = m.after && m.after[i];\n      const notScored = m.status === 'conflict' || m.status === 'reverted' || m.status === 'released';\n      return { gameId: m.gameId || null, scored: !!m.scored && !notScored, voided: !!m.voided, blockReason: m.status === 'conflict' ? 'conflict' : notScored ? 'admin-reverted' : (m.blockReason || null), won: m.winner === i,\n        before: b ? Math.round(b.rating) : null, after: a ? Math.round(a.rating) : null,\n",
   "      const b = m.before && m.before[i], a = m.after && m.after[i];\n      return { gameId: m.gameId || null, scored: !!m.scored && m.status !== 'conflict', voided: !!m.voided, blockReason: m.status === 'conflict' ? 'conflict' : (m.blockReason || null), won: m.winner === i,\n        before: b ? Math.round(b.rating) : null, after: a ? Math.round(a.rating) : null,\n"
  ],
  [
   "          const sid = 'rs_' + now.toString(36);\n          // ⭐v1.93 賽季查詢都依 startAt 排序 ⇒ 建賽季時順便建索引（集合只有幾十筆；admin 操作才會走到）\n          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }\n          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });\n",
   "          const sid = 'rs_' + now.toString(36);\n          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });\n"
  ],
  [
   "          if (!r.matchedCount) return res.status(404).json({ rankedApi: 1, error: '找不到賽季' });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;   // ⭐v1.93 改名也清快取（狀態頁顯示新名稱）\n          return res.json({ rankedApi: 1, ok: true });\n",
   "          if (!r.matchedCount) return res.status(404).json({ rankedApi: 1, error: '找不到賽季' });\n          return res.json({ rankedApi: 1, ok: true });\n"
  ],
  [
   "      } finally { _rkSeasonBusy = false; }\n    });\n    // ⭐v1.93 衝突處置：列出待處置的比賽（rankedMatches { status } 索引）；finish／revert 見 _rkResolveConflict\n    app.get('/api/admin/ranked/conflicts', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;\n        const list = await db.collection(RK_MATCH_COLL).find({ status: 'conflict' }, { projection: { plan: 0 } }).limit(100).toArray();\n        res.json({ rankedApi: 1, ok: true, conflicts: list });\n      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取衝突清單失敗' }); }\n    });\n    let _rkResolveBusy = false;\n    app.post('/api/admin/ranked/conflicts', async (req, res) => {\n      const adm = await _rkAdmin(req, res); if (!adm) return;\n      if (_rkResolveBusy) return res.status(409).json({ rankedApi: 1, error: '另一個處置正在進行，請稍後再試' });\n      _rkResolveBusy = true;\n      try {\n        const b = req.body && typeof req.body === 'object' ? req.body : {};\n        if (b.action !== 'finish' && b.action !== 'revert' && b.action !== 'release') return res.status(400).json({ rankedApi: 1, error: '未知的操作' });\n        const m = await db.collection(RK_MATCH_COLL).findOne({ _id: String(b.matchId || '') });\n        if (!m) return res.status(404).json({ rankedApi: 1, error: '找不到比賽' });\n        const r = await _rkResolveConflict(m, b.action, await _rkGetConfig(true), Date.now(), adm.email);\n        if (!r.ok) return res.status(409).json({ rankedApi: 1, error: r.error });\n        res.json({ rankedApi: 1, ok: true, status: r.status });\n      } catch (e) {\n        console.warn('[ranked] resolve failed:', e && e.message);\n        res.status(500).json({ rankedApi: 1, error: '處置失敗（可重試，不會重複套用）' });\n      } finally { _rkResolveBusy = false; }\n    });\n",
   "      } finally { _rkSeasonBusy = false; }\n    });\n"
  ],
  [
   "          db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),\n          // ⭐v1.93 名單載入（status＋doneAt）、衝突清單（rankedMatches.status）、賽季排序（startAt）\n          db.collection(RK_PAIR_COLL).createIndex({ status: 1, doneAt: -1 }),\n          db.collection(RK_MATCH_COLL).createIndex({ status: 1 }),\n          db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }),\n        ]).then(() => true, (e) => { console.warn('[ranked] pairing index failed:', e && e.message); _rqIdxPromise = null; return false; });\n",
   "          db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),\n        ]).then(() => true, (e) => { console.warn('[ranked] pairing index failed:', e && e.message); _rqIdxPromise = null; return false; });\n"
  ],
  [
   "      if (!(await _rqCasualIndexReady())) return null;\n      // ⭐v1.93 積分賽房的對局不算：①對局紀錄上的 ranked 標記（寫入時依積分賽房名單標、結算／作廢時依對局 id 補標）；\n      //   ②備援：這個人的積分賽配對記下的對局 id（鎖定的首局 gameId、作廢當下房間的 recGameId）。\n      //   ②走 a.email／b.email 索引、不排序；一個人的配對數有限，上限 1000 筆（超過 ⇒ 只靠①）。\n      const mine = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': email }, { 'b.email': email }] }, { projection: { gameId: 1, recGameId: 1 } })\n        .limit(1000).toArray();\n      const rankedIds = [...new Set(mine.flatMap((x) => [x.gameId, x.recGameId]).filter((x) => typeof x === 'string' && x))];\n      const base = { ...RQ_ELIG_PARTIAL, mode: 'online', vsAI: { $ne: true }, ranked: { $ne: true }, ...(rankedIds.length ? { _id: { $nin: rankedIds } } : {}) };\n      try {\n",
   "      if (!(await _rqCasualIndexReady())) return null;\n      // 積分賽房的對局不算（這個人最近 200 場積分賽配對綁定的對局 id；走 a.email／b.email 索引）\n      const mine = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': email }, { 'b.email': email }] }, { projection: { gameId: 1 } })\n        .sort({ createdAt: -1 }).limit(200).toArray();\n      const rankedIds = mine.map((x) => x.gameId).filter((x) => typeof x === 'string' && x);\n      const base = { ...RQ_ELIG_PARTIAL, mode: 'online', vsAI: { $ne: true }, ...(rankedIds.length ? { _id: { $nin: rankedIds } } : {}) };\n      try {\n"
  ],
  [
   "    }\n    /** 建立一場配對；x 是先排隊的一方（同時排隊時 x 優先）⇒ 先排隊的人當房主。 */\n    function _rqMakeMatch(x, pick, now) {\n      const id = 'rq' + now.toString(36) + (++_rqSeq).toString(36);\n      // 先排隊的人當房主\n      const first = x.joinedAt <= pick.joinedAt ? x : pick, second = first === x ? pick : x;\n      _rqMatches.set(id, { id, a: { ...first }, b: { ...second }, hostUid: first.uid, phase: 'accept', createdAt: now, deadline: now + RQ_ACCEPT_MS, acc: {}, roomCode: null, doneAt: 0 });\n      _rqByUid.set(x.uid, id); _rqByUid.set(pick.uid, id);\n    }\n    /** ⭐v1.93 新加入的人只跟目前等待中的人比一次（O(n)），不重跑整個佇列。 */\n    function _rqTryPairOne(cfg, now, season, x) {\n      if (!x || _rqByUid.has(x.uid) || !_rqStillEligible(cfg, season, x, now)) return;\n      let pick = null;\n      for (const y of _rqQueue.values()) {\n        if (y.uid === x.uid || _rqByUid.has(y.uid) || !_rqStillEligible(cfg, season, y, now) || !_rqCanPair(cfg, x, y, now)) continue;\n        const dy = Math.abs(y.rating - x.rating), dp = pick ? Math.abs(pick.rating - x.rating) : Infinity;\n        if (dy < dp || (dy === dp && y.joinedAt < pick.joinedAt)) pick = y;\n      }\n      if (pick) _rqMakeMatch(pick, x, now);   // 等待中的人先排隊 ⇒ 由他當房主（同一毫秒也一樣）\n    }\n    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n",
   "    }\n    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n"
  ],
  [
   "    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n    //   ⭐v1.93 成本：完整配對每秒最多跑一次（輪詢觸發；不再因為有人加入就重跑整個佇列——新加入的人走 _rqTryPairOne）。\n    //   佇列上限 500 ⇒ 每次最壞約 25 萬次記憶體比較（實測見 test-v6695 L1）。\n    function _rqTryPair(cfg, now, force, season) {\n",
   "    /** 依排隊順序，每個人找「分數最接近」且符合條件的對手（範圍隨等待時間放寬）。 */\n    //   成本：沒有新加入時每秒最多跑一次；有人加入（dirty）時當下跑一次。佇列上限 500 ⇒ 每次最壞約 25 萬次記憶體比較。\n    function _rqTryPair(cfg, now, force, season) {\n"
  ],
  [
   "    function _rqTryPair(cfg, now, force, season) {\n      if (!force && now - _rqPairAt < 1000) return;\n      _rqPairDirty = false; _rqPairAt = now;\n",
   "    function _rqTryPair(cfg, now, force, season) {\n      if (!force && !_rqPairDirty && now - _rqPairAt < 1000) return;\n      _rqPairDirty = false; _rqPairAt = now;\n"
  ],
  [
   "        used.add(x.uid); used.add(pick.uid);\n        _rqMakeMatch(x, pick, now);\n      }\n",
   "        used.add(x.uid); used.add(pick.uid);\n        const id = 'rq' + now.toString(36) + (++_rqSeq).toString(36);\n        // 先排隊的人當房主\n        const first = x.joinedAt <= pick.joinedAt ? x : pick, second = first === x ? pick : x;\n        _rqMatches.set(id, { id, a: { ...first }, b: { ...second }, hostUid: first.uid, phase: 'accept', createdAt: now, deadline: now + RQ_ACCEPT_MS, acc: {}, roomCode: null, doneAt: 0 });\n        _rqByUid.set(x.uid, id); _rqByUid.set(pick.uid, id);\n      }\n"
  ],
  [
   "    }\n    /** 牌組送檢資料（卡號:張數，排序後串起來；C 版用來核對本局實際使用的牌組）。 */\n    const _rqDeckSig = (entries) => entries.map((e) => String(e && e.cardId).slice(0, 20) + ':' + (Number(e && e.count) || 0)).sort().join(',').slice(0, 2000);\n    function _rqErr(res, status, code, error, extra) { return res.status(status).json({ casualMatchApi: 1, rankedApi: 1, error, code, ...(extra || {}) }); }\n",
   "    }\n    function _rqErr(res, status, code, error, extra) { return res.status(status).json({ casualMatchApi: 1, rankedApi: 1, error, code, ...(extra || {}) }); }\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就捕捉取消代次\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const now = Date.now();\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const now = Date.now();\n"
  ],
  [
   "        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        if (!(await _rkRoomsEnsure())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排\n",
   "        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排\n"
  ],
  [
   "        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排\n        // ⭐v1.93 conflict 的配對也走一次結算（終態分支補標雙方保留；v6.694 留下的衝突沒有保留標記）\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: ['playing', 'conflict'] } }, { 'b.email': me.email, status: { $in: ['playing', 'conflict'] } }] }).limit(5).toArray();\n        for (const ap of act) {\n",
   "        // 有尚未結算的積分賽對局 ⇒ 先結算（唯一入口；房間已結束就計分、沒開打或無人在線就作廢）；仍在進行 ⇒ 不能排\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: 'playing' }, { 'b.email': me.email, status: 'playing' }] }).limit(3).toArray();\n        for (const ap of act) {\n"
  ],
  [
   "        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1, holds: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n",
   "        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n"
  ],
  [
   "        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        // ⭐v1.93 有一場結果待管理員處置（衝突）⇒ 處置完成前不能排下一場（避免帶著半套用的分數繼續比）\n        if (_rkOnHold(p)) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');\n        const played = await _rqCasualGames(me.email, cfg.minCasualGames);\n",
   "        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        const played = await _rqCasualGames(me.email, cfg.minCasualGames);\n"
  ],
  [
   "        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        // ⭐v1.93 跨過截止時間：賽季以「現在」重驗（等待期間季末、admin 結束賽季）\n        const _entry = { email: me.email, seasonId: season._id };\n        if (!_rqStillEligible(cfg2, _rkSeasonLive(season, now2), _entry, now2)) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n",
   "        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        if (!_rkVisibleFor(cfg2, me.email) || !_rkWindowState(cfg2, now2).open) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n"
  ],
  [
   "        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries) };\n        _rqQueue.set(me.uid, ent);\n        _rqTryPairOne(cfg2, now2, season, ent);   // ⭐v1.93 只拿新來的人配一次\n        res.json(_rqView(me.uid, cfg2, now2));\n",
   "        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;\n        _rqQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id });\n        _rqPairDirty = true;\n        _rqTryPair(cfg2, now2, false, season);   // dirty ⇒ 當下跑一次\n        res.json(_rqView(me.uid, cfg2, now2));\n"
  ],
  [
   "        const cfg = await _rkGetConfig();\n        // ⭐v1.93 停用或這個人看不到積分賽 ⇒ 不讀賽季、不跑配對；還在搜尋的人移出（已配到的由接受／建房流程自行取消）\n        if (_rkDisabled(cfg) || !_rkVisibleFor(cfg, me.email)) {\n          if (_rqQueue.size || _rqMatches.size) {\n            _rqSweep(now);\n            if (_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) _rqDropUser(me.uid, '積分賽目前沒有開放', now);\n          }\n          return res.json(_rqView(me.uid, cfg, now));\n        }\n        const season = await _rkSeasonCached(now);\n        const now2 = Date.now();   // ⭐v1.93 等待之後一律用新的時間\n        const e = _rqQueue.get(me.uid);\n",
   "        const cfg = await _rkGetConfig();\n        const e = _rqQueue.get(me.uid);\n"
  ],
  [
   "        const e = _rqQueue.get(me.uid);\n        if (e) e.lastSeen = now2;\n        _rqSweep(now2);\n        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n",
   "        const e = _rqQueue.get(me.uid);\n        if (e) e.lastSeen = now;\n        _rqSweep(now);\n        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n"
  ],
  [
   "        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看\n        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(cfg, season, e, now2)) {\n          _rqDropUser(me.uid, !_rkWindowState(cfg, now2).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now2);\n        }\n",
   "        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n        const season = await _rkSeasonCached(now);\n        if (e && !_rqByUid.has(me.uid) && !_rqStillEligible(cfg, season, e, now)) {\n          _rqDropUser(me.uid, !_rkWindowState(cfg, now).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now);\n        }\n"
  ],
  [
   "        }\n        _rqTryPair(cfg, now2, false, season);\n        res.json(_rqView(me.uid, cfg, now2));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n",
   "        }\n        _rqTryPair(cfg, now, false, season);\n        res.json(_rqView(me.uid, cfg, now));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const cfg0 = await _rkGetConfig();\n        const body = req.body || {};\n        const mid0 = String(body.matchId || '');\n        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）\n        const _m0 = _rqMatches.get(mid0);\n        const _se0 = (!_rkDisabled(cfg0) && _m0 && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;\n        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n        const _se = _se0;\n        const cfg = (_se0 ? await _rkGetConfig() : cfg0);   // ⭐ 等待之後重讀設定（快取）\n        const now = Date.now();   // 等待之後的時間\n        _rqSweep(now);\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const now = Date.now();\n        const cfg = await _rkGetConfig();\n        _rqSweep(now);\n"
  ],
  [
   "        _rqSweep(now);\n        const m = _rqMatches.get(mid0);\n        if (!m || _rqByUid.get(me.uid) !== m.id || m.phase !== 'accept' || now > m.deadline) return res.json(_rqView(me.uid, cfg, now));\n        const e = _rqQueue.get(me.uid); if (e) e.lastSeen = now;\n",
   "        _rqSweep(now);\n        const body = req.body || {};\n        const m = _rqMatches.get(String(body.matchId || ''));\n        if (!m || _rqByUid.get(me.uid) !== m.id || m.phase !== 'accept') return res.json(_rqView(me.uid, cfg, now));\n        const e = _rqQueue.get(me.uid); if (e) e.lastSeen = now;\n"
  ],
  [
   "        // ⭐v1.92 停用、時段結束或換季的瞬間 ⇒ 還沒開房的配對直接取消（不產生新的正式配對）\n        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n",
   "        // ⭐v1.92 停用、時段結束或換季的瞬間 ⇒ 還沒開房的配對直接取消（不產生新的正式配對）\n        const _se = await _rkSeasonCached(now);\n        if (m.phase !== 'accept') return res.json(_rqView(me.uid, cfg, now));   // 讀賽季期間狀態變了\n        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n"
  ],
  [
   "        }\n        if (_se) _rqTryPair(cfg, now, false, _se);   // ⭐v1.93 不再等待（用上面讀好的賽季）；沒有賽季不跑（不浪費節流窗口）\n        res.json(_rqView(me.uid, cfg, now));\n",
   "        }\n        _rqTryPair(cfg, now, false, await _rkSeasonCached(now));\n        res.json(_rqView(me.uid, cfg, now));\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        let now = Date.now();\n        const cfg = await _rkGetConfig();\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const now = Date.now();\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase。停用或看不到 ⇒ 不讀（下面直接取消）\n        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;\n        const _sg = _rkSeasonGen;\n        now = Date.now();\n        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase\n        const _se = await _rkSeasonCached(now);\n        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        // ⭐v1.93 等待之後：重讀設定（快取）；admin 在等待期間改過賽季（含改名、結束）⇒ 重讀一次賽季；取新的時間重驗\n        const cfgR = await _rkGetConfig();\n        const _seR = _sg === _rkSeasonGen ? _se : await _rkSeasonCached();\n        now = Date.now();\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n        if (_seR === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }\n        {\n",
   "        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        {\n"
  ],
  [
   "        {\n          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（從這裡到寫入之間沒有 await）\n          const _seNow = _seR ? _rkSeasonLive(_seR, now) : null;\n          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {\n            m.phase = 'cancelled'; m.doneAt = now;\n",
   "        {\n          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（賽季已在標記前讀好，這裡沒有 await）\n          if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n            m.phase = 'cancelled'; m.doneAt = now;\n"
  ],
  [
   "        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n",
   "        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n"
  ],
  [
   "        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時由 /api/ranked/bind 鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n",
   "        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時由 /api/ranked/bind 鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt != null ? _room.createdAt : null,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n"
  ],
  [
   "          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null }, sameIp };\n        _rkRoomsPut(pairing);   // ⭐v1.93 先放進積分賽房名單（寫入成功但這裡收到失敗時，回報與掛勾仍認得這間房）\n        await db.collection(RK_PAIR_COLL).insertOne(pairing);\n",
   "          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n          a: { email: m.a.email, rating: m.a.rating }, b: { email: m.b.email, rating: m.b.rating }, sameIp };\n        await db.collection(RK_PAIR_COLL).insertOne(pairing);\n"
  ],
  [
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          _rkRoomsDone(code, now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就遞增取消代次 ⇒ 等待中的加入一定看得到\n        _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const now = Date.now();\n        const cfg = await _rkGetConfig();\n        _rqSweep(now);\n        _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);\n"
  ],
  [
   "        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n        const cfg = await _rkGetConfig();\n        const now = Date.now();\n        _rqSweep(now);\n        const mid = _rqByUid.get(me.uid);\n",
   "        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n        const mid = _rqByUid.get(me.uid);\n"
  ]
 ],
 "src/lib/ranked/ranked-api.ts": [
  [
   "  minCasualGames?: number;\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean } | null;\n  frames?: string[];\n",
   "  minCasualGames?: number;\n  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null } | null;\n  frames?: string[];\n"
  ],
  [
   "  'unbound': '開局沒有完成登記',\n  'admin-reverted': '管理員已撤銷這場結果',   // ⭐v6.695\n};\n",
   "  'unbound': '開局沒有完成登記',\n};\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.695';\n",
   " */\nexport const VERSION = '6.694';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.695\n",
   "6.694\n"
  ]
 ]
};

export function revertV6695IfPresent(path, source) {
  let text = revertV6696IfPresent(path, normEol(String(source)));
  const pairs = V6695_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6695 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
