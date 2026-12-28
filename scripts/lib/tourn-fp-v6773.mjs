// ⭐v6.773 oracle-admin/server_admin_patch.js 錦標賽區塊指紋（錨點往後一路到檔尾）與「只退回這一段」的還原。
//   v6.773 在這一段改了：排行榜／個人戰績的投影與快取、清理已結束賽事的範圍、當機回報、分享頁統計標籤。對戰流程一行都沒動。
import { normEol } from './eol-agnostic.mjs';
import { V6773_EDITS, revertV6773IfPresent } from './revert-v6773-server-and-seo.mjs';
const FILE = 'oracle-admin/server_admin_patch.js';
export const NEW_TAIL_SHA_V6773 = '482c17336c7cf537b4e4e8b5e8c680a98c8d8aa9be5a071ffb851a4bcd680931';
export const NEW_TEV_SHA_V6773 = '83162b5c410ce9695dd76e0fbff586f9af8fe7b99f04201baad3e0f993669b26';
export const NEW_TEV_LEN_V6773 = 270613;
/** 傳整份檔案 ⇒ 整份退回 v6.772；只傳區塊 ⇒ 只退回落在區塊裡的改動。 */
export function revertV6773Tail(source) {
  let text = normEol(source);
  const e = V6773_EDITS[FILE];
  if (text.includes(e.marker)) return revertV6773IfPresent(FILE, text);
  for (const [from, to] of e.pairs) if (text.split(from).length === 2) text = text.replace(from, () => to);
  return text;
}
