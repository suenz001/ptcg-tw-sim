// 產生 src/lib/battle-entry/preset-covers.ts（內建預組 → 縮圖用的卡號）。新增或改內建預組後重跑：node scripts/gen-preset-covers.mjs
import { build } from 'esbuild';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'covers-'));
try {
  const out = join(dir, 'o.mjs');
  await build({ stdin: { contents: "export { PRESET_DECKS } from './src/lib/decks/presets'; export { chooseCover } from './src/lib/battle-entry/deck-cover';", resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, alias: { $lib: join(ROOT, 'src/lib') }, logLevel: 'error' });
  const { PRESET_DECKS, chooseCover } = await import(pathToFileURL(out).href);
  const cards = new Map();
  for (const f of readdirSync(join(ROOT, 'static/cards'))) if (f.endsWith('.json') && f !== 'index.json') for (const c of JSON.parse(readFileSync(join(ROOT, 'static/cards', f), 'utf8'))) cards.set(String(c.id), c);
  const rows = PRESET_DECKS.map((d) => [d.id, chooseCover(d, (id) => cards.get(id))]).filter((r) => r[1]);
  const text = '// ⚠ 自動產生，不要手改：node scripts/gen-preset-covers.mjs\nexport const PRESET_COVERS: Record<string, string> = {\n' + rows.map(([a, b]) => `  ${JSON.stringify(a)}: ${JSON.stringify(b)},`).join('\n') + '\n};\n';
  if (process.argv.includes('--check')) { if (readFileSync(join(ROOT, 'src/lib/battle-entry/preset-covers.ts'), 'utf8').replace(/\r\n/g, '\n') !== text) { console.error('preset-covers.ts 過期，請重跑 gen-preset-covers.mjs'); process.exit(1); } }
  else writeFileSync(join(ROOT, 'src/lib/battle-entry/preset-covers.ts'), text);
  console.log(rows.length + ' 副');
} finally { rmSync(dir, { recursive: true, force: true }); }
