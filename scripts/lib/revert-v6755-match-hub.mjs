// v6.755 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.754）。
//   歷史守衛的還原鏈由新到舊：revert-v6754 先呼叫本檔，把 v6.755 的改動退回 v6.754。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6756IfPresent } from './revert-v6756-ranked-rules.mjs';

export const V6755_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.755';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.755';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.754';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    }\n    // ⭐v2.26（站長 2026-12-23）可以同時排一般對戰與積分賽，先配到哪個就打哪個。兩邊的佇列都在同一個行程的記憶體裡，配對是同步做完的 ⇒ 用下面兩條規則就不會同時配到兩場：\n    //   ・另一邊已經找到對手（等接受起）⇒ 這一邊的排隊先暫停：不拿來配，但位置與等待時間都留著；另一邊沒成 ⇒ 自動恢復。\n    //   ・另一邊雙方都接受了 ⇒ 這一邊才正式退出（_mqWon）。全部只看記憶體，不增加任何查詢。\n    //   ・另一邊的配對已經過了期限、但沒有人查過那一邊 ⇒ 先請那一邊照自己的規則收掉（sweep），不可以讓這一邊一直暫停。\n    const _mqBusy = (byUid, matches, uid, sweep) => { let m = matches.get(byUid.get(uid)); if (m && m.deadline && Date.now() > m.deadline && m.phase !== 'done' && m.phase !== 'cancelled') { sweep(Date.now()); m = matches.get(byUid.get(uid)); } return !!m && (m.phase === 'accept' || m.phase === 'create' || m.phase === 'verifying'); };\n    /** 這場雙方都接受了 ⇒ 兩個人都退出另一邊的排隊（不必提示：前端已經要進對戰了）。 */\n    function _mqWon(m, queue) { queue.delete(m.a.uid); queue.delete(m.b.uid); }\n    /** 另一邊的這一場擋不擋「加入」：等接受中不擋（先暫停著排）；雙方都接受之後（建房、剛交付）照舊擋。 */\n    const _mqJoinBlocked = (byUid, matches, uid, sweep) => { if (matches.has(byUid.get(uid))) sweep(Date.now()); /* 過期、打完很久的先照那一邊的規則清掉，否則沒有人排那一種時會一直擋著 */ const m = matches.get(byUid.get(uid)); return !!m && m.phase !== 'accept' && m.phase !== 'cancelled'; };\n    // <<< v224-match-flow\n",
  "pairs": [
   [
    "\n    }\n    // ⭐v2.26（站長 2026-12-23）可以同時排一般對戰與積分賽，先配到哪個就打哪個。兩邊的佇列都在同一個行程的記憶體裡，配對是同步做完的 ⇒ 用下面兩條規則就不會同時配到兩場：\n    //   ・另一邊已經找到對手（等接受起）⇒ 這一邊的排隊先暫停：不拿來配，但位置與等待時間都留著；另一邊沒成 ⇒ 自動恢復。\n    //   ・另一邊雙方都接受了 ⇒ 這一邊才正式退出（_mqWon）。全部只看記憶體，不增加任何查詢。\n    //   ・另一邊的配對已經過了期限、但沒有人查過那一邊 ⇒ 先請那一邊照自己的規則收掉（sweep），不可以讓這一邊一直暫停。\n    const _mqBusy = (byUid, matches, uid, sweep) => { let m = matches.get(byUid.get(uid)); if (m && m.deadline && Date.now() > m.deadline && m.phase !== 'done' && m.phase !== 'cancelled') { sweep(Date.now()); m = matches.get(byUid.get(uid)); } return !!m && (m.phase === 'accept' || m.phase === 'create' || m.phase === 'verifying'); };\n    /** 這場雙方都接受了 ⇒ 兩個人都退出另一邊的排隊（不必提示：前端已經要進對戰了）。 */\n    function _mqWon(m, queue) { queue.delete(m.a.uid); queue.delete(m.b.uid); }\n    /** 另一邊的這一場擋不擋「加入」：等接受中不擋（先暫停著排）；雙方都接受之後（建房、剛交付）照舊擋。 */\n    const _mqJoinBlocked = (byUid, matches, uid, sweep) => { if (matches.has(byUid.get(uid))) sweep(Date.now()); /* 過期、打完很久的先照那一邊的規則清掉，否則沒有人排那一種時會一直擋著 */ const m = matches.get(byUid.get(uid)); return !!m && m.phase !== 'accept' && m.phase !== 'cancelled'; };\n    // <<< v224-match-flow\n",
    "\n    }\n    // <<< v224-match-flow\n"
   ],
   [
    "\n    }\n    const _cmPaused = (uid) => typeof _rqByUid !== 'undefined' && _mqBusy(_rqByUid, _rqMatches, uid, (t) => _rqSweep(t));   // ⭐v2.26 積分賽已經找到對手 ⇒ 一般對戰先暫停（規則見 v224-match-flow）\n    /** 先到先配：依排隊順序，每個人找第一個可以配的；上一場的對手只在雙方都等滿 CM_REPEAT_WAIT_MS 且沒有別人時才配。 */\n",
    "\n    }\n    /** 先到先配：依排隊順序，每個人找第一個可以配的；上一場的對手只在雙方都等滿 CM_REPEAT_WAIT_MS 且沒有別人時才配。 */\n"
   ],
   [
    "\n      _cmPairDirty = false; _cmPairAt = now;\n      const waiting = [..._cmQueue.values()].filter((e) => !_cmByUid.has(e.uid) && !_cmPaused(e.uid)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n",
    "\n      _cmPairDirty = false; _cmPairAt = now;\n      const waiting = [..._cmQueue.values()].filter((e) => !_cmByUid.has(e.uid)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n"
   ],
   [
    "\n        }\n        // ⭐v2.26 可以同時排積分賽；只有積分賽已經成立才擋（積分賽佇列在後面的 v191 區塊宣告；處理請求時早已初始化）\n        if (typeof _rqQueue !== 'undefined' && _mqJoinBlocked(_rqByUid, _rqMatches, me.uid, (t) => _rqSweep(t))) return res.status(409).json({ casualMatchApi: 1, error: '積分賽已經配對成功，正在進入對戰', code: 'casual-match-busy' });\n        const cur = _cmQueue.get(me.uid);\n",
    "\n        }\n        // ⭐v1.92 一般與積分賽自動配對互斥（積分賽佇列在後面的 v191 區塊宣告；處理請求時早已初始化）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        const cur = _cmQueue.get(me.uid);\n"
   ],
   [
    "\n        const cur2 = _cmQueue.get(me.uid);   // ⭐v2.24 用等待後的那一份（等待期間可能有別的分頁排進去）\n        // ⭐v1.93 等待期間積分賽已經成立 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && _mqJoinBlocked(_rqByUid, _rqMatches, me.uid, (t) => _rqSweep(t))) return res.status(409).json({ casualMatchApi: 1, error: '積分賽已經配對成功，正在進入對戰', code: 'casual-match-busy' });\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur2 ? cur2.joinedAt : now, lastSeen: now, blocked, cid: cur2 ? cur2.cid : '', fn: cur2 ? cur2.fn : 0 });\n",
    "\n        const cur2 = _cmQueue.get(me.uid);   // ⭐v2.24 用等待後的那一份（等待期間可能有別的分頁排進去）\n        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur2 ? cur2.joinedAt : now, lastSeen: now, blocked, cid: cur2 ? cur2.cid : '', fn: cur2 ? cur2.fn : 0 });\n"
   ],
   [
    "\n    });\n    /** 查詢一次（一般的查詢與「兩邊一起查」共用）：純記憶體。 */\n    function _cmPoll(uid, body) {\n      const now = Date.now();\n      if (!_cmFlow.live(uid, body)) return _cmIdle();   // ⭐v2.25 這個分頁的這一輪已經結束 ⇒ 不顯示別的分頁的配對\n      const e = _cmQueue.get(uid);\n      if (e) e.lastSeen = now;\n      _cmSweep(now);\n      _cmTryPair(now);\n      return _cmView(uid, now);\n    }\n    app.post('/api/casual-match/poll', async (req, res) => {\n",
    "\n    });\n    app.post('/api/casual-match/poll', async (req, res) => {\n"
   ],
   [
    "\n        const me = await _cmAuth(req, res); if (!me) return;\n        res.json(_cmPoll(me.uid, req.body));\n      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }\n",
    "\n        const me = await _cmAuth(req, res); if (!me) return;\n        const now = Date.now();\n        if (!_cmFlow.live(me.uid, req.body)) return res.json(_cmIdle());   // ⭐v2.25 這個分頁的這一輪已經結束 ⇒ 不顯示別的分頁的配對\n        const e = _cmQueue.get(me.uid);\n        if (e) e.lastSeen = now;\n        _cmSweep(now);\n        _cmTryPair(now);\n        res.json(_cmView(me.uid, now));\n      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }\n"
   ],
   [
    "\n          _cmFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + CM_CREATE_MS; if (typeof _rqQueue !== 'undefined') _mqWon(m, _rqQueue); }\n        } else {\n",
    "\n          _cmFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + CM_CREATE_MS; }\n        } else {\n"
   ],
   [
    "\n    }\n    // >>> v226-ranked-percentile\n    // ⭐v2.26（站長 2026-12-23，玩家建議）「自己大約 PR 多少」：和本季打完定級的玩家比（與排行榜同一套門檻：禁賽、保留中、分數壞掉的不算）。\n    //   全站共用一份：最多每 10 分鐘讀一次（只取 email、分數、保留記錄），在記憶體排序；有舊的先給舊的、背景更新。只有自己看得到。\n    const RK_PCT_TTL_MS = 10 * 60 * 1000, RK_PCT_RETRY_MS = 60 * 1000, RK_PCT_MIN = 20, RK_PCT_WAIT_MS = 1500;\n    let _rkPct = null;           // { key, at, by: Map(email → 分數), arr: 分數由低到高 }\n    let _rkPctJob = null, _rkPctFailAt = 0;\n    function _rkPctLoad(cfg, key, seasonId) {\n      if (_rkPctJob && _rkPctJob.key === key) return _rkPctJob.p;\n      const p = (async () => {\n        try {\n          const bans = await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 }, maxTimeMS: 10000 }).limit(5000).toArray();\n          const banned = new Set(bans.map((b) => b._id)), by = new Map();\n          const rows = await db.collection(RK_PLAYER_COLL).find({ seasonId, games: { $gte: _rkBoardMinGames(cfg) } }, { projection: { email: 1, rating: 1, holds: 1 }, maxTimeMS: 10000 }).limit(50000).toArray();\n          for (const x of rows) if (x.email && !banned.has(x.email) && !_rkOnHold(x) && Number.isFinite(x.rating)) by.set(x.email, Math.round(x.rating));\n          return (_rkPct = { key, at: Date.now(), by, arr: Float64Array.from(by.values()).sort() });\n        } catch (e) { _rkPctFailAt = Date.now(); console.warn('[ranked] percentile failed:', e && e.message); return null; }\n        finally { if (_rkPctJob && _rkPctJob.key === key) _rkPctJob = null; }\n      })();\n      _rkPctJob = { key, p };\n      return p;\n    }\n    /** 回傳 1～99；人數不足、還沒統計到這個人、讀取失敗 ⇒ null。 */\n    async function _rkPercentileOf(cfg, seasonId, email) {\n      const key = seasonId + '|' + _rkBoardMinGames(cfg), now = Date.now();\n      let c = _rkPct && _rkPct.key === key ? _rkPct : null;\n      if ((!c || now - c.at >= RK_PCT_TTL_MS) && now - _rkPctFailAt >= RK_PCT_RETRY_MS) { const job = _rkPctLoad(cfg, key, seasonId); if (!c) c = await Promise.race([job, new Promise((r) => setTimeout(() => r(null), RK_PCT_WAIT_MS))]); }   // 重啟後第一次最多等 1.5 秒，不拖住排行榜\n      if (!c || c.arr.length < RK_PCT_MIN || !c.by.has(email)) return null;\n      const mine = c.by.get(email); let lo = 0, hi = c.arr.length;\n      while (lo < hi) { const m = (lo + hi) >> 1; if (c.arr[m] < mine) lo = m + 1; else hi = m; }\n      return Math.min(99, Math.max(1, Math.floor((lo / c.arr.length) * 100)));\n    }\n    // <<< v226-ranked-percentile\n    // GET /api/ranked/leaderboard：本季排行榜（前 leaderboardSize 名）；有登入就多回「我的名次」\n",
    "\n    }\n    // GET /api/ranked/leaderboard：本季排行榜（前 leaderboardSize 名）；有登入就多回「我的名次」\n"
   ],
   [
    "\n          size: cfg.leaderboardSize, minGames: _rkBoardMinGames(cfg), updatedAt: lb.at, myRank,\n          myPct: email ? await _rkPercentileOf(cfg, season._id, email) : null,   // ⭐v2.26\n          // ⚠ 白名單：不含 email\n",
    "\n          size: cfg.leaderboardSize, minGames: _rkBoardMinGames(cfg), updatedAt: lb.at, myRank,\n          // ⚠ 白名單：不含 email\n"
   ],
   [
    "\n    }\n    const _cmM = typeof _cmMatches !== 'undefined' ? _cmMatches : new Map();\n    const _rqPaused = (uid) => _mqBusy(_cmByUid, _cmM, uid, (t) => _cmSweep(t));   // ⭐v2.26 一般對戰已經找到對手 ⇒ 積分賽先暫停（規則見 v185 區塊）\n    /** ⭐v1.93 新加入的人只跟目前等待中的人比一次（O(n)），不重跑整個佇列。 */\n    function _rqTryPairOne(cfg, now, season, x) {\n      if (!x || _rqByUid.has(x.uid) || _rqPaused(x.uid) || !_rqStillEligible(cfg, season, x, now)) return;\n      let pick = null;\n      for (const y of _rqQueue.values()) {\n        if (y.uid === x.uid || _rqByUid.has(y.uid) || _rqPaused(y.uid) || !_rqStillEligible(cfg, season, y, now) || !_rqCanPair(cfg, x, y, now)) continue;\n        const dy = Math.abs(y.rating - x.rating), dp = pick ? Math.abs(pick.rating - x.rating) : Infinity;\n",
    "\n    }\n    /** ⭐v1.93 新加入的人只跟目前等待中的人比一次（O(n)），不重跑整個佇列。 */\n    function _rqTryPairOne(cfg, now, season, x) {\n      if (!x || _rqByUid.has(x.uid) || !_rqStillEligible(cfg, season, x, now)) return;\n      let pick = null;\n      for (const y of _rqQueue.values()) {\n        if (y.uid === x.uid || _rqByUid.has(y.uid) || !_rqStillEligible(cfg, season, y, now) || !_rqCanPair(cfg, x, y, now)) continue;\n        const dy = Math.abs(y.rating - x.rating), dp = pick ? Math.abs(pick.rating - x.rating) : Infinity;\n"
   ],
   [
    "\n      _rqPairDirty = false; _rqPairAt = now;\n      const waiting = [..._rqQueue.values()].filter((e) => !_rqByUid.has(e.uid) && !_rqPaused(e.uid) && _rqStillEligible(cfg, season, e, now)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n",
    "\n      _rqPairDirty = false; _rqPairAt = now;\n      const waiting = [..._rqQueue.values()].filter((e) => !_rqByUid.has(e.uid) && _rqStillEligible(cfg, season, e, now)).sort((x, y) => x.joinedAt - y.joinedAt);\n      const used = new Set();\n"
   ],
   [
    "\n        { const _left = _rqFledLeft(cfg, me.email, now); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23\n        if (_mqJoinBlocked(_cmByUid, _cmM, me.uid, (t) => _cmSweep(t))) return _rqErr(res, 409, 'ranked-busy', '一般對戰已經配對成功，正在進入對戰');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n",
    "\n        { const _left = _rqFledLeft(cfg, me.email, now); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n"
   ],
   [
    "\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) { _rqFlow.take(f); return res.json(_rqView(me.uid, cfg2, now2)); }   // ⭐v2.24 等待期間另一個分頁已經排進去 ⇒ 一樣要接手\n        if (_mqJoinBlocked(_cmByUid, _cmM, me.uid, (t) => _cmSweep(t))) return _rqErr(res, 409, 'ranked-busy', '一般對戰已經配對成功，正在進入對戰');\n        if (_rkBannedMem.has(me.email)) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');   // ⭐v1.99 等待期間被禁賽\n",
    "\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) { _rqFlow.take(f); return res.json(_rqView(me.uid, cfg2, now2)); }   // ⭐v2.24 等待期間另一個分頁已經排進去 ⇒ 一樣要接手\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        if (_rkBannedMem.has(me.email)) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');   // ⭐v1.99 等待期間被禁賽\n"
   ],
   [
    "\n    });\n    /** 查詢一次（積分賽的查詢與「兩邊一起查」共用）。 */\n    async function _rqPoll(me, body) {\n        if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.25 這個分頁的這一輪已經結束\n        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n",
    "\n    });\n    app.post('/api/ranked-match/poll', async (req, res) => {\n      try {\n        const me = await _rqAuth(req, res); if (!me) return;\n        if (!_rqFlow.live(me.uid, req.body)) return res.json(_rqIdle());   // ⭐v2.25 這個分頁的這一輪已經結束\n        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n"
   ],
   [
    "\n        // ⭐v1.95 這個人不在排隊、也沒有配對 ⇒ 輪詢沒有事可做：不讀設定、不讀賽季（停用時直接呼叫也零 DB）\n        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return _rqView(me.uid, null, now);\n        const _cg = _rkCfgGen;\n",
    "\n        // ⭐v1.95 這個人不在排隊、也沒有配對 ⇒ 輪詢沒有事可做：不讀設定、不讀賽季（停用時直接呼叫也零 DB）\n        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return res.json(_rqView(me.uid, null, now));\n        const _cg = _rkCfgGen;\n"
   ],
   [
    "\n          }\n          return _rqView(me.uid, cfg, now);\n        }\n",
    "\n          }\n          return res.json(_rqView(me.uid, cfg, now));\n        }\n"
   ],
   [
    "\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_ctx) return _rqView(me.uid, cfg, Date.now());\n        const season = _ctx.season;\n",
    "\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_ctx) return res.json(_rqView(me.uid, cfg, Date.now()));\n        const season = _ctx.season;\n"
   ],
   [
    "\n        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n        if (season === undefined) return _rqView(me.uid, cfg, now2);   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看\n        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(_ctx.cfg, season, e, now2)) {\n",
    "\n        // 停用、開放時段結束、換季 ⇒ 還在搜尋的人移出（已配到、已開打的照常完成與結算）\n        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看\n        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(_ctx.cfg, season, e, now2)) {\n"
   ],
   [
    "\n        _rqTryPair(_ctx.cfg, now2, false, season);\n        return _rqView(me.uid, _ctx.cfg, now2);\n    }\n    app.post('/api/ranked-match/poll', async (req, res) => {\n      try {\n        const me = await _rqAuth(req, res); if (!me) return;\n        res.json(await _rqPoll(me, req.body));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n    });\n    // ⭐v2.26 同時排一般對戰與積分賽時，兩邊一次查完 ⇒ 請求數與只排一種時一樣。body：{ casual: { cid }, ranked: { cid } }；回應＝一般對戰的狀態＋ ranked（讀不到 ⇒ null，前端下一次再看）\n    app.post('/api/casual-match/queue-poll', async (req, res) => {\n      try {\n        const me = await _cmAuth(req, res); if (!me) return;\n        const b = req.body || {}, casual = _cmPoll(me.uid, b.casual || {});\n        let ranked = null; try { ranked = await _rqPoll({ uid: me.uid, email: _rkEmail(me.email) }, b.ranked || {}); } catch (e) { /* 下一次再看 */ }\n        res.json({ ...casual, ranked });\n      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }\n    });\n",
    "\n        _rqTryPair(_ctx.cfg, now2, false, season);\n        res.json(_rqView(me.uid, _ctx.cfg, now2));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n    });\n"
   ],
   [
    "\n          _rqFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + RQ_CREATE_MS; _mqWon(m, _cmQueue); }   // ⭐v2.26 一般對戰的排隊到此結束\n        } else {\n",
    "\n          _rqFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + RQ_CREATE_MS; }\n        } else {\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }\n/** ⭐v6.755 同時排兩種時一次查完兩邊（server v2.26）：請求數與只排一種時一樣。伺服器還沒更新 ⇒ both＝false，呼叫端改成各查各的。 */\nexport async function matchPollBoth(flows: Record<MatchKind, MatchFlow | undefined>, signal?: AbortSignal): Promise<{ both: boolean; casual: CasualMatchResult; ranked: CasualMatchResult }> {\n  const cid = (k: MatchKind) => (flows[k] ? { cid: flows[k]!.cid } : {});\n  const r = await post('queue-poll', { casual: cid('casual'), ranked: cid('ranked') }, { who: (flows.casual ?? flows.ranked)?.who, signal });\n  if (!r.ok) return { both: r.code !== 'unsupported', casual: r, ranked: r };\n  const q = (r.view as CasualMatchView & { ranked?: CasualMatchView | null }).ranked;\n  return { both: true, casual: r, ranked: q?.casualMatchApi === 1 ? { ok: true, view: q } : { ok: false, message: '連線不穩或伺服器忙碌，請稍後再試', code: 'network', status: 0 } };\n}\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\n",
  "pairs": [
   [
    "\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }\n/** ⭐v6.755 同時排兩種時一次查完兩邊（server v2.26）：請求數與只排一種時一樣。伺服器還沒更新 ⇒ both＝false，呼叫端改成各查各的。 */\nexport async function matchPollBoth(flows: Record<MatchKind, MatchFlow | undefined>, signal?: AbortSignal): Promise<{ both: boolean; casual: CasualMatchResult; ranked: CasualMatchResult }> {\n  const cid = (k: MatchKind) => (flows[k] ? { cid: flows[k]!.cid } : {});\n  const r = await post('queue-poll', { casual: cid('casual'), ranked: cid('ranked') }, { who: (flows.casual ?? flows.ranked)?.who, signal });\n  if (!r.ok) return { both: r.code !== 'unsupported', casual: r, ranked: r };\n  const q = (r.view as CasualMatchView & { ranked?: CasualMatchView | null }).ranked;\n  return { both: true, casual: r, ranked: q?.casualMatchApi === 1 ? { ok: true, view: q } : { ok: false, message: '連線不穩或伺服器忙碌，請稍後再試', code: 'network', status: 0 } };\n}\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\n",
    "\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\n"
   ]
  ]
 },
 "src/lib/decks/DeckCoinPref.svelte": {
  "marker": "\n  //   ・獨立元件、自己的樣式：牌組編輯器桌機 CSS 有逐字指紋守衛（test-v6213），放在這裡不影響它（比照 DeckNotes）。\n  import FirstPrefPicker, { FIRST_PREF_DECK } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755 全站同一種選法\n  import { normalizeDeckCoinPref } from './coin-pref';\n  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）\n",
  "pairs": [
   [
    "\n  //   ・獨立元件、自己的樣式：牌組編輯器桌機 CSS 有逐字指紋守衛（test-v6213），放在這裡不影響它（比照 DeckNotes）。\n  import FirstPrefPicker, { FIRST_PREF_DECK } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755 全站同一種選法\n  import { normalizeDeckCoinPref } from './coin-pref';\n  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）\n",
    "\n  //   ・獨立元件、自己的樣式：牌組編輯器桌機 CSS 有逐字指紋守衛（test-v6213），放在這裡不影響它（比照 DeckNotes）。\n  import { DECK_COIN_PREF_OPTIONS, normalizeDeckCoinPref } from './coin-pref';\n  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）\n"
   ],
   [
    "\n\n<div class=\"dcp\">\n  <FirstPrefPicker options={FIRST_PREF_DECK} value={cur} onpick={(v) => onchange(v)} />\n  <p class=\"dcp-hint\">選這副牌組對戰或報名錦標賽時自動帶入；「不設定」＝每次自己選</p>\n</div>\n\n<style>\n  .dcp { margin: 0.35rem 0 0.5rem; }\n  .dcp-hint { margin: -4px 0 0; font-size: 0.78rem; color: var(--ui-text-muted); overflow-wrap: anywhere; }\n</style>\n",
    "\n\n<label class=\"dcp\">\n  <span class=\"dcp-label\">🪙 贏得擲硬幣時</span>\n  <select class=\"dcp-select\" aria-label=\"先後攻偏好\" value={cur}\n    onchange={(e) => onchange((e.target as HTMLSelectElement).value)}>\n    {#each DECK_COIN_PREF_OPTIONS as o (o.value)}<option value={o.value}>{o.label}</option>{/each}\n  </select>\n  <span class=\"dcp-hint\">選這副牌組對戰或報名錦標賽時自動帶入</span>\n</label>\n\n<style>\n  .dcp { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.6rem; margin: 0.35rem 0 0.5rem; font-size: 0.85rem; color: var(--ui-text-muted, #666); }\n  .dcp-label { white-space: nowrap; }\n  .dcp-select {\n    padding: 0.3rem 0.5rem; border-radius: 8px; font: inherit; font-size: 0.85rem; max-width: 100%;\n    border: 1px solid var(--ui-border, #ddd); background: var(--ui-input-bg, #fff); color: var(--ui-text, #222);\n  }\n  .dcp-select:focus { outline: 2px solid var(--ui-accent, #3dbb7a); outline-offset: 1px; }\n  .dcp-hint { font-size: 0.78rem; opacity: 0.85; min-width: 0; overflow-wrap: anywhere; }\n  /* 手機：觸控目標 ≥44px、iOS < 16px 聚焦會放大整個畫面 */\n  @media (max-width: 600px) {\n    .dcp-select { font-size: 16px; min-height: 44px; flex: 1 1 10rem; }\n    .dcp-hint { flex-basis: 100%; }\n  }\n</style>\n"
   ]
  ]
 },
 "src/lib/decks/DecksSyncBanner.svelte": {
  "marker": "\n    {#if onOpenAuth}\n      <button type=\"button\" class=\"dsb-btn\" onclick={onOpenAuth}>登入／建立帳號</button>\n    {/if}\n",
  "pairs": [
   [
    "\n    {#if onOpenAuth}\n      <button type=\"button\" class=\"dsb-btn\" onclick={onOpenAuth}>登入／建立帳號</button>\n    {/if}\n",
    "\n    {#if onOpenAuth}\n      <button type=\"button\" class=\"dsb-btn\" onclick={onOpenAuth}>登入／建帳</button>\n    {/if}\n"
   ]
  ]
 },
 "src/lib/decks/coin-pref.ts": {
  "marker": "\nexport const DECK_COIN_PREF_VALUES: readonly DeckCoinPref[] = ['random', 'first', 'second'];\n\n/**\n * 消毒：只有三個合法值會被採用，其餘（undefined、舊資料、匯入 JSON 的亂值）一律回 undefined。\n",
  "pairs": [
   [
    "\nexport const DECK_COIN_PREF_VALUES: readonly DeckCoinPref[] = ['random', 'first', 'second'];\n\n/**\n * 消毒：只有三個合法值會被採用，其餘（undefined、舊資料、匯入 JSON 的亂值）一律回 undefined。\n",
    "\nexport const DECK_COIN_PREF_VALUES: readonly DeckCoinPref[] = ['random', 'first', 'second'];\n\n/** 牌組編輯器下拉選單的顯示文字（'' ＝ 不設定）。 */\nexport const DECK_COIN_PREF_OPTIONS: readonly { value: '' | DeckCoinPref; label: string }[] = [\n  { value: '', label: '不設定（每次自己選）' },\n  { value: 'random', label: '🎲 隨機' },\n  { value: 'first', label: '⚡ 先攻' },\n  { value: 'second', label: '🛡️ 後攻' },\n];\n\n/**\n * 消毒：只有三個合法值會被採用，其餘（undefined、舊資料、匯入 JSON 的亂值）一律回 undefined。\n"
   ]
  ]
 },
 "src/lib/notify-core.ts": {
  "marker": "\n  return out;\n}\n\n/**\n * ⭐v6.755 對戰中要不要跳出「報到」視窗：我已報名、還沒報到、沒有棄賽或被衝突剔除、還沒截止的那一場（多場 ⇒ 先截止的先）。\n *   later[賽事 id]＝按過幾次「稍後」：一次 ⇒ 剩 60 秒時再提醒一次；兩次 ⇒ 不再提醒。\n */\nexport function pickCheckinEvent<E extends AlertEventLite & { dropped?: boolean; autoRemovedConflict?: boolean }>(events: readonly E[] | null | undefined, now: number, later: Record<string, number>): E | null {\n  const ok = (events ?? []).filter((e) => {\n    if (!e || !e._id || e.status !== 'checkin' || !e.registered || e.checkedIn || e.dropped || e.autoRemovedConflict) return false;\n    const left = (e.checkInDeadline ?? 0) - now, n = later[e._id] ?? 0;\n    return left > 0 && (n === 0 || (n === 1 && left <= 60000));\n  });\n  return ok.sort((a, b) => (a.checkInDeadline ?? 0) - (b.checkInDeadline ?? 0))[0] ?? null;\n}\n",
  "pairs": [
   [
    "\n  return out;\n}\n\n/**\n * ⭐v6.755 對戰中要不要跳出「報到」視窗：我已報名、還沒報到、沒有棄賽或被衝突剔除、還沒截止的那一場（多場 ⇒ 先截止的先）。\n *   later[賽事 id]＝按過幾次「稍後」：一次 ⇒ 剩 60 秒時再提醒一次；兩次 ⇒ 不再提醒。\n */\nexport function pickCheckinEvent<E extends AlertEventLite & { dropped?: boolean; autoRemovedConflict?: boolean }>(events: readonly E[] | null | undefined, now: number, later: Record<string, number>): E | null {\n  const ok = (events ?? []).filter((e) => {\n    if (!e || !e._id || e.status !== 'checkin' || !e.registered || e.checkedIn || e.dropped || e.autoRemovedConflict) return false;\n    const left = (e.checkInDeadline ?? 0) - now, n = later[e._id] ?? 0;\n    return left > 0 && (n === 0 || (n === 1 && left <= 60000));\n  });\n  return ok.sort((a, b) => (a.checkInDeadline ?? 0) - (b.checkInDeadline ?? 0))[0] ?? null;\n}\n",
    "\n  return out;\n}\n"
   ]
  ]
 },
 "src/lib/profile/PlayerProfileEditor.svelte": {
  "marker": "\n            class=\"ppe-stat-toggle is-engagement\"\n            class:is-off={!showPostEngagement}\n            aria-pressed={showPostEngagement}\n            title=\"公開牌組投稿的按讚與下載合計；點一下顯示／再點一下不顯示\"\n            onclick={() => { showPostEngagement = !showPostEngagement; postEngagementTouched = true; saveMsg = ''; }}\n          >投稿互動 {formatProfilePostEngagement(serverProfile.postEngagement) ?? '—'}</button>\n        </div>\n        {#if !collapsible || !collapsed}\n          <div class=\"ppe-pv-tip\">💡 點一下上方徽章即可切換；有刪除線＝名片上不顯示（按下方儲存後生效）</div>\n        {/if}\n",
  "pairs": [
   [
    "\n            class=\"ppe-stat-toggle is-engagement\"\n            class:is-off={!showPostEngagement}\n            aria-pressed={showPostEngagement}\n            title=\"公開牌組投稿的按讚與下載合計；點一下顯示／再點一下不顯示\"\n            onclick={() => { showPostEngagement = !showPostEngagement; postEngagementTouched = true; saveMsg = ''; }}\n          >投稿互動 {formatProfilePostEngagement(serverProfile.postEngagement) ?? '—'}</button>\n        </div>\n        {#if !collapsible || !collapsed}\n          <div class=\"ppe-pv-tip\">💡 點一下上方徽章即可切換；有刪除線＝名片上不顯示（按下方儲存後生效）</div>\n        {/if}\n",
    "\n            class=\"ppe-stat-toggle is-engagement\"\n            aria-pressed={showPostEngagement}\n            title=\"公開牌組投稿的按讚與下載合計\"\n            onclick={() => { showPostEngagement = !showPostEngagement; postEngagementTouched = true; saveMsg = ''; }}\n          >\n            <span>投稿互動 {formatProfilePostEngagement(serverProfile.postEngagement) ?? '—'}</span>\n            <span class=\"ppe-engagement-state\">{showPostEngagement ? '顯示' : '隱藏'}</span>\n          </button>\n        </div>\n        {#if !collapsible || !collapsed}\n          <div class=\"ppe-pv-tip\">💡 點一下上方統計徽章即可切換「顯示／不顯示」（按下方儲存後生效）</div>\n        {/if}\n"
   ],
   [
    "\n  .ppe-stat-toggle.is-engagement {\n    border-color: #507e80;\n",
    "\n  .ppe-stat-toggle.is-engagement {\n    flex-wrap: wrap;\n    gap: 4px;\n    min-height: 28px;\n    max-width: 100%;\n    overflow-wrap: anywhere;\n    border-color: #507e80;\n"
   ],
   [
    "\n    color: #c1edf0;\n  }\n",
    "\n    color: #c1edf0;\n  }\n  .ppe-engagement-state {\n    padding: 1px 5px;\n    border-radius: 999px;\n    background: #286a4c;\n    color: #fff;\n  }\n  .ppe-stat-toggle[aria-pressed='false'] .ppe-engagement-state {\n    background: #3e5148;\n    color: #f2f7f4;\n  }\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n  import { base } from '$app/paths';\n  import type { Deck } from '$lib/decks/types';\n",
  "pairs": [
   [
    "\n  import { base } from '$app/paths';\n  import type { Deck } from '$lib/decks/types';\n",
    "\n  import { base } from '$app/paths';\n  import { goto, preloadCode } from '$app/navigation';\n  import type { Deck } from '$lib/decks/types';\n"
   ],
   [
    "\n  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';\n  import { matchHub, matchView, startMatch } from '$lib/casual-match/match-hub-live';   // ⭐v6.755 配對由全站共用的管理員管：離開這一頁照樣排隊\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755\n  import { rankedTimeText } from './ranked-view';\n",
    "\n  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';\n  import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs, newMatchFlow } from '$lib/casual-match/match-api';\n  import { createRankedMatcher, saveRankedHandoff, takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import { rankedTimeText } from './ranked-view';\n"
   ],
   [
    "\n  import { VERSION } from '$lib/version';\n  import { LS_BATTLE_NAME, savedNick } from '$lib/account/account-store';\n",
    "\n  import { VERSION } from '$lib/version';\n  import { playSfx } from '$lib/audio/sfx';\n  import { loadAudioPrefs } from '$lib/audio/settings';\n  import { LS_BATTLE_NAME, savedNick } from '$lib/account/account-store';\n"
   ],
   [
    "\n\n  // 名稱、先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵（兩邊互通）；牌組是本頁自己記\n",
    "\n\n  const PREFS: { v: RankedFirstPref; t: string }[] = [{ v: 'random', t: '🎲 隨機' }, { v: 'first', t: '⚡ 先攻' }, { v: 'second', t: '🛡️ 後攻' }, { v: 'opponent', t: '🤝 對手決定' }];\n  // 名稱、先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵（兩邊互通）；牌組是本頁自己記\n"
   ],
   [
    "\n  const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 記不住不影響配對 */ } };\n  const isPref = (v: string): v is RankedFirstPref => (FIRST_PREF_BATTLE as readonly string[]).includes(v);\n\n",
    "\n  const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 記不住不影響配對 */ } };\n  const isPref = (v: string): v is RankedFirstPref => PREFS.some((p) => p.v === v);\n\n"
   ],
   [
    "\n\n  const NONE: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };\n  const entry = $derived($matchView.ranked);\n  const m = $derived(entry?.state ?? NONE);\n  let now = $state(Date.now());   // 等待秒數用本機時間往前推，不必每秒問伺服器\n  let verAsk = $state(false), verBusy = $state(false);   // 舊版網頁 ⇒ 先提示更新（同大廳建房／加入／自動配對）\n  let verPrompted = false, minVer: string | null = null;\n  const searching = $derived(m.view?.state === 'searching');\n  const found = $derived(m.view?.state === 'found');\n  const waited = $derived(Math.floor(((m.view?.waitedMs ?? 0) + Math.max(0, now - (entry?.at ?? now))) / 1000));\n\n  $effect(() => {\n    if (!searching) return;\n    now = Date.now();\n    const iv = setInterval(() => { now = Date.now(); }, 1000);\n",
    "\n\n  let m = $state<RankedMatcherState>({ view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' });\n  let viewAt = $state(0), now = $state(0);   // 收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）\n  let verAsk = $state(false), verBusy = $state(false);   // 舊版網頁 ⇒ 先提示更新（同大廳建房／加入／自動配對）\n  let verPrompted = false, minVer: string | null = null;\n  let title: string | null = null;\n  const restoreTitle = () => { if (title !== null) { try { document.title = title; } catch { /* noop */ } title = null; } };\n\n  let lastView: unknown = null, startedDeck: Deck | null = null, startedName = '';   // 排隊時用的牌組與名稱（交接到對戰頁要同一份；排隊中改了名片，下一場才用新名稱）\n  let enterUrl = '', slowEnter = $state(false);\n  const mt = createRankedMatcher({\n    begin: () => newMatchFlow(),\n    join: (f) => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked', f) : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n    poll: (f, signal) => casualMatchPoll('ranked', f, signal),\n    accept: (id, ok, f) => casualMatchAccept(id, ok, 'ranked', f),\n    leave: (keepalive, flow, auto) => { void casualMatchLeave({ keepalive, flow, auto }, 'ranked'); },\n    pollMs: casualMatchPollMs,\n    setTimer: (f, ms) => setTimeout(f, ms),\n    clearTimer: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),\n    onChange: (s) => { if (s.view !== lastView) { lastView = s.view; viewAt = now = Date.now(); } if (s.view?.state !== 'found') restoreTitle(); m = s; },\n    onFound: () => { try { title = document.title; document.title = '⚔️ 找到對手！'; } catch { /* noop */ } try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } },\n    onEnter: (view, flow) => {\n      restoreTitle();\n      const url = base + '/game?mode=online&ranked=1';\n      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: startedName, view, at: Date.now(), cid: flow?.cid, deck: $state.snapshot(startedDeck) as Deck });\n      enterUrl = url;\n      setTimeout(() => { slowEnter = true; }, 8000);\n      goto(url).catch(() => { window.location.href = url; });   // 網站剛更新過、程式檔載不到 ⇒ 整頁載入（交接資料還在 sessionStorage）\n    },\n  });\n  const searching = $derived(m.view?.state === 'searching');\n  const found = $derived(m.view?.state === 'found' ? m.view : null);\n  const waited = $derived(Math.floor(((m.view?.waitedMs ?? 0) + Math.max(0, now - viewAt)) / 1000));\n  const left = $derived(Math.max(0, Math.ceil(((found?.msLeft ?? 0) - Math.max(0, now - viewAt)) / 1000)));\n\n  $effect(() => {\n    if (!searching && !found) return;\n    const iv = setInterval(() => { now = Date.now(); }, 1000);\n"
   ],
   [
    "\n    // ⚠ 只依賴 uid：這裡面讀寫的其他狀態不可以讓它重跑（重跑會取消進行中的配對、重讀雲端牌組）\n    untrack(() => { deckSeq++; pull = null; pulling = false; decks = u ? readMemberDecksLocal(u) : []; });\n  });\n",
    "\n    // ⚠ 只依賴 uid：這裡面讀寫的其他狀態不可以讓它重跑（重跑會取消進行中的配對、重讀雲端牌組）\n    untrack(() => { deckSeq++; pull = null; pulling = false; mt.stop(false, true); decks = u ? readMemberDecksLocal(u) : []; });\n  });\n"
   ],
   [
    "\n    verAsk = false;\n    if (!name.trim()) { matchHub.message('ranked', '請輸入玩家名稱'); return; }\n    if (!deckOf(deckId)) { matchHub.message('ranked', '請先選擇牌組'); return; }\n    starting = true;\n",
    "\n    verAsk = false;\n    if (!name.trim()) { mt.setMessage('請輸入玩家名稱'); return; }\n    if (!deckOf(deckId)) { mt.setMessage('請先選擇牌組'); return; }\n    starting = true;\n"
   ],
   [
    "\n      const d = deckOf(deckId);\n      if (!d) { matchHub.message('ranked', '這副牌組已經不在了，請重新選擇'); deckId = ''; return; }\n      if (count(d) !== 60) { matchHub.message('ranked', '牌組必須剛好 60 張'); return; }\n      await startMatch('ranked', { uid: u, deck: $state.snapshot(d) as Deck, name: name.trim(), firstPref: pref });\n    } finally { starting = false; }\n",
    "\n      const d = deckOf(deckId);\n      if (!d) { mt.setMessage('這副牌組已經不在了，請重新選擇'); deckId = ''; return; }\n      if (count(d) !== 60) { mt.setMessage('牌組必須剛好 60 張'); return; }\n      void Promise.resolve(preloadCode(base + '/game')).catch(() => { /* 先載不到 ⇒ 換頁時再載 */ });\n      await mt.start();\n    } finally { starting = false; }\n"
   ],
   [
    "\n  onMount(() => {\n    const n = takeRankedNotice(); if (n) matchHub.message('ranked', '', n);\n    return showMatchInline('ranked');\n  });\n  onDestroy(() => { alive = false; deckSeq++; });\n</script>\n",
    "\n  onMount(() => {\n    loadAudioPrefs();   // 靜音與音量設定（不讀的話，設過靜音的人在這一頁仍會聽到提示音）\n    const n = takeRankedNotice(); if (n) mt.setMessage('', n);\n    const onVis = () => { if (document.visibilityState === 'visible') mt.wake(); };\n    const onHide = () => mt.stop(true);   // 關分頁／重新整理 ⇒ 不在佇列裡留 75 秒的幽靈（已經要進對戰時 stop 不做事）\n    document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', onHide);\n    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onHide); };\n  });\n  onDestroy(() => { alive = false; deckSeq++; restoreTitle(); mt.dispose(); });\n  /** 視窗一出現就把焦點放到「接受」（鍵盤與報讀使用者只有 15 秒）。 */\n  function focusFirst(node: HTMLElement) {\n    // ⭐v6.750 正在別的欄位打字（例如邊排隊邊改名片）⇒ 焦點只放到視窗本身，免得剛好按到空白或 Enter 就誤觸「接受」；再按 Tab 就到按鈕\n    const el = document.activeElement;\n    if (el instanceof HTMLElement && el.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable=\"true\"]')) { node.tabIndex = -1; node.style.outline = 'none'; node.focus(); }\n    else node.querySelector<HTMLElement>('button')?.focus();\n  }\n</script>\n"
   ],
   [
    "\n  {#if m.entered}\n    <div class=\"srch\" role=\"status\"><div class=\"ring\" aria-hidden=\"true\"></div><b>雙方都接受了</b><p class=\"hint\">正在進入對戰…</p></div>\n  {:else if m.view}\n",
    "\n  {#if m.entered}\n    <div class=\"srch\" role=\"status\"><div class=\"ring\" aria-hidden=\"true\"></div><b>雙方都接受了</b><p class=\"hint\">正在進入對戰…</p>{#if slowEnter}<button type=\"button\" class=\"cx\" onclick={() => { window.location.href = enterUrl; }}>太久沒反應？按這裡進入</button>{/if}</div>\n  {:else if m.view}\n"
   ],
   [
    "\n        <div class=\"t\">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>\n        <p class=\"hint\">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{entry?.deckName ?? ''}」<br />可以切換到網站其他頁面，照樣繼續配對；也可以同時排<a href=\"{base}/game?mode=online\">一般對戰</a>，先配到哪個就打哪個。</p>\n      {/if}\n",
    "\n        <div class=\"t\">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>\n        <p class=\"hint\">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{deckOf(deckId)?.name ?? ''}」<br />等待時可以繼續看本頁，離開本頁會取消配對</p>\n      {/if}\n"
   ],
   [
    "\n      {#if m.error}<p class=\"err\">{m.error}</p>{/if}\n      <button type=\"button\" class=\"cx\" onclick={() => matchHub.stop('ranked')}>取消配對</button>\n    </div>\n",
    "\n      {#if m.error}<p class=\"err\">{m.error}</p>{/if}\n      <button type=\"button\" class=\"cx\" onclick={() => mt.stop()}>取消配對</button>\n    </div>\n"
   ],
   [
    "\n    {#if !decks}<button type=\"button\" class=\"cx pull\" disabled={pulling} onclick={() => { void pullDecks(); }}>{pulling ? '讀取中…' : '📁 讀取我的牌組'}</button>{/if}\n    <FirstPrefPicker options={FIRST_PREF_BATTLE} value={pref} onpick={(v) => pickPref(v as RankedFirstPref)} />\n    {#if status.clockMin}<p class=\"hint left\">⏱ 每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n",
    "\n    {#if !decks}<button type=\"button\" class=\"cx pull\" disabled={pulling} onclick={() => { void pullDecks(); }}>{pulling ? '讀取中…' : '📁 讀取我的牌組'}</button>{/if}\n    <div class=\"f\" id=\"rk-fp\">贏得擲硬幣時</div>\n    <div class=\"fp\" role=\"group\" aria-labelledby=\"rk-fp\">\n      {#each PREFS as p (p.v)}<button type=\"button\" aria-pressed={pref === p.v} class:on={pref === p.v} onclick={() => pickPref(p.v)}>{p.t}</button>{/each}\n    </div>\n    {#if status.clockMin}<p class=\"hint left\">⏱ 每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n"
   ],
   [
    "\n\n<style>\n",
    "\n\n{#if found}\n  <div class=\"bk\" role=\"dialog\" aria-modal=\"true\" aria-label=\"找到對手\">\n    <div class=\"dlg\" use:focusFirst>\n      <h3>⚔️ 找到對手！</h3>\n      <p class=\"s\">雙方都接受後，才會顯示對手的名稱和階級。</p>\n      <p class=\"s\">剩下 {left} 秒</p>\n      <div class=\"bar\" aria-hidden=\"true\"><i style:width={Math.min(100, (left / 15) * 100) + '%'}></i></div>\n      {#if m.error}<p class=\"err\">{m.error}</p>{/if}\n      {#if found.accepted}\n        <p class=\"wait\">已接受，等待對手接受…</p>\n      {:else}\n        <div class=\"two\"><button type=\"button\" class=\"go\" disabled={m.answering} onclick={() => { void mt.answer(true); }}>接受</button><button type=\"button\" class=\"cx\" disabled={m.answering} onclick={() => { void mt.answer(false); }}>拒絕</button></div>\n      {/if}\n    </div>\n  </div>\n{/if}\n\n<style>\n"
   ],
   [
    "\n  .f { display: block; font-size: 13px; font-weight: 600; color: var(--ui-text-muted); margin: 0 0 10px; }\n  /* 16px：iPhone 上字小於 16px 的輸入框點下去會自動放大整頁 */\n  .f input, .f select { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin-top: 4px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 16px; font-weight: 500; text-overflow: ellipsis; }\n  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }\n",
    "\n  .f { display: block; font-size: 13px; font-weight: 600; color: var(--ui-text-muted); margin: 0 0 10px; }\n  #rk-fp { margin-bottom: 4px; }\n  /* 16px：iPhone 上字小於 16px 的輸入框點下去會自動放大整頁 */\n  .f input, .f select { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin-top: 4px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 16px; font-weight: 500; text-overflow: ellipsis; }\n  .fp { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }\n  .fp button { min-height: 44px; padding: 4px 2px; border-radius: 9px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer; }\n  .fp button.on { border-color: var(--ui-accent); background: var(--ui-accent-soft); color: var(--ui-accent); }\n  @media (max-width: 379px) { .fp { grid-template-columns: repeat(2, minmax(0, 1fr)); } }\n  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }\n"
   ],
   [
    "\n  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }\n  .uf { margin: 0 0 4px; padding: 12px; border-radius: 12px; border: 1px solid var(--ui-accent); background: var(--ui-bg-sunken); }\n",
    "\n  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }\n  /* 蓋過頂端列與手機底部導覽 */\n  .bk { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.55); }\n  .dlg { width: 100%; max-width: 340px; max-height: 100%; overflow: auto; box-sizing: border-box; padding: 20px; border-radius: 16px; border: 2px solid var(--ui-accent); background: var(--ui-bg-elev); color: var(--ui-text); text-align: center; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4); }\n  .dlg h3 { margin: 0 0 10px; font-size: 19px; }\n  .uf { margin: 0 0 4px; padding: 12px; border-radius: 12px; border: 1px solid var(--ui-accent); background: var(--ui-bg-sunken); }\n"
   ],
   [
    "\n  .uf .go { margin-top: 10px; box-sizing: border-box; text-align: center; text-decoration: none; }\n  .two { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 16px; }\n",
    "\n  .uf .go { margin-top: 10px; box-sizing: border-box; text-align: center; text-decoration: none; }\n  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }\n  .bar { height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); overflow: hidden; }\n  .bar i { display: block; height: 100%; background: var(--ui-accent); transition: width 1s linear; }\n  .wait { margin: 16px 0 0; font-weight: 700; }\n  .two { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 16px; }\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n  myRank?: number | null;\n  /** ⭐v6.755 自己的 PR（1～99；null＝還沒統計到或人數不足；舊伺服器沒有這個欄位） */\n  myPct?: number | null;\n  rows?: RankedBoardRow[];\n",
  "pairs": [
   [
    "\n  myRank?: number | null;\n  /** ⭐v6.755 自己的 PR（1～99；null＝還沒統計到或人數不足；舊伺服器沒有這個欄位） */\n  myPct?: number | null;\n  rows?: RankedBoardRow[];\n",
    "\n  myRank?: number | null;\n  rows?: RankedBoardRow[];\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-match-client.ts": {
  "marker": "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow, MatchKind } from '$lib/casual-match/match-api';\nimport { createPollSlot } from '../casual-match/poll-slot';\n",
  "pairs": [
   [
    "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow, MatchKind } from '$lib/casual-match/match-api';\nimport { createPollSlot } from '../casual-match/poll-slot';\n",
    "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow } from '$lib/casual-match/match-api';\nimport { createPollSlot } from '../casual-match/poll-slot';\n"
   ],
   [
    "\nexport const RANKED_ENTER_STATES: readonly CasualMatchState[] = ['host', 'wait-host', 'join'];\n\nexport const RANKED_DECLINED = '已拒絕這次配對';\n\n",
    "\nexport const RANKED_ENTER_STATES: readonly CasualMatchState[] = ['host', 'wait-host', 'join'];\n\n"
   ],
   [
    "\n  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };\n  let gen = 0, seq = 0, applied = 0, polling = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的\n  let timer: unknown = null, disposed = false;\n",
    "\n  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };\n  let gen = 0, seq = 0, applied = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的\n  let timer: unknown = null, disposed = false;\n"
   ],
   [
    "\n    if (g !== gen) return;\n    const n = ++seq, f = flow; polling++;\n    const r = await slot.run(g, (signal) => d.poll(f, signal), wake).finally(() => { polling--; });\n    if (!r || g !== gen) return;   // null＝已經有一個在路上（它回來會排下一次），或這一個被取代了\n",
    "\n    if (g !== gen) return;\n    const n = ++seq, f = flow, r = await slot.run(g, (signal) => d.poll(f, signal), wake);\n    if (!r || g !== gen) return;   // null＝已經有一個在路上（它回來會排下一次），或這一個被取代了\n"
   ],
   [
    "\n    isActive: active,\n    state: () => s.view?.state ?? 'idle',\n    /**\n     * ⭐v6.755 同時排兩種配對時，另一種查詢順便把這一種也查了：先拿票（這一種自己的下一次查詢先停掉），結果回來再交進來。\n     *   null＝這一種自己已經有查詢在路上，或正在回答接受／拒絕 ⇒ 不必順便查。feed(null)＝沒拿到 ⇒ 照原本的節奏自己查。\n     */\n    ticket(): { flow: MatchFlow | undefined; feed: (r: CasualMatchResult | null) => void } | null {\n      if (!active() || polling || s.answering || s.entered) return null;\n      const g = gen, n = ++seq; clear();\n      return { flow, feed: (r) => { if (g !== gen || s.entered) return; if (r && r.ok) apply(r.view, g, n); else if (timer === null) schedule(g); } };\n    },\n    async start() {\n",
    "\n    isActive: active,\n    async start() {\n"
   ],
   [
    "\n    },\n    /** ⭐v6.755 接續一輪已經在佇列裡的配對（不重新加入）。 */\n    adopt(view: CasualMatchView, f?: MatchFlow) { if (disposed || active() || s.busy || s.entered) return; flow = f; const g = ++gen, n = ++seq; apply(view, g, n); },\n    async answer(ok: boolean) {\n",
    "\n    },\n    async answer(ok: boolean) {\n"
   ],
   [
    "\n      s.answering = false;\n      if (!ok) { gen++; clear(); s.view = null; s.notice = RANKED_DECLINED; emit(); return; }\n      if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }\n",
    "\n      s.answering = false;\n      if (!ok) { gen++; clear(); s.view = null; s.notice = '已拒絕這次配對'; emit(); return; }\n      if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }\n"
   ],
   [
    "\nexport interface RankedHandoff { uid: string; deckId: string; firstPref: RankedFirstPref; name: string; view: CasualMatchView; at: number;\n  /** ⭐v6.755 哪一種配對（沒寫＝積分賽） */\n  kind?: MatchKind;\n  /** 整副牌組一起帶過去：對戰頁不必等雲端牌組同步完才能進房（建房時限只有 25 秒） */\n",
    "\nexport interface RankedHandoff { uid: string; deckId: string; firstPref: RankedFirstPref; name: string; view: CasualMatchView; at: number;\n  /** 整副牌組一起帶過去：對戰頁不必等雲端牌組同步完才能進房（建房時限只有 25 秒） */\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.755';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.755';\n",
    "\n */\nexport const VERSION = '6.754';\n"
   ]
  ]
 },
 "src/routes/+layout.svelte": {
  "marker": "\n  import AccountPanelHost from '$lib/account/AccountPanelHost.svelte';   // ⭐v6.733 帳號面板（名片／好友／通知）    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { matchDockOn } from '$lib/casual-match/match-dock-signal';   // ⭐v6.755 有在配對才載入配對小列\n  import { VERSION } from '$lib/version';\n",
  "pairs": [
   [
    "\n  import AccountPanelHost from '$lib/account/AccountPanelHost.svelte';   // ⭐v6.733 帳號面板（名片／好友／通知）    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { matchDockOn } from '$lib/casual-match/match-dock-signal';   // ⭐v6.755 有在配對才載入配對小列\n  import { VERSION } from '$lib/version';\n",
    "\n  import AccountPanelHost from '$lib/account/AccountPanelHost.svelte';   // ⭐v6.733 帳號面板（名片／好友／通知）    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n{@render children()}\n{#if $matchDockOn}{#await import('$lib/casual-match/MatchDock.svelte') then M}<M.default pathname={curPath} />{:catch}<p role=\"alert\" style=\"position:fixed;left:0;right:0;bottom:0;z-index:10000;margin:0;padding:12px 16px 76px;background:#7a1f1f;color:#fff;text-align:center\">配對畫面載入失敗，請重新整理頁面</p>{/await}{/if}\n{#if !isBattleDialogHostedByPage(curPath, base)}<BattleDialog />{/if}\n",
    "\n{@render children()}\n{#if !isBattleDialogHostedByPage(curPath, base)}<BattleDialog />{/if}\n"
   ]
  ]
 },
 "src/routes/cards/+page.svelte": {
  "marker": "\n  .filter-tag.active {\n    background: #236447;\n    color: #fff;\n    border-color: #236447;\n  }\n",
  "pairs": [
   [
    "\n  .filter-tag.active {\n    background: #236447;\n    color: #fff;\n    border-color: #236447;\n  }\n",
    "\n  .filter-tag.active {\n    background: #4f46e5;\n    color: #fff;\n    border-color: #4f46e5;\n  }\n"
   ],
   [
    "\n  .filter-type.active {\n    background: var(--type-bg, #236447);\n    color: var(--type-fg, #fff);   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */\n    border-color: var(--type-bg, #236447);\n  }\n",
    "\n  .filter-type.active {\n    background: var(--type-bg, #4f46e5);\n    color: var(--type-fg, #fff);   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */\n    border-color: var(--type-bg, #4f46e5);\n  }\n"
   ],
   [
    "\n    padding: 0.2rem 0.5rem;\n  }\n  .filter-stage.active {\n    background: #236447;\n    color: #fff;\n    border-color: #236447;\n  }\n",
    "\n    padding: 0.2rem 0.5rem;\n    border-color: #6c5a8a;\n  }\n  .filter-stage.active {\n    background: #6c5a8a;\n    color: #fff;\n  }\n"
   ],
   [
    "\n    padding: 0.2rem 0.5rem;\n  }\n  .filter-mark.active {\n    background: #236447;\n    color: #fff;\n    border-color: #236447;\n  }\n",
    "\n    padding: 0.2rem 0.5rem;\n    border-color: #5a7a8a;\n  }\n  .filter-mark.active {\n    background: #5a7a8a;\n    color: #fff;\n  }\n"
   ],
   [
    "\n    }\n    .filterToggle.hasActive { border-color: #236447; color: #236447; background: #e4f0e9; }\n    /* 展開後的篩選鈕至少 36px 高（原本約 27～30px，站長手機清單第 5 項） */\n",
    "\n    }\n    .filterToggle.hasActive { border-color: #4f46e5; color: #4f46e5; background: #eef2ff; }\n    /* 展開後的篩選鈕至少 36px 高（原本約 27～30px，站長手機清單第 5 項） */\n"
   ],
   [
    "\n    .filter-tag, .filter-type { color: var(--ui-text); }\n    .filter-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    .filter-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }\n    .filter-stage { border-color: var(--ui-border); }\n    .filter-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    .filter-mark { border-color: var(--ui-border); }\n    .filter-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    .tagLabel { color: var(--ui-text-muted); }\n",
    "\n    .filter-tag, .filter-type { color: var(--ui-text); }\n    .filter-tag.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }\n    .filter-type.active { background: var(--type-bg, #4f46e5); border-color: var(--type-bg, #4f46e5); color: var(--type-fg, #fff); }\n    .filter-stage { border-color: #8a77aa; }\n    .filter-stage.active { background: #6c5a8a; border-color: #6c5a8a; color: #fff; }\n    .filter-mark { border-color: #6f8f9f; }\n    .filter-mark.active { background: #5a7a8a; border-color: #5a7a8a; color: #fff; }\n    .tagLabel { color: var(--ui-text-muted); }\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .filter-type { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .filter-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) .filter-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }\n  :global(html:not([data-ui-wide])) .filter-stage { border-color: var(--ui-border); }\n  :global(html:not([data-ui-wide])) .filter-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) .filter-mark { border-color: var(--ui-border); }\n  :global(html:not([data-ui-wide])) .filter-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) .tagLabel { color: var(--ui-text-muted); }\n",
    "\n  :global(html:not([data-ui-wide])) .filter-type { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .filter-tag.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }\n  :global(html:not([data-ui-wide])) .filter-type.active { background: var(--type-bg, #4f46e5); border-color: var(--type-bg, #4f46e5); color: var(--type-fg, #fff); }\n  :global(html:not([data-ui-wide])) .filter-stage { border-color: #8a77aa; }\n  :global(html:not([data-ui-wide])) .filter-stage.active { background: #6c5a8a; border-color: #6c5a8a; color: #fff; }\n  :global(html:not([data-ui-wide])) .filter-mark { border-color: #6f8f9f; }\n  :global(html:not([data-ui-wide])) .filter-mark.active { background: #5a7a8a; border-color: #5a7a8a; color: #fff; }\n  :global(html:not([data-ui-wide])) .tagLabel { color: var(--ui-text-muted); }\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n\n  /* ⭐v6.755 分頁＝底線（排序、篩選＝圓角按鈕），兩種不再長得一樣 */\n  .tabs { display: flex; align-items: center; gap: 4px 18px; margin-bottom: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--ui-border); }\n  .tabs > button { min-height: 40px; padding: 6px 2px; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; background: transparent; cursor: pointer; font: inherit; color: inherit; font-size: .85rem; }\n  .tabs > button.active { border-bottom-color: var(--ui-accent); font-weight: 700; }\n  button.primary { background: rgba(80,140,255,.9); border-color: transparent; color: #fff; font-weight: 600; }\n",
  "pairs": [
   [
    "\n\n  /* ⭐v6.755 分頁＝底線（排序、篩選＝圓角按鈕），兩種不再長得一樣 */\n  .tabs { display: flex; align-items: center; gap: 4px 18px; margin-bottom: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--ui-border); }\n  .tabs > button { min-height: 40px; padding: 6px 2px; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; background: transparent; cursor: pointer; font: inherit; color: inherit; font-size: .85rem; }\n  .tabs > button.active { border-bottom-color: var(--ui-accent); font-weight: 700; }\n  button.primary { background: rgba(80,140,255,.9); border-color: transparent; color: #fff; font-weight: 600; }\n",
    "\n\n  .tabs { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }\n  .tabs > button { padding: 5px 14px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; font: inherit; color: inherit; font-size: .85rem; }\n  .tabs > button.active { background: rgba(128,128,128,.18); font-weight: 600; }\n  button.primary { background: rgba(80,140,255,.9); border-color: transparent; color: #fff; font-weight: 600; }\n"
   ],
   [
    "\n    }\n    .sorts button, .pager button { color: var(--ui-text); border-color: var(--ui-border); }\n    .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n",
    "\n    }\n    .sorts button, .pager button, .tabs > button { color: var(--ui-text); border-color: var(--ui-border); }\n    .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .pager button,\n  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n",
    "\n  :global(html:not([data-ui-wide])) .pager button,\n  :global(html:not([data-ui-wide])) .tabs > button { color: var(--ui-text); border-color: var(--ui-border); }\n  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n"
   ],
   [
    "\n  /* v6.629：投稿主要按鈕固定森林綠白字，不沿用深色主題的淡綠底深字。 */\n  .tabs > button.primary.post-submit-cta { background: #236447; color: #fff; border: 0; border-radius: 999px; padding: 6px 16px; margin: 0 0 8px; font-weight: 700; }\n  /* <<< v6629-post-cta */\n",
    "\n  /* v6.629：投稿主要按鈕固定森林綠白字，不沿用深色主題的淡綠底深字。 */\n  .tabs > button.primary.post-submit-cta { background: #236447; color: #fff; border-color: #236447; }\n  /* <<< v6629-post-cta */\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';   // ⭐v6.599 牌組先後攻偏好（唯一判準）\n  import DeckToolRow from '$lib/decks/DeckToolRow.svelte';   // ⭐v6.755\n  import DeckCoinPref from '$lib/decks/DeckCoinPref.svelte';      // ⭐v6.599 先後攻偏好選單（獨立元件、自己的樣式）\n",
  "pairs": [
   [
    "\n  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';   // ⭐v6.599 牌組先後攻偏好（唯一判準）\n  import DeckToolRow from '$lib/decks/DeckToolRow.svelte';   // ⭐v6.755\n  import DeckCoinPref from '$lib/decks/DeckCoinPref.svelte';      // ⭐v6.599 先後攻偏好選單（獨立元件、自己的樣式）\n",
    "\n  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';   // ⭐v6.599 牌組先後攻偏好（唯一判準）\n  import DeckCoinPref from '$lib/decks/DeckCoinPref.svelte';      // ⭐v6.599 先後攻偏好選單（獨立元件、自己的樣式）\n"
   ],
   [
    "\n          <div class=\"deck-actions\">\n            <!-- ⭐v6.755 分成三排、每一顆等寬（排版在 DeckToolRow）；完整名稱放在 aria-label 與 title -->\n            {#snippet exportRest()}\n              <button class=\"small\" onclick={openTextExport} disabled={!active || active.entries.length === 0} aria-label=\"匯出文字/圖片\">文字／圖片</button>\n              <button class=\"small\" onclick={exportDeckSheet} disabled={!active || active.entries.length === 0 || !poolReady} aria-label=\"匯出套牌構築表\" title=\"產生可列印的套牌構築表（道館賽報名用）\">構築表</button>\n              <button class=\"small\" onclick={exportJson} aria-label=\"匯出 JSON\">JSON</button>\n            {/snippet}\n            {#if isPresetActive}\n              <span class=\"preset-badge\" title=\"內建預組，僅供檢視\">🔒 預組（唯讀）</span>\n              <DeckToolRow label=\"匯出\">{@render exportRest()}</DeckToolRow>\n              <DeckToolRow label=\"管理\"><button class=\"small primary\" onclick={copyPresetToMine} aria-label=\"複製到我的牌組\" title=\"複製到我的牌組，就可以修改\">複製</button></DeckToolRow>\n            {:else}\n              <DeckToolRow label=\"匯入\">\n                <!-- v4.970：直接貼官網代碼匯入（XXXXXX-XXXXXX-XXXXXX 格式），透過 Oracle backend 爬解 -->\n                <button class=\"small primary\" onclick={importFromTwOfficialCode} disabled={!poolReady || twCodeImportLoading} aria-label=\"官網代碼匯入\" title=\"貼上台灣官網牌組代碼（如 BYkvfk-zjikXf-SGtfpc）自動匯入\">{twCodeImportLoading ? '⏳ 解析中…' : '官網代碼'}</button>\n                <!-- v4.972：官網代碼匯入取代了書籤工具流程，舊按鈕隱藏但保留 code -->\n                <button class=\"small primary\" hidden onclick={openOfficialImport} disabled={!poolReady} title=\"從官方訓練家網站一鍵匯入牌組（首次需設定書籤）\">🔖 從官方匯入</button>\n                <button class=\"small\" onclick={openTextImport} disabled={!poolReady} aria-label=\"匯入文字\" title=\"貼上 PTCG 文字格式（包含官方訓練家網站可透過下方書籤工具一鍵匯入）\">文字</button>\n                <label class=\"small file\" aria-label=\"匯入 JSON\">\n                  JSON\n                  <input type=\"file\" accept=\"application/json\" onchange={onFileChosen} />\n                </label>\n              </DeckToolRow>\n              <DeckToolRow label=\"匯出\">\n                <!-- v4.973：匯出此牌組成官網代碼（會寫入官網 DB，client 端先 confirm 警告） -->\n                <button class=\"small\" onclick={exportToTwOfficialCode} disabled={!active || activeEntries.length === 0 || twCodeExportLoading} aria-label=\"匯出為官網代碼\" title=\"把此牌組發行到官方訓練家網站並取得分享代碼（會在官網永久留下紀錄）\">{twCodeExportLoading ? '⏳ 發行中…' : '官網代碼'}</button>\n                {@render exportRest()}\n              </DeckToolRow>\n              <DeckToolRow label=\"管理\">\n                <button class=\"small\" onclick={copyPresetToMine} title=\"複製一份這副牌組（做 A／B 版用）\">複製一份</button>\n                <button class=\"small danger\" onclick={clearDeck}>清空</button>\n              </DeckToolRow>\n            {/if}\n",
    "\n          <div class=\"deck-actions\">\n            {#if isPresetActive}\n              <span class=\"preset-badge\" title=\"內建預組，僅供檢視\">🔒 預組（唯讀）</span>\n              <button class=\"small\" onclick={copyPresetToMine}>📋 複製到我的牌組</button>\n              <button class=\"small\" onclick={openTextExport} disabled={!active || active.entries.length === 0}>🖼️ 匯出文字/圖片</button>\n              <button class=\"small\" onclick={exportDeckSheet} disabled={!active || active.entries.length === 0 || !poolReady} title=\"產生可列印的套牌構築表（道館賽報名用）\">📋 匯出套牌構築表</button>\n              <button class=\"small\" onclick={exportJson}>💾 匯出 JSON</button>\n            {:else}\n              <button class=\"small\" onclick={copyPresetToMine} title=\"複製一份這副牌組（做 A／B 版用）\">📋 複製一份</button>\n              <button class=\"small\" onclick={openTextExport} disabled={!active || active.entries.length === 0}>🖼️ 匯出文字/圖片</button>\n              <button class=\"small\" onclick={exportDeckSheet} disabled={!active || active.entries.length === 0 || !poolReady} title=\"產生可列印的套牌構築表（道館賽報名用）\">📋 匯出套牌構築表</button>\n              <button class=\"small\" onclick={openTextImport} disabled={!poolReady} title=\"貼上 PTCG 文字格式（包含官方訓練家網站可透過下方書籤工具一鍵匯入）\">📝 匯入文字</button>\n              <!-- v3.83: 提供顯眼的官方匯入入口，避免玩家找不到（書籤教學原本藏在「匯入文字」modal 摺疊區內） -->\n              <!-- v4.972：官網代碼匯入(🎫)取代了書籤工具流程，舊按鈕隱藏但保留 code -->\n              <button class=\"small primary\" hidden onclick={openOfficialImport} disabled={!poolReady} title=\"從官方訓練家網站一鍵匯入牌組（首次需設定書籤）\">🔖 從官方匯入</button>\n              <!-- v4.970：直接貼官網代碼匯入（XXXXXX-XXXXXX-XXXXXX 格式），透過 Oracle backend 爬解 -->\n              <button class=\"small primary\" onclick={importFromTwOfficialCode} disabled={!poolReady || twCodeImportLoading} title=\"貼上台灣官網牌組代碼（如 BYkvfk-zjikXf-SGtfpc）自動匯入\">\n                {twCodeImportLoading ? '⏳ 解析中…' : '🎫 官網代碼匯入'}\n              </button>\n              <!-- v4.973：匯出此牌組成官網代碼（會寫入官網 DB，client 端先 confirm 警告） -->\n              <button class=\"small primary\" onclick={exportToTwOfficialCode} disabled={!active || activeEntries.length === 0 || twCodeExportLoading} title=\"把此牌組發行到官方訓練家網站並取得分享代碼（會在官網永久留下紀錄）\">\n                {twCodeExportLoading ? '⏳ 發行中…' : '📤 匯出為官網代碼'}\n              </button>\n              <button class=\"small\" onclick={exportJson}>💾 匯出 JSON</button>\n              <label class=\"small file\">\n                📂 匯入 JSON\n                <input type=\"file\" accept=\"application/json\" onchange={onFileChosen} />\n              </label>\n              <button class=\"small danger\" onclick={clearDeck}>🗑️ 清空</button>\n            {/if}\n"
   ],
   [
    "\n  .pk-chip-tag { color: #4b5563; }\n  .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n\n",
    "\n  .pk-chip-tag { color: #4b5563; }\n  .pk-chip-tag.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }\n\n"
   ],
   [
    "\n  .pk-chip-type.active {\n    background: var(--type-bg, var(--ui-chip-active-bg));\n    color: var(--type-fg, var(--ui-chip-active-text));   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */\n    border-color: var(--type-bg, var(--ui-chip-active-bg));\n  }\n",
    "\n  .pk-chip-type.active {\n    background: var(--type-bg, #4f46e5);\n    color: var(--type-fg, #fff);   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */\n    border-color: var(--type-bg, #4f46e5);\n  }\n"
   ],
   [
    "\n  /* Stage chips */\n  .pk-chip-stage { font-size: 0.75rem; }\n  .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n\n  /* Regulation mark chips */\n  .pk-chip-mark { font-size: 0.75rem; }\n  .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n\n",
    "\n  /* Stage chips */\n  .pk-chip-stage { border-color: #6c5a8a; font-size: 0.75rem; }\n  .pk-chip-stage.active { background: #6c5a8a; color: #fff; border-color: #6c5a8a; }\n\n  /* Regulation mark chips */\n  .pk-chip-mark { border-color: #5a7a8a; font-size: 0.75rem; }\n  .pk-chip-mark.active { background: #5a7a8a; color: #fff; border-color: #5a7a8a; }\n\n"
   ],
   [
    "\n    }\n    .pk-filter-toggle.has-active { border-color: var(--ui-accent); color: var(--ui-link); background: var(--ui-accent-soft); }\n    /* 觸控目標（站長手機清單第 5 項）：篩選鈕 36px、其餘按鈕與輸入框 40px 高；摺疊標題用上下內距放大可點範圍 */\n",
    "\n    }\n    .pk-filter-toggle.has-active { border-color: #4f46e5; color: #4f46e5; background: #eef2ff; }\n    /* 觸控目標（站長手機清單第 5 項）：篩選鈕 36px、其餘按鈕與輸入框 40px 高；摺疊標題用上下內距放大可點範圍 */\n"
   ],
   [
    "\n    .pk-chip-tag, .pk-chip-type { color: var(--ui-text); }\n    .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    .pk-chip-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }\n    .pk-chip-stage { border-color: var(--ui-border); }\n    .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    .pk-chip-mark { border-color: var(--ui-border); }\n    .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n    button.small, label.file, button.icon {\n",
    "\n    .pk-chip-tag, .pk-chip-type { color: var(--ui-text); }\n    .pk-chip-tag.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }\n    .pk-chip-type.active { background: var(--type-bg, #4f46e5); border-color: var(--type-bg, #4f46e5); color: var(--type-fg, #fff); }\n    .pk-chip-stage { border-color: #8a77aa; }\n    .pk-chip-stage.active { background: #6c5a8a; border-color: #6c5a8a; color: #fff; }\n    .pk-chip-mark { border-color: #6f8f9f; }\n    .pk-chip-mark.active { background: #5a7a8a; border-color: #5a7a8a; color: #fff; }\n    button.small, label.file, button.icon {\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .pk-chip-type { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) .pk-chip-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }\n  :global(html:not([data-ui-wide])) .pk-chip-stage { border-color: var(--ui-border); }\n  :global(html:not([data-ui-wide])) .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) .pk-chip-mark { border-color: var(--ui-border); }\n  :global(html:not([data-ui-wide])) .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  :global(html:not([data-ui-wide])) button.small,\n",
    "\n  :global(html:not([data-ui-wide])) .pk-chip-type { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .pk-chip-tag.active { background: #4f46e5; border-color: #4f46e5; color: #fff; }\n  :global(html:not([data-ui-wide])) .pk-chip-type.active { background: var(--type-bg, #4f46e5); border-color: var(--type-bg, #4f46e5); color: var(--type-fg, #fff); }\n  :global(html:not([data-ui-wide])) .pk-chip-stage { border-color: #8a77aa; }\n  :global(html:not([data-ui-wide])) .pk-chip-stage.active { background: #6c5a8a; border-color: #6c5a8a; color: #fff; }\n  :global(html:not([data-ui-wide])) .pk-chip-mark { border-color: #6f8f9f; }\n  :global(html:not([data-ui-wide])) .pk-chip-mark.active { background: #5a7a8a; border-color: #5a7a8a; color: #fff; }\n  :global(html:not([data-ui-wide])) button.small,\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  } from '$lib/game/room';\n  import CheckinPopup from '$lib/tournament/CheckinPopup.svelte';   // ⭐v6.755\n  import { pickCheckinEvent } from '$lib/notify-core';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE, FIRST_PREF_TOURN } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755 全站同一種先後攻選法\n  import { matchHub, matchView, setMatchHost, startMatch } from '$lib/casual-match/match-hub-live';   // ⭐v6.755 排隊與接受由全站共用的管理員管\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchPoll, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, newMatchFlow, MATCH_ACCOUNT_CHANGED, type MatchFlow, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n",
  "pairs": [
   [
    "\n  } from '$lib/game/room';\n  import CheckinPopup from '$lib/tournament/CheckinPopup.svelte';   // ⭐v6.755\n  import { pickCheckinEvent } from '$lib/notify-core';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE, FIRST_PREF_TOURN } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755 全站同一種先後攻選法\n  import { matchHub, matchView, setMatchHost, startMatch } from '$lib/casual-match/match-hub-live';   // ⭐v6.755 排隊與接受由全站共用的管理員管\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchPoll, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, newMatchFlow, MATCH_ACCOUNT_CHANGED, type MatchFlow, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n",
    "\n  } from '$lib/game/room';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, newMatchFlow, MATCH_ACCOUNT_CHANGED, type MatchFlow, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n"
   ],
   [
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, rankedHandoffCid, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, type RankedHandoff } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, rankedHandoffCid, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, rankedUnfinishedRoom } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n  let tAlertMatch = $state<any>(null);\n  // ⭐v6.755 對戰中的報到視窗\n  let tAlertEvents = $state<any[]>([]), tCheckinLater = $state<Record<string, number>>({}), tCheckinDone = $state<any>(null);\n  let tCheckinBusy = $state(false), tCheckinPopErr = $state('');\n  let tAlertOffset = $state(0);\n",
    "\n  let tAlertMatch = $state<any>(null);\n  let tAlertOffset = $state(0);\n"
   ],
   [
    "\n            if (r?.serverNow) tAlertOffset = r.serverNow - Date.now();\n            tAlertNow = Date.now() + tAlertOffset;\n            if (Array.isArray(r?.events)) tAlertEvents = r.events;   // ⭐v6.755 對戰中的報到視窗（同一發回應，不多查）；時間先更新，免得剛打開時算錯\n            notifyScan(r?.events ?? [], tAlertMatch, Date.now() + tAlertOffset);   // v6.022 人在其他頁也能收到\n",
    "\n            if (r?.serverNow) tAlertOffset = r.serverNow - Date.now();\n            notifyScan(r?.events ?? [], tAlertMatch, Date.now() + tAlertOffset);   // v6.022 人在其他頁也能收到\n"
   ],
   [
    "\n      if (tAlertTickTimer) { clearInterval(tAlertTickTimer); tAlertTickTimer = null; }\n      tAlertMatch = null; tAlertEvent = null; tAlertEvents = [];\n    }\n  });\n  // >>> v6755-battle-checkin\n  const tCheckinEv = $derived(isTournament ? null : pickCheckinEvent(tAlertEvents, tAlertNow, tCheckinLater));\n  const tCheckinPop = $derived(isTournament || tAlertReady ? null : tCheckinDone ?? tCheckinEv);   // 可以進場的橫幅在同一個位置而且更急 ⇒ 讓開\n  const tCheckinPopId = $derived(tCheckinPop && !tCheckinDone ? tCheckinPop._id : '');\n  $effect(() => { if (!tCheckinDone) return; const id = setTimeout(() => { tCheckinDone = null; }, 8000); return () => clearTimeout(id); });\n  const tAlertUid = $derived(firebaseUser?.uid ?? '');\n  $effect(() => { void tAlertUid; untrack(() => { tAlertEvents = []; tCheckinDone = null; tCheckinLater = {}; tCheckinPopErr = ''; }); });   // 換帳號 ⇒ 全部重來\n  $effect(() => { if (tCheckinPopId) { tCheckinPopErr = ''; try { playSfx('match-found'); } catch { /* 音效不影響報到 */ } } });\n  async function tCheckinInBattle(): Promise<void> {\n    const ev = tCheckinEv;\n    if (!ev || tCheckinBusy) return;\n    tCheckinBusy = true; tCheckinPopErr = '';\n    try {\n      const r = await tApi('/checkin', { eventId: ev._id, ver: VERSION });\n      if (r?.error) { tCheckinPopErr = r.error; return; }\n      tAlertEvents = tAlertEvents.map((e: any) => (e._id === ev._id ? { ...e, checkedIn: true } : e));\n      tCheckinLater = { ...tCheckinLater, [ev._id]: 2 };   // 報到前送出、現在才回來的清單不可以讓視窗再跳一次\n      tCheckinDone = ev;\n    } catch (e: any) { tCheckinPopErr = '報到失敗：' + (e?.message ?? e); }\n    finally { tCheckinBusy = false; }\n  }\n  function tCheckinPopLater(): void {\n    if (tCheckinDone) { tCheckinDone = null; return; }\n    if (tCheckinEv) tCheckinLater = { ...tCheckinLater, [tCheckinEv._id]: (tCheckinEv.checkInDeadline - tAlertNow <= 60000 ? 1 : tCheckinLater[tCheckinEv._id] ?? 0) + 1 };\n  }\n  // <<< v6755-battle-checkin\n  // v5.585 倒數格式化：>1天顯示「X 天 HH:MM:SS」，否則 HH:MM:SS\n",
    "\n      if (tAlertTickTimer) { clearInterval(tAlertTickTimer); tAlertTickTimer = null; }\n      tAlertMatch = null; tAlertEvent = null;\n    }\n  });\n  // v5.585 倒數格式化：>1天顯示「X 天 HH:MM:SS」，否則 HH:MM:SS\n"
   ],
   [
    "\n    // 正在自動配對（排隊／找到對手／進房中）時不跳邀請，免得兩條進房流程打架\n    !isTournament && !isTReplay && mode === 'online' && onlineStep === 'join' && (cmView?.state ?? 'idle') === 'idle' && !$matchView.casual?.state.view && !$matchView.ranked?.state.view\n      ? pickRoomInvite(roomInvites, inviteRooms, inviteDismissed, Date.now(), myUid)\n",
    "\n    // 正在自動配對（排隊／找到對手／進房中）時不跳邀請，免得兩條進房流程打架\n    !isTournament && !isTReplay && mode === 'online' && onlineStep === 'join' && (cmView?.state ?? 'idle') === 'idle'\n      ? pickRoomInvite(roomInvites, inviteRooms, inviteDismissed, Date.now(), myUid)\n"
   ],
   [
    "\n    if (!roomNameInput.trim()) { onlineError = '請輸入房間名稱'; return; }\n    if (typeof cmActive !== 'undefined' && cmActive) cmStop();   // ⭐v6.645 自己開房／進房 ⇒ 取消自動配對（typeof：守衛會單獨抽這支函式實跑）\n    if (typeof matchHub !== 'undefined') matchHub.stopAll('已經進入對戰房間，配對已取消');   // ⭐v6.755\n    onlineLoading = true; onlineError = '';\n    try {\n",
    "\n    if (!roomNameInput.trim()) { onlineError = '請輸入房間名稱'; return; }\n    if (typeof cmActive !== 'undefined' && cmActive) cmStop();   // ⭐v6.645 自己開房／進房 ⇒ 取消自動配對（typeof：守衛會單獨抽這支函式實跑）\n    onlineLoading = true; onlineError = '';\n    try {\n"
   ],
   [
    "\n    if (!joinInput.trim()) { onlineError = '請輸入房號'; return; }\n    if (typeof cmActive !== 'undefined' && cmActive) cmStop();   // ⭐v6.645 自己開房／進房 ⇒ 取消自動配對（typeof：守衛會單獨抽這支函式實跑）\n    if (typeof matchHub !== 'undefined') matchHub.stopAll('已經進入對戰房間，配對已取消');   // ⭐v6.755\n    onlineLoading = true; onlineError = '';\n    try {\n",
    "\n    if (!joinInput.trim()) { onlineError = '請輸入房號'; return; }\n    if (typeof cmActive !== 'undefined' && cmActive) cmStop();   // ⭐v6.645 自己開房／進房 ⇒ 取消自動配對（typeof：守衛會單獨抽這支函式實跑）\n    onlineLoading = true; onlineError = '';\n    try {\n"
   ],
   [
    "\n   */\n  const cmEntryUrl = typeof location !== 'undefined' && new URLSearchParams(location.search).get('match') === '1';   // ⭐v6.755 一般對戰在別的頁面配對成功後換過來\n  let rkHandoffWait = $state((rkEntryUrl || cmEntryUrl) && casualMatchAvailable() && hasRankedHandoff(Date.now()));   // 一打開就蓋住畫面，等登入狀態回來（約一秒內）\n  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCid: string | null = null;\n",
    "\n   */\n  let rkHandoffWait = $state(rkEntryUrl && casualMatchAvailable() && hasRankedHandoff(Date.now()));   // 一打開就蓋住畫面，等登入狀態回來（約一秒內）\n  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCid: string | null = null;\n"
   ],
   [
    "\n  let rkHandoffDeck: { gen: number; deck: Deck } | null = null;\n  /** ⭐v6.755 雙方都接受時人就在對戰頁 ⇒ 原地接手，不必重新載入；正在看回放、觀戰、錦標賽 ⇒ 不接（由管理員整頁換過去）。 */\n  function cmHostHere(h: RankedHandoff): boolean {\n    if (isTournament || isTReplay || game || onlineStep === 'room' || rkHandoffWait || !firebaseUser || firebaseUser.uid !== h.uid) return false;\n    mode = 'online'; onlineStep = 'join';\n    cmTakeOver(h);\n    return true;\n  }\n  if (rkHandoffWait) {\n",
    "\n  let rkHandoffDeck: { gen: number; deck: Deck } | null = null;\n  if (rkHandoffWait) {\n"
   ],
   [
    "\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCid !== null) { const c = rkLateCid; rkLateCid = null; if (uid) void casualMatchLeave({ fail: true, ...(c ? { flow: newMatchFlow(c), auto: true } : {}) }, cmEntryUrl ? 'casual' : 'ranked'); return; }\n    if (!rkHandoffWait) return;\n",
    "\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCid !== null) { const c = rkLateCid; rkLateCid = null; if (uid) void casualMatchLeave({ fail: true, ...(c ? { flow: newMatchFlow(c), auto: true } : {}) }, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n"
   ],
   [
    "\n    if (!h) { cmError = '配對已失效，請重新配對'; return; }\n    cmTakeOver(h);\n  }\n  /** ⭐v6.755 接手一筆雙方都已接受的配對（從別頁換過來，或本來就在這一頁）。 */\n  function cmTakeOver(h: RankedHandoff) {\n    rkAutoOpened = true;\n    cmEntering = false;\n    myName = h.name; cmDeckId = h.deckId; cmFirstPref = h.firstPref; cmKind = h.kind ?? 'ranked'; cmFormKind = cmKind;\n    cmError = ''; cmNotice = '';\n",
    "\n    if (!h) { cmError = '配對已失效，請重新配對'; return; }\n    rkAutoOpened = true;\n    myName = h.name; cmDeckId = h.deckId; cmFirstPref = h.firstPref; cmKind = 'ranked'; cmFormKind = 'ranked';\n    cmError = ''; cmNotice = '';\n"
   ],
   [
    "\n  let cmError = $state('');\n  let cmNotice = $state('');\n",
    "\n  let cmError = $state('');\n  let cmUnfinished = $state('');            // ⭐v6.751 積分賽還沒結束的那一場的房號 ⇒ 給「回到那一場對戰」\n  let cmNotice = $state('');\n"
   ],
   [
    "\n  let cmEntering = false;                   // 正在建房／進房（只做一次）\n  // ⭐v6.752（Sol P2-3／P2-4）這一輪配對綁定的帳號與流程代號；輪詢同時最多一個在路上（說明在 match-api.ts、poll-slot.ts）\n  let cmFlow: MatchFlow | undefined, cmFlowJoined = false;   // cmFlowJoined：是本頁自己加入佇列的（⭐v6.753 或從積分賽頁帶著代號接手的）⇒ 自動取消時帶代號\n  const cmPollSlot = createPollSlot();\n",
    "\n  let cmEntering = false;                   // 正在建房／進房（只做一次）\n  let cmOrigTitle: string | null = null;   // 「找到對手」時暫存原本的分頁標題\n  // ⭐v6.752（Sol P2-3／P2-4）這一輪配對綁定的帳號與流程代號；輪詢同時最多一個在路上（說明在 match-api.ts、poll-slot.ts）\n  let cmFlow: MatchFlow | undefined, cmFlowJoined = false, cmJoining = false;   // cmFlowJoined：是本頁自己加入佇列的（⭐v6.753 或從積分賽頁帶著代號接手的）⇒ 自動取消時帶代號\n  const cmPollSlot = createPollSlot();\n"
   ],
   [
    "\n  function cmAccountCheck(uid: string) {\n    if (!cmFlow?.who || cmFlow.who.uid === uid || !cmActive) return;\n    cmStop(false, false, 'auto');\n",
    "\n  function cmAccountCheck(uid: string) {\n    if (!cmFlow?.who || cmFlow.who.uid === uid || !(cmActive || cmJoining)) return;\n    cmStop(false, false, 'auto');\n"
   ],
   [
    "\n    cmView = v;\n    // ⭐v6.755 對手沒開成房，伺服器讓我回到佇列 ⇒ 交回全站的管理員繼續排（可以離開這一頁），等待時間不變\n    if ((v.state === 'searching' || v.state === 'found') && rkHandoffDeck) {\n      const _m = { uid: firebaseUser?.uid ?? '', deck: rkHandoffDeck.deck, name: myName.trim(), firstPref: cmFirstPref }, _k = cmKind, _f = cmFlow;\n      cmGen++; cmClearTimer(); cmPollSlot.drop(); cmHideRoomOverlay(); cmView = null; cmEntering = false; rkOppTier = null;\n      matchHub.adopt(_k, _m, v, _f);\n      return;\n    }\n    if (cmKind === 'ranked' && v.opponentTier !== undefined) rkOppTier = { tier: v.opponentTier };\n    if (v.state === 'idle' && prev && prev !== 'idle') { cmGen++; cmClearTimer(); if (!v.notice) cmNotice = '配對已中斷，請重新開始'; return; }\n",
    "\n    cmView = v;\n    if (v.state === 'searching' || v.state === 'found') rkOppTier = null;\n    else if (cmKind === 'ranked' && v.opponentTier !== undefined) rkOppTier = { tier: v.opponentTier };\n    // 找到對手時分頁標題提示（切到別的分頁也看得到）；離開這個狀態就還原\n    if (v.state === 'found' && prev !== 'found') { try { cmOrigTitle = document.title; document.title = '⚡ 找到對手！'; } catch { /* noop */ } }\n    // ⭐v6.726 配對到對手時播提示音（站長 2026-12-14）；靜音／背景頁籤設定照 playSfx 既有規則\n    if (v.state === 'found' && prev !== 'found') { try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } }\n    if (v.state !== 'found' && cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; }\n    if (v.state === 'idle' && prev && prev !== 'idle') { cmGen++; cmClearTimer(); if (!v.notice) cmNotice = '配對已中斷，請重新開始'; return; }\n"
   ],
   [
    "\n    if (cmBusy) return;\n    if (cmActive || matchHub.active(kind)) return;   // ⭐v6.693 進行中不重複\n    cmKind = kind;\n    cmError = ''; cmNotice = ''; matchHub.message(kind, '');\n    if (isAnonymous) { cmError = '自動配對限定登入的玩家使用，請先登入'; return; }\n",
    "\n    if (cmBusy) return;\n    if (cmActive) return;   // ⭐v6.693 進行中不換種類\n    cmKind = kind;\n    cmError = ''; cmNotice = ''; cmUnfinished = '';\n    if (isAnonymous) { cmError = '自動配對限定登入的玩家使用，請先登入'; return; }\n"
   ],
   [
    "\n  async function cmStartCommit() {\n    if (cmPlaying || onlineLoading) return;   // 等版本檢查的時候已經去開房、加入房間 ⇒ 不排\n    const deck = allDecks.find((d) => d.id === cmDeckId);\n",
    "\n  async function cmStartCommit() {\n    const deck = allDecks.find((d) => d.id === cmDeckId);\n"
   ],
   [
    "\n    cmBusy = true;\n    // ⭐v6.755 排隊與「找到對手」由全站共用的管理員管（離開這一頁照樣排）；雙方都接受才回到這裡接手（cmTakeOver）\n    try { await startMatch(cmKind, { uid: firebaseUser?.uid ?? '', deck: $state.snapshot(deck) as Deck, name: myName.trim(), firstPref: cmFirstPref }, () => !cmPlaying && !onlineLoading); } finally { cmBusy = false; }\n  }\n",
    "\n    cmBusy = true;\n    try {\n      const gen = ++cmGen;\n      cmEntering = false;\n      const seq = ++cmReqSeq;\n      const flow = (cmFlow = newMatchFlow()), kind = cmKind;\n      cmFlowJoined = true; cmJoining = true;\n      const r = await casualMatchJoin(deck.entries, deck.name, myName.trim(), kind, flow).finally(() => { cmJoining = false; });\n      if (gen !== cmGen) { if (r.ok) void casualMatchLeave({ flow, auto: true }, kind); return; }   // ⭐v6.752 等待期間離開了 ⇒ 伺服器可能已經排進去，要退掉\n      if (!r.ok) { cmError = r.message; cmView = null; cmUnfinished = cmKind === 'ranked' ? rankedUnfinishedRoom(r) : ''; return; }\n      cmApply(r.view, gen, seq);\n    } finally { cmBusy = false; }\n  }\n"
   ],
   [
    "\n  function cmReportFault() { if (cmKind === 'ranked' && cmView?.matchId) void casualMatchLeave({ flow: cmFlow, fail: true, report: true, matchId: cmView.matchId }, cmKind); }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號；fail＝自動流程失敗（不算玩家自己離開）。後兩者只取消這一輪加入的\n  function cmStop(keepalive = false, forceLeave = false, why: 'user' | 'auto' | 'fail' = keepalive ? 'auto' : 'user') {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n    const wasActive = cmActive || (forceLeave && !!cmView);\n    cmPollSlot.drop();\n    const _mid = cmView?.matchId;\n    cmGen++; cmClearTimer();\n    if (cmHostWaitTimer) { clearTimeout(cmHostWaitTimer); cmHostWaitTimer = null; }   // 審查 P2-4：離開頁面時不留殭屍計時器\n",
    "\n  function cmReportFault() { if (cmKind === 'ranked' && cmView?.matchId) void casualMatchLeave({ flow: cmFlow, fail: true, report: true, matchId: cmView.matchId }, cmKind); }\n  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號；fail＝自動流程失敗（不算玩家自己離開）。後兩者只取消這一輪加入的\n  function cmStop(keepalive = false, forceLeave = false, why: 'user' | 'auto' | 'fail' = keepalive ? 'auto' : 'user') {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n    const wasActive = cmActive || cmJoining || (forceLeave && !!cmView);\n    cmPollSlot.drop();\n    const _mid = cmView?.matchId;\n    cmGen++; cmClearTimer(); cmRestoreTitle();\n    if (cmHostWaitTimer) { clearTimeout(cmHostWaitTimer); cmHostWaitTimer = null; }   // 審查 P2-4：離開頁面時不留殭屍計時器\n"
   ],
   [
    "\n    if (wasActive) void casualMatchLeave({ keepalive, flow: cmFlow, auto: why !== 'user' && cmFlowJoined, fail: why === 'fail', matchId: _mid }, cmKind);\n  }\n",
    "\n    if (wasActive) void casualMatchLeave({ keepalive, flow: cmFlow, auto: why !== 'user' && cmFlowJoined, fail: why === 'fail', matchId: _mid }, cmKind);\n  }\n  async function cmAnswer(accept: boolean) {\n    const v = cmView;\n    if (!v || v.state !== 'found' || !v.matchId) return;\n    const gen = cmGen;\n    const seq = ++cmReqSeq;\n    const r = await casualMatchAccept(v.matchId, accept, cmKind, cmFlow);\n    if (gen !== cmGen) return;\n    if (!accept) { cmGen++; cmClearTimer(); cmRestoreTitle(); cmView = null; cmNotice = '已拒絕這次配對'; return; }\n    if (!r.ok) { cmError = r.message; cmSchedule(gen); return; }\n    cmApply(r.view, gen, seq);\n  }\n"
   ],
   [
    "\n  // 審查 P2-3：分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）\n  function cmOnPageHide() { if (cmActive) cmStop(true); }\n  function cmOnVisible() { if (typeof document !== 'undefined' && document.visibilityState === 'visible' && cmActive) { cmClearTimer(); void cmPollNow(cmGen, true); } }\n",
    "\n  // 審查 P2-3：分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）\n  function cmOnPageHide() { if (cmActive || cmJoining) cmStop(true); }\n  function cmOnVisible() { if (typeof document !== 'undefined' && document.visibilityState === 'visible' && cmActive) { cmClearTimer(); void cmPollNow(cmGen, true); } }\n"
   ],
   [
    "\n  // <<< v6645-casual-automatch\n  // >>> v6755-match-hub\n  // ⭐v6.755 跨頁配對：這一頁登記「可以原地接手」；真的開始打別的對戰 ⇒ 兩種排隊都自動取消\n  setMatchHost(cmHostHere);\n  matchHub.entered();   // 從別的頁面換過來 ⇒ 管理員還停在「正在進入對戰」；這一頁接手了（或說明失效的原因），全站的遮罩要收掉\n  onDestroy(() => setMatchHost(null));\n  const cmPlaying = $derived(!isTReplay && !isTournSpectator && ((mode === 'local' && !!game && game.phase !== 'game-over')\n    || (mode === 'online' && !isTournament && onlineStep === 'room' && (mySeatIdx === 0 || mySeatIdx === 1))\n    || (isTournament && !!game && game.phase !== 'game-over' && (mySeatIdx === 0 || mySeatIdx === 1))));\n  $effect(() => { if (cmPlaying) untrack(() => matchHub.stopAll('已經開始對戰，配對已取消')); });\n  /** 大廳的配對卡片顯示哪一種：從積分賽頁進來看積分賽，其餘看一般對戰。 */\n  const cmQKind = $derived<MatchKind>($matchView.casual?.state.view || !rkEntry ? 'casual' : cmFormKind);\n  const cmQ = $derived($matchView[cmQKind]);\n  const cmQErr = $derived(cmQ?.state.error || ''), cmQNote = $derived(cmQ?.state.notice || ''), cmUnfinished = $derived(cmQ?.state.unfinished || '');\n  let cmQNow = $state(Date.now());\n  const cmQWaited = $derived(Math.floor(((cmQ?.state.view?.waitedMs ?? 0) + Math.max(0, cmQNow - (cmQ?.at ?? cmQNow))) / 1000));\n  $effect(() => { if (!cmQ?.state.view) return; cmQNow = Date.now(); const cmTick = setInterval(() => { cmQNow = Date.now(); }, 1000); return () => clearInterval(cmTick); });\n  $effect(() => { if (mode === 'online' && !isTournament && !game && onlineStep !== 'room' && cmQ?.state.view) return showMatchInline(cmQKind); });\n  // <<< v6755-match-hub\n  // >>> v6751-ranked-return\n",
    "\n  // <<< v6645-casual-automatch\n  // >>> v6751-ranked-return\n"
   ],
   [
    "\n\n<!-- ⭐v6.755 對戰中的報到視窗：放在所有版面分支之外（v6.167 的教訓） -->\n{#if tCheckinPop}\n  <CheckinPopup name={tCheckinPop.name || '錦標賽'} leftMs={(tCheckinPop.checkInDeadline ?? 0) - tAlertNow} busy={tCheckinBusy} error={tCheckinPopErr} done={!!tCheckinDone} oncheckin={() => { void tCheckinInBattle(); }} onlater={tCheckinPopLater} />\n{/if}\n\n<!-- ⭐⭐⭐v6.167 這個視窗**必須留在「大廳／對戰」兩個版面分支之外**（＝現在這個位置）。\n",
    "\n\n<!-- ⭐⭐⭐v6.167 這個視窗**必須留在「大廳／對戰」兩個版面分支之外**（＝現在這個位置）。\n"
   ],
   [
    "\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n",
    "\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <label class=\"tourn-field\">硬幣勝出時，你要：\n              <select class=\"deck-select\" bind:value={tCoinPref} disabled={tBusy}><option value=\"random\">隨機（不指定）</option><option value=\"first\">先攻</option><option value=\"second\">後攻</option></select>\n              <span class=\"tourn-coin-hint\">（贏得開場擲硬幣時，依此自動安排；輸的話由對手決定）</span>\n            </label>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n"
   ],
   [
    "\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n",
    "\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <label class=\"tourn-field\">硬幣勝出時，你要：\n                  <select class=\"deck-select\" bind:value={tCoinPref} disabled={tBusy}>\n                    <option value=\"random\">隨機（不指定）</option>\n                    <option value=\"first\">先攻</option>\n                    <option value=\"second\">後攻</option>\n                  </select>\n                  <span class=\"tourn-coin-hint\">（贏得開場擲硬幣時，依此自動安排；輸的話由對手決定）</span>\n                </label>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n"
   ],
   [
    "\n        <!-- v3.75：先後攻偏好 -->\n        <FirstPrefPicker options={FIRST_PREF_BATTLE} value={p1FirstPref} label={aiPlayerIndex === 1 ? '🪙 先後攻偏好' : undefined} onpick={(v) => { p1FirstPref = v as typeof p1FirstPref; _saveFirstPref(p1FirstPref); }} />\n      </div>\n",
    "\n        <!-- v3.75：先後攻偏好 -->\n        <div class=\"first-pref-group\">\n          <div class=\"first-pref-label\">{aiPlayerIndex === 1 ? '先後攻偏好' : '贏得擲硬幣時'}</div>\n          <label class=\"first-pref-radio\"><input type=\"radio\" value=\"random\" bind:group={p1FirstPref} onchange={() => _saveFirstPref(p1FirstPref)} /><span>🎲 隨機</span></label>\n          <label class=\"first-pref-radio\"><input type=\"radio\" value=\"first\" bind:group={p1FirstPref} onchange={() => _saveFirstPref(p1FirstPref)} /><span>⚡ 先攻</span></label>\n          <label class=\"first-pref-radio\"><input type=\"radio\" value=\"second\" bind:group={p1FirstPref} onchange={() => _saveFirstPref(p1FirstPref)} /><span>🛡️ 後攻</span></label>\n          <label class=\"first-pref-radio\"><input type=\"radio\" value=\"opponent\" bind:group={p1FirstPref} onchange={() => _saveFirstPref(p1FirstPref)} /><span>🤝 對手決定</span></label>\n        </div>\n      </div>\n"
   ],
   [
    "\n        {#if aiPlayerIndex !== 1}\n          <FirstPrefPicker options={FIRST_PREF_BATTLE} value={p2FirstPref} onpick={(v) => { p2FirstPref = v as typeof p2FirstPref; }} />\n        {/if}\n",
    "\n        {#if aiPlayerIndex !== 1}\n          <div class=\"first-pref-group\">\n            <div class=\"first-pref-label\">贏得擲硬幣時</div>\n            <label class=\"first-pref-radio\"><input type=\"radio\" value=\"random\" bind:group={p2FirstPref} /><span>🎲 隨機</span></label>\n            <label class=\"first-pref-radio\"><input type=\"radio\" value=\"first\" bind:group={p2FirstPref} /><span>⚡ 先攻</span></label>\n            <label class=\"first-pref-radio\"><input type=\"radio\" value=\"second\" bind:group={p2FirstPref} /><span>🛡️ 後攻</span></label>\n            <label class=\"first-pref-radio\"><input type=\"radio\" value=\"opponent\" bind:group={p2FirstPref} /><span>🤝 對手決定</span></label>\n          </div>\n        {/if}\n"
   ],
   [
    "\n    {/if}\n    <!-- ⭐v6.755「找到對手」視窗改由全站的 MatchDock 顯示（在哪一頁都看得到） -->\n    {#if onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create'}\n",
    "\n    {/if}\n    <!-- ⭐v6.645 自動配對：找到對手 ⇒ 雙方 15 秒內按接受 -->\n    {#if cmView?.state === 'found'}\n      <div class=\"cm-found-backdrop\" role=\"dialog\" aria-modal=\"true\" aria-label=\"找到對手\">\n        <div class=\"cm-found\" use:modalDrag={{ collapsible: false }}>   <!-- ⭐v6.675（審查 P2-1）折疊後「接受」會消失、背景仍擋住 -->\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n          {#if cmKind === 'ranked'}<p class=\"cm-text\">雙方都接受後，才會顯示對手的名稱和階級。</p>{:else}<p class=\"cm-opp\">{cmView.opponentNick}</p>{/if}\n          <p class=\"cm-left\">剩下 {Math.ceil((cmView.msLeft ?? 0) / 1000)} 秒</p>\n          {#if cmView.accepted}\n            <p class=\"cm-text\">已接受，等待對手接受…</p>\n          {:else}\n            <div class=\"form-btns\">\n              <button class=\"btn-primary\" onclick={() => cmAnswer(true)}>接受</button>\n              <button class=\"btn-sm\" onclick={() => cmAnswer(false)}>拒絕</button>\n            </div>\n          {/if}\n        </div>\n      </div>\n    {/if}\n\n    {#if onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create'}\n"
   ],
   [
    "\n        {#if cmAvailable}\n          <div class=\"cm-block\" class:expanded={cmOpen || cmActive || !!cmQ?.state.view}>\n            {#if cmActive}\n              <div class=\"cm-status\"><span class=\"cm-text\">配對成功（對手：<b>{cmView?.opponentNick}</b>），正在建立房間…</span></div>\n            {:else if cmQ?.state.view}\n              <div class=\"cm-status\">\n                <span class=\"cm-spin\">⚡</span>\n                <span class=\"cm-text\">{cmQKind === 'ranked' ? '🏆 積分賽　' : ''}{cmQ.state.view.state === 'found' ? '找到對手' : `搜尋對手中… 已等待 ${Math.floor(cmQWaited / 60)}:${String(cmQWaited % 60).padStart(2, '0')}`}{#if (cmQ.state.view.waitingCount ?? 0) > 1}（目前 {cmQ.state.view.waitingCount} 人在配對）{/if}</span>\n                <button class=\"btn-sm cm-cancel\" onclick={() => matchHub.stop(cmQKind)}>取消配對</button>\n              </div>\n              <p class=\"cm-notice\">可以切換到網站其他頁面，照樣繼續配對{#if cmQKind === 'casual'}；也可以同時排<a href=\"{base}/ranked\">積分賽</a>，先配到哪個就打哪個{/if}。</p>\n            {:else if !cmOpen}\n",
    "\n        {#if cmAvailable}\n          <div class=\"cm-block\" class:expanded={cmOpen || cmActive}>\n            {#if cmActive}\n              <div class=\"cm-status\">\n                {#if cmView?.state === 'searching'}\n                  <span class=\"cm-spin\">⚡</span>\n                  <span class=\"cm-text\">搜尋對手中… 已等待 {Math.floor((cmView.waitedMs ?? 0) / 1000)} 秒{#if (cmView.waitingCount ?? 0) > 1}（目前 {cmView.waitingCount} 人在配對）{/if}</span>\n                {:else if cmView?.state === 'found'}\n                  <span class=\"cm-text\">{cmKind === 'ranked' ? '🏆 積分賽　' : ''}找到對手{#if cmKind !== 'ranked'}：<b>{cmView.opponentNick}</b>{/if}{cmView.accepted ? '，等待對手接受…' : ''}</span>\n                {:else}\n                  <span class=\"cm-text\">配對成功（對手：<b>{cmView?.opponentNick}</b>），正在建立房間…</span>\n                {/if}\n                {#if cmView?.state === 'searching' || cmView?.state === 'found'}<button class=\"btn-sm cm-cancel\" onclick={() => cmStop()}>取消配對</button>{/if}\n              </div>\n            {:else if !cmOpen}\n"
   ],
   [
    "\n                  </label>\n                  <FirstPrefPicker options={FIRST_PREF_BATTLE} value={cmFirstPref} onpick={(v) => { cmFirstPref = v as typeof cmFirstPref; _saveFirstPref(cmFirstPref); }} />\n                  {#if cmFormKind === 'ranked' && rkStatus?.clockMin}<p class=\"cm-notice\">⏱ 每人每場總時間 {rkStatus.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n",
    "\n                  </label>\n                  <div class=\"first-pref-group lobby cm-first-pref\">\n                    <div class=\"first-pref-label\">贏得擲硬幣時</div>\n                    <label class=\"first-pref-radio\"><input type=\"radio\" name=\"cm-first-pref\" value=\"random\" checked={cmFirstPref === 'random'} onchange={() => { cmFirstPref = 'random'; _saveFirstPref('random'); }} /><span>🎲 隨機</span></label>\n                    <label class=\"first-pref-radio\"><input type=\"radio\" name=\"cm-first-pref\" value=\"first\" checked={cmFirstPref === 'first'} onchange={() => { cmFirstPref = 'first'; _saveFirstPref('first'); }} /><span>⚡ 先攻</span></label>\n                    <label class=\"first-pref-radio\"><input type=\"radio\" name=\"cm-first-pref\" value=\"second\" checked={cmFirstPref === 'second'} onchange={() => { cmFirstPref = 'second'; _saveFirstPref('second'); }} /><span>🛡️ 後攻</span></label>\n                    <label class=\"first-pref-radio\"><input type=\"radio\" name=\"cm-first-pref\" value=\"opponent\" checked={cmFirstPref === 'opponent'} onchange={() => { cmFirstPref = 'opponent'; _saveFirstPref('opponent'); }} /><span>🤝 對手決定</span></label>\n                  </div>\n                  {#if cmFormKind === 'ranked' && rkStatus?.clockMin}<p class=\"cm-notice\">⏱ 每人每場總時間 {rkStatus.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n"
   ],
   [
    "\n            {/if}\n            {#if cmError || cmQErr}<p class=\"warn\">{cmError || cmQErr}</p>{/if}\n            {#if cmUnfinished}<button class=\"btn-primary\" onclick={() => { rkBackCode = cmUnfinished; matchHub.message(cmQKind, ''); void rkReturnToUnfinished(false); }}>⚔️ 回到那一場對戰</button>{/if}\n            {#if (cmNotice || cmQNote) && !cmError}<p class=\"cm-notice\">{cmNotice || cmQNote}</p>{/if}\n          </div>\n",
    "\n            {/if}\n            {#if cmError}<p class=\"warn\">{cmError}</p>{/if}\n            {#if cmUnfinished}<button class=\"btn-primary\" onclick={() => { rkBackCode = cmUnfinished; cmUnfinished = ''; void rkReturnToUnfinished(false); }}>⚔️ 回到那一場對戰</button>{/if}\n            {#if cmNotice && !cmError}<p class=\"cm-notice\">{cmNotice}</p>{/if}\n          </div>\n"
   ],
   [
    "\n                      <!-- v3.75：先後攻偏好（只有自己看得到自己的，對手看不到） -->\n                      <FirstPrefPicker options={FIRST_PREF_BATTLE} narrow value={s.firstChoicePreference ?? 'random'} disabled={s.ready} onpick={(v) => { const p = v as typeof cmFirstPref; _saveFirstPref(p); if (roomCode) setSeatFirstChoice(roomCode, p).catch(console.error); }} />\n                    {:else}\n",
    "\n                      <!-- v3.75：先後攻偏好（只有自己看得到自己的，對手看不到） -->\n                      <div class=\"first-pref-group lobby\">\n                        <div class=\"first-pref-label\">贏得擲硬幣時</div>\n                        <label class=\"first-pref-radio\"><input type=\"radio\" name=\"seat-pref-{i}\" value=\"random\" checked={(s.firstChoicePreference ?? 'random') === 'random'} disabled={s.ready} onchange={() => { _saveFirstPref('random'); roomCode && setSeatFirstChoice(roomCode, 'random').catch(console.error); }} /><span>🎲 隨機</span></label>\n                        <label class=\"first-pref-radio\"><input type=\"radio\" name=\"seat-pref-{i}\" value=\"first\" checked={s.firstChoicePreference === 'first'} disabled={s.ready} onchange={() => { _saveFirstPref('first'); roomCode && setSeatFirstChoice(roomCode, 'first').catch(console.error); }} /><span>⚡ 先攻</span></label>\n                        <label class=\"first-pref-radio\"><input type=\"radio\" name=\"seat-pref-{i}\" value=\"second\" checked={s.firstChoicePreference === 'second'} disabled={s.ready} onchange={() => { _saveFirstPref('second'); roomCode && setSeatFirstChoice(roomCode, 'second').catch(console.error); }} /><span>🛡️ 後攻</span></label>\n                        <label class=\"first-pref-radio\"><input type=\"radio\" name=\"seat-pref-{i}\" value=\"opponent\" checked={s.firstChoicePreference === 'opponent'} disabled={s.ready} onchange={() => { _saveFirstPref('opponent'); roomCode && setSeatFirstChoice(roomCode, 'opponent').catch(console.error); }} /><span>🤝 對手決定</span></label>\n                      </div>\n                    {:else}\n"
   ],
   [
    "\n  @keyframes cm-pulse{ 0%,100%{ opacity:.45; } 50%{ opacity:1; } }\n  .cm-notice{ font-size:.85rem; color:#ffd88a; margin:0; }\n",
    "\n  @keyframes cm-pulse{ 0%,100%{ opacity:.45; } 50%{ opacity:1; } }\n  .cm-block .cm-first-pref{ margin:.5rem 0 .2rem; }\n  .cm-notice{ font-size:.85rem; color:#ffd88a; margin:0; }\n"
   ],
   [
    "\n\n  /* v3.81：取得獎賞 10s 倒數計時器顯示 */\n",
    "\n\n  /* v3.75 先後攻偏好 radio group */\n  .first-pref-group {\n    display: flex;\n    align-items: center;\n    flex-wrap: wrap;\n    gap: 0.4rem;\n    margin-top: 0.5rem;\n    padding: 0.4rem 0.6rem;\n    background: rgba(255, 200, 100, 0.06);\n    border: 1px solid rgba(255, 200, 100, 0.25);\n    border-radius: 6px;\n  }\n  .first-pref-group .first-pref-label {\n    font-size: 0.75rem;\n    color: #ffd070;\n    font-weight: 600;\n    margin-right: 0.3rem;\n  }\n  .first-pref-group .first-pref-radio {\n    display: inline-flex;\n    align-items: center;\n    gap: 0.25rem;\n    cursor: pointer;\n    padding: 0.2rem 0.4rem;\n    border-radius: 4px;\n    font-size: 0.78rem;\n    color: #eee;\n  }\n  .first-pref-group .first-pref-radio:hover {\n    background: rgba(255, 255, 255, 0.05);\n  }\n  .first-pref-group .first-pref-radio input { margin: 0; }\n  .first-pref-group .first-pref-radio:has(input:checked) {\n    background: rgba(255, 200, 100, 0.15);\n    color: #ffeaa0;\n  }\n  .first-pref-group .first-pref-radio:has(input:disabled) {\n    opacity: 0.55;\n    cursor: not-allowed;\n  }\n  /* lobby variant — slightly more compact */\n  .first-pref-group.lobby {\n    margin-top: 0.3rem;\n    padding: 0.3rem 0.45rem;\n  }\n  .first-pref-group.lobby .first-pref-radio { font-size: 0.72rem; padding: 0.15rem 0.3rem; }\n\n  /* v3.81：取得獎賞 10s 倒數計時器顯示 */\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .deck-issue-list { color: #774400; }\n    :global(html[data-theme='light']:not([data-battle-view])) .admin-spy-banner { background: linear-gradient(90deg,#f3e9e9,#efe2e2); color: #5f2f00; border: 1px solid #e2968b; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .deck-issue-list { color: #774400; }\n    :global(html[data-theme='light']:not([data-battle-view])) .first-pref-group { background: rgba(237,224,201,0.06); border: 1px solid rgba(255,174,28,0.25); }\n    :global(html[data-theme='light']:not([data-battle-view])) .first-pref-group .first-pref-label { color: #7b5200; }\n    :global(html[data-theme='light']:not([data-battle-view])) .first-pref-group .first-pref-radio { color: #111111; }\n    :global(html[data-theme='light']:not([data-battle-view])) .first-pref-group .first-pref-radio:hover { background: rgba(0,0,0,0.03); }\n    :global(html[data-theme='light']:not([data-battle-view])) .first-pref-group .first-pref-radio:has(input:checked) { background: rgba(237,224,201,0.15); color: #5f4a00; }\n    :global(html[data-theme='light']:not([data-battle-view])) .admin-spy-banner { background: linear-gradient(90deg,#f3e9e9,#efe2e2); color: #5f2f00; border: 1px solid #e2968b; }\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n                <div class=\"dots\" aria-hidden=\"true\">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>\n                <p class=\"note\">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級、PR 與排行榜名次。</p>\n              {:else if prog}\n",
  "pairs": [
   [
    "\n                <div class=\"dots\" aria-hidden=\"true\">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>\n                <p class=\"note\">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級、PR 與排行榜名次。</p>\n              {:else if prog}\n",
    "\n                <div class=\"dots\" aria-hidden=\"true\">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>\n                <p class=\"note\">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級與排行榜名次。</p>\n              {:else if prog}\n"
   ],
   [
    "\n                </div>\n              {/if}\n              <!-- ⭐v6.755 自己的 PR（只有本人看得到；伺服器約每 10 分鐘統計一次） -->\n              {#if board && 'myPct' in board && !me.placement}\n                <div class=\"pr\">{#if board.myPct}<b>PR {board.myPct}</b><span>{board.myPct > 1 ? `積分高於約 ${board.myPct}% 的玩家` : '和本季完成定級的玩家相比'}</span>{:else}<b>PR —</b><span>{me.hold ? '有一場結果正在確認，確認後才會計算' : '目前沒有資料：約 10 分鐘統計一次，完成定級的玩家滿 20 位才會顯示'}</span>{/if}</div>\n              {/if}\n",
    "\n                </div>\n              {/if}\n"
   ],
   [
    "\n<style>\n  .rk-page { max-width: 1200px; margin: 0 auto; padding: calc(16px + var(--safe-top, 0px)) 12px 24px; color: var(--ui-text); }\n  .rk-page.wide { padding: 24px 24px 40px; }\n",
    "\n<style>\n  .rk-page { max-width: 1180px; margin: 0 auto; padding: calc(16px + var(--safe-top, 0px)) 12px 24px; color: var(--ui-text); }\n  .rk-page.wide { padding: 24px 24px 40px; }\n"
   ],
   [
    "\n  .lb-foot { text-align: center; color: var(--ui-text-muted); font-size: 12px; margin: 10px 0 0; }\n  .pr { display: flex; align-items: center; gap: 10px; margin: 12px 0 0; padding: 10px 14px; border-radius: 12px; background: var(--ui-accent-soft); color: var(--ui-text); }\n  .pr b { flex: none; font-size: 20px; font-variant-numeric: tabular-nums; color: var(--ui-link); }\n  .pr span { min-width: 0; font-size: 13px; line-height: 1.5; }\n</style>\n",
    "\n  .lb-foot { text-align: center; color: var(--ui-text-muted); font-size: 12px; margin: 10px 0 0; }\n</style>\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n        <div class=\"log-body\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n        <div class=\"log-body\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.714\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.714\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.713\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n        <div class=\"log-body\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n        <div class=\"log-body\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.743\">\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.713\">\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.755\n",
  "pairs": [
   [
    "6.755\n",
    "6.754\n"
   ]
  ]
 }
};

export function revertV6755IfPresent(path, source) {
  const edit = V6755_EDITS[path];
  let text = revertV6756IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6755Tail 退回
    assert.equal(text.split(from).length, 2, 'v6755 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
