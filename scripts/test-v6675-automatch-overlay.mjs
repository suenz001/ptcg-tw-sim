#!/usr/bin/env node
// v6.675 守衛：自動配對「⚡ 配對成功！正在進入對戰…」遮罩——離開一定清乾淨、顯示目前在等什麼、出錯時顯示錯誤
//
// 背景（站長 2026-11-29，玩家手機截圖）：配對成功後停在「正在進入對戰…」，玩家說無法配對、也按不了離開。
//   通盤檢查程式找不到會讓「離開」按不動的路徑；但舊版在「已經進了房」時按離開只離開房間：
//   本機配對狀態（hosting／join）沒清、也沒有通知伺服器取消，伺服器那邊還留著這場配對。
//   遮罩上也完全沒有狀態，截圖看不出卡在哪一步；休閒對戰又沒有錯誤回報 ⇒ 事後查不到原因。
//
// 【S】中央 cmOverlayStageText（src/lib/casual-match/overlay-stage.ts）逐狀態實跑
//   S1 還沒進房：建房中／等對手建房／進對手的房／其他（預設「正在進入對戰…」）
//   S2 已進房：等對手進房 → 套用牌組並準備 → 等對手準備 → 載入卡牌資料 → 正在開局；房間不是等待中 ⇒ 載入對戰畫面
// 【L】離開（共用 casual-match-harness：真的伺服器配對區塊＋真的頁面腳本區塊）
//   L1 已進房（伺服器 done：房主 hosting／客人 join）按離開 ⇒ 遮罩拿掉、本機配對狀態清空、離開房間、**伺服器取消這場**（再查詢回 idle）
//   L2 還沒進房按離開 ⇒ 同舊行為（取消配對、不呼叫離開房間）
//   L3 離開之後，之前還在途中的輪詢回來 ⇒ 遮罩不會被蓋回去
// 【P】頁面接線：遮罩顯示 {cmOverlayStage}＋秒數、等超過 CM_OVERLAY_LEAVE_HINT_MS 提示可離開、cmOverlayErr 顯示錯誤；
//   錯誤監聽與每秒計時只在遮罩開著時存在（effect 的清除函式移除監聽、清掉計時器）
// 【H】HEAD-FAIL：BASE（v6.674）上 S、L1、P 紅（缺席的東西回哨兵，不整支 throw）
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlankChecked } from './lib/strip-comments.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { makeClock, makeServer, pageBlockJs, makePlayer } from './lib/casual-match-harness.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '60a7967c';   // v6.674（main 上）
const PAGE = 'src/routes/game/+page.svelte', SAP = 'oracle-admin/server_admin_patch.js', MOD = 'src/lib/casual-match/overlay-stage.ts';
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 500) : '')); } };
const MISSING = '__MISSING__';

const _CP = join(ROOT, `.v6675-cp-${process.pid}.mjs`), _ST = join(ROOT, `.v6675-st-${process.pid}.mjs`);
process.on('exit', () => { for (const f of [_CP, _ST]) { try { unlinkSync(f); } catch { /* noop */ } } });
await build({ entryPoints: [join(ROOT, 'src/lib/decks/coin-pref.ts')], outfile: _CP, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
const { normalizeDeckCoinPref } = await import(pathToFileURL(_CP).href);

async function loadStage(src) {
  if (!src) return null;
  const tmp = join(ROOT, `.v6675-stsrc-${process.pid}-${Math.random().toString(36).slice(2)}.ts`);
  writeFileSync(tmp, src);
  try {
    const out = _ST.replace('.mjs', `-${Math.random().toString(36).slice(2)}.mjs`);
    await build({ entryPoints: [tmp], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'error' });
    const m = await import(pathToFileURL(out).href);
    try { unlinkSync(out); } catch { /* noop */ }
    return m;
  } finally { try { unlinkSync(tmp); } catch { /* noop */ } }
}

function checkS(m) {
  const f = m && typeof m.cmOverlayStageText === 'function' ? m.cmOverlayStageText : null;
  if (!f) return { S1: MISSING, S2: MISSING };
  const out = (o) => f({ cmState: null, inRoom: false, roomStatus: null, seats: null, mySeat: -1, poolReady: true, ...o });
  const seat = (x) => ({ uid: 'u', deckEntries: [1], ready: true, ...x });
  return {
    S1: [out({ cmState: 'host' }), out({ cmState: 'wait-host' }), out({ cmState: 'join' }), out({ cmState: 'hosting' }), out({ cmState: 'found' })].join('|'),
    S2: [
      out({ inRoom: true, roomStatus: 'lobby', mySeat: 0, seats: [seat({}), { uid: null }] }),
      out({ inRoom: true, roomStatus: 'lobby', mySeat: 1, seats: [seat({}), seat({ ready: false })] }),
      out({ inRoom: true, roomStatus: 'lobby', mySeat: 0, seats: [seat({}), seat({ deckEntries: null, ready: false })] }),
      out({ inRoom: true, roomStatus: 'lobby', mySeat: 0, seats: [seat({}), seat({})], poolReady: false }),
      out({ inRoom: true, roomStatus: 'lobby', mySeat: 0, seats: [seat({}), seat({})] }),
      out({ inRoom: true, roomStatus: 'playing', mySeat: 0, seats: [] }),
    ].join('|'),
    hint: m.CM_OVERLAY_LEAVE_HINT_MS,
  };
}

async function checkL(pageSrc, sapSrc) {
  const js = await pageBlockJs(pageSrc).catch(() => null);
  if (!js) return { L1: MISSING, L2: MISSING, L3: MISSING };
  const pollMs = (s) => (s === 'found' || s === 'host' || s === 'wait-host') ? 1000 : s === 'searching' ? 3000 : 0;
  const roomName = (a, b) => `⚡ 自動配對：${a} vs ${b}`;
  async function accepted() {
    const clock = makeClock();
    const server = makeServer(sapSrc, clock);
    const shared = { rooms: {}, seq: 0, pollMs, roomName, lastPref: 'random', normalizeDeckCoinPref };
    const A = await makePlayer(js, server, clock, { token: 'tA', email: 'a@x.com', name: '小明' }, shared);
    const B = await makePlayer(js, server, clock, { token: 'tB', email: 'b@x.com', name: '小華' }, shared);
    A.api.setDeck('d1'); B.api.setDeck('d1');
    await A.api.cmStart(); await clock.advance(1000); await B.api.cmStart(); await clock.advance(3100);
    await A.api.cmAnswer(true); await B.api.cmAnswer(true);
    return { clock, server, A, B };
  }
  const r = {};
  {
    const { clock, server, A, B } = await accepted();
    await clock.advance(5000);
    const pre = { a: A.peek().onlineStep, b: B.peek().onlineStep, av: A.peek().view?.state, bv: B.peek().view?.state, ao: !!A.peek().overlay, bo: !!B.peek().overlay };
    B.api.leaveOverlay(); await clock.advance(10);
    // 審查 P3-8：B 在 done 階段離開，不會把 A 送回佇列或發通知（A 還是 hosting、沒有提示）
    const aMid = (await server.call('poll', 'tA')).view;
    A.api.leaveOverlay(); await clock.advance(10);
    const sb = (await server.call('poll', 'tB')).view?.state, sa = (await server.call('poll', 'tA')).view?.state;
    r.L1 = { aMid: aMid ? aMid.state + '|' + (aMid.notice ?? '') : null, pre, bOverlay: B.peek().overlay, bView: B.peek().view, bLeft: B.st.calls.includes('leaveOnlineGame'), aView: A.peek().view, aLeft: A.st.calls.includes('leaveOnlineGame'), sa, sb };
  }
  {
    const { clock, B } = await accepted();
    const had = !!B.peek().overlay && B.peek().onlineStep !== 'room';
    B.api.leaveOverlay(); await clock.advance(10);
    r.L2 = { had, overlay: B.peek().overlay, view: B.peek().view, leftRoom: B.st.calls.includes('leaveOnlineGame') };
  }
  {
    // L3：還沒進房、輪詢在途中按離開 ⇒ 之後的輪詢不會把遮罩蓋回去
    const { clock, B } = await accepted();
    B.api.leaveOverlay();
    await clock.advance(5000); B.api.runEffects();
    r.L3 = { overlay: B.peek().overlay, view: B.peek().view, step: B.peek().onlineStep };
  }
  return r;
}

function checkP(pageRaw) {
  const page = stripCommentsBlankChecked(normEol(pageRaw), 'svelte');
  const ov = (() => { const a = page.indexOf('{#if cmRoomOverlay}'); return a >= 0 ? page.slice(a, page.indexOf('{/if}', page.indexOf('離開</button>', a)) + 5) : ''; })();
  const eff = (() => { const a = page.indexOf('let cmOverlayErr = $state'); return a >= 0 ? page.slice(a, page.indexOf('\n  });', page.indexOf('$effect(', a)) + 6) : ''; })();
  return {
    stage: /<p class="cm-left">\{cmOverlayStage\} <span class="cm-secs" aria-hidden="true">\{cmOverlaySecs\} 秒<\/span><\/p>/.test(ov),
    hint: /\{#if cmOverlaySecs \* 1000 >= CM_OVERLAY_LEAVE_HINT_MS && !\(onlineStep === 'room' && roomData\?\.status && roomData\.status !== 'lobby'\)\}<p class="cm-wait-hint">/.test(ov),
    noCollapse: (page.match(/<div class="cm-found" use:modalDrag=\{\{ collapsible: false \}\}>/g) || []).length === (page.includes('match-hub-live') ? 1 : 2) && !/<div class="cm-found" use:modalDrag>/.test(page),   // 審查 P2-1
    ariaSecs: /<span class="cm-secs" aria-hidden="true">/.test(ov),
    errFilter: /ResizeObserver loop\|\^Script error/.test(page),
    err: /\{#if cmOverlayErr\}<p class="cm-err">⚠ 發生錯誤：\{cmOverlayErr\}<\/p>\{\/if\}/.test(ov),
    derived: /const cmOverlayStage = \$derived\(cmRoomOverlay \? cmOverlayStageText\(\{/.test(page),
    listen: /window\.addEventListener\('error', onErr\);\s*window\.addEventListener\('unhandledrejection', onRej\);/.test(eff),
    cleanup: /return \(\) => \{ clearInterval\(t\); window\.removeEventListener\('error', onErr\); window\.removeEventListener\('unhandledrejection', onRej\); \};/.test(eff),
    onlyWhenOpen: /if \(!cmOverlayOpen \|\| typeof window === 'undefined'\) return;/.test(eff),
    noNet: !/tApi\(|fetch\(/.test(eff),
  };
}

const LABEL = {
  S1: '★★★ S1 還沒進房的階段文字（建房中／等對手建房／進對手的房／預設正在進入對戰）',
  S2: '★★★ S2 已進房的階段文字（等對手進房 → 準備 → 等對手準備 → 載入卡牌 → 開局；開打 ⇒ 載入對戰畫面）',
  L1: '★★★ L1 已進房按離開 ⇒ 遮罩拿掉、本機配對清空、離開房間、伺服器取消（再查回 idle）',
  L2: '★ L2 正對照：還沒進房按離開 ⇒ 取消配對、遮罩拿掉、不呼叫離開房間',
  L3: '★ L3 正對照：還沒進房按離開後，之後的輪詢不會把遮罩蓋回去',
  P: '★★★ P 遮罩顯示階段＋秒數、等太久提示（開打後不提示）、出錯顯示錯誤（濾掉無害訊息）；不可折疊；監聽與計時只在遮罩開著時存在、不打請求',
};
const judge = (r) => ({
  S1: r.S1 === '正在建立對戰房間…|等待對手建立房間…|正在進入對手的房間…|正在進入房間…|正在進入對戰…',
  S2: r.S2 === '等待對手進房…|正在套用牌組並準備…|等待對手準備…|正在載入卡牌資料…|雙方都準備好了，正在開局…|正在載入對戰畫面…' && r.hint === 20000,
  L1: !!r.L1 && r.L1 !== MISSING && r.L1.pre.a === 'room' && r.L1.pre.b === 'room' && r.L1.pre.bo && r.L1.pre.ao
    && r.L1.aMid === 'hosting|' && r.L1.bOverlay === null && r.L1.bView === null && r.L1.bLeft && r.L1.aView === null && r.L1.aLeft && r.L1.sa === 'idle' && r.L1.sb === 'idle',
  L2: !!r.L2 && r.L2 !== MISSING && r.L2.had && r.L2.overlay === null && r.L2.view === null && r.L2.leftRoom === false,
  L3: !!r.L3 && r.L3 !== MISSING && r.L3.overlay === null && r.L3.view === null && r.L3.step !== 'room',
  P: !!r.P && Object.values(r.P).every((v) => v === true),
});
const POSITIVE = ['L2', 'L3'];

async function runAll(pageSrc, sapSrc, modSrc) {
  const m = await loadStage(modSrc).catch(() => null);
  return { ...checkS(m), ...(await checkL(normEol(pageSrc), sapSrc)), P: checkP(pageSrc) };
}

const pageSrc = readFileSync(join(ROOT, PAGE), 'utf8'), sapSrc = normEol(readFileSync(join(ROOT, SAP), 'utf8'));
const H = await runAll(pageSrc, sapSrc, readFileSync(join(ROOT, MOD), 'utf8')), J = judge(H);
console.log('【S／L／P】');
for (const k of Object.keys(LABEL)) ok(LABEL[k], J[k], JSON.stringify(H[k === 'S2' ? 'S2' : k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('D1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6675-automatch-overlay\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const bp = readBaseBlob(ROOT, BASE_SHA, PAGE).out, bs = normEol(readBaseBlob(ROOT, BASE_SHA, SAP).out), bm = readBaseBlob(ROOT, BASE_SHA, MOD);
  const B = await runAll(bp, bs, bm.ok ? bm.out : null), BJ = judge(B), reds = [];
  for (const k of Object.keys(LABEL)) {
    if (POSITIVE.includes(k)) ok(`★[H 正對照] v6.674：${k} 綠`, BJ[k] === true, JSON.stringify(B[k]));
    else { ok(`★★★[H] v6.674：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
  }
  console.log('  （BASE 紅：' + reds.join(' ') + '）');
} else shallowSkip('v6675 H', '需要 v6.674 commit');

console.log(`\n=== v6.675 自動配對遮罩：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
