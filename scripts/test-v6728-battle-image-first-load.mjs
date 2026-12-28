// v6.728：用固定時鐘測正式卡圖 action 的首輪請求與退路。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6728IfPresent } from './lib/revert-v6728-battle-image-first-load.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '87e8dcf649cdcb1df6eba057a22cc0e218cd20b0';
const FILE = 'src/lib/img-retry.ts';
const BOARD = 'src/routes/game/MobilePortraitBattle.svelte';
const CARD = 'https://asia.pokemon-card.com/tw/card-img/tw00020128.png';
const THUMB = 'https://suenz001.github.io/ptcg-tw-sim-img/w450/tw00020128.webp';
const PROXY = 'https://images.weserv.nl/';
const read = file => normEol(readFileSync(join(ROOT, file), 'utf8'));

let revision = 0;
async function load(source) {
  const { outputFiles: [out] } = await build({
    stdin: { contents: source, loader: 'ts', resolveDir: join(ROOT, 'src/lib') },
    write: false, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
  });
  return import('data:text/javascript;base64,' + Buffer.from(out.contents).toString('base64') + '#' + ++revision);
}

class TestImage extends EventTarget {
  complete = false;
  naturalWidth = 0;
  attrs = new Map();
  constructor(src) { super(); this.urls = [src]; }
  get currentSrc() { return this.src; }
  get src() { return this.urls.at(-1); }
  set src(value) { this.complete = false; this.urls.push(value); }
  getAttribute(name) { return this.attrs.get(name) ?? null; }
  setAttribute(name, value) { this.attrs.set(name, value); }
  hasAttribute(name) { return this.attrs.has(name); }
  removeAttribute(name) { this.attrs.delete(name); }
  done(ok) {
    this.complete = true;
    this.naturalWidth = ok ? 450 : 0;
    this.dispatchEvent(new Event(ok ? 'load' : 'error'));
  }
}

async function run(source) {
  const mod = await load(source);
  const real = { window: globalThis.window, document: globalThis.document, setTimeout, clearTimeout };
  const realNow = Date.now;
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const actions = [];
  const jobs = new Map();
  let zero = 100_000;
  let now = zero;
  let serial = 0;
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: doc,
    setTimeout(fn, wait) { const key = ++serial; jobs.set(key, { fn, at: now + wait }); return key; },
    clearTimeout(key) { jobs.delete(key); },
  });
  Date.now = () => now;
  const go = ms => {
    now = zero + ms;
    mod.sweepStalledImages(now);
    for (const [key, item] of jobs) {
      if (item.at <= now) { jobs.delete(key); item.fn(); }
    }
  };
  const image = (battleArt = true, url = THUMB, loading = '') => {
    const img = new TestImage(url);
    if (loading) img.setAttribute('loading', loading);
    actions.push(mod.retryImg(img, { url: CARD, battleArt }));
    return img;
  };
  const clear = () => {
    for (const action of actions.splice(0)) action.destroy();
    jobs.clear();
    zero += 100_000;
    doc.visibilityState = 'visible';
    go(0);
  };
  try {
    const results = {};
    const bad = image();
    bad.done(false);
    go(0);
    results.errorUsesSmallImage = bad.src.startsWith(PROXY);
    const previousRequests = bad.urls.length;
    bad.done(false);
    go(999);
    results.proxyFailureBackoff = bad.urls.length === previousRequests;
    go(1_000);
    results.proxyErrorChangesSource = bad.src === CARD && bad.urls.length === previousRequests + 1;
    clear();

    const hungProxy = image();
    hungProxy.done(false);
    go(0);
    go(10_000);
    go(11_000);
    results.proxyStallChangesSource = hungProxy.src === CARD && hungProxy.urls.some(url => url.startsWith(PROXY));
    clear();

    const hung = image();
    go(5_000);
    results.givesThumbnailTime = hung.urls.length === 1;
    go(10_000);
    results.fallsBackEarly = hung.src.startsWith(PROXY);
    clear();

    const paused = image();
    for (const [offset, ms] of [4_000, 9_000, 14_000, 19_000].entries()) {
      go(ms);
      image(false, THUMB.replace('20128', String(20129 + offset))).done(true);
    }
    results.waitsForProgress = paused.urls.length === 1;
    go(20_000);
    results.progressCannotDelayForever = paused.src.startsWith(PROXY);
    clear();

    const slow = image();
    go(6_000);
    image(false, THUMB.replace('20128','20129')).done(true);
    go(10_000);
    slow.done(true);
    go(30_000);
    results.healthySlowThumbnailUsesOneRequest = slow.urls.length === 1;
    clear();

    const healthy = image();
    healthy.done(true);
    go(50_000);
    results.noExtraRequestWhenHealthy = healthy.urls.length === 1;
    const official = image(false);
    official.done(false);
    go(50_000);
    results.standardFallbackUnchanged = official.src === CARD;
    clear();

    const lazy = image(true, THUMB, 'lazy');
    go(50_000);
    results.lazyHasNoTimeout = lazy.urls.length === 1;
    clear();

    const cards = Array.from({ length: 5 }, () => image());
    doc.visibilityState = 'hidden';
    go(15_000);
    results.noTimeoutInBackground = cards.every(img => img.urls.length === 1);
    doc.visibilityState = 'visible';
    go(20_000);
    go(30_000);
    results.batchLimit = cards.filter(img => img.src.startsWith(PROXY)).length === 3;
    return results;
  } finally {
    clear();
    Object.assign(globalThis, real);
    Date.now = realNow;
  }
}

function wired(source) {
  const art = source.slice(source.indexOf('{#snippet activeCardArt'), source.indexOf('<!-- <<< v6688-mobile-tools-display'));
  const eager = (source.match(/<img[^>]+battleArt: true[^>]*>/g) ?? []);
  return /battleArt: true/.test(art) && /fetchpriority="high"/.test(art) &&
    eager.length === 6 && eager.every(tag => !tag.includes('loading="lazy"'));
}
const current = read(FILE);
const results = await run(current);
for (const [name, ok] of Object.entries(results)) assert.equal(ok, true, name);
assert.ok(wired(read(BOARD)), '手機實戰圖走優先載入，且戰鬥位圖片請求優先');
const base = readBaseBlob(ROOT, BASE, FILE);
const baseBoard = readBaseBlob(ROOT, BASE, BOARD);
if (base.ok && baseBoard.ok) {
  const old = await run(normEol(base.out));
  const reds = new Set(['errorUsesSmallImage', 'proxyErrorChangesSource', 'proxyStallChangesSource', 'fallsBackEarly', 'progressCannotDelayForever', 'batchLimit']);
  for (const [name, ok] of Object.entries(old)) {
    assert.equal(ok, !reds.has(name), 'BASE ' + name);
    console.log('BASE ' + name + ' ' + (ok ? '綠' : '紅'));
  }
  assert.equal(wired(normEol(baseBoard.out)), false, 'BASE 手機接線');
  const revertedFiles = [
    FILE, BOARD, 'src/lib/version.ts', 'oracle-admin/admin.html', 'static/site-version.txt',
    'static/changelog.html', 'static/changelog-bodies.html', 'static/changelog-archive.html',
  ];
  for (const file of revertedFiles) {
    const historical = readBaseBlob(ROOT, BASE, file);
    assert.ok(historical.ok, '基準檔案讀取失敗：' + file);
    const oldSource = normEol(historical.out);
    assert.equal(revertV6728IfPresent(file, read(file)), oldSource, '還原與基準不同：' + file);
    assert.equal(revertV6728IfPresent(file, oldSource), oldSource, '誤變更基準：' + file);
  }
  console.log('8 個檔案逐位元還原與舊版 no-op 通過');
} else shallowSkip('v6.728 首輪卡圖 HEAD-FAIL');

for (const [name, from, to] of [
  ['errorUsesSmallImage', 'if (noted && prioritiseThumbnail() &&', 'if (false && noted && prioritiseThumbnail() &&'],
  ['proxyErrorChangesSource', '(n === 2 && !battleArt)', 'n === 2'],
  ['fallsBackEarly', 'firstBattleImage ? BATTLE_THUMB_STALL_MS : STALL_MS', 'STALL_MS'],
  ['progressCannotDelayForever', 'firstBattleImage ? BATTLE_THUMB_MAX_STALL_MS : MAX_STALL_MS', 'MAX_STALL_MS'],
  ['waitsForProgress', 'Math.max(startedAt, hostAt)', 'startedAt'],
  ['proxyStallChangesSource', 'prioritiseThumbnail() || awaitingBattleProxy()', 'prioritiseThumbnail()'],
  ['batchLimit', 'switchedThisSweep >= STALL_SWITCH_MAX', 'switchedThisSweep > STALL_SWITCH_MAX'],
]) {
  assert.equal(current.split(from).length, 2, '突變錨點 ' + name);
  assert.equal((await run(current.replace(from, to)))[name], false, '未攔截突變 ' + name);
}
assert.equal(wired(read(BOARD).replace(' fetchpriority="high"', '')), false, '戰鬥位優先標記突變');
console.log('v6.728 首輪卡圖：14 組行為與手機接線通過，8 個突變均攔截');
