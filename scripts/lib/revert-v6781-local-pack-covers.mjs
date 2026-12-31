// v6.781 還原表：按 v6.780 的 Git blob 逐段比對，還原後逐字驗證。
import assert from 'node:assert/strict';
import { revertV6782IfPresent } from './revert-v6782-replay-choice.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6781_EDITS = {
 "src/lib/cards/cover-url.ts": {
  "marker": "import { base } from '$app/paths';\n\n// 列表與卡片出處都按卡包代號取本站封面，舊快取中的外部網址也不會影響顯示。\nexport function coverUrl(code: string): string {\n  return /^[A-Za-z0-9-]+$/.test(code) ? `${base}/covers/${code}.webp` : '';\n}\n\n",
  "pairs": [
   [
    "import { base } from '$app/paths';\n\n// 列表與卡片出處都按卡包代號取本站封面，舊快取中的外部網址也不會影響顯示。\nexport function coverUrl(code: string): string {\n  return /^[A-Za-z0-9-]+$/.test(code) ? `${base}/covers/${code}.webp` : '';\n}\n\n",
    "// ⭐ v6.617：卡包封面網址的唯一一份（Rule 38）—— 卡包列表的磚（/cards）與「出自於卡包」卡片（SetSourceCard）共用。\n// coverImageUrl 可能是絕對網址（官網卡圖、archive 圖）或站內相對路徑（例 \"covers/SV5a.png\"）。\nimport { base } from '$app/paths';\nimport { cardThumb, isCardThumb } from './thumb';\n\n// v6.771 封面是官網卡圖 ⇒ 跟著後台「卡圖來源」走（官網 2026-12-27～2027-01-04 停機時不會空白）；\n//   官網活動頁的橫幅沒有備用圖 ⇒ 改用那一包的主打卡。卡圖來源選官方原圖時照舊。\nconst BANNER_CARD: Record<string, string> = { m5: 'tw00019190', m6: 'tw00019608', m6a: 'tw00019929', m7: 'tw00020184' };\n\nexport function coverUrl(url: string | undefined | null): string {\n  if (!url) return '';\n  if (url.startsWith('http://') || url.startsWith('https://')) {\n    const card = BANNER_CARD[/\\/tw\\/archive\\/special\\/card\\/(m\\w+)\\//.exec(url)?.[1] ?? ''];\n    const thumb = cardThumb(card ? `https://asia.pokemon-card.com/tw/card-img/${card}.png` : url);\n    return isCardThumb(thumb) ? thumb : url;\n  }\n  return `${base}/${url.replace(/\\.png$/, '.webp')}`;   // v6.772 站內封面改用 400px WebP（scripts/gen-covers.py；原檔 7.1MB → 0.7MB）\n}\n\n"
   ]
  ]
 },
 "src/lib/components/SetSourceCard.svelte": {
  "marker": "  //   ・顏色只讀 layout 的 --ui-* 色票（附淺色後備值）⇒ 淺色／深色、手機／網頁版都跟著頁面主題走。\n  import { coverUrl, type SetLite } from '$lib/cards/cover-url';   // 封面網址與型別只有一份（Rule 38）\n\n  import { retryImg } from '$lib/img-retry';\n  let { set, href = null }: { set: SetLite; href?: string | null } = $props();\n  const cover = $derived(coverUrl(set.code));\n  // 每一段各自不換行（日期不會被拆成「2024-08-」＋「22」），段與段之間才換行\n  const meta = $derived([set.code, set.releaseDate ? `發售 ${set.releaseDate}` : '', set.cardCount ? `${set.cardCount} 張` : ''].filter(Boolean));\n",
  "pairs": [
   [
    "  //   ・顏色只讀 layout 的 --ui-* 色票（附淺色後備值）⇒ 淺色／深色、手機／網頁版都跟著頁面主題走。\n  import { coverUrl, type SetLite } from '$lib/cards/cover-url';   // 封面網址與型別只有一份（Rule 38）\n\n  import { retryImg } from '$lib/img-retry';\n  let { set, href = null }: { set: SetLite; href?: string | null } = $props();\n  const cover = $derived(coverUrl(set.code));\n  // 每一段各自不換行（日期不會被拆成「2024-08-」＋「22」），段與段之間才換行\n  const meta = $derived([set.code, set.releaseDate ? `發售 ${set.releaseDate}` : '', set.cardCount ? `${set.cardCount} 張` : ''].filter(Boolean));\n",
    "  //   ・顏色只讀 layout 的 --ui-* 色票（附淺色後備值）⇒ 淺色／深色、手機／網頁版都跟著頁面主題走。\n  import { coverUrl, type SetLite } from '$lib/cards/cover-url';   // 封面網址與型別只有一份（Rule 38）\n  import { retryImg } from '$lib/img-retry';   // 封面有的是官網卡圖（MT*／SVI／M-P）⇒ 載入失敗要能重試／換代理（test-v6101）\n\n  let { set, href = null }: { set: SetLite; href?: string | null } = $props();\n  // 封面可能是官網卡圖 ⇒ 掛 use:retryImg（test-v6101 會掃這個檔；不直接寫 src={coverUrl(…)}，那是卡包列表站內封面的豁免字樣）\n  const cover = $derived(coverUrl(set.coverImageUrl));\n  // 每一段各自不換行（日期不會被拆成「2024-08-」＋「22」），段與段之間才換行\n  const meta = $derived([set.code, set.releaseDate ? `發售 ${set.releaseDate}` : '', set.cardCount ? `${set.cardCount} 張` : ''].filter(Boolean));\n"
   ],
   [
    "\n{#snippet inner()}\n  {#if cover}<img class=\"ssc-cover\" src={cover} use:retryImg={cover} alt=\"\" loading=\"lazy\" />{/if}\n  <span class=\"ssc-text\">\n    <span class=\"ssc-label\">出自於卡包{#if !href}<span class=\"ssc-here\">目前瀏覽中</span>{/if}</span>\n",
    "\n{#snippet inner()}\n  {#if set.coverImageUrl}<img class=\"ssc-cover\" src={cover} use:retryImg={cover} alt=\"\" loading=\"lazy\" />{/if}\n  <span class=\"ssc-text\">\n    <span class=\"ssc-label\">出自於卡包{#if !href}<span class=\"ssc-here\">目前瀏覽中</span>{/if}</span>\n"
   ]
  ]
 },
 "src/routes/cards/+page.svelte": {
  "marker": "        {#each sets as set (set.code)}\n          <a class=\"setTile\" href=\"{base}/cards?set={set.code}\">\n            <img src={coverUrl(set.code)} alt=\"\" loading=\"lazy\" />\n            <div class=\"setInfo\">\n              <div class=\"setCode\">{set.code}</div>\n",
  "pairs": [
   [
    "        {#each sets as set (set.code)}\n          <a class=\"setTile\" href=\"{base}/cards?set={set.code}\">\n            <img src={coverUrl(set.code)} alt=\"\" loading=\"lazy\" />\n            <div class=\"setInfo\">\n              <div class=\"setCode\">{set.code}</div>\n",
    "        {#each sets as set (set.code)}\n          <a class=\"setTile\" href=\"{base}/cards?set={set.code}\">\n            <img src={coverUrl(set.coverImageUrl)} alt=\"\" loading=\"lazy\" />\n            <div class=\"setInfo\">\n              <div class=\"setCode\">{set.code}</div>\n"
   ]
  ]
 },
 "static/cards/index.json": {
  "marker": "   \"Trainer\": 1\n  },\n  \"coverImageUrl\": \"covers/M-P-H.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n",
  "pairs": [
   [
    "   \"Trainer\": 1\n  },\n  \"coverImageUrl\": \"covers/M-P-H.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n",
    "   \"Trainer\": 1\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00014443.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Trainer\": 24\n  },\n  \"coverImageUrl\": \"covers/M-P-I.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n",
    "   \"Trainer\": 24\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00014090.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Energy\": 21\n  },\n  \"coverImageUrl\": \"covers/M-P-J.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n",
    "   \"Energy\": 21\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00018077.png\",\n  \"scrapedAt\": \"2026-04-25T00:00:00.000Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Trainer\": 18\n  },\n  \"coverImageUrl\": \"covers/SV-P-H.png\",\n  \"scrapedAt\": \"2026-04-25T17:32:23.797579Z\",\n  \"releaseDate\": null,\n",
    "   \"Trainer\": 18\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00010100.png\",\n  \"scrapedAt\": \"2026-04-25T17:32:23.797579Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Trainer\": 12\n  },\n  \"coverImageUrl\": \"covers/SV-P-I.png\",\n  \"scrapedAt\": \"2026-04-25T17:32:23.798013Z\",\n  \"releaseDate\": null,\n",
    "   \"Trainer\": 12\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00012567.png\",\n  \"scrapedAt\": \"2026-04-25T17:32:23.798013Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Energy\": 16\n  },\n  \"coverImageUrl\": \"covers/SV-P-J.png\",\n  \"scrapedAt\": \"2026-08-04T08:05:52.335336Z\",\n  \"releaseDate\": null,\n",
    "   \"Energy\": 16\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00007812.png\",\n  \"scrapedAt\": \"2026-08-04T08:05:52.335336Z\",\n  \"releaseDate\": null,\n"
   ],
   [
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"covers/M5.png\",\n  \"scrapedAt\": \"2026-05-29T21:55:00.000Z\",\n  \"releaseDate\": \"2026-06-05\",\n",
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/archive/special/card/m5/assets/images/ogp.png\",\n  \"scrapedAt\": \"2026-05-29T21:55:00.000Z\",\n  \"releaseDate\": \"2026-06-05\",\n"
   ],
   [
    "   \"Energy\": 3\n  },\n  \"coverImageUrl\": \"covers/M6.png\",\n  \"scrapedAt\": \"2026-07-31T04:45:00.000Z\",\n  \"releaseDate\": \"2026-08-07\",\n",
    "   \"Energy\": 3\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/archive/special/card/m6/assets/images/ogp.png\",\n  \"scrapedAt\": \"2026-07-31T04:45:00.000Z\",\n  \"releaseDate\": \"2026-08-07\",\n"
   ],
   [
    "   \"Energy\": 8\n  },\n  \"coverImageUrl\": \"covers/M6a.png\",\n  \"scrapedAt\": \"2026-09-09T07:30:00.000Z\",\n  \"releaseDate\": \"2026-09-16\",\n",
    "   \"Energy\": 8\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/archive/special/card/m6a/images/locale/tw/ogp.jpg\",\n  \"scrapedAt\": \"2026-09-09T07:30:00.000Z\",\n  \"releaseDate\": \"2026-09-16\",\n"
   ],
   [
    "   \"Trainer\": 5\n  },\n  \"coverImageUrl\": \"covers/M7.png\",\n  \"scrapedAt\": \"2026-11-26T08:20:22.968Z\",\n  \"releaseDate\": \"2026-12-04\",\n",
    "   \"Trainer\": 5\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/archive/special/card/m7/assets/images/ogp.png\",\n  \"scrapedAt\": \"2026-11-26T08:20:22.968Z\",\n  \"releaseDate\": \"2026-12-04\",\n"
   ],
   [
    "   \"Energy\": 5\n  },\n  \"coverImageUrl\": \"covers/MF.png\",\n  \"scrapedAt\": \"2026-09-15T04:08:27.947Z\",\n  \"releaseDate\": \"2026-09-16\",\n",
    "   \"Energy\": 5\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00019684.png\",\n  \"scrapedAt\": \"2026-09-15T04:08:27.947Z\",\n  \"releaseDate\": \"2026-09-16\",\n"
   ],
   [
    "   \"Energy\": 1\n  },\n  \"coverImageUrl\": \"covers/MTL.png\",\n  \"scrapedAt\": \"2026-11-01T08:38:19.909Z\",\n  \"releaseDate\": \"2026-07-17\",\n",
    "   \"Energy\": 1\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00019286.png\",\n  \"scrapedAt\": \"2026-11-01T08:38:19.909Z\",\n  \"releaseDate\": \"2026-07-17\",\n"
   ],
   [
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"covers/MTS.png\",\n  \"scrapedAt\": \"2026-11-01T08:39:16.021Z\",\n  \"releaseDate\": \"2026-07-17\",\n",
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00019332.png\",\n  \"scrapedAt\": \"2026-11-01T08:39:16.021Z\",\n  \"releaseDate\": \"2026-07-17\",\n"
   ],
   [
    "   \"Energy\": 1\n  },\n  \"coverImageUrl\": \"covers/MTH.png\",\n  \"scrapedAt\": \"2026-11-01T08:40:07.356Z\",\n  \"releaseDate\": \"2026-07-17\",\n",
    "   \"Energy\": 1\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00019310.png\",\n  \"scrapedAt\": \"2026-11-01T08:40:07.356Z\",\n  \"releaseDate\": \"2026-07-17\",\n"
   ],
   [
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"covers/MTK.png\",\n  \"scrapedAt\": \"2026-11-01T08:41:01.087Z\",\n  \"releaseDate\": \"2026-07-17\",\n",
    "   \"Energy\": 2\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00019360.png\",\n  \"scrapedAt\": \"2026-11-01T08:41:01.087Z\",\n  \"releaseDate\": \"2026-07-17\",\n"
   ],
   [
    "   \"Trainer\": 5\n  },\n  \"coverImageUrl\": \"covers/SVI.png\",\n  \"scrapedAt\": \"2026-11-01T10:47:59.591Z\",\n  \"releaseDate\": \"2024-08-22\",\n",
    "   \"Trainer\": 5\n  },\n  \"coverImageUrl\": \"https://asia.pokemon-card.com/tw/card-img/tw00011307.png\",\n  \"scrapedAt\": \"2026-11-01T10:47:59.591Z\",\n  \"releaseDate\": \"2024-08-22\",\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "SITE_VERSION_HINT = '6.781'",
  "pairs": [
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.781';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.780';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "6.781",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.781';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.780';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.781",
  "pairs": [
   [
    "6.781\n",
    "6.780\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "v6.781",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.781</span> <b>卡牌資料庫統一使用本站卡包封面</b><br>卡包列表與卡片出處顯示一致。</summary>\n        <div class=\"log-body\"><p>卡包和牌組組合改用包裝圖，特典卡與訓練家營地使用系列封面。卡包封面獨立於卡圖來源設定。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.780</span> <b>錦標賽報名簡化、房間牌組標示與帳號選單改善</b><br>報名時直接使用上方選定的牌組。</summary>\n        <div class=\"log-body\"><p>報名表顯示已選牌組，對戰中的房間列表以底色標示牌組原型，自動配對和積分賽僅顯示類型與房號。各頁帳號選單可查看 Google 綁定狀態，按一次登出即可進入確認流程。</p></div>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.780</span> <b>錦標賽報名簡化、房間牌組標示與帳號選單改善</b><br>報名時直接使用上方選定的牌組。</summary>\n        <div class=\"log-body\"><p>報名表顯示已選牌組，對戰中的房間列表以底色標示牌組原型，自動配對和積分賽僅顯示類型與房號。各頁帳號選單可查看 Google 綁定狀態，按一次登出即可進入確認流程。</p></div>\n"
   ],
   [
    "        <div class=\"log-body\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n      </details>\n      <details data-ver=\"v6.769\">\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n      </details>\n      <details data-ver=\"v6.767\">\n",
    "        <div class=\"log-body\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n        <div class=\"log-body\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n      </details>\n      <details data-ver=\"v6.767\">\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
    "        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n      </details>\n      <details data-ver=\"v6.742\">\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n",
  "pairs": [
   [
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n",
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
    "<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
   ]
  ]
 }
};

export function revertV6781IfPresent(path, source) {
  const edit = V6781_EDITS[path];
  let text = revertV6782IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6781 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
