/**
 * ⭐v6.777 build 後處理：記下每個程式檔的指紋 ⇒ build/asset-hash.json。
 *   頁面載入失敗時（src/lib/load-rescue.ts）用它判斷哪一檔壞掉，只重抓那幾檔；平常沒有人會讀這個檔。
 *   ⚠ 一定要放在 build 的最後一步（前面的步驟若改到程式檔，指紋才會對）。絕不丟例外：產生不了 ⇒ 只是沒有自動修復。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** 一個程式檔**靜態**引用的其他程式檔（import … from、import "…"、export … from；用到才載的 import() 不算）。 */
export function staticDeps(text, name) {
  const out = new Set();
  for (const m of text.matchAll(/(?:\bfrom|\bimport)\s*["'](\.{1,2}\/[\w./-]+\.(?:js|css))["']/g)) out.add(posix.join(posix.dirname(name), m[1]));
  return [...out];
}
export function assetHashes(dir, version) {
  const files = {};
  const walk = (rel) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const n = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) walk(n);
      else if (/\.(?:js|css)$/.test(e.name)) { const b = readFileSync(join(dir, n)); files[n] = [createHash('sha256').update(b).digest('hex').slice(0, 16), n.endsWith('.js') ? staticDeps(b.toString('utf8'), n) : []]; }
    }
  };
  walk('');
  for (const v of Object.values(files)) v[1] = v[1].filter((x) => files[x]);
  return { v: version, files };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const out = process.env.ASSET_HASH_BUILD_DIR || join(ROOT, 'build'), dir = join(out, '_app/immutable');
    if (!existsSync(dir)) console.log('[asset-hash] 找不到 ' + dir + '，略過');
    else {
      const m = assetHashes(dir, readFileSync(join(ROOT, 'static/site-version.txt'), 'utf8').trim());
      writeFileSync(join(out, 'asset-hash.json'), JSON.stringify(m));
      console.log('[asset-hash] ' + Object.keys(m.files).length + ' 個檔，版本 ' + m.v);
    }
  } catch (e) { console.log('[asset-hash] 略過：' + (e && e.message)); }
}
