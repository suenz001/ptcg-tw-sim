#!/usr/bin/env node
/**
 * v6.694 守衛：積分賽 A／B 版獨立審查（sol 6.2，2026-12-06）的修正（伺服器 v1.92）
 *
 *  【S】結算：可續做的記帳流程（不依賴交易）——任一步中斷後重試只套用一次、雙方同時回報、回報與補算同時、舊快照不覆蓋。
 *  【G】房間實例＋首局綁定：/api/ranked/bind 只在雙方完成開局時鎖定第一局；換局、房號重用、座位換人一律不計分。
 *  【E】資格：只算伺服器核實過的真人線上對局（profileVerifiedWinner＋partial 索引＋hint），排除積分賽房的對局；
 *       索引不在／形狀不符／建立中／hint 失敗 ⇒ 尚未就緒，玩家路徑絕不建索引、不做無 hint 查詢。
 *  【P】補算與作廢依實際活動；開局判斷看 setupDone；排隊用結算後的最新分數；定級判準只有一份。
 *  【R】競態：兩分頁同時加入、加入途中取消、一般／積分互斥、驗證逾時、停用／時段結束／換季後不新配但已開打的照常結算、
 *       rankedPairings 索引建好才放行。
 *  【Z】零影響：剝掉本版後逐位元等於 v6.693；註冊零 DB／計時器；沒帶 ?ranked=1 不發請求。
 *  【D】突變：重跑預期那一條（TESTS[id]）。HEAD-FAIL：--src-base 對 v6.693（68094ca7）跑，逐條紅（Rule 41）。
 */
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6694IfPresent } from './lib/revert-v6694-ranked-fixes.mjs';
import { revertV6695IfPresent } from './lib/revert-v6695-ranked-settle.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '68094ca7';   // v6.693
const SRV = 'oracle-admin/server_admin_patch.js';
const PAGE = 'src/routes/game/+page.svelte';
const RAPI = 'src/lib/ranked/ranked-api.ts';
const HEAD_FAIL = process.argv.includes('--src-base');
const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  // ⭐v6.695（Rule 40）：本守衛驗的是 v6.694 那一版的邏輯 ⇒ 先用還原鏈退回 v6.694（現行行為由 test-v6695 實跑）
  try { return revertV6695IfPresent(p, normEol(readFileSync(join(ROOT, p), 'utf8'))); } catch { return ''; }
};
let SRC = read(SRV), PAGE_SRC = read(PAGE), RAPI_SRC = read(RAPI);

let pass = 0, fail = 0;
const TESTS = {};
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    fail++; console.log('  FAIL ' + name + ' :: ' + (e && e.message));
    if (!(e instanceof assert.AssertionError) && !HEAD_FAIL && !(e && e.__rk)) throw e;
  }
};
const mutantMustBreak = async (name, fn, frag) => {
  let caught = null;
  try { await fn(); } catch (e) { if (e instanceof assert.AssertionError) caught = e; else throw e; }
  assert.ok(caught, '突變體「' + name + '」未能觸發 AssertionError（守衛無效）');
  if (frag) assert.ok(String(caught.message).includes(frag), '突變體「' + name + '」紅在預期之外：' + caught.message);
};
function block(src, tag, min) {
  const a = src.indexOf('    // >>> ' + tag + '\n'), b = src.indexOf('    // <<< ' + tag + '\n');
  if (a < 0 || b < a) { const e = new Error('找不到 ' + tag + ' 區塊'); e.__rk = 1; throw e; }
  const s = src.slice(a, b);
  assert.ok(s.length > min, tag + ' 區塊太短');
  return s;
}

// ── 假 Mongo（含 Mongo 的 null／$exists／$nin 語意與故障注入）──
function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (k === '$or') { if (!cond.some((f) => matchOne(doc, f))) return false; continue; }
    const v = k.split('.').reduce((o, kk) => (o == null ? undefined : o[kk]), doc);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, x] of Object.entries(cond)) {
        if (op === '$in' && !x.includes(v)) return false;
        if (op === '$nin' && x.includes(v)) return false;
        if (op === '$ne' && v === x) return false;
        if (op === '$lte' && !(v <= x)) return false;
        if (op === '$lt' && !(v < x)) return false;
        if (op === '$gt' && !(v > x)) return false;
        if (op === '$gte' && !(v >= x)) return false;
        if (op === '$exists' && (v !== undefined) !== x) return false;
        if (op === '$type' && typeof v !== x) return false;
        if (!['$in', '$nin', '$ne', '$lte', '$lt', '$gt', '$gte', '$exists', '$type'].includes(op)) throw new Error('假 DB 不支援 ' + op);
      }
    } else if (cond === null ? v != null : v !== cond) return false;
  }
  return true;
}
function makeDb(seed = {}, opt = {}) {
  const data = {}; const calls = []; const counts = [];
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = data[name];
    const sortBy = (list, spec) => { const [[k, d]] = Object.entries(spec); return list.sort((x, y) => (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d); };
    const hook = async (op, f) => { if (opt.fault) await opt.fault(name, op, f); };
    return {
      async findOne(f, o) { calls.push(name + '.findOne'); await hook('findOne', f); let l = arr.filter((d) => matchOne(d, f)); if (o && o.sort) l = sortBy(l, o.sort); return l[0] ? structuredClone(l[0]) : null; },
      find(f) {
        calls.push(name + '.find');
        let l = arr.filter((d) => matchOne(d, f)); let lim = Infinity;
        const cur = { sort(s) { l = sortBy(l, s); return cur; }, limit(n) { lim = n; return cur; }, async toArray() { return structuredClone(l.slice(0, lim)); } };
        return cur;
      },
      async insertOne(doc) { calls.push(name + '.insertOne'); await hook('insertOne', doc); if (arr.some((d) => d._id === doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; } arr.push(structuredClone(doc)); return {}; },
      async updateOne(f, upd, o) {
        calls.push(name + '.updateOne');
        await hook('updateOne', f);
        let d = arr.find((x) => matchOne(x, f));
        if (!d) { if (!(o && o.upsert)) return { matchedCount: 0 }; d = { _id: f._id }; arr.push(d); Object.assign(d, structuredClone(upd.$setOnInsert || {})); }
        Object.assign(d, structuredClone(upd.$set || {}));
        for (const [k, n] of Object.entries(upd.$inc || {})) d[k] = (d[k] || 0) + n;
        return { matchedCount: 1 };
      },
      async countDocuments(f, o) {
        calls.push(name + '.countDocuments'); counts.push({ f, o });
        if (opt.hintFails) { const e = new Error('hint provided does not correspond to an existing index'); e.code = 2; throw e; }
        // 用真正的篩選條件數 opt.records（不信任區塊自己算）
        let n = (opt.records || []).filter((r) => matchOne(r, f)).length;
        return Math.min(n, (o && o.limit) || Infinity);
      },
      async indexes() {
        calls.push(name + '.indexes');
        const pf = { profileVerifiedWinner: { $exists: true } };
        if (opt.idx === 'none') return [{ key: { _id: 1 }, name: '_id_' }];
        if (opt.idx === 'wrongshape') return [{ key: { _id: 1 }, name: '_id_' }, { key: { 'p1.email': 1, winner: 1 }, name: 'rk_elig_p1' }, { key: { 'p2.email': 1, winner: 1 }, name: 'rk_elig_p2' }];
        if (opt.idx === 'old') return [{ key: { _id: 1 }, name: '_id_' }, { key: { 'p1.email': 1, winner: 1 }, name: 'p1_email_1_winner_1' }, { key: { 'p2.email': 1, winner: 1 }, name: 'p2_email_1_winner_1' }];
        // 正式站可能同時有 v6.659 的舊索引；兩種都給（HEAD-FAIL 時舊版也走得到後面的行為）
        return [{ key: { _id: 1 }, name: '_id_' }, { key: { 'p1.email': 1, winner: 1 }, name: 'p1_email_1_winner_1' }, { key: { 'p2.email': 1, winner: 1 }, name: 'p2_email_1_winner_1' },
          { key: { 'p1.email': 1, profileVerifiedWinner: 1 }, name: 'rk_elig_p1', partialFilterExpression: pf, ...(opt.idx === 'building' ? { buildUUID: 'x' } : {}) },
          { key: { 'p2.email': 1, profileVerifiedWinner: 1 }, name: 'rk_elig_p2', partialFilterExpression: pf }];
      },
      createIndex(k, o) { calls.push(name + '.createIndex'); return opt.pairIdxFail && name === 'rankedPairings' ? Promise.reject(new Error('boom')) : Promise.resolve(o && o.name); },
    };
  };
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  return { db: { collection: coll }, data, calls, counts };
}
function makeApp() {
  const routes = {};
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; };
  return { app: { get: reg('GET'), post: reg('POST'), use: () => { throw new Error('區塊不可 app.use'); } }, routes };
}
const DECK = [{ cardId: '1', count: 60 }];
function load(seed = {}, opt = {}) {
  const b190 = block(SRC, 'v190-ranked', 15000), b191 = block(SRC, 'v191-ranked-queue', 8000);
  const M = makeDb(seed, opt);
  const { app, routes } = makeApp();
  const timers = [];
  let who = null;
  const fa = SRC.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = SRC.indexOf('\n', SRC.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const PROF_VALID_FRAMES = new Function(SRC.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
  // HEAD-FAIL 時舊版沒有 _rkSettlePairing ⇒ 用 typeof 取，讓其他各條照常跑出「行為上」的紅（Rule 41，不整支爆）
  const names = ['_rqTryPair', '_rqQueue', '_rqMatches', '_rqSweep', '_rkSanitizeConfig', '_rkApplyResult', '_rkSettlePairing', '_rkJudgeRoom', '_rqByUid'];
  const expose = '\nreturn {' + names.map((n) => n + ': typeof ' + n + " === 'undefined' ? undefined : " + n).join(', ') + '};';
  const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES',
    'tournDeckIssue', '_cmQueue', '_cmByUid', flowSrc(SRC) + ns + b190 + b191 + expose);
  const api = fn(app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', (...a) => { timers.push(a); return 0; }, (...a) => { timers.push(a); return 0; },
    PROF_VALID_FRAMES, () => null, new Map(opt.casualQueue || []), new Map());
  const callAs = async (u, key, body = {}, ip = '1.1.1.1') => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };   // ⭐v6.698（Rule 40）積分賽要求 Email 已驗證；這裡測的是其他行為
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    await routes[key]({ body, headers: { authorization: 'Bearer x', 'cf-connecting-ip': ip } }, res);
    return res;
  };
  return { api, routes, ...M, timers, callAs };
}
const NOW = Date.now();
const CFG_OPEN = { _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } };
const SEASON = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
const U = (n) => ({ uid: 'u' + n, email: 'p' + n + '@x.com' });
const P = (n, rating, extra = {}) => ({ _id: 's1__p' + n + '@x.com', seasonId: 's1', email: 'p' + n + '@x.com', rating, rd: 80, vol: 0.06, games: 20, wins: 10, losses: 10, peakTier: 1, ver: 3, ...extra });
// 已核實的一般線上對局（每人 6 場）＋未核實／AI 的雜訊
const verified = (e, i) => ({ _id: 'g-' + e + '-' + i, mode: 'online', vsAI: false, roomCode: 'R' + i, finalTurn: 9, profileVerifiedWinner: 'x@x.com', p1: { email: e }, p2: { email: 'zz' + i + '@x.com' } });
const RECORDS = [];
for (const e of ['p1@x.com', 'p2@x.com', 'p3@x.com', 'p4@x.com']) for (let i = 0; i < 6; i++) RECORDS.push(verified(e, i));
for (let i = 0; i < 9; i++) RECORDS.push({ _id: 'u-p5-' + i, mode: 'online', vsAI: false, roomCode: 'Q' + i, finalTurn: 9, p1: { email: 'p5@x.com' }, p2: { email: 'q@x.com' } });   // 未核實（舊版會把它算進去）
for (let i = 0; i < 9; i++) RECORDS.push({ _id: 'ai-p5-' + i, mode: 'ai', vsAI: true, roomCode: null, profileVerifiedWinner: 'p5@x.com', p1: { email: 'p5@x.com' }, p2: {} });  // AI
const base = (extra = {}) => ({ rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], ...extra });
const ROOM = (over = {}, st = {}) => ({ _id: 'RK12', status: 'ended', createdAt: 111, updatedAt: NOW,
  seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'game-over', winner: 0, turn: 6, winReason: '拿完獎賞卡', setupDone: [true, true], ...st } });
const PAIRING = (over = {}) => ({ _id: 'pr1', seasonId: 's1', roomCode: 'RK12', roomCreatedAt: 111, status: 'playing', createdAt: NOW - 60000,
  gameId: 'g1', seatEmails: ['p1@x.com', 'p2@x.com'], a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' }, ...over });
const pl = (L, e) => (L.data.rankedPlayers || []).find((p) => p.email === e);
const report = (L, n, code = 'RK12') => L.callAs(U(n), 'POST /api/ranked/report', { roomCode: code });

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【S】結算：可續做、只套用一次' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.693）' : ''));
await T('S1 第二位玩家寫入失敗 ⇒ 不顯示已計分；重試從斷點續做，雙方各只套用一次', async () => {
  let failOnce = true;
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f) => { if (failOnce && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p2@x.com' && 'ver' in f) { failOnce = false; throw new Error('disk'); } } });
  const r1 = await report(L, 1);
  assert.ok(r1.code >= 500, '第一次寫入中斷要回 5xx：' + r1.code);
  const m1 = L.data.rankedMatches[0];
  assert.equal(m1.status, 'pending', '中斷後比賽是 pending');
  assert.equal(L.data.rankedPairings[0].status, 'playing', '配對還不能是 done（不可先釋放下一場資格）');
  const r2 = await report(L, 2);
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.equal(r2.body.result.scored, true);
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 21], '雙方各只加一場');
  assert.deepEqual([pl(L, 'p1@x.com').wins, pl(L, 'p2@x.com').losses], [11, 11]);
  assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['scored', 'done']);
  const r3 = await report(L, 1);
  assert.equal(r3.body.already, true); assert.equal(pl(L, 'p1@x.com').games, 21, '再回報也不重複');
});
await T('S2 已套用但旗標沒寫進去（中斷在旗標）⇒ 續做時認出 lastMatch，不重複套用', async () => {
  let failOnce = true;
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f) => { if (failOnce && n === 'rankedMatches' && op === 'updateOne') { failOnce = false; throw new Error('net'); } } });
  assert.ok((await report(L, 1)).code >= 500);
  assert.equal(pl(L, 'p1@x.com').games, 21, '前提：p1 已套用');
  assert.equal((await report(L, 1)).code, 200);
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 21]);
  assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['scored', 'done'], '續做完要收尾（比賽 scored、配對 done）');
});
await T('S3 雙方同時回報、回報與補算同時 ⇒ 只套用一次', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS });
  const cfg = L.api._rkSanitizeConfig(CFG_OPEN.config);
  const [a, b, c] = await Promise.all([report(L, 1), report(L, 2), L.api._rkSettlePairing(PAIRING(), cfg, NOW, 'auto')]);
  assert.deepEqual([a.code, b.code], [200, 200]);
  assert.equal(c.state, 'final');
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games, L.data.rankedMatches.length], [21, 21, 1]);
});
await T('S4 玩家資料被別場改過（舊快照）⇒ 不覆蓋，標成 conflict 交給 admin', async () => {
  let once = true;
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f) => { if (once && n === 'rankedMatches' && op === 'insertOne') { once = false; const p = L.data.rankedPlayers.find((x) => x.email === 'p2@x.com'); p.ver = 99; p.rating = 1777; p.lastMatch = 'other'; } } });
  const r = await report(L, 1);
  assert.equal(r.code, 200);
  assert.equal(L.data.rankedMatches[0].status, 'conflict');
  assert.equal(pl(L, 'p2@x.com').rating, 1777, '不可用舊快照蓋掉');
  assert.equal(r.body.result.scored, false, 'conflict 不顯示已計分');
});
await T('S5 新玩家（沒有資料）也走版本比對；不計分場也建立完整資料', async () => {
  const L = load(base({ rankedPairings: [PAIRING()], rooms: [ROOM({}, { setupDone: [true, false] })] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.equal(r.body.result.blockReason, 'not-started');
  const p = pl(L, 'p1@x.com');
  assert.deepEqual([p.rating, p.rd, p.games, p.ver, p.lastMatch], [1500, 350, 0, 1, 'pr1']);
});

console.log('\n【G】房間實例與首局綁定');
async function toPlaying(L) {
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  assert.ok(m, '要配到');
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, updatedAt: NOW, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  const r = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.body.state, 'hosting', JSON.stringify(r.body));
}
await T('G1 回報房號時記下房間實例；雙方完成開局才鎖定第一局與座位 uid，之後不改寫', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS });
  await toPlaying(L);
  const pr = L.data.rankedPairings[0];
  assert.deepEqual([pr.roomCreatedAt, pr.gameId, pr.seatEmails], [111, null, null]);
  Object.assign(L.data.rooms[0], { status: 'playing', seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], gameState: { id: 'g1', phase: 'setup', setupDone: [true, false] } });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' })).code, 409, '還沒雙方完成開局不可綁');
  L.data.rooms[0].gameState = { id: 'g1', phase: 'setup', setupDone: [true, true] };
  assert.equal((await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' })).code, 409, '換手牌揭示等準備階段還沒結束（phase 仍是 setup）不可綁');
  L.data.rooms[0].gameState = { id: 'g1', phase: 'playing', setupDone: [true, true] };
  const b = await L.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.deepEqual([b.code, b.body.gameId], [200, 'g1']);
  assert.deepEqual(L.data.rankedPairings[0].seatEmails, ['p1@x.com', 'p2@x.com'], '座位身分存成陣列（email 不當欄位名）');
  assert.ok(!('seatUids' in L.data.rankedPairings[0]) || L.data.rankedPairings[0].seatUids == null);
  L.data.rooms[0].gameState = { id: 'g2', phase: 'playing', setupDone: [true, true] };
  await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(L.data.rankedPairings[0].gameId, 'g1', '換局後再送也不改寫');
  assert.equal((await L.callAs(U(3), 'POST /api/ranked/bind', { roomCode: 'RK12' })).code, 403, '非本場玩家');
});
await T('G2 換局（重開、再來一局）⇒ 不計分（作廢 game-changed）；同一局照常計分', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM({}, { id: 'g2' })] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.deepEqual([r.body.result.scored, r.body.result.blockReason], [false, 'game-changed']);
  assert.equal(L.data.rankedPairings[0].voidReason, 'game-changed');
  assert.equal(pl(L, 'p1@x.com').games, 20, '分數不動');
  const L2 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS });
  assert.equal((await report(L2, 1)).body.result.scored, true, '同一局正對照');
});
await T('G3 房號被重用（建立時間不同）⇒ 不判這間房，作廢 room-gone；座位換人 ⇒ 不計分；同一人認回座位（換連線 uid）⇒ 照常計分', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM({ createdAt: 999 })] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.deepEqual([r.body.result.scored, L.data.rankedPairings[0].voidReason], [false, 'room-gone']);
  // 座位對調（綁定時 p1 在 0 號位）⇒ 不是綁定的那一組座位
  const L2 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM({ seats: [{ uid: 'x2', email: 'p2@x.com' }, { uid: 'x1', email: 'p1@x.com' }] })] }), { records: RECORDS });
  const r2 = await report(L2, 1);
  assert.equal(r2.body.result.scored, false, '座位換了人');
  assert.equal(pl(L2, 'p1@x.com').games, 20);
  // 對戰中換裝置認回座位：email 相同、連線 uid 換新 ⇒ 照常計分
  const L3 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM({ seats: [{ uid: 'new-device', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }] })] }), { records: RECORDS });
  assert.equal((await report(L3, 1)).body.result.scored, true, '認回座位不可讓正常對局作廢');
  // 判定本身也擋房間實例（結算入口以外的呼叫者也安全）
  assert.equal(load().api._rkJudgeRoom(PAIRING(), ROOM({ createdAt: 999 })).code, 'room-changed');
});
await T('G5 沒有完成開局登記 ⇒ 不計分（伺服器無法確認是第一局）；舊格式比賽紀錄不會卡住', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], rooms: [ROOM({}, { id: 'g-rematch-3' })] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.deepEqual([r.code, r.body.result.scored, r.body.result.blockReason], [200, false, 'unbound']);
  assert.equal(pl(L, 'p1@x.com').rating, 1500, '分數不動');
  // v6.692／v6.693 寫的舊紀錄（沒有計畫）：applied 已完成 ⇒ 收尾；沒完成 ⇒ conflict，都不可 500
  const old = (applied) => base({ rankedPairings: [PAIRING()], rooms: [ROOM()], rankedMatches: [{ _id: 'pr1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: true, applied, before: [{ rating: 1500, tier: 1 }, { rating: 1500, tier: 1 }], after: [{ rating: 1516, tier: 1 }, { rating: 1484, tier: 0 }] }] });
  const L2 = load(old(true), { records: RECORDS });
  const r2 = await report(L2, 1);
  assert.deepEqual([r2.code, r2.body.result && r2.body.result.scored, L2.data.rankedPairings[0].status], [200, true, 'done']);
  const L3 = load(old(false), { records: RECORDS });
  const r3 = await report(L3, 1);
  assert.deepEqual([r3.code, L3.data.rankedMatches[0].status, L3.data.rankedPairings[0].status], [200, 'conflict', 'conflict']);
  const j3 = await L3.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.notEqual(j3.code, 500, '舊紀錄不可讓排隊永久 500');
});
await T('G4 兩個登記同時到（另一個先寫入）⇒ 以先寫入的為準，不覆蓋', async () => {
  const L = load(base({ rankedPairings: [PAIRING({ gameId: null, seatUids: null })], rooms: [ROOM({ status: 'playing' }, { phase: 'playing', winner: undefined })] }), { records: RECORDS,
    fault: async (n, op) => { if (n === 'rankedPairings' && op === 'updateOne') { const p = L.data.rankedPairings[0]; if (p.gameId == null) p.gameId = 'g0'; } } });
  const b = await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(b.body.gameId, 'g0', '先寫入的綁定不可被覆蓋');
  assert.equal(L.data.rankedPairings[0].gameId, 'g0');
});

console.log('\n【E】資格：只算核實過的真人線上對局');
await T('E1 未核實戰報、AI 場不算；核實場數足夠才可排；積分賽房的對局排除', async () => {
  let L = load(base(), { records: RECORDS });
  const r5 = await L.callAs(U(5), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r5.body.code, 'ranked-eligibility', '9 場未核實＋9 場 AI ⇒ 0 場');
  assert.ok(/目前 0 場/.test(r5.body.error), r5.body.error);
  L = load(base(), { records: RECORDS });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching', '6 場核實 ⇒ 可排');
  // 6 場裡有 2 場其實是積分賽房（配對綁定的對局 id）⇒ 只剩 4 場
  L = load(base({ rankedPairings: [PAIRING({ _id: 'o1', status: 'done', gameId: 'g-p1@x.com-0' }), PAIRING({ _id: 'o2', status: 'done', gameId: 'g-p1@x.com-1' })] }), { records: RECORDS });
  const r1 = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r1.body.code, 'ranked-eligibility', '積分賽對局不可算進一般對戰');
  assert.ok(/目前 4 場/.test(r1.body.error), r1.body.error);
  for (const c of L.counts) assert.ok(c.o && /^rk_elig_p[12]$/.test(c.o.hint) && c.o.maxTimeMS > 0 && c.o.limit > 0, '每次計數都要 hint＋上限：' + JSON.stringify(c.o));
});
await T('E2 索引不在、舊形狀、建立中、hint 失敗 ⇒ 尚未就緒；玩家路徑不建索引、不做無 hint 計數', async () => {
  for (const idx of ['none', 'old', 'wrongshape', 'building']) {
    const L = load(base(), { records: RECORDS, idx });
    assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-not-ready', idx);
    assert.ok(!L.calls.includes('matchRecords.countDocuments'), idx + '：不可計數');
    assert.ok(!L.calls.includes('matchRecords.createIndex'), idx + '：玩家路徑不可建 matchRecords 索引');
  }
  const L = load(base(), { records: RECORDS, hintFails: true });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-not-ready', 'hint 失敗');
  assert.equal(L.counts.filter((c) => !c.o || !c.o.hint).length, 0, '不可退回無 hint 計數');
});
await T('E3 admin 建立的是 partial 索引（只收已核實的對局），名稱固定；非管理員不可建', async () => {
  const L = load(base(), { records: RECORDS, idx: 'none' });
  assert.equal((await L.callAs(U(1), 'POST /api/admin/ranked/indexes', {})).code, 403);
  const specs = [];
  const orig = L.data; void orig;
  const res = await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/indexes', {});
  assert.equal(res.body.started, true);
  const blk = block(SRC, 'v191-ranked-queue', 8000);
  assert.ok(/name: 'rk_elig_p1', key: \{ 'p1\.email': 1, profileVerifiedWinner: 1 \}/.test(blk) && /RQ_ELIG_PARTIAL = \{ profileVerifiedWinner: \{ \$exists: true \} \}/.test(blk), 'partial 索引定義');
  assert.ok(/createIndex\(x\.key, \{ name: x\.name, partialFilterExpression: RQ_ELIG_PARTIAL \}\)/.test(blk), 'admin 依定義建立');
  void specs;
});

console.log('\n【P】補算、作廢、開局判斷、最新分數、定級');
await T('P1 對戰中的房間有在更新 ⇒ 不作廢（擋排隊）；30 分鐘沒有任何更新 ⇒ 作廢', async () => {
  const old = (updatedAt) => base({ rankedPlayers: [P(1, 1500)], rankedPairings: [PAIRING({ createdAt: NOW - 4 * 3600000, gameId: null, seatUids: null })],
    rooms: [{ _id: 'RK12', status: 'playing', createdAt: 111, updatedAt, seats: [] }] });
  let L = load(old(NOW - 60000), { records: RECORDS });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-busy', '配對 4 小時前建立、但房間 1 分鐘前還在更新 ⇒ 保留');
  assert.equal(L.data.rankedPairings[0].status, 'playing');
  L = load(old(NOW - 31 * 60000), { records: RECORDS });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching');
  assert.equal(L.data.rankedPairings[0].voidReason, 'stale');
});
await T('P2 補算後用最新分數與場數排隊（不是補算前的舊值）', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500, { games: 4, peakTier: -1 }), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS });
  const r = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r.body.state, 'searching', JSON.stringify(r.body));
  const q = L.api._rqQueue.get('u1');
  const p = pl(L, 'p1@x.com');
  assert.ok(p.rating > 1500 && p.games === 5, '前提：補算後升分並完成定級');
  assert.deepEqual([q.rating, q.games], [p.rating, 5], '排隊用補算後的值');
});
await T('P3 開局判斷看 setupDone：準備階段投降不計分；第 2 回合前無回應不計分；正常終局計分', async () => {
  const { api } = load();
  const pr = PAIRING();
  assert.equal(api._rkJudgeRoom(pr, ROOM({}, { setupDone: [true, false], turn: 1, winReason: '投降' })).blockReason, 'not-started', '準備階段（回合數已是 1）');
  assert.equal(api._rkJudgeRoom(pr, ROOM({}, { setupDone: undefined, turn: 3 })).blockReason, 'not-started', '沒有開局標記');
  assert.equal(api._rkJudgeRoom(pr, ROOM({}, { turn: 1, winReason: '對手無回應' })).blockReason, 'early-idle');
  assert.equal(api._rkJudgeRoom(pr, ROOM({}, { turn: 1, winReason: '投降' })).blockReason, '', '開局後第 1 回合投降照算');
  assert.equal(api._rkJudgeRoom(pr, ROOM({}, { turn: 6 })).blockReason, '');
});
await T('P4 定級判準只有一份：placementGames=0 時新玩家不是定級中', async () => {
  const L = load(base({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, placementGames: 0 } }], rankedPlayers: [P(2, 1550)] }), { records: RECORDS });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.2');
  L.api._rqTryPair(L.api._rkSanitizeConfig({ ...CFG_OPEN.config, placementGames: 0 }), Date.now(), true, SEASON);   // 加入不強制配對（每秒一次）⇒ 直接跑一次
  const v = (await L.callAs(U(2), 'POST /api/ranked-match/poll', {})).body;
  assert.equal(v.state, 'found', JSON.stringify(v));
  assert.equal(v.opponentTier, 1, '沒有歷史的新玩家（1500）在 placementGames=0 時要顯示白銀，不是定級中');
  const blk190 = block(SRC, 'v190-ranked', 15000), blk191 = block(SRC, 'v191-ranked-queue', 8000);
  assert.ok(!/< cfg\.placementGames/.test(blk190.replace('const _rkIsPlacement = (cfg, games) => (Number(games) || 0) < cfg.placementGames;', '') + blk191), '定級判準不可再散寫');
});

console.log('\n【R】競態與配對條件');
await T('R1 同帳號兩個分頁同時加入 ⇒ 只入列一次（重驗到入列之間沒有 await）', async () => {
  const L0 = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS });
  let sets = 0; const origSet = L0.api._rqQueue.set.bind(L0.api._rqQueue);
  L0.api._rqQueue.set = (k, v) => { if (k === 'u1') sets++; return origSet(k, v); };
  await Promise.all([L0.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }), L0.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })]);
  assert.equal(sets, 1, '同帳號兩個分頁同時放行只能入列一次（實際 ' + sets + ' 次）');
  let rel, n = 0; const gate = new Promise((r) => { rel = r; });
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)] }), { records: RECORDS,
    fault: async (c, op, f) => { if (c === 'rankedPlayers' && op === 'findOne' && f && f._id === 's1__p1@x.com' && ++n === 2) await gate; } });
  const first = L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  const second = L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  assert.equal((await first).body.state, 'searching');
  const joined = L.api._rqQueue.get('u1').joinedAt;
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.2');
  L.api._rqTryPair(L.api._rkSanitizeConfig(CFG_OPEN.config), Date.now() + 5, true, SEASON);
  assert.ok(L.api._rqByUid.has('u1'), '前提：u1 已配到對手');
  rel();
  const r2 = await second;
  assert.equal(r2.body.state, 'found', '晚到的加入要回目前的配對狀態：' + r2.body.state);
  assert.equal(L.api._rqQueue.get('u1').joinedAt, joined, '排隊資料不可被覆蓋');
});
await T('R8 回報房號途中（讀賽季時）對手取消 ⇒ 不可復活配對、不可寫入正式配對、不可擋住取消的一方', async () => {
  let gateOn = false, rel; const gate = new Promise((r) => { rel = r; });
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS, fault: async (n, op) => { if (gateOn && n === 'rankedSeasons' && op === 'findOne') await gate; } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  // admin 新增一個未來的賽季 ⇒ 清掉賽季快取 ⇒ /room 會讀 DB（不能用把時鐘往後撥：建房期限只有 25 秒）
  await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/seasons', { action: 'create', name: '下一季', startAt: NOW + 86400000 * 40, endAt: NOW + 86400000 * 70 });
  try {
    gateOn = true;
    const nSeason = () => L.calls.filter((c) => c === 'rankedSeasons.findOne').length;
    const before = nSeason();
    const pr = L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
    for (let i = 0; i < 500 && nSeason() === before; i++) await new Promise((r) => setTimeout(r, 0));
    const gated = nSeason() > before;
    gateOn = false;
    assert.ok(gated, '前提：回報房號停在讀賽季');
    await L.callAs(U(2), 'POST /api/ranked-match/leave', {});
    rel();
    const r = await pr;
    assert.equal(r.code, 409, '取消後回報房號要失效');
    assert.equal(m.phase, 'cancelled', '已取消的配對不可復活');
    const r2 = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
    assert.equal(r2.code, 409);
    assert.equal((L.data.rankedPairings || []).length, 0, '不可寫入正式配對');
  } finally { /* 無 */ }
});
// （R8b 是正對照：讀房間後的重驗 v6.693 就有，舊版也會綠；保留以防日後拿掉。）
await T('R8b 驗證房間（讀房間時）對手取消、房間檢查又失敗 ⇒ 已取消的配對不可被還原成建房中', async () => {
  let gateOn = false, rel; const gate = new Promise((r) => { rel = r; });
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS, fault: async (n, op) => { if (gateOn && n === 'rooms' && op === 'findOne') await gate; } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'playing', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];   // 房間檢查會失敗
  gateOn = true;
  const nRooms = () => L.calls.filter((c) => c === 'rooms.findOne').length;
  const before = nRooms();
  const pr = L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  for (let i = 0; i < 500 && nRooms() === before; i++) await new Promise((r) => setTimeout(r, 0));
  assert.ok(nRooms() > before, '前提：停在讀房間');
  gateOn = false;
  await L.callAs(U(2), 'POST /api/ranked-match/leave', {});
  rel();
  assert.equal((await pr).code, 409);
  assert.equal(m.phase, 'cancelled', '已取消的配對不可復活（房間檢查失敗時只還原「驗證中」）');
});
await T('R7 接受或回報房號時已停用／時段結束 ⇒ 不寫入新的正式配對', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  L.data.rankedConfig[0].config = { enabled: false };
  await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/config', { config: { enabled: false } });   // 存檔會更新快取
  const r = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 409);
  assert.equal((L.data.rankedPairings || []).length, 0, '停用後不可寫入新配對');
});
// （R2 是正對照：v6.693 已經有「取消世代號」，舊版本來就會綠；本版把讀資格移到結算之後，確認仍然成立。）
await T('R2 加入途中（讀資格時）按取消 ⇒ 不排進去', async () => {
  let rel; const gate = new Promise((r) => { rel = r; });
  const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, fault: async (n, op) => { if (n === 'rankedPlayers' && op === 'findOne') await gate; } });
  const j = L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  await new Promise((r) => setImmediate(r));
  await L.callAs(U(1), 'POST /api/ranked-match/leave', {});
  rel(); const r = await j;
  assert.equal(r.body.state, 'idle'); assert.equal(L.api._rqQueue.size, 0);
});
await T('R3 一般自動配對中不可加入積分賽；一般配對的加入也擋積分賽中（伺服器端）', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, casualQueue: [['u1', {}]] });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-busy');
  const v185 = SRC.slice(SRC.indexOf('// >>> v185-casual-automatch'), SRC.indexOf('// <<< v185-casual-automatch'));
  const j = v185.slice(v185.indexOf("app.post('/api/casual-match/join'"), v185.indexOf("app.post('/api/casual-match/poll'"));
  assert.ok(/if \(typeof _rqQueue !== 'undefined' && \(_rqQueue\.has\(me\.uid\) \|\| _rqByUid\.has\(me\.uid\)\)\) return res\.status\(409\)/.test(j), '一般配對加入要擋積分賽中');
  assert.ok(j.indexOf('_rqQueue.has(me.uid)') < j.indexOf('_cmLoadBlocked('), '要在讀封鎖名單（DB）之前擋');
});
await T('R4 驗證房號卡住超過期限 ⇒ 視同建房逾時（房主退出、客人回到排隊）', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)] }), { records: RECORDS });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.2');
  await L.callAs(U(1), 'POST /api/ranked-match/poll', {});
  const m = [...L.api._rqMatches.values()][0];
  m.phase = 'verifying'; m.deadline = Date.now() - 31000;
  L.api._rqSweep(Date.now());
  assert.equal(m.phase, 'cancelled', '驗證卡住要能逾時');
  assert.ok(L.api._rqQueue.has('u2') && !L.api._rqQueue.has('u1'));
});
await T('R5 停用、時段結束、換季後不新配；已開打的照常結算', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)] }), { records: RECORDS });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  const cfgOff = L.api._rkSanitizeConfig({ enabled: false, windows: CFG_OPEN.config.windows });
  L.api._rqQueue.set('u2', { uid: 'u2', email: 'p2@x.com', nick: 'b', joinedAt: NOW, lastSeen: Date.now(), rating: 1500, games: 20, ip: '9.0.0.2', seasonId: 's1' });
  L.api._rqTryPair(cfgOff, Date.now(), true, SEASON);
  assert.equal(L.api._rqMatches.size, 0, '總開關關閉後不可新配');
  const cfgOn = L.api._rkSanitizeConfig(CFG_OPEN.config);
  L.api._rqTryPair(cfgOn, Date.now(), true, { ...SEASON, _id: 's2' });
  assert.equal(L.api._rqMatches.size, 0, '換季後舊賽季的排隊不可新配');
  L.api._rqTryPair(cfgOn, Date.now(), true, SEASON);
  assert.equal(L.api._rqMatches.size, 1, '正對照：條件都符合才配');
  // 已開打的配對：賽季已結束、總開關關閉 ⇒ 回報照常結算
  const L2 = load({ rankedConfig: [{ _id: 'main', config: { enabled: false } }], rankedSeasons: [{ ...SEASON, endAt: NOW - 1000 }],
    rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }, { records: RECORDS });
  const r = await report(L2, 1);
  assert.deepEqual([r.code, r.body.result && r.body.result.scored], [200, true]);
});
await T('R6 rankedPairings 索引建立失敗 ⇒ 不放行（尚未就緒），不查詢', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, pairIdxFail: true });
  const r = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r.body.code, 'ranked-not-ready');
  assert.ok(!L.calls.includes('rankedPairings.find'), '索引沒好不可查 rankedPairings');
});

console.log('\n【Z】零影響與玩家端');
await T('Z1 剝掉本版後各檔逐位元等於 v6.693', async () => {
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('test-v6694 Z1'); return; }
  for (const p of [SRV, PAGE, RAPI]) {
    const b = normEol(readBaseBlob(ROOT, BASE_SHA, p).out);
    const cur = read(p);
    assert.ok(cur !== b, p + ' 本版沒有改動？');
    assert.equal(revertV6694IfPresent(p, cur), b, p + ' 還原後和 v6.693 不同');
  }
});
await T('Z2 註冊零 DB 呼叫、零計時器；只多一條 /api/ranked/bind', async () => {
  const L = load();
  assert.deepEqual(L.calls, []); assert.equal(L.timers.length, 0);
  assert.ok(L.routes['POST /api/ranked/bind']);
  for (const t of ['v190-ranked', 'v191-ranked-queue']) assert.ok(!/setInterval|setTimeout\(|app\.use/.test(block(SRC, t, 8000)), t);
});
await T('Z3 玩家端：開局登記只在積分賽房、雙方完成開局時送一次；沒帶 ?ranked=1 不發請求', async () => {
  const blk = PAGE_SRC.slice(PAGE_SRC.indexOf('  // >>> v6693-ranked-queue'), PAGE_SRC.indexOf('  // <<< v6693-ranked-queue'));
  assert.equal((PAGE_SRC.match(/rankedBind\(/g) || []).length, 1);
  assert.ok(/if \(!rkRoomCode \|\| roomCode !== rkRoomCode \|\| !g \|\| rkBoundFor === rkRoomCode\) return;\n\s*const sd = g\.setupDone;\n\s*if \(!Array\.isArray\(sd\) \|\| sd\[0\] !== true \|\| sd\[1\] !== true \|\| g\.phase !== 'playing'\) return;\n\s*rkBoundFor = rkRoomCode;/.test(blk), '登記要被積分賽房與 setupDone 閘住、每房一次');
  assert.ok(/export async function rankedBind\(roomCode: string\)/.test(RAPI_SRC) && /call\('POST', '\/api\/ranked\/bind'/.test(RAPI_SRC));
  assert.ok(/if \(!rkEntry \|\| rkStatusLoaded/.test(blk), '狀態請求仍被 ?ranked=1 閘住');
});

// ═══════════════════════════════════════════════════════════════════════════
if (!HEAD_FAIL) {
  console.log('\n【D】突變（重跑預期那一條）');
  const ORIG = { SRC, PAGE_SRC, RAPI_SRC };
  const set = (k, v) => { if (k === 'SRC') SRC = v; else if (k === 'PAGE_SRC') PAGE_SRC = v; else RAPI_SRC = v; };
  const mutate2 = async (name, pairs, id, frag) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      let t = ORIG.SRC;
      for (const [a, b] of pairs) { assert.equal(t.split(a).length, 2, '突變錨點不唯一或沒命中：' + name); t = t.replace(a, () => b); }
      SRC = t;
      try { await mutantMustBreak(name, TESTS[id], frag); } finally { SRC = ORIG.SRC; }
    });
  };
  const mutate = async (name, k, from, to, id, frag) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      assert.equal(ORIG[k].split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      set(k, ORIG[k].replace(from, () => to));
      try { await mutantMustBreak(name, TESTS[id], frag); } finally { set(k, ORIG[k]); }
    });
  };
  await mutate('套用不比對版本', 'SRC', "updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set })", "updateOne({ _id: pl.pid }, { $set: pl.set })", 'S4');
  await mutate('撞 key 就當成功', 'SRC', "        const other = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n        return _rkResumeMatch(other, nowMs, true);", "        return { ok: true, already: true };", 'S3');
  await mutate('pending 也當已結算', 'SRC', "      if (m.status === 'scored' || m.status === 'unscored' || m.status === 'conflict') return out();", "      if (m.status) return out();", 'S1');
  await mutate('配對先標 done', 'SRC', "      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n      if (existing) return _rkResumeMatch(existing, nowMs, true);", "      await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id }, { $set: { status: 'done' } });\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: pairing._id });\n      if (existing) return _rkResumeMatch(existing, nowMs, true);", 'S1', '下一場資格');
  await mutate('認不出已套用', 'SRC', "if (!cur || cur.lastMatch !== m._id) {", "if (true) {", 'S2');
  await mutate('不檢查對局 id', 'SRC', "if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };", "", 'G2');
  await mutate('不檢查房間實例', 'SRC', "if (pairing.roomCreatedAt != null && room.createdAt !== pairing.roomCreatedAt) return { error: '房間已不是這場配對的房間', code: 'room-changed' };", "", 'G3');
  await mutate('不檢查座位 email', 'SRC', "if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return", "if (false) return", 'G3', '換了人');
  await mutate('改回比連線 uid', 'SRC', "if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return", "if (seats[0].uid !== 'x1') return", 'G3', '認回座位');
  await mutate('沒登記照計分', 'SRC', "      else if (!pairing.gameId) blockReason = 'unbound';\n", "", 'G5', 'unbound');
  await mutate('舊紀錄直接失敗', 'SRC', "      if (!Array.isArray(m.plan)) {\n", "      if (!Array.isArray(m.plan)) { return { ok: false, error: 'x' };\n", 'G5');
  await mutate('準備階段也可登記', 'SRC', " && st.setupDone[1] === true && st.phase === 'playing';", " && st.setupDone[1] === true;", 'G1', '準備階段');
  await mutate('重驗後還有 await', 'SRC', "        const cfg2 = await _rkGetConfig();\n        const now2 = Date.now();\n        if ((_rqLeaveEpoch", "        const now2 = Date.now();\n        if ((_rqLeaveEpoch", 'R1') ;
  await mutate('讀賽季後不重驗', 'SRC', "        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409)", "        if (false) return res.status(409)", 'R8');
  // （「房間檢查失敗無條件還原成 create」是等價突變：讀房間之後第一行就重驗 phase，已取消的配對走不到房間檢查；R8b 保留為回歸對照。）
  await mutate('回報房號不看是否開放', 'SRC', "          if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n            m.phase = 'cancelled'; m.doneAt = now;\n            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            return res.status(409)", "          if (false) {\n            return res.status(409)", 'R7');
  await mutate('綁定可改寫', 'SRC', "await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },", "await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' },", 'G4');
  await mutate('未完成開局也綁定', 'SRC', "if (!started || typeof st.id !== 'string' || !st.id) return res.status(409)", "if (typeof st.id !== 'string' || !st.id) return res.status(409)", 'G1');
  await mutate('未核實也算', 'SRC', "const base = { ...RQ_ELIG_PARTIAL, mode: 'online'", "const base = { mode: 'online'", 'E1');
  await mutate('積分賽對局也算', 'SRC', "...(rankedIds.length ? { _id: { $nin: rankedIds } } : {}) };", "};", 'E1', '積分賽對局');
  await mutate('形狀不符的索引也算', 'SRC', "\n        && JSON.stringify(x.key) === JSON.stringify(want.key)\n        && x.partialFilterExpression && JSON.stringify(x.partialFilterExpression) === JSON.stringify(RQ_ELIG_PARTIAL)));", "));", 'E2', 'wrongshape');
  await mutate('建立中也算', 'SRC', "x.name === want.name && !x.hidden && !x.buildUUID", "x.name === want.name && !x.hidden", 'E2', 'building');
  await mutate('依開始時間作廢', 'SRC', "const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;", "const lastActive = Number(p.createdAt) || 0;", 'P1', '保留');
  // 把「讀分數」移到結算之前（兩處一起改）
  await mutate2('排隊用補算前的分數', [
    ["        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n", "        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const __pre = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) }, { projection: { rating: 1, games: 1, banned: 1 } });\n"],
    ["        const rating = p && Number.isFinite(p.rating) ? p.rating : RK_INIT.rating;", "        const rating = __pre && Number.isFinite(__pre.rating) ? __pre.rating : RK_INIT.rating;"],
  ], 'P2', '補算後');
  await mutate('開局判斷用回合數', 'SRC', "if (!started) blockReason = 'not-started';", "if (finalTurn == null || finalTurn < 1) blockReason = 'not-started';", 'P3', '準備階段');
  await mutate('佇列定級散寫', 'SRC', "const oppPlacement = _rkIsPlacement(cfg, opp.games);", "const oppPlacement = !opp.games || opp.games < cfg.placementGames;", 'P4');
  await mutate('非同步後不重驗佇列', 'SRC', "        if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) return res.json(_rqView(me.uid, cfg2, now2));\n", "", 'R1');
  await mutate('取消後照排', 'SRC', "        if ((_rqLeaveEpoch.get(me.uid) || 0) !== _ep) return res.json(_rqView(me.uid, cfg2, now2));\n", "", 'R2');
  await mutate('驗證沒有期限', 'SRC', "        if (m.phase === 'verifying' && now > m.deadline + RQ_VERIFY_GRACE_MS) m.phase = 'create';", "", 'R4');
  await mutate('停用後照配', 'SRC', "return _rkVisibleFor(cfg, e.email) && _rkWindowState(cfg, now).open && !!season && season._id === e.seasonId && season.endAt > now;", "return true;", 'R5', '總開關');
  await mutate('索引失敗照查', 'SRC', "        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n", "        await _rqEnsureIndexes();\n", 'R6');
  await mutate('開局登記不看 setupDone', 'PAGE_SRC', "    if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return;\n", "", 'Z3');
}

console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : ''}${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
