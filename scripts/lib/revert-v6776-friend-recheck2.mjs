// v6.776 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.775）。
//   歷史守衛的還原鏈由新到舊：revert-v6775 先呼叫本檔，把 v6.776 的改動退回 v6.775。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6777IfPresent } from './revert-v6777-friend-battle-choice.mjs';

export const V6776_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.776', internal:true, dup:true, summaryHtml:'<b>好友邀請第二次複審的伺服器端（server v2.40）</b>', bodyHtml:'舊版網頁的私密房與邀請用同一份送出當下的授權；v6.774 網頁照給房號；別人的私密房有動靜時大廳照樣回 204；限速紀錄寫入時守住上限。頁面載入失敗改成逐檔修復，不再清掉全部快取。' },\n  { ver:'v6.775', internal:true, dup:true, summaryHtml:'<b>好友邀請複審修正的伺服器端（server v2.39）</b>', bodyHtml:'大廳列表的原始資料不再帶別人的私密房；接受邀請的結果固定、邀請人離開就失效；封鎖、解除、忙碌對外都是同一種回應；通知偏好併入原本的讀取；每週備份自查跟硬碟檢查同一個排程，真的有裝置收到才算已通知。手機頁面載入失敗會自動重抓並顯示代碼。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.776', internal:true, dup:true, summaryHtml:'<b>好友邀請第二次複審的伺服器端（server v2.40）</b>', bodyHtml:'舊版網頁的私密房與邀請用同一份送出當下的授權；v6.774 網頁照給房號；別人的私密房有動靜時大廳照樣回 204；限速紀錄寫入時守住上限。頁面載入失敗改成逐檔修復，不再清掉全部快取。' },\n  { ver:'v6.775', internal:true, dup:true, summaryHtml:'<b>好友邀請複審修正的伺服器端（server v2.39）</b>', bodyHtml:'大廳列表的原始資料不再帶別人的私密房；接受邀請的結果固定、邀請人離開就失效；封鎖、解除、忙碌對外都是同一種回應；通知偏好併入原本的讀取；每週備份自查跟硬碟檢查同一個排程，真的有裝置收到才算已通知。手機頁面載入失敗會自動重抓並顯示代碼。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.775', internal:true, dup:true, summaryHtml:'<b>好友邀請複審修正的伺服器端（server v2.39）</b>', bodyHtml:'大廳列表的原始資料不再帶別人的私密房；接受邀請的結果固定、邀請人離開就失效；封鎖、解除、忙碌對外都是同一種回應；通知偏好併入原本的讀取；每週備份自查跟硬碟檢查同一個排程，真的有裝置收到才算已通知。手機頁面載入失敗會自動重抓並顯示代碼。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.776';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.775';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      // 碰撞的後果只是「內容變了卻回了一次 204」,而內容再變 digest 就再變,下一發即自癒。\n      //   ⭐v2.40 每間房先各算一次、再合成整份（parts＝算好的）⇒ 「全部」與「只算公開房」兩份摘要不必把內容掃兩遍。\n      const _roomsListDigest = (rooms, parts) => {\n        let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0;\n",
  "pairs": [
   [
    "\n      // 碰撞的後果只是「內容變了卻回了一次 204」,而內容再變 digest 就再變,下一發即自癒。\n      //   ⭐v2.40 每間房先各算一次、再合成整份（parts＝算好的）⇒ 「全部」與「只算公開房」兩份摘要不必把內容掃兩遍。\n      const _roomsListDigest = (rooms, parts) => {\n        let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0;\n",
    "\n      // 碰撞的後果只是「內容變了卻回了一次 204」,而內容再變 digest 就再變,下一發即自癒。\n      const _roomsListDigest = (rooms) => {\n        let h1 = 0x811c9dc5 >>> 0, h2 = 0xcbf29ce4 >>> 0;\n"
   ],
   [
    "\n        };\n        if (parts) { for (const r of (rooms || [])) { mix(parts.get(r) || ''); mix('|'); } return h1.toString(16) + '-' + h2.toString(16) + '-' + (rooms ? rooms.length : 0); }\n        for (const r of (rooms || [])) {\n",
    "\n        };\n        for (const r of (rooms || [])) {\n"
   ],
   [
    "\n      //   自己是誰：從這一發的房間憑證讀出來比對座位（不驗簽章，與本中介層原本的信任程度相同；不多查資料庫）。讀不出來 ⇒ 不給。\n      //   被邀請的人：邀請中介層給 req._ptcgInvRooms（舊版網頁要在列表裡找得到才會跳出邀請）。\n      //   ⭐v2.40（v6.776）改成函式：過濾那一刻才問「現在還有效的邀請」（查房間途中取消、封鎖、到期的不算），同房號換了一間也不算。\n      const _roomsForReq = (rooms, req) => {\n",
    "\n      //   自己是誰：從這一發的房間憑證讀出來比對座位（不驗簽章，與本中介層原本的信任程度相同；不多查資料庫）。讀不出來 ⇒ 不給。\n      //   被邀請的人：邀請中介層把那幾間的房號放在 req._ptcgInvRooms（舊版網頁要在列表裡找得到才會跳出邀請）。\n      const _roomsForReq = (rooms, req) => {\n"
   ],
   [
    "\n        };\n        const inv = req && typeof req._ptcgInvRooms === 'function' ? req._ptcgInvRooms() : null;\n        return rooms.filter((r) => !r || r.visible !== false || mine(r) || !!(inv && inv.some((e) => e.roomId === String(r._id) && (!e.made || e.made === r.createdAt))));\n      };\n",
    "\n        };\n        const inv = req && req._ptcgInvRooms;\n        return rooms.filter((r) => !r || r.visible !== false || mine(r) || !!(inv && inv.has(String(r._id))));\n      };\n"
   ],
   [
    "\n            .limit(100).sort({ updatedAt: -1 }).toArray();\n          // ⭐v2.40 看不到任何私密房的人用「只算公開房」的摘要 ⇒ 別人的私密房有動靜時，他照樣回 204，不必重送整份\n          //   沒有私密房時照原本的算法（簽章與 v1.53 逐字相同，test-sap154 R5）\n          const _pub = _rooms.filter((r) => !r || r.visible !== false), _parts = _pub.length === _rooms.length ? null : new Map(_rooms.map((r) => [r, _roomsListDigest([r])])), dg = _roomsListDigest(_rooms, _parts);\n          return { dg, pub: _parts ? _roomsListDigest(_pub, _parts) : dg, rooms: _rooms.map(_stripSeatEmails17) };\n        })();\n",
    "\n            .limit(100).sort({ updatedAt: -1 }).toArray();\n          return { dg: _roomsListDigest(_rooms), rooms: _rooms.map(_stripSeatEmails17) };\n        })();\n"
   ],
   [
    "\n          if (_auth.indexOf('Bearer ') !== 0) return next();\n          const { dg: _dgAll, pub: _dgPub, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight\n          const _seen = _roomsForReq(_out, req);\n          const _dg = _seen === _out || _seen.some((r) => r && r.visible === false) ? _dgAll : _dgPub;\n          if (_h && _h === _dg) return res.status(204).end();  // 內容沒變 → 零 body\n          return res.status(200).json({ rooms: _seen, combined: true, h: _dg });\n        } catch (_e) { return next(); }  // 任何錯誤 → fail-open 走核心端點\n",
    "\n          if (_auth.indexOf('Bearer ') !== 0) return next();\n          const { dg: _dg, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight\n          if (_h && _h === _dg) return res.status(204).end();  // 內容沒變 → 零 body\n          return res.status(200).json({ rooms: _roomsForReq(_out, req), combined: true, h: _dg });\n        } catch (_e) { return next(); }  // 任何錯誤 → fail-open 走核心端點\n"
   ],
   [
    "\n    }\n    /** ⭐v2.40 記限速：寫入那一刻就守住上限（同時湧進很多請求也不會超過）。 */\n    function _frRinvMark(k, t) {\n      _frRinvLast.delete(k);\n      while (_frRinvLast.size >= 5000) _frRinvLast.delete(_frRinvLast.keys().next().value);\n      _frRinvLast.set(k, t);\n    }\n    async function _frRinvUidByEmail(email) {\n",
    "\n    }\n    async function _frRinvUidByEmail(email) {\n"
   ],
   [
    "\n        if (now - lastMe < FR_RINV_GAP_MS) return res.status(429).json({ error: '邀請太快了，請稍候再試', code: 'friends-rinv-too-fast', friendsApi: 1 });\n        if (v2) _frRinvMark('u:' + me.email, now);   // 先佔住：連按兩下時第二發在這裡就擋掉（舊版維持成功才記）\n        const gen0 = _frRelGen;\n",
    "\n        if (now - lastMe < FR_RINV_GAP_MS) return res.status(429).json({ error: '邀請太快了，請稍候再試', code: 'friends-rinv-too-fast', friendsApi: 1 });\n        if (v2) _frRinvLast.set('u:' + me.email, now);   // 先佔住：連按兩下時第二發在這裡就擋掉（舊版維持成功才記）\n        const gen0 = _frRelGen;\n"
   ],
   [
    "\n        const muted = !cur || cur.status !== 'accepted';\n        const fakeOk = () => { const t = Date.now(); _frRinvMark('u:' + me.email, t); _frRinvMark('p:' + me.email + '|' + String(b.fid), t); return res.json(okBody(v2 ? { id: _frHash('x|' + now + '|' + Math.random()).slice(0, 16) } : null)); };\n        const other = cur ? (cur.a === me.email ? cur.b : cur.a) : ' ';   // 查無 ⇒ 不會等於任何座位的 email\n",
    "\n        const muted = !cur || cur.status !== 'accepted';\n        const fakeOk = () => { const t = Date.now(); _frRinvLast.set('u:' + me.email, t); _frRinvLast.set('p:' + me.email + '|' + String(b.fid), t); return res.json(okBody(v2 ? { id: _frHash('x|' + now + '|' + Math.random()).slice(0, 16) } : null)); };\n        const other = cur ? (cur.a === me.email ? cur.b : cur.a) : ' ';   // 查無 ⇒ 不會等於任何座位的 email\n"
   ],
   [
    "\n        _frRinv.set(key, list);\n        _frRinvMark('u:' + me.email, t);\n        _frRinvMark(pairKey, t);\n        res.json(okBody(v2 ? { id: entry.id } : null));\n",
    "\n        _frRinv.set(key, list);\n        _frRinvLast.set('u:' + me.email, t);\n        _frRinvLast.set(pairKey, t);\n        res.json(okBody(v2 ? { id: entry.id } : null));\n"
   ],
   [
    "\n    }\n    /** 新版網頁（ic=3，v6.776 起）不需要房號：按接受、伺服器核對過才給。更早的網頁沒有房號就整筆丟掉 ⇒ 照給。 */\n    function _frRinvPublic(list, noRoom) {\n      const t = Date.now();\n      return list.map((e) => ({ id: e.id, ...(noRoom ? null : { roomId: e.roomId }), from: e.from, ttl: Math.max(0, e.exp - t), kind: e.kind || 'duel', fid: e.fid || '', room: e.room || '', host: e.host || '' }));\n    }\n",
    "\n    }\n    /** 新版網頁（ic=2）不需要房號：按接受、伺服器核對過才給。舊版網頁要靠房號在列表裡找房間 ⇒ 照給。 */\n    function _frRinvPublic(list, cap2) {\n      const t = Date.now();\n      return list.map((e) => ({ id: e.id, ...(cap2 ? null : { roomId: e.roomId }), from: e.from, ttl: Math.max(0, e.exp - t), kind: e.kind || 'duel', fid: e.fid || '', room: e.room || '', host: e.host || '' }));\n    }\n"
   ],
   [
    "\n        if (!m || !_frRinvVisible(m[1], true, Date.now()).length) return next();\n        const noRoom = /(?:^|&)ic=3(?:&|$)/.test(url0.slice(qi + 1));\n        const json0 = res.json.bind(res);\n",
    "\n        if (!m || !_frRinvVisible(m[1], true, Date.now()).length) return next();\n        const json0 = res.json.bind(res);\n"
   ],
   [
    "\n            const list = id && !id.error && id.verified ? _frRinvVisible(m[1], true, Date.now()).filter((e) => e.uid === String(id.uid)) : [];\n            json0(list.length ? { ...body, inv: _frRinvPublic(list, noRoom) } : body);\n          }).catch(() => { try { json0(body); } catch (_e) { /* 已經回過了 */ } });\n",
    "\n            const list = id && !id.error && id.verified ? _frRinvVisible(m[1], true, Date.now()).filter((e) => e.uid === String(id.uid)) : [];\n            json0(list.length ? { ...body, inv: _frRinvPublic(list, true) } : body);\n          }).catch(() => { try { json0(body); } catch (_e) { /* 已經回過了 */ } });\n"
   ],
   [
    "\n        const parts = url0.slice(qi + 1).split('&');\n        let iv = '', st = '', hIdx = -1, cap2 = false, noRoom = false;\n        for (let i = 0; i < parts.length; i++) {\n",
    "\n        const parts = url0.slice(qi + 1).split('&');\n        let iv = '', st = '', hIdx = -1, cap2 = false;\n        for (let i = 0; i < parts.length; i++) {\n"
   ],
   [
    "\n          else if (kv === 'ic=2') cap2 = true;\n          else if (kv === 'ic=3') cap2 = noRoom = true;\n          else if (kv.indexOf('status=') === 0) st = decodeURIComponent(kv.slice(7));\n",
    "\n          else if (kv === 'ic=2') cap2 = true;\n          else if (kv.indexOf('status=') === 0) st = decodeURIComponent(kv.slice(7));\n"
   ],
   [
    "\n        }\n        // ⭐v2.40 房間過濾與 inv 用同一份「送出那一刻」的邀請\n        let snap = null;\n        const live = () => snap || (snap = _frRinvVisible(iv, cap2, Date.now()));\n        if (!cap2) req._ptcgInvRooms = live;\n        const json0 = res.json.bind(res);\n",
    "\n        }\n        if (!cap2) req._ptcgInvRooms = new Set(list.map((e) => e.roomId));\n        const json0 = res.json.bind(res);\n"
   ],
   [
    "\n          if (body && body.combined === true && typeof body.h === 'string') {\n            const cur = live();   // ⭐v2.39 查房間那一下被取消、解除的，不可以再送出去\n            if (cur.length) body = { ...body, h: body.h + '~' + cur.map((e) => e.id).join('.'), inv: _frRinvPublic(cur, noRoom) };\n          }\n",
    "\n          if (body && body.combined === true && typeof body.h === 'string') {\n            const cur = _frRinvVisible(iv, cap2, Date.now());   // ⭐v2.39 查房間那一下被取消、解除的，不可以再送出去\n            if (cur.length) body = { ...body, h: body.h + '~' + cur.map((e) => e.id).join('.'), inv: _frRinvPublic(cur, cap2) };\n          }\n"
   ]
  ]
 },
 "src/lib/friends/FriendInvitePref.svelte": {
  "marker": "\n  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';\n  let { uid = '', disabled = false, api }: { uid?: string; disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();\n  let on = $state(true), busy = $state(false), err = $state('');\n  $effect(() => { on = getNotifyFriendInvite(uid); err = ''; });   // ⭐v6.776 每個帳號各記各的\n  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(uid); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });\n  async function set(v: boolean) {\n    const u = uid;\n    on = v; busy = true; err = '';\n    const ok = await saveNotifyFriendInvite(v, api, u);\n    if (u === uid && !ok) { on = !v; err = '沒有存成功，請再試一次'; }\n    busy = false;\n",
  "pairs": [
   [
    "\n  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';\n  let { uid = '', disabled = false, api }: { uid?: string; disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();\n  let on = $state(true), busy = $state(false), err = $state('');\n  $effect(() => { on = getNotifyFriendInvite(uid); err = ''; });   // ⭐v6.776 每個帳號各記各的\n  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(uid); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });\n  async function set(v: boolean) {\n    const u = uid;\n    on = v; busy = true; err = '';\n    const ok = await saveNotifyFriendInvite(v, api, u);\n    if (u === uid && !ok) { on = !v; err = '沒有存成功，請再試一次'; }\n    busy = false;\n",
    "\n  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';\n  let { disabled = false, api }: { disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();\n  let on = $state(getNotifyFriendInvite()), busy = $state(false), err = $state('');\n  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });\n  async function set(v: boolean) {\n    on = v; busy = true; err = '';\n    if (!(await saveNotifyFriendInvite(v, api))) { on = !v; err = '沒有存成功，請再試一次'; }\n    busy = false;\n"
   ]
  ]
 },
 "src/lib/friends/RoomInviteFriends.svelte": {
  "marker": "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number } }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n",
  "pairs": [
   [
    "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number } }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n",
    "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n"
   ],
   [
    "\n   */\n  import { onMount, untrack } from 'svelte';\n  import { friendsCtxFromAuth } from './auth-ctx';\n",
    "\n   */\n  import { onMount } from 'svelte';\n  import { friendsCtxFromAuth } from './auth-ctx';\n"
   ],
   [
    "\n  let {\n    uid = '', battle = false, sent, now, duelBlocked = false, watchBlocked = false, onsend,\n  }: {\n    /** ⭐v6.776 目前登入的帳號：換了 ⇒ 名單清掉。 */\n    uid?: string;\n    /** 對戰中（設定視窗裡）：直接展開，只有邀請觀戰。 */\n",
    "\n  let {\n    battle = false, sent, now, duelBlocked = false, watchBlocked = false, onsend,\n  }: {\n    /** 對戰中（設定視窗裡）：直接展開，只有邀請觀戰。 */\n"
   ],
   [
    "\n  let seq = 0;\n  let shown = '';\n  $effect(() => { const u = uid; untrack(() => { if (shown && shown !== u) { seq++; loading = false; friends = []; errs = {}; loadErr = ''; if (open && u) void load(true); } shown = u; }); });\n  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });\n",
    "\n  let seq = 0;\n  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });\n"
   ]
  ]
 },
 "src/lib/friends/friend-go.ts": {
  "marker": "\n  made?: number;\n  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */\n  own?: { uid: string; made: number };\n  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */\n  fresh?: boolean;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n",
  "pairs": [
   [
    "\n  made?: number;\n  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */\n  own?: { uid: string; made: number };\n  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */\n  fresh?: boolean;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n",
    "\n  made?: number;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n"
   ],
   [
    "\n\nlet host: ((g: FriendGo) => boolean) | null = null, hostBlock: (() => string) | null = null;\n/** 對戰頁登記「可以原地處理」；回 false ⇒ 這一頁做不了，改用換頁。block：這一頁現在能不能離開（進場中、配對中、對戰中）⇒ 換頁前也要問。 */\nexport function setFriendGoHost(f: ((g: FriendGo) => boolean) | null, block: (() => string) | null = null): void { host = f; hostBlock = f ? block : null; }\n\n",
    "\n\nlet host: ((g: FriendGo) => boolean) | null = null;\n/** 對戰頁登記「可以原地處理」；回 false ⇒ 這一頁做不了，改用換頁。 */\nexport function setFriendGoHost(f: ((g: FriendGo) => boolean) | null): void { host = f; }\n\n"
   ],
   [
    "\n    if (g.act === 'duel' ? !/^[0-9a-f]{8,32}$/.test(String(g.fid)) : !/^[A-Za-z0-9_-]{3,80}$/.test(String(g.room))) return null;\n    if (g.own && (typeof g.own.uid !== 'string' || typeof g.own.made !== 'number')) return null;\n    return g;\n",
    "\n    if (g.act === 'duel' ? !/^[0-9a-f]{8,32}$/.test(String(g.fid)) : !/^[A-Za-z0-9_-]{3,80}$/.test(String(g.room))) return null;\n    return g;\n"
   ],
   [
    "\n  if (get(accountPage)?.navBlocked) return '你正在房間或對戰中，請先離開。';\n  const why = hostBlock?.();\n  if (why) return why;\n  return '';\n",
    "\n  if (get(accountPage)?.navBlocked) return '你正在房間或對戰中，請先離開。';\n  return '';\n"
   ]
  ]
 },
 "src/lib/friends/room-invite.ts": {
  "marker": "\nexport function roomInviteProbeQuery(): string {\n  return probeKey ? '&iv=' + probeKey + '&ic=3' : '';   // ic=2：看得懂觀戰邀請；ic=3：而且不需要房號（v6.774 帶 ic=2 但一定要房號）\n}\n",
  "pairs": [
   [
    "\nexport function roomInviteProbeQuery(): string {\n  return probeKey ? '&iv=' + probeKey + '&ic=3' : '';   // ic=2：看得懂觀戰邀請；ic=3：而且不需要房號（v6.774 帶 ic=2 但一定要房號）\n}\n",
    "\nexport function roomInviteProbeQuery(): string {\n  return probeKey ? '&iv=' + probeKey + '&ic=2' : '';   // ic=2：這個網頁看得懂觀戰邀請\n}\n"
   ],
   [
    "\n  rooms: ReadonlyArray<InviteRoomLike | null | undefined>,\n  dismissed: { has(id: string): boolean },\n  now: number,\n",
    "\n  rooms: ReadonlyArray<InviteRoomLike | null | undefined>,\n  dismissed: ReadonlySet<string>,\n  now: number,\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n  // ⭐⭐⭐v6.245 逾時判別與「失敗有狀態副作用」的放寬值\n  isOracleTimeout, oracleErrorStatus, ORACLE_SIDEEFFECT_TIMEOUT_MS,\n  // ⭐⭐⭐v6.246 「因為 body 大而放寬過預算」的逾時不吃重試額度（見下方 oracleTx）\n",
  "pairs": [
   [
    "\n  // ⭐⭐⭐v6.245 逾時判別與「失敗有狀態副作用」的放寬值\n  isOracleTimeout, oracleErrorStatus, ORACLE_SIDEEFFECT_TIMEOUT_MS,\n  // ⭐⭐⭐v6.246 「因為 body 大而放寬過預算」的逾時不吃重試額度（見下方 oracleTx）\n",
    "\n  // ⭐⭐⭐v6.245 逾時判別與「失敗有狀態副作用」的放寬值\n  isOracleTimeout, ORACLE_SIDEEFFECT_TIMEOUT_MS,\n  // ⭐⭐⭐v6.246 「因為 body 大而放寬過預算」的逾時不吃重試額度（見下方 oracleTx）\n"
   ],
   [
    "\n  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）\n  extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）；⭐v6.776 onMade：這次開的是哪一間、用哪個身分\n): Promise<string> {\n",
    "\n  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）\n  extra?: { autoMatch?: true }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）\n): Promise<string> {\n"
   ],
   [
    "\nasync function createRoomForUid(\n  uid: string, roomName: string, hostName: string, allowUndo: boolean, visible: boolean, extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void },\n): Promise<string> {\n",
    "\nasync function createRoomForUid(\n  uid: string, roomName: string, hostName: string, allowUndo: boolean, visible: boolean, extra?: { autoMatch?: true },\n): Promise<string> {\n"
   ],
   [
    "\n    const result = await oracleUpsertRoom(code, data, undefined, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid });\n    if ('ok' in result && result.room._version === 1) { extra?.onMade?.({ uid, made: Number(result.room.createdAt) || 0 }); return code; }\n    // hit existing room code → retry with new code\n",
    "\n    const result = await oracleUpsertRoom(code, data, undefined, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid });\n    if ('ok' in result && result.room._version === 1) return code;\n    // hit existing room code → retry with new code\n"
   ],
   [
    "\nexport interface SeatExpect { made?: number; by?: string }\n/** ⭐v6.776 這個座位是「哪個房間身分、在哪一間（建立時間）」坐下的 ⇒ 之後要把它還回去，只能動這一個。 */\nexport interface SeatOwn { uid: string; made: number }\n/** 指定座位進房的結果：own＝坐下的身分與房間；fresh＝這一次才坐下（不是本來就在裡面）。 */\nexport type SeatedRoom = Room & { own?: SeatOwn; fresh?: boolean };\n/** 純判準（守衛直接實跑）：指定了座位時，這一刻能不能坐。回空字串＝可以。 */\n",
    "\nexport interface SeatExpect { made?: number; by?: string }\n/** 純判準（守衛直接實跑）：指定了座位時，這一刻能不能坐。回空字串＝可以。 */\n"
   ],
   [
    "\n  if (cur.status === 'ended') return '此房對戰已結束';\n  if (mine >= 0 && (want === 'player') === (mine < 2)) return '';   // 本來就坐在要的位子 ⇒ 回去就好（不重寫、不換位）\n  if (mine >= 0 && mine < 2) return '你已經坐在這間房的對戰位';\n  // ⭐v6.776 在觀戰位、這次要坐對戰位 ⇒ 跟新進來的人用同一套核對（邀請人還在不在、配對房、開打了沒）\n  if (exp.by && seats[0]?.uid !== exp.by && seats[1]?.uid !== exp.by) return '邀請你的人已經離開房間';\n",
    "\n  if (cur.status === 'ended') return '此房對戰已結束';\n  if (mine >= 0) return (want === 'player') === (mine < 2) ? '' : (mine < 2 ? '你已經坐在這間房的對戰位' : cur.status !== 'lobby' ? '房間已經開始對戰' : seats[0]?.uid && seats[1]?.uid ? SEAT_FULL_MSG : '');\n  if (exp.by && seats[0]?.uid !== exp.by && seats[1]?.uid !== exp.by) return '邀請你的人已經離開房間';\n"
   ],
   [
    "\n/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */\nexport async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<SeatedRoom> {\n  const code = roomCode.toUpperCase().trim();\n",
    "\n/** ⭐v6.774 want：'player' 只坐對戰位（滿了就丟 SEAT_FULL_MSG，不自動變觀戰）；'watch' 只坐觀戰位；不給＝原本的規則。 */\nexport async function joinRoom(roomCode: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const code = roomCode.toUpperCase().trim();\n"
   ],
   [
    "\n\nasync function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<SeatedRoom> {\n  const room = await oracleGetRoom(code);\n",
    "\n\nasync function joinRoomForUid(uid: string, code: string, guestName: string, want?: 'player' | 'watch', exp?: SeatExpect): Promise<Room> {\n  const room = await oracleGetRoom(code);\n"
   ],
   [
    "\n\n  // ⭐v6.776 指定了座位、而且已經坐在那個位子（重試、換頁接手）⇒ 不再寫一次\n  if (want) {\n    const at = findMySeatIdx(data.seats ?? [], uid);\n    if (at >= 0 && (want === 'player') === (at < 2) && !seatIssue(data, uid, want, exp)) return { ...(data as Room), roomId: code, own: { uid, made: Number(data.createdAt) || 0 }, fresh: false };\n  }\n  const was = findMySeatIdx(data.seats ?? [], uid);   // 進來之前坐哪裡（逾時重做時第二輪會看到自己已經坐著，不能在交易裡判斷）\n  return await oracleTx(code, (cur) => {\n",
    "\n\n  return await oracleTx(code, (cur) => {\n"
   ],
   [
    "\n    // ⚠v6.245 進場＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒（慢網路不該被誤殺）。\n  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid }).then(updated => ({ ...updated, roomId: code, own: { uid, made: Number(updated.createdAt) || 0 }, fresh: findMySeatIdx(updated.seats ?? [], uid) !== was }));\n}\n\n/** ⭐v6.776 入座失敗是不是「連線問題」（可以再按一次）；房間沒了、滿了、關觀戰這些不是。 */\nexport function seatRetryable(err: unknown): boolean {\n  return isOracleTimeout(err) || err instanceof TypeError || (oracleErrorStatus(err) ?? 0) >= 500 || /max retries exhausted/.test(String((err as Error)?.message ?? ''));\n}\n/** ⭐v6.776 剛剛坐下、但不該進去了 ⇒ 只把「那一次坐下的那個座位」還回去：身分換了、同房號換了一間、對戰已經開始的對戰位，一律不動。 */\nexport async function undoSeat(roomCode: string, own: SeatOwn | undefined): Promise<boolean> {\n  if (!own?.uid || !own.made || oracleCurrentUid() !== own.uid) return false;\n  const KEEP = new Error('keep');\n  try {\n    await oracleTx(roomCode.toUpperCase(), (cur) => {\n      const seats = cur.seats ?? [];\n      const i = findMySeatIdx(seats, own.uid);\n      if (cur.createdAt !== own.made || i < 0 || (i < 2 && cur.status !== 'lobby')) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n    }, { expectedUid: own.uid });\n    return true;\n  } catch (err) { if (err !== KEEP) console.warn('[oracle undoSeat]', err); return false; }\n}\n/** ⭐v6.776 換頁之後接手剛才坐下的座位：只讀一次，不再寫。座位不在了、換了一間 ⇒ null。 */\nexport async function seatedRoom(roomCode: string, own: SeatOwn): Promise<{ room: Room; idx: number } | null> {\n  const code = roomCode.toUpperCase(), uid = await getMyUid();\n  const room = uid === own.uid ? await oracleGetRoom(code) : null;\n  if (!room || typeof room !== 'object') return null;\n  const data = room as unknown as RoomData, idx = findMySeatIdx(data.seats ?? [], uid);\n  return idx >= 0 && data.createdAt === own.made && data.status !== 'ended' ? { room: { ...data, roomId: code } as Room, idx } : null;\n}\n",
    "\n    // ⚠v6.245 進場＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒（慢網路不該被誤殺）。\n  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid }).then(updated => ({ ...updated, roomId: code }));\n}\n"
   ],
   [
    "\n/** ⭐v6.774 好友邀請沒有人接受：房裡只剩我一個人（對戰位、觀戰位都沒有別人）而且還沒開打，才把座位還回去。剛好有人進來 ⇒ 不動，回 false。 */\nexport async function closeRoomIfAlone(roomCode: string, own?: SeatOwn): Promise<boolean> {\n  const uid = oracleCurrentUid();\n  if (!uid || (own && own.uid !== uid)) return false;   // ⭐v6.776 own：只收當初開的那一間、那個身分\n  const KEEP = new Error('keep');\n",
    "\n/** ⭐v6.774 好友邀請沒有人接受：房裡只剩我一個人（對戰位、觀戰位都沒有別人）而且還沒開打，才把座位還回去。剛好有人進來 ⇒ 不動，回 false。 */\nexport async function closeRoomIfAlone(roomCode: string): Promise<boolean> {\n  const uid = oracleCurrentUid();\n  if (!uid) return false;\n  const KEEP = new Error('keep');\n"
   ],
   [
    "\n      const i = findMySeatIdx(seats, uid);\n      if ((own && cur.createdAt !== own.made) || cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n",
    "\n      const i = findMySeatIdx(seats, uid);\n      if (cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "\n  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）\n  extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）\n): Promise<string> {\n",
  "pairs": [
   [
    "\n  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）\n  extra?: { autoMatch?: true; onMade?: (own: SeatOwn) => void }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）\n): Promise<string> {\n",
    "\n  visible: boolean = true,     // v5.003 私密房旗標（false = 不在大廳顯示）\n  extra?: { autoMatch?: true }, // ⭐v6.645 自動配對開的房（等待中不在大廳顯示，開打後照常可觀戰）\n): Promise<string> {\n"
   ],
   [
    "\n  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳\n  _exp?: { made?: number; by?: string },\n): Promise<Room & { own?: SeatOwn; fresh?: boolean }> {\n  const uid = auth.currentUser?.uid;\n",
    "\n  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳\n): Promise<Room> {\n  const uid = auth.currentUser?.uid;\n"
   ],
   [
    "\nexport const FRIEND_SEAT_OK = false;\nexport async function closeRoomIfAlone(_roomCode: string, _own?: SeatOwn): Promise<boolean> { return false; }\n/** ⭐v6.776（與 room-oracle.ts 同名，型別用）：這個後端沒有好友進房。 */\nexport interface SeatOwn { uid: string; made: number }\nexport function seatRetryable(_err: unknown): boolean { return false; }\nexport async function undoSeat(_roomCode: string, _own: SeatOwn | undefined): Promise<boolean> { return false; }\nexport async function seatedRoom(_roomCode: string, _own: SeatOwn): Promise<{ room: Room; idx: number } | null> { return null; }\n\n",
    "\nexport const FRIEND_SEAT_OK = false;\nexport async function closeRoomIfAlone(_roomCode: string): Promise<boolean> { return false; }\n\n"
   ]
  ]
 },
 "src/lib/load-rescue.ts": {
  "marker": "\n\n/** 一次修復最多重抓幾個檔（現在整站約 125 個；從壞掉的那一檔開始找，通常只會用到幾十個）。 */\nexport const REPAIR_MAX = 160;\nlet repairing = false;\n/** 正在修 ⇒ 版面那邊的「自動重新整理」先不要動（會打斷）。 */\nexport function repairBusy(): boolean { return repairing; }\n\ninterface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]> }\nasync function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }\n\n/**\n * ⭐v6.776 逐檔修（sol 複審 P2-5）：從壞掉的那一檔開始，連同它引用到的檔案，一個一個繞過快取重抓；抓到好的才蓋掉存著的那一份。\n *   ・任何一檔抓不到 ⇒ 馬上停手、回 'failed'：存著的東西一個都沒少，主機出狀況時全站玩家也只會各多問兩三次，不會一起重抓整站。\n *   ・壞掉的那一檔在主機上已經沒有了，而且最新的首頁也不再用它 ⇒ 'newer'（網站更新過，要整個換成新版）。\n *   ・全部抓到 ⇒ 'fixed'，重新整理就好，不必清快取。\n *   網址帶 _r 的請求 Service Worker 不經手（見 service-worker.ts），所以拿到的一定是主機上的。\n */\nexport async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {\n  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores } = d;\n  if (repairing) return 'failed';\n  repairing = true;\n  try {\n    const end = now() + total, seen = new Set<string>(), kept = await stores().catch(() => [] as Cache[]);\n    /** 抓一份；時間到就中斷那個請求。回 null＝抓不到、404＝主機上沒有。 */\n    const get = async (u: string, html = false): Promise<string | 404 | null> => {\n      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));\n      try {\n        const r = await f(u, { cache: 'reload', signal: c.signal });\n        if (r.status === 404) return 404;\n        if (!r.ok || (!html && !/javascript|css/.test(r.headers.get('content-type') ?? ''))) return null;\n        return await r.text();\n      } catch { return null; } finally { clearTimeout(t); }\n    };\n    /** 重抓一個程式檔。壞檔可能同時存在兩個地方：Service Worker 的、瀏覽器自己的（認原網址）⇒ 兩邊都要換掉，只換一邊重新整理後還是壞的（審查實測）。\n     *  Service Worker 有存 ⇒ 先繞過它抓到好的，才拿掉它那一份、用原網址再抓一次（瀏覽器自己的才會更新），最後放回去；第二次抓不到就放第一次的，不會少一份。 */\n    const grab = async (u: string): Promise<string | 404 | null> => {\n      const own: Cache[] = [];\n      for (const c of kept) if (await c.match(u).catch(() => undefined)) own.push(c);\n      let t = await get(own.length ? u + '?_r=1' : u);\n      if (typeof t === 'string' && own.length) {\n        for (const c of own) await c.delete(u).catch(() => false);\n        const again = await get(u);\n        if (typeof again === 'string') t = again;\n      }\n      if (typeof t === 'string') for (const c of own) await c.put(u, new Response(t, { headers: { 'content-type': u.endsWith('.css') ? 'text/css' : 'text/javascript' } })).catch(() => { /* 空間不足：存著的還是舊的那份 */ });\n      return t;\n    };\n    const home = await get(page + '?_r=' + now(), true);   // 不重複的參數：不然會拿到存著的舊首頁，誤以為主機正常\n    if (typeof home !== 'string') return 'failed';\n    // HTML 裡的寫法是 \"./_app/immutable/…\" 或 href=\"/_app/…\"\n    const list = [...new Set([...home.matchAll(/[\\w./-]*_app\\/immutable\\/[\\w./-]+\\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];\n    if (!list.some((u) => u.includes('/entry/'))) return 'failed';   // 不是我們的首頁（例：免費 Wi-Fi 的登入頁）\n    const name = /^L ((?:nodes|chunks|entry|assets)\\/[\\w.-]+)$/.exec(code)?.[1];\n    let wave = list;\n    if (name) {\n      const u = new URL('_app/immutable/' + name, page).href, t = await grab(u);\n      seen.add(u);\n      if (t === null) return 'failed';\n      if (t === 404) {\n        const refs = new Set<string>();\n        for (const e of list.filter((x) => x.includes('/entry/') && x.endsWith('.js'))) { const b = await get(e + '?_r=1'); if (typeof b !== 'string') return 'failed'; refs.add(e); referencedAssets(b, e).forEach((x) => refs.add(x)); }\n        return refs.has(u) ? 'failed' : 'newer';   // 新首頁還在用它卻抓不到 ⇒ 主機缺檔，換新版也沒用\n      }\n      wave = referencedAssets(t, u);\n    }\n    while (wave.length) {\n      const next = new Set<string>();\n      for (let i = 0; i < wave.length;) {\n        if (now() >= end) return 'failed';\n        const room = REPAIR_MAX - seen.size;\n        if (room <= 0) return 'fixed';   // 到上限了：抓過的都是好的\n        const part: string[] = [];\n        while (i < wave.length && part.length < Math.min(6, room)) { const u = wave[i++]; if (!seen.has(u)) { seen.add(u); part.push(u); } }\n        const got = await Promise.all(part.map(grab));\n        if (got.some((t) => typeof t !== 'string')) return 'failed';\n        got.forEach((t, k) => { if (part[k].endsWith('.js')) referencedAssets(t as string, part[k]).forEach((x) => next.add(x)); });\n      }\n      wave = [...next].filter((u) => !seen.has(u));\n    }\n    return 'fixed';\n  } finally { repairing = false; }\n}\n\n/** 版面原本那一次「抓不到程式檔就重新整理」可以做嗎：15 秒內不重複；正在修、剛修過、或瀏覽器記不住時間 ⇒ 不做（否則會一直重新整理）。 */\nexport function mayChunkReload(now = Date.now()): boolean {\n  if (repairing) return false;\n  try {\n    if (now - Number(sessionStorage.getItem(KEY) || 0) < GAP_MS || now - Number(sessionStorage.getItem('ptcg_chunk_reload_ts') || 0) < 15000) return false;\n    sessionStorage.setItem('ptcg_chunk_reload_ts', String(now));\n    return sessionStorage.getItem('ptcg_chunk_reload_ts') === String(now);\n  } catch { return false; }\n}\n\n",
  "pairs": [
   [
    "\n\n/** 一次修復最多重抓幾個檔（現在整站約 125 個；從壞掉的那一檔開始找，通常只會用到幾十個）。 */\nexport const REPAIR_MAX = 160;\nlet repairing = false;\n/** 正在修 ⇒ 版面那邊的「自動重新整理」先不要動（會打斷）。 */\nexport function repairBusy(): boolean { return repairing; }\n\ninterface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]> }\nasync function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }\n\n/**\n * ⭐v6.776 逐檔修（sol 複審 P2-5）：從壞掉的那一檔開始，連同它引用到的檔案，一個一個繞過快取重抓；抓到好的才蓋掉存著的那一份。\n *   ・任何一檔抓不到 ⇒ 馬上停手、回 'failed'：存著的東西一個都沒少，主機出狀況時全站玩家也只會各多問兩三次，不會一起重抓整站。\n *   ・壞掉的那一檔在主機上已經沒有了，而且最新的首頁也不再用它 ⇒ 'newer'（網站更新過，要整個換成新版）。\n *   ・全部抓到 ⇒ 'fixed'，重新整理就好，不必清快取。\n *   網址帶 _r 的請求 Service Worker 不經手（見 service-worker.ts），所以拿到的一定是主機上的。\n */\nexport async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {\n  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores } = d;\n  if (repairing) return 'failed';\n  repairing = true;\n  try {\n    const end = now() + total, seen = new Set<string>(), kept = await stores().catch(() => [] as Cache[]);\n    /** 抓一份；時間到就中斷那個請求。回 null＝抓不到、404＝主機上沒有。 */\n    const get = async (u: string, html = false): Promise<string | 404 | null> => {\n      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));\n      try {\n        const r = await f(u, { cache: 'reload', signal: c.signal });\n        if (r.status === 404) return 404;\n        if (!r.ok || (!html && !/javascript|css/.test(r.headers.get('content-type') ?? ''))) return null;\n        return await r.text();\n      } catch { return null; } finally { clearTimeout(t); }\n    };\n    /** 重抓一個程式檔。壞檔可能同時存在兩個地方：Service Worker 的、瀏覽器自己的（認原網址）⇒ 兩邊都要換掉，只換一邊重新整理後還是壞的（審查實測）。\n     *  Service Worker 有存 ⇒ 先繞過它抓到好的，才拿掉它那一份、用原網址再抓一次（瀏覽器自己的才會更新），最後放回去；第二次抓不到就放第一次的，不會少一份。 */\n    const grab = async (u: string): Promise<string | 404 | null> => {\n      const own: Cache[] = [];\n      for (const c of kept) if (await c.match(u).catch(() => undefined)) own.push(c);\n      let t = await get(own.length ? u + '?_r=1' : u);\n      if (typeof t === 'string' && own.length) {\n        for (const c of own) await c.delete(u).catch(() => false);\n        const again = await get(u);\n        if (typeof again === 'string') t = again;\n      }\n      if (typeof t === 'string') for (const c of own) await c.put(u, new Response(t, { headers: { 'content-type': u.endsWith('.css') ? 'text/css' : 'text/javascript' } })).catch(() => { /* 空間不足：存著的還是舊的那份 */ });\n      return t;\n    };\n    const home = await get(page + '?_r=' + now(), true);   // 不重複的參數：不然會拿到存著的舊首頁，誤以為主機正常\n    if (typeof home !== 'string') return 'failed';\n    // HTML 裡的寫法是 \"./_app/immutable/…\" 或 href=\"/_app/…\"\n    const list = [...new Set([...home.matchAll(/[\\w./-]*_app\\/immutable\\/[\\w./-]+\\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];\n    if (!list.some((u) => u.includes('/entry/'))) return 'failed';   // 不是我們的首頁（例：免費 Wi-Fi 的登入頁）\n    const name = /^L ((?:nodes|chunks|entry|assets)\\/[\\w.-]+)$/.exec(code)?.[1];\n    let wave = list;\n    if (name) {\n      const u = new URL('_app/immutable/' + name, page).href, t = await grab(u);\n      seen.add(u);\n      if (t === null) return 'failed';\n      if (t === 404) {\n        const refs = new Set<string>();\n        for (const e of list.filter((x) => x.includes('/entry/') && x.endsWith('.js'))) { const b = await get(e + '?_r=1'); if (typeof b !== 'string') return 'failed'; refs.add(e); referencedAssets(b, e).forEach((x) => refs.add(x)); }\n        return refs.has(u) ? 'failed' : 'newer';   // 新首頁還在用它卻抓不到 ⇒ 主機缺檔，換新版也沒用\n      }\n      wave = referencedAssets(t, u);\n    }\n    while (wave.length) {\n      const next = new Set<string>();\n      for (let i = 0; i < wave.length;) {\n        if (now() >= end) return 'failed';\n        const room = REPAIR_MAX - seen.size;\n        if (room <= 0) return 'fixed';   // 到上限了：抓過的都是好的\n        const part: string[] = [];\n        while (i < wave.length && part.length < Math.min(6, room)) { const u = wave[i++]; if (!seen.has(u)) { seen.add(u); part.push(u); } }\n        const got = await Promise.all(part.map(grab));\n        if (got.some((t) => typeof t !== 'string')) return 'failed';\n        got.forEach((t, k) => { if (part[k].endsWith('.js')) referencedAssets(t as string, part[k]).forEach((x) => next.add(x)); });\n      }\n      wave = [...next].filter((u) => !seen.has(u));\n    }\n    return 'fixed';\n  } finally { repairing = false; }\n}\n\n/** 版面原本那一次「抓不到程式檔就重新整理」可以做嗎：15 秒內不重複；正在修、剛修過、或瀏覽器記不住時間 ⇒ 不做（否則會一直重新整理）。 */\nexport function mayChunkReload(now = Date.now()): boolean {\n  if (repairing) return false;\n  try {\n    if (now - Number(sessionStorage.getItem(KEY) || 0) < GAP_MS || now - Number(sessionStorage.getItem('ptcg_chunk_reload_ts') || 0) < 15000) return false;\n    sessionStorage.setItem('ptcg_chunk_reload_ts', String(now));\n    return sessionStorage.getItem('ptcg_chunk_reload_ts') === String(now);\n  } catch { return false; }\n}\n\n",
    "\n\n/** 一發最多等 ms；時間到就放棄（網路卡住時不會一直鎖著按鈕）。 */\nasync function within<T>(p: Promise<T>, ms: number): Promise<T> {\n  let t: ReturnType<typeof setTimeout> | undefined;\n  try { return await Promise.race([p, new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]); } finally { clearTimeout(t); }\n}\n/**\n * 從最新的首頁 HTML 開始，把用得到的程式檔全部繞過快取重抓一次。最多 120 個檔、約 20 秒。\n *   首頁都抓不到（沒網路、主機掛了）⇒ 丟錯，什麼都不清。\n *   clear：抓到首頁之後先清掉 Service Worker 的快取 —— 它對程式檔是「有存就直接給」，不清的話重抓拿到的還是同一份壞檔（審查實測）。\n */\nexport async function refetchAssets(page: string, f: typeof fetch = fetch, clear: () => Promise<unknown> = clearSwCaches, now: () => number = Date.now, each = 8000): Promise<number> {\n  const end = now() + 20_000, seen = new Set<string>(), opt = { cache: 'reload' as const };\n  let ok = 0;\n  // 加一個不會重複的參數：Service Worker 存著首頁，不加的話主機掛了也會拿到舊的那一份，誤以為主機正常（審查實測）\n  const home = new URL(page); home.searchParams.set('_r', String(Date.now()));\n  const html = await within((async () => { const r0 = await f(home.href, opt); if (!r0.ok) throw new Error('HTTP ' + r0.status); return r0.text(); })(), each);\n  await within(Promise.resolve(clear()), 2500).catch(() => { /* 清不掉也照樣重抓 */ });\n  // HTML 裡的寫法是 \"./_app/immutable/…\" 或 href=\"/_app/…\"\n  let wave = [...new Set([...html.matchAll(/[\\w./-]*_app\\/immutable\\/[\\w./-]+\\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];\n  while (wave.length && seen.size < 120 && now() < end) {\n    const next: string[] = [];\n    for (let i = 0; i < wave.length && seen.size < 120 && now() < end; i += 6) {\n      const part = wave.slice(i, i + 6).filter((u) => !seen.has(u));\n      part.forEach((u) => seen.add(u));\n      await Promise.all(part.map(async (u) => {\n        try { const t = await within((async () => { const r = await f(u, opt); return r.ok ? r.text() : null; })(), each); if (t === null) return; ok++; if (u.endsWith('.js')) next.push(...referencedAssets(t, u)); } catch { /* 這一檔抓不到就算了 */ }\n      }));\n    }\n    wave = [...new Set(next)].filter((u) => !seen.has(u));\n  }\n  return ok;\n}\n\nasync function clearSwCaches(): Promise<void> { if (typeof caches !== 'undefined') await Promise.all((await caches.keys()).map((n) => caches.delete(n))); }\n\n"
   ],
   [
    "\n}\n/** 修完（成敗都算）才記：太早記，被重新整理打斷就等於沒救過。記不下來 ⇒ 回 false，不自動重新整理。 */\nexport function markRescued(now = Date.now()): boolean {\n",
    "\n}\n/** 重抓完、要重新整理之前才記（＋layout 原本那一次自動重新整理可能會打斷重抓；太早記就等於沒救過）。記不下來 ⇒ 回 false，不自動重新整理。 */\nexport function markRescued(now = Date.now()): boolean {\n"
   ]
  ]
 },
 "src/lib/notify.ts": {
  "marker": "\nexport const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';\nlet notifyUid = '';\n/** ⭐v6.776 目前登入的帳號（對戰頁設定）：好友邀請開關每個帳號各存一份，換帳號不會看到上一個人的設定。 */\nexport function setNotifyUid(uid: string): void { notifyUid = uid; }\nexport function getNotifyFriendInvite(uid = notifyUid): boolean { return readKey(KEY_FRIEND_INVITE + ':' + uid) !== '0'; }\nfunction keepFriendInvite(on: boolean, uid: string): void { if (uid && hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE + ':' + uid, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }\nexport async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>, uid = notifyUid): Promise<boolean> {\n  try {\n",
  "pairs": [
   [
    "\nexport const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';\nlet notifyUid = '';\n/** ⭐v6.776 目前登入的帳號（對戰頁設定）：好友邀請開關每個帳號各存一份，換帳號不會看到上一個人的設定。 */\nexport function setNotifyUid(uid: string): void { notifyUid = uid; }\nexport function getNotifyFriendInvite(uid = notifyUid): boolean { return readKey(KEY_FRIEND_INVITE + ':' + uid) !== '0'; }\nfunction keepFriendInvite(on: boolean, uid: string): void { if (uid && hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE + ':' + uid, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }\nexport async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>, uid = notifyUid): Promise<boolean> {\n  try {\n",
    "\nexport const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';\nexport function getNotifyFriendInvite(): boolean { return readKey(KEY_FRIEND_INVITE) !== '0'; }\nfunction keepFriendInvite(on: boolean): void { if (hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }\nexport async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean> {\n  try {\n"
   ],
   [
    "\n    if (r?.prefs?.friendInvite !== on) return false;   // 舊伺服器不認得這個欄位\n    keepFriendInvite(on, uid); return true;\n  } catch { return false; }\n",
    "\n    if (r?.prefs?.friendInvite !== on) return false;   // 舊伺服器不認得這個欄位\n    keepFriendInvite(on); return true;\n  } catch { return false; }\n"
   ],
   [
    "\nexport async function syncNotifyCommunity(api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean | null> {\n  const local = readKey(KEY_COMMUNITY), who = notifyUid;   // 送出時是誰就記在誰的名下\n  try {\n",
    "\nexport async function syncNotifyCommunity(api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean | null> {\n  const local = readKey(KEY_COMMUNITY);\n  try {\n"
   ],
   [
    "\n    if (!srv || srv.prefsApi !== 1) return null;\n    if (typeof srv.friendInvite === 'boolean') keepFriendInvite(srv.friendInvite, who);\n    if (srv.known === true && typeof srv.notifyCommunity === 'boolean') {\n",
    "\n    if (!srv || srv.prefsApi !== 1) return null;\n    if (typeof srv.friendInvite === 'boolean') keepFriendInvite(srv.friendInvite);\n    if (srv.known === true && typeof srv.notifyCommunity === 'boolean') {\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.776';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.776';\n",
    "\n */\nexport const VERSION = '6.775';\n"
   ]
  ]
 },
 "src/routes/+error.svelte": {
  "marker": "<script lang=\"ts\">\n  /** ⭐v6.775 錯誤畫面：頁面程式載入失敗 ⇒ 自動逐檔重抓一次；真的修好才重新整理；救不回來 ⇒ 留按鈕與代碼，什麼都不清。 */\n  import { onMount } from 'svelte';\n",
  "pairs": [
   [
    "<script lang=\"ts\">\n  /** ⭐v6.775 錯誤畫面：頁面程式載入失敗 ⇒ 自動逐檔重抓一次；真的修好才重新整理；救不回來 ⇒ 留按鈕與代碼，什麼都不清。 */\n  import { onMount } from 'svelte';\n",
    "<script lang=\"ts\">\n  /** ⭐v6.775 錯誤畫面：頁面程式載入失敗 ⇒ 自動重抓一次再重新整理；救不回來 ⇒ 留按鈕與代碼。 */\n  import { onMount } from 'svelte';\n"
   ],
   [
    "\n  import { base } from '$app/paths';\n  import { lastLoadError, markRescued, mayAutoRescue, repairAssets } from '$lib/load-rescue';\n  import { hardRefreshNow } from '$lib/hard-refresh';\n",
    "\n  import { base } from '$app/paths';\n  import { lastLoadError, markRescued, mayAutoRescue, refetchAssets } from '$lib/load-rescue';\n  import { hardRefreshNow } from '$lib/hard-refresh';\n"
   ],
   [
    "\n    busy = true;\n    const r = await repairAssets(new URL(base + '/', location.href).href).catch(() => 'failed' as const);\n    if ((!markRescued() || r === 'failed') && auto) { busy = false; return; }   // 沒修好、或記不住已經修過 ⇒ 不自動重新整理\n    if (r === 'newer') await hardRefreshNow(); else location.reload();\n    setTimeout(() => { busy = false; }, 6000);   // 沒有換頁成功 ⇒ 按鈕要能再按\n",
    "\n    busy = true;\n    let got = true;\n    try { await refetchAssets(new URL(base + '/', location.href).href); } catch { got = false; }   // 連首頁都抓不到 ⇒ 快取都留著\n    if (!markRescued() && auto) { busy = false; return; }\n    if (got) await hardRefreshNow(); else if (!auto) location.reload();\n    setTimeout(() => { busy = false; }, 6000);   // 沒有換頁成功 ⇒ 按鈕要能再按\n"
   ]
  ]
 },
 "src/routes/+layout.svelte": {
  "marker": "\n  import { isChunkLoadError } from '$lib/sw-policy';\n  import { mayChunkReload } from '$lib/load-rescue';\n  import { afterNavigate, beforeNavigate } from '$app/navigation';\n",
  "pairs": [
   [
    "\n  import { isChunkLoadError } from '$lib/sw-policy';\n  import { mayChunkReload } from '$lib/load-rescue';\n  import { afterNavigate, beforeNavigate } from '$app/navigation';\n",
    "\n  import { isChunkLoadError } from '$lib/sw-policy';\n  import { afterNavigate, beforeNavigate } from '$app/navigation';\n"
   ],
   [
    "\n      const tryChunkReload = (msg: string) => {\n        if (!isChunkLoadError(msg) || !navigator.onLine || !mayChunkReload()) return;   // ⭐v6.776 跟錯誤畫面的自動修復共用同一份判準\n        location.reload();\n",
    "\n      const tryChunkReload = (msg: string) => {\n        if (!isChunkLoadError(msg) || !navigator.onLine) return;\n        let last = 0;\n        try { last = Number(sessionStorage.getItem('ptcg_chunk_reload_ts') || '0'); } catch { /* ignore */ }\n        if (Date.now() - last < 15000) return;\n        try { sessionStorage.setItem('ptcg_chunk_reload_ts', String(Date.now())); } catch { /* ignore */ }\n        location.reload();\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, inviteTicket, ROOM_INVITE_MAX_TTL_MS, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n",
  "pairs": [
   [
    "\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, inviteTicket, ROOM_INVITE_MAX_TTL_MS, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n",
    "\n  import RoomInvitePrompt from '$lib/friends/RoomInvitePrompt.svelte';\n  import { setRoomInviteProbe, subscribeRoomInvites, pickRoomInvite, ingestEventInvites, inviteTicket, type RoomInvite } from '$lib/friends/room-invite';   // ⭐ v6.296 大廳第二個分頁「👥 好友名單」；與 /friends 頁**共用同一份**（不要兩份漂移）\n  import LobbyUnify from '$lib/LobbyUnify.svelte';   // ⭐v6.505 全站版面統一：大廳頁首與模式卡片（只有樣式，牌桌不受影響）\n"
   ],
   [
    "\n    hostPresence,  // v5.393 大廳房主在線狀態\n    closeRoomIfAlone, SEAT_FULL_MSG, FRIEND_SEAT_OK, seatRetryable, undoSeat, seatedRoom, type SeatOwn,   // ⭐v6.774 好友邀請\n    releaseLobbySeat, LOBBY_HOST_AWAY_MS,  // v6.525 開新房釋放自己沒在用的舊房\n",
    "\n    hostPresence,  // v5.393 大廳房主在線狀態\n    closeRoomIfAlone, SEAT_FULL_MSG, FRIEND_SEAT_OK,   // ⭐v6.774 好友邀請\n    releaseLobbySeat, LOBBY_HOST_AWAY_MS,  // v6.525 開新房釋放自己沒在用的舊房\n"
   ],
   [
    "\n           subscribePush, unsubscribePush, getNotifyDiagnostics, hasPrompted,\n           describePushStage, getNotifyCommunity, saveNotifyCommunity, setNotifyUid } from '$lib/notify';\n  // ⭐v6.185 「輪到我需要操作」的需求計算（純函式、有單元測試）\n",
    "\n           subscribePush, unsubscribePush, getNotifyDiagnostics, hasPrompted,\n           describePushStage, getNotifyCommunity, saveNotifyCommunity } from '$lib/notify';\n  // ⭐v6.185 「輪到我需要操作」的需求計算（純函式、有單元測試）\n"
   ],
   [
    "\n        const poll = async () => {\n          const _u0 = firebaseUser?.uid;\n          try {\n",
    "\n        const poll = async () => {\n          try {\n"
   ],
   [
    "\n            const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n            ingestEventInvites(r?.inv, _ivt);\n            if (isTournament || firebaseUser?.uid !== _u0) return;   // ⭐v6.776 等待期間換了帳號或到錦標賽頁 ⇒ 這一份是舊的\n            friendEvSeen = true;\n            tAlertEvent = r?.event ?? null;\n",
    "\n            const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n            ingestEventInvites(r?.inv, _ivt); friendEvSeen = true;\n            tAlertEvent = r?.event ?? null;\n"
   ],
   [
    "\n  let inviteRooms = $state.raw<Room[]>([]);\n  /** 按過「先不要」或已經處理的（編號 → 可以忘掉的時間；邀請最多 3 分鐘，過了就清）。 */\n  let inviteDismissed = $state.raw<Map<string, number>>(new Map());\n  /** 伺服器發的收件碼（GET /api/player-profile/me 回應；那一發登入時本來就有）。 */\n",
    "\n  let inviteRooms = $state.raw<Room[]>([]);\n  let inviteDismissed = $state.raw<Set<string>>(new Set());\n  /** 伺服器發的收件碼（GET /api/player-profile/me 回應；那一發登入時本來就有）。 */\n"
   ],
   [
    "\n    const u = firebaseUser;\n    const on = FRIEND_SEAT_OK && !!u && !u.isAnonymous;   // ⭐v6.774 錦標賽頁、看回放也收得到（走 /event）；⭐v6.776 這個後端不支援指定座位 ⇒ 根本不收\n    setNotifyUid(u && !u.isAnonymous ? u.uid : '');\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n",
    "\n    const u = firebaseUser;\n    const on = !!u && !u.isAnonymous;   // ⭐v6.774 錦標賽頁、看回放也收得到（走 /event）\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n"
   ],
   [
    "\n  /** ⭐v6.775 按了接受但回應沒回來的那一筆：伺服器可能已經核准、清單裡不會再有 ⇒ 期限內留著，再按一次會拿到同一個結果。 */\n  let inviteKept: (RoomInvite & { seat?: { code: string; own: SeatOwn } }) | null = null;\n  $effect(() => subscribeRoomInvites((l) => { inviteForget(); const k = inviteKept; roomInvites = k && k.expAt > Date.now() && !l.some((x) => x.id === k.id) ? [...l, k] : l; }));\n  // inviteRooms 每次大廳列表更新（前景 2 秒）都會換一份 ⇒ 過期判斷跟著重算，不需要另外的計時器\n",
    "\n  /** ⭐v6.775 按了接受但回應沒回來的那一筆：伺服器可能已經核准、清單裡不會再有 ⇒ 期限內留著，再按一次會拿到同一個結果。 */\n  let inviteKept: RoomInvite | null = null;\n  $effect(() => subscribeRoomInvites((l) => { const k = inviteKept; roomInvites = k && k.expAt > Date.now() && !l.some((x) => x.id === k.id) ? [...l, k] : l; }));\n  // inviteRooms 每次大廳列表更新（前景 2 秒）都會換一份 ⇒ 過期判斷跟著重算，不需要另外的計時器\n"
   ],
   [
    "\n  const inviteHere = $derived(\n    FRIEND_SEAT_OK && !tAlertReady && !tCheckinPop && !tVerModalEventId && !casualVerModalKey && !onlineLoading\n    && (cmView?.state ?? 'idle') === 'idle' && !cmRoomOverlay && !rkHandoffWait && !cmBusy && !hubBusy($matchView) && !friendTournReady()\n",
    "\n  const inviteHere = $derived(\n    !tAlertReady && !tCheckinPop && !tVerModalEventId && !casualVerModalKey && !onlineLoading\n    && (cmView?.state ?? 'idle') === 'idle' && !cmRoomOverlay && !rkHandoffWait && !cmBusy && !hubBusy($matchView) && !friendTournReady()\n"
   ],
   [
    "\n  function dismissRoomInvite(id: string, tell = true) {\n    inviteDismissed = new Map([...inviteDismissed, [id, Date.now() + ROOM_INVITE_MAX_TTL_MS]]);\n    if (tell) try { inviteChannel?.postMessage(id); } catch { /* 只影響同一台電腦的其他分頁 */ }\n  }\n  /** ⭐v6.776 跟著收件更新清掉過期的「先不要」（不另外開計時器）。 */\n  function inviteForget() { const t = Date.now(), m = untrack(() => inviteDismissed); if ([...m.values()].some((x) => x <= t)) inviteDismissed = new Map([...m].filter((x) => x[1] > t)); }\n  /** ⭐v6.776 已經核准、但還沒坐成（連線問題、剛好在忙）⇒ 那一筆留著，再按一次會接著做。 */\n  function inviteKeep(k: NonNullable<typeof inviteKept>) {\n    inviteKept = k;\n    inviteDismissed = new Map([...inviteDismissed].filter((x) => x[0] !== k.id));\n    if (!roomInvites.some((x) => x.id === k.id)) roomInvites = [...roomInvites, k];\n  }\n  /** 按「先不要」：留著的那一筆如果其實已經坐下了，把座位還回去。 */\n  function inviteDecline(id: string) {\n    const k = inviteKept?.id === id ? inviteKept : null;\n    dismissRoomInvite(id);\n    if (!k) return;\n    inviteKept = null; roomInvites = roomInvites.filter((x) => x.id !== id);\n    if (k.seat) void undoSeat(k.seat.code, k.seat.own);\n  }\n",
    "\n  function dismissRoomInvite(id: string, tell = true) {\n    inviteDismissed = new Set([...inviteDismissed, id]);\n    if (tell) try { inviteChannel?.postMessage(id); } catch { /* 只影響同一台電腦的其他分頁 */ }\n  }\n"
   ],
   [
    "\n      // ⭐v6.775 過期的自己清掉 ⇒ 清單空了，這個計時器就停\n      if (roomInvites.some((x) => x.expAt <= friendNow)) { roomInvites = roomInvites.filter((x) => x.expAt > friendNow); inviteForget(); }\n    }, 1000);\n",
    "\n      // ⭐v6.775 過期的自己清掉 ⇒ 清單空了，這個計時器就停\n      if (roomInvites.some((x) => x.expAt <= friendNow)) { roomInvites = roomInvites.filter((x) => x.expAt > friendNow); inviteDismissed = new Set([...inviteDismissed].filter((id) => roomInvites.some((x) => x.id === id))); }\n    }, 1000);\n"
   ],
   [
    "\n  }\n  setFriendGoHost(friendGoHere, friendBlocked);\n  onDestroy(() => setFriendGoHost(null));\n",
    "\n  }\n  setFriendGoHost(friendGoHere);\n  onDestroy(() => setFriendGoHost(null));\n"
   ],
   [
    "\n  const friendStill = (uid: string | undefined) => (firebaseUser?.uid !== uid ? '登入的帳號已經換了。' : friendWhere());\n  const FRIEND_NO_SEAT_MSG = '這個網站不提供好友對戰，請到正式站使用。';\n  async function friendRun(g: FriendGo) {\n    const why = friendBlocked(), uid0 = firebaseUser?.uid;\n    if (why) { friendUnseat(g); void uiAlert(why); return; }   // 換頁前坐下的座位也要還\n    if (g.act === 'twatch') {\n",
    "\n  const friendStill = (uid: string | undefined) => (firebaseUser?.uid !== uid ? '登入的帳號已經換了。' : friendWhere());\n  async function friendRun(g: FriendGo) {\n    const why = friendBlocked(), uid0 = firebaseUser?.uid;\n    if (why) { void uiAlert(why); return; }\n    if (g.act === 'twatch') {\n"
   ],
   [
    "\n    }\n    if (!FRIEND_SEAT_OK) { void uiAlert(FRIEND_NO_SEAT_MSG); return; }\n    if (g.own) { await friendTake(g, g.own); return; }\n    mode = 'online'; onlineStep = 'join';\n",
    "\n    }\n    if (!FRIEND_SEAT_OK) { void uiAlert('這個網站不提供好友對戰，請到正式站使用。'); return; }\n    mode = 'online'; onlineStep = 'join';\n"
   ],
   [
    "\n  }\n  /** retry：上一次可能已經坐下、只是回應沒回來 ⇒ 這次看到自己坐著，也算「這一次坐下的」。 */\n  type SeatKey = { made?: number; by?: string; retry?: boolean };\n  type SeatGot = { as: 'player' | 'watch'; room: Room; own?: SeatOwn; fresh: boolean };\n  /** 上一次沒坐成是不是可以再按一次（連線問題、剛好在忙）；房間沒了、滿了這些不是。 */\n  let seatAgain = false;\n  /** 換頁帶過來的座位不用了 ⇒ 只還「這一次才坐下」的。 */\n  function friendUnseat(g: FriendGo) { if (g.own && g.fresh) void undoSeat(g.room!, g.own); }\n  /** ⭐v6.776 換頁之前已經坐好了 ⇒ 只讀一次房間確認座位還在，直接接手；不再進房、不再寫。 */\n  async function friendTake(g: FriendGo, own: SeatOwn) {\n    const uid0 = firebaseUser?.uid, code = String(g.room).toUpperCase();\n    mode = 'online'; onlineStep = 'join';\n    if (!myName.trim()) myName = '玩家';\n    onlineLoading = true; onlineError = '';\n    try {\n      // 剛換頁網路可能還沒接上 ⇒ 連線問題多試一次\n      const r = await seatedRoom(code, own).catch(async (e) => { if (!seatRetryable(e)) throw e; await new Promise((ok) => setTimeout(ok, 1500)); return seatedRoom(code, own); });\n      const late = friendStill(uid0);\n      if (late) { friendUnseat(g); void uiAlert(late); return; }\n      if (!r) { void uiAlert('這個房間已經關閉了'); return; }\n      friendShow(code, r.idx);\n    } catch (e: any) { friendUnseat(g); void uiAlert(String(e?.message ?? '進房失敗')); }   // 大廳的「回到房間」不列觀戰位 ⇒ 還回去，不留空座\n    finally { onlineLoading = false; }\n  }\n  /** 坐好了 ⇒ 顯示房間。 */\n  function friendShow(code: string, idx: number) {\n    rkRoomCode = '';\n    roomCode = code;\n    amIHost = idx === 0;\n    onlineStep = 'room';\n    startRoomSubscription();\n    if (idx === 0 || idx === 1) setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n  }\n  /** ⭐v6.775 只負責「坐下」，不動畫面：打 AI、看回放、在錦標賽頁接受邀請時，先坐成功才離開原本那一局。\n",
    "\n  }\n  type SeatKey = { made?: number; by?: string };\n  type SeatGot = { as: 'player' | 'watch'; room: Room };\n  /** ⭐v6.775 只負責「坐下」，不動畫面：打 AI、看回放、在錦標賽頁接受邀請時，先坐成功才離開原本那一局。\n"
   ],
   [
    "\n    const uid0 = firebaseUser?.uid;\n    seatAgain = false;\n    try {\n      if (myEmailOldRoom && myEmailOldRoom.roomId === code) {\n        const o = myUid || (await oracleAuth()).uid;\n        if (!friendStill(uid0)) await reclaimCasualSeat(code, o).catch(() => null);\n      }\n      const w = friendStill(uid0);\n      if (w) { seatAgain = true; void uiAlert(w); return null; }\n      const room = await joinRoom(code, myName.trim() || '玩家', want, exp);\n      const late = friendStill(uid0);   // 入座那一發在路上時輪到比賽、配對成立或換了帳號 ⇒ 把座位還回去\n      if (late) { seatAgain = true; if (room.fresh || exp.retry) void undoSeat(code, room.own); void uiAlert(late); return null; }   // 只還「這一次坐下的那個座位」\n      return { as: want, room, own: room.own, fresh: room.fresh === true || exp.retry === true };\n    } catch (e: any) {\n      const msg = String(e?.message ?? '進房失敗');\n      if (want !== 'player' || msg !== SEAT_FULL_MSG) { seatAgain = seatRetryable(e); void uiAlert(/max retries/.test(msg) ? '房間忙碌中，請再按一次。' : msg); return null; }\n      if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return null;\n      const moved = friendStill(uid0);   // 視窗開著的時候狀況可能變了\n      if (moved) { seatAgain = true; void uiAlert(moved); return null; }\n      return friendSeat(code, 'watch', exp);\n",
    "\n    const uid0 = firebaseUser?.uid;\n    try {\n      if (myEmailOldRoom && myEmailOldRoom.roomId === code) await reclaimCasualSeat(code, myUid || (await oracleAuth()).uid).catch(() => null);\n      const w = friendStill(uid0);\n      if (w) { void uiAlert(w); return null; }\n      const room = await joinRoom(code, myName.trim() || '玩家', want, exp);\n      const late = friendStill(uid0);   // 入座那一發在路上時輪到比賽、配對成立或換了帳號 ⇒ 把座位還回去\n      if (late) { void leaveRoom(code); void uiAlert(late); return null; }\n      return { as: want, room };\n    } catch (e: any) {\n      const msg = String(e?.message ?? '進房失敗');\n      if (want !== 'player' || msg !== SEAT_FULL_MSG) { void uiAlert(msg); return null; }\n      if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return null;\n      const moved = friendStill(uid0);   // 視窗開著的時候狀況可能變了\n      if (moved) { void uiAlert(moved); return null; }\n      return friendSeat(code, 'watch', exp);\n"
   ],
   [
    "\n      if (!r) return false;\n      friendShow(code, r.own ? findMySeatIdx(r.room.seats ?? [], r.own.uid) : -1);\n      return true;\n",
    "\n      if (!r) return false;\n      rkRoomCode = '';\n      roomCode = code;\n      amIHost = !!myUid && findMySeatIdx(r.room.seats ?? [], myUid) === 0;\n      onlineStep = 'room';\n      startRoomSubscription();\n      if (r.as === 'player') setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n      return true;\n"
   ],
   [
    "\n    onlineLoading = true; onlineError = '';\n    let code = '', own: SeatOwn | undefined;\n    try {\n      code = await createRoom(myName.trim() + '的房間', myName.trim(), false, false, { onMade: (x) => { own = x; } });\n      const late = friendStill(uid0);\n      if (late) { void closeRoomIfAlone(code, own); void uiAlert(late); return; }\n      rkRoomCode = '';\n",
    "\n    onlineLoading = true; onlineError = '';\n    let code = '';\n    try {\n      code = await createRoom(myName.trim() + '的房間', myName.trim(), false, false);\n      const late = friendStill(uid0);\n      if (late) { void closeRoomIfAlone(code); void uiAlert(late); return; }\n      rkRoomCode = '';\n"
   ],
   [
    "\n    finally { onlineLoading = false; }\n    const err = await sendFriendInvite(g.fid!, g.nick || '好友', 'duel', g.from || '/', own);\n    if (err === null) return;   // ⭐v6.776 等待期間換了帳號或已經離開這間房 ⇒ 後面都不做（舊房、畫面都是別人的了）\n    if (!err) { releaseOldLobbyRooms(old, code); return; }   // 送成功才把之前開的舊房收掉\n",
    "\n    finally { onlineLoading = false; }\n    const err = await sendFriendInvite(g.fid!, g.nick || '好友', 'duel', g.from || '/');\n    if (!err) { releaseOldLobbyRooms(old, code); return; }   // 送成功才把之前開的舊房收掉\n"
   ],
   [
    "\n    const mutual = friendMutual;\n    if (mutual) inviteDismissed = new Map([...inviteDismissed].filter((x) => x[0] !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (roomCode !== code) return;\n    // 只有「還是只有我一個人」才收掉；剛好有人進來 ⇒ 房間留著，只說明沒送出去\n    if (await closeRoomIfAlone(code, own)) await friendLeave(code, uid0, mutual ? '' : g.from, mutual ? '' : err);\n    else if (roomCode === code) void uiAlert(err);\n  }\n  /** 送出一筆邀請。回空字串＝成功；null＝等待期間換了帳號或離開了房間，這一筆作廢（呼叫端什麼都不要再做）；auto＝這間房是為了這筆邀請開的（沒有人接受就收掉），值是原本那一頁。 */\n  async function sendFriendInvite(fid: string, nick: string, kind: 'duel' | 'watch', auto?: string, own?: SeatOwn): Promise<string | null> {\n    const code = roomCode, uid0 = firebaseUser?.uid;\n    const c = await friendCtx();\n    if (roomCode !== code || firebaseUser?.uid !== uid0) return null;\n    if (!c || !code) return '登入狀態已失效，請重新登入。';\n    const r = await sendRoomInvite(c, fid, code, kind);\n    if (roomCode !== code || firebaseUser?.uid !== c.uid) { if (r.ok) void cancelRoomInvite(c, r.data.id); return null; }   // 等待期間已經離開房間或換了帳號\n    friendMutual = !r.ok && r.code === 'friends-rinv-mutual' ? r.id ?? '' : '';\n",
    "\n    const mutual = friendMutual;\n    if (mutual) inviteDismissed = new Set([...inviteDismissed].filter((x) => x !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (roomCode !== code) return;\n    // 只有「還是只有我一個人」才收掉；剛好有人進來 ⇒ 房間留著，只說明沒送出去\n    if (await closeRoomIfAlone(code)) await friendLeave(code, mutual ? '' : g.from, mutual ? '' : err);\n    else void uiAlert(err);\n  }\n  /** 送出一筆邀請。回空字串＝成功；auto＝這間房是為了這筆邀請開的（沒有人接受就收掉），值是原本那一頁。 */\n  async function sendFriendInvite(fid: string, nick: string, kind: 'duel' | 'watch', auto?: string): Promise<string> {\n    const code = roomCode;\n    const c = await friendCtx();\n    if (!c || !code) return '登入狀態已失效，請重新登入。';\n    const r = await sendRoomInvite(c, fid, code, kind);\n    friendMutual = !r.ok && r.code === 'friends-rinv-mutual' ? r.id ?? '' : '';\n"
   ],
   [
    "\n    if (kind === 'watch' && !r.data.id) return '伺服器還沒有更新，暫時不能邀請觀戰。';   // 舊伺服器會把觀戰當成對戰\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, auto, own }];\n    return '';\n",
    "\n    if (kind === 'watch' && !r.data.id) return '伺服器還沒有更新，暫時不能邀請觀戰。';   // 舊伺服器會把觀戰當成對戰\n    if (roomCode !== code || firebaseUser?.uid !== c.uid) { void cancelRoomInvite(c, r.data.id); return ''; }   // 等待期間已經離開房間\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, auto }];\n    return '';\n"
   ],
   [
    "\n  /** 收掉為了邀請開的房，回到原本那一頁。 */\n  async function friendLeave(code: string, uid: string | undefined, from?: string, why = '') {\n    if (roomCode !== code || firebaseUser?.uid !== uid) return;   // ⭐v6.776 畫面已經是別間房或別的帳號 ⇒ 不動\n    await leaveOnlineGame();\n    if (why) await uiAlert(why);   // 視窗在對戰頁裡：先說明原因，按掉之後才換頁\n    if (roomCode || friendStill(uid)) return;   // 說明視窗開著的時候已經去做別的 ⇒ 不換頁\n    if (from && !/\\/(game|tournament)(\\.html)?\\/?(\\?|$)/.test(from) && from.startsWith('/') && from !== '/') void goto(from).catch(() => { /* 留在大廳 */ });\n",
    "\n  /** 收掉為了邀請開的房，回到原本那一頁。 */\n  async function friendLeave(code: string, from?: string, why = '') {\n    if (roomCode === code) await leaveOnlineGame();\n    if (why) await uiAlert(why);   // 視窗在對戰頁裡：先說明原因，按掉之後才換頁\n    if (from && !/\\/(game|tournament)(\\.html)?\\/?(\\?|$)/.test(from) && from.startsWith('/') && from !== '/') void goto(from).catch(() => { /* 留在大廳 */ });\n"
   ],
   [
    "\n    dropInvites((y) => y.id === x.id);\n    if (x.auto && roomData?.status === 'lobby' && !friendOppSeated) { const u = firebaseUser?.uid; if (await closeRoomIfAlone(x.room, x.own)) await friendLeave(x.room, u, x.auto); }\n  }\n",
    "\n    dropInvites((y) => y.id === x.id);\n    if (x.auto && roomData?.status === 'lobby' && !friendOppSeated && await closeRoomIfAlone(x.room)) await friendLeave(x.room, x.auto);\n  }\n"
   ],
   [
    "\n      const a = over.find((x) => x.auto);\n      if (a && !sentInvites.some((x) => x.expAt > now)) { const u = firebaseUser?.uid; void closeRoomIfAlone(a.room, a.own).then(async (closed) => { if (closed) await friendLeave(a.room, u, a.auto, '對方沒有回應，房間已關閉。'); }); }\n    });\n",
    "\n      const a = over.find((x) => x.auto);\n      if (a && !sentInvites.some((x) => x.expAt > now)) void closeRoomIfAlone(a.room).then(async (closed) => { if (closed) await friendLeave(a.room, a.auto, '對方沒有回應，房間已關閉。'); });\n    });\n"
   ],
   [
    "\n  async function acceptFriendInvite(id: string) {\n    const uid0 = firebaseUser?.uid;\n    const why = FRIEND_SEAT_OK ? friendBlocked() : FRIEND_NO_SEAT_MSG;\n    if (why) { void uiAlert(why); return; }\n",
    "\n  async function acceptFriendInvite(id: string) {\n    const why = friendBlocked();\n    if (why) { void uiAlert(why); return; }\n"
   ],
   [
    "\n    friendBusy = true;\n    try { if (await casualVerGate('accept:' + id, () => acceptFriendCommit(id, uid0))) return; } finally { friendBusy = false; }\n    await acceptFriendCommit(id, uid0);\n  }\n  async function acceptFriendCommit(id: string, who = firebaseUser?.uid) {\n    if (firebaseUser?.uid !== who) return;   // ⭐v6.776 更新視窗開著的時候換了帳號：這是上一個人按的\n    const why = FRIEND_SEAT_OK ? friendBlocked() : FRIEND_NO_SEAT_MSG;\n    if (why) { void uiAlert(why); return; }\n    friendBusy = true;\n    const retry = inviteKept?.id === id && !!inviteKept.seat;\n    let to: { roomId: string; as: 'player' | 'watch'; made: number; by: string } | null = null, uid0 = '';\n    // 點推播進來的，清單裡可能還沒有這一筆 ⇒ 先用最少的資料頂著\n    const inv: RoomInvite = roomInvites.find((x) => x.id === id) ?? { id, roomId: '', fid: '', from: '好友', kind: 'duel', room: '', host: '好友', expAt: Date.now() + 60000 };\n    try {\n",
    "\n    friendBusy = true;\n    try { if (await casualVerGate('accept:' + id, () => acceptFriendCommit(id))) return; } finally { friendBusy = false; }\n    await acceptFriendCommit(id);\n  }\n  async function acceptFriendCommit(id: string) {\n    const why = friendBlocked();\n    if (why) { void uiAlert(why); return; }\n    friendBusy = true;\n    let to: { roomId: string; as: 'player' | 'watch'; made: number; by: string } | null = null, uid0 = '';\n    try {\n"
   ],
   [
    "\n        if (r.kind === 'rejected') { dismissRoomInvite(id); inviteKept = null; roomInvites = roomInvites.filter((x) => x.id !== id); }\n        else if (r.kind === 'network') inviteKeep(inv);\n        void uiAlert(r.message); return;\n",
    "\n        if (r.kind === 'rejected') { dismissRoomInvite(id); inviteKept = null; roomInvites = roomInvites.filter((x) => x.id !== id); }\n        else if (r.kind === 'network') inviteKept = roomInvites.find((x) => x.id === id) ?? inviteKept;\n        void uiAlert(r.message); return;\n"
   ],
   [
    "\n    const now = friendStill(uid0);\n    if (now) { inviteKeep(inv); void uiAlert(now); return; }\n    const exp: SeatKey = { made: to.made, by: to.by, ...(retry ? { retry } : null) };\n    if (!isTournament && !isTReplay && !game) {   // 在大廳 ⇒ 原地進房\n",
    "\n    const now = friendStill(uid0);\n    if (now) { void uiAlert(now); return; }\n    const exp = { made: to.made, by: to.by };\n    if (!isTournament && !isTReplay && !game) {   // 在大廳 ⇒ 原地進房\n"
   ],
   [
    "\n      if (!myName.trim()) myName = '玩家';\n      if (!(await friendEnter(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp)) && seatAgain && firebaseUser?.uid === uid0) inviteKeep({ ...inv, seat: { code: to.roomId, own: { uid: myUid ?? '', made: to.made } } });\n      return;\n",
    "\n      if (!myName.trim()) myName = '玩家';\n      await friendEnter(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      return;\n"
   ],
   [
    "\n      const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      if (!r) { if (seatAgain && firebaseUser?.uid === uid0) inviteKeep({ ...inv, seat: { code: to.roomId, own: { uid: myUid ?? '', made: to.made } } }); return; }\n      if (!friendGoNavigate({ act: r.as === 'watch' ? 'watch' : 'join', room: to.roomId, gated: true, own: r.own, fresh: r.fresh })) { if (r.fresh) void undoSeat(to.roomId, r.own); void uiAlert(NO_STORE_MSG); }\n    } finally { friendBusy = false; }\n",
    "\n      const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      if (!r) return;\n      if (!friendGoNavigate({ act: r.as === 'watch' ? 'watch' : 'join', room: to.roomId, gated: true })) { void leaveRoom(to.roomId); void uiAlert(NO_STORE_MSG); }\n    } finally { friendBusy = false; }\n"
   ],
   [
    "\n      const g = takeFriendGo(firebaseUser!.uid);\n      if (g && !friendGoHere(g)) { friendUnseat(g); void uiAlert('現在不能進入那個房間。'); }\n    });\n",
    "\n      const g = takeFriendGo(firebaseUser!.uid);\n      if (g && !friendGoHere(g)) void uiAlert('現在不能進入那個房間。');\n    });\n"
   ],
   [
    "\n      const sst = await tApi(`/spectate/state?room=${roomId}&v=-1`);\n      if (!isTournSpectator || tSpectateRoom !== roomId || tStep !== 'waiting') return;   // ⭐v6.776 等待期間已經離開觀戰或換到別場\n      if (sst && sst.waiting && !sst.gameState) { tError = '這場對戰已結束或尚未開始，無法觀戰'; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tSpectateRoom = ''; mySeatIdx = -1; tStep = 'lobby'; return; }  // v5.937 殘留/已結束房快速失敗,不卡 waiting\n",
    "\n      const sst = await tApi(`/spectate/state?room=${roomId}&v=-1`);\n      if (sst && sst.waiting && !sst.gameState) { tError = '這場對戰已結束或尚未開始，無法觀戰'; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tSpectateRoom = ''; mySeatIdx = -1; tStep = 'lobby'; return; }  // v5.937 殘留/已結束房快速失敗,不卡 waiting\n"
   ],
   [
    "\n      startSpectatePoll();\n    } catch (e: any) { if (!isTournSpectator || tSpectateRoom !== roomId) return; tError = tournRoomLockText(e) ?? ('觀戰失敗：' + (e?.message ?? e)); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { tBusy = false; }\n",
    "\n      startSpectatePoll();\n    } catch (e: any) { tError = tournRoomLockText(e) ?? ('觀戰失敗：' + (e?.message ?? e)); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { tBusy = false; }\n"
   ],
   [
    "\n  let _pushSubDone = $state(false);\n  let _pushSubUid = '';\n  let _pushSubTried = $state(false);   // ⭐v6.674（審查 P2-1）本頁自動登記已跑完（成敗皆同）⇒ 才顯示 server-missing 提醒，避免剛進頁閃一下把報到鈕推上推下\n",
    "\n  let _pushSubDone = $state(false);\n  let _pushSubTried = $state(false);   // ⭐v6.674（審查 P2-1）本頁自動登記已跑完（成敗皆同）⇒ 才顯示 server-missing 提醒，避免剛進頁閃一下把報到鈕推上推下\n"
   ],
   [
    "\n    const u = firebaseUser;\n    if (u && _pushSubUid !== u.uid) { if (_pushSubUid) _pushSubDone = false; _pushSubUid = u.uid; }   // ⭐v6.776 換帳號 ⇒ 登記與偏好要換成這個帳號的\n    if (!isTournament || _pushSubDone || !u || isAnonymous) return;\n",
    "\n    const u = firebaseUser;\n    if (!isTournament || _pushSubDone || !u || isAnonymous) return;\n"
   ],
   [
    "\n  async function cmStartCommit() {\n    if (cmPlaying || onlineLoading || friendBusy) return;   // ⭐v6.776 正在接受好友邀請也不排。等版本檢查的時候已經去開房、加入房間 ⇒ 不排\n    const deck = allDecks.find((d) => d.id === cmDeckId);\n",
    "\n  async function cmStartCommit() {\n    if (cmPlaying || onlineLoading) return;   // 等版本檢查的時候已經去開房、加入房間 ⇒ 不排\n    const deck = allDecks.find((d) => d.id === cmDeckId);\n"
   ],
   [
    "\n    onjoin={() => { const p = roomInvitePick; if (p) void acceptFriendInvite(p.invite.id); }}\n    ondismiss={() => { const p = roomInvitePick; if (p) inviteDecline(p.invite.id); }} />\n{/if}\n",
    "\n    onjoin={() => { const p = roomInvitePick; if (p) void acceptFriendInvite(p.invite.id); }}\n    ondismiss={() => { const p = roomInvitePick; if (p) dismissRoomInvite(p.invite.id); }} />\n{/if}\n"
   ],
   [
    "\n    </label>\n    <div class=\"tourn-nt-toggle tourn-nt-sub\"><FriendInvitePref uid={firebaseUser?.uid ?? ''} api={tApi} disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'} /></div>   <!-- ⭐v6.774 -->\n    {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n",
    "\n    </label>\n    <div class=\"tourn-nt-toggle tourn-nt-sub\"><FriendInvitePref api={tApi} disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'} /></div>   <!-- ⭐v6.774 -->\n    {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n"
   ],
   [
    "\n          {#if friendCanInvite && roomData.status === 'lobby' && (roomData as { autoMatch?: boolean }).autoMatch !== true}\n            <RoomInviteFriends uid={firebaseUser?.uid ?? ''} sent={sentInvites} now={friendNow} duelBlocked={friendOppSeated || !!duelInvite} watchBlocked={friendWatchFull} onsend={async (f, n, k) => (await sendFriendInvite(f, n, k)) ?? ''} />\n          {/if}\n",
    "\n          {#if friendCanInvite && roomData.status === 'lobby' && (roomData as { autoMatch?: boolean }).autoMatch !== true}\n            <RoomInviteFriends sent={sentInvites} now={friendNow} duelBlocked={friendOppSeated || !!duelInvite} watchBlocked={friendWatchFull} onsend={(f, n, k) => sendFriendInvite(f, n, k)} />\n          {/if}\n"
   ],
   [
    "\n            {#if friendInviteOpen}\n              <RoomInviteFriends uid={firebaseUser?.uid ?? ''} battle sent={sentInvites} now={friendNow} watchBlocked={friendWatchFull} onsend={async (f, n, k) => (await sendFriendInvite(f, n, k)) ?? ''} />\n            {/if}\n",
    "\n            {#if friendInviteOpen}\n              <RoomInviteFriends battle sent={sentInvites} now={friendNow} watchBlocked={friendWatchFull} onsend={(f, n, k) => sendFriendInvite(f, n, k)} />\n            {/if}\n"
   ]
  ]
 },
 "src/service-worker.ts": {
  "marker": "\n  if (url.origin !== sw.location.origin) return;\n\n  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手\n  if (url.searchParams.has('_r')) return;\n\n",
  "pairs": [
   [
    "\n  if (url.origin !== sw.location.origin) return;\n\n  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手\n  if (url.searchParams.has('_r')) return;\n\n",
    "\n  if (url.origin !== sw.location.origin) return;\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n        <div class=\"log-body\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n        <div class=\"log-body\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.761\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.760\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.761\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.760\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.760\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n        <div class=\"log-body\">接受好友邀請時剛好斷線，邀請會留著，再按一次就能接著進房。頁面載入失敗時只會重抓壞掉的檔案。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.775</span> <b>好友邀請更穩定；頁面載入失敗會自動修復</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n        <div class=\"log-body\">接受好友邀請時剛好斷線，邀請會留著，再按一次就能接著進房。頁面載入失敗時只會重抓壞掉的檔案。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.775</span> <b>好友邀請更穩定；頁面載入失敗會自動修復</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.775</span> <b>好友邀請更穩定；頁面載入失敗會自動修復</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.761\">\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n        <div class=\"log-body\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.735\">\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.776\n",
  "pairs": [
   [
    "6.776\n",
    "6.775\n"
   ]
  ]
 }
};

export function revertV6776IfPresent(path, source) {
  const edit = V6776_EDITS[path];
  let text = revertV6777IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6776 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
