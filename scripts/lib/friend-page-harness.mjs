/**
 * ⭐v6.775／v6.776 好友進場守衛共用的環境：把對戰頁的正式函式抽出來，放進可以控制狀態與時間的替身裡實跑。
 *   NAMES 列出的一律跑正式函式；其餘（進房、伺服器、換頁…）是 st 裡的替身。
 */
import { readFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const src = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
export const tick = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
export const gate = () => { let go; const p = new Promise((ok) => { go = ok; }); return { p, go }; };
export const PG = src('src/routes/game/+page.svelte');
export const fnSrc = (name) => {
  const m = new RegExp('\\n  (?:async )?function ' + name + '\\(').exec(PG);
  if (!m) return null;
  const e = PG.indexOf('\n  }\n', m.index); const one = PG.slice(m.index, PG.indexOf('\n', m.index + 1));
  return one.trimEnd().endsWith('}') && one.includes('{') ? one : PG.slice(m.index, e + 4);
};
export const NAMES = ['friendTournReady', 'friendBlocked', 'friendWhere', 'friendGoHere', 'friendRun', 'friendSeat', 'friendEnter', 'friendDuel', 'acceptFriendInvite', 'acceptFriendCommit', 'friendCtx', 'sendFriendInvite', 'friendTake', 'friendUnseat', 'friendShow', 'friendLeave', 'inviteForget', 'inviteKeep', 'inviteDecline', 'cancelFriendInvite', 'dropInvites', 'friendFromPush', 'friendHere', 'friendDue', 'friendMove', 'friendQuit', 'sameRoom'];
export const parts = NAMES.map(fnSrc); export const still = PG.match(/\n  const friendStill = [^\n]*/)?.[0];
/** ⭐v6.777 一行的箭頭函式也抽正式的。 */
export const arrows = ['friendPlaying', 'roomMade'].map((n) => (PG.match(new RegExp('\\n  const ' + n + ' = [^\\n]*'))?.[0] ?? '').replace('const ', 'var ')).join('');
export const JS = transformSync(parts.filter(Boolean).join('\n') + (still ?? '').replace('const friendStill', 'var friendStill') + arrows, { loader: 'ts' }).code;   // 舊版缺幾支也照跑，逐項各自翻紅
export function page(o = {}) {
  const log = []; const say = (k) => (...a) => { log.push([k, ...a.map((x) => (typeof x === 'object' ? { ...x } : x))]); };
  const st = {
    onlineLoading: false, friendBusy: false, firebaseUser: { uid: 'me' }, isAnonymous: false, tAlertReady: false, isTournament: false, isTReplay: false, tMyMatch: null, tAlertMatch: null, tAlertNow: 1000, inviteKept: null, tNow: 1000, tStep: 'lobby', tBusy: false, tError: '',
    cmBusy: false, cmActive: false, cmRoomOverlay: null, rkHandoffWait: null, $matchView: { casual: null, ranked: null }, hubBusy: (v) => ['casual', 'ranked'].some((k) => v[k]?.state && (v[k].state.busy || v[k].state.entered || v[k].state.view)),
    mode: null, onlineStep: 'join', game: null, myName: '我', roomCode: '', rkRoomCode: '', onlineError: '', amIHost: false, myUid: 'o-me', myEmailOldRoom: null, myOldRooms: [], roomInvites: [], inviteDismissed: new Map(), untrack: (f) => f(), ROOM_INVITE_MAX_TTL_MS: 180000, FRIEND_NO_SEAT_MSG: '這個網站不提供好友對戰', seatAgain: false, seatRetryable: (e) => e?.net === true, undoSeat: async (c, own) => { log.push(['leave', c, own]); return true; }, seatedRoom: async (c) => { log.push(['seated', c]); return { room: {}, idx: st.$seated ?? 1 }; }, leaveOnlineGame: async () => { log.push(['left']); st.roomCode = ''; st.onlineStep = 'join'; }, goto: async (u) => { log.push(['goto', u]); }, friendOppSeated: false, roomData: null, friendMutual: '', friendNow: 0, sentInvites: [],
    FRIEND_SEAT_OK: true, friendLeaveOk: null, friendDone: { id: '', room: '' }, friendGoCanStore: () => true, NO_STORE_MSG: 'nostore', mySeatIdx: -1, seatLeft: undefined, rkStay: false, tActiveRoom: '', tSpectateRoom: '', isTournSpectator: false,
    tForfeitAndLeave: async () => { log.push(['tforfeit']); st.tMyMatch = null; st.tStep = 'lobby'; st.game = null; }, tLeaveSpectate: () => { log.push(['tleavespec']); st.tStep = 'lobby'; st.isTournSpectator = false; st.game = null; }, tLeaveMatch: () => { log.push(['tleave']); st.tStep = 'lobby'; st.game = null; },
    rkGame: false, rkRoomCode: '', canAct: true, SEAT_FULL_MSG: '對戰位已滿', NO_STORE_MSG: 'nostore',
    friendsCtxFromAuth: async () => ({ uid: st.firebaseUser?.uid, token: 't' }), casualVerGate: async () => false, uiAlert: async (m) => { log.push(['alert', m]); }, uiConfirm: async () => { log.push(['confirm']); return true; },
    acceptRoomInvite: async () => ({ ok: true, data: { roomId: 'AB12', as: 'player', made: 7, by: 'o-a' } }), dismissRoomInvite: say('dismiss'), joinRoom: async (...a) => { log.push(['join', ...a]); return { seats: [{ uid: 'o-a' }, { uid: 'o-me' }], own: { uid: 'o-me', made: 7, at: 1 }, fresh: true }; }, leaveRoom: async (c) => { log.push(['leave', c]); },
    friendGoNavigate: (g) => { log.push(['nav', g.act, g.room]); return true; }, findMySeatIdx: (s, u) => s.findIndex((x) => x?.uid === u), startRoomSubscription: say('sub'), setSeatFirstChoice: async (...a) => { log.push(['first', ...a]); }, setIdleTimeout: async () => {}, _readLastFirstPref: () => 'random', _readLastIdle: () => 0,
    tSpectate: async (r) => { log.push(['spectate', r]); }, createRoom: async () => { log.push(['create']); return 'NEW1'; }, closeRoomIfAlone: async (c) => { log.push(['close', c]); return true; }, friendLeave: async (...a) => { log.push(['fleave', ...a]); }, releaseOldLobbyRooms: say('release'),
    sendRoomInvite: async () => ({ ok: true, data: { id: 'inv1', ttlSec: 180 } }), cancelRoomInvite: async () => {}, reclaimCasualSeat: async () => {}, oracleAuth: async () => ({ uid: 'o-me' }), ...o,
  };
  const f = new Function('S', 'with(S){' + JS + '\nreturn {' + NAMES.filter((_, i) => parts[i]).join() + '}}')(st);
  return { st, f, log, has: (k) => log.some((x) => x[0] === k) };
}
const files = []; process.on('exit', () => { for (const p of files) try { unlinkSync(p); } catch { /* noop */ } });
export const RO = src('src/lib/game/room-oracle.ts');
export const names = [...RO.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/oracle-client'/g)].flatMap((m) => m[1].replace(/\/\/[^\n]*/g, '').split(',').map((s) => s.trim()).filter((s) => s && !s.startsWith('type ')).map((s) => s.split(/\s+as\s+/)[0]));
export async function bundle(entry, mocks, o, define = {}) {
  const e = join(ROOT, '.friendpg-' + process.pid + '-' + o); files.push(e);
  await build({ entryPoints: [join(ROOT, entry)], outfile: e, bundle: true, format: 'esm', platform: 'node', logLevel: 'error', define, plugins: [{ name: 'm', setup(b) { b.onResolve({ filter: /.*/ }, (a) => (a.path in mocks ? { path: a.path, namespace: 'mk' } : a.path.startsWith('$lib/') ? { path: join(ROOT, 'src/lib', a.path.slice(5)) + '.ts' } : null)); b.onLoad({ filter: /.*/, namespace: 'mk' }, (a) => ({ contents: mocks[a.path] })); } }] });
  return import(pathToFileURL(e).href);
}
