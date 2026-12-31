#!/usr/bin/env node
// v6.757 守衛（伺服器 v2.28）：回放勝敗跟著真正的結果、牌組戰績分三種、iOS 鍵盤收起後底部選單卡在中間。
//   R 回放重存　S 用計分結果更正　D 牌組戰績　V iOS 可視範圍　Y HEAD-FAIL　Z 突變
// Rule 40：先還原 v6.782 的復盤與投降接線，原版守衛逐字驗證，現行流程由 v6782 實跑。
import { revertV6782IfPresent } from './lib/revert-v6782-replay-choice.mjs';
import './lib/v6773-server-globals.mjs';   // v6.773 補丁最上層的共用函式
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build, transform } from 'esbuild';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'c25d8bcb8e33bfe696032fa80221680821ed3da0';   // v6.756
const norm = (s) => s.replace(/\r\n/g, '\n');
const FILES = { srv: 'oracle-admin/server_admin_patch.js', page: 'src/routes/game/+page.svelte', store: 'src/lib/game/replay-store.ts', stats: 'src/lib/decks/deck-stats.ts',
  decks: 'src/routes/decks/+page.svelte', ranked: 'src/routes/ranked/+page.svelte', vp: 'src/lib/ios-viewport-fix.ts', layout: 'src/routes/+layout.svelte' };
const CUR = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, revertV6782IfPresent(p, readFileSync(join(ROOT, p), 'utf8'))]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const mod = async (contents, dir) => { assert.ok(contents, '沒有這個檔'); const o = await build({ stdin: { contents, loader: 'ts', resolveDir: join(ROOT, dir) }, bundle: true, write: false, format: 'esm', define: { 'import.meta.env': '{"VITE_ORACLE_API_URL":"https://x"}' } }); return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].contents).toString('base64') + '#' + Math.random()); };
const braces = (s, i) => { let d = 0, k = s.indexOf('{', i); for (; k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) break; } return s.slice(i, k + 1); };

const T = {};
T.replay = async ({ page }) => {   // 對戰頁真的那一支：同一局的結果變了要重存
  const a = page.indexOf('  function onReplayGameState(g: any) {'); assert.ok(a > 0);
  const code = (await transform(braces(page, a), { loader: 'ts' })).code, saved = [];
  const h = new Function('saved', `let _replayRec = null, _replayFinalizedId = '', _replayLastHalf = '', lastSavedReplay = null, lastReplayStored = false, replaySaveState = 'none', _replayDecks = {};
    const mode = 'online', myPlayerIndex = 1, aiPlayerIndex = null, VERSION = 'x';
    const createReplayRecorder = (gameId) => ({ gameId, steps: [] }), recordStep = (r, g) => g.phase === 'playing' && !!r.steps.push(g), loadInProgress = async () => null, saveInProgress = () => {}, stepsForStorage = () => null;
    const rkGame = false, replayRevealsOpponent = () => true, replayMyDeckName = () => null, replayFetchOppArchetype = () => {}, gameClockNow = () => 1;
    const finalizeReplay = (o) => ({ w: o.finalState.winner ?? null, seat: o.seat }), saveReplay = async (d) => { saved.push(d.w); return 'id'; };
    ${code}; return { f: onReplayGameState, last: () => lastSavedReplay };`)(saved);
  const p = { id: 'g', phase: 'playing', turn: 1 }, over = (winner) => ({ id: 'g', phase: 'game-over', turn: 1, winner });
  h.f(p); h.f(over(0)); h.f(over(0)); assert.deepEqual(saved, [0], '同一個結果只存一次');
  h.f(over(1)); assert.deepEqual(saved, [0, 1], '伺服器更正勝負 ⇒ 重存'); h.f(p); assert.equal(h.last(), null, '對局又繼續 ⇒ 舊的結算作廢'); h.f(over(1)); assert.deepEqual(saved, [0, 1, 1]); h.f(over(undefined)); assert.deepEqual(saved, [0, 1, 1, null], '改判平手也要重存');
};
const idb = (rows, mode) => ({ open() { const db = { objectStoreNames: { contains: () => true }, close() {}, transaction() {
  const snap = new Map(rows), q = []; const tr = { abort() { rows.clear(); for (const [k, v] of snap) rows.set(k, v); tr.onabort?.(); } };
  const rq = (f) => { const r = {}; q.push(() => { r.result = f(); r.onsuccess?.(); }); return r; };
  tr.objectStore = () => ({ getAll: () => rq(() => [...rows.values()]), get: (k) => rq(() => rows.get(k)), put: (v) => rq(() => { rows.puts = (rows.puts ?? 0) + 1; rows.set(v.id, v); }), delete: (k) => rq(() => rows.delete(k)) });
  setTimeout(() => { while (q.length) q.shift()(); if (mode === 'abort') tr.abort(); else tr.oncomplete?.(); }, 0); return tr; } };
  const r = { result: db }; setTimeout(() => r.onsuccess(), 0); return r; } });
T.correct = async ({ store }) => {
  const M = await mod(store, 'src/lib/game'); assert.equal(typeof M.correctReplayResults, 'function');
  const file = { format: 'ptcg-tw-sim-replay', v: 1, meta: { gameId: 'g1', savedAt: 1, kind: 'online', viewerSeat: 1, p1name: '甲', p2name: '乙', result: 'loss', winnerName: '甲' }, snapshots: [{ turn: 1, activePlayerIndex: 0, logLen: 0, state: { phase: 'playing', players: [{}, {}] } }], finalLog: [] };
  const mk = () => new Map([['r_1_g1', { id: 'r_1_g1', savedAt: 1, gz: new Uint8Array(gzipSync(JSON.stringify(file))), meta: { ...file.meta } }], ['r_2_g2', { id: 'r_2_g2', savedAt: 2, gz: new Uint8Array(1), meta: { gameId: 'g2', viewerSeat: 0, p1name: '甲', p2name: '乙', result: 'win', winnerName: '甲' } }], ['w', { id: 'w', savedAt: 3, gz: new Uint8Array(1), meta: { gameId: 'g3', viewerSeat: null, winnerName: '甲' } }]]);
  const run = async (rows, truth, mode) => { globalThis.indexedDB = idb(rows, mode); try { return await M.correctReplayResults(truth); } finally { /* 下面還要讀 */ } };
  let rows = mk(); assert.equal(await run(rows, [{ gameId: 'g1', won: true }, { gameId: 'g2', won: true }, { gameId: 'g3', won: false }, { gameId: null, won: true }, { gameId: 'g2', won: null }]), 1);
  assert.deepEqual([rows.get('r_1_g1').meta.result, rows.get('r_1_g1').meta.winnerName, rows.puts], ['win', '乙', 1], '只改錯的那一份'); assert.equal(rows.get('w').meta.result, undefined, '觀戰者的不標');
  const d = await M.loadReplay('r_1_g1'); assert.deepEqual([d.meta.result, d.meta.winnerName], ['win', '乙'], '下載的檔也一致');
  assert.equal(await run(rows, [{ gameId: 'g1', won: false }]), 1); assert.deepEqual([rows.get('r_1_g1').meta.result, rows.get('r_1_g1').meta.winnerName], ['loss', '甲']);
  rows = mk(); assert.equal(await run(rows, [{ gameId: 'g1', won: true, oppNick: '乙' }]), 0, '對手的帳號在同一台裝置存的 ⇒ 不改'); assert.equal(rows.get('r_1_g1').meta.result, 'loss'); assert.equal(await run(rows, [{ gameId: 'g1', won: true, oppNick: '甲' }]), 1);
  rows = new Map(); globalThis.indexedDB = idb(rows); const d2 = (result, savedAt) => ({ ...file, meta: { ...file.meta, result, savedAt } });
  await Promise.all([M.saveReplay(d2('loss', 1)), M.saveReplay(d2('win', 2))]); assert.deepEqual([...rows.values()].map((r) => r.meta.result), ['win'], '同一局先後存兩次 ⇒ 只留後面那份');
  rows = new Map(); globalThis.indexedDB = idb(rows); const [, n] = await Promise.all([M.saveReplay(d2('loss', 1)), M.correctReplayResults([{ gameId: 'g1', won: true }])]); assert.equal(n, 1, '更正比存檔早到 ⇒ 等存完再改');
  rows = mk(); assert.equal(await run(rows, [{ gameId: 'g1', won: true }], 'abort'), 0); assert.equal(rows.get('r_1_g1').meta.result, 'loss'); delete globalThis.indexedDB;
};
T.wire = async ({ page, ranked }) => {
  assert.ok(page.includes('void correctReplayResults([{ gameId: r.result.gameId, won: r.result.won }]);') && page.includes('applyReplayResult(lastSavedReplay.meta, r.result.won)')); assert.ok(page.includes('let lastSavedReplay = $state.raw<'), '一般 $state 會包一層 ⇒ 永遠停在「正在存」');
  const a = page.indexOf("    const g = game as any;\n    // ⭐v6.757 回報過的同一局"); assert.ok(a > 0); const body = page.slice(a, page.indexOf('    const code = rkRoomCode;', a)), js = (await transform('function f() {' + body + '\nn++; rkResultGameId = String(g.id); }', { loader: 'ts' })).code;
  const x = new Function(`let game = null, rkRoomCode = 'R', roomCode = 'R', rkReportedFor = '', rkResultGameId = '', rkResultText = '', n = 0; ${js}; return (g) => { game = g; f(); return n; };`)(), o = { id: 'g', phase: 'game-over' };
  assert.deepEqual([o, o, { id: 'g', phase: 'playing' }, o, { id: 'h', phase: 'playing' }, { id: 'h', phase: 'game-over' }].map(x), [1, 1, 1, 2, 2, 2], '同一局繼續打完再回報；換局不回報'); const i = ranked.indexOf("await correctReplayResults(hist.filter((h) => h.state === 'scored'))"); assert.ok(i > 0 && ranked.indexOf('listReplays().catch', i) > i, '先更正再讀清單'); };
T.server = async ({ srv }) => {   // 真的端點：一趟掃描、三種分開
  const a = srv.indexOf("    app.get('/api/deck-stats', async"), code = braces(srv, a) + ')'; let h, finds = 0, proj = null;
  const cc = (n) => ({ [n]: 4 }), rec = (winner, ranked, opp = 'x', mine = 'p1') => { const me = { deckId: 'D', cardCounts: cc('m') }, op = { deckId: 'O', cardCounts: cc(opp) }; return { winner, ...(ranked === undefined ? {} : { ranked }), ...(mine === 'p1' ? { p1: me, p2: op } : { p1: op, p2: me }) }; };
  const docs = [rec(0), rec(1), rec(0, false), rec(0, true), rec(0, true, 'y'), rec(0, true, 'y', 'p2'), rec(null, true)];
  const col = { find: (_q, o) => { finds++; proj = o.projection; return { sort: () => ({ async *[Symbol.asyncIterator]() { for (const d of structuredClone(docs)) { if (!proj.ranked) delete d.ranked; yield d; } } }) }; } };
  new Function('app', 'db', 'dsRateLimitCheck', 'sanitizeDeckId', 'deckStatsIndexReady', '_deckStatsCache', 'DECK_STATS_TTL', 'getCardNameMap', 'getEnabledRulesCached', 'buildCasualCleanFilter', 'archetypeNameOf', 'DECK_STATS_SCAN_CAP', 'adminScanYield', 'casualSideResult', 'deckStatsTarchIndexReady', 'DECK_STATS_TARCH_CAP', code)(
    { get: (_p, f) => { h = f; } }, { collection: () => col }, () => true, (x) => x, async () => true, new Map(), 1, async () => new Map(), async () => [], () => ({}), (e) => '原型' + e[0].cardId, 5000, () => null, (w, p1) => (w !== 0 && w !== 1 ? 'draw' : (w === 0) === p1 ? 'win' : 'loss'), async () => false, 300);
  let b; await h({ headers: {}, query: { deckId: 'D' } }, { status() { return this; }, json(x) { b = x; } });
  assert.deepEqual([b.casual.games, b.casual.wins, b.casual.losses], [3, 2, 1], JSON.stringify(b)); assert.ok(b.ranked); assert.deepEqual([b.ranked.games, b.ranked.wins, b.ranked.losses, b.ranked.draws], [4, 2, 1, 1]); assert.equal(b.ranked.winRate, 2 / 3);
  assert.deepEqual(b.vsArchetype.map((r) => [r.name, r.games]), [['原型x', 3]]); assert.deepEqual(b.ranked.vsArchetype.map((r) => [r.name, r.games, r.wins]), [['原型x', 2, 1], ['原型y', 2, 1]]); assert.equal(finds, 1, '不可以多查一次'); assert.equal(b.scanned, 7);
};
T.client = async ({ stats, decks }) => {
  const M = await mod(stats, 'src/lib/decks'), get = async (body) => { M.__resetDeckStatsForTest(); return (await M.fetchDeckStats('D', async () => ({ status: 200, json: async () => body }))).data; };
  assert.equal((await get({ deckStatsApi: 1 })).ranked, null, '舊伺服器 ⇒ 不顯示這一格'); assert.deepEqual((await get({ deckStatsApi: 1, ranked: { games: 2, wins: 2, winRate: 1, vsArchetype: [{ name: 'A', games: 2, wins: 2, winRate: 1 }] } })).ranked, { games: 2, wins: 2, losses: 0, draws: 0, winRate: 1, vsArchetype: [{ name: 'A', games: 2, wins: 2, losses: 0, draws: 0, winRate: 1 }] });
  const i = decks.indexOf('休閒對戰（線上）</div>'), j = decks.indexOf('<div class="ds-card-h">積分賽</div>'), k = decks.indexOf('<div class="ds-card-h">錦標賽</div>'); assert.ok(i > 0 && j > i && k > j); assert.ok(decks.slice(i, j).includes('{#if statsData.ranked}')); assert.ok(decks.includes('對各牌組原型的勝率（積分賽）'));
};
/** 假的 iPhone：捲動（或版面重算）之後才還原可視範圍。 */
function phone({ cure = 'scroll', ua = 'iPhone', standalone = true, battle = false } = {}) {
  let now = 0, id = 0; const q = [], L = {}, on = (o) => (e, f) => { (L[o + e] ??= []).push(f); }, off = (o) => (e, f) => { L[o + e] = (L[o + e] ?? []).filter((x) => x !== f); };
  const vv = { offsetTop: 0, height: 850, scale: 1, addEventListener: on('v'), removeEventListener: off('v') }, st = { scrolls: 0, reflow: 0, blurred: 0, disp: '' };
  const body = { style: { get display() { return st.disp; }, set display(x) { st.disp = x; } }, get offsetHeight() { st.reflow++; if (cure === 'reflow') heal(); return 0; } };
  const cls = new Set(), mos = new Set(), w = { MutationObserver: class { constructor(f) { this.f = f; } observe() { mos.add(this.f); } disconnect() { mos.delete(this.f); } }, visualViewport: vv, innerHeight: 850, innerWidth: 393, scrollX: 0, scrollY: 200, navigator: { userAgent: ua, maxTouchPoints: 5, standalone }, addEventListener: on('w'), removeEventListener: off('w'),
    document: { activeElement: null, visibilityState: 'visible', body, documentElement: { hasAttribute: () => battle, classList: { contains: (c) => cls.has(c) } }, addEventListener: on('d'), removeEventListener: off('d') },
    setTimeout: (f, m) => { q.push({ f, at: now + m, id: ++id }); return id; }, clearTimeout: (i) => { const k = q.findIndex((x) => x.id === i); if (k >= 0) q.splice(k, 1); }, requestAnimationFrame: (f) => w.setTimeout(f, 16),
    scrollTo: (_x, y) => { if (!cls.size && y !== w.scrollY) { w.scrollY = y; st.scrolls++; if (cure === 'scroll') heal(); fire('wscroll'); } } };
  function heal() { if (!w.document.activeElement) { vv.offsetTop = 0; vv.height = 850; w.innerHeight = 850; } }
  const fire = (k) => { for (const f of [...(L[k] ?? [])]) f(); };
  const run = (ms) => { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at); if (!q.length || q[0].at > end) break; const x = q.shift(); now = x.at; x.f(); } now = end; };
  const input = { tagName: 'INPUT', type: 'text', blur() { st.blurred++; w.document.activeElement = null; fire('dfocusout'); } };
  const lock = (on) => { on ? cls.add('page-scroll-locked') : cls.clear(); for (const f of [...mos]) f(); };
  return { lock, mos, w, vv, st, fire, run, input, left: () => q.length, L };
}
T.viewport = async ({ vp, layout }) => {
  const M = await mod(vp, 'src/lib'); const type = (p) => { p.w.document.activeElement = p.input; p.vv.height = 516; p.vv.offsetTop = 0; p.fire('vresize'); p.run(1000); };
  let p = phone(); M.startIosViewportFix(p.w); p.run(5000); p.fire('wscroll'); p.run(5000); assert.equal(p.st.scrolls, 0, '正常時什麼都不做'); assert.equal(p.left(), 0, '沒有固定的計時器');
  type(p); assert.equal(p.st.scrolls, 0, '打字中不動'); p.input.blur(); p.vv.offsetTop = 0; p.run(3000); assert.equal(p.vv.height, 850, '鍵盤收起後還原'); assert.equal(p.w.scrollY, 200, '捲動位置不變'); assert.equal(p.st.reflow, 0);
  p = phone(); M.startIosViewportFix(p.w); p.vv.offsetTop = 334; p.fire('vscroll'); p.run(3000); assert.equal(p.vv.offsetTop, 0, '偏移');
  p = phone({ cure: 'reflow' }); M.startIosViewportFix(p.w); p.w.innerHeight = p.vv.height = 516; p.fire('dfocusout'); p.run(4000); assert.equal(p.w.innerHeight, 850, '整個視窗變矮（主畫面模式）⇒ 重算版面'); assert.equal(p.st.disp, ''); assert.equal(p.w.scrollY, 200);
  p = phone({ cure: 'none' }); M.startIosViewportFix(p.w); p.vv.offsetTop = 334; p.fire('vscroll'); p.run(60000); assert.ok(p.st.scrolls <= M.MAX_TRIES * 2 && p.left() === 0, '修不好也會停：' + p.st.scrolls);
  p = phone({ cure: 'none', battle: true }); M.startIosViewportFix(p.w); p.vv.offsetTop = 334; p.fire('vscroll'); p.run(9000); assert.equal(p.st.reflow, 0, '牌桌不重算版面');
  p = phone(); M.startIosViewportFix(p.w); p.lock(true); p.vv.offsetTop = 334; for (let i = 0; i < 8; i++) { p.fire('vscroll'); p.run(2000); } assert.equal(p.st.reflow, 0); p.lock(false); p.run(3000); assert.equal(p.vv.offsetTop, 0, '彈窗關掉之後才處理'); assert.equal(p.mos.size, 0);
  p = phone({ standalone: false }); M.startIosViewportFix(p.w); p.w.innerHeight = p.vv.height = 700; p.fire('vresize'); p.run(3000); assert.equal(p.st.scrolls, 0, '一般瀏覽器的網址列不算');
  p = phone(); M.startIosViewportFix(p.w); p.vv.scale = 2; p.vv.height = 425; p.vv.offsetTop = 90; p.fire('vresize'); p.run(3000); assert.equal(p.st.scrolls, 0, '放大時不動');
  p = phone({ ua: 'Android' }); M.startIosViewportFix(p.w); assert.deepEqual(Object.keys(p.L), [], '不是 iOS ⇒ 不掛任何監聽');
  p = phone(); const c = M.startIosViewportFix(p.w); c.blurForNavigation(); assert.equal(p.st.blurred, 0); p.w.document.activeElement = p.input; c.blurForNavigation(); assert.equal(p.st.blurred, 1); c.stop(); assert.equal(p.left(), 0); assert.ok(Object.values(p.L).every((x) => !x.length));
  assert.ok(layout.includes('vpFix = startIosViewportFix(window)') && layout.includes('vpFix?.blurForNavigation()') && layout.includes('afterNavigate(() => vpFix?.check())'));
};
for (const [k, n] of Object.entries({ replay: 'R 回放：結果變了、對局又繼續 ⇒ 重存', correct: 'S1 用計分結果更正已存的回放', wire: 'S2 結算與積分賽頁都會更正', server: 'D1 伺服器：休閒、積分、錦標賽分開，不多查', client: 'D2 牌組頁三格；舊伺服器照舊', viewport: 'V 鍵盤收起後底部選單回到底部' })) await t(n, () => T[k](CUR));
await t('Y1 HEAD-FAIL：v6.756 每一項都要失敗', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6757 Y1', '由 Z1 突變涵蓋'); return; }
  const O = Object.fromEntries(Object.entries(FILES).map(([k, p]) => { const r = readBaseBlob(ROOT, BASE, p); return [k, r.ok ? norm(r.out) : '']; })), ok = [];
  for (const [k, f] of Object.entries(T)) { try { await f(O); ok.push(k); } catch { /* 預期 */ } } delete globalThis.indexedDB; assert.deepEqual(ok, []);
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (k, a, b, f) => { assert.equal(CUR[k].split(a).length - 1, 1, '突變錨點數量不對：' + a); try { await f({ ...CUR, [k]: CUR[k].replace(a, () => b) }); alive.push(a); } catch { /* 預期 */ } };
  await mut('page', ' || (rec.endKey !== undefined && rec.endKey !== _end)', '', T.replay); await mut('page', "if (g.phase === 'playing' && _replayFinalizedId === g.id) {", 'if (false) {', T.replay);
  await mut('store', 'won === (m.viewerSeat === 0) ? m.p1name : m.p2name', 'won ? m.p1name : m.p2name', T.correct); await mut('store', ' || m.result === result) return false;', ') return false;', T.correct); await mut('store', '_tail = p.catch(() => {});', '', T.correct); await mut('store', 'own === t.oppNick && opp !== t.oppNick', 'false', T.correct); await mut('srv', "winner: 1, ranked: 1 } })", 'winner: 1 } })', T.server); await mut('page', " && rkResultGameId === String(g.id ?? '')) {", ') {', T.wire); await mut('vp', 'if (locked()) { waitUnlock(); return; }', '', T.viewport); await mut('store', 'return ok ? n : 0;', 'return n;', T.correct); await mut('store', "if (row.meta?.result) {", 'if (false) {', T.correct);
  await mut('srv', 'const overall = m.ranked === true ? rankedT : casualT', 'const overall = casualT', T.server); await mut('srv', 'byArch = m.ranked === true ? rankedArch : casualArch', 'byArch = casualArch', T.server); await mut('stats', '    } : null,\n', '    } : ({ games: 0 } as never),\n', T.client);
  await mut('vp', "if (typing || Math.abs(v.scale - 1) > 0.01) return false;", 'if (typing) return false;', T.viewport); await mut('vp', 'if (typing || Math', 'if (Math', T.viewport); await mut('vp', 'if (tries >= MAX_TRIES) return;', '', async (S) => { const M = await mod(S.vp, 'src/lib'), p = phone({ cure: 'none' }); M.startIosViewportFix(p.w); p.vv.offsetTop = 334; p.fire('vscroll'); p.run(60000); assert.ok(p.st.scrolls <= 8); });
  await mut('vp', ' || (fullHeight > 0 && fullHeight - innerHeight > STUCK_MIN_PX)', '', T.viewport); await mut('vp', "&& !d.documentElement.hasAttribute('data-battle-view')", '', T.viewport); await mut('vp', 'v.offsetTop > 1 || ', '', T.viewport); delete globalThis.indexedDB; assert.deepEqual(alive, []);
});
console.log(`\n=== v6.757：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
