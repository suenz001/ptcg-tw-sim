// v6.685 的歷史差異只供還原守衛使用。
import assert from 'node:assert/strict';
import { revertV6686IfPresent } from './revert-v6686-evolution-energy.mjs';

export const V6685_PAIRS = {
 "oracle-admin/server_admin_patch.js": [
  [
   "          const cid = String(e.cardId == null ? '' : e.cardId);\n          const n = Number(e.count);\n          // >>> v6685-deck-post-card-id\n          // 雙連競技場的另一半由站內卡池分配獨立卡號（例如 19622-1）。\n          // 只放行卡池已收錄的非純數字卡號，舊數字卡號交給既有牌組驗證。\n          if (!/^[0-9]+$/.test(cid) && !TPOOL.has(cid)) return null;\n          // <<< v6685-deck-post-card-id\n          if (!Number.isInteger(n) || n < 1 || n > 60) return null;\n          merged.set(cid, (merged.get(cid) || 0) + n);\n",
   "          const cid = String(e.cardId == null ? '' : e.cardId);\n          const n = Number(e.count);\n          if (!/^[0-9]+$/.test(cid)) return null;\n          if (!Number.isInteger(n) || n < 1 || n > 60) return null;\n          merged.set(cid, (merged.get(cid) || 0) + n);\n"
  ]
 ],
 "oracle-admin/admin.html": [
  [
   "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.685';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
   "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.684';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.685';\n",
   " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.684';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.685\n",
   "6.684\n"
  ]
 ],
 "static/changelog.html": [
  [
   "        <summary><span class=\"ver-badge\">v6.650</span> <b>回放：時間軸標出回合與昏厥，手機新增詳情面板</b><br>回放的時間軸上會標出每個回合的開始與寶可夢昏厥的位置，點一下就能跳過去；手機版多了可收合的詳情面板。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
   "        <summary><span class=\"ver-badge\">v6.650</span> <b>回放：時間軸標出回合與昏厥，手機新增詳情面板</b><br>回放的時間軸上會標出每個回合的開始與寶可夢昏厥的位置，點一下就能跳過去；手機版多了可收合的詳情面板。</summary>\n      </details>\n      <details data-ver=\"v6.649\">\n        <summary><span class=\"ver-badge\">v6.649</span> <b>回放：鍵盤快捷鍵、步驟摘要與紀錄定位</b><br>看回放時可以用鍵盤操作，對戰紀錄會顯示這一步發生了什麼，也能直接跳到某一行發生的那一步。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
  ],
  [
   "・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n      </details>\n      <details data-ver=\"v6.673\">\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n      </details>\n      <details data-ver=\"v6.672\">\n",
   "・提醒可以按 ✕ 先收起來；修好之後就不會再出現。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.673</span> <b>沉重接力棒可以自己挑要改附的能量、吉憲的熱血在備戰區沒有寶可夢時也能使用</b><br>沉重接力棒：身上附了 4 張以上基本能量被打倒時，現在可以從全部基本能量裡自己挑最多 3 張改附。吉憲的熱血：備戰區沒有寶可夢時也能選戰鬥寶可夢放回牌庫（放回後場上沒有寶可夢會判敗）。</summary>\n        <div class=\"log-body\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n      </details>\n      <details data-ver=\"v6.672\">\n"
  ],
  [
   "<details open>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n        <div class=\"log-body\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n        <div class=\"log-body\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n",
   "<details open>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n        <div class=\"log-body\">選擇丟棄指定個數時，整張特殊能量所提供的單位可超過需求，選中的卡片張數仍受限制。撤退選擇無法支付時可在原視窗重選。</div>\n"
  ]
 ],
 "static/changelog-bodies.html": [
  [
   "<div class=\"log-body\" data-ver=\"v6.650\">・時間軸下方的細線是每個回合的開始，上方的 ● ◆ 是兩位玩家的寶可夢昏厥的位置（對手拿到獎賞卡的那幾次）；相近的會合併並顯示數量。點記號就會跳到那一步（會停下自動播放）。旁邊有圖例。\n・手機版：點回放控制列中間的步數（▾），打開「詳情」可以看到這一步發生了什麼，以及放大的時間軸記號，方便點選；預設是收起的，不會蓋到手牌與下方操作。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
   "<div class=\"log-body\" data-ver=\"v6.650\">・時間軸下方的細線是每個回合的開始，上方的 ● ◆ 是兩位玩家的寶可夢昏厥的位置（對手拿到獎賞卡的那幾次）；相近的會合併並顯示數量。點記號就會跳到那一步（會停下自動播放）。旁邊有圖例。\n・手機版：點回放控制列中間的步數（▾），打開「詳情」可以看到這一步發生了什麼，以及放大的時間軸記號，方便點選；預設是收起的，不會蓋到手牌與下方操作。</div>\n<div class=\"log-body\" data-ver=\"v6.649\">・鍵盤：← / → 上一步／下一步，Shift + ← / → 上一回合／下一回合，空白鍵 播放／暫停（在輸入框裡打字、或開著卡片放大等視窗時不會作用）。\n・對戰紀錄最下方會顯示這一步是誰做了什麼；沒有新紀錄的步驟顯示「盤面更新」。\n・對戰紀錄裡，這一步新增的那幾行會用黃框標出；每一行前面的 ↗ 可以直接跳到那一行發生的那一步。\n・對戰紀錄下方的「📜 整局」可以列出整場的紀錄（還沒發生的會變淡），預設仍然只看到目前這一步為止。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
  ],
  [
   "<div class=\"log-body\" data-ver=\"v6.673\">・沉重接力棒：之前身上有 4～5 張基本能量時，選單只會列出最先附上的 3 張；現在全部基本能量都列出來，由玩家挑最多 3 張。觸發條件不變：撤退所需的能量剛好 4 個（含重力之玉、咒縛火焰等效果加減後）、在戰鬥場上受到對手寶可夢招式的傷害而昏厥。\n・吉憲的熱血：備戰區沒有寶可夢時，也可以選戰鬥場上的【水】寶可夢放回牌庫；放回後場上沒有寶可夢，依規則判敗。電腦對手不會這樣用。</div>\n<div class=\"log-body\" data-ver=\"v6.672\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n",
   "<div class=\"log-body\" data-ver=\"v6.672\">・新增 78 張（J 標）：超級路卡利歐Zex、超級阿勃梭魯Zex、超級烈咬陸鯊Zex、超級晶光花ex、蜥蜴王ex、浮潛鼬ex、象徵鳥ex、托戈德瑪爾ex 等。\n・新訓練家：牽絆披帶、可爾妮的全力、吉憲的熱血、記者、戰鬥體育場。\n"
  ]
 ],
 "static/changelog-archive.html": [
  [
   "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.649</span> <b>回放：鍵盤快捷鍵、步驟摘要與紀錄定位</b><br>看回放時可以用鍵盤操作，對戰紀錄會顯示這一步發生了什麼，也能直接跳到某一行發生的那一步。</summary>\n        <div class=\"log-body\">・鍵盤：← / → 上一步／下一步，Shift + ← / → 上一回合／下一回合，空白鍵 播放／暫停（在輸入框裡打字、或開著卡片放大等視窗時不會作用）。\n・對戰紀錄最下方會顯示這一步是誰做了什麼；沒有新紀錄的步驟顯示「盤面更新」。\n・對戰紀錄裡，這一步新增的那幾行會用黃框標出；每一行前面的 ↗ 可以直接跳到那一行發生的那一步。\n・對戰紀錄下方的「📜 整局」可以列出整場的紀錄（還沒發生的會變淡），預設仍然只看到目前這一步為止。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.648</span> <b>自動配對成功後直接進入對戰</b><br>自動配對雙方按下接受後，不再顯示房間畫面，直接進入擲硬幣與準備階段。</summary>\n        <div class=\"log-body\">自動配對成功、雙方都按下接受後，畫面會一直顯示「正在進入對戰…」，直到對戰畫面出來（擲硬幣決定先後攻、放置寶可夢）。過程中不會再看到房間畫面，也不會誤按到房間裡的按鈕。若建立對戰時出了問題，才會回到房間或大廳並顯示原因。</div>\n",
   "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.648</span> <b>自動配對成功後直接進入對戰</b><br>自動配對雙方按下接受後，不再顯示房間畫面，直接進入擲硬幣與準備階段。</summary>\n        <div class=\"log-body\">自動配對成功、雙方都按下接受後，畫面會一直顯示「正在進入對戰…」，直到對戰畫面出來（擲硬幣決定先後攻、放置寶可夢）。過程中不會再看到房間畫面，也不會誤按到房間裡的按鈕。若建立對戰時出了問題，才會回到房間或大廳並顯示原因。</div>\n"
  ]
 ]
};

export function revertV6685IfPresent(path, source) {
  let text = revertV6686IfPresent(path, source);
  const pairs = V6685_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6685 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
