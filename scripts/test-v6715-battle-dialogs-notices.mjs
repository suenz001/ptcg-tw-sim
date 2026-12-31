#!/usr/bin/env node
/**
 * v6.715 守衛：對戰頁原生 alert／confirm 全部換成頁內視窗＋對戰中提示條收進浮動提醒堆疊
 *
 * 站長 2026-12-11 裁定（「對戰視窗風格盤點」第 4 項：「原生灰框要全部換掉」；建議第 3 步：提示條收進堆疊）。
 *
 * A) 靜態：對戰頁（含手機直式元件）沒有任何原生 alert／confirm／prompt；頁內視窗放在最外層、離開時清掉；
 *    每個「await uiConfirm 之後還要動作」的處理函式，await 之後都重新檢查前提（視窗不會凍結頁面 ⇒ 狀態可能已變）
 * B) 行為：battle-dialog.ts 的佇列（真模組，esbuild 打包）——確定／取消／Esc、先進先出、錯的 id 不誤答、清除當取消
 * C) 提示條：六則對戰中提示只出現在浮動提醒堆疊裡（且仍在版面分支之外）；Playwright 量測它們不再 fixed、落在堆疊框內
 * D) HEAD-FAIL：同一批判準餵 v6.714，指定條目必須紅
 *
 * Run: node scripts/test-v6715-battle-dialogs-notices.mjs
 */
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { extractCss } from './lib/zoom-modal-fixture.mjs';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { stripCommentsBlankChecked } from './lib/strip-comments.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠ 必須是留在 main 上的那一顆（IRON_RULES Rule 45）：v6.714
const BASE_SHA = '27ee20efb00c4716d3da250fc6f40ade32e84a7a';
const G = 'src/routes/game/+page.svelte', M = 'src/routes/game/MobilePortraitBattle.svelte';
const norm = (s) => s.replace(/\r\n/g, '\n');
// Rule 40：新增投降身分與房號重驗，仍須在確認後重新核對對局和操作權。
import { revertV6782IfPresent } from './lib/revert-v6782-replay-choice.mjs';
const cur = { G: revertV6782IfPresent(G, readFileSync(join(ROOT, G), 'utf8')), M: norm(readFileSync(join(ROOT, M), 'utf8')) };

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };

function scriptOf(svelte) { const a = svelte.indexOf('<script'); const b = svelte.indexOf('</script>', a); return svelte.slice(a, b); }
function markupOf(svelte) { const b = svelte.indexOf('</script>'); const st = svelte.lastIndexOf('<style>'); return svelte.slice(b, st); }
function stripTs(code) { try { return stripCommentsBlankChecked(code, 'ts'); } catch { return code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1'); } }
function fnBody(src, sig) { const i = src.indexOf(sig); if (i < 0) return ''; const j = src.indexOf('{', i + sig.length - 1); let d = 0, k = j; for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) break; } } return src.slice(j, k + 1); }

// ═══ A／C 靜態判準（同一份函式同時跑現行與 BASE） ═══
const NATIVE = /(^|[^a-zA-Z_.$])(window\.)?(alert|confirm|prompt)\s*\(/g;
const NOTICE_CLASSES = ['opp-inactive-banner', 'restart-waiting-strip', 'restart-rejected-toast', 'gate-pending-strip'];
function staticChecks(s) {
  const out = [];
  const gs = stripTs(scriptOf(s.G)), ms = stripTs(scriptOf(s.M));
  const gm = markupOf(s.G).replace(/<!--[\s\S]*?-->/g, ''), mm = markupOf(s.M).replace(/<!--[\s\S]*?-->/g, '');
  const hits = [...(gs + '\n' + gm).matchAll(NATIVE)].length + [...(ms + '\n' + mm).matchAll(NATIVE)].length;
  out.push(['[A1] 對戰頁與手機直式元件沒有任何原生 alert／confirm／prompt（剝掉註解後）', hits === 0, `剩 ${hits} 處`]);
  const nConfirm = (gs.match(/await uiConfirm\(/g) || []).length, nAlert = (gs.match(/uiAlert\(/g) || []).length;
  out.push(['[A2] 換成頁內視窗：await uiConfirm ≥ 12 處、uiAlert ≥ 20 處（33 處原生視窗的去向）', nConfirm >= 12 && nAlert >= 20, `confirm ${nConfirm}、alert ${nAlert}`]);
  const mount = gm.indexOf('<BattleDialog />'), root = gm.indexOf('<div class="battle-root"');
  out.push(['[A3] 頁內視窗只放一份，而且在牌桌（battle-root）外面 ⇒ 大廳也看得到', (gm.match(/<BattleDialog \/>/g) || []).length === 1 && mount >= 0 && root > mount]);
  out.push(['[A4] 離開對戰頁時清掉還沒回答的視窗（onDestroy 呼叫 clearBattleDialogs）', /onDestroy\(\(\) => clearBattleDialogs\(\)\)/.test(gs)]);
  // A5：await 之後重新檢查前提（每個函式在 await uiConfirm 之後、真正動作之前，要有一行重新檢查）
  const RET = String.raw`(?:return;|\{ notifyStaleConfirm\(\); return; \})`;
  const R = (head, cond) => new RegExp(head + String.raw`[\s\S]*?\n\s*` + cond + RET);
  const RECHECK = {
    'async function handleProposeRestartButton(': [R("await uiConfirm\\('向對手提議重新開局", String.raw`if \(!game \|\| mode !== 'online' \|\| roomCode !== rc \|\| !canProposeRestart\) `), R("await uiConfirm\\('確定要重新開局嗎", String.raw`if \(!game \|\| game\.id !== gid \|\| mode === 'online'\) `)],
    'async function handleConcedeRestartButton(': [R("await uiConfirm\\('確定要認輸並提議重新開局", String.raw`if \(!game \|\| roomCode !== rc \|\| !concedeRestartAvailable \|\| !canProposeRestart\) `), /await uiConfirm\('確定要認輸並重新開局嗎[\s\S]*?\n\s*if \(!game \|\| game\.id !== gid[^\n]*\n\s*const conceded = buildConcededGame\(/],
    'async function handleProposeReturnRoomButton(': [R("await uiConfirm\\('向對手提議返回房間", String.raw`if \(!game \|\| mode !== 'online' \|\| roomCode !== rc \|\| !canProposeReturnRoom\) `), R("await uiConfirm\\('確定要返回對戰模式", String.raw`if \(!game \|\| game\.id !== gid \|\| mode === 'online'\) `)],
    'async function dismissZombieRoom(': [/await uiConfirm\('確定要解散此房間[\s\S]*?\n(?:\s*\/\/[^\n]*\n)*\s*if \(!roomCode \|\| !roomData \|\| roomCode !== rc \|\| !oppStale\) \{ notifyStaleConfirm\(\); return; \}/],
    'async function surrenderLeave(': [/await uiConfirm\((?:rkGame \? '[^']*' : )?'中離是不好的行為[\s\S]*?\n\s*if \(!game \|\| game\.id !== gid\) return;\n\s*if \(!canAct\)/],
    'async function handleSignOut(': [/await uiConfirm\('確定登出[\s\S]*?\n\s*if \(\$googleAuthBusy\) return;/],
    'async function tournamentReset(': [/const room = tActiveRoom;\n\s*if \(!\(await uiConfirm\('重置測試房[\s\S]*?\n\s*if \(tActiveRoom !== room\) \{ notifyStaleConfirm\(\); return; \}[\s\S]*?tApi\('\/reset', \{ room, /],
  };
  // ⭐v6.774 好友觀戰與邀請：確認之後重新檢查帳號與所在位置（比賽可進場、配對成功、已在房間）
  if (gs.includes('async function friendEnter(')) {
    RECHECK['async function friendSeat('] = [/await uiConfirm\('對戰位已滿[\s\S]*?\n\s*const moved = friendStill\(uid0\);[^\n]*\n\s*if \(moved\) \{ (?:seatAgain = true; )?void uiAlert\(moved\); return null; \}/];   // ⭐v6.775 帳號＋進場判準收斂成 friendStill
    if (!/const friendStill = \(uid: string \| undefined\) => \(firebaseUser\?\.uid !== uid \? '[^']+' : friendWhere\(\)\);/.test(gs)) throw new Error('friendStill 沒有同時核對帳號與進場判準');
    RECHECK['async function acceptFriendCommit('] = [/await uiConfirm\('對戰位已滿[\s\S]*?\n\s*const moved = friendStill\(c\.uid\);[^\n]*\n\s*if \(moved\) \{ void uiAlert\(moved\); return; \}/];
    RECHECK['async function friendFromPush('] = [/await uiConfirm\('要結束目前這一局[\s\S]*?\n\s*await acceptFriendInvite\(id\);/];
  }
  // 不必重新檢查的（理由寫清楚）：送出的對象在 await 之前就固定成參數，而且伺服器會再驗一次狀態
  const EXEMPT = {
    'async function tournUnregister(': 'eventId 是參數（確認的就是那一場），伺服器另外檢查報名狀態',
    'async function tCancelProposal(': 'eventId 是參數，伺服器另外檢查發起者／報名階段／門檻',
  };
  const bad = [];
  for (const [sig, res] of Object.entries(RECHECK)) { const b = fnBody(gs, sig); if (!b) { bad.push(sig + '（找不到）'); continue; } res.forEach((re, i) => { if (!re.test(b)) bad.push(sig + ' #' + (i + 1)); }); }
  // 全檔列舉（審查 P3：原本是白名單制，新增的 await uiConfirm 不會被要求重新檢查）：每一處都要在 RECHECK 或 EXEMPT 裡
  const fnHeads = [...gs.matchAll(/\n  (async function [A-Za-z0-9_]+\()/g)].map((m) => ({ sig: m[1], at: m.index }));
  const owners = new Set();
  for (const m of gs.matchAll(/await uiConfirm\(/g)) { const h = fnHeads.filter((f) => f.at < m.index).pop(); owners.add(h ? h.sig : '（找不到所屬函式）'); }
  const unlisted = [...owners].filter((o) => !(o in RECHECK) && !(o in EXEMPT));
  if (owners.size < 9) bad.push('列舉只找到 ' + owners.size + ' 個函式（掃描器壞了？）');
  if (unlisted.length) bad.push('未登記：' + unlisted.join('、'));
  // 複審 P3：列舉的盲點 ⇒ uiConfirm 一律寫在 script 的 async function 裡、而且一定 await（不准寫在標記的箭頭函式、不准 .then）
  const allCalls = (gs.match(/\buiConfirm\(/g) || []).length, awaited = (gs.match(/await uiConfirm\(/g) || []).length;
  if (allCalls !== awaited) bad.push(`uiConfirm 呼叫 ${allCalls} 處、其中 await ${awaited} 處（有沒 await 的呼叫）`);
  if (/\buiConfirm\(/.test(gm)) bad.push('標記裡直接呼叫 uiConfirm（列舉掃不到它屬於哪個函式）');
  for (const m of gs.matchAll(/await uiConfirm\(/g)) { const before = gs.slice(0, m.index); const h = before.lastIndexOf('\n  async function '); const arrow = before.lastIndexOf('async ('); if (arrow > h) bad.push('箭頭函式裡的 await uiConfirm（第 ' + before.split('\n').length + ' 行）'); }
  out.push(['[A5] 視窗不會凍結頁面 ⇒ 每個 await uiConfirm 之後、真正動作之前都重新檢查（換房／換局／局已結束／對方先提議／對手回來 ⇒ 不做並告知）；全檔每一處都要登記', bad.length === 0, bad.join('｜')]);
  // A6：本機認輸重開用「按下確定當下」的盤面重算（不是 await 之前算好的）
  const cb = fnBody(gs, 'async function handleConcedeRestartButton(');
  const iConfirm = cb.indexOf("await uiConfirm('確定要認輸並重新開局嗎"), iBuild = cb.indexOf('const conceded = buildConcededGame(');
  out.push(['[A6] 本機認輸重開：認輸結果在 await 之後才算（視窗開著時 AI 照常行動）', iConfirm > 0 && iBuild > iConfirm]);
  // C1：提示條只出現在浮動提醒堆疊裡
  const stackA = gm.indexOf('<div class="battle-notice-stack"');
  const stackB = gm.lastIndexOf('{#if abilityRegBroken}');
  const inStack = stackA >= 0 && stackB > stackA ? gm.slice(stackA, stackB) : '';
  const outside = stackA >= 0 ? gm.slice(0, stackA) + gm.slice(stackB) : gm;
  const miss = NOTICE_CLASSES.filter((c) => !inStack.includes(`class="${c}"`));
  const stray = NOTICE_CLASSES.filter((c) => outside.includes(`class="${c}"`));
  out.push(['[C1] 六則對戰中提示（對手無回應、擲幣後未選、等待重開／返回、兩種拒絕）都在浮動提醒堆疊裡，堆疊外一則都沒有', miss.length === 0 && stray.length === 0 && (inStack.match(/class="restart-waiting-strip"/g) || []).length === 2 && (inStack.match(/class="restart-rejected-toast"/g) || []).length === 2, `缺 ${miss}，外面還有 ${stray}`]);
  // C2：堆疊仍在版面分支之外（手機直式與桌機共用一份）
  const iMobileBranch = gm.indexOf('{#if isPortraitMobile && game}');
  out.push(['[C2] 浮動提醒堆疊在手機直式版面分支之前（兩種版面共用一份，v6.107／v6.596 的教訓）', stackA >= 0 && iMobileBranch > stackB]);
  const css = s.G.slice(s.G.lastIndexOf('<style>'));
  out.push(['[C5] 搬進堆疊的按鈕維持 44px 觸控高度（v6.187／v6.596；審查 P3）', /\.battle-notice-stack > \.gate-pending-strip \.restart-cancel-btn\{[^}]*min-height:44px/.test(css) && /\.battle-notice-stack > \.opp-inactive-banner \.opp-inactive-btn\{[^}]*min-height:44px/.test(css)]);
  return out;
}

console.log('A／C) 靜態判準（現行）');
for (const [n, c, x] of staticChecks(cur)) ok(n, c, x);

// ═══ B. 佇列行為（真模組） ═══
console.log('\nB) battle-dialog.ts 佇列行為');
{
  const dir = mkdtempSync(join(tmpdir(), 'v6715-'));
  try {
    const out = join(dir, 'bd.mjs');
    await build({ entryPoints: [join(ROOT, 'src/lib/game/battle-dialog.ts')], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'error' });
    const B = await import(pathToFileURL(out).href);
    const tick = () => new Promise((r) => setTimeout(r, 0));
    const p1 = B.uiConfirm('一', { okText: '好' }); const p2 = B.uiAlert('二'); const p3 = B.uiConfirm('三');
    const h1 = B.battleDialogPeek();
    ok('[B1] 一次只顯示一則（先進先出）：先顯示第一則、排隊 3 則', h1?.message === '一' && h1.kind === 'confirm' && h1.okText === '好' && B.battleDialogQueueLength() === 3);
    B.settleBattleDialog(h1.id + 999, true);
    ok('[B2] id 對不上（重複點擊、已被清掉）⇒ 不會誤答下一則', B.battleDialogPeek()?.id === h1.id && B.battleDialogQueueLength() === 3);
    B.settleBattleDialog(h1.id, true);
    ok('[B3] confirm 按確定 ⇒ true，換顯示下一則', (await p1) === true && B.battleDialogPeek()?.message === '二');
    const h2 = B.battleDialogPeek(); B.settleBattleDialog(h2.id, false);
    await p2; ok('[B4] alert 任何關閉方式都 resolve（不會卡住呼叫端）', B.battleDialogPeek()?.message === '三');
    const h3 = B.battleDialogPeek(); B.settleBattleDialog(h3.id, false);
    ok('[B5] confirm 按取消／Esc ⇒ false；佇列清空後不顯示', (await p3) === false && B.battleDialogPeek() === null && B.battleDialogQueueLength() === 0);
    const q1 = B.uiConfirm('四'); const q2 = B.uiAlert('五'); let a5 = false; q2.then(() => { a5 = true; });
    B.clearBattleDialogs(); await tick();
    ok('[B6] 離開頁面清除 ⇒ 未回答的 confirm 一律 false、alert 也結束，畫面不留視窗', (await q1) === false && a5 && B.battleDialogPeek() === null);
    const q3 = B.uiConfirm('六'); const h6 = B.battleDialogPeek(); B.settleBattleDialog(h6.id, true); B.settleBattleDialog(h6.id, false);
    ok('[B7] 同一則按兩次只算第一次', (await q3) === true && B.battleDialogPeek() === null);
    const d1 = B.uiAlert('重複'); const d2 = B.uiAlert('重複');
    ok('[B8] 一模一樣的 alert 連續觸發只排一則（共用結果）', B.battleDialogQueueLength() === 1);
    B.settleBattleDialog(B.battleDialogPeek().id, true); await d1; await d2;
    const c1 = B.uiConfirm('投降？'); const c2 = B.uiConfirm('投降？');
    const r2 = await Promise.race([c2, new Promise((r) => setTimeout(() => r('pending'), 50))]);   // 共用答案的寫法會卡在 pending ⇒ 不可以讓整支掛住
    ok('[B9] 一模一樣的 confirm 重複請求 ⇒ 第二個直接當取消、只排一則（按一次確定不會讓兩個呼叫端都執行）', r2 === false && B.battleDialogQueueLength() === 1);
    B.settleBattleDialog(B.battleDialogPeek().id, true);
    ok('[B9b] 第一個呼叫端照常拿到答案', (await c1) === true && B.battleDialogPeek() === null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// ═══ D. HEAD-FAIL（靜態） ═══
const MUST_RED = ['[A1]', '[A2]', '[A3]', '[A4]', '[A5]', '[A6]', '[C1]'];
let base = null;
if (!/^[0-9a-f]{40}$/.test(BASE_SHA) || !hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6715 D：HEAD-FAIL', '需要 v6.714 commit');
else {
  const rg = readBaseBlob(ROOT, BASE_SHA, G), rm = readBaseBlob(ROOT, BASE_SHA, M);
  base = { G: rg.ok ? norm(rg.out) : '', M: rm.ok ? norm(rm.out) : '' };
  console.log('\nD1) HEAD-FAIL：同一批靜態判準餵 v6.714');
  const bs = staticChecks(base);
  for (const tag of MUST_RED) { const c = bs.find(([n]) => n.startsWith(tag)); ok(`[HEAD-FAIL] ${tag} 在 v6.714 不成立`, c && !c[1]); }
  const c2 = bs.find(([n]) => n.startsWith('[C2]'));
  ok('[正對照] [C2] 堆疊位置在 v6.714 就成立（本版沒有動它）', c2 && c2[1]);
}

// ═══ C3. Playwright：提示條在堆疊裡的實際外觀 ═══
async function measure(browser, svelte) {
  const css = extractCss(svelte);
  const items = `<div class="opp-inactive-banner"><span class="opp-inactive-text">⚠️ 對手長時間無回應</span><button class="opp-inactive-btn">宣告對手棄權獲勝</button></div>
<div class="gate-pending-strip"><span>🎲 已通過出招前的擲硬幣</span><button class="restart-cancel-btn gate-reopen-btn">打開選擇視窗</button></div>
<div class="restart-waiting-strip"><span>⏳ 等待對方同意重新開局... (24s)</span><button class="restart-cancel-btn">取消</button></div>
<div class="restart-rejected-toast" style="animation:none">❌ 對方拒絕了重新開局的提議</div>`;
  const r = {};
  for (const [k, vp] of [['desk', { width: 1280, height: 800 }], ['m390', { width: 390, height: 844 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>:root{--safe-top:0px;--safe-bottom:0px;--safe-left:0px;--safe-right:0px}body{margin:0}${css}</style></head><body><div class="battle-root"><div class="battle-notice-wrap"><div class="battle-notice-stack" id="st">${items}</div></div></div></body></html>`, { waitUntil: 'load' });
    r[k] = await pg.evaluate(() => {
      const st = document.getElementById('st').getBoundingClientRect();
      return [...document.querySelectorAll('#st > *')].map((el) => { const q = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { cls: el.className, pos: cs.position, inside: q.left >= st.left - 0.5 && q.right <= st.right + 0.5 && q.top >= st.top - 0.5 && q.bottom <= st.bottom + 0.5, radius: cs.borderTopLeftRadius, bg: cs.backgroundColor }; });
    });
    await ctx.close();
  }
  const all = [...r.desk, ...r.m390];
  return [
    ['★★★[C3] 四種提示在堆疊裡不再 position:fixed、全部落在堆疊框內（桌機與手機 390）', all.length === 8 && all.every((x) => x.pos === 'static' && x.inside), JSON.stringify(all.map((x) => [x.cls, x.pos, x.inside]))],
    ['★★[C4] 外觀比照堆疊其他提醒：6px 圓角；注意＝橘、一般＝藍、拒絕＝紅', r.desk.every((x) => x.radius === '6px') && r.desk[0].bg === 'rgb(90, 58, 18)' && r.desk[1].bg === 'rgb(90, 58, 18)' && r.desk[2].bg === 'rgb(22, 50, 74)' && r.desk[3].bg === 'rgb(90, 31, 31)', JSON.stringify(r.desk.map((x) => [x.radius, x.bg]))],
  ];
}
// ═══ E. BattleDialog 元件（審查 P3：之前沒有實際瀏覽器測試） ═══
async function dialogInBrowser(browser) {
  const { compile } = await import('svelte/compiler');
  const dir = mkdtempSync(join(tmpdir(), 'v6715e-'));
  try {
    const out = join(dir, 'bd.js');
    const sveltePlugin = { name: 'svelte', setup(b) { b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', css: 'injected' }).js.code, loader: 'js' })); } };
    const entry = `import { mount } from 'svelte'; import BD from ${JSON.stringify(join(ROOT, 'src/routes/game/BattleDialog.svelte'))}; import * as Q from ${JSON.stringify(join(ROOT, 'src/lib/game/battle-dialog.ts'))}; window.Q = Q; mount(BD, { target: document.body });`;
    await build({ stdin: { contents: entry, resolveDir: ROOT, loader: 'js' }, bundle: true, format: 'iife', platform: 'browser', outfile: out, logLevel: 'error',
      conditions: ['browser', 'svelte'], alias: { '$lib': join(ROOT, 'src/lib') }, plugins: [sveltePlugin] });
    const js = readFileSync(out, 'utf8');
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body><button id="bg">背景</button></body></html>`);
    await pg.addScriptTag({ content: js });
    const r = {};
    await pg.evaluate(() => { window.__r = []; window.Q.uiConfirm('確定要投降嗎？\n第二行', { okText: '投降', danger: true }).then((v) => window.__r.push(v)); });
    await pg.waitForSelector('dialog.bd[open]');
    r.focus = await pg.evaluate(() => document.activeElement?.textContent?.trim());
    r.order = await pg.evaluate(() => [...document.querySelectorAll('dialog.bd .actions button')].map((b) => b.textContent.trim()));
    r.box = await pg.evaluate(() => { const q = document.querySelector('dialog.bd').getBoundingClientRect(); return { l: Math.round(q.left), rt: Math.round(q.right), bg: getComputedStyle(document.querySelector('dialog.bd')).backgroundColor }; });
    r.msgPre = await pg.evaluate(() => getComputedStyle(document.querySelector('dialog.bd .msg')).whiteSpace);
    await pg.keyboard.press('Escape'); await pg.waitForTimeout(50);
    r.esc = await pg.evaluate(() => [window.__r.slice(), !!document.querySelector('dialog.bd')]);
    await pg.evaluate(() => { window.Q.uiConfirm('再一次').then((v) => window.__r.push(v)); });
    await pg.waitForSelector('dialog.bd[open]');
    await pg.click('dialog.bd .pri'); await pg.waitForTimeout(50);
    r.ok = await pg.evaluate(() => window.__r.slice());
    await ctx.close();
    return [
      ['★★[E1] 打開時預設焦點在「取消」（誤按 Enter 不會執行危險動作）、次要在左主要在右', r.focus === '取消' && JSON.stringify(r.order) === JSON.stringify(['取消', '投降']), JSON.stringify([r.focus, r.order])],
      ['★★[E2] 393 寬手機兩側各留 16px、沒有色票時用墨綠後備色、訊息保留換行', r.box.l >= 16 && r.box.rt <= 377 && r.box.bg === 'rgb(26, 42, 26)' && r.msgPre === 'pre-line', JSON.stringify([r.box, r.msgPre])],
      ['★★★[E3] 按 Esc ⇒ 回傳 false 並關閉；按「確定」⇒ 回傳 true', JSON.stringify(r.esc) === JSON.stringify([[false], false]) && JSON.stringify(r.ok) === JSON.stringify([false, true]), JSON.stringify([r.esc, r.ok])],
    ];
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const chromium = pwChromium('v6.715 提示條量測');
if (!chromium) console.log('  ⚠⚠ ENV-SKIP：這台機器沒有 Playwright —— 量測沒有跑（靜態判準照常）');
else {
  const browser = await pwLaunchWith(chromium, 'v6.715 提示條量測');
  if (!browser) console.log('  ⚠⚠ ENV-SKIP：瀏覽器啟動失敗 —— 量測沒有跑');
  else {
    try {
      console.log('\nC3) Playwright 量測（現行）');
      for (const [n, c, x] of await measure(browser, cur.G)) ok(n, c, x);
      console.log('\nE) BattleDialog 元件實際在瀏覽器裡跑（Svelte 編譯＋真佇列模組）');
      for (const [n, c, x] of await dialogInBrowser(browser)) ok(n, c, x);
      if (base) {
        console.log('\nD2) HEAD-FAIL 量測：餵 v6.714');
        const bc = await measure(browser, base.G);
        ok('[HEAD-FAIL] [C3] 在 v6.714 不成立（提示條還是各自 fixed）', !bc[0][1], bc[0][2]);
      }
    } finally { await browser.close(); }
  }
}

console.log(`\n=== v6.715 頁內確認視窗＋提示條: ${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6715-battle-dialogs-notices ===');
process.exit(fail ? 1 : 0);
