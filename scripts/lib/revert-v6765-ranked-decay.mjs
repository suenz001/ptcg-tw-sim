// v6.765 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.764）。
//   歷史守衛的還原鏈由新到舊：revert-v6764 先呼叫本檔，把 v6.765 的改動退回 v6.764。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6766IfPresent } from './revert-v6766-flat-gain.mjs';

export const V6765_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.04</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.04</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.03</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.04</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.03</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['boardMinGames','打滿幾場才上排行榜',1,100,1],\n  ['decayFloor','太久沒打：高於幾分才會扣，也最多扣到這裡（改了會重新起算天數）',1500,5000,1], ['decayGraceDays','太久沒打：連續幾天沒打計分的對局才開始扣（整天沒開放的日子也算；改了會重新起算天數）',1,60,1], ['decayPerDay','太久沒打：之後每天扣幾分',1,500,1],\n  ['boardIdleDays','幾天沒打就暫時從排行榜與季末排名隱藏（0＝不隱藏）',0,365,1],\n  ['stableGain','打很多場的兩個同分玩家，每場約加減幾分（0＝不設下限）',0,60,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n",
    "\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['boardMinGames','打滿幾場才上排行榜',1,100,1],\n  ['stableGain','打很多場的兩個同分玩家，每場約加減幾分（0＝不設下限）',0,60,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n"
   ],
   [
    "\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）'],\n  ['decayEnabled','啟用太久沒打會扣分（從開啟的那一刻起算天數）'],\n  ['tournRewardEnabled','啟用錦標賽名次獎勵積分（從開啟的那一刻起結束的賽事才發）']];\n",
    "\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）'],\n  ['tournRewardEnabled','啟用錦標賽名次獎勵積分（從開啟的那一刻起結束的賽事才發）']];\n"
   ],
   [
    "\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','stableGain','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n",
    "\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','stableGain','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.765';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.764';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      boardMinGames: 10,              // ⭐v2.30 打滿幾場才上排行榜（與季末排名）；定級場數比它多時以定級場數為準\n      decayEnabled: false,            // ⭐v2.33（站長 2026-12-26：前兩名打到高分就不打了）太久沒打會扣分（見 v233-ranked-decay；預設關）\n      decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30,   // 高於這個分數的人、連續幾天沒打計分的對局、之後每天扣幾分（最多扣到這個分數）\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      stableGain: 20,                 // ⭐v2.30 打很多場之後，和同分的對手打一場至少加減幾分（0＝不設下限，會一路縮到約 10 分）\n",
  "pairs": [
   [
    "\n      boardMinGames: 10,              // ⭐v2.30 打滿幾場才上排行榜（與季末排名）；定級場數比它多時以定級場數為準\n      decayEnabled: false,            // ⭐v2.33（站長 2026-12-26：前兩名打到高分就不打了）太久沒打會扣分（見 v233-ranked-decay；預設關）\n      decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30,   // 高於這個分數的人、連續幾天沒打計分的對局、之後每天扣幾分（最多扣到這個分數）\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      stableGain: 20,                 // ⭐v2.30 打很多場之後，和同分的對手打一場至少加減幾分（0＝不設下限，會一路縮到約 10 分）\n",
    "\n      boardMinGames: 10,              // ⭐v2.30 打滿幾場才上排行榜（與季末排名）；定級場數比它多時以定級場數為準\n      stableGain: 20,                 // ⭐v2.30 打很多場之後，和同分的對手打一場至少加減幾分（0＝不設下限，會一路縮到約 10 分）\n"
   ],
   [
    "\n      out.boardMinGames = _rkClampInt(r.boardMinGames, 1, 100, D.boardMinGames);\n      out.decayEnabled = r.decayEnabled === true;\n      out.decayFloor = _rkClampInt(r.decayFloor, 1500, 5000, D.decayFloor);\n      out.decayGraceDays = _rkClampInt(r.decayGraceDays, 1, 60, D.decayGraceDays);\n      out.decayPerDay = _rkClampInt(r.decayPerDay, 1, 500, D.decayPerDay);\n      out.decaySince = Number.isFinite(r.decaySince) ? r.decaySince : 0;   // 從哪一刻起算（伺服器寫；開啟之前沒打的日子不算）\n      out.openSince = Number.isFinite(r.openSince) ? r.openSince : 0;   // 總開關上一次打開的時刻（伺服器寫；關著的日子不算太久沒打）\n      out.boardIdleDays = _rkClampInt(r.boardIdleDays, 0, 365, D.boardIdleDays);\n      out.stableGain = _rkClampInt(r.stableGain, 0, 60, D.stableGain);\n",
    "\n      out.boardMinGames = _rkClampInt(r.boardMinGames, 1, 100, D.boardMinGames);\n      out.stableGain = _rkClampInt(r.stableGain, 0, 60, D.stableGain);\n"
   ],
   [
    "\n        const set = { lastPlayedAt: nowMs, lastMatch: pairing._id, ver: (p._fromVer || 0) + 1 };\n        // ⭐v2.33 太久沒打只看「計分的」對局；舊資料沒有這個欄位 ⇒ 打了不計分的一場時，把上一次的時間留下來\n        if (scored) set.lastScoredAt = nowMs; else if (!p.lastScoredAt && p.lastPlayedAt) set.lastScoredAt = p.lastPlayedAt;\n        const nk = _rkPairNick(i === 0 ? pairing.a : pairing.b);   // ⭐v2.15 排行榜的備用暱稱（只顯示用）\n",
    "\n        const set = { lastPlayedAt: nowMs, lastMatch: pairing._id, ver: (p._fromVer || 0) + 1 };\n        const nk = _rkPairNick(i === 0 ? pairing.a : pairing.b);   // ⭐v2.15 排行榜的備用暱稱（只顯示用）\n"
   ],
   [
    "\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id }, $set: { idleFrom: Number(m.resolvedAt) || nowMs } });   // ⭐v2.33 保留中不能打 ⇒ 太久沒打從解除那一刻起算\n      }\n",
    "\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id } });\n      }\n"
   ],
   [
    "\n      const ver = Number.isInteger(cur.ver) ? cur.ver : 0;\n      const set = { ver: ver + 1, ..._rkMarkSet(cur, mark), ...(want ? {} : _rkDecayMark(cfg, cur, nowMs)) };   // ⭐v2.33 作廢退分可能把分數加回門檻以上 ⇒ 不追溯天數\n      let inexact = null;\n",
    "\n      const ver = Number.isInteger(cur.ver) ? cur.ver : 0;\n      const set = { ver: ver + 1, ..._rkMarkSet(cur, mark) };\n      let inexact = null;\n"
   ],
   [
    "\n      }\n      if (want) { set.lastMatch = m._id; set.lastPlayedAt = nowMs; if (m.scored) set.lastScoredAt = nowMs; }   // ⭐v2.33 處置完才能再排 ⇒ 從處置完起算\n      return { set, inexact };\n",
    "\n      }\n      if (want) { set.lastMatch = m._id; set.lastPlayedAt = nowMs; }\n      return { set, inexact };\n"
   ],
   [
    "\n        const win = _rkWindowState(cfg, now);\n        _rkRewardKick(cfg);   // ⭐v2.18 ⭐v2.33 太久沒打的扣分也在這裡\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n",
    "\n        const win = _rkWindowState(cfg, now);\n        _rkRewardKick(cfg);   // ⭐v2.18\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n"
   ],
   [
    "\n            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null, hold: _rkOnHold(p), ..._rkIdleView(cfg, p, now),\n            todayScored: p.daily && p.daily.day === _rkDayKey(now, cfg.dayResetHour) ? (p.daily.n || 0) : 0 };   // ⭐v2.15 積分賽頁「今天已計分幾場」（同一筆資料，不多查）\n",
    "\n            placement: _rkIsPlacement(cfg, p.games), tier: _rkIsPlacement(cfg, p.games) ? null : _rkTierIndex(cfg, p.rating),\n            peakTier: Number.isInteger(p.peakTier) && p.peakTier >= 0 ? p.peakTier : null, hold: _rkOnHold(p),\n            todayScored: p.daily && p.daily.day === _rkDayKey(now, cfg.dayResetHour) ? (p.daily.n || 0) : 0 };   // ⭐v2.15 積分賽頁「今天已計分幾場」（同一筆資料，不多查）\n"
   ],
   [
    "\n      const curVer = Number.isInteger(cur.ver) ? cur.ver : null, to = Math.round((cur.rating + pts) * 100) / 100, t = _rkTierIndex(cfg, to);\n      const set = { ..._rkDecayMark(cfg, cur, now), rating: to, ver: (curVer || 0) + 1, rewardTotal: total + pts, rewardIds: [...ids, { id: rw._id, pts }].slice(-200),\n        adjustments: [...(Array.isArray(cur.adjustments) ? cur.adjustments : []), { at: now, by: '系統', from: cur.rating, to, reason: '錦標賽獎勵：' + rw.eventName + ' ' + RK_RW_PLACES[rw.place] }].slice(-50) };\n",
    "\n      const curVer = Number.isInteger(cur.ver) ? cur.ver : null, to = Math.round((cur.rating + pts) * 100) / 100, t = _rkTierIndex(cfg, to);\n      const set = { rating: to, ver: (curVer || 0) + 1, rewardTotal: total + pts, rewardIds: [...ids, { id: rw._id, pts }].slice(-200),\n        adjustments: [...(Array.isArray(cur.adjustments) ? cur.adjustments : []), { at: now, by: '系統', from: cur.rating, to, reason: '錦標賽獎勵：' + rw.eventName + ' ' + RK_RW_PLACES[rw.place] }].slice(-50) };\n"
   ],
   [
    "\n      if (_rkRwRun) return season ? _rkRwRun.catch(() => {}).then(() => _rkRewardSweep(cfg, season)) : _rkRwRun;\n      const _rewards = async () => {\n        const on = cfg.tournRewardEnabled && !_rkDisabled(cfg);\n",
    "\n      if (_rkRwRun) return season ? _rkRwRun.catch(() => {}).then(() => _rkRewardSweep(cfg, season)) : _rkRwRun;\n      _rkRwRun = (async () => {\n        const on = cfg.tournRewardEnabled && !_rkDisabled(cfg);\n"
   ],
   [
    "\n        return n;\n      };\n      // ⭐v2.33 先做太久沒打的扣分、再入帳獎勵（同一個執行位子 ⇒ 兩者不會同時改分數；反過來的話，剛入帳的小額獎勵會把該扣的天數免掉）。平常扣分失敗也照樣入帳，季末結算（給 season）任何一步失敗都丟錯\n      _rkRwRun = (async () => {\n        let err = null;\n        try { await _rkDecaySweep(cfg, season); } catch (e) { if (season) throw e; err = e; }\n        const n = await _rewards();\n        if (err) throw err;\n        return n;\n      })().finally(() => { _rkRwRun = null; });\n",
    "\n        return n;\n      })().finally(() => { _rkRwRun = null; });\n"
   ],
   [
    "\n      const now = Date.now();\n      if (!(cfg.tournRewardEnabled || _rkDecayOn(cfg)) || now - _rkRwAt < 5 * 60 * 1000) return;\n      _rkRwAt = now;\n",
    "\n      const now = Date.now();\n      if (!cfg.tournRewardEnabled || now - _rkRwAt < 5 * 60 * 1000) return;\n      _rkRwAt = now;\n"
   ],
   [
    "\n    // <<< v218-tourn-reward\n    // >>> v233-ranked-decay\n    // ⭐v2.33（v6.765，站長 2026-12-26：「積分賽前2名，打到高分以後就不打了」）太久沒打會扣分：分數高於門檻、連續 N 天沒打計分的對局 ⇒ 之後每天扣幾分，最多扣到門檻。全部 admin 可調，預設關。\n    //   ・真的寫進分數（不是各個畫面各自換算）⇒ 階級、配對、PR、季末結算、下一季起始分都是同一個數字，後台調分紀錄也看得到。\n    //   ・不另開計時器：跟著錦標賽獎勵的背景工作（有人看積分賽頁時，最多每 5 分鐘一次；沒人看就下次一起補算，季末結算前也會做）。沒開 ⇒ 零 DB。\n    //     一次讀取：高於門檻、而且太久沒打的人（{seasonId, rating} 索引）；一個人一天最多寫一次。\n    //   ・已經扣掉的不會因為之後改設定而退回或重算。最高階級（外框）不動。\n    //   ・decay：{ from 從哪一刻起算, n 已經處理到第幾天, pts 這一輪共扣幾分 }；from 換了（打了計分的一場、重新開啟）⇒ 從頭算。\n    const RK_DAY_MS = 86400000;\n    const _rkDecayOn = (cfg) => !!cfg && cfg.decayEnabled === true && cfg.enabled === true;   // 只開測試名單 ⇒ 一般玩家不能打 ⇒ 不扣\n    /** 從哪一刻起算「沒打」：最後一場計分的對局（舊資料沒有 lastScoredAt ⇒ 最後一場）、解除保留、總開關上一次打開，取最晚的。 */\n    const _rkScoredAt = (cfg, p) => Math.max(Number(p && (p.lastScoredAt || p.lastPlayedAt)) || 0, Number(p && p.idleFrom) || 0, Number(cfg.openSince) || 0);\n    /** 現在該扣到第幾天（n）、已處理到第幾天（done）、這一輪扣了幾分（pts）、下一次扣分的時刻（nextAt）。 */\n    function _rkDecayDue(cfg, p, now) {\n      const from = Math.max(_rkScoredAt(cfg, p), Number(cfg.decaySince) || now), first = from + cfg.decayGraceDays * RK_DAY_MS;\n      const n = now < first ? 0 : Math.floor((now - first) / RK_DAY_MS) + 1, d = p.decay && p.decay.from === from ? p.decay : null;\n      return { from, n, done: (d && d.n) || 0, pts: (d && d.pts) || 0, nextAt: first + n * RK_DAY_MS };\n    }\n    /** 分數被往上加（錦標賽獎勵、管理員調分）⇒ 之前累積的天數不追溯，從這一刻的天數接著算（否則剛加的分會馬上被一次扣光）。 */\n    function _rkDecayMark(cfg, p, now) {\n      if (!_rkDecayOn(cfg)) return {};\n      const d = _rkDecayDue(cfg, p, now);\n      return d.n > d.done ? { decay: { from: d.from, n: d.n, pts: d.pts } } : {};\n    }\n    /** 狀態頁「我的積分」：太久沒打的提醒（門檻以下、沒開 ⇒ 沒有）與是否暫時不在排行榜上。只看已經讀到的資料。 */\n    function _rkIdleView(cfg, p, now) {\n      const out = {};\n      if (_rkIsPlacement(cfg, p.games)) return out;\n      if (_rkDecayOn(cfg)) { const d = _rkDecayDue(cfg, p, now); if (p.rating > cfg.decayFloor || d.pts > 0) out.decay = { floor: cfg.decayFloor, days: cfg.decayGraceDays, perDay: cfg.decayPerDay, pts: Math.round(d.pts), nextAt: p.rating > cfg.decayFloor ? d.nextAt : null }; }\n      if (cfg.boardIdleDays > 0 && _rkScoredAt(cfg, p) <= now - cfg.boardIdleDays * RK_DAY_MS) out.offBoard = true;\n      return out;\n    }\n    /** 查詢條件：太久沒打（最後一場計分對局在 cut 之前；解除保留、總開關由呼叫端再看）。 */\n    const _rkIdleCond = (cut) => ({ $or: [{ lastScoredAt: { $lte: cut } }, { lastScoredAt: { $exists: false }, lastPlayedAt: { $lte: cut } }] });\n    /** 查詢條件：排行榜上看得到的人（與 _rkScoredAt 同一套）。沒有這條規則、或總開關打開還沒滿那麼多天 ⇒ 不加條件。 */\n    const _rkBoardCond = (cfg, at) => { const cut = at - cfg.boardIdleDays * RK_DAY_MS; return cfg.boardIdleDays > 0 && !(cfg.openSince > cut) ? { $or: [{ lastScoredAt: { $gt: cut } }, { lastScoredAt: { $exists: false }, lastPlayedAt: { $gt: cut } }, { idleFrom: { $gt: cut } }] } : {}; };\n    /** 扣一個人。回傳 'done'（寫了或不用寫）｜'wait'（資料剛變動，下次再試）。 */\n    async function _rkDecayOne(pid, cfg, now, skip) {\n      const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pid });\n      if (!cur || _rkOnHold(cur) || _rkIsPlacement(cfg, cur.games) || !Number.isFinite(cur.rating) || cur.rating <= cfg.decayFloor) return 'done';   // 保留中：完全不寫（ver 變了，管理員補算就只能用近似值）\n      const d = _rkDecayDue(cfg, cur, now);\n      if (d.n <= d.done) return 'done';\n      const curVer = Number.isInteger(cur.ver) ? cur.ver : null, set = { ver: (curVer || 0) + 1 };\n      let to = cur.rating;\n      // 禁賽的人本來就不能打 ⇒ 那幾天不扣，只記到第幾天\n      if (!skip) {\n        to = Math.max(cfg.decayFloor, Math.round((cur.rating - (d.n - d.done) * cfg.decayPerDay) * 100) / 100);\n        const adj = Array.isArray(cur.adjustments) ? cur.adjustments : [], last = adj[adj.length - 1], same = !!last && last.decayFrom === d.from;   // 連續幾天併成一筆，不會把別的調分紀錄擠掉\n        set.rating = to;\n        set.adjustments = [...(same ? adj.slice(0, -1) : adj), { at: now, by: '系統', from: same ? last.from : cur.rating, to, decayFrom: d.from, reason: '太久沒打積分賽（' + (cfg.decayGraceDays + d.n - 1) + ' 天）' }].slice(-50);\n      }\n      set.decay = { from: d.from, n: d.n, pts: Math.round((d.pts + cur.rating - to) * 100) / 100 };\n      const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n      if (!r || !r.matchedCount) return 'wait';\n      if (to !== cur.rating) for (const e of _rqQueue.values()) if (e.email === cur.email && e.seasonId === cur.seasonId) e.rating = to;\n      return 'done';\n    }\n    /** 掃一次。給 season＝季末結算：算到賽季結束那一刻，沒做完就丟錯（名次會永久保存）。只由 _rkRewardSweep 叫（同時只有一個）。 */\n    async function _rkDecaySweep(cfg, season) {\n      if (!_rkDecayOn(cfg)) return 0;\n      const real = Date.now(), se = season || await _rkSeasonCached(real);\n      if (!se) return 0;\n      const now = Math.min(real, Number(se.endAt) || real), cut = now - cfg.decayGraceDays * RK_DAY_MS;\n      if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;   // 開啟（或總開關重新打開）還沒滿寬限天數 ⇒ 不可能有人要扣\n      const rows = (await db.collection(RK_PLAYER_COLL).find({ seasonId: se._id, rating: { $gt: cfg.decayFloor }, games: { $gte: _rkPlacedMin(cfg) }, ..._rkIdleCond(cut) },\n        { projection: { email: 1, rating: 1, lastScoredAt: 1, lastPlayedAt: 1, idleFrom: 1, holds: 1, decay: 1 } }).sort({ rating: -1 }).limit(50000).toArray())\n        .filter((p) => { const d = _rkDecayDue(cfg, p, now); return p.email && !_rkOnHold(p) && d.n > d.done; });\n      if (!rows.length) return 0;\n      // 還沒續完的結算、正在打的人先不動（同錦標賽獎勵的入帳；打完就重新起算）\n      _rkRwHold.clear();   // 先清再讀：讀的期間才出錯的會重新進名單\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: se._id }, { projection: { a: 1, b: 1 } }).limit(5000).toArray();\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n      if (!season) for (const v of _rkRooms.values()) for (let e = v; e; e = e.prev) if (!e.doneAt && _rkEntryLive(e, real)) { hold.add(e.a); hold.add(e.b); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ _id: { $in: rows.map((p) => p.email) }, active: true }, { projection: { _id: 1 } }).toArray()).map((b) => b._id));\n      let n = 0;\n      for (const p of rows) {\n        let r = 'wait';\n        if (mid.length < 5000 && !hold.has(p.email) && !_rkRwHold.has(p.email) && !_rkBusyN.has(p.email)) {\n          const job = _rkDecayOne(p._id, cfg, now, banned.has(p.email));\n          _rkRwNow = { email: p.email, p: job.then(() => {}, () => {}) };\n          try { r = await job; } finally { _rkRwNow = null; }\n        }\n        if (r === 'done') n++;\n        else if (season) throw Object.assign(new Error('ranked decay left pending'), { rkMsg: '還有太久沒打的扣分沒有做完' });\n      }\n      if (n) console.log('[ranked] 太久沒打扣分', n);\n      return n;\n    }\n    // <<< v233-ranked-decay\n    // >>> v215-ranked-player-pages\n",
    "\n    // <<< v218-tourn-reward\n    // >>> v215-ranked-player-pages\n"
   ],
   [
    "\n    const RK_STAND_MAX_BATCH = 10;\n    async function _rkStandingsRows(cfg, seasonId, size, maxBatch = RK_STAND_MAX_BATCH, pauseMs = 0, at = Date.now()) {\n      const bans = await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray();\n",
    "\n    const RK_STAND_MAX_BATCH = 10;\n    async function _rkStandingsRows(cfg, seasonId, size, maxBatch = RK_STAND_MAX_BATCH, pauseMs = 0) {\n      const bans = await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray();\n"
   ],
   [
    "\n        if (k) await new Promise((r) => (pauseMs > 0 ? setTimeout(r, pauseMs) : setImmediate(r)));\n        const q = { seasonId, games: { $gte: minGames }, ..._rkBoardCond(cfg, at) };   // ⭐v2.33 太久沒打的暫時不列（at：結算用賽季結束的時刻）\n        if (floor !== null) { q.rating = { $lte: floor }; if (seen.length) q._id = { $nin: seen }; }\n",
    "\n        if (k) await new Promise((r) => (pauseMs > 0 ? setTimeout(r, pauseMs) : setImmediate(r)));\n        const q = { seasonId, games: { $gte: minGames } };\n        if (floor !== null) { q.rating = { $lte: floor }; if (seen.length) q._id = { $nin: seen }; }\n"
   ],
   [
    "\n          rankedApi: 1, visible: true, season: { id: season._id, name: season.name },\n          size: cfg.leaderboardSize, minGames: _rkBoardMinGames(cfg), idleDays: cfg.boardIdleDays, updatedAt: lb.at, myRank,\n          myPct: email ? await _rkPercentileOf(cfg, season._id, email) : null,   // ⭐v2.26\n",
    "\n          rankedApi: 1, visible: true, season: { id: season._id, name: season.name },\n          size: cfg.leaderboardSize, minGames: _rkBoardMinGames(cfg), updatedAt: lb.at, myRank,\n          myPct: email ? await _rkPercentileOf(cfg, season._id, email) : null,   // ⭐v2.26\n"
   ],
   [
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince, decaySince: cur.decaySince, openSince: cur.openSince });\n        if (cfg.enabled && !cur.enabled) cfg.openSince = Date.now();   // ⭐v2.33 總開關關→開：關著的日子不算太久沒打\n        if (cfg.tournRewardEnabled && !cur.tournRewardEnabled) cfg.rewardSince = Date.now();   // ⭐v2.18 關→開：從這一刻起結束的賽事才發\n        // ⭐v2.33 剛開啟、或改了門檻／寬限天數 ⇒ 從這一刻重新起算（以前沒打的日子不追溯，不會一存檔就有人被扣好幾天）\n        if (cfg.decayEnabled && (!cur.decayEnabled || cfg.decayFloor !== cur.decayFloor || cfg.decayGraceDays !== cur.decayGraceDays)) cfg.decaySince = Date.now();\n        await _rkRuleChange(async () => {   // ⭐v2.23 與外框卸下互斥\n",
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince });\n        if (cfg.tournRewardEnabled && !cur.tournRewardEnabled) cfg.rewardSince = Date.now();   // ⭐v2.18 關→開：從這一刻起結束的賽事才發\n        await _rkRuleChange(async () => {   // ⭐v2.23 與外框卸下互斥\n"
   ],
   [
    "\n        console.warn('[ranked] 結算前獎勵入帳失敗:', e && e.message);\n        return { ok: false, code: 503, error: '結算前的加減分沒有做完，請稍後再結算：' + ((e && e.rkMsg) || '資料庫錯誤') };   // 資料庫的原始訊息可能帶 email（單子的 _id）⇒ 只進 log\n      }\n",
    "\n        console.warn('[ranked] 結算前獎勵入帳失敗:', e && e.message);\n        return { ok: false, code: 503, error: '錦標賽獎勵入帳失敗，請稍後再結算：' + ((e && e.rkMsg) || '資料庫錯誤') };   // 資料庫的原始訊息可能帶 email（單子的 _id）⇒ 只進 log\n      }\n"
   ],
   [
    "\n      // ⭐v2.15 排名名單改由共用函式產生（玩家端排行榜也用同一份；判準只有一份，Rule 38）\n      const standings = (await _rkStandingsRows(cfg, s._id, size, Infinity, 50, Math.min(nowMs, Number(s.endAt) || nowMs))).map(({ nick, ...row }) => row);   // ⭐v2.16 結算不設批數上限、每批之間停 50ms（複審 P2-A／P3-5）\n      const r = await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id, settled: { $ne: true } },\n",
    "\n      // ⭐v2.15 排名名單改由共用函式產生（玩家端排行榜也用同一份；判準只有一份，Rule 38）\n      const standings = (await _rkStandingsRows(cfg, s._id, size, Infinity, 50)).map(({ nick, ...row }) => row);   // ⭐v2.16 結算不設批數上限、每批之間停 50ms（複審 P2-A／P3-5）\n      const r = await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id, settled: { $ne: true } },\n"
   ],
   [
    "\n          const entry = { at: now, by: adm.email, from: Number.isFinite(cur.rating) ? cur.rating : null, to, reason: rs.v };\n          const set = { ..._rkDecayMark(cfg, cur, now), rating: to, ver: (curVer || 0) + 1, adjustments: [...(Array.isArray(cur.adjustments) ? cur.adjustments : []), entry].slice(-50) };\n          // 已完成定級 ⇒ 調高可以刷新本季最高階級（調低不收回已達到的最高階級）\n",
    "\n          const entry = { at: now, by: adm.email, from: Number.isFinite(cur.rating) ? cur.rating : null, to, reason: rs.v };\n          const set = { rating: to, ver: (curVer || 0) + 1, adjustments: [...(Array.isArray(cur.adjustments) ? cur.adjustments : []), entry].slice(-50) };\n          // 已完成定級 ⇒ 調高可以刷新本季最高階級（調低不收回已達到的最高階級）\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean; todayScored?: number;\n    /** ⭐v6.765 太久沒打會扣分（管理員有開、而且分數高於門檻或這一輪已經扣過才有）：nextAt＝下一次扣分的時刻、pts＝這一輪已扣幾分 */\n    decay?: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null };\n    /** ⭐v6.765 太久沒打，暫時不列入排行榜 */\n    offBoard?: boolean } | null;\n  /** ⭐v6.743 每人每日計分上限 */\n",
  "pairs": [
   [
    "\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean; todayScored?: number;\n    /** ⭐v6.765 太久沒打會扣分（管理員有開、而且分數高於門檻或這一輪已經扣過才有）：nextAt＝下一次扣分的時刻、pts＝這一輪已扣幾分 */\n    decay?: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null };\n    /** ⭐v6.765 太久沒打，暫時不列入排行榜 */\n    offBoard?: boolean } | null;\n  /** ⭐v6.743 每人每日計分上限 */\n",
    "\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n  me?: { rating: number; games: number; wins: number; losses: number; placement: boolean; tier: number | null; peakTier: number | null; hold?: boolean; todayScored?: number } | null;\n  /** ⭐v6.743 每人每日計分上限 */\n"
   ],
   [
    "\n  minGames?: number;\n  /** ⭐v6.765 幾天沒打就暫時不列入（0＝沒有這條規則） */\n  idleDays?: number;\n  updatedAt?: number;\n",
    "\n  minGames?: number;\n  updatedAt?: number;\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-view.ts": {
  "marker": "\n\n/** ⭐v6.765 「我的積分」太久沒打的提醒：已經在扣 ⇒ 扣了幾分；一天內要開始扣 ⇒ 期限；其餘 ⇒ 規則。沒有這條規則、或分數還沒到門檻 ⇒ 空字串。 */\nexport function rankedIdleText(d: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null } | null | undefined, now: number): string {\n  if (!d) return '';\n  if (d.pts > 0) return '太久沒打，已扣 ' + d.pts + ' 分' + (d.nextAt ? '；打完一場計分的對局就不再扣' : '');\n  if (!d.nextAt) return '';\n  if (d.nextAt - now < 86400000) return rankedTimeText(Math.max(now, d.nextAt)) + ' 前沒打，會開始每天扣 ' + d.perDay + ' 分';\n  return d.floor + ' 分以上，連續 ' + d.days + ' 天沒打會每天扣 ' + d.perDay + ' 分';\n}\n/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.765 「我的積分」太久沒打的提醒：已經在扣 ⇒ 扣了幾分；一天內要開始扣 ⇒ 期限；其餘 ⇒ 規則。沒有這條規則、或分數還沒到門檻 ⇒ 空字串。 */\nexport function rankedIdleText(d: { floor: number; days: number; perDay: number; pts: number; nextAt: number | null } | null | undefined, now: number): string {\n  if (!d) return '';\n  if (d.pts > 0) return '太久沒打，已扣 ' + d.pts + ' 分' + (d.nextAt ? '；打完一場計分的對局就不再扣' : '');\n  if (!d.nextAt) return '';\n  if (d.nextAt - now < 86400000) return rankedTimeText(Math.max(now, d.nextAt)) + ' 前沒打，會開始每天扣 ' + d.perDay + ' 分';\n  return d.floor + ' 分以上，連續 ' + d.days + ' 天沒打會每天扣 ' + d.perDay + ' 分';\n}\n/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */\n",
    "\n\n/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.765';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.765';\n",
    "\n */\nexport const VERSION = '6.764';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    let backErr = '';\n    const still = () => !rkBackDead && mode === 'online' && !game && (!roomCode || roomCode === code);\n",
  "pairs": [
   [
    "\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    let backErr = '';\n    const still = () => !rkBackDead && mode === 'online' && !game && (!roomCode || roomCode === code);\n",
    "\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    const still = () => !rkBackDead && mode === 'online' && !game && (!roomCode || roomCode === code);\n"
   ],
   [
    "\n        await handleReturnToOldRoom({ roomId: code, roomName: code, status: 'playing', seatIdx: null, via: 'email', lastSeenAt: null }, still);\n        backErr = onlineError;\n        if (roomCode === code || casualVerModalKey || oldRoomGone || i >= 2 || !still()) break;\n",
    "\n        await handleReturnToOldRoom({ roomId: code, roomName: code, status: 'playing', seatIdx: null, via: 'email', lastSeenAt: null }, still);\n        if (roomCode === code || casualVerModalKey || oldRoomGone || i >= 2 || !still()) break;\n"
   ],
   [
    "\n    } finally { rkReturning = false; clearTimeout(rkReturnTimer); }\n    if (roomCode !== code && !still()) { if (onlineError === backErr) onlineError = ''; return; }   // 玩家已經去做別的（遮罩 12 秒後會收起來）⇒ 不動他的畫面；房號還記著；⭐v6.765 接回失敗的訊息不留在大廳\n    if (casualVerModalKey) return;   // 版本提示開著 ⇒ 等玩家選：先不更新 ⇒ 接著進房；更新並重新載入 ⇒ 網址還留著房號，載入後再進一次\n",
    "\n    } finally { rkReturning = false; clearTimeout(rkReturnTimer); }\n    if (roomCode !== code && !still()) return;   // 玩家已經去做別的（遮罩 12 秒後會收起來）⇒ 不動他的畫面；房號還記著\n    if (casualVerModalKey) return;   // 版本提示開著 ⇒ 等玩家選：先不更新 ⇒ 接著進房；更新並重新載入 ⇒ 網址還留著房號，載入後再進一次\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  import { listReplays, correctReplayResults } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote, rankedIdleText } from '$lib/ranked/ranked-view';\n\n",
  "pairs": [
   [
    "\n  import { listReplays, correctReplayResults } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote, rankedIdleText } from '$lib/ranked/ranked-view';\n\n",
    "\n  import { listReplays, correctReplayResults } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n\n"
   ],
   [
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if rankedIdleText(me.decay, Date.now())}<br /><span class:idle={(me.decay?.pts ?? 0) > 0}>{rankedIdleText(me.decay, Date.now())}</span>{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n",
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n"
   ],
   [
    "\n                <span>我的名次</span>\n                <b>{board?.myRank ? '#' + board.myRank : me.placement ? '定級中' : toBoard > 0 ? '再打 ' + toBoard + ' 場上榜' : me.offBoard ? '太久沒打，暫不列入' : '未進前 ' + (board?.size ?? 100) + ' 名'}</b>\n                {#if !me.placement}<span class=\"mine-rt\">{me.rating} 分</span>{/if}\n",
    "\n                <span>我的名次</span>\n                <b>{board?.myRank ? '#' + board.myRank : me.placement ? '定級中' : toBoard > 0 ? '再打 ' + toBoard + ' 場上榜' : '未進前 ' + (board?.size ?? 100) + ' 名'}</b>\n                {#if !me.placement}<span class=\"mine-rt\">{me.rating} 分</span>{/if}\n"
   ],
   [
    "\n              </table>\n              <p class=\"lb-foot\">打滿 {board.minGames} 場才會上榜（禁賽、保留中{#if board.idleDays}、{board.idleDays} 天沒打的{/if}不列入）</p>\n            {/if}\n",
    "\n              </table>\n              <p class=\"lb-foot\">打滿 {board.minGames} 場才會上榜（禁賽、保留中不列入）</p>\n            {/if}\n"
   ],
   [
    "\n  .note { font-size: 12px; color: var(--ui-text-muted); margin: 10px 0 0; }\n  .note .idle { color: var(--ui-danger); font-weight: 600; }\n  /* 階級顏色（依階級序號；兩個主題各自挑過對比） */\n",
    "\n  .note { font-size: 12px; color: var(--ui-text-muted); margin: 10px 0 0; }\n  /* 階級顏色（依階級序號；兩個主題各自挑過對比） */\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n        <div class=\"log-body\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n        <div class=\"log-body\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.765</span> <b>積分賽準備加入「太久沒打會扣分」的規則</b><br></summary>\n        <div class=\"log-body\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.765</span> <b>積分賽準備加入「太久沒打會扣分」的規則</b><br></summary>\n        <div class=\"log-body\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.750\">\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n        <div class=\"log-body\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.720\">\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.765\n",
  "pairs": [
   [
    "6.765\n",
    "6.764\n"
   ]
  ]
 }
};

export function revertV6765IfPresent(path, source) {
  const edit = V6765_EDITS[path];
  let text = revertV6766IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6765 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
