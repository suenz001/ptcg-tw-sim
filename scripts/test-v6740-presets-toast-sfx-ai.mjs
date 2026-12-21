#!/usr/bin/env node
// v6.740 守衛（站長 2026-12-20／21）：
//   S 開局「遊戲開始」音效（ready-go）不可被同時發出的擲硬幣聲擠掉（sfx.ts 同時發聲上限）
//   P 預設牌組目錄背景更新不再插入頁首提示（切換頁面抖動）；失敗提示浮在畫面上、不推動版面
//   A 小秘書 AI 強化：只在量測過的兩副牌（超級路卡利歐Z／巨金怪、多龍巴魯托／火焰雞）生效，其他牌組維持原本行為
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync, readdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compile } from 'svelte/compiler';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRODUCT = process.env.V6740_PRODUCT_ROOT || ROOT;
const scratch = mkdtempSync(join(tmpdir(), 'v6740-'));
process.on('exit', () => { try { rmSync(scratch, { recursive: true, force: true }); } catch { /* */ } });
let pass = 0, fail = 0;
const failed = [];
const t = async (name, fn) => { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 300)); fail++; failed.push(name.split(' ')[0]); } };
const R = (p) => readFileSync(join(PRODUCT, p), 'utf8').replace(/\r\n/g, '\n');

// ───────────────────────── S 音效 ─────────────────────────
console.log('S 開局音效（假 AudioContext 實跑 sfx.ts）');
async function loadSfx() {
  const out = join(scratch, 'sfx-' + Math.random().toString(36).slice(2) + '.mjs');
  await build({ entryPoints: [join(PRODUCT, 'src/lib/audio/sfx.ts')], outfile: out, bundle: true, format: 'esm', platform: 'node',
    target: 'node20', alias: { $lib: join(PRODUCT, 'src/lib') }, logLevel: 'silent' });
  return import(pathToFileURL(out).href);
}
/** 假 Web Audio：記錄每個來源節點；「被擠掉」＝ stop() 不帶時間被呼叫（排程結束時間的 stop(t) 不算）。 */
function installFakeAudio() {
  const sources = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {}, gain: param(), frequency: param(), Q: param(), pan: param(), type: '' });
  class Src {
    constructor(kind) { Object.assign(this, node()); this.kind = kind; this.evicted = false; this.l = []; sources.push(this); }
    start() {} stop(at) { if (at === undefined) this.evicted = true; }
    addEventListener(_e, f) { this.l.push(f); }
  }
  class Ctx {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
    createGain() { return node(); } createBiquadFilter() { return node(); } createStereoPanner() { return node(); }
    createOscillator() { return new Src('osc'); } createBufferSource() { return new Src('buf'); }
    createBuffer(_c, len) { return { getChannelData: () => new Float32Array(len) }; }
    async decodeAudioData() { return { duration: 1.2, sample: true }; }
    resume() { return Promise.resolve(); } close() { return Promise.resolve(); }
  }
  globalThis.window = { AudioContext: Ctx };
  globalThis.document = { hidden: false };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  return sources;
}
const readyGoNode = (sources) => sources.find((s) => s.kind === 'buf' && s.buffer?.sample);
await t('S1 開局：先播 ready-go、接著擲硬幣旋轉聲＋起手發 7 張 ⇒ ready-go 沒有被擠掉', async () => {
  const sources = installFakeAudio();
  const sfx = await loadSfx();
  await sfx.preloadReadyGoSample('/sounds/ready-go.wav');
  sfx.playSfx('ready-go'); sfx.playSfx('coin-spin');
  for (let i = 0; i < 7; i++) sfx.playSfx('deal', { force: true, volume: 0.7 });
  const rg = readyGoNode(sources);
  assert.ok(rg, '前提：ready-go 用錄音檔節點播放');
  assert.ok(sources.length > 33, '前提：同時排了超過舊上限 32 的節點（' + sources.length + '）');
  assert.equal(rg.evicted, false, 'ready-go 被 stop() 掉了');
});
await t('S2 擲硬幣旋轉聲本身（40 個節點）在開局情境不會自己擠掉自己的前幾聲', async () => {
  const sources = installFakeAudio();
  const sfx = await loadSfx();
  await sfx.preloadReadyGoSample('/x.wav');
  sfx.playSfx('ready-go'); sfx.playSfx('coin-spin');
  assert.equal(sources.filter((s) => s.evicted).length, 0);
});
await t('S3 正對照：真的超過上限時仍會擠掉最舊的合成短音（上限還在），但 ready-go 依然保住', async () => {
  const sources = installFakeAudio();
  const sfx = await loadSfx();
  await sfx.preloadReadyGoSample('/x.wav');
  sfx.playSfx('ready-go');
  for (let i = 0; i < 4; i++) sfx.playSfx('coin-spin', { force: true });
  assert.ok(sources.filter((s) => s.evicted).length > 0, '上限沒有作用');
  assert.equal(readyGoNode(sources).evicted, false);
});

// ───────────────────────── P 預組目錄提示 ─────────────────────────
console.log('P 預設牌組目錄（真瀏覽器）');
const browser = await pwLaunch('v6.740 預組目錄');
async function catalogPage(mode, snapshot) {
  const js = await build({ stdin: { contents: "import {mount} from 'svelte';import C from './src/lib/decks/PresetCatalog.svelte';mount(C,{target:document.getElementById('app'),props:{onupdate:items=>{window.items=items;}}});", resolveDir: PRODUCT },
    bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser'], define: { 'import.meta.env.VITE_ORACLE_API_URL': '"http://presets.test"' },
    plugins: [{ name: 'svelte', setup(b) { b.onLoad({ filter: /\.svelte$/ }, (args) => ({ contents: compile(readFileSync(args.path, 'utf8'), { filename: args.path, generate: 'client', css: 'injected' }).js.code, resolveDir: dirname(args.path) })); } }], logLevel: 'silent' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.route('http://presets.test/**', async (route) => {
    if (route.request().url().endsWith('/api/preset-decks')) {
      await new Promise((r) => setTimeout(r, 800));
      return route.fulfill({ status: mode === 'fail' ? 503 : 200, contentType: 'application/json', body: JSON.stringify(snapshot) });
    }
    return route.fulfill({ contentType: 'text/html', body: '<h1 id="top">標題</h1><div id="app"></div><div id="below">內容</div><script>' + js.outputFiles[0].text + '</script>' });
  });
  await page.addInitScript((d) => localStorage.setItem('ptcg:managed-presets:v1:http://presets.test', JSON.stringify(d)), snapshot);
  return page;
}
const SNAP = { presetsApi: 1, revision: 1, decks: [] };
await t('P1 有上次的清單 ⇒ 背景更新期間完全不顯示提示，「內容」位置從頭到尾不動', async () => {
  assert.ok(browser, '瀏覽器必須可用');
  const page = await catalogPage('ok', SNAP);
  try {
    await page.goto('http://presets.test/');
    const tops = [], statuses = [];
    for (let i = 0; i < 12; i++) {
      tops.push(await page.evaluate(() => document.getElementById('below').getBoundingClientRect().top));
      statuses.push(await page.getByRole('status').count());
      await page.waitForTimeout(100);
    }
    assert.deepEqual(statuses.filter((n) => n > 0), [], '更新期間出現提示 ' + JSON.stringify(statuses));
    assert.equal(new Set(tops).size, 1, '版面位移 ' + JSON.stringify(tops));
    assert.ok(Array.isArray(await page.evaluate(() => window.items)), '快照仍要交給頁面');
  } finally { await page.close(); }
});
await t('P2 更新失敗 ⇒ 提示照樣出現（可重新載入），但浮在畫面上，「內容」位置不動', async () => {
  const page = await catalogPage('fail', SNAP);
  try {
    await page.goto('http://presets.test/');
    const before = await page.evaluate(() => document.getElementById('below').getBoundingClientRect().top);
    await page.getByRole('status').filter({ hasText: '可能過期' }).waitFor();
    const after = await page.evaluate(() => document.getElementById('below').getBoundingClientRect().top);
    assert.equal(after, before, '提示把版面往下推了');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('[role=status]').parentElement).position), 'fixed');
    assert.equal(await page.getByRole('button', { name: '重新載入預組' }).count(), 1);
  } finally { await page.close(); }
});
await t('P3 失敗提示可以按「知道了」關掉；對戰畫面（html[data-battle-view]）不顯示', async () => {
  const page = await catalogPage('fail', SNAP);
  try {
    await page.goto('http://presets.test/');
    await page.getByRole('status').filter({ hasText: '可能過期' }).waitFor();
    await page.evaluate(() => document.documentElement.setAttribute('data-battle-view', ''));
    assert.equal(await page.getByRole('status').filter({ hasText: '可能過期' }).isVisible(), false, '對戰畫面還看得到');
    await page.evaluate(() => document.documentElement.removeAttribute('data-battle-view'));
    await page.getByRole('button', { name: '知道了' }).click();
    assert.equal(await page.getByRole('status').count(), 0);
  } finally { await page.close(); }
});
if (browser) await browser.close();

// ───────────────────────── A 小秘書 AI 強化 ─────────────────────────
console.log('A 小秘書 AI 強化（實跑 getAIAction）');
const S = join(scratch, 'paths.js'), E = join(scratch, 'entry.ts'), O = join(scratch, 'ai.mjs');
writeFileSync(S, 'export const base="";export const assets="";');
writeFileSync(E, `export { createGame } from '${join(PRODUCT, 'src/lib/game/engine')}';\nexport { getAIAction } from '${join(PRODUCT, 'src/lib/game/ai')}';\nimport '${join(PRODUCT, 'src/lib/game/effects')}';`);
await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
  alias: { $lib: join(PRODUCT, 'src/lib'), '$app/paths': S }, logLevel: 'silent' });
const { createGame, getAIAction } = await import(pathToFileURL(O).href);
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) pool.set(String(c.id), c);
}
// 卡面查證自 static/cards：20184 超級路卡利歐Zex（舞力拳【鋼】【鋼】）、9888 金屬怪（1 階，從鐵啞鈴進化）、
//   9889 巨金怪（2 階，從金屬怪進化）、12253 基本【鋼】能量、13163 噴火龍ex（只當成「與兩副牌無關」的戰鬥寶可夢／牌庫填充）、14672 謝米、14104 基本【鬥】能量
const CID = { lucZ: '20184', metang: '9888', metagross: '9889', steel: '12253', def: '13163', shaymin: '14672', fight: '14104' };
assert.equal(pool.get(CID.metagross)?.evolvesFrom, '金屬怪');
let nn = 0;
const inst = (cid, e = [], x = {}) => ({ iid: 'i' + (++nn), cardId: String(cid), damage: 0, energyAttached: e, ...x });
const en = (cid) => ({ iid: 'e' + (++nn), cardId: String(cid), damage: 0, energyAttached: [] });
function mk({ active, bench, hand, deck, attached = false }) {
  const s = createGame({ name: 'P1', entries: [{ cardId: CID.def, count: 1 }] }, { name: 'P2', entries: [{ cardId: CID.def, count: 1 }] }, pool);
  return { ...s, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, isFirstTurn: false, turn: 5,
    setupDone: [true, true], pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null,
    players: [
      { ...s.players[0], hand, deck, discard: [], prizes: Array.from({ length: 6 }, () => inst(CID.def)), active, bench,
        retreatedThisTurn: false, energyAttachedThisTurn: attached, supporterPlayedThisTurn: true },
      { ...s.players[1], hand: [], deck: [inst(CID.def)], discard: [], prizes: Array.from({ length: 6 }, () => inst(CID.def)),
        active: inst(CID.def), bench: [] }] };
}
await t('A1 路卡Z軸：戰鬥場的超級路卡利歐Zex 已有 2 個鋼（舞力拳費用湊滿）⇒ 鋼能量改附備戰的金屬怪，不超填', () => {
  const mz = inst(CID.metang);
  const st = mk({ active: inst(CID.lucZ, [en(CID.steel), en(CID.steel)]), bench: [mz], hand: [en(CID.steel)], deck: [inst(CID.def)] });
  const a = getAIAction(st, pool);
  assert.equal(a?.type, 'ATTACH_ENERGY', JSON.stringify(a));
  assert.equal(a.targetIid, mz.iid, '附到 ' + a.targetIid);
});
await t('A1b 路卡Z軸：主攻與金屬怪都已湊滿（2 與 4 個鋼）⇒ 這回合不附能（不超填、不亂附給謝米）', () => {
  const st = mk({ active: inst(CID.lucZ, [en(CID.steel), en(CID.steel)]),
    bench: [inst(CID.metang, [en(CID.steel), en(CID.steel), en(CID.steel), en(CID.steel)]), inst(CID.shaymin)], hand: [en(CID.steel)], deck: [inst(CID.def)] });
  const a = getAIAction(st, pool);
  assert.notEqual(a?.type, 'ATTACH_ENERGY', JSON.stringify(a));
});
await t('A1c 路卡Z軸但手上只有非鋼的基本能量 ⇒ 回到通用附能邏輯（照樣會附），不整回合不附', () => {
  const st = mk({ active: inst(CID.lucZ, [en(CID.steel), en(CID.steel)]), bench: [inst(CID.metang)], hand: [en(CID.fight)], deck: [inst(CID.def)] });
  const a = getAIAction(st, pool);
  assert.equal(a?.type, 'ATTACH_ENERGY', JSON.stringify(a));
});
await t('A5 謝米：路卡Z軸、對手沒有願增猿等 ⇒ 不放上備戰；其他牌組同一個盤面照樣放', () => {
  const axis = mk({ active: inst(CID.lucZ, [en(CID.steel), en(CID.steel)]), bench: [], hand: [inst(CID.shaymin)], deck: [inst(CID.metang)], attached: true });
  const a1 = getAIAction(axis, pool);
  assert.notEqual(a1?.type, 'PLAY_BASIC', '軸向牌組放了謝米 ' + JSON.stringify(a1));
  const other = mk({ active: inst(CID.def), bench: [], hand: [inst(CID.shaymin)], deck: [inst(CID.def)], attached: true });
  const a2 = getAIAction(other, pool);
  assert.equal(a2?.type, 'PLAY_BASIC', '其他牌組沒有放謝米 ' + JSON.stringify(a2));
});
await t('A2 路卡Z軸：金屬怪是填能引擎，不急著進化成巨金怪（備戰只有這一隻、鋼 0、不在戰鬥場、獎賞 6 張）', () => {
  const st = mk({ active: inst(CID.lucZ, [en(CID.steel), en(CID.steel)]), bench: [inst(CID.metang)], hand: [inst(CID.metagross)], deck: [inst(CID.def)], attached: true });
  const a = getAIAction(st, pool);
  assert.notEqual(a?.type, 'EVOLVE', JSON.stringify(a));
});
await t('A3 其他牌組（沒有超級路卡利歐Zex）維持原本行為：同一個盤面照樣進化成巨金怪', () => {
  const m = inst(CID.metang);
  const st = mk({ active: inst(CID.def), bench: [m], hand: [inst(CID.metagross)], deck: [inst(CID.def)], attached: true });
  const a = getAIAction(st, pool);
  assert.equal(a?.type, 'EVOLVE', JSON.stringify(a));
  assert.equal(a.fromIid, m.iid);
});
await t('A4 靜態：小秘書改動的全域入口都要先過兩副牌的軸向判定（謝米、進化排序、支援者排序、滿充）', () => {
  const s = R('src/lib/game/ai.ts');
  assert.match(s, /const _museAxis = isLucarioZMetagross\(player, pool\) \|\| isBlazikenDragapult\(player, pool\);/);
  assert.ok(s.includes("if (_museAxis && inst && cardPrintsAbility(pool.get(inst.cardId), '花之帷幔') && pool.get(inst.cardId)?.name === '謝米' && !_abilityDmgThreat) return false;"));
  assert.ok(s.includes('const t = _museAxis ? [...evoTargets].sort((a, b) => evoScore(b) - evoScore(a))[0] : evoTargets[0];'));
  assert.ok(s.includes("if (c?.subtype === 'Supporter' && !(_drag || _lucZ)) return 10;"));
  assert.ok(s.includes("if (n === '滿充的體貼' && (_drag || _lucZ))"));
  assert.ok(!s.includes("sel.effectKey === 'attach-tool'"), '附道具不是 bench-choose，那段是死碼（審查 P2 已移除）');
});

console.log(`\n=== v6.740：${pass} PASS / ${fail} FAIL ===`);
if (fail) { console.log('紅：' + failed.join(' ')); process.exitCode = 1; }
