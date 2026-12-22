// v6.749 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.748）。
//   歷史守衛的還原鏈由新到舊：revert-v6748 先呼叫本檔，把 v6.749 的改動退回 v6.748。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6750IfPresent } from './revert-v6750-board-no-record.mjs';   // ⭐v6.750：還原鏈由新到舊，先退回 v6.749

export const V6749_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.749';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.749';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.748';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.749';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.749';\n",
    "\n */\nexport const VERSION = '6.748';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  }\n  /** 這台裝置報名這場時選的先後攻；沒有紀錄（例如在別台裝置報名）⇒ null，畫面就不顯示這一項（⭐v6.749：以前會誤寫成「隨機」）。 */\n  function readCoinPref(eventId: string): string | null { try { return localStorage.getItem(`ptcg_tourn_coinpref_${eventId}`); } catch { return null; } }\n  function saveCoinPref(eventId: string, pref: string): void { try { localStorage.setItem(`ptcg_tourn_coinpref_${eventId}`, pref); } catch { /* ignore */ } }\n",
  "pairs": [
   [
    "\n  }\n  /** 這台裝置報名這場時選的先後攻；沒有紀錄（例如在別台裝置報名）⇒ null，畫面就不顯示這一項（⭐v6.749：以前會誤寫成「隨機」）。 */\n  function readCoinPref(eventId: string): string | null { try { return localStorage.getItem(`ptcg_tourn_coinpref_${eventId}`); } catch { return null; } }\n  function saveCoinPref(eventId: string, pref: string): void { try { localStorage.setItem(`ptcg_tourn_coinpref_${eventId}`, pref); } catch { /* ignore */ } }\n",
    "\n  }\n  function readCoinPref(eventId: string): string { try { return localStorage.getItem(`ptcg_tourn_coinpref_${eventId}`) ?? 'random'; } catch { return 'random'; } }\n  function saveCoinPref(eventId: string, pref: string): void { try { localStorage.setItem(`ptcg_tourn_coinpref_${eventId}`, pref); } catch { /* ignore */ } }\n"
   ],
   [
    "\n      const r = await tApi('/propose', { format: tProposeFormat, rallyMin: tProposeRally, eventName: tProposeName.trim(), nickname: nick, deckName: deck.name, deckEntries: deck.entries, coinPref: tCoinPref, deckId: deck.id });\n      if (r?.error) tError = r.error; else { if (r?.event?._id) saveCoinPref(r.event._id, tCoinPref); tProposeOpen = false; tProposeName = ''; await tournLoadEvent(); }   // ⭐v6.749 發起者自動報名 ⇒ 也要記下先後攻（以前漏了，報名資訊一律顯示「隨機」）\n    } catch (e: any) { tError = '發起失敗：' + String(e?.message ?? e); } finally { tBusy = false; }\n",
    "\n      const r = await tApi('/propose', { format: tProposeFormat, rallyMin: tProposeRally, eventName: tProposeName.trim(), nickname: nick, deckName: deck.name, deckEntries: deck.entries, coinPref: tCoinPref, deckId: deck.id });\n      if (r?.error) tError = r.error; else { tProposeOpen = false; tProposeName = ''; await tournLoadEvent(); }\n    } catch (e: any) { tError = '發起失敗：' + String(e?.message ?? e); } finally { tBusy = false; }\n"
   ],
   [
    "\n            <label class=\"tourn-field\">你的牌組（需 60 張）\n              <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => tApplyDeckCoinPref((e.target as HTMLSelectElement).value)} disabled={tBusy}>\n                <option value=\"\" disabled>— 請選擇牌組 —</option>\n",
    "\n            <label class=\"tourn-field\">你的牌組（需 60 張）\n              <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => tApplyDeckCoinPref((e.target as HTMLSelectElement).value)}>\n                <option value=\"\" disabled>— 請選擇牌組 —</option>\n"
   ],
   [
    "\n            <label class=\"tourn-field\">硬幣勝出時，你要：\n              <select class=\"deck-select\" bind:value={tCoinPref} disabled={tBusy}><option value=\"random\">隨機（不指定）</option><option value=\"first\">先攻</option><option value=\"second\">後攻</option></select>\n              <span class=\"tourn-coin-hint\">（贏得開場擲硬幣時，依此自動安排；輸的話由對手決定）</span>\n            </label>\n",
    "\n            <label class=\"tourn-field\">硬幣勝出時，你要：\n              <select class=\"deck-select\" bind:value={tCoinPref}><option value=\"random\">隨機（不指定）</option><option value=\"first\">先攻</option><option value=\"second\">後攻</option></select>\n            </label>\n"
   ],
   [
    "\n                <label class=\"tourn-field\">選擇牌組（需 60 張）\n                  <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => tApplyDeckCoinPref((e.target as HTMLSelectElement).value)} disabled={tBusy}>\n                    <option value=\"\" disabled>— 請選擇牌組 —</option>\n",
    "\n                <label class=\"tourn-field\">選擇牌組（需 60 張）\n                  <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => tApplyDeckCoinPref((e.target as HTMLSelectElement).value)}>\n                    <option value=\"\" disabled>— 請選擇牌組 —</option>\n"
   ],
   [
    "\n                <label class=\"tourn-field\">硬幣勝出時，你要：\n                  <select class=\"deck-select\" bind:value={tCoinPref} disabled={tBusy}>\n                    <option value=\"random\">隨機（不指定）</option>\n",
    "\n                <label class=\"tourn-field\">硬幣勝出時，你要：\n                  <select class=\"deck-select\" bind:value={tCoinPref}>\n                    <option value=\"random\">隨機（不指定）</option>\n"
   ],
   [
    "\n          {#if ev.registered}\n            <p class=\"reg-ok\">✅ 你已報名 ｜ 暱稱：<b>{ev.myName}</b> ｜ 鎖定牌組：<b>{ev.myDeckName ?? '（已選定）'}</b>{#if ev.myCoinPref ?? readCoinPref(ev._id)} ｜ 先後攻：<b>{coinPrefLabel(ev.myCoinPref ?? readCoinPref(ev._id))}</b>{/if}</p>\n            {#if ev.status === 'registration'}<button class=\"btn-secondary small\" onclick={() => tournUnregister(ev._id)} disabled={tBusy}>退賽</button>{/if}\n",
    "\n          {#if ev.registered}\n            <p class=\"reg-ok\">✅ 你已報名 ｜ 暱稱：<b>{ev.myName}</b> ｜ 鎖定牌組：<b>{ev.myDeckName ?? '（已選定）'}</b> ｜ 先後攻：<b>{coinPrefLabel(ev.myCoinPref ?? readCoinPref(ev._id))}</b></p>\n            {#if ev.status === 'registration'}<button class=\"btn-secondary small\" onclick={() => tournUnregister(ev._id)} disabled={tBusy}>退賽</button>{/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n        <div class=\"log-body\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n        <div class=\"log-body\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.697</span> <b>修正：在對手回合被放到場上的寶可夢（例如配樂之笛、花舞鳥「歡迎舞」），到自己的回合可以正常進化</b><br>依官方判例：剛放置於場上的寶可夢只有「放上場的那個回合」不能進化。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.734\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<div class=\"log-body\" data-ver=\"v6.702\">依官方判例（激動渦輪可對備戰的狠辣椒ex附基本【火】能量；感應【超】能量附在小碎鑽可搜尋；活力森林不能讓手牌的狠辣椒ex進化），在場上的寶可夢一律以「此刻的屬性」判定，多種屬性也只算一次。本次一起修正的效果：顫弦蠑螈｜惡棍衝天、桃歹郎ex｜支配鎖鏈、阿杏的秘招、衝浪海灘、花舞鳥ex｜激動渦輪、希特隆的機智、風速狗｜懲治獠牙、闇黑酋雷姆ex｜冰河期、鹽石巨靈｜力之鹽、比克提尼｜勝利聲援、裙兒小姐｜大晴天、白海獅｜厚脂肪、全金屬實驗室、鐵之防禦強化、險惡廢墟、暗黑鈴、危險密林、妖精領域、花岩怪｜怨恨旋渦、影藏、獵斑魚｜潛者捕捉、龍之秘藥、吉普索、合金建造、鱗片律動、X啟動、勾魂眼｜動怒爪、頭巾混混｜無賴攻擊、龐岩怪｜復仇加農炮、電擊魔獸｜漏電關節等。另外修正三個同類問題：化石在場上（【無】屬性的【基礎】寶可夢）也會受到爆炸頭水牛｜捲牆的減傷；白海獅｜厚脂肪在戰鬥場時沒有減傷（v6.527 起）；鍬農炮蟲｜伏特替換原本可以換上任何備戰寶可夢，現在只能換上【雷】寶可夢。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n        <div class=\"log-body\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n        <div class=\"log-body\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.735\">\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n        <div class=\"log-body\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.702\">\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.749\n",
  "pairs": [
   [
    "6.749\n",
    "6.748\n"
   ]
  ]
 }
};

export function revertV6749IfPresent(path, source) {
  const edit = V6749_EDITS[path];
  let text = revertV6750IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6749 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
