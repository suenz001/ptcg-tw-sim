#!/usr/bin/env node
/**
 * v6.696 守衛：取消積分賽的「先打滿 N 場一般對戰」資格門檻（伺服器 v1.94）
 *
 * 站長裁定（2026-12-07）：「只要有註冊的玩家就可以參與積分賽，不用先累積一般對戰」——
 *   積分賽沒有獎勵，只是讓強的玩家互相切磋的參考；門檻要掃 matchRecords（約 51 萬筆）並另建索引，不值得。
 *
 *  A1 一般對戰 0 場的登入玩家可以排隊，而且整個排隊流程不讀 matchRecords（不查、不檢查索引、不建索引）
 *  A2 兩位 0 場的玩家可以互相配到
 *  A3 資料庫裡留著舊設定 minCasualGames:5 ⇒ 照樣可以排；設定與狀態頁不再有這個欄位
 *  A4 admin 建立 matchRecords 資格索引的端點已移除；v191 區塊不再碰 matchRecords
 *  A5 正對照：沒登入（匿名／沒有 email）仍然不能排
 *  Z1 剝掉本版後各檔逐位元等於 v6.695
 *  D  突變：重跑預期那一條。HEAD-FAIL：--src-base 對 v6.695（1797d132）跑，逐條紅（Rule 41）。
 */
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6696IfPresent } from './lib/revert-v6696-ranked-no-casual-min.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '1797d132';   // v6.695
const SRV = 'oracle-admin/server_admin_patch.js';
const RAPI = 'src/lib/ranked/ranked-api.ts';
const HEAD_FAIL = process.argv.includes('--src-base');
const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  try { return normEol(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; }
};
let SRC = read(SRV), RAPI_SRC = read(RAPI);

let pass = 0, fail = 0;
const TESTS = {}; const FAILED = [];
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    fail++; FAILED.push(name.split(' ')[0]); console.log('  FAIL ' + name + ' :: ' + (e && e.message));
    if (!(e instanceof assert.AssertionError) && !HEAD_FAIL) throw e;
  }
};
function block(src, tag, min) {
  const a = src.indexOf('    // >>> ' + tag + '\n'), b = src.indexOf('    // <<< ' + tag + '\n');
  assert.ok(a >= 0 && b > a, '找不到 ' + tag + ' 區塊');
  const s = src.slice(a, b);
  assert.ok(s.length > min, tag + ' 區塊太短');
  return s;
}

// ── 假 Mongo（記錄每一次呼叫）──
function getPath(doc, k) { return k.split('.').reduce((o, kk) => (o == null ? undefined : o[kk]), doc); }
function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (k === '$or') { if (!cond.some((f) => matchOne(doc, f))) return false; continue; }
    const v = getPath(doc, k);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, x] of Object.entries(cond)) {
        const inc = (arr) => arr.includes(v) || (v === undefined && arr.includes(null));
        if (op === '$in' && !inc(x)) return false;
        if (op === '$nin' && inc(x)) return false;
        if (op === '$ne' && v === x) return false;
        if (op === '$lte' && !(v <= x)) return false;
        if (op === '$lt' && !(v < x)) return false;
        if (op === '$gt' && !(v > x)) return false;
        if (op === '$gte' && !(v >= x)) return false;
        if (op === '$exists' && (v !== undefined) !== x) return false;
      }
    } else if (cond === null ? v != null : v !== cond) return false;
  }
  return true;
}
function makeDb(seed) {
  const data = {}; const calls = [];
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = () => data[name];
    const sortBy = (l, spec) => { const [[k, d]] = Object.entries(spec); return l.sort((x, y) => (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d); };
    return {
      async findOne(f, o) { calls.push(name + '.findOne'); let l = arr().filter((d) => matchOne(d, f)); if (o && o.sort) l = sortBy(l, o.sort); return l[0] ? structuredClone(l[0]) : null; },
      find(f) { calls.push(name + '.find'); let l = arr().filter((d) => matchOne(d, f)); let lim = Infinity;
        const c = { sort(s) { l = sortBy(l, s); return c; }, limit(n) { lim = n; return c; }, async toArray() { return structuredClone(l.slice(0, lim)); } }; return c; },
      async insertOne(d) { calls.push(name + '.insertOne'); arr().push(structuredClone(d)); return {}; },
      async updateOne(f, u, o) { calls.push(name + '.updateOne'); let d = arr().find((x) => matchOne(x, f)); if (!d) { if (!(o && o.upsert)) return { matchedCount: 0 }; d = { _id: f._id }; arr().push(d); } Object.assign(d, structuredClone(u.$set || {})); return { matchedCount: 1 }; },
      async countDocuments() { calls.push(name + '.countDocuments'); return 0; },
      async indexes() { calls.push(name + '.indexes'); return [{ key: { _id: 1 }, name: '_id_' }]; },
      createIndex() { calls.push(name + '.createIndex'); return Promise.resolve('x'); },
    };
  };
  return { db: { collection: coll }, data, calls };
}
const QUIET = { log() {}, warn() {}, error() {} };
function load(seed) {
  const b190 = block(SRC, 'v190-ranked', 15000), b191 = block(SRC, 'v191-ranked-queue', 8000);
  const M = makeDb(seed);
  const routes = {};
  const stack = [{ route: { path: '/__first' }, handle: () => {} }];
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; stack.push({ route: { path: p }, handle: h[h.length - 1] }); };
  const app = { get: reg('GET'), post: reg('POST'), use: (fn) => stack.push({ handle: fn }), locals: {}, _router: { stack } };
  const fa = SRC.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = SRC.indexOf('\n', SRC.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const PROF_VALID_FRAMES = new Function(SRC.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  let who = null;
  const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
  const api = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console',
    flowSrc(SRC) + ns + b190 + b191 + '\nreturn { _rqMatches };')(app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', () => 0, () => 0, PROF_VALID_FRAMES, () => null, new Map(), new Map(), QUIET);
  const callAs = async (u, key, body = {}, ip = '1.1.1.1') => {
    who = u;
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    await routes[key]({ body, headers: { authorization: 'Bearer x', 'cf-connecting-ip': ip } }, res);
    return res;
  };
  return { ...M, routes, api, callAs };
}
const NOW = Date.now();
const SEASON = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
const CFG = (extra = {}) => ({ _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }], ...extra } });
const U = (n) => ({ uid: 'u' + n, email: 'p' + n + '@x.com', verified: true, emailVerified: true });   // ⭐v6.698（Rule 40）積分賽要求 Email 已驗證
const DECK = [{ cardId: '1', count: 60 }];

console.log('\n【A】取消一般對戰場數門檻' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.695）' : ''));
await T('A1 一般對戰 0 場的登入玩家可以排隊；排隊流程完全不讀 matchRecords', async () => {
  const L = load({ rankedConfig: [CFG()], rankedSeasons: [SEASON] });
  const r = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' });
  assert.equal(r.body && r.body.state, 'searching', '要能排隊：' + JSON.stringify(r.body));
  assert.deepEqual(L.calls.filter((c) => c.startsWith('matchRecords.')), [], '不可讀 matchRecords：' + L.calls.join(','));
});
await T('A2 兩位 0 場的玩家可以互相配到', async () => {
  const L = load({ rankedConfig: [CFG()], rankedSeasons: [SEASON] });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  const r = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  assert.equal(r.body && r.body.state, 'found', JSON.stringify(r.body));
});
await T('A3 資料庫留著舊設定 minCasualGames:5 ⇒ 照樣可以排；設定與狀態頁不再有這個欄位', async () => {
  const L = load({ rankedConfig: [CFG({ minCasualGames: 5 })], rankedSeasons: [SEASON] });
  const r = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' });
  assert.equal(r.body && r.body.state, 'searching', JSON.stringify(r.body));
  const st = await L.callAs(U(1), 'GET /api/ranked/status', {});
  assert.ok(st.body && st.body.visible === true, '前提：狀態頁可見');
  assert.ok(!('minCasualGames' in st.body), '狀態頁不可再帶 minCasualGames');
  const c = await L.callAs({ uid: 'ad', email: 'admin@x.com', verified: true }, 'GET /api/admin/ranked/config', {});
  assert.ok(c.body && c.body.config && !('minCasualGames' in c.body.config), 'admin 設定不可再有 minCasualGames：' + JSON.stringify(c.body && c.body.config));
  assert.ok(!/minCasualGames/.test(RAPI_SRC), '玩家端型別也拿掉');
});
await T('A4 admin 建立 matchRecords 資格索引的端點已移除；v191 區塊不再碰 matchRecords', async () => {
  const L = load({ rankedConfig: [CFG()], rankedSeasons: [SEASON] });
  assert.ok(!L.routes['GET /api/admin/ranked/indexes'] && !L.routes['POST /api/admin/ranked/indexes'], '端點要移除');
  // 剝掉註解再看（註解裡說明為什麼移除會提到 matchRecords）
  const code = block(SRC, 'v191-ranked-queue', 8000).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/^\s*\/\/.*$/, '')).join('\n');
  assert.ok(/_rqEnsureIndexes/.test(code), '前提：剝註解後還有程式');
  assert.ok(!/matchRecords/.test(code), 'v191 區塊的程式不可再碰 matchRecords');
});
await T('A5 正對照：沒有登入（沒有已驗證的 email）仍然不能排', async () => {
  const L = load({ rankedConfig: [CFG()], rankedSeasons: [SEASON] });
  const r = await L.callAs({ error: '需要登入', code: 401 }, 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.ok(r.code >= 400 && !(r.body && r.body.state === 'searching'), JSON.stringify(r.body));
  const r2 = await L.callAs({ uid: 'u9', email: 'p9@x.com', verified: false }, 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r2.body && r2.body.code, 'ranked-auth', 'email 沒有驗證不可排：' + JSON.stringify(r2.body));
  const r3 = await L.callAs({ uid: 'u8', email: '', verified: true }, 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(r3.body && r3.body.code, 'ranked-auth', '沒有 email 不可排：' + JSON.stringify(r3.body));
});
await T('Z1 剝掉本版後各檔逐位元等於 v6.695', async () => {
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('test-v6696 Z1'); return; }
  for (const p of [SRV, RAPI]) {
    const b = normEol(readBaseBlob(ROOT, BASE_SHA, p).out);
    const cur = read(p);
    assert.ok(cur !== b, p + ' 本版沒有改動？');
    assert.equal(revertV6696IfPresent(p, cur), b, p + ' 還原後和 v6.695 不同');
  }
});

if (!HEAD_FAIL) {
  console.log('\n【D】突變（重跑預期那一條）');
  const ORIG = { SRC, RAPI_SRC };
  const mutate = async (name, k, from, to, id) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      assert.equal(ORIG[k].split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      if (k === 'SRC') SRC = ORIG.SRC.replace(from, () => to); else RAPI_SRC = ORIG.RAPI_SRC.replace(from, () => to);
      let caught = null;
      try { await TESTS[id](); } catch (e) { if (e instanceof assert.AssertionError) caught = e; else throw e; }
      finally { SRC = ORIG.SRC; RAPI_SRC = ORIG.RAPI_SRC; }
      assert.ok(caught, '突變體「' + name + '」沒有被抓到');
    });
  };
  // ⭐v6.698（Rule 40）入列前的重驗改用 _rkCtxAfterWait ⇒ 錨點跟著移到新位置（意圖不變：在入列前塞回場數查詢必須被 A1 抓到）
  await mutate('加回場數門檻', 'SRC', "        const cfg2 = _ctx.cfg;\n        const now2 = Date.now();\n        if (f.dead)",
    "        if ((await db.collection('matchRecords').countDocuments({ 'p1.email': me.email })) < 5) return _rqErr(res, 403, 'ranked-eligibility', 'x');\n        const cfg2 = _ctx.cfg;\n        const now2 = Date.now();\n        if (f.dead)", 'A1');
  await mutate('狀態頁又帶場數', 'SRC', '          placementGames: cfg.placementGames,', '          placementGames: cfg.placementGames, minCasualGames: 5,', 'A3');
  await mutate('不看 email 驗證', 'SRC', "if (!id || id.error || !id.verified || !id.email) { _rqErr(res,", "if (!id || id.error || !id.email) { _rqErr(res,", 'A5');
  await mutate('玩家端型別留著', 'RAPI_SRC', '  placementGames?: number;\n', '  placementGames?: number;\n  minCasualGames?: number;\n', 'A3');
}

console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : ''}${pass} PASS / ${fail} FAIL`);
if (HEAD_FAIL) console.log('[HEAD-FAIL] 紅的項目：' + FAILED.join('、'));
process.exit(fail ? 1 : 0);
