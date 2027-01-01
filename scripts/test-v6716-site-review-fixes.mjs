#!/usr/bin/env node
/**
 * v6.716 守衛：站外審查（2026-12-11）採納的六項＋擲硬幣結果不先出現在對戰紀錄
 *
 * 站長 2026-12-11：審查意見只採納下列項目（滑鼠預覽、新手教學、FAQ、條款頁、回饋分類、首頁主按鈕一律不做）。
 *   A1 開始對戰頁「本機雙人對戰」說明寫出可以和 AI 練習（維持兩顆按鈕，只改說明）
 *   A2 首頁／牌組構築／對戰／錦標賽換頁時設定分頁標題（中央 route-titles.ts；首頁、牌組構築、錦標賽與 seo-prerender-meta 逐字一致；
 *      /game 在 seo 腳本沒有對應項，第一次直接打開時靜態殼是首頁標題，hydrate 後換成對戰標題）
 *   A3 勝負視窗與對戰紀錄不夾英文（Victory!／Defeat／Draw、mulligan）
 *   A4 卡片頁最上面那張主圖不延遲載入
 *   A5 可以選 0 張的選擇視窗：還沒選時提示「一張都不選請按哪顆」（與按鈕同一支 selectionAllowsSkip）
 *   B  擲硬幣：動畫播完前，對戰紀錄先不顯示結果那一行與之後的行（中央 coinLogHoldIndex，桌機與手機直式共用）
 *   C  HEAD-FAIL：同一批判準餵 v6.715 必須紅
 *
 * Run: node scripts/test-v6716-site-review-fixes.mjs
 */
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠ 必須是留在 main 上的那一顆（IRON_RULES Rule 45）：v6.715
const BASE_SHA = 'bd868f5a593c727a73523a6cec218c8683b8af5a';
const P = {
  G: 'src/routes/game/+page.svelte', M: 'src/routes/game/MobilePortraitBattle.svelte', E: 'src/lib/game/engine.ts',
  C: 'src/routes/card/[id]/+page.svelte', L: 'src/routes/+layout.svelte', A: 'src/lib/game/coinAnimation.ts', T: 'src/lib/route-titles.ts',
};
const norm = (s) => s.replace(/\r\n/g, '\n');
const read = (p) => { try { return norm(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; } };
const cur = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, read(p)]));
const SEO = read('scripts/seo-prerender-meta.mjs');

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };

function staticChecks(s) {
  const out = [];
  out.push(['[A1] 開始對戰頁的本機卡片看得出可以和 AI 練習（v6.772 起直接寫在標題）', s.G.includes('<div class="mode-title">AI 練習・同機雙人</div>') || /\{aiPlayerIndex === 1 \? 'AI 練習' : '同機雙人'\}<\/h2>/.test(s.G)]);
  const go = s.G.slice(s.G.indexOf('class="gameover-modal"'), s.G.indexOf('class="gameover-modal"') + 20000);
  out.push(['[A3a] 勝負視窗標題中文（勝利！／落敗／平手），沒有 Victory／Defeat／Draw', /勝利！/.test(s.G) && /'落敗'/.test(s.G) && />平手</.test(s.G) && !/Victory!|'Defeat'|>Draw</.test(go + s.G.slice(s.G.indexOf('gameover-title'), s.G.indexOf('gameover-title') + 4000))]);
  const logStrings = [...s.E.matchAll(/addLog\([^,]+,\s*(`[^`]*`|'[^']*')/g)].map((m) => m[1]);
  out.push(['[A3b] 引擎寫進對戰紀錄的字串沒有英文 mulligan（掃描 ≥ 100 個 addLog 字串）', logStrings.length >= 100 && !logStrings.some((t) => /mulligan/i.test(t)), `${logStrings.length} 個`]);
  const hero = (s.C.match(/<img[^>]*class="img"[^>]*>/) || [''])[0];
  out.push(['[A4] 卡片頁主圖不延遲載入（無 loading="lazy"、fetchpriority="high"）', hero.length > 0 && !/loading="lazy"/.test(hero) && /fetchpriority="high"/.test(hero), hero.slice(0, 120)]);
  const hint = s.G.slice(s.G.indexOf('{#if isPokePicker}· 點放大鏡'), s.G.indexOf('{#if isPokePicker}· 點放大鏡') + 900);
  out.push(['[A5] 可選 0 張時提示要按哪顆（只在還沒選、minCount 0、且 selectionAllowsSkip 成立時）',
    /selectionPicked\.size === 0 && pendingSelection\.minCount === 0 && pendingSelection\.type !== 'reorder-deck-top' && selectionAllowsSkip\(/.test(hint) && /一張都不選請按「\{selectionSkipLabel\(pendingSelection\.effectKey\)\}」/.test(hint)
    // 按鈕文字只有一份（審查 P3）：按鈕與提示都呼叫 selectionSkipLabel，沒有第二份三元式
    && (s.G.match(/selectionSkipLabel\(pendingSelection\.effectKey\)/g) || []).length === 2 && !/'不附能量（直接造成傷害）' : '不選（跳過）'\}/.test(s.G)]);
  out.push(['[A2a] 版面換頁時用中央 routeTitleFor 設定 document.title', /afterNavigate\(\(nav\) => \{ try \{ const t = routeTitleFor\(/.test(s.L) && /document\.title = t/.test(s.L)]);
  // B：桌機紀錄欄與手機直式都讀 battleLogView
  out.push(['[B1] 桌機對戰紀錄欄讀 battleLogView（不是直接 game.log）', /tReplay\.finalLog : battleLogView\)/.test(s.G)]);
  out.push(['[B2] 手機直式紀錄讀父層傳入的 logView', /logView=\{battleLogView\}/.test(s.G) && (/\{#each \(logView \?\? game\.log \?\? \[\]\) as entry/.test(s.M) || (s.M.includes('const logShown = $derived(logView ?? game?.log ?? []);') && s.M.includes('buildLogView(logShown, ')))   /* v6.758（Rule 40） */]);
  out.push(['[B3] battleLogView 由正在播／排隊的那一枚擲幣決定，判準走中央 coinLogHoldIndex',
    /const coinLogHold = \$derived\(coinFlip\?\.hold \?\? coinFlipQueue\[0\]\?\.hold \?\? null\);/.test(s.G) && /coinLogHoldIndex\(game\?\.log \?\? \[\], coinLogHold\)/.test(s.G)
    && /batch\.push\(\{ result: event\.result, label: event\.label, source: coinFlipSource\(msg\), hold: coinLogHoldKeyFor\(logs, entry\) \}\);/.test(s.G) /* ⭐v6.784（Rule 40）整批排隊，每一枚照樣帶 hold */]);
  return out;
}

console.log('A／B) 靜態判準（現行）');
for (const [n, c, x] of staticChecks(cur)) ok(n, c, x);

// A2b：標題表與 seo 腳本逐字一致、只列沒有自己設標題的頁面
console.log('\nA2) 分頁標題（真模組）');
const dir = mkdtempSync(join(tmpdir(), 'v6716-'));
try {
  for (const [name, src] of [['rt', P.T], ['ca', P.A]]) {
    await build({ entryPoints: [join(ROOT, src)], bundle: true, format: 'esm', platform: 'node', outfile: join(dir, name + '.mjs'), logLevel: 'error' });
  }
  const RT = await import(pathToFileURL(join(dir, 'rt.mjs')).href);
  const seoTitle = (re) => (SEO.match(re) || [])[1];
  const sHome = seoTitle(/HOME = \{[\s\S]*?title: '([^']+)'/), sDecks = seoTitle(/\n  decks: \{\s*title: '([^']+)'/), sTourn = seoTitle(/\n  tournament: \{\s*title: '([^']+)'/);
  ok('[A2b] 首頁／牌組構築／錦標賽的標題與 seo-prerender-meta 逐字一致（第一次打開與站內換頁相同）',
    !!sHome && RT.ROUTE_TITLES[''] === sHome && RT.ROUTE_TITLES['/decks'] === sDecks && RT.ROUTE_TITLES['/tournament'] === sTourn, JSON.stringify([sHome, sDecks, sTourn]));
  ok('[A2c] 路徑處理：base、結尾斜線、.html、首頁', RT.routeTitleFor('/ptcg-tw-sim/decks/', '/ptcg-tw-sim') === RT.ROUTE_TITLES['/decks']
    && RT.routeTitleFor('/', '') === RT.ROUTE_TITLES[''] && RT.routeTitleFor('/ptcg-tw-sim', '/ptcg-tw-sim') === RT.ROUTE_TITLES['']
    && RT.routeTitleFor('/game', '') === RT.ROUTE_TITLES['/game'] && RT.routeTitleFor('/tournament.html', '') === RT.ROUTE_TITLES['/tournament']);
  ok('[A2d] 自己設標題的頁面不在表上（卡牌資料庫、卡片頁、牌組公布欄、好友）⇒ 不覆寫', ['/cards', '/card/123', '/deck-posts', '/friends'].every((p) => RT.routeTitleFor(p, '') === null));
  // B4：中央判準的行為
  const CA = await import(pathToFileURL(join(dir, 'ca.mjs')).href);
  const L = [{ timestamp: 1, message: '回合開始' }, { timestamp: 5, message: '擲硬幣 — 正面' }, { timestamp: 5, message: '擲硬幣 — 正面' }, { timestamp: 5, message: '造成 60 傷害' }];
  const k1 = CA.coinLogHoldKeyFor(L, L[1]), k2 = CA.coinLogHoldKeyFor(L, L[2]);
  ok('[B4] 同一動作連擲兩次（時間戳與訊息完全相同）也分得出是第幾次', k1.nth === 0 && k2.nth === 1 && CA.coinLogHoldIndex(L, k1) === 1 && CA.coinLogHoldIndex(L, k2) === 2);
  ok('[B5] 第一枚播放中 ⇒ 從那一行起都藏（含之後的傷害行）；換第二枚 ⇒ 第一行出現、第二行起藏', L.slice(0, CA.coinLogHoldIndex(L, k1)).length === 1 && L.slice(0, CA.coinLogHoldIndex(L, k2)).length === 2);
  ok('[B6] 沒有擲幣、或那一行已被截掉 ⇒ 不藏任何東西（寧可提早顯示也不可卡住）', CA.coinLogHoldIndex(L, null) === -1 && CA.coinLogHoldIndex([], k1) === -1 && CA.coinLogHoldIndex([L[0], L[3]], k1) === -1);
  ok('[B6b] 截尾後同訊息只剩一行：找不到第 2 次 ⇒ -1（不可以把別行當成它）', CA.coinLogHoldIndex([L[2], L[3]], k2) === -1);
  ok('[B7] 不在 log 裡的物件 ⇒ null（不延後）', CA.coinLogHoldKeyFor(L, { timestamp: 5, message: '擲硬幣 — 正面' }) === null);
} finally { rmSync(dir, { recursive: true, force: true }); }

// C：HEAD-FAIL
const MUST_RED = ['[A1]', '[A3a]', '[A3b]', '[A4]', '[A5]', '[A2a]', '[B1]', '[B2]', '[B3]'];
if (!hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6716 C：HEAD-FAIL', '需要 v6.715 commit');
else {
  const base = {};
  for (const [k, p] of Object.entries(P)) { const rb = readBaseBlob(ROOT, BASE_SHA, p); base[k] = rb.ok ? norm(rb.out) : ''; }
  console.log('\nC) HEAD-FAIL：同一批判準餵 v6.715');
  const bs = staticChecks(base);
  for (const tag of MUST_RED) { const c = bs.find(([n]) => n.startsWith(tag)); ok(`[HEAD-FAIL] ${tag} 在 v6.715 不成立`, c && !c[1]); }
}

console.log(`\n=== v6.716 站外審查採納項: ${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6716-site-review-fixes ===');
process.exit(fail ? 1 : 0);
