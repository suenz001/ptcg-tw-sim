#!/usr/bin/env node
// v6.752 守衛（玩家端配對流程）：Sol 6.2 複審 v6.751 P2-3（切回前景重複輪詢）、P2-4（換帳號誤取消），站長 2026-12-23「接受前看不到階級」。
//   P 輪詢席位與積分賽頁　Q 請求綁定帳號（真的 match-api.ts）　R 對戰頁同一套流程　S 畫面　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { makeClock, makeServer, pageBlockJs, makePlayer } from './lib/casual-match-harness.mjs';
import { bundlePanel, openPanel } from './lib/mount-ranked-panel.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '5cecb928b23086488a3d34720088517e0e83f270';   // v6.751
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const CUR = { client: rd('src/lib/ranked/ranked-match-client.ts'), slot: rd('src/lib/casual-match/poll-slot.ts'), api: rd('src/lib/casual-match/match-api.ts'), page: rd('src/routes/game/+page.svelte'), panel: rd('src/lib/ranked/RankedMatchPanel.svelte'), srv: rd('oracle-admin/server_admin_patch.js'), dock: rd('src/lib/casual-match/MatchDock.svelte') };
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 600)); fail++; } }
const settle = async (n = 6) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
let nb = 0;
/** 編譯一個檔；引用到的 poll-slot、firebase 換成指定的內容。 */
async function mod(contents, slot, fb = 'export const auth = globalThis.__AUTH;') {
  const o = await build({ stdin: { contents, resolveDir: join(ROOT, 'src/lib/ranked'), loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://api.test"}' },
    plugins: [{ name: 's', setup(b) { b.onResolve({ filter: /poll-slot$/ }, () => ({ path: 'slot', namespace: 'v' })); b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: 'fb', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, (a) => ({ contents: a.path === 'slot' ? slot : fb, loader: 'ts' })); } }] });
  return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text + '\n//' + ++nb).toString('base64'));
}
const V = (state, x = {}) => ({ ok: true, view: { casualMatchApi: 1, state, waitingCount: 1, ...x } });
/** 積分賽頁的配對邏輯＋假伺服器：每個請求都留著，由測試決定何時回。 */
async function rig(S) {
  const M = await mod(S.client, S.slot), reqs = [], leaves = [], timers = new Map(); let id = 0, st = null, who = 'A', cid = 0; const now = Date.now;
  const send = (k, f, signal) => new Promise((res) => { const r = { k, f, open: true, aborted: false, reply: (v) => { r.open = false; res(v); } }; signal?.addEventListener('abort', () => { r.aborted = true; r.open = false; res({ ok: false, message: '網路連線不穩', code: 'network', status: 0 }); }); reqs.push(r); });
  const m = M.createRankedMatcher({ begin: () => ({ who: { uid: who }, cid: 'c' + ++cid }), join: (f) => send('join', f), poll: (f, s) => send('poll', f, s), accept: (i, ok, f) => send('accept', f), leave: (k, f, auto) => leaves.push([f?.who.uid, f?.cid, !!auto]),
    pollMs: (s) => (s === 'searching' ? 3000 : s === 'found' ? 1000 : 0), setTimer: (f, ms) => { timers.set(++id, { f, ms }); return id; }, clearTimer: (i) => timers.delete(i), onChange: (s) => { st = s; }, onEnter() {} });
  const open = (k) => reqs.filter((r) => r.k === k && r.open), last = (k) => reqs.filter((r) => r.k === k).at(-1);
  return { m, reqs, leaves, timers, open, last, get s() { return st; }, as: (u) => { who = u; }, fire: async () => { const [[k, x]] = timers; timers.delete(k); x.f(); await settle(); return x.ms; }, begin: async () => { const p = m.start(); await settle(); return p; }, late: (ms) => { Date.now = () => now() + ms; }, restore: () => { Date.now = now; } };
}
const P = {};
P.wake = async (S) => {
  const r = await rig(S); r.m.start(); await settle(); r.last('join').reply(V('searching')); await settle();
  for (let i = 0; i < 8; i++) r.m.wake(); await settle(); assert.equal(r.open('poll').length, 1, '連切 8 次 ⇒ 只有 1 個輪詢在路上'); assert.equal(r.reqs.filter((x) => x.k === 'poll').length, 1, '回到前景立刻查一次');
  r.last('poll').reply(V('searching')); await settle(); assert.equal(r.timers.size, 1, '只排一個下一次'); assert.equal(await r.fire(), 3000, '間隔不變'); assert.equal(r.open('poll').length, 1);
};
P.frozen = async (S) => {   // 手機背景把連線凍住 ⇒ 回到前景要立刻重查，但仍只有一個
  const r = await rig(S); try { r.m.start(); await settle(); r.last('join').reply(V('searching')); await settle(); await r.fire(); r.late(5000); r.m.wake(); await settle(); const p = r.reqs.filter((x) => x.k === 'poll'); assert.equal(p.length, 2); assert.equal(p[0].aborted, true, '卡住的那個要中止'); assert.equal(r.open('poll').length, 1); assert.equal(r.s.error, '', '被中止的不可以顯示錯誤'); assert.equal(r.timers.size, 0, '也不可以多排一次'); p[1].reply(V('found', { matchId: 'q' })); await settle(); assert.equal(r.s.view.state, 'found'); assert.equal(r.timers.size, 1); } finally { r.restore(); }
};
P.renew = async (S) => {   // 舊流程的失敗回應不影響重新開始的配對
  const r = await rig(S); r.m.start(); await settle(); r.last('join').reply(V('searching')); await settle(); await r.fire(); const old = r.last('poll'); r.m.stop(); r.m.start(); await settle(); r.last('join').reply(V('searching')); await settle(); old.reply({ ok: false, message: '舊的失敗', code: 'network', status: 0 }); await settle(); assert.equal(r.s.error, ''); assert.equal(r.timers.size, 1); assert.equal(r.s.view.state, 'searching'); await r.fire(); assert.equal(r.open('poll').length, 1, '新流程照常輪詢');
};
P.account = async (S) => {   // 排隊請求還在路上就換帳號，新帳號馬上再排
  const r = await rig(S); r.m.start(); await settle(); const j1 = r.last('join'); r.as('B'); r.m.stop(false, true); assert.deepEqual(r.leaves, [['A', 'c1', true]], '取消要用原本的帳號'); r.m.start(); await settle(); const j2 = r.last('join'); assert.notEqual(j2, j1, '新帳號不用等舊的回來'); assert.equal(j2.f.who.uid, 'B');
  j1.reply(V('searching')); await settle(); assert.deepEqual(r.leaves[1], ['A', 'c1', true], '遲到的加入也只退自己那一次'); assert.equal(r.s.busy, true, '不可以把新帳號的「準備中」改掉'); assert.equal(r.s.view, null); j2.reply(V('searching')); await settle(); assert.equal(r.s.view.state, 'searching'); assert.equal(r.leaves.length, 2);
  r.m.stop(); assert.deepEqual(r.leaves[2], ['B', 'c2', false], '玩家自己按取消 ⇒ 一律取消');
};
P.changed = async (S) => { const r = await rig(S); r.m.start(); await settle(); r.last('join').reply(V('searching')); await settle(); await r.fire(); r.last('poll').reply({ ok: false, message: '登入的帳號已經變更，請重新開始配對', code: 'account-changed', status: 0 }); await settle(); assert.equal(r.s.view, null); assert.equal(r.timers.size, 0, '不再輪詢'); assert.deepEqual(r.leaves, [['A', 'c1', true]]); };
P.cross = async (S) => {   // 按接受時有一個較慢的輪詢在路上：接受先回 → 計時器到（被席位擋下）→ 舊輪詢才回 ⇒ 還是要繼續輪詢
  const r = await rig(S); r.m.start(); await settle(); r.last('join').reply(V('found', { matchId: 'q' })); await settle(); await r.fire(); const slow = r.last('poll'); void r.m.answer(true); await settle(); r.last('accept').reply(V('found', { matchId: 'q', accepted: true })); await settle();
  await r.fire(); assert.equal(r.open('poll').length, 1); slow.reply(V('found', { matchId: 'q' })); await settle(); assert.equal(r.s.view.accepted, true); assert.equal(r.timers.size, 1, '輪詢不可以就此停掉');
};
await t('P1 連續切回前景 8 次 ⇒ 同時最多一個輪詢、只排一個下一次、間隔不變', () => P.wake(CUR));
await t('P2 背景被凍住的輪詢 ⇒ 回前景中止並立刻重查', () => P.frozen(CUR));
await t('P3 舊流程晚到的失敗不影響新的配對', () => P.renew(CUR));
await t('P4 加入途中換帳號：取消用原帳號、新帳號不受影響', () => P.account(CUR));
await t('P6 接受與慢輪詢交錯 ⇒ 輪詢不會停掉', () => P.cross(CUR));
await t('P5 伺服器請求發現帳號變了 ⇒ 收掉這一輪', () => P.changed(CUR));

const Q1 = async (S) => {
  const sent = [], user = (uid) => ({ uid, isAnonymous: false, getIdToken: async () => { if (user.gate) await user.gate; return 'tk-' + uid; } }); const A = user('A'), B = user('B'); globalThis.__AUTH = { currentUser: A }; const keep = globalThis.fetch;
  globalThis.fetch = async (u, o) => { sent.push([String(u).split('/').pop(), o.headers.Authorization, JSON.parse(o.body), !!o.keepalive]); return { status: 200, ok: true, json: async () => ({ casualMatchApi: 1, state: 'searching' }) }; };
  try {
    const M = await mod(S.api, S.slot), f = M.newMatchFlow(); assert.match(f.cid, /^[A-Za-z0-9_-]{6,40}$/); assert.notEqual(f.cid, M.newMatchFlow().cid); await M.casualMatchJoin([], 'd', 'n', 'ranked', f); assert.deepEqual([sent[0][1], sent[0][2].cid], ['Bearer tk-A', f.cid]);
    globalThis.__AUTH.currentUser = B; for (const r of [await M.casualMatchPoll('ranked', f), await M.casualMatchAccept('q', true, 'ranked', f), await M.casualMatchReportRoom('q', 'R', 'ranked', undefined, f), await M.casualMatchJoin([], 'd', 'n', 'ranked', f)]) assert.equal(r.code, 'account-changed'); assert.equal(sent.length, 1, '帳號變了 ⇒ 一個請求都不送');
    await M.casualMatchLeave({ keepalive: true, flow: f, auto: true }, 'ranked'); assert.deepEqual(sent[1], ['leave', 'Bearer tk-A', { cid: f.cid }, true], '取消用原帳號的憑證，而且只有一個請求'); assert.equal(sent.length, 2); await M.casualMatchLeave({ flow: f }, 'ranked'); assert.deepEqual(sent[2][2], { mcid: f.cid }, '玩家自己取消 ⇒ 帶 mcid（⭐v6.753：伺服器照舊全部取消，只擋晚到的）'); await M.casualMatchLeave({ flow: f, fail: true, matchId: 'q9' }, 'ranked'); assert.deepEqual(sent[3][2], { mcid: f.cid, fail: true, matchId: 'q9' });
    globalThis.__AUTH.currentUser = null; await M.casualMatchLeave({ flow: f, auto: true }, 'ranked'); assert.equal(sent[4][1], 'Bearer tk-A', '登出後也取消得掉'); globalThis.__AUTH.currentUser = A; let go; user.gate = new Promise((r) => { go = r; }); const p = M.casualMatchPoll('ranked', f); globalThis.__AUTH.currentUser = B; go(); assert.equal((await p).code, 'account-changed', '等憑證時換了帳號'); assert.equal(sent.length, 5); user.gate = null;
    await M.casualMatchPoll(); assert.equal(sent[5][1], 'Bearer tk-B', '沒帶流程的呼叫照舊用目前帳號');
  } finally { globalThis.fetch = keep; delete globalThis.__AUTH; }
};
await t('Q1 每個請求綁定開始配對的帳號；取消用原帳號、不多送請求', () => Q1(CUR));

// ── R：對戰頁 ──
const player = async (S) => { const clock = makeClock(), server = makeServer(S.srv, clock); assert.ok(server.ok, server.err); const js = await pageBlockJs(S.page); const open = { n: 0, max: 0, leaves: [], gate: null, joinGate: null }; const sh = { rooms: {}, seq: 0, pollMs: (s) => (s === 'searching' ? 3000 : s === 'found' ? 1000 : 0), roomName: () => 'x' };
  const srv = { ...server, call: async (k, tk, b) => { if (k === 'poll') { open.n++; open.max = Math.max(open.max, open.n); if (open.gate) await open.gate; open.n--; } if (k === 'leave') { open.leaves.push(tk); open.opts = b; } if (k === 'join') { const r = await server.call(k, tk, b); if (open.joinGate) await open.joinGate; return r; } return server.call(k, tk, b); } };
  const A = await makePlayer(js, srv, clock, { token: 'tA', email: 'a@x.com', name: '小明' }, sh); assert.ok(!A.err, A.err); A.st.effects.forEach((f) => { try { f(); } catch { /* 與本測試無關 */ } }); A.api.setDeck('d1'); return { A, clock, open }; };
const R = {};
R.wake = async (S) => { const { A, open } = await player(S); await A.api.cmStart(); assert.equal(A.peek().view?.state, 'searching'); let go; open.gate = new Promise((r) => { go = r; }); for (let i = 0; i < 8; i++) A.st.vis(); await settle(); assert.equal(open.max, 1, '同時 ' + open.max + ' 個輪詢'); open.gate = null; go(); await settle(); assert.equal(A.peek().view.state, 'searching'); };
R.wakePage = async (S) => { const { A, open } = await player(S); A.api.takeOver({ uid: 'fbA', deckId: 'd1', deck: { id: 'd1', entries: [{ cardId: '1', count: 60 }] }, name: '甲', firstPref: 'random', kind: 'casual', cid: 'flow-abc', view: { casualMatchApi: 1, state: 'wait-host', waitingCount: 0, matchId: 'q' } }); let go; open.gate = new Promise((r) => { go = r; }); for (let i = 0; i < 8; i++) A.st.visPage(); await settle(); assert.equal(open.max, 1, '同時 ' + open.max + ' 個輪詢'); open.gate = null; go(); await settle(); };
R.late = async (S) => { const { A, open } = await player(S); let go; open.joinGate = new Promise((r) => { go = r; }); const p = A.api.cmStart(); await settle(); if (A.api.hub) A.st.pagehide(); else A.st.destroy(); go(); await p; await settle(); assert.ok(open.leaves.length >= 1, '加入途中離開頁面 ⇒ 要退出佇列，不可以留下幽靈'); assert.equal(A.peek().view, null); };
R.account = async (S) => { const { A, open } = await player(S); await A.api.cmStart(); A.api.cmAccountCheck(A.api.hub ? 'fbA' : 'tA'); assert.equal(A.peek().view.state, 'searching', '同一個帳號（憑證更新）⇒ 不動'); A.api.cmAccountCheck('tB'); assert.equal(A.peek().view, null); assert.ok(A.peek().err.includes('帳號已經變更')); assert.equal(open.leaves.length, 1); };
R.cross = async (S) => {   // 兩位玩家走完整流程：A 按接受時有慢輪詢在路上
  const clock = makeClock(), server = makeServer(S.srv, clock), js = await pageBlockJs(S.page), sh = { rooms: {}, seq: 0, pollMs: (s) => (s === 'searching' ? 3000 : ['found', 'host', 'wait-host'].includes(s) ? 1000 : 0), roomName: () => 'x' }; let slow = null, armed = false;
  const srv = { ...server, call: async (k, tk, b) => { const r = await server.call(k, tk, b); if (k === 'room' || !armed || k !== 'poll' || tk !== 'tA' || slow) return r; slow = {}; await new Promise((x) => { slow.go = x; }); return r; } };
  const A = await makePlayer(js, srv, clock, { token: 'tA', email: 'a@x.com', name: '甲' }, sh), B = await makePlayer(js, server, clock, { token: 'tB', email: 'b@x.com', name: '乙' }, sh); for (const p of [A, B]) p.api.setDeck('d1'); await A.api.cmStart(); await B.api.cmStart(); await clock.advance(3100); assert.equal(A.peek().view.state, 'found');
  const run = async (ms) => { for (let i = 0; i < ms / 100; i++) { const p = clock.advance(100); await Promise.race([p, settle(4)]); } }; armed = true; await run(1100); assert.ok(slow?.go, '沒有慢輪詢'); await A.api.cmAnswer(true); await run(1200); slow.go(); await settle(); await run(300); await B.api.cmAnswer(true); await run(4000); assert.ok(['hosting', 'join'].includes(A.peek().view?.state), 'A 停在 ' + A.peek().view?.state);
};
R.why = async (S) => {   // 取消時告訴伺服器的原因
  const mk = async () => { const x = await player(S); await x.A.api.cmStart(); return x; }; let x = await mk(); x.A.api.cmStop(); assert.deepEqual([x.open.opts.auto, x.open.opts.fail], [false, false], '玩家自己按'); x = await mk(); if (x.A.api.hub) { x.A.st.destroy(); assert.equal(x.open.leaves.length, 0, '⭐v6.755 只是離開這一頁 ⇒ 繼續排，不取消'); } x.A.st.pagehide?.(); x.A.st.destroy(); assert.deepEqual([x.open.opts.auto, x.open.opts.fail], [true, false], '關頁'); assert.ok(x.open.opts.flow.cid); x = await mk(); if (x.A.api.hub) { x.A.api.takeOver({ uid: 'fbA', deckId: 'd1', deck: { id: 'd1', name: 'd', entries: [{ cardId: '1', count: 60 }] }, name: '甲', firstPref: 'random', kind: 'casual', cid: 'flow-abc', view: { casualMatchApi: 1, state: 'wait-host', waitingCount: 0, matchId: 'q' } }); x.A.api.stopPage(false, true, 'fail'); } else x.A.api.cmStop(false, true, 'fail'); assert.equal(x.open.opts.fail, true);
};
// ⭐v6.761（Rule 40，意圖不變）：積分賽對戰沒開成 ⇒ 自動取消（多一處 fail）；自動準備失敗分積分賽／一般兩條，各回報一次。
R.wired = (S) => { const s = S.page, a = s.indexOf('_unsubAuth = onAuthStateChanged('), b = s.indexOf('firebaseUser = u;', a); assert.ok(s.slice(a, b).includes("cmAccountCheck(u?.uid ?? '');")); assert.ok(s.includes('cmFlow = newMatchFlow(h.cid); cmFlowJoined = !!h.cid;')); assert.equal(s.split("cmStop(false, true, 'fail')").length - 1, s.includes('function cmRankedAbort(') ? 6 : 5, '自動流程失敗都要標明（不算玩家離開）'); assert.ok(s.includes('cmStop(false, true);\n    if (inRoom) leaveOnlineGame()'), '玩家按「離開」不標'); assert.equal(s.split('cmReportFault();').length - 1, s.includes('function cmRankedAbort(') ? 5 : 4, '套牌、先後攻、準備、逾時四種失敗都要回報'); };
await t('R1 對戰頁：連切 8 次前景 ⇒ 同時最多一個輪詢', () => R.wake(CUR));
await t('R1b 對戰頁等開房時也一樣', () => R.wakePage(CUR));
await t('R2 對戰頁：加入途中離開 ⇒ 退出佇列', () => R.late(CUR));
await t('R3 對戰頁：換帳號 ⇒ 收掉原本的配對；同帳號不動', () => R.account(CUR));
await t('R5 對戰頁：接受與慢輪詢交錯 ⇒ 照常建房進房', () => R.cross(CUR));
await t('R6 對戰頁：取消原因（自己按／關頁／自動失敗）', () => R.why(CUR));
await t('R4 接線：登入狀態、交接、失敗標記', () => R.wired(CUR));

// ── S：畫面 ──
const S1 = (S) => { const s = S.page; if (s.includes('match-hub-live')) assert.ok(!s.includes("cmView?.state === 'found'") && !/opponentTier|opponentNick[^\n]*ranked/.test(S.dock), '⭐v6.755 找到對手的畫面在全站的 MatchDock，不顯示階級'); else { const i = s.indexOf("{:else if cmView?.state === 'found'}"), seg = s.slice(i, s.indexOf('{:else}', i)); assert.ok(!/opponentTier/.test(seg)); const j = s.indexOf("{#if cmView?.state === 'found'}"); assert.ok(!/opponentTier/.test(s.slice(j, s.indexOf('</div>\n      </div>', j)))); } assert.ok(s.includes('<p class="cm-text">對手階級：{rkOppTierText()}</p>'), '進入對戰的畫面有階級'); assert.ok(s.includes('🏆 對手 {rkOppTierText()}</span>'), '對戰中也看得到'); };
await t('S1 對戰頁：找到對手時沒有階級；進入對戰與對戰中有', () => S1(CUR));
const S2 = async (b, code) => { const h = await openPanel(b, code, { reply: "return V('found', { matchId: 'q1', opponentNick: '世界冠軍', opponentRating: 2100, msLeft: 15000, opponentTier: 0 });" }); await h.pg.click('.go'); await h.pg.waitForSelector('.dlg'); const x = await h.pg.locator('.dlg').innerText(); assert.ok(!/青銅|世界冠軍|2100/.test(x), x); assert.ok(x.includes('雙方都接受後，才會顯示對手的名稱和階級')); assert.deepEqual(h.errors, []); await h.pg.close(); };
const browser = await pwLaunch('test-v6752 瀏覽器');
if (browser) await t('S2 積分賽頁：找到對手視窗沒有名稱、階級、分數（舊伺服器有給也不顯示）', async () => S2(browser, await bundlePanel(ROOT))); else envSkip('test-v6752 S2', '沒有瀏覽器');

await t('Y1 HEAD-FAIL：v6.751', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6752-flow Y1', '由 Z1 突變涵蓋'); return; }
  const g = (p) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return norm(r.out); }, O = { ...CUR, client: g('src/lib/ranked/ranked-match-client.ts'), api: g('src/lib/casual-match/match-api.ts'), page: g('src/routes/game/+page.svelte') }, ok = [];
  for (const [k, f] of Object.entries({ ...P, Q1, R_wake: R.wake, R_late: R.late, R_account: R.account, R_cross: R.cross, R_why: R.why, R_wired: R.wired, S1 })) { try { await f(O); ok.push(k); } catch { /* 預期 */ } } assert.deepEqual(ok, ['renew', 'R_cross'], '這兩項是回歸保護，其餘都要失敗');
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, k, a, b, f) => { assert.equal(CUR[k].split(a).length - 1, 1, '突變錨點不唯一：' + name); try { await f({ ...CUR, [k]: CUR[k].replace(a, () => b) }); alive.push(name); } catch { /* 預期 */ } };
  await mut('席位不擋', 'slot', '!(wake && now() - cur.at > POLL_STALE_MS)', 'false', P.wake);
  await mut('卡住也不換', 'slot', 'wake && now() - cur.at > POLL_STALE_MS', 'false', P.frozen);
  await mut('不中止舊的', 'slot', 'cur?.ctl?.abort();\n      const me', 'const me', P.frozen);
  await mut('被取代的也算數', 'slot', 'return cur === me ? r : null;', 'return r;', P.frozen);
  await mut('過舊的回應不接著排', 'client', 'if (timer === null) schedule(g); return; }', 'return; }', P.cross);
  // v6.755：對戰頁只剩「等開房」這一段在輪詢，同時最多一個在路上 ⇒ 過舊的回應只會發生在 client（上一條）
  await mut('取消用現在的帳號', 'client', 'if (was) d.leave(keepalive, f, auto);', 'if (was) d.leave(keepalive, d.begin?.(), auto);', P.account);
  await mut('遲到的加入用新流程退', 'client', 'if (r.ok) d.leave(false, f, true); return;', 'if (r.ok) d.leave(false, flow, true); return;', P.account);
  await mut('停止後仍卡著準備中', 'client', "s.error = ''; s.busy = false; s.answering = false;", "s.error = '';", P.account);
  await mut('帳號變了還繼續', 'client', "if (!r.ok && r.code === 'account-changed') { halt(false, true); s.notice = r.message; emit(); return; }", '', P.changed);
  await mut('請求不看帳號', 'api', "auth.currentUser?.uid !== u?.uid;", 'false;', Q1);
  await mut('等憑證後不再看', 'api', 'if (moved()) return accountChanged;   // 等憑證的時候換了帳號', '', Q1);
  await mut('取消用目前帳號', 'api', 'who: opts.flow?.who }, kind);\n}', '}, kind);\n}', Q1);
  await mut('對戰頁不用席位', 'page', 'await cmPollSlot.run(gen, (signal) => casualMatchPoll(cmKind, cmFlow, signal), wake)', 'await casualMatchPoll(cmKind, cmFlow)', R.wakePage);
  // v6.755：「加入途中離開」改由全站的管理員處理，client 的突變「遲到的加入用新流程退」與 test-v6755 守
  if (browser) { const code = await bundlePanel(ROOT, (s) => s.replace('才會顯示對手的名稱和階級。</p>', '才會顯示對手的名稱和階級。{found.state.view?.opponentNick}</p>')); let ok = true; try { await S2(browser, code); } catch { ok = false; } if (ok) alive.push('視窗顯示階級'); }
  assert.deepEqual(alive, []);
});
if (browser) await browser.close();
console.log(`\n=== v6.752（配對流程）：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
