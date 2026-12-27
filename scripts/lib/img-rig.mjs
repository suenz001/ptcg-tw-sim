// 卡圖載入的假瀏覽器（從 test-v6769 抽出來共用；假時鐘、可指定每個來源快、慢、卡住、失敗、解不開）。
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const U = (i) => `https://asia.pokemon-card.com/tw/card-img/tw000${10500 + i}.png`, T = (i) => `https://suenz001.github.io/ptcg-tw-sim-img/w450/tw000${10500 + i}.webp`;
export const kind = (u) => (u.includes('github.io') ? 'thumb' : u.includes('weserv') ? 'proxy' : 'official');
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
  const run = async (ms) => { const end = now + ms; await micro(); for (let n = 0; n < 1e5 && log.length < 500; n++) { const x = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0]; if (!x) break; now = Math.max(now, x[1].at); if (x[1].every) x[1].at = now + x[1].every; else jobs.delete(x[0]); x[1].f(); await micro(); } now = end; };
  const card = (i, { art = true, src: s = T(i), width, box = null } = {}) => { const im = new Img(false); im.parentElement = box; im.src = s; const h = M.retryImg(im, { url: U(i), battleArt: art, width }); return { im, h, ok: () => im.complete && im.naturalWidth > 0 && !im.bad, k: () => kind(im.src) }; };
  return { M, c, log, run, card, doc, n: (k, i) => log.filter((x) => (!k || x.k === k) && (i === undefined || x.u.includes('tw000' + (10500 + i)))).length, end: () => { Object.assign(globalThis, keep); Date.now = realNow; } };
}
export const use = async (src, net, f, o) => { const r = await rig(src, net, o); try { await f(r); } finally { r.end(); } };
