// v6.736 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.735）。
//   歷史守衛的還原鏈由新到舊：revert-v6732 先呼叫本檔，把 v6.736 的改動退回 v6.735。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6737IfPresent } from './revert-v6737-deck-note.mjs';   // ⭐v6.737：還原鏈由新到舊，先退回 v6.736

export const V6736_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.736';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.736';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.735';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/account/AccountPanelHost.svelte": {
  "marker": "\n  import { afterNavigate, replaceState } from '$app/navigation';\n  // ⭐v6.736 用 body:false 模式（不鎖 body，iOS Safari 才不會整頁往上跳）；開著時底部選單（.sbn）與頂端列（.stb，iPad 橫向會露出來）上的拖曳也擋\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n",
  "pairs": [
   [
    "\n  import { afterNavigate, replaceState } from '$app/navigation';\n  // ⭐v6.736 用 body:false 模式（不鎖 body，iOS Safari 才不會整頁往上跳）；開著時底部選單（.sbn）與頂端列（.stb，iPad 橫向會露出來）上的拖曳也擋\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n",
    "\n  import { afterNavigate, replaceState } from '$app/navigation';\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n"
   ],
   [
    "\n{#if panel && content}\n  <div class=\"aph-wrap\" use:pageScrollLock={{ body: false, alsoBlock: '.sbn, .stb' }}>\n  <button class=\"aph-dim\" data-scroll-outside type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號面板\" onclick={close}></button>\n  <section class=\"aph\" role=\"dialog\" aria-modal=\"false\" aria-label={TITLES[panel]}>\n    <header class=\"aph-head\">\n",
    "\n{#if panel && content}\n  <button class=\"aph-dim\" type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號面板\" onclick={close}></button>\n  <section class=\"aph\" role=\"dialog\" aria-modal=\"false\" aria-label={TITLES[panel]} use:pageScrollLock>\n    <header class=\"aph-head\">\n"
   ],
   [
    "\n  </section>\n  </div>\n{/if}\n",
    "\n  </section>\n{/if}\n"
   ],
   [
    "\n<style>\n  .aph-dim { position: fixed; inset: 0; z-index: 44; background: rgba(0, 0, 0, .28); border: 0; padding: 0; margin: 0; cursor: default; touch-action: none; }\n  .aph { position: fixed; z-index: 45; display: flex; flex-direction: column; background: var(--ui-bg, #f3f6f4); color: var(--ui-text, #1d2b22);\n    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }\n  /* ⭐v6.736 遮罩與頁首都捲不動：touch-action:none 兜底（iOS 快速起手時 JS 擋板可能來不及） */\n  .aph-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--ui-border, #d5ddd8);\n    background: var(--ui-bg-elev, #fff); flex: none; touch-action: none; }\n  .aph-title { font-size: 16px; }\n",
    "\n<style>\n  .aph-dim { position: fixed; inset: 0; z-index: 44; background: rgba(0, 0, 0, .28); border: 0; padding: 0; margin: 0; cursor: default; }\n  .aph { position: fixed; z-index: 45; display: flex; flex-direction: column; background: var(--ui-bg, #f3f6f4); color: var(--ui-text, #1d2b22);\n    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }\n  .aph-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--ui-border, #d5ddd8);\n    background: var(--ui-bg-elev, #fff); flex: none; }\n  .aph-title { font-size: 16px; }\n"
   ]
  ]
 },
 "src/lib/account/SiteAccount.svelte": {
  "marker": "\n  import type { UiTheme } from '$lib/site-theme';\n  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n\n",
  "pairs": [
   [
    "\n  import type { UiTheme } from '$lib/site-theme';\n  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n\n",
    "\n  import type { UiTheme } from '$lib/site-theme';\n  import { pageScrollLock } from '$lib/page-scroll-lock';   // 手機選單開著時背景不捲動（v6.457 規則）\n\n"
   ],
   [
    "\n    {#if open}\n      <div class=\"sa-portal\" use:toBody use:pageScrollLock={{ body: false }}>\n        <button class=\"sa-dim\" data-scroll-outside type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號選單\" onclick={closeMenu}></button>\n        <div class=\"sa-menu sa-sheet\" role=\"menu\" aria-label=\"帳號\" bind:this={menuEl}>{@render menuBody()}</div>\n      </div>\n",
    "\n    {#if open}\n      <div class=\"sa-portal\" use:toBody>\n        <button class=\"sa-dim\" type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號選單\" onclick={closeMenu}></button>\n        <div class=\"sa-menu sa-sheet\" role=\"menu\" aria-label=\"帳號\" bind:this={menuEl} use:pageScrollLock>{@render menuBody()}</div>\n      </div>\n"
   ],
   [
    "\n  /* 手機選單在 body 底下（toBody）：高於帳號面板（45）、低於各頁彈出視窗（≥100） */\n  .sa-dim { position: fixed; inset: 0; z-index: 61; background: rgba(0, 0, 0, .35); border: 0; padding: 0; margin: 0; cursor: default; touch-action: none; }\n  .sa-sheet { position: fixed; left: 0; right: 0; top: auto; width: auto; z-index: 62; overscroll-behavior: contain;\n",
    "\n  /* 手機選單在 body 底下（toBody）：高於帳號面板（45）、低於各頁彈出視窗（≥100） */\n  .sa-dim { position: fixed; inset: 0; z-index: 61; background: rgba(0, 0, 0, .35); border: 0; padding: 0; margin: 0; cursor: default; }\n  .sa-sheet { position: fixed; left: 0; right: 0; top: auto; width: auto; z-index: 62; overscroll-behavior: contain;\n"
   ]
  ]
 },
 "src/lib/auth/GoogleAuthButton.svelte": {
  "marker": "\n{#if dialog}\n  <dialog class=\"google-dialog\" aria-label={dialog === 'link' ? '確認綁定 Google' : '解除 Google 綁定'} use:mountDialog use:pageScrollLock={{ body: false }} oncancel={cancelDialog}>\n    <div class=\"google-dialog-panel\">\n",
  "pairs": [
   [
    "\n{#if dialog}\n  <dialog class=\"google-dialog\" aria-label={dialog === 'link' ? '確認綁定 Google' : '解除 Google 綁定'} use:mountDialog use:pageScrollLock={{ body: false }} oncancel={cancelDialog}>\n    <div class=\"google-dialog-panel\">\n",
    "\n{#if dialog}\n  <dialog class=\"google-dialog\" aria-label={dialog === 'link' ? '確認綁定 Google' : '解除 Google 綁定'} use:mountDialog use:pageScrollLock oncancel={cancelDialog}>\n    <div class=\"google-dialog-panel\">\n"
   ]
  ]
 },
 "src/lib/page-scroll-lock.ts": {
  "marker": "\n */\n// >>> v6736-touch-guard\n/**\n * ⭐v6.736 觸控拖曳判準（不改 body 的模式用；純函式，守衛直接驗）：這一下 touchmove 要不要擋掉。\n *   起因：v6.457 的 body 鎖在 iOS Safari 會讓收起的工具列展開，整頁與固定在底部的選單一起往上跳（站長 2026-12-19 截圖）。\n *   ・滑桿上拖動 ⇒ 不擋；文字類輸入框只在橫向為主（移游標、選字）時不擋\n *   ・位移還很小（兩軸都 < 6px）⇒ 不擋，等方向明確再判斷（iOS 約 10px 才開始捲動，之前的 touchmove 都還能擋）\n *   ・只看主要方向：橫向要明顯為主（|dx| > 2|dy|）才只問橫向，其餘一律問直向 ⇒ 斜著起手不會把直向捲動整個擋掉\n *   ・遮罩本身與 data-scroll-outside 也擋（觸控時拖遮罩就是要捲背景，正是要擋的）\n *   ・祖先還捲得動（與滾輪判準同一份 anyAncestorCanScroll）⇒ 不擋，讓它自己捲\n */\nexport function shouldBlockTouchMove(overlay: Element, target: Element | null, dx: number, dy: number): boolean {\n  if (!target) return false;\n  const near = (sel: string) => typeof target.closest === 'function' && !!target.closest(sel);\n  if (near('input[type=\"range\"]')) return false;   // 滑桿：任何方向都放行\n  const ax = Math.abs(dx), ay = Math.abs(dy);\n  if (ax < 6 && ay < 6) return false;   // 方向還不明確（iOS 約 10px 才開始捲，這之前擋都來得及）\n  const horizontal = ax > ay * 2;       // 橫向要明顯為主才算橫向，斜著起手一律當直向\n  // 文字類輸入框：只在橫向為主（移游標、選字）時放行；直向照樣走祖先判準（textarea 自己捲得動時本來就會放行）\n  if (horizontal && near('input, textarea, select, [contenteditable]:not([contenteditable=\"false\"])')) return false;\n  return horizontal ? !anyAncestorCanScroll(overlay, target, dx, 0) : !anyAncestorCanScroll(overlay, target, 0, dy);\n}\n\n/** 從 target 往上到 overlay（不含）之間，有沒有元素往 (dx, dy) 還捲得動。滾輪與觸控兩個判準共用這一份。 */\nfunction anyAncestorCanScroll(overlay: Element, target: Element, dx: number, dy: number): boolean {\n  for (let el: Element | null = target; el && el !== overlay; el = el.parentElement) {\n    if (canScrollToward(el, dx, dy)) return true;\n  }\n  return false;\n}\n// <<< v6736-touch-guard\nexport function shouldBlockWheel(overlay: Element, target: Element | null, dx: number, dy: number, ctrlKey = false): boolean {\n",
  "pairs": [
   [
    "\n */\n// >>> v6736-touch-guard\n/**\n * ⭐v6.736 觸控拖曳判準（不改 body 的模式用；純函式，守衛直接驗）：這一下 touchmove 要不要擋掉。\n *   起因：v6.457 的 body 鎖在 iOS Safari 會讓收起的工具列展開，整頁與固定在底部的選單一起往上跳（站長 2026-12-19 截圖）。\n *   ・滑桿上拖動 ⇒ 不擋；文字類輸入框只在橫向為主（移游標、選字）時不擋\n *   ・位移還很小（兩軸都 < 6px）⇒ 不擋，等方向明確再判斷（iOS 約 10px 才開始捲動，之前的 touchmove 都還能擋）\n *   ・只看主要方向：橫向要明顯為主（|dx| > 2|dy|）才只問橫向，其餘一律問直向 ⇒ 斜著起手不會把直向捲動整個擋掉\n *   ・遮罩本身與 data-scroll-outside 也擋（觸控時拖遮罩就是要捲背景，正是要擋的）\n *   ・祖先還捲得動（與滾輪判準同一份 anyAncestorCanScroll）⇒ 不擋，讓它自己捲\n */\nexport function shouldBlockTouchMove(overlay: Element, target: Element | null, dx: number, dy: number): boolean {\n  if (!target) return false;\n  const near = (sel: string) => typeof target.closest === 'function' && !!target.closest(sel);\n  if (near('input[type=\"range\"]')) return false;   // 滑桿：任何方向都放行\n  const ax = Math.abs(dx), ay = Math.abs(dy);\n  if (ax < 6 && ay < 6) return false;   // 方向還不明確（iOS 約 10px 才開始捲，這之前擋都來得及）\n  const horizontal = ax > ay * 2;       // 橫向要明顯為主才算橫向，斜著起手一律當直向\n  // 文字類輸入框：只在橫向為主（移游標、選字）時放行；直向照樣走祖先判準（textarea 自己捲得動時本來就會放行）\n  if (horizontal && near('input, textarea, select, [contenteditable]:not([contenteditable=\"false\"])')) return false;\n  return horizontal ? !anyAncestorCanScroll(overlay, target, dx, 0) : !anyAncestorCanScroll(overlay, target, 0, dy);\n}\n\n/** 從 target 往上到 overlay（不含）之間，有沒有元素往 (dx, dy) 還捲得動。滾輪與觸控兩個判準共用這一份。 */\nfunction anyAncestorCanScroll(overlay: Element, target: Element, dx: number, dy: number): boolean {\n  for (let el: Element | null = target; el && el !== overlay; el = el.parentElement) {\n    if (canScrollToward(el, dx, dy)) return true;\n  }\n  return false;\n}\n// <<< v6736-touch-guard\nexport function shouldBlockWheel(overlay: Element, target: Element | null, dx: number, dy: number, ctrlKey = false): boolean {\n",
    "\n */\nexport function shouldBlockWheel(overlay: Element, target: Element | null, dx: number, dy: number, ctrlKey = false): boolean {\n"
   ],
   [
    "\n  if (target === overlay || target.closest('[data-scroll-outside]')) return false;\n  return !anyAncestorCanScroll(overlay, target, dx, dy);\n}\n\n// >>> v6736-touch-guard\n/**\n * ⭐v6.736 選項：\n *   body: false ⇒ 不動 body／html（不鎖整頁），改在節點上攔觸控拖曳（shouldBlockTouchMove）；桌機滾輪擋板與關閉後還焦點照舊。\n *     給 iOS 上會跳動的地方用（帳號選單、帳號面板、從那裡打開的視窗）。\n *   alsoBlock：開著時另外擋掉落在這些元素（CSS 選擇器）上的觸控拖曳，例：帳號面板開著時的底部選單（.sbn）不在遮罩裡。\n */\nexport interface PageScrollLockOptions { body?: boolean; alsoBlock?: string }\n// <<< v6736-touch-guard\n\n/** Svelte action：掛在彈出視窗的遮罩上。 */\nexport function pageScrollLock(node: HTMLElement, opts?: PageScrollLockOptions) {\n  // >>> v6736-touch-guard\n  const keepBody = opts?.body === false;\n  const release = keepBody ? () => {} : lockPageScroll();\n  let tx = 0, ty = 0;\n  const onTouchStart = (e: TouchEvent) => { const t = e.touches[0]; if (t) { tx = t.clientX; ty = t.clientY; } };\n  const onTouchMove = (e: TouchEvent) => {\n    if (e.touches.length !== 1 || !e.cancelable) return;   // 雙指縮放不擋；已經開始捲動（不可取消）也不管\n    const t = e.touches[0];\n    // 手指往上拖 ＝ 內容要往下捲（dy > 0）\n    if (shouldBlockTouchMove(node, e.target as Element | null, tx - t.clientX, ty - t.clientY)) e.preventDefault();\n  };\n  const onOutsideMove = (e: TouchEvent) => {\n    const el = e.target as Element | null;\n    if (opts?.alsoBlock && e.cancelable && el && typeof el.closest === 'function' && el.closest(opts.alsoBlock) && !node.contains(el)) e.preventDefault();\n  };\n  if (keepBody && typeof window !== 'undefined') {\n    node.addEventListener('touchstart', onTouchStart, { passive: true });\n    node.addEventListener('touchmove', onTouchMove, { passive: false });\n    if (opts?.alsoBlock) document.addEventListener('touchmove', onOutsideMove, { passive: false });\n  }\n  // <<< v6736-touch-guard\n  // ⭐v6.487 可及性：記下打開視窗前的焦點（通常是剛按的那顆按鈕），視窗關掉時還給它 ⇒ 鍵盤使用者不會被丟回頁面最上方。\n",
    "\n  if (target === overlay || target.closest('[data-scroll-outside]')) return false;\n  for (let el: Element | null = target; el && el !== overlay; el = el.parentElement) {\n    if (canScrollToward(el, dx, dy)) return false;\n  }\n  return true;\n}\n\n/** Svelte action：掛在彈出視窗的遮罩上。 */\nexport function pageScrollLock(node: HTMLElement) {\n  const release = lockPageScroll();\n  // ⭐v6.487 可及性：記下打開視窗前的焦點（通常是剛按的那顆按鈕），視窗關掉時還給它 ⇒ 鍵盤使用者不會被丟回頁面最上方。\n"
   ],
   [
    "\n      if (onWheel) node.removeEventListener('wheel', onWheel);\n      // >>> v6736-touch-guard\n      if (keepBody && typeof window !== 'undefined') {\n        node.removeEventListener('touchstart', onTouchStart);\n        node.removeEventListener('touchmove', onTouchMove);\n        if (opts?.alsoBlock) document.removeEventListener('touchmove', onOutsideMove);\n      }\n      // <<< v6736-touch-guard\n      restoreFocusAfterModal(prevFocus, node);\n",
    "\n      if (onWheel) node.removeEventListener('wheel', onWheel);\n      restoreFocusAfterModal(prevFocus, node);\n"
   ]
  ]
 },
 "src/lib/profile/PlayerProfileModal.svelte": {
  "marker": "\n  <div\n    use:pageScrollLock={{ body: false }}\n    class=\"ppm-backdrop\"\n",
  "pairs": [
   [
    "\n  <div\n    use:pageScrollLock={{ body: false }}\n    class=\"ppm-backdrop\"\n",
    "\n  <div\n    use:pageScrollLock\n    class=\"ppm-backdrop\"\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.736';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.736';\n",
    "\n */\nexport const VERSION = '6.735';\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n        <div class=\"log-body\">・網站更新的那幾分鐘內進站的玩家，瀏覽器可能把舊的卡片資料當成新版存起來，之後對手出新卡就會顯示空白、HP 0/0、無法出招，連按「更新網站」也沒用。<br>・現在每次載入卡片資料都會核對內容，不對就自動繞過暫存重新下載，並把正確的資料存回去。<br>・卡牌資料庫頁也一起套用。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n        <div class=\"log-body\">・網站更新的那幾分鐘內進站的玩家，瀏覽器可能把舊的卡片資料當成新版存起來，之後對手出新卡就會顯示空白、HP 0/0、無法出招，連按「更新網站」也沒用。<br>・現在每次載入卡片資料都會核對內容，不對就自動繞過暫存重新下載，並把正確的資料存回去。<br>・卡牌資料庫頁也一起套用。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.683\">・例：長耳兔附有薄霧能量與富裕能量（都提供 1 個【無】能量）撤退時，以前會自動丟掉其中一張，現在會讓玩家自己選。<br>・同名的特殊能量、或同屬性的基本能量，照舊自動丟棄。<br>・熔蟻獸「滑燒火焰」擲出反面要丟能量時，同樣讓玩家自己選要丟哪幾張。<br>・撤退時如果身上的能量必須全部丟掉才夠，直接全部丟棄，不必再手動全選。<br>・卡片資料重新下載的小修正：剛好斷線時會更快再試一次。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.683\">・例：長耳兔附有薄霧能量與富裕能量（都提供 1 個【無】能量）撤退時，以前會自動丟掉其中一張，現在會讓玩家自己選。<br>・同名的特殊能量、或同屬性的基本能量，照舊自動丟棄。<br>・熔蟻獸「滑燒火焰」擲出反面要丟能量時，同樣讓玩家自己選要丟哪幾張。<br>・撤退時如果身上的能量必須全部丟掉才夠，直接全部丟棄，不必再手動全選。<br>・卡片資料重新下載的小修正：剛好斷線時會更快再試一次。</div>\n<div class=\"log-body\" data-ver=\"v6.682\">・網站更新的那幾分鐘內進站的玩家，瀏覽器可能把舊的卡片資料當成新版存起來，之後對手出新卡就會顯示空白、HP 0/0、無法出招，連按「更新網站」也沒用。<br>・現在每次載入卡片資料都會核對內容，不對就自動繞過暫存重新下載，並把正確的資料存回去。<br>・卡牌資料庫頁也一起套用。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.719\">\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n        <div class=\"log-body\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.682\">\n        <summary><span class=\"ver-badge\">v6.682</span> <b>新卡空白、無法出招：卡片資料下載後會核對內容</b><br>瀏覽器存到錯誤版本的卡片資料時，現在會自動發現並重新下載，不必清除資料。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.736\n",
  "pairs": [
   [
    "6.736\n",
    "6.735\n"
   ]
  ]
 }
};

export function revertV6736IfPresent(path, source) {
  const edit = V6736_EDITS[path];
  let text = revertV6737IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6736 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
