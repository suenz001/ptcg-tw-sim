// v6.786（站長 2027-01-01）：AI 對戰播放招式動畫，播完才結算；順便修開局偶發「對戰畫面發生錯誤」。
//   A 真引擎：什麼時候算「使出了招式」（混亂反面、只擲幣不算；自己離場也算）、誰被打中、昏厥。
//   B 時間表有上限；目錄讀不到就不播。  C 真瀏覽器掛載播放元件：播完、略過、切走分頁、圖沒載好都會結算。
//   D 對戰頁接線：沒有動畫時維持同步結算、播放中不收動作；動畫編號用流水號。
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'a853d6f21211f7af3dc81d1af4575d2a79ccb094';
const rd = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const DIR = mkdtempSync(join(tmpdir(), 'v6786-')); process.on('exit', () => { try { rmSync(DIR, { recursive: true, force: true }); } catch { /* */ } });
let pass = 0, bad = 0, n = 0;
const T = async (name, f) => { try { await f(); pass++; console.log('PASS ' + name); } catch (e) { bad++; console.log('FAIL ' + name + '\n  ' + String(e?.stack ?? e).slice(0, 600)); } };
const PLAY = rd('src/lib/battle-fx/play.ts'), COMP = rd('src/lib/battle-fx/MoveFx.svelte'), PG = rd('src/routes/game/+page.svelte');

// ── A 真引擎 ──
const lib = { name: 'lib', setup(b) { b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'p', namespace: 's' })); b.onLoad({ filter: /.*/, namespace: 's' }, () => ({ contents: "export const base='';", loader: 'js' })); } };
async function engine(play) {
  const out = join(DIR, `e${n++}.mjs`);
  await build({ stdin: { contents: "export * from 'virtual:play'; export { applyAction, createGame } from '$lib/game/engine'; import '$lib/game/effects';", resolveDir: ROOT, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent', alias: { $lib: join(ROOT, 'src/lib') },
    plugins: [{ name: 'v', setup(b) { b.onResolve({ filter: /^virtual:play$/ }, () => ({ path: join(ROOT, 'src/lib/battle-fx/play.ts'), namespace: 'v' })); b.onLoad({ filter: /.*/, namespace: 'v' }, () => ({ contents: play, loader: 'ts', resolveDir: join(ROOT, 'src/lib/battle-fx') })); } }, lib] });
  return import(pathToFileURL(out).href);
}
const live = new Set(JSON.parse(rd('static/cards/index.json')).map((e) => e.code)), pool = new Map();
for (const f of readdirSync(join(ROOT, 'static/cards'))) if (f.endsWith('.json') && live.has(f.slice(0, -5))) for (const c of JSON.parse(rd('static/cards/' + f))) pool.set(String(c.id), c);
const ids = [...pool.values()], find = (f) => ids.find(f), HORSE = '14740', DRAGON = '14335', PSY = find((c) => c.name === '基本【超】能量').id;
const inst = (cardId, o = {}) => ({ iid: 'i' + Math.random().toString(36).slice(2), cardId, damage: 0, energyAttached: [], ...o });
function board(M, me = {}, op = {}) {
  const deck = [{ cardId: HORSE, count: 4 }, { cardId: PSY, count: 56 }], g = M.createGame({ name: 'A', entries: deck }, { name: 'B', entries: deck }, pool, { firstPlayerOverride: 0 });
  const side = (p, a) => ({ ...p, active: a, bench: [inst(HORSE)], prizes: p.deck.slice(0, 6), deck: p.deck.slice(6) });
  return { ...g, phase: 'playing', turnPhase: 'main', turn: 5, activePlayerIndex: 0, isFirstTurn: false, setupDone: [true, true], pendingSelection: null, pendingMulliganDraw: [0, 0], players: [side(g.players[0], inst(HORSE, { energyAttached: [inst(PSY)], ...me })), side(g.players[1], inst(DRAGON, op))] };
}
const flip = (v, f) => { const r = Math.random; Math.random = () => v; try { return f(); } finally { Math.random = r; } };
const ATK = { type: 'ATTACK', attackIndex: 0 };
const item = (cards) => ({ key: 'k', name: 'k', cards, rev: 1, sig: 'x', w: 384, h: 384, anchor: [192, 360], facing: 'right', note: '', errors: [], actions: [{ name: 'attack', url: 'a', frames: 15, cols: 5, rows: 3, fps: 12, hit: 10 }] });
async function used(play) {
  const M = await engine(play), ok = new Map([['靈幽馬', item(['靈幽馬'])]]), plan = (g, a = ATK, m = ok) => { const nx = M.applyAction(g, a, pool); return [M.planMoveFx(g, nx, a, pool, m, '陰森射擊'), nx]; };
  const [p, nx] = plan(board(M)); assert.ok(nx.players[1].active.damage > 0, '測資：真的有打到'); assert.ok(p, '一般出招要播'); assert.deepEqual([p.seat, p.hit, p.faint, p.defender.cardId, p.defender.item, p.attacker.item.cards[0]], [0, true, false, DRAGON, null, '靈幽馬']);
  assert.ok(plan(board(M, {}, { damage: 120 }))[0].faint, '打到昏厥');
  assert.equal(plan(board(M), ATK, new Map())[0], null, '沒有通過的素材不播'); assert.equal(plan(board(M), ATK, new Map([['萊希拉姆', item(['萊希拉姆'])]]))[0], null, '只有對手有素材也不播');
  const conf = () => board(M, { status: 'confused' }), tails = flip(0.99, () => plan(conf())), heads = flip(0.01, () => plan(conf()));
  assert.equal(tails[1].players[0].active.damage, 30, '測資：混亂反面自傷'); assert.equal(tails[0], null, '混亂反面沒有使出招式'); assert.ok(heads[0], '混亂正面照播');
  const ko = flip(0.99, () => plan(board(M, { status: 'confused', damage: 100 }))); assert.equal(ko[1].players[0].active, null, '測資：混亂自傷昏厥'); assert.equal(ko[0], null, '混亂自傷昏厥不是出招');
  const up = board(M, { status: 'confused', damage: 100 }); up.players[1].prizes = up.players[1].prizes.map((c, i) => (i ? c : { ...c, faceUp: true })); const uk = flip(0.99, () => plan(up)); assert.ok(uk[1].pendingSelection, '測資：翻開的獎賞要選'); assert.equal(uk[0], null, '自傷昏厥後開了選獎賞視窗也不是出招');
  assert.equal(flip(0.99, () => plan(board(M, { attackFailureFlipCountThisTurn: 1 })))[0], null, '招式失敗不播');
  const gate = flip(0.01, () => plan(conf(), { ...ATK, _gateOnly: true })); assert.ok(gate[1].attackGatePassed, '測資：停在選擇前'); assert.equal(gate[0], null, '還沒使出'); assert.ok(plan(gate[1])[0], '第二步才播');
  assert.equal(plan(board(M, { status: 'asleep' }))[0], null, '睡眠中不能出招');
  assert.equal(plan(board(M, { energyAttached: [] }))[0], null, '能量不夠、沒出招'); assert.equal(plan(board(M), { type: 'END_TURN' })[0], null);
  const g = board(M), gone = { ...g, log: [...g.log], players: [{ ...g.players[0], active: null }, g.players[1]] }; assert.ok(M.moveWasUsed(g, gone, ATK), '招式讓自己離場也算使出');
  assert.ok(M.moveWasUsed(g, { ...g, log: [...g.log], pendingSelection: { type: 'x' } }, ATK), '停在招式的選擇視窗也算');
  assert.ok(!M.moveWasUsed(g, { ...g, log: [...g.log], pendingSelection: { type: 'x' }, attackGatePassed: { turn: g.turn, idx: 0, attackIndex: 0 } }, ATK), '只通過出招前擲幣、還在選 ⇒ 還沒使出');
}
async function timing(play) {
  const M = await engine(play), a = { frames: 15, fps: 12, hit: 10 }, h = { frames: 6, fps: 12 }, r = M.moveFxTiming(a, h); assert.deepEqual([r.attackMs, r.hitMs, r.hurtMs, r.totalMs].map(Math.round), [1875, 1125, 750, 1875]);
  for (const f of [1, 15, 60]) for (const s of [1, 12, 60]) for (const hit of [null, 1, f]) for (const u of [null, h, { frames: 60, fps: 1 }]) { const t = M.moveFxTiming({ frames: f, fps: s, hit }, u); assert.ok(t.totalMs <= 3000.01 && t.hitMs < t.totalMs && t.attackMs > 0, JSON.stringify([f, s, hit, t])); }
  assert.deepEqual([0, 1249, 9999].map((x) => M.frameAt(x, 1250, 15)), [0, 14, 14]);
  const raw = { v: 1, items: { k: { name: 'k', cards: ['靈幽馬'], rev: 1, sig: 'abcdef012345', cell: [64, 48], anchor: [32, 46], facing: 'right', actions: { attack: { file: 'attack.webp', frames: 15, cols: 5, fps: 12 }, hurt: { file: 'hurt.webp', frames: 6, cols: 3, fps: 12 } } }, bad: { name: 'b', cards: ['萊希拉姆'], rev: 1 } } };
  let hits = 0; const get = async (u) => { hits++; assert.match(u, /ptcg-tw-sim-fx\/approved\.json$/, '只讀通過清單'); return { ok: true, json: async () => raw }; };
  const fail = await (await engine(play)).loadApprovedFx(async () => { throw new Error('斷線'); }); assert.equal(fail.size, 0);
  const m = await M.loadApprovedFx(get); await M.loadApprovedFx(get); assert.deepEqual([...m.keys()], ['靈幽馬'], '資料有誤的不播'); assert.equal(hits, 1, '只抓一次');
  const M2 = await engine(play); let k = 0; assert.equal((await M2.loadApprovedFx(async () => { k++; return { ok: false }; })).size, 0); assert.equal((await M2.loadApprovedFx(get)).size, 1, '上次讀不到，下一局要再試');
  const M3 = await engine(play), it = [...m.values()][0], imgs = [], keep = Object.getOwnPropertyDescriptor(globalThis, 'navigator'), nav = (v) => Object.defineProperty(globalThis, 'navigator', { value: v, configurable: true });
  globalThis.Image = class { constructor() { imgs.push(this); } decode() { return Promise.reject(new Error('x')); } }; try {
    nav({ connection: { saveData: true } }); M3.preloadFx(it); assert.equal(imgs.length, 0, '省流量不下載'); nav({}); for (let i = 0; i < 6; i++) { const c = imgs.length; M3.preloadFx(it); for (const x of imgs.slice(c)) x.onerror(); } assert.equal(imgs.length, 4, '兩張壞圖各試 2 次');
    const M4 = await engine(play); imgs.length = 0; M4.preloadFx(it); M4.preloadFx(it); assert.equal(imgs.length, 2); Object.assign(imgs[0], { naturalWidth: 320, naturalHeight: 144 }); imgs[0].onload(); assert.equal(M4.fxSheet(it, 'attack'), null, '還沒解碼'); await new Promise((r) => setTimeout(r, 5)); assert.ok(M4.fxSheet(it, 'attack'), '解碼失敗仍可播'); Object.assign(imgs[1], { naturalWidth: 10, naturalHeight: 10 }); imgs[1].onload(); await new Promise((r) => setTimeout(r, 5)); assert.equal(M4.fxSheet(it, 'hurt'), null, '尺寸不對不能用');
  } finally { delete globalThis.Image; if (keep) Object.defineProperty(globalThis, 'navigator', keep); }
}
/** 對戰頁真的那幾支函式，用替身實跑 */
const blockOf = (pg) => { const i = pg.indexOf('  const moveFxCovered = '), j = pg.indexOf('  // <<< v6786-move-fx', i); assert.ok(i > 0 && j > i); return pg.slice(i, j); };
async function dispatchRun(pg) {
  const done = (p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new assert.AssertionError({ message: '沒有結束' })), 2500))]);
  const js = transformSync(`function __x(E){ let { game, moveFxHere, moveFx, showSettingsModal, zoomCard, lightboxUrl, battleDialogPeek, pool, approvedFx, fxSheet, getEffectiveAttacks, planMoveFx, playSfxEvents, computeSfxEvents, myPlayerIndex, aiPlayerIndex, scheduleAI, parseCoinFlipAnimationEvents, coinFlipSource, coinLogHoldKeyFor, onDestroy, document } = E; let moveFxHold = false, turnBanner = 1, coinFlip = null, coinFlipQueue = [], cardRevealCur = null, cardRevealQueue = [], lastLogProcessed = 5; const enqueueCoinFlips = (b) => { E.coins.push(...b); if (b.length) { coinFlip = b[0]; setTimeout(() => { coinFlip = null; E.order.push('硬幣播完'); }, 200); } };\n${blockOf(pg)}\nreturn { moveFxPlanFor, playMoveFx, set: (g) => { game = g; }, reveal: (v) => { cardRevealCur = v; }, queue: (v) => { cardRevealQueue = v; }, get last() { return lastLogProcessed; }, get hold() { return moveFxHold; }, open: (k, v) => { if (k === 's') showSettingsModal = v; if (k === 'z') zoomCard = v; if (k === 'l') lightboxUrl = v; } }; }`, { loader: 'ts' }).code;
  const prev = { activePlayerIndex: 0, players: [{ active: {} }, {}], log: [] }, nx = { log: [] }; let fin, sched = 0, sheet = 1, dialog = null, gone; const snd = [], started = () => new Promise((r, no) => { const t0 = Date.now(), t = setInterval(() => { if (fin) { clearInterval(t); r(); } else if (Date.now() - t0 > 1500) { clearInterval(t); no(new assert.AssertionError({ message: '動畫沒有開始' })); } }, 5); });
  const E = { game: prev, coins: [], order: [], moveFxHere: true, moveFx: { run: (p, onhit) => new Promise((r) => { E.order.push('動畫'); fin = (h) => { fin = null; if (h) onhit(); r(h); }; }) }, battleDialogPeek: () => dialog, pool: new Map(), approvedFx: () => 1, fxSheet: () => sheet, getEffectiveAttacks: () => [{ atk: { name: 'X' } }], planMoveFx: (...a) => ({ move: a[5], attacker: {} }), playSfxEvents: (e) => snd.push(...e.map((x) => x.name)), computeSfxEvents: () => [{ name: 'attack-Fire' }, { name: 'ko' }], aiPlayerIndex: 1, scheduleAI: () => { sched++; }, parseCoinFlipAnimationEvents: (m) => (/擲/.test(m) ? [{ result: 'heads', label: m }] : []), coinFlipSource: () => '招式', coinLogHoldKeyFor: (_, e) => 'K' + e.timestamp, onDestroy: (f) => { gone = f; }, document: { hidden: false } };
  const X = new Function(js + '\nreturn __x;')()(E); assert.equal(X.moveFxPlanFor(prev, nx, ATK).move, 'X'); assert.equal(X.moveFxPlanFor(prev, nx, { type: 'END_TURN' }), null);
  for (const k of ['s', 'z', 'l']) { X.open(k, true); assert.equal(X.moveFxPlanFor(prev, nx, ATK), null, '開著視窗時不蓋上去 ' + k); X.open(k, null); } dialog = {}; assert.equal(X.moveFxPlanFor(prev, nx, ATK), null); dialog = null; sheet = null; assert.equal(X.moveFxPlanFor(prev, nx, ATK), null, '圖沒載好 ⇒ 同步結算'); sheet = 1; E.document.hidden = true; assert.equal(X.moveFxPlanFor(prev, nx, ATK), null); E.document.hidden = false;
  let r = X.playMoveFx({}, prev, nx, ATK); assert.ok(X.hold, '播放中不收動作'); await started(); fin(true); assert.deepEqual(await r, { ok: true, hit: true }); assert.deepEqual(snd, ['attack-Fire'], '打中時只播攻擊音'); assert.ok(!X.hold); assert.equal(sched, 0);
  E.order.length = 0; r = X.playMoveFx({}, prev, { log: [{ timestamp: 5, message: '舊的擲幣' }, { timestamp: 9, message: '擲硬幣 — 正面' }, { timestamp: 9, message: '造成傷害' }] }, ATK); await started(); assert.deepEqual(E.order, ['硬幣播完', '動畫'], '先擲硬幣、再播招式，不先爆結果'); assert.deepEqual(E.coins.map((c) => c.hold), ['K9'], '只播這一手的，而且沒播完前對戰紀錄照樣延後'); assert.equal(X.last, 9, '結算後不再播一次'); fin(true); await r;
  E.order.length = 0; X.queue([1]); setTimeout(() => { X.queue([]); X.reveal({}); }, 80); setTimeout(() => { E.order.push('展示完'); X.reveal(null); }, 200); r = X.playMoveFx({}, prev, nx, ATK); await started(); assert.deepEqual(E.order, ['展示完', '動畫'], '前一張牌的展示要先播完'); fin(true); await r;
  E.order.length = 0; X.reveal({}); setTimeout(() => X.open('z', true), 60); setTimeout(() => X.reveal(null), 120); r = await done(X.playMoveFx({}, prev, nx, ATK)); assert.deepEqual([r, E.order.length], [{ ok: true, hit: false }, 0], '等待中打開卡片放大 ⇒ 不播、直接結算'); X.open('z', null);
  X.reveal({}); setTimeout(() => X.set({ other: 2 }), 60); let t0 = Date.now(); r = await done(X.playMoveFx({}, prev, nx, ATK)); assert.ok(r.ok === false && Date.now() - t0 < 400, '等待中換局要馬上放開'); assert.equal(sched, 1); X.set(prev); X.reveal(null);
  r = X.playMoveFx({}, prev, nx, ATK); await started(); X.set({ other: 1 }); fin(false); assert.equal((await r).ok, false, '盤面換掉 ⇒ 作廢'); assert.equal(sched, 2, 'AI 補排一次'); X.set(prev); gone(); r = await done(X.playMoveFx({}, prev, nx, ATK)); assert.equal(r.ok, false, '離開頁面後不再結算、出聲'); assert.equal(sched, 2);
}
function wire(pg) {
  const d = pg.slice(pg.indexOf('  async function dispatch(\n'), pg.indexOf('  // ── 招式宣告：')); assert.match(d, /if \(moveFxHold\) return;/);
  assert.equal((d.slice(0, d.indexOf('game = newState;')).match(/\bawait\b/g) ?? []).length, 2, '結算前只准兩個 await：錦標賽、招式動畫'); assert.match(d, /if \(_fxPlan\) \{ const r = await playMoveFx\(/, '沒有動畫要同步結算'); assert.match(d, /if \(!r\.ok\) return;/); assert.match(pg, /function initiateAttack\([^]{0,260}if \(moveFxHold\) return;/);
  assert.match(pg, /const moveFxHere = \$derived\(moveFxOn && mode === 'local' && aiPlayerIndex !== null && !isTReplay && !!game\);/, '只有 AI 對戰'); assert.match(pg, /function tickAI\(\) \{\n    if \(moveFxHold\) return;/);
  assert.match(pg, /\$effect\(\(\) => \{ void game; if \(moveFxHold\) moveFx\?\.finish\(\); \}\);/); assert.match(pg, /\{#if mode === 'local' && aiPlayerIndex !== null\}<MoveFxSetting /);
}
/** 一次開局發 14 張：動畫編號不可以撞（keyed each 撞號會讓整個對戰畫面壞掉） */
function animIds(pg) {
  const xs = [...pg.matchAll(/const (?:id|popId) = ([^;]+);/g)].map((m) => m[1]).filter((x) => /Math\.random|animIdSeq/.test(x)); assert.ok(xs.length >= 3, '掃到 ' + xs.length);
  for (const x of xs) { const f = new Function('Date', `let animIdSeq = 0; return (i) => (${x});`)({ now: () => 1798803228186 }), N = 2000; let dup = 0; for (let t = 0; t < N; t++) { const s = new Set(); for (let i = 0; i < 14; i++) s.add(f(i)); if (s.size < 14) dup++; } assert.equal(dup, 0, `${x}：${N} 局有 ${dup} 局撞號`); }
}
await T('A 真引擎：使出招式才播', () => used(PLAY)); await T('B 時間上限、通過清單', () => timing(PLAY)); await T('D1 播放中不收動作、換局作廢、音效', () => dispatchRun(PG)); await T('D2 接線', () => wire(PG)); await T('D3 動畫編號不撞', () => animIds(PG));

// ── C 真瀏覽器 ──
const br = await pwLaunch('v6786 招式動畫'); let stage = async () => {};
if (br) {
  const { compile } = await import('svelte/compiler');
  stage = async (comp) => {
    const code = (await build({ stdin: { contents: "import { mount } from 'svelte'; import P from 'virtual:c'; import * as F from '$lib/battle-fx/play'; window.F = F; window.C = mount(P, { target: document.body, props: { mySeat: 0, imageOf: () => '' } });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'silent', conditions: ['browser'], alias: { $lib: join(ROOT, 'src/lib') },
      plugins: [lib, { name: 'c', setup(b) { b.onResolve({ filter: /^virtual:c$/ }, () => ({ path: join(ROOT, 'src/lib/battle-fx/V.svelte'), namespace: 'c' })); b.onLoad({ filter: /.*/, namespace: 'c' }, () => ({ contents: compile(comp, { generate: 'client', filename: 'MoveFx.svelte', css: 'injected' }).js.code, loader: 'js', resolveDir: join(ROOT, 'src/lib/battle-fx') })); } }] })).outputFiles[0].text;
    const pg = await br.newPage({ viewport: { width: 390, height: 800 } }), errs = []; pg.on('pageerror', (e) => errs.push(String(e)));
    try {
      await pg.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8><body></body>' })); await pg.goto('http://localhost/'); await pg.addScriptTag({ content: code });
      const run = (o) => pg.evaluate(async (o) => {
        const png = (w, h) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); for (let i = 0; i < 30; i++) { x.fillStyle = `rgb(${i * 8},0,0)`; x.fillRect((i % 5) * 64, Math.floor(i / 5) * 48, 64, 48); } return k.toDataURL(); };
        const mk = (key, w) => ({ key, name: key, cards: [], rev: 1, sig: key, w: 64, h: 48, anchor: [32, 46], facing: 'right', note: '', errors: [], actions: [{ name: 'attack', url: png(w, 144) + '#' + key + w, frames: 15, cols: 5, rows: 3, fps: 30, hit: 10 }] });
        const it = mk(o.key ?? 'a', o.w ?? 320); if (!o.noload) { F.preloadFx(it); await new Promise((r) => setTimeout(r, 200)); }
        const t0 = performance.now(); let hitAt = null; const p = C.run({ seat: o.seat ?? 0, move: '陰森射擊', attacker: { cardId: '1', item: it }, defender: { cardId: '2', item: null }, hit: true, faint: false, kind: 'Fire', shot: false, slash: true, dmg: 80, big: false, cutin: false }, () => { hitAt = performance.now() - t0; });
        await new Promise((r) => setTimeout(r, 60)); const e = document.querySelector('.move-fx'), seen = !!e, rev = !!document.querySelector('.stage.rev'), px = [...(document.querySelector('canvas')?.getContext('2d').getImageData(30, 20, 1, 1).data ?? [])][3];
        if (o.key2) { await new Promise((r) => setTimeout(r, 290)); document.activeElement.click(); } if (o.early) e.click(); if (o.click) { await new Promise((r) => setTimeout(r, 290)); e.click(); } if (o.hide) { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); } if (o.noraf) { window.requestAnimationFrame = () => 0; }
        const r = await p; await new Promise((x) => setTimeout(x, 30)); delete document.hidden; return { r, ms: performance.now() - t0, hitAt, seen, rev, px, left: !!document.querySelector('.move-fx') };
      }, o);
      const a = await run({}); assert.deepEqual([a.r, a.seen, a.rev, a.px, a.left], [true, true, false, 255, false], '播完才回來'); assert.ok(a.hitAt >= 440 && a.hitAt < 650 && a.ms >= 1200 && a.ms < 2400, JSON.stringify(a));
      assert.equal((await run({ seat: 1 })).rev, true, '對手在右邊'); const s = await run({ click: 1 }); assert.ok(s.ms < 650 && !s.left, '點一下略過 ' + s.ms); assert.ok((await run({ early: 1 })).ms >= 1200, '連點的第二下不算略過');
      const h = await run({ hide: 1 }); assert.ok(h.ms < 250 && !h.left, '切走分頁立刻結算'); const u = await run({ key: 'n', noload: 1 }); assert.ok(!u.seen && u.r === false && u.ms < 150, '圖沒載好不播'); const w = await run({ key: 'w', w: 300 }); assert.ok(!w.seen, '尺寸不對不播');
      const k = await run({ key2: 1 }); assert.ok(k.ms < 650 && !k.left, 'Enter 也可以略過 ' + k.ms); const z = await run({ noraf: 1 }); assert.ok(z.ms < 4200 && !z.left, '畫面停住也會結算 ' + z.ms); assert.deepEqual(errs, []);
    } finally { await pg.close(); }
  };
  await T('C 播放元件：播完、略過、切走、沒圖、卡住都會結算', () => stage(COMP));
}
/** 對戰頁的那一段放進真的 Svelte 元件：$state 深層 proxy 下 game === prev 要可靠，換局要立刻停 */
async function proxy(pg) {
  const { compile } = await import('svelte/compiler');
  const fx = pg.match(/  \$effect\(\(\) => \{ void game; if \(moveFxHold\)[^\n]+/)?.[0] ?? ''; assert.ok(fx);
  const src = `<script lang="ts">\nimport { onDestroy } from 'svelte'; let game = $state<any>({ n: 1, activePlayerIndex: 0, players: [{ active: {} }, {}], log: [] }); let done: any = null, sched = 0; let moveFx: any = { run: () => new Promise((r) => { done = r; }), finish: () => { window.fin = (window.fin ?? 0) + 1; done?.(false); } };\nlet moveFxHold = false, turnBanner = null, coinFlip = null, coinFlipQueue = [], cardRevealCur = null, cardRevealQueue = [], lastLogProcessed = 0, moveFxHere = true, showSettingsModal = false, zoomCard = null, lightboxUrl = null, aiPlayerIndex = 1, myPlayerIndex = 0, pool = new Map(); const battleDialogPeek = () => null, approvedFx = () => 1, fxSheet = () => 1, getEffectiveAttacks = () => [], planMoveFx = () => null, playSfxEvents = () => {}, computeSfxEvents = () => [], scheduleAI = () => { sched++; }, parseCoinFlipAnimationEvents = () => [], coinFlipSource = () => '', coinLogHoldKeyFor = () => null, enqueueCoinFlips = () => {};\n${fx}\n${blockOf(pg)}\nwindow.go = async (swap) => { const prev = game; const p = playMoveFx({} as any, prev, { n: 2, log: [] } as any, {} as any); await new Promise((r) => setTimeout(r, 30)); if (swap) game = { n: 9, log: [] }; else done(true); const r = await p; if (r.ok) game = { n: 2, activePlayerIndex: 0, players: [{ active: {} }, {}], log: [] }; await new Promise((r) => setTimeout(r, 30)); return { ok: r.ok, n: game.n, fin: window.fin ?? 0, sched }; };\n</script>`;
  const code = (await build({ stdin: { contents: "import { mount } from 'svelte'; import P from 'virtual:c'; mount(P, { target: document.body });", resolveDir: ROOT, loader: 'js' }, bundle: true, write: false, format: 'iife', logLevel: 'silent', conditions: ['browser'], plugins: [{ name: 'c', setup(b) { b.onResolve({ filter: /^virtual:c$/ }, () => ({ path: 'c.svelte', namespace: 'c' })); b.onLoad({ filter: /.*/, namespace: 'c' }, () => ({ contents: compile(src, { generate: 'client', filename: 'c.svelte' }).js.code, loader: 'js', resolveDir: ROOT })); } }] })).outputFiles[0].text;
  const p = await br.newPage(); try { await p.addScriptTag({ content: code }); assert.deepEqual(await p.evaluate(() => window.go(false)), { ok: true, n: 2, fin: 0, sched: 0 }, '正常播完要結算'); assert.deepEqual(await p.evaluate(() => Promise.race([window.go(true), new Promise((r) => setTimeout(() => r('卡住'), 3000))])), { ok: false, n: 9, fin: 1, sched: 1 }, '換局 ⇒ 立刻停、不蓋掉新盤面'); } finally { await p.close(); }
}
if (br) await T('C2 真的 Svelte 元件裡：正常結算、換局就停', () => proxy(PG));
const MUT = [[PLAY, 'return next.players[i].active?.iid !== me.iid;', 'return true;', used], [PLAY, ' || liveAttackGate(next)', '', used], [PLAY, '陷入混亂，自身受到|', '', used], [PLAY, 'if (!att.item) return null;', '', used], [PLAY, 'hit = faint || later || (!!d', 'hit = (!d', used], [PLAY, 'total > MOVE_FX_MAX_MS', 'false', timing], [PLAY, 'if (!it.errors.length)', '', timing], [PLAY, 'if (!r.ok) approvedP = null;\n      else', 'if (r.ok)', timing], [PLAY, '|| (fails.get(a.url) ?? 0) >= 2', '', timing],
  [PG, 'const ok = game === prev && !moveFxGone;', 'const ok = !moveFxGone;', dispatchRun], [PG, 'const ok = game === prev && !moveFxGone;', 'const ok = game === prev;', dispatchRun], [PG, 'if (await moveFxCoins(prev, next)) hit', 'hit', dispatchRun], [PG, '|| !!cardRevealCur || cardRevealQueue.length > 0;', ';', dispatchRun], [PG, '|| cardRevealQueue.length > 0;', ';', dispatchRun], [PG, 'busy() && game === prev && Date.now()', 'busy() && Date.now()', dispatchRun], [PG, ' && !moveFxCovered();', ';', dispatchRun], [PG, 'hold: coinLogHoldKeyFor(next.log, e) });', 'hold: null });', dispatchRun], [PG, '    lastLogProcessed = Math.max(lastLogProcessed, ...next.log', '    Math.max(lastLogProcessed, ...next.log', dispatchRun], [PG, "moveFxHold = true; turnBanner = null;", '', dispatchRun], [PG, ".filter((e) => e.name.startsWith('attack'))", '', dispatchRun], [PG, '    if (_fxPlan) { const r', '    { const r', wire], [PG, "const id = ++animIdSeq;\n          const anim: DrawAnim", "const id = Date.now() + Math.random() + i * 0.001;\n          const anim: DrawAnim", animIds],
  ...(br ? [[PG, 'if (moveFxHold) moveFx?.finish();', '', async (x) => { const i = x.indexOf('$effect(() => { void game; '); await proxy(x.slice(0, i) + '$effect(() => { void game; if (moveFxHold) void 0; /* */ });' + x.slice(x.indexOf('\n', i))); }], [COMP, ' {@attach (el) => el.focus({ preventScroll: true })}', '', stage], [COMP, 'if (ms >= total) done?.(); else ', '', stage], [COMP, 'performance.now() - shownAt >= 300', 'true', stage], [COMP, '<svelte:document onvisibilitychange={() => { if (document.hidden) done?.(); }} />', '', stage], [COMP, 'deadline = setTimeout(() => done?.(), total + 1500);', '', async (c) => { await Promise.race([stage(c), new Promise((_, r) => setTimeout(() => r(new assert.AssertionError({ message: '卡住' })), 9000))]); }]] : [])];
await T(`M ${MUT.length} 個突變都會紅`, async () => { for (const [s, a, b, f] of MUT) { assert.equal(s.split(a).length, 2, '錨點：' + a); let red = false; try { await f(s.replace(a, () => b)); } catch (e) { if (!(e instanceof assert.AssertionError)) throw e; red = true; } assert.ok(red, '存活：' + a); } });
if (!hasBaseCommit(ROOT, BASE)) shallowSkip('v6786 H 上一版', '沒有 v6.785 的歷史');
else await T('H 上一版的動畫編號會撞 ⇒ D3 是紅的', () => assert.throws(() => animIds(readBaseBlob(ROOT, BASE, 'src/routes/game/+page.svelte').out.replace(/\r\n/g, '\n')), assert.AssertionError));
if (br) await br.close();
console.log(`[v6786] ${pass} 通過、${bad} 失敗`); process.exit(bad ? 1 : 0);
