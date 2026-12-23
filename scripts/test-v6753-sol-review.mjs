#!/usr/bin/env node
// v6.753 守衛（伺服器 v2.24）：Sol 6.2 複審 v6.752 的 6×P2＋1×P3，全部實跑真程式碼。
//   A 大型統計永遠一份、超時自己停、排隊等不到會放手　B 流程身分：真的 match-api.ts 接真的伺服器區塊（一般＋積分賽）
//   C 選戴外框與改規則互斥　D 已入帳的獎勵一律補記　E 自動失敗回報有限度採信　F 獎勵依時間順序　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { NOW, SEASON, CFG_OPEN, P, U, DECK, base, ROOM, PAIRING, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load, ADMIN, settle } from './lib/ranked-player-harness-v6743.mjs';
import { takeRankedHandoffSrc } from './lib/match-flow-src.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '66e4708303188ee8ef9988eeb3e7307bbddc5001';   // v6.752
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const FILES = { srv: 'oracle-admin/server_admin_patch.js', api: 'src/lib/casual-match/match-api.ts', client: 'src/lib/ranked/ranked-match-client.ts', panel: 'src/lib/ranked/RankedMatchPanel.svelte', page: 'src/routes/game/+page.svelte' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const em = (n) => 'p' + n + '@x.com';
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
const CFG = (over = {}) => [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false, ...over } }];
const clockDate = (c) => class extends Date { constructor(...a) { a.length ? super(...a) : super(c.now); } static now() { return c.now; } };

// ── A ──
const mkGate = (s, c) => { const app = { locals: {} }, a = s.indexOf('  // >>> v223-admin-heavy'), b = s.indexOf('  // <<< v223-admin-heavy'); new Function('app', 'Date', 'setTimeout', 'clearTimeout', s.slice(a, b))(app, clockDate(c), (f, ms) => { const x = { f, ms, on: true }; c.timers.push(x); return x; }, (x) => { if (x) x.on = false; }); return app.locals._adminHeavyEnter; };
const A = {};
A.gate = async ({ srv }) => {
  const c = { now: 1e6, timers: [] }, enter = mkGate(srv, c), off = await enter(); let got = 'wait'; const w = enter().then((x) => { got = x; return x; }); await settle(3); assert.equal(got, 'wait');
  c.now += 11 * 60000; assert.equal(await enter(), null, '前一份還在跑 ⇒ 不管多久都不可以發第二張'); assert.equal(got, 'wait'); assert.throws(() => off.check(), /上限/, '超時的那一份自己停'); off(); const o2 = await w; assert.equal(typeof o2, 'function', '停了 ⇒ 換排隊的'); o2.check(); off(); assert.equal(await Promise.race([enter(), settle(3).then(() => 'wait')]), 'wait', '重複還 ⇒ 不可以多放人');
  o2(); await settle(3); const x = c.timers.filter((k) => k.on); assert.equal(x.length, 0, '拿到通行證就取消等待計時');
};
A.wait = async ({ srv }) => {
  const c = { now: 1e6, timers: [] }, enter = mkGate(srv, c), off = await enter(), w1 = enter(), w2 = enter(); await settle(2); const tm = c.timers.filter((k) => k.on); assert.equal(tm.length, 2); assert.ok(tm[0].ms <= 100000); tm[0].f(); assert.equal(await w1, null, '等太久 ⇒ 放手'); off(); assert.equal(typeof await w2, 'function', '放手的人要從隊伍移除，下一位照常'); };
A.scan = async ({ srv }) => {   // 積分賽統計：真的跑到超時 ⇒ 停下、還通行證、下一季照常
  const c = { now: NOW, timers: [] }; let slow = true, over = false; const S = (id, i) => ({ ...SEASON, _id: id, name: id, startAt: NOW - (i + 1) * 1e8, endAt: i ? NOW - i * 1e8 : NOW + 1e8 }), opts = [];
  const wrap = (db) => ({ collection: (n) => { const x = db.collection(n); return { ...x, find: (f, o) => { if (n === 'rankedMatches' && f.seasonId) opts.push(o); const cur = x.find(f, o); cur[Symbol.asyncIterator] = async function* () { if (n === 'rankedMatches' && slow) { for (let i = 0; i < 1000; i++) { if (i === 300) c.now += 11 * 60000; yield { _id: 'z' + i }; } over = true; } for (const d of await cur.toArray()) yield d; }; return cur; } }; } });
  const L = load(srv, base({ rankedSeasons: ['s1', 's2'].map(S) }), { wrapDb: wrap, Date: clockDate(c) }); L.locals._archetypeClassifier = async () => null; L.locals._adminHeavyEnter = mkGate(srv, c);
  const get = (season) => L.call(ADMIN, 'GET', '/api/admin/ranked/stats', { query: { season } }); assert.equal((await get('s1')).code, 503); assert.equal(over, false, '超時了還在掃'); slow = false; assert.equal((await get('s2')).code, 200, '通行證有還'); assert.ok(opts.every((o) => o.maxTimeMS > 0), '資料庫那邊也有時間上限');
};
A.wired = ({ srv }) => { for (const k of ['detail', 'stats', 'matchups']) { const a = srv.indexOf(`app.get('/api/admin/deck-archetype-${k}'`), seg = srv.slice(a, srv.indexOf('finally { _heavy(); }', a)); const loops = seg.split('for await (').length - 1, chk = seg.split('if (_heavy.check) _heavy.check();').length - 1, mt = seg.split('maxTimeMS: 600000').length - 1; assert.ok(loops >= 2 && chk >= 1 && mt === loops, k + ' ' + [loops, chk, mt]); assert.ok(!/if \(_y2?\) await _y2?;/.test(seg), k + '：每個讓路點都要看時間'); } };
await t('A1 超過 10 分鐘也不會有第二份；超時的自己停、停了才換人', () => A.gate(CUR));
await t('A2 排隊等太久 ⇒ 放手，不會卡住隊伍', () => A.wait(CUR));
await t('A3 積分賽統計跑到超時 ⇒ 中止並還通行證', () => A.scan(CUR));
await t('A4 三支原型端點：每個讓路點都檢查、每個掃描都有資料庫時間上限', () => A.wired(CUR));

// ── B：真的 match-api.ts ＋ 真的伺服器 ──
let nb = 0;
async function mod(contents, dir) {
  const o = await build({ stdin: { contents, resolveDir: join(ROOT, dir), loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://api.test"}' }, plugins: [{ name: 's', setup(b) { b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: 'fb', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: 'export const auth = globalThis.__AUTH;', loader: 'ts' })); } }] });
  return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64'));
}
/** 兩個分頁（各自一份模組 ⇒ 各自的分頁代號）＋一位對手；hold(路徑) 可以把某個請求攔在路上或攔在資料庫。 */
async function rig(S, kind) {
  const c = { gate: null }, L = loadRanked(S.srv, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1690, { games: 20 })], friends: [] }), { with185: true, fault: async (n, op) => { const g = c.gate; if (g && n === g.coll && (!g.op || op === g.op)) { c.gate = null; g.hit?.(); await g.p; } } });
  const keep = globalThis.fetch, user = (n) => ({ uid: 'u' + n, isAnonymous: false, getIdToken: async () => String(n) }); globalThis.__AUTH = { currentUser: user(1) }; const wire = []; let net = null;
  // 身分由 callAs 的共用變數決定 ⇒ 只在進入處理函式的同步階段有效，攔在資料庫時不受影響
  globalThis.fetch = async (u, o) => { const path = String(u).replace('https://api.test', ''), n = Number(o.headers.Authorization.slice(7)), body = JSON.parse(o.body); wire.push([path, body]); if (net) { const g = net; net = null; await g; } const r = await L.callAs(U(n), 'POST ' + path, body, '9.0.0.' + n); return { status: r.code, ok: r.code === 200, json: async () => r.body }; };
  const A1 = await mod(S.api, 'src/lib/casual-match'), B1 = await mod(S.api, 'src/lib/casual-match');
  const tab = (M) => ({ M, flow: null, join() { const f = this.flow = M.newMatchFlow(); return M.casualMatchJoin(DECK, 'd', '名1', kind, f); }, leave(o = {}, f = this.flow) { return M.casualMatchLeave({ flow: f, ...o }, kind); } });
  const st = async () => (await L.callAs(U(1), `POST /api/${kind}-match/poll`, {}, '9.0.0.1')).body.state;
  return { L, kind, a: tab(A1), b: tab(B1), wire, st, c, stall: (g) => { net = g; }, opp: (k, b = {}) => L.callAs(U(2), `POST /api/${kind}-match/${k}`, { deckEntries: DECK, name: '名2', ...b }, '9.0.0.2'), done: () => { globalThis.fetch = keep; delete globalThis.__AUTH; } };
}
const B = {};
const each = (f) => async (S) => { for (const k of ['casual', 'ranked']) { const r = await rig(S, k); try { await f(r, k); } catch (e) { e.message = k + '：' + e.message; throw e; } finally { r.done(); } } };
B.tabs = each(async (r) => {   // 分頁 A 排隊、分頁 B 接手；A 的自動清理不影響 B
  await r.a.join(); await r.b.join(); assert.match(r.wire[0][1].cid, /^[a-z0-9]{10}-1$/, '代號真的有送出去'); await r.a.leave({ auto: true, keepalive: true }); assert.equal(await r.st(), 'searching', '舊分頁關掉不可以取消新分頁的配對'); await r.b.leave({ auto: true }); assert.equal(await r.st(), 'idle', '自己的照常清掉');
  await r.a.join(); await r.b.join(); await r.a.leave(); assert.equal(await r.st(), 'idle', '玩家自己按取消 ⇒ 不管哪個分頁排的都取消');
});
B.race = each(async (r, k) => {   // A、B 兩個加入同時卡在資料庫
  const g = gate(), hit = gate(); r.c.gate = { coll: k === 'casual' ? 'friends' : 'rankedPlayers', p: g.p, hit: hit.open }; const pa = r.a.join(); await hit.p; const x = await r.b.join(); assert.equal(x.view.state, 'searching'); g.open(); assert.equal((await pa).view.state, 'searching');
  await r.a.leave({ auto: true }); assert.equal(await r.st(), 'searching', '後到的分頁為準，先到的晚完成也不可以搶走'); await r.b.leave({ auto: true }); assert.equal(await r.st(), 'idle');
  const g2 = gate(), hit2 = gate(); r.c.gate = { coll: k === 'casual' ? 'friends' : 'rankedPlayers', p: g2.p, hit: hit2.open }; const pb = r.b.join(); await hit2.p; await r.a.join(); g2.open(); await pb;   // 換另一種交錯：先到的卡住、後到的先排進去
  await r.b.leave({ auto: true }); assert.equal(await r.st(), 'searching'); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'idle');
});
B.order = each(async (r, k) => {   // 後到的分頁比較晚完成 ⇒ 接手（Sol P2-3 的情境）
  const g = gate(), hit = gate(), g2 = gate(), hit2 = gate(), coll = k === 'casual' ? 'friends' : 'rankedPlayers'; r.c.gate = { coll, p: g.p, hit: hit.open }; const pa = r.a.join(); await hit.p; r.c.gate = { coll, p: g2.p, hit: hit2.open }; const pb = r.b.join(); await hit2.p; g.open(); await pa; g2.open(); await pb;
  await r.a.leave({ auto: true }); assert.equal(await r.st(), 'searching', 'B 較晚進來 ⇒ A 的清理不可以取消'); await r.b.leave({ auto: true }); assert.equal(await r.st(), 'idle');
});
B.late = each(async (r, k) => {   // 按取消、馬上再按開始，取消晚到
  await r.a.join(); const old = r.a.flow, g = gate(); r.stall(g.p); const lv = r.a.leave({}, old); await settle(4); await r.a.join(); g.open(); await lv; assert.equal(await r.st(), 'searching', '晚到的取消不可以取消新的排隊');
  const g2 = gate(), hit = gate(); await r.a.leave(); const o2 = r.a.flow; r.c.gate = { coll: k === 'casual' ? 'friends' : 'rankedPlayers', p: g2.p, hit: hit.open }; const j = r.a.join(); await hit.p; await r.a.leave({}, o2); g2.open(); assert.equal((await j).view.state, 'searching', '新的加入還在途中 ⇒ 舊的取消也不影響');
  const g3 = gate(), h3 = gate(); await r.a.leave(); r.c.gate = { coll: k === 'casual' ? 'friends' : 'rankedPlayers', p: g3.p, hit: h3.open }; const j2 = r.a.join(); await h3.p; await r.a.leave(); g3.open(); await j2; assert.equal(await r.st(), 'idle', '這一次自己的取消 ⇒ 不可以排進去');
  const f = r.a.M.newMatchFlow(); await r.a.leave({ auto: true }, f); await r.a.M.casualMatchJoin(DECK, 'd', 'n', k, f); assert.equal(await r.st(), 'idle', '取消比加入先到');
});
B.old = each(async (r, k) => {   // 舊版網頁：沒有代號
  const raw = (p, b = {}) => r.L.callAs(U(1), `POST /api/${k}-match/${p}`, { deckEntries: DECK, name: 'n', ...b }, '9.0.0.1'); await raw('join'); await raw('leave'); assert.equal(await r.st(), 'idle'); await r.a.join(); await raw('leave'); assert.equal(await r.st(), 'idle', '舊網頁的取消照舊全部取消'); await r.a.join(); await raw('join'); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'searching', '舊網頁接手後，別的分頁的清理不影響它');
});
B.match = each(async (r) => {   // 配到之後接手、對手拒絕回佇列，代號仍是接手的那個
  await r.a.join(); const m = (await r.opp('join')).body.matchId; assert.ok(m); await r.b.join(); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'found'); await r.opp('accept', { matchId: m, accept: false }); assert.equal(await r.st(), 'searching'); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'searching'); await r.b.leave({ auto: true }); assert.equal(await r.st(), 'idle');
});
B.accept = each(async (r) => {   // A 配到、B 後來加入；A 按接受 ⇒ B 關掉不影響
  await r.a.join(); const m = (await r.opp('join')).body.matchId; await r.b.join(); await r.a.M.casualMatchAccept(m, true, r.kind, r.a.flow); await r.opp('accept', { matchId: m, accept: true }); await r.b.leave({ auto: true }); assert.ok(['host', 'wait-host'].includes(await r.st())); await r.a.leave({ auto: true }); assert.equal(await r.st(), 'idle');
  await r.opp('leave'); await r.a.join(); const m2 = (await r.opp('join')).body.matchId; await r.b.join(); await r.a.leave({ auto: true }); await r.a.M.casualMatchAccept(m2, true, r.kind, r.a.flow); await r.b.leave({ auto: true }); assert.equal(await r.st(), 'idle', 'A 已關、接受晚到 ⇒ 不可以搶回去，B 關掉要清乾淨');
});
B.handoff = async (S) => {   // 積分賽頁 → 對戰頁：代號延續
  const H = await mod(S.client, 'src/lib/ranked'), box = new Map(), st = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) }; let got = null; const f = { who: { uid: 'u1' }, cid: 'tabtabtab1-7' };
  const m = H.createRankedMatcher({ begin: () => f, join: async () => ({ ok: true, view: { state: 'host', matchId: 'q', opponentNick: 'x' } }), poll: async () => null, accept: async () => null, leave() {}, pollMs: () => 0, setTimer: () => 1, clearTimer() {}, onChange() {}, onEnter: (v, x) => { got = x; } }); await m.start(); assert.equal(got, f, '進場時交出這一輪');
  const deck = { id: 'd', name: 'd', entries: [{ cardId: '1', count: 60 }] }; H.saveRankedHandoff({ uid: 'u1', deckId: 'd', firstPref: 'random', name: 'n', view: { state: 'host', matchId: 'q', opponentNick: 'x' }, at: 1000, cid: f.cid, deck }, st); assert.equal(H.rankedHandoffCid(st), f.cid); assert.equal(H.takeRankedHandoff('u1', 1500, st)?.cid, f.cid); assert.equal(H.rankedHandoffCid(st), '');
  assert.ok((S.panel + rd('src/lib/casual-match/match-hub.ts')).includes('cid: flow?.cid, deck:'));   /* v6.755：交接移到 match-hub */ assert.ok(S.page.includes('cmFlow = newMatchFlow(h.cid); cmFlowJoined = !!h.cid;'));
  const r = takeRankedHandoffSrc(S.page), sent = []; r(sent); assert.deepEqual(sent, [{ fail: true, flow: { cid: 'late-9' }, auto: true }], '放棄接手 ⇒ 之後的取消只動那一輪');
};
await t('B1 兩個分頁：自動清理只動自己那一次；玩家按取消全部取消（一般＋積分賽，真的前端接真的伺服器）', () => B.tabs(CUR));
await t('B2 兩個加入同時在途：後到的為準', () => B.race(CUR));
await t('B3 後到的分頁較晚完成 ⇒ 一樣接手', () => B.order(CUR));
await t('B4 取消晚到、加入途中取消、取消先到', () => B.late(CUR));
await t('B5 舊版網頁相容', () => B.old(CUR));
await t('B6 配到之後接手，再回佇列', () => B.match(CUR));
await t('B8 在哪個分頁按接受，就以那個分頁為準', () => B.accept(CUR));
await t('B7 積分賽頁 → 對戰頁：流程代號延續', () => B.handoff(CUR));

// ── C ──
const FR = (n, over = {}) => ({ _id: em(n), nick: 'n' + n, rankedFrame: null, adminFrame: null, avatarFrame: null, ...over });
const C1 = async ({ srv }) => {
  const g = gate(), log = []; const L = load(srv, base({ rankedConfig: CFG(), rankedPlayers: [P(1, 1700, { games: 9, peakTier: 2 })], playerProfiles: [FR(1)] }), { fault: async (n, op, f, ph, upd) => { if (n === 'playerProfiles' && op === 'updateOne' && upd?.$set?.rankedFrame) { if (ph === 'before') { log.push('wear'); await g.p; } else log.push('worn'); } if (n === 'rankedConfig' && op === 'updateOne' && ph === 'before') log.push('cfg'); } });
  const cfg = await L.api._rkGetConfig(), w = L.call(U(1), 'POST', '/api/ranked/frame', { body: { frame: 'dragon_crest' } }); await settle(20); assert.deepEqual(log, ['wear']); const s = L.call(ADMIN, 'POST', '/api/admin/ranked/config', { body: { config: { tiers: cfg.tiers.map((x) => ({ ...x, frame: null })) } } }); await settle(10); assert.deepEqual(log, ['wear'], '選戴還沒寫完 ⇒ 新規則要等');
  g.open(); assert.equal((await w).code, 200); assert.equal((await s).code, 200); assert.deepEqual(log, ['wear', 'worn', 'cfg']); assert.equal((await L.call(U(1), 'POST', '/api/ranked/frame', { body: { frame: 'dragon_crest' } })).code !== 200, true, '改完之後不可以再選');
};
await t('C1 選戴寫到一半改規則 ⇒ 規則等它寫完；之後選不到', () => C1(CUR));

// ── D ──
const RW = (id, n, over = {}) => ({ _id: id, seasonId: 's1', email: em(n), eventName: '賽' + id, kind: 'site', place: 'champion', points: 60, status: 'pending', finishedAt: NOW - 1000, ...over });
const D = {};
D.settle = async ({ srv }) => {   // Sol 的情境：已加 60 分、單子沒改，之後定級門檻調到 10 場 ⇒ 季末要補記
  let extra = 0; const L = load(srv, base({ rankedConfig: CFG({ tournRewardEnabled: true, rewardSince: 1, placementGames: 10 }), rankedSeasons: [{ ...SEASON, endedEarly: true }], rankedPlayers: [P(1, 1560, { games: 9, rewardIds: [{ id: 'r1', pts: 60 }], rewardTotal: 60 }), P(2, 1500, { games: 9 }), P(3, 1560, { games: 20, holds: ['m9'], rewardIds: [{ id: 'r3', pts: 60 }], rewardTotal: 60 })], rankedRewards: [RW('r1', 1), RW('r2', 2), RW('r3', 3)], rankedBans: [{ _id: em(3), active: true }] }), { fault: async (n, op, f) => { if (n === 'rankedPlayers' && op === 'find' && f._id?.$in) extra++; } });
  const r = await L.api._rkSettleSeason(L.data.rankedSeasons[0], await L.api._rkGetConfig(), Date.now(), 'x'); assert.equal(r.ok, true, JSON.stringify(r)); const g = (id) => L.data.rankedRewards.find((x) => x._id === id); assert.deepEqual([g('r1').status, g('r1').applied], ['applied', 60]); assert.deepEqual([g('r2').status, g('r2').skip], ['skipped', 'season-ended'], '真的沒加過的照舊結束'); assert.equal(g('r3').status, 'applied', '保留中＋禁賽，但已經加過'); assert.deepEqual(L.data.rankedPlayers.map((p) => p.rating), [1560, 1500, 1560], '分數一律不動'); assert.equal(extra, 2, '批次查詢：名單一次、領過獎的一次');
};
D.quiet = async ({ srv }) => { let q = 0; const L = load(srv, base({ rankedConfig: CFG({ tournRewardEnabled: true, rewardSince: 1, placementGames: 10 }), rankedPlayers: Array.from({ length: 300 }, (_, i) => P(i + 1, 1500, { games: 2 })), rankedRewards: Array.from({ length: 300 }, (_, i) => RW('r' + i, i + 1)) }), { fault: async (n) => { if (n === 'rankedPlayers') q++; } }); await L.api._rkRewardSweep(await L.api._rkGetConfig()); assert.equal(q, 1, '沒有領過獎的未定級玩家 ⇒ 不多查'); };
await t('D1 分數已加、單子沒改：門檻調高、保留、禁賽、季末 ⇒ 都補記，分數不動', () => D.settle(CUR));
await t('D2 一般未定級玩家不增加查詢', () => D.quiet(CUR));

// ── E ──
const mkQ = (src, over = {}, extra = {}, opt = {}) => { const L = loadRanked(src, base({ rankedConfig: CFG({ fleeCooldownSec: 120, ...over }), rankedPlayers: [P(1, 1700, { games: 20 }), P(2, 1680, { games: 20 })], ...extra }), opt); const post = (n, k, b = {}) => L.callAs(U(n), 'POST /api/ranked-match/' + k, b, '9.0.0.' + n); return { L, post, join: (n, b = {}) => post(n, 'join', { deckEntries: DECK, name: '名' + n, ...b }) }; };
const both = async (q) => { await q.join(1); await q.join(2); const id = [...q.L.api._rqMatches.values()].at(-1).id; await q.post(2, 'accept', { matchId: id, accept: true }); const h = await q.post(1, 'accept', { matchId: id, accept: true }); return { id, host: h.body.state === 'host' ? 1 : 2 }; };
const E = {};
E.limit = async ({ srv }) => {   // 每次都帶 fail:true ⇒ 每小時只採信 2 場
  const q = mkQ(srv), codes = []; for (let i = 0; i < 3; i++) { await both(q); await q.post(1, 'leave', { fail: true }); codes.push((await q.join(1)).body.code || 'ok'); await q.post(1, 'leave'); } assert.deepEqual(codes, ['ok', 'ok', 'ranked-cooldown']);
};
E.own = async ({ srv }) => {   // 亂報別場、還沒接受的 ⇒ 不採信
  const q = mkQ(srv), { id } = await both(q); await q.post(1, 'leave', { fail: true, matchId: 'rqother1' }); assert.equal((await q.join(1)).body.code, 'ranked-cooldown', '報別場不能免責'); const w = mkQ(srv); await w.join(1); await w.join(2); const m = [...w.L.api._rqMatches.values()][0]; await w.post(1, 'leave', { fail: true, report: true, matchId: m.id }); await w.post(2, 'accept', { matchId: m.id, accept: true }); await w.post(1, 'accept', { matchId: m.id, accept: true }); await w.post(1, 'leave'); assert.equal((await w.join(1)).body.code, 'ranked-cooldown', '接受前先報 ⇒ 不算'); assert.ok(id);
};
E.fake = async ({ srv }) => {   // 送假房號再離開 ⇒ 不能免罰
  const q = mkQ(srv), { id, host } = await both(q); assert.equal((await q.post(host, 'room', { matchId: id, roomCode: 'ZZZZ99' })).code, 409); await q.post(host, 'leave'); assert.equal((await q.join(host)).body.code, 'ranked-cooldown');
};
E.slow = async ({ srv }) => {   // 等超過 15 秒的失敗不佔次數
  const q = mkQ(srv); for (let i = 0; i < 2; i++) { const { id } = await both(q); q.L.api._rqMatches.get(id).deadline -= 16000; await q.post(1, 'leave', { fail: true, matchId: id }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown'); await q.post(1, 'leave'); } await both(q); await q.post(1, 'leave', { fail: true }); assert.notEqual((await q.join(1)).body.code, 'ranked-cooldown', '次數要還在');
};
E.server = async ({ srv }) => {   // 伺服器自己知道的失敗（讀房間時資料庫出錯）⇒ 不必前端說、也不佔次數
  for (let i = 0; i < 1; i++) { const q = mkQ(srv, {}, {}, { fault: async (n, op) => { if (n === 'rooms' && op === 'findOne') throw new Error('db'); } }); for (let k = 0; k < 3; k++) { const { id, host } = await both(q); const r = await q.post(host, 'room', { matchId: id, roomCode: 'ABCDEF' }); assert.ok(r.code >= 400); await q.post(host, 'leave'); assert.notEqual((await q.join(host)).body.code, 'ranked-cooldown', '第 ' + k + ' 次'); await q.post(1, 'leave'); await q.post(2, 'leave'); } }
};
E.off = async ({ srv }) => { const q = mkQ(srv, { fleeCooldownSec: 0 }); for (let i = 0; i < 4; i++) { await both(q); await q.post(1, 'leave'); assert.equal((await q.join(1)).code, 200, '預設 0 ⇒ 永遠不罰'); await q.post(1, 'leave'); } };
await t('E1 自動失敗回報每人每小時最多採信 2 場', () => E.limit(CUR));
await t('E2 只認自己的、雙方已接受的配對', () => E.own(CUR));
await t('E3 伺服器看得到的建房失敗 ⇒ 一律不罰', () => E.server(CUR));
await t('E5 假房號不能免罰', () => E.fake(CUR));
await t('E6 等超過 15 秒的失敗不佔次數', () => E.slow(CUR));
await t('E4 冷卻 0 ⇒ 不罰', () => E.off(CUR));

// ── F ──
const F = {};
const many = (n) => Array.from({ length: n }, (_, i) => RW('m' + String(i).padStart(5, '0'), 900 + (i % 9), { finishedAt: NOW - 500000 + i, points: 5 }));
const world = (rw, over = {}) => base({ rankedConfig: CFG({ tournRewardEnabled: true, rewardSince: 1, rewardSeasonCap: 60, ...over }), rankedPlayers: [P(1, 1500, { games: 20 })], rankedRewards: rw });
const stat = (L, id) => { const r = L.data.rankedRewards.find((x) => x._id === id); return [r.status, r.skip]; };
F.strict = async ({ srv }) => { const L = load(srv, { ...world([RW('a-new', 1, { finishedAt: NOW - 1000 }), ...many(5000), RW('z-old', 1, { finishedAt: NOW - 900000 })]), rankedSeasons: [{ ...SEASON, endedEarly: true }] }); await L.api._rkRewardSweep(await L.api._rkGetConfig(), L.data.rankedSeasons[0]); assert.deepEqual([stat(L, 'z-old'), stat(L, 'a-new')], [['applied', undefined], ['skipped', 'cap']], '先結束的先入帳'); };
F.resume = async ({ srv }) => {   // 平常：舊單在第一批時本人被保留，斷點往後到第二批時已解除 ⇒ 仍先入舊的（v2.25：第二批先跳過較晚的那張，下一輪從頭依時間做；不再為了補齊另外查）
  const L = load(srv, world([RW('b-old', 1, { finishedAt: NOW - 900000 }), ...many(5000), RW('a-new', 1, { finishedAt: NOW - 1000 })])), p = L.data.rankedPlayers[0], cfg = await L.api._rkGetConfig(); p.holds = ['x']; await L.api._rkRewardSweep(cfg); assert.deepEqual(stat(L, 'b-old'), ['pending', undefined]); p.holds = []; await L.api._rkRewardSweep(cfg); assert.deepEqual(stat(L, 'a-new'), ['pending', undefined], '較晚的不可以先入帳'); await L.api._rkRewardSweep(cfg); await L.api._rkRewardSweep(cfg); assert.deepEqual([stat(L, 'b-old'), stat(L, 'a-new')], [['applied', undefined], ['skipped', 'cap']]);
};
F.tie = async ({ srv }) => {   // 同一時刻結束、跨批 ⇒ 不漏不重
  const rw = Array.from({ length: 5200 }, (_, i) => RW('k' + String((i * 7919) % 5200).padStart(5, '0'), i % 26 === 0 ? 1 : 900 + (i % 9), { finishedAt: NOW - 5000, points: 1 })), L = load(srv, { ...world(rw, { rewardSeasonCap: 5000 }), rankedSeasons: [{ ...SEASON, endedEarly: true }] }); await L.api._rkRewardSweep(await L.api._rkGetConfig(), L.data.rankedSeasons[0]); assert.equal(L.data.rankedRewards.filter((r) => r.email === em(1) && r.status === 'applied').length, 200); assert.equal(L.data.rankedPlayers[0].rating, 1700);
};
F.block = async ({ srv }) => {   // 同一人較早那張這次沒寫成 ⇒ 較晚的也不可以先入帳
  let hit = 0; const L = load(srv, world([RW('b-old', 1, { finishedAt: NOW - 9000 }), RW('a-new', 1)]), { fault: async (n, op, f, ph) => { if (n === 'rankedPlayers' && op === 'updateOne' && ph === 'before' && !hit++) L.data.rankedPlayers[0].ver = 99; } }); L.data.rankedPlayers[0].ver = 1; const cfg = await L.api._rkGetConfig(); await L.api._rkRewardSweep(cfg); assert.deepEqual([stat(L, 'b-old')[0], stat(L, 'a-new')[0]], ['pending', 'pending']); await L.api._rkRewardSweep(cfg); assert.deepEqual([stat(L, 'b-old'), stat(L, 'a-new')], [['applied', undefined], ['skipped', 'cap']]);
};
await t('F1 5,002 張：先結束的先入帳（季末）', () => F.strict(CUR));
await t('F2 斷點續掃時補齊同一人較早的單子', () => F.resume(CUR));
await t('F4 同一時刻結束的 5,200 張跨批 ⇒ 不漏不重', () => F.tie(CUR));
await t('F3 較早那張沒寫成 ⇒ 較晚的留到下次', () => F.block(CUR));

await t('Y1 HEAD-FAIL：v6.752 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6753 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return [k, norm(r.out)]; })), ok = [];
  for (const [k, f] of Object.entries({ A_gate: A.gate, A_wait: A.wait, A_scan: A.scan, A_wired: A.wired, B_tabs: B.tabs, B_race: B.race, B_order: B.order, B_late: B.late, B_old: B.old, B_match: B.match, B_accept: B.accept, E_slow: E.slow, F_tie: F.tie, B_handoff: B.handoff, C1, D_settle: D.settle, D_quiet: D.quiet, E_limit: E.limit, E_own: E.own, E_server: E.server, E_off: E.off, F_strict: F.strict, F_resume: F.resume, F_block: F.block })) { try { await f(O); ok.push(k); } catch { /* 預期 */ } }
  assert.deepEqual(ok, ['E_slow', 'F_tie', 'D_quiet', 'E_off', 'F_resume'], '這五項是回歸保護（F_resume：v2.25 改成下一輪依序做，多跑幾次後新舊結果相同；中間不搶先由突變與 test-v6754 守）');
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f, k = 'srv') => { assert.equal(CUR[k].split(a).length - 1, 1, '突變錨點不唯一：' + name); let tm; const dead = new Promise((_, no) => { tm = setTimeout(() => no(new Error('卡住')), 15000); });   // 有些突變會讓請求永遠等不到 ⇒ 算翻紅
    try { await Promise.race([f({ ...CUR, [k]: CUR[k].replace(a, () => b) }), dead]); alive.push(name); } catch { /* 預期 */ } finally { clearTimeout(tm); } };
  await mut('超時就發第二張', 'if (!_ahRun) return', 'if (!_ahRun || Date.now() - _ahRun.at > ADMIN_HEAVY_MAX_MS) return', A.gate);
  await mut('超時不自己停', "if (Date.now() - me.at > ADMIN_HEAVY_MAX_MS) throw new Error('統計超過時間上限，已中止');", '', A.scan);
  await mut('放手不離隊', 'if (k >= 0) _ahWait.splice(k, 1);', '', A.wait);
  await mut('統計不檢查時間', 'if (w && check) check();', '', A.scan);
  await mut('一般配對不看流程', 'if (!_cmFlow.leave(me.uid, req.body)) return res.json(_cmIdle());', '_cmFlow.leave(me.uid, req.body);', B.tabs);
  await mut('積分賽不看流程', 'if (!_rqFlow.leave(me.uid, req.body)) return res.json(_rqIdle());', '_rqFlow.leave(me.uid, req.body);', B.tabs);
  await mut('先等完的搶走', 'if (e && f.n >= (e.fn || 0))', 'if (e)', B.race);
  await mut('等待後不接手', "if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) { _rqFlow.take(f);", 'if (_rqQueue.has(me.uid) || _rqByUid.has(me.uid)) {', B.order);
  await mut('晚到的取消照動', 'if (late) { const x = side(uid); return !!x && over(uid, x.cid); }', '', B.late);   // v2.25 同步（Rule 40）
  await mut('加入途中的不作廢', 'if (hit(f.cid)) { f.killed = true; stop(f.cid); }', '', B.late);
  await mut('取消先到不記', 'return this.killed || over(uid, cid);', 'return this.killed;', B.late);
  await mut('只換一份', 'for (const e of [queue.get(f.uid), side(f.uid)])', 'for (const e of [side(f.uid)])', B.match);
  await mut('手動取消當自動', '{ mcid: opts.flow.cid }', '{ cid: opts.flow.cid }', B.tabs, 'api');
  await mut('交接不帶代號', 'd.onEnter(v, flow);', 'd.onEnter(v);', B.handoff, 'client');
  await mut('選戴不登記', 'const wr = await _rkFrvTrack(db.collection(PROF_COLL).updateOne(cas,', 'const wr = await (db.collection(PROF_COLL).updateOne(cas,', C1);
  await mut('不看領過獎的人', 'else if (p.rewardTotal > 0) paid.push(p._id);', '', D.settle);
  await mut('全部未定級都查', 'else if (p.rewardTotal > 0) paid', 'else paid', D.quiet);
  await mut('回報不限次數', 'if (claim && l.filter(', 'if (false && l.filter(', E.limit);
  await mut('別場也免這一場', "m.phase !== 'accept' && faultId !== m.id && ", "m.phase !== 'accept' && !faultId && ", E.own);
  await mut('建房失敗不算', "m.phase = 'create'; m.roomErr = true; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中", "m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中", E.server);
  await mut('假房號也免', "if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue", "if (m.phase === 'verifying') m.phase = 'create'; if (m.phase === 'create') m.roomErr = true; }\n        _rqQueue", E.fake);
  await mut('慢的也佔次數', '!m || _rqFleeEarly(m, now)', 'true', E.slow);
  await mut('已取消的也接手', 'return !!k && n <= k.n;', 'return false;', B.accept);
  await mut('接受不接手', '_cmFlow.adopt(me.uid, body);', '', B.accept);
  await mut('單子不看 _id', 'RK_RW_ORDER = { finishedAt: 1, _id: 1 }', 'RK_RW_ORDER = { finishedAt: 1 }', F.tie);
  await mut('依 _id 分批', 'RK_RW_ORDER = { finishedAt: 1, _id: 1 }', 'RK_RW_ORDER = { _id: 1 }', F.strict);
  await mut('續掃忘了前面沒入帳的人', 'const late = last ? last.late : new Set()', 'const late = new Set()', F.resume);
  await mut('前一張沒成照入後一張', "if (r === 'wait') late.add(rw.email);", '', F.block);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.753：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
