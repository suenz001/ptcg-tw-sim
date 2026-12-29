import type { HandleClientError } from '@sveltejs/kit';
import { noteLoadError } from '$lib/load-rescue';

/** ⭐v6.775 換頁或開頁失敗 ⇒ 記下真正的原因，錯誤畫面會顯示代碼（以前只有「500 Internal Error」，截圖看不出原因）。 */
export const handleError: HandleClientError = ({ error, status, message }) => {
  if (status !== 404) { noteLoadError(error); console.error(error); }
  return { message };
};
