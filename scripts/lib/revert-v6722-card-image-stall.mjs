// v6722 還原表：維持歷史版本守衛的精確比對。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';

export const V6722_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.722';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.721';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
  ]
 ],
 "src/lib/img-retry.ts": [
  [
   " *        「不管你以後作任何改版，都不可以加重伺服器的負擔」）。\n *   ② 額度用完的圖，切回前景時再給一輪額度（原本只有 `online` 事件會歸零 ⇒ 弱網下用完 4 次就永遠空白）；\n *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n */\n\nimport { isCardThumb } from './cards/thumb';\n",
   " *        「不管你以後作任何改版，都不可以加重伺服器的負擔」）。\n *   ② 額度用完的圖，切回前景時再給一輪額度（原本只有 `online` 事件會歸零 ⇒ 弱網下用完 4 次就永遠空白）；\n *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。\n *   ⚠ 測試站（suenz001.github.io）上縮圖與網站同網域 ⇒ 被當成本站檔案、不受看門狗監看；要在正式站驗收。\n */\n\nimport { isCardThumb } from './cards/thumb';\n"
  ],
  [
   "\n/** v6.631 卡住看門狗：載入中超過這麼久（畫面在前景的時間）就當成失敗換路徑。 */\nexport const STALL_MS = 15000;\n// 先讓同主機上仍在傳輸的圖完成，但抽牌等後續請求的進度不能讓先卡住的圖無限等待。\nconst MAX_STALL_MS = STALL_MS * 3;\n/** 看門狗多久巡一次（只在有圖片載入中時才跑）。 */\nconst SWEEP_MS = 5000;\n/** 每一輪最多把幾張卡住的圖換路徑（避免一次大量重抓）。 */\n",
   "\n/** v6.631 卡住看門狗：載入中超過這麼久（畫面在前景的時間）就當成失敗換路徑。 */\nexport const STALL_MS = 15000;\n/** 看門狗多久巡一次（只在有圖片載入中時才跑）。 */\nconst SWEEP_MS = 5000;\n/** 每一輪最多把幾張卡住的圖換路徑（避免一次大量重抓）。 */\n"
  ],
  [
   "  // v6.631 卡住看門狗：startedAt＝這一次載入開始的時間（只累計前景時間）；loading=false 代表目前沒在看\n  let startedAt = 0, loading = false;\n  let regrants = 0, lastRegrantAt = -Infinity;\n  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。\n  const requestedUrl = () => node.src || node.currentSrc;\n  const check = (now: number, hidden: boolean): boolean => {\n    if (disposed || !loading) { loading = false; return true; }\n    if (node.complete) { loading = false; return true; }           // 已載完或已失敗（事件會處理）\n    if (hidden) { startedAt = now; return false; }                // 背景不計時（回前景重新起算）\n    // 有其他圖完成時先保留這次請求，單張的等待上限仍以這次載入的開始時間為準。\n    const hostAt = progressByHost.get(hostOf(requestedUrl())) ?? 0;\n    if (now - startedAt < MAX_STALL_MS && now - Math.max(startedAt, hostAt) < STALL_MS) return false;\n    if (switchedThisSweep >= STALL_SWITCH_MAX) return false;     // 這一輪換夠了，下一輪再說\n    switchedThisSweep++;\n    loading = false;\n",
   "  // v6.631 卡住看門狗：startedAt＝這一次載入開始的時間（只累計前景時間）；loading=false 代表目前沒在看\n  let startedAt = 0, loading = false;\n  let regrants = 0, lastRegrantAt = -Infinity;\n  const check = (now: number, hidden: boolean): boolean => {\n    if (disposed || !loading) { loading = false; return true; }\n    if (node.complete) { loading = false; return true; }           // 已載完或已失敗（事件會處理）\n    if (hidden) { startedAt = now; return false; }                // 背景不計時（回前景重新起算）\n    // 從「這一張開始載」與「整頁最後一次有圖完成」兩者較晚的那一刻起算：別張還在陸續完成 ⇒ 是慢，不是卡\n    const hostAt = progressByHost.get(hostOf(node.currentSrc || node.src)) ?? 0;\n    if (now - Math.max(startedAt, hostAt) < STALL_MS) return false;\n    if (switchedThisSweep >= STALL_SWITCH_MAX) return false;     // 這一輪換夠了，下一輪再說\n    switchedThisSweep++;\n    loading = false;\n"
  ],
  [
   "    return !loading;                                              // 換成代理後又重新監看 ⇒ 留在名單上（不可被這一輪移除）\n  };\n  const startWatch = () => {\n    const cur = requestedUrl();\n    // GitHub Pages 測試站的縮圖與網頁同源，但切換後仍只向外部圖源請求。\n    if (disposed || !cur || (!isCardThumb(cur) && !isExternalUrl(cur))) { loading = false; return; }\n    if (node.getAttribute('loading') === 'lazy') { loading = false; return; }  // 延遲載入的圖不在畫面上時本來就不會載（舊 Safari 沒有 .loading 屬性）\n    if (width > DEFAULT_PROXY_WIDTH) { loading = false; return; }             // 放大檢視的大圖慢是正常的，不監看\n    if (node.complete) { loading = false; return; }\n",
   "    return !loading;                                              // 換成代理後又重新監看 ⇒ 留在名單上（不可被這一輪移除）\n  };\n  const startWatch = () => {\n    const cur = node.currentSrc || node.src;\n    if (disposed || !cur || !isExternalUrl(cur)) { loading = false; return; }   // 審查 P3-1：換成本站網址時清掉殘留的監看\n    if (node.getAttribute('loading') === 'lazy') { loading = false; return; }  // 延遲載入的圖不在畫面上時本來就不會載（舊 Safari 沒有 .loading 屬性）\n    if (width > DEFAULT_PROXY_WIDTH) { loading = false; return; }             // 放大檢視的大圖慢是正常的，不監看\n    if (node.complete) { loading = false; return; }\n"
  ],
  [
   "  /** 卡住：改走小的代理圖（不升級成官方原圖，避免弱網下位元組放大）；代理本身卡住才交給一般失敗流程。 */\n  const onStall = () => {\n    if (disposed || tries >= MAX_RETRY || !original) return;\n    const cur = requestedUrl();\n    node.setAttribute('data-img-retrying', '1');\n    clear();\n    if (cur.startsWith('https://images.weserv.nl/')) {\n      // 瀏覽器可能沿用仍在等待的同一個代理請求。保留退避，下一次改用最後的原圖備援。\n      tries = Math.max(tries, MAX_RETRY - 1);\n      fail(false);\n      return;\n    }\n    tries = Math.max(tries, 2);                                   // 等同走到「代理」那一步（之後再壞照原本順序：代理→官方原圖＋cache-buster）\n    node.src = proxied(original, width);\n    startWatch();\n",
   "  /** 卡住：改走小的代理圖（不升級成官方原圖，避免弱網下位元組放大）；代理本身卡住才交給一般失敗流程。 */\n  const onStall = () => {\n    if (disposed || tries >= MAX_RETRY || !original) return;\n    const cur = node.currentSrc || node.src;\n    node.setAttribute('data-img-retrying', '1');\n    clear();\n    if (cur.startsWith('https://images.weserv.nl/')) { fail(false); return; }   // 卡住不算「有進度」（複審 P3-1）\n    tries = Math.max(tries, 2);                                   // 等同走到「代理」那一步（之後再壞照原本順序：代理→官方原圖＋cache-buster）\n    node.src = proxied(original, width);\n    startWatch();\n"
  ],
  [
   "    // v6.464：失敗的是本站縮圖（新卡還沒產生縮圖／GitHub Pages 掛掉）⇒ **立刻**改官方原圖，不等退避；\n    //   attempt() 第一次（n=0）設的就是官方原圖（original 永遠是呼叫端傳入的官方網址）。\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = noted && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    timer = setTimeout(attempt, failedThumb ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)]);\n  };\n  const onLoad = () => {\n",
   "    // v6.464：失敗的是本站縮圖（新卡還沒產生縮圖／GitHub Pages 掛掉）⇒ **立刻**改官方原圖，不等退避；\n    //   attempt() 第一次（n=0）設的就是官方原圖（original 永遠是呼叫端傳入的官方網址）。\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    timer = setTimeout(attempt, failedThumb ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)]);\n  };\n  const onLoad = () => {\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.722';\n",
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.721';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.722\n",
   "6.721\n"
  ]
 ],
 "static/changelog.html": [
  [
   "<details open>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n        <div class=\"log-body\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n      </details>\n",
   "<details open>\n        <summary><span class=\"ver-badge\">v6.720</span> <b>錦標賽回放上鎖的判定更準確</b><br>賽程表上標著🔒的回放也可以按，由伺服器確認是否真的是本輪對手的場次；被鎖住或需要登入時會說明原因。</summary>\n        <div class=\"log-body\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n      </details>\n"
  ],
  [
   "        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n        <div class=\"log-body\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n      </details>\n      <details data-ver=\"v6.705\">\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n      </details>\n      <details data-ver=\"v6.703\">\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n",
   "        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n        <div class=\"log-body\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n        <div class=\"log-body\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n      </details>\n      <details data-ver=\"v6.703\">\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n"
  ],
  [
   "      <details data-ver=\"v6.673\">\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n",
   "      <details data-ver=\"v6.673\">\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n      </details>\n      <details data-ver=\"v6.672\">\n        <summary><span class=\"ver-badge\">v6.672</span> <b>新擴充包「波導探求者」上架</b><br>12 月 4 日發售的擴充包「波導探求者」（M7）78 張卡已加入卡牌資料庫，全部卡片效果都已實裝，可以直接組牌、對戰。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n"
  ]
 ],
 "static/changelog-bodies.html": [
  [
   "<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n<div class=\"log-body\" data-ver=\"v6.697\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n",
   "<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n<div class=\"log-body\" data-ver=\"v6.697\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n"
  ],
  [
   "・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n<div class=\"log-body\" data-ver=\"v6.673\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n",
   "・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n<div class=\"log-body\" data-ver=\"v6.673\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n<div class=\"log-body\" data-ver=\"v6.672\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n・同時補上官方新公布的 M-P 特典卡 15 張（波導探求者同名卡與基本能量）與「30th CELEBRATION」高編號卡 4 張（杖尾鱗甲龍、超夢ex、夢幻ex、耿鬼ex）。\n・超音波幼蟲｜震顫翅：手牌的這張卡拖到桌墊上就能發動。\n・巴布土撥｜二連打：比照「祭典樂舞」，同一個招式可以再使用第 2 次。\n・卡面寫「這個情況下」的追加效果（例：連擊武道熊師｜水流連打），要真的完成前面的動作才會發生。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n"
  ]
 ],
 "static/changelog-archive.html": [
  [
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.672</span> <b>新擴充包「波導探求者」上架</b><br>12 月 4 日發售的擴充包「波導探求者」（M7）78 張卡已加入卡牌資料庫，全部卡片效果都已實裝，可以直接組牌、對戰。</summary>\n        <div class=\"log-body\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n・同時補上官方新公布的 M-P 特典卡 15 張（波導探求者同名卡與基本能量）與「30th CELEBRATION」高編號卡 4 張（杖尾鱗甲龍、超夢ex、夢幻ex、耿鬼ex）。\n・超音波幼蟲｜震顫翅：手牌的這張卡拖到桌墊上就能發動。\n・巴布土撥｜二連打：比照「祭典樂舞」，同一個招式可以再使用第 2 次。\n・卡面寫「這個情況下」的追加效果（例：連擊武道熊師｜水流連打），要真的完成前面的動作才會發生。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.671</span> <b>瑞士輪未到場且已有敗場，自動棄賽</b><br>玩家建議：瑞士輪常常有人輸了之後就不再出現，對手每輪都要空等。改成未到場時若之前已有 1 敗以上，就自動棄賽、後續輪次不再排入配對。</summary>\n        <div class=\"log-body\">・適用所有瑞士輪（網站賽與社群賽）；複賽不受影響。\n・「敗」包含一般敗、未到場敗、雙方皆判敗的場次。\n",
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.671</span> <b>瑞士輪未到場且已有敗場，自動棄賽</b><br>玩家建議：瑞士輪常常有人輸了之後就不再出現，對手每輪都要空等。改成未到場時若之前已有 1 敗以上，就自動棄賽、後續輪次不再排入配對。</summary>\n        <div class=\"log-body\">・適用所有瑞士輪（網站賽與社群賽）；複賽不受影響。\n・「敗」包含一般敗、未到場敗、雙方皆判敗的場次。\n"
  ]
 ]
};

export function revertV6722IfPresent(path, source) {
  let text = normEol(String(source));
  const pairs = V6722_PAIRS[path];
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6722 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
