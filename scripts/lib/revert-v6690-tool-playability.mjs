// v6.690 歷史守衛的精確還原，逐區塊回到 v6.689。
import assert from 'node:assert/strict';
import { revertV6691IfPresent } from './revert-v6691-hidden-damage.mjs';

export const V6690_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.690';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.689';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.690';\n",
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.689';\n"
  ]
 ],
 "src/lib/game/effects/cards/tools.ts": [
  [
   "    const capacityOk = !pk.toolAttached\n      || (relayActive && isLotomFamily(pool.get(pk.cardId)) && (pk.extraTools?.length ?? 0) < 1);\n    if (!capacityOk) return false;\n    // 只檢查限制附加對象的道具。\n    if (!gate) return true;\n    const card = pool.get(pk.cardId);\n    return card ? gate(card) : false;\n",
   "    const capacityOk = !pk.toolAttached\n      || (relayActive && isLotomFamily(pool.get(pk.cardId)) && (pk.extraTools?.length ?? 0) < 1);\n    if (!capacityOk) return false;\n    // holder gate（核心記憶碟 等限定持有者）\n    if (!gate) return true;\n    const card = pool.get(pk.cardId);\n    return card ? gate(card) : false;\n"
  ],
  [
   "    const targetName2 = targetCard?.name ?? '?';\n    if (lotomFamily && relayActive && currentExtraCount < 1) {\n      // gate 通過 → push 進 extraTools\n      // 多重轉接只增加容量，仍須通過道具的附加對象檢查。\n      const gateFn = TOOL_ATTACH_GATE.get(toolName2);\n      if (gateFn && targetCard && !gateFn(targetCard)) {\n        return updatePlayer(\n",
   "    const targetName2 = targetCard?.name ?? '?';\n    if (lotomFamily && relayActive && currentExtraCount < 1) {\n      // gate 通過 → push 進 extraTools\n      // 注意：先檢查 TOOL_ATTACH_GATE（核心記憶碟 等限定 holder）\n      const gateFn = TOOL_ATTACH_GATE.get(toolName2);\n      if (gateFn && targetCard && !gateFn(targetCard)) {\n        return updatePlayer(\n"
  ],
  [
   "  }\n  const targetName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';\n  const toolName = pool.get(toolInst.cardId)?.name ?? '道具';\n  // v2.214：TOOL_ATTACH_GATE — 道具卡本身的附加對象限制。\n  const gate = TOOL_ATTACH_GATE.get(toolName);\n  if (gate && target) {\n    const targetCard = pool.get(target.cardId);\n",
   "  }\n  const targetName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';\n  const toolName = pool.get(toolInst.cardId)?.name ?? '道具';\n  // v2.214：TOOL_ATTACH_GATE — 限定 holder（例：核心記憶碟 只能附超級基格爾德ex）\n  const gate = TOOL_ATTACH_GATE.get(toolName);\n  if (gate && target) {\n    const targetCard = pool.get(target.cardId);\n"
  ],
  [
   "//   讓檔尾的 guard 自動登記也用同一份名單（含 氣球 / 龐克頭盔 / 等沒有 TOOL_* hook 的純機械道具）。\nexport const ATTACH_TOOL_NAMES = new Set<string>([\n  '氣球', '龐克頭盔',\n  // >>> v6690-tool-playability\n  // 附加效果與可用性由同一張表登記。只手動登記效果會漏掉擲幣前的合法對象檢查。\n  '超級烈空坐帽子',\n  '招式學習器 螢石',\n  '核心記憶碟',\n  // <<< v6690-tool-playability\n  // v3.04 hotfix: inline-handled tools（engine.ts hardcoded 名字檢查，沒在任何 TOOL_* Map 裡）\n  // 必須顯式加入此 Set，否則檔尾 auto-register loop 抓不到 → engine PLAY_TRAINER 走 isTool 分支\n  // 但 TRAINER_EFFECTS 沒 entry → 報「效果尚未實裝」並把卡刪除！v2.149 璀璨結晶 等入坑案例\n",
   "//   讓檔尾的 guard 自動登記也用同一份名單（含 氣球 / 龐克頭盔 / 等沒有 TOOL_* hook 的純機械道具）。\nexport const ATTACH_TOOL_NAMES = new Set<string>([\n  '氣球', '龐克頭盔',\n  // v3.04 hotfix: inline-handled tools（engine.ts hardcoded 名字檢查，沒在任何 TOOL_* Map 裡）\n  // 必須顯式加入此 Set，否則檔尾 auto-register loop 抓不到 → engine PLAY_TRAINER 走 isTool 分支\n  // 但 TRAINER_EFFECTS 沒 entry → 報「效果尚未實裝」並把卡刪除！v2.149 璀璨結晶 等入坑案例\n"
  ],
  [
   "// 1. TOOL_ATTACH_GATE — 附加閘門\n//    - fn(holderCard) => boolean (true = 可附加)\n//    - 在 attach-tool resolver 檢查；返 false 則退回手牌並 log\n//    - 只用在卡面確實限制可附加對象的道具；招式使用者限制另行判定。\n//\n// 2. TOOL_END_TURN_DISCARD — 持有方自己回合結束時自動棄\n//    - 在 engine.ts END_TURN handler 觸發（在 力之沙漏 hook 附近）\n",
   "// 1. TOOL_ATTACH_GATE — 附加閘門\n//    - fn(holderCard) => boolean (true = 可附加)\n//    - 在 attach-tool resolver 檢查；返 false 則退回手牌並 log\n//    - 用例：核心記憶碟 只能附「超級基格爾德ex」\n//\n// 2. TOOL_END_TURN_DISCARD — 持有方自己回合結束時自動棄\n//    - 在 engine.ts END_TURN handler 觸發（在 力之沙漏 hook 附近）\n"
  ],
  [
   "//   （多重轉接時道具會在 extraTools，只讀 toolAttached 會漏，v5.835 教訓）。\n// ⚠「各 1 張」→ 每隻**剛好 1 張**，不是自由分配 → 逐隻開 picker（禁 startEnergyChain 的自由分配）。\n// ⚠ 無 attach gate（卡面沒限定持有者）、不自棄（卡面沒寫回合結束丟棄）。\n\n/** 找出自己場上所有「身上附有指定道具」的寶可夢（含 extraTools） */\nfunction hostsWithTool(state: GameState, idx: 0 | 1, pool: Map<string, Card>, toolName: string): CardInstance[] {\n",
   "//   （多重轉接時道具會在 extraTools，只讀 toolAttached 會漏，v5.835 教訓）。\n// ⚠「各 1 張」→ 每隻**剛好 1 張**，不是自由分配 → 逐隻開 picker（禁 startEnergyChain 的自由分配）。\n// ⚠ 無 attach gate（卡面沒限定持有者）、不自棄（卡面沒寫回合結束丟棄）。\nreg('超級烈空坐帽子', toolAttachEffect('超級烈空坐帽子'));\n\n/** 找出自己場上所有「身上附有指定道具」的寶可夢（含 extraTools） */\nfunction hostsWithTool(state: GameState, idx: 0 | 1, pool: Map<string, Card>, toolName: string): CardInstance[] {\n"
  ],
  [
   "});\n\nTOOL_END_TURN_DISCARD.add('招式學習器 螢石');\n\nregPost('招式學習器 螢石|螢石', (state, aIdx, pool) => {\n  const players = [...state.players] as [import('../../types').PlayerState, import('../../types').PlayerState];\n",
   "});\n\nTOOL_END_TURN_DISCARD.add('招式學習器 螢石');\nreg('招式學習器 螢石', toolAttachEffect('招式學習器 螢石'));\n\nregPost('招式學習器 螢石|螢石', (state, aIdx, pool) => {\n  const players = [...state.players] as [import('../../types').PlayerState, import('../../types').PlayerState];\n"
  ],
  [
   "//   將這隻寶可夢身上附加的能量卡全部丟棄。\n//\n// 實裝：\n//   - regPost('核心記憶碟|大地光炮') 招式後棄全部能量\n//     350 base damage 由 attack.damage 處理（engine 自動讀）\n// ⭐v6.530 官方 Q&A（PTCG_RULES L2801）：可以附加在超級基格爾德ex 以外的寶可夢身上，只是不能使用卡上的招式\n//   ⇒ 移除附加限制；招式限制改在 engine getEffectiveAttacks（usable-gates.ts toolAttackUsableBy）。\n\n// v5.273: 移除 v5.162 設的「重試徽章 Colorless 限制」\n//   根因: 卡面「附有這張卡的【無屬性】寶可夢使用招式時...」是效果端 gate,\n",
   "//   將這隻寶可夢身上附加的能量卡全部丟棄。\n//\n// 實裝：\n//   - TOOL_ATTACH_GATE 限定 holder.name === '超級基格爾德ex'\n//   - regPost('核心記憶碟|大地光炮') 招式後棄全部能量\n//     350 base damage 由 attack.damage 處理（engine 自動讀）\n// ⭐v6.530 官方 Q&A（PTCG_RULES L2801）：可以附加在超級基格爾德ex 以外的寶可夢身上，只是不能使用卡上的招式\n//   ⇒ 移除附加限制；招式限制改在 engine getEffectiveAttacks（usable-gates.ts toolAttackUsableBy）。\nreg('核心記憶碟', toolAttachEffect('核心記憶碟'));\n\n// v5.273: 移除 v5.162 設的「重試徽章 Colorless 限制」\n//   根因: 卡面「附有這張卡的【無屬性】寶可夢使用招式時...」是效果端 gate,\n"
  ]
 ],
 "static/changelog-archive.html": [
  [
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.654</span> <b>對戰「先攻／後攻」顯示小頭像查看名片；名片設定可收合與預覽、頭像支援 ALL 全部卡牌</b><br>對戰時在「先攻／後攻」旁顯示玩家小頭像（點一下查看名片），錦標賽的名片設定區可收合節省版面並可直接預覽自己的名片，頭像選卡預設顯示「ALL 全部卡牌」。</summary>\n        <div class=\"log-body\"><ul><li><b>對戰中頭像與名片</b>：電腦版與手機直式對戰畫面的「先攻／後攻」旁新增雙方玩家小頭像，點選即可開啟該玩家名片與申請好友。</li><li><b>名片預覽與收合</b>：名片設定右上新增「🪪 名片」鈕可即時預覽自己的名片；錦標賽「🪪 個人」分頁的名片設定支援「▲ 收合設定／▼ 展開設定」並記住狀態，設定好後可折起節省版面。</li><li><b>全卡池搜尋頭像</b>：官方卡牌圓圈頭像「依卡包／卡名」下拉選單最上方新增「ALL 全部卡牌」，打開後直接輸入卡名就能從全卡池搜尋，不必先猜卡包。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.653</span> <b>新增玩家個人名片、官方卡牌圓圈頭像與線上大廳「個人」分頁</b><br>線上大廳分頁精簡為「🌐 對戰 / 👥 好友 / 🪪 個人」；支援全卡池官方卡片圓圈頭像拖曳裁切、自我介紹、代表榮譽展示，全站皆可點擊玩家名稱開啟名片並申請好友。</summary>\n        <div class=\"log-body\"><ul><li><b>官方卡牌圓圈頭像與名片編輯器</b>：於線上對戰或錦標賽的「🪪 個人」分頁中，開放全卡池（寶可夢／訓練家／能量）挑卡，固定中央亮圓框、以手指或滑鼠拖曳底下卡面與縮放微調。</li><li><b>暱稱與代表榮譽</b>：名片暱稱同步為線上大廳預設名稱與未報名錦標賽聊天室顯示名稱；可從伺服器核實的歷史賽事紀錄勾選最多 10 筆代表榮譽（含網站賽名次與社群賽冠軍）。</li><li><b>全站名片查看與加好友互通</b>：對戰中上方玩家資訊列、房間等待室、聊天室、錦標賽排名與名人堂排行榜、牌組公布欄作者、以及好友名單（含「🪪 名片」鈕）皆可開啟精簡名片並直接申請成為好友；手機彈窗全面避開 iPhone 動態島安全區與底部橫條。</li></ul></div>\n      </details>\n",
   "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.653</span> <b>新增玩家個人名片、官方卡牌圓圈頭像與線上大廳「個人」分頁</b><br>線上大廳分頁精簡為「🌐 對戰 / 👥 好友 / 🪪 個人」；支援全卡池官方卡片圓圈頭像拖曳裁切、自我介紹、代表榮譽展示，全站皆可點擊玩家名稱開啟名片並申請好友。</summary>\n        <div class=\"log-body\"><ul><li><b>官方卡牌圓圈頭像與名片編輯器</b>：於線上對戰或錦標賽的「🪪 個人」分頁中，開放全卡池（寶可夢／訓練家／能量）挑卡，固定中央亮圓框、以手指或滑鼠拖曳底下卡面與縮放微調。</li><li><b>暱稱與代表榮譽</b>：名片暱稱同步為線上大廳預設名稱與未報名錦標賽聊天室顯示名稱；可從伺服器核實的歷史賽事紀錄勾選最多 10 筆代表榮譽（含網站賽名次與社群賽冠軍）。</li><li><b>全站名片查看與加好友互通</b>：對戰中上方玩家資訊列、房間等待室、聊天室、錦標賽排名與名人堂排行榜、牌組公布欄作者、以及好友名單（含「🪪 名片」鈕）皆可開啟精簡名片並直接申請成為好友；手機彈窗全面避開 iPhone 動態島安全區與底部橫條。</li></ul></div>\n      </details>\n"
  ]
 ],
 "static/changelog-bodies.html": [
  [
   "<div class=\"log-body\" data-ver=\"v6.678\">・本機雙人對戰（不含 vs AI）結束時，結算視窗會出現「🎞️ 下載復盤檔」，下載的檔案可以到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」逐步回看。<br>・本機雙人的對戰不會自動存進這台裝置的復盤紀錄（不佔「最近 10 場」），要留存請記得下載。</div>\n<div class=\"log-body\" data-ver=\"v6.677\">・對戰中某個卡包（多半是剛上架的新卡包）下載失敗一次之後，整頁就不會再重新下載，那個卡包的卡會一直空白、顯示 HP 0/0，對戰也可能卡住；現在失敗後會自動重新下載。<br>・休閒線上對戰（含觀戰）也會依場上實際出現的卡補載卡包；場上的競技場也算進去。<br>・暗碼迷的解讀：選 2 張的畫面會在卡上標數字，1＝放回後牌庫最上面那張、2＝下面那張（規則不變：後點的那張在最上面）。</div>\n<div class=\"log-body\" data-ver=\"v6.676\">・對戰畫面發生錯誤時，改顯示錯誤訊息與「重新整理頁面」，一般連線對戰另有「離開對戰」按鈕；方便的話請截圖回報。\n・通知權限被瀏覽器撤銷時，通知勾選框不會再顯示成已勾選，勾一下就會重新詢問權限。\n",
   "<div class=\"log-body\" data-ver=\"v6.677\">・對戰中某個卡包（多半是剛上架的新卡包）下載失敗一次之後，整頁就不會再重新下載，那個卡包的卡會一直空白、顯示 HP 0/0，對戰也可能卡住；現在失敗後會自動重新下載。<br>・休閒線上對戰（含觀戰）也會依場上實際出現的卡補載卡包；場上的競技場也算進去。<br>・暗碼迷的解讀：選 2 張的畫面會在卡上標數字，1＝放回後牌庫最上面那張、2＝下面那張（規則不變：後點的那張在最上面）。</div>\n<div class=\"log-body\" data-ver=\"v6.676\">・對戰畫面發生錯誤時，改顯示錯誤訊息與「重新整理頁面」，一般連線對戰另有「離開對戰」按鈕；方便的話請截圖回報。\n・通知權限被瀏覽器撤銷時，通知勾選框不會再顯示成已勾選，勾一下就會重新詢問權限。\n"
  ],
  [
   "<div class=\"log-body\" data-ver=\"v6.657\">未登入時建立、修改與排序的牌組僅寫入此瀏覽器本機空間；註冊或登入正式帳號後，系統只比對差異並上傳本機新增或較新的牌組，不會以舊紀錄覆蓋雲端較新資料。本機寫入或雲端同步失敗時會顯示明確錯誤與重試提示；頁面亦標示未登入資料僅存於此瀏覽器。</div>\n<div class=\"log-body\" data-ver=\"v6.656\">卡牌資料庫與牌組編輯器新增稀有卡／一般卡、有特性／無特性篩選。招式費用改用0、1、2等數字，並改善桌機與手機的篩選列對齊及換行。</div>\n<div class=\"log-body\" data-ver=\"v6.655\"><ul><li><b>統一對戰座位解析</b>：對戰頁雙方頭像預載與名片點擊改由 <code>resolveBattleSeatTarget()</code> 統一解析，錦標賽回放依 <code>matchId</code>、觀戰依實際觀戰房號、正式對戰依真實場次查詢，一般對戰本地復盤顯示本地紀錄名片而不誤查預設房。</li><li><b>後端與測試房雙重防呆</b>：測試房僅當下具備真實玩家 UID 時才查詢對應名片，後端同步阻斷讀取預設測試房殘留座位並優先以驗證報名的賽事紀錄解析帳號，避免 P1 固定顯示管理員名片。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n",
   "<div class=\"log-body\" data-ver=\"v6.657\">未登入時建立、修改與排序的牌組僅寫入此瀏覽器本機空間；註冊或登入正式帳號後，系統只比對差異並上傳本機新增或較新的牌組，不會以舊紀錄覆蓋雲端較新資料。本機寫入或雲端同步失敗時會顯示明確錯誤與重試提示；頁面亦標示未登入資料僅存於此瀏覽器。</div>\n<div class=\"log-body\" data-ver=\"v6.656\">卡牌資料庫與牌組編輯器新增稀有卡／一般卡、有特性／無特性篩選。招式費用改用0、1、2等數字，並改善桌機與手機的篩選列對齊及換行。</div>\n<div class=\"log-body\" data-ver=\"v6.655\"><ul><li><b>統一對戰座位解析</b>：對戰頁雙方頭像預載與名片點擊改由 <code>resolveBattleSeatTarget()</code> 統一解析，錦標賽回放依 <code>matchId</code>、觀戰依實際觀戰房號、正式對戰依真實場次查詢，一般對戰本地復盤顯示本地紀錄名片而不誤查預設房。</li><li><b>後端與測試房雙重防呆</b>：測試房僅當下具備真實玩家 UID 時才查詢對應名片，後端同步阻斷讀取預設測試房殘留座位並優先以驗證報名的賽事紀錄解析帳號，避免 P1 固定顯示管理員名片。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.654\"><ul><li><b>對戰中頭像與名片</b>：電腦版與手機直式對戰畫面的「先攻／後攻」旁新增雙方玩家小頭像，點選即可開啟該玩家名片與申請好友。</li><li><b>名片預覽與收合</b>：名片設定右上新增「🪪 名片」鈕可即時預覽自己的名片；錦標賽「🪪 個人」分頁的名片設定支援「▲ 收合設定／▼ 展開設定」並記住狀態，設定好後可折起節省版面。</li><li><b>全卡池搜尋頭像</b>：官方卡牌圓圈頭像「依卡包／卡名」下拉選單最上方新增「ALL 全部卡牌」，打開後直接輸入卡名就能從全卡池搜尋，不必先猜卡包。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n"
  ]
 ],
 "static/changelog.html": [
  [
   "<details open>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n        <div class=\"log-body\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n        <div class=\"log-body\">巴布土撥可先用德爾塔之禮再用音速伏特。祭典樂舞依寶可夢自己卡面上的招式判定，仍按原流程處理取獎及補位。</div>\n      </details>\n",
   "<details open>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n        <div class=\"log-body\">巴布土撥可先用德爾塔之禮再用音速伏特。祭典樂舞依寶可夢自己卡面上的招式判定，仍按原流程處理取獎及補位。</div>\n      </details>\n"
  ],
  [
   "        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n        <div class=\"log-body\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n      </details>\n      <details data-ver=\"v6.678\">\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n      </details>\n      <details data-ver=\"v6.677\">\n        <summary><span class=\"ver-badge\">v6.677</span> <b>修正新卡有時顯示不出來、對戰卡住；暗碼迷的解讀選卡時標出放回的順序</b><br>卡包下載失敗一次後會重新下載；暗碼迷的解讀的選卡畫面在卡上標 1、2（1＝放回後最上面那張）。</summary>\n",
   "        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n        <div class=\"log-body\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n        <div class=\"log-body\">・本機雙人對戰（不含 vs AI）結束時，結算視窗會出現「🎞️ 下載復盤檔」，下載的檔案可以到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」逐步回看。<br>・本機雙人的對戰不會自動存進這台裝置的復盤紀錄（不佔「最近 10 場」），要留存請記得下載。</div>\n      </details>\n      <details data-ver=\"v6.677\">\n        <summary><span class=\"ver-badge\">v6.677</span> <b>修正新卡有時顯示不出來、對戰卡住；暗碼迷的解讀選卡時標出放回的順序</b><br>卡包下載失敗一次後會重新下載；暗碼迷的解讀的選卡畫面在卡上標 1、2（1＝放回後最上面那張）。</summary>\n"
  ],
  [
   "      <details data-ver=\"v6.655\">\n        <summary><span class=\"ver-badge\">v6.655</span> <b>修正錦標賽對戰與回放點選 P1 頭像／名片誤載入管理員帳號的問題</b><br>錦標賽觀戰與回放改依實際場次與觀戰房號解析雙方玩家名片，測試房不再讀取預設殘留的 P1 管理員紀錄。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n",
   "      <details data-ver=\"v6.655\">\n        <summary><span class=\"ver-badge\">v6.655</span> <b>修正錦標賽對戰與回放點選 P1 頭像／名片誤載入管理員帳號的問題</b><br>錦標賽觀戰與回放改依實際場次與觀戰房號解析雙方玩家名片，測試房不再讀取預設殘留的 P1 管理員紀錄。</summary>\n      </details>\n      <details data-ver=\"v6.654\">\n        <summary><span class=\"ver-badge\">v6.654</span> <b>對戰「先攻／後攻」顯示小頭像查看名片；名片設定可收合與預覽、頭像支援 ALL 全部卡牌</b><br>對戰時在「先攻／後攻」旁顯示玩家小頭像（點一下查看名片），錦標賽的名片設定區可收合節省版面並可直接預覽自己的名片，頭像選卡預設顯示「ALL 全部卡牌」。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.690\n",
   "6.689\n"
  ]
 ]
};

export function revertV6690IfPresent(path, source) {
  let text = revertV6691IfPresent(path, source);
  const pairs = V6690_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6690 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
