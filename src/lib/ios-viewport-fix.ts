/**
 * ⭐v6.757 iPhone／iPad：底部選單跑到螢幕中間（站長 2026-12-24 附圖回報，重新整理才會好）。
 *   這是 iOS 26 的 WebKit 錯誤（WebKit 297779、300523）：鍵盤收起來之後，系統有時沒有把「畫面的可視範圍」還原，
 *   所有固定在底部的東西就停在鍵盤上緣那個高度。CSS 解不了，只能請瀏覽器重新量一次。
 *   ・偵測：沒有在打字、沒有放大，但可視範圍還是偏移或比較短 ⇒ 卡住了。
 *   ・處理：先捲 1px 再捲回來；還沒好 ⇒ 讓版面整個重算一次（同一個瞬間完成，畫面不會閃）再捲一次。同一次卡住最多試 4 次。
 *   ・預防：換頁前先收鍵盤（輸入框隨著換頁消失是最常見的起因）。
 *   只在 iOS 啟動；沒有固定的計時器，正常時只多幾個數字比較。
 */
export interface ViewportView { offsetTop: number; height: number; scale: number }

export function isIos(ua: string, touchPoints: number): boolean {
  return /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
}
/** 會叫出鍵盤或選單的欄位。 */
export function isTypingElement(el: { tagName?: string; type?: string; isContentEditable?: boolean } | null | undefined): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const t = String(el.tagName ?? '').toUpperCase();
  return t === 'TEXTAREA' || t === 'SELECT' || (t === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|file|image|color|hidden)$/i.test(el.type ?? ''));
}
/** 小於這個高度差不算（網址列收合、小數誤差）。 */
export const STUCK_MIN_PX = 60;
/** fullHeight：這個寬度下看過最高的視窗高度（只有加到主畫面的模式才給；一般瀏覽器的網址列本來就會改變高度 ⇒ 0）。 */
export function viewportStuck(v: ViewportView, innerHeight: number, fullHeight: number, typing: boolean): boolean {
  if (typing || Math.abs(v.scale - 1) > 0.01) return false;
  return v.offsetTop > 1 || innerHeight - v.height > STUCK_MIN_PX || (fullHeight > 0 && fullHeight - innerHeight > STUCK_MIN_PX);
}

type Win = Window & { MutationObserver?: typeof MutationObserver;  navigator: Navigator & { standalone?: boolean } };
export const MAX_TRIES = 4;

export function startIosViewportFix(w: Win): { check: () => void; blurForNavigation: () => void; stop: () => void } {
  const d = w.document, vv = w.visualViewport, none = { check() {}, blurForNavigation() {}, stop() {} };
  if (!vv || !isIos(w.navigator.userAgent, w.navigator.maxTouchPoints)) return none;
  // 主畫面模式才比「看過最高的高度」；iPad 可以自由調整視窗大小，不比
  const standalone = w.navigator.standalone === true && /iPhone/.test(w.navigator.userAgent), tallest = new Map<number, number>();
  let tries = 0, timers: number[] = [];
  const typing = () => isTypingElement(d.activeElement as HTMLElement | null);
  const stuck = () => {
    if (standalone && !typing()) tallest.set(w.innerWidth, Math.max(tallest.get(w.innerWidth) ?? 0, w.innerHeight));
    return viewportStuck(vv, w.innerHeight, standalone ? tallest.get(w.innerWidth) ?? 0 : 0, typing());
  };
  const nudge = () => { const x = w.scrollX, y = w.scrollY; w.scrollTo(x, y > 0 ? y - 1 : 1); w.requestAnimationFrame(() => w.scrollTo(x, y)); };
  function check(): void {
    if (d.visibilityState === 'hidden') return;
    if (!stuck()) { tries = 0; return; }
    if (tries >= MAX_TRIES) return;
    if (locked()) { waitUnlock(); return; }   // 彈窗開著時頁面捲不動（page-scroll-lock.ts）⇒ 等它關掉再處理，不浪費次數
    tries++;
    // 牌桌畫面不重算整個版面（動畫會重播）；只捲 1px
    if (tries > 1 && !d.documentElement.hasAttribute('data-battle-view')) {
      const b = d.body, x = w.scrollX, y = w.scrollY, keep = b.style.display;
      b.style.display = 'none'; void b.offsetHeight; b.style.display = keep; w.scrollTo(x, y);
    }
    nudge();
    onMove();
  }
  const locked = () => d.documentElement.classList.contains('page-scroll-locked');
  let mo: MutationObserver | null = null;
  function waitUnlock(): void {
    if (mo || !w.MutationObserver) return;
    mo = new w.MutationObserver(() => { if (locked()) return; mo?.disconnect(); mo = null; onMove(); });
    mo.observe(d.documentElement, { attributes: true, attributeFilter: ['class'] });
  }
  function later(...ms: number[]): void { for (const m of ms) timers.push(w.setTimeout(check, m)); if (timers.length > 40) timers = timers.slice(-20); }
  let settle: number | undefined;
  const onMove = () => { if (settle !== undefined) w.clearTimeout(settle); settle = w.setTimeout(check, 350); };   // 捲動、變大小停下來之後才看
  const onOut = () => later(300, 900), onShow = () => { tries = 0; later(300, 1200); };
  vv.addEventListener('resize', onMove); vv.addEventListener('scroll', onMove);
  w.addEventListener('scroll', onMove, { passive: true }); w.addEventListener('orientationchange', onShow); w.addEventListener('pageshow', onShow);
  d.addEventListener('focusout', onOut); d.addEventListener('visibilitychange', onShow);
  stuck();   // 記下一開始的高度
  return {
    check: () => { tries = 0; later(400, 1500); },
    blurForNavigation: () => { if (typing()) (d.activeElement as HTMLElement).blur(); },
    stop: () => {
      vv.removeEventListener('resize', onMove); vv.removeEventListener('scroll', onMove);
      w.removeEventListener('scroll', onMove); w.removeEventListener('orientationchange', onShow); w.removeEventListener('pageshow', onShow);
      d.removeEventListener('focusout', onOut); d.removeEventListener('visibilitychange', onShow);
      mo?.disconnect(); mo = null;
      for (const t of timers) w.clearTimeout(t); if (settle !== undefined) w.clearTimeout(settle);
    },
  };
}
