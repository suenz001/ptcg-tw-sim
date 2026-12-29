/**
 * ⭐v6.776 sol 6.2 第二次複審（v6.775 的 3 P1／6 P2／2 P3）。
 *   A 遲到的流程不可以動到新帳號、新房間　B 後端不支援就整條不走　C 伺服器：查詢途中失效、三種網頁、摘要、限速上限
 *   D 入座與還座位　E 換頁接手只讀不寫　F 名單與開關跟著帳號　G 逐檔修復
 */
import { ROOT, src, tick, gate, PG, NAMES, parts, page, bundle, names } from './lib/friend-page-harness.mjs';
import { friendServer } from './lib/friend-server-harness.mjs';

let pass = 0; const fails = [];
const chk = (n, c, x) => { if (c) { pass++; console.log('  ✅ ' + n); } else { fails.push(n); console.log('  ❌ ' + n + (x === undefined ? '' : '  ' + JSON.stringify(x)?.slice(0, 300))); } };
const T = async (n, f) => { try { await f(n); } catch (e) { chk(n + '（中途出錯）' + String(e?.message).slice(0, 90), false); } };
const inv = (o = {}) => ({ id: 'i1', kind: 'duel', fid: 'f1', from: 'x', room: 'r', host: 'h', roomId: '', expAt: Date.now() + 9e4, ...o });

console.log('A 遲到的流程');
chk('A0 HEAD-FAIL 錨點：接手、留著、還座位的函式都在', parts.every(Boolean), NAMES.filter((_, i) => !parts[i]));
for (const [who, mut] of [['換了帳號', (s) => { s.firebaseUser = { uid: 'other' }; }], ['已經在另一間房', (s) => { s.roomCode = 'ELSE'; }]]) for (const ok of [true, false])
  await T(`A1 邀請送出去的路上${who}（伺服器回${ok ? '成功' : '失敗'}）⇒ 不收舊房、不收新房、不換頁、不留倒數`, async (n) => {
    const g = gate(), P = page({ mode: 'online', myOldRooms: ['old'], sendRoomInvite: async () => { await g.p; return ok ? { ok: true, data: { id: 'x', ttlSec: 180 } } : { ok: false, code: 'c', message: '失敗' }; } });
    const run = P.f.friendDuel({ act: 'duel', fid: 'f1', from: '/friends' }); await tick(5); const n0 = P.log.length; mut(P.st); g.go(); await run;
    chk(n, P.log.length === n0 && P.st.sentInvites.length === 0, P.log.slice(n0)); });
await T('A2 正對照：順利送出 ⇒ 收舊房一次、留下倒數，倒數記得是哪一間、哪個身分開的', async (n) => {
  const P = page({ mode: 'online', myOldRooms: ['old'], createRoom: async (...a) => { a[4]?.onMade?.({ uid: 'o-me', made: 55 }); return 'NEW1'; } }); await P.f.friendDuel({ act: 'duel', fid: 'f1' });
  chk(n, P.log.filter((x) => x[0] === 'release').length === 1 && P.st.sentInvites[0]?.own?.made === 55 && P.st.sentInvites[0].own.uid === 'o-me', [P.log, P.st.sentInvites]); });
await T('A3 入座的路上換了帳號 ⇒ 只還「那一次坐下的那個座位」（帶著原本的身分與房間）', async (n) => {
  const g = gate(), P = page({ mode: 'online', joinRoom: async () => { await g.p; return { seats: [], own: { uid: 'o-old', made: 7 }, fresh: true }; } }); const run = P.f.friendRun({ act: 'join', room: 'AB12' }); await tick(5); P.st.firebaseUser = { uid: 'other' }; P.st.myUid = 'o-new'; g.go(); await run;
  const l = P.log.find((x) => x[0] === 'leave'); chk(n, l?.[2]?.uid === 'o-old' && l[2].made === 7 && P.st.roomCode === '', P.log); });
await T('A4 本來就坐在裡面、這次沒有新坐下 ⇒ 不還座位', async (n) => {
  const g = gate(), P = page({ mode: 'online', joinRoom: async () => { await g.p; return { seats: [], own: { uid: 'o-me', made: 7 }, fresh: false }; } }); const run = P.f.friendRun({ act: 'join', room: 'AB12' }); await tick(5); P.st.tAlertReady = true; g.go(); await run; chk(n, !P.has('leave') && P.st.roomCode === '', P.log); });
await T('A5 收房的回覆晚到、畫面已經是別間房 ⇒ 不離房、不換頁', async (n) => { const P = page({ mode: 'online', onlineStep: 'room', roomCode: 'ELSE' }); await P.f.friendLeave('NEW1', 'me', '/friends', 'x'); chk(n, P.log.length === 0, P.log); });
await T('A6 說明視窗開著的時候進了別的房 ⇒ 不換頁；正對照：沒事就換', async (n) => {
  const run = async (o) => { const P = page({ mode: 'online', onlineStep: 'room', roomCode: 'NEW1', uiAlert: async () => { Object.assign(P.st, o); } }); await P.f.friendLeave('NEW1', 'me', '/friends', 'x'); return P.has('goto'); };
  chk(n, !(await run({ roomCode: 'Z', onlineStep: 'room' })) && !(await run({ firebaseUser: { uid: 'o' } })) && await run({})); });
await T('A7 更新視窗開著的時候換了帳號，再按「先進房」⇒ 不替新帳號接受', async (n) => {
  let act = null, sent = 0; const P = page({ mode: 'online', casualVerGate: async (_k, a) => { act = a; return true; }, acceptRoomInvite: async () => { sent++; return { ok: false, kind: 'rejected', message: 'x' }; } }); await P.f.acceptFriendInvite('i1'); P.st.firebaseUser = { uid: 'other' }; await act(); chk(n, sent === 0 && P.log.length === 0, P.log); });
await T('A8 拿房間身分的路上換了帳號 ⇒ 不去認回舊座位', async (n) => {
  let re = 0; const g = gate(), P = page({ mode: 'online', myUid: '', myEmailOldRoom: { roomId: 'AB12' }, oracleAuth: async () => { await g.p; return { uid: 'z' }; }, reclaimCasualSeat: async () => { re++; } }); const run = P.f.friendRun({ act: 'join', room: 'AB12' }); await tick(5); P.st.firebaseUser = { uid: 'other' }; g.go(); await run; chk(n, re === 0 && !P.has('join'), P.log); });

console.log('B 後端不支援指定座位');
await T('B1 接受、點推播 ⇒ 不送接受、不進房、不訂閱', async (n) => { let sent = 0; const P = page({ FRIEND_SEAT_OK: false, mode: 'online', acceptRoomInvite: async () => { sent++; return { ok: true, data: { roomId: 'AB12', as: 'player', made: 7, by: 'a' } }; } }); await P.f.acceptFriendInvite('i1'); await P.f.acceptFriendCommit('i1'); chk(n, sent === 0 && !P.has('join') && !P.has('sub') && !P.has('dismiss'), P.log); });
chk('B2 不收、不顯示邀請', /const on = FRIEND_SEAT_OK && /.test(PG) && /const inviteHere = \$derived\(\s*FRIEND_SEAT_OK && /.test(PG));

console.log('C 接受後沒坐成');
const ACC = { ok: true, data: { roomId: 'AB12', as: 'player', made: 7, by: 'o-a' } };
await T('C1 入座時斷線 ⇒ 原局還在、邀請留著可以再按；再按就坐進去，整個過程沒有換兩次頁', async (n) => {
  let k = 0; const P = page({ mode: 'local', game: { id: 'g' }, roomInvites: [inv()], joinRoom: async (...a) => { P.log.push(['join', ...a]); if (!k++) throw Object.assign(new Error('連線逾時'), { net: true }); return { seats: [], own: { uid: 'o-me', made: 7 }, fresh: true }; } });
  P.st.dismissRoomInvite = (id) => { P.st.inviteDismissed = new Map([[id, Date.now() + 9e4]]); }; await P.f.acceptFriendCommit('i1');
  const kept = P.st.inviteKept?.id === 'i1' && !P.st.inviteDismissed.has('i1') && P.st.roomInvites.some((x) => x.id === 'i1') && !P.has('nav') && P.st.game;
  await P.f.acceptFriendCommit('i1'); chk(n, kept && P.log.filter((x) => x[0] === 'nav').length === 1 && P.st.inviteKept === null, P.log); });
await T('C2 房間真的沒了 ⇒ 不留', async (n) => { const P = page({ mode: 'online', roomInvites: [inv()], joinRoom: async () => { throw new Error('這個房間已經關閉了'); } }); await P.f.acceptFriendCommit('i1'); chk(n, P.st.inviteKept === null && P.has('dismiss'), P.log); });
await T('C3 核准回來時剛好在忙 ⇒ 不進房，但邀請留著', async (n) => { const g = gate(), P = page({ mode: 'online', roomInvites: [inv()], acceptRoomInvite: async () => { await g.p; return ACC; } }); const run = P.f.acceptFriendCommit('i1'); await tick(5); P.st.cmBusy = true; g.go(); await run; chk(n, !P.has('join') && P.st.inviteKept?.id === 'i1', P.log); });
await T('C4 留著的那一筆按「先不要」⇒ 萬一已經坐下，把那個座位還回去', async (n) => { const P = page({ mode: 'online', roomInvites: [inv()], joinRoom: async () => { throw Object.assign(new Error('x'), { net: true }); } }); await P.f.acceptFriendCommit('i1'); P.f.inviteDecline('i1'); const l = P.log.find((x) => x[0] === 'leave'); chk(n, l?.[1] === 'AB12' && l[2].uid === 'o-me' && l[2].made === 7 && P.st.inviteKept === null && P.st.roomInvites.length === 0, P.log); });
await T('C5 「先不要」只記到邀請過期為止；清單空了也會清掉', async (n) => { const P = page({ inviteDismissed: new Map([['old', Date.now() - 1], ['new', Date.now() + 9e4]]) }); P.f.inviteForget(); chk(n, [...P.st.inviteDismissed.keys()].join() === 'new' && /subscribeRoomInvites\(\(l\) => \{ inviteForget\(\);/.test(PG)); });

await T('C6 換不了頁時：這次才坐下的還回去，原本就坐著的不動', async (n) => { const go = async (fresh) => { const P = page({ mode: 'local', game: { id: 'g' }, friendGoNavigate: () => false, joinRoom: async () => ({ seats: [], own: { uid: 'o-me', made: 7 }, fresh }) }); await P.f.acceptFriendCommit('i1'); return P.has('leave'); }; chk(n, await go(true) && !(await go(false))); });
await T('C6b 上一次其實已經坐下、只是回應沒回來 ⇒ 再按一次又換不了頁，座位照樣還回去', async (n) => { let k = 0; const P = page({ mode: 'local', game: { id: 'g' }, roomInvites: [inv()], friendGoNavigate: () => false, joinRoom: async () => { if (!k++) throw Object.assign(new Error('x'), { net: true }); return { seats: [], own: { uid: 'o-me', made: 7 }, fresh: false }; } }); await P.f.acceptFriendCommit('i1'); const a = P.has('leave'); await P.f.acceptFriendCommit('i1'); chk(n, !a && P.has('leave'), P.log); });
await T('C7 入座斷線的那一刻已經換了帳號 ⇒ 不替新帳號留；點推播進來（清單還沒有）斷線 ⇒ 照樣留著，有名字可以顯示、最多一分鐘', async (n) => {
  const g = gate(), P = page({ mode: 'online', roomInvites: [inv()], joinRoom: async () => { await g.p; throw Object.assign(new Error('x'), { net: true }); } }); const run = P.f.acceptFriendCommit('i1'); await tick(5); P.st.firebaseUser = { uid: 'other' }; g.go(); await run;
  const Q = page({ mode: 'online', joinRoom: async () => { throw Object.assign(new Error('x'), { net: true }); } }); await Q.f.acceptFriendCommit('p1'); const k = Q.st.inviteKept; chk(n, P.st.inviteKept === null && k?.id === 'p1' && !!k.host && k.expAt <= Date.now() + 60000 && Q.st.roomInvites.length === 1, [P.st.inviteKept, k]); });
chk('C8 換帳號 ⇒ 重新登記推播與偏好；觀戰失敗晚到也不拉回大廳', /if \(u && _pushSubUid !== u\.uid\) \{ if \(_pushSubUid\) _pushSubDone = false; _pushSubUid = u\.uid; \}/.test(PG) && /catch \(e: any\) \{ if \(!isTournSpectator \|\| tSpectateRoom !== roomId\) return; tError = tournRoomLockText/.test(PG));

console.log('E 換頁接手');
await T('E1 接受 ⇒ 換頁時帶著已經坐下的身分與房間；到了那一頁只讀一次、不再進房', async (n) => {
  let go = null; const P = page({ mode: 'local', game: { id: 'g' }, friendGoNavigate: (g) => { go = g; return true; } }); await P.f.acceptFriendCommit('i1');
  const F = await bundle('src/lib/friends/friend-go.ts', { 'svelte/store': 'export const get = () => null;', '$app/paths': 'export const base = "";', '$app/navigation': 'export const goto = async () => {};', '$lib/firebase': 'export const auth = {};', '$lib/account/account-store': 'export const accountPage = {}, accountPanel = { set() {} };', '$lib/casual-match/match-hub-live': 'export const matchView = {};', '$lib/casual-match/match-hub': 'export const HUB_KINDS = [];' }, 'fg.mjs');
  const g2 = F.parseFriendGo(JSON.stringify({ g: go, uid: 'me', at: Date.now() }), 'me', Date.now()); const Q = page({ mode: 'online' }); await Q.f.friendRun(g2);
  chk(n, P.log.filter((x) => x[0] === 'join').length === 1 && go?.own?.made === 7 && !Q.has('join') && Q.log.filter((x) => x[0] === 'seated').length === 1 && Q.st.roomCode === 'AB12' && Q.st.onlineStep === 'room' && Q.has('sub'), [go, Q.log]);
  const W0 = page({ mode: 'online', tAlertReady: true }); await W0.f.friendRun({ ...g2, fresh: false }); chk('E2b 原本就坐著的座位 ⇒ 不能進也不還', !W0.has('leave') && !W0.has('seated'), W0.log);
  { const g = gate(), Y = page({ mode: 'online', seatedRoom: async () => { await g.p; return { room: {}, idx: 1 }; } }); const run = Y.f.friendRun(g2); await tick(5); Y.st.tAlertReady = true; g.go(); await run; chk('E2c 讀房間的路上輪到比賽 ⇒ 不進去，座位還回去', Y.has('leave') && Y.st.roomCode === '' && !Y.has('sub'), Y.log); }
  { let k = 0; const Z = page({ mode: 'online', setTimeout: (f) => f(), seatedRoom: async () => { if (!k++) throw Object.assign(new Error('x'), { net: true }); return { room: {}, idx: 2 }; } }); await Z.f.friendRun(g2); const Z2 = page({ mode: 'online', setTimeout: (f) => f(), seatedRoom: async () => { throw Object.assign(new Error('斷線'), { net: true }); } }); await Z2.f.friendRun(g2); chk('E2d 接手時斷線 ⇒ 多試一次；還是不行就還座位、說明原因', k === 2 && Z.st.roomCode === 'AB12' && !Z.has('leave') && Z2.has('leave') && Z2.has('alert') && Z2.st.roomCode === '', [Z.log, Z2.log]); }
  const W = page({ mode: 'online', tAlertReady: true }); await W.f.friendRun(g2); chk('E2 到了那一頁剛好輪到比賽 ⇒ 不進去，座位還回去', W.has('leave') && !W.has('seated') && W.st.roomCode === '', W.log);
  const X = page({ mode: 'online', seatedRoom: async () => null }); await X.f.friendRun(g2); chk('E3 座位已經不在 ⇒ 只說明，留在大廳', X.has('alert') && !X.has('join') && X.st.onlineStep === 'join', X.log);
  F.setFriendGoHost(() => false, () => '正在進入比賽，請稍候。'); chk('E4 換頁之前也問這一頁能不能離開（錦標賽正在進場）', F.friendGoBlock() === '正在進入比賽，請稍候。'); F.setFriendGoHost(null); chk('E4b 沒有頁面登記 ⇒ 不擋', F.friendGoBlock() === ''); });
chk('E5 對戰頁有把判準登記上去；觀戰、賽事輪詢、配對在等待後都重新核對', /setFriendGoHost\(friendGoHere, friendBlocked\);/.test(PG) && /&v=-1`\);\n\s*if \(!isTournSpectator \|\| tSpectateRoom !== roomId/.test(PG) && /if \(isTournament \|\| firebaseUser\?\.uid !== _u0\) return;/.test(PG) && /if \(cmPlaying \|\| onlineLoading \|\| friendBusy\) return;/.test(PG));

console.log('D 入座與還座位（正式的 room-oracle）');
{
  let doc = null, puts = 0, me = 'me', failPut = 0, after = null;
  globalThis.__s6 = { OracleRoomIdentityChanged: class extends Error {}, isOracleTimeout: (e) => e?.t === 1, isOracleUploadBudgetTimeout: () => false, oracleErrorStatus: (e) => e?.status ?? null, oracleCurrentUid: () => me, oracleAuth: async () => ({ uid: me, token: 't' }), oracleGetRoom: async () => (doc ? JSON.parse(JSON.stringify(doc)) : null),
    oracleUpsertRoom: async (c, d) => { puts++; doc = d; if (after) { after(); after = null; } if (failPut-- > 0) throw Object.assign(new Error('timeout'), { t: 1 }); return { ok: true, room: d }; } };
  globalThis.__s6.oracleUpsertRoomDelta = globalThis.__s6.oracleUpsertRoom;
  const fs = ['doc', 'getDoc', 'setDoc', 'updateDoc', 'onSnapshot', 'runTransaction', 'serverTimestamp', 'collection', 'query', 'where', 'orderBy', 'limit', 'getDocs', 'addDoc', 'deleteDoc', 'Timestamp', 'getFirestore', 'increment', 'deleteField'];
  const M = await bundle('src/lib/game/room-oracle.ts', { './oracle-client': [...new Set(names)].map((n) => `export const ${n} = globalThis.__s6['${n}'] ?? (() => {});`).join('\n'), '$lib/firebase': 'export const auth = { currentUser: null }, db = {};', 'firebase/auth': 'export const onAuthStateChanged = () => () => {}, signInAnonymously = () => {};', 'firebase/firestore': fs.map((n) => `export const ${n} = () => {};`).join('\n') }, 'ro6.mjs');
  const s = (u) => ({ uid: u ?? null, name: u ?? null, deckEntries: null, ready: false }), R = (st, us, o = {}) => ({ status: st, schemaVersion: 2, _version: 1, createdAt: 7, hostUid: us[0], seats: Array.from({ length: 10 }, (_, i) => s(us[i])), ...o });
  const J = async (d, ...a) => { doc = d; puts = 0; try { return await M.joinRoom('AB12', 'n', ...a); } catch (e) { return e.message; } }, at = () => doc.seats.findIndex((x) => x.uid === 'me');
  await T('D1 我在觀戰位、邀請人走了換別人當房主 ⇒ 不能靠舊邀請升到對戰位', async (n) => { const r = await J(R('lobby', ['z', null, 'me']), 'player', { made: 7, by: 'a' }); chk(n, /已經離開/.test(r) && puts === 0 && at() === 2, r); });
  await T('D2 已經坐在要的位子 ⇒ 成功，一次都不寫；觀戰關掉了也回得去', async (n) => { const r = await J(R('playing', ['a', 'b', 'me'], { spectatorsAllowed: false }), 'watch', { made: 7 }); const o = await J(R('lobby', ['a', 'me'], { createdAt: 9 }), 'player', { made: 7 }); chk(n, r?.roomId === 'AB12' && r.fresh === false && r.own.uid === 'me' && /已經關閉/.test(o) && puts === 0, [r, o]); });
  await T('D3 正對照：觀戰位升到對戰位，寫一次、記得是這次坐下的', async (n) => { const r = await J(R('lobby', ['a', null, 'me']), 'player', { made: 7, by: 'a' }); chk(n, r?.fresh === true && r.own.made === 7 && puts === 1 && at() === 1, r); });
  await T('D4 寫進去了但回應沒回來，自動重試一次 ⇒ 仍算這次坐下的', async (n) => { failPut = 1; const r = await J(R('lobby', ['a']), 'player', { made: 7 }); failPut = 0; chk(n, r?.fresh === true && at() === 1, r); });
  await T('D5 還座位：身分換了、同房號換了一間、已經開打的對戰位 ⇒ 一律不動；正對照會還', async (n) => { const U = async (d, own) => { doc = d; puts = 0; return [await M.undoSeat('AB12', own), puts]; }; const own = { uid: 'me', made: 7 };
    const a = await U(R('lobby', ['a', 'me']), own); me = 'new'; const b = await U(R('lobby', ['a', 'me']), own); me = 'me'; const c = await U(R('lobby', ['a', 'me'], { createdAt: 9 }), own), d = await U(R('playing', ['a', 'me']), own), e = await U(R('playing', ['a', 'b', 'me']), own), f = await U(R('lobby', ['a', 'me']), undefined);
    chk(n, a[0] && a[1] === 1 && [b, c, d, f].every((x) => !x[0] && !x[1]) && e[0], [a, b, c, d, e, f]); });
  await T('D6 收房：同房號新的一間、同一個房主獨坐 ⇒ 不收；身分不同 ⇒ 不收；正對照會收', async (n) => { const C = async (d, own) => { doc = d; return M.closeRoomIfAlone('AB12', own); }; chk(n, !(await C(R('lobby', ['me'], { createdAt: 9 }), { uid: 'me', made: 7 })) && doc.seats[0].uid === 'me' && !(await C(R('lobby', ['me']), { uid: 'old', made: 7 })) && await C(R('lobby', ['me']), { uid: 'me', made: 7 })); });
  await T('D7 接手：只讀不寫；換了一間、結束、不在裡面 ⇒ null', async (n) => { const S = async (d) => { doc = d; puts = 0; const r = await M.seatedRoom('AB12', { uid: 'me', made: 7 }); return r && !puts ? r.idx : r; }; me = 'new'; doc = R('lobby', ['a', 'new']); const w = await M.seatedRoom('AB12', { uid: 'me', made: 7 }); me = 'me'; chk(n, (await S(R('lobby', ['a', 'me']))) === 1 && (await S(R('lobby', ['a', 'me'], { createdAt: 9 }))) === null && (await S(R('ended', ['a', 'me']))) === null && (await S(R('lobby', ['a']))) === null && w === null); });
  await T('D8 可以再按一次的只有連線問題', async (n) => chk(n, M.seatRetryable({ t: 1 }) && M.seatRetryable(new TypeError('Failed to fetch')) && M.seatRetryable({ status: 503 }) && !M.seatRetryable(new Error('對戰位已滿')) && !M.seatRetryable({ status: 403 })));
}

console.log('S 伺服器');
{
  const V = await friendServer(), H = V.T, S = await V.mk([V.room('RM01', 'lobby', 'a', null, { visible: false }), V.room('PUB1', 'lobby', 'z'), V.room('PRV9', 'lobby', 'y', null, { visible: false })]);
  const jwt = (u) => ({ authorization: 'Bearer x.' + Buffer.from(JSON.stringify({ uid: u })).toString('base64url') + '.y' }), Q = '/api/rooms?status=lobby%2Cplaying', kb = await S.X.keyFor('fbb');
  for (const [n, act] of [['取消', (x) => S.req('POST', '/api/friends/invite-cancel', 'a', { id: x })], ['同房號換了一間', () => { S.R.get('RM01').createdAt = 99; }], ['到期', () => V.skew(180000)]]) await T('S1 舊版網頁查列表的途中邀請' + n + ' ⇒ 房間與邀請一起消失', async (t) => {
    S.R.get('RM01').createdAt = 7; const id = await S.inv('a', 'b', 'RM01'); if (n === '同房號換了一間') await act(id);
    H.holdList = gate(); const p = S.req('GET', Q + '&iv=' + kb, null, null, jwt('o-b')); await tick(40); const h = H.holdList; H.holdList = null; if (n !== '同房號換了一間') await act(id); h.go(); const r = await p;
    chk(t, r.s === 200 && !r.t.includes('RM01') === (n !== '同房號換了一間') && !r.b.rooms.some((x) => x._id === 'RM01') && (n === '同房號換了一間' || !r.b.inv), r.b); S.R.get('RM01').createdAt = 7; V.skew(180000); });
  const id = await S.inv('a', 'b', 'RM01'), all = {}; for (const [n, q] of [['v6.773', ''], ['v6.774', '&ic=2'], ['v6.776', '&ic=3']]) all[n] = await S.req('GET', Q + '&iv=' + kb + q, null, null, jwt('o-b'));
  const ev = async (q) => (await S.req('GET', '/api/tournament/event?iv=' + kb + q, 'b')).b.inv?.[0];
  chk('S2 三種網頁都收得到：舊的兩種有房號，新的沒有房號', all['v6.773'].b.inv[0].roomId === 'RM01' && all['v6.773'].b.rooms.some((r) => r._id === 'RM01') && all['v6.774'].b.inv[0].roomId === 'RM01' && all['v6.776'].b.inv.length === 1 && !all['v6.776'].t.includes('RM01') && (await ev('&ic=2')).roomId === 'RM01' && (await ev('&ic=3')).roomId === undefined, Object.values(all).map((r) => r.b.inv));
  await S.req('POST', '/api/friends/invite-cancel', 'a', { id });
  const o = await S.req('GET', Q, null, null, jwt('o-q')), y = await S.req('GET', Q, null, null, jwt('o-y')); S.R.get('PRV9').roomName = '改名'; S.R.get('PRV9')._version = 2;
  const o2 = await S.req('GET', Q + '&h=' + encodeURIComponent(o.b.h), null, null, jwt('o-q')), y2 = await S.req('GET', Q + '&h=' + encodeURIComponent(y.b.h), null, null, jwt('o-y')); S.R.get('PUB1').roomName = '公開改名'; const o3 = await S.req('GET', Q + '&h=' + encodeURIComponent(o.b.h), null, null, jwt('o-q'));
  chk('S3 別人的私密房有動靜 ⇒ 照樣 204；房主自己與公開房的變化照常更新', o.s === 200 && !o.t.includes('PRV9') && o2.s === 204 && y.t.includes('PRV9') && y2.s === 200 && o3.s === 200, [o2.s, y2.s, o3.s]);
  S.db._log.length = 0; await S.req('GET', Q, null, null, jwt('o-q')); chk('S4 大廳列表仍是一次查詢', S.db._log.length === 1, S.db._log);
  for (let n = 0; n < 5000; n++) S.X.last.set('u:' + n, Date.now()); await S.inv('a', 'b', 'RM01'); chk('S5 限速紀錄寫入時就守住上限', S.X.last.size <= 5000 && S.X.last.has('u:a@x.com'), S.X.last.size); V.restoreClock();
}

console.log('F 名單與開關跟著帳號');
await T('F1 好友邀請開關每個帳號各存一份；晚到的回應記在送出那個人名下', async (n) => {
  const ls = new Map(); globalThis.window = { dispatchEvent() {}, addEventListener() {} }; globalThis.localStorage = { getItem: (k) => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k) }; globalThis.Event ??= class { };
  const N = await bundle('src/lib/notify.ts', {}, 'nt.mjs'); N.setNotifyUid('甲'); const g = gate(); const p = N.syncNotifyCommunity(async () => { await g.p; return { prefsApi: 1, friendInvite: false }; }); N.setNotifyUid('乙'); g.go(); await p;
  chk(n, N.getNotifyFriendInvite('甲') === false && N.getNotifyFriendInvite() === true && N.getNotifyFriendInvite('乙') === true); delete globalThis.window; });
chk('F2 房裡的好友名單換帳號就清掉、作廢在路上的讀取；開關與名單都有傳帳號', /if \(shown && shown !== u\) \{ seq\+\+; loading = false; friends = \[\]; errs = \{\};/.test(src('src/lib/friends/RoomInviteFriends.svelte')) && (PG.match(/<(?:RoomInviteFriends|FriendInvitePref) uid=\{firebaseUser\?\.uid \?\? ''\}/g) || []).length === 3 && /getNotifyFriendInvite\(uid\); err = ''/.test(src('src/lib/friends/FriendInvitePref.svelte')));

console.log('G 逐檔修復');
{
  const D = await bundle('src/lib/load-rescue.ts', {}, 'lr6.mjs'), B = 'https://s.com/', I = B + '_app/immutable/', js = (t) => ({ t, ct: 'text/javascript' });
  const site = () => ({ [B]: { t: '<script src="./_app/immutable/entry/app.AAAAAAAA.js"></script>', ct: 'text/html' }, [I + 'entry/app.AAAAAAAA.js']: js('["../nodes/9.CCCCCCCC.js","../nodes/8.EEEEEEEE.js"]'), [I + 'nodes/9.CCCCCCCC.js']: js('import"../chunks/BBBBBBBB.js"'), [I + 'nodes/8.EEEEEEEE.js']: js(''), [I + 'chunks/BBBBBBBB.js']: js('import"./-thVoHmm.js"'), [I + 'chunks/-thVoHmm.js']: js('') });
  const net = (W, got = []) => async (u, o) => { const k = u.split('?')[0]; got.push(u); const x = W[k]; if (x === 'hang') return new Promise((_, no) => o.signal.addEventListener('abort', () => { got.push('中斷'); no(new Error('abort')); })); if (!x) return { ok: false, status: 404, headers: { get: () => 'text/html' } }; if (typeof x === 'number') return { ok: false, status: x, headers: { get: () => '' } }; return { ok: true, status: 200, headers: { get: () => x.ct }, text: async () => x.t }; };
  const store = (keys) => { const m = new Map(keys.map((k) => [k, '壞'])); return { m, match: async (u) => (m.has(u) ? {} : undefined), put: async (u, r) => { m.set(u, await r.text()); }, delete: async (u) => { m.delete(u); return true; } }; };
  await T('G1 從壞掉的那一檔開始：只重抓它用到的檔；存著的那幾份換成好的，其他一份都沒少', async (n) => { const got = [], c = store([I + 'chunks/-thVoHmm.js', 'https://s.com/other']); const r = await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(site(), got), stores: async () => [c] });
    chk(n, r === 'fixed' && got.length === 5 && /^https:\/\/s\.com\/\?_r=\d+$/.test(got[0]) && got.includes(I + 'chunks/-thVoHmm.js?_r=1') && got.includes(I + 'chunks/BBBBBBBB.js') && c.m.get(I + 'chunks/-thVoHmm.js') === '' && c.m.size === 2, [r, got]); });
  await T('G1b 瀏覽器自己存的那一份（認原網址）也要換掉：先確定抓得到好的 → 拿掉 Service Worker 那份 → 用原網址重抓 → 放回去；第二次抓不到也不會少一份', async (n) => { const bad = I + 'chunks/-thVoHmm.js', go = async (fail2) => { const W = site(), c = store([bad]), seen = []; W[bad] = js('好'); const f0 = net(W); const f = async (u, o) => { if (u.split('?')[0] === bad) { seen.push([u === bad, o.cache, c.m.has(bad)]); if (fail2 && u === bad) throw new Error('x'); } return f0(u, o); }; return [await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f, stores: async () => [c] }), seen, c.m.get(bad)]; };
    const a = await go(false), b = await go(true); chk(n, a[0] === 'fixed' && JSON.stringify(a[1]) === JSON.stringify([[false, 'reload', true], [true, 'reload', false]]) && a[2] === '好' && b[2] === '好', [a, b]); });
  await T('G2 有一檔抓不到（主機部分故障）⇒ 馬上停手，存著的不動', async (n) => { const W = site(), got = [], c = store([I + 'chunks/-thVoHmm.js']); W[I + 'chunks/BBBBBBBB.js'] = 503; const r = await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(W, got), stores: async () => [c] }); chk(n, r === 'failed' && got.length === 3 && c.m.get(I + 'chunks/-thVoHmm.js') === '壞', [r, got]); });
  await T('G3 首頁抓不到、或拿到別的網頁（Wi-Fi 登入頁）⇒ 只問一次就停', async (n) => { const g1 = [], g2 = [], W1 = site(), W2 = site(); W1[B] = 502; W2[B] = { t: '<h1>login</h1>', ct: 'text/html' }; chk(n, await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(W1, g1), stores: async () => [] }) === 'failed' && await D.repairAssets(B, 'x', { f: net(W2, g2), stores: async () => [] }) === 'failed' && g1.length === 1 && g2.length === 1, [g1, g2]); });
  await T('G4 那一檔主機上沒有了：新首頁也不用它 ⇒ 換新版；新首頁還在用它 ⇒ 主機缺檔，不清東西', async (n) => { const W = site(); delete W[I + 'nodes/9.CCCCCCCC.js']; const a = await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(W), stores: async () => [] }), b = await D.repairAssets(B, 'L nodes/9.OLDOLDOL.js', { f: net(W), stores: async () => [] }); chk(n, a === 'failed' && b === 'newer', [a, b]); });
  await T('G5 逾時會真的中斷請求，不會一直鎖著', async (n) => { const W = site(), got = []; W[I + 'nodes/9.CCCCCCCC.js'] = 'hang'; const t0 = Date.now(), r = await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(W, got), each: 60, stores: async () => [] }); chk(n, r === 'failed' && got.includes('中斷') && Date.now() - t0 < 1500 && !D.repairBusy(), got); });
  for (const extra of [119, 158, 300]) await T('G6 上限：引用 ' + extra + ' 檔、其中一檔再引用 6 檔 ⇒ 絕不超過上限', async (n) => { let k = 0; const many = (c) => Array.from({ length: c }, () => `"./x${String(++k).padStart(8, '0')}.js"`).join(), W = site(); W[I + 'nodes/9.CCCCCCCC.js'] = js(many(extra)); const got = [], f0 = net(W, got); const f = async (u, o) => { const r = await f0(u, o); return r.ok ? r : (got.at(-1), { ok: true, status: 200, headers: { get: () => 'text/javascript' }, text: async () => (/x00000001\.js/.test(u) ? many(6) : '') }); };
    const r = await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f, stores: async () => [] }); const files = got.length - 1; chk(n, r === 'fixed' && files <= D.REPAIR_MAX && (extra > 158 ? files === D.REPAIR_MAX : files === Math.min(D.REPAIR_MAX, extra + 7)), [r, files]); });
  await T('G7 拿到的不是程式檔（被換成網頁）⇒ 不當成好的', async (n) => { const W = site(), c = store([I + 'nodes/9.CCCCCCCC.js']); W[I + 'nodes/9.CCCCCCCC.js'] = { t: '<html>', ct: 'text/html' }; chk(n, await D.repairAssets(B, 'L nodes/9.CCCCCCCC.js', { f: net(W), stores: async () => [c] }) === 'failed' && c.m.get(I + 'nodes/9.CCCCCCCC.js') === '壞'); });
  const ss = new Map(); globalThis.sessionStorage = { getItem: (a) => ss.get(a) ?? null, setItem: (a, b) => { ss.set(a, b); } };
  await T('G8 版面的自動重新整理：15 秒內不重複、剛修過不做、瀏覽器記不住 ⇒ 不做', async (n) => {
  const a = D.mayChunkReload(9e6), b = D.mayChunkReload(9e6 + 9000), c = D.mayChunkReload(9e6 + 16000); D.markRescued(9e6 + 17000); const d = D.mayChunkReload(9e6 + 60000); globalThis.sessionStorage = { getItem: () => null, setItem() { throw new Error('x'); } }; const e = D.mayChunkReload(9e6);
  chk(n, a && !b && c && !d && !e, [a, b, c, d, e]); });
  const ER = src('src/routes/+error.svelte'), SW = src('src/service-worker.ts');
  chk('G9 沒修好就不自動換頁；只有「網站更新過」才清快取；版面共用同一份判準；Service Worker 不經手 _r', /r === 'failed'\) && auto\) \{ busy = false; return; \}/.test(ER) && /if \(r === 'newer'\) await hardRefreshNow\(\); else location\.reload\(\);/.test(ER) && /!mayChunkReload\(\)\) return;/.test(src('src/routes/+layout.svelte')) && !/ptcg_chunk_reload_ts/.test(src('src/routes/+layout.svelte')) && SW.indexOf("searchParams.has('_r')) return;") > SW.indexOf('sw.location.origin) return;') && SW.indexOf("searchParams.has('_r')) return;") < SW.indexOf('async function respond'));
}
void ROOT;
console.log(`══ v6.776 好友邀請第二次複審：${pass} PASS / ${fails.length} FAIL ══`); process.exit(fails.length ? 1 : 0);
