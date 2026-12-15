// v6726 歷史守衛的精確還原，逐區塊回到 v6725（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { revertV6727IfPresent } from './revert-v6727-deck-post-covers.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6726_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.726';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.725';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "    // <<< PTCG-FRIENDS-DM-BLOCK-END\n    // >>> v208-friend-room-invite\n    // ⭐server v2.08（v6.726，站長 2026-12-14）好友「邀請進房」：房主把好友直接邀請進自己開好的一般對戰房，對方視窗跳出確認鈕。\n    //   ・POST /api/friends/room-invite {fid, roomId}：驗「是好友（accepted）、我坐在那間房的對戰位、房間等待中、還有空位、\n    //     不是自動配對房、對方不在房裡」，把邀請放進**記憶體**（60 秒過期，不寫 DB）。\n    //   ・被邀請方怎麼收到：⚠⚠ **零新輪詢** —— 線上大廳本來就每 2 秒打一發 GET /api/rooms?status=lobby,playing（v1.17 合併輪詢），\n    //     登入玩家那一發多帶 `&iv=<收件碼>`（＝ _frHash('ptcg-room-invite|' + Firebase uid)）。本中介層掛在合併輪詢之前：\n    //       ① 記憶體裡**一筆邀請都沒有** ⇒ 第一行就放行（零成本；平常就是這樣）；\n    //       ② 這位玩家沒有邀請 ⇒ 放行；\n    //       ③ 有邀請 ⇒ 回應多帶 inv（房號、邀請人名字、剩餘毫秒），h 後面接「~邀請簽章」；\n    //          邀請簽章跟上一發一樣 ⇒ 把 h 還原成原本的值交給合併輪詢（內容沒變照樣 204）；不一樣 ⇒ 拿掉 h 逼出一次 200。\n    //     ⇒ 平常完全沒有額外的 DB 查詢；只有「有人被邀請」那 60 秒內，被邀請的那個人多拿到幾次 200。\n    //   ・只回房號＋邀請人名字，不回 email／uid。被邀請方畫面一定顯示房名與房主（client 從自己的大廳列表取）。\n    const FR_RINV_TTL_MS = 60000;\n    const FR_RINV_MAX_KEYS = 2000;            // 同時有邀請的人數上限（超過回 503，不讓記憶體無限長）\n    const FR_RINV_PER_KEY = 3;                // 每個人同時最多保留 3 筆（取最新）\n    const FR_RINV_GAP_MS = 3000;              // 同一位邀請人兩次邀請至少間隔 3 秒\n    const FR_RINV_PAIR_GAP_MS = 10000;        // 同一位邀請人對同一位好友至少間隔 10 秒\n    const _frRinv = new Map();                // 收件碼 → [{ id, roomId, from, exp }]\n    const _frRinvLast = new Map();            // 'u:'+email ／ 'p:'+email+'|'+fid → 最後一次邀請時間\n    const _frRinvUid = new Map();             // email → { uid, at }（Firebase uid 查詢快取）\n    let _frRinvPrunedAt = 0;\n    // 收件碼＝HMAC-SHA256(伺服器秘密, 'ptcg-room-invite|' + Firebase uid) 前 24 字（審查 P2-1：不能讓別人用公開的 uid 自己算出來偷看邀請）。\n    //   秘密存在主機檔案 /opt/ptcg/api/.room-invite-secret（權限 600，第一次用到時自動產生；重啟不變，玩家手上的收件碼才不會失效）；\n    //   檔案寫不進去 ⇒ 只放記憶體（重啟後要重新整理頁面才收得到邀請，功能不會壞）。\n    //   client 不自己算：登入玩家讀 GET /api/player-profile/me 時由伺服器發給他（那一發本來就有，不是新請求）。\n    const FR_RINV_SECRET_FILE = '/opt/ptcg/api/.room-invite-secret';\n    let _frRinvSecretP = null;\n    function _frRinvSecret() {\n      if (!_frRinvSecretP) {\n        _frRinvSecretP = (async () => {\n          const cr = await import('crypto');\n          let sec = '';\n          try {\n            const _fs = await import('fs');\n            let canWrite = true;\n            try { sec = String(_fs.readFileSync(FR_RINV_SECRET_FILE, 'utf8') || '').trim(); }\n            catch (_e1) {\n              sec = '';\n              // （複審 P3）只有「檔案不存在」才建新的；其他讀取錯誤（例如權限）不覆寫既有秘密，這一輪只放記憶體\n              if (!(_e1 && _e1.code === 'ENOENT')) { canWrite = false; console.warn('[friends] room-invite 秘密檔讀取失敗（' + String((_e1 && (_e1.code || _e1.message)) || _e1).slice(0, 60) + '），本次只用記憶體'); }\n            }\n            if (sec.length < 32) {\n              sec = cr.randomBytes(32).toString('hex');\n              if (canWrite) {\n                try { _fs.writeFileSync(FR_RINV_SECRET_FILE, sec + '\\n', { mode: 0o600, flag: 'wx' }); }\n                catch (_e2) {\n                  // flag 'wx'：別人剛好先建好 ⇒ 改讀那一份；真的寫不進去 ⇒ 記一次 log、只放記憶體（重啟後玩家要重新整理才收得到邀請）\n                  let other = '';\n                  try { other = String(_fs.readFileSync(FR_RINV_SECRET_FILE, 'utf8') || '').trim(); } catch (_e3) { other = ''; }\n                  if (other.length >= 32) sec = other;\n                  else console.warn('[friends] room-invite 秘密檔寫不進去（' + String((_e2 && (_e2.code || _e2.message)) || _e2).slice(0, 60) + '），本次只用記憶體');\n                }\n              }\n            }\n          } catch (_e) { if (sec.length < 32) sec = cr.randomBytes(32).toString('hex'); }\n          return { cr, sec };\n        })();\n        _frRinvSecretP.catch(() => { _frRinvSecretP = null; });\n      }\n      return _frRinvSecretP;\n    }\n    async function _frRinvKeyFor(uid) {\n      const { cr, sec } = await _frRinvSecret();\n      return cr.createHmac('sha256', sec).update('ptcg-room-invite|' + String(uid || '')).digest('hex').slice(0, 24);\n    }\n    function _frRinvPrune(now) {\n      for (const [k, list] of _frRinv) {\n        const keep = list.filter((e) => e.exp > now);\n        if (keep.length) { if (keep.length !== list.length) _frRinv.set(k, keep); } else _frRinv.delete(k);\n      }\n      if (_frRinvLast.size > 5000) { for (const [k, t] of _frRinvLast) { if (now - t > 60000) _frRinvLast.delete(k); } }\n    }\n    async function _frRinvUidByEmail(email) {\n      const now = Date.now();\n      const c = _frRinvUid.get(email);\n      if (c && now - c.at < 10 * 60000) return c.uid;\n      let uid = null;\n      try {\n        if (TADMIN && TADMIN.apps && TADMIN.apps.length) {\n          const u = await TADMIN.auth().getUserByEmail(email);\n          uid = (u && typeof u.uid === 'string' && u.uid) ? u.uid : null;\n        }\n      } catch (_e) { uid = null; }\n      if (_frRinvUid.size >= 2000) _frRinvUid.clear();\n      if (uid) _frRinvUid.set(email, { uid, at: now });\n      return uid;\n    }\n    app.post('/api/friends/room-invite', async (req, res) => {\n      try {\n        const me = await _frGate(req, res); if (!me) return;\n        const b = req.body || {};\n        const code = typeof b.roomId === 'string' ? b.roomId.trim().toUpperCase() : '';\n        if (!/^[A-Z0-9]{3,16}$/.test(code)) return res.status(400).json({ error: '房號不正確', code: 'friends-rinv-bad-room', friendsApi: 1 });\n        const now = Date.now();\n        _frRinvPrune(now);\n        const lastMe = _frRinvLast.get('u:' + me.email) || 0;\n        if (now - lastMe < FR_RINV_GAP_MS) return res.status(429).json({ error: '邀請太快了，請稍候再試', code: 'friends-rinv-too-fast', friendsApi: 1 });\n        const cur = await _frFindMine(db.collection(FR_COLL), me.email, b.fid);\n        // 被對方封鎖：回成功但什麼都不放（不洩漏封鎖，與私聊同一規則）\n        if (cur && cur.status === 'blocked' && cur.blockedBy !== me.email) return res.json({ ok: true, friendsApi: 1, ttlSec: Math.round(FR_RINV_TTL_MS / 1000) });\n        if (!cur || cur.status !== 'accepted') return res.status(403).json({ error: '只能邀請目前的好友', code: 'friends-rinv-not-friends', friendsApi: 1 });\n        const other = cur.a === me.email ? cur.b : cur.a;\n        const pairKey = 'p:' + me.email + '|' + String(b.fid);\n        if (now - (_frRinvLast.get(pairKey) || 0) < FR_RINV_PAIR_GAP_MS) return res.status(429).json({ error: '剛剛已經邀請過這位好友了，請稍候再試', code: 'friends-rinv-too-fast', friendsApi: 1 });\n        const room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, autoMatch: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.name': 1 } });\n        if (!room || !Array.isArray(room.seats)) return res.status(404).json({ error: '找不到這個房間', code: 'friends-rinv-room-gone', friendsApi: 1 });\n        if (room.status !== 'lobby' || room.autoMatch === true) return res.status(409).json({ error: '房間已經開始對戰，或不是一般對戰房', code: 'friends-rinv-not-lobby', friendsApi: 1 });\n        const s0 = room.seats[0] || {}, s1 = room.seats[1] || {};\n        const e0 = _frNormEmail(s0.email), e1 = _frNormEmail(s1.email);\n        const mine = e0 === me.email ? s0 : (e1 === me.email ? s1 : null);\n        if (!mine) return res.status(403).json({ error: '你不在這個房間的對戰位上', code: 'friends-rinv-not-in-room', friendsApi: 1 });\n        if (e0 === other || e1 === other) return res.status(409).json({ error: '這位好友已經在房間裡了', code: 'friends-rinv-already-in', friendsApi: 1 });\n        if (s0.uid && s1.uid) return res.status(409).json({ error: '房間的兩個對戰位都已經有人了', code: 'friends-rinv-full', friendsApi: 1 });\n        const toUid = await _frRinvUidByEmail(other);\n        if (!toUid) return res.status(409).json({ error: '暫時找不到這位好友的帳號，請稍後再試', code: 'friends-rinv-no-uid', friendsApi: 1 });\n        const key = await _frRinvKeyFor(toUid);\n        if (!_frRinv.has(key) && _frRinv.size >= FR_RINV_MAX_KEYS) return res.status(503).json({ error: '邀請太多了，請稍後再試', code: 'friends-rinv-busy', friendsApi: 1 });\n        const list = (_frRinv.get(key) || []).filter((e) => e.exp > now && e.roomId !== code);\n        list.push({ id: _frHash(key + '|' + code + '|' + now + '|' + Math.random()).slice(0, 16), roomId: code, from: _frNick(mine.name) || me.nick || '好友', exp: now + FR_RINV_TTL_MS });\n        _frRinv.set(key, list.slice(-FR_RINV_PER_KEY));\n        _frRinvLast.set('u:' + me.email, now);\n        _frRinvLast.set(pairKey, now);\n        res.json({ ok: true, friendsApi: 1, ttlSec: Math.round(FR_RINV_TTL_MS / 1000) });\n      } catch (e) { _frFail(res, e, 'room-invite'); }\n    });\n    // 大廳合併輪詢的前置中介層（見上方說明）\n    const _frRinvRoomsMw = (req, res, next) => {\n      try {\n        if (_frRinv.size === 0) return next();                                       // ① 平常：零成本\n        const now = Date.now();\n        if (now - _frRinvPrunedAt > 30000) { _frRinvPrunedAt = now; _frRinvPrune(now); if (_frRinv.size === 0) return next(); }   // 過期的清掉，回到 ①\n        if (String((req && req.method) || '').toUpperCase() !== 'GET') return next();\n        const url0 = String((req && (req.originalUrl || req.url)) || '');\n        const qi = url0.indexOf('?');\n        if (qi < 0 || url0.slice(0, qi) !== '/api/rooms') return next();\n        const parts = url0.slice(qi + 1).split('&');\n        let iv = '', st = '', hIdx = -1;\n        for (let i = 0; i < parts.length; i++) {\n          const kv = parts[i];\n          if (kv.indexOf('iv=') === 0) iv = kv.slice(3);\n          else if (kv.indexOf('status=') === 0) st = decodeURIComponent(kv.slice(7));\n          else if (kv.indexOf('h=') === 0) hIdx = i;\n        }\n        if (st !== 'lobby,playing' || !/^[0-9a-f]{24}$/.test(iv)) return next();\n        const list = (_frRinv.get(iv) || []).filter((e) => e.exp > now);\n        if (!list.length) return next();                                             // ② 沒有給這個人的邀請\n        const sig = list.map((e) => e.id).join('.');\n        const h0 = hIdx >= 0 ? decodeURIComponent(parts[hIdx].slice(2)) : '';\n        const tl = h0.indexOf('~');\n        const hBase = tl >= 0 ? h0.slice(0, tl) : h0;\n        const hSig = tl >= 0 ? h0.slice(tl + 1) : '';\n        if (hIdx >= 0) {\n          if (hSig === sig && hBase) parts[hIdx] = 'h=' + encodeURIComponent(hBase);  // 邀請沒變 ⇒ 交回原本的 h（內容沒變照樣 204）\n          else parts.splice(hIdx, 1);                                                  // 邀請變了 ⇒ 逼出一次 200\n          const nu = url0.slice(0, qi) + '?' + parts.join('&');\n          req.url = nu;\n          try { req.originalUrl = nu; } catch (_e) { /* ignore */ }\n        }\n        const json0 = res.json.bind(res);\n        res.json = (body) => {\n          if (body && body.combined === true && typeof body.h === 'string') {\n            const t = Date.now();\n            body = { ...body, h: body.h + '~' + sig,\n              inv: list.map((e) => ({ id: e.id, roomId: e.roomId, from: e.from, ttl: Math.max(0, e.exp - t) })) };\n          }\n          return json0(body);\n        };\n        return next();\n      } catch (_e) { return next(); }\n    };\n    app.use(_frRinvRoomsMw);\n    {\n      // 搬到合併輪詢中介層（_roomsCombinedMw）的正前方；找不到就放棄（邀請照樣能送，只是對方收不到）\n      let st = null;\n      try { st = (app._router && app._router.stack) || (app.router && app.router.stack) || null; } catch (_e) { st = null; }\n      let ok = false;\n      if (Array.isArray(st)) {\n        const mi = st.map((l) => (l && l.handle)).lastIndexOf(_frRinvRoomsMw);\n        const ci = st.findIndex((l) => !!(l && l.handle && l.handle.name === '_roomsCombinedMw'));\n        if (mi > 0 && ci >= 0 && ci < mi) { const ly = st.splice(mi, 1)[0]; st.splice(ci, 0, ly); ok = true; }\n      }\n      console.log('[friends] room-invite endpoint registered (v2.08) rooms-hook hoisted=' + ok);\n    }\n    // <<< v208-friend-room-invite\n    // >>> v162-casual-reclaim\n",
   "    // <<< PTCG-FRIENDS-DM-BLOCK-END\n    // >>> v162-casual-reclaim\n"
  ],
  [
   "    // <<< v206-profile-post-engagement\n    // >>> v208-profile-post-engagement-default\n    // ⭐server v2.08（v6.726，站長 2026-12-14）：名片「投稿互動」改成預設顯示，但互動數為 0 的玩家維持不顯示。\n    //   pref＝玩家自己存的 showPostEngagement：true／false 一律照玩家的選擇；從沒設定過（undefined／null）⇒ 互動數 > 0 才顯示。\n    //   ⚠ 互動數算不出來（null：索引或 DB 暫時不能用、同時計算超過 6 筆）且沒設定過 ⇒ 不顯示（寧可少顯示，不顯示錯的）。\n    function _profEffectiveShowPostEngagement(pref, engagement) {\n      if (pref === true) return true;\n      if (pref === false) return false;\n      return typeof engagement === 'number' && engagement > 0;\n    }\n    /** 玩家自己存的設定（三態）：true／false／null＝沒設定過（跟著互動數自動決定）。 */\n    //   ⚠（審查 P2-2）v6.724～v6.725 的編輯器每次存檔都把 false 寫進去 ⇒ 只有帶 showPostEngagementSetAt（v2.08 起玩家真的按過）的 false 才算明確關閉。\n    function _profPostEngagementPref(doc) {\n      const v = doc ? doc.showPostEngagement : undefined;\n      if (v === true) return true;\n      if (v === false && doc && typeof doc.showPostEngagementSetAt === 'number') return false;\n      return null;\n    }\n    // <<< v208-profile-post-engagement-default\n    async function _profBuildPublicCard(targetEmail, fallbackNick, fallbackUid, viewerEmail) {\n",
   "    // <<< v206-profile-post-engagement\n    async function _profBuildPublicCard(targetEmail, fallbackNick, fallbackUid, viewerEmail) {\n"
  ],
  [
   "      const uidForGoogle = (doc && doc.uid) || fallbackUid || summary.lastUid || '';\n      // ⭐v2.08：玩家明確關閉才不查；沒設定過也要查（互動數 > 0 才顯示）。名片有快取（同一位作者 10 分鐘內共用）＋同時計算上限 6。\n      const postEngagementPref = _profPostEngagementPref(doc);\n      const [googleVerified, postEngagementRaw] = await Promise.all([\n        _profIsGoogleVerified(uidForGoogle, doc && doc.googleVerified),\n        (postEngagementPref !== false && doc && doc.uid) ? _profLoadPostEngagement(doc.uid) : null,\n      ]);\n      const showPostEngagement = _profEffectiveShowPostEngagement(postEngagementPref, postEngagementRaw);\n      const postEngagement = showPostEngagement ? postEngagementRaw : null;\n      const honorByEvent = new Map(summary.honors.map((h) => [h.eventId, h]));\n",
   "      const uidForGoogle = (doc && doc.uid) || fallbackUid || summary.lastUid || '';\n      const showPostEngagement = doc?.showPostEngagement === true;\n      const [googleVerified, postEngagement] = await Promise.all([\n        _profIsGoogleVerified(uidForGoogle, doc && doc.googleVerified),\n        showPostEngagement ? _profLoadPostEngagement(doc.uid) : null,\n      ]);\n      const honorByEvent = new Map(summary.honors.map((h) => [h.eventId, h]));\n"
  ],
  [
   "            showTotalWins: !(doc && doc.showTotalWins === false),\n            // ⭐v2.08：有算互動數時回「實際會不會顯示」；另外回玩家自己存的三態設定（編輯器用來判斷是不是自動）\n            showPostEngagement: includePostEngagement\n              ? _profEffectiveShowPostEngagement(_profPostEngagementPref(doc), postEngagement)\n              : doc?.showPostEngagement === true,\n            postEngagementPref: _profPostEngagementPref(doc),\n            ...(includePostEngagement ? { postEngagement } : {}),\n            // ⭐v2.08 好友邀請進房的收件碼（只發給本人；client 拿它在大廳輪詢帶 &iv=）\n            roomInviteKey: await _frRinvKeyFor(me.uid).catch(() => null),\n            showOfficialCrowns: !(doc && doc.showOfficialCrowns === false),\n",
   "            showTotalWins: !(doc && doc.showTotalWins === false),\n            showPostEngagement: doc?.showPostEngagement === true,\n            ...(includePostEngagement ? { postEngagement } : {}),\n            showOfficialCrowns: !(doc && doc.showOfficialCrowns === false),\n"
  ],
  [
   "        }\n        // ⭐v2.08（審查 P2-2）：只有新版編輯器「玩家真的按過切換鈕」才會帶 postEngagementExplicit:true，\n        //   這時才記成明確選擇（多寫 showPostEngagementSetAt）。舊版前端每次存檔都送 false ⇒ 不帶旗標的 false 一律忽略（維持自動）；\n        //   不帶旗標的 true 照收（舊版只有玩家按過才會是 true）。\n        if (b.showPostEngagement === true || (b.showPostEngagement === false && b.postEngagementExplicit === true)) {\n          updateDoc.showPostEngagement = b.showPostEngagement;\n          updateDoc.showPostEngagementSetAt = now;\n        }\n        const profiles = db.collection(PROF_COLL);\n",
   "        }\n        if (typeof b.showPostEngagement === 'boolean') updateDoc.showPostEngagement = b.showPostEngagement;\n        const profiles = db.collection(PROF_COLL);\n"
  ],
  [
   "            showTotalWins: current?.showTotalWins !== false,\n            showPostEngagement: _profEffectiveShowPostEngagement(_profPostEngagementPref(current), postEngagement),\n            postEngagementPref: _profPostEngagementPref(current),\n            postEngagement,\n",
   "            showTotalWins: current?.showTotalWins !== false,\n            showPostEngagement: current?.showPostEngagement === true,\n            postEngagement,\n"
  ]
 ],
 "src/lib/audio/sfx.ts": [
  [
   "  | 'attack-nodamage'  // 純效果招式（卡面沒有傷害、或這次實際造成 0 傷害）\n  // v6.726 新增（站長 2026-12-14）\n  | 'match-found'      // 自動配對找到對手／好友邀請進房（上揚琶音＋亮音）\n  | 'coin-spin'        // 開局擲硬幣：硬幣彈起旋轉（揭曉時另播 coin）\n  | `attack-${EnergyType}`;\n",
   "  | 'attack-nodamage'  // 純效果招式（卡面沒有傷害、或這次實際造成 0 傷害）\n  | `attack-${EnergyType}`;\n"
  ],
  [
   "      || name === 'attach-energy' || name === 'ability' || name === 'prize-take'\n      || name === 'place-card' || name === 'coin-spin') {\n    return 'ui';\n  }\n  if (name === 'ko' || name === 'victory-fanfare' || name === 'game-win'\n      || name === 'game-lose' || name === 'ready-go' || name === 'match-found' || name.startsWith('attack-')) {\n    return 'sfx';\n",
   "      || name === 'attach-energy' || name === 'ability' || name === 'prize-take'\n      || name === 'place-card') {\n    return 'ui';\n  }\n  if (name === 'ko' || name === 'victory-fanfare' || name === 'game-win'\n      || name === 'game-lose' || name === 'ready-go' || name.startsWith('attack-')) {\n    return 'sfx';\n"
  ],
  [
   "    else if (name === 'attack-nodamage') playAttackNoDamage(c, gain, t);\n    else if (name === 'match-found') playMatchFound(c, gain, t);\n    else if (name === 'coin-spin') playCoinSpin(c, gain, t);\n    else if (name.startsWith('attack-')) {\n",
   "    else if (name === 'attack-nodamage') playAttackNoDamage(c, gain, t);\n    else if (name.startsWith('attack-')) {\n"
  ],
  [
   "  metalClink(c, out, t + 0.18,   720, 0.15);\n}\n\n/**\n * v6.726 開局擲硬幣「彈起旋轉」：先一聲彈指（金屬較亮），接著一串愈來愈輕、愈來愈密的小金屬顫音（硬幣在空中轉）。\n * 長度約 1.3 秒（開局 overlay 的旋轉段是 2 秒，揭曉時再播 coin／coin-tails 的落定聲）。\n */\nfunction playCoinSpin(c: AudioContext, out: GainNode, t: number): void {\n  metalClink(c, out, t, 1700, 0.20);\n  let at = t + 0.16;\n  let gap = 0.13;\n  for (let i = 0; i < 9; i++) {\n    metalClink(c, out, at, 2100 + (i % 2) * 260, Math.max(0.03, 0.10 - i * 0.008));\n    at += gap;\n    gap = Math.max(0.07, gap * 0.9);\n  }\n}\n\n/**\n * v6.726 配對成功：明亮的上揚四音琶音（Do Mi Sol 高Do），最後一聲加泛音閃一下。\n * 用三角波，聽起來像「叮叮叮～」的通知音，不像對戰中的任何一個音，玩家一聽就知道「找到人了」。\n */\nfunction playMatchFound(c: AudioContext, out: GainNode, t: number): void {\n  const notes = [523.25, 659.25, 783.99, 1046.5];\n  notes.forEach((f, i) => beep(c, out, t + i * 0.085, f, i === notes.length - 1 ? 0.55 : 0.22, 'triangle', 0.24));\n  beep(c, out, t + 0.255, 2093, 0.4, 'sine', 0.08);\n}\n",
   "  metalClink(c, out, t + 0.18,   720, 0.15);\n}\n"
  ]
 ],
 "src/lib/friends/friends-api.ts": [
  [
   "/** v6.288：dm 路徑的特殊規則（見檔頭）。`dm:true` ⇒ 204 當成功（回 `{noNew:true}`）、負向只記私聊自己的狀態。 */\ninterface RequestOpts {\n  dm?: boolean;\n  /** v6.726：新端點（舊伺服器會 404）⇒ 404 只回這一發失敗，**不**把整個好友功能記成「不支援」。 */\n  noNeg?: boolean;\n}\nasync function requestJson<T>(ctx: FriendsCtx, path: string, init: RequestInit, opts: RequestOpts = {}): Promise<FriendsResult<T>> {\n",
   "/** v6.288：dm 路徑的特殊規則（見檔頭）。`dm:true` ⇒ 204 當成功（回 `{noNew:true}`）、負向只記私聊自己的狀態。 */\ninterface RequestOpts { dm?: boolean }\nasync function requestJson<T>(ctx: FriendsCtx, path: string, init: RequestInit, opts: RequestOpts = {}): Promise<FriendsResult<T>> {\n"
  ],
  [
   "  }\n  if (opts.noNeg) return fail('unsupported', FRIENDS_ROOM_INVITE_UNSUPPORTED_MSG, 'http-' + status, status);\n  remember(ctx.uid, 'unsupported');\n",
   "  }\n  remember(ctx.uid, 'unsupported');\n"
  ],
  [
   "\n// ── ⭐ v6.726 好友邀請進房 ─────────────────────────────────────────────────────────\nexport const FRIENDS_ROOM_INVITE_UNSUPPORTED_MSG = '伺服器還沒有提供「邀請好友進房」功能，請稍後再試。';\n/**\n * POST /api/friends/room-invite {fid, roomId} —— 把好友邀請進我坐著的那間等待中的一般對戰房。\n * 伺服器會驗：是好友、我坐在那間房、房間還在等待中而且有空位；對方在線上大廳時，下一次房間列表更新就會跳出確認視窗。\n */\nexport async function sendRoomInvite(ctx: FriendsCtx, fid: string, roomId: string): Promise<FriendsResult<{ ttlSec: number }>> {\n  if (!/^[0-9a-f]{8,32}$/.test(fid)) return fail('rejected', '找不到這位好友，請重新整理好友名單。', 'bad-fid', 0);\n  const code = String(roomId || '').trim().toUpperCase();\n  if (!/^[A-Z0-9]{3,16}$/.test(code)) return fail('rejected', '房號不正確。', 'bad-room', 0);\n  const r = await requestJson<Record<string, unknown>>(ctx, '/api/friends/room-invite', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ fid, roomId: code }),\n  }, { noNeg: true });\n  if (!r.ok) return r;\n  return { ok: true, data: { ttlSec: typeof r.data.ttlSec === 'number' ? r.data.ttlSec : 60 } };\n}\n\n/** ⚠ 只給守衛用：把模組層級狀態清乾淨，讓每一條斷言互不污染。 */\n",
   "\n/** ⚠ 只給守衛用：把模組層級狀態清乾淨，讓每一條斷言互不污染。 */\n"
  ]
 ],
 "src/lib/game/oracle-client.ts": [
  [
   "): Promise<{ rooms: OracleRoom[]; h: string } | typeof ROOMS_UNCHANGED | typeof ROOMS_COMBINED_UNSUPPORTED> {\n  // ⭐v6.726 好友邀請進房：登入玩家多帶收件碼 `&iv=`（沒有邀請時伺服器不看它；見 $lib/friends/room-invite.ts）。\n  //   ⚠ 走 globalThis 上的掛勾、不 import：多支舊守衛把本檔（或這支函式原文）轉成 CJS／new Function 實跑\n  //     （test-v6217、test-v6245、test-v6246、test-v6392…），多一個 import 就會在那裡變成 require 而炸掉。\n  //     掛勾由 room-invite.ts 載入時自己掛上；沒掛（舊守衛、還沒載入）⇒ 行為與舊版逐字相同。\n  const _rih = (globalThis as { __ptcgRoomInviteHook?: { probeQuery?: () => string; ingest?: (raw: unknown) => void } }).__ptcgRoomInviteHook;\n  const _ivq = _rih && typeof _rih.probeQuery === 'function' ? _rih.probeQuery() : '';\n  const q = `?status=${encodeURIComponent('lobby,playing')}${h ? `&h=${encodeURIComponent(h)}` : ''}${_ivq}`;\n  const res = await oracleApi<{ rooms: OracleRoom[]; combined?: boolean; h?: string; inv?: unknown } | undefined>(`/api/rooms${q}`);\n  if (res === undefined) return ROOMS_UNCHANGED;                       // 204:內容沒變\n  if (!res || res.combined !== true) return ROOMS_COMBINED_UNSUPPORTED; // 舊伺服器/middleware 沒生效\n  if (_rih && typeof _rih.ingest === 'function') { try { _rih.ingest(res.inv); } catch { /* 邀請壞掉不影響大廳列表 */ } }\n  return { rooms: Array.isArray(res.rooms) ? res.rooms : [], h: String(res.h ?? '') };\n",
   "): Promise<{ rooms: OracleRoom[]; h: string } | typeof ROOMS_UNCHANGED | typeof ROOMS_COMBINED_UNSUPPORTED> {\n  const q = `?status=${encodeURIComponent('lobby,playing')}${h ? `&h=${encodeURIComponent(h)}` : ''}`;\n  const res = await oracleApi<{ rooms: OracleRoom[]; combined?: boolean; h?: string } | undefined>(`/api/rooms${q}`);\n  if (res === undefined) return ROOMS_UNCHANGED;                       // 204:內容沒變\n  if (!res || res.combined !== true) return ROOMS_COMBINED_UNSUPPORTED; // 舊伺服器/middleware 沒生效\n  return { rooms: Array.isArray(res.rooms) ? res.rooms : [], h: String(res.h ?? '') };\n"
  ]
 ],
 "src/lib/profile/PlayerProfileEditor.svelte": [
  [
   "  let showPostEngagement = $state(false);\n  // ⭐v6.726 投稿互動預設顯示（互動數 0 仍不顯示）：玩家沒動過這顆切換鈕就不送這個欄位，\n  //   讓伺服器繼續「跟著互動數自動決定」；一存檔就把自動寫死成某個值的話，之後有了互動也不會自動顯示。\n  let postEngagementTouched = $state(false);\n  let showOfficialCrowns = $state(true);\n",
   "  let showPostEngagement = $state(false);\n  let showOfficialCrowns = $state(true);\n"
  ],
  [
   "      pinnedIds = [...(p.pinnedHonorIds || [])];\n      showTotalWins = p.showTotalWins !== false;\n      showPostEngagement = p.showPostEngagement === true;\n      postEngagementTouched = false;\n      showOfficialCrowns = p.showOfficialCrowns !== false;\n      showCommunityCrowns = p.showCommunityCrowns !== false;\n      onloaded?.(p);\n",
   "      pinnedIds = [...(p.pinnedHonorIds || [])];\n      showTotalWins = p.showTotalWins !== false;\n      showPostEngagement = p.showPostEngagement === true;\n      showOfficialCrowns = p.showOfficialCrowns !== false;\n      showCommunityCrowns = p.showCommunityCrowns !== false;\n      onloaded?.(p);\n"
  ],
  [
   "        showTotalWins,\n        ...(postEngagementTouched ? { showPostEngagement } : {}),\n        showOfficialCrowns,\n",
   "        showTotalWins,\n        showPostEngagement,\n        showOfficialCrowns,\n"
  ],
  [
   "      pinnedIds = [...(p.pinnedHonorIds || [])];\n      showTotalWins = p.showTotalWins !== false;\n      showPostEngagement = p.showPostEngagement === true;\n      postEngagementTouched = false;\n      showOfficialCrowns = p.showOfficialCrowns !== false;\n      showCommunityCrowns = p.showCommunityCrowns !== false;\n      saveOk = true;\n",
   "      pinnedIds = [...(p.pinnedHonorIds || [])];\n      showTotalWins = p.showTotalWins !== false;\n      showPostEngagement = p.showPostEngagement === true;\n      showOfficialCrowns = p.showOfficialCrowns !== false;\n      showCommunityCrowns = p.showCommunityCrowns !== false;\n      saveOk = true;\n"
  ],
  [
   "            title=\"公開牌組投稿的按讚與下載合計\"\n            onclick={() => { showPostEngagement = !showPostEngagement; postEngagementTouched = true; saveMsg = ''; }}\n          >\n",
   "            title=\"公開牌組投稿的按讚與下載合計\"\n            onclick={() => { showPostEngagement = !showPostEngagement; saveMsg = ''; }}\n          >\n"
  ]
 ],
 "src/lib/profile/PlayerProfileModal.svelte": [
  [
   "    visibleProfilePostEngagement,\n    splitHonorEventName,\n    type PlayerProfilePublic,\n",
   "    visibleProfilePostEngagement,\n    type PlayerProfilePublic,\n"
  ],
  [
   "                {#each card.pinnedHonors as h (h.eventId)}\n                  {@const hp = splitHonorEventName(h.eventName)}\n                  <li class=\"ppm-honor-row\">\n",
   "                {#each card.pinnedHonors as h (h.eventId)}\n                  <li class=\"ppm-honor-row\">\n"
  ],
  [
   "                    {#if h.date}<span class=\"ppm-h-date\">{formatHonorDate(h.date)}</span>{/if}\n                    <!-- ⭐v6.726 名次（冠軍／亞軍／4強）獨立一段、不會被擠掉；空間不夠時先省略賽事名，手機窄畫面再藏開賽時段 -->\n                    <span class=\"ppm-h-name\" title={`${h.eventName} ${h.placementLabel}`}>\n                      <span class=\"ppm-h-ev\">{hp.before}{#if hp.time}<span class=\"ppm-h-time\">{hp.time}</span>{/if}{hp.after}</span><b class=\"ppm-h-place\">・{h.placementLabel}</b>\n                    </span>\n",
   "                    {#if h.date}<span class=\"ppm-h-date\">{formatHonorDate(h.date)}</span>{/if}\n                    <span class=\"ppm-h-name\" title={`${h.eventName} ${h.placementLabel}`}>\n                      {h.eventName}・<b>{h.placementLabel}</b>\n                    </span>\n"
  ],
  [
   "    white-space: nowrap;\n    /* v6.726：賽事名可以縮、名次不縮 */\n    display: flex;\n    flex: 1 1 auto;\n  }\n  .ppm-h-ev {\n    min-width: 0;\n    overflow: hidden;\n    text-overflow: ellipsis;\n    white-space: nowrap;\n  }\n  .ppm-h-place {\n    flex-shrink: 0;\n    white-space: nowrap;\n  }\n  /* v6.726 手機窄畫面：開賽時段（例：21:00）比較不重要，藏起來把空間留給名次 */\n  @media (max-width: 600px) {\n    .ppm-h-time { display: none; }\n  }\n",
   "    white-space: nowrap;\n  }\n"
  ]
 ],
 "src/lib/profile/profile-api.ts": [
  [
   "  showPostEngagement?: boolean;\n  /** v6.726 玩家自己存的設定：true／false＝明確選擇；null／缺席＝沒設定過（伺服器依互動數 > 0 自動決定）。 */\n  postEngagementPref?: boolean | null;\n  /** v6.726 好友邀請進房的收件碼（只有 /me 會回；伺服器用秘密算，client 不自己算）。 */\n  roomInviteKey?: string | null;\n  casualOnlineWins?: number;\n",
   "  showPostEngagement?: boolean;\n  casualOnlineWins?: number;\n"
  ],
  [
   "  if (payload.showTotalWins !== undefined) clean.showTotalWins = !!payload.showTotalWins;\n  if (payload.showPostEngagement !== undefined) {\n    clean.showPostEngagement = payload.showPostEngagement;\n    // v6.726：告訴伺服器這是玩家真的按過切換鈕的明確選擇（舊版編輯器每次都送 false，伺服器靠這個旗標分辨）\n    clean.postEngagementExplicit = true;\n  }\n  if (payload.showOfficialCrowns !== undefined) clean.showOfficialCrowns = !!payload.showOfficialCrowns;\n",
   "  if (payload.showTotalWins !== undefined) clean.showTotalWins = !!payload.showTotalWins;\n  if (payload.showPostEngagement !== undefined) clean.showPostEngagement = payload.showPostEngagement;\n  if (payload.showOfficialCrowns !== undefined) clean.showOfficialCrowns = !!payload.showOfficialCrowns;\n"
  ],
  [
   "}\n\n/**\n * v6.726 名片「代表榮譽」：把賽事名裡的開賽時段（例：「網站賽-311【21:00 瑞士制】」的「21:00 」）拆出來，\n * 讓手機窄畫面可以把時段藏起來，空間留給後面的「冠軍／亞軍／4強」。\n * 只拆第一個「時:分」；沒有時段就整段放在 before。三段接回去一定等於原字串（守衛逐字驗）。\n */\nexport function splitHonorEventName(name: unknown): { before: string; time: string; after: string } {\n  const s = typeof name === 'string' ? name : '';\n  const m = /(^|[^\\d])(\\d{1,2}:\\d{2})(\\s*)/.exec(s);\n  if (!m) return { before: s, time: '', after: '' };\n  const start = m.index + m[1].length;\n  const end = start + m[2].length + m[3].length;\n  return { before: s.slice(0, start), time: s.slice(start, end), after: s.slice(end) };\n}\n",
   "}\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.726';\n",
   " */\nexport const VERSION = '6.725';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  import { friendsEntryVisible, friendsBattleEntryVisible, requestFriendFromBattle, friendsRequestReplyText, type FriendsBattleTarget, type FriendRow } from '$lib/friends/friends-api';   // v6.283 線上大廳「👥 好友」入口（純函式、零請求）；v6.284 賽後／設定「將對手加為好友」\n  import FriendsPanel from '$lib/friends/FriendsPanel.svelte';\n  // ⭐v6.726 好友邀請進房：等待室的「邀請好友」與被邀請方的確認視窗（收件靠大廳既有的房間列表輪詢，零新請求）\n  import RoomInviteFriends from '$lib/friends/RoomInviteFriends.svelte';\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n",
   "  import { friendsEntryVisible, friendsBattleEntryVisible, requestFriendFromBattle, friendsRequestReplyText, type FriendsBattleTarget, type FriendRow } from '$lib/friends/friends-api';   // v6.283 線上大廳「👥 好友」入口（純函式、零請求）；v6.284 賽後／設定「將對手加為好友」\n  import FriendsPanel from '$lib/friends/FriendsPanel.svelte';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n"
  ],
  [
   "      profileSelf = null;\n      myRoomInviteKey = null;   // v6.726\n      if (wasBooted) {\n",
   "      profileSelf = null;\n      if (wasBooted) {\n"
  ],
  [
   "    profileSelf = null;\n    myRoomInviteKey = null;   // v6.726\n    _profileBootUid = bootUid;\n",
   "    profileSelf = null;\n    _profileBootUid = bootUid;\n"
  ],
  [
   "      if (firebaseUser?.uid !== bootUid) return;\n      if (r.ok) {\n        syncMyProfileNick(r.data);\n        // ⭐v6.726 好友邀請進房的收件碼：伺服器用秘密算好發給本人（client 不自己算，別人也算不出來）\n        myRoomInviteKey = typeof r.data.roomInviteKey === 'string' ? r.data.roomInviteKey : null;\n      }\n    })();\n",
   "      if (firebaseUser?.uid !== bootUid) return;\n      if (r.ok) syncMyProfileNick(r.data);\n    })();\n"
  ],
  [
   "  // <<< v6580-anim-live\n  // >>> v6726-coin-sfx\n  // ⭐v6.726 開局擲硬幣音效（站長 2026-12-14）：跟著下方 overlay 的階段走 ——\n  //   進入「旋轉」播硬幣彈起旋轉聲；進入「揭曉」播硬幣落定聲。overlay 只有「我自己正在開局」才會播\n  //   （重新整理、觀戰、回放都不播），音效跟著它走就不會在這些情況亂響。\n  //   ⚠ 寫成獨立的 $effect、放在 overlay 區段外面：那一段 $effect 有逐位元指紋守衛（test-v6364 A6）。\n  let _coinSfxStage: 'flipping' | 'revealing' | 'done' = 'done';\n  $effect(() => {\n    const st = coinFlipStage;\n    if (st === _coinSfxStage) return;\n    _coinSfxStage = st;\n    try {\n      if (st === 'flipping') playSfx('coin-spin');\n      else if (st === 'revealing') playSfx('coin', { force: true });\n    } catch { /* 音效不影響遊戲 */ }\n  });\n  // <<< v6726-coin-sfx\n  // ── 擲硬幣動畫（Session 34） ────────────────────────────────────────────────\n",
   "  // <<< v6580-anim-live\n  // ── 擲硬幣動畫（Session 34） ────────────────────────────────────────────────\n"
  ],
  [
   "          if (raw) { _openRoomsRaw = raw; myOldRoomsByUid = myRoomsFromList(raw, myUid); }\n          inviteRooms = raw ?? rooms;   // v6.726 邀請進房：私密房也要找得到 ⇒ 用未過濾的列表\n          // v6.115：只問「還沒有標籤且 30 秒內沒問過」的對戰中房間 —— 一場對戰內牌組不會變，\n",
   "          if (raw) { _openRoomsRaw = raw; myOldRoomsByUid = myRoomsFromList(raw, myUid); }\n          // v6.115：只問「還沒有標籤且 30 秒內沒問過」的對戰中房間 —— 一場對戰內牌組不會變，\n"
  ],
  [
   "      _openRoomsRaw = []; myOldRoomsByUid = [];\n      inviteRooms = [];\n    }\n  });\n\n  // >>> v6726-room-invite\n  // ⭐v6.726 好友邀請進房（被邀請方）：登入玩家在休閒大廳時，房間列表輪詢多帶收件碼（見 $lib/friends/room-invite.ts）。\n  //   ⚠ 不新增任何請求或計時器：有沒有邀請、邀請是哪一間房，全部從大廳本來就在跑的那一發拿。\n  let roomInvites = $state.raw<RoomInvite[]>([]);\n  let inviteRooms = $state.raw<Room[]>([]);\n  let inviteDismissed = $state.raw<Set<string>>(new Set());\n  /** 伺服器發的收件碼（GET /api/player-profile/me 回應；那一發登入時本來就有）。 */\n  let myRoomInviteKey = $state<string | null>(null);\n  $effect(() => {\n    const u = firebaseUser;\n    const on = !isTournament && !isTReplay && !!u && !u.isAnonymous;\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n    return () => setRoomInviteProbe(null);\n  });\n  $effect(() => subscribeRoomInvites((l) => { roomInvites = l; }));\n  // inviteRooms 每次大廳列表更新（前景 2 秒）都會換一份 ⇒ 過期判斷跟著重算，不需要另外的計時器\n  const roomInvitePick = $derived(\n    // 正在自動配對（排隊／找到對手／進房中）時不跳邀請，免得兩條進房流程打架\n    !isTournament && !isTReplay && mode === 'online' && onlineStep === 'join' && (cmView?.state ?? 'idle') === 'idle'\n      ? pickRoomInvite(roomInvites, inviteRooms, inviteDismissed, Date.now(), myUid)\n      : null,\n  );\n  function dismissRoomInvite(id: string) { inviteDismissed = new Set([...inviteDismissed, id]); }\n  let _inviteSfxFor = '';\n  $effect(() => {\n    const id = roomInvitePick?.invite.id ?? '';\n    if (!id || id === _inviteSfxFor) return;\n    _inviteSfxFor = id;\n    try { playSfx('match-found'); } catch { /* 音效不影響邀請 */ }\n  });\n  // <<< v6726-room-invite\n\n",
   "      _openRoomsRaw = []; myOldRoomsByUid = [];\n    }\n  });\n\n"
  ],
  [
   "    if (v.state === 'found' && prev !== 'found') { try { cmOrigTitle = document.title; document.title = '⚡ 找到對手！'; } catch { /* noop */ } }\n    // ⭐v6.726 配對到對手時播提示音（站長 2026-12-14）；靜音／背景頁籤設定照 playSfx 既有規則\n    if (v.state === 'found' && prev !== 'found') { try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } }\n    if (v.state !== 'found' && cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; }\n",
   "    if (v.state === 'found' && prev !== 'found') { try { cmOrigTitle = document.title; document.title = '⚡ 找到對手！'; } catch { /* noop */ } }\n    if (v.state !== 'found' && cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; }\n"
  ],
  [
   "\n      {#if roomInvitePick}\n        <!-- ⭐v6.726 好友邀請進房：確認視窗（加入走與房間列表同一條 handleJoinFromList） -->\n        <RoomInvitePrompt pick={roomInvitePick}\n          blockedMsg={myName.trim() ? '' : '請先在「🌐 對戰」分頁填寫玩家名稱，才能加入房間。'}\n          onjoin={() => { const p = roomInvitePick; if (!p) return; dismissRoomInvite(p.invite.id); void handleJoinFromList(p.invite.roomId); }}\n          ondismiss={() => { const p = roomInvitePick; if (p) dismissRoomInvite(p.invite.id); }} />\n      {/if}\n    {:else if onlineStep === 'room'}\n",
   "\n    {:else if onlineStep === 'room'}\n"
  ],
  [
   "          </div>\n        {/if}\n\n        <!-- ⭐v6.726 邀請好友進房（只有一般對戰、等待中、我坐在對戰位、以 email 登入時才出現） -->\n        {#if !isTournament && roomCode && roomData && roomData.status === 'lobby' && (mySeatIdx === 0 || mySeatIdx === 1) && !isAnonymous && (roomData as { autoMatch?: boolean }).autoMatch !== true}\n          <RoomInviteFriends roomId={roomCode}\n            blockedMsg={roomData.seats.slice(0, 2).every((s) => !!s?.uid) ? '房間的兩個對戰位都已經有人了。' : ''} />\n        {/if}\n",
   "          </div>\n        {/if}\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.726\n",
   "6.725\n"
  ]
 ]
};

export function revertV6726IfPresent(path, source) {
  let text = revertV6727IfPresent(path, normEol(String(source)));
  const pairs = V6726_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6726 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
