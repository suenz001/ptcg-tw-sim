#!/usr/bin/env node
// v6.712（server v2.01／admin v1.96，hidden）積分賽賽季：手動開始／結束、刪除賽季。
//   站長要求（2026-12-10）：可以建立「不指定開始和結束時間」的賽季——按一下立刻開始，按「結束賽季」才結束；
//   賽季可以刪除，打過的也可以（連同本季所有配對、對局、玩家積分一起刪，無法復原）。
//   A 手動開始：開始＝現在、立刻是目前賽季；結束沿用 end 動作；重疊與「更早的賽季都要已結算」照樣檢查。
//   B 刪除：名稱要完全相同；進行中要先結束；還有沒結束的配對要拒絕；只刪這一季的資料（別季、禁賽名單不動）；留刪除紀錄。
//   C admin 頁：按鈕接線（實跑 admin 頁的函式，替身 api／prompt／confirm）。
//   --src-base：用 v6.711（76c901c8）的伺服器與 admin 頁跑同一批案例（HEAD-FAIL），斷言應紅的每一條都紅。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN, NOW, U, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '76c901c8';   // v6.711
const headFail = process.argv.includes('--src-base');
const rd = (rel) => {
  if (!headFail) return readFileSync(join(ROOT, rel), 'utf8');
  const r = readBaseBlob(ROOT, BASE_SHA, rel);
  if (!r.ok) { shallowSkip('v6.712 HEAD-FAIL', '缺 v6.711 的 Git 物件'); process.exit(0); }
  return r.out;
};
const source = normEol(rd('oracle-admin/server_admin_patch.js'));
const HTML = normEol(rd('oracle-admin/admin.html'));

let pass = 0, fail = 0;
const failed = [];
async function T(name, fn) {
  try { await fn(); pass++; console.log('  PASS', name); }
  catch (e) { fail++; failed.push(name.split(' ')[0]); console.log('  FAIL', name, '::', String(e && e.message).split('\n')[0]); }
}
const CFG = { _id: 'main', config: { enabled: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } };
const S0 = { _id: 's0', name: '第零季', startAt: NOW - 86400000 * 60, endAt: NOW - 86400000 * 2, endedEarly: false, settled: true };
const S1 = { _id: 's1', name: '測試季', startAt: NOW - 86400000, endAt: NOW + 86400000 * 30, endedEarly: false, settled: false };
const PL = (sid, n) => ({ _id: sid + '__p' + n + '@x.com', seasonId: sid, email: 'p' + n + '@x.com', rating: 1600, rd: 80, vol: 0.06, games: 5, ver: 1 });
function loadX(seed) {
  let who = null;
  const x = loadRanked(source, seed, { identity: async () => who });
  x.call = async (u, key, body = {}, query = {}) => {
    const h = x.routes[key];
    if (!h) throw new Error('沒有這條路由：' + key);
    who = u ? { uid: u.uid, email: u.email, verified: true, emailVerified: true } : { error: '需要登入', code: 401 };
    const res = { code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } };
    await h({ body, query, headers: { authorization: 'Bearer x' } }, res);
    return res;
  };
  return x;
}
const seasons = (x, body) => x.call(ADMIN, 'POST /api/admin/ranked/seasons', body);

console.log('【A】手動開始／結束');
await T('A1 ★不設時間、按一下立刻開始：開始＝現在、標記 openEnded、立刻成為目前賽季（玩家狀態頁看得到）', async () => {
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [S0] });
  const r = await seasons(x, { action: 'create', name: '手動季', openEnded: true });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const s = x.data.rankedSeasons.find((d) => d.name === '手動季');
  assert.ok(s && s.openEnded === true, '沒有 openEnded');
  assert.ok(Math.abs(s.startAt - Date.now()) < 5000, '開始時間不是現在');
  assert.ok(s.endAt > Date.UTC(9000, 0, 1), '結束時間應該遠到不會到');
  const st = await x.call(U(1), 'GET /api/ranked/status');
  assert.equal(st.body.season && st.body.season.name, '手動季', '狀態頁沒有拿到目前賽季');
});
await T('A2 ★按「結束賽季」（end）⇒ 立刻結束，之後可以結算', async () => {
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [S0] });
  await seasons(x, { action: 'create', name: '手動季', openEnded: true });
  const s = x.data.rankedSeasons.find((d) => d.name === '手動季');
  const r = await seasons(x, { action: 'end', id: s._id });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  const s2 = x.data.rankedSeasons.find((d) => d._id === s._id);
  assert.equal(s2.endedEarly, true); assert.ok(s2.endAt <= Date.now() + 1000);
  const st = await x.call(U(1), 'GET /api/ranked/status');
  assert.ok(!st.body.season, '結束後還是目前賽季');
  const settle = await x.call(ADMIN, 'POST /api/admin/ranked/manage', { action: 'settle', id: s._id });
  assert.equal(settle.code, 200, JSON.stringify(settle.body));
});
await T('A3 手動開始一樣要遵守：更早的賽季沒結算 ⇒ 拒絕；和進行中的賽季重疊 ⇒ 拒絕；名稱必填', async () => {
  const x1 = loadX({ rankedConfig: [CFG], rankedSeasons: [{ ...S0, settled: false }] });
  assert.equal((await seasons(x1, { action: 'create', name: '手動季', openEnded: true })).code, 400, '更早的沒結算應拒絕');
  const x2 = loadX({ rankedConfig: [CFG], rankedSeasons: [S0, S1] });
  const r2 = await seasons(x2, { action: 'create', name: '手動季', openEnded: true });
  assert.equal(r2.code, 400); assert.ok(/重疊|結算/.test(r2.body.error), r2.body.error);
  const x3 = loadX({ rankedConfig: [CFG], rankedSeasons: [S0] });
  assert.equal((await seasons(x3, { action: 'create', name: '  ', openEnded: true })).code, 400);
});
await T('A4 一般建立（指定起訖）行為不變；openEnded 不是 true 時照樣要時間', async () => {
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [S0] });
  assert.equal((await seasons(x, { action: 'create', name: '一般季', openEnded: 'yes' })).code, 400, 'openEnded 只認 true');
  const r = await seasons(x, { action: 'create', name: '一般季', startAt: NOW + 60000, endAt: NOW + 86400000 });
  assert.equal(r.code, 200);
  const s = x.data.rankedSeasons.find((d) => d.name === '一般季');
  assert.equal(s.openEnded, undefined); assert.equal(s.endAt, NOW + 86400000);
});

console.log('【B】刪除賽季');
function seedFull(extraSeason = {}) {
  const s1 = { ...S1, endedEarly: true, endAt: NOW - 1000, ...extraSeason };
  return {
    rankedConfig: [CFG], rankedSeasons: [S0, s1],
    rankedPlayers: [PL('s0', 1), PL('s0', 2), PL('s1', 1), PL('s1', 2), PL('s1', 3)],
    rankedMatches: [{ _id: 'm0', seasonId: 's0', status: 'scored' }, { _id: 'm1', seasonId: 's1', status: 'scored' }, { _id: 'm2', seasonId: 's1', status: 'reverted' }],
    rankedPairings: [{ _id: 'q0', seasonId: 's0', status: 'done' }, { _id: 'q1', seasonId: 's1', status: 'done' }, { _id: 'q2', seasonId: 's1', status: 'void' }],
    rankedBans: [{ _id: 'p9@x.com', active: true }],
  };
}
await T('B1 ★打過的賽季可以刪：本季玩家、對局、配對、賽季本身全刪；別季與禁賽名單不動；留刪除紀錄', async () => {
  const x = loadX(seedFull());
  const r = await seasons(x, { action: 'delete', id: 's1', confirmName: '測試季' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.counts, { players: 3, matches: 2, pairings: 2 });
  assert.ok(!x.data.rankedSeasons.some((d) => d._id === 's1'), '賽季沒刪');
  assert.ok(!x.data.rankedPlayers.some((d) => d.seasonId === 's1') && x.data.rankedPlayers.filter((d) => d.seasonId === 's0').length === 2, '玩家刪錯');
  assert.deepEqual(x.data.rankedMatches.map((d) => d._id), ['m0']);
  assert.deepEqual(x.data.rankedPairings.map((d) => d._id), ['q0']);
  assert.equal(x.data.rankedBans.length, 1, '禁賽名單不可以動');
  const log = x.data.rankedConfig[0].deletedSeasons;
  assert.ok(log && log[0].id === 's1' && log[0].by === ADMIN.email && log[0].counts.players === 3, '沒有刪除紀錄');
});
await T('B2 ★名稱不符（含沒填、前後空白）⇒ 不刪任何東西', async () => {
  for (const confirmName of [undefined, '', '測試', ' 測試季', '測試季 ']) {
    const x = loadX(seedFull());
    const r = await seasons(x, { action: 'delete', id: 's1', confirmName });
    assert.equal(r.code, 400, String(confirmName));
    assert.equal(x.data.rankedPlayers.length, 5); assert.equal(x.data.rankedSeasons.length, 2);
  }
});
await T('B3 ★進行中的賽季不能刪（要先結束）；未開始的可以直接刪', async () => {
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [S0, S1], rankedPlayers: [PL('s1', 1)] });
  const r = await seasons(x, { action: 'delete', id: 's1', confirmName: '測試季' });
  assert.equal(r.code, 409); assert.ok(/結束/.test(r.body.error));
  assert.equal(x.data.rankedPlayers.length, 1);
  const fut = { _id: 'sf', name: '下一季', startAt: NOW + 86400000, endAt: NOW + 86400000 * 9, endedEarly: false };
  const y = loadX({ rankedConfig: [CFG], rankedSeasons: [S0, fut] });
  assert.equal((await seasons(y, { action: 'delete', id: 'sf', confirmName: '下一季' })).code, 200);
});
await T('B4 ★本季還有沒結束的配對（對戰中、結算中、衝突待處置）⇒ 拒絕並列出房號，什麼都不刪', async () => {
  for (const st of ['playing', 'settling', 'conflict']) {
    const seed = seedFull();
    seed.rankedPairings.push({ _id: 'q9', seasonId: 's1', status: st, roomCode: 'RK99' });
    const x = loadX(seed);
    const r = await seasons(x, { action: 'delete', id: 's1', confirmName: '測試季' });
    assert.equal(r.code, 409, st); assert.ok(/RK99/.test(r.body.error), r.body.error);
    if (st === 'conflict') assert.ok(/衝突待處置/.test(r.body.error), '衝突要指引到衝突處置：' + r.body.error);
    assert.equal(x.data.rankedPlayers.length, 5, st + '：不可以先刪一部分');
  }
});
await T('B5 非管理員不能刪；找不到賽季 404', async () => {
  const x = loadX(seedFull());
  assert.equal((await x.call(U(1), 'POST /api/admin/ranked/seasons', { action: 'delete', id: 's1', confirmName: '測試季' })).code, 403);
  assert.equal((await seasons(x, { action: 'delete', id: 'nope', confirmName: 'x' })).code, 404);
  assert.equal(x.data.rankedSeasons.length, 2);
});
await T('B6 刪掉後可以重新建立同名賽季，狀態頁不再有它', async () => {
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [S0] });
  await seasons(x, { action: 'create', name: '測試季', openEnded: true });
  const sid = x.data.rankedSeasons.find((d) => d.name === '測試季')._id;
  await x.call(U(1), 'GET /api/ranked/status');   // 讓目前賽季進快取
  await seasons(x, { action: 'end', id: sid });
  assert.equal((await seasons(x, { action: 'delete', id: sid, confirmName: '測試季' })).code, 200);
  const st = await x.call(U(1), 'GET /api/ranked/status');
  assert.ok(!st.body.season, '刪掉的賽季還在快取裡');
  assert.equal((await seasons(x, { action: 'create', name: '測試季', openEnded: true })).code, 200);
});

await T('B7 ★後面已經有賽季 ⇒ 不准刪（站長裁定：要先刪後面那季）；刪掉後面那季之後就可以刪', async () => {
  const SA = { _id: 'sa', name: 'A季', startAt: NOW - 86400000 * 90, endAt: NOW - 86400000 * 60, endedEarly: false, settled: true };
  const SB = { _id: 'sb', name: 'B季', startAt: NOW - 86400000 * 50, endAt: NOW - 86400000 * 10, endedEarly: false, settled: true };
  const SC = { _id: 'sc', name: 'C季', startAt: NOW - 86400000 * 5, endAt: NOW - 86400000, endedEarly: false, settled: true };
  const x = loadX({ rankedConfig: [CFG], rankedSeasons: [SA, SB, SC], rankedPlayers: [PL('sa', 1), PL('sb', 1), PL('sc', 1)] });
  for (const [id, name] of [['sa', 'A季'], ['sb', 'B季']]) {
    const r = await seasons(x, { action: 'delete', id, confirmName: name });
    assert.equal(r.code, 409, name); assert.ok(/後面已經有賽季/.test(r.body.error), r.body.error);
  }
  assert.equal(x.data.rankedPlayers.length, 3, '被擋下時不可以刪任何東西');
  assert.equal((await seasons(x, { action: 'delete', id: 'sc', confirmName: 'C季' })).code, 200);
  assert.equal((await seasons(x, { action: 'delete', id: 'sb', confirmName: 'B季' })).code, 200);
  assert.deepEqual(x.data.rankedSeasons.map((d) => d._id), ['sa']);
});
await T('B8 配對停在 conflict、但比賽其實已經處置完（封存中途中斷）⇒ 先補封存再刪，不會卡死', async () => {
  const seed = seedFull({ settled: true });
  seed.rankedPairings.push({ _id: 'q8', seasonId: 's1', status: 'conflict', roomCode: 'RK88' });
  seed.rankedMatches.push({ _id: 'q8', seasonId: 's1', status: 'reverted', resolveAction: 'revert', a: 'p1@x.com', b: 'p2@x.com' });
  seed.rankedPlayers = seed.rankedPlayers.map((p) => (p.seasonId === 's1' && p.email !== 'p3@x.com' ? { ...p, holds: ['q8'] } : p));
  seed.rankedPairings.push({ _id: 'q7', seasonId: 's1', status: 'playing', roomCode: 'RK77' });   // 另一場還在打 ⇒ 刪除被拒，但補封存要留著
  const x = loadX(seed);
  const r0 = await seasons(x, { action: 'delete', id: 's1', confirmName: '測試季' });
  assert.equal(r0.code, 409); assert.ok(/RK77/.test(r0.body.error) && !/RK88/.test(r0.body.error), r0.body.error);
  assert.equal(x.data.rankedPairings.find((d) => d._id === 'q8').status, 'void', '補封存沒有生效');
  for (const p of x.data.rankedPlayers.filter((d) => d.seasonId === 's1')) { assert.ok(!(p.holds || []).includes('q8'), '保留沒解除'); assert.equal(p.rating, 1600, '補封存動到分數'); }
  x.data.rankedPairings = x.data.rankedPairings.filter((d) => d._id !== 'q7');
  const r = await seasons(x, { action: 'delete', id: 's1', confirmName: '測試季' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.ok(!x.data.rankedPairings.some((d) => d.seasonId === 's1'));
});
await T('B9 刪除期間占用管理鎖：作廢／調分在刪除進行中會被擋下（409）', async () => {
  let gate; const hold = new Promise((r) => { gate = r; });
  let x;
  x = loadRanked(source, seedFull(), { identity: async () => ({ uid: 'ad', email: ADMIN.email, verified: true, emailVerified: true }),
    fault: async (name, op, f, phase) => { if (name === 'rankedPlayers' && op === 'deleteMany' && phase === 'before') await hold; } });
  const res = () => ({ code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } });
  const r1 = res(), r2 = res();
  const p = x.routes['POST /api/admin/ranked/seasons']({ body: { action: 'delete', id: 's1', confirmName: '測試季' }, headers: { authorization: 'Bearer x' } }, r1);
  await new Promise((r) => setTimeout(r, 5));
  await x.routes['POST /api/admin/ranked/manage']({ body: { action: 'adjust', email: 'p1@x.com', seasonId: 's0', rating: 1700, reason: '測試', ver: 1 }, headers: { authorization: 'Bearer x' } }, r2);
  gate(); await p;
  assert.equal(r1.code, 200, JSON.stringify(r1.body));
  assert.equal(r2.code, 409, '刪除進行中，管理操作應被擋下：' + JSON.stringify(r2.body));
  assert.ok(/另一個管理操作正在進行/.test(r2.body.error), '409 的原因不是管理鎖：' + r2.body.error);
});

await T('B10 ★管理鎖從刪除一開始就占用（查詢期間的調分也被擋）；被拒或 404 之後鎖會釋放', async () => {
  let gate; const hold = new Promise((r) => { gate = r; });
  let pausing = true;
  const x = loadRanked(source, seedFull(), { identity: async () => ({ uid: 'ad', email: ADMIN.email, verified: true, emailVerified: true }),
    fault: async (name, op) => { if (pausing && name === 'rankedSeasons' && op === 'findOne') await hold; } });
  const res = () => ({ code: 200, body: null, status(n) { this.code = n; return this; }, json(o) { this.body = o; return this; } });
  const call = (key, body) => { const r = res(); return x.routes[key]({ body, headers: { authorization: 'Bearer x' } }, r).then(() => r); };
  const p = call('POST /api/admin/ranked/seasons', { action: 'delete', id: 's1', confirmName: '錯的名稱' });
  await new Promise((r) => setTimeout(r, 5));
  const r2 = await call('POST /api/admin/ranked/manage', { action: 'unban', email: 'p9@x.com', reason: '測試' });
  pausing = false; gate();
  const r1 = await p;
  assert.equal(r1.code, 400, '名稱不符應 400');
  assert.equal(r2.code, 409, '刪除查詢期間的管理操作應被擋：' + JSON.stringify(r2.body));
  assert.ok(/另一個管理操作正在進行/.test(r2.body.error), r2.body.error);
  const r3 = await call('POST /api/admin/ranked/manage', { action: 'unban', email: 'p9@x.com', reason: '測試' });
  assert.notEqual(r3.code, 409, '刪除被拒之後鎖沒有釋放：' + JSON.stringify(r3.body));
  const r4 = await call('POST /api/admin/ranked/seasons', { action: 'delete', id: 'nope', confirmName: 'x' });
  assert.equal(r4.code, 404);
  const r5 = await call('POST /api/admin/ranked/manage', { action: 'unban', email: 'p9@x.com', reason: '測試' });
  assert.notEqual(r5.code, 409, '404 之後鎖沒有釋放');
});

console.log('【C】admin 頁');
function adminFns() {
  const a = HTML.indexOf('// >>> v196-ranked-season-manual'), b = HTML.indexOf('// <<< v196-ranked-season-manual');
  assert.ok(a > 0 && b > a, '找不到 admin 頁的 v196 區塊');
  return HTML.slice(a, b);
}
function runAdmin({ promptAns = null, confirmAns = true, name = '手動季' } = {}) {
  const calls = [], msgs = [];
  const els = { 'new-name': { value: name } };
  const window = {};
  const rkAdm = { busy: false, seasons: [{ _id: 's1', name: '測試季' }] };
  const api = async (url, o) => { calls.push({ url, body: o && o.body ? JSON.parse(o.body) : null }); return { rankedApi: 1, ok: true, counts: { players: 3, matches: 2, pairings: 2 } }; };
  window.rkLoadSeasons = async () => {};
  const rkSeasonPost = async (body) => { calls.push({ url: 'post', body }); };
  new Function('window', 'rkAdm', 'rkEl', 'rkMsg', 'rkBusy', 'rkCheck', 'api', 'confirm', 'prompt', 'rkSeasonPost', adminFns())(
    window, rkAdm, (k) => els[k], (k, t) => msgs.push(t), () => {}, (d) => d, api, () => confirmAns, () => promptAns, rkSeasonPost);
  return { window, calls, msgs };
}
await T('C1 ★「立即開始」送 { action:create, name, openEnded:true }，不送時間', async () => {
  const p = runAdmin();
  await p.window.rkSeasonStartNow();
  assert.deepEqual(p.calls[0].body, { action: 'create', name: '手動季', openEnded: true });
  const q = runAdmin({ confirmAns: false }); await q.window.rkSeasonStartNow(); assert.equal(q.calls.length, 0, '取消也送出了');
  const r = runAdmin({ name: ' ' }); await r.window.rkSeasonStartNow(); assert.equal(r.calls.length, 0, '沒有名稱也送出了');
});
await T('C2 ★「刪除」要輸入完全相同的名稱才送出，送出時帶 confirmName', async () => {
  const p = runAdmin({ promptAns: '測試季' });
  await p.window.rkSeasonDelete('s1');
  assert.deepEqual(p.calls[0].body, { action: 'delete', id: 's1', confirmName: '測試季' });
  assert.ok(/已刪除/.test(p.msgs.join('|')));
  for (const ans of [null, '測試', '測試季 ']) { const q = runAdmin({ promptAns: ans }); await q.window.rkSeasonDelete('s1'); assert.equal(q.calls.length, 0, '輸入「' + ans + '」也刪了'); }
});
await T('C3 賽季列表：手動結束的賽季顯示「手動結束」與「■ 結束賽季」；進行中不顯示刪除、結束後才有；後台版本標示一致', () => {
  assert.ok(/s\.openEnded && !ended \? '手動結束'/.test(HTML), '起訖欄沒有「手動結束」');
  assert.ok(/s\.openEnded \? '■ 結束賽季' : '提早結束'/.test(HTML));
  assert.ok(/if \(ended \|\| s\.startAt > now\) btns\.push\(`<button data-id="\$\{id\}" onclick="rkSeasonDelete/.test(HTML), '刪除鈕條件不對');
  assert.ok(HTML.includes('<button onclick="rkSeasonStartNow()">'), '沒有「立即開始」鈕');
  // Rule 40：此處確認管理後台版本標示可見且一致，後續版本不必為賽季測試重釘版本字面。
  const title = HTML.match(/<title>PTCG Oracle Admin (v\d+\.\d+)<\/title>/);
  assert.ok(title && HTML.includes('<span class="small">' + title[1] + '</span></h1>'));
});

console.log(`\n${pass} PASS / ${fail} FAIL` + (fail ? '（紅：' + failed.join('、') + '）' : ''));
if (headFail) {
  const MUST = ['A1', 'A2', 'B1', 'B3', 'B4', 'B6', 'B7', 'B8', 'B9', 'B10', 'C1', 'C2', 'C3'];
  const green = MUST.filter((k) => !failed.includes(k));
  console.log('HEAD-FAIL 模式（v6.711）：' + (green.length ? '⚠ 應紅卻綠：' + green.join('、') : '應紅的 ' + MUST.length + ' 條全紅'));
  process.exit(green.length ? 1 : 0);
}
process.exit(fail ? 1 : 0);
