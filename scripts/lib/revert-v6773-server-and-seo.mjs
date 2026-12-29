// v6.773 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.772）。
//   歷史守衛的還原鏈由新到舊：revert-v6772 先呼叫本檔，把 v6.773 的改動退回 v6.772。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6774IfPresent } from './revert-v6774-friend-invite.mjs';

export const V6773_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.09</title>\n<!-- v2.09 內容安全規則（第一步）：只准連本站、Firebase、Google 登入與卡圖來源；行內程式照舊允許（後台大量使用 onclick）。\n     新增外部來源時要在這裡加，否則會被瀏覽器擋掉。 -->\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self' 'unsafe-inline' https://www.gstatic.com https://apis.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; media-src 'self' https:; connect-src 'self' https://*.googleapis.com https://www.gstatic.com https://apis.google.com https://*.firebaseapp.com https://www.ptcg-tw-sim.com https://suenz001.github.io; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://apis.google.com; object-src 'none'; base-uri 'self'\">\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.09</title>\n<!-- v2.09 內容安全規則（第一步）：只准連本站、Firebase、Google 登入與卡圖來源；行內程式照舊允許（後台大量使用 onclick）。\n     新增外部來源時要在這裡加，否則會被瀏覽器擋掉。 -->\n<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; script-src 'self' 'unsafe-inline' https://www.gstatic.com https://apis.google.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; media-src 'self' https:; connect-src 'self' https://*.googleapis.com https://www.gstatic.com https://apis.google.com https://*.firebaseapp.com https://www.ptcg-tw-sim.com https://suenz001.github.io; frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://apis.google.com; object-src 'none'; base-uri 'self'\">\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.08</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.09</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.08</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.773', internal:true, dup:true, summaryHtml:'<b>減少主機工作、補強安全、出問題早點通知（server v2.37／admin v2.09）</b>', bodyHtml:'錦標賽排行榜改成有變動或滿 30 分鐘才重算，不再每分鐘重讀整季；清理已結束賽事不再每次讀全部。查不到房間的線上戰績照存，但不列入勝率與排行。官網牌組匯入匯出、戰績上傳的次數限制不能再用假位址繞過。後台頁限制可以連線的外部網站。主機 1 分鐘內卡住兩次、硬碟剩不到 15% 會推播給管理員（同一種 1 小時最多一次）；玩家的對戰畫面當機時會回報到監控。重啟前先把還沒存的錦標賽回放寫完。搜尋：5,232 張單卡頁修正重複的標題與網址標記，積分賽頁開放搜尋引擎收錄，好友頁不收錄。' },\n  { ver:'v6.768', internal:true, dup:false, summaryHtml:'<b>積分賽「贏加幾分」和「輸扣幾分」分成兩格；修正 Sol 複審 5 項<\\/b>', bodyHtml:'積分賽設定的「計分」多一格「定級後：輸同分的對手扣幾分」，可以和贏的分開調。沒改之前兩格一樣（30），玩家的加減分不變。扣的比加的少（例如贏 30、輸 25），整體分數會慢慢變高：勝率一半的人平均每場約多 2.5 分，但常配到比自己低 150 分以上對手的人，勝率一半還是不會漲。定級賽不受影響，已經打完的對局不重算。同時修正 Sol 6.2 複審的 5 項：①後台把網站賽回放設成遮住時，伺服器剛好讀不到設定會變成公開，改成讀不到就遮住。②積分賽查詢途中按了取消，舊分頁不會再動到新分頁的排隊。③重賽後的逐動作回放不會拿到上一局。④兩個人同時抽到同一個房號，不會再有一方的房間被蓋掉；新房間一開始說的話也不會被清掉。⑤太久沒打的扣分改成分批處理。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.768', internal:true, dup:false, summaryHtml:'<b>積分賽「贏加幾分」和「輸扣幾分」分成兩格；修正 Sol 複審 5 項<\\/b>', bodyHtml:'積分賽設定的「計分」多一格「定級後：輸同分的對手扣幾分」，可以和贏的分開調。沒改之前兩格一樣（30），玩家的加減分不變。扣的比加的少（例如贏 30、輸 25），整體分數會慢慢變高：勝率一半的人平均每場約多 2.5 分，但常配到比自己低 150 分以上對手的人，勝率一半還是不會漲。定級賽不受影響，已經打完的對局不重算。同時修正 Sol 6.2 複審的 5 項：①後台把網站賽回放設成遮住時，伺服器剛好讀不到設定會變成公開，改成讀不到就遮住。②積分賽查詢途中按了取消，舊分頁不會再動到新分頁的排隊。③重賽後的逐動作回放不會拿到上一局。④兩個人同時抽到同一個房號，不會再有一方的房間被蓋掉；新房間一開始說的話也不會被清掉。⑤太久沒打的扣分改成分批處理。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.773';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.772';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    return {\n      ...data, id: d.id,   // ⭐v2.37 編號放後面：文件裡自己寫的同名欄位不可以蓋掉真正的編號\n      createdAt: tsToMillis(data.createdAt),\n",
  "pairs": [
   [
    "\n    return {\n      ...data, id: d.id,   // ⭐v2.37 編號放後面：文件裡自己寫的同名欄位不可以蓋掉真正的編號\n      createdAt: tsToMillis(data.createdAt),\n",
    "\n    return {\n      id: d.id, ...data,\n      createdAt: tsToMillis(data.createdAt),\n"
   ],
   [
    "\n        const r = {\n          ...data,\n          _id: d.id,   // ⭐v2.37 同上：文件內容不可以蓋掉房號\n          updatedAt: tsToMillis(data.updatedAt),\n",
    "\n        const r = {\n          _id: d.id,\n          ...data,\n          updatedAt: tsToMillis(data.updatedAt),\n"
   ],
   [
    "\n    if (o.winnerOnly) q.winner = { $in: [0, 1] };\n    q.unverified = { $ne: true };   // ⭐v2.37 查無房間的線上戰績不算（舊紀錄沒有這一欄 ⇒ 照算）\n    // ⭐v2.22（站長 2026-12-22：原型統計「把積分賽和一般對戰分開」）積分賽對局的紀錄帶 ranked:true（v1.93 起由結算標記）。沒帶 ranked 的呼叫端輸出不變。\n",
    "\n    if (o.winnerOnly) q.winner = { $in: [0, 1] };\n    // ⭐v2.22（站長 2026-12-22：原型統計「把積分賽和一般對戰分開」）積分賽對局的紀錄帶 ranked:true（v1.93 起由結算標記）。沒帶 ranked 的呼叫端輸出不變。\n"
   ],
   [
    "\n      expect = now + LAG_TICK_MS;\n      if (lag >= LAG_WARN_MS) {\n        let near = '';\n        try {   // ⭐v2.37 一起印最近的請求與背景工作（不含帳號、信箱、參數）；1 秒以上另外交給告警\n          near = ptcgTraceText(now);\n          if (lag >= 1000) app.locals._ptLagAlert?.(now, lag);\n        } catch (_e) { /* 線索與告警都不影響這一行 */ }\n        console.warn('[loop-lag] ' + new Date(now).toISOString() + ' 事件迴圈卡住約 ' + lag + 'ms' + near);\n      }\n    }, LAG_TICK_MS);\n    if (t && typeof t.unref === 'function') t.unref();\n    // ⭐v2.37 記憶體回收超過 100ms 也印一行 ⇒ 分得出卡住是回收造成的，還是程式造成的\n    import('node:perf_hooks').then(({ PerformanceObserver }) => {\n      new PerformanceObserver((list) => {\n        for (const e of list.getEntries()) if (e.duration >= 100) console.warn('[gc] ' + new Date().toISOString() + ' 記憶體回收 ' + Math.round(e.duration) + 'ms kind=' + (e.detail && e.detail.kind));\n      }).observe({ entryTypes: ['gc'] });\n    }).catch(() => { /* 沒有就只少這條線索 */ });\n  })();\n",
    "\n      expect = now + LAG_TICK_MS;\n      if (lag >= LAG_WARN_MS) console.warn('[loop-lag] ' + new Date(now).toISOString() + ' 事件迴圈卡住約 ' + lag + 'ms');\n    }, LAG_TICK_MS);\n    if (t && typeof t.unref === 'function') t.unref();\n  })();\n"
   ],
   [
    "\n      mrRateBuckets.set(ip, arr);\n      ptcgCapRateMap(mrRateBuckets, MR_RATE_WINDOW);\n      return true;\n",
    "\n      mrRateBuckets.set(ip, arr);\n      return true;\n"
   ],
   [
    "\n    app.post('/api/match-result', async (req, res) => {\n      const ip = ptcgClientIp(req);\n      if (!mrRateLimitCheck(ip)) {\n",
    "\n    app.post('/api/match-result', async (req, res) => {\n      const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();\n      if (!mrRateLimitCheck(ip)) {\n"
   ],
   [
    "\n        // >>> PTCG-MATCH-EMAIL-ENRICH-START (守衛會抽出實跑)\n        let _mrRoomOk = false;\n        // 線上紀錄的 Email 取自房間座位，查不到時保留 null。上報及終局核實共用既有房間查詢。\n",
    "\n        // >>> PTCG-MATCH-EMAIL-ENRICH-START (守衛會抽出實跑)\n        // 線上紀錄的 Email 取自房間座位，查不到時保留 null。上報及終局核實共用既有房間查詢。\n"
   ],
   [
    "\n            );\n            // ⭐v2.37 說是線上對戰，但沒有這間房 ⇒ 紀錄照收，標成未核實，不算進公開統計（查詢失敗會跳到 catch，不標）\n            //   （沒有房號的線上紀錄＝錦標賽，本來就不在公開統計裡，不標）\n            if (doc.mode === 'online' && !_rm) doc.unverified = true;\n            _mrRoomOk = !!(_rm && _rm.gameState && _rm.gameState.id === doc._id);   // 房間裡正是這一場 ⇒ 可以清掉別人先送的未核實標記\n            if (typeof _rkCand !== 'undefined' && _rkCand) _rkRoomSeen = _rm || null;   // ⭐v1.95 積分賽候選：留下這次讀到的房間給下面核對\n",
    "\n            );\n            if (typeof _rkCand !== 'undefined' && _rkCand) _rkRoomSeen = _rm || null;   // ⭐v1.95 積分賽候選：留下這次讀到的房間給下面核對\n"
   ],
   [
    "\n        }\n        if (_mrRoomOk) write.$unset = { unverified: '' };   // ⭐v2.37 有人搶先用假房號送過同一場 ⇒ 拿掉那個標記；沒有標記時這是空動作\n        // >>> v193-ranked-record-mark-write\n",
    "\n        }\n        // >>> v193-ranked-record-mark-write\n"
   ],
   [
    "\n      // 可選 mode filter（線上 only / 本機 only）\n      const matchStage = { unverified: { $ne: true } };   // ⭐v2.37\n      if (req.query.mode === 'online') matchStage.roomCode = { $type: 'string' };\n",
    "\n      // 可選 mode filter（線上 only / 本機 only）\n      const matchStage = {};\n      if (req.query.mode === 'online') matchStage.roomCode = { $type: 'string' };\n"
   ],
   [
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const baseMatch = { unverified: { $ne: true } };   // ⭐v2.37\n      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };\n",
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const baseMatch = {};\n      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };\n"
   ],
   [
    "\n      // v0.91：離開場改由中央 helper 判定（finalTurn<=2 排除、>=3 納入），不再整類排除\n      const _cf = buildCasualCleanFilter({});\n      Object.assign(baseMatch, { $or: _cf.$or, unverified: _cf.unverified });\n      baseMatch.$and = [casualNoShowExcludeClause()];   // v161-noshow-cards：第一回合沒進場不算（站長 2026-10-11「3 一起排出」）\n",
    "\n      // v0.91：離開場改由中央 helper 判定（finalTurn<=2 排除、>=3 納入），不再整類排除\n      Object.assign(baseMatch, { $or: buildCasualCleanFilter({}).$or });\n      baseMatch.$and = [casualNoShowExcludeClause()];   // v161-noshow-cards：第一回合沒進場不算（站長 2026-10-11「3 一起排出」）\n"
   ],
   [
    "\n      if (idSet.length === 0) return res.status(400).json({ error: 'ids 必填（逗號分隔 cardId）' });\n      const baseMatch = { unverified: { $ne: true } };   // ⭐v2.37\n      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };\n",
    "\n      if (idSet.length === 0) return res.status(400).json({ error: 'ids 必填（逗號分隔 cardId）' });\n      const baseMatch = {};\n      if (req.query.mode === 'online') baseMatch.roomCode = { $type: 'string' };\n"
   ],
   [
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const ip = ptcgClientIp(req);\n      if (!dsRateLimitCheck(ip)) return res.status(429).json({ error: '請求過於頻繁（每分鐘最多 30 次）' });\n",
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();\n      if (!dsRateLimitCheck(ip)) return res.status(429).json({ error: '請求過於頻繁（每分鐘最多 30 次）' });\n"
   ],
   [
    "\n// User-Agent: 偽裝正常瀏覽器\n// >>> v237-shared-helpers\n// ⭐server v2.37（v6.773）整份補丁共用的小工具（最上層的函式，哪一段都叫得到；全部只碰記憶體）。\n/** 玩家真正的 IP。x-forwarded-for 的第一段玩家可以自己填，cf-connecting-ip 由 Cloudflare 覆寫 ⇒ 優先用它（與公布欄 dpIp 同一個判準）。 */\nfunction ptcgClientIp(req) {\n  const h = (req && req.headers) || {};\n  if (h['cf-connecting-ip']) return String(h['cf-connecting-ip']).trim();\n  return String(h['x-forwarded-for'] || (req && req.ip) || '').split(',')[0].trim() || 'unknown';\n}\n/** 記憶體表的上限：超過 max 才整理，先刪過期的，還是太多才從最舊的刪到八成。isOld(value) 回 true＝過期。 */\nfunction ptcgCapMap(map, max, isOld) {\n  if (map.size <= max) return;\n  for (const [k, v] of map) if (isOld(v)) map.delete(k);\n  if (map.size <= max) return;\n  const keep = Math.floor(max * 0.8);\n  for (const k of map.keys()) { if (map.size <= keep) break; map.delete(k); }\n}\n/** 限流表的一格是時間陣列：最後一次在 windowMs 之前＝過期。 */\nfunction ptcgCapRateMap(map, windowMs) {\n  const now = Date.now();\n  ptcgCapMap(map, 5000, (v) => !v.length || now - v[v.length - 1] > windowMs);\n}\n/** 卡頓線索：最近的請求與背景工作各留一小圈，平常只是寫進固定長度的陣列；真的卡住才組成文字。 */\nconst _ptTrace = { req: new Array(32), reqN: 0, bg: new Array(8), bgN: 0 };\nfunction ptcgTraceReq(method, url) { _ptTrace.req[_ptTrace.reqN++ & 31] = [Date.now(), method, url]; }\nfunction ptcgTraceBg(name) { _ptTrace.bg[_ptTrace.bgN++ & 7] = [Date.now(), name]; }\n/** 路徑只留全小寫英文的段落，其他（房號、代號、帳號、信箱）一律寫成 :id；問號後面整段不要。 */\nfunction ptcgTracePath(url) {\n  return String(url || '').split('?')[0].split('/').map((s) => (s === '' || /^[a-z][a-z-]{0,31}$/.test(s) ? s : ':id')).join('/').slice(0, 120);\n}\nfunction ptcgTraceText(now) {\n  const last = (ring, n, k) => { const out = []; for (let i = 1; i <= k && i <= n && i <= ring.length; i++) out.push(ring[(n - i) & (ring.length - 1)]); return out; };\n  const rq = last(_ptTrace.req, _ptTrace.reqN, 5).map((x) => x[1] + ' ' + ptcgTracePath(x[2]) + ' -' + (now - x[0]) + 'ms');\n  const bg = last(_ptTrace.bg, _ptTrace.bgN, 3).map((x) => x[1] + ' -' + (now - x[0]) + 'ms');\n  return ' 最近請求[' + rq.join(', ') + '] 背景[' + bg.join(', ') + ']';\n}\n// <<< v237-shared-helpers\n(function registerTwDeckImport() {\n",
    "\n// User-Agent: 偽裝正常瀏覽器\n(function registerTwDeckImport() {\n"
   ],
   [
    "\n    rateBuckets.set(ip, arr);\n    ptcgCapRateMap(rateBuckets, RATE_WINDOW);\n    return true;\n",
    "\n    rateBuckets.set(ip, arr);\n    return true;\n"
   ],
   [
    "\n    // Rate-limit\n    const ip = ptcgClientIp(req);\n    if (!rateLimitCheck(ip)) {\n",
    "\n    // Rate-limit\n    const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();\n    if (!rateLimitCheck(ip)) {\n"
   ],
   [
    "\n      deckCache.set(code, { entries, fetchedAt: Date.now() });\n      ptcgCapMap(deckCache, 500, (v) => Date.now() - v.fetchedAt > DECK_CACHE_TTL);\n      const totalCards = entries.reduce((s, e) => s + e.count, 0);\n",
    "\n      deckCache.set(code, { entries, fetchedAt: Date.now() });\n      const totalCards = entries.reduce((s, e) => s + e.count, 0);\n"
   ],
   [
    "\n    exportRateBuckets.set(ip, arr);\n    ptcgCapRateMap(exportRateBuckets, RATE_HR_WINDOW);\n    return { ok: true };\n",
    "\n    exportRateBuckets.set(ip, arr);\n    return { ok: true };\n"
   ],
   [
    "\n  app.post('/api/encode-tw-deck', async (req, res) => {\n    const ip = ptcgClientIp(req);\n    const rateRes = rateLimitExport(ip);\n",
    "\n  app.post('/api/encode-tw-deck', async (req, res) => {\n    const ip = (req.headers['x-forwarded-for'] || req.ip || 'unknown').toString().split(',')[0].trim();\n    const rateRes = rateLimitExport(ip);\n"
   ],
   [
    "\n      console.log('[casual-idle] v1.1 已啟動：休閒房盤面無進度逾房主設定（60~300 秒）自動判負，每 30 秒掃一次');\n      setTimeout(() => { sweepCasualIdle(); setInterval(() => { ptcgTraceBg('casual-idle'); sweepCasualIdle(); }, TICK_MS); }, 20 * 1000);\n    })();\n",
    "\n      console.log('[casual-idle] v1.1 已啟動：休閒房盤面無進度逾房主設定（60~300 秒）自動判負，每 30 秒掃一次');\n      setTimeout(() => { sweepCasualIdle(); setInterval(sweepCasualIdle, TICK_MS); }, 20 * 1000);\n    })();\n"
   ],
   [
    "\n    // <<< PTCG-DELTA-PUT-BLOCK-END\n\n    // >>> v237-trace-mw\n    // ⭐v2.37 卡頓線索：每個請求只多一次陣列寫入（沒有 I/O、沒有等待）。搬到最前面（框架自己的兩層之後），被其他中介層直接回應的聊天、大廳請求也看得到。\n    try {\n      const _trMw = function _ptcgTraceMw(req, _res, next) { ptcgTraceReq(req.method, req.url); next(); };\n      app.use(_trMw);\n      const st = (app._router && app._router.stack) || (app.router && app.router.stack) || [];\n      const mi = st.map((l) => l && l.handle).lastIndexOf(_trMw), fr = st.findIndex((l) => l && l.name !== 'query' && l.name !== 'expressInit'), ok = mi > 0 && fr >= 0 && fr < mi;\n      if (ok) st.splice(fr, 0, st.splice(mi, 1)[0]);\n      console.log('[trace] request ring (v2.37) hoisted=' + ok);\n    } catch (e) { console.warn('[trace] 啟用失敗,略過(不影響服務):', e && e.message); }\n    // <<< v237-trace-mw\n\n",
    "\n    // <<< PTCG-DELTA-PUT-BLOCK-END\n\n"
   ],
   [
    "\n    const _rsBuf = new Map();   // matchId → { eventId, ap, lastAt, steps: [] }\n    const _rsJobs = new Set();   // 正在壓縮或寫入的回放包\n    let _rsLastSweep = 0;\n",
    "\n    const _rsBuf = new Map();   // matchId → { eventId, ap, lastAt, steps: [] }\n    let _rsLastSweep = 0;\n"
   ],
   [
    "\n      if (b.ended) _rsBuf.delete(matchId);\n      ptcgTraceBg('replay-flush');\n      let text;\n      try { text = JSON.stringify(steps); } catch (_e) { return Promise.resolve(); }\n      const _job = _rsGzip(text).then((gz) => TREPSTEP.insertOne({\n        _id: matchId + '_s' + steps[0].ver,\n",
    "\n      if (b.ended) _rsBuf.delete(matchId);\n      let text;\n      try { text = JSON.stringify(steps); } catch (_e) { return Promise.resolve(); }\n      return _rsGzip(text).then((gz) => TREPSTEP.insertOne({\n        _id: matchId + '_s' + steps[0].ver,\n"
   ],
   [
    "\n        at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,\n      })).catch(() => { /* 重複 _id／寫入失敗：回放端退回半回合格 */ }).then(() => { _rsJobs.delete(_job); });\n      _rsJobs.add(_job);   // ⭐v2.37 寫到一半的也要等（見 ptcgFlushAndExit）\n      return _job;\n    }\n",
    "\n        at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,\n      })).catch(() => { /* 重複 _id／寫入失敗：回放端退回半回合格 */ });\n    }\n"
   ],
   [
    "\n    }\n    // >>> v237-shutdown-and-alert\n    // ⭐v2.37（v6.773）重啟前把記憶體裡還沒寫出的回放寫完再退出。最多等 1.2 秒（pm2 預設 1.6 秒後強制結束）；沒有東西要寫就立刻退出。\n    //   這段時間照常服務，不拒絕連線。第二次收到訊號 ⇒ 直接退出。\n    let _ptClosing = false;\n    function ptcgFlushAndExit() {\n      if (_ptClosing) return process.exit(0);\n      _ptClosing = true;\n      const ids = [..._rsBuf].filter(([, b]) => b && b.steps.length).map(([id]) => id);\n      for (const id of ids) { _rsBuf.get(id).ended = true; tReplayStepsFlush(id); }\n      if (!_rsJobs.size) return process.exit(0);\n      setTimeout(() => process.exit(0), 1200);\n      Promise.allSettled([..._rsJobs]).then(() => process.exit(0));\n    }\n    process.on('SIGINT', ptcgFlushAndExit); process.on('SIGTERM', ptcgFlushAndExit);\n    // ⭐v2.37 主機自己發現異常就推播給管理員：1 分鐘內卡住超過 1 秒兩次、硬碟剩不到 15%。同一種 1 小時最多一次。\n    //   平常只有每小時看一次硬碟剩多少；帳號只在真的要通知時才查。\n    const _ptAlertAt = {};\n    let _ptLagAt = 0;\n    async function ptcgAdminAlert(kind, title, body) {\n      const now = Date.now();\n      if (process.uptime() < 120 || now - (_ptAlertAt[kind] || 0) < 3600000) return false;   // 剛開機兩分鐘內的卡頓是載入造成的，不通知\n      _ptAlertAt[kind] = now;\n      try {\n        const emails = (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean).slice(0, 10);\n        const uids = [];\n        for (const e of emails) { try { uids.push((await TADMIN.auth().getUserByEmail(e)).uid); } catch (_e) { /* 沒註冊的略過 */ } }\n        if (!uids.length) throw new Error('查不到管理員帳號');\n        await sendPushToUids(uids, { title, body, tag: 'ptcg-ops-' + kind });\n      } catch (e) { _ptAlertAt[kind] = now - 3000000; console.warn('[ops-alert] 推播失敗，10 分鐘後可再試:', e && e.message); }\n      return true;\n    }\n    if (app.locals) app.locals._ptLagAlert = (now, lag) => {\n      if (now - _ptLagAt < 60000) void ptcgAdminAlert('lag', '主機連續卡頓', '1 分鐘內卡住兩次，這次約 ' + (lag / 1000).toFixed(1) + ' 秒');\n      _ptLagAt = now;\n    };\n    async function ptcgDiskCheck() {\n      try {\n        const s = await (await import('node:fs/promises')).statfs('/');\n        const pct = Math.floor(s.bavail / s.blocks * 100);\n        if (pct < 15) void ptcgAdminAlert('disk', '主機硬碟快滿了', '剩下約 ' + pct + '%');\n      } catch (_e) { /* 查不到就算了 */ }\n    }\n    { const _t1 = setTimeout(ptcgDiskCheck, 180000), _t2 = setInterval(ptcgDiskCheck, 3600000); if (_t1.unref) _t1.unref(); if (_t2.unref) _t2.unref(); }\n    // <<< v237-shutdown-and-alert\n    /** Mongo 讀回來的二進位（bson Binary／Uint8Array／Buffer）→ Buffer。\n",
    "\n    }\n    /** Mongo 讀回來的二進位（bson Binary／Uint8Array／Buffer）→ Buffer。\n"
   ],
   [
    "\n      const id = String(cid || '').replace(/[^a-zA-Z0-9_-]/g, '');\n      if (!id) return 'https://www.ptcg-tw-sim.com/og-image.png';\n      const card = TPOOL.get(id);\n      return card && /^https:\\/\\//.test(String(card.imageUrl || '')) ? String(card.imageUrl) : 'https://www.ptcg-tw-sim.com/og-image.png';\n    };\n",
    "\n      const id = String(cid || '').replace(/[^a-zA-Z0-9_-]/g, '');\n      if (!id) return 'https://www.ptcg-tw-sim.com/og-banner.jpg';\n      const card = TPOOL.get(id);\n      return card && /^https:\\/\\//.test(String(card.imageUrl || '')) ? String(card.imageUrl) : 'https://www.ptcg-tw-sim.com/og-banner.jpg';\n    };\n"
   ],
   [
    "\n          const dStr = new Date(ts).toISOString().slice(0, 10);\n          const locShare = `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(pid)}`;\n          urls.push(`  <url><loc>${_seoXmlEsc(locShare)}</loc><lastmod>${dStr}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);\n",
    "\n          const dStr = new Date(ts).toISOString().slice(0, 10);\n          const locPost = `https://www.ptcg-tw-sim.com/deck-posts?post=${encodeURIComponent(pid)}`;\n          const locShare = `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(pid)}`;\n          urls.push(`  <url><loc>${_seoXmlEsc(locPost)}</loc><lastmod>${dStr}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);\n          urls.push(`  <url><loc>${_seoXmlEsc(locShare)}</loc><lastmod>${dStr}</lastmod><changefreq>weekly</changefreq><priority>0.7</priority></url>`);\n"
   ],
   [
    "\n          author: { '@type': 'Person', name: String(p.authorName || '玩家') },\n          mainEntityOfPage: shareUrl,\n        }).replace(/</g, '\\\\u003c');\n",
    "\n          author: { '@type': 'Person', name: String(p.authorName || '玩家') },\n          mainEntityOfPage: targetUrl,\n        }).replace(/</g, '\\\\u003c');\n"
   ],
   [
    "\n  <meta name=\"description\" content=\"${_seoHtmlEsc(desc)}\" />\n  <link rel=\"canonical\" href=\"${_seoHtmlEsc(shareUrl)}\" />\n  <meta property=\"og:type\" content=\"article\" />\n",
    "\n  <meta name=\"description\" content=\"${_seoHtmlEsc(desc)}\" />\n  <link rel=\"canonical\" href=\"${_seoHtmlEsc(targetUrl)}\" />\n  <meta property=\"og:type\" content=\"article\" />\n"
   ],
   [
    "\n    const _seoLoadMeta = _seoSingleFlight(async () => {\n        ptcgTraceBg('meta-stats');\n        const now = Date.now();\n",
    "\n    const _seoLoadMeta = _seoSingleFlight(async () => {\n        const now = Date.now();\n"
   ],
   [
    "\n    }\n    const _crashWin = { at: 0, n: 0 };\n    app.post('/api/tournament/clientdiag', async (req, res) => {\n",
    "\n    }\n    app.post('/api/tournament/clientdiag', async (req, res) => {\n"
   ],
   [
    "\n        const uid = _id.uid, now = Date.now();\n        const _crash = String((req.body && req.body.reason) || '') === 'client-crash';\n        if (_crash && !_id.verified) return res.json({ ok: false });   // ⭐v2.37 當機回報只收登入會員\n        const _thKey = uid + '|' + String((req.body && req.body.reason) || '');   // v6.160 per-(uid,reason)\n",
    "\n        const uid = _id.uid, now = Date.now();\n        const _thKey = uid + '|' + String((req.body && req.body.reason) || '');   // v6.160 per-(uid,reason)\n"
   ],
   [
    "\n        if (_cdiagThrottle.size > 2000) { const k = _cdiagThrottle.keys().next().value; _cdiagThrottle.delete(k); }  // 防 map 無限長大\n        // ⭐v2.37 當機回報全站每分鐘最多收 20 筆（新版有大問題時會同時湧入），超過就不寫\n        if (_crash) {\n          if (now - _crashWin.at >= 60000) { _crashWin.at = now; _crashWin.n = 0; }\n          if (++_crashWin.n > 20) return res.json({ ok: true, throttled: true });\n        }\n        const _p = _cdiagPack(req.body);   // v6.184：8KB cap，且把「有沒有被切／原本多長」一起存下來\n",
    "\n        if (_cdiagThrottle.size > 2000) { const k = _cdiagThrottle.keys().next().value; _cdiagThrottle.delete(k); }  // 防 map 無限長大\n        const _p = _cdiagPack(req.body);   // v6.184：8KB cap，且把「有沒有被切／原本多長」一起存下來\n"
   ],
   [
    "\n        await TEVENTS.insertOne(ev);\n        seasonRankInvalidate();   // ⭐v2.37 社群賽主辦次數\n        // ⭐v6.276：發起者自動報名同樣可附 deckId（純 additive；規則同 /register）。\n",
    "\n        await TEVENTS.insertOne(ev);\n        // ⭐v6.276：發起者自動報名同樣可附 deckId（純 additive；規則同 /register）。\n"
   ],
   [
    "\n        await TEVENTS.deleteOne({ _id: ev._id });\n        seasonRankInvalidate();   // ⭐v2.37 社群賽主辦次數\n        res.json({ ok: true }); // 註：tournamentArchives 永久歸檔不刪\n",
    "\n        await TEVENTS.deleteOne({ _id: ev._id });\n        res.json({ ok: true }); // 註：tournamentArchives 永久歸檔不刪\n"
   ],
   [
    "\n    }\n    // ⭐v2.37 只取 _aggregateArchives／_detectCutPlacements 真的用到的欄位；每批 50 場 ⇒ 批與批之間等資料庫時會讓出事件迴圈，不會一口氣解開整季。\n    //   ⚠ 上面兩支要多讀一個欄位時，這裡一定要一起加（守衛 test-v6773 用新舊兩版同一份資料比對輸出）。\n    const SEASON_ARCHIVE_OPTS = { batchSize: 50, projection: {\n      eventId:1, eventName:1, format:1, communityEvent:1, championUid:1, startedAt:1, createdAt:1, finishedAt:1,\n      'players.uid':1, 'players.email':1, 'players.name':1,\n      'matches.round':1, 'matches.bye':1, 'matches.p1uid':1, 'matches.p2uid':1, 'matches.winnerUid':1, 'matches.status':1,\n    } };\n    const SEASON_RANK_TTL_MS = 30 * 60 * 1000;   // ⭐v2.37 60 秒 → 30 分：賽事歸檔、刪除歸檔、換季、建立或刪除社群賽都會立刻作廢，不必靠時間到\n    async function seasonArchivesFor(startAt,endAt) {\n      const query = TENG.seasonArchiveQuery(startAt,endAt);\n      const options = SEASON_ARCHIVE_OPTS;\n      if (startAt===0 || !query.$or) return TARCHIVE.find(query,options).toArray();\n",
    "\n    }\n    async function seasonArchivesFor(startAt,endAt) {\n      const query = TENG.seasonArchiveQuery(startAt,endAt);\n      const options = {projection:{'players.deckEntries':0}};\n      if (startAt===0 || !query.$or) return TARCHIVE.find(query,options).toArray();\n"
   ],
   [
    "\n        const cached = seasonRankCache.get(key);\n        if (cached && Date.now()-cached.at < SEASON_RANK_TTL_MS) return res.json(_lbSliceResult(cached.data,_limit));\n        if (seasonRankFlight.has(key)) return res.json(_lbSliceResult(await seasonRankFlight.get(key),_limit));\n",
    "\n        const cached = seasonRankCache.get(key);\n        if (cached && Date.now()-cached.at < 60000) return res.json(_lbSliceResult(cached.data,_limit));\n        if (seasonRankFlight.has(key)) return res.json(_lbSliceResult(await seasonRankFlight.get(key),_limit));\n"
   ],
   [
    "\n        const compute = async () => {\n        ptcgTraceBg('season-rank');\n        await ensureSeasonIndexes();\n",
    "\n        const compute = async () => {\n        await ensureSeasonIndexes();\n"
   ],
   [
    "\n        const topN = (key, atKey) => all.filter((x) => x[key] > 0).sort((a, b) => (b[key] - a[key]) || ((b[atKey] || 0) - (a[atKey] || 0))).slice(0, _LB_MAX).map((x) => ({ displayName: x.displayName || '（未命名）', count: x[key] }));\n        const commEvents = await TEVENTS.find(TENG.seasonHostQuery(window.season.startAt, window.endAt), { projection: { createdBy: 1, proposerName: 1, createdAt: 1 } }).toArray();\n        const hostMap = new Map();\n",
    "\n        const topN = (key, atKey) => all.filter((x) => x[key] > 0).sort((a, b) => (b[key] - a[key]) || ((b[atKey] || 0) - (a[atKey] || 0))).slice(0, _LB_MAX).map((x) => ({ displayName: x.displayName || '（未命名）', count: x[key] }));\n        const commEvents = await TEVENTS.find(TENG.seasonHostQuery(window.season.startAt, window.endAt)).toArray();\n        const hostMap = new Map();\n"
   ],
   [
    "\n        if (!id.email) return res.status(403).json({ error: '需要 email 帳號才能查看個人戰績' });\n        const archives = await TARCHIVE.find({ 'players.email': id.email }, SEASON_ARCHIVE_OPTS).toArray();\n        const s = _aggregateArchives(archives).get(id.email);\n",
    "\n        if (!id.email) return res.status(403).json({ error: '需要 email 帳號才能查看個人戰績' });\n        const archives = await TARCHIVE.find({ 'players.email': id.email }, { projection: { 'players.deckEntries': 0 } }).toArray();\n        const s = _aggregateArchives(archives).get(id.email);\n"
   ],
   [
    "\n    let _lastStaleMatchSweepAt = 0;\n    let _staleSweepFullAt = 0;   // ⭐v2.37 開機後第一次與之後每天一次掃全部，其他時候只看最近 3 天建立／開賽／截止報名的賽事；都只取編號\n    async function sweepFinishedEventLeftoverMatches() {\n      ptcgTraceBg('stale-sweep');\n      const _since = Date.now() - 3 * 86400000;\n      const _full = Date.now() - _staleSweepFullAt > 86400000;\n      const finished = await TEVENTS.find(!_full\n        ? { status: 'finished', $or: [{ createdAt: { $gte: _since } }, { startedAt: { $gte: _since } }, { registrationCloseAt: { $gte: _since } }] }\n        : { status: 'finished' }, { projection: { _id: 1 } }).toArray();\n      if (!finished.length) return;\n",
    "\n    let _lastStaleMatchSweepAt = 0;\n    async function sweepFinishedEventLeftoverMatches() {\n      const finished = await TEVENTS.find({ status: 'finished' }).toArray();\n      if (!finished.length) return;\n"
   ],
   [
    "\n      const r = await TMATCH.deleteMany({ eventId: { $in: ids }, status: { $ne: 'done' } });\n      if (_full) _staleSweepFullAt = Date.now();\n      if (r.deletedCount) console.log('[stale-match-sweep] 清掉已結束賽事殘留的未完成對戰 ' + r.deletedCount + ' 筆');\n",
    "\n      const r = await TMATCH.deleteMany({ eventId: { $in: ids }, status: { $ne: 'done' } });\n      if (r.deletedCount) console.log('[stale-match-sweep] 清掉已結束賽事殘留的未完成對戰 ' + r.deletedCount + ' 筆');\n"
   ],
   [
    "\n    async function tournamentSchedulerTick() {\n      ptcgTraceBg('scheduler');\n      try {\n",
    "\n    async function tournamentSchedulerTick() {\n      try {\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n  //   有新訊息時伺服器仍回「全量最新 100 則」(格式與舊版逐字一致)⇒ 合併/顯示邏輯零改動。\n  //   ⚠ 輪詢節奏：有人說話的 60 秒內 1.5s，安靜之後 4s（v6.773，見下方 _quiet）。\n  //   ⚠ 第一發不帶 since(lastTs=0)⇒ 進房仍載入完整聊天記錄;舊 client 不帶 since 時\n",
  "pairs": [
   [
    "\n  //   有新訊息時伺服器仍回「全量最新 100 則」(格式與舊版逐字一致)⇒ 合併/顯示邏輯零改動。\n  //   ⚠ 輪詢節奏：有人說話的 60 秒內 1.5s，安靜之後 4s（v6.773，見下方 _quiet）。\n  //   ⚠ 第一發不帶 since(lastTs=0)⇒ 進房仍載入完整聊天記錄;舊 client 不帶 since 時\n",
    "\n  //   有新訊息時伺服器仍回「全量最新 100 則」(格式與舊版逐字一致)⇒ 合併/顯示邏輯零改動。\n  //   ⚠ 輪詢節奏維持 1.5s 不變——這一版砍的是回應體積,不是即時性。\n  //   ⚠ 第一發不帶 since(lastTs=0)⇒ 進房仍載入完整聊天記錄;舊 client 不帶 since 時\n"
   ],
   [
    "\n  let _inFlight = false;   // ⭐v6.467 見 v6467-hidden-poll\n  // ⭐v6.773 聊天佔對戰請求約三分之一，但多數時間沒人說話 ⇒ 安靜滿 60 秒改 4 秒問一次；\n  //   收到新訊息、自己送出、打開聊天視窗（後兩者由頁面發 ptcg:chat-active）⇒ 立刻回到 1.5 秒。盤面輪詢完全不受影響。\n  let _activeAt = Date.now();\n  const _quiet = (): boolean => Date.now() - _activeAt >= 60000;\n  // >>> v6467-hidden-poll-chat\n",
    "\n  let _inFlight = false;   // ⭐v6.467 見 v6467-hidden-poll\n  // >>> v6467-hidden-poll-chat\n"
   ],
   [
    "\n      if (messages !== null) {\n        for (const m of messages) { if (m.createdAt > lastTs) { lastTs = m.createdAt; _activeAt = Date.now(); } }\n        const msgs: ChatMessage[] = messages.map((m) => ({\n",
    "\n      if (messages !== null) {\n        for (const m of messages) { if (m.createdAt > lastTs) lastTs = m.createdAt; }\n        const msgs: ChatMessage[] = messages.map((m) => ({\n"
   ],
   [
    "\n    _inFlight = false;\n    if (alive) timer = setTimeout(tick, _hidden() ? 5000 : _quiet() ? 4000 : 1500);\n  };\n  tick();\n  const _pokeNow = () => {\n    if (!alive || _inFlight || !timer) return;\n    clearTimeout(timer); timer = null; void tick();\n  };\n  const _offVis = _onVisible(_pokeNow);\n  const _onActive = () => { const q = _quiet(); _activeAt = Date.now(); if (q) _pokeNow(); };\n  const _win = typeof window !== 'undefined' && typeof window.addEventListener === 'function' ? window : null;\n  _win?.addEventListener('ptcg:chat-active', _onActive);\n  return () => {\n",
    "\n    _inFlight = false;\n    if (alive) timer = setTimeout(tick, _hidden() ? 5000 : 1500);\n  };\n  tick();\n  const _offVis = _onVisible(() => {\n    if (!alive || _inFlight || !timer) return;\n    clearTimeout(timer); timer = null; void tick();\n  });\n  return () => {\n"
   ],
   [
    "\n    _offVis();\n    _win?.removeEventListener('ptcg:chat-active', _onActive);\n    if (timer) clearTimeout(timer);\n",
    "\n    _offVis();\n    if (timer) clearTimeout(timer);\n"
   ]
  ]
 },
 "src/lib/server/cardIndex.ts": {
  "marker": "\n\n// ⭐ v6.773：單卡頁互連與卡包目錄（/card/sets/）。全部在建置期算好寫進靜態頁 ⇒ 執行期零請求、零計算。\nexport interface CardLink { id: string; name: string; no: string }\nexport interface CardLinks { same: CardLink[]; from: CardLink[]; to: CardLink[]; prev: CardLink | null; next: CardLink | null }\nconst SAME_MAX = 12;   // 同名卡最多列幾張（基本能量有幾十種印刷，全列只會讓每一頁變大）\nconst toLink = (c: Card): CardLink => ({ id: String(c.id), name: c.name, no: `${c.setCode} ${c.collectorNumber}` });\nlet _idx: { bySet: Map<string, Card[]>; byName: Map<string, Card[]>; evolvesTo: Map<string, Card[]> } | null = null;\nfunction linkIndex() {\n  if (_idx) return _idx;\n  const bySet = new Map<string, Card[]>(), byName = new Map<string, Card[]>(), evolvesTo = new Map<string, Card[]>();\n  const add = (m: Map<string, Card[]>, k: string, c: Card) => { const a = m.get(k); if (a) a.push(c); else m.set(k, [c]); };\n  for (const id of getStdCardIds()) {\n    const c = getCardMap().get(id)!;\n    add(bySet, String(c.setCode), c);\n    add(byName, c.name, c);\n    if (c.evolvesFrom) add(evolvesTo, c.evolvesFrom, c);\n  }\n  const no = (c: Card) => { const n = parseInt(String(c.collectorNumber), 10); return Number.isFinite(n) ? n : 1e9; };\n  for (const a of bySet.values()) a.sort((x, y) => no(x) - no(y) || String(x.id).localeCompare(String(y.id), 'en', { numeric: true }));\n  _idx = { bySet, byName, evolvesTo };\n  return _idx;\n}\n/** 每個卡名只留一張（最後一張＝較新的印刷），進化線才不會同一隻列好幾次。 */\nconst onePerName = (cs: Card[]): CardLink[] => [...new Map(cs.map((c) => [c.name, c])).values()].map(toLink);\nexport function getCardLinks(card: Card): CardLinks {\n  const { bySet, byName, evolvesTo } = linkIndex();\n  const set = bySet.get(String(card.setCode)) ?? [];\n  const i = set.findIndex((c) => String(c.id) === String(card.id));\n  return {\n    // 同一個收集編號的不同閃法只列一張（畫面上看起來會是重複的連結）\n    same: [...new Map((byName.get(card.name) ?? []).filter((c) => String(c.id) !== String(card.id) && toLink(c).no !== toLink(card).no).map((c) => [toLink(c).no, toLink(c)])).values()].slice(-SAME_MAX).reverse(),\n    from: card.evolvesFrom ? onePerName(byName.get(card.evolvesFrom) ?? []) : [],\n    to: onePerName(evolvesTo.get(card.name) ?? []),\n    prev: i > 0 ? toLink(set[i - 1]) : null,\n    next: i >= 0 && i < set.length - 1 ? toLink(set[i + 1]) : null,\n  };\n}\n/** 卡包目錄：新的在前；沒有發售日的特典卡排最後。只列「真的有單卡頁」的卡包。 */\nexport function getDirectorySets(): SetLite[] {\n  return [...linkIndex().bySet.keys()].map((code) => getSetSummary(code)).filter((s): s is SetLite => !!s)\n    .sort((a, b) => String(b.releaseDate ?? '').localeCompare(String(a.releaseDate ?? '')) || a.code.localeCompare(b.code));\n}\nexport function getDirectoryCards(code: string): CardLink[] { return (linkIndex().bySet.get(code) ?? []).map(toLink); }\n",
  "pairs": [
   [
    "\n\n// ⭐ v6.773：單卡頁互連與卡包目錄（/card/sets/）。全部在建置期算好寫進靜態頁 ⇒ 執行期零請求、零計算。\nexport interface CardLink { id: string; name: string; no: string }\nexport interface CardLinks { same: CardLink[]; from: CardLink[]; to: CardLink[]; prev: CardLink | null; next: CardLink | null }\nconst SAME_MAX = 12;   // 同名卡最多列幾張（基本能量有幾十種印刷，全列只會讓每一頁變大）\nconst toLink = (c: Card): CardLink => ({ id: String(c.id), name: c.name, no: `${c.setCode} ${c.collectorNumber}` });\nlet _idx: { bySet: Map<string, Card[]>; byName: Map<string, Card[]>; evolvesTo: Map<string, Card[]> } | null = null;\nfunction linkIndex() {\n  if (_idx) return _idx;\n  const bySet = new Map<string, Card[]>(), byName = new Map<string, Card[]>(), evolvesTo = new Map<string, Card[]>();\n  const add = (m: Map<string, Card[]>, k: string, c: Card) => { const a = m.get(k); if (a) a.push(c); else m.set(k, [c]); };\n  for (const id of getStdCardIds()) {\n    const c = getCardMap().get(id)!;\n    add(bySet, String(c.setCode), c);\n    add(byName, c.name, c);\n    if (c.evolvesFrom) add(evolvesTo, c.evolvesFrom, c);\n  }\n  const no = (c: Card) => { const n = parseInt(String(c.collectorNumber), 10); return Number.isFinite(n) ? n : 1e9; };\n  for (const a of bySet.values()) a.sort((x, y) => no(x) - no(y) || String(x.id).localeCompare(String(y.id), 'en', { numeric: true }));\n  _idx = { bySet, byName, evolvesTo };\n  return _idx;\n}\n/** 每個卡名只留一張（最後一張＝較新的印刷），進化線才不會同一隻列好幾次。 */\nconst onePerName = (cs: Card[]): CardLink[] => [...new Map(cs.map((c) => [c.name, c])).values()].map(toLink);\nexport function getCardLinks(card: Card): CardLinks {\n  const { bySet, byName, evolvesTo } = linkIndex();\n  const set = bySet.get(String(card.setCode)) ?? [];\n  const i = set.findIndex((c) => String(c.id) === String(card.id));\n  return {\n    // 同一個收集編號的不同閃法只列一張（畫面上看起來會是重複的連結）\n    same: [...new Map((byName.get(card.name) ?? []).filter((c) => String(c.id) !== String(card.id) && toLink(c).no !== toLink(card).no).map((c) => [toLink(c).no, toLink(c)])).values()].slice(-SAME_MAX).reverse(),\n    from: card.evolvesFrom ? onePerName(byName.get(card.evolvesFrom) ?? []) : [],\n    to: onePerName(evolvesTo.get(card.name) ?? []),\n    prev: i > 0 ? toLink(set[i - 1]) : null,\n    next: i >= 0 && i < set.length - 1 ? toLink(set[i + 1]) : null,\n  };\n}\n/** 卡包目錄：新的在前；沒有發售日的特典卡排最後。只列「真的有單卡頁」的卡包。 */\nexport function getDirectorySets(): SetLite[] {\n  return [...linkIndex().bySet.keys()].map((code) => getSetSummary(code)).filter((s): s is SetLite => !!s)\n    .sort((a, b) => String(b.releaseDate ?? '').localeCompare(String(a.releaseDate ?? '')) || a.code.localeCompare(b.code));\n}\nexport function getDirectoryCards(code: string): CardLink[] { return (linkIndex().bySet.get(code) ?? []).map(toLink); }\n",
    "\n"
   ]
  ]
 },
 "src/lib/site-theme.ts": {
  "marker": "\n// ⭐v6.477：對戰大廳、錦標賽大廳、好友頁也接上（牌桌畫面另由 data-battle-view 排除，牌桌樣式不動）\nexport const THEMED_ROUTES: readonly RegExp[] = [/^\\/$/, /^\\/cards$/, /^\\/card\\/[^/]+$/, /^\\/card\\/sets\\/[^/]+$/, /^\\/decks$/, /^\\/deck-posts$/, /^\\/game$/, /^\\/tournament$/, /^\\/friends$/, /^\\/ranked$/];   // ⭐v6.743 積分賽頁\n\n",
  "pairs": [
   [
    "\n// ⭐v6.477：對戰大廳、錦標賽大廳、好友頁也接上（牌桌畫面另由 data-battle-view 排除，牌桌樣式不動）\nexport const THEMED_ROUTES: readonly RegExp[] = [/^\\/$/, /^\\/cards$/, /^\\/card\\/[^/]+$/, /^\\/card\\/sets\\/[^/]+$/, /^\\/decks$/, /^\\/deck-posts$/, /^\\/game$/, /^\\/tournament$/, /^\\/friends$/, /^\\/ranked$/];   // ⭐v6.743 積分賽頁\n\n",
    "\n// ⭐v6.477：對戰大廳、錦標賽大廳、好友頁也接上（牌桌畫面另由 data-battle-view 排除，牌桌樣式不動）\nexport const THEMED_ROUTES: readonly RegExp[] = [/^\\/$/, /^\\/cards$/, /^\\/card\\/[^/]+$/, /^\\/decks$/, /^\\/deck-posts$/, /^\\/game$/, /^\\/tournament$/, /^\\/friends$/, /^\\/ranked$/];   // ⭐v6.743 積分賽頁\n\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.773';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.773';\n",
    "\n */\nexport const VERSION = '6.772';\n"
   ]
  ]
 },
 "src/routes/card/[id]/+page.server.ts": {
  "marker": "import { error } from '@sveltejs/kit';\nimport { getCardMap, getStdCardIds, getSetSummary, getCardLinks } from '$lib/server/cardIndex';\nimport type { EntryGenerator, PageServerLoad } from './$types';\n",
  "pairs": [
   [
    "import { error } from '@sveltejs/kit';\nimport { getCardMap, getStdCardIds, getSetSummary, getCardLinks } from '$lib/server/cardIndex';\nimport type { EntryGenerator, PageServerLoad } from './$types';\n",
    "import { error } from '@sveltejs/kit';\nimport { getCardMap, getStdCardIds, getSetSummary } from '$lib/server/cardIndex';\nimport type { EntryGenerator, PageServerLoad } from './$types';\n"
   ],
   [
    "\n  if (!card) throw error(404, `找不到卡牌 #${params.id}`);\n  return { card, set: getSetSummary(String(card.setCode)), links: getCardLinks(card) };   // ⭐v6.617 出自於卡包\n};\n",
    "\n  if (!card) throw error(404, `找不到卡牌 #${params.id}`);\n  return { card, set: getSetSummary(String(card.setCode)) };   // ⭐v6.617 出自於卡包\n};\n"
   ]
  ]
 },
 "src/routes/card/[id]/+page.svelte": {
  "marker": "\n\n  <!-- ⭐v6.773 同名卡、進化前後、同包前後張（建置期算好）；沒有內容的那一列不顯示 -->\n  {#if data.links}\n    {@const L = data.links}\n    <nav class=\"rel\" aria-label=\"相關卡牌\">\n      {#each [['進化前', L.from], ['進化後', L.to], ['同名卡', L.same]] as const as [label, list]}\n        {#if list.length}<p><b>{label}</b>{#each list as c}<a href=\"{base}/card/{c.id}/\">{label === '同名卡' ? c.no : c.name}</a>{/each}</p>{/if}\n      {/each}\n      {#if L.prev || L.next}<p><b>同卡包</b>{#if L.prev}<a href=\"{base}/card/{L.prev.id}/\">‹ {L.prev.name}</a>{/if}{#if L.next}<a href=\"{base}/card/{L.next.id}/\">{L.next.name} ›</a>{/if}<a href=\"{base}/card/sets/{card.setCode}/\">目錄</a></p>{/if}\n    </nav>\n  {/if}\n\n  <nav class=\"links\">\n",
  "pairs": [
   [
    "\n\n  <!-- ⭐v6.773 同名卡、進化前後、同包前後張（建置期算好）；沒有內容的那一列不顯示 -->\n  {#if data.links}\n    {@const L = data.links}\n    <nav class=\"rel\" aria-label=\"相關卡牌\">\n      {#each [['進化前', L.from], ['進化後', L.to], ['同名卡', L.same]] as const as [label, list]}\n        {#if list.length}<p><b>{label}</b>{#each list as c}<a href=\"{base}/card/{c.id}/\">{label === '同名卡' ? c.no : c.name}</a>{/each}</p>{/if}\n      {/each}\n      {#if L.prev || L.next}<p><b>同卡包</b>{#if L.prev}<a href=\"{base}/card/{L.prev.id}/\">‹ {L.prev.name}</a>{/if}{#if L.next}<a href=\"{base}/card/{L.next.id}/\">{L.next.name} ›</a>{/if}<a href=\"{base}/card/sets/{card.setCode}/\">目錄</a></p>{/if}\n    </nav>\n  {/if}\n\n  <nav class=\"links\">\n",
    "\n\n  <nav class=\"links\">\n"
   ],
   [
    "\n  .dmg { margin-left: auto; font-weight: 800; color: #c0392b; }\n  .rel { margin-top: 22px; font-size: 14px; }\n  .rel p { display: flex; flex-wrap: wrap; gap: 6px 8px; align-items: center; margin: 0 0 8px; }\n  .rel b { flex: 0 0 4em; color: #666; font-weight: 600; }\n  .rel a { padding: 9px 12px; border-radius: 8px; background: #f7f7f9; color: #c0392b; text-decoration: none; }\n  .links { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 26px; font-size: 14px; }\n",
    "\n  .dmg { margin-left: auto; font-weight: 800; color: #c0392b; }\n  .links { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 26px; font-size: 14px; }\n"
   ],
   [
    "\n    .foot a { color: var(--ui-link); }\n    .rel b { color: var(--ui-text-muted); }\n    .rel a { background: var(--ui-bg-elev); color: var(--ui-link); }\n  }\n",
    "\n    .foot a { color: var(--ui-link); }\n  }\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .foot a { color: var(--ui-link); }\n  :global(html:not([data-ui-wide])) .rel b { color: var(--ui-text-muted); }\n  :global(html:not([data-ui-wide])) .rel a { background: var(--ui-bg-sunken); color: var(--ui-link); }\n  /* <<< v6498-mobile-dark */\n",
    "\n  :global(html:not([data-ui-wide])) .foot a { color: var(--ui-link); }\n  /* <<< v6498-mobile-dark */\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n  const seoCanonical = $derived.by(() => {\n    if (openPost) return `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(openPost.id)}`;   // ⭐v6.773 同一篇只認有完整內容的分享頁\n    const q = searchQ.trim();\n",
  "pairs": [
   [
    "\n  const seoCanonical = $derived.by(() => {\n    if (openPost) return `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(openPost.id)}`;   // ⭐v6.773 同一篇只認有完整內容的分享頁\n    const q = searchQ.trim();\n",
    "\n  const seoCanonical = $derived.by(() => {\n    if (openPost) return `https://www.ptcg-tw-sim.com/deck-posts?post=${encodeURIComponent(openPost.id)}`;\n    const q = searchQ.trim();\n"
   ],
   [
    "\n              <option value={m.archetype}>\n                📊 {m.archetype}{m.winRate !== null && m.games >= 20 ? ` ｜ 勝率 ${Math.round(m.winRate * 100)}%（${m.games} 場）` : ''}{m.topCuts > 0 ? ` ｜ ${m.topCuts}🏆` : ''}{m.postCount > 0 ? ` ｜ ${m.postCount} 篇` : ''}\n              </option>\n",
    "\n              <option value={m.archetype}>\n                📊 {m.archetype}{m.winRate !== null ? ` ｜ 勝率 ${Math.round(m.winRate * 100)}%（${m.games} 場）` : ''}{m.topCuts > 0 ? ` ｜ ${m.topCuts}🏆` : ''}{m.postCount > 0 ? ` ｜ ${m.postCount} 篇` : ''}\n              </option>\n"
   ],
   [
    "\n              <span class=\"meta-arch\">{m.archetype}</span>\n              {#if m.winRate !== null && m.games >= 20}<span class=\"meta-wr\">勝率 {Math.round(m.winRate * 100)}%（{m.games} 場）</span>{/if}\n              {#if m.topCuts > 0}<span class=\"meta-cut\">{m.topCuts}🏆</span>{/if}\n",
    "\n              <span class=\"meta-arch\">{m.archetype}</span>\n              {#if m.winRate !== null}<span class=\"meta-wr\">勝率 {Math.round(m.winRate * 100)}%（{m.games} 場）</span>{/if}\n              {#if m.topCuts > 0}<span class=\"meta-cut\">{m.topCuts}🏆</span>{/if}\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n    if (chatPanelOpen) {\n      window.dispatchEvent(new Event('ptcg:chat-active'));   // ⭐v6.773 打開聊天 ⇒ 聊天立刻回到正常頻率\n      lastSeenChatCount = chatMessages.length;\n",
  "pairs": [
   [
    "\n    if (chatPanelOpen) {\n      window.dispatchEvent(new Event('ptcg:chat-active'));   // ⭐v6.773 打開聊天 ⇒ 聊天立刻回到正常頻率\n      lastSeenChatCount = chatMessages.length;\n",
    "\n    if (chatPanelOpen) {\n      lastSeenChatCount = chatMessages.length;\n"
   ],
   [
    "\n      _tOnNetRecovered(false);\n      if (isTournSpectator && tSpectateRoom && tPollTimer && (game as any)?.phase !== 'game-over') startSpectatePoll();   // ⭐v6.773 觀戰回前景：重開輪詢＝馬上抓一次\n      if (!isTournament || isTournSpectator || !tActiveRoom || tStep !== 'playing') return;\n",
    "\n      _tOnNetRecovered(false);\n      if (!isTournament || isTournSpectator || !tActiveRoom || tStep !== 'playing') return;\n"
   ],
   [
    "\n    }\n    // ⭐v6.773 分頁在背景 ⇒ 對戰 2.4 秒、觀戰 10 秒（都是 400ms 的倍數）；回前景立刻補抓（見 onVis）。\n    if (_tTabHidden) return spectate ? 10000 : 2400;\n    // ⭐v6.217⑤ 觀戰輪詢 2000 → 4000:觀戰者不參與對局,晚 2 秒看到對手動作不影響任何\n",
    "\n    }\n    // ⭐v6.217⑤ 觀戰輪詢 2000 → 4000:觀戰者不參與對局,晚 2 秒看到對手動作不影響任何\n"
   ],
   [
    "\n  // ⭐v6.676 對戰畫面的錯誤保護（svelte:boundary）：記下錯誤（主控台＋本分頁的 sessionStorage，方便事後查），畫面改顯示錯誤與重新整理鈕。\n  //   會員另外回報一筆給伺服器（v6.773，見 battleCrashReport）。\n  function battleCrashText(err: unknown): string {\n",
    "\n  // ⭐v6.676 對戰畫面的錯誤保護（svelte:boundary）：記下錯誤（主控台＋本分頁的 sessionStorage，方便事後查），畫面改顯示錯誤與重新整理鈕。\n  //   不打任何請求。\n  function battleCrashText(err: unknown): string {\n"
   ],
   [
    "\n    try { sessionStorage.setItem('ptcg.battleCrash', JSON.stringify({ at: Date.now(), v: VERSION, msg: battleCrashText(err) })); } catch { /* noop */ }\n    battleCrashReport(err);\n  }\n  // ⭐v6.773 畫面當機時回報一筆（只有登入會員）：同一種錯誤一次、每個分頁最多 3 次；只送錯誤訊息、檔名行號、版本，\n  //   不送牌組、暱稱、網址。伺服器每分鐘全站最多收 20 筆。\n  const _crashSent = new Set<string>();\n  function battleCrashReport(err: unknown) {\n    try {\n      const msg = battleCrashText(err);\n      if (!firebaseUser || firebaseUser.isAnonymous || _crashSent.size >= 3 || _crashSent.has(msg)) return;\n      _crashSent.add(msg);\n      _tPostClientDiag({ reason: 'client-crash', room: '', ts: Date.now(), ver: VERSION, crash: { msg, route: '/game' } });\n    } catch { /* 回報絕不影響畫面 */ }\n  }\n",
    "\n    try { sessionStorage.setItem('ptcg.battleCrash', JSON.stringify({ at: Date.now(), v: VERSION, msg: battleCrashText(err) })); } catch { /* noop */ }\n  }\n"
   ],
   [
    "\n      chatInput = '';\n      window.dispatchEvent(new Event('ptcg:chat-active'));   // ⭐v6.773\n    } catch (e: any) {\n",
    "\n      chatInput = '';\n    } catch (e: any) {\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  <title>積分賽 — PTCG 實體賽事演練</title>\n</svelte:head>\n",
  "pairs": [
   [
    "\n  <title>積分賽 — PTCG 實體賽事演練</title>\n</svelte:head>\n",
    "\n  <title>積分賽 — PTCG 實體賽事演練</title>\n  <meta name=\"robots\" content=\"noindex\" />\n</svelte:head>\n"
   ]
  ]
 },
 "src/routes/sitemap-cards.xml/+server.ts": {
  "marker": "import { getStdCardIds, getDirectorySets } from '$lib/server/cardIndex';\n\n",
  "pairs": [
   [
    "import { getStdCardIds, getDirectorySets } from '$lib/server/cardIndex';\n\n",
    "import { getStdCardIds } from '$lib/server/cardIndex';\n\n"
   ],
   [
    "\n  const ids = getStdCardIds();\n  // ⭐v6.773 卡包目錄頁也列進來\n  const dirs = ['card/sets/', ...getDirectorySets().map((s) => `card/sets/${s.code}/`)]\n    .map((p) => `  <url><loc>https://www.ptcg-tw-sim.com/${p}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`);\n  const urls = [...dirs, ...ids\n    .map((id) => `  <url><loc>https://www.ptcg-tw-sim.com/card/${id}/</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`)]\n    .join('\\n');\n",
    "\n  const ids = getStdCardIds();\n  const urls = ids\n    .map((id) => `  <url><loc>https://www.ptcg-tw-sim.com/card/${id}/</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`)\n    .join('\\n');\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n        <div class=\"log-body\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n        <div class=\"log-body\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.757\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正少數情況下回放的勝負沒有跟著更新。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.756\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.757\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正少數情況下回放的勝負沒有跟著更新。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.756\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.756\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.773</span> <b>卡牌頁新增相關卡牌與卡包目錄</b><br></summary>\n        <div class=\"log-body\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.773</span> <b>卡牌頁新增相關卡牌與卡包目錄</b><br></summary>\n        <div class=\"log-body\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.757\">\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正少數情況下回放的勝負沒有跟著更新。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.729\">\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.773\n",
  "pairs": [
   [
    "6.773\n",
    "6.772\n"
   ]
  ]
 },
 "static/sitemap.xml": {
  "marker": "\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/ranked</loc>\n    <lastmod>2026-12-28</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/card/sets/</loc>\n    <lastmod>2026-12-28</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/game</loc>\n",
  "pairs": [
   [
    "\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/ranked</loc>\n    <lastmod>2026-12-28</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/card/sets/</loc>\n    <lastmod>2026-12-28</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/game</loc>\n",
    "\n  <url>\n    <loc>https://www.ptcg-tw-sim.com/game</loc>\n"
   ]
  ]
 },
 "vite.config.js": {
  "marker": "\n\n  const plugins = [sveltekit(), {\n    // v6.773 小片段合併（下方 experimentalMinChunkSize）只給瀏覽器那一份：伺服器那一份會把兩支很小的 +page.server 併成一檔，\n    //   SvelteKit 看到不認得的匯出名稱就中止建置。伺服器那一份只在建置期用，切多碎都不影響玩家。\n    name: 'ssr-no-chunk-merge',\n    configResolved(c) {\n      if (c.build.ssr) for (const o of [c.build.rollupOptions.output].flat()) if (o) delete o.experimentalMinChunkSize;\n    },\n  }];\n  if (isOracleMode) {\n",
  "pairs": [
   [
    "\n\n  const plugins = [sveltekit(), {\n    // v6.773 小片段合併（下方 experimentalMinChunkSize）只給瀏覽器那一份：伺服器那一份會把兩支很小的 +page.server 併成一檔，\n    //   SvelteKit 看到不認得的匯出名稱就中止建置。伺服器那一份只在建置期用，切多碎都不影響玩家。\n    name: 'ssr-no-chunk-merge',\n    configResolved(c) {\n      if (c.build.ssr) for (const o of [c.build.rollupOptions.output].flat()) if (o) delete o.experimentalMinChunkSize;\n    },\n  }];\n  if (isOracleMode) {\n",
    "\n\n  const plugins = [sveltekit()];\n  if (isOracleMode) {\n"
   ]
  ]
 }
};

export function revertV6773IfPresent(path, source) {
  const edit = V6773_EDITS[path];
  let text = revertV6774IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6773 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
