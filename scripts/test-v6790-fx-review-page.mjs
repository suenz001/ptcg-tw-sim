// v6.790（站長 2027-01-02：「要加，並且把按鈕那些拉到上方，最好是能不用滑鼠滾輪滑動頁面就能按到」）
//   A 一次通過的判準：維護 AI 審的就是這一版、資料沒錯、站長還沒看過。
//   B 真瀏覽器：電腦版一個畫面看得到全部按鈕；按兩下才存、只寫一次、別台裝置的「要重畫」不被蓋掉。
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const DIR = mkdtempSync(join(tmpdir(), 'v6790-')); process.on('exit', () => { try { rmSync(DIR, { recursive: true, force: true }); } catch { /* */ } });
const MAN = rd('src/lib/battle-fx/manifest.ts'), ADM = rd('src/routes/[page=animations]/+page.svelte');
let n = 0, pass = 0, bad = 0;
const mod = async (ts) => { const f = join(DIR, `m${n++}.mjs`); writeFileSync(f, transformSync(ts, { loader: 'ts', format: 'esm' }).code); return import(pathToFileURL(f).href); };
const T = async (name, f) => { try { await f(); pass++; console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n  ' + String(e?.stack ?? e).slice(0, 600)); } };
const SIG = 'abcdef012345';

async function rule(src) {
  const m = await mod(src); assert.equal(typeof m.fxBulkPass, 'function', '沒有判準函式');
  const it = (key, o = {}) => ({ key, rev: 2, sig: SIG, errors: [], ...o }), all = [it('a'), it('b', { rev: 3 }), it('c', { sig: 'ffffffffffff' }), it('d', { errors: ['壞'] }), it('e'), it('f'), it('g'), it('fx_h'), it('constructor')];
  const ck = m.readFxChecked({ v: 1, ok: { a: `2-${SIG}`, b: `2-${SIG}`, c: `2-${SIG}`, d: `2-${SIG}`, f: `2-${SIG}`, g: `2-${SIG}`, fx_h: `2-${SIG}`, z: 5 } });
  const rv = { f: { rev: 2, sig: SIG, v: 'redo', note: 'x', at: 1 }, g: { rev: 2, sig: SIG, v: 'pass', note: '', at: 1 }, a: { rev: 1, sig: SIG, v: 'redo', note: '舊的', at: 1 } };
  assert.deepEqual(m.fxBulkPass(all, rv, ck).map((x) => x.key), ['a', 'fx_h'], '換過圖、資料錯、沒審過、站長看過的都不可以一起通過');
  for (const x of [null, {}, [], 'x', { v: 2, ok: { a: 'x' } }, { v: 1, ok: null }]) assert.deepEqual(m.readFxChecked(x), {});
}
await T('A 一次通過的判準', () => rule(MAN));
await T('A-M 判準的突變都會紅', async () => { for (const [a, b] of [['!it.errors.length && ', ''], ["`${it.rev}-${it.sig}`", "checked[it.key]"], [" && fxStatus(it, reviews) === 'new'", ''], ['d?.v === 1 && ', 'd && '], ['Object.hasOwn(checked, it.key) && ', '(checked[it.key] ||= `${it.rev}-${it.sig}`) && ']]) { assert.equal(MAN.split(a).length, 2, '錨點：' + a); await assert.rejects(() => rule(MAN.replace(a, () => b)), assert.AssertionError, '存活：' + a); } });

const browser = await pwLaunch('v6790 動畫檢查頁版面');
if (browser) {
  const { compile } = await import('svelte/compiler');
  const STUB = {
    'firebase/auth': 'export const onAuthStateChanged = (_, f) => { f(T.user); return () => {}; };', '$lib/firebase': 'export const auth = {}, db = {};', '$app/paths': "export const base = '/b';", '$lib/img-retry': 'export const retryImg = () => {};',
    'firebase/firestore': "export const deleteField = () => '__del'; export const doc = (_, a, b) => a + '/' + b; export const getDoc = async (p) => { T.reads.push(p); if (T.noRead) throw new Error('x'); return { data: () => T.review }; }; export const setDoc = async (p, d, o) => { if (T.fail) throw new Error('permission-denied'); T.writes.push([p, d, o]); };",
    '$lib/cards/pool': "export const loadAllSetsSettled = async () => [{ supertype: 'Pokemon', name: '超級噴火龍Xex', imageUrl: T.png(10, 14), subtype: 'ex', pokemonType: 'Fire', attacks: [{ name: '烈獄狂火X', damage: '130' }] }];",
  };
  const bundleAdmin = async (ADM) => (await build({ stdin: { contents: "import { mount } from 'svelte'; import P from 'virtual:page'; window.__mount = () => mount(P, { target: document.body });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'silent', conditions: ['browser'],
    plugins: [{ name: 'x', setup(b) {
      b.onResolve({ filter: /^virtual:page$/ }, () => ({ path: 'p.svelte', namespace: 'p' })); b.onLoad({ filter: /.*/, namespace: 'p' }, () => ({ contents: compile(ADM, { generate: 'client', filename: 'p.svelte', css: 'injected' }).js.code, loader: 'js', resolveDir: ROOT }));
      b.onResolve({ filter: /^(firebase\/|\$lib\/|\$app\/)/ }, (a) => (STUB[a.path] ? { path: a.path, namespace: 's' } : { path: join(ROOT, 'src/lib', a.path.slice(5) + (a.path.endsWith('.svelte') ? '' : '.ts')) })); b.onLoad({ filter: /\.svelte$/, namespace: 'file' }, (a) => ({ contents: compile(readFileSync(a.path, 'utf8'), { generate: 'client', filename: a.path, css: 'injected' }).js.code, loader: 'js', resolveDir: dirname(a.path) })); b.onLoad({ filter: /.*/, namespace: 's' }, (a) => ({ contents: 'const T = window.T;' + STUB[a.path], loader: 'js' }));
    } }] })).outputFiles[0].text;
  const ITEM = (i) => ({ name: `寶可夢${i}`, cards: [i ? `寶可夢${i}` : '超級噴火龍Xex'], rev: 2, sig: SIG, cell: [384, 384], anchor: [192, 360], facing: 'right', height: 1.7, note: '小秘書的備註，'.repeat(12), actions: { attack: { file: 'attack.webp', frames: 15, cols: 5, fps: 12, hit: 9 }, hurt: { file: 'hurt.webp', frames: 6, cols: 3, fps: 12 } } });
  const index = { v: 1, items: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`p${i}`, ITEM(i)])), effects: { boom: { name: '爆炸', rev: 1, sig: SIG, types: ['Fire'], layers: [{ file: 'hit.webp', cell: [256, 256], frames: 16, cols: 4, fps: 20, at: 'hit' }] } } };
  const reviewed = { v: 1, ok: { p0: `2-${SIG}`, p1: `2-${SIG}`, p2: `1-${SIG}`, p3: `2-${SIG}`, p4: `2-${SIG}`, fx_boom: `1-${SIG}` } }, R4 = { p4: { rev: 2, sig: SIG, v: 'redo', note: '眼睛', at: 1 } };
  // 全站導覽列（上 57px、下 56px）：這一頁要蓋住它，按鈕才不會被推出畫面或被擋住
  const BARS = '<div style="position:sticky;top:0;height:57px;z-index:60;background:#fff"></div><div style="position:fixed;bottom:0;left:0;right:0;height:56px;z-index:40;background:#fff"></div>';
  const use = async (o, f) => {
    const pg = await browser.newPage({ viewport: { width: o.w ?? 1366, height: o.h ?? 650 } }), errs = []; pg.on('pageerror', (e) => errs.push(String(e))); const im = {};
    await pg.route('**/*', async (rt) => { const u = new URL(rt.request().url()), H = { 'access-control-allow-origin': '*' }, js = (b) => rt.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(b) });
      if (rt.request().isNavigationRequest()) return rt.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><style>body{margin:0;padding-bottom:56px}</style><body>' + BARS + '</body>' });
      if (u.pathname.endsWith('/index.json')) return js(o.list ? { ...index, items: o.list() } : index); if (u.pathname.endsWith('/reviewed.json')) return o.noList ? rt.fulfill({ status: 404, headers: H, body: '' }) : js(reviewed);
      const b = im[u.pathname.split('/').pop()]; return b ? rt.fulfill({ headers: H, contentType: 'image/png', body: b }) : rt.fulfill({ status: 404, body: '' }); });
    await pg.goto('http://localhost/admin-animations');
    await pg.evaluate((c) => { const png = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; k.getContext('2d').fillRect(0, 0, w, h); return k.toDataURL('image/png'); }; window.T = { ...c, png, reads: [], writes: [], user: { email: 'suenz001@yahoo.com.tw' } }; }, { review: o.review ?? null, noRead: !!o.noRead, fail: !!o.fail });
    for (const [f, a] of [['attack.webp', [1920, 1152]], ['hurt.webp', [1152, 768]], ['hit.webp', [1024, 1024]]]) im[f] = Buffer.from((await pg.evaluate(([w, h]) => T.png(w, h), a)).split(',')[1], 'base64');
    await pg.addScriptTag({ content: o.code ?? CODE }); await pg.evaluate(() => window.__mount()); await pg.waitForTimeout(500);
    try { await f(pg, () => pg.evaluate(() => T.writes)); assert.deepEqual(errs, []); } finally { await pg.close(); }
  };
  const bundleTest = (src) => bundleAdmin(src), CODE = await bundleTest(ADM), BULK = (pg) => pg.locator('button', { hasText: /一次通過|再按一次確定/ });
  const layout = async (code) => { for (const [w, h] of [[1366, 650], [1920, 950], [1280, 600], [1024, 768]]) for (const k of [0, 60]) await use({ w, h, code }, async (pg) => {
    await pg.locator('.list button').nth(k).click(); await pg.waitForTimeout(150);
    const r = await pg.evaluate(() => { const H = innerHeight, sec = document.querySelector('.cols > section'), q = [...document.querySelectorAll('header button, .bar button, .bar select, .why input, canvas')]; return { out: q.filter((e) => { const b = e.getBoundingClientRect(); return b.top < 0 || b.bottom > H || b.width < 1; }).map((e) => e.textContent || e.tagName), n: q.length, top: document.querySelector('.top').getBoundingClientRect().bottom, H, page: [document.documentElement.scrollHeight, document.querySelector('main').scrollHeight - document.querySelector('main').clientHeight], hid: q.filter((e) => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !(t && (e === t || e.contains(t))); }).map((e) => e.textContent || e.tagName), scroll: sec.scrollHeight - sec.clientHeight, ok: document.querySelector('.acts .ok').getBoundingClientRect().top, view: document.querySelector('canvas')?.getBoundingClientRect().height ?? 999 }; });
    assert.ok(r.n > 10); assert.deepEqual(r.hid, [], '被別的東西擋住'); assert.ok(r.page[0] <= r.H && r.page[1] <= 0, '整頁還能往下捲 ' + r.page); assert.deepEqual(r.out, [], `${w}x${h} 第 ${k} 項要滑才看得到`); assert.ok(r.top <= r.H, '超過一個畫面'); assert.ok(r.ok < 200, '通過鈕要在最上面'); assert.ok(r.view >= 150, `圖太小 ${r.view}`); if (!k) assert.ok(r.scroll <= 1, `右邊還要捲 ${r.scroll}`);
  }); };
  await T('B1 電腦版：全部按鈕和圖都在同一個畫面', () => layout());
  const bulk = async (code) => {
    await use({ code }, async (pg, W) => {
      assert.match(await BULK(pg).innerText(), /一次通過（全部 5 項）/); await BULK(pg).dblclick(); await pg.waitForTimeout(600); assert.equal((await W()).length, 0, '第一下、連點都不可以存'); assert.match(await BULK(pg).innerText(), /再按一次確定，通過這 5 項/);
      await pg.evaluate((r) => { T.review = { items: r }; }, R4);   // 這時別台裝置按了「要重畫」
      await BULK(pg).click(); await pg.waitForTimeout(200); const w = await W(); assert.equal(w.length, 1, '只寫一次'); assert.equal(w[0][0], 'config/fxReview'); assert.deepEqual(w[0][2], { merge: true });
      assert.deepEqual(Object.keys(w[0][1].items).sort(), ['fx_boom', 'p0', 'p1', 'p3'], '剛按的要重畫、舊版本的不可以被一起通過'); for (const x of Object.values(w[0][1].items)) assert.ok(x.v === 'pass' && x.sig === SIG && x.note === '' && x.at > 1e12); assert.equal(w[0][1].items.p0.rev, 2); assert.equal(w[0][1].items.fx_boom.rev, 1);
      assert.equal(await pg.locator('.list .s-pass').count(), 4); assert.equal(await pg.locator('.list .s-redo').count(), 1); assert.equal(await BULK(pg).count(), 0); assert.match(await pg.locator('body').innerText(), /已通過 4 項/);
    });
    await use({ code }, async (pg, W) => { await BULK(pg).click(); await pg.evaluate(() => { T.noRead = true; }); await pg.waitForTimeout(600); await BULK(pg).click(); await pg.waitForTimeout(200); assert.equal((await W()).length, 0, '讀不到之前的結果不可以整批寫'); });
  };
  const edge = async (code) => {
    // 第一下之後清單變多 ⇒ 要重新確認，不可以把沒看過的數量一起寫進去
    let many = false; const list = () => Object.fromEntries(Object.entries(index.items).filter(([k]) => many || k === 'p0'));
    await use({ code, list }, async (pg, W) => { assert.match(await BULK(pg).innerText(), /全部 2 項/); await BULK(pg).click(); many = true; await pg.getByRole('button', { name: '重新讀取' }).click(); await pg.waitForTimeout(700); assert.match(await BULK(pg).innerText(), /一次通過（全部 5 項）/); await BULK(pg).click(); await pg.waitForTimeout(200); assert.equal((await W()).length, 0); });
    // 正在寫退件原因的那一隻不可以順手通過；存完篩選回到全部
    await use({ code }, async (pg, W) => { await pg.getByRole('button', { name: /^AI 審過/ }).click(); await pg.locator('.list button').first().click(); await pg.getByLabel('要重畫的原因').fill('手畫錯'); await BULK(pg).click(); await pg.waitForTimeout(600); await BULK(pg).click(); await pg.waitForTimeout(200); assert.ok(!('p0' in (await W())[0][1].items)); assert.equal(await pg.getByLabel('要重畫的原因').inputValue(), '手畫錯'); assert.equal(await pg.locator('.list button').count(), 61); });
    await use({ code }, async (pg, W) => { await BULK(pg).click(); await pg.waitForTimeout(6300); await BULK(pg).click(); await pg.waitForTimeout(200); assert.equal((await W()).length, 0, '6 秒後要重新確認'); });
  };
  await T('B5 確認的就是當時那一批、正在寫原因的不通過、過時要重新確認', () => edge());
  await T('B2 一次通過：按兩下、只寫一次、不蓋掉要重畫；讀不到結果就不寫', () => bulk());
  await T('B3 沒有審查清單 ⇒ 沒有按鈕；存檔失敗要說、狀態不變；篩選 AI 審過', async () => {
    await use({ noList: true }, async (pg) => assert.equal(await BULK(pg).count(), 0));
    await use({ fail: true }, async (pg) => { await BULK(pg).click(); await pg.waitForTimeout(600); await BULK(pg).click(); await pg.waitForTimeout(200); assert.match(await pg.locator('body').innerText(), /沒有存進去/); assert.equal(await pg.locator('.list .s-pass').count(), 0); });
    await use({}, async (pg) => { await pg.getByRole('button', { name: /^AI 審過/ }).click(); assert.equal(await pg.locator('.list button').count(), 5); });
  });
  await T('B4 手機：不會左右滑，往下捲時通過鈕還在', () => use({ w: 360, h: 640 }, async (pg) => { const d = await pg.evaluate(() => { const m = document.querySelector('main'); m.scrollTo(0, 700); return [m.scrollWidth, m.clientWidth]; }); assert.ok(d[0] <= d[1], d.join()); const b = await pg.locator('.acts .ok').boundingBox(); assert.ok(b.y >= 0 && b.y < 200, String(b.y)); }));
  await T('B-M 突變都會紅', async () => { for (const [a, b, f] of [['.fit { height: 100%;', '.fit {', layout], ['position: fixed; inset: 0; z-index: 70;', '', layout], ['if (Date.now() - armAt < 500) return;', '', bulk], ['want.get(it.key) === verOf(it) && ', '', null], ['disarm(); forgetBrokenFx();', 'forgetBrokenFx();', edge], [' && it.key !== typing', '', edge], ['armTimer = setTimeout(disarm, 6000);', '', edge], ["if (filter === 'ok') filter = 'all';", '', edge], ['.cols > section > .view { flex: 1 1 200px;', '.cols > section > .view { flex: none;', layout], ['await loadReviews(); if (reviewErr) return;', '', bulk], ['if (!armed) { armed =', 'if (!armed) armed = new Map(bulk.map((it) => [it.key, verOf(it)])); if (false) { armed =', bulk]]) { assert.equal(ADM.split(a).length, 2, '錨點：' + a); if (!f) continue;   // 重新讀取會先解除確認 ⇒ 這一道是第二層保險，等價
      const c = await bundleTest(ADM.replace(a, () => b)); await assert.rejects(() => f(c), assert.AssertionError, '存活：' + a); } });
  await use({ w: 1366, h: 650, review: { items: R4 } }, (pg) => process.env.SHOT ? pg.screenshot({ path: process.env.SHOT }) : null);
  await browser.close();
}
console.log(`[v6790] ${pass} 通過、${bad} 失敗`); process.exit(bad ? 1 : 0);
