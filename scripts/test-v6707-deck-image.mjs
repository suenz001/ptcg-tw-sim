import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compile } from 'svelte/compiler';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = 'ec7fb554e9868a3439c837d3589952ccdc0abbc2';
const PREF = 'src/lib/deck-posts/detail-view.ts';
const GRID = 'src/lib/deck-posts/DeckImageGrid.svelte';
const IMAGE = 'src/lib/decks/deck-image.ts';
const baseline = process.argv.includes('--src-base');
if (baseline && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6707 牌組圖舊版反證', '需要 v6.706 Git 物件');
  process.exit(0);
}
const read = path => readFileSync(join(ROOT, path), 'utf8');
const previous = baseline ? readBaseBlob(ROOT, BASE, PREF) : null;
assert.ok(!baseline || previous.ok);
let pref = previous?.out ?? read(PREF);
let grid = read(GRID);
let exporter = read(IMAGE);
const changes = {
  default: ['pref', "  return 'image';", "  return 'thumb';"],
  blankCard: ['grid', '<span class="name">{card.name}</span>', '<span class="name"></span>'],
  qty: ['grid', '{card.count}</span>', '1</span>'],
  order: ['exporter', 'const snapshot = cards.map(({ name, imageUrl, count, stadiumSide }) => ({ name, imageUrl, count, stadiumSide }));',
    'const snapshot = cards.map(({ name, imageUrl, count, stadiumSide }) => ({ name, imageUrl, count, stadiumSide })).reverse();'],
  badge: ['exporter', 'String(card.count)', "'1'"],
  badImage: ['exporter', 'reject(new Error(', 'resolve(img); return; reject(new Error('],
};
const mutation = process.argv.find(arg => arg.startsWith('--mutate='))?.slice(9);
if (mutation) {
  assert.ok(!baseline && Object.hasOwn(changes, mutation), '未知突變');
  const [file, from, to] = changes[mutation];
  const apply = (s) => {
    assert.ok(s.includes(from), '找不到突變錨點');
    return s.replace(from, to);
  };
  if (file === 'pref') pref = apply(pref);
  else if (file === 'grid') grid = apply(grid);
  else exporter = apply(exporter);
}
const fixture = `
  import * as pref from './__PREF__';
  import Grid from './__GRID__';
  import { renderDeckImage, downloadDeckImage } from './__IMAGE__';
  import { mount } from 'svelte';
  window.pref = pref;
  mount(Grid, { target: document.body, props: { cards: window.fixtureCards, onZoom: key => { window.clickedKey = key; } } });
  window.render = async (cards) => {
    const blob = await renderDeckImage(cards);
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data];
    const badge = (x, y) => Array.from(ctx.getImageData(x, y, 52, 52).data);
    return { type: blob.type, wh: [bitmap.width, bitmap.height],
      // Rule 40（v6.708 固定一排 7 張）：3 張卡改成同一列，未知卡佔位從第二列第一格移到第一列第三格
      first: at(22, 28), second: at(275, 28), blank: at(536, 28),
      badges: [badge(185, 288), badge(438, 288)] };
  };
  window.download = async () => downloadDeckImage(await renderDeckImage(window.fixtureCards), '公佈欄牌組');
`.replace('__PREF__', PREF).replace('__GRID__', GRID).replace('__IMAGE__', IMAGE);
const buildResult = await build({
  stdin: { resolveDir: ROOT, contents: fixture },
  bundle: true, write: false, platform: 'browser', tsconfigRaw: {},
  alias: { '$lib': join(ROOT, 'src/lib') },
  plugins: [{
    name: 'deck-image-under-test',
    setup(b) {
      b.onLoad({ filter: /DeckImageGrid\.svelte$/ }, () => ({
        contents: compile(grid, { filename: GRID, generate: 'client', css: 'injected' }).js.code,
        loader: 'js',
      }));
      b.onLoad({ filter: /detail-view\.ts$/ }, () => ({ contents: pref, loader: 'ts' }));
      b.onLoad({ filter: /deck-image\.ts$/ }, () => ({ contents: exporter, loader: 'ts' }));
    },
  }],
});

const browser = await pwLaunch('v6707 牌組圖、下載與縮圖流量');
if (!browser) process.exit(0);

let pass = 0, fail = 0;
async function check(label, f) {
  try { await f(); pass++; console.log('PASS', label); }
  catch (e) { fail++; console.error('FAIL', label, '\n ', e.message); }
}
const cards = [
  { key: 'first', name: '第一張', count: 4, imageUrl: 'https://asia.pokemon-card.com/tw/card-img/tw00001001.png' },
  { key: 'second', name: '第二張', count: 1, imageUrl: 'https://asia.pokemon-card.com/tw/card-img/tw00001002.png' },
  { key: 'missing', name: '舊編號 99999999', count: 2, imageUrl: '' },
];
const svg = color => '<svg xmlns="http://www.w3.org/2000/svg" width="245" height="342"><rect width="245" height="342" fill="' + color + '"/></svg>';
const hits = [];
const context = await browser.newContext({ viewport: { width: 320, height: 680 }, acceptDownloads: true });
try {
  await context.route('**/*', async route => {
    const url = route.request().url();
    if (url === 'https://fixture.invalid/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body></body>' });
    hits.push(url);
    if (url.includes('01003')) return route.fulfill({ status: 404, body: '' });
    if (url.includes('01001') || url.includes('01002')) return route.fulfill({
      contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' },
      body: svg(url.includes('01001') ? 'red' : 'blue'),
    });
    return route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  await page.goto('https://fixture.invalid/');
  await page.evaluate(value => { window.fixtureCards = value; }, cards);
  await page.addScriptTag({ content: buildResult.outputFiles[0].text });
  await check('P1 新瀏覽器預設牌組圖，三種偏好均能保存', async () => {
    const result = await page.evaluate(() => {
      const load = window.pref.loadDetailView;
      const save = window.pref.saveDetailView;
      const start = load();
      const saved = ['text', 'thumb', 'image'].map(mode => { save(mode); return load(); });
      return { start, saved };
    });
    assert.equal(result.start, 'image');
    assert.deepEqual(result.saved, ['text', 'thumb', 'image']);
  });
  await check('P2 窄版仍可閱讀張數、不超出欄位、順序不變', async () => {
    const result = await page.locator('.deck-image-grid').evaluate(grid => ({
      counts: [...grid.querySelectorAll('.count')].map(el => el.textContent),
      names: [...grid.querySelectorAll('img')].map(el => el.alt),
      missing: grid.querySelector('.missing .name')?.textContent,
      width: grid.getBoundingClientRect().width,
      scroll: grid.scrollWidth,
      cardWidths: [...grid.querySelectorAll('button')].map(el => el.getBoundingClientRect().width),
      tracks: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      badgeFits: [...grid.querySelectorAll('button')].every(b => b.querySelector('.count').getBoundingClientRect().width < b.getBoundingClientRect().width / 2),
    }));
    assert.deepEqual(result.counts, ['4', '1', '2']);
    assert.deepEqual(result.names, ['第一張', '第二張']);
    assert.match(result.missing, /99999999/);
    // Rule 40（v6.708 站長裁定固定一排 7 張）：原本的「每張 ≥52px」是自動欄數時的下限。本 fixture 直接掛在 body（320 寬時格子約 304px）⇒ 每張約 40px；
    //   真實明細視窗有內距，320 寬約 33px、375 寬約 40px（test-v6708 用明細的內距實量，那邊驗填滿與不溢出）。
    //   原意（不超出欄位、張數看得到）改成：固定 7 欄、不橫向捲動、每張 ≥36px、張數徽章不超過卡寬一半。
    assert.ok(result.scroll <= result.width + 1, '橫向超出');
    assert.equal(result.tracks, 7, '欄數不是 7');
    assert.ok(result.cardWidths.every(w => w >= 36), '卡片太窄：' + result.cardWidths.join(','));
    assert.ok(result.badgeFits, '張數徽章太大');
  });
  await check('P3 僅載兩張縮圖，鍵盤可開指定卡圖', async () => {
    await page.waitForFunction(() => [...document.querySelectorAll('img')].every(img => img.complete && img.naturalWidth));
    assert.equal(hits.length, 2);
    assert.ok(hits.every(url => url.includes('/w450/')));
    const card = page.getByRole('button', { name: /第二張/ });
    await card.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => window.clickedKey), 'second');
  });
  await check('P4 PNG 順序、張數徽章及未知卡佔位', async () => {
    const output = await page.evaluate(() => window.render(window.fixtureCards));
    assert.equal(output.type, 'image/png');
    assert.deepEqual(output.wh, [767, 358]);   // Rule 40（v6.708）：3 欄 1 列（原本 2 欄 2 列）
    assert.deepEqual(output.first, [255, 0, 0, 255]);
    assert.deepEqual(output.second, [0, 0, 255, 255]);
    assert.deepEqual(output.blank, [60, 66, 64, 255]);
    const changed = await page.evaluate(() => window.render(window.fixtureCards.map(
      (card, i) => i === 0 ? { ...card, count: 1 } : card)));
    assert.notDeepEqual(output.badges[0], changed.badges[0]);
    assert.deepEqual(output.badges[1], changed.badges[1]);
  });
  await check('P5 瀏覽器可下載有正確副檔名的 PNG', async () => {
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 4000 }),
      page.evaluate(() => window.download())]);
    assert.equal(download.suggestedFilename(), '公佈欄牌組.png');
    assert.equal(await download.failure(), null);
  });
  await check('P6 卡圖服務故障時回傳清楚錯誤，不產生殘缺 PNG', async () => {
    await assert.rejects(page.evaluate(() => window.render([
      { name: '失敗的卡', imageUrl: 'https://asia.pokemon-card.com/tw/card-img/tw00001003.png', count: 1 },
    ])), /卡圖載入失敗/);
  });
} finally {
  await context.close();
  await browser.close();
}
console.log(pass + ' PASS / ' + fail + ' FAIL');
process.exitCode = fail ? 1 : 0;
