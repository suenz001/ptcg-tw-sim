// v6.718 歷史守衛的精確還原，逐區塊回到 v6.717（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6719IfPresent } from './revert-v6719-replay-opp-lock.mjs';

export const V6718_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.718';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.717';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.718';\n",
   " */\nexport const VERSION = '6.717';\n"
  ]
 ],
 "src/routes/+page.svelte": [
  [
   "    if (hardRefreshing) return;\n    const ok = await uiConfirm('將清除本網站的快取並重新載入網頁，取得最新版本。\\n\\n✅ 您的牌組與帳號資料會保留\\n❌ 本網站暫存的版本 / 對戰程式 / 圖檔會清除並且更新\\n\\n確定要強制更新嗎？', { title: '強制更新', okText: '清除並重新載入' });\n    if (!ok || hardRefreshing) return;   // ⭐v6.717 頁內視窗不凍結頁面 ⇒ 確定時再檢查一次\n",
   "    if (hardRefreshing) return;\n    const ok = await uiConfirm('將清除瀏覽器快取並重新載入網頁，取得最新版本。\\n\\n✅ 您的牌組與帳號資料會保留\\n❌ 暫存的網頁 / 程式 / 圖檔會清除\\n\\n確定要強制更新嗎？', { title: '強制更新', okText: '清除並重新載入' });\n    if (!ok || hardRefreshing) return;   // ⭐v6.717 頁內視窗不凍結頁面 ⇒ 確定時再檢查一次\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.718\n",
   "6.717\n"
  ]
 ]
};

export function revertV6718IfPresent(path, source) {
  let text = revertV6719IfPresent(path, normEol(String(source)));   // ⭐v6.719 由新到舊：先還原 v6.719
  const pairs = V6718_PAIRS[path];
  // 用 every：只有整份都是本版的文字才還原
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6718 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
