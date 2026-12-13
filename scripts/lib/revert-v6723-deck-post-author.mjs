// v6.723：供既有守衛精確還原牌組投稿與升版配套。
import assert from 'node:assert/strict';
import { revertV6724IfPresent } from './revert-v6724-profile-post-engagement.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6723_PAIRS = {
 "oracle-admin/server_admin_patch.js": [
  [
   "      });\n\n      // ════════ 投稿（一般）════════\n      // >>> v205-deck-post-author-and-quota\n      async function dpDefaultAuthorName(id) {\n        const email = _frNormEmail(id.email);\n        if (email) {\n          try {\n            const profile = await db.collection(PROF_COLL).findOne({ _id: email }, { projection: { _id: 0, nick: 1 } });\n            const nick = _profCleanText(profile?.nick, PROF_NICK_MAX);\n            if (nick) return nick;\n          } catch (_e) { /* 名片暫時讀不到，沿用原有的報名暱稱備援。 */ }\n        }\n        // 報名暱稱可能曾以帳號名稱預填，舊資料會保留截短的 Email 前綴。\n        const prefix = email?.split('@')[0] || '';\n        const emailDefaults = new Set([prefix, prefix.slice(0, 16), prefix.slice(0, 24), email?.slice(0, 16), email?.slice(0, 24)]);\n        for (const candidate of [await getLastRegisteredNick(id.uid), id.name]) {\n          if (typeof candidate !== 'string') continue;\n          const name = candidate.trim();\n          if (name && !_frNormEmail(name) && !emailDefaults.has(name.toLowerCase())) return name;\n        }\n        return '玩家';\n      }\n      function dpHasUnlimitedPosts(id) {\n        return id.verified === true && id.emailVerified === true && _frNormEmail(id.email) === 'admin@ptcg-tw-sim.com';\n      }\n      // <<< v205-deck-post-author-and-quota\n      async function dpInsert(id, { deckName, entries, notes, tournament, authorName }) {\n        const norm = dpNormalizeEntries(entries);\n        if (!norm) return { error: '牌組資料格式不正確', code: 400 };\n",
   "      });\n\n      // ════════ 投稿（一般）════════\n      async function dpInsert(id, { deckName, entries, notes, tournament, authorName }) {\n        const norm = dpNormalizeEntries(entries);\n        if (!norm) return { error: '牌組資料格式不正確', code: 400 };\n"
  ],
  [
   "        const dup = await DPOSTS.findOne(dupQ, { projection: { _id: 1 } });\n        if (dup) return { error: '你已經投稿過同樣內容的牌組了', code: 409 };\n        const now = Date.now();\n        if (!dpHasUnlimitedPosts(id)) {\n          const [dayCount, aliveCount] = await Promise.all([\n            DPOSTS.countDocuments({ uid: id.uid, createdAt: { $gt: now - 86400000 } }),\n            DPOSTS.countDocuments({ uid: id.uid, status: { $ne: 'deleted' } }),\n          ]);\n          if (dayCount >= DP_PER_DAY) return { error: '今天的投稿次數已達上限（每日 ' + DP_PER_DAY + ' 篇）', code: 429 };\n          if (aliveCount >= DP_ALIVE_CAP) return { error: '你的投稿數已達上限（' + DP_ALIVE_CAP + ' 篇），請先刪除舊的', code: 429 };\n        }\n        const postingName = tournament ? (authorName || '玩家') : await dpDefaultAuthorName(id);\n        const doc = {\n          _id: 'dp_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10),\n          status: 'published',\n",
   "        const dup = await DPOSTS.findOne(dupQ, { projection: { _id: 1 } });\n        if (dup) return { error: '你已經投稿過同樣內容的牌組了', code: 409 };\n        const now = Date.now();\n        const [dayCount, aliveCount] = await Promise.all([\n          DPOSTS.countDocuments({ uid: id.uid, createdAt: { $gt: now - 86400000 } }),\n          DPOSTS.countDocuments({ uid: id.uid, status: { $ne: 'deleted' } }),\n        ]);\n        if (dayCount >= DP_PER_DAY) return { error: '今天的投稿次數已達上限（每日 ' + DP_PER_DAY + ' 篇）', code: 429 };\n        if (aliveCount >= DP_ALIVE_CAP) return { error: '你的投稿數已達上限（' + DP_ALIVE_CAP + ' 篇），請先刪除舊的', code: 429 };\n        const doc = {\n          _id: 'dp_' + now.toString(36) + '_' + Math.random().toString(36).slice(2, 10),\n          status: 'published',\n"
  ],
  [
   "          email: id.email || null,\n          // ⚠ 賽事投稿要用「**報名這場賽事時填的暱稱**」（歸檔的 players[].name），\n          //   不是帳號當下的顯示名 —— 玩家改過帳號暱稱時，公布欄上的名字才會跟賽程表對得起來。\n          authorName: Array.from(String(postingName)).slice(0, 24).join(''),\n          deckName: String(deckName || '牌組').slice(0, DP_MAX_NAME),\n          notes: String(notes || '').slice(0, DP_MAX_NOTES),\n          entries: norm,\n",
   "          email: id.email || null,\n          // ⚠ 賽事投稿要用「**報名這場賽事時填的暱稱**」（歸檔的 players[].name），\n          //   不是帳號當下的顯示名 —— 玩家改過帳號暱稱時，公布欄上的名字才會跟賽程表對得起來。\n          //   一般投稿由呼叫端帶「最近一次報名的暱稱」；都沒有才退回 id.name\n          //   （⚠ 那可能是 email 前綴，是最後手段而不是預設值）。\n          authorName: String(authorName || id.name || '玩家').slice(0, 24),\n          deckName: String(deckName || '牌組').slice(0, DP_MAX_NAME),\n          notes: String(notes || '').slice(0, DP_MAX_NOTES),\n          entries: norm,\n"
  ],
  [
   "          if (!dpRate('p:' + id.uid, DP_POST_COOLDOWN, 1)) return res.status(429).json({ error: '投稿太頻繁，請稍候再試' });\n          const b = req.body || {};\n          if (JSON.stringify(b).length > 32768) return res.status(413).json({ error: '資料過大' });\n          const r = await dpInsert(id, {\n            deckName: b.deckName, entries: b.entries, notes: b.notes, tournament: null,\n          });\n          if (r.error) {\n            // 400 = 內容不合格（牌組不合法／格式錯）⇒ 不該扣冷卻，否則玩家換一副就撞 429。\n",
   "          if (!dpRate('p:' + id.uid, DP_POST_COOLDOWN, 1)) return res.status(429).json({ error: '投稿太頻繁，請稍候再試' });\n          const b = req.body || {};\n          if (JSON.stringify(b).length > 32768) return res.status(413).json({ error: '資料過大' });\n          // v6.144：一般投稿的顯示名預設用「最近一次報名的暱稱」。\n          //   ⚠ 不能直接用 id.name —— token 沒 displayName 時它是 email 前綴（玩家回報的就是這個）。\n          const _defaultNick = await getLastRegisteredNick(id.uid);\n          const r = await dpInsert(id, {\n            deckName: b.deckName, entries: b.entries, notes: b.notes, tournament: null,\n            authorName: _defaultNick || undefined,\n          });\n          if (r.error) {\n            // 400 = 內容不合格（牌組不合法／格式錯）⇒ 不該扣冷卻，否則玩家換一副就撞 429。\n"
  ]
 ],
 "oracle-admin/admin.html": [
  ["const CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.723', internal:true, dup:true, summaryHtml:'<b>官方帳號牌組投稿額度</b>', bodyHtml:'已驗證的官方帳號免除 24 小時投稿篇數與未刪除投稿總篇數上限，保留冷卻與去重。' },\n  { ver:'v6.667',", "const CL_ADMIN_ONLY_ENTRIES = [ { ver:'v6.667',"],
  [
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.723';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.722';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.723';\n",
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.722';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.723\n",
   "6.722\n"
  ]
 ],
 "static/changelog.html": [
  [
   "<details open>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n        <div class=\"log-body\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n",
   "<details open>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n        <div class=\"log-body\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n      </details>\n"
  ],
  [
   "        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n        <div class=\"log-body\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n      </details>\n      <details data-ver=\"v6.706\">\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n      </details>\n      <details data-ver=\"v6.705\">\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n",
   "        <summary><span class=\"ver-badge\">v6.707</span> <b>牌組公布欄新增牌組圖，修正抽牌紀錄</b><br>查看牌組時可放大卡圖並下載 PNG。</summary>\n        <div class=\"log-body\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.706</span> <b>修正平板點按場上卡牌時閃出大圖</b><br>點按場上卡牌時直接開啟詳細資料。</summary>\n        <div class=\"log-body\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n      </details>\n      <details data-ver=\"v6.705\">\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n"
  ],
  [
   "      <details data-ver=\"v6.674\">\n        <summary><span class=\"ver-badge\">v6.674</span> <b>錦標賽通知收不到時，大廳直接提示原因與修正方式</b><br>已報名賽事、但這台裝置收不到報到與進場通知時，錦標賽大廳的賽事清單上方會直接顯示原因（例如 iPhone 要先加入主畫面、通知被封鎖、與伺服器的連線沒建立成功），並提供「開啟通知」或「重新連線」按鈕。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n",
   "      <details data-ver=\"v6.674\">\n        <summary><span class=\"ver-badge\">v6.674</span> <b>錦標賽通知收不到時，大廳直接提示原因與修正方式</b><br>已報名賽事、但這台裝置收不到報到與進場通知時，錦標賽大廳的賽事清單上方會直接顯示原因（例如 iPhone 要先加入主畫面、通知被封鎖、與伺服器的連線沒建立成功），並提供「開啟通知」或「重新連線」按鈕。</summary>\n      </details>\n      <details data-ver=\"v6.673\">\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n"
  ]
 ],
 "static/changelog-bodies.html": [
  [
   "<div class=\"log-body\" data-ver=\"v6.706\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n",
   "<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n"
  ],
  [
   "<div class=\"log-body\" data-ver=\"v6.674\">・之前通知狀態只顯示在「🪪 個人資料」分頁，報名後不容易發現自己其實收不到通知；現在報名中的賽事還沒結束時，大廳就會提醒。\n・iPhone／iPad 必須用 Safari 的分享鈕「加入主畫面」，再從主畫面圖示開啟本站，才收得到關掉畫面後的通知。\n・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n",
   "<div class=\"log-body\" data-ver=\"v6.674\">・之前通知狀態只顯示在「🪪 個人資料」分頁，報名後不容易發現自己其實收不到通知；現在報名中的賽事還沒結束時，大廳就會提醒。\n・iPhone／iPad 必須用 Safari 的分享鈕「加入主畫面」，再從主畫面圖示開啟本站，才收得到關掉畫面後的通知。\n・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n<div class=\"log-body\" data-ver=\"v6.673\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n"
  ]
 ],
 "static/changelog-archive.html": [
  [
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n        <div class=\"log-body\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.672</span> <b>新擴充包「波導探求者」上架</b><br>12 月 4 日發售的擴充包「波導探求者」（M7）78 張卡已加入卡牌資料庫，全部卡片效果都已實裝，可以直接組牌、對戰。</summary>\n        <div class=\"log-body\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n",
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.672</span> <b>新擴充包「波導探求者」上架</b><br>12 月 4 日發售的擴充包「波導探求者」（M7）78 張卡已加入卡牌資料庫，全部卡片效果都已實裝，可以直接組牌、對戰。</summary>\n        <div class=\"log-body\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n"
  ]
 ]
};

export function revertV6723IfPresent(path, source) {
  let text = revertV6724IfPresent(path, normEol(source));
  const pairs = V6723_PAIRS[path];
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [from, to] of pairs) {
    assert.equal(text.split(from).length, 2, 'v6723 還原錨點必須唯一：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
