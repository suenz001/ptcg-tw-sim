#!/usr/bin/env node
// v6.746 守衛：錦標賽名次獎勵積分（站長 2026-12-22：網站賽四強、社群賽冠軍可獲得積分賽積分，admin 可調）
//   A 伺服器實跑（假 DB＋真程式碼；名次推導用錦標賽區塊真的 _detectCutPlacements）　B 設定與接線　C 頁面文字與版面　D HEAD-FAIL 與突變
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { block, makeDb, makeApp, NOW, CFG_OPEN, SEASON, P } from './lib/ranked-harness-v6698.mjs';
import { fnSrc, profHelpers, QUIET } from './lib/ranked-player-harness-v6743.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'c7dff73c27375187a71ab23c98cb24619796d93a';   // v6.745
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const SRC = rd('oracle-admin/server_admin_patch.js');
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ✅ ' + name); pass++; }
  catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 400)); fail++; }
}
const em = (n) => 'p' + n + '@x.com', uid = (n) => 'u' + n;
/** 載入 v190／v191 區塊；時間可控；名次推導從錦標賽區塊抽真的那一支。 */
function load(src, seed, opt = {}) {
  const c = { now: NOW }; const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } };
  const M = makeDb(seed, opt), { app, routes } = makeApp(), timers = [];
  if (!opt.noDetect) app.locals._detectCutPlacements = new Function('return ' + fnSrc(src, 'function _detectCutPlacements('))();
  let who = null;
  const exp = ['_rkGetConfig', '_rkRewardSweep', '_rkApplyResult', '_rkWithPlayers', '_rqQueue', '_rkStandingsRows', '_rkSettleSeason'];
  const api = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL', '__reg',
    (opt.regNicks ? "const _frRegIndexReady = async () => __reg.ready; const _frLatestNicks = async (l) => { __reg.calls.push(l); if (__reg.boom) throw new Error('db'); return new Map(l.filter((e) => __reg.nicks[e]).map((e) => [e, __reg.nicks[e]])); };\n" : '') + profHelpers(src) + flowSrc(src) + "function _cmNick(s) { return String(s || '玩家'); }\n" + block(src, 'v190-ranked', 15000) + block(src, 'v191-ranked-queue', 8000)
    + '\nreturn {' + exp.map((n) => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(',') + '};')(
    app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', (f, ms) => { timers.push(ms); return 0; }, setTimeout, () => null, new Map(), new Map(), QUIET, D, 'playerProfiles', opt.regNicks);
  const call = async (email, method, path, body = {}) => {
    who = { uid: 'x', email, verified: true, emailVerified: true };
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; }, set() { return this; } };
    await routes[method + ' ' + path]({ body, query: {}, headers: { authorization: 'Bearer x' } }, res); return res;
  };
  return { ...M, api, call, clock: c, timers, sweep: async () => api._rkRewardSweep(await api._rkGetConfig()) };
}
const CFG = (over = {}) => ({ ...CFG_OPEN, config: { ...CFG_OPEN.config, tournRewardEnabled: true, rewardSince: NOW - 3600000, ...over } });
/** 8 人單淘汰：1 冠軍、2 亞軍、3／4 四強（1-8,2-7,3-6,4-5 → 1-4,2-3 → 1-2）。 */
function arch(id, over = {}, offset = 0) {
  const u = (n) => uid(n + offset), mt = (round, idx, a, b, w) => ({ round, idx, p1uid: u(a), p2uid: u(b), winnerUid: u(w), status: 'done', bye: false, noShow: false, doubleNoShow: false, gameStartedAt: NOW - 3600000 });
  return { _id: 'arch_' + id, eventId: id, eventName: '週賽' + id, startedAt: NOW - 7200000, finishedAt: NOW - 60000, championUid: u(1), communityEvent: false, format: 'swiss',
    players: Array.from({ length: 8 }, (_, i) => ({ uid: u(i + 1), email: em(i + 1 + offset), name: 'n' })),
    matches: [mt(1, 0, 1, 8, 1), mt(1, 1, 2, 7, 2), mt(1, 2, 3, 6, 3), mt(1, 3, 4, 5, 4), mt(2, 0, 1, 4, 1), mt(2, 1, 2, 3, 2), mt(3, 0, 1, 2, 1)], ...over };
}
const players = (n, extra = {}) => Array.from({ length: n }, (_, i) => P(i + 1, 1500, { games: 10, peakTier: 1, ...extra }));
const seed = (a, cfg = {}, pl = players(8)) => ({ rankedConfig: [CFG(cfg)], rankedSeasons: [{ ...SEASON, framesRvDone: true }], rankedPlayers: pl, tournamentArchives: a });
const rating = (L, n) => L.data.rankedPlayers.find((p) => p.email === em(n))?.rating;

const A = {};
A.site = async (S) => {
  const L = load(S, seed([arch('e1')])); await L.sweep();
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => rating(L, n)), [1560, 1540, 1520, 1520, 1500], '網站賽 冠 60／亞 40／四強各 20，八強沒有');
  const p = L.data.rankedPlayers[0]; assert.equal(p.ver, 4); assert.equal(p.adjustments[0].reason, '錦標賽獎勵：週賽e1 冠軍'); assert.equal(p.adjustments[0].from, 1500);
};
A.comm = async (S) => {
  const L = load(S, seed([arch('c1', { communityEvent: true })])); await L.sweep();
  assert.deepEqual([1, 2, 3].map((n) => rating(L, n)), [1520, 1500, 1500], '社群賽預設只有冠軍 20');
  const L2 = load(S, seed([arch('c1', { communityEvent: true })], { rewardCommRunnerUp: 7, rewardCommTop4: 3 })); await L2.sweep();
  assert.deepEqual([1, 2, 3, 4].map((n) => rating(L2, n)), [1520, 1507, 1503, 1503], 'admin 可以開社群賽亞軍、四強');
};
A.once = async (S) => {
  const L = load(S, seed([arch('e1')])); await L.sweep(); await L.sweep(); await L.sweep(); assert.equal(rating(L, 1), 1560, '重複掃描不可重複發');
  const L2 = load(S, structuredClone(L.data)); await L2.sweep(); assert.equal(rating(L2, 1), 1560, '伺服器重啟也不可重發');
  L2.data.rankedConfig[0].config.rewardSiteTop4 = 99; const L3 = load(S, structuredClone(L2.data)); await L3.sweep(); assert.equal(rating(L3, 3), 1520, '改了分數不回頭重算已處理的賽事');
  const Z = load(S, seed([arch('e1')], { rewardSiteTop4: 0 })); await Z.sweep(); Z.data.rankedConfig[0].config.rewardSiteTop4 = 30;
  const Z2 = load(S, structuredClone(Z.data)); await Z2.sweep(); assert.equal(rating(Z2, 3), 1500, '處理當時是 0 分的名次，事後調高也不補發');
};
A.crash = async (S) => {
  let boom = true;
  const L = load(S, seed([arch('e1')]), { fault: async (n, op, f, ph, up) => { if (boom && n === 'rankedRewards' && op === 'updateOne' && ph === 'before' && up?.$set?.status === 'applied') { boom = false; throw new Error('crash'); } } });
  await assert.rejects(L.sweep()); assert.equal(rating(L, 1), 1560, '前置：分數加了、獎勵單還沒改');
  await L.sweep(); assert.equal(rating(L, 1), 1560, '中斷後續跑不可再加一次');
  boom = true; const C = load(S, seed([arch('e1')], { rewardSeasonCap: 30 }), { fault: async (n, op, f, ph, up) => { if (boom && n === 'rankedRewards' && op === 'updateOne' && ph === 'before' && up?.$set?.status === 'applied') { boom = false; throw new Error('crash'); } } });
  await assert.rejects(C.sweep()); await C.sweep(); assert.equal(C.data.rankedRewards.find((r) => r.email === em(1)).applied, 30, '續跑時補上實際入帳的分數（受上限截斷）');
  assert.equal(rating(L, 2), 1540, '其他人要補發');
};
A.placing = async (S) => {
  const pl = players(8); pl[0].games = 2; pl.splice(1, 1);   // 冠軍定級中；亞軍還沒打過積分賽
  const L = load(S, seed([arch('e1')], {}, pl)); await L.sweep();
  assert.equal(rating(L, 1), 1500); assert.equal(L.data.rankedRewards.find((r) => r.email === em(1)).status, 'pending');
  const h = await L.call(em(1), 'GET', '/api/ranked/history'); assert.equal(h.body.rewards[0].status, 'pending'); assert.equal(h.body.rewards[0].points, 60); assert.ok(!JSON.stringify(h.body).includes('@'), '不可帶出 email');
  L.data.rankedPlayers[0].games = 5; L.data.rankedPlayers.push(P(2, 1510, { games: 5 })); await L.sweep();
  assert.equal(rating(L, 1), 1560, '完成定級後入帳'); assert.equal(rating(L, 2), 1550);
};
A.cap = async (S) => {
  const L = load(S, seed([arch('e1'), arch('e2')], { rewardSeasonCap: 100 })); await L.sweep();
  assert.equal(rating(L, 1), 1600, '60＋40（上限 100）'); assert.equal(L.data.rankedPlayers[0].rewardTotal, 100);
  L.data.tournamentArchives.push(arch('e3')); await L.sweep(); assert.equal(rating(L, 1), 1600); assert.ok(L.data.rankedRewards.some((r) => r.email === em(1) && r.skip === 'cap'));
};
A.gate = async (S) => {
  const small = (over) => { const a = arch('m', over); a.matches = a.matches.map((m) => (m.round === 1 && m.idx === 3 ? { ...m, noShow: true } : m)); return a; };
  let L = load(S, seed([small()])); await L.sweep(); assert.equal(rating(L, 1), 1500, '只有 7 人真的上場（u5 沒進場）⇒ 不發');
  L = load(S, seed([small()], { rewardMinPlayersSite: 7 })); await L.sweep(); assert.equal(rating(L, 1), 1560);
  L = load(S, seed([arch('old', { finishedAt: NOW - 2 * 3600000 })])); await L.sweep(); assert.equal(rating(L, 1), 1500, '功能開啟之前結束的不補發');
  L = load(S, seed([arch('e')], { rewardSince: 0 })); L.data.rankedSeasons[0].startAt = NOW - 1000; await L.sweep(); assert.equal(rating(L, 1), 1500, '本季開始前結束的不發');
  L = load(S, { ...seed([arch('e')]), rankedBans: [{ _id: em(1), active: true }] }); await L.sweep(); assert.equal(rating(L, 1), 1500, '禁賽中不發'); assert.equal(rating(L, 2), 1540);
  L = load(S, seed([arch('sw', { matches: arch('x').matches.filter((m) => m.round < 3) })])); await L.sweep(); assert.deepEqual([rating(L, 1), rating(L, 2)], [1560, 1500], '賽程推不出名次（最後一輪不只一場）⇒ 只發冠軍');
  const odd = arch('odd'); odd.matches = odd.matches.map((m) => (m.round === 2 && m.idx === 1 ? { ...m, p2uid: null, bye: true } : m));
  L = load(S, seed([odd])); await L.sweep(); assert.deepEqual([1, 2, 3, 4].map((n) => rating(L, n)), [1560, 1540, 1500, 1500], '瑞士制四強湊不滿 4 人 ⇒ 只發冠軍、亞軍');
  L = load(S, seed([{ ...odd, format: 'single-elim' }])); await L.sweep(); assert.deepEqual([1, 2, 3, 4].map((n) => rating(L, n)), [1560, 1540, 1500, 1520], '單淘汰 9～12 人：準決賽是一場＋一個輪空 ⇒ 四強那一位也要發');
  const drop = arch('dr'); drop.matches = drop.matches.map((m) => (m.round === 1 && m.idx === 3 ? { ...m, dropForfeit: true, gameStartedAt: null } : m));
  L = load(S, seed([drop])); await L.sweep(); assert.equal(rating(L, 1), 1500, '還沒開打就棄賽的不算上場（7 人）⇒ 不發');
  L = load(S, seed([arch('fc', { championUid: uid(5) })])); await L.sweep(); assert.deepEqual([1, 2, 3, 5].map((n) => rating(L, n)), [1500, 1500, 1500, 1560], '管理員指定的冠軍不在決賽兩人裡 ⇒ 只發冠軍');
  const old = () => arch('down', { startedAt: NOW - 5 * 86400000, finishedAt: NOW - 4 * 86400000 });
  L = load(S, seed([old()], { rewardSince: 1 })); L.data.rankedSeasons[0].startAt = NOW - 30 * 86400000; await L.sweep(); assert.equal(rating(L, 1), 1560, '停機好幾天，重啟後第一次掃描要補上');
  L = load(S, seed([arch('e')]), { noDetect: true }); await L.sweep(); assert.deepEqual([rating(L, 1), rating(L, 2)], [1560, 1500]);
};
A.off = async (S) => {
  const L = load(S, seed([arch('e1')], { tournRewardEnabled: false })); const n0 = L.calls.length + 1; await L.sweep();
  assert.ok(L.calls.length <= n0, '沒開 ⇒ 除了讀設定之外零 DB：' + L.calls.join()); assert.equal(rating(L, 1), 1500);
  await L.call(em(1), 'GET', '/api/ranked/status'); assert.deepEqual(L.timers, [], '沒開 ⇒ 零計時器');
  const K = load(S, seed([])); assert.deepEqual(K.timers, [], '伺服器啟動時不排計時器');
  const scans = () => K.calls.filter((c) => c === 'tournamentArchives.find').length, read = async (p) => { await K.call(em(1), 'GET', '/api/ranked/' + p); await new Promise((x) => setTimeout(x, 20)); };
  assert.equal(scans(), 0); await read('status'); assert.equal(scans(), 1, '開著 ⇒ 讀狀態頁順便在背景掃一次'); await read('status'); await read('leaderboard'); assert.equal(scans(), 1, '5 分鐘內不重複掃');
  K.clock.now += 5 * 60000; await read('leaderboard'); assert.equal(scans(), 2, '滿 5 分鐘 ⇒ 再掃'); assert.deepEqual(K.timers, [], '不另開全站計時器');
};
A.idle = async (S) => {
  const L = load(S, seed([arch('e1')])); await L.sweep(); const n = L.calls.length; await L.sweep();
  const q = L.calls.slice(n).filter((c) => !c.endsWith('createIndex')); assert.ok(q.length <= 3, '沒有新賽事時每次掃描 ≤3 次查詢：' + q.join());
  L.data.tournamentArchives.push(arch('far', { startedAt: NOW - 5 * 86400000 })); await L.sweep(); assert.ok(!L.data.rankedRewards.some((x) => x._id === 'ev|arch_far'), '第一次之後平常只看 3 天，不每次讀 14 天的歸檔');
  L.clock.now += 6 * 86400000; L.data.tournamentArchives.push(arch('gap', { startedAt: NOW + 86400000, finishedAt: NOW + 90000000 }, 4)); const r0 = rating(L, 5); await L.sweep(); assert.equal(Math.round(rating(L, 5) - r0), 60, '好幾天沒人開頁，恢復後要補上');
};
A.waiting = async (S) => {
  // 600 位只打錦標賽、沒定級的人在等：不可逐張重查，也不可擋住後面可以入帳的人
  const w = Array.from({ length: 600 }, (_, i) => ({ _id: 'w' + i, seasonId: 's1', email: 'w' + i + '@x.com', eventName: 'x', place: 'champion', points: 60, status: 'pending', finishedAt: 1, createdAt: 1 }));
  const L = load(S, { ...seed([arch('e1')]), rankedRewards: w }); await L.sweep(); assert.equal(rating(L, 1), 1560, '後面的人要入得了帳');
  const n = L.calls.length; await L.sweep(); const q = L.calls.slice(n).filter((c) => !c.endsWith('createIndex')); assert.ok(q.length <= 5, '等待中的人再多，查詢數也不隨人數增加：' + q.length);
};
A.others = async (S) => {
  // 無關的玩家結算不必等整批入帳
  let go, at; const g = new Promise((x) => { go = x; }), r = new Promise((x) => { at = x; }); let once = true;
  const L = load(S, seed([arch('e1')], {}, [...players(8), P(20, 1500), P(21, 1500)]), { fault: async (n, op, f, ph, up) => { if (once && n === 'rankedPlayers' && op === 'updateOne' && ph === 'before' && up?.$set?.rewardTotal) { once = false; at(); await g; } } });
  const sw = L.sweep(); await r; let done = false; const st = L.api._rkWithPlayers([em(20), em(21)], async () => { done = true; }); await new Promise((x) => setTimeout(x, 20));
  assert.ok(done, '別人在入帳 ⇒ 這兩位照常結算'); go(); await sw; await st;
};
A.broken = async (S) => {
  // 入帳迴圈途中，某場結算寫好計畫就出錯 ⇒ 那位這一輪不入帳（未續完名單是迴圈開始前讀的，看不到）
  let once = true, L;
  L = load(S, seed([arch('e1')]), { fault: async (n, op, f, ph, up) => { if (once && n === 'rankedPlayers' && op === 'updateOne' && ph === 'before' && up?.$set?.rewardTotal && f._id.includes(em(1))) { once = false; await L.api._rkWithPlayers([em(2), em(9)], async () => { L.data.rankedMatches = [{ _id: 'm', seasonId: 's1', a: em(2), b: em(9), status: 'pending' }]; throw new Error('db'); }).catch(() => {}); } } });
  await L.sweep(); assert.equal(rating(L, 2), 1500, '計畫寫了還沒套用 ⇒ 不可插隊'); L.data.rankedMatches[0].status = 'scored'; await L.sweep(); assert.equal(rating(L, 2), 1540, '續完之後補入帳');
};
const PAIR = { _id: 'pq', seasonId: 's1', roomCode: 'R1', a: { email: em(1) }, b: { email: em(2) } };
A.race = async (S) => {
  // 結算剛算好計畫、還沒套用時，掃描進來 ⇒ 不可插隊（插隊會讓那場變成衝突）
  let go, at; const gate = new Promise((r) => { go = r; }), reached = new Promise((r) => { at = r; }); let once = true;
  const L = load(S, seed([arch('e1')]), { fault: async (n, op, f, ph) => { if (once && n === 'rankedMatches' && op === 'insertOne' && ph === 'before') { once = false; at(); await gate; } } });
  const cfg = await L.api._rkGetConfig(), run = L.api._rkWithPlayers || ((_e, f) => f());
  const settle = run([em(1), em(2)], () => L.api._rkApplyResult(PAIR, 0, { gameId: 'g' }, cfg, NOW)); await reached;
  await L.sweep(); assert.equal(rating(L, 1), 1500, '結算中的玩家先不入帳'); assert.equal(rating(L, 3), 1520, '其他人照常');
  go(); await settle; assert.equal(L.data.rankedMatches[0].status, 'scored', '那一場要正常計分，不可變成衝突');
  const r = rating(L, 1); await L.sweep(); assert.equal(Math.round((rating(L, 1) - r) * 100) / 100, 60, '下一次掃描補入帳');
  // 反方向：入帳到一半，結算要等
  let go2, at2; const g2 = new Promise((x) => { go2 = x; }), r2 = new Promise((x) => { at2 = x; }); let o2 = true;
  const K = load(S, seed([arch('e1')]), { fault: async (n, op, f, ph, up) => { if (o2 && n === 'rankedPlayers' && op === 'updateOne' && ph === 'before' && up?.$set?.rewardTotal) { o2 = false; at2(); await g2; } } });
  const c2 = await K.api._rkGetConfig(), sw = K.sweep(); await r2;
  const st = K.api._rkWithPlayers([em(1), em(2)], () => K.api._rkApplyResult(PAIR, 0, { gameId: 'g' }, c2, NOW)); await new Promise((x) => setTimeout(x, 20));
  assert.equal((K.data.rankedMatches || []).length, 0, '入帳中 ⇒ 結算等它寫完才讀分數'); go2(); await sw; await st; assert.equal(K.data.rankedMatches[0].status, 'scored');
};
A.resume = async (S) => {
  const L = load(S, { ...seed([arch('e1')]), rankedMatches: [{ _id: 'm', seasonId: 's1', a: em(1), b: em(9), status: 'pending' }] }); await L.sweep();
  assert.equal(rating(L, 1), 1500, '重啟後還沒續完的結算 ⇒ 先不入帳'); assert.equal(rating(L, 2), 1540);
};
A.peak = async (S) => {
  const pl = players(8); pl[0].rating = 1600; pl[0].peakRating = 1600; const L = load(S, seed([arch('e1')], {}, pl)); await L.sweep();
  assert.equal(L.data.rankedPlayers[0].peakTier, 2, '加分後升到黃金 ⇒ 最高階級跟著更新'); assert.equal(L.data.rankedPlayers[0].peakRating, 1660);
};
A.cfg = async (S) => {
  const L = load(S, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON] });
  const save = async (config) => (await L.call('admin@x.com', 'POST', '/api/admin/ranked/config', { config })).body.config;
  let c = await save({}); assert.equal(c.tournRewardEnabled, false, '預設關'); assert.deepEqual([c.rewardSiteChampion, c.rewardSiteRunnerUp, c.rewardSiteTop4, c.rewardCommChampion, c.rewardCommRunnerUp, c.rewardCommTop4, c.rewardMinPlayersSite, c.rewardMinPlayersComm, c.rewardSeasonCap], [60, 40, 20, 20, 0, 0, 8, 8, 200]);
  c = await save({ tournRewardEnabled: true, rewardSince: 5 }); assert.equal(c.rewardSince, NOW, '開啟時刻由伺服器記，不收表單的值');
  L.clock.now += 1000; c = await save({ rewardSiteChampion: 9999, rewardSince: 7 }); assert.equal(c.rewardSince, NOW, '開著時改別的設定不動開啟時刻'); assert.equal(c.rewardSiteChampion, 500);
  await save({ tournRewardEnabled: false }); L.clock.now += 1000; c = await save({ tournRewardEnabled: true }); assert.equal(c.rewardSince, NOW + 2000, '關了再開 ⇒ 重新起算');
  const s = await L.call(em(1), 'GET', '/api/ranked/status'); assert.deepEqual(s.body.reward, { site: [500, 40, 20], comm: [20, 0, 0], minSite: 8, minComm: 8, cap: 200 });
};
A.settle = async (S) => {
  const L = load(S, seed([arch('e1')])); L.data.rankedSeasons[0] = { ...SEASON, endAt: NOW - 1000, endedEarly: true };
  const r = await L.api._rkSettleSeason(L.data.rankedSeasons[0], await L.api._rkGetConfig(), NOW, 'admin'); assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(L.data.rankedSeasons[0].standings[0].rating, 1560, '結算前先把本季的獎勵入帳');
  const ended = { ...SEASON, endAt: NOW - 1000 }, go = (K) => K.api._rkGetConfig().then((c) => K.api._rkSettleSeason(K.data.rankedSeasons[0], c, NOW, 'admin'));
  const I = load(S, seed([arch('e1')]), { indexGate: Promise.reject(new Error('idx')) }); I.data.rankedSeasons[0] = { ...ended }; assert.equal((await go(I)).ok, false, '索引沒好 ⇒ 結算要擋下，不可默默漏掉獎勵');
  const pend = (e) => ({ _id: 'x|' + e, seasonId: 's1', email: e, eventName: '週賽', place: 'champion', points: 60, status: 'pending', finishedAt: 1 });
  const O = load(S, { ...seed([], { tournRewardEnabled: false }), rankedRewards: [pend(em(1)), pend(em(77))] }); O.data.rankedSeasons[0] = { ...ended }; assert.equal((await go(O)).ok, true);
  assert.equal(rating(O, 1), 1560, '開關關了，已開出的獎勵單照樣入帳'); assert.equal(O.data.rankedRewards[1].skip, 'season-ended', '沒打過積分賽的人：單子就此結束');
  const F = load(S, seed([arch('late', { startedAt: NOW - 22 * 86400000, finishedAt: NOW - 21 * 86400000 })], { rewardSince: 1 })); F.data.rankedSeasons[0] = { ...SEASON, startAt: NOW - 60 * 86400000, endAt: NOW - 20 * 86400000 }; assert.equal((await go(F)).ok, true); assert.equal(rating(F, 1), 1560, '結束 20 天後才結算也掃得到');
};
A.nick = async (S) => {
  const reg = { ready: false, calls: [], nicks: { [em(2)]: '報名名', [em(3)]: '不該用到', [em(4)]: '不該用到' } };
  const pl = players(5); pl[3].nick = '配對名'; const at = NOW - 1000;
  const L = load(S, { ...seed([], {}, pl), playerProfiles: [{ _id: em(2), nick: '', profileKey: 'k2' }, { _id: em(3), nick: '名片名', profileKey: 'k3' }],
    rankedMatches: [{ _id: 'm1', seasonId: 's1', a: em(1), b: em(2), createdAt: at, winner: 0, scored: true, status: 'scored' }], rankedPairings: [{ _id: 'm1', createdAt: at, a: { email: em(1) }, b: { email: em(2) } }] }, { regNicks: reg });
  const names = async () => { const b = (await L.call(em(1), 'GET', '/api/ranked/leaderboard')).body; assert.ok(!JSON.stringify(b).includes('@')); return Object.fromEntries(b.rows.map((x) => [x.profileKey || x.nick, x.nick])); };
  assert.equal((await names()).k2, '玩家', '索引沒好 ⇒ 先照舊'); assert.equal(reg.calls.length, 0);
  reg.ready = true; reg.boom = true; L.clock.now += 61000; assert.equal((await names()).k2, '玩家', '查詢失敗 ⇒ 頁面照常'); reg.boom = false; reg.calls.length = 0;
  L.clock.now += 61000; const n = await names(); assert.equal(n.k2, '報名名', '名片與積分賽都沒有暱稱 ⇒ 用最後一次報名的'); assert.equal(n.k3, '名片名'); assert.equal(n['配對名'], '配對名', '有積分賽暱稱的照用');
  assert.deepEqual(reg.calls, [[em(1), em(2), em(5)]], '只查缺名字的人、一發批次');
  L.clock.now += 61000; await names(); assert.equal(reg.calls.length, 1, '1 小時內不重查（查無的也算）'); L.clock.now += 3600000; await names(); assert.equal(reg.calls.length, 2);
  const h = await L.call(em(1), 'GET', '/api/ranked/history'); assert.equal(h.body.rows[0].oppNick, '報名名', '最近對戰也一樣');
};
const PEND = (e) => ({ _id: 'x|' + e, seasonId: 's1', email: e, eventName: '週賽', place: 'champion', points: 60, status: 'pending', finishedAt: 1 });
const settleOf = (L) => L.api._rkGetConfig().then((c) => L.api._rkSettleSeason(L.data.rankedSeasons[0], c, NOW, 'admin'));
const ENDED = { ...SEASON, endAt: NOW - 1000 };
A.guard = async (S) => {
  // 讀完分數、寫入之前，管理員調了分 ⇒ 不可蓋掉
  let once = true; const L = load(S, { ...seed([]), rankedRewards: [PEND(em(1))] }, { fault: async (n, op, f, ph, up) => { if (once && n === 'rankedPlayers' && op === 'updateOne' && ph === 'before' && up?.$set?.rewardTotal) { once = false; const p = L.data.rankedPlayers[0]; p.rating = 1400; p.ver++; } } });
  await L.sweep(); assert.equal(rating(L, 1), 1400, '版本變了 ⇒ 這次不寫'); await L.sweep(); assert.equal(rating(L, 1), 1460, '下一次用新的分數加');
  const H = load(S, { ...seed([]), rankedRewards: [PEND(em(1))] }); H.data.rankedPlayers[0].holds = ['m9']; await H.sweep(); assert.equal(rating(H, 1), 1500, '有場次待複核 ⇒ 先不入帳');
  const Q = load(S, { ...seed([]), rankedRewards: [PEND(em(1))] }); Q.api._rqQueue.set('q', { email: em(1), seasonId: 's1', rating: 1500 }); await Q.sweep(); assert.equal(Q.api._rqQueue.get('q').rating, 1560, '正在排隊 ⇒ 配對用的分數跟著更新');
};
A.strict = async (S) => {
  const m = (sid) => ({ _id: 'mm', seasonId: sid, a: em(1), b: em(9), status: 'pending' });
  const L = load(S, { ...seed([]), rankedRewards: [PEND(em(1))], rankedMatches: [m('s1')] }); L.data.rankedSeasons[0] = { ...ENDED }; const r = await settleOf(L);
  assert.equal(r.ok, false, '可以入帳卻沒入成 ⇒ 擋下結算'); assert.ok(r.error.includes('mm'), '要說是哪一場：' + r.error); assert.ok(!r.error.includes('@'));
  const D = load(S, { ...seed([]), rankedRewards: [PEND(em(1))] }, { fault: async (n, op) => { if (n === 'rankedRewards' && op === 'find') throw new Error('E11000 dup key x|' + em(1)); } }); D.data.rankedSeasons[0] = { ...ENDED }; const d = await settleOf(D);
  assert.equal(d.ok, false); assert.ok(d.error.includes('資料庫錯誤') && !d.error.includes('@'), '資料庫原始訊息不可回給頁面：' + d.error);
  const O = load(S, { ...seed([]), rankedRewards: [PEND(em(1))], rankedMatches: [m('s0')] }); O.data.rankedSeasons[0] = { ...ENDED }; assert.equal((await settleOf(O)).ok, true, '別季殘留的比賽不影響本季'); assert.equal(rating(O, 1), 1560);
};
A.midrun = async (S) => {
  // 一般掃描進行到一半按結算：要等它跑完再用結算模式跑一次（不可把一般模式的結果當成已入帳）
  let go, at; const g = new Promise((x) => { go = x; }), r = new Promise((x) => { at = x; }); let once = true;
  const L = load(S, seed([arch('e1')]), { fault: async (n, op, f, ph) => { if (once && n === 'tournamentArchives' && op === 'find') { once = false; at(); await g; throw new Error('db'); } } });
  const sw = L.sweep().catch(() => {}); await r; L.data.rankedSeasons[0] = { ...ENDED }; L.data.tournamentArchives[0].finishedAt = NOW - 60000; const st = settleOf(L); await new Promise((x) => setTimeout(x, 20)); go(); await sw;
  const rs = await st; assert.equal(rs.ok, true, '前一輪失敗不影響結算自己跑：' + rs.error); assert.equal(rating(L, 1), 1560);
};
A.holdOrder = async (S) => {
  // 讀「未續完名單」的期間才有結算出錯 ⇒ 名單看不到，要靠記憶體名單擋
  let once = true; const L = load(S, { ...seed([]), rankedRewards: [PEND(em(1))] }, { fault: async (n, op, f) => { if (once && n === 'rankedMatches' && op === 'find') { once = false; await L.api._rkWithPlayers([em(1), em(9)], async () => { throw new Error('db'); }).catch(() => {}); } } });
  await L.sweep(); assert.equal(rating(L, 1), 1500); await L.sweep(); assert.equal(rating(L, 1), 1560, '下一輪重讀名單後就放行');
};
const NAMES = { site: '網站賽四強加分、寫進調分紀錄', comm: '社群賽預設只有冠軍，其他名次可開', once: '不重複發：重複掃描、重啟、改分數', crash: '入帳中途當機：不重加、會補完', placing: '定級中先記著，完成後入帳；玩家看得到',
  cap: '每人每季上限', gate: '人數不足、開啟前結束、季前結束、禁賽、名次推不出來', off: '沒開 ⇒ 零 DB', idle: '沒有新賽事時每 5 分鐘 ≤3 次小查詢', race: '與對局結算互斥：不造成衝突、不漏發', resume: '重啟後未續完的結算 ⇒ 先不入帳',
  peak: '最高階級更新', cfg: '設定：預設值、夾制、開啟時刻', settle: '季末結算前先入帳：索引失敗擋下、關了開關也入帳、晚結算也掃得到', waiting: '等待中的人很多：查詢數不增加、不擋別人', others: '無關玩家的結算不必等', broken: '結算中途出錯的玩家先不入帳', guard: '版本條件、待複核、排隊分數', strict: '結算模式：沒入成就擋下並說明，別季殘留不影響', midrun: '掃描到一半按結算', holdOrder: '讀名單期間出錯也擋得住', nick: '排行榜與最近對戰：沒有名字的人補上最後一次報名的暱稱' };
console.log('A 伺服器（server v2.18）');
for (const [k, n] of Object.entries(NAMES)) await t('A ' + n, () => A[k](SRC));

console.log('B 接線');
await t('B1 錦標賽區塊沒有動：獎勵程式全在第一個 /api/tournament 路由之前', () => { const i = SRC.indexOf("app.get('/api/tournament"); assert.ok(SRC.indexOf('// <<< v218-tourn-reward') < i && SRC.lastIndexOf('_rkReward') < i); });
await t('B2 admin 設定頁：開關與 9 個參數', () => { const a = rd('oracle-admin/admin.html'); for (const k of ['tournRewardEnabled', 'rewardSiteChampion', 'rewardSiteRunnerUp', 'rewardSiteTop4', 'rewardCommChampion', 'rewardCommRunnerUp', 'rewardCommTop4', 'rewardMinPlayersSite', 'rewardMinPlayersComm', 'rewardSeasonCap']) assert.ok(a.includes("['" + k + "',"), k); });
await t('B5 積分賽頁「開始配對」帶 ranked=1（大廳靠它才顯示積分賽）；進來自動展開一次，沒開放不展開、沒登入照樣展開', () => {
  assert.ok(rd('src/lib/casual-match/match-hub-live.ts').includes("const url = base + '/game?mode=online&' + (h.kind === 'casual' ? 'match=1' : 'ranked=1');"), '少了 ranked=1 ⇒ 對戰頁不會接手積分賽配對');   // ⭐v6.747（Rule 40）：配對移到積分賽頁，成功後才換頁；v6.755 換頁由全站共用的配對管理員做
  const G = rd('src/routes/game/+page.svelte'), a = G.indexOf('  let rkAutoOpened = false;'), b = G.indexOf('\n  });\n', a), body = G.slice(G.indexOf('$effect(() => {', a) + 15, b);
  const run = (S, src = body) => { const o = { opened: false, form: 'casual', done: S.done || false };
    new Function('S', 'o', `let rkAutoOpened=o.done, cmFormKind='casual', cmOpen=!!S.open0, cmError='', cmFirstPref=''; const {rkEntryUrl, mode, authInitializing, isAnonymous, rkStatus, cmActive, cmDeckId} = S; const untrack=(f)=>f(), _readLastFirstPref=()=>'random'; (() => {${src}})(); o.opened=cmOpen; o.form=cmFormKind; o.done=rkAutoOpened;`)(S, o); return o; };
  const ok = { rkEntryUrl: true, mode: 'online', authInitializing: false, isAnonymous: false, rkStatus: { visible: true, season: {}, open: true }, cmActive: false };
  assert.deepEqual(run(ok), { opened: true, form: 'ranked', done: true });
  assert.equal(run({ ...ok, rkEntryUrl: false }).opened, false, '一般大廳不展開'); assert.equal(run({ ...ok, done: true }).opened, false, '玩家收合後不可再彈開');
  assert.deepEqual(run({ ...ok, rkStatus: null }), { opened: false, form: 'casual', done: false }, '狀態還沒回來 ⇒ 等'); assert.equal(run({ ...ok, authInitializing: true }).done, false);
  assert.equal(run({ ...ok, rkStatus: { visible: true, season: {}, open: false } }).opened, false, '不在開放時段 ⇒ 看卡片上的說明'); assert.equal(run({ ...ok, isAnonymous: true, rkStatus: null }).form, 'ranked', '沒登入 ⇒ 展開，裡面有登入按鈕');
  assert.equal(run({ ...ok, cmActive: true }).opened, false, '配對中不動');
  assert.ok(G.includes('{:else if rkEntryUrl && rkStatusFailed}') && G.includes('rkStatusLoaded = false; rkStatusFailed = false; rkStatusNonce++;'), '讀不到狀態 ⇒ 要說明並可重試，不可只剩一般配對');
});
await t('B6 好友備註名不可當成對方名片上的名字', () => { for (const f of ['src/routes/friends/+page.svelte', 'src/routes/game/+page.svelte']) assert.ok(!rd(f).includes('fallbackNick: r.alias'), f); });
await t('B4 名片視窗：名片沒有名字 ⇒ 用點進來那一列的名字；報名暱稱走好友名單同一支（索引自驗、排除 email 前綴）', () => {
  assert.ok(rd('src/lib/profile/PlayerProfileModal.svelte').includes("card = res.data.nick === '玩家' && t.fallbackNick ? { ...res.data, nick: t.fallbackNick } : res.data;"));
  assert.ok(SRC.indexOf('async function _frLatestNicks(') > 0 && SRC.split('async function _rkRegNicks(').length === 2);
});
await t('B3 正式的結算呼叫一定包在互斥裡；刪除賽季會清獎勵單', () => {
  const calls = SRC.split('_rkApplyResult(').length - 1, wrapped = SRC.split('_rkWithPlayers([p.a.email, p.b.email], () => _rkApplyResult(').length - 1; assert.equal(wrapped, 1); assert.equal(calls, 2, '只有定義＋這一個呼叫點；新增呼叫點也要包');
  assert.ok(block(SRC, 'v201-ranked-season-delete', 500).includes("collection('rankedRewards').deleteMany({ seasonId: s._id })"));
});

console.log('C 頁面');
const PAGE = rd('src/routes/ranked/+page.svelte');
let esbuild = null; try { esbuild = await import('esbuild'); } catch { esbuild = null; }
if (!esbuild) envSkip('test-v6746 C1 純函式', '這台機器沒有 esbuild');
else await t('C1 說明文字：0 分的名次不列、全 0 不顯示；狀態文字', async () => {
  const V = await import('data:text/javascript;base64,' + Buffer.from(esbuild.transformSync(rd('src/lib/ranked/ranked-view.ts'), { loader: 'ts', format: 'esm' }).code).toString('base64'));
  assert.equal(V.rankedRewardRule([60, 40, 20], 8), '冠軍 +60、亞軍 +40、四強 +20（至少 8 人上場）'); assert.equal(V.rankedRewardRule([20, 0, 0], 8), '冠軍 +20（至少 8 人上場）'); assert.equal(V.rankedRewardRule([0, 0, 0], 8), '');
  assert.equal(V.rankedRewardNote({ status: 'pending' }, true), '完成定級後入帳'); assert.equal(V.rankedRewardNote({ status: 'pending' }, false), '等待入帳'); assert.equal(V.rankedRewardNote({ status: 'skipped', skip: 'cap' }, false), '已達本季上限');
});
const browser = await pwLaunch('test-v6746 C2 手機版面');
if (browser) {
  for (const w of [320, 390]) await t(`C2 ${w} 寬：長賽事名稱不撐寬頁面，分數與狀態看得到`, async () => {
    const css = cssOf(PAGE).replace(/:global\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, '$1'), pg = await browser.newPage({ viewport: { width: w, height: 700 } });
    await pg.setContent(`<style>body{margin:0}${css}</style><main class="rk-page"><section class="card"><ul class="rw-list"><li><span class="rw-ev">${'超長的錦標賽名稱'.repeat(8)}</span><span class="rw-pl">冠軍</span><b>+60</b><span class="rw-st">完成定級後入帳</span></li></ul></section></main>`);
    const m = await pg.evaluate(() => ({ doc: document.documentElement.scrollWidth, st: document.querySelector('.rw-st').getBoundingClientRect().right, ev: document.querySelector('.rw-ev').getBoundingClientRect().width })); await pg.close();
    assert.ok(m.doc <= w && m.st <= w, JSON.stringify(m)); assert.ok(m.ev >= 60, '賽事名稱至少看得到幾個字：' + m.ev);
  });
  await browser.close();
}

console.log('D HEAD-FAIL 與突變');
await t('D1 v6.745 沒有這個功能', () => { if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6746 D1', '由 D2 涵蓋'); return; } const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(r.ok && !r.out.includes('tournRewardEnabled')); });
await t('D2 每個突變都要翻紅', async () => {
  const alive = [];
  for (const [name, from, to, k] of [
    ['結算不互斥', ' && !_rkBusyN.has(rw.email)) {', ') {', 'race'],
    ['結算不等入帳', '      while (_rkRwNow && emails.includes(_rkRwNow.email)) await _rkRwNow.p;\n', '', 'race'],
    ['不看未續完的結算', 'else if (!late.has(rw.email) && !hold.has(rw.email) && ', 'else if (', 'resume'],
    ['不認已加過的', "if (had) {", 'if (false) {', 'crash'],
    ['不記賽事已處理', "if (!done.has('ev|' + l._id)) {", 'if (true) {', 'once'],
    ['定級中也加', '!!p && !_rkIsPlacement(cfg, p.games) && ', '!!p && ', 'placing'],
    ['沒有上限', 'pts = Math.min(rw.points, cfg.rewardSeasonCap - total)', 'pts = rw.points', 'cap'],
    ['不看人數', 'for (const { uid, place } of enough ? _rkTournPlaces(a) : [])', 'for (const { uid, place } of _rkTournPlaces(a))', 'gate'],
    ['未進場也算人頭', 'if (m && !m.bye && !m.noShow && !m.doubleNoShow', 'if (m && !m.bye', 'gate'],
    ['名次結構不檢查', 'cut.finals.size !== 2 || !cut.finals.has(champ)', 'false', 'gate'],
    ['四強人數不檢查', "if (cut.top4.size !== 4 && !(cut.top4.size === 3 && a.format === 'single-elim')) return out;", '', 'gate'],
    ['單淘汰 3 人準決賽不發', " && !(cut.top4.size === 3 && a.format === 'single-elim')", '', 'gate'],
    ['沒開打就棄賽也算', " && Number(m.gameStartedAt) > 0) { if (m.p1uid) s.add", ') { if (m.p1uid) s.add', 'gate'],
    ['續跑不補實際分數', 'applied: had.pts, ', '', 'crash'],
    ['逐張重查等待的人', 'if (_rkRewardReady(cfg, p)) can.add(p.email);', '{}\n        for (const e of mails) can.add(e);', 'waiting'],
    ['全站一起等', 'while (_rkRwNow && emails.includes(_rkRwNow.email))', 'while (_rkRwNow)', 'others'],
    ['出錯不留名單', 'catch (err) { for (const e of emails) _rkRwHold.add(e); throw err; }', 'catch (err) { throw err; }', 'broken'],
    ['索引失敗照樣結算', "if (season) throw Object.assign(new Error('ranked reward index not ready'), { rkMsg: '獎勵索引尚未就緒' }); return 0;", 'return 0;', 'settle'],
    ['關了就不入帳', 'if (!on && !season) return 0;', 'if (!on) return 0;', 'settle'],
    ['重啟後只看 3 天', 'season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS', 'RK_RW_LOOKBACK_MS', 'gate'],
    ['入帳不看版本', "updateOne({ _id: pid, ver: curVer }, { $set: set });\n      if (!r || !r.matchedCount) return 'wait';\n      for", "updateOne({ _id: pid }, { $set: set });\n      for", 'guard'],
    ['待複核也入帳', '&& !_rkOnHold(p) && Number', '&& Number', 'guard'],
    ['排隊分數不更新', 'if (e.email === rw.email && e.seasonId === rw.seasonId) e.rating = to;', ';', 'guard'],
    ['結算遇到沒入帳不擋', "else if (r === 'wait' && strict) {", 'else if (false) {', 'strict'],
    ['別季殘留也擋', "find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } })", "find({ status: 'pending' }, { projection: { a: 1, b: 1 } })", 'strict'],
    ['結算共用進行中的掃描', 'return season ? _rkRwRun.catch(() => {}).then(() => _rkRewardSweep(cfg, season)) : _rkRwRun;', 'return _rkRwRun;', 'midrun'],
    ['狀態頁不啟動計時器', "const win = _rkWindowState(cfg, now);\n        _rkRewardKick(cfg);", 'const win = _rkWindowState(cfg, now);', 'off'],
    ['不節流', ' || now - _rkRwAt < 5 * 60 * 1000) return;', ') return;', 'off'],
    ['排行榜不補報名暱稱', "|| r.nick || reg(r.email) || '玩家'", "|| r.nick || '玩家'", 'nick'],
    ['最近對戰不補', "|| _rkPairNick(opp) || reg(oppEmails[i]) || '玩家'", "|| _rkPairNick(opp) || '玩家'", 'nick'],
    ['每次都重查', 'return !c || now - c.at >= 3600000;', 'return true;', 'nick'],
    ['每次都看 14 天', 'if (!season) _rkRwOkAt = now;', '', 'idle'],
    ['隔很久才掃仍只看 3 天', 'season || now - _rkRwOkAt > 86400000 ?', 'season || !_rkRwOkAt ?', 'idle'],
    ['結算從現在往回看', 'at: to - back, ids', 'at: now - back, ids', 'settle'],
    ['季末不收單', "skip: 'season-ended', ", '', 'settle'],
    ['開啟前的也補發', 'const from = Math.max(Number(cfg.rewardSince) || now, season.startAt)', 'const from = season.startAt', 'gate'],
    ['收表單的開啟時刻', '...patch, rewardSince: cur.rewardSince, decaySince', '...patch, decaySince', 'cfg'],
    ['社群賽當網站賽', "const kind = a.communityEvent === true ? 'comm' : 'site';", "const kind = 'site';", 'comm'],
    ['結算前不入帳', 'await _rkRewardSweep(cfg, s); }', '}', 'settle'],
    ['沒開也掃', 'const on = cfg.tournRewardEnabled && !_rkDisabled(cfg);', 'const on = true;', 'off'],
    ['不更新最高階級', 'if (!Number.isInteger(cur.peakTier) || t > cur.peakTier) set.peakTier = t;\n      if (cur.peakRating == null || to > cur.peakRating) set.peakRating = to;\n      _rkPeakMark(pid, set);\n      const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n      if (!r || !r.matchedCount) return \'wait\';', "const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n      if (!r || !r.matchedCount) return 'wait';", 'peak'],
  ]) {
    assert.equal(SRC.split(from).length - 1, 1, '突變錨點不唯一：' + name);
    try { await A[k](SRC.replace(from, () => to)); alive.push(name); } catch { /* 預期翻紅 */ }
  }
  // 清名單的位置移到讀完之後 ⇒ 讀的期間才出錯的人會漏掉
  const clr = '      _rkRwHold.clear();\n'; assert.equal(SRC.split(clr).length - 1, 1); const bansAt = "      let n = 0;\n      for (const rw of list) {"; assert.equal(SRC.split(bansAt).length - 1, 1);
  try { await A.holdOrder(SRC.replace(clr, '').replace(bansAt, () => clr + bansAt)); alive.push('讀完才清名單'); } catch { /* 預期翻紅 */ }
  const bq = '      const bans = new Set((await db'; assert.equal(SRC.split(bq).length - 1, 1);
  try { await A.holdOrder(SRC.replace(clr, '').replace(bq, () => clr + bq)); alive.push('讀完名單、讀禁賽前才清'); } catch { /* 預期翻紅 */ }
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.746：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
