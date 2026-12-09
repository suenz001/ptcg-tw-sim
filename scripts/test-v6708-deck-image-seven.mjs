// v6.708 守衛：牌組公布欄的牌組圖固定一排 7 張（站長 2026-12-09：「固定為一排7張，多的就往下一列排」）。
//   A 畫面格子（DeckImageGrid）在 320／390／1280 寬：20 種卡排成 7／7／6、5 種卡也是 7 欄（卡片不放大）、不橫向捲動。
//   B 下載的 PNG（deckImageLayout）：一排最多 7 張，不滿 7 種時只畫實際那麼寬。
//   HEAD-FAIL：--src-base 讀 v6.707 的兩個檔（依 4:3 比例算欄數，會在 4～9 欄之間跳）。
//   突變：--mutate=six／autofill／nocap 各自要紅。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'svelte/compiler';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '1e04c70af7c26aa80e388c455976d9cf38553e7a';   // v6.707
const GRID = 'src/lib/deck-posts/DeckImageGrid.svelte';
const IMAGE = 'src/lib/decks/deck-image.ts';
const baseline = process.argv.includes('--src-base');
if (baseline && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6708 牌組圖固定 7 欄舊版反證', '需要 v6.707 Git 物件');
  process.exit(0);
}
const readNow = (path) => readFileSync(join(ROOT, path), 'utf8');
const readBase = (path) => { const r = readBaseBlob(ROOT, BASE, path); assert.ok(r.ok, '讀不到 BASE ' + path); return r.out; };
let grid = baseline ? readBase(GRID) : readNow(GRID);
let exporter = baseline ? readBase(IMAGE) : readNow(IMAGE);

const changes = {
  six: ['exporter', 'export const DECK_IMAGE_COLUMNS = 7;', 'export const DECK_IMAGE_COLUMNS = 6;'],
  autofill: ['grid', 'grid-template-columns: repeat(var(--columns), minmax(0, 1fr));',
    'grid-template-columns: repeat(auto-fill, minmax(max(52px, calc((100% + var(--gap)) / var(--columns) - var(--gap))), 1fr));'],
  nocap: ['exporter', 'const columns = Math.max(1, Math.min(DECK_IMAGE_COLUMNS, count));', 'const columns = Math.max(1, count);'],
};
const mutation = process.argv.find((a) => a.startsWith('--mutate='))?.slice(9);
if (mutation) {
  assert.ok(!baseline && Object.hasOwn(changes, mutation), '未知突變');
  const [file, from, to] = changes[mutation];
  const apply = (s) => { assert.ok(s.includes(from), '找不到突變錨點：' + mutation); return s.replace(from, to); };
  if (file === 'grid') grid = apply(grid); else exporter = apply(exporter);
}

const fixture = `
  import Grid from './__GRID__';
  import * as img from './__IMAGE__';
  import { mount, unmount } from 'svelte';
  window.img = img;
  let app = null;
  window.show = (cards) => {
    if (app) unmount(app);
    document.body.innerHTML = '';
    app = mount(Grid, { target: document.body, props: { cards, onZoom: () => {} } });
  };
`.replace('__GRID__', GRID).replace('__IMAGE__', IMAGE);
const out = await build({
  stdin: { resolveDir: ROOT, contents: fixture },
  bundle: true, write: false, platform: 'browser', tsconfigRaw: {},
  alias: { '$lib': join(ROOT, 'src/lib') },
  plugins: [{
    name: 'deck-image-seven-under-test',
    setup(b) {
      b.onLoad({ filter: /DeckImageGrid\.svelte$/ }, () => ({
        contents: compile(grid, { filename: GRID, generate: 'client', css: 'injected' }).js.code, loader: 'js',
      }));
      b.onLoad({ filter: /deck-image\.ts$/ }, () => ({ contents: exporter, loader: 'ts' }));
    },
  }],
});

const browser = await pwLaunch('v6708 牌組圖固定一排 7 張');
if (!browser) process.exit(0);

let pass = 0, fail = 0;
const failed = [];
async function check(label, f) {
  try { await f(); pass++; console.log('PASS', label); }
  catch (e) { fail++; failed.push(label.split(' ')[0]); console.error('FAIL', label, '\n ', e.message); }
}
// 沒有卡圖網址 ⇒ 走「卡名佔位」格，不發任何網路請求；高寬比與有圖的格子相同
const deck = (n) => Array.from({ length: n }, (_, i) => ({ key: 'k' + i, name: '卡' + i, count: 1 + (i % 4), imageUrl: '' }));
const rowsOf = () => {
  const cells = [...document.querySelectorAll('.deck-image-grid > li')];
  const tops = new Map();
  for (const c of cells) { const t = Math.round(c.getBoundingClientRect().top); tops.set(t, (tops.get(t) || 0) + 1); }
  const g = document.querySelector('.deck-image-grid');
  return { rows: [...tops.entries()].sort((a, b) => a[0] - b[0]).map(([, n]) => n),
    width: cells[0]?.getBoundingClientRect().width ?? 0, scroll: g.scrollWidth, client: g.clientWidth };
};
try {
  for (const vw of [320, 390, 1280]) {
    const context = await browser.newContext({ viewport: { width: vw, height: 800 } });
    await context.route('**/*', (route) => route.request().url() === 'https://fixture.invalid/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>' })
      : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    await page.goto('https://fixture.invalid/');
    await page.addScriptTag({ content: out.outputFiles[0].text });
    const at = async (n) => { await page.evaluate((c) => window.show(c), deck(n)); return page.evaluate(rowsOf); };
    await check(`A1-${vw} ${vw} 寬：20 種卡排成 7／7／6、不橫向捲動`, async () => {
      const r = await at(20);
      assert.deepEqual(r.rows, [7, 7, 6]);
      assert.ok(r.scroll <= r.client + 1, '橫向超出');
    });
    await check(`A2-${vw} ${vw} 寬：19、21、25 種卡每一列都是 7 張（最後一列放剩下的）`, async () => {
      for (const n of [19, 21, 25]) {
        const r = await at(n);
        const want = Array.from({ length: Math.ceil(n / 7) }, (_, i) => Math.min(7, n - i * 7));
        assert.deepEqual(r.rows, want, n + ' 種');
      }
    });
    await check(`A3-${vw} ${vw} 寬：只有 5 種卡也是 7 欄（卡片大小與 20 種時相同，不放大）`, async () => {
      const big = await at(20), small = await at(5);
      assert.deepEqual(small.rows, [5]);
      assert.ok(Math.abs(small.width - big.width) < 0.5, `5 種 ${small.width}px vs 20 種 ${big.width}px`);
    });
    await context.close();
  }
  // B：PNG 尺寸（不載卡圖，只驗版面函式）
  const context = await browser.newContext();
  await context.route('**/*', (route) => route.request().url() === 'https://fixture.invalid/'
    ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }) : route.abort());
  const page = await context.newPage();
  await page.goto('https://fixture.invalid/');
  await page.addScriptTag({ content: out.outputFiles[0].text });
  await check('B1 PNG：一排最多 7 張，多的往下一列（3／7／8／20／36 種）', async () => {
    const got = await page.evaluate(() => [3, 7, 8, 20, 36].map((n) => window.img.deckImageLayout(n)));
    // 每格 245×342、間距 8：寬 = 欄 × 253 + 8，高 = 列 × 350 + 8
    assert.deepEqual(got, [
      { columns: 3, width: 767, height: 358 },
      { columns: 7, width: 1779, height: 358 },
      { columns: 7, width: 1779, height: 708 },
      { columns: 7, width: 1779, height: 1058 },
      { columns: 7, width: 1779, height: 2108 },   // 36 種 ⇒ 6 列
    ]);
  });
  await check('B2 畫面與 PNG 讀同一個欄數常數（不在 Svelte 另寫一份 7）', async () => {
    assert.equal(await page.evaluate(() => window.img.DECK_IMAGE_COLUMNS), 7);
    assert.match(grid, /import \{[^}]*DECK_IMAGE_COLUMNS[^}]*\} from '\$lib\/decks\/deck-image'/);
    assert.match(grid, /style:--columns=\{DECK_IMAGE_COLUMNS\}/);
    assert.ok(!/repeat\(\s*7\b/.test(grid), 'Svelte 裡寫死了 7');
  });
  await context.close();
} finally {
  await browser.close();
}
if (baseline) console.log('HEAD-FAIL（v6.707）紅：' + (failed.join('、') || '無'));
console.log(pass + ' PASS / ' + fail + ' FAIL');
process.exitCode = fail ? 1 : 0;
