#!/usr/bin/env node
// v6.745 守衛：積分賽個人總時數計時（站長 2026-12-21：「時間用完，錦標賽：每半回合 30 秒，到了自動收尾」、admin 可調）
//   A 純函式（真引擎的盤面）：只扣輪到的人、額度用完後每半回合 30 秒、沒有計時不動盤面、舊版對手、壞資料
//   B 兩位玩家的瀏覽器實跑（真引擎＋頁面上 v6745-ranked-clock 那段真程式碼＋一間假房間）
//   C 伺服器：設定夾制與預設關、配對當下凍結分鐘數、開局登記帶回、狀態頁
//   D 接線：dispatch 結算、同一個小視窗、不新增請求、錦標賽與積分賽共用同一份「走一步」
//   E 突變（反安慰劑）
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { buildAiBundle, loadLivePool, nextAction, seeded } from './lib/ai-sim-harness.mjs';
import { loadRanked, CFG_OPEN, SEASON, NOW, U, DECK, PAIRING, ROOM } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '70c1d5bdb2ad4bfb205ecd478601d3c96013fa24';   // v6.744
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const SRC = rd('oracle-admin/server_admin_patch.js'), PAGE = rd('src/routes/game/+page.svelte');
let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); console.log('  ✅ ' + name); pass++; }
  catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 500)); fail++; }
}

const mod = await buildAiBundle(ROOT, { extraExports: [
  "export * from './src/lib/ranked/ranked-clock';",
  "export { timeoutStep } from './src/lib/game/timeout-step';",
  "export { autoStepCount } from './src/lib/game/auto-step';",
  "export { shouldSkipStalePush, resolveRoomUpdate } from './src/lib/game/sync-guards';",
  "export { actionTurnKey, actionResponsibility } from './src/lib/game/action-responsibility';",
] });
const pool = loadLivePool(ROOT);
const realRandom = Math.random;
Math.random = seeded(12345);
process.once('exit', () => { Math.random = realRandom; });
const deck = mod.PRESET_DECKS[0];
const T0 = 1_800_000_000_000, MIN = 60_000;
let START = mod.createGame({ name: 'A', entries: deck.entries }, { name: 'B', entries: deck.entries }, pool, { firstPlayerOverride: 0 });
for (let n = 0; n < 200 && START.phase === 'setup'; n++) {
  const { act } = nextAction(START, [(g, i) => mod.aiNew(g, pool, i), (g, i) => mod.aiNew(g, pool, i)]);
  START = mod.applyAction(START, act, pool);
}
assert.equal(START.phase, 'playing');
START = { ...START, gameStartTime: T0, currentTurnStartTime: T0 };
/** 引擎的回合開始時間用真時鐘寫 ⇒ 測試用假時間時改寫成假時間。 */
const applyAt = (g, act, now) => { const r = mod.applyAction(g, act, pool); return r.currentTurnStartTime !== g.currentTurnStartTime ? { ...r, currentTurnStartTime: now } : r; };
const endTurn = (g, m, now, M = mod) => M.stampRankedClock(g, applyAt(g, { type: 'END_TURN' }, now), m, now);

console.log('A 計時規則');
const A = {};
A.onlyActor = (M) => {
  let g = endTurn(START, 15, T0 + 3 * MIN, M);
  assert.deepEqual(g.rankedClock.spent, [3 * MIN, 0], '只扣輪到的人（從回合開始起算）');
  const v = M.rankedClockView(g, 15, T0 + 5 * MIN);
  assert.deepEqual(v.spent, [3 * MIN, 2 * MIN], '換對手扣對手的'); assert.equal(v.minutes, 15);
  g = endTurn(g, 15, T0 + 5 * MIN, M);
  assert.deepEqual(M.rankedClockView(g, 15, T0 + 6 * MIN).spent, [4 * MIN, 2 * MIN], '同一個人的時間要累計');
};
A.quick = (M) => {
  let g = START;
  let c = M.rankedClockBase(g, 15, T0 + 1);
  assert.equal(M.rankedClockDueAt(c, 0), T0 + 15 * MIN + 30_000, '額度用完後還有 30 秒'); assert.equal(M.rankedClockDueAt(c, 1), null, '沒輪到的人沒有收尾時刻');
  g = endTurn(g, 15, T0 + 15 * MIN + 20_000, M);         // A 用掉 15:20
  g = endTurn(g, 15, T0 + 15 * MIN + 25_000, M);         // B 很快結束
  c = M.rankedClockBase(g, 15, T0 + 16 * MIN);
  assert.equal(c.quick[0], true); assert.equal(M.rankedClockDueAt(c, 0), T0 + 15 * MIN + 55_000, '額度用完之後每個半回合重新給 30 秒');
};
A.off = (M) => {
  const n = applyAt(START, { type: 'END_TURN' }, T0 + 5000);
  assert.equal(M.stampRankedClock(START, n, 0, T0 + 5000), n, '沒有計時 ⇒ 盤面原樣（同一個物件）');
  assert.equal(M.rankedClockBase(START, 0, T0), null); assert.equal(M.rankedAutoSeat(START, 0, T0 + 9e9, 0, ''), null);
  const over = { ...n, phase: 'game-over' };
  assert.equal(M.stampRankedClock(START, over, 15, T0 + 5000), over, '對局結束 ⇒ 不再寫');
};
A.oldOpp = (M) => {
  let g = endTurn(START, 15, T0 + MIN, M);
  g = applyAt(g, { type: 'END_TURN' }, T0 + 4 * MIN);   // 對手是舊版網頁：盤面往前、計時沒跟上
  assert.deepEqual(M.rankedClockView(g, 15, T0 + 5 * MIN).spent, [2 * MIN, 3 * MIN], '對手的時間不可算給我');
};
A.garbage = (M) => {
  for (const bad of [{}, { minutes: 15 }, 'x', { ...endTurn(START, 15, T0 + 1).rankedClock, spent: ['a', null] }, { ...endTurn(START, 15, T0 + 1).rankedClock, gameStart: 1 }]) {
    const g = { ...START, rankedClock: bad };
    assert.equal(M.rankedClockMinutes(g, 0), 0); assert.deepEqual(M.rankedClockView(g, 15, T0 + MIN).spent, [MIN, 0]);
  }
  const g = endTurn(START, 15, T0 + MIN, M);
  assert.equal(M.rankedClockMinutes(g, 0), 15, '換裝置回來（沒有伺服器給的分鐘數）⇒ 用盤面上的');
  const cheat = { ...g, rankedClock: { ...g.rankedClock, minutes: 120 } };
  assert.equal(M.rankedClockView(cheat, 15, T0 + 2 * MIN).minutes, 15, '伺服器給的分鐘數優先，盤面上改過的不算');
};
await t('A1 只扣輪到操作的人、同一人累計', () => A.onlyActor(mod));
await t('A2 額度用完後每半回合 30 秒', () => A.quick(mod));
await t('A3 沒有計時／已結束 ⇒ 盤面原樣不動', () => A.off(mod));
await t('A4 對手是舊版網頁 ⇒ 他的時間不算給我', () => A.oldOpp(mod));
await t('A5 壞資料當作沒有；伺服器給的分鐘數優先', () => A.garbage(mod));

// ── B：兩位玩家的瀏覽器 ──
const cut = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i > 0 && j > i, '找不到 ' + a); return src.slice(i, j); };
const PICKERS = ['preAttackDiscard', 'copyAttackPicker', 'attackListPicker', 'personateAttackPicker', 'brightChallengePicker', 'rocketCommandPicker', 'floatingEvoMenu', 'floatingRetreatMenu', 'selectedEnergyIid'];
/** 頁面那段真程式碼 → 一個「玩家的瀏覽器」。$derived 改成每次重算、$effect 不跑（由測試每秒呼叫 rkClockTick）。 */
function client(w, seat, pageSrc = PAGE, M = mod) {
  let blk = cut(pageSrc, '  // >>> v6745-ranked-clock', '  // <<< v6745-ranked-clock');
  blk = blk.replace(/const (\w+) = \$derived\.by\(/g, "__def('$1', ").replace(/const (\w+) = \$derived\(([\s\S]*?)\);\n/g, "__def('$1', () => ($2));\n");
  const js = transformSync(blk, { loader: 'ts' }).code;
  const st = { game: w.room.gameState, seat, online: true, sfx: 0 };
  const env = { ...M, $state: (v) => v, $effect: () => {}, pool, poolReady: true, isSyncing: false, mode: 'online', isTournament: false, isTReplay: false, roomCode: 'RK12', mySeatIdx: seat, myPlayerIndex: seat, rkRoomCode: 'RK12', roomData: null, untrack: (f) => f(),
    _unpushedState: null, _pushInFlightMarks: [], rkReportedFor: '', rkResultText: '', _lastActionAt: T0, isWaitingOnOpponent: (g, s) => M.actionResponsibility(g).includes(1 - s) && !M.actionResponsibility(g).includes(s), _repushAttempts: 0, _forceAdoptNext: false, unsubRoom: () => {}, subscribeRoom: () => { st.resub = (st.resub || 0) + 1; return () => {}; }, handleRoomUpdate: () => {}, casualWaitingSelfInput: () => false,
    ...Object.fromEntries(PICKERS.map((k) => [k, null])),
    getServerClockOffsetMs: () => (st.noOffset ? null : 0), gameClockNow: () => w.now, Date: class extends Date { static now() { return w.now; } },
    _beginPushTrack: () => ({}), _endPushTrack: () => {}, detectSpectatorStateDiffSfx: () => { st.sfx++; }, console: { warn() {} },
    timeoutStep: (g, p, s) => { const r = M.timeoutStep(g, p, s); return r && r.currentTurnStartTime !== g.currentTurnStartTime ? { ...r, currentTurnStartTime: w.now } : r; },
    pushGameStateIf: async (code, next, ok) => {
      w.tries++;
      if (w.hold) await w.hold;
      if (st.offline) throw new Error('offline');
      if (w.beforePush) { const f = w.beforePush; w.beforePush = null; f(); }
      if (!ok(w.room.gameState)) return false;
      w.room = { gameState: JSON.parse(JSON.stringify(next)) }; w.pushes++; w.by.push(seat); return true;
    } };
  const scope = Object.create(null);
  const defs = {};
  const proxy = new Proxy(scope, { has: () => true, get: (_, k) => {
    if (k === Symbol.unscopables) return undefined;
    if (k === 'game') return st.game; if (k === 'timerNow') return w.now; if (k === '__def') return (n, f) => { defs[n] = f; };
    if (k in defs) return defs[k](); if (k in env) return env[k]; return globalThis[k];
  }, set: (_, k, v) => { if (k === 'game') st.game = v; else env[k] = v; return true; } });
  const api = new Function('__p', 'with (__p) { ' + js + '\n return { tick: rkClockTick, view: () => rkClock, setMin: (m) => { rkClockFor = { room: roomCode, game: game.id, min: m }; }, stalled: () => rkClockStalled, busy: () => !!rkClockBusy, blocks: () => rkClockOn && rkClockBusy === rkClockGame, on: () => rkClockOn, close: rkClockCloseStale }; }')(proxy);
  return { st, env, ...api,
    /** 收到房間更新：走真的收端判準（resolveRoomUpdate），再跑「關掉過期視窗」那個 effect。 */
    poll() {
      if (env._forceAdoptNext) { env._forceAdoptNext = false; st.game = w.room.gameState; }
      else { const d = M.resolveRoomUpdate(st.game, w.room.gameState, { myPlayerIndex: seat, roomLastUndoApplyAt: 0, lastSeenUndoApplyAt: 0 }); if (d.game) st.game = d.game; st.last = d.kind; }
      this.close();
    },
    /** 本機的一手推送：走真的推送端判準（shouldSkipStalePush）。 */
    push(g) { if (M.shouldSkipStalePush(g, w.room.gameState)) return false; w.room = { gameState: JSON.parse(JSON.stringify(g)) }; return true; },
    act(action) { const n = M.stampRankedClock(st.game, applyAt(st.game, action, w.now), 15, w.now, seat); st.game = n; return this.push(n); } };
}
function world(pageSrc, M) {
  const w = { now: T0, room: { gameState: START }, pushes: 0, tries: 0, by: [] };
  w.c = [client(w, 0, pageSrc, M), client(w, 1, pageSrc, M)];
  for (const c of w.c) c.setMin(15);
  w.run = async (sec, who = [0, 1]) => { for (let k = 0; k < sec; k++) { w.now += 1000; for (const i of who) { w.c[i].poll(); await w.c[i].tick(); } } for (const i of who) w.c[i].poll(); };
  return w;
}
const B = {};
/** 在本機盤面上多做幾手（log 變長、仍是同一個半回合），還沒推出去。 */
const localWork = (g, n) => ({ ...g, log: [...g.log, ...Array.from({ length: n }, (_, i) => ({ turn: g.turn, playerIndex: 0, message: '本機操作 ' + i }))] });
B.slowPush = async (P, M) => {
  const w = world(P, M), [a, b] = w.c;
  await w.run(15 * 60 + 25);
  a.st.game = localWork(a.st.game, 12); a.env.isSyncing = true;        // 最後一刻做了很多手，但推送卡在路上
  await w.run(30, [1]);
  assert.deepEqual(w.by, [1], '前置：對手已代為收尾'); const after = w.room.gameState;
  assert.equal(a.push(a.st.game), false, '收尾前的舊盤面（log 比較長）晚到 ⇒ 不可蓋掉房間'); assert.equal(w.room.gameState, after);
  a.env.isSyncing = false; a.poll();
  assert.equal(a.st.game.activePlayerIndex, 1, '當事人要立刻改用房間的盤面，不能停在自己的舊盤面');
  assert.equal(b.st.game.activePlayerIndex, 1);
};
B.pickers = async (P, M) => {
  for (const who of [[0], [1]]) {   // 自己收尾、對手代為收尾兩條路都要關
    const w = world(P, M), a = w.c[0];
    await w.run(15 * 60 + 20);
    for (const k of PICKERS) a.env[k] = { open: true };
    a.poll(); assert.ok(PICKERS.every((k) => a.env[k]), '同一個半回合內不可亂關視窗');
    if (who[0] === 1) a.env.isSyncing = true;
    await w.run(35, [0, 1]);
    assert.equal(a.st.game.activePlayerIndex, 1, '前置：回合已經被結束');
    assert.deepEqual(PICKERS.filter((k) => a.env[k]), [], '回合被結束 ⇒ 出招／借招／進化／撤退視窗都要關掉');
  }
};
/** dispatch 開頭那道閘（真程式碼）：回傳這個動作會不會被擋。 */
function gate(P, env, action) {
  const blk = cut(P, '    // >>> v6745-dispatch-gate', '    // <<< v6745-dispatch-gate');
  return new Function('action', ...Object.keys(env), blk + '\nreturn true;')(action, ...Object.values(env)) !== true;
}
B.gate = async (P) => {
  const e = { rkClockOn: true, rkClockBusy: '', rkClockGame: 'R|g', game: { activePlayerIndex: 1 }, mySeatIdx: 0 };
  assert.equal(gate(P, e, { type: 'ATTACK' }), true, '不是我的回合 ⇒ 舊視窗送出的招式不可執行'); assert.equal(gate(P, e, { type: 'END_TURN' }), true);
  assert.equal(gate(P, e, { type: 'TAKE_PRIZES' }), false, '對手回合中取獎賞、補位照常'); assert.equal(gate(P, { ...e, mySeatIdx: 1 }, { type: 'ATTACK' }), false);
  assert.equal(gate(P, { ...e, mySeatIdx: 1, rkClockBusy: 'R|g' }, { type: 'ATTACK' }), true, '正在收尾這一局 ⇒ 擋');
  assert.equal(gate(P, { ...e, mySeatIdx: 1, rkClockBusy: '別間|x' }, { type: 'ATTACK' }), false, '收尾的是別間房 ⇒ 不可擋');
  assert.equal(gate(P, { ...e, rkClockOn: false, rkClockBusy: 'R|g' }, { type: 'ATTACK' }), false, '沒有計時的對局完全不受影響');
};
B.leave = async (P, M) => {
  const w = world(P, M), a = w.c[0]; let go; w.hold = new Promise((x) => { go = x; });
  w.now += 16 * MIN; const p = a.tick(); await Promise.resolve();
  assert.equal(a.blocks(), true, '前置：收尾進行中');
  a.env.roomCode = 'OTHER'; a.env.rkRoomCode = ''; a.st.game = { ...START, id: 'other' };
  assert.equal(a.blocks(), false, '換到別的對局 ⇒ 不可再擋操作');
  go(); await p; assert.equal(a.st.game.id, 'other', '晚到的收尾結果不可換掉新對局的盤面'); assert.equal(a.busy(), false);
};
B.stuck = async (P, M) => {
  const w = world(P, M), a = w.c[0];
  w.room = { gameState: localWork(w.room.gameState, 1) };              // 房間比本機新，但本機一直沒跟上
  a.st.online = false; for (let k = 0; k < 40; k++) { w.now += k ? 1000 : 16 * MIN; await a.tick(); }
  assert.ok(w.tries <= 6, '一直被拒要退避：' + w.tries); assert.ok(a.st.resub >= 1, '要重新訂閱'); assert.equal(a.env._forceAdoptNext, true, '並改用房間那一份');
};
B.foreign = async (P, M) => {
  const w = world(P, M), a = w.c[0]; a.setMin(0); a.env.rkRoomCode = '';
  a.st.game = { ...endTurn(START, 1, T0 + 1000, M), activePlayerIndex: 0 };
  assert.equal(a.on(), false, '一般休閒房裡盤面被塞了計時 ⇒ 不採信');
  a.env.roomData = { autoMatch: true }; assert.equal(a.on(), true, '自動配對房（換裝置回來）⇒ 用盤面上的計時');
};
B.owner = async (P, M) => {
  const w = world(P, M);
  await w.run(15 * 60 + 29); assert.equal(w.pushes, 0, '15 分 30 秒之前不可自動操作');
  await w.run(3);
  const g = w.room.gameState;
  assert.deepEqual(w.by, [0], '由當事人自己收尾，而且只收一次'); assert.equal(g.activePlayerIndex, 1, '只結束那個人的回合');
  assert.equal(g.log[g.log.length - 1].message, mod.RANKED_AUTO_LOG);
  assert.ok(g.rankedClock.spent[0] >= 15 * MIN && g.rankedClock.spent[1] < 5000);
  assert.equal(w.c[1].st.game.activePlayerIndex, 1, '對手也收到');
};
B.proxy = async (P, M) => {
  const w = world(P, M);
  await w.run(15 * 60 + 30 + 19, [1]); assert.equal(w.pushes, 0, '緩衝時間內不搶');
  await w.run(3, [1]);
  assert.deepEqual(w.by, [1], '分頁不在 ⇒ 對手代為收尾'); assert.equal(w.room.gameState.activePlayerIndex, 1);
};
B.race = async (P, M) => {
  const w = world(P, M);
  await w.run(15 * 60 + 30 + 19, [1]);
  let mark;
  w.beforePush = () => { w.c[0].act({ type: 'END_TURN' }); mark = w.room.gameState; };   // 對手代收尾的寫入送達之前，當事人自己剛好先動了
  await w.run(4, [1]);
  assert.ok(w.tries >= 1, '前置：有嘗試代為收尾'); assert.equal(w.room.gameState, mark, '不可蓋掉當事人自己的操作'); assert.equal(w.pushes, 0);
};
B.long = async (P, M) => {
  const w = world(P, M);
  let last = '', turns = 0, stuck = 0;
  for (let k = 0; k < 1500 && w.room.gameState.phase === 'playing' && turns < 40; k++) {
    w.now += k < 2 ? 16 * MIN : 1000;
    for (const c of w.c) { c.poll(); await c.tick(); c.close(); }
    const key = mod.actionTurnKey(w.room.gameState);
    if (key !== last) { last = key; turns++; stuck = 0; } else if (++stuck > 60) assert.fail('卡住：' + key + ' ' + JSON.stringify(w.room.gameState.pendingSelection)?.slice(0, 200));
  }
  assert.ok(turns >= 20 || w.room.gameState.phase === 'game-over', '雙方都不動也要能一路走下去：' + turns);
};
B.offline = async (P, M) => {
  const w = world(P, M); w.c[0].st.offline = true;
  await w.run(15 * 60 + 33, [0]);
  assert.ok(w.tries >= 1 && w.tries <= 2, '送不出去要隔幾秒才重試：' + w.tries); assert.equal(w.c[0].busy(), false, '失敗後要解鎖');
  assert.equal(w.c[0].st.game.activePlayerIndex, 0, '沒寫進房間 ⇒ 本機盤面不可自己往前走');
  w.c[0].st.offline = false; await w.run(8, [0]); assert.equal(w.room.gameState.activePlayerIndex, 1);
};
B.idle = async (P, M) => {
  const w = world(P, M); for (const c of w.c) c.setMin(0);
  await w.run(1200); assert.equal(w.tries, 0, '沒有計時的房間不可自動操作'); assert.equal(w.c[0].view(), null, '也不顯示小視窗');
  const w2 = world(P, M); w2.c[0].st.noOffset = true;
  await w2.run(15 * 60 + 40, [0]); assert.equal(w2.tries, 0, '沒跟伺服器對過時 ⇒ 不自動操作');
};
console.log('B 兩位玩家的瀏覽器實跑');
/** ⭐v6.748（Sol 6.2 複審 P2-3）雙方同時有待辦（都要取獎賞）而且都超時，其中一方電腦推不動 ⇒ 另一方照常收尾。 */
B.oneStuck = async (P, M) => {
  for (const bad of [0, 1]) for (const me of [0, 1]) {
    let calc = 0; const w = world(P, { ...M, timeoutStep: (g, p, s) => (s === bad ? (calc++, null) : M.timeoutStep(g, p, s)) });
    w.room = { gameState: { ...START, pendingPrizes: [1, 1] } }; for (const c of w.c) c.st.game = w.room.gameState;
    assert.deepEqual(M.actionResponsibility(w.room.gameState), [0, 1], '前置：雙方都有待辦');
    await w.run(15 * 60 + 60, [me]);   // 只有一個人的分頁開著：自己到時自己收，對手到時過緩衝代收
    const g = w.room.gameState; assert.equal(g.pendingPrizes[1 - bad], 0, `推得動的那一方要收尾（卡住：${bad}，開著的分頁：${me}）`); assert.equal(g.pendingPrizes[bad], 1);
    assert.equal(w.pushes, 1, '只寫一次'); const n = w.tries, k = calc; await w.run(30, [me]); assert.equal(w.tries, n, '不多發請求'); assert.ok(calc - k <= 1, '同一個盤面只試算一次，不可以每秒重算：' + (calc - k));
    const v = w.c[me].view(); assert.deepEqual([v.stalled[bad], v.stalled[1 - bad]], [true, false], '小視窗只對卡住的那一位顯示「請手動操作」');
  }
};
await t('B18 雙方同時有待辦、一方電腦推不動 ⇒ 不擋另一方；卡住的不重試', () => B.oneStuck(PAGE, mod));
await t('B1 時間到：由當事人自己的瀏覽器結束回合，只收一次，對手收到', () => B.owner(PAGE, mod));
await t('B2 當事人分頁不在：對手過 20 秒緩衝才代為收尾', () => B.proxy(PAGE, mod));
await t('B3 代收尾送達前當事人自己動了 ⇒ 不覆蓋', () => B.race(PAGE, mod));
await t('B4 雙方都用完額度、都不操作：對局仍一路往前走，不卡住', () => B.long(PAGE, mod));
await t('B5 網路斷線：隔幾秒重試、會解鎖、本機盤面不偷跑', () => B.offline(PAGE, mod));
await t('B6 沒有計時／沒對過時 ⇒ 不自動操作', () => B.idle(PAGE, mod));
await t('B8 最後一刻的操作推送很慢、對手已代為收尾：舊盤面蓋不掉房間，當事人立刻跟上', () => B.slowPush(PAGE, mod));
await t('B9 回合被電腦結束 ⇒ 開著的出招／借招視窗要關（自己收尾、對手代收尾兩條路）', () => B.pickers(PAGE, mod));
await t('B10 dispatch 閘：不是我的回合不可出招；只擋正在收尾的那一局；沒計時的對局不受影響', () => B.gate(PAGE));
await t('B11 收尾還在送時離開房間 ⇒ 不影響下一局', () => B.leave(PAGE, mod));
await t('B12 本機一直沒跟上 ⇒ 退避、重新訂閱', () => B.stuck(PAGE, mod));
await t('B13 一般休閒房不採信盤面上被塞進來的計時', () => B.foreign(PAGE, mod));
const G = {};
G.prize = (M) => {
  const base = endTurn(START, 15, T0 + MIN), ctx = { myPlayerIndex: 0, roomLastUndoApplyAt: 0, lastSeenUndoApplyAt: 0 };
  const local = { ...localWork(base, 5), pendingPrizes: [1, 1] };
  const auto = mod.sealRankedAuto({ ...base, pendingPrizes: [0, 0] }, { ...base, pendingPrizes: [0, 0] }, 15, T0 + 2 * MIN);
  const d = M.resolveRoomUpdate(local, auto, ctx);
  assert.equal(d.kind, 'adopt', '代為取完獎賞 ⇒ 直接採用，不可走「我方側保留本機」的合併'); assert.equal(d.game, auto);
  assert.equal(M.resolveRoomUpdate(auto, { ...local, log: [...local.log, ...local.log] }, ctx).kind, 'reject', '收尾前的舊快照拒收');
  assert.equal(M.shouldSkipStalePush(local, auto), true); assert.equal(M.shouldSkipStalePush(localWork(auto, 1), auto), false, '收尾之後的操作照常推送');
  const noClk = (g) => { const { rankedClock, ...x } = g; return x; };
  assert.equal(M.shouldSkipStalePush(noClk(localWork(base, 1)), noClk(base)), false, '沒有計時的對局不受影響');
};
G.winSlow = (M) => {
  const ctx = { myPlayerIndex: 0, roomLastUndoApplyAt: 0, lastSeenUndoApplyAt: 0 };
  const base = endTurn(START, 15, T0 + MIN), auto = mod.sealRankedAuto(base, base, 15, T0 + 2 * MIN);
  const iWon = { ...localWork(base, 9), phase: 'game-over', winner: 0 };
  assert.equal(M.resolveRoomUpdate(iWon, auto, ctx).kind, 'adopt', '致勝一擊沒寫進房間、房間還在打 ⇒ 不可停在自己的勝利畫面');
  assert.equal(M.resolveRoomUpdate(iWon, base, ctx).kind, 'reject', '次數相同（自己的回音）⇒ 結束畫面照舊受保護');
  assert.equal(M.resolveRoomUpdate(auto, { ...auto, phase: 'game-over', winner: 1 }, ctx).kind, 'adopt', '房間真的結束 ⇒ 照常採用');
};
G.mergeClock = (M) => {
  const g = endTurn(START, 15, T0 + MIN);
  const local = { ...localWork(g, 1), pendingPrizes: [1, 1] }, inc = { ...g, pendingPrizes: [1, 0], players: [g.players[0], { ...g.players[1], prizes: g.players[1].prizes.slice(1) }], rankedClock: { ...g.rankedClock, spent: [MIN, 2 * MIN] } };
  const ctx = { myPlayerIndex: 0, roomLastUndoApplyAt: 0, lastSeenUndoApplyAt: 0 };
  const d = M.resolveRoomUpdate(local, inc, ctx);
  assert.equal(d.kind, 'merge-prize', '前置'); assert.deepEqual(d.game.rankedClock.spent, [MIN, 2 * MIN], '合併時不可漏掉對手剛結算的時間');
  // 雙方都在取獎賞：對手在 2 分鐘時結算 ⇒ 合併後再過 1 分鐘，我只能多 1 分鐘（不可把 1～2 分鐘那段扣兩次）
  const both = { ...g.rankedClock, actors: [0, 1], turnKey: mod.actionTurnKey(local) };
  const L2 = { ...local, rankedClock: { ...both, at: T0 + MIN, spent: [MIN, MIN] } }, I2 = { ...inc, rankedClock: { ...both, at: T0 + 2 * MIN, spent: [2 * MIN, 2 * MIN] } };
  const m2 = M.resolveRoomUpdate(L2, I2, ctx).game;
  assert.equal(mod.rankedClockView({ ...m2, pendingPrizes: [1, 1] }, 15, T0 + 3 * MIN).spent[0], 3 * MIN);
};
await t('B14 推送／接收判準：自動收尾之後才是最新；沒有計時的對局不受影響', () => G.prize(mod));
await t('B15 取獎賞合併時雙方已用時間取較大值', () => G.mergeClock(mod));
await t('B17 致勝一擊送太慢、房間已被收尾且還在打 ⇒ 回到對局，不停在勝利畫面', () => G.winSlow(mod));
await t('B16 條件推送用真的 oracleTx 跑：不符 ⇒ 只讀不寫；409 後重新判斷；符合 ⇒ 寫一次', async () => {
  const RO = rd('src/lib/game/room-oracle.ts');
  const js = transformSync(cut(RO, 'async function oracleTx(', '/**\n * ⭐⭐⭐v6.265') + cut(RO, 'export async function pushGameStateIf', '// <<< v6745-push-if').replace('export ', ''), { loader: 'ts' }).code;
  const run = async (seq, ok) => {
    let get = 0, put = 0; const wrote = [];
    const f = new Function('oracleGetRoom', 'oracleUpsertRoom', 'isOracleTimeout', 'isOracleUploadBudgetTimeout', 'TX_TIMEOUT_RETRY_MAX', js + '\nreturn pushGameStateIf;')(
      async () => ({ _version: get, gameState: { n: seq[Math.min(get++, seq.length - 1)] } }), async (_c, d) => { put++; if (put < seq.length) return { conflict: true }; wrote.push(d); return { ok: true, room: d }; }, () => false, () => false, 1);
    return { r: await f('rk12', { phase: 'playing', n: 'NEW' }, ok), get, put, wrote };
  };
  assert.deepEqual(await run(['x'], () => false), { r: false, get: 1, put: 0, wrote: [] });
  const c = await run(['ok', 'changed'], (g) => g.n === 'ok'); assert.equal(c.r, false); assert.equal(c.put, 1, '第二輪判斷不符 ⇒ 不再寫'); assert.equal(c.wrote.length, 0);
  const d = await run(['ok'], () => true); assert.equal(d.r, true); assert.equal(d.wrote[0].gameState.n, 'NEW');
});
await t('B7 畫面投影：每秒倒數、用的是同一個小視窗的資料形狀', async () => {
  const w = world(PAGE, mod); await w.run(60);
  const v = w.c[0].view(); assert.equal(v.spent[0], MIN); assert.equal(v.minutes, 15); assert.deepEqual(v.actors, [0]);
});

console.log('C 伺服器');
const cfgWith = (x) => ({ ...CFG_OPEN, config: { ...CFG_OPEN.config, ...x } });
const C = {};
C.cfg = async (S) => {
  const L = loadRanked(S, { rankedConfig: [CFG_OPEN], rankedSeasons: [SEASON] });
  const adm = { uid: 'ad', email: 'admin@x.com' };
  const save = async (config) => (await L.callAs(adm, 'POST /api/admin/ranked/config', { config })).body.config;
  let c = await save({}); assert.equal(c.clockEnabled, false, '預設關'); assert.equal(c.clockMinutes, 15);
  c = await save({ clockEnabled: true, clockMinutes: 999 }); assert.equal(c.clockEnabled, true); assert.equal(c.clockMinutes, 120);
  c = await save({ clockMinutes: 0 }); assert.equal(c.clockMinutes, 1); c = await save({ clockMinutes: 'x', clockEnabled: 'yes' }); assert.equal(c.clockMinutes, 15); assert.equal(c.clockEnabled, false);
};
async function pairUp(S, cfg) {
  const L = loadRanked(S, { rankedConfig: [cfg], rankedSeasons: [SEASON], rooms: [{ _id: 'RK12', status: 'lobby', createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, {}] }] });
  for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, '10.0.0.' + n);
  const m = [...L.api._rqMatches.values()][0]; assert.ok(m, '前置：要配對成功');
  for (const n of [1, 2]) await L.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  const host = m.a.email === 'p1@x.com' ? 1 : 2;
  L.data.rooms[0].seats[0].email = 'p' + host + '@x.com';
  const r = await L.callAs(U(host), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  return L.data.rankedPairings[0];
}
C.freeze = async (S) => {
  assert.equal((await pairUp(S, cfgWith({ clockEnabled: true, clockMinutes: 20 }))).clockMin, 20);
  assert.equal((await pairUp(S, cfgWith({ clockEnabled: false, clockMinutes: 20 }))).clockMin, 0, '沒開 ⇒ 0');
};
C.bind = async (S) => {
  const go = async (over) => { const L = loadRanked(S, { rankedConfig: [cfgWith({ clockEnabled: true, clockMinutes: 99 })], rankedSeasons: [SEASON], rankedPairings: [PAIRING(over)], rooms: [ROOM({ status: 'playing' }, { phase: 'playing' })] });
    const r = await L.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' }); assert.equal(r.code, 200, JSON.stringify(r.body)); return r.body.clockMin; };
  assert.equal(await go({ clockMin: 15 }), 15, '用配對時記下的分鐘數，不是現在的設定');
  assert.equal(await go({}), 0, '舊配對沒有這個欄位 ⇒ 不計時');
};
await t('C1 設定：預設關、15 分鐘、夾在 1～120', () => C.cfg(SRC));
await t('C2 配對當下凍結分鐘數（沒開 ⇒ 0）', () => C.freeze(SRC));
await t('C3 開局登記帶回配對的分鐘數；中途改設定不影響', () => C.bind(SRC));

console.log('D 接線');
await t('D1 對戰頁：dispatch 每一手結算、收尾中不接受操作、同一個小視窗', () => {
  assert.ok(PAGE.includes('if (rkClockOn && newState !== prevState && getServerClockOffsetMs() !== null) newState = stampRankedClock(prevState, newState, rkClockMin, gameClockNow(), mySeatIdx as 0 | 1);\n    game = newState;'));
  assert.ok(PAGE.indexOf('// >>> v6745-dispatch-gate') < PAGE.indexOf('const prevState = game;') && PAGE.includes('$effect(() => { void rkClockOn; void game; untrack(rkClockCloseStale); });')); assert.ok(PAGE.includes('<PlayerClockNotice clock={rkClock} seat={mySeatIdx} now={timerNow} />'));
  assert.ok(PAGE.includes('if (b.ok) { rkClockFor = { room: code, game: b.gameId, min: b.clockMin }; return; }'));
});
await t('D2 零新增請求：計時區塊裡只有自動收尾那一次寫入，以及連續被拒 3 次後的重新訂閱', () => {
  const blk = cut(PAGE, '  // >>> v6745-ranked-clock', '  // <<< v6745-ranked-clock');
  assert.equal((blk.match(/pushGameStateIf\(/g) || []).length, 1); assert.ok(!/fetch\(|ranked(Status|Bind|Report)\(|oracleGet/.test(blk)); assert.equal((blk.match(/subscribeRoom\(/g) || []).length, 1); assert.ok(blk.includes('retry.rejects >= 3 && rkClockGame === id && !_unpushedState && _pushInFlightMarks.length <= 1'));
});
await t('D3 「走一步」只有一份：錦標賽執行器與積分賽都用 timeoutStep', () => {
  const rt = rd('src/lib/tournament/player-clock-runtime.ts');
  assert.ok(rt.includes('timeoutStep(room.gameState, deps.pool, seat)') && !rt.includes('applyAction('));
});
await t('D4 條件推送：在寫入交易裡判斷、不符不寫（兩個後端都有）', () => {
  for (const f of ['room-oracle.ts', 'room.ts']) { const b = cut(rd('src/lib/game/' + f), '// >>> v6745-push-if', '// <<< v6745-push-if'); assert.ok(/if \(!ok\(/.test(b), f); }
  assert.ok(cut(rd('src/lib/game/room-oracle.ts'), '// >>> v6745-push-if', '// <<< v6745-push-if').includes('throw SKIP'), 'Oracle：不符要中止交易，不可把整間房原樣再寫一次');
});
await t('D5 admin 設定頁有開關與分鐘數', () => { const a = rd('oracle-admin/admin.html'); assert.ok(a.includes("['clockEnabled',") && /\['clockMinutes',[^\]]*,1,120,1\]/.test(a)); });

console.log('E 突變與 HEAD-FAIL');
await t('E1 伺服器：v6.744 沒有這些欄位', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6745 E1', '由 E2 突變涵蓋'); return; }
  const r = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(r.ok);
  for (const k of ['cfg', 'freeze', 'bind']) await assert.rejects(() => C[k](r.out.replace(/\r\n/g, '\n')), k);
});
await t('E2 每個突變都要翻紅', async () => {
  const alive = [];
  const mut = async (name, src, from, to, run) => {
    assert.equal(src.split(from).length - 1, 1, '突變錨點不唯一：' + name);
    try { await run(src.replace(from, () => to)); alive.push(name); } catch { /* 預期翻紅 */ }
  };
  await mut('登記回現在的設定', SRC, 'clockMin: Number.isInteger(p.clockMin) ? p.clockMin : 0 });', 'clockMin: _rkCfgCache.clockMinutes });', C.bind);
  await mut('關閉時仍計時', SRC, 'clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0,', 'clockMin: cfgR.clockMinutes,', C.freeze);
  await mut('預設開', SRC, 'out.clockEnabled = r.clockEnabled === true;', 'out.clockEnabled = r.clockEnabled !== false;', C.cfg);
  await mut('寫入不看房間現況', PAGE, '(cur) => rankedAutoPushOk(cur, g, seat === me)', '(cur) => true', (P) => B.race(P, mod));
  await mut('失敗不退避', PAGE, 'retry.at = Date.now() + 5000;', '', (P) => B.offline(P, mod));
  await mut('不看有沒有對時', PAGE, 'if (getServerClockOffsetMs() === null) return;', '', (P) => B.idle(P, mod));
  await mut('失敗後不解鎖', PAGE, "finally { _endPushTrack(mark); if (rkClockBusy === id) rkClockBusy = ''; }", 'finally { _endPushTrack(mark); }', (P) => B.offline(P, mod));
  await mut('不關過期視窗', PAGE, 'preAttackDiscard = null; copyAttackPicker = null; attackListPicker = null;', '', (P) => B.pickers(P, mod));
  await mut('不看輪到誰就收招式', PAGE, " || ((action.type === 'ATTACK' || action.type === 'END_TURN') && game.activePlayerIndex !== mySeatIdx)", '', B.gate);
  await mut('收尾旗標不分對局', PAGE, '    if (rkClockOn && (rkClockBusy === rkClockGame ||', "    if (rkClockOn && (rkClockBusy !== '' ||", B.gate);
  await mut('被拒不退避', PAGE, 'retry.at = Date.now() + (retry.rejects >= 3 ? 15000 : 1500);', '', (P) => B.stuck(P, mod));
  await mut('v6.745 的寫法：一方卡住就全停', PAGE, 'if (seat === null) return;', 'if (seat === null || rkClockStalled?.key === rkBoardKey(g)) return;', (P) => B.oneStuck(P, mod));
  await mut('卡住的座位互相覆蓋', PAGE, 'seats: [st[0] || seat === 0, st[1] || seat === 1]', 'seats: [true, true]', (P) => B.oneStuck(P, mod));
  await mut('不告訴判準誰卡住', PAGE, 'me, rkClockProxied, rkStalledSeats(g));', 'me, rkClockProxied);', (P) => B.oneStuck(P, mod));
  await mut('休閒房也採信盤面計時', PAGE, '(rkRoomCode === roomCode || roomData?.autoMatch === true) && ', '', (P) => B.foreign(P, mod));
  // 純函式模組的突變：重新打包
  const CK = rd('src/lib/ranked/ranked-clock.ts');
  const { build } = await import('esbuild');
  const modMut = async (name, from, to, run) => {
    assert.equal(CK.split(from).length - 1, 1, '突變錨點不唯一：' + name);
    const o = await build({ stdin: { contents: CK.replace(from, () => to), resolveDir: join(ROOT, 'src/lib/ranked'), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', alias: { $lib: join(ROOT, 'src/lib') } });
    const M = { ...mod, ...(await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64'))) };
    try { await run(M); alive.push(name); } catch { /* 預期翻紅 */ }
  };
  // 推送／接收判準的突變（引擎用替身：這幾條不會走到）
  const SG = rd('src/lib/game/sync-guards.ts');
  const sgMut = async (name, from, to, run) => {
    assert.equal(SG.split(from).length - 1, 1, '突變錨點不唯一：' + name);
    const o = await build({ stdin: { contents: SG.replace(from, () => to), resolveDir: join(ROOT, 'src/lib/game'), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node',
      plugins: [{ name: 'stub', setup(b) { b.onResolve({ filter: /^\.\/engine$/ }, () => ({ path: 'engine', namespace: 's' })); b.onLoad({ filter: /.*/, namespace: 's' }, () => ({ contents: 'export const tryAdvanceToPlaying=(x)=>x, effectiveOpeningDone=()=>[true,true], ensureOpeningFinalized=(x)=>x;' })); } }] });
    const M = { ...mod, ...(await import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64'))) };
    try { await run(M); alive.push(name); } catch { /* 預期翻紅 */ }
  };
  await sgMut('推送端不看收尾次數', '  if (autoStepCount(incoming) < autoStepCount(current)) return true;\n', '', (M) => B.slowPush(PAGE, M));
  await sgMut('收端不改用收尾後的盤面', "    if (ia > la) return { kind: 'adopt', game: incoming };\n", '', (M) => B.slowPush(PAGE, M));
  await sgMut('結束畫面不讓路', "if (local && (local.phase === 'playing' || local.phase === 'game-over')) {\n    const la", "if (local && local.phase === 'playing') {\n    const la", G.winSlow);
  await sgMut('合併時 at 不成對', 'const late = b.at > a.at ? b : a;', 'const late = a;', G.mergeClock);
  await sgMut('收端不拒收尾前的快照', "    if (ia < la && local.phase === 'playing' && incoming.phase === 'playing') return { kind: 'reject', reason: 'before-auto-step' };\n", '', G.prize);
  await sgMut('合併漏算對手時間', "game: mergeRankedClock(merged, local, incoming)", 'game: merged', G.mergeClock);
  await modMut('沒有緩衝時間', 'RANKED_PROXY_GRACE_MS = 20_000', 'RANKED_PROXY_GRACE_MS = 0', (M) => B.proxy(PAGE, M));
  await modMut('不補結算舊版對手', 'if (c.turnKey !== actionTurnKey(g)) return advancePlayerClock(c, g, policyOf(min), Math.max(c.at, turnStart));', '', A.oldOpp);
  await modMut('盤面上的分鐘數優先', 'return parseRankedClockMinutes(minutes) || stored(g)?.minutes || 0;', 'return stored(g)?.minutes || parseRankedClockMinutes(minutes) || 0;', A.garbage);
  await modMut('不給 30 秒', 'c.minutes * 60_000 - c.spent[seat]) + QUICK_TURN_MS);', 'c.minutes * 60_000 - c.spent[seat]));', (M) => B.owner(PAGE, M));
  await modMut('卡住的對手照挑', 'now >= his + grace && !stalled[opp]', 'now >= his + grace', (M) => B.oneStuck(PAGE, M));
  await modMut('卡住的自己照挑', 'now >= mine && !stalled[mySeat]', 'now >= mine', (M) => B.oneStuck(PAGE, M));
  await modMut('沒計時也寫', "  if (!min) return next;\n", '', A.off);
  assert.deepEqual(alive, []);
});

console.log(`\n=== v6.745：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
