#!/usr/bin/env node
// v6.760 守衛：積分賽規則調整（server v2.30，站長 2026-12-25 授權）。
//   A 加減分下限　B 開打後離開算輸　C 上榜門檻　D 計分場數打滿不再配對　E 後台　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CFG_OPEN, SEASON, P, U, ROOM, PAIRING, DECK, NOW, base, pl, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load as loadPages, ME } from './lib/ranked-player-harness-v6743.mjs';
import { mountWorkspace, openWorkspaceTab } from './lib/admin-workspace-fixture.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '6d066432f095e57f6b7cb276e830db0f60d636ba';   // v6.759
const norm = (s) => s.replace(/\r\n/g, '\n'), rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const SRC = rd('oracle-admin/server_admin_patch.js'), PAGE = rd('src/routes/ranked/+page.svelte');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const cfg = (o) => [{ _id: 'main', config: { ...CFG_OPEN.config, ...o } }];
const dayKey = (at) => new Date(at + 480 * 60000).toISOString().slice(0, 10);
/** 打一場（真的回報流程），回傳雙方的分數變化。 */
async function play(src, { a = {}, b = {}, room = {}, pair = {}, config = {} } = {}) {
  const L = loadRanked(src, base({ rankedConfig: cfg(config), rankedPlayers: [P(1, 1600, { rd: 45, games: 90, ...a }), P(2, 1600, { rd: 45, games: 90, ...b })], rankedPairings: [PAIRING(pair)], rooms: [ROOM({}, room)] }));
  const x = [pl(L, 'p1@x.com').rating, pl(L, 'p2@x.com').rating], r = await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'RK12', gameId: 'g1' });
  assert.equal(r.code, 200, JSON.stringify(r.body)); return { d: [pl(L, 'p1@x.com').rating - x[0], pl(L, 'p2@x.com').rating - x[1]], r: r.body.result, L };
}
const near = (v, want, tol, m) => assert.ok(Math.abs(v - want) <= tol, (m || '') + ' ' + v + ' ≠ ' + want);

/** 伺服器自動判負真正會寫的那句話（v147 區塊）。 */
function serverIdleReason(src) { const m = /const reason = (loserName \+ ' [^\n]+);\n/.exec(src); assert.ok(m, '找不到伺服器判負的理由'); return new Function('loserName', 'winnerName', 'mins', 'return ' + m[1])('小華', '小明', 3); }

const C = {
  /** 打很多場的兩個同分玩家：加減約 20；場數少的照舊大幅調整；設 0 ＝舊公式。 */
  async gain(src) {
    const { d, L } = await play(src); near(d[0], 20, 1); near(d[1], -20, 1);
    assert.ok(pl(L, 'p1@x.com').rd < 90 && pl(L, 'p1@x.com').rd > 60, '存回去的是算出來的真值 ' + pl(L, 'p1@x.com').rd);
    near((await play(src, { config: { stableGain: 35 } })).d[0], 35, 1.5, '後台可以調');
    const off = (await play(src, { config: { stableGain: 0 } })).d[0]; assert.ok(off < 7, '0＝不設下限 ' + off);
    const few = (rd) => play(src, { a: { rd, games: 6 }, b: { rd, games: 6 } }), n1 = (await few(180)).d[0], n0 = (await play(src, { a: { rd: 180, games: 6 }, b: { rd: 180, games: 6 }, config: { stableGain: 0 } })).d[0];
    assert.equal(n1, n0, '還沒穩定的人不受下限影響'); assert.ok(n1 > 60);
    const up = (await play(src, { b: { rating: 1800 } })).d[0], down = (await play(src, { b: { rating: 1400 } })).d[0]; assert.ok(up > 26 && down < 14 && down > 5, '強弱仍有差別 ' + up + '／' + down);
  },
  /** 一直打下去也不會再縮小。 */
  async long(src) {
    const L = loadPages(src, base({ rankedPlayers: [P(1, 1600), P(2, 1600)] })), c = await L.api._rkGetConfig(); let last;
    for (let i = 0; i < 60; i++) { L.data.rankedPlayers.forEach((p) => { p.rating = 1600; p.daily = null; }); const r = await L.api._rkApplyResult({ ...PAIRING({ _id: 'x' + i }) }, i % 2, {}, c, NOW + i); assert.equal(r.scored, true); last = Math.abs(r.after[0].rating - 1600); }
    near(last, 20, 1.5, '第 60 場');
  },
  /** 開打後離開一律算輸。 */
  async leave(src) {
    const setup = (sd, winReason, winner = 0) => play(src, { pair: { gameId: null, seatEmails: null }, room: { phase: 'game-over', setupDone: sd, turn: 1, winReason, winner } });
    const QUIT = '對手承認技不如人，先行離開了', IDLE = '小華 長時間無回應，被宣告棄權', SRV = serverIdleReason(SRC);
    for (const [n, x] of [['準備階段投降（自己還沒準備好）', await setup([false, false], QUIT)], ['準備階段對方沒反應', await setup([true, false], IDLE)], ['第 1 回合沒反應', await play(src, { room: { turn: 1, winReason: IDLE } })],
      // 積分賽沒有「宣告棄權」鈕，不動的人（包含關掉網頁）都由伺服器自動判負 ⇒ 字串直接取自那段程式
      ['準備階段對方關掉網頁，伺服器判負', await setup([true, false], SRV)], ['自己重抽較多、被規則擋著等對方', await setup([false, false], SRV)], ['雙方都按了準備，對方停在確認重抽手牌', await setup([true, true], SRV)], ['第 1 回合伺服器判負', await play(src, { room: { turn: 1, winReason: SRV } })]]) { assert.equal(x.r.scored, true, n + ' ' + JSON.stringify(x.r)); assert.ok(x.d[0] > 15 && x.d[1] < -15, n); }
    for (const [n, x] of [['自己也沒準備好就宣告', await setup([false, false], IDLE)], ['準備好的那一方反而被判輸', await setup([true, false], IDLE, 1)], ['沒有原因', await setup([true, false], '')], ['一般終局卻沒開局', await setup([true, false], '取得所有獎賞卡')]]) { assert.equal(x.r.scored, false, n); assert.equal(x.r.blockReason, 'not-started', n); assert.deepEqual(x.d, [0, 0]); }
    const miss = await play(src, { room: { setupDone: undefined, winReason: QUIT } }); assert.equal(miss.r.scored, false, '沒有開局標記 ⇒ 不計分');
    const nob = await play(src, { pair: { gameId: null, seatEmails: null }, room: { turn: 9, phase: 'game-over' } }); assert.deepEqual([nob.r.scored, nob.r.blockReason], [false, 'unbound'], '雙方都準備好卻沒登記到首局 ⇒ 照舊不計分');
  },
  /** 上榜 10 場；完成定級（5 場）的人仍有 PR 統計。 */
  async board(src) {
    const seed = (o) => ({ rankedConfig: cfg(o), rankedSeasons: [{ ...SEASON, framesRvDone: true }], rankedPlayers: Array.from({ length: 24 }, (_, i) => P(i + 1, 1500 + i, { games: i === 0 ? 6 : i === 1 ? 9 : i === 2 ? 10 : 30 })), rankedBans: [], playerProfiles: [] });
    const get = async (o) => (await loadPages(src, seed(o)).call(ME, 'GET', '/api/ranked/leaderboard')).body;
    const d = await get({}); assert.equal(d.minGames, 10); assert.equal(d.rows.length, 22, '6 場、9 場不上榜'); assert.equal(d.myRank, null); assert.equal(d.myPct, 1, '6 場的人照樣有 PR');
    assert.equal((await get({ boardMinGames: 1 })).rows.length, 24, '門檻 1 ⇒ 仍以完成定級為準（5 場）'); assert.equal((await get({ boardMinGames: 3, placementGames: 8 })).minGames, 8, '定級場數比較多 ⇒ 用定級場數');
  },
  /** 當天計分場數打滿 ⇒ 不能排；同組打滿 ⇒ 不配在一起；隔天恢復；不多查資料庫。 */
  async cap(src) {
    const full = (n, pairs = {}, day = dayKey(Date.now())) => ({ daily: { day, n, pairs } }), key = 'p1@x%2Ecom|p2@x%2Ecom';
    const join = async (L, n) => L.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK }, '9.0.0.' + n);
    const mk = (a, b = {}) => loadRanked(src, base({ rankedPlayers: [P(1, 1600, a), P(2, 1600, b), P(3, 1600)] }));
    let L = mk(full(30)), r = await join(L, 1); assert.equal(r.code, 403); assert.equal(r.body.code, 'ranked-daily-cap'); assert.match(r.body.error, /30 場計分已經打滿，00:00 之後再來/); assert.equal(L.api._rqQueue.size, 0);
    L = mk(full(29)); assert.equal((await join(L, 1)).body.state, 'searching'); L = mk(full(30, {}, dayKey(Date.now() - 86400000))); assert.equal((await join(L, 1)).body.state, 'searching', '昨天打滿不算');
    L = mk(full(3, { [key]: 3 }), full(3, { [key]: 3 })); await join(L, 1); assert.equal((await join(L, 2)).body.state, 'searching', '同組打滿 ⇒ 不配'); assert.equal((await join(L, 3)).body.state, 'found', '別人照樣配得到');
    L = mk(full(2, { [key]: 2 }), full(2, { [key]: 2 })); await join(L, 1); assert.equal((await join(L, 2)).body.state, 'found');
    const n = (a) => { const x = mk(a); return join(x, 1).then(() => x.calls.length); }; assert.equal(await n(full(3, { [key]: 3 })), await n({}), '不可以多查資料庫');
  },
  /** 排隊中跨過換日時刻 ⇒ 同組限制解除；分數差的規則不受影響。 */
  capDay(src) {
    const L = loadPages(src, base()), f = new Function('_rkDayKey', '_rkPairKey', '_rqRange', src.match(/ {4}function _rqCanPair\(cfg, x, y, now\) \{[\s\S]*?\n {4}\}/)[0] + '\nreturn _rqCanPair;')(L.api._rkDayKey, (e) => [...e].sort().join('|'), () => 100);
    const e = (n, o) => ({ email: 'p' + n, seasonId: 's', rating: 1500, ...o }), full = { until: 1000, keys: ['p1|p2'] }, c = {}; assert.equal(f(c, e(1, { full }), e(2), 999), false); assert.equal(f(c, e(2), e(1, { full }), 999), false); assert.equal(f(c, e(1, { full }), e(3), 999), true); assert.equal(f(c, e(1, { full }), e(2), 1000), true); assert.equal(f(c, e(1), e(2, { rating: 1601 }), 1), false);
    const m = src.match(/const _rkDayEnd = [^\n]+/)[0], end = new Function('RK_TZ_OFFSET_MIN', m + '\nreturn _rkDayEnd;')(480); for (const h of [0, 3]) for (const at of [NOW, NOW + 7200000 * 5]) { const z = end(at, h); assert.notEqual(L.api._rkDayKey(z, h), L.api._rkDayKey(at, h)); assert.equal(L.api._rkDayKey(z - 1, h), L.api._rkDayKey(at, h)); }
  },
  /** 準備階段兩人都不見 ⇒ 10 分鐘就作廢；開打後照舊 30 分鐘。 */
  async gone(src) {
    const run = async (min, pair) => { const L = loadRanked(src, base({ rankedPlayers: [P(1, 1600), P(2, 1600)], rankedPairings: [PAIRING({ createdAt: NOW - 3600000, ...pair })], rooms: [ROOM({ status: 'playing', updatedAt: Date.now() - min * 60000 }, { phase: 'setup', winner: null, setupDone: [false, false], turn: 1 })] })); return (await L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK })).body; };
    const setup = { gameId: null, seatEmails: null }; assert.equal((await run(11, setup)).state, 'searching'); assert.equal((await run(8, setup)).code, 'ranked-busy'); assert.equal((await run(11, {})).code, 'ranked-busy'); assert.equal((await run(31, {})).state, 'searching');
  },
  /** 「第一回合沒進場不算」認得伺服器自動判負的字樣。 */
  noshow(src) { const m = /const CASUAL_NOSHOW_RE = (\/[^\n]+?\/);/.exec(src); const re = new Function('return ' + m[1])(); assert.ok(re.test(serverIdleReason(src))); assert.ok(re.test('小華 長時間無回應，被宣告棄權')); assert.ok(!re.test('小明 取得所有獎賞卡')); },
  async config(src) {
    const L = loadPages(src, base()), s = async (o) => { L.data.rankedConfig = cfg(o); return L.api._rkGetConfig(true); };
    const c = await s({}); assert.deepEqual([c.stableGain, c.boardMinGames, c.placementGames], [20, 10, 5]); const x = await s({ stableGain: 999, boardMinGames: 0 }); assert.deepEqual([x.stableGain, x.boardMinGames], [60, 1]); assert.equal((await s({ stableGain: 'x' })).stableGain, 20);
  },
};
console.log('伺服器');
for (const [k, n] of [['gain', '同分對手至少加減約 20 分，後台可調、0＝關閉'], ['long', '連打 60 場不再縮小'], ['leave', '開打後離開一律算輸，資料不完整的照舊不計分'], ['board', '上榜門檻與定級分開'], ['cap', '計分場數打滿不能排隊、同組不再配'], ['capDay', '同組限制到換日為止'], ['gone', '準備階段兩人都不見只卡 10 分鐘'], ['noshow', '原型統計認得伺服器自動判負'], ['config', '參數預設與夾制']]) await t(k + ' ' + n, () => C[k](SRC));

await t('P 積分賽頁：定級完成但還沒上榜 ⇒ 說還差幾場', () => {
  assert.match(PAGE, /toBoard = \$derived\(me \? Math\.max\(0, \(board\?\.minGames \?\? 0\) - me\.games\) : 0\)/); assert.ok(PAGE.includes("toBoard > 0 ? '再打 ' + toBoard + ' 場上榜'")); assert.ok(PAGE.includes('打滿 {board.minGames} 場才會上榜')); assert.ok(!PAGE.includes('PR 與排行榜名次'));
});
const browser = await pwLaunch('v6760 後台玩家頁');
if (browser) {
  await t('E 後台：玩家頁直接看到每一場的加減分；規則設定有兩個新參數', async () => {
    const c = await browser.newContext({ viewport: { width: 1280, height: 860 } }), p = await c.newPage(), f = await mountWorkspace(p, ROOT);
    await p.evaluate(() => openPlayer('player0@example.test')); await p.locator('.pl-tabs').waitFor(); await p.evaluate(() => playerPart('ranked')); await p.locator('#player-ranked-list tbody tr').first().waitFor();
    const s = await p.locator('#player-ranked-list').innerText(); for (const x of ['1611 → 1620（+9）', '1611 → 1600（-11）', '當天計分場數已達上限', '先行離開', '對手暱稱']) assert.ok(s.includes(x), x + '\n' + s);
    const q = f.state.reads.filter((r) => r.path === '/api/admin/ranked/player-stats'); assert.equal(q.length, 1); await p.locator('#player-ranked button.ghost').first().click(); await p.waitForTimeout(200); assert.equal(f.state.reads.filter((r) => r.path === '/api/admin/ranked/player-stats').length, 2, '點賽季名稱讀那一季');
    await openWorkspaceTab(p, 'ranked/rules'); for (const id of ['stableGain', 'boardMinGames']) await p.locator('#rk-f-' + id).waitFor(); assert.deepEqual([f.state.pageerrors, f.state.unknown, f.state.mutations], [[], [], []]); await c.close();
  });
  await browser.close();
}
await t('Y HEAD-FAIL：v6.759', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6760 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(b.ok); for (const k of Object.keys(C)) await assert.rejects(async () => C[k](norm(b.out)), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f) => { assert.equal(SRC.split(a).length - 1, 1, '錨點不唯一：' + name); await f(SRC); try { await f(SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('下限沒套用', 'rd: Math.max(p.rd, floor)', 'rd: p.rd', C.gain); await mut('下限套成固定值', 'rd: Math.max(p.rd, floor)', 'rd: floor || p.rd', C.gain);
  await mut('準備階段一律計分', "else if (!started) blockReason = 'not-started';", "else if (!started) blockReason = '';", C.leave); await mut('準備階段一律不計分', "if (leftInSetup) blockReason = '';", 'if (false) {}', C.leave); await mut('不認伺服器自動判負', '(/先行離開|閒置逾/', '(/先行離開/', C.leave); await mut('準備階段也等 30 分鐘', '(p.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)', 'RK_IDLE_GIVEUP_MS', C.gone); await mut('換日後同組還擋', 'e.full.until > now', 'true', C.capDay);
  await mut('不看自己有沒有準備好', "(/無回應/.test(winReason) && sd[st.winner] === true && sd[1 - st.winner] !== true)", '/無回應/.test(winReason)', C.leave);
  await mut('第 1 回合離開不計分', "&& meta.finalTurn == null ? 'early-idle'", "&& !(meta.finalTurn >= 2) ? 'early-idle'", C.leave);
  await mut('上榜用定級門檻', 'Math.max(_rkPlacedMin(cfg), cfg.boardMinGames)', '_rkPlacedMin(cfg)', C.board); await mut('PR 也用上榜門檻', '{ seasonId, games: { $gte: _rkPlacedMin(cfg) } }', '{ seasonId, games: { $gte: _rkBoardMinGames(cfg) } }', C.board);
  await mut('打滿照樣排', '_daily && _daily.n >= cfg.dailyScoredCap', 'false', C.cap); await mut('昨天的也算', 'p.daily.day === _day ? p.daily : null', 'p.daily', C.cap); await mut('同組照配', 'return !((full(x)', 'return true || !((full(x)', C.cap);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.760（積分賽規則）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
