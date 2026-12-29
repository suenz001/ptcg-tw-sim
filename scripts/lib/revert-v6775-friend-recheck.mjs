// v6.775 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.774）。
//   歷史守衛的還原鏈由新到舊：revert-v6774 先呼叫本檔，把 v6.775 的改動退回 v6.774。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6776IfPresent } from './revert-v6776-friend-recheck2.mjs';

export const V6775_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.775', internal:true, dup:true, summaryHtml:'<b>好友邀請複審修正的伺服器端（server v2.39）</b>', bodyHtml:'大廳列表的原始資料不再帶別人的私密房；接受邀請的結果固定、邀請人離開就失效；封鎖、解除、忙碌對外都是同一種回應；通知偏好併入原本的讀取；每週備份自查跟硬碟檢查同一個排程，真的有裝置收到才算已通知。手機頁面載入失敗會自動重抓並顯示代碼。' },\n  { ver:'v6.774', internal:true, dup:true, summaryHtml:'<b>好友邀請與觀戰的伺服器端、每週備份自查（server v2.38）</b>', bodyHtml:'好友名單直接回可以加入／觀戰／邀請；私密房還在等人時不再把房號交給網頁；邀請只放記憶體，沒有人邀請時不多查資料庫。每小時檢查每週備份的結果，失敗或超過 8 天沒有新備份會推播給管理員。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.775', internal:true, dup:true, summaryHtml:'<b>好友邀請複審修正的伺服器端（server v2.39）</b>', bodyHtml:'大廳列表的原始資料不再帶別人的私密房；接受邀請的結果固定、邀請人離開就失效；封鎖、解除、忙碌對外都是同一種回應；通知偏好併入原本的讀取；每週備份自查跟硬碟檢查同一個排程，真的有裝置收到才算已通知。手機頁面載入失敗會自動重抓並顯示代碼。' },\n  { ver:'v6.774', internal:true, dup:true, summaryHtml:'<b>好友邀請與觀戰的伺服器端、每週備份自查（server v2.38）</b>', bodyHtml:'好友名單直接回可以加入／觀戰／邀請；私密房還在等人時不再把房號交給網頁；邀請只放記憶體，沒有人邀請時不多查資料庫。每小時檢查每週備份的結果，失敗或超過 8 天沒有新備份會推播給管理員。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.774', internal:true, dup:true, summaryHtml:'<b>好友邀請與觀戰的伺服器端、每週備份自查（server v2.38）</b>', bodyHtml:'好友名單直接回可以加入／觀戰／邀請；私密房還在等人時不再把房號交給網頁；邀請只放記憶體，沒有人邀請時不多查資料庫。每小時檢查每週備份的結果，失敗或超過 8 天沒有新備份會推播給管理員。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.775';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.774';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      let _roomsCombinedInflight = null;\n      // >>> v239-private-rooms\n      // ⭐v2.39（v6.775，sol 複審 P1-4）私密房只留給坐在裡面的人自己（回到舊房、舊版網頁進房要用），其他人的回應連房號都沒有。\n      //   自己是誰：從這一發的房間憑證讀出來比對座位（不驗簽章，與本中介層原本的信任程度相同；不多查資料庫）。讀不出來 ⇒ 不給。\n      //   被邀請的人：邀請中介層把那幾間的房號放在 req._ptcgInvRooms（舊版網頁要在列表裡找得到才會跳出邀請）。\n      const _roomsForReq = (rooms, req) => {\n        if (!Array.isArray(rooms) || !rooms.some((r) => r && r.visible === false)) return rooms;\n        let ids = null;\n        const mine = (r) => {\n          if (!ids) {\n            ids = new Set();\n            try {\n              const t = String((req && req.headers && req.headers.authorization) || '').split('.')[1] || '';\n              for (const v of Object.values(JSON.parse(Buffer.from(t.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) || {})) if (typeof v === 'string' && v) ids.add(v);\n            } catch (_e) { /* 讀不出來 ⇒ 當作不是自己的 */ }\n          }\n          return ids.size > 0 && Array.isArray(r.seats) && r.seats.some((s) => s && s.uid && ids.has(s.uid));\n        };\n        const inv = req && req._ptcgInvRooms;\n        return rooms.filter((r) => !r || r.visible !== false || mine(r) || !!(inv && inv.has(String(r._id))));\n      };\n      if (app.locals) app.locals._roomsForReq = _roomsForReq;\n      // <<< v239-private-rooms\n      const _roomsCombinedShared = () => {\n",
  "pairs": [
   [
    "\n      let _roomsCombinedInflight = null;\n      // >>> v239-private-rooms\n      // ⭐v2.39（v6.775，sol 複審 P1-4）私密房只留給坐在裡面的人自己（回到舊房、舊版網頁進房要用），其他人的回應連房號都沒有。\n      //   自己是誰：從這一發的房間憑證讀出來比對座位（不驗簽章，與本中介層原本的信任程度相同；不多查資料庫）。讀不出來 ⇒ 不給。\n      //   被邀請的人：邀請中介層把那幾間的房號放在 req._ptcgInvRooms（舊版網頁要在列表裡找得到才會跳出邀請）。\n      const _roomsForReq = (rooms, req) => {\n        if (!Array.isArray(rooms) || !rooms.some((r) => r && r.visible === false)) return rooms;\n        let ids = null;\n        const mine = (r) => {\n          if (!ids) {\n            ids = new Set();\n            try {\n              const t = String((req && req.headers && req.headers.authorization) || '').split('.')[1] || '';\n              for (const v of Object.values(JSON.parse(Buffer.from(t.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')) || {})) if (typeof v === 'string' && v) ids.add(v);\n            } catch (_e) { /* 讀不出來 ⇒ 當作不是自己的 */ }\n          }\n          return ids.size > 0 && Array.isArray(r.seats) && r.seats.some((s) => s && s.uid && ids.has(s.uid));\n        };\n        const inv = req && req._ptcgInvRooms;\n        return rooms.filter((r) => !r || r.visible !== false || mine(r) || !!(inv && inv.has(String(r._id))));\n      };\n      if (app.locals) app.locals._roomsForReq = _roomsForReq;\n      // <<< v239-private-rooms\n      const _roomsCombinedShared = () => {\n",
    "\n      let _roomsCombinedInflight = null;\n      const _roomsCombinedShared = () => {\n"
   ],
   [
    "\n          if (_h && _h === _dg) return res.status(204).end();  // 內容沒變 → 零 body\n          return res.status(200).json({ rooms: _roomsForReq(_out, req), combined: true, h: _dg });\n        } catch (_e) { return next(); }  // 任何錯誤 → fail-open 走核心端點\n",
    "\n          if (_h && _h === _dg) return res.status(204).end();  // 內容沒變 → 零 body\n          return res.status(200).json({ rooms: _out, combined: true, h: _dg });\n        } catch (_e) { return next(); }  // 任何錯誤 → fail-open 走核心端點\n"
   ],
   [
    "\n            let _out = body;\n            try {\n              _out = _transformRoomsBody(body, _kind, _logSince, _logh);\n              const _pf = app.locals && app.locals._roomsForReq;   // ⭐v2.39 舊版網頁的列表（核心端點）也不帶別人的私密房\n              if (_kind === 'list' && typeof _pf === 'function' && _out && Array.isArray(_out.rooms)) _out = { ..._out, rooms: _pf(_out.rooms, req) };\n            }\n            catch (_e) { _out = body; }   // 轉換失敗 → 原 body 全量送出(fail-open)\n",
    "\n            let _out = body;\n            try { _out = _transformRoomsBody(body, _kind, _logSince, _logh); }\n            catch (_e) { _out = body; }   // 轉換失敗 → 原 body 全量送出(fail-open)\n"
   ],
   [
    "\n        full: !!(uidAt(0) && uidAt(1)),\n        name: String(r.roomName || r.hostName || '').slice(0, 60), host: String(r.hostName || '').slice(0, 40), made: typeof r.createdAt === 'number' ? r.createdAt : 0,\n        who: [_frNormEmail(seats[0] && seats[0].email), _frNormEmail(seats[1] && seats[1].email)],\n",
    "\n        full: !!(uidAt(0) && uidAt(1)),\n        name: String(r.roomName || r.hostName || '').slice(0, 60), host: String(r.hostName || '').slice(0, 40),\n        who: [_frNormEmail(seats[0] && seats[0].email), _frNormEmail(seats[1] && seats[1].email)],\n"
   ],
   [
    "\n        if (r.auto || r.full) return { k: 'busy' };\n        return { k: 'join', room: code, name: r.name, host: r.host, made: r.made };\n      }\n      if (!r.watchOk) return { k: 'busy' };\n      return r.priv ? { k: 'watch', room: code, priv: 1, host: r.host, made: r.made } : { k: 'watch', room: code, name: r.name, host: r.host, made: r.made };\n    }\n",
    "\n        if (r.auto || r.full) return { k: 'busy' };\n        return { k: 'join', room: code, name: r.name, host: r.host };\n      }\n      if (!r.watchOk) return { k: 'busy' };\n      return r.priv ? { k: 'watch', room: code, priv: 1, host: r.host } : { k: 'watch', room: code, name: r.name, host: r.host };\n    }\n"
   ],
   [
    "\n            //     rmap 有值但這位好友不在任何 lobby／playing 房 ⇒ 明確寫 null。\n            p.play = _frPlayState(_oe, me, rmap, tplay);\n            // ⭐v2.39 舊欄位也用「可以給」的條件：只有一般房真的進得去才回房號，其餘明確寫 null（舊版網頁才不會退回 uid 比對）\n            if (rmap) p.roomId = p.play.k === 'join' || p.play.k === 'watch' ? p.play.room : null;\n            friends.push(p);\n",
    "\n            //     rmap 有值但這位好友不在任何 lobby／playing 房 ⇒ 明確寫 null。\n            if (rmap) p.roomId = rmap.get(_oe) || null;\n            // ⭐v2.38 按鈕要顯示什麼由伺服器決定；私密房、自動配對等待房只有真的可以進去時才回房號（舊欄位 roomId 也一樣）\n            p.play = _frPlayState(_oe, me, rmap, tplay);\n            const _br = p.roomId && rmap.info ? rmap.info.get(p.roomId) : null;\n            if (_br && (_br.priv || (_br.auto && _br.lobby)) && p.play.k !== 'join' && p.play.k !== 'watch') p.roomId = null;\n            friends.push(p);\n"
   ],
   [
    "\n      }\n      // 限速只看最近 10 秒 ⇒ 一分鐘前的都可以丟；最多留 5000 筆（Map 依放入順序，先丟最舊的）\n      for (const [k, t] of _frRinvLast) { if (now - t > 60000 || _frRinvLast.size > 5000) _frRinvLast.delete(k); }\n    }\n",
    "\n      }\n      if (_frRinvLast.size > 5000) { for (const [k, t] of _frRinvLast) { if (now - t > 60000) _frRinvLast.delete(k); } }\n    }\n"
   ],
   [
    "\n        if (room.status !== 'lobby' && room.status !== 'playing') return [409, '這場對戰已經結束了', 'friends-rinv-room-gone'];\n        if (room.status === 'lobby' && room.autoMatch === true) return [409, '配對的房間開打之後才能觀戰', 'friends-rinv-no-watch'];\n        if (room.spectatorsAllowed === false) return [409, '房主沒有開放觀戰', 'friends-rinv-no-watch'];\n",
    "\n        if (room.status !== 'lobby' && room.status !== 'playing') return [409, '這場對戰已經結束了', 'friends-rinv-room-gone'];\n        if (room.spectatorsAllowed === false) return [409, '房主沒有開放觀戰', 'friends-rinv-no-watch'];\n"
   ],
   [
    "\n    const FR_RINV_ROOM_PROJ = { projection: { status: 1, autoMatch: 1, spectatorsAllowed: 1, createdAt: 1, roomName: 1, hostName: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.name': 1 } };\n    /** 推播一次（送邀請的人不等它，也不知道結果）。關掉「好友邀請對戰」⇒ 不送。推播失敗絕不影響邀請。 */\n    async function _frRinvPush(uid, entry, me) {\n      try {\n        // 對方正在真人對戰或比賽 ⇒ 不推播（用名單那兩份 5 秒共用快照）；邀請照樣留著，他打完還在期限內就看得到\n        const st = _frPlayState(entry.to, me, await _frRoomsByEmail(me.yield), await _frTournPlayingEmails(me.yield));\n        if (st.k === 'twatch' || st.k === 'watch' || (st.k === 'busy' && !st.mine)) return;\n        const pref = await db.collection('tournamentPushPrefs').findOne({ _id: uid }, { projection: { friendInvite: 1 } });\n        if (pref && pref.friendInvite === false) return;\n        await ptcgPushTo([uid], { title: entry.from + ' 邀請你' + (entry.kind === 'watch' ? '觀戰' : '對戰'), body: '點一下進入房間', tag: 'ptcg-finv', kind: 'friend-invite', id: entry.id });\n      } catch (_e) { /* 收不到推播，打開網站時一樣看得到邀請 */ }\n    }\n",
    "\n    const FR_RINV_ROOM_PROJ = { projection: { status: 1, autoMatch: 1, spectatorsAllowed: 1, createdAt: 1, roomName: 1, hostName: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.name': 1 } };\n    /** 推播一次。關掉「好友邀請對戰」或沒有登記裝置 ⇒ false。推播失敗絕不影響邀請。 */\n    async function _frRinvPush(uid, entry) {\n      try {\n        if (typeof sendPushToUids !== 'function') return false;\n        const pref = await db.collection('tournamentPushPrefs').findOne({ _id: uid }, { projection: { friendInvite: 1 } });\n        if (pref && pref.friendInvite === false) return false;\n        if (!(await db.collection('tournamentPushSubs').countDocuments({ uid }, { limit: 1 }))) return false;\n        Promise.resolve(sendPushToUids([uid], { title: entry.from + ' 邀請你' + (entry.kind === 'watch' ? '觀戰' : '對戰'), body: '點一下進入房間', tag: 'ptcg-finv', kind: 'friend-invite', id: entry.id })).catch(() => {});\n        return true;\n      } catch (_e) { return false; }\n    }\n"
   ],
   [
    "\n        const cur = await _frFindMine(db.collection(FR_COLL), me.email, b.fid);\n        const okBody = (extra) => Object.assign({ ok: true, friendsApi: 1, ttlSec: Math.round(ttl / 1000) }, extra || null);\n        // ⭐v2.39 被對方封鎖、已經不是好友、查無這個人 ⇒ 全部一樣：限速、房間、座位照樣檢查，最後回成功但什麼都不放（分辨不出是哪一種）\n        if (cur && cur.status === 'blocked' && cur.blockedBy === me.email) return res.status(403).json({ error: '只能邀請目前的好友', code: 'friends-rinv-not-friends', friendsApi: 1 });\n        const muted = !cur || cur.status !== 'accepted';\n        const fakeOk = () => { const t = Date.now(); _frRinvLast.set('u:' + me.email, t); _frRinvLast.set('p:' + me.email + '|' + String(b.fid), t); return res.json(okBody(v2 ? { id: _frHash('x|' + now + '|' + Math.random()).slice(0, 16) } : null)); };\n        const other = cur ? (cur.a === me.email ? cur.b : cur.a) : ' ';   // 查無 ⇒ 不會等於任何座位的 email\n        const pairKey = 'p:' + me.email + '|' + String(b.fid);\n",
    "\n        const cur = await _frFindMine(db.collection(FR_COLL), me.email, b.fid);\n        const okBody = (extra) => Object.assign({ ok: true, friendsApi: 1, ttlSec: Math.round(ttl / 1000) }, v2 ? { reach: false } : null, extra || null);\n        // 被對方封鎖：限速、房間、座位照樣檢查，最後回成功但什麼都不放（不洩漏封鎖，與私聊同一規則；樣子與「對方可能收不到」相同）\n        const muted = !!cur && cur.status === 'blocked' && cur.blockedBy !== me.email;\n        const fakeOk = () => { const t = Date.now(); _frRinvLast.set('u:' + me.email, t); _frRinvLast.set('p:' + me.email + '|' + String(b.fid), t); return res.json(okBody(v2 ? { id: _frHash('x|' + now + '|' + Math.random()).slice(0, 16) } : null)); };\n        if (!cur || (cur.status !== 'accepted' && !muted)) return res.status(403).json({ error: '只能邀請目前的好友', code: 'friends-rinv-not-friends', friendsApi: 1 });\n        const other = cur.a === me.email ? cur.b : cur.a;\n        const pairKey = 'p:' + me.email + '|' + String(b.fid);\n"
   ],
   [
    "\n        if (issue) return res.status(issue[0]).json({ error: issue[1], code: issue[2], friendsApi: 1 });\n        if (_frRinv.size >= FR_RINV_MAX_KEYS) return res.status(503).json({ error: '邀請太多了，請稍後再試', code: 'friends-rinv-busy', friendsApi: 1 });\n        const toUid = cur ? await _frRinvUidByEmail(other) : null;   // 被封鎖也照查（有快取），花的時間才一樣\n        if (muted) return fakeOk();\n        if (!toUid) return fakeOk();   // 查不到對方的登入帳號 ⇒ 對方收不到，但不特別說明\n        const key = await _frRinvKeyFor(toUid);\n",
    "\n        if (issue) return res.status(issue[0]).json({ error: issue[1], code: issue[2], friendsApi: 1 });\n        if (v2 && !muted) {   // 封鎖我的人在做什麼不可以告訴我\n          // 對方正在真人對戰或比賽 ⇒ 不打擾、不推播（用名單那兩份 5 秒快照；查不出來就照常送）\n          const st = _frPlayState(other, me, await _frRoomsByEmail(me.yield), await _frTournPlayingEmails(me.yield));\n          if (st.k === 'twatch' || st.k === 'watch' || (st.k === 'busy' && !(e0 === other || e1 === other))) return res.status(409).json({ error: '這位好友正在對戰中', code: 'friends-rinv-friend-busy', friendsApi: 1 });\n        }\n        const toUid = await _frRinvUidByEmail(other);\n        if (muted) return fakeOk();\n        if (!toUid) return res.status(409).json({ error: '暫時找不到這位好友的帳號，請稍後再試', code: 'friends-rinv-no-uid', friendsApi: 1 });\n        const key = await _frRinvKeyFor(toUid);\n"
   ],
   [
    "\n        }\n        const t = Date.now();\n        const list = (_frRinv.get(key) || []).filter((e) => e.exp > t && !e.done && !(e.by === me.email && (e.kind || 'duel') === kind));   // 同一個人的新邀請取代他的舊邀請\n        if (list.length >= FR_RINV_PER_KEY) return fakeOk();   // 收件匣滿了：不擠掉別人的，也不說明原因\n        const entry = { id: _frHash(key + '|' + code + '|' + t + '|' + Math.random()).slice(0, 16), roomId: code, made: room.createdAt || 0, uid: toUid, seat: mine.uid, from: _frNick(mine.name) || me.nick || '好友', exp: t + ttl,\n          kind, fid: String(cur.fid || b.fid), by: me.email, to: other, room: String(room.roomName || room.hostName || '').slice(0, 60), host: String(room.hostName || '').slice(0, 40) };\n        list.push(entry);\n        _frRinv.set(key, list);\n        _frRinvLast.set('u:' + me.email, t);\n        _frRinvLast.set(pairKey, t);\n        res.json(okBody(v2 ? { id: entry.id } : null));\n        if (v2) void _frRinvPush(toUid, entry, me);\n      } catch (e) { _frFail(res, e, 'room-invite'); }\n",
    "\n        }\n        if (!_frRinv.has(key) && _frRinv.size >= FR_RINV_MAX_KEYS) return res.status(503).json({ error: '邀請太多了，請稍後再試', code: 'friends-rinv-busy', friendsApi: 1 });\n        const t = Date.now();\n        const list = (_frRinv.get(key) || []).filter((e) => e.exp > t && !e.done && !(e.roomId === code && (e.kind || 'duel') === kind));\n        if (list.length >= FR_RINV_PER_KEY) return res.status(409).json({ error: '這位好友目前收到的邀請太多了，請稍候再試', code: 'friends-rinv-inbox-full', friendsApi: 1 });\n        const entry = { id: _frHash(key + '|' + code + '|' + t + '|' + Math.random()).slice(0, 16), roomId: code, made: room.createdAt || 0, from: _frNick(mine.name) || me.nick || '好友', exp: t + ttl,\n          kind, fid: String(cur.fid || b.fid), by: me.email, to: other, room: String(room.roomName || room.hostName || '').slice(0, 60), host: String(room.hostName || '').slice(0, 40) };\n        list.push(entry);\n        _frRinv.set(key, list.slice(-FR_RINV_PER_KEY));\n        _frRinvLast.set('u:' + me.email, t);\n        _frRinvLast.set(pairKey, t);\n        const reach = v2 ? await _frRinvPush(toUid, entry) : false;\n        res.json(okBody(v2 ? { id: entry.id, reach } : null));\n      } catch (e) { _frFail(res, e, 'room-invite'); }\n"
   ],
   [
    "\n    }\n    // POST /api/friends/invite-accept {id, as?}：核對後把房號交給前端，由前端走原本的進房流程。\n    //   ⭐v2.39 第一次核准的結果就固定下來（e.ok）：重送、兩個分頁同時按，拿到的都是同一個結果；核准之後邀請人不能再收回。\n    //   made／by：房間是哪一間（建立時間）、邀請人坐哪個身分 ⇒ 前端真正坐下的那一次交易用它們再核對一次。\n    //   對戰位滿了 ⇒ 409 friends-rinv-full ＋ canWatch（前端問要不要改成觀戰，再帶 as:'watch' 送一次）。\n",
    "\n    }\n    // POST /api/friends/invite-accept {id, as?}：核對後把房號交給前端，由前端走原本的進房流程。同一筆重複按 ⇒ 結果相同。\n    //   對戰位滿了 ⇒ 409 friends-rinv-full ＋ canWatch（前端問要不要改成觀戰，再帶 as:'watch' 送一次）。\n"
   ],
   [
    "\n        const room = await db.collection('rooms').findOne({ _id: e.roomId }, FR_RINV_ROOM_PROJ);\n        // 房間沒了、換了一間、邀請人已經離開 ⇒ 這一筆永遠不會再有效，直接作廢（否則反過來邀他會一直被當成互邀）\n        if (!room || !Array.isArray(room.seats) || (e.made && room.createdAt !== e.made) || !room.seats.slice(0, 2).some((s) => s && s.uid && _frNormEmail(s.email) === e.by)) { e.exp = 0; return gone(); }\n        const kind = b.as === 'watch' ? 'watch' : e.kind;\n        const mineAt = room.seats.findIndex((s) => s && s.uid && _frNormEmail(s.email) === me.email);\n        if (mineAt < 0 && !e.ok) {\n          const issue = _frRinvRoomIssue(room, kind, '');\n",
    "\n        const room = await db.collection('rooms').findOne({ _id: e.roomId }, FR_RINV_ROOM_PROJ);\n        if (!room || !Array.isArray(room.seats) || (e.made && room.createdAt !== e.made)) return gone();\n        const kind = b.as === 'watch' ? 'watch' : e.kind;\n        const mineAt = room.seats.findIndex((s) => s && s.uid && _frNormEmail(s.email) === me.email);\n        if (mineAt < 0) {\n          const issue = _frRinvRoomIssue(room, kind, '');\n"
   ],
   [
    "\n        }\n        if ((await _frRinvMine(me.uid, b.id)) !== e) return gone();   // 查房間那一下被取消、解除或剛好到期\n        if (!e.ok) e.ok = mineAt >= 0 ? (mineAt < 2 ? 'player' : 'watch') : (kind === 'watch' ? 'watch' : 'player');\n        e.done = 1;                                             // 其他分頁、其他裝置下一次查詢就不再顯示\n        const seat = room.seats.slice(0, 2).find((s) => s && s.uid && _frNormEmail(s.email) === e.by);\n        res.json({ ok: true, friendsApi: 1, roomId: e.roomId, as: e.ok, made: room.createdAt || 0, by: seat.uid });\n      } catch (e) { _frFail(res, e, 'invite-accept'); }\n",
    "\n        }\n        if (!(await _frRinvMine(me.uid, b.id))) return gone();   // 查房間那一下被取消、解除或剛好到期\n        e.done = 1;                                             // 其他分頁、其他裝置下一次查詢就不再顯示\n        res.json({ ok: true, friendsApi: 1, roomId: e.roomId, as: mineAt >= 0 ? (mineAt < 2 ? 'player' : 'watch') : (kind === 'watch' ? 'watch' : 'player') });\n      } catch (e) { _frFail(res, e, 'invite-accept'); }\n"
   ],
   [
    "\n        if (typeof id === 'string') for (const [k, list] of _frRinv) {\n          const keep = list.filter((e) => !(e.id === id && e.by === me.email && !e.ok));   // ⭐v2.39 對方已經接受 ⇒ 不能收回（他正在進房）\n          if (keep.length !== list.length) { if (keep.length) _frRinv.set(k, keep); else _frRinv.delete(k); break; }\n",
    "\n        if (typeof id === 'string') for (const [k, list] of _frRinv) {\n          const keep = list.filter((e) => !(e.id === id && e.by === me.email));\n          if (keep.length !== list.length) { if (keep.length) _frRinv.set(k, keep); else _frRinv.delete(k); break; }\n"
   ],
   [
    "\n    });\n    // 「好友邀請對戰」推播開關：與社群賽偏好同一份帳號層級文件，沒有欄位＝開。\n    //   ⭐v2.39 不另開端點、不多查：網頁登記推播時本來就會讀一次 /push/prefs，這裡接手那一發（同樣一次 findOne，多回一個欄位）；\n    //   切換時走同一支 POST（只帶 friendInvite 的才由這裡處理，其餘照舊交給錦標賽區塊那一支）。\n    app.use(async (req, res, next) => {\n      try {\n        const u = String((req && (req.originalUrl || req.url)) || '').split('?')[0];\n        if (u !== '/api/tournament/push/prefs') return next();\n        const b = req.body || {}, set = req.method === 'POST' && typeof b.friendInvite === 'boolean' && b.notifyCommunity === undefined;\n        if (req.method !== 'GET' && !set) return next();\n        const id = await tournIdentity(req);\n        if (!id || id.error || !id.verified) return next();   // 錯誤回應由原端點負責\n        const c = db.collection('tournamentPushPrefs');\n        if (set) {\n          await c.updateOne({ _id: id.uid }, { $set: { friendInvite: b.friendInvite, updatedAt: Date.now() } }, { upsert: true });\n          return res.json({ ok: true, prefs: { friendInvite: b.friendInvite } });\n        }\n        const p = await c.findOne({ _id: id.uid });\n        const known = !!p && typeof p.notifyCommunity === 'boolean';\n        res.set('Cache-Control', 'no-store');\n        return res.json({ prefsApi: 1, known, notifyCommunity: known ? p.notifyCommunity : true, friendInvite: !(p && p.friendInvite === false) });\n      } catch (_e) { return next(); }\n    });\n",
    "\n    });\n    // 「好友邀請對戰」推播開關：與社群賽偏好放同一份帳號層級文件，各寫各的欄位。沒有欄位＝開。只在打開通知面板與切換時讀寫。\n    app.get('/api/friends/invite-pref', async (req, res) => {\n      try {\n        const me = await _frGate(req, res); if (!me) return;\n        const p = await db.collection('tournamentPushPrefs').findOne({ _id: me.uid }, { projection: { friendInvite: 1 } });\n        res.json({ ok: true, friendsApi: 1, on: !(p && p.friendInvite === false) });\n      } catch (e) { _frFail(res, e, 'invite-pref'); }\n    });\n    app.post('/api/friends/invite-pref', async (req, res) => {\n      try {\n        const me = await _frGate(req, res); if (!me) return;\n        if (!req.body || typeof req.body.on !== 'boolean') return res.status(400).json({ error: '設定值不正確', code: 'friends-bad-pref', friendsApi: 1 });\n        await db.collection('tournamentPushPrefs').updateOne({ _id: me.uid }, { $set: { friendInvite: req.body.on, updatedAt: Date.now() } }, { upsert: true });\n        res.json({ ok: true, friendsApi: 1, on: req.body.on });\n      } catch (e) { _frFail(res, e, 'invite-pref'); }\n    });\n"
   ],
   [
    "\n    }\n    /** 新版網頁（ic=2）不需要房號：按接受、伺服器核對過才給。舊版網頁要靠房號在列表裡找房間 ⇒ 照給。 */\n    function _frRinvPublic(list, cap2) {\n      const t = Date.now();\n      return list.map((e) => ({ id: e.id, ...(cap2 ? null : { roomId: e.roomId }), from: e.from, ttl: Math.max(0, e.exp - t), kind: e.kind || 'duel', fid: e.fid || '', room: e.room || '', host: e.host || '' }));\n    }\n",
    "\n    }\n    function _frRinvPublic(list) {\n      const t = Date.now();\n      return list.map((e) => ({ id: e.id, roomId: e.roomId, from: e.from, ttl: Math.max(0, e.exp - t), kind: e.kind || 'duel', fid: e.fid || '', room: e.room || '', host: e.host || '' }));\n    }\n"
   ],
   [
    "\n        if (qi < 0 || url0.slice(0, qi) !== '/api/tournament/event' || req.method !== 'GET') return next();\n        if (Date.now() - _frRinvPrunedAt > 30000) { _frRinvPrunedAt = Date.now(); _frRinvPrune(_frRinvPrunedAt); if (_frRinv.size === 0) return next(); }\n        const m = /(?:^|&)iv=([0-9a-f]{24})(?:&|$)/.exec(url0.slice(qi + 1));\n",
    "\n        if (qi < 0 || url0.slice(0, qi) !== '/api/tournament/event' || req.method !== 'GET') return next();\n        const m = /(?:^|&)iv=([0-9a-f]{24})(?:&|$)/.exec(url0.slice(qi + 1));\n"
   ],
   [
    "\n        const json0 = res.json.bind(res);\n        res.json = (body) => {\n          if (!body || typeof body !== 'object' || body.error) return json0(body);\n          // ⭐v2.39 只有收件碼不夠：再核對這一發驗過的登入身分（tournIdentity 同一個請求只驗一次，這裡直接拿那一次的結果）\n          tournIdentity(req).then((id) => {\n            const list = id && !id.error && id.verified ? _frRinvVisible(m[1], true, Date.now()).filter((e) => e.uid === String(id.uid)) : [];\n            json0(list.length ? { ...body, inv: _frRinvPublic(list, true) } : body);\n          }).catch(() => { try { json0(body); } catch (_e) { /* 已經回過了 */ } });\n          return res;\n        };\n        return next();\n",
    "\n        const json0 = res.json.bind(res);\n        res.json = (body) => json0(body && typeof body === 'object' && !body.error ? { ...body, inv: _frRinvPublic(_frRinvVisible(m[1], true, Date.now())) } : body);\n        return next();\n"
   ],
   [
    "\n        }\n        if (!cap2) req._ptcgInvRooms = new Set(list.map((e) => e.roomId));\n        const json0 = res.json.bind(res);\n",
    "\n        }\n        const json0 = res.json.bind(res);\n"
   ],
   [
    "\n          if (body && body.combined === true && typeof body.h === 'string') {\n            const cur = _frRinvVisible(iv, cap2, Date.now());   // ⭐v2.39 查房間那一下被取消、解除的，不可以再送出去\n            if (cur.length) body = { ...body, h: body.h + '~' + cur.map((e) => e.id).join('.'), inv: _frRinvPublic(cur, cap2) };\n          }\n",
    "\n          if (body && body.combined === true && typeof body.h === 'string') {\n            body = { ...body, h: body.h + '~' + sig, inv: _frRinvPublic(list) };\n          }\n"
   ],
   [
    "\n    let _ptLagAt = 0;\n    /** ⭐v2.39 推給指定的人，回傳真的送成功幾台（一次查詢；失效的訂閱順手刪掉）。好友邀請與管理員通知用。 */\n    async function ptcgPushTo(uids, payload) {\n      if (!_webpush || !uids.length) return 0;\n      const subs = await db.collection('tournamentPushSubs').find({ uid: { $in: uids } }, { projection: { _id: 1, sub: 1 } }).limit(50).toArray();\n      const body = JSON.stringify(payload);\n      const rs = await Promise.allSettled(subs.map((x) => _webpush.sendNotification(x.sub, body)));\n      rs.forEach((x, i) => {\n        const code = x.status === 'rejected' && x.reason && x.reason.statusCode;\n        if (code === 404 || code === 410) db.collection('tournamentPushSubs').deleteOne({ _id: subs[i]._id }).catch(() => {});\n      });\n      return rs.filter((x) => x.status === 'fulfilled').length;\n    }\n    async function ptcgAdminAlert(kind, title, body) {\n",
    "\n    let _ptLagAt = 0;\n    async function ptcgAdminAlert(kind, title, body) {\n"
   ],
   [
    "\n        if (!uids.length) throw new Error('查不到管理員帳號');\n        if (!(await ptcgPushTo(uids, { title, body, tag: 'ptcg-ops-' + kind }))) throw new Error('沒有任何一台裝置收到');   // ⭐v2.38 送不到就不可以當成已通知\n      } catch (e) { _ptAlertAt[kind] = now - 3000000; console.warn('[ops-alert] 推播失敗，10 分鐘後可再試:', e && e.message); return false; }\n",
    "\n        if (!uids.length) throw new Error('查不到管理員帳號');\n        if (!(await db.collection('tournamentPushSubs').countDocuments({ uid: { $in: uids } }, { limit: 1 }))) throw new Error('管理員沒有登記通知');   // ⭐v2.38 送不到就不可以當成已通知\n        await sendPushToUids(uids, { title, body, tag: 'ptcg-ops-' + kind });\n      } catch (e) { _ptAlertAt[kind] = now - 3000000; console.warn('[ops-alert] 推播失敗，10 分鐘後可再試:', e && e.message); return false; }\n"
   ],
   [
    "\n      } catch (_e) { /* 查不到就算了 */ }\n      await ptcgBackupCheck();   // ⭐v2.39 每週備份的結果跟硬碟一起看，不另開排程\n    }\n",
    "\n      } catch (_e) { /* 查不到就算了 */ }\n    }\n"
   ],
   [
    "\n    // ⭐v2.38 每週備份（週二 05:00）的結果寫在本機檔案；失敗或超過 8 天沒有新的 ⇒ 推播給管理員，同一次只通知一次。\n    //   檔案不存在、讀不到、格式不對 ⇒ 不通知（不可以誤報成備份失敗），一天最多記一行。跟硬碟檢查同一個排程（每小時一次）。\n    let _bkTold = null, _bkBadAt = 0;\n    async function ptcgBackupCheck(file) {\n      const f = file || '/home/ubuntu/ptcg-weekly-backup/status-real.json', now = Date.now();\n      try {\n        const fsp = await import('node:fs/promises');\n        let j = null, why = '';\n        try {\n          if ((await fsp.stat(f)).size > 4096) why = '檔案太大'; else j = JSON.parse(await fsp.readFile(f, 'utf8'));\n        } catch (e) { why = (e && e.code) || '格式不對'; }\n        if (!j || typeof j.ok !== 'boolean' || !Number.isFinite(j.at) || j.at <= 0) {\n          if (now - _bkBadAt > 86400000) { _bkBadAt = now; console.warn('[backup-check] 讀不到每週備份的結果：' + (why || '格式不對')); }\n          return '';\n        }\n        const late = now - j.at > 8 * 86400000;\n        if (j.ok && !late) { _bkTold = ''; return ''; }\n        const key = String(j.at);   // 同一筆備份只通知一次：先失敗、之後又超過 8 天，仍是同一筆\n        if (_bkTold === null) _bkTold = await fsp.readFile(f + '.told', 'utf8').catch(() => '');   // 重啟後不重複通知同一次\n        if (_bkTold === key || _bkTold === 'fail' + key || _bkTold === 'late' + key) return '';\n        const sent = await ptcgAdminAlert('backup', j.ok ? '每週備份沒有執行' : '每週備份失敗', j.ok ? '超過 8 天沒有新的備份' : String(j.msg || '').slice(0, 100));\n        if (sent) { _bkTold = key; await fsp.writeFile(f + '.told', key).catch(() => {}); }\n        return key;\n      } catch (_e) { return ''; }\n    }\n    // <<< v238-backup-check\n",
    "\n    // ⭐v2.38 每週備份（週二 05:00）的結果寫在本機檔案；失敗或超過 8 天沒有新的 ⇒ 推播給管理員，同一次只通知一次。\n    //   檔案不存在、讀不到、格式不對 ⇒ 不通知（不可以誤報成備份失敗）。每小時讀一次小檔案。\n    let _bkTold = null;\n    async function ptcgBackupCheck(file) {\n      let j = null;\n      try { j = JSON.parse(await (await import('node:fs/promises')).readFile(file || '/home/ubuntu/ptcg-weekly-backup/status-real.json', 'utf8')); } catch (_e) { return ''; }\n      if (!j || typeof j.ok !== 'boolean' || !Number.isFinite(j.at) || j.at <= 0) return '';\n      const late = Date.now() - j.at > 8 * 86400000;\n      if (j.ok && !late) { _bkTold = ''; return ''; }\n      const key = (late ? 'late' : 'fail') + j.at, _fsp = await import('node:fs/promises'), _tf = (file || '/home/ubuntu/ptcg-weekly-backup/status-real.json') + '.told';\n      if (_bkTold === null) _bkTold = await _fsp.readFile(_tf, 'utf8').catch(() => '');   // 重啟後不重複通知同一次\n      if (_bkTold === key) return '';\n      const sent = await ptcgAdminAlert('backup', late ? '每週備份沒有執行' : '每週備份失敗', late ? '超過 8 天沒有新的備份' : String(j.msg || '').slice(0, 100));\n      if (sent) { _bkTold = key; await _fsp.writeFile(_tf, key).catch(() => {}); }\n      return key;\n    }\n    { const _b1 = setTimeout(ptcgBackupCheck, 240000), _b2 = setInterval(ptcgBackupCheck, 3600000); if (_b1.unref) _b1.unref(); if (_b2.unref) _b2.unref(); }\n    // <<< v238-backup-check\n"
   ]
  ]
 },
 "src/lib/friends/FriendInvitePref.svelte": {
  "marker": "<script lang=\"ts\">\n  /** ⭐v6.774 通知設定的「好友邀請對戰」（帳號層級，存在伺服器）。⭐v6.775 不另外讀：登記推播時本來就會讀一次偏好，值存在本機。 */\n  import { onMount } from 'svelte';\n  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';\n  let { disabled = false, api }: { disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();\n  let on = $state(getNotifyFriendInvite()), busy = $state(false), err = $state('');\n  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });\n  async function set(v: boolean) {\n    on = v; busy = true; err = '';\n    if (!(await saveNotifyFriendInvite(v, api))) { on = !v; err = '沒有存成功，請再試一次'; }\n    busy = false;\n  }\n",
  "pairs": [
   [
    "<script lang=\"ts\">\n  /** ⭐v6.774 通知設定的「好友邀請對戰」（帳號層級，存在伺服器）。⭐v6.775 不另外讀：登記推播時本來就會讀一次偏好，值存在本機。 */\n  import { onMount } from 'svelte';\n  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';\n  let { disabled = false, api }: { disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();\n  let on = $state(getNotifyFriendInvite()), busy = $state(false), err = $state('');\n  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });\n  async function set(v: boolean) {\n    on = v; busy = true; err = '';\n    if (!(await saveNotifyFriendInvite(v, api))) { on = !v; err = '沒有存成功，請再試一次'; }\n    busy = false;\n  }\n",
    "<script lang=\"ts\">\n  /** ⭐v6.774 通知設定的「好友邀請對戰」：打開通知面板時讀一次，切換時寫一次（帳號層級，存在伺服器）。 */\n  import { onMount } from 'svelte';\n  import { friendsCtxFromAuth } from './auth-ctx';\n  import { fetchInvitePref, saveInvitePref } from './friends-api';\n  let { disabled = false }: { disabled?: boolean } = $props();\n  let on = $state(true), ready = $state(false), err = $state('');\n  onMount(async () => {\n    const c = await friendsCtxFromAuth();\n    const v = c ? await fetchInvitePref(c) : null;\n    if (v !== null) { on = v; ready = true; }\n  });\n  async function set(v: boolean) {\n    on = v; ready = false; err = '';\n    const c = await friendsCtxFromAuth();\n    if (!c || !(await saveInvitePref(c, v))) { on = !v; err = '沒有存成功，請再試一次'; }\n    ready = true;\n  }\n"
   ],
   [
    "\n\n<label class=\"fip\"><input type=\"checkbox\" checked={on} disabled={disabled || busy} onchange={(e) => void set(e.currentTarget.checked)} /><span>好友邀請對戰</span></label>\n{#if err}<p class=\"fip-err\">{err}</p>{/if}\n",
    "\n\n<label class=\"fip\"><input type=\"checkbox\" checked={on} disabled={disabled || !ready} onchange={(e) => void set(e.currentTarget.checked)} /><span>好友邀請對戰</span></label>\n{#if err}<p class=\"fip-err\">{err}</p>{/if}\n"
   ]
  ]
 },
 "src/lib/friends/FriendsPanel.svelte": {
  "marker": "\n    const un = onAuthStateChanged(auth, (u) => {\n      if (firebaseUser && u?.uid !== firebaseUser.uid) { seq++; loading = false; list = null; stale = false; failKind = ''; failMsg = ''; }   // ⭐v6.775 換了帳號 ⇒ 上一個人的名單先清掉\n      firebaseUser = u;\n",
  "pairs": [
   [
    "\n    const un = onAuthStateChanged(auth, (u) => {\n      if (firebaseUser && u?.uid !== firebaseUser.uid) { seq++; loading = false; list = null; stale = false; failKind = ''; failMsg = ''; }   // ⭐v6.775 換了帳號 ⇒ 上一個人的名單先清掉\n      firebaseUser = u;\n",
    "\n    const un = onAuthStateChanged(auth, (u) => {\n      firebaseUser = u;\n"
   ],
   [
    "\n    if (!b?.act || !ongo) return;\n    const g: FriendGo = { act: b.act, room: r.play?.room || undefined, made: r.play?.made || undefined, fid: r.fid, nick: r.alias || r.nick };\n    actErr = ongo(g);\n  }\n  /** 頭像用名字的第一個字（不抓名片、不發請求）。 */\n  const ini = (r: FriendRow) => [...(r.alias || r.nick).trim()][0] ?? '好';\n  function openMore(fid: string) { moreFid = fid; actErr = ''; }\n",
    "\n    if (!b?.act || !ongo) return;\n    const g: FriendGo = { act: b.act, room: r.play?.room || undefined, fid: r.fid, nick: r.alias || r.nick };\n    actErr = ongo(g);\n  }\n  function openMore(fid: string) { moreFid = fid; actErr = ''; }\n"
   ],
   [
    "\n                     沒有備註名就只顯示暱稱。⚠ 兩者都是玩家自由輸入 ⇒ 一律走 Svelte 預設 escape。 -->\n                {#if onprofile}<button type=\"button\" class=\"nick fr-nickbtn\" data-ini={ini(r)} title=\"查看玩家名片\" onclick={() => onprofile?.(r)}>{r.alias || r.nick}</button>{:else}<span class=\"nick\" data-ini={ini(r)}>{r.alias || r.nick}</span>{/if}\n                <span class=\"spacer\"></span>\n",
    "\n                     沒有備註名就只顯示暱稱。⚠ 兩者都是玩家自由輸入 ⇒ 一律走 Svelte 預設 escape。 -->\n                {#if onprofile}<button type=\"button\" class=\"nick fr-nickbtn\" title=\"查看玩家名片\" onclick={() => onprofile?.(r)}>{r.alias || r.nick}</button>{:else}<span class=\"nick\">{r.alias || r.nick}</span>{/if}\n                <span class=\"spacer\"></span>\n"
   ],
   [
    "\n  .fr-f .fr-join { min-width: 108px; }\n  .fr-f > .nick::before { content: attr(data-ini); display: inline-grid; place-items: center; width: 28px; height: 28px; margin-right: 8px; border-radius: 50%; vertical-align: middle; font-size: .85rem; font-weight: 700; background: var(--fr-tab-on-to); border: 1px solid var(--fr-tab-on-bd); box-sizing: border-box; color: var(--fr-tab-on-fg); }\n  .fr-sub { display: flex; flex-wrap: wrap; gap: 0 10px; min-width: 0; }\n",
    "\n  .fr-f .fr-join { min-width: 108px; }\n  .fr-sub { display: flex; flex-wrap: wrap; gap: 0 10px; min-width: 0; }\n"
   ]
  ]
 },
 "src/lib/friends/RoomInviteFriends.svelte": {
  "marker": "<script module lang=\"ts\">\n  import type { FriendRow } from './friends-api';\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n  let kept: { uid: string; at: number; friends: FriendRow[] } | null = null;\n</script>\n",
  "pairs": [
   [
    "<script module lang=\"ts\">\n  import type { FriendRow } from './friends-api';\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n  let kept: { uid: string; at: number; friends: FriendRow[] } | null = null;\n</script>\n",
    "<script module lang=\"ts\">\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; reach: boolean; auto?: string; hidden?: boolean }\n</script>\n"
   ],
   [
    "\n  import { friendsCtxFromAuth } from './auth-ctx';\n  import { fetchFriendsList } from './friends-api';\n\n",
    "\n  import { friendsCtxFromAuth } from './auth-ctx';\n  import { fetchFriendsList, type FriendRow } from './friends-api';\n\n"
   ],
   [
    "\n  let seq = 0;\n  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });\n\n  function toggle() { open = !open; if (open) void load(true); else seq++; }\n  async function load(reuse = false) {\n    const my = ++seq;\n",
    "\n  let seq = 0;\n  onMount(() => { if (battle) { open = true; void load(); } return () => { seq++; }; });\n\n  function toggle() { open = !open; if (open) void load(); else seq++; }\n  async function load() {\n    const my = ++seq;\n"
   ],
   [
    "\n      if (!ctx) { loadErr = '請先登入'; friends = []; return; }\n      if (reuse && kept && kept.uid === ctx.uid && Date.now() - kept.at < 30000) { friends = kept.friends; return; }\n      const r = await fetchFriendsList(ctx);\n",
    "\n      if (!ctx) { loadErr = '請先登入'; friends = []; return; }\n      const r = await fetchFriendsList(ctx);\n"
   ],
   [
    "\n      friends = r.data.friends.filter((f) => f.status === 'accepted');\n      kept = { uid: ctx.uid, at: Date.now(), friends };\n      if (friends.length === 0) loadErr = '還沒有好友';\n",
    "\n      friends = r.data.friends.filter((f) => f.status === 'accepted');\n      if (friends.length === 0) loadErr = '還沒有好友';\n"
   ],
   [
    "\n    const s = mine(f.fid, 'duel') ?? mine(f.fid, 'watch');\n    if (s) return `${s.kind === 'watch' ? '已邀請觀戰' : '已邀請'} ${mmss(s.expAt - now)}`;\n    return away(f);\n",
    "\n    const s = mine(f.fid, 'duel') ?? mine(f.fid, 'watch');\n    if (s) return `${s.kind === 'watch' ? '已邀請觀戰' : '已邀請'} ${mmss(s.expAt - now)}${s.reach ? '' : '・對方目前可能收不到'}`;\n    return away(f);\n"
   ],
   [
    "\n  {@const done = !!mine(f.fid, kind)}\n  <button class=\"rif-btn\" class:main={kind === 'duel' || battle} type=\"button\" disabled={blocked || (kind === 'watch' && !f.play) || !!busy || done || !!away(f)} onclick={() => send(f, kind)}>\n    {busy === f.fid + kind ? '送出中…' : done ? '✓ 已邀請' : kind === 'duel' ? '⚔️ 邀請對戰' : '👁 邀請觀戰'}\n",
    "\n  {@const done = !!mine(f.fid, kind)}\n  <button class=\"rif-btn\" class:main={kind === 'duel' || battle} type=\"button\" disabled={blocked || !!busy || done || !!away(f)} onclick={() => send(f, kind)}>\n    {busy === f.fid + kind ? '送出中…' : done ? '✓ 已邀請' : kind === 'duel' ? '⚔️ 邀請對戰' : '👁 邀請觀戰'}\n"
   ]
  ]
 },
 "src/lib/friends/friend-go.ts": {
  "marker": "\nimport { matchView } from '$lib/casual-match/match-hub-live';\nimport { HUB_KINDS, type HubView } from '$lib/casual-match/match-hub';\n\n",
  "pairs": [
   [
    "\nimport { matchView } from '$lib/casual-match/match-hub-live';\nimport { HUB_KINDS, type HubView } from '$lib/casual-match/match-hub';\n\n",
    "\nimport { matchView } from '$lib/casual-match/match-hub-live';\n\n"
   ],
   [
    "\n  nick?: string;\n  /** ⭐v6.775 進房那一刻要核對的房間建立時間（好友名單給的）。 */\n  made?: number;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n",
    "\n  nick?: string;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n"
   ],
   [
    "\n\n/** 配對中、剛按下開始（還沒有畫面）、已經成立正在進場 ⇒ 都算忙。全站共用這一份。 */\nexport function hubBusy(v: HubView): boolean { return HUB_KINDS.some((k) => { const s = v[k]?.state; return !!s && (s.busy || s.answering || s.entered || (!!s.view && s.view.state !== 'idle')); }); }\n\n/** 現在能不能去：回空字串＝可以；否則是要顯示的原因。不會自動取消配對，也不會離開房間或比賽。 */\n",
    "\n\n/** 現在能不能去：回空字串＝可以；否則是要顯示的原因。不會自動取消配對，也不會離開房間或比賽。 */\n"
   ],
   [
    "\n  const v = get(matchView);\n  if (hubBusy(v)) return '正在配對中，請先取消配對。';\n  if (get(accountPage)?.navBlocked) return '你正在房間或對戰中，請先離開。';\n",
    "\n  const v = get(matchView);\n  if (v.casual?.state.view || v.ranked?.state.view) return '正在配對中，請先取消配對。';\n  if (get(accountPage)?.navBlocked) return '你正在房間或對戰中，請先離開。';\n"
   ]
  ]
 },
 "src/lib/friends/friends-api.ts": {
  "marker": "\n  mine: boolean;\n  /** ⭐v6.775 房間建立時間（進房那一刻核對是不是同一間；沒有＝0）。 */\n  made: number;\n}\n",
  "pairs": [
   [
    "\n  mine: boolean;\n  /** ⭐v6.775 房間建立時間（進房那一刻核對是不是同一間；沒有＝0）。 */\n  made: number;\n}\n",
    "\n  mine: boolean;\n}\n"
   ],
   [
    "\n    const k = PLAY_KINDS.includes(p.k as string) ? (p.k as FriendPlay['k']) : 'unknown';\n    row.play = { k, room: toStr(p.room, ''), name: toStr(p.name, ''), host: toStr(p.host, ''), priv: p.priv === 1, mine: p.mine === 1, made: typeof p.made === 'number' ? p.made : 0 };\n    if ((k === 'join' || k === 'watch' || k === 'twatch') && !row.play.room) row.play.k = 'busy';\n",
    "\n    const k = PLAY_KINDS.includes(p.k as string) ? (p.k as FriendPlay['k']) : 'unknown';\n    row.play = { k, room: toStr(p.room, ''), name: toStr(p.name, ''), host: toStr(p.host, ''), priv: p.priv === 1, mine: p.mine === 1 };\n    if ((k === 'join' || k === 'watch' || k === 'twatch') && !row.play.room) row.play.k = 'busy';\n"
   ],
   [
    "\n * 伺服器會驗：是好友、我坐在那間房、房間收得下；對方在線上大廳時，下一次房間列表更新就會跳出確認視窗。\n * ⭐v6.774 kind：duel 邀請對戰、watch 邀請觀戰；3 分鐘有效。對方收不收得到（封鎖、關通知、忙碌、收件匣滿）一律不說。\n */\nexport async function sendRoomInvite(ctx: FriendsCtx, fid: string, roomId: string, kind: 'duel' | 'watch' = 'duel'): Promise<FriendsResult<{ id: string; ttlSec: number }>> {\n  if (!/^[0-9a-f]{8,32}$/.test(fid)) return fail('rejected', '找不到這位好友，請重新整理好友名單。', 'bad-fid', 0);\n",
    "\n * 伺服器會驗：是好友、我坐在那間房、房間收得下；對方在線上大廳時，下一次房間列表更新就會跳出確認視窗。\n * ⭐v6.774 kind：duel 邀請對戰、watch 邀請觀戰；3 分鐘有效。reach＝有沒有送出推播（對方關掉通知、沒登記都是 false，不透露原因）。\n */\nexport async function sendRoomInvite(ctx: FriendsCtx, fid: string, roomId: string, kind: 'duel' | 'watch' = 'duel'): Promise<FriendsResult<{ id: string; ttlSec: number; reach: boolean }>> {\n  if (!/^[0-9a-f]{8,32}$/.test(fid)) return fail('rejected', '找不到這位好友，請重新整理好友名單。', 'bad-fid', 0);\n"
   ],
   [
    "\n  if (!/^[A-Z0-9]{3,16}$/.test(code)) return fail('rejected', '房號不正確。', 'bad-room', 0);\n  const r = await postInvite(ctx, '/api/friends/room-invite', { fid, roomId: code, v: 2, kind });\n  if (!r.ok) return r;\n  return { ok: true, data: { id: toStr(r.data.id, ''), ttlSec: typeof r.data.ttlSec === 'number' ? r.data.ttlSec : 60 } };\n}\n",
    "\n  if (!/^[A-Z0-9]{3,16}$/.test(code)) return fail('rejected', '房號不正確。', 'bad-room', 0);\n  const r = await requestJson<Record<string, unknown>>(ctx, '/api/friends/room-invite', {\n    method: 'POST',\n    headers: { 'Content-Type': 'application/json' },\n    body: JSON.stringify({ fid, roomId: code, v: 2, kind }),\n  }, { noNeg: true });\n  if (!r.ok) return r;\n  return { ok: true, data: { id: toStr(r.data.id, ''), ttlSec: typeof r.data.ttlSec === 'number' ? r.data.ttlSec : 60, reach: r.data.reach === true } };\n}\n"
   ],
   [
    "\nfunction postInvite(ctx: FriendsCtx, path: string, body: unknown): Promise<FriendsResult<Record<string, unknown>>> {\n  // 斷線卡住時 15 秒放棄（按「接受」期間大廳的按鈕是鎖住的）。舊瀏覽器沒有這個功能 ⇒ 照舊等瀏覽器自己放棄\n  const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15_000) : undefined;\n",
    "\nfunction postInvite(ctx: FriendsCtx, path: string, body: unknown): Promise<FriendsResult<Record<string, unknown>>> {\n  // 斷線卡住時 15 秒放棄（按「接受」期間大廳的按鈕是鎖住的）。伺服器沒收到的話邀請還在，可以再按；已收到但回應遺失的話邀請會消失，要請好友再邀一次。舊瀏覽器沒有這個功能 ⇒ 照舊等瀏覽器自己放棄\n  const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15_000) : undefined;\n"
   ],
   [
    "\n}\n/** 接受邀請 ⇒ 房號、要坐哪一種位子，以及入座時要核對的房間與邀請人。對戰位滿了回 code `friends-rinv-full`，再帶 asWatch 送一次就改成觀戰。\n *  回應遺失 ⇒ 馬上再問一次（已經等很久的不再等）：伺服器第一次核准的結果是固定的，重送拿到的是同一個。 */\nexport async function acceptRoomInvite(ctx: FriendsCtx, id: string, asWatch = false): Promise<FriendsResult<{ roomId: string; as: 'player' | 'watch'; made: number; by: string }>> {\n  const body = { id, ...(asWatch ? { as: 'watch' } : {}) };\n  const t0 = Date.now();\n  let r = await postInvite(ctx, '/api/friends/invite-accept', body);\n  if (!r.ok && r.kind === 'network' && Date.now() - t0 < 5000) r = await postInvite(ctx, '/api/friends/invite-accept', body);\n  if (!r.ok) return r;\n  return { ok: true, data: { roomId: toStr(r.data.roomId, ''), as: r.data.as === 'watch' ? 'watch' : 'player', made: typeof r.data.made === 'number' ? r.data.made : 0, by: toStr(r.data.by, '') } };\n}\n",
    "\n}\n/** 接受邀請 ⇒ 房號與要坐哪一種位子。對戰位滿了回 code `friends-rinv-full`，再帶 asWatch 送一次就改成觀戰。 */\nexport async function acceptRoomInvite(ctx: FriendsCtx, id: string, asWatch = false): Promise<FriendsResult<{ roomId: string; as: 'player' | 'watch' }>> {\n  const r = await postInvite(ctx, '/api/friends/invite-accept', { id, ...(asWatch ? { as: 'watch' } : {}) });\n  if (!r.ok) return r;\n  return { ok: true, data: { roomId: toStr(r.data.roomId, ''), as: r.data.as === 'watch' ? 'watch' : 'player' } };\n}\n"
   ],
   [
    "\nexport async function cancelRoomInvite(ctx: FriendsCtx, id: string): Promise<void> { await postInvite(ctx, '/api/friends/invite-cancel', { id }); }\n",
    "\nexport async function cancelRoomInvite(ctx: FriendsCtx, id: string): Promise<void> { await postInvite(ctx, '/api/friends/invite-cancel', { id }); }\n/** 「好友邀請對戰」推播開關（帳號層級，存在伺服器）。讀不到 ⇒ null。 */\nexport async function fetchInvitePref(ctx: FriendsCtx): Promise<boolean | null> {\n  const r = await requestJson<Record<string, unknown>>(ctx, '/api/friends/invite-pref', { method: 'GET' }, { noNeg: true });\n  return r.ok ? r.data.on !== false : null;\n}\nexport async function saveInvitePref(ctx: FriendsCtx, on: boolean): Promise<boolean> { return (await postInvite(ctx, '/api/friends/invite-pref', { on })).ok; }\n\n/** ⚠ 只給守衛用：把模組層級狀態清乾淨，讓每一條斷言互不污染。 */\nexport function __resetFriendsForTest(): void {\n  sessionAvail.clear();\n  dmAvail = { v: 'unknown', at: 0 };\n}\n"
   ]
  ]
 },
 "src/lib/friends/room-invite.ts": {
  "marker": "\n  id: string;\n  /** 舊伺服器才有；新伺服器按接受、核對過才給房號 ⇒ 空字串。 */\n  roomId: string;\n  /** 好友關係的編號（跟好友名單同一個）⇒ 要邀請的人剛好也邀了我時，直接接受他那一筆，不必再開一間房。 */\n  fid: string;\n  /** 邀請人顯示名稱（房間座位上的名字）。 */\n",
  "pairs": [
   [
    "\n  id: string;\n  /** 舊伺服器才有；新伺服器按接受、核對過才給房號 ⇒ 空字串。 */\n  roomId: string;\n  /** 好友關係的編號（跟好友名單同一個）⇒ 要邀請的人剛好也邀了我時，直接接受他那一筆，不必再開一間房。 */\n  fid: string;\n  /** 邀請人顯示名稱（房間座位上的名字）。 */\n",
    "\n  id: string;\n  roomId: string;\n  /** 邀請人顯示名稱（房間座位上的名字）。 */\n"
   ],
   [
    "\nlet probeKey: string | null = null;\n// ⭐v6.775 兩個來源（大廳列表、/event）共用一個先後順序：每送出一發就領一個號碼，回來時號碼比已採用的舊 ⇒ 丟掉。\n//   epoch：每次登入（含同一帳號登出再登入）加一，舊登入送出的回應全部作廢。\nlet epoch = 0, sentSeq = 0, appliedSeq = 0;\nexport interface InviteTicket { q: string; epoch: number; seq: number }\n/** 送出一發之前領號碼；q 是要多帶的參數（沒有收件碼 ⇒ 空字串）。 */\nexport function inviteTicket(): InviteTicket { return { q: roomInviteProbeQuery(), epoch, seq: ++sentSeq }; }\nfunction fresh(t: InviteTicket): boolean {\n  if (!probeKey || t.epoch !== epoch || t.q !== roomInviteProbeQuery() || t.seq < appliedSeq) return false;\n  appliedSeq = t.seq;\n  return true;\n}\nlet current: RoomInvite[] = [];\n",
    "\nlet probeKey: string | null = null;\nlet current: RoomInvite[] = [];\n"
   ],
   [
    "\nexport function setRoomInviteProbe(key: string | null): void {\n  const next = key && /^[0-9a-f]{24}$/.test(key) ? key : null;\n  if (next !== probeKey) { epoch++; appliedSeq = sentSeq; }\n  probeKey = next;\n  if (!probeKey && current.length) { current = []; emit(); }\n",
    "\nexport function setRoomInviteProbe(key: string | null): void {\n  probeKey = key && /^[0-9a-f]{24}$/.test(key) ? key : null;\n  if (!probeKey && current.length) { current = []; emit(); }\n"
   ],
   [
    "\n    const ttl = typeof o.ttl === 'number' && Number.isFinite(o.ttl) ? Math.max(0, Math.min(ROOM_INVITE_MAX_TTL_MS, o.ttl)) : 0;\n    if (!/^[0-9a-z]{4,40}$/.test(id) || (roomId && !/^[A-Z0-9]{3,16}$/.test(roomId)) || ttl <= 0) continue;\n    const txt = (v: unknown) => (typeof v === 'string' ? v.replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim().slice(0, 60) : '');\n    out.push({ id, roomId, fid: typeof o.fid === 'string' && /^[0-9a-f]{8,32}$/.test(o.fid) ? o.fid : '', from: from || '好友', kind: o.kind === 'watch' ? 'watch' : 'duel', room: txt(o.room), host: txt(o.host), expAt: now + ttl });\n    if (out.length >= 5) break;\n",
    "\n    const ttl = typeof o.ttl === 'number' && Number.isFinite(o.ttl) ? Math.max(0, Math.min(ROOM_INVITE_MAX_TTL_MS, o.ttl)) : 0;\n    if (!/^[0-9a-z]{4,40}$/.test(id) || !/^[A-Z0-9]{3,16}$/.test(roomId) || ttl <= 0) continue;\n    const txt = (v: unknown) => (typeof v === 'string' ? v.replace(/[\\u0000-\\u001f\\u007f]/g, ' ').trim().slice(0, 60) : '');\n    out.push({ id, roomId, from: from || '好友', kind: o.kind === 'watch' ? 'watch' : 'duel', room: txt(o.room), host: txt(o.host), expAt: now + ttl });\n    if (out.length >= 5) break;\n"
   ],
   [
    "\n */\nexport function ingestRoomInvites(raw: unknown, now: number = Date.now(), sent?: InviteTicket | string): boolean {\n  const late = !!probeKey && !!sent && typeof sent !== 'string' && sent.epoch === epoch && sent.seq < appliedSeq;   // 只是晚到（不是換帳號、沒登入）⇒ 告訴大廳這一份沒採用\n  if (!probeKey || (typeof sent === 'string' ? sent !== roomInviteProbeQuery() : !!sent && !fresh(sent))) return !late;   // ⭐v6.774 送出那一發之後換了帳號 ⇒ 丟掉\n  adopt(sanitizeRoomInvites(raw, now), now);\n  return true;\n}\n/** ⭐v6.774 `/api/tournament/event` 順便帶回來的邀請（錦標賽頁、打 AI、看回放時的收件管道；同一發回應，不多查）。⭐v6.775 兩邊給的都是完整清單 ⇒ 較新的那一發整份取代。 */\nexport function ingestEventInvites(raw: unknown, t: InviteTicket, now: number = Date.now()): void { if (fresh(t)) adopt(sanitizeRoomInvites(raw, now), now); }\nfunction adopt(next: RoomInvite[], now: number): void {\n  if (next.length === 0 && current.length === 0) return;\n  // 同一筆沿用比較早到期的那個時間（回應慢的那一發算出來的會偏晚）\n  current = next.map((n) => { const o = current.find((c) => c.id === n.id); return o && o.expAt > now && o.expAt < n.expAt ? { ...n, expAt: o.expAt } : n; });\n  emit();\n",
    "\n */\nexport function ingestRoomInvites(raw: unknown, now: number = Date.now(), sentWith?: string): void {\n  if (!probeKey || (sentWith !== undefined && sentWith !== roomInviteProbeQuery())) return;   // ⭐v6.774 送出那一發之後換了帳號 ⇒ 丟掉\n  const next = sanitizeRoomInvites(raw, now);\n  if (next.length === 0 && current.length === 0) return;\n  current = next;\n  emit();\n}\n\n/**\n * ⭐v6.774 `/api/tournament/event` 順便帶回來的邀請（錦標賽頁、打 AI、看回放時的收件管道；同一發回應，不多查）。\n *   大廳自己的輪詢也在跑時（lobby=true）只補沒有的，不清掉大廳那一份 —— 兩條來源誰先回來都不會把邀請弄丟。\n *   key：送出那一發時的收件碼；中途換帳號 ⇒ 整份丟掉。\n */\nexport function ingestEventInvites(raw: unknown, key: string, lobby: boolean, now: number = Date.now()): void {\n  if (!probeKey || key !== roomInviteProbeQuery()) return;\n  const got = sanitizeRoomInvites(raw, now);\n  const next = lobby ? [...current, ...got.filter((g) => !current.some((c) => c.id === g.id))] : got;\n  if (next.length === 0 && current.length === 0) return;\n  current = next;\n  emit();\n"
   ],
   [
    "\n    if (!inv || inv.expAt <= now || dismissed.has(inv.id)) continue;\n    const room = inv.roomId ? byId.get(inv.roomId) : undefined;\n    if (!room) {\n",
    "\n    if (!inv || inv.expAt <= now || dismissed.has(inv.id)) continue;\n    const room = byId.get(inv.roomId);\n    if (!room) {\n"
   ],
   [
    "\nexport const ROOM_INVITE_HOOK_KEY = '__ptcgRoomInviteHook';\n(globalThis as Record<string, unknown>)[ROOM_INVITE_HOOK_KEY] = { probeQuery: roomInviteProbeQuery, ticket: inviteTicket, ingest: (raw: unknown, t?: InviteTicket | string) => ingestRoomInvites(raw, Date.now(), t), same: (t: InviteTicket) => { fresh(t); } };\n\n",
    "\nexport const ROOM_INVITE_HOOK_KEY = '__ptcgRoomInviteHook';\n(globalThis as Record<string, unknown>)[ROOM_INVITE_HOOK_KEY] = { probeQuery: roomInviteProbeQuery, ingest: (raw: unknown, sentWith?: string) => ingestRoomInvites(raw, Date.now(), sentWith) };\n\n"
   ],
   [
    "\nexport function __resetRoomInvitesForTest(): void {\n  probeKey = null; current = []; listeners.clear(); epoch++; sentSeq = appliedSeq = 0;\n}\n",
    "\nexport function __resetRoomInvitesForTest(): void {\n  probeKey = null; current = []; listeners.clear();\n}\n"
   ]
  ]
 },
 "src/lib/game/oracle-client.ts": {
  "marker": "\n  //     掛勾由 room-invite.ts 載入時自己掛上；沒掛（舊守衛、還沒載入）⇒ 行為與舊版逐字相同。\n  const _rih = (globalThis as { __ptcgRoomInviteHook?: { probeQuery?: () => string; ticket?: () => { q: string }; ingest?: (raw: unknown, sent?: unknown) => unknown; same?: (t: unknown) => void } }).__ptcgRoomInviteHook;\n  const _ivt = _rih && typeof _rih.ticket === 'function' ? _rih.ticket() : null;   // ⭐v6.775 先後順序的號碼\n  const _ivq = _ivt ? _ivt.q : _rih && typeof _rih.probeQuery === 'function' ? _rih.probeQuery() : '';\n  const q = `?status=${encodeURIComponent('lobby,playing')}${h ? `&h=${encodeURIComponent(h)}` : ''}${_ivq}`;\n  const res = await oracleApi<{ rooms: OracleRoom[]; combined?: boolean; h?: string; inv?: unknown } | undefined>(`/api/rooms${q}`);\n  if (res === undefined) { if (_ivt && _rih && typeof _rih.same === 'function') { try { _rih.same(_ivt); } catch { /* 不影響大廳列表 */ } } return ROOMS_UNCHANGED; }   // 204:內容沒變\n  if (!res || res.combined !== true) return ROOMS_COMBINED_UNSUPPORTED; // 舊伺服器/middleware 沒生效\n  let _late = false;   // ⭐v6.775 邀請因為晚到沒採用 ⇒ 這一份的 h 不留，下一發重新拿完整的（否則之後一直 204，邀請就漏了）\n  if (_rih && typeof _rih.ingest === 'function') { try { _late = _rih.ingest(res.inv, _ivt ?? _ivq) === false; } catch { /* 邀請壞掉不影響大廳列表 */ } }\n  return { rooms: Array.isArray(res.rooms) ? res.rooms : [], h: _late ? '' : String(res.h ?? '') };\n}\n",
  "pairs": [
   [
    "\n  //     掛勾由 room-invite.ts 載入時自己掛上；沒掛（舊守衛、還沒載入）⇒ 行為與舊版逐字相同。\n  const _rih = (globalThis as { __ptcgRoomInviteHook?: { probeQuery?: () => string; ticket?: () => { q: string }; ingest?: (raw: unknown, sent?: unknown) => unknown; same?: (t: unknown) => void } }).__ptcgRoomInviteHook;\n  const _ivt = _rih && typeof _rih.ticket === 'function' ? _rih.ticket() : null;   // ⭐v6.775 先後順序的號碼\n  const _ivq = _ivt ? _ivt.q : _rih && typeof _rih.probeQuery === 'function' ? _rih.probeQuery() : '';\n  const q = `?status=${encodeURIComponent('lobby,playing')}${h ? `&h=${encodeURIComponent(h)}` : ''}${_ivq}`;\n  const res = await oracleApi<{ rooms: OracleRoom[]; combined?: boolean; h?: string; inv?: unknown } | undefined>(`/api/rooms${q}`);\n  if (res === undefined) { if (_ivt && _rih && typeof _rih.same === 'function') { try { _rih.same(_ivt); } catch { /* 不影響大廳列表 */ } } return ROOMS_UNCHANGED; }   // 204:內容沒變\n  if (!res || res.combined !== true) return ROOMS_COMBINED_UNSUPPORTED; // 舊伺服器/middleware 沒生效\n  let _late = false;   // ⭐v6.775 邀請因為晚到沒採用 ⇒ 這一份的 h 不留，下一發重新拿完整的（否則之後一直 204，邀請就漏了）\n  if (_rih && typeof _rih.ingest === 'function') { try { _late = _rih.ingest(res.inv, _ivt ?? _ivq) === false; } catch { /* 邀請壞掉不影響大廳列表 */ } }\n  return { rooms: Array.isArray(res.rooms) ? res.rooms : [], h: _late ? '' : String(res.h ?? '') };\n}\n",
    "\n  //     掛勾由 room-invite.ts 載入時自己掛上；沒掛（舊守衛、還沒載入）⇒ 行為與舊版逐字相同。\n  const _rih = (globalThis as { __ptcgRoomInviteHook?: { probeQuery?: () => string; ingest?: (raw: unknown, sentWith?: string) => void } }).__ptcgRoomInviteHook;\n  const _ivq = _rih && typeof _rih.probeQuery === 'function' ? _rih.probeQuery() : '';\n  const q = `?status=${encodeURIComponent('lobby,playing')}${h ? `&h=${encodeURIComponent(h)}` : ''}${_ivq}`;\n  const res = await oracleApi<{ rooms: OracleRoom[]; combined?: boolean; h?: string; inv?: unknown } | undefined>(`/api/rooms${q}`);\n  if (res === undefined) return ROOMS_UNCHANGED;                       // 204:內容沒變\n  if (!res || res.combined !== true) return ROOMS_COMBINED_UNSUPPORTED; // 舊伺服器/middleware 沒生效\n  if (_rih && typeof _rih.ingest === 'function') { try { _rih.ingest(res.inv, _ivq); } catch { /* 邀請壞掉不影響大廳列表 */ } }\n  return { rooms: Array.isArray(res.rooms) ? res.rooms : [], h: String(res.h ?? '') };\n}\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n\n/** ⭐v6.775 這個後端的進房支援「指定座位＋核對房間」（好友的加入／觀戰／邀請只在這裡開放；Firestore 版沒有，見 room.ts）。 */\nexport const FRIEND_SEAT_OK = true;\n/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */\nexport interface SeatExpect { made?: number; by?: string }\n/** 純判準（守衛直接實跑）：指定了座位時，這一刻能不能坐。回空字串＝可以。 */\nexport function seatIssue(cur: Pick<RoomData, 'status' | 'seats' | 'createdAt' | 'spectatorsAllowed'> & { autoMatch?: boolean }, uid: string, want: 'player' | 'watch', exp: SeatExpect = {}): string {\n  const seats = cur.seats ?? [], mine = findMySeatIdx(seats, uid);\n  if (exp.made && cur.createdAt !== exp.made) return '這個房間已經關閉了';\n  if (cur.status === 'ended') return '此房對戰已結束';\n  if (mine >= 0) return (want === 'player') === (mine < 2) ? '' : (mine < 2 ? '你已經坐在這間房的對戰位' : cur.status !== 'lobby' ? '房間已經開始對戰' : seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '');\n  if (exp.by && seats[0]?.uid !== exp.by && seats[1]?.uid !== exp.by) return '邀請你的人已經離開房間';\n  if (cur.status === 'lobby' && cur.autoMatch === true) return '這是配對的房間，開打之後才能觀戰';\n  if (want === 'watch') return cur.spectatorsAllowed === false ? '房主沒有開放觀戰' : '';\n  if (cur.status !== 'lobby') return '房間已經開始對戰';\n  return seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '';\n}\n/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */\nexport async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const code = roomCode.toUpperCase().trim();\n  return withRoomEntryUid(uid => joinRoomForUid(uid, code, guestName, want, exp));\n}\n\nasync function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const room = await oracleGetRoom(code);\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.775 這個後端的進房支援「指定座位＋核對房間」（好友的加入／觀戰／邀請只在這裡開放；Firestore 版沒有，見 room.ts）。 */\nexport const FRIEND_SEAT_OK = true;\n/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */\nexport interface SeatExpect { made?: number; by?: string }\n/** 純判準（守衛直接實跑）：指定了座位時，這一刻能不能坐。回空字串＝可以。 */\nexport function seatIssue(cur: Pick<RoomData, 'status' | 'seats' | 'createdAt' | 'spectatorsAllowed'> & { autoMatch?: boolean }, uid: string, want: 'player' | 'watch', exp: SeatExpect = {}): string {\n  const seats = cur.seats ?? [], mine = findMySeatIdx(seats, uid);\n  if (exp.made && cur.createdAt !== exp.made) return '這個房間已經關閉了';\n  if (cur.status === 'ended') return '此房對戰已結束';\n  if (mine >= 0) return (want === 'player') === (mine < 2) ? '' : (mine < 2 ? '你已經坐在這間房的對戰位' : cur.status !== 'lobby' ? '房間已經開始對戰' : seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '');\n  if (exp.by && seats[0]?.uid !== exp.by && seats[1]?.uid !== exp.by) return '邀請你的人已經離開房間';\n  if (cur.status === 'lobby' && cur.autoMatch === true) return '這是配對的房間，開打之後才能觀戰';\n  if (want === 'watch') return cur.spectatorsAllowed === false ? '房主沒有開放觀戰' : '';\n  if (cur.status !== 'lobby') return '房間已經開始對戰';\n  return seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '';\n}\n/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */\nexport async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const code = roomCode.toUpperCase().trim();\n  return withRoomEntryUid(uid => joinRoomForUid(uid, code, guestName, want, exp));\n}\n\nasync function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const room = await oracleGetRoom(code);\n",
    "\n\n/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */\nexport async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch'): Promise<Room> {\n  const code = roomCode.toUpperCase().trim();\n  return withRoomEntryUid(uid => joinRoomForUid(uid, code, guestName, want));\n}\n\nasync function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch'): Promise<Room> {\n  const room = await oracleGetRoom(code);\n"
   ],
   [
    "\n\n  return await oracleTx(code, (cur) => {\n",
    "\n\n  if (want === 'watch' && data.spectatorsAllowed === false && findMySeatIdx(data.seats ?? [], uid) < 0) throw new Error('房主沒有開放觀戰');   // ⭐v6.774\n  return await oracleTx(code, (cur) => {\n"
   ],
   [
    "\n    const existingIdx = findMySeatIdx(seats, uid);\n    // ⭐v6.775 每一輪交易都用最新的房間重新核對（第一次讀到之後可能已經關觀戰、結束、換人或同房號換了一間）\n    const issue = want ? seatIssue(cur, uid, want, exp) : '';\n    if (issue) throw new Error(issue);\n    const moveUp = want === 'player' && existingIdx >= 2;   // 我在觀戰位、這次要坐對戰位 ⇒ 換過去，原本的觀戰位還回去\n    if (existingIdx >= 0 && !moveUp) {\n      // 殘留座位 → 更新名字\n",
    "\n    const existingIdx = findMySeatIdx(seats, uid);\n    if (existingIdx >= 0) {\n      // 殘留座位 → 更新名字\n"
   ],
   [
    "\n    const newSeats = seats.map((s, i) => {\n      if (moveUp && i === existingIdx) return { ...s, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      if (i !== targetIdx) return s;\n",
    "\n    const newSeats = seats.map((s, i) => {\n      if (i !== targetIdx) return s;\n"
   ],
   [
    "\n      const i = findMySeatIdx(seats, uid);\n      if (cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n",
    "\n      const i = findMySeatIdx(seats, uid);\n      if (cur.status !== 'lobby' || i < 0 || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "\nexport const SEAT_FULL_MSG = '對戰位已滿';\n/** ⭐v6.775 Firestore 版的進房不支援「指定座位＋核對房間」⇒ 好友的加入／觀戰／邀請在這個後端不開放（對戰頁先看這個，不會誤走 Firestore）。 */\nexport const FRIEND_SEAT_OK = false;\nexport async function closeRoomIfAlone(_roomCode: string): Promise<boolean> { return false; }\n",
  "pairs": [
   [
    "\nexport const SEAT_FULL_MSG = '對戰位已滿';\n/** ⭐v6.775 Firestore 版的進房不支援「指定座位＋核對房間」⇒ 好友的加入／觀戰／邀請在這個後端不開放（對戰頁先看這個，不會誤走 Firestore）。 */\nexport const FRIEND_SEAT_OK = false;\nexport async function closeRoomIfAlone(_roomCode: string): Promise<boolean> { return false; }\n",
    "\nexport const SEAT_FULL_MSG = '對戰位已滿';\nexport async function closeRoomIfAlone(_roomCode: string): Promise<boolean> { return false; }\n"
   ]
  ]
 },
 "src/lib/notify.ts": {
  "marker": "\n}\n/** ⭐v6.775「好友邀請對戰」推播開關：以伺服器為準，值跟著 syncNotifyCommunity 那一次讀取帶回來（沒讀過 ⇒ 開）。 */\nconst KEY_FRIEND_INVITE = 'ptcg_notify_friend_invite';\n/** 偏好剛從伺服器同步回來（面板可能已經開著）。 */\nexport const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';\nexport function getNotifyFriendInvite(): boolean { return readKey(KEY_FRIEND_INVITE) !== '0'; }\nfunction keepFriendInvite(on: boolean): void { if (hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }\nexport async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean> {\n  try {\n    const r = (await api('/push/prefs', { friendInvite: on })) as { prefs?: { friendInvite?: boolean } } | null;\n    if (r?.prefs?.friendInvite !== on) return false;   // 舊伺服器不認得這個欄位\n    keepFriendInvite(on); return true;\n  } catch { return false; }\n}\nfunction clearCommunityDirty(): void {\n",
  "pairs": [
   [
    "\n}\n/** ⭐v6.775「好友邀請對戰」推播開關：以伺服器為準，值跟著 syncNotifyCommunity 那一次讀取帶回來（沒讀過 ⇒ 開）。 */\nconst KEY_FRIEND_INVITE = 'ptcg_notify_friend_invite';\n/** 偏好剛從伺服器同步回來（面板可能已經開著）。 */\nexport const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';\nexport function getNotifyFriendInvite(): boolean { return readKey(KEY_FRIEND_INVITE) !== '0'; }\nfunction keepFriendInvite(on: boolean): void { if (hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }\nexport async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean> {\n  try {\n    const r = (await api('/push/prefs', { friendInvite: on })) as { prefs?: { friendInvite?: boolean } } | null;\n    if (r?.prefs?.friendInvite !== on) return false;   // 舊伺服器不認得這個欄位\n    keepFriendInvite(on); return true;\n  } catch { return false; }\n}\nfunction clearCommunityDirty(): void {\n",
    "\n}\nfunction clearCommunityDirty(): void {\n"
   ],
   [
    "\n    }\n    type SrvPrefs = { prefsApi?: number; known?: boolean; notifyCommunity?: boolean; friendInvite?: boolean };\n    const srv = (await api('/push/prefs')) as SrvPrefs | null;\n    if (!srv || srv.prefsApi !== 1) return null;\n    if (typeof srv.friendInvite === 'boolean') keepFriendInvite(srv.friendInvite);\n    if (srv.known === true && typeof srv.notifyCommunity === 'boolean') {\n",
    "\n    }\n    type SrvPrefs = { prefsApi?: number; known?: boolean; notifyCommunity?: boolean };\n    const srv = (await api('/push/prefs')) as SrvPrefs | null;\n    if (!srv || srv.prefsApi !== 1) return null;\n    if (srv.known === true && typeof srv.notifyCommunity === 'boolean') {\n"
   ],
   [
    "\n    const d = ev.data as { type?: string; url?: string } | null;\n    if (d && (d.type === 'ptcg-notify-nav' || d.type === 'ptcg-friend-invite') && d.url) onNavigate(d.url);\n  };\n",
    "\n    const d = ev.data as { type?: string; url?: string } | null;\n    if (d && d.type === 'ptcg-notify-nav' && d.url) onNavigate(d.url);\n  };\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.775';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.775';\n",
    "\n */\nexport const VERSION = '6.774';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, hubBusy, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, inviteTicket, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n",
  "pairs": [
   [
    "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, hubBusy, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, inviteTicket, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n",
    "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, roomInviteProbeQuery, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n"
   ],
   [
    "\n    hostPresence,  // v5.393 大廳房主在線狀態\n    closeRoomIfAlone, SEAT_FULL_MSG, FRIEND_SEAT_OK,   // ⭐v6.774 好友邀請\n    releaseLobbySeat, LOBBY_HOST_AWAY_MS,  // v6.525 開新房釋放自己沒在用的舊房\n",
    "\n    hostPresence,  // v5.393 大廳房主在線狀態\n    closeRoomIfAlone, SEAT_FULL_MSG,   // ⭐v6.774 好友邀請\n    releaseLobbySeat, LOBBY_HOST_AWAY_MS,  // v6.525 開新房釋放自己沒在用的舊房\n"
   ],
   [
    "\n          try {\n            const _ivt = inviteTicket();   // ⭐v6.774 好友邀請順便帶回來（同一發，不多查）\n            const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n            ingestEventInvites(r?.inv, _ivt); friendEvSeen = true;\n            tAlertEvent = r?.event ?? null;\n",
    "\n          try {\n            const _ivq = roomInviteProbeQuery();   // ⭐v6.774 好友邀請順便帶回來（同一發，不多查）\n            const r = await tApi('/event' + (_ivq && '?' + _ivq.slice(1)));\n            ingestEventInvites(r?.inv, _ivq, mode === 'online' && onlineStep === 'join' && !isTReplay); friendEvSeen = true;\n            tAlertEvent = r?.event ?? null;\n"
   ],
   [
    "\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n    return () => { inviteKept = null; setRoomInviteProbe(null); };   // 換了帳號 ⇒ 上一個人的邀請不可以留下\n  });\n  /** ⭐v6.775 按了接受但回應沒回來的那一筆：伺服器可能已經核准、清單裡不會再有 ⇒ 期限內留著，再按一次會拿到同一個結果。 */\n  let inviteKept: RoomInvite | null = null;\n  $effect(() => subscribeRoomInvites((l) => { const k = inviteKept; roomInvites = k && k.expAt > Date.now() && !l.some((x) => x.id === k.id) ? [...l, k] : l; }));\n  // inviteRooms 每次大廳列表更新（前景 2 秒）都會換一份 ⇒ 過期判斷跟著重算，不需要另外的計時器\n",
    "\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n    return () => setRoomInviteProbe(null);\n  });\n  $effect(() => subscribeRoomInvites((l) => { roomInvites = l; }));\n  // inviteRooms 每次大廳列表更新（前景 2 秒）都會換一份 ⇒ 過期判斷跟著重算，不需要另外的計時器\n"
   ],
   [
    "\n    !tAlertReady && !tCheckinPop && !tVerModalEventId && !casualVerModalKey && !onlineLoading\n    && (cmView?.state ?? 'idle') === 'idle' && !cmRoomOverlay && !rkHandoffWait && !cmBusy && !hubBusy($matchView) && !friendTournReady()\n    && (isTReplay || (isTournament ? tStep === 'lobby' && !tBusy : (mode === 'local' && !!game) || (!game && (mode === null || (mode === 'online' && onlineStep === 'join'))))));\n  const roomInvitePick = $derived(inviteHere ? pickRoomInvite(roomInvites, inviteRooms, inviteDismissed, Math.max(friendNow, roomInvites.length ? Date.now() : 0), myUid) : null);\n",
    "\n    !tAlertReady && !tCheckinPop && !tVerModalEventId && !casualVerModalKey && !onlineLoading\n    && (cmView?.state ?? 'idle') === 'idle' && !cmRoomOverlay && !rkHandoffWait && !$matchView.casual?.state.view && !$matchView.ranked?.state.view\n    && (isTReplay || (isTournament ? tStep === 'lobby' && !friendTournReady() : (mode === 'local' && !!game) || (!game && (mode === null || (mode === 'online' && onlineStep === 'join'))))));\n  const roomInvitePick = $derived(inviteHere ? pickRoomInvite(roomInvites, inviteRooms, inviteDismissed, Math.max(friendNow, roomInvites.length ? Date.now() : 0), myUid) : null);\n"
   ],
   [
    "\n    friendNow = Date.now();\n    const t = setInterval(() => {\n      friendNow = Date.now();\n      // ⭐v6.775 過期的自己清掉 ⇒ 清單空了，這個計時器就停\n      if (roomInvites.some((x) => x.expAt <= friendNow)) { roomInvites = roomInvites.filter((x) => x.expAt > friendNow); inviteDismissed = new Set([...inviteDismissed].filter((id) => roomInvites.some((x) => x.id === id))); }\n    }, 1000);\n    return () => clearInterval(t);\n  });\n  /** 我有一場比賽已經開放進場、還沒打完（進過場又回到大廳也算）。 */\n  function friendTournReady(): boolean { const m = isTournament ? tMyMatch : tAlertMatch; return !!m && (m.enterOpenAt ?? Infinity) <= (isTournament ? tNow : tAlertNow); }\n  /** 現在能不能去別的房間。不會自動取消配對、離開房間或比賽。 */\n",
    "\n    friendNow = Date.now();\n    const t = setInterval(() => { friendNow = Date.now(); }, 1000);\n    return () => clearInterval(t);\n  });\n  /** 錦標賽頁：我的比賽已經可以進場（還沒進去）。 */\n  function friendTournReady(): boolean { return isTournament && !!tMyMatch?.roomId && !tMyMatch.entered && (tMyMatch.enterOpenAt ?? Infinity) <= tNow; }\n  /** 現在能不能去別的房間。不會自動取消配對、離開房間或比賽。 */\n"
   ],
   [
    "\n    if (!firebaseUser || isAnonymous) return '請先登入。';\n    if (tAlertReady || friendTournReady()) return '你有一場錦標賽對戰正在進行，請先完成比賽。';\n    if (cmBusy || cmActive || cmRoomOverlay || rkHandoffWait || hubBusy($matchView)) return '正在配對中，請先取消配對。';\n    if (isTournament && tBusy) return '正在進入比賽，請稍候。';   // ⭐v6.775 進場那一發已經送出、畫面還沒換\n    // 打 AI、同機、看回放不算（接受邀請前會先問要不要結束）；真人對戰、觀戰、房間、等待進場才擋\n    if (!isTReplay && (isTournament ? tStep !== 'lobby' : mode === 'online' && (!!game || onlineStep === 'room'))) return '你正在房間或對戰中，請先離開。';\n    return '';\n  }\n",
    "\n    if (!firebaseUser || isAnonymous) return '請先登入。';\n    if (tAlertReady || friendTournReady()) return '你的錦標賽對戰可以進場了，請先進場。';\n    if (cmActive || cmRoomOverlay || rkHandoffWait) return '正在配對中，請先取消配對。';\n    // 打 AI、同機、看回放不算（接受邀請前會先問要不要結束）；真人對戰、觀戰、房間、等待進場才擋\n    if (!isTReplay && (isTournament ? tStep !== 'lobby' : mode === 'online' && (!!game || onlineStep === 'room'))) return '你正在房間或對戰中，請先離開。';\n    return $matchView.casual?.state.view || $matchView.ranked?.state.view ? '正在配對中，請先取消配對。' : '';\n  }\n"
   ],
   [
    "\n  onDestroy(() => setFriendGoHost(null));\n  /** ⭐v6.775 每次等待之後、真的寫入或換頁之前都再問一次：還是同一個人嗎、現在還能去嗎。回空字串＝可以。 */\n  const friendStill = (uid: string | undefined) => (firebaseUser?.uid !== uid ? '登入的帳號已經換了。' : friendWhere());\n  async function friendRun(g: FriendGo) {\n    const why = friendBlocked(), uid0 = firebaseUser?.uid;\n    if (why) { void uiAlert(why); return; }\n    if (g.act === 'twatch') {\n      if (tMyMatch?.roomId === g.room) { void uiAlert('這是你自己的比賽，請從「進入對戰」進場。'); return; }   // 觀戰不可以變成進場\n      await tSpectate(g.room!); if (tError) void uiAlert(tError); return;\n    }\n    if (!FRIEND_SEAT_OK) { void uiAlert('這個網站不提供好友對戰，請到正式站使用。'); return; }\n    mode = 'online'; onlineStep = 'join';\n    if (!myName.trim()) myName = '玩家';\n    const go = () => (g.act === 'duel' ? friendDuel(g) : friendEnter(g.room!, g.act === 'watch' ? 'watch' : 'player', { made: g.made }));\n    onlineLoading = true;\n    try { if (!g.gated && await casualVerGate('friend:' + g.act + ':' + (g.room ?? g.fid), async () => { const w = friendBlocked() || friendStill(uid0); if (w) void uiAlert(w); else await go(); })) return; }\n    finally { onlineLoading = false; }\n    const again = friendBlocked() || friendStill(uid0);   // 版本檢查最多等 1.5 秒，這期間可能已經配對成功或輪到比賽\n    if (again) { void uiAlert(again); return; }\n",
    "\n  onDestroy(() => setFriendGoHost(null));\n  async function friendRun(g: FriendGo) {\n    const why = friendBlocked();\n    if (why) { void uiAlert(why); return; }\n    if (g.act === 'twatch') { await tSpectate(g.room!); if (tError) void uiAlert(tError); return; }\n    mode = 'online'; onlineStep = 'join';\n    if (!myName.trim()) myName = '玩家';\n    const go = () => (g.act === 'duel' ? friendDuel(g) : friendEnter(g.room!, g.act === 'watch' ? 'watch' : 'player'));\n    onlineLoading = true;\n    try { if (!g.gated && await casualVerGate('friend:' + g.act + ':' + (g.room ?? g.fid), async () => { const w = friendBlocked(); if (w) void uiAlert(w); else await go(); })) return; }\n    finally { onlineLoading = false; }\n    const again = friendBlocked();   // 版本檢查最多等 1.5 秒，這期間可能已經配對成功或輪到比賽\n    if (again) { void uiAlert(again); return; }\n"
   ],
   [
    "\n  }\n  type SeatKey = { made?: number; by?: string };\n  type SeatGot = { as: 'player' | 'watch'; room: Room };\n  /** ⭐v6.775 只負責「坐下」，不動畫面：打 AI、看回放、在錦標賽頁接受邀請時，先坐成功才離開原本那一局。\n   *  對戰位滿了先問要不要改成觀戰。失敗 ⇒ 說明原因、回 null，原本那一局還在。 */\n  async function friendSeat(code: string, want: 'player' | 'watch', exp: SeatKey): Promise<SeatGot | null> {\n    const uid0 = firebaseUser?.uid;\n    try {\n      if (myEmailOldRoom && myEmailOldRoom.roomId === code) await reclaimCasualSeat(code, myUid || (await oracleAuth()).uid).catch(() => null);\n      const w = friendStill(uid0);\n      if (w) { void uiAlert(w); return null; }\n      const room = await joinRoom(code, myName.trim() || '玩家', want, exp);\n      const late = friendStill(uid0);   // 入座那一發在路上時輪到比賽、配對成立或換了帳號 ⇒ 把座位還回去\n      if (late) { void leaveRoom(code); void uiAlert(late); return null; }\n      return { as: want, room };\n    } catch (e: any) {\n      const msg = String(e?.message ?? '進房失敗');\n      if (want !== 'player' || msg !== SEAT_FULL_MSG) { void uiAlert(msg); return null; }\n      if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return null;\n      const moved = friendStill(uid0);   // 視窗開著的時候狀況可能變了\n      if (moved) { void uiAlert(moved); return null; }\n      return friendSeat(code, 'watch', exp);\n    }\n  }\n  /** 進房（只坐指定的位子）。 */\n  async function friendEnter(code: string, want: 'player' | 'watch', exp: SeatKey = {}): Promise<boolean> {\n    code = code.toUpperCase();\n",
    "\n  }\n  /** 進房（只坐指定的位子；對戰位滿了先問要不要改成觀戰）。 */\n  async function friendEnter(code: string, want: 'player' | 'watch'): Promise<boolean> {\n    code = code.toUpperCase();\n"
   ],
   [
    "\n    try {\n      const r = await friendSeat(code, want, exp);\n      if (!r) return false;\n      rkRoomCode = '';\n      roomCode = code;\n      amIHost = !!myUid && findMySeatIdx(r.room.seats ?? [], myUid) === 0;\n      onlineStep = 'room';\n      startRoomSubscription();\n      if (r.as === 'player') setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n      return true;\n    } finally { onlineLoading = false; }\n",
    "\n    try {\n      if (myEmailOldRoom && myEmailOldRoom.roomId === code) await reclaimCasualSeat(code, myUid || (await oracleAuth()).uid).catch(() => null);\n      const joined = await joinRoom(code, myName.trim(), want);\n      rkRoomCode = '';\n      roomCode = code;\n      amIHost = !!myUid && findMySeatIdx(joined?.seats ?? [], myUid) === 0;\n      onlineStep = 'room';\n      startRoomSubscription();\n      if (want === 'player') setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n      return true;\n    } catch (e: any) {\n      onlineLoading = false;\n      const msg = String(e?.message ?? '進房失敗');\n      if (want === 'player' && msg === SEAT_FULL_MSG) {\n        const uid0 = firebaseUser?.uid;\n        if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return false;\n        const moved = firebaseUser?.uid !== uid0 ? '登入的帳號已經換了。' : friendWhere();   // 視窗開著的時候狀況可能變了\n        if (moved) { void uiAlert(moved); return false; }\n        return friendEnter(code, 'watch');\n      } else void uiAlert(msg);\n      return false;\n    } finally { onlineLoading = false; }\n"
   ],
   [
    "\n  async function friendDuel(g: FriendGo) {\n    // ⭐v6.775 他剛好也邀了我 ⇒ 直接接受他那一筆，不再多開一間房\n    const his = roomInvites.find((x) => x.kind === 'duel' && !!x.fid && x.fid === g.fid && x.expAt > Date.now());\n    if (his) { await acceptFriendInvite(his.id); return; }\n    const old = myOldRooms.slice(), uid0 = firebaseUser?.uid;\n    onlineLoading = true; onlineError = '';\n",
    "\n  async function friendDuel(g: FriendGo) {\n    onlineLoading = true; onlineError = '';\n"
   ],
   [
    "\n    try {\n      code = await createRoom(myName.trim() + '的房間', myName.trim(), false, false);\n      const late = friendStill(uid0);\n      if (late) { void closeRoomIfAlone(code); void uiAlert(late); return; }\n      rkRoomCode = '';\n      roomCode = code;\n      amIHost = true;\n",
    "\n    try {\n      const old = myOldRooms.slice();\n      rkRoomCode = '';\n      code = await createRoom(myName.trim() + '的房間', myName.trim(), false, false);\n      roomCode = code;\n      releaseOldLobbyRooms(old, code);\n      amIHost = true;\n"
   ],
   [
    "\n    const err = await sendFriendInvite(g.fid!, g.nick || '好友', 'duel', g.from || '/');\n    if (!err) { releaseOldLobbyRooms(old, code); return; }   // 送成功才把之前開的舊房收掉\n    // 兩人互相邀請 ⇒ 收掉這間、留在大廳，對方那一筆馬上就會跳出來\n",
    "\n    const err = await sendFriendInvite(g.fid!, g.nick || '好友', 'duel', g.from || '/');\n    // 兩人互相邀請 ⇒ 收掉這間、留在大廳，對方那一筆馬上就會跳出來\n"
   ],
   [
    "\n    if (mutual) inviteDismissed = new Set([...inviteDismissed].filter((x) => x !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (roomCode !== code) return;\n    // 只有「還是只有我一個人」才收掉；剛好有人進來 ⇒ 房間留著，只說明沒送出去\n    if (await closeRoomIfAlone(code)) await friendLeave(code, mutual ? '' : g.from, mutual ? '' : err);\n    else void uiAlert(err);\n  }\n",
    "\n    if (mutual) inviteDismissed = new Set([...inviteDismissed].filter((x) => x !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (err && roomCode === code) await friendLeave(code, mutual ? '' : g.from, mutual ? '' : err);\n  }\n"
   ],
   [
    "\n    if (!r.ok) return r.message;\n    if (kind === 'watch' && !r.data.id) return '伺服器還沒有更新，暫時不能邀請觀戰。';   // 舊伺服器會把觀戰當成對戰\n    if (roomCode !== code || firebaseUser?.uid !== c.uid) { void cancelRoomInvite(c, r.data.id); return ''; }   // 等待期間已經離開房間\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, auto }];\n    return '';\n",
    "\n    if (!r.ok) return r.message;\n    if (roomCode !== code || firebaseUser?.uid !== c.uid) { void cancelRoomInvite(c, r.data.id); return ''; }   // 等待期間已經離開房間\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, reach: r.data.reach, auto }];\n    return '';\n"
   ],
   [
    "\n  });\n  // ⭐v6.775 重新整理後只恢復倒數（同一個帳號、同一間房）；自動收房不恢復，交給原本的清房規則\n  const SENT_KEY = 'ptcg-friend-sent';\n  let sentLoaded = false;\n  $effect(() => {\n    const uid = firebaseUser?.uid, made = (roomData as { createdAt?: number } | null)?.createdAt, code = roomCode, cur = sentInvites;\n    if (sentLoaded && !code) { try { sessionStorage.removeItem(SENT_KEY); } catch { /* noop */ } return; }   // 離開房間 ⇒ 邀請已經收回，不留倒數\n    if (!uid || !made || !code) return;\n    untrack(() => {\n      try {\n        if (!sentLoaded) {\n          sentLoaded = true;\n          const o = JSON.parse(sessionStorage.getItem(SENT_KEY) || 'null');\n          if (!cur.length && o?.uid === uid && o.made === made && o.code === code && Array.isArray(o.list)) { const l = (o.list as SentInvite[]).filter((x) => x && x.expAt > Date.now()); if (l.length) { sentInvites = l; return; } }\n        }\n        if (cur.length) sessionStorage.setItem(SENT_KEY, JSON.stringify({ uid, made, code, list: cur.map((x) => ({ ...x, auto: undefined })) }));\n        else sessionStorage.removeItem(SENT_KEY);\n      } catch { /* 瀏覽器不給存 ⇒ 重新整理後看不到倒數而已 */ }\n    });\n  });\n  let friendInviteOpen = $state(false);\n",
    "\n  });\n  let friendInviteOpen = $state(false);\n"
   ],
   [
    "\n  const duelInvite = $derived(sentInvites.filter((x) => x.kind === 'duel' && !x.hidden).at(-1) ?? null);\n  const friendCanInvite = $derived(!isTournament && !isTReplay && mode === 'online' && FRIEND_SEAT_OK && !!roomCode && !!roomData && (mySeatIdx === 0 || mySeatIdx === 1) && !!firebaseUser && !isAnonymous);\n  const friendWatchFull = $derived(!roomData || roomData.spectatorsAllowed === false || (roomData.status === 'lobby' && (roomData as { autoMatch?: boolean }).autoMatch === true) || roomData.seats.slice(2).every((s) => !!s?.uid));\n\n",
    "\n  const duelInvite = $derived(sentInvites.filter((x) => x.kind === 'duel' && !x.hidden).at(-1) ?? null);\n  const friendCanInvite = $derived(!isTournament && !isTReplay && mode === 'online' && !!roomCode && !!roomData && (mySeatIdx === 0 || mySeatIdx === 1) && !!firebaseUser && !isAnonymous);\n  const friendWatchFull = $derived(!roomData || roomData.spectatorsAllowed === false || roomData.seats.slice(2).every((s) => !!s?.uid));\n\n"
   ],
   [
    "\n    friendBusy = true;\n    let to: { roomId: string; as: 'player' | 'watch'; made: number; by: string } | null = null, uid0 = '';\n    try {\n",
    "\n    friendBusy = true;\n    let to: { roomId: string; as: 'player' | 'watch' } | null = null;\n    try {\n"
   ],
   [
    "\n      if (!c) { void uiAlert('登入狀態已失效，請重新登入。'); return; }\n      uid0 = c.uid;\n      let r = await acceptRoomInvite(c, id);\n",
    "\n      if (!c) { void uiAlert('登入狀態已失效，請重新登入。'); return; }\n      let r = await acceptRoomInvite(c, id);\n"
   ],
   [
    "\n        if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) { dismissRoomInvite(id); return; }\n        const moved = friendStill(c.uid);   // 視窗開著的時候狀況可能變了\n        if (moved) { void uiAlert(moved); return; }\n",
    "\n        if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) { dismissRoomInvite(id); return; }\n        const moved = firebaseUser?.uid !== c.uid ? '登入的帳號已經換了。' : friendWhere();   // 視窗開著的時候狀況可能變了\n        if (moved) { void uiAlert(moved); return; }\n"
   ],
   [
    "\n      if (firebaseUser?.uid !== c.uid) return;   // 等待期間換了帳號\n      if (!r.ok) {\n        if (r.kind === 'rejected') { dismissRoomInvite(id); inviteKept = null; roomInvites = roomInvites.filter((x) => x.id !== id); }\n        else if (r.kind === 'network') inviteKept = roomInvites.find((x) => x.id === id) ?? inviteKept;\n        void uiAlert(r.message); return;\n      }\n      inviteKept = null;\n      dismissRoomInvite(id);\n",
    "\n      if (firebaseUser?.uid !== c.uid) return;   // 等待期間換了帳號\n      if (!r.ok) { if (r.kind === 'rejected') dismissRoomInvite(id); void uiAlert(r.message); return; }\n      dismissRoomInvite(id);\n"
   ],
   [
    "\n    if (!to?.roomId) return;\n    // ⭐v6.775 等回應的時候可能已經按了「進入對戰」、配對成立或開始別的對戰 ⇒ 不進房，更不可以把人帶離比賽\n    const now = friendStill(uid0);\n    if (now) { void uiAlert(now); return; }\n    const exp = { made: to.made, by: to.by };\n    if (!isTournament && !isTReplay && !game) {   // 在大廳 ⇒ 原地進房\n      mode = 'online'; onlineStep = 'join';\n      if (!myName.trim()) myName = '玩家';\n      await friendEnter(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      return;\n    }\n    // 正在打 AI、看回放、在錦標賽頁 ⇒ 先坐下，成功了才整頁換過去（原本那一局的計時器全部停掉）；失敗就留在原局\n    friendBusy = true;\n    try {\n      const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      if (!r) return;\n      if (!friendGoNavigate({ act: r.as === 'watch' ? 'watch' : 'join', room: to.roomId, gated: true })) { void leaveRoom(to.roomId); void uiAlert(NO_STORE_MSG); }\n    } finally { friendBusy = false; }\n  }\n",
    "\n    if (!to?.roomId) return;\n    const g: FriendGo = { act: to.as === 'watch' ? 'watch' : 'join', room: to.roomId, gated: true };\n    // 正在打 AI、看回放、在錦標賽頁 ⇒ 整頁換過去，原本那一局的計時器全部停掉；在大廳 ⇒ 原地進房\n    if (!friendGoHere(g) && !friendGoNavigate(g)) void uiAlert(NO_STORE_MSG);\n  }\n"
   ],
   [
    "\n    try {\n      const _ivt = inviteTicket();   // ⭐v6.774 同上\n      const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n      ingestEventInvites(r?.inv, _ivt); friendEvSeen = true;\n      if (r && typeof r.serverNow === 'number') tClockOffset = r.serverNow - Date.now();\n",
    "\n    try {\n      const _ivq = roomInviteProbeQuery();   // ⭐v6.774 同上\n      const r = await tApi('/event' + (_ivq && '?' + _ivq.slice(1)));\n      ingestEventInvites(r?.inv, _ivq, false); friendEvSeen = true;\n      if (r && typeof r.serverNow === 'number') tClockOffset = r.serverNow - Date.now();\n"
   ],
   [
    "\n    </label>\n    <div class=\"tourn-nt-toggle tourn-nt-sub\"><FriendInvitePref api={tApi} disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'} /></div>   <!-- ⭐v6.774 -->\n    {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n",
    "\n    </label>\n    <div class=\"tourn-nt-toggle tourn-nt-sub\"><FriendInvitePref disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'} /></div>   <!-- ⭐v6.774 -->\n    {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n"
   ]
  ]
 },
 "src/service-worker.ts": {
  "marker": "\n    const cs = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });\n    // ⭐v6.775 好友邀請：先找開著的對戰頁／錦標賽頁，由它檢查能不能進去（正在對戰就不會換頁）；都沒有 ⇒ 另開一個視窗，不蓋掉別的頁面還沒存的內容。\n    //   用新的訊息種類：舊版網頁不認得就忽略，邀請仍會從它原本的輪詢出現。\n    if (finv) {\n      const pages = cs.filter((c) => c.url.startsWith(sw.registration.scope) && /\\/(game|tournament)(\\.html)?\\/?$/.test(new URL(c.url).pathname));\n      const page = pages.find((c) => (c as WindowClient).focused) ?? pages.find((c) => (c as WindowClient).visibilityState === 'visible') ?? pages[0];\n      if (!page) { await sw.clients.openWindow(url); return; }\n      try { await page.focus(); } catch { /* 部分平台 focus 受限 */ }\n      page.postMessage({ type: 'ptcg-friend-invite', url });\n      return;\n    }\n    const target = cs.find((c) => c.url.startsWith(sw.registration.scope)) ?? cs[0];\n",
  "pairs": [
   [
    "\n    const cs = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });\n    // ⭐v6.775 好友邀請：先找開著的對戰頁／錦標賽頁，由它檢查能不能進去（正在對戰就不會換頁）；都沒有 ⇒ 另開一個視窗，不蓋掉別的頁面還沒存的內容。\n    //   用新的訊息種類：舊版網頁不認得就忽略，邀請仍會從它原本的輪詢出現。\n    if (finv) {\n      const pages = cs.filter((c) => c.url.startsWith(sw.registration.scope) && /\\/(game|tournament)(\\.html)?\\/?$/.test(new URL(c.url).pathname));\n      const page = pages.find((c) => (c as WindowClient).focused) ?? pages.find((c) => (c as WindowClient).visibilityState === 'visible') ?? pages[0];\n      if (!page) { await sw.clients.openWindow(url); return; }\n      try { await page.focus(); } catch { /* 部分平台 focus 受限 */ }\n      page.postMessage({ type: 'ptcg-friend-invite', url });\n      return;\n    }\n    const target = cs.find((c) => c.url.startsWith(sw.registration.scope)) ?? cs[0];\n",
    "\n    const cs = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });\n    const target = cs.find((c) => c.url.startsWith(sw.registration.scope)) ?? cs[0];\n"
   ],
   [
    "\n      try { await target.focus(); } catch { /* 部分平台 focus 受限，仍送導頁訊息 */ }\n      target.postMessage({ type: 'ptcg-notify-nav', url });\n    } else {\n",
    "\n      try { await target.focus(); } catch { /* 部分平台 focus 受限，仍送導頁訊息 */ }\n      // ⭐v6.774 只有對戰頁與錦標賽頁會處理換頁訊息（正在對戰就不會換）；好友邀請點下去時停在別的頁面 ⇒ 由這裡直接換頁\n      if (finv && !/\\/(game|tournament)(\\.html)?\\/?$/.test(new URL(target.url).pathname)) {\n        const moved = await target.navigate(url).catch(() => null);\n        if (!moved) await sw.clients.openWindow(url);\n      } else target.postMessage({ type: 'ptcg-notify-nav', url });\n    } else {\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n        <div class=\"log-body\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n        <div class=\"log-body\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.760\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.758\"><ul><li>對戰紀錄每回合有標題，同一個動作的結果收在一起；藍色是自己、橘色是對手。電腦版、手機版、回放、錦標賽戰報都一樣。</li><li>用詞統一成官方卡牌與規則書的寫法，例如「附於」「放置於備戰區」「抽出 2 張卡」「傷害指示物」「使用招式」。</li><li>手機直式的對戰紀錄字放大。</li><li>修正手機版牌組公布欄的排序按鈕全部顯示成深綠色。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.760\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.758\"><ul><li>對戰紀錄每回合有標題，同一個動作的結果收在一起；藍色是自己、橘色是對手。電腦版、手機版、回放、錦標賽戰報都一樣。</li><li>用詞統一成官方卡牌與規則書的寫法，例如「附於」「放置於備戰區」「抽出 2 張卡」「傷害指示物」「使用招式」。</li><li>手機直式的對戰紀錄字放大。</li><li>修正手機版牌組公布欄的排序按鈕全部顯示成深綠色。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.758\"><ul><li>對戰紀錄每回合有標題，同一個動作的結果收在一起；藍色是自己、橘色是對手。電腦版、手機版、回放、錦標賽戰報都一樣。</li><li>用詞統一成官方卡牌與規則書的寫法，例如「附於」「放置於備戰區」「抽出 2 張卡」「傷害指示物」「使用招式」。</li><li>手機直式的對戰紀錄字放大。</li><li>修正手機版牌組公布欄的排序按鈕全部顯示成深綠色。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.775</span> <b>好友邀請更穩定；頁面載入失敗會自動修復</b><br></summary>\n        <div class=\"log-body\">接受好友邀請時，會先確認坐得進去才離開原本那一局；比賽開始、配對成功時不會被邀請帶走。手機上頁面載入失敗時會自動重新抓一次，並顯示錯誤代碼。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.774</span> <b>好友可以直接觀戰、邀請對戰與邀請觀戰</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.775</span> <b>好友邀請更穩定；頁面載入失敗會自動修復</b><br></summary>\n        <div class=\"log-body\">接受好友邀請時，會先確認坐得進去才離開原本那一局；比賽開始、配對成功時不會被邀請帶走。手機上頁面載入失敗時會自動重新抓一次，並顯示錯誤代碼。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.774</span> <b>好友可以直接觀戰、邀請對戰與邀請觀戰</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.774</span> <b>好友可以直接觀戰、邀請對戰與邀請觀戰</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.760\">\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n        <div class=\"log-body\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.734\">\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.775\n",
  "pairs": [
   [
    "6.775\n",
    "6.774\n"
   ]
  ]
 }
};

export function revertV6775IfPresent(path, source) {
  const edit = V6775_EDITS[path];
  let text = revertV6776IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6775 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
