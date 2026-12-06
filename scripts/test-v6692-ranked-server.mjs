#!/usr/bin/env node
/**
 * v6.692 守衛：積分賽第一期 A 版（伺服器 v1.90，哨兵 v190-ranked）
 *
 *  站長要求（2026-12-06）：「務必確保我沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」。
 *
 *  【Z】未開啟零影響
 *       Z1 剝掉 v190-ranked 區塊後，server_admin_patch.js 逐位元等於 v6.691（BASE blob）
 *       Z2 區塊註冊當下：零 DB 呼叫、零計時器、不建索引
 *       Z3 只新增 /api/ranked/* 與 /api/admin/ranked/* 路由，且 BASE 完全沒有這些路徑
 *       Z4 區塊放在錦標賽區塊（第一支 /api/tournament 端點）之前 ⇒ 28 把 sha 鎖不動
 *       Z5 總開關關閉且不在測試名單：/api/ranked/status 只讀設定（30 秒快取），回 visible:false，不碰其他集合
 *  【A】純邏輯實跑：設定夾制、跨午夜開放時段、Glicko-2（以論文範例驗證過的參考實作對照）、階級、外框
 *  【B】結果驗證與計分：座位比對、開局前／早期無回應不計分、冪等、每日與同組上限、定級後才記最高階級
 *  【C】端點：登入閘、admin 閘、設定儲存一律夾制、賽季重疊
 *  【D】突變（每個都必須紅在預期那一條）
 *  HEAD-FAIL：對 BASE（v6.691）跑，區塊不存在 ⇒ 每一條各自紅（Rule 41，不整支 throw）。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6692IfPresent } from './lib/revert-v6692-ranked.mjs';
import { revertV6694IfPresent } from './lib/revert-v6694-ranked-fixes.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '34fafa7c';   // v6.691（本版的上一版）
const SRV = 'oracle-admin/server_admin_patch.js';
const TAIL_ANCHOR = "app.get('/api/tournament";
const HEAD_FAIL = process.argv.includes('--src-base');

// ⭐v6.694（Rule 40）：v6.694 依獨立審查重寫了結算（可續做記帳）、開局判斷與首局綁定 ⇒ 本守衛改為驗證「它那一版」的邏輯：
//   先用還原鏈把 v6.694 的改動精確退回（逐位元，見 scripts/lib/revert-v6694-ranked-fixes.mjs）再實跑；
//   現行行為（含本守衛各項情境的新語意）由 test-v6694-ranked-fixes.mjs 實跑。
let SRC = revertV6694IfPresent(SRV, normEol(readFileSync(join(ROOT, SRV), 'utf8')));
if (HEAD_FAIL) {
  const b = readBaseBlob(ROOT, BASE_SHA, SRV);
  if (!b.ok) { console.log('拿不到 BASE blob，HEAD-FAIL 無法執行'); process.exit(2); }
  SRC = normEol(b.out);
}

let pass = 0, fail = 0;
// 每一條測試以編號登記；【D】突變直接重跑「預期那一條」（不另寫第二份斷言，避免判準兩份）
const TESTS = {};
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    // 只有斷言失敗算紅；區塊不存在時的 TypeError 也記成這一條紅（HEAD-FAIL 逐條列，Rule 41）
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

// ── 抽區塊 ──
function sentinelBlock(src) {
  const a = src.indexOf('    // >>> v190-ranked\n');
  const b = src.indexOf('    // <<< v190-ranked\n');
  if (a < 0 || b < 0 || b < a) { const e = new Error('找不到 v190-ranked 區塊'); e.__rk = 1; throw e; }
  const blk = src.slice(a, b);
  assert.ok(blk.length > 15000, '區塊太短（' + blk.length + '），抽取可能壞了');
  return blk;
}

// ── 假 Mongo（只做區塊真的用到的）──
function getPath(o, k) { return o == null ? undefined : o[k]; }
function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    const v = getPath(doc, k);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      for (const [op, x] of Object.entries(cond)) {
        if (op === '$in' && !x.includes(v)) return false;
        if (op === '$ne' && v === x) return false;
        if (op === '$lte' && !(v <= x)) return false;
        if (op === '$lt' && !(v < x)) return false;
        if (op === '$gt' && !(v > x)) return false;
        if (op === '$gte' && !(v >= x)) return false;
        if (!['$in', '$ne', '$lte', '$lt', '$gt', '$gte'].includes(op)) throw new Error('假 DB 不支援 ' + op);
      }
    } else if (v !== cond) return false;
  }
  return true;
}
function makeDb(seed = {}) {
  const data = {}; const calls = [];
  const hooks = {};   // hooks[name] = async () => {}：findOne 前執行（可丟錯或延遲）
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = data[name];
    const sortBy = (list, spec) => { const [[k, d]] = Object.entries(spec); return list.sort((x, y) => (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d); };
    return {
      async findOne(f, opt) {
        calls.push(name + '.findOne');
        // 先取快照再跑 hook：模擬「讀到的是舊資料、回應很慢才到」
        let list = arr.filter((d) => matchOne(d, f));
        if (opt && opt.sort) list = sortBy(list, opt.sort);
        const snap = list[0] ? structuredClone(list[0]) : null;
        if (hooks[name]) await hooks[name]();
        return snap;
      },
      find(f) {
        calls.push(name + '.find');
        let list = arr.filter((d) => matchOne(d, f)); let lim = Infinity;
        const cur = { sort(s) { list = sortBy(list, s); return cur; }, limit(n) { lim = n; return cur; },
          async toArray() { return structuredClone(list.slice(0, lim)); } };
        return cur;
      },
      async insertOne(doc) {
        calls.push(name + '.insertOne');
        if (arr.some((d) => d._id === doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; }
        arr.push(structuredClone(doc)); return { insertedId: doc._id };
      },
      async updateOne(f, upd, opt) {
        calls.push(name + '.updateOne');
        let d = arr.find((x) => matchOne(x, f));
        if (!d) { if (!(opt && opt.upsert)) return { matchedCount: 0 }; d = { _id: f._id }; arr.push(d); Object.assign(d, upd.$setOnInsert || {}); }
        Object.assign(d, structuredClone(upd.$set || {}));
        for (const [k, n] of Object.entries(upd.$inc || {})) d[k] = (d[k] || 0) + n;
        return { matchedCount: 1 };
      },
      createIndex() { calls.push(name + '.createIndex'); return Promise.resolve(); },
    };
  };
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  return { db: { collection: coll }, data, calls, hooks };
}
function makeApp() {
  const routes = {};
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; };
  return { app: { get: reg('GET'), post: reg('POST'), put: reg('PUT'), delete: reg('DELETE'), use: () => { throw new Error('區塊不可 app.use'); } }, routes };
}
async function call(routes, key, { body = {}, auth = true } = {}) {
  const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
  await routes[key]({ body, headers: auth ? { authorization: 'Bearer x' } : {} }, res);
  return res;
}
/** 實際載入區塊（與伺服器同一段原始碼）；timers 被換成會記錄的替身。 */
function load(seed, ident, admins = ['admin@x.com']) {
  const blk = sentinelBlock(SRC);
  const { db, data, calls, hooks } = makeDb(seed);
  const { app, routes } = makeApp();
  const timers = [];
  const idCalls = [];
  const tId = async () => { idCalls.push(1); return (typeof ident === 'function' ? ident() : ident); };
  const isAdm = (id) => !!id && admins.includes(id.email);
  const expose = '\nreturn { _rkSanitizeConfig, _rkWindowState, _rkTierIndex, _rkGlicko2, _rkApplyResult, _rkJudgeRoom, _rkUnlockedFrames, _rkVisibleFor, RK_DEFAULT_CONFIG, RK_FRAME_IDS };';
  // PROF_VALID_FRAMES：同檔玩家名片區塊的外框白名單，直接抽真的那兩行常數執行（不在守衛裡抄一份）
  const fa = SRC.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = SRC.indexOf('\n', SRC.indexOf('    const PROF_VALID_FRAMES = new Set('));
  assert.ok(fa > 0 && fb > fa, '抽不到 PROF_FRAME_CATALOG');
  const PROF_VALID_FRAMES = new Function(SRC.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES', blk + expose);
  const api = fn(app, db, tId, isAdm, (...a) => { timers.push(a); return 0; }, (...a) => { timers.push(a); return 0; }, PROF_VALID_FRAMES);
  return { api, routes, data, calls, timers, idCalls, hooks };
}

const TPE = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h, mi) - 480 * 60000;   // 台北時間 ⇒ ms

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Z】未開啟零影響' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.691）' : ''));
await T('Z1 剝掉本版後逐位元等於 v6.691', async () => {
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('test-v6692 Z1', '拿不到 BASE commit'); return; }
  const base = normEol(readBaseBlob(ROOT, BASE_SHA, SRV).out);
  const reverted = revertV6692IfPresent(SRV, SRC);
  assert.ok(SRC !== base, '本版和 v6.691 一樣（沒有任何改動？）');
  assert.equal(reverted, base, '還原後和 v6.691 不同 ⇒ 區塊以外有改動');
  assert.ok(!base.includes('/api/ranked') && !base.includes('/api/admin/ranked'), 'BASE 已經有積分賽路由？');
});
await T('Z2 區塊註冊當下零 DB 呼叫、零計時器、不建索引', async () => {
  const { calls, timers } = load({}, null);
  assert.deepEqual(calls, [], '註冊時呼叫了 DB：' + calls.join(','));
  assert.equal(timers.length, 0, '區塊註冊了計時器');
  const blk = sentinelBlock(SRC);
  assert.ok(!/setInterval|setTimeout|createIndex|setImmediate/.test(blk), '區塊原始碼出現計時器或建索引');
});
await T('Z3 只新增 /api/ranked/* 與 /api/admin/ranked/* 路由', async () => {
  const { routes } = load({}, null);
  const keys = Object.keys(routes).sort();
  assert.deepEqual(keys, ['GET /api/admin/ranked/config', 'GET /api/admin/ranked/seasons', 'GET /api/ranked/status',
    'POST /api/admin/ranked/config', 'POST /api/admin/ranked/seasons', 'POST /api/ranked/report']);
});
await T('Z4 區塊在錦標賽區塊之前（不動 28 把鎖）', async () => {
  const a = SRC.indexOf('    // <<< v190-ranked\n');
  assert.ok(a > 0, '找不到區塊結尾');
  assert.ok(a < SRC.indexOf(TAIL_ANCHOR), '區塊跑進錦標賽區塊');
});
await T('Z5 總開關關閉、不在測試名單 ⇒ status 回 visible:false，只讀一次設定', async () => {
  const { routes, calls } = load({}, { email: 'p@x.com', verified: true });
  const r1 = await call(routes, 'GET /api/ranked/status');
  assert.deepEqual(r1.body, { rankedApi: 1, visible: false });
  const r2 = await call(routes, 'GET /api/ranked/status', { auth: false });
  assert.deepEqual(r2.body, { rankedApi: 1, visible: false });
  assert.deepEqual(calls, ['rankedConfig.findOne'], '關閉時碰了設定以外的集合，或 30 秒快取失效：' + calls.join(','));
});
await T('Z7 關閉且測試名單空 ⇒ 不驗身分；有測試名單才驗', async () => {
  const L = load({}, { email: 'p@x.com', verified: true });
  await call(L.routes, 'GET /api/ranked/status');
  assert.equal(L.idCalls.length, 0, '關閉時仍驗身分');
  const L2 = load({ rankedConfig: [{ _id: 'main', config: { testers: ['t@x.com'] } }] }, { email: 'p@x.com', verified: true });
  assert.equal((await call(L2.routes, 'GET /api/ranked/status')).body.visible, false);
  assert.equal(L2.idCalls.length, 1, '有測試名單時要驗身分（正對照）');
  assert.deepEqual(L2.calls, ['rankedConfig.findOne'], '不在名單上的人不可讀到賽季或玩家資料：' + L2.calls.join(','));
});
await T('Z8 快取到期時同時到的請求只讀一次設定', async () => {
  const L = load({}, null);
  await Promise.all(Array.from({ length: 8 }, () => call(L.routes, 'GET /api/ranked/status', { auth: false })));
  assert.deepEqual(L.calls, ['rankedConfig.findOne'], '併發請求各讀一次：' + L.calls.length);
});
await T('Z6 預設值：總開關關、回報按鈕關、保留上季外框關、測試名單空', async () => {
  const { api } = load({}, null);
  const c = api._rkSanitizeConfig(null);
  assert.equal(c.enabled, false); assert.equal(c.reportButton, false); assert.equal(c.keepPrevSeasonFrames, false);
  assert.deepEqual(c.testers, []);
  assert.deepEqual(c.windows, [{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }]);
  assert.deepEqual([c.minCasualGames, c.placementGames, c.dailyScoredCap, c.pairDailyScoredCap, c.seasonResetRatio, c.leaderboardSize, c.dayResetHour],
    [5, 5, 30, 3, 0.5, 100, 0]);
  assert.deepEqual([c.showOppTier, c.showOppRating, c.blockSameIp], [true, false, true]);
  assert.deepEqual(c.tiers.map((t) => [t.name, t.min, t.frame]), [['青銅', 0, 'steel_gear'], ['白銀', 1500, 'frost_glacier'],
    ['黃金', 1650, 'dragon_crest'], ['白金', 1800, 'moon_eclipse'], ['鑽石', 1950, 'rainbow_rare'], ['大師', 2100, 'flame_flare']]);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【A】純邏輯');
await T('A1 設定夾制：數值範圍、email 正規化、外框白名單、門檻不遞增退回預設', async () => {
  const { api } = load({}, null);
  const c = api._rkSanitizeConfig({ enabled: 'yes', testers: [' A@X.com ', 'a@x.com', 'bad', 7], dailyScoredCap: 99999, pairDailyScoredCap: -3,
    seasonResetRatio: 7, matchRange: 300, matchRangeMax: 100, tiers: [{ name: '甲', min: 0, frame: 'nope' }, { name: '乙', min: 1600, frame: 'aqua_wave' }] });
  assert.equal(c.enabled, false, '非 true 不可開啟');
  assert.deepEqual(c.testers, ['a@x.com']);
  assert.equal(c.dailyScoredCap, 500); assert.equal(c.pairDailyScoredCap, 1); assert.equal(c.seasonResetRatio, 1);
  assert.equal(c.matchRangeMax, 300, '最大範圍不可小於初始範圍');
  assert.deepEqual(c.tiers, [{ name: '甲', min: 0, frame: null }, { name: '乙', min: 1600, frame: 'aqua_wave' }]);
  const bad = api._rkSanitizeConfig({ tiers: [{ name: 'a', min: 0 }, { name: 'b', min: 1500 }, { name: 'c', min: 1500 }] });
  assert.equal(bad.tiers.length, 6, '門檻不遞增時要退回預設');
  const w = api._rkSanitizeConfig({ windows: [{ days: [9, 1, 1], start: '25:00', end: '03:00' }, { days: [], start: '05:00', end: '06:00' }] });
  assert.deepEqual(w.windows, [{ days: [1], start: '10:00', end: '03:00' }], '非法時段要修正或剔除');
  assert.equal(api._rkSanitizeConfig({ dayResetHour: 99 }).dayResetHour, 23);
  assert.deepEqual(api.RK_FRAME_IDS.length, 20, '外框白名單沿用名片區塊（20 款）');
});
await T('A2 開放時段 10:00～03:00（台北，跨午夜）', async () => {
  const { api } = load({}, null);
  const cfg = api._rkSanitizeConfig(null);
  const at = (h, m, d = 7) => api._rkWindowState(cfg, TPE(2026, 12, d, h, m)).open;
  assert.equal(at(9, 59), false, '09:59 不開');
  assert.equal(at(10, 0), true, '10:00 開');
  assert.equal(at(23, 59), true);
  assert.equal(at(0, 30), true, '凌晨 00:30 仍開（前一天開始的時段）');
  assert.equal(at(2, 59), true);
  assert.equal(at(3, 0), false, '03:00 關');
  const ws = api._rkWindowState(cfg, TPE(2026, 12, 7, 4, 0));
  assert.equal(ws.nextOpenAt, TPE(2026, 12, 7, 10, 0), '下一次開放時刻');
  // 只有週一開放：週二 01:00 屬於週一開始的時段 ⇒ 開；週二 10:00 不開
  const mon = api._rkSanitizeConfig({ windows: [{ days: [1], start: '10:00', end: '03:00' }] });
  assert.equal(api._rkWindowState(mon, TPE(2026, 12, 8, 1, 0)).open, true, '2026-12-08 是週二，01:00 延續週一');
  assert.equal(api._rkWindowState(mon, TPE(2026, 12, 8, 10, 0)).open, false);
  // 不跨午夜的時段
  const day = api._rkSanitizeConfig({ windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '12:00', end: '18:00' }] });
  assert.equal(api._rkWindowState(day, TPE(2026, 12, 7, 18, 0)).open, false);
  assert.equal(api._rkWindowState(day, TPE(2026, 12, 7, 2, 0)).open, false);
  // start === end ＝ 從 start 起 24 小時
  const full = api._rkSanitizeConfig({ windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] });
  assert.equal(full.windows.length, 1, '全天時段不可被剔除');
  assert.equal(api._rkWindowState(full, TPE(2026, 12, 7, 5, 0)).open, true);
});

// Glicko-2 參考實作（Glickman 2012 第 3 節，支援多個對手）；先用論文範例驗證參考實作本身。
function refGlicko2(me, opps, tau = 0.5) {
  const S = 173.7178, mu = (me.r - 1500) / S, phi = me.rd / S, sg = me.vol;
  const gs = opps.map((o) => 1 / Math.sqrt(1 + 3 * Math.pow(o.rd / S, 2) / (Math.PI * Math.PI)));
  const Es = opps.map((o, j) => 1 / (1 + Math.exp(-gs[j] * (mu - (o.r - 1500) / S))));
  const v = 1 / opps.reduce((s, o, j) => s + gs[j] * gs[j] * Es[j] * (1 - Es[j]), 0);
  const sum = opps.reduce((s, o, j) => s + gs[j] * (o.s - Es[j]), 0);
  const delta = v * sum, a = Math.log(sg * sg), eps = 1e-6;
  const f = (x) => Math.exp(x) * (delta * delta - phi * phi - v - Math.exp(x)) / (2 * Math.pow(phi * phi + v + Math.exp(x), 2)) - (x - a) / (tau * tau);
  let A = a, B;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v); else { let k = 1; while (f(a - k * tau) < 0) k++; B = a - k * tau; }
  let fA = f(A), fB = f(B);
  while (Math.abs(B - A) > eps) { const C = A + (A - B) * fA / (fB - fA), fC = f(C); if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2; B = C; fB = fC; }
  const sN = Math.exp(A / 2), pS = Math.sqrt(phi * phi + sN * sN), pN = 1 / Math.sqrt(1 / (pS * pS) + 1 / v);
  return { r: (mu + pN * pN * sum) * S + 1500, rd: pN * S, vol: sN };
}
await T('A3 Glicko-2：參考實作先過論文範例，再與 _rkGlicko2 單場逐值比對', async () => {
  const p = refGlicko2({ r: 1500, rd: 200, vol: 0.06 }, [{ r: 1400, rd: 30, s: 1 }, { r: 1550, rd: 100, s: 0 }, { r: 1700, rd: 300, s: 0 }]);
  assert.ok(Math.abs(p.r - 1464.06) < 0.01 && Math.abs(p.rd - 151.52) < 0.01 && Math.abs(p.vol - 0.05999) < 0.00001,
    '參考實作沒過論文範例：' + JSON.stringify(p));
  const { api } = load({}, null);
  const cases = [[1500, 350, 0.06, 1500, 350, 1], [1500, 350, 0.06, 1500, 350, 0], [1700, 80, 0.06, 1500, 60, 0],
    [1450, 120, 0.059, 1900, 200, 1], [2100, 45, 0.06, 1300, 300, 1]];
  for (const [r, rd, vol, or, ord, s] of cases) {
    const got = api._rkGlicko2({ rating: r, rd, vol }, { rating: or, rd: ord }, s);
    const ref = refGlicko2({ r, rd, vol }, [{ r: or, rd: ord, s }]);
    assert.ok(Math.abs(got.rating - ref.r) < 0.02, `分數不符 ${r} vs ${or} s=${s}：${got.rating} ≠ ${ref.r}`);
    assert.ok(Math.abs(got.rd - Math.min(350, Math.max(30, ref.rd))) < 0.02, `RD 不符：${got.rd} ≠ ${ref.rd}`);
    assert.ok(Math.abs(got.vol - ref.vol) < 0.00001, `波動率不符：${got.vol} ≠ ${ref.vol}`);
  }
  // RD 下限 30：參考值會掉到 30 以下，本實作要夾住
  const low = refGlicko2({ r: 1800, rd: 30, vol: 0.01 }, [{ r: 1800, rd: 30, s: 1 }]);
  assert.ok(low.rd < 30, '前提：參考值低於 30（' + low.rd + '）');
  assert.equal(api._rkGlicko2({ rating: 1800, rd: 30, vol: 0.01 }, { rating: 1800, rd: 30 }, 1).rd, 30, 'RD 下限');
  // 贏低分的人只加很少分（防洗分的核心性質）
  const easy = api._rkGlicko2({ rating: 1800, rd: 60, vol: 0.06 }, { rating: 1200, rd: 60 }, 1);
  assert.ok(easy.rating - 1800 < 2, '贏低分對手加太多：' + (easy.rating - 1800));
});
await T('A4 階級與外框：依本季最高階級解鎖；保留上季外框可切換', async () => {
  const { api } = load({}, null);
  const cfg = api._rkSanitizeConfig(null);
  assert.deepEqual([1499, 1500, 1649, 1650, 1800, 1950, 2100, 2500].map((x) => api._rkTierIndex(cfg, x)), [0, 1, 1, 2, 3, 4, 5, 5]);
  assert.deepEqual(api._rkUnlockedFrames(cfg, { peakTier: 3 }, null).sort(), ['dragon_crest', 'frost_glacier', 'moon_eclipse', 'steel_gear']);
  assert.deepEqual(api._rkUnlockedFrames(cfg, { peakTier: -1 }, null), [], '定級中不解鎖');
  assert.deepEqual(api._rkUnlockedFrames(cfg, { peakTier: 0 }, { peakTier: 5 }), ['steel_gear'], '預設不保留上季');
  const keep = { ...cfg, keepPrevSeasonFrames: true };
  assert.ok(api._rkUnlockedFrames(keep, { peakTier: 0 }, { peakTier: 5 }).includes('flame_flare'), '開啟後保留上季最高');
});
await T('A5 可見性：總開關或測試名單', async () => {
  const { api } = load({}, null);
  const off = api._rkSanitizeConfig({ testers: ['t@x.com'] });
  assert.equal(api._rkVisibleFor(off, 'T@X.com'), true);
  assert.equal(api._rkVisibleFor(off, 'p@x.com'), false);
  assert.equal(api._rkVisibleFor(off, null), false);
  assert.equal(api._rkVisibleFor({ ...off, enabled: true }, null), true);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【B】結果驗證與計分');
const PAIR = { _id: 'rp1', seasonId: 's1', roomCode: 'AB12', status: 'playing', a: { email: 'a@x.com' }, b: { email: 'b@x.com' }, createdAt: 1 };
const SEASON = { _id: 's1', name: '第一季', startAt: 0, endAt: 9e15, endedEarly: false };
const room = (over = {}, st = {}) => ({ _id: 'AB12', status: 'ended',
  seats: [{ uid: 'u2', email: 'b@x.com' }, { uid: 'u1', email: 'a@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'game-over', winner: 1, turn: 6, winReason: '拿完獎賞卡', ...st } });
await T('B1 勝方由房間決定，座位順序與配對無關', async () => {
  const { api } = load({}, null);
  const j = api._rkJudgeRoom(PAIR, room());
  assert.equal(j.winnerIdx, 0, '座位 1 是 a ⇒ a 贏'); assert.equal(j.blockReason, '');
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { winner: 0 })).winnerIdx, 1);
});
await T('B2 拒絕：未結束、座位不符、同一連線身分、同 email', async () => {
  const { api } = load({}, null);
  assert.ok(api._rkJudgeRoom(PAIR, room({ status: 'playing' })).error);
  assert.ok(api._rkJudgeRoom(PAIR, room({}, { phase: 'playing' })).error);
  assert.ok(api._rkJudgeRoom(PAIR, room({ seats: [{ uid: 'u2', email: 'c@x.com' }, { uid: 'u1', email: 'a@x.com' }] })).error, '第三人');
  assert.ok(api._rkJudgeRoom(PAIR, room({ seats: [{ uid: 'u1', email: 'b@x.com' }, { uid: 'u1', email: 'a@x.com' }] })).error, '同 uid');
  assert.ok(api._rkJudgeRoom(PAIR, room({ seats: [{ uid: 'u2', email: 'a@x.com' }, { uid: 'u1', email: 'a@x.com' }] })).error, '同 email');
});
await T('B3 開局前不計分；第 2 回合前「無回應」不計分；之後的無回應照算', async () => {
  const { api } = load({}, null);
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { turn: 0 })).blockReason, 'not-started');
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { turn: undefined })).blockReason, 'not-started');
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { turn: 1, winReason: '對手無回應' })).blockReason, 'early-idle');
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { turn: 2, winReason: '對手無回應' })).blockReason, '');
  assert.equal(api._rkJudgeRoom(PAIR, room({}, { turn: 1, winReason: '投降' })).blockReason, '');
});
const seed = () => ({ rankedSeasons: [SEASON], rankedPairings: [PAIR], rooms: [room()] });
await T('B4 回報：計分一次、第二次回報冪等、配對標記完成', async () => {
  const L = load(seed(), { email: 'a@x.com', verified: true });
  const r1 = await call(L.routes, 'POST /api/ranked/report', { body: { roomCode: 'ab12' } });
  assert.equal(r1.code, 200, JSON.stringify(r1.body));
  assert.equal(r1.body.result.scored, true); assert.equal(r1.body.result.won, true);
  assert.ok(r1.body.result.after > r1.body.result.before, '勝方加分');
  const r2 = await call(L.routes, 'POST /api/ranked/report', { body: { roomCode: 'AB12' } });
  assert.equal(r2.body.already, true, '第二次回報要冪等');
  assert.equal(L.data.rankedMatches.length, 1);
  const pa = L.data.rankedPlayers.find((p) => p.email === 'a@x.com'), pb = L.data.rankedPlayers.find((p) => p.email === 'b@x.com');
  assert.deepEqual([pa.games, pa.wins, pa.losses || 0, pb.games, pb.wins || 0, pb.losses], [1, 1, 0, 1, 0, 1]);
  assert.equal(L.data.rankedPairings[0].status, 'done');
  assert.equal(pa.peakTier, -1, '定級中不記最高階級');
  // 直接呼叫計分（不經過 pairing 已 done 的捷徑）：同一場第二次必須冪等
  const again = await L.api._rkApplyResult(PAIR, 0, {}, L.api._rkSanitizeConfig(null), 9);
  assert.equal(again.already, true, '同一場重算');
  assert.equal(L.data.rankedPlayers.find((p) => p.email === 'a@x.com').games, 1, '重複計分');
});
await T('B5 回報閘：未登入 401、非本場玩家 403、非積分賽房 404', async () => {
  const L = load(seed(), () => ({ error: '需要登入' }));
  assert.equal((await call(L.routes, 'POST /api/ranked/report', { body: { roomCode: 'AB12' } })).code, 401);
  const L2 = load(seed(), { email: 'c@x.com', verified: true });
  assert.equal((await call(L2.routes, 'POST /api/ranked/report', { body: { roomCode: 'AB12' } })).code, 403);
  assert.equal((await call(L2.routes, 'POST /api/ranked/report', { body: { roomCode: 'ZZ99' } })).code, 404);
  assert.ok(!JSON.stringify((await call(L2.routes, 'POST /api/ranked/report', { body: { roomCode: 'AB12' } })).body).includes('你'), '對外文字不可有「你」');
});
await T('B6 每日上限與同組上限：超過只記錄、不計分', async () => {
  const L = load(seed(), null);
  const cfg = L.api._rkSanitizeConfig({ pairDailyScoredCap: 2, dailyScoredCap: 3 });
  const now = TPE(2026, 12, 7, 20, 0);
  const res = [];
  for (let i = 0; i < 4; i++) {
    L.data.rankedPairings.push({ ...PAIR, _id: 'p' + i });
    res.push(await L.api._rkApplyResult({ ...PAIR, _id: 'p' + i }, 0, {}, cfg, now));
  }
  assert.deepEqual(res.map((r) => [r.scored, r.blockReason]), [[true, null], [true, null], [false, 'pair-cap'], [false, 'pair-cap']]);
  // 換對手：每人每日上限
  L.data.rankedPairings.push({ ...PAIR, _id: 'q1', b: { email: 'c@x.com' } });
  const q1 = await L.api._rkApplyResult({ ...PAIR, _id: 'q1', b: { email: 'c@x.com' } }, 0, {}, cfg, now);
  assert.equal(q1.scored, true);
  const q2 = await L.api._rkApplyResult({ ...PAIR, _id: 'q2', b: { email: 'd@x.com' } }, 0, {}, cfg, now);
  assert.deepEqual([q2.scored, q2.blockReason], [false, 'daily-cap'], 'a 今天已計 3 場');
  // b 方自己的每日上限：b 已和別人計滿，換 e 來打 b 也不計分
  const L2 = load(seed(), null);
  const cfg2 = L2.api._rkSanitizeConfig({ dailyScoredCap: 2 });
  await L2.api._rkApplyResult({ ...PAIR, _id: 'y1', a: { email: 'c@x.com' } }, 0, {}, cfg2, now);
  await L2.api._rkApplyResult({ ...PAIR, _id: 'y2', a: { email: 'd@x.com' } }, 0, {}, cfg2, now);
  const y3 = await L2.api._rkApplyResult({ ...PAIR, _id: 'y3', a: { email: 'e@x.com' } }, 0, {}, cfg2, now);
  assert.deepEqual([y3.scored, y3.blockReason], [false, 'daily-cap'], 'b 方今天已計滿');
  // 隔天（台北日期）重置
  const q3 = await L.api._rkApplyResult({ ...PAIR, _id: 'q3', b: { email: 'd@x.com' } }, 0, {}, cfg, TPE(2026, 12, 8, 10, 0));
  assert.equal(q3.scored, true, '隔天重新計算');
  const pa = L.data.rankedPlayers.find((p) => p.email === 'a@x.com');
  assert.equal(pa.games, 4, '不計分場不加場數');
});
await T('B6b 換日以台北時間計；dayResetHour 可改成 03:00 換日', async () => {
  const L = load(seed(), null);
  const cap1 = L.api._rkSanitizeConfig({ dailyScoredCap: 1 });
  const r1 = await L.api._rkApplyResult({ ...PAIR, _id: 'd1', b: { email: 'c@x.com' } }, 0, {}, cap1, TPE(2026, 12, 7, 23, 59));
  const r2 = await L.api._rkApplyResult({ ...PAIR, _id: 'd2', b: { email: 'd@x.com' } }, 0, {}, cap1, TPE(2026, 12, 8, 0, 1));
  assert.deepEqual([r1.scored, r2.scored], [true, true], '台北 00:00 換日（UTC 16:00）');
  const L2 = load(seed(), null);
  const cap3 = L2.api._rkSanitizeConfig({ dailyScoredCap: 1, dayResetHour: 3 });
  await L2.api._rkApplyResult({ ...PAIR, _id: 'e1', b: { email: 'c@x.com' } }, 0, {}, cap3, TPE(2026, 12, 7, 23, 59));
  const e2 = await L2.api._rkApplyResult({ ...PAIR, _id: 'e2', b: { email: 'd@x.com' } }, 0, {}, cap3, TPE(2026, 12, 8, 2, 59));
  const e3 = await L2.api._rkApplyResult({ ...PAIR, _id: 'e3', b: { email: 'f@x.com' } }, 0, {}, cap3, TPE(2026, 12, 8, 3, 0));
  assert.deepEqual([e2.blockReason, e3.scored], ['daily-cap', true], '03:00 換日：02:59 仍是前一天');
});
await T('B7 先遇到不計分場、之後再計分：分數必須是有限數，且不傳染給對手', async () => {
  const L = load(seed(), null);
  const cfg = L.api._rkSanitizeConfig(null);
  const r = await L.api._rkApplyResult({ ...PAIR, _id: 'n1' }, 0, { blockReason: 'not-started' }, cfg, 5);
  assert.equal(r.scored, false);
  assert.deepEqual(r.after, r.before);
  const pa = () => L.data.rankedPlayers.find((p) => p.email === 'a@x.com');
  assert.deepEqual([pa().rating, pa().rd, pa().games], [1500, 350, 0], '不計分場建立的資料要有初始分數');
  await L.api._rkApplyResult({ ...PAIR, _id: 'n2' }, 0, {}, cfg, 6);
  assert.ok([pa().rating, pa().rd, pa().vol].every(Number.isFinite) && pa().rating > 1500, '計分後不是有限數：' + pa().rating);
  // 舊資料缺分數欄位（讀取端也要補）：直接塞一筆殘缺資料
  const L2 = load({ ...seed(), rankedPlayers: [{ _id: 's1__a@x.com', seasonId: 's1', email: 'a@x.com', rating: null, rd: null, vol: null, lastPlayedAt: 1 }] }, null);
  await L2.api._rkApplyResult({ ...PAIR, _id: 'n3', b: { email: 'c@x.com' } }, 1, {}, cfg, 7);
  const pc = L2.data.rankedPlayers.find((p) => p.email === 'c@x.com'), pa2 = L2.data.rankedPlayers.find((p) => p.email === 'a@x.com');
  assert.ok([pc.rating, pc.rd, pa2.rating, pa2.rd].every(Number.isFinite), 'NaN 傳染：' + [pc.rating, pa2.rating]);
  assert.ok(pa2.rating > 1200 && pa2.rating < 1500, '殘缺分數要先回到 1500 再計算（NaN 防護）：' + pa2.rating);
});
await T('B9 同組計數的欄位名不含「.」「$」；寫完標記 applied', async () => {
  const L = load(seed(), null);
  await L.api._rkApplyResult(PAIR, 0, {}, L.api._rkSanitizeConfig(null), 5);
  const pa = L.data.rankedPlayers.find((p) => p.email === 'a@x.com');
  const keys = Object.keys(pa.daily.pairs);
  assert.equal(keys.length, 1); assert.ok(!/[.$]/.test(keys[0]), '欄位名含 . 或 $：' + keys[0]);
  assert.equal(L.data.rankedMatches[0].applied, true, '雙方分數寫完要標 applied');
});
await T('B10 配對已登記對局 id 時，房間必須是同一局', async () => {
  const { api } = load({}, null);
  assert.ok(api._rkJudgeRoom({ ...PAIR, gameId: 'g9' }, room()).error, '不同局要拒絕');
  assert.equal(api._rkJudgeRoom({ ...PAIR, gameId: 'g1' }, room()).winnerIdx, 0, '同一局照常（正對照）');
});
await T('B8 定級完成後才記最高階級（取本季最高，掉分不降）', async () => {
  const L = load({ rankedSeasons: [SEASON], rankedPlayers: [
    { _id: 's1__a@x.com', seasonId: 's1', email: 'a@x.com', rating: 1840, rd: 60, vol: 0.06, games: 4, wins: 4, losses: 0, peakTier: -1 },
    { _id: 's1__b@x.com', seasonId: 's1', email: 'b@x.com', rating: 1700, rd: 60, vol: 0.06, games: 30, wins: 15, losses: 15, peakTier: 2 }] }, null);
  // 讓 a 輸給一位 1500 的對手好幾場，必定掉到白金門檻以下
  const cfg = L.api._rkSanitizeConfig(null);
  await L.api._rkApplyResult({ ...PAIR, _id: 'm1' }, 0, {}, cfg, 10);   // a 第 5 場（定級完成）
  const pa = () => L.data.rankedPlayers.find((p) => p.email === 'a@x.com');
  assert.equal(pa().peakTier, 3, '定級完成時記下白金');
  for (let i = 0; i < 6; i++) await L.api._rkApplyResult({ ...PAIR, _id: 'm' + (i + 2), b: { email: 'low' + i + '@x.com' } }, 1, {}, cfg, 20 + i);
  assert.ok(pa().rating < 1800, '前提：a 已掉到 1800 以下（' + pa().rating + '）');
  assert.equal(pa().peakTier, 3, '掉分後本季最高階級不降');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【C】端點');
await T('C1 admin 端點：未登入 401、非管理員 403', async () => {
  for (const k of ['GET /api/admin/ranked/config', 'POST /api/admin/ranked/config', 'GET /api/admin/ranked/seasons', 'POST /api/admin/ranked/seasons']) {
    const L = load({}, () => ({ error: '需要登入' }));
    assert.equal((await call(L.routes, k)).code, 401, k);
    const L2 = load({}, { email: 'p@x.com', verified: true });
    assert.equal((await call(L2.routes, k, { body: { config: { enabled: true }, action: 'create', name: 'x', startAt: 1, endAt: 9e15 } })).code, 403, k);
    assert.equal(L2.data.rankedConfig, undefined, k + ' 非管理員也寫入了');
    assert.equal(L2.data.rankedSeasons, undefined, k + ' 非管理員也寫入了');
  }
});
await T('C2 設定儲存一律夾制；開啟後一般玩家看得到', async () => {
  const L = load({}, { email: 'admin@x.com', verified: true });
  const r = await call(L.routes, 'POST /api/admin/ranked/config', { body: { config: { enabled: true, dailyScoredCap: -5 } } });
  assert.equal(r.code, 200); assert.equal(L.data.rankedConfig[0].config.dailyScoredCap, 1);
  assert.equal(L.data.rankedConfig[0].updatedBy, 'admin@x.com');
  const st = await call(L.routes, 'GET /api/ranked/status');
  assert.equal(st.body.visible, true); assert.equal(st.body.enabled, true);
});
await T('C4 設定只送部分欄位時，其他設定保留', async () => {
  const L = load({ rankedConfig: [{ _id: 'main', config: { testers: ['t@x.com'], dailyScoredCap: 10 } }] }, { email: 'admin@x.com', verified: true });
  await call(L.routes, 'POST /api/admin/ranked/config', { body: { config: { enabled: true } } });
  const c = L.data.rankedConfig[0].config;
  assert.deepEqual([c.enabled, c.testers, c.dailyScoredCap], [true, ['t@x.com'], 10]);
});
await T('C4b 讀不到現有設定時拒絕儲存（不可用預設值蓋掉）', async () => {
  const L = load({ rankedConfig: [{ _id: 'main', config: { testers: ['t@x.com'], dailyScoredCap: 10 } }] }, { email: 'admin@x.com', verified: true });
  L.hooks.rankedConfig = async () => { throw new Error('mongo down'); };
  const r = await call(L.routes, 'POST /api/admin/ranked/config', { body: { config: { enabled: true } } });
  assert.equal(r.code, 500, '讀不到要回 500');
  assert.deepEqual(L.data.rankedConfig[0].config, { testers: ['t@x.com'], dailyScoredCap: 10 }, '既有設定被蓋掉');
});
await T('C4c 慢讀取帶回的舊設定不可蓋掉剛存的新設定', async () => {
  const L = load({}, { email: 'admin@x.com', verified: true });
  let release; const gate = new Promise((r) => { release = r; });
  let first = true;
  L.hooks.rankedConfig = async () => { if (first) { first = false; await gate; } };
  const slow = call(L.routes, 'GET /api/ranked/status', { auth: false });   // 讀到「沒有設定」＝關閉
  await new Promise((r) => setImmediate(r));
  await call(L.routes, 'POST /api/admin/ranked/config', { body: { config: { enabled: true } } });
  release(); await slow;
  const st = await call(L.routes, 'GET /api/ranked/status', { auth: false });
  assert.equal(st.body.visible, true, '舊設定蓋回快取');
});
await T('C5 回報頻率限制：同一人一分鐘 20 次', async () => {
  const L = load(seed(), { email: 'c@x.com', verified: true });
  const codes = [];
  for (let i = 0; i < 21; i++) codes.push((await call(L.routes, 'POST /api/ranked/report', { body: { roomCode: 'ZZ99' } })).code);
  assert.deepEqual([codes[19], codes[20]], [404, 429]);
});
await T('C6 賽季操作防重入：同時送兩次只處理一次', async () => {
  const L = load({}, { email: 'admin@x.com', verified: true });
  const now = Date.now();
  const rs = await Promise.all([1, 2].map((k) => call(L.routes, 'POST /api/admin/ranked/seasons', { body: { action: 'create', name: '季' + k, startAt: now + k * 1e9, endAt: now + k * 1e9 + 1000 } })));
  assert.deepEqual(rs.map((r) => r.code).sort(), [200, 409]);
});
await T('C3 賽季：重疊拒絕、提早結束、改名', async () => {
  const L = load({}, { email: 'admin@x.com', verified: true });
  const now = Date.now();
  const c1 = await call(L.routes, 'POST /api/admin/ranked/seasons', { body: { action: 'create', name: '一', startAt: now - 1000, endAt: now + 86400000 } });
  assert.equal(c1.code, 200, JSON.stringify(c1.body));
  const c2 = await call(L.routes, 'POST /api/admin/ranked/seasons', { body: { action: 'create', name: '二', startAt: now, endAt: now + 1000 } });
  assert.equal(c2.code, 400, '重疊要拒絕');
  const e = await call(L.routes, 'POST /api/admin/ranked/seasons', { body: { action: 'end', id: c1.body.id } });
  assert.equal(e.code, 200); assert.equal(L.data.rankedSeasons[0].endedEarly, true);
  const rn = await call(L.routes, 'POST /api/admin/ranked/seasons', { body: { action: 'rename', id: 'nope', name: 'x' } });
  assert.equal(rn.code, 404);
});

// ═══════════════════════════════════════════════════════════════════════════
if (!HEAD_FAIL) {
  console.log('\n【D】突變（每個都要紅在預期那一條）');
  const orig = SRC;
  // 突變後重跑「預期那一條」測試（TESTS[id]），必須以 AssertionError 紅；frag 有給時還要紅在那句訊息
  const mutate = async (name, from, to, id, frag) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      assert.equal(orig.split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      assert.ok(TESTS[id], '沒有這條測試：' + id);
      SRC = orig.replace(from, () => to);
      try { await mutantMustBreak(name, TESTS[id], frag); } finally { SRC = orig; }
    });
  };
  // （RK_DEFAULT_CONFIG.enabled 只回給 admin 顯示，判定走 _rkSanitizeConfig ⇒ 改它是等價突變，不列入。
  //   三處 verified 判斷：tournIdentity 走 playerId 後備時 email 一定是 null ⇒ 等價突變，不列入。）
  await mutate('沒存過設定時預設開啟', "out.enabled = r.enabled === true;", "out.enabled = r.enabled !== false;", 'Z5');
  await mutate('enabled 改用真值判斷', "out.enabled = r.enabled === true;", "out.enabled = !!r.enabled;", 'A1', '非 true');
  await mutate('拿掉跨午夜延續', "if (cross && w.days.includes((dow + 6) % 7) && minOfDay < e) open = true;", "", 'A2', '凌晨');
  await mutate('時區用 UTC', "const RK_TZ_OFFSET_MIN = 480;", "const RK_TZ_OFFSET_MIN = 0;", 'A2');
  await mutate('全天時段被剔除', "}).filter((w) => w.days.length);", "}).filter((w) => w.days.length && w.start !== w.end);", 'A2', '全天');
  await mutate('RD 下限拿掉', "Math.min(350, Math.max(30, phiNew * RK_G2_SCALE))", "Math.min(350, phiNew * RK_G2_SCALE)", 'A3');
  await mutate('Glicko 波動率方向反了', "fA = fA / 2;", "fA = fA * 2;", 'A3');
  await mutate('開局前也計分', "if (finalTurn == null || finalTurn < 1) blockReason = 'not-started';", "if (false) blockReason = 'not-started';", 'B3');
  await mutate('早期無回應門檻放寬', "else if (/無回應/.test(winReason) && finalTurn < 2)", "else if (/無回應/.test(winReason) && finalTurn < 1)", 'B3');
  await mutate('拿掉 uid 檢查', "if (!seats[0].uid || !seats[1].uid || seats[0].uid === seats[1].uid) return { error: '房間座位與配對不符' };", "", 'B2');
  await mutate('冪等閘失效', "if (e && e.code === 11000) return { ok: true, already: true }; throw e;", "if (!(e && e.code === 11000)) throw e;", 'B4');
  await mutate('同組上限拿掉', "if (!blockReason && _rkPairN(players[0]) >= cfg.pairDailyScoredCap) blockReason = 'pair-cap';", "", 'B6');
  await mutate('每日上限只看 a 方', "(_rkDayN(players[0]) >= cfg.dailyScoredCap || _rkDayN(players[1]) >= cfg.dailyScoredCap)", "(_rkDayN(players[0]) >= cfg.dailyScoredCap)", 'B6', 'b 方');
  await mutate('換日改用 UTC', "new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000)", "new Date(ms - (resetHour || 0) * 3600000)", 'B6b');
  await mutate('換日時刻設定被忽略', "const day = _rkDayKey(nowMs, cfg.dayResetHour);", "const day = _rkDayKey(nowMs, 0);", 'B6b', '03:00');
  await mutate('不計分場不補初始分數', "if (!scored) Object.assign(onInsert,", "if (false) Object.assign(onInsert,", 'B7', '初始分數');
  await mutate('讀取端不補 NaN 防護', "if (![p.rating, p.rd, p.vol].every(Number.isFinite)) {", "if (false) {", 'B7', 'NaN');
  await mutate('定級中也記最高階級', "if (placementDone(p, gamesAfter)) {", "if (true) {", 'B4', '定級中');
  await mutate('最高階級改成目前階級', "if (!Number.isInteger(p.peakTier) || t > p.peakTier) set.peakTier = t;", "set.peakTier = t;", 'B8', '不降');
  await mutate('pairKey 不跳脫', ".replace(/%/g, '%25').replace(/\\./g, '%2E').replace(/\\$/g, '%24');", ";", 'B9', '欄位名');
  await mutate('不標 applied', "await db.collection(RK_MATCH_COLL).updateOne({ _id: pairing._id }, { $set: { applied: true } });", "", 'B9', 'applied');
  await mutate('不比對對局 id', "if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符' };", "", 'B10', '不同局');
  await mutate('admin 閘拿掉', "if (!isTournAdmin(id)) { res.status(403)", "if (false) { res.status(403)", 'C1');
  await mutate('設定整份取代', "const cfg = _rkSanitizeConfig({ ...cur, ...patch });", "const cfg = _rkSanitizeConfig(patch);", 'C4');
  await mutate('存檔走吞錯的快取路徑', "        let curDoc;\n        try { curDoc = await db.collection(RK_CFG_COLL).findOne({ _id: 'main' }); }\n        catch (e) { return res.status(500).json({ rankedApi: 1, error: '讀取現有積分賽設定失敗，未儲存' }); }\n        const cur = _rkSanitizeConfig(curDoc && curDoc.config);", "        const cur = await _rkGetConfig(true);", 'C4b');
  await mutate('快取世代檢查拿掉', "if (gen !== _rkCfgGen) return _rkCfgCache || fresh;", "", 'C4c', '舊設定');
  await mutate('頻率限制拿掉', "if (!_rkRate('rep:' + email, 20, 60000))", "if (false)", 'C5');
  await mutate('賽季防重入拿掉', "if (_rkSeasonBusy) return res.status(409)", "if (false) return res.status(409)", 'C6');
  await mutate('關閉時仍讀賽季', "if (!visible) return res.json({ rankedApi: 1, visible: false });", "", 'Z7');
  await mutate('設定快取失效', "if (!force && _rkCfgCache && now - _rkCfgAt < 30000) return _rkCfgCache;", "", 'Z5');
  await mutate('關閉時仍驗身分', "if (!cfg.enabled && !cfg.testers.length) return res.json({ rankedApi: 1, visible: false });", "", 'Z7', '仍驗身分');
  await mutate('併發不合併', "if (!force && _rkCfgInFlight) return _rkCfgInFlight;", "", 'Z8');
}

console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : ''}${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
