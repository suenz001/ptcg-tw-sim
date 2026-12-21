#!/usr/bin/env node
// v6.743 守衛：積分賽玩家端（站長 2026-12-21 確認預覽：選單上的積分賽分頁、我的積分、最近 20 場、排行榜、階級外框；管理員外框優先）
//   A 伺服器（server v2.15，實跑真 handler）：排行榜（篩選、排序、上限、不含 email、我的名次、快取與合併）、最近 20 場、選戴外框、
//     status ?frame=1、季末結算與排行榜同一份判準、配對與結算記下暱稱、管理員外框優先
//   B HEAD-FAIL：v6.742（BASE）沒有這些端點
//   C 突變（反安慰劑）：每個關鍵判斷拿掉都要讓對應斷言翻紅
//   D 前端純函式（ranked-view.ts，esbuild 轉譯後實跑）
//   E 接線：導覽列（頂端列／手機底部）與 NAV_ITEMS 一致、主題路由、預載、+page.ts、大廳連結、名片編輯器
//   F 手機底部導覽 8 格版面（Playwright 量 320／360／390 寬：每格等寬、文字不溢出）；沒有瀏覽器時 ENV-SKIP
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { block, makeDb, makeApp, NOW, CFG_OPEN, SEASON, P } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '0bc1dd9fb10a4c079388ab0d4d10263a2a8f9836';   // v6.742
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
// C2 的突變子行程用 V6743_SRC_FILE 換掉伺服器原始碼、V6743_ONLY_A=1 只跑 A 組
const SRC = process.env.V6743_SRC_FILE ? readFileSync(process.env.V6743_SRC_FILE, 'utf8').replace(/\r\n/g, '\n') : rd('oracle-admin/server_admin_patch.js');
const ONLY_A = process.env.V6743_ONLY_A === '1';
let pass = 0, fail = 0;
const results = [];
async function t(name, fn) {
  try { await fn(); console.log('  ✅ ' + name); pass++; results.push([name, true]); }
  catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 300)); fail++; results.push([name, false]); }
}

// ── 伺服器載入器：v190＋v191 區塊，外加名片區塊的幾支 helper（從原始碼抽出，不抄第二份）──
function fnSrc(src, head) {
  const a = src.indexOf(head);
  if (a < 0) throw new Error('找不到 ' + head);
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { const c = src[i]; if (c === '{') depth++; else if (c === '}') { depth--; if (depth === 0) break; } }
  return src.slice(a, i + 1);
}
function profHelpers(src) {
  const fa = src.indexOf('    const PROF_FRAME_CATALOG = [');
  const fb = src.indexOf('\n', src.indexOf('    const PROF_VALID_FRAMES = new Set('));
  const cat = src.slice(fa, fb);
  const adminOf = src.includes('function _profAdminFrameOf(') ? fnSrc(src, 'function _profAdminFrameOf(') : 'function _profAdminFrameOf(d) { return _profClampFrame(d && d.avatarFrame); }';
  const hw = src.slice(src.indexOf('    const PROF_CARD_HW = '), src.indexOf('\n', src.indexOf('    const PROF_CARD_HW = ')));
  return cat + '\n' + hw + '\n' + fnSrc(src, 'function _profClampFrame(') + '\n' + fnSrc(src, 'function _profClampCrop(') + '\n' + adminOf + '\n';
}
const QUIET = { log() {}, warn() {}, error() {} };
function load(src, seed = {}, opt = {}) {
  const b190 = block(src, 'v190-ranked', 15000), b191 = block(src, 'v191-ranked-queue', 8000);
  const M = makeDb(seed, opt);
  const { app, routes } = makeApp();
  let who = null;
  const ns = "function _cmNick(s) { const t = String(s == null ? '' : s).trim().slice(0, 24); return t || '玩家'; }\n";
  const helpers = profHelpers(src);
  const fn = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'setInterval', 'setTimeout', 'tournDeckIssue', '_cmQueue', '_cmByUid', 'console', 'Date', 'PROF_COLL',
    helpers + ns + b190 + b191 + '\nreturn { _rkApplyResult: typeof _rkApplyResult === "undefined" ? undefined : _rkApplyResult, _rkGetConfig: typeof _rkGetConfig === "undefined" ? undefined : _rkGetConfig, _rkDayKey: typeof _rkDayKey === "undefined" ? undefined : _rkDayKey, __seasonReset: () => { _rkSeasonCache.at = 0; } };');
  const DateX = opt.Date || Date;
  const api = fn(app, M.db, async () => who, (id) => !!id && id.email === 'admin@x.com', () => 0, () => 0, () => null, new Map(), new Map(), QUIET, DateX, 'playerProfiles');
  const call = async (u, method, path, { body = {}, query = {}, auth = true } = {}) => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; }, headers: {}, set(k, v) { this.headers[k] = v; return this; } };
    const h = routes[method + ' ' + path];
    if (!h) { const e = new Error('沒有這條路由：' + method + ' ' + path); e.noRoute = true; throw e; }
    await h({ body, query, headers: auth && u ? { authorization: 'Bearer x' } : {} }, res);
    return res;
  };
  return { ...M, routes, api, call };
}
const ME = { uid: 'u1', email: 'p1@x.com' };
const noEmail = (o) => assert.ok(!JSON.stringify(o).includes('@'), '回應含 email：' + JSON.stringify(o).slice(0, 200));
// 本季 12 位玩家：p1..p12；p3 定級中（games 2）、p4 禁賽、p5 保留中、p6 分數不是數字
function seedBoard(extra = {}) {
  const players = [];
  for (let n = 1; n <= 12; n++) players.push(P(n, 1500 + n * 20, { games: 10, wins: 6, losses: 4, nick: n === 7 ? '配對暱稱七' : undefined }));
  players[2].games = 2;              // p3 定級中
  players[4].holds = ['m1'];         // p5 保留中
  players[5].rating = NaN;           // p6 資料壞掉
  for (let n = 13; n <= 16; n++) players.push(P(n, 1400 - (n - 12) * 10, { games: 10 }));   // 1390／1380／1370／1360：只有前兩位擠得進前 10
  return {
    rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, leaderboardSize: 10 } }], rankedSeasons: [{ ...SEASON, framesRevalidated: true }],
    rankedPlayers: players,
    rankedBans: [{ _id: 'p4@x.com', active: true }, { _id: 'p9@x.com', active: false }],
    playerProfiles: [
      { _id: 'p12@x.com', nick: '十二號', avatarFrame: 'flame_flare', profileKey: 'pk12', avatar: { cardId: 'c1', x: 0.5, y: 0.3, zoom: 1.2 } },
      { _id: 'p1@x.com', nick: '一號', profileKey: 'pk1' },
    ],
    ...extra,
  };
}

console.log('A 伺服器（server v2.15）');
await t('A1 排行榜：濾掉定級中／禁賽／保留中／壞資料，依分數由高到低，最多 leaderboardSize 名，名次連續', async () => {
  const L = load(SRC, seedBoard());
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.code, 200); assert.equal(r.body.visible, true);
  const nicks = r.body.rows.map((x) => x.nick);
  assert.equal(r.body.rows.length, 10, '最多 leaderboardSize（10）名');
  assert.deepEqual(r.body.rows.map((x) => x.rank), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(r.body.rows.map((x) => x.rating), [1740, 1720, 1700, 1680, 1660, 1640, 1540, 1520, 1390, 1380]);   // 跳過 p6（NaN）、p5（保留）、p4（禁賽）、p3（定級中）；p9 的禁賽已解除
  assert.equal(nicks[0], '十二號'); assert.equal(r.body.rows[0].avatarFrame, 'flame_flare'); assert.equal(r.body.rows[0].profileKey, 'pk12');
  assert.equal(r.body.rows[0].avatar.cardId, 'c1');
  assert.equal(nicks[5], '配對暱稱七', '沒有名片 ⇒ 用配對時記下的暱稱');
  assert.equal(nicks[1], '玩家', '都沒有 ⇒ 玩家');
  assert.equal(r.body.size, 10);
  noEmail(r.body);
});
await t('A2 排行榜：我的名次（登入才有；不在榜上是 null）；沒登入也看得到榜', async () => {
  const L = load(SRC, seedBoard());
  const r1 = await L.call({ uid: 'u12', email: 'p12@x.com' }, 'GET', '/api/ranked/leaderboard');
  assert.equal(r1.body.myRank, 1);
  const r2 = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r2.body.myRank, 8);
  const r3 = await L.call({ uid: 'u3', email: 'p3@x.com' }, 'GET', '/api/ranked/leaderboard');
  assert.equal(r3.body.myRank, null);
  const r4 = await L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false });
  assert.equal(r4.code, 200); assert.equal(r4.body.rows.length, 10); assert.equal(r4.body.myRank, null);
});
await t('A3 排行榜：60 秒內全站共用一份（不再查 DB）、同時進來的請求合併成一次、過期才重建', async () => {
  let now = NOW;
  const FakeDate = class extends Date { static now() { return now; } };
  const L = load(SRC, seedBoard(), { Date: FakeDate });
  const finds = () => L.calls.filter((c) => c === 'rankedPlayers.find').length;
  await Promise.all([L.call(ME, 'GET', '/api/ranked/leaderboard'), L.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }), L.call(ME, 'GET', '/api/ranked/leaderboard')]);
  assert.equal(finds(), 1, '同時三個請求應只查一次：' + finds());
  now += 59000; await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(finds(), 1, '60 秒內不應再查');
  assert.equal(L.calls.filter((c) => c === 'playerProfiles.find').length, 1);
  now += 2000; await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(finds(), 2, '過期後應重建一次');
});
await t('A4 總開關關閉且測試名單空 ⇒ 排行榜回不可見、不碰玩家資料；只開測試名單 ⇒ 名單外的人看不到', async () => {
  const L = load(SRC, seedBoard({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: [] } }] }));
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r.body.visible, false); assert.ok(!r.body.rows);
  assert.equal(L.calls.filter((c) => c.startsWith('rankedPlayers') || c.startsWith('playerProfiles')).length, 0);
  const L2 = load(SRC, seedBoard({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: ['p2@x.com'] } }] }));
  assert.equal((await L2.call(ME, 'GET', '/api/ranked/leaderboard')).body.visible, false);
  assert.equal((await L2.call({ uid: 'u2', email: 'p2@x.com' }, 'GET', '/api/ranked/leaderboard')).body.visible, true);
});
await t('A5 季末結算與排行榜同一份判準：定級場數 0 時，沒打過的人（0 場）也不上榜', async () => {
  const seed = seedBoard({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, leaderboardSize: 50, placementGames: 0 } }] });
  seed.rankedPlayers.push(P(20, 1900, { games: 0, wins: 0, losses: 0 }));
  const L = load(SRC, seed);
  const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.ok(!r.body.rows.some((x) => x.rating === 1900), '0 場的人不應上榜');
  assert.equal(r.body.minGames, 1);
  assert.ok(SRC.includes('const standings = (await _rkStandingsRows(cfg, s._id, size)).map(({ nick, ...row }) => row);'), '季末結算要呼叫同一支 _rkStandingsRows');
  assert.equal((SRC.match(/games: \{ \$gte: /g) || []).length, 1, '上榜門檻只能有一份');
});
// 最近 20 場的種子：p1 打了 25 場配對（一半在 a、一半在 b），外加一場沒有比賽紀錄（沒開打就作廢）與一場別季
function seedHist() {
  const pairs = [], matches = [];
  for (let i = 0; i < 25; i++) {
    const asA = i % 2 === 0;
    const id = 'pr' + i;
    pairs.push({ _id: id, seasonId: 's1', status: 'done', createdAt: NOW - (100 - i) * 60000,
      a: asA ? { email: 'p1@x.com', nick: '我' } : { email: 'p' + (2 + (i % 3)) + '@x.com', nick: '對手' + i },
      b: asA ? { email: 'p' + (2 + (i % 3)) + '@x.com', nick: '對手' + i } : { email: 'p1@x.com', nick: '我' } });
    const mySide = asA ? 0 : 1;
    const won = i % 4 !== 0;
    const status = i === 24 ? 'unscored' : i === 23 ? 'reverted' : i === 22 ? 'conflict' : 'scored';
    matches.push({ _id: id, seasonId: 's1', winner: won ? mySide : 1 - mySide, scored: status === 'scored', status, voided: status === 'reverted',
      blockReason: status === 'unscored' ? 'daily-cap' : null, createdAt: NOW - (100 - i) * 60000,
      before: [{ rating: 1500 + i, tier: 1 }, { rating: 1600 + i, tier: 2 }], after: [{ rating: 1510 + i, tier: 1 }, { rating: 1590 + i, tier: 2 }], plan: [{ secret: 'x' }] });
  }
  pairs.push({ _id: 'prX', seasonId: 's1', status: 'void', createdAt: NOW - 1000, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } });   // 沒有比賽紀錄
  pairs.push({ _id: 'prOld', seasonId: 's0', status: 'done', createdAt: NOW - 500, a: { email: 'p1@x.com' }, b: { email: 'p2@x.com' } });
  matches.push({ _id: 'prOld', seasonId: 's0', winner: 0, scored: true, status: 'scored', before: [{ rating: 1 }, { rating: 1 }], after: [{ rating: 2 }, { rating: 2 }] });
  return { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], rankedPairings: pairs, rankedMatches: matches,
    playerProfiles: [{ _id: 'p3@x.com', nick: '名片三號', profileKey: 'pk3' }] };
}
await t('A6 最近 20 場：要登入；兩邊座位都算、新到舊、最多 20 場；沒開打的配對與別季不列；不含 email', async () => {
  const L = load(SRC, seedHist());
  const r0 = await L.call(null, 'GET', '/api/ranked/history', { auth: false });
  assert.equal(r0.code, 401);
  const r = await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(r.code, 200);
  const rows = r.body.rows;
  assert.equal(rows.length, 20);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].at >= rows[i].at, '要新到舊');
  assert.equal(rows[0].at, NOW - 76 * 60000, '最新一場是 i=24');
  noEmail(r.body);
  assert.ok(!JSON.stringify(r.body).includes('secret'), '不可把計畫（plan）帶出去');
});
await t('A7 最近 20 場：每一列的勝負、狀態、分數變化、對手暱稱與階級', async () => {
  const L = load(SRC, seedHist());
  const rows = (await L.call(ME, 'GET', '/api/ranked/history')).body.rows;
  const byAt = (i) => rows.find((x) => x.at === NOW - (100 - i) * 60000);
  const r24 = byAt(24), r23 = byAt(23), r22 = byAt(22), r21 = byAt(21), r20 = byAt(20);
  assert.equal(r24.state, 'unscored'); assert.equal(r24.blockReason, 'daily-cap'); assert.equal(r24.before, null);
  assert.equal(r23.state, 'voided'); assert.equal(r22.state, 'pending');
  assert.equal(r21.state, 'scored'); assert.equal(r21.won, true); assert.equal(r21.before, 1621); assert.equal(r21.after, 1611, 'i=21 我在 b 座位 ⇒ 取 before[1]／after[1]');
  assert.equal(r20.won, false, 'i=20：i%4===0 ⇒ 輸');
  assert.equal(r20.before, 1520); assert.equal(r20.after, 1530);
  assert.equal(r21.oppTier, 1, '我在 b ⇒ 對手是 a ⇒ before[0].tier');
  assert.equal(r20.oppTier, 2);
  assert.equal(byAt(18).oppNick, '對手18', '對手沒有名片 ⇒ 用配對暱稱');
  assert.equal(byAt(19).oppNick, '名片三號', '對手有名片（p3）⇒ 用名片暱稱');
  const vs3 = rows.find((x) => x.oppNick === '名片三號');
  assert.ok(vs3, '對手有名片 ⇒ 用名片暱稱');
});
await t('A8 最近 20 場：每人 15 秒快取；換季不沿用', async () => {
  let now = NOW;
  const FakeDate = class extends Date { static now() { return now; } };
  const L = load(SRC, seedHist(), { Date: FakeDate });
  const n = () => L.calls.filter((c) => c === 'rankedPairings.find').length;
  await L.call(ME, 'GET', '/api/ranked/history'); const a = n();
  now += 10000; await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(n(), a, '15 秒內不再查');
  now += 6000; await L.call(ME, 'GET', '/api/ranked/history');
  assert.ok(n() > a, '過期後重查');
});
function seedFrame(extra = {}) {
  return { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON],
    rankedPlayers: [P(1, 1600, { peakTier: 1 })],
    playerProfiles: [{ _id: 'p1@x.com', nick: '一號', profileKey: 'pk1' }], ...extra };
}
await t('A9 選戴外框：解鎖的可以戴（白銀 frost_glacier）、沒解鎖的拒絕、不存在的拒絕、null 卸下', async () => {
  const L0 = load(SRC, seedFrame());
  assert.equal((await L0.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'dragon_crest' } })).code, 400, '黃金還沒解鎖');
  assert.equal(L0.data.playerProfiles[0].avatarFrame, undefined);
  const L = load(SRC, seedFrame());
  const prof = () => L.data.playerProfiles.find((d) => d._id === 'p1@x.com');
  const r = await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'frost_glacier' } });
  assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.avatarFrame, 'frost_glacier');
  assert.equal(prof().avatarFrame, 'frost_glacier'); assert.equal(prof().rankedFrame, 'frost_glacier'); assert.equal(prof().adminFrame, null);
  const L2 = load(SRC, seedFrame());
  assert.equal((await L2.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'nope' } })).code, 400);
  assert.equal((await L2.call(ME, 'POST', '/api/ranked/frame', { body: {} })).code, 400);
  const r3 = await L2.call(ME, 'POST', '/api/ranked/frame', { body: { frame: null } });
  assert.equal(r3.code, 200); assert.equal(L2.data.playerProfiles[0].avatarFrame, null);
  assert.equal((await L2.call(null, 'POST', '/api/ranked/frame', { body: { frame: null } })).code, 401);
});
await t('A10 選戴外框：管理員外框優先（舊名片沒有 adminFrame 欄位 ⇒ avatarFrame 就是管理員的）；沒有名片 ⇒ 409；每人 2 秒 1 次', async () => {
  const L = load(SRC, seedFrame({ playerProfiles: [{ _id: 'p1@x.com', nick: '一號', avatarFrame: 'admin_gold' }] }));
  const r = await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } });
  assert.equal(r.code, 200); assert.equal(r.body.adminFrame, true);
  const d = L.data.playerProfiles[0];
  assert.equal(d.avatarFrame, 'admin_gold', '名片上仍顯示管理員外框'); assert.equal(d.adminFrame, 'admin_gold'); assert.equal(d.rankedFrame, 'steel_gear');
  assert.equal((await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: null } })).code, 429, '2 秒內第二次');
  const L2 = load(SRC, seedFrame({ playerProfiles: [] }));
  assert.equal((await L2.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } })).code, 409);
});
await t('A11 status：只有帶 ?frame=1 才讀名片（大廳讀狀態的查詢數不變），回自己選的外框與管理員外框是否生效', async () => {
  const L = load(SRC, seedFrame({ playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'steel_gear', adminFrame: null, avatarFrame: 'steel_gear' }] }));
  const r1 = await L.call(ME, 'GET', '/api/ranked/status');
  assert.equal(r1.body.myFrame, undefined);
  assert.equal(L.calls.filter((c) => c.startsWith('playerProfiles')).length, 0);
  const r2 = await L.call(ME, 'GET', '/api/ranked/status', { query: { frame: '1' } });
  assert.deepEqual(r2.body.myFrame, { rankedFrame: 'steel_gear', adminFrame: false });
  assert.deepEqual(r2.body.frames, ['steel_gear', 'frost_glacier']);
  assert.equal(r2.body.me.todayScored, 0); assert.equal(r2.body.dailyScoredCap, 30);
});
await t('A12 結算時把配對暱稱記到玩家資料（空白／「玩家」不記）；建房寫入配對時帶雙方暱稱', async () => {
  const L = load(SRC, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON] });
  const cfg = await L.api._rkGetConfig();
  const pairing = { _id: 'pq', seasonId: 's1', roomCode: 'R1', a: { email: 'p1@x.com', nick: ' 阿一 ' }, b: { email: 'p2@x.com', nick: '玩家' } };
  const r = await L.api._rkApplyResult(pairing, 0, { gameId: 'g' }, cfg, NOW);
  assert.ok(r && r.ok !== false, JSON.stringify(r));
  const pl = (e) => L.data.rankedPlayers.find((p) => p.email === e);
  assert.equal(pl('p1@x.com').nick, '阿一');
  assert.equal(pl('p2@x.com').nick, undefined, '「玩家」是預設值，不記');
  assert.ok(SRC.includes("a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }"));
});
await t('A13 管理員設外框：另存 adminFrame；移除管理員外框時名片改回玩家自己戴的積分賽外框；查詢回管理員那一個', async () => {
  const post = fnSrc(SRC, "app.post('/api/admin/player-profile/frame',");
  const get = fnSrc(SRC, "app.get('/api/admin/player-profile/frame',");
  const M = makeDb({ playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'steel_gear', avatarFrame: 'steel_gear', adminFrame: null }] });
  const { app, routes } = makeApp();
  new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'PROF_COLL', '_frNormEmail', '_profKeyForEmail', '_profSummaryCache', 'console',
    profHelpers(SRC) + post + ');' + get + ');')(app, M.db, async () => ({ verified: true, email: 'admin@x.com' }), () => true, 'playerProfiles',
    (v) => String(v || '').trim().toLowerCase(), () => 'pk', new Map(), QUIET);
  const res = () => ({ code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } });
  let r = res(); await routes['POST /api/admin/player-profile/frame']({ body: { email: 'p1@x.com', avatarFrame: 'admin_gold' } }, r);
  assert.equal(r.code, 200);
  assert.equal(M.data.playerProfiles[0].avatarFrame, 'admin_gold'); assert.equal(M.data.playerProfiles[0].adminFrame, 'admin_gold');
  r = res(); await routes['GET /api/admin/player-profile/frame']({ query: { email: 'p1@x.com' } }, r);
  assert.equal(r.body.avatarFrame, 'admin_gold');
  r = res(); await routes['POST /api/admin/player-profile/frame']({ body: { email: 'p1@x.com', avatarFrame: null } }, r);
  assert.equal(M.data.playerProfiles[0].avatarFrame, 'steel_gear', '移除管理員外框 ⇒ 顯示玩家自己戴的');
  assert.equal(M.data.playerProfiles[0].adminFrame, null);
  r = res(); await routes['GET /api/admin/player-profile/frame']({ query: { email: 'p1@x.com' } }, r);
  assert.equal(r.body.avatarFrame, null, '查詢只回管理員指派的那一個');
  // 條件寫入：管理員讀到之後玩家剛好換了積分賽外框 ⇒ 重讀再寫，名片要用玩家「最新」戴的外框
  let flip = 1;
  const M2 = makeDb({ playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'steel_gear', avatarFrame: 'admin_gold', adminFrame: 'admin_gold' }] },
    { fault: async (name, op, f, phase) => { if (name === 'playerProfiles' && op === 'updateOne' && phase === 'before' && flip-- > 0) { M2.data.playerProfiles[0].rankedFrame = 'frost_glacier'; } } });
  const ap = makeApp();
  new Function('app', 'db', 'tournIdentity', 'isTournAdmin', 'PROF_COLL', '_frNormEmail', '_profKeyForEmail', '_profSummaryCache', 'console',
    profHelpers(SRC) + post + ');')(ap.app, M2.db, async () => ({ verified: true, email: 'admin@x.com' }), () => true, 'playerProfiles',
    (v) => String(v || '').trim().toLowerCase(), () => 'pk', new Map(), QUIET);
  r = res(); await ap.routes['POST /api/admin/player-profile/frame']({ body: { email: 'p1@x.com', avatarFrame: null } }, r);
  assert.equal(r.code, 200); assert.equal(M2.data.playerProfiles[0].avatarFrame, 'frost_glacier', '要用玩家最新戴的外框');
});

const ADMIN = { uid: 'ad', email: 'admin@x.com' };
const OFF_TESTER = (extra = {}) => ({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, enabled: false, testers: ['p2@x.com'] } }], ...extra });
await t('A14 存取閘門：總開關關閉、只開測試名單 ⇒ 名單外的人 history 回不可見、frame 回 403；history 每人每分鐘 30 次', async () => {
  const L = load(SRC, { ...seedHist(), ...OFF_TESTER() });
  const h = await L.call(ME, 'GET', '/api/ranked/history');
  assert.equal(h.body.visible, false); assert.ok(!h.body.rows);
  const L2 = load(SRC, seedFrame(OFF_TESTER()));
  assert.equal((await L2.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } })).code, 403);
  assert.equal(L2.data.playerProfiles[0].avatarFrame, undefined);
  const L3 = load(SRC, seedHist());
  let last;
  for (let i = 0; i < 31; i++) last = await L3.call(ME, 'GET', '/api/ranked/history');
  assert.equal(last.code, 429);
});
await t('A15 排行榜快取：admin 改設定或換季 ⇒ 60 秒內也要重建；重建失敗時回舊榜（10 秒內不再重試）', async () => {
  let now = NOW;
  const FakeDate = class extends Date { static now() { return now; } };
  const L = load(SRC, seedBoard(), { Date: FakeDate });
  const finds = () => L.calls.filter((c) => c === 'rankedPlayers.find').length;
  await L.call(ME, 'GET', '/api/ranked/leaderboard');
  // 改「定級場數」（不改榜長）：p3（2 場）變成可以上榜
  const cfgPost = await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { placementGames: 2 } } });
  assert.equal(cfgPost.code, 200, JSON.stringify(cfgPost.body));
  now += 1000;
  const r2 = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(finds(), 2, '改設定後要重建'); assert.ok(r2.body.rows.some((x) => x.rating === 1560), '定級場數改 2 ⇒ p3 上榜');
  L.data.rankedSeasons = [{ ...SEASON, endAt: NOW - 1, endedEarly: true }, { _id: 's2', name: '第二季', startAt: NOW - 10, endAt: NOW + 86400000 }];
  L.api.__seasonReset(); now += 1000;
  const r3 = await L.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r3.body.season.id, 's2'); assert.equal(r3.body.rows.length, 0, '新賽季還沒有人');
  // 失敗回舊榜
  let boom = false;
  const L4 = load(SRC, seedBoard(), { Date: FakeDate, fault: async (name, op) => { if (boom && name === 'rankedPlayers' && op === 'find') throw new Error('db down'); } });
  now = NOW; await L4.call(ME, 'GET', '/api/ranked/leaderboard');
  boom = true; now += 61000;
  const r5 = await L4.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(r5.code, 200, '重建失敗要回舊榜'); assert.equal(r5.body.rows.length, 10);
  const n5 = L4.calls.filter((c) => c === 'rankedPlayers.find').length;
  now += 5000; await L4.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(L4.calls.filter((c) => c === 'rankedPlayers.find').length, n5, '失敗後 10 秒內不再查 DB');
  now += 6000; await L4.call(ME, 'GET', '/api/ranked/leaderboard');
  assert.equal(L4.calls.filter((c) => c === 'rankedPlayers.find').length, n5 + 1, '10 秒後才再試');
  assert.equal(r5.headers['Cache-Control'], 'private, no-store', '回應含個人化的名次，不可被共用快取');
});
await t('A16 最近 20 場：換季不沿用上一季的快取；admin 關掉「顯示對手階級」或對手定級中 ⇒ 不給對手階級；自己定級中 ⇒ 不給分數', async () => {
  let now = NOW;
  const FakeDate = class extends Date { static now() { return now; } };
  const L = load(SRC, seedHist(), { Date: FakeDate });
  assert.equal((await L.call(ME, 'GET', '/api/ranked/history')).body.rows.length, 20);
  L.data.rankedSeasons = [{ ...SEASON, endAt: NOW - 1, endedEarly: true }, { _id: 's2', name: '第二季', startAt: NOW - 10, endAt: NOW + 86400000 }];
  L.api.__seasonReset(); now += 1000;
  assert.equal((await L.call(ME, 'GET', '/api/ranked/history')).body.rows.length, 0, '換季後不可沿用 15 秒快取');
  const seed = seedHist();
  seed.rankedConfig = [{ _id: 'main', config: { ...CFG_OPEN.config, showOppTier: false } }];
  const r2 = (await load(SRC, seed).call(ME, 'GET', '/api/ranked/history')).body.rows;
  assert.ok(r2.every((x) => x.oppTier === null), 'showOppTier 關閉 ⇒ 不給');
  const seed3 = seedHist();
  const m21 = seed3.rankedMatches.find((x) => x._id === 'pr21');   // i=21：我在 b 座位
  m21.plan = [{ prev: { games: 1 } }, { prev: { games: 2 } }];      // 對手（a）當時 1 場、我（b）當時 2 場 ⇒ 計分後 3 場，仍在定級（5 場）
  const r3 = (await load(SRC, seed3).call(ME, 'GET', '/api/ranked/history')).body.rows.find((x) => x.at === NOW - 79 * 60000);
  assert.equal(r3.oppTier, null, '對手定級中'); assert.equal(r3.before, null, '自己定級中不給分數'); assert.equal(r3.after, null);
  assert.equal(r3.placing, true, '畫面要顯示「定級賽」');
  m21.plan = [{ prev: { games: 4 } }, { prev: { games: 4 } }];   // 邊界：這場是第 5 場 ⇒ 完成定級 ⇒ 給分數
  const rb = (await load(SRC, seed3).call(ME, 'GET', '/api/ranked/history')).body.rows.find((x) => x.at === NOW - 79 * 60000);
  assert.equal(rb.before, 1621, '補滿第 5 場那一場要給分數'); assert.equal(rb.placing, false); assert.equal(rb.oppTier, 1);
  m21.plan = [{ prev: { games: 9 } }, { prev: { games: 9 } }];
  const r4 = (await load(SRC, seed3).call(ME, 'GET', '/api/ranked/history')).body.rows.find((x) => x.at === NOW - 79 * 60000);
  assert.equal(r4.oppTier, 1); assert.equal(r4.before, 1621);
});
await t('A17 選戴外框：keepPrevSeasonFrames 開著時上一季解鎖的也能戴、關著時不行；寫入期間被管理員改了 ⇒ 409 不蓋掉', async () => {
  const S0 = { _id: 's0', name: '上一季', startAt: NOW - 86400000 * 60, endAt: NOW - 86400000 * 2, endedEarly: false, settled: true };
  const mk = (keep) => seedFrame({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, keepPrevSeasonFrames: keep } }], rankedSeasons: [S0, SEASON],
    rankedPlayers: [P(1, 1500, { peakTier: 0 }), { ...P(1, 1900, { peakTier: 3 }), _id: 's0__p1@x.com', seasonId: 's0' }] });
  assert.equal((await load(SRC, mk(true)).call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'moon_eclipse' } })).code, 200);
  assert.equal((await load(SRC, mk(false)).call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'moon_eclipse' } })).code, 400);
  let L;
  L = load(SRC, seedFrame(), { fault: async (name, op, f, phase) => { if (name === 'playerProfiles' && op === 'updateOne' && phase === 'before') {
    const d = L.data.playerProfiles[0]; d.adminFrame = 'admin_gold'; d.avatarFrame = 'admin_gold'; } } });
  const r = await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } });
  assert.equal(r.code, 409); assert.equal(L.data.playerProfiles[0].avatarFrame, 'admin_gold', '管理員外框不可被蓋掉');
});
await t('A18 外框過季：名片編輯器讀狀態時卸下不再解鎖的外框；賽季真正開始後第一次被讀到才全部重驗（排定未來賽季、兩季之間都不提早卸下）', async () => {
  const L = load(SRC, seedFrame({ rankedSeasons: [{ ...SEASON, framesRevalidated: true }], rankedPlayers: [P(1, 1500, { peakTier: 0 })],
    playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }] }));
  const r = await L.call(ME, 'GET', '/api/ranked/status', { query: { frame: '1' } });
  assert.equal(r.body.myFrame.rankedFrame, null);
  assert.equal(L.data.playerProfiles[0].avatarFrame, null); assert.equal(L.data.playerProfiles[0].rankedFrame, null);
  const S1 = { ...SEASON, endAt: NOW - 1000, endedEarly: true, settled: true, framesRevalidated: true };
  const prof = () => [{ _id: 'p1@x.com', rankedFrame: 'dragon_crest', avatarFrame: 'dragon_crest', adminFrame: null },
    { _id: 'p2@x.com', rankedFrame: 'steel_gear', avatarFrame: 'admin_gold', adminFrame: 'admin_gold' }];
  const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((res) => setImmediate(res)); };
  // 兩季之間（沒有進行中的賽季）：名片編輯器讀狀態不卸下
  const Lg = load(SRC, { rankedConfig: [CFG_OPEN], rankedSeasons: [S1], rankedPlayers: [P(1, 1700, { peakTier: 2 })], playerProfiles: prof() });
  await Lg.call(ME, 'GET', '/api/ranked/status', { query: { frame: '1' } }); await settle();
  assert.equal(Lg.data.playerProfiles[0].rankedFrame, 'dragon_crest', '兩季之間不卸下');
  // 排定未來才開始的賽季：建立當下不卸下
  const Lf = load(SRC, { rankedConfig: [CFG_OPEN], rankedSeasons: [S1], rankedPlayers: [P(1, 1700, { peakTier: 2 })], playerProfiles: prof() });
  const cf = await Lf.call(ADMIN, 'POST', '/api/admin/ranked/seasons', { body: { action: 'create', name: '第二季', startAt: NOW + 86400000 * 14, endAt: NOW + 86400000 * 60 } });
  assert.equal(cf.code, 200, JSON.stringify(cf.body));
  await Lf.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }); await settle();
  assert.equal(Lf.data.playerProfiles[0].rankedFrame, 'dragon_crest', '未來賽季不可提早卸下');
  // 立刻開始的新賽季：開始後第一次被讀到就重驗（只跑一次）；keepPrev 開著時上一季的保留
  for (const keep of [false, true]) {
    const L2 = load(SRC, { rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, keepPrevSeasonFrames: keep } }], rankedSeasons: [S1],
      rankedPlayers: [P(1, 1700, { peakTier: 2 })], playerProfiles: prof() });
    const c = await L2.call(ADMIN, 'POST', '/api/admin/ranked/seasons', { body: { action: 'create', name: '第二季', openEnded: true } });
    assert.equal(c.code, 200, JSON.stringify(c.body));
    await L2.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }); await settle();
    const p1 = L2.data.playerProfiles[0], p2 = L2.data.playerProfiles[1];
    if (keep) { assert.equal(p1.rankedFrame, 'dragon_crest', 'keepPrev：上一季黃金仍可戴'); }
    else { assert.equal(p1.rankedFrame, null); assert.equal(p1.avatarFrame, null); }
    assert.equal(p2.rankedFrame, null); assert.equal(p2.avatarFrame, 'admin_gold', '卸下積分賽外框後名片仍是管理員外框');
    const ns = L2.data.rankedSeasons.find((x) => x._id !== 's1');
    assert.equal(ns.framesRevalidated, true);
  }
  // 搶到之後中途失敗 ⇒ 旗標放回 false，下一次排行榜被讀到時補跑
  let failOnce = true;
  const Lx = load(SRC, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], rankedPlayers: [P(1, 1500, { peakTier: 0 })],
    playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }] },
  { fault: async (name, op, f) => { if (failOnce && name === 'playerProfiles' && op === 'find' && f && f.rankedFrame) { failOnce = false; throw new Error('db down'); } } });
  await Lx.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }); await settle();
  assert.equal(Lx.data.rankedSeasons[0].framesRevalidated, false, '失敗後旗標要放回');
  assert.equal(Lx.data.playerProfiles[0].rankedFrame, 'moon_eclipse');
  await Lx.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }); await settle();
  assert.equal(Lx.data.playerProfiles[0].rankedFrame, null, '下一次要補跑');
  // 卸下時條件寫入：重驗讀到之後管理員剛發了新外框 ⇒ 不可用舊值蓋回
  let Lc;
  Lc = load(SRC, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON], rankedPlayers: [P(1, 1500, { peakTier: 0 })],
    playerProfiles: [{ _id: 'p1@x.com', rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }] },
  { fault: async (name, op, f, phase) => { if (name === 'playerProfiles' && op === 'updateOne' && phase === 'before') { const d = Lc.data.playerProfiles[0]; d.adminFrame = 'admin_gold'; d.avatarFrame = 'admin_gold'; } } });
  await Lc.call(null, 'GET', '/api/ranked/leaderboard', { auth: false }); await settle();
  assert.equal(Lc.data.playerProfiles[0].avatarFrame, 'admin_gold', '管理員剛發的外框不可被蓋掉');
});
await t('A19 status：今天已計分只算今天（換日後歸零）', async () => {
  const L = load(SRC, seedFrame());
  const today = L.api._rkDayKey(Date.now(), 0);
  L.data.rankedPlayers[0].daily = { day: today, n: 5 };
  assert.equal((await L.call(ME, 'GET', '/api/ranked/status')).body.me.todayScored, 5);
  const L2 = load(SRC, seedFrame());
  L2.data.rankedPlayers[0].daily = { day: '2000-01-01', n: 5 };
  assert.equal((await L2.call(ME, 'GET', '/api/ranked/status')).body.me.todayScored, 0);
});

if (ONLY_A) { console.log(`\n=== v6.743（只跑 A）：${pass} PASS / ${fail} FAIL ===`); process.exit(fail ? 1 : 0); }
console.log('B HEAD-FAIL（v6.742 沒有這些端點）');
await t('B1 BASE 的伺服器沒有排行榜／最近 20 場／選戴外框端點', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6743 B1', '由 C 組突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js');
  assert.ok(r.ok, '讀不到 BASE');
  const OLD = r.out.replace(/\r\n/g, '\n');
  const L = load(OLD, seedBoard());
  for (const [m, p] of [['GET', '/api/ranked/leaderboard'], ['GET', '/api/ranked/history'], ['POST', '/api/ranked/frame']]) {
    let missing = false;
    try { await L.call(ME, m, p); } catch (e) { missing = !!e.noRoute; }
    assert.ok(missing, 'BASE 竟然有 ' + p);
  }
});

console.log('C 突變（反安慰劑）');
async function survives(name, from, to, check) {
  assert.equal(SRC.split(from).length - 1, 1, '突變錨點不唯一：' + name);
  const MUT = SRC.replace(from, to);
  try { await check(MUT); return true; } catch { return false; }
}
await t('C1 每個突變都要被抓到', async () => {
  const A1 = async (S) => { const L = load(S, seedBoard()); const r = await L.call(ME, 'GET', '/api/ranked/leaderboard');
    assert.deepEqual(r.body.rows.map((x) => x.rating), [1740, 1720, 1700, 1680, 1660, 1640, 1540, 1520, 1390, 1380]); noEmail(r.body); };
  const A3 = async (S) => { const L = load(S, seedBoard()); await Promise.all([L.call(ME, 'GET', '/api/ranked/leaderboard'), L.call(ME, 'GET', '/api/ranked/leaderboard')]);
    await L.call(ME, 'GET', '/api/ranked/leaderboard'); assert.equal(L.calls.filter((c) => c === 'rankedPlayers.find').length, 1); };
  const A9 = async (S) => { const L = load(S, seedFrame()); assert.equal((await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'dragon_crest' } })).code, 400); };
  const A10 = async (S) => { const L = load(S, seedFrame({ playerProfiles: [{ _id: 'p1@x.com', avatarFrame: 'admin_gold' }] }));
    await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } }); assert.equal(L.data.playerProfiles[0].avatarFrame, 'admin_gold'); };
  const A6 = async (S) => { const L = load(S, seedHist()); const r = await L.call(ME, 'GET', '/api/ranked/history'); assert.equal(r.body.rows.length, 20);
    assert.equal(r.body.rows[0].at, NOW - 76 * 60000); noEmail(r.body); };
  const A11 = async (S) => { const L = load(S, seedFrame()); await L.call(ME, 'GET', '/api/ranked/status'); assert.equal(L.calls.filter((c) => c.startsWith('playerProfiles')).length, 0); };
  const A14 = async (S) => { const L = load(S, { ...seedHist(), ...OFF_TESTER() }); assert.equal((await L.call(ME, 'GET', '/api/ranked/history')).body.visible, false);
    const L2 = load(S, seedFrame(OFF_TESTER())); assert.equal((await L2.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'steel_gear' } })).code, 403);
    const L3 = load(S, seedHist()); let last; for (let i = 0; i < 31; i++) last = await L3.call(ME, 'GET', '/api/ranked/history'); assert.equal(last.code, 429); };
  const MUTS = [
    ['不濾禁賽', "if (!p.email || banned.has(p.email) || _rkOnHold(p) || !Number.isFinite(p.rating)) continue;\n        out.push", "if (!p.email || _rkOnHold(p) || !Number.isFinite(p.rating)) continue;\n        out.push", A1],
    ['不濾保留中', "if (!p.email || banned.has(p.email) || _rkOnHold(p) || !Number.isFinite(p.rating)) continue;\n        out.push", "if (!p.email || banned.has(p.email) || !Number.isFinite(p.rating)) continue;\n        out.push", A1],
    ['不濾定級中', 'games: { $gte: _rkBoardMinGames(cfg) } }', 'games: { $gte: 0 } }', A1],
    ['回應帶出 email', 'rows: lb.rows.map((r) => ({ rank: r.rank,', 'rows: lb.rows.map((r) => ({ email: r.email, rank: r.rank,', A1],
    ['沒有快取', 'if (_rkLb && _rkLb.key === key && now - _rkLb.at < RK_LB_TTL_MS) return _rkLb;', '', A3],
    ['沒有合併', 'if (_rkLbInFlight && _rkLbInFlight.key === key) return _rkLbInFlight.p;', '', A3],
    ['不檢查解鎖', "if (!_rkUnlockedFrames(cfg, p, prev).includes(want)) return", "if (false) return", A9],
    ['玩家外框蓋掉管理員外框', '$set: { rankedFrame: want, adminFrame: admin, avatarFrame: admin || want,', '$set: { rankedFrame: want, adminFrame: admin, avatarFrame: want,', A10],
    ['只查 a 座位', "db.collection(RK_PAIR_COLL).find({ 'b.email': email,", "db.collection(RK_PAIR_COLL).find({ 'b.email': '__none__',", A6],
    ['舊到新', 'const pairs = [...pa, ...pb].sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))', 'const pairs = [...pa, ...pb].sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0))', A6],
    ['對手 email 外洩', "oppNick: (pf && pf.nick) || _rkPairNick(opp) || '玩家',", "oppNick: (pf && pf.nick) || _rkPairNick(opp) || '玩家', opp: opp && opp.email,", A6],
    ['大廳狀態也讀名片', "if (email && req.query && req.query.frame === '1') myFrame", "if (email) myFrame", A11],
    ['history 不看可見', "if (!_rkVisibleFor(cfg, email)) return res.json({ rankedApi: 1, visible: false });\n        if (!_rkRate('hist:'", "if (false) return res.json({ rankedApi: 1, visible: false });\n        if (!_rkRate('hist:'", A14],
    ['frame 不看可見', "if (!_rkVisibleFor(cfg, email)) return res.status(403)", "if (false) return res.status(403)", A14],
    ['history 不限流', "if (!_rkRate('hist:' + email, 30, 60000))", "if (false)", A14],
  ];
  const alive = [];
  for (const [name, from, to, chk] of MUTS) if (await survives(name, from, to, chk)) alive.push(name);
  assert.deepEqual(alive, []);
  // 正對照：原版本身要通過同一批檢查
  for (const chk of [A1, A3, A6, A9, A10, A11]) await chk(SRC);
});

await t('C2 其餘突變（子行程只跑 A 組）：每個都要讓指定的那一條翻紅', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const dir = mkdtempSync(join(tmpdir(), 'v6743-'));
  const MUTS = [
    ['排行榜快取鍵不含設定代次', "const key = season._id + '|' + _rkCfgGen + '|' + cfg.leaderboardSize;", "const key = season._id + '|' + cfg.leaderboardSize;", 'A15'],
    ['排行榜快取鍵不含賽季', "const key = season._id + '|' + _rkCfgGen + '|' + cfg.leaderboardSize;", "const key = 'x|' + _rkCfgGen + '|' + cfg.leaderboardSize;", 'A15'],
    ['重建失敗不回舊榜', "catch (e) { _rkLbFailAt = Date.now(); if (_rkLb && _rkLb.key === key) return _rkLb; throw e; }", "catch (e) { _rkLbFailAt = Date.now(); throw e; }", 'A15'],
    ['最近 20 場快取不看賽季', "if (hit && hit.seasonId === season._id && now - hit.at < RK_HIST_TTL_MS)", "if (hit && now - hit.at < RK_HIST_TTL_MS)", 'A16'],
    ['不看顯示對手階級設定', "oppTier: cfg.showOppTier && !placingAt(1 - side) &&", "oppTier: !placingAt(1 - side) &&", 'A16'],
    ['對手定級中也給階級', "oppTier: cfg.showOppTier && !placingAt(1 - side) &&", "oppTier: cfg.showOppTier &&", 'A16'],
    ['自己定級中也給分數', "const scored = state === 'scored' && !placingAt(side);", "const scored = state === 'scored';", 'A16'],
    ['不看上一季', "if (season && cfg.keepPrevSeasonFrames) {", "if (false) {", 'A17'],
    ['外框寫入不帶條件', "const wr = await db.collection(PROF_COLL).updateOne(cas,", "const wr = await db.collection(PROF_COLL).updateOne({ _id: email },", 'A17'],
    ['狀態頁不重驗外框', "if (rankedFrame && unlocked && !unlocked.includes(rankedFrame)) {", "if (false) {", 'A18'],
    ['開始後不重驗', "const n = await _rkRevalidateFrames(cfg, season);", "const n = 0;", 'A18'],
    ['卸下時不回管理員外框', "{ $set: { rankedFrame: null, adminFrame: admin, avatarFrame: admin } });", "{ $set: { rankedFrame: null, adminFrame: admin, avatarFrame: null } });", 'A18'],
    ['失敗後不退避', "if (_rkLb && _rkLb.key === key && _rkLbFailAt && now - _rkLbFailAt < 10000) return _rkLb;", "", 'A15'],
    ['排行榜沒有 private 標頭', "res.set && res.set('Cache-Control', 'private, no-store');   // 回應含個人化的 myRank", "res.set && res.set('X-None', '1');   // 回應含個人化的 myRank", 'A15'],
    ['定級邊界少 1', "return g != null && _rkIsPlacement(cfg, g + (state === 'scored' ? 1 : 0));", "return g != null && _rkIsPlacement(cfg, g);", 'A16'],
    ['兩季之間也重驗', "myFrame = await _rkMyFrameView(email, season ? frames : null);", "myFrame = await _rkMyFrameView(email, frames);", 'A18'],
    ['卸下只比對積分賽外框', "        avatarFrame: doc.avatarFrame == null ? null : doc.avatarFrame,\n        adminFrame: Object.hasOwn(doc, 'adminFrame') ? doc.adminFrame : { $exists: false } },\n      { $set: { rankedFrame: null", "        },\n      { $set: { rankedFrame: null", 'A18'],
    ['未來賽季也立刻重驗', "if (!season || _rkFramesCheckedFor === season._id) return;", "return;", 'A18'],
    ['大廳狀態頁也觸發重驗（會多 DB 呼叫）', "        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonCached(now);   // ⭐v1.93", "        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonCached(now); _rkMaybeRevalidateFrames(cfg, season);   // ⭐v1.93", 'A11'],
    ['管理員端不帶條件', "curFr ? { _id: em, rankedFrame: curFr.rankedFrame == null ? null : curFr.rankedFrame } : { _id: em },", "{ _id: em },", 'A13'],
    ['中途失敗不放回旗標', "await db.collection(RK_SEASON_COLL).updateOne({ _id: season._id }, { $set: { framesRevalidated: false } }).catch(() => {});", "", 'A18'],
    ['今天計分不看日期', "todayScored: p.daily && p.daily.day === _rkDayKey(now, cfg.dayResetHour) ? (p.daily.n || 0) : 0", "todayScored: p.daily ? (p.daily.n || 0) : 0", 'A19'],
  ];
  const alive = [];
  try {
    for (const [name, from, to, id] of MUTS) {
      assert.equal(SRC.split(from).length - 1, 1, '突變錨點不唯一：' + name);
      const f = join(dir, 'm.js');
      writeFileSync(f, SRC.replace(from, to));
      const r = spawnSync(process.execPath, [join(ROOT, 'scripts', 'test-v6743-ranked-player-pages.mjs')], { env: { ...process.env, V6743_SRC_FILE: f, V6743_ONLY_A: '1' }, encoding: 'utf8', timeout: 60000 });
      const out = (r.stdout || '') + (r.stderr || '');
      if (!new RegExp('❌ ' + id + ' ').test(out)) alive.push(name + '（' + id + ' 沒翻紅）');
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.deepEqual(alive, []);
});

console.log('D 前端純函式（ranked-view.ts）');
let esbuild = null;
try { esbuild = await import('esbuild'); } catch { esbuild = null; }
async function loadTs(rel) {
  const code = readFileSync(join(ROOT, rel), 'utf8');
  const out = esbuild.transformSync(code, { loader: 'ts', format: 'esm' }).code;
  return import('data:text/javascript;base64,' + Buffer.from(out).toString('base64'));
}
if (!esbuild) envSkip('test-v6743 D 前端純函式', '這台機器沒有 esbuild');
else {
  const V = await loadTs('src/lib/ranked/ranked-view.ts');
  const TIERS = [{ name: '青銅', min: 0 }, { name: '白銀', min: 1500 }, { name: '黃金', min: 1650 }, { name: '大師', min: 2100 }];
  await t('D1 離下一階還差幾分（含剛好在門檻、最高階、低於第一階的分數）', () => {
    assert.deepEqual((({ cur, next, need, pct }) => [cur.name, next.name, need, pct])(V.rankedProgress(1612, TIERS)), ['白銀', '黃金', 38, 75]);
    assert.deepEqual((({ cur, need }) => [cur.name, need])(V.rankedProgress(1650, TIERS)), ['黃金', 450]);
    const top = V.rankedProgress(2300, TIERS); assert.equal(top.next, null); assert.equal(top.pct, 100);
    assert.equal(V.rankedProgress(1499.4, TIERS).need, 1, '差 0.6 分 ⇒ 顯示 1 分');
    assert.equal(V.rankedProgress(NaN, TIERS), null);
  });
  await t('D2 開放時段文字、時間文字（台北時間）、階級顏色 class', () => {
    assert.equal(V.rankedWindowText([{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }]), '10:00～03:00');
    assert.equal(V.rankedWindowText([{ days: [1, 2], start: '10:00', end: '03:00' }]), '依公告時段');
    assert.equal(V.rankedWindowText([]), '暫停開放');
    assert.equal(V.rankedTimeText(Date.UTC(2026, 11, 21, 13, 5)), '12/21 21:05');
    assert.equal(V.rankedTimeText(null), '');
    assert.equal(V.rankedTierClass(0), 't0'); assert.equal(V.rankedTierClass(9), ''); assert.equal(V.rankedTierClass(null), '');
  });
}

console.log('E 接線');
const THEME = rd('src/lib/site-theme.ts'), TOP = rd('src/lib/SiteTopBar.svelte'), BOT = rd('src/lib/SiteBottomNav.svelte');
await t('E1 NAV_ITEMS：積分賽在對戰演練與錦標賽之間；頂端列與手機底部導覽都逐條連到 /ranked', () => {
  const hrefs = [...THEME.matchAll(/\{ href: '([^']+)', label: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, ['/cards', '/decks', '/deck-posts', '/game', '/ranked', '/tournament']);
  assert.ok(TOP.includes('<a class="stb-link" class:active={active === \'/ranked\'} href="{base}/ranked" aria-current={active === \'/ranked\' ? \'page\' : undefined}>積分賽</a>'));
  const botLinks = [...BOT.matchAll(/<a class="sbn-link[^"]*"[^>]*href="\{base\}([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(botLinks, ['/', '/cards', '/decks', '/deck-posts', '/game', '/ranked', '/tournament']);
  assert.ok(/^export const THEMED_ROUTES[^\n]*\/\^\\\/ranked\$\//m.test(THEME), '積分賽頁要接上 --ui-* 色票');
  assert.ok(!/^export const LOBBY_ROUTES[^\n]*ranked/m.test(THEME), '積分賽頁不是墨綠底大廳');
});
await t('E2 /ranked 路由：prerender 殼＋ssr=false；route-preload 有登記；頁面不用 at-html；請求只在載入時各一次（不輪詢）', () => {
  const pt = rd('src/routes/ranked/+page.ts');
  assert.ok(pt.includes('export const prerender = true;') && pt.includes('export const ssr = false;'));
  assert.ok(rd('scripts/route-preload.mjs').includes("'ranked.html': 'src/routes/ranked/+page.svelte'"));
  const pg = rd('src/routes/ranked/+page.svelte');
  assert.ok(!pg.includes('{@html'), '暱稱是玩家輸入，不可 at-html');
  assert.ok(!/setInterval|setTimeout/.test(pg), '不輪詢');
  for (const f of ['rankedStatus()', 'rankedLeaderboard()', 'rankedHistory()']) assert.equal(pg.split(f).length - 1, 1, f + ' 只能有一個呼叫點');
});
await t('E3 大廳積分賽卡片下方有「我的積分・排行榜」連結（仍在 visible 閘門內、不新增 CSS）', () => {
  const GP = rd('src/routes/game/+page.svelte');
  const a = GP.indexOf('{#if rkEntry && rkStatus?.visible}'), b = GP.indexOf('{/if}', GP.indexOf('rk-board-link'));
  assert.ok(a > 0 && b > a);
  assert.ok(GP.slice(a, b).includes('<a class="btn-link rk-board-link" href="{base}/ranked">📊 我的積分・排行榜 →</a>'));
  assert.ok(!/\.rk-board-link\s*\{/.test(GP), '不新增 CSS');
});
await t('E4 名片編輯器：外框區塊只在讀到積分賽狀態後顯示；只有選擇變了才送；未解鎖的按鈕停用', () => {
  const ED = rd('src/lib/profile/PlayerProfileEditor.svelte');
  assert.equal(ED.split('rankedStatus({ frame: true })').length - 1, 1);
  assert.ok(ED.includes('if (rkReady && rkChosen !== rkSaved) {\n        const fr = await rankedSetFrame(rkChosen);'));
  assert.ok(ED.includes('{#if rkReady && rkTierFrames.length}'));
  assert.ok(/class:locked=\{!ok\} disabled=\{!ok\}/.test(ED));
  assert.ok(ED.includes('const previewFrame = $derived(rkReady && !rkAdmin ? clampAvatarFrame(rkChosen) : (serverProfile?.avatarFrame ?? null));'), '有管理員外框時預覽照樣顯示管理員的');
});

console.log('F 手機底部導覽 8 格（Playwright）');
// Playwright 一律走中央閘（Rule 61；沒有模組或瀏覽器時它自己 envSkip）
const browser = await pwLaunch('test-v6743 F 手機底部導覽版面');
if (browser) {
  // 用元件真正的樣式與標記（Svelte 表達式換成實際值）量版面，不在守衛裡另抄一份樣式；帳號分頁用 SiteAccount 的真樣式＋超長暱稱
  const ACC = rd('src/lib/account/SiteAccount.svelte');
  const css = (src) => cssOf(src).replace(/:global\(([^()]*(?:\([^()]*\))?[^()]*)\)/g, '$1');
  const nav = BOT.slice(BOT.indexOf('<nav class="sbn"'), BOT.indexOf('</nav>') + 6)
    .replace(/\{base\}/g, '').replace(/ class:active=\{[^}]*\}/g, '').replace(/ aria-current=\{[^}]*\}/g, '')
    .replace(/<SiteAccount [^>]*\/>/, '<button class="sbn-link sa-tab" type="button"><span class="sbn-ico sa-tab-ico">👤</span><span class="sbn-lb sa-tab-lb">很長的帳號名稱Wilson</span></button>');
  assert.ok(ACC.includes('<button class="sbn-link sa-tab"'), 'SiteAccount 手機分頁的 class 變了，請同步本守衛');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;font-family:'Noto Sans CJK TC','Microsoft JhengHei',sans-serif}${css(BOT)}${css(ACC)}</style></head><body>${nav}</body></html>`;
  for (const w of [320, 360, 390]) {
    await t(`F1 ${w} 寬：8 格都看得到、每格等寬、「積分賽」「公布欄」「錦標賽」文字不溢出`, async () => {
      const pg = await browser.newPage({ viewport: { width: w, height: 700 } });
      await pg.setContent(html);
      const m = await pg.evaluate(() => [...document.querySelectorAll('.sbn > .sbn-link')].map((a) => {
        const r = a.getBoundingClientRect(); const lb = a.querySelector('.sbn-lb');
        return { w: r.width, x: r.x, text: lb ? lb.textContent : '', over: lb ? lb.scrollWidth > Math.ceil(lb.clientWidth) + 0.5 : false, lbw: lb ? lb.getBoundingClientRect().width : 0 };
      }));
      await pg.close();
      assert.equal(m.length, 8);
      const ws = m.map((x) => x.w);
      assert.ok(Math.max(...ws) - Math.min(...ws) < 1, '每格要等寬：' + ws.join(','));
      assert.ok(m[m.length - 1].x + m[m.length - 1].w <= w + 0.5, '最後一格超出畫面');
      for (const x of m) if (['積分賽', '公布欄', '錦標賽'].includes(x.text)) assert.ok(!x.over, x.text + ' 溢出');
    });
  }
  await browser.close();
}

console.log(`\n=== v6.743：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
