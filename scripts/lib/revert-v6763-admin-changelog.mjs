// v6.763 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.762）。
//   歷史守衛的還原鏈由新到舊：revert-v6762 先呼叫本檔，把 v6.763 的改動退回 v6.762。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6764IfPresent } from './revert-v6764-ranked-return.mjs';

export const V6763_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.03</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.03</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.02</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.03</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.02</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.763', internal:true, dup:false, summaryHtml:'<b>後台「更新紀錄」補齊不公開的版本<\\/b>', bodyHtml:'補上 27 個以前沒有列出的內部版本，以及 5 次只更新伺服器的改版（積分賽籌備、減少資料庫讀取、推播、小秘書權限、後台改版等）。之後不公開的版本升版時會自動寫進這裡，沒寫說明就無法出版。' },\n  { ver:'v6.737', internal:true, dup:true, summaryHtml:'<b>小秘書的預組上架專用權限（server v2.14）</b>', bodyHtml:'小秘書的帳號可以讀取、預覽、新增預設牌組，不能下架或復原，也不能使用其他後台功能；有數量與頻率上限。' },\n  { ver:'v6.640', internal:true, dup:true, summaryHtml:'<b>錦標賽 200 人降載第一批（server v1.81）</b>', bodyHtml:'輪次推進與歸檔只讀需要的欄位；自動判負前先確認盤面沒有更新，避免判錯。' },\n  { ver:'v6.630', internal:true, dup:true, summaryHtml:'<b>推播改為排隊送出、上限提高（server v1.79、server v1.80）</b>', bodyHtml:'發起社群賽時的全站推播改成排隊送出，不再讓全站同時卡住；全站推播人數上限由 500 提高到 5,000，每筆 30 秒逾時。' },\n  { ver:'v6.579', internal:true, dup:true, summaryHtml:'<b>重賽的系統訊息用詞（server v1.69）</b>', bodyHtml:'管理員重賽時，聊天室的系統訊息由「擲幣」改成「擲硬幣」。' },\n  { ver:'v6.762', internal:true, dup:false, summaryHtml:'<b>保存積分賽整場紀錄，開放小秘書唯讀</b>', bodyHtml:'積分賽結算後，由玩家的瀏覽器上傳一次整場紀錄（看得到雙方手牌），存在伺服器供小秘書研究電腦打法；玩家讀不到。只保存目前標準賽制，換標後由站長在「積分賽 › 規則設定」刪除舊賽制紀錄。上限 30GB。另修正「回到那一場對戰」時，對戰畫面還沒出來會看到「離開房間」。' },\n  { ver:'v6.759', internal:true, dup:false, summaryHtml:'<b>後台改版：12 頁新選單、首頁待辦、牌組查詢</b>', bodyHtml:'18 個分頁合併成 12 頁，首頁列出待辦與異常；新增「牌組查詢」，可查積分賽、錦標賽、一般對戰裡常用與勝率高的牌組，以及冠軍牌組，並複製匯入，也能用卡片或原型找勝率高的構築；玩家頁把帳號、積分賽、處分集中在一起。' },\n  { ver:'v6.738', internal:true, dup:false, summaryHtml:'<b>預設牌組匯入改進</b>', bodyHtml:'後台匯入預設牌組時，同一張卡有多個編號不再擋下，並可直接用官網牌組代碼匯入。' },\n  { ver:'v6.732', internal:true, dup:false, summaryHtml:'<b>永久保存錦標賽完整盤面</b>', bodyHtml:'錦標賽的半回合與逐動作盤面不再自動過期，沒有站長同意不會刪除。' },\n  { ver:'v6.731', internal:true, dup:false, summaryHtml:'<b>小秘書可讀全部歷史錦標賽</b>', bodyHtml:'小秘書讀錦標賽對戰紀錄不再限制最近幾天，可查任何日期。' },\n  { ver:'v6.730', internal:true, dup:false, summaryHtml:'<b>小秘書唯讀錦標賽清單</b>', bodyHtml:'小秘書可分頁讀已結束錦標賽的對戰清單，並可用牌組原型與勝場篩選。' },\n  { ver:'v6.725', internal:true, dup:false, summaryHtml:'<b>小秘書唯讀牌組統計</b>', bodyHtml:'開放小秘書讀後台的牌組使用率、對戰勝率、先後攻勝率（只有彙總數字，不含玩家資料），從外部網路一律讀不到。' },\n  { ver:'v6.721', internal:true, dup:false, summaryHtml:'<b>冠軍資料加上牌組原型與代表卡</b>', bodyHtml:'錦標賽冠軍資料加上系統判斷的牌組原型與代表卡，供小秘書發文使用。' },\n  { ver:'v6.712', internal:true, dup:false, summaryHtml:'<b>積分賽賽季：手動開始與結束、刪除賽季</b>', bodyHtml:'可以建立不設時間的賽季，按了才開始、按了才結束；賽季可以刪除，要輸入完整賽季名稱確認。' },\n  { ver:'v6.711', internal:true, dup:false, summaryHtml:'<b>減少資料庫讀取（第二版）</b>', bodyHtml:'老會員進對戰頁時，牌組沒有變動就不再整批重新讀取，以有 30 副牌組的玩家為例，每次從 31 次讀取降到 1 次。' },\n  { ver:'v6.710', internal:true, dup:false, summaryHtml:'<b>減少資料庫讀取（第一版）</b>', bodyHtml:'後台回饋統計改用計數、回饋明細改成分頁讀取，伺服器的卡牌政策改成有變動才讀。卡牌政策存檔後幾秒內生效。' },\n  { ver:'v6.709', internal:true, dup:false, summaryHtml:'<b>積分賽管理功能</b>', bodyHtml:'後台新增積分賽面板：查玩家、作廢對局、調整分數、禁賽、季末結算。新賽季起始分由上一季分數往 1500 拉回一半。' },\n  { ver:'v6.704', internal:true, dup:false, summaryHtml:'<b>減少收藏卡牌的資料庫寫入</b>', bodyHtml:'牌組編輯器存檔時，常用卡牌沒有變更就不寫入資料庫；同時修正多個分頁互相覆蓋收藏的問題。' },\n  { ver:'v6.701', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：座位與建房</b>', bodyHtml:'結算時核對座位順序，座位不符不計分；建房時讀取暫時失敗可以重試，不會直接取消配對。' },\n  { ver:'v6.700', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：首局登記與未交付的配對</b>', bodyHtml:'修正開局登記與結算同時進行時漏記首局；配對成立但沒有交給雙方的房間會自動作廢。' },\n  { ver:'v6.699', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：同房號與建房結果</b>', bodyHtml:'修正同一個房號重複使用時認錯對局，以及建房結果不明時殘留的配對。' },\n  { ver:'v6.698', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：結算與作廢只有一個結果</b>', bodyHtml:'修正結算與作廢同時發生時結果不一致，以及管理員處置衝突時的分數計算。' },\n  { ver:'v6.696', internal:true, dup:false, summaryHtml:'<b>積分賽取消一般對戰場數門檻</b>', bodyHtml:'有註冊並驗證信箱的玩家就能參加積分賽，不必先打滿一般對戰。' },\n  { ver:'v6.695', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：結算續做與衝突處置</b>', bodyHtml:'結算中斷後可以接著完成；分數只套用一半時會先暫停雙方排隊，由管理員處置。' },\n  { ver:'v6.694', internal:true, dup:false, summaryHtml:'<b>積分賽上線前修正：計分一致與首局鎖定</b>', bodyHtml:'同一場只計分一次；只認配對後的第一局，重新開局不計分。' },\n  { ver:'v6.693', internal:true, dup:false, summaryHtml:'<b>積分賽第一期：排隊、配對、建房</b>', bodyHtml:'伺服器與隱藏入口完成（尚未公開）。依分數配對，等越久範圍越大，同 IP 不配對。' },\n  { ver:'v6.692', internal:true, dup:false, summaryHtml:'<b>積分賽第一期：設定、賽季、計分</b>', bodyHtml:'伺服器完成積分計算、賽季與後台設定，總開關預設關閉（尚未公開）。' },\n  { ver:'v6.643', internal:true, dup:false, summaryHtml:'<b>錦標賽擴容：減少查詢</b>', bodyHtml:'報名暱稱改用快取、判負寫入避免互相覆蓋、個人計時只查進行中的賽事。' },\n  { ver:'v6.642', internal:true, dup:false, summaryHtml:'<b>錦標賽擴容：賽程表沒變就不重傳</b>', bodyHtml:'賽程表內容沒有變動時只回一句「沒有變」，人多的賽事大幅減少傳輸量。' },\n  { ver:'v6.641', internal:true, dup:false, summaryHtml:'<b>錦標賽擴容：重新同步只抓有變的盤面</b>', bodyHtml:'對手長考時，自動重新同步不再每次抓整份盤面。' },\n  { ver:'v6.605', internal:true, dup:false, summaryHtml:'<b>帳號處分第一階段</b>', bodyHtml:'後台可對帳號禁言或限制參賽，可設定期限或永久，並保留處分紀錄與解除紀錄。' },\n  { ver:'v6.567', internal:true, dup:false, summaryHtml:'<b>首頁更新紀錄只顯示大標題，後台可看完整內容</b>', bodyHtml:'玩家只看得到每一版的大標題；完整內容移到後台「更新紀錄」分頁，並可搜尋。' },\n  { ver:'v6.741', internal:true, dup:false, summaryHtml:'<b>SEO 與 AI 搜尋引擎定位強化（全自動規則引擎說明＋FAQPage＋llms.txt）</b>', bodyHtml:'更新 src/app.html（meta description、keywords、og/twitter description、WebApplication JSON-LD 補 featureList、新增 FAQPage JSON-LD、noscript FAQ 明確區隔非手動／半自動沙盒）、scripts/seo-prerender-meta.mjs 同步 HOME 常數、新增 static/llms.txt 並加入 src/service-worker.ts 的 CRAWLER_ONLY 排除、更新 static/sitemap.xml 的 / 與 /game lastmod，以及新增回歸守衛 test-v6741-seo-automated-rules.mjs（純 SEO 與 AI 爬蟲說明調整，未更動遊戲或後端邏輯）。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.741', internal:true, dup:false, summaryHtml:'<b>SEO 與 AI 搜尋引擎定位強化（全自動規則引擎說明＋FAQPage＋llms.txt）</b>', bodyHtml:'更新 src/app.html（meta description、keywords、og/twitter description、WebApplication JSON-LD 補 featureList、新增 FAQPage JSON-LD、noscript FAQ 明確區隔非手動／半自動沙盒）、scripts/seo-prerender-meta.mjs 同步 HOME 常數、新增 static/llms.txt 並加入 src/service-worker.ts 的 CRAWLER_ONLY 排除、更新 static/sitemap.xml 的 / 與 /game lastmod，以及新增回歸守衛 test-v6741-seo-automated-rules.mjs（純 SEO 與 AI 爬蟲說明調整，未更動遊戲或後端邏輯）。' },\n"
   ],
   [
    "\n      + '<h2 style=\"margin-top:0;\">📋 完整更新紀錄（' + _clAdminEntries.length + ' 則）</h2>'\n      + '<p style=\"color:#666;font-size:.88rem;line-height:1.6;margin:2px 0 8px;\">玩家在首頁與「完整更新歷史」只看得到每一版的<b>大標題</b>；這裡是完整內容（大標題＋摘要，點開看細節）。標「🔒 內部」的是與遊戲內容無關、玩家看不到的版本。</p>'\n      + adminSearchBox('cl-full-q', '', '搜尋版本、卡名、關鍵字…', q => window.clAdminFilter(q))\n",
    "\n      + '<h2 style=\"margin-top:0;\">📋 完整更新紀錄（' + _clAdminEntries.length + ' 則）</h2>'\n      + '<p style=\"color:#666;font-size:.88rem;line-height:1.6;margin:2px 0 8px;\">玩家在首頁與「完整更新歷史」只看得到每一版的<b>大標題</b>；這裡是完整內容（大標題＋摘要，點開看細節）。標「🔒 內部」的是與遊戲內容無關、玩家看不到的版本。公開版本來自網站更新檔，後台專用版本隨 admin 更新。</p>'\n      + adminSearchBox('cl-full-q', '', '搜尋版本、卡名、關鍵字…', q => window.clAdminFilter(q))\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.763';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.762';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.763';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.763';\n",
    "\n */\nexport const VERSION = '6.762';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.763\n",
  "pairs": [
   [
    "6.763\n",
    "6.762\n"
   ]
  ]
 }
};

export function revertV6763IfPresent(path, source) {
  const edit = V6763_EDITS[path];
  let text = revertV6764IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6763 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
