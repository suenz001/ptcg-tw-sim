// v6.771 D 備用圖（本站縮圖）抓失敗也會自己再抓：官網停機（回錯誤）時，四次重試不可以全打官網和代理；用完四次也不永遠放棄。
//   站長 2026-12-28：切到備用圖後，圖抓不到「不會自動重新載入，要重新整理網頁才會出現」；牌組匯出圖片同一類。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { U, T, kind, use } from './lib/img-rig.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '4dc71b46f674ea543dca5baf57e37cdab4c8c9e7', FILE = 'src/lib/img-retry.ts', EXPORT = 'src/lib/decks/deck-image.ts';
const read = (p) => normEol(readFileSync(join(ROOT, p), 'utf8')), SRC = read(FILE);
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 10).join('\n     ')); } };
/** 官網、代理都回錯誤；縮圖前 bad 次失敗。 */
const net = (bad, pref = null) => { const n = new Map(); return Object.assign((u) => { if (kind(u) !== 'thumb') return 'err'; const k = u.split('?')[0], c = (n.get(k) ?? 0) + 1; n.set(k, c); return c <= bad ? 'err' : 100; }, { pref }); };
const C = {
  /** 備用圖失敗一次 ⇒ 電腦、手機、詳情大圖都自己補上，不用重新整理。 */
  async once(s) {
    for (const [o, ms] of [[{ art: true }, 6000], [{ art: false }, 6000], [{ art: false, width: 900, src: U(1) }, 15000]]) for (const pref of [null, 'official']) await use(s, net(1, pref), async (r) => { const a = r.card(1, { ...o, src: o.src ?? (pref ? U(1) : T(1)) }); await r.run(ms); assert.ok(a.ok(), JSON.stringify([o, pref])); assert.equal(a.k(), 'thumb'); });
    // 整頁一起失敗（牌組、公布欄）⇒ 判定官網停了，之後只抓備用圖
    await use(s, net(1), async (r) => { const l = Array.from({ length: 30 }, (_, i) => r.card(i, { art: false })); await r.run(6000); assert.ok(l.every((x) => x.ok()), '30 張'); });
  },
  /** 備用圖連續失敗很多次 ⇒ 仍會自己恢復；間隔拉長、不連發。 */
  async many(s) {
    for (const art of [true, false]) { let up = false; await use(s, Object.assign((u) => (up && kind(u) === 'thumb' ? 100 : 'err'), { pref: null }), async (r) => { const a = r.card(1, { art }); await r.run(300000); assert.ok(!a.ok()); assert.ok(r.log.length <= (art ? 40 : 10), '五分鐘 ' + r.log.length); up = true; await r.run(241000); assert.ok(a.ok(), '恢復後自己出現'); }); }
  },
  /** 新卡還沒有縮圖、官網曾經停過 ⇒ 官網恢復後仍會自己出現（停機判定在同一頁不會自己解除）。 */
  async noThumb(s) {
    for (const art of [true, false]) for (const pref of [null, 'official']) { let up = false; await use(s, Object.assign((u) => (kind(u) !== 'thumb' && up ? 100 : 'err'), { pref }), async (r) => { const a = r.card(1, { art }); for (let i = 2; i < 6; i++) r.card(i, { art }); await r.run(40000); up = true; await r.run(560000); assert.ok(a.ok(), `沒縮圖 art=${art} ${pref}`); }); }
  },
  /** 背景、斷線不抓；換卡、卸載就停。 */
  async quiet(s) {
    await use(s, net(99), async (r) => { r.card(1, { art: false }); await r.run(40000); r.doc.visibilityState = 'hidden'; const n = r.log.length; await r.run(300000); assert.equal(r.log.length, n, '背景'); });
    await use(s, net(99), async (r) => { const a = r.card(1, { art: false }); await r.run(40000); a.h.destroy(); const n = r.log.length; await r.run(300000); assert.equal(r.log.length, n, '卸載'); });
    await use(s, net(99), async (r) => { const a = r.card(1, { art: false }); await r.run(40000); r.c.net = () => 100; a.h.update({ url: U(2) }); a.im.src = T(2); await r.run(300000); assert.equal(a.im.src, T(2), '不可以蓋回舊卡'); });
  },
  /** 官網正常 ⇒ 縮圖失敗照舊馬上改官方原圖；全部正常 ⇒ 只抓一次。 */
  async normal(s) {
    await use(s, Object.assign((u) => (kind(u) === 'thumb' ? 'err' : 100), { pref: null }), async (r) => { const a = r.card(1, { art: false }); await r.run(500); assert.ok(a.ok()); assert.equal(a.k(), 'official'); });
    await use(s, Object.assign(() => 100, { pref: null }), async (r) => { r.card(1, { art: true }); r.card(2, { art: false }); await r.run(300000); assert.equal(r.log.length, 2); });
  },
  /** 盤面備援：一張卡同時最多兩條；點一下馬上重抓，不等前一次。 */
  async art(s) {
    await use(s, Object.assign(() => null, { pref: null }), async (r) => { r.card(1); await r.run(15000); assert.ok(r.c.bgMax <= 2, '同時 ' + r.c.bgMax); });
  },
};
async function exporter(src, fails) {
  const js = (await build({ stdin: { contents: src.replace('async function loadExportImage', 'export async function loadExportImage'), loader: 'ts', resolveDir: join(ROOT, 'src/lib/decks') }, alias: { '$lib': join(ROOT, 'src/lib') }, write: false, bundle: true, format: 'esm', logLevel: 'error' })).outputFiles[0].text;
  const keepI = globalThis.Image, keepT = globalThis.setTimeout, log = []; let n = 0;
  globalThis.setTimeout = (f, ms) => keepT(f, ms >= 8000 ? 5000 : ms / 100);
  globalThis.Image = class { removeAttribute() {} set src(u) { if (!u) return; log.push(kind(u)); queueMicrotask(() => (kind(u) === 'thumb' && n++ >= fails ? this.onload?.() : this.onerror?.())); } };
  try { const M = await import('data:text/javascript;base64,' + Buffer.from(js + '\n//' + Math.random()).toString('base64')); await M.loadExportImage(U(1)); return log; } finally { globalThis.Image = keepI; globalThis.setTimeout = keepT; }
}
await t('A 備用圖失敗一次 ⇒ 自己補上（電腦、手機、詳情大圖、整頁 30 張）', () => C.once(SRC));
await t('B 一直失敗 ⇒ 拉長間隔、不放棄，恢復後自己出現', () => C.many(SRC));
await t('B2 沒有縮圖的卡：官網停過再恢復 ⇒ 仍會出現', () => C.noThumb(SRC));
await t('C 背景、卸載、換卡 ⇒ 不再抓舊的', () => C.quiet(SRC));
await t('D 對照：官網正常、全部正常 ⇒ 行為不變、不多抓', () => C.normal(SRC));
await t('E 盤面備援一張卡同時最多兩條', () => C.art(SRC));
await t('F 匯出圖片：備用圖失敗兩次 ⇒ 仍匯得出來', async () => { assert.deepEqual(await exporter(read(EXPORT), 2), ['proxy', 'thumb', 'thumb', 'thumb']); assert.deepEqual(await exporter(read(EXPORT), 0), ['proxy', 'thumb']); });
await t('G 卡包封面：停機時 50 包都不會去抓官網；選官方原圖時照舊', async () => {
  const load = async (pref) => { const keep = globalThis.localStorage; globalThis.localStorage = { getItem: () => pref, setItem() {} };
    try { const js = (await build({ stdin: { contents: "export * from './cover-url'", loader: 'ts', resolveDir: join(ROOT, 'src/lib/cards') }, plugins: [{ name: 'p', setup(b) { b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'p', namespace: 'p' })); b.onLoad({ filter: /.*/, namespace: 'p' }, () => ({ contents: 'export const base = "";' })); } }], write: false, bundle: true, format: 'esm', logLevel: 'error' })).outputFiles[0].text;
      return await import('data:text/javascript;base64,' + Buffer.from(js + '\n//' + Math.random()).toString('base64')); } finally { globalThis.localStorage = keep; } };
  const sets = JSON.parse(read('static/cards/index.json')), thumb = await load(null), off = await load('official');
  assert.ok(sets.length >= 50);
  for (const x of sets) { const u = thumb.coverUrl(x.coverImageUrl); assert.ok(u.startsWith('/covers/') || kind(u) === 'thumb', x.code + ' ' + u); if (/^http/.test(x.coverImageUrl)) assert.equal(off.coverUrl(x.coverImageUrl), x.coverImageUrl); }
  const banners = sets.filter((x) => /\/archive\//.test(x.coverImageUrl)); assert.ok(banners.length >= 4);
  for (const x of banners) assert.ok(JSON.parse(read(`static/cards/${x.code}.json`)).some((c) => thumb.coverUrl(x.coverImageUrl).endsWith(c.imageUrl.split('/').pop().replace('.png', '.webp'))), x.code + ' 的主打卡要在那一包裡');
});
await t('Y HEAD-FAIL：v6.770 上會紅', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6771-d Y', '由 Z 突變涵蓋'); return; }
  const old = normEol(readBaseBlob(ROOT, BASE, FILE).out); for (const k of ['once', 'many']) await assert.rejects(() => C[k](old), undefined, k); await C.normal(old);
  await assert.rejects(() => exporter(normEol(readBaseBlob(ROOT, BASE, EXPORT).out), 1));
});
await t('Z 突變：拿掉任一段就紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRC.split(a).length, 2, '錨點：' + name); try { await C[k](SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('重試不輪到備用圖', "const thumb = thumbTurn(n) ? again() : '';", "const thumb = '';", 'once');
  await mut('四次用完就放棄', '    if (tries >= MAX_RETRY) { keepTrying(); return; }                // v6.771\n', '', 'many');
  await mut('背景也抓', "document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) { keepTrying(); return; }", 'false) { keepTrying(); return; }', 'quiet');
  await mut('盤面備援沒有備用圖', "isUsingOfficialCardImages() ? '' : retry", "''", 'once');
  await mut('同時三條', '    if (i > 1) runs[i - 2]?.stop();', '', 'art');
  assert.deepEqual(alive, []);
});
console.log(`=== v6.771 D（備用圖自動重抓）：${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6771-d-thumb-retry ===');
process.exit(fail ? 1 : 0);
