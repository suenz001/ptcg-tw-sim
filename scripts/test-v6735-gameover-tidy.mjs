#!/usr/bin/env node
// ⭐v6.735 結算視窗整理（站長 2026-12-19：「很多功能都是一直加上去的，很亂，而且對戰 log 應該已經被 replay 檔案取代了」）
//   A 匯出 log（.txt／.json）按鈕與 exportLogAs／stripCardLinkMarkers 整段拿掉（復盤檔已涵蓋完整對戰紀錄）
//   B 勝負與平手兩個視窗共用同一份 gameoverExtras（Rule 38：不各寫一份）；每個視窗恰好 render 一次
//   C 次要列內容：下載復盤檔（一般／錦標賽）、加為好友（條件與原本相同）、回首頁（錦標賽不給，與原本相同）；一行復盤狀態（擇一顯示）
//   D 主要動作一排（go-main）：錦標賽「返回賽事大廳」、線上「再來一局＋離開房間」（積分賽不給再來一局）、本機「再來一局」
//   E 好友按鈕、回首頁連結在整個對戰頁各只剩一處（不會在視窗裡出現兩次）；舊樣式（export-btns、replay-saved-note、back-home-link）拿掉
//   F 真版面（抽正式樣式＋同 class 結構，Playwright）：390／1366 寬的主要按鈕同一排、次要三顆同一排、視窗不超出畫面
// HEAD-FAIL：v6.734 上 A～E 會紅（F 沒有 go-* 樣式也會紅）。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlank } from './lib/strip-comments.mjs';
import { cssOf } from './lib/svelte-style-block.mjs';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const RAW = normEol(readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8'));
let G = RAW; try { G = stripCommentsBlank(RAW); } catch { /* 剝除器失敗就用原文 */ }
const count = (s, n) => s.split(n).length - 1;
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return ''; const j = s.indexOf(b, i + a.length); return j < 0 ? '' : s.slice(i, j); };

console.log('A 匯出 log 拿掉');
chk('A1 結算視窗沒有「匯出 log」按鈕，exportLogAs／stripCardLinkMarkers 整段拿掉', !/匯出 log/.test(G) && !/exportLogAs|stripCardLinkMarkers/.test(G));

console.log('B 兩個視窗共用一份');
const snip = between(G, '{#snippet gameoverExtras()}', '{/snippet}');
// 平手視窗：從它的開頭切到勝負視窗的開頭（兩個視窗相鄰；註解已剝成空白，不能拿註解當錨點）
const drawModal = between(G, "{#if game.phase === 'game-over' && (game.winner === null || game.winner === undefined) && !isTournament && !isTReplay}", "{#if game.phase === 'game-over' && game.winner !== null && game.winner !== undefined && !isTReplay}");
const winStart = G.indexOf("{#if game.phase === 'game-over' && game.winner !== null && game.winner !== undefined && !isTReplay}");
const winModal = winStart < 0 ? '' : G.slice(winStart, G.indexOf('{#snippet failed(err, reset)}', winStart));
chk('B1 有一份 gameoverExtras snippet，整個對戰頁恰好 render 兩次（平手、勝負各一次）',
  snip.length > 0 && count(G, '{@render gameoverExtras()}') === 2 && drawModal.includes('{@render gameoverExtras()}') && winModal.includes('{@render gameoverExtras()}'));

console.log('C 次要列');
chk('C1 下載復盤檔：一般與錦標賽兩顆都在 snippet 裡、呼叫原本的函式',
  /\{#if replayForThisGame && !isTReplay\}<button class="go-link" onclick=\{downloadLastReplay\}/.test(snip) && /\{#if tournReplayMatchId\}<button class="go-link" disabled=\{tournReplayDl\.busy\} onclick=\{downloadTournReplay\}/.test(snip));
chk('C2 加為好友：條件與原本相同（friendsBattleOn && friendsBattleTarget），三種狀態文字都在',
  /\{#if friendsBattleOn && friendsBattleTarget\}\s*<button class="go-link" onclick=\{addOpponentAsFriend\} disabled=\{friendReqState === 'busy' \|\| friendReqState === 'done'\}/.test(snip)
  && /\{#if friendReqState === 'idle'\}👥 加為好友\{:else if friendReqState === 'busy'\}⏳ 送出中…\{:else\}\{friendReqMsg\}\{\/if\}/.test(snip));
chk('C3 回首頁：錦標賽不給（原本錦標賽也沒有）', /\{#if !isTournament\}<a href="\{base\}\/" class="go-link">🏠 回首頁<\/a>\{\/if\}/.test(snip));
const notes = (snip.match(/<p class="go-note">/g) || []).length;
// （審查 P3）五條條件逐字、依序比對：v6.681「存失敗要照實說、存了才說已存」的意圖由這條接手
const NOTE_CONDS = [
  "{#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"go-note\">{tournReplayDl.msg}</p>",
  "{:else if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"go-note\">🎞️ 正在",
  "{:else if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"go-note\">⚠️ 沒能存到",
  "{:else if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"go-note\">🎞️ 已自動存到",
  "{:else if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"go-note\">🎞️ 本機對戰不會自動保存",
];
const flat = snip.replace(/\n\s*/g, '');
const pos = NOTE_CONDS.map((c) => flat.indexOf(c));
chk('C4 復盤狀態只顯示一行：錦標賽訊息→儲存中→失敗→已存→本機 五條逐字、依序、if-else 串起來', notes === 5 && pos.every((x, i) => x >= 0 && (i === 0 || x > pos[i - 1])), JSON.stringify(pos));
chk('C5 次要列一顆都沒有時（錦標賽測試房）整列不畫',
  /\{#if \(replayForThisGame && !isTReplay\) \|\| tournReplayMatchId \|\| \(friendsBattleOn && friendsBattleTarget\) \|\| !isTournament\}\s*<div class="go-extras">/.test(snip));

console.log('D 主要動作');
chk('D1 錦標賽只有「返回賽事大廳」', /<div class="lobby-btns go-main">\s*<button class="btn-primary" onclick=\{tLeaveMatch\}>🏆 返回賽事大廳<\/button>/.test(winModal));
chk('D2 線上：再來一局（積分賽不給）＋離開房間同一排；本機：再來一局',
  /\{:else if mode === 'online' \|\| roomCode\}\s*<div class="lobby-btns go-main">\s*\{#if !\(rkRoomCode && roomCode === rkRoomCode\)\}/.test(winModal)
  && /onclick=\{\(\) => \{ game = null; leaveOnlineGame\(\); \}\}>離開房間<\/button>/.test(winModal)
  && /\{:else\}\s*<div class="lobby-btns go-main">\s*<button class="btn-primary" onclick=\{\(\) => \{ game = null; \}\}>再來一局<\/button>\s*<\/div>/.test(winModal));
chk('D3 平手：線上只有離開房間、本機只有再來一局（回首頁移到次要列）',
  /<div class="lobby-btns go-main">\s*<button class="btn-secondary" onclick=\{\(\) => \{ game = null; leaveOnlineGame\(\); \}\}>離開房間<\/button>/.test(drawModal)
  && /<div class="lobby-btns go-main">\s*<button class="btn-primary" onclick=\{\(\) => \{ game = null; \}\}>再來一局<\/button>/.test(drawModal));

console.log('E 不重複、舊樣式拿掉');
// （設定視窗尾端另有一顆 v6.285 的「👥 好友」，那是另一個地方，不算）
chk('E1 結算視窗裡加為好友、回首頁都只在共用 snippet 出現一次（視窗本體沒有自己的一份）',
  count(snip, 'onclick={addOpponentAsFriend}') === 1 && count(winModal + drawModal, 'onclick={addOpponentAsFriend}') === 0
  && !/back-home-link/.test(G) && count(winModal + drawModal, 'href="{base}/"') === 0);
chk('E2 舊樣式 export-btns、replay-saved-note 拿掉', !/export-btns|replay-saved-note/.test(G));

console.log('F 真版面');
const chromium = pwChromium('v6.735');
const browser = chromium ? await pwLaunchWith(chromium, 'v6.735') : null;
if (!browser) console.log('  ENV-SKIP F（沒有可用的 Chromium）');
else {
  const css = cssOf(RAW).replace(/:global\(([^)]*)\)/g, '$1');
  const body = `<div class="gameover-modal"><div class="gameover-modal-header modal-drag-handle"><span class="gameover-modal-drag-hint">☰ 拖曳移動</span></div>
<div class="gameover-modal-body"><div class="gameover-icon lose">💔</div><h1 class="gameover-title lose">落敗</h1><p class="winner-text">對手名字很長很長 獲勝！</p><p class="muted">雪山派大弟子 沒有可上場的寶可夢</p>
<div class="lobby-btns go-main"><button class="btn-primary rematch-ready" id="m1">✓ 已準備（取消）</button><button class="btn-secondary" id="m2">離開房間</button></div>
<p class="muted rematch-hint">⏳ 等待對手也按下「再來一局」...</p>
<div class="go-extras"><button class="go-link" id="x1">🎞️ 下載復盤檔</button><button class="go-link" id="x2">👥 加為好友</button><a class="go-link" id="x3">🏠 回首頁</a></div>
<p class="go-note">🎞️ 已自動存到這台裝置的復盤紀錄（開始對戰 → 🎞️ 復盤）</p></div></div>`;
  try {
    for (const [w, h] of [[390, 844], [375, 667], [360, 740], [320, 568], [1366, 768]]) {
      const p = await browser.newPage({ viewport: { width: w, height: h } });
      await p.setContent(`<html data-theme="dark"><head><meta charset="utf-8"><style>${css}</style></head><body><div class="battle-root">${body}</div></body></html>`);
      const r = await p.evaluate(() => {
        const b = (id) => document.getElementById(id).getBoundingClientRect();
        const m = document.querySelector('.gameover-modal').getBoundingClientRect();
        return { m1: b('m1').top, m2: b('m2').top, x1: b('x1').top, x2: b('x2').top, x3: b('x3').top, mt: m.top, mb: m.bottom, ml: m.left, mr: m.right, vh: innerHeight, vw: innerWidth,
          noteFs: parseFloat(getComputedStyle(document.querySelector('.go-note')).fontSize),
          // （審查 P2）每顆按鈕的文字都不可以溢出按鈕
          overflow: [...document.querySelectorAll('.go-main button, .go-extras .go-link')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.id) };
      });
      chk(`F ${w}×${h}：主要兩顆同一排、次要三顆同一排（390 以下可換行）、按鈕文字不溢出、視窗不超出畫面、狀態列是小字`,
        r.overflow.length === 0 && Math.abs(r.m1 - r.m2) < 2 && (w < 390 || (Math.abs(r.x1 - r.x2) < 2 && Math.abs(r.x2 - r.x3) < 2)) /* 390 以下次要列可換兩行，但不可溢出（⭐Rule 40：CI 字型較寬，375 寬第三顆會換行；設計本來就允許換行，意圖＝不溢出、不超出畫面） */ && r.mt >= 0 && r.mb <= r.vh && r.ml >= 0 && r.mr <= r.vw && r.noteFs < 14, JSON.stringify(r));
      await p.close();
    }
  } catch (e) { chk('F 量測流程沒有拋錯', false, e?.message); }
  finally { await browser.close(); }
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
