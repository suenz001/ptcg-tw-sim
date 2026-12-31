// v6.781 卡包封面：不同卡圖來源、舊版索引與 GitHub Pages 子路徑都使用本站包裝圖。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (path) => readFileSync(root + path);
const index = 'static/cards/index.json';
const source = 'src/lib/cards/cover-url.ts';
const sets = JSON.parse(read(index));
const pages = ['src/routes/cards/+page.svelte', 'src/lib/components/SetSourceCard.svelte'];
const baseCommit = '932b6dfe396b5d9f912ed9022b08f4cb75e972b5';

async function resolver(code, base) {
  const result = await build({
    stdin: { contents: code.replace("import { base } from '$app/paths';", 'const base = ' + JSON.stringify(base) + ';'), loader: 'ts' },
    format: 'esm', write: false
  });
  return (await import('data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64'))).coverUrl;
}

function check(list, resolve, base, getFile = read) {
  assert.ok(list.length >= 50);
  assert.equal(new Set(list.map(s => s.code)).size, list.length);
  for (const { code, coverImageUrl } of list) {
    assert.equal(coverImageUrl, 'covers/' + code + '.png');
    assert.equal(resolve(code), base + '/covers/' + code + '.webp');
    const png = getFile('static/' + coverImageUrl);
    const webp = getFile('static/covers/' + code + '.webp');
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(webp.toString('ascii', 8, 12), 'WEBP');
    assert.equal(webp.readUInt32LE(4) + 8, webp.length);
    assert.ok(Math.abs(png.readUInt32BE(16) / png.readUInt32BE(20) - 0.71) < 0.01, code);
  }
}

const code = read(source).toString();
const local = await resolver(code, '');
check(sets, local, '');
check(sets, await resolver(code, '/ptcg-tw-sim'), '/ptcg-tw-sim');
assert.equal(local('../a'), '');
assert.equal(local('https://example.org/cover.png'), '');
for (const path of pages) assert.ok(read(path).toString().includes('coverUrl(set.code)'), path);
if (hasBaseCommit(root, baseCommit)) {
  const old = JSON.parse(readBaseBlob(root, baseCommit, index).out);
  assert.throws(() => check(old, local, ''), assert.AssertionError);
  for (const s of old) assert.equal(local(s.code), '/covers/' + s.code + '.webp');
  console.log('HEAD-FAIL 舊索引未通過，舊快取代號仍可使用');
} else shallowSkip('v6781 HEAD-FAIL', '缺上一版');
assert.throws(() => check(sets.slice(1), local, ''), assert.AssertionError);
assert.throws(() => check(sets, () => '/covers/M4.webp', ''), assert.AssertionError);
assert.throws(() => check(sets, code => 'https://example.org/' + code, ''), assert.AssertionError);
assert.throws(() => check(sets, local, '', path => read(path).subarray(0, 16)), assert.AssertionError);
assert.throws(() => check(sets, local, '', path => read(path).subarray(0, 24)), assert.AssertionError);
console.log('本站封面 ' + sets.length + ' 組，兩種站址、五項突變通過');
console.log('=== SCRIPT-END v6781-local-pack-covers ===');
