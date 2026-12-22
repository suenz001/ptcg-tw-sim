#!/usr/bin/env node
/**
 * v6.717 守衛：牌組構築、牌組公布欄、首頁的原生 alert／confirm／prompt 換成全站共用的頁內視窗
 *
 * 站長 2026-12-11：採納站外審查「牌組頁還有 43 處原生灰框」（對戰頁 v6.715 已換）。
 *   佇列唯一一份 $lib/game/battle-dialog（v6.717 加 uiPrompt）；畫面元件唯一一份 routes/game/BattleDialog.svelte：
 *   對戰頁自己掛、其他頁由 +layout 掛（isBattleDialogHostedByPage 互斥 ⇒ 同時只有一份）；換頁（路徑變）時清掉未回答的。
 *
 * A) 靜態：三頁 script 沒有原生視窗；標記裡只剩書籤小工具（貼到官網執行的程式碼字串）；await 之後重新檢查前提；layout 掛載與清除
 * B) 行為：uiPrompt（真模組）——確定回文字、取消／Esc／清除回 null、重複請求當取消
 * E) 瀏覽器：BattleDialog 的 prompt 輸入框（Svelte 編譯＋真佇列）——焦點在輸入框、Enter 送出、沒有對戰頁色票時跟網站主題
 * C) HEAD-FAIL：餵 v6.716 指定條目必須紅
 *
 * Run: node scripts/test-v6717-site-dialogs.mjs
 */
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠ 必須是留在 main 上的那一顆（IRON_RULES Rule 45）：v6.716
const BASE_SHA = '22241ceac5a10e8f20b91a33bf427f4b53864fed';
const P = { D: 'src/routes/decks/+page.svelte', DP: 'src/routes/deck-posts/+page.svelte', H: 'src/routes/+page.svelte', HR: 'src/lib/hard-refresh-ask.ts', L: 'src/routes/+layout.svelte', RT: 'src/lib/route-titles.ts', Q: 'src/lib/game/battle-dialog.ts', BD: 'src/routes/game/BattleDialog.svelte' };
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (p) => { try { return norm(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; } };
const cur = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, read(p)]));

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };
const NATIVE = /(?<![\w.$])(?:window\.)?(?:alert|confirm|prompt)\(/g;
const scriptOf = (s) => { const e = s.indexOf('</script>'); return e < 0 ? '' : s.slice(0, e).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1'); };
const markupOf = (s) => { const e = s.indexOf('</script>'); return e < 0 ? '' : s.slice(e).replace(/<!--[\s\S]*?-->/g, ''); };
function fnBody(src, sig) { const i = src.indexOf(sig); if (i < 0) return ''; const j = src.indexOf('{', i + sig.length - 1); let d = 0, k = j; for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) break; } } return src.slice(j, k + 1); }

function staticChecks(s) {
  const out = [];
  const counts = ['D', 'DP', 'H'].map((k) => [...scriptOf(s[k]).matchAll(NATIVE)].length);
  out.push(['[A1] 牌組構築、牌組公布欄、首頁的 script 沒有任何原生 alert／confirm／prompt', counts.every((n) => n === 0) && s.D.length > 0, JSON.stringify(counts)]);
  // 標記裡只允許書籤小工具：它是貼到「官網」頁面執行的程式碼字串（{@html} 與唯讀 textarea），不是本站的視窗
  const mk = markupOf(s.D);
  const strayMarkup = [...mk.matchAll(NATIVE)].filter((m) => { const ctx = mk.slice(Math.max(0, m.index - 400), m.index); return !/javascript:\(function\(\)|bm-drag-btn|bm-code/.test(ctx); });
  out.push(['[A1b] 牌組構築的標記裡只剩書籤小工具的程式碼字串', strayMarkup.length === 0 && [...mk.matchAll(NATIVE)].length <= 3, String(strayMarkup.length)]);
  const allAwaited = ['D', 'DP', 'H'].every((k) => { const sc = scriptOf(s[k]); const calls = (sc.match(/\bui(?:Confirm|Prompt)\(/g) || []).length; const aw = (sc.match(/await ui(?:Confirm|Prompt)\(/g) || []).length; return calls === aw; });
  const nConfirm = ['D', 'DP', 'H', 'HR'].reduce((n, k) => n + ((k === 'HR' ? s[k] : scriptOf(s[k])).match(/await uiConfirm\(/g) || []).length, 0);
  out.push(['[A2] 三頁的 uiConfirm／uiPrompt 一律 await（共 ≥ 14 處 confirm）', allAwaited && nConfirm >= 14, String(nConfirm)]);
  const D = scriptOf(s.D), DP = scriptOf(s.DP), H = scriptOf(s.H);
  const RE = {
    'D:async function removeDeck(': /await uiConfirm\('確定要刪除這個牌組嗎？'[^\n]*\n\s*if \(!decks\.some\(\(d\) => d\.id === id\)\) return;/,
    'D:async function clearDeck(': /const targetId = active\.id;\n\s*if \(!\(await uiConfirm\('清空此牌組？'[^\n]*\n\s*if \(!active \|\| isPresetActive \|\| active\.id !== targetId\) return;/,
    'D:async function loadAllDecksFromCloud(': /await uiConfirm\('從雲端重新比對牌組[^\n]*\n\s*if \(!isMemberUser\(firebaseUser\)\) return;/,
    'D:async function importFromTwOfficialCode(': /await uiPrompt\([^\n]*\n\s*if \(!code\) return;\n\s*if \(twCodeImportLoading \|\| !active \|\| active\.preset\) return;/,
    'D:async function exportToTwOfficialCode(': /await uiConfirm\(warnMsg[^\n]*\n\s*if \(twCodeExportLoading \|\| !active\) return;/,
    'D:async function handleSignOut(': /await uiConfirm\(msg, \{ okText: '登出' \}\)\)\) return;\n\s*if \(\$googleAuthBusy\) return;/,
    'D:async function downloadLocalRecovery(': /await uiConfirm\('請確認這是自己的裝置[^\n]*\n(?:\s*\/\/[^\n]*\n)*\s*const records = readLocalRecovery\(\)/,
    'DP:async function dprRemove(': /await uiConfirm\('確定要移除這份對戰紀錄[^\n]*\n\s*if \(dprBusy \|\| openPost !== post\) return;/,
    // v6.724（Rule 40）：刪除確認後，除了原檢查外也要確認使用者沒有切換帳號。
    'DP:async function deleteMine(': /await uiConfirm\('確定要刪除「'[\s\S]*?\n\s*if \(!canPost \|\| deleteBusy \|\| accountSeq !== mineAccountSeq\) return;/,
    'DP:async function deleteComment(': /await uiConfirm\('確定要刪除這則留言[^\n]*\n\s*if \(!canPost \|\| commentDeleteBusy\) return;/,
    // v6.718（Rule 40）：只改說明文字（避免玩家誤會成清掉整個瀏覽器），重新檢查的判準不變
    // v6.751（Rule 40）：詢問視窗搬到全站共用的 hard-refresh-ask.ts，重新檢查的判準不變
    'HR:async function askHardRefresh(': /await uiConfirm\('將清除本網站的快取[^\n]*\n[^\n]*\n\s*if \(!ok \|\| busy\) return;/,
  };
  const bad = [];
  for (const [key, re] of Object.entries(RE)) { const [k, sig] = key.split(':'); const src = s[k]; const b = fnBody(src, sig); if (!b || !re.test(b)) bad.push(key); }
  out.push(['[A3] await 之後重新檢查前提（換牌組、已登出、已在處理中、視窗開著時資料被同步掉）', bad.length === 0, bad.join('｜')]);
  out.push(['[A4] +layout 在「頁面自己不掛」的路由掛一份頁內視窗，換頁（路徑變）時清掉未回答的',
    /\{#if !isBattleDialogHostedByPage\(curPath, base\)\}<BattleDialog \/>\{\/if\}/.test(s.L) && /beforeNavigate\(\(nav\) => \{ try \{ const p = nav\.to && nav\.to\.url && nav\.to\.url\.pathname; if \(p && p !== location\.pathname\) clearBattleDialogs\(\); \}/.test(s.L)]);
  out.push(['[A6] 不在牌桌畫面時視窗一律跟網站主題（對戰頁殘留的 --bt-* 不影響其他頁）；沒有 showModal 的舊瀏覽器用 open 屬性', /:global\(html:not\(\[data-battle-view\]\)\) dialog\.bd \{[^}]*--bt-surface: var\(--ui-bg-elev/.test(s.BD) && /dialog\.setAttribute\('open', ''\)/.test(s.BD) && /registerBattleDialogView\(\)/.test(s.BD)]);
  out.push(['[A5] 佇列提供 uiPrompt；畫面元件有輸入框且 Enter＝確定', /export function uiPrompt\(/.test(s.Q) && /cur\.kind === 'prompt'/.test(s.BD) && /e\.key === 'Enter' && !e\.isComposing/.test(s.BD)]);
  return out;
}

console.log('A) 靜態判準（現行）');
for (const [n, c, x] of staticChecks(cur)) ok(n, c, x);

const dir = mkdtempSync(join(tmpdir(), 'v6717-'));
try {
  console.log('\nB) 佇列與路由（真模組）');
  await build({ entryPoints: [join(ROOT, P.Q)], bundle: true, format: 'esm', platform: 'node', outfile: join(dir, 'q.mjs'), logLevel: 'error' });
  await build({ entryPoints: [join(ROOT, P.RT)], bundle: true, format: 'esm', platform: 'node', outfile: join(dir, 'rt.mjs'), logLevel: 'error' });
  const Q = await import(pathToFileURL(join(dir, 'q.mjs')).href);
  const RT = await import(pathToFileURL(join(dir, 'rt.mjs')).href);
  const p1 = Q.uiPrompt('貼上代碼'); const h1 = Q.battleDialogPeek();
  Q.settleBattleDialog(h1.id, true, ' ABC ');
  ok('[B1] uiPrompt 按確定 ⇒ 回傳輸入的文字（原樣，修剪由呼叫端決定）', (await p1) === ' ABC ' && h1.kind === 'prompt');
  const p2 = Q.uiPrompt('貼上代碼'); Q.settleBattleDialog(Q.battleDialogPeek().id, false, 'X');
  ok('[B2] 取消／Esc ⇒ null（即使有輸入）', (await p2) === null);
  const p3 = Q.uiPrompt('貼上代碼'); const p3b = Q.uiPrompt('貼上代碼');
  ok('[B3] 重複的 prompt 請求當取消（只排一則）', (await Promise.race([p3b, new Promise((r) => setTimeout(() => r('pending'), 50))])) === null && Q.battleDialogQueueLength() === 1);
  Q.clearBattleDialogs();
  ok('[B4] 清除 ⇒ 未回答的 prompt 回 null', (await p3) === null && Q.battleDialogPeek() === null);
  const pa = Q.uiAlert('a'), pc = Q.uiConfirm('c'); Q.clearBattleDialogs();
  ok('[B5] 清除 ⇒ alert 結束、confirm 回 false（v6.715 行為不變）', (await pc) === false && (await pa) === undefined);
  ok('[B6] 頁內視窗由頁面自己掛的只有對戰頁（含 base、結尾斜線、.html）；其他頁由 layout 掛',
    RT.isBattleDialogHostedByPage('/game', '') && RT.isBattleDialogHostedByPage('/ptcg-tw-sim/game/', '/ptcg-tw-sim') && RT.isBattleDialogHostedByPage('/game.html', '')
    && RT.isBattleDialogHostedByPage('/tournament', '') && RT.isBattleDialogHostedByPage('/ptcg-tw-sim/tournament/', '/ptcg-tw-sim')
    && !RT.isBattleDialogHostedByPage('/decks', '') && !RT.isBattleDialogHostedByPage('/', '') && !RT.isBattleDialogHostedByPage('/gamex', ''));
  // B7：沒有任何畫面元件掛著 ⇒ 退回原生視窗（自救鈕不可以按了沒反應）；有掛著 ⇒ 走佇列
  const calls = [];
  globalThis.window = { alert: (m) => calls.push(['alert', m]), confirm: (m) => { calls.push(['confirm', m]); return true; }, prompt: (m, d) => { calls.push(['prompt', m]); return 'XYZ'; } };
  try {
    const c1 = await Q.uiConfirm('強制更新？'); const pr = await Q.uiPrompt('代碼'); await Q.uiAlert('提示');
    ok('[B7] 沒有畫面元件掛著 ⇒ 退回原生 confirm／prompt／alert 並拿到答案（不會永遠等不到）', c1 === true && pr === 'XYZ' && calls.length === 3 && Q.battleDialogQueueLength() === 0, JSON.stringify(calls));
    const un = Q.registerBattleDialogView(); const before = calls.length;
    const c2 = Q.uiConfirm('有畫面時'); const queued = Q.battleDialogQueueLength();
    Q.settleBattleDialog(Q.battleDialogPeek().id, false); un();
    ok('[B8] 有畫面元件掛著 ⇒ 走頁內佇列、不叫原生視窗', queued === 1 && (await c2) === false && calls.length === before);
  } finally { delete globalThis.window; }
} finally { rmSync(dir, { recursive: true, force: true }); }

// E：瀏覽器實跑 prompt
async function promptInBrowser(browser) {
  const { compile } = await import('svelte/compiler');
  const d2 = mkdtempSync(join(tmpdir(), 'v6717e-'));
  try {
    const out = join(d2, 'bd.js');
    const sveltePlugin = { name: 'svelte', setup(b) { b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(readFileSync(a.path, 'utf8'), { filename: a.path, generate: 'client', css: 'injected' }).js.code, loader: 'js' })); } };
    const entry = `import { mount } from 'svelte'; import BD from ${JSON.stringify(join(ROOT, P.BD))}; import * as Q from ${JSON.stringify(join(ROOT, P.Q))}; window.Q = Q; mount(BD, { target: document.body });`;
    await build({ stdin: { contents: entry, resolveDir: ROOT, loader: 'js' }, bundle: true, format: 'iife', platform: 'browser', outfile: out, logLevel: 'error', conditions: ['browser', 'svelte'], alias: { '$lib': join(ROOT, 'src/lib') }, plugins: [sveltePlugin] });
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    // 網站淺色主題色票（沒有對戰頁 --bt-*）：視窗應該跟網站主題，不是墨綠
    await pg.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>:root{--ui-bg-elev:#ffffff;--ui-text:#202622;--ui-border:#75817d;--ui-accent:#1a6046;--ui-accent-contrast:#fff;--ui-bg:#e9edea}</style></head><body></body></html>`);
    await pg.addScriptTag({ content: readFileSync(out, 'utf8') });
    await pg.evaluate(() => { window.__r = []; window.Q.uiPrompt('貼上代碼', { defaultValue: '' }).then((v) => window.__r.push(v)); });
    await pg.waitForSelector('dialog.bd[open] input.inp');
    const r = {};
    r.focus = await pg.evaluate(() => document.activeElement?.classList.contains('inp'));
    r.bg = await pg.evaluate(() => getComputedStyle(document.querySelector('dialog.bd')).backgroundColor);
    await pg.keyboard.type('BYkvfk-zjikXf-SGtfpc'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(50);
    r.v = await pg.evaluate(() => window.__r.slice());
    r.closed = await pg.evaluate(() => !document.querySelector('dialog.bd'));
    await ctx.close();
    return [
      ['★★[E1] prompt 打開時焦點在輸入框；輸入後按 Enter ⇒ 回傳輸入內容並關閉', r.focus && JSON.stringify(r.v) === JSON.stringify(['BYkvfk-zjikXf-SGtfpc']) && r.closed, JSON.stringify(r)],
      ['★★[E2] 不在對戰頁（沒有 --bt-* 色票）⇒ 跟網站主題色票（淺色白底），不是寫死墨綠', r.bg === 'rgb(255, 255, 255)', r.bg],
    ];
  } finally { rmSync(d2, { recursive: true, force: true }); }
}

const MUST_RED = ['[A1]', '[A2]', '[A3]', '[A4]', '[A5]', '[A6]'];
let base = null;
if (!/^[0-9a-f]{40}$/.test(BASE_SHA) || !hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6717 C：HEAD-FAIL', '需要 v6.716 commit');
else {
  base = {};
  for (const [k, p] of Object.entries(P)) { const rb = readBaseBlob(ROOT, BASE_SHA, p); base[k] = rb.ok ? norm(rb.out) : ''; }
  console.log('\nC) HEAD-FAIL：同一批判準餵 v6.716');
  const bs = staticChecks(base);
  for (const tag of MUST_RED) { const c = bs.find(([n]) => n.startsWith(tag)); ok(`[HEAD-FAIL] ${tag} 在 v6.716 不成立`, c && !c[1]); }
}

const chromium = pwChromium('v6.717 prompt 視窗');
if (!chromium) console.log('  ⚠⚠ ENV-SKIP：這台機器沒有 Playwright —— E 段沒有跑');
else {
  const browser = await pwLaunchWith(chromium, 'v6.717 prompt 視窗');
  if (!browser) console.log('  ⚠⚠ ENV-SKIP：瀏覽器啟動失敗');
  else { try { console.log('\nE) BattleDialog prompt 實跑'); for (const [n, c, x] of await promptInBrowser(browser)) ok(n, c, x); } finally { await browser.close(); } }
}

console.log(`\n=== v6.717 全站頁內視窗: ${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6717-site-dialogs ===');
process.exit(fail ? 1 : 0);
