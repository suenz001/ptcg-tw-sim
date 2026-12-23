#!/usr/bin/env node
// v6.752 守衛（伺服器 v2.23）：Sol 6.2 複審 v6.751 的伺服器項目＋站長 2026-12-23 兩項裁定，全部實跑真程式碼。
//   A 獎勵併入歷史快取（P2-1、P3-1）　B 後台大型統計一次一份（P2-2）　C 外框卸下與規則改變互斥（P2-5）
//   D 已入帳優先於禁賽（P2-6）　E 掃描續掃（P2-7）　F 接受前不給階級　G 離開冷卻　H 流程代號（P2-4 伺服器端）　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NOW, SEASON, CFG_OPEN, P, U, DECK, base, ROOM, PAIRING, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load, ADMIN, settle } from './lib/ranked-player-harness-v6743.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '5cecb928b23086488a3d34720088517e0e83f270';   // v6.751
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const SRC = rd('oracle-admin/server_admin_patch.js'), ADM = rd('oracle-admin/admin.html');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const em = (n) => 'p' + n + '@x.com';
const CFG = (over = {}) => [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, tournRewardEnabled: true, rewardSince: NOW - 30 * 86400000, ...over } }];
const clockDate = (c) => class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } };
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };

// ── A ──
const RW = (id, n, over = {}) => ({ _id: id, seasonId: 's1', email: em(n), eventName: '賽' + id, kind: 'site', place: 'champion', points: 10, status: 'applied', applied: 10, finishedAt: NOW - 1000, ...over });
const hist = (L, n = 1) => L.call(U(n), 'GET', '/api/ranked/history', {});
const A = {};
A.merge = async (src) => {
  const c = { now: NOW }, reads = []; let bad = false;
  const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1500)], rankedRewards: [RW('r1', 1)] }), { Date: clockDate(c), fault: async (n, op, f) => { if (op === 'find' && n === 'rankedRewards' && f.email) { reads.push(1); if (bad) throw new Error('db'); } } });
  const rs = await Promise.all([hist(L), hist(L), hist(L)]); assert.ok(rs.every((r) => r.code === 200 && r.body.rewards.length === 1)); assert.equal(reads.length, 1, '同一人同時 3 次 ⇒ 獎勵只查 1 次');
  for (let i = 0; i < 5; i++) { c.now += 2000; await hist(L); } assert.equal(reads.length, 1, '15 秒內不重查');
  c.now += 16000; await hist(L); assert.equal(reads.length, 2);
  await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { rewardSeasonCap: 300 } } }); await hist(L); assert.equal(reads.length, 3, '設定改了 ⇒ 舊快取不用');
  bad = true; c.now += 16000; const f = await hist(L); assert.equal(f.code, 200, '獎勵讀不到不影響對戰紀錄'); assert.equal(f.body.rewards, undefined); const n = reads.length; for (let i = 0; i < 4; i++) { c.now += 2000; await hist(L); } assert.equal(reads.length, n, '故障時不可每次都打資料庫');
  await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { tournRewardEnabled: false } } }); const m = reads.length; await hist(L); assert.equal(reads.length, m, '功能關閉 ⇒ 零查詢');
};
A.latest = async (src) => {   // 250 張，最新的排在最後
  const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1500)], rankedRewards: Array.from({ length: 250 }, (_, i) => RW('r' + String(i).padStart(3, '0'), 1, { finishedAt: NOW - 1e6 + i })) }));
  const r = (await hist(L)).body.rewards; assert.equal(r.length, 20); assert.deepEqual([r[0].event, r[19].event], ['賽r249', '賽r230']);
};
await t('A1 最近獎勵併入歷史快取：同時請求合併、15 秒快取、設定改變失效、故障退避、關閉零查詢', () => A.merge(SRC));
await t('A2 超過 200 張 ⇒ 仍是最新的 20 張', () => A.latest(SRC));

// ── B ──
const gateSrc = (s) => { const a = s.indexOf('  // >>> v223-admin-heavy'), b = s.indexOf('  // <<< v223-admin-heavy'); assert.ok(a > 0 && b > a, '沒有中央閘'); return s.slice(a, b); };
const mkGate = (s, c = { now: 1e6 }) => { const app = { locals: {} }; new Function('app', 'Date', gateSrc(s))(app, clockDate(c)); return app.locals._adminHeavyEnter; };
const B = {};
B.gate = async (s) => {
  const c = { now: 1e6 }, enter = mkGate(s, c); let on = 0, max = 0; const order = [];
  const job = async (k) => { const off = await enter(); on++; max = Math.max(max, on); order.push(k); await settle(3); on--; off(); off(); };
  await Promise.all([1, 2, 3, 4, 5].map(job)); assert.equal(max, 1, '同時只跑一份'); assert.deepEqual(order, [1, 2, 3, 4, 5], '依序');
  const off = await enter(), wait = Array.from({ length: 6 }, () => enter()); assert.equal(await enter(), null, '排太多 ⇒ 直接回忙碌'); off(); for (const w of wait) (await w)();
  const stuck = await enter(); c.now += 11 * 60000; const next = await Promise.race([enter(), settle(5).then(() => 'x')]); assert.equal(typeof next, 'function', '卡住超過 10 分鐘 ⇒ 接手'); stuck(); let got = 0; void enter().then(() => { got = 1; }); await settle(3); assert.equal(got, 0, '舊的晚回來不可以放人進來'); next();
};
B.ranked = async (s) => {   // 三個賽季同時算 ⇒ 不同時掃
  let on = 0, max = 0; const S = (id, i) => ({ ...SEASON, _id: id, name: id, startAt: NOW - (i + 1) * 1e8, endAt: i ? NOW - i * 1e8 : NOW + 1e8 });
  const wrap = (db) => ({ collection: (n) => { const c = db.collection(n); return { ...c, find: (f, o) => { const cur = c.find(f, o); cur[Symbol.asyncIterator] = async function* () { const big = n === 'rankedMatches'; if (big) { on++; max = Math.max(max, on); } try { await settle(5); for (const x of await cur.toArray()) yield x; } finally { if (big) on--; } }; return cur; } }; } });
  const L = load(s, base({ rankedSeasons: ['s1', 's2', 's3'].map(S) }), { wrapDb: wrap }); L.locals._archetypeClassifier = async () => null; try { L.locals._adminHeavyEnter = mkGate(s); } catch { /* 舊版沒有 */ }
  const rs = await Promise.all(['s1', 's2', 's3'].map((season) => L.call(ADMIN, 'GET', '/api/admin/ranked/stats', { query: { season } }))); assert.deepEqual(rs.map((r) => r.code), [200, 200, 200]); assert.equal(max, 1, '不同賽季也一次一份，實際同時 ' + max);
};
B.wired = (s) => { for (const [k, c] of [['detail', 'Detail'], ['stats', 'Stats'], ['matchups', 'Matchup']]) { const a = s.indexOf(`app.get('/api/admin/deck-archetype-${k}'`), b = s.indexOf(`console.warn('[deck-archetype-${k}] error:'`, a), seg = s.slice(a, b), i = seg.indexOf('await adminHeavyEnter()'), j = seg.indexOf('for await ('); assert.ok(i > 0 && j > i, k + '：先拿通行證再掃'); assert.ok(seg.slice(i, j).includes(`_arch${c}Cache.get(ck)`), k + '：排隊後先看快取'); assert.ok(/\} finally \{ _heavy\(\); \}/.test(s.slice(b, b + 200)), k + '：一定還回去'); } };
await t('B1 中央閘：一次一份、依序、滿了回忙碌、卡住可接手', () => B.gate(SRC));
await t('B2 積分賽統計：三個賽季同時要 ⇒ 依序掃', () => B.ranked(SRC));
await t('B3 三支牌組原型端點都走同一個閘', () => B.wired(SRC));

// ── C ──
const FR = (n, over = {}) => ({ _id: em(n), nick: 'n' + n, rankedFrame: 'dragon_crest', adminFrame: null, avatarFrame: 'dragon_crest', ...over });
const C = {};
C.race = async (src) => {   // 卸下寫到一半，管理員把 dragon_crest 改成最低階就有 ⇒ 設定要等寫完；而且之後不再用舊規則卸別人
  const g = gate(), log = []; let first = true;
  const L = load(src, base({ rankedConfig: CFG({ tournRewardEnabled: false }), rankedPlayers: [P(1, 1400, { games: 9, peakTier: 0 }), P(2, 1400, { games: 9, peakTier: 0 })], playerProfiles: [FR(1), FR(2)] }), { fault: async (n, op, f, ph, upd) => {
    if (n === 'playerProfiles' && op === 'updateOne' && ph === 'before' && upd?.$set?.rankedFrame === null) { log.push('drop' + f._id); if (first) { first = false; await g.p; } }
    if (n === 'playerProfiles' && op === 'updateOne' && ph === 'after') log.push('done');
    if (n === 'rankedConfig' && op === 'updateOne' && ph === 'before') log.push('cfg'); } });
  const cfg = await L.api._rkGetConfig(), run = L.api._rkRevalidateFrames(cfg, SEASON); await settle(20); assert.deepEqual(log, ['drop' + em(1)]);
  const tiers = cfg.tiers.map((x, i) => (i ? x : { ...x, frame: 'dragon_crest' })), save = L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { tiers } } }); await settle(10); assert.ok(!log.includes('cfg'), '卸下還沒寫完 ⇒ 新規則不可以先生效');
  g.open(); assert.equal((await save).code, 200); assert.equal(await run, 'changed'); assert.deepEqual(log.filter((x) => x.startsWith('drop')), ['drop' + em(1)], '規則改了 ⇒ 第二位不可以被卸'); assert.ok(log.indexOf('done') < log.indexOf('cfg')); assert.equal(L.data.playerProfiles[1].rankedFrame, 'dragon_crest');
};
C.peak = async (src) => {   // 讀完最高階級之後剛好升階 ⇒ 不卸，留到下一輪
  let hook = null; const c = { now: NOW };
  const L = load(src, base({ rankedConfig: CFG({ tournRewardEnabled: false }), rankedPlayers: [P(1, 1640, { games: 9, peakTier: 1, ver: 1 }), P(2, 1400, { games: 9, peakTier: 0 })], playerProfiles: [FR(1), FR(2)] }), { Date: clockDate(c), wrapDb: (db) => ({ collection: (n) => { const x = db.collection(n); return n !== 'rankedPlayers' ? x : { ...x, find: (f, o) => { const cur = x.find(f, o), ta = cur.toArray; cur.toArray = async () => { const r = await ta.call(cur); if (hook) { const h = hook; hook = null; await h(); } return r; }; return cur; } }; } }) });
  const cfg = await L.api._rkGetConfig(); hook = async () => { const r = await L.call(ADMIN, 'POST', '/api/admin/ranked/manage', { body: { action: 'adjust', email: em(1), seasonId: 's1', rating: 1700, ver: 1, reason: '測試' } }); assert.equal(r.code, 200, JSON.stringify(r.body)); };
  assert.equal(await L.api._rkRevalidateFrames(cfg, SEASON), false); assert.deepEqual(L.data.playerProfiles.map((p) => p.rankedFrame), ['dragon_crest', null], '剛升到黃金的不卸、沒解鎖的照卸'); assert.deepEqual(L.data.rankedSeasons[0].framesRvRetry, [em(1)]);
  c.now += 3 * 60000; assert.equal(await L.api._rkRevalidateFrames(cfg, SEASON), true); assert.equal(L.data.playerProfiles[0].rankedFrame, 'dragon_crest', '下一輪重讀 ⇒ 已解鎖');
};
C.wear = async (src) => {   // 玩家選戴：讀完解鎖清單後規則改了 ⇒ 不寫
  let hook = null; const L = load(src, base({ rankedConfig: CFG({ tournRewardEnabled: false }), rankedPlayers: [P(1, 1700, { games: 9, peakTier: 2 })], playerProfiles: [FR(1, { rankedFrame: null, avatarFrame: null })] }), { fault: async (n, op) => { if (hook && n === 'playerProfiles' && op === 'findOne') { const h = hook; hook = null; await h(); } } });
  const cfg = await L.api._rkGetConfig(); hook = async () => { await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { tiers: cfg.tiers.map((x) => ({ ...x, frame: null })) } } }); L.who?.(); };
  const r = await L.call(U(1), 'POST', '/api/ranked/frame', { body: { frame: 'dragon_crest' } }); assert.equal(r.code, 409); assert.equal(L.data.playerProfiles[0].rankedFrame, null);
};
C.seasons = (s) => { const n = s.split('await _rkRuleChange(async () => {').length - 1; assert.equal(n, 4, '存設定、建立／結束／刪除賽季都要走'); assert.equal((s.match(/^ +_rkPeakMark\((?:pl\.pid|pid), /gm) || []).length, 6, '每一個寫入玩家最高階級的地方都要先記'); };
await t('C1 卸下寫到一半改設定 ⇒ 設定等它寫完，之後不再用舊規則卸人', () => C.race(SRC));
await t('C2 重驗途中剛升階 ⇒ 不錯卸，下一輪重新判斷', () => C.peak(SRC));
await t('C3 選戴外框途中規則改了 ⇒ 請玩家再按一次', () => C.wear(SRC));
await t('C4 四個改規則的入口、六個寫最高階級的入口都接上', () => C.seasons(SRC));

// ── D ──
const D = {};
D.banned = async (src) => {
  const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1510, { games: 9, peakTier: 1, rewardIds: [{ id: 'r1', pts: 10 }], rewardTotal: 10 }), P(2, 1500, { games: 9, peakTier: 1 })], rankedRewards: [RW('r1', 1, { status: 'pending', applied: undefined }), RW('r2', 2, { status: 'pending', applied: undefined })], rankedBans: [{ _id: em(1), active: true }, { _id: em(2), active: true }] }));
  await L.api._rkRewardSweep(await L.api._rkGetConfig()); const [a, b] = L.data.rankedRewards; assert.deepEqual([a.status, a.applied, a.skip], ['applied', 10, undefined], '分數已經加了 ⇒ 補記已入帳'); assert.deepEqual([b.status, b.skip], ['skipped', 'banned'], '還沒加的 ⇒ 照舊不發'); assert.deepEqual(L.data.rankedPlayers.map((p) => p.rating), [1510, 1500]);
};
await t('D1 加完分、單子還沒改就中斷，之後被禁賽 ⇒ 仍記為已入帳', () => D.banned(SRC));

// ── E ──
const ARC = (i, over = {}) => ({ _id: 'a' + String(i).padStart(5, '0'), eventId: 'e' + i, eventName: '賽' + i, startedAt: NOW - 86400000 + i, finishedAt: NOW - 1000, championUid: 'u1', communityEvent: false, format: 'swiss', players: [{ uid: 'u1', email: em(1) }], matches: Array.from({ length: 4 }, (_, k) => ({ round: 1, idx: k, p1uid: 'x' + k, p2uid: 'y' + k, winnerUid: 'x' + k, status: 'done', gameStartedAt: 1 })), ...over });
const evN = (L) => L.data.rankedRewards.filter((r) => r.status === 'event').length;
const E = {};
E.scan = async (src) => {
  const lims = []; const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1500, { games: 9, peakTier: 1 })], rankedRewards: [], tournamentArchives: Array.from({ length: 1001 }, (_, i) => ARC(i)) }), { wrapDb: (db) => ({ collection: (n) => { const x = db.collection(n); return n !== 'tournamentArchives' ? x : { ...x, find: (f, o) => { const cur = x.find(f, o), l = cur.limit; cur.limit = (k) => { lims.push(k); return l.call(cur, k); }; return cur; } }; } }) });
  const cfg = await L.api._rkGetConfig(); await L.api._rkRewardSweep(cfg); assert.ok(lims.reduce((a, b) => a + b, 0) <= 1000, '一次的讀取上限不可以變大'); await L.api._rkRewardSweep(cfg); assert.equal(evN(L), 1001, '第 1001 場第二次就要掃到'); assert.equal(new Set(L.data.rankedRewards.map((r) => r._id)).size, L.data.rankedRewards.length);
};
E.ties = async (src) => {   // 全部同一刻開始：分批交界不漏
  const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [], rankedRewards: [], tournamentArchives: Array.from({ length: 450 }, (_, i) => ARC(i, { startedAt: NOW - 5000 })) })); await L.api._rkRewardSweep(await L.api._rkGetConfig()); assert.equal(evN(L), 450);
};
E.strict = async (src) => {   // 季末：不管幾場、幾張單都要處理完
  const pend = Array.from({ length: 5001 }, (_, i) => RW('p' + String(i).padStart(5, '0'), i === 5000 ? 1 : 900 + (i % 7), { status: 'pending', applied: undefined, points: 5 }));
  const L = load(src, base({ rankedConfig: CFG({ rewardSeasonCap: 5000 }), rankedSeasons: [{ ...SEASON, endAt: NOW - 1, endedEarly: true }], rankedPlayers: [P(1, 1500, { games: 9, peakTier: 1 })], rankedRewards: pend, tournamentArchives: Array.from({ length: 1201 }, (_, i) => ARC(i, { championUid: 'zz', finishedAt: NOW - 1000 })) }));
  const s = L.data.rankedSeasons[0]; s.endAt = NOW - 1; await L.api._rkRewardSweep(await L.api._rkGetConfig(), s); assert.equal(evN(L), 1201); assert.equal(L.data.rankedRewards.find((r) => r._id === 'p05000').status, 'applied', '第 5001 張也要入帳');
};
E.starve = async (src) => {   // 平常：前面 5000 張一直不能入帳 ⇒ 後面的下一次就輪到
  const pend = Array.from({ length: 5001 }, (_, i) => RW('p' + String(i).padStart(5, '0'), i === 5000 ? 1 : 900 + (i % 7), { status: 'pending', applied: undefined, points: 5 }));
  const L = load(src, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1500, { games: 9, peakTier: 1 })], rankedRewards: pend })), cfg = await L.api._rkGetConfig(); await L.api._rkRewardSweep(cfg); await L.api._rkRewardSweep(cfg); assert.equal(L.data.rankedRewards.find((r) => r._id === 'p05000').status, 'applied');
};
await t('E1 1001 場 ⇒ 第二次就掃完，一次讀取上限不變', () => E.scan(SRC));
await t('E2 同一時刻開始的 450 場 ⇒ 不漏不重', () => E.ties(SRC));
await t('E3 季末結算：1201 場、5001 張單全部處理', () => E.strict(SRC));
await t('E4 前 5000 張一直不能入帳 ⇒ 不擋住後面的', () => E.starve(SRC));

// ── F／G／H ──
const mkQ = (src, over = {}, extra = {}) => { const L = loadRanked(src, base({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, blockSameIp: false, showOppRating: true, ...over } }], rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1680, { games: 20 })], ...extra }));
  const post = (n, k, b = {}) => L.callAs(U(n), 'POST /api/ranked-match/' + k, b, '9.0.0.' + n); return { L, post, join: (n, b = {}) => post(n, 'join', { deckEntries: DECK, name: '名' + n, ...b }) }; };
const pair = async (q) => { await q.join(1); const f = await q.join(2); assert.equal(f.body.state, 'found'); return f.body.matchId; };
const both = async (q) => { const id = await pair(q); await q.post(2, 'accept', { matchId: id, accept: true }); const h = await q.post(1, 'accept', { matchId: id, accept: true }); assert.equal(h.body.state, 'host'); return { id, h }; };
const F1 = async (src) => {
  const q = mkQ(src), id = await pair(q), hid = (r) => { for (const k of ['opponentNick', 'opponentTier', 'opponentRating']) assert.ok(!(k in r.body), '接受前不可以有 ' + k); assert.ok(!JSON.stringify(r.body).includes('名')); };
  hid(await q.post(1, 'poll')); hid(await q.post(2, 'poll')); hid(await q.post(2, 'accept', { matchId: id, accept: true })); hid(await q.post(1, 'poll')); const h = await q.post(1, 'accept', { matchId: id, accept: true }); assert.deepEqual([h.body.state, h.body.opponentNick, h.body.opponentTier], ['host', '名2', 2]); const g = await q.post(2, 'poll'); assert.deepEqual([g.body.state, g.body.opponentNick, g.body.opponentTier], ['wait-host', '名1', 2]);
  const off = mkQ(src, { showOppTier: false }), h2 = (await both(off)).h; assert.ok(!('opponentTier' in h2.body), '後台關掉 ⇒ 一直不給');
};
await t('F1 接受前沒有名稱、階級、分數；雙方接受後就有', () => F1(SRC));
const G = {};
G.config = async (src) => { const L = load(src, base()); const save = async (v) => (await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { fleeCooldownSec: v } } })).body.config.fleeCooldownSec; assert.equal((await L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: {} } })).body.config.fleeCooldownSec, 0, '預設不罰'); assert.deepEqual([await save(120), await save(-5), await save(99999), await save('x')], [120, 0, 3600, 0]); };
G.create = async (src) => {
  let q = mkQ(src); await both(q); await q.post(1, 'leave'); assert.equal((await q.join(1)).body.state, 'found', '預設 0 ⇒ 不罰');
  q = mkQ(src, { fleeCooldownSec: 120 }); await both(q); await q.post(1, 'leave'); const r = await q.join(1); assert.deepEqual([r.code, r.body.code], [403, 'ranked-cooldown']); assert.ok(r.body.retryInSec > 100 && r.body.retryInSec <= 120 && /2 分鐘/.test(r.body.error)); assert.equal((await q.post(2, 'poll')).body.state, 'searching', '對手不受影響');
  assert.equal((await q.L.callAs({ uid: 'ad', email: 'admin@x.com' }, 'POST /api/admin/ranked/config', { config: { fleeCooldownSec: 0 } })).code, 200); assert.ok(['searching', 'found'].includes((await q.join(1)).body.state), '後台改回 0 ⇒ 立刻可以排');
};
G.innocent = async (src) => {
  let q = mkQ(src, { fleeCooldownSec: 120 }), id = await pair(q); await q.post(1, 'accept', { matchId: id, accept: false }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown', '還沒看到就拒絕 ⇒ 不罰'); q = mkQ(src, { fleeCooldownSec: 120 }); await both(q); await q.post(1, 'leave', { fail: true }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown', '自動流程失敗 ⇒ 不罰');
};
const lobby = (a, b, over = {}) => ({ rankedPairings: [PAIRING({ createdAt: NOW - 20000, gameId: null, ...over })], rooms: [ROOM({ status: 'lobby', seats: [a && { uid: 'x1', email: em(1), ready: true }, b && { uid: 'x2', email: em(2), ready: b === 'ready' }].map((x) => x || { uid: null, email: null }) }, {})] });
G.room = async (src) => {
  const j = async (a, b, over) => (await mkQ(src, { fleeCooldownSec: 120 }, lobby(a, b, over)).join(1)).body; let r = await j(0, 'ready'); assert.equal(r.code, 'ranked-cooldown', '對手在房裡準備好、本人跑了'); assert.ok(r.retryInSec <= 101, '從配對成立起算');
  assert.equal((await j(0, 0)).state, 'searching', '對手沒進房 ⇒ 不罰'); assert.equal((await j(0, 'seated')).state, 'searching', '對手沒準備 ⇒ 不罰'); assert.equal((await j(0, 'ready', { createdAt: NOW - 130000 })).state, 'searching', '已經過了 120 秒');
  const f = mkQ(src, { fleeCooldownSec: 120 }, lobby(0, 'ready')), pid = f.L.data.rankedPairings[0]._id; await f.post(1, 'leave', { fail: true, report: true, matchId: pid }); assert.equal((await f.join(1)).body.state, 'searching', '進房後自動流程失敗（配對早已不在記憶體）⇒ 不罰');
  assert.equal((await mkQ(src, {}, lobby(0, 'ready')).join(1)).body.state, 'searching', '預設 0 ⇒ 照舊');
};
G.done = async (src) => {   // 房間剛開好就離開：只記先走的那一位
  const q = mkQ(src, { fleeCooldownSec: 60 }), { id } = await both(q), m = q.L.api._rqMatches.get(id); m.phase = 'done'; m.doneAt = Date.now(); m.roomCode = 'RKZZ'; await q.post(2, 'leave'); await q.post(1, 'leave'); assert.equal((await q.join(2)).body.code, 'ranked-cooldown'); assert.equal((await q.join(1)).body.state, 'searching', '對手先走 ⇒ 自己離開不算');
  for (const [who, ph] of [[1, 'done'], [2, 'create'], [2, 'verifying']]) {   // 等對手等了 16 秒才走（房主等不到人、客人等不到房）⇒ 不算
    const w = mkQ(src, { fleeCooldownSec: 60 }), x = w.L.api._rqMatches.get((await both(w)).id); x.phase = ph; x.deadline -= 16000; if (ph === 'done') { x.doneAt = Date.now(); x.roomCode = 'RKZZ'; } await w.post(who, 'leave'); assert.notEqual((await w.join(who)).body.code, 'ranked-cooldown', ph);
  }
};
G.late = async (src) => {   // 等 16 秒才走、對手在他離開後才準備好 ⇒ 再排也不罰
  const q = mkQ(src, { fleeCooldownSec: 120 }, { rooms: lobby(0, 'ready').rooms }), { id } = await both(q), m = q.L.api._rqMatches.get(id); m.phase = 'done'; m.doneAt = Date.now(); m.deadline -= 16000; await q.post(1, 'leave'); q.L.data.rankedPairings.push({ ...lobby(0, 'ready').rankedPairings[0], _id: id }); assert.equal((await q.join(1)).body.state, 'searching');
};
G.report = async (src) => { const q = mkQ(src); await q.join(1, { cid: 'flowNEW1' }); await q.post(1, 'leave', { fail: true, report: true, matchId: 'rqOLD' }); assert.equal((await q.post(1, 'poll')).body.state, 'searching', '舊配對的失敗回報晚到 ⇒ 不可以取消新的排隊'); };
await t('G7 等超過 15 秒才離開 ⇒ 之後再排也不罰', () => G.late(SRC));
await t('G8 失敗回報晚到 ⇒ 不影響新的排隊', () => G.report(SRC));
await t('G1 後台參數：預設 0、夾在 0～3600', () => G.config(SRC));
await t('G2 雙方接受後、建房中離開：0 不罰；120 ⇒ 告知剩餘時間；改回 0 立刻解除', () => G.create(SRC));
await t('G3 接受前拒絕、自動流程失敗 ⇒ 不罰', () => G.innocent(SRC));
await t('G4 離開房間後再排：對手在房裡準備好才算', () => G.room(SRC));
await t('G5 房間剛開好就離開：只罰先走的', () => G.done(SRC));
await t('G6 後台表單有這個欄位', () => { assert.ok(/\['fleeCooldownSec','[^']*0＝不罰[^']*',0,3600,1\]/.test(ADM)); assert.ok(ADM.includes("['showOppTier','雙方都接受後顯示對手階級']")); });
const H1 = async (src) => {
  let q = mkQ(src); await q.join(1, { cid: 'flowAAAA' }); await q.join(1, { cid: 'flowBBBB' }); let r = await q.post(1, 'leave', { cid: 'flowAAAA' }); assert.equal(r.body.state, 'idle'); assert.equal((await q.post(1, 'poll')).body.state, 'searching', '舊分頁關掉 ⇒ 不影響已經接手的分頁');
  await q.post(1, 'leave', { cid: 'flowBBBB' }); assert.equal((await q.post(1, 'poll')).body.state, 'idle'); assert.equal((await q.join(1, { cid: 'flowBBBB' })).body.state, 'idle', '取消比加入先到 ⇒ 不可以再排進去'); assert.equal((await q.join(1, { cid: 'flowCCCC' })).body.state, 'searching'); await q.post(1, 'leave'); assert.equal((await q.post(1, 'poll')).body.state, 'idle', '玩家自己按取消 ⇒ 一律取消');
  q = mkQ(src); await q.join(1, { cid: 'flowAAAA' }); await q.join(2, { cid: 'flowDDDD' }); await q.post(1, 'leave', { cid: 'flowXXXX' }); assert.equal((await q.post(2, 'poll')).body.state, 'found', '別的流程的清理 ⇒ 配對不受影響'); await q.post(1, 'leave', { cid: 'flowAAAA' }); assert.equal((await q.post(2, 'poll')).body.state, 'searching');
  q = mkQ(src); await q.join(1, { cid: 'flowAAAA' }); const id = (await q.join(2)).body.matchId; await q.join(1, { cid: 'flowBBBB' }); await q.post(1, 'leave', { cid: 'flowAAAA' }); await q.post(2, 'accept', { matchId: id, accept: false }); assert.equal((await q.post(1, 'poll')).body.state, 'searching', '配對中接手、對手拒絕 ⇒ 回到佇列'); await q.post(1, 'leave', { cid: 'flowBBBB' }); assert.equal((await q.post(1, 'poll')).body.state, 'idle', '接手的分頁關掉 ⇒ 不可以留下幽靈');
};
await t('H1 流程代號：自動清理只取消自己那一次；玩家按取消一律取消', () => H1(SRC));

await t('Y1 HEAD-FAIL：v6.751 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6752-server Y1', '由 Z1 突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(r.ok); const s = norm(r.out), ok = [];
  for (const [k, f] of Object.entries({ ...A, B_ranked: B.ranked, B_wired: B.wired, C_race: C.race, C_peak: C.peak, C_wear: C.wear, ...D, E_scan: E.scan, E_ties: E.ties, E_strict: E.strict, E_starve: E.starve, F1, G_create: G.create, G_room: G.room, G_done: G.done, H1 })) { try { await f(s); ok.push(k); } catch { /* 預期失敗 */ } }
  assert.deepEqual(ok, ['E_ties'], 'E_ties 是回歸保護（舊版一次讀 1000 場本來就過），其餘都要失敗');
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f) => { assert.equal(SRC.split(a).length - 1, 1, '突變錨點不唯一：' + name); try { await f(SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('獎勵錯誤往外丟', '_rkMyRewards(cfg, email, season).catch(() => [])', '_rkMyRewards(cfg, email, season)', A.merge);
  await mut('獎勵不排序', '.sort({ finishedAt: -1, _id: -1 }).limit(20)', '.limit(20)', A.latest);
  await mut('閘不排隊', 'if (!_ahTok || Date.now() - _ahAt > ADMIN_HEAVY_STUCK_MS)', 'if (true)', B.gate);
  await mut('舊的晚回來也放人', 'if (_ahTok !== tok) return;', '', B.gate);
  await mut('積分賽統計不進閘', "typeof enter === 'function' ? await enter()", "false ? await enter()", B.ranked);
  await mut('規則改變不等寫入', 'while (_rkFrvWrites.size) await Promise.allSettled([..._rkFrvWrites]);', '', C.race);
  await mut('卸下不登記', 'await _rkFrvTrack(_rkDropRankedFrame(d))', 'await _rkDropRankedFrame(d)', C.race);
  await mut('不看剛升階', "if (_rkPeakFresh(d._id)) return { r: 'failed', doc: d };", '', C.peak);
  await mut('選戴不核對規則', 'if (want && !sameRule())', 'if (false)', C.wear);
  await mut('禁賽先判', "      if (had) { await mark({ status: 'applied'", "      if (banned) { await mark({ status: 'skipped', skip: 'banned', appliedAt: now }); return 'skipped'; }\n      if (had) { await mark({ status: 'applied'", D.banned);
  await mut('不記斷點', 'if (!strict) _rkRwCur = cur;', '', E.scan);
  await mut('同刻不排除已看過', '...(cur.ids.length ? { _id: { $nin: cur.ids } } : {})', '', E.ties);
  await mut('季末也只掃 5 批', 'for (let page = 0; strict || page < RK_RW_PAGES; page++)', 'for (let page = 0; page < RK_RW_PAGES; page++)', E.strict);
  await mut('季末單子只處理一批', 'if (!more) return n;', 'return n;', E.strict);
  await mut('單子不接著往後', "_rkApCur = more ? { sid: season._id, id: last } : null;", '_rkApCur = null;', E.starve);
  await mut('接受前給階級', 'cfg.showOppTier && !hideOpp', 'cfg.showOppTier', F1);
  await mut('沒看到也罰', "if (m.phase !== 'accept' && !failed && _rqFleeEarly(m, now))", 'if (true)', G.innocent);
  await mut('對手沒準備也罰', '_st2[0].ready === true &&', '', G.room);
  await mut('後走的也罰', '&& !m.leftBy)', ')', G.done);
  await mut('晚走也罰', '<= RQ_FLEE_EARLY_MS;', '>= 0;', G.done);
  await mut('不看自動失敗回報', "if (st.fled && !_rqNoFault.has(ap._id + '|' + me.email))", 'if (st.fled)', G.room);
  await mut('等很久才走仍罰', "else _rqNoFault.add(m.id + '|' + me.email);", '', G.late);
  await mut('回報也取消', "if (failed && req.body.report === true) return res.json(_rqIdle());", '', G.report);
  await mut('接手只換一份', 'if (q) q.cid = cid;', '', H1);
  await mut('代號不符也取消', "if (!_e || (_e.cid || '') !== cid) return res.json(_rqIdle());", '', H1);
  await mut('先取消後加入仍排進去', "_rqLeftCids.add(me.uid + '|' + cid);", '', H1);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.752（伺服器）：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
