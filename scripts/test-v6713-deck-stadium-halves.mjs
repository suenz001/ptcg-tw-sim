import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'svelte/compiler';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = 'b6085b8a5fccbde924fdbd3b4884534329e4ccfd';
const files = ['src/lib/deck-posts/detail-view.ts', 'src/lib/deck-posts/DeckImageGrid.svelte', 'src/lib/decks/deck-image.ts'];
const baseline = process.argv.includes('--src-base');
const mutation = process.argv.find(arg => arg.startsWith('--mutate='))?.slice(9);
if (baseline && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('傳說競技場半張圖舊版反證', '需要 v6.712 Git 物件');
  process.exit(0);
}
const read = path => readFileSync(join(ROOT, path), 'utf8');
const variants = files.map(path => {
  if (!baseline) return read(path);
  const previous = readBaseBlob(ROOT, BASE, path);
  assert.ok(previous.ok);
  return previous.out;
});
const mutations = {
  side: [0, 'twoCardStadiumSide(c.id) ?? undefined', 'undefined'],
  attr: [1, 'data-stadium-side={card.stadiumSide}', 'data-stadium-side={undefined}'],
  fit: [1, 'img[data-stadium-side] { object-fit: cover; }', 'img[data-stadium-side] { object-fit: contain; }'],
  origin: [2, 'card.stadiumSide * halfWidth', '0'],
  width: [2, '0, halfWidth, image.naturalHeight', '0, image.naturalWidth, image.naturalHeight'],
};
if (mutation) {
  assert.ok(!baseline && Object.hasOwn(mutations, mutation));
  const [i, from, to] = mutations[mutation];
  assert.equal(variants[i].split(from).length, 2, '突變錨點必須唯一');
  variants[i] = variants[i].replace(from, to);
}

const pairs = [['19621', '19621-1', '071/076', '072/076'], ['19622', '19622-1', '073/076', '074/076'],
  ['19623', '19623-1', '075/076', '076/076']];
const ids = pairs.flatMap(pair => pair.slice(0, 2));
const data = JSON.parse(read('static/cards/M6.json'));
const normal = data.find(card => card.supertype === 'Trainer' && !ids.includes(card.id) && card.imageUrl);
assert.ok(normal?.imageUrl);
const fixture = [...ids.map(id => data.find(card => card.id === id)), normal];
assert.ok(fixture.every(Boolean));

const contents = `
  import { buildDetailGroups } from './src/lib/deck-posts/detail-view';
  import Grid from './src/lib/deck-posts/DeckImageGrid.svelte';
  import { renderDeckImage } from './src/lib/decks/deck-image';
  import { mount } from 'svelte';
  const cards = new Map(window.fixture.map(card => [card.id, card]));
  window.details = buildDetailGroups(window.fixture.map((card, i) =>
    ({cardId: card.id, count: i % 2 + 1})), id => cards.get(id)).flatMap(group => group.items);
  mount(Grid, {target: document.body, props: {cards: window.details, onZoom: () => {}}});
  window.pixels = async items => {
    const bitmap = await createImageBitmap(await renderDeckImage(items));
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    return [30, 215, 283, 468].map(x => [...ctx.getImageData(x, 30, 1, 1).data]);
  };
`;
const bundle = await build({
  stdin: { resolveDir: ROOT, contents },
  bundle: true, write: false, platform: 'browser', tsconfigRaw: {},
  alias: { $lib: join(ROOT, 'src/lib') },
  plugins: [{
    name: 'stadium-variant',
    setup(b) {
      b.onLoad({ filter: /(?:detail-view\.ts|DeckImageGrid\.svelte|deck-image\.ts)$/ }, ({ path }) => {
        const i = files.findIndex(file => path.replace(/\\/g, '/').endsWith('/' + file));
        if (i === -1) return;
        return i === 1
          ? { contents: compile(variants[i], { filename: files[i], generate: 'client', css: 'injected' }).js.code, loader: 'js' }
          : { contents: variants[i], loader: 'ts' };
      });
    },
  }],
});

const browser = await pwLaunch('v6.713 傳說競技場半張圖');
if (!browser) process.exit(0);
let pass = 0, fail = 0;
async function check(label, fn) {
  try { await fn(); pass++; console.log('PASS', label); }
  catch (error) { fail++; console.error('FAIL', label, error.message); }
}
const hits = [];
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="490" height="342"><path fill="red" d="M0 0h245v342H0z"/><path fill="blue" d="M245 0h245v342H245z"/></svg>';
const red = [255, 0, 0, 255], blue = [0, 0, 255, 255];
const context = await browser.newContext({ viewport: { width: 390, height: 760 } });
try {
  await context.route('**/*', route => {
    const url = route.request().url();
    if (url === 'https://fixture.invalid/') return route.fulfill({ contentType: 'text/html', body: '<meta name="viewport" content="width=device-width,initial-scale=1"><body></body>' });
    if (url.includes('weserv')) hits.push(url);
    return route.fulfill({ contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' }, body: svg });
  });
  const page = await context.newPage();
  await page.goto('https://fixture.invalid/');
  await page.evaluate(cards => { window.fixture = cards; }, fixture);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const details = await page.evaluate(() => window.details);
  const item = id => details.find(card => card.cardId === id);
  for (const [left, right, leftNumber, rightNumber] of pairs) {
    await check(left + ' 依左右卡號分格並保留張數', () => {
      const a = item(left), b = item(right);
      assert.deepEqual([a.stadiumSide, b.stadiumSide], [0, 1]);
      assert.deepEqual([a.count, b.count], [1, 2]);
      assert.ok(a.sub.endsWith(leftNumber) && b.sub.endsWith(rightNumber));
      assert.ok(a.imageUrl && a.imageUrl === b.imageUrl);
    });
  }
  await check('手機牌組圖的六張圖片各取正確半邊', async () => {
    const images = await page.locator('.deck-image-grid img').evaluateAll(elements =>
      elements.map(img => [getComputedStyle(img).objectFit, getComputedStyle(img).objectPosition]));
    const expected = details.map(card => {
      const i = ids.indexOf(card.cardId);
      return i < 0 ? ['contain', '50% 50%'] : ['cover', i % 2 === 0 ? '0% 50%' : '100% 50%'];
    });
    assert.deepEqual(images, expected);
  });
  for (const [left, right] of pairs) {
    await check(left + ' PNG 像素為左紅右藍，原圖只載一次', async () => {
      const n = hits.length;
      const pixels = await page.evaluate(cards => window.pixels(cards), [item(left), item(right)]);
      assert.deepEqual(pixels, [red, red, blue, blue]);
      assert.equal(hits.length - n, 1);
    });
  }
  await check('一般卡 PNG 保留完整卡圖', async () => {
    assert.equal(item(normal.id).stadiumSide, undefined);
    const pixels = await page.evaluate(cards => window.pixels(cards), [item(normal.id)]);
    assert.deepEqual(pixels.slice(0, 2), [red, blue]);
  });
} finally {
  await context.close();
  await browser.close();
}
console.log(pass + ' PASS / ' + fail + ' FAIL');
process.exitCode = fail ? 1 : 0;
