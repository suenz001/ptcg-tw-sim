#!/usr/bin/env node
// v6.744 守衛：Sol 6.2 獨立審查 v6.743 的 8 項 P2、2 項 P3（站長 2026-12-22 交辦一次修完）
//   A 伺服器實跑（真 handler）：
//     A1 排行榜失敗退避：冷快取＋DB 故障、名片查詢失敗（有舊榜／沒舊榜）都納入 10 秒退避（P2-1）
//     A2 最近 20 場：同一人同時 8 個冷請求合併成一次；建索引失敗 30 秒內不重試（P2-2）
//     A3 設定變更：關掉「顯示對手階級」立刻生效；查詢期間改設定，舊結果不寫進快取、不蓋掉新結果（P2-3，排行榜同理）
//     A4 換季外框重驗：分批、可續跑、租約、CAS 衝突重讀重試、做完才標記完成（P2-4）
//     A5 排行榜候選：高分保留中玩家很多時沿分數往下補足；同分接續不漏不重；讀取量有上界（P2-5）
//     A6 最近 20 場：大量「沒開打就作廢」的配對不再擠掉有效紀錄（P2-6）
//   B HEAD-FAIL：A 組每一條在 v6.743（BASE）都要翻紅
//   C 突變（反安慰劑）
//   D 手機排行榜版面（Playwright，元件真樣式）：24 字暱稱、長階級名在 320／360／390 不把頁面撐寬；BASE 樣式會（P2-8）
//   E 前端：外框儲存用送出當下的快照（P2-7，純函式實跑）；連線失敗與未開放分開顯示（P3）
//   ⭐複審（Opus）追加：定級中的人不吃讀取額度、季末結算不設上限、依 email 去重、3 批以上全同分、批間延遲、
//     卸不下的只補做那幾筆、賽季讀取失敗回 503、最近 20 場失敗退避、手機暱稱可讀寬度
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOW, CFG_OPEN, SEASON, P } from './lib/ranked-harness-v6698.mjs';
import { load, ME, ADMIN, noEmail } from './lib/ranked-player-harness-v6743.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '9ef9d855f4d81310b04ffc16c4dfc05624f1110c';   // v6.743
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const SRC = rd('oracle-admin/server_admin_patch.js');
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ✅ ' + name); pass++; }
  catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 300)); fail++; }
}
const tick = () => new Promise((r) => setImmediate(r));
// 等背景工作：依實際時間等（外框重驗批間會停 200ms），最多 ms 毫秒
async function waitFor(pred, ms = 6000) { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (pred()) return true; await new Promise((r) => setTimeout(r, 2)); } return pred(); }
const clock = () => { const c = { now: NOW }; c.Date = class extends Date { static now() { return c.now; } }; return c; };
const count = (L, name) => L.calls.filter((c) => c === name).length;
const S_DONE = { ...SEASON, framesRvDone: true };   // 外框已重驗過（排行榜測試不受背景工作干擾）

// ── 種子 ──
function seedBoard(extra = {}) {
  const players = [];
  for (let n = 1; n <= 12; n++) players.push(P(n, 1500 + n * 20, { games: 10 }));
  players[2].games = 2;   // p3 定級中（定級 5 場）
  return { rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, leaderboardSize: 10 } }], rankedSeasons: [S_DONE], rankedPlayers: players,
    playerProfiles: [{ _id: 'p12@x.com', nick: '十二號', profileKey: 'pk12' }], ...extra };
}
/** p1 本季 25 場（一半 a、一半 b）；opts.voids：再加幾筆「比 25 場都新、沒開打就作廢」的配對。 */
function seedHist({ voids = 0 } = {}) {
  const pairs = [], matches = [];
  for (let i = 0; i < 25; i++) {
    const asA = i % 2 === 0, opp = 'p' + (2 + (i % 3)) + '@x.com', id = 'pr' + i, side = asA ? 0 : 1;
    pairs.push({ _id: id, seasonId: 's1', status: 'done', createdAt: NOW - (100 - i) * 60000,
      a: { email: asA ? 'p1@x.com' : opp, nick: asA ? '我' : '對手' + i }, b: { email: asA ? opp : 'p1@x.com', nick: asA ? '對手' + i : '我' } });
    matches.push({ _id: id, seasonId: 's1', a: asA ? 'p1@x.com' : opp, b: asA ? opp : 'p1@x.com', winner: side, scored: true, status: 'scored', voided: false,
      createdAt: NOW - (100 - i) * 60000, before: [{ rating: 1500, tier: 1 }, { rating: 1600, tier: 2 }], after: [{ rating: 1510, tier: 1 }, { rating: 1590, tier: 2 }] });
  }
  for (let k = 0; k < voids; k++) {
    pairs.push({ _id: 'pv' + k, seasonId: 's1', status: 'void', voidReason: 'cancelled', createdAt: NOW - k * 1000,
      a: { email: k % 2 ? 'p2@x.com' : 'p1@x.com' }, b: { email: k % 2 ? 'p1@x.com' : 'p2@x.com' } });
  }
  return { rankedConfig: [CFG_OPEN], rankedSeasons: [S_DONE], rankedPairings: pairs, rankedMatches: matches };
}

// ── 每一條檢查都寫成「拿一份原始碼實跑」，A 組跑本版、B 組跑 BASE、C 組跑突變體 ──
const CHK = {};
CHK.lbColdBackoff = async (S) => {
  const c = clock();
  const L = load(S, seedBoard(), { Date: c.Date, fault: async (name, op) => { if (name === 'rankedPlayers' && op === 'find') throw new Error('db down'); } });
  for (let i = 0; i < 4; i++) { const r = await L.call(ME, 'GET', '/api/ranked/leaderboard'); assert.ok(r.code >= 500, '要回失敗：' + r.code); c.now += 1000; }
  assert.equal(count(L, 'rankedPlayers.find'), 1, '冷快取失敗後 10 秒內只能查 1 次：' + count(L, 'rankedPlayers.find'));
  c.now += 8000; await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(count(L, 'rankedPlayers.find'), 2, '10 秒後才再試');
};
CHK.lbProfileBackoff = async (S) => {
  const c = clock();
  let boom = false;
  const L = load(S, seedBoard(), { Date: c.Date, fault: async (name, op, f) => { if (boom && name === 'playerProfiles' && op === 'find' && f && f._id && f._id.$in) throw new Error('db down'); } });
  assert.equal((await L.call(ME, 'GET', '/api/ranked/leaderboard')).code, 200);
  boom = true; c.now += 61000;
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.code, 200, '有舊榜 ⇒ 名片查詢失敗也要回舊榜：' + r.code); assert.equal(r.body.rows.length, 10);
  const n = count(L, 'rankedPlayers.find');
  for (let i = 0; i < 3; i++) { c.now += 2000; assert.equal((await L.call(ME, 'GET', '/api/ranked/leaderboard')).code, 200); }
  assert.equal(count(L, 'rankedPlayers.find'), n, '名片查詢失敗後 10 秒內不再重建');
  // 沒有舊榜：名片查詢失敗 ⇒ 回失敗，而且 10 秒內不再重建
  const c2 = clock();
  const L2 = load(S, seedBoard(), { Date: c2.Date, fault: async (name, op, f) => { if (name === 'playerProfiles' && op === 'find' && f && f._id && f._id.$in) throw new Error('db down'); } });
  for (let i = 0; i < 3; i++) { assert.ok((await L2.call(ME, 'GET', '/api/ranked/leaderboard')).code >= 500); c2.now += 2000; }
  assert.equal(count(L2, 'rankedPlayers.find'), 1, '冷快取＋名片失敗也要退避');
};
CHK.histInflight = async (S) => {
  const L = load(S, seedHist(), { fault: async (name, op) => { if (name === 'rankedMatches' && op === 'find') await new Promise((r) => setTimeout(r, 15)); } });
  const rs = await Promise.all(Array.from({ length: 8 }, () => L.call(ME, 'GET', '/api/ranked/history')));
  for (const r of rs) { assert.equal(r.code, 200); assert.equal(r.body.rows.length, 20); noEmail(r.body); }
  const finds = L.calls.filter((x) => x.endsWith('.find') && !x.startsWith('rankedConfig') && !x.startsWith('rankedSeasons')).length;
  assert.ok(finds <= 4, '8 個同時的冷請求只能查一輪（≤4 發），實際 ' + finds + '：' + L.calls.filter((x) => x.endsWith('.find')).join(','));
};
CHK.histIdxBackoff = async (S) => {
  const c = clock();
  let tries = 0;
  const wrapDb = (db) => ({ collection: (name) => {
    const col = db.collection(name);
    return { ...col, find: col.find, createIndex: (k, o) => {
      if (k && 'seasonId' in k && 'createdAt' in k) { tries++; return Promise.reject(new Error('index down')); }
      return col.createIndex(k, o);
    } };
  } });
  const L = load(S, seedHist(), { Date: c.Date, wrapDb });
  for (let i = 0; i < 5; i++) { assert.equal((await L.call(ME, 'GET', '/api/ranked/history')).code, 503); c.now += 5000; }
  assert.equal(tries, 2, '建索引失敗後 30 秒內不重試（一輪 2 個）：' + tries);
  c.now += 10000; await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(tries, 4, '30 秒後才再試一輪');
};
CHK.histCfgChange = async (S) => {
  const c = clock();
  const L = load(S, seedHist(), { Date: c.Date });
  const r1 = await L.call(ME, 'GET', '/api/ranked/history');
  assert.ok(r1.body.rows.some((x) => x.oppTier != null), '前置：本來有對手階級');
  const cp = await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { showOppTier: false } } });
  assert.equal(cp.code, 200, JSON.stringify(cp.body));
  c.now += 1000;
  const r2 = await L.call(ME, 'GET', '/api/ranked/history');
  assert.ok(r2.body.rows.every((x) => x.oppTier === null), '關掉顯示對手階級要立刻生效（不可等 15 秒快取）');
};
CHK.histRace = async (S) => {
  const c = clock();
  let gate = null, entered = null;
  const L = load(S, seedHist(), { Date: c.Date, fault: async (name, op) => {
    if (gate && name === 'rankedMatches' && op === 'find') { const g = gate; gate = null; entered(); await g; }
  } });
  let release;
  gate = new Promise((r) => { release = r; });
  const enteredP = new Promise((r) => { entered = r; });
  const A = L.call(ME, 'GET', '/api/ranked/history');   // 舊設定（顯示對手階級）查到一半
  await enteredP;
  assert.equal((await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { showOppTier: false } } })).code, 200);
  const B = await L.call(ME, 'GET', '/api/ranked/history');   // 新設定
  assert.ok(B.body.rows.every((x) => x.oppTier === null), '新設定的請求不可拿到舊結果');
  release(); await A;
  const n = count(L, 'rankedMatches.find');
  c.now += 1000;
  const C = await L.call(ME, 'GET', '/api/ranked/history');
  assert.ok(C.body.rows.every((x) => x.oppTier === null), '舊設定的結果不可寫進快取');
  assert.equal(count(L, 'rankedMatches.find'), n, '舊設定的結果不可蓋掉新設定的快取（C 要命中 B 的快取）');
};
CHK.lbRace = async (S) => {
  let gate = null, entered = null;
  const L = load(S, seedBoard(), { fault: async (name, op) => {
    if (gate && name === 'rankedSeasons' && (op === 'find' || op === 'findOne')) { const g = gate; gate = null; entered(); await g; }
  } });
  let release;
  gate = new Promise((r) => { release = r; });
  const enteredP = new Promise((r) => { entered = r; });
  const A = L.call(ME, 'GET', '/api/ranked/leaderboard');   // 舊設定（定級 5 場）讀到一半
  await enteredP;
  assert.equal((await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { placementGames: 2, boardMinGames: 1 /* v6.760 */ } } })).code, 200);
  release(); await A;
  const B = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.ok(B.body.rows.some((x) => x.rating === 1560), '定級改 2 場後 p3 要上榜（不可沿用舊設定算的榜）');
};
// ── 外框重驗 ──
const FRAMES_N = 1200;
const em = (i) => 'q' + String(i).padStart(4, '0') + '@x.com';
function seedFrames(season = SEASON) {
  const profs = [], players = [];
  for (let i = 0; i < FRAMES_N; i++) {
    if (i % 10 === 0) { profs.push({ _id: em(i), rankedFrame: 'frost_glacier', avatarFrame: 'frost_glacier', adminFrame: null });
      players.push({ _id: 's1__' + em(i), seasonId: 's1', email: em(i), rating: 1600, games: 2, peakTier: 1 }); }
    else if (i % 3 === 0) profs.push({ _id: em(i), rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null });
    else profs.push({ _id: em(i), nick: 'n' + i });
  }
  return { rankedConfig: [CFG_OPEN], rankedSeasons: [season], rankedPlayers: players, playerProfiles: profs };
}
const locked = (L) => L.data.playerProfiles.filter((d) => d.rankedFrame === 'moon_eclipse').length;
const isScan = (f) => !(f && f._id && f._id.$in) && !(f && typeof f._id === 'string');
CHK.frvAll = async (S) => {
  const scans = [];
  const L = load(S, seedFrames(), { fault: async (name, op, f) => { if (name === 'playerProfiles' && op === 'find' && isScan(f)) scans.push(f); } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true), '要做完並標記完成');
  assert.equal(locked(L), 0, '沒解鎖的全部卸下');
  assert.equal(L.data.playerProfiles.filter((d) => d.rankedFrame === 'frost_glacier').length, 120, '已解鎖的保留');
  assert.equal(scans.length, 3, '1200 筆分 3 批讀：' + scans.length);
  assert.ok(scans.every((f, i) => (i === 0 ? Object.keys(f).length === 0 : typeof f._id.$gt === 'string')), '依主鍵往後讀');
};
CHK.frvResume = async (S) => {
  const c = clock();
  let failOnce = true;
  const after = [];
  const L = load(S, seedFrames(), { Date: c.Date, fault: async (name, op, f) => {
    if (name !== 'playerProfiles' || op !== 'find' || !isScan(f)) return;
    if (failOnce && f._id && f._id.$gt) { failOnce = false; throw new Error('crash'); }
    if (!failOnce) after.push(f);
  } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  await waitFor(() => !failOnce && L.data.rankedSeasons[0].framesRvCursor);
  for (let i = 0; i < 50; i++) await tick();
  const s = L.data.rankedSeasons[0];
  assert.notEqual(s.framesRvDone, true, '中途失敗不可標記完成');
  assert.equal(s.framesRvCursor, em(499), '要記下做到哪裡：' + s.framesRvCursor);
  after.length = 0;
  c.now += 6 * 60 * 1000;
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true), '要接手做完');
  assert.equal(after[0] && after[0]._id && after[0]._id.$gt, em(499), '接手要從斷點續做（不是從頭）');
  assert.equal(locked(L), 0);
};
CHK.frvLease = async (S) => {
  const c = clock();
  let scans = 0;
  const L = load(S, seedFrames({ ...SEASON, framesRvLease: NOW + 60000, framesRvToken: 'other' }), { Date: c.Date,
    fault: async (name, op, f) => { if (name === 'playerProfiles' && op === 'find' && isScan(f)) scans++; } });
  const before = locked(L);
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  await new Promise((r) => setTimeout(r, 1500));
  assert.equal(scans, 0, '別的行程正在做（租約中）⇒ 一批都不可以讀');
  assert.equal(locked(L), before, '別的行程正在做 ⇒ 一筆都不可以卸');
  c.now += 6 * 60 * 1000;
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true), '租約過期後要接手');
  assert.equal(locked(L), 0);
};
CHK.frvCasFail = async (S) => {
  const c = clock();
  let hold = true, k = 0;
  const target = em(3);
  const scans = [];
  const L = load(S, seedFrames(), { Date: c.Date, fault: async (name, op, f, phase) => {
    if (hold && name === 'playerProfiles' && op === 'updateOne' && phase === 'before' && f && f._id === target) {
      const d = L.data.playerProfiles.find((x) => x._id === target); d.avatarFrame = 'tmp_' + (k++);   // 每次都在寫入前被別人改掉
    }
    if (!hold && name === 'playerProfiles' && op === 'find' && isScan(f)) scans.push(f);
  } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  await waitFor(() => L.data.rankedSeasons[0].framesRvLease === 0);
  for (let i = 0; i < 50; i++) await tick();
  const s1 = L.data.rankedSeasons[0];
  assert.notEqual(s1.framesRvDone, true, '有卸不下的 ⇒ 不可標記完成');
  assert.equal(k, 3, '要重讀重試 3 次：' + k);
  assert.deepEqual(s1.framesRvRetry, [target], '卸不下的要記下來下一輪補做');
  assert.equal(s1.framesRvCursor, em(FRAMES_N - 1), '斷點照樣往前（不整輪重掃）：' + s1.framesRvCursor);
  assert.equal(L.data.playerProfiles.find((x) => x._id === target).rankedFrame, 'moon_eclipse');
  hold = false; c.now += 6 * 60 * 1000;
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true), '下一輪要補做完');
  assert.equal(L.data.playerProfiles.find((x) => x._id === target).rankedFrame, null);
  assert.equal(scans.length, 1, '下一輪只從斷點往後讀一次（不從頭掃 3 批）：' + scans.length);
  assert.deepEqual(L.data.rankedSeasons[0].framesRvRetry, []);
};
CHK.frvPause = async (S) => {
  const at = [];
  const L = load(S, seedFrames(), { fault: async (name, op, f) => { if (name === 'playerProfiles' && op === 'find' && isScan(f)) at.push(performance.now()); } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true));
  assert.ok(at.length >= 3, '前置：要分批');
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 150, '批與批之間要停一下（≥150ms）：' + Math.round(at[i] - at[i - 1]));
};
CHK.frvCasOnce = async (S) => {
  let once = true;
  const target = em(3);
  const L = load(S, seedFrames(), { fault: async (name, op, f, phase) => {
    if (once && name === 'playerProfiles' && op === 'updateOne' && phase === 'before' && f && f._id === target) {
      once = false; L.data.playerProfiles.find((x) => x._id === target).avatarFrame = 'admin_gold'; L.data.playerProfiles.find((x) => x._id === target).adminFrame = 'admin_gold';
    }
  } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true));
  const d = L.data.playerProfiles.find((x) => x._id === target);
  assert.equal(d.rankedFrame, null, '條件寫入撞到一次 ⇒ 重讀後要卸下'); assert.equal(d.avatarFrame, 'admin_gold', '管理員剛發的外框要保留');
};
CHK.frvNotEarly = async (S) => {
  let gate = null, entered = null;
  const L = load(S, seedFrames(), { fault: async (name, op, f) => {
    if (gate && name === 'playerProfiles' && op === 'find' && f && f._id && f._id.$gt) { const g = gate; gate = null; entered(); await g; }
  } });
  let release;
  gate = new Promise((r) => { release = r; });
  const enteredP = new Promise((r) => { entered = r; });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  await Promise.race([enteredP, (async () => { for (let i = 0; i < 3000; i++) await tick(); })()]);
  assert.notEqual(L.data.rankedSeasons[0].framesRvDone, true, '還在做（第 2 批）就不可標記完成');
  assert.notEqual(L.data.rankedSeasons[0].framesRevalidated, true, '還在做就不可標記完成（舊欄位）');
  release();
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true));
};
// ── 排行榜候選 ──
CHK.standHolds = async (S) => {
  const players = [];
  for (let i = 0; i < 110; i++) players.push(P(100 + i, 2000 + i, { games: 10, holds: ['m'] }));
  for (let i = 0; i < 10; i++) players.push(P(300 + i, 1500 + i, { games: 10 }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.body.rows.length, 10, '保留中的高分玩家很多時也要補足 10 名：' + r.body.rows.length);
  assert.deepEqual(r.body.rows.map((x) => x.rating), [1509, 1508, 1507, 1506, 1505, 1504, 1503, 1502, 1501, 1500]);
};
CHK.standTies = async (S) => {
  const players = [];
  for (let i = 0; i < 150; i++) players.push(P(100 + i, 1800, { games: 10, holds: i < 110 ? ['m'] : undefined }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const r = await L.call({ uid: 'u200', email: 'p200@x.com' }, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.body.rows.length, 10, '同分跨批也要補足');
  const L2 = load(S, { ...seedBoard(), rankedPlayers: players });
  const st = await L2.call({ uid: 'u200', email: 'p200@x.com' }, 'GET', '/api/ranked/leaderboard');
  assert.equal(new Set(st.body.rows.map((x) => x.rank)).size, 10);
  assert.ok(L2.calls.filter((c) => c === 'rankedPlayers.find').length >= 2, '前置：要跨批');
};
CHK.standBudget = async (S) => {
  const players = [];
  for (let i = 0; i < 3000; i++) players.push(P(1000 + i, 2000 + i, { games: 10, holds: ['m'] }));
  for (let i = 0; i < 10; i++) players.push(P(9000 + i, 1500 + i, { games: 10 }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.code, 200);
  const n = count(L, 'rankedPlayers.find') - (S.includes('// >>> v226-ranked-percentile') ? 1 : 0);   // v6.755：PR 統計那一次不算
  assert.ok(n >= 2 && n <= 10, '讀取次數要有上界（≤10 批）：' + n);
};
CHK.standPlacement = async (S) => {
  const players = [];
  for (let i = 0; i < 2500; i++) players.push(P(1000 + i, 2000 + i, { games: 2 }));   // 定級中（定級 5 場）、分數都比較高
  for (let i = 0; i < 10; i++) players.push(P(9000 + i, 1500 + i, { games: 10 }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.body.rows.length, 10, '定級中的人很多時也不可把名單截短：' + r.body.rows.length);
  assert.deepEqual(r.body.rows.map((x) => x.rating), [1509, 1508, 1507, 1506, 1505, 1504, 1503, 1502, 1501, 1500]);
};
CHK.standSettleAll = async (S) => {
  const players = [];
  for (let i = 0; i < 3000; i++) players.push(P(1000 + i, 2000 + i, { games: 10, holds: ['m'] }));
  for (let i = 0; i < 10; i++) players.push(P(9000 + i, 1500 + i, { games: 10 }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const cfg = await L.api._rkGetConfig();
  const t0 = performance.now();
  const rows = await L.api._rkStandingsRows(cfg, 's1', 10, Infinity, 50);
  const ms = performance.now() - t0, batches = count(L, 'rankedPlayers.find');
  assert.equal(rows.length, 10, '季末結算（不設批數上限）要補足：' + rows.length);
  assert.ok(batches > 10 && ms >= (batches - 1) * 45, '季末結算每批之間要停 pauseMs：' + batches + ' 批、' + Math.round(ms) + 'ms');
  assert.ok(S.includes('const standings = (await _rkStandingsRows(cfg, s._id, size, Infinity, 50, Math.min(nowMs, Number(s.endAt) || nowMs)))'), '季末結算要用不設上限的那一種');
};
CHK.standDedupe = async (S) => {
  const players = [];
  for (let i = 0; i < 105; i++) players.push(P(100 + i, 2000 + i, { games: 10, holds: ['m'] }));
  for (let i = 0; i < 5; i++) players.push(P(300 + i, 1990 + i, { games: 10 }));
  for (let i = 0; i < 50; i++) players.push(P(400 + i, 1500 + i, { games: 10 }));
  let once = true, L;
  L = load(S, { ...seedBoard(), rankedPlayers: players }, { fault: async (name, op) => {
    if (once && name === 'rankedPlayers' && op === 'find') { once = false; L.data.rankedPlayers.find((p) => p.email === 'p304@x.com').rating = 1989; }   // 讀完第一批後剛好掉分
  } });
  const cfg = await L.api._rkGetConfig();
  const rows = await L.api._rkStandingsRows(cfg, 's1', 10);
  const ems = rows.map((x) => x.email);
  assert.equal(new Set(ems).size, ems.length, '分批之間有人掉分 ⇒ 不可重複列出：' + ems.join(','));
  assert.equal(rows.length, 10);
};
CHK.standTies3 = async (S) => {
  const players = [];
  for (let i = 0; i < 400; i++) players.push(P(1000 + i, 1800, { games: 10, holds: i < 300 ? ['m'] : undefined }));
  const L = load(S, { ...seedBoard(), rankedPlayers: players });
  const cfg = await L.api._rkGetConfig();
  const rows = await L.api._rkStandingsRows(cfg, 's1', 10);
  assert.equal(rows.length, 10, '3 批以上全同分也要接續補足：' + rows.length);
  assert.equal(new Set(rows.map((x) => x.email)).size, 10);
  assert.ok(rows.every((x) => Number(x.email.slice(1, 5)) >= 1300), '只能是合法的那 100 位');
};
CHK.seasonFail = async (S) => {
  const c = clock();
  const L = load(S, seedHist(), { Date: c.Date, fault: async (name, op) => { if (name === 'rankedSeasons' && (op === 'find' || op === 'findOne')) throw new Error('db down'); } });
  const r1 = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r1.code, 503, '賽季讀不到要回 503，不可說「沒有賽季」：' + r1.code + ' ' + JSON.stringify(r1.body));
  const n = L.calls.filter((x) => x.startsWith('rankedSeasons.')).length;
  c.now += 3000;
  const r2 = await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(r2.code, 503, '最近 20 場也一樣');
  assert.equal(L.calls.filter((x) => x.startsWith('rankedSeasons.')).length, n, '10 秒內不再重讀賽季');
};
CHK.histFailBackoff = async (S) => {
  const c = clock();
  const bad = (f) => f && (f.a === 'p1@x.com' || f.b === 'p1@x.com');
  const L = load(S, seedHist(), { Date: c.Date, fault: async (name, op, f) => { if (name === 'rankedMatches' && op === 'find' && bad(f)) throw new Error('db down'); } });
  for (let i = 0; i < 4; i++) { assert.ok((await L.call(ME, 'GET', '/api/ranked/history')).code >= 500); c.now += 2000; }
  const mine = () => L.calls.filter((x) => x === 'rankedMatches.find').length;
  assert.ok(mine() <= 2, '查詢失敗後 10 秒內不再查：' + mine());
  const r2 = await L.call({ uid: 'u2', email: 'p2@x.com' }, 'GET', '/api/ranked/history');
  assert.equal(r2.code, 200, '別人的失敗不可牽連到另一位玩家（每人分開退避）：' + r2.code);
};
CHK.frvOverflow = async (S) => {
  const c = clock();
  let hold = true, crash = true, scansAfter = 0;
  const L = load(S, seedFrames(), { Date: c.Date, fault: async (name, op, f, phase) => {
    if (name !== 'playerProfiles') return;
    if (hold && op === 'updateOne' && phase === 'before' && f && typeof f._id === 'string') {
      const d = L.data.playerProfiles.find((x) => x._id === f._id); if (d && d.rankedFrame === 'moon_eclipse') d.avatarFrame = 'tmp_' + Math.random();
    }
    if (op === 'find' && isScan(f) && f._id && f._id.$gt === em(999) && crash) { crash = false; throw new Error('crash'); }   // 第 3 批之前當機
    if (!hold && op === 'find' && isScan(f)) scansAfter++;
  } });
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => !crash), '前置：要讀到第 3 批');
  for (let i = 0; i < 50; i++) await tick();
  const s1 = L.data.rankedSeasons[0];
  assert.equal(s1.framesRvCursor, null, '待補名單裝不下（overflow）⇒ 斷點要歸零（當機後接手的那一輪要從頭掃）：' + s1.framesRvCursor);
  assert.notEqual(s1.framesRvDone, true);
  hold = false; c.now += 6 * 60 * 1000;
  await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.ok(await waitFor(() => L.data.rankedSeasons[0].framesRvDone === true), '下一輪要做完');
  assert.equal(locked(L), 0, '全部卸下');
  assert.equal(scansAfter, 3, '從頭掃 3 批：' + scansAfter);
};
CHK.frameSeasonFail = async (S) => {
  const L = load(S, { rankedConfig: [CFG_OPEN], rankedSeasons: [S_DONE], rankedPlayers: [P(1, 1600, { peakTier: 1 })],
    playerProfiles: [{ _id: 'p1@x.com', nick: '一號' }] }, { fault: async (name, op) => { if (name === 'rankedSeasons' && (op === 'find' || op === 'findOne')) throw new Error('db down'); } });
  const r = await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'frost_glacier' } });
  assert.equal(r.code, 503, '賽季讀不到 ⇒ 503（不可說「還沒解鎖」）：' + r.code + ' ' + JSON.stringify(r.body));
  assert.equal(L.data.playerProfiles[0].rankedFrame, undefined, '名片不可被改');
};
CHK.statusSeasonError = async (S) => {
  const L = load(S, { rankedConfig: [CFG_OPEN], rankedSeasons: [S_DONE] }, { fault: async (name, op) => { if (name === 'rankedSeasons' && (op === 'find' || op === 'findOne')) throw new Error('db down'); } });
  const r = await L.call(ME, 'GET', '/api/ranked/status');
  assert.equal(r.code, 200, '大廳讀狀態的行為不變'); assert.equal(r.body.seasonError, true, '要分得出「讀不到賽季」');
  const r2 = await load(S, { rankedConfig: [CFG_OPEN], rankedSeasons: [S_DONE] }).call(ME, 'GET', '/api/ranked/status');
  assert.equal(r2.body.seasonError, undefined, '正常時不帶這個欄位');
};
CHK.standSettle = async (S) => {
  // 季末結算與排行榜走同一支（補足的邏輯一起生效）
  assert.ok(S.includes('const standings = (await _rkStandingsRows(cfg, s._id, size, Infinity, 50, Math.min(nowMs, Number(s.endAt) || nowMs))).map(({ nick, ...row }) => row);'));
  assert.equal(S.split('async function _rkStandingsRows(').length - 1, 1);
};
CHK.histVoids = async (S) => {
  const L = load(S, seedHist({ voids: 40 }));
  const r = await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(r.code, 200);
  assert.equal(r.body.rows.length, 20, '40 筆沒開打就作廢的配對不可擠掉有效紀錄：' + r.body.rows.length);
  assert.equal(r.body.rows[0].at, NOW - 76 * 60000);
  assert.equal(r.body.rows[0].oppNick, '對手24', '暱稱仍從配對補上');
};

console.log('A 伺服器（server v2.16）');
const NAMES = {
  lbColdBackoff: 'A1a 排行榜：冷快取＋DB 故障，10 秒內只查 1 次，之後才再試',
  lbProfileBackoff: 'A1b 排行榜：名片查詢失敗也納入退避（有舊榜回舊榜、沒有回失敗）',
  histInflight: 'A2a 最近 20 場：同一人同時 8 個冷請求只查一輪',
  histIdxBackoff: 'A2b 最近 20 場：建索引失敗 30 秒內不重試',
  histCfgChange: 'A3a 關掉「顯示對手階級」立刻生效（不等 15 秒快取）',
  histRace: 'A3b 最近 20 場：查詢期間改設定，舊結果不寫進快取、不蓋掉新結果',
  lbRace: 'A3c 排行榜：讀取期間改設定，不可把舊設定算的榜存成新設定',
  frvAll: 'A4a 換季外框重驗：每批 500 筆依主鍵往後讀，沒解鎖的全部卸下，做完才標記完成',
  frvResume: 'A4b 換季外框重驗：中途失敗不標記完成、記下斷點，之後從斷點接手做完',
  frvLease: 'A4c 換季外框重驗：別人正在做（租約中）不同時做，租約過期才接手',
  frvCasFail: 'A4d 換季外框重驗：條件寫入一直被擋 ⇒ 重試 3 次後記到待補名單、不標記完成；下一輪只補這幾筆（不整輪重掃）',
  frvCasOnce: 'A4e 換季外框重驗：條件寫入撞到一次 ⇒ 重讀後卸下，管理員外框保留',
  frvNotEarly: 'A4f 換季外框重驗：還在做就不標記完成',
  standHolds: 'A5a 排行榜：110 位高分保留中＋10 位合法 ⇒ 前 10 名補足',
  standTies: 'A5b 排行榜：同分跨批接續，不漏不重',
  standBudget: 'A5c 排行榜：讀取量有上界（最多 10 批）',
  standSettle: 'A5d 季末結算與排行榜同一支排名函式',
  standPlacement: 'A5e 排行榜：2500 位高分定級中＋10 位合法 ⇒ 前 10 名補足（定級門檻留在查詢裡）',
  standSettleAll: 'A5f 季末結算：不設批數上限，一路補足',
  standDedupe: 'A5g 排行榜：分批之間有人掉分 ⇒ 依 email 去重',
  standTies3: 'A5h 排行榜：3 批以上全同分也接續補足、不重複',
  seasonFail: 'A7a 賽季讀不到 ⇒ 排行榜與最近 20 場回 503（不說沒有賽季），10 秒內不再重讀',
  histFailBackoff: 'A7b 最近 20 場：查詢失敗 10 秒內不再查（每人分開，不牽連別人）',
  frvOverflow: 'A4h 換季外框重驗：待補名單裝不下時斷點歸零，中途當機後接手的那一輪從頭掃',
  frameSeasonFail: 'A7c 選戴外框：賽季讀不到 ⇒ 503，名片不動',
  statusSeasonError: 'A7d 大廳狀態：賽季讀不到時多回 seasonError（行為不變）',
  frvPause: 'A4g 換季外框重驗：批與批之間停一下',
  histVoids: 'A6 最近 20 場：40 筆作廢配對不擠掉 25 場有效紀錄',
};
for (const [k, name] of Object.entries(NAMES)) await t(name, () => CHK[k](SRC));

console.log('B HEAD-FAIL（v6.743 要翻紅）');
await t('B1 A 組（結算共用那條除外）在 v6.743 上都要翻紅', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6744 B1', '由 C 組突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js');
  assert.ok(r.ok, '讀不到 BASE');
  const OLD = r.out.replace(/\r\n/g, '\n');
  const passedOnBase = [];
  for (const k of Object.keys(NAMES)) {
    if (['standSettle', 'frvAll', 'frvCasOnce', 'standBudget', 'standTies', 'standPlacement'].includes(k)) continue;   // 這幾條是行為不倒退的保護（v6.743 也成立或不適用）
    try { await CHK[k](OLD); passedOnBase.push(k); } catch { /* 預期翻紅 */ }
  }
  assert.deepEqual(passedOnBase, []);
});

console.log('C 突變（反安慰劑）');
const MUTS = [
  ['冷快取失敗不退避', 'if (_rkLbFail && _rkLbFail.key === key && now - _rkLbFail.at < RK_LB_RETRY_MS) {', 'if (stale && _rkLbFail && _rkLbFail.key === key && now - _rkLbFail.at < RK_LB_RETRY_MS) {', 'lbColdBackoff'],
  ['失敗不記錄', '          _rkLbFail = { key, at: Date.now() };\n', '', 'lbProfileBackoff'],
  ['最近 20 場不合併', '      if (inf) return inf;\n', '', 'histInflight'],
  ['建索引失敗不退避', '        if (failAt && Date.now() - failAt < waitMs) return Promise.resolve(false);\n', '', 'histIdxBackoff'],
  ['最近 20 場快取鍵不含設定代次', "const key = season._id + '|' + gen;\n      const hit", "const key = season._id + '|';\n      const hit", 'histCfgChange'],
  ['跨設定變更仍寫快取', '        if (gen === _rkCfgGen) {\n          if (_rkHistCache.size', '        if (true) {\n          if (_rkHistCache.size', 'histRace'],
  ['排行榜代次在 await 之後才取', 'const lb = await _rkLeaderboardCached(cfg, gen, season, now);', 'const lb = await _rkLeaderboardCached(cfg, _rkCfgGen, season, now);', 'lbRace'],
  ['排名只讀一批', 'for (let k = 0; k < maxBatch; k++) {', 'for (let k = 0; k < 1; k++) {', 'standHolds'],
  ['同分不排除已讀', ' if (seen.length) q._id = { $nin: seen };', '', 'standTies'],
  ['排名不設上限', 'for (let k = 0; k < maxBatch; k++) {', 'for (let k = 0; ; k++) {', 'standBudget'],
  ['最近 20 場只查 a 座位', 'db.collection(RK_MATCH_COLL).find({ b: email,', "db.collection(RK_MATCH_COLL).find({ b: '__none__',", 'histVoids'],
  ['外框重驗只讀第一批', 'const more = docs.length >= RK_FRV_BATCH;', 'const more = false;', 'frvAll'],
  ['不記斷點', 'const set = more ? { framesRvCursor: overflow ? null : cursor, framesRvRetry:', 'const set = more ? { framesRvRetry:', 'frvResume'],
  ['不看租約', '\n        $or: [{ framesRvLease: { $exists: false } }, { framesRvLease: { $lt: now } }] },', ' },', 'frvLease'],
  ['卸不下也當完成', '            : failedIds.length ? { framesRvCursor: cursor,', '            : false ? { framesRvCursor: cursor,', 'frvCasFail'],
  ['不數卸不下的', "          else if (r === 'failed') { if (failedIds.length < RK_FRV_RETRY_MAX) failedIds.push(d._id); else overflow = true; }\n", '', 'frvCasFail'],
  ['卸不下就整輪重掃', '            : failedIds.length ? { framesRvCursor: cursor,', '            : failedIds.length ? { framesRvCursor: null,', 'frvCasFail'],
  ['不補做上一輪卸不下的', '      if (retry.length && !(await checkDocs(', '      if (false && !(await checkDocs(', 'frvCasFail'],
  ['批間不停', 'await new Promise((r) => setTimeout(r, RK_FRV_PAUSE_MS));', 'await new Promise((r) => setImmediate(r));', 'frvPause'],
  ['定級門檻移出查詢', 'const q = { seasonId, games: { $gte: minGames }, ...', 'const q = { seasonId, ...', 'standPlacement'],
  ['結算批間不停', 'pauseMs > 0 ? setTimeout(r, pauseMs) : setImmediate(r)', 'setImmediate(r)', 'standSettleAll'],
  ['結算也設上限', 'await _rkStandingsRows(cfg, s._id, size, Infinity, 50, Math.min(nowMs, Number(s.endAt) || nowMs))', 'await _rkStandingsRows(cfg, s._id, size)', 'standSettleAll'],
  ['不依 email 去重', 'if (!p.email || got.has(p.email) || banned.has(p.email)', 'if (!p.email || banned.has(p.email)', 'standDedupe'],
  ['同分只排除最後一批', 'seen = floor === last ? seen.concat(tied) : tied;', 'seen = tied;', 'standTies3'],
  ['賽季讀不到說成沒有賽季', "        if (season === undefined) return res.status(503).json({ rankedApi: 1, error: '排行榜暫時讀不到，請稍後再試' });\n", '', 'seasonFail'],
  ['賽季失敗不退避', '        else if (!_rkSeasonInFlight && _rkSeasonFail && _rkSeasonFail.gen === gen && t0 - _rkSeasonFail.at < retryMs) return undefined;\n', '', 'seasonFail'],
  ['overflow 不歸零斷點', 'const set = more ? { framesRvCursor: overflow ? null : cursor,', 'const set = more ? { framesRvCursor: cursor,', 'frvOverflow'],
  ['選戴外框賽季失敗當成沒解鎖', "          if (season === undefined) return res.status(503).json({ rankedApi: 1, error: '積分賽暫時讀不到，請稍後再試' });\n", '', 'frameSeasonFail'],
  ['狀態不帶 seasonError', '          ...(season === undefined ? { seasonError: true } : {}),', '', 'statusSeasonError'],
  ['最近 20 場賽季失敗說成沒有紀錄', "        if (season === undefined) return res.status(503).json({ rankedApi: 1, error: '對戰紀錄暫時讀不到，請稍後再試' });\n", '', 'seasonFail'],
  ['最近 20 場退避全站共用', 'const fa = _rkHistFailAt.get(email);', 'const fa = [..._rkHistFailAt.values()][0];', 'histFailBackoff'],
  ['最近 20 場失敗不退避', "      if (fa && now - fa < 10000) throw Object.assign(new Error('history backoff'), { rkBackoff: true });\n", '', 'histFailBackoff'],
  ['條件寫入不重試', '      for (let i = 0; i < 3; i++) {\n        if (!d ||', '      for (let i = 0; i < 1; i++) {\n        if (!d ||', 'frvCasOnce'],
  ['先標記完成再做', '      { $set: { framesRvLease: now + RK_FRV_LEASE_MS, framesRvToken: tok } });', '      { $set: { framesRvLease: now + RK_FRV_LEASE_MS, framesRvToken: tok, framesRvDone: true } });', 'frvNotEarly'],
];
await t('C1 每個突變都要讓指定的那一條翻紅', async () => {
  const alive = [];
  for (const [name, from, to, k] of MUTS) {
    assert.equal(SRC.split(from).length - 1, 1, '突變錨點不唯一：' + name);
    try { await CHK[k](SRC.replace(from, to)); alive.push(name + '（' + k + '）'); } catch { /* 預期翻紅 */ }
  }
  assert.deepEqual(alive, []);
});

console.log('D 手機排行榜版面（Playwright）');
const PAGE = rd('src/routes/ranked/+page.svelte');
const LONG_NICK = '超級無敵長的暱稱一二三四五六七八九十甲乙丙丁戊己';   // 24 字
const LONG_TIER = '傳說中的超級大師階級';
function boardHtml(pageSrc) {
  const css = cssOf(pageSrc).replace(/:global\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, '$1');
  const av = (wide) => `<span class="prof-av-wrap" style="display:inline-block;width:${wide ? 30 : 24}px;height:${wide ? 30 : 24}px;border-radius:50%;background:#ccc"></span>`;
  const row = (rk, wide) => `<tr><td class="rk">${rk}</td><td><button type="button" class="pl">${av(wide)}<span class="pl-nick">${LONG_NICK}</span></button></td>`
    + `<td class="tr"><span class="tier-pill t1">${LONG_TIER}</span></td><td class="num rt">1888</td></tr>`;
  const table = (wide) => `<table class="lb"><thead><tr><th class="rk">名次</th><th>玩家</th><th class="tr">階級</th><th class="num">積分</th></tr></thead><tbody>${row(4, wide)}${row(5, wide)}</tbody></table>`;
  return (wide) => `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font-family:'Noto Sans CJK TC','Microsoft JhengHei',sans-serif}${css}</style></head>`
    + `<body><main class="rk-page${wide ? ' wide' : ''}"><div class="grid${wide ? ' wide' : ''}"><div class="col">${wide ? '<section class="card">x</section></div><div class="col">' : ''}<section class="card"><h2>🏅 排行榜 <small>前 100 名・每分鐘更新</small></h2>${table(wide)}</section></div></div></main></body></html>`;
}
await t('D0 量測用的標記與頁面一致（欄位 class、暱稱與階級的元素）', () => {
  for (const s of ['name={r.nick} size={wide ? 30 : 24} />', '<th class="tr">階級</th>', '<th class="num">積分</th>', '<td class="tr"><span class="tier-pill', '<span class="pl-nick" title={r.nick}>', '<button type="button" class="pl"', '<table class="lb">'])
    assert.ok(PAGE.includes(s), '頁面標記變了，請同步本守衛：' + s);
});
const browser = await pwLaunch('test-v6744 D 手機排行榜版面');
if (browser) {
  const measure = async (html, w) => {
    const pg = await browser.newPage({ viewport: { width: w, height: 800 } });
    await pg.setContent(html);
    const m = await pg.evaluate(() => {
      const nick = document.querySelector('.pl-nick'), tier = document.querySelector('td.tr .tier-pill'), tbl = document.querySelector('table.lb'), card = tbl.closest('.card');
      return { doc: document.documentElement.scrollWidth, tbl: tbl.getBoundingClientRect().right, card: card.getBoundingClientRect().right,
        nickCut: nick.scrollWidth > nick.clientWidth, nickW: nick.getBoundingClientRect().width, tierRight: tier.getBoundingClientRect().right, tierCell: tier.closest('td').getBoundingClientRect().right,
        rt: document.querySelector('td.rt').getBoundingClientRect().right };
    });
    await pg.close();
    return m;
  };
  const NEW = boardHtml(PAGE);
  for (const w of [320, 360, 390]) {
    await t(`D1 ${w} 寬：24 字暱稱與長階級名不把頁面撐寬（暱稱截斷、階級在欄內、積分看得到）`, async () => {
      const m = await measure(NEW(false), w);
      assert.ok(m.doc <= w, '頁面被撐寬：' + m.doc);
      assert.ok(m.tbl <= m.card + 0.5, '表格超出卡片：' + m.tbl + ' > ' + m.card);
      assert.ok(m.nickCut, '長暱稱要截斷');
      assert.ok(m.nickW >= (w <= 320 ? 70 : 100), '暱稱要留得下幾個字（複審 P3-F）：' + Math.round(m.nickW) + 'px');
      assert.ok(m.tierRight <= m.tierCell + 0.5, '階級名超出欄位');
      assert.ok(m.rt <= w, '積分欄跑到畫面外');
    });
  }
  await t('D2 桌機 1280 寬（含戰績欄）也不溢出', async () => {
    const m = await measure(NEW(true), 1280);
    assert.ok(m.doc <= 1280, '頁面被撐寬：' + m.doc); assert.ok(m.tbl <= m.card + 0.5);
  });
  await t('D3 HEAD-FAIL：v6.743 的樣式在 320 寬會被撐寬', async () => {
    if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6744 D3', '由 D1 涵蓋'); return; }
    const r = readBaseBlob(ROOT, BASE, 'src/routes/ranked/+page.svelte');
    assert.ok(r.ok);
    const m = await measure(boardHtml(r.out.replace(/\r\n/g, '\n'))(false), 320);
    assert.ok(m.doc > 320, 'v6.743 的樣式竟然沒溢出（量測失效）：' + m.doc);
  });
  await browser.close();
}

console.log('E 前端接線');
let esbuild = null;
try { esbuild = await import('esbuild'); } catch { esbuild = null; }
if (!esbuild) { const { envSkip } = await import('./lib/env-skip.mjs'); envSkip('test-v6744 E1 外框儲存純函式', '這台機器沒有 esbuild'); }
else await t('E1 名片編輯器：外框送出的是呼叫當下的選擇；等回應期間改選 ⇒ 只把送出去的標成已儲存（rankedSaveFrameChoice 實跑）', async () => {
  const code = esbuild.transformSync(rd('src/lib/ranked/ranked-view.ts'), { loader: 'ts', format: 'esm' }).code;
  const V = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  // 編輯器的狀態：選了 A、還沒存過；送出後、回應回來之前玩家改選 B
  const st = { chosen: 'A', saved: null };
  const sentLog = [];
  let resolve;
  const p = V.rankedSaveFrameChoice(st.chosen, st.saved, (f) => { sentLog.push(f); return new Promise((r) => { resolve = r; }); });
  st.chosen = 'B';
  resolve({ ok: true });
  const r = await p;
  st.saved = r.saved;
  assert.deepEqual(sentLog, ['A']); assert.equal(st.saved, 'A', '送出去的是 A');
  const r2 = await V.rankedSaveFrameChoice(st.chosen, st.saved, async (f) => { sentLog.push(f); return { ok: true }; });
  assert.equal(r2.sent, true); assert.equal(r2.saved, 'B'); assert.deepEqual(sentLog, ['A', 'B'], '改選的 B 下次儲存要送');
  const r3 = await V.rankedSaveFrameChoice('B', 'B', async () => { throw new Error('不該送'); });
  assert.equal(r3.sent, false, '選擇沒變不送');
  const r4 = await V.rankedSaveFrameChoice(null, 'B', async () => ({ ok: false }));
  assert.equal(r4.sent, true); assert.equal(r4.saved, 'B', '失敗不改已儲存');
  const ED = rd('src/lib/profile/PlayerProfileEditor.svelte');
  assert.ok(ED.includes('const r = await rankedSaveFrameChoice(rkChosen, rkSaved, rankedSetFrame);') && ED.includes('rkSaved = r.saved;'), '編輯器要走這支');
  assert.ok(!ED.includes('rkSaved = rkChosen'), '不可把回應期間改選的標成已儲存');
});
await t('E2 積分賽頁：狀態與排行榜都讀不到 ⇒ 顯示「連不上」與重新讀取，不說「還沒有開放」', () => {
  assert.ok(PAGE.includes('const offline = $derived(!status && !board);'));
  assert.ok(PAGE.includes('{:else if !status || status.seasonError}\n              <p class="rk-muted">暫時讀不到自己的積分'), '伺服器讀不到賽季 ⇒「我的積分」說讀不到，不說沒有賽季');
  const a = PAGE.indexOf('{:else if offline}'), b = PAGE.indexOf('{:else if !visible}');
  assert.ok(a > 0 && b > a, '連線失敗要排在「還沒有開放」之前判斷');
  assert.ok(PAGE.slice(a, b).includes('onclick={() => { void load(loggedIn); }}'), '要有重新讀取');
  assert.ok(!/setInterval/.test(PAGE) && PAGE.split('setTimeout(').length - 1 <= 1, '不輪詢（⭐v6.747 只允許「剛打完一場回來」那一次補讀）');
});

console.log(`\n=== v6.744：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
