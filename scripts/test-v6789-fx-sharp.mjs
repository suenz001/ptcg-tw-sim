// v6.789（站長 2027-01-02）：全螢幕時不可以為了放大犧牲畫質。角色的格子照素材清晰度決定大小。
//   A 純函式：素材放大不超過 1.15 倍（最小一格 320px 時除外）、素材越大張畫面越大、兩隻都要顧到。  B 真瀏覽器：把元件的樣式表放進頁面，量格子實際寬度。  C 元件真的有接上。
//   D 寬銀幕（站長：像電影、機器人大戰，只留中間的部分）：電腦上只佔中間一條、上下留黑；特效畫布跟它一樣大；兩邊拉開後衝刺仍會跑到對手面前；直式手機不拉開。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const PLAY = rd('src/lib/battle-fx/play.ts'), COMP = rd('src/lib/battle-fx/MoveFx.svelte');
let pass = 0, bad = 0; const T = async (n, f) => { try { await f(); pass++; console.log('PASS ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n  ' + String(e?.stack ?? e).slice(0, 500)); } };
const stub = { name: 's', setup(b) { b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'p', namespace: 's' })); b.onLoad({ filter: /.*/, namespace: 's' }, () => ({ contents: "export const base='';", loader: 'js' })); } };
async function load(play) {
  const r = await build({ stdin: { contents: play, resolveDir: join(ROOT, 'src/lib/battle-fx'), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'neutral', mainFields: ['module', 'main'], logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') }, plugins: [stub] });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}
const it = (height, body, w = 384, h = w) => ({ height, body, w, h });
async function pure(play) {
  const M = await load(play), zoom = (box, me, o) => (box / Math.max(me.w, me.h)) * M.moveFxScale(me, o);
  for (const [a, b] of [[it(1.6, 242), it(1.6, 329)], [it(1.6, 329), it(1.6, 242)], [it(2, 328), it(1.7, 232)], [it(1.7, 250, 300, 384), null], [it(null, null), null]]) {
    const box = M.moveFxBox(a, b); assert.ok(box > 320, `這一組不該落在下限（${box}）`);
    assert.ok(zoom(box, a, b) <= 1.152 && (!b || zoom(box, b, a) <= 1.152), `素材放大超過 1.15 倍（格子 ${box}）`);
    assert.ok(Math.max(zoom(box, a, b), b ? zoom(box, b, a) : 0) >= 1.14, '沒有用到素材該有的大小，畫面白白變小');
  }
  assert.equal(M.moveFxBox(it(1.8, 169), null), 320, '素材太小時停在下限，不會縮到看不見');
  assert.ok(M.moveFxBox(it(1.6, 484, 768), null) > M.moveFxBox(it(1.6, 242, 384), null) * 1.9, '素材畫得更大張，畫面要自動跟著變大');
}
/** 只取 .move-fx 的樣式與直式手機那一段，量 --s 算出來的寬 */
async function widths(br, comp) {
  const css = [comp.match(/\.move-fx \{[^}]*\}/)?.[0], comp.match(/@media \(max-aspect-ratio: 3\/4\) \{.*\}/)?.[0], '.side { width: var(--s); height: var(--s); flex: none; }'].join('\n'), out = [];
  for (const [width, height] of [[1920, 950], [2560, 1300], [390, 760]]) for (const q of [376, 2000]) {
    const p = await br.newPage({ viewport: { width, height } }); await p.setContent(`<style>${css}</style><div class="move-fx" style="--q:${q}px;--k2:#000"><div class="stage"><div class="side" id="x"></div></div></div>`);
    out.push(Math.round(await p.evaluate(() => document.getElementById('x').getBoundingClientRect().width))); await p.close();
  }
  assert.deepEqual(out, [376, 540, 376, 540, 234, 234], '全螢幕照素材大小、手機照螢幕寬');
}
const wired = (c) => assert.match(c, /class="move-fx"[^\n]*style="--q:\{moveFxBox\(plan\.attacker\.item, def && plan\.defender\?\.item\)\}px;/, '格子大小沒有照這一場的兩隻算');

await T('A 素材放大不超過 1.15 倍、越大張畫面越大', () => pure(PLAY));
const br = await pwLaunch('v6789-fx-sharp');
if (br) await T('B 真瀏覽器量格子寬度', () => widths(br, COMP));
await T('C 元件接上', () => wired(COMP));
/** 真的把元件播一次：量寬銀幕、特效畫布、衝刺到哪裡 */
async function film(comp) {
  const { compile } = await import('svelte/compiler'), virt = { name: 'v', setup(b) { b.onResolve({ filter: /^virtual:c$/ }, () => ({ path: 'c', namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: compile(comp, { generate: 'client', filename: 'MoveFx.svelte', css: 'injected' }).js.code, resolveDir: join(ROOT, 'src/lib/battle-fx'), loader: 'js' })); } };
  const code = (await build({ stdin: { contents: "import { mount } from 'svelte'; import P from 'virtual:c'; import * as F from '$lib/battle-fx/play'; window.F = F; window.C = mount(P, { target: document.body, props: { mySeat: 0, imageOf: () => '' } });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'silent', conditions: ['browser'], alias: { $lib: join(ROOT, 'src/lib') }, plugins: [stub, virt] })).outputFiles[0].text;
  for (const [width, height, seat, body = 250, calm = false] of [[1920, 950, 0], [1920, 950, 1, 166], [1024, 1366, 0, 166], [390, 760, 0, 250, true]]) {   // 166＝目前最小的素材，格子會壓到下限
    const pg = await br.newPage({ viewport: { width, height }, reducedMotion: calm ? 'reduce' : 'no-preference' });
    try {
      await pg.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body></body>' })); await pg.goto('http://localhost/'); await pg.addScriptTag({ content: code });
      const r = await pg.evaluate(async ([seat, body]) => {
        const mk = (key) => { const k = document.createElement('canvas'); k.width = k.height = 1152; k.getContext('2d').fillRect(0, 0, 1152, 1152); const a = { url: k.toDataURL() + '#' + key, frames: 9, cols: 3, rows: 3, fps: 12, hit: 4 }; return { key, name: key, cards: [], rev: 1, sig: key, w: 384, h: 384, anchor: [192, 370], facing: 'right', note: '', errors: [], height: 1.5, body, actions: [{ ...a, name: 'attack' }, { ...a, url: a.url + 'h', name: 'hurt' }] }; };
        const A = mk('a'), D = mk('d'); F.preloadFx(A); F.preloadFx(D); await new Promise((q) => setTimeout(q, 300));
        const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, m: b.left + b.width / 2 }; }, $ = (q) => document.querySelector(q);
        let near = 1e9, first = null, seen = 0, top = 1e9, spot = null, clip = 0;
        const p = C.run({ seat, move: 'x', attacker: { cardId: '1', item: A }, defender: { cardId: '2', item: D }, hit: true, faint: true, kind: 'Fire', shot: false, slash: false, dmg: 350, big: true, cutin: false }, () => { seen++; at = performance.now(); }); let at = 0;
        for (let i = 0; i < 900 && (i < 20 || $('.move-fx')); i++) { await new Promise(requestAnimationFrame); const b = document.querySelectorAll('.side .body'); if (b.length < 2) continue; const s = document.querySelectorAll('.side'); first ??= { view: box($('.view')), vfx: box($('.vfx')), a: box(s[0]), d: box(s[1]) }; const n = $('.dmg'); if (n) top = Math.min(top, box(n).t - box($('.view')).t); if (/inset/.test(getComputedStyle($('.view')).clipPath)) clip++;
          if (!spot && at && performance.now() - at > 60) { const c = $('.vfx'), g = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0, x = 0, y = 0; for (let j = 0; j < g.length; j += 16) if (g[j + 3] > 245 && g[j] + g[j + 1] + g[j + 2] > 700) { const q = j / 4; k++; x += q % c.width; y += Math.floor(q / c.width); } const v = box(c), m = box(b[1]); spot = { k, x: (v.l + (x / k / c.width) * v.w - m.m) / first.d.w, y: (m.t + m.h - v.t - (y / k / c.height) * v.h) / first.d.h, ratio: (c.width / c.height) / (c.clientWidth / c.clientHeight) }; }
          near = Math.min(near, Math.abs(box(b[0]).m - box(b[1]).m) / first.a.w); }
        await p; return { ...first, near, seen, top, spot, clip, left: !!$('.move-fx') };
      }, [seat, body]);
      const wide = width > height, gap = Math.abs(r.a.m - r.d.m) / r.a.w;
      assert.ok(Math.abs(r.view.t + r.view.h / 2 - height / 2) < 2 && Math.abs(r.view.w - width) < 2, '寬銀幕要在正中間、左右到底'); assert.ok(r.view.h < height * 0.66, `只留中間的部分（${Math.round(r.view.h)}／${height}）`);
      assert.ok(Math.abs(r.vfx.h - r.view.h) < r.view.h * 0.02 && Math.abs(r.vfx.t - r.view.t) < 6, '特效畫布要跟寬銀幕一樣大');
      assert.ok(r.top > -4, `傷害數字與昏厥不可以被寬銀幕切掉（超出 ${Math.round(-r.top)}px）`); assert.ok(Math.abs(r.spot.ratio - 1) < 0.01, '特效畫布比例不對，圖會被壓扁');
      assert.ok(r.spot.k > 20 && Math.abs(r.spot.x) < 0.5 && r.spot.y > 0.15 && r.spot.y < 0.65, `打擊特效要落在對手身上（${JSON.stringify(r.spot)}）`); assert.ok(calm ? r.clip === 0 : r.clip > 0, '開場由中間拉開；減少動態效果時不拉');
      assert.ok(wide ? gap > 1.4 : width < 500 ? gap < 0.75 : gap > 0.9 && gap < 1.5, `兩邊的距離（${gap.toFixed(2)} 格）`); assert.ok(r.near < 0.82, `衝刺要跑到對手面前（還差 ${r.near.toFixed(2)} 格）`); assert.equal(r.seen, 1); assert.equal(r.left, false, '播完不留東西');
    } finally { await pg.close(); }
  }
}
if (br) await T('D 寬銀幕：中間一條、兩邊拉開、衝刺跑得到', () => film(COMP));
const mut = async (n, src, a, b, f) => T('突變要紅：' + n, async () => { assert.equal(src.split(a).length, 2, '突變錨點'); await assert.rejects(async () => f(src.replace(a, () => b)), (e) => e.code === 'ERR_ASSERTION' && !/錨點/.test(e.message)); });
await mut('放大倍率調高', PLAY, 'FX_MAX_ZOOM = 1.15', 'FX_MAX_ZOOM = 1.5', pure);
await mut('只顧攻擊方', PLAY, 'other ? fit(other, me) : Infinity', 'Infinity', pure);
await mut('只顧對手', PLAY, 'Math.min(fit(me, other), other ? fit(other, me) : Infinity)', 'other ? fit(other, me) : fit(me, other)', pure);
await mut('沒算身高縮放', PLAY, '* FX_MAX_ZOOM) / moveFxScale(x, y)', '* FX_MAX_ZOOM)', pure);
await mut('沒有下限', PLAY, 'FX_MIN_BOX = 320', 'FX_MIN_BOX = 10', pure);
await mut('寫死大小', PLAY, '(Math.max(x.w, x.h) * FX_MAX_ZOOM)', '(384 * FX_MAX_ZOOM)', pure);
await mut('沒接上', COMP, '--q:{moveFxBox(plan.attacker.item, def && plan.defender?.item)}px;', '', (c) => wired(c));
if (br) { await mut('全螢幕沒用', COMP, '540px, var(--q))', '540px)', (c) => widths(br, c));
  await mut('演出又變回全螢幕', COMP, 'height: min(100vh, calc(var(--s) * 1.34));', 'height: 100vh;', film); await mut('衝刺沒有跟著拉開的距離', COMP, '46 + spread * 100', '46', film); await mut('特效畫布沒放在寬銀幕裡', COMP, '.vfx { position: absolute; inset: 0;', '.vfx { position: fixed; inset: -200px;', film); await mut('傷害數字太大被切掉', COMP, 'min(12vmin, calc(var(--s) * .16))', '12vmin', film);
  await mut('特效座標沒扣掉寬銀幕的位置', COMP, 'r.bottom - view.top;', 'r.bottom;', film); await mut('特效畫布高度用整個螢幕', COMP, 'h = view.height; c.width', 'h = innerHeight; c.width', film); await mut('開場沒拉開', COMP, 'calm || ms >= 140', 'true', film); await mut('減少動態效果時也拉開', COMP, 'calm || ms >= 140', 'ms >= 140', film); await br.close(); }
console.log(`\n${pass} 過、${bad} 紅`); process.exit(bad ? 1 : 0);
