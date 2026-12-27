/** 真手機對戰元件的寶可夢道具顯示，驗證卡面幾何、操作與舊版反證。 */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { pwLaunch } from './lib/pw.mjs';

const { compile } = createRequire(import.meta.url)('svelte/compiler');
const root = resolve(import.meta.dirname, '..');
const mobilePath = 'src/routes/game/MobilePortraitBattle.svelte';
const sourceFile = join(root, mobilePath);
const source = readFileSync(sourceFile, 'utf8');
const BASE_SHA = '7b751f5327a33172465bf21db386386df89e9cb0';

const pokemon = { id:'poke', name:'測試寶可夢', supertype:'Pokemon', subtype:'Basic', stage:'Basic', pokemonType:'Water', hp:120, attacks:[], imageUrl:'/fixture-poke.png' };
const tool = { id:'tool', name:'測試道具', supertype:'Trainer', subtype:'PokemonTool', imageUrl:'/fixture-tool.png' };
const tool2 = { id:'tool2', name:'另一張道具', supertype:'Trainer', subtype:'PokemonTool', imageUrl:'/fixture-tool-2.png' };
const missing = { id:'missing', name:'缺圖道具', supertype:'Trainer', subtype:'PokemonTool', imageUrl:'/fixture-missing.png' };
const energy = { id:'energy', name:'基本【水】能量', supertype:'Energy', subtype:'Basic', energyType:'Water', imageUrl:'/fixture-energy.png' };
const pool = [pokemon, tool, tool2, missing, energy].map(card => [card.id, card]);

const entry = `
  import { mount, unmount } from 'svelte';
  import Mobile from './src/routes/game/MobilePortraitBattle.svelte';
  import { createGame } from '$lib/game/engine';
  let app;
  const cardPool = new Map(${JSON.stringify(pool)});
  const card = (iid, cardId = 'poke') => ({ iid, cardId, damage: 0, energyAttached: [] });
  window.showField = async (options = {}) => {
    if (app) await unmount(app);
    const spec = name => ({ name, entries: [{ cardId:'poke', count:60 }] });
    const seed = createGame(spec('P1'), spec('P2'), cardPool, {forceLegacyOpening:true});
    const game = {
      ...seed, phase:options.setup ? 'setup' : 'playing', turnPhase:'main',
      activePlayerIndex: 0, turn: 3, setupDone:[true,true],
      players: seed.players.map((p, idx) => ({
        ...p,
        active: { ...card('active-' + idx), energyAttached:[card('energy-a' + idx, 'energy')],
          ...(!options.empty && { toolAttached:card('primary-a' + idx, options.missing ? 'missing' : 'tool') }) },
        bench: [
          { ...card('bench-' + idx), energyAttached:[card('energy-b' + idx, 'energy')],
            ...(!options.empty && {
              ...(idx === 0 || !options.extraOnly ? { toolAttached:card('primary-b' + idx, 'tool') } : {}),
              ...(idx === 1 && { extraTools:[card('extra-b', 'tool2')] }),
            }) },
          card('bare-' + idx),
        ],
      })),
    };
    window.zoomed = [];
    app = mount(Mobile, {
      target: document.body,
      props:{
        game, pool:cardPool, myIdx:0, oppIdx:1, myPendingPrizes:0, pendingPrizes:0,
        version:'fixture', timerMs:{p0:0,p1:0,total:0}, pendingSelection:null, actionBusy:false, onAction:() => {},
        onInitiateAttack:() => {}, onOpenZoom:(_id, inst) => window.zoomed.push(inst?.iid),
        onOpenSettings:() => {}, onLeave:() => {}, onOpenEnergy:() => {},
      },
    });
  };
`;

async function bundle(mobile) {
  const result = await build({
    stdin:{ contents:entry, resolveDir:root, loader:'js' },
    write:false, bundle:true, format:'iife', platform:'browser', logLevel:'error',
    alias:{ '$lib':join(root,'src/lib') },
    plugins:[{ name:'mobile-tool-fixture', setup(builder) {
      builder.onResolve({filter:/^\$app\/(paths|environment)$/}, args => ({path:args.path,namespace:'kit-fixture'}));
      builder.onLoad({filter:/.*/,namespace:'kit-fixture'}, () => ({contents:'export const base=""; export const browser=true;'}));
      builder.onLoad({filter:/\.svelte$/}, args => {
        const input = args.path === sourceFile ? mobile : readFileSync(args.path,'utf8');
        return {
          contents:compile(input,{filename:args.path,generate:'client',css:'injected',runes:true}).js.code,
          loader:'js', resolveDir:dirname(args.path),
        };
      });
    }}],
  });
  return result.outputFiles[0].text;
}

const image = '<svg xmlns="http://www.w3.org/2000/svg" width="63" height="88"><rect width="63" height="88" fill="#739d91"/></svg>';
const fields = ['.mp-active-opp','.mp-active-mine','.mp-opp-slot','.mp-my-slot'];
let passes = 0;
const pass = label => { passes++; console.log('  ✓ ' + label); };
const browser = await pwLaunch('v6688 手機道具定位');
if (browser) {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(String(error)));
  await page.route('http://tool-fixture.test/**', route =>
    route.fulfill(route.request().isNavigationRequest()
      ? {contentType:'text/html',body:'<!doctype html><style>body{margin:0;font:16px system-ui}</style>'}
      : route.request().url().includes('fixture-missing')
        ? {status:404,body:''} : {contentType:'image/svg+xml',body:image}));
  async function show(options = {}) {
    await page.evaluate(options => window.showField(options),options);
    await page.locator('.mp-active-mine').waitFor({state:'attached'});
  }
  async function open(script, options) {
    await page.goto('http://tool-fixture.test/');
    await page.addScriptTag({content:script});
    await show(options);
  }
  function measure() {
    return page.evaluate(fields => fields.map(sel => {
      const el=document.querySelector(sel);
      // 正面卡圖較早的版本是直屬 img，新版由定位框包住。
      const card=el?.querySelector('.mp-active-face > img, :scope > img');
      const badge=el?.querySelector('.mp-tool-badge');
      const cell=el?.getBoundingClientRect();
      const art=card?.getBoundingClientRect();
      const b=badge?.getBoundingClientRect();
      const overlaps = target => {
        const r=target?.getBoundingClientRect();
        return Boolean(b && r && b.left<r.right && b.right>r.left && b.top<r.bottom && b.bottom>r.top);
      };
      return {
        badge:Boolean(b), cardWidth:art?.width, art:art&&[art.x,art.y,art.width,art.height],
        cell:cell&&[cell.x,cell.y,cell.width,cell.height],
        within:Boolean(b && art && b.left>=art.left && b.top>=art.top && b.right<=art.right && b.bottom<=art.bottom),
        overlap:['.mp-slot-hp','.mp-slot-eg','.mp-slot-ab'].some(css=>overlaps(el?.querySelector(css))),
        count:badge?.querySelector('.mp-tool-count')?.textContent ?? '',
        label:badge?.getAttribute('aria-label'),
      };
    }),fields);
  }
  const badgeBounds = actual => assert.ok(actual.every(a=>a.badge && a.within && !a.overlap),JSON.stringify(actual));
  async function assertToolImagesVisible() {
    const images = page.locator('.mp-tool-image');
    assert.equal(await images.count(), 4);
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.mp-tool-image')).every(img => img.complete && img.naturalWidth > 0));
    assert.ok(await images.evaluateAll(list => list.every(img => getComputedStyle(img).visibility === 'visible')), '道具圖載入後仍未顯示');
  }
  const currentScript = await bundle(source);
  try {
    for (const [width,height] of [[320,568],[360,740],[393,852],[430,932],[768,1024]]) {
      await page.setViewportSize({width,height});
      await open(currentScript);
      const actual = await measure();
      badgeBounds(actual);
      assert.deepEqual(actual.map(a=>a.count),['','','×2','']);
      assert.match(actual[2].label,/測試道具、另一張道具/);
      assert.equal(await page.locator('.mp-tool-badge').count(),4,'無道具備戰位有標示');
      pass(`${width}×${height} 四個位置皆在卡圖內，血量與能量分開`);
      await show({empty:true});
      const empty = await measure();
      assert.deepEqual(actual.map(a=>a.art),empty.map(a=>a.art));
      assert.deepEqual(actual.map(a=>a.cell),empty.map(a=>a.cell));
      assert.ok(empty.every(a=>!a.badge));
    }
    await page.setViewportSize({width:393,height:852});
    await show({extraOnly:true});
    const extra = await measure();
    assert.match(extra[2].label,/另一張道具/);
    assert.equal(extra[2].count,'');
    assert.match(await page.locator('.mp-opp-slot .mp-tool-image').first().getAttribute('src'),/fixture-tool-2/);
    pass('只有額外欄位的舊盤面仍顯示正確道具，不虛增張數');
    await show({missing:true});
    const missingTool = page.locator('.mp-active-opp .mp-tool-badge');
    assert.match(await missingTool.getAttribute('aria-label'),/缺圖道具/);
    assert.ok(await missingTool.getByText('🔧').isVisible());
    assert.equal(await missingTool.locator('.mp-tool-image[data-tool-ready]').count(),0);
    pass('載圖失敗有扳手與名稱備援');
    await show({setup:true});
    assert.equal(await page.locator('.mp-active-opp .mp-tool-badge,.mp-opp-bench .mp-tool-badge').count(),0);
    assert.equal(await page.locator('.mp-active-opp .mp-active-card-back').count(),1);
    pass('準備階段蓋牌無道具標示');
    await show();
    await assertToolImagesVisible();
    pass('四處道具縮圖確實載入並顯示');
    const thumbnail = await page.locator('.mp-opp-slot .mp-tool-badge').first().boundingBox();
    await page.mouse.click(thumbnail.x+thumbnail.width/2,thumbnail.y+thumbnail.height/2);
    assert.deepEqual(await page.evaluate(()=>window.zoomed),['bench-1']);
    pass('點擊道具所在位置仍開啟原本寶可夢檢視');
    assert.deepEqual(pageErrors,[]);
    if (hasBaseCommit(root,BASE_SHA)) {
      const body = readBaseBlob(root,BASE_SHA,mobilePath);
      assert.ok(body.ok);
      await open(await bundle(body.out));
      const old = await measure();
      for (const [i, selector] of fields.entries()) {
        assert.throws(()=>assert.equal(old[i].badge,true));
        pass('舊版反證 ' + selector + ' 缺縮圖');
      }
      await show({empty:true});
      assert.ok((await measure()).every(a=>!a.badge));
      pass('無道具正對照於舊版同樣通過');
    } else {
      shallowSkip('v6688 舊版真元件','需要讀取基準 commit');
    }

    const mutations = [
      ['我方備戰漏顯示', /(<div class="mp-slot mp-my-slot"[\s\S]*?)\{@render attachedToolBadge\(inst\)\}/, '$1', async()=>{ const actual=await measure(); assert.ok(actual[3].badge); }],
      ['對手備戰漏顯示', /(<div class="mp-slot mp-opp-slot"[\s\S]*?)\{@render attachedToolBadge\(inst\)\}/, '$1', async()=>{ const actual=await measure(); assert.ok(actual[2].badge); }],
      ['戰鬥場漏顯示', /(<div class="mp-active-face"[^>]*>[\s\S]*?)\{@render attachedToolBadge\(inst\)\}/, '$1', async()=>{ const actual=await measure(); assert.ok(actual[0].badge&&actual[1].badge); }],
      ['道具超出卡框', 'right: 3px; bottom: 3px;', 'right: -8px; bottom: 3px;', async()=>{ badgeBounds(await measure()); }],
      ['載入成功卻沒有顯示縮圖', '.mp-tool-image:global([data-tool-ready]) { visibility: visible; }', '.mp-tool-image:global([data-tool-ready]) { visibility: hidden; }', assertToolImagesVisible],
      ['額外道具不計入張數', '{#if tools.length > 1}', '{#if tools.length > 2}', async()=>{ const actual=await measure(); assert.equal(actual[2].count,'×2'); }],
    ];
    for (const [label, from, to, check] of mutations) {
      const changed=source.replace(from,to);
      assert.notEqual(changed,source,label+'：突變未套上');
      await open(await bundle(changed));
      await assert.rejects(check, { code:'ERR_ASSERTION' });
      pass('突變反證 ' + label);
    }
    assert.deepEqual(pageErrors,[]);
  } finally {
    await browser.close();
  }
}
console.log(`test-v6688-mobile-tool-badges: ${passes} pass, 0 fail`);
