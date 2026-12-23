#!/usr/bin/env node
// v6.751 守衛（前端／引擎）：A 先後攻「隨機」真的隨機　B 計時中對手連續 3 個回合由電腦收尾 ⇒ 可以宣告棄權獲勝
//   站長 2026-12-22：「先後攻選「隨機」要改成真的隨機」「（連續代收 3 次就出現判定獲勝鈕）同意放進下一版」
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'bd890f00a933e53cd410b19629f894b7400f7774';   // v6.750
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 400)); fail++; } }

const ENG = rd('src/lib/game/engine.ts'), CLK = rd('src/lib/ranked/ranked-clock.ts'), PAGE = rd('src/routes/game/+page.svelte');
// ── A：把決定先後攻那一段原文抽出來跑（給固定的亂數序列，窮舉） ──
const pickFn = (src) => {
  const i = src.indexOf('  let firstPlayerIdx: 0 | 1;'), j = src.indexOf('  // ⭐⭐⭐v6.214③', i); assert.ok(i > 0 && j > i, '抽不到先後攻那一段');
  const js = src.slice(i, j).replace(/: 0 \| 1 \| null| as 0 \| 1|: 0 \| 1|: 'first' \| 'second' \| null/g, '');
  return new Function('options', 'Math', js + "\nreturn { first: firstPlayerIdx, winner: coinWinnerIdx, random: typeof randomPick !== 'undefined' && randomPick };");
};
const P = ['random', 'first', 'second', 'opponent'];
/** 亂數只看「< 0.5」⇒ 兩次擲幣共 4 種等機率結果，直接窮舉算出 P1 先攻的機率。 */
const prob = (f, a, b) => { let n = 0; for (const x of [0.1, 0.9]) for (const y of [0.1, 0.9]) { const q = [x, y]; const r = f({ firstChoicePreferences: [a, b] }, { random: () => q.shift() ?? 0.1 }); n += r.first === 0 ? 1 : 0; } return n / 4; };
const A = (src) => {
  const f = pickFn(src);
  const want = (a, b) => {   // 規則：擲贏的人決定；隨機＝再抽一次；對手決定＝看對手，對手沒指定也再抽一次
    const dec = (w, l) => (w === 'first' ? 1 : w === 'second' ? 0 : w === 'random' ? 0.5 : l === 'first' ? 0 : l === 'second' ? 1 : 0.5);   // 擲贏的人先攻的機率
    return (dec(a, b) + (1 - dec(b, a))) / 2;
  };
  for (const a of P) for (const b of P) assert.equal(prob(f, a, b), want(a, b), `P1=${a}、P2=${b} 時 P1 先攻的機率`);
  assert.equal(prob(f, 'random', 'second'), 0.75, '選隨機的人對上選後攻：以前 100% 先攻');
  assert.equal(f({ firstPlayerOverride: 1 }, Math).first, 1); assert.equal(f({ firstChoicePreferences: ['random', 'random'] }, { random: () => 0.1 }).random, true); assert.equal(f({ firstChoicePreferences: ['first', 'first'] }, { random: () => 0.1 }).random, false);
};
await t('A1 16 種組合的先攻機率都符合規則；選隨機＝再抽一次', () => A(ENG));
await t('A2 對戰紀錄寫得出是玩家選的還是隨機決定的', () => { assert.ok(ENG.includes("獲勝，${randomPick ? '隨機決定' : '選擇'}${choseFirst ? '先攻' : '後攻'}`, null);")); });

// ── B：連續代收尾 ──
const bundle = async (clk = CLK) => {
  const o = await build({ stdin: { contents: "export * from './src/lib/ranked/ranked-clock';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
    plugins: [{ name: 'c', setup(b) { b.onLoad({ filter: /ranked-clock\.ts$/ }, (a) => ({ contents: clk, loader: 'ts', resolveDir: dirname(a.path) })); } }] });
  return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64'));
};
const T0 = 1_800_000_000_000;
const G = (turn, active) => ({ id: 'g', phase: 'playing', turn, activePlayerIndex: active, gameStartTime: T0, currentTurnStartTime: T0, log: [], pendingPrizes: [0, 0], players: [{ active: {}, bench: [] }, { active: {}, bench: [] }] });
/** 雙方輪流：how(回合, 座位) ＝ 'self' 自己結束、'auto' 電腦收尾、'act+auto' 自己動過一手但逾時、'old' 舊版網頁自己結束（不帶 by）。先攻是座位 0。 */
const play = (M, turns, how) => {
  let g = G(1, 0), now = T0; const seen = [];
  g = M.stampRankedClock(g, g, 15, now);
  for (let k = 0; k < turns * 2; k++) {
    const seat = k % 2, turn = 1 + (k >> 1), h = how(turn, seat); now += 1000;
    seen.push({ turn, seat, away: M.rankedSeatAway(g, 1), run: M.rankedIdleRun(g, 1) });
    const next = { ...G(seat === 1 ? turn + 1 : turn, 1 - seat), rankedClock: g.rankedClock };
    if (h === 'act+auto') g = M.stampRankedClock(g, { ...g }, 15, now, seat);
    if (h.endsWith('auto')) { g = { ...M.sealRankedAuto(g, { ...g }, 15, now, seat) }; g = M.sealRankedAuto(g, next, 15, now, seat); }   // 同一個半回合分兩步收尾
    else g = M.stampRankedClock(g, next, 15, now, h === 'old' ? undefined : seat);
  }
  return { g, seen, at: (turn, seat) => seen.find((x) => x.turn === turn && x.seat === seat) };
};
const B = {};
B.three = (M) => { const r = play(M, 6, (_, s) => (s === 1 ? 'auto' : 'self')); assert.deepEqual([2, 3, 4, 5].map((n) => r.at(n, 1).run), [1, 2, 3, 4], '一個回合分好幾步收尾只算一次'); assert.deepEqual([3, 4].map((n) => r.at(n, 1).away), [false, true], '連續 3 個回合之後才算離開'); assert.equal(M.rankedIdleRun(r.g, 0), 0, '在場的那一位不受影響'); };
B.back = (M) => { const r = play(M, 8, (n, s) => (s === 1 ? (n === 4 ? 'self' : 'auto') : 'self')); assert.equal(r.at(4, 1).away, true); assert.equal(r.at(5, 1).run, 0, '自己動過一次就歸零'); assert.equal(r.at(7, 1).away, false); assert.equal(r.at(8, 1).away, true); };
B.slow = (M) => { const r = play(M, 8, (_, s) => (s === 1 ? 'act+auto' : 'self')); assert.ok(r.seen.every((x) => !x.away), '每回合都有在操作、只是來不及 ⇒ 不是離開'); };
B.old = (M) => { const r = play(M, 8, (n, s) => (s === 1 ? (n <= 3 ? 'auto' : 'old') : 'self')); assert.equal(r.at(4, 1).away, true); assert.equal(r.at(5, 1).away, false, '對手是舊版網頁（不會歸零）但自己結束了回合 ⇒ 不算連續'); };
B.bad = (M) => { for (const idle of [null, 5, { run: ['9', 9], key: ['a', 'b'] }, { run: [9, 9] }]) assert.equal(M.rankedSeatAway({ ...G(5, 1), rankedClock: { idle } }, 1), false, '壞資料當作沒有'); assert.equal(M.rankedSeatAway(null, 1), false); assert.equal(M.rankedSeatAway(G(9, 1), 1), false, '沒有計時的對局永遠不會'); };
const mod = await bundle();
await t('B1 連續 3 個自己的回合由電腦收尾 ⇒ 算離開', () => B.three(mod));
await t('B2 自己動過一次 ⇒ 重新算', () => B.back(mod));
await t('B3 有在操作只是超時 ⇒ 不算離開', () => B.slow(mod));
await t('B4 對手是舊版網頁也不會誤判', () => B.old(mod));
await t('B5 壞資料、沒計時 ⇒ 不影響', () => B.bad(mod));
const page = (src) => {
  assert.ok(src.includes('sealRankedAuto(g, step, rkClockMin, gameClockNow(), seat);') && src.includes('gameClockNow(), mySeatIdx as 0 | 1);'), '收尾與自己的操作都要記座位');
  const d = src.match(/const rkAwayWarn = \$derived\((.*)\);/)[1]; const f = new Function('rkOppAway', 'timerNow', 'isWaitingOnOpponent', 'game', 'mySeatIdx', '_lastActionAt', 'RANKED_AWAY_WAIT_MS', 'Date', 'return ' + d);
  const run = (away, waiting, ago) => f(away, 1, () => waiting, {}, 0, 0, 15000, { now: () => ago }); assert.deepEqual([run(true, true, 15000), run(true, true, 14000), run(true, false, 99999), run(false, true, 99999)], [true, false, false, false], '要輪到對手、而且這個回合已等 15 秒');
  assert.ok(src.includes('{#if ((oppInactivityWarn && !rkGame) || rkAwayWarn) && (game?.phase')); assert.ok(src.includes('const rkOppAway = $derived(rkClockOn && rankedSeatAway(game,'), '只有計時中的積分賽'); assert.ok(src.includes('{#if rkOppAway}對手連續 {RANKED_AWAY_TURNS} 個回合都沒有操作，由系統代為結束。'));
};
await t('B6 對戰頁：輪到對手、等 15 秒就出現；確認視窗說明原因；休閒的 3 分鐘判斷不動', () => { page(PAGE); assert.ok(PAGE.includes('      oppInactivityWarn = (Date.now() - _lastActionAt) >= thresholdMs;\n')); });

await t('C1 HEAD-FAIL：v6.750', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6751 C1', '由 C2 突變涵蓋'); return; }
  const g = (p) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return norm(r.out); };
  assert.throws(() => A(g('src/lib/game/engine.ts'))); assert.throws(() => page(g('src/routes/game/+page.svelte')));
});
await t('C2 突變都要翻紅', async () => {
  const alive = []; const one = (s, a) => assert.equal(s.split(a).length - 1, 1, '突變錨點不唯一：' + a.slice(0, 60));
  { const a = '      firstPlayerIdx = Math.random() < 0.5 ? 0 : 1;\n      randomPick = true;'; one(ENG, a); try { A(ENG.replace(a, () => '      firstPlayerIdx = coinWinnerIdx;\n      randomPick = true;')); alive.push('隨機不再抽'); } catch { /* 預期 */ } }
  { const a = 'else { firstPlayerIdx = Math.random() < 0.5 ? 0 : 1; randomPick = true; }'; one(ENG, a); try { A(ENG.replace(a, () => 'else firstPlayerIdx = coinWinnerIdx;')); alive.push('對手決定碰上隨機不再抽'); } catch { /* 預期 */ } }
  for (const [name, a, b, k] of [['每一步都算一次', ' && idle.key[seat] !== key', '', 'three'], ['自己動了不歸零', 'idle.run[by] = 0; idle.key[by] = \'\';', '', 'slow'], ['不看是不是連續', 'last >= 0 && last >= g.turn - 1 ? i.run[seat] : 0', 'i.run[seat]', 'old'], ['2 次就算', 'RANKED_AWAY_TURNS = 3', 'RANKED_AWAY_TURNS = 2', 'three'], ['不檢查形狀', 'return i && pair(i.run, num) && pair(i.key, (x) => typeof x === \'string\') ?', 'return i ?', 'bad']]) {
    one(CLK, a); const M = await bundle(CLK.replace(a, () => b)); try { B[k](M); alive.push(name); } catch { /* 預期 */ } }
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.751（前端）：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
