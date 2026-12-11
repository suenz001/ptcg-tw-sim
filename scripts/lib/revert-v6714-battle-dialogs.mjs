// v6.714 歷史守衛的精確還原，逐區塊回到 v6.713（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6715IfPresent } from './revert-v6715-battle-dialogs.mjs';

export const V6714_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.714';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.713';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.714';\n",
   " */\nexport const VERSION = '6.713';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "      <div class=\"forfeit-actions\">\n        <button class=\"forfeit-cancel\" onclick={() => showForfeitConfirm = false}>再等等</button>\n        <button class=\"forfeit-confirm\" onclick={confirmClaimForfeit}>確定獲勝</button>\n",
   "      <div class=\"forfeit-actions\">\n        <button class=\"forfeit-confirm\" onclick={confirmClaimForfeit}>確定獲勝</button>\n"
  ],
  [
   "        <button class=\"forfeit-confirm\" onclick={confirmClaimForfeit}>確定獲勝</button>\n      </div>\n",
   "        <button class=\"forfeit-confirm\" onclick={confirmClaimForfeit}>確定獲勝</button>\n        <button class=\"forfeit-cancel\" onclick={() => showForfeitConfirm = false}>再等等</button>\n      </div>\n"
  ],
  [
   "        {:else}\n          <button class=\"btn-secondary\" onclick={() => notifyPromptDecline()}>不用了</button>\n          <button class=\"btn-primary\" onclick={() => notifyPromptAccept()}>開啟通知</button>\n",
   "        {:else}\n          <button class=\"btn-primary\" onclick={() => notifyPromptAccept()}>開啟通知</button>\n"
  ],
  [
   "          <button class=\"btn-primary\" onclick={() => notifyPromptAccept()}>開啟通知</button>\n        {/if}\n",
   "          <button class=\"btn-primary\" onclick={() => notifyPromptAccept()}>開啟通知</button>\n          <button class=\"btn-secondary\" onclick={() => notifyPromptDecline()}>不用了</button>\n        {/if}\n"
  ],
  [
   "          <div class=\"restart-proposal-actions\">\n            <button class=\"restart-btn-reject\" onclick={handleRejectOppRestart}>❌ 不用了</button>\n            <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 重新開局</button>\n",
   "          <div class=\"restart-proposal-actions\">\n            <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 重新開局</button>\n"
  ],
  [
   "            <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 重新開局</button>\n          </div>\n",
   "            <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 重新開局</button>\n            <button class=\"restart-btn-reject\" onclick={handleRejectOppRestart}>❌ 不用了</button>\n          </div>\n"
  ],
  [
   "        <div class=\"restart-proposal-actions\">\n          <button class=\"restart-btn-reject\" onclick={handleRejectOppRestart}>❌ 拒絕</button>\n          <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 同意</button>\n",
   "        <div class=\"restart-proposal-actions\">\n          <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 同意</button>\n"
  ],
  [
   "          <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 同意</button>\n        </div>\n",
   "          <button class=\"restart-btn-accept\" onclick={handleAcceptOppRestart}>✅ 同意</button>\n          <button class=\"restart-btn-reject\" onclick={handleRejectOppRestart}>❌ 拒絕</button>\n        </div>\n"
  ],
  [
   "        <div class=\"restart-proposal-actions\">\n          <button class=\"restart-btn-reject\" onclick={handleRejectOppReturnRoom}>❌ 拒絕</button>\n          <button class=\"restart-btn-accept\" onclick={handleAcceptOppReturnRoom}>✅ 同意</button>\n",
   "        <div class=\"restart-proposal-actions\">\n          <button class=\"restart-btn-accept\" onclick={handleAcceptOppReturnRoom}>✅ 同意</button>\n"
  ],
  [
   "          <button class=\"restart-btn-accept\" onclick={handleAcceptOppReturnRoom}>✅ 同意</button>\n        </div>\n",
   "          <button class=\"restart-btn-accept\" onclick={handleAcceptOppReturnRoom}>✅ 同意</button>\n          <button class=\"restart-btn-reject\" onclick={handleRejectOppReturnRoom}>❌ 拒絕</button>\n        </div>\n"
  ],
  [
   "        <div class=\"undo-modal-btns\">\n          <button class=\"btn-secondary undo-reject-btn\" onclick={handleRejectUndo}>✗ 拒絕</button>\n          <button class=\"btn-primary undo-agree-btn\" onclick={handleAgreeUndo}>✓ 同意悔棋</button>\n",
   "        <div class=\"undo-modal-btns\">\n          <button class=\"btn-primary undo-agree-btn\" onclick={handleAgreeUndo}>✓ 同意悔棋</button>\n"
  ],
  [
   "          <button class=\"btn-primary undo-agree-btn\" onclick={handleAgreeUndo}>✓ 同意悔棋</button>\n        </div>\n",
   "          <button class=\"btn-primary undo-agree-btn\" onclick={handleAgreeUndo}>✓ 同意悔棋</button>\n          <button class=\"btn-secondary undo-reject-btn\" onclick={handleRejectUndo}>✗ 拒絕</button>\n        </div>\n"
  ],
  [
   "  /* <<< v6470-fable-ipad */\n  /* >>> v6714-battle-tokens */\n  /* ⭐v6.714 對戰頁色票（站長 2026-12-11 裁定：視窗配色跟著版面走；網站淺色／深色主題不影響牌桌上的視窗）。\n     ・唯一來源：下面兩組 --bt-*。新版桌墊（.playmat.layout-blue）＝深藍；其他版面（經典、tabletop、fable，牌桌都是墨綠）＝墨綠。\n     ・掛在 html 上（不是 .battle-root）：結束回合確認、個人計時這些元件不在 .battle-root 裡面，也要讀得到。\n     ・值沿用 v6.449 選擇視窗已定案的兩套配色（墨綠＝原本的 .selection-modal；深藍＝藍桌墊第 13 節）。\n     ・決定型視窗（宣告棄權、重新開局／返回房間提議、悔棋請求、賽事通知）共用同一個外觀：S 480 寬、按鈕等寬、次要在左主要在右。 */\n  :global(html){\n    --bt-surface:#1a2a1a; --bt-surface-2:#223a22; --bt-border:#4a8a4a; --bt-border-w:1px;\n    --bt-text:#f0f0f0; --bt-title:#ffffff; --bt-muted:#aebfae; --bt-accent:#fbbf24;\n    --bt-primary:#2a7a2a; --bt-primary-hover:#3a9a3a; --bt-primary-border:#2a7a2a; --bt-primary-text:#ffffff;\n    --bt-secondary:#2a3a5a; --bt-secondary-hover:#34487a; --bt-secondary-border:#4a5a8a; --bt-secondary-text:#ccddff;\n    --bt-danger:#c62828; --bt-danger-hover:#dc3a3a; --bt-danger-text:#ffffff;\n    --bt-btn-radius:6px; --bt-radius:12px; --bt-scrim:rgba(0,0,0,.82); --bt-shadow:0 8px 32px rgba(0,0,0,.6);\n    --bt-glow:rgba(90,170,90,.5); --bt-focus:#9fe09f;\n  }\n  :global(html:has(.playmat.layout-blue)){\n    --bt-surface:#0f2250; --bt-surface-2:#14306f; --bt-border:rgba(255,255,255,.55); --bt-border-w:1.5px;\n    --bt-text:#eef3ff; --bt-title:#ffffff; --bt-muted:#cfe0ff;\n    --bt-primary:#2f9e6e; --bt-primary-hover:#38b27d; --bt-primary-border:#9ff0c9; --bt-primary-text:#ffffff;\n    --bt-secondary:rgba(255,255,255,.1); --bt-secondary-hover:rgba(255,255,255,.2); --bt-secondary-border:rgba(255,255,255,.62); --bt-secondary-text:#ffffff;\n    --bt-danger:#d93636; --bt-danger-hover:#ea4a4a;\n    --bt-btn-radius:999px; --bt-shadow:0 18px 50px rgba(0,0,0,.6); --bt-glow:rgba(122,164,255,.45); --bt-focus:#ffd83d;\n  }\n  /* 決定型視窗：遮罩 */\n  .forfeit-modal-backdrop,\n  .restart-proposal-overlay,\n  .notify-prompt-overlay,\n  .undo-modal-overlay{ background:var(--bt-scrim); }\n  /* 決定型視窗：外框（S 480；手機兩側各留 16px） */\n  .forfeit-modal,\n  .restart-proposal-modal,\n  .notify-prompt-modal,\n  .undo-request-modal{\n    box-sizing:border-box; width:min(480px, calc(100vw - 32px)); min-width:0; max-width:none;\n    padding:20px 22px; text-align:left; color:var(--bt-text);\n    background:var(--bt-surface); border:var(--bt-border-w) solid var(--bt-border); border-radius:var(--bt-radius);\n    box-shadow:var(--bt-shadow);\n  }\n  .forfeit-title,\n  .restart-proposal-modal h3,\n  .notify-prompt-modal h3,\n  .undo-request-modal h3{ margin:0 0 10px; font-size:18px; color:var(--bt-title); }\n  .forfeit-desc,\n  .notify-prompt-modal .muted,\n  .undo-request-modal .muted{ color:var(--bt-muted); }\n  .restart-countdown-text{ color:var(--bt-accent); }\n  .undo-action-desc{ background:rgba(255,255,255,.06); border-left-color:var(--bt-accent); }\n  .undo-action-desc b{ color:var(--bt-accent); }\n  /* 決定型視窗：按鈕列（等寬、次要在左、主要在右；順序由標記決定，不用 order 倒排 ⇒ 鍵盤 Tab 順序與畫面一致） */\n  .forfeit-actions,\n  .restart-proposal-actions,\n  .notify-prompt-btns,\n  .undo-modal-btns{ display:flex; flex-wrap:wrap; gap:10px; justify-content:stretch; margin-top:16px; }\n  .forfeit-actions > button,\n  .restart-proposal-actions > button,\n  .notify-prompt-btns > button,\n  .undo-modal-btns > button{\n    flex:1 1 120px; min-height:44px; order:0; margin:0; padding:.55rem 1rem; box-sizing:border-box;\n    font-size:1rem; font-weight:600; cursor:pointer; border-radius:var(--bt-btn-radius);\n    background:var(--bt-secondary); color:var(--bt-secondary-text); border:1px solid var(--bt-secondary-border);\n  }\n  .forfeit-actions > button:hover:not(:disabled),\n  .restart-proposal-actions > button:hover:not(:disabled),\n  .notify-prompt-btns > button:hover:not(:disabled),\n  .undo-modal-btns > button:hover:not(:disabled){ background:var(--bt-secondary-hover); }\n  .restart-proposal-actions > .restart-btn-accept,\n  .notify-prompt-btns > .btn-primary,\n  .undo-modal-btns > .undo-agree-btn{ background:var(--bt-primary); color:var(--bt-primary-text); border-color:var(--bt-primary-border); }\n  .restart-proposal-actions > .restart-btn-accept:hover:not(:disabled),\n  .notify-prompt-btns > .btn-primary:hover:not(:disabled),\n  .undo-modal-btns > .undo-agree-btn:hover:not(:disabled){ background:var(--bt-primary-hover); }\n  .forfeit-actions > .forfeit-confirm{ background:var(--bt-danger); color:var(--bt-danger-text); border-color:var(--bt-danger); }\n  .forfeit-actions > .forfeit-confirm:hover:not(:disabled){ background:var(--bt-danger-hover); }\n  .forfeit-actions > button:focus-visible,\n  .restart-proposal-actions > button:focus-visible,\n  .notify-prompt-btns > button:focus-visible,\n  .undo-modal-btns > button:focus-visible{ outline:2px solid var(--bt-focus); outline-offset:2px; }\n  /* 勝負／平手視窗：外框與按鈕跟著色票（勝負的金色字與圖示不變） */\n  .gameover-modal{ background:var(--bt-surface); border:var(--bt-border-w) solid var(--bt-border); box-shadow:var(--bt-shadow), 0 0 0 1px rgba(255,212,74,.2); }\n  .gameover-modal-header{ background:var(--bt-surface-2); border-bottom-color:var(--bt-border); }\n  .gameover-modal-body{ color:var(--bt-text); }\n  .gameover-modal-body .lobby-btns > .btn-primary{ background:var(--bt-primary); color:var(--bt-primary-text); border:1px solid var(--bt-primary-border); border-radius:var(--bt-btn-radius); }\n  .gameover-modal-body .lobby-btns > .btn-primary:hover:not(:disabled){ background:var(--bt-primary-hover); }\n  /* 「✓ 已準備」維持跟一般主要鈕分得出來（審查 P3-1：上一條特異度較高，會把舊的 .btn-primary.rematch-ready 蓋掉） */\n  .gameover-modal-body .lobby-btns > .btn-primary.rematch-ready{ background:#2a8a3a; border-color:#3aaa4a; box-shadow:inset 0 0 0 2px rgba(255,255,255,.35); }\n  .gameover-modal-body .lobby-btns > .btn-primary.rematch-ready:hover:not(:disabled){ background:#3a9a4a; }\n  .gameover-modal-body .lobby-btns > .btn-secondary{ background:var(--bt-secondary); color:var(--bt-secondary-text); border:1px solid var(--bt-secondary-border); border-radius:var(--bt-btn-radius); }\n  .gameover-modal-body .lobby-btns > .btn-secondary:hover:not(:disabled){ background:var(--bt-secondary-hover); }\n  /* 擲硬幣決定先後：跟著色票；寬度不再超出手機畫面（原本 content-box＋min-width 360＋左右內距 56 ⇒ 476px，比 390 寬的手機還寬） */\n  .coin-flip-box{\n    box-sizing:border-box; min-width:min(360px, calc(100vw - 32px)); max-width:calc(100vw - 32px);\n    padding:clamp(1.5rem, 6vw, 2.5rem) clamp(1.25rem, 8vw, 3.5rem);\n    background:var(--bt-surface); border:2px solid var(--bt-border); border-radius:16px; box-shadow:0 0 60px var(--bt-glow);\n  }\n  /* 沒有空格的長英文名字也要換行，不可撐出框外（審查 P3-2） */\n  .coin-flip-box .coin-text,\n  .coin-flip-box .coin-sub{ max-width:100%; overflow-wrap:anywhere; }\n  /* 重新開局／返回房間提議：外層同時是 .zoom-overlay，後面那條 .zoom-overlay 規則（靠上對齊、層級 200）把它貼到頂端（審查 P3-4）\n     ⇒ 跟其他決定型視窗一樣置中；層級 10000（與賽事通知、悔棋請求同層）：\n     對手「認輸並提議重新開局」時勝負視窗（9999）同時出現，提議必須蓋在它上面，否則兩顆鈕都點不到（複審 P1） */\n  .zoom-overlay.restart-proposal-overlay{ align-items:center; z-index:10000; }\n  /* <<< v6714-battle-tokens */\n</style>\n",
   "  /* <<< v6470-fable-ipad */\n</style>\n"
  ]
 ],
 "src/routes/game/EndTurnConfirmation.svelte": [
  [
   "    padding: 20px;\n    border: var(--bt-border-w, 1px) solid var(--bt-border, #4a8a4a);\n    border-radius: var(--bt-radius, 12px);\n    color: var(--bt-text, #f0f0f0);\n    background: var(--bt-surface, #1a2a1a);\n    box-shadow: var(--bt-shadow, 0 8px 32px rgba(0,0,0,.6));\n    overflow: auto;\n",
   "    padding: 20px;\n    border: 1px solid var(--ui-border, #75817d);\n    border-radius: 12px;\n    color: var(--ui-text, #202622);\n    background: var(--ui-bg-elev, #fff);\n    overflow: auto;\n"
  ],
  [
   "  dialog::backdrop { background: rgb(0 0 0 / 65%); }\n  /* ⭐v6.714 對戰頁色票（--bt-*，唯一來源在 game/+page.svelte 的 v6714-battle-tokens）：跟著牌桌版面，不跟網站主題 */\n  h2 { margin: 0; font-size: 18px; color: var(--bt-title, #fff); }\n  p { margin: 8px 0 18px; color: var(--bt-muted, #aebfae); }\n  .actions { display: flex; flex-wrap: wrap; gap: 8px; }\n",
   "  dialog::backdrop { background: rgb(0 0 0 / 65%); }\n  h2 { margin: 0; font-size: 1.125rem; }\n  p { margin: 8px 0 18px; }\n  .actions { display: flex; flex-wrap: wrap; gap: 8px; }\n"
  ],
  [
   "    padding: 6px 8px;\n    border: 1px solid var(--bt-secondary-border, #4a5a8a);\n    border-radius: var(--bt-btn-radius, 6px);\n    color: var(--bt-secondary-text, #ccddff);\n    background: var(--bt-secondary, #2a3a5a);\n    font: inherit;\n",
   "    padding: 6px 8px;\n    border: 1px solid var(--ui-border, #75817d);\n    border-radius: 8px;\n    color: var(--ui-text, #202622);\n    background: var(--ui-bg, #fff);\n    font: inherit;\n"
  ],
  [
   "    font: inherit;\n    font-weight: 600;\n    cursor: pointer;\n",
   "    font: inherit;\n    cursor: pointer;\n"
  ],
  [
   "  }\n  button:hover:not(:disabled) { background: var(--bt-secondary-hover, #34487a); }\n  .confirm { color: var(--bt-primary-text, #fff); background: var(--bt-primary, #2a7a2a); border-color: var(--bt-primary-border, #2a7a2a); }\n  .confirm:hover:not(:disabled) { background: var(--bt-primary-hover, #3a9a3a); }\n  button:focus-visible { outline: 2px solid var(--bt-focus, #9fe09f); outline-offset: 2px; }\n  button:disabled { opacity: .55; cursor: default; }\n",
   "  }\n  .confirm { color: var(--ui-accent-contrast, #fff); background: var(--ui-accent, #1a6046); }\n  button:focus-visible { outline: 2px solid var(--ui-accent, #1a6046); outline-offset: 2px; }\n  button:disabled { opacity: .55; cursor: default; }\n"
  ]
 ],
 "src/routes/game/PlayerClockNotice.svelte": [
  [
   "  .clock-notice { position:fixed; right:12px; top:calc(var(--safe-top, 0px) + 172px); z-index:10010;\n    width:210px; max-width:62vw; border:2px solid var(--bt-border, #55725d); border-radius:12px; background:var(--bt-surface, #15271e);\n    color:#fff; box-shadow:0 3px 14px #0006; text-align:center; pointer-events:none; padding:0 8px 8px; }\n",
   "  .clock-notice { position:fixed; right:12px; top:calc(var(--safe-top, 0px) + 172px); z-index:10010;\n    width:210px; max-width:62vw; border:2px solid #55725d; border-radius:12px; background:#15271e;\n    color:#fff; box-shadow:0 3px 14px #0006; text-align:center; pointer-events:none; padding:0 8px 8px; }\n"
  ],
  [
   "  .clock-fab { position:fixed; right:calc(12px + var(--safe-right, 0px)); top:calc(var(--safe-top, 0px) + 172px); z-index:10010;\n    width:54px; height:54px; border-radius:50%; border:2px solid var(--bt-border, #55725d); background:var(--bt-surface, #15271e); color:#fff;\n    box-shadow:0 4px 12px rgba(0,0,0,.4); display:flex; align-items:center; justify-content:center;\n",
   "  .clock-fab { position:fixed; right:calc(12px + var(--safe-right, 0px)); top:calc(var(--safe-top, 0px) + 172px); z-index:10010;\n    width:54px; height:54px; border-radius:50%; border:2px solid #55725d; background:#15271e; color:#fff;\n    box-shadow:0 4px 12px rgba(0,0,0,.4); display:flex; align-items:center; justify-content:center;\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.714\n",
   "6.713\n"
  ]
 ]
};

export function revertV6714IfPresent(path, source) {
  let text = revertV6715IfPresent(path, normEol(String(source)));   // ⭐v6.715 由新到舊：先還原 v6.715
  const pairs = V6714_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6714 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
