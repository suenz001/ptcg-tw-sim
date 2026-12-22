#!/usr/bin/env node
// v6.748 守衛：Sol 6.2 複審 v6.745 的 3×P2＋1×P3（計時那一項的實跑在 test-v6745 B18）
//   A 資料庫故障退避　B 外框重驗途中改設定　C 名片外框狀態回傳　D HEAD-FAIL 與突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, ME, ADMIN, noEmail } from './lib/ranked-player-harness-v6743.mjs';
import { CFG_OPEN, SEASON, NOW } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'e1d4df48bc8646fcbfe0f79b8b55d1c786c5f071';   // v6.747
const SRC = readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8').replace(/\r\n/g, '\n');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 400)); fail++; } }
const clock = () => { const c = { now: NOW }; c.Date = class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } }; return c; };
const S1 = { ...SEASON, framesRvDone: true };
const seed = (o = {}) => ({ rankedConfig: [CFG_OPEN], rankedSeasons: [S1], rankedPlayers: [], playerProfiles: [], ...o });
const waitFor = async (f, n = 600) => { for (let i = 0; i < n; i++) { if (f()) return true; await new Promise((r) => setTimeout(r, 5)); } return false; };
const idxN = (L) => L.calls.filter((x) => x.endsWith('.createIndex')).length, seasonN = (L) => L.calls.filter((x) => /^rankedSeasons\.(find|findOne)$/.test(x)).length;
const get = (L, p, u = ME) => L.call(u, 'GET', '/api/ranked/' + p);
const K = {};

/** 建索引會失敗（可中途恢復）的資料庫。 */
const badIdx = (S, c, st) => load(S, seed(), { Date: c.Date, wrapDb: (db) => ({ collection: (n) => { const col = db.collection(n); return { ...col, createIndex: (k, o) => { const p = col.createIndex(k, o); return st.bad ? Promise.reject(new Error('idx down')) : p; } }; } }) });
K.index = async (S) => {
  const c = clock(), st = { bad: true }, L = badIdx(S, c, st);
  for (let i = 0; i < 4; i++) { const r = await get(L, 'leaderboard'); assert.equal(r.code, 503); } const one = idxN(L);
  assert.ok(one <= 7, '連續 4 次排行榜只試一輪（7 個索引）：' + one);
  for (const p of ['status', 'history', 'leaderboard']) await get(L, p); assert.equal(idxN(L), one, '其他入口共用同一份退避');
  c.now += 10001; await Promise.all([get(L, 'leaderboard'), get(L, 'status'), get(L, 'leaderboard'), get(L, 'status')]); assert.equal(idxN(L), one * 2, '時間到再試，同時的請求合併成一輪');
  st.bad = false; c.now += 10001; assert.equal((await get(L, 'leaderboard')).code, 200, '故障解除 ⇒ 自動恢復'); const ok = idxN(L);
  for (let i = 0; i < 5; i++) { await get(L, 'leaderboard'); await get(L, 'status'); } assert.equal(idxN(L), ok, '成功之後不再呼叫');
};
/** 審查 P3-2：頁面的 10 秒退避不可吃掉結算回報（前端每 3 秒補送、共 5 次）與排隊。 */
K.hot = async (S) => {
  const c = clock(), st = { bad: true }, L = badIdx(S, c, st); await get(L, 'status'); const one = idxN(L);
  const rep = () => L.call(ME, 'POST', '/api/ranked/report', { body: { roomCode: 'AAAAAA', pairId: 'x', gameId: 'g' } });
  c.now += 1000; assert.equal((await rep()).code, 503); assert.equal(idxN(L), one, '3 秒內不重試');
  st.bad = false; c.now += 2001; assert.notEqual((await rep()).code, 503, '滿 3 秒就要能恢復，不可等頁面的 10 秒'); assert.ok(idxN(L) > one);
};
const JOIN = (L) => L.call(ME, 'POST', '/api/ranked-match/join', { body: { deckEntries: [{ cardId: '1', count: 60 }], name: '甲' } });
/** 審查 P3-1、P3-5：排隊讀不到賽季 ⇒ 請稍後再試（不是「沒有賽季」），3 秒後恢復；頁面會搭上排隊已經在讀的那一次。 */
K.join = async (S) => {
  const c = clock(), st = { bad: true }; let gate = null, at = () => {};
  const L = load(S, seed(), { Date: c.Date, fault: async (n, op, f, ph) => { if (n !== 'rankedSeasons' || op !== 'findOne') return; if (st.bad) throw new Error('db down'); if (gate) { at(); await gate; } } });
  await get(L, 'status'); st.bad = false; let r = await JOIN(L); assert.deepEqual([r.code, r.body.code], [503, 'ranked-not-ready'], JSON.stringify(r.body));
  c.now += 3001; let go; gate = new Promise((x) => { go = x; }); const seen = new Promise((x) => { at = x; }); const j = JOIN(L); await Promise.race([seen, new Promise((x) => setTimeout(x, 500))]); const pg = get(L, 'status'); await new Promise((x) => setTimeout(x, 20)); gate = null; go();
  r = await j; assert.equal(r.code, 200, '3 秒後排隊恢復：' + JSON.stringify(r.body)); assert.equal((await pg).body.season?.id, 's1', '頁面共用那一次讀取'); assert.equal(seasonN(L), 3, '失敗一次＋共用的一次＋排隊自己查上一季，頁面沒有多查');
};
K.season = async (S) => {
  const c = clock(), st = { bad: true };
  const L = load(S, seed(), { Date: c.Date, fault: async (n, op) => { if (st.bad && n === 'rankedSeasons' && (op === 'find' || op === 'findOne')) throw new Error('db down'); } });
  for (let i = 0; i < 4; i++) { const r = await get(L, 'status'); assert.equal(r.code, 200); assert.equal(r.body.seasonError, true, '讀不到 ≠ 沒有賽季'); } assert.equal(seasonN(L), 1, '連續 4 次狀態頁只讀一次賽季');
  assert.equal((await get(L, 'leaderboard')).code, 503); assert.equal((await get(L, 'history')).code, 503); assert.equal((await L.call(ME, 'POST', '/api/ranked/frame', { body: { frame: 'frost_glacier' } })).code, 503); assert.equal(seasonN(L), 1, '排行榜、最近 20 場、外框共用同一份退避');
  c.now += 10001; await Promise.all([get(L, 'status'), get(L, 'status'), get(L, 'leaderboard')]); assert.equal(seasonN(L), 2, '時間到再試一次，同時的請求合併');
  st.bad = false; c.now += 10001; const r = await get(L, 'status'); assert.equal(r.body.season.id, 's1', '自動恢復'); assert.equal(r.body.seasonError, undefined); const n = seasonN(L); for (let i = 0; i < 5; i++) await get(L, 'status'); assert.equal(seasonN(L), n, '恢復後走快取，不多查');
};
K.seasonAdmin = async (S) => {
  const c = clock(), st = { bad: true };
  const L = load(S, seed({ rankedSeasons: [] }), { Date: c.Date, fault: async (n, op) => { if (st.bad && n === 'rankedSeasons' && op === 'findOne') throw new Error('db down'); } });
  await get(L, 'status'); st.bad = false; const r = await L.call(ADMIN, 'POST', '/api/admin/ranked/seasons', { body: { action: 'create', name: '新季', openEnded: true } }); assert.equal(r.code, 200, JSON.stringify(r.body));
  c.now += 10; assert.equal((await get(L, 'status')).body.season?.name, '新季', '管理員改了賽季 ⇒ 不等退避，立刻重讀');
};

// ── 外框重驗 ──
const em = (i) => 'q' + String(i).padStart(4, '0') + '@x.com';
const PREV = { _id: 's0', name: '上一季', startAt: SEASON.startAt - 9e8, endAt: SEASON.startAt - 1000, settled: true };
/** 1200 位都戴著上一季解鎖的外框，本季還沒打 ⇒ 沒開「保留上一季」要卸、開了要留。 */
const frames = (keep, n = 1200) => ({ rankedConfig: [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, keepPrevSeasonFrames: keep } }], rankedSeasons: [SEASON, PREV],
  rankedPlayers: Array.from({ length: n }, (_, i) => ({ _id: 's0__' + em(i), seasonId: 's0', email: em(i), rating: 1600, games: 9, peakTier: 1 })),
  playerProfiles: Array.from({ length: n }, (_, i) => ({ _id: em(i), rankedFrame: 'frost_glacier', avatarFrame: 'frost_glacier', adminFrame: null })) });
const worn = (L) => L.data.playerProfiles.filter((d) => d.rankedFrame === 'frost_glacier').length, season = (L) => L.data.rankedSeasons.find((s) => s._id === 's1');
const setCfg = async (L, config) => { const r = await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config } }); assert.equal(r.code, 200, JSON.stringify(r.body)); };
/** 讀到第 k 批名片時停住，讓測試在中間做事。 */
const gated = (S, sd, k, c = clock()) => { let go, at, n = 0; const g = new Promise((r) => { go = r; }), reached = new Promise((r) => { at = r; });
  const L = load(S, sd, { Date: c.Date, fault: async (name, op, f, ph) => { if (name === 'rankedPlayers' && op === 'find' && f?._id?.$in && ++n === k) { at(); await g; } } }); return { L, go, reached, c }; };
const idle = async () => { for (let i = 0; i < 80; i++) await new Promise((r) => setTimeout(r, 5)); };
K.keepOn = async (S) => {
  const { L, go, reached, c } = gated(S, frames(false), 2); await get(L, 'leaderboard', null); await reached;
  const before = worn(L); assert.equal(before, 700, '前置：第一批 500 筆已依舊設定卸下'); await setCfg(L, { keepPrevSeasonFrames: true }); go(); await idle();
  assert.equal(worn(L), before, '設定改成保留之後，一筆都不可再卸'); assert.notEqual(season(L).framesRvDone, true, '不可標記完成'); assert.equal(season(L).framesRvLease, 0, '放掉租約，下一次才接得了手');
  c.now += 1000; await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true), '下一次讀排行榜就用新設定做完'); assert.equal(worn(L), before);
};
K.keepOff = async (S) => {
  // 反方向：開著保留時放行的前 500 位，改成不保留後也要卸 ⇒ 不可以從斷點接著做
  const { L, go, reached, c } = gated(S, frames(true), 2); await get(L, 'leaderboard', null); await reached; await setCfg(L, { keepPrevSeasonFrames: false }); go(); await idle(); assert.equal(worn(L), 1200);
  c.now += 1000; await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true)); assert.equal(worn(L), 0, '前面放行的也要依新設定重驗');
};
/** 審查 P3-4：寫「完成」的同時設定變了 ⇒ 撤回、下一次重做。 */
K.doneRace = async (S) => {
  let L, hit = false; const c = clock(); L = load(S, frames(true, 10), { Date: c.Date, fault: async (n, op, f, ph) => { if (!hit && ph === 'before' && n === 'rankedSeasons' && op === 'updateOne' && f?.framesRvToken) { hit = true; await setCfg(L, { keepPrevSeasonFrames: false }); } } });
  await get(L, 'leaderboard', null); await idle(); assert.ok(hit); assert.equal(worn(L), 10); assert.equal(season(L).framesRvDone, false, '不可留著完成標記');
  c.now += 1000; await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true)); assert.equal(worn(L), 0);
};
/** 租約被別人接手後才停手 ⇒ 不可覆寫對方的進度。 */
K.taken = async (S) => {
  const { L, go, reached } = gated(S, frames(false), 2); await get(L, 'leaderboard', null); await reached;
  const his = { framesRvToken: 'other', framesRvLease: NOW + 9e5, framesRvCursor: em(900), framesRvRetry: ['z'], framesRvKey: 'k' }; Object.assign(season(L), his); await setCfg(L, { keepPrevSeasonFrames: true }); go(); await idle();
  for (const k of Object.keys(his)) assert.deepEqual(season(L)[k], his[k], k);
};
/** 停手時還沒做完的待補名單要留著；換掉階級外框也算規則變了。 */
K.retryKept = async (S) => {
  const sd = frames(false, 600); let hot = 0; const c = clock(); let L, armed = true; const { config } = CFG_OPEN;
  L = load(S, sd, { Date: c.Date, fault: async (n, op, f, ph) => { if (armed && ph === 'before' && n === 'playerProfiles' && op === 'updateOne' && f._id === em(3)) L.data.playerProfiles[3].avatarFrame = 'x' + ++hot;
    if (armed && n === 'rankedPlayers' && op === 'find' && f?._id?.$in?.some((x) => x.endsWith(em(550)))) { armed = false; await setCfg(L, { tiers: (config.tiers ?? (await L.call(ADMIN, 'GET', '/api/admin/ranked/config')).body.config.tiers).map((t, i) => (i === 1 ? { ...t, frame: 'moon_eclipse' } : t)) }); } } });
  await get(L, 'leaderboard', null); await idle(); assert.equal(hot, 3, '前置：三次都卸不下'); assert.deepEqual(season(L).framesRvRetry, [em(3)], '待補名單要留著'); assert.equal(season(L).framesRvCursor, em(499), '階級外框換了 ⇒ 第二批停手');
};
K.irrelevant = async (S) => {
  const { L, go, reached } = gated(S, frames(false), 2); await get(L, 'leaderboard', null); await reached; await setCfg(L, { dailyScoredCap: 9 }); go();
  assert.ok(await waitFor(() => season(L).framesRvDone === true), '改的是別的設定 ⇒ 照常做完，不重來'); assert.equal(worn(L), 0); assert.equal(L.calls.filter((x) => x === 'playerProfiles.find').length, 3, '就是三批，沒有重掃');
};
K.seasonEnd = async (S) => {
  const { L, go, reached } = gated(S, frames(false), 2); await get(L, 'leaderboard', null); await reached; const b = worn(L);
  const r = await L.call(ADMIN, 'POST', '/api/admin/ranked/seasons', { body: { action: 'end', id: 's1' } }); assert.equal(r.code, 200); go(); await idle(); assert.equal(worn(L), b, '賽季結束了 ⇒ 停手'); assert.notEqual(season(L).framesRvDone, true);
};
K.lease = async (S) => {
  const { L, go, reached, c } = gated(S, frames(false), 2); await get(L, 'leaderboard', null); await reached; const b = worn(L); c.now += 3 * 60 * 1000; go(); await idle();
  assert.equal(worn(L), b, '卡住太久、租約已過期 ⇒ 不可再寫（別的行程可能接手了）'); assert.equal(season(L).framesRvCursor, em(499), '進度停在做完的那一批');
  c.now += 6 * 60 * 1000; await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true)); assert.equal(worn(L), 0);
};
K.cost = async (S) => {
  const L = load(S, frames(true)); await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true)); const n = (k) => L.calls.filter((x) => x === k).length;
  assert.equal(n('rankedConfig.findOne'), 1, '確認設定有沒有變只看記憶體'); assert.equal(n('playerProfiles.find'), 3); assert.equal(n('playerProfiles.updateOne'), 0); assert.equal(n('rankedSeasons.updateOne'), 4, '搶租約＋每批一次進度');
};
K.admin = async (S) => {
  // 停手與 CAS 都不可以動到管理員外框
  const sd = frames(false, 3); sd.playerProfiles[1] = { _id: em(1), rankedFrame: 'frost_glacier', avatarFrame: 'dragon_crest', adminFrame: 'dragon_crest' }; const L = load(S, sd); await get(L, 'leaderboard', null); assert.ok(await waitFor(() => season(L).framesRvDone === true));
  assert.deepEqual(L.data.playerProfiles[1], { _id: em(1), rankedFrame: null, avatarFrame: 'dragon_crest', adminFrame: 'dragon_crest' });
};

// ── 名片外框狀態 ──
const ME_P = { _id: 's1__p1@x.com', seasonId: 's1', email: 'p1@x.com', rating: 1600, games: 9, peakTier: 1 };
const view = async (S, doc, race) => {
  let once = true; const L = load(S, seed({ rankedPlayers: [ME_P], playerProfiles: [{ _id: 'p1@x.com', ...doc }] }), { fault: async (n, op, f, ph) => { if (n === 'playerProfiles' && op === 'updateOne' && ph === 'before' && race && (once || race.every)) { once = false; race.f(L.data.playerProfiles[0]); } } });
  const r = await L.call(ME, 'GET', '/api/ranked/status', { query: { frame: '1' } }); noEmail(r.body); return { v: r.body.myFrame, d: L.data.playerProfiles[0], n: L.calls.filter((x) => x.startsWith('playerProfiles.')).length };
};
K.view = async (S) => {
  let x = await view(S, { rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }); assert.deepEqual(x.v, { rankedFrame: null, adminFrame: false }); assert.equal(x.d.rankedFrame, null); assert.equal(x.n, 2, '一讀一寫，不多查');
  x = await view(S, { rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }, { f: (d) => { d.rankedFrame = d.avatarFrame = 'frost_glacier'; } }); assert.equal(x.d.rankedFrame, 'frost_glacier', '前置：同時改戴的合法外框要留著'); assert.deepEqual(x.v, { rankedFrame: 'frost_glacier', adminFrame: false }, '回傳要跟資料庫一致');
  x = await view(S, { rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }, { f: (d) => { d.adminFrame = d.avatarFrame = 'dragon_crest'; } }); assert.deepEqual(x.v, { rankedFrame: null, adminFrame: true }, '同時被管理員發了外框'); assert.equal(x.d.avatarFrame, 'dragon_crest');
  let k = 0; x = await view(S, { rankedFrame: 'moon_eclipse', avatarFrame: 'moon_eclipse', adminFrame: null }, { every: true, f: (d) => { d.avatarFrame = 'x' + ++k; } }); assert.equal(x.d.rankedFrame, 'moon_eclipse', '前置：三次都卸不下'); assert.equal(x.v.rankedFrame, 'moon_eclipse', '沒卸成就不可說已經卸了');
  {   // 審查 P3-3：讀名片時管理員改成保留上一季外框 ⇒ 不可依舊設定卸下
    const sd = frames(false, 1); sd.rankedSeasons[0] = S1; sd.playerProfiles[0]._id = 'p1@x.com'; sd.rankedPlayers[0] = { ...sd.rankedPlayers[0], _id: 's0__p1@x.com', email: 'p1@x.com' }; let L, once = true;
    L = load(S, sd, { fault: async (n, op) => { if (once && n === 'playerProfiles' && op === 'findOne') { once = false; await setCfg(L, { keepPrevSeasonFrames: true }); } } });
    const r = await L.call(ME, 'GET', '/api/ranked/status', { query: { frame: '1' } }); assert.equal(once, false); assert.equal(L.data.playerProfiles[0].rankedFrame, 'frost_glacier', '不可誤卸'); assert.equal(r.body.myFrame.rankedFrame, 'frost_glacier');
  }
  x = await view(S, { rankedFrame: 'frost_glacier', avatarFrame: 'frost_glacier', adminFrame: null }); assert.deepEqual(x.v, { rankedFrame: 'frost_glacier', adminFrame: false }); assert.equal(x.n, 1);
};
const NAMES = { hot: 'A4 結算回報／排隊用 3 秒退避，不被頁面的 10 秒吃光', join: 'A5 排隊讀不到賽季 ⇒ 請稍後再試；頁面共用在途的讀取', doneRace: 'B8 寫完成的同時改設定 ⇒ 撤回重做', taken: 'B9 停手不覆寫接手者的進度', retryKept: 'B10 停手留著待補名單；換階級外框也停手', index: 'A1 建索引失敗：各入口共用退避、同時請求合併、自動恢復', season: 'A2 賽季讀取失敗：狀態／排行榜／最近 20 場／外框共用退避、自動恢復', seasonAdmin: 'A3 退避期間管理員改賽季 ⇒ 立刻生效',
  keepOn: 'B1 重驗到一半改成保留上一季外框 ⇒ 立刻停手，之後用新設定做完', keepOff: 'B2 反方向：前面放行的人要重驗', irrelevant: 'B3 改別的設定 ⇒ 不受影響', seasonEnd: 'B4 途中結束賽季 ⇒ 停手', lease: 'B5 租約過期 ⇒ 不再寫、進度可續', cost: 'B6 不多一次查詢', admin: 'B7 管理員外框優先', view: 'C1 名片外框狀態照實際儲存結果回傳' };
console.log('A 退避／B 外框重驗／C 回傳');
for (const [k, n] of Object.entries(NAMES)) await t(n, () => K[k](SRC));

console.log('D HEAD-FAIL 與突變');
await t('D1 v6.747 在 Sol 重現的四個情境都要翻紅', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6748 D1', '由 D2 突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(r.ok); const old = r.out.replace(/\r\n/g, '\n'), green = [];
  for (const k of ['index', 'season', 'keepOn', 'view']) { try { await K[k](old); green.push(k); } catch { /* 預期翻紅 */ } } assert.deepEqual(green, []);
});
await t('D2 每個突變都要翻紅', async () => {
  const alive = [];
  for (const [name, a, b, k] of [
    ['建索引失敗不退避', '        if (failAt && Date.now() - failAt < waitMs) return Promise.resolve(false);\n', '', 'index'], ['同時的建索引不合併', '        if (p) return p;\n', '', 'index'],
    ['賽季失敗不退避', '        else if (!_rkSeasonInFlight && _rkSeasonFail && _rkSeasonFail.gen === gen && t0 - _rkSeasonFail.at < retryMs) return undefined;\n', '', 'season'], ['退避不看代次', '_rkSeasonFail.gen === gen && ', '', 'seasonAdmin'],
    ['狀態頁用短退避', 'const season = await _rkSeasonForPages(now);   // ⭐v1.93', 'const season = (_rkSeasonFail = null, await _rkSeasonForPages(now));   // ⭐v1.93', 'season'],
    ['每筆寫入前不看', "        if (still && !still()) return { r: 'stop', doc: d };\n", '', 'keepOn'], ['接手不比對設定', 'const resume = !!s0 && s0.framesRvKey === key;', 'const resume = !!s0;', 'keepOff'],
    ['任何設定都停', 'const key = _rkFrvKey(cfg), same = _rkFrvSame(cfg);', 'const key = _rkFrvKey(cfg), cg = _rkCfgGen, same = () => cg === _rkCfgGen;', 'irrelevant'],
    ['不看賽季變動', 'sgen === _rkSeasonGen && _rkFrvKey', '_rkFrvKey', 'seasonEnd'], ['不看租約', 'const still = () => same() && Date.now() < leaseEnd - 5000;', 'const still = () => same();', 'lease'], ['頁面退避套到結算', "_rkOnce('pairing index', RK_IDX_HOT_RETRY_MS,", "_rkOnce('pairing index', RK_IDX_RETRY_MS,", 'hot'], ['排隊把讀不到當沒有', "        if (season === undefined) return _rqErr(res, 503, 'ranked-not-ready', '積分賽暫時讀不到，請稍後再試');", '', 'join'],
    ['排隊用 10 秒退避', 'const RK_SEASON_RETRY_MS = 3000,', 'const RK_SEASON_RETRY_MS = 10000,', 'join'], ['不搭在途的讀取', 'else if (!_rkSeasonInFlight && _rkSeasonFail', 'else if (_rkSeasonFail', 'join'], ['完成標記不撤回', "if (set.framesRvDone && !same())", 'if (false)', 'doneRace'],
    ['停手不看租約是誰的', 'await sc.updateOne(own, { $set: { framesRvKey: key, framesRvCursor', 'await sc.updateOne({ _id: season._id }, { $set: { framesRvKey: key, framesRvCursor', 'taken'], ['停手丟掉待補', '[...new Set([...failedIds, ...retryLeft])]', '[]', 'retryKept'], ['指紋漏階級外框', ', cfg.tiers.map((t) => t.frame || null)]', ']', 'retryKept'],
    ['名片編輯器不看設定', 'season ? frames : null, ruleSame)', 'season ? frames : null)', 'view'],
    ['停手後要等五分鐘', "if (r === 'changed') wait = 0;", '', 'keepOn'],
    ['停手不放租約', 'slice(0, RK_FRV_RETRY_MAX), framesRvLease: 0 } });', 'slice(0, RK_FRV_RETRY_MAX) } });', 'keepOn'], ['回傳寫死 null', 'return { rankedFrame: _profClampFrame(d && d.rankedFrame), adminFrame: !!_profAdminFrameOf(d) };', 'return { rankedFrame: null, adminFrame: !!_profAdminFrameOf(doc) };', 'view'],
  ]) { assert.equal(SRC.split(a).length - 1, 1, '突變錨點不唯一：' + name); try { await K[k](SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期翻紅 */ } }
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.748：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
