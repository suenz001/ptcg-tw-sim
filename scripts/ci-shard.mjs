#!/usr/bin/env node
// v6.772 CI 分片：把 package.json 的 npm test 整條鏈照耗時分成 N 份，跑其中一份（.github/workflows/deploy.yml 的 test job 用）。
//   用法：node scripts/ci-shard.mjs <第幾份，從 1 起> <共幾份>；加 --list 只列出這一份有哪些。
//   ・鏈的解析只有一份（lib/chain-parse.mjs）；各份的聯集一定等於整條鏈，一支都不少（test-v6772-ci-shard 守）。
//   ・耗時表 lib/ci-durations.json 只影響「怎麼分才平均」；沒列到的當 5 秒，新增守衛不用改它。
//   ・一份裡面照原順序一支一支跑，全部跑完才回報（不會停在第一支紅的）。
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseChain } from './lib/chain-parse.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 分成 n 份：先放最久的，每次放進目前總時間最短的那一份；每份內維持鏈上的順序。 */
export function splitChain(testStr, n, seconds = {}) {
  const { uniq: scripts, odd } = parseChain(testStr);   // 鏈上重複列的只跑一次
  if (odd.length || !scripts.length) throw new Error('npm test 鏈有看不懂的步驟：' + odd.slice(0, 5).join('、'));
  const cost = (s) => seconds[s.split('/').pop()] ?? 5, load = Array(n).fill(0), where = new Map();
  for (const s of [...scripts].sort((a, b) => cost(b) - cost(a) || (a < b ? -1 : 1))) { const i = load.indexOf(Math.min(...load)); load[i] += cost(s); where.set(s, i); }
  return Array.from({ length: n }, (_, i) => scripts.filter((s) => where.get(s) === i));
}

/** 跑一份；run(script) 回傳 exit code。回傳紅的清單。 */
export function runShard(list, run, log = console.log) {
  const bad = [];
  list.forEach((s, k) => {
    const t = Date.now(); log(`\n::group::[${k + 1}/${list.length}] ${s}`);
    const code = run(s); log('::endgroup::');
    if (code !== 0) { bad.push(s); log(`::error::紅了：${s}（exit ${code}）`); }
    else if (Date.now() - t > 30000) log(`${s} ${Math.round((Date.now() - t) / 1000)} 秒`);
  });
  return bad;
}

if (process.argv[1] && process.argv[1].replaceAll('\\', '/').endsWith('/ci-shard.mjs')) {
  const i = Number(process.argv[2]), n = Number(process.argv[3]);
  if (!Number.isInteger(i) || !Number.isInteger(n) || n < 1 || i < 1 || i > n) { console.error('用法：node scripts/ci-shard.mjs <第幾份> <共幾份>'); process.exit(2); }
  const list = splitChain(JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).scripts.test, n, JSON.parse(readFileSync(join(ROOT, 'scripts/lib/ci-durations.json'), 'utf8')))[i - 1];
  if (process.argv.includes('--list')) console.log(list.join('\n'));
  else {
    const t0 = Date.now(), bad = runShard(list, (s) => { const r = spawnSync(process.execPath, [join(ROOT, s)], { cwd: ROOT, stdio: 'inherit' }); return r.status ?? r.signal ?? 'spawn 失敗'; });
    console.log(`\n第 ${i}／${n} 份：${list.length} 支、${Math.round((Date.now() - t0) / 60000)} 分鐘、紅 ${bad.length} 支${bad.length ? '\n' + bad.join('\n') : ''}`);
    process.exit(bad.length ? 1 : 0);
  }
}
