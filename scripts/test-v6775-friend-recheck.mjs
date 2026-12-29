/**
 * ⭐v6.775 好友邀請的複審修正（sol 6.2 獨立複審 v6.774 的 4 P1／8 P2／3 P3）＋手機 500 自救。
 *   把正式程式抽出來、用可以控制快慢的替身實跑：等待中輪到比賽、換帳號、配對成立、房間換人、回應晚到。
 */
import { readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';
import express from 'express';
import { readPatch, extractBlock, makeFakeDb, fakeTournIdentity, asUser, makeYield } from './lib/friends-harness-v6282.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const src = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let pass = 0; const fails = [];
const chk = (n, c, x) => { if (c) { pass++; console.log('  ✅ ' + n); } else { fails.push(n); console.log('  ❌ ' + n + (x === undefined ? '' : '  ' + JSON.stringify(x)?.slice(0, 300))); } };
const tick = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
const gate = () => { let go; const p = new Promise((ok) => { go = ok; }); return { p, go }; };
const PG = src('src/routes/game/+page.svelte');

// ── H 對戰頁：抽出正式函式，放進可以控制狀態的環境 ──
console.log('H 進場判準：等待之後一定重驗');
const fnSrc = (name) => {
  const m = new RegExp('\\n  (?:async )?function ' + name + '\\(').exec(PG);
  if (!m) return null;
  const e = PG.indexOf('\n  }\n', m.index); const one = PG.slice(m.index, PG.indexOf('\n', m.index + 1));
  return one.trimEnd().endsWith('}') && one.includes('{') ? one : PG.slice(m.index, e + 4);
};
const NAMES = ['friendTournReady', 'friendBlocked', 'friendWhere', 'friendGoHere', 'friendRun', 'friendSeat', 'friendEnter', 'friendDuel', 'acceptFriendInvite', 'acceptFriendCommit', 'friendCtx', 'sendFriendInvite'];
const parts = NAMES.map(fnSrc); const still = PG.match(/\n  const friendStill = [^\n]*/)?.[0];
chk('H0 HEAD-FAIL 錨點：進場判準的函式都在', parts.every(Boolean) && !!still, NAMES.filter((_, i) => !parts[i]));
const JS = transformSync(parts.filter(Boolean).join('\n') + (still ?? '').replace('const friendStill', 'var friendStill'), { loader: 'ts' }).code;   // 舊版缺幾支也照跑，逐項各自翻紅
const T = async (f) => { try { await f(); } catch (e) { chk('（中途出錯）' + String(e?.message).slice(0, 80), false); } };
function page(o = {}) {
  const log = []; const say = (k) => (...a) => { log.push([k, ...a.map((x) => (typeof x === 'object' ? { ...x } : x))]); };
  const st = {
    onlineLoading: false, friendBusy: false, firebaseUser: { uid: 'me' }, isAnonymous: false, tAlertReady: false, isTournament: false, isTReplay: false, tMyMatch: null, tAlertMatch: null, tAlertNow: 1000, inviteKept: null, tNow: 1000, tStep: 'lobby', tBusy: false, tError: '',
    cmBusy: false, cmActive: false, cmRoomOverlay: null, rkHandoffWait: null, $matchView: { casual: null, ranked: null }, hubBusy: (v) => ['casual', 'ranked'].some((k) => v[k]?.state && (v[k].state.busy || v[k].state.entered || v[k].state.view)),
    mode: null, onlineStep: 'join', game: null, myName: '我', roomCode: '', rkRoomCode: '', onlineError: '', amIHost: false, myUid: 'o-me', myEmailOldRoom: null, myOldRooms: [], roomInvites: [], inviteDismissed: new Set(), friendMutual: '', friendNow: 0, sentInvites: [],
    FRIEND_SEAT_OK: true, SEAT_FULL_MSG: '對戰位已滿', NO_STORE_MSG: 'nostore',
    friendsCtxFromAuth: async () => ({ uid: st.firebaseUser?.uid, token: 't' }), casualVerGate: async () => false, uiAlert: async (m) => { log.push(['alert', m]); }, uiConfirm: async () => { log.push(['confirm']); return true; },
    acceptRoomInvite: async () => ({ ok: true, data: { roomId: 'AB12', as: 'player', made: 7, by: 'o-a' } }), dismissRoomInvite: say('dismiss'), joinRoom: async (...a) => { log.push(['join', ...a]); return { seats: [{ uid: 'o-a' }, { uid: 'o-me' }] }; }, leaveRoom: async (c) => { log.push(['leave', c]); },
    friendGoNavigate: (g) => { log.push(['nav', g.act, g.room]); return true; }, findMySeatIdx: (s, u) => s.findIndex((x) => x?.uid === u), startRoomSubscription: say('sub'), setSeatFirstChoice: async () => {}, setIdleTimeout: async () => {}, _readLastFirstPref: () => 'random', _readLastIdle: () => 0,
    tSpectate: async (r) => { log.push(['spectate', r]); }, createRoom: async () => { log.push(['create']); return 'NEW1'; }, closeRoomIfAlone: async (c) => { log.push(['close', c]); return true; }, friendLeave: async (...a) => { log.push(['fleave', ...a]); }, releaseOldLobbyRooms: say('release'),
    sendRoomInvite: async () => ({ ok: true, data: { id: 'inv1', ttlSec: 180 } }), cancelRoomInvite: async () => {}, reclaimCasualSeat: async () => {}, oracleAuth: async () => ({ uid: 'o-me' }), ...o,
  };
  const f = new Function('S', 'with(S){' + JS + '\nreturn {' + NAMES.filter((_, i) => parts[i]).join() + '}}')(st);
  return { st, f, log, has: (k) => log.some((x) => x[0] === k) };
}
if (JS) {
  const slow = () => { const g = gate(); return { g, acceptRoomInvite: async () => { await g.p; return { ok: true, data: { roomId: 'AB12', as: 'player', made: 7, by: 'o-a' } }; } }; };
  const G0 = { id: 'g' };
  await T(async () => { const P = page({ isTournament: true }); await P.f.acceptFriendCommit('i1'); chk('H1 正對照：錦標賽大廳接受 ⇒ 先坐下（帶房間與邀請人核對），再換頁，各一次', JSON.stringify(P.log.filter((x) => x[0] !== 'dismiss')) === JSON.stringify([['join', 'AB12', '我', 'player', { made: 7, by: 'o-a' }], ['nav', 'join', 'AB12']]), P.log); });
  for (const [n, mut] of [['按了進場、畫面還沒換', (s) => { s.tBusy = true; }], ['比賽已經開始', (s) => { s.tStep = 'playing'; s.game = G0; }], ['輪到自己的比賽（還沒有房號）', (s) => { s.tMyMatch = { entered: false, enterOpenAt: 1 }; }], ['比賽進場過又回到大廳', (s) => { s.tMyMatch = { entered: true, enterOpenAt: 1 }; }], ['換了帳號', (s) => { s.firebaseUser = { uid: 'other' }; }], ['剛按下開始配對', (s) => { s.$matchView = { casual: { state: { busy: true, view: null } }, ranked: null }; }]]) {
    await T(async () => { const x = slow(), P = page({ isTournament: true, acceptRoomInvite: x.acceptRoomInvite }); const run = P.f.acceptFriendCommit('i1'); await tick(); mut(P.st); x.g.go(); await run;
    chk('H2 等伺服器回應時「' + n + '」⇒ 不進房、不換頁', !P.has('join') && !P.has('nav') && P.st.friendBusy === false, P.log); });
  }
  await T(async () => { const x = slow(), P = page({ acceptRoomInvite: x.acceptRoomInvite }); const run = P.f.acceptFriendCommit('i1'); await tick(); P.st.$matchView = { casual: { state: { entered: true } }, ranked: null }; x.g.go(); await run; chk('H2b 等回應時配對成立 ⇒ 畫面一步都不動', P.st.mode === null && P.st.roomCode === '' && !P.has('join'), [P.st.mode, P.log]); });
  await T(async () => { const x = slow(), P = page({ acceptRoomInvite: x.acceptRoomInvite }); const run = P.f.acceptFriendCommit('i1'); await tick(); P.st.firebaseUser = { uid: 'other' }; x.g.go(); await run; chk('H2c 等回應時換了帳號 ⇒ 不替新帳號關掉邀請、不跳訊息', P.log.length === 0, P.log); });
  await T(async () => { const g = gate(), P = page({ isTournament: true, joinRoom: async () => { await g.p; return { seats: [] }; } }); const run = P.f.acceptFriendCommit('i1'); await tick(5); P.st.tStep = 'playing'; g.go(); await run; chk('H3 坐下那一發在路上時比賽開始 ⇒ 座位還回去、不換頁', P.has('leave') && !P.has('nav'), P.log); });
  await T(async () => { const P = page({ mode: 'local', game: G0, joinRoom: async () => { throw new Error('邀請你的人已經離開房間'); } }); await P.f.acceptFriendCommit('i1'); chk('H4 打 AI 時接受但進房失敗 ⇒ 留在原局，不換頁、不動盤面', !P.has('nav') && P.st.game === G0 && P.st.mode === 'local' && P.log.some((x) => x[0] === 'alert' && /離開/.test(x[1])), P.log); });
  await T(async () => { const P = page({ mode: 'local', game: G0 }); await P.f.acceptFriendCommit('i1'); chk('H5 打 AI 時接受成功 ⇒ 換頁一次', P.log.filter((x) => x[0] === 'nav').length === 1 && P.log.filter((x) => x[0] === 'join').length === 1, P.log); });
  await T(async () => { const P = page({ isTReplay: true, game: G0, mode: 'online' }); await P.f.acceptFriendCommit('i1'); chk('H6 看回放時接受成功 ⇒ 換頁一次', P.log.filter((x) => x[0] === 'nav').length === 1, P.log); });
  await T(async () => { const P = page({ mode: 'online' }); await P.f.acceptFriendCommit('i1'); chk('H7 在大廳接受 ⇒ 原地進房，不換頁', P.has('join') && !P.has('nav') && P.st.onlineStep === 'room' && P.st.roomCode === 'AB12', P.log); });
  await T(async () => { const P = page({ mode: 'online', game: G0 }); await P.f.acceptFriendCommit('i1'); chk('H8 正在真人對戰 ⇒ 連接受都不送', P.log.length === 1 && P.log[0][0] === 'alert', P.log); });
  await T(async () => { let n = 0; const P = page({ mode: 'online', joinRoom: async (...a) => { P.log.push(['join', ...a]); if (!n++) throw new Error('對戰位已滿'); return { seats: [] }; } }); await P.f.acceptFriendCommit('i1'); const j = P.log.filter((x) => x[0] === 'join'); chk('H9 真的坐滿才問觀戰；改觀戰仍帶同一組核對資料', P.has('confirm') && j.length === 2 && j[1][3] === 'watch' && j[1][4].made === 7, P.log); });
  await T(async () => { const P = page({ mode: 'online', joinRoom: async () => { throw new Error('房間已經開始對戰'); } }); await P.f.acceptFriendCommit('i1'); chk('H10 已經開打 ⇒ 不問觀戰，只說明原因', !P.has('confirm') && P.has('alert'), P.log); });
  await T(async () => { const P = page({ isTournament: true, tMyMatch: { roomId: 'T9', entered: true } }); await P.f.friendRun({ act: 'twatch', room: 'T9' }); chk('H11 觀戰碰到自己的比賽 ⇒ 只說明，不會變成進場', !P.has('spectate') && P.has('alert'), P.log); });
  await T(async () => { const P = page({ roomInvites: [{ id: 'his1', kind: 'duel', fid: 'f1', expAt: Date.now() + 9e4 }], mode: 'online' }); await P.f.friendDuel({ act: 'duel', fid: 'f1' }); chk('H12 他剛好也邀了我 ⇒ 直接接受他那一筆，不另外開房', !P.has('create') && P.has('join'), P.log); });
  await T(async () => { const P = page({ mode: 'online', myOldRooms: ['old'], sendRoomInvite: async () => ({ ok: false, code: 'x', message: '失敗' }) }); await P.f.friendDuel({ act: 'duel', fid: 'f1', from: '/friends' }); chk('H13 邀請沒送出去 ⇒ 舊房不動，只收掉這次開的、而且只剩我一個人的房', !P.has('release') && P.has('close') && P.log.some((x) => x[0] === 'fleave'), P.log); });
  await T(async () => { const P = page({ mode: 'online', closeRoomIfAlone: async () => false, sendRoomInvite: async () => ({ ok: false, code: 'x', message: '失敗' }) }); await P.f.friendDuel({ act: 'duel', fid: 'f1' }); chk('H14 剛好有人進來 ⇒ 不收房、不把房主帶走', !P.has('fleave') && P.has('alert'), P.log); });
  await T(async () => { const P = page({ mode: 'local', game: G0, tAlertMatch: { enterOpenAt: 1 } }); await P.f.acceptFriendCommit('i1'); chk('H14b 打 AI 時自己的比賽已經開放進場 ⇒ 連接受都不送', P.log.length === 1 && P.log[0][0] === 'alert', P.log); });
  await T(async () => { const P = page({ mode: 'local', game: G0, friendGoNavigate: () => false }); await P.f.acceptFriendCommit('i1'); chk('H14c 換不了頁 ⇒ 座位還回去、說明原因', P.has('leave') && P.log.some((x) => x[1] === 'nostore'), P.log); });
  await T(async () => { const g = gate(), P = page({ mode: 'online', createRoom: async () => { P.log.push(['create']); await g.p; return 'NEW1'; } }); const run = P.f.friendDuel({ act: 'duel', fid: 'f1' }); await tick(); P.st.tAlertReady = true; g.go(); await run; chk('H14d 開房途中輪到比賽 ⇒ 收掉剛開的房，不進去', P.has('close') && P.st.roomCode === '', P.log); });
  await T(async () => { const g = gate(), P = page({ casualVerGate: async () => { await g.p; return false; } }); const run = P.f.friendRun({ act: 'join', room: 'AB12' }); await tick(); P.st.firebaseUser = { uid: 'other' }; g.go(); await run; chk('H14e 版本檢查途中換了帳號 ⇒ 不進房', !P.has('join'), P.log); });
  await T(async () => { const P = page({ mode: 'online', roomInvites: [{ id: 'i1', kind: 'duel', fid: 'f1', expAt: Date.now() + 9e4 }], acceptRoomInvite: async () => ({ ok: false, kind: 'network', message: '連線失敗' }) }); await P.f.acceptFriendCommit('i1'); chk('H14f 接受的回應沒回來 ⇒ 留著那一筆，可以再按', P.st.inviteKept?.id === 'i1' && !P.has('dismiss'), P.log); P.st.acceptRoomInvite = async () => ({ ok: false, kind: 'rejected', message: '已失效' }); await P.f.acceptFriendCommit('i1'); chk('H14g 伺服器說失效 ⇒ 本機也拿掉，下一次按就會改成開房', P.st.inviteKept === null && P.st.roomInvites.length === 0); });
  await T(async () => { const cb = /subscribeRoomInvites\((\(l\) => \{ const k = inviteKept;[^\n]*\})\)\);/.exec(PG)?.[1]; const S = { inviteKept: { id: 'k', expAt: Date.now() + 9e4 }, roomInvites: [] }; const go = cb && new Function('S', 'with(S){return ' + cb + '}')(S); go?.([{ id: 'x' }]); const a = S.roomInvites.map((x) => x.id).join(); S.inviteKept.expAt = 1; go?.([]); chk('H14h 留著的那一筆真的在清單裡，過期就不留；換帳號先清掉', a === 'x,k' && S.roomInvites.length === 0 && /return \(\) => \{ inviteKept = null; setRoomInviteProbe\(null\); \};/.test(PG), a); });
  chk('H14i 離開房間 ⇒ 存著的倒數清掉；偏好同步後通知面板', /if \(sentLoaded && !code\) \{ try \{ sessionStorage\.removeItem\(SENT_KEY\)/.test(PG) && /setItem\(KEY_FRIEND_INVITE[^\n]*dispatchEvent\(new Event\(FRIEND_INVITE_EVENT\)\)/.test(src('src/lib/notify.ts')) && /addEventListener\(FRIEND_INVITE_EVENT/.test(src('src/lib/friends/FriendInvitePref.svelte')));
  await T(async () => { const P = page({ FRIEND_SEAT_OK: false, mode: 'online' }); await P.f.friendRun({ act: 'duel', fid: 'f1' }); chk('H15 不支援指定座位的後端 ⇒ 不開房、不進房', !P.has('create') && !P.has('join'), P.log); });
  await T(async () => { const P = page({ mode: 'online', roomCode: 'AB12', sendRoomInvite: async () => ({ ok: true, data: { id: '', ttlSec: 60 } }) }); chk('H16 舊伺服器看不懂觀戰邀請 ⇒ 說明，不當成成功', /還沒有更新/.test(await P.f.sendFriendInvite('f1', 'n', 'watch'))); });
  chk('H17 觀戰按鈕：配對的房還在等人 ⇒ 停用', /const friendWatchFull = [^\n]*autoMatch\?: boolean \}\)\.autoMatch === true/.test(PG));
}

// ── I 入座判準（純函式）──
console.log('I 入座的那一次交易用最新資料');
const files = []; process.on('exit', () => { for (const p of files) try { unlinkSync(p); } catch { /* noop */ } });
const RO = src('src/lib/game/room-oracle.ts');
const names = [...RO.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/oracle-client'/g)].flatMap((m) => m[1].replace(/\/\/[^\n]*/g, '').split(',').map((s) => s.trim()).filter((s) => s && !s.startsWith('type ')).map((s) => s.split(/\s+as\s+/)[0]));
async function bundle(entry, mocks, o, define = {}) {
  const e = join(ROOT, '.v6775-' + o); files.push(e);
  await build({ entryPoints: [join(ROOT, entry)], outfile: e, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', define, plugins: [{ name: 'm', setup(b) { b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: 'mk' } : a.path.startsWith('$lib/') ? { path: join(ROOT, 'src/lib', a.path.slice(5)) + '.ts' } : null)); b.onLoad({ filter: /.*/, namespace: 'mk' }, (a) => ({ contents: mocks[a.path] })); } }] });
  return import(pathToFileURL(e).href);
}
{
  let doc = null, swap = null, puts = 0;   // swap：第一次讀到之後、交易重讀之前，房間變成什麼樣子
  globalThis.__s5 = { OracleRoomIdentityChanged: class extends Error {}, oracleCurrentUid: () => 'me', oracleAuth: async () => ({ uid: 'me', token: 't' }),
    oracleGetRoom: async () => { const d = JSON.parse(JSON.stringify(doc)); if (swap) { Object.assign(doc, swap); swap = null; } return d; }, oracleUpsertRoom: async (c, d) => { puts++; doc = d; return { ok: true, room: d }; }, oracleUpsertRoomDelta: async (c, d) => { puts++; doc = d; return { ok: true, room: d }; } };
  const fs = ['doc', 'getDoc', 'setDoc', 'updateDoc', 'onSnapshot', 'runTransaction', 'serverTimestamp', 'collection', 'query', 'where', 'orderBy', 'limit', 'getDocs', 'addDoc', 'deleteDoc', 'Timestamp', 'getFirestore', 'increment', 'deleteField'];
  const M = await bundle('src/lib/game/room-oracle.ts', { './oracle-client': [...new Set(names)].map((n) => `export const ${n} = globalThis.__s5['${n}'] ?? (() => {});`).join('\n'), '$lib/firebase': 'export const auth = { currentUser: null }, db = {};', 'firebase/auth': 'export const onAuthStateChanged = () => () => {}, signInAnonymously = () => {};', 'firebase/firestore': fs.map((n) => `export const ${n} = () => {};`).join('\n') }, 'ro.mjs').catch((e) => { chk('I0 打包', false, e.message); return null; });
  const s = (u) => ({ uid: u ?? null, name: u ?? null, deckEntries: null, ready: false }), R = (st, us, o = {}) => ({ status: st, schemaVersion: 2, _version: 1, createdAt: 7, hostUid: us[0], seats: Array.from({ length: 10 }, (_, i) => s(us[i])), ...o });
  const J = async (d, sw, ...a) => { doc = d; swap = sw; puts = 0; try { await M.joinRoom('AB12', 'n', ...a); return doc.seats.findIndex((x) => x.uid === 'me'); } catch (e) { return e.message; } };
  chk('I0 HEAD-FAIL 錨點：seatIssue 在', !!M?.seatIssue);
  if (M) {
    const no = async (n, re, ...a) => { const r = await J(...a); chk(n, typeof r === 'string' && re.test(r) && puts === 0 && !doc.seats.some((x) => x.uid === 'me' && a[2] === undefined), r); };
    await no('I1 讀到之後關閉觀戰 ⇒ 不坐', /沒有開放觀戰/, R('lobby', ['a']), { spectatorsAllowed: false }, 'watch');
    await no('I2 讀到之後對戰結束 ⇒ 不坐', /已結束/, R('playing', ['a', 'b']), { status: 'ended' }, 'watch');
    await no('I3 同房號換了一間 ⇒ 不坐', /已經關閉/, R('lobby', ['a']), { createdAt: 99 }, 'player', { made: 7 });
    await no('I4 邀請人離開、換了別人當房主 ⇒ 不坐', /已經離開/, R('lobby', ['a']), { seats: R('lobby', ['z']).seats }, 'player', { made: 7, by: 'a' });
    await no('I5 讀到之後開打 ⇒ 說開打，不是說坐滿', /已經開始對戰/, R('lobby', ['a']), { status: 'playing' }, 'player');
    await no('I6 配對的等待房 ⇒ 觀戰、對戰都不行', /配對的房間/, R('lobby', ['a'], { autoMatch: true }), null, 'watch');
    chk('I7 配對的房開打之後照常觀戰', (await J(R('playing', ['a', 'b'], { autoMatch: true }), null, 'watch')) === 2);
    chk('I8 我坐對戰位卻要觀戰 ⇒ 不動我的座位', /對戰位/.test(await J(R('lobby', ['a', 'me']), null, 'watch')) && doc.seats[1].uid === 'me');
    chk('I9 我坐觀戰位、要坐對戰 ⇒ 換過去，觀戰位還回去', (await J(R('lobby', ['a', null, 'me']), null, 'player')) === 1 && doc.seats[2].uid === null);
    chk('I10 正對照：核對資料都對 ⇒ 坐下；自己的對戰已開打 ⇒ 回得去', (await J(R('lobby', ['a']), null, 'player', { made: 7, by: 'a' })) === 1 && (await J(R('playing', ['a', 'me']), null, 'player', {})) === 1);
    chk('I11 正對照：沒指定座位 ⇒ 原本的規則（滿了坐觀戰位）', (await J(R('lobby', ['a', 'b']), null)) === 2);
    chk('I12 不是我開的房 ⇒ 不能用「沒有人來」收掉', (doc = R('lobby', ['me'], { hostUid: 'other' }), await M.closeRoomIfAlone('AB12')) === false && doc.seats[0].uid === 'me');
  }
}

// ── K 伺服器 ──
console.log('K 伺服器：核准結果固定、私密房、收件、推播');
{
  const SAP = readPatch(join(ROOT, 'oracle-admin/server_admin_patch.js'));
  const FR = SAP.slice(SAP.indexOf('// >>> PTCG-FRIENDS-BLOCK-START'), SAP.indexOf('// <<< v208-friend-room-invite')), RC = extractBlock(SAP, '// >>> PTCG-ROOMS-COMBINED-BLOCK-START', '// <<< PTCG-ROOMS-COMBINED-BLOCK-END', 2000);
  let skew = 0; const now0 = Date.now; Date.now = () => now0() + skew;
  const E = (k) => k + '@x.com', hash = new Function(SAP.slice(SAP.indexOf('    function _frHash('), SAP.indexOf('\n    }', SAP.indexOf('    function _frHash(')) + 6) + '\nreturn _frHash')();
  const id = (x, y) => [E(x), E(y)].sort().join('|'), fid = (x, y) => hash(id(x, y));
  const row = (x, y) => { const [a, b] = id(x, y).split('|'); return { _id: id(x, y), fid: fid(x, y), a, b, status: 'accepted', requester: a, blockedBy: null, nickA: 'n', nickB: 'n', createdAt: 1, updatedAt: 1 }; };
  const seat = (k) => (k ? { uid: 'o-' + k, email: E(k), name: k } : { uid: null, email: null, name: null });
  const room = (_id, status, a, b, o = {}) => ({ _id, _version: 1, status, roomName: 'n', hostName: 'h', createdAt: 7, updatedAt: Date.now(), heartbeats: { 0: Date.now() }, seats: [seat(a), seat(b), ...Array.from({ length: 8 }, () => seat())], ...o });
  const IDX = { rooms: [{ status: 1, updatedAt: -1 }], tournamentRegistrations: [{ email: 1, registeredAt: -1, name: 1 }, { eventId: 1 }], tournamentEvents: [{ status: 1 }], tournamentMatches: [{ eventId: 1, status: 1 }] };
  let hold = null;
  const mk = async (rooms, o = {}) => {
    const pushes = [];
    const db = makeFakeDb({ tournamentConfig: [{ _id: 'friendsConfig', enabled: true }], friendships: ['ab', 'ac', 'ad'].map(([x, y]) => row(x, y)), rooms, tournamentRegistrations: [], tournamentEvents: [], tournamentMatches: [], tournamentPushPrefs: o.prefs ?? [], tournamentPushSubs: [] }, { indexes: IDX });
    const slow = { collection: (n) => { const c = db.collection(n); return n !== 'rooms' ? c : new Proxy(c, { get: (t, k) => (k === 'findOne' ? async (...a) => { const r = await t.findOne(...a); if (hold) await hold.p; return r; } : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) }); } };
    const app = express(); app.use(express.json()); app.locals._adminScanYield = makeYield(200); const con = { log() {}, warn() {}, error() {} };
    app.get('/api/tournament/event', (q, s) => s.json({ events: [] })); app.all('/api/tournament/push/prefs', (q, s) => s.json({ orig: 1 })); app.get('/api/rooms', (q, s) => s.json({ rooms: [] }));
    const st = app._router.stack, ev = st.splice(st.findIndex((l) => l.route), 2);
    await new Function('app', 'db', 'console', 'return (async()=>{' + RC + '\n})()')(app, db, con);
    const X = await new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'TADMIN', 'console', 'ptcgPushTo', 'return (async()=>{' + FR + '\nreturn { keyFor: _frRinvKeyFor, map: _frRinv, last: _frRinvLast };})()')(app, slow, fakeTournIdentity, () => false, { apps: [1], auth: () => ({ getUserByEmail: async (e) => ({ uid: 'fb' + e[0] }) }) }, con, async (u) => { pushes.push(u); return 1; });
    st.push(...ev); const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); }), base = 'http://127.0.0.1:' + srv.address().port;
    const req = async (m, p, who, body, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', ...(who ? asUser({ uid: 'fb' + who, email: E(who), name: who }) : {}), ...h }, body: body ? JSON.stringify(body) : undefined }); const t = await r.text(); let b = null; try { b = JSON.parse(t); } catch { /* 204 */ } return { s: r.status, b, t }; };
    return { X, db, req, locals: app.locals, pushes, R: db._store.get('rooms'), close: () => srv.close(), inv: async (w, to, c, kind = 'duel') => { skew += 10100; return (await req('POST', '/api/friends/room-invite', w, { fid: fid(w, to), roomId: c, v: 2, kind })).b.id; }, acc: (w, i, as) => req('POST', '/api/friends/invite-accept', w, { id: i, ...(as ? { as } : {}) }) };
  };
  const S = await mk([room('RM01', 'lobby', 'a'), room('PRV1', 'lobby', 'z', null, { visible: false }), room('PRV2', 'playing', 'y', 'x', { visible: false }), room('AUTO', 'lobby', 'd', null, { autoMatch: true })]);
  let i = await S.inv('a', 'b', 'RM01'); const two = await Promise.all([S.acc('b', i), S.acc('b', i, 'watch')]);
  chk('K1 同一筆同時按「對戰」與「觀戰」⇒ 兩邊拿到同一個結果', two.every((r) => r.s === 200) && two[0].b.as === two[1].b.as, two.map((r) => r.b));
  chk('K2 核准附上入座要核對的房間與邀請人；重送結果不變', two[0].b.made === 7 && two[0].b.by === 'o-a' && (await S.acc('b', i, 'watch')).b.as === two[0].b.as, two[0].b);
  await S.req('POST', '/api/friends/invite-cancel', 'a', { id: i }); chk('K3 對方已經接受 ⇒ 邀請人不能再收回（重送仍拿得到同一個結果）', (await S.acc('b', i)).s === 200);
  i = await S.inv('a', 'c', 'RM01'); S.R.get('RM01').seats[0] = seat('z'); chk('K4 邀請人已經離開房間 ⇒ 失效，而且整筆作廢（反過來邀他不會被當成互邀）', (await S.acc('c', i)).b.code === 'friends-rinv-expired' && ![...S.X.map.values()].flat().some((e) => e.id === i && e.exp > Date.now())); S.R.get('RM01').seats[0] = seat('a');
  for (const [n, act] of [['取消', (x) => S.req('POST', '/api/friends/invite-cancel', 'a', { id: x })], ['封鎖', () => S.req('POST', '/api/friends/block', 'd', { fid: fid('a', 'd') })], ['到期', () => { skew += 180000; }]]) {
    i = await S.inv('a', n === '封鎖' ? 'd' : 'c', 'RM01'); hold = gate(); const p = S.acc(n === '封鎖' ? 'd' : 'c', i); await tick(40); const h = hold; hold = null; await act(i); h.go(); chk('K5 查房途中' + n + ' ⇒ 不能接受', (await p).s === 409);
  }
  const jwt = (u) => ({ authorization: 'Bearer x.' + Buffer.from(JSON.stringify({ uid: u })).toString('base64url') + '.y' }), Q = '/api/rooms?status=lobby%2Cplaying';
  const other = await S.req('GET', Q, null, null, jwt('o-q')), own = await S.req('GET', Q, null, null, jwt('o-z')), bad = await S.req('GET', Q, null, null, { authorization: 'Bearer zzz' });
  chk('K6 別人的原始回應裡沒有私密房號（等待中、對戰中都沒有；憑證讀不出來也沒有）', !/PRV1|PRV2/.test(other.t + bad.t) && /RM01/.test(other.t), other.b.rooms.map((r) => r._id));
  chk('K7 坐在裡面的人仍看得到自己那一間（回得去舊房），看不到別間私密房', /PRV1/.test(own.t) && !/PRV2/.test(own.t));
  // 舊版網頁的列表走核心端點 ⇒ rooms-out 那一層也要過濾（抽正式的轉換段實跑）
  await T(async () => { const seg = SAP.slice(SAP.indexOf('            let _out = body;\n            try {\n              _out = _transformRoomsBody'), SAP.indexOf('            return _origJson(_out);')); const go = new Function('body', '_transformRoomsBody', '_kind', '_logSince', '_logh', 'app', 'req', seg + ';return _out;');
    const r = go({ rooms: [{ _id: 'PUB' }, { _id: 'PRV', visible: false, seats: [{ uid: 'q' }] }] }, (b) => b, 'list', null, null, { locals: S.locals }, { headers: jwt('o-q') }); chk('K7b 舊版網頁的列表也沒有別人的私密房', seg.length > 100 && r.rooms.length === 1 && r.rooms[0]._id === 'PUB', r); });
  chk('K8 列表沒變照樣 204', (await S.req('GET', Q + '&h=' + encodeURIComponent(other.b.h), null, null, jwt('o-q'))).s === 204);
  S.R.get('RM01').visible = false; i = await S.inv('a', 'b', 'RM01'); const kb = await S.X.keyFor('fbb');
  const oldPage = await S.req('GET', Q + '&iv=' + kb, null, null, jwt('o-b')), newPage = await S.req('GET', Q + '&iv=' + kb + '&ic=2', null, null, jwt('o-b'));
  chk('K9 舊版網頁被邀請 ⇒ 列表裡有那間私密房（它靠列表跳視窗）；新版網頁 ⇒ 邀請裡沒有房號，接受後才給', oldPage.b.rooms.some((r) => r._id === 'RM01') && oldPage.b.inv[0].roomId === 'RM01' && newPage.b.inv.length === 1 && !newPage.t.includes('RM01'), newPage.b.inv);
  chk('K10 /event：收件碼對、登入的不是本人 ⇒ 不給', (await S.req('GET', '/api/tournament/event?ic=2&iv=' + kb, 'b')).b.inv?.length === 1 && !(await S.req('GET', '/api/tournament/event?ic=2&iv=' + kb, 'c')).b.inv);
  S.db._log.length = 0; await S.req('GET', '/api/tournament/event?ic=2&iv=' + kb, 'b'); chk('K11 核對身分不多查資料庫', S.db._log.length === 0);
  S.R.set('BUSY', room('BUSY', 'playing', 'b', 'x')); skew += 6000; S.pushes.length = 0; await S.inv('a', 'b', 'RM01'); await tick(30); const n1 = S.pushes.length; await S.inv('a', 'c', 'RM01'); await tick(30); chk('K11b 對方正在真人對戰 ⇒ 不推播；正對照：沒在打 ⇒ 推一次', n1 === 0 && S.pushes.length === 1, [n1, S.pushes]); S.R.delete('BUSY');
  S.R.get('AUTO').seats[0] = seat('a'); chk('K12 配對的房還在等人 ⇒ 不能邀請觀戰', (skew += 10100, (await S.req('POST', '/api/friends/room-invite', 'a', { fid: fid('a', 'c'), roomId: 'AUTO', v: 2, kind: 'watch' })).b.code) === 'friends-rinv-no-watch');
  S.R.set('OFF1', room('OFF1', 'playing', 'c', 'x', { spectatorsAllowed: false })); skew += 6000; const f = (await S.req('GET', '/api/friends/list', 'a')).b.friends.find((x) => x.fid === fid('a', 'c'));
  chk('K13 公開房關觀戰 ⇒ 舊欄位 roomId 明確是 null', f.play.k === 'busy' && f.roomId === null && 'roomId' in f, f);
  for (let n = 0; n < 6000; n++) S.X.last.set('u:' + n, Date.now()); skew += 1; await S.inv('a', 'b', 'RM01'); chk('K14 限速紀錄有硬上限', S.X.last.size <= 5003, S.X.last.size); S.close();
  const P = await mk([], { prefs: [{ _id: 'fba', notifyCommunity: false, friendInvite: false }] }); P.db._log.length = 0;
  const g = await P.req('GET', '/api/tournament/push/prefs', 'a'); chk('K15 偏好併在原本那一次讀取（一次查詢、原欄位不變）', g.b.prefsApi === 1 && g.b.known === true && g.b.notifyCommunity === false && g.b.friendInvite === false && P.db._log.length === 1, [g.b, P.db._log.length]);
  await P.req('POST', '/api/tournament/push/prefs', 'a', { friendInvite: true }); chk('K16 切換只改這一欄；社群賽的更新照舊交給原端點', P.db._store.get('tournamentPushPrefs').get('fba').friendInvite === true && P.db._store.get('tournamentPushPrefs').get('fba').notifyCommunity === false && (await P.req('POST', '/api/tournament/push/prefs', 'a', { notifyCommunity: true })).b.orig === 1); P.close();
  Date.now = now0;
  // 通知真的送到才算（穿過正式的推播函式）
  const blk = extractBlock(SAP, '// >>> v237-shutdown-and-alert', '// <<< v237-shutdown-and-alert', 1500);
  const alert = async (subs, send) => { let finds = 0, del = 0; const f = new Function('process', 'app', 'TADMIN', 'db', '_webpush', 'console', 'setTimeout', 'setInterval', 'ptcgBackupCheck', '_rsBuf', '_rsJobs', 'tReplayStepsFlush', blk + '\nreturn ptcgAdminAlert;')({ on() {}, uptime: () => 999, env: { ADMIN_EMAILS: 'q@x.com' } }, { locals: {} }, { auth: () => ({ getUserByEmail: async () => ({ uid: 'q' }) }) }, { collection: () => ({ find: () => { finds++; return { limit: () => ({ toArray: async () => subs }) }; }, deleteOne: async () => { del++; } }) }, { sendNotification: send }, { warn() {} }, () => ({}), () => ({}), async () => '', new Map(), new Set(), () => {}); return [await f('backup', 't', 'b'), finds, del]; };
  const two2 = [{ _id: 1, sub: { n: 1 } }, { _id: 2, sub: { n: 2 } }], rej = (c) => Promise.reject(Object.assign(new Error('x'), { statusCode: c }));
  chk('K17 沒有裝置、全部失敗 ⇒ 不算已通知；有一台成功 ⇒ 算；每次只查一次訂閱，失效的刪掉', JSON.stringify([await alert([], async () => {}), await alert(two2, () => rej(500)), await alert(two2, (s) => (s.n === 1 ? rej(410) : Promise.resolve()))]) === '[[false,1,0],[false,1,0],[true,1,1]]');
  chk('K18 備份自查跟硬碟檢查同一個排程', /await ptcgBackupCheck\(\);/.test(blk) && !/setInterval\(ptcgBackupCheck/.test(SAP));
}

// ── L 收件先後、換帳號 ──
console.log('L 收件的先後順序');
{
  const C = await bundle('src/lib/friends/room-invite.ts', {}, 'ri.mjs'); let cur = []; const K = 'a'.repeat(24), I = (id) => ({ id, from: 'x', ttl: 9e4, kind: 'duel', fid: 'abcdef01', room: 'r', host: 'h' });
  C.setRoomInviteProbe(K); C.subscribeRoomInvites((l) => { cur = l; });
  const old = C.inviteTicket?.(); if (!old) chk('L0 HEAD-FAIL 錨點：inviteTicket 在', false); else {
    C.ingestRoomInvites([I('aaaa1')], Date.now(), C.inviteTicket()); C.ingestRoomInvites([], Date.now(), C.inviteTicket()); C.ingestEventInvites([I('aaaa1')], old); chk('L1 已取消的邀請不會被晚到的 /event 帶回來', cur.length === 0, cur);
    const t = C.inviteTicket(), h = globalThis[C.ROOM_INVITE_HOOK_KEY]; h.same(h.ticket()); C.ingestEventInvites([I('aaaa1')], t); chk('L2 大廳回 204（沒變）之後，更早送出的 /event 也不採用', cur.length === 0);
    const b4 = C.inviteTicket(); C.setRoomInviteProbe(null); C.setRoomInviteProbe(K); C.ingestEventInvites([I('aaaa1')], b4); chk('L3 同一個帳號登出再登入 ⇒ 舊登入送出的回應作廢', cur.length === 0);
    C.ingestEventInvites([I('aaaa2')], C.inviteTicket()); chk('L4 正對照：新送出的照收；新伺服器沒有房號也能跳', cur.length === 1 && cur[0].roomId === '' && !!C.pickRoomInvite(cur, [], new Set(), Date.now(), 'u'), cur);
    chk('L4b 大廳那一發晚到沒採用 ⇒ 回 false（列表簽章不留，下一發重拿）；沒登入 ⇒ 不影響簽章', (() => { const o = C.inviteTicket(); C.ingestEventInvites([I('aaaa2')], C.inviteTicket()); const a = C.ingestRoomInvites([I('aaaa3')], Date.now(), o); C.setRoomInviteProbe(null); const b = C.ingestRoomInvites(undefined, Date.now(), C.inviteTicket()); C.setRoomInviteProbe(K); C.ingestEventInvites([I('aaaa2')], C.inviteTicket()); return a === false && b === true; })());
    const e1 = cur[0].expAt; C.ingestEventInvites([{ ...I('aaaa2'), ttl: 9.9e4 }], C.inviteTicket()); chk('L5 同一筆的到期時間只會往前，不會越收越晚', cur[0].expAt === e1);
  }
}

{
  // 真正的呼叫端：大廳輪詢有領號碼、204 有推進號碼、晚到沒採用就不留簽章
  const OC = src('src/lib/game/oracle-client.ts'), a = OC.indexOf('export async function oracleListRoomsCombined('), code = transformSync(OC.slice(a, OC.indexOf('\n}\n', a) + 3).replace('export ', ''), { loader: 'ts' }).code;
  const calls = [], hook = { probeQuery: () => '&iv=old', ticket: () => ({ q: '&iv=new', n: 1 }), same: (t) => calls.push(['same', t.n]), ingest: (r, t) => { calls.push(['ingest', t.n]); return hook.ret; } }; let api = null, url = '';
  const f = new Function('oracleApi', 'ROOMS_UNCHANGED', 'ROOMS_COMBINED_UNSUPPORTED', 'globalThis', code + ';return oracleListRoomsCombined;')(async (u) => { url = u; return api; }, 'UN', 'NO', { __ptcgRoomInviteHook: hook });
  api = undefined; const r1 = await f('H'); api = { combined: true, h: 'h2', rooms: [] }; hook.ret = false; const r2 = await f('H'); hook.ret = true; const r3 = await f('H');
  chk('L6 大廳輪詢真的有領號碼；204 也推進號碼；晚到沒採用 ⇒ 不留簽章', url.includes('&iv=new') && r1 === 'UN' && calls[0][0] === 'same' && calls[1][0] === 'ingest' && r2.h === '' && r3.h === 'h2', [url, calls, r2, r3]);
}

// ── M 手機 500 自救 ──
console.log('M 頁面程式載入失敗的自救');
{
  const D = await bundle('src/lib/load-rescue.ts', {}, 'lr.mjs').catch(() => null);
  if (!D) chk('M0 HEAD-FAIL 錨點：load-rescue 在', false); else {
    chk('M1 代碼：檔案抓不到附檔名；程式出錯附訊息', D.loadErrorCode(new TypeError('Failed to fetch dynamically imported module: https://s.com/_app/immutable/nodes/9.abc123.js')) === 'L nodes/9.abc123.js' && D.loadErrorCode(new TypeError('x is not a function')) === 'E TypeError: x is not a function');
    const base = 'https://s.com/_app/immutable/', T = { 'https://s.com/': '<link href="./_app/immutable/entry/start.AAAAAAAA.js">', [base + 'entry/start.AAAAAAAA.js']: 'import{a}from"../chunks/BBBBBBBB.js";const d=["../nodes/9.CCCCCCCC.js","../assets/9.DDDDDDDD.css"]', [base + 'chunks/BBBBBBBB.js']: 'import"./-thVoHmm.js"', [base + 'chunks/-thVoHmm.js']: '', [base + 'nodes/9.CCCCCCCC.js']: 'import"../chunks/BBBBBBBB.js"', [base + 'assets/9.DDDDDDDD.css']: '' };
    const got = []; const n = await D.refetchAssets('https://s.com/', async (u, o) => { got.push([u, o.cache]); const k = u.split('?')[0]; return { ok: k in T, text: async () => T[k] ?? '' }; }, async () => { got.push(['清快取', 'reload']); });
    chk('M2 先抓首頁（帶不重複的參數，Service Worker 給不了舊的）、清掉 Service Worker 的快取，再把用得到的檔案全部繞過快取重抓，每檔一次', n === 5 && got.length === 7 && /^https:\/\/s\.com\/\?_r=\d+$/.test(got[0][0]) && got[1][0] === '清快取' && got.every((x) => x[1] === 'reload') && new Set(got.map((x) => x[0])).size === 7, got);
    let k = 0; const many = await D.refetchAssets('https://s.com/', async () => ({ ok: true, text: async () => Array.from({ length: 30 }, () => `"./_app/immutable/chunks/x${String(++k).padStart(8, '0')}.js"`).join() }), async () => {}); chk('M3 有上限，不會無限抓', many <= 120, many);
    { let cleared = 0; const never = () => new Promise(() => {}); const t0 = Date.now(); const a = await D.refetchAssets('https://s.com/', never, async () => { cleared++; }, Date.now, 60).catch(() => 'x'); const b = await D.refetchAssets('https://s.com/', async (u) => (u.startsWith('https://s.com/?') ? { ok: true, text: async () => T['https://s.com/'] } : never()), async () => { cleared++; }, Date.now, 60); const c = await D.refetchAssets('https://s.com/', async () => ({ ok: false, status: 502, text: async () => '' }), async () => { cleared++; }).catch(() => 'x'); chk('M3b 網路卡住 ⇒ 會放棄，不會一直鎖著；首頁抓不到或主機出錯 ⇒ 快取一個都不清', a === 'x' && b === 0 && c === 'x' && cleared === 1 && Date.now() - t0 < 1500, [a, b, c, cleared]); }
    const ss = new Map(); globalThis.sessionStorage = { getItem: (a) => ss.get(a) ?? null, setItem: (a, b) => { ss.set(a, b); } }; Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
    D.noteLoadError(new Error('boom')); const a0 = D.mayAutoRescue(5e6); D.noteLoadError(new SyntaxError('Unexpected end of input')); const aS = D.mayAutoRescue(5e6); D.noteLoadError(new Error('Importing a module script failed.')); const a1 = D.mayAutoRescue(5e6), a1b = D.mayAutoRescue(5e6 + 500); D.markRescued(5e6); const a2 = D.mayAutoRescue(5e6 + 1000), a3 = D.mayAutoRescue(5e6 + 600001);
    chk('M4 只有檔案抓不到才自動救；重抓被打斷 ⇒ 下一次還能救；救完 10 分鐘內不再自動救', !a0 && aS && a1 && a1b && !a2 && a3, [a0, a1, a1b, a2, a3]);
    chk('M5 錯誤畫面有接上、救完有記時間、原因有記下來', /if \(!markRescued\(\) && auto\)[^\n]*\n\s*if \(got\) await hardRefreshNow\(\);/.test(src('src/routes/+error.svelte')) && /mayAutoRescue\(\)/.test(src('src/routes/+error.svelte')) && /noteLoadError\(error\)/.test(src('src/hooks.client.ts')));
  }
}
console.log(`══ v6.775 好友邀請複審修正：${pass} PASS / ${fails.length} FAIL ══`); process.exit(fails.length ? 1 : 0);
