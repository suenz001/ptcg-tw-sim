#!/usr/bin/env node
/**
 * v6.714 守衛：對戰頁色票（--bt-*）＋決定型視窗共用外觀＋結束回合確認改讀色票＋擲硬幣視窗不超出手機
 *
 * 站長 2026-12-11 裁定（看過「對戰視窗風格盤點」報告後）：
 *   1. 視窗配色跟著版面走（新版桌墊＝深藍；其他版面牌桌是墨綠＝墨綠）
 *   2. 網站淺色／深色主題不影響牌桌上的視窗
 *   3. 提議類視窗改成「拒絕在左、同意在右」（次要在左、主要在右）
 *   另：手機擲硬幣決定先後的綠框超出畫面（站長截圖 iPhone 393 寬）。
 *
 * A) 靜態：真原始碼的按鈕順序、元件只讀 --bt-*、所有用到的 --bt-* 都有定義
 * B) Playwright 實際量測（對戰頁真實樣式區塊＋從原始碼抽出的視窗結構）：背景色跟著版面、網站淺色主題不影響、
 *    次要鈕在主要鈕左邊、擲硬幣框在 390 寬手機內、視窗寬 ≤ 480 且手機兩側留白
 * C) HEAD-FAIL：同一批判準餵 v6.713（b518b20d），指定的條目必須紅
 *
 * Run: node scripts/test-v6714-battle-dialog-tokens.mjs
 */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractCss, extractFirstBranchMarkup } from './lib/zoom-modal-fixture.mjs';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠ 必須是留在 main 上的那一顆（IRON_RULES Rule 45）：v6.713
const BASE_SHA = 'b518b20dfc6c0ec3a6e5084ce0521c2277c03c84';
const P = { G: 'src/routes/game/+page.svelte', E: 'src/routes/game/EndTurnConfirmation.svelte', C: 'src/routes/game/PlayerClockNotice.svelte', L: 'src/routes/+layout.svelte' };
const norm = (s) => s.replace(/\r\n/g, '\n');
const cur = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, norm(readFileSync(join(ROOT, p), 'utf8'))]));

let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + x : '')); } };
const styleOf = (svelte) => { const a = svelte.lastIndexOf('<style>'); const b = svelte.indexOf('</style>', a); return a < 0 || b < 0 ? '' : svelte.slice(a + 7, b); };

// ═══ A. 靜態判準（回傳 [名稱, 成立?, 細節]；同一份函式同時跑現行與 BASE） ═══
function staticChecks(s) {
  const out = [];
  const blocks = (open) => { const r = []; let i = 0; while ((i = s.G.indexOf(open, i)) >= 0) { const j = s.G.indexOf('</div>', i); r.push(s.G.slice(i, j)); i = j; } return r; };
  const rp = blocks('<div class="restart-proposal-actions">');
  out.push(['[A1] 三個提議視窗（認輸重開／重新開局／返回房間）都是「拒絕」在「同意」前面（拒絕在左）',
    rp.length === 3 && rp.every((b) => b.indexOf('restart-btn-reject') >= 0 && b.indexOf('restart-btn-reject') < b.indexOf('restart-btn-accept')), rp.length + ' 個']);
  const ub = blocks('<div class="undo-modal-btns">');
  out.push(['[A2] 悔棋請求：「拒絕」在「同意悔棋」前面', ub.length === 1 && ub[0].indexOf('undo-reject-btn') >= 0 && ub[0].indexOf('undo-reject-btn') < ub[0].indexOf('undo-agree-btn')]);
  const nb = s.G.slice(s.G.indexOf('<div class="notify-prompt-btns">'), s.G.indexOf('<div class="notify-prompt-btns">') + 700);
  const nElse = nb.slice(nb.indexOf('{:else}'));
  out.push(['[A3] 賽事通知：「不用了」在「開啟通知」前面', nElse.indexOf('notifyPromptDecline') >= 0 && nElse.indexOf('notifyPromptDecline') < nElse.indexOf('notifyPromptAccept')]);
  const fb = blocks('<div class="forfeit-actions">');
  out.push(['[A4] 宣告棄權：標記順序就是「再等等」在「確定獲勝」前面（不靠 order 倒排 ⇒ Tab 順序與畫面一致）',
    fb.length === 1 && fb[0].indexOf('forfeit-cancel') >= 0 && fb[0].indexOf('forfeit-cancel') < fb[0].indexOf('forfeit-confirm')]);
  const es = styleOf(s.E);
  out.push(['[A5] 結束回合確認不再讀網站主題色票（--ui-*），改讀對戰頁色票', es.length > 100 && !/--ui-/.test(es) && /var\(--bt-surface/.test(es) && /var\(--bt-primary/.test(es)]);
  const cs = styleOf(s.C);
  out.push(['[A6] 個人計時窗（展開／縮小氣泡）一般狀態讀 --bt-surface／--bt-border',
    /\.clock-notice \{[^}]*background:var\(--bt-surface/.test(cs) && /\.clock-fab \{[^}]*background:var\(--bt-surface/.test(cs)]);
  // A7：所有用到的 --bt-* 都在 html 那組定義；新版桌墊那組只能覆寫已定義的名字
  const gs = styleOf(s.G);
  const baseDef = gs.match(/:global\(html\)\{([^}]*)\}/);
  const blueDef = gs.match(/:global\(html:has\(\.playmat\.layout-blue\)\)\{([^}]*)\}/);
  const names = (t) => new Set([...(t || '').matchAll(/(--bt-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const used = new Set([...[gs, es, cs].join('\n').matchAll(/var\((--bt-[a-z0-9-]+)/g)].map((m) => m[1]));
  const bn = names(baseDef?.[1]), un = names(blueDef?.[1]);
  const missing = [...used].filter((n) => !bn.has(n)), extra = [...un].filter((n) => !bn.has(n));
  out.push(['[A7] 色票只有一份來源：用到的每個 --bt-* 都有定義、新版桌墊那組沒有多出未定義的名字（且真的有用到 ≥ 15 個）',
    !!baseDef && !!blueDef && used.size >= 15 && missing.length === 0 && extra.length === 0, `用到 ${used.size}，缺 ${missing.join(',')}，多 ${extra.join(',')}`]);
  // A8：不新增媒體查詢（數量被多支守衛釘住；本版的手機修正用 min()／clamp()）
  const blk = gs.slice(gs.indexOf('/* >>> v6714-battle-tokens */'), gs.indexOf('/* <<< v6714-battle-tokens */'));
  out.push(['[A8] 本版的樣式哨兵存在且沒有新增 @media', blk.length > 2000 && !/@media/.test(blk), String(blk.length)]);
  return out;
}

console.log('A) 靜態判準（現行）');
const curStatic = staticChecks(cur);
for (const [n, c, x] of curStatic) ok(n, c, x);

// ═══ B. Playwright 量測 ═══
const extractMarkup = (src, a, b) => extractFirstBranchMarkup(src, a, b).replace(/\suse:\w+(=X)?/g, '');
function fixtures(s) {
  return {
    forfeit: extractMarkup(s.G, '<div class="forfeit-modal-backdrop"', '\n{/if}'),
    // v6.715（Rule 40）：「我方等待 strip」搬進提醒堆疊、那行註解跟著移走 ⇒ 結尾錨點改用兩版都有的「v5.180 提議返回房間」註解（抽到的仍是同一個提議視窗）
    restart: extractMarkup(s.G, '<div class="zoom-overlay restart-proposal-overlay">', '<!-- v5.180 提議返回房間 modal/strip/toast -->'),
    undo: extractMarkup(s.G, '<div class="modal-overlay undo-modal-overlay"', '<!-- >>> v6361-draw-modal -->'),
    coin: '<div class="coin-flip-overlay"><div class="coin-flip-box"><div class="coin">🪙</div><div class="coin-text">擲硬幣決定先後…</div></div></div>',
    // 審查 P3-3：揭曉狀態（先手名字＋重抽資訊），名字刻意用沒有空格的長英文
    coinRev: '<div class="coin-flip-overlay"><div class="coin-flip-box"><div class="coin revealed">☀️</div><div class="coin-text coin-result"><strong>VeryLongPlayerNameWithoutSpaces1234</strong> 先手！</div><div class="coin-sub">VeryLongPlayerNameWithoutSpaces1234 重抽 2 次，對手可多抽 2 張</div></div></div>',
    gameover: '<div class="gameover-modal"><div class="gameover-modal-header">☰</div><div class="gameover-modal-body"><div class="lobby-btns"><button class="btn-primary">再來一局</button><a class="btn-secondary">回首頁</a></div><div class="lobby-btns"><button class="btn-primary rematch-ready" id="rr">✓ 已準備</button></div><div style="height:380px" aria-hidden="true"></div></div></div>',
  };
}
const SEL = { forfeit: '.forfeit-modal', restart: '.restart-proposal-modal', undo: '.undo-request-modal', gameover: '.gameover-modal' };
const PAIRS = { forfeit: ['.forfeit-cancel', '.forfeit-confirm'], restart: ['.restart-btn-reject', '.restart-btn-accept'], undo: ['.undo-reject-btn', '.undo-agree-btn'] };
const BLUE = 'rgb(15, 34, 80)', GREEN = 'rgb(26, 42, 26)';

async function measureAll(browser, s) {
  const css = extractCss(s.G);
  const endCss = styleOf(s.E), clockCss = styleOf(s.C);
  // 網站淺色主題色票（data-theme=light）照樣載進來：證明它不影響牌桌上的視窗
  const siteTok = styleOf(s.L).replace(/:global\(([^)]*)\)/g, '$1');
  const fx = fixtures(s);
  const page = async (vp, body, theme) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
    const pg = await ctx.newPage();
    await pg.setContent(`<!doctype html><html lang="zh-TW" data-ui-themed data-battle-view data-theme="${theme || 'dark'}"><head><meta charset="utf-8"><style>:root{--safe-top:0px;--safe-bottom:0px;--safe-left:0px;--safe-right:0px}body{margin:0}${siteTok}${css}</style><style>${endCss.replace(/(^|\})\s*([^{}@]+)\{/g, (m, a, sel) => a + sel.split(',').map((x) => '.etc ' + x.trim()).join(',') + '{').replace(/\.etc dialog::backdrop/g, 'dialog::backdrop')}</style><style>${clockCss}</style></head><body>${body}</body></html>`, { waitUntil: 'load' });
    return { pg, ctx };
  };
  const wrap = (blue, inner) => `<div class="battle-root"><div class="playmat${blue ? ' layout-fable layout-blue' : ''}"></div>${inner}</div>`;
  const r = {};
  for (const blue of [false, true]) {
    for (const k of Object.keys(SEL)) {
      const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(blue, fx[k]));
      r[`${k}-${blue ? 'blue' : 'green'}`] = await pg.evaluate(([sel, pair]) => {
        const m = document.querySelector(sel); const q = m.getBoundingClientRect();
        const o = { bg: getComputedStyle(m).backgroundColor, w: Math.round(q.width) };
        if (pair) { const a = document.querySelector(pair[0]), b = document.querySelector(pair[1]); o.secLeft = !!a && !!b && a.getBoundingClientRect().right <= b.getBoundingClientRect().left + 1; }
        return o;
      }, [SEL[k], PAIRS[k] || null]);
      await ctx.close();
    }
  }
  // 手機 390：決定型視窗兩側留白、擲硬幣框不超出畫面
  for (const k of ['forfeit', 'restart', 'undo', 'coin']) {
    const { pg, ctx } = await page({ width: 390, height: 844 }, wrap(false, fx[k]));
    r[`${k}-m390`] = await pg.evaluate((sel) => { const q = document.querySelector(sel).getBoundingClientRect(); return { l: Math.round(q.left), rt: Math.round(q.right), w: Math.round(q.width) }; }, k === 'coin' ? '.coin-flip-box' : SEL[k]);
    await ctx.close();
  }
  for (const w of [393, 360, 320]) {
    const { pg, ctx } = await page({ width: w, height: 844 }, wrap(false, fx.coinRev));
    r[`coinRev-${w}`] = await pg.evaluate((vw) => { const b = document.querySelector('.coin-flip-box').getBoundingClientRect();
      const kids = [...document.querySelectorAll('.coin-flip-box *')].every((el) => { const q = el.getBoundingClientRect(); return q.left >= b.left - 0.5 && q.right <= b.right + 0.5; });
      return { ok: kids && b.left >= 16 && b.right <= vw - 16 }; }, w);
    await ctx.close();
  }
  for (const blue of [false, true]) {
    const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(blue, fx.gameover));
    r[`rr-${blue}`] = await pg.evaluate(() => { const a = getComputedStyle(document.querySelector('.lobby-btns > .btn-primary:not(.rematch-ready)')).backgroundColor; const b = getComputedStyle(document.getElementById('rr')).backgroundColor; return { a, b }; });
    await ctx.close();
  }
  for (const vp of [{ width: 1280, height: 800 }, { width: 393, height: 852 }]) {
    const { pg, ctx } = await page(vp, wrap(false, fx.restart));
    r[`rcenter-${vp.width}`] = await pg.evaluate(() => { const o = document.querySelector('.restart-proposal-overlay'); const m = document.querySelector('.restart-proposal-modal').getBoundingClientRect(); const cs = getComputedStyle(o);
      return { z: cs.zIndex, mid: Math.abs((m.top + m.bottom) / 2 - innerHeight / 2) <= 2 }; });
    await ctx.close();
  }
  // 複審 P1：對手「認輸並提議重新開局」（勝負視窗 fixture 補 380px 佔位＝真畫面的圖示、標題、log 匯出、復盤提示等高度）⇒ 提議（認輸分支）與勝負視窗同時出現，提議的兩顆鈕必須點得到（不被勝負視窗蓋住）
  for (const vp of [{ width: 1280, height: 800 }, { width: 1366, height: 768 }, { width: 393, height: 852 }]) {
    const { pg, ctx } = await page(vp, wrap(true, fx.restart + fx.gameover));
    r[`concede-${vp.width}`] = await pg.evaluate(() => ['.restart-btn-accept', '.restart-btn-reject'].every((sel) => { const b = document.querySelector(sel); const q = b.getBoundingClientRect();
      const hit = document.elementFromPoint((q.left + q.right) / 2, (q.top + q.bottom) / 2); return hit === b || b.contains(hit); }));
    await ctx.close();
  }
  { const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(false, fx.coin));
    r['coin-desk'] = await pg.evaluate(() => { const b = document.querySelector('.coin-flip-box'); return { w: Math.round(b.getBoundingClientRect().width), bg: getComputedStyle(b).backgroundColor }; }); await ctx.close(); }
  { const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(true, fx.coin));
    r['coin-blue'] = await pg.evaluate(() => getComputedStyle(document.querySelector('.coin-flip-box')).backgroundColor); await ctx.close(); }
  // 結束回合確認（網站設成淺色主題；元件樣式加 .etc 前綴模擬 Svelte 元件範圍）
  for (const blue of [false, true]) {
    const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(blue, '<div class="etc"><dialog id="d"><h2>確定結束回合？</h2><p>x</p><div class="actions"><button>繼續回合</button><button class="confirm">確認結束回合</button></div></dialog></div>'), 'light');
    r[`end-${blue ? 'blue' : 'green'}`] = await pg.evaluate(() => { const d = document.getElementById('d'); d.showModal(); return getComputedStyle(d).backgroundColor; });
    await ctx.close();
  }
  // 個人計時窗
  for (const blue of [false, true]) {
    const { pg, ctx } = await page({ width: 1280, height: 800 }, wrap(blue, '<div class="clock-notice"><div class="digits">14:32</div></div>'));
    r[`clock-${blue ? 'blue' : 'green'}`] = await pg.evaluate(() => getComputedStyle(document.querySelector('.clock-notice')).backgroundColor);
    await ctx.close();
  }
  const C = [];
  for (const k of Object.keys(SEL)) {
    C.push([`★★★[B-${k}] ${k} 視窗：經典版面墨綠、新版桌墊深藍（跟著版面走）`, r[`${k}-green`].bg === GREEN && r[`${k}-blue`].bg === BLUE, JSON.stringify([r[`${k}-green`].bg, r[`${k}-blue`].bg])]);
    if (PAIRS[k]) C.push([`★★★[B-${k}-order] ${k}：次要鈕在主要鈕左邊（兩種版面）`, r[`${k}-green`].secLeft && r[`${k}-blue`].secLeft]);
  }
  for (const k of ['forfeit', 'restart', 'undo']) {
    C.push([`★★[B-${k}-w] ${k}：桌機寬 ≤ 480；手機 390 兩側各留 ≥ 16px`, r[`${k}-green`].w <= 480 && r[`${k}-m390`].l >= 16 && r[`${k}-m390`].rt <= 374, JSON.stringify([r[`${k}-green`].w, r[`${k}-m390`]])]);
  }
  C.push(['★★★[B-coin-m390] 擲硬幣框在 390 寬手機畫面內、兩側各留 16px（站長回報：綠框超出畫面）', r['coin-m390'].l >= 16 && r['coin-m390'].rt <= 374, JSON.stringify(r['coin-m390'])]);
  C.push(['★★[B-coin-desk] 擲硬幣框桌機仍至少 360 寬（零回歸）、跟著版面配色', r['coin-desk'].w >= 360 && r['coin-desk'].bg === GREEN && r['coin-blue'] === BLUE, JSON.stringify([r['coin-desk'], r['coin-blue']])]);
  C.push(['★★[B-coin-rev] 擲硬幣揭曉狀態：沒有空格的長英文名字＋重抽資訊，在 393／360／320 寬都不超出框、框兩側各留 16px（審查 P3-2；複審 M1）', ['393', '360', '320'].every((w) => r[`coinRev-${w}`].ok), JSON.stringify([r['coinRev-393'], r['coinRev-360'], r['coinRev-320']])]);
  C.push(['★★[B-rematch] 勝負視窗「✓ 已準備」跟一般主要鈕顏色分得出來（兩種版面；審查 P3-1）', r['rr-false'].a !== r['rr-false'].b && r['rr-true'].a !== r['rr-true'].b, JSON.stringify([r['rr-false'], r['rr-true']])]);
  C.push(['★★★[B-concede-over] 對手認輸並提議重開：提議的「同意／不用了」在勝負視窗上面、點得到（1280／1366×768／393；複審 P1）', r['concede-1280'] && r['concede-1366'] && r['concede-393'], JSON.stringify([r['concede-1280'], r['concede-1366'], r['concede-393']])]);
  C.push(['★★[B-restart-center] 重新開局／返回房間提議：桌機與手機都垂直置中，層級 10000（審查 P3-4）', r['rcenter-1280'].mid && r['rcenter-393'].mid && r['rcenter-1280'].z === '10000', JSON.stringify([r['rcenter-1280'], r['rcenter-393']])]);
  C.push(['★★★[B-end] 結束回合確認：網站是淺色主題時仍跟著牌桌版面（墨綠／深藍），不是灰白', r['end-green'] === GREEN && r['end-blue'] === BLUE, JSON.stringify([r['end-green'], r['end-blue']])]);
  C.push(['★★[B-clock] 個人計時窗跟著版面配色', r['clock-green'] === GREEN && r['clock-blue'] === BLUE, JSON.stringify([r['clock-green'], r['clock-blue']])]);
  return C;
}

// HEAD-FAIL 必須紅的條目（v6.713 一定不成立）
const MUST_RED_STATIC = ['[A1]', '[A2]', '[A3]', '[A4]', '[A5]', '[A6]', '[A8]'];
const MUST_RED_PW = ['[B-concede-over]', '[B-coin-rev]', '[B-restart-center]', '[B-forfeit]', '[B-restart]', '[B-undo]', '[B-gameover]', '[B-restart-order]', '[B-undo-order]', '[B-coin-m390]', '[B-end]', '[B-clock]'];

let base = null;
if (!hasBaseCommit(ROOT, BASE_SHA)) shallowSkip('v6714 C：HEAD-FAIL', '需要 v6.713 commit');
else {
  base = {};
  for (const [k, p] of Object.entries(P)) { const rb = readBaseBlob(ROOT, BASE_SHA, p); base[k] = rb.ok ? norm(rb.out) : ''; }
  console.log('\nC1) HEAD-FAIL 靜態：同一批判準餵 v6.713');
  const bs = staticChecks(base);
  for (const tag of MUST_RED_STATIC) { const c = bs.find(([n]) => n.startsWith(tag)); ok(`[HEAD-FAIL] ${tag} 在 v6.713 不成立`, c && !c[1]); }
}

const chromium = pwChromium('v6.714 對戰視窗色票量測');
if (!chromium) console.log('  ⚠⚠ ENV-SKIP：這台機器沒有 Playwright —— 量測沒有跑（靜態判準照常）');
else {
  const browser = await pwLaunchWith(chromium, 'v6.714 對戰視窗色票量測');
  if (!browser) console.log('  ⚠⚠ ENV-SKIP：瀏覽器啟動失敗 —— 量測沒有跑');
  else {
    try {
      console.log('\nB) Playwright 量測（現行）');
      for (const [n, c, x] of await measureAll(browser, cur)) ok(n, c, x);
      if (base) {
        console.log('\nC2) HEAD-FAIL 量測：同一批量測餵 v6.713');
        const bc = await measureAll(browser, base);
        for (const tag of MUST_RED_PW) { const c = bc.find(([n]) => n.includes(tag)); ok(`[HEAD-FAIL] ${tag} 在 v6.713 不成立`, c && !c[1], c ? c[2] : '找不到條目'); }
      }
    } finally { await browser.close(); }
  }
}

console.log(`\n=== v6.714 對戰視窗色票: ${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6714-battle-dialog-tokens ===');
process.exit(fail ? 1 : 0);
