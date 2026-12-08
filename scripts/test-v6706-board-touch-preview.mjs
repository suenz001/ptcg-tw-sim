import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BASE = '1531fe6aa8e209cb8b4fe7efee04d9061048291d';
const PAGE = 'src/routes/game/+page.svelte';
const useBase = process.argv.includes('--src-base');

if (useBase && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6706 桌墊觸控放大圖舊版反證', '需要 v6.705 Git 物件');
  process.exit(0);
}
const blob = useBase ? readBaseBlob(ROOT, BASE, PAGE) : null;
assert.ok(!useBase || blob.ok, '找不到 v6.705 對戰頁');
let source = normEol(blob?.out ?? readFileSync(join(ROOT, PAGE), 'utf8'));
const mutation = process.argv.find((arg) => arg.startsWith('--mutate='))?.slice(9);
const mutations = {
  touch: ["if (e.pointerType !== 'mouse' || dragging) return;", 'if (dragging) return;'],
  pen: ["if (e.pointerType !== 'mouse' || dragging) return;", "if (e.pointerType === 'touch' || dragging) return;"],
  mouse: ["if (e.pointerType !== 'mouse' || dragging) return;", 'return;'],
  drag: ["if (e.pointerType !== 'mouse' || dragging) return;", "if (e.pointerType !== 'mouse') return;"],
  detail: ['zoomCard = c; zoomInst = inst;', 'zoomCard = null; zoomInst = inst;'],
};
if (mutation) {
  assert.ok(!useBase && Object.hasOwn(mutations, mutation), '未知突變');
  const [before, after] = mutations[mutation];
  assert.equal(source.split(before).length, 2, '突變錨點須唯一');
  source = source.replace(before, after);
}

function extract(pattern, label) {
  const match = source.match(pattern);
  assert.ok(match, '找不到原始碼：' + label);
  return match[0];
}

const previewFunctions = extract(/function enterAttCard\([\s\S]*?\n  }\n  function leaveAttCard\(\) \{[\s\S]*?\n  }/, '浮動預覽事件');
const zoomFunction = extract(/function openZoom\(cardId:[\s\S]*?\n  }/, '詳細資料事件');
const previewTemplate = extract(/\{#if hoverAttCardId && hoverAttAnchor[\s\S]*?\n  \{\/if\}/, '浮動預覽模板');

// 用真實卡圖上的 hover、leave、click 接線。卡圖及牌局以本機資料代入。
const cards = [...source.matchAll(/<img\b[\s\S]*?\/>/g)].map(([tag]) => tag)
  .filter((tag) => tag.includes('=>enterAttCard('));
assert.equal(cards.length, 9, '桌墊版四個寶可夢位置及五個附加卡位置都要實測');
const fixtures = cards.map((tag, index) => {
  const click = tag.indexOf('onclick=');
  const hover = tag.indexOf('onpointerenter=');
  assert.ok(click >= 0 && hover >= 0 && tag.includes('onpointerleave={leaveAttCard}'), '完整卡圖接線 #' + index);
  const leaveEnd = tag.indexOf('onpointerleave={leaveAttCard}') + 'onpointerleave={leaveAttCard}'.length;
  const clickAttr = tag.slice(click).match(/^onclick=\{[\s\S]+?\}\s*(?=\w+=|\/>)/)?.[0];
  assert.ok(clickAttr, '找不到點擊接線 #' + index);
  return '<button data-card="' + index + '" ' + clickAttr + ' ' + tag.slice(hover, leaveEnd) + '>' + index + '</button>';
});

const component = `
  <script lang="ts">
    import { fade } from 'svelte/transition';
    type CardInstance = { cardId: string };
    const selectedEnergyIid = null, battleLayout = 'blue';
    let dragging = $state(false);
    const id = (cardId: string) => ({ cardId });
    const b = id('bench'), itm = id('attached'), _bt = [id('merged-tool')];
    const myPlayer = { active: id('my-active') }, oppPlayer = { active: id('opp-active') };
    const pool = new Map([b, itm, ..._bt, myPlayer.active, oppPlayer.active].map(({ cardId }) => [
      cardId, { name: cardId, imageUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' }
    ]));
    const getCard = (key: string) => pool.get(key);
    const cardThumb = (url: string) => url;
    function retryImg() {}
    let hoverAttCardId = $state<string | null>(null);
    let hoverAttAnchor = $state<{x: number; y: number} | null>(null);
    let hoverAttBelow = $state(false);
    let zoomCard = $state<{name: string} | null>(null), zoomInst = $state<CardInstance | null>(null);
    let zoomStack = $state<{card: {name: string}; inst: CardInstance | null}[]>([]);
    ${previewFunctions}
    ${zoomFunction}
  </script>
  <input aria-label="拖曳中" type="checkbox" bind:checked={dragging}/>
  <div style="display:flex;gap:20px;margin:80px">
    ${fixtures.join('\n')}
  </div>
  ${previewTemplate}
  {#if zoomCard}
    <output data-detail data-depth={zoomStack.length}>{zoomCard.name}</output>
    <button onclick={() => { zoomCard = null; zoomStack = []; }}>關閉</button>
  {/if}
`;
const compiled = compile(component, { filename: 'BattleHoverFixture.svelte', generate: 'client' }).js.code;
const bundle = await build({
  stdin: {
    resolveDir: ROOT,
    contents: `import { mount } from 'svelte';\n${compiled.replace('export default function ', 'function ')}\nmount(BattleHoverFixture, { target: document.body });`,
  },
  platform: 'browser',
  tsconfigRaw: {},
  bundle: true,
  write: false,
});

const browser = await pwLaunch('v6706 桌墊觸控與滑鼠事件');
if (!browser) process.exit(0);
let fails = 0;
let passes = 0;
async function check(label, verify) {
  try {
    await verify();
    passes++;
    console.log('PASS', label);
  } catch (error) {
    fails++;
    console.error('FAIL', label, '\n', error.message);
  }
}
async function frames(page) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(2500);
  await page.goto('about:blank');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const preview = page.locator('.att-preview-float');
  const details = page.locator('[data-detail]');
  const client = await page.context().newCDPSession(page);
  const expectedCards = ['merged-tool', 'bench', 'attached', 'opp-active', 'attached', 'my-active', 'attached', 'bench', 'attached'];

  for (const [index, expected] of expectedCards.entries()) {
    const button = page.locator('[data-card="' + index + '"]');
    const rect = await button.boundingBox();
    assert.ok(rect, '卡圖必須可操作');
    const touchPoints = [{ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }];

    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await frames(page);
    await check('觸控按下不出現大圖 #' + index, async () => {
      assert.equal(await preview.count(), 0);
      assert.equal(await details.count(), 0);
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await frames(page);
    await check('放開只開啟一層正確詳細資料 #' + index, async () => {
      assert.equal(await preview.count(), 0);
      assert.equal(await details.textContent(), expected);
      assert.equal(await details.getAttribute('data-depth'), '0');
    });
    const close = page.getByRole('button', { name: '關閉' });
    if (await close.count()) await close.click();
  }

  const active = page.locator('[data-card="5"]');
  await check('觸控筆進入不開啟大圖', async () => {
    await active.dispatchEvent('pointerenter', { pointerType: 'pen' });
    await frames(page);
    assert.equal(await preview.count(), 0);
    await active.dispatchEvent('pointerleave', { pointerType: 'pen' });
  });
  await check('觸控裝置連接滑鼠仍可預覽，也可開啟詳細資料', async () => {
    await active.hover();
    assert.equal(await preview.locator('img').getAttribute('alt', { timeout: 2500 }), 'my-active');
    await active.click();
    assert.equal(await details.textContent(), 'my-active');
    await page.getByRole('button', { name: '關閉' }).click();
    assert.equal(await preview.count(), 0);
  });
  await check('拖曳期間滑鼠不開啟預覽', async () => {
    const drag = page.getByRole('checkbox');
    await drag.check();
    await active.hover();
    await frames(page);
    assert.equal(await preview.count(), 0);
    await drag.evaluate((checkbox) => checkbox.click());
    await frames(page);
    assert.equal(await preview.count(), 0, '放開拖曳時也無殘留預覽');
  });
} finally {
  await browser.close();
}

console.log(passes + ' PASS / ' + fails + ' FAIL');
process.exitCode = fails ? 1 : 0;
