// v6.770（公開）官網停機應變：卡圖來源選「官方原圖」時，官網（和同樣去官網抓的圖片代理）抓不到 ⇒ 自動改用本站縮圖；
//   LINE 等 App 內建瀏覽器按 Google 登入不再停在空白頁；後台把玩家寫得到的欄位都跳脫（顯示與按鈕參數）。
//   背景：台灣官網 2026-12-27 23:00～2027-01-04 停機；正式站當時選「官方原圖」，實測擋掉官網與代理 ⇒ 20 張卡圖 40 秒全空。
//   A 官網掛掉　B 官網卡住　N 真瀏覽器（延遲載入、25 張同時卡住、重新整理）　C 放大檢視　D 官網正常不多抓　E 全部都掛不連發　F 換卡　G 下載牌組圖　L 內建瀏覽器　M 後台　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { U, T, kind, use } from './lib/img-rig.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '912cc945416e63a6c72eaca97dd2f4fb6b356a52', FILE = 'src/lib/img-retry.ts';
const read = (p) => normEol(readFileSync(join(ROOT, p), 'utf8')), SRC = read(FILE), ADMIN = read('oracle-admin/admin.html');
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 12).join('\n     ')); } };
const net = (f, pref = 'official') => Object.assign((u) => f(kind(u), u), { pref });
const C = {
  /** 官網與代理都回錯誤 ⇒ 盤面、一般小圖、放大檢視都馬上是縮圖，而且每張最多抓 3 次。 */
  async down(s) {
    for (const o of [{ art: true }, { art: false }, { art: false, width: 840 }]) await use(s, net((k) => (k === 'thumb' ? 100 : 'err')), async (r) => { const l = [0, 1, 2].map((i) => r.card(i, { ...o, src: U(i) })); await r.run(1500); assert.ok(l.every((x) => x.ok() && x.k() === 'thumb'), JSON.stringify(o) + JSON.stringify(r.log.map((x) => x.k))); assert.ok(r.log.length <= 9, '次數 ' + r.log.length); });
    // 後台選縮圖時，放大檢視照樣是官方原圖 ⇒ 也要有退路
    await use(s, net((k) => (k === 'thumb' ? 100 : 'err'), null), async (r) => { const a = r.card(1, { art: false, width: 840, src: U(1) }); await r.run(1000); assert.ok(a.ok()); assert.equal(a.k(), 'thumb'); });
  },
  /** 官網與代理掛著不回 ⇒ 手機盤面 4 秒內、放大檢視 6 秒內、其他小圖 6.5 秒內出現；25 張同時卡住也一樣（不是一輪 3 張慢慢換）；之後新畫的直接用縮圖。 */
  async hang(s) {
    for (const [o, ms] of [[{ art: true }, 4000], [{ art: false, width: 840 }, 6000], [{ art: false }, 6500]]) await use(s, net((k) => (k === 'thumb' ? 100 : null)), async (r) => { const a = r.card(1, { ...o, src: U(1) }); await r.run(ms); assert.ok(a.ok(), JSON.stringify(o)); assert.equal(a.k(), 'thumb'); });
    await use(s, net((k) => (k === 'thumb' ? 100 : null)), async (r) => { const l = Array.from({ length: 25 }, (_, i) => r.card(i, { art: false, src: U(i) })); await r.run(6500); assert.ok(l.every((x) => x.ok() && x.k() === 'thumb'), '25 張'); const n = r.n('official'), b = r.card(40, { art: false, src: U(40) }); await r.run(200); assert.ok(b.ok()); assert.equal(r.n('official'), n + 1); });
  },
  /** 放大檢視：原圖慢 ⇒ 先給縮圖，原圖好了換上；原圖夠快 ⇒ 完全不碰縮圖。關掉或換卡 ⇒ 背景那張停掉、不會蓋回舊卡。 */
  async zoom(s) {
    await use(s, net((k) => (k === 'official' ? 9000 : 100)), async (r) => { const a = r.card(1, { art: false, width: 840, src: U(1) }); await r.run(4900); assert.equal(a.k(), 'official'); await r.run(400); assert.ok(a.ok()); assert.equal(a.k(), 'thumb'); await r.run(9500); assert.equal(a.k(), 'official'); assert.ok(a.ok()); });
    await use(s, net((k) => (k === 'official' ? 3000 : 100)), async (r) => { const a = r.card(1, { art: false, width: 840, src: U(1) }); await r.run(30000); assert.equal(a.k(), 'official'); assert.equal(r.log.length, 1); });
    await use(s, net((k, u) => (k === 'official' ? (u.includes('10502') ? 50 : 9000) : 100)), async (r) => { const a = r.card(1, { art: false, width: 840, src: U(1) }); await r.run(5200); a.h.update({ url: U(2), width: 840 }); a.im.src = U(2); assert.equal(r.c.bg, 0, '換卡就停'); await r.run(30000); assert.ok(a.im.src.includes('10502'), a.im.src); assert.equal(r.c.bg, 0); });
    await use(s, net((k) => (k === 'official' ? 9000 : 100)), async (r) => { const a = r.card(1, { art: false, width: 840, src: U(1) }); await r.run(5200); assert.equal(r.c.bg, 1); a.h.destroy(); assert.equal(r.c.bg, 0); await r.run(30000); assert.equal(a.k(), 'thumb'); });
  },
  /** 官網正常 ⇒ 尊重後台選的官方原圖，一張縮圖都不抓。 */
  async normal(s) { await use(s, net(() => 300), async (r) => { const l = [0, 1, 2, 3].map((i) => r.card(i, { art: i < 2, width: i === 3 ? 840 : undefined, src: U(i) })); await r.run(60000); assert.ok(l.every((x) => x.ok() && x.k() === 'official')); assert.equal(r.log.length, 4); });
    // 慢但一直有圖出來 ⇒ 不算掛掉；一直出不來才換
    let n = 0; await use(s, net(() => 2500 * ++n), async (r) => { const l = Array.from({ length: 8 }, (_, i) => r.card(i, { art: false, src: U(i) })); await r.run(30000); assert.ok(l.every((x) => x.ok() && x.k() === 'official')); });
    // 兩張失敗、其他正常 ⇒ 只有那兩張換；背景分頁不判定
    await use(s, net((k, u) => (k === 'official' && /1050[01]\./.test(u) ? 'err' : 200)), async (r) => { const l = Array.from({ length: 5 }, (_, i) => r.card(i, { art: false, src: U(i) })); await r.run(9000); assert.deepEqual(l.map((x) => x.k()), ['thumb', 'thumb', 'official', 'official', 'official']); });
    await use(s, net((k) => (k === 'thumb' ? 100 : null)), async (r) => { r.card(1, { art: false, src: U(1) }); await r.run(12000); assert.equal(r.n('thumb'), 0, '背景不判定'); }, { hidden: true }); },
  /** 三條路都掛 ⇒ 不連發；選縮圖時縮圖自己壞掉也不會來回重抓。 */
  async allDown(s) {
    for (const pref of ['official', null]) for (const width of [undefined, 840]) await use(s, net(() => 'err', pref), async (r) => { r.card(1, { art: false, width, src: pref || width ? U(1) : T(1) }); await r.run(300000); assert.ok(r.log.length <= 10, '五分鐘共 ' + r.log.length); assert.ok(r.log.filter((x) => x.at > r.log[0].at + 40000).every((x, i, l) => !i || x.at - l[i - 1].at >= 29000), '四次用完後最快 30 秒一次'); const at = r.log.map((x) => x.at); assert.ok(r.log.filter((x, i) => i && x.k === 'official' && at[i] - at[i - 1] < 900).length <= (pref || width ? 0 : 1), '官網不連發'); });
  },
  /** 訊號恢復、換成別張卡 ⇒ 縮圖這條退路重新可用。 */
  async rebind(s) {
    let up = false; await use(s, net((k) => (up && k === 'thumb' ? 100 : 'err')), async (r) => { const a = r.card(1, { art: false, src: U(1) }); await r.run(60000); assert.ok(!a.ok()); up = true; window.dispatchEvent(new Event('online')); await r.run(5000); assert.ok(a.ok()); a.h.update({ url: U(2) }); a.im.src = U(2); await r.run(3000); assert.ok(a.ok()); assert.equal(a.im.src, T(2)); });
  },
};
await t('A 官網和代理都掛掉 ⇒ 小圖、放大檢視馬上改用縮圖', () => C.down(SRC));
await t('B 官網和代理卡住不回 ⇒ 盤面 4 秒、放大檢視 6 秒內看得到', () => C.hang(SRC));
await t('C 放大檢視：慢 ⇒ 先縮圖再換原圖；快 ⇒ 不碰縮圖；換卡、關閉不殘留', () => C.zoom(SRC));
await t('D 官網正常 ⇒ 一張縮圖都不抓', () => C.normal(SRC));
await t('E 全部都掛 ⇒ 不連發', () => C.allDown(SRC));
await t('F 訊號恢復、換卡 ⇒ 退路重新可用', () => C.rebind(SRC));
const browser = await pwLaunch('v6770 卡圖與登入鈕');
/** 真瀏覽器：官網與代理照 mode 處理，縮圖正常。上面 25 張一般小圖，下面 60 張延遲載入。 */
async function realPage(src, mode, { reload = false } = {}) {
  const js = (await build({ stdin: { contents: `import { retryImg } from './img-retry'; import { cardThumb } from './cards/thumb'; const add = (i, lazy) => { const u = 'https://asia.pokemon-card.com/tw/card-img/tw000' + (10500 + i) + '.png', im = document.createElement('img'); im.id = 'c' + i; if (lazy) im.loading = 'lazy'; im.style.cssText = 'width:60px;height:84px;' + (lazy ? 'display:block;margin-bottom:60px' : ''); im.src = cardThumb(u); document.body.append(im); retryImg(im, u); }; for (let i = 0; i < 25; i++) add(i, false); for (let i = 25; i < 85; i++) add(i, true);`, loader: 'ts', resolveDir: join(ROOT, 'src/lib') }, write: false, bundle: true, format: 'iife', logLevel: 'error', plugins: [{ name: 'x', setup(b) { b.onLoad({ filter: /img-retry\.ts$/ }, (a) => ({ contents: src, loader: 'ts', resolveDir: dirname(a.path) })); } }] })).outputFiles[0].text;
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }), n = { thumb: 0, proxy: 0, official: 0 };
  await page.route('**/*', async (r) => { const u = r.request().url(); if (r.request().isNavigationRequest()) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' }); const k = kind(u); n[k]++; if (k !== 'thumb' && mode === 'hang') return; if (k !== 'thumb' && mode === 'err') return r.abort(); return r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="45" height="63"/>' }); });
  await page.addInitScript(() => localStorage.setItem('ptcg_thumb_src_v1', 'official')); await page.goto('http://t.test/'); await page.addScriptTag({ content: js });
  const seen = () => page.evaluate(() => [...document.images].filter((i) => { const b = i.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; }).map((i) => i.complete && i.naturalWidth > 0 && i.src.includes('github.io')));
  await page.waitForTimeout(mode === 'hang' ? 7500 : 1500); const first = await seen(), far = await page.evaluate(() => document.getElementById('c84').naturalWidth), at = { ...n };
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(900); const bottom = await seen();
  let again = null; if (reload) { await page.reload(); await page.addScriptTag({ content: js }); await page.waitForTimeout(700); again = await seen(); }
  await page.close(); return { first, far, bottom, again, at };
}
if (browser) await t('N 真瀏覽器：官網卡住 ⇒ 7.5 秒內看得到的全部出現（含延遲載入），捲到底馬上有，重新整理不用再等；沒看到的不先抓', async () => {
  const r = await realPage(SRC, 'hang', { reload: true }); assert.ok(r.first.length > 25, '要有延遲載入的在畫面上 ' + r.first.length); for (const k of ['first', 'bottom', 'again']) assert.ok(r[k].length && r[k].every(Boolean), k + JSON.stringify(r)); assert.equal(r.far, 0); assert.ok(r.at.thumb < 85);
  const e = await realPage(SRC, 'err'); assert.ok(e.first.every(Boolean) && e.bottom.every(Boolean)); const ok = await realPage(SRC, 'ok'); assert.equal(ok.at.thumb, 0); assert.ok(ok.first.every((x) => !x));
  if (hasBaseCommit(ROOT, BASE)) { const b = await realPage(normEol(readBaseBlob(ROOT, BASE, FILE).out), 'hang'); assert.ok(b.first.every((x) => !x), 'v6.769 要重現空白'); }
});
await t('G 下載牌組圖：代理抓不到 ⇒ 改用縮圖；取消就停', async () => {
  const js = (await build({ stdin: { contents: read('src/lib/decks/deck-image.ts').replace('async function loadExportImage', 'export async function loadExportImage'), loader: 'ts', resolveDir: join(ROOT, 'src/lib/decks') }, alias: { '$lib': join(ROOT, 'src/lib') }, write: false, bundle: true, format: 'esm', logLevel: 'error' })).outputFiles[0].text;
  const keep = globalThis.Image, M = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  try {
    const got = []; let bad = true; globalThis.Image = class { removeAttribute() {} set src(u) { got.push(kind(u)); if (bad === null) return; setTimeout(() => (kind(u) === 'proxy' && bad ? this.onerror() : this.onload()), 1); } };
    await M.loadExportImage(U(1)); assert.deepEqual(got, ['proxy', 'thumb']); bad = false; got.length = 0; await M.loadExportImage(U(1)); assert.deepEqual(got, ['proxy']);
    bad = null; got.length = 0; const ac = new AbortController(), p = M.loadExportImage(U(1), ac.signal); ac.abort(); await assert.rejects(() => p, { name: 'AbortError' }); assert.deepEqual(got, ['proxy']);
  } finally { globalThis.Image = keep; }
});

// ── 內建瀏覽器 ──
const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ', AND = 'Mozilla/5.0 (Linux; Android 15; Pixel 9';
const UAS = [
  ['line', IOS + 'Mobile/15E148 Safari Line/15.20.0'], ['line', AND + '; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/140.0 Mobile Safari/537.36 Line/15.20.0/IAB'],
  ['other', IOS + 'Mobile/22A3354 [FBAN/FBIOS;FBAV/490.0]'], ['other', AND + '; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0;]'], ['other', IOS + 'Mobile/22A3354 Instagram 350.0.0 (iPhone16,1)'], ['other', AND + ') AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36 Instagram 350.0'],
  [null, IOS + 'Version/18.0 Mobile/15E148 Safari/604.1'], [null, IOS + 'Mobile/15E148'], [null, IOS + 'CriOS/140.0 Mobile/15E148 Safari/604.1'], [null, AND + ') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'], [null, 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0'], [null, 'Mozilla/5.0 (X11) Headline/1.0'],
];
await t('L1 認得 LINE／FB／IG，不誤判 Safari、Chrome、裝到桌面的網站', async () => {
  const js = (await build({ entryPoints: [join(ROOT, 'src/lib/auth/in-app-browser.ts')], write: false, bundle: true, format: 'esm' })).outputFiles[0].text, M = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
  for (const [want, ua] of UAS) assert.equal(M.inAppBrowser(ua), want, ua);
  assert.equal(M.lineExternalUrl('https://www.ptcg-tw-sim.com/game?mode=online&room=AB12#x'), 'https://www.ptcg-tw-sim.com/game?mode=online&room=AB12&openExternalBrowser=1#x'); assert.equal(M.lineExternalUrl('https://a.b/?openExternalBrowser=1'), '');
});
if (browser) await t('L2 真的按按鈕：LINE 換外部瀏覽器、FB 顯示提示、Safari 照舊；綁定 Google 也一樣', async () => {
  const { compile } = createRequire(import.meta.url)('svelte/compiler');
  const js = (await build({ stdin: { contents: `import { mount } from 'svelte'; import B from './src/lib/auth/GoogleAuthButton.svelte'; mount(B, { target: document.body, props: JSON.parse(document.body.dataset.props) });`, resolveDir: ROOT, loader: 'js' }, write: false, bundle: true, format: 'iife', logLevel: 'error', alias: { '$lib': join(ROOT, 'src/lib') }, plugins: [{ name: 'x', setup(b) {
    b.onResolve({ filter: /google-auth$/ }, () => ({ path: 'ga', namespace: 'fake' })); b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ resolveDir: ROOT, contents: `import { writable } from 'svelte/store'; export { authUiState } from './src/lib/auth/google-flow'; export const googleAuthBusy = writable(false), googleAuthRevision = writable(0); export const continueGoogle = async () => { window.popups = (window.popups || 0) + 1; return {}; }; export const disconnectGoogle = continueGoogle;`, loader: 'ts' }));
    b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', css: 'injected' }).js.code, loader: 'js', resolveDir: dirname(a.path) })); } }] })).outputFiles[0].text;
  const press = async (ua, props = {}, url = 'http://t.test/game?mode=online', times = 1) => {
    const page = await browser.newPage({ userAgent: ua, viewport: { width: 390, height: 700 } }), nav = [];
    await page.route('**/*', (r) => { nav.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: `<!doctype html><body data-props='${JSON.stringify(props)}'></body>` }); });
    await page.goto(url); await page.addScriptTag({ content: js }); const before = await page.locator('body').innerText(); for (let i = 0; i < times; i++) await page.locator('.google-signin').click(); await page.waitForTimeout(250);
    const o = { before, nav: nav.slice(1), text: await page.locator('body').innerText().catch(() => ''), popups: await page.evaluate(() => window.popups || 0), dialog: await page.locator('dialog').count(), wide: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth) }; await page.close(); return o;
  };
  const member = { linkOnly: true, user: { uid: 'u', isAnonymous: false, email: 'a@b.c', providerData: [{ providerId: 'password', email: 'a@b.c' }] } };
  for (const p of [{}, member]) {
    const line = await press(UAS[0][1], p); assert.deepEqual(line.nav, ['http://t.test/game?mode=online&openExternalBrowser=1']); assert.ok(!line.before.includes('Safari'), '還沒按不顯示說明');
    assert.equal((await press(UAS[2][1], p, undefined, 2)).popups + (await press(UAS[2][1], p, undefined, 2)).dialog, 1, '看過提示還是再按 ⇒ 照原本的方式');
    const fb = await press(UAS[2][1], p); assert.deepEqual([fb.nav.length, fb.popups, fb.dialog, fb.wide], [0, 0, 0, false]); assert.match(fb.text, /Safari 或 Chrome/); assert.match(fb.text, /複製網址/);
  }
  const again = await press(UAS[0][1], {}, 'http://t.test/game?openExternalBrowser=1'); assert.equal(again.nav.length, 0); assert.match(again.text, /Safari 或 Chrome/);
  const safari = await press(UAS[6][1]); assert.deepEqual([safari.popups, safari.nav.length], [1, 0]); assert.ok(!safari.text.includes('複製網址')); assert.equal((await press(UAS[6][1], member)).dialog, 1);
});
await browser?.close();

// ── 後台 ──
const EVIL = `x"'><img src=x onerror=1>\\');alert(1)//&#39;`;
const slice = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, a); const j = src.indexOf(b, i); assert.ok(j > i, b); return src.slice(i, j); };
/** 抽出後台真正的函式來跑；沒用到的外部函式給最小替身。 */
function admin(src) {
  const code = slice(src, 'function escapeHtml(s) {', '\n// ── Deck modal') + slice(src, 'function jsArgAttr(v)', '\n') + '\n' + slice(src, 'function renderFeedbackItem(f)', 'window.loadReplyDraft') + slice(src, 'function mrSeatTag(rec, seat)', '// v1.22：matchRecord 的') + slice(src, 'function renderMatchRow(r)', '// v1.23：把搜尋字串裡');
  const room = slice(src, src.includes('function renderRoomRow(') ? 'function renderRoomRow(' : 'renderRoomRow =', 'function escapeHtml(s) {');
  return new Function('fbEmailCache', 'playerLink', 'fmtMatchTime', 'fmtMatchDuration', 'detectMainPokemon', 'detectMainFromCardCounts', 'uidEmailMap', code + room + '\nreturn { renderFeedbackItem, renderMatchRow, renderRoomRow, escapeHtml, jsArgAttr };')({}, (x) => String(x).replace(/[<>&"']/g, ''), () => '-', () => '-', () => '', () => '', new Map());
}
const decode = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** 每顆按鈕真的執行一次：參數要原封不動，而且不可以跑出別的程式。 */
function handlers(html) { const got = []; for (const [, raw] of html.matchAll(/ onclick="([^"]*)"/g)) { const seen = []; const f = (...a) => seen.push(a); new Function('showMatchDeck', 'deleteMatchRecord', 'loadReplyDraft', 'submitReply', 'deleteFeedback', 'showMessagesModal', 'openSpyWindow', 'showDeckModal', 'showRoomDiag', 'deleteRoomBySource', 'alert', decode(raw))(f, f, f, f, f, f, f, f, f, f, () => { throw new Error('跑出別的程式：' + raw); }); assert.equal(seen.length, 1); got.push(seen[0]); } return got; }
function adminSafe(src) {
  const A = admin(src), fb = A.renderFeedbackItem({ id: EVIL, uid: EVIL, deviceId: EVIL, content: EVIL, reply: EVIL, userAgent: EVIL }), mr = A.renderMatchRow({ _id: EVIL, roomCode: EVIL, winReason: EVIL, finalTurn: EVIL, p1: { name: EVIL }, p2: { name: EVIL } });
  const rm = [undefined, 0, 3, EVIL].map((messageCount) => A.renderRoomRow({ _id: EVIL, status: 'playing', roomName: EVIL, messageCount, gameStateSummary: { turn: EVIL }, seats: [{ uid: EVIL, name: EVIL }, { uid: EVIL, name: EVIL }] }, 'firebase'));
  for (const h of [fb, mr, ...rm]) { assert.ok(!/<img/i.test(h), h.slice(0, 300)); const args = handlers(h); assert.ok(args.length >= 2); assert.ok(args.every((a) => a[0] === EVIL), JSON.stringify(args)); }
  const ok = A.renderRoomRow({ _id: 'AB12', status: 'playing', messageCount: 2, gameStateSummary: { turn: 5 }, seats: [] }, 'oracle'); assert.match(ok, /<b class="mono">AB12<\/b>/); assert.match(ok, /第 5 回合/); assert.match(ok, /訊息 2/); assert.deepEqual(handlers(ok)[0], ['AB12', 'oracle']);
}
await t('M1 後台：回饋、房間、對戰紀錄放進惡意字串 ⇒ 只當文字顯示，按鈕參數原封不動', () => adminSafe(ADMIN));
await t('M3 後台連線診斷：每個欄位都塞惡意字串 ⇒ 不會變成 HTML（審查 P1：這支不用登入就能送）', () => {
  const run = (src) => { const f = new Function('escapeHtml', slice(src, 'function monMs(v)', 'function monStat(') + slice(src, 'function monStat(', '\nfunction monPerfCells').replace(/\n\/\/[^\n]*/g, '') + slice(src, 'function monPerfCells(r) {', '\n}\n') + '\n}\nreturn monPerfCells;')((s) => String(s || '').replace(/[<>&"']/g, '_')); const X = '<img src=x onerror=1>', st = { n: X, p50: X, p95: X, max: X, total: X };
    for (const n of [0, 3, X]) for (const pct of [X, 30]) { const out = JSON.stringify(f({ hc: X, dm: X, ua: X, perf: { api: { rtt: st, prep: st, parse: st, apply: st }, lt: { ...st, n: 2 }, lag: st, srv: st, srvHdr: { n: X, miss: X }, res: { n, bad: X, freshPct: pct, proto: { [X]: X }, seg: { queue: st, wire: st, lag: st, sw: st, swN: X, bad: X } } } })); assert.ok(!out.includes('<img'), out); } };
  run(ADMIN); assert.throws(() => run(ADMIN.replace('(Number(rs.bad) || 0)', '(rs.bad || 0)'))); assert.throws(() => run(ADMIN.replace('(Number(sg.swN) || 0)', 'sg.swN')));
});
await t('M2 後台：伺服器或玩家給的編號不可以直接放進按鈕的單引號字串', () => {
  const bad = [...ADMIN.matchAll(/on\w+="[^"\n]*\('\$\{(?!(?:id|k|key|source|view|safeId|srcKey)\})[^}]*\}'/g)].map((m) => m[0]).concat([...ADMIN.matchAll(/\(\\'' \+ (?:escapeHtml\(|\w+\.(?:id|_id|matchId|fid|uid)\b)[^+]*\+ '\\'/g)].map((m) => m[0])); assert.deepEqual(bad, []);
  for (const k of ['${code} 的牌組', '${code} 的聊天紀錄', "'/messages/' + code)", "'/rooms/' + code)", 'sum + (e.count || 0)', 's + (e.count || 0)']) assert.ok(!ADMIN.includes(k), k);
});
await t('Y HEAD-FAIL：v6.769 上這些都紅', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6770 Y', '由 Z 突變涵蓋'); return; }
  const old = normEol(readBaseBlob(ROOT, BASE, FILE).out); for (const k of ['down', 'hang', 'zoom', 'rebind']) await assert.rejects(() => C[k](old), undefined, k);
  assert.throws(() => adminSafe(normEol(readBaseBlob(ROOT, BASE, 'oracle-admin/admin.html').out)));
});
await t('Z 突變：拿掉任一段就紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRC.split(a).length, 2, '錨點：' + name); try { await C[k](SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('失敗不換縮圖', "    if (useThumb()) return;                                         // v6.770", '    // v6.770', 'down');
  await mut('盤面備援沒有縮圖', "isUsingOfficialCardImages() ? thumb : '', ", '', 'hang'); await mut('放大檢視不等', 'else { startWatch(); watchBig(); }', 'else startWatch();', 'zoom'); await mut('原圖好了不換回', 'if (im && !disposed && original === url) node.src = url;', '', 'zoom');
  await mut('換卡不停背景', 'forgetThumb(); clearBig();\n', 'forgetThumb();\n', 'zoom'); await mut('關閉不停背景', 'clearBig(); settleOfficial(node);\n', 'settleOfficial(node);\n', 'zoom'); await mut('縮圖來回抓', '    if (thumbUsed || !thumb) return false;', '    if (!thumb) return false;', 'allDown');
  await mut('官網連發', 'noted && !thumbBackup && isCard', 'noted && isCard', 'allDown'); await mut('不判定官網掛了', 'officialWait.size > 0 && Date.now() - officialFrom >= OFFICIAL_DOWN_MS', 'false', 'hang'); await mut('有圖出來還判定掛了', "if (result === 'ok') { officialFrom = Date.now(); officialErrors = 0; }", '', 'normal'); await mut('背景也判定', "document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) officialFrom", 'false) officialFrom', 'normal');
  // 「恢復後沒有退路」的突變 v6.771 起不會紅：縮圖本來就會一直再試（test-v6771-d 守）
  assert.deepEqual(alive, []);
});
console.log(`=== v6.770（官網停機應變）：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
