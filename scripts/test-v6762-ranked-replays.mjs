#!/usr/bin/env node
// v6.762 守衛：積分賽整場紀錄保存＋小秘書唯讀讀取（server v2.31，站長 2026-12-25）。
//   A 要不要上傳　B 上傳的把關與存法　C 玩家讀不到　D 小秘書列表與單場　E 換賽制與刪除　F 前端　G 主機唯讀程式　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import http from 'node:http';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { CFG_OPEN, P, U, ADMIN, ROOM, PAIRING, NOW, base, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load as loadPages } from './lib/ranked-player-harness-v6743.mjs';
import { mountWorkspace, openWorkspaceTab } from './lib/admin-workspace-fixture.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '644790be6e5ae7e09f7e8bd2d9fbe17576f9c06a';   // v6.761
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8')), SRC = rd('oracle-admin/server_admin_patch.js'), PAGE = rd('src/routes/game/+page.svelte');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 800)); fail++; } }
const GZ = gzipSync(Buffer.from(JSON.stringify({ format: 'ptcg-tw-sim-replay', meta: { gameId: 'g1' }, finalLog: [], finalState: {}, snapshots: Array.from({ length: 40 }, (_, i) => ({ turn: i, n: Math.sin(i) })) })));
const DA = 'one:4,x:56', DB = 'two:4,x:56';
let marks = ['H', 'I', 'J'], body = GZ, reads = 0;
globalThis.TENG = { getCardPolicy: () => ({ allowedMarks: marks, lockedSets: [] }) };
globalThis.dprReadBody = async (req, max) => { reads++; if (body.length > max) throw new Error('too-large'); return body; };
const cfg = (o) => [{ _id: 'main', config: { ...CFG_OPEN.config, ...o } }];
/** 一場打完、還沒回報的積分賽（座位：p2 坐第 0 席 ⇒ 驗證「座位」與「配對 a／b」沒有搞混）。 */
function game(src, { config = {}, pair = {}, room = {} } = {}) {
  marks = ['H', 'I', 'J']; body = GZ; reads = 0;
  const seats = [{ uid: 'x2', email: 'p2@x.com' }, { uid: 'x1', email: 'p1@x.com' }];
  const L = loadRanked(src, base({ rankedConfig: cfg(config), rankedPlayers: [P(1, 1700), P(2, 1600)], rooms: [ROOM({ seats }, { winner: 1, turn: 9, ...room })],
    rankedPairings: [PAIRING({ seatEmails: ['p2@x.com', 'p1@x.com'], a: { email: 'p1@x.com', nick: '甲', deck: DA }, b: { email: 'p2@x.com', nick: '乙', deck: DB }, ...pair })] }));
  const c0 = L.db.collection; L.db.collection = (n) => Object.assign(c0(n), { aggregate: () => ({ toArray: async () => [{ storageStats: L.stats || {} }] }) });
  const raw = async (n, key, query = {}, headers = {}) => {   // 帶 query 的請求
    const res = { code: 200, body: null, headersSent: false, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } };
    await L.callAs(U(n), 'POST /api/ranked/report', { roomCode: 'ZZZZ' });   // 換身分（房號不在名單 ⇒ 不動資料）
    await L.routes[key]({ query, headers: { authorization: 'Bearer x', ...headers }, body: {} }, res); return res;
  };
  return { L, raw, report: (n, rp) => L.callAs(U(n), 'POST /api/ranked/report', { roomCode: 'RK12', gameId: 'g1', ...(rp ? { rp } : {}) }),
    send: (n, q = {}, h) => raw(n, 'POST /api/ranked/replay', { room: 'RK12', game: 'g1', ...q }, h), want: async (n) => (await raw(n, 'GET /api/ranked/replay-want', { room: 'RK12', game: 'g1' })).body.want,
    docs: () => [L.data.rankedReplays || [], L.data.rankedReplayData || []] };
}
const block = (src, tag) => { const a = src.indexOf('// >>> ' + tag), b = src.indexOf('// <<< ' + tag); assert.ok(a >= 0 && b > a, tag); return src.slice(a, b); };
/** 小秘書端點：真的權杖閘、節流、分類，假的集合（只認主鍵範圍）。 */
function ro(src, docs, fmt = { era: 'H', fmt: 'HIJ' }) {
  const routes = new Map(), seen = []; let now = Date.UTC(2026, 11, 26, 2); const token = 'tk-' + 'x'.repeat(40);
  const coll = (name) => ({
    find: (f, o) => { seen.push([name, 'find', f, o]); let l = (docs[name] || []).filter((d) => d._id >= f._id.$gte && d._id < f._id.$lt); const c = { sort: (s) => { assert.deepEqual(s, { _id: -1 }); l = [...l].sort((a, b) => (a._id < b._id ? 1 : -1)); return c; }, hint: (h) => { assert.equal(h, '_id_'); return c; }, limit: (n) => { l = l.slice(0, n); return c; }, maxTimeMS: () => c, toArray: async () => l }; return c; },
    findOne: async (f, o) => { seen.push([name, 'findOne', f, o]); return (docs[name] || []).find((d) => d._id === f._id) || null; } });
  const app = { get: (p, h) => routes.set(p, h), locals: { _rankedReplayFormat: () => fmt } };
  const cls = src.slice(src.indexOf('    function deckToSets('), src.indexOf('    // 供批次3 統計端點重用'));
  new Function('app', 'db', 'Date', 'fs', 'getCardNameMap', 'getEnabledRulesCached', block(src, 'v207-readonly-stats-token') + '\n' + cls + '\n' + block(src, 'v211-muse-tournament-pages') + '\n' + block(src, 'v231-muse-ranked-pages'))(
    app, { collection: coll }, class extends Date { static now() { return now; } }, { readFileSync: () => token }, async () => new Map([['one', '原型一'], ['two', '原型二'], ['x', '其他']]), async () => [{ _id: 'r1', name: '原型一', includes: ['原型一'] }, { _id: 'r2', name: '原型二', includes: ['原型二'] }]);
  return { seen, async get(path, query = {}, { headers = { 'x-ptcg-readonly-stats': token }, ip = '127.0.0.1', at } = {}) { now = at ?? now + 2000; const r = { status: 200, body: null }, res = { set() { return this; }, status(n) { r.status = n; return this; }, json(b) { r.body = b; return this; }, end() {} }; await routes.get(path)({ path, query, method: 'GET', headers, socket: { remoteAddress: ip } }, res); return r; } };
}
const LIST = '/api/ro/ranked-matches', ONE = '/api/ro/ranked-replay';
const mk = (era, i, o = {}) => ({ _id: era + '_' + String(1798200000000 + i * 1000).padStart(13, '0') + '_rq' + i, at: 1798200000000 + i * 1000, fmt: era === 'H' ? 'HIJ' : 'IJK', turns: i, winner: i % 2, reason: '小明 a@b.com 先行離開', scored: true, part: false, seats: [{ nick: '甲', deck: DA, rating: 1500 + i, tier: 1 }, { nick: '乙', deck: DB, rating: 1400, tier: 0 }], ...o });

const C = {
  /** 只請第一位有整場紀錄的人現在傳；第二位晚點再問；存好後都不用。舊網頁、關掉開關、停用、作廢 ⇒ 一律不問。 */
  async ask(src) {
    const g = game(src); assert.equal((await g.report(1, 'full')).body.replay, 1); assert.equal((await g.report(2, 'full')).body.replay, 2); assert.equal(await g.want(2), true);
    assert.equal((await g.send(1)).code, 200); assert.equal((await g.report(2, 'full')).body.replay, undefined); assert.equal(await g.want(2), false);
    const h = game(src); assert.equal((await h.report(1, 'part')).body.replay, 2, '只有半場的人先等等看'); assert.equal((await h.report(2, 'full')).body.replay, 1);
    for (const [n, x, rp] of [['舊網頁', game(src), undefined], ['後台關掉', game(src, { config: { saveReplays: false } }), 'full']]) { const r = await x.report(1, rp); assert.equal(r.code, 200, n); assert.equal(r.body.replay, undefined, n); assert.equal((await x.send(1)).code, n === '舊網頁' ? 200 : 403, n); }
    const old = game(src); globalThis.TENG = {}; assert.equal((await old.report(1, 'full')).body.replay, undefined, '伺服器還沒有卡牌政策'); globalThis.TENG = { getCardPolicy: () => ({ allowedMarks: marks, lockedSets: [] }) };
  },
  /** 存下來的內容：主鍵、座位順序、不含任何識別資料；大檔另放。 */
  async store(src) {
    const g = game(src); await g.report(1, 'full'); assert.equal((await g.send(1, { part: '1' })).code, 200); const [[m], [d]] = g.docs(), match = g.L.data.rankedMatches[0];
    assert.equal(m._id, 'H_' + match.createdAt + '_pr1'); assert.equal(d._id, m._id); assert.equal(Buffer.compare(Buffer.from(d.gz), GZ), 0, '原封不動'); assert.equal('gz' in m, false);
    assert.deepEqual(m.seats.map((s) => [s.nick, s.deck, s.rating]), [['乙', DB, 1600], ['甲', DA, 1700]], '依座位排'); assert.deepEqual([m.winner, m.by, m.fmt, m.turns, m.part, m.scored], [1, 1, 'HIJ', 9, true, true]);
    assert.ok(!/@|u1|x1/.test(JSON.stringify(m)), '不可以有 email／uid');
    assert.deepEqual((await g.send(2)).body, { rankedApi: 1, ok: true, have: true }); assert.equal(reads, 1, '已經有了 ⇒ 不收檔案'); assert.equal(g.docs()[0].length, 1);
    // 伺服器重啟（記憶體清空）後另一位又傳 ⇒ 主鍵相同，只留第一份
    const again = loadRanked(src, structuredClone(g.L.data)); await again.callAs(U(2), 'POST /api/ranked/report', { roomCode: 'RK12', gameId: 'g1', rp: 'full' });
    const res = { code: 200, status(c) { this.code = c; return this; }, json() { return this; } }; await again.routes['POST /api/ranked/replay']({ query: { room: 'RK12', game: 'g1' }, headers: {}, body: {} }, res); assert.equal(res.code, 200); assert.deepEqual([again.data.rankedReplays.length, again.data.rankedReplays[0].by, again.data.rankedReplayData.length], [1, 1, 1]);
  },
  /** 空間：刪掉舊賽制留下的可重用空間要算成可用（MongoDB 不會還給系統），否則滿過一次就永遠不收。 */
  async room(src) {
    const G = 1024 ** 3; for (const [used, free, code] of [[1, 0, 200], [30, 0, 507], [30, 29.9, 200], [31, 0.5, 507]]) { const g = game(src); await g.report(1, 'full'); g.L.stats = { storageSize: used * G, freeStorageSize: free * G }; assert.equal((await g.send(1)).code, code, used + '/' + free); assert.equal(reads, code === 200 ? 1 : 0); }
  },
  /** 檔案先存了、清單資料沒寫到（或雙方同時傳）⇒ 補上，來源寫檔案那一份的。 */
  async orphan(src) {
    const g = game(src); await g.report(1, 'full'); g.L.data.rankedReplayData = [{ _id: 'H_' + g.L.data.rankedMatches[0].createdAt + '_pr1', by: 0, part: true, bytes: 7, gz: 'x' }]; assert.equal((await g.send(1)).code, 200); const [[m], d] = g.docs(); assert.equal(d.length, 1); assert.deepEqual([m.by, m.part, m.bytes], [0, true, 7]);
  },
  /** 不該收的都不收，而且不讀檔案、不寫資料庫。 */
  async refuse(src) {
    const none = (g, n) => { assert.deepEqual(g.docs().map((x) => x.length), [0, 0], n); };
    let g = game(src); assert.equal((await g.send(1)).code, 409, '還沒有結果'); none(g, '還沒有結果'); reads = 0; await g.report(1, 'full');
    for (const [n, who, q, h, code] of [['不是這場的玩家', 3, {}, {}, 404], ['別的局號', 1, { game: 'g2' }, {}, 404], ['別的房號', 1, { room: 'ZZZZ' }, {}, 404], ['標頭就說太大', 1, {}, { 'content-length': String(600 * 1024) }, 413]]) { assert.equal((await g.send(who, q, h)).code, code, n); assert.equal(reads, 0, n + '：不可以收檔案'); }
    g = game(src); await g.report(1, 'full'); body = Buffer.from('{"a":1}'.repeat(50)); assert.equal((await g.send(1)).code, 400, '沒壓縮'); none(g, '格式');
    g = game(src); await g.report(1, 'full'); body = Buffer.concat([GZ, Buffer.alloc(512 * 1024)]); assert.equal((await g.send(1)).code, 400, '實際太大'); none(g, '太大');
    g = game(src); await g.report(1, 'full'); g.L.data.rankedMatches[0].voided = true; assert.equal((await g.send(1)).code, 409); none(g, '作廢');
    g = game(src); await g.report(1, 'full'); for (let i = 0; i < 4; i++) await g.send(1, { game: 'zz' }); assert.equal((await g.send(1)).code, 429, '頻率限制');
    g = game(src, { room: { phase: 'playing', winner: null } }); g.L.data.rooms[0].status = 'playing'; assert.equal((await g.report(1, 'full')).code, 409); assert.notEqual((await g.send(1)).code, 200, '還在打'); none(g, '還在打');
  },
  /** 列表：只有目前賽制、新到舊、篩選、分頁；不讀大檔。 */
  async list(src) {
    const docs = { rankedReplays: [...Array.from({ length: 6 }, (_, i) => mk('H', i)), mk('I', 9)] }, s = ro(src, docs);
    let r = (await s.get(LIST, { days: 'all' })).body; assert.deepEqual(r.matches.map((m) => m.turns), [5, 4, 3, 2, 1, 0]); assert.deepEqual([r.source, r.format, r.hasMore, r.nextCursor], ['ranked', 'HIJ', false, null]);
    assert.deepEqual([r.matches[0].winner, r.matches[1].winner, r.matches[0].p1Archetype, r.matches[0].p2Rating, r.matches[0].reason], ['p2', 'p1', { ruleId: 'r1', name: '原型一' }, 1400, '小明 [email] 先行離開']);
    assert.deepEqual((await s.get(LIST, { days: 'all', archetype: 'r1', onlyWins: '1' })).body.matches.map((m) => m.turns), [4, 2, 0]); assert.deepEqual((await s.get(LIST, { days: 'all', minRating: '1504' })).body.matches.map((m) => m.turns), [5, 4]);
    assert.deepEqual((await s.get(LIST, { days: 'all', archetype: 'r2', minRating: '1450' })).body.matches, [], '分數看的是用那個原型的那一方');
    r = (await s.get(LIST, { days: 'all', limit: '4' })).body; assert.equal(r.hasMore, true); assert.deepEqual((await s.get(LIST, { days: 'all', limit: '4', cursor: r.nextCursor })).body.matches.map((m) => m.turns), [1, 0]);
    for (const q of [{ foo: '1' }, { cursor: 'x' }, { minRating: 'a' }, { offset: '1' }, { onlyWins: '1' }, { days: '0' }]) assert.equal((await s.get(LIST, q)).status, 400, JSON.stringify(q)); assert.ok(s.seen.every((x) => x[0] === 'rankedReplays'), '列表不可以讀大檔');
    assert.deepEqual((await ro(src, docs, { era: 'I', fmt: 'IJK' }).get(LIST, { days: 'all' })).body.matches.map((m) => m.turns), [9], '換賽制 ⇒ 舊的立刻看不到');
  },
  async one(src) {
    const d = mk('H', 1), docs = { rankedReplays: [d, mk('I', 9)], rankedReplayData: [{ _id: d._id, gz: GZ }, { _id: mk('I', 9)._id, gz: GZ }] }, s = ro(src, docs);
    const r = await s.get(ONE, { matchId: d._id }); assert.equal(r.status, 200); assert.equal(JSON.parse(gunzipSync(Buffer.from(r.body.gz, 'base64'))).meta.gameId, 'g1'); assert.equal((await s.get(ONE, { matchId: mk('I', 9)._id })).status, 404, '不是目前賽制'); assert.equal((await s.get(ONE, { matchId: '../x' })).status, 400);
    const n = s.seen.length; for (const o of [{ headers: {} }, { headers: { 'x-ptcg-readonly-stats': 'tk-' + 'x'.repeat(40), 'cf-connecting-ip': '1.1.1.1' } }, { headers: { 'x-ptcg-readonly-stats': 'tk-' + 'x'.repeat(40), 'x-forwarded-for': '1.1.1.1' } }, { ip: '8.8.8.8' }]) for (const p of [LIST, ONE]) assert.equal((await s.get(p, {}, o)).status, 401);
    assert.equal((await s.get(LIST, {}, { at: Date.UTC(2026, 11, 26, 10, 30) })).status, 403, '台北 18:30'); assert.equal(s.seen.length, n, '擋下來的一次都不可以查資料庫');
  },
  /** 換賽制：新的用新標；只能刪比目前舊的；目前的刪不掉。 */
  async purge(src) {
    const all = [mk('H', 1), mk('H', 2), mk('I', 3)], L = loadPages(src, { rankedReplays: all, rankedReplayData: all.map((d) => ({ _id: d._id, gz: 'x' })) }), del = (era, who = ADMIN) => L.call(who, 'POST', '/api/admin/ranked/replays', { body: { purge: era } }); marks = ['H', 'I', 'J'];
    assert.equal((await del('H')).code, 400, '目前還是 HIJ ⇒ 不給刪'); assert.equal((await del('H', U(1))).code, 403);
    marks = ['K', 'J', 'I']; for (const x of ['I', 'K', '', 'HI', '$']) assert.equal((await del(x)).code, 400, x); assert.deepEqual((await del('H')).body, { rankedApi: 1, ok: true, deleted: 2, left: false }); assert.deepEqual([L.data.rankedReplays, L.data.rankedReplayData].map((l) => l.map((d) => d._id[0]).join('')), ['I', 'I']);
    const g = game(src); marks = ['I', 'J', 'K']; await g.report(1, 'full'); await g.send(1); assert.equal(g.docs()[0].at(-1).fmt, 'IJK'); assert.equal(g.docs()[0].at(-1)._id[0], 'I'); marks = ['H', 'I', 'J'];
  },
};
for (const [k, n] of [['ask', 'A 只有一位需要上傳；舊網頁、關閉、作廢都不問'], ['store', 'B1 存法：依座位、原封不動、沒有識別資料、只存一份'], ['refuse', 'B2 不該收的都不收'], ['room', 'B3 空間上限；刪掉的空間可以重用'], ['orphan', 'B4 只存到一半會補齊'], ['list', 'D1 小秘書列表：目前賽制、篩選、分頁'], ['one', 'D2 小秘書單場與權杖閘'], ['purge', 'E 換賽制與刪除']]) await t(n, () => C[k](SRC));

await t('C 玩家讀不到：這兩個集合只出現在上傳、後台與小秘書的區塊', () => {
  const rest = SRC.replace(block(SRC, 'v231-ranked-replays'), '').replace(block(SRC, 'v231-muse-ranked-pages'), ''); assert.ok(!/rankedReplay(s|Data)\b|RP_DATA|RP_META/.test(rest)); const b = block(SRC, 'v231-ranked-replays');
  assert.deepEqual([...b.matchAll(/app\.(get|post)\('([^']+)'/g)].map((m) => m[1] + ' ' + m[2]), ['get /api/ranked/replay-want', 'post /api/ranked/replay', 'get /api/admin/ranked/replays', 'post /api/admin/ranked/replays']); assert.ok(!/gz: 1|\.gz\b/.test(b), '後台也不回內容'); assert.ok(!/setInterval/.test(b));
});
const UP = await import('data:text/javascript;base64,' + Buffer.from((await build({ stdin: { contents: "export * from './src/lib/ranked/ranked-replay-upload.ts'; export { finalizeReplay } from './src/lib/game/replay-record.ts';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', alias: { $lib: join(ROOT, 'src/lib') }, logLevel: 'error' })).outputFiles[0].text).toString('base64'));
const REC = () => ({ gameId: 'g1', lastKey: '', steps: [{ turn: 1, activePlayerIndex: 0, logLen: 0, state: { id: 'g1', phase: 'playing', turn: 1, players: [{ name: '甲', hand: [{ cardId: 'A1' }] }, { name: '乙', hand: [{ cardId: 'B1' }] }] } }] });
await t('F1 前端：整場未遮蔽、壓縮後才傳；不支援或太大 ⇒ 放棄；失敗不丟錯', async () => {
  const rec = REC(), final = { ...rec.steps[0].state, phase: 'game-over', winner: 0, turn: 3, log: [{ turn: 1, message: 'x' }] };
  assert.deepEqual([UP.rankedReplayKind(rec, 'g1', false), UP.rankedReplayKind(rec, 'g1', true), UP.rankedReplayKind({ ...rec, steps: [{ ...rec.steps[0], turn: 5 }] }, 'g1', false), UP.rankedReplayKind(rec, 'g2', false), UP.rankedReplayKind(null, 'g1', false), UP.rankedReplayKind({ ...rec, steps: [] }, 'g1', false)], ['full', 'part', 'part', '', '', '']);
  const gz = await UP.packRankedReplay(rec, final, { appVersion: '6.762', now: 1 }), o = JSON.parse(gunzipSync(gz)); assert.deepEqual(o.snapshots[0].state.players.map((p) => p.hand[0].cardId), ['A1', 'B1']); assert.deepEqual([o.meta.gameId, o.meta.revealed, o.finalLog.length], ['g1', true, 1]);
  const huge = REC(); huge.steps[0].state.big = 'x'.repeat(UP.RANKED_REPLAY_MAX_CHARS); assert.equal(await UP.packRankedReplay(huge, final, { appVersion: 'x', now: 1 }), null); const keep = globalThis.CompressionStream; globalThis.CompressionStream = undefined; try { assert.equal(UP.rankedReplayKind(rec, 'g1', false), ''); assert.equal(await UP.packRankedReplay(rec, final, { appVersion: 'x', now: 1 }), null, '不傳原文'); } finally { globalThis.CompressionStream = keep; }
  const run = async (ask, { want = true, pack = async () => gz, boom } = {}) => { const log = []; const r = await UP.uploadRankedReplay({ wait: async (ms) => { log.push(ms); }, want: async () => { log.push('want'); return want; }, send: async (a, b, c, d) => { if (boom) throw new Error('x'); log.push([a, b, c, d.length]); } }, ask, 'RK12', 'g1', false, pack); return [r, ...log]; };
  assert.deepEqual(await run(0), [false]); assert.deepEqual(await run(1), [true, 3000, ['RK12', 'g1', false, gz.length]]); assert.deepEqual(await run(2), [true, 20000, 'want', ['RK12', 'g1', false, gz.length]]); assert.deepEqual(await run(2, { want: false }), [false, 20000, 'want']); assert.deepEqual(await run(1, { pack: async () => null }), [false, 3000]); assert.deepEqual(await run(1, { boom: true }), [false, 3000]);
});
await t('F2 前端接線：只在結算成功、伺服器說需要時；玩家自己的回放照舊遮住對手；重新整理過要標明；回到對戰用同一個遮罩', () => {
  const a = PAGE.indexOf('const _rpKind = rankedReplayKind('), i = PAGE.indexOf('if (r.ok) {', a), j = PAGE.indexOf('if (r.replay && _rpRec) {', a), k = PAGE.indexOf('void uploadRankedReplay(', a); assert.ok(a > 0 && i > a && j > i && k > j); assert.equal(PAGE.split('uploadRankedReplay(').length - 1, 1);
  assert.ok(PAGE.includes("_replayResumedId = g.id;")); const final = { ...REC().steps[0].state, phase: 'game-over', winner: 0 }; const mine = UP.finalizeReplay({ rec: REC(), finalState: final, online: true, seat: 0, ai: false, revealOpp: false, appVersion: 'x', now: 1 }); assert.notEqual(mine.snapshots[0].state.players[1].hand[0].cardId, 'B1');
  assert.ok(PAGE.includes("if (roomCode === code) { cmKind = 'ranked'; if (!game) cmShowRoomOverlay(''); return; }"));
});
await t('G 主機唯讀程式的副本：新路徑、解壓上限、參數白名單（實跑）', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ro6762-')), asked = [], id = 'H_1798200000000_rq1', bomb = 'H_1798200000000_rq2';
  const srv = http.createServer((q, r) => { asked.push([q.url, q.headers['x-ptcg-readonly-stats']]); r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(q.url.startsWith(LIST) ? { source: 'ranked', matches: [{ matchId: id }], nextCursor: null } : { matchId: q.url.split('=')[1], winner: 'p1', gz: (q.url.endsWith(bomb) ? gzipSync(Buffer.alloc(65 * 1024 * 1024)) : gzipSync(Buffer.from(JSON.stringify({ finalLog: [{ m: 'a@b.com' }], finalState: { uid: 'u9' }, snapshots: [{ turn: 1 }] })))).toString('base64') })); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    writeFileSync(join(dir, 'tok'), 'z'.repeat(40)); let js = rd('docs/muse-readonly/ptcg-ro-battle.mjs.txt'); for (const [a, b] of [["port: direct ? 3000 : 80", 'port: ' + srv.address().port], ["'/opt/ptcg/api/.readonly-stats-token'", JSON.stringify(join(dir, 'tok'))], ['if (m >= 18 * 60 + 30)', 'if (false)'], ['const RO_GAP_MS = 1500', 'const RO_GAP_MS = 1']]) { assert.equal(js.split(a).length - 1, 1, a); js = js.replace(a, () => b); }
    writeFileSync(join(dir, 'ro.mjs'), js); const run = (...a) => new Promise((ok) => execFile(process.execPath, [join(dir, 'ro.mjs'), ...a], { maxBuffer: 1e8 }, (_e, out) => ok(JSON.parse(out))));
    assert.deepEqual((await run('ranked', LIST + '?days=3&minRating=1700')).matches, [{ matchId: id }]); assert.deepEqual(asked[0], [LIST + '?days=3&minRating=1700', 'z'.repeat(40)]);
    for (const q of ['?x=1', '?days=1&days=2', '?days=']) assert.ok((await run('ranked', LIST + q)).error, q); assert.equal(asked.length, 1);
    const one = await run('ranked-replay', id); assert.deepEqual([one.matchId, one.winner, one.finalLog, one.finalState, one.snapshots], [id, 'p1', [{ m: '[email]' }], {}, [{ turn: 1 }]]); assert.match((await run('ranked-replay', bomb)).error, /64MB/); assert.ok((await run('ranked-replay', 'x')).error);
  } finally { srv.close(); }
  const sh = rd('docs/muse-readonly/ptcg-readonly-api.sh'), js = rd('docs/muse-readonly/ptcg-ro-battle.mjs.txt'); for (const p of [LIST, ONE]) { assert.ok(sh.includes(p), p); assert.ok(js.includes(p), p); }
  assert.match(js, /gunzipSync\(Buffer\.from\([^\n]+maxOutputLength: MAX_RESPONSE_BYTES/);
});
const browser = await pwLaunch('v6762 後台');
if (browser) { await t('H 後台：看得到存了多少、只有舊賽制有刪除鈕；開關在規則設定', async () => {
  const c = await browser.newContext({ viewport: { width: 1280, height: 860 } }), p = await c.newPage(), f = await mountWorkspace(p, ROOT); await openWorkspaceTab(p, 'ranked/rules'); await p.locator('#rk-replays tr').first().waitFor(); const s = await p.locator('#rk-replays').innerText(); assert.ok(/HIJ\s+131415 場/.test(s) && /IJK（目前）\s+927 場/.test(s), s); assert.equal(await p.locator('#rk-replays button').count(), 1);
  assert.match(await p.locator('#rk-replay-msg').innerText(), /目前賽制 IJK，共用了 5\.20 GB，上限 30\.00 GB/); await p.locator('#rk-f-saveReplays').waitFor(); let asked = ''; p.on('dialog', (d) => { asked = d.message(); }); await p.locator('#rk-replays button').click(); assert.match(asked, /刪除 HIJ 賽制/); assert.deepEqual([f.state.pageerrors, f.state.unknown, f.state.mutations], [[], [], []]); await c.close();
}); await browser.close(); }
await t('Y HEAD-FAIL：v6.761', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6762 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(b.ok); for (const k of Object.keys(C)) await assert.rejects(async () => C[k](normEol(b.out)), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f) => { assert.equal(SRC.split(a).length - 1, 1, '錨點不唯一：' + name); try { await f(SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } marks = ['H', 'I', 'J']; };
  await mut('兩個人都叫他傳', "if (rp !== 'full' || (h && now - h.askAt < RP_ASK_MS)) return 2;", "if (rp !== 'full') return 2;", C.ask); await mut('關掉還是問', 'const _rpOn = (cfg) => !!cfg && cfg.saveReplays && !_rkDisabled(cfg);', 'const _rpOn = (cfg) => !!cfg;', C.ask); await mut('座位搞混', 'seats = sa === 0 ? ab : [ab[1], ab[0]]', 'seats = ab', C.store); await mut('勝方搞混', 'winner: m.winner === 0 ? sa : 1 - sa', 'winner: m.winner', C.store);
  await mut('存了還收', "if ((_rpSeen.get(e.pid) || {}).done) return res.json({ rankedApi: 1, ok: true, have: true });", '', C.store); await mut('刪掉的空間不算', '(t.storageSize || 0) - free)', '(t.storageSize || 0))', C.room); await mut('同時傳配錯來源', 'if (d) src = {', 'if (false) src = {', C.orphan); await mut('不驗局號', 'return e && (e.gameId === gid || e.endGameId === gid) ?', 'return e ?', C.refuse); await mut('不驗壓縮', 'buf[0] !== 0x1f || buf[1] !== 0x8b', 'false', C.refuse); await mut('不看作廢', "&& m.voided !== true && typeof m.gameId", '&& typeof m.gameId', C.refuse); await mut('不限頻率', "if (!_rkRate('rp:' + email, 4, 60000)) return no(429, '太頻繁');", '', C.refuse);
  await mut('列出別的賽制', "{ $gte: key(p.since), $lt: cursor", "{ $gte: '', $lt: cursor", C.list); await mut('不管勝方', '(!p.onlyWins || x.winner === k)', 'true', C.list); await mut('不管分數', '(!min || rating >= min)', 'true', C.list); await mut('單場不看賽制', 'const d = f && id[0] === f.era ?', 'const d = f ?', C.one); await mut('不用權杖', 'RO_TOURN_PATHS.add(RO_RANKED_LIST); RO_TOURN_PATHS.add(RO_RANKED_ONE);', '', C.one); await mut('目前賽制也刪得掉', '!f || era >= f.era', '!f', C.purge);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.762（積分賽整場紀錄）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
