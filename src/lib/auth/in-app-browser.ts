/**
 * v6.770 LINE／FB／IG 等 App 內建的瀏覽器：Google 不允許在裡面登入，按了只會停在空白頁。
 *   LINE 認得網址上的 openExternalBrowser=1，會改用手機的瀏覽器開同一頁；其他 App 沒有這種做法，只能請玩家自己換。
 */
export type InAppBrowser = 'line' | 'other' | null;

export function inAppBrowser(ua: string): InAppBrowser {
  if (/\bLine\/\d/i.test(ua)) return 'line';
  // Android 的「; wv)」＝App 內嵌的網頁元件（裝到桌面的網站不是，不受影響）
  if (/\bFB(?:AN|AV|_IAB)\/|\bInstagram\b|\bBarcelona\b|\bMicroMessenger\b|; wv\)/i.test(ua)) return 'other';
  return null;
}

/** LINE 用：同一頁加上 openExternalBrowser=1；已經加過（代表 LINE 沒理它）回空字串。 */
export function lineExternalUrl(href: string): string {
  const url = new URL(href);
  if (url.searchParams.get('openExternalBrowser') === '1') return '';
  url.searchParams.set('openExternalBrowser', '1');
  return url.href;
}
