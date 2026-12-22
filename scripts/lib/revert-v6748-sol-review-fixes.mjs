// v6.748 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.747）。
//   歷史守衛的還原鏈由新到舊：revert-v6747 先呼叫本檔，把 v6.748 的改動退回 v6.747。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6749IfPresent } from './revert-v6749-propose-coin-pref.mjs';   // ⭐v6.749：還原鏈由新到舊，先退回 v6.748

export const V6748_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.748';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.748';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.747';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    }\n    /**\n     * ⭐v2.20（Sol 6.2 複審 v6.745 P2-1）「整個行程只需要成功一次」的資料庫準備工作（建索引等），唯一的一份：\n     *   成功 ⇒ 之後直接回 true；進行中 ⇒ 大家等同一個；失敗 ⇒ retryMs 內直接回 false、不碰資料庫，時間到了下一個請求自動再試。\n     *   呼叫時可以另給較長的退避：頁面（狀態、排行榜、最近 20 場、外框）10 秒；排隊、開局登記、結算回報用預設 3 秒（前端每 3 秒補送一次、只送 5 次，不可被頁面的退避吃光）。\n     */\n    const RK_IDX_RETRY_MS = 10 * 1000, RK_IDX_HOT_RETRY_MS = 3000;\n    function _rkOnce(label, retryMs, run) {\n      let p = null, failAt = 0;\n      return (waitMs = retryMs) => {\n        if (p) return p;\n        if (failAt && Date.now() - failAt < waitMs) return Promise.resolve(false);\n        p = new Promise((res) => res(run())).then(() => true, (e) => { console.warn('[ranked] ' + label + ' failed:', e && e.message); p = null; failAt = Date.now(); return false; });\n        return p;\n      };\n    }\n    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。rankedSeasons 只有幾十筆，不需要索引。 */\n",
  "pairs": [
   [
    "\n    }\n    /**\n     * ⭐v2.20（Sol 6.2 複審 v6.745 P2-1）「整個行程只需要成功一次」的資料庫準備工作（建索引等），唯一的一份：\n     *   成功 ⇒ 之後直接回 true；進行中 ⇒ 大家等同一個；失敗 ⇒ retryMs 內直接回 false、不碰資料庫，時間到了下一個請求自動再試。\n     *   呼叫時可以另給較長的退避：頁面（狀態、排行榜、最近 20 場、外框）10 秒；排隊、開局登記、結算回報用預設 3 秒（前端每 3 秒補送一次、只送 5 次，不可被頁面的退避吃光）。\n     */\n    const RK_IDX_RETRY_MS = 10 * 1000, RK_IDX_HOT_RETRY_MS = 3000;\n    function _rkOnce(label, retryMs, run) {\n      let p = null, failAt = 0;\n      return (waitMs = retryMs) => {\n        if (p) return p;\n        if (failAt && Date.now() - failAt < waitMs) return Promise.resolve(false);\n        p = new Promise((res) => res(run())).then(() => true, (e) => { console.warn('[ranked] ' + label + ' failed:', e && e.message); p = null; failAt = Date.now(); return false; });\n        return p;\n      };\n    }\n    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。rankedSeasons 只有幾十筆，不需要索引。 */\n",
    "\n    }\n    /** 目前賽季（start <= now < end 且未提早結束）；沒有 ⇒ null。rankedSeasons 只有幾十筆，不需要索引。 */\n"
   ],
   [
    "\n    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;\n    // ⭐v2.20（Sol P2-1）讀取失敗的退避收在這裡（唯一一份）：失敗後這段時間內直接回 undefined（暫時讀不到），不再各自打資料庫；\n    //   時間到下一個請求自動再試；admin 改了賽季（代次變了）⇒ 立刻重讀。\n    //   頁面（狀態、排行榜、最近 20 場、外框）10 秒；排隊、接受、建房 3 秒——接受配對只有 15 秒，一次抖動不可以讓人按不到。\n    const RK_SEASON_RETRY_MS = 3000, RK_SEASON_PAGE_RETRY_MS = 10 * 1000;\n    const _rkSeasonForPages = (nowMs) => _rkSeasonCached(nowMs, RK_SEASON_PAGE_RETRY_MS);\n    let _rkSeasonFail = null;   // { gen, at }\n    /** ⭐v1.93 賽季在「這個時刻」是否仍有效（快取或合併中的讀取可能是截止前讀到的）。 */\n    const _rkSeasonLive = (se, t) => (se && se.startAt <= t && se.endAt > t && se.endedEarly !== true ? se : null);\n    async function _rkSeasonCached(nowMs, retryMs = RK_SEASON_RETRY_MS) {\n      // ⭐v1.93 ①回傳前一律用回傳當下的時間重驗（跨過截止時間的舊值不交給呼叫端）\n",
    "\n    let _rkSeasonCache = { at: 0, season: null }, _rkSeasonInFlight = null, _rkSeasonGen = 0;\n    /** ⭐v1.93 賽季在「這個時刻」是否仍有效（快取或合併中的讀取可能是截止前讀到的）。 */\n    const _rkSeasonLive = (se, t) => (se && se.startAt <= t && se.endAt > t && se.endedEarly !== true ? se : null);\n    async function _rkSeasonCached(nowMs) {\n      // ⭐v1.93 ①回傳前一律用回傳當下的時間重驗（跨過截止時間的舊值不交給呼叫端）\n"
   ],
   [
    "\n        if (t0 - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > t0)) se = _rkSeasonCache.season;\n        else if (!_rkSeasonInFlight && _rkSeasonFail && _rkSeasonFail.gen === gen && t0 - _rkSeasonFail.at < retryMs) return undefined;\n        else {\n",
    "\n        if (t0 - _rkSeasonCache.at < 30000 && (!_rkSeasonCache.season || _rkSeasonCache.season.endAt > t0)) se = _rkSeasonCache.season;\n        else {\n"
   ],
   [
    "\n            // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取\n            const p = (async () => { const x = await _rkCurrentSeason(Date.now()); if (gen === _rkSeasonGen) { if (x === undefined) _rkSeasonFail = { gen, at: Date.now() }; else { _rkSeasonCache = { at: Date.now(), season: x }; _rkSeasonFail = null; } } return x; })();\n            _rkSeasonInFlight = p;\n",
    "\n            // admin 在讀取期間改了賽季 ⇒ 這次讀到的不寫進快取\n            const p = (async () => { const x = await _rkCurrentSeason(Date.now()); if (x !== undefined && gen === _rkSeasonGen) _rkSeasonCache = { at: Date.now(), season: x }; return x; })();\n            _rkSeasonInFlight = p;\n"
   ],
   [
    "\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n        if (!(await _rqEnsureIndexes(RK_IDX_RETRY_MS))) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonForPages(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB\n        const ruleSame = _rkFrvSame(cfg);   // ⭐v2.20 名片編輯器卸外框前再看一次設定與賽季有沒有變（只看記憶體）\n        let me = null, frames = [];\n",
    "\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonCached(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB\n        let me = null, frames = [];\n"
   ],
   [
    "\n        let myFrame;\n        if (email && req.query && req.query.frame === '1') myFrame = await _rkMyFrameView(email, season ? frames : null, ruleSame);   // 兩季之間（沒有賽季）不重驗\n        res.json({\n",
    "\n        let myFrame;\n        if (email && req.query && req.query.frame === '1') myFrame = await _rkMyFrameView(email, season ? frames : null);   // 兩季之間（沒有賽季）不重驗\n        res.json({\n"
   ],
   [
    "\n    }\n    const _rkRewardIndexes = _rkOnce('reward index', RK_IDX_RETRY_MS, () => Promise.all([\n      db.collection(RK_REWARD_COLL).createIndex({ status: 1, seasonId: 1 }),\n      db.collection(RK_REWARD_COLL).createIndex({ email: 1, seasonId: 1 }),\n    ]));\n    const _rkRwSeen = new Set();   // 這個行程已經處理完的賽事\n",
    "\n    }\n    let _rkRwIdx = null;\n    function _rkRewardIndexes() {\n      if (!_rkRwIdx) _rkRwIdx = Promise.all([\n        db.collection(RK_REWARD_COLL).createIndex({ status: 1, seasonId: 1 }),\n        db.collection(RK_REWARD_COLL).createIndex({ email: 1, seasonId: 1 }),\n      ]).then(() => true, (e) => { console.warn('[ranked] reward index failed:', e && e.message); _rkRwIdx = null; return false; });\n      return _rkRwIdx;\n    }\n    const _rkRwSeen = new Set();   // 這個行程已經處理完的賽事\n"
   ],
   [
    "\n    }\n    /** 本人身分（選填）：有帶 token 且驗證過才回 email，否則 null。 */\n",
    "\n    }\n    /**\n     * ⭐v2.16（複審 P3-D）積分賽頁用的賽季讀取：讀取失敗（undefined）要回 503，不可說成「沒有賽季」；\n     *   失敗後 10 秒內直接回 undefined、不再碰資料庫（_rkSeasonCached 失敗時不寫快取）。\n     */\n    let _rkPageSeasonFailAt = 0;\n    async function _rkSeasonForPages(now) {\n      if (_rkPageSeasonFailAt && now - _rkPageSeasonFailAt < 10000) return undefined;\n      const s = await _rkSeasonCached(now);\n      if (s === undefined) _rkPageSeasonFailAt = now;\n      return s;\n    }\n    /** 本人身分（選填）：有帶 token 且驗證過才回 email，否則 null。 */\n"
   ],
   [
    "\n        res.set && res.set('Cache-Control', 'private, no-store');   // 回應含個人化的 myRank（審查 P3-4）\n        const idxOk = await _rqEnsureIndexes(RK_IDX_RETRY_MS);\n        if (!idxOk) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n",
    "\n        res.set && res.set('Cache-Control', 'private, no-store');   // 回應含個人化的 myRank（審查 P3-4）\n        const idxOk = await _rqEnsureIndexes();\n        if (!idxOk) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n"
   ],
   [
    "\n    //   不會再擠掉有效紀錄；兩發各取 20 筆（索引 {a|b, seasonId, createdAt}，讀取量固定），配對只用主鍵 $in 補暱稱。\n    //   ⭐v2.16 建索引失敗要退避（Sol 審查 P2-2）；⭐v2.20 改用共用的 _rkOnce\n    const _rkHistEnsureIndexes = _rkOnce('history index', 30 * 1000, () => Promise.all([\n      db.collection(RK_MATCH_COLL).createIndex({ a: 1, seasonId: 1, createdAt: -1 }),\n      db.collection(RK_MATCH_COLL).createIndex({ b: 1, seasonId: 1, createdAt: -1 }),\n    ]));\n    const _rkHistCache = new Map();      // email → { at, key, rows }（key＝賽季｜設定代次）\n",
    "\n    //   不會再擠掉有效紀錄；兩發各取 20 筆（索引 {a|b, seasonId, createdAt}，讀取量固定），配對只用主鍵 $in 補暱稱。\n    let _rkHistIdx = null;        // 建索引中／已成功的 Promise\n    let _rkHistIdxFailAt = 0;     // ⭐v2.16 上一次建索引失敗的時間：30 秒內直接回「尚未就緒」，不重試（Sol 審查 P2-2）\n    const RK_HIST_IDX_RETRY_MS = 30 * 1000;\n    function _rkHistEnsureIndexes() {\n      if (_rkHistIdx) return _rkHistIdx;\n      if (_rkHistIdxFailAt && Date.now() - _rkHistIdxFailAt < RK_HIST_IDX_RETRY_MS) return Promise.resolve(false);\n      _rkHistIdx = Promise.all([\n        db.collection(RK_MATCH_COLL).createIndex({ a: 1, seasonId: 1, createdAt: -1 }),\n        db.collection(RK_MATCH_COLL).createIndex({ b: 1, seasonId: 1, createdAt: -1 }),\n      ]).then(() => true, (e) => { console.warn('[ranked] history index failed:', e && e.message); _rkHistIdx = null; _rkHistIdxFailAt = Date.now(); return false; });\n      return _rkHistIdx;\n    }\n    const _rkHistCache = new Map();      // email → { at, key, rows }（key＝賽季｜設定代次）\n"
   ],
   [
    "\n        if (!_rkRate('hist:' + email, 30, 60000)) return res.status(429).json({ rankedApi: 1, error: '讀取過於頻繁，請稍後再試' });\n        if (!(await _rqEnsureIndexes(RK_IDX_RETRY_MS)) || !(await _rkHistEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const now = Date.now();\n",
    "\n        if (!_rkRate('hist:' + email, 30, 60000)) return res.status(429).json({ rankedApi: 1, error: '讀取過於頻繁，請稍後再試' });\n        if (!(await _rqEnsureIndexes()) || !(await _rkHistEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const now = Date.now();\n"
   ],
   [
    "\n    /** 名片編輯器顯示用：自己選的積分賽外框、管理員外框是否生效。 */\n    async function _rkMyFrameView(email, unlocked, still) {\n      const doc = await db.collection(PROF_COLL).findOne({ _id: email }, { projection: { avatarFrame: 1, adminFrame: 1, rankedFrame: 1 } });\n      const rankedFrame = _profClampFrame(doc && doc.rankedFrame);\n      // 戴著的外框已經不在本季解鎖清單（換季、或 admin 改了階級外框）⇒ 這次順手卸下（審查 P2-1；只有名片編輯器帶 ?frame=1 才走到）\n      if (rankedFrame && unlocked && !unlocked.includes(rankedFrame)) { \n        // ⭐v2.20（Sol P3）照實際結果回：同時改戴了合法外框、或沒卸成 ⇒ 回資料庫裡真正的那一個（不多查：用卸下流程最後讀到的那一份）\n        const d = (await _rkDropIfLocked(doc, unlocked, still)).doc;\n        return { rankedFrame: _profClampFrame(d && d.rankedFrame), adminFrame: !!_profAdminFrameOf(d) };\n      }\n      return { rankedFrame, adminFrame: !!_profAdminFrameOf(doc) };\n",
    "\n    /** 名片編輯器顯示用：自己選的積分賽外框、管理員外框是否生效。 */\n    async function _rkMyFrameView(email, unlocked) {\n      const doc = await db.collection(PROF_COLL).findOne({ _id: email }, { projection: { avatarFrame: 1, adminFrame: 1, rankedFrame: 1 } });\n      let rankedFrame = _profClampFrame(doc && doc.rankedFrame);\n      // 戴著的外框已經不在本季解鎖清單（換季、或 admin 改了階級外框）⇒ 這次順手卸下（審查 P2-1；只有名片編輯器帶 ?frame=1 才走到）\n      if (rankedFrame && unlocked && !unlocked.includes(rankedFrame)) { await _rkDropIfLocked(doc, unlocked); rankedFrame = null; }\n      return { rankedFrame, adminFrame: !!_profAdminFrameOf(doc) };\n"
   ],
   [
    "\n     * ⭐v2.16（Sol 審查 P2-4）戴著的外框已不在解鎖清單 ⇒ 卸下；條件寫入沒寫成（同時被改過）⇒ 重讀再判斷，最多 3 次。\n     * 回傳 { r, doc }：r＝'dropped'（卸下了）｜'kept'（不用卸：已經沒戴、或改戴了已解鎖的）｜'failed'（3 次都被同時修改擋下）｜'stop'（still 說不能再寫）；doc＝最後的實際內容。\n     *   still：每次寫入前同步問一次（只看記憶體），回 false ⇒ 不寫。\n     */\n    async function _rkDropIfLocked(doc, unlocked, still) {\n      let d = doc;\n      for (let i = 0; i < 3; i++) {\n        if (!d || typeof d.rankedFrame !== 'string' || !d.rankedFrame || unlocked.includes(d.rankedFrame)) return { r: 'kept', doc: d };\n        if (still && !still()) return { r: 'stop', doc: d };\n        if (await _rkDropRankedFrame(d)) { const admin = _profAdminFrameOf(d); return { r: 'dropped', doc: { ...d, rankedFrame: null, adminFrame: admin, avatarFrame: admin } }; }\n        d = await db.collection(PROF_COLL).findOne({ _id: doc._id }, { projection: { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 } });\n      }\n      return { r: 'failed', doc: d };\n    }\n",
    "\n     * ⭐v2.16（Sol 審查 P2-4）戴著的外框已不在解鎖清單 ⇒ 卸下；條件寫入沒寫成（同時被改過）⇒ 重讀再判斷，最多 3 次。\n     * 回傳 'dropped'（卸下了）｜'kept'（不用卸：已經沒戴、或改戴了已解鎖的）｜'failed'（3 次都被同時修改擋下）。\n     */\n    async function _rkDropIfLocked(doc, unlocked) {\n      let d = doc;\n      for (let i = 0; i < 3; i++) {\n        if (!d || typeof d.rankedFrame !== 'string' || !d.rankedFrame || unlocked.includes(d.rankedFrame)) return 'kept';\n        if (await _rkDropRankedFrame(d)) return 'dropped';\n        d = await db.collection(PROF_COLL).findOne({ _id: doc._id }, { projection: { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 } });\n      }\n      return 'failed';\n    }\n"
   ],
   [
    "\n     *     ・全部掃完而且沒有待補的，才寫 framesRvDone:true。\n     *   ⭐v2.20（Sol 6.2 複審 v6.745 P2-2）做到一半管理員改了設定／賽季、或租約快到期 ⇒ 每一筆寫入前先看記憶體就停手，不再用舊設定卸任何人：\n     *     ・有沒有變只看記憶體（設定、賽季都只能經本行程的 admin 端點改）⇒ 不多一次查詢。只比對會影響解鎖的設定（keepPrevSeasonFrames、各階級外框），改別的設定照常做完。\n     *     ・停手時把「已完整做完的斷點」與待補名單寫回、放掉租約；進度連同當時的設定指紋（framesRvKey）一起存，\n     *       接手時指紋不同 ⇒ 從頭掃（前面放行的人在新設定下可能該卸），相同 ⇒ 從斷點續做。\n     */\n",
    "\n     *     ・全部掃完而且沒有待補的，才寫 framesRvDone:true。\n     */\n"
   ],
   [
    "\n    const RK_FRV_RETRY_MS = 5 * 60 * 1000;\n    /** 影響外框解鎖的設定指紋（_rkUnlockedFrames 用到的：保留上一季、各階級的外框；門檻分數不影響已記下的最高階級）。 */\n    const _rkFrvKey = (cfg) => JSON.stringify([!!cfg.keepPrevSeasonFrames, cfg.tiers.map((t) => t.frame || null)]);\n    /** 回傳「從現在起，外框規則（設定指紋）與賽季有沒有變」的判斷；只看記憶體。 */\n    const _rkFrvSame = (cfg) => { const key = _rkFrvKey(cfg), sgen = _rkSeasonGen; return () => sgen === _rkSeasonGen && _rkFrvKey(_rkCfgCache || cfg) === key; };\n    let _rkFrv = null;   // { sid, running, done, nextAt }（本行程的記憶體判斷）\n",
    "\n    const RK_FRV_RETRY_MS = 5 * 60 * 1000;\n    let _rkFrv = null;   // { sid, running, done, nextAt }（本行程的記憶體判斷）\n"
   ],
   [
    "\n      // ⚠ 不寫成立即執行的 async 箭頭（test-community-event-notify 以全檔第一個那種寫法定位社群賽推播）\n      let wait = RK_FRV_RETRY_MS;\n      const runOnce = async () => { const r = await _rkRevalidateFrames(_rkCfgCache || cfg, season); st.done = r === true; if (r === 'changed') wait = 0; };   // 設定改了 ⇒ 下一次讀排行榜就用新設定接著做\n      runOnce().catch((e) => console.warn('[ranked] revalidate frames failed:', e && e.message))\n        .finally(() => { st.running = false; st.nextAt = Date.now() + wait; });\n    }\n    /** 回傳 true＝本季已全部重驗完成（自己做完，或別的行程先做完了）；'changed'＝設定或賽季在途中變了，已停手並存好進度；false＝晚點再試。 */\n    async function _rkRevalidateFrames(cfg, season) {\n      const sc = db.collection(RK_SEASON_COLL);\n      const key = _rkFrvKey(cfg), same = _rkFrvSame(cfg);\n      const now = Date.now();\n      let leaseEnd = now + RK_FRV_LEASE_MS;\n      const still = () => same() && Date.now() < leaseEnd - 5000;   // 租約剩不到 5 秒就不再寫（別的行程可能要接手了）\n      const tok = now.toString(36) + '-' + Math.random().toString(36).slice(2, 10);\n",
    "\n      // ⚠ 不寫成立即執行的 async 箭頭（test-community-event-notify 以全檔第一個那種寫法定位社群賽推播）\n      const runOnce = async () => { st.done = await _rkRevalidateFrames(cfg, season); };\n      runOnce().catch((e) => console.warn('[ranked] revalidate frames failed:', e && e.message))\n        .finally(() => { st.running = false; st.nextAt = Date.now() + RK_FRV_RETRY_MS; });\n    }\n    /** 回傳 true＝本季已全部重驗完成（自己做完，或別的行程先做完了）。 */\n    async function _rkRevalidateFrames(cfg, season) {\n      const sc = db.collection(RK_SEASON_COLL);\n      const now = Date.now();\n      const tok = now.toString(36) + '-' + Math.random().toString(36).slice(2, 10);\n"
   ],
   [
    "\n      const own = { _id: season._id, framesRvToken: tok };\n      const s0 = await sc.findOne({ _id: season._id }, { projection: { framesRvCursor: 1, framesRvRetry: 1, framesRvKey: 1 } });\n      const resume = !!s0 && s0.framesRvKey === key;   // 上次的進度是用同一份設定做的才接著做\n      let cursor = resume && typeof s0.framesRvCursor === 'string' ? s0.framesRvCursor : null;\n      const retry = resume && Array.isArray(s0.framesRvRetry) ? s0.framesRvRetry.filter((x) => typeof x === 'string').slice(0, RK_FRV_RETRY_MAX) : [];\n      const psid = cfg.keepPrevSeasonFrames ? await _rkPrevSeasonId(season) : null;\n",
    "\n      const own = { _id: season._id, framesRvToken: tok };\n      const s0 = await sc.findOne({ _id: season._id }, { projection: { framesRvCursor: 1, framesRvRetry: 1 } });\n      let cursor = s0 && typeof s0.framesRvCursor === 'string' ? s0.framesRvCursor : null;\n      const retry = s0 && Array.isArray(s0.framesRvRetry) ? s0.framesRvRetry.filter((x) => typeof x === 'string').slice(0, RK_FRV_RETRY_MAX) : [];\n      const psid = cfg.keepPrevSeasonFrames ? await _rkPrevSeasonId(season) : null;\n"
   ],
   [
    "\n      const failedIds = [];\n      /** 停手：進度停在上一個完整做完的批次（這一批重做也只是再判斷一次，不會重複卸）；沒做完的待補名單留著。 */\n      const pause = async (retryLeft) => {\n        const why = same() ? false : 'changed';\n        await sc.updateOne(own, { $set: { framesRvKey: key, framesRvCursor: overflow ? null : cursor, framesRvRetry: [...new Set([...failedIds, ...retryLeft])].slice(0, RK_FRV_RETRY_MAX), framesRvLease: 0 } });\n        console.log('[ranked] 新賽季外框重驗暫停：' + (why ? '設定或賽季有變動' : '租約將到期'));\n        return why;\n      };\n      const proj = { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 };\n      /** 重驗一批名片：沒解鎖的卸下；卸不下的記到 failedIds。回傳 false＝中途要停手。 */\n      const checkDocs = async (docs) => {\n        const wear = docs.filter((d) => typeof d.rankedFrame === 'string' && d.rankedFrame);\n        if (!wear.length) return still();\n        const ids = wear.flatMap((d) => [_rkPlayerId(season._id, d._id), ...(psid ? [_rkPlayerId(psid, d._id)] : [])]);\n",
    "\n      const failedIds = [];\n      const proj = { _id: 1, rankedFrame: 1, adminFrame: 1, avatarFrame: 1 };\n      /** 重驗一批名片：沒解鎖的卸下；卸不下的記到 failedIds。 */\n      const checkDocs = async (docs) => {\n        const wear = docs.filter((d) => typeof d.rankedFrame === 'string' && d.rankedFrame);\n        if (!wear.length) return;\n        const ids = wear.flatMap((d) => [_rkPlayerId(season._id, d._id), ...(psid ? [_rkPlayerId(psid, d._id)] : [])]);\n"
   ],
   [
    "\n          if (ok.includes(d.rankedFrame)) continue;\n          const { r } = await _rkDropIfLocked(d, ok, still);\n          if (r === 'stop') return false;\n          if (r === 'dropped') dropped++;\n",
    "\n          if (ok.includes(d.rankedFrame)) continue;\n          const r = await _rkDropIfLocked(d, ok);\n          if (r === 'dropped') dropped++;\n"
   ],
   [
    "\n        }\n        return still();\n      };\n      // 上一輪卸不下的先補做（主鍵 $in，最多 200 筆）\n      if (!still()) return pause(retry);\n      if (retry.length && !(await checkDocs(await db.collection(PROF_COLL).find({ _id: { $in: retry } }, { projection: proj }).toArray()))) return pause(retry);\n      for (;;) {\n        if (!still()) return pause([]);\n        const docs = await db.collection(PROF_COLL).find(cursor === null ? {} : { _id: { $gt: cursor } },\n          { projection: proj }).sort({ _id: 1 }).limit(RK_FRV_BATCH).toArray();\n        if (!(await checkDocs(docs))) return pause([]);\n        if (docs.length) cursor = docs[docs.length - 1]._id;\n",
    "\n        }\n      };\n      // 上一輪卸不下的先補做（主鍵 $in，最多 200 筆）\n      if (retry.length) await checkDocs(await db.collection(PROF_COLL).find({ _id: { $in: retry } }, { projection: proj }).toArray());\n      for (;;) {\n        const docs = await db.collection(PROF_COLL).find(cursor === null ? {} : { _id: { $gt: cursor } },\n          { projection: proj }).sort({ _id: 1 }).limit(RK_FRV_BATCH).toArray();\n        await checkDocs(docs);\n        if (docs.length) cursor = docs[docs.length - 1]._id;\n"
   ],
   [
    "\n              : { framesRvDone: true, framesRvDoneAt: Date.now(), framesRvCursor: cursor, framesRvRetry: [], framesRvLease: 0 };\n        leaseEnd = Date.now() + RK_FRV_LEASE_MS;\n        const w = await sc.updateOne(own, { $set: { ...set, framesRvKey: key } });\n        if (!w || !w.matchedCount) return false;   // 租約被別人接手（例如這裡卡太久）⇒ 停手，交給對方\n        if (set.framesRvDone && !same()) { await sc.updateOne(own, { $set: { framesRvDone: false } }); return 'changed'; }   // 寫「完成」的同時設定變了 ⇒ 撤回，下一次用新設定重做\n        if (!more) {\n",
    "\n              : { framesRvDone: true, framesRvDoneAt: Date.now(), framesRvCursor: cursor, framesRvRetry: [], framesRvLease: 0 };\n        const w = await sc.updateOne(own, { $set: set });\n        if (!w || !w.matchedCount) return false;   // 租約被別人接手（例如這裡卡太久）⇒ 停手，交給對方\n        if (!more) {\n"
   ],
   [
    "\n        if (!_rkVisibleFor(cfg, email)) return res.status(403).json({ rankedApi: 1, error: '積分賽目前沒有開放' });\n        if (!(await _rqEnsureIndexes(RK_IDX_RETRY_MS))) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        if (want) {\n",
    "\n        if (!_rkVisibleFor(cfg, email)) return res.status(403).json({ rankedApi: 1, error: '積分賽目前沒有開放' });\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        if (want) {\n"
   ],
   [
    "\n    /** 第一次有人加入積分賽才建 rankedPairings 的索引（集合很小，建立很快）；建好才放行依賴它的查詢，失敗下次重試。 */\n    const _rqEnsureIndexes = _rkOnce('pairing index', RK_IDX_HOT_RETRY_MS, () => Promise.all([\n      db.collection(RK_PAIR_COLL).createIndex({ roomCode: 1, createdAt: -1 }),\n      db.collection(RK_PAIR_COLL).createIndex({ 'a.email': 1, status: 1 }),\n      db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),\n      // ⭐v1.93 名單載入（status＋doneAt）、衝突清單（rankedMatches.status）、賽季排序（startAt）\n      db.collection(RK_PAIR_COLL).createIndex({ status: 1, doneAt: -1 }),\n      db.collection(RK_MATCH_COLL).createIndex({ status: 1 }),\n      db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }),\n      // ⭐v1.99 季末結算（之後的排行榜也用）：依賽季、分數由高到低\n      db.collection(RK_PLAYER_COLL).createIndex({ seasonId: 1, rating: -1 }),\n    ]));\n    // ⭐v1.94 站長裁定（2026-12-07）：取消「先打滿 N 場一般對戰」的資格門檻——只要登入註冊帳號就能參加積分賽。\n",
    "\n    /** 第一次有人加入積分賽才建 rankedPairings 的索引（集合很小，建立很快）；建好才放行依賴它的查詢，失敗下次重試。 */\n    let _rqIdxPromise = null;\n    async function _rqEnsureIndexes() {\n      if (!_rqIdxPromise) {\n        _rqIdxPromise = Promise.all([\n          db.collection(RK_PAIR_COLL).createIndex({ roomCode: 1, createdAt: -1 }),\n          db.collection(RK_PAIR_COLL).createIndex({ 'a.email': 1, status: 1 }),\n          db.collection(RK_PAIR_COLL).createIndex({ 'b.email': 1, status: 1 }),\n          // ⭐v1.93 名單載入（status＋doneAt）、衝突清單（rankedMatches.status）、賽季排序（startAt）\n          db.collection(RK_PAIR_COLL).createIndex({ status: 1, doneAt: -1 }),\n          db.collection(RK_MATCH_COLL).createIndex({ status: 1 }),\n          db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }),\n          // ⭐v1.99 季末結算（之後的排行榜也用）：依賽季、分數由高到低\n          db.collection(RK_PLAYER_COLL).createIndex({ seasonId: 1, rating: -1 }),\n        ]).then(() => true, (e) => { console.warn('[ranked] pairing index failed:', e && e.message); _rqIdxPromise = null; return false; });\n      }\n      return _rqIdxPromise;\n    }\n    // ⭐v1.94 站長裁定（2026-12-07）：取消「先打滿 N 場一般對戰」的資格門檻——只要登入註冊帳號就能參加積分賽。\n"
   ],
   [
    "\n        const season = await _rkSeasonCached(now);\n        if (season === undefined) return _rqErr(res, 503, 'ranked-not-ready', '積分賽暫時讀不到，請稍後再試');   // ⭐v2.20 讀不到 ≠ 沒有賽季\n        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n",
    "\n        const season = await _rkSeasonCached(now);\n        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-clock.ts": {
  "marker": "\n * 現在該由「我的瀏覽器」替誰收尾。自己到時 ⇒ 自己；對手到時且過了緩衝 ⇒ 代對手（同一半回合已經代過一步 ⇒ 接續的步驟不必再等）。\n *   ⭐v6.748 stalled：這個盤面上電腦推不動的座位（各座位獨立）⇒ 略過，另一方該收尾的照常收尾（雙方同時有待辦、一方卡住時不可連累另一方）。\n */\nexport function rankedAutoSeat(g: GameState, minutes: number, now: number, mySeat: Seat, proxiedTurn: string, stalled: readonly [boolean, boolean] = [false, false]): Seat | null {\n  const c = rankedClockBase(g, minutes, now);\n",
  "pairs": [
   [
    "\n * 現在該由「我的瀏覽器」替誰收尾。自己到時 ⇒ 自己；對手到時且過了緩衝 ⇒ 代對手（同一半回合已經代過一步 ⇒ 接續的步驟不必再等）。\n *   ⭐v6.748 stalled：這個盤面上電腦推不動的座位（各座位獨立）⇒ 略過，另一方該收尾的照常收尾（雙方同時有待辦、一方卡住時不可連累另一方）。\n */\nexport function rankedAutoSeat(g: GameState, minutes: number, now: number, mySeat: Seat, proxiedTurn: string, stalled: readonly [boolean, boolean] = [false, false]): Seat | null {\n  const c = rankedClockBase(g, minutes, now);\n",
    "\n * 現在該由「我的瀏覽器」替誰收尾。自己到時 ⇒ 自己；對手到時且過了緩衝 ⇒ 代對手（同一半回合已經代過一步 ⇒ 接續的步驟不必再等）。\n */\nexport function rankedAutoSeat(g: GameState, minutes: number, now: number, mySeat: Seat, proxiedTurn: string): Seat | null {\n  const c = rankedClockBase(g, minutes, now);\n"
   ],
   [
    "\n  const mine = rankedClockDueAt(c, mySeat);\n  if (mine !== null && now >= mine && !stalled[mySeat]) return mySeat;\n  const opp = (1 - mySeat) as Seat;\n",
    "\n  const mine = rankedClockDueAt(c, mySeat);\n  if (mine !== null && now >= mine) return mySeat;\n  const opp = (1 - mySeat) as Seat;\n"
   ],
   [
    "\n  const grace = proxiedTurn === actionTurnKey(g) ? 0 : RANKED_PROXY_GRACE_MS;\n  return his !== null && now >= his + grace && !stalled[opp] ? opp : null;\n}\n",
    "\n  const grace = proxiedTurn === actionTurnKey(g) ? 0 : RANKED_PROXY_GRACE_MS;\n  return his !== null && now >= his + grace ? opp : null;\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.748';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.748';\n",
    "\n */\nexport const VERSION = '6.747';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n    && (rkRoomCode === roomCode || roomData?.autoMatch === true) && rankedClockMinutes(game, rkClockMin) > 0);\n  let rkClockStalled = $state<{ key: string; seats: [boolean, boolean] } | null>(null);   // 電腦在哪個盤面推不動哪些座位（⭐v6.748 各座位獨立；盤面或卡池變了就再試）\n  const rkStalledSeats = (g: GameState): [boolean, boolean] => (rkClockStalled && rkClockStalled.key === rkBoardKey(g) ? rkClockStalled.seats : [false, false]);\n  let rkClockBusy = $state('');           // 正在替哪一局收尾（房號＋對局 id；換房或換局後不再相符 ⇒ 不影響別的對局）\n",
  "pairs": [
   [
    "\n    && (rkRoomCode === roomCode || roomData?.autoMatch === true) && rankedClockMinutes(game, rkClockMin) > 0);\n  let rkClockStalled = $state<{ key: string; seats: [boolean, boolean] } | null>(null);   // 電腦在哪個盤面推不動哪些座位（⭐v6.748 各座位獨立；盤面或卡池變了就再試）\n  const rkStalledSeats = (g: GameState): [boolean, boolean] => (rkClockStalled && rkClockStalled.key === rkBoardKey(g) ? rkClockStalled.seats : [false, false]);\n  let rkClockBusy = $state('');           // 正在替哪一局收尾（房號＋對局 id；換房或換局後不再相符 ⇒ 不影響別的對局）\n",
    "\n    && (rkRoomCode === roomCode || roomData?.autoMatch === true) && rankedClockMinutes(game, rkClockMin) > 0);\n  let rkClockStalled = $state<{ key: string; seat: 0 | 1 } | null>(null);   // 電腦推不動的那個盤面與座位（盤面或卡池變了就再試）\n  let rkClockBusy = $state('');           // 正在替哪一局收尾（房號＋對局 id；換房或換局後不再相符 ⇒ 不影響別的對局）\n"
   ],
   [
    "\n    const c = rankedClockView(game, rkClockMin, timerNow);\n    if (c) { const st = rkStalledSeats(game); if (st[0]) c.stalled[0] = true; if (st[1]) c.stalled[1] = true; }\n    return c;\n",
    "\n    const c = rankedClockView(game, rkClockMin, timerNow);\n    if (c && rkClockStalled && rkClockStalled.key === rkBoardKey(game)) c.stalled[rkClockStalled.seat] = true;\n    return c;\n"
   ],
   [
    "\n    const me = mySeatIdx as 0 | 1;\n    const seat = rankedAutoSeat(g, rkClockMin, gameClockNow(), me, rkClockProxied, rkStalledSeats(g));\n    if (seat === null) return;\n    const room = roomCode, id = rkClockGame, retry = rkClockRetry;\n",
    "\n    const me = mySeatIdx as 0 | 1;\n    const seat = rankedAutoSeat(g, rkClockMin, gameClockNow(), me, rkClockProxied);\n    if (seat === null || rkClockStalled?.key === rkBoardKey(g)) return;\n    const room = roomCode, id = rkClockGame, retry = rkClockRetry;\n"
   ],
   [
    "\n      const step = timeoutStep(g, pool, seat);\n      if (!step) { const st = rkStalledSeats(g); rkClockStalled = { key: rkBoardKey(g), seats: [st[0] || seat === 0, st[1] || seat === 1] }; return; }   // 下一秒換另一個座位試\n      const next = sealRankedAuto(g, step, rkClockMin, gameClockNow());\n",
    "\n      const step = timeoutStep(g, pool, seat);\n      if (!step) { rkClockStalled = { key: rkBoardKey(g), seat }; return; }\n      const next = sealRankedAuto(g, step, rkClockMin, gameClockNow());\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n        <div class=\"log-body\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n        <div class=\"log-body\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n<div class=\"log-body\" data-ver=\"v6.697\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n        <div class=\"log-body\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n        <div class=\"log-body\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.734\">\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n        <div class=\"log-body\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.697\">\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.748\n",
  "pairs": [
   [
    "6.748\n",
    "6.747\n"
   ]
  ]
 }
};

export function revertV6748IfPresent(path, source) {
  const edit = V6748_EDITS[path];
  let text = revertV6749IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6748 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
