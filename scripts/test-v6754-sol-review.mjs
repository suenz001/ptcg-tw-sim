#!/usr/bin/env node
// v6.754 守衛（伺服器 v2.25）：Sol 6.2 複審 v6.753 的 4×P2＋1×P3，加上賽季索引與公佈欄「網站官方」篩選。全部實跑真程式碼。
//   A 已結束的那一輪不管什麼請求、什麼時候到都不可以改狀態（真 match-api.ts 接真伺服器，一般＋積分賽）
//   B 獎勵入帳一次最多讀一批、順序不亂、不漏不重　C 自動失敗的採信次數獨立記　D 原型統計錦標賽迴圈到時間就停、索引
//   E 公佈欄網站官方篩選　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build, transform } from 'esbuild';
import { NOW, SEASON, CFG_OPEN, P, U, DECK, base, ROOM, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load, ADMIN, settle } from './lib/ranked-player-harness-v6743.mjs';
import { flowSrc } from './lib/match-flow-src.mjs';
import { revertV6754Tail } from './lib/revert-v6754-sol-review.mjs';
import { NEW_TAIL_SHA_V6732, NEW_TEV_SHA_V6732 } from './lib/revert-v6732-permanent-tourn-replays.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '87003fb8a0d377305c5e2ac580deff0368eef8f5';   // v6.753
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const FILES = { srv: 'oracle-admin/server_admin_patch.js', api: 'src/lib/casual-match/match-api.ts', posts: 'src/routes/deck-posts/+page.svelte' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const em = (n) => 'p' + n + '@x.com';
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
const CFG = (over = {}) => [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false, ...over } }];
const clockDate = (c) => class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } };

// ── B：真的 match-api.ts ＋ 真的伺服器 ──
let nb = 0;
async function mod(contents, dir) {
  const o = await build({ stdin: { contents, resolveDir: join(ROOT, dir), loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://api.test"}' }, plugins: [{ name: 's', setup(b) { b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: 'fb', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: 'export const auth = globalThis.__AUTH;', loader: 'ts' })); } }] });
  return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64'));
}
/** 兩個分頁（各自一份模組 ⇒ 各自的分頁代號）＋一位對手；hold(路徑) 可以把某個請求攔在路上或攔在資料庫。 */
async function rig(S, kind) {
  const c = { gate: null }, L = loadRanked(S.srv, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1690, { games: 20 })], friends: [] }), { with185: true, fault: async (n, op) => { const g = c.gate; if (g && n === g.coll && (!g.op || op === g.op)) { c.gate = null; g.hit?.(); await g.p; } } });
  const keep = globalThis.fetch, user = (n) => ({ uid: 'u' + n, isAnonymous: false, getIdToken: async () => String(n) }); globalThis.__AUTH = { currentUser: user(1) }; const wire = []; let net = null;
  // 身分由 callAs 的共用變數決定 ⇒ 只在進入處理函式的同步階段有效，攔在資料庫時不受影響
  globalThis.fetch = async (u, o) => { const path = String(u).replace('https://api.test', ''), n = Number(o.headers.Authorization.slice(7)), body = JSON.parse(o.body); wire.push([path, body]); if (net) { const g = net; net = null; await g; } const r = await L.callAs(U(n), 'POST ' + path, body, '9.0.0.' + n); return { status: r.code, ok: r.code === 200, json: async () => r.body }; };
  const A1 = await mod(S.api, 'src/lib/casual-match'), B1 = await mod(S.api, 'src/lib/casual-match');
  const tab = (M) => ({ M, flow: null, join() { const f = this.flow = M.newMatchFlow(); return M.casualMatchJoin(DECK, 'd', '名1', kind, f); }, leave(o = {}, f = this.flow) { return M.casualMatchLeave({ flow: f, ...o }, kind); } });
  const st = async () => (await L.callAs(U(1), `POST /api/${kind}-match/poll`, {}, '9.0.0.1')).body.state;
  return { L, kind, a: tab(A1), b: tab(B1), wire, st, c, stall: (g) => { net = g; }, opp: (k, b = {}) => L.callAs(U(2), `POST /api/${kind}-match/${k}`, { deckEntries: DECK, name: '名2', ...b }, '9.0.0.2'), done: () => { globalThis.fetch = keep; delete globalThis.__AUTH; } };
}
const A = {};
const each = (f) => async (S) => { for (const k of ['casual', 'ranked']) { const r = await rig(S, k); try { await f(r, k); } catch (e) { e.message = k + '：' + e.message; throw e; } finally { r.done(); } } };
const me = (r, p, b = {}) => r.L.callAs(U(1), `POST /api/${r.kind}-match/${p}`, { deckEntries: DECK, name: '名1', ...b }, '9.0.0.1');
const found = async (r) => { const m = (await r.opp('join')).body.matchId; assert.ok(m, '要配得到'); return m; };
const ost = async (r) => (await r.opp('poll')).body.state;   // 對手看到的狀態：wait-host＝還在等開房
A.accept = each(async (r) => {   // A 配到、B 接手、A 關掉；A 遲到的接受／拒絕都不可以改狀態
  await r.a.join(); const m = await found(r); await r.b.join(); await r.a.leave({ auto: true });
  const x = await r.a.M.casualMatchAccept(m, true, r.kind, r.a.flow); assert.equal(x.view?.state, 'idle', 'A 自己看到的是「沒有這一輪」'); await r.opp('accept', { matchId: m, accept: true }); assert.equal(await r.st(), 'found', '遲到的接受不可以替玩家進場');
  await r.a.M.casualMatchAccept(m, false, r.kind, r.a.flow); assert.equal(await r.st(), 'found', '遲到的拒絕不可以取消新分頁的配對');
  await r.b.M.casualMatchAccept(m, true, r.kind, r.b.flow); assert.ok(['host', 'wait-host'].includes(await r.st()), '新分頁自己的接受照常');
});
A.live = each(async (r) => {   // A 沒關 ⇒ 在 A 按接受仍然有效並接手；舊網頁不帶代號也有效
  await r.a.join(); const m = await found(r); await r.b.join(); await r.a.M.casualMatchAccept(m, true, r.kind, r.a.flow); await r.opp('accept', { matchId: m, accept: true }); assert.ok(['host', 'wait-host'].includes(await r.st())); await r.b.leave({ auto: true }); assert.ok(['host', 'wait-host'].includes(await r.st()));
  await me(r, 'leave'); assert.equal(await r.st(), 'idle'); await r.opp('leave'); await me(r, 'join'); const m2 = await found(r); await me(r, 'accept', { matchId: m2, accept: true }); await r.opp('accept', { matchId: m2, accept: true }); assert.ok(['host', 'wait-host'].includes(await r.st()), '舊網頁照舊');
});
A.wait = async (S) => {   // 積分賽接受卡在讀設定時，那個分頁關了
  const r = await rig(S, 'ranked'); try { await r.a.join(); const m = await found(r); await r.b.join(); r.L.api.__seasonReset(); const g = gate(), hit = gate(); let used = false; r.c.gate = { coll: 'rankedSeasons', p: g.p, hit: () => { used = true; hit.open(); } };
    const p = r.a.M.casualMatchAccept(m, true, 'ranked', r.a.flow); await hit.p; await r.a.leave({ auto: true }); g.open(); r.c.gate = null; await p; await r.opp('accept', { matchId: m, accept: true }); assert.ok(used, '要真的卡在讀賽季'); assert.equal(await r.st(), 'found'); } finally { r.done(); }
};
/** 兩邊都接受、由玩家 1 開房（誰開房是抽的；配到對手開房就重來）。 */
const hosting = async (r, tab) => { for (let i = 0; i < 40; i++) { await tab.join(); const m = await found(r); await tab.M.casualMatchAccept(m, true, r.kind, tab.flow); await r.opp('accept', { matchId: m, accept: true }); if (await r.st() === 'host') return m; await tab.leave(); await r.opp('leave'); } throw new Error('一直不是開房方'); };
const noRate = (S) => ({ ...S, srv: S.srv.replace("_rkRate('rqjoin:' + me.email, 10, 60000)", "_rkRate('rqjoin:' + me.email, 1e6, 60000)") });   // 測試會連續排很多次
A.room = (S) => each(async (r, k) => {   // 建房回報：已結束的分頁送來的不算；新分頁照常
  const m = await hosting(r, r.a); r.L.data.rooms = ['ABCDEF', 'GHJKLM'].map((c) => ({ ...ROOM({ _id: c, status: 'lobby', createdAt: Date.now() }), gameState: null })); await r.b.join(); assert.equal(await r.st(), 'host'); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'host', 'B 已接手');
  let read = 0; r.c.gate = { coll: 'rooms', p: null, hit: () => { read++; } }; const x = await r.a.M.casualMatchReportRoom(m, 'ABCDEF', k, undefined, r.a.flow); r.c.gate = null; assert.equal(read, 0, '已結束的那一輪連房間都不必讀'); assert.equal(x.ok, false, JSON.stringify(x)); assert.equal(await ost(r), 'wait-host', '遲到的建房回報不可以改狀態'); assert.equal(r.wire.filter(([p]) => p.endsWith('/room')).at(-1)[1].cid, r.a.flow.cid, '建房回報要帶代號');
  const y = await r.b.M.casualMatchReportRoom(m, 'GHJKLM', k, undefined, r.b.flow); assert.equal(y.ok, true, JSON.stringify(y)); assert.notEqual(await ost(r), 'wait-host', '新分頁的回報要成立');
})(noRate(S));
A.roomWait = (S) => each(async (r, k) => {
  const m = await hosting(r, r.a), g = gate(), hit = gate(); r.L.data.rooms = ['ABCDEF', 'GHJKLM'].map((c) => ({ ...ROOM({ _id: c, status: 'lobby', createdAt: Date.now() }), gameState: null })); r.c.gate = { coll: 'rooms', p: g.p, hit: hit.open }; const p = r.a.M.casualMatchReportRoom(m, 'ABCDEF', k, undefined, r.a.flow); await hit.p;
  await r.b.join(); await r.a.leave({ auto: true }); g.open(); const x = await p; assert.equal(x.ok, false, JSON.stringify(x)); assert.equal(await ost(r), 'wait-host', '讀房間途中那個分頁關了 ⇒ 不成立'); const y = await r.b.M.casualMatchReportRoom(m, 'GHJKLM', k, undefined, r.b.flow); assert.equal(y.ok, true, '留給新分頁：' + JSON.stringify(y));
})(noRate(S));
A.gen = each(async (r) => {   // Sol P2-2：取消第 2 次之後，更早的第 1 次加入才到
  const j = (cid) => me(r, 'join', { cid }), lv = (b) => me(r, 'leave', b), T = 'tabtabtabX';
  await lv({ mcid: T + '-2' }); await j(T + '-1'); assert.equal(await r.st(), 'idle', '更早的加入不可以復活'); await j(T + '-2'); assert.equal(await r.st(), 'idle'); await j(T + '-3'); assert.equal(await r.st(), 'searching', '新的照常'); await lv({ mcid: T + '-2' }); assert.equal(await r.st(), 'searching', '舊取消晚到不影響新的');
  await j(T + '-1'); await lv({ cid: T + '-3' }); assert.equal(await r.st(), 'idle', '舊加入晚到不可以搶走代號'); await lv({ cid: T + '-8' }); await j(T + '-7'); assert.equal(await r.st(), 'idle', '自動清理也一樣');
  const o = await r.L.callAs(U(3), `POST /api/${r.kind}-match/join`, { deckEntries: DECK, name: '名3', cid: T + '-1' }, '9.0.0.3'); assert.equal(o.body.state, 'searching', '別的帳號同一個分頁代號（換帳號）不受影響'); await r.L.callAs(U(3), `POST /api/${r.kind}-match/leave`, {}, '9.0.0.3');
  await j('tabtabtabB-1'); await j(T + '-9'); await lv({ mcid: 'tabtabtabC-1' }); assert.equal(await r.st(), 'idle'); await j(T + '-9'); assert.equal(await r.st(), 'idle', '在別的分頁按取消 ⇒ 被取消的那一輪重送的加入也不算'); await j('tabtabtabB-2'); assert.equal(await r.st(), 'searching', '之後重新開始的照常');
});
A.ghost = each(async (r) => {   // 請求亂序：第 2 次先到、第 1 次自己的取消才到 ⇒ 不可以留下幽靈排隊
  const j = (cid, b = {}) => me(r, 'join', { cid, ...b }), lv = (b) => me(r, 'leave', b), T = 'ghosttabXX';
  await j(T + '-1'); await lv({ cid: T + '-2' }); await lv({ mcid: T + '-1' }); await j(T + '-2'); assert.equal(await r.st(), 'idle'); await j(T + '-3'); await j(T + '-4', { deckEntries: [] }); await lv({ mcid: T + '-3' }); assert.equal(await r.st(), 'idle', '第 2 次被退件 ⇒ 第 1 次的取消仍要有效');
  await j(T + '-5'); const m = await found(r); await lv({ cid: T + '-6' }); assert.equal(await r.st(), 'idle', '更新的一輪已經開始又結束 ⇒ 舊的那一筆一起清掉'); await lv({ mcid: T + '-5' }); assert.equal(await r.st(), 'idle'); assert.notEqual(await ost(r), 'found', '對手不可以卡在幽靈配對'); assert.ok(m);
});
A.poll = each(async (r) => {   // 被別的分頁一起取消的那一輪，輪詢看到的是「沒有了」，不會顯示別的分頁的配對
  await r.b.join(); await r.a.join(); await r.b.leave(); await r.b.join(); const pa = await r.a.M.casualMatchPoll(r.kind, r.a.flow), pb = await r.b.M.casualMatchPoll(r.kind, r.b.flow); assert.deepEqual([pa.view.state, pb.view.state], ['idle', 'searching']); await found(r); assert.equal((await r.a.M.casualMatchPoll(r.kind, r.a.flow)).view.state, 'idle'); assert.equal((await r.b.M.casualMatchPoll(r.kind, r.b.flow)).view.state, 'found');
});
const flowOf = (srv, D = Date) => new Function('Date', flowSrc(srv) + '\nreturn _mqFlow;')(D);
A.bound = async ({ srv }) => {   // 有上限、會失效；失效前不會忘
  const c = { now: 1e9 }, f = flowOf(srv, clockDate(c))(new Map(), new Map(), new Map()); f.leave('u', { cid: 'aaaaaa-5' }); assert.equal(f.live('u', { cid: 'aaaaaa-5' }), false); assert.equal(f.live('u', { cid: 'aaaaaa-6' }), true); assert.equal(f.live('u', {}), true, '舊網頁');
  c.now += 9 * 60000; f.leave('u', { cid: 'bbbbbb-1' }); assert.equal(f.live('u', { cid: 'aaaaaa-4' }), false); c.now += 2 * 60000; f.leave('u', { cid: 'cccccc-1' }); assert.equal(f.live('u', { cid: 'aaaaaa-4' }), true, '超過 10 分鐘就丟'); for (let i = 0; i < 5001; i++) f.leave('u', { cid: 'dddddd' + i + '-1' }); assert.equal(f.live('u', { cid: 'cccccc-1' }), true, '最多 5000 條'); assert.equal(f.live('u', { cid: 'dddddd5000-1' }), false);
};
await t('A1 關掉的分頁遲到的接受、拒絕都不算；新分頁照常', () => A.accept(CUR));
await t('A2 還開著的分頁按接受照樣接手；舊網頁相容', () => A.live(CUR));
await t('A3 積分賽接受等待中分頁關了 ⇒ 不算', () => A.wait(CUR));
await t('A4 關掉的分頁遲到的建房回報不算', () => A.room(CUR));
await t('A5 讀房間途中分頁關了 ⇒ 不成立', () => A.roomWait(CUR));
await t('A6 取消之後更早的加入才到、換帳號、別的分頁取消', () => A.gen(CUR));
await t('A8 請求亂序不留下幽靈排隊', () => A.ghost(CUR));
await t('A9 已結束的分頁輪詢不會顯示別的分頁的配對', () => A.poll(CUR));
await t('A7 結束線有上限、會失效', () => A.bound(CUR));

// ── B 獎勵 ──
const RW = (id, n, over = {}) => ({ _id: id, seasonId: 's1', email: em(n), eventName: '賽' + id, kind: 'site', place: 'champion', points: 1, status: 'pending', finishedAt: NOW - 1000, ...over });
const world = (rw, players, over = {}) => base({ rankedConfig: CFG({ tournRewardEnabled: true, rewardSince: 1, rewardSeasonCap: 60, ...over }), rankedPlayers: players, rankedRewards: rw });
const counted = (n0) => (db) => ({ ...db, collection: (n) => { const x = db.collection(n); if (n !== 'rankedRewards') return x; return { ...x, find: (f, o) => { const cur = x.find(f, o), ta = cur.toArray.bind(cur); n0.q++; const wrap = (c) => new Proxy(c, { get: (tt, k) => (k === 'toArray' ? async () => { const r = await ta(); n0.docs += r.length; return r; } : typeof tt[k] === 'function' ? (...a) => { const y = tt[k](...a); return y === tt || (y && y.toArray) ? wrap(tt) : y; } : tt[k]) }); return wrap(cur); } }; } });
const B = {};
B.budget = async ({ srv }) => {   // 6,000 人各 2 張：每次最多讀 5,000 張、最後不漏不重、不動別的
  const N = 6000, rw = []; for (let i = 0; i < N * 2; i++) rw.push(RW('w' + String(i).padStart(6, '0'), 1 + (i % N), { finishedAt: NOW - 9e6 + i })); const n = { q: 0, docs: 0 }, L = load(srv, world(rw, Array.from({ length: N }, (_, i) => P(i + 1, 1500, { games: 20 }))), { wrapDb: counted(n) }), cfg = await L.api._rkGetConfig(); let max = 0, runs = 0;
  while (L.data.rankedRewards.some((r) => r.status === 'pending') && runs < 8) { n.q = n.docs = 0; await L.api._rkRewardSweep(cfg); max = Math.max(max, n.docs); runs++; assert.ok(n.docs <= 5000, `第 ${runs} 次讀了 ${n.docs} 張`); assert.equal(n.q, 1); }
  assert.equal(L.data.rankedRewards.filter((r) => r.status === 'applied').length, N * 2, '不漏'); assert.ok(L.data.rankedPlayers.every((p) => p.rating === 1502), '不重'); assert.ok(runs <= 4); return { max, runs };
};
const OLD = (over = {}) => [RW('b-old', 1, { finishedAt: NOW - 9e6, points: 60, ...over }), ...Array.from({ length: 5000 }, (_, i) => RW('m' + String(i).padStart(5, '0'), 900 + (i % 9), { finishedAt: NOW - 5e6 + i })), RW('z-new', 1, { finishedAt: NOW - 1000, points: 60 })];
const st = (L, id) => L.data.rankedRewards.find((x) => x._id === id).status;
B.order = async ({ srv }) => {   // 舊單因保留沒入帳、斷點已往後 ⇒ 較晚的不可以先用掉上限
  const L = load(srv, world(OLD(), [P(1, 1500, { games: 20 })])), cfg = await L.api._rkGetConfig(), p = L.data.rankedPlayers[0]; p.holds = ['x']; await L.api._rkRewardSweep(cfg); p.holds = []; await L.api._rkRewardSweep(cfg); assert.deepEqual([st(L, 'b-old'), st(L, 'z-new')], ['pending', 'pending']); await L.api._rkRewardSweep(cfg); assert.deepEqual([st(L, 'b-old'), st(L, 'z-new')], ['applied', 'pending']); await L.api._rkRewardSweep(cfg); assert.equal(st(L, 'z-new'), 'skipped'); assert.equal(p.rating, 1560);
};
B.off = async ({ srv }) => { let q = 0; const L = load(srv, world(OLD(), [P(1, 1500, { games: 20 })], { tournRewardEnabled: false }), { fault: async (n) => { if (n === 'rankedRewards' || n === 'tournamentArchives') q++; } }); const cfg = await L.api._rkGetConfig(); await L.api._rkRewardSweep(cfg); assert.equal(q, 0, '沒開 ⇒ 零查詢'); };
B.late = async ({ srv }) => {   // 斷點已往後，掃描才補開較早結束的賽事 ⇒ 較晚的單子不可以先用掉上限
  const L = load(srv, { ...world(OLD().slice(1), [P(1, 1500, { games: 20 })], { rewardMinPlayersSite: 2, rewardSite: [60, 0, 0] }), tournamentArchives: [] }), cfg = await L.api._rkGetConfig(); await L.api._rkRewardSweep(cfg); assert.equal(st(L, 'z-new'), 'pending');
  L.data.tournamentArchives.push({ _id: 'late', eventId: 'l', eventName: '晚歸檔', startedAt: NOW - 9e6, finishedAt: NOW - 8e6, championUid: 'u1', players: [1, 2].map((i) => ({ uid: 'u' + i, email: em(i) })), matches: [{ p1uid: 'u1', p2uid: 'u2', status: 'done', winnerUid: 'u1', gameStartedAt: 1 }] });
  const id = 'late|' + em(1); await L.api._rkRewardSweep(cfg); assert.deepEqual([st(L, id), st(L, 'z-new')], ['pending', 'pending']); await L.api._rkRewardSweep(cfg); await L.api._rkRewardSweep(cfg); assert.deepEqual([st(L, id), st(L, 'z-new')], ['applied', 'skipped']);
};
await t('B1 每次最多讀 5,000 張、一個查詢；全部入帳不漏不重', async () => { const x = await B.budget(CUR); console.log(`      6,000 人 12,000 張：單次最多讀 ${x.max} 張，共 ${x.runs} 次入完`); });
await t('B2 斷點續掃時較晚的不會搶先用掉上限', () => B.order(CUR));
await t('B3 功能關閉 ⇒ 零查詢', () => B.off(CUR));
await t('B4 補開的較早單子也算進去', () => B.late(CUR));

// ── C 免責次數 ──
const mkQ = (src, over = {}, extra = {}, opt = {}) => { const L = loadRanked(src, base({ rankedConfig: CFG({ fleeCooldownSec: 120, ...over }), rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1680, { games: 20 })], ...extra }), opt); const post = (n, k, b = {}) => L.callAs(U(n), 'POST /api/ranked-match/' + k, b, '9.0.0.' + n); return { L, post, join: (n, b = {}) => post(n, 'join', { deckEntries: DECK, name: '名' + n, ...b }) }; };
const both = async (q) => { await q.join(1); await q.join(2); const id = [...q.L.api._rqMatches.values()].at(-1).id; await q.post(2, 'accept', { matchId: id, accept: true }); const h = await q.post(1, 'accept', { matchId: id, accept: true }); return { id, host: h.body.state === 'host' ? 1 : 2 }; };
const C = {};
C.keep = async ({ srv }) => {   // 2 場採信＋6 場伺服器自己的失敗 ⇒ 第 3 場仍不採信
  const q = mkQ(noRate({ srv }).srv); for (let i = 0; i < 2; i++) { await both(q); await q.post(1, 'leave', { fail: true }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown'); await q.post(1, 'leave'); await q.post(2, 'leave'); }
  for (let i = 0; i < 6; i++) { const { id } = await both(q); q.L.api._rqMatches.get(id).deadline -= 16000; await q.post(1, 'leave', { fail: true }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown', '等很久才走不罰'); await q.post(1, 'leave'); await q.post(2, 'leave'); }
  await both(q); await q.post(1, 'leave', { fail: true }); assert.equal((await q.join(1)).body.code, 'ranked-cooldown', '次數不可以被擠掉');
};
C.same = async ({ srv }) => {   // 同一場重複回報不重複計
  const q = mkQ(srv), { id } = await both(q); for (let i = 0; i < 5; i++) await q.post(1, 'leave', { fail: true, report: true, matchId: id }); await q.post(1, 'leave', { fail: true, matchId: id }); await q.post(2, 'leave'); await both(q); await q.post(1, 'leave', { fail: true }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown', '第 2 場還有額度');
};
await t('C1 採信次數獨立記，不會被別的紀錄擠掉', () => C.keep(CUR));
await t('C2 同一場重複回報只算一次', () => C.same(CUR));

// ── D 後台統計 ──
const mkGate = (s, c) => { const app = { locals: {} }, a = s.indexOf('  // >>> v223-admin-heavy'), b = s.indexOf('  // <<< v223-admin-heavy'); new Function('app', 'Date', 'setTimeout', 'clearTimeout', s.slice(a, b))(app, clockDate(c), (f, ms) => { const x = { f, ms, on: true }; c.timers.push(x); return x; }, (x) => { if (x) x.on = false; }); return app.locals._adminHeavyEnter; };
const arrow = (s, k) => { const i = s.indexOf(`app.get('/api/admin/deck-archetype-${k}'`), a = s.indexOf('async (req, res) => {', i); let d = 0, j = s.indexOf('{', s.indexOf('=>', a)); for (const b0 = j; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break; void b0; } return s.slice(a, j + 1); };
async function arch(srv, k, { slow, perEvent = 1, events = 3000 }) {   // 真的跑端點；slow ⇒ 每看一場時間走 1 秒
  const c = { now: 1e9, timers: [] }, enter = mkGate(srv, c), R = { _id: 'R1', name: '皮卡丘', priority: 1 }; let read = 0, closed = false, seen = 0; const opts = [];
  const cur = { sort: () => cur, async *[Symbol.asyncIterator]() { try { for (let i = 0; i < events; i++) { read++; yield { eventId: 'e' + i, players: [{ uid: 'a', deckEntries: [{ cardId: 'c1', count: 4 }] }, { uid: 'b', deckEntries: [{ cardId: 'c1', count: 3 }] }], matches: Array.from({ length: perEvent }, () => ({ p1uid: 'a', p2uid: 'b', winnerUid: 'a' })) }; } } finally { closed = true; } } };
  const none = { sort: () => none, async *[Symbol.asyncIterator]() {} }, db = { collection: (n) => ({ find: (_f, o) => { opts.push(o); return n === 'tournamentArchives' ? cur : none; } }) }; const src = srv.split('// >>> v222-arch-sources')[1].split('// <<< v222-arch-sources')[0] + (srv.split('// >>> v229-build60')[1] || '').split('// <<< v229-build60')[0];
  const dep = { db, console: { log() {}, warn() {}, error() {} }, adminHeavyEnter: enter, ADMIN_HEAVY_BUSY: 'busy', adminScanYield: (n) => (n % 200 ? null : new Promise((r) => setImmediate(r))), getCardNameMap: async () => new Map([['c1', '皮卡丘']]), TRULES: { find: (_f, o) => { opts.push(o); return { sort: () => ({ toArray: async () => [R] }) }; } }, deckToSets: () => ({ names: new Set(['皮卡丘']) }), classifyDeck: () => ({ rule: R, all: [R] }), buildCasualCleanFilter: () => ({}), casualSideResult: () => 'win', tournSideResult: (w, u) => (w === u ? 'win' : 'loss'), archTournMatchCounts: () => { seen++; if (slow) c.now += 1000; return true; }, getCardAttrMap: async () => new Map(), getPokemonNameSet: async () => new Set(['皮卡丘']), getSupportPokemonNames: async () => new Set(), _archDetailCache: new Map(), _archStatsCache: new Map(), normCardName: String, wilsonLower: () => 0, Date: clockDate(c) };
  const h = new Function(...Object.keys(dep), src + '\nreturn (' + arrow(srv, k) + ');')(...Object.values(dep)), res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; }, set() { return this; } }; await h({ query: { ruleId: 'R1', source: 'tourn' } }, res);
  let free = false; enter().then((x) => { free = !!x; }); await settle(3); return { code: res.code, body: res.body, read, seen, closed, free, opts };
}
const D = {};
const iter = (cur) => { cur[Symbol.asyncIterator] = async function* () { for (const d of await cur.toArray()) yield d; }; return cur; };
const iterDb = (db) => ({ ...db, collection: (n) => { const x = db.collection(n); return { ...x, find: (f, o) => iter(x.find(f, o)) }; } });
for (const k of ['detail', 'stats']) D[k] = async ({ srv }) => {
  const ok = await arch(srv, k, { slow: false, events: 600 }); assert.equal(ok.code, 200, JSON.stringify(ok.body).slice(0, 200)); assert.equal(ok.read, 600, '正常要全部算完'); assert.ok(ok.free);
  for (const [events, perEvent] of [[3000, 1], [2, 3000]]) { const x = await arch(srv, k, { slow: true, events, perEvent }); assert.equal(x.code, 500, '超過 10 分鐘要中止'); assert.ok(x.seen <= 1000, '超時後還在算：' + x.seen); assert.ok(x.closed, '游標要關掉'); assert.ok(x.free, '通行證要還'); assert.ok(x.opts.every((o) => o && o.maxTimeMS > 0), '每個查詢都要有時間上限'); }
};
D.index = async ({ srv }) => {   // 賽季索引：打開統計才建、只建一次；建不起來照樣能算；一般讀取不建
  for (const bad of [false, true]) { const made = [], L = load(srv, base({ rankedMatches: [] }), { wrapDb: (db0) => ({ ...db0, collection: (n) => { const x = iterDb(db0).collection(n); return n !== 'rankedMatches' ? x : { ...x, createIndex: async (k, o) => { if (JSON.stringify(k) === '{"seasonId":1}') { made.push(o); if (bad) throw new Error('no'); } return x.createIndex ? x.createIndex(k, o) : 'ok'; } }; } }) }); L.locals._archetypeClassifier = async () => () => null;
    await L.api._rkGetConfig(); assert.equal(made.length, 0); for (let i = 0; i < 2; i++) assert.equal((await L.call(ADMIN, 'GET', '/api/admin/ranked/stats', { query: {} })).code, 200); assert.equal(made.length, 1); }
};
D.phase = async ({ srv }) => {   // 積分賽統計：補資料那一段就超時 ⇒ 不再往下算
  const c = { now: NOW, timers: [] }; let after = 0; const L = load(srv, base({ rankedMatches: [{ _id: 'g1', seasonId: 's1', a: em(1), b: em(2), winner: 0, status: 'done', createdAt: NOW - 5 }], rankedPlayers: [P(1, 1500), P(2, 1500)] }), { Date: clockDate(c), wrapDb: iterDb, fault: async (n) => { if (n === 'rankedPairings') c.now += 11 * 60000; else if (n === 'playerProfiles' || n === 'rankedBans') after++; } }); L.locals._archetypeClassifier = async () => () => null; L.locals._adminHeavyEnter = mkGate(srv, c);
  assert.equal((await L.call(ADMIN, 'GET', '/api/admin/ranked/stats', { query: {} })).code, 503); assert.ok(c.now > NOW, '要真的走到補資料'); assert.equal(after, 0);
};
await t('D1 原型明細：錦標賽場次多或單場賽事很大，超時都會停、關游標、還通行證', () => D.detail(CUR));
await t('D2 原型總表：同上', () => D.stats(CUR));
await t('D3 賽季索引只在打開統計時建一次，建不起來照樣能算', () => D.index(CUR));
await t('D4 積分賽統計補資料超時 ⇒ 不往下算', () => D.phase(CUR));

// ── E 公佈欄 ──
const E = async ({ srv }) => {
  const a = srv.indexOf("app.get('/api/deck-posts', async"), b = srv.indexOf("app.get('/api/deck-posts/:id'", a), log = []; let h = null; const posts = [{ _id: '1', email: 'admin@ptcg-tw-sim.com' }, { _id: '2', email: 'x@x.com' }];
  const cur = (q) => { const c = { sort: () => c, skip: () => c, limit: () => c, toArray: async () => { log.push(q); return posts.filter((p) => !q.email || p.email === q.email); } }; return c; };
  new Function('app', 'DPOSTS', 'DPCOMM', 'dpSearchTokens', 'dpRate', 'dpIp', 'DP_LIST_TTL', '_dpListCache', 'dpPublic', 'dpCardNamePairs', 'dpTokenOr', 'dpCardIdsForToken', 'dpSearchEscape', srv.slice(a, b))({ locals: {}, get: (_p, f) => { h = f; } }, { find: cur, countDocuments: async (q) => posts.filter((p) => !q.email || p.email === q.email).length }, {}, () => [], () => true, () => '', 30000, new Map(), (d) => ({ id: d._id }));
  const get = async (query) => { let o; await h({ query }, { set() {}, json(x) { o = x; }, status() { return this; } }); return o; };
  const all = await get({}), off = await get({ official: '1' }), all2 = await get({}); assert.equal(all.total, 2); assert.deepEqual(off.posts, [{ id: '1' }]); assert.equal(off.total, 1); assert.deepEqual(all2, all, '快取不可以混在一起'); assert.equal(log.length, 2, '第二次走快取'); assert.equal(off.officialFilter, 1); assert.ok(!JSON.stringify(off).includes('@'), '不可以帶出 email'); assert.deepEqual(Object.keys(log[0]), ['status'], '沒選時查詢不變');
};
const Epage = ({ posts: s }) => { for (const w of ['最新', '最多讚', '最多收藏', '最新留言', '最多對戰']) assert.equal(s.split('>' + w + '</button>').length - 1, 1, w); assert.ok(s.includes("if (officialOnly) q.set('official', '1');")); assert.match(s, /\{#if officialSupported\}<button class="official"[^>]*aria-pressed=\{officialOnly\}[^>]*>網站官方<\/button>\{\/if\}/); assert.ok(s.includes('officialSupported = r.officialFilter === 1;')); };
await t('E1 網站官方篩選：只有官方帳號的、快取分開、不外洩 email、沒選時查詢不變', () => E(CUR));
await t('E2 頁面：用詞與按鈕；舊伺服器不顯示', () => Epage(CUR));

// ── G 建房不接手用過的房號 ──
const G = async ({ srv }) => {   // 真的 createRoom（前端原文）＋真的中介層＋核心建房的原語義（有就蓋掉）
  const a = srv.indexOf('// >>> v225-room-create-fresh'), blk = a < 0 ? '' : srv.slice(a, srv.indexOf('// <<< v225-room-create-fresh')), rooms = new Map([['AAAA', { _id: 'AAAA', status: 'ended', createdAt: 1, visible: false, allowUndo: true, _version: 90 }]]); let msgs = [{ roomCode: 'AAAA', text: '舊聊天', createdAt: 1 }, { roomCode: 'BBBB', text: '殘留', createdAt: 1 }, { roomCode: 'CCCC', text: '別間', createdAt: 1 }]; let q = 0, down = false;
  const core = async (req, res) => { if (req.headers.authorization === 'Bearer bad') return res.status(401).json({ error: 'x' }); const code = req.originalUrl.split('/').pop(), { data, expectedVersion: v } = req.body, cur = rooms.get(code); if (req.method === 'GET') return cur ? res.json({ room: cur }) : res.status(404).json({ error: 'x' }); if (v !== undefined && cur?._version !== v) return res.status(409).json({ conflict: true }); const d = { createdAt: 5, ...(cur || {}), _id: code, ...data, _version: (v ?? 0) + 1 }; rooms.set(code, d); res.json({ ok: true, room: d }); };
  const stack = [{ handle() {} }, { route: {}, handle: core }], app = { _router: { stack }, use: (f) => stack.push({ handle: f }) }, db = { collection: (n) => ({ findOne: async ({ _id }) => { q++; if (down) throw new Error('db'); return n === 'rooms' ? rooms.get(_id) || null : null; }, deleteMany: async ({ roomCode, createdAt }) => { q++; msgs = msgs.filter((m) => m.roomCode !== roomCode || (createdAt && !(m.createdAt < createdAt.$lt))); } }) }; new Function('app', 'db', 'console', blk)(app, db, { log() {}, warn() {} });
  const put = async (code, body, headers = { authorization: 'Bearer x' }) => { let out; const res = { code: 200, status(c) { this.code = c; return this; }, json(o) { out = { code: this.code, ...o }; } }, req = { method: 'PUT', originalUrl: '/api/rooms/' + code, body, headers }; let done; const sent = new Promise((r) => { done = r; }), j0 = res.json; res.json = function (o) { j0.call(this, o); done(); }; const run = async (i) => { const l = stack[i]; if (!l) return; if (l.route) return l.handle(req, res); if (l.handle.length < 3) return run(i + 1); await l.handle(req, res, () => run(i + 1)); }; await run(0); await sent; return out; };
  const src = rd('src/lib/game/room-oracle.ts'), i = src.indexOf('async function createRoomForUid('), js = (await transform(src.slice(i, src.indexOf('\n}\n', i) + 2), { loader: 'ts' })).code, codes = ['AAAA', 'BBBB']; const create = new Function('generateRoomCode', 'emptySeats', 'auth', 'computeMemberUids', 'SEAT_LAYOUT_VERSION', 'ORACLE_SIDEEFFECT_TIMEOUT_MS', 'oracleUpsertRoom', js + ';return createRoomForUid;')(() => codes.shift(), () => [{}, {}], {}, () => [], 1, 1, (c, data, v) => put(c, { data, ...(v === undefined ? {} : { expectedVersion: v }) }));
  assert.equal(await create('u1', '新房', '甲', false, true, { autoMatch: true }), 'BBBB', '用過的房號要換一個'); assert.deepEqual([rooms.get('AAAA').status, rooms.get('AAAA')._version], ['ended', 90], '舊紀錄不可以被蓋掉'); assert.deepEqual(msgs.map((m) => m.text), ['舊聊天', '別間'], '新房間沒有舊聊天，別間不動'); assert.equal(rooms.get('BBBB').allowUndo, undefined);
  msgs.push({ roomCode: 'BBBB', text: '剛說的話', createdAt: Date.now() }); rooms.get('BBBB').updatedAt = Date.now(); assert.equal((await put('BBBB', { data: { status: 'lobby', gameState: null, hostUid: 'u1' } })).ok, true, '同一個建房請求重送 ⇒ 不當成撞號'); assert.equal((await put('BBBB', { data: { status: 'lobby', gameState: null, hostUid: 'u2' } })).code, 409, '別人的房間照擋'); assert.ok(msgs.some((m) => m.text === '剛說的話')); msgs.push({ roomCode: 'FFFF', text: '殘留', createdAt: 1 }); assert.equal((await put('FFFF', { data: { status: 'lobby', gameState: null } }, { authorization: 'Bearer bad' })).code, 401); assert.ok(msgs.some((m) => m.roomCode === 'FFFF'), '沒通過驗證 ⇒ 不刪資料');
  q = 0; assert.equal((await put('BBBB', { data: { status: 'playing', gameState: {} }, expectedVersion: 1 })).ok, true); assert.equal(q, 0, '對戰中的寫入不多查'); await put('DDDD', { data: { status: 'lobby', gameState: null } }, {}); assert.equal(q, 0, '沒登入不查'); down = true; assert.equal((await put('EEEE', { data: { status: 'lobby', gameState: null } })).code, 503, '⭐v6.768 查不到舊房間 ⇒ 請前端稍後再試，不放行去蓋別人的房間（原本放行）'); assert.equal(rooms.has('EEEE'), false);
};
await t('G1 建房抽到用過的房號 ⇒ 換一個；沒有舊聊天、不蓋掉舊紀錄；對戰中不多查', () => G(CUR));
await t('F1 錦標賽區塊一個位元都沒改（退回公布欄那幾行後，指紋等於 v6.732 起的那一份）', () => { const sha = (v) => createHash('sha256').update(v).digest('hex'); for (const [a, h] of [["app.get('/api/tournament", NEW_TAIL_SHA_V6732], ["const TEVENTS = db.collection('tournamentEvents');", NEW_TEV_SHA_V6732]]) assert.equal(sha(revertV6754Tail(CUR.srv.slice(CUR.srv.indexOf(a)))), h); });
const ALL = { A_accept: A.accept, A_wait: A.wait, A_ghost: A.ghost, A_poll: A.poll, B_late: B.late, A_live: A.live, A_room: A.room, A_roomWait: A.roomWait, A_gen: A.gen, A_bound: A.bound, B_budget: B.budget, B_order: B.order, B_off: B.off, C_keep: C.keep, C_same: C.same, D_detail: D.detail, D_stats: D.stats, D_index: D.index, D_phase: D.phase, E, Epage, G };
await t('Y1 HEAD-FAIL：v6.753 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6754 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return [k, norm(r.out)]; })), ok = [];
  for (const [k, f] of Object.entries(ALL)) { try { await f(O); ok.push(k); } catch { /* 預期 */ } }
  assert.deepEqual(ok, ['A_live', 'B_off', 'C_same'], '這幾項是回歸保護');
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f, k = 'srv', n = 1) => { assert.equal(CUR[k].split(a).length - 1, n, '突變錨點數量不對：' + name); let tm; const dead = new Promise((_, no) => { tm = setTimeout(() => no(new Error('卡住')), 20000); });
    try { await Promise.race([f({ ...CUR, [k]: CUR[k].split(a).join(b) }), dead]); alive.push(name); } catch { /* 預期 */ } finally { clearTimeout(tm); } };
  await mut('一般配對接受不看', 'if (!_cmFlow.live(me.uid, body)) return res.json(_cmIdle());', '', A.accept);
  await mut('積分賽接受不看', 'if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());', '', A.accept, 'srv', 2);
  await mut('接受等待後不看', 'if (!_rqFlow.live(me.uid, body)) return res.json(_rqIdle());   // ⭐v2.25 等待期間那個分頁關了', '', A.wait);
  await mut('留下幽靈', 'return !!x && over(uid, x.cid);', 'return false;', A.ghost); await mut('取消不清已結束的', 'hit(e.cid || \'\') || over(uid, e.cid)', 'hit(e.cid || \'\')', A.ghost);
  await mut('一般輪詢不看', 'if (!_cmFlow.live(uid, body)) return _cmIdle();', '', A.poll); await mut('積分賽輪詢不看', 'if (!_rqFlow.live(me.uid, body)) return _rqIdle();', '', A.poll, 'srv', 3); await mut('輪詢不帶代號', 'flow ? { cid: flow.cid } : {}, {', '{}, {', A.poll, 'api');
  await mut('補開不記', 'if (_rkApCur && a.finishedAt <= _rkApCur.at) _rkApCur.late.add(email);', '', B.late);
  await mut('一般建房不看', 'if (!_cmFlow.live(me.uid, body) || !m ||', 'if (!m ||', A.room);
  await mut('一般建房等完不看', "if (!_cmFlow.live(me.uid, body)) return res.status(409)", 'if (false) return res.status(409)', A.roomWait);
  await mut('積分賽建房不看', 'if (!_rqFlow.live(me.uid, body)) return _gone();', '', A.room, 'srv', 2);
  await mut('積分賽建房等完不看', "if (!_rqFlow.live(me.uid, body)) { m.phase = 'create'; m.confirmCode = null; return _gone(); }", '', A.roomWait);
  await mut('建房不帶代號', "roomCode, ...(flow ? { cid: flow.cid } : {}) }", 'roomCode }', A.room, 'api');
  await mut('只記那一次', 'return !!k && n <= k.n;', 'return !!k && n === k.n;', A.gen);
  await mut('不分帳號', "k = cut.get(uid + '|' + tab)", "k = [...cut].find(([x]) => x.endsWith('|' + tab))?.[1]", A.gen);
  await mut('別的分頁被取消不記', '{ f.killed = true; stop(f.cid); }\n          const e = side(uid);\n          if (e && hit(e.cid || \'\')) stop(e.cid);', '{ f.killed = true; }\n          const e = side(uid);', A.gen);
  await mut('不設上限', 'cut.size <= CUT_MAX && ', 'true || ', A.bound);
  await mut('永不失效', 'at - v.at <= CUT_KEEP_MS', 'true', A.bound);
  await mut('續掃忘了前面', 'const late = last ? last.late : new Set()', 'const late = new Set()', B.order);
  await mut('沒入帳的不記', "if (r === 'wait') late.add(rw.email);", '', async (S) => { await B.order(S); await B.hold(S); });
  await mut('不能入帳的不記', "for (const x of all) if (!can.has(x.email) && !had.has(x._id)) late.add(x.email);", '', B.order);
  await mut('採信的被擠掉', 'claim ? [...l, { id, at: now }] :', 'claim ? [{ id, at: now }] :', C.keep);
  await mut('重複回報也算', 'if (_rqExcused(email, id, now)) return true;', '', C.same);
  const Y = 'const _yt = adminScanYield(++_nt); if (_yt) { await _yt; if (_heavy.check) _heavy.check(); }'; await mut('錦標賽不看時間（明細）', Y, '', D.detail, 'srv', 2); await mut('錦標賽不看時間（總表）', Y, 'const _yt = adminScanYield(++_nt); if (_yt) await _yt;', D.stats, 'srv', 2);
  await mut('索引失敗就不算', '_rkStatsIndex().catch(() => false)', "_rkStatsIndex().then((x) => { if (!x) throw new Error('x'); })", D.index);
  await mut('補資料後不看時間', 'nameOf); if (check) check(); for', 'nameOf); for', D.phase);
  await mut('用過的房號照蓋', 'if (old) return taken(old._version ?? null);', '', G); await mut('不清殘留', 'if (!o || o.ok !== true) return end(o); db', 'return end(o); db', G); await mut('沒驗證也刪', 'if (!o || o.ok !== true) return end(o); db', 'db', G); await mut('每次寫入都查', 'b.expectedVersion !== undefined || b.patchProto !== undefined || !b.data || b.data.status !== \'lobby\' || b.data.gameState != null', '!b.data', G);
  await mut('快取不分', 'qTokens, official ? 1 : 0]', 'qTokens]', E);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.754：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
