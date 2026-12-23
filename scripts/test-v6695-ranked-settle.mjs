#!/usr/bin/env node
/**
 * v6.695 守衛：積分賽 v6.694 獨立複審（sol 6.2，2026-12-07）的修正（伺服器 v1.93）
 *
 *  【S】結算：比賽終態後補齊配對終態（含舊格式）；半套用衝突先標雙方「保留」再寫終態、保留中不能排隊；
 *       各中斷點（含「已寫入但呼叫端收到失敗」）重試都只套用一次；回報與補算同時、拿到舊的比賽物件不會誤判衝突；
 *       admin 處置 finish／revert 以增量套在現值上（保留其他已完成對局），中途失敗重來不重複套用。
 *  【G】首局：房間 PUT 寫入成功後伺服器自己鎖定首局（不靠前端晚到的登記）；之後換局、晚到的登記都不能取代；
 *       房間實例資料不足 ⇒ 安全拒絕。
 *  【E】資格：對局紀錄的 ranked 標記（寫入時依積分賽房名單、結算／作廢時依對局 id 補標）＋配對記下的對局 id；
 *       沒綁定、作廢的積分賽房對局也不算。
 *  【P】競態與成本：取消優先（辨識玩家後第一個等待點之前）、兩種配對雙向互斥（載入 v185 實跑）、跨過截止時間重驗、
 *       停用時不讀賽季／不查配對、新加入的人只配一次（不重跑整個佇列）、n=500 完整配對耗時。
 *  【Z】零影響：剝掉本版後逐位元等於 v6.694；註冊零 DB／計時器、只多一個掛勾；一般對局的戰報一個欄位都不多。
 *  【D】突變：重跑預期那一條。HEAD-FAIL：--src-base 對 v6.694（5ec6baba）跑，逐條紅（Rule 41）。
 */
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6695IfPresent } from './lib/revert-v6695-ranked-settle.mjs';
import { revertV6696IfPresent } from './lib/revert-v6696-ranked-no-casual-min.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '5ec6baba';   // v6.694
const SRV = 'oracle-admin/server_admin_patch.js';
const PAGE = 'src/routes/game/+page.svelte';
const RAPI = 'src/lib/ranked/ranked-api.ts';
const HEAD_FAIL = process.argv.includes('--src-base');
const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  // ⭐v6.696（Rule 40）：本守衛驗的是 v6.695 那一版（含資格門檻 E1）⇒ 先退回 v6.695；v6.696 取消門檻由 test-v6696 實跑
  try { return revertV6696IfPresent(p, normEol(readFileSync(join(ROOT, p), 'utf8'))); } catch { return ''; }
};
let SRC = read(SRV), PAGE_SRC = read(PAGE), RAPI_SRC = read(RAPI);

let pass = 0, fail = 0;
const TESTS = {};
const FAILED = [];
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    fail++; FAILED.push(name.split(' ')[0]); console.log('  FAIL ' + name + ' :: ' + (e && e.message));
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
const tick = () => new Promise((r) => setImmediate(r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── 假 Mongo（Mongo 的 null／$exists／$nin 語意、$addToSet／$pull、寫入前後故障注入）──
function getPath(doc, k) { return k.split('.').reduce((o, kk) => (o == null ? undefined : o[kk]), doc); }
function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (k === '$or') { if (!cond.some((f) => matchOne(doc, f))) return false; continue; }
    const v = getPath(doc, k);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, x] of Object.entries(cond)) {
        // Mongo：{ $in: [null] } 也比得到「欄位不存在」
        const inc = (arr) => arr.includes(v) || (v === undefined && arr.includes(null));
        if (op === '$in' && !inc(x)) return false;
        if (op === '$nin' && inc(x)) return false;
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
  const data = {}; const calls = [];
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = () => data[name];
    const sortBy = (list, spec) => { const [[k, d]] = Object.entries(spec); return list.sort((x, y) => (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d); };
    const hook = async (op, f, phase, upd) => { if (opt.fault) await opt.fault(name, op, f, phase || 'before', upd); };
    return {
      async findOne(f, o) { calls.push(name + '.findOne'); await hook('findOne', f); let l = arr().filter((d) => matchOne(d, f)); if (o && o.sort) l = sortBy(l, o.sort); const out = l[0] ? structuredClone(l[0]) : null; await hook('findOne', f, 'after'); return out; },
      find(f) {
        calls.push(name + '.find');
        let l = arr().filter((d) => matchOne(d, f)); let lim = Infinity;
        const cur = { sort(s) { l = sortBy(l, s); return cur; }, limit(n) { lim = n; return cur; }, async toArray() { await hook('find', f); return structuredClone(l.slice(0, lim)); } };
        return cur;
      },
      async insertOne(doc) { calls.push(name + '.insertOne'); await hook('insertOne', doc); if (arr().some((d) => d._id === doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; } arr().push(structuredClone(doc)); await hook('insertOne', doc, 'after'); return {}; },
      async updateOne(f, upd, o) {
        calls.push(name + '.updateOne');
        await hook('updateOne', f, 'before', upd);
        let d = arr().find((x) => matchOne(x, f));
        if (!d) { if (!(o && o.upsert)) return { matchedCount: 0 }; d = { _id: f._id }; arr().push(d); Object.assign(d, structuredClone(upd.$setOnInsert || {})); }
        Object.assign(d, structuredClone(upd.$set || {}));
        for (const [k, n] of Object.entries(upd.$inc || {})) d[k] = (d[k] || 0) + n;
        for (const [k, x] of Object.entries(upd.$addToSet || {})) { d[k] = Array.isArray(d[k]) ? d[k] : []; if (!d[k].includes(x)) d[k].push(x); }
        for (const [k, x] of Object.entries(upd.$pull || {})) { if (Array.isArray(d[k])) d[k] = d[k].filter((y) => y !== x); }
        await hook('updateOne', f, 'after', upd);
        return { matchedCount: 1 };
      },
      async countDocuments(f, o) {
        calls.push(name + '.countDocuments');
        const n = (opt.records || []).filter((r) => matchOne(r, f)).length;
        return Math.min(n, (o && o.limit) || Infinity);
      },
      async indexes() {
        calls.push(name + '.indexes');
        const pf = { profileVerifiedWinner: { $exists: true } };
        return [{ key: { _id: 1 }, name: '_id_' },
          { key: { 'p1.email': 1, profileVerifiedWinner: 1 }, name: 'rk_elig_p1', partialFilterExpression: pf },
          { key: { 'p2.email': 1, profileVerifiedWinner: 1 }, name: 'rk_elig_p2', partialFilterExpression: pf }];
      },
      createIndex(k, o) { calls.push(name + '.createIndex'); return Promise.resolve(o && o.name); },
    };
  };
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  return { db: { collection: coll }, data, calls };
}
function makeApp() {
  const routes = {};
  const stack = [{ route: { path: '/__first' }, handle: () => {} }];   // 第一個路由（掛勾要搬到它前面）
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; stack.push({ route: { path: p }, handle: h[h.length - 1] }); };
  const uses = [];
  const app = { get: reg('GET'), post: reg('POST'), use: (fn) => { uses.push(fn); stack.push({ handle: fn }); }, locals: {}, _router: { stack } };
  return { app, routes, uses, stack };
}
const DECK = [{ cardId: '1', count: 60 }];
const V185_DEPS = { FR_COLL: 'friends' };
const QUIET = { log() {}, warn() {}, error() {} };
function load(seed = {}, opt = {}) {
  const b190 = block(SRC, 'v190-ranked', 15000), b191 = block(SRC, 'v191-ranked-queue', 8000);
  const M = makeDb(seed, opt);
  const { app, routes, uses, stack } = makeApp();
  const timers = [];
  let who = null;
  const fa = SRC.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = SRC.indexOf('\n', SRC.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const PROF_VALID_FRAMES = new Function(SRC.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  const names = ['_rqTryPair', '_rqQueue', '_rqMatches', '_rqSweep', '_rkSanitizeConfig', '_rkApplyResult', '_rkSettlePairing', '_rkJudgeRoom', '_rqByUid',
    '_rkResumeMatch', '_rkResolveConflict', '_rkRooms', '_rkBindWatch', '_rkRoomsPut', '_rqCasualGames', '_cmQueue', '_cmByUid'];
  const expose = '\nreturn {' + names.map((n) => n + ': typeof ' + n + " === 'undefined' ? undefined : " + n).join(', ') + ', __setPairAt: (t) => { try { _rqPairAt = t; } catch (e) {} }, __seasonReset: () => { _rkSeasonCache.at = 0; } };';
  let api;
  const ident = async () => who;
  const isAdm = (id) => !!id && id.email === 'admin@x.com';
  const tm = (...a) => { timers.push(a); return 0; };
  if (opt.with185) {
    const b185 = block(SRC, 'v185-casual-automatch', 6000);
    const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES', 'tournDeckIssue', 'FR_COLL', 'console',
      flowSrc(SRC) + b185 + b190 + b191 + expose);
    api = fn(app, M.db, ident, isAdm, tm, tm, PROF_VALID_FRAMES, () => null, V185_DEPS.FR_COLL, QUIET);
  } else {
    const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
    const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES',
      'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', flowSrc(SRC) + ns + b190 + b191 + expose);
    api = fn(app, M.db, ident, isAdm, tm, tm, PROF_VALID_FRAMES, () => null, new Map(opt.casualQueue || []), new Map(), QUIET);
  }
  const callAs = async (u, key, body = {}, ip = '1.1.1.1') => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };   // ⭐v6.698（Rule 40）積分賽要求 Email 已驗證；這裡測的是其他行為
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    await routes[key]({ body, headers: { authorization: 'Bearer x', 'cf-connecting-ip': ip } }, res);
    return res;
  };
  // 模擬一次房間 PUT（經過所有 app.use 掛勾；回應送出後觸發 finish）
  const roomPut = async (code, data, statusCode = 200) => {
    const fins = [];
    const res = { statusCode, on(ev, cb) { if (ev === 'finish') fins.push(cb); return this; } };
    let touched = 0;
    const req = { get method() { touched++; return 'PUT'; }, get originalUrl() { touched++; return '/api/rooms/' + code; }, get url() { touched++; return '/api/rooms/' + code; }, body: { data } };
    let nexts = 0;
    for (const l of stack) if (!l.route && typeof l.handle === 'function') l.handle(req, res, () => { nexts++; });
    for (const f of fins) f();
    for (let i = 0; i < 20; i++) await tick();
    return { fins: fins.length, nexts, touched };
  };
  return { api, routes, uses, stack, app, ...M, timers, callAs, roomPut };
}
const NOW = Date.now();
const CFG_OPEN = { _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } };
const SEASON = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
const U = (n) => ({ uid: 'u' + n, email: 'p' + n + '@x.com' });
const P = (n, rating, extra = {}) => ({ _id: 's1__p' + n + '@x.com', seasonId: 's1', email: 'p' + n + '@x.com', rating, rd: 80, vol: 0.06, games: 20, wins: 10, losses: 10, peakTier: 1, ver: 3, ...extra });
const verified = (e, i) => ({ _id: 'g-' + e + '-' + i, mode: 'online', vsAI: false, roomCode: 'R' + i, finalTurn: 9, profileVerifiedWinner: 'x@x.com', p1: { email: e }, p2: { email: 'zz' + i + '@x.com' } });
const RECORDS = [];
for (const e of ['p1@x.com', 'p2@x.com', 'p3@x.com', 'p4@x.com']) for (let i = 0; i < 6; i++) RECORDS.push(verified(e, i));
const base = (extra = {}) => ({ rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], ...extra });
const ROOM = (over = {}, st = {}) => ({ _id: 'RK12', status: 'ended', createdAt: 111, updatedAt: NOW,
  seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'game-over', winner: 0, turn: 6, winReason: '拿完獎賞卡', setupDone: [true, true], ...st } });
const PAIRING = (over = {}) => ({ _id: 'pr1', seasonId: 's1', roomCode: 'RK12', roomCreatedAt: 111, status: 'playing', createdAt: NOW - 60000,
  gameId: 'g1', seatEmails: ['p1@x.com', 'p2@x.com'], a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' }, ...over });
const pl = (L, e) => (L.data.rankedPlayers || []).find((p) => p.email === e);
const report = (L, n, code = 'RK12') => L.callAs(U(n), 'POST /api/ranked/report', { roomCode: code });
/** 讓積分賽房名單認得這間房（正式流程由回報房號寫入；這裡直接放進名單，等同重啟後已載入）。 */
const seedRooms = (L) => { for (const p of L.data.rankedPairings || []) if (L.api._rkRoomsPut) L.api._rkRoomsPut(p); };
const loadS = (seed, opt) => { const L = load(seed, opt); seedRooms(L); return L; };

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【S】結算：終態補齊、半套用衝突的保護與處置' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.694）' : ''));
await T('S1 比賽已寫成 scored、配對終態寫入失敗 ⇒ 重試要補齊配對 done（不可停在 playing）', async () => {
  let failOnce = true;
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f, ph) => { if (failOnce && ph === 'before' && n === 'rankedPairings' && op === 'updateOne' && f && f._id === 'pr1') { failOnce = false; throw new Error('disk'); } } });
  const r1 = await report(L, 1);
  assert.ok(r1.code >= 500, '配對終態寫入中斷要回 5xx：' + r1.code);
  assert.equal(L.data.rankedMatches[0].status, 'scored', '前提：比賽已是終態');
  assert.equal(L.data.rankedPairings[0].status, 'playing', '前提：配對還停在 playing');
  const r2 = await report(L, 2);
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.equal(L.data.rankedPairings[0].status, 'done', '重試要把配對補成 done（v6.694 終態分支提早返回）');
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 21], '不重複套用');
});
await T('S2 舊格式（沒有計畫）已是終態、配對仍在 playing ⇒ 補齊配對', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: false, status: 'unscored', applied: true, gameId: 'g1' }] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(L.data.rankedPairings[0].status, 'done', '舊格式終態也要補配對');
  const L2 = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: true, applied: true, gameId: 'g1' }] }), { records: RECORDS });
  const r2 = await report(L2, 1);
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.deepEqual([L2.data.rankedMatches[0].status, L2.data.rankedPairings[0].status], ['scored', 'done'], '舊格式（雙方已寫完）要收尾並補配對');
});
await T('S3 半套用衝突：一方已套用、另一方被別場改過 ⇒ 雙方標保留、配對 conflict、保留中不能排隊、狀態頁顯示保留', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f, ph) => {
      // p1 套用完、輪到 p2 之前，別場把 p2 改掉（ver 前進、lastMatch 是別場）
      if (ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p1@x.com' && 'ver' in f) {
        const d = L.data.rankedPlayers.find((x) => x._id === 's1__p2@x.com'); d.ver = 9; d.lastMatch = 'other';
      }
    } });
  const r = await report(L, 1);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.result.scored, false, '衝突不顯示已計分');
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 20], '前提：半套用（一方 21、一方 20）');
  assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['conflict', 'conflict']);
  assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [['pr1'], ['pr1']], '雙方都要標保留');
  L.data.rooms = [];
  const j = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(j.body.code, 'ranked-hold', '保留中不能排下一場：' + JSON.stringify(j.body));
  const st = await L.callAs(U(2), 'GET /api/ranked/status', {});
  assert.equal(st.body.me && st.body.me.hold, true, '狀態頁要顯示保留');
});
await T('S4 衝突的各中斷點（標保留、比賽終態、配對終態）⇒ 重試補齊，雙方保留標記不缺', async () => {
  for (const point of ['hold', 'matchConflict', 'pairConflict']) {
    let armed = true;
    const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
      fault: async (n, op, f, ph) => {
        if (ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p1@x.com' && 'ver' in f) {
          const d = L.data.rankedPlayers.find((x) => x._id === 's1__p2@x.com'); if (d.ver === 3) { d.ver = 9; d.lastMatch = 'other'; }
        }
        if (!armed || ph !== 'before' || op !== 'updateOne') return;
        const m = L.data.rankedMatches && L.data.rankedMatches[0];
        if (point === 'hold' && n === 'rankedPlayers' && !('ver' in (f || {})) && m && m.status === 'pending' && m.appliedA) { armed = false; throw new Error('x'); }
        if (point === 'matchConflict' && n === 'rankedMatches' && m && m.status === 'pending' && m.appliedA && (pl(L, 'p2@x.com').holds || []).length) { armed = false; throw new Error('x'); }
        if (point === 'pairConflict' && n === 'rankedPairings' && m && m.status === 'conflict') { armed = false; throw new Error('x'); }
      } });
    const r1 = await report(L, 1);
    assert.ok(r1.code >= 500, point + '：中斷要回 5xx');
    assert.equal(armed, false, point + '：前提：故障點有被走到');
    const r2 = await report(L, 2);
    assert.equal(r2.code, 200, point + '：' + JSON.stringify(r2.body));
    assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['conflict', 'conflict'], point + '：終態要補齊');
    assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [['pr1'], ['pr1']], point + '：雙方保留');
    assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 20], point + '：不重複套用');
  }
});
await T('S10 v6.694 留下的衝突（雙方沒有保留標記）⇒ 再次回報時補標雙方保留，處置前不能排隊', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1510, { lastMatch: 'pr1', ver: 4 }), P(2, 1500)], rankedPairings: [PAIRING({ status: 'conflict' })], rooms: [],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: true, status: 'conflict', appliedA: true, appliedB: false,
      plan: [{ pid: 's1__p1@x.com', fromVer: 3, set: {} }, { pid: 's1__p2@x.com', fromVer: 3, set: {} }], gameId: 'g1' }] }), { records: RECORDS });
  const r = await report(L, 2);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [['pr1'], ['pr1']], '舊衝突要補標保留');
  const j = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(j.body.code, 'ranked-hold');
  // 前端一場只回報一次 ⇒ 沒有再回報、直接排隊也要擋（排隊會結算 conflict 配對並補標）
  const L2 = loadS(base({ rankedPlayers: [P(1, 1510, { lastMatch: 'pr1', ver: 4 }), P(2, 1500)], rankedPairings: [PAIRING({ status: 'conflict' })], rooms: [],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: true, status: 'conflict', appliedA: true, appliedB: false,
      plan: [{ pid: 's1__p1@x.com', fromVer: 3, set: {} }, { pid: 's1__p2@x.com', fromVer: 3, set: {} }], gameId: 'g1' }] }), { records: RECORDS });
  const j2 = await L2.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(j2.body.code, 'ranked-hold', '排隊時要補標並擋下：' + JSON.stringify(j2.body));
});
const mkConflict = (opt2 = {}) => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f, ph, u) => {
      if (ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p1@x.com' && 'ver' in f) {
        const d = L.data.rankedPlayers.find((x) => x._id === 's1__p2@x.com'); if (d.ver === 3) { d.ver = 9; d.lastMatch = 'other'; }
      }
      if (opt2.fault) await opt2.fault(n, op, f, ph, u, L);
    } });
  return L;
};
const ADM = { uid: 'ad', email: 'admin@x.com' };
const resolve = (L, action) => L.callAs(ADM, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action });
await T('S11 處置收尾中斷（配對終態或解除保留寫入失敗）⇒ 同一動作重按會補齊，雙方不會被永久保留', async () => {
  for (const [action, pred] of [['finish', (n, u) => n === 'rankedPairings' && u && u.$set && u.$set.status === 'done'], ['revert', (n, u) => n === 'rankedPlayers' && u && u.$pull]]) {
    let armed = false;
    const L = mkConflict({ fault: async (n, op, f, ph, u) => { if (armed && ph === 'before' && op === 'updateOne' && pred(n, u)) { armed = false; throw new Error('x'); } } });
    await report(L, 1);
    assert.equal(L.data.rankedMatches[0].status, 'conflict', '前提：衝突');
    armed = true;
    const r1 = await resolve(L, action);
    assert.ok(r1.code >= 500 && !armed, action + '：前提：收尾中斷');
    const r2 = await resolve(L, action);
    assert.equal(r2.code, 200, action + '：同一動作重按要能補齊：' + JSON.stringify(r2.body));
    assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [[], []], action + '：保留要解除');
    assert.notEqual(L.data.rankedPairings[0].status, 'conflict', action + '：配對要到終態');
    L.data.rooms = [];
    const j = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
    assert.notEqual(j.body.code, 'ranked-hold', action + '：處置後可以排隊');
  }
});
await T('S12 回報補標保留與 admin 處置交錯 ⇒ 處置後不可留下保留', async () => {
  let gateOn = false, rel; const gate = new Promise((r) => { rel = r; }); let hit = 0;
  const L = mkConflict({ fault: async (n, op, f, ph, u) => { if (gateOn && ph === 'before' && n === 'rankedPlayers' && op === 'updateOne' && u && u.$addToSet && hit++ === 0) await gate; } });
  await report(L, 1);
  gateOn = true;
  const rp = report(L, 2);
  for (let i = 0; i < 50 && !hit; i++) await tick();
  assert.ok(hit, '前提：回報停在補標保留');
  gateOn = false;
  const r = await resolve(L, 'finish');
  assert.equal(r.code, 200, JSON.stringify(r.body));
  rel(); await rp;
  assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [[], []], '處置後的保留要撤掉');
});
await T('S13 舊格式衝突（沒有計畫）⇒ 補算／撤銷拒絕，但「只解除保留」可用；解除後可排隊', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500, { holds: ['pr1'] }), P(2, 1500, { holds: ['pr1'] })], rankedPairings: [PAIRING({ status: 'conflict' })], rooms: [],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', winner: 0, scored: true, status: 'conflict', gameId: 'g1' }] }), { records: RECORDS });
  assert.equal((await resolve(L, 'finish')).code, 409, '舊格式不可自動補算');
  const r = await resolve(L, 'release');
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual([pl(L, 'p1@x.com').holds, pl(L, 'p2@x.com').holds], [[], []]);
  assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status, L.data.rankedPairings[0].voidReason], ['released', 'void', 'admin-released']);
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p1@x.com').rating], [20, 1500], '只解除保留：不動分數');
  const j = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.notEqual(j.body.code, 'ranked-hold');
});
await T('S14 revert 中斷後改按 finish ⇒ 拒絕（處置中鎖）；同一動作重按完成且分數正確', async () => {
  let armed = false;
  const L = mkConflict({ fault: async (n, op, f, ph, u) => { if (armed && ph === 'before' && n === 'rankedMatches' && op === 'updateOne' && u && u.$set && u.$set.appliedA === false) { armed = false; throw new Error('x'); } } });
  await report(L, 1);
  armed = true;
  const r1 = await resolve(L, 'revert');
  assert.ok(r1.code >= 500 && !armed, '前提：revert 中斷在旗標');
  const r2 = await resolve(L, 'finish');
  assert.equal(r2.code, 409, '另一種處置要被拒絕：' + JSON.stringify(r2.body));
  const r3 = await resolve(L, 'revert');
  assert.equal(r3.code, 200, JSON.stringify(r3.body));
  const a = pl(L, 'p1@x.com');
  assert.deepEqual([a.games, Math.round(a.rating)], [20, 1500], 'revert 只扣一次');
  assert.equal(L.data.rankedMatches[0].status, 'reverted');
});
await T('S15 補算因永久錯誤卡住（玩家資料不見）⇒「只解除保留」仍可用（不受處置鎖限制）', async () => {
  const L = mkConflict();
  await report(L, 1);
  L.data.rankedPlayers = L.data.rankedPlayers.filter((x) => x._id !== 's1__p2@x.com');
  assert.equal((await resolve(L, 'finish')).code, 409, '前提：補算卡住');
  const r = await resolve(L, 'release');
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(pl(L, 'p1@x.com').holds, []);
  assert.equal(L.data.rankedPairings[0].voidReason, 'admin-released');
});
await T('S16 精確撤銷（這場之後玩家資料沒變）⇒ rd／vol／最高階級回到快照，當天計數減回', async () => {
  const L = mkConflict();
  await report(L, 1);
  const m = L.data.rankedMatches[0];
  const prev = m.plan[0].prev;
  const n0 = pl(L, 'p1@x.com').daily.n;
  const r = await resolve(L, 'revert');
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const a = pl(L, 'p1@x.com');
  assert.deepEqual([a.rd, a.vol, a.peakTier, a.rating, a.games], [prev.rd, prev.vol, prev.peakTier, 1500, 20], '精確還原');
  assert.equal(a.daily.n, n0 - 1, '當天計數減回');
});
await T('S5 正常結算的每個中斷點（寫入前失敗、已寫入但呼叫端收到失敗）⇒ 重試後雙方各只套用一次、終態齊全', async () => {
  const S = (u) => (u && u.$set) || {};
  const points = [
    ['rankedPlayers', (f) => f && f._id === 's1__p1@x.com' && 'ver' in f], ['rankedMatches', (f, u) => S(u).appliedA === true],
    ['rankedPlayers', (f) => f && f._id === 's1__p2@x.com' && 'ver' in f], ['rankedMatches', (f, u) => S(u).appliedB === true],
    ['rankedMatches', (f, u) => S(u).status === 'scored'],
    ['rankedPairings', (f, u) => S(u).status === 'done'],
  ];
  let walked = 0;
  for (const [coll, pred] of points) for (const phase of ['before', 'after']) {
    let armed = true;
    const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
      fault: async (n, op, f, ph, u) => { if (armed && ph === phase && n === coll && op === 'updateOne' && pred(f, u)) { armed = false; throw new Error('boom'); } } });
    const r1 = await report(L, 1);
    if (!armed) walked++;
    assert.equal(armed, false, coll + '/' + phase + '：故障點沒被走到');
    assert.ok(r1.code >= 500, coll + '/' + phase + '：要回 5xx');
    const r2 = await report(L, 2);
    assert.equal(r2.code, 200, coll + '/' + phase + '：' + JSON.stringify(r2.body));
    assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games, pl(L, 'p1@x.com').wins, pl(L, 'p2@x.com').losses], [21, 21, 11, 11], coll + '/' + phase + '：只套用一次');
    assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['scored', 'done'], coll + '/' + phase + '：終態齊全');
  }
  assert.equal(walked, 12, '12 個中斷點都要走到');
});
await T('S6 拿到舊的比賽物件（別的請求已套用完、玩家之後又打了一場）⇒ 不可誤判衝突', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS });
  assert.equal((await report(L, 1)).code, 200);
  const done = structuredClone(L.data.rankedMatches[0]);
  // 舊的物件：還沒套用（另一個請求在套用前讀到的）
  const stale = { ...done, status: 'pending', appliedA: false, appliedB: false };
  // 玩家 p1 後來又打完一場（lastMatch 換成別場、ver 前進）
  const d1 = L.data.rankedPlayers.find((x) => x._id === 's1__p1@x.com'); d1.lastMatch = 'pr2'; d1.ver = 99;
  const r = await L.api._rkResumeMatch(stale, Date.now(), true);
  assert.notEqual(r.status, 'conflict', '舊物件要以最新的比賽狀態為準');
  assert.equal(L.data.rankedMatches[0].status, 'scored', '比賽不可被改成 conflict');
  assert.equal((d1.holds || []).length, 0, '不可標保留');
});
await T('S7 回報與排隊補算同時進行 ⇒ 只套用一次、沒有衝突', async () => {
  let rel; const gate = new Promise((r) => { rel = r; }); let gated = 0;
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f, ph) => { if (ph === 'before' && n === 'rankedPlayers' && op === 'updateOne' && f && 'ver' in f && gated++ === 0) await gate; } });
  const a = report(L, 1);
  for (let i = 0; i < 50 && gated === 0; i++) await tick();
  const b = L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK });
  for (let i = 0; i < 50; i++) await tick();
  rel();
  const [ra] = await Promise.all([a, b]);
  assert.equal(ra.code, 200, JSON.stringify(ra.body));
  assert.deepEqual([pl(L, 'p1@x.com').games, pl(L, 'p2@x.com').games], [21, 21]);
  assert.equal(L.data.rankedMatches[0].status, 'scored');
});
await T('S8 admin 處置：finish 補上沒套用的一方、revert 退回已套用的一方；以增量套在現值上（保留其他已完成對局）；保留標記解除', async () => {
  const mk = () => {
    const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
      fault: async (n, op, f, ph) => {
        if (ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p1@x.com' && 'ver' in f) {
          const d = L.data.rankedPlayers.find((x) => x._id === 's1__p2@x.com'); if (d.ver === 3) { d.ver = 9; d.lastMatch = 'other'; }
        }
      } });
    return L;
  };
  const adm = { uid: 'ad', email: 'admin@x.com' };
  // finish
  const L = mk();
  await report(L, 1);
  const m = L.data.rankedMatches[0];
  assert.equal(m.status, 'conflict', '前提：衝突');
  const dR = m.plan[1].set.rating - m.before[1].rating;
  const r = await L.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const p2 = pl(L, 'p2@x.com');
  assert.deepEqual([p2.games, p2.losses], [21, 11], 'finish：p2 補上一場敗場');
  assert.ok(p2.daily && p2.daily.n === 1, 'finish：玩家當天沒有計數時也要補上每日與同組計數：' + JSON.stringify(p2.daily));
  assert.ok(Math.abs(p2.rating - (1500 + dR)) < 0.02, 'finish：分數加上這場的增量');
  assert.deepEqual([L.data.rankedMatches[0].status, L.data.rankedPairings[0].status], ['scored', 'done']);
  assert.deepEqual([pl(L, 'p1@x.com').holds, p2.holds], [[], []], '保留標記解除');
  const again = await L.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' });
  assert.equal(again.code, 200, '同一動作重按只補收尾');
  assert.deepEqual([pl(L, 'p2@x.com').games], [21], '重按不可重複套用');
  assert.equal((await L.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' })).code, 409, '已處置完成的不可改用另一種動作');
  // revert：p1 已套用，之後又有一場別的結果（+10 分、+1 場）⇒ 退回這場的增量，保留那一場
  const L2 = mk();
  await report(L2, 1);
  const m2 = L2.data.rankedMatches[0];
  const dA = m2.plan[0].set.rating - m2.before[0].rating;
  const a = L2.data.rankedPlayers.find((x) => x._id === 's1__p1@x.com');
  a.rating += 10; a.games += 1; a.wins += 1; a.ver += 1; a.lastMatch = 'pr9';
  const r1 = await L2.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' });
  assert.equal(r1.code, 200, JSON.stringify(r1.body));
  const pa = pl(L2, 'p1@x.com');
  assert.deepEqual([pa.games, pa.wins], [21, 11], 'revert：只扣這場（保留後來那一場）');
  assert.ok(Math.abs(pa.rating - (1500 + dA + 10 - dA)) < 0.02, 'revert：分數扣回這場的增量，後來的 +10 保留');
  assert.deepEqual([L2.data.rankedMatches[0].status, L2.data.rankedPairings[0].status, L2.data.rankedPairings[0].voidReason], ['reverted', 'void', 'admin-reverted']);
  assert.deepEqual([pa.holds, pl(L2, 'p2@x.com').holds], [[], []]);
  assert.deepEqual([pl(L2, 'p2@x.com').games], [20], 'revert：沒套用的一方不動');
});
await T('S9 admin 處置中途「已寫入但呼叫端收到失敗」⇒ 重來不重複套用', async () => {
  let armed = false;
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS,
    fault: async (n, op, f, ph) => {
      if (ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p1@x.com' && 'ver' in f && f.ver === 3) {
        const d = L.data.rankedPlayers.find((x) => x._id === 's1__p2@x.com'); if (d.ver === 3) { d.ver = 9; d.lastMatch = 'other'; }
      }
      if (armed && ph === 'after' && n === 'rankedPlayers' && op === 'updateOne' && f && f._id === 's1__p2@x.com' && 'ver' in f) { armed = false; throw new Error('written-but-failed'); }
    } });
  await report(L, 1);
  assert.equal(L.data.rankedMatches[0].status, 'conflict', '前提：衝突');
  const adm = { uid: 'ad', email: 'admin@x.com' };
  armed = true;
  const r1 = await L.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' });
  assert.ok(r1.code >= 500, '第一次處置中斷：' + r1.code);
  assert.equal(pl(L, 'p2@x.com').games, 21, '前提：p2 已寫入');
  const r2 = await L.callAs(adm, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' });
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.deepEqual([pl(L, 'p2@x.com').games, pl(L, 'p2@x.com').losses], [21, 11], '重來不可套兩次');
});

console.log('\n【G】首局：伺服器在房間 PUT 之後自己鎖定');
const LOBBY_PAIR = (over = {}) => PAIRING({ gameId: null, seatEmails: null, ...over });
const PLAYING_ROOM = (st = {}) => ROOM({ status: 'playing' }, { phase: 'playing', winner: null, turn: 1, ...st });
await T('G1 雙方完成開局後的房間 PUT ⇒ 伺服器自己鎖定首局（前端沒送登記）；打完照常計分', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [LOBBY_PAIR()], rooms: [PLAYING_ROOM()] }), { records: RECORDS });
  assert.ok(L.api._rkBindWatch && L.api._rkBindWatch.has('RK12'), '前提：房號在待鎖定名單');
  await L.roomPut('RK12', PLAYING_ROOM());
  const pr = L.data.rankedPairings[0];
  assert.deepEqual([pr.gameId, pr.seatEmails, pr.boundBy], ['g1', ['p1@x.com', 'p2@x.com'], 'server'], '伺服器要自己鎖定首局：' + JSON.stringify(pr));
  L.data.rooms = [ROOM()];
  const r = await report(L, 1);
  assert.equal(r.body.result && r.body.result.scored, true, '正常打完要計分（不是 unbound）：' + JSON.stringify(r.body));
});
await T('G2 還沒完成開局的 PUT 不讀 DB；一般房的 PUT 零成本（名單空時不掛 finish）', async () => {
  const L = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [PLAYING_ROOM({ setupDone: [true, false], phase: 'setup' })] }), { records: RECORDS });
  const c0 = L.calls.length;
  const r = await L.roomPut('RK12', PLAYING_ROOM({ setupDone: [true, false], phase: 'setup' }));
  assert.equal(r.fins, 1, '前提：積分賽房掛了 finish');
  assert.equal(L.calls.length, c0, '還沒開局不可讀 DB');
  const r2 = await L.roomPut('ZZZZ', PLAYING_ROOM());
  assert.deepEqual([r2.fins, L.calls.length], [0, c0], '一般房不掛 finish、不讀 DB');
  const E = load(base(), { records: RECORDS });
  const r3 = await E.roomPut('ZZZZ', PLAYING_ROOM());
  assert.deepEqual([r3.fins, r3.nexts, r3.touched, E.calls.length], [0, 1, 0, 0], '名單空：第一行就放行（連方法與網址都不讀）');
  assert.ok(L.uses.length === 1, '只多一個掛勾');
  assert.ok(!L.stack[0].route && L.stack[0].handle === L.uses[0], '掛勾要搬到第一個路由之前');
});
await T('G3 鎖定後換局（重開、再來一局）的 PUT 與晚到的前端登記都不能取代首局', async () => {
  const L = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [PLAYING_ROOM()] }), { records: RECORDS });
  await L.roomPut('RK12', PLAYING_ROOM());
  L.data.rooms = [PLAYING_ROOM({ id: 'g2' })];
  await L.roomPut('RK12', PLAYING_ROOM({ id: 'g2' }));
  const b = await L.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(L.data.rankedPairings[0].gameId, 'g1', '首局不可被取代');
  assert.equal(b.body.gameId, 'g1');
  // 同時：伺服器掛勾停在讀房間，前端登記先鎖定 g1；之後房間換成 g2 才放行 ⇒ 不可覆蓋
  let gateOn = true, rel; const gate = new Promise((r) => { rel = r; }); let hit = 0;
  const C = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [PLAYING_ROOM()] }), { records: RECORDS,
    fault: async (n, op) => { if (gateOn && n === 'rooms' && op === 'findOne' && hit++ === 0) await gate; } });
  const sp = C.roomPut('RK12', PLAYING_ROOM());
  for (let i = 0; i < 50 && !hit; i++) await tick();
  assert.ok(hit, '前提：伺服器停在讀房間');
  gateOn = false;
  const cb = await C.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(cb.body.gameId, 'g1', '前提：前端先鎖定 g1');
  C.data.rooms = [PLAYING_ROOM({ id: 'g2' })];
  rel(); await sp;
  assert.equal(C.data.rankedPairings[0].gameId, 'g1', '後到的鎖定不可覆蓋先寫入的首局');
});
await T('G4 房間實例資料不足（配對或房間沒有建立時間）⇒ 安全拒絕：不鎖定、不計分；回報房號也拒絕', async () => {
  const L = loadS(base({ rankedPairings: [LOBBY_PAIR({ roomCreatedAt: null })], rooms: [{ ...PLAYING_ROOM(), createdAt: null }] }), { records: RECORDS });
  await L.roomPut('RK12', PLAYING_ROOM());
  assert.equal(L.data.rankedPairings[0].gameId, null, '沒有房間實例不可鎖定');
  const j = L.api._rkJudgeRoom(PAIRING({ roomCreatedAt: null }), ROOM());
  assert.ok(j.error, '沒有房間實例不可判定：' + JSON.stringify(j));
  const j2 = L.api._rkJudgeRoom(PAIRING(), ROOM({ createdAt: undefined }));
  assert.ok(j2.error, '房間沒有建立時間不可判定');
  // 回報房號：房間沒有 createdAt ⇒ 拒絕
  const M = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS });
  await M.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await M.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...M.api._rqMatches.values()][0];
  assert.ok(m, '前提：配到');
  await M.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await M.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  M.data.rooms = [{ _id: 'RK12', status: 'lobby', seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  const r = await M.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal((M.data.rankedPairings || []).length, 0, '沒有建立時間的房間不可寫成正式配對');
  assert.equal(r.code, 409);
});
await T('G5 正對照：認回座位（換連線 uid、email 相同）照常計分；回報房號寫入後名單與待鎖定都有這間房', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM({ seats: [{ uid: 'y1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }] })] }), { records: RECORDS });
  const r = await report(L, 1);
  assert.equal(r.body.result && r.body.result.scored, true);
  const M = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS });
  await M.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await M.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...M.api._rqMatches.values()][0];
  await M.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await M.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  M.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 222, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  const rr = await M.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(rr.code, 200, JSON.stringify(rr.body));
  assert.ok(M.api._rkRooms.has('RK12') && M.api._rkBindWatch.has('RK12'), '寫入後要進名單與待鎖定');
  assert.equal(M.data.rankedPairings[0].a.deck, '1:60', '牌組送檢資料要存進配對（C 版核對用）');
});

await T('G6 大廳 PUT（gameState 為 null）不讀 DB；房號被重用 ⇒ 讀一次後移出待鎖定；被放棄太久的配對不算積分賽房、不讀 DB', async () => {
  const L = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [] }] }), { records: RECORDS });
  const c0 = L.calls.length;
  for (let i = 0; i < 3; i++) await L.roomPut('RK12', { status: 'lobby', gameState: null });
  assert.equal(L.calls.length, c0, '大廳 PUT 不可讀 DB');
  // 房號被一般房重用（建立時間不同）且已開局
  L.data.rooms = [{ ...PLAYING_ROOM(), createdAt: 999 }];
  await L.roomPut('RK12', PLAYING_ROOM());
  const c1 = L.calls.length;
  assert.ok(c1 > c0, '前提：第一次會讀');
  assert.ok(!L.api._rkBindWatch.has('RK12'), '房號重用 ⇒ 移出待鎖定');
  for (let i = 0; i < 3; i++) await L.roomPut('RK12', PLAYING_ROOM());
  assert.equal(L.calls.length, c1, '移出後同房號的 PUT 不再讀 DB');
  // 被放棄的配對（建立超過 3 小時仍 playing）
  const S = loadS(base({ rankedPairings: [LOBBY_PAIR({ createdAt: Date.now() - 4 * 3600000 })], rooms: [PLAYING_ROOM()] }), { records: RECORDS });
  assert.equal(S.app.locals.ptcgRankedRoom('RK12'), false, '放棄的配對不再讓同房號被標成積分賽房');
  const s0 = S.calls.length;
  await S.roomPut('RK12', PLAYING_ROOM());
  assert.equal(S.calls.length, s0, '放棄的配對不讀 DB');
  assert.equal(L.app.locals.ptcgRankedRoom('RK12'), true, '正對照：進行中的配對是積分賽房');
});
await T('G7 重啟後名單從 DB 載入（進行中＋最近結束、不含太舊的）；載入後伺服器照常鎖定；寫入失敗的 PUT 不鎖定', async () => {
  const old = PAIRING({ _id: 'pr0', roomCode: 'OLD1', status: 'done', doneAt: Date.now() - 3 * 3600000 });
  const recent = PAIRING({ _id: 'pr9', roomCode: 'NEW9', status: 'done', doneAt: Date.now() - 60000 });
  const L = load(base({ rankedPairings: [LOBBY_PAIR(), old, recent], rooms: [PLAYING_ROOM()] }), { records: RECORDS });
  assert.equal(L.api._rkRooms.size, 0, '前提：重啟後名單是空的');
  await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'ZZZZ' });   // 任何一支積分賽請求都會觸發載入
  assert.ok(L.api._rkRooms.has('RK12') && L.api._rkBindWatch.has('RK12'), '進行中的配對要載入並待鎖定');
  assert.ok(L.api._rkRooms.has('NEW9'), '最近結束的要載入（給晚到的戰報與回報）');
  assert.ok(!L.api._rkRooms.has('OLD1'), '太舊的不載入');
  const f0 = L.calls.filter((c) => c === 'rankedPairings.findOne').length;
  await report(L, 1, 'ZZZZ');
  assert.equal(L.calls.filter((c) => c === 'rankedPairings.findOne').length, f0, '名單外的房號回報不讀配對');
  await L.roomPut('RK12', PLAYING_ROOM(), 409);
  assert.equal(L.data.rankedPairings[0].gameId, null, '寫入失敗的 PUT 不可鎖定');
  await L.roomPut('RK12', PLAYING_ROOM());
  assert.equal(L.data.rankedPairings[0].gameId, 'g1', '載入後伺服器照常鎖定');
  L.data.rooms = [ROOM()];
  await report(L, 1);
  assert.ok(L.api._rkRooms.get('RK12').doneAt > 0, '結算後名單標結束');
});
await T('G8 首局身分：房間實例不同、座位不是配對雙方、還沒進入對戰 ⇒ 都不鎖定（各自單獨成立）', async () => {
  const cases = [
    ['實例不同', { ...PLAYING_ROOM(), createdAt: 999 }],
    ['座位不符', PLAYING_ROOM({ seats: undefined }) && { ...PLAYING_ROOM(), seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x9', email: 'p9@x.com' }] }],
    ['還沒進入對戰', PLAYING_ROOM({ phase: 'setup' })],
  ];
  for (const [name, room] of cases) {
    const L = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [room] }), { records: RECORDS });
    const b = await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
    assert.equal(L.data.rankedPairings[0].gameId, null, name + '：不可鎖定：' + JSON.stringify(b.body));
  }
  const ok = loadS(base({ rankedPairings: [LOBBY_PAIR()], rooms: [PLAYING_ROOM()] }), { records: RECORDS });
  await ok.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(ok.data.rankedPairings[0].gameId, 'g1', '正對照：條件齊全要鎖定');
});

console.log('\n【E】資格：可持久辨識的對局分類');
await T('E1 對局紀錄標 ranked、配對記下的對局 id（含作廢當下的對局）都不算一般對戰', async () => {
  const recs = [...RECORDS.filter((r) => r.p1.email !== 'p1@x.com'),
    verified('p1@x.com', 0), verified('p1@x.com', 1), verified('p1@x.com', 2), verified('p1@x.com', 3),
    { ...verified('p1@x.com', 4), ranked: true }, { ...verified('p1@x.com', 5), _id: 'gv' }];
  const L = load(base({ rankedPairings: [PAIRING({ status: 'void', gameId: null, recGameId: 'gv' })] }), { records: recs });
  const n = await L.api._rqCasualGames('p1@x.com', 10);
  assert.equal(n, 4, 'ranked 標記與作廢對局都要排除（6 場只剩 4 場）：' + n);
});
await T('E2 /api/match-result：積分賽房的對局標 ranked（名單或前端旗標）；一般對局一個欄位都不多；已存在的紀錄走 $set', async () => {
  const s1 = SRC.indexOf('        // >>> v193-ranked-record-mark\n'), e1 = SRC.indexOf('        // <<< v193-ranked-record-mark\n');
  const s2 = SRC.indexOf('        // >>> v193-ranked-record-mark-write\n'), e2 = SRC.indexOf('        // <<< v193-ranked-record-mark-write\n');
  assert.ok(s1 > 0 && e1 > s1 && s2 > e1 && e2 > s2, '要有兩段標記程式');
  const mr = SRC.slice(SRC.indexOf("app.post('/api/match-result'"), SRC.indexOf("app.get('/api/admin/match-records'"));
  assert.ok(mr.includes(SRC.slice(s1, e1)) && mr.indexOf(SRC.slice(s2, e2)) > mr.indexOf('const write = { $setOnInsert: doc };') && mr.indexOf(SRC.slice(s2, e2)) < mr.indexOf("db.collection('matchRecords').updateOne("), '要在 match-result 裡、寫入之前');
  const mark = new Function('doc', 'body', 'app', SRC.slice(s1, e1));
  const wr = new Function('doc', 'write', SRC.slice(s2, e2) + '\nreturn write;');
  const run = (doc, body, app, verified) => { mark(doc, body, app); const w = { $setOnInsert: doc }; if (verified) w.$set = { profileVerifiedWinner: 'x' }; return wr(doc, w); };
  const L = loadS(base({ rankedPairings: [PAIRING()] }), { records: RECORDS });
  const w1 = run({ mode: 'online', roomCode: 'RK12' }, {}, L.app, false);
  assert.deepEqual(w1, { $setOnInsert: { mode: 'online', roomCode: 'RK12' }, $set: { ranked: true } }, '名單上的房間要標 ranked（$set，不放 $setOnInsert）');
  const w2 = run({ mode: 'online', roomCode: 'ABCD' }, { ranked: true }, L.app, true);
  assert.deepEqual(w2.$set, { profileVerifiedWinner: 'x' }, '玩家端送的旗標不採信（一方偽造會讓對手的一般場數少算）');
  const w3 = run({ mode: 'online', roomCode: 'ABCD' }, {}, L.app, true);
  assert.deepEqual(w3, { $setOnInsert: { mode: 'online', roomCode: 'ABCD' }, $set: { profileVerifiedWinner: 'x' } }, '一般房：一個欄位都不多');
  const w4 = run({ mode: 'local', roomCode: 'RK12' }, {}, L.app, false);
  assert.deepEqual(w4, { $setOnInsert: { mode: 'local', roomCode: 'RK12' } }, '本機對局不標');
});
await T('E3 結算時依對局 id 補標紀錄（紀錄已存在才標、不新增）；作廢時也標作廢當下的對局', async () => {
  const L = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()], matchRecords: [{ _id: 'g1', mode: 'online' }] }), { records: RECORDS });
  await report(L, 1);
  assert.equal(L.data.matchRecords[0].ranked, true, '結算要補標對局紀錄');
  assert.equal(L.data.rankedMatches[0].recMarked, true);
  const L2 = loadS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()] }), { records: RECORDS });
  await report(L2, 1);
  assert.equal((L2.data.matchRecords || []).length, 0, '紀錄不存在不可新增');
  const L3 = loadS(base({ rankedPairings: [PAIRING({ gameId: null })], rooms: [ROOM({}, { id: 'gx' })], matchRecords: [{ _id: 'gx', mode: 'online' }] }), { records: RECORDS });
  L3.data.rooms[0].status = 'playing'; L3.data.rooms[0].updatedAt = NOW - 31 * 60000;
  await report(L3, 1);
  assert.deepEqual([L3.data.rankedPairings[0].status, L3.data.rankedPairings[0].recGameId, L3.data.matchRecords[0].ranked], ['void', 'gx', true], '作廢要記下並標當下的對局');
  assert.ok(L3.api._rkRooms.get('RK12').doneAt > 0 && !L3.api._rkBindWatch.has('RK12'), '作廢要標名單結束、移出待鎖定');
});

console.log('\n【P】競態與成本');
await T('P1 取消優先：加入在讀設定時按取消 ⇒ 不排進去', async () => {
  let rel; const gate = new Promise((r) => { rel = r; }); let hit = 0;
  const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, fault: async (n, op) => { if (n === 'rankedConfig' && op === 'findOne' && hit++ === 0) await gate; } });
  const j = L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  for (let i = 0; i < 50 && !hit; i++) await tick();
  assert.ok(hit, '前提：停在讀設定');
  const lv = L.callAs(U(1), 'POST /api/ranked-match/leave', {});
  for (let i = 0; i < 20; i++) await tick();
  rel(); await lv; const r = await j;
  assert.equal(L.api._rqQueue.size, 0, '取消後不可入列：' + JSON.stringify(r.body));
});
await T('P2 兩種配對雙向互斥（載入 v185 實跑）：一般配對等封鎖名單時排進積分賽 ⇒ 一般配對要擋；反之亦然', async () => {
  // (a) 一般配對在讀封鎖名單時，同帳號排進積分賽
  {
    let rel; const gate = new Promise((r) => { rel = r; }); let hit = 0;
    const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, with185: true, fault: async (n, op) => { if (n === 'friends' && op === 'find' && hit++ === 0) await gate; } });
    const c = L.callAs(U(1), 'POST /api/casual-match/join', { deckEntries: DECK });
    for (let i = 0; i < 50 && !hit; i++) await tick();
    assert.ok(hit, '前提：一般配對停在讀封鎖名單');
    const rk = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
    assert.equal(rk.body.state, 'searching', '前提：積分賽已排進去：' + JSON.stringify(rk.body));
    rel(); const rc = await c;
    assert.ok(!(L.api._cmQueue.has('u1') && L.api._rqQueue.has('u1')), '不可同時在兩個佇列：' + JSON.stringify(rc.body));
    assert.equal(rc.code, 409, '一般配對要回 409');
  }
  // (b) 積分賽在讀資格時，同帳號排進一般配對
  {
    let rel; const gate = new Promise((r) => { rel = r; }); let hit = 0;
    const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, with185: true, fault: async (n, op) => { if (n === 'rankedPlayers' && op === 'findOne' && hit++ === 0) await gate; } });
    const rk = L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
    for (let i = 0; i < 80 && !hit; i++) await tick();
    assert.ok(hit, '前提：積分賽停在讀資格');
    const c = await L.callAs(U(1), 'POST /api/casual-match/join', { deckEntries: DECK });
    assert.equal(c.body.state, 'searching', '前提：一般配對已排進去：' + JSON.stringify(c.body));
    rel(); const rr = await rk;
    assert.ok(!(L.api._cmQueue.has('u1') && L.api._rqQueue.has('u1')), '不可同時在兩個佇列：' + JSON.stringify(rr.body));
  }
});
await T('P3 接受時讀賽季期間跨過季末 ⇒ 不進入建房（用等待之後的時間重驗）', async () => {
  let slow = false;
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS,
    fault: async (n, op) => { if (slow && n === 'rankedSeasons' && op === 'findOne') await sleep(80); } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  assert.ok(m, '前提：配到');
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  // 讓賽季快取到期（下一次接受重新讀賽季）；賽季在讀取途中結束
  L.api.__seasonReset();
  L.data.rankedSeasons[0].endAt = Date.now() + 30;
  slow = true;
  const r = await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  slow = false;
  assert.ok(Date.now() > L.data.rankedSeasons[0].endAt, '前提：回應時已過季末');
  assert.notEqual(m.phase, 'create', '季末後不可進入建房：' + JSON.stringify(r.body));
  // 狀態頁：讀取途中季末 ⇒ 不可把已結束的賽季當成目前賽季
  L.api.__seasonReset();
  L.data.rankedSeasons[0].endAt = Date.now() + 30;
  slow = true;
  const st = await L.callAs(U(1), 'GET /api/ranked/status', {});
  slow = false;
  assert.equal(st.body.season, null, '讀取途中季末的賽季不可交給呼叫端：' + JSON.stringify(st.body.season));
  // 接受時讀賽季期間 admin 停用 ⇒ 等待之後重讀設定，不可進入建房
  const L2 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS,
    fault: async (n, op) => { if (slow && n === 'rankedSeasons' && op === 'findOne') await sleep(40); } });
  await L2.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L2.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m2 = [...L2.api._rqMatches.values()][0];
  await L2.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m2.id, accept: true });
  L2.api.__seasonReset(); slow = true;
  const pa = L2.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m2.id, accept: true });
  await sleep(5);
  await L2.callAs(ADM, 'POST /api/admin/ranked/config', { config: { enabled: false } });
  await pa; slow = false;
  assert.notEqual(m2.phase, 'create', '停用後不可進入建房（等待之後要重讀設定）');
});
await T('P4 回報房號讀房間期間 admin 結束賽季 ⇒ 不寫入正式配對', async () => {
  let gateOn = false, rel; const gate = new Promise((r) => { rel = r; });
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS, fault: async (n, op) => { if (gateOn && n === 'rooms' && op === 'findOne') await gate; } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  gateOn = true;
  const nRooms = () => L.calls.filter((c) => c === 'rooms.findOne').length;
  const before = nRooms();
  const pr = L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  for (let i = 0; i < 500 && nRooms() === before; i++) await tick();
  assert.ok(nRooms() > before, '前提：停在讀房間');
  gateOn = false;
  const e = await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/seasons', { action: 'end', id: 's1' });
  assert.equal(e.code, 200, JSON.stringify(e.body));
  rel();
  const r = await pr;
  assert.equal(r.code, 409, JSON.stringify(r.body));
  assert.equal((L.data.rankedPairings || []).length, 0, '賽季結束後不可寫入新配對');
  // 改名不是換季 ⇒ 不可取消
  let g2 = false, rel2; const gate2 = new Promise((r) => { rel2 = r; });
  const M = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS, fault: async (n, op) => { if (g2 && n === 'rooms' && op === 'findOne') await gate2; } });
  await M.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await M.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const mm = [...M.api._rqMatches.values()][0];
  await M.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: mm.id, accept: true });
  await M.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: mm.id, accept: true });
  M.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  g2 = true;
  const pr2 = M.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mm.id, roomCode: 'RK12' });
  for (let i = 0; i < 50; i++) await tick();
  g2 = false;
  await M.callAs(ADM, 'POST /api/admin/ranked/seasons', { action: 'rename', id: 's1', name: '第一季（改）' });
  rel2();
  const rr = await pr2;
  assert.equal(rr.code, 200, '賽季改名不可取消建房：' + JSON.stringify(rr.body));
});
await T('P7 讀賽季暫時失敗 ⇒ 輪詢不把排隊的人踢出', async () => {
  let boom = false;
  const L = load(base({ rankedPlayers: [P(1, 1500)] }), { records: RECORDS, fault: async (n, op) => { if (boom && n === 'rankedSeasons' && op === 'findOne') throw new Error('net'); } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.ok(L.api._rqQueue.has('u1'), '前提：在排隊');
  L.api.__seasonReset(); boom = true;
  const r = await L.callAs(U(1), 'POST /api/ranked-match/poll', {});
  boom = false;
  assert.ok(L.api._rqQueue.has('u1'), '讀取失敗不可移出：' + JSON.stringify(r.body));
  const c0 = L.calls.filter((c) => c === 'rankedSeasons.findOne').length;
  await L.callAs(U(1), 'POST /api/ranked-match/poll', {});
  assert.ok(L.calls.filter((c) => c === 'rankedSeasons.findOne').length > c0, '讀取失敗不可寫進快取（下一次要重讀）');
});
await T('P8 建房時讀賽季暫時失敗 ⇒ 不取消配對（回 503，房主可重送）', async () => {
  let boom = false;
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1520)] }), { records: RECORDS, fault: async (n, op) => { if (boom && n === 'rankedSeasons' && op === 'findOne') throw new Error('net'); } });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  const m = [...L.api._rqMatches.values()][0];
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  L.data.rooms = [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }] }];
  L.api.__seasonReset(); boom = true;
  const r = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  boom = false;
  assert.equal(r.code, 503, JSON.stringify(r.body));
  assert.equal(m.phase, 'create', '配對要保留（不可取消、不可踢人）');
  const r2 = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r2.code, 200, '重送要成功：' + JSON.stringify(r2.body));
});
await T('P9 讀賽季途中 admin 結束賽季 ⇒ 這次讀到的舊值作廢（重讀）', async () => {
  let slow = false, mid = null;
  const L = load(base(), { records: RECORDS, fault: async (n, op, f, ph) => { if (slow && ph === 'after' && n === 'rankedSeasons' && op === 'findOne') { slow = false; await mid(); } } });
  mid = async () => { await L.callAs(ADM, 'POST /api/admin/ranked/seasons', { action: 'end', id: 's1' }); };
  L.api.__seasonReset(); slow = true;
  const st = await L.callAs(U(1), 'GET /api/ranked/status', {});
  assert.equal(st.body.season, null, '讀取途中賽季被結束，不可回舊值：' + JSON.stringify(st.body.season));
});
await T('P5 停用（總開關關閉、測試名單空白）：輪詢／接受／回報房號／取消不讀賽季、不查配對；直接呼叫回報與登記最多載入一次名單', async () => {
  const L = load({ rankedConfig: [{ _id: 'main', config: { enabled: false } }], rankedSeasons: [SEASON] }, { records: RECORDS });
  for (const k of ['poll', 'accept', 'room', 'leave']) await L.callAs(U(1), 'POST /api/ranked-match/' + k, { matchId: 'x', roomCode: 'ABCD' });
  assert.deepEqual(L.calls.filter((c) => !c.startsWith('rankedConfig.')), [], '停用時只可讀設定：' + L.calls.join(','));
  assert.ok(L.calls.filter((c) => c === 'rankedConfig.findOne').length <= 1, '設定有快取');
  await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'ABCD' });
  await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'ABCD' });
  for (let i = 0; i < 5; i++) { await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'XY' + i + 'Z' }); await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'XY' + i + 'Z' }); }
  assert.equal(L.calls.filter((c) => c.startsWith('rankedPairings.')).length, 0, '停用時直接呼叫回報／登記零配對查詢（連名單都不載入）');
  assert.ok(!L.calls.some((c) => c.startsWith('rankedSeasons.') || c.startsWith('matchRecords.') || c.endsWith('.createIndex')), '不讀賽季、不查資格、不建索引');
});
await T('P6 新加入的人只配一次（不重跑整個佇列）', async () => {
  const L = load(base({ rankedPlayers: [P(1, 3000)] }), { records: RECORDS });
  const t = Date.now();
  L.api._rqQueue.set('u10', { uid: 'u10', email: 'p10@x.com', nick: 'a', joinedAt: t, lastSeen: t, rating: 1500, games: 20, ip: '8.0.0.1', seasonId: 's1' });
  L.api._rqQueue.set('u11', { uid: 'u11', email: 'p11@x.com', nick: 'b', joinedAt: t, lastSeen: t, rating: 1510, games: 20, ip: '8.0.0.2', seasonId: 's1' });
  L.api.__setPairAt(Date.now());
  const r = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  assert.equal(r.body.state, 'searching', '前提：新的人分數差太多、沒配到');
  assert.equal(L.api._rqMatches.size, 0, '加入不可順便重跑整個佇列（u10／u11 等下一次完整配對）');
  const r2 = await L.callAs(U(3), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.3');
  assert.equal(r2.body.state, 'found', '正對照：新的人有對手就當場配：' + JSON.stringify(r2.body));
});
await T('L1 負載：佇列 500 人的完整配對一次的耗時（記憶體運算）', async () => {
  const L = load(base(), { records: RECORDS });
  const cfg = L.api._rkSanitizeConfig({ ...CFG_OPEN.config, matchRange: 10, matchRangeStep: 0, matchRangeMax: 10 });
  const t = Date.now();
  for (let i = 0; i < 500; i++) L.api._rqQueue.set('q' + i, { uid: 'q' + i, email: 'q' + i + '@x.com', nick: 'q', joinedAt: t, lastSeen: t, rating: 1000 + i * 37, games: 20, ip: 'ip' + i, seasonId: 's1' });
  const runs = [];
  for (let k = 0; k < 5; k++) { const a = process.hrtime.bigint(); L.api._rqTryPair(cfg, t, true, SEASON); runs.push(Number(process.hrtime.bigint() - a) / 1e6); }
  const ms = Math.min(...runs);
  console.log('    n=500（全部配不到 ⇒ 最壞情形）完整配對：最快 ' + ms.toFixed(1) + ' ms／次（5 次：' + runs.map((x) => x.toFixed(1)).join('、') + '）；完整配對每秒最多一次');
  assert.equal(L.api._rqMatches.size, 0, '前提：最壞情形（沒有人配得到）');
  assert.ok(ms < 1000, '完整配對太慢：' + ms);
});

console.log('\n【Z】零影響與玩家端');
await T('Z1 剝掉本版後各檔逐位元等於 v6.694', async () => {
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('test-v6695 Z1'); return; }
  assert.equal(PAGE_SRC, normEol(readBaseBlob(ROOT, BASE_SHA, PAGE).out), '對戰頁本版不改（戰報不帶積分賽旗標）');
  for (const p of [SRV, RAPI]) {
    const b = normEol(readBaseBlob(ROOT, BASE_SHA, p).out);
    const cur = read(p);
    assert.ok(cur !== b, p + ' 本版沒有改動？');
    assert.equal(revertV6695IfPresent(p, cur), b, p + ' 還原後和 v6.694 不同');
  }
});
await T('Z2 註冊零 DB 呼叫、零計時器；只多一個房間 PUT 掛勾與 app.locals 一個函式參考', async () => {
  const L = load();
  assert.deepEqual(L.calls, []); assert.equal(L.timers.length, 0);
  assert.equal(L.uses.length, 1, '只掛一個');
  assert.equal(typeof L.app.locals.ptcgRankedRoom, 'function');
  assert.equal(L.app.locals.ptcgRankedRoom('RK12'), false, '名單空：不是積分賽房');
  for (const t of ['v190-ranked', 'v191-ranked-queue']) assert.ok(!/setInterval|setTimeout\(/.test(block(SRC, t, 8000)), t);
  assert.ok(L.routes['GET /api/admin/ranked/conflicts'] && L.routes['POST /api/admin/ranked/conflicts']);
});
await T('Z3 玩家端：戰報不帶積分賽旗標（伺服器只信自己的名單）；不計分理由與保留欄位', async () => {
  assert.ok(!/ranked: true/.test(PAGE_SRC), '戰報不可帶 ranked 旗標');
  assert.ok(/'admin-reverted':/.test(RAPI_SRC) && /hold\?: boolean/.test(RAPI_SRC));
});

// ═══════════════════════════════════════════════════════════════════════════
if (!HEAD_FAIL) {
  console.log('\n【D】突變（重跑預期那一條）');
  const ORIG = { SRC, PAGE_SRC, RAPI_SRC };
  const set = (k, v) => { if (k === 'SRC') SRC = v; else if (k === 'PAGE_SRC') PAGE_SRC = v; else RAPI_SRC = v; };
  const mutate = async (name, k, from, to, id, frag) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      assert.equal(ORIG[k].split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      set(k, ORIG[k].replace(from, () => to));
      try { await mutantMustBreak(name, TESTS[id], frag); } finally { set(k, ORIG[k]); }
    });
  };
  await mutate('終態不補配對', 'SRC', "      if (RK_MATCH_FINAL.includes(m.status)) { await _rkSealMatch(m, nowMs); return out(); }\n      if (!Array.isArray(m.plan)) {", "      if (RK_MATCH_FINAL.includes(m.status)) { return out(); }\n      if (!Array.isArray(m.plan)) {", 'S1');
  await mutate('舊格式終態不補配對', 'SRC', "          await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: m.status } });\n          await _rkSealMatch(m, nowMs);", "          await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: m.status } });", 'S2');
  await mutate('衝突不標保留', 'SRC', "      m.status = 'conflict';\n      for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });", "      m.status = 'conflict';", 'S4');
  await mutate('終態不補保留', 'SRC', "      if (m.status === 'conflict') {\n        for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });", "      if (m.status === 'conflict') {", 'S10');
  await mutate('保留中照排', 'SRC', "        if (_rkOnHold(p)) return _rqErr(res, 403, 'ranked-hold',", "        if (false) return _rqErr(res, 403, 'ranked-hold',", 'S3');
  await mutate('舊物件不重讀', 'SRC', "            if (fresh && (fresh[flag] === true || RK_MATCH_FINAL.includes(fresh.status))) {", "            if (false) {", 'S6');
  await mutate('處置不比對版本', 'SRC', "const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: set });", "const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid }, { $set: set });", 'S9');
  await mutate('處置沒有冪等標記', 'SRC', "        const done = cur.resolveMark === mark || (want && cur.lastMatch === m._id && cur.resolveMark !== m._id + '|' + i + '|revert');", "        const done = false;", 'S9');
  await mutate('處置用快照覆蓋', 'SRC', "            set.rating = Math.round(((Number(cur.rating) || 0) + sg * dR) * 100) / 100;", "            set.rating = want ? pl.set.rating : (m.before[i].rating);", 'S8');
  await mutate('伺服器不自己鎖定', 'SRC', "        await _rkBindFirstGame(p, Date.now(), 'server');", "", 'G1');
  await mutate('掛勾沒搬到路由前', 'SRC', "        if (_mi > 0 && _fr >= 0 && _fr < _mi) { _st.splice(_fr, 0, _st.splice(_mi, 1)[0]); _ok = true; }", "", 'G2');
  await mutate('沒開局也讀 DB', 'SRC', "      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return;\n      const e = _rkRooms.get(code);", "      const e = _rkRooms.get(code);", 'G2', '還沒開局');
  await mutate('名單空也掛 finish', 'SRC', "      if (_rkBindWatch.size === 0) return next();\n", "", 'G2');
  await mutate('鎖定可改寫', 'SRC', "await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },\n        { $set: { gameId: st.id.slice(0, 80), seatEmails: [s0, s1], boundAt: nowMs, boundBy: by || 'server' } });", "await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' },\n        { $set: { gameId: st.id.slice(0, 80), seatEmails: [s0, s1], boundAt: nowMs, boundBy: by || 'server' } });", 'G3');
  // （「已鎖定仍重鎖」是等價突變：拿掉早退後，鎖定仍以 gameId:null 為條件寫入，G3 的 CAS 突變守那一層。）
  await mutate('沒有實例照鎖定', 'SRC', "      if (p.roomCreatedAt == null) return { ok: false, status: 409, error: '房間實例資料不足' };\n", "", 'G4', '不可鎖定');
  await mutate('沒有實例照判定', 'SRC', "      if (pairing.roomCreatedAt == null || room.createdAt == null) return { error: '房間實例資料不足', code: 'room-instance-missing' };\n", "", 'G4', '不可判定');
  await mutate('沒有建立時間照寫配對', 'SRC', "        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create';", "        if (false) { if (m.phase === 'verifying') m.phase = 'create';", 'G4', '正式配對');
  // （「取消在讀設定後才遞增代次」是等價突變：取消在等待之後一定會把人移出佇列，加入的結果相同；加入端的捕捉時機由上一條守。）
  await mutate('不排除 ranked 標記', 'SRC', "mode: 'online', vsAI: { $ne: true }, ranked: { $ne: true },", "mode: 'online', vsAI: { $ne: true },", 'E1');
  await mutate('不排除作廢對局', 'SRC', "mine.flatMap((x) => [x.gameId, x.recGameId])", "mine.flatMap((x) => [x.gameId])", 'E1');
  await mutate('match-result 不看名單', 'SRC', "if (doc.mode === 'online' && doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode)) doc.ranked = true;", "if (false) doc.ranked = true;", 'E2', '名單');
  await mutate('ranked 放進 $setOnInsert', 'SRC', "        if (doc.ranked === true) { delete doc.ranked; write.$set = { ...(write.$set || {}), ranked: true }; }\n", "", 'E2');
  await mutate('結算不補標紀錄', 'SRC', "      if (m.gameId && m.recMarked !== true && (await _rkMarkRecord(m.gameId))) {", "      if (false) {", 'E3', '補標');
  await mutate('作廢不記對局', 'SRC', "{ $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } }", "{ $set: { status: 'void', voidReason: reason, doneAt: nowMs } }", 'E3', '作廢');
  await mutate('取消代次晚捕捉', 'SRC', "        const _ep = _rqLeaveEpoch.get(me.uid) || 0;\n        const now = Date.now();\n        const cfg = await _rkGetConfig();", "        const now = Date.now();\n        const cfg = await _rkGetConfig();\n        const _ep = _rqLeaveEpoch.get(me.uid) || 0;", 'P1');
  await mutate('一般配對等待後不重驗', 'SRC', "        // ⭐v1.93 等待期間另一個請求已經排進積分賽 ⇒ 同步再擋一次（不新增 DB／網路請求）\n        if (typeof _rqQueue !== 'undefined' && (_rqQueue.has(me.uid) || _rqByUid.has(me.uid))) return res.status(409)", "        if (false) return res.status(409)", 'P2');
  await mutate('積分賽入列前不看一般配對', 'SRC', "        if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return _rqErr(res, 409, 'ranked-busy', '正在一般自動配對中，請先取消再加入積分賽');\n        // ⭐v1.93", "        // ⭐v1.93", 'P2');
  await mutate('賽季快取不以當下重驗', 'SRC', "        if (gen === _rkSeasonGen) return se === undefined ? undefined : _rkSeasonLive(se, Date.now());", "        if (gen === _rkSeasonGen) return se;", 'P3');
  await mutate('回報房號不重讀賽季', 'SRC', "        const _seR = _sg === _rkSeasonGen ? _se : await _rkSeasonCached();", "        const _seR = _se;", 'P4');
  await mutate('停用時輪詢照讀賽季', 'SRC', "        if (_rkDisabled(cfg) || !_rkVisibleFor(cfg, me.email)) {\n          if (_rqQueue.size || _rqMatches.size) {", "        if (false) {\n          if (_rqQueue.size || _rqMatches.size) {", 'P5');
  await mutate('回報不查名單', 'SRC', "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n", "", 'G7', '名單外');
  await mutate('加入重跑整個佇列', 'SRC', "        _rqTryPairOne(cfg2, now2, season, ent);", "        _rqTryPair(cfg2, now2, true, season);", 'P6');
  await mutate('採信玩家端旗標', 'SRC', "if (doc.mode === 'online' && doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode)) doc.ranked = true;", "if (doc.mode === 'online' && (body.ranked === true || (doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode)))) doc.ranked = true;", 'E2', '玩家端');
  await mutate('名單載入漏最近結束', 'SRC', "          for (const p of [...recent, ...live])", "          for (const p of [...live])", 'G7', '最近結束');
  await mutate('名單載入不看保留期限', 'SRC', "doneAt: { $gt: cut } }, proj)", "doneAt: { $gt: 0 } }, proj)", 'G7', '太舊');
  await mutate('結算不標名單結束', 'SRC', "        if (!r.ok) throw new Error(r.error || '結算失敗');\n        _rkRoomsDone(p.roomCode, nowMs);", "        if (!r.ok) throw new Error(r.error || '結算失敗');", 'G7', '結束');
  await mutate('寫入失敗也鎖定', 'SRC', "res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) _rkAfterRoomPut", "res.on('finish', () => { if (true) _rkAfterRoomPut", 'G7', '失敗');
  await mutate('房號重用不移出', 'SRC', "{ if (room) _rkBindWatch.delete(p.roomCode); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }", "{ return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }", 'G6', '重用');
  // （「大廳不提早返回」是等價突變：gameState 為 null 時下一行讀 setupDone 會丟例外、被掛勾的 catch 吞掉，同樣不讀 DB；G6 守的是結果。）
  await mutate('放棄的配對永遠算積分賽房', 'SRC', "e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS", "e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : true", 'G6', '放棄');
  await mutate('處置沒有互斥鎖', 'SRC', "{ _id: m._id, status: 'conflict', resolving: { $in: [null, action] } }, { $set: { resolving: action } }", "{ _id: m._id, status: 'conflict' }, { $set: { resolving: action } }", 'S14');
  await mutate('同一動作不可重跑收尾', 'SRC', "        if (m.resolveAction === action) { await _rkSealMatch(m, nowMs); return { ok: true, status: m.status }; }\n", "", 'S11');
  await mutate('終態不解除保留', 'SRC', "        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id } });", "", 'S11');
  await mutate('補標後不重讀', 'SRC', "        if (now && now.status !== 'conflict') { Object.assign(m, now); return _rkSealMatch(m, nowMs); }\n", "", 'S12');
  await mutate('沒有只解除保留', 'SRC', "      if (action === 'release') {", "      if (false) {", 'S13');
  await mutate('排隊不看衝突配對', 'SRC', "[{ 'a.email': me.email, status: { $in: ['playing', 'conflict'] } }, { 'b.email': me.email, status: { $in: ['playing', 'conflict'] } }]", "[{ 'a.email': me.email, status: 'playing' }, { 'b.email': me.email, status: 'playing' }]", 'S10', '排隊');
  await mutate('接受後不重讀設定', 'SRC', "        const cfg = (_se0 ? await _rkGetConfig() : cfg0);", "        const cfg = cfg0;", 'P3', '停用');
  await mutate('改名就取消', 'SRC', "          const _seNow = _seR ? _rkSeasonLive(_seR, now) : null;", "          const _seNow = _sg === _rkSeasonGen ? _rkSeasonLive(_se, now) : null;", 'P4', '改名');
  await mutate('讀賽季失敗就踢人', 'SRC', "        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));", "", 'P7');
  await mutate('停用時照載入名單', 'SRC', "        if (_rkDisabled(cfg) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n", "", 'P5');
  await mutate('解除保留也受鎖限制', 'SRC', "updateOne(action === 'release' ? { _id: m._id, status: 'conflict' } : { _id: m._id, status: 'conflict', resolving: { $in: [null, action] } }", "updateOne({ _id: m._id, status: 'conflict', resolving: { $in: [null, action] } }", 'S15');
  await mutate('不精確還原', 'SRC', "            if (exactRevert) { set.rd = prev.rd;", "            if (false) { set.rd = prev.rd;", 'S16');
  await mutate('當天計數不增減', 'SRC', "              set.daily = { day: d.day, n: Math.max(0, (cur.daily.n || 0) + sg), pairs };", "              set.daily = { day: d.day, n: cur.daily.n || 0, pairs };", 'S16', '計數');
  await mutate('鎖定不比對實例', 'SRC', "      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkBindWatch.delete(p.roomCode);", "      if (!room) { if (room) _rkBindWatch.delete(p.roomCode);", 'G8', '實例不同');
  await mutate('鎖定不比對座位', 'SRC', "      if (!okSeats) return { ok: false, status: 409, error: '房間座位與配對不符' };\n      // 雙方完成開局準備", "      // 雙方完成開局準備", 'G8', '座位不符');
  await mutate('鎖定不看 phase', 'SRC', "st.setupDone[1] === true && st.phase === 'playing';\n      if (!started || typeof st.id !== 'string' || !st.id) return { ok: false, status: 409", "st.setupDone[1] === true;\n      if (!started || typeof st.id !== 'string' || !st.id) return { ok: false, status: 409", 'G8', '還沒進入對戰');
  await mutate('作廢不標名單結束', 'SRC', "      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（資格查詢另有 recGameId 排除） */ } }\n      _rkRoomsDone(p.roomCode, nowMs);", "      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（資格查詢另有 recGameId 排除） */ } }", 'E3', '名單結束');
  await mutate('讀賽季失敗照樣快取', 'SRC', "if (x !== undefined && gen === _rkSeasonGen) _rkSeasonCache", "if (gen === _rkSeasonGen) _rkSeasonCache", 'P7', '重讀');
  await mutate('建房讀賽季失敗就取消', 'SRC', "        if (_seR === undefined) { m.phase = 'create'; return", "        if (false) { m.phase = 'create'; return", 'P8');
  await mutate('賽季代次變了不重讀', 'SRC', "        if (gen === _rkSeasonGen) return se === undefined ? undefined : _rkSeasonLive(se, Date.now());\n      }\n      return null;", "        return se === undefined ? undefined : _rkSeasonLive(se, Date.now());\n      }\n      return null;", 'P9');
  // （「接受不看期限」是等價突變：同一個時間點的 _rqSweep 已把逾時的接受階段取消。）
  await mutate('處置不補每日計數', 'SRC', "              set.daily = { day: d.day, n: 1, pairs: { [pk]: 1 } };", "", 'S8', '每日');
}

console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : ''}${pass} PASS / ${fail} FAIL`);
if (HEAD_FAIL) console.log('[HEAD-FAIL] 紅的項目：' + FAILED.join('、'));
process.exit(fail ? 1 : 0);
