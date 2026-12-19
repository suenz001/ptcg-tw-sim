#!/usr/bin/env node
// ⭐v6.737 牌組公佈欄明細：說明裡有很長的網址時，整個視窗可以左右滑（站長 2026-12-19 iPhone 截圖：小秘書貼的來源網址）
//   根因：.notes-full 只有 white-space:pre-wrap，沒有允許在網址中間斷行 ⇒ 一長串不含空白的網址把內容撐得比視窗寬，.modal 的 overflow-y:auto 讓橫向也變成可捲。
//   修法：.notes-full 加 overflow-wrap:anywhere＋word-break:break-word；.modal 加 overflow-x:hidden 當保險。
//   審查補：列表 .notes（「我的投稿」沒有 .post-card-copy 外層）、明細的比賽徽章／作者名／牌組名也能換行（否則保險會把它們裁掉）。
//   A 靜態：兩條宣告都在。
//   B 真瀏覽器（抽本檔正式樣式組合成同結構的明細視窗）：390／375／320／1280 寬塞一條長網址 ⇒ 視窗不能左右捲、說明框沒有超出、
//     視窗裡任何元素都沒有被裁掉（overflow-x:hidden 不是拿來藏東西）；拿掉保險只留斷行也成立（斷行本身就修好）。
// HEAD-FAIL：v6.736 的樣式 A1、A2 紅（B0 以突變證明量測抓得到）。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlank } from './lib/strip-comments.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILE = 'src/routes/deck-posts/+page.svelte';
let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 400) : '')); }
}
const RAW = normEol(readFileSync(join(ROOT, FILE), 'utf8'));
const CSS = (() => { try { return stripCommentsBlank(cssOf(RAW)); } catch { return cssOf(RAW); } })();

console.log('A 靜態');
const rule = (sel) => { const m = CSS.match(new RegExp('(^|\\n)\\s*' + sel.replace(/\./g, '\\.') + '\\s*\\{([^}]*)\\}')); return m ? m[2] : ''; };
chk('A1 說明框允許在網址中間斷行', /overflow-wrap:\s*anywhere/.test(rule('.notes-full')) && /white-space:\s*pre-wrap/.test(rule('.notes-full')));
chk('A2 明細視窗不允許左右捲（保險）', /overflow-x:\s*hidden/.test(rule('.modal')) && /overflow-y:\s*auto/.test(rule('.modal')));
chk('A3 列表說明（含「我的投稿」）、明細的徽章／作者名／牌組名也能換行',
  /overflow-wrap:\s*anywhere/.test(rule('.notes')) && /overflow-wrap:\s*anywhere/.test(rule('.meta .badge, .meta .author'))
  && /white-space:\s*normal/.test(rule('.meta .badge, .meta .author')) && /white-space:\s*normal/.test(rule('.row1 .badge')) && /overflow-wrap:\s*anywhere/.test(rule('.mine-card')) && /min-width:\s*0/.test(rule('.modal-head h2')) && /overflow-wrap:\s*anywhere/.test(rule('.modal-head h2')));

console.log('B 真瀏覽器量測');
const URL_ = 'https://pokekameshi.com/pokemontaikaiwin20261218/' + 'abcdefghij'.repeat(6);
const NOTE = '日本連勝挑戰（ガンスリ）2026-12-18 7勝1敗，選手ありぽけ。來源：' + URL_;
const LONG_NAME = 'ABCDEFGHIJ'.repeat(4);   // 牌組名上限 40 字，不含空白的英數最難換行
const LONG_EVENT = '第一百二十三屆超級長名稱社群錦標賽暨年度總決賽與冠軍挑戰邀請賽'.repeat(2);   // 比賽名稱上限 60 字
const body = `<div class="modal-backdrop"><div class="modal" role="dialog">
  <header class="modal-head"><h2>${LONG_NAME}</h2><button class="close">✕</button></header>
  <div class="meta"><span class="author">網站小秘書</span><button class="author-card-btn">🪪 名片</button><span class="dot">·</span><span>2026-12-19</span><span class="dot">·</span><span>60 張</span><span class="badge tourn">${LONG_EVENT} ｜ 冠軍</span><span class="badge arche">胡地</span></div>
  <p class="notes-full">${NOTE}</p>
  <div class="dpv-controls"><div class="dpv-bar"><button class="active">牌組圖</button><button>🖼 縮圖</button><button>☰ 文字</button></div><button class="small dpv-download">下載牌組圖</button></div>
  <div class="deck-table thumbs"><ul class="dpv-grid">${'<li><button class="dpv-tile"><span class="dpv-img"><span style="display:block;width:100%;aspect-ratio:245/342;background:#ccc"></span><span class="dpv-cnt">×3</span></span><span class="dpv-nm">土龍弟弟</span></button></li>'.repeat(6)}</ul></div>
  <section class="dpr"><ul class="dpr-list"><li class="dpr-item"><span class="dpr-res win">勝</span><span class="dpr-label">🏆 ${LONG_EVENT}・12 回合</span><span class="dpr-src">伺服器紀錄</span></li></ul></section>
  <ul class="cmt-list"><li class="cmt"><div class="cmt-head"><span class="cmt-name">玩家</span><span class="dot">·</span><span class="cmt-time">12/19 12:00</span></div><p class="cmt-text">${URL_}</p></li></ul>
</div></div>`;
// 「我的投稿」卡片（沒有 .post-card-copy 外層）
const mineBody = `<ul class="post-list"><li><div class="post-card mine-card"><div class="row1"><span class="deck-name">${LONG_NAME}</span><span class="badge tourn">${LONG_EVENT} ｜ 冠軍</span></div><p class="notes">${NOTE}</p></div></li></ul>`;
const chromium = pwChromium('v6.737');
const browser = chromium ? await pwLaunchWith(chromium, 'v6.737') : null;
if (!browser) console.log('  ENV-SKIP B（沒有可用的 Chromium）');
else {
  const measure = async (css, w, html = body) => {
    const c = await browser.newContext({ viewport: { width: w, height: 844 }, isMobile: w < 600, hasTouch: w < 600 });
    const p = await c.newPage();
    await p.setContent(`<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>*,*::before,*::after{box-sizing:content-box}${css.replace(/:global\(([^)]*)\)/g, '$1')}</style></head><body>${html}</body></html>`);
    if (html !== body) { const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth })); await c.close(); return r; }
    const r = await p.evaluate(() => {
      const m = document.querySelector('.modal'); const mr = m.getBoundingClientRect();
      const n = document.querySelector('.notes-full').getBoundingClientRect();
      const clipped = [...m.querySelectorAll('*')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && (b.right > mr.right + 1 || b.left < mr.left - 1); }).map((el) => el.className || el.tagName).slice(0, 5);
      return { sw: m.scrollWidth, cw: m.clientWidth, notesRight: Math.round(n.right), modalRight: Math.round(mr.right), clipped };
    });
    await c.close(); return r;
  };
  const noGuard = CSS.replace(/(\n\s*\.modal \{[^}]*?)overflow-x:\s*hidden;/, '$1');
  chk('B 前置：拿掉保險的突變確實命中 .modal 那一條', noGuard !== CSS && !/overflow-x:\s*hidden/.test(noGuard.match(/\n\s*\.modal \{[^}]*\}/)?.[0] ?? 'overflow-x: hidden'));
  for (const w of [390, 375, 320, 1280]) {
    const r = await measure(CSS, w), r2 = await measure(noGuard, w);
    chk(`B ${w} 寬：視窗不能左右捲、說明框沒超出、沒有元素被裁掉；拿掉保險只靠斷行也一樣`,
      r.sw <= r.cw + 1 && r.notesRight <= r.modalRight && r.clipped.length === 0 && r2.sw <= r2.cw + 1, JSON.stringify({ r, r2 }));
  }
  // 正對照：把本版兩條宣告拿掉（＝上一版的樣子）在 390 寬要能左右捲，證明量測抓得到這個 bug（用突變不用 git 歷史，才不會過幾版就失效）
  const broken = noGuard.replace(/(\.notes-full\s*\{[^}]*?)overflow-wrap:\s*anywhere;\s*word-break:\s*break-word;/, '$1');
  const rb = await measure(broken, 390);
  chk('B0 正對照：拿掉斷行與保險後，390 寬確實會左右捲（量測抓得到這個 bug）', broken !== noGuard && rb.sw > rb.cw + 20, JSON.stringify(rb));
  // 正對照：保留保險、只拿掉換行規則 ⇒「被裁掉」的偵測要抓得到（證明 clipped 不是恆空）
  const step = (src, re, to) => { const out = src.replace(re, to); if (out === src) throw new Error('突變沒命中：' + re); return out; };
  let noWrap = CSS;
  try {
    noWrap = step(noWrap, /(\.notes-full\s*\{[^}]*?)overflow-wrap:\s*anywhere;\s*word-break:\s*break-word;/, '$1');
    noWrap = step(noWrap, /\.meta \.badge, \.meta \.author \{[^}]*\}/, '');
    noWrap = step(noWrap, /(\.modal-head h2 \{[^}]*?) min-width: 0; overflow-wrap: anywhere;/, '$1');
  } catch (e) { chk('B0b 突變三處都要命中', false, e.message); }
  const rc = await measure(noWrap, 390);
  chk('B0b 正對照：只拿掉換行（保險還在）⇒ 偵測到說明框／徽章／牌組名被裁掉', noWrap !== CSS && rc.clipped.length > 0, JSON.stringify(rc));
  // 合成頁沒有真站的外層內距（卡片 width:100%＋內距本來就會比 body 寬一點），所以比「長網址」與「短說明」的頁寬：長網址不可以讓頁面更寬
  const shortBody = mineBody.replace(NOTE, '短說明').replace(LONG_NAME, '胡地').replace(`${LONG_EVENT} ｜ 冠軍`, '網站賽 ｜ 冠軍');
  for (const w of [390, 320]) {
    const m = await measure(CSS, w, mineBody), m0 = await measure(CSS, w, shortBody);
    chk(`B ${w} 寬「我的投稿」卡片：說明裡的長網址不會把頁面撐得比短說明更寬`, m.sw === m0.sw, JSON.stringify({ m, m0 }));
  }
  const mb = await measure(CSS.replace(/(\.notes \{[^}]*?)overflow-wrap:\s*anywhere;\s*word-break:\s*break-word;/, '$1').replace(/\.row1 \.badge \{[^}]*\}/, '').replace(/\.mine-card \{ overflow-wrap: anywhere; \}/, ''), 390, mineBody);
  const mb0 = await measure(CSS, 390, shortBody);
  chk('B0c 正對照：「我的投稿」說明拿掉換行 ⇒ 頁面被長網址撐寬', mb.sw > mb0.sw + 20, JSON.stringify({ mb, mb0 }));
  await browser.close();
}
console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
