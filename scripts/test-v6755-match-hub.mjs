#!/usr/bin/env node
// v6.755 守衛（伺服器 v2.26）：跨頁配對（換頁照樣排、可同時排一般對戰與積分賽）＋外觀統一。
//   A 伺服器：兩邊同時排的規則（先配到哪個就打哪個、絕不同時配到兩場、暫停與恢復、等待時間不變、查詢合併）
//   B 前端管理員（真的 match-hub＋match-api 接真的伺服器區塊）　C 小列與視窗（真的編譯掛載）　D 接線　E 外觀統一　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { NOW, SEASON, CFG_OPEN, P, U, DECK, base, ROOM, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '7f38681e2c7dd398495377c5026761a1230d6992';   // v6.754
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
import { pwLaunch } from './lib/pw.mjs';
import { load as loadPage } from './lib/ranked-player-harness-v6743.mjs';
import { compile } from 'svelte/compiler';
const FILES = { srv: 'oracle-admin/server_admin_patch.js', hub: 'src/lib/casual-match/match-hub.ts', client: 'src/lib/ranked/ranked-match-client.ts', api: 'src/lib/casual-match/match-api.ts', live: 'src/lib/casual-match/match-hub-live.ts', dock: 'src/lib/casual-match/MatchDock.svelte', layout: 'src/routes/+layout.svelte', page: 'src/routes/game/+page.svelte', decks: 'src/routes/decks/+page.svelte', cards: 'src/routes/cards/+page.svelte', prof: 'src/lib/profile/PlayerProfileEditor.svelte', posts: 'src/routes/deck-posts/+page.svelte', pick: 'src/lib/ui/FirstPrefPicker.svelte', row: 'src/lib/decks/DeckToolRow.svelte', panel: 'src/lib/ranked/RankedMatchPanel.svelte', core: 'src/lib/notify-core.ts', pop: 'src/lib/tournament/CheckinPopup.svelte', rk: 'src/routes/ranked/+page.svelte' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const em = (n) => 'p' + n + '@x.com';
const gate = () => { let open; const p = new Promise((r) => { open = r; }); return { p, open }; };
const CFG = (over = {}) => [{ ...CFG_OPEN, config: { ...CFG_OPEN.config, blockSameIp: false, ...over } }];
const settle = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };

// ── A 伺服器 ──
const players = [1, 2, 3, 4].map((n) => P(n, 1700 + n, { games: 20 }));
const mk = (srv, o = {}) => { const L = loadRanked(srv.replace("_rkRate('rqjoin:' + me.email, 10, 60000)", '_rkRate(me.email, 1e6, 60000)'), base({ rankedConfig: CFG(), rankedPlayers: players, friends: [] }), { with185: true, ...o }); const call = (n, k, p, b = {}) => L.callAs(U(n), `POST /api/${k}-match/${p}`, { deckEntries: DECK, name: '名' + n, ...b }, '9.0.0.' + n).then((r) => r.body); const st = async (n, k) => (await call(n, k, 'poll')).state; return { L, call, st }; };
const clock = () => { const c = { now: Date.now() }; c.D = class extends Date { constructor(...a) { if (a.length) super(...a); else super(c.now); } static now() { return c.now; } }; return c; };
const A = {};
A.both = async ({ srv }) => {   // 可以同時排；一般先配到 ⇒ 積分賽暫停；雙方接受 ⇒ 積分賽退出
  const s = mk(srv); assert.equal((await s.call(1, 'ranked', 'join')).state, 'searching'); assert.equal((await s.call(1, 'casual', 'join')).state, 'searching', '可以同時排');
  const m = (await s.call(2, 'casual', 'join')).matchId; assert.ok(m); assert.equal(await s.st(1, 'casual'), 'found'); assert.equal(await s.st(1, 'ranked'), 'searching', '還在排，只是暫停');
  assert.equal((await s.call(3, 'ranked', 'join')).state, 'searching', '暫停中 ⇒ 不可以同時配到積分賽'); s.L.api.__setPairAt(0); assert.equal(await s.st(3, 'ranked'), 'searching', '之後的完整配對也不可以');
  await s.call(1, 'casual', 'accept', { matchId: m, accept: true }); assert.equal(await s.st(1, 'ranked'), 'searching'); await s.call(2, 'casual', 'accept', { matchId: m, accept: true }); assert.ok(['host', 'wait-host'].includes(await s.st(1, 'casual'))); assert.equal(await s.st(1, 'ranked'), 'idle', '成立 ⇒ 積分賽退出'); assert.equal((await s.call(1, 'ranked', 'join')).code, 'ranked-busy', '正在進入對戰 ⇒ 不可以再排');
};
A.reverse = async ({ srv }) => {   // 反過來：積分賽先配到
  const s = mk(srv); await s.call(1, 'casual', 'join'); await s.call(1, 'ranked', 'join'); const m = (await s.call(2, 'ranked', 'join')).matchId; assert.ok(m); assert.equal((await s.call(3, 'casual', 'join')).state, 'searching', '一般對戰要暫停'); assert.equal(await s.st(3, 'casual'), 'searching');
  for (const n of [1, 2]) await s.call(n, 'ranked', 'accept', { matchId: m, accept: true }); assert.equal(await s.st(1, 'casual'), 'idle'); assert.equal((await s.call(1, 'casual', 'join')).code, 'casual-match-busy');
};
A.resume = async ({ srv }) => {   // 沒成立 ⇒ 另一邊自動恢復，等待時間與順序不變
  const s = mk(srv); await s.call(1, 'ranked', 'join'); await s.call(1, 'casual', 'join'); const q = s.L.api._rqQueue.get('u1'), at = q.joinedAt; const m = (await s.call(2, 'casual', 'join')).matchId; await s.call(3, 'ranked', 'join'); await s.call(2, 'casual', 'accept', { matchId: m, accept: false });
  assert.equal(await s.st(1, 'casual'), 'searching'); assert.equal(s.L.api._rqQueue.get('u1').joinedAt, at, '等待時間不重算'); s.L.api.__setPairAt(0); assert.equal(await s.st(1, 'ranked'), 'found', '恢復後就能配到');
};
A.never = async ({ srv }) => {   // 隨機操作：任何時候一個人都不可以同時在兩場進行中的配對
  let seed = 7; const rnd = (n) => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }; const k0 = clock(), s = mk(srv, { Date: k0.D }); let made = 0;
  for (let i = 0; i < 3000; i++) {
    k0.now += rnd(5) ? rnd(700) : 9000; const n = 1 + rnd(4), k = rnd(2) ? 'casual' : 'ranked', op = rnd(6); s.L.api.__setPairAt(0);
    if (op < 2) await s.call(n, k, 'join'); else if (op < 4) { const v = await s.call(n, k, 'poll'); if (v.state === 'found') await s.call(n, k, 'accept', { matchId: v.matchId, accept: rnd(4) > 0 }); } else if (op === 4) await s.call(n, k, 'leave'); else await s.L.callAs(U(n), 'POST /api/casual-match/queue-poll', {}, '9.0.0.' + n);
    for (let u = 1; u <= 4; u++) { const c = await s.st(u, 'casual'), r = await s.st(u, 'ranked'), busy = (x) => ['found', 'host', 'wait-host'].includes(x); assert.ok(!(busy(c) && busy(r)), `第 ${i} 步：玩家 ${u} 同時配到兩場（${c}／${r}）`); if (['host', 'wait-host'].includes(c)) { made++; assert.equal(r, 'idle'); } if (['host', 'wait-host'].includes(r)) assert.equal(c, 'idle'); }
  }
  assert.ok(made > 20, '要真的有成立的場次：' + made);
};
A.stale = async ({ srv }) => {   // 積分賽那場過期、但沒有人再查積分賽 ⇒ 一般對戰不可以一直暫停
  const k0 = clock(), s = mk(srv, { Date: k0.D }); await s.call(1, 'casual', 'join'); await s.call(1, 'ranked', 'join'); assert.ok((await s.call(2, 'ranked', 'join')).matchId);
  for (let i = 0; i < 20; i++) { k0.now += 3000; await s.call(1, 'casual', 'poll'); } await s.call(3, 'casual', 'join'); for (let i = 0; i < 4; i++) { k0.now += 3000; await s.call(1, 'casual', 'poll'); await s.call(3, 'casual', 'poll'); } assert.equal(await s.st(1, 'casual'), 'found');
};
A.done = async ({ srv }) => {   // 打完很久（沒有送出離開）、建房過期 ⇒ 沒有人排那一種也不可以一直擋；剛交付照舊擋
  for (const [a, b] of [['ranked', 'casual'], ['casual', 'ranked']]) for (const room of [true, false]) { const k0 = clock(), s = mk(srv, { Date: k0.D }); await s.call(1, a, 'join'); const m = (await s.call(2, a, 'join')).matchId; for (const n of [1, 2]) await s.call(n, a, 'accept', { matchId: m, accept: true }); const host = (await s.st(1, a)) === 'host' ? 1 : 2; if (room && a === 'casual') await s.call(host, a, 'room', { matchId: m, roomCode: 'AB12' }); assert.equal((await s.call(1, b, 'join')).code, b + (b === 'casual' ? '-match-busy' : '-busy')); k0.now += 3 * 3600000; assert.equal((await s.call(1, b, 'join')).state, 'searching', a + ' 過期後可以排 ' + b); }
};
A.poll = async ({ srv }) => {   // 合併查詢：一次更新兩邊；代號各看各的；不多讀資料庫
  let db = 0; const s = mk(srv, { fault: async () => { db++; } }); await s.call(1, 'casual', 'join', { cid: 'tabtabtabA-1' }); await s.call(1, 'ranked', 'join', { cid: 'tabtabtabA-2' }); for (const q of [s.L.api._rqQueue]) q.get('u1').lastSeen = 1;
  await s.st(1, 'ranked'); const d0 = db; const r = await s.call(1, 'casual', 'queue-poll', { casual: { cid: 'tabtabtabA-1' }, ranked: { cid: 'tabtabtabA-2' } }); assert.equal(db, d0, '查詢不讀資料庫'); assert.deepEqual([r.casualMatchApi, r.state, r.ranked.state], [1, 'searching', 'searching']); assert.ok(s.L.api._rqQueue.get('u1').lastSeen > 1);
  await s.call(1, 'casual', 'leave', { cid: 'tabtabtabA-1' }); const q = await s.call(1, 'casual', 'queue-poll', { casual: { cid: 'tabtabtabA-1' }, ranked: { cid: 'tabtabtabA-2' } }); assert.deepEqual([q.state, q.ranked.state], ['idle', 'searching']); assert.ok(!JSON.stringify(q).includes('@'));
};
await t('A1 同時排；一般先配到 ⇒ 積分賽暫停、成立才退出', () => A.both(CUR));
await t('A2 反過來也一樣', () => A.reverse(CUR));
await t('A3 沒成立 ⇒ 自動恢復，等待時間不變', () => A.resume(CUR));
await t('A4 隨機 3,000 步（時間會前進）：永遠不會同時配到兩場', () => A.never(CUR));
await t('A6 過期沒人收的配對不會讓另一種一直暫停', () => A.stale(CUR));
await t('A7 打完很久或建房過期的配對不會一直擋著另一種', () => A.done(CUR));
await t('A5 合併查詢：一次更新兩邊、零資料庫讀取', () => A.poll(CUR));

// ── B 前端管理員 ──
let nb = 0;
async function hubMod(S) {
  const src = { '/hub': S.hub, '/client': S.client, '/api': S.api };
  const o = await build({ stdin: { contents: "export { createMatchHub } from '/hub'; export * as api from '/api';", loader: 'ts', resolveDir: ROOT }, bundle: true, write: false, format: 'esm', logLevel: 'silent', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://api.test"}' }, plugins: [{ name: 's', setup(b) {
    b.onResolve({ filter: /.*/ }, (a) => (a.path === '$lib/firebase' ? { path: 'fb', namespace: 'x' } : /match-hub$|^\/hub$/.test(a.path) ? { path: '/hub', namespace: 'x' } : /ranked-match-client$/.test(a.path) ? { path: '/client', namespace: 'x' } : /match-api$|^\/api$/.test(a.path) ? { path: '/api', namespace: 'x' } : /poll-slot$/.test(a.path) ? { path: join(ROOT, 'src/lib/casual-match/poll-slot.ts') } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'x' }, (a) => ({ contents: a.path === 'fb' ? 'export const auth = globalThis.__AUTH;' : src[a.path], loader: 'ts', resolveDir: ROOT })); } }] });
  return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64'));
}
/** 真的管理員＋真的請求程式＋真的伺服器；時鐘自己推。 */
async function rig(S, o = {}) {
  const s = mk(S.srv), wire = []; globalThis.__AUTH = { currentUser: { uid: 'u1', isAnonymous: false, getIdToken: async () => '1' } }; const keep = globalThis.fetch; let net = null;
  globalThis.fetch = async (u, q) => { const p = String(u).replace('https://api.test', ''); wire.push(p.replace('/api/', '')); if (net) await net; if (o.old && p.endsWith('queue-poll')) return { status: 404, ok: false, json: async () => ({}) }; s.L.api.__setPairAt(0); const r = await s.L.callAs(U(1), 'POST ' + p, JSON.parse(q.body), '9.0.0.1'); return { status: r.code, ok: r.code === 200, json: async () => r.body }; };
  const M = await hubMod(S), timers = new Map(); let id = 0, now = 0, view = {}; const enter = [], found = [], ended = [], a = M.api;
  const hub = M.createMatchHub({ begin: () => a.newMatchFlow(), join: (k, m, f) => a.casualMatchJoin(m.deck.entries, m.deck.name, m.name, k, f), poll: (k, f, sg) => a.casualMatchPoll(k, f, sg), pollBoth: a.matchPollBoth, accept: (k, i, ok, f) => a.casualMatchAccept(i, ok, k, f), leave: (k, keepalive, flow, auto) => { void a.casualMatchLeave({ keepalive, flow, auto }, k); }, pollMs: a.casualMatchPollMs, setTimer: (f, ms) => { timers.set(++id, { f, at: now + ms }); return id; }, clearTimer: (x) => timers.delete(x), now: () => now, onChange: (v) => { view = v; }, onFound: (k) => found.push(k), onEnter: (h) => enter.push(h), onEnd: (k, why) => ended.push(k + '：' + why) });
  const run = async (ms) => { const end = now + ms; for (;;) { const nx = [...timers].sort((x, y) => x[1].at - y[1].at)[0]; if (!nx || nx[1].at > end) break; timers.delete(nx[0]); now = nx[1].at; nx[1].f(); await settle(); } now = end; };
  const meta = { uid: 'u1', deck: { id: 'd', name: '牌', entries: DECK }, name: '甲', firstPref: 'first' };
  return { ...s, hub, wire, run, meta, enter, found, ended, timers, stall: (p) => { net = p; }, get v() { return view; }, done: () => { globalThis.fetch = keep; delete globalThis.__AUTH; } };
}
const withRig = (f, o) => async (S) => { const r = await rig(S, o); try { await f(r); } finally { r.done(); } };
const state = (r, k) => r.v[k]?.state.view?.state ?? 'idle';
const B = {};
B.load = async (S) => {   // 請求數：只排一種 30 秒 vs 同時排兩種 30 秒
  const n = async (kinds, o) => { const r = await rig(S, o); try { for (const k of kinds) await r.hub.start(k, r.meta); r.wire.length = 0; await r.run(30000); return { n: r.wire.length, both: r.wire.filter((x) => x.endsWith('queue-poll')).length, st: kinds.map((k) => state(r, k)) }; } finally { r.done(); } };
  const one = await n(['ranked']), two = await n(['ranked', 'casual']), old = await n(['ranked', 'casual'], { old: true }); assert.equal(one.n, 10); assert.ok(two.n <= one.n + 1, `同時排兩種 ${two.n} 次、只排一種 ${one.n} 次`); assert.equal(two.both, two.n); assert.deepEqual(two.st, ['searching', 'searching']); assert.ok(old.n >= 20, '各查各的也不可以有一種停掉：' + old.n); assert.equal(old.both, 1, '舊伺服器 ⇒ 試一次就改成各查各的'); assert.deepEqual(old.st, ['searching', 'searching']); return { one: one.n, two: two.n };
};
B.win = withRig(async (r) => {   // 一般先配到、雙方接受 ⇒ 交接資料是一般對戰、積分賽收掉、之後不再查詢
  await r.hub.start('ranked', r.meta); await r.hub.start('casual', r.meta); const m = (await r.call(2, 'casual', 'join')).matchId; await r.run(3100); assert.deepEqual([state(r, 'casual'), state(r, 'ranked'), r.found], ['found', 'searching', ['casual']]);
  await r.hub.answer('casual', true); await r.call(2, 'casual', 'accept', { matchId: m, accept: true }); await r.run(1100); assert.equal(r.enter.length, 1); const h = r.enter[0]; assert.deepEqual([h.kind, h.uid, h.deck.id, h.name, h.firstPref], ['casual', 'u1', 'd', '甲', 'first']); assert.ok(h.cid && ['host', 'wait-host'].includes(h.view.state)); assert.equal(r.v.ranked, null); assert.equal(r.v.casual.state.entered, true);
  const n = r.wire.filter((x) => x.includes('poll')).length; await r.run(9000); assert.equal(r.wire.filter((x) => x.includes('poll')).length, n, '進場後不再查詢'); assert.ok(!r.wire.some((x) => x === 'casual-match/leave'), '剛成立的配對不可以退掉'); r.hub.stopAll('x'); r.hub.stopAll('', true); await settle(); assert.ok(!r.wire.some((x) => x === 'casual-match/leave')); r.hub.entered(); assert.equal(r.hub.any(), false);
});
B.back = withRig(async (r) => {   // 對手拒絕 ⇒ 兩邊都繼續
  await r.hub.start('ranked', r.meta); await r.hub.start('casual', r.meta); const m = (await r.call(2, 'casual', 'join')).matchId; await r.run(3100); await r.hub.answer('casual', true); await r.call(2, 'casual', 'accept', { matchId: m, accept: false }); await r.run(3100); assert.deepEqual([state(r, 'casual'), state(r, 'ranked')], ['searching', 'searching']); assert.ok(/沒有接受/.test(r.v.casual.state.notice));
});
B.stop = withRig(async (r) => {   // 各自取消、進別的對戰全部取消、換帳號
  await r.hub.start('ranked', r.meta); await r.hub.start('casual', r.meta); r.hub.stop('casual'); await settle(); assert.deepEqual([state(r, 'casual'), state(r, 'ranked')], ['idle', 'searching']); await r.run(3100); assert.equal(await r.st(1, 'casual'), 'idle'); assert.equal(await r.st(1, 'ranked'), 'searching', '取消一種不影響另一種');
  await r.hub.start('casual', r.meta); r.hub.stopAll('已經開始對戰，配對已取消'); await settle(); assert.equal(r.hub.any(), false); assert.ok(r.v.ranked.state.notice.includes('已經開始對戰')); assert.deepEqual([await r.st(1, 'casual'), await r.st(1, 'ranked')], ['idle', 'idle']);
  await r.hub.start('ranked', r.meta); r.hub.account('u1'); assert.equal(state(r, 'ranked'), 'searching'); r.hub.account(''); await settle(); assert.equal(state(r, 'ranked'), 'idle'); assert.ok(r.v.ranked.state.error.includes('帳號已經變更')); const n = r.wire.length; await r.run(9000); assert.equal(r.wire.length, n, '收掉之後不再查詢');
});
B.slow = withRig(async (r) => {   // 合併查詢卡住時按取消、之後照常；同時最多一個查詢在路上
  await r.hub.start('ranked', r.meta); await r.hub.start('casual', r.meta); let go; r.stall(new Promise((x) => { go = x; })); r.wire.length = 0; await r.run(12000); assert.equal(r.wire.filter((x) => x.includes('poll')).length, 1, '同時最多一個查詢'); r.hub.stop('ranked'); r.stall(null); go(); await settle(40); await r.run(6100); assert.deepEqual([state(r, 'ranked'), state(r, 'casual')], ['idle', 'searching'], '晚到的合併回應不可以讓已取消的那一種復活'); assert.ok(r.timers.size <= 1);
});
B.adopt = withRig(async (r) => {   // 對手沒開成房 ⇒ 對戰頁把那一輪交回來，繼續排，不重新加入
  await r.hub.start('casual', r.meta); const m = (await r.call(2, 'casual', 'join')).matchId; await r.run(3100); await r.hub.answer('casual', true); await r.call(2, 'casual', 'accept', { matchId: m, accept: true }); await r.run(1100); const h = r.enter[0]; r.hub.entered(); const n = r.wire.filter((x) => x.endsWith('join')).length; r.hub.adopt('casual', r.meta, { casualMatchApi: 1, state: 'searching', waitingCount: 1, waitedMs: 5000, notice: '對手開房失敗' }, { who: globalThis.__AUTH.currentUser, cid: h.cid }); assert.equal(state(r, 'casual'), 'searching'); assert.ok(r.hub.any()); await r.run(100); assert.equal(r.wire.filter((x) => x.endsWith('join')).length, n); assert.equal(r.timers.size, 1);
});
B.late = async (S) => {   // 加入途中就取消 ⇒ 伺服器不留幽靈
  const r = await rig(S); try { let go; r.stall(new Promise((x) => { go = x; })); const p = r.hub.start('ranked', r.meta); await settle(); r.hub.stopAll('', true); r.stall(null); go(); await p; await settle(40); assert.equal(await r.st(1, 'ranked'), 'idle'); assert.equal(r.hub.any(), false); } finally { r.done(); }
};
B.end = withRig(async (r) => {   // 不是玩家自己按的才通知
  await r.hub.start('casual', r.meta); let mm = (await r.call(2, 'casual', 'join')).matchId; await r.run(3100); await r.hub.answer('casual', true); await r.call(2, 'casual', 'accept', { matchId: mm, accept: false }); await r.run(3100); assert.ok(r.v.casual.state.notice, '有上一次的說明'); r.hub.stop('casual'); assert.deepEqual(r.ended, [], '自己按取消 ⇒ 不通知'); await settle(); await r.hub.start('casual', r.meta); await r.call(1, 'casual', 'leave'); await r.run(3100); assert.equal(r.ended.length, 1); assert.ok(r.ended[0].startsWith('casual：配對已中斷')); await r.hub.start('ranked', r.meta); r.hub.account('u9'); assert.equal(r.ended.length, 2); assert.ok(r.ended[1].includes('帳號已經變更'));
  r.hub.account('u1'); await r.hub.start('casual', r.meta); await r.call(2, 'casual', 'join'); await r.run(3100); await r.hub.answer('casual', false); assert.equal(r.ended.length, 2, '自己拒絕 ⇒ 不通知'); r.hub.stopAll('', true); assert.equal(r.ended.length, 2);
});
await t('B8 排隊被結束 ⇒ 通知一次原因；自己取消、拒絕不通知', () => B.end(CUR));
await t('B1 同時排兩種的請求數與只排一種一樣；舊伺服器自動改成各查各的', async () => { const x = await B.load(CUR); console.log(`      30 秒：只排一種 ${x.one} 次、同時排兩種 ${x.two} 次`); });
await t('B2 先成立的進對戰，另一種收掉；剛成立的不會被退掉', () => B.win(CUR));
await t('B3 沒成立 ⇒ 兩邊都繼續', () => B.back(CUR));
await t('B4 各自取消、進別的對戰、換帳號', () => B.stop(CUR));
await t('B5 查詢卡住時取消；同時最多一個查詢在路上', () => B.slow(CUR));
await t('B6 對手沒開成房 ⇒ 接回來繼續排', () => B.adopt(CUR));
await t('B7 加入途中取消 ⇒ 不留幽靈', () => B.late(CUR));

// ── C 小列與視窗 ──
const C = async (S, browser) => {
  const dockP = join(ROOT, FILES.dock), host = `<script>import Dock from ${JSON.stringify(dockP)}; import { matchInline } from ${JSON.stringify(join(ROOT, 'src/lib/casual-match/match-dock-signal.ts'))}; let p = $state('/decks'); T.inline = (v) => matchInline.set(v); T.path = (x) => { p = x; };</script><Dock pathname={p} />`;
  const o = await build({ stdin: { contents: "import { mount } from 'svelte'; import H from 'virtual:host'; mount(H, { target: document.getElementById('app') });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser', 'svelte'], logLevel: 'silent', plugins: [{ name: 'c', setup(b) {
    b.onResolve({ filter: /^virtual:host$/ }, () => ({ path: 'h', namespace: 'h' })); b.onLoad({ filter: /.*/, namespace: 'h' }, () => ({ contents: compile(host, { generate: 'client', filename: 'h.svelte' }).js.code, loader: 'js', resolveDir: ROOT }));
    b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'p', namespace: 's' })); b.onResolve({ filter: /match-hub-live$/ }, () => ({ path: 'l', namespace: 's' })); b.onResolve({ filter: /^\.\/match-hub$/ }, () => ({ path: 'k', namespace: 's' }));
    b.onLoad({ filter: /.*/, namespace: 's' }, (a) => ({ resolveDir: ROOT, loader: 'js', contents: a.path === 'p' ? "export const base = '';" : a.path === 'k' ? "export const HUB_KINDS = ['ranked', 'casual'];" : "import { writable } from 'svelte/store'; export const matchView = writable({ casual: null, ranked: null }); export const matchEnterUrl = writable('/x'); export const matchNote = writable(''); export const setMatchNote = (v) => { T.log.push('note:' + v); matchNote.set(v); }; T.note = (v) => matchNote.set(v); export const matchHub = { stop: (k) => T.log.push('stop:' + k), answer: async (k, ok) => { T.log.push(k + ':' + ok); } }; T.set = (v) => matchView.set({ casual: null, ranked: null, ...v });" }));
    b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(a.path === dockP ? S.dock : readFileSync(a.path, 'utf8'), { generate: 'client', css: 'injected', filename: a.path }).js.code, loader: 'js', resolveDir: dirname(a.path) })); } }] });
  for (const w of [320, 390, 1280]) for (const theme of ['light', 'dark']) {
    const pg = await browser.newPage({ viewport: { width: w, height: 700 } }), errors = []; pg.on('pageerror', (e) => errors.push(String(e))); await pg.setContent(`<html data-theme="${theme}"><style>:root{--ui-accent:#236447;--ui-bg-elev:#eee;--ui-bg-sunken:#ddd;--ui-text:#111;--ui-border:#bbb;--ui-chip-active-bg:#236447;--ui-chip-active-text:#fff}body{margin:0}</style><div style="height:900px"></div><div id="app"></div></html>`); await pg.evaluate(() => { window.T = { log: [] }; }); await pg.addScriptTag({ content: o.outputFiles[0].text });
    const E = (st, x = {}) => ({ state: { view: { state: st, waitedMs: 83000, msLeft: 12000, ...x }, entered: false, error: '', notice: '' }, at: Date.now(), deckName: 'd' }), set = (v) => pg.evaluate((y) => window.T.set(y), v), q = (s) => pg.locator(s);
    await set({ ranked: E('searching'), casual: E('searching') }); await pg.waitForTimeout(50); assert.equal(await q('.md-row').count(), 2); const txt = await q('.md-bar').innerText(); assert.ok(/積分賽配對中 1:2\d/.test(txt) && /一般對戰配對中/.test(txt), txt); assert.equal(await pg.evaluate(() => document.documentElement.getAttribute('data-match-dock')), '2');
    const g = await pg.evaluate(() => { const r = document.querySelector('.md-bar').getBoundingClientRect(); return { l: r.left, r: r.right, b: innerHeight - r.bottom, sw: document.documentElement.scrollWidth <= innerWidth, low: [...document.querySelectorAll('.md-b')].filter((e) => e.getBoundingClientRect().height < 39.5 || e.scrollWidth > e.clientWidth + 1).length }; }); assert.ok(g.l >= 0 && g.r <= w && g.sw && !g.low, JSON.stringify(g)); assert.ok(w > 1023 ? g.b >= 10 : g.b >= 60, '手機要在底部導覽列上面：' + g.b);
    await q('[aria-label="取消積分賽配對"]').click(); assert.deepEqual(await pg.evaluate(() => window.T.log), ['stop:ranked']); await pg.evaluate(() => window.T.inline({ casual: 0, ranked: 1 })); await set({ ranked: E('searching') }); await pg.waitForTimeout(30); assert.equal(await q('.md-bar').count(), 0, '頁面上已經有完整卡片 ⇒ 不重複'); assert.equal(await pg.evaluate(() => document.documentElement.hasAttribute('data-match-dock')), false);
    await pg.evaluate(() => window.T.note('一般對戰：配對已中斷，請重新開始')); await pg.waitForTimeout(30); assert.equal(await q('.md-row').count(), 1); assert.ok((await q('.md-bar').innerText()).includes('配對已中斷')); await q('.md-bar button').click(); await pg.waitForTimeout(30); assert.equal(await q('.md-bar').count(), 0);
    await set({ ranked: E('found', { opponentNick: '世界冠軍', opponentTier: 3 }), casual: E('searching') }); await pg.waitForSelector('.dlg'); let d = await q('.dlg').innerText(); assert.ok(d.includes('積分賽找到對手') && !d.includes('世界冠軍') && d.includes('一般對戰的配對先暫停'), d); assert.equal(await pg.evaluate(() => document.activeElement.textContent), '接受'); await q('.dlg .go').click(); assert.equal((await pg.evaluate(() => window.T.log)).at(-1), 'ranked:true');
    await set({ casual: E('found', { opponentNick: '小華' }) }); await pg.waitForTimeout(30); d = await q('.dlg').innerText(); assert.ok(d.includes('小華') && d.includes('一般對戰找到對手')); const r = await pg.evaluate(() => { const x = document.querySelector('.dlg').getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth && x.bottom <= innerHeight; }); assert.ok(r); await set({ casual: { ...E('host'), state: { ...E('host').state, entered: true } } }); await pg.waitForTimeout(30); assert.ok((await q('.dlg').innerText()).includes('正在進入對戰')); assert.deepEqual(errors, []); await pg.close();
  }
};
const browser = await pwLaunch('test-v6755 C 小列');
if (browser) await t('C1 小列、找到對手、正在進入：桌機與手機、淺色與深色', () => C(CUR, browser));

// ── L 真的 match-hub-live＋MatchDock：換頁 ──
const L1 = async (S, browser) => {
  const P = (p) => join(ROOT, p), over = { [P(FILES.live)]: S.live, [P(FILES.dock)]: S.dock, [P(FILES.hub)]: S.hub };
  const host = `<script>import { matchDockOn } from ${JSON.stringify(P('src/lib/casual-match/match-dock-signal.ts'))}; import Dock from ${JSON.stringify(P(FILES.dock))};</script>{#if $matchDockOn}<Dock pathname="/decks" />{/if}`;
  const stub = { '$app/paths': "export const base = '';", '$app/navigation': "export const goto = async (u) => { T.goto.push(u); history.pushState({}, '', u); }; export const preloadCode = async () => {};", '$lib/firebase': "export const auth = { currentUser: { uid: 'u1', isAnonymous: false, getIdToken: async () => '1' } };", 'firebase/auth': 'export const onAuthStateChanged = (a, f) => { f(a.currentUser); return () => {}; };', '$lib/audio/sfx': 'export const playSfx = () => {};', '$lib/audio/settings': 'export const loadAudioPrefs = () => {};' };
  const page = S.page, a = page.indexOf('  setMatchHost(cmHostHere);'), mountSrc = page.slice(a, page.indexOf('  onDestroy(() => setMatchHost(null));', a)).replace(/\/\/.*$/gm, '');   // 對戰頁掛載時真的執行的那幾行
  const o = await build({ stdin: { resolveDir: ROOT, loader: 'js', contents: `import { mount } from 'svelte'; import H from 'virtual:h'; import { startMatch, matchHub, setMatchHost } from ${JSON.stringify(P(FILES.live))}; T.start = startMatch; T.hub = matchHub; T.gameMount = () => { const cmHostHere = () => true; ${mountSrc} }; mount(H, { target: document.getElementById('app') });` }, bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser', 'svelte'], logLevel: 'silent', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://api.test"}' }, plugins: [{ name: 'l', setup(b) {
    b.onResolve({ filter: /.*/ }, (x) => (x.path in stub || x.path === 'virtual:h' ? { path: x.path, namespace: 'v' } : x.path.startsWith('$lib/') ? { path: P('src/lib/' + x.path.slice(5)) + (/\.\w+$/.test(x.path) ? '' : '.ts') } : undefined));
    b.onLoad({ filter: /.*/, namespace: 'v' }, (x) => ({ resolveDir: ROOT, loader: 'js', contents: stub[x.path] ?? compile(host, { generate: 'client', filename: 'h.svelte' }).js.code }));
    b.onLoad({ filter: /match-hub(-live)?\.ts$/ }, (x) => ({ contents: (over[x.path] ?? readFileSync(x.path, 'utf8')).replace("await import('./MatchDock.svelte')", 'await T.load()'), loader: 'ts', resolveDir: dirname(x.path) }));
    b.onLoad({ filter: /\.svelte$/ }, (x) => ({ contents: compile(over[x.path] ?? readFileSync(x.path, 'utf8'), { generate: 'client', css: 'injected', filename: x.path }).js.code, loader: 'js', resolveDir: dirname(x.path) })); } }] });
  for (const broken of [false, true]) {
    const pg = await browser.newPage(); await pg.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<body><div id="app"></div></body>' })); await pg.goto('https://site.test/decks');
    await pg.evaluate((bad) => { window.T = { goto: [], urls: [], st: 'searching', load: () => (bad ? Promise.reject(new Error('Failed to fetch')) : Promise.resolve({})) }; window.fetch = async (u) => { T.urls.push(String(u)); const s = { casualMatchApi: 1, state: T.st, matchId: 'm1', opponentNick: 'x', msLeft: 14000, waitedMs: 1000 }; if (String(u).endsWith('/accept')) s.state = T.st = 'host'; return { status: 200, ok: true, json: async () => s }; }; }, broken);
    await pg.addScriptTag({ content: o.outputFiles[0].text }); await pg.evaluate(() => T.start('casual', { uid: 'u1', deck: { id: 'd', name: 'd', entries: [] }, name: 'a', firstPref: 'random' }, () => false)); assert.deepEqual(await pg.evaluate(() => T.urls), [], '等待期間去開房 ⇒ 不排'); const go = () => pg.evaluate(() => T.start('casual', { uid: 'u1', deck: { id: 'd', name: 'd', entries: [] }, name: 'a', firstPref: 'random' })); await go();
    if (broken) { assert.deepEqual(await pg.evaluate(() => T.urls), [], '畫面程式載不到 ⇒ 不可以排進去'); await pg.close(); continue; }
    await pg.evaluate(() => { T.st = 'found'; T.hub.wake(); }); await pg.waitForSelector('.dlg .go', { timeout: 5000 }); await pg.locator('.dlg .go').click(); await pg.waitForTimeout(200); assert.deepEqual(await pg.evaluate(() => T.goto), ['/game?mode=online&match=1']); assert.ok((await pg.locator('.dlg').innerText()).includes('正在進入對戰'));
    await pg.evaluate(() => T.gameMount()); await pg.waitForTimeout(100); assert.equal(await pg.locator('.bk').count(), 0, '對戰頁打開後不可以還蓋著「正在進入對戰」'); assert.equal(await pg.evaluate(() => T.hub.any()), false);
    await pg.evaluate(() => { T.st = 'searching'; T.urls.length = 0; }); await go(); assert.ok((await pg.evaluate(() => T.urls)).some((u) => u.endsWith('/join')), '打完之後還能再排'); await pg.close();
  }
};
if (browser) await t('L1 從別頁換到對戰頁：遮罩會收掉、之後能再排；畫面程式載不到 ⇒ 不排', () => L1(CUR, browser));

// ── D 接線 ──
const D = {};
D.live = (S) => { const s = S.live; for (const x of ["window.addEventListener('pagehide', () => matchHub.stopAll('', true))", 'matchHub.account(', 'matchHub.wake()', "(h.kind === 'casual' ? 'match=1' : 'ranked=1')", 'if (host?.(h)) { matchHub.entered(); return; }', 'saveRankedHandoff(h);']) assert.ok(s.includes(x), x); assert.ok(!/setInterval/.test(s + S.hub)); };
D.layout = (S) => { assert.ok(S.layout.includes("{#if $matchDockOn}{#await import('$lib/casual-match/MatchDock.svelte') then M}")); assert.ok(!/^\s*import .*match-hub|^\s*import MatchDock/m.test(S.layout), '沒在配對的人不可以多下載'); const sig = rd('src/lib/casual-match/match-dock-signal.ts'); assert.deepEqual([...sig.matchAll(/from '([^']+)'/g)].map((m) => m[1]), ['svelte/store']); };
D.page = (S) => { const s = S.page; assert.ok(s.includes('setMatchHost(cmHostHere);') && s.includes('onDestroy(() => setMatchHost(null));')); assert.equal(s.split("if (typeof matchHub !== 'undefined') matchHub.stopAll(").length - 1, 2, '自己開房、進房都要停掉排隊'); assert.ok(s.includes("$effect(() => { if (cmPlaying) untrack(() => matchHub.stopAll('已經開始對戰，配對已取消')); });")); const c = /const cmPlaying = \$derived\(([\s\S]*?)\);\n/.exec(s)[1]; const f = new Function('isTReplay', 'isTournSpectator', 'mode', 'game', 'isTournament', 'onlineStep', 'mySeatIdx', 'return ' + c); const G = { phase: 'playing' }, O = { phase: 'game-over' };
  assert.deepEqual([f(false, false, 'local', G, false, 'join', -1), f(false, false, 'online', null, false, 'room', 1), f(false, false, 'online', G, true, 'join', 0)], [true, true, true], '本機、連線房、錦標賽上場'); assert.deepEqual([f(false, false, 'local', O, false, 'join', -1), f(false, false, 'online', G, false, 'room', 2), f(true, true, 'online', G, true, 'join', 2), f(false, true, 'online', G, true, 'join', 0), f(false, false, 'online', null, true, 'join', -1), f(false, false, null, null, false, 'join', -1)], Array(6).fill(false), '打完、觀戰、看回放、錦標賽大廳與聊天 ⇒ 照樣排'); };
D.host = (S) => { const s = S.page, a = s.indexOf('  function cmHostHere('), src = s.slice(a, s.indexOf('\n  }\n', a) + 4).replace(/\(h: RankedHandoff\): boolean/, '(h)'); const run = (o) => { const log = []; const f = new Function('o', 'log', `let { isTournament, isTReplay, game, onlineStep, rkHandoffWait, firebaseUser, localStarting = false, replayLoading = false } = o, mode = null; const cmTakeOver = () => log.push(mode); ${src}\nreturn cmHostHere({ uid: 'u1' });`); return [f({ isTournament: false, isTReplay: false, game: null, onlineStep: 'join', rkHandoffWait: false, firebaseUser: { uid: 'u1' }, ...o }, log), log]; }; assert.deepEqual(run({}), [true, ['online']]); for (const o of [{ isTournament: true }, { isTReplay: true }, { game: {} }, { onlineStep: 'room' }, { localStarting: true }, { replayLoading: true }, { firebaseUser: { uid: 'u2' } }, { firebaseUser: null }]) assert.deepEqual(run(o), [false, []], JSON.stringify(o)); };
for (const [k, n] of Object.entries({ live: 'D1 關頁、換帳號、回前景、換頁網址', layout: 'D2 沒在配對的人不多下載', page: 'D3 什麼時候自動停止排隊（實跑判準）', host: 'D4 人在對戰頁時原地接手的條件（實跑）' })) await t(n, () => D[k](CUR));

// ── E 外觀 ──
const E = {};
E.badge = (S) => { const s = S.prof, i = s.indexOf('class="ppe-stat-toggle is-engagement"'), b = s.slice(i, s.indexOf('</button>', i)); assert.ok(b.includes('class:is-off={!showPostEngagement}')); assert.ok(!s.includes('ppe-engagement-state')); assert.equal(s.split('class:is-off={!show').length - 1, 4, '四個徽章同一種'); assert.ok(/\.ppe-stat-toggle\.is-off \{[^}]*line-through/.test(s)); };
E.coin = (S) => { const all = S.page + S.panel + rd('src/lib/decks/DeckCoinPref.svelte') + rd('src/lib/battle-entry/DeckBar.svelte'); assert.equal(all.split('<FirstPrefPicker ').length - 1, 4, '同機玩家 2、座位、牌組、共用牌組列'); assert.equal(S.page.split('options={FIRST_PREF_TOURN} pref={tCoinPref}').length - 1, 1, 'Rule 40：錦標賽只用上方共用選單'); assert.ok(!/first-pref-radio|硬幣勝出時，|dcp-select/.test(all), '不可以留下舊的選法'); };
E.tools = (S) => { const s = S.decks; assert.equal(s.split('<DeckToolRow label=').length - 1, 5); for (const a of ['官網代碼匯入', '匯入文字', '匯入 JSON', '匯出為官網代碼', '匯出文字/圖片', '匯出套牌構築表', '匯出 JSON', '複製到我的牌組']) assert.ok(s.includes(`aria-label="${a}"`), a); for (const f of ['copyPresetToMine', 'clearDeck', 'openTextImport', 'importFromTwOfficialCode', 'exportToTwOfficialCode', 'openTextExport', 'exportDeckSheet', 'exportJson']) assert.ok(s.includes(`onclick={${f}}`), f); };
E.chips = (S) => { for (const [s, p] of [[S.decks, 'pk-chip'], [S.cards, 'filter']]) { for (const k of ['tag', 'stage', 'mark']) { const m = [...s.matchAll(new RegExp(`\\.${p}-${k}\\.active \\{([^}]*)\\}`, 'g'))]; assert.ok(m.length >= 3, p + k); for (const x of m) assert.ok((x[1].includes('var(--ui-chip-active-bg)') && x[1].includes('var(--ui-chip-active-text)')) || (s === S.cards && x[1].includes('#236447')), x[0]); } assert.ok(!/#4f46e5|#6c5a8a|#5a7a8a/.test(s), '不可以留下舊的三種顏色'); } };
E.look = async (S, b) => {   // 工具列等寬、先後攻選項不被切字
  const css = (x) => /<style>([\s\S]*?)<\/style>/.exec(x)[1].replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, '$1'); const row = (l, xs) => `<div class="dtr"><span class="dtr-l">${l}</span><div class="dtr-g">${xs.map((x) => (x === 'J' ? '<label class="small file">JSON<input type="file" style="display:none"></label>' : `<button class="small">${x}</button>`)).join('')}</div></div>`; const pick = (xs, c) => `<div class="fpp"><div class="fpp-l">🪙 贏得擲硬幣時</div><div class="fp ${c}">${xs.map((x, i) => `<button class="${i ? '' : 'on'}">${x}</button>`).join('')}</div></div>`; const P4 = ['🎲 隨機', '⚡ 先攻', '🛡️ 後攻', '🤝 對手決定'];
  for (const w of [320, 360, 390, 1280]) { const pg = await b.newPage({ viewport: { width: w, height: 900 } }); await pg.setContent(`<style>body{margin:0;font-family:sans-serif}.box{padding:0 16px;max-width:436px}.deck-actions{display:flex;flex-wrap:wrap;gap:8px}.seat{width:200px}${css(S.row)}${css(S.pick)}</style><div class="box"><div class="deck-actions">${row('匯入', ['官網代碼', '文字', 'J'])}${row('匯出', ['官網代碼', '文字／圖片', '構築表', 'JSON'])}${row('管理', ['複製一份', '清空'])}</div>${pick(P4, 'four')}${pick(P4.slice(0, 3), '')}<div class="seat">${pick(P4, 'four narrow')}</div></div>`);
    const m = await pg.evaluate(() => { const R = (e) => e.getBoundingClientRect(), t = [...document.querySelectorAll('.dtr-g > *')], f = [...document.querySelectorAll('.fp button')]; return { ws: [...new Set(t.map((e) => Math.round(R(e).width)))], cut: [...t, ...f].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), low: [...t, ...f].filter((e) => R(e).height < 39.5).length, sw: document.documentElement.scrollWidth <= innerWidth, cols: [...document.querySelectorAll('.fp')].map((g) => new Set([...g.children].map((e) => Math.round(R(e).left))).size) }; }); await pg.close();
    assert.equal(m.ws.length, 1, `${w}：按鈕寬度不一 ${m.ws}`); assert.deepEqual(m.cut, [], w + ' 切字'); assert.equal(m.low, 0); assert.ok(m.sw); assert.deepEqual(m.cols, [w < 412 ? 2 : 4, 3, 2], w + '：' + m.cols); }
};
for (const [k, n] of Object.entries({ badge: 'E1 名片徽章都用刪除線', coin: 'E2 先後攻全站同一種選法', tools: 'E3 牌組編輯器：功能一個都沒少', chips: 'E4 篩選選中的顏色統一' })) await t(n, () => E[k](CUR));
if (browser) await t('E5 按鈕等寬、不切字（320～1280 寬）', () => E.look(CUR, browser));

// ── F 對戰中報到、積分賽 PR ──
const F = {};
const coreMod = async (S) => { const o = await build({ stdin: { contents: S.core, loader: 'ts', resolveDir: join(ROOT, 'src/lib') }, bundle: true, write: false, format: 'esm', logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') } }); return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64')); };
F.pick = async (S) => { const { pickCheckinEvent: p } = await coreMod(S), N = 1e6, e = (x = {}) => ({ _id: 'a', name: 'A', status: 'checkin', registered: true, checkedIn: false, checkInDeadline: N + 180000, ...x }); assert.equal(p([e()], N, {})._id, 'a'); for (const x of [{ registered: false }, { checkedIn: true }, { status: 'registration' }, { status: 'running' }, { dropped: true }, { autoRemovedConflict: true }, { checkInDeadline: N }, { checkInDeadline: null }]) assert.equal(p([e(x)], N, {}), null, JSON.stringify(x)); assert.equal(p([e(), e({ _id: 'b', checkInDeadline: N + 9000 })], N, {})._id, 'b', '先截止的先'); assert.equal(p([e()], N, { a: 1 }), null); assert.equal(p([e()], N + 120000, { a: 1 })._id, 'a', '剩 60 秒再提醒一次'); assert.equal(p([e()], N + 120000, { a: 2 }), null); assert.equal(p(null, N, {}), null); };
F.flow = async (S) => {   // 對戰頁真的那一段：報到、失敗、稍後
  const s = S.page, a = s.indexOf('  async function tCheckinInBattle('), b = s.indexOf('  // <<< v6755-battle-checkin', a); assert.ok(a > 0 && b > a); const js = (await (await import('esbuild')).transform(s.slice(a, b), { loader: 'ts' })).code;
  const run = async (act, api, st = {}) => { const o = { tCheckinEv: { _id: 'e1', checkInDeadline: 200000 }, tAlertNow: 0, tAlertEvents: [{ _id: 'e1' }, { _id: 'e2' }], tCheckinLater: {}, tCheckinDone: null, tCheckinBusy: false, tCheckinPopErr: '', ...st }, sent = []; await new Function('o', 'tApi', 'VERSION', `with (o) { ${js.replace(/"use strict";/g, '')}; return ${act}; }`)(o, async (p, q) => { sent.push([p, q]); return api(); }, '6.755'); return { o, sent }; };
  let r = await run('tCheckinInBattle()', async () => ({ ok: true })); assert.deepEqual(r.sent, [['/checkin', { eventId: 'e1', ver: '6.755' }]]); assert.deepEqual([r.o.tAlertEvents[0].checkedIn, r.o.tAlertEvents[1].checkedIn, r.o.tCheckinDone._id, r.o.tCheckinBusy, r.o.tCheckinLater.e1], [true, undefined, 'e1', false, 2]); const pl = s.slice(s.indexOf('const poll = async () => {'), s.indexOf('tAlertPollTimer = setInterval(poll')); assert.ok(pl.indexOf('tAlertNow = Date.now()') > 0 && pl.indexOf('tAlertNow = Date.now()') < pl.indexOf('tAlertEvents = r.events'), '時間要先更新'); assert.ok(s.includes('isTournament || tAlertReady ? null'), '不可以蓋住進場橫幅');
  r = await run('tCheckinInBattle()', async () => ({ error: '報到已截止' })); assert.deepEqual([r.o.tCheckinPopErr, r.o.tCheckinDone, r.o.tCheckinBusy], ['報到已截止', null, false]); r = await run('tCheckinInBattle()', async () => { throw new Error('斷線'); }); assert.ok(r.o.tCheckinPopErr.includes('斷線') && !r.o.tCheckinBusy); assert.equal((await run('tCheckinInBattle()', async () => ({}), { tCheckinBusy: true })).sent.length, 0);
  r = await run('tCheckinPopLater()', null); assert.deepEqual(r.o.tCheckinLater, { e1: 1 }); r = await run('tCheckinPopLater()', null, { tAlertNow: 150000, tCheckinLater: { e1: 1 } }); assert.deepEqual(r.o.tCheckinLater, { e1: 2 }); r = await run('tCheckinPopLater()', null, { tAlertNow: 150000 }); assert.deepEqual(r.o.tCheckinLater, { e1: 2 }, '剩不到 60 秒才第一次看到 ⇒ 按稍後就不再跳'); r = await run('tCheckinPopLater()', null, { tCheckinDone: { _id: 'e1' } }); assert.deepEqual([r.o.tCheckinDone, r.o.tCheckinLater], [null, {}]);
  const i = s.indexOf('{#if tCheckinPop}'), head = s.slice(s.indexOf('<BattleDialog />'), i); assert.ok(i > 0); assert.equal((head.match(/\{#if /g) || []).length, (head.match(/\{\/if\}/g) || []).length, '要放在所有版面分支之外'); assert.equal(s.split("tApi('/event'").length - 1, 3, '不可以為了報到多加查詢'); assert.ok(s.includes('tAlertPollTimer = setInterval(poll, 60000);') && s.includes('tCheckinPop = $derived(isTournament || tAlertReady ? null'));
};
F.pct = async ({ srv }) => {
  let bansN = 0;
  const k0 = clock(), many = Array.from({ length: 40 }, (_, i) => P(i + 1, 1000 + i * 10, { games: 20 })); many.push(P(41, 5000, { games: 1 }), P(42, 5000, { games: 20, holds: [{ id: 'x' }] }), P(43, 5000, { games: 20 }));
  const load = (ps) => loadPage(srv, { rankedConfig: CFG(), rankedSeasons: [{ ...SEASON, framesRvDone: true }], rankedPlayers: ps, rankedBans: [{ _id: 'p43@x.com', active: true }] }, { Date: k0.D }); const L = load(many), get = async (n, X = L) => (await X.call({ uid: 'u' + n, email: 'p' + n + '@x.com' }, 'GET', '/api/ranked/leaderboard')).body, count = () => L.calls.filter((c) => String(c).includes('rankedPlayers')).length;
  const top = await get(40); assert.equal(top.myPct, 97, '39／40'); assert.equal((await get(1)).myPct, 1); assert.equal((await get(21)).myPct, 50); for (const n of [41, 42, 43, 99]) assert.equal((await get(n)).myPct, null, '定級中、保留中、禁賽、沒打過：' + n); assert.ok(!JSON.stringify(top).includes('@') && top.rows.every((r) => !('myPct' in r)), '只有自己看得到自己的');
  const n0 = count(); assert.ok(n0 >= 2); await get(5); await get(6); assert.equal(count(), n0, '有快取就不重讀'); k0.now += 5 * 60000; await get(5); await get(6); const n1 = count(); assert.equal(n1, n0 + 1, '5 分鐘後只有排行榜重讀'); k0.now += 6 * 60000; await get(5); await settle(); const n2 = count(); assert.equal(n2, n1 + 2, '10 分鐘後統計也更新一次'); await get(6); assert.equal(count(), n2);
  { let go; const gate = new Promise((x) => { go = x; }); const r = await Promise.race([get(5, loadPage(srv, { rankedConfig: CFG(), rankedSeasons: [{ ...SEASON, framesRvDone: true }], rankedPlayers: many }, { Date: k0.D, setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 30)), fault: async (name) => { if (name === 'rankedBans' && ++bansN === 2) await gate; } })), new Promise((x) => setTimeout(() => x('卡住'), 3000))]); assert.notEqual(r, '卡住', '第一次統計卡住 ⇒ 排行榜照常回'); assert.equal(r.myPct, null); go(); }
  assert.equal((await get(3, load(many.slice(0, 10)))).myPct, null, '人太少不顯示');
};
F.pctUi = (S) => { const s = S.rk; assert.ok(s.includes("{#if board && 'myPct' in board && !me.placement}"), '舊伺服器、定級中不顯示'); assert.ok(s.includes('PR {board.myPct}')); };
const popShot = async (S, b) => {
  const o = await build({ stdin: { contents: `import { mount } from 'svelte'; import P from 'virtual:p'; T.mount = (props) => { document.getElementById('app').innerHTML = ''; mount(P, { target: document.getElementById('app'), props }); };`, resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser', 'svelte'], logLevel: 'silent', plugins: [{ name: 'p', setup(x) { x.onResolve({ filter: /^virtual:p$/ }, () => ({ path: 'p', namespace: 'p' })); x.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'b', namespace: 'p' })); x.onLoad({ filter: /.*/, namespace: 'p' }, (q) => ({ resolveDir: ROOT, loader: 'js', contents: q.path === 'b' ? "export const base = '';" : compile(S.pop, { generate: 'client', css: 'injected', filename: 'p.svelte' }).js.code })); } }] });
  for (const w of [320, 1280]) { const pg = await b.newPage({ viewport: { width: w, height: 640 } }); await pg.setContent('<style>body{margin:0}</style><button id="under" style="position:fixed;bottom:0;left:0">牌桌</button><div id="app"></div>'); await pg.evaluate(() => { window.T = { log: [] }; }); await pg.addScriptTag({ content: o.outputFiles[0].text }); const mount = (x) => pg.evaluate((y) => T.mount({ name: '一個名稱很長很長的社群錦標賽測試', leftMs: 272000, busy: false, error: '', done: false, oncheckin: () => T.log.push('in'), onlater: () => T.log.push('later'), ...y }), x);
    await mount({}); assert.ok((await pg.locator('.cip').innerText()).includes('剩 4:32')); const g = await pg.evaluate(() => { const r = document.querySelector('.cip').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom < innerHeight * 0.6 && document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.cip button')].every((e) => e.getBoundingClientRect().height >= 43.5); }); assert.ok(g, '寬 ' + w); await pg.locator('#under').click({ timeout: 2000 }); await pg.getByText('立即報到').click(); await pg.getByText('稍後').click(); assert.deepEqual(await pg.evaluate(() => T.log), ['in', 'later']); await mount({ busy: true }); assert.equal(await pg.locator('.cip button:disabled').count(), 2); await mount({ error: '報到已截止' }); assert.ok((await pg.locator('.cip').innerText()).includes('報到已截止')); await mount({ done: true }); assert.ok((await pg.locator('.cip').innerText()).includes('報到完成')); await pg.close(); }
};
await t('F1 要不要跳報到視窗', () => F.pick(CUR));
await t('F2 對戰頁：報到、失敗、稍後；放在所有版面之外；不多加查詢（實跑）', () => F.flow(CUR));
if (browser) await t('F3 報到視窗：不蓋住牌桌、按鈕大小、手機與桌機', () => popShot(CUR, browser));
await t('F4 PR：和本季完成定級的玩家比；定級中、保留中、禁賽不算；快取；人太少不顯示', () => F.pct(CUR));
await t('F5 PR 顯示條件', () => F.pctUi(CUR));

await t('Y1 HEAD-FAIL：v6.754 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6755 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); return [k, r.ok ? norm(r.out) : CUR[k]]; })), ok = []; for (const [k, f] of Object.entries({ both: A.both, reverse: A.reverse, resume: A.resume, never: A.never, poll: A.poll, page: D.page, host: D.host, layout: D.layout, badge: E.badge, coin: E.coin, tools: E.tools, chips: E.chips, pick: F.pick, flow: F.flow, pct: F.pct, pctUi: F.pctUi })) { try { await f(O); ok.push(k); } catch { /* 預期 */ } }
  assert.deepEqual(ok, [], '全部都要失敗（never：舊版沒有合併查詢）');
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, k, a, b, f, n = 1) => { assert.equal(CUR[k].split(a).length - 1, n, '突變錨點數量不對：' + name); let tm; const dead = new Promise((_, no) => { tm = setTimeout(() => no(new Error('卡住')), 20000); }); try { await Promise.race([f({ ...CUR, [k]: CUR[k].split(a).join(b) }), dead]); alive.push(name); } catch { /* 預期 */ } finally { clearTimeout(tm); } };
  await mut('一般不暫停', 'srv', ' && !_cmPaused(e.uid)', '', A.reverse); await mut('積分賽不暫停（完整配對）', 'srv', ' && !_rqPaused(e.uid)', '', async (S) => { await A.both(S); await A.never(S); }); await mut('積分賽不暫停（新加入）', 'srv', '|| _rqPaused(y.uid) ', '', A.both);
  await mut('一般成立不退積分賽', 'srv', "if (typeof _rqQueue !== 'undefined') _mqWon(m, _rqQueue);", '', A.both); await mut('積分賽成立不退一般', 'srv', '_mqWon(m, _cmQueue);', '', A.reverse); await mut('成立後還能排', 'srv', "return !!m && m.phase !== 'accept' && m.phase !== 'cancelled';", 'return false;', A.both);
  await mut('不合併查詢', 'hub', 'split ? null : slots[o]?.mt.ticket() ?? null', 'null', B.load); await mut('舊伺服器一直試', 'hub', 'split = true; ', '', B.load); await mut('另一種不收', 'hub', 'halt(o, false, true); slots[o] = null; out[o] = null; emit();', '', B.win); await mut('換帳號不收', 'hub', 'slots[k]!.meta.uid !== uid', 'false', B.stop);
  await mut('拿票不停自己的計時', 'client', 'const g = gen, n = ++seq; clear();\n      return', 'const g = gen, n = ++seq;\n      return', B.slow); await mut('沒拿到不接著查', 'client', 'else if (timer === null) schedule(g); } };', '} };', async (S) => { await B.load(S); });
  await mut('打牌不停', 'page', "(mode === 'online' && !isTournament && onlineStep === 'room' && (mySeatIdx === 0 || mySeatIdx === 1))", 'false', D.page); await mut('回放也停', 'page', '$derived(!isTReplay && !isTournSpectator && (', '$derived((', D.page);
  await mut('打完很久照樣擋', 'srv', 'if (matches.has(byUid.get(uid))) sweep(Date.now());', '', A.done); await mut('統計拖住排行榜', 'srv', 'c = await Promise.race([job, new Promise((r) => setTimeout(() => r(null), RK_PCT_WAIT_MS))]);', 'c = await job;', F.pct); await mut('過期不收', 'srv', 'sweep(Date.now()); m = matches.get(byUid.get(uid));', '', A.stale); await mut('自己取消也通知', 'hub', 'if (was && !quiet && !live(k))', 'if (was && !live(k))', B.end); await mut('中斷不通知', 'hub', "if (was && !quiet && !live(k)) end(k, state.error || state.notice);", '', B.end);
  await mut('棄賽也跳', 'core', ' || e.dropped || e.autoRemovedConflict', '', F.pick); await mut('稍後之後不再提醒', 'core', '(n === 1 && left <= 60000)', 'false', F.pick); await mut('報到失敗當成功', 'page', 'if (r?.error) { tCheckinPopErr = r.error; return; }', '', F.flow); await mut('PR 算進保留中', 'srv', '!banned.has(x.email) && !_rkOnHold(x) && Number', '!banned.has(x.email) && Number', F.pct); await mut('PR 算進禁賽', 'srv', 'x.email && !banned.has(x.email) && !_rkOnHold(x)', 'x.email && !_rkOnHold(x)', F.pct); await mut('PR 沒有快取', 'srv', 'now - c.at >= RK_PCT_TTL_MS', 'true', F.pct); await mut('PR 人少照顯示', 'srv', 'c.arr.length < RK_PCT_MIN', 'false', F.pct);
  if (browser) { await mut('對戰頁不收遮罩', 'page', '  matchHub.entered();   // 從別的頁面', '  // 從別的頁面', (S) => L1(S, browser)); await mut('等待後不再確認', 'live', ' || !still()', '', (S) => L1(S, browser)); await mut('載不到照樣排', 'live', "再開始配對'); return; }", "再開始配對'); }", (S) => L1(S, browser)); await mut('卡片與小列重複', 'dock', 'rows.every((k) => $matchInline[k] > 0) ? [] : rows', 'rows', (S) => C(S, browser)); await mut('手機蓋住導覽列', 'dock', '@media (max-width: 1023px) { .md-bar { bottom: calc(64px + var(--safe-bottom, 0px)); } }', '', (S) => C(S, browser)); await mut('寬度不一', 'row', 'repeat(4, minmax(0, 1fr))', 'repeat(4, auto)', (S) => E.look(S, browser)); await mut('窄欄不換兩排', 'pick', '@container (max-width: 379px) { .fp.four { grid-template-columns: repeat(2, minmax(0, 1fr)); } }', '', (S) => E.look(S, browser)); }
  assert.deepEqual(alive, []);
});
if (browser) await browser.close();
console.log(`\n=== v6.755：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
