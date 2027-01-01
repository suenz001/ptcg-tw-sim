// v6.787（站長 2027-01-01）：招式動畫的大小照官方身高比例。
//   A 縮放算式：兩隻照實際比例、差太多有下限、資料缺了照原圖。  B 目錄判讀身高與身體 px。  C 真瀏覽器：畫面上兩隻的實際高度比例、腳底在同一條線。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const PLAY = rd('src/lib/battle-fx/play.ts'), MAN = rd('src/lib/battle-fx/manifest.ts'), COMP = rd('src/lib/battle-fx/MoveFx.svelte');
let pass = 0, bad = 0; const T = async (n, f) => { try { await f(); pass++; console.log('PASS ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n  ' + String(e?.stack ?? e).slice(0, 500)); } };
const near = (a, b, m, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${m}：${a}，應該是 ${b}`);
const stub = { name: 's', setup(b) { b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'p', namespace: 's' })); b.onLoad({ filter: /.*/, namespace: 's' }, () => ({ contents: "export const base='';", loader: 'js' })); } };
const virt = (name, src, file, loader) => ({ name, setup(b) { b.onResolve({ filter: new RegExp(`^virtual:${name}$`) }, () => ({ path: join(ROOT, 'src/lib/battle-fx', file), namespace: name })); b.onLoad({ filter: /.*/, namespace: name }, () => ({ contents: src(), loader, resolveDir: join(ROOT, 'src/lib/battle-fx') })); } });
const load = async (src, file) => import('data:text/javascript;base64,' + Buffer.from((await build({ stdin: { contents: "export * from 'virtual:v';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') }, plugins: [stub, virt('v', () => src, file, 'ts')] })).outputFiles[0].contents).toString('base64'));
const it = (height, body, h = 384) => ({ height, body, h });

async function scale(play) {
  const { moveFxScale: f } = await load(play, 'play.ts'), onScreen = (a, b) => f(a, b) * a.body;
  const fire = it(1.7, 232), cat = it(1.0, 166), ray = it(10.8, 187), tea = it(0.2, 272), fox = it(1.6, 329);
  near(onScreen(cat, fire) / onScreen(fire, cat), 1 / 1.7, '貓老大比噴火龍'); near(onScreen(fire, cat), 384 * 0.72, '大的那隻佔一格的 72%', 0.5);
  near(onScreen(tea, ray) / onScreen(ray, tea), 0.35, '差太多 ⇒ 小的至少 35%'); near(onScreen(ray, tea), 384 * 0.72, '大的不會因此變小', 0.5);
  near(onScreen(fox, it(1.6, 200)) / onScreen(it(1.6, 200), fox), 1, '一樣高就一樣大，跟原圖畫多大無關');
  near(onScreen(cat, null), 384 * 0.72 / 1.7, '對手用卡圖時跟 1.7m 比', 0.5); near(onScreen(cat, it(null, null)), 384 * 0.72 / 1.7, '對手沒填身高也一樣', 0.5); near(onScreen(ray, null), 384 * 0.72, '比 1.7m 高也不會超過', 0.5);
  for (const x of [it(null, 200), it(2, null), it(undefined, undefined)]) assert.equal(f(x, fire), 1, '沒有資料照原圖'); assert.equal(f(it(2, 20), null), 1.7, '圖太小時放大有上限');
}
async function parse(man) {
  const { parseFxIndex: f } = await load(man, 'manifest.ts'), act = { attack: { file: 'attack.webp', frames: 15, cols: 5, fps: 12 }, hurt: { file: 'hurt.webp', frames: 6, cols: 3, fps: 12 } };
  const one = (o) => { const x = f({ v: 1, items: { k: { name: 'k', cards: ['k'], rev: 1, sig: 'abcdef012345', cell: [384, 384], anchor: [192, 360], facing: 'right', actions: act, ...o } } }).items[0]; assert.deepEqual(x.errors, []); return [x.height, x.body]; };
  assert.deepEqual(one({ height: 1.7, body: 232 }), [1.7, 232]); assert.deepEqual(one({}), [null, null], '舊資料沒有身高仍可播');
  for (const h of ['1.7', 0, -1, 101, NaN, null]) assert.equal(one({ height: h, body: 232 })[0], null, '身高不合理 ' + h); for (const b of [0, 7, 1025, 20.5, '200']) assert.equal(one({ height: 1, body: b })[1], null, '身體不合理 ' + b);
}
await T('A 縮放照身高比例', () => scale(PLAY)); await T('B 目錄判讀', () => parse(MAN));
const MUT = [[PLAY, 'Math.max(FX_MIN_RATIO, Math.min(1, me.height / (other?.height ?? FX_CARD_HEIGHT)))', 'Math.max(FX_MIN_RATIO, me.height / (other?.height ?? FX_CARD_HEIGHT))', scale], [PLAY, 'Math.max(FX_MIN_RATIO, Math.min(1,', '(Math.min(1,', scale], [PLAY, '(other?.height ?? FX_CARD_HEIGHT)', '(other?.height ?? me.height)', scale], [PLAY, ') / me.body);', ') / 232);', scale], [PLAY, 'if (!me.height || !me.body) return 1;', 'if (!me.height) return 1;', scale], [PLAY, 'Math.min(FX_MAX_SCALE, ', '(', scale],
  [MAN, 'd.height >= 0.1 && ', '', parse], [MAN, ' && d.height <= 100', '', parse], [MAN, 'int(d.body, 8, FX_MAX_CELL)', '(d.body as number) ?? null', parse]];

const br = await pwLaunch('v6787 動畫大小');
if (br) {
  const { compile } = await import('svelte/compiler');
  const stage = async (comp) => {
    const code = (await build({ stdin: { contents: "import { mount } from 'svelte'; import P from 'virtual:c'; import * as F from '$lib/battle-fx/play'; window.F = F; window.C = mount(P, { target: document.body, props: { mySeat: 0, imageOf: () => '' } });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'silent', conditions: ['browser'], alias: { $lib: join(ROOT, 'src/lib') }, plugins: [stub, virt('c', () => compile(comp, { generate: 'client', filename: 'MoveFx.svelte', css: 'injected' }).js.code, 'V.svelte', 'js')] })).outputFiles[0].text;
    for (const [width, height] of [[1280, 760], [390, 844]]) {
      const pg = await br.newPage({ viewport: { width, height } });
      try {
        await pg.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body></body>' })); await pg.goto('http://localhost/'); await pg.addScriptTag({ content: code });
        const run = (o) => pg.evaluate(async (o) => {
          const mk = (key, h, body, ay) => { const k = document.createElement('canvas'); k.width = 320; k.height = 192; const x = k.getContext('2d'); for (let c = 0; c < 5; c++) x.fillRect(c * 64, 0, 32, 192); const a = { url: k.toDataURL() + '#' + key + o.id, frames: 15, cols: 5, rows: 3, fps: 12, hit: 5 }; return { key, name: key, cards: [], rev: 1, sig: key, w: 64, h: 64, anchor: [32, ay], facing: o.facing ?? 'right', note: '', errors: [], height: h, body, actions: [{ ...a, name: 'attack' }, { ...a, url: a.url + 'h', name: 'hurt' }] }; };
          const A = mk('a', o.nodef ? 1 : 2, 32, 60), D = mk('d', o.nodef ? 2 : 1, 40, 50); F.preloadFx(A); if (!o.nodef) F.preloadFx(D); await new Promise((r) => setTimeout(r, 200));
          const p = C.run({ seat: o.seat, move: 'x', attacker: { cardId: '1', item: A }, defender: { cardId: '2', item: D }, hit: true, faint: false, kind: 'Fire', shot: false, slash: true, dmg: 80, big: false, cutin: false }, () => {}); await new Promise((r) => setTimeout(r, 80));
          const r = [...document.querySelectorAll('.stage canvas')].map((c, i) => { const b = c.getBoundingClientRect(), it = i ? D : A; return { left: c.getContext('2d').getImageData(10, 20, 1, 1).data[3] > 0, body: b.height * it.body / 64, foot: b.top + b.height * it.anchor[1] / 64, mid: b.left + b.width / 2, side: c.parentElement.getBoundingClientRect() }; }).map((x) => ({ ...x, side: [x.side.left + x.side.width / 2, x.side.bottom, x.side.height] }));
          document.querySelector('.move-fx') && (await new Promise((q) => setTimeout(q, 260)), document.querySelector('.move-fx').click()); await p; await new Promise((q) => setTimeout(q, 30)); return r;
        }, { ...o, id: `${width}${o.seat}${o.nodef}${o.facing}` });
        for (const [seat, facing] of [[0, 'right'], [1, 'right'], [0, 'left']]) {
          const r = await run({ seat, facing }), a = (seat === 0) === (facing === 'right'); assert.deepEqual(r.map((x) => x.left), [a, !a], '左右兩隻要面對面'); assert.equal(r.length, 2); near(r[1].body / r[0].body, 0.5, '1m 比 2m，畫面上要一半高'); near(r[0].body, r[0].side[2] * 0.72, '大的佔 72%', 1);
          for (const x of r) { near(x.foot, x.side[1], '腳底在同一條地面線', 1); near(x.mid, x.side[0], '左右置中', 1); }
        }
        const c = await run({ seat: 0, nodef: 1 }); assert.equal(c.length, 1); near(c[0].body, c[0].side[2] * 0.72 / 1.7, '對手的圖沒載好（畫面是卡圖）⇒ 跟 1.7m 比，不跟牠的身高比', 1);
      } finally { await pg.close(); }
    }
  };
  await T('C 畫面上的高度比例、腳底對齊', () => stage(COMP));
  MUT.push([COMP, ' scale(${moveFxScale(me, other).toFixed(3)})', '', stage], [COMP, 'transform-origin:50% ${(me.anchor[1] / me.h) * 100}%;', '', stage], [COMP, 'place(plan.defender.item, plan.attacker.item)', 'place(plan.defender.item, null)', stage], [COMP, 'place(plan.attacker.item, def && plan.defender?.item)', 'place(plan.attacker.item, plan.defender?.item)', stage], [COMP, "(it.facing === 'right') !== left", "(it.facing === 'right') === left", stage], [COMP, "(it.facing === 'right') !== left", '!left', stage]);
}
await T(`M ${MUT.length} 個突變都會紅`, async () => { for (const [s, a, b, f] of MUT) { assert.equal(s.split(a).length, 2, '錨點：' + a); let red = false; try { await f(s.replace(a, () => b)); } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; red = true; } assert.ok(red, '存活：' + a); } });
if (br) await br.close();
console.log(`[v6787] ${pass} 通過、${bad} 失敗`); process.exit(bad ? 1 : 0);
