#!/usr/bin/env node
// v6.767 守衛（server v2.35／admin v2.06）：積分賽開局準備有總時間上限；錦標賽回放伺服器端遮蔽、四個開關；併入 v6.765 複審三項。
//   站長 2026-12-26：「有人故意拖不放置寶可夢那麼我投降離開又會扣我的積分不公平」「同意 都要做成可以由 admin調整」。
//   A 伺服器掃描（真的 currentActorSeat）　B 結算　C 畫面倒數　D 錦標賽回放遮蔽　E 開關　F 季末與解除保留　Y HEAD-FAIL　Z 突變
// Rule 40：先還原 v6.782 的復盤與投降接線，原版守衛逐字驗證，現行流程由 v6782 實跑。
import { revertV6782IfPresent } from './lib/revert-v6782-replay-choice.mjs';
import './lib/v6773-server-globals.mjs';   // v6.773 補丁最上層的共用函式
import assert from 'node:assert/strict';
import { gzipSync, gunzip, gunzipSync, gzip } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { flowSrc } from './lib/match-flow-src.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { block, makeDb, makeApp, loadRanked, NOW, CFG_OPEN, SEASON, P, U, DECK, ROOM, PAIRING, base, pl } from './lib/ranked-harness-v6698.mjs';
import { fnSrc, profHelpers, QUIET } from './lib/ranked-player-harness-v6743.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '9af1b2a22ef48a4ee6bce8743115d41eef6f09e6';   // v6.766
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const F = { srv: 'oracle-admin/server_admin_patch.js', adm: 'oracle-admin/admin.html', page: 'src/routes/game/+page.svelte', idle: 'src/lib/ranked/ranked-idle.ts', pol: 'src/lib/game/replay-policy.ts', tr: 'src/lib/game/replay-tourn.ts', loader: 'src/lib/cards/policy-loader.ts', api: 'src/lib/ranked/ranked-api.ts' };
const CUR = Object.fromEntries(Object.entries(F).map(([k, p]) => [k, revertV6782IfPresent(p, rd(p))]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 900)); fail++; } }
const flush = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const ts = async (contents, dir) => { const o = await build({ stdin: { contents, loader: 'ts', resolveDir: join(ROOT, dir) }, bundle: true, write: false, format: 'esm', logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') } }); return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64')); };
const SEC = 1000, MIN = 60 * SEC;

// ── A 伺服器掃描 ─────────────────────────────────────────────────────────────
const card = (i, x = {}) => ({ iid: i, cardId: 'c' + i, ...x });
const setup = (x = {}) => ({ id: 'g1', phase: 'setup', turn: 1, setupDone: [false, false], mulliganCounts: [0, 0], mulliganRevealConfirmed: [true, true], pendingMulliganDraw: [0, 0], mulliganPostBenchOpen: [false, false], log: [{ message: '遊戲開始！' }],
  players: [{ name: '甲', active: null, bench: [], hand: [card('a1'), card('a2')], deck: [], prizes: [] }, { name: '乙', active: null, bench: [], hand: [card('b1'), card('b2')], deck: [], prizes: [] }], ...x });
/** 一間對戰中的房＋真的掃描程式；script：[秒, 改盤面的函式]。回傳每 30 秒掃一次、跑到結束或 limit 秒的房間。 */
async function sweep(S, { pairing = {}, room = {}, gs = setup(), script = [], limit = 1500, step = 30 } = {}) {
  const L = loadRanked(S.srv, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON] }), T0 = Date.now(), c = { t: T0 };
  L.api._rkRoomsPut(PAIRING({ gameId: null, seatEmails: null, idleMin: 3, setupMin: [3, 5], createdAt: T0, ...pairing }));
  const r = { _id: 'RK12', status: 'playing', _version: 1, createdAt: 111, updatedAt: T0, idleTimeoutSec: 180, gameState: gs, ...room }, n = { full: 0, one: 0, list: 0 };
  const pick = (x) => structuredClone(x);
  const col = { find: (f) => { const by = !!f._id; n[by ? 'full' : 'list']++; const list = r.status === 'playing' ? [pick(r)] : []; return { limit: () => ({ toArray: async () => list }), toArray: async () => list }; }, findOne: async () => { n.one++; return pick(r); },
    updateOne: async (q, u) => { if (q._version !== r._version || r.status !== 'playing') return { modifiedCount: 0 }; Object.assign(r, pick(u.$set)); return { modifiedCount: 1 }; } };
  class D extends Date { static now() { return c.t; } }
  const a = S.srv.indexOf('    function casualIdleFingerprint('), b = S.srv.indexOf('    // <<< v147-casual-idle-progress'); let start, tick;
  new Function('app', 'db', 'Date', 'setTimeout', 'setInterval', 'console', fnSrc(S.srv, '    function currentActorSeat(gs)') + '\n' + S.srv.slice(a, b))(L.app, { collection: () => col }, D, (f) => { start = f; }, (f) => { tick = f; }, { log() {}, warn(...x) { throw new Error(x.join(' ')); } });
  const todo = [...script].sort((x, y) => x[0] - y[0]); let first = true;
  for (let s = 0; s <= limit && r.status === 'playing'; s += step) {
    while (todo.length && todo[0][0] <= s) { const [at, f] = todo.shift(); c.t = T0 + at * SEC; r.gameState = f(pick(r.gameState)); r._version++; r.updatedAt = c.t; }
    c.t = T0 + s * SEC; if (first) { start(); first = false; } else tick(); await flush(12);
  }
  return { r, at: (c.t - T0) / SEC, n, L };
}
const ready = (i) => (g) => { g.players[i].active = g.players[i].active || g.players[i].hand.shift(); g.setupDone[i] = true; g.log.push({ message: g.players[i].name + ' 完成準備。' }); return g; };
/** 一直換出場寶可夢（每 45 秒一次），永遠不按準備。 */
const swap = (i, from = 0, to = 1500) => Array.from({ length: Math.floor((to - from) / 45) }, (_, k) => [from + k * 45 + 5, (g) => { const p = g.players[i], old = p.active; p.active = p.hand.shift(); if (old) p.hand.push(old); g.log.push({ message: p.name + ' 選擇了出場寶可夢' }); return g; }]);
const C = {
  /** 站長回報的情況：自己準備好了，對手一直換寶可夢 ⇒ 從輪到他那一刻起 3 分鐘（＋緩衝）就判他輸。 */
  async stall(S) {
    const x = await sweep(S, { script: [[20, ready(0)], ...swap(1)] }); assert.equal(x.r.status, 'ended', '一直換寶可夢不可以無限拖'); assert.equal(x.r.gameState.winner, 0); assert.equal(x.r.gameState.winReason, '乙 開局準備逾 3 分鐘，甲 獲勝'); assert.ok(x.at >= 200 && x.at <= 270, '' + x.at); assert.equal(x.r.gameState.setupVoid, undefined);
    const y = await sweep(S, { script: [[20, ready(1)], ...swap(0)] }); assert.equal(y.r.gameState.winner, 1);
    // 重抽較多的人本來就要等對方先放 ⇒ 對方一直拖，判的是對方
    const m = await sweep(S, { gs: setup({ mulliganCounts: [2, 0], mulliganRevealConfirmed: [true, false], pendingMulliganDraw: [0, 2] }), script: swap(1) }); assert.equal(m.r.gameState.winner, 0); assert.ok(m.at <= 240, '從開局就輪到他 ' + m.at);
  },
  /** 兩次掃描之間座位換過去又換回來（審查 P2-1）⇒ 前一段時間不可以算進去；自己的其他步驟不會重新算。 */
  async flip(S) {
    const mull = setup({ mulliganCounts: [0, 2], mulliganRevealConfirmed: [false, true], pendingMulliganDraw: [2, 0] }), conf = (g) => { g.mulliganRevealConfirmed[0] = true; g.log.push({ message: '甲 已確認' }); return g; }, draw = (g) => { g.pendingMulliganDraw[0] = 0; g.mulliganPostBenchOpen[0] = true; return g; };
    let x = await sweep(S, { gs: mull, limit: 240, script: [[155, ready(0)], [173, ready(1)], [188, conf]] }); assert.equal(x.r.status, 'playing', '甲 173 秒才又輪到，210 秒不可以判他'); x = await sweep(S, { gs: mull, script: [[155, ready(0)], [173, ready(1)], [188, conf], [300, draw]] }); assert.equal(x.r.gameState.winner, 1); assert.ok(x.at >= 173 + 195 && x.at <= 173 + 240, '自己的步驟不重新算 ' + x.at);
    const both = setup({ mulliganCounts: [1, 1], mulliganRevealConfirmed: [false, false] }); x = await sweep(S, { gs: both, limit: 570, script: [[302, ready(0)], [312, ready(1)]] }); assert.equal(x.r.status, 'playing', '雙方都剛準備好 ⇒ 確認揭示另外有時間');
  },
  /** 時間內準備好 ⇒ 不判；輪到另一個人 ⇒ 重新起算。 */
  async fair(S) {
    const x = await sweep(S, { limit: 330, script: [[20, ready(0)], ...swap(1, 20, 170), [170, ready(1)]] }); assert.equal(x.r.status, 'playing', '準備好了就不判（雙方都還要確認 ⇒ 等另一個上限）');
    const go = (g) => { ready(1)(g); g.phase = 'playing'; g.activePlayerIndex = 0; return g; }; const y = await sweep(S, { limit: 330, script: [[20, ready(0)], ...swap(1, 20, 170), [170, go]] }); assert.equal(y.r.status, 'playing', '開打後不看開局的時間');
    const owe = setup({ setupDone: [true, true], mulliganCounts: [1, 0], pendingMulliganDraw: [0, 1], mulliganRevealConfirmed: [false, false] }); const z = await sweep(S, { gs: owe, script: [[150, (g) => { g.pendingMulliganDraw = [0, 0]; g.mulliganRevealConfirmed = [false, true]; return g; }]] }); assert.equal(z.r.gameState.winner, 1); assert.ok(z.at >= 330, '從輪到他那一刻起算 ' + z.at);
  },
  /** 雙方都沒準備好 ⇒ 5 分鐘後取消：沒有勝方、有標記、不是平手；一方準備好就改用另一個上限。 */
  async cancel(S) {
    const x = await sweep(S, { script: [...swap(0), ...swap(1).map(([a, f]) => [a + 7, f])] }); assert.equal(x.r.status, 'ended'); assert.ok(!('winner' in x.r.gameState)); assert.equal(x.r.gameState.setupVoid, true); assert.equal(x.r.gameState.isDraw, undefined); assert.equal(x.r.gameState.winReason, '雙方開局準備逾 5 分鐘，本場取消'); assert.ok(x.at >= 315 && x.at <= 375, '' + x.at);
    const y = await sweep(S, {}); assert.equal(y.r.gameState.setupVoid, true, '兩個人都不動也一樣');
    const z = await sweep(S, { script: [[290, ready(1)]] }); assert.equal(z.r.gameState.winner, 1); assert.ok(z.at >= 290 + 195, '' + z.at);
  },
  /** 其他房間、舊的配對（沒記時限）照舊；完全不動的人照舊由閒置規則判。 */
  async scope(S) {
    const s = [[20, ready(0)], ...swap(1, 0, 900)]; const o = await sweep(S, { limit: 900, room: { _id: 'AAAA' }, script: s }); assert.equal(o.r.status, 'playing', '一般房照舊'); const old = await sweep(S, { limit: 900, pairing: { setupMin: undefined }, script: s }); assert.equal(old.r.status, 'playing', '舊的配對沒有這條規則');
    const reuse = await sweep(S, { limit: 900, room: { createdAt: 222 }, script: s }); assert.equal(reuse.r.status, 'playing', '同房號的另一間房');
    const i = await sweep(S, { script: [[20, ready(0)]] }); assert.equal(i.r.gameState.winReason, '乙 閒置逾 3 分鐘無動作，甲 獲勝');
    const play = await sweep(S, { limit: 600, gs: { ...setup(), phase: 'playing', activePlayerIndex: 0, setupDone: [true, true] } }); assert.equal(play.r.gameState.winner, 1, '開打後的閒置照舊');
  },
  /** 負擔：盤面變了才讀整份、到時才多讀一次，和以前一樣。 */
  async cost(S) {
    const x = await sweep(S, { limit: 180, script: [[20, ready(0)], [50, (g) => { g.players[1].active = g.players[1].hand.shift(); return g; }]] }); assert.deepEqual([x.n.full, x.n.one], [3, 0]); assert.equal(x.n.list, 7);
  },
};
// ── B 結算 ───────────────────────────────────────────────────────────────────
const seatRoom = (st) => ROOM({}, { turn: 1, ...st });
Object.assign(C, {
  async settle(S) {
    const go = async (st) => { const L = loadRanked(S.srv, base({ rankedPlayers: [P(1, 1600), P(2, 1600)], rankedPairings: [PAIRING({ gameId: null, seatEmails: null, setupMin: [3, 5] })], rooms: [seatRoom(st)] })); const r = await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'RK12', gameId: 'g1' }); assert.equal(r.code, 200, JSON.stringify(r.body)); return { L, r: r.body.result, d: [1, 2].map((n) => pl(L, `p${n}@x.com`).rating - 1600) }; };
    const x = await go({ setupDone: [true, false], winner: 0, winReason: '乙 開局準備逾 3 分鐘，甲 獲勝' }); assert.equal(x.r.scored, true, JSON.stringify(x.r)); assert.ok(x.d[0] > 0 && x.d[1] < 0, '拖的人扣分');
    const v = await go({ setupDone: [false, false], winner: undefined, setupVoid: true, winReason: '雙方開局準備逾 5 分鐘，本場取消' }); assert.deepEqual([v.r.scored, v.r.blockReason, v.d], [false, 'setup-timeout', [0, 0]]); assert.equal(v.L.data.rankedPairings[0].status, 'void'); assert.equal(v.L.data.rankedPairings[0].voidReason, 'setup-timeout');
    assert.equal((v.L.data.rankedMatches || []).length, 0); v.L.data.rankedPlayers.forEach((p) => { p.holds = []; }); const j = await v.L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }); assert.equal(j.body.state, 'searching', '取消後馬上可以再排');
    const draw = await go({ setupDone: [true, true], winner: undefined, turn: 5, winReason: '平手' }); assert.equal(draw.r.blockReason, 'unverifiable', '真的平手照舊');
    const re = new RegExp(/const CASUAL_NOSHOW_RE = \/([^\n]+?)\/;/.exec(S.srv)[1]); for (const s of ['乙 開局準備逾 3 分鐘，甲 獲勝', '雙方開局準備逾 5 分鐘，本場取消', '乙 閒置逾 3 分鐘無動作，甲 獲勝']) assert.ok(re.test(s), '原型統計不算：' + s);
    const sk = /if \(body\.winner == null && (\/[^\n]+?\/)\.test\(String\(body\.winReason \|\| ''\)\)\) return res\.json\(\{ ok: true, skipped: 'setup-void' \}\);/.exec(S.srv); assert.ok(sk, '舊網頁送來的取消場次不記平手'); assert.ok(new Function('return ' + sk[1])().test('雙方開局準備逾 5 分鐘，本場取消')); assert.ok(sk.index < S.srv.indexOf('_id: body.matchId,'));
  },
  /** 設定：預設、夾制、配對當下記住、狀態頁帶回（正在打的那一場用配對記下的）。 */
  async conf(S) {
    const L = loadRanked(S.srv, { rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false } }], rankedSeasons: [SEASON], rooms: [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, {}] }] });
    const st = async (n) => { const r = await L.callAs(U(n), 'GET /api/ranked/status'); assert.equal(r.code, 200, JSON.stringify(r.body)); return r.body.setupMin; }, save = async (config) => (await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/config', { config })).body.config;
    assert.deepEqual(await st(1), [3, 5]); let c = await save({ setupMinutes: 99, setupBothMinutes: 99 }); assert.deepEqual([c.setupMinutes, c.setupBothMinutes], [10, 9]); c = await save({ setupMinutes: 0, setupBothMinutes: 0 }); assert.deepEqual([c.setupMinutes, c.setupBothMinutes], [1, 2]); c = await save({ setupMinutes: 2, setupBothMinutes: 4 });
    for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, '10.0.0.' + n); const m = [...L.api._rqMatches.values()][0]; for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
    const host = m.a.email === 'p1@x.com' ? 1 : 2; L.data.rooms[0].seats[0].email = 'p' + host + '@x.com'; const r = await L.callAs(U(host), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' }); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.deepEqual(L.data.rankedPairings[0].setupMin, [2, 4]);
    await save({ setupMinutes: 7, setupBothMinutes: 8 }); assert.deepEqual([await st(1), await st(3)], [[2, 4], [7, 8]]); assert.deepEqual(L.app.locals.ptcgRankedSetupSec('RK12', 111), [120, 240]); assert.equal(L.app.locals.ptcgRankedSetupSec('RK12', 5), null);
  },
});
// ── C 畫面倒數 ───────────────────────────────────────────────────────────────
Object.assign(C, {
  async client(S) {
    const M = await ts(S.idle, 'src/lib/ranked'); assert.ok(M.rankedSetupWait, '沒有倒數'); const T = 1.8e12, L = (at, message) => ({ timestamp: T + at, message, turn: 1, playerIndex: null }), g = (log, x = {}) => ({ id: 'g1', phase: 'setup', log, ...x }), w = M.rankedSetupWait, left = M.rankedSetupLeftSec;
    let a = w(null, g([L(0, '遊戲開始！')]), -1); assert.equal(left(a, -1, [3, 5], T + 60000), 240); a = w(a, g([L(0, '遊戲開始！'), L(5000, '甲 選擇了出場寶可夢')]), -1); assert.equal(a.at, T);
    const done = [L(0, '遊戲開始！'), L(60000, '甲 完成準備。'), L(70000, '乙 選擇了出場寶可夢'), L(130000, '乙 選擇了出場寶可夢')]; a = w(a, g(done.slice(0, 2)), 1); const b = w(a, g(done), 1); assert.equal(b, a, '換寶可夢不重新算'); assert.equal(left(b, 1, [3, 5], T + 180000), 60); assert.equal(left(b, 1, [3, 5], T + 999000), 0);
    assert.equal(w(null, g(done), 1).at, T + 60000, '重新整理後接著算'); assert.equal(w(null, g([...done, L(140000, '乙 重抽次數較多（1 > 0），需等對手按下準備完成才能設置')]), 1).at, T + 60000); assert.equal(w(a, g(done, { phase: 'playing' }), 1), null); assert.ok(w(a, g(done, { id: 'g2' }), 1).key.startsWith('g2|1|'));
    // 識別鍵和伺服器同一套；重新整理後，自己的步驟不算起點
    const key = new Function(fnSrc(S.srv, '    function setupWaitKey(gs, seat)') + '\nreturn setupWaitKey;')(); for (const x of [{}, { setupDone: [true, false], mulliganCounts: [0, 2], pendingMulliganDraw: [2, 0], mulliganRevealConfirmed: [false, true] }, { openingDone: [true, false], mulliganPostBenchOpen: [true, false] }]) for (const s of [0, 1, -1]) assert.equal(M.rankedSetupKey(g([], x), s), key(g([], x), s));
    const nm = { players: [{ name: '甲' }, { name: '乙' }] }, own = [...done, L(150000, '乙 完成準備。'), { ...L(170000, '甲 已確認對方重抽時公開的手牌'), playerIndex: 0 }, { ...L(175000, '甲 選擇補抽 1 張'), playerIndex: 0 }]; assert.equal(w(null, g(own, nm), 0).at, T + 150000); assert.equal(w(a, g(own, { ...nm, setupDone: [true, true] }), 0).at, T + 175000, '畫面開著 ⇒ 從剛才那一步起算'); assert.equal(w(null, g([L(0, '遊戲開始！'), L(60000, '甲 完成準備。')], nm), 0).at, T);
    assert.deepEqual([left(a, 1, undefined, T), left(a, 1, [0, 0], T), left(null, 1, [3, 5], T)], [null, null, null]); assert.equal(left(a, 1, [3, 5], T), 180, '時鐘有誤差也不會多過上限');
    const m = /const rkSetupLeft = \$derived\.by<[^\n]*>\(([\s\S]*?\n  \})\);\n/.exec(S.page); assert.ok(m); const run = (o) => new Function('o', 'M', `with (o) { const { rankedSetupWait, rankedSetupLeftSec } = M; let rkSetupAt = null; const gameClockNow = () => ${T + 90000}, getServerClockOffsetMs = () => offset, setupActorSeat = () => seat; return (${m[1]})(); }`)({ rkIdleOn: true, game: g(done), timerNow: 1, offset: 0, seat: 1, mySeatIdx: 1, rkStatus: { setupMin: [3, 5] }, ...o }, M);
    assert.deepEqual(run({}), { who: 'me', sec: 150 }); assert.deepEqual(run({ mySeatIdx: 0 }), { who: 'opp', sec: 150 }); assert.deepEqual(run({ seat: -1 }), { who: 'both', sec: 270 }); for (const o of [{ rkIdleOn: false }, { offset: null }, { rkStatus: null }, { game: g(done, { phase: 'playing' }) }]) assert.equal(run(o), null);
    const fm = /const rkSetupFirst = \$derived\(([^\n]+)\);\n/.exec(S.page), ff = (a, b) => new Function('rkSetupLeft', 'rkIdleLeft', 'RANKED_IDLE_WARN_SEC', 'return ' + fm[1])(a, b, 60); assert.deepEqual([ff(null, null), ff({ sec: 61 }, null), ff({ sec: 60 }, null), ff({ sec: 40 }, { sec: 50 }), ff({ sec: 50 }, { sec: 40 })], [false, false, true, true, false], '先到的那一個才提醒');
    const blk = S.page.slice(S.page.indexOf('// >>> v6767-ranked-setup'), S.page.indexOf('// <<< v6767-ranked-setup')); assert.ok(blk.length > 200 && !/fetch|setInterval|subscribe/.test(blk), '不多發請求');
    assert.ok(S.page.includes("if (game.setupVoid) return;") && /\{#if game\.setupVoid\}\s*<div class="gameover-icon">⏱<\/div>\s*<h1[^>]*>本場取消<\/h1>\s*\{:else\}[\s\S]{0,200}>平手<\/h1>\s*<p class="winner-text">本局平手！<\/p>\s*\{\/if\}/.test(S.page)); assert.ok(/'setup-timeout': '雙方都沒有準備好'/.test(S.api));
  },
});
// ── D 錦標賽回放遮蔽 ─────────────────────────────────────────────────────────
const inst = (z, n) => Array.from({ length: n }, (_, i) => ({ iid: z + i, cardId: 'card-' + z + i, damage: 0 }));
const full = (x = {}) => ({ id: 'g', phase: 'playing', turn: 3, activePlayerIndex: 0, pendingSelection: { actorIdx: 1, params: { cards: ['secret'] } }, pendingChainQueue: [{}], deckTopKnown: { p1: ['x'], p2: ['y'] }, _discardWatch: { a: 1 }, log: [],
  players: [0, 1].map((s) => ({ name: 'P' + s, hand: inst('h' + s, 3), deck: inst('d' + s, 5), prizes: inst('p' + s, 6).map((c, i) => (i === 2 ? { ...c, faceUp: true } : c)), discard: inst('t' + s, 2), active: inst('a' + s, 1)[0], bench: inst('b' + s, 2) })), ...x });
const LOG = [{ turn: 1, playerIndex: 0, message: 'P0 抽牌', privateMessage: 'P0 抽到 secret0' }, { turn: 1, playerIndex: 1, message: 'P1 抽牌', privateMessage: 'P1 抽到 secret1' }, { turn: 1, playerIndex: null, message: '公開' }];
const B64 = (arr) => gzipSync(Buffer.from(JSON.stringify(arr))).toString('base64');
function gate(S, { cfg, auth = null, admin = false, events, archives, cfgThrow = false, kindThrow = false, phase = 'game-over', ro = false, live = ['L'] } = {}) {
  const cut = (a, b) => { const i = S.srv.indexOf(a), j = S.srv.indexOf(b); assert.ok(i > 0 && j > i, '沒有 ' + a); return S.srv.slice(i, j); }, calls = { id: 0, db: [] };
  const M = { tournamentMatches: ['S', 'M', 'R', 'L'].map((e) => ({ _id: e + '_r1_m0', eventId: e, p1uid: 'U0', p2uid: 'U1', status: 'done' })), tournamentArchives: archives || [{ _id: 'arch_S', communityEvent: false }, { _id: 'arch_M', communityEvent: true }], tournamentEvents: events || [{ _id: 'R', status: 'finished', createdByPlayer: true }], tournamentRegistrations: [], tournamentConfig: cfg ? [{ _id: 'replayOpen', ...cfg }] : [] };
  const db = { collection: (n) => ({ async findOne(f, o) { calls.db.push(n); if (kindThrow && o && o.projection && o.projection.communityEvent) throw new Error('x'); if (cfgThrow && n === 'tournamentConfig') throw new Error('x'); return structuredClone(M[n].find((d) => d._id === f._id) || null); }, find: (f) => ({ toArray: async () => (n === 'tournamentEvents' && f.status === 'running' ? live.map((e) => ({ _id: e })) : []) }), async updateOne(f, u) { let d = M[n].find((x) => x._id === f._id); if (!d) M[n].push(d = { _id: f._id }); Object.assign(d, u.$set); return {}; } }) };
  const routes = [], app = { get: (p, h) => routes.push(['GET', p, h]), post: (p, h) => routes.push(['POST', p, h]) };
  const zl = '\nconst _rsZlib = ZL; const _rsGzip = (t) => new Promise((ok) => ZL.gzip(Buffer.from(t), (e, o) => ok(o)));\n';
  const at = S.srv.indexOf('app.locals._readonlyStatsAllowed = readonlyStatsAllowed;'); assert.ok(at > S.srv.indexOf('  function readonlyStatsAllowed(') && at < S.srv.indexOf('  // <<< v207-readonly-stats-token'), '要在宣告的那個作用域掛上去'); app.locals = { _readonlyStatsAllowed: (_r, set) => ro && set.size === 1 };
  new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'ZL', cut('    // >>> v202-replay-opp-lock\n', '    // <<< v202-replay-opp-lock\n') + cut('    // >>> v235-tourn-replay-mask', '    // <<< v235-tourn-replay-mask') + zl)(app, db, async () => { calls.id++; return auth ? { uid: auth, email: auth + '@x', verified: true } : { error: 'x', code: 401 }; }, (id) => admin && !!id && !id.error, { gunzip, gzip });
  const body = { '/api/tournament/replay': () => ({ meta: { matchId: 'q', p1name: 'a' }, finalLog: structuredClone(LOG), finalState: full({ phase: 'game-over' }), snapshots: [{ turn: 1, logLen: 1, activePlayerIndex: 0, state: full() }] }), '/api/replay/tourn-steps': () => ({ replayStepsApi: 1, batches: [B64([{ turn: 1, logLen: 1, ver: 1, at: 5, state: full() }]), '壞掉的一包'] }),
    '/api/tournament/state': () => ({ gameState: full({ phase, log: structuredClone(LOG) }), version: 9, seats: ['U0', 'U1'] }), '/api/tournament/spectate/state': () => ({ gameState: full({ phase, log: structuredClone(LOG) }), version: 9 }) };
  const hit = async (method, path, { query = {}, reqBody } = {}) => { const chain = [...routes.filter((r) => r[0] === method && r[1] === path).map((r) => r[2]), ...(method === 'GET' && body[path] ? [(_q, res) => res.json(body[path]())] : [])]; const out = { code: 200, body: null }; await new Promise((ok) => { const res = { status(c) { out.code = c; return res; }, json(b) { out.body = b; ok(); return res; } }, req = { path, method, query, body: reqBody, headers: auth || admin ? { authorization: 'Bearer x' } : {} }; let i = 0; const next = () => { const h = chain[i++]; if (h) h(req, res, next); }; next(); }); return out; };
  return { calls, M, replay: (e) => hit('GET', '/api/tournament/replay', { query: { matchId: e + '_r1_m0' } }), steps: (e) => hit('GET', '/api/replay/tourn-steps', { query: { matchId: e + '_r1_m0' } }), state: (e, p = '/api/tournament/state') => hit('GET', p, { query: { room: 'mr_' + e + '_r1_m0' } }), hit };
}
const open = (g) => { const s = JSON.stringify(g); return [0, 1].map((i) => s.includes('card-h' + i) || s.includes('card-d' + i + '1') || s.includes('card-p' + i + '1')); };
Object.assign(C, {
  /** 社群賽預設遮、網站賽預設攤開；每一種看的人看到的範圍；逐動作的壓縮包也一樣。 */
  async mask(S) {
    const who = async (o, e) => { const g = gate(S, o), a = await g.replay(e), b = await g.steps(e); const st = b.body.batches.flatMap((x) => { try { return JSON.parse(gunzipSync(Buffer.from(x, 'base64')).toString()); } catch { return []; } }); assert.equal(st.length, 1); assert.deepEqual(open(st[0].state), open(a.body.snapshots[0].state), '逐動作要一致'); assert.deepEqual(open(a.body.finalState), open(a.body.snapshots[0].state)); return { seen: open(a.body.finalState), a: a.body, st: st[0] }; };
    assert.deepEqual((await who({}, 'M')).seen, [false, false], '沒登入'); assert.deepEqual((await who({ ro: true }, 'M')).seen, [true, true], '小秘書唯讀權杖'); assert.equal((await gate(S, {}).replay('R')).code, 401, '還沒歸檔 ⇒ 照舊要先登入');
    for (const e of ['M', 'R']) { assert.deepEqual((await who({ auth: 'ZZ' }, e)).seen, [false, false], '別人 ' + e); assert.deepEqual((await who({ auth: 'U0' }, e)).seen, [true, false]); assert.deepEqual((await who({ auth: 'U1' }, e)).seen, [false, true]); assert.deepEqual((await who({ auth: 'A', admin: true }, e)).seen, [true, true]); }
    assert.deepEqual((await who({}, 'S')).seen, [true, true], '網站賽預設攤開'); assert.deepEqual((await who({ cfg: { site: false } }, 'S')).seen, [false, false]); assert.deepEqual((await who({ cfg: { comm: true } }, 'M')).seen, [true, true]); assert.deepEqual((await who({ cfgThrow: true }, 'M')).seen, [false, false], '讀不到設定 ⇒ 用預設');
    const x = await who({}, 'M'), js = JSON.stringify(x.a) + JSON.stringify(x.st); assert.ok(!js.includes('secret') && !js.includes('deckTopKnown') && !js.includes('_discardWatch') && !js.includes('"h00"') && !js.includes('"d00"'), '連編號、待選視窗、只給本人看的紀錄都不能有'); assert.ok(js.includes('card-t00') && js.includes('card-a10') && js.includes('card-p02') && js.includes('P0 抽牌')); assert.deepEqual([x.a.meta.revealed, x.a.meta.viewerSeat, x.a.meta.p1name], [false, null, 'a']); assert.equal((await who({ auth: 'U1' }, 'M')).a.meta.viewerSeat, 1);
    const own = JSON.stringify((await who({ auth: 'U0' }, 'M')).a.finalLog); assert.ok(own.includes('secret0') && !own.includes('secret1')); assert.equal((await who({}, 'S')).a.meta.revealed, undefined, '攤開的回應不動');
  },
  /** 規則和一般對戰的回放是同一套。 */
  async same(S) {
    const R = await ts("export { redactReplayForSeat } from './replay-record';", 'src/lib/game'); for (const seat of [0, 1]) { const g = await gate(S, { auth: 'U' + seat }).replay('M'), raw = { meta: { matchId: 'q', p1name: 'a' }, finalLog: structuredClone(LOG), finalState: full({ phase: 'game-over' }), snapshots: [{ turn: 1, logLen: 1, activePlayerIndex: 0, state: full() }] }; assert.deepEqual(JSON.parse(JSON.stringify(g.body)), JSON.parse(JSON.stringify(R.redactReplayForSeat(raw, seat)))); }
  },
  /** 已結束的房間也拿不到；對戰中的回應原樣、不驗身分、不查資料庫；參賽者的終局回應原樣。 */
  async room(S) {
    for (const p of ['/api/tournament/state', '/api/tournament/spectate/state']) { let r = await gate(S, {}).state('M', p); assert.deepEqual(open(r.body.gameState), [false, false], p); assert.ok(!JSON.stringify(r.body).includes('secret')); r = await gate(S, {}).state('S', p); assert.deepEqual(open(r.body.gameState), [true, true]); }
    for (const u of ['U0', 'U1']) assert.deepEqual(open((await gate(S, { auth: u }).state('M')).body.gameState), [true, true], '參賽者照舊');
    const od = gate(S, { phase: 'playing' }); await flush(4); assert.deepEqual(open((await od.state('M')).body.gameState), [false, false], '賽事早就結束、盤面卻停在對戰中（管理員直接判定）⇒ 一樣遮'); const nw = gate(S, { phase: 'playing', events: [{ _id: 'R', status: 'running', createdByPlayer: true }] }); await flush(4); assert.deepEqual(open((await nw.state('R')).body.gameState), [true, true], '剛開賽、名單還沒更新到 ⇒ 不可以遮'); const g = gate(S, { phase: 'playing', auth: 'U0' }); await flush(4); g.calls.db.length = 0; const r = await g.state('L'); assert.deepEqual([open(r.body.gameState), g.calls.id, g.calls.db.length], [[true, true], 0, 0], '對戰中零負擔');
    const both = gate(S, { cfg: { site: true, comm: true } }); await both.replay('M'); assert.ok(!both.calls.db.includes('tournamentEvents') && both.calls.id === 0);
    const e = await gate(S, { kindThrow: true }).replay('M'); assert.equal(e.code, 500); assert.ok(!JSON.stringify(e.body).includes('card-'), '出錯 ⇒ 不給');
  },
  async adminApi(S) {
    const P0 = '/api/replay/admin/open', n = gate(S, { auth: 'U0' }); assert.equal((await n.hit('GET', P0)).code, 403); assert.equal((await n.hit('POST', P0, { reqBody: { comm: true } })).code, 403); const a = gate(S, { auth: 'A', admin: true }); assert.deepEqual((await a.hit('GET', P0)).body, { replayOpenApi: 1, site: true, comm: false });
    assert.equal((await a.hit('POST', P0, { reqBody: { comm: 'yes' } })).code, 400); assert.deepEqual((await a.hit('POST', P0, { reqBody: { comm: true } })).body, { ok: true, replayOpenApi: 1, site: true, comm: true }); assert.deepEqual((await a.hit('POST', P0, { reqBody: { site: false } })).body, { ok: true, replayOpenApi: 1, site: false, comm: true }, '只改一個不影響另一個');
  },
  /** 積分賽另外一個開關；沒設過跟一般對戰一樣；遮過的錦標賽回放，畫面與下載檔照伺服器的標記。 */
  async client2(S) {
    const M = await ts(S.pol, 'src/lib/game'); const see = () => [M.replayRevealsOpponent(), M.replayRevealsOpponent(true)]; assert.deepEqual(see(), [false, false]); M.setReplayRevealOppPref(true); assert.deepEqual(see(), [true, true]); M.setReplayRevealRankedPref(false); assert.deepEqual(see(), [true, false]); M.setReplayRevealOppPref(false); M.setReplayRevealRankedPref(true); assert.deepEqual(see(), [false, true]); M.setReplayRevealRankedPref(undefined); assert.deepEqual(see(), [false, false]);
    assert.ok(S.loader.includes('?.replayRevealOppRanked)') && S.loader.includes('if (!snap.exists()) setReplayRevealRankedPref(undefined);')); assert.equal(S.page.split('replayRevealsOpponent(rkGame)').length - 1, 2); assert.ok(!S.page.includes('replayRevealsOpponent()'));
    const T = await ts(S.tr, 'src/lib/game'), mk = (meta, viewerSeat) => T.tournReplayToData({ meta, finalLog: [], finalState: full(), snapshots: [{ turn: 1, logLen: 0, activePlayerIndex: 0, state: full() }] }, { matchId: 'q', viewerSeat, appVersion: '1', now: 1 }).meta; const pick = (m) => [m.revealed, m.viewerSeat]; assert.deepEqual(pick(mk({}, 1)), [true, 1]); assert.deepEqual(pick(mk({ revealed: false, viewerSeat: 0 }, 1)), [false, 0]); assert.deepEqual(pick(mk({ revealed: false, viewerSeat: null }, 1)), [false, null]);
    assert.ok(S.page.includes("replayRevealAll = data?.meta?.revealed !== false;") && S.page.includes('{#if replayRevealAll || (isTReplay && !replayHasSeat)}') && S.page.includes('!replayRevealAll && replayHasSeat);'));
  },
  async adm(S) {
    const a = S.adm; for (const k of ["['setupMinutes','", "['setupBothMinutes','", "'idleMinutes','setupMinutes','setupBothMinutes']", "'setup-timeout':'", "'mon-replay-ranked', '積分賽", "'mon-replay-comm', '社群賽", "'mon-replay-site', '網站賽", '一般對戰回放看得到對手的牌']) assert.ok(a.includes(k), k);
    const i = a.indexOf('async function monSetReplayX('), j = a.indexOf('window.monSetFriendsDm = async function'), log = [], W = {}; assert.ok(i > 0 && j > i); new Function('window', 'confirm', 'alert', 'loadMonitor', 'setDoc', 'doc', 'dbF', 'api', a.slice(i, j))(W, () => true, (m) => log.push('ALERT ' + m), async () => log.push('reload'), async (d, x, o) => log.push([d, x, o]), (_d, ...p) => p.join('/'), {}, async (p, o) => { log.push([p, o.body]); return { ok: true }; });
    await W.monSetReplayRanked(false); await W.monSetReplayComm(true); await W.monSetReplaySite(false); assert.deepEqual(log, [['config/cardPolicy', { replayRevealOppRanked: false }, { merge: true }], 'reload', ['/api/replay/admin/open', '{"comm":true}'], 'reload', ['/api/replay/admin/open', '{"site":false}'], 'reload']);
  },
});
// ── F 季末與解除保留（v6.765 複審三項）────────────────────────────────────────
const DAY = 86400000, em = (n) => 'p' + n + '@x.com';
function boot(src, seed) {
  const c = { now: NOW }, D = class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } }; const M = makeDb(seed), { app, routes } = makeApp(); let who = null;
  const exp = ['_rkGetConfig', '_rkRewardSweep', '_rkSettleSeason', '_rkSealMatch'];
  const api = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL', profHelpers(src) + flowSrc(src) + "function _cmNick(s) { return String(s || '玩家'); }\n" + block(src, 'v190-ranked', 15000) + block(src, 'v191-ranked-queue', 8000) + '\nreturn {' + exp.join(',') + '};')(app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', () => 0, setTimeout, () => null, new Map(), new Map(), QUIET, D, 'playerProfiles');
  const save = async (config) => { who = { uid: 'a', email: 'admin@x.com', verified: true, emailVerified: true }; const res = { code: 200, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } }; await routes['POST /api/admin/ranked/config']({ body: { config }, headers: {}, query: {} }, res); assert.equal(res.code, 200); return res.body.config; };
  return { ...M, api, save, clock: c, p: (n) => M.data.rankedPlayers.find((x) => x.email === em(n)) };
}
const dseed = (cfg = {}, players = [P(1, 2200, { lastPlayedAt: NOW }), P(2, 2100, { lastPlayedAt: NOW + 9 * DAY })]) => ({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, decayEnabled: true, decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30, decaySince: NOW - 99 * DAY, openSince: NOW - 99 * DAY, boardIdleDays: 7, ...cfg } }], rankedSeasons: [{ ...SEASON, startAt: NOW - 200 * DAY, endAt: NOW + 10 * DAY, endedEarly: true, framesRvDone: true }], rankedPlayers: players });
Object.assign(C, {
  async season(S) {
    const run = async (steps, cfg) => { const L = boot(S.srv, dseed(cfg)); for (const [d, c] of steps) { L.clock.now = NOW + d * DAY; await L.save(c); } L.clock.now = NOW + 20 * DAY; const r = await L.api._rkSettleSeason(L.data.rankedSeasons[0], await L.api._rkGetConfig(), L.clock.now, 'a'); assert.equal(r.ok, true, JSON.stringify(r)); return [L.p(1).rating, L.data.rankedSeasons[0].standings.map((x) => x.email)]; };
    const want = [1960, [em(2)]];   // 第 3～10 天共 8 次、7 天沒打不列
    assert.deepEqual(await run([]), want, '一直開著'); assert.deepEqual(await run([[12, { enabled: false }]]), want, '賽季結束後先關總開關再結算'); assert.deepEqual(await run([[12, { enabled: false }], [13, { enabled: true }]]), want, '結束後關掉又打開'); assert.deepEqual(await run([[12, { enabled: false }], [13, { enabled: true }], [14, { enabled: false }]]), want, '關開關'); assert.deepEqual(await run([[12, { enabled: false }], [13, { enabled: true }], [14, { enabled: false }], [15, { enabled: true }]]), want, '關開關開');
    assert.deepEqual(await run([[5, { enabled: false }]]), [2110, [em(1), em(2)]], '季中就關掉 ⇒ 只算到關掉那一刻'); assert.deepEqual(await run([[1, { enabled: false }], [6, { enabled: true }]]), [2140, [em(1), em(2)]], '季中關過 ⇒ 從重開那一刻起算'); assert.deepEqual(await run([], { enabled: false, testers: ['t@x.com'] }), [2200, [em(2)]], '不知道什麼時候關的 ⇒ 照舊不扣');
    const L = boot(S.srv, dseed()); const c = await L.save({ openLog: [[1, 2]] }); assert.deepEqual(c.openLog, [], '不收前端送來的時刻');
  },
  async hold(S) {
    const go = async (m, idleFrom) => { const L = boot(S.srv, dseed({}, [P(1, 2200, { holds: ['m1'], ...(idleFrom ? { idleFrom } : {}) }), P(2, 2100, { holds: ['m1'] })])); const x = { _id: 'm1', a: em(1), b: em(2), plan: [1, 2].map((n) => ({ pid: 's1__' + em(n) })), status: 'reverted', ...m }; L.data.rankedMatches = [x]; await L.api._rkSealMatch({ ...x }, NOW + 5); return [L.p(1).idleFrom, L.p(1).holds]; };
    assert.deepEqual(await go({ resolveAction: 'void', resolvedAt: NOW }), [undefined, []], '單純作廢一場不重新起算'); assert.deepEqual(await go({ resolveAction: 'revert', conflictAt: 1, resolvedAt: NOW }), [NOW, []]); assert.deepEqual(await go({ resolveAction: 'revert', conflictAt: 1, resolvedAt: NOW }, NOW + 9), [NOW + 9, []], '只往後不往前');
  },
});
const NAMES = { stall: 'A1 一直換寶可夢的人從輪到他起 3 分鐘判負', flip: 'A1b 兩次掃描之間換過座位，不冤枉守規矩的人', fair: 'A2 準時準備好不判、輪到別人重新起算', cancel: 'A3 雙方都沒準備好 5 分鐘取消', scope: 'A4 一般房、舊配對、完全不動的人照舊', cost: 'A5 不多讀資料庫', settle: 'B1 拖的人扣分；取消的不計分、馬上可再排', conf: 'B2 後台可調、配對當下記住、狀態頁帶回', client: 'C1 畫面倒數、取消的結束畫面', mask: 'D1 每一種人看得到的範圍', same: 'D2 和一般對戰的回放同一套規則', room: 'D3 已結束的房間也擋；對戰中零負擔', adminApi: 'D4 後台端點', client2: 'E1 積分賽開關、錦標賽標記', adm: 'E2 後台畫面', season: 'F1 季末看賽季結束或關掉那一刻', hold: 'F2 解除保留' };
for (const k of Object.keys(C)) await t(NAMES[k], () => C[k](CUR));
await t('Y HEAD-FAIL：v6.766', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6767 Y', '由 Z 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(F).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); return [k, r.ok ? normEol(r.out) : '']; })), ok = [];
  for (const k of Object.keys(C)) { try { await C[k](O); ok.push(k); } catch { /* 預期 */ } } assert.deepEqual(ok.filter((k) => !['fair', 'scope', 'cost'].includes(k)), [], '這三項是「沒改壞」，舊版本來就對');
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, f, a, b, k) => { assert.equal(CUR[f].split(a).length - 1, 1, '錨點不唯一：' + name); try { await C[k]({ ...CUR, [f]: CUR[f].replace(a, () => b) }); alive.push(name); } catch { /* 預期 */ } };
  await mut('每動一下就重新算', 'srv', 'return prev && prev.key === key ? prev : {', 'return {', 'stall'); await mut('不分座位一起算', 'srv', "const key = setupWaitKey(gs, cur.seat);", "const key = String(gs.id || '');", 'fair'); await mut('只看座位', 'srv', "const key = setupWaitKey(gs, cur.seat);", "const key = String(gs.id || '') + '|' + cur.seat;", 'flip'); await mut('自己的步驟也重新算', 'srv', "(seat === -1 ? step(0) + '|' + step(1) : step(1 - seat));\n    }\n    function setupWaitTrack", "step(0) + '|' + step(1);\n    }\n    function setupWaitTrack", 'flip'); await mut('重新整理後把自己的步驟當起點', 'idle', 'step(l) && (live || !mine(l))', 'step(l)', 'client'); await mut('小秘書權杖讀不到', 'srv', '(app.locals || {})._readonlyStatsAllowed;', 'undefined;', 'mask'); await mut('早就結束的房間不遮', 'srv', " || (!!_rlDone.live && !_rlDone.live.has(String(_rlEventIdOf(mid))))", '', 'room'); await mut('取消寫成判負', 'srv', "if (cancel) { delete og.winner; og.setupVoid = true; } else og.winner = winSeat;", 'og.winner = winSeat;', 'cancel'); await mut('雙方用單方的上限', 'srv', 'w.seat === -1 ? lim[1] : lim[0]', 'lim[0]', 'cancel');
  await mut('一般房也套用', 'srv', "(typeof f === 'function' && f(r._id, r.createdAt)) || null;", "[180, 300];", 'scope'); await mut('同房號就算', 'srv', "&& e.roomCreatedAt === createdAt) return e.setupMin.map((m) => m * 60);", ') return e.setupMin.map((m) => m * 60);', 'scope'); await mut('每輪都重讀', 'srv', 'if (!idleDue && !setupDue) continue;', '', 'cost');
  await mut('拖的人不扣分', 'srv', '/先行離開|閒置逾|準備逾/.test(winReason)', '/先行離開|閒置逾/.test(winReason)', 'settle'); await mut('取消當成無法判定', 'srv', "j.code === 'game-changed' || j.code === 'setup-timeout' ? j.code", "j.code === 'game-changed' ? j.code", 'settle'); await mut('配對不記', 'srv', ' setupMin: [cfgR.setupMinutes, cfgR.setupBothMinutes],', '', 'conf'); await mut('狀態頁一律給現在的設定', 'srv', 'return hit ? hit.setupMin :', 'return', 'conf');
  await mut('換寶可夢就重新倒數', 'idle', 'if (prev?.key === key) return prev;', '', 'client'); await mut('重新整理後看錯起點', 'idle', '選擇了出場寶可夢|', '', 'client'); await mut('倒數提醒反了', 'page', "'both' : seat === mySeatIdx ? 'me' : 'opp', sec };", "'both' : seat === mySeatIdx ? 'opp' : 'me', sec };", 'client');
  await mut('遮了卻留編號', 'srv', "({ iid: 'h' + side + zone + j, cardId: '__HIDDEN__' })", "({ iid: _c.iid, cardId: '__HIDDEN__' })", 'mask'); await mut('牌庫沒遮', 'srv', ", deck: (p.deck || []).map(hide(idx, 'd')) });", ' });', 'mask'); await mut('私有紀錄沒拿掉', 'srv', 'finalLog: _trmLog(b.finalLog, seat), finalState', 'finalLog: b.finalLog, finalState', 'mask'); await mut('左右弄反', 'srv', 'm.p1uid === id.uid ? 0 : m && m.p2uid === id.uid ? 1 : -1;', 'm.p1uid === id.uid ? 1 : m && m.p2uid === id.uid ? 0 : -1;', 'mask');
  await mut('兩種賽事弄反', 'srv', '? cfg.comm : cfg.site)) return null;', '? cfg.site : cfg.comm)) return null;', 'mask'); await mut('逐動作沒遮', 'srv', 'batches: await _trmStepBatches(mid, seat, b.batches)', 'batches: b.batches', 'mask');
  await mut('出錯就給沒遮的', 'srv', '() => _rlSend(req, res, _json, RL_TEXT.fail.status, RL_TEXT.fail.body));\n          return res;\n        };\n        return next();\n      };', '() => _rlSend(req, res, _json, 200, body));\n          return res;\n        };\n        return next();\n      };', 'room'); await mut('對戰中也檢查', 'srv', "!!b.gameState && (b.gameState.phase === 'game-over' ||", "!!b.gameState && (true ||", 'room'); await mut('已結束的房間不擋', 'srv', "return Object.assign({}, b, { gameState: _trmState(b.gameState, -1) });", 'return b;', 'room'); await mut('剛開賽就被遮', 'srv', "if (ev && ev.status === 'running') return b;", '', 'room'); await mut('誰都能改', 'srv', "if (!isTournAdmin(await tournIdentity(req))) return res.status(403).json({ error: '只有管理員可操作' });\n        const b = req.body", 'const b = req.body', 'adminApi');
  await mut('積分賽不分開', 'pol', 'ranked && _ranked !== null ? _ranked : _reveal', '_reveal', 'client2'); await mut('下載檔標成攤開', 'tr', 'revealed: !masked,', 'revealed: true,', 'client2');
  await mut('季末看現在的開關', 'srv', 'if (view) cfg = view.cfg;', '', 'season'); await mut('名單看現在的開關', 'srv', '_rkStandingsRows(view.cfg, s._id, size, Infinity, 50, view.at)', '_rkStandingsRows(cfg, s._id, size, Infinity, 50, view.at)', 'season'); await mut('不記關掉的時刻', 'srv', '(i === log.length - 1 ? [x[0], now] : x)', 'x', 'season'); await mut('收前端的時刻', 'srv', ' openLog: cur.openLog,', '', 'season'); await mut('作廢也重新起算', 'srv', '...(m.conflictAt ? {', '...(true ? {', 'hold'); await mut('往前倒退', 'srv', '{ $max: { idleFrom:', '{ $set: { idleFrom:', 'hold');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.767（開局準備時限、回放公開範圍）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
