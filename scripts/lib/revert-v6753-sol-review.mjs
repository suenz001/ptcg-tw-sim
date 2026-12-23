// v6.753 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.752）。
//   歷史守衛的還原鏈由新到舊：revert-v6752 先呼叫本檔，把 v6.753 的改動退回 v6.752。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6754IfPresent } from './revert-v6754-sol-review.mjs';

export const V6753_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.753';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.753';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.752';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n  //   以前每一種、每一個賽季各自掃 ⇒ 同時開幾個分頁就同時掃好幾次大集合。現在依序排隊；排隊中的先看快取（同一份不重算）；排太多直接回忙碌。\n  //   ⭐v2.24（Sol 6.2 複審 v6.752 P2-1）通行證只有一張，沒還回來之前絕不發第二張（以前超過 10 分鐘就讓下一個接手 ⇒ 舊的還在跑，等於兩份同時掃）。改成讓超時的那一份自己停：\n  //     ・掃描每次讓路時呼叫 off.check()，超過 10 分鐘 ⇒ 丟錯、由 finally 還通行證；查詢本身帶 maxTimeMS，資料庫那邊也會中止。\n  //     ・排隊最多等 90 秒，等不到 ⇒ null（回 503、從隊伍移除），不會永遠掛著；已經超時的那一份還沒停 ⇒ 新來的直接回忙碌、不排隊。\n  const ADMIN_HEAVY_QUEUE = 6, ADMIN_HEAVY_MAX_MS = 10 * 60 * 1000, ADMIN_HEAVY_WAIT_MS = 90 * 1000;\n  let _ahRun = null;                    // 正在跑的那一份 { at }；null＝沒有\n  const _ahWait = [];\n  function _ahGrant() {\n    const me = _ahRun = { at: Date.now() };\n    const off = () => { if (_ahRun !== me) return; _ahRun = null; const next = _ahWait.shift(); if (next) next(_ahGrant()); };\n    off.check = () => { if (Date.now() - me.at > ADMIN_HEAVY_MAX_MS) throw new Error('統計超過時間上限，已中止'); };\n    return off;\n  }\n  /** 回 Promise<還回函式（附 check）>；排隊太多、等太久、或目前那一份卡住 ⇒ null（呼叫端回 503）。 */\n  function adminHeavyEnter() {\n    if (!_ahRun) return Promise.resolve(_ahGrant());\n    if (_ahWait.length >= ADMIN_HEAVY_QUEUE || Date.now() - _ahRun.at > ADMIN_HEAVY_MAX_MS) return Promise.resolve(null);\n    return new Promise((r) => {\n      let t = null;\n      const go = (off) => { clearTimeout(t); r(off); };\n      t = setTimeout(() => { const k = _ahWait.indexOf(go); if (k >= 0) _ahWait.splice(k, 1); r(null); }, ADMIN_HEAVY_WAIT_MS);\n      if (t && t.unref) t.unref();\n      _ahWait.push(go);\n    });\n  }\n",
  "pairs": [
   [
    "\n  //   以前每一種、每一個賽季各自掃 ⇒ 同時開幾個分頁就同時掃好幾次大集合。現在依序排隊；排隊中的先看快取（同一份不重算）；排太多直接回忙碌。\n  //   ⭐v2.24（Sol 6.2 複審 v6.752 P2-1）通行證只有一張，沒還回來之前絕不發第二張（以前超過 10 分鐘就讓下一個接手 ⇒ 舊的還在跑，等於兩份同時掃）。改成讓超時的那一份自己停：\n  //     ・掃描每次讓路時呼叫 off.check()，超過 10 分鐘 ⇒ 丟錯、由 finally 還通行證；查詢本身帶 maxTimeMS，資料庫那邊也會中止。\n  //     ・排隊最多等 90 秒，等不到 ⇒ null（回 503、從隊伍移除），不會永遠掛著；已經超時的那一份還沒停 ⇒ 新來的直接回忙碌、不排隊。\n  const ADMIN_HEAVY_QUEUE = 6, ADMIN_HEAVY_MAX_MS = 10 * 60 * 1000, ADMIN_HEAVY_WAIT_MS = 90 * 1000;\n  let _ahRun = null;                    // 正在跑的那一份 { at }；null＝沒有\n  const _ahWait = [];\n  function _ahGrant() {\n    const me = _ahRun = { at: Date.now() };\n    const off = () => { if (_ahRun !== me) return; _ahRun = null; const next = _ahWait.shift(); if (next) next(_ahGrant()); };\n    off.check = () => { if (Date.now() - me.at > ADMIN_HEAVY_MAX_MS) throw new Error('統計超過時間上限，已中止'); };\n    return off;\n  }\n  /** 回 Promise<還回函式（附 check）>；排隊太多、等太久、或目前那一份卡住 ⇒ null（呼叫端回 503）。 */\n  function adminHeavyEnter() {\n    if (!_ahRun) return Promise.resolve(_ahGrant());\n    if (_ahWait.length >= ADMIN_HEAVY_QUEUE || Date.now() - _ahRun.at > ADMIN_HEAVY_MAX_MS) return Promise.resolve(null);\n    return new Promise((r) => {\n      let t = null;\n      const go = (off) => { clearTimeout(t); r(off); };\n      t = setTimeout(() => { const k = _ahWait.indexOf(go); if (k >= 0) _ahWait.splice(k, 1); r(null); }, ADMIN_HEAVY_WAIT_MS);\n      if (t && t.unref) t.unref();\n      _ahWait.push(go);\n    });\n  }\n",
    "\n  //   以前每一種、每一個賽季各自掃 ⇒ 同時開幾個分頁就同時掃好幾次大集合。現在依序排隊；排隊中的先看快取（同一份不重算）；排太多直接回忙碌。\n  //   純記憶體、沒有計時器；拿到通行證一定要在 finally 還回去。萬一有一份卡住超過 10 分鐘 ⇒ 下一個請求直接接手（不會永遠鎖死）。\n  const ADMIN_HEAVY_QUEUE = 6, ADMIN_HEAVY_STUCK_MS = 10 * 60 * 1000;\n  let _ahTok = 0, _ahAt = 0;            // _ahTok：0＝沒有人在跑\n  let _ahSeq = 0;\n  const _ahWait = [];\n  function _ahGrant() {\n    const tok = ++_ahSeq; _ahTok = tok; _ahAt = Date.now();\n    return () => { if (_ahTok !== tok) return; _ahTok = 0; const next = _ahWait.shift(); if (next) next(_ahGrant()); };\n  }\n  /** 回 Promise<還回函式>；排隊太多 ⇒ null（呼叫端回 503）。 */\n  function adminHeavyEnter() {\n    if (!_ahTok || Date.now() - _ahAt > ADMIN_HEAVY_STUCK_MS) return Promise.resolve(_ahGrant());\n    if (_ahWait.length >= ADMIN_HEAVY_QUEUE) return Promise.resolve(null);\n    return new Promise((r) => { _ahWait.push(r); });\n  }\n"
   ],
   [
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 }, maxTimeMS: 600000 })\n            .sort({ endedAt: -1 });\n",
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })\n            .sort({ endedAt: -1 });\n"
   ],
   [
    "\n            scannedSrc++;\n            const _y = adminScanYield(scannedSrc); if (_y) { await _y; if (_heavy.check) _heavy.check(); }\n            for (const side of ['p1', 'p2']) {\n",
    "\n            scannedSrc++;\n            const _y = adminScanYield(scannedSrc); if (_y) await _y;\n            for (const side of ['p1', 'p2']) {\n"
   ],
   [
    "\n          //   搬過去會變成「總表一份、明細一份」兩套口徑，同一副牌會被分到不同原型。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n",
    "\n          //   搬過去會變成「總表一份、明細一份」兩套口徑，同一副牌會被分到不同原型。\n          const _cursor = db.collection('tournamentArchives').find(q).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n"
   ],
   [
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, ranked: 1 }, maxTimeMS: 600000 })\n            .sort({ endedAt: -1 });\n",
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, ranked: 1 } })\n            .sort({ endedAt: -1 });\n"
   ],
   [
    "\n            scanned[bk + 'Matches']++;\n            const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) { await _y; if (_heavy.check) _heavy.check(); }\n            for (const side of ['p1', 'p2']) {\n",
    "\n            scanned[bk + 'Matches']++;\n            const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) await _y;\n            for (const side of ['p1', 'p2']) {\n"
   ],
   [
    "\n          //   同樣改 cursor 逐筆，不把含 deckEntries 的整批歸檔 toArray 進記憶體。\n          const _cursor = db.collection('tournamentArchives').find(q, { maxTimeMS: 600000 }).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n",
    "\n          //   同樣改 cursor 逐筆，不把含 deckEntries 的整批歸檔 toArray 進記憶體。\n          const _cursor = db.collection('tournamentArchives').find(q).sort({ finishedAt: -1 });\n          for await (const a of _cursor) {\n"
   ],
   [
    "\n    for (let i = 0; i < eventIds.length; i += 500) {\n      const docs = await archTurnCol().find({ _id: { $in: eventIds.slice(i, i + 500) } }, { maxTimeMS: 60000 }).toArray();\n      for (const d of docs) maps.set(d._id, d.map || {});\n",
    "\n    for (let i = 0; i < eventIds.length; i += 500) {\n      const docs = await archTurnCol().find({ _id: { $in: eventIds.slice(i, i + 500) } }).toArray();\n      for (const d of docs) maps.set(d._id, d.map || {});\n"
   ],
   [
    "\n        const cur = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, firstSeat: 1, ranked: 1 }, maxTimeMS: 600000 })\n          .sort({ endedAt: -1 });\n",
    "\n        const cur = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, firstSeat: 1, ranked: 1 } })\n          .sort({ endedAt: -1 });\n"
   ],
   [
    "\n          scanned[bk + 'Matches']++;\n          const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) { await _y; if (_heavy.check) _heavy.check(); }\n          const sides = ['p1', 'p2'].map((side) => {\n",
    "\n          scanned[bk + 'Matches']++;\n          const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) await _y;\n          const sides = ['p1', 'p2'].map((side) => {\n"
   ],
   [
    "\n        const cur = db.collection('tournamentArchives')\n          .find(q, { maxTimeMS: 600000, projection: { eventId: 1, bestOf: 1, 'players.uid': 1, 'players.deckEntries': 1, 'matches.bye': 1, 'matches.noShow': 1,\n                                   'matches.round': 1, 'matches.idx': 1,\n",
    "\n        const cur = db.collection('tournamentArchives')\n          .find(q, { projection: { eventId: 1, bestOf: 1, 'players.uid': 1, 'players.deckEntries': 1, 'matches.bye': 1, 'matches.noShow': 1,\n                                   'matches.round': 1, 'matches.idx': 1,\n"
   ],
   [
    "\n            nm++;\n            const _y = adminScanYield(nm); if (_y) { await _y; if (_heavy.check) _heavy.check(); }\n            const sides = [m.p1uid, m.p2uid].map((uid) => {\n",
    "\n            nm++;\n            const _y = adminScanYield(nm); if (_y) await _y;\n            const sides = [m.p1uid, m.p2uid].map((uid) => {\n"
   ],
   [
    "\n        for (const p of pend) {\n          np++; const _y2 = adminScanYield(np); if (_y2) { await _y2; if (_heavy.check) _heavy.check(); }\n          const em = tt.maps.get(p.eventId);\n",
    "\n        for (const p of pend) {\n          np++; const _y2 = adminScanYield(np); if (_y2) await _y2;\n          const em = tt.maps.get(p.eventId);\n"
   ],
   [
    "\n    // <<< v178-seo-meta-and-sitemaps\n    // >>> v224-match-flow\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-2、P2-3）配對流程身分的唯一一份判準：一般自動配對與積分賽共用（各自一個實例）。只看記憶體，不增加任何查詢。\n    //   前端每次開始配對產生一個代號 cid＝「分頁代號-第幾次」，加入時帶上：\n    //     ・取消帶 cid ⇒ 自動清理（關頁、換帳號、遲到的回應）：只取消那一次加入；同帳號別的分頁、剛重新開始的配對不受影響。\n    //     ・取消帶 mcid ⇒ 玩家自己按的（或自動流程失敗）：不管哪個分頁排的都取消；唯一例外是「同一個分頁、更晚開始的那一次」⇒ 這個取消是晚到的，不動。\n    //     ・都沒帶 ⇒ 舊版網頁：一律取消。\n    //   加入：在第一個等待點之前 begin()，之後每個等待點後看 f.dead；排進去、或發現已經在排，都用 take() 接手（依到達順序，後到的分頁為準，跟誰先等完無關）；結束一定要 end()。\n    function _mqFlow(queue, byUid, matches) {\n      const left = new Set(), joining = new Map(); let seq = 0;   // left：uid|代號（取消比加入先到）；joining：uid → 加入途中的流程\n      const id = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : '');\n      const part = (c) => { const x = /^(.+)-([0-9a-z]{1,8})$/.exec(c || ''); return x ? [x[1], parseInt(x[2], 36)] : null; };\n      const newer = (c, than) => { const a = part(c), b = part(than); return !!a && !!b && a[0] === b[0] && a[1] > b[1]; };\n      const side = (uid) => { const m = matches.get(byUid.get(uid)); return m ? (m.a.uid === uid ? m.a : m.b) : queue.get(uid); };\n      return {\n        begin(uid, body) {\n          const cid = id(body && body.cid), f = { uid, cid, n: ++seq, dead: !!cid && left.has(uid + '|' + cid) };\n          if (!joining.has(uid)) joining.set(uid, new Set());\n          joining.get(uid).add(f); return f;\n        },\n        end(f) { const s = f && joining.get(f.uid); if (s) { s.delete(f); if (!s.size) joining.delete(f.uid); } },\n        /** 佇列那一份與配對裡的複本一起換（只換一份的話，配對取消後回到佇列又變回舊代號）。 */\n        take(f) { for (const e of [queue.get(f.uid), side(f.uid)]) if (e && f.n >= (e.fn || 0)) { e.cid = f.cid; e.fn = f.n; } },\n        /** 玩家在這個分頁按了接受 ⇒ 之後以這個分頁為準（別的分頁關掉不影響）。舊版網頁不帶代號、或那個分頁已經取消（接受晚到）⇒ 不變。 */\n        adopt(uid, body) { const cid = id(body && body.cid); if (cid && !left.has(uid + '|' + cid)) this.take({ uid, cid, n: ++seq }); },\n        /** 這次取消要不要動目前的排隊／配對。加入途中、該被這次取消的流程一併作廢。 */\n        leave(uid, body) {\n          const cid = id(body && body.cid), mc = cid ? '' : id(body && body.mcid), hit = (c) => (cid ? c === cid : !(mc && newer(c, mc)));\n          if (cid || mc) { left.add(uid + '|' + (cid || mc)); if (left.size > 5000) left.delete(left.values().next().value); }\n          for (const f of joining.get(uid) || []) if (hit(f.cid)) f.dead = true;\n          const e = side(uid);\n          return e ? hit(e.cid || '') : !cid;\n        },\n      };\n    }\n    // <<< v224-match-flow\n    // >>> v185-casual-automatch\n",
    "\n    // <<< v178-seo-meta-and-sitemaps\n    // >>> v185-casual-automatch\n"
   ],
   [
    "\n    let _cmPairDirty = false, _cmPairAt = 0;   // 審查 P3-1：佇列有變動才配對；只剩時間觸發（上一場對手等滿 15 秒）的情形最多每秒一次\n    const _cmFlow = _mqFlow(_cmQueue, _cmByUid, _cmMatches);   // ⭐v2.24 流程身分（取代原本的取消代次：審查 P3-4 join 在等封鎖名單時送了 leave ⇒ 這次 join 作廢）\n    const _cmIdle = () => ({ casualMatchApi: 1, waitingCount: 0, state: 'idle', notice: null });   // 「這次沒有事」：不看、也不清別的分頁的狀態與提示\n    function _cmNick(s) { const t = String(s == null ? '' : s).replace(/[\\u0000-\\u001f\\u007f]/g, '').trim().slice(0, 24); return t || '玩家'; }\n",
    "\n    let _cmPairDirty = false, _cmPairAt = 0;   // 審查 P3-1：佇列有變動才配對；只剩時間觸發（上一場對手等滿 15 秒）的情形最多每秒一次\n    const _cmLeaveEpoch = new Map();   // uid -> 次數（審查 P3-4：join 在等封鎖名單時送了 leave ⇒ 這次 join 作廢）\n    function _cmNick(s) { const t = String(s == null ? '' : s).replace(/[\\u0000-\\u001f\\u007f]/g, '').trim().slice(0, 24); return t || '玩家'; }\n"
   ],
   [
    "\n    app.post('/api/casual-match/join', async (req, res) => {\n      let f = null;\n      try {\n        const me = await _cmAuth(req, res); if (!me) return;\n        f = _cmFlow.begin(me.uid, req.body);   // ⭐v2.24\n        if (f.dead) return res.json(_cmIdle());   // 取消比加入先到\n        const now = Date.now();\n",
    "\n    app.post('/api/casual-match/join', async (req, res) => {\n      try {\n        const me = await _cmAuth(req, res); if (!me) return;\n        const now = Date.now();\n"
   ],
   [
    "\n          const _mid = _cmByUid.get(me.uid), _m = _mid ? _cmMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create')) { _cmFlow.take(f); return res.json(_cmView(me.uid, now)); }\n          _cmByUid.delete(me.uid);\n",
    "\n          const _mid = _cmByUid.get(me.uid), _m = _mid ? _cmMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create')) return res.json(_cmView(me.uid, now));\n          _cmByUid.delete(me.uid);\n"
   ],
   [
    "\n        if (!cur && _cmQueue.size >= CM_QUEUE_MAX) return res.status(503).json({ casualMatchApi: 1, error: '目前配對的人太多，請稍後再試', code: 'casual-match-full' });\n        const blocked = await _cmLoadBlocked(me.email);\n        if (f.dead) return res.json(f.cid ? _cmIdle() : _cmView(me.uid, now));   // 等封鎖名單時已經取消 ⇒ 不放回佇列\n        { const _m = _cmMatches.get(_cmByUid.get(me.uid)); if (_m && (_m.phase === 'accept' || _m.phase === 'create')) { _cmFlow.take(f); return res.json(_cmView(me.uid, now)); } }   // ⭐v2.24 等待期間另一個分頁已經配到\n        const cur2 = _cmQueue.get(me.uid);   // ⭐v2.24 用等待後的那一份（等待期間可能有別的分頁排進去）\n        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur2 ? cur2.joinedAt : now, lastSeen: now, blocked, cid: cur2 ? cur2.cid : '', fn: cur2 ? cur2.fn : 0 });\n        _cmFlow.take(f);\n        _cmPairDirty = true;\n",
    "\n        if (!cur && _cmQueue.size >= CM_QUEUE_MAX) return res.status(503).json({ casualMatchApi: 1, error: '目前配對的人太多，請稍後再試', code: 'casual-match-full' });\n        const _ep = _cmLeaveEpoch.get(me.uid) || 0;\n        const blocked = await _cmLoadBlocked(me.email);\n        if ((_cmLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_cmView(me.uid, now));   // 等封鎖名單時已經取消 ⇒ 不放回佇列\n        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409).json({ casualMatchApi: 1, error: '正在積分賽配對中，請先取消再開始自動配對', code: 'casual-match-busy' });\n        _cmQueue.set(me.uid, { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: cur ? cur.joinedAt : now, lastSeen: now, blocked });\n        _cmPairDirty = true;\n"
   ],
   [
    "\n        res.json(_cmView(me.uid, now));\n      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); } finally { _cmFlow.end(f); }\n    });\n",
    "\n        res.json(_cmView(me.uid, now));\n      } catch (e) { res.status(500).json({ casualMatchApi: 1, error: e.message }); }\n    });\n"
   ],
   [
    "\n          m.acc[me.uid] = true;\n          _cmFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + CM_CREATE_MS; }\n",
    "\n          m.acc[me.uid] = true;\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + CM_CREATE_MS; }\n"
   ],
   [
    "\n        _cmSweep(now);\n        if (!_cmFlow.leave(me.uid, req.body)) return res.json(_cmIdle());   // ⭐v2.24 不是這次取消該動的\n        const mid = _cmByUid.get(me.uid);\n",
    "\n        _cmSweep(now);\n        _cmLeaveEpoch.set(me.uid, (_cmLeaveEpoch.get(me.uid) || 0) + 1);\n        if (_cmLeaveEpoch.size > 5000) _cmLeaveEpoch.clear();\n        const mid = _cmByUid.get(me.uid);\n"
   ],
   [
    "\n     */\n    //   ⭐v2.23（Sol P2-7）等待中的單子分批讀（每批 5000）：平常一次一批、下一次接著往後；季末結算讀到完 ⇒ 前面一直不能入帳的人不會擋住後面的人。\n    //   ⭐v2.24（Sol 6.2 複審 v6.752 P3-1）分批依「賽事結束時間＋_id」，不再依 _id（以前跨批會讓較晚的獎勵先用掉每季上限）。\n    //     接著上次斷點往後時，前面那批可能還有同一人的舊單 ⇒ 把這批可入帳的人等待中的單子一次補齊再照時間做；同一人前一張這次沒入帳 ⇒ 後面的也留到下次。\n    const RK_RW_APPLY_PAGE = 5000, RK_RW_PROJ = { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 }, RK_RW_ORDER = { finishedAt: 1, _id: 1 };\n    let _rkApCur = null;   // { sid, at, id }\n    async function _rkRewardApply(cfg, season, now, strict) {\n      let n = 0, last = !strict && _rkApCur && _rkApCur.sid === season._id ? _rkApCur : null;\n      const resumed = !!last, base = { status: 'pending', seasonId: season._id };\n      for (;;) {\n        const all = await db.collection(RK_REWARD_COLL).find({ ...base, ...(last ? { $or: [{ finishedAt: { $gt: last.at } }, { finishedAt: last.at, _id: { $gt: last.id } }] } : {}) }, { projection: RK_RW_PROJ })\n          .sort(RK_RW_ORDER).limit(RK_RW_APPLY_PAGE).toArray();\n        const more = all.length >= RK_RW_APPLY_PAGE;\n        if (all.length) { const z = all[all.length - 1]; last = { sid: season._id, at: z.finishedAt, id: z._id }; n += await _rkRewardApplyPage(cfg, season, now, strict, all, resumed); }\n        if (!strict) { _rkApCur = more ? last : null; return n; }\n        if (!more) return n;\n",
    "\n     */\n    //   ⭐v2.23（Sol P2-7）等待中的單子依 _id 分批讀（每批 5000）：平常一次一批、下一次接著往後；季末結算讀到完 ⇒ 前面一直不能入帳的人不會擋住後面的人。\n    const RK_RW_APPLY_PAGE = 5000;\n    let _rkApCur = null;   // { sid, id }\n    async function _rkRewardApply(cfg, season, now, strict) {\n      let n = 0, last = !strict && _rkApCur && _rkApCur.sid === season._id ? _rkApCur.id : null;\n      for (;;) {\n        const all = await db.collection(RK_REWARD_COLL).find({ status: 'pending', seasonId: season._id, ...(last !== null ? { _id: { $gt: last } } : {}) },\n          { projection: { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 } }).sort({ _id: 1 }).limit(RK_RW_APPLY_PAGE).toArray();\n        const more = all.length >= RK_RW_APPLY_PAGE;\n        if (all.length) { last = all[all.length - 1]._id; n += await _rkRewardApplyPage(cfg, season, now, strict, all); }\n        if (!strict) { _rkApCur = more ? { sid: season._id, id: last } : null; return n; }\n        if (!more) return n;\n"
   ],
   [
    "\n    }\n    async function _rkRewardApplyPage(cfg, season, now, strict, all, resumed) {\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set(), paid = [];\n      for (let i = 0; i < mails.length; i += 500) {\n        const ps = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: mails.slice(i, i + 500).map((e) => _rkPlayerId(season._id, e)) } }, { projection: { email: 1, games: 1, holds: 1, rating: 1, rewardTotal: 1 } }).toArray();\n        for (const p of ps) if (_rkRewardReady(cfg, p)) can.add(p.email); else if (p.rewardTotal > 0) paid.push(p._id);\n      }\n      // ⭐v2.24（Sol P2-5）現在不能入帳、但這一季領過獎勵的人（之後才調高定級門檻、被保留…）：可能有「分數已加、單子還沒改」的，照樣要補記。\n      //   只讀這些人的入帳紀錄、分批一次讀；沒有這種人 ⇒ 不多查\n      const had = new Set();\n      for (let i = 0; i < paid.length; i += 500) for (const p of await db.collection(RK_PLAYER_COLL).find({ _id: { $in: paid.slice(i, i + 500) } }, { projection: { 'rewardIds.id': 1 } }).toArray()) for (const x of p.rewardIds || []) had.add(x.id);\n      let src = all;\n      if (resumed && can.size) {\n        src = all.filter((x) => !can.has(x.email));\n        const who = [...can];\n        for (let i = 0; i < who.length; i += 500) src.push(...await db.collection(RK_REWARD_COLL).find({ email: { $in: who.slice(i, i + 500) }, seasonId: season._id, status: 'pending' }, { projection: RK_RW_PROJ }).sort(RK_RW_ORDER).limit(RK_RW_APPLY_PAGE).toArray());   // {email, seasonId} 索引\n      }\n      const list = src.filter((x) => can.has(x.email) || had.has(x._id)).sort((x, y) => (x.finishedAt || 0) - (y.finishedAt || 0) || (x._id < y._id ? -1 : 1));\n      if (!list.length) return 0;\n",
    "\n    }\n    async function _rkRewardApplyPage(cfg, season, now, strict, all) {\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set();\n      for (let i = 0; i < mails.length; i += 500) {\n        const ps = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: mails.slice(i, i + 500).map((e) => _rkPlayerId(season._id, e)) } }, { projection: { email: 1, games: 1, holds: 1, rating: 1 } }).toArray();\n        for (const p of ps) if (_rkRewardReady(cfg, p)) can.add(p.email);\n      }\n      const list = all.filter((x) => can.has(x.email)).sort((x, y) => (x.finishedAt || 0) - (y.finishedAt || 0));\n      if (!list.length) return 0;\n"
   ],
   [
    "\n      let n = 0;\n      const later = new Set();   // 這次有一張沒入帳的人\n      for (const rw of list) {\n        let r = 'wait';\n        if (had.has(rw._id)) r = await _rkRewardOne(rw, cfg, now, bans.has(rw.email));   // 分數早就加過 ⇒ 只補記單子，不動分數，不必等\n        else if (!later.has(rw.email) && !hold.has(rw.email) && !_rkRwHold.has(rw.email) && !_rkBusyN.has(rw.email)) {\n          const p = _rkRewardOne(rw, cfg, now, bans.has(rw.email));\n",
    "\n      let n = 0;\n      for (const rw of list) {\n        let r = 'wait';\n        if (!hold.has(rw.email) && !_rkRwHold.has(rw.email) && !_rkBusyN.has(rw.email)) {\n          const p = _rkRewardOne(rw, cfg, now, bans.has(rw.email));\n"
   ],
   [
    "\n        }\n        if (r === 'wait') later.add(rw.email);\n        if (r === 'applied') n++;\n",
    "\n        }\n        if (r === 'applied') n++;\n"
   ],
   [
    "\n          await _rkRewardScan(cfg, se, now, season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS, !!season);\n          if (!season && _rkRwCur) return 0;   // ⭐v2.24 還沒掃完 ⇒ 可能有更早結束的賽事還沒開單，先不入帳（免得較晚的先用掉上限），下一次接著掃\n          if (!season) _rkRwOkAt = now;   // ⭐v2.23 整段掃完才算\n        }\n",
    "\n          await _rkRewardScan(cfg, se, now, season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS, !!season);\n          if (!season && !_rkRwCur) _rkRwOkAt = now;   // ⭐v2.23 整段掃完才算\n        }\n"
   ],
   [
    "\n        if (want && !sameRule()) return res.status(409).json({ rankedApi: 1, error: '積分賽設定剛更新，請再按一次儲存' });\n        // ⭐v2.24（Sol P2-4）寫入也登記進互斥名單（與卸下同一份）：核對規則到寫完之間，改設定／賽季的人會等它寫完 ⇒ 不會有「規則已經改了、舊請求才寫進去」\n        const wr = await _rkFrvTrack(db.collection(PROF_COLL).updateOne(cas,\n          { $set: { rankedFrame: want, adminFrame: admin, avatarFrame: admin || want, rankedFrameAt: now } }));\n        if (!wr || !wr.matchedCount) return res.status(409).json({ rankedApi: 1, error: '外框剛被更新，請再按一次儲存' });\n",
    "\n        if (want && !sameRule()) return res.status(409).json({ rankedApi: 1, error: '積分賽設定剛更新，請再按一次儲存' });\n        const wr = await db.collection(PROF_COLL).updateOne(cas,\n          { $set: { rankedFrame: want, adminFrame: admin, avatarFrame: admin || want, rankedFrameAt: now } });\n        if (!wr || !wr.matchedCount) return res.status(409).json({ rankedApi: 1, error: '外框剛被更新，請再按一次儲存' });\n"
   ],
   [
    "\n      const [pairs, recs] = await Promise.all([\n        db.collection(RK_PAIR_COLL).find({ _id: { $in: ids } }, { projection: { 'a.deck': 1, 'b.deck': 1, 'a.nick': 1, 'b.nick': 1 }, maxTimeMS: 60000 }).toArray(),\n        gids.length ? db.collection('matchRecords').find({ _id: { $in: gids } }, { projection: { firstSeat: 1, durationMs: 1, 'p1.email': 1, 'p2.email': 1 }, maxTimeMS: 60000 }).toArray() : [],\n      ]);\n",
    "\n      const [pairs, recs] = await Promise.all([\n        db.collection(RK_PAIR_COLL).find({ _id: { $in: ids } }, { projection: { 'a.deck': 1, 'b.deck': 1, 'a.nick': 1, 'b.nick': 1 } }).toArray(),\n        gids.length ? db.collection('matchRecords').find({ _id: { $in: gids } }, { projection: { firstSeat: 1, durationMs: 1, 'p1.email': 1, 'p2.email': 1 } }).toArray() : [],\n      ]);\n"
   ],
   [
    "\n    const _rkWinnerOk = (m) => m.winner === 0 || m.winner === 1;\n    async function _rkStatsBuild(season, cfg, check) {\n      const y = app.locals && app.locals._adminScanYield, pace = typeof y === 'function' ? y : (n) => (n % 200 ? null : new Promise((r) => setImmediate(r)));\n      const yieldAt = (n) => { const w = pace(n); if (w && check) check(); return w; };   // ⭐v2.24 每次讓路看一次有沒有超過時間上限\n      const nameOf = await _rkStatsNamer();\n",
    "\n    const _rkWinnerOk = (m) => m.winner === 0 || m.winner === 1;\n    async function _rkStatsBuild(season, cfg) {\n      const y = app.locals && app.locals._adminScanYield, yieldAt = typeof y === 'function' ? y : (n) => (n % 200 ? null : new Promise((r) => setImmediate(r)));\n      const nameOf = await _rkStatsNamer();\n"
   ],
   [
    "\n      const flush = async () => { if (!batch.length) return; let k = 0; for (const x of await _rkStatsEnrich(batch, nameOf)) { handle(x); const w = yieldAt(++k); if (w) await w; } batch = []; await _rkStatsPause(20); };\n      const cur = db.collection(RK_MATCH_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: _rkStatsMatchProj });\n      for await (const m of cur) {\n",
    "\n      const flush = async () => { if (!batch.length) return; let k = 0; for (const x of await _rkStatsEnrich(batch, nameOf)) { handle(x); const w = yieldAt(++k); if (w) await w; } batch = []; await _rkStatsPause(20); };\n      const cur = db.collection(RK_MATCH_COLL).find({ seasonId: season._id }, { projection: _rkStatsMatchProj });\n      for await (const m of cur) {\n"
   ],
   [
    "\n      await flush();\n      for await (const p of db.collection(RK_PAIR_COLL).find({ status: 'void', seasonId: season._id }, { maxTimeMS: 600000, projection: { voidReason: 1 } })) { const w = yieldAt(++seen); if (w) await w; const k = p.voidReason || 'other'; sum.voidPairs[k] = (sum.voidPairs[k] || 0) + 1; }\n      const docs = [];\n      for await (const p of db.collection(RK_PLAYER_COLL).find({ seasonId: season._id }, { maxTimeMS: 600000, projection: { email: 1, rating: 1, rd: 1, games: 1, wins: 1, losses: 1, peakTier: 1, peakRating: 1, holds: 1, nick: 1, lastPlayedAt: 1 } })) { const w = yieldAt(++seen); if (w) await w; if (p && p.email) docs.push(p); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray()).map((b) => b._id));\n",
    "\n      await flush();\n      for await (const p of db.collection(RK_PAIR_COLL).find({ status: 'void', seasonId: season._id }, { projection: { voidReason: 1 } })) { const w = yieldAt(++seen); if (w) await w; const k = p.voidReason || 'other'; sum.voidPairs[k] = (sum.voidPairs[k] || 0) + 1; }\n      const docs = [];\n      for await (const p of db.collection(RK_PLAYER_COLL).find({ seasonId: season._id }, { projection: { email: 1, rating: 1, rd: 1, games: 1, wins: 1, losses: 1, peakTier: 1, peakRating: 1, holds: 1, nick: 1, lastPlayedAt: 1 } })) { const w = yieldAt(++seen); if (w) await w; if (p && p.email) docs.push(p); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray()).map((b) => b._id));\n"
   ],
   [
    "\n      const enter = app.locals && app.locals._adminHeavyEnter;   // ⭐v2.23（Sol P2-2）與牌組原型統計共用一個閘：全站一次只跑一份\n      const p = (async () => { const off = typeof enter === 'function' ? await enter() : () => {}; if (!off) throw new Error('heavy queue full'); try { return await _rkStatsBuild(season, cfg, off.check); } finally { off(); } })().then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n",
    "\n      const enter = app.locals && app.locals._adminHeavyEnter;   // ⭐v2.23（Sol P2-2）與牌組原型統計共用一個閘：全站一次只跑一份\n      const p = (async () => { const off = typeof enter === 'function' ? await enter() : () => {}; if (!off) throw new Error('heavy queue full'); try { return await _rkStatsBuild(season, cfg); } finally { off(); } })().then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n"
   ],
   [
    "\n    const _rqNotice = new Map();\n    // ⭐v1.95 已寫入正式配對的建房回報（matchId -> { hostUid, roomCode, at }）：配對從記憶體清掉之後，房主重送同一個房號仍回成功（回應遺失時）\n",
    "\n    const _rqNotice = new Map();\n    const _rqLeaveEpoch = new Map();\n    // ⭐v1.95 已寫入正式配對的建房回報（matchId -> { hostUid, roomCode, at }）：配對從記憶體清掉之後，房主重送同一個房號仍回成功（回應遺失時）\n"
   ],
   [
    "\n    }\n    // ⭐v2.24（Sol 6.2 複審 v6.752 P2-6）哪些配對不算他逃跑。伺服器自己看得出來的（建房回報被伺服器退回、等到超過 15 秒才走）直接記；\n    //   前端回報的「自動流程失敗」（進不了房、套牌失敗…）伺服器無從查證，只能有限度採信：要對得上他自己的配對，而且每人每小時最多 2 場，超過就照一般離開處理。\n    //   每人最多留 6 筆、70 分鐘失效（冷卻最長 60 分鐘）、全部最多 2000 人（先清過期、再丟最舊的），只用記憶體。\n    const RQ_FAULT_CLAIMS = 2, RQ_FAULT_KEEP_MS = 70 * 60 * 1000;\n    const _rqNoFault = new Map();   // email → [{ id, at, claim }]\n    const _rqExcused = (email, id, now) => (_rqNoFault.get(email) || []).some((x) => x.id === id && now - x.at <= RQ_FAULT_KEEP_MS);\n    function _rqExcuse(email, id, now, claim) {\n      if (_rkCfgCache && !(_rkCfgCache.fleeCooldownSec > 0)) return true;   // 沒開 ⇒ 什麼都不記\n      if (_rqExcused(email, id, now)) return true;\n      const l = (_rqNoFault.get(email) || []).filter((x) => now - x.at <= RQ_FAULT_KEEP_MS);\n      if (claim && l.filter((x) => x.claim && now - x.at < 3600000).length >= RQ_FAULT_CLAIMS) return false;\n      _rqNoFault.delete(email); _rqNoFault.set(email, [...l, { id, at: now, claim }].slice(-6));\n      if (_rqNoFault.size > 2000) { for (const [k, v] of _rqNoFault) if (v.every((x) => now - x.at > RQ_FAULT_KEEP_MS)) _rqNoFault.delete(k); while (_rqNoFault.size > 2000) _rqNoFault.delete(_rqNoFault.keys().next().value); }\n      return true;\n    }\n    /** 前端回報自動流程失敗：回傳採信的配對 id（不採信 ⇒ 空字串）；只免那一場。配對還在記憶體 ⇒ 必須是他自己的、而且雙方已接受；已清掉（配對成立 60 秒後）⇒ 先照格式記下，之後只有真的是他的那一場才用得到。 */\n    function _rqClaimFault(me, body, now) {\n      if (!body || body.fail !== true) return '';\n      const id = typeof body.matchId === 'string' && body.matchId ? body.matchId : _rqByUid.get(me.uid), m = _rqMatches.get(id);\n      if (m ? (m.phase === 'accept' || (m.a.uid !== me.uid && m.b.uid !== me.uid)) : !/^[0-9A-Za-z_-]{2,40}$/.test(id || '')) return '';\n      return _rqExcuse(me.email, id, now, !m || _rqFleeEarly(m, now)) ? id : '';   // 已過 15 秒的本來就不罰 ⇒ 不佔次數\n    }\n    const _rqFledErr = (res, sec) => _rqErr(res, 403, 'ranked-cooldown', '上一場配對成功後沒有開打就離開，請等 ' + (sec >= 60 ? Math.ceil(sec / 60) + ' 分鐘' : sec + ' 秒') + '再重新配對', { retryInSec: sec });\n    // <<< v223-flee-cooldown\n    const _rqFlow = _mqFlow(_rqQueue, _rqByUid, _rqMatches);   // ⭐v2.24 流程身分與取消（判準在 v224-match-flow，與一般自動配對共用）\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n",
    "\n    }\n    const _rqNoFault = new Set();   // 配對 id|email：自動流程失敗（例如網路不穩進不了房）⇒ 之後排隊作廢那一場時也不算他逃跑；最多 2000 筆\n    const _rqFledErr = (res, sec) => _rqErr(res, 403, 'ranked-cooldown', '上一場配對成功後沒有開打就離開，請等 ' + (sec >= 60 ? Math.ceil(sec / 60) + ' 分鐘' : sec + ' 秒') + '再重新配對', { retryInSec: sec });\n    // <<< v223-flee-cooldown\n    // >>> v223-flow-id\n    // ⭐v2.23（Sol 6.2 複審 v6.751 P2-4）配對流程代號：前端每次開始配對產生一個，加入時帶上。自動清理（關頁、換帳號、遲到的回應）的取消也帶同一個 ⇒\n    //   只取消那一次加入的；同一個帳號在別的分頁、或緊接著重新開始的配對不受影響。玩家自己按「取消」不帶代號 ⇒ 照舊一律取消。\n    const _rqCid = (v) => (typeof v === 'string' && /^[A-Za-z0-9_-]{6,40}$/.test(v) ? v : '');\n    /** 最後加入的分頁接手：佇列那一份與配對裡的複本都要換（只換一份的話，配對取消後回到佇列又變回舊代號）。 */\n    const _rqTake = (uid, cid, m) => { if (!cid) return; const q = _rqQueue.get(uid); if (q) q.cid = cid; if (m) (m.a.uid === uid ? m.a : m.b).cid = cid; };\n    const _rqLeftCids = new Set();   // uid|代號：已經取消的流程（加入還在途中也不可以排進去）；最多 5000 筆\n    // <<< v223-flow-id\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n"
   ],
   [
    "\n    app.post('/api/ranked-match/join', async (req, res) => {\n      let f = null;\n      try {\n",
    "\n    app.post('/api/ranked-match/join', async (req, res) => {\n      try {\n"
   ],
   [
    "\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就捕捉取消代次\n        f = _rqFlow.begin(me.uid, req.body);   // ⭐v2.24\n        if (f.dead) return res.json(_rqIdle());\n        const now = Date.now();\n",
    "\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就捕捉取消代次\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const cid = _rqCid(req.body && req.body.cid);   // ⭐v2.23 流程代號\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());\n        const now = Date.now();\n"
   ],
   [
    "\n        if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden', '積分賽尚未開放');\n        if (f.dead) return res.json(f.cid ? _rqIdle() : _rqView(me.uid, cfg, now));   // ⭐v2.23 讀設定時已取消 ⇒ 不可以接手\n        _rqSweep(now);\n",
    "\n        if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden', '積分賽尚未開放');\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());   // ⭐v2.23 讀設定時已取消 ⇒ 不可以接手\n        _rqSweep(now);\n"
   ],
   [
    "\n          const _mid = _rqByUid.get(me.uid), _m = _mid ? _rqMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create' || _m.phase === 'verifying')) { _rqFlow.take(f); return res.json(_rqView(me.uid, cfg, now)); }\n          _rqByUid.delete(me.uid);\n",
    "\n          const _mid = _rqByUid.get(me.uid), _m = _mid ? _rqMatches.get(_mid) : null;\n          if (_m && (_m.phase === 'accept' || _m.phase === 'create' || _m.phase === 'verifying')) { _rqTake(me.uid, cid, _m); return res.json(_rqView(me.uid, cfg, now)); }\n          _rqByUid.delete(me.uid);\n"
   ],
   [
    "\n        const cur = _rqQueue.get(me.uid);\n        if (cur) { cur.lastSeen = now; _rqFlow.take(f); return res.json(_rqView(me.uid, cfg, now)); }   // 已在排隊 ⇒ 冪等（⭐v2.23 由最後加入的分頁接手）\n        { const _left = _rqFledLeft(cfg, me.email, now); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23\n",
    "\n        const cur = _rqQueue.get(me.uid);\n        if (cur) { cur.lastSeen = now; _rqTake(me.uid, cid, null); return res.json(_rqView(me.uid, cfg, now)); }   // 已在排隊 ⇒ 冪等（⭐v2.23 由最後加入的分頁接手）\n        { const _left = _rqFledLeft(cfg, me.email, now); if (_left) return _rqFledErr(res, _left); }   // ⭐v2.23\n"
   ],
   [
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.fled && !_rqExcused(me.email, ap._id, Date.now())) _rqMarkFled(cfg, me.email, ap.createdAt || now);   // ⭐v2.23 從配對成立起算\n          if (st.state === 'playing' && st.fresh) _fresh = true;\n",
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.fled && !_rqNoFault.has(ap._id + '|' + me.email)) _rqMarkFled(cfg, me.email, ap.createdAt || now);   // ⭐v2.23 從配對成立起算\n          if (st.state === 'playing' && st.fresh) _fresh = true;\n"
   ],
   [
    "\n        const now2 = Date.now();\n        if (f.dead) return res.json(f.cid ? _rqIdle() : _rqView(me.uid, cfg2, now2));   // 這一次加入在等待期間已經取消\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) { _rqFlow.take(f); return res.json(_rqView(me.uid, cfg2, now2)); }   // ⭐v2.24 等待期間另一個分頁已經排進去 ⇒ 一樣要接手\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n",
    "\n        const now2 = Date.now();\n        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));\n        if (cid && _rqLeftCids.has(me.uid + '|' + cid)) return res.json(_rqIdle());   // ⭐v2.23 這一次加入在等待期間已經取消\n        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));\n        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n"
   ],
   [
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid: f.cid, fn: f.n };\n        _rqQueue.set(me.uid, ent);\n",
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid };\n        _rqQueue.set(me.uid, ent);\n"
   ],
   [
    "\n        res.json(_rqView(me.uid, cfg2, now2));\n      } catch (e) { console.warn('[ranked] join failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '加入積分賽失敗'); } finally { _rqFlow.end(f); }\n    });\n",
    "\n        res.json(_rqView(me.uid, cfg2, now2));\n      } catch (e) { console.warn('[ranked] join failed:', e && e.message); _rqErr(res, 500, 'ranked-error', '加入積分賽失敗'); }\n    });\n"
   ],
   [
    "\n          m.acc[me.uid] = true;\n          _rqFlow.adopt(me.uid, body);   // ⭐v2.24\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + RQ_CREATE_MS; }\n",
    "\n          m.acc[me.uid] = true;\n          if (m.acc[m.a.uid] === true && m.acc[m.b.uid] === true) { m.phase = 'create'; m.deadline = now + RQ_CREATE_MS; }\n"
   ],
   [
    "\n        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n        if (!_ctx || _ctx.season === undefined) { m.phase = 'create'; m.roomErr = true; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }\n        {\n",
    "\n        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n        if (!_ctx || _ctx.season === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }\n        {\n"
   ],
   [
    "\n        }\n        if (_room === undefined) { m.phase = 'create'; m.roomErr = true; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中，請稍候', code: 'ranked-pending' }); }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n",
    "\n        }\n        if (_room === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中，請稍候', code: 'ranked-pending' }); }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n"
   ],
   [
    "\n        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } catch (e) { m.roomErr = true; throw e; }   // ⭐v2.24 roomErr：伺服器這邊的失敗（資料庫、賽季讀不到、寫入丟錯）⇒ 房主之後離開不算逃跑。查無房間、房主不符是請求內容造成的 ⇒ 不算（否則送假房號就能免罰）\n        finally { if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n",
    "\n        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n"
   ],
   [
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        const faultId = _rqClaimFault(me, req.body, Date.now());   // ⭐v2.23 前端自動流程失敗（不是玩家自己要走）\n        if (req.body && req.body.report === true) return res.json(_rqIdle());   // 只是回報（人已經在房裡）⇒ 不動佇列與配對：晚到時不可以取消掉新的排隊\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就標記 ⇒ 等待中的加入一定看得到；⭐v2.24 不是這次取消該動的 ⇒ 不動\n        if (!_rqFlow.leave(me.uid, req.body)) return res.json(_rqIdle());\n        // ⭐v1.95 不在排隊、也沒有配對 ⇒ 沒有東西可取消：不讀設定（停用時直接呼叫也零 DB）\n",
    "\n        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v2.23 前端自動流程失敗（不是玩家自己要走）：依請求帶的配對 id 記下（配對成立 60 秒後就不在記憶體了，所以不查它）；帶別人的 id 也只影響自己\n        const failed = !!(req.body && req.body.fail === true), fmid = failed && typeof req.body.matchId === 'string' ? req.body.matchId.slice(0, 40) : '';\n        if (fmid) { if (_rqNoFault.size > 2000) _rqNoFault.clear(); _rqNoFault.add(fmid + '|' + me.email); }\n        if (failed && req.body.report === true) return res.json(_rqIdle());   // 只是回報（人已經在房裡）⇒ 不動佇列與配對：晚到時不可以取消掉新的排隊\n        // ⭐v2.23 自動清理（帶流程代號）⇒ 只取消那一次加入；現在排的是別的流程 ⇒ 不動\n        const cid = _rqCid(req.body && req.body.cid);\n        if (cid) {\n          if (_rqLeftCids.size > 5000) _rqLeftCids.clear();\n          _rqLeftCids.add(me.uid + '|' + cid);\n          const _m = _rqMatches.get(_rqByUid.get(me.uid)), _e = _m ? (_m.a.uid === me.uid ? _m.a : _m.b) : _rqQueue.get(me.uid);\n          if (!_e || (_e.cid || '') !== cid) return res.json(_rqIdle());\n        }\n        // ⭐v1.93 取消優先：辨識玩家後、第一個等待點（讀設定）之前就遞增取消代次 ⇒ 等待中的加入一定看得到（⭐v2.23 帶代號的只擋那一次，見上）\n        if (!cid) _rqLeaveEpoch.set(me.uid, (_rqLeaveEpoch.get(me.uid) || 0) + 1);\n        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n        // ⭐v1.95 不在排隊、也沒有配對 ⇒ 沒有東西可取消：不讀設定（停用時直接呼叫也零 DB）\n"
   ],
   [
    "\n          const opp = m.a.uid === me.uid ? m.b : m.a;\n          if (m.phase !== 'accept' && faultId !== m.id && !(m.roomErr && m.hostUid === me.uid) && _rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now);   // ⭐v2.23\n          _rqCancel(m, now);\n",
    "\n          const opp = m.a.uid === me.uid ? m.b : m.a;\n          if (m.phase !== 'accept' && !failed && _rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now);   // ⭐v2.23\n          _rqCancel(m, now);\n"
   ],
   [
    "\n          m.leftBy = me.uid;\n          if (faultId !== m.id) { if (_rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now); else _rqExcuse(me.email, m.id, now, false); }   // 等到超過 15 秒才走 ⇒ 之後再排時也不算（對手可能在他離開後才準備好）\n        }\n",
    "\n          m.leftBy = me.uid;\n          if (!failed) { if (_rqFleeEarly(m, now)) _rqMarkFled(cfg, me.email, now); else _rqNoFault.add(m.id + '|' + me.email); }   // 等到超過 15 秒才走 ⇒ 之後再排時也不算（對手可能在他離開後才準備好）\n        }\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\n *   ・cid：自動清理（關頁、換帳號、遲到的回應）的取消帶上它 ⇒ 伺服器只取消這一次加入的，不碰別的分頁或剛重新開始的配對。\n *     ⭐v6.753 格式「分頁代號-第幾次」：玩家自己按取消時改帶 mcid ⇒ 伺服器照舊全部取消，只有「同一個分頁之後又重新開始的那一次」不受晚到的取消影響。\n */\nconst TAB_ID = Math.random().toString(36).slice(2, 12).padEnd(10, '0');\nlet flowSeq = 0;\nexport interface MatchFlow { who: User | null; cid: string }\n/** cid：接手別頁已經開始的那一輪時帶入（積分賽頁 → 對戰頁），其他情形不給。 */\nexport function newMatchFlow(cid?: string): MatchFlow {\n  return { who: auth.currentUser, cid: cid || TAB_ID + '-' + (++flowSeq).toString(36) };\n}\n",
  "pairs": [
   [
    "\n *   ・cid：自動清理（關頁、換帳號、遲到的回應）的取消帶上它 ⇒ 伺服器只取消這一次加入的，不碰別的分頁或剛重新開始的配對。\n *     ⭐v6.753 格式「分頁代號-第幾次」：玩家自己按取消時改帶 mcid ⇒ 伺服器照舊全部取消，只有「同一個分頁之後又重新開始的那一次」不受晚到的取消影響。\n */\nconst TAB_ID = Math.random().toString(36).slice(2, 12).padEnd(10, '0');\nlet flowSeq = 0;\nexport interface MatchFlow { who: User | null; cid: string }\n/** cid：接手別頁已經開始的那一輪時帶入（積分賽頁 → 對戰頁），其他情形不給。 */\nexport function newMatchFlow(cid?: string): MatchFlow {\n  return { who: auth.currentUser, cid: cid || TAB_ID + '-' + (++flowSeq).toString(36) };\n}\n",
    "\n *   ・cid：自動清理（關頁、換帳號、遲到的回應）的取消帶上它 ⇒ 伺服器只取消這一次加入的，不碰別的分頁或剛重新開始的配對。\n */\nexport interface MatchFlow { who: User | null; cid: string }\nexport function newMatchFlow(): MatchFlow {\n  return { who: auth.currentUser, cid: Date.now().toString(36) + Math.random().toString(36).slice(2, 12).padEnd(10, '0') };\n}\n"
   ],
   [
    "\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept, ...(flow ? { cid: flow.cid } : {}) }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消帶 mcid ⇒ 一律取消，見 MatchFlow）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\nexport function casualMatchLeave(opts: { keepalive?: boolean; flow?: MatchFlow; auto?: boolean; fail?: boolean; matchId?: string; report?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  return post('leave', { ...(opts.flow && !opts.report ? (opts.auto ? { cid: opts.flow.cid } : { mcid: opts.flow.cid }) : {}), ...(opts.fail ? { fail: true, ...(opts.matchId ? { matchId: opts.matchId } : {}), ...(opts.report ? { report: true } : {}) } : {}) }, { keepalive: opts.keepalive, who: opts.flow?.who }, kind);\n}\n",
    "\nexport function casualMatchPoll(kind: MatchKind = 'casual', flow?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> { return post('poll', {}, { who: flow?.who, signal }, kind); }\nexport function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual', flow?: MatchFlow): Promise<CasualMatchResult> { return post('accept', { matchId, accept }, { who: flow?.who }, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number, flow?: MatchFlow): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, { ...(timeoutMs ? { timeoutMs } : {}), who: flow?.who }, kind); }\n/** keepalive：關頁面時也送得出去。⭐v6.752 flow：用哪個帳號取消；auto：自動清理 ⇒ 只取消這一次加入的（玩家自己按取消不帶 ⇒ 一律取消）；fail：自動流程失敗，不是玩家要走；report：只回報、不取消。 */\nexport function casualMatchLeave(opts: { keepalive?: boolean; flow?: MatchFlow; auto?: boolean; fail?: boolean; matchId?: string; report?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  return post('leave', { ...(opts.auto && opts.flow ? { cid: opts.flow.cid } : {}), ...(opts.fail ? { fail: true, ...(opts.matchId ? { matchId: opts.matchId } : {}), ...(opts.report ? { report: true } : {}) } : {}) }, { keepalive: opts.keepalive, who: opts.flow?.who }, kind);\n}\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n  const mt = createRankedMatcher({\n    begin: () => newMatchFlow(),\n    join: (f) => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked', f) : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n",
  "pairs": [
   [
    "\n  const mt = createRankedMatcher({\n    begin: () => newMatchFlow(),\n    join: (f) => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked', f) : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n",
    "\n  const mt = createRankedMatcher({\n    begin: newMatchFlow,\n    join: (f) => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked', f) : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n"
   ],
   [
    "\n    onFound: () => { try { title = document.title; document.title = '⚔️ 找到對手！'; } catch { /* noop */ } try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } },\n    onEnter: (view, flow) => {\n      restoreTitle();\n      const url = base + '/game?mode=online&ranked=1';\n      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: startedName, view, at: Date.now(), cid: flow?.cid, deck: $state.snapshot(startedDeck) as Deck });\n      enterUrl = url;\n",
    "\n    onFound: () => { try { title = document.title; document.title = '⚔️ 找到對手！'; } catch { /* noop */ } try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } },\n    onEnter: (view) => {\n      restoreTitle();\n      const url = base + '/game?mode=online&ranked=1';\n      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: startedName, view, at: Date.now(), deck: $state.snapshot(startedDeck) as Deck });\n      enterUrl = url;\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-match-client.ts": {
  "marker": "\n  /** 雙方都接受 ⇒ 換到對戰頁（只叫一次） */\n  onEnter: (v: CasualMatchView, f?: MatchFlow) => void;\n  /** 剛找到對手（播提示音、改分頁標題） */\n",
  "pairs": [
   [
    "\n  /** 雙方都接受 ⇒ 換到對戰頁（只叫一次） */\n  onEnter: (v: CasualMatchView, f?: MatchFlow) => void;\n  /** 剛找到對手（播提示音、改分頁標題） */\n",
    "\n  /** 雙方都接受 ⇒ 換到對戰頁（只叫一次） */\n  onEnter: (v: CasualMatchView) => void;\n  /** 剛找到對手（播提示音、改分頁標題） */\n"
   ],
   [
    "\n    s.view = v;\n    if (RANKED_ENTER_STATES.includes(v.state)) { gen++; clear(); s.entered = true; emit(); d.onEnter(v, flow); return; }\n    if (v.state === 'hosting') { gen++; clear(); s.view = null; s.notice = '這場對戰已經在另一個分頁開啟'; emit(); return; }\n",
    "\n    s.view = v;\n    if (RANKED_ENTER_STATES.includes(v.state)) { gen++; clear(); s.entered = true; emit(); d.onEnter(v); return; }\n    if (v.state === 'hosting') { gen++; clear(); s.view = null; s.notice = '這場對戰已經在另一個分頁開啟'; emit(); return; }\n"
   ],
   [
    "\n  /** 整副牌組一起帶過去：對戰頁不必等雲端牌組同步完才能進房（建房時限只有 25 秒） */\n  deck: Deck;\n  /** ⭐v6.753 這一輪的流程代號：對戰頁接著用同一個 ⇒ 之後的清理只動這一輪 */\n  cid?: string }\ntype Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;\n",
    "\n  /** 整副牌組一起帶過去：對戰頁不必等雲端牌組同步完才能進房（建房時限只有 25 秒） */\n  deck: Deck }\ntype Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;\n"
   ],
   [
    "\n  try { const h = JSON.parse(st?.getItem(RANKED_HANDOFF_KEY) || 'null') as RankedHandoff | null; return !!h && typeof h.at === 'number' && now >= h.at && now - h.at <= RANKED_HANDOFF_MAX_MS; } catch { return false; }\n}\n/** ⭐v6.753 只看這一輪的流程代號（登入狀態太慢、放棄接手時用來取消這一輪）。 */\nexport function rankedHandoffCid(st: Box | null = box()): string {\n  try { const h = JSON.parse(st?.getItem(RANKED_HANDOFF_KEY) || 'null') as RankedHandoff | null; return h && typeof h.cid === 'string' ? h.cid : ''; } catch { return ''; }\n}\n",
    "\n  try { const h = JSON.parse(st?.getItem(RANKED_HANDOFF_KEY) || 'null') as RankedHandoff | null; return !!h && typeof h.at === 'number' && now >= h.at && now - h.at <= RANKED_HANDOFF_MAX_MS; } catch { return false; }\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.753';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.753';\n",
    "\n */\nexport const VERSION = '6.752';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, rankedHandoffCid, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, rankedUnfinishedRoom } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
  "pairs": [
   [
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, rankedHandoffCid, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, rankedUnfinishedRoom } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, rankedUnfinishedRoom } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n  let rkHandoffWait = $state(rkEntryUrl && casualMatchAvailable() && hasRankedHandoff(Date.now()));   // 一打開就蓋住畫面，等登入狀態回來（約一秒內）\n  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCid: string | null = null;\n  /** 積分賽頁排隊用的那一副（已核對過雲端版本）。本機那份可能是舊的、之後的雲端同步也會整份換掉 decks ⇒ 這一輪配對套牌只認這一副。 */\n",
    "\n  let rkHandoffWait = $state(rkEntryUrl && casualMatchAvailable() && hasRankedHandoff(Date.now()));   // 一打開就蓋住畫面，等登入狀態回來（約一秒內）\n  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCancel = false;\n  /** 積分賽頁排隊用的那一副（已核對過雲端版本）。本機那份可能是舊的、之後的雲端同步也會整份換掉 decks ⇒ 這一輪配對套牌只認這一副。 */\n"
   ],
   [
    "\n    // 12 秒還沒有登入狀態 ⇒ 不再蓋著、說明原因；取消要有登入身分才送得出去 ⇒ 記下來，登入狀態一回來就送（送不出去時伺服器 25 秒後自己取消）\n    rkHandoffTimer = setTimeout(() => { if (!rkHandoffWait) return; rkHandoffWait = false; rkLateCid = rankedHandoffCid(); takeRankedHandoff('', Date.now()); cmError = '進入對戰逾時，請重新配對'; }, 12000);\n  }\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCid !== null) { const c = rkLateCid; rkLateCid = null; if (uid) void casualMatchLeave({ fail: true, ...(c ? { flow: newMatchFlow(c), auto: true } : {}) }, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n",
    "\n    // 12 秒還沒有登入狀態 ⇒ 不再蓋著、說明原因；取消要有登入身分才送得出去 ⇒ 記下來，登入狀態一回來就送（送不出去時伺服器 25 秒後自己取消）\n    rkHandoffTimer = setTimeout(() => { if (!rkHandoffWait) return; rkHandoffWait = false; rkLateCancel = true; takeRankedHandoff('', Date.now()); cmError = '進入對戰逾時，請重新配對'; }, 12000);\n  }\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCancel) { rkLateCancel = false; if (uid) void casualMatchLeave({ fail: true }, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n"
   ],
   [
    "\n    const gen = ++cmGen;\n    cmFlow = newMatchFlow(h.cid); cmFlowJoined = !!h.cid;   // ⭐v6.752 之後的請求都綁這個帳號；⭐v6.753 流程代號接著積分賽頁那一輪用\n    rkHandoffDeck = { gen, deck: h.deck };\n",
    "\n    const gen = ++cmGen;\n    cmFlow = newMatchFlow(); cmFlowJoined = false;   // ⭐v6.752 之後的請求都綁這個帳號；佇列是積分賽頁加入的\n    rkHandoffDeck = { gen, deck: h.deck };\n"
   ],
   [
    "\n  // ⭐v6.752（Sol P2-3／P2-4）這一輪配對綁定的帳號與流程代號；輪詢同時最多一個在路上（說明在 match-api.ts、poll-slot.ts）\n  let cmFlow: MatchFlow | undefined, cmFlowJoined = false, cmJoining = false;   // cmFlowJoined：是本頁自己加入佇列的（⭐v6.753 或從積分賽頁帶著代號接手的）⇒ 自動取消時帶代號\n  const cmPollSlot = createPollSlot();\n",
    "\n  // ⭐v6.752（Sol P2-3／P2-4）這一輪配對綁定的帳號與流程代號；輪詢同時最多一個在路上（說明在 match-api.ts、poll-slot.ts）\n  let cmFlow: MatchFlow | undefined, cmFlowJoined = false, cmJoining = false;   // cmFlowJoined：是本頁自己加入佇列的（從積分賽頁接手的不是 ⇒ 取消時不帶代號）\n  const cmPollSlot = createPollSlot();\n"
   ],
   [
    "\n  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號；fail＝自動流程失敗（不算玩家自己離開）。後兩者只取消這一輪加入的\n  function cmStop(keepalive = false, forceLeave = false, why: 'user' | 'auto' | 'fail' = keepalive ? 'auto' : 'user') {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n",
    "\n  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號（只取消這一輪加入的）；fail＝自動流程失敗（不算玩家自己離開）\n  function cmStop(keepalive = false, forceLeave = false, why: 'user' | 'auto' | 'fail' = keepalive ? 'auto' : 'user') {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n"
   ],
   [
    "\n    cmView = null; cmEntering = false;\n    if (wasActive) void casualMatchLeave({ keepalive, flow: cmFlow, auto: why !== 'user' && cmFlowJoined, fail: why === 'fail', matchId: _mid }, cmKind);\n  }\n",
    "\n    cmView = null; cmEntering = false;\n    if (wasActive) void casualMatchLeave({ keepalive, flow: cmFlow, auto: why === 'auto' && cmFlowJoined, fail: why === 'fail', matchId: _mid }, cmKind);\n  }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n        <div class=\"log-body\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n        <div class=\"log-body\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.708\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.708\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n<div class=\"log-body\" data-ver=\"v6.707\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n        <div class=\"log-body\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n        <div class=\"log-body\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.740\">\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.707\">\n        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.753\n",
  "pairs": [
   [
    "6.753\n",
    "6.752\n"
   ]
  ]
 }
};

export function revertV6753IfPresent(path, source) {
  const edit = V6753_EDITS[path];
  let text = revertV6754IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6753 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
