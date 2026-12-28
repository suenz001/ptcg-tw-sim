// v6.772 CI 分片：四份的聯集＝整條 npm test 鏈（一支不少、不重複、順序不亂），分得平均，任何一支紅就整份紅，deploy.yml 接線正確。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitChain, runShard } from './ci-shard.mjs';
import { parseChain } from './lib/chain-parse.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHAIN = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts.test, SEC = JSON.parse(readFileSync(join(ROOT, 'scripts/lib/ci-durations.json'), 'utf8'));
let pass = 0, fail = 0; const t = (n, f) => { try { f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + (e.stack || e)); } };
t('A 每一種份數，聯集都等於整條鏈、不重複、每份內順序不變', () => {
  const all = parseChain(CHAIN).uniq; assert.ok(all.length > 1000);
  for (const n of [1, 2, 4, 7]) { const parts = splitChain(CHAIN, n, SEC); assert.equal(parts.length, n); assert.deepEqual(parts.flat().sort(), [...all].sort()); for (const p of parts) assert.deepEqual(p, all.filter((s) => p.includes(s))); }
});
t('B 分得平均：最久的一份不超過平均的 1.15 倍；耗時表裡的檔都還在鏈上', () => {
  const w = splitChain(CHAIN, 4, SEC).map((p) => p.reduce((a, s) => a + (SEC[s.split('/').pop()] ?? 5), 0)); assert.ok(Math.max(...w) <= 1.15 * w.reduce((a, b) => a + b) / 4, w.join('/'));
  for (const k of Object.keys(SEC)) assert.ok(CHAIN.includes('scripts/' + k), k);
});
t('C 看不懂的步驟 ⇒ 直接失敗，不可以靜默少跑', () => { assert.throws(() => splitChain('node scripts/a.mjs && FOO=1 node scripts/b.mjs', 2)); assert.throws(() => splitChain('', 4)); });
t('D 有一支紅 ⇒ 整份紅，而且後面的照跑', () => { const ran = []; const bad = runShard(['a', 'b', 'c'], (s) => { ran.push(s); return s === 'b' ? 1 : 0; }, () => {}); assert.deepEqual(ran, ['a', 'b', 'c']); assert.deepEqual(bad, ['b']); assert.deepEqual(runShard(['a'], () => 'SIGKILL', () => {}), ['a']); });
t('E deploy.yml：矩陣份數和指令一致、deploy 要等 test 全綠', () => {
  const y = normEol(readFileSync(join(ROOT, '.github/workflows/deploy.yml'), 'utf8')).replace(/^\s*#.*$/gm, ''), job = y.slice(y.indexOf('\n  test:'), y.indexOf('\n  build:'));
  assert.match(job, /shard: \[1, 2, 3, 4\]/); assert.match(job, /run: node scripts\/ci-shard\.mjs \$\{\{ matrix\.shard \}\} 4\n/);
  const at = ['npm ci', 'npx svelte-kit sync', 'node scripts/ci-shard.mjs '].map((c) => job.indexOf('run: ' + c)); assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], '每一份都要先 svelte-kit sync，否則 $lib 解析不到');
  assert.match(job, /playwright install --with-deps chromium-headless-shell/); assert.ok(!/continue-on-error|\n\s+if:/.test(job)); assert.match(y, /\n  deploy:\n    needs: \[build, test\]/);
});
console.log(`=== v6.772（CI 分片）：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
