#!/usr/bin/env node
// v6.766 守衛：積分賽定級後，每場加減用同一個標準（server v2.34／admin v2.05）。
//   站長 2026-12-26：「我覺得不應該因為打得多場就把分數增減調低 這樣等於在懲罰一直玩的玩家 這樣是錯的」；同意「基本分 30、分差影響四分之一」、可後台調。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { load } from './lib/ranked-player-harness-v6743.mjs';
import { CFG_OPEN, P, PAIRING, NOW, base } from './lib/ranked-harness-v6698.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'e69d75e5327a50c5b1e17399a8e661ed2e832b7d';   // v6.765
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const SRV = rd('oracle-admin/server_admin_patch.js'), ADM = rd('oracle-admin/admin.html');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
/** 打一場（真的結算程式碼），p1 贏＝0。回傳雙方加減與寫回資料庫的玩家。 */
async function play(src, a, b, winner = 0, config = {}) {
  const L = load(src, base({ rankedConfig: [{ _id: 'main', config: { ...CFG_OPEN.config, ...config } }], rankedPlayers: [P(1, a.rating, { peakTier: 5, ...a }), P(2, b.rating, { peakTier: 5, ...b })] }));
  const r = await L.api._rkApplyResult(PAIRING(), winner, { winReason: 'x', finalTurn: 5, gameId: 'g' }, await L.api._rkGetConfig(), NOW); assert.equal(r.scored, true);
  const p = [1, 2].map((n) => L.data.rankedPlayers.find((x) => x.email === 'p' + n + '@x.com')); return { d: [p[0].rating - a.rating, p[1].rating - b.rating].map((x) => Math.round(x * 100) / 100), p };
}
const old = { games: 200, rd: 40, vol: 0.06 }, fresh = { games: 5, rd: 150, vol: 0.09 }, near = (v, w, tol, m) => assert.ok(Math.abs(v - w) <= tol, (m || '') + '：' + v + ' ≠ ' + w);

const C = {
  /** 打 5 場和 200 場的人，遇到同樣的對手，加減完全一樣；也不受對手打過幾場影響。 */
  async same(src) {
    for (const [ra, rb] of [[1900, 1900], [1900, 1500], [1600, 1900]]) for (const w of [0, 1]) {
      const all = []; for (const me of [old, fresh, { games: 30, rd: 80, vol: 0.12 }]) for (const op of [old, fresh, { games: 0, rd: 350, vol: 0.06 }]) all.push((await play(src, { rating: ra, ...me }, { rating: rb, ...op }, w)).d[0]);
      assert.equal(new Set(all).size, 1, ra + ' 對 ' + rb + '：' + all.join('、'));
    }
  },
  /** 給站長看過的那張表；雙方都定級後，一方加多少另一方就扣多少。 */
  async table(src) {
    for (const [ra, rb, win, lose] of [[1900, 1900, 30, -30], [1900, 1700, 26, -34], [1900, 1500, 22, -38], [1600, 1900, 36, -24]]) {
      const a = await play(src, { rating: ra, ...old }, { rating: rb, ...fresh }, 0), b = await play(src, { rating: ra, ...old }, { rating: rb, ...fresh }, 1); near(a.d[0], win, 0.6, ra + ' 贏 ' + rb); near(b.d[0], lose, 0.6, ra + ' 輸 ' + rb); near(a.d[0] + a.d[1], 0, 0.02, '加減對稱'); near(b.d[0] + b.d[1], 0, 0.02, '加減對稱');
    }
  },
  /** 定級賽（打完這一場才算完成定級的第 5 場也是）照舊大幅加減；存回去的 RD 仍是 Glicko 的真值。 */
  async placement(src) {
    for (const g of [0, 4]) { const r = await play(src, { rating: 1500, games: g, rd: 350, vol: 0.06 }, { rating: 1500, ...old }); assert.ok(r.d[0] > 100, '定級第 ' + (g + 1) + ' 場 ' + r.d[0]); near(r.d[1], -30, 0.6, '對手已定級 ⇒ 照固定標準'); }
    const r = await play(src, { rating: 1700, ...fresh }, { rating: 1700, ...old }); near(r.d[0], 30, 0.6); assert.ok(r.p[0].rd < 150 && r.p[0].rd > 120, '' + r.p[0].rd); assert.ok(r.p[1].rd > 30 && r.p[1].rd < 45, '' + r.p[1].rd);
  },
  /** 後台可調、亂填會夾制；舊設定裡的 stableGain 不影響新的預設。 */
  async config(src) {
    const L = load(src, base()), s = async (o) => { L.data.rankedConfig = [{ _id: 'main', config: { ...CFG_OPEN.config, ...o } }]; const c = await L.api._rkGetConfig(true); return [c.baseGain, c.gapWeight]; };
    assert.deepEqual(await s({ stableGain: 20 }), [30, 25]); assert.deepEqual(await s({ baseGain: 1, gapWeight: -5 }), [5, 0]); assert.deepEqual(await s({ baseGain: 999, gapWeight: 999 }), [100, 100]); assert.deepEqual(await s({ baseGain: 'x', gapWeight: 'y' }), [30, 25]);
    const d = async (config, w = 0) => (await play(src, { rating: 1900, ...old }, { rating: 1500, ...old }, w, config)).d[0];
    near(await d({ gapWeight: 0 }), 30, 0.6, '0＝完全不看分差'); near(await d({ gapWeight: 0 }, 1), -30, 0.6); assert.ok((await d({ gapWeight: 100 })) < 10 && (await d({ gapWeight: 100 }, 1)) < -50, '100＝原本的公式'); near((await play(src, { rating: 1600, ...old }, { rating: 1600, ...old }, 0, { baseGain: 50 })).d[0], 50, 0.6); near((await play(src, { rating: 1600, ...old }, { rating: 1600, ...old }, 0, { baseGain: 100 })).d[0], 100, 1);
  },
};
await t('A 定級後加減與打過幾場無關（自己、對手都是）', () => C.same(SRV));
await t('B 加減分與給站長看過的表相同，雙方對稱', () => C.table(SRV));
await t('C 定級賽照舊大幅加減', () => C.placement(SRV));
await t('D 後台可調、亂填會夾制', () => C.config(SRV));
await t('E 後台有兩個設定、舊的那個拿掉', () => { for (const k of ["['baseGain','", "['gapWeight','", "'baseGain','loseGain','gapWeight','seasonResetRatio'"]) assert.ok(ADM.includes(k), k); assert.ok(!ADM.includes("'stableGain'") && !SRV.includes('cfg.stableGain')); });
await t('Y HEAD-FAIL：v6.765', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6766 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, 'oracle-admin/server_admin_patch.js'); assert.ok(b.ok); for (const k of Object.keys(C)) await assert.rejects(async () => C[k](normEol(b.out)), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRV.split(a).length - 1, 1, '錨點不唯一：' + name); try { await C[k](SRV.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  const flat = 'return _rkGlicko2({ rating: me, rd, vol }, { rating: me + (opp - me) * cfg.gapWeight / 100, rd, vol }, score).rating;';
  await mut('分差照原本算', flat, 'return _rkGlicko2({ rating: me, rd, vol }, { rating: opp, rd, vol }, score).rating;', 'table'); await mut('定級中也用固定', '_rkIsPlacement(cfg, p.games) ? x.rating : _rkFlatRating(', 'false ? x.rating : _rkFlatRating(', 'placement'); await mut('定級後照舊', '_rkIsPlacement(cfg, p.games) ? x.rating : _rkFlatRating(cfg, p.rating, o.rating, score)', 'x.rating', 'same'); await mut('看對手有沒有定級', 'const rating = _rkIsPlacement(cfg, p.games) ?', 'const rating = _rkIsPlacement(cfg, o.games) || _rkIsPlacement(cfg, p.games) ?', 'same');
  await mut('雙方勝負弄反', 'score = winnerIdx === i ? 1 : 0, x', 'score = winnerIdx === i ? 0 : 1, x', 'table'); await mut('第 6 場還算定級', "(Number(games) || 0) < cfg.placementGames;", "(Number(games) || 0) <= cfg.placementGames;", 'same');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.766（定級後固定加減）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
