#!/usr/bin/env node
// v6.764 守衛：積分賽打到一半回得去（server v2.32）。站長 2026-12-25：「積分賽戰鬥到一半，沒辦法像錦標賽或是一般對戰那樣回到戰局中??」「如果正在對戰中 應該是直接顯示 回到對戰的按鈕才對」。
//   S 狀態端點帶回未結束的房號（沒有進行中的對局 ⇒ 不多讀資料庫）　P 對戰頁：重新整理自動接回、其他路徑補認房號（抽出實跑）
//   B 積分賽頁的按鈕（真瀏覽器）　V 頁面放在背景再回來會重讀狀態　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { load, ME } from './lib/ranked-player-harness-v6743.mjs';
import { base, ROOM, PAIRING } from './lib/ranked-harness-v6698.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '63101227a6b5f1430ad2de9e90afe4fbfd733737';   // v6.763
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const F = { srv: 'oracle-admin/server_admin_patch.js', page: 'src/routes/game/+page.svelte', panel: 'src/lib/ranked/RankedMatchPanel.svelte', rank: 'src/routes/ranked/+page.svelte' };
const SRC = Object.fromEntries(Object.entries(F).map(([k, p]) => [k, rd(p)]));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const NOW = Date.now(), ts = (code) => transformSync(code, { loader: 'ts' }).code;
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, '抽不到 ' + a); return s.slice(i, j); };

const C = {
  // ── S 伺服器 ──
  async hit(src) {
    const seed = (room, st = {}, pair = {}) => base({ rankedPairings: [PAIRING({ createdAt: NOW - 300000, ...pair })], rooms: room ? [ROOM({ status: 'playing', updatedAt: NOW, ...room }, { phase: 'playing', winner: null, ...st })] : [] });
    const ask = async (s, u = ME, query = {}) => { const L = load(src, s); const r = await L.call(u, 'GET', '/api/ranked/status', { query }); assert.equal(r.code, 200); return { v: r.body.unfinished, L }; };
    assert.equal((await ask(seed({}))).v, 'RK12');
    assert.equal((await ask(seed({}), { uid: 'u2', email: 'p2@x.com' })).v, 'RK12', '兩邊都看得到');
    assert.equal((await ask(seed({}, { phase: 'setup' }, { gameId: null }))).v, 'RK12', '開局準備中也回得去');
    assert.equal((await ask(seed({}), { uid: 'u3', email: 'p3@x.com' })).v, undefined, '別人看不到');
    assert.equal((await ask(seed({}), ME, { frame: '1' })).v, undefined, '名片編輯器不用 ⇒ 不查');
    for (const [why, s] of [['已經結束', seed({ status: 'ended' })], ['還沒開打', seed({ status: 'lobby' })], ['房間不見了', seed(null)], ['同房號、另一間房', seed({ createdAt: 999 })],
      ['座位上不是他', seed({ seats: [{ uid: 'x1', email: 'z@x.com' }, { uid: 'x2', email: 'p2@x.com' }] })], ['已經離座', seed({ seats: [{ uid: null, email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }] })],
      ['30 分鐘沒動靜', seed({ updatedAt: NOW - 31 * 60000 })], ['準備階段 10 分鐘沒動靜', seed({ updatedAt: NOW - 11 * 60000 }, {}, { gameId: null })], ['配對已結束', seed({}, {}, { status: 'done', doneAt: NOW - 1000 })]]) assert.equal((await ask(s)).v, undefined, why);
  },
  /** 沒有進行中的對局 ⇒ 一次房間都不讀；有 ⇒ 只用主鍵讀一次；房間讀失敗 ⇒ 狀態頁照常。 */
  async cost(src) {
    const rooms = (L) => L.calls.filter((c) => c.startsWith('rooms'));
    const L = load(src, base({ rankedPairings: [PAIRING({ createdAt: NOW - 300000 })], rooms: [ROOM({ status: 'playing', updatedAt: NOW })] }));
    const other = { uid: 'u9', email: 'p9@x.com' };
    await L.call(other, 'GET', '/api/ranked/status'); let n = L.calls.length; await L.call(other, 'GET', '/api/ranked/status'); const idle = L.calls.slice(n);
    assert.deepEqual(rooms(L), []); assert.ok(!idle.some((c) => c.startsWith('rankedPairings')), '名單載入過就不再查配對：' + idle.join('｜'));
    n = L.calls.length; assert.equal((await L.call(ME, 'GET', '/api/ranked/status')).body.unfinished, 'RK12'); assert.equal(rooms(L).length, 1); assert.ok(!L.calls.slice(n).some((c) => c.startsWith('rankedPairings')));
    const B = load(src, base({ rankedPairings: [PAIRING({ createdAt: NOW - 300000 })], rooms: [ROOM({ status: 'playing', updatedAt: NOW })] }), { wrapDb: (db) => ({ ...db, collection: (c) => (c === 'rooms' ? { findOne: async () => { throw new Error('斷線'); } } : db.collection(c)) }) });
    const r = await B.call(ME, 'GET', '/api/ranked/status'); assert.deepEqual([r.code, r.body.visible, r.body.unfinished], [200, true, undefined]);
  },
  // ── P 對戰頁 ──
  /** 對戰中重新整理：這個分頁記得正在打哪一場 ⇒ 自動接回。 */
  async auto(page) {
    const js = ts(cut(page, '  const RK_LIVE_KEY = ', '  // <<< v6751-ranked-return'));
    const run = async ({ live = 'AB12', search = '', ok = true, ver = false, anon = false, tourn = false, wait = false, replay = null, timeout = false, net = 0, leave = null }) => {   // net：前幾次斷線；leave：等待期間玩家去做別的
      const log = [], store = live ? { 'ptcg-ranked-live': live } : {}, timers = [];
      const X = { isTournament: tourn, rkHandoffWait: wait, mode: null, roomCode: '', rkRoomCode: '', onlineError: '', oldRoomGone: false, myName: '甲', casualVerModalKey: '', rkResultText: '', rkResultGameId: '', game: null, cmKind: 'casual', cmShowRoomOverlay: () => log.push('overlay'), dpReplayIdOfSearch: () => null, rankedReplayIdOf: () => replay };
      const f = new Function('X', 'log', 'o', '$state', 'RANKED_ROOM_RE', 'location', 'history', 'sessionStorage', 'setTimeout', 'clearTimeout', 'saveRankedNotice', 'goto', 'base',
        `with (X) { const handleReturnToOldRoom = async (r, still) => { oldRoomGone = false; log.push('back:' + r.roomId + ':' + r.via + ':' + rkReturning); if (o.leave) o.leave(X); if (o.net-- > 0) { onlineError = '網路連線失敗，請再試一次'; return; } if (!still()) return; if (o.ok && !o.ver) roomCode = r.roomId; else if (o.ver) casualVerModalKey = 'k'; else { onlineError = '這間房已經結束或關閉了'; oldRoomGone = true; } };\n${js}\n return { go: rkReturnToUnfinished, set: rkSetLive, peek: () => ({ cover: rkReturning }) }; }`);
      const api = f(X, log, { ok, ver, net, leave }, (v) => v, /^[A-Z0-9]{4,12}$/, { search, href: 'http://l/game' + search }, { state: null, replaceState: () => {} }, { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }, (g, ms) => { if (ms < 5000) { log.push('wait' + ms); setTimeout(g, 0); } else timers.push(g); return 1; }, () => { timers.length = 0; }, (s) => log.push('notice' + (s.includes('開始配對') ? '' : ':' + s)), async () => log.push('goto'), '');
      const first = { mode: X.mode, cover: api.peek().cover };
      if (timeout) timers.forEach((g) => g()); else await api.go(anon);
      const mid = X.mode; await api.go(false); return { log, X, store, first, mid, cover: api.peek().cover, api };
    };
    let r = await run({}); assert.deepEqual([r.first, r.log, r.X.rkRoomCode, r.X.mode, r.cover], [{ mode: 'online', cover: true }, ['back:AB12:email:true', 'overlay'], 'AB12', 'online', false], '一打開就蓋住大廳，認回座位後進房');
    r = await run({ ok: false }); assert.deepEqual([r.log, r.X.mode, r.X.onlineError, r.X.rkRoomCode, r.store], [['back:AB12:email:true'], null, '', '', {}], '其實已經結束 ⇒ 安靜地回到原本的畫面，之後不再試');
    assert.equal((await run({ ok: false, search: '?mode=online' })).X.mode, 'online');
    r = await run({ net: 1 }); assert.deepEqual([r.log, r.X.rkRoomCode], [['back:AB12:email:true', 'wait1500', 'back:AB12:email:true', 'overlay'], 'AB12'], '斷線一下 ⇒ 再試就接回');
    r = await run({ net: 9 }); assert.deepEqual([r.log.filter((x) => x.startsWith('back')).length, r.log.slice(-2), r.store['ptcg-ranked-live'], r.cover], [3, ['notice:回不到那一場對戰：網路連線失敗，請再試一次。', 'goto'], 'AB12', false], '一直斷線 ⇒ 到積分賽頁說明（那裡有按鈕），房號還記著');
    for (const leave of [(X) => { X.mode = 'local'; X.game = { id: 'ai' }; }, (X) => { X.game = { id: 'x' }; }]) for (const o of [{}, { ok: false }, { net: 9 }]) { r = await run({ ...o, leave }); assert.deepEqual([r.log, r.X.roomCode, r.X.game != null, r.store['ptcg-ranked-live'], r.X.onlineError], [['back:AB12:email:true'], '', true, 'AB12', ''], '等待期間已經去打別的 ⇒ 不拉回來、不動畫面'); }
    r = await run({ ver: true }); assert.deepEqual([r.cover, r.store['ptcg-ranked-live'], r.X.rkRoomCode], [false, 'AB12', 'AB12'], '版本提示開著 ⇒ 不蓋住提示；更新重載後還會再接回');
    r = await run({ anon: true }); assert.deepEqual([r.log, r.mid, r.cover], [[], null, false], '沒登入 ⇒ 放棄，之後登入也不會突然被拉走');
    r = await run({ timeout: true }); assert.deepEqual([r.log, r.mid, r.cover], [[], null, false], '登入狀態一直沒來 ⇒ 不會一直蓋著');
    for (const o of [{ live: '' }, { live: '<x' }, { tourn: true }, { wait: true }, { search: '?spectate=AB12' }, { search: '?treplay=x' }, { search: '?card=x' }, { replay: 'r_1_a' }]) { const x = await run(o); assert.deepEqual([x.log, x.first], [[], { mode: null, cover: false }], JSON.stringify(o)); }
    r = await run({ live: '', search: '?rkback=cd34', ok: false }); assert.deepEqual(r.log, ['back:CD34:email:true', 'notice', 'goto'], '積分賽頁的按鈕：進不去 ⇒ 回積分賽頁說明（照舊）');
    r.api.set('ZZ99'); assert.equal(r.store['ptcg-ranked-live'], 'ZZ99'); r.api.set(''); assert.deepEqual(r.store, {});
  },
  /** 真的頁面函式：認回座位時「確定回不去」與「斷線、忙碌」要分得出來；等待期間去做別的 ⇒ 不進房。 */
  async reclaim(page) {
    const CR = {}; new Function('X', 'exports', 'auth', ts(rd('src/lib/game/casual-reclaim.ts').replace(/^import [^\n]+\n/gm, '').replace(/return \(\(\(import\.meta[^\n]+/, "return 'http://s';").replace(/^export (async function|function)/gm, '$1')) + '\nexports.r = reclaimCasualSeat;')({}, CR, { currentUser: { isAnonymous: false, email: 'a', getIdToken: async () => 't' } });
    const res = (status, code) => async () => ({ ok: status === 200, status, json: async () => (status === 200 ? { ok: true, seatIdx: 0 } : { error: '原因', code }) });
    for (const [f, gone] of [[res(409, 'casual-room-closed'), true], [res(404, 'casual-room-not-found'), true], [res(403, 'casual-not-your-room'), true], [res(409, 'casual-busy'), false], [res(500, 'casual-error'), false], [res(401, 'casual-auth-required'), false], [async () => ({ ok: false, status: 502, json: async () => { throw 0; } }), false], [async () => { throw new Error('斷線'); }, false]]) {
      const body = ts(cut(page, '  let oldRoomGone = false;', '  /** 開新房間時')); const log = [];
      const go = new Function('reclaimCasualSeat', 'handleJoinRoom', `let onlineLoading = false, onlineError = '', myUid = 'U', myName = '甲', joinInput = '', myEmailOldRoom = null; const oracleAuth = async () => ({ uid: 'U' });\n${body}\nreturn async (still) => { await handleReturnToOldRoom({ roomId: 'AB12', via: 'email' }, still); return { oldRoomGone, onlineError }; };`);
      const r = await go((c, u) => CR.r(c, u, f), async () => log.push('join'))(); assert.deepEqual([r.oldRoomGone, log, !!r.onlineError], [gone, [], true]);
      const ok = go((c, u) => CR.r(c, u, res(200)), async () => log.push('join')); await ok(() => false); assert.deepEqual(log, []); await ok(() => true); await ok(); assert.deepEqual(log, ['join', 'join']);
    }
  },
  /** 房號補認、記住正在打的這一場、打完或離開就清掉；遮罩文字。 */
  async wiring(page) {
    const eff = /\n  \$effect\(\(\) => \{ (if \(rkGame && \(mySeatIdx === 0[^\n]+) \}\);\n/.exec(page); assert.ok(eff);
    const adopt = (o) => { const X = { rkGame: true, mySeatIdx: 1, rkRoomCode: '', roomCode: 'AB12', rkResultText: '舊', rkResultGameId: 'g0', ...o }; new Function('X', `with (X) { ${eff[1]} }`)(X); return X; };
    let x = adopt({}); assert.deepEqual([x.rkRoomCode, x.rkResultText, x.rkResultGameId], ['AB12', '', '']);
    x = adopt({ rkRoomCode: 'AB12' }); assert.equal(x.rkResultText, '舊', '本來就認得 ⇒ 不動結算文字'); for (const o of [{ rkGame: false }, { mySeatIdx: 2 }, { mySeatIdx: -1 }]) assert.equal(adopt(o).rkRoomCode, '', JSON.stringify(o));
    const lv = /const rkLive = \$derived\(([^\n]+)\);\n  \$effect\(\(\) => \{ if \(rkLive !== null\) rkSetLive\(rkLive\); \}\);/.exec(page); assert.ok(lv);
    const f = new Function('rkGame', 'game', 'mySeatIdx', 'roomCode', 'return ' + lv[1]); assert.deepEqual([f(true, { phase: 'playing' }, 0, 'R'), f(true, { phase: 'setup' }, 1, 'R'), f(true, { phase: 'game-over' }, 0, 'R'), f(true, null, 0, 'R'), f(true, null, -1, 'R'), f(true, { phase: 'playing' }, 2, 'R'), f(false, { phase: 'playing' }, 0, 'R'), f(true, { phase: 'playing' }, -1, 'R')].map((v) => v || (v === '' ? '' : null)), ['R', 'R', '', null, null, null, null, ''], '座位被另一台裝置接走 ⇒ 這一台不再記著');
    const rl = cut(page, '  function reloadCasualSeat() {', '\n  }\n') + '\n  }'; const seat = (rk) => { const log = []; new Function('rkGame', 'rkSetLive', 'window', 'base', 'URL', rl + '\nreloadCasualSeat();')(rk, (c) => log.push('live' + c), { location: { href: 'http://l/game', replace: (u) => log.push(u) } }, '', URL); return log; };
    assert.deepEqual(seat(true), ['live', '/ranked'], '手機接手後，電腦按「離開／重新整理」⇒ 去積分賽頁，不搶座位'); assert.deepEqual(seat(false), ['http://l/game?mode=online'], '一般對戰照舊');
    assert.ok(page.includes('_rpPart = _replayResumedId === g.id || !(mySeatIdx === 0 || mySeatIdx === 1);') && page.includes("rankedReplayKind(_rpRec, String(g.id ?? ''), _rpPart)"), '中途換裝置 ⇒ 這一台的紀錄不可以當成整場');
    assert.match(cut(page, '  function rkGoBack() {', '\n  }\n'), /rkSetLive\(''\);/); assert.ok(page.includes('void rkReturnToUnfinished(!u || u.isAnonymous);'));
    assert.ok(page.includes("{#if (rkHandoffWait || rkLeaving || rkReturning) && !cmRoomOverlay}")); assert.ok(page.includes("rkReturning ? '正在回到對戰…' : '⚔️ 配對成功！'"));
  },
  /** 積分賽頁：放在背景超過 1 分鐘再回來 ⇒ 重讀一次狀態；短暫切換、沒登入、讀取中不讀。 */
  async visible(rank) {
    const line = /const onVis = (\(\) => \{[^\n]+\});\n/.exec(rank); assert.ok(line);
    const run = (steps, o = {}) => { let n = 0, now = 1e6; const doc = { visibilityState: 'visible' }, D = { now: () => now }; const fn = new Function('document', 'Date', 'recheck', 'loggedIn', 'loading', `let hidAt = 0; return ${line[1]}`)(doc, D, () => n++, o.logged ?? true, o.loading ?? false); for (const [st, ms] of steps) { now += ms; doc.visibilityState = st; fn(); } return n; };
    assert.equal(run([['hidden', 0], ['visible', 61000]]), 1); assert.equal(run([['hidden', 0], ['visible', 30000]]), 0); assert.equal(run([['visible', 90000]]), 0); assert.equal(run([['hidden', 0], ['visible', 61000]], { logged: false }), 0); assert.equal(run([['hidden', 0], ['visible', 61000]], { loading: true }), 0);
    assert.ok(rank.includes("document.addEventListener('visibilitychange', onVis);") && rank.includes("document.removeEventListener('visibilitychange', onVis);"));
  },
};
await t('S1 狀態端點：正在打的那一場才帶房號（結束、沒開打、換了房、離座、沒人在線都不帶）', () => C.hit(SRC.srv));
await t('S2 沒有進行中的對局 ⇒ 不多讀資料庫；讀失敗不影響狀態頁', () => C.cost(SRC.srv));
await t('P1 對戰中重新整理 ⇒ 自動接回；已經結束就安靜地回到原本畫面', () => C.auto(SRC.page));
await t('P3 認回座位：確定回不去和斷線分得出來；等待期間去做別的就不進房', () => C.reclaim(SRC.page));
await t('P2 從大廳或別台裝置回來也補認成積分賽房；打完或離開就不再接回', () => C.wiring(SRC.page));
await t('V 積分賽頁放在背景再回來會重讀一次狀態', () => C.visible(SRC.rank));

// ── B 真瀏覽器 ──
const browser = await pwLaunch('test-v6764 瀏覽器'); let PN = null;
if (browser) PN = await import('./lib/mount-ranked-panel.mjs'); else envSkip('test-v6764 B', '沒有瀏覽器');
const S0 = { visible: true, open: true, season: { id: 's', name: 'S' }, tiers: [] };
const panel = async (code) => {
  for (const extra of [{}, { open: false, nextOpenAt: Date.now() + 3600000 }]) {
    const h = await PN.openPanel(browser, code, { status: { ...S0, ...extra, unfinished: 'AB12' } });
    assert.equal(await h.pg.locator('a.go').getAttribute('href'), '/game?mode=online&rkback=AB12'); assert.equal((await h.pg.locator('a.go').innerText()).trim(), '⚔️ 回到對戰');
    assert.deepEqual([await h.pg.locator('select').count(), await h.pg.locator('button').count(), await h.pg.locator('.hint').count()], [0, 0, 0], '正在對戰中 ⇒ 只有這一顆按鈕');
    assert.deepEqual((await h.T()).log, [], '不送配對請求'); await h.set({ status: S0 }); await h.wait(60); assert.equal(await h.pg.locator('a.go').count(), 0); assert.deepEqual([await h.pg.locator('.db-b.main').count(), await h.pg.locator('.mt .go').count()], [1, 1], '打完了 ⇒ 牌組列與配對鈕回來（⭐v6.778 牌組改在共用的牌組列選）'); assert.deepEqual(h.errors, []); await h.pg.close();
  }
  for (const o of [{ uid: '', status: { ...S0, unfinished: 'AB12' } }, { status: { ...S0, unfinished: '"><x' } }]) { const h = await PN.openPanel(browser, code, o); assert.equal(await h.pg.locator('a.go').count(), 0); await h.pg.close(); }
};
if (browser) await t('B 積分賽頁：正在對戰中直接顯示「回到對戰」，不顯示配對表單（過了開放時段也一樣）', async () => panel(await PN.bundlePanel(ROOT)));

await t('Y HEAD-FAIL：v6.763', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6764 Y', '由 Z 突變涵蓋'); return; }
  const old = Object.fromEntries(Object.entries(F).map(([k, p]) => { const b = readBaseBlob(ROOT, BASE, p); assert.ok(b.ok); return [k, normEol(b.out)]; }));
  for (const [k, f] of [['hit', 'srv'], ['cost', 'srv'], ['auto', 'page'], ['wiring', 'page'], ['reclaim', 'page'], ['visible', 'rank']]) await assert.rejects(async () => C[k](old[f]), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, f, a, b, k) => { assert.equal(SRC[f].split(a).length - 1, 1, '錨點不唯一：' + name); try { await C[k](SRC[f].replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  const i = SRC.srv.indexOf('    async function _rkUnfinishedRoom('), fn = SRC.srv.slice(i, SRC.srv.indexOf('\n    }\n', i)), ms = async (name, a, b, k = 'hit') => { assert.equal(fn.split(a).length - 1, 1, '錨點不唯一：' + name); try { await C[k](SRC.srv.replace(fn, () => fn.replace(a, () => b))); alive.push(name); } catch { /* 預期 */ } };
  await ms('不看房間狀態', "room.status !== 'playing' || ", ''); await ms('不核對是不是同一間', 'room.createdAt !== hit.roomCreatedAt', 'false'); await ms('不看座位', 'x && x.uid && _rkEmail(x.email) === email', 'x'); await ms('離座也算', 'x && x.uid && ', 'x && ');
  await ms('沒人在線也算', "(hit.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)", 'Infinity'); await ms('準備階段也等 30 分', "(hit.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)", 'RK_IDLE_GIVEUP_MS'); await ms('結束的配對也算', '!e.doneAt && ', ''); await ms('只看一邊', ' || e.b === email', ''); await ms('別人的對局也去讀房間', '(e.a === email || e.b === email) && ', '', 'cost');
  await ms('錯誤往外丟', "console.warn('[ranked] unfinished failed:', e && e.message); return '';", 'throw e;', 'cost'); await ms('沒有對局也讀房間', "if (!hit) return '';", "if (!hit) { await db.collection('rooms').findOne({ _id: 'x' }); return ''; }", 'cost');
  await mut('名片編輯器也查', 'srv', "const unfinished = email && !(req.query && req.query.frame === '1') ?", 'const unfinished = email ?', 'hit');
  await mut('不自動接回', 'page', '    rkBackAuto = true;\n    return live;', "    return '';", 'auto'); await mut('錦標賽也接', 'page', 'if (isTournament || rkHandoffWait ||', 'if (rkHandoffWait ||', 'auto'); await mut('剛配對成功也接舊的', 'page', 'if (isTournament || rkHandoffWait ||', 'if (isTournament ||', 'auto'); await mut('看回放時也接', 'page', ' || rankedReplayIdOf(location.search)) return', ') return', 'auto');
  await mut('接不回去還跳說明', 'page', "if (auto && oldRoomGone) {", 'if (false) {', 'auto'); await mut('接不回去一直重試', 'page', "if (auto && oldRoomGone) { rkSetLive('');", 'if (auto && oldRoomGone) {', 'auto'); await mut('遮罩不收', 'page', 'finally { rkReturning = false; clearTimeout(rkReturnTimer); }', 'finally { }', 'auto'); await mut('沒登入一直蓋著', 'page', 'if (anon) { rkGiveUpAuto(); return; }', 'if (anon) return;', 'auto'); await mut('逾時不收', 'page', '{ if (rkReturning) rkGiveUpAuto(); }', '{ }', 'auto');
  await mut('斷線也當成結束', 'page', 'if (auto && oldRoomGone) {', 'if (auto) {', 'auto'); await mut('斷線不再試', 'page', 'oldRoomGone || i >= 2 ||', 'oldRoomGone || i >= 0 ||', 'auto'); await mut('結束了還一直試', 'page', 'casualVerModalKey || oldRoomGone || i', 'casualVerModalKey || i', 'auto'); await mut('去打別的也動畫面', 'page', "if (roomCode !== code && !still()) { if (onlineError === backErr) onlineError = ''; return; }", '', 'auto');
  await mut('座位被接走還記著', 'page', "game.phase === 'game-over' || mySeatIdx < 0 ? '' : roomCode", "game.phase === 'game-over' ? '' : roomCode", 'wiring'); await mut('忙碌也當成結束', 'page', 'oldRoomGone = rc.gone === true', 'oldRoomGone = true', 'reclaim'); await mut('去做別的照樣進房', 'page', 'if (still && !still()) return;', '', 'reclaim'); await mut('離開就搶回座位', 'page', "    if (rkGame) { rkSetLive(''); window.location.replace(base + '/ranked'); return; }", '', 'wiring');
  await mut('觀戰者也補認', 'page', 'if (rkGame && (mySeatIdx === 0 || mySeatIdx === 1) && rkRoomCode', 'if (rkGame && (mySeatIdx === 0 || mySeatIdx >= 1) && rkRoomCode', 'wiring'); await mut('打完還記著', 'page', "(game.phase === 'game-over' || mySeatIdx < 0 ? '' : roomCode)", 'roomCode', 'wiring'); await mut('離開還記著', 'page', "    rkSetLive('');   // ⭐v6.764 自己離開", '    // ⭐v6.764 自己離開', 'wiring');
  await mut('切換就重讀', 'rank', '> 60000) void recheck()', '> 0) void recheck()', 'visible');
  if (browser) for (const [name, a, b] of [['表單照樣顯示', '{:else if back}', '{:else if false}'], ['沒開放就看不到', '{:else if back}', '{:else if back && status.open}'], ['怪房號照放', "RANKED_ROOM_RE.test(status.unfinished ?? '')", 'status.unfinished']]) { assert.equal(SRC.panel.split(a).length - 1, 1, name); try { await panel(await PN.bundlePanel(ROOT, (s) => (s.includes(a) ? s.replace(a, () => b) : s))); alive.push(name); } catch { /* 預期 */ } }
  assert.deepEqual(alive, []);
});
await browser?.close();
console.log(`\n=== v6.764（積分賽回到對戰）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
