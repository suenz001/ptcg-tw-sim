#!/usr/bin/env node
// v6.765 守衛：積分賽太久沒打會扣分、暫時不列入排行榜（server v2.33／admin v2.04）。
//   站長 2026-12-26：「我發現積分賽前2名，打到高分以後就不打了」「『太久沒打會扣分』的規劃可以，並且要做成後台可調 沒打就從排行榜隱藏，也可以做成後台可調」。
//   A 扣分（假 DB＋真程式碼、時間可控）　B 排行榜與季末　C 後台與玩家頁　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { flowSrc } from './lib/match-flow-src.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { block, makeDb, makeApp, NOW, CFG_OPEN, SEASON, P, ROOM, PAIRING } from './lib/ranked-harness-v6698.mjs';
import { profHelpers, QUIET } from './lib/ranked-player-harness-v6743.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '4439c3c49db6a7fb19590f56976fd9eef4aded28';   // v6.764
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const F = { srv: 'oracle-admin/server_admin_patch.js', adm: 'oracle-admin/admin.html', view: 'src/lib/ranked/ranked-view.ts', rank: 'src/routes/ranked/+page.svelte' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const DAY = 86400000, em = (n) => 'p' + n + '@x.com';
function boot(src, seed, opt = {}) {
  const c = { now: NOW }, D = class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } };
  const M = makeDb(seed, opt), { app, routes } = makeApp(); let who = null;
  const exp = ['_rkGetConfig', '_rkRewardSweep', '_rkRewardKick', '_rkApplyResult', '_rkWithPlayers', '_rqQueue', '_rkRooms', '_rkRoomsPut', '_rkStandingsRows', '_rkSettleSeason', '_rkVoidScored', '_rkDeltaSet', '_rkResolveConflict'];
  const api = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL',
    profHelpers(src) + flowSrc(src) + "function _cmNick(s) { return String(s || '玩家'); }\n" + block(src, 'v190-ranked', 15000) + block(src, 'v191-ranked-queue', 8000) + '\nreturn {' + exp.map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(',') + '};')(
    app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', () => 0, setTimeout, () => null, new Map(), new Map(), QUIET, D, 'playerProfiles');
  const call = async (email, method, path, body = {}, query = {}) => { who = { uid: 'x', email, verified: true, emailVerified: true }; const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; }, set() { return this; } }; await routes[method + ' ' + path]({ body, query, headers: { authorization: 'Bearer x' } }, res); return res; };
  const L = { ...M, api, call, clock: c, p: (n) => L.data.rankedPlayers.find((x) => x.email === em(n)), cfg: () => api._rkGetConfig(), sweep: async () => api._rkRewardSweep(await api._rkGetConfig()), at: async (d) => { c.now = NOW + d * DAY; await L.sweep(); return L.p(1).rating; } };
  return L;
}
const CFG = (over = {}) => ({ ...CFG_OPEN, config: { ...CFG_OPEN.config, decayEnabled: true, decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30, decaySince: NOW - 100 * DAY, ...over } });
const seed = (cfg, pl, x = {}) => ({ rankedConfig: [CFG(cfg)], rankedSeasons: [{ ...SEASON, startAt: NOW - 200 * DAY, endAt: NOW + 900 * DAY, framesRvDone: true }], rankedPlayers: pl, ...x });
const pl = (n, rating, x = {}) => P(n, rating, { lastPlayedAt: NOW, peakTier: 5, peakRating: rating, ...x });
const play = async (L, winner, over = {}, a = 1, b = 2) => L.api._rkApplyResult(PAIRING({ _id: 'm' + Math.random(), a: { email: em(a) }, b: { email: em(b) } }), winner, { winReason: 'x', finalTurn: 5, gameId: 'g', ...over }, await L.cfg(), L.clock.now);
const RW = (points) => ({ rankedRewards: [{ _id: 'a|' + em(1), seasonId: 's1', email: em(1), eventName: 'e', place: 'champion', points, status: 'pending', finishedAt: NOW + 6 * DAY }] });
const quiet = (L, f) => { const n = L.calls.length; return Promise.resolve(f()).then(() => L.calls.slice(n)); };

const C = {
  /** 3 天寬限、之後每天 30、最多扣到門檻；連續幾天併成一筆紀錄；最高階級不動；同一天重跑不重扣；沒人看頁面幾天 ⇒ 一次補。 */
  async days(S) {
    const L = boot(S, seed({}, [pl(1, 2154), pl(2, 1940), pl(3, 1950)]));
    assert.deepEqual([await L.at(0), await L.at(2.99), await L.at(3), await L.at(3.5), await L.at(4), await L.at(5)], [2154, 2154, 2124, 2124, 2094, 2064]);
    const p = L.p(1); assert.deepEqual([p.adjustments.length, p.adjustments[0].from, p.adjustments[0].to, p.adjustments[0].by, p.adjustments[0].reason], [1, 2154, 2064, '系統', '太久沒打積分賽（5 天）']); assert.deepEqual([p.peakTier, p.peakRating, p.decay.pts, p.ver], [5, 2154, 90, 6]);
    assert.equal(await L.at(9), 1950); assert.equal(await L.at(40), 1950); assert.deepEqual([L.p(2).rating, L.p(3).rating, L.p(3).ver], [1940, 1950, 3], '門檻以下不扣');
    const G = boot(S, seed({}, [pl(1, 2154)])); assert.equal(await G.at(6), 2034, '第 3～6 天沒人看 ⇒ 一次補四天');
  },
  /** 打完計分的一場 ⇒ 重新起算；不計分的一場不算（舊資料沒有 lastScoredAt 也一樣）。 */
  async reset(S) {
    const L = boot(S, seed({}, [pl(1, 2200), pl(2, 1500)])); assert.equal(await L.at(4), 2140); await play(L, 0); const r = L.p(1).rating; assert.ok(r > 2140 && L.p(1).lastScoredAt === L.clock.now); assert.equal(await L.at(6.9), r); assert.equal(await L.at(7), r - 30);
    const U = boot(S, seed({}, [pl(1, 2200), pl(2, 1500)])); U.clock.now = NOW + 2 * DAY; await play(U, 0, { blockReason: 'early-idle' }); assert.equal(U.p(1).rating, 2200); assert.equal(U.p(1).lastPlayedAt, U.clock.now); assert.equal(await U.at(3), 2170, '不計分的一場不能拿來重新起算');
    U.clock.now = NOW + 3.5 * DAY; await play(U, 0, { blockReason: 'early-idle' }); assert.equal(await U.at(4), 2140);
  },
  /** 開啟之前沒打的日子不算；改門檻、寬限天數重新起算，改每天幾分不用；關掉就停、已扣的不退；存設定時收不到前端亂塞的起算時刻。 */
  async config(S) {
    const L = boot(S, seed({ decayEnabled: false, decaySince: 0 }, [pl(1, 2200, { lastPlayedAt: NOW - 30 * DAY })])), save = async (config) => { const x = await L.call('admin@x.com', 'POST', '/api/admin/ranked/config', { config }); await L.sweep(); return x; };   // 存檔會順便叫一次背景工作 ⇒ 等它做完
    assert.deepEqual((await quiet(L, () => L.at(1))).filter((c) => c.startsWith('rankedPlayers')), [], '沒開 ⇒ 不讀玩家');
    let r = await save({ decayEnabled: true, decaySince: 5 }); assert.equal(r.body.config.decaySince, NOW + DAY); assert.equal(await L.at(3.9), 2200); assert.equal(await L.at(4), 2170);
    r = await save({ decayPerDay: 50, decaySince: 1 }); assert.equal(r.body.config.decaySince, NOW + DAY); assert.equal(await L.at(5), 2120);
    r = await save({ decayGraceDays: 2 }); assert.equal(r.body.config.decaySince, NOW + 5 * DAY); assert.equal(await L.at(6.9), 2120, '縮短寬限不可以一存檔就補扣'); assert.equal(await L.at(7), 2070);
    r = await save({ decayFloor: 1600 }); assert.equal(r.body.config.decaySince, NOW + 7 * DAY); await save({ decayEnabled: false }); assert.equal(await L.at(20), 2070);
    r = await save({ decayFloor: 1, decayGraceDays: 0, decayPerDay: 9999, boardIdleDays: -4 }); assert.deepEqual([r.body.config.decayFloor, r.body.config.decayGraceDays, r.body.config.decayPerDay, r.body.config.boardIdleDays], [1500, 1, 500, 0], '亂填要夾制');
    r = await L.call('p1@x.com', 'POST', '/api/admin/ranked/config', { config: { decayPerDay: 1 } }); assert.notEqual(r.code, 200, '玩家不能改');
  },
  /** 積分賽關著（或只開測試名單）的日子不算沒打：重新打開後照樣有完整的寬限天數，排行榜也不會一打開就空掉。解除保留同理（真的走管理員處置）。 */
  async closed(S) {
    const L = boot(S, seed({ boardIdleDays: 7 }, [pl(1, 2200), pl(2, 2100)])), save = async (config) => { const x = await L.call('admin@x.com', 'POST', '/api/admin/ranked/config', { config }); await L.sweep(); return x.body.config; };
    L.clock.now = NOW + DAY; await save({ enabled: false, testers: ['t@x.com'] }); assert.equal(await L.at(11), 2200, '只開測試名單 ⇒ 不扣'); const c = await save({ enabled: true, openSince: 1 }); assert.equal(c.openSince, NOW + 11 * DAY); assert.equal(L.p(1).rating, 2200, '一打開不可以補扣');
    const b = (await L.call(em(1), 'GET', '/api/ranked/leaderboard')).body; assert.deepEqual([b.rows.length, b.myRank], [2, 1], '排行榜不可以變空的'); assert.equal((await L.call(em(1), 'GET', '/api/ranked/status')).body.me.offBoard, undefined);
    assert.equal(await L.at(13.9), 2200); assert.equal(await L.at(14), 2170); assert.equal((await save({ openSince: 1 })).openSince, NOW + 11 * DAY, '沒有關過 ⇒ 不變'); L.clock.now = NOW + 18 * DAY + 61000; assert.equal((await L.call(em(1), 'GET', '/api/ranked/leaderboard')).body.rows.length, 0, '重新打開滿 7 天都沒打 ⇒ 照樣隱藏');
    for (const action of ['finish', 'release', 'revert']) {
      const plan = [1, 2].map((n) => ({ pid: 's1__' + em(n), fromVer: 3, set: { rating: n === 1 ? 2215 : 1490, rd: 70, vol: 0.06, games: 21, wins: 11, losses: 10, ver: 4, lastMatch: 'c1', lastPlayedAt: NOW, lastScoredAt: NOW }, prev: { rating: 2200, rd: 80, vol: 0.06, games: 20, wins: 10, losses: 10, peakTier: 5, peakRating: 2200 } }));
      const K = boot(S, seed({ boardIdleDays: 7 }, [pl(1, 2200, { holds: ['c1'] }), pl(2, 1500, { holds: ['c1'] })], { rankedMatches: [{ _id: 'c1', status: 'conflict', conflictAt: NOW, seasonId: 's1', a: em(1), b: em(2), winner: 0, scored: true, plan, before: [{ rating: 2200 }, { rating: 1500 }], after: [{ rating: 2215 }, { rating: 1490 }], appliedA: false, appliedB: false, createdAt: NOW }], rankedPairings: [PAIRING({ _id: 'c1', status: 'conflict' })] }));
      await K.at(10); assert.equal(K.p(1).ver, 3); const r = await K.api._rkResolveConflict(K.data.rankedMatches[0], action, await K.cfg(), K.clock.now, 'a'); assert.equal(r.ok, true, JSON.stringify(r)); const want = action === 'finish' ? 2215 : 2200; assert.deepEqual([K.p(1).rating, K.p(1).holds.length], [want, 0]); if (action === 'finish') assert.equal(K.p(1).rd, 70, '補算要用精確值');
      assert.equal(await K.at(12.9), want, action + '：解除後重新有三天'); assert.equal((await K.call(em(1), 'GET', '/api/ranked/leaderboard')).body.myRank, 1); assert.equal(await K.at(13), want - 30);
    }
  },
  /** 門檻以下閒置很久、之後被加分到門檻以上（錦標賽獎勵、管理員調分）⇒ 不可以馬上把累積天數一次扣光。 */
  async forgive(S) {
    const L = boot(S, seed({}, [pl(1, 1900)])); L.clock.now = NOW + 10 * DAY; const r = await L.call('admin@x.com', 'POST', '/api/admin/ranked/manage', { action: 'adjust', email: em(1), seasonId: 's1', rating: 2100, reason: 'x', ver: 3 }); assert.equal(r.code, 200, JSON.stringify(r.body));
    assert.equal(await L.at(10), 2100); assert.equal(await L.at(11), 2070);
    const W = boot(S, seed({ tournRewardEnabled: true, rewardSince: NOW - 9e9 }, [pl(1, 1900)], { rankedRewards: [{ _id: 'a|' + em(1), seasonId: 's1', email: em(1), eventName: 'e', place: 'champion', points: 150, status: 'pending', finishedAt: NOW + 10 * DAY }] }));
    assert.equal(await W.at(10), 2050, '獎勵 150 分要留得住'); assert.equal(await W.at(11), 2020);
    const V = boot(S, seed({ tournRewardEnabled: true, rewardSince: NOW - 9e9 }, [pl(1, 2200)], RW(5))); assert.equal(await V.at(6), 2085, '本來就在門檻以上 ⇒ 該扣的照扣，再加獎勵');
  },
  /** 不能打的人（禁賽、有結果待複核）那幾天不扣、解除後也不補扣；正在打、正在結算、結算到一半的先不動；定級中不扣。 */
  async skip(S) {
    const L = boot(S, seed({}, [pl(1, 2200, { holds: ['x'] }), pl(2, 2200), pl(3, 2200), pl(4, 2200, { games: 3 }), pl(5, 2200), pl(6, 2200)], { rankedBans: [{ _id: em(2), active: true }], rankedMatches: [{ _id: 'q', status: 'pending', seasonId: 's1', a: em(5), b: 'z@x.com' }] }));
    L.api._rkRoomsPut(PAIRING({ a: { email: em(3) }, b: { email: 'y@x.com' }, createdAt: NOW + 5 * DAY - 60000 })); await L.at(5); assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => L.p(n).rating), [2200, 2200, 2200, 2200, 2200, 2110]);
    L.p(1).holds = []; L.data.rankedBans = []; L.data.rankedMatches = []; L.api._rkRooms.clear(); L.p(1).idleFrom = NOW + 5 * DAY; await L.at(5.1); assert.deepEqual([1, 2, 3, 5].map((n) => L.p(n).rating), [2200, 2200, 2110, 2110]); assert.equal(L.p(1).ver, 3, '保留中一個字都不寫'); await L.at(6); assert.deepEqual([1, 2].map((n) => L.p(n).rating), [2200, 2170]); await L.at(7.9); assert.equal(L.p(1).rating, 2200, '解除保留後重新有三天'); await L.at(8); assert.equal(L.p(1).rating, 2170);
    const B = boot(S, seed({}, [pl(1, 2200)])); B.clock.now = NOW + 4 * DAY; let done; const job = B.api._rkWithPlayers([em(1)], () => new Promise((r) => { done = r; })); await B.sweep(); assert.equal(B.p(1).rating, 2200, '正在結算 ⇒ 不動'); done(); await job; await B.sweep(); assert.equal(B.p(1).rating, 2140);
    // 排隊中 ⇒ 配對用的分數跟著改
    const Q = boot(S, seed({}, [pl(1, 2200)])); Q.api._rqQueue.set('u1', { email: em(1), seasonId: 's1', rating: 2200 }); await Q.at(3); assert.equal(Q.api._rqQueue.get('u1').rating, 2170);
  },
  /** 負擔：最多每 5 分鐘一次、一次讀取；沒有人要扣 ⇒ 不讀配對與禁賽名單；開啟未滿寬限天數 ⇒ 零 DB；狀態頁不另外讀。 */
  async cost(S) {
    const L = boot(S, seed({}, [pl(1, 2200)])); await L.sweep(); const idle = await quiet(L, () => L.at(1)); assert.deepEqual(idle.filter((c) => c !== 'rankedConfig.findOne' && !c.startsWith('rankedSeasons')), ['rankedPlayers.find']);
    const N = boot(S, seed({ decaySince: NOW }, [pl(1, 2200)])); await N.sweep(); assert.deepEqual((await quiet(N, () => N.at(2))).filter((c) => c.startsWith('rankedPlayers')), []);
    const K = boot(S, seed({}, [pl(1, 2200)])); await K.call(em(1), 'GET', '/api/ranked/status'); await new Promise((r) => setTimeout(r, 20)); const n = K.calls.filter((c) => c === 'rankedPlayers.find').length; for (let i = 0; i < 5; i++) await K.call(em(1), 'GET', '/api/ranked/status'); await new Promise((r) => setTimeout(r, 20)); assert.equal(K.calls.filter((c) => c === 'rankedPlayers.find').length, n, '5 分鐘內不再掃');
    // 獎勵那一步出錯 ⇒ 扣分照做
    const E = boot(S, seed({ tournRewardEnabled: true, rewardSince: 1 }, [pl(1, 2200)]), { fault: (name) => { if (name === 'tournamentArchives') throw new Error('x'); } }); E.clock.now = NOW + 3 * DAY; await assert.rejects(() => E.sweep()); assert.equal(E.p(1).rating, 2170);
    // 扣分那一步出錯 ⇒ 獎勵照樣入帳
    let bad = true; const R = boot(S, seed({ tournRewardEnabled: true, rewardSince: 1 }, [pl(1, 1800)], RW(5)), { fault: (name, op, f) => { if (bad && name === 'rankedPlayers' && op === 'find' && f.rating) throw new Error('x'); } }); R.clock.now = NOW + 6 * DAY; await assert.rejects(() => R.sweep()); assert.equal(R.p(1).rating, 1805);
  },
  /** 排行榜隱藏；打一場就回來；季末用賽季結束的時刻算、扣分先做完，做不完就擋下。 */
  async board(S) {
    const L = boot(S, seed({ decayEnabled: false, boardIdleDays: 7 }, [pl(1, 2200), pl(2, 2100, { lastPlayedAt: NOW + 5 * DAY }), pl(3, 2000, { lastPlayedAt: NOW + 6 * DAY, lastScoredAt: NOW })])), top = async () => (await L.call(em(1), 'GET', '/api/ranked/leaderboard')).body;
    L.clock.now = NOW + 6.9 * DAY; let b = await top(); assert.deepEqual([b.rows.length, b.myRank, b.idleDays], [3, 1, 7]); L.clock.now = NOW + 7 * DAY; b = await top(); assert.deepEqual([b.rows.map((r) => r.rating), b.myRank], [[2100], null], '只打不計分的也算沒打'); assert.equal((await L.call(em(1), 'GET', '/api/ranked/status')).body.me.offBoard, true);
    await play(L, 0); L.clock.now += 61000; b = await top(); assert.equal(b.myRank, 1); assert.equal((await L.call(em(1), 'GET', '/api/ranked/status')).body.me.offBoard, undefined);
    const Z = boot(S, seed({ boardIdleDays: 0, decayEnabled: false }, [pl(1, 2200, { lastPlayedAt: NOW - 90 * DAY })])); assert.equal((await Z.call(em(1), 'GET', '/api/ranked/leaderboard')).body.myRank, 1, '0＝不隱藏');
    const E = boot(S, seed({ boardIdleDays: 7 }, [pl(1, 2200), pl(2, 2180, { lastPlayedAt: NOW + 4 * DAY }), pl(4, 1700, { lastPlayedAt: NOW - 3 * DAY })])); const s = { ...E.data.rankedSeasons[0], endAt: NOW + 5 * DAY, endedEarly: true }; E.data.rankedSeasons[0] = s; E.clock.now = NOW + 60 * DAY;
    const r = await E.api._rkSettleSeason(s, await E.cfg(), E.clock.now, 'a'); assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(E.data.rankedSeasons[0].standings.map((x) => [x.email, x.rating]), [[em(2), 2180], [em(1), 2110]], '算到賽季結束那一刻：扣三天、不是六十天');
    const X = boot(S, seed({}, [pl(1, 2200)], { rankedMatches: [{ _id: 'q', status: 'pending', seasonId: 's1', a: em(1), b: 'z' }] })); const sx = { ...X.data.rankedSeasons[0], endAt: NOW + 5 * DAY, endedEarly: true }; X.clock.now = NOW + 6 * DAY; const rx = await X.api._rkSettleSeason(sx, await X.cfg(), X.clock.now, 'a'); assert.equal(rx.ok, false); assert.match(rx.error, /還有太久沒打的扣分沒有做完/);
  },
  /** 狀態頁：門檻以上才有提醒；扣過的有累計；沒開就沒有。 */
  async status(S) {
    const L = boot(S, seed({}, [pl(1, 2200), pl(2, 1700)])), me = async (n) => (await L.call(em(n), 'GET', '/api/ranked/status')).body.me; assert.deepEqual((await me(1)).decay, { floor: 1950, days: 3, perDay: 30, pts: 0, nextAt: NOW + 3 * DAY }); assert.equal((await me(2)).decay, undefined);
    await L.at(4); assert.deepEqual([(await me(1)).decay.pts, (await me(1)).decay.nextAt], [60, NOW + 5 * DAY]); await L.at(30); assert.deepEqual([(await me(1)).decay.pts, (await me(1)).decay.nextAt], [250, null]);
    const O = boot(S, seed({ decayEnabled: false }, [pl(1, 2200)])); assert.equal((await O.call(em(1), 'GET', '/api/ranked/status')).body.me.decay, undefined);
  },
  /** 提醒文字。 */
  async text(view) {
    const m = {}; new Function('exports', transformSync(view.replace(/^import [^\n]+\n/gm, ''), { loader: 'ts', format: 'cjs' }).code.replace(/module\.exports = /, 'Object.assign(exports, ') .replace(/(Object\.assign\(exports, __toCommonJS\([^)]*\));/, '$1);'))(m); const f = m.rankedIdleText, d = (o) => ({ floor: 1950, days: 3, perDay: 30, pts: 0, nextAt: NOW + 2 * DAY, ...o });
    assert.equal(f(d(), NOW), '1950 分以上，連續 3 天沒打會每天扣 30 分'); assert.match(f(d({ nextAt: NOW + 3600000 }), NOW), /^\d+\/\d+ \d\d:\d\d 前沒打，會開始每天扣 30 分$/); assert.equal(f(d({ pts: 60 }), NOW), '太久沒打，已扣 60 分；打完一場計分的對局就不再扣'); assert.equal(f(d({ pts: 250, nextAt: null }), NOW), '太久沒打，已扣 250 分'); assert.deepEqual([f(null, NOW), f(undefined, NOW), f(d({ nextAt: null }), NOW)], ['', '', '']);
    for (const s of [f(d(), NOW), f(d({ pts: 1 }), NOW)]) assert.ok(!s.includes('你'));
  },
};
await t('A1 三天寬限、之後每天扣、最多扣到門檻；同一天不重扣、併成一筆紀錄、外框不動', () => C.days(SRC.srv));
await t('A2 打完計分的一場就重新起算；不計分的一場不算', () => C.reset(SRC.srv));
await t('A3 後台可調：開啟前不追溯、改門檻或天數重新起算、關掉就停、亂填會夾制', () => C.config(SRC.srv));
await t('A4 加分到門檻以上（錦標賽獎勵、管理員調分）⇒ 不會馬上被累積天數扣光', () => C.forgive(SRC.srv));
await t('A7 積分賽關著、只開測試名單、保留中的日子都不算；補算照樣精確', () => C.closed(SRC.srv));
await t('A5 禁賽、待複核不扣也不補扣；正在打、正在結算先不動；排隊中的分數跟著改', () => C.skip(SRC.srv));
await t('A6 負擔：不另開計時器、最多每 5 分鐘一次、沒開或沒人要扣就不多讀', () => C.cost(SRC.srv));
await t('B1 排行榜隱藏太久沒打的、打一場就回來；季末算到賽季結束那一刻', () => C.board(SRC.srv));
await t('B2 狀態頁的提醒資料', () => C.status(SRC.srv));
await t('C1 提醒文字', () => C.text(SRC.view));
await t('C2 後台有這五個設定、玩家頁有接上', () => {
  for (const k of ['decayFloor', 'decayGraceDays', 'decayPerDay', 'boardIdleDays']) assert.ok(new RegExp("\\['" + k + "','[^']+',\\d+,\\d+,1\\]").test(SRC.adm), k); assert.ok(SRC.adm.includes("['decayEnabled','啟用太久沒打會扣分")); assert.ok(SRC.adm.includes("['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']]"));
  assert.ok(SRC.rank.includes('rankedIdleText(me.decay, Date.now())') && SRC.rank.includes("me.offBoard ? '太久沒打，暫不列入'") && SRC.rank.includes('{#if board.idleDays}、{board.idleDays} 天沒打的{/if}不列入'));
});
await t('Y HEAD-FAIL：v6.764', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6765 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, F.srv), v = readBaseBlob(ROOT, BASE, F.view); assert.ok(b.ok && v.ok); for (const k of Object.keys(C)) await assert.rejects(async () => C[k](normEol(k === 'text' ? v.out : b.out)), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRC.srv.split(a).length - 1, 1, '錨點不唯一：' + name); try { await C[k](SRC.srv.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('少寬限一天', 'const from = Math.max(_rkScoredAt(cfg, p), Number(cfg.decaySince) || now), first = from + cfg.decayGraceDays * RK_DAY_MS;', 'const from = Math.max(_rkScoredAt(cfg, p), Number(cfg.decaySince) || now), first = from + (cfg.decayGraceDays - 1) * RK_DAY_MS;', 'days');
  await mut('扣穿門檻', 'to = Math.max(cfg.decayFloor, Math.round(', 'to = Math.max(0, Math.round(', 'days'); await mut('每次都重扣', '(d.n - d.done) * cfg.decayPerDay', 'd.n * cfg.decayPerDay', 'days'); await mut('每天多一筆紀錄', 'same = !!last && last.decayFrom === d.from;', 'same = false;', 'days');
  await mut('不計分也重新起算', "else if (!p.lastScoredAt && p.lastPlayedAt) set.lastScoredAt = p.lastPlayedAt;", '', 'reset'); await mut('不記計分時間', 'if (scored) set.lastScoredAt = nowMs; else if', 'if', 'reset');
  await mut('開啟就追溯', 'Math.max(_rkScoredAt(cfg, p), Number(cfg.decaySince) || now)', '_rkScoredAt(cfg, p)', 'config'); await mut('收前端的起算時刻', ', decaySince: cur.decaySince, openSince', ', openSince', 'config'); await mut('改天數不重新起算', ' || cfg.decayGraceDays !== cur.decayGraceDays)) cfg.decaySince', ')) cfg.decaySince', 'config'); await mut('改門檻不重新起算', ' || cfg.decayFloor !== cur.decayFloor ||', ' ||', 'config');
  await mut('管理員加分被扣光', '{ ..._rkDecayMark(cfg, cur, now), rating: to, ver: (curVer || 0) + 1, adjustments', '{ rating: to, ver: (curVer || 0) + 1, adjustments', 'forgive'); await mut('獎勵被扣光', '{ ..._rkDecayMark(cfg, cur, now), rating: to, ver: (curVer || 0) + 1, rewardTotal', '{ rating: to, ver: (curVer || 0) + 1, rewardTotal', 'forgive');
  await mut('禁賽也扣', '      if (!skip) {\n        to =', '      if (true) {\n        to =', 'skip');
  for (const k of ['skip', 'closed']) { try { await C[k](SRC.srv.replace('!cur || _rkOnHold(cur) || _rkIsPlacement', '!cur || _rkIsPlacement').replace('p.email && !_rkOnHold(p) && d.n', 'p.email && d.n')); alive.push('待複核也扣：' + k); } catch { /* 預期 */ } }
  await mut('解除保留不重新起算', '{ $max: { idleFrom: Number(m.resolvedAt) || nowMs } }', '{}', 'closed'); await mut('總開關重開不重新起算', 'if (cfg.enabled && !cur.enabled) cfg.openSince = Date.now();', '', 'closed'); await mut('收前端的開放時刻', ', openSince: cur.openSince });', ' });', 'closed'); await mut('只開測試名單也扣', 'cfg.decayEnabled === true && cfg.enabled === true;', 'cfg.decayEnabled === true && !_rkDisabled(cfg);', 'closed'); await mut('重開後排行榜變空', ' && !(cfg.openSince > cut) ? {', ' ? {', 'closed'); await mut('解除保留後不在榜上', ', { idleFrom: { $gt: cut } }] }', '] }', 'closed'); await mut('正在打也扣', 'if (!season) for (const v of _rkRooms.values())', 'if (false) for (const v of _rkRooms.values())', 'skip'); await mut('結算到一半也扣', 'const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n      if (!season)', 'const hold = new Set();\n      if (!season)', 'skip'); await mut('正在結算也扣', '!_rkRwHold.has(p.email) && !_rkBusyN.has(p.email)', '!_rkRwHold.has(p.email)', 'skip'); await mut('排隊分數不改', "if (to !== cur.rating) for (const e of _rqQueue.values())", 'if (false) for (const e of _rqQueue.values())', 'skip');
  await mut('未滿寬限照樣讀', 'if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;', '', 'cost'); await mut('沒人要扣照樣往下讀', "        if (!rows.length) return n;\n", '', 'cost'); await mut('扣分失敗就不入帳', 'if (season) throw e; err = e;', 'throw e;', 'cost'); await mut('先入帳再扣', '        try { await _rkDecaySweep(cfg, season); } catch (e) { if (season) throw e; err = e; }\n        if (!season && !err && _rkDcAt) return 0;   // ⭐v2.36 扣分還沒掃完一輪 ⇒ 先不入帳（還沒輪到的人領了獎勵，該扣的天數會被免掉）；下一次接著做\n        const n = await _rewards();\n', '        const n = await _rewards();\n        try { await _rkDecaySweep(cfg, season); } catch (e) { if (season) throw e; err = e; }\n', 'forgive'); await mut('每次開頁都掃', '|| now - _rkRwAt < 5 * 60 * 1000) return;', ') return;', 'cost');
  await mut('隱藏看不計分的', '[{ lastScoredAt: { $gt: cut } }, { lastScoredAt: { $exists: false }, lastPlayedAt: { $gt: cut } },', '[{ lastPlayedAt: { $gt: cut } },', 'board'); await mut('隱藏沒有作用', '..._rkBoardCond(cfg, at) };', '};', 'board'); await mut('季末用現在算隱藏', 'size, Infinity, 50, view.at)', 'size, Infinity, 50, nowMs)', 'board'); await mut('季末用現在算扣分', 'const now = view ? view.at : Math.min(real, Number(se.endAt) || real), cut', 'const now = real, cut', 'board'); await mut('季末沒扣完照樣結算', "else if (season) throw Object.assign(new Error('ranked decay left", "else if (false) throw Object.assign(new Error('ranked decay left", 'board');
  await mut('門檻以下也提醒', 'if (p.rating > cfg.decayFloor || d.pts > 0) out.decay', 'if (true) out.decay', 'status');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.765（積分賽太久沒打）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
