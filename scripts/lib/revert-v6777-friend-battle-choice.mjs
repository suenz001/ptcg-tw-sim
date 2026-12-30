// v6.777 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.776）。
//   歷史守衛的還原鏈由新到舊：revert-v6776 先呼叫本檔，把 v6.777 的改動退回 v6.776。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6778IfPresent } from './revert-v6778-battle-entry.mjs';

export const V6777_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.777', internal:true, dup:true, summaryHtml:'<b>好友邀請第三次複審的伺服器端（server v2.41）</b>', bodyHtml:'對戰中（含積分賽、錦標賽）的好友也照樣推播邀請，要不要過去由玩家決定。收件格式不同就重送一次。頁面載入失敗改用建置時的檔案指紋判斷，只重抓壞掉的檔。' },\n  { ver:'v6.776', internal:true, dup:true, summaryHtml:'<b>好友邀請第二次複審的伺服器端（server v2.40）</b>', bodyHtml:'舊版網頁的私密房與邀請用同一份送出當下的授權；v6.774 網頁照給房號；別人的私密房有動靜時大廳照樣回 204；限速紀錄寫入時守住上限。頁面載入失敗改成逐檔修復，不再清掉全部快取。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.777', internal:true, dup:true, summaryHtml:'<b>好友邀請第三次複審的伺服器端（server v2.41）</b>', bodyHtml:'對戰中（含積分賽、錦標賽）的好友也照樣推播邀請，要不要過去由玩家決定。收件格式不同就重送一次。頁面載入失敗改用建置時的檔案指紋判斷，只重抓壞掉的檔。' },\n  { ver:'v6.776', internal:true, dup:true, summaryHtml:'<b>好友邀請第二次複審的伺服器端（server v2.40）</b>', bodyHtml:'舊版網頁的私密房與邀請用同一份送出當下的授權；v6.774 網頁照給房號；別人的私密房有動靜時大廳照樣回 204；限速紀錄寫入時守住上限。頁面載入失敗改成逐檔修復，不再清掉全部快取。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.776', internal:true, dup:true, summaryHtml:'<b>好友邀請第二次複審的伺服器端（server v2.40）</b>', bodyHtml:'舊版網頁的私密房與邀請用同一份送出當下的授權；v6.774 網頁照給房號；別人的私密房有動靜時大廳照樣回 204；限速紀錄寫入時守住上限。頁面載入失敗改成逐檔修復，不再清掉全部快取。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.777';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.776';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n          const { dg: _dgAll, pub: _dgPub, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight\n          const _seen = _dgAll === _dgPub ? _out : _roomsForReq(_out, req);   // 這一份裡沒有私密房 ⇒ 不必過濾\n          const _dg = _seen === _out || _seen.some((r) => r && r.visible === false) ? _dgAll : _dgPub;\n",
  "pairs": [
   [
    "\n          const { dg: _dgAll, pub: _dgPub, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight\n          const _seen = _dgAll === _dgPub ? _out : _roomsForReq(_out, req);   // 這一份裡沒有私密房 ⇒ 不必過濾\n          const _dg = _seen === _out || _seen.some((r) => r && r.visible === false) ? _dgAll : _dgPub;\n",
    "\n          const { dg: _dgAll, pub: _dgPub, rooms: _out } = await _roomsCombinedShared();   // ⭐v1.54 見 v154-rooms-inflight\n          const _seen = _roomsForReq(_out, req);\n          const _dg = _seen === _out || _seen.some((r) => r && r.visible === false) ? _dgAll : _dgPub;\n"
   ],
   [
    "\n      try {\n        // ⭐v2.41 站長 2026-12-30：對方在對戰中（一般、積分賽、錦標賽）照樣推播，要不要過去由玩家自己決定 ⇒ 不必再查他在做什麼\n        const pref = await db.collection('tournamentPushPrefs').findOne({ _id: uid }, { projection: { friendInvite: 1 } });\n",
    "\n      try {\n        // 對方正在真人對戰或比賽 ⇒ 不推播（用名單那兩份 5 秒共用快照）；邀請照樣留著，他打完還在期限內就看得到\n        const st = _frPlayState(entry.to, me, await _frRoomsByEmail(me.yield), await _frTournPlayingEmails(me.yield));\n        if (st.k === 'twatch' || st.k === 'watch' || (st.k === 'busy' && !st.mine)) return;\n        const pref = await db.collection('tournamentPushPrefs').findOne({ _id: uid }, { projection: { friendInvite: 1 } });\n"
   ],
   [
    "\n        if (!list.length) return next();                                             // ② 沒有給這個人的邀請\n        const fmt = noRoom ? 'n' : cap2 ? 'w' : 'o';   // ⭐v2.41 三種網頁拿到的欄位不同 ⇒ 簽章也要分開\n        const sig = [fmt, ...list.map((e) => e.id)].join('.');\n        const h0 = hIdx >= 0 ? decodeURIComponent(parts[hIdx].slice(2)) : '';\n",
    "\n        if (!list.length) return next();                                             // ② 沒有給這個人的邀請\n        const sig = list.map((e) => e.id).join('.');\n        const h0 = hIdx >= 0 ? decodeURIComponent(parts[hIdx].slice(2)) : '';\n"
   ],
   [
    "\n            const cur = live();   // ⭐v2.39 查房間那一下被取消、解除的，不可以再送出去\n            if (cur.length) body = { ...body, h: body.h + '~' + [fmt, ...cur.map((e) => e.id)].join('.'), inv: _frRinvPublic(cur, noRoom) };\n          }\n",
    "\n            const cur = live();   // ⭐v2.39 查房間那一下被取消、解除的，不可以再送出去\n            if (cur.length) body = { ...body, h: body.h + '~' + cur.map((e) => e.id).join('.'), inv: _frRinvPublic(cur, noRoom) };\n          }\n"
   ]
  ]
 },
 "src/lib/friends/RoomInviteFriends.svelte": {
  "marker": "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number; at?: number }; made?: number }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n",
  "pairs": [
   [
    "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number; at?: number }; made?: number }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n",
    "\n  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */\n  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number } }\n  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */\n"
   ],
   [
    "\n  let shown = '';\n  $effect(() => { const u = uid; untrack(() => { if (shown && shown !== u) { seq++; loading = false; friends = []; errs = {}; busy = ''; loadErr = ''; if (open && u) void load(true); } shown = u; }); });\n  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });\n",
    "\n  let shown = '';\n  $effect(() => { const u = uid; untrack(() => { if (shown && shown !== u) { seq++; loading = false; friends = []; errs = {}; loadErr = ''; if (open && u) void load(true); } shown = u; }); });\n  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });\n"
   ],
   [
    "\n    if (busy) return;\n    const u = uid;\n    busy = f.fid + kind;\n    errs = { ...errs, [f.fid]: '' };\n    let e = '';\n    try { e = await onsend(f.fid, label(f), kind); } finally { if (u === uid) { busy = ''; errs = { ...errs, [f.fid]: e }; } }   // ⭐v6.777 等待期間換了帳號 ⇒ 不寫到新帳號的畫面\n  }\n",
    "\n    if (busy) return;\n    busy = f.fid + kind;\n    errs = { ...errs, [f.fid]: '' };\n    try { errs = { ...errs, [f.fid]: await onsend(f.fid, label(f), kind) }; } finally { busy = ''; }\n  }\n"
   ],
   [
    "\n  const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };\n  /** 不能邀的只有已經在這間房的。⭐v6.777 站長：對戰中（含積分賽、錦標賽）也可以邀，要不要過來由對方決定，名單只標示狀態。 */\n  const away = (f: FriendRow) => (f.play?.mine ? '已在房間' : '');\n  function status(f: FriendRow): string {\n",
    "\n  const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };\n  /** 對方在真人對戰或比賽 ⇒ 不打擾（按下時伺服器會再查一次）。 */\n  const away = (f: FriendRow) => (f.play?.mine ? '已在房間' : f.play?.k === 'twatch' || f.inTournament ? '🏆 錦標賽對戰中' : f.play?.k === 'watch' || (f.play?.k === 'busy' && !battle) ? '對戰中' : '');\n  function status(f: FriendRow): string {\n"
   ],
   [
    "\n    if (s) return `${s.kind === 'watch' ? '已邀請觀戰' : '已邀請'} ${mmss(s.expAt - now)}`;\n    return away(f) || (f.play?.k === 'twatch' || f.inTournament ? '🏆 錦標賽對戰中' : f.play?.k === 'watch' || (f.play?.k === 'busy' && !battle) ? '對戰中' : '');\n  }\n",
    "\n    if (s) return `${s.kind === 'watch' ? '已邀請觀戰' : '已邀請'} ${mmss(s.expAt - now)}`;\n    return away(f);\n  }\n"
   ]
  ]
 },
 "src/lib/friends/friend-go.ts": {
  "marker": "\n  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */\n  own?: { uid: string; made: number; at?: number };\n  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */\n  fresh?: boolean;\n  /** ⭐v6.777 玩家已經同意「先不去打」的那一場錦標賽 ⇒ 換過去不再因為它擋下。 */\n  due?: string;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n",
  "pairs": [
   [
    "\n  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */\n  own?: { uid: string; made: number; at?: number };\n  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */\n  fresh?: boolean;\n  /** ⭐v6.777 玩家已經同意「先不去打」的那一場錦標賽 ⇒ 換過去不再因為它擋下。 */\n  due?: string;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n",
    "\n  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */\n  own?: { uid: string; made: number };\n  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */\n  fresh?: boolean;\n  /** 版本檢查已經做過（接受邀請前就檢查了）。 */\n"
   ],
   [
    "\n    if (g.own && (typeof g.own.uid !== 'string' || typeof g.own.made !== 'number')) return null;\n    if (g.due !== undefined && typeof g.due !== 'string') return null;\n    return g;\n",
    "\n    if (g.own && (typeof g.own.uid !== 'string' || typeof g.own.made !== 'number')) return null;\n    return g;\n"
   ],
   [
    "\n\n/** 這個瀏覽器能不能記住要去哪裡（無痕模式、關掉網站資料時不能）。 */\nexport function friendGoCanStore(): boolean {\n  try { sessionStorage.setItem(KEY + '-try', '1'); sessionStorage.removeItem(KEY + '-try'); return true; } catch { return false; }\n}\n/** 換到能處理的那一頁（錦標賽觀戰 ⇒ 錦標賽頁；其餘 ⇒ 對戰大廳）。已經在同一個網址 ⇒ 整頁載入，舊對局的計時器才會全部停掉。 */\n",
    "\n\n/** 換到能處理的那一頁（錦標賽觀戰 ⇒ 錦標賽頁；其餘 ⇒ 對戰大廳）。已經在同一個網址 ⇒ 整頁載入，舊對局的計時器才會全部停掉。 */\n"
   ]
  ]
 },
 "src/lib/game/casual-reclaim.ts": {
  "marker": "\n  lastSeenAt: number | null;\n  /** ⭐v6.777 房間建立時間：釋放時核對，同房號的新房不動。 */\n  made?: number;\n}\n",
  "pairs": [
   [
    "\n  lastSeenAt: number | null;\n  /** ⭐v6.777 房間建立時間：釋放時核對，同房號的新房不動。 */\n  made?: number;\n}\n",
    "\n  lastSeenAt: number | null;\n}\n"
   ],
   [
    "\n    seen.add(id);\n    out.push({ roomId: id, roomName: String(r.roomName || id), status: r.status, seatIdx: idx, via: 'uid', lastSeenAt: hbMs((r as { heartbeats?: unknown }).heartbeats, idx), ...(typeof r.createdAt === 'number' ? { made: r.createdAt } : null) });\n  }\n",
    "\n    seen.add(id);\n    out.push({ roomId: id, roomName: String(r.roomName || id), status: r.status, seatIdx: idx, via: 'uid', lastSeenAt: hbMs((r as { heartbeats?: unknown }).heartbeats, idx) });\n  }\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */\n/** ⭐v6.777 first：坐對戰位時一起寫入的先後攻偏好（不必坐下後再寫一次）；note：這次有沒有真的送出「坐下」、坐哪一個位子（失敗時呼叫端才知道能不能還）。 */\nexport interface SeatExpect { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } }\n/** ⭐v6.776 這個座位是「哪個房間身分、在哪一間（建立時間）」坐下的 ⇒ 之後要把它還回去，只能動這一個。 */\nexport interface SeatOwn { uid: string; made: number; at?: number }\n/** 指定座位進房的結果：own＝坐下的身分與房間；fresh＝這一次才坐下（不是本來就在裡面）。 */\n",
  "pairs": [
   [
    "\n/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */\n/** ⭐v6.777 first：坐對戰位時一起寫入的先後攻偏好（不必坐下後再寫一次）；note：這次有沒有真的送出「坐下」、坐哪一個位子（失敗時呼叫端才知道能不能還）。 */\nexport interface SeatExpect { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } }\n/** ⭐v6.776 這個座位是「哪個房間身分、在哪一間（建立時間）」坐下的 ⇒ 之後要把它還回去，只能動這一個。 */\nexport interface SeatOwn { uid: string; made: number; at?: number }\n/** 指定座位進房的結果：own＝坐下的身分與房間；fresh＝這一次才坐下（不是本來就在裡面）。 */\n",
    "\n/** ⭐v6.775 進房前手上的資料（好友名單或邀請）：made＝房間建立時間、by＝邀請人的座位身分。真正坐下的那次交易用最新資料核對。 */\nexport interface SeatExpect { made?: number; by?: string }\n/** ⭐v6.776 這個座位是「哪個房間身分、在哪一間（建立時間）」坐下的 ⇒ 之後要把它還回去，只能動這一個。 */\nexport interface SeatOwn { uid: string; made: number }\n/** 指定座位進房的結果：own＝坐下的身分與房間；fresh＝這一次才坐下（不是本來就在裡面）。 */\n"
   ],
   [
    "\n    const at = findMySeatIdx(data.seats ?? [], uid);\n    if (at >= 0 && (want === 'player') === (at < 2) && !seatIssue(data, uid, want, exp)) return { ...(data as Room), roomId: code, own: { uid, made: Number(data.createdAt) || 0, at }, fresh: false };\n  }\n  const was = findMySeatIdx(data.seats ?? [], uid);   // 進來之前坐哪裡（逾時重做時第二輪會看到自己已經坐著，不能在交易裡判斷）\n  const note = exp?.note;\n  return await oracleTx(code, (cur) => {\n    if (note) delete note.own;   // 每一輪重算：上一輪沒寫進去的不算\n    const seats = cur.seats ?? [];\n",
    "\n    const at = findMySeatIdx(data.seats ?? [], uid);\n    if (at >= 0 && (want === 'player') === (at < 2) && !seatIssue(data, uid, want, exp)) return { ...(data as Room), roomId: code, own: { uid, made: Number(data.createdAt) || 0 }, fresh: false };\n  }\n  const was = findMySeatIdx(data.seats ?? [], uid);   // 進來之前坐哪裡（逾時重做時第二輪會看到自己已經坐著，不能在交易裡判斷）\n  return await oracleTx(code, (cur) => {\n    const seats = cur.seats ?? [];\n"
   ],
   [
    "\n      if (i !== targetIdx) return s;\n      return { ...s, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: (i < 2 && exp?.first) || ('random' as const) };\n    });\n    if (note) note.own = { uid, made: Number(cur.createdAt) || 0, at: targetIdx };\n    return { ...cur, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n    // ⚠v6.245 進場＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒（慢網路不該被誤殺）。\n  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid }).then(updated => ({ ...updated, roomId: code, own: { uid, made: Number(updated.createdAt) || 0, at: findMySeatIdx(updated.seats ?? [], uid) }, fresh: findMySeatIdx(updated.seats ?? [], uid) !== was }));\n}\n",
    "\n      if (i !== targetIdx) return s;\n      return { ...s, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n    });\n    return { ...cur, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n    // ⚠v6.245 進場＝「失敗有狀態副作用」⇒ 逾時放寬到 60 秒（慢網路不該被誤殺）。\n  }, { timeoutMs: ORACLE_SIDEEFFECT_TIMEOUT_MS, expectedUid: uid }).then(updated => ({ ...updated, roomId: code, own: { uid, made: Number(updated.createdAt) || 0 }, fresh: findMySeatIdx(updated.seats ?? [], uid) !== was }));\n}\n"
   ],
   [
    "\n}\n/** ⭐v6.776 剛剛坐下、但不該進去了 ⇒ 只把「那一次坐下的那個座位」還回去：身分換了、同房號換了一間、對戰已經開始的對戰位、已經換到別的位子，一律不動。 */\nexport async function undoSeat(roomCode: string, own: SeatOwn | undefined): Promise<boolean> {\n",
    "\n}\n/** ⭐v6.776 剛剛坐下、但不該進去了 ⇒ 只把「那一次坐下的那個座位」還回去：身分換了、同房號換了一間、對戰已經開始的對戰位，一律不動。 */\nexport async function undoSeat(roomCode: string, own: SeatOwn | undefined): Promise<boolean> {\n"
   ],
   [
    "\n      const i = findMySeatIdx(seats, own.uid);\n      if (cur.createdAt !== own.made || i < 0 || i !== own.at || (i < 2 && cur.status !== 'lobby')) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n",
    "\n      const i = findMySeatIdx(seats, own.uid);\n      if (cur.createdAt !== own.made || i < 0 || (i < 2 && cur.status !== 'lobby')) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n"
   ],
   [
    "\n\nexport async function setSeatFirstChoice(roomCode: string, choice: 'random' | 'first' | 'second' | 'opponent', made?: number): Promise<void> {\n  const uid = await getMyUid();\n",
    "\n\nexport async function setSeatFirstChoice(roomCode: string, choice: 'random' | 'first' | 'second' | 'opponent'): Promise<void> {\n  const uid = await getMyUid();\n"
   ],
   [
    "\n    const myIdx = findMySeatIdx(data.seats, uid);\n    if (made && data.createdAt !== made) throw new Error('這個房間已經換了一間');   // ⭐v6.777 同房號的新房不動\n    if (myIdx < 0) throw new Error('你不在此房間');\n",
    "\n    const myIdx = findMySeatIdx(data.seats, uid);\n    if (myIdx < 0) throw new Error('你不在此房間');\n"
   ],
   [
    "\n */\nexport async function releaseLobbySeat(roomCode: string, expected?: { uid: string; room: OracleRoom }, made?: number): Promise<boolean> {\n  const uid = expected?.uid ?? oracleCurrentUid();\n",
    "\n */\nexport async function releaseLobbySeat(roomCode: string, expected?: { uid: string; room: OracleRoom }): Promise<boolean> {\n  const uid = expected?.uid ?? oracleCurrentUid();\n"
   ],
   [
    "\n    await oracleTx(roomCode.toUpperCase(), (cur) => {\n      if (cur.status !== 'lobby' || (expected && cur.createdAt !== expected.room.createdAt) || (made && cur.createdAt !== made)) throw NOT_LOBBY;   // ⭐v6.777 made：同房號的新房不動\n      const seats = cur.seats ?? [];\n",
    "\n    await oracleTx(roomCode.toUpperCase(), (cur) => {\n      if (cur.status !== 'lobby' || (expected && cur.createdAt !== expected.room.createdAt)) throw NOT_LOBBY;\n      const seats = cur.seats ?? [];\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "\n  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳\n  _exp?: { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } },\n): Promise<Room & { own?: SeatOwn; fresh?: boolean }> {\n",
  "pairs": [
   [
    "\n  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳\n  _exp?: { made?: number; by?: string; first?: 'random' | 'first' | 'second' | 'opponent'; note?: { own?: SeatOwn } },\n): Promise<Room & { own?: SeatOwn; fresh?: boolean }> {\n",
    "\n  _want?: 'player' | 'watch',   // ⭐v6.774 與 room-oracle.ts 同介面；測試站沒有好友功能，不會傳\n  _exp?: { made?: number; by?: string },\n): Promise<Room & { own?: SeatOwn; fresh?: boolean }> {\n"
   ],
   [
    "\n  choice: 'random' | 'first' | 'second' | 'opponent',\n  _made?: number,\n): Promise<void> {\n",
    "\n  choice: 'random' | 'first' | 'second' | 'opponent',\n): Promise<void> {\n"
   ],
   [
    "\n/** ⭐v6.525（與 room-oracle.ts 同名，型別用）：Firestore 版（測試站）不自動釋放舊房 ⇒ 一發 Firestore 讀寫都不做（讀取額度很緊）。 */\nexport async function releaseLobbySeat(_roomCode: string, _expected?: unknown, _made?: number): Promise<boolean> {\n  return false;\n",
    "\n/** ⭐v6.525（與 room-oracle.ts 同名，型別用）：Firestore 版（測試站）不自動釋放舊房 ⇒ 一發 Firestore 讀寫都不做（讀取額度很緊）。 */\nexport async function releaseLobbySeat(_roomCode: string): Promise<boolean> {\n  return false;\n"
   ],
   [
    "\n/** ⭐v6.776（與 room-oracle.ts 同名，型別用）：這個後端沒有好友進房。 */\nexport interface SeatOwn { uid: string; made: number; at?: number }\nexport function seatRetryable(_err: unknown): boolean { return false; }\n",
    "\n/** ⭐v6.776（與 room-oracle.ts 同名，型別用）：這個後端沒有好友進房。 */\nexport interface SeatOwn { uid: string; made: number }\nexport function seatRetryable(_err: unknown): boolean { return false; }\n"
   ]
  ]
 },
 "src/lib/load-rescue.ts": {
  "marker": "\n *   主機沒有回錯誤，是手機裡存的程式檔壞了或抓失敗。瀏覽器會把 /_app/immutable/ 的回應記很久，「強制更新」只清得掉 Service Worker 的快取，\n *   清不掉瀏覽器自己的那一份 ⇒ 這裡用建置時的指紋找出壞掉的檔，用 cache:'reload' 只重抓那幾檔。\n *   ・只在真的載入失敗時才跑；同一個分頁 10 分鐘內只自動跑一次，不會一直重新整理，也不會在主機出狀況時狂抓。\n",
  "pairs": [
   [
    "\n *   主機沒有回錯誤，是手機裡存的程式檔壞了或抓失敗。瀏覽器會把 /_app/immutable/ 的回應記很久，「強制更新」只清得掉 Service Worker 的快取，\n *   清不掉瀏覽器自己的那一份 ⇒ 這裡用建置時的指紋找出壞掉的檔，用 cache:'reload' 只重抓那幾檔。\n *   ・只在真的載入失敗時才跑；同一個分頁 10 分鐘內只自動跑一次，不會一直重新整理，也不會在主機出狀況時狂抓。\n",
    "\n *   主機沒有回錯誤，是手機裡存的程式檔壞了或抓失敗。瀏覽器會把 /_app/immutable/ 的回應記很久，「強制更新」只清得掉 Service Worker 的快取，\n *   清不掉瀏覽器自己的那一份 ⇒ 這裡用 cache:'reload' 逐檔重抓，把壞掉的那一份蓋掉。\n *   ・只在真的載入失敗時才跑；同一個分頁 10 分鐘內只自動跑一次，不會一直重新整理，也不會在主機出狀況時狂抓。\n"
   ],
   [
    "\nimport { isChunkLoadError } from '$lib/sw-policy';\nimport { VERSION } from '$lib/version';\n\n",
    "\nimport { isChunkLoadError } from '$lib/sw-policy';\n\n"
   ],
   [
    "\n\n/** 一次修復最多送幾個請求（整站約 80 個檔；瀏覽器存著的好檔不會真的連出去，壞掉的才重抓）。超過就停手，算沒修好。 */\nexport const REPAIR_MAX = 120;\nlet repairing = false;\n",
    "\n\n/** 這個檔案內容裡引用到的其他程式檔（純函式；相對路徑換成絕對網址）。 */\nexport function referencedAssets(text: string, url: string): string[] {\n  const out = new Set<string>();\n  for (const m of text.matchAll(/[\"'(]((?:\\.{1,2}\\/|\\/)?[\\w./-]*?[\\w-]+\\.[\\w-]{6,}\\.(?:js|css)|\\.{1,2}\\/(?:chunks|nodes|entry|assets)?\\/?[\\w-]+\\.(?:js|css))[\"')]/g)) {\n    try { const u = new URL(m[1], url); if (u.origin === new URL(url).origin && u.pathname.includes('/_app/immutable/')) out.add(u.origin + u.pathname); } catch { /* 不是網址 */ }\n  }\n  return [...out];\n}\n\n/** 一次修復最多重抓幾個檔（現在整站約 125 個；從壞掉的那一檔開始找，通常只會用到幾十個）。 */\nexport const REPAIR_MAX = 160;\nlet repairing = false;\n"
   ],
   [
    "\n\n/** 建置時產生的檔案指紋（scripts/asset-hash.mjs）：v＝版本；files[檔名]＝[SHA-256 前 16 碼, 它靜態引用的檔名]。 */\nexport interface AssetHashes { v: string; files: Record<string, [string, string[]]> }\ninterface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]>; loaded?: () => string[]; version?: string }\nasync function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }\n/** 這一頁已經要過的程式檔。 */\nfunction pageAssets(): string[] { return typeof performance === 'undefined' ? [] : performance.getEntriesByType('resource').map((r) => r.name); }\nasync function hashOf(b: ArrayBuffer): Promise<string> { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 8)].map((x) => x.toString(16).padStart(2, '0')).join(''); }\n\n/**\n * ⭐v6.777 逐檔修（sol 第二次複審 P2-3、P2-4）：用建置時的指紋判斷哪一檔壞掉，只重抓壞掉的那幾檔。\n *   ・先看壞掉那一檔、它會用到的檔案、這一頁要過的檔案；錯誤訊息沒說是哪一檔（Safari、內容截斷）而且前面都沒找到壞的 ⇒ 整份清單看一遍。\n *     存著的那一份指紋對 ⇒ 不送請求。\n *   ・抓回來的也要核對指紋（只下載一半、空白、被換成別的網頁都不算數）；對了才蓋掉存著的那一份，蓋不進去就算失敗，原本的不會少。\n *   ・主機上的版本跟這一頁不同 ⇒ 'newer'（網站更新過，整個換成新版）。只有這一種情況會清快取。\n *   ・其他任何一檔弄不好 ⇒ 'failed'，什麼都不動。主機出狀況時每個玩家也只多問一兩次。\n *   cache:'reload' 的程式檔請求 Service Worker 不經手（見 service-worker.ts）⇒ 拿到的是主機上的，瀏覽器自己存的那一份也會一起換掉。\n */\nexport async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {\n  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores, loaded = pageAssets, version = VERSION } = d;\n  if (repairing) return 'failed';\n",
    "\n\ninterface RepairDeps { f?: typeof fetch; now?: () => number; each?: number; total?: number; stores?: () => Promise<Cache[]> }\nasync function swStores(): Promise<Cache[]> { return typeof caches === 'undefined' ? [] : Promise.all((await caches.keys()).map((n) => caches.open(n))); }\n\n/**\n * ⭐v6.776 逐檔修（sol 複審 P2-5）：從壞掉的那一檔開始，連同它引用到的檔案，一個一個繞過快取重抓；抓到好的才蓋掉存著的那一份。\n *   ・任何一檔抓不到 ⇒ 馬上停手、回 'failed'：存著的東西一個都沒少，主機出狀況時全站玩家也只會各多問兩三次，不會一起重抓整站。\n *   ・壞掉的那一檔在主機上已經沒有了，而且最新的首頁也不再用它 ⇒ 'newer'（網站更新過，要整個換成新版）。\n *   ・全部抓到 ⇒ 'fixed'，重新整理就好，不必清快取。\n *   網址帶 _r 的請求 Service Worker 不經手（見 service-worker.ts），所以拿到的一定是主機上的。\n */\nexport async function repairAssets(page: string, code: string = last, d: RepairDeps = {}): Promise<'fixed' | 'newer' | 'failed'> {\n  const { f = fetch, now = Date.now, each = 8000, total = 25_000, stores = swStores } = d;\n  if (repairing) return 'failed';\n"
   ],
   [
    "\n  try {\n    const end = now() + total;\n    let sent = 0;\n    /** 抓一份；時間到就中斷那個請求，連讀內容的時間也算。 */\n    const get = async (u: string, cache: RequestCache): Promise<ArrayBuffer | null> => {\n      if (++sent > REPAIR_MAX || now() >= end) return null;\n      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));\n      try { const r = await f(u, { cache, signal: c.signal }); return r.ok ? await r.arrayBuffer() : null; } catch { return null; } finally { clearTimeout(t); }\n    };\n    const raw = await get(new URL('asset-hash.json?_r=' + now(), page).href, 'no-store');\n    if (!raw) return 'failed';\n    const man = JSON.parse(new TextDecoder().decode(raw)) as AssetHashes;   // 不是我們的檔案（例：免費 Wi-Fi 的登入頁）⇒ 解析失敗 ⇒ failed\n    if (typeof man?.v !== 'string' || !man.files || typeof man.files !== 'object') return 'failed';\n    if (man.v !== version) return 'newer';\n    const root = new URL('_app/immutable/', page).href, want = new Set<string>();\n    const add = (n: string, deep: boolean) => { const e = man.files[n]; if (!e || want.has(n)) return; want.add(n); if (deep) e[1].forEach((x) => add(x, true)); };\n    const bad = /^L ([\\w./-]+)$/.exec(code)?.[1];\n    if (bad) { if (!man.files[bad]) return 'failed'; add(bad, true); }\n    for (const u of loaded()) if (u.startsWith(root)) add(u.slice(root.length).split('?')[0], false);\n    const kept = await stores().catch(() => [] as Cache[]);\n    let mended = 0;\n    const fix = async (n: string): Promise<boolean> => {\n      const u = root + n, good = async (b: ArrayBuffer | null) => !!b && (await hashOf(b)) === man.files[n][0];\n      const own: Cache[] = [];\n      let ok = true;\n      for (const c of kept) { const r = await c.match(u); if (r) { own.push(c); if (!(await good(await r.arrayBuffer()))) ok = false; } }\n      // 指名壞掉的那一檔一定重抓一次：Service Worker 那份是好的，也可能是瀏覽器自己那份壞了\n      if (n !== bad && own.length && ok) return true;                       // 存著的是好的\n      if (n !== bad && !own.length && await good(await get(u, 'default'))) return true;   // 沒存：瀏覽器自己的那一份是好的（沒有就順便抓好）\n      let b = await get(u, 'reload');\n      if (!(await good(b)) && own.length) b = await get(u + '?_r=1', 'reload');   // 還在用舊的 Service Worker ⇒ 換個網址才繞得過\n      if (!b || !(await good(b))) return false;\n      for (const c of own) await c.put(u, new Response(b, { headers: { 'content-type': n.endsWith('.css') ? 'text/css' : 'text/javascript' } }));   // 寫不進去會丟例外 ⇒ failed\n      mended++;\n      return true;\n    };\n    const run = async (names: string[]): Promise<boolean> => {\n      for (let i = 0; i < names.length; i += 6) if ((await Promise.all(names.slice(i, i + 6).map(fix))).some((x) => !x)) return false;\n      return true;\n    };\n    if (!(await run([...want]))) return 'failed';\n    if (!bad && !mended && !(await run(Object.keys(man.files).filter((n) => !want.has(n))))) return 'failed';\n    return 'fixed';\n  } catch { return 'failed'; } finally { repairing = false; }\n}\n",
    "\n  try {\n    const end = now() + total, seen = new Set<string>(), kept = await stores().catch(() => [] as Cache[]);\n    /** 抓一份；時間到就中斷那個請求。回 null＝抓不到、404＝主機上沒有。 */\n    const get = async (u: string, html = false): Promise<string | 404 | null> => {\n      const c = new AbortController(), t = setTimeout(() => c.abort(), Math.max(0, Math.min(each, end - now())));\n      try {\n        const r = await f(u, { cache: 'reload', signal: c.signal });\n        if (r.status === 404) return 404;\n        if (!r.ok || (!html && !/javascript|css/.test(r.headers.get('content-type') ?? ''))) return null;\n        return await r.text();\n      } catch { return null; } finally { clearTimeout(t); }\n    };\n    /** 重抓一個程式檔。壞檔可能同時存在兩個地方：Service Worker 的、瀏覽器自己的（認原網址）⇒ 兩邊都要換掉，只換一邊重新整理後還是壞的（審查實測）。\n     *  Service Worker 有存 ⇒ 先繞過它抓到好的，才拿掉它那一份、用原網址再抓一次（瀏覽器自己的才會更新），最後放回去；第二次抓不到就放第一次的，不會少一份。 */\n    const grab = async (u: string): Promise<string | 404 | null> => {\n      const own: Cache[] = [];\n      for (const c of kept) if (await c.match(u).catch(() => undefined)) own.push(c);\n      let t = await get(own.length ? u + '?_r=1' : u);\n      if (typeof t === 'string' && own.length) {\n        for (const c of own) await c.delete(u).catch(() => false);\n        const again = await get(u);\n        if (typeof again === 'string') t = again;\n      }\n      if (typeof t === 'string') for (const c of own) await c.put(u, new Response(t, { headers: { 'content-type': u.endsWith('.css') ? 'text/css' : 'text/javascript' } })).catch(() => { /* 空間不足：存著的還是舊的那份 */ });\n      return t;\n    };\n    const home = await get(page + '?_r=' + now(), true);   // 不重複的參數：不然會拿到存著的舊首頁，誤以為主機正常\n    if (typeof home !== 'string') return 'failed';\n    // HTML 裡的寫法是 \"./_app/immutable/…\" 或 href=\"/_app/…\"\n    const list = [...new Set([...home.matchAll(/[\\w./-]*_app\\/immutable\\/[\\w./-]+\\.(?:js|css)/g)].map((m) => new URL(m[0], page).href))];\n    if (!list.some((u) => u.includes('/entry/'))) return 'failed';   // 不是我們的首頁（例：免費 Wi-Fi 的登入頁）\n    const name = /^L ((?:nodes|chunks|entry|assets)\\/[\\w.-]+)$/.exec(code)?.[1];\n    let wave = list;\n    if (name) {\n      const u = new URL('_app/immutable/' + name, page).href, t = await grab(u);\n      seen.add(u);\n      if (t === null) return 'failed';\n      if (t === 404) {\n        const refs = new Set<string>();\n        for (const e of list.filter((x) => x.includes('/entry/') && x.endsWith('.js'))) { const b = await get(e + '?_r=1'); if (typeof b !== 'string') return 'failed'; refs.add(e); referencedAssets(b, e).forEach((x) => refs.add(x)); }\n        return refs.has(u) ? 'failed' : 'newer';   // 新首頁還在用它卻抓不到 ⇒ 主機缺檔，換新版也沒用\n      }\n      wave = referencedAssets(t, u);\n    }\n    while (wave.length) {\n      const next = new Set<string>();\n      for (let i = 0; i < wave.length;) {\n        if (now() >= end) return 'failed';\n        const room = REPAIR_MAX - seen.size;\n        if (room <= 0) return 'fixed';   // 到上限了：抓過的都是好的\n        const part: string[] = [];\n        while (i < wave.length && part.length < Math.min(6, room)) { const u = wave[i++]; if (!seen.has(u)) { seen.add(u); part.push(u); } }\n        const got = await Promise.all(part.map(grab));\n        if (got.some((t) => typeof t !== 'string')) return 'failed';\n        got.forEach((t, k) => { if (part[k].endsWith('.js')) referencedAssets(t as string, part[k]).forEach((x) => next.add(x)); });\n      }\n      wave = [...next].filter((u) => !seen.has(u));\n    }\n    return 'fixed';\n  } finally { repairing = false; }\n}\n"
   ],
   [
    "\n}\n/** 開始修之前就記：修到一半被關掉、被打斷也算用掉這一次，不會一直重來。記不下來 ⇒ 回 false，不自動修。 */\nexport function markRescued(now = Date.now()): boolean {\n",
    "\n}\n/** 修完（成敗都算）才記：太早記，被重新整理打斷就等於沒救過。記不下來 ⇒ 回 false，不自動重新整理。 */\nexport function markRescued(now = Date.now()): boolean {\n"
   ]
  ]
 },
 "src/lib/notify.ts": {
  "marker": "\n      clearCommunityDirty();\n      if (who && readKey(KEY_FRIEND_INVITE + ':' + who) === null) { const p = (await api('/push/prefs')) as { friendInvite?: boolean } | null; if (typeof p?.friendInvite === 'boolean') keepFriendInvite(p.friendInvite, who); }   // ⭐v6.777 只有「上次沒存成、而且這個帳號在這台還沒讀過」才多讀這一次\n      return on;\n",
  "pairs": [
   [
    "\n      clearCommunityDirty();\n      if (who && readKey(KEY_FRIEND_INVITE + ':' + who) === null) { const p = (await api('/push/prefs')) as { friendInvite?: boolean } | null; if (typeof p?.friendInvite === 'boolean') keepFriendInvite(p.friendInvite, who); }   // ⭐v6.777 只有「上次沒存成、而且這個帳號在這台還沒讀過」才多讀這一次\n      return on;\n",
    "\n      clearCommunityDirty();\n      return on;\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.777';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.777';\n",
    "\n */\nexport const VERSION = '6.776';\n"
   ]
  ]
 },
 "src/routes/+error.svelte": {
  "marker": "\n    busy = true;\n    if (!markRescued() && auto) { busy = false; return; }   // 記不住已經修過 ⇒ 不自動修，免得一直重來\n    const r = await repairAssets(new URL(base + '/', location.href).href).catch(() => 'failed' as const);\n    if (r === 'failed' && auto) { busy = false; return; }   // 沒修好 ⇒ 不自動重新整理\n    if (r === 'newer') await hardRefreshNow(); else location.reload();\n",
  "pairs": [
   [
    "\n    busy = true;\n    if (!markRescued() && auto) { busy = false; return; }   // 記不住已經修過 ⇒ 不自動修，免得一直重來\n    const r = await repairAssets(new URL(base + '/', location.href).href).catch(() => 'failed' as const);\n    if (r === 'failed' && auto) { busy = false; return; }   // 沒修好 ⇒ 不自動重新整理\n    if (r === 'newer') await hardRefreshNow(); else location.reload();\n",
    "\n    busy = true;\n    const r = await repairAssets(new URL(base + '/', location.href).href).catch(() => 'failed' as const);\n    if ((!markRescued() || r === 'failed') && auto) { busy = false; return; }   // 沒修好、或記不住已經修過 ⇒ 不自動重新整理\n    if (r === 'newer') await hardRefreshNow(); else location.reload();\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, friendGoCanStore, hubBusy, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n",
  "pairs": [
   [
    "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, friendGoCanStore, hubBusy, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n",
    "\n  import FriendInvitePref from '$lib/friends/FriendInvitePref.svelte';   // ⭐v6.774\n  import { friendGo, friendGoNavigate, hubBusy, NO_STORE_MSG, setFriendGoHost, takeFriendGo, type FriendGo } from '$lib/friends/friend-go';\n  import { sendRoomInvite, acceptRoomInvite, cancelRoomInvite } from '$lib/friends/friends-api';\n"
   ],
   [
    "\n        const poll = async () => {\n          const _u0 = firebaseUser;\n          try {\n",
    "\n        const poll = async () => {\n          const _u0 = firebaseUser?.uid;\n          try {\n"
   ],
   [
    "\n            ingestEventInvites(r?.inv, _ivt);\n            if (isTournament || firebaseUser !== _u0) return;   // ⭐v6.776 等待期間換了帳號或到錦標賽頁 ⇒ 這一份是舊的\n            friendEvSeen = true;\n",
    "\n            ingestEventInvites(r?.inv, _ivt);\n            if (isTournament || firebaseUser?.uid !== _u0) return;   // ⭐v6.776 等待期間換了帳號或到錦標賽頁 ⇒ 這一份是舊的\n            friendEvSeen = true;\n"
   ],
   [
    "\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n    return () => { inviteKept = null; sentInvites = []; setRoomInviteProbe(null); };   // 換了帳號 ⇒ 上一個人的邀請不可以留下\n  });\n",
    "\n    setRoomInviteProbe(on ? myRoomInviteKey : null);\n    return () => { inviteKept = null; setRoomInviteProbe(null); };   // 換了帳號 ⇒ 上一個人的邀請不可以留下\n  });\n"
   ],
   [
    "\n  function friendBlocked(): string { return onlineLoading || friendBusy ? '正在處理中，請稍候。' : friendWhere(); }\n  /** ⭐v6.777 站長：對戰中也收得到推播，要不要離開去好友那裡由玩家決定（一般對戰、積分賽、錦標賽都一樣）。\n   *  記「玩家剛剛同意放下的是哪一局（here）、哪一場在等他的錦標賽（due）」，只在接受那一次有效；期間換了房、輪到另一場比賽都不算同意過。 */\n  let friendLeaveOk: { here: string; due: string; play: string } | null = null;\n  /** 上一次接受成功的邀請是哪一間（同一則推播再點一次 ⇒ 已經在裡面了，不可以把自己踢出去）。 */\n  let friendDone = { id: '', room: '' };\n  /** 我現在在哪一間（錦標賽對戰／觀戰、一般與積分賽房間）；大廳、打 AI、同機、看回放 ⇒ 空字串。 */\n  function friendHere(): string {\n    if (isTReplay) return '';\n    if (isTournament) return tStep === 'lobby' ? '' : 't:' + (isTournSpectator ? 's:' + tSpectateRoom : tActiveRoom);\n    return mode === 'online' && (!!game || onlineStep === 'room') ? 'c:' + roomCode : '';\n  }\n  /** 等我去打的那一場錦標賽（已經開放進場、還沒打完）；沒有 ⇒ 空字串。 */\n  function friendDue(): string { return tAlertReady || friendTournReady() ? String((isTournament ? tMyMatch : tAlertMatch)?.matchId ?? '?') : ''; }\n  /** 同上，但不看「我自己這個流程正在跑」（跳出確認視窗之後重新檢查用）。 */\n",
    "\n  function friendBlocked(): string { return onlineLoading || friendBusy ? '正在處理中，請稍候。' : friendWhere(); }\n  /** 同上，但不看「我自己這個流程正在跑」（跳出確認視窗之後重新檢查用）。 */\n"
   ],
   [
    "\n    if (!firebaseUser || isAnonymous) return '請先登入。';\n    const due = friendDue(), here = friendHere();\n    if (due && due !== friendLeaveOk?.due) return '你有一場錦標賽對戰正在進行，請先完成比賽。';\n    if (cmBusy || cmActive || cmRoomOverlay || rkHandoffWait || hubBusy($matchView)) return '正在配對中，請先取消配對。';\n",
    "\n    if (!firebaseUser || isAnonymous) return '請先登入。';\n    if (tAlertReady || friendTournReady()) return '你有一場錦標賽對戰正在進行，請先完成比賽。';\n    if (cmBusy || cmActive || cmRoomOverlay || rkHandoffWait || hubBusy($matchView)) return '正在配對中，請先取消配對。';\n"
   ],
   [
    "\n    // 打 AI、同機、看回放不算（接受邀請前會先問要不要結束）；真人對戰、觀戰、房間、等待進場才擋\n    if (here && here !== friendLeaveOk?.here) return '你正在房間或對戰中，請先離開。';\n    const play = friendPlaying() ? game!.id : '';\n    if (here && play && play !== friendLeaveOk?.play) return '對戰已經開始，所以沒有離開。打完後邀請還沒過期的話會再出現。';   // 同意的是離開等待房、或上一局\n    return '';\n",
    "\n    // 打 AI、同機、看回放不算（接受邀請前會先問要不要結束）；真人對戰、觀戰、房間、等待進場才擋\n    if (!isTReplay && (isTournament ? tStep !== 'lobby' : mode === 'online' && (!!game || onlineStep === 'room'))) return '你正在房間或對戰中，請先離開。';\n    return '';\n"
   ],
   [
    "\n  async function friendRun(g: FriendGo) {\n    if (g.own) friendLeaveOk = { here: '', due: g.due ?? '', play: '' };   // ⭐v6.777 換頁前已經同意過先不去打那一場\n    const why = friendBlocked(), uid0 = firebaseUser?.uid;\n    if (why) { friendLeaveOk = null; friendUnseat(g); void uiAlert(why); return; }   // 換頁前坐下的座位也要還\n    if (g.act === 'twatch') {\n",
    "\n  async function friendRun(g: FriendGo) {\n    const why = friendBlocked(), uid0 = firebaseUser?.uid;\n    if (why) { friendUnseat(g); void uiAlert(why); return; }   // 換頁前坐下的座位也要還\n    if (g.act === 'twatch') {\n"
   ],
   [
    "\n    if (!FRIEND_SEAT_OK) { void uiAlert(FRIEND_NO_SEAT_MSG); return; }\n    if (g.own) { try { await friendTake(g, g.own); } finally { friendLeaveOk = null; } return; }\n    mode = 'online'; onlineStep = 'join';\n",
    "\n    if (!FRIEND_SEAT_OK) { void uiAlert(FRIEND_NO_SEAT_MSG); return; }\n    if (g.own) { await friendTake(g, g.own); return; }\n    mode = 'online'; onlineStep = 'join';\n"
   ],
   [
    "\n  }\n  /** back：上一次已經送出「坐下」、只是回應沒回來 ⇒ 這次看到自己剛好坐在那個位子，才算「這一次坐下的」。 */\n  type SeatKey = { made?: number; by?: string; back?: SeatOwn };\n  type SeatGot = { as: 'player' | 'watch'; room: Room; own?: SeatOwn; fresh: boolean };\n",
    "\n  }\n  /** retry：上一次可能已經坐下、只是回應沒回來 ⇒ 這次看到自己坐著，也算「這一次坐下的」。 */\n  type SeatKey = { made?: number; by?: string; retry?: boolean };\n  type SeatGot = { as: 'player' | 'watch'; room: Room; own?: SeatOwn; fresh: boolean };\n"
   ],
   [
    "\n  let seatAgain = false;\n  /** ⭐v6.777 上一次失敗時，有沒有可能其實已經坐下了（真的送出過才有值；讀房間就失敗、本來就坐著 ⇒ 沒有）。 */\n  let seatLeft: SeatOwn | undefined;\n  /** 換頁帶過來的座位不用了 ⇒ 只還「這一次才坐下」的。 */\n",
    "\n  let seatAgain = false;\n  /** 換頁帶過來的座位不用了 ⇒ 只還「這一次才坐下」的。 */\n"
   ],
   [
    "\n      if (!r) { void uiAlert('這個房間已經關閉了'); return; }\n      // ⭐v6.777 等待期間在別的分頁換了位子 ⇒ 不接手、也不動那個位子\n      if (r.idx !== own.at || (g.act === 'watch') !== (r.idx >= 2)) { void uiAlert('你在這間房的座位已經換了，請從大廳回到房間。'); return; }\n      friendShow(code, r.idx);\n",
    "\n      if (!r) { void uiAlert('這個房間已經關閉了'); return; }\n      friendShow(code, r.idx);\n"
   ],
   [
    "\n    startRoomSubscription();\n  }\n",
    "\n    startRoomSubscription();\n    if (idx === 0 || idx === 1) setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n  }\n"
   ],
   [
    "\n    const uid0 = firebaseUser?.uid;\n    seatAgain = false; seatLeft = exp.back;\n    const note: { own?: SeatOwn } = {};\n    try {\n",
    "\n    const uid0 = firebaseUser?.uid;\n    seatAgain = false;\n    try {\n"
   ],
   [
    "\n      if (w) { seatAgain = true; void uiAlert(w); return null; }\n      const room = await joinRoom(code, myName.trim() || '玩家', want, { made: exp.made, by: exp.by, first: _readLastFirstPref(), note });\n      const b = exp.back, fresh = room.fresh === true || (!!b && !!room.own && b.uid === room.own.uid && b.made === room.own.made && b.at === room.own.at);\n      const late = friendStill(uid0);   // 入座那一發在路上時輪到比賽、配對成立或換了帳號 ⇒ 把座位還回去\n      if (late) { seatAgain = true; seatLeft = undefined; if (fresh) void undoSeat(code, room.own); void uiAlert(late); return null; }   // 只還「這一次坐下的那個座位」\n      return { as: want, room, own: room.own, fresh };\n    } catch (e: any) {\n      const msg = String(e?.message ?? '進房失敗');\n      if (want !== 'player' || msg !== SEAT_FULL_MSG) { seatAgain = seatRetryable(e); seatLeft = seatAgain ? note.own ?? exp.back : undefined; void uiAlert(/max retries/.test(msg) ? '房間忙碌中，請再按一次。' : msg); return null; }\n      if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return null;\n",
    "\n      if (w) { seatAgain = true; void uiAlert(w); return null; }\n      const room = await joinRoom(code, myName.trim() || '玩家', want, exp);\n      const late = friendStill(uid0);   // 入座那一發在路上時輪到比賽、配對成立或換了帳號 ⇒ 把座位還回去\n      if (late) { seatAgain = true; if (room.fresh || exp.retry) void undoSeat(code, room.own); void uiAlert(late); return null; }   // 只還「這一次坐下的那個座位」\n      return { as: want, room, own: room.own, fresh: room.fresh === true || exp.retry === true };\n    } catch (e: any) {\n      const msg = String(e?.message ?? '進房失敗');\n      if (want !== 'player' || msg !== SEAT_FULL_MSG) { seatAgain = seatRetryable(e); void uiAlert(/max retries/.test(msg) ? '房間忙碌中，請再按一次。' : msg); return null; }\n      if (!(await uiConfirm('對戰位已滿，要改成觀戰嗎？', { okText: '👁 觀戰' }))) return null;\n"
   ],
   [
    "\n      startRoomSubscription();\n      { const p = _readLastFirstPref(); if (p !== 'random') setSeatFirstChoice(code, p, own?.made).catch(() => { /* best-effort */ }); }   // 新房預設就是隨機\n      setIdleTimeout(code, _readLastIdle()).catch(() => { /* best-effort */ });\n",
    "\n      startRoomSubscription();\n      setSeatFirstChoice(code, _readLastFirstPref()).catch(() => { /* best-effort */ });\n      setIdleTimeout(code, _readLastIdle()).catch(() => { /* best-effort */ });\n"
   ],
   [
    "\n    if (mutual) inviteDismissed = new Map([...inviteDismissed].filter((x) => x[0] !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (!sameRoom(code, own?.made)) return;\n    // 只有「還是只有我一個人」才收掉；剛好有人進來 ⇒ 房間留著，只說明沒送出去\n    if (await closeRoomIfAlone(code, own)) await friendLeave(code, uid0, mutual ? '' : g.from, mutual ? '' : err, own?.made);\n    else if (sameRoom(code, own?.made)) void uiAlert(err);\n  }\n  /** ⭐v6.777 畫面上還是「那一間」嗎：房號會被重複使用 ⇒ 連建立時間一起比（房間資料還沒到就只比房號）。 */\n  const roomMade = () => (roomData as { createdAt?: number } | null)?.createdAt;\n  function sameRoom(code: string, made?: number): boolean { const m = roomMade(); return !!code && roomCode === code && (!made || !m || m === made); }\n  /** 送出一筆邀請。回空字串＝成功；null＝等待期間換了帳號或離開了房間，這一筆作廢（呼叫端什麼都不要再做）；auto＝這間房是為了這筆邀請開的（沒有人接受就收掉），值是原本那一頁。 */\n  async function sendFriendInvite(fid: string, nick: string, kind: 'duel' | 'watch', auto?: string, own?: SeatOwn): Promise<string | null> {\n    const code = roomCode, made = own?.made ?? roomMade(), uid0 = firebaseUser?.uid;\n    const c = await friendCtx();\n    if ((code && !sameRoom(code, made)) || firebaseUser?.uid !== uid0) return null;\n    if (!c || !code) return '登入狀態已失效，請重新登入。';\n    const r = await sendRoomInvite(c, fid, code, kind);\n    if (!sameRoom(code, made) || firebaseUser?.uid !== c.uid) { if (r.ok) void cancelRoomInvite(c, r.data.id); return null; }   // 等待期間已經離開房間或換了帳號\n    friendMutual = !r.ok && r.code === 'friends-rinv-mutual' ? r.id ?? '' : '';\n",
    "\n    if (mutual) inviteDismissed = new Map([...inviteDismissed].filter((x) => x[0] !== mutual));   // 之前按過「先不要」也要重新跳出來\n    if (roomCode !== code) return;\n    // 只有「還是只有我一個人」才收掉；剛好有人進來 ⇒ 房間留著，只說明沒送出去\n    if (await closeRoomIfAlone(code, own)) await friendLeave(code, uid0, mutual ? '' : g.from, mutual ? '' : err);\n    else if (roomCode === code) void uiAlert(err);\n  }\n  /** 送出一筆邀請。回空字串＝成功；null＝等待期間換了帳號或離開了房間，這一筆作廢（呼叫端什麼都不要再做）；auto＝這間房是為了這筆邀請開的（沒有人接受就收掉），值是原本那一頁。 */\n  async function sendFriendInvite(fid: string, nick: string, kind: 'duel' | 'watch', auto?: string, own?: SeatOwn): Promise<string | null> {\n    const code = roomCode, uid0 = firebaseUser?.uid;\n    const c = await friendCtx();\n    if (roomCode !== code || firebaseUser?.uid !== uid0) return null;\n    if (!c || !code) return '登入狀態已失效，請重新登入。';\n    const r = await sendRoomInvite(c, fid, code, kind);\n    if (roomCode !== code || firebaseUser?.uid !== c.uid) { if (r.ok) void cancelRoomInvite(c, r.data.id); return null; }   // 等待期間已經離開房間或換了帳號\n    friendMutual = !r.ok && r.code === 'friends-rinv-mutual' ? r.id ?? '' : '';\n"
   ],
   [
    "\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, auto, own, made }];\n    return '';\n",
    "\n    friendNow = Date.now();\n    sentInvites = [...sentInvites.filter((x) => !(x.fid === fid && x.kind === kind)), { id: r.data.id, fid, nick, kind, room: code, expAt: friendNow + r.data.ttlSec * 1000, auto, own }];\n    return '';\n"
   ],
   [
    "\n  /** 收掉為了邀請開的房，回到原本那一頁。 */\n  async function friendLeave(code: string, uid: string | undefined, from?: string, why = '', made?: number) {\n    if (!sameRoom(code, made) || firebaseUser?.uid !== uid) return;   // ⭐v6.776 畫面已經是別間房或別的帳號 ⇒ 不動\n    await leaveOnlineGame();\n",
    "\n  /** 收掉為了邀請開的房，回到原本那一頁。 */\n  async function friendLeave(code: string, uid: string | undefined, from?: string, why = '') {\n    if (roomCode !== code || firebaseUser?.uid !== uid) return;   // ⭐v6.776 畫面已經是別間房或別的帳號 ⇒ 不動\n    await leaveOnlineGame();\n"
   ],
   [
    "\n    dropInvites((y) => y.id === x.id);\n    if (x.auto && roomData?.status === 'lobby' && !friendOppSeated) { const u = firebaseUser?.uid; if (await closeRoomIfAlone(x.room, x.own)) await friendLeave(x.room, u, x.auto, '', x.made); }\n  }\n",
    "\n    dropInvites((y) => y.id === x.id);\n    if (x.auto && roomData?.status === 'lobby' && !friendOppSeated) { const u = firebaseUser?.uid; if (await closeRoomIfAlone(x.room, x.own)) await friendLeave(x.room, u, x.auto); }\n  }\n"
   ],
   [
    "\n    untrack(() => {\n      dropInvites((x) => x.room !== code || !sameRoom(code, x.made) || (x.kind === 'duel' && started));\n      // 對戰位坐滿：只在畫面上收起；不向伺服器取消，晚一步的人才會看到「要改成觀戰嗎」\n",
    "\n    untrack(() => {\n      dropInvites((x) => x.room !== code || (x.kind === 'duel' && started));\n      // 對戰位坐滿：只在畫面上收起；不向伺服器取消，晚一步的人才會看到「要改成觀戰嗎」\n"
   ],
   [
    "\n      const a = over.find((x) => x.auto);\n      if (a && !sentInvites.some((x) => x.expAt > now)) { const u = firebaseUser?.uid; void closeRoomIfAlone(a.room, a.own).then(async (closed) => { if (closed) await friendLeave(a.room, u, a.auto, '對方沒有回應，房間已關閉。', a.made); }); }\n    });\n",
    "\n      const a = over.find((x) => x.auto);\n      if (a && !sentInvites.some((x) => x.expAt > now)) { const u = firebaseUser?.uid; void closeRoomIfAlone(a.room, a.own).then(async (closed) => { if (closed) await friendLeave(a.room, u, a.auto, '對方沒有回應，房間已關閉。'); }); }\n    });\n"
   ],
   [
    "\n\n  /** 坐好了 ⇒ 帶著座位換到對戰大廳；換不了就把這次坐下的還回去。 */\n  function friendMove(room: string, r: SeatGot) {\n    if (!friendGoNavigate({ act: r.as === 'watch' ? 'watch' : 'join', room, gated: true, own: r.own, fresh: r.fresh, due: friendLeaveOk?.due || undefined })) { if (r.fresh) void undoSeat(room, r.own); void uiAlert(NO_STORE_MSG); }\n  }\n  /** 正在打、還沒分出勝負（離開算投降）。 */\n  const friendPlaying = () => !!friendHere() && !!game && canAct && game.phase !== 'game-over';\n  /** 玩家同意之後離開目前這一間，跟畫面上的「投降離開／離開觀戰」走同一套；積分賽不回積分賽頁（要去好友房）。 */\n  async function friendQuit() {\n    if (isTournament) { if (isTournSpectator) tLeaveSpectate(); else if (friendPlaying()) await tForfeitAndLeave(); else tLeaveMatch(); return; }\n    rkStay = true;\n    try { await leaveOnlineGame(friendPlaying() ? game!.id : undefined); } finally { rkStay = false; }\n  }\n  /** 接受邀請。先問伺服器（還有效嗎、位子還在嗎），成功了才離開目前這一局。 */\n",
    "\n\n  /** 接受邀請。先問伺服器（還有效嗎、位子還在嗎），成功了才離開目前這一局。 */\n"
   ],
   [
    "\n    friendBusy = true;\n    const ok = friendLeaveOk;\n    try { if (await casualVerGate('accept:' + id, async () => { friendLeaveOk = ok; try { await acceptFriendCommit(id, uid0); } finally { friendLeaveOk = null; } })) return; } finally { friendBusy = false; }\n    await acceptFriendCommit(id, uid0);\n",
    "\n    friendBusy = true;\n    try { if (await casualVerGate('accept:' + id, () => acceptFriendCommit(id, uid0))) return; } finally { friendBusy = false; }\n    await acceptFriendCommit(id, uid0);\n"
   ],
   [
    "\n    friendBusy = true;\n    const back = inviteKept?.id === id ? inviteKept.seat?.own : undefined;\n    let to: { roomId: string; as: 'player' | 'watch'; made: number; by: string } | null = null, uid0 = '';\n",
    "\n    friendBusy = true;\n    const retry = inviteKept?.id === id && !!inviteKept.seat;\n    let to: { roomId: string; as: 'player' | 'watch'; made: number; by: string } | null = null, uid0 = '';\n"
   ],
   [
    "\n      to = r.data;\n      friendDone = { id, room: to.roomId.toUpperCase() };\n    } finally { friendBusy = false; }\n",
    "\n      to = r.data;\n    } finally { friendBusy = false; }\n"
   ],
   [
    "\n    if (now) { inviteKeep(inv); void uiAlert(now); return; }\n    const exp: SeatKey = { made: to.made, by: to.by, ...(back ? { back } : null) };\n    const ok = friendLeaveOk, from = friendHere();\n    if (from === 'c:' + to.roomId.toUpperCase()) {   // 就是現在這一間 ⇒ 絕對不可以離開；頂多從觀戰位換到對戰位\n      if (!sameRoom(to.roomId.toUpperCase(), to.made)) { inviteKeep(inv); void uiAlert('這個房號剛換成新的房間，請稍候再試一次。'); return; }   // 畫面還是同房號的舊房\n      if (to.as === 'watch' || (mySeatIdx >= 0 && mySeatIdx < 2)) { void uiAlert('你已經在這個房間裡了。'); return; }\n      friendBusy = true;\n      try {\n        const r = await friendSeat(to.roomId, 'player', exp);\n        if (!r) { if (seatAgain && firebaseUser?.uid === uid0) inviteKeep(seatLeft ? { ...inv, seat: { code: to.roomId, own: seatLeft } } : inv); }\n        else if (r.own && friendHere() === from) friendShow(to.roomId.toUpperCase(), findMySeatIdx(r.room.seats ?? [], r.own.uid));\n      } finally { friendBusy = false; }\n      return;\n    }\n    // 要換頁才能過去的：先確定這個瀏覽器記得住座位，免得比賽都離開了才發現換不了頁\n    if ((isTournament || isTReplay || game) && !(ok && from && !isTournament) && !friendGoCanStore()) { void uiAlert(NO_STORE_MSG); return; }\n    if (ok && from && from === ok.here) {   // ⭐v6.777 玩家同意離開目前這間 ⇒ 先坐下，成功才離開；沒坐成就繼續原本那一局\n      friendBusy = true;\n      try {\n        const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n        if (!r) { if (seatAgain && firebaseUser?.uid === uid0) inviteKeep(seatLeft ? { ...inv, seat: { code: to.roomId, own: seatLeft } } : inv); return; }\n        if (friendHere() === from) await friendQuit();\n        const late = friendStill(uid0);   // 離開那一發在路上時輪到另一場比賽或換了帳號\n        if (late) { if (r.fresh) void undoSeat(to.roomId, r.own); void uiAlert(late); return; }\n        if (isTournament) { friendMove(to.roomId, r); return; }\n        friendShow(to.roomId.toUpperCase(), r.own ? findMySeatIdx(r.room.seats ?? [], r.own.uid) : -1);\n      } finally { friendBusy = false; }\n      return;\n    }\n    if (!isTournament && !isTReplay && !game) {   // 在大廳 ⇒ 原地進房\n",
    "\n    if (now) { inviteKeep(inv); void uiAlert(now); return; }\n    const exp: SeatKey = { made: to.made, by: to.by, ...(retry ? { retry } : null) };\n    if (!isTournament && !isTReplay && !game) {   // 在大廳 ⇒ 原地進房\n"
   ],
   [
    "\n      if (!myName.trim()) myName = '玩家';\n      if (!(await friendEnter(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp)) && seatAgain && firebaseUser?.uid === uid0) inviteKeep(seatLeft ? { ...inv, seat: { code: to.roomId, own: seatLeft } } : inv);\n      return;\n",
    "\n      if (!myName.trim()) myName = '玩家';\n      if (!(await friendEnter(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp)) && seatAgain && firebaseUser?.uid === uid0) inviteKeep({ ...inv, seat: { code: to.roomId, own: { uid: myUid ?? '', made: to.made } } });\n      return;\n"
   ],
   [
    "\n      const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      if (!r) { if (seatAgain && firebaseUser?.uid === uid0) inviteKeep(seatLeft ? { ...inv, seat: { code: to.roomId, own: seatLeft } } : inv); return; }\n      friendMove(to.roomId, r);\n    } finally { friendBusy = false; }\n",
    "\n      const r = await friendSeat(to.roomId, to.as === 'watch' ? 'watch' : 'player', exp);\n      if (!r) { if (seatAgain && firebaseUser?.uid === uid0) inviteKeep({ ...inv, seat: { code: to.roomId, own: { uid: myUid ?? '', made: to.made } } }); return; }\n      if (!friendGoNavigate({ act: r.as === 'watch' ? 'watch' : 'join', room: to.roomId, gated: true, own: r.own, fresh: r.fresh })) { if (r.fresh) void undoSeat(to.roomId, r.own); void uiAlert(NO_STORE_MSG); }\n    } finally { friendBusy = false; }\n"
   ],
   [
    "\n    untrack(() => {\n      if (x.finv) { void friendFromPush(x.finv); return; }\n      const g = takeFriendGo(firebaseUser!.uid);\n",
    "\n    untrack(() => {\n      if (x.finv) { void acceptFriendInvite(x.finv); return; }\n      const g = takeFriendGo(firebaseUser!.uid);\n"
   ],
   [
    "\n  async function friendFromPush(id: string) {\n    if (onlineLoading || friendBusy) { void uiAlert(friendBlocked()); return; }   // 上一則還在處理 ⇒ 不可以動到它的同意\n    const here = friendHere(), due = friendDue();\n    if (friendDone.id === id && here === 'c:' + friendDone.room) { void uiAlert('你已經在這個房間裡了。'); return; }\n    if (here || due) {   // ⭐v6.777 對戰、觀戰、房間裡，或有一場比賽在等我 ⇒ 由玩家決定\n      const playing = friendPlaying(), ok = { here, due, play: playing ? game!.id : '' }, rank = !isTournament && rkGame;\n      friendLeaveOk = ok; const why = friendBlocked(); friendLeaveOk = null;\n      if (why) { void uiAlert(why); return; }\n      // 後果全部講清楚：手上這一局、還有一場在等我的錦標賽（可能同時有）\n      const lines: string[] = [], own = isTournament && !!here && !isTournSpectator;\n      if (playing) lines.push(isTournament ? '錦標賽正在進行，現在離開會判輸這一場。' : rank ? '積分賽正在進行，現在離開算輸，會扣積分。' : '現在離開目前的對戰算投降。');\n      if (due && !(own && (playing || game?.phase === 'game-over'))) lines.push('你有一場錦標賽對戰等你進場，沒有進場會判輸。');\n      const lose = lines.length > 0;\n      if (!lose) lines.push('要離開目前的房間。');\n      if (!(await uiConfirm(lines.join('\\n') + '\\n確定要進入好友的房間嗎？', { okText: '離開並進房', cancelText: playing ? '繼續對戰' : '留在這裡', danger: lose }))) return;\n      if (onlineLoading || friendBusy) { void uiAlert(friendBlocked()); return; }\n      if (friendHere() === here && friendDue() === due) {\n        friendLeaveOk = ok;\n        try { await acceptFriendInvite(id); } finally { friendLeaveOk = null; }\n        return;\n      }\n    }\n    if (game && !friendBlocked() && !(await uiConfirm('要結束目前這一局，進入好友的房間嗎？', { okText: '結束並進房' }))) return;\n    await acceptFriendInvite(id);   // 一開始就會重新檢查；配對中、正在進場 ⇒ 說明不能進入\n  }\n  /** 點推播時這一頁開著：對戰中先問要不要離開；其餘直接接受。 */\n  function friendNotifyNav(url: string): boolean {\n",
    "\n  async function friendFromPush(id: string) {\n    if (game && !friendBlocked() && !(await uiConfirm('要結束目前這一局，進入好友的房間嗎？', { okText: '結束並進房' }))) return;\n    await acceptFriendInvite(id);   // 一開始就會重新檢查；真人對戰、觀戰中 ⇒ 說明不能進入\n  }\n  /** 點推播時這一頁開著：對戰中不換頁，只提示；其餘直接接受。 */\n  function friendNotifyNav(url: string): boolean {\n"
   ],
   [
    "\n    for (const r of releasableOldRooms(list, newCode, Date.now(), LOBBY_HOST_AWAY_MS)) {\n      void releaseLobbySeat(r.roomId, undefined, r.made).catch(() => false);   // best-effort：失敗就交給伺服器 5 分鐘後清掉\n    }\n    // ⭐v6.777 只拿掉這一批；等待期間才出現的別間房留著\n    const gone = new Set(list.map((r) => r.roomId));\n    myOldRoomsByUid = myOldRoomsByUid.filter((r) => !gone.has(r.roomId));\n    if (myEmailOldRoom && gone.has(myEmailOldRoom.roomId)) myEmailOldRoom = null;\n  }\n",
    "\n    for (const r of releasableOldRooms(list, newCode, Date.now(), LOBBY_HOST_AWAY_MS)) {\n      void releaseLobbySeat(r.roomId).catch(() => false);   // best-effort：失敗就交給伺服器 5 分鐘後清掉\n    }\n    myOldRoomsByUid = []; myEmailOldRoom = null;\n  }\n"
   ],
   [
    "\n    // <<< v6642-bracket-version\n    tMyMatch = null; tIsAdmin = false; _tBusyOp++; tBusy = false;   // ⭐v6.777 這兩個也是依帳號算的；在路上的進場／觀戰一律作廢\n    _profileBootUid = ''; profileSelf = null; profileModalTarget = null; profileModalPreview = null; battleSeatAvatars = [null, null]; battleSeatFrames = [null, null]; _battleAvRoomKey = '';\n",
    "\n    // <<< v6642-bracket-version\n    _profileBootUid = ''; profileSelf = null; profileModalTarget = null; profileModalPreview = null; battleSeatAvatars = [null, null]; battleSeatFrames = [null, null]; _battleAvRoomKey = '';\n"
   ],
   [
    "\n\n  let _tEvSeq = 0, _tEvDone = 0;\n  async function tournLoadEvent() {\n",
    "\n\n  async function tournLoadEvent() {\n"
   ],
   [
    "\n    const _prevMatchId = (tMyMatch && tMyMatch.matchId) || '';\n    const _evUser = firebaseUser, _evNo = ++_tEvSeq;\n    try {\n",
    "\n    const _prevMatchId = (tMyMatch && tMyMatch.matchId) || '';\n    try {\n"
   ],
   [
    "\n      const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n      ingestEventInvites(r?.inv, _ivt);\n      if (firebaseUser !== _evUser || _evNo < _tEvDone) return;   // ⭐v6.777 等待期間換了帳號（含同帳號重新登入）、或比較晚送的那一發已經先回來 ⇒ 這一份不採用\n      _tEvDone = _evNo;\n      friendEvSeen = true;\n      if (r && typeof r.serverNow === 'number') tClockOffset = r.serverNow - Date.now();\n",
    "\n      const r = await tApi('/event' + (_ivt.q && '?' + _ivt.q.slice(1)));\n      ingestEventInvites(r?.inv, _ivt); friendEvSeen = true;\n      if (r && typeof r.serverNow === 'number') tClockOffset = r.serverNow - Date.now();\n"
   ],
   [
    "\n  // 進入我本輪的對戰（伺服器建/取對戰房，鎖定的牌組）\n  /** ⭐v6.777 進場、觀戰各自的序號：舊的那一次晚回來，不可以解除新的那一次的「處理中」。 */\n  let _tBusyOp = 0;\n  async function tEnterMatch() {\n    tError = ''; tBusy = true; const _op = ++_tBusyOp, _u = firebaseUser;\n    const stale = () => _op !== _tBusyOp || firebaseUser !== _u;   // 等待期間登出、換人 ⇒ 這一份作廢\n    const drop = () => { if (_op === _tBusyOp && tStep === 'waiting') tStep = 'lobby'; };   // 從別的分頁登出（沒走 tournLogout）⇒ 不要停在等待進場\n    try {\n      const r = await tApi('/match/enter', {}, { timeoutMs: 20000 });  // v6.135 失敗會踢回大廳 → 放寬\n      if (stale()) return;\n      if (r.error) { tError = r.error; return; }\n",
    "\n  // 進入我本輪的對戰（伺服器建/取對戰房，鎖定的牌組）\n  async function tEnterMatch() {\n    tError = ''; tBusy = true;\n    try {\n      const r = await tApi('/match/enter', {}, { timeoutMs: 20000 });  // v6.135 失敗會踢回大廳 → 放寬\n      if (r.error) { tError = r.error; return; }\n"
   ],
   [
    "\n      const sst = await tApi(`/state?room=${tActiveRoom}&v=-1`, undefined, { timeoutMs: 20000 });  // v6.135 同上\n      if (stale()) { drop(); return; }\n      if (sst && sst.names) tSyntheticRoom(sst.seats, sst.names);\n",
    "\n      const sst = await tApi(`/state?room=${tActiveRoom}&v=-1`, undefined, { timeoutMs: 20000 });  // v6.135 同上\n      if (sst && sst.names) tSyntheticRoom(sst.seats, sst.names);\n"
   ],
   [
    "\n      startTournamentPoll();\n    } catch (e: any) { if (stale()) { drop(); return; } tError = '進場失敗：' + (e?.message ?? e); tStep = 'lobby'; }\n    finally { if (_op === _tBusyOp) tBusy = false; }\n  }\n",
    "\n      startTournamentPoll();\n    } catch (e: any) { tError = '進場失敗：' + (e?.message ?? e); tStep = 'lobby'; }\n    finally { tBusy = false; }\n  }\n"
   ],
   [
    "\n  let rkLeaving = $state(false), rkWent = false;\n  let rkStay = false;\n  function rkGoBack() {\n",
    "\n  let rkLeaving = $state(false), rkWent = false;\n  function rkGoBack() {\n"
   ],
   [
    "\n    if (tMyMatch && tMyMatch.roomId && tMyMatch.roomId === roomId) { return tEnterMatch(); }\n    tError = ''; tBusy = true; const _op = ++_tBusyOp, _spUser = firebaseUser;\n    try {\n",
    "\n    if (tMyMatch && tMyMatch.roomId && tMyMatch.roomId === roomId) { return tEnterMatch(); }\n    tError = ''; tBusy = true;\n    try {\n"
   ],
   [
    "\n      const sst = await tApi(`/spectate/state?room=${roomId}&v=-1`);\n      if (_op !== _tBusyOp || firebaseUser !== _spUser || !isTournSpectator || tSpectateRoom !== roomId || tStep !== 'waiting') return;   // ⭐v6.776 等待期間已經離開觀戰或換到別場\n      if (sst && sst.waiting && !sst.gameState) { tError = '這場對戰已結束或尚未開始，無法觀戰'; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tSpectateRoom = ''; mySeatIdx = -1; tStep = 'lobby'; return; }  // v5.937 殘留/已結束房快速失敗,不卡 waiting\n",
    "\n      const sst = await tApi(`/spectate/state?room=${roomId}&v=-1`);\n      if (!isTournSpectator || tSpectateRoom !== roomId || tStep !== 'waiting') return;   // ⭐v6.776 等待期間已經離開觀戰或換到別場\n      if (sst && sst.waiting && !sst.gameState) { tError = '這場對戰已結束或尚未開始，無法觀戰'; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tSpectateRoom = ''; mySeatIdx = -1; tStep = 'lobby'; return; }  // v5.937 殘留/已結束房快速失敗,不卡 waiting\n"
   ],
   [
    "\n      startSpectatePoll();\n    } catch (e: any) { if (_op !== _tBusyOp || firebaseUser !== _spUser || !isTournSpectator || tSpectateRoom !== roomId) return; tError = tournRoomLockText(e) ?? ('觀戰失敗：' + (e?.message ?? e)); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { if (_op === _tBusyOp) tBusy = false; }\n  }\n",
    "\n      startSpectatePoll();\n    } catch (e: any) { if (!isTournSpectator || tSpectateRoom !== roomId) return; tError = tournRoomLockText(e) ?? ('觀戰失敗：' + (e?.message ?? e)); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { tBusy = false; }\n  }\n"
   ],
   [
    "\n    notifyPerm = getNotifyPermission();\n    if (notifyEnabled) void (async () => { const u = firebaseUser; try { const r = await subscribePush(tApi); if (r.ok && firebaseUser === u) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ await refreshNotifyDiag(); } finally { _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a）玩家自己開啟後登記失敗 ⇒ 提醒要留著 */\n    else { _pushSubDone = false; void unsubscribePush(tApi); void refreshNotifyDiag(); }\n",
    "\n    notifyPerm = getNotifyPermission();\n    if (notifyEnabled) void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ await refreshNotifyDiag(); } finally { _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a）玩家自己開啟後登記失敗 ⇒ 提醒要留著 */\n    else { _pushSubDone = false; void unsubscribePush(tApi); void refreshNotifyDiag(); }\n"
   ],
   [
    "\n    if (!getNotifyEnabled() || getNotifyPermission() !== 'granted') return;\n    void (async () => { try { const r = await subscribePush(tApi); if (r.ok && firebaseUser === u) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步；⭐v6.777 換了帳號 ⇒ 不算新帳號的 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-b）先重讀再標記：不閃、也不被舊的成功紀錄蓋掉 */\n  });\n",
    "\n    if (!getNotifyEnabled() || getNotifyPermission() !== 'granted') return;\n    void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-b）先重讀再標記：不閃、也不被舊的成功紀錄蓋掉 */\n  });\n"
   ],
   [
    "\n    // v6.026：立即試一次；若此刻登入尚未就緒而失敗，上面依賴 firebaseUser 的 $effect 會補做。\n    if (notifyEnabled) void (async () => { const u = firebaseUser; try { const r = await subscribePush(tApi); if (r.ok && firebaseUser === u) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a） */\n  }\n",
    "\n    // v6.026：立即試一次；若此刻登入尚未就緒而失敗，上面依賴 firebaseUser 的 $effect 會補做。\n    if (notifyEnabled) void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a） */\n  }\n"
   ],
   [
    "\n    // ⭐v6.747 積分賽房 ⇒ 離開後回積分賽頁：等離房（棄賽）寫完再換頁，最多等 2 秒（整頁載入時換太早會把請求切斷）\n    const _rkStay = typeof rkStay !== 'undefined' && rkStay;   // ⭐v6.777 離開是為了去好友房 ⇒ 不回積分賽頁，也不要自動接回這一局\n    if (_rkStay) rkSetLive('');\n    const _rkBack = !_rkStay && (typeof rkRoomCode !== 'undefined') && !!rkRoomCode && rkRoomCode === roomCode;\n    if (_rkBack) { rkLeaving = true; rkWent = false; setTimeout(rkGoBack, 2000); }\n",
    "\n    // ⭐v6.747 積分賽房 ⇒ 離開後回積分賽頁：等離房（棄賽）寫完再換頁，最多等 2 秒（整頁載入時換太早會把請求切斷）\n    const _rkBack = (typeof rkRoomCode !== 'undefined') && !!rkRoomCode && rkRoomCode === roomCode;\n    if (_rkBack) { rkLeaving = true; rkWent = false; setTimeout(rkGoBack, 2000); }\n"
   ],
   [
    "\n                  <div class=\"form-btns\">\n                    <button class=\"btn-primary\" onclick={() => cmStart(cmFormKind)} disabled={cmBusy || friendBusy || !cmDeckId}>{cmBusy ? '準備中…' : (cmFormKind === 'ranked' ? '開始積分賽配對' : '開始配對')}</button>\n                  </div>\n",
    "\n                  <div class=\"form-btns\">\n                    <button class=\"btn-primary\" onclick={() => cmStart(cmFormKind)} disabled={cmBusy || !cmDeckId}>{cmBusy ? '準備中…' : (cmFormKind === 'ranked' ? '開始積分賽配對' : '開始配對')}</button>\n                  </div>\n"
   ]
  ]
 },
 "src/service-worker.ts": {
  "marker": "\n  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手\n  if (url.searchParams.has('_r') || (event.request.cache === 'reload' && url.pathname.includes('/_app/immutable/'))) return;\n\n",
  "pairs": [
   [
    "\n  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手\n  if (url.searchParams.has('_r') || (event.request.cache === 'reload' && url.pathname.includes('/_app/immutable/'))) return;\n\n",
    "\n  // ⭐v6.776 頁面載入失敗時的逐檔修復（load-rescue.ts）網址帶 _r：要拿主機上的那一份，這裡完全不經手\n  if (url.searchParams.has('_r')) return;\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.764\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n<div class=\"log-body\" data-ver=\"v6.761\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.764\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n<div class=\"log-body\" data-ver=\"v6.761\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.761\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.777</span> <b>對戰中也能接受好友邀請</b><br></summary>\n        <div class=\"log-body\">好友在對戰中也能收到你的邀請。自己在對戰中點了邀請推播，會先說明離開的後果，由你決定要不要過去。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.777</span> <b>對戰中也能接受好友邀請</b><br></summary>\n        <div class=\"log-body\">好友在對戰中也能收到你的邀請。自己在對戰中點了邀請推播，會先說明離開的後果，由你決定要不要過去。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.764\">\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n        <div class=\"log-body\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.736\">\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.777\n",
  "pairs": [
   [
    "6.777\n",
    "6.776\n"
   ]
  ]
 }
};

export function revertV6777IfPresent(path, source) {
  const edit = V6777_EDITS[path];
  let text = revertV6778IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6777 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
