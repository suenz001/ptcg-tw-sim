#!/usr/bin/env node
// ⭐ AI 練習場：評估電池（拿一副受測牌組，依序打 battery.json 裡的每一副對手）
//
// 用法：
//   node scripts/sim/sim-battery.mjs --deck 胡地 --games 500 --opp-ai 1fbd3095 --out out/battery-before
//   （改完 AI 後同樣指令換 --out out/battery-after，再用 sim-compare.mjs 比）
//
// 參數：
//   --deck       受測牌組（同 sim-batch 的 --a：預組名稱、id 或牌表檔）
//   --opp-ai     對手那一側的 AI 版本（commit），**必填**：改前改後都要釘同一版，否則分不出是誰變強
//   --games      每個對局的場數（預設 500；先後攻各半，要偶數）
//   --seed       種子起點（預設 1；改前改後要一樣）
//   --out        輸出資料夾（每個對局一個子資料夾）
//   --battery    題庫檔（預設 scripts/sim/battery.json）
//   --jobs       同時跑幾個對局（預設 CPU 核心數 − 1，至少 1）
// 只是依序呼叫 sim-batch.mjs；不連網、不改 repo 任何檔案。
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve as pResolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const die = (m) => { console.error('❌ ' + m); process.exit(1); };
const OPP = arg('--opp-ai');
const GAMES = arg('--games', '500'), SEED = arg('--seed', '1');
const JOBS = Number(arg('--jobs', Math.max(1, cpus().length - 1)));
if (!arg('--deck') || !arg('--out')) die('要給 --deck 與 --out');
if (!Number.isInteger(JOBS) || JOBS < 1) die('--jobs 要是 1 以上的整數');
// 子程序在 repo 根目錄執行 ⇒ 相對路徑先依「你下指令的位置」轉成絕對路徑，兩邊才會指到同一個地方
const OUT = pResolve(arg('--out'));
const DECK = existsSync(pResolve(arg('--deck'))) ? pResolve(arg('--deck')) : arg('--deck');
if (!OPP || OPP === 'same') die('--opp-ai 必填，而且要是固定的 commit（例：--opp-ai 1fbd3095）；改前改後用同一版');
const BAT = pResolve(arg('--battery', join(ROOT, 'scripts/sim/battery.json')));
const bat = JSON.parse(readFileSync(BAT, 'utf8'));
// 題庫裡寫成相對路徑的牌表檔 ⇒ 以題庫檔所在的位置為準
const deckOf = (o) => (/[\\/]|\.txt$/.test(o.deck) ? pResolve(join(BAT, '..'), o.deck) : o.deck);
mkdirSync(OUT, { recursive: true });
console.log(`評估電池 ${bat.version}：${DECK} 對 ${bat.opponents.length} 副對手，各 ${GAMES} 場，對手 AI ${OPP}，同時 ${JOBS} 個`);

const queue = [...bat.opponents];
let failed = 0;
function runOne(o) {
  return new Promise((res) => {
    const args = [join(ROOT, 'scripts/sim/sim-batch.mjs'), '--a', DECK, '--b', deckOf(o), '--games', GAMES, '--seed', SEED,
      '--opp-ai', OPP, '--out', join(OUT, o.key)];
    const p = spawn(process.execPath, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });   // sim-batch 的錯誤訊息（牌組找不到、參數錯）寫在這裡
    p.on('close', (code) => {
      if (code) { failed++; console.log(`❌ ${o.key}（${o.deck}）失敗 exit=${code}\n${(out + err).slice(-800)}`); }
      else console.log(`✅ ${o.key}（${o.deck}）\n` + out.split('\n').filter((l) => /全部|未分出/.test(l)).join('\n'));
      res();
    });
  });
}
await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => { while (queue.length) await runOne(queue.shift()); }));
console.log(failed ? `\n❌ ${failed} 個對局失敗` : `\n全部完成：結果在 ${OUT}/<對局>/summary.json`);
process.exit(failed ? 1 : 0);
