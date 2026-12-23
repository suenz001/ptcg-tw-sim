#!/usr/bin/env node
/**
 * v6.693 守衛：積分賽 B 版（伺服器 v1.91 哨兵 v191-ranked-queue；玩家端 v6693-ranked-queue）
 *
 *  站長要求：「務必確保我沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」、「不可加重伺服器負擔」。
 *
 *  【Z】零影響：剝掉本版後三個檔逐位元等於 v6.692；區塊註冊零 DB／計時器；只新增 /api/ranked-match/*；
 *       玩家端只有 ?ranked=1 才發積分賽請求；一般自動配對的請求路徑不變。
 *  【Q】伺服器實跑（v190＋v191 兩個區塊一起載入）：加入的各道關卡、依分數配對與放寬、同 IP、
 *       接受→建房→寫入正式配對→回報計分、未結算的舊配對（自動結算／作廢／擋排隊）、平手作廢、對外形狀不含身分。
 *  【C】玩家端：入口判定、結算文字、API 路徑、對戰頁接線。
 *  【D】突變：重跑「預期那一條」測試（TESTS[id]）。
 *  HEAD-FAIL：`--src-base` 對 v6.692（2410eb7c）跑，每一條各自紅（Rule 41）。
 */
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6693IfPresent } from './lib/revert-v6693-ranked-queue.mjs';
import { revertV6694IfPresent } from './lib/revert-v6694-ranked-fixes.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '2410eb7c';   // v6.692
const SRV = 'oracle-admin/server_admin_patch.js';
const PAGE = 'src/routes/game/+page.svelte';
const MAPI = 'src/lib/casual-match/match-api.ts';
const RAPI = 'src/lib/ranked/ranked-api.ts';
const HEAD_FAIL = process.argv.includes('--src-base');

const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  // ⭐v6.694（Rule 40）：先把 v6.694 的改動精確退回，驗證「v6.693 那一版」的邏輯；現行行為由 test-v6694 實跑。
  try { return revertV6694IfPresent(p, normEol(readFileSync(join(ROOT, p), 'utf8'))); } catch { return ''; }
};
let SRC = read(SRV);
let PAGE_SRC = read(PAGE);
let RAPI_SRC = read(RAPI);
let MAPI_SRC = read(MAPI);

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
  assert.ok(s.length > min, tag + ' 區塊太短（' + s.length + '）');
  return s;
}

// ── 假 Mongo ──
function matchOne(doc, filter) {
  for (const [k, cond] of Object.entries(filter || {})) {
    if (k === '$or') { if (!cond.some((f) => matchOne(doc, f))) return false; continue; }
    const v = k.split('.').reduce((o, kk) => (o == null ? undefined : o[kk]), doc);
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
function makeDb(seed = {}, opt = {}) {
  const data = {}; const calls = [];
  const coll = (name) => {
    data[name] = data[name] || [];
    const arr = data[name];
    const sortBy = (list, spec) => { const [[k, d]] = Object.entries(spec); return list.sort((x, y) => (x[k] > y[k] ? 1 : x[k] < y[k] ? -1 : 0) * d); };
    return {
      async findOne(f, o) { calls.push(name + '.findOne'); let l = arr.filter((d) => matchOne(d, f)); if (o && o.sort) l = sortBy(l, o.sort); return l[0] ? structuredClone(l[0]) : null; },
      find(f) {
        calls.push(name + '.find');
        let l = arr.filter((d) => matchOne(d, f)); let lim = Infinity;
        const cur = { sort(s) { l = sortBy(l, s); return cur; }, limit(n) { lim = n; return cur; }, async toArray() { return structuredClone(l.slice(0, lim)); } };
        return cur;
      },
      async insertOne(doc) { calls.push(name + '.insertOne'); if (opt.slowInsert) await opt.slowInsert(); if (arr.some((d) => d._id === doc._id)) { const e = new Error('dup'); e.code = 11000; throw e; } arr.push(structuredClone(doc)); return {}; },
      async updateOne(f, upd, o) {
        calls.push(name + '.updateOne');
        let d = arr.find((x) => matchOne(x, f));
        if (!d) { if (!(o && o.upsert)) return { matchedCount: 0 }; d = { _id: f._id }; arr.push(d); Object.assign(d, upd.$setOnInsert || {}); }
        Object.assign(d, structuredClone(upd.$set || {}));
        for (const [k, n] of Object.entries(upd.$inc || {})) d[k] = (d[k] || 0) + n;
        return { matchedCount: 1 };
      },
      // matchRecords：一般對戰場數由 opt.casual[email] 決定（區塊對 p1／p2 各數一次並加總）
      async countDocuments(f, o) {
        calls.push(name + '.countDocuments');
        const em = f['p1.email'] || f['p2.email'];
        // 只能數真的打過的線上對局（有房號、第 2 回合以上）
        if (!(f.roomCode && f.roomCode.$type === 'string' && f.finalTurn && f.finalTurn.$gte === 2)) throw new assert.AssertionError({ message: '場數條件不對：' + JSON.stringify(f) });
        // 一定要用 hint 指定 email 索引（不讓 planner 走全表掃描）
        const side = f['p1.email'] ? 'p1_email_1_winner_1' : 'p2_email_1_winner_1';
        if (!(o && o.hint === side)) throw new assert.AssertionError({ message: '沒有用索引名稱 hint 到 ' + side });
        if (opt.hintFails) { const e = new Error('hint provided does not correspond to an existing index'); e.code = 2; throw e; }
        const n = (opt.casual && opt.casual[em]) || 0;
        const half = f['p1.email'] ? Math.ceil(n / 2) : Math.floor(n / 2);
        return Math.min(half, (o && o.limit) || Infinity);
      },
      async indexes() {
        calls.push(name + '.indexes');
        if (opt.noIdx) return [{ key: { _id: 1 } }];
        return [{ key: { _id: 1 }, name: '_id_' }, { key: { 'p1.email': 1, winner: 1 }, name: 'p1_email_1_winner_1', ...(opt.building ? { buildUUID: 'x' } : {}) }, { key: { 'p2.email': 1, winner: 1 }, name: 'p2_email_1_winner_1' }];
      },
      createIndex() { calls.push(name + '.createIndex'); return Promise.resolve(); },
    };
  };
  for (const [k, v] of Object.entries(seed)) data[k] = structuredClone(v);
  return { db: { collection: coll }, data, calls };
}
function makeApp() {
  const routes = {};
  const reg = (m) => (p, ...h) => { routes[m + ' ' + p] = h[h.length - 1]; };
  return { app: { get: reg('GET'), post: reg('POST'), use: () => { throw new Error('區塊不可 app.use'); } }, routes };
}
const DECK = [{ cardId: '1', count: 60 }];
/** 載入 v190＋v191（同一段原始碼）。ids：uid -> 身分；目前身分由 call 的 who 決定。 */
function load(seed = {}, opt = {}) {
  const b190 = block(SRC, 'v190-ranked', 15000);
  const b191 = block(SRC, 'v191-ranked-queue', 8000);
  const { db, data, calls } = makeDb(seed, opt);
  const { app, routes } = makeApp();
  const timers = [];
  let who = null;
  const tId = async () => who;
  const cmQueue = new Map(opt.casualQueue || []);
  const deckIssue = (entries) => (opt.deckIssue ? opt.deckIssue : null);
  const fa = SRC.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = SRC.indexOf('\n', SRC.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const PROF_VALID_FRAMES = new Function(SRC.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')();
  // 只替身「v185 區塊裡、同一作用域的」_cmNick；其餘一律用區塊自己的（作用域錯誤要在這裡就爆）
  const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
  const expose = '\nreturn { _rqTryPair, _rqQueue, _rqMatches, _rkSanitizeConfig, _rqCanPair };';
  const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'PROF_VALID_FRAMES',
    'tournDeckIssue', '_cmQueue', '_cmByUid', flowSrc(SRC) + ns + b190 + b191 + expose);
  const api = fn(app, db, tId, (id) => !!id && id.email === 'admin@x.com', (...a) => { timers.push(a); return 0; }, (...a) => { timers.push(a); return 0; },
    PROF_VALID_FRAMES, deckIssue, cmQueue, new Map());
  const callAs = async (u, key, body = {}, ip = '1.1.1.1', extraReq = {}) => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };   // ⭐v6.698（Rule 40）積分賽要求 Email 已驗證；這裡測的是其他行為
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    const headers = ip ? { authorization: 'Bearer x', 'cf-connecting-ip': ip } : { authorization: 'Bearer x' };
    await routes[key]({ body, headers, ...extraReq }, res);
    return res;
  };
  return { api, routes, data, calls, timers, callAs };
}
const NOW = Date.now();
const CFG_OPEN = { _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } };
const SEASON = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
const U = (n) => ({ uid: 'u' + n, email: 'p' + n + '@x.com' });
const P = (n, rating, extra = {}) => ({ _id: 's1__p' + n + '@x.com', seasonId: 's1', email: 'p' + n + '@x.com', rating, rd: 80, vol: 0.06, games: 20, wins: 10, losses: 10, peakTier: 1, ...extra });
const CASUAL = { 'p1@x.com': 9, 'p2@x.com': 9, 'p3@x.com': 9, 'p4@x.com': 9, 'p5@x.com': 2 };
const base = (extra = {}) => ({ rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], ...extra });

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Z】零影響' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.692）' : ''));
await T('Z1 剝掉本版後三個檔逐位元等於 v6.692', async () => {
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('test-v6693 Z1'); return; }
  for (const p of [SRV, PAGE, MAPI]) {
    const b = normEol(readBaseBlob(ROOT, BASE_SHA, p).out);
    const cur = read(p);
    assert.ok(cur !== b, p + ' 本版沒有改動？');
    assert.equal(revertV6693IfPresent(p, cur), b, p + ' 還原後和 v6.692 不同');
  }
});
await T('Z2 v191 區塊註冊零 DB 呼叫、零計時器、只有 /api/ranked-match/* 五條路由', async () => {
  const L = load();
  assert.deepEqual(L.calls, []); assert.equal(L.timers.length, 0);
  assert.ok(!/setInterval|setTimeout|app\.use/.test(block(SRC, 'v191-ranked-queue', 8000)));
  const keys = Object.keys(L.routes).filter((k) => k.includes('ranked-match')).sort();
  assert.deepEqual(keys, ['POST /api/ranked-match/accept', 'POST /api/ranked-match/join', 'POST /api/ranked-match/leave', 'POST /api/ranked-match/poll', 'POST /api/ranked-match/room']);
  const a = SRC.indexOf('    // <<< v191-ranked-queue\n');
  assert.ok(a > 0 && a < SRC.indexOf("app.get('/api/tournament"), '區塊必須在錦標賽區塊之前');
});
await T('Z3 玩家端只有 ?ranked=1 才發積分賽請求', async () => {
  const m = await loadRankedApi();
  assert.equal(m.rankedEntryRequested('?ranked=1'), true);
  for (const s of ['', '?ranked=0', '?x=1', null, undefined, '?ranked=true']) assert.equal(m.rankedEntryRequested(s), false, String(s));
  // 對戰頁：rankedStatus 只在 rkEntry 為真的 effect 裡呼叫；rankedReport 只在 rkRoomCode（積分賽房）有值時
  const blk = PAGE_SRC.slice(PAGE_SRC.indexOf('  // >>> v6693-ranked-queue'), PAGE_SRC.indexOf('  // <<< v6693-ranked-queue'));
  assert.ok(blk.length > 500, '抽不到對戰頁積分賽區塊');
  assert.equal((PAGE_SRC.match(/rankedStatus\(/g) || []).length, 1, 'rankedStatus 只能有一個呼叫點');
  assert.ok(/if \(!rkEntry \|\| rkStatusLoaded[^\n]*return;\n\s*rkStatusLoaded = true;\n\s*void rankedStatus\(\)/.test(blk), 'rankedStatus 必須被 rkEntry 閘住');
  assert.equal((PAGE_SRC.match(/rankedReport\(/g) || []).length, 1);
  assert.ok(/if \(!rkRoomCode \|\| roomCode !== rkRoomCode/.test(blk), 'rankedReport 必須只在積分賽房');
  assert.ok(/rkRoomCode = code/.test(PAGE_SRC) && (PAGE_SRC.match(/if \(cmKind === 'ranked'\) \{ rkRoomCode = code;/g) || []).length === 2, '只有積分賽流程進房才標記');
});
await T('Z4 一般自動配對的請求路徑與房名不變；積分賽走 /api/ranked-match/', async () => {
  const { mod, urls } = await loadMatchApi();
  await mod.casualMatchPoll(); await mod.casualMatchJoin([{ cardId: 1, count: 60 }], 'd', 'n');
  await mod.casualMatchPoll('ranked'); await mod.casualMatchLeave({}, 'ranked');
  assert.deepEqual(urls.map((u) => u.replace('https://api.test', '')), ['/api/casual-match/poll', '/api/casual-match/join', '/api/ranked-match/poll', '/api/ranked-match/leave']);
  assert.equal(mod.casualMatchRoomName('甲', '乙'), '⚡ 自動配對：甲 vs 乙');
  assert.equal(mod.casualMatchRoomName('甲', '乙', 'ranked'), '🏆 積分賽：甲 vs 乙');
  // 對戰頁所有配對 API 呼叫都帶 cmKind（漏帶一處 ⇒ 積分賽流程中途打到一般配對）
  for (const f of ['casualMatchPoll(', 'casualMatchJoin(', 'casualMatchAccept(', 'casualMatchReportRoom(', 'casualMatchLeave(']) {
    const calls = PAGE_SRC.split(f).slice(1).map((s) => s.slice(0, s.indexOf(';')));
    assert.ok(calls.length >= 1, f);
    for (const c of calls) assert.ok(/cmKind[,)]|, kind[,)]/.test(c)   // ⭐v6.752（Rule 40）後面多了流程資料；加入時先記下 kind
    , f + ' 沒帶 cmKind：' + c.slice(0, 80));
  }
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Q】伺服器實跑');
await T('Q1 加入的關卡：看不到／非開放時段／沒賽季／牌組／禁賽／資格不足／索引未就緒／一般配對中', async () => {
  let L = load({ rankedSeasons: [SEASON] }, { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-hidden', '總開關關');
  L = load({ rankedConfig: [{ _id: 'main', config: { enabled: true, windows: [{ days: [], start: '10:00', end: '03:00' }].concat([{ days: [9], start: '10:00', end: '11:00' }]) } }], rankedSeasons: [SEASON] }, { casual: CASUAL });
  const closed = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(closed.body.code, 'ranked-closed', '沒有任何開放時段');
  L = load({ rankedConfig: [CFG_OPEN] }, { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-no-season');
  L = load(base(), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: [{ cardId: '1', count: 59 }] })).body.code, 'ranked-deck');
  L = load(base(), { casual: CASUAL, deckIssue: '含有非標準賽卡片' });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-deck');
  L = load(base({ rankedPlayers: [P(1, 1500, { banned: true })] }), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-banned');
  L = load(base(), { casual: CASUAL });
  const el = await L.callAs(U(5), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(el.body.code, 'ranked-eligibility'); assert.ok(/目前 2 場/.test(el.body.error), el.body.error);
  assert.ok(!/你/.test(el.body.error), '對外文字不可有「你」');
  L = load(base(), { casual: CASUAL, noIdx: true });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-not-ready', '索引不在不可查');
  assert.ok(!L.calls.includes('matchRecords.countDocuments'), '索引不在時不可以數場數（會全表掃描）');
  assert.ok(!L.calls.includes('matchRecords.createIndex'), '玩家排隊時不可以在 matchRecords 建索引（大集合，要由 admin 在離峰時建）');
  L = load(base(), { casual: CASUAL, building: true });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-not-ready', '建立中的索引不算');
  L = load(base(), { casual: CASUAL, hintFails: true });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-not-ready', 'hint 失敗要回尚未就緒（不可 500、不可改成不帶 hint 重查）');
  L = load(base(), { casual: CASUAL, casualQueue: [['u1', {}]] });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-busy');
  // 正對照：都符合 ⇒ 進入搜尋
  L = load(base(), { casual: CASUAL });
  const ok = await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(ok.body.state, 'searching', JSON.stringify(ok.body));
});
await T('Q2 依分數配對：範圍內立刻配、範圍外要等放寬、挑最接近的、先排隊的當房主', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1700), P(3, 1580), P(4, 1530)] }), { casual: CASUAL });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  const r2 = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.2');
  assert.equal(r2.body.state, 'searching', '差 200 不可立刻配');
  const cfg = L.api._rkSanitizeConfig(CFG_OPEN.config);
  const q1 = L.api._rqQueue.get('u1'), q2 = L.api._rqQueue.get('u2');
  assert.equal(L.api._rqCanPair(cfg, q1, q2, q1.joinedAt + 14999), false, '等 15 秒內範圍 100');
  assert.equal(L.api._rqCanPair(cfg, q1, q2, q1.joinedAt + 30000), true, '等 30 秒放寬到 200');
  const far = { ...q2, rating: 1950 };
  assert.equal(L.api._rqCanPair(cfg, q1, far, q1.joinedAt + 3600000), false, '最多放寬到 ±400');
  // u3（1580）與 u4（1530）都在 u1 範圍內 ⇒ u1 配最接近的 u4
  await L.callAs(U(3), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.3');
  const m = [...L.api._rqMatches.values()][0];
  assert.ok(m, '應該要配到');
  assert.deepEqual([m.a.email, m.b.email], ['p1@x.com', 'p3@x.com'], 'u3 加入當下只有 u1 在範圍內');
  const L2 = load(base({ rankedPlayers: [P(1, 1500), P(3, 1580), P(4, 1530)] }), { casual: CASUAL });
  await L2.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  L2.api._rqQueue.get('u1').joinedAt = NOW - 1000;   // 確保 u1 最早
  // 同時排隊（不觸發配對）再一次配對 ⇒ 挑最接近
  const cfg2 = L2.api._rkSanitizeConfig(CFG_OPEN.config);
  const mk = (u, r, ip) => ({ uid: u.uid, email: u.email, nick: u.uid, joinedAt: NOW, lastSeen: NOW, rating: r, placement: false, ip, seasonId: 's1' });
  L2.api._rqQueue.set('u3', mk(U(3), 1580, '9.0.0.3')); L2.api._rqQueue.set('u4', mk(U(4), 1530, '9.0.0.4'));
  L2.api._rqMatches.clear();
  L2.api._rqTryPair(cfg2, NOW, true);
  const mm = [...L2.api._rqMatches.values()].find((x) => x.a.uid === 'u1' || x.b.uid === 'u1');
  assert.ok(mm, '應該配到');
  assert.equal([mm.a.email, mm.b.email].sort().join(','), 'p1@x.com,p4@x.com', '挑分數最接近的');
  assert.equal(mm.hostUid, 'u1', '先排隊的當房主');
});
await T('Q3 同 IP 不配（設定開）；關掉才配', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)] }), { casual: CASUAL });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '5.5.5.5');
  const r = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '5.5.5.5');
  assert.equal(r.body.state, 'searching', '同 IP 不可配');
  const L2 = load(base({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, blockSameIp: false } }], rankedPlayers: [P(1, 1500), P(2, 1500)] }), { casual: CASUAL });
  await L2.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '5.5.5.5');
  assert.equal((await L2.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '5.5.5.5')).body.state, 'found', '設定關閉時照配（正對照）');
});
async function flowToRoom(L, roomStatus = 'lobby') {
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  const f = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  assert.equal(f.body.state, 'found');
  const mid = f.body.matchId;
  await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: mid, accept: true });
  const h = await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: mid, accept: true });
  assert.equal(h.body.state, 'wait-host');
  L.data.rooms = L.data.rooms || [];
  L.data.rooms.push({ _id: 'RK12', status: roomStatus, seats: [{ uid: 'x1', email: 'p1@x.com' }] });
  return mid;
}
await T('Q4 接受→房主回報房號→寫入正式配對→客人拿到房號→對局結束回報計分', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL });
  const mid = await flowToRoom(L);
  const bad = await L.callAs(U(2), 'POST /api/ranked-match/room', { matchId: mid, roomCode: 'RK12' });
  assert.equal(bad.code, 409, '只有房主能回報');
  const r = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid, roomCode: 'rk12' });
  assert.equal(r.body.state, 'hosting', JSON.stringify(r.body));
  const pr = L.data.rankedPairings[0];
  assert.deepEqual([pr.roomCode, pr.status, pr.a.email, pr.b.email, pr.seasonId, pr.sameIp], ['RK12', 'playing', 'p1@x.com', 'p2@x.com', 's1', false]);
  assert.ok(!('ip' in pr.a) && !JSON.stringify(pr).includes('9.0.0'), 'IP 不可寫進 DB');
  const g = await L.callAs(U(2), 'POST /api/ranked-match/poll', {});
  assert.deepEqual([g.body.state, g.body.roomCode], ['join', 'RK12']);
  Object.assign(L.data.rooms[0], { status: 'ended', seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }],
    gameState: { id: 'g', phase: 'game-over', winner: 1, turn: 7, winReason: '拿完獎賞卡' } });
  const rep = await L.callAs(U(2), 'POST /api/ranked/report', { roomCode: 'RK12' });
  assert.equal(rep.code, 200, JSON.stringify(rep.body));
  assert.deepEqual([rep.body.result.scored, rep.body.result.won, rep.body.result.gameId], [true, true, 'g'], '結果要帶計分的那一局 id');
});
await T('Q10 admin 索引端點：非管理員 403；管理員才在背景建立；GET 回狀態', async () => {
  const L = load(base(), { casual: CASUAL, noIdx: true });
  assert.equal((await L.callAs(U(1), 'POST /api/admin/ranked/indexes', {})).code, 403);
  assert.ok(!L.calls.includes('matchRecords.createIndex'));
  const g = await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'GET /api/admin/ranked/indexes', {});
  assert.equal(g.body.ready, false);
  const p = await L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/indexes', {});
  assert.equal(p.body.started, true);
  assert.equal(L.calls.filter((c) => c === 'matchRecords.createIndex').length, 2);
});
await T('Q11 沒有 Cloudflare 標頭時，本機位址不當成同 IP', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1500)] }), { casual: CASUAL });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, null, { ip: '127.0.0.1' });
  const r = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, null, { ip: '127.0.0.1' });
  assert.equal(r.body.state, 'found', '只經過 nginx 的本機位址不可擋配對');
});
await T('Q12 房主重複回報房號只處理一次；讀房間期間取消 ⇒ 不寫配對', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL });
  const mid = await flowToRoom(L);
  const [x, y] = await Promise.all([
    L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid, roomCode: 'RK12' }),
    L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid, roomCode: 'RK12' }),
  ]);
  assert.deepEqual([x.code, y.code].sort(), [200, 409], '一次成功、一次 409（不可 500）：' + [x.code, y.code]);
  assert.equal(L.data.rankedPairings.length, 1);
  const L2 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL });
  const mid2 = await flowToRoom(L2);
  const pr = L2.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid2, roomCode: 'RK12' });
  await L2.callAs(U(2), 'POST /api/ranked-match/leave', {});
  const done = await pr;
  assert.equal(done.code, 409, '取消後不可寫入：' + JSON.stringify(done.body));
  assert.equal((L2.data.rankedPairings || []).length, 0);
  // 寫入配對「途中」取消 ⇒ 剛寫的配對要作廢、對手要真的回到排隊
  let release; const gate = new Promise((r) => { release = r; });
  const L3 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL, slowInsert: () => gate });
  const mid3 = await flowToRoom(L3);
  const pr3 = L3.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid3, roomCode: 'RK12' });
  await new Promise((r) => setImmediate(r));
  await L3.callAs(U(1), 'POST /api/ranked-match/leave', {});
  release();
  const d3 = await pr3;
  assert.equal(d3.code, 409, '寫入途中取消 ⇒ 409');
  assert.deepEqual([L3.data.rankedPairings[0].status, L3.data.rankedPairings[0].voidReason], ['void', 'cancelled'], '寫入途中取消 ⇒ 配對作廢');
  assert.equal((await L3.callAs(U(2), 'POST /api/ranked-match/poll', {})).body.state, 'searching', '對手要回到排隊');
  // 驗證期間同帳號再按加入 ⇒ 維持原配對，不可把自己拉回排隊
  let rel4; const g4 = new Promise((r) => { rel4 = r; });
  const L4 = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL, slowInsert: () => g4 });
  const mid4 = await flowToRoom(L4);
  const pr4 = L4.callAs(U(2), 'POST /api/ranked-match/room', { matchId: mid4, roomCode: 'RK12' }).catch(() => null);
  const p1room = L4.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid4, roomCode: 'RK12' });
  await new Promise((r) => setImmediate(r));
  const j4 = await L4.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK });
  assert.equal(j4.body.state, 'wait-host', '驗證期間再按加入不可脫離配對：' + j4.body.state);
  rel4(); await p1room; await pr4;
  assert.deepEqual([(await L4.callAs(U(2), 'POST /api/ranked-match/poll', {})).body.state], ['join']);
});
await T('Q5 房主回報的房間必須是自己剛開、還在等待中', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1500), P(2, 1550)] }), { casual: CASUAL });
  const mid = await flowToRoom(L, 'playing');
  const r = await L.callAs(U(1), 'POST /api/ranked-match/room', { matchId: mid, roomCode: 'RK12' });
  assert.equal(r.body.code, 'casual-match-room-check');
  assert.equal((L.data.rankedPairings || []).length, 0, '不可寫入配對');
});
await T('Q6 未結算的舊配對：還在打 ⇒ 擋；房間已結束 ⇒ 自動計分；房間不見 ⇒ 作廢；等待中太久 ⇒ 作廢', async () => {
  const old = (over, room) => base({ rankedPlayers: [P(1, 1500), P(9, 1500)],
    rankedPairings: [{ _id: 'old1', seasonId: 's1', roomCode: 'OLD1', status: 'playing', createdAt: NOW - 60000, a: { email: 'p1@x.com' }, b: { email: 'p9@x.com' }, ...over }],
    ...(room ? { rooms: [room] } : {}) });
  let L = load(old({}, { _id: 'OLD1', status: 'playing' }), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.code, 'ranked-busy');
  L = load(old({}, { _id: 'OLD1', status: 'ended', seats: [{ uid: 'a', email: 'p9@x.com' }, { uid: 'b', email: 'p1@x.com' }], gameState: { id: 'g', phase: 'game-over', winner: 1, turn: 5, winReason: '' } }), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching');
  assert.equal((L.data.rankedMatches || []).length, 1, '房間已結束要先補算');
  assert.equal(L.data.rankedPlayers.find((p) => p.email === 'p1@x.com').wins, 11, '補算');
  L = load(old({}, null), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching');
  assert.deepEqual([L.data.rankedPairings[0].status, L.data.rankedPairings[0].voidReason], ['void', 'room-gone']);
  L = load(old({ createdAt: NOW - 11 * 60000 }, { _id: 'OLD1', status: 'lobby' }), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching');
  assert.equal(L.data.rankedPairings[0].voidReason, 'never-started');
  L = load(old({ createdAt: NOW - 4 * 3600000 }, { _id: 'OLD1', status: 'playing' }), { casual: CASUAL });
  assert.equal((await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body.state, 'searching', '超過 3 小時作廢');
});
await T('Q7 平手或判不出勝負 ⇒ 作廢不計分，不卡住下一場', async () => {
  const L = load(base({ rankedPairings: [{ _id: 'd1', seasonId: 's1', roomCode: 'DR01', status: 'playing', createdAt: NOW, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } }],
    rooms: [{ _id: 'DR01', status: 'ended', seats: [{ uid: 'a', email: 'p1@x.com' }, { uid: 'b', email: 'p2@x.com' }], gameState: { id: 'g', phase: 'game-over', winner: null, turn: 9, winReason: '時間到平手' } }] }), { casual: CASUAL });
  const r = await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'DR01' });
  assert.equal(r.code, 200); assert.deepEqual([r.body.result.scored, r.body.result.blockReason], [false, 'unverifiable']);
  assert.equal(L.data.rankedPairings[0].status, 'void');
  const r2 = await L.callAs(U(2), 'POST /api/ranked/report', { roomCode: 'DR01' });
  assert.equal(r2.code, 200, '晚到的一方也要拿到結果：' + JSON.stringify(r2.body));
  assert.deepEqual([r2.body.result.scored, r2.body.result.blockReason], [false, 'unverifiable']);
  const L3 = load(base({ rankedPairings: [{ _id: 'v1', seasonId: 's1', roomCode: 'VV01', status: 'void', voidReason: 'room-gone', createdAt: NOW, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } }] }), { casual: CASUAL });
  const r3 = await L3.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'VV01' });
  assert.deepEqual([r3.code, r3.body.result && r3.body.result.blockReason], [200, 'abandoned'], '房間不見的作廢不可說成開局前');
  const L4 = load(base({ rankedPairings: [{ _id: 'v2', seasonId: 's1', roomCode: 'VV02', status: 'void', voidReason: 'never-started', createdAt: NOW, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } }] }), { casual: CASUAL });
  assert.equal((await L4.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'VV02' })).body.result.blockReason, 'not-started');
  const L2 = load(base({ rankedPairings: [{ _id: 'd1', seasonId: 's1', roomCode: 'DR01', status: 'playing', createdAt: NOW, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } }],
    rooms: [{ _id: 'DR01', status: 'playing', seats: [], gameState: { phase: 'playing' } }] }), { casual: CASUAL });
  assert.equal((await L2.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'DR01' })).code, 409, '還在打 ⇒ 409（正對照）');
});
await T('Q8 對外狀態：顯示對手階級、不顯示分數（預設）；不含 email／uid／IP', async () => {
  const L = load(base({ rankedPlayers: [P(1, 1700), P(2, 1680)] }), { casual: CASUAL });
  await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' }, '9.0.0.1');
  const f = await L.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '乙' }, '9.0.0.2');
  assert.equal(f.body.opponentTier, 2, '對手 1700 ＝ 黃金'); assert.equal(f.body.opponentRating, undefined, '預設不顯示分數');
  const txt = JSON.stringify(f.body);
  for (const bad of ['p1@x.com', '"u1"', '9.0.0', 'email', 'uid', '"ip"']) assert.ok(!txt.includes(bad), '外洩 ' + bad);
  const L2 = load(base({ rankedPlayers: [P(1, 1700, { games: 2 }), P(2, 1680)] }), { casual: CASUAL });
  await L2.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.1');
  assert.equal((await L2.callAs(U(2), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.2')).body.opponentTier, null, '定級中不顯示階級');
});
await T('Q9 開放時段結束：還在搜尋的人在下一次查詢時移出', async () => {
  const L2 = load({ ...base({ rankedPlayers: [P(1, 1500)] }) }, { casual: CASUAL });
  await L2.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
  L2.data.rankedConfig[0].config = { enabled: true, windows: [{ days: [], start: '10:00', end: '11:00' }] };
  const orig = Date.now; Date.now = () => orig() + 31000;   // 越過 30 秒設定快取
  try {
    const p = await L2.callAs(U(1), 'POST /api/ranked-match/poll', {});
    assert.deepEqual([p.body.state, p.body.notice], ['idle', '積分賽開放時段已結束']);
  } finally { Date.now = orig; }
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【C】玩家端');
await T('C1 結算文字（不含「你」）', async () => {
  const m = await loadRankedApi();
  const tiers = [{ name: '青銅', min: 0, frame: null }, { name: '白銀', min: 1500, frame: null }];
  assert.equal(m.rankedResultText({ scored: true, voided: false, blockReason: null, won: true, before: 1490, after: 1512, tierBefore: 0, tierAfter: 1 }, tiers), '🏆 積分賽：1490 → 1512（+22），升上白銀');
  assert.equal(m.rankedResultText({ scored: true, voided: false, blockReason: null, won: false, before: 1512, after: 1497, tierBefore: 1, tierAfter: 0 }, tiers), '🏆 積分賽：1512 → 1497（-15）');
  assert.equal(m.rankedResultText({ scored: false, voided: false, blockReason: 'pair-cap', won: true, before: 1, after: 1, tierBefore: 0, tierAfter: 0 }, tiers), '🏆 積分賽：本場不計分（今天和這位對手的計分場數已達上限）');
  assert.equal(m.rankedResultText(null, tiers), '');
  assert.ok(!/你/.test(RAPI_SRC.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'ranked-api 對外文字不可有「你」');
});
await T('C2 結算行只在積分賽房、而且是計分的那一局才出現；兩個結算視窗都有', async () => {
  assert.equal((PAGE_SRC.match(/\{#if rkResultText && rkRoomCode && roomCode === rkRoomCode && \(!rkResultGameId \|\| String\(game\.id \?\? ''\) === rkResultGameId\)\}<p class="rk-result">/g) || []).length, 2);
});
await T('C3 一場配對只計一局：同房只回報一次、不提供再來一局／重新開局／返回房間', async () => {
  const blk = PAGE_SRC.slice(PAGE_SRC.indexOf('  // >>> v6693-ranked-queue'), PAGE_SRC.indexOf('  // <<< v6693-ranked-queue'));
  assert.ok(/if \(rkReportedFor === rkRoomCode\) return;\n\s*rkReportedFor = rkRoomCode;/.test(blk), '回報鍵只用房號');
  assert.ok(/\{#if !\(rkRoomCode && roomCode === rkRoomCode\)\}<!-- ⭐v6\.693[^\n]*\n\s*<button\n\s*class="btn-primary"\n\s*class:rematch-ready/.test(PAGE_SRC), '再來一局按鈕要在積分賽房隱藏');
  for (const fn of ['handleAcceptOppRestart', 'handleAcceptOppReturnRoom']) {
    const i = PAGE_SRC.indexOf('function ' + fn + '()');
    const body = PAGE_SRC.slice(i, PAGE_SRC.indexOf('\n  }\n', i));
    assert.ok(/if \(rkRoomCode && roomCode === rkRoomCode\) \{ respond\w+\(roomCode, false\)/.test(body), fn + ' 接受端也要擋（自動拒絕）');
  }
  assert.ok(/let rkRoomCode = \$state\(\(\(\) => \{ try \{ return \(typeof sessionStorage !== 'undefined' && sessionStorage\.getItem\(RK_ROOM_KEY\)\)/.test(PAGE_SRC), '重新整理後要認得積分賽房');
  for (const fn of ['handleProposeRestartButton', 'handleConcedeRestartButton', 'handleProposeReturnRoomButton']) {
    const i = PAGE_SRC.indexOf('function ' + fn + '()');
    const body = PAGE_SRC.slice(i, PAGE_SRC.indexOf('\n  }\n', i));
    assert.ok(/if \(rkRoomCode && roomCode === rkRoomCode\) \{ alert\('積分賽對局不能/.test(body), fn + ' 沒擋積分賽房');
  }
  // 手動開房與一般自動配對要清掉積分賽標記
  assert.equal((PAGE_SRC.match(/\} else rkRoomCode = '';/g) || []).length, 2);
  assert.ok(/rkRoomCode = '';[^\n]*\n\s*roomCode = await createRoom\(roomNameInput/.test(PAGE_SRC));
});

// ── 載入玩家端模組（esbuild，$lib/firebase 換成替身）──
async function loadRankedApi() {
  if (!RAPI_SRC) { const e = new Error('沒有 ranked-api.ts'); e.__rk = 1; throw e; }
  return bundle(RAPI, RAPI_SRC, {});
}
async function loadMatchApi() {
  const urls = [];
  globalThis.fetch = async (u) => { urls.push(String(u)); return { status: 200, ok: true, json: async () => ({ casualMatchApi: 1, state: 'idle' }) }; };
  const mod = await bundle(MAPI, MAPI_SRC, {});
  return { mod, urls };
}
async function bundle(rel, srcText, _x) {
  const dir = mkdtempSync(join(tmpdir(), 'v6693-'));
  try {
    writeFileSync(join(dir, 'fb.ts'), "export const auth = { currentUser: { isAnonymous: false, getIdToken: async () => 'tk' } };");
    writeFileSync(join(dir, 'm.ts'), srcText);
    writeFileSync(join(dir, 'types.ts'), 'export type DeckEntry = { cardId: string; count: number };');
    const out = join(dir, 'o.mjs');
    await build({ entryPoints: [join(dir, 'm.ts')], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
      define: { 'import.meta.env': JSON.stringify({ VITE_ORACLE_API_URL: 'https://api.test' }) },
      plugins: [{ name: 'stub', setup(b) {
        b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: join(dir, 'fb.ts') }));
        b.onResolve({ filter: /^\$lib\/decks\/types$/ }, () => ({ path: join(dir, 'types.ts') }));
      } }] });
    return await import(pathToFileURL(out).href + '?t=' + Math.random());
  } finally { /* 匯入後再刪 */ setTimeout(() => rmSync(dir, { recursive: true, force: true }), 0); }
}

// ═══════════════════════════════════════════════════════════════════════════
if (!HEAD_FAIL) {
  console.log('\n【D】突變（重跑預期那一條）');
  const ORIG = { SRC, PAGE_SRC, RAPI_SRC, MAPI_SRC };
  const set = (k, v) => { if (k === 'SRC') SRC = v; else if (k === 'PAGE_SRC') PAGE_SRC = v; else if (k === 'RAPI_SRC') RAPI_SRC = v; else MAPI_SRC = v; };
  const mutate = async (name, k, from, to, id, frag) => {
    await T('D ' + name + '（→' + id + '）', async () => {
      assert.equal(ORIG[k].split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      set(k, ORIG[k].replace(from, () => to));
      try { await mutantMustBreak(name, TESTS[id], frag); } finally { set(k, ORIG[k]); }
    });
  };
  await mutate('看不到也能排', 'SRC', "if (!_rkVisibleFor(cfg, me.email)) return _rqErr(res, 403, 'ranked-hidden'", "if (false) return _rqErr(res, 403, 'ranked-hidden'", 'Q1');
  await mutate('不看開放時段', 'SRC', "if (!win.open) return _rqErr(res, 403, 'ranked-closed'", "if (false) return _rqErr(res, 403, 'ranked-closed'", 'Q1');
  await mutate('不檢查禁賽', 'SRC', "if (p && p.banned === true) return", "if (false) return", 'Q1');
  await mutate('場數連沒打完的也算', 'SRC', "finalTurn: { $gte: 2 } };", "};", 'Q1');
  await mutate('不檢查一般對戰場數', 'SRC', "if (played < cfg.minCasualGames) return", "if (false) return", 'Q1');
  await mutate('索引不在也照數', 'SRC', "      if (!keys) return null;\n", "      if (!keys) return 0 + await db.collection('matchRecords').countDocuments({ 'p1.email': email, roomCode: { $type: 'string' }, finalTurn: { $gte: 2 } }, { hint: { 'p1.email': 1 } }) * 0 + 9;\n", 'Q1');
  await mutate('不擋一般配對中', 'SRC', "if (_cmQueue.has(me.uid) || _cmByUid.has(me.uid)) return", "if (false) return", 'Q1');
  await mutate('範圍不放寬', 'SRC', "return Math.min(cfg.matchRangeMax, cfg.matchRange + steps * cfg.matchRangeStep);", "return cfg.matchRange;", 'Q2', '放寬');
  await mutate('範圍沒有上限', 'SRC', "return Math.min(cfg.matchRangeMax, cfg.matchRange + steps * cfg.matchRangeStep);", "return cfg.matchRange + steps * cfg.matchRangeStep;", 'Q2', '400');
  await mutate('不挑最接近', 'SRC', "if (!pick || Math.abs(y.rating - x.rating) < Math.abs(pick.rating - x.rating)) pick = y;", "if (!pick) pick = y;", 'Q2', '最接近');
  await mutate('同 IP 照配', 'SRC', "if (cfg.blockSameIp && x.ip && x.ip !== 'unknown' && x.ip === y.ip) return false;", "", 'Q3', '同 IP');
  await mutate('不驗房間', 'SRC', "if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { m.phase = 'create';", "if (!_room) { m.phase = 'create';", 'Q5');
  await mutate('IP 寫進 DB', 'SRC', "a: { email: m.a.email, rating: m.a.rating }, b:", "a: { email: m.a.email, rating: m.a.rating, ip: m.a.ip }, b:", 'Q4', 'IP');
  await mutate('舊配對不擋', 'SRC', "if (!s.settled) return _rqErr(res, 409, 'ranked-busy'", "if (false) return _rqErr(res, 409, 'ranked-busy'", 'Q6');
  await mutate('房間結束不補算', 'SRC', "if (!j.error) { await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: 'auto' }, cfg, now); return { settled: true }; }", "", 'Q6', '補算');
  await mutate('平手卡住', 'SRC', "if (room && room.status === 'ended') {\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'unverifiable'", "if (false) {\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'unverifiable'", 'Q7');
  await mutate('預設顯示對手分數', 'SRC', "if (cfg && cfg.showOppRating) oppInfo.opponentRating", "if (cfg) oppInfo.opponentRating", 'Q8', '分數');
  await mutate('時段結束不移出', 'SRC', "if (e && !_rqByUid.has(me.uid) && !_rkWindowState(cfg, now).open) _rqDropUser", "if (false) _rqDropUser", 'Q9');
  await mutate('入口判定放寬', 'RAPI_SRC', "return new URLSearchParams(search).get('ranked') === '1';", "return /ranked/.test(search);", 'Z3');
  await mutate('狀態請求不受閘', 'PAGE_SRC', "if (!rkEntry || rkStatusLoaded || !firebaseUser || isAnonymous) return;", "if (rkStatusLoaded || !firebaseUser || isAnonymous) return;", 'Z3', 'rkEntry');
  await mutate('poll 漏帶種類', 'PAGE_SRC', "const r = await casualMatchPoll(cmKind);", "const r = await casualMatchPoll();", 'Z4', '沒帶 cmKind');
  await mutate('積分賽打到一般配對路徑', 'MAPI_SRC', "res = await fetch(base + MATCH_PATH[kind] + path, {", "res = await fetch(base + '/api/casual-match/' + path, {", 'Z4');
  await mutate('玩家排隊時建 matchRecords 索引', 'SRC', "      if (!keys) return null;\n", "      if (!keys) { db.collection('matchRecords').createIndex({ 'p1.email': 1 }); return null; }\n", 'Q1', '離峰');
  await mutate('建立中的索引也算', 'SRC', "&& !x.hidden && !x.buildUUID);", "&& !x.hidden);", 'Q1', '建立中');
  await mutate('不帶 hint', 'SRC', "{ limit: need, maxTimeMS: 3000, hint: keys.p1 }", "{ limit: need, maxTimeMS: 3000 }", 'Q1');
  await mutate('作廢後回報找不到', 'SRC', "status: { $in: ['playing', 'done', 'void'] } }", "status: { $in: ['playing', 'done'] } }", 'Q7', '晚到');
  await mutate('結果不帶局 id', 'SRC', "return { gameId: m.gameId || null, scored:", "return { scored:", 'Q4', '局 id');
  await mutate('索引端點不驗管理員', 'SRC', "        if (!(await _rkAdmin(req, res))) return;\n        if (_rqIdxBuilding)", "        if (_rqIdxBuilding)", 'Q10');
  await mutate('本機位址當真 IP', 'SRC', "if (!ip || /^(127\\.|::1$|::ffff:127\\.|localhost$)/.test(ip)) return 'unknown';", "if (!ip) return 'unknown';", 'Q11');
  await mutate('重複回報不擋', 'SRC', "        m.phase = 'verifying';\n        try {", "        try {", 'Q12');
  await mutate('取消後照寫', 'SRC', "if (m.phase !== 'verifying') return res.status(409)", "if (false) return res.status(409)", 'Q12');
  await mutate('同房每局都回報', 'PAGE_SRC', "    if (rkReportedFor === rkRoomCode) return;\n    rkReportedFor = rkRoomCode;", "    if (rkReportedFor === rkRoomCode + g.id) return;\n    rkReportedFor = rkRoomCode + g.id;", 'C3', '房號');
  await mutate('積分賽房仍有再來一局', 'PAGE_SRC', "{#if !(rkRoomCode && roomCode === rkRoomCode)}<!-- ⭐v6.693", "{#if true}<!-- ⭐v6.693", 'C3', '再來一局');
  await mutate('寫入途中取消仍寫成進行中', 'SRC', "        if (m.phase !== 'verifying') {\n          // 寫入期間被取消", "        if (false) {\n          // 寫入期間被取消", 'Q12', '寫入途中');
  await mutate('驗證期間加入會脫離配對', 'SRC', "_m.phase === 'create' || _m.phase === 'verifying')) return res.json", "_m.phase === 'create')) return res.json", 'Q12', '驗證期間');
  await mutate('hint 失敗變 500', 'SRC', "        _rqCasualIdx.at = 0;\n        return null;\n      }", "        throw e;\n      }", 'Q1', 'hint 失敗');
  await mutate('作廢原因一律開局前', 'SRC', ": p.voidReason === 'never-started' ? 'not-started' : 'abandoned';", ": 'not-started';", 'Q7', '開局前');
  await mutate('接受重開不擋', 'PAGE_SRC', "    if (rkRoomCode && roomCode === rkRoomCode) { respondRestart(roomCode, false)", "    if (false) { respondRestart(roomCode, false)", 'C3', '接受端');
  await mutate('結算文字錯號', 'RAPI_SRC', "${d >= 0 ? '+' : ''}${d}", "${d}", 'C1');
}

console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : ''}${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
