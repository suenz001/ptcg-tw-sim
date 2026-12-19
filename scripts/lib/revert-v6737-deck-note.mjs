// v6.737 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.736）。
//   歷史守衛的還原鏈由新到舊：revert-v6736 先呼叫本檔，把 v6.737 的改動退回 v6.736。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertSV214IfPresent } from './revert-sv214-preset-editor.mjs';   // ⭐server v2.14（不 bump 前端版本）：還原鏈由新到舊，先退回 v6.737

export const V6737_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.737';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.737';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.736';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.737';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.737';\n",
    "\n */\nexport const VERSION = '6.736';\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n  .deck-name { font-weight: 600; }\n  /* ⭐v6.737 列表卡（沒有封面的卡、「我的投稿」）的比賽徽章與英數長牌組名也要能換行，不撐寬整頁 */\n  .row1 .badge { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }\n  .mine-card { overflow-wrap: anywhere; }\n  .row2 { display: flex; align-items: center; gap: 6px; font-size: .8rem; opacity: .75; margin-top: 4px; }\n",
  "pairs": [
   [
    "\n  .deck-name { font-weight: 600; }\n  /* ⭐v6.737 列表卡（沒有封面的卡、「我的投稿」）的比賽徽章與英數長牌組名也要能換行，不撐寬整頁 */\n  .row1 .badge { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }\n  .mine-card { overflow-wrap: anywhere; }\n  .row2 { display: flex; align-items: center; gap: 6px; font-size: .8rem; opacity: .75; margin-top: 4px; }\n",
    "\n  .deck-name { font-weight: 600; }\n  .row2 { display: flex; align-items: center; gap: 6px; font-size: .8rem; opacity: .75; margin-top: 4px; }\n"
   ],
   [
    "\n  .dot { opacity: .5; }\n  /* ⭐v6.737 列表（含「我的投稿」：它沒有包 .post-card-copy）的說明也要讓長網址斷行 */\n  .notes { margin: 6px 0 0; font-size: .82rem; opacity: .8; line-height: 1.5; overflow-wrap: anywhere; word-break: break-word; }\n\n",
    "\n  .dot { opacity: .5; }\n  .notes { margin: 6px 0 0; font-size: .82rem; opacity: .8; line-height: 1.5; }\n\n"
   ],
   [
    "\n    overflow-y: auto; padding: 16px 18px 18px;\n    overflow-x: hidden; /* ⭐v6.737 保險：任何內容超寬都不讓整個視窗左右滑 */\n    overscroll-behavior: contain; /* ⭐v6.457 捲到底不把整頁帶走 */\n",
    "\n    overflow-y: auto; padding: 16px 18px 18px;\n    overscroll-behavior: contain; /* ⭐v6.457 捲到底不把整頁帶走 */\n"
   ],
   [
    "\n  .modal-head { display: flex; align-items: center; gap: 12px; }\n  .modal-head h2 { margin: 0; font-size: 1.1rem; flex: 1; min-width: 0; overflow-wrap: anywhere; }\n  .close { background: transparent; border: none; font-size: 1.1rem; cursor: pointer; color: inherit; padding: 4px 8px; }\n  .meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .82rem; opacity: .8; margin: 6px 0 10px; }\n  /* ⭐v6.737 明細視窗不再左右捲 ⇒ 很長的比賽名稱徽章、作者名、牌組名（.modal-head h2 那條）要能換行（否則會被裁掉） */\n  .meta .badge, .meta .author { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }\n  /* ⭐v6.737 說明裡的長網址會把視窗撐寬、整個視窗可以左右滑（站長 2026-12-19 iPhone 截圖）⇒ 允許在任意位置斷行 */\n  .notes-full { font-size: .88rem; line-height: 1.6; background: rgba(128,128,128,.08); border-radius: 8px; padding: 8px 10px; margin: 0 0 12px; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }\n\n",
    "\n  .modal-head { display: flex; align-items: center; gap: 12px; }\n  .modal-head h2 { margin: 0; font-size: 1.1rem; flex: 1; }\n  .close { background: transparent; border: none; font-size: 1.1rem; cursor: pointer; color: inherit; padding: 4px 8px; }\n  .meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .82rem; opacity: .8; margin: 6px 0 10px; }\n  .notes-full { font-size: .88rem; line-height: 1.6; background: rgba(128,128,128,.08); border-radius: 8px; padding: 8px 10px; margin: 0 0 12px; white-space: pre-wrap; }\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n        <div class=\"log-body\">・例：長耳兔附有薄霧能量與富裕能量（都提供 1 個【無】能量）撤退時，以前會自動丟掉其中一張，現在會讓玩家自己選。<br>・同名的特殊能量、或同屬性的基本能量，照舊自動丟棄。<br>・熔蟻獸「滑燒火焰」擲出反面要丟能量時，同樣讓玩家自己選要丟哪幾張。<br>・撤退時如果身上的能量必須全部丟掉才夠，直接全部丟棄，不必再手動全選。<br>・卡片資料重新下載的小修正：剛好斷線時會更快再試一次。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n        <div class=\"log-body\">・例：長耳兔附有薄霧能量與富裕能量（都提供 1 個【無】能量）撤退時，以前會自動丟掉其中一張，現在會讓玩家自己選。<br>・同名的特殊能量、或同屬性的基本能量，照舊自動丟棄。<br>・熔蟻獸「滑燒火焰」擲出反面要丟能量時，同樣讓玩家自己選要丟哪幾張。<br>・撤退時如果身上的能量必須全部丟掉才夠，直接全部丟棄，不必再手動全選。<br>・卡片資料重新下載的小修正：剛好斷線時會更快再試一次。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.684\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.684\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n<div class=\"log-body\" data-ver=\"v6.683\">・例：長耳兔附有薄霧能量與富裕能量（都提供 1 個【無】能量）撤退時，以前會自動丟掉其中一張，現在會讓玩家自己選。<br>・同名的特殊能量、或同屬性的基本能量，照舊自動丟棄。<br>・熔蟻獸「滑燒火焰」擲出反面要丟能量時，同樣讓玩家自己選要丟哪幾張。<br>・撤退時如果身上的能量必須全部丟掉才夠，直接全部丟棄，不必再手動全選。<br>・卡片資料重新下載的小修正：剛好斷線時會更快再試一次。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.720\">\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n        <div class=\"log-body\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.683\">\n        <summary><span class=\"ver-badge\">v6.683</span> <b>撤退時可以選擇要丟棄哪一張特殊能量</b><br>身上附有兩種不同的特殊能量時，撤退會讓玩家選要丟哪一張，不會自動丟棄。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.737\n",
  "pairs": [
   [
    "6.737\n",
    "6.736\n"
   ]
  ]
 }
};

export function revertV6737IfPresent(path, source) {
  const edit = V6737_EDITS[path];
  let text = revertSV214IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6737 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
