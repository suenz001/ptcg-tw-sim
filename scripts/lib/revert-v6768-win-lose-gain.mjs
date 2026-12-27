// v6.768 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.767）。
//   歷史守衛的還原鏈由新到舊：revert-v6767 先呼叫本檔，把 v6.768 的改動退回 v6.767。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6769IfPresent } from './revert-v6769-battle-art-race.mjs';

export const V6768_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.07</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.07</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.06</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.07</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.06</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  ['boardIdleDays','幾天沒打就暫時從排行榜與季末排名隱藏（0＝不隱藏）',0,365,1],\n  ['baseGain','定級後：贏同分的對手加幾分（跟打過幾場無關）',5,100,1], ['loseGain','定級後：輸同分的對手扣幾分（比上面少 ⇒ 整體分數會慢慢變高；只影響之後結束的對局）',5,100,1], ['gapWeight','定級後：分差的影響（%；100＝高分打低分贏很少輸很多，0＝完全不看分差）',0,100,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n",
    "\n  ['boardIdleDays','幾天沒打就暫時從排行榜與季末排名隱藏（0＝不隱藏）',0,365,1],\n  ['baseGain','定級後：和同分的對手打一場加減幾分（跟打過幾場無關）',5,100,1], ['gapWeight','定級後：分差的影響（%；100＝高分打低分贏很少輸很多，0＝完全不看分差）',0,100,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n"
   ],
   [
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','baseGain','loseGain','gapWeight','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n",
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','baseGain','gapWeight','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n"
   ],
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.768', internal:true, dup:false, summaryHtml:'<b>積分賽「贏加幾分」和「輸扣幾分」分成兩格；修正 Sol 複審 5 項<\\/b>', bodyHtml:'積分賽設定的「計分」多一格「定級後：輸同分的對手扣幾分」，可以和贏的分開調。沒改之前兩格一樣（30），玩家的加減分不變。扣的比加的少（例如贏 30、輸 25），整體分數會慢慢變高：勝率一半的人平均每場約多 2.5 分，但常配到比自己低 150 分以上對手的人，勝率一半還是不會漲。定級賽不受影響，已經打完的對局不重算。同時修正 Sol 6.2 複審的 5 項：①後台把網站賽回放設成遮住時，伺服器剛好讀不到設定會變成公開，改成讀不到就遮住。②積分賽查詢途中按了取消，舊分頁不會再動到新分頁的排隊。③重賽後的逐動作回放不會拿到上一局。④兩個人同時抽到同一個房號，不會再有一方的房間被蓋掉；新房間一開始說的話也不會被清掉。⑤太久沒打的扣分改成分批處理。' },\n  { ver:'v6.763', internal:true, dup:false, summaryHtml:'<b>後台「更新紀錄」補齊不公開的版本<\\/b>', bodyHtml:'補上 27 個以前沒有列出的內部版本，以及 5 次只更新伺服器的改版（積分賽籌備、減少資料庫讀取、推播、小秘書權限、後台改版等）。之後不公開的版本升版時會自動寫進這裡，沒寫說明就無法出版。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.763', internal:true, dup:false, summaryHtml:'<b>後台「更新紀錄」補齊不公開的版本<\\/b>', bodyHtml:'補上 27 個以前沒有列出的內部版本，以及 5 次只更新伺服器的改版（積分賽籌備、減少資料庫讀取、推播、小秘書權限、後台改版等）。之後不公開的版本升版時會自動寫進這裡，沒寫說明就無法出版。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.768';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.767';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    //   現在：這個房號還有房間 ⇒ 回 409（既有前端本來就會換一個房號再試）；沒有房間 ⇒ 建好之後先清掉可能殘留的聊天再回應。\n    //   只在建房那一次（沒有帶版本、狀態是等待中、還沒有盤面）查一筆、刪一次（都走索引）；對戰中的寫入、輪詢只多一個布林判斷。\n    //   ⭐v2.36（Sol 6.2 複審 P2）核心的建房是「有就蓋掉」，兩個人同時抽到同一個還沒用過的房號時，兩邊都查到沒有房間、都成功，後到的把前一個人的房間變成自己的。\n    //     ・同一個房號同時只處理一個建房（記憶體；本服務只有一個行程，而且其他寫入都帶版本、不會憑空生出房間）：別人的 ⇒ 409 換房號；同一位房主重送 ⇒ 等前一個做完。\n    //     ・同一位房主重送 ⇒ 改成讀取那間房回給他，不再寫一次（重寫會蓋掉剛坐進來的對手）。\n    //     ・聊天只清「這次建房之前」的 ⇒ 房間出現後馬上說的話不會被清掉。\n    //     ・查不到舊房間（資料庫出錯）⇒ 請前端稍後再試，不再放行去蓋別人的房間。\n    try {\n      const _rcBusy = new Map(), RC_BUSY_MS = 60000;   // 房號 → { host, until, p, done }\n      const _rcMw = async (req, res, next) => {\n        let code = '', b = null;\n        try {\n          b = req && req.method === 'PUT' ? req.body : null;\n          if (!b || typeof b !== 'object' || b.expectedVersion !== undefined || b.patchProto !== undefined || !b.data || b.data.status !== 'lobby' || b.data.gameState != null) return next();\n",
  "pairs": [
   [
    "\n    //   現在：這個房號還有房間 ⇒ 回 409（既有前端本來就會換一個房號再試）；沒有房間 ⇒ 建好之後先清掉可能殘留的聊天再回應。\n    //   只在建房那一次（沒有帶版本、狀態是等待中、還沒有盤面）查一筆、刪一次（都走索引）；對戰中的寫入、輪詢只多一個布林判斷。\n    //   ⭐v2.36（Sol 6.2 複審 P2）核心的建房是「有就蓋掉」，兩個人同時抽到同一個還沒用過的房號時，兩邊都查到沒有房間、都成功，後到的把前一個人的房間變成自己的。\n    //     ・同一個房號同時只處理一個建房（記憶體；本服務只有一個行程，而且其他寫入都帶版本、不會憑空生出房間）：別人的 ⇒ 409 換房號；同一位房主重送 ⇒ 等前一個做完。\n    //     ・同一位房主重送 ⇒ 改成讀取那間房回給他，不再寫一次（重寫會蓋掉剛坐進來的對手）。\n    //     ・聊天只清「這次建房之前」的 ⇒ 房間出現後馬上說的話不會被清掉。\n    //     ・查不到舊房間（資料庫出錯）⇒ 請前端稍後再試，不再放行去蓋別人的房間。\n    try {\n      const _rcBusy = new Map(), RC_BUSY_MS = 60000;   // 房號 → { host, until, p, done }\n      const _rcMw = async (req, res, next) => {\n        let code = '', b = null;\n        try {\n          b = req && req.method === 'PUT' ? req.body : null;\n          if (!b || typeof b !== 'object' || b.expectedVersion !== undefined || b.patchProto !== undefined || !b.data || b.data.status !== 'lobby' || b.data.gameState != null) return next();\n",
    "\n    //   現在：這個房號還有房間 ⇒ 回 409（既有前端本來就會換一個房號再試）；沒有房間 ⇒ 建好之後先清掉可能殘留的聊天再回應。\n    //   只在建房那一次（沒有帶版本、狀態是等待中、還沒有盤面）查一筆、刪一次（都走索引）；對戰中的寫入、輪詢只多一個布林判斷。出錯 ⇒ 照舊放行。\n    try {\n      const _rcMw = async (req, res, next) => {\n        try {\n          const b = req && req.method === 'PUT' ? req.body : null;\n          if (!b || typeof b !== 'object' || b.expectedVersion !== undefined || b.patchProto !== undefined || !b.data || b.data.status !== 'lobby' || b.data.gameState != null) return next();\n"
   ],
   [
    "\n          if (!m) return next();\n          code = m[1].toUpperCase();\n        } catch (_e) { return next(); }   // 看不懂的請求照舊交給核心\n        const host = String(b.data.hostUid || ''), taken = (v) => res.status(409).json({ conflict: true, currentVersion: v, room: null });\n        for (let k; (k = _rcBusy.get(code)) && Date.now() < k.until;) { if (!host || k.host !== host) return taken(null); await k.p; }\n        const me = { host, until: Date.now() + RC_BUSY_MS }; me.p = new Promise((ok) => { me.done = () => { if (_rcBusy.get(code) === me) _rcBusy.delete(code); clearTimeout(me.tm); ok(); }; });\n        me.tm = setTimeout(me.done, RC_BUSY_MS); if (me.tm && me.tm.unref) me.tm.unref();\n        _rcBusy.set(code, me);\n        // 回應送出（核心寫完，或擋下）才放開；連線中途斷掉不放，等核心寫完\n        const send = res.json.bind(res), end = (o) => { me.done(); return send(o); };\n        res.json = end; if (typeof res.once === 'function') res.once('finish', me.done);   // 不是用 json 回的（框架代回錯誤）也放開；連線中途斷掉不會有 finish\n        let old;\n        try { old = await db.collection('rooms').findOne({ _id: code }, { projection: { _version: 1, status: 1, hostUid: 1, updatedAt: 1 } }); }\n        catch (_e) { return res.status(503).json({ error: '建立房間失敗，請再試一次' }); }\n        // 同一個建房請求被瀏覽器重送（同房主、剛建好、還沒人動過）⇒ 回那間房，不留下孤兒房。改走核心的讀取（登入照樣由核心驗）\n        if (old && old.status === 'lobby' && old._version === 1 && old.hostUid && old.hostUid === b.data.hostUid && Date.now() - old.updatedAt < 120000) {\n          req.method = 'GET';\n          res.json = (o) => end(o && o.room ? { ok: true, version: o.room._version, room: o.room } : o);\n          return next();\n        }\n        if (old) return taken(old._version ?? null);\n        // 核心真的建好了才清（沒通過驗證的請求不會動到資料）；清完才回應\n        const t0 = Date.now();\n        res.json = (o) => { if (!o || o.ok !== true) return end(o); db.collection('messages').deleteMany({ roomCode: code, createdAt: { $lt: t0 } }).catch(() => {}).then(() => end(o)); return res; };\n        return next();\n",
    "\n          if (!m) return next();\n          const code = m[1].toUpperCase(), old = await db.collection('rooms').findOne({ _id: code }, { projection: { _version: 1, status: 1, hostUid: 1, updatedAt: 1 } });\n          // 同一個建房請求被瀏覽器重送（同房主、剛建好、還沒人動過）⇒ 照舊放行，不留下孤兒房\n          if (old && old.status === 'lobby' && old._version === 1 && old.hostUid && old.hostUid === b.data.hostUid && Date.now() - old.updatedAt < 120000) return next();\n          if (old) return res.status(409).json({ conflict: true, currentVersion: old._version ?? null, room: null });\n          // 核心真的建好了才清（沒通過驗證的請求不會動到資料）；清完才回應 ⇒ 不會刪到新房間的聊天\n          const send = res.json.bind(res);\n          res.json = (o) => { if (!o || o.ok !== true) return send(o); db.collection('messages').deleteMany({ roomCode: code }).catch(() => {}).then(() => send(o)); return res; };\n        } catch (_e) { /* 照舊放行 */ }\n        return next();\n"
   ],
   [
    "\n      if (ok) st.splice(fr, 0, st.splice(mi, 1)[0]);\n      console.log('[rooms] create-fresh middleware (v2.36) hoisted=' + ok);\n    } catch (e) { console.warn('[rooms] create-fresh 啟用失敗,略過(不影響服務):', e && e.message); }\n",
    "\n      if (ok) st.splice(fr, 0, st.splice(mi, 1)[0]);\n      console.log('[rooms] create-fresh middleware (v2.25) hoisted=' + ok);\n    } catch (e) { console.warn('[rooms] create-fresh 啟用失敗,略過(不影響服務):', e && e.message); }\n"
   ],
   [
    "\n    const TRM_PATH = '/api/replay/admin/open';\n    // ⭐v2.36（Sol 6.2 複審 v6.767 P1）「沒有設定」和「讀不到設定」分開：讀不到 ⇒ 兩種賽事都先遮住（不沿用過期的公開設定），下一個人再讀一次。\n    //   同時進來的請求共用同一次讀取；管理員存檔後換一次版本 ⇒ 存檔前就開始的讀取，結果不留也不用。\n    let _trmCfg = null, _trmCfgAt = 0, _trmGen = 0, _trmRead = null;\n    /** 讀不到 ⇒ 丟錯。 */\n    async function tournReplayOpenRead() {\n      for (;;) {\n        if (_trmCfg && Date.now() - _trmCfgAt < 10000) return _trmCfg;\n        const gen = _trmGen, rd = _trmRead || (_trmRead = db.collection('tournamentConfig').findOne({ _id: 'replayOpen' }));\n        let doc;\n        try { doc = await rd; } finally { if (_trmRead === rd) _trmRead = null; }\n        if (gen !== _trmGen) continue;   // 等的期間設定改過 ⇒ 重讀\n        const v = (k) => (doc && typeof doc[k] === 'boolean' ? doc[k] : TRM_DEFAULT[k]);\n        _trmCfg = { site: v('site'), comm: v('comm') }; _trmCfgAt = Date.now();\n        return _trmCfg;\n      }\n    }\n    const _trmBump = () => { _trmGen++; _trmCfg = null; _trmRead = null; };\n    const tournReplayOpenConfig = () => tournReplayOpenRead().catch(() => ({ site: false, comm: false }));\n    /** 是不是玩家自辦的社群賽；查不到賽事 ⇒ 當成社群賽（寧可遮住）。 */\n",
    "\n    const TRM_PATH = '/api/replay/admin/open';\n    let _trmCfg = null, _trmCfgAt = 0;\n    async function tournReplayOpenConfig() {\n      const now = Date.now();\n      if (_trmCfg && now - _trmCfgAt < 10000) return _trmCfg;\n      try {\n        const doc = await db.collection('tournamentConfig').findOne({ _id: 'replayOpen' });\n        _trmCfg = { site: doc && typeof doc.site === 'boolean' ? doc.site : TRM_DEFAULT.site, comm: doc && typeof doc.comm === 'boolean' ? doc.comm : TRM_DEFAULT.comm };\n      } catch (e) { _trmCfg = _trmCfg || { ...TRM_DEFAULT }; }   // 讀不到 ⇒ 沿用上一份\n      _trmCfgAt = now;\n      return _trmCfg;\n    }\n    /** 是不是玩家自辦的社群賽；查不到賽事 ⇒ 當成社群賽（寧可遮住）。 */\n"
   ],
   [
    "\n    // 逐動作的資料是壓縮好的 ⇒ 要解開、遮住、再壓回去。同一場同一個視角 60 秒內共用（剛打完的決賽會有很多人一起看）；解不開的那一包就不給。\n    //   ⭐v2.36（Sol P2）重賽會沿用同一個 matchId ⇒ 識別碼加上每一包的長度與結尾（gzip 結尾就是內容的檢查碼），內容換了就重做；不另外算雜湊、不多查。\n    const _trmSteps = new Map();   // matchId|視角|每一包的識別 → { at, p }\n    function _trmStepBatches(matchId, seat, batches) {\n      const now = Date.now(), key = matchId + '|' + seat + '|' + batches.map((b) => String(b).length + ':' + String(b).slice(-12)).join(','), c = _trmSteps.get(key);\n      if (c && now - c.at < 60000) return c.p;\n",
    "\n    // 逐動作的資料是壓縮好的 ⇒ 要解開、遮住、再壓回去。同一場同一個視角 60 秒內共用（剛打完的決賽會有很多人一起看）；解不開的那一包就不給。\n    const _trmSteps = new Map();   // matchId|視角|包數 → { at, p }\n    function _trmStepBatches(matchId, seat, batches) {\n      const now = Date.now(), key = matchId + '|' + seat + '|' + batches.length, c = _trmSteps.get(key);\n      if (c && now - c.at < 60000) return c.p;\n"
   ],
   [
    "\n        if (!isTournAdmin(await tournIdentity(req))) return res.status(403).json({ error: '只有管理員可操作' });\n        _trmBump(); res.json({ replayOpenApi: 1, ...(await tournReplayOpenRead()) });\n      } catch (e) { res.status(500).json({ error: '讀取回放設定失敗' }); }\n",
    "\n        if (!isTournAdmin(await tournIdentity(req))) return res.status(403).json({ error: '只有管理員可操作' });\n        _trmCfgAt = 0; res.json({ replayOpenApi: 1, ...(await tournReplayOpenConfig()) });\n      } catch (e) { res.status(500).json({ error: '讀取回放設定失敗' }); }\n"
   ],
   [
    "\n        if (!Object.keys(set).length) return res.status(400).json({ error: '需要 site 或 comm（true/false）' });\n        try { await db.collection('tournamentConfig').updateOne({ _id: 'replayOpen' }, { $set: { ...set, updatedAt: Date.now() } }, { upsert: true }); } finally { _trmBump(); }   // 寫入結果不明也重讀\n        res.json({ ok: true, replayOpenApi: 1, ...(await tournReplayOpenRead()) });\n      } catch (e) { res.status(500).json({ error: '儲存回放設定失敗' }); }\n",
    "\n        if (!Object.keys(set).length) return res.status(400).json({ error: '需要 site 或 comm（true/false）' });\n        await db.collection('tournamentConfig').updateOne({ _id: 'replayOpen' }, { $set: { ...set, updatedAt: Date.now() } }, { upsert: true });\n        _trmCfgAt = 0; res.json({ ok: true, replayOpenApi: 1, ...(await tournReplayOpenConfig()) });\n      } catch (e) { res.status(500).json({ error: '儲存回放設定失敗' }); }\n"
   ],
   [
    "\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _v = () => (_cmFlow.live(me.uid, body) ? _cmView(me.uid, now) : _cmIdle());   // ⭐v2.36 讀房間的期間回報的分頁關了 ⇒ 不給別的分頁的狀態\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? String(_room.seats[0].email || '').trim().toLowerCase() : '';\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) return res.status(409).json({ ..._v(), error: '找不到你剛建立的房間', code: 'casual-match-room-check' });\n        if (m.phase !== 'create') return res.status(409).json({ ..._v(), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間的這段時間配對逾時／被取消\n        if (!_cmFlow.live(me.uid, body)) return res.status(409).json({ ..._cmIdle(), error: '這場配對已經失效', code: 'casual-match-stale' });   // ⭐v2.25 讀房間的這段時間，回報的那個分頁關了\n",
    "\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? String(_room.seats[0].email || '').trim().toLowerCase() : '';\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) return res.status(409).json({ ..._cmView(me.uid, now), error: '找不到你剛建立的房間', code: 'casual-match-room-check' });\n        if (m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間的這段時間配對逾時／被取消\n        if (!_cmFlow.live(me.uid, body)) return res.status(409).json({ ..._cmIdle(), error: '這場配對已經失效', code: 'casual-match-stale' });   // ⭐v2.25 讀房間的這段時間，回報的那個分頁關了\n"
   ],
   [
    "\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      baseGain: 30,                   // ⭐v2.34（站長 2026-12-26：不應該打得多場就把增減調低）定級後，贏同分的對手加幾分；每一場都一樣，與打過幾場無關\n      loseGain: 30,                   // ⭐v2.36（站長 2026-12-27）定級後，輸同分的對手扣幾分；沒設過 ⇒ 跟 baseGain 一樣（輸的比贏的少 ⇒ 整體分數會慢慢變高）\n      gapWeight: 25,                  // ⭐v2.34 定級後，分差的影響（百分比；100＝照 Glicko 原本的預期勝率，0＝完全不看分差）\n",
    "\n      boardIdleDays: 0,               // ⭐v2.33 幾天沒打就暫時不列入排行榜與季末排名（0＝不隱藏）\n      baseGain: 30,                   // ⭐v2.34（站長 2026-12-26：不應該打得多場就把增減調低）定級後，和同分的對手打一場加減幾分；每一場都一樣，與打過幾場無關\n      gapWeight: 25,                  // ⭐v2.34 定級後，分差的影響（百分比；100＝照 Glicko 原本的預期勝率，0＝完全不看分差）\n"
   ],
   [
    "\n      out.baseGain = _rkClampInt(r.baseGain, 5, 100, D.baseGain);\n      out.loseGain = _rkClampInt(r.loseGain == null ? out.baseGain : r.loseGain, 5, 100, out.baseGain);   // ⭐v2.36\n      out.gapWeight = _rkClampInt(r.gapWeight, 0, 100, D.gapWeight);\n",
    "\n      out.baseGain = _rkClampInt(r.baseGain, 5, 100, D.baseGain);\n      out.gapWeight = _rkClampInt(r.gapWeight, 0, 100, D.gapWeight);\n"
   ],
   [
    "\n    /** 「同分、同樣 RD 的兩個人打一場加減 gain 分」反推 RD。 */\n    const _rkFloorMemo = new Map();   // gain → RD（贏、輸各一個值；整數 5～100，最多 96 筆）\n    function _rkFloorRd(gain) {\n      if (!(gain > 0)) return 0;\n      if (_rkFloorMemo.has(gain)) return _rkFloorMemo.get(gain);\n      let lo = 30, hi = RK_INIT.rd;\n      for (let i = 0; i < 40; i++) { const rd = (lo + hi) / 2, p = { rating: 1500, rd, vol: RK_INIT.vol }; if (_rkGlicko2(p, p, 1).rating - 1500 < gain) lo = rd; else hi = rd; }\n      _rkFloorMemo.set(gain, hi);\n      return hi;\n",
    "\n    /** 「同分、同樣 RD 的兩個人打一場加減 gain 分」反推 RD。 */\n    let _rkFloorMemo = { gain: -1, rd: 0 };\n    function _rkFloorRd(gain) {\n      if (!(gain > 0)) return 0;\n      if (_rkFloorMemo.gain === gain) return _rkFloorMemo.rd;\n      let lo = 30, hi = RK_INIT.rd;\n      for (let i = 0; i < 40; i++) { const rd = (lo + hi) / 2, p = { rating: 1500, rd, vol: RK_INIT.vol }; if (_rkGlicko2(p, p, 1).rating - 1500 < gain) lo = rd; else hi = rd; }\n      _rkFloorMemo = { gain, rd: hi };\n      return hi;\n"
   ],
   [
    "\n    /** ⭐v2.34 定級後的一場：\n     *   ・自己與對手都用同一個 RD（贏由 baseGain、⭐v2.36 輸由 loseGain 反推）與固定波動率 ⇒ 加減只看分差與勝負，和打過幾場、對手是不是新手無關；兩格一樣時，雙方都定級後，一方加多少另一方就扣多少。\n     *   ・分差只算 gapWeight％：實測（2026-12-26，813 場）分差 100～300 的高分方勝率約 52%，原公式預期 67～80% ⇒ 高分玩家贏 4 分、輸 37 分。\n",
    "\n    /** ⭐v2.34 定級後的一場：\n     *   ・自己與對手都用同一個 RD（由 baseGain 反推）與固定波動率 ⇒ 加減只看分差與勝負，和打過幾場、對手是不是新手無關；雙方都定級後，一方加多少另一方就扣多少。\n     *   ・分差只算 gapWeight％：實測（2026-12-26，813 場）分差 100～300 的高分方勝率約 52%，原公式預期 67～80% ⇒ 高分玩家贏 4 分、輸 37 分。\n"
   ],
   [
    "\n    function _rkFlatRating(cfg, me, opp, score) {\n      const rd = _rkFloorRd(score === 1 ? cfg.baseGain : cfg.loseGain), vol = RK_INIT.vol;\n      return _rkGlicko2({ rating: me, rd, vol }, { rating: me + (opp - me) * cfg.gapWeight / 100, rd, vol }, score).rating;\n",
    "\n    function _rkFlatRating(cfg, me, opp, score) {\n      const rd = _rkFloorRd(cfg.baseGain), vol = RK_INIT.vol;\n      return _rkGlicko2({ rating: me, rd, vol }, { rating: me + (opp - me) * cfg.gapWeight / 100, rd, vol }, score).rating;\n"
   ],
   [
    "\n        try { await _rkDecaySweep(cfg, season); } catch (e) { if (season) throw e; err = e; }\n        if (!season && !err && _rkDcAt) return 0;   // ⭐v2.36 扣分還沒掃完一輪 ⇒ 先不入帳（還沒輪到的人領了獎勵，該扣的天數會被免掉）；下一次接著做\n        const n = await _rewards();\n",
    "\n        try { await _rkDecaySweep(cfg, season); } catch (e) { if (season) throw e; err = e; }\n        const n = await _rewards();\n"
   ],
   [
    "\n    async function _rkDecaySweep(cfg, season) {\n      const real = Date.now(), view = season ? _rkSeasonEndView(cfg, season, real) : null, at = _rkDcAt;\n      if (view) cfg = view.cfg; else _rkDcAt = null;\n      if (!_rkDecayOn(cfg)) return 0;\n",
    "\n    async function _rkDecaySweep(cfg, season) {\n      const real = Date.now(), view = season ? _rkSeasonEndView(cfg, season, real) : null;\n      if (view) cfg = view.cfg;\n      if (!_rkDecayOn(cfg)) return 0;\n"
   ],
   [
    "\n      if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;   // 開啟（或總開關重新打開）還沒滿寬限天數 ⇒ 不可能有人要扣\n      const st = season || !at || at.season !== se._id ? { season: se._id, last: null, seen: [] } : at;\n      let n = 0;\n      for (;;) {\n        const rows = await _rkDecayNext(cfg, st, now, cut, season ? Infinity : RK_DC_PAGES);\n        if (!season && !st.end) _rkDcAt = st;   // 還沒讀完 ⇒ 下一次從這裡接著讀（排前面的一直不能扣，也輪得到後面的人）\n        if (!rows.length) return n;\n        n += await _rkDecayRows(cfg, se, rows, now, real, season);\n        if (!season || st.end) break;\n      }\n      if (n) console.log('[ranked] 太久沒打扣分', n);\n      return n;\n    }\n    // ⭐v2.36（Sol 6.2 複審 P2）分批讀、分批扣：以前一次把最多 5 萬人讀進記憶體、一口氣扣完。\n    //   一頁 300 人；湊滿 300 個要扣的就停。平常的背景掃描一次最多 20 頁（6,000 人）、約 300～600 人，剩下的下一次接著做；季末結算一路做完。\n    const RK_DC_PAGE = 300, RK_DC_PAGES = 20;\n    let _rkDcAt = null;   // 背景掃描讀到哪裡（重開服務從頭）\n    /** 從 st 的位置往下讀（分數由高到低，走 {seasonId, rating} 索引；同分的用「已看過的」接續），回傳要扣的人；讀完了 st.end＝true。 */\n    async function _rkDecayNext(cfg, st, now, cut, pages) {\n      const out = [];\n      for (let i = 0; i < pages && !st.end && out.length < RK_DC_PAGE; i++) {\n        const l = await db.collection(RK_PLAYER_COLL).find({ seasonId: st.season, rating: st.last === null ? { $gt: cfg.decayFloor } : { $gt: cfg.decayFloor, $lte: st.last }, ...(st.seen.length ? { _id: { $nin: st.seen } } : {}), games: { $gte: _rkPlacedMin(cfg) }, ..._rkIdleCond(cut) },\n          { projection: { email: 1, rating: 1, lastScoredAt: 1, lastPlayedAt: 1, idleFrom: 1, holds: 1, decay: 1 } }).sort({ rating: -1 }).limit(RK_DC_PAGE).toArray();\n        if (l.length < RK_DC_PAGE) st.end = true;\n        if (!l.length) break;\n        const low = l[l.length - 1].rating, same = l.filter((p) => p.rating === low).map((p) => p._id);\n        st.seen = low === st.last ? [...st.seen, ...same] : same; st.last = low;\n        out.push(...l.filter((p) => { const d = _rkDecayDue(cfg, p, now); return p.email && !_rkOnHold(p) && d.n > d.done; }));\n      }\n      return out;\n    }\n    /** 扣這一批。回傳處理好的人數；季末（給 season）有人沒做完就丟錯。 */\n    async function _rkDecayRows(cfg, se, rows, now, real, season) {\n      // 還沒續完的結算、正在打的人先不動（同錦標賽獎勵的入帳；打完就重新起算）\n",
    "\n      if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;   // 開啟（或總開關重新打開）還沒滿寬限天數 ⇒ 不可能有人要扣\n      const rows = (await db.collection(RK_PLAYER_COLL).find({ seasonId: se._id, rating: { $gt: cfg.decayFloor }, games: { $gte: _rkPlacedMin(cfg) }, ..._rkIdleCond(cut) },\n        { projection: { email: 1, rating: 1, lastScoredAt: 1, lastPlayedAt: 1, idleFrom: 1, holds: 1, decay: 1 } }).sort({ rating: -1 }).limit(50000).toArray())\n        .filter((p) => { const d = _rkDecayDue(cfg, p, now); return p.email && !_rkOnHold(p) && d.n > d.done; });\n      if (!rows.length) return 0;\n      // 還沒續完的結算、正在打的人先不動（同錦標賽獎勵的入帳；打完就重新起算）\n"
   ],
   [
    "\n        else if (season) throw Object.assign(new Error('ranked decay left pending'), { rkMsg: '還有太久沒打的扣分沒有做完' });\n      }\n      return n;\n    }\n",
    "\n        else if (season) throw Object.assign(new Error('ranked decay left pending'), { rkMsg: '還有太久沒打的扣分沒有做完' });\n      }\n      if (n) console.log('[ranked] 太久沒打扣分', n);\n      return n;\n    }\n"
   ],
   [
    "\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince, openLog: cur.openLog, decaySince: cur.decaySince, openSince: cur.openSince });\n        if (patch.loseGain == null && cur.loseGain === cur.baseGain) cfg.loseGain = cfg.baseGain;   // ⭐v2.36 兩格本來一樣、這次只送贏的那一格（沒重新整理的舊後台）⇒ 跟著一起變，不會不知情地變成不對稱\n        if (cfg.enabled !== cur.enabled) {   // ⭐v2.35 記下這一段開放時間\n",
    "\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince, openLog: cur.openLog, decaySince: cur.decaySince, openSince: cur.openSince });\n        if (cfg.enabled !== cur.enabled) {   // ⭐v2.35 記下這一段開放時間\n"
   ],
   [
    "\n    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */\n    async function _rqViewAuto(uid, now, body) {\n      const mid = _rqByUid.get(uid), cfg = mid && _rqMatches.has(mid) ? await _rkGetConfig() : null;\n      return _rqFlow.live(uid, body) ? _rqView(uid, cfg, now) : _rqIdle();   // ⭐v2.36 讀設定的期間這個分頁結束了 ⇒ 不顯示別的分頁的\n    }\n",
    "\n    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */\n    async function _rqViewAuto(uid, now) {\n      const mid = _rqByUid.get(uid);\n      return _rqView(uid, mid && _rqMatches.has(mid) ? await _rkGetConfig() : null, now);\n    }\n"
   ],
   [
    "\n        const cfg = await _rkGetConfig();\n        if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.36（Sol P2）等待期間這個分頁取消了 ⇒ 不更新、不清、不顯示別的分頁的排隊\n        // ⭐v1.93 停用或這個人看不到積分賽 ⇒ 不讀賽季、不跑配對；還在搜尋的人移出（已配到的由接受／建房流程自行取消）\n",
    "\n        const cfg = await _rkGetConfig();\n        // ⭐v1.93 停用或這個人看不到積分賽 ⇒ 不讀賽季、不跑配對；還在搜尋的人移出（已配到的由接受／建房流程自行取消）\n"
   ],
   [
    "\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.36 讀賽季期間取消也一樣\n        if (!_ctx) return _rqView(me.uid, cfg, Date.now());\n",
    "\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_ctx) return _rqView(me.uid, cfg, Date.now());\n"
   ],
   [
    "\n        const me = await _cmAuth(req, res); if (!me) return;\n        const b = req.body || {}, cb = b.casual || {}; let casual = _cmPoll(me.uid, cb);\n        let ranked = null; try { ranked = await _rqPoll({ uid: me.uid, email: _rkEmail(me.email) }, b.ranked || {}); } catch (e) { /* 下一次再看 */ }\n        if (!_cmFlow.live(me.uid, cb)) casual = _cmIdle();   // ⭐v2.36 等積分賽那邊的期間，一般對戰這一輪取消了\n        res.json({ ...casual, ranked });\n",
    "\n        const me = await _cmAuth(req, res); if (!me) return;\n        const b = req.body || {}, casual = _cmPoll(me.uid, b.casual || {});\n        let ranked = null; try { ranked = await _rqPoll({ uid: me.uid, email: _rkEmail(me.email) }, b.ranked || {}); } catch (e) { /* 下一次再看 */ }\n        res.json({ ...casual, ranked });\n"
   ],
   [
    "\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 那個分頁的這一輪已經結束 ⇒ 接受、拒絕都不算\n        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now(), body));\n        const _cg = _rkCfgGen;\n",
    "\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 那個分頁的這一輪已經結束 ⇒ 接受、拒絕都不算\n        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now()));\n        const _cg = _rkCfgGen;\n"
   ],
   [
    "\n        const _sg = _rkSeasonGen;\n        const _again = (error) => (_rqFlow.live(me.uid, body) ? res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error }) : res.json(_rqIdle()));   // ⭐v2.36 那個分頁關了 ⇒ 不回別的分頁的配對\n        const _se0 = (!_rkDisabled(cfg0) && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;\n        if (_se0 === undefined) return _again('讀取賽季失敗，請再按一次');\n        // ⭐v1.95 等待之後同一判準（設定或賽季改過 ⇒ 重讀）\n        const _ctx = await _rkCtxAfterWait(cfg0, _cg, _se0, _sg);\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 等待期間那個分頁關了\n        if (!_ctx || _ctx.season === undefined) return _again('積分賽設定剛更新，請再按一次');\n        const _se = _ctx.season;\n",
    "\n        const _sg = _rkSeasonGen;\n        const _se0 = (!_rkDisabled(cfg0) && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;\n        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n        // ⭐v1.95 等待之後同一判準（設定或賽季改過 ⇒ 重讀）\n        const _ctx = await _rkCtxAfterWait(cfg0, _cg, _se0, _sg);\n        if (!_ctx || _ctx.season === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '積分賽設定剛更新，請再按一次' });\n        const _se = _ctx.season;\n"
   ],
   [
    "\n        const now = Date.now();   // 等待之後的時間\n        _rqSweep(now);\n",
    "\n        const now = Date.now();   // 等待之後的時間\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 等待期間那個分頁關了\n        _rqSweep(now);\n"
   ],
   [
    "\n        if (!_rqFlow.live(me.uid, body)) return _gone();   // ⭐v2.25 回報的那個分頁已經結束這一輪\n        const _v = (c, t) => (_rqFlow.live(me.uid, body) ? _rqView(me.uid, c, t) : _rqIdle());   // ⭐v2.36 等待之後回的狀態：回報的分頁已經結束 ⇒ 不給別的分頁的\n        const _stale = async (t) => res.status(409).json({ ...(await _rqViewAuto(me.uid, t, body)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n",
    "\n        if (!_rqFlow.live(me.uid, body)) return _gone();   // ⭐v2.25 回報的那個分頁已經結束這一輪\n        const _stale = async (t) => res.status(409).json({ ...(await _rqViewAuto(me.uid, t)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n"
   ],
   [
    "\n          if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n          return res.status(503).json({ ...(await _rqViewAuto(me.uid, now, body)), error: '房間確認中，請稍候', code: 'ranked-pending' });\n        }\n",
    "\n          if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n          return res.status(503).json({ ...(await _rqViewAuto(me.uid, now)), error: '房間確認中，請稍候', code: 'ranked-pending' });\n        }\n"
   ],
   [
    "\n          if (m.phase === 'cancelled') { try { await _rqVoidIfCommitted(m, now, cfg); } catch (e) { /* 雙方下次排隊結算時會作廢 */ } }\n          return res.status(409).json({ ..._v(cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n",
    "\n          if (m.phase === 'cancelled') { try { await _rqVoidIfCommitted(m, now, cfg); } catch (e) { /* 雙方下次排隊結算時會作廢 */ } }\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n"
   ],
   [
    "\n        now = Date.now();\n        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._v(cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.97 停用或這個人看不到積分賽 ⇒ 在任何 DB 工作（讀房間）之前就取消（停用時建房端點零 DB；上一次寫入結果不明的那一筆是未交付，之後雙方排隊結算時作廢）\n",
    "\n        now = Date.now();\n        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.97 停用或這個人看不到積分賽 ⇒ 在任何 DB 工作（讀房間）之前就取消（停用時建房端點零 DB；上一次寫入結果不明的那一筆是未交付，之後雙方排隊結算時作廢）\n"
   ],
   [
    "\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.status(409).json({ ..._v(cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n        }\n",
    "\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n        }\n"
   ],
   [
    "\n        const cfgR = _ctx ? _ctx.cfg : cfg;\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._v(cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        if (!_rqFlow.live(me.uid, body)) { m.phase = 'create'; m.confirmCode = null; return _gone(); }   // ⭐v2.25 讀房間的期間那個分頁關了 ⇒ 不寫入，讓接手的分頁自己開房\n",
    "\n        const cfgR = _ctx ? _ctx.cfg : cfg;\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        if (!_rqFlow.live(me.uid, body)) { m.phase = 'create'; m.confirmCode = null; return _gone(); }   // ⭐v2.25 讀房間的期間那個分頁關了 ⇒ 不寫入，讓接手的分頁自己開房\n"
   ],
   [
    "\n            try { await _rqVoidIfCommitted(m, now, cfgR); } catch (e) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._v(cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n          }\n",
    "\n            try { await _rqVoidIfCommitted(m, now, cfgR); } catch (e) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n          }\n"
   ],
   [
    "\n            try { await _rqVoidIfCommitted(m, m.doneAt, cfg); } catch (e2) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._v(cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });\n          }\n",
    "\n            try { await _rqVoidIfCommitted(m, m.doneAt, cfg); } catch (e2) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });\n          }\n"
   ],
   [
    "\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._v(cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        // ⭐v1.97 交付：先以條件寫入把資料庫那一筆標成已交付（dlv:0 → 1；與未交付的作廢互斥），成功才把房號交給雙方\n",
    "\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        // ⭐v1.97 交付：先以條件寫入把資料庫那一筆標成已交付（dlv:0 → 1；與未交付的作廢互斥），成功才把房號交給雙方\n"
   ],
   [
    "\n          m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._v(cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n",
    "\n          m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n"
   ],
   [
    "\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._v(cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        m.commitUnknown = false;\n",
    "\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        m.commitUnknown = false;\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.768';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.768';\n",
    "\n */\nexport const VERSION = '6.767';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.768\n",
  "pairs": [
   [
    "6.768\n",
    "6.767\n"
   ]
  ]
 }
};

export function revertV6768IfPresent(path, source) {
  const edit = V6768_EDITS[path];
  let text = revertV6769IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6768 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
