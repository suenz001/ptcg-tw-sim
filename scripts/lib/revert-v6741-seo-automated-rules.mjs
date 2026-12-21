// v6.741 還原表（比對 917c5a06 與本版，逐 hunk 驗證套用後逐位元等於 v6.740）。
//   歷史守衛的還原鏈由新到舊：revert-v6740 先呼叫本檔，把 v6.741 的改動退回 v6.740。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6742IfPresent } from './revert-v6742-ranked-entry.mjs';   // ⭐v6.742：還原鏈由新到舊，先退回 v6.741

export const V6741_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "const CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.741', internal:true, dup:false, summaryHtml:'<b>SEO 與 AI 搜尋引擎定位強化（全自動規則引擎說明＋FAQPage＋llms.txt）</b>', bodyHtml:'更新 src/app.html（meta description、keywords、og/twitter description、WebApplication JSON-LD 補 featureList、新增 FAQPage JSON-LD、noscript FAQ 明確區隔非手動／半自動沙盒）、scripts/seo-prerender-meta.mjs 同步 HOME 常數、新增 static/llms.txt 並加入 src/service-worker.ts 的 CRAWLER_ONLY 排除、更新 static/sitemap.xml 的 / 與 /game lastmod，以及新增回歸守衛 test-v6741-seo-automated-rules.mjs（純 SEO 與 AI 爬蟲說明調整，未更動遊戲或後端邏輯）。' },\n  { ver:'v6.727', internal:true, dup:true, summaryHtml:'<b>補上舊投稿代表卡</b>', bodyHtml:'牌組原型分頁新增管理員離峰補圖。只處理缺少代表卡的公開舊稿，保留已選卡片與牌型。' },\n",
  "pairs": [
   [
    "const CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.741', internal:true, dup:false, summaryHtml:'<b>SEO 與 AI 搜尋引擎定位強化（全自動規則引擎說明＋FAQPage＋llms.txt）</b>', bodyHtml:'更新 src/app.html（meta description、keywords、og/twitter description、WebApplication JSON-LD 補 featureList、新增 FAQPage JSON-LD、noscript FAQ 明確區隔非手動／半自動沙盒）、scripts/seo-prerender-meta.mjs 同步 HOME 常數、新增 static/llms.txt 並加入 src/service-worker.ts 的 CRAWLER_ONLY 排除、更新 static/sitemap.xml 的 / 與 /game lastmod，以及新增回歸守衛 test-v6741-seo-automated-rules.mjs（純 SEO 與 AI 爬蟲說明調整，未更動遊戲或後端邏輯）。' },\n  { ver:'v6.727', internal:true, dup:true, summaryHtml:'<b>補上舊投稿代表卡</b>', bodyHtml:'牌組原型分頁新增管理員離峰補圖。只處理缺少代表卡的公開舊稿，保留已選卡片與牌型。' },\n",
    "const CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.727', internal:true, dup:true, summaryHtml:'<b>補上舊投稿代表卡</b>', bodyHtml:'牌組原型分頁新增管理員離峰補圖。只處理缺少代表卡的公開舊稿，保留已選卡片與牌型。' },\n"
   ],
   [
    "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.741';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.740';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": " */\nexport const VERSION = '6.741';\n",
  "pairs": [
   [
    " */\nexport const VERSION = '6.741';\n",
    " */\nexport const VERSION = '6.740';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.741\n",
  "pairs": [
   [
    "6.741\n",
    "6.740\n"
   ]
  ]
 },
 "src/service-worker.ts": {
  "marker": "//   ⚠ 用 endsWith：測試站（GitHub Pages）的路徑前面帶 base path。\nconst CRAWLER_ONLY = (u: string) => u.endsWith('/og-image.png') || u.endsWith('.xml') || u.endsWith('/robots.txt') || u.endsWith('/llms.txt') || /\\/google[0-9a-f]+\\.html$/.test(u);\n// <<< v6467-sw-crawler-only\n",
  "pairs": [
   [
    "//   ⚠ 用 endsWith：測試站（GitHub Pages）的路徑前面帶 base path。\nconst CRAWLER_ONLY = (u: string) => u.endsWith('/og-image.png') || u.endsWith('.xml') || u.endsWith('/robots.txt') || u.endsWith('/llms.txt') || /\\/google[0-9a-f]+\\.html$/.test(u);\n// <<< v6467-sw-crawler-only\n",
    "//   ⚠ 用 endsWith：測試站（GitHub Pages）的路徑前面帶 base path。\nconst CRAWLER_ONLY = (u: string) => u.endsWith('/og-image.png') || u.endsWith('.xml') || u.endsWith('/robots.txt') || /\\/google[0-9a-f]+\\.html$/.test(u);\n// <<< v6467-sw-crawler-only\n"
   ]
  ]
 },
 "static/sitemap.xml": {
  "marker": "    <loc>https://www.ptcg-tw-sim.com/</loc>\n    <lastmod>2026-12-21</lastmod>\n    <changefreq>weekly</changefreq>\n",
  "pairs": [
   [
    "    <loc>https://www.ptcg-tw-sim.com/</loc>\n    <lastmod>2026-12-21</lastmod>\n    <changefreq>weekly</changefreq>\n",
    "    <loc>https://www.ptcg-tw-sim.com/</loc>\n    <lastmod>2026-06-22</lastmod>\n    <changefreq>weekly</changefreq>\n"
   ],
   [
    "    <loc>https://www.ptcg-tw-sim.com/game</loc>\n    <lastmod>2026-12-21</lastmod>\n    <changefreq>weekly</changefreq>\n",
    "    <loc>https://www.ptcg-tw-sim.com/game</loc>\n    <lastmod>2026-06-22</lastmod>\n    <changefreq>weekly</changefreq>\n"
   ]
  ]
 },
 "src/app.html": {
  "marker": "    <title>PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator</title>\n    <meta name=\"description\" content=\"專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費繁體中文全自動規則對戰模擬器（非手動桌面沙盒）。內建完整規則引擎，系統自動判定合法操作並結算招式傷害、弱點／抵抗力、特性效果、異常狀態與抽濾洗牌；支援 H / I / J 標準賽制、繁體中文卡牌資料庫、牌組構築、AI 練習、線上對戰與錦標賽，免安裝即開即戰。Free online Pokémon TCG simulator with a fully automated rules engine (not a manual sandbox) — build decks and battle in your browser.\" />\n    <meta name=\"keywords\" content=\"PTCG, 寶可夢卡牌, 寶可夢集換式卡牌, Pokemon TCG, 網頁模擬器, 全自動模擬器, 全自動規則, 自動結算, 非手動沙盒, 線上對戰, 牌組構築, 牌組測試, 台灣, 繁體中文, 標準賽, H 標, I 標, J 標, simulator, Pokemon TCG simulator, PTCG simulator, pokemon tcg sim, automated Pokemon TCG simulator, automated rules engine, Pokemon card game online, Pokemon TCG online, deck builder, online, free\" />\n    <meta name=\"author\" content=\"suenz001\" />\n",
  "pairs": [
   [
    "    <title>PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator</title>\n    <meta name=\"description\" content=\"專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費繁體中文全自動規則對戰模擬器（非手動桌面沙盒）。內建完整規則引擎，系統自動判定合法操作並結算招式傷害、弱點／抵抗力、特性效果、異常狀態與抽濾洗牌；支援 H / I / J 標準賽制、繁體中文卡牌資料庫、牌組構築、AI 練習、線上對戰與錦標賽，免安裝即開即戰。Free online Pokémon TCG simulator with a fully automated rules engine (not a manual sandbox) — build decks and battle in your browser.\" />\n    <meta name=\"keywords\" content=\"PTCG, 寶可夢卡牌, 寶可夢集換式卡牌, Pokemon TCG, 網頁模擬器, 全自動模擬器, 全自動規則, 自動結算, 非手動沙盒, 線上對戰, 牌組構築, 牌組測試, 台灣, 繁體中文, 標準賽, H 標, I 標, J 標, simulator, Pokemon TCG simulator, PTCG simulator, pokemon tcg sim, automated Pokemon TCG simulator, automated rules engine, Pokemon card game online, Pokemon TCG online, deck builder, online, free\" />\n    <meta name=\"author\" content=\"suenz001\" />\n",
    "    <title>PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator</title>\n    <meta name=\"description\" content=\"專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費網頁版對戰模擬器。支援 H / I / J 標準賽制環境、繁體中文卡牌資料庫、牌組構築、實戰模擬，免安裝、免登入、即開即戰。Free online Pokémon TCG simulator (PTCG sim) — build decks and battle in your browser, no download required.\" />\n    <meta name=\"keywords\" content=\"PTCG, 寶可夢卡牌, 寶可夢集換式卡牌, Pokemon TCG, 網頁模擬器, 線上對戰, 牌組構築, 牌組測試, 台灣, 繁體中文, 標準賽, H 標, I 標, J 標, simulator, Pokemon TCG simulator, PTCG simulator, pokemon tcg sim, Pokemon card game online, Pokemon TCG online, deck builder, online, free\" />\n    <meta name=\"author\" content=\"suenz001\" />\n"
   ],
   [
    "    <meta property=\"og:title\" content=\"PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator\" />\n    <meta property=\"og:description\" content=\"專為台灣 PTCG 玩家打造的免費全自動規則對戰模擬器（非手動沙盒）：自動結算傷害、弱點抵抗力、特性與異常狀態，支援 H / I / J 標環境，免安裝即開即戰。\" />\n    <meta property=\"og:url\" content=\"https://www.ptcg-tw-sim.com/\" />\n",
    "    <meta property=\"og:title\" content=\"PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器 | Pokémon TCG Simulator\" />\n    <meta property=\"og:description\" content=\"專為台灣 PTCG 玩家打造的線上對戰演練平台，支援 H / I / J 標環境，免安裝、即開即戰。\" />\n    <meta property=\"og:url\" content=\"https://www.ptcg-tw-sim.com/\" />\n"
   ],
   [
    "    <meta name=\"twitter:title\" content=\"PTCG 實體賽事演練 — 寶可夢集換式卡牌模擬器\" />\n    <meta name=\"twitter:description\" content=\"台灣 PTCG 玩家專屬的免費全自動規則網頁模擬器（非手動沙盒）— 自動結算傷害與效果、牌組構築、線上對戰。\" />\n    <meta name=\"twitter:image\" content=\"https://www.ptcg-tw-sim.com/og-image.png\" />\n",
    "    <meta name=\"twitter:title\" content=\"PTCG 實體賽事演練 — 寶可夢集換式卡牌模擬器\" />\n    <meta name=\"twitter:description\" content=\"台灣 PTCG 玩家專屬的免費網頁版對戰演練 — 牌組構築 + 實戰模擬。\" />\n    <meta name=\"twitter:image\" content=\"https://www.ptcg-tw-sim.com/og-image.png\" />\n"
   ],
   [
    "      \"name\": \"PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器\",\n      \"alternateName\": [\"Pokémon TCG Automated Simulator\", \"PTCG 台灣全自動模擬器\", \"ptcg-tw-sim\"],\n      \"url\": \"https://www.ptcg-tw-sim.com/\",\n",
    "      \"name\": \"PTCG 實體賽事演練 — 寶可夢集換式卡牌對戰模擬器\",\n      \"alternateName\": \"Pokémon TCG Simulator (PTCG Sim)\",\n      \"url\": \"https://www.ptcg-tw-sim.com/\",\n"
   ],
   [
    "      \"offers\": { \"@type\": \"Offer\", \"price\": \"0\", \"priceCurrency\": \"TWD\" },\n      \"description\": \"專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費繁體中文全自動規則對戰模擬器（非手動桌面沙盒）。內建完整規則引擎，系統自動判定合法操作並結算招式傷害、弱點／抵抗力、特性效果、異常狀態與抽濾洗牌；支援 H / I / J 標準賽制、牌組構築、AI 練習、線上對戰與錦標賽。Free online Pokémon TCG simulator with a fully automated rules engine (not a manual sandbox).\",\n      \"featureList\": [\n        \"內建全自動規則引擎與合法操作判定（非手動／半自動桌面沙盒）\",\n        \"自動結算招式傷害、弱點與抵抗力、特性效果、異常狀態與抽濾洗牌\",\n        \"繁體中文 H / I / J 標準賽制卡牌資料庫\",\n        \"牌組構築、AI 練習、單人雙開試牌、真人線上對戰與錦標賽\"\n      ]\n    }\n    </script>\n    <!-- v6.741 FAQPage 結構化資料：明確區隔全自動規則引擎與手動／半自動沙盒 -->\n    <script type=\"application/ld+json\">\n    {\n      \"@context\": \"https://schema.org\",\n      \"@type\": \"FAQPage\",\n      \"mainEntity\": [\n        {\n          \"@type\": \"Question\",\n          \"name\": \"PTCG 實體賽事演練（ptcg-tw-sim）是手動／半自動沙盒，還是全自動規則模擬器？\",\n          \"acceptedAnswer\": {\n            \"@type\": \"Answer\",\n            \"text\": \"本站是「全自動規則模擬器」（Fully Automated Rules Engine），並非手動或半自動桌面沙盒。系統內建完整寶可夢卡牌規則引擎，會自動執行抽牌洗牌、能量與進化合法性判定，並自動結算招式傷害、弱點與抵抗力、特性觸發、異常狀態與獎賞卡拿取，不需手動計算傷害或自行拖放結算；同時支援與 AI 練習、真人線上對戰、錦標賽及單人雙開試牌。\"\n          }\n        },\n        {\n          \"@type\": \"Question\",\n          \"name\": \"這是什麼？\",\n          \"acceptedAnswer\": {\n            \"@type\": \"Answer\",\n            \"text\": \"一個免費的繁體中文網頁版寶可夢集換式卡牌（PTCG）全自動規則對戰模擬器，可直接在瀏覽器遊玩。\"\n          }\n        },\n        {\n          \"@type\": \"Question\",\n          \"name\": \"需要安裝或付費嗎？\",\n          \"acceptedAnswer\": {\n            \"@type\": \"Answer\",\n            \"text\": \"完全免費、免安裝，打開網頁即可使用基本功能。\"\n          }\n        },\n        {\n          \"@type\": \"Question\",\n          \"name\": \"支援哪些賽制？\",\n          \"acceptedAnswer\": {\n            \"@type\": \"Answer\",\n            \"text\": \"支援目前台灣標準賽 H / I / J 標環境，使用繁體中文卡牌資料。\"\n          }\n        }\n      ]\n    }\n",
    "      \"offers\": { \"@type\": \"Offer\", \"price\": \"0\", \"priceCurrency\": \"TWD\" },\n      \"description\": \"\\u514d\\u8cbb\\u7db2\\u9801\\u7248\\u5bf6\\u53ef\\u5922\\u96c6\\u63db\\u5f0f\\u5361\\u724c\\uff08PTCG\\uff09\\u5c0d\\u6230\\u6a21\\u64ec\\u5668\\uff0c\\u652f\\u63f4 H / I / J \\u6a19\\u6e96\\u8cfd\\u5236\\u3001\\u7e41\\u9ad4\\u4e2d\\u6587\\u5361\\u5eab\\u3001\\u724c\\u7d44\\u69cb\\u7bc9\\u8207\\u7dda\\u4e0a\\u5c0d\\u6230\\u3002Free online Pok\\u00e9mon TCG simulator and deck builder.\"\n    }\n"
   ],
   [
    "        <h1>PTCG 實體賽事演練 — 免費線上寶可夢集換式卡牌對戰模擬器（Pokémon TCG Simulator）</h1>\n        <p>專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費繁體中文全自動規則對戰模擬器（非手動／半自動桌面沙盒）。內建完整規則引擎，系統自動判定合法操作並結算招式傷害、弱點／抵抗力、特性效果、異常狀態與抽濾洗牌；支援 H / I / J 標準賽制、繁體中文卡牌資料庫、牌組構築、AI 練習、線上對戰與錦標賽，免安裝即開即戰。A free online Pokémon TCG simulator with a fully automated rules engine (not a manual tabletop sandbox) — build decks and battle in your browser, no download required.</p>\n        <h2>主要功能</h2>\n",
    "        <h1>PTCG 實體賽事演練 — 免費線上寶可夢集換式卡牌對戰模擬器（Pokémon TCG Simulator）</h1>\n        <p>專為台灣寶可夢集換式卡牌（PTCG）玩家打造的免費網頁版對戰模擬器。支援 H / I / J 標準賽制環境、繁體中文卡牌資料庫、牌組構築與線上對戰，免安裝、免登入、即開即戰。A free online Pokémon TCG simulator and deck builder — build decks and battle in your browser, no download required.</p>\n        <h2>主要功能</h2>\n"
   ],
   [
    "          <li><a href=\"https://www.ptcg-tw-sim.com/decks\">牌組構築</a>：線上組牌、測試與分享你的牌組。</li>\n          <li><a href=\"https://www.ptcg-tw-sim.com/game\">對戰模擬</a>：全自動規則結算，支援 AI 練習、本機雙開試牌與真人線上對戰。</li>\n          <li><a href=\"https://www.ptcg-tw-sim.com/tournament\">錦標賽</a>：報名瑞士制或淘汰制賽事，與其他玩家競技。</li>\n",
    "          <li><a href=\"https://www.ptcg-tw-sim.com/decks\">牌組構築</a>：線上組牌、測試與分享你的牌組。</li>\n          <li><a href=\"https://www.ptcg-tw-sim.com/game\">對戰模擬</a>：與好友或線上玩家進行實戰演練。</li>\n          <li><a href=\"https://www.ptcg-tw-sim.com/tournament\">錦標賽</a>：報名瑞士制或淘汰制賽事，與其他玩家競技。</li>\n"
   ],
   [
    "        <h2>常見問題 FAQ</h2>\n        <p><strong>PTCG 實體賽事演練（ptcg-tw-sim）是手動／半自動沙盒，還是全自動規則模擬器？</strong>本站是「全自動規則模擬器」（Fully Automated Rules Engine），並非手動或半自動桌面沙盒。系統內建完整寶可夢卡牌規則引擎，會自動執行抽牌洗牌、能量與進化合法性判定，並自動結算招式傷害、弱點與抵抗力、特性觸發、異常狀態與獎賞卡拿取，不需手動計算傷害或自行拖放結算；同時支援與 AI 練習、真人線上對戰、錦標賽及單人雙開試牌。</p>\n        <p><strong>這是什麼？</strong>一個免費的繁體中文網頁版寶可夢集換式卡牌（PTCG）全自動規則對戰模擬器，可直接在瀏覽器遊玩。</p>\n        <p><strong>需要安裝或付費嗎？</strong>完全免費、免安裝，打開網頁即可使用基本功能。</p>\n        <p><strong>支援哪些賽制？</strong>支援目前台灣標準賽 H / I / J 標環境，使用繁體中文卡牌資料。</p>\n        <p>請啟用 JavaScript 以使用完整的模擬器功能。Please enable JavaScript to use the full simulator.</p>\n",
    "        <h2>常見問題 FAQ</h2>\n        <p><strong>這是什麼？</strong>一個免費的網頁版寶可夢集換式卡牌（PTCG）對戰模擬器，可直接在瀏覽器遊玩。</p>\n        <p><strong>需要安裝或付費嗎？</strong>完全免費、免安裝、免登入，打開網頁即可使用。</p>\n        <p><strong>支援哪些賽制？</strong>支援目前標準賽 H / I / J 標環境，使用繁體中文卡牌資料。</p>\n        <p>請啟用 JavaScript 以使用完整的模擬器功能。Please enable JavaScript to use the full simulator.</p>\n"
   ]
  ]
 }
};

export function revertV6741IfPresent(path, source) {
  const edit = V6741_EDITS[path];
  let text = revertV6742IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6741 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
