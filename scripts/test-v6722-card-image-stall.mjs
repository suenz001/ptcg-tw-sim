// v6.722：行動裝置對戰卡圖卡住。正式 retryImg 在固定時鐘下跑同一批載入事件。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6728IfPresent } from './lib/revert-v6728-battle-image-first-load.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILE = 'src/lib/img-retry.ts';
const BASE = 'de4a302412615ae3d1d8dc48f4bb19de38fccb6e';
const CARD = 'https://asia.pokemon-card.com/tw/card-img/tw00020128.png';
const THUMB = 'https://suenz001.github.io/ptcg-tw-sim-img/w450/tw00020128.webp';
const PROXY = 'https://images.weserv.nl/';
// Rule 40：首輪手機卡圖的新版行為由 test-v6728 實跑；這支還原後驗證 v6.722 的原有門檻與突變。
const SOURCE = revertV6728IfPresent(FILE, readFileSync(join(ROOT, FILE), 'utf8'));

let serial = 0;
async function load(src) {
  const { outputFiles: [out] } = await build({
    stdin: { contents: src, loader: 'ts', resolveDir: join(ROOT, 'src/lib') },
    write: false, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  });
  return import('data:text/javascript;base64,' + Buffer.from(out.contents).toString('base64') + '#' + (++serial));
}

class Image extends EventTarget {
  attrs = new Map();
  complete = false;
  naturalWidth = 0;
  currentSrc = '';
  constructor(src) { super(); this.history = [src]; }
  get src() { return this.history.at(-1); }
  set src(url) { this.complete = false; this.history.push(url); }
  getAttribute(key) { return this.attrs.get(key) ?? null; }
  setAttribute(key, value) { this.attrs.set(key, value); }
  hasAttribute(key) { return this.attrs.has(key); }
  removeAttribute(key) { this.attrs.delete(key); }
  loaded() {
    this.complete = true;
    this.naturalWidth = 420;
    this.dispatchEvent(new Event('load'));
  }
}

async function exercise(mod) {
  const real = { window: globalThis.window, document: globalThis.document, location: globalThis.location, setTimeout, clearTimeout };
  const realNow = Date.now;
  const results = {};
  const timers = new Map();
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  let baseline = 100000;
  let now = baseline;
  let nextTimer = 0;
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: doc,
    location: { origin: 'https://suenz001.github.io' },
    setTimeout(fn, ms) { const key = ++nextTimer; timers.set(key, { fn, at: now + ms }); return key; },
    clearTimeout(key) { timers.delete(key); },
  });
  Date.now = () => now;
  const advance = (ms) => { now = baseline + ms; mod.sweepStalledImages(now); };
  const flush = () => {
    for (const [key, timer] of timers) {
      if (timer.at > now) continue;
      timers.delete(key);
      timer.fn();
    }
  };
  const handles = [];
  const image = (src, original = CARD) => {
    const node = new Image(src);
    handles.push(mod.retryImg(node, original));
    return node;
  };
  const reset = () => {
    for (const handle of handles.splice(0)) handle.destroy();
    timers.clear();
    baseline += 1000000;
    advance(0);
  };
  try {
    const stalled = image(CARD);
    for (const [index, ms] of [12000, 24000, 36000, 44000].entries()) {
      advance(ms);
      image(CARD.replace('20128', String(20130 + index))).loaded(); // 同主機持續有其他牌完成，例如新抽到的手牌圖。
    }
    advance(44999);
    results.waitWhileProgress = stalled.history.length === 1;
    advance(45000);
    results.deadline = stalled.history.length === 2 && stalled.src.startsWith(PROXY);
    reset();

    const sameOrigin = image(THUMB);
    const siteAsset = image('https://suenz001.github.io/ptcg-tw-sim/covers/sample.webp', '/covers/sample.webp');
    advance(15000);
    results.sameOriginThumb = sameOrigin.history.length === 2 && sameOrigin.src.startsWith(PROXY);
    results.otherSiteAssets = siteAsset.history.length === 1;
    reset();

    const proxyStall = image(CARD);
    advance(15000);
    const firstFallback = proxyStall.src;
    advance(30000);
    results.proxyBackoff = firstFallback.startsWith(PROXY) && proxyStall.history.length === 2;
    advance(51000);
    flush();
    results.proxyUsesNewRoute = proxyStall.history.length === 3 && proxyStall.src.startsWith(CARD + '?_r=');
    proxyStall.loaded();
    advance(90000);
    results.stopWhenLoaded = proxyStall.history.length === 3 && !proxyStall.hasAttribute('data-img-retrying');
    reset();

    globalThis.location.origin = 'https://www.ptcg-tw-sim.com';
    const previous = CARD.replace('20128', '20129');
    const previousThumb = THUMB.replace('20128', '20129');
    const reused = image(previousThumb, previous);
    reused.loaded();
    reused.currentSrc = previousThumb;
    const handle = handles.at(-1);
    handle.update(CARD);
    reused.src = CARD;
    // 模擬本輪 DOM 更新後仍顯示上一張圖，後續 watchdog 應依照正在等待的 src 切換。
    await Promise.resolve();
    advance(15000);
    advance(30000);
    flush();
    results.staleThumbKeepsBackoff = reused.src.startsWith(PROXY);
    advance(51000);
    flush();
    results.staleCurrentSrc = reused.src.startsWith(CARD + '?_r=');
    reset();

    const images = Array.from({ length: 4 }, () => image(CARD));
    advance(15000);
    results.batchCap = images.filter((img) => img.src.startsWith(PROXY)).length === 3;
    return results;
  } finally {
    reset();
    Object.assign(globalThis, real);
    Date.now = realNow;
  }
}

const current = await exercise(await load(SOURCE));
for (const [name, ok] of Object.entries(current)) assert.equal(ok, true, name);
const changed = ['deadline', 'sameOriginThumb', 'proxyUsesNewRoute', 'staleCurrentSrc'];
if (hasBaseCommit(ROOT, BASE)) {
  const base = await exercise(await load(normEol(readBaseBlob(ROOT, BASE, FILE).out)));
  for (const name of Object.keys(current)) {
    assert.equal(base[name], !changed.includes(name), 'BASE ' + name);
    console.log('BASE ' + name + (base[name] ? ' 綠（對照）' : ' 紅'));
  }
} else shallowSkip('v6722 卡圖 BASE', BASE);

for (const [name, from, to] of [
  ['deadline', 'now - startedAt < MAX_STALL_MS && ', ''],
  ['sameOriginThumb', '(!isCardThumb(cur) && !isExternalUrl(cur))', '!isExternalUrl(cur)'],
  ['proxyUsesNewRoute', 'tries = Math.max(tries, MAX_RETRY - 1);', 'tries = Math.max(tries, 2);'],
  ['batchCap', 'switchedThisSweep >= STALL_SWITCH_MAX', 'switchedThisSweep > STALL_SWITCH_MAX'],
  ['waitWhileProgress', 'Math.max(startedAt, hostAt)', 'startedAt'],
  ['staleCurrentSrc', '() => node.src || node.currentSrc', '() => node.currentSrc || node.src'],
  ['staleThumbKeepsBackoff', 'noted && isCardThumb', 'isCardThumb'],
]) {
  assert.equal(SOURCE.split(from).length, 2, '找不到唯一突變錨點 ' + name);
  const mutant = await exercise(await load(SOURCE.replace(from, to)));
  assert.equal(mutant[name], false, '突變未抓到 ' + name);
  console.log('突變 ' + name + ' 紅');
}
console.log('v6.722 卡圖載入守衛：' + Object.keys(current).length + ' 條行為通過');
