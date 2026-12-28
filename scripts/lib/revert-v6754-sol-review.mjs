// v6.754 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.753）。
//   歷史守衛的還原鏈由新到舊：revert-v6753 先呼叫本檔，把 v6.754 的改動退回 v6.753。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6773Tail } from './tourn-fp-v6773.mjs';
import { revertV6755IfPresent } from './revert-v6755-match-hub.mjs';

export const V6754_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.754';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.754';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.753';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    try {\n      const doc = await getSupportPokemonCol().findOne({ _id: 'supportPokemon' }, { maxTimeMS: 60000 });\n      return new Set((doc && Array.isArray(doc.names) ? doc.names : []).map((x) => String(x)));\n",
  "pairs": [
   [
    "\n    try {\n      const doc = await getSupportPokemonCol().findOne({ _id: 'supportPokemon' }, { maxTimeMS: 60000 });\n      return new Set((doc && Array.isArray(doc.names) ? doc.names : []).map((x) => String(x)));\n",
    "\n    try {\n      const doc = await getSupportPokemonCol().findOne({ _id: 'supportPokemon' });\n      return new Set((doc && Array.isArray(doc.names) ? doc.names : []).map((x) => String(x)));\n"
   ],
   [
    "\n      if (_rulesCache.rules && now - _rulesCache.at < 30000) return _rulesCache.rules;\n      const rules = await TRULES.find({ enabled: { $ne: false } }, { maxTimeMS: 60000 }).sort({ priority: 1 }).toArray();\n      _rulesCache = { at: now, rules };\n",
    "\n      if (_rulesCache.rules && now - _rulesCache.at < 30000) return _rulesCache.rules;\n      const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();\n      _rulesCache = { at: now, rules };\n"
   ],
   [
    "\n        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });\n        const rules = await TRULES.find({ enabled: { $ne: false } }, { maxTimeMS: 60000 }).sort({ priority: 1 }).toArray();\n        const target = rules.find((r) => String(r._id) === ruleId);\n",
    "\n        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });\n        const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();\n        const target = rules.find((r) => String(r._id) === ruleId);\n"
   ],
   [
    "\n          //   搬過去會變成「總表一份、明細一份」兩套口徑，同一副牌會被分到不同原型。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          let _nt = 0;\n          for await (const a of _cursor) {\n            scannedSrc++;\n",
    "\n          //   搬過去會變成「總表一份、明細一份」兩套口徑，同一副牌會被分到不同原型。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n            scannedSrc++;\n"
   ],
   [
    "\n            scannedSrc++;\n            const deckByUid = new Map();\n            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);\n            for (const m of (a.matches || [])) {\n              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）\n              const _yt = adminScanYield(++_nt); if (_yt) { await _yt; if (_heavy.check) _heavy.check(); }   // ⭐v2.25 逐場讓路並看時間上限（以前錦標賽這一段沒有）\n              for (const uid of [m.p1uid, m.p2uid]) {\n                if (!uid) continue;\n                const entries = deckByUid.get(String(uid));\n                if (!entries || !entries.length) continue;\n                absorb(entries, tournSideResult(m.winnerUid, uid));\n",
    "\n            scannedSrc++;\n            const deckByUid = new Map();\n            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);\n            for (const m of (a.matches || [])) {\n              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）\n              for (const uid of [m.p1uid, m.p2uid]) {\n                if (!uid) continue;\n                const entries = deckByUid.get(String(uid));\n                if (!entries || !entries.length) continue;\n                absorb(entries, tournSideResult(m.winnerUid, uid));\n"
   ],
   [
    "\n\n        if (_heavy.check) _heavy.check();   // ⭐v2.25 進入彙整、排序之前再看一次\n        // 眾數張數（只在「有放這張卡」的牌組內取）＋ 代表印刷版本 id\n",
    "\n\n        // 眾數張數（只在「有放這張卡」的牌組內取）＋ 代表印刷版本 id\n"
   ],
   [
    "\n        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });\n        const rules = (await TRULES.find({ enabled: { $ne: false } }, { maxTimeMS: 60000 }).sort({ priority: 1 }).toArray());\n        const mk = () => ({ usage: 0, wins: 0, losses: 0, draws: 0 });\n",
    "\n        if (!nameMap.size) return res.status(503).json({ error: '伺服器卡名對照尚未載入，稍後再試' });\n        const rules = (await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray());\n        const mk = () => ({ usage: 0, wins: 0, losses: 0, draws: 0 });\n"
   ],
   [
    "\n          //   同樣改 cursor 逐筆，不把含 deckEntries 的整批歸檔 toArray 進記憶體。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          let _nt = 0;\n          for await (const a of _cursor) {\n            scanned.tournEvents++;\n",
    "\n          //   同樣改 cursor 逐筆，不把含 deckEntries 的整批歸檔 toArray 進記憶體。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n            scanned.tournEvents++;\n"
   ],
   [
    "\n            scanned.tournEvents++;\n            const deckByUid = new Map();\n            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);\n            for (const m of (a.matches || [])) {\n              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）\n              const _yt = adminScanYield(++_nt); if (_yt) { await _yt; if (_heavy.check) _heavy.check(); }   // ⭐v2.25 逐場讓路並看時間上限（以前錦標賽這一段沒有）\n              for (const uid of [m.p1uid, m.p2uid]) {\n                if (!uid) continue;\n                const entries = deckByUid.get(String(uid));\n                if (!entries || !entries.length) continue;\n                scanned.tournDecks++;\n",
    "\n            scanned.tournEvents++;\n            const deckByUid = new Map();\n            for (const p of (a.players || [])) if (p && p.uid) deckByUid.set(String(p.uid), p.deckEntries || []);\n            for (const m of (a.matches || [])) {\n              if (!archTournMatchCounts(m)) continue;   // v159-arch-noshow（原：非 bye、有勝方）\n              for (const uid of [m.p1uid, m.p2uid]) {\n                if (!uid) continue;\n                const entries = deckByUid.get(String(uid));\n                if (!entries || !entries.length) continue;\n                scanned.tournDecks++;\n"
   ],
   [
    "\n        const [pokeNames, supportNames] = await Promise.all([getPokemonNameSet(), getSupportPokemonNames()]);\n        if (_heavy.check) _heavy.check();\n        const pack = (bucket) => {\n",
    "\n        const [pokeNames, supportNames] = await Promise.all([getPokemonNameSet(), getSupportPokemonNames()]);\n        const pack = (bucket) => {\n"
   ],
   [
    "\n    invalidateRulesCache();\n    return TRULES.find({ enabled: { $ne: false } }, { maxTimeMS: 60000 }).sort({ priority: 1 }).toArray();\n  }\n",
    "\n    invalidateRulesCache();\n    return TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();\n  }\n"
   ],
   [
    "\n    const cur = db.collection('tournamentMatches').find({ eventId, status: 'done' },\n      { projection: { round: 1, idx: 1, 'finalState.firstPlayerIdx': 1 }, maxTimeMS: 120000 });\n    for await (const tm of cur) {\n",
    "\n    const cur = db.collection('tournamentMatches').find({ eventId, status: 'done' },\n      { projection: { round: 1, idx: 1, 'finalState.firstPlayerIdx': 1 } });\n    for await (const tm of cur) {\n"
   ],
   [
    "\n      // 與 deck-archetype-stats 同一份查詢（啟用中、依 priority）——不走 30 秒規則快取，規則一改立刻反映\n      const rules = await TRULES.find({ enabled: { $ne: false } }, { maxTimeMS: 60000 }).sort({ priority: 1 }).toArray();\n      const mkBucket = () => ({ usage: {}, pairs: {}, turnOrder: {} });   // v159：turnOrder[原型] = { first:[勝,負,和], second:[勝,負,和] }\n",
    "\n      // 與 deck-archetype-stats 同一份查詢（啟用中、依 priority）——不走 30 秒規則快取，規則一改立刻反映\n      const rules = await TRULES.find({ enabled: { $ne: false } }).sort({ priority: 1 }).toArray();\n      const mkBucket = () => ({ usage: {}, pairs: {}, turnOrder: {} });   // v159：turnOrder[原型] = { first:[勝,負,和], second:[勝,負,和] }\n"
   ],
   [
    "\n        finally { if (_bud) _archTurnBusy = false; }\n        if (_heavy.check) _heavy.check();\n        scanned.tournTurnEventsMissing = tt.missing;\n",
    "\n        finally { if (_bud) _archTurnBusy = false; }\n        scanned.tournTurnEventsMissing = tt.missing;\n"
   ],
   [
    "\n\n    // >>> v225-room-create-fresh\n    // ⭐v2.25 建房抽到用過的房號（站長 2026-12-23 回報：積分賽進房看到別人以前的聊天）。\n    //   房號只有 4 碼（約 105 萬種），打完的房間又保留 90 天；核心的建房是「有就蓋掉」，前端以為撞號會失敗換一個，其實從來沒有失敗過 ⇒\n    //   新房間接手了舊房間：看得到舊聊天，沒被蓋到的舊設定（私密、練習模式）和建立時間也留著，舊紀錄則被蓋掉。\n    //   現在：這個房號還有房間 ⇒ 回 409（既有前端本來就會換一個房號再試）；沒有房間 ⇒ 建好之後先清掉可能殘留的聊天再回應。\n    //   只在建房那一次（沒有帶版本、狀態是等待中、還沒有盤面）查一筆、刪一次（都走索引）；對戰中的寫入、輪詢只多一個布林判斷。出錯 ⇒ 照舊放行。\n    try {\n      const _rcMw = async (req, res, next) => {\n        try {\n          const b = req && req.method === 'PUT' ? req.body : null;\n          if (!b || typeof b !== 'object' || b.expectedVersion !== undefined || b.patchProto !== undefined || !b.data || b.data.status !== 'lobby' || b.data.gameState != null) return next();\n          if (!(req.headers && req.headers.authorization)) return next();   // 沒登入 ⇒ 交給核心擋\n          const m = /^\\/api\\/rooms\\/([A-Za-z0-9]{1,12})$/.exec(String(req.originalUrl || req.url || '').split('?')[0]);\n          if (!m) return next();\n          const code = m[1].toUpperCase(), old = await db.collection('rooms').findOne({ _id: code }, { projection: { _version: 1, status: 1, hostUid: 1, updatedAt: 1 } });\n          // 同一個建房請求被瀏覽器重送（同房主、剛建好、還沒人動過）⇒ 照舊放行，不留下孤兒房\n          if (old && old.status === 'lobby' && old._version === 1 && old.hostUid && old.hostUid === b.data.hostUid && Date.now() - old.updatedAt < 120000) return next();\n          if (old) return res.status(409).json({ conflict: true, currentVersion: old._version ?? null, room: null });\n          // 核心真的建好了才清（沒通過驗證的請求不會動到資料）；清完才回應 ⇒ 不會刪到新房間的聊天\n          const send = res.json.bind(res);\n          res.json = (o) => { if (!o || o.ok !== true) return send(o); db.collection('messages').deleteMany({ roomCode: code }).catch(() => {}).then(() => send(o)); return res; };\n        } catch (_e) { /* 照舊放行 */ }\n        return next();\n      };\n      app.use(_rcMw);\n      // 搬到核心路由之前（同上面幾支的手法）；搬不動 ⇒ 維持原本行為\n      const st = (app._router && app._router.stack) || (app.router && app.router.stack) || [];\n      const mi = st.map((l) => l && l.handle).lastIndexOf(_rcMw), fr = st.findIndex((l) => !!(l && l.route)), ok = mi > 0 && fr >= 0 && fr < mi;\n      if (ok) st.splice(fr, 0, st.splice(mi, 1)[0]);\n      console.log('[rooms] create-fresh middleware (v2.25) hoisted=' + ok);\n    } catch (e) { console.warn('[rooms] create-fresh 啟用失敗,略過(不影響服務):', e && e.message); }\n    // <<< v225-room-create-fresh\n\n    // >>> PTCG-FRIENDS-BLOCK-START  (守衛 test-v6282-friends-p0.mjs 會把這一段抽出來實跑)\n",
    "\n\n    // >>> PTCG-FRIENDS-BLOCK-START  (守衛 test-v6282-friends-p0.mjs 會把這一段抽出來實跑)\n"
   ],
   [
    "\n        { $group: { _id: '$email', name: { $first: '$name' } } },\n      ], { hint: FR_REG_IDX, allowDiskUse: false, maxTimeMS: 60000 }).toArray();\n      let k = 0;\n",
    "\n        { $group: { _id: '$email', name: { $first: '$name' } } },\n      ], { hint: FR_REG_IDX, allowDiskUse: false }).toArray();\n      let k = 0;\n"
   ],
   [
    "\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-2、P2-3）配對流程身分的唯一一份判準：一般自動配對與積分賽共用（各自一個實例）。只看記憶體，不增加任何查詢。\n    //   前端每次開始配對產生一個代號 cid＝「分頁代號-第幾次」，之後這一輪的每個請求都帶上（加入、接受／拒絕、建房回報、取消）。\n    //   ⭐v2.25（Sol 6.2 複審 v6.753 P2-1、P2-2）規則收斂成一條：每個分頁記一個「結束線」cut（到第幾次為止都已經結束）。\n    //     ・分頁開始第 n 次 ⇒ 第 n-1 次以前都結束；取消第 n 次（自動或手動）⇒ 第 n 次以前都結束。\n    //     ・已經結束的那一輪，不管哪一種請求、什麼時候才到，一律不可以再改任何狀態（over()）。每個端點都要在改狀態之前問 live()。\n    //   取消帶 cid ⇒ 自動清理（關頁、換帳號、遲到的回應、自動流程失敗）：只取消那一次加入，別的分頁不受影響。\n    //   取消帶 mcid ⇒ 玩家自己按的：不管哪個分頁排的都取消；但那一輪早就結束了（同一個分頁已經重新開始過）⇒ 這個取消是晚到的，不動。\n    //   都沒帶 ⇒ 舊版網頁：一律有效、取消就全部取消。更舊的代號沒有次序 ⇒ 當成只有一次。\n    //   加入：在第一個等待點之前 begin()，之後每個等待點後看 f.dead；排進去、或發現已經在排，都用 take() 接手（依到達順序，後到的分頁為準，跟誰先等完無關）；結束一定要 end()。\n    function _mqFlow(queue, byUid, matches) {\n      const CUT_MAX = 5000, CUT_KEEP_MS = 10 * 60 * 1000;   // 請求不可能晚到 10 分鐘以上 ⇒ 舊的結束線可以丟；全部最多 5000 條\n      const cut = new Map(), joining = new Map(); let seq = 0;   // cut：uid|分頁 → { n, at }（最近動到的在最後）；joining：uid → 加入途中的流程\n      const id = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : '');\n      const part = (c) => { const x = /^(.+)-([0-9a-z]{1,8})$/.exec(c); return x ? [x[1], parseInt(x[2], 36)] : [c, 1]; };\n      const over = (uid, c) => { if (!c) return false; const [tab, n] = part(c), k = cut.get(uid + '|' + tab); return !!k && n <= k.n; };\n      const close = (uid, tab, n) => {\n        const key = uid + '|' + tab, old = cut.get(key), at = Date.now();\n        cut.delete(key); cut.set(key, { n: Math.max(n, old ? old.n : 0), at });\n        for (const [k, v] of cut) { if (cut.size <= CUT_MAX && at - v.at <= CUT_KEEP_MS) break; cut.delete(k); }\n      };\n      const side = (uid) => { const m = matches.get(byUid.get(uid)); return m ? (m.a.uid === uid ? m.a : m.b) : queue.get(uid); };\n",
    "\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-2、P2-3）配對流程身分的唯一一份判準：一般自動配對與積分賽共用（各自一個實例）。只看記憶體，不增加任何查詢。\n    //   前端每次開始配對產生一個代號 cid＝「分頁代號-第幾次」，加入時帶上：\n    //     ・取消帶 cid ⇒ 自動清理（關頁、換帳號、遲到的回應）：只取消那一次加入；同帳號別的分頁、剛重新開始的配對不受影響。\n    //     ・取消帶 mcid ⇒ 玩家自己按的（或自動流程失敗）：不管哪個分頁排的都取消；唯一例外是「同一個分頁、更晚開始的那一次」⇒ 這個取消是晚到的，不動。\n    //     ・都沒帶 ⇒ 舊版網頁：一律取消。\n    //   加入：在第一個等待點之前 begin()，之後每個等待點後看 f.dead；排進去、或發現已經在排，都用 take() 接手（依到達順序，後到的分頁為準，跟誰先等完無關）；結束一定要 end()。\n    function _mqFlow(queue, byUid, matches) {\n      const left = new Set(), joining = new Map(); let seq = 0;   // left：uid|代號（取消比加入先到）；joining：uid → 加入途中的流程\n      const id = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : '');\n      const part = (c) => { const x = /^(.+)-([0-9a-z]{1,8})$/.exec(c || ''); return x ? [x[1], parseInt(x[2], 36)] : null; };\n      const newer = (c, than) => { const a = part(c), b = part(than); return !!a && !!b && a[0] === b[0] && a[1] > b[1]; };\n      const side = (uid) => { const m = matches.get(byUid.get(uid)); return m ? (m.a.uid === uid ? m.a : m.b) : queue.get(uid); };\n"
   ],
   [
    "\n        begin(uid, body) {\n          const cid = id(body && body.cid), f = { uid, cid, n: ++seq, killed: false, get dead() { return this.killed || over(uid, cid); } };\n          if (cid && !f.dead) { const [tab, n] = part(cid); if (n > 1) close(uid, tab, n - 1); }\n          if (!joining.has(uid)) joining.set(uid, new Set());\n",
    "\n        begin(uid, body) {\n          const cid = id(body && body.cid), f = { uid, cid, n: ++seq, dead: !!cid && left.has(uid + '|' + cid) };\n          if (!joining.has(uid)) joining.set(uid, new Set());\n"
   ],
   [
    "\n        end(f) { const s = f && joining.get(f.uid); if (s) { s.delete(f); if (!s.size) joining.delete(f.uid); } },\n        /** 這個請求屬於還沒結束的那一輪嗎？接受、拒絕、建房回報在改任何狀態之前都要問；中間有等待 ⇒ 等完再問一次。 */\n        live(uid, body) { return !over(uid, id(body && body.cid)); },\n        /** 佇列那一份與配對裡的複本一起換（只換一份的話，配對取消後回到佇列又變回舊代號）。 */\n        take(f) { if (f.dead) return; for (const e of [queue.get(f.uid), side(f.uid)]) if (e && f.n >= (e.fn || 0)) { e.cid = f.cid; e.fn = f.n; } },\n        /** 玩家在這個分頁按了接受 ⇒ 之後以這個分頁為準（別的分頁關掉不影響）。舊版網頁不帶代號 ⇒ 不變。 */\n        adopt(uid, body) { const cid = id(body && body.cid); if (cid) this.take({ uid, cid, n: ++seq, dead: over(uid, cid) }); },\n        /** 這次取消要不要動目前的排隊／配對。加入途中、該被這次取消的流程一併作廢。 */\n        leave(uid, body) {\n          const cid = id(body && body.cid), mc = cid ? '' : id(body && body.mcid), c = cid || mc, late = !!mc && over(uid, mc);\n          if (c) { const [tab, n] = part(c); close(uid, tab, n); }\n          if (late) { const x = side(uid); return !!x && over(uid, x.cid); }   // 晚到的取消不動新的；但排著的那一筆本身就屬於已結束的一輪（請求亂序）⇒ 清掉，不留幽靈\n          const hit = (x) => (cid ? x === cid : true);\n          const stop = (x) => { if (x && x !== c) { const [tab, n] = part(x); close(uid, tab, n); } };   // 玩家自己按的 ⇒ 被一起取消的別的分頁那一輪也算結束\n          for (const f of joining.get(uid) || []) if (hit(f.cid)) { f.killed = true; stop(f.cid); }\n          const e = side(uid);\n          if (e && hit(e.cid || '')) stop(e.cid);\n          return e ? hit(e.cid || '') || over(uid, e.cid) : !cid;\n        },\n",
    "\n        end(f) { const s = f && joining.get(f.uid); if (s) { s.delete(f); if (!s.size) joining.delete(f.uid); } },\n        /** 佇列那一份與配對裡的複本一起換（只換一份的話，配對取消後回到佇列又變回舊代號）。 */\n        take(f) { for (const e of [queue.get(f.uid), side(f.uid)]) if (e && f.n >= (e.fn || 0)) { e.cid = f.cid; e.fn = f.n; } },\n        /** 玩家在這個分頁按了接受 ⇒ 之後以這個分頁為準（別的分頁關掉不影響）。舊版網頁不帶代號、或那個分頁已經取消（接受晚到）⇒ 不變。 */\n        adopt(uid, body) { const cid = id(body && body.cid); if (cid && !left.has(uid + '|' + cid)) this.take({ uid, cid, n: ++seq }); },\n        /** 這次取消要不要動目前的排隊／配對。加入途中、該被這次取消的流程一併作廢。 */\n        leave(uid, body) {\n          const cid = id(body && body.cid), mc = cid ? '' : id(body && body.mcid), hit = (c) => (cid ? c === cid : !(mc && newer(c, mc)));\n          if (cid || mc) { left.add(uid + '|' + (cid || mc)); if (left.size > 5000) left.delete(left.values().next().value); }\n          for (const f of joining.get(uid) || []) if (hit(f.cid)) f.dead = true;\n          const e = side(uid);\n          return e ? hit(e.cid || '') : !cid;\n        },\n"
   ],
   [
    "\n        const now = Date.now();\n        if (!_cmFlow.live(me.uid, req.body)) return res.json(_cmIdle());   // ⭐v2.25 這個分頁的這一輪已經結束 ⇒ 不顯示別的分頁的配對\n        const e = _cmQueue.get(me.uid);\n",
    "\n        const now = Date.now();\n        const e = _cmQueue.get(me.uid);\n"
   ],
   [
    "\n        const m = _cmMatches.get(String(body.matchId || ''));\n        if (!_cmFlow.live(me.uid, body)) return res.json(_cmIdle());   // ⭐v2.25 那個分頁的這一輪已經結束（關頁、取消後才送到）⇒ 接受、拒絕都不算\n        if (!m || _cmByUid.get(me.uid) !== m.id || m.phase !== 'accept') return res.json(_cmView(me.uid, now));\n",
    "\n        const m = _cmMatches.get(String(body.matchId || ''));\n        if (!m || _cmByUid.get(me.uid) !== m.id || m.phase !== 'accept') return res.json(_cmView(me.uid, now));\n"
   ],
   [
    "\n        const m = _cmMatches.get(String(body.matchId || ''));\n        if (!_cmFlow.live(me.uid, body) || !m || m.hostUid !== me.uid || m.phase !== 'create') return res.status(409).json({ ...(_cmFlow.live(me.uid, body) ? _cmView(me.uid, now) : _cmIdle()), error: '這場配對已經失效', code: 'casual-match-stale' });\n        if (!CM_ROOM_RE.test(code)) return res.status(400).json({ casualMatchApi: 1, error: '房號格式不正確', code: 'casual-match-room' });\n",
    "\n        const m = _cmMatches.get(String(body.matchId || ''));\n        if (!m || m.hostUid !== me.uid || m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        if (!CM_ROOM_RE.test(code)) return res.status(400).json({ casualMatchApi: 1, error: '房號格式不正確', code: 'casual-match-room' });\n"
   ],
   [
    "\n        if (m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間的這段時間配對逾時／被取消\n        if (!_cmFlow.live(me.uid, body)) return res.status(409).json({ ..._cmIdle(), error: '這場配對已經失效', code: 'casual-match-stale' });   // ⭐v2.25 讀房間的這段時間，回報的那個分頁關了\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n",
    "\n        if (m.phase !== 'create') return res.status(409).json({ ..._cmView(me.uid, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間的這段時間配對逾時／被取消\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n"
   ],
   [
    "\n              eventName: String(a.eventName || '錦標賽').slice(0, 60), kind, place, points, status: 'pending', finishedAt: a.finishedAt, createdAt: now } }, { upsert: true });\n            if (_rkApCur && a.finishedAt <= _rkApCur.at) _rkApCur.late.add(email);   // ⭐v2.25 補開了比入帳斷點更早的單子\n            made++;\n",
    "\n              eventName: String(a.eventName || '錦標賽').slice(0, 60), kind, place, points, status: 'pending', finishedAt: a.finishedAt, createdAt: now } }, { upsert: true });\n            made++;\n"
   ],
   [
    "\n    //   ⭐v2.24（Sol 6.2 複審 v6.752 P3-1）分批依「賽事結束時間＋_id」，不再依 _id（以前跨批會讓較晚的獎勵先用掉每季上限）。\n    //     同一人前一張這次沒入帳 ⇒ 後面的也留到下次。\n    //   ⭐v2.25（Sol 6.2 複審 v6.753 P2-3）一次最多就是一批（5000 張），不再為了補齊舊單另外查（以前每 500 人又各讀最多 5000 張）。改成記住「這一輪前面已經有單子沒入帳的人」（late）：\n    //     從斷點往後時，這些人較晚的單子先跳過，等下一輪從頭開始時依時間一起做 ⇒ 順序不亂、不多讀。late 和斷點放在一起（重啟就一起沒了 ⇒ 從頭開始）；掃描補開了比斷點更早的單子，也把那個人加進 late。\n    const RK_RW_APPLY_PAGE = 5000, RK_RW_PROJ = { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 }, RK_RW_ORDER = { finishedAt: 1, _id: 1 };\n    let _rkApCur = null;   // { sid, at, id, late: Set<email> }\n    async function _rkRewardApply(cfg, season, now, strict) {\n      let n = 0, last = !strict && _rkApCur && _rkApCur.sid === season._id ? _rkApCur : null;\n      const late = last ? last.late : new Set(), base = { status: 'pending', seasonId: season._id };\n      for (;;) {\n",
    "\n    //   ⭐v2.24（Sol 6.2 複審 v6.752 P3-1）分批依「賽事結束時間＋_id」，不再依 _id（以前跨批會讓較晚的獎勵先用掉每季上限）。\n    //     接著上次斷點往後時，前面那批可能還有同一人的舊單 ⇒ 把這批可入帳的人等待中的單子一次補齊再照時間做；同一人前一張這次沒入帳 ⇒ 後面的也留到下次。\n    const RK_RW_APPLY_PAGE = 5000, RK_RW_PROJ = { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 }, RK_RW_ORDER = { finishedAt: 1, _id: 1 };\n    let _rkApCur = null;   // { sid, at, id }\n    async function _rkRewardApply(cfg, season, now, strict) {\n      let n = 0, last = !strict && _rkApCur && _rkApCur.sid === season._id ? _rkApCur : null;\n      const resumed = !!last, base = { status: 'pending', seasonId: season._id };\n      for (;;) {\n"
   ],
   [
    "\n        const more = all.length >= RK_RW_APPLY_PAGE;\n        if (all.length) { const z = all[all.length - 1]; last = { sid: season._id, at: z.finishedAt, id: z._id, late }; n += await _rkRewardApplyPage(cfg, season, now, strict, all, late); }\n        if (!strict) { _rkApCur = more ? last : null; return n; }\n",
    "\n        const more = all.length >= RK_RW_APPLY_PAGE;\n        if (all.length) { const z = all[all.length - 1]; last = { sid: season._id, at: z.finishedAt, id: z._id }; n += await _rkRewardApplyPage(cfg, season, now, strict, all, resumed); }\n        if (!strict) { _rkApCur = more ? last : null; return n; }\n"
   ],
   [
    "\n    }\n    /** late：這一輪到目前為止有單子沒入帳的人（會加上這一批的）；他們較晚的單子不可以先入帳。 */\n    async function _rkRewardApplyPage(cfg, season, now, strict, all, late) {\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set(), paid = [];\n",
    "\n    }\n    async function _rkRewardApplyPage(cfg, season, now, strict, all, resumed) {\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set(), paid = [];\n"
   ],
   [
    "\n      //   只讀這些人的入帳紀錄、分批一次讀；沒有這種人 ⇒ 不多查\n      const had = new Set(), want = new Set(paid.length ? all.map((x) => x._id) : []);   // 只留這一批的單號，不把整份入帳紀錄放進記憶體\n      for (let i = 0; i < paid.length; i += 500) for (const p of await db.collection(RK_PLAYER_COLL).find({ _id: { $in: paid.slice(i, i + 500) } }, { projection: { 'rewardIds.id': 1 } }).toArray()) for (const x of p.rewardIds || []) if (want.has(x.id)) had.add(x.id);\n      const list = all.filter((x) => can.has(x.email) || had.has(x._id));   // 查詢已經依時間＋_id 排好\n      for (const x of all) if (!can.has(x.email) && !had.has(x._id)) late.add(x.email);\n      if (!list.length) return 0;\n",
    "\n      //   只讀這些人的入帳紀錄、分批一次讀；沒有這種人 ⇒ 不多查\n      const had = new Set();\n      for (let i = 0; i < paid.length; i += 500) for (const p of await db.collection(RK_PLAYER_COLL).find({ _id: { $in: paid.slice(i, i + 500) } }, { projection: { 'rewardIds.id': 1 } }).toArray()) for (const x of p.rewardIds || []) had.add(x.id);\n      let src = all;\n      if (resumed && can.size) {\n        src = all.filter((x) => !can.has(x.email));\n        const who = [...can];\n        for (let i = 0; i < who.length; i += 500) src.push(...await db.collection(RK_REWARD_COLL).find({ email: { $in: who.slice(i, i + 500) }, seasonId: season._id, status: 'pending' }, { projection: RK_RW_PROJ }).sort(RK_RW_ORDER).limit(RK_RW_APPLY_PAGE).toArray());   // {email, seasonId} 索引\n      }\n      const list = src.filter((x) => can.has(x.email) || had.has(x._id)).sort((x, y) => (x.finishedAt || 0) - (y.finishedAt || 0) || (x._id < y._id ? -1 : 1));\n      if (!list.length) return 0;\n"
   ],
   [
    "\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } }).limit(5000).toArray();   // 走 status 索引；平常是 0～幾筆\n      if (mid.length >= 5000) { if (strict) throw Object.assign(new Error('too many pending matches'), { rkMsg: '還沒結算完成的比賽太多' }); for (const x of list) late.add(x.email); return 0; }   // ⭐v2.23 名單不完整 ⇒ 不入帳\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n",
    "\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } }).limit(5000).toArray();   // 走 status 索引；平常是 0～幾筆\n      if (mid.length >= 5000) { if (strict) throw Object.assign(new Error('too many pending matches'), { rkMsg: '還沒結算完成的比賽太多' }); return 0; }   // ⭐v2.23 名單不完整 ⇒ 不入帳\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n"
   ],
   [
    "\n      let n = 0;\n      for (const rw of list) {\n",
    "\n      let n = 0;\n      const later = new Set();   // 這次有一張沒入帳的人\n      for (const rw of list) {\n"
   ],
   [
    "\n        if (had.has(rw._id)) r = await _rkRewardOne(rw, cfg, now, bans.has(rw.email));   // 分數早就加過 ⇒ 只補記單子，不動分數，不必等\n        else if (!late.has(rw.email) && !hold.has(rw.email) && !_rkRwHold.has(rw.email) && !_rkBusyN.has(rw.email)) {\n          const p = _rkRewardOne(rw, cfg, now, bans.has(rw.email));\n",
    "\n        if (had.has(rw._id)) r = await _rkRewardOne(rw, cfg, now, bans.has(rw.email));   // 分數早就加過 ⇒ 只補記單子，不動分數，不必等\n        else if (!later.has(rw.email) && !hold.has(rw.email) && !_rkRwHold.has(rw.email) && !_rkBusyN.has(rw.email)) {\n          const p = _rkRewardOne(rw, cfg, now, bans.has(rw.email));\n"
   ],
   [
    "\n        }\n        if (r === 'wait') late.add(rw.email);\n        if (r === 'applied') n++;\n",
    "\n        }\n        if (r === 'wait') later.add(rw.email);\n        if (r === 'applied') n++;\n"
   ],
   [
    "\n      const docs = await db.collection(PROF_COLL).find({ _id: { $in: list } },\n        { projection: { _id: 1, nick: 1, avatar: 1, avatarFrame: 1, profileKey: 1 }, maxTimeMS: 60000 }).toArray();\n      for (const d of docs) {\n",
    "\n      const docs = await db.collection(PROF_COLL).find({ _id: { $in: list } },\n        { projection: { _id: 1, nick: 1, avatar: 1, avatarFrame: 1, profileKey: 1 } }).toArray();\n      for (const d of docs) {\n"
   ],
   [
    "\n    /** 名片暱稱 → 積分賽記下的 → 最近報名錦標賽的（與排行榜同一套順序）。分批查，回傳 (email) => 暱稱（查無＝''）。 */\n    async function _rkStatsNicks(emails, own, check) {\n      const all = [...new Set(emails)], prof = new Map();\n      for (let i = 0; i < all.length; i += 500) { for (const [k, v] of await _rkProfilesOf(all.slice(i, i + 500))) prof.set(k, v); if (check) check(); if (all.length > 500) await _rkStatsPause(20); }\n      const nk = (e) => (prof.get(e) || {}).nick || own(e) || '';\n      const rest = all.filter((e) => !nk(e)); let reg = () => '';\n      for (let i = 0; i < rest.length; i += 500) { reg = await _rkRegNicks(rest.slice(i, i + 500)); if (check) check(); if (rest.length > 500) await _rkStatsPause(20); }\n      return (e) => nk(e) || reg(e) || '';\n",
    "\n    /** 名片暱稱 → 積分賽記下的 → 最近報名錦標賽的（與排行榜同一套順序）。分批查，回傳 (email) => 暱稱（查無＝''）。 */\n    async function _rkStatsNicks(emails, own) {\n      const all = [...new Set(emails)], prof = new Map();\n      for (let i = 0; i < all.length; i += 500) { for (const [k, v] of await _rkProfilesOf(all.slice(i, i + 500))) prof.set(k, v); if (all.length > 500) await _rkStatsPause(20); }\n      const nk = (e) => (prof.get(e) || {}).nick || own(e) || '';\n      const rest = all.filter((e) => !nk(e)); let reg = () => '';\n      for (let i = 0; i < rest.length; i += 500) { reg = await _rkRegNicks(rest.slice(i, i + 500)); if (rest.length > 500) await _rkStatsPause(20); }\n      return (e) => nk(e) || reg(e) || '';\n"
   ],
   [
    "\n      let batch = [], seen = 0;\n      const flush = async () => { if (!batch.length) return; let k = 0; const rows = await _rkStatsEnrich(batch, nameOf); if (check) check(); for (const x of rows) { handle(x); const w = yieldAt(++k); if (w) await w; } batch = []; await _rkStatsPause(20); };\n      const cur = db.collection(RK_MATCH_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: _rkStatsMatchProj });\n",
    "\n      let batch = [], seen = 0;\n      const flush = async () => { if (!batch.length) return; let k = 0; for (const x of await _rkStatsEnrich(batch, nameOf)) { handle(x); const w = yieldAt(++k); if (w) await w; } batch = []; await _rkStatsPause(20); };\n      const cur = db.collection(RK_MATCH_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: _rkStatsMatchProj });\n"
   ],
   [
    "\n      for await (const p of db.collection(RK_PLAYER_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: { email: 1, rating: 1, rd: 1, games: 1, wins: 1, losses: 1, peakTier: 1, peakRating: 1, holds: 1, nick: 1, lastPlayedAt: 1 } })) { const w = yieldAt(++seen); if (w) await w; if (p && p.email) docs.push(p); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 }, maxTimeMS: 60000 }).limit(5000).toArray()).map((b) => b._id));\n      const own = new Map(docs.map((p) => [p.email, _rkPairNick(p) || (per.get(p.email) || {}).nick || '']));\n      const nick = await _rkStatsNicks(docs.map((p) => p.email), (e) => own.get(e) || '', check);\n      if (check) check();\n      const deckRow = ([name, d]) => ({ name, n: d.n, w: d.w, first: d.first, second: d.second });\n",
    "\n      for await (const p of db.collection(RK_PLAYER_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: { email: 1, rating: 1, rd: 1, games: 1, wins: 1, losses: 1, peakTier: 1, peakRating: 1, holds: 1, nick: 1, lastPlayedAt: 1 } })) { const w = yieldAt(++seen); if (w) await w; if (p && p.email) docs.push(p); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray()).map((b) => b._id));\n      const own = new Map(docs.map((p) => [p.email, _rkPairNick(p) || (per.get(p.email) || {}).nick || '']));\n      const nick = await _rkStatsNicks(docs.map((p) => p.email), (e) => own.get(e) || '');\n      const deckRow = ([name, d]) => ({ name, n: d.n, w: d.w, first: d.first, second: d.second });\n"
   ],
   [
    "\n    }\n    /** ⭐v2.25 賽季索引（站長 2026-12-23 同意）：整季統計只讀那一季的對局。只在後台打開統計時建一次；建不起來照樣能算，只是要多讀。 */\n    const _rkStatsIndex = _rkOnce('stats index', RK_IDX_RETRY_MS, () => db.collection(RK_MATCH_COLL).createIndex({ seasonId: 1 }, { maxTimeMS: 120000 }));\n    /** 重新整理失敗 ⇒ 原本那份還留著給一般讀取用。 */\n",
    "\n    }\n    /** 重新整理失敗 ⇒ 原本那份還留著給一般讀取用。 */\n"
   ],
   [
    "\n      const enter = app.locals && app.locals._adminHeavyEnter;   // ⭐v2.23（Sol P2-2）與牌組原型統計共用一個閘：全站一次只跑一份\n      const p = (async () => { const off = typeof enter === 'function' ? await enter() : () => {}; if (!off) throw new Error('heavy queue full'); try { await _rkStatsIndex().catch(() => false); return await _rkStatsBuild(season, cfg, off.check); } finally { off(); } })().then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n",
    "\n      const enter = app.locals && app.locals._adminHeavyEnter;   // ⭐v2.23（Sol P2-2）與牌組原型統計共用一個閘：全站一次只跑一份\n      const p = (async () => { const off = typeof enter === 'function' ? await enter() : () => {}; if (!off) throw new Error('heavy queue full'); try { return await _rkStatsBuild(season, cfg, off.check); } finally { off(); } })().then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n"
   ],
   [
    "\n    }\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-6）哪些配對不算他逃跑，分成兩本帳（⭐v2.25，Sol 複審 v6.753 P2-4：以前記在同一個最多 6 筆的陣列，不佔次數的紀錄會把已採信的擠掉，等於重新拿到次數）：\n    //   ・_rqClaims：前端回報的「自動流程失敗」。伺服器無從查證 ⇒ 要對得上他自己的配對，而且每人每小時最多採信 2 場；同一場重複回報不重複計。\n    //   ・_rqNoFault：伺服器自己看得出來的（資料庫、賽季讀不到、等超過 15 秒才走），不佔次數；每人最多留 6 筆。\n    //   都是 70 分鐘失效（冷卻最長 60 分鐘），各自最多 2000／5000 人（先清過期、再丟最舊的），只用記憶體。\n    const RQ_FAULT_CLAIMS = 2, RQ_FAULT_KEEP_MS = 70 * 60 * 1000;\n    const _rqClaims = new Map(), _rqNoFault = new Map();   // email → [{ id, at }]\n    const _rqFaultOf = (book, email, now) => (book.get(email) || []).filter((x) => now - x.at <= RQ_FAULT_KEEP_MS);\n    const _rqExcused = (email, id, now) => [_rqClaims, _rqNoFault].some((b) => _rqFaultOf(b, email, now).some((x) => x.id === id));\n    function _rqExcuse(email, id, now, claim) {\n",
    "\n    }\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-6）哪些配對不算他逃跑。伺服器自己看得出來的（建房回報被伺服器退回、等到超過 15 秒才走）直接記；\n    //   前端回報的「自動流程失敗」（進不了房、套牌失敗…）伺服器無從查證，只能有限度採信：要對得上他自己的配對，而且每人每小時最多 2 場，超過就照一般離開處理。\n    //   每人最多留 6 筆、70 分鐘失效（冷卻最長 60 分鐘）、全部最多 2000 人（先清過期、再丟最舊的），只用記憶體。\n    const RQ_FAULT_CLAIMS = 2, RQ_FAULT_KEEP_MS = 70 * 60 * 1000;\n    const _rqNoFault = new Map();   // email → [{ id, at, claim }]\n    const _rqExcused = (email, id, now) => (_rqNoFault.get(email) || []).some((x) => x.id === id && now - x.at <= RQ_FAULT_KEEP_MS);\n    function _rqExcuse(email, id, now, claim) {\n"
   ],
   [
    "\n      if (_rqExcused(email, id, now)) return true;\n      const book = claim ? _rqClaims : _rqNoFault, max = claim ? 5000 : 2000, l = _rqFaultOf(book, email, now);\n      if (claim && l.filter((x) => now - x.at < 3600000).length >= RQ_FAULT_CLAIMS) return false;\n      book.delete(email); book.set(email, claim ? [...l, { id, at: now }] : [...l, { id, at: now }].slice(-6));\n      if (book.size > max) { for (const [k, v] of book) if (v.every((x) => now - x.at > RQ_FAULT_KEEP_MS)) book.delete(k); while (book.size > max) book.delete(book.keys().next().value); }\n      return true;\n",
    "\n      if (_rqExcused(email, id, now)) return true;\n      const l = (_rqNoFault.get(email) || []).filter((x) => now - x.at <= RQ_FAULT_KEEP_MS);\n      if (claim && l.filter((x) => x.claim && now - x.at < 3600000).length >= RQ_FAULT_CLAIMS) return false;\n      _rqNoFault.delete(email); _rqNoFault.set(email, [...l, { id, at: now, claim }].slice(-6));\n      if (_rqNoFault.size > 2000) { for (const [k, v] of _rqNoFault) if (v.every((x) => now - x.at > RQ_FAULT_KEEP_MS)) _rqNoFault.delete(k); while (_rqNoFault.size > 2000) _rqNoFault.delete(_rqNoFault.keys().next().value); }\n      return true;\n"
   ],
   [
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        if (!_rqFlow.live(me.uid, req.body)) return res.json(_rqIdle());   // ⭐v2.25 這個分頁的這一輪已經結束\n        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n",
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n"
   ],
   [
    "\n        // ⭐v1.95 不是自己的配對（或已不存在）⇒ 沒有事可做：不讀設定（停用時直接呼叫也零 DB）\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 那個分頁的這一輪已經結束 ⇒ 接受、拒絕都不算\n        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now()));\n",
    "\n        // ⭐v1.95 不是自己的配對（或已不存在）⇒ 沒有事可做：不讀設定（停用時直接呼叫也零 DB）\n        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now()));\n"
   ],
   [
    "\n        const now = Date.now();   // 等待之後的時間\n        if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 等待期間那個分頁關了\n        _rqSweep(now);\n",
    "\n        const now = Date.now();   // 等待之後的時間\n        _rqSweep(now);\n"
   ],
   [
    "\n        const m = _rqMatches.get(mid);\n        const _gone = () => res.status(409).json({ ..._rqIdle(), error: '這場配對已經失效', code: 'casual-match-stale' });\n        if (!_rqFlow.live(me.uid, body)) return _gone();   // ⭐v2.25 回報的那個分頁已經結束這一輪\n        const _stale = async (t) => res.status(409).json({ ...(await _rqViewAuto(me.uid, t)), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
    "\n        const m = _rqMatches.get(mid);\n        const _stale = async (t) => res.status(409).json({ ...(await _rqViewAuto(me.uid, t)), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
   ],
   [
    "\n        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }\n        if (!_rqFlow.live(me.uid, body)) return _gone();   // ⭐v2.25 讀設定、賽季的期間那個分頁關了\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n",
    "\n        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n"
   ],
   [
    "\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        if (!_rqFlow.live(me.uid, body)) { m.phase = 'create'; m.confirmCode = null; return _gone(); }   // ⭐v2.25 讀房間的期間那個分頁關了 ⇒ 不寫入，讓接手的分頁自己開房\n        // ⭐v1.97 等待期間跨過建房的絕對期限 ⇒ 建房逾時（不寫入）\n",
    "\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        // ⭐v1.97 等待期間跨過建房的絕對期限 ⇒ 建房逾時（不寫入）\n"
   ],
   [
    "\n          if (String((req.query && req.query.tournamentOnly) || '') === '1') q.tournament = { $ne: null };\n          const official = String((req.query && req.query.official) || '') === '1';   // ⭐v2.25 只看網站官方帳號投稿的（email 只用來篩選，不會回傳）\n          if (official) q.email = 'admin@ptcg-tw-sim.com';\n          // v6.218 關鍵字搜尋：q 缺席時 qTokens=[] ⇒ 整段搜尋邏輯不執行，查詢物件與舊版完全相同。\n",
    "\n          if (String((req.query && req.query.tournamentOnly) || '') === '1') q.tournament = { $ne: null };\n          // v6.218 關鍵字搜尋：q 缺席時 qTokens=[] ⇒ 整段搜尋邏輯不執行，查詢物件與舊版完全相同。\n"
   ],
   [
    "\n          //   不同搜尋就撞成同一份快取。改放 token 原文（$regex 也一律用字串形式，雙保險）。\n          const ck = JSON.stringify([sort, page, pageSize, arche, q.tournament ? 1 : 0, qTokens, official ? 1 : 0]);\n          const hit = _dpListCache.get(ck);\n",
    "\n          //   不同搜尋就撞成同一份快取。改放 token 原文（$regex 也一律用字串形式，雙保險）。\n          const ck = JSON.stringify([sort, page, pageSize, arche, q.tournament ? 1 : 0, qTokens]);\n          const hit = _dpListCache.get(ck);\n"
   ],
   [
    "\n          // ⚠ q 欄位是**哨兵**：舊伺服器的回應沒有它，前端據此分辨「伺服器還不支援搜尋」。\n          const payload = { posts: docs.map((d) => dpPublic(d)), total, page, pageSize, q: qTokens.join(' '), coverSelection: 1, officialFilter: 1, ...(replayStats ? { replayStats: 1 } : {}) };\n          _dpListCache.set(ck, { at: Date.now(), payload });\n",
    "\n          // ⚠ q 欄位是**哨兵**：舊伺服器的回應沒有它，前端據此分辨「伺服器還不支援搜尋」。\n          const payload = { posts: docs.map((d) => dpPublic(d)), total, page, pageSize, q: qTokens.join(' '), coverSelection: 1, ...(replayStats ? { replayStats: 1 } : {}) };\n          _dpListCache.set(ck, { at: Date.now(), payload });\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\n}\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode, ...(flow ? { cid: flow.cid } : {}) }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消帶 mcid ⇒ 一律取消，見 MatchFlow）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\n",
  "pairs": [
   [
    "\n}\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', flow ? { cid: flow.cid } : {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode, ...(flow ? { cid: flow.cid } : {}) }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消帶 mcid ⇒ 一律取消，見 MatchFlow）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\n",
    "\n}\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消帶 mcid ⇒ 一律取消，見 MatchFlow）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.754';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.754';\n",
    "\n */\nexport const VERSION = '6.753';\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n  let tournamentOnly = $state(false);\n  // ⭐v6.754 只看網站官方帳號（網站小秘書）投稿的牌組；舊伺服器不認識（回應沒有 officialFilter）⇒ 不顯示這個選項\n  let officialOnly = $state(false);\n  let officialSupported = $state(false);\n  let replayStatsSupported = $state(false);\n",
  "pairs": [
   [
    "\n  let tournamentOnly = $state(false);\n  // ⭐v6.754 只看網站官方帳號（網站小秘書）投稿的牌組；舊伺服器不認識（回應沒有 officialFilter）⇒ 不顯示這個選項\n  let officialOnly = $state(false);\n  let officialSupported = $state(false);\n  let replayStatsSupported = $state(false);\n",
    "\n  let tournamentOnly = $state(false);\n  let replayStatsSupported = $state(false);\n"
   ],
   [
    "\n      if (tournamentOnly) q.set('tournamentOnly', '1');\n      if (officialOnly) q.set('official', '1');\n      // v6.218：空白輸入＝不篩選（不送 q 參數，回到原本列表）。\n",
    "\n      if (tournamentOnly) q.set('tournamentOnly', '1');\n      // v6.218：空白輸入＝不篩選（不送 q 參數，回到原本列表）。\n"
   ],
   [
    "\n      replayStatsSupported = r.replayStats === 1;\n      officialSupported = r.officialFilter === 1;\n      coverSelectionSupported = r.coverSelection === 1;\n",
    "\n      replayStatsSupported = r.replayStats === 1;\n      coverSelectionSupported = r.coverSelection === 1;\n"
   ],
   [
    "\n    tournamentOnly = !tournamentOnly; page = 1; void fetchList();\n  }\n  function toggleOfficialOnly() {\n    officialOnly = !officialOnly; page = 1; void fetchList();\n  }\n",
    "\n    tournamentOnly = !tournamentOnly; page = 1; void fetchList();\n  }\n"
   ],
   [
    "\n        <button class:active={sort === 'likes'} onclick={() => changeSort('likes')}>最多讚</button>\n        <button class:active={sort === 'downloads'} onclick={() => changeSort('downloads')}>最多收藏</button>\n        <button class:active={sort === 'comments'} onclick={() => changeSort('comments')}>最新留言</button>\n        {#if replayStatsSupported}<button class:active={sort === 'replays'} onclick={() => changeSort('replays')}>最多對戰</button>{/if}\n        {#if officialSupported}<button class=\"official\" class:active={officialOnly} aria-pressed={officialOnly} title=\"只看網站官方（網站小秘書）投稿的牌組，可以和排序一起用\" onclick={toggleOfficialOnly}>網站官方</button>{/if}\n      </div>\n",
    "\n        <button class:active={sort === 'likes'} onclick={() => changeSort('likes')}>最多讚</button>\n        <button class:active={sort === 'downloads'} onclick={() => changeSort('downloads')}>最多人收藏</button>\n        <button class:active={sort === 'comments'} onclick={() => changeSort('comments')}>最新留言</button>\n        {#if replayStatsSupported}<button class:active={sort === 'replays'} onclick={() => changeSort('replays')}>最多對戰紀錄</button>{/if}\n      </div>\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n        <div class=\"log-body\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n        <div class=\"log-body\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.713\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.713\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n<div class=\"log-body\" data-ver=\"v6.708\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n        <div class=\"log-body\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n        <div class=\"log-body\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.742\">\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.708\">\n        <summary><span class=\"ver-badge\">v6.708</span> <b>牌組公布欄的牌組圖固定一排 7 張</b><br>牌組圖不再依卡片種類多寡在一排 4～9 張之間變動，一律一排 7 張，多的往下一列排。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.754\n",
  "pairs": [
   [
    "6.754\n",
    "6.753\n"
   ]
  ]
 }
};

export function revertV6754IfPresent(path, source) {
  const edit = V6754_EDITS[path];
  let text = revertV6755IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6754Tail 退回
    assert.equal(text.split(from).length, 2, 'v6754 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}

/** 錦標賽區塊錨點往後的那一段（一路到檔尾，包含公布欄）：只退回落在這一段裡的改動。 */
export function revertV6754Tail(source) {
  let text = revertV6773Tail(source);   // ⭐v6.773 排行榜投影、清理掃描、當機回報都在錦標賽區塊
  text = revertV6755IfPresent('oracle-admin/server_admin_patch.js', text);   // 傳進來的是整份檔案 ⇒ 先退回 v6.754（v6.755 沒有動到錦標賽區塊那一段）
  if (!text.includes('officialFilter: 1')) return text;
  for (const [from, to] of V6754_EDITS['oracle-admin/server_admin_patch.js'].pairs) if (text.split(from).length === 2) text = text.replace(from, () => to);
  return text;
}
