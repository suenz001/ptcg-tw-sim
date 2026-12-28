#!/usr/bin/env node
// v6.756 守衛（伺服器 v2.27）：積分賽比照錦標賽——沒有悔棋、沒有試算傷害；不動的時間全站統一（後台可調），由伺服器判負。
//   A 純函式　B 對戰頁的提醒　C 伺服器（設定、配對當下記住、開局登記帶回、真的掃描）　D 悔棋與試算　Y HEAD-FAIL　Z 突變
import './lib/v6773-server-globals.mjs';   // v6.773 補丁最上層的共用函式
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { SEASON, CFG_OPEN, PAIRING, U, DECK, ROOM, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '7667c4360f7f06a0d5b64f71734d17f9f51d7f2f';   // v6.755
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const FILES = { srv: 'oracle-admin/server_admin_patch.js', page: 'src/routes/game/+page.svelte', idle: 'src/lib/ranked/ranked-idle.ts', panel: 'src/lib/ranked/RankedMatchPanel.svelte', admin: 'oracle-admin/admin.html' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0, nb = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const js = async (ts) => (await transform(ts, { loader: 'ts' })).code.replace(/"use strict";/g, '');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, '找不到 ' + a.trim()); return s.slice(i, j); };
const idleMod = async (S) => { assert.ok(S.idle, '沒有 ranked-idle.ts'); const o = await build({ stdin: { contents: S.idle, loader: 'ts', resolveDir: join(ROOT, 'src/lib/ranked') }, bundle: true, write: false, format: 'esm', logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') } }); return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64')); };
const card = (k) => ({ iid: k, cardId: k });
const board = (at, x = {}) => ({ id: 'g1', phase: 'playing', turn: 3, activePlayerIndex: 0, pendingSelection: null, pendingPrizes: [0, 0], players: [{ active: card('a'), bench: [card('b')] }, { active: card('c'), bench: [card('d')] }], log: [{ timestamp: at }], ...x });
const A = async (S) => {
  const M = await idleMod(S), N = 10_000_000, st = () => -1; assert.deepEqual([1, 3, 5, 0, 6, 2.5, '3', null].map(M.parseRankedIdleMinutes), [1, 3, 5, 0, 0, 0, 0, 0]);
  assert.deepEqual([M.rankedIdleMinutes(2, 60), M.rankedIdleMinutes(0, 240), M.rankedIdleMinutes(0, undefined), M.rankedIdleMinutes(0, 90)], [2, 4, 3, 3], '登記帶回來的 → 房間 → 預設 3');
  assert.equal(M.rankedIdleLeftSec(board(N - 100000), 3, N, 0), 80, '重新整理之後接著算'); assert.equal(M.rankedIdleLeftSec(board(N - 1000), 3, N, 150000), 30); assert.equal(M.rankedIdleLeftSec(board(N - 999999), 3, null, 20000), 160, '還沒跟伺服器對過時 ⇒ 不看紀錄的時間'); assert.equal(M.rankedIdleLeftSec(board(N + 60000), 3, N, 0), 180, '對方時鐘偏快'); assert.equal(M.rankedIdleLeftSec(board(N - 170000, { phase: 'setup' }), 3, N, 5000), 175, '開局擺寶可夢不寫紀錄'); assert.equal(M.rankedIdleLeftSec(board(N - 999999), 3, N, 0), 0);
  assert.equal(M.rankedIdleSeat(board(N), st), 0); assert.equal(M.rankedIdleSeat(board(N, { pendingSelection: { actorIdx: 1 } }), st), 1); assert.equal(M.rankedIdleSeat(board(N, { pendingPrizes: [1, 1] }), st), 0, '雙方都要拿獎賞卡 ⇒ 和伺服器同一個順序'); assert.equal(M.rankedIdleSeat(board(N, { pendingPrizes: [0, 1], players: [{ active: null, bench: [card('b')] }, { active: card('c'), bench: [] }] }), st), 1); assert.equal(M.rankedIdleSeat(null, st), null); for (const [v, w] of [[0, 0], [1, 1], [-1, null]]) assert.equal(M.rankedIdleSeat(board(N, { phase: 'setup' }), () => v), w);
  const both = board(N, { players: [{ active: null, bench: [card('b')] }, { active: null, bench: [card('d')] }] }), a = M.rankedIdleSeat({ ...both, activePlayerIndex: 0 }, st), b = M.rankedIdleSeat({ ...both, activePlayerIndex: 1 }, st); assert.deepEqual([a, b], [1, 0], '雙方戰鬥場都空 ⇒ 只算規則上先派出的那一位'); assert.equal(M.rankedIdleSeat({ ...board(N), phase: 'game-over' }, st), null);
};
const B = {};
B.left = async (S) => {   // 對戰頁真的那一段
  const M = await idleMod(S), m = /const rkIdleLeft = \$derived\.by<[^\n]*>\(([\s\S]*?\n  \})\);\n/.exec(S.page); assert.ok(m); const fn = await js('const f = ' + m[1] + ';'); const N = 50_000_000;
  const run = (o) => new Function('o', 'M', 'N', `with (o) { const { rankedIdleSeat, rankedIdleLeftSec, RANKED_IDLE_WARN_SEC } = M; const gameClockNow = () => N, getServerClockOffsetMs = () => offset, setupActorSeat = () => -1; ${fn}; return f(); }`)({ rkIdleOn: true, game: board(N - 140000), timerNow: 1, rkIdleMin: 3, mySeatIdx: 0, rkBoardAt: Date.now(), rkBoardSeen: o.game ?? null, offset: 0, ...o }, M, N);
  assert.deepEqual(run({}), { who: 'me', sec: 40 }); assert.deepEqual(run({ mySeatIdx: 1 }), { who: 'opp', sec: 40 }); assert.equal(run({ rkIdleMin: 5 }), null); assert.equal(run({ rkIdleOn: false }), null); assert.equal(run({ offset: null }), null); const g2 = board(N - 1000); assert.equal(run({ game: g2, rkBoardSeen: {}, rkBoardAt: Date.now() - 170000 }), null, '對手想很久才結束回合 ⇒ 換盤面那一刻不可以警告我'); assert.deepEqual(run({ game: g2, rkBoardSeen: g2, rkBoardAt: Date.now() - 170000 }), { who: 'me', sec: 10 });
};
B.wire = (S) => { const s = S.page; assert.ok(s.includes("setIdleTimeout(roomCode, cmKind === 'ranked' ? rankedIdleMinutes(v.idleMin ?? 0, 0) * 60 : _readLastIdle())"), '房主自己的設定不可以帶進積分賽'); assert.ok(/\{#if rkGame\}\s*<div class="spectator-toggle-row"><span[^\n]*rkIdleMin/.test(s), '積分賽房不給拉時間'); assert.ok(s.includes('{#if ((oppInactivityWarn && !rkGame) || rkAwayWarn) &&'), '積分賽不出現手動宣告'); assert.ok(s.includes("rkIdleFor = { room: code, min: b.idleMin };")); const i = s.indexOf("{#if rkIdleLeft?.who === 'opp'}"); assert.ok(i > 0 && s.slice(i, i + 700).includes("{:else if rkIdleLeft}")); const blk = cut(s, '  // >>> v6756-ranked-idle', '  // <<< v6756-ranked-idle'); assert.ok(!/fetch|claimOpponent|subscribeRoom|setInterval/.test(blk), '只提醒、不發請求'); assert.ok(!S.panel.includes('沒有操作就判負'), '站長 2026-12-23：配對前不放這段說明'); };
const cfgWith = (x) => ({ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false, ...x } });
const C = {};
C.pair = async ({ srv }) => {   // 配對當下記住；房主拿到分鐘數；之後改設定不影響
  const L = loadRanked(srv, { rankedConfig: [cfgWith({ idleMinutes: 2 })], rankedSeasons: [SEASON], rooms: [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, {}] }] });
  for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, '10.0.0.' + n); const m = [...L.api._rqMatches.values()][0]; for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  const host = m.a.email === 'p1@x.com' ? 1 : 2, v = (await L.callAs(U(host), 'POST /api/ranked-match/poll')).body; assert.deepEqual([v.state, v.idleMin], ['host', 2]); L.data.rooms[0].seats[0].email = 'p' + host + '@x.com'; assert.equal((await L.callAs(U(host), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 200); assert.equal(L.data.rankedPairings[0].idleMin, 2);
};
C.bind = async ({ srv }) => { const go = async (over) => (await loadRanked(srv, { rankedConfig: [cfgWith({ idleMinutes: 5 })], rankedSeasons: [SEASON], rankedPairings: [PAIRING(over)], rooms: [ROOM({ status: 'playing' }, { phase: 'playing' })] }).callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' })).body; assert.equal((await go({ idleMin: 2 })).idleMin, 2, '用配對時記下的'); assert.ok(!('idleMin' in await go({})), '更新前就配好的場次 ⇒ 不給，前端用房間的設定'); };
C.sweep = async ({ srv }) => {   // 伺服器真的掃描：積分賽房用配對的分鐘數，房主拉的不算；一般房照舊
  const L = loadRanked(srv, { rankedConfig: [cfgWith({})], rankedSeasons: [SEASON] }); L.api._rkRoomsPut(PAIRING({ idleMin: 3, createdAt: Date.now() })); const sec = L.app.locals.ptcgRankedIdleSec; assert.equal(sec('RK12', 111), 180); assert.equal(sec('RK12', 222), 0, '房號被重用'); assert.equal(sec('ZZZZ', 111), 0); L.api._rkRoomsPut(PAIRING({ createdAt: Date.now() })); assert.equal(sec('RK12', 111), 0, '更新前就配好的場次 ⇒ 用房間的設定'); L.api._rkRoomsPut(PAIRING({ idleMin: 3, createdAt: Date.now() }));
  const a = srv.indexOf('    function casualIdleFingerprint('), b = srv.indexOf('    // <<< v147-casual-idle-progress'); const run = async (room, waitMs) => { const c = { t: Date.now() }, r = { status: 'playing', _version: 1, updatedAt: c.t, createdAt: 111, gameState: { phase: 'playing', turn: 1, players: [{ name: '甲' }, { name: '乙' }], log: [] }, ...room }; let start = null, sweep = null;
    const pick = (x) => structuredClone(x), col = { find: () => ({ limit: () => ({ toArray: async () => [pick(r)] }), toArray: async () => [pick(r)] }), findOne: async () => pick(r), updateOne: async (q, u) => { Object.assign(r, u.$set); return { modifiedCount: 1 }; } };
    class D extends Date { static now() { return c.t; } } new Function('app', 'db', 'Date', 'setTimeout', 'setInterval', 'console', 'currentActorSeat', srv.slice(a, b))(L.app, { collection: () => col }, D, (f) => { start = f; }, (f) => { sweep = f; }, { log() {}, warn(...x) { throw new Error(x.join(' ')); } }, () => 1); const flush = async () => { for (let i = 0; i < 30; i++) await new Promise((x) => setImmediate(x)); }; start(); await flush(); c.t += waitMs; sweep(); await flush(); return r; };
  let r = await run({ _id: 'RK12', idleTimeoutSec: 60 }, 120000); assert.equal(r.status, 'playing', '房主拉 1 分鐘不算'); r = await run({ _id: 'RK12', idleTimeoutSec: 300 }, 196000); assert.equal(r.status, 'ended'); assert.equal(r.gameState.winner, 0); assert.ok(r.gameState.winReason.includes('閒置逾 3 分鐘')); r = await run({ _id: 'AAAA', idleTimeoutSec: 60 }, 120000); assert.equal(r.status, 'ended', '一般房照舊用房主的設定'); r = await run({ _id: 'AAAA' }, 120000); assert.equal(r.status, 'playing');
};
C.cfg = async ({ srv, admin }) => { const L = loadRanked(srv, { rankedConfig: [cfgWith({})], rankedSeasons: [SEASON] }), save = async (x) => { const r = await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/config', { config: x }); assert.equal(r.code, 200, JSON.stringify(r.body)); return r.body.config.idleMinutes; }; assert.equal(await save({}), 3, '預設 3'); assert.equal(await save({ idleMinutes: 9 }), 5); assert.equal(await save({ idleMinutes: 0 }), 1); assert.ok(/\['idleMinutes','[^']*',1,5,1\]/.test(admin)); };
const D = {};
const derived = (s, name) => { const m = new RegExp(`const ${name} = \\$derived\\(([\\s\\S]*?)\\);\\n`).exec(s); assert.ok(m, '沒有 ' + name); return m[1]; };
D.game = async (S) => { const ex = await js('(' + derived(S.page, 'rkGame') + ')'); const f = (o) => new Function('o', `with (o) { return !!(${ex.trim().replace(/;$/, '')}); }`)({ mode: 'online', isTournament: false, isTReplay: false, roomCode: 'R1', rkRoomCode: '', roomData: null, ...o });
  assert.equal(f({ rkRoomCode: 'R1' }), true); assert.equal(f({ roomData: { autoMatch: true, roomName: '🏆 積分賽：甲 vs 乙' } }), true, '換分頁回來'); assert.equal(f({ roomData: { autoMatch: true, roomName: '⚡ 自動配對：甲 vs 乙' } }), false); assert.equal(f({ roomData: { roomName: '🏆 積分賽：假的' } }), false, '自己取名的一般房不算'); assert.equal(f({ rkRoomCode: 'R2' }), false); for (const x of [{ mode: 'local' }, { isTournament: true }, { isTReplay: true }]) assert.equal(f({ rkRoomCode: 'R1', ...x }), false); assert.ok(rd('src/lib/casual-match/match-api.ts').includes("? `🏆 積分賽：${a} vs ${b}`"), '房名格式要一致'); };
D.undo = async (S) => { const ex = await js('(' + derived(S.page, 'roomUndoOk') + ')'), f = (roomData, rkGame = false) => new Function('roomData', 'rkGame', `return ${ex.trim().replace(/;$/, '')};`)(roomData, rkGame); assert.equal(f({ allowUndo: true }), true, '練習房照舊'); assert.equal(f({ allowUndo: true, autoMatch: true }), false, '舊練習房的設定留在自動配對房'); assert.equal(f({ allowUndo: true }, true), false); assert.equal(f({}), false); assert.equal(f(null), false);
  assert.equal(S.page.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n').split('roomData?.allowUndo').length - 1, 1, '每一處都要讀 roomUndoOk'); assert.ok(S.page.split('roomUndoOk').length - 1 >= 5); };
D.est = (S) => { const b = cut(S.page, '  const damageEstimates = $derived.by', '    if (isSpectator'); assert.ok(b.includes('if (isTournament || rkGame) return null;')); };
await t('A 分鐘數來源、剩幾秒、現在在等誰（和伺服器同一個順序）', () => A(CUR));
for (const [k, n] of Object.entries({ left: 'B1 剩 60 秒才提醒，誰該動作就提醒誰', wire: 'B2 房主設定不帶進積分賽、不出現手動宣告、不發請求' })) await t(n, () => B[k](CUR));
for (const [k, n] of Object.entries({ pair: 'C1 配對當下記住、房主拿到分鐘數', bind: 'C2 開局登記帶回配對的分鐘數', sweep: 'C3 伺服器判負：積分賽用配對的分鐘數、一般房照舊', cfg: 'C4 後台設定（預設 3、範圍 1～5）' })) await t(n, () => C[k](CUR));
for (const [k, n] of Object.entries({ game: 'D1 怎麼認出積分賽房', undo: 'D2 積分賽與自動配對一律不能悔棋；練習房照舊', est: 'D3 積分賽不顯示試算傷害' })) await t(n, () => D[k](CUR));
const ALL = { ...Object.fromEntries(Object.entries(B).map(([k, f]) => ['B.' + k, f])), ...Object.fromEntries(Object.entries(C).map(([k, f]) => ['C.' + k, f])), ...Object.fromEntries(Object.entries(D).map(([k, f]) => ['D.' + k, f])), A };
await t('Y1 HEAD-FAIL：v6.755 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6756 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); return [k, r.ok ? norm(r.out) : '']; })), ok = []; for (const [k, f] of Object.entries(ALL)) { try { await f(O); ok.push(k); } catch { /* 預期 */ } } assert.deepEqual(ok, []);
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, k, a, b, f) => { assert.equal(CUR[k].split(a).length - 1, 1, '突變錨點數量不對：' + name); try { await f({ ...CUR, [k]: CUR[k].replace(a, () => b) }); alive.push(name); } catch { /* 預期 */ } };
  await mut('獎賞順序不同', 'idle', '(g.pendingPrizes?.[0] ?? 0) > 0 ? 0 :', '', A); await mut('開局看紀錄', 'idle', "g.phase === 'playing' && g.log?.length", 'g.log?.length', A);
  await mut('換盤面閃警告', 'page', 'game === rkBoardSeen ? Date.now() - rkBoardAt : 0', 'Date.now() - rkBoardAt', B.left); await mut('提醒反了', 'page', "? { who: seat === mySeatIdx ? 'me' : 'opp', sec } : null;", "? { who: seat === mySeatIdx ? 'opp' : 'me', sec } : null;", B.left); await mut('伺服器用房主的', 'srv', "(typeof f === 'function' && f(r._id, r.createdAt)) || r.idleTimeoutSec", 'r.idleTimeoutSec', C.sweep); await mut('不看建立時間', 'srv', ' && e.roomCreatedAt === createdAt) return (e.idleMin', ') return (e.idleMin', C.sweep); await mut('名單不記', 'srv', 'idleMin: Number.isInteger(p.idleMin) ? p.idleMin : 0, setupMin', 'setupMin', C.sweep);
  await mut('用現在的設定', 'srv', 'idleMin: p.idleMin }', 'idleMin: _rkCfgCache.idleMinutes }', C.bind); await mut('配對不記', 'srv', ' idleMin: cfgR.idleMinutes,', '', C.pair); await mut('房主拿不到', 'srv', "...(isHost && cfg ? { idleMin: cfg.idleMinutes } : {}), ", '', C.pair);
  await mut('自動配對可悔棋', 'page', ' && (roomData as { autoMatch?: boolean }).autoMatch !== true && !rkGame', ' && !rkGame', D.undo); await mut('積分賽可悔棋', 'page', '.autoMatch !== true && !rkGame', '.autoMatch !== true', D.undo); await mut('試算照顯示', 'page', 'if (isTournament || rkGame) return null;', 'if (isTournament) return null;', D.est); await mut('自取名也算', 'page', "(roomData as { autoMatch?: boolean } | null)?.autoMatch === true && ", '', D.game);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.756：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
