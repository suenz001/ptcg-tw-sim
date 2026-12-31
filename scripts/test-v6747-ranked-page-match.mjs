#!/usr/bin/env node
// v6.747 守衛：積分賽頁直接配對＋最近 20 場看本機回放（站長 2026-12-22）
//   A 配對狀態機實跑（假伺服器、假計時器）　B 換頁交接　C 回放　D 伺服器　E 接線　F 手機／桌機版面（Playwright）　G 突變
// Rule 40：先還原 v6.782 的復盤與投降接線，原版守衛逐字驗證，現行流程由 v6782 實跑。
import { revertV6782IfPresent } from './lib/revert-v6782-replay-choice.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, ME, noEmail } from './lib/ranked-player-harness-v6743.mjs';
import { CFG_OPEN, SEASON, P } from './lib/ranked-harness-v6698.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { bundlePanel, openPanel, DECK } from './lib/mount-ranked-panel.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => revertV6782IfPresent(p, readFileSync(join(ROOT, p), 'utf8'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 400)); fail++; } }
const CLIENT = rd('src/lib/ranked/ranked-match-client.ts'), PANEL = rd('src/lib/ranked/RankedMatchPanel.svelte'), PAGE = rd('src/routes/ranked/+page.svelte'), GAME = rd('src/routes/game/+page.svelte'), DOCK = rd('src/lib/casual-match/MatchDock.svelte'), PICK = rd('src/lib/ui/FirstPrefPicker.svelte');
let toJs = null;
try { const e = await import('esbuild'); toJs = (s) => e.transformSync(s, { loader: 'ts', format: 'esm' }).code; }
catch { const m = await import('node:module'); if (typeof m.stripTypeScriptTypes === 'function') { process.removeAllListeners('warning'); toJs = (s) => m.stripTypeScriptTypes(s); } }
/** TS 函式內文 ⇒ 可執行的函式（頂層 return 要先包起來，不然會被當成 CommonJS）。 */
const fnOf = (...a) => { const body = a.pop(); return new Function(...a, toJs(`function __f() {${body}\n}`) + '\nreturn __f();'); };
let n = 0;
// ⭐v6.752：配對邏輯多引用 poll-slot.ts（data: 模組不能用相對路徑）⇒ 把真的那一份接在前面
const SLOT_LINE = "import { createPollSlot } from '../casual-match/poll-slot';";
const withSlot = (src) => (src.includes(SLOT_LINE) ? rd('src/lib/casual-match/poll-slot.ts').replace(/^export /gm, '') + src.replace(SLOT_LINE, '') : src);
const mod = async (src) => import('data:text/javascript;base64,' + Buffer.from(toJs(withSlot(src)) + '\n//' + ++n).toString('base64'));
const V = (state, x = {}) => ({ ok: true, view: { casualMatchApi: 1, state, waitingCount: 1, ...x } });
const tick = () => new Promise((r) => setImmediate(r));
/** 假伺服器：依序回應；計時器由測試推進。 */
function rig(M, script = {}) {
  const log = [], timers = new Map(); let id = 0, st = null; const R = { entered: [], found: 0 };
  const next = (k) => { log.push(k); const q = script[k] || []; const v = q.length > 1 ? q.shift() : q[0]; return Promise.resolve(typeof v === 'function' ? v() : v); };
  const m = M.createRankedMatcher({ join: () => next('join'), poll: () => next('poll'), accept: (i, ok) => { log.push('accept:' + i + ':' + ok); return next('acceptR'); }, leave: (k) => log.push('leave:' + k),
    pollMs: (s) => (s === 'searching' ? 3000 : ['found', 'host', 'wait-host'].includes(s) ? 1000 : 0), setTimer: (f, ms) => { timers.set(++id, { f, ms }); return id; }, clearTimer: (i) => timers.delete(i),
    onChange: (s) => { st = s; }, onEnter: (v) => R.entered.push(v.state), onFound: () => { R.found++; } });
  const fire = async () => { const [[k, x]] = timers; timers.delete(k); x.f(); await tick(); await tick(); return x.ms; };
  return { m, log, timers, fire, R, get s() { return st; }, n: (k) => log.filter((x) => x === k || x.startsWith(k + ':')).length };
}
const F = { matchId: 'q1', opponentNick: '對手', msLeft: 15000 };

const A = {};
A.flow = async (M) => {
  const r = rig(M, { join: [V('searching')], poll: [V('searching'), V('found', F), V('found', { ...F, accepted: true })], acceptR: [V('found', { ...F, accepted: true })] });
  await r.m.start(); assert.equal(r.s.view.state, 'searching'); assert.equal(await r.fire(), 3000, '搜尋中 3 秒一次'); await r.fire(); assert.equal(r.s.view.state, 'found'); assert.equal(r.R.found, 1);
  await r.m.answer(true); assert.ok(r.log.includes('accept:q1:true')); assert.equal(r.s.view.accepted, true); assert.equal(await r.fire(), 1000); assert.equal(r.R.found, 1, '同一位對手只提示一次');
};
A.enter = async (M) => {
  for (const st of ['host', 'wait-host', 'join']) {
    const r = rig(M, { join: [V('found', F)], acceptR: [V(st, { matchId: 'q1', roomCode: 'R1' })] });
    await r.m.start(); await r.m.answer(true); assert.deepEqual(r.R.entered, [st]); assert.equal(r.timers.size, 0, '換頁後這裡不再輪詢'); assert.equal(r.s.entered, true);
    r.m.stop(true); r.m.wake(); await tick(); assert.equal(r.n('leave'), 0, '已經要進對戰：離開這一頁不可以把配對退掉'); assert.equal(r.n('poll'), 0); await r.m.start(); assert.equal(r.n('join'), 1);
  }
};
A.stop = async (M) => {
  const r = rig(M, { join: [V('searching')], poll: [V('found', F)] }); await r.m.start(); r.m.stop(); assert.deepEqual(r.log, ['join', 'leave:false']); assert.equal(r.timers.size, 0); r.m.stop(true); assert.equal(r.n('leave'), 1, '沒有在配對就不送');
  // 排隊請求還沒回來就取消 ⇒ 回來後要再退一次（伺服器那邊可能才剛排進去）
  let go; const k = rig(M, { join: [() => new Promise((x) => { go = x; })] }); const p = k.m.start(); k.m.stop(); go(V('searching')); await p; assert.equal(k.s.view, null); assert.equal(k.n('leave'), 2); assert.equal(k.timers.size, 0);
  // 取消後才回來的輪詢不可以把畫面拉回配對中
  let g2; const q = rig(M, { join: [V('searching')], poll: [() => new Promise((x) => { g2 = x; })] }); await q.m.start(); await q.fire(); q.m.stop(); g2(V('found', F)); await tick(); await tick(); assert.equal(q.s.view, null); assert.equal(q.R.found, 0);
  let g3; const z = rig(M, { join: [V('searching')], poll: [() => new Promise((x) => { g3 = x; })] }); await z.m.start(); await z.fire(); z.m.stop(); g3({ ok: false, message: '網路不穩' }); await tick(); await tick(); assert.equal(z.s.error, '', '取消後不冒出舊錯誤'); assert.equal(z.timers.size, 0, '取消後不可又開始輪詢');
};
A.stale = async (M) => {
  // 接受的回應先到（已接受），較早送出的輪詢後到（還沒接受）⇒ 不可蓋回去
  let g; const r = rig(M, { join: [V('found', F)], poll: [() => new Promise((x) => { g = x; })], acceptR: [V('found', { ...F, accepted: true })] });
  await r.m.start(); await r.fire(); await r.m.answer(true); g(V('found', F)); await tick(); await tick(); assert.equal(r.s.view.accepted, true);
};
A.fail = async (M) => {
  const r = rig(M, { join: [{ ok: false, message: '今天已達上限' }, V('searching')], poll: [{ ok: false, message: '網路不穩' }, V('searching'), V('idle')] });
  await r.m.start(); assert.equal(r.s.error, '今天已達上限'); assert.equal(r.s.view, null); assert.equal(r.m.isActive(), false);
  await r.m.start(); assert.equal(r.s.error, ''); await r.fire(); assert.equal(r.s.error, '網路不穩'); assert.equal(r.timers.size, 1, '輪詢失敗要再試'); await r.fire(); assert.equal(r.s.error, '');
  await r.fire(); assert.equal(r.s.view, null); assert.equal(r.s.notice, '配對已中斷，請重新開始');
  const d = rig(M, { join: [V('found', F)], acceptR: [V('idle')] }); await d.m.start(); await d.m.answer(false); assert.equal(d.s.view, null); assert.equal(d.s.notice, '已拒絕這次配對'); assert.equal(d.timers.size, 0);
};
A.dispose = async (M) => {
  const r = rig(M, { join: [V('searching')] }); r.m.dispose(); await r.m.start(); assert.equal(r.n('join'), 0, '元件不在了 ⇒ 不可在背景排隊');
  const h = rig(M, { join: [V('searching')], poll: [V('hosting', { roomCode: 'R' })] }); await h.m.start(); await h.fire(); assert.equal(h.R.entered.length, 0); assert.equal(h.s.notice, '這場對戰已經在另一個分頁開啟'); assert.equal(h.timers.size, 0);
};
A.dup = async (M) => {
  let go; const r = rig(M, { join: [() => new Promise((x) => { go = x; })] }); const p = r.m.start(); await r.m.start(); go(V('searching')); await p; await r.m.start(); assert.equal(r.n('join'), 1, '連按只送一次');
  const w = rig(M, { join: [V('searching')], poll: [V('searching')] }); await w.m.start(); w.m.wake(); await tick(); await tick(); assert.equal(w.n('poll'), 1, '回到前景立刻查'); assert.equal(w.timers.size, 1, '計時器只能有一個');
};
const B = {};
const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };
B.hand = async (M) => {
  const h = { uid: 'u1', deckId: 'd1', deck: { id: 'd1', name: 'x', entries: [] }, firstPref: 'first', name: '阿明', view: V('host', F).view, at: 1000 }, b = box();
  M.saveRankedHandoff(h, b); assert.deepEqual(M.takeRankedHandoff('u1', 2000, b), h); assert.equal(M.takeRankedHandoff('u1', 2000, b), null, '只能用一次');
  const bad = (o, uid = 'u1', now = 2000) => { M.saveRankedHandoff({ ...h, ...o }, b); const r = M.takeRankedHandoff(uid, now, b); assert.equal(b.m.size, 0, '不管用不用都要清掉'); return r; };
  assert.equal(bad({}, 'u2'), null, '別的帳號'); assert.equal(bad({}, ''), null, '沒登入'); assert.equal(bad({}, 'u1', 27000), null, '超過建房時限'); assert.equal(bad({}, 'u1', 500), null);
  assert.equal(bad({ view: V('searching').view }), null); assert.equal(bad({ deckId: '' }), null); assert.equal(bad({ firstPref: 'x' }), null); assert.equal(bad({ deck: undefined }), null); assert.equal(bad({ deck: { id: 'd2', entries: [] } }), null, '牌組要同一副'); assert.equal(bad({ view: V('hosting').view }), null, '房間已在別的分頁開好');
  M.saveRankedHandoff(h, b); assert.equal(M.hasRankedHandoff(2000, b), true); assert.equal(M.hasRankedHandoff(27000, b), false); assert.equal(b.m.size, 1, '只看不刪'); M.takeRankedHandoff('u1', 2000, b); assert.equal(M.hasRankedHandoff(2000, b), false);
  M.markRankedReturn(b); assert.equal(M.takeRankedReturn(b), true); assert.equal(M.takeRankedReturn(b), false);
  b.setItem(M.RANKED_HANDOFF_KEY, '{壞掉'); assert.equal(M.takeRankedHandoff('u1', 1, b), null); assert.equal(M.takeRankedHandoff('u1', 1, null), null);
  M.saveRankedNotice('對手沒有進房', b); assert.equal(M.takeRankedNotice(b), '對手沒有進房'); assert.equal(M.takeRankedNotice(b), '');
};
B.replay = async (M) => {
  const m = M.rankedReplayMap([{ id: 'r_3_g1', meta: { gameId: 'g1' } }, { id: 'r_2_g1', meta: { gameId: 'g1' } }, { id: 'r_1_x', meta: {} }]); assert.deepEqual([...m], [['g1', 'r_3_g1']], '同一局取最新的');
  assert.equal(M.rankedReplayIdOf('?rkreplay=r_123_ab-c'), 'r_123_ab-c'); for (const s of ['', '?rkreplay=', '?rkreplay=__in_progress__', '?rkreplay=' + 'r_1_' + 'x'.repeat(90)]) assert.equal(M.rankedReplayIdOf(s), null, s);
};
const TESTS = { flow: 'A1 排隊 → 找到對手 → 接受：輪詢節奏、提示一次', enter: 'A2 雙方都接受 ⇒ 換頁一次；之後離開這頁不退配對、不輪詢', stop: 'A3 取消：退出佇列、晚到的回應作廢', stale: 'A4 亂序的舊回應不可蓋掉新的', fail: 'A5 排隊失敗、輪詢失敗重試、中斷、拒絕', dup: 'A6 連按只排一次、回前景立刻查', dispose: 'A7 元件銷毀後不能再排隊；別的分頁已開房就不接' };
const TB = { hand: 'B1 換頁交接：一次性、認帳號、有時限、內容不完整不採用', replay: 'B2 回放：對局 id 對應、網址參數' };
console.log('A／B 配對流程與交接');
if (!toJs) envSkip('test-v6747 A／B', '這台機器不能轉 TypeScript');
else { const M = await mod(CLIENT); for (const [k, v] of Object.entries(TESTS)) await t(v, () => A[k](M)); for (const [k, v] of Object.entries(TB)) await t(v, () => B[k](M)); }

console.log('C 伺服器（v2.19）');
const SRC = rd('oracle-admin/server_admin_patch.js');
const hist = async (src) => {
  const base = { seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', createdAt: Date.now() - 1000, winner: 0, scored: true, status: 'scored' };
  const L = load(src, { rankedConfig: [CFG_OPEN], rankedSeasons: [{ ...SEASON, startAt: 0, endAt: Date.now() + 1e9 }], rankedPlayers: [P(1, 1500, { games: 9 })], rankedMatches: [{ ...base, _id: 'm1', gameId: 'game-1' }, { ...base, _id: 'm2', createdAt: base.createdAt - 5, gameId: null }], rankedPairings: [] });
  return (await L.call(ME, 'GET', '/api/ranked/history')).body;
};
await t('C1 最近 20 場多回對局 id（沒有就是 null）；回應仍不含 email', async () => { const b = await hist(SRC); assert.deepEqual(b.rows.map((r) => r.gameId), ['game-1', null]); noEmail(b); });

console.log('D 接線');
await t('D1 積分賽頁：配對卡片只有一個位置（寬窄切換不重建 ⇒ 旋轉手機不會取消配對）、沒有連線伺服器不顯示、不再連到對戰頁配對', () => {
  assert.ok(PAGE.slice(PAGE.indexOf('async function recheck()'), PAGE.indexOf('onMount(')).indexOf('loading = ') < 0, '重讀狀態不可走整頁讀取（會重建卡片）');
  assert.equal(PAGE.split('<RankedMatchPanel ').length - 1, 1); const i = PAGE.indexOf('<RankedMatchPanel ');
  const before = PAGE.slice(PAGE.indexOf('<div class="grid" class:wide>'), i).replace(/<!--[\s\S]*?-->/g, ''); assert.ok(!/\{#if[^}]*(wide|tab)/.test(before), '不可包在寬窄或分頁條件裡'); assert.ok(before.includes('casualMatchAvailable()'));
  assert.ok(!PAGE.includes('/game?mode=online'), '標題列的舊按鈕要拿掉');
});
await t('D2 回放鈕：對得到本機回放才出現；只讀瀏覽器資料、換帳號不沿用', () => {
  assert.ok(PAGE.includes('{#if r.gameId && replays.has(r.gameId)}<a class="rp" href="{base}/game?rkreplay=')); assert.ok(PAGE.includes('const l = await listReplays().catch(() => []); if (seq === loadSeq) replays = rankedReplayMap(l);'));
});
await t('D3 對戰頁：登入狀態一回來就接手（不等雲端牌組同步）、同一套建房流程；回放看完或讀不到都回積分賽頁', () => {
  const a = GAME.indexOf('_unsubAuth = onAuthStateChanged('), b = GAME.indexOf("if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);", a), c = GAME.indexOf('await retryPendingDecksRevBump(u.uid)', a); assert.ok(a > 0 && b > a && c > b);
  const f = GAME.slice(GAME.indexOf('  let rkHandoffWait = $state('), GAME.indexOf('// ⭐v6.694 積分賽房的對局「雙方都完成開局」')); assert.ok(f.includes('cmApply(h.view, gen, ++cmReqSeq);') && f.includes("cmKind = h.kind ?? 'ranked'") && f.includes('rkAutoOpened = true;'));
  const x = GAME.slice(GAME.indexOf('  function tExitReplay() {'), GAME.indexOf('  function tExitReplay() {') + 400); assert.ok(x.includes("if (rkReplayBack) { rkReplayBack = false; void goto(base + '/ranked'); return; }"));
  assert.ok(GAME.includes('if (_rkr) void playSavedReplay(_rkr, true);')); assert.ok(/if \(!data && fromRanked\) \{ saveRankedNotice\([^\n]*goto\(base \+ '\/ranked'/.test(GAME));
});
/** ⭐複審 P2-A／P3-1：把對戰頁「接手＋套牌」原文抽出來跑（假的房間 API、可推進的計時器）。 */
const handoffRun = async (G, o = {}) => {
  const cut = (a, b) => { const i = G.indexOf(a), j = G.indexOf(b, i); assert.ok(i > 0 && j > i, a); return G.slice(i, j); };
  const src = cut(G.includes('  const cmEntryUrl = ') ? '  const cmEntryUrl = ' : '  let rkHandoffWait = $state(', '  // ⭐v6.694 積分賽房的對局「雙方都完成開局」').replace(/\$state\(/g, '(') + cut('  async function cmSeatReady() {', '  // >>> v6698-ranked-room-pending') + cut('  async function handleSetDeck(', '  // v3.9993：偵測');
  const log = [], tm = []; const old = { ...DECK('a'), entries: [{ cardId: 'old', count: 60 }] }, neu = { ...DECK('a'), entries: [{ cardId: 'new', count: 60 }] };
  const h = o.noHandoff ? null : { uid: 'u1', deckId: 'a', deck: neu, name: '甲', firstPref: 'first', view: { state: 'host' } };
  const f = fnOf('X', (`const { log, h, setTimeout, clearTimeout } = X; let decks = X.decks, mode = '', cmError = '', cmNotice = '', rkAutoOpened = false, myName = '', cmDeckId = '', cmFirstPref = '', cmKind = '', cmFormKind = '', cmGen = 0, cmReqSeq = 0, roomCode = '', myDeckId = '', onlineError = '', hidden = false;
    const rkEntryUrl = true, URLSearchParams = globalThis.URLSearchParams, location = { search: '?ranked=1' }, isTournament = false, isTReplay = false, game = null, firebaseUser = null; let onlineStep = 'join', cmEntering = false; const casualMatchAvailable = () => true, hasRankedHandoff = () => true, takeRankedHandoff = (u) => (u && h && h.uid === u ? h : null), countDeckCards = (e) => e.reduce((a, x) => a + x.count, 0);
    let cmFlow, cmFlowJoined; const newMatchFlow = (cid) => ({ cid: cid || 'new' }), rankedHandoffCid = () => '', casualMatchLeave = async (_, k) => { log.push('leave:' + k); }, setSeatDeck = async (c, e, id) => { log.push('deck:' + id + ':' + e[0].cardId); }, setSeatFirstChoice = async (c, p) => { log.push('fp:' + p); }, setSeatReady = async () => { log.push('ready'); }, cmHideRoomOverlay = () => { hidden = true; };
    const cmApply = (v, g) => { log.push('apply:' + v.state + ':' + (g === cmGen)); };
    ${src.replace(/allDecks/g, '(decks)')}
    return { auth: rkResumeHandoff, ready: async (d) => { if (d) decks = d; roomCode = 'R'; await cmSeatReady(); }, again: () => { cmGen++; }, get s() { return { mode, cmError, hidden, onlineError, wait: rkHandoffWait, name: myName, kind: cmKind }; } };`));
  return { log, tm, old, neu, x: f({ log, h, decks: o.decks ?? [], setTimeout: (g, ms) => { tm.push({ g, ms, on: true }); return tm.length; }, clearTimeout: (i) => { if (tm[i - 1]) tm[i - 1].on = false; } }) };
};
const D7 = async (G) => {
  const old = { ...DECK('a'), entries: [{ cardId: 'old', count: 60 }] };
  for (const [why, before, after] of [['這台裝置存的是舊版', [old], null], ['雲端同步途中牌組被清空', [], []], ['同步後換成別的清單（預組不在裡面）', [], [DECK('z')]]]) {
    const r = await handoffRun(G, { decks: before }); r.x.auth('u1'); assert.deepEqual([r.x.s.mode, r.x.s.name, r.x.s.kind], ['online', '甲', 'ranked']); assert.equal(r.tm[0].on, false, '接手後計時器要清掉');
    await r.x.ready(after); assert.deepEqual(r.log, ['apply:host:true', 'deck:a:new', 'fp:first', 'ready'], why + ' ⇒ 仍要用排隊時核對過的那一副'); assert.equal(r.x.s.hidden, false);
  }
  { const r = await handoffRun(G, { decks: [old] }); r.x.auth('u1'); r.x.again(); await r.x.ready(null); assert.ok(r.log.includes('deck:a:old'), '之後在這一頁重新配對 ⇒ 用清單裡的牌組'); }
  { const r = await handoffRun(G); assert.equal(r.tm[0].ms, 12000); r.tm[0].g(); assert.equal(r.x.s.wait, false); assert.ok(r.x.s.cmError.includes('逾時')); assert.deepEqual(r.log, [], '還沒有登入身分，送了也沒用'); r.x.auth('u1'); assert.deepEqual(r.log, ['leave:ranked'], '登入狀態一回來就取消，而且不再接手'); r.x.auth('u1'); assert.equal(r.log.length, 1); }
  { const r = await handoffRun(G, { noHandoff: true }); r.x.auth('u1'); assert.ok(r.x.s.cmError.includes('失效')); assert.deepEqual(r.log, []); }
};
if (toJs) await t('D9 對戰頁接手實跑：套牌一定用積分賽頁核對過的那一副；逾時後登入狀態回來才取消', async () => {
  await D7(GAME); const alive = [];
  for (const [name, a, b] of [['套牌從本機清單找（第一版）', 'let ok = await handleSetDeck(_hd);', 'let ok = await handleSetDeck();'], ['重新配對還用舊的交接牌組', 'rkHandoffDeck?.gen === _g', 'rkHandoffDeck'], ['沒有身分就送取消', 'rkLateCid = rankedHandoffCid(); takeRankedHandoff', "void casualMatchLeave({}, 'ranked'); takeRankedHandoff"]]) {
    assert.equal(GAME.split(a).length - 1, 1, name); try { await D7(GAME.replace(a, () => b)); alive.push(name); } catch { /* 預期翻紅 */ } } assert.deepEqual(alive, []);
});
await t('D8 剛打完回來的安靜補讀：新的那一場也要有回放鈕', async () => {
  const src = PAGE.slice(PAGE.indexOf('  async function readReplays('), PAGE.indexOf('  /** ⭐v6.747 只重讀狀態')) + PAGE.slice(PAGE.indexOf('  async function refreshQuiet() {'), PAGE.indexOf('  onMount('));
  const st = { hist: [], replays: null }; await fnOf('S', 'readAll', 'listReplays', 'rankedReplayMap', (`let hist = S.hist, replays = null, status, board, rewards, loadSeq = 1; const loggedIn = true, correctReplayResults = async () => 0; /* v6.757（Rule 40）讀清單前先更正勝敗 */ ${src}\n return refreshQuiet().then(() => { S.replays = replays; });`))(st, async () => [null, null, { rows: [{ gameId: 'g1' }], rewards: [] }], async () => [1], (l) => 'map' + l.length); assert.equal(st.replays, 'map1');
});
await t('D4 離開積分賽房：等離房寫完才回積分賽頁、最多等 2 秒、只換頁一次；一般房間不受影響（抽出實跑）', async () => {
  const src = GAME.match(/const _rkBack = ([^;]+);/)[1], back = GAME.slice(GAME.indexOf('  function rkGoBack() {'), GAME.indexOf('  let rkReplayBack = false;'));
  const L = GAME.slice(GAME.indexOf('  async function leaveOnlineGame('), GAME.indexOf('  // v2.272：發送聊天訊息')).replace('forfeitGameId?: string', 'forfeitGameId');
  const run = async (room, rk, leaveMs, stay = false) => { const log = []; const f = new Function('S', 'log', 'goto', 'base', 'markRankedReturn', 'leaveRoom', 'setTimeout', `let {roomCode, rkRoomCode, rkStay} = S, rkLeaving = false, rkWent = false, unsubRoom, unsubMessages, chatMessages, chatInput, game, roomData, onlineStep, showCreateForm, onlineError, myPlayerIndex, mySeatIdx, roomNameInput, myDeckId, mode, myUid; const ORACLE_MODE = false, stopHeartbeat = () => {}, rkSetLive = () => {}; ${back}\n${L}\nreturn leaveOnlineGame();`);
    const tm = []; const p = f({ roomCode: room, rkRoomCode: rk, rkStay: stay }, log, (u, o) => log.push('goto' + u + ':' + !!o?.replaceState), '', () => log.push('mark'), async () => { await new Promise((r) => setTimeout(r, leaveMs)); log.push('left'); }, (g, ms) => { tm.push(ms); return setTimeout(g, ms / 20); }); await p; await new Promise((r) => setTimeout(r, 130)); return { log, tm }; };
  assert.deepEqual((await run('R1', 'R1', 5)).log, ['left', 'mark', 'goto/ranked:true']); const slow = await run('R1', 'R1', 200); assert.deepEqual(slow.log, ['mark', 'goto/ranked:true', 'left'], '離房太慢 ⇒ 2 秒就換頁，而且只換一次'); assert.deepEqual(slow.tm, [2000, 8000], '8 秒還沒換成 ⇒ 整頁載入');
  assert.deepEqual((await run('R1', '', 1)).log, ['left']); assert.deepEqual((await run('R1', 'R2', 1)).log, ['left']); assert.equal(new Function('roomCode', '_rkStay', 'return ' + src)('R1', false), false);
  assert.deepEqual((await run('R1', 'R1', 5, true)).log, ['left'], '⭐v6.777 離開是為了去好友房 ⇒ 等離房寫完，但不回積分賽頁');
});
await t('D5 選牌組只讀不寫：不動本機牌組、歸屬、雲端版本', () => {
  const s = rd('src/lib/decks/member-deck-read.ts'); for (const w of ['saveDecks', 'writeDeckOwnership', 'recordCloudDecksRev', 'isolateCrossAccountLocalStorage', 'syncDeckToCloud', 'removeDeckFromCloud', 'setItem', 'markMember', 'BumpP']) assert.ok(!s.includes(w), w);
});
await t('D6 卡片：開始前不發請求（沒有 onMount 請求）、舊版先提示更新、關分頁退出佇列、暱稱不用 at-html', () => {
  const om = PANEL.slice(PANEL.indexOf('  onMount('), PANEL.indexOf('  onDestroy(')); assert.ok(!/fetch\(|mt\.start|casualMatch/.test(om)); const LIVE = rd('src/lib/casual-match/match-hub-live.ts'); assert.ok(LIVE.includes("window.addEventListener('pagehide', () => matchHub.stopAll('', true))"), '⭐v6.755 關分頁退出佇列改由全站的管理員做'); assert.ok(!PANEL.includes('{@html'));
  assert.ok(LIVE.includes('loadAudioPrefs();'), '不讀設定 ⇒ 設過靜音的人仍會聽到提示音');
  const st = PANEL.slice(PANEL.indexOf('  async function start() {'), PANEL.indexOf('  async function refresh()')); assert.ok(st.indexOf('await versionOk()') < st.indexOf("await startMatch('ranked'")); assert.ok(!PANEL.includes('你'), '對外文字不用「你」');
});

await t('D7 選牌組實跑：只列自己的（前一個帳號的一副都不列、匿名期間自己建的留著）、讀取次數、讀不到雲端的退路', async () => {
  if (!toJs) return;
  const ms = toJs(rd('src/lib/decks/member-sync.ts')).replace(/^import[^\n]*\n/gm, ''), rdsrc = toJs(rd('src/lib/decks/member-deck-read.ts')).replace(/^import[\s\S]*?;\n/gm, '');
  const D = (id, at = '2026-01-01T00:00:00Z') => ({ id, name: id, entries: [{ cardId: 'c', count: 60 }], updatedAt: at });
  const go = async ({ own, local, cloud, rev = null, same = false, boom = false }) => {
    const st = new Map([['ptcg-tw-sim:decks-owner-v1', JSON.stringify(own)]]), n = { rev: 0, all: 0, write: 0 }, ls = { getItem: (k) => st.get(k) ?? null, setItem: () => { n.write++; }, removeItem: () => { n.write++; } };
    const f = new Function('localStorage', 'loadDecks', 'sortDecks', 'checkCloudDecksRev', 'loadDecksFromCloud', 'readLocalDecksRevUid', 'saveDecksChecked', 'loadFavorites', 'saveFavorites', (ms + '\n' + rdsrc).replace(/^export /gm, '') + '\nreturn { readMemberDecks, readMemberDecksLocal };');
    const api = f(ls, () => structuredClone(local), (x) => x, async () => { n.rev++; return { unchanged: same }; }, async () => { n.all++; if (boom) throw new Error('off'); return structuredClone(cloud); }, () => rev, () => ({ ok: true }), () => [], () => {});
    const l = api.readMemberDecksLocal('u1'), a = await api.readMemberDecks('u1'); return { l: l && l.map((d) => d.id), a: a.map((d) => d.id).sort(), n };
  };
  const mine = { v: 1, kind: 'member', memberUid: 'u1', anonIds: [], knownCloudIds: ['a', 'b'], pendingUpsertIds: [], pendingDeleteIds: [] };
  let x = await go({ own: mine, local: [D('a'), D('b')], cloud: [], same: true }); assert.deepEqual(x, { l: ['a', 'b'], a: ['a', 'b'], n: { rev: 1, all: 0, write: 0 } });
  x = await go({ own: mine, local: [D('a'), D('b')], cloud: [D('a'), D('c')] }); assert.deepEqual(x.a, ['a', 'c'], '別台裝置刪掉 b、新增 c'); assert.equal(x.n.write, 0);
  x = await go({ own: { ...mine, memberUid: 'u2', anonIds: ['t'] }, local: [D('a'), D('t')], cloud: [D('z')] }); assert.equal(x.l, null, '不是這個帳號的 ⇒ 不可直接列出'); assert.deepEqual(x.a, ['t', 'z']); assert.equal(x.n.write, 0);
  x = await go({ own: { ...mine, memberUid: 'u2' }, local: [D('a')], cloud: [], boom: true }); assert.deepEqual(x.a, [], '讀不到雲端也不可列出別人的');
  x = await go({ own: mine, local: [D('a')], cloud: [], boom: true }); assert.deepEqual(x.a, ['a']);
});

console.log('E 版面（Playwright）');
const browser = await pwLaunch('test-v6747 E 版面');
if (browser) {
  const g = (s) => s.replace(/:global\(((?:[^()]|\([^()]*\))*)\)/g, '$1'), css = g(cssOf(PAGE)) + '\n' + g(cssOf(PANEL)) + '\n' + g(cssOf(DOCK)) + '\n' + g(cssOf(PICK)) + '\n' + g(cssOf(rd('src/lib/battle-entry/DeckBar.svelte'))) + '\n:root{--ui-border:#ccc}' + '\nbody{margin:0;font-family:sans-serif}*{animation:none!important}';
  const long = '超級長的玩家名稱與牌組名稱'.repeat(3);
  const form = `<section class="db"><div class="db-deck"><span class="dt" style="width:46px;height:64px"></span><div class="db-t"><small>我的牌組</small><b>${long}</b></div><span class="db-st">60 張・標準賽 ✓</span></div><div class="db-act"><div class="db-pop"><button class="db-b"><span class="db-w">🪙 先後攻：</span><span class="db-n">🪙&nbsp;</span>隨機 ▾</button></div><div class="db-pop"><button class="db-b main">更換牌組 ▾</button></div></div></section><section class="mt idle"><h2>🎖️ 積分賽配對 <small>標準賽・每人每場 30 分鐘</small></h2><button class="go">開始配對</button></section>`;   // ⭐v6.778 牌組列＋配對卡
  const li = (rp) => `<li><span class="res w">勝</span><div class="h-main"><div class="h-opp">vs ${long}</div><div class="h-sub">12/22 13:40</div></div>${rp ? '<a class="rp" href="#">▶<span class="rp-t">&nbsp;回放</span></a>' : ''}<div class="h-delta"><b class="up">+18</b><span>1703 → 1721</span></div></li>`;
  const dlg = `<div class="bk"><div class="dlg"><h3>找到對手！</h3><div class="o">${long}</div><p class="s">剩下 11 秒</p><div class="two"><button class="go">接受</button><button class="cx">拒絕</button></div></div></div>`;
  for (const w of [320, 360, 390]) await t(`E1 手機 ${w} 寬：不撐寬、按鈕字不被切、觸控高度夠、名字看得到`, async () => {
    const pg = await browser.newPage({ viewport: { width: w, height: 640 } });
    await pg.setContent(`<style>${css}</style><main class="rk-page"><div class="grid"><div class="c-match">${form}</div><div class="col"><section class="card"><ul class="hist">${li(1)}${li(0)}</ul></section></div></div></main>${dlg}`);
    const m = await pg.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)], R = (e) => e.getBoundingClientRect(); return { doc: document.documentElement.scrollWidth, cut: q('.db-b,.go,.cx,.rp').filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), low: q('.db-b,.go,.cx').filter((e) => R(e).height < 43.5).length, opp: Math.min(...q('.h-opp').map((e) => R(e).width)), rp: R(q('.rp')[0]).width, dlg: R(q('.dlg')[0]).right }; });
    await pg.close();
    assert.ok(m.doc <= w, '頁面被撐寬 ' + m.doc); assert.deepEqual(m.cut, []); assert.equal(m.low, 0); assert.ok(m.opp >= 80, '對手名字至少看得到幾個字：' + m.opp); assert.ok(m.rp >= 32); assert.ok(m.dlg <= w);
  });
  await t('E2 手機橫放（高 320）：找到對手的視窗按得到「接受」', async () => {
    const pg = await browser.newPage({ viewport: { width: 640, height: 320 } }); await pg.setContent(`<style>${css}</style>${dlg}`);
    const m = await pg.evaluate(() => { const b = document.querySelector('.two .go'); b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), d = document.querySelector('.dlg').getBoundingClientRect(); return { b: r.bottom, d: d.bottom, t: d.top }; }); await pg.close(); assert.ok(m.b <= 320 && m.d <= 320 && m.t >= 0, JSON.stringify(m));
  });
  await t('E3 桌機：牌組列與配對橫跨兩欄，「我的積分」和排行榜並排在下面', async () => {
    const pg = await browser.newPage({ viewport: { width: 1240, height: 900 } });
    await pg.setContent(`<style>${css}</style><main class="rk-page wide"><div class="grid wide"><div class="c-match">${form}</div><div class="col me0"><section class="card">我</section></div><div class="col c-board"><section class="card" style="height:3000px">榜</section></div></div></main>`);
    const m = await pg.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(); const a = r('.mt'), b = r('.me0'), c = r('.c-board'); return { gap: b.top - a.bottom, left: b.left - a.left, top: c.top - b.top, side: c.left > b.right && Math.abs(a.right - c.right) < 1 }; }); await pg.close();
    assert.ok(m.gap >= 0 && m.gap <= 24, '間距 ' + m.gap); assert.equal(m.left, 0); assert.equal(m.top, 0); assert.ok(m.side);
  });
  let code = null; try { code = await bundlePanel(ROOT); } catch (e) { envSkip('test-v6747 G 元件實跑', '沒有 esbuild 或 svelte 編譯器：' + String(e.message).slice(0, 80)); }
  if (code) {
    const OPEN = { visible: true, open: true, season: { id: 's', name: 'S' }, tiers: [{ name: '青銅', min: 0 }] }, n = (T, k) => T.log.filter((x) => x[0] === k).length;
    const G = {};
    G.idle = async (c) => { const h = await openPanel(browser, c); await h.wait(300); const T = await h.T(); await h.pg.close(); assert.deepEqual(h.errors, []); assert.ok(!T.mountErr, T.mountErr); assert.deepEqual([T.local, T.cloud, T.log.length, T.prefs], [1, 0, 0, 0], '打開頁面：本機讀一次、雲端零讀取、零配對請求（⭐v6.755 音量設定改在開始配對時讀）'); };
    G.idle2 = async (c) => { const h = await openPanel(browser, c); await h.wait(100); for (let i = 0; i < 3; i++) { await h.set({ status: { ...OPEN, tiers: [...OPEN.tiers] } }); await h.wait(60); } const T = await h.T(); await h.pg.close(); assert.equal(T.local, 1, '狀態更新不可以重讀牌組'); };
    G.cloudOnce = async (c) => {
      const h = await openPanel(browser, c, { localDecks: null }); await h.wait(200); assert.equal((await h.T()).cloud, 0, '本機沒有這個帳號的牌組：只是來看頁面也不可以讀整批'); await h.pg.click('.db-b.main'); await h.wait(300); const T = await h.T(); assert.equal(T.cloud, 1, '按了才讀，而且只讀一次'); assert.ok((await h.text()).includes('牌組b')); assert.deepEqual(h.errors, []); await h.pg.close();
      const k = await openPanel(browser, c); await k.pg.click('.mt h2'); await k.pg.click('.db-b.main'); await k.wait(100); await k.pg.click('.dp-it'); await k.wait(200); assert.equal((await k.T()).cloud, 1, '碰到卡片核對一次，之後不再讀'); await k.pg.close();
    };
    G.keep = async (c) => {
      // 開始配對後，牌組核對才回來、父頁安靜地更新狀態 ⇒ 都不可以取消進行中的配對
      const h = await openPanel(browser, c); await h.pg.click('.go'); await h.wait(150); await h.set({ status: { ...OPEN, tiers: [...OPEN.tiers] } }); await h.wait(150); let T = await h.T(); assert.equal(n(T, 'join'), 1); assert.equal(n(T, 'leave'), 0, '更新狀態不可取消配對'); assert.ok(n(T, 'poll') >= 2);
      await h.set({ uid: '' }); await h.wait(150); T = await h.T(); assert.equal(n(T, 'leave'), 1, '登出 ⇒ 取消配對'); const p = n(T, 'poll'); await h.wait(200); assert.equal(n(await h.T(), 'poll'), p); assert.deepEqual(h.errors, []); await h.pg.close();
    };
    G.leaveEarly = async (c) => { const h = await openPanel(browser, c); await h.pg.evaluate(() => { window.fetch = () => new Promise(() => {}); }); await h.pg.click('.go'); await h.wait(100); await h.set({ show: false }); await h.wait(1700); const T = await h.T(); await h.pg.close(); assert.equal(n(T, 'join'), 0, '還在等版本檢查就離開頁面 ⇒ 不可在背景排隊'); };
    const FOUND = "if (k === 'join') return V('found', { matchId: 'q1', opponentNick: '小華', msLeft: 15000, opponentTier: 0 }); if (k === 'accept') return ok ? V('host', { matchId: 'q1', opponentNick: '小華' }) : V('idle'); return V('found', { matchId: 'q1', opponentNick: '小華', msLeft: 9000, opponentTier: 0 });";
    G.enter = async (c) => {
      const h = await openPanel(browser, c, { reply: FOUND }); await h.pg.click('.go'); await h.pg.waitForSelector('.dlg'); assert.ok(await h.pg.evaluate(() => document.activeElement?.textContent === '接受'), '焦點放到接受'); assert.deepEqual((await h.T()).sfx, ['match-found']); assert.equal((await h.T()).prefs, 1, '播提示音之前要先讀音量設定'); await h.pg.click('.dlg .go'); await h.wait(200);
      let T = await h.T(); assert.deepEqual(T.goto, ['/game?mode=online&ranked=1']); const o = await h.pg.evaluate(() => JSON.parse(sessionStorage.getItem('ptcg-ranked-handoff'))); assert.deepEqual([o.uid, o.deckId, o.deck.entries[0].count, o.name, o.firstPref, o.view.state], ['u1', 'a', 60, '阿明', 'random', 'host']);
      const q = n(T, 'poll'); await h.set({ show: false }); await h.wait(150); T = await h.T(); assert.equal(n(T, 'leave'), 0, '換頁時不可退掉剛成立的配對'); assert.equal(n(T, 'poll'), q); assert.deepEqual(h.errors, []); await h.pg.close();
    };
    G.closed = async (c) => {
      const h = await openPanel(browser, c, { status: { ...OPEN, open: false, nextOpenAt: Date.now() + 3600000 } }); await h.wait(100); let T = await h.T(); assert.equal(T.presets, 0, '不能配對時不讀預組清單'); assert.ok((await h.text()).includes('下次開放')); await h.pg.click('.cx'); assert.equal((await h.T()).recheck, 1); await h.pg.close();
      const g = await openPanel(browser, c, { uid: '' }); assert.ok((await g.text()).includes('登入')); T = await g.T(); assert.deepEqual([T.cloud, T.presets, T.log.length], [0, 0, 0]); await g.pg.close();
    };
    G.reopen = async (c) => {   // 本機時鐘偏快：問了還是沒開 ⇒ 同一個開放時間最多自動問 3 次、逐次拉長；換了開放時間才重新算
      const h = await openPanel(browser, c, { status: { ...OPEN, open: false, nextOpenAt: Date.now() + 9e6 } }); await h.pg.evaluate(() => { window.D = []; Math.random = () => 0; const o = window.setTimeout; window.setTimeout = (f, ms, ...a) => { if (ms >= 1900) { window.D.push(Math.round(ms / 1000)); return o(f, 5); } return o(f, ms, ...a); }; });
      const at = Date.now() - 500; for (let i = 0; i < 6; i++) { await h.set({ status: { ...OPEN, open: false, nextOpenAt: at, i } }); await h.wait(60); }
      assert.deepEqual(await h.pg.evaluate(() => window.D), [2, 22, 42]); assert.equal((await h.T()).recheck, 3); await h.set({ status: { ...OPEN, open: false, nextOpenAt: at + 1 } }); await h.wait(60); assert.equal((await h.T()).recheck, 4); await h.pg.close();
    };
    G.old = async (c) => { const h = await openPanel(browser, c, { minVer: '{"enabled":true,"min":"99.0"}' }); await h.pg.click('.go'); await h.wait(300); assert.equal(n(await h.T(), 'join'), 0, '舊版先提示更新'); await h.pg.click('.two .cx'); await h.wait(300); assert.equal(n(await h.T(), 'join'), 1, '可以略過'); await h.pg.close(); };
    for (const [k, v] of Object.entries({ idle: 'G1 打開頁面：不自我觸發、零雲端讀取、零配對請求', cloudOnce: 'G2 牌組：需要才讀，每次進頁最多一次', keep: 'G3 配對中：牌組核對回來、狀態更新都不取消；登出才取消', leaveEarly: 'G4 按了開始馬上離開 ⇒ 不在背景排隊', enter: 'G5 找到對手 → 接受 → 帶著牌組換到對戰頁', reopen: 'G9 開放時間到了自動重讀：最多 3 次、逐次拉長', closed: 'G6 沒開放／沒登入：不讀牌組與預組，可重新檢查', old: 'G7 舊版網頁先提示更新' })) await t(v, () => G[k](code));
    await t('G8 元件突變都要翻紅（含審查抓到的第一版寫法）', async () => {
      const alive = [], fixed = "untrack(() => { deckSeq++; pull = null; pulling = false; decks = u ? readMemberDecksLocal(u) : []; deckId = u ? readPick(u, 'my') : ''; prefDue = deckId; });";
      for (const [name, a, b, k] of [
        ['第一版：effect 讀自己剛寫的牌組', fixed, "deckSeq++; pull = null; decks = u ? readMemberDecksLocal(u) : []; deckId = u ? readPick(u, 'my') : ''; if (u && !decks) void pullDecks();", 'idle'],
        ['沒有 untrack', fixed, "deckSeq++; pull = null; pulling = false; decks = u ? readMemberDecksLocal(u) : []; deckId = u ? readPick(u, 'my') : ''; void status.tiers;", 'idle2'],
        ['進頁就讀整批', fixed, fixed + ' if (u && !untrack(() => decks)) void untrack(pullDecks);', 'cloudOnce'],
        ['不帶牌組', 'deck: $state.snapshot(d) as Deck', 'deck: { ...d, entries: [] } as Deck', 'enter'],
        ['自動重讀沒有上限', ' || autoN >= 3) return;', ') return;', 'reopen'],
        ['關著也讀預組', '{#if usable}<PresetCatalog', '{#if true}<PresetCatalog', 'closed'],
      ]) { assert.equal(PANEL.split(a).length - 1, 1, '突變錨點不唯一：' + name); const c = await bundlePanel(ROOT, (s) => s.replace(a, () => b)); try { await G[k](c); alive.push(name); } catch { /* 預期翻紅 */ } }
      assert.deepEqual(alive, []);
    });
  }
  await browser.close();
}

console.log('F 突變');
if (toJs) await t('F1 每個突變都要翻紅', async () => {
  const alive = [];
  for (const [name, a, b, f] of [
    ['換頁後離開還會退配對', '    if (s.entered) return;\n    const was', '    const was', A.enter], ['換頁後繼續輪詢', "gen++; clear(); s.entered = true; emit(); d.onEnter(v, flow); return; }", 's.entered = true; emit(); d.onEnter(v); schedule(g); return; }', A.enter],
    ['取消後不退佇列', '    if (was) d.leave(keepalive, f, auto);\n', '', A.stop], ['晚到的排隊成功不退', 'if (r.ok) d.leave(false, f, true); return; }', 'return; }', A.stop] /* ⭐v6.752「舊世代的輪詢照收」改由席位（poll-slot）與世代兩層擋，突變移到 test-v6752-match-flow */,
    ['亂序照收', '    if (n < applied) { emit(); if (timer === null) schedule(g); return; }\n', '', A.stale], ['輪詢失敗不重試', 'emit(); schedule(g); return; }   // 網路', 'emit(); return; }   // 網路', A.fail], ['每次輪詢都提示', "if (v.state === 'found' && prev !== 'found') d", "if (v.state === 'found') d", A.flow], ['銷毀後還能排', 'if (disposed || s.busy', 'if (s.busy', A.dispose], ['別的分頁開好房還接', "readonly CasualMatchState[] = ['host', 'wait-host', 'join'];", "readonly CasualMatchState[] = ['host', 'wait-host', 'hosting', 'join'];", A.dispose], ['連按重複排', 'if (disposed || s.busy || active() || s.entered) return;', 'if (s.entered) return;', A.dup],
    ['交接不認帳號', 'h.uid !== uid || ', '', B.hand], ['交接不看時間', ' || now - h.at > RANKED_HANDOFF_MAX_MS', '', B.hand], ['交接可重複用', 'st?.removeItem(RANKED_HANDOFF_KEY); } catch', '} catch', B.hand], ['進行中的暫存也能當回放', "&& /^r_\\d+_/.test(v) ? v", '? v', B.replay],
  ]) { assert.equal(CLIENT.split(a).length - 1, 1, '突變錨點不唯一：' + name); const M = await mod(CLIENT.replace(a, () => b)); try { await Promise.race([f(M), new Promise((_, no) => setTimeout(() => no(new Error('卡住')), 500))]); alive.push(name); } catch { /* 預期翻紅 */ } }
  const x = "gameId: typeof m.gameId === 'string' && m.gameId ? m.gameId : null,"; assert.equal(SRC.split(x).length - 1, 1); const b = await hist(SRC.replace(x, () => '')); if (b.rows[0].gameId === 'game-1') alive.push('伺服器不回對局 id');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.747：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
