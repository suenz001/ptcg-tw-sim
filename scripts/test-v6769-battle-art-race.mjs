// v6.769（公開）手機對戰卡圖：同時有備援、同卡共用、確認畫得出來、先抓好自己的牌組、空著時看得到卡名。
//   站長 2026-12-27：「手機版的卡片顯示不出來 就算我已經查看詳情為八朔這張牌了 還是不顯示 這個問題修了很多次了一直都修不好」。
//   Sol 6.2 重現：前幾次失敗、最後一次帶 _r 的原圖掛著不回 ⇒ 監看名單清空，詳情（官方原圖）載好了手牌還是空的。
//   A 正常只抓一次　B 縮圖卡住　C 放大檢視載好就共用　D 解不開　E 慢網不加倍　F 斷線　G 換卡　H 預先下載　K 接線　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'src/lib/img-retry.ts';
const SRC = normEol(readFileSync(join(ROOT, FILE), 'utf8')), BOARD = normEol(readFileSync(join(ROOT, 'src/routes/game/MobilePortraitBattle.svelte'), 'utf8'));
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + (e.stack || e).toString().split('\n').slice(0, 4).join('\n     ')); } };
const U = (i) => `https://asia.pokemon-card.com/tw/card-img/tw000${10500 + i}.png`, T = (i) => `https://suenz001.github.io/ptcg-tw-sim-img/w450/tw000${10500 + i}.webp`;
const kind = (u) => (u.includes('github.io') ? 'thumb' : u.includes('weserv') ? 'proxy' : 'official');
let seq = 0;
async function mod(src) { const r = await build({ stdin: { contents: src, loader: 'ts', resolveDir: join(ROOT, 'src/lib') }, write: false, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' }); return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64') + '#' + ++seq); }
/** 假瀏覽器：net(url, 背景圖?) ⇒ 幾毫秒後載好；null＝掛著不回；'err'＝馬上失敗；'bad'＝載好但解不開。時間全部用假時鐘。 */
async function rig(src, net, { hidden = false } = {}) {
  const keep = {}; for (const k of ['window', 'document', 'Image', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'localStorage', 'location']) keep[k] = globalThis[k]; const realNow = Date.now, micro = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
  let now = 1e6, id = 0; const jobs = new Map(), log = [], c = { net, repaints: 0, bg: 0, bgMax: 0 };
  const add = (f, ms, every) => { jobs.set(++id, { f, at: now + ms, every }); return id; }, del = (i) => { jobs.delete(i); };
  class Img extends EventTarget {
    constructor(bg = true) { super(); this.bg = bg; this.a = new Map(); this._s = ''; this.complete = true; this.naturalWidth = 0; const me = this; this.style = { _o: '', get opacity() { return this._o; }, set opacity(v) { if (v && !me.bg) c.repaints++; this._o = v; } }; }
    get src() { return this._s; } get currentSrc() { return this._s; }
    set src(u) { this._stop(); this._s = u; this.complete = false; this.naturalWidth = 0; this.bad = false; if (this.bg) { c.bg++; c.bgMax = Math.max(c.bgMax, c.bg); this.on = true; }
      const known = log.some((x) => x.u === u && x.ok); if (!known) log.push({ u, k: kind(u), at: now, bg: this.bg }); const r = known ? 0 : c.net(u, this.bg); if (r === null) return; this.j = add(() => { this.complete = true; this._free(); const ok = r !== 'err'; if (ok) { const l = log.find((x) => x.u === u); if (l) l.ok = true; this.naturalWidth = 450; this.bad = r === 'bad'; } this._fire(ok ? 'load' : 'error'); }, typeof r === 'number' ? r : 5); }
    _free() { if (this.on) { this.on = false; c.bg--; } } _stop() { if (this.j) del(this.j); this._free(); }
    _fire(n) { this['on' + n]?.(); this.dispatchEvent(new Event(n)); } decode() { return this.bad ? Promise.reject(new Error('EncodingError')) : Promise.resolve(); }
    getAttribute(n) { return this.a.get(n) ?? null; } hasAttribute(n) { return this.a.has(n); } setAttribute(n, v) { this.a.set(n, v); } removeAttribute(n) { if (n === 'src') { this._stop(); this._s = ''; } this.a.delete(n); }
  }
  const doc = Object.assign(new EventTarget(), { visibilityState: hidden ? 'hidden' : 'visible' }); Object.assign(globalThis, { window: new EventTarget(), document: doc, Image: Img, setTimeout: (f, ms = 0) => add(f, ms), clearTimeout: del, setInterval: (f, ms) => add(f, ms, ms), clearInterval: del, requestAnimationFrame: (f) => add(f, 16), localStorage: { getItem: () => c.pref ?? null, setItem() {} } }); Date.now = () => now;
  const M = await (async () => { const st = globalThis.setTimeout, ct = globalThis.clearTimeout; globalThis.setTimeout = keep.setTimeout; globalThis.clearTimeout = keep.clearTimeout; if (hidden !== undefined) c.pref = net.pref; const m = await mod(src); globalThis.setTimeout = st; globalThis.clearTimeout = ct; return m; })();
  const run = async (ms) => { const end = now + ms; await micro(); for (let n = 0; n < 1e5; n++) { const x = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0]; if (!x) break; now = Math.max(now, x[1].at); if (x[1].every) x[1].at = now + x[1].every; else jobs.delete(x[0]); x[1].f(); await micro(); } now = end; };
  const card = (i, { art = true, src: s = T(i), width, box = null } = {}) => { const im = new Img(false); im.parentElement = box; im.src = s; const h = M.retryImg(im, { url: U(i), battleArt: art, width }); return { im, h, ok: () => im.complete && im.naturalWidth > 0 && !im.bad, k: () => kind(im.src) }; };
  return { M, c, log, run, card, doc, n: (k, i) => log.filter((x) => (!k || x.k === k) && (i === undefined || x.u.includes('tw000' + (10500 + i)))).length, end: () => { Object.assign(globalThis, keep); Date.now = realNow; } };
}
const use = async (src, net, f, o) => { const r = await rig(src, net, o); try { await f(r); } finally { r.end(); } };
const C = {
  /** 正常 ⇒ 每張只抓縮圖一次；載好後請瀏覽器重畫一次。非手機盤面的圖完全不受影響。 */
  async healthy(s) {
    await use(s, () => 300, async (r) => { const l = [0, 1, 2, 3].map((i) => r.card(i)); await r.run(60000); assert.ok(l.every((x) => x.ok() && x.k() === 'thumb')); assert.equal(r.log.length, 4); assert.equal(r.c.repaints, 4); });
    await use(s, () => null, async (r) => { r.card(0, { art: false }); await r.run(4000); assert.deepEqual([r.log.length, r.log.filter((x) => x.bg).length], [1, 0]); });
  },
  /** 縮圖卡住 ⇒ 3 秒內改用備援、不等看門狗；代理也卡住 ⇒ 7 秒內用官方原圖。等的期間不中斷原本那個請求。 */
  async hang(s) {
    await use(s, (u) => (kind(u) === 'thumb' ? null : 200), async (r) => { const a = r.card(3); await r.run(2400); assert.equal(r.log.length, 1); await r.run(800); assert.ok(a.ok(), '3.2 秒內要看得到'); assert.equal(a.k(), 'proxy'); });
    await use(s, (u) => (kind(u) === 'official' ? 400 : null), async (r) => { const a = r.card(3); await r.run(5000); assert.equal(a.k(), 'thumb', '不中斷原本的請求'); await r.run(1500); assert.ok(a.ok()); assert.equal(a.k(), 'official'); });
    await use(s, (u) => (kind(u) === 'thumb' ? 4000 : null), async (r) => { const a = r.card(3); await r.run(4500); assert.ok(a.ok(), '原本的先好就用原本的'); assert.equal(a.k(), 'thumb'); await r.run(20000); assert.equal(r.n('official'), 0, '已經有了 ⇒ 不可以再抓大張的原圖'); assert.equal(r.c.bg, 0, '沒用到的備援要停掉'); });
  },
  /** 站長的情況：三條路都不通、放大檢視的原圖載好了 ⇒ 手牌那一格馬上用同一份；同卡兩格都有；已經顯示的重畫一次，不換來源。 */
  async zoom(s) {
    let open = false; await use(s, (u) => (kind(u) === 'official' && open ? 100 : null), async (r) => { const a = r.card(3), b = r.card(3), o = r.card(4); await r.run(1000); assert.ok(!a.ok()); open = true; r.card(3, { art: false, src: U(3), width: 840 }); await r.run(300); assert.ok(a.ok() && b.ok(), '要馬上出現'); assert.equal(a.k(), 'official'); assert.ok(!o.ok(), '別張卡不受影響'); });
    await use(s, () => 50, async (r) => { const a = r.card(3); await r.run(500); r.card(3, { art: false, src: U(3), width: 840 }); await r.run(500); assert.equal(a.k(), 'official', '打開放大檢視 ⇒ 那一格改用玩家看到的那一份'); assert.ok(a.ok()); assert.equal(r.n(null, 3), 2, '不用再下載'); const b = r.card(3); await r.run(50); assert.equal(b.k(), 'official'); b.h.destroy(); const n = r.c.repaints - 1; r.doc.visibilityState = 'visible'; r.doc.dispatchEvent(new Event('visibilitychange')); await r.run(100); assert.equal(r.c.repaints, n + 2, '切回前景也重畫'); });
    // 之後才出現的同一張卡：直接用已經載好的那一份
    await use(s, (u) => (kind(u) === 'thumb' ? null : 100), async (r) => { r.card(3); await r.run(4000); const n = r.log.length, b = r.card(3); await r.run(50); assert.ok(b.ok()); assert.ok(r.log.length <= n + 1); });
    // 放大檢視的大圖解不開 ⇒ 不可以拿來用
    await use(s, (u) => (kind(u) === 'official' ? 'bad' : 50), async (r) => { const a = r.card(3); await r.run(500); r.card(3, { art: false, src: U(3), width: 840 }); await r.run(3000); assert.equal(a.k(), 'thumb'); assert.ok(a.ok()); });
  },
  /** Sol 6.2 的重現：每一步都失敗、最後一次（帶 _r）掛著不回。①打開詳情 ⇒ 馬上補上 ②完全不開詳情、來源恢復 ⇒ 自己出現 ③點那一格 ⇒ 馬上再抓。同名異圖不混用。 */
  async last(s) {
    const net = (o) => (u) => (o.on ? 100 : u.includes('_r=') ? null : 'err'), used = async (r, a) => { await r.run(70000); assert.ok(r.log.some((x) => x.u.includes('_r=')), '要真的走到最後一次'); assert.ok(!a.ok()); };
    let o = {}; await use(s, net(o), async (r) => { const a = r.card(76), b = r.card(12); await used(r, a); r.c.net = (u) => (u === U(76) ? 100 : null); r.card(76, { art: false, src: U(76), width: 840 }); await r.run(300); assert.ok(a.ok(), '詳情載好 ⇒ 手牌補上'); assert.equal(a.im.src, U(76)); assert.ok(!b.im.src.includes('10576'), '同名異圖不可以混用'); assert.equal(r.log.filter((x) => x.u === U(76) && x.ok).length, 1, '不用再下載'); });
    o = {}; await use(s, net(o), async (r) => { const a = r.card(76); await used(r, a); o.on = true; await r.run(82000); assert.ok(a.ok(), '不開詳情也會自己恢復'); });
    o = {}; await use(s, net(o), async (r) => { const box = new EventTarget(), a = r.card(76, { box }); await used(r, a); o.on = true; const n = r.log.length; box.dispatchEvent(new Event('click')); await r.run(1000); assert.ok(a.ok(), '點那一格 ⇒ 馬上再抓'); assert.ok(r.log.length - n <= 2); const m = r.log.length; box.dispatchEvent(new Event('click')); await r.run(1000); assert.equal(r.log.length, m, '已經有圖 ⇒ 點了不重抓'); });
  },
  /** 載入完成但解不開 ⇒ 換來源，不會停在空白；一直解不開也不會無限重抓。 */
  async decode(s) {
    await use(s, (u) => (kind(u) === 'thumb' ? 'bad' : 100), async (r) => { const a = r.card(3); await r.run(2000); assert.ok(a.ok(), '要換到解得開的'); assert.notEqual(a.k(), 'thumb'); });
    await use(s, () => 'bad', async (r) => { r.card(3); await r.run(120000); assert.ok(r.log.length <= 24, '次數 ' + r.log.length); });
  },
  /** 慢網：同一個圖源還在陸續出圖 ⇒ 10 秒內不另外抓；整批都卡住 ⇒ 同時最多 2 張在搶。 */
  async slow(s) {
    let k = 0; await use(s, (u) => (kind(u) === 'thumb' ? 800 * ++k : 200), async (r) => { const l = Array.from({ length: 11 }, (_, i) => r.card(i)); await r.run(20000); assert.ok(l.every((x) => x.ok())); assert.equal(r.log.length, 11, '慢但有進度 ⇒ 不加倍下載'); });
    await use(s, () => null, async (r) => { Array.from({ length: 12 }, (_, i) => r.card(i)); await r.run(15000); assert.ok(r.c.bgMax > 0 && r.c.bgMax <= 4, '同時的備援 ' + r.c.bgMax); });
    await use(s, (u) => (kind(u) === 'thumb' ? null : 200), async (r) => { const l = Array.from({ length: 12 }, (_, i) => r.card(i)); await r.run(9000); assert.ok(l.every((x) => x.ok()), '圖源整個掛掉 ⇒ 9 秒內 12 張都出來'); });
  },
  /** 斷線：不連發；恢復後不用切頁就會出現（以前四次用完就一直空白）。切到背景不抓。 */
  async offline(s) {
    let on = false; await use(s, () => (on ? 100 : 'err'), async (r) => { const a = r.card(3); await r.run(120000); assert.ok(!a.ok()); assert.ok(r.log.length <= 20, '兩分鐘 ' + r.log.length + ' 次'); on = true; await r.run(81000); assert.ok(a.ok(), '恢復後自己出現'); });
    await use(s, () => null, async (r) => { r.card(3); await r.run(60000); assert.equal(r.log.length, 1, '背景不抓'); }, { hidden: true });
    const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true }); try { await use(s, () => null, async (r) => { r.card(3); await r.run(8000); assert.equal(r.log.length, 1, '斷線時不抓備援'); }); } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
  },
  /** 格子換成別張卡（進化、換上場）⇒ 舊卡的備援晚到也不可以蓋上去；卸載後不再動。 */
  async rebind(s) {
    await use(s, (u) => (kind(u) === 'thumb' ? (u.includes('10504') ? 3000 : null) : 1000), async (r) => { const a = r.card(3); await r.run(3000); a.h.update({ url: U(4), battleArt: true }); a.im.src = T(4); await r.run(5000); assert.ok(a.im.src.includes('10504'), a.im.src); assert.ok(a.ok()); });
    await use(s, (u) => (kind(u) === 'thumb' ? null : 5000), async (r) => { const a = r.card(3); await r.run(2700); a.h.destroy(); const u = a.im.src, n = r.log.length; await r.run(30000); assert.equal(a.im.src, u); assert.equal(r.log.length, n, '沒有格子在等了 ⇒ 不再抓'); assert.equal(r.c.bg, 0); });
  },
  /** 先抓好自己的牌組：畫面上的圖優先、一次 2 張、同卡一次、抓過的抽到馬上有；切官方原圖或在背景 ⇒ 不抓；離開就停。 */
  async preload(s) {
    const urls = [...Array.from({ length: 20 }, (_, i) => U(20 + i)), U(20), 'https://example.com/a.png', '/covers/x.png'];
    await use(s, () => 300, async (r) => { const a = r.card(1); r.M.preloadBattleArt(urls); await r.run(250); assert.equal(r.log.length, 1, '畫面上的先'); await r.run(20000); assert.ok(a.ok()); assert.equal(r.log.length, 21); assert.ok(r.log.every((x) => x.k === 'thumb')); assert.ok(r.c.bgMax <= 2, '一次 ' + r.c.bgMax); const n = r.log.length, b = r.card(25); await r.run(20); assert.ok(b.ok(), '抽到馬上有'); assert.equal(r.log.length, n); });
    await use(s, () => 1000, async (r) => { const stop = r.M.preloadBattleArt(urls); await r.run(1500); stop(); const n = r.log.length; await r.run(20000); assert.ok(n > 0 && r.log.length === n); });
    // 讓路：正在預先下載時抽到新的牌 ⇒ 先停掉，新牌載好再補，一張不漏
    await use(s, () => 1000, async (r) => { r.M.preloadBattleArt(urls); await r.run(1500); assert.equal(r.c.bg, 2); r.card(1); await r.run(10); assert.equal(r.c.bg, 0, '讓路給畫面上的'); await r.run(40000); for (let i = 20; i < 40; i++) assert.ok(r.log.some((x) => x.ok && x.u === T(i)), '漏了 ' + i); });
    await use(s, Object.assign(() => 300, { pref: 'official' }), async (r) => { r.M.preloadBattleArt(urls); await r.run(9000); assert.equal(r.log.length, 0, '官方原圖太大，不先抓'); }); await use(s, () => 300, async (r) => { r.M.preloadBattleArt(urls); await r.run(9000); assert.equal(r.log.length, 0); }, { hidden: true });
  },
};
await t('A 正常：每張只抓一次；其他頁的圖不受影響', () => C.healthy(SRC));
await t('B 縮圖卡住 3 秒內換備援、代理也卡住 7 秒內用原圖', () => C.hang(SRC));
await t('C 放大檢視載好 ⇒ 空著的那一格馬上出現', () => C.zoom(SRC));
await t('C2 四次用完、最後一次卡住（Sol 6.2 的重現）⇒ 詳情、來源恢復、點一下都救得回來', () => C.last(SRC));
await t('D 載好但解不開 ⇒ 換來源、不無限重抓', () => C.decode(SRC));
await t('E 慢網不加倍下載、同時最多 2 張在搶', () => C.slow(SRC));
await t('F 斷線不連發、恢復後自己出現、背景不抓', () => C.offline(SRC));
await t('G 換卡與卸載：不會蓋上別張卡', () => C.rebind(SRC));
await t('H 先抓好自己的牌組', () => C.preload(SRC));
await t('K 接線：手牌、備戰、戰鬥場都有卡名墊底、同步解碼、開局先抓', () => {
  const arts = BOARD.match(/<img[^>]*battleArt: true[^>]*>/gs) || []; assert.ok(arts.length >= 6); assert.equal(arts.filter((x) => x.includes('decoding="sync"')).length, 5);
  assert.equal((BOARD.match(/ data-ph=\{(?:c|card)\?\.name\}/g) || []).length, 5); assert.match(BOARD, /\[data-ph\] > :global\(img\[data-img-retrying\]\) \{ color: transparent; background: transparent; \}/); assert.match(BOARD, /\[data-ph\] \{ isolation: isolate; \}/); assert.match(BOARD, /\[data-ph\]::before \{\s*content: attr\(data-ph\); content: attr\(data-ph\) \/ '';\s*position: absolute; inset: 0; z-index: -1;/); assert.match(BOARD, /\.mp-hand-card \{[^}]*position: relative;/s);
  assert.match(BOARD, /const artGameId = \$derived\(game\.id\);\n  \$effect\(\(\) => \{\n    void artGameId; void myIdx;\n    if \(pool\.size === 0\) return;\n    return untrack\(\(\) => \{/); assert.match(BOARD, /return preloadBattleArt\(urls\);/);
});
// 真元件＋真瀏覽器：八朔 SR（10576）在手牌第 4 格，另有同名異圖 10512
const BASE = 'fbe9f91eaf15bed7aa4910ae34f65e3e09d0204a', MOB = 'src/routes/game/MobilePortraitBattle.svelte';
async function realBundle(img, board) {
  const { compile } = createRequire(import.meta.url)('svelte/compiler'), all = JSON.parse(readFileSync(join(ROOT, 'static/cards/SV6.json'), 'utf8')), list = (Array.isArray(all) ? all : all.cards).map((c) => ({ ...c, id: String(c.id) })), poke = list.find((c) => c.supertype === 'Pokemon' && c.subtype === 'Basic').id, hand = ['10512', poke, list.find((c) => c.supertype === 'Trainer').id, '10576'], pool = list.filter((c) => hand.includes(c.id)).map((c) => [c.id, c]);
  const entry = `import { mount } from 'svelte'; import Mobile from './${MOB}'; import { createGame } from '$lib/game/engine'; import { retryImg } from '$lib/img-retry';
    const pool = new Map(${JSON.stringify(pool)}), card = (iid, cardId) => ({ iid, cardId, damage: 0, energyAttached: [] }), spec = (name) => ({ name, entries: [{ cardId: '${poke}', count: 60 }] }), seed = createGame(spec('P1'), spec('P2'), pool, { forceLegacyOpening: true });
    const game = { ...seed, phase: 'playing', turnPhase: 'main', activePlayerIndex: 1, turn: 2, setupDone: [true, true], players: seed.players.map((p, i) => ({ ...p, active: card('a' + i, '${poke}'), bench: [], deck: [], hand: ${JSON.stringify(hand)}.map((c, n) => card('h' + i + n, c)) })) };
    mount(Mobile, { target: document.body, props: { game, pool, myIdx: 0, oppIdx: 1, myPendingPrizes: 0, pendingPrizes: 0, version: 'x', timerMs: { p0: 0, p1: 0, total: 0 }, pendingSelection: null, actionBusy: false, onAction() {}, onInitiateAttack() {}, onOpenZoom() {}, onOpenSettings() {}, onLeave() {}, onOpenEnergy() {} } });
    window.zoom = () => { const u = pool.get('10576').imageUrl, im = document.createElement('img'); im.id = 'zoom'; im.style.cssText = 'position:fixed;top:0;left:0;width:60px;z-index:99999'; im.src = u; document.body.append(im); retryImg(im, { url: u, width: 840 }); };`;
  const r = await build({ stdin: { contents: entry, resolveDir: ROOT, loader: 'js' }, write: false, bundle: true, format: 'iife', platform: 'browser', logLevel: 'error', alias: { '$lib': join(ROOT, 'src/lib') }, plugins: [{ name: 'x', setup(b) { b.onResolve({ filter: /^\$app\/(paths|environment)$/ }, (a) => ({ path: a.path, namespace: 'kit' })); b.onLoad({ filter: /.*/, namespace: 'kit' }, () => ({ contents: 'export const base=""; export const browser=true;' })); b.onLoad({ filter: /img-retry\.ts$/ }, (a) => ({ contents: img, loader: 'ts', resolveDir: dirname(a.path) })); b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(a.path.endsWith('MobilePortraitBattle.svelte') ? board : readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', css: 'injected', runes: true }).js.code, loader: 'js', resolveDir: dirname(a.path) })); } }] });
  return r.outputFiles[0].text;
}
/** 回傳：開詳情前後那一格的像素、naturalWidth、請求數。10576 的每個來源都失敗、帶 _r 的掛著不回；開詳情後原圖才通。 */
async function realRun(browser, js, { zoom = true } = {}) {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 } }), n = { thumb: 0, proxy: 0, official: 0, last: 0 }, errs = []; let open = false; page.on('pageerror', (e) => errs.push(String(e)));
  const svg = (c) => `<svg xmlns="http://www.w3.org/2000/svg" width="450" height="628"><rect width="450" height="628" fill="${c}"/></svg>`;
  await page.route('**/*', async (r) => { const u = r.request().url(); if (r.request().isNavigationRequest()) return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name=viewport content="width=device-width"><style>body{margin:0}</style>' }); if (!u.includes('10576')) return r.fulfill({ contentType: 'image/svg+xml', body: svg('#d02020') }); const last = u.includes('_r='); n[last ? 'last' : kind(u)]++; if (last) return; if (open && kind(u) === 'official') return r.fulfill({ contentType: 'image/svg+xml', body: svg('#20c040') }); return r.abort(); });
  await page.clock.install(); await page.goto('http://t.test/'); await page.addScriptTag({ content: js }); const at = async () => { const el = page.locator('.mp-hand-card').nth(3), b = (await el.screenshot()).toString('base64'); return page.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const p = x.getImageData(i.width >> 1, i.height >> 2, 1, 1).data, im = document.querySelectorAll('.mp-hand-card img')[3]; return { rgb: [...p].slice(0, 3), w: im.naturalWidth, name: getComputedStyle(im.parentElement, '::before').content }; }, b); };
  for (let i = 0; i < 70; i++) { await page.clock.runFor(1000); await new Promise((r) => setTimeout(r, 15)); } const before = await at(), req = { ...n }; let after = null, other = null; if (zoom) { open = true; await page.evaluate(() => window.zoom()); await page.waitForFunction(() => document.getElementById('zoom').naturalWidth > 0); for (let i = 0; i < 5; i++) { await page.clock.runFor(200); await new Promise((r) => setTimeout(r, 30)); } after = await at(); other = await page.evaluate(() => document.querySelectorAll('.mp-hand-card img')[0].src); }
  await page.close(); assert.deepEqual(errs, []); return { before, after, other, req, end: n };
}
const green = (p) => p[1] > 150 && p[0] < 90;
const browser = await pwLaunch('v6769 真手機元件');
if (browser) await t('P 真手機元件：最後一次卡住 ⇒ 空格看得到卡名；詳情載好 ⇒ 那一格的像素就是那張圖；同名異圖不變', async () => {
  const r = await realRun(browser, await realBundle(SRC, BOARD)); assert.ok(r.req.last >= 1, JSON.stringify(r.req)); assert.equal(r.before.w, 0); assert.match(r.before.name, /八朔/); assert.ok(green(r.after.rgb) && r.after.w > 0, JSON.stringify(r)); assert.ok(r.other.includes('10512')); const total = Object.values(r.end).reduce((a, b) => a + b, 0); assert.ok(total <= 24, '70 秒的請求 ' + JSON.stringify(r.end)); console.log('      10576 的請求：' + JSON.stringify(r.end));
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6769 P', '新版已驗'); return; } const o = await realRun(browser, await realBundle(normEol(readBaseBlob(ROOT, BASE, FILE).out), normEol(readBaseBlob(ROOT, BASE, MOB).out))); assert.ok(o.req.last >= 1); assert.ok(!green(o.after.rgb) && o.after.w === 0, 'v6.768 要重現：詳情有了手牌還是空的 ' + JSON.stringify(o)); console.log('      v6.768 重現：詳情有圖、手牌 naturalWidth=0；請求 ' + JSON.stringify(o.end));
});
await browser?.close();
await t('Y HEAD-FAIL：v6.768 上這些都紅', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6769 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, FILE); assert.ok(b.ok);
  for (const k of ['hang', 'zoom', 'last', 'decode', 'offline', 'preload']) await assert.rejects(() => C[k](normEol(b.out)), undefined, k);
});
await t('Z 突變：拿掉任一段就紅', async () => {
  const alive = [], mut = async (name, a, b, k) => { assert.equal(SRC.split(a).length, 2, '錨點：' + name); try { await C[k](SRC.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await mut('不搶備援', "    if (battleArt) race();\n", '', 'hang'); await mut('只有一條備援', "[...new Set([isUsingOfficialCardImages() ? thumb : '', proxied(url, width), url, isUsingOfficialCardImages() ? '' : retry])]", '[proxied(url, width)]', 'hang'); await mut('不共用', 'artNodes.get(url)?.forEach((f) => f(ready.get(url)!.src, zoom));', '', 'zoom'); await mut('放大檢視不通知', 'if (artNodes.has(url) && node.decode) node', 'if (false) node', 'zoom'); await mut('大圖沒確認就共用', '() => { if (requestedUrl() === src) noteReady(url, src, null, width > DEFAULT_PROXY_WIDTH); }, () => {}', '() => {}, () => { noteReady(url, src, null, true); }', 'zoom'); { const x = SRC.replace(/^ *racing\.get\(url\)\?\.\(\);.*\n/gm, ''); assert.notEqual(x, SRC); try { await C.hang(x); alive.push('好了還繼續抓'); } catch { /* 預期 */ } } await mut('不重畫', 'if (shown() && (!zoom || requestedUrl() === src)) { if (zoom) repaint(); return; }', 'if (shown()) return;', 'zoom'); await mut('回前景不重畫', "if (battleArt && document.visibilityState !== 'hidden' && shown()) repaint();", '', 'zoom');
  await mut('點了不重抓', "box?.addEventListener('click', tap);", '', 'last');
  await mut('不確認解得開', '      fail(false);\n      race();\n', '', 'decode'); await mut('慢網照搶', '(busy && age < RACE_BUSY_MS) || ', '', 'slow'); await mut('不限同時', 'if (racing.size >= RACE_MAX) return false;', '', 'slow'); await mut('連發', '5000 * 2 ** Math.min(raceN++, 4)', '500', 'offline'); await mut('試一次就放棄', 'raceTimer = setTimeout(race, wait || 5000 * 2 ** Math.min(raceN++, 4));', 'if (wait) raceTimer = setTimeout(race, wait);', 'offline'); await mut('背景照抓', 'if (!raceAt || away) raceAt = now;', 'if (!raceAt) raceAt = now;', 'offline');
  await mut('換卡還收舊卡的', '      if (battleArt) listen(url);\n', '', 'rebind'); await mut('不讓畫面上的先', 'if (pending.size > 0 || racing.size > 0 || ', 'if (', 'preload'); await mut('官方原圖也抓', '.filter((u) => isCardThumb(cardThumb(u)))', '', 'preload'); await mut('離開不停', 'stopped = true; [...preloading.values()].forEach((f) => f());', '', 'preload'); await mut('不讓路', 'if (battleArt) preloading.forEach((stop, url) => { if (url !== original) stop(); });', '', 'preload'); await mut('讓路後不補', 'else if (gaveWay && !stopped) list.push(url);', '', 'preload'); await mut('沒人等了還抓', 'racing.get(artUrl)?.();', '', 'rebind'); await mut('斷線照抓', " || (typeof navigator !== 'undefined' && navigator.onLine === false)", '', 'offline');
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.769（手機卡圖）：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
