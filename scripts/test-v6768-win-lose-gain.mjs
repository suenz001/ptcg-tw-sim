#!/usr/bin/env node
// v6.768 守衛：積分賽定級後，贏加幾分、輸扣幾分分成兩格（server v2.36／admin v2.07）。
//   站長 2026-12-27：「改贏加30 輸25要在哪裡改」「預設同分 讓admin改」。
//   併入 Sol 6.2 複審 v6.767（站長：「請一起處理併入 6.768」）：R 回放遮蔽設定讀不到　Q 輪詢途中取消　K 重賽的逐動作回放　N 建房撞號　W 扣分背景工作。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { gzipSync, gunzipSync, gunzip, gzip } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { load, profHelpers, QUIET } from './lib/ranked-player-harness-v6743.mjs';
import { flowSrc } from './lib/match-flow-src.mjs';
import { CFG_OPEN, P, U, DECK, PAIRING, NOW, base, SEASON, loadRanked, makeDb, makeApp, block } from './lib/ranked-harness-v6698.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'ce6cf736811daadd818c54144544c748c007431e';   // v6.767
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const SRV = rd('oracle-admin/server_admin_patch.js'), ADM = rd('oracle-admin/admin.html');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
/** 打一場（真的結算程式碼），winner 0＝p1 贏。回傳雙方加減。 */
async function play(src, a, b, winner, config = {}, who = [{}, {}]) {
  const pl = (n, rating, x) => P(n, rating, { games: 200, rd: 40, vol: 0.06, peakTier: 5, ...x });
  const L = load(src, base({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, ...config } }], rankedPlayers: [pl(1, a, who[0]), pl(2, b, who[1])] }));
  const r = await L.api._rkApplyResult(PAIRING(), winner, { winReason: 'x', finalTurn: 5, gameId: 'g' }, await L.api._rkGetConfig(), NOW); assert.equal(r.scored, true);
  return [a, b].map((x, i) => L.data.rankedPlayers.find((p) => p.email === 'p' + (i + 1) + '@x.com').rating - x);
}
const near = (v, w, tol, m) => assert.ok(Math.abs(v - w) <= tol, m + '：' + v + ' ≠ ' + w), ADJ = { baseGain: 30, loseGain: 25 };
const C = {
  /** 沒設過 ⇒ 輸贏一樣，和 v6.766 逐位相同（以前只調過贏的那一格也跟著）。 */
  async same(src) {
    const b = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'), O = b.ok ? normEol(b.out) : null;
    for (const c of [{}, { baseGain: 45 }]) for (const [x, y] of [[1900, 1900], [1900, 1500], [1600, 1900]]) for (const w of [0, 1]) { const d = await play(src, x, y, w, c); near(d[0] + d[1], 0, 0.02, '沒設過 ⇒ 對稱'); if (O) assert.deepEqual(d, await play(O, x, y, w, c)); }
  },
  /** 贏 +30、輸 -25；分差照樣有影響；勝率一半的人每場平均多 2.5 分；定級中的人不受影響。 */
  async split(src) {
    for (const [x, y, win, lose] of [[1900, 1900, 30, -25], [1900, 1700, 26, -28.6], [1900, 1500, 22, -32]]) { near((await play(src, x, y, 0, ADJ))[0], win, 0.6, x + ' 贏 ' + y); near((await play(src, x, y, 1, ADJ))[0], lose, 0.7, x + ' 輸 ' + y); }
    const d = await play(src, 1900, 1900, 0, ADJ); near(d[0] + d[1], 5, 0.02, '一場總共多 5 分'); const again = await play(src, 1900, 1900, 1, ADJ); near(again[0], d[1], 0.001, '先算過另一個值也不會拿錯');
    const nw = [{ games: 2, rd: 200 }, {}]; assert.deepEqual((await play(src, 1500, 1500, 1, ADJ, nw))[0], (await play(src, 1500, 1500, 1, {}, nw))[0], '定級賽不變');
  },
  /** 設定：預設、夾制、只存其中一格不影響另一格。 */
  async conf(src) {
    const L = loadRanked(src, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON] }), save = async (config) => { const c = (await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/config', { config })).body.config; return [c.baseGain, c.loseGain]; };
    assert.deepEqual(await save({}), [30, 30]); assert.deepEqual(await save({ baseGain: 40 }), [40, 40], '舊後台只送一格 ⇒ 兩格一起變'); assert.deepEqual(await save({ baseGain: 30, loseGain: 30 }), [30, 30]); assert.deepEqual(await save({ loseGain: 25 }), [30, 25]); assert.deepEqual(await save({ baseGain: 35 }), [35, 25]); assert.deepEqual(await save({ loseGain: 0 }), [35, 5]); assert.deepEqual(await save({ loseGain: 999 }), [35, 100]);
  },
};

// ── Sol 6.2 複審 ─────────────────────────────────────────────────────────────
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; }, spin = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); assert.ok(i > 0 && j > i, '沒有 ' + a); return s.slice(i, j); };
const cards = (z, n) => Array.from({ length: n }, (_, i) => ({ iid: z + i, cardId: 'card-' + z + i })), board = (tag = '') => ({ id: 'g', phase: 'game-over', log: [], players: [0, 1].map((s) => ({ name: 'P' + s, hand: cards(tag + 'h' + s, 2), deck: cards(tag + 'd' + s, 2), prizes: cards(tag + 'p' + s, 2), discard: [], bench: [], active: null })) });
/** 真的 v202＋v235 回放程式；read(n)＝第 n 次讀設定時做什麼（丟錯、等待）。 */
function replayApp(src, { cfg = null, who = null } = {}) {
  const c = { now: 1e12, reads: 0, read: null, cfg, who, tag: '' }, D = class extends Date { static now() { return c.now; } }, routes = [];
  const M = { tournamentMatches: [{ _id: 'S_r1_m0', eventId: 'S', p1uid: 'U0', p2uid: 'U1', status: 'done' }], tournamentArchives: [{ _id: 'arch_S', communityEvent: false }], tournamentEvents: [], tournamentRegistrations: [] };
  const db = { collection: (n) => ({ findOne: async (f) => { if (n === 'tournamentConfig') { const k = ++c.reads, v = structuredClone(c.cfg); if (c.read) await c.read(k); return v; } return structuredClone(M[n].find((d) => d._id === f._id) || null); }, find: (f) => ({ toArray: async () => [], limit: () => ({ toArray: async () => [] }), project() { return this; }, sort() { return this; } }), updateOne: async (_f, u) => { c.cfg = { ...(c.cfg || {}), ...u.$set }; if (c.saved) await c.saved(); return {}; } }) };
  const app = { locals: { _readonlyStatsAllowed: (r) => r.headers.authorization === 'Bearer muse' }, get: (p, h) => routes.push(['GET', p, h]), post: (p, h) => routes.push(['POST', p, h]) };
  new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'ZL', 'Date', cut(src, '    // >>> v202-replay-opp-lock\n', '    // <<< v202-replay-opp-lock\n') + cut(src, '    // >>> v235-tourn-replay-mask', '    // <<< v235-tourn-replay-mask') + '\nconst _rsZlib = ZL; const _rsGzip = (t) => new Promise((ok) => ZL.gzip(Buffer.from(t), (e, o) => ok(o)));\n')(app, db, async (q) => { const u = (q.headers.authorization || '').slice(7); return u ? { uid: u, email: u + '@x', verified: true } : { error: 'x', code: 401 }; }, (id) => !!id && id.uid === 'admin', { gunzip, gzip }, D);
  const core = { '/api/tournament/replay': () => ({ meta: { matchId: 'q' }, finalLog: [], finalState: board(c.tag), snapshots: [{ turn: 1, state: board(c.tag) }] }), '/api/replay/tourn-steps': () => ({ replayStepsApi: 1, batches: [gzipSync(Buffer.from(JSON.stringify([{ turn: 1, mark: c.tag, state: board(c.tag) }]))).toString('base64')] }), '/api/tournament/state': () => ({ gameState: board(c.tag), version: 9, seats: ['U0', 'U1'] }), '/api/tournament/spectate/state': () => ({ gameState: board(c.tag), version: 9 }) };
  const hit = async (method, path, as, reqBody) => { const chain = [...routes.filter((r) => r[0] === method && r[1] === path).map((r) => r[2]), ...(method === 'GET' && core[path] ? [(_q, res) => res.json(core[path]())] : [])], out = { code: 200, body: null }; await new Promise((ok) => { const res = { statusCode: 200, status(n) { this.statusCode = n; return this; }, set() { return this; }, setHeader() {}, json(o) { out.code = this.statusCode; out.body = structuredClone(o); ok(); return this; } }, req = { method, path, originalUrl: path, query: path.includes('state') ? { room: 'mr_S_r1_m0' } : { matchId: 'S_r1_m0' }, headers: as ? { authorization: 'Bearer ' + as } : {}, body: reqBody }; const run = (i) => { if (chain[i]) Promise.resolve(chain[i](req, res, () => run(i + 1))).catch((e) => { out.code = 500; out.body = { error: e.message }; ok(); }); }; run(0); }); return out; };
  const steps = (o) => o.body.batches.flatMap((x) => JSON.parse(gunzipSync(Buffer.from(x, 'base64')).toString()));
  const sees = (r) => { const s = JSON.stringify(r.body.batches ? steps(r) : r.body); return [0, 1].map((i) => s.includes('card-' + c.tag + 'h' + i)); };
  return { c, hit, steps, sees, all: async (as) => { const o = []; for (const p of Object.keys(core)) o.push(sees(await hit('GET', p, as)).join()); return o; } };
}
const OPENALL = Array(4).fill('true,true'), MASKED = Array(4).fill('false,false');
/** 設定平常讀到一次就一直用；測試裡讓它會過期，才卡得住「讀設定」那一步。 */
const stale = (src) => { const a = '(_rkCfgOk || now - _rkCfgAt < 30000)'; assert.equal(src.split(a).length, 2); return src.replace(a, '(now - _rkCfgAt < 30000)'); };
/** 積分賽輪詢：同一個帳號 A、B 兩個分頁；A 的輪詢卡在讀資料庫時 A 取消。 */
async function polls(src, coll) {
  for (const path of ['ranked-match/poll', 'casual-match/queue-poll']) for (const old of [false, true]) {
    let g = null, hit = null; const L = loadRanked(stale(src), base({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false } }], rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1690, { games: 20 })], friends: [] }), { with185: true, fault: async (n) => { if (g && n === coll) { const x = g; g = null; hit.open(); await x.p; } } });
    const go = (p, b = {}, n = 1) => L.callAs(U(n), 'POST /api/' + p, { deckEntries: DECK, name: '名' + n, ...b }, '9.0.0.' + n), T = 'tabtabtab', A = old ? {} : { cid: T + 'A-1' }, wrap = (b) => (path.includes('queue') ? { casual: b, ranked: b } : b), rk = (r) => (path.includes('queue') ? r.body.ranked : r.body);
    await go('ranked-match/join', A); if (!old) await go('ranked-match/join', { cid: T + 'B-1' }); const e = L.api._rqQueue.get('u1'); assert.ok(e); e.lastSeen -= 5000; const seen = e.lastSeen;
    if (coll === 'rankedSeasons') L.api.__seasonReset(); else L.api.__cfgAge(); const G = gate(); hit = gate(); g = G;
    const p = go(path, wrap(A)); const real = await Promise.race([hit.p.then(() => true), spin(200).then(() => false)]); assert.ok(real, '要真的卡在讀 ' + coll); if (!old) await go('ranked-match/leave', A); G.open(); const r = await p;
    if (old) { assert.equal(rk(r).state, 'searching', '沒帶代號的舊網頁照舊'); assert.ok(L.api._rqQueue.get('u1').lastSeen > seen); continue; }
    assert.equal(rk(r).state, 'idle', path + '：取消後不可以看到別的分頁的排隊'); assert.equal(L.api._rqQueue.get('u1').lastSeen, seen, '不可以替別的分頁更新時間'); assert.equal(rk(await go(path, wrap({ cid: T + 'B-1' }))).state, 'searching', 'B 照常');
  }
}
/** 真的建房中介層＋核心原語義（有就蓋掉、每一步都要等資料庫）。 */
function roomApp(src) {
  const c = { reads: 0, dels: 0, writes: 0, down: false, onWrite: null, slowDel: null, hold: null }, rooms = new Map(); let msgs = [];
  const core = async (req, res) => { const code = req.originalUrl.split('/').pop().toUpperCase(); if (req.headers.authorization === 'Bearer bad') return res.status(401).json({ error: 'x' }); await spin(2); if (req.method === 'GET') { const r = rooms.get(code); return r ? res.json({ room: structuredClone(r) }) : res.status(404).json({ error: 'room not found' }); }
    const { data, expectedVersion: v } = req.body, cur = rooms.get(code); if (c.hold) await c.hold; if (v !== undefined && cur?._version !== v) return res.status(409).json({ conflict: true }); const d = { createdAt: Date.now(), ...(rooms.get(code) || {}), _id: code, ...structuredClone(data), _version: (v ?? 0) + 1, updatedAt: Date.now() }; rooms.set(code, d); c.writes++; if (c.onWrite) c.onWrite(code); return res.json({ ok: true, version: d._version, room: structuredClone(d) }); };
  const stack = [{ handle() {} }, { route: {}, handle: core }], app = { _router: { stack }, use: (f) => stack.push({ handle: f }) };
  const db = { collection: (n) => ({ findOne: async ({ _id }) => { c.reads++; await spin(2); if (c.down) throw new Error('db'); return structuredClone(rooms.get(_id) || null); }, deleteMany: async ({ roomCode, createdAt }) => { c.dels++; if (c.slowDel) await c.slowDel; msgs = msgs.filter((m) => m.roomCode !== roomCode || (createdAt && !(m.createdAt < createdAt.$lt))); } }) };
  new Function('app', 'db', 'console', cut(src, '    // >>> v225-room-create-fresh', '    // <<< v225-room-create-fresh'))(app, db, QUIET);
  const put = (code, body, auth = 'Bearer x') => new Promise((ok) => { const res = { code: 200, status(n) { this.code = n; return this; }, json(o) { ok({ code: this.code, body: o }); return this; } }, req = { method: 'PUT', originalUrl: '/api/rooms/' + code, body, headers: { authorization: auth } }; const run = async (i) => { const l = stack[i]; if (!l) return; if (l.route) return l.handle(req, res); if (l.handle.length < 3) return run(i + 1); await l.handle(req, res, () => run(i + 1)); }; run(0); });
  const mk = (host, x = {}) => ({ data: { status: 'lobby', gameState: null, hostUid: host, seats: [{ uid: host }, {}], ...x } });
  return { c, rooms, put, mk, say: (code, text, at = Date.now()) => msgs.push({ roomCode: code, text, createdAt: at }), msgs: () => msgs.map((m) => m.text) };
}
const DAY = 86400000, em = (n) => 'p' + n + '@x.com';
/** 太久沒打的扣分：真的背景工作；每次查詢讀了幾筆都記下來。 */
function decay(src, players, extra = {}, config = {}) {
  const c = { now: NOW + 4 * DAY }, D = class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } }, n = { finds: 0, max: 0, docs: 0, one: 0, upd: 0 };
  const M = makeDb({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, decayEnabled: true, decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30, decaySince: NOW - 100 * DAY, ...config } }], rankedSeasons: [SEASON], rankedPlayers: players, ...extra }), { app } = makeApp();
  const db = { ...M.db, collection: (k) => { const x = M.db.collection(k); if (k !== 'rankedPlayers') return x; const wrap = (cur) => ({ sort: (s) => { cur.sort(s); return wrap(cur); }, limit: (l) => { cur.limit(l); return wrap(cur); }, toArray: async () => { const l = await cur.toArray(); n.finds++; n.docs += l.length; n.max = Math.max(n.max, l.length); return l; } }); return { ...x, find: (f, o) => wrap(x.find(f, o)), findOne: async (...a) => { n.one++; return x.findOne(...a); }, updateOne: async (...a) => { n.upd++; return x.updateOne(...a); } }; } };
  const exp = ['_rkGetConfig', '_rkRewardSweep', '_rkSettleSeason'], api = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL', profHelpers(src) + flowSrc(src) + "function _cmNick(s) { return String(s || '玩家'); }\n" + block(src, 'v190-ranked', 15000) + block(src, 'v191-ranked-queue', 8000) + '\nreturn {' + exp.join(',') + '};')(app, db, async () => null, () => false, () => 0, (f) => setImmediate(f), () => null, new Map(), new Map(), QUIET, D, 'playerProfiles');
  return { c, n, data: M.data, cfg: () => api._rkGetConfig(), left: () => M.data.rankedPlayers.filter((p) => !p.decay).length, sweep: async () => { Object.assign(n, { finds: 0, max: 0, docs: 0, one: 0, upd: 0 }); return api._rkRewardSweep(await api._rkGetConfig()); }, end: async (s) => api._rkSettleSeason(s, await api._rkGetConfig(), c.now, 'a') };
}
const idle = (n, rating, x = {}) => P(n, rating, { games: 40, lastPlayedAt: NOW, lastScoredAt: NOW, ...x });
Object.assign(C, {
  /** 設定讀不到 ⇒ 網站賽也先遮（冷啟動、過期的公開設定都一樣）；參賽者、管理員、小秘書照舊；恢復後馬上正常。沒有設定 ⇒ 網站賽照舊公開。 */
  async readFail(src) {
    const ok = replayApp(src); assert.deepEqual(await ok.all(), OPENALL, '沒有設定過 ⇒ 網站賽公開');
    const x = replayApp(src, { cfg: { site: false, comm: false } }); x.c.read = () => { throw new Error('db'); }; assert.deepEqual(await x.all(), MASKED, '冷啟動讀不到'); assert.deepEqual((await x.all('admin')), OPENALL); assert.deepEqual(await x.all('muse'), OPENALL); assert.deepEqual((await x.all('U0')).slice(0, 2), ['true,false', 'true,false']); assert.deepEqual((await x.all('U1')).slice(0, 3), ['false,true', 'false,true', 'true,true'], '參賽者的終局房間照舊');
    x.c.cfg = { site: true, comm: true }; x.c.read = null; assert.deepEqual(await x.all(), OPENALL, '恢復後馬上正常');
    const y = replayApp(src, { cfg: { site: true, comm: true } }); assert.deepEqual(await y.all(), OPENALL); y.c.now += 9000; y.c.read = () => { throw new Error('db'); }; assert.deepEqual(await y.all(), OPENALL, '10 秒內不重讀'); y.c.now += 2000; assert.deepEqual(await y.all(), MASKED, '過期的公開設定不可以沿用');
    assert.equal((await y.hit('GET', '/api/replay/admin/open', 'admin')).code, 500, '後台讀不到要說讀不到，不可以顯示預設值');
  },
  /** 同時 8 個請求只讀一次；存檔前就開始的讀取，存檔後不可以蓋回去、也不可以拿來用。 */
  async readRace(src) {
    const x = replayApp(src, { cfg: { site: false } }); const g = gate(); x.c.read = () => g.p; const all = Array.from({ length: 8 }, () => x.hit('GET', '/api/tournament/replay')); await spin(); g.open(); for (const r of await Promise.all(all)) assert.deepEqual(x.sees(r), [false, false]); assert.equal(x.c.reads, 1, '合併成一次');
    const y = replayApp(src, { cfg: { site: true } }), h = gate(); y.c.read = (k) => (k === 1 ? h.p : null); const slow = y.hit('GET', '/api/tournament/replay'); await spin(); const s = await y.hit('POST', '/api/replay/admin/open', 'admin', { site: false }); assert.deepEqual([s.code, s.body.site], [200, false]);
    h.open(); assert.deepEqual(y.sees(await slow), [false, false], '舊的讀取不可以拿來用'); assert.deepEqual(await y.all(), MASKED, '也不可以蓋掉新設定');
    const z = replayApp(src, { cfg: { site: true } }); await z.all(); z.c.saved = () => { throw new Error('逾時'); }; assert.equal((await z.hit('POST', '/api/replay/admin/open', 'admin', { site: false })).code, 500); assert.deepEqual(await z.all(), MASKED, '寫入結果不明 ⇒ 重讀');
  },
  /** 重賽沿用同一個編號 ⇒ 逐動作回放是新的那一局；同一份資料照舊共用；不同視角分開。 */
  async steps(src) {
    const x = replayApp(src, { cfg: { site: false } }), get = async (as) => x.hit('GET', '/api/replay/tourn-steps', as), S = '/api/replay/tourn-steps'; x.c.tag = '1'; const a = await get(), a2 = await get(); assert.equal(x.steps(a)[0].mark, '1'); assert.equal(a.body.batches[0], a2.body.batches[0]);
    x.c.tag = '2'; const b = await get(); assert.equal(x.steps(b)[0].mark, '2', '重賽後不可以拿到舊的那一局'); assert.deepEqual(x.sees(b), [false, false]); assert.deepEqual(x.sees(await get('U0')), [true, false]); assert.deepEqual(x.sees(await get('U1')), [false, true]); assert.ok(S);
    let n = 0; const run = cut(src, '    const _trmSteps = new Map();', '    /** 包住 res.json'), api = new Function('_rsZlib', '_rsGzip', '_trmState', run + '\nreturn { f: _trmStepBatches, m: _trmSteps };')({ gunzip: (...q) => { n++; return gunzip(...q); } }, async (t) => gzipSync(Buffer.from(t)), (v) => v), one = (i) => [gzipSync(Buffer.from(JSON.stringify([{ i, state: null }]))).toString('base64')];
    await Promise.all(Array.from({ length: 10 }, () => api.f('m', -1, one(1)))); assert.equal(n, 1, '同一份只解一次'); for (let i = 0; i < 60; i++) await api.f('m', -1, one(i)); assert.ok(api.m.size <= 20, '最多 20 份');
  },
  /** 輪詢卡在讀設定、讀賽季時那個分頁取消了。 */
  pollCfg: (src) => polls(src, 'rankedConfig'), pollSeason: (src) => polls(src, 'rankedSeasons'),
  /** 讀設定的期間取消、而且積分賽剛好關掉 ⇒ 不可以把別的分頁移出排隊。 */
  async pollOff(src) {
    let g = null; const hit = gate(), L = loadRanked(stale(src), base({ rankedConfig: [structuredClone(CFG_OPEN)], rankedPlayers: [P(1, 1700)] }), { fault: async (n) => { if (g && n === 'rankedConfig') { const x = g; g = null; hit.open(); await x.p; } } }), go = (p, b) => L.callAs(U(1), 'POST /api/ranked-match/' + p, { deckEntries: DECK, name: '名', ...b }), A = { cid: 'tabtabtabA-1' };
    await go('join', A); await go('join', { cid: 'tabtabtabB-1' }); L.api.__cfgAge(); L.data.rankedConfig[0].config.enabled = false; const G = gate(); g = G; const p = go('poll', A); await hit.p; await go('leave', A); G.open(); assert.equal((await p).body.state, 'idle'); assert.ok(L.api._rqQueue.has('u1'), '關掉的分頁不可以動別的分頁的排隊');
  },
  /** 兩邊一起查：等積分賽那邊時，一般對戰這一輪取消了。 */
  async pollBoth(src) {
    let g = null; const hit = gate(), L = loadRanked(src, base({ rankedConfig: [CFG_OPEN], rankedPlayers: [P(1, 1700)], friends: [] }), { with185: true, fault: async (n) => { if (g && n === 'rankedSeasons') { const x = g; g = null; hit.open(); await x.p; } } }), go = (p, b) => L.callAs(U(1), 'POST /api/' + p, { deckEntries: DECK, name: '名', ...b }), A = { cid: 'tabtabtabA-1' };
    await go('casual-match/join', A); await go('ranked-match/join', A); L.api.__seasonReset(); const G = gate(); g = G; const p = go('casual-match/queue-poll', { casual: A, ranked: A }); await hit.p; await go('casual-match/leave', A); G.open(); const r = (await p).body; assert.deepEqual([r.state, r.ranked.state], ['idle', 'searching']);
  },
  /** 接受配對、讀設定的期間分頁取消 ⇒ 不回別的分頁的狀態。 */
  async view(src) {
    let g = null; const hit = gate(), L = loadRanked(stale(src), base({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false } }], rankedPlayers: [P(1, 1700), P(2, 1700)] }), { fault: async (n) => { if (g && n === 'rankedConfig') { const x = g; g = null; hit.open(); await x.p; } } }), go = (n, p, b) => L.callAs(U(n), 'POST /api/ranked-match/' + p, { deckEntries: DECK, name: '名' + n, ...b }, '9.0.0.' + n), A = { cid: 'tabtabtabA-1' };
    await go(1, 'join', A); await go(1, 'join', { cid: 'tabtabtabB-1' }); const m = (await go(2, 'join', {})).body; assert.equal(m.state, 'found'); L.api.__cfgAge(); const G = gate(); g = G; const p = go(1, 'accept', { ...A, matchId: '別場', accept: true }); await hit.p; await go(1, 'leave', A); G.open(); assert.equal((await p).body.state, 'idle'); assert.equal((await go(1, 'poll', { cid: 'tabtabtabB-1' })).body.state, 'found');
  },
  /** 等待途中分頁取消、接著讀取失敗或配對已變 ⇒ 錯誤回應裡也不可以有別的分頁的配對。 */
  async view2(src) {
    let g = null, bad = false; const hit = gate(), L = loadRanked(src, base({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false } }], rankedPlayers: [P(1, 1700), P(2, 1700)], friends: [] }), { with185: true, fault: async (n) => { if (g && n === g.coll) { const x = g; g = null; hit.open(); await x.p; if (bad) throw new Error('db'); } } }), go = (n, p, b) => L.callAs(U(n), 'POST /api/ranked-match/' + p, { deckEntries: DECK, name: '名' + n, ...b }, '9.0.0.' + n), A = { cid: 'tabtabtabA-1' }, B = { cid: 'tabtabtabB-1' };
    await go(1, 'join', A); await go(1, 'join', B); const m = (await go(2, 'join', {})).body.matchId; assert.ok(m); L.api.__seasonReset(); const G = gate(); g = { p: G.p, coll: 'rankedSeasons' }; bad = true; const p = go(1, 'accept', { ...A, matchId: m, accept: true }); await hit.p; await go(1, 'leave', A); G.open(); const r = await p; assert.equal(r.body.state, 'idle', JSON.stringify(r.body)); assert.ok(!JSON.stringify(r.body).includes(m)); assert.equal((await go(1, 'poll', B)).body.state, 'found');
    // 一般對戰：回報房間時讀不到房間、分頁也關了
    const c = (n, p2, b) => L.callAs(U(n), 'POST /api/casual-match/' + p2, { deckEntries: DECK, name: '名' + n, ...b }, '9.0.0.' + n); bad = false; let host = 0, mid = ''; for (let i = 0; i < 40 && host !== 3; i++) { await c(3, 'join', A); mid = (await c(4, 'join', {})).body.matchId; await c(3, 'accept', { ...A, matchId: mid, accept: true }); const s = (await c(4, 'accept', { matchId: mid, accept: true })).body.state; host = s === 'host' ? 4 : 3; if (host !== 3) { await c(4, 'leave', {}); await c(3, 'leave', {}); A.cid = 'tabtabtabA-' + (i + 2).toString(36); } }
    assert.equal(host, 3); const h2 = gate(); g = { get p() { h2.open(); return G2.p; }, coll: 'rooms' }; const G2 = gate(), q = c(3, 'room', { ...A, matchId: mid, roomCode: 'ABCDEF' }); await h2.p; await c(3, 'join', { cid: 'tabtabtabC-1' }); await c(3, 'leave', A); G2.open(); const x = await q; assert.equal(x.code, 409); assert.equal(x.body.state, 'idle', JSON.stringify(x.body));
  },
  /** 兩位房主同時抽到同一個房號 ⇒ 只有一間成立，另一位換房號；順序怎麼交錯都一樣。 */
  async room(src) {
    const x = roomApp(src), [a, b] = await Promise.all([x.put('AAAA', x.mk('u1')), x.put('AAAA', x.mk('u2'))]); assert.deepEqual([a.code, b.code], [200, 409]); assert.equal(b.body.conflict, true); assert.equal(x.rooms.get('AAAA').hostUid, 'u1'); assert.deepEqual([x.c.writes, x.c.dels], [1, 1]);
    assert.equal((await x.put('AAAA', x.mk('u2'))).code, 409, '之後也一樣'); assert.deepEqual((await Promise.all(['BBBB', 'CCCC'].map((r, i) => x.put(r, x.mk('v' + i))))).map((r) => r.code), [200, 200], '不同房號互不影響');
    const bad = await x.put('DDDD', x.mk('u3'), 'Bearer bad'); assert.equal(bad.code, 401); assert.equal((await x.put('DDDD', x.mk('u4'))).code, 200, '沒通過驗證的不佔住房號');
    x.c.down = true; const d = await x.put('EEEE', x.mk('u5')); assert.equal(d.code, 503); assert.ok(d.body.error); assert.equal(x.rooms.has('EEEE'), false); x.c.down = false; assert.equal((await x.put('EEEE', x.mk('u5'))).code, 200, '恢復後同一個房號照常');
  },
  /** 同一位房主重送：不當成撞號、不再寫一次（不會蓋掉剛坐進來的對手）；同時送兩份也只寫一次。 */
  async resend(src) {
    const x = roomApp(src), [a, b] = await Promise.all([x.put('AAAA', x.mk('u1')), x.put('AAAA', x.mk('u1'))]); assert.deepEqual([a.code, b.code, a.body.ok, b.body.ok, b.body.version, b.body.room._version, b.body.room.hostUid], [200, 200, true, true, 1, 1, 'u1']); assert.equal(x.c.writes, 1);
    // 重送查到「還沒人動過」之後、寫入之前，對手坐進來了
    const y = roomApp(src); await y.put('AAAA', y.mk('u1')); const h = gate(); y.c.hold = h.p; const p = y.put('AAAA', y.mk('u1')); await spin(); y.c.hold = null; const j = await y.put('AAAA', { data: { seats: [{ uid: 'u1' }, { uid: 'u2' }] }, expectedVersion: 1 }); assert.equal(j.code, 200); h.open(); await p; assert.equal(y.rooms.get('AAAA').seats[1].uid, 'u2', '對手的座位不可以被重送蓋掉'); assert.equal(y.rooms.get('AAAA')._version, 2);
    assert.equal((await y.put('AAAA', y.mk('u1'))).code, 409, '已經有人動過 ⇒ 換房號'); assert.equal((await roomApp(src).put('ZZZZ', y.mk('u1'), 'Bearer bad')).code, 401);
  },
  /** 殘留的聊天清掉，新房間一出現就說的話留著；對戰中的寫入零查詢。 */
  async chat(src) {
    const x = roomApp(src); x.say('AAAA', '舊聊天', Date.now() - 1000); x.say('BBBB', '別間', 1); const g = gate(); x.c.slowDel = g.p; x.c.onWrite = () => x.say('AAAA', '剛說的話'); const p = x.put('AAAA', x.mk('u1')); await spin(); g.open(); assert.equal((await p).code, 200); assert.deepEqual(x.msgs(), ['別間', '剛說的話']);
    x.c.onWrite = null; x.c.reads = x.c.dels = 0; assert.equal((await x.put('AAAA', { data: { status: 'playing', gameState: {} }, expectedVersion: 1 })).code, 200); assert.deepEqual([x.c.reads, x.c.dels], [0, 0]);
  },
  /** 扣分：一次的讀寫有上限、每個人都輪得到、不重扣。 */
  async load(src) {
    const N = 1000, L = decay(src, Array.from({ length: N }, (_, i) => idle(i + 1, 2100 + (i % 7)))); let runs = 0; const top = { docs: 0, max: 0, ops: 0 };
    while (L.left() && runs < 20) { await L.sweep(); runs++; top.docs = Math.max(top.docs, L.n.docs); top.max = Math.max(top.max, L.n.max); top.ops = Math.max(top.ops, L.n.one + L.n.upd); } assert.equal(L.left(), 0, '不漏'); assert.ok(top.max <= 300, '一次讀進記憶體的人數 ' + top.max); assert.ok(top.docs <= 6000 && top.ops <= 1200, JSON.stringify(top));
    assert.ok(L.data.rankedPlayers.every((p, i) => p.rating === 2100 + (i % 7) - 60 && p.adjustments.length === 1), '每人剛好兩天'); for (let i = 0; i < 3; i++) await L.sweep(); assert.ok(L.data.rankedPlayers.every((p) => p.ver === 4), '不重扣'); console.log(`      1,000 人：${runs} 次做完，單次最多讀 ${top.docs} 人、${top.ops} 次讀寫、一頁 ${top.max} 人`);
  },
  /** 前面一大群一直不能扣（保留中、正在結算）⇒ 後面的人照樣輪得到；解除後前面的也補得到。 */
  async starve(src) {
    const front = Array.from({ length: 400 }, (_, i) => idle(i + 1, 3000 - i)), L = decay(src, [...front, idle(900, 2000)], { rankedMatches: front.map((p, i) => ({ _id: 'q' + i, status: 'pending', seasonId: 's1', a: p.email, b: 'z' })) }), last = () => L.data.rankedPlayers.at(-1).rating; for (let i = 0; i < 4; i++) await L.sweep(); assert.equal(last(), 1950, '後面的人要輪得到'); assert.equal(L.data.rankedPlayers[0].rating, 3000);
    L.data.rankedMatches = []; for (let i = 0; i < 5; i++) await L.sweep(); assert.equal(L.left(), 0);
  },
  /** 扣分還沒掃完一輪 ⇒ 獎勵先不入帳（不然還沒輪到的人該扣的天數會被免掉）；掃完就入帳；關掉扣分也不會卡住獎勵。 */
  async rewardAfter(src) {
    const mk = () => decay(src, [...Array.from({ length: 500 }, (_, i) => idle(i + 1, 3000 - i)), idle(900, 2100)], { rankedRewards: [{ _id: 'a|' + em(900), seasonId: 's1', email: em(900), eventName: 'e', place: 'champion', points: 5, status: 'pending', finishedAt: NOW }] }, { tournRewardEnabled: true, rewardSince: 1 }), last = (L) => L.data.rankedPlayers.at(-1).rating;
    const L = mk(); await L.sweep(); assert.equal(L.data.rankedRewards[0].status, 'pending'); for (let i = 0; i < 3; i++) await L.sweep(); assert.equal(last(L), 2045, '扣 60 再加 5'); const M = mk(); await M.sweep(); const cfg = await M.cfg(); cfg.decayEnabled = false; await M.sweep(); assert.equal(M.data.rankedRewards[0].status, 'applied', '中途關掉扣分 ⇒ 獎勵照常');
  },
  /** 季末結算：一次全部做完（跨頁、同分）；有人沒做完就擋下。 */
  async season(src) {
    const s = { ...SEASON, endAt: NOW + 4 * DAY, endedEarly: true }, all = () => Array.from({ length: 640 }, (_, i) => idle(i + 1, 2100)); let L = decay(src, all()); L.data.rankedSeasons[0] = { ...s }; L.c.now = NOW + 20 * DAY; const r = await L.end(s); assert.equal(r.ok, true, JSON.stringify(r)); assert.ok(L.data.rankedPlayers.every((p) => p.rating === 2040), '算到賽季結束那一刻、每個人都扣到'); assert.ok(L.n.max <= 300, '季末也是一頁一頁讀');
    L = decay(src, all(), { rankedMatches: [{ _id: 'q', status: 'pending', seasonId: 's1', a: em(630), b: 'z' }] }); L.data.rankedSeasons[0] = { ...s }; L.c.now = NOW + 20 * DAY; const x = await L.end(s); assert.equal(x.ok, false); assert.match(x.error, /還有太久沒打的扣分沒有做完/);
  },
});
await t('A 沒設過就和以前一樣', () => C.same(SRV));
await t('B 贏 30 輸 25：加減表、分差、定級賽', () => C.split(SRV));
await t('C 後台可調、亂填會夾制', () => C.conf(SRV));
await t('R1 回放設定讀不到 ⇒ 遮住（完整、逐動作、已結束的房間）；沒有設定 ⇒ 照舊', () => C.readFail(SRV));
await t('R2 同時的讀取合併成一次；存檔前的舊讀取不會蓋掉新設定', () => C.readRace(SRV));
await t('K 重賽沿用同一個編號 ⇒ 逐動作回放是新的那一局', () => C.steps(SRV));
await t('Q1 輪詢卡在讀設定時分頁取消', () => C.pollCfg(SRV));
await t('Q1b 同時積分賽關掉 ⇒ 不動別的分頁的排隊', () => C.pollOff(SRV));
await t('Q2 輪詢卡在讀賽季時分頁取消', () => C.pollSeason(SRV));
await t('Q3 兩邊一起查時一般對戰那一輪取消', () => C.pollBoth(SRV));
await t('Q4 接受配對時讀設定的期間取消', () => C.view(SRV));
await t('Q5 等待途中取消、又讀取失敗 ⇒ 錯誤回應也不帶別的分頁的配對', () => C.view2(SRV));
await t('N1 兩位房主同時抽到同一個房號', () => C.room(SRV));
await t('N2 同一位房主重送建房', () => C.resend(SRV));
await t('N3 只清建房之前的聊天；對戰中零查詢', () => C.chat(SRV));
await t('W1 扣分一次的讀寫有上限、不漏不重', () => C.load(SRV));
await t('W2 前面的人一直不能扣也輪得到後面', () => C.starve(SRV));
await t('W4 扣分掃完一輪才入帳獎勵', () => C.rewardAfter(SRV));
await t('W3 季末結算一次做完', () => C.season(SRV));
await t('D 後台有兩格', () => { assert.ok(/\['baseGain','定級後：贏同分的對手加幾分[^']*',5,100,1\], \['loseGain','定級後：輸同分的對手扣幾分[^']*',5,100,1\]/.test(ADM)); assert.ok(ADM.includes("'baseGain','loseGain','gapWeight'")); });
await t('Y HEAD-FAIL：v6.767', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6768 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(b.ok); for (const k of Object.keys(C).filter((x) => !['same', 'season', 'starve'].includes(x))) { let tm; const stuck = new Promise((_, no) => { tm = setTimeout(() => no(new Error('卡住')), 4000); }); await assert.rejects(() => Promise.race([C[k](normEol(b.out)), stuck]), undefined, k); clearTimeout(tm); }
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRV.split(a).length - 1, 1, '錨點不唯一：' + name); let tm; const stuck = new Promise((_, no) => { tm = setTimeout(() => no(new Error('卡住')), 4000); }); try { await Promise.race([C[k](SRV.replace(a, () => b)), stuck]); alive.push(name); } catch { /* 預期 */ } finally { clearTimeout(tm); } };
  await mut('輸贏弄反', 'score === 1 ? cfg.baseGain : cfg.loseGain', 'score === 1 ? cfg.loseGain : cfg.baseGain', 'split'); await mut('輸還是用贏的', 'score === 1 ? cfg.baseGain : cfg.loseGain', 'cfg.baseGain', 'split'); await mut('只記一個值', 'if (_rkFloorMemo.has(gain)) return _rkFloorMemo.get(gain);', 'if (_rkFloorMemo.size) return [..._rkFloorMemo.values()][0];', 'split');
  await mut('沒設過就用 30', 'r.loseGain == null ? out.baseGain : r.loseGain', 'r.loseGain == null ? 30 : r.loseGain', 'same'); await mut('不夾制', '_rkClampInt(r.loseGain == null ? out.baseGain : r.loseGain, 5, 100, out.baseGain)', '(r.loseGain == null ? out.baseGain : r.loseGain)', 'conf');
  await mut('舊後台只改一格就不對稱', 'if (patch.loseGain == null && cur.loseGain === cur.baseGain) cfg.loseGain = cfg.baseGain;', '', 'conf');
  await mut('讀不到就當沒設定', "tournReplayOpenRead().catch(() => ({ site: false, comm: false }))", "tournReplayOpenRead().catch(() => ({ ...TRM_DEFAULT }))", 'readFail'); await mut('讀不到沿用舊的', "        try { doc = await rd; } finally {", "        try { doc = await rd; } catch (e) { if (_trmCfg) return _trmCfg; throw e; } finally {", 'readFail'); await mut('不合併讀取', 'rd = _trmRead || (_trmRead =', 'rd = (_trmRead =', 'readRace'); await mut('舊讀取照用', 'if (gen !== _trmGen) continue;', '', 'readRace'); await mut('存檔後不換版本', 'const _trmBump = () => { _trmGen++; _trmCfg = null; _trmRead = null; };', 'const _trmBump = () => {};', 'readRace');
  await mut('快取只看包數', "batches.map((b) => String(b).length + ':' + String(b).slice(-12)).join(',')", 'batches.length', 'steps'); await mut('不分視角', "matchId + '|' + seat + '|' + batches.map", "matchId + '|' + batches.map", 'steps'); await mut('沒有上限', 'if (_trmSteps.size >= 20) _trmSteps.clear();', '', 'steps');
  await mut('讀設定後不看', "if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.36（Sol P2）", '//', 'pollOff'); await mut('讀賽季後不看', 'if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.36 讀賽季期間取消也一樣', '', 'pollSeason'); await mut('一般對戰那邊不看', 'if (!_cmFlow.live(me.uid, cb)) casual = _cmIdle();', '', 'pollBoth'); await mut('讀設定後照樣回', 'return _rqFlow.live(uid, body) ? _rqView(uid, cfg, now) : _rqIdle();', 'return _rqView(uid, cfg, now);', 'view');
  await mut('讀賽季失敗照樣回', "const _again = (error) => (_rqFlow.live(me.uid, body) ? res", 'const _again = (error) => (true ? res', 'view2'); await mut('一般建房回報照樣回', 'const _v = () => (_cmFlow.live(me.uid, body) ? _cmView(me.uid, now) : _cmIdle());', 'const _v = () => _cmView(me.uid, now);', 'view2'); await mut('沒掃完就入帳', 'if (!season && !err && _rkDcAt) return 0;', '', 'rewardAfter'); await mut('關掉後位置沒清', 'if (view) cfg = view.cfg; else _rkDcAt = null;', 'if (view) cfg = view.cfg;', 'rewardAfter');
  await mut('不佔住房號', '        _rcBusy.set(code, me);\n', '', 'room'); await mut('做完不放開', 'end = (o) => { me.done(); return send(o); };', 'end = (o) => send(o);', 'room'); await mut('查不到就放行', "return res.status(503).json({ error: '建立房間失敗，請再試一次' });", '', 'room'); await mut('同房主也當撞號', 'if (!host || k.host !== host) return taken(null);', 'return taken(null);', 'resend'); await mut('重送照寫', "          req.method = 'GET';\n", '', 'resend'); await mut('聊天全清', ', createdAt: { $lt: t0 } }', ' }', 'chat');
  await mut('不接著讀', 'if (!season && !st.end) _rkDcAt = st;', '', 'starve'); await mut('同分的漏掉', '$lte: st.last }', '$lt: st.last }', 'season'); await mut('季末只做一批', 'if (!season || st.end) break;', 'break;', 'season'); await mut('一次讀完', '.sort({ rating: -1 }).limit(RK_DC_PAGE).toArray();\n        if (l.length', '.sort({ rating: -1 }).toArray();\n        if (l.length', 'load');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.768（贏和輸分開設）：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
