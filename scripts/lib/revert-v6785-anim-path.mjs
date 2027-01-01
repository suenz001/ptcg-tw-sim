// v6.785 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.784）。
//   歷史守衛的還原鏈由新到舊：revert-v6784 先呼叫本檔，把 v6.785 的改動退回 v6.784。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6786IfPresent } from './revert-v6786-move-fx.mjs';

export const V6785_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.785', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改網址：/admin-animations<\\/b>', bodyHtml:'原本的網址在正式站打不開，改成 www.ptcg-tw-sim.com/admin-animations。內容不變。' },\n  { ver:'v6.784', internal:true, dup:true, summaryHtml:'<b>後台新增動畫檢查頁（/admin/animations）</b>', bodyHtml:'小秘書上傳對戰動畫後，可以逐幀播放、對照官方卡圖，按通過或要重畫，並複製重畫清單。只有站長帳號看得到。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.785', internal:true, dup:false, summaryHtml:'<b>動畫檢查頁改網址：/admin-animations<\\/b>', bodyHtml:'原本的網址在正式站打不開，改成 www.ptcg-tw-sim.com/admin-animations。內容不變。' },\n  { ver:'v6.784', internal:true, dup:true, summaryHtml:'<b>後台新增動畫檢查頁（/admin/animations）</b>', bodyHtml:'小秘書上傳對戰動畫後，可以逐幀播放、對照官方卡圖，按通過或要重畫，並複製重畫清單。只有站長帳號看得到。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.784', internal:true, dup:true, summaryHtml:'<b>後台新增動畫檢查頁（/admin/animations）</b>', bodyHtml:'小秘書上傳對戰動畫後，可以逐幀播放、對照官方卡圖，按通過或要重畫，並複製重畫清單。只有站長帳號看得到。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.785';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.784';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.785';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.785';\n",
    "\n */\nexport const VERSION = '6.784';\n"
   ]
  ]
 },
 "src/params/animations.ts": {
  "marker": "// ⭐v6.785 後台動畫檢查頁 /admin-animations（大小寫都認得）。\n//   ⛔ 不可以放在 /admin/ 底下：正式站 nginx 把 /admin/ 交給舊後台的資料夾，找不到就回首頁外殼，\n//     外殼用相對路徑載程式，在兩層網址下會去抓 /admin/_app/… ⇒ 整頁空白（v6.784 實際踩到）。\nexport const match = (v: string): boolean => /^admin-animations$/i.test(v);\n",
  "pairs": [
   [
    "// ⭐v6.785 後台動畫檢查頁 /admin-animations（大小寫都認得）。\n//   ⛔ 不可以放在 /admin/ 底下：正式站 nginx 把 /admin/ 交給舊後台的資料夾，找不到就回首頁外殼，\n//     外殼用相對路徑載程式，在兩層網址下會去抓 /admin/_app/… ⇒ 整頁空白（v6.784 實際踩到）。\nexport const match = (v: string): boolean => /^admin-animations$/i.test(v);\n",
    "// ⭐v6.784 /admin/animations 與 /admin/Animations 都認得（Windows 不分大小寫，不能開兩個資料夾）\nexport const match = (v: string): boolean => /^animations$/i.test(v);\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.785\n",
  "pairs": [
   [
    "6.785\n",
    "6.784\n"
   ]
  ]
 }
};

export function revertV6785IfPresent(path, source) {
  const edit = V6785_EDITS[path];
  let text = revertV6786IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6785 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
