// v6.784（站長 2027-01-01）：
//   A 擲硬幣節奏：單枚 0.9 秒、連擲整批最多 3 秒、開局 2.5 秒；點一下直接看結果；累計不先爆結果。
//   B 動畫素材目錄（battle-fx/manifest）：幀數與動作種類由資料決定；不信任內容（檔名、尺寸、重複卡名）。
//   C 後台「動畫檢查」頁真的掛載到瀏覽器裡跑：非站長看不到、播放、尺寸不符擋通過、通過／重畫寫進去、rev 變大回到待看。
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '99885ad0aa1a220177929941123832e22cc9981b';
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const DIR = mkdtempSync(join(tmpdir(), 'v6784-')); process.on('exit', () => { try { rmSync(DIR, { recursive: true, force: true }); } catch { /* */ } });
let n = 0, pass = 0, bad = 0;
async function mod(ts) { const f = join(DIR, `m${n++}.mjs`); writeFileSync(f, transformSync(ts, { loader: 'ts', format: 'esm' }).code); return import(pathToFileURL(f).href); }
const T = async (name, f) => { try { await f(); pass++; console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n  ' + String(e?.stack ?? e).slice(0, 500)); } };
const COIN = rd('src/lib/game/coinAnimation.ts'), MAN = rd('src/lib/battle-fx/manifest.ts'), PG = rd('src/routes/game/+page.svelte'), ADM = rd('src/routes/[page=animations]/+page.svelte');
const sum = (a) => a.reduce((x, y) => x + y, 0);

async function pace(src) {
  const m = await mod(src);
  assert.equal(typeof m.coinFlipDurations, 'function', '沒有節奏函式');
  assert.deepEqual(m.coinFlipDurations(0), []); assert.deepEqual(m.coinFlipDurations(1), [900]); assert.deepEqual(m.coinFlipDurations(2), [900, 600]);
  for (let k = 1; k <= 60; k++) { const d = m.coinFlipDurations(k); assert.equal(d.length, k); assert.ok(sum(d) <= 3000, `${k} 枚 ${sum(d)}ms`); assert.ok(d.every((x) => x > 0)); if (k > 2) assert.ok(d[1] <= d[0] && d.at(-1) === 600, '最後一枚要看得清楚'); }
  const b = m.coinFlipBatch(['heads', 'heads', 'tails'].map((result, i) => ({ result, source: '機關槍合擊', hold: i }))); assert.deepEqual(b.map((x) => x.tally), ['正面 ×1　反面 ×0', '正面 ×2　反面 ×0', '正面 ×2　反面 ×1']); assert.deepEqual(b.map((x) => x.hold), [0, 1, 2]);
  assert.equal(m.coinFlipBatch([{ result: 'heads', source: '' }])[0].tally, '', '單枚不顯示累計');
  const mix = [['heads', '混亂'], ['heads', '機關槍合擊'], ['heads', '機關槍合擊'], ['heads', '機關槍合擊'], ['tails', '機關槍合擊'], ['tails', '睡眠判定']].map(([result, source]) => ({ result, source }));
  const q = m.coinFlipBatch(mix); assert.deepEqual(q.map((x) => x.tally), ['', '正面 ×1　反面 ×0', '正面 ×2　反面 ×0', '正面 ×3　反面 ×0', '正面 ×3　反面 ×1', ''], '混亂判定不可以算進招式的次數'); assert.ok(sum(q.map((x) => x.ms)) <= 3000);
  assert.equal(m.coinFlipSource('機關槍合擊：第 3 次擲硬幣 — 正面'), '機關槍合擊'); assert.equal(m.coinFlipSource('擲硬幣 — 正面'), '');
}
/** 對戰頁真的那幾支函式，用假時鐘實跑 */
async function queue(pg) {
  const { coinFlipBatch } = await mod(COIN);
  const i = pg.indexOf('  type CoinFlipItem = '), j = pg.indexOf('  // 監聽 log 新訊息，自動觸發硬幣動畫', i); assert.ok(i > 0 && j > i, '抓不到擲幣佇列');
  const wrap = transformSync(`function __q() {\n${pg.slice(i, j)}\nreturn { enqueueCoinFlips, skipCoinFlips, get now() { return coinFlip; }, get tally() { return coinTally; }, get left() { return coinFlipQueue.length; } };\n}`, { loader: 'ts' }).code;
  const js = wrap + '\nreturn __q();';
  const q = []; let clock = 0, id = 0; const sfx = [];
  const api = new Function('coinFlipBatch', '$state', 'setTimeout', 'clearTimeout', 'playSfx', 'Date', js)(coinFlipBatch, (v) => v, (f, ms) => { q.push({ at: clock + ms, f, id: ++id }); return id; }, (x) => { const k = q.findIndex((e) => e.id === x); if (k >= 0) q.splice(k, 1); }, (s) => sfx.push(s), { now: () => clock });
  const run = (to) => { for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); if (!q.length || q[0].at > to) break; const e = q.shift(); clock = e.at; e.f(); } clock = to; };
  const flips = (k) => Array.from({ length: k }, (_, x) => ({ result: x === k - 1 ? 'tails' : 'heads', label: 'L', source: '招式', hold: null }));
  api.enqueueCoinFlips(flips(20)); assert.equal(api.tally, '', '剛開始翻不可以先顯示結果'); run(500); assert.equal(api.tally, '正面 ×1　反面 ×0');
  run(2399); assert.ok(api.now, '還在播'); run(2990); assert.equal(api.tally, '正面 ×19　反面 ×1'); run(3001); assert.equal(api.now, null, '20 枚 3 秒內播完'); assert.equal(sfx.length, 20); assert.equal(api.tally, '');
  api.enqueueCoinFlips(flips(10)); run(3200); api.skipCoinFlips(); assert.ok(api.now, '連點招式鈕的第二下不算略過'); run(3400); api.skipCoinFlips(); assert.equal(api.now, null); assert.equal(api.left, 0); run(9000); assert.equal(api.tally, '', '略過後不可以再冒出累計'); assert.equal(sfx.length, 21, '略過後不再出聲');
  api.enqueueCoinFlips(flips(1)); assert.equal(api.now.ms, 900); run(9900); assert.equal(api.now, null);
  api.enqueueCoinFlips([]); assert.equal(api.now, null);
  api.enqueueCoinFlips([...flips(3), ...flips(2).map((x) => ({ ...x, source: '別的' }))]); while (api.now?.source === '招式') run(clock + 10); assert.equal(api.tally, '', '換來源要歸零');
  api.skipCoinFlips(); run(clock + 9000); api.enqueueCoinFlips(flips(3)); run(clock + 1000); api.enqueueCoinFlips(flips(3)); const old = api.now.id; while (api.now && api.left > 2) run(clock + 10); assert.equal(api.tally, '', '同名的下一批不可以先閃上一批的累計');
}
function wire(pg) {
  assert.match(pg, /untrack\(\(\) => enqueueCoinFlips\(batch\)\);/); assert.match(pg, /class="coin-overlay" aria-label="略過擲硬幣動畫" onclick=\{skipCoinFlips\}/);
  const css = pg.match(/\n  \.coin-overlay\{[^}]*\}/)[0]; assert.ok(!/pointer-events:\s*none/.test(css), '點不到就不能略過');
  assert.match(pg, /\n  \.coin-stage > \.coin\{ filter:none; background:none; border:0; box-shadow:none; \}/, '反面會畫成正面');
  assert.match(pg, /coinFlipStage = 'done'; \}, \(game\.mulliganCounts \?\? \[\]\)\.some\(\(n\) => n > 0\) \? 3300 : 2500\)\);/);
}
const good = () => ({ v: 1, items: { 'mega-x': { name: '超級噴火龍Xex', cards: ['超級噴火龍Xex'], rev: 2, sig: 'abcdef012345', cell: [64, 48], anchor: [32, 46], facing: 'right', actions: { attack: { file: 'attack.webp', frames: 18, cols: 5, fps: 12, hit: 10 }, hurt: { file: 'hurt.webp', frames: 6, cols: 3, fps: 12 }, evolve: { file: 'evolve.webp', frames: 30, cols: 6, fps: 15 } } } } });
async function manifest(src) {
  const m = await mod(src), one = (f) => { const g = good(); f(g.items['mega-x'], g); return m.parseFxIndex(g).items[0]; };
  const it = one(() => {}); assert.deepEqual(it.errors, []); assert.deepEqual(it.actions.map((a) => [a.name, a.frames, a.rows, a.hit]), [['attack', 18, 4, 10], ['hurt', 6, 2, null], ['evolve', 30, 5, null]], '新動作、新幀數不用改程式');
  assert.equal(it.actions[0].url, 'https://suenz001.github.io/ptcg-tw-sim-fx/fx/mega-x/attack.webp?r=2-abcdef012345', '更新 rev 就換新網址');
  for (const f of ['../x.webp', 'https://evil/x.webp', 'a/b.webp', 'x.svg', 'x.js', '']) assert.ok(one((d) => { d.actions.attack.file = f; }).errors.length && !one((d) => { d.actions.attack.file = f; }).actions.some((a) => a.name === 'attack'), '不可以收：' + f);
  for (const [why, f] of [['幀數 0', (d) => { d.actions.attack.frames = 0; }], ['幀數太多', (d) => { d.actions.attack.frames = 61; }], ['hit 超出', (d) => { d.actions.attack.hit = 19; }], ['大圖太大', (d) => { d.cell = [1024, 1024]; }], ['沒有受擊', (d) => { delete d.actions.hurt; }], ['沒有攻擊', (d) => { delete d.actions.attack; }], ['沒卡名', (d) => { d.cards = []; }], ['rev', (d) => { d.rev = 0; }], ['指紋', (d) => { delete d.sig; }], ['朝向', (d) => { delete d.facing; }], ['腳底', (d) => { d.anchor = [99, 1]; }]]) assert.ok(one(f).errors.length, '要抓到：' + why);
  const dup = good(); dup.items.b = structuredClone(dup.items['mega-x']); assert.match(m.parseFxIndex(dup).items[1].errors.join(), /已經對應到 mega-x/);
  const badKey = m.parseFxIndex({ v: 1, items: { '../x': good().items['mega-x'] } }).items[0]; assert.equal(badKey.actions.length, 0); assert.ok(badKey.errors.length);
  for (const x of [null, [], { v: 2, items: {} }, { v: 1, items: [] }, 'x']) assert.ok(m.parseFxIndex(x).error); assert.equal(m.parseFxIndex({ v: 1, items: {} }).error, '');
  assert.equal(m.fxSheetError(it, it.actions[0], 320, 192), ''); assert.match(m.fxSheetError(it, it.actions[0], 320, 190), /應該是 320×192/);
  const rv = m.readFxReviews({ items: { 'mega-x': { rev: 2, sig: 'abcdef012345', v: 'pass' }, z: { rev: 1, v: 'x' }, y: null } }); assert.deepEqual(Object.keys(rv), ['mega-x']); assert.equal(m.fxStatus(it, rv), 'pass'); assert.equal(m.fxStatus({ ...it, rev: 3 }, rv), 'new', '重新上傳要回到待看'); assert.equal(m.fxStatus({ ...it, sig: 'ffffffffffff' }, rv), 'new', '換圖忘了加 rev 也要回到待看');
  assert.equal(m.fxRedoText([it], rv), ''); assert.match(m.fxRedoText([it], { 'mega-x': { rev: 2, sig: 'abcdef012345', v: 'redo', note: '畫成別的角色', at: 0 } }), /mega-x（超級噴火龍Xex，目前 rev 2）：畫成別的角色/);
}
async function route() {
  const { match } = await mod(rd('src/params/animations.ts')); assert.ok(match('admin-animations') && match('Admin-Animations')); assert.ok(!match('animations') && !match('admin-animations2') && !match('game') && !match(''));
  // ⭐v6.785：正式站 /admin/ 由舊後台的資料夾處理，找不到會回首頁外殼、程式用相對路徑載入 ⇒ 兩層網址一定空白。這一頁只能在第一層。
  assert.ok(existsSync(join(ROOT, 'src/routes/[page=animations]/+page.svelte')) && !existsSync(join(ROOT, 'src/routes/admin/[page=animations]/+page.svelte')));
}
await T('A1 擲幣節奏（1～60 枚）', () => pace(COIN)); await T('A2 擲幣佇列實跑：播完、累計、略過', () => queue(PG)); await T('A3 接線與開局秒數', () => wire(PG));
await T('B1 動畫目錄判讀', () => manifest(MAN)); await T('B2 網址大小寫都可以', route);
const MUT = [
  [COIN, 'COIN_BATCH_MAX_MS = 3000', 'COIN_BATCH_MAX_MS = 30000', pace], [COIN, 'tally: many ?', 'tally: true ?', pace],
  [PG, 'setTimeout(processCoinQueue, next.ms)', 'setTimeout(processCoinQueue, 1400)', queue], [PG, "    coinFlipQueue = [];\n    processCoinQueue();", '    processCoinQueue();', queue], [PG, 'if (coinTallyTimer !== null) { clearTimeout(coinTallyTimer); coinTallyTimer = null; }', '', queue], [PG, '}, next.ms * 0.5);', '}, 0); coinTally = next.tally;', queue], [PG, 'if (Date.now() - coinShownAt < 300) return;', '', queue], [PG, "if (next.first) coinTally = '';", '', queue], [COIN, 'flips[i - 1].source !== f.source', 'false', pace],
  [PG, 'onclick={skipCoinFlips}', '', wire],
  [MAN, "^[a-z0-9][a-z0-9-]*\\.(webp|png)$", '.', manifest], [MAN, ' && r.sig === it.sig', '', manifest], [MAN, "if (owner.has(c)) errors", 'if (false) errors', manifest], [MAN, '?r=${rev}-', '?', manifest],
];
await T(`M ${MUT.length} 個突變都會紅`, async () => { for (const [s, a, b, f] of MUT) { assert.equal(s.split(a).length, 2, '錨點：' + a); let red = false; try { await f(s.replace(a, () => b)); } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; red = true; } assert.ok(red, '存活：' + a); } });
if (!hasBaseCommit(ROOT, BASE)) shallowSkip('v6784 H 上一版', '沒有 v6.783 的歷史');
else await T('H 上一版沒有整批上限 ⇒ A1 是紅的', () => assert.rejects(() => pace(readBaseBlob(ROOT, BASE, 'src/lib/game/coinAnimation.ts').out.replace(/\r\n/g, '\n')), assert.AssertionError));

// ── C 真瀏覽器 ──
const browser = await pwLaunch('v6784 動畫檢查頁');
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
  const CODE = await bundleAdmin(ADM);
  const open = async (o = {}) => {
    const pg = await browser.newPage({ viewport: { width: o.w ?? 1100, height: 800 } }), errs = []; pg.on('pageerror', (e) => errs.push(String(e))); const sheets = {};
    await pg.route('**/*', async (rt) => { const u = new URL(rt.request().url()), H = { 'access-control-allow-origin': '*' };
      if (rt.request().isNavigationRequest()) return rt.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body></body>' });
      if (u.pathname.endsWith('/index.json')) return o.index === 404 ? rt.fulfill({ status: 404, headers: H, body: '' }) : rt.fulfill({ headers: H, contentType: 'application/json', body: JSON.stringify(o.index ?? good()) });
      if (o.slow && /\.webp$/.test(u.pathname)) await new Promise((ok) => setTimeout(ok, 1500));
      if (sheets[u.pathname.split('/').pop()]) return rt.fulfill({ headers: H, contentType: 'image/png', body: sheets[u.pathname.split('/').pop()] }); return rt.fulfill({ status: 404, body: '' }); });
    await pg.goto('http://localhost/admin-animations');
    await pg.evaluate((c) => { const png = (w, h, cw = w, ch = h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); for (let y = 0, i = 0; y < h; y += ch) for (let z = 0; z < w; z += cw, i++) { x.fillStyle = `rgb(${i * 10},0,0)`; x.fillRect(z, y, cw, ch); } return k.toDataURL('image/png'); }; window.T = { ...c, png, reads: [], writes: [] }; }, { user: o.user === undefined ? { email: 'suenz001@yahoo.com.tw' } : o.user, review: o.review ?? null, fail: !!o.fail, noRead: !!o.noRead });
    for (const [f, a] of [['attack.webp', o.sheet ?? [320, 192]], ...(o.noHurt ? [] : [['hurt.webp', [192, 96]]]), ['evolve.webp', [384, 240]]]) sheets[f] = Buffer.from((await pg.evaluate(([w, h]) => T.png(w, h, 64, 48), a)).split(',')[1], 'base64');
    await pg.addScriptTag({ content: o.code ?? CODE }); await pg.evaluate(() => window.__mount()); await pg.waitForTimeout(400);
    return { pg, errs, text: () => pg.evaluate(() => document.body.innerText), T: () => pg.evaluate(() => ({ reads: T.reads, writes: T.writes })) };
  };
  const use = async (o, f) => { const h = await open(o); try { await f(h); assert.deepEqual(h.errs, []); } finally { await h.pg.close(); } };
  await T('C1 沒登入、別的帳號 ⇒ 看不到內容、也不讀資料', async () => { for (const user of [null, { email: 'a@b.c' }]) await use({ user }, async (h) => { assert.match(await h.text(), /請先在本站用站長帳號登入/); assert.equal(await h.pg.locator('canvas').count(), 0); assert.deepEqual(await h.T(), { reads: [], writes: [] }); }); });
  await T('C2 逐幀播放、畫的是那一格、換動作', () => use({}, async (h) => {
    await h.pg.getByRole('button', { name: '下一幀' }).click(); const cap = () => h.pg.locator('figcaption').first().innerText(), red = () => h.pg.evaluate(() => document.querySelector('canvas').getContext('2d').getImageData(30, 20, 1, 1).data[0]);
    const a = Number((await cap()).match(/第 (\d+)／18/)[1]); assert.equal(await red(), (a - 1) * 10); await h.pg.getByRole('button', { name: '下一幀' }).click(); assert.equal(await red(), (a % 18) * 10);
    for (let i = 0; i < 18 && !/命中/.test(await cap()); i++) await h.pg.getByRole('button', { name: '下一幀' }).click(); assert.match(await cap(), /第 10／18 幀（命中）/);
    await h.pg.getByRole('button', { name: /^evolve/ }).click(); await h.pg.waitForTimeout(150); assert.match(await cap(), /／30/);
    await h.pg.getByRole('button', { name: '播放' }).click(); const b = await cap(); await h.pg.waitForTimeout(400); assert.notEqual(await cap(), b, '真的在播');
  }));
  await T('C3 通過、要重畫、改回待看都寫進 config/fxReview；重畫清單可以複製', () => use({}, async (h) => {
    await h.pg.getByLabel('要重畫的原因').fill('尾巴畫錯'); await h.pg.locator('button.no').click(); await h.pg.waitForTimeout(100);
    let w = (await h.T()).writes; assert.equal(w[0][0], 'config/fxReview'); assert.deepEqual([w[0][1].items['mega-x'].v, w[0][1].items['mega-x'].rev, w[0][1].items['mega-x'].note, w[0][2]], ['redo', 2, '尾巴畫錯', { merge: true }]); assert.match(await h.pg.locator('pre').innerText(), /尾巴畫錯/);
    await h.pg.getByRole('button', { name: '改回待看' }).click(); await h.pg.waitForTimeout(100); w = (await h.T()).writes; assert.equal(w[1][1].items['mega-x'], '__del'); assert.equal(await h.pg.locator('pre').count(), 0);
    await h.pg.locator('button.ok').click(); await h.pg.waitForTimeout(100); assert.equal((await h.T()).writes[2][1].items['mega-x'].v, 'pass');
  }));
  await T('C4 圖片尺寸不符 ⇒ 不能按通過；存檔失敗要說', async () => { await use({ sheet: [320, 144] }, async (h) => { assert.match(await h.text(), /圖片是 320×144，照資料應該是 320×192/); assert.ok(await h.pg.locator('button.ok').isDisabled()); }); await use({ fail: true }, async (h) => { await h.pg.locator('button.ok').click(); await h.pg.waitForTimeout(100); assert.match(await h.text(), /沒有存進去/); assert.match(await h.pg.locator('.list .s-new').innerText(), /待看/); }); });
  await T('C5 之前通過的是舊 rev ⇒ 回到待看；還沒有素材 ⇒ 說明', async () => { await use({ review: { items: { 'mega-x': { rev: 1, sig: 'abcdef012345', v: 'redo', note: '尾巴畫錯' } } } }, async (h) => { assert.equal(await h.pg.locator('.list .s-new').count(), 1); assert.equal(await h.pg.getByLabel('要重畫的原因').inputValue(), '', '舊原因不帶進新版'); assert.match(await h.text(), /上次要求重畫的原因：尾巴畫錯/); }); await use({ index: 404 }, async (h) => assert.match(await h.text(), /還沒有上傳任何動畫/)); });
  const gate = async (code) => {
    await use({ noHurt: true, code }, async (h) => { assert.match(await h.text(), /hurt：圖片讀不到/); assert.ok(await h.pg.locator('button.ok').isDisabled(), '受擊的圖壞掉不可以通過'); });
    await use({ slow: true, code }, async (h) => { assert.ok(await h.pg.locator('button.ok').isDisabled(), '圖還沒載入不可以通過'); await h.pg.waitForTimeout(1900); assert.ok(await h.pg.locator('button.ok').isEnabled(), '載入後才可以'); });
  };
  await T('C7 沒看過、有動作壞掉 ⇒ 不能通過；突變會紅', async () => { await gate(); const a = 'sel.actions.every((a) => sheets[a.name]?.img && !sheets[a.name].err)'; assert.ok(ADM.includes(a)); const badCode = await bundleAdmin(ADM.replace(a, 'true')); await assert.rejects(() => gate(badCode), assert.AssertionError); });
  await T('C8 讀不到之前的檢查結果要一直看得到；登入連結帶站台前綴', async () => { await use({ noRead: true }, async (h) => { await h.pg.locator('.list button').first().click(); assert.match(await h.text(), /讀不到之前的檢查結果/); }); await use({ user: null }, async (h) => assert.equal(await h.pg.locator('a[href="/b/decks"]').count(), 1)); });
  await T('C9 退件後重新上傳、按重新讀取 ⇒ 舊原因清掉', () => { const index = good(); return use({ index }, async (h) => { await h.pg.getByLabel('要重畫的原因').fill('尾巴畫錯'); await h.pg.locator('button.no').click(); await h.pg.waitForTimeout(100); index.items['mega-x'].rev = 3; await h.pg.getByRole('button', { name: '重新讀取' }).click(); await h.pg.waitForTimeout(400); assert.match(await h.text(), /rev 3/); assert.equal(await h.pg.getByLabel('要重畫的原因').inputValue(), ''); }); });
  // ⭐v6.788 特效也在這一頁檢查，寶可夢與特效都可以試播對戰裡的演出
  const withFx = () => ({ ...good(), effects: { 'fire-blast': { name: '火焰爆炸', rev: 2, sig: 'abcdef012345', types: ['Fire'], layers: [{ file: 'evolve.webp', cell: [64, 48], frames: 30, cols: 6, fps: 30, at: 'hit' }] }, broken: { name: '壞的', rev: 1, sig: 'abcdef012345', moves: ['咬'], layers: [{ file: '../a.webp' }] } } });
  await T('C10 特效：列在清單、可以通過、資料錯的不能通過；試播播得完', () => use({ index: withFx() }, async (h) => {
    const b = h.pg.locator('.list button'); assert.equal(await b.count(), 3); await h.pg.getByRole('button', { name: '▶ 烈獄狂火X' }).click(); await h.pg.waitForSelector('.move-fx', { timeout: 4000 }); await h.pg.waitForSelector('.move-fx', { state: 'detached', timeout: 6000 });
    await b.nth(1).click(); assert.match(await h.text(), /Fire 屬性全部/); await h.pg.getByRole('button', { name: /▶ 超級噴火龍Xex・烈獄狂火X/ }).click(); await h.pg.waitForSelector('.move-fx .dmg', { timeout: 6000 }); assert.equal(await h.pg.locator('.move-fx .dmg').innerText(), '-130'); await h.pg.waitForSelector('.move-fx', { state: 'detached', timeout: 6000 });
    await h.pg.locator('button.ok').click(); await h.pg.waitForTimeout(100); const w = (await h.T()).writes[0][1].items['fx_fire-blast']; assert.deepEqual([w.v, w.rev, w.sig], ['pass', 2, 'abcdef012345']); await b.nth(2).click(); assert.ok(await h.pg.locator('button.ok').isDisabled()); assert.match(await h.text(), /第 1 層的資料不對/);
  }));
  await T('C6 手機 360 寬不會左右滑', () => use({ w: 360 }, async (h) => { const d = await h.pg.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(d[0] <= d[1], d.join()); }));
  await browser.close();
}
console.log(`[v6784] ${pass} 通過、${bad} 失敗`); process.exit(bad ? 1 : 0);
