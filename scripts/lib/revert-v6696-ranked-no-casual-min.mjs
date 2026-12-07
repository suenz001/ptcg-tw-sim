// v6.696 歷史守衛的精確還原，逐區塊回到 v6.695（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6698IfPresent } from './revert-v6698-ranked-review.mjs';   // ⭐v6.698：還原鏈由新到舊，先退回 v6.697

export const V6696_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.696';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.695';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "        // >>> v193-ranked-record-mark\n        // ⭐v1.93 積分賽房的對局標成 ranked（⭐v1.94 起不再用於資格，留給之後的統計分開積分賽對局）。判準：房號在記憶體的積分賽房名單上（v190 區塊的 _rkIsRankedRoom，\n        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。\n",
   "        // >>> v193-ranked-record-mark\n        // ⭐v1.93 積分賽房的對局標成 ranked（一般對戰資格不算）。判準：房號在記憶體的積分賽房名單上（v190 區塊的 _rkIsRankedRoom，\n        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。\n"
  ],
  [
   "        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。\n        //   不採信玩家端旗標（偽造會讓對手的紀錄被誤分類）。重啟後名單還沒載入時寫進來的紀錄，由結算時依對局 id 補標，\n        //   配對上也記著對局 id（gameId／recGameId）。一般對局的紀錄一個欄位都不多。\n        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n",
   "        //   兩段程式在不同的函式作用域 ⇒ 經 app.locals 共用同一支；名單是空的 ⇒ 只多一次 size 檢查，不讀 DB）。\n        //   不採信玩家端旗標（一方偽造會讓對手的一般場數也少算）。重啟後名單還沒載入時寫進來的紀錄，由結算時依對局 id 補標，\n        //   資格查詢另以配對記下的對局 id 排除。一般對局的紀錄一個欄位都不多。\n        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n"
  ],
  [
   "      windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }],\n      placementGames: 5,              // 定級賽場數\n",
   "      windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }],\n      minCasualGames: 5,              // 資格：一般對戰場數\n      placementGames: 5,              // 定級賽場數\n"
  ],
  [
   "      }).filter((w) => w.days.length);   // start === end ＝ 從 start 起開放 24 小時\n      out.placementGames = _rkClampInt(r.placementGames, 0, 50, D.placementGames);\n",
   "      }).filter((w) => w.days.length);   // start === end ＝ 從 start 起開放 24 小時\n      out.minCasualGames = _rkClampInt(r.minCasualGames, 0, 1000, D.minCasualGames);\n      out.placementGames = _rkClampInt(r.placementGames, 0, 50, D.placementGames);\n"
  ],
  [
   "    const _rkMatchPids = (m) => (Array.isArray(m.plan) ? m.plan.map((x) => x.pid) : [_rkPlayerId(m.seasonId, m.a), _rkPlayerId(m.seasonId, m.b)]);\n    /** ⭐v1.93 對局紀錄標成積分賽（⭐v1.94 起只供之後的統計用，不用於資格）：以對局 id（matchRecords 的 _id，有索引）標記；紀錄還沒寫進來就不動（由 /api/match-result 依房號標）。 */\n    async function _rkMarkRecord(gameId) {\n",
   "    const _rkMatchPids = (m) => (Array.isArray(m.plan) ? m.plan.map((x) => x.pid) : [_rkPlayerId(m.seasonId, m.a), _rkPlayerId(m.seasonId, m.b)]);\n    /** ⭐v1.93 對局紀錄標成積分賽（一般對戰資格不算）：以對局 id（matchRecords 的 _id，有索引）標記；紀錄還沒寫進來就不動（由 /api/match-result 依房號標）。 */\n    async function _rkMarkRecord(gameId) {\n"
  ],
  [
   "      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }\n      _rkRoomsDone(p.roomCode, nowMs);\n",
   "      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（資格查詢另有 recGameId 排除） */ } }\n      _rkRoomsDone(p.roomCode, nowMs);\n"
  ],
  [
   "    //   用途：①房間 PUT 寫入成功後，伺服器自己讀一次房間鎖定首局（不靠前端晚到的 /api/ranked/bind）；\n    //         ②/api/match-result 把積分賽房的對局紀錄標成 ranked（供之後的統計分開）；③回報／登記先查名單，不在名單的房號不讀 DB。\n    //   ⚠ 名單是空的（所有一般房、沒開過積分賽的每一間房）⇒ 兩處都只多一次 size 檢查，不讀 DB、不排計時器。\n",
   "    //   用途：①房間 PUT 寫入成功後，伺服器自己讀一次房間鎖定首局（不靠前端晚到的 /api/ranked/bind）；\n    //         ②/api/match-result 把積分賽房的對局紀錄標成 ranked（一般對戰資格不算）；③回報／登記先查名單，不在名單的房號不讀 DB。\n    //   ⚠ 名單是空的（所有一般房、沒開過積分賽的每一間房）⇒ 兩處都只多一次 size 檢查，不讀 DB、不排計時器。\n"
  ],
  [
   "          tiers: cfg.tiers.map((t) => ({ name: t.name, min: t.min, frame: t.frame })),\n          placementGames: cfg.placementGames,\n          showOppTier: cfg.showOppTier, showOppRating: cfg.showOppRating, reportButton: cfg.reportButton,\n",
   "          tiers: cfg.tiers.map((t) => ({ name: t.name, min: t.min, frame: t.frame })),\n          placementGames: cfg.placementGames, minCasualGames: cfg.minCasualGames,\n          showOppTier: cfg.showOppTier, showOppRating: cfg.showOppRating, reportButton: cfg.reportButton,\n"
  ],
  [
   "    //   沿用 v185 休閒自動配對的流程與回應形狀（前端共用同一套建房／進房／自動準備），差別只有：\n    //   ・資格：看得到積分賽（總開關或測試名單）、在開放時段、有進行中的賽季、沒有被禁賽（⭐v1.94 起不看一般對戰場數）、\n    //     沒有尚未結算的積分賽對局、牌組通過標準賽檢查（同錦標賽報名 tournDeckIssue）。\n",
   "    //   沿用 v185 休閒自動配對的流程與回應形狀（前端共用同一套建房／進房／自動準備），差別只有：\n    //   ・資格：看得到積分賽（總開關或測試名單）、在開放時段、有進行中的賽季、一般對戰打滿 N 場、沒有被禁賽、\n    //     沒有尚未結算的積分賽對局、牌組通過標準賽檢查（同錦標賽報名 tournDeckIssue）。\n"
  ],
  [
   "    //   ・房主回報房號時才寫入 rankedPairings（status: 'playing'）＝伺服器記錄的正式配對，結果回報（A 版）只認這筆。\n    //   負擔：佇列只在記憶體；查詢狀態不讀 DB。只有「加入」讀資料（設定、賽季、玩家分數、進行中配對），\n    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。\n",
   "    //   ・房主回報房號時才寫入 rankedPairings（status: 'playing'）＝伺服器記錄的正式配對，結果回報（A 版）只認這筆。\n    //   負擔：佇列只在記憶體；查詢狀態不讀 DB。只有「加入」讀資料（設定、賽季、玩家分數、一般對戰場數、進行中配對），\n    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。\n"
  ],
  [
   "    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。\n    //   ⭐v1.92：結算一律走 A 區塊的 _rkSettlePairing；⭐v1.94 起不再檢查一般對戰場數（站長裁定）。\n    // ═══════════════════════════════════════════════════════════════════════════\n",
   "    //   以及「回報房號」讀一次房間、寫一筆配對。rankedPairings 的索引在第一次有人加入積分賽時才建，建好才放行。\n    //   ⭐v1.92：結算一律走 A 區塊的 _rkSettlePairing；資格只算伺服器核實過的真人線上對局（見 _rqCasualGames）。\n    // ═══════════════════════════════════════════════════════════════════════════\n"
  ],
  [
   "    }\n    // ⭐v1.94 站長裁定（2026-12-07）：取消「先打滿 N 場一般對戰」的資格門檻——只要登入註冊帳號就能參加積分賽。\n    //   積分賽沒有獎勵，只是讓強的玩家互相切磋的參考；門檻要掃 matchRecords（約 51 萬筆）並另建索引，成本不值得。\n    //   ⇒ 不再查 matchRecords、不需要 rk_elig 索引，也移除 admin 建立該索引的端點。\n    function _rqRange(cfg, e, now) {\n",
   "    }\n    /**\n     * ⭐v1.92 一般對戰場數：只算「伺服器核實過終局」的真人線上對局。\n     *   核實＝/api/match-result 的 verifyProfileMatchWinner 通過（v6.660 起）：房間 status ended、game-over、\n     *   對局 id 與紀錄 _id 相同（＝以對局 id 去重，雙方回報是同一筆）、兩個座位是不同連線身分、勝方以自己的登入憑證回報、\n     *   第 1 回合以後、第 2 回合前「無回應」不算。紀錄的 p1／p2 email 由伺服器從房間座位補上（不是回報者自填）⇒ 同一場雙方都算到。\n     *   不算：單機／AI（mode 不是 online 或 vsAI）、未核實的統計戰報、積分賽房的對局（以配對綁定的對局 id 排除）。\n     *   ⚠ 只「檢查」索引、不建立：matchRecords 很大，partial 索引由 admin 在離峰時手動建立（/api/admin/ranked/indexes）。\n     *     建立中（buildUUID）、隱藏、形狀不符的都不算；查詢一律用索引名稱 hint，hint 失敗回「尚未就緒」，絕不退回無 hint 查詢。\n     */\n    const RQ_ELIG_IDX = [\n      { name: 'rk_elig_p1', key: { 'p1.email': 1, profileVerifiedWinner: 1 } },\n      { name: 'rk_elig_p2', key: { 'p2.email': 1, profileVerifiedWinner: 1 } },\n    ];\n    const RQ_ELIG_PARTIAL = { profileVerifiedWinner: { $exists: true } };\n    let _rqCasualIdx = { at: 0, ok: false }, _rqCasualIdxInFlight = null;\n    function _rqEligIdxOk(idx) {\n      return RQ_ELIG_IDX.every((want) => (idx || []).some((x) => x && x.name === want.name && !x.hidden && !x.buildUUID\n        && JSON.stringify(x.key) === JSON.stringify(want.key)\n        && x.partialFilterExpression && JSON.stringify(x.partialFilterExpression) === JSON.stringify(RQ_ELIG_PARTIAL)));\n    }\n    async function _rqCasualIndexReady(force) {\n      const now = Date.now();\n      if (!force && now - _rqCasualIdx.at < (_rqCasualIdx.ok ? 3600000 : 10000)) return _rqCasualIdx.ok;\n      if (!force && _rqCasualIdxInFlight) return _rqCasualIdxInFlight;\n      const p = (async () => {\n        let ok = false;\n        try { ok = _rqEligIdxOk(await db.collection('matchRecords').indexes()); } catch (e) { ok = false; }\n        _rqCasualIdx = { at: Date.now(), ok };\n        return ok;\n      })();\n      if (!force) _rqCasualIdxInFlight = p;\n      try { return await p; } finally { if (_rqCasualIdxInFlight === p) _rqCasualIdxInFlight = null; }\n    }\n    async function _rqCasualGames(email, need) {\n      if (need <= 0) return 0;\n      if (!(await _rqCasualIndexReady())) return null;\n      // ⭐v1.93 積分賽房的對局不算：①對局紀錄上的 ranked 標記（寫入時依積分賽房名單標、結算／作廢時依對局 id 補標）；\n      //   ②備援：這個人的積分賽配對記下的對局 id（鎖定的首局 gameId、作廢當下房間的 recGameId）。\n      //   ②走 a.email／b.email 索引、不排序；一個人的配對數有限，上限 1000 筆（超過 ⇒ 只靠①）。\n      const mine = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': email }, { 'b.email': email }] }, { projection: { gameId: 1, recGameId: 1 } })\n        .limit(1000).toArray();\n      const rankedIds = [...new Set(mine.flatMap((x) => [x.gameId, x.recGameId]).filter((x) => typeof x === 'string' && x))];\n      const base = { ...RQ_ELIG_PARTIAL, mode: 'online', vsAI: { $ne: true }, ranked: { $ne: true }, ...(rankedIds.length ? { _id: { $nin: rankedIds } } : {}) };\n      try {\n        const [n1, n2] = await Promise.all([\n          db.collection('matchRecords').countDocuments({ ...base, 'p1.email': email }, { limit: need, maxTimeMS: 3000, hint: RQ_ELIG_IDX[0].name }),\n          db.collection('matchRecords').countDocuments({ ...base, 'p2.email': email }, { limit: need, maxTimeMS: 3000, hint: RQ_ELIG_IDX[1].name }),\n        ]);\n        return n1 + n2;\n      } catch (e) {\n        // 索引被刪、改名或還在建（hint 失敗）⇒ 清掉快取，回「尚未就緒」；絕不改成不帶 hint 重查\n        _rqCasualIdx.at = 0;\n        return null;\n      }\n    }\n    // admin：查看／建立資格檢查要用的 matchRecords partial 索引（只收已核實的對局，體積很小；建立請在離峰時按）\n    app.get('/api/admin/ranked/indexes', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;\n        const ready = await _rqCasualIndexReady(true);\n        res.json({ rankedApi: 1, ok: true, ready, building: _rqIdxBuilding });\n      } catch (e) { res.status(500).json({ rankedApi: 1, error: '讀取索引狀態失敗' }); }\n    });\n    let _rqIdxBuilding = false;\n    app.post('/api/admin/ranked/indexes', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;\n        if (_rqIdxBuilding) return res.status(409).json({ rankedApi: 1, error: '索引正在建立中' });\n        _rqIdxBuilding = true;\n        // 背景建立（不等它完成），兩支都結束才解鎖；完成後 GET 會回 ready\n        Promise.allSettled(RQ_ELIG_IDX.map((x) => db.collection('matchRecords').createIndex(x.key, { name: x.name, partialFilterExpression: RQ_ELIG_PARTIAL }))).then((rs) => { for (const r of rs) if (r.status === 'rejected') console.warn('[ranked] index build failed:', r.reason && r.reason.message); })\n          .finally(() => { _rqIdxBuilding = false; _rqCasualIdx.at = 0; });\n        res.json({ rankedApi: 1, ok: true, started: true });\n      } catch (e) { _rqIdxBuilding = false; res.status(500).json({ rankedApi: 1, error: '建立索引失敗' }); }\n    });\n    function _rqRange(cfg, e, now) {\n"
  ],
  [
   "        if (_rkOnHold(p)) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');\n        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：\n",
   "        if (_rkOnHold(p)) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');\n        const played = await _rqCasualGames(me.email, cfg.minCasualGames);\n        if (played === null) return _rqErr(res, 503, 'ranked-not-ready', '積分賽資格檢查尚未就緒（管理員需要先建立索引）');\n        if (played < cfg.minCasualGames) return _rqErr(res, 403, 'ranked-eligibility', '參加積分賽前，需要先完成 ' + cfg.minCasualGames + ' 場一般線上對戰（目前 ' + played + ' 場）');\n        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：\n"
  ]
 ],
 "src/lib/ranked/ranked-api.ts": [
  [
   "  placementGames?: number;\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n",
   "  placementGames?: number;\n  minCasualGames?: number;\n  /** hold：有一場結果等管理員確認（⭐v6.695），確認前不能排隊 */\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.696';\n",
   " */\nexport const VERSION = '6.695';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.696\n",
   "6.695\n"
  ]
 ]
};

export function revertV6696IfPresent(path, source) {
  let text = revertV6698IfPresent(path, normEol(String(source)));
  const pairs = V6696_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6696 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
