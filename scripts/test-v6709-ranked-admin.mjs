#!/usr/bin/env node
// v6.709（server v1.99）積分賽管理功能守衛：新賽季起始分、禁賽、調分、作廢單場、季末結算、查玩家、admin 面板。
//   站長 2026-12-09 裁定：①新賽季＝上季分數往 1500 拉回 seasonResetRatio＋RD 重置＋重打定級；②季末結算由管理員按「結算本季」；
//   ③調分＝直接設定新分數（原因必填、留紀錄）；④禁賽＝跨賽季、以 Email 記、直到解除。
//   伺服器部分用 ranked-harness-v6698 的假 Mongo＋假 Express 實跑 v190 區塊（新端點在區塊內的 v199-ranked-admin）。
//   --src-base：用 v6.708（ea0bb692）的伺服器跑同一批案例（HEAD-FAIL），逐條列出紅了哪幾條。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN, DECK, NOW, P, PAIRING, U, base, loadRanked, pl } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol, eolFind } from './lib/eol-agnostic.mjs';
import { mountWorkspace, openWorkspaceTab } from './lib/admin-workspace-fixture.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SERVER = 'oracle-admin/server_admin_patch.js';   // HEAD-FAIL 基準：v6.708（ea0bb692）
const ADMIN_HTML = 'oracle-admin/admin.html';
const headFail = process.argv.includes('--src-base');
let source, adminHtml;
if (headFail) {
  const s = readBaseBlob(ROOT, 'ea0bb692', SERVER), h = readBaseBlob(ROOT, 'ea0bb692', ADMIN_HTML);
  if (!s.ok || !h.ok) { shallowSkip('v6.709 HEAD-FAIL', '缺 v6.708 的 Git 物件'); process.exit(0); }
  source = s.out; adminHtml = h.out;
} else {
  source = readFileSync(join(ROOT, SERVER), 'utf8'); adminHtml = readFileSync(join(ROOT, ADMIN_HTML), 'utf8');
}
source = normEol(source); adminHtml = normEol(adminHtml);

let pass = 0, fail = 0;
const failed = [];
async function T(name, fn) {
  try { await fn(); pass++; console.log('  PASS', name); }
  catch (e) { fail++; failed.push(name.split(' ')[0]); console.log('  FAIL', name, '::', String(e && e.message).split('\n')[0]); }
}
const S0 = { _id: 's0', name: '第零季', startAt: NOW - 86400000 * 60, endAt: NOW - 86400000 * 2, endedEarly: false };
const S1 = { _id: 's1', name: '第一季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false };
const CFG = (over = {}) => ({ _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }], ...over } });
const P0 = (n, rating, extra = {}) => ({ _id: 's0__p' + n + '@x.com', seasonId: 's0', email: 'p' + n + '@x.com', rating, rd: 60, vol: 0.06, games: 30, wins: 20, losses: 10, peakTier: 3, ver: 9, ...extra });
const load = (seed, opt) => loadRanked(source, seed, opt);
/** 直接呼叫路由（可帶 query；harness 的 callAs 不帶 query） */
async function call(x, who, key, { body = {}, query = {}, ip = '1.1.1.1' } = {}) {
  const h = x.routes[key];
  if (!h) throw new Error('沒有這條路由：' + key);
  const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
  return x.__callWith(who, h, { body, query, headers: { authorization: 'Bearer x', 'cf-connecting-ip': ip } }, res);
}
function loadX(seed, opt = {}) {
  let who = null;
  const x = load(seed, { ...opt, identity: async () => who });
  x.__callWith = async (u, h, req, res) => {
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };
    await h(req, res);
    return res;
  };
  return x;
}
const manage = (x, body, who = ADMIN) => call(x, who, 'POST /api/admin/ranked/manage', { body });
const rjoin = (x, n) => call(x, U(n), 'POST /api/ranked-match/join', { body: { deckEntries: DECK }, ip: '10.0.0.' + n });
/** 用 _rkApplyResult 計一場（p1 勝）：回傳比賽紀錄 */
async function scoreOne(x, id = 'pr1', winner = 0, over = {}) {
  const pairing = PAIRING({ _id: id, ...over });
  x.data.rankedPairings = [...(x.data.rankedPairings || []).filter((p) => p._id !== id), { ...pairing, status: 'done' }];
  const r = await x.api._rkApplyResult(pairing, winner, { gameId: 'g-' + id, winReason: '拿完獎賞卡', finalTurn: 8 }, x.__cfg, NOW);
  assert.ok(r && r.ok, '計分失敗：' + JSON.stringify(r));
  return x.data.rankedMatches.find((m) => m._id === id);
}
// _rkApplyResult 需要的設定（與 _rkSanitizeConfig 的預設相同的欄位）
const CFGV = { baseGain: 30, loseGain: 30, gapWeight: 25, dayResetHour: 0, dailyScoredCap: 30, pairDailyScoredCap: 3, placementGames: 5, seasonResetRatio: 0.5,
  tiers: [{ name: '青銅', min: 0 }, { name: '白銀', min: 1500 }, { name: '黃金', min: 1650 }, { name: '白金', min: 1800 }, { name: '鑽石', min: 1950 }, { name: '大師', min: 2100 }],
  leaderboardSize: 100 };

console.log('【A】新賽季起始分（拉回一半＋RD 重置＋重打定級）');
await T('A1 上一季 1900、打過 30 場 ⇒ 本季第一場的起始分 1700、RD 350、場數從 0 起算（定級中）；沒有上一季紀錄的對手 1500', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900)] });
  x.__cfg = CFGV;
  const m = await scoreOne(x);
  assert.deepEqual(m.before.map((b) => [b.rating, b.rd]), [[1700, 350], [1500, 350]]);
  const p1 = x.data.rankedPlayers.find((p) => p._id === 's1__p1@x.com');
  assert.equal(p1.carriedFrom, 's0');
  assert.equal(p1.games, 1);
  assert.equal(x.data.rankedPlayers.find((p) => p._id === 's1__p2@x.com').carriedFrom, undefined);
  assert.equal(x.data.rankedPlayers.find((p) => p._id === 's0__p1@x.com').rating, 1900, '上一季的資料不可被改');
});
await T('A2 拉回比例照設定：0 ⇒ 完全承接（1900），1 ⇒ 回到 1500；上一季 0 場 ⇒ 1500', async () => {
  for (const [ratio, want] of [[0, 1900], [1, 1500]]) {
    const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900)] });
    x.__cfg = { ...CFGV, seasonResetRatio: ratio };
    const m = await scoreOne(x);
    assert.equal(m.before[0].rating, want, 'ratio ' + ratio);
  }
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900, { games: 0 })] });
  x.__cfg = CFGV;
  assert.equal((await scoreOne(x)).before[0].rating, 1500);
});
await T('A3 只有一個賽季時不讀任何上一季玩家資料（第一季零額外讀取）；已有本季資料時不改起始分', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1620), P(2, 1480)] });
  x.__cfg = CFGV;
  const before = x.calls.length;
  const m = await scoreOne(x);
  const mine = x.calls.slice(before);
  assert.equal(mine.filter((c) => c === 'rankedSeasons.find').length, 1, '找上一季只能讀一次：' + mine.join(','));
  assert.equal(mine.filter((c) => c === 'rankedPlayers.findOne').length, 0, '沒有上一季時不該讀上一季玩家：' + mine.join(','));
  assert.deepEqual(m.before.map((b) => b.rating), [1620, 1480]);
});
await T('A4 排隊：本季還沒有資料的玩家用承接後的起始分配對（1900 ⇒ 1700）', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900)] });
  const r = await rjoin(x, 1);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const ent = x.api._rqQueue.get('u1');
  assert.ok(ent, '沒有入列');
  assert.equal(ent.rating, 1700);
});

console.log('【B】禁賽（跨賽季、Email、直到解除）');
await T('B1 禁賽後不能排隊（ranked-banned）、排隊中的人立刻移出；解除後可以排', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1500)] });
  assert.equal((await rjoin(x, 1)).code, 200);
  assert.ok(x.api._rqQueue.has('u1'));
  const b = await manage(x, { action: 'ban', email: 'P1@x.com', reason: '刷分' });
  assert.equal(b.code, 200, JSON.stringify(b.body));
  assert.ok(!x.api._rqQueue.has('u1'), '排隊中沒有被移出');
  const ban = x.data.rankedBans.find((d) => d._id === 'p1@x.com');
  assert.equal(ban.active, true); assert.equal(ban.reason, '刷分'); assert.equal(ban.by, 'admin@x.com');
  const j = await rjoin(x, 1);
  assert.equal(j.code, 403); assert.equal(j.body.code, 'ranked-banned');
  assert.equal((await manage(x, { action: 'unban', email: 'p1@x.com', reason: '申訴成立' })).code, 200);
  assert.equal(x.data.rankedBans.find((d) => d._id === 'p1@x.com').active, false, '解除要保留紀錄');
  assert.equal((await rjoin(x, 1)).code, 200);
});
await T('B2 禁賽跨賽季：新賽季（另一個 seasonId）照樣擋', async () => {
  const S2 = { _id: 's2', name: '第二季', startAt: NOW - 1000, endAt: NOW + 86400000, endedEarly: false };
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [{ ...S1, endAt: NOW - 2000 }, S2], rankedBans: [{ _id: 'p1@x.com', active: true, reason: 'x' }] });
  const j = await rjoin(x, 1);
  assert.equal(j.code, 403); assert.equal(j.body.code, 'ranked-banned');
});
await T('B3 禁賽／解除要原因、要正確 Email；非管理員 403 且不讀寫 DB', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1] });
  assert.equal((await manage(x, { action: 'ban', email: 'p1@x.com' })).code, 400);
  assert.equal((await manage(x, { action: 'ban', email: 'nope', reason: 'r' })).code, 400);
  assert.equal((await manage(x, { action: 'unban', email: 'p9@x.com', reason: 'r' })).code, 404);
  const before = x.calls.length;
  const r = await manage(x, { action: 'ban', email: 'p1@x.com', reason: 'r' }, U(5));
  assert.equal(r.code, 403);
  assert.deepEqual(x.calls.slice(before), [], '非管理員不可碰 DB');
});

console.log('【C】調分（直接設定新分數、原因必填、留紀錄）');
await T('C1 設定新分數、留紀錄（時間／管理員／原分數／新分數／原因）、ver＋1；調高刷新最高階級、調低不收回', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600, { peakTier: 2, peakRating: 1660 })] });
  const r = await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1960, reason: '補償斷線', ver: 3 });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  let p = pl(x, 'p1@x.com');
  assert.equal(p.rating, 1960); assert.equal(p.ver, 4); assert.equal(p.peakTier, 4); assert.equal(p.peakRating, 1960);
  assert.deepEqual(p.adjustments.map((a) => [a.from, a.to, a.reason, a.by]), [[1600, 1960, '補償斷線', 'admin@x.com']]);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1400, reason: '誤調', ver: 4 })).code, 200);
  p = pl(x, 'p1@x.com');
  assert.equal(p.rating, 1400); assert.equal(p.peakTier, 4, '調低不可收回最高階級'); assert.equal(p.adjustments.length, 2);
});
await T('C2 查詢後玩家剛打完一場（ver 不同）⇒ 409 不蓋掉；沒填原因 400；分數超出 0～5000 400；本季沒紀錄 404', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600)] });
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'r', ver: 2 })).code, 409);
  assert.equal(pl(x, 'p1@x.com').rating, 1600);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: ' ', ver: 3 })).code, 400);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 6000, reason: 'r', ver: 3 })).code, 400);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p7@x.com', rating: 1700, reason: 'r', ver: null })).code, 404);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'r' })).code, 400, '沒帶查詢當下的 ver 要拒絕');
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'x'.repeat(201), ver: 3 })).code, 400, '原因超過 200 字要拒絕（不默默截斷）');
});

console.log('【D】作廢單場（自動退回雙方分數）');
await T('D1 作廢剛計分的一場 ⇒ 雙方分數、RD、勝敗、場數、每日計數精確退回；比賽 reverted＋voided、配對 void', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1550)] });
  x.__cfg = CFGV;
  const snap = structuredClone(x.data.rankedPlayers);
  const m = await scoreOne(x);
  assert.notEqual(pl(x, 'p1@x.com').rating, 1600, '前置：有計分');
  const r = await manage(x, { action: 'void', matchId: m._id, reason: '確認作弊' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  for (const n of [1, 2]) {
    const a = snap.find((p) => p.email === 'p' + n + '@x.com'), b = pl(x, 'p' + n + '@x.com');
    for (const k of ['rating', 'rd', 'vol', 'games', 'wins', 'losses', 'peakTier']) assert.equal(b[k], a[k], 'p' + n + ' ' + k);
    assert.equal(b.daily.n, 1, '站長裁定：作廢不退回當天的計分額度');
  }
  const mm = x.data.rankedMatches.find((d) => d._id === m._id);
  assert.equal(mm.status, 'reverted'); assert.equal(mm.voided, true); assert.equal(mm.resolveAction, 'void'); assert.equal(mm.voidNote, '確認作弊');
  assert.equal(x.data.rankedPairings.find((d) => d._id === m._id).status, 'void');
  assert.equal(r.body.inexact, undefined);
  const again = await manage(x, { action: 'void', matchId: m._id, reason: '重按' });
  assert.equal(again.code, 200); assert.equal(again.body.already, true);
  assert.equal(pl(x, 'p1@x.com').rating, snap.find((p) => p.email === 'p1@x.com').rating, '重按不可退兩次');
});
await T('D2 這場之後雙方又打了一場 ⇒ 只退回這場的增量（分數差、勝敗、場數），回報近似欄位', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1550)] });
  x.__cfg = CFGV;
  const m1 = await scoreOne(x, 'pr1', 0);
  const d1 = m1.after.map((a, i) => a.rating - m1.before[i].rating);
  await scoreOne(x, 'pr2', 1);
  const mid = [pl(x, 'p1@x.com'), pl(x, 'p2@x.com')].map((p) => ({ rating: p.rating, games: p.games, wins: p.wins, losses: p.losses }));
  const r = await manage(x, { action: 'void', matchId: 'pr1', reason: 'r' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(Object.keys(r.body.inexact).sort(), ['a', 'b']);
  const p = [pl(x, 'p1@x.com'), pl(x, 'p2@x.com')];
  for (let i = 0; i < 2; i++) {
    assert.ok(Math.abs(p[i].rating - (mid[i].rating - d1[i])) < 0.011, 'p' + (i + 1) + ' 分數');
    assert.equal(p[i].games, mid[i].games - 1);
  }
  assert.equal(p[0].wins, mid[0].wins - 1); assert.equal(p[1].losses, mid[1].losses - 1);
});
await T('D3 作廢中途失敗（第二方寫入時斷線）⇒ 重按只補退第二方，第一方不會退兩次', async () => {
  let armed = false, hits = 0;
  const fault = async (name, op, f, phase) => {
    if (armed && name === 'rankedPlayers' && op === 'updateOne' && phase === 'before' && f && f._id === 's1__p2@x.com') { hits++; throw new Error('斷線'); }
  };
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1550)] }, { fault });
  x.__cfg = CFGV;
  const m = await scoreOne(x);
  armed = true;
  const r1 = await manage(x, { action: 'void', matchId: m._id, reason: 'r' });
  assert.equal(r1.code, 500); assert.equal(hits, 1);
  assert.equal(pl(x, 'p1@x.com').rating, 1600, '第一方應已退回');
  armed = false;
  const r2 = await manage(x, { action: 'void', matchId: m._id, reason: 'r' });
  assert.equal(r2.code, 200, JSON.stringify(r2.body));
  assert.equal(pl(x, 'p1@x.com').rating, 1600, '第一方不可退兩次');
  assert.equal(pl(x, 'p2@x.com').rating, 1550);
});
await T('D4 不計分的比賽、衝突中的比賽、找不到的比賽都不能作廢；沒填原因 400', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedMatches: [
    { _id: 'u1', status: 'unscored', plan: [], a: 'p1@x.com', b: 'p2@x.com' }, { _id: 'c1', status: 'conflict', plan: [], a: 'p1@x.com', b: 'p2@x.com' }] });
  assert.equal((await manage(x, { action: 'void', matchId: 'u1', reason: 'r' })).code, 409);
  assert.equal((await manage(x, { action: 'void', matchId: 'c1', reason: 'r' })).code, 409);
  assert.equal((await manage(x, { action: 'void', matchId: 'zz', reason: 'r' })).code, 404);
  assert.equal((await manage(x, { action: 'void', matchId: 'u1' })).code, 400);
});

console.log('【E】季末結算（管理員按一次）');
const ended = (over = {}) => ({ ...S1, endAt: NOW - 1000, ...over });
await T('E1 賽季還沒結束 ⇒ 409；結束後結算：只收完成定級、未禁賽、未保留的玩家，依分數排名；保存在賽季資料；不能結算兩次', async () => {
  const players = [P(1, 1800), P(2, 1900, { games: 3 }), P(3, 2000), P(4, 1700, { holds: ['c9'] }), P(5, 1600)];
  const x0 = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: players });
  assert.equal((await manage(x0, { action: 'settle', id: 's1' })).code, 409);
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: players, rankedBans: [{ _id: 'p3@x.com', active: true }] });
  const r = await manage(x, { action: 'settle', id: 's1' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const s = x.data.rankedSeasons.find((d) => d._id === 's1');
  assert.equal(s.settled, true); assert.equal(s.settledBy, 'admin@x.com');
  assert.deepEqual(s.standings.map((d) => [d.rank, d.email, d.rating]), [[1, 'p1@x.com', 1800], [2, 'p5@x.com', 1600]]);
  assert.equal((await manage(x, { action: 'settle', id: 's1' })).code, 409);
  const st = await call(x, ADMIN, 'GET /api/admin/ranked/standings', { query: { id: 's1' } });
  assert.equal(st.body.standings.length, 2);
  const list = await call(x, ADMIN, 'GET /api/admin/ranked/seasons');
  // 假 DB 不實作 projection ⇒ 賽季清單不帶排名改驗程式：清單走 _rkSeasonsLite（projection 排除 standings）
  assert.match(source, /const _rkSeasonsLite = \(\) => db\.collection\(RK_SEASON_COLL\)\.find\(\{\}, \{ projection: \{ standings: 0 \} \}\)/);
  assert.match(source, /const list = await _rkSeasonsLite\(\);/);
  assert.equal(list.body.manageApi, 1);
});
await T('E2 本季還有衝突待處置或未結算的對局 ⇒ 拒絕結算（別季的不算）', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1800)],
    rankedMatches: [{ _id: 'c1', status: 'conflict', seasonId: 's1' }, { _id: 'c2', status: 'conflict', seasonId: 's0' }] });
  const r = await manage(x, { action: 'settle', id: 's1' });
  assert.equal(r.code, 409); assert.match(r.body.error, /衝突/);
  // v6.709 審查補修：結算會先替本季未結算的對局跑一次結算（房間不在就作廢）⇒ 要擋下必須是房間還在對戰中
  const live = { _id: 'RK12', status: 'playing', createdAt: 111, updatedAt: NOW, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], gameState: { id: 'g1', phase: 'main', turn: 4, setupDone: [true, true] } };
  const y = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1800)], rankedPairings: [PAIRING({ status: 'playing' }), PAIRING({ _id: 'o', seasonId: 's0', status: 'playing' })], rooms: [live] });
  const r2 = await manage(y, { action: 'settle', id: 's1' });
  assert.equal(r2.code, 409); assert.match(r2.body.error, /1 場對局/);
  const z = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1800)], rankedPairings: [PAIRING({ _id: 'o', seasonId: 's0', status: 'playing' })] });
  assert.equal((await manage(z, { action: 'settle', id: 's1' })).code, 200);
});

console.log('【F】查玩家');
await T('F1 查玩家：各季資料（含調分紀錄、保留、承接來源）、禁賽、最近對局（勝負與分數變化、可作廢與否）', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900), P(1, 1600, { carriedFrom: 's0', adjustments: [{ at: 1, by: 'a', from: 1, to: 2, reason: 'r' }] }), P(2, 1500)],
    rankedBans: [{ _id: 'p1@x.com', active: true, reason: 'x' }] });
  x.__cfg = CFGV;
  await scoreOne(x);
  const r = await call(x, ADMIN, 'GET /api/admin/ranked/player', { query: { email: 'P1@X.com' } });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.email, 'p1@x.com');
  assert.deepEqual(r.body.players.map((p) => p.seasonId).sort(), ['s0', 's1']);
  const cur = r.body.players.find((p) => p.seasonId === 's1');
  assert.equal(cur.carriedFrom, 's0'); assert.equal(cur.adjustments.length, 1); assert.ok(Number.isInteger(cur.ver));
  assert.equal(r.body.ban.active, true);
  assert.equal(r.body.recent.length, 1);
  assert.equal(r.body.recent[0].opponent, 'p2@x.com');
  assert.equal(r.body.recent[0].match.status, 'scored'); assert.equal(r.body.recent[0].match.won, true);
  assert.equal(r.body.recent[0].match.before, 1600);
  assert.equal((await call(x, ADMIN, 'GET /api/admin/ranked/player', { query: { email: 'x' } })).code, 400);
  assert.equal((await call(x, U(1), 'GET /api/admin/ranked/player', { query: { email: 'p1@x.com' } })).code, 403);
});

console.log('【G】衝突處置的退回仍是同一份算法（抽出 _rkDeltaSet 後行為不變）');
await T('G1 衝突處置 revert 與作廢共用 _rkDeltaSet（判準只有一份，Rule 38）；原本的就地算式不再出現在 _rkResolveConflict', async () => {
  const fn = (name) => { const a = source.indexOf('function ' + name + '('); assert.ok(a > 0, '找不到 ' + name); const e = eolFind(source, '\n    }\n', a); return source.slice(a, e ? e.index : a); };
  assert.match(fn('_rkResolveConflict'), /_rkDeltaSet\(m, i, cur, want, mark, cfg, nowMs\)/);
  assert.ok(!/const dR = pl\.set\.rating/.test(fn('_rkResolveConflict')), '_rkResolveConflict 仍留著就地算式');
  assert.match(fn('_rkVoidScored'), /_rkDeltaSet\(m, i, cur, false, mark, cfg, nowMs, \{ keepDaily: true \}\)/);
});


console.log('【R】審查補修（Opus 審查 P1／P2／P3）');
await T('R1 已接受配對後才被禁賽 ⇒ 配對立刻取消、對手回佇列；之後逾時掃除也不會把被禁賽的人放回佇列，新來的人只配到對手', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500)] });
  assert.equal((await rjoin(x, 1)).code, 200); assert.equal((await rjoin(x, 2)).code, 200);
  const m = [...x.api._rqMatches.values()][0];
  assert.ok(m && m.phase === 'accept', '前置：配到對手');
  await call(x, U(1), 'POST /api/ranked-match/accept', { body: { matchId: m.id, accept: true } });
  const b = await manage(x, { action: 'ban', email: 'p1@x.com', reason: '刷分' });
  assert.equal(b.code, 200); assert.equal(b.body.cancelledMatches, 1);
  assert.equal(m.phase, 'cancelled');
  assert.ok(!x.api._rqQueue.has('u1') && x.api._rqQueue.has('u2'), '被禁賽的人移出、對手回佇列');
  x.api._rqSweep(Date.now() + 20000);   // 接受期限（15 秒）已過
  assert.ok(!x.api._rqQueue.has('u1'), '逾時掃除不可把被禁賽的人放回佇列');
  assert.equal((await rjoin(x, 3)).code, 200);
  const m2 = [...x.api._rqMatches.values()].find((v) => v !== m);
  assert.ok(m2, '新來的人要配到對手');
  assert.deepEqual([m2.a.email, m2.b.email].sort(), ['p2@x.com', 'p3@x.com']);
});
await T('R2 作廢中途中斷（玩家已退、比賽旗標還沒寫）、之後先作廢了別場 ⇒ 重按原本那場不可再退一次', async () => {
  let armed = false;
  const fault = async (name, op, f, phase, upd) => {
    if (armed && name === 'rankedMatches' && op === 'updateOne' && phase === 'before' && f && f._id === 'pr1' && upd && upd.$set && upd.$set.appliedA === false) { armed = false; throw new Error('斷線'); }
  };
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1550), P(3, 1500)] }, { fault });
  x.__cfg = CFGV;
  await scoreOne(x, 'pr1', 0);
  await scoreOne(x, 'pr2', 0, { roomCode: 'RK13', b: { email: 'p3@x.com' }, seatEmails: ['p1@x.com', 'p3@x.com'] });
  armed = true;
  assert.equal((await manage(x, { action: 'void', matchId: 'pr1', reason: 'r' })).code, 500);
  assert.equal((await manage(x, { action: 'void', matchId: 'pr2', reason: 'r' })).code, 200);
  assert.equal((await manage(x, { action: 'void', matchId: 'pr1', reason: 'r' })).code, 200);
  const p1 = pl(x, 'p1@x.com');
  assert.deepEqual([p1.games, p1.wins, p1.losses], [20, 10, 10], 'p1 被退兩次：' + JSON.stringify([p1.games, p1.wins, p1.losses]));
  assert.ok(Math.abs(p1.rating - 1600) < 0.05, 'p1 分數 ' + p1.rating);
});
await T('R3 季末結算：卡住的舊對局（房間已不在）先替它結算（作廢）再保存排名；房間還在對戰中 ⇒ 擋下並列出房號', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1800)], rankedPairings: [PAIRING({ status: 'playing' })], rooms: [] });
  const r = await manage(x, { action: 'settle', id: 's1' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(x.data.rankedPairings[0].status, 'void');
  const y = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1800)], rankedPairings: [PAIRING({ status: 'playing' })],
    rooms: [{ _id: 'RK12', status: 'playing', createdAt: 111, updatedAt: NOW, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], gameState: { id: 'g1', phase: 'main', turn: 4, setupDone: [true, true] } }] });
  const r2 = await manage(y, { action: 'settle', id: 's1' });
  assert.equal(r2.code, 409); assert.match(r2.body.error, /RK12/);
  assert.notEqual(y.data.rankedSeasons[0].settled, true);
});
await T('R4 上一季還沒結算 ⇒ 不能建立新賽季；結算後可以（第一季不受限）', async () => {
  const mk = (settled) => loadX({ rankedConfig: [CFG()], rankedSeasons: [ended({ settled })] });
  const body = { action: 'create', name: '第二季', startAt: NOW + 60000, endAt: NOW + 86400000 * 30 };
  const x = mk(false);
  const r = await call(x, ADMIN, 'POST /api/admin/ranked/seasons', { body });
  assert.equal(r.code, 400); assert.match(r.body.error, /還沒結算/);
  assert.equal((await call(mk(true), ADMIN, 'POST /api/admin/ranked/seasons', { body })).code, 200);
  assert.equal((await call(loadX({ rankedConfig: [CFG()], rankedSeasons: [] }), ADMIN, 'POST /api/admin/ranked/seasons', { body })).code, 200);
});
await T('R5 已結算的賽季封存：作廢、調分、處置衝突都拒絕，分數不變', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1550)] });
  x.__cfg = CFGV;
  const m = await scoreOne(x);
  const before = pl(x, 'p1@x.com').rating;
  x.data.rankedSeasons[0].settled = true;
  x.data.rankedMatches.push({ _id: 'cf', status: 'conflict', seasonId: 's1', plan: [], a: 'p1@x.com', b: 'p2@x.com' });
  assert.equal((await manage(x, { action: 'void', matchId: m._id, reason: 'r' })).code, 409);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1800, reason: 'r', ver: pl(x, 'p1@x.com').ver })).code, 409);
  assert.equal((await call(x, ADMIN, 'POST /api/admin/ranked/conflicts', { body: { action: 'release', matchId: 'cf' } })).code, 409);
  assert.equal(pl(x, 'p1@x.com').rating, before);
});
await T('R6 衝突處置「補上」走增量路徑（_rkDeltaSet want=true）：場數＋1、從這場開始算當天額度、刷新最高階級', async () => {
  let x;
  const fault = async (name, op, f, phase) => {
    if (name === 'rankedPlayers' && op === 'updateOne' && phase === 'before' && f && f._id === 's1__p2@x.com' && f.ver === 3) x.data.rankedPlayers.find((p) => p._id === f._id).ver = 4;   // 模擬同時有別場改了 p2
  };
  x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600), P(2, 1640)] }, { fault });
  x.__cfg = CFGV;
  const pairing = PAIRING({ _id: 'pc' });
  x.data.rankedPairings = [{ ...pairing }];
  await x.api._rkApplyResult(pairing, 1, { gameId: 'g-pc', winReason: '拿完獎賞卡', finalTurn: 8 }, CFGV, NOW);
  const m = x.data.rankedMatches.find((d) => d._id === 'pc');
  assert.equal(m.status, 'conflict', '前置：衝突');
  const r = await call(x, ADMIN, 'POST /api/admin/ranked/conflicts', { body: { action: 'finish', matchId: 'pc' } });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.ok(r.body.inexact && r.body.inexact.b, '增量路徑要回報近似欄位');
  const p2 = pl(x, 'p2@x.com');
  assert.equal(p2.games, 21); assert.equal(p2.wins, 11);
  assert.equal(p2.daily && p2.daily.n, 1, '當天額度從這場開始算');
  assert.equal(p2.peakTier, 2, '勝後分數到黃金要刷新最高階級：' + p2.rating);
});
await T('R7 只有別季的衝突、別季的未結算對局 ⇒ 不擋本季結算；排名照 leaderboardSize 截斷', async () => {
  const players = Array.from({ length: 12 }, (_, i) => P(i + 1, 1500 + i * 10));
  const x = loadX({ rankedConfig: [CFG({ leaderboardSize: 10 })], rankedSeasons: [ended()], rankedPlayers: players,
    rankedMatches: [{ _id: 'c0', status: 'conflict', seasonId: 's0' }], rankedPairings: [PAIRING({ _id: 'o', seasonId: 's0', status: 'playing' })] });
  const r = await manage(x, { action: 'settle', id: 's1' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const st = x.data.rankedSeasons[0].standings;
  assert.equal(st.length, 10); assert.equal(st[0].email, 'p12@x.com'); assert.equal(st[9].email, 'p3@x.com');
});
await T('R8 同一季打第二場不再找上一季（上一季 id 有快取）；調分同步排隊中的分數；調分寫入當下 ver 被改 ⇒ 409 不蓋掉', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900)] });
  x.__cfg = CFGV;
  await scoreOne(x, 'pa');
  const c0 = x.calls.filter((c) => c === 'rankedSeasons.find').length;
  await scoreOne(x, 'pb');
  assert.equal(x.calls.filter((c) => c === 'rankedSeasons.find').length, c0, '第二場又讀了賽季');
  const y = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1500)] });
  assert.equal((await rjoin(y, 1)).code, 200);
  assert.equal((await manage(y, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1777, reason: 'r', ver: 3 })).code, 200);
  assert.equal(y.api._rqQueue.get('u1').rating, 1777);
  let z;
  const fault = async (name, op, f, phase, upd) => {
    if (name === 'rankedPlayers' && op === 'updateOne' && phase === 'before' && upd && upd.$set && upd.$set.adjustments) z.data.rankedPlayers[0].ver = 9;
  };
  z = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1500)] }, { fault });
  assert.equal((await manage(z, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'r', ver: 3 })).code, 409);
  assert.equal(z.data.rankedPlayers[0].rating, 1500);
});

await T('R9 排隊途中（讀上一季起始分時）被管理員禁賽 ⇒ 入列前的同步檢查擋下，不會進佇列', async () => {
  let x, fired = false;
  const fault = async (name, op, f, phase) => {
    if (!fired && name === 'rankedSeasons' && op === 'find' && phase === 'before' && f && f.startAt && f.startAt.$lt) {
      fired = true;
      const r = await manage(x, { action: 'ban', email: 'p1@x.com', reason: '途中禁賽' });
      assert.equal(r.code, 200);
    }
  };
  x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S0, S1], rankedPlayers: [P0(1, 1900)] }, { fault });
  const j = await rjoin(x, 1);
  assert.ok(fired, '前置：途中有觸發禁賽');
  assert.equal(j.code, 403); assert.equal(j.body.code, 'ranked-banned');
  assert.ok(!x.api._rqQueue.has('u1'));
});
await T('R10 建季：任何一個更早的賽季沒結算都擋（倒著插入更早的賽季也繞不過）', async () => {
  const old = { _id: 's-1', name: '第負一季', startAt: NOW - 86400000 * 200, endAt: NOW - 86400000 * 100, endedEarly: false };
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [old, ended({ settled: true })] });
  const r = await call(x, ADMIN, 'POST /api/admin/ranked/seasons', { body: { action: 'create', name: '第二季', startAt: NOW + 60000, endAt: NOW + 86400000 * 30 } });
  assert.equal(r.code, 400); assert.match(r.body.error, /第負一季/);
});
await T('R11 結算時替卡住的對局結算後產生了新的衝突 ⇒ 不結算，請先處置', async () => {
  let x;
  const fault = async (name, op, f, phase) => {
    if (name === 'rankedPlayers' && op === 'updateOne' && phase === 'before' && f && f._id === 's1__p2@x.com' && f.ver === 3) x.data.rankedPlayers.find((p) => p._id === f._id).ver = 4;
  };
  const room = { _id: 'RK12', status: 'ended', createdAt: 111, updatedAt: NOW, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }],
    gameState: { id: 'g1', phase: 'game-over', winner: 0, turn: 6, winReason: '拿完獎賞卡', setupDone: [true, true] } };
  x = loadX({ rankedConfig: [CFG()], rankedSeasons: [ended()], rankedPlayers: [P(1, 1600), P(2, 1550)], rankedPairings: [PAIRING({ status: 'playing' })], rooms: [room] }, { fault });
  const r = await manage(x, { action: 'settle', id: 's1' });
  assert.equal(x.data.rankedMatches.find((m) => m._id === 'pr1').status, 'conflict', '前置：結算產生衝突');
  assert.equal(r.code, 409); assert.match(r.body.error, /衝突/);
  assert.notEqual(x.data.rankedSeasons[0].settled, true);
});
await T('R12 調分：舊資料沒有 ver（null）時帶 null 才能調；帶 0 視為資料已變動', async () => {
  const mk = () => loadX({ rankedConfig: [CFG()], rankedSeasons: [S1], rankedPlayers: [P(1, 1600, { ver: undefined })] });
  const x = mk();
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'r', ver: 0 })).code, 409);
  assert.equal((await manage(x, { action: 'adjust', seasonId: 's1', email: 'p1@x.com', rating: 1700, reason: 'r', ver: null })).code, 200);
  assert.equal(pl(x, 'p1@x.com').ver, 1);
});
await T('R13 禁賽歷史：禁賽 → 解除 → 再禁賽，前兩次的狀態都留在 history', async () => {
  const x = loadX({ rankedConfig: [CFG()], rankedSeasons: [S1] });
  for (const [action, reason] of [['ban', '第一次'], ['unban', '申訴'], ['ban', '再犯']]) assert.equal((await manage(x, { action, email: 'p1@x.com', reason })).code, 200);
  const b = x.data.rankedBans.find((d) => d._id === 'p1@x.com');
  assert.equal(b.active, true); assert.equal(b.reason, '再犯');
  assert.deepEqual(b.history.map((h) => [h.active, h.reason, h.liftReason]), [[true, '第一次', null], [false, '第一次', '申訴']]);
});
// 註：_rqRequeue 的禁賽檢查是第二層保護——禁賽時已直接取消所有還沒開打的配對（R1），目前沒有流程會走到它（突變等價存活，如實不列）。

console.log('【H】admin 面板');
await T('H1 admin 頁有積分賽分頁（側欄、內容區、載入分支、工作區群組與搜尋別名）', async () => {
  // v6.759（Rule 40）選單改由 ADMIN_PAGES 產生：積分賽一頁四個子分頁，搜尋關鍵字也在同一份設定
  assert.match(adminHtml, /\{ id:'ranked', group:'賽事', label:'積分賽'/); for (const x of ['season', 'rules', 'cases']) assert.ok(adminHtml.includes(`tab:'ranked', part:'${x}'`), x);
  assert.match(adminHtml, /<div id="tab-ranked" class="tab-content"/);
  assert.match(adminHtml, /else if \(currentTab === 'ranked'\) p = loadRankedAdmin\(\);/);
  assert.match(adminHtml, /label:'處置與禁賽'/);
});
await T('H2 面板每個功能都接到伺服器端點（設定、賽季、結算、排名、衝突、查玩家、調分、作廢、禁賽、解除）', async () => {
  const a = adminHtml.indexOf('// >>> v199-ranked-admin-ui'), b = adminHtml.indexOf('// <<< v199-ranked-admin-ui');
  assert.ok(a > 0 && b > a, '找不到面板區塊');
  const ui = adminHtml.slice(a, b);
  for (const s of ["api('/api/admin/ranked/config')", "api('/api/admin/ranked/config', { method:'POST'", "api('/api/admin/ranked/seasons')",
    "action:'create'", "action:'rename'", "action:'end'", "action:'settle'", "'/api/admin/ranked/standings?id='", "api('/api/admin/ranked/conflicts')",
    "'/api/admin/ranked/player?email='", "action:'adjust'", "action:'void'", "action:'ban'", "action:'unban'", "api('/api/admin/ranked/bans')"]) {
    assert.ok(ui.includes(s), '面板缺少：' + s);
  }
  for (const f of ['loadRankedAdmin', 'rkSaveConfig', 'rkSeasonCreate', 'rkSeasonSettle', 'rkResolve', 'rkPlayerLookup', 'rkAdjust', 'rkVoid', 'rkBan', 'rkUnban'])
    assert.ok(ui.includes('window.' + f + ' = async function'), '缺 window.' + f);
  assert.ok(!/onclick="[^"]*\('\$\{/.test(ui), '內嵌事件不可把 Email／id 直接拼進字串（改用 data 屬性）');
});
await T('H3 面板設定表單的檢查（實跑 rkParseWindows／rkCollectConfig）：時段格式、測試名單 Email、門檻遞增', async () => {
  const a = adminHtml.indexOf('// >>> v199-ranked-admin-ui'), b = adminHtml.indexOf('// <<< v199-ranked-admin-ui');
  const ui = adminHtml.slice(a, b);
  const fields = {};
  const doc = { getElementById: (id) => fields[id] || null };
  const mk = new Function('document', 'escapeHtml', 'api', 'window', ui + '\nreturn { rkParseWindows, rkCollectConfig, rkAdm };');
  const M = mk(doc, (s) => String(s), async () => ({}), {});
  assert.deepEqual(M.rkParseWindows('0123456 10:00-03:00\n06 12:00-23:59'), [{ days: [0, 1, 2, 3, 4, 5, 6], start: '10:00', end: '03:00' }, { days: [0, 6], start: '12:00', end: '23:59' }]);
  assert.throws(() => M.rkParseWindows('7 10:00-03:00'), /格式/);
  assert.throws(() => M.rkParseWindows(''), /至少/);
  M.rkAdm.cfg = { tiers: [{ name: '青銅', min: 0 }, { name: '白銀', min: 1500 }] };
  const set = (id, v) => { fields['rk-' + id] = typeof v === 'boolean' ? { checked: v } : { value: String(v) }; };
  set('f-enabled', false); set('f-testers', 'A@x.com\nb@x.com, a@x.com'); set('f-windows', '0123456 10:00-03:00');
  for (const [k, v] of Object.entries({ placementGames: 5, dailyScoredCap: 30, pairDailyScoredCap: 3, dayResetHour: 0, seasonResetRatio: 0.5, leaderboardSize: 100, boardMinGames: 10, baseGain: 30, loseGain: 30, gapWeight: 25, matchRange: 100, matchRangeStep: 50, matchRangeMax: 400, repeatMinutes: 15, repeatLimit: 2, clockMinutes: 15, idleMinutes: 3, setupMinutes: 3, setupBothMinutes: 5, fleeCooldownSec: 0,
    rewardSiteChampion: 60, rewardSiteRunnerUp: 40, rewardSiteTop4: 20, rewardCommChampion: 20, rewardCommRunnerUp: 0, rewardCommTop4: 0, rewardMinPlayersSite: 8, rewardMinPlayersComm: 8, rewardSeasonCap: 200, decayFloor: 1950, decayGraceDays: 3, decayPerDay: 30, boardIdleDays: 0 })) set('f-' + k, v);
  for (const k of ['blockSameIp', 'showOppTier', 'showOppRating', 'reportButton', 'keepPrevSeasonFrames', 'clockEnabled', 'tournRewardEnabled', 'saveReplays', 'decayEnabled']) set('f-' + k, false);   // v6.762 多 saveReplays
  set('t-name-0', '青銅'); set('t-min-0', 0); set('t-frame-0', ''); set('t-name-1', '白銀'); set('t-min-1', 1500); set('t-frame-1', '');
  const c = M.rkCollectConfig();
  assert.deepEqual(c.testers, ['a@x.com', 'b@x.com']);
  assert.equal(c.blockSameIp, false); assert.equal(c.seasonResetRatio, 0.5);
  // ⭐v6.779 Rule 40：面板增加兩個欄位，測試表單也一併帶入。
  if (ui.includes('repeatMinutes')) assert.deepEqual([c.repeatMinutes, c.repeatLimit], [15, 2]);
  set('t-min-1', 0);
  assert.throws(() => M.rkCollectConfig(), /遞增/);
  set('t-min-1', 1500); set('f-testers', 'bad-email');
  assert.throws(() => M.rkCollectConfig(), /Email/);
});

await T('H4 真 admin 頁實跑（Playwright）：320／1280 寬打開積分賽分頁、查玩家，各區都有內容、不超出視窗、沒有錯誤、不發任何寫入', async () => {
  if (headFail) throw new Error('v6.708 沒有積分賽分頁');
  const browser = await pwLaunch('v6709 積分賽管理分頁');
  if (!browser) return;
  try {
    for (const width of [320, 1280]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
      const p = await ctx.newPage();
      try {
        const f = await mountWorkspace(p, ROOT);
        // v6.759（Rule 40）三個子分頁同一次載入：規則設定／賽季／處置；每一頁都要看得到自己的區塊、都不超出視窗
        const fits = async () => { const z = await p.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth })); assert.ok(z.s <= z.w, width + ' 寬超出視窗 ' + JSON.stringify(z)); };
        await openWorkspaceTab(p, 'ranked/rules');
        await p.locator('#rk-f-enabled').waitFor(); await fits();
        await openWorkspaceTab(p, 'ranked/season');
        await p.locator('#rk-seasons table').waitFor();
        assert.equal(await p.locator('#rk-seasons tbody tr').count(), 2);
        assert.equal(await p.locator('#rk-seasons button', { hasText: '最終排名' }).count(), 1, '已結算的賽季要有最終排名');
        assert.equal(await p.locator('#rk-seasons button', { hasText: '提早結束' }).count(), 1, '進行中的賽季要能提早結束');
        await fits(); await openWorkspaceTab(p, 'ranked/cases');
        await p.locator('#rk-conflicts button', { hasText: '撤銷' }).waitFor();
        await p.locator('#rk-bans button', { hasText: '查看' }).click();
        await p.locator('#rk-player table').first().waitFor();
        assert.equal(await p.locator('#rk-player button', { hasText: '調分' }).count(), 1);
        assert.equal(await p.locator('#rk-player button', { hasText: '禁賽' }).count(), 1);
        const size = await p.evaluate(() => ({ w: document.documentElement.clientWidth, s: document.documentElement.scrollWidth }));
        assert.ok(size.s <= size.w, width + ' 寬超出視窗 ' + JSON.stringify(size));
        assert.deepEqual(f.state.pageerrors, []); assert.deepEqual(f.state.unknown, []); assert.deepEqual(f.state.mutations, []);
        assert.ok(f.state.reads.some((r) => r.path === '/api/admin/ranked/player' && r.query.includes('email=')), '查玩家沒有送出');
      } finally { await ctx.close(); }
    }
  } finally { await browser.close(); }
});

console.log('【Z】停用時零負擔');
await T('Z1 總開關關、測試名單空 ⇒ 狀態頁不讀禁賽、不讀上一季（玩家端除了既有的一次設定讀取之外零 DB）', async () => {
  const x = loadX({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: [] } }], rankedSeasons: [S0, S1] });
  const r = await call(x, U(1), 'GET /api/ranked/status');
  assert.equal(r.body.visible, false);
  assert.ok(x.calls.every((c) => c === 'rankedConfig.findOne'), x.calls.join(','));
});

if (headFail) console.log('HEAD-FAIL（v6.708）紅：' + (failed.join('、') || '無'));
console.log(`\n=== v6.709 積分賽管理：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
