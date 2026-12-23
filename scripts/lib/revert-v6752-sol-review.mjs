// v6.752 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.751）。
//   歷史守衛的還原鏈由新到舊：revert-v6751 先呼叫本檔，把 v6.752 的改動退回 v6.751。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6753IfPresent } from './revert-v6753-sol-review.mjs';   // ⭐v6.753：還原鏈由新到舊，先退回 v6.752

export const V6752_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n",
  "pairs": [
   [
    "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n",
    "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n"
   ],
   [
    "\n  ['rewardMinPlayersSite','錦標賽獎勵：網站賽最少上場人數',2,256,1], ['rewardMinPlayersComm','錦標賽獎勵：社群賽最少上場人數',2,256,1], ['rewardSeasonCap','錦標賽獎勵：每人每季上限（手動調低分數不會退還額度）',0,5000,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','雙方都接受後顯示對手階級'],['showOppRating','雙方都接受後顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n",
    "\n  ['rewardMinPlayersSite','錦標賽獎勵：網站賽最少上場人數',2,256,1], ['rewardMinPlayersComm','錦標賽獎勵：社群賽最少上場人數',2,256,1], ['rewardSeasonCap','錦標賽獎勵：每人每季上限（手動調低分數不會退還額度）',0,5000,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.752';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.751';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n  try { app.locals = app.locals || {}; app.locals._adminScanYield = adminScanYield; } catch (e) { /* app 尚未就緒時略過 */ }\n  // >>> v223-admin-heavy\n  // ⭐v2.23（Sol 6.2 複審 v6.751 P2-2；Rule 92）後台大型統計的中央閘：全站同一時間只跑一份（牌組原型統計／明細／對戰矩陣、積分賽統計共用）。\n  //   以前每一種、每一個賽季各自掃 ⇒ 同時開幾個分頁就同時掃好幾次大集合。現在依序排隊；排隊中的先看快取（同一份不重算）；排太多直接回忙碌。\n  //   純記憶體、沒有計時器；拿到通行證一定要在 finally 還回去。萬一有一份卡住超過 10 分鐘 ⇒ 下一個請求直接接手（不會永遠鎖死）。\n  const ADMIN_HEAVY_QUEUE = 6, ADMIN_HEAVY_STUCK_MS = 10 * 60 * 1000;\n  let _ahTok = 0, _ahAt = 0;            // _ahTok：0＝沒有人在跑\n  let _ahSeq = 0;\n  const _ahWait = [];\n  function _ahGrant() {\n    const tok = ++_ahSeq; _ahTok = tok; _ahAt = Date.now();\n    return () => { if (_ahTok !== tok) return; _ahTok = 0; const next = _ahWait.shift(); if (next) next(_ahGrant()); };\n  }\n  /** 回 Promise<還回函式>；排隊太多 ⇒ null（呼叫端回 503）。 */\n  function adminHeavyEnter() {\n    if (!_ahTok || Date.now() - _ahAt > ADMIN_HEAVY_STUCK_MS) return Promise.resolve(_ahGrant());\n    if (_ahWait.length >= ADMIN_HEAVY_QUEUE) return Promise.resolve(null);\n    return new Promise((r) => { _ahWait.push(r); });\n  }\n  const ADMIN_HEAVY_BUSY = '後台正在計算其他統計，請稍後再試';\n  try { app.locals._adminHeavyEnter = adminHeavyEnter; } catch (e) { /* 同上 */ }\n  // <<< v223-admin-heavy\n\n",
  "pairs": [
   [
    "\n  try { app.locals = app.locals || {}; app.locals._adminScanYield = adminScanYield; } catch (e) { /* app 尚未就緒時略過 */ }\n  // >>> v223-admin-heavy\n  // ⭐v2.23（Sol 6.2 複審 v6.751 P2-2；Rule 92）後台大型統計的中央閘：全站同一時間只跑一份（牌組原型統計／明細／對戰矩陣、積分賽統計共用）。\n  //   以前每一種、每一個賽季各自掃 ⇒ 同時開幾個分頁就同時掃好幾次大集合。現在依序排隊；排隊中的先看快取（同一份不重算）；排太多直接回忙碌。\n  //   純記憶體、沒有計時器；拿到通行證一定要在 finally 還回去。萬一有一份卡住超過 10 分鐘 ⇒ 下一個請求直接接手（不會永遠鎖死）。\n  const ADMIN_HEAVY_QUEUE = 6, ADMIN_HEAVY_STUCK_MS = 10 * 60 * 1000;\n  let _ahTok = 0, _ahAt = 0;            // _ahTok：0＝沒有人在跑\n  let _ahSeq = 0;\n  const _ahWait = [];\n  function _ahGrant() {\n    const tok = ++_ahSeq; _ahTok = tok; _ahAt = Date.now();\n    return () => { if (_ahTok !== tok) return; _ahTok = 0; const next = _ahWait.shift(); if (next) next(_ahGrant()); };\n  }\n  /** 回 Promise<還回函式>；排隊太多 ⇒ null（呼叫端回 503）。 */\n  function adminHeavyEnter() {\n    if (!_ahTok || Date.now() - _ahAt > ADMIN_HEAVY_STUCK_MS) return Promise.resolve(_ahGrant());\n    if (_ahWait.length >= ADMIN_HEAVY_QUEUE) return Promise.resolve(null);\n    return new Promise((r) => { _ahWait.push(r); });\n  }\n  const ADMIN_HEAVY_BUSY = '後台正在計算其他統計，請稍後再試';\n  try { app.locals._adminHeavyEnter = adminHeavyEnter; } catch (e) { /* 同上 */ }\n  // <<< v223-admin-heavy\n\n",
    "\n  try { app.locals = app.locals || {}; app.locals._adminScanYield = adminScanYield; } catch (e) { /* app 尚未就緒時略過 */ }\n\n"
   ],
   [
    "\n      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n      const _heavy = typeof adminHeavyEnter === 'function' ? await adminHeavyEnter() : () => {};   // ⭐v2.23 大型統計一次只跑一份\n      if (!_heavy) return res.status(503).json({ error: ADMIN_HEAVY_BUSY });\n      try {\n        if (res.destroyed === true) return;   // 排隊期間對方已經離開 ⇒ 不白算\n        const hit2 = _archDetailCache.get(ck);         // 排隊期間別人剛算好同一份 ⇒ 直接用\n        if (hit2 && Date.now() - hit2.at < 60000) return res.json({ ...hit2.data, cached: true });\n        const nameMap = await getCardNameMap();\n",
    "\n      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n      try {\n        const nameMap = await getCardNameMap();\n"
   ],
   [
    "\n                          cards: [], representative60: [], representative60Win: [], winSample: 0, hiddenGems: [] };\n          _archDetailCache.set(ck, { at: Date.now(), data: empty });\n          return res.json(empty);\n",
    "\n                          cards: [], representative60: [], representative60Win: [], winSample: 0, hiddenGems: [] };\n          _archDetailCache.set(ck, { at: now, data: empty });\n          return res.json(empty);\n"
   ],
   [
    "\n        };\n        _archDetailCache.set(ck, { at: Date.now(), data });\n        if (_archDetailCache.size > 50) { const k = _archDetailCache.keys().next().value; _archDetailCache.delete(k); }\n",
    "\n        };\n        _archDetailCache.set(ck, { at: now, data });\n        if (_archDetailCache.size > 50) { const k = _archDetailCache.keys().next().value; _archDetailCache.delete(k); }\n"
   ],
   [
    "\n        console.warn('[deck-archetype-detail] error:', e.message);\n        res.status(500).json({ error: e.message });\n      } finally { _heavy(); }\n    });\n\n",
    "\n        console.warn('[deck-archetype-detail] error:', e.message);\n        res.status(500).json({ error: e.message });\n      }\n    });\n\n"
   ],
   [
    "\n      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n      const _heavy = typeof adminHeavyEnter === 'function' ? await adminHeavyEnter() : () => {};   // ⭐v2.23 大型統計一次只跑一份\n      if (!_heavy) return res.status(503).json({ error: ADMIN_HEAVY_BUSY });\n      try {\n        if (res.destroyed === true) return;   // 排隊期間對方已經離開 ⇒ 不白算\n        const hit2 = _archStatsCache.get(ck);         // 排隊期間別人剛算好同一份 ⇒ 直接用\n        if (hit2 && Date.now() - hit2.at < 60000) return res.json({ ...hit2.data, cached: true });\n        const nameMap = await getCardNameMap();\n",
    "\n      if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n      try {\n        const nameMap = await getCardNameMap();\n"
   ],
   [
    "\n                       ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? pack(k) : null])) };\n        _archStatsCache.set(ck, { at: Date.now(), data });\n        if (_archStatsCache.size > 50) { const k = _archStatsCache.keys().next().value; _archStatsCache.delete(k); }\n",
    "\n                       ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? pack(k) : null])) };\n        _archStatsCache.set(ck, { at: now, data });\n        if (_archStatsCache.size > 50) { const k = _archStatsCache.keys().next().value; _archStatsCache.delete(k); }\n"
   ],
   [
    "\n        console.warn('[deck-archetype-stats] error:', e.message);\n        res.status(500).json({ error: e.message });\n      } finally { _heavy(); }\n    });\n\n",
    "\n        console.warn('[deck-archetype-stats] error:', e.message);\n        res.status(500).json({ error: e.message });\n      }\n    });\n\n"
   ],
   [
    "\n    if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n    const _heavy = typeof adminHeavyEnter === 'function' ? await adminHeavyEnter() : () => {};   // ⭐v2.23 大型統計一次只跑一份\n    if (!_heavy) return res.status(503).json({ error: ADMIN_HEAVY_BUSY });\n    try {\n      if (res.destroyed === true) return;   // 排隊期間對方已經離開 ⇒ 不白算\n      const hit2 = _archMatchupCache.get(ck);         // 排隊期間別人剛算好同一份 ⇒ 直接用\n      if (hit2 && Date.now() - hit2.at < 60000) return res.json({ ...hit2.data, cached: true });\n      const nameMap = await getCardNameMap();\n",
    "\n    if (hit && now - hit.at < 60000) return res.json({ ...hit.data, cached: true });\n    try {\n      const nameMap = await getCardNameMap();\n"
   ],
   [
    "\n                     ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? out[k] : null])), at: now };\n      _archMatchupCache.set(ck, { at: Date.now(), data });\n      if (_archMatchupCache.size > 30) { const k0 = _archMatchupCache.keys().next().value; _archMatchupCache.delete(k0); }\n",
    "\n                     ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? out[k] : null])), at: now };\n      _archMatchupCache.set(ck, { at: now, data });\n      if (_archMatchupCache.size > 30) { const k0 = _archMatchupCache.keys().next().value; _archMatchupCache.delete(k0); }\n"
   ],
   [
    "\n      res.status(500).json({ error: e.message });\n    } finally { _heavy(); }\n  });\n",
    "\n      res.status(500).json({ error: e.message });\n    }\n  });\n"
   ],
   [
    "\n      reportButton: false,            // 「回報問題」按鈕（預設關）\n      fleeCooldownSec: 0,             // ⭐v2.23 雙方都接受後（看得到對手名稱、階級了）沒開打就離開 ⇒ 幾秒後才能再排（站長 2026-12-23；0＝不罰）\n      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）\n",
    "\n      reportButton: false,            // 「回報問題」按鈕（預設關）\n      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）\n"
   ],
   [
    "\n      out.reportButton = r.reportButton === true;\n      out.fleeCooldownSec = _rkClampInt(r.fleeCooldownSec, 0, 3600, D.fleeCooldownSec);\n      out.keepPrevSeasonFrames = r.keepPrevSeasonFrames === true;\n",
    "\n      out.reportButton = r.reportButton === true;\n      out.keepPrevSeasonFrames = r.keepPrevSeasonFrames === true;\n"
   ],
   [
    "\n    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n    // >>> v223-frame-guard\n    // ⭐v2.23（Sol 6.2 複審 v6.751 P2-5）外框「卸下」與「規則改變」互斥。以前只在寫入前看一次有沒有變；寫入還沒完成時管理員改了設定／賽季 ⇒ 用舊規則卸掉剛變合法的外框。\n    //   ・規則改變（存設定、開始／結束／刪除賽季）走 _rkRuleChange：先擋住新的卸下，等正在寫的那幾筆寫完，再改規則 ⇒ 卸下一定完整發生在改變之前，或看到新規則而不寫。\n    //   ・最高階級剛更新的人（寫入前先記在記憶體）⇒ 手上的最高階級可能是舊的，這一輪不卸，留到下一輪重新讀。\n    //   全部只看記憶體，不增加任何查詢。\n    let _rkRuleHold = 0;\n    const _rkFrvWrites = new Set();\n    async function _rkRuleChange(fn) {\n      _rkRuleHold++;\n      try { while (_rkFrvWrites.size) await Promise.allSettled([..._rkFrvWrites]); return await fn(); } finally { _rkRuleHold--; }\n    }\n    function _rkFrvTrack(p) { _rkFrvWrites.add(p); const off = () => { _rkFrvWrites.delete(p); }; p.then(off, off); return p; }\n    const RK_PEAK_FRESH_MS = 2 * 60 * 1000;   // 與外框重驗的租約同長：一批最多做這麼久\n    const _rkPeakAt = new Map();              // email → 最近一次寫入最高階級的時間（最多 5000 筆，舊的先丟）\n    function _rkPeakMark(pid, set) {\n      if (!set || set.peakTier === undefined) return;\n      const e = String(pid).slice(String(pid).indexOf('__') + 2);\n      _rkPeakAt.delete(e); _rkPeakAt.set(e, Date.now());\n      if (_rkPeakAt.size > 5000) _rkPeakAt.delete(_rkPeakAt.keys().next().value);\n    }\n    const _rkPeakFresh = (email) => { const t = _rkPeakAt.get(email); return !!t && Date.now() - t < RK_PEAK_FRESH_MS; };\n    // <<< v223-frame-guard\n    /** 同組對手每日計數的鍵（當成 Mongo 欄位名 ⇒ 不可含「.」「$」）。⭐v1.93 抽成一份，admin 處置衝突共用。 */\n",
    "\n    const _rkPlayerId = (seasonId, email) => String(seasonId) + '__' + email;\n    /** 同組對手每日計數的鍵（當成 Mongo 欄位名 ⇒ 不可含「.」「$」）。⭐v1.93 抽成一份，admin 處置衝突共用。 */\n"
   ],
   [
    "\n        const pl = m.plan[i];\n        _rkPeakMark(pl.pid, pl.set);   // ⭐v2.23\n        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set });\n",
    "\n        const pl = m.plan[i];\n        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set });\n"
   ],
   [
    "\n        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {\n          _rkPeakMark(pl.pid, pl.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, { $set: { ...pl.set, ..._rkMarkSet(cur, mark) } });\n",
    "\n        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, { $set: { ...pl.set, ..._rkMarkSet(cur, mark) } });\n"
   ],
   [
    "\n          if (dx.inexact) inexact[i === 0 ? 'a' : 'b'] = dx.inexact;\n          _rkPeakMark(pl.pid, dx.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: dx.set });\n",
    "\n          if (dx.inexact) inexact[i === 0 ? 'a' : 'b'] = dx.inexact;\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: dx.set });\n"
   ],
   [
    "\n    }\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.ready': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n",
    "\n    }\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n"
   ],
   [
    "\n        let voided;\n        // ⭐v2.23 沒開打、本人不在座位上，而對手還坐著而且準備好了 ⇒ 是本人跑掉的（只用這次本來就讀到的房間）\n        const _st2 = sameRoom && asker && room.status === 'lobby' && !p.gameId && Array.isArray(room.seats) ? room.seats.slice(0, 2).filter((x) => x && x.uid) : [];\n        const fled = _st2.length === 1 && _rkEmail(_st2[0].email) !== asker && _st2[0].ready === true && [p.a.email, p.b.email].includes(_rkEmail(_st2[0].email));\n        if (sameRoom && room.status === 'ended') {\n",
    "\n        let voided;\n        if (sameRoom && room.status === 'ended') {\n"
   ],
   [
    "\n        }\n        if (voided) return fled ? { ...voided, fled: true } : voided;\n        p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n",
    "\n        }\n        if (voided) return voided;\n        p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n"
   ],
   [
    "\n    /** 找出本季新結束的賽事，開獎勵單。功能開啟之前、本季開始之前（或結束之後）結束的賽事不發。 */\n    //   ⭐v2.23（Sol 6.2 複審 v6.751 P2-7）以前一次讀 1000 場、沒有排序也不會接著往後 ⇒ 第 1001 場永遠輪不到。改成依開始時間（既有索引）分批：\n    //     平常一次最多 5 批 × 200 場（讀取量上限與以前相同），還沒掃完就記住掃到哪裡，下一次（5 分鐘後）接著掃；季末結算（strict）一路掃到完。\n    //     同一時刻開始的賽事用 _id 排除已看過的，不漏也不重（重複看到也有「ev|」記號擋著）。\n    const RK_RW_PAGE = 200, RK_RW_PAGES = 5;\n    let _rkRwCur = null;   // { sid, at, ids }：平常掃描的斷點；null＝上次掃完了\n    async function _rkRewardScan(cfg, season, now, back, strict) {\n      const to = Math.min(now, season.endAt);\n      let cur = !strict && _rkRwCur && _rkRwCur.sid === season._id ? _rkRwCur : { sid: season._id, at: to - back, ids: [] };\n      let made = 0;\n      for (let page = 0; strict || page < RK_RW_PAGES; page++) {\n        const lite = await db.collection('tournamentArchives').find({ startedAt: { $gte: cur.at }, ...(cur.ids.length ? { _id: { $nin: cur.ids } } : {}) },\n          { projection: { finishedAt: 1, startedAt: 1 } }).sort({ startedAt: 1 }).limit(RK_RW_PAGE).toArray();\n        made += await _rkRewardScanPage(cfg, season, now, to, lite);\n        if (lite.length < RK_RW_PAGE) { if (!strict) _rkRwCur = null; return made; }\n        const at = lite[lite.length - 1].startedAt;\n        cur = { sid: season._id, at, ids: [...(at === cur.at ? cur.ids : []), ...lite.filter((a) => a.startedAt === at).map((a) => a._id)] };\n        if (!strict) _rkRwCur = cur;\n        await new Promise((r) => setImmediate(r));   // 每批之間讓出事件迴圈\n      }\n      return made;\n    }\n    async function _rkRewardScanPage(cfg, season, now, to, lite) {\n      const from = Math.max(Number(cfg.rewardSince) || now, season.startAt);\n      const fresh = lite.filter((a) => a.finishedAt >= from && a.finishedAt <= to && !_rkRwSeen.has(a._id));\n",
    "\n    /** 找出本季新結束的賽事，開獎勵單。功能開啟之前、本季開始之前（或結束之後）結束的賽事不發。 */\n    async function _rkRewardScan(cfg, season, now, back) {\n      const from = Math.max(Number(cfg.rewardSince) || now, season.startAt), to = Math.min(now, season.endAt);\n      const lite = await db.collection('tournamentArchives').find({ startedAt: { $gte: to - back } }, { projection: { finishedAt: 1 } }).limit(1000).toArray();\n      const fresh = lite.filter((a) => a.finishedAt >= from && a.finishedAt <= to && !_rkRwSeen.has(a._id));\n"
   ],
   [
    "\n      const mark = (set) => db.collection(RK_REWARD_COLL).updateOne({ _id: rw._id, status: 'pending' }, { $set: set });\n      const pid = _rkPlayerId(rw.seasonId, rw.email);\n      const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pid });\n      const ids = cur && Array.isArray(cur.rewardIds) ? cur.rewardIds : [];\n      const had = ids.find((x) => x.id === rw._id);\n      // 上次加完分、還沒改單子就中斷。⭐v2.23（Sol P2-6）這一步要排在禁賽、保留、上限之前：分數已經在身上了，之後才被禁賽也不可以記成「沒發」\n      if (had) { await mark({ status: 'applied', applied: had.pts, appliedAt: now }); return 'applied'; }\n      if (banned) { await mark({ status: 'skipped', skip: 'banned', appliedAt: now }); return 'skipped'; }\n      if (!_rkRewardReady(cfg, cur)) return 'wait';\n      const total = Number(cur.rewardTotal) || 0, pts = Math.min(rw.points, cfg.rewardSeasonCap - total);\n",
    "\n      const mark = (set) => db.collection(RK_REWARD_COLL).updateOne({ _id: rw._id, status: 'pending' }, { $set: set });\n      if (banned) { await mark({ status: 'skipped', skip: 'banned', appliedAt: now }); return 'skipped'; }\n      const pid = _rkPlayerId(rw.seasonId, rw.email);\n      const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pid });\n      if (!_rkRewardReady(cfg, cur)) return 'wait';\n      const ids = Array.isArray(cur.rewardIds) ? cur.rewardIds : [];\n      const had = ids.find((x) => x.id === rw._id);\n      if (had) { await mark({ status: 'applied', applied: had.pts, appliedAt: now }); return 'applied'; }   // 上次加完分、還沒改單子就中斷\n      const total = Number(cur.rewardTotal) || 0, pts = Math.min(rw.points, cfg.rewardSeasonCap - total);\n"
   ],
   [
    "\n      if (cur.peakRating == null || to > cur.peakRating) set.peakRating = to;\n      _rkPeakMark(pid, set);\n      const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n",
    "\n      if (cur.peakRating == null || to > cur.peakRating) set.peakRating = to;\n      const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n"
   ],
   [
    "\n     */\n    //   ⭐v2.23（Sol P2-7）等待中的單子依 _id 分批讀（每批 5000）：平常一次一批、下一次接著往後；季末結算讀到完 ⇒ 前面一直不能入帳的人不會擋住後面的人。\n    const RK_RW_APPLY_PAGE = 5000;\n    let _rkApCur = null;   // { sid, id }\n    async function _rkRewardApply(cfg, season, now, strict) {\n      let n = 0, last = !strict && _rkApCur && _rkApCur.sid === season._id ? _rkApCur.id : null;\n      for (;;) {\n        const all = await db.collection(RK_REWARD_COLL).find({ status: 'pending', seasonId: season._id, ...(last !== null ? { _id: { $gt: last } } : {}) },\n          { projection: { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 } }).sort({ _id: 1 }).limit(RK_RW_APPLY_PAGE).toArray();\n        const more = all.length >= RK_RW_APPLY_PAGE;\n        if (all.length) { last = all[all.length - 1]._id; n += await _rkRewardApplyPage(cfg, season, now, strict, all); }\n        if (!strict) { _rkApCur = more ? { sid: season._id, id: last } : null; return n; }\n        if (!more) return n;\n      }\n    }\n    async function _rkRewardApplyPage(cfg, season, now, strict, all) {\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set();\n",
    "\n     */\n    async function _rkRewardApply(cfg, season, now, strict) {\n      const all = await db.collection(RK_REWARD_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 } }).limit(5000).toArray();\n      if (!all.length) return 0;\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set();\n"
   ],
   [
    "\n      _rkRwHold.clear();\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } }).limit(5000).toArray();   // 走 status 索引；平常是 0～幾筆\n      if (mid.length >= 5000) { if (strict) throw Object.assign(new Error('too many pending matches'), { rkMsg: '還沒結算完成的比賽太多' }); return 0; }   // ⭐v2.23 名單不完整 ⇒ 不入帳\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n",
    "\n      _rkRwHold.clear();\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } }).limit(500).toArray();\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n"
   ],
   [
    "\n          if (!(await _rkRewardIndexes())) { if (season) throw Object.assign(new Error('ranked reward index not ready'), { rkMsg: '獎勵索引尚未就緒' }); return 0; }\n          await _rkRewardScan(cfg, se, now, season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS, !!season);\n          if (!season && !_rkRwCur) _rkRwOkAt = now;   // ⭐v2.23 整段掃完才算\n        }\n",
    "\n          if (!(await _rkRewardIndexes())) { if (season) throw Object.assign(new Error('ranked reward index not ready'), { rkMsg: '獎勵索引尚未就緒' }); return 0; }\n          await _rkRewardScan(cfg, se, now, season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS);\n          if (!season) _rkRwOkAt = now;\n        }\n"
   ],
   [
    "\n      if (!cfg.tournRewardEnabled || !(await _rkRewardIndexes())) return [];\n      const l = await db.collection(RK_REWARD_COLL).find({ email, seasonId: season._id }, { projection: { eventName: 1, place: 1, points: 1, applied: 1, status: 1, skip: 1, finishedAt: 1 } })\n        .sort({ finishedAt: -1, _id: -1 }).limit(20).toArray();   // ⭐v2.23（Sol P3-1）由資料庫排序再取 20（以前先隨便取 200 張再排，超過 200 張時最新的可能不見）；索引 {email, seasonId} 已縮到這個人這一季\n      return l.map((r) => ({ at: r.finishedAt || null, event: r.eventName, place: r.place,\n        points: r.status === 'applied' && Number.isFinite(r.applied) ? r.applied : r.points, status: r.status, skip: r.skip || null }));\n",
    "\n      if (!cfg.tournRewardEnabled || !(await _rkRewardIndexes())) return [];\n      const l = await db.collection(RK_REWARD_COLL).find({ email, seasonId: season._id }, { projection: { eventName: 1, place: 1, points: 1, applied: 1, status: 1, skip: 1, finishedAt: 1 } }).limit(200).toArray();\n      return l.sort((x, y) => (y.finishedAt || 0) - (x.finishedAt || 0)).slice(0, 20).map((r) => ({ at: r.finishedAt || null, event: r.eventName, place: r.place,\n        points: r.status === 'applied' && Number.isFinite(r.applied) ? r.applied : r.points, status: r.status, skip: r.skip || null }));\n"
   ],
   [
    "\n    ]));\n    const _rkHistCache = new Map();      // email → { at, key, data: { rows, rewards } }（key＝賽季｜設定代次）\n    const _rkHistInFlight = new Map();   // email｜key → Promise（⭐v2.16 同一人同時的請求合併成一次；Sol 審查 P2-2）\n",
    "\n    ]));\n    const _rkHistCache = new Map();      // email → { at, key, rows }（key＝賽季｜設定代次）\n    const _rkHistInFlight = new Map();   // email｜key → Promise（⭐v2.16 同一人同時的請求合併成一次；Sol 審查 P2-2）\n"
   ],
   [
    "\n    }\n    /** ⭐v2.23（Sol 6.2 複審 v6.751 P2-1）回傳 { rows, rewards }：本季獎勵併進同一份快取，同一人同時請求合併、15 秒內不重查、失敗退避，獎勵功能沒開 ⇒ 不查。\n     *  獎勵讀不到 ⇒ 空的（不影響對戰紀錄），同樣留 15 秒才會再試。\n     *  gen＝呼叫端讀到設定當下的設定代次。設定一改（例：關掉「顯示對手階級」）⇒ 代次變了，舊快取立刻不用（Sol 審查 P2-3）。 */\n    async function _rkHistoryCached(email, season, cfg, gen, now) {\n",
    "\n    }\n    /** gen＝呼叫端讀到設定當下的設定代次。設定一改（例：關掉「顯示對手階級」）⇒ 代次變了，舊快取立刻不用（Sol 審查 P2-3）。 */\n    async function _rkHistoryCached(email, season, cfg, gen, now) {\n"
   ],
   [
    "\n      const hit = _rkHistCache.get(email);\n      if (hit && hit.key === key && now - hit.at < RK_HIST_TTL_MS) return hit.data;\n      const fk = email + '|' + key;\n",
    "\n      const hit = _rkHistCache.get(email);\n      if (hit && hit.key === key && now - hit.at < RK_HIST_TTL_MS) return hit.rows;\n      const fk = email + '|' + key;\n"
   ],
   [
    "\n      const p = (async () => {\n        let data;\n        try { const rows = await _rkHistoryFor(email, season, cfg); data = { rows, rewards: await _rkMyRewards(cfg, email, season).catch(() => []) }; }\n        catch (e) { if (_rkHistFailAt.size > 2000) _rkHistFailAt.clear(); _rkHistFailAt.set(email, Date.now()); throw e; }\n",
    "\n      const p = (async () => {\n        let rows;\n        try { rows = await _rkHistoryFor(email, season, cfg); }\n        catch (e) { if (_rkHistFailAt.size > 2000) _rkHistFailAt.clear(); _rkHistFailAt.set(email, Date.now()); throw e; }\n"
   ],
   [
    "\n          if (_rkHistCache.size > 2000) _rkHistCache.clear();\n          _rkHistCache.set(email, { at: Date.now(), key, data });\n        }\n        return data;\n      })();\n",
    "\n          if (_rkHistCache.size > 2000) _rkHistCache.clear();\n          _rkHistCache.set(email, { at: Date.now(), key, rows });\n        }\n        return rows;\n      })();\n"
   ],
   [
    "\n        if (!season) return res.json({ rankedApi: 1, visible: true, rows: [] });\n        const { rows, rewards } = await _rkHistoryCached(email, season, cfg, gen, now);   // ⭐v2.23 獎勵併入同一份快取\n        res.json({ rankedApi: 1, visible: true, rows, ...(rewards.length ? { rewards } : {}) });\n",
    "\n        if (!season) return res.json({ rankedApi: 1, visible: true, rows: [] });\n        const rows = await _rkHistoryCached(email, season, cfg, gen, now);\n        const rewards = await _rkMyRewards(cfg, email, season).catch(() => []);   // ⭐v2.18\n        res.json({ rankedApi: 1, visible: true, rows, ...(rewards.length ? { rewards } : {}) });\n"
   ],
   [
    "\n        if (!d || typeof d.rankedFrame !== 'string' || !d.rankedFrame || unlocked.includes(d.rankedFrame)) return { r: 'kept', doc: d };\n        if (_rkPeakFresh(d._id)) return { r: 'failed', doc: d };   // ⭐v2.23 剛升階：手上的解鎖清單可能是舊的\n        if (still && !still()) return { r: 'stop', doc: d };\n        if (await _rkFrvTrack(_rkDropRankedFrame(d))) { const admin = _profAdminFrameOf(d); return { r: 'dropped', doc: { ...d, rankedFrame: null, adminFrame: admin, avatarFrame: admin } }; }\n        d = await db.collection(PROF_COLL).findOne({ _id: doc._id }, { projection: { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 } });\n",
    "\n        if (!d || typeof d.rankedFrame !== 'string' || !d.rankedFrame || unlocked.includes(d.rankedFrame)) return { r: 'kept', doc: d };\n        if (still && !still()) return { r: 'stop', doc: d };\n        if (await _rkDropRankedFrame(d)) { const admin = _profAdminFrameOf(d); return { r: 'dropped', doc: { ...d, rankedFrame: null, adminFrame: admin, avatarFrame: admin } }; }\n        d = await db.collection(PROF_COLL).findOne({ _id: doc._id }, { projection: { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 } });\n"
   ],
   [
    "\n    /** 回傳「從現在起，外框規則（設定指紋）與賽季有沒有變」的判斷；只看記憶體。 */\n    const _rkFrvSame = (cfg) => { const key = _rkFrvKey(cfg), sgen = _rkSeasonGen; return () => _rkRuleHold === 0 && sgen === _rkSeasonGen && _rkFrvKey(_rkCfgCache || cfg) === key; };   // ⭐v2.23 _rkRuleHold：規則正在改\n    let _rkFrv = null;   // { sid, running, done, nextAt }（本行程的記憶體判斷）\n",
    "\n    /** 回傳「從現在起，外框規則（設定指紋）與賽季有沒有變」的判斷；只看記憶體。 */\n    const _rkFrvSame = (cfg) => { const key = _rkFrvKey(cfg), sgen = _rkSeasonGen; return () => sgen === _rkSeasonGen && _rkFrvKey(_rkCfgCache || cfg) === key; };\n    let _rkFrv = null;   // { sid, running, done, nextAt }（本行程的記憶體判斷）\n"
   ],
   [
    "\n        const cfg = await _rkGetConfig();\n        const sameRule = _rkFrvSame(cfg);   // ⭐v2.23 只看記憶體\n        if (!_rkVisibleFor(cfg, email)) return res.status(403).json({ rankedApi: 1, error: '積分賽目前沒有開放' });\n",
    "\n        const cfg = await _rkGetConfig();\n        if (!_rkVisibleFor(cfg, email)) return res.status(403).json({ rankedApi: 1, error: '積分賽目前沒有開放' });\n"
   ],
   [
    "\n          adminFrame: Object.hasOwn(doc, 'adminFrame') ? doc.adminFrame : { $exists: false } };\n        if (want && !sameRule()) return res.status(409).json({ rankedApi: 1, error: '積分賽設定剛更新，請再按一次儲存' });\n        const wr = await db.collection(PROF_COLL).updateOne(cas,\n",
    "\n          adminFrame: Object.hasOwn(doc, 'adminFrame') ? doc.adminFrame : { $exists: false } };\n        const wr = await db.collection(PROF_COLL).updateOne(cas,\n"
   ],
   [
    "\n        if (cfg.tournRewardEnabled && !cur.tournRewardEnabled) cfg.rewardSince = Date.now();   // ⭐v2.18 關→開：從這一刻起結束的賽事才發\n        await _rkRuleChange(async () => {   // ⭐v2.23 與外框卸下互斥\n          await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' },\n            { $set: { config: cfg, updatedAt: Date.now(), updatedBy: adm.email } }, { upsert: true });\n          _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;\n        });\n        _rkRewardKick(cfg);   // ⭐v2.18\n",
    "\n        if (cfg.tournRewardEnabled && !cur.tournRewardEnabled) cfg.rewardSince = Date.now();   // ⭐v2.18 關→開：從這一刻起結束的賽事才發\n        await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' },\n          { $set: { config: cfg, updatedAt: Date.now(), updatedBy: adm.email } }, { upsert: true });\n        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;\n        _rkRewardKick(cfg);   // ⭐v2.18\n"
   ],
   [
    "\n          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }\n          await _rkRuleChange(async () => {   // ⭐v2.23\n            await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false, ...(openEnded ? { openEnded: true } : {}) });\n            _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          });\n          // ⭐v2.15 新賽季：戴著的積分賽外框在「賽季真正開始後，排行榜第一次被讀到」時重驗（_rkMaybeRevalidateFrames；排定未來賽季不會提早卸下）\n",
    "\n          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }\n          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false, ...(openEnded ? { openEnded: true } : {}) });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          // ⭐v2.15 新賽季：戴著的積分賽外框在「賽季真正開始後，排行榜第一次被讀到」時重驗（_rkMaybeRevalidateFrames；排定未來賽季不會提早卸下）\n"
   ],
   [
    "\n          if (s.endAt <= now || s.endedEarly) return res.status(400).json({ rankedApi: 1, error: '這個賽季已經結束了' });\n          await _rkRuleChange(async () => {   // ⭐v2.23\n            await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id }, { $set: { endedEarly: true, endAt: Math.max(now, s.startAt) } });\n            _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          });\n          return res.json({ rankedApi: 1, ok: true });\n",
    "\n          if (s.endAt <= now || s.endedEarly) return res.status(400).json({ rankedApi: 1, error: '這個賽季已經結束了' });\n          await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id }, { $set: { endedEarly: true, endAt: Math.max(now, s.startAt) } });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n          return res.json({ rankedApi: 1, ok: true });\n"
   ],
   [
    "\n            started = true;\n            await _rkRuleChange(async () => {   // ⭐v2.23\n            counts.players = (await db.collection(RK_PLAYER_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n",
    "\n            started = true;\n            counts.players = (await db.collection(RK_PLAYER_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n"
   ],
   [
    "\n            await db.collection(RK_SEASON_COLL).deleteOne({ _id: s._id });\n            _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n            });\n          } finally {\n",
    "\n            await db.collection(RK_SEASON_COLL).deleteOne({ _id: s._id });\n          } finally {\n"
   ],
   [
    "\n          const dx = _rkDeltaSet(m, i, cur, false, mark, cfg, nowMs, { keepDaily: true });\n          _rkPeakMark(pl.pid, dx.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: dx.set });\n",
    "\n          const dx = _rkDeltaSet(m, i, cur, false, mark, cfg, nowMs, { keepDaily: true });\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: dx.set });\n"
   ],
   [
    "\n      if (c && c.failAt && now - c.failAt < RK_STATS_FAIL_MS) return Promise.reject(new Error('stats backoff'));\n      const enter = app.locals && app.locals._adminHeavyEnter;   // ⭐v2.23（Sol P2-2）與牌組原型統計共用一個閘：全站一次只跑一份\n      const p = (async () => { const off = typeof enter === 'function' ? await enter() : () => {}; if (!off) throw new Error('heavy queue full'); try { return await _rkStatsBuild(season, cfg); } finally { off(); } })().then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n",
    "\n      if (c && c.failAt && now - c.failAt < RK_STATS_FAIL_MS) return Promise.reject(new Error('stats backoff'));\n      const p = _rkStatsBuild(season, cfg).then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n"
   ],
   [
    "\n          }\n          _rkPeakMark(pid, set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n",
    "\n          }\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n"
   ],
   [
    "\n    const _rqSettleBackoff = new Map();\n    // >>> v223-flee-cooldown\n    // ⭐v2.23（站長 2026-12-23）「看到名字或階級才逃」的懲罰：雙方都接受之後、還沒開打就離開 ⇒ N 秒後才能再排（後台參數 fleeCooldownSec，預設 0＝不罰、什麼都不記）。\n    //   只記「先離開的那一位」；兩種情況算：①雙方都接受後 15 秒內就離開（畫面 20 秒後才提示「等太久可以離開」⇒ 等人等到走的不算）②離開房間後又來排隊，而對手還坐在房裡、已經準備好。\n    //   不算：自動流程失敗（前端帶 fail＋配對 id）、對手沒進房或沒準備、伺服器自己取消、對手先走。\n    //   ⚠ 舊版網頁不會回報「自動流程失敗」⇒ 要調到大於 0，先把後台的最低版本門檻設成 6.752 以上。只用記憶體，不增加任何查詢；重啟就清空。\n    const RQ_FLEE_EARLY_MS = 15 * 1000;\n    const _rqFleeEarly = (m, now) => now - (m.deadline - RQ_CREATE_MS) <= RQ_FLEE_EARLY_MS;   // m.deadline＝雙方接受的時刻＋建房時限\n    const _rqFled = new Map();   // email → 離開（或配對成立）的時間\n    function _rqMarkFled(cfg, email, at) {\n      if (!cfg || !(cfg.fleeCooldownSec > 0) || !email) return;\n      _rqFled.delete(email); _rqFled.set(email, Math.max(at, 0));\n      if (_rqFled.size > 2000) _rqFled.delete(_rqFled.keys().next().value);\n    }\n    /** 還要等幾秒（0＝可以排）；一律用現在的設定算 ⇒ 後台改短或改回 0 立刻生效。 */\n    function _rqFledLeft(cfg, email, now) {\n      const at = _rqFled.get(email);\n      if (at === undefined) return 0;\n      const left = Math.ceil((at + (cfg.fleeCooldownSec || 0) * 1000 - now) / 1000);\n      if (left > 0) return left;\n      _rqFled.delete(email); return 0;\n    }\n    const _rqNoFault = new Set();   // 配對 id|email：自動流程失敗（例如網路不穩進不了房）⇒ 之後排隊作廢那一場時也不算他逃跑；最多 2000 筆\n    const _rqFledErr = (res, sec) => _rqErr(res, 403, 'ranked-cooldown', '上一場配對成功後沒有開打就離開，請等 ' + (sec >= 60 ? Math.ceil(sec / 60) + ' 分鐘' : sec + ' 秒') + '再重新配對', { retryInSec: sec });\n    // <<< v223-flee-cooldown\n    // >>> v223-flow-id\n    // ⭐v2.23（Sol 6.2 複審 v6.751 P2-4）配對流程代號：前端每次開始配對產生一個，加入時帶上。自動清理（關頁、換帳號、遲到的回應）的取消也帶同一個 ⇒\n    //   只取消那一次加入的；同一個帳號在別的分頁、或緊接著重新開始的配對不受影響。玩家自己按「取消」不帶代號 ⇒ 照舊一律取消。\n    const _rqCid = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : '');\n    /** 最後加入的分頁接手：佇列那一份與配對裡的複本都要換（只換一份的話，配對取消後回到佇列又變回舊代號）。 */\n    const _rqTake = (uid, cid, m) => { if (!cid) return; const q = _rqQueue.get(uid); if (q) q.cid = cid; if (m) (m.a.uid === uid ? m.a : m.b).cid = cid; };\n    const _rqLeftCids = new Set();   // uid|代號：已經取消的流程（加入還在途中也不可以排進去）；最多 5000 筆\n    // <<< v223-flow-id\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n",
    "\n    const _rqSettleBackoff = new Map();\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n"
   ],
   [
    "\n        const isHost = m.hostUid === uid;\n        // ⭐v2.22（站長 2026-12-22）按「接受」之前不給對手名稱（避免看到強的玩家就故意不接受）；分數對照排行榜就知道是誰 ⇒ 一樣不給。\n        // ⭐v2.23（站長 2026-12-23）階級也不給（「按下接受對戰按鈕前，看不到對方的階級和名字」）。雙方都接受後（建房起）才給。\n        const hideOpp = m.phase === 'accept';\n",
    "\n        const isHost = m.hostUid === uid;\n        // ⭐v2.22（站長 2026-12-22）按「接受」之前不給對手名稱（避免看到強的玩家就故意不接受）；分數對照排行榜就知道是誰 ⇒ 一樣不給。雙方都接受後（建房起）才給。\n        const hideOpp = m.phase === 'accept';\n"
   ],
   [
    "\n        const oppPlacement = _rkIsPlacement(cfg, opp.games);\n        if (cfg && cfg.showOppTier && !hideOpp) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating && !hideOpp) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);\n",
    "\n        const oppPlacement = _rkIsPlacement(cfg, opp.games);\n        if (cfg && cfg.showOppTier) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating && !hideOpp) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);\n"
   ],
   [
    "\n    }\n    /** ⭐v2.23 「這次沒有事」的回應（不看、也不清別的分頁的狀態與提示）。 */\n    const _rqIdle = () => ({ casualMatchApi: 1, rankedApi: 1, waitingCount: 0, state: 'idle', notice: null });\n    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */\n",
    "\n    }\n    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */\n"
   ],
   [
    "\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const cid = _rqCid(req.body && req.body.cid);   // ⭐v2.23 流程代號\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());\n        const now = Date.now();\n",
    "\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const now = Date.now();\n"
   ],
   [
    "\n        if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden', '積分賽尚未開放');\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());   // ⭐v2.23 讀設定時已取消 ⇒ 不可以接手\n        _rqSweep(now);\n",
    "\n        if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden', '積分賽尚未開放');\n        _rqSweep(now);\n"
   ],
   [
    "\n          const _mid = _rqByUid.get(me.uid), _m = _mid ? _rqMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create' || _m.phase === 'verifying')) { _rqTake(me.uid, cid, _m); return res.json(_rqView(me.uid, cfg, now)); }\n          _rqByUid.delete(me.uid);\n",
    "\n          const _mid = _rqByUid.get(me.uid), _m = _mid ? _rqMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create' || _m.phase === 'verifying')) return res.json(_rqView(me.uid, cfg, now));\n          _rqByUid.delete(me.uid);\n"
   ],
   [
    "\n        const cur = _rqQueue.get(me.uid);\n        if (cur) { cur.lastSeen = now; _rqTake(me.uid, cid, null); return res.json(_rqView(me.uid, cfg, now)); }   // 已在排隊 ⇒ 冪等（⭐v2.23 由最後加入的分頁接手）\n        { const _left = _rqFledLeft(cfg, me.email, now); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n",
    "\n        const cur = _rqQueue.get(me.uid);\n        if (cur) { cur.lastSeen = now; return res.json(_rqView(me.uid, cfg, now)); }   // 已在排隊 ⇒ 冪等\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n"
   ],
   [
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.fled && !_rqNoFault.has(ap._id + '|' + me.email)) _rqMarkFled(cfg, me.email, ap.createdAt || now);   // ⭐v2.23 從配對成立起算\n          if (st.state === 'playing' && st.fresh) _fresh = true;\n",
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.state === 'playing' && st.fresh) _fresh = true;\n"
   ],
   [
    "\n        if (_failed) return _rqErr(res, 503, 'ranked-not-ready', '上一場積分賽還在結算，請稍後再試');\n        { const _left = _rqFledLeft(cfg, me.email, Date.now()); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23 剛才作廢的那一場可能就是他跑掉的\n        // 結算完才讀分數與場數（補算後的最新值）\n",
    "\n        if (_failed) return _rqErr(res, 503, 'ranked-not-ready', '上一場積分賽還在結算，請稍後再試');\n        // 結算完才讀分數與場數（補算後的最新值）\n"
   ],
   [
    "\n        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());   // ⭐v2.23 這一次加入在等待期間已經取消\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));\n",
    "\n        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));\n"
   ],
   [
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid };\n        _rqQueue.set(me.uid, ent);\n",
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries) };\n        _rqQueue.set(me.uid, ent);\n"
   ],
   [
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v2.23 前端自動流程失敗（不是玩家自己要走）：依請求帶的配對 id 記下（配對成立 60 秒後就不在記憶體了，所以不查它）；帶別人的 id 也只影響自己\n        const failed = !!(req.body && req.body.fail === true), fmid = failed && typeof req.body.matchId === 'string' ? req.body.matchId.slice(0, 40) : '';\n        if (fmid) { if (_rqNoFault.size > 2000) _rqNoFault.clear(); _rqNoFault.add(fmid + '|' + me.email); }\n        if (failed && req.body.report === true) return res.json(_rqIdle());   // 只是回報（人已經在房裡）⇒ 不動佇列與配對：晚到時不可以取消掉新的排隊\n        // ⭐v2.23 自動清理（帶流程代號）⇒ 只取消那一次加入；現在排的是別的流程 ⇒ 不動\n        const cid = _rqCid(req.body && req.body.cid);\n        if (cid) {\n          if (_rqLeftCids.size > 5000) _rqLeftCids.clear();\n          _rqLeftCids.add(me.uid + '|' + cid);\n          const _m = _rqMatches.get(_rqByUid.get(me.uid)), _e = _m ? (_m.a.uid === me.uid ? _m.a : _m.b) : _rqQueue.get(me.uid);\n          if (!_e || (_e.cid || '') !== cid) return res.json(_rqIdle());\n        }\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就遞增取消代次 ⇒ 等待中的加入一定看得到（⭐v2.23 帶代號的只擋那一次，見上）\n        if (!cid) _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);\n        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n",
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就遞增取消代次 ⇒ 等待中的加入一定看得到\n        _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);\n        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n"
   ],
   [
    "\n          const opp = m.a.uid === me.uid ? m.b : m.a;\n          if (m.phase !== 'accept' && !failed && _rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now);   // ⭐v2.23\n          _rqCancel(m, now);\n",
    "\n          const opp = m.a.uid === me.uid ? m.b : m.a;\n          _rqCancel(m, now);\n"
   ],
   [
    "\n          return res.json(_rqView(me.uid, cfg, Date.now()));\n        }\n        // ⭐v2.23 房間開好了、剛要開打就離開（只記先走的那一位）\n        if (m && m.phase === 'done' && !m.leftBy) {\n          m.leftBy = me.uid;\n          if (!failed) { if (_rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now); else _rqNoFault.add(m.id + '|' + me.email); }   // 等到超過 15 秒才走 ⇒ 之後再排時也不算（對手可能在他離開後才準備好）\n        }\n",
    "\n          return res.json(_rqView(me.uid, cfg, Date.now()));\n        }\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\nimport { auth } from '$lib/firebase';\nimport type { User } from 'firebase/auth';\nimport type { DeckEntry } from '$lib/decks/types';\n",
  "pairs": [
   [
    "\nimport { auth } from '$lib/firebase';\nimport type { User } from 'firebase/auth';\nimport type { DeckEntry } from '$lib/decks/types';\n",
    "\nimport { auth } from '$lib/firebase';\nimport type { DeckEntry } from '$lib/decks/types';\n"
   ],
   [
    "\n\n// >>> v6752-match-account\n/**\n * ⭐v6.752（Sol 6.2 複審 v6.751 P2-4）一次配對流程的身分：開始配對當下的帳號＋流程代號。\n *   以前每個請求都用「送出當下」登入的帳號 ⇒ 配對中換帳號時，替舊帳號送的取消會變成取消新帳號的配對，舊帳號反而留在佇列裡。\n *   ・who：這一輪從頭到尾都用同一個帳號的憑證；帳號已經換掉 ⇒ 查詢、接受、回報一律不送，只有取消照舊帳號送（一樣只有一個請求）。\n *   ・cid：自動清理（關頁、換帳號、遲到的回應）的取消帶上它 ⇒ 伺服器只取消這一次加入的，不碰別的分頁或剛重新開始的配對。\n */\nexport interface MatchFlow { who: User | null; cid: string }\nexport function newMatchFlow(): MatchFlow {\n  return { who: auth.currentUser, cid: Date.now().toString(36) + Math.random().toString(36).slice(2, 12).padEnd(10, '0') };\n}\nexport const MATCH_ACCOUNT_CHANGED = 'account-changed';\nconst accountChanged = { ok: false as const, message: '登入的帳號已經變更，請重新開始配對', code: MATCH_ACCOUNT_CHANGED, status: 0 };\n// <<< v6752-match-account\n\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean; timeoutMs?: number; who?: User | null; signal?: AbortSignal } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  // ⭐v6.700 呼叫端可以給更短的上限（積分賽建房確認：請求不可超過剩下的確認期限）；沒給 ⇒ 與原本相同\n",
    "\n\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean; timeoutMs?: number } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  // ⭐v6.700 呼叫端可以給更短的上限（積分賽建房確認：請求不可超過剩下的確認期限）；沒給 ⇒ 與原本相同\n"
   ],
   [
    "\n  if (!base) return { ok: false, message: '這個網站沒有連線對戰伺服器', code: 'no-api', status: 0 };\n  const u = opts.who !== undefined ? opts.who : auth.currentUser;\n  const moved = () => opts.who !== undefined && path !== 'leave' && auth.currentUser?.uid !== u?.uid;\n  if (moved()) return accountChanged;\n  if (!u || u.isAnonymous) return { ok: false, message: '自動配對限定登入的玩家使用', code: 'casual-match-auth', status: 0 };\n",
    "\n  if (!base) return { ok: false, message: '這個網站沒有連線對戰伺服器', code: 'no-api', status: 0 };\n  const u = auth.currentUser;\n  if (!u || u.isAnonymous) return { ok: false, message: '自動配對限定登入的玩家使用', code: 'casual-match-auth', status: 0 };\n"
   ],
   [
    "\n  if (token === TOKEN_TIMEOUT) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  if (moved()) return accountChanged;   // 等憑證的時候換了帳號\n  if (!token) return { ok: false, message: '登入狀態失效，請重新登入', code: 'casual-match-auth', status: 0 };\n",
    "\n  if (token === TOKEN_TIMEOUT) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  if (!token) return { ok: false, message: '登入狀態失效，請重新登入', code: 'casual-match-auth', status: 0 };\n"
   ],
   [
    "\n  let j: Record<string, unknown> | null = null;\n  const stop = () => ctl?.abort();\n  if (opts.signal?.aborted) stop(); else opts.signal?.addEventListener('abort', stop);\n  try {\n",
    "\n  let j: Record<string, unknown> | null = null;\n  try {\n"
   ],
   [
    "\n    if (!j && ctl?.signal.aborted) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  } finally { if (timer) clearTimeout(timer); opts.signal?.removeEventListener('abort', stop); }\n  if (!j || j.casualMatchApi !== 1) {\n",
    "\n    if (!j && ctl?.signal.aborted) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  } finally { if (timer) clearTimeout(timer); }\n  if (!j || j.casualMatchApi !== 1) {\n"
   ],
   [
    "\n\nexport function casualMatchJoin(deckEntries: DeckEntry[], deckName: string, name: string, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> {\n  return post('join', { deckEntries: deckEntries.map((e) => ({ cardId: String(e.cardId), count: Number(e.count) || 0 })), deckName, name, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind);\n}\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消不帶 ⇒ 一律取消）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\nexport function casualMatchLeave(opts: { keepalive?: boolean; flow?: MatchFlow; auto?: boolean; fail?: boolean; matchId?: string; report?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  return post('leave', { ...(opts.auto && opts.flow ? { cid: opts.flow.cid } : {}), ...(opts.fail ? { fail: true, ...(opts.matchId ? { matchId: opts.matchId } : {}), ...(opts.report ? { report: true } : {}) } : {}) }, { keepalive: opts.keepalive, who: opts.flow?.who }, kind);\n}\n\n",
    "\n\nexport function casualMatchJoin(deckEntries: DeckEntry[], deckName: string, name: string, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  return post('join', { deckEntries: deckEntries.map((e) => ({ cardId: String(e.cardId), count: Number(e.count) || 0 })), deckName, name }, {}, kind);\n}\nexport function casualMatchPoll(kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('poll', {}, {}, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('accept', { matchId, accept }, {}, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, timeoutMs ? { timeoutMs } : {}, kind); }\n/** keepalive：關頁面時也送得出去。 */\nexport function casualMatchLeave(opts: { keepalive?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('leave', {}, opts, kind); }\n\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';\n  import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs, newMatchFlow } from '$lib/casual-match/match-api';\n  import { createRankedMatcher, saveRankedHandoff, takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import { rankedTimeText } from './ranked-view';\n  import type { RankedStatus } from './ranked-api';\n",
  "pairs": [
   [
    "\n  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';\n  import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs, newMatchFlow } from '$lib/casual-match/match-api';\n  import { createRankedMatcher, saveRankedHandoff, takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import { rankedTimeText } from './ranked-view';\n  import type { RankedStatus } from './ranked-api';\n",
    "\n  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';\n  import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs } from '$lib/casual-match/match-api';\n  import { createRankedMatcher, saveRankedHandoff, takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import { rankedTierClass, rankedTimeText } from './ranked-view';\n  import type { RankedStatus } from './ranked-api';\n"
   ],
   [
    "\n  const mt = createRankedMatcher({\n    begin: newMatchFlow,\n    join: (f) => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked', f) : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n    poll: (f, signal) => casualMatchPoll('ranked', f, signal),\n    accept: (id, ok, f) => casualMatchAccept(id, ok, 'ranked', f),\n    leave: (keepalive, flow, auto) => { void casualMatchLeave({ keepalive, flow, auto }, 'ranked'); },\n    pollMs: casualMatchPollMs,\n",
    "\n  const mt = createRankedMatcher({\n    join: () => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked') : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n    poll: () => casualMatchPoll('ranked'),\n    accept: (id, ok) => casualMatchAccept(id, ok, 'ranked'),\n    leave: (keepalive) => { void casualMatchLeave({ keepalive }, 'ranked'); },\n    pollMs: casualMatchPollMs,\n"
   ],
   [
    "\n  const left = $derived(Math.max(0, Math.ceil(((found?.msLeft ?? 0) - Math.max(0, now - viewAt)) / 1000)));\n\n",
    "\n  const left = $derived(Math.max(0, Math.ceil(((found?.msLeft ?? 0) - Math.max(0, now - viewAt)) / 1000)));\n  const tierName = (i: number | null | undefined) => (i != null && status.tiers?.[i] ? status.tiers[i].name : '');\n\n"
   ],
   [
    "\n    // ⚠ 只依賴 uid：這裡面讀寫的其他狀態不可以讓它重跑（重跑會取消進行中的配對、重讀雲端牌組）\n    untrack(() => { deckSeq++; pull = null; pulling = false; mt.stop(false, true); decks = u ? readMemberDecksLocal(u) : []; });\n  });\n",
    "\n    // ⚠ 只依賴 uid：這裡面讀寫的其他狀態不可以讓它重跑（重跑會取消進行中的配對、重讀雲端牌組）\n    untrack(() => { deckSeq++; pull = null; pulling = false; mt.stop(); decks = u ? readMemberDecksLocal(u) : []; });\n  });\n"
   ],
   [
    "\n      <h3>⚔️ 找到對手！</h3>\n      <p class=\"s\">雙方都接受後，才會顯示對手的名稱和階級。</p>\n      <p class=\"s\">剩下 {left} 秒</p>\n",
    "\n      <h3>⚔️ 找到對手！</h3>\n      <p class=\"s\">雙方都接受後，才會顯示對手的名稱。</p>\n      <p class=\"s\">{#if found.opponentTier !== undefined}<span class=\"tier-pill {rankedTierClass(found.opponentTier)}\">{found.opponentTier === null ? '定級中' : tierName(found.opponentTier)}</span>{/if}</p>\n      <p class=\"s\">剩下 {left} 秒</p>\n"
   ],
   [
    "\n  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }\n  .bar { height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); overflow: hidden; }\n",
    "\n  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }\n  .tier-pill { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; border: 1px solid currentColor; }\n  .bar { height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); overflow: hidden; }\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-match-client.ts": {
  "marker": "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow } from '$lib/casual-match/match-api';\nimport { createPollSlot } from '../casual-match/poll-slot';\n\n",
  "pairs": [
   [
    "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow } from '$lib/casual-match/match-api';\nimport { createPollSlot } from '../casual-match/poll-slot';\n\n",
    "\nimport type { Deck } from '$lib/decks/types';\nimport type { CasualMatchResult, CasualMatchState, CasualMatchView } from '$lib/casual-match/match-api';\n\n"
   ],
   [
    "\nexport interface RankedMatcherDeps {\n  /** ⭐v6.752 每次開始配對叫一次：綁定當下的帳號與流程代號；這一輪的每個請求（含之後的取消）都用它 */\n  begin?: () => MatchFlow;\n  join: (f?: MatchFlow) => Promise<CasualMatchResult>;\n  poll: (f?: MatchFlow, signal?: AbortSignal) => Promise<CasualMatchResult>;\n  accept: (matchId: string, ok: boolean, f?: MatchFlow) => Promise<CasualMatchResult>;\n  /** auto：自動清理（只取消這一輪加入的）；false＝玩家自己按取消 */\n  leave: (keepalive: boolean, f?: MatchFlow, auto?: boolean) => void;\n  pollMs: (s: CasualMatchState) => number;\n",
    "\nexport interface RankedMatcherDeps {\n  join: () => Promise<CasualMatchResult>;\n  poll: () => Promise<CasualMatchResult>;\n  accept: (matchId: string, ok: boolean) => Promise<CasualMatchResult>;\n  leave: (keepalive: boolean) => void;\n  pollMs: (s: CasualMatchState) => number;\n"
   ],
   [
    "\n  let timer: unknown = null, disposed = false;\n  let flow: MatchFlow | undefined;        // 目前這一輪的帳號與代號\n  const slot = createPollSlot();\n  const emit = () => d.onChange({ ...s });\n",
    "\n  let timer: unknown = null, disposed = false;\n  const emit = () => d.onChange({ ...s });\n"
   ],
   [
    "\n  }\n  async function pollNow(g: number, wake = false) {\n    if (g !== gen) return;\n    const n = ++seq, f = flow, r = await slot.run(g, (signal) => d.poll(f, signal), wake);\n    if (!r || g !== gen) return;   // null＝已經有一個在路上（它回來會排下一次），或這一個被取代了\n    if (!r.ok && r.code === 'account-changed') { halt(false, true); s.notice = r.message; emit(); return; }\n    if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }   // 網路抖一下 ⇒ 下一輪再試\n",
    "\n  }\n  async function pollNow(g: number) {\n    if (g !== gen) return;\n    const n = ++seq, r = await d.poll();\n    if (g !== gen) return;\n    if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }   // 網路抖一下 ⇒ 下一輪再試\n"
   ],
   [
    "\n    if (v.notice) s.notice = v.notice;\n    // ⭐v6.752 丟掉過舊的回應也要接著排：它在路上時，計時器那一次會被席位擋掉（不排的話就再也沒有下一次）\n    if (n < applied) { emit(); if (timer === null) schedule(g); return; }\n    applied = n;\n",
    "\n    if (v.notice) s.notice = v.notice;\n    if (n < applied) { emit(); return; }\n    applied = n;\n"
   ],
   [
    "\n  }\n  function halt(keepalive: boolean, auto: boolean) {\n    if (s.entered) return;\n    const was = active() || s.busy, f = flow;\n    gen++; clear(); slot.drop(); s.view = null; s.error = ''; s.busy = false; s.answering = false; emit();\n    if (was) d.leave(keepalive, f, auto);\n  }\n  return {\n",
    "\n  }\n  return {\n"
   ],
   [
    "\n      if (disposed || s.busy || active() || s.entered) return;\n      const g = ++gen, n = ++seq, f = (flow = d.begin?.());\n      s.busy = true; s.error = ''; s.notice = ''; s.unfinished = ''; emit();\n      const r = await d.join(f);\n      if (g !== gen) { if (r.ok) d.leave(false, f, true); return; }   // 等待期間取消或離開 ⇒ 伺服器那邊可能已排進去，要退掉（只退這一輪、用這一輪的帳號；畫面已經是新的一輪，不動）\n      s.busy = false;\n      if (!r.ok) { s.unfinished = rankedUnfinishedRoom(r); s.error = s.unfinished ? '' : r.message; s.view = null; emit(); return; }\n",
    "\n      if (disposed || s.busy || active() || s.entered) return;\n      const g = ++gen, n = ++seq;\n      s.busy = true; s.error = ''; s.notice = ''; s.unfinished = ''; emit();\n      const r = await d.join();\n      s.busy = false;\n      if (g !== gen) { emit(); if (r.ok) d.leave(false); return; }   // 等待期間取消或離開 ⇒ 伺服器那邊可能已排進去，要退掉\n      if (!r.ok) { s.unfinished = rankedUnfinishedRoom(r); s.error = s.unfinished ? '' : r.message; s.view = null; emit(); return; }\n"
   ],
   [
    "\n      s.answering = true; emit();\n      const r = await d.accept(v.matchId, ok, flow);\n      if (g !== gen) return;\n      s.answering = false;\n      if (!ok) { gen++; clear(); s.view = null; s.notice = '已拒絕這次配對'; emit(); return; }\n",
    "\n      s.answering = true; emit();\n      const r = await d.accept(v.matchId, ok);\n      s.answering = false;\n      if (g !== gen) { emit(); return; }\n      if (!ok) { gen++; clear(); s.view = null; s.notice = '已拒絕這次配對'; emit(); return; }\n"
   ],
   [
    "\n    },\n    /** 取消配對／離開頁面。已經要換到對戰頁 ⇒ 什麼都不做（不可以把剛成立的配對退掉）。auto＝不是玩家按的（關頁、換帳號）。 */\n    stop(keepalive = false, auto = keepalive) { halt(keepalive, auto); },\n    /** 元件銷毀：退出佇列，而且從此不能再開始（按了開始、還在等版本檢查時就離開頁面 ⇒ 不可在背景排隊）。 */\n",
    "\n    },\n    /** 取消配對／離開頁面。已經要換到對戰頁 ⇒ 什麼都不做（不可以把剛成立的配對退掉）。 */\n    stop(keepalive = false) {\n      if (s.entered) return;\n      const was = active() || s.busy;\n      gen++; clear(); s.view = null; s.error = ''; emit();\n      if (was) d.leave(keepalive);\n    },\n    /** 元件銷毀：退出佇列，而且從此不能再開始（按了開始、還在等版本檢查時就離開頁面 ⇒ 不可在背景排隊）。 */\n"
   ],
   [
    "\n    /** 分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）。 */\n    wake() { if (active() && !s.entered) { clear(); void pollNow(gen, true); } },\n    setMessage(error: string, notice = '') { s.error = error; s.notice = notice; emit(); },\n",
    "\n    /** 分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）。 */\n    wake() { if (active() && !s.entered) { clear(); void pollNow(gen); } },\n    setMessage(error: string, notice = '') { s.error = error; s.notice = notice; emit(); },\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.752';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.752';\n",
    "\n */\nexport const VERSION = '6.751';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  } from '$lib/game/room';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, newMatchFlow, MATCH_ACCOUNT_CHANGED, type MatchFlow, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n",
  "pairs": [
   [
    "\n  } from '$lib/game/room';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, newMatchFlow, MATCH_ACCOUNT_CHANGED, type MatchFlow, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n",
    "\n  } from '$lib/game/room';\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n"
   ],
   [
    "\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n  import { createPollSlot } from '$lib/casual-match/poll-slot';\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n",
    "\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n"
   ],
   [
    "\n      const authCurrent = authGeneration.begin(u?.uid ?? null);\n      cmAccountCheck(u?.uid ?? '');   // ⭐v6.752\n      firebaseUser = u;\n",
    "\n      const authCurrent = authGeneration.begin(u?.uid ?? null);\n      firebaseUser = u;\n"
   ],
   [
    "\n  function cmOverlayTimeout() {\n    if (onlineStep === 'room' && (!roomData || roomData.status === 'lobby')) { cmReportFault(); if (!onlineError) onlineError = '自動開局逾時，請在房間裡確認牌組並按準備'; return; }\n    if (onlineStep === 'room') { if (!onlineError) onlineError = '對戰畫面載入逾時，請重新整理頁面'; return; }\n    cmStop(false, true, 'fail'); cmError = '進入對戰逾時，請重新開始自動配對';   // ⭐v6.675（審查 P3-2）一律通知伺服器\n  }\n",
    "\n  function cmOverlayTimeout() {\n    if (onlineStep === 'room' && (!roomData || roomData.status === 'lobby')) { if (!onlineError) onlineError = '自動開局逾時，請在房間裡確認牌組並按準備'; return; }\n    if (onlineStep === 'room') { if (!onlineError) onlineError = '對戰畫面載入逾時，請重新整理頁面'; return; }\n    cmStop(false, true); cmError = '進入對戰逾時，請重新開始自動配對';   // ⭐v6.675（審查 P3-2）一律通知伺服器\n  }\n"
   ],
   [
    "\n  let cmFormKind = $state<MatchKind>('casual');   // 展開的表單是哪一種（一般自動配對／積分賽）\n  // ⭐v6.752（站長 2026-12-23）雙方都接受之後才顯示對手的階級：進入對戰的遮罩、對戰畫面上方。伺服器在接受前不給；後台關掉「顯示對手階級」⇒ 一直沒有\n  let rkOppTier = $state<{ tier: number | null } | null>(null);\n  function rkOppTierText(): string { return !rkOppTier ? '' : rkOppTier.tier === null ? '定級中' : rkTierName(rkOppTier.tier); }\n  function rkTierName(i: number | null | undefined): string { return i != null && rkStatus?.tiers?.[i] ? rkStatus.tiers[i].name : ''; }\n",
    "\n  let cmFormKind = $state<MatchKind>('casual');   // 展開的表單是哪一種（一般自動配對／積分賽）\n  function rkTierName(i: number | null | undefined): string { return i != null && rkStatus?.tiers?.[i] ? rkStatus.tiers[i].name : ''; }\n"
   ],
   [
    "\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCancel) { rkLateCancel = false; if (uid) void casualMatchLeave({ fail: true }, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n",
    "\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCancel) { rkLateCancel = false; if (uid) void casualMatchLeave({}, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n"
   ],
   [
    "\n    const gen = ++cmGen;\n    cmFlow = newMatchFlow(); cmFlowJoined = false;   // ⭐v6.752 之後的請求都綁這個帳號；佇列是積分賽頁加入的\n    rkHandoffDeck = { gen, deck: h.deck };\n",
    "\n    const gen = ++cmGen;\n    rkHandoffDeck = { gen, deck: h.deck };\n"
   ],
   [
    "\n  let cmOrigTitle: string | null = null;   // 「找到對手」時暫存原本的分頁標題\n  // ⭐v6.752（Sol P2-3／P2-4）這一輪配對綁定的帳號與流程代號；輪詢同時最多一個在路上（說明在 match-api.ts、poll-slot.ts）\n  let cmFlow: MatchFlow | undefined, cmFlowJoined = false, cmJoining = false;   // cmFlowJoined：是本頁自己加入佇列的（從積分賽頁接手的不是 ⇒ 取消時不帶代號）\n  const cmPollSlot = createPollSlot();\n  let cmReqSeq = 0, cmAppliedSeq = 0;      // 審查 P2-1：同一世代內回應可能亂序（accept 與 poll 同時在途）⇒ 只採用比已採用的更晚送出的回應\n",
    "\n  let cmOrigTitle: string | null = null;   // 「找到對手」時暫存原本的分頁標題\n  let cmReqSeq = 0, cmAppliedSeq = 0;      // 審查 P2-1：同一世代內回應可能亂序（accept 與 poll 同時在途）⇒ 只採用比已採用的更晚送出的回應\n"
   ],
   [
    "\n  }\n  /** 配對途中換了帳號（或登出）⇒ 用原本的帳號取消這一輪，不碰新帳號。 */\n  function cmAccountCheck(uid: string) {\n    if (!cmFlow?.who || cmFlow.who.uid === uid || !(cmActive || cmJoining)) return;\n    cmStop(false, false, 'auto');\n    cmError = '登入的帳號已經變更，請重新開始配對';\n  }\n  async function cmPollNow(gen: number, wake = false) {\n    if (gen !== cmGen) return;\n    const seq = ++cmReqSeq;\n    const r = await cmPollSlot.run(gen, (signal) => casualMatchPoll(cmKind, cmFlow, signal), wake);\n    if (!r || gen !== cmGen) return;   // null＝已經有一個在路上，或這一個被取代\n    if (!r.ok && r.code === MATCH_ACCOUNT_CHANGED) { cmStop(false, false, 'auto'); cmError = r.message; return; }\n    if (!r.ok) { cmError = r.message; cmSchedule(gen); return; }   // 網路抖一下 ⇒ 下一輪再試\n",
    "\n  }\n  async function cmPollNow(gen: number) {\n    if (gen !== cmGen) return;\n    const seq = ++cmReqSeq;\n    const r = await casualMatchPoll(cmKind);\n    if (gen !== cmGen) return;\n    if (!r.ok) { cmError = r.message; cmSchedule(gen); return; }   // 網路抖一下 ⇒ 下一輪再試\n"
   ],
   [
    "\n    if (gen !== cmGen) return;\n    if (seq < cmAppliedSeq) { if (v.notice) cmNotice = v.notice; if (!cmEntering && cmActive) cmSchedule(gen); return; }   // 比已採用的更早送出的回應 ⇒ 丟掉（不讓舊的 found 蓋回 host）；附帶的提示照樣顯示（伺服器的提示查一次就清）\n    cmAppliedSeq = seq;\n",
    "\n    if (gen !== cmGen) return;\n    if (seq < cmAppliedSeq) { if (v.notice) cmNotice = v.notice; return; }   // 比已採用的更早送出的回應 ⇒ 丟掉（不讓舊的 found 蓋回 host）；附帶的提示照樣顯示（伺服器的提示查一次就清）\n    cmAppliedSeq = seq;\n"
   ],
   [
    "\n    cmView = v;\n    if (v.state === 'searching' || v.state === 'found') rkOppTier = null;\n    else if (cmKind === 'ranked' && v.opponentTier !== undefined) rkOppTier = { tier: v.opponentTier };\n    // 找到對手時分頁標題提示（切到別的分頁也看得到）；離開這個狀態就還原\n",
    "\n    cmView = v;\n    // 找到對手時分頁標題提示（切到別的分頁也看得到）；離開這個狀態就還原\n"
   ],
   [
    "\n      const seq = ++cmReqSeq;\n      const flow = (cmFlow = newMatchFlow()), kind = cmKind;\n      cmFlowJoined = true; cmJoining = true;\n      const r = await casualMatchJoin(deck.entries, deck.name, myName.trim(), kind, flow).finally(() => { cmJoining = false; });\n      if (gen !== cmGen) { if (r.ok) void casualMatchLeave({ flow, auto: true }, kind); return; }   // ⭐v6.752 等待期間離開了 ⇒ 伺服器可能已經排進去，要退掉\n      if (!r.ok) { cmError = r.message; cmView = null; cmUnfinished = cmKind === 'ranked' ? rankedUnfinishedRoom(r) : ''; return; }\n",
    "\n      const seq = ++cmReqSeq;\n      const r = await casualMatchJoin(deck.entries, deck.name, myName.trim(), cmKind);\n      if (gen !== cmGen) return;\n      if (!r.ok) { cmError = r.message; cmView = null; cmUnfinished = cmKind === 'ranked' ? rankedUnfinishedRoom(r) : ''; return; }\n"
   ],
   [
    "\n  /** 取消配對（按鈕、離開頁面）。 */\n  /** ⭐v6.752 進房後的自動流程失敗（套牌、先後攻、準備、逾時）⇒ 告訴伺服器不是玩家自己要走（只記一筆，不影響房間；一般配對不用送）。 */\n  function cmReportFault() { if (cmKind === 'ranked' && cmView?.matchId) void casualMatchLeave({ flow: cmFlow, fail: true, report: true, matchId: cmView.matchId }, cmKind); }\n  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號（只取消這一輪加入的）；fail＝自動流程失敗（不算玩家自己離開）\n  function cmStop(keepalive = false, forceLeave = false, why: 'user' | 'auto' | 'fail' = keepalive ? 'auto' : 'user') {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n    const wasActive = cmActive || cmJoining || (forceLeave && !!cmView);\n    cmPollSlot.drop();\n    const _mid = cmView?.matchId;\n    cmGen++; cmClearTimer(); cmRestoreTitle();\n",
    "\n  /** 取消配對（按鈕、離開頁面）。 */\n  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  function cmStop(keepalive = false, forceLeave = false) {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n    const wasActive = cmActive || (forceLeave && !!cmView);\n    cmGen++; cmClearTimer(); cmRestoreTitle();\n"
   ],
   [
    "\n    cmView = null; cmEntering = false;\n    if (wasActive) void casualMatchLeave({ keepalive, flow: cmFlow, auto: why === 'auto' && cmFlowJoined, fail: why === 'fail', matchId: _mid }, cmKind);\n  }\n",
    "\n    cmView = null; cmEntering = false;\n    if (wasActive) void casualMatchLeave({ keepalive }, cmKind);\n  }\n"
   ],
   [
    "\n    const seq = ++cmReqSeq;\n    const r = await casualMatchAccept(v.matchId, accept, cmKind, cmFlow);\n    if (gen !== cmGen) return;\n",
    "\n    const seq = ++cmReqSeq;\n    const r = await casualMatchAccept(v.matchId, accept, cmKind);\n    if (gen !== cmGen) return;\n"
   ],
   [
    "\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n    if (!ok) { cmReportFault(); cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n    // ⭐v6.646 用配對畫面選的先後攻；失敗重試一次，仍失敗 ⇒ 不自動準備、露出房間畫面（審查 P3-3：不要悄悄用預設的隨機開局）\n",
    "\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n    if (!ok) { cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n    // ⭐v6.646 用配對畫面選的先後攻；失敗重試一次，仍失敗 ⇒ 不自動準備、露出房間畫面（審查 P3-3：不要悄悄用預設的隨機開局）\n"
   ],
   [
    "\n    if (_stale()) return;\n    if (!_fpOk) { cmReportFault(); cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmReportFault(); cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n  }\n",
    "\n    if (_stale()) return;\n    if (!_fpOk) { cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n  }\n"
   ],
   [
    "\n      // <<< v6698-ranked-room-pending\n      let r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, undefined, cmFlow);\n      // >>> v6698-ranked-room-pending\n",
    "\n      // <<< v6698-ranked-room-pending\n      let r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n      // >>> v6698-ranked-room-pending\n"
   ],
   [
    "\n          seq = ++cmReqSeq;\n          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, _by - Date.now(), cmFlow);\n        }\n",
    "\n          seq = ++cmReqSeq;\n          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, _by - Date.now());\n        }\n"
   ],
   [
    "\n          cmEntering = false;\n          cmStop(false, true, 'fail');\n          cmError = '無法確認配對房間，請重新開始積分賽配對';\n",
    "\n          cmEntering = false;\n          cmStop(false, true);\n          cmError = '無法確認配對房間，請重新開始積分賽配對';\n"
   ],
   [
    "\n        // 複審 P3-3：伺服器確認不到這間房（不是重試會好的問題）⇒ 直接結束配對，不要每秒建一間收一間\n        if (r.code === 'casual-match-room-check') { cmStop(false, false, 'fail'); cmError = '建立配對房間失敗，請重新開始自動配對'; return; }\n        cmError = r.message; cmSchedule(gen);\n",
    "\n        // 複審 P3-3：伺服器確認不到這間房（不是重試會好的問題）⇒ 直接結束配對，不要每秒建一間收一間\n        if (r.code === 'casual-match-room-check') { cmStop(); cmError = '建立配對房間失敗，請重新開始自動配對'; return; }\n        cmError = r.message; cmSchedule(gen);\n"
   ],
   [
    "\n      cmError = e?.message ?? '建立房間失敗';\n      cmStop(false, true, 'fail');\n    }\n",
    "\n      cmError = e?.message ?? '建立房間失敗';\n      cmStop(false, true);\n    }\n"
   ],
   [
    "\n          cmError = _myIdx === 0 ? '對手已離開房間，請重新開始自動配對' : '對戰位置被別人佔走了，請重新開始自動配對';\n          cmStop(false, true, 'fail');   // ⭐v6.676（v6.675 複審）join 狀態也通知伺服器取消（與其他失敗路徑一致）\n          return;\n",
    "\n          cmError = _myIdx === 0 ? '對手已離開房間，請重新開始自動配對' : '對戰位置被別人佔走了，請重新開始自動配對';\n          cmStop(false, true);   // ⭐v6.676（v6.675 複審）join 狀態也通知伺服器取消（與其他失敗路徑一致）\n          return;\n"
   ],
   [
    "\n    cmError = '進房失敗：' + lastErr;\n    cmStop(false, true, 'fail');\n  }\n",
    "\n    cmError = '進房失敗：' + lastErr;\n    cmStop(false, true);\n  }\n"
   ],
   [
    "\n  // 審查 P2-3：分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）\n  function cmOnPageHide() { if (cmActive || cmJoining) cmStop(true); }\n  function cmOnVisible() { if (typeof document !== 'undefined' && document.visibilityState === 'visible' && cmActive) { cmClearTimer(); void cmPollNow(cmGen, true); } }\n  $effect(() => {\n",
    "\n  // 審查 P2-3：分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）\n  function cmOnPageHide() { if (cmActive) cmStop(true); }\n  function cmOnVisible() { if (typeof document !== 'undefined' && document.visibilityState === 'visible' && cmActive) { cmClearTimer(); void cmPollNow(cmGen); } }\n  $effect(() => {\n"
   ],
   [
    "\n          <p class=\"cm-opp\">{cmRoomOverlay.opp}</p>\n          {#if cmKind === 'ranked' && rkOppTierText()}<p class=\"cm-text\">對手階級：{rkOppTierText()}</p>{/if}\n          <!-- >>> v6675-automatch-overlay-stage：目前在等什麼＋秒數；等太久提示可離開；程式出錯時顯示錯誤（截圖就看得到原因） -->\n",
    "\n          <p class=\"cm-opp\">{cmRoomOverlay.opp}</p>\n          <!-- >>> v6675-automatch-overlay-stage：目前在等什麼＋秒數；等太久提示可離開；程式出錯時顯示錯誤（截圖就看得到原因） -->\n"
   ],
   [
    "\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n          {#if cmKind === 'ranked'}<p class=\"cm-text\">雙方都接受後，才會顯示對手的名稱和階級。</p>{:else}<p class=\"cm-opp\">{cmView.opponentNick}</p>{/if}\n          <p class=\"cm-left\">剩下 {Math.ceil((cmView.msLeft ?? 0) / 1000)} 秒</p>\n",
    "\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n          {#if cmKind === 'ranked'}<p class=\"cm-text\">雙方都接受後，才會顯示對手的名稱。</p>{:else}<p class=\"cm-opp\">{cmView.opponentNick}</p>{/if}\n          <p class=\"cm-left\">剩下 {Math.ceil((cmView.msLeft ?? 0) / 1000)} 秒</p>\n"
   ],
   [
    "\n                {:else if cmView?.state === 'found'}\n                  <span class=\"cm-text\">{cmKind === 'ranked' ? '🏆 積分賽　' : ''}找到對手{#if cmKind !== 'ranked'}：<b>{cmView.opponentNick}</b>{/if}{cmView.accepted ? '，等待對手接受…' : ''}</span>\n                {:else}\n",
    "\n                {:else if cmView?.state === 'found'}\n                  <span class=\"cm-text\">{cmKind === 'ranked' ? '🏆 積分賽　' : ''}找到對手{#if cmKind !== 'ranked'}：<b>{cmView.opponentNick}</b>{/if}{#if cmKind === 'ranked' && cmView.opponentTier !== undefined}（{cmView.opponentTier === null ? '定級中' : rkTierName(cmView.opponentTier)}）{/if}{cmView.accepted ? '，等待對手接受…' : ''}</span>\n                {:else}\n"
   ],
   [
    "\n      {/if}\n      {#if !isPortraitMobile && rkOppTierText() && rkRoomCode && roomCode === rkRoomCode}<span class=\"chip\" title=\"對手的積分賽階級\">🏆 對手 {rkOppTierText()}</span>{/if}\n      {#if roomCode}<span class=\"chip room-chip\" title=\"房間代碼（邀請朋友觀戰 / 回報 bug 用）\">🔑 {roomCode}</span>{/if}\n",
    "\n      {/if}\n      {#if roomCode}<span class=\"chip room-chip\" title=\"房間代碼（邀請朋友觀戰 / 回報 bug 用）\">🔑 {roomCode}</span>{/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n        <div class=\"log-body\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n        <div class=\"log-body\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.707\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.707\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n<div class=\"log-body\" data-ver=\"v6.706\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.739\">\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.706\">\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.752\n",
  "pairs": [
   [
    "6.752\n",
    "6.751\n"
   ]
  ]
 }
};

export function revertV6752IfPresent(path, source) {
  const edit = V6752_EDITS[path];
  let text = revertV6753IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6752 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
