// v6.687：用實際產品函式及記憶體房間驗證登入、配對與離開，無對外請求。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '5c409c2ea89be3c15f5ec3174dbdd4ee1dbb6175';
const files = {
  api: 'src/lib/game/oracle-client.ts', oracle: 'src/lib/game/room-oracle.ts',
  firebase: 'src/lib/game/room.ts', page: 'src/routes/game/+page.svelte',
};
const source = sha => Object.fromEntries(Object.entries(files).map(([key, path]) => [key,
  (sha ? execFileSync('git', ['show', sha + ':' + path], { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    : readFileSync(new URL('../' + path, import.meta.url), 'utf8')).replace(/\r\n/g, '\n')]));
const body = (src, signature) => {
  const start = src.indexOf(signature), end = src.indexOf('\n}', start);
  assert.ok(start >= 0 && end > start, signature);
  return src.slice(start, end + 2);
};
const compile = (src, env) => new Function(...Object.keys(env), transformSync(src, {
  target: 'node20', loader: 'ts',
}).code)(...Object.values(env));
const reply = (payload, status = 200) => new Response(JSON.stringify(payload), { status });
const seats = (a, b, c) => [a, b, c].map((uid, i) => ({ uid, role: ['p1', 'p2', 'spectator'][i], name: uid }));
const room = (status, a, b, c) => ({
  status, seats: seats(a, b, c), createdAt: 1, schemaVersion: 2, _version: 1,
  gameState: status === 'playing' ? { id: 'G1', phase: 'setup', players: [{}, {}], log: [], turn: 1 } : null,
});
const findMySeatIdx = (s, uid) => uid ? s.findIndex(seat => seat.uid === uid) : -1;
const computeMemberUids = s => s.map(x => x.uid).filter(Boolean);
const advance = () => new Promise(resolve => setImmediate(resolve));

function apiFor(src, fetch) {
  const pieces = [
    ...['_token', '_uid', '_authGeneration'].map(key => src.match(new RegExp('^let ' + key + '.*$', 'm'))?.[0] ?? ''),
    'const _uidListeners=new Set();',
    ...['function _setUid(', 'export async function oracleAuth(', 'export function oracleSignOut(',
      'export async function oracleApi<', 'export async function oracleUpsertRoom(', 'export async function oracleUpsertRoomDelta(']
      .map(sig => body(src, sig).replace(/^export /, '')),
    'let _dpDeepRoom="", _dpDeepSlowStreak=0, _dpDeepOff=false, _dpKind="", _dpRejectStreak=0;',
  ];
  if (src.includes('export class OracleRoomIdentityChanged')) pieces.push(body(src, 'export class OracleRoomIdentityChanged').replace(/^export /, ''));
  return compile(pieces.join('\n') + '\nreturn { oracleApi, oracleAuth, oracleSignOut, oracleUpsertRoom, oracleUpsertRoomDelta, OracleRoomIdentityChanged: typeof OracleRoomIdentityChanged === "function" ? OracleRoomIdentityChanged : undefined };', {
    API_URL: 'https://mock.invalid', TOKEN_KEY: 'T', UID_KEY: 'U', fetch,
    ORACLE_API_TIMEOUT_MS: 5000, oracleTimeoutBudgetMs: () => 5000, _isAbortError: () => false, _noteRoomServerTime: () => {},
    _dpDeepTrips: 0, DELTA_PUT_DEEP_MAX_TRIPS: 1, _dpSentinelDeep: false,
    DELTA_PUT_MAX_HASH_CHARS: 10000, DELTA_PUT_FULL_RATIO: 0.6, _dpNow: () => 0,
    _dpNoteDiffMs: () => {}, _dpNoteBytes: () => {}, _dpUtf8Len: s => s.length, deltaPutCanonHash: () => 'hash',
    buildRoomPatch: (_base, next) => ({ uid: next.seats[1].uid }), oracleErrorStatus: e => e.status,
  });
}

async function run(src) {
  const result = {};
  const listen = src.page.match(/onOracleUidChange\(\(uid\) => \{([^\n]+)\}\);/)?.[1];
  assert.ok(listen);
  const ui = new Function('uid', 'myUid', 'roomCode', listen + '; return myUid;');
  result.lobbyUid = ui('B', 'A', '') === 'B';
  result.activeKeepsUid = ui('B', 'A', 'ROOM') === 'A';
  result.firstUid = ui('B', null, 'ROOM') === 'B';

  // 建房第一次明確被拒絕後，實際第二次 PUT 所帶的 hostUid 必須與新權杖相同。
  {
    let logins = 0;
    const writes = [];
    const api = apiFor(src.api, async (url, init) => {
      if (url.endsWith('/anonymous')) {
        const uid = ++logins === 1 ? 'A' : 'B';
        return reply({ uid, token: uid });
      }
      const { data } = JSON.parse(init.body);
      const token = init.headers.Authorization.split(' ')[1];
      writes.push([token, data.hostUid, data.seats[0].uid]);
      return writes.length === 1 ? reply({}, 401) : reply({ ok: true, room: { _version: 1 } });
    });
    const signatures = ['async function getMyUid(', 'export async function createRoom('];
    if (src.oracle.includes('async function withRoomEntryUid')) {
      signatures.push('async function withRoomEntryUid', 'async function createRoomForUid(');
    }
    const create = compile(signatures.map(sig => body(src.oracle, sig).replace(/^export /, '')).join('\n') + '\nreturn createRoom;', {
      ...api, emptySeats: () => seats(null, null, null), generateRoomCode: () => 'ROOM', computeMemberUids,
      auth: { currentUser: { email: null } }, SEAT_LAYOUT_VERSION: 2, ORACLE_SIDEEFFECT_TIMEOUT_MS: 60000,
    });
    const code = await create('測試', 'P1', false, true, { autoMatch: true });
    result.createWrite = code === 'ROOM' && JSON.stringify(writes) === JSON.stringify([['A','A','A'], ['B','B','B']]);
  }
  // 進房套用差分時同樣不能把舊身分的座位資料重送。
  {
    let logins = 0;
    const writes = [];
    const initial = room('lobby', 'HOST', null, null);
    const api = apiFor(src.api, async (url, init) => {
      if (url.endsWith('/anonymous')) {
        const uid = ++logins === 1 ? 'A' : 'B';
        return reply({ uid, token: uid });
      }
      const payload = JSON.parse(init.body);
      const token = init.headers.Authorization.split(' ')[1];
      const uid = payload.patch?.uid;
      writes.push([token, uid, payload.patchProto]);
      return writes.length === 1 ? reply({}, 401) : reply({ ok: true, room: room('lobby', 'HOST', uid, null) });
    });
    const signatures = ['async function getMyUid(', 'export async function joinRoom('];
    if (src.oracle.includes('async function withRoomEntryUid')) signatures.push('async function withRoomEntryUid', 'async function joinRoomForUid(');
    const join = compile(signatures.map(sig => body(src.oracle, sig).replace(/^export /, '')).join('\n') + '\nreturn joinRoom;', {
      ...api, oracleGetRoom: async () => initial, findMySeatIdx, computeMemberUids,
      oracleTx: async (code, fn, opts) => (await api.oracleUpsertRoomDelta(code, fn(initial), 1, {}, opts)).room,
      auth: { currentUser: { email: null } }, SEAT_LAYOUT_VERSION: 2, ORACLE_SIDEEFFECT_TIMEOUT_MS: 60000,
    });
    const entered = await join('ROOM', 'P2');
    result.joinDelta = entered.seats[1].uid === 'B' && JSON.stringify(writes) === JSON.stringify([['A','A',1], ['B','B',1]]);
  }

  async function guest(initialUid, cancel) {
    const guestCode = src.page.slice(src.page.indexOf('  async function cmGuestJoin('), src.page.indexOf('  // 審查 P2-2：離開線上大廳'));
    assert.ok(guestCode.includes('async function cmGuestJoin'));
    let prepared = 0, left = 0;
    // ⭐v6.693（Rule 40，意圖不變）：cmGuestJoin 進房時會依 cmKind 標記／清除積分賽房（rkRoomCode 等），補上一般配對的初值。
    // Rule 40：原情境為普通配對，沒有跨頁交接快照，仍須實跑原本的進房與取消判準。
    await compile('let rkHandoffDeck=null,cmGen=1,cmEntering,cmError,roomCode,amIHost,onlineStep,myUid=initialUid,cmKind="casual",rkRoomCode="",rkResultText="",rkResultGameId="";\n'
      + 'const oracleAuth = () => readIdentity(() => { cmGen++; });\n' + guestCode + '\nreturn cmGuestJoin("ROOM", 1);', {
      initialUid, myOldRooms: [], myName: '訪客', cmView: {},
      joinRoom: async () => room('lobby', 'HOST', 'B', null), findMySeatIdx,
      readIdentity: async stop => { if (cancel) stop(); return { uid: 'B' }; },
      cmStop: () => {}, releaseOldLobbyRooms: () => {}, cmShowRoomOverlay: () => {}, startRoomSubscription: () => {},
      cmSeatReady: async () => { prepared++; }, leaveRoom: async () => { left++; },
    });
    return { prepared, left };
  }
  result.guestCurrentUid = (await guest('A', false)).prepared === 1;
  const cancelled = await guest(null, true);
  result.guestCancelled = cancelled.prepared === 0 && cancelled.left === 1;

  // 並行冷登入各自發出時，兩個呼叫都使用先完成的身分。
  {
    const auth = [];
    const api = apiFor(src.api, () => new Promise(resolve => auth.push(resolve)));
    const a = api.oracleAuth(), b = api.oracleAuth();
    await advance();
    assert.equal(auth.length, 2);
    auth[0](reply({ uid: 'A', token: 'A' }));
    const first = await a;
    auth[1](reply({ uid: 'B', token: 'B' }));
    result.concurrentAuth = first.uid === 'A' && (await b).uid === 'A' && (await api.oracleAuth()).uid === 'A';
  }

  // 第二個舊 401 晚到時，重試沿用已裝上的新身分。
  {
    const pending = [];
    let logins = 0;
    const api = apiFor(src.api, async (url, init) => {
      if (url.endsWith('/anonymous')) {
        const uid = String(++logins);
        return reply({ uid, token: uid });
      }
      const token = init.headers.Authorization.split(' ')[1];
      if (token === '1') return new Promise(resolve => pending.push(resolve));
      return reply({ token });
    });
    await api.oracleAuth();
    const a = api.oracleApi('/first'), b = api.oracleApi('/second');
    await advance();
    assert.equal(pending.length, 2);
    pending[0](reply({}, 401));
    const first = await a;
    pending[1](reply({}, 401));
    result.late401 = first.token === '2' && (await b).token === '2' && logins === 2;
  }

  async function oracleLeave(initial, latest, forfeitGameId) {
    let current = latest, writes = 0, reads = 0;
    const env = {
      oracleCurrentUid: () => 'A', oracleGetRoom: async () => ++reads === 1 ? initial : current, findMySeatIdx, computeMemberUids,
      deltaPutBase: () => null,
      oracleUpsertRoom: async (_c, data, version) => {
        if (version !== current._version) return { conflict: true };
        current = { ...data, _version: version + 1 };
        writes++;
        return { ok: true, room: current };
      },
      setTimeout: resolve => resolve(), isOracleTimeout: () => false, isOracleUploadBudgetTimeout: () => false,
      oracleDeleteRoom: async () => { current = null; writes++; }, gameClockNow: () => 1,
      console: { warn() {} },
    };
    const code = ['async function oracleTx(', 'export async function releaseLobbySeat(', 'export async function leaveRoom(']
      .map(sig => body(src.oracle, sig).replace(/^export /, '')).join('\n');
    await compile(code + '\nreturn leaveRoom;', env)('ROOM', forfeitGameId);
    return { current, writes, reads };
  }
  const playing = room('playing', 'A', 'B', null);
  result.noImplicitForfeit = (await oracleLeave(playing, playing)).writes === 0;
  result.confirmedForfeit = (await oracleLeave(playing, playing, 'G1')).current?.gameState?.winner === 1;
  result.staleForfeit = (await oracleLeave(playing, playing, 'OLD')).writes === 0;
  const lobby = room('lobby', 'A', null, null);
  const raced = await oracleLeave(lobby, { ...playing, _version: 2 });
  result.lobbyBecamePlaying = raced.writes === 0 && raced.reads === 2;
  const viewed = room('playing', 'B', 'C', 'A');
  const left = await oracleLeave(viewed, viewed);
  result.spectatorLeave = left.current?.seats[2].uid === null && left.current.status === 'playing';
  const lobbyWithGuest = room('lobby', 'A', 'B', null);
  const detached = await oracleLeave(lobbyWithGuest, lobbyWithGuest);
  result.lobbyLeave = detached.current?.seats[0].uid === null && detached.current.seats[1].uid === 'B';
  result.lobbyNoExtraGet = detached.reads === 1 && detached.writes === 1;

  async function firebaseLeave(data, forfeitGameId) {
    let current = data;
    const snap = () => ({ exists: () => !!current, data: () => current });
    const update = (_ref, changed) => { current = { ...current, ...changed }; };
    const remove = () => { current = null; };
    const leave = compile(body(src.firebase, 'export async function leaveRoom(').replace(/^export /, '') + '\nreturn leaveRoom;', {
      auth: { currentUser: { uid: 'A' } }, db: {}, doc: () => 'ROOM', findMySeatIdx, computeMemberUids,
      runTransaction: (_db, fn) => fn({ get: async () => snap(), delete: remove, update }),
      getDoc: async () => snap(), updateDoc: update, deleteDoc: remove, serverTimestamp: () => 1, gameClockNow: () => 1,
    });
    await leave('ROOM', forfeitGameId);
    return current;
  }
  result.firebaseNoImplicit = (await firebaseLeave(playing)).status === 'playing';
  result.firebaseForfeit = (await firebaseLeave(playing, 'G1')).gameState.winner === 1;
  result.firebaseSpectator = (await firebaseLeave(viewed)).seats[2].uid === null;
  return result;
}

function check(group, results, keys, wanted) {
  for (const key of keys) {
    const ok = results[key] === wanted;
    console.log(ok ? 'PASS' : 'FAIL', group, key);
    if (!ok) process.exitCode = 1;
  }
}
const oldFailures = ['lobbyUid', 'createWrite', 'joinDelta', 'guestCurrentUid', 'guestCancelled', 'concurrentAuth', 'late401',
  'noImplicitForfeit', 'staleForfeit', 'lobbyBecamePlaying', 'lobbyNoExtraGet', 'firebaseNoImplicit'];
const head = source();
const results = await run(head);
check('HEAD', results, Object.keys(results), true);
if (hasBaseCommit(ROOT, BASE)) {
  const old = await run(source(BASE));
  check('BASE-FAIL', old, oldFailures, false);
  check('BASE-PASS', old, Object.keys(results).filter(key => !oldFailures.includes(key)), true);
} else shallowSkip('v6687', '需要 v6.686 commit');

const mutations = [
  ['lobbyUid', 'page', 'if (!myUid || !roomCode) myUid = uid;', 'if (!myUid) myUid = uid;'],
  ['createWrite', 'api', 'if (options.expectedUid !== undefined && uid !== options.expectedUid) throw new OracleRoomIdentityChanged();', ''],
  ['joinDelta', 'api', 'timeoutMs: opts?.timeoutMs,   // 缺席 ⇒ oracleApi 取預設 30 秒（patch 很小，大小預算不會放寬）\n      expectedUid: opts?.expectedUid,',
    'timeoutMs: opts?.timeoutMs,'],
  ['guestCancelled', 'page', "if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n        const _myIdx",
    'const _myIdx'],
  ['concurrentAuth', 'api', 'if (_token && _uid) return { uid: _uid, token: _token };\n  if (session', 'if (session'],
  ['late401', 'api', 'if (_token === token) oracleSignOut();', 'oracleSignOut();'],
  ['noImplicitForfeit', 'oracle', 'if (forfeitGameId !== undefined) {', 'forfeitGameId ??= data.gameState?.id;\n    if (forfeitGameId !== undefined) {'],
  ['lobbyBecamePlaying', 'oracle', "if (cur.status !== 'lobby' || (expected && cur.createdAt !== expected.room.createdAt) || (made && cur.createdAt !== made)) throw NOT_LOBBY;", ''],
  ['lobbyNoExtraGet', 'oracle', '(attempt === 0 ? opts?.initialRoom : undefined) ?? await oracleGetRoom(roomCode)', 'await oracleGetRoom(roomCode)'],
];
for (const [key, file, from, to] of mutations) {
  assert.equal(head[file].split(from).length, 2, '突變定位 ' + key);
  const result = await run({ ...head, [file]: head[file].replace(from, to) });
  check('MUTATION', result, [key], false);
}
