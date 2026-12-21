// v6.742 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.741）。
//   歷史守衛的還原鏈由新到舊：revert-v6741 先呼叫本檔（本檔再先呼叫 revert-v6743），把 v6.742 的改動退回 v6.741。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6743IfPresent } from './revert-v6743-ranked-player-pages.mjs';   // ⭐v6.743：還原鏈由新到舊，先退回 v6.742

export const V6742_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.742';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.742';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.741';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *   ⭐v6.742 起（站長 2026-12-21 正式開放）：已登入玩家進線上對戰大廳（或人在積分賽房裡）時讀一次狀態，不輪詢；\n *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。\n *\n",
  "pairs": [
   [
    "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *   ⭐v6.742 起（站長 2026-12-21 正式開放）：已登入玩家進線上對戰大廳（或人在積分賽房裡）時讀一次狀態，不輪詢；\n *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。\n *\n",
    "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *\n"
   ],
   [
    "\n\n/** 網址是不是帶了隱藏參數 ?ranked=1（舊測試入口；⭐v6.742 起線上大廳本身就是正式入口，見 game 頁 rkEntry）。純函式，不發請求。 */\nexport function rankedEntryRequested(search: string | null | undefined): boolean {\n",
    "\n\n/** 這次開啟頁面是不是要顯示積分賽入口（B 版：只有隱藏網址 ?ranked=1）。純函式，不發請求。 */\nexport function rankedEntryRequested(search: string | null | undefined): boolean {\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.742';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.742';\n",
    "\n */\nexport const VERSION = '6.741';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n",
  "pairs": [
   [
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n",
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（只在隱藏網址 ?ranked=1 才發請求）\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n"
   ],
   [
    "\n  // ⭐v6.693 積分賽 B 版：排隊／配對／建房沿用上面整套自動配對流程，只換伺服器路徑（cmKind = 'ranked'）。\n  //   ⚠ v6.693～v6.741：入口只在隱藏網址 ?ranked=1 出現。⭐v6.742 起改成線上大廳的正式入口（見 rkEntry）。\n  let cmKind = $state<MatchKind>('casual');\n",
    "\n  // ⭐v6.693 積分賽 B 版：排隊／配對／建房沿用上面整套自動配對流程，只換伺服器路徑（cmKind = 'ranked'）。\n  //   ⚠ 站長：「沒開啟積分賽前，伺服器的狀況都會跟現在一模一樣」⇒ 入口只在隱藏網址 ?ranked=1 出現，\n  //     沒帶這個參數時 rkEntry 為 false，積分賽的請求一個都不發。\n  let cmKind = $state<MatchKind>('casual');\n"
   ],
   [
    "\n  }\n  // ⭐v6.742（站長 2026-12-21：「先直接把測試的入口改成正式入口，讓玩家們能先玩」）\n  //   入口條件：隱藏網址 ?ranked=1（舊測試方式，保留），或「已登入、在線上對戰的大廳（加入／選擇／建立房間）」，\n  //   或「人在積分賽房裡」（對戰中重新整理後也要讀到階級名稱，結算文字才完整；審查 P3）。\n  //   請求仍只發一次（rkStatusLoaded）、不輪詢；伺服器在總開關關閉且測試名單空時直接回不可見。\n  //   本機對戰、錦標賽、一般房間內都不發。按鈕仍要伺服器回「看得到」（總開關開或在測試名單）才出現。\n  const rkEntryUrl = rankedEntryRequested(typeof location !== 'undefined' ? location.search : '');\n  const rkEntry = $derived(rkEntryUrl || (!isTournament && mode === 'online' && (onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create')) || (!!rkRoomCode && roomCode === rkRoomCode));\n  let rkStatus = $state<RankedStatus | null>(null);\n",
    "\n  }\n  const rkEntry = rankedEntryRequested(typeof location !== 'undefined' ? location.search : '');\n  let rkStatus = $state<RankedStatus | null>(null);\n"
   ],
   [
    "\n  let rkResultGameId = $state('');       // 結算結果屬於哪一局（「再來一局」之後不顯示上一局的分數）\n  // ⭐v6.742（審查 P3）換帳號（登出再登入別的帳號）⇒ 清掉上一個帳號的積分賽狀態、重讀一次\n  let rkStatusUid = '';\n  // 換帳號後才回來的舊請求不可蓋掉新帳號的狀態（複審 P3）：回應時帳號還是同一個才採用\n  function rkAdoptStatusFor(uid: string) { return (st: RankedStatus | null) => { if ((firebaseUser?.uid ?? '') === uid) rkStatus = st; }; }\n  let rkStatusNonce = $state(0);   // 打完一場結算成功後 +1 ⇒ 重讀一次（大廳按鈕上的本季分數／勝敗才會更新）\n  $effect(() => {\n    const uid = firebaseUser?.uid ?? '';\n    if (uid === rkStatusUid) return;\n    rkStatusUid = uid;\n    rkStatusLoaded = false;\n    rkStatus = null;\n    rkStatusNonce++;   // 讀取 effect 讀過一次後只追蹤 nonce／rkEntry（rkStatusLoaded 不是 $state）⇒ 用 nonce 叫它重跑（複審 P2）\n  });\n  $effect(() => {\n    void rkStatusNonce;\n    if (!rkEntry || rkStatusLoaded || !firebaseUser || isAnonymous) return;\n    rkStatusLoaded = true;\n    void rankedStatus().then(rkAdoptStatusFor(firebaseUser.uid));\n  });\n",
    "\n  let rkResultGameId = $state('');       // 結算結果屬於哪一局（「再來一局」之後不顯示上一局的分數）\n  $effect(() => {\n    if (!rkEntry || rkStatusLoaded || !firebaseUser || isAnonymous) return;\n    rkStatusLoaded = true;\n    void rankedStatus().then((st) => { rkStatus = st; });\n  });\n"
   ],
   [
    "\n          rkResultText = rankedResultText(r.result, rkStatus?.tiers) || '🏆 積分賽：已結算';\n          rkStatusLoaded = false; rkStatusNonce++;   // ⭐v6.742：分數變了 ⇒ 重讀一次狀態（一場只多一個請求）\n          return;\n",
    "\n          rkResultText = rankedResultText(r.result, rkStatus?.tiers) || '🏆 積分賽：已結算';\n          return;\n"
   ],
   [
    "\n              </button>\n              <!-- ⭐v6.693 積分賽；⭐v6.741 起線上大廳就是正式入口：伺服器回「看得到」（總開關開或在測試名單）才出現 -->\n              {#if rkEntry && rkStatus?.visible}\n",
    "\n              </button>\n              <!-- ⭐v6.693 積分賽（測試中）：只有隱藏網址 ?ranked=1、而且伺服器回「看得到」（總開關開或在測試名單）才出現 -->\n              {#if rkEntry && rkStatus?.visible}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.686</span> <b>修正進化特性的順序與能量放回</b><br>手牌進化遇上黑暗脈衝時，可依規則處理特性。部分招式可選擇提供多個能量的卡放回。</summary>\n        <div class=\"log-body\">貓頭夜鷹等寶可夢從手牌進化時，可選擇先處理自身進化特性或黑暗脈衝。沙漠之風、反轉之風、上搗角擊及付諸東流會依能量個數判定，並將選中的卡放回指定位置。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.686</span> <b>修正進化特性的順序與能量放回</b><br>手牌進化遇上黑暗脈衝時，可依規則處理特性。部分招式可選擇提供多個能量的卡放回。</summary>\n        <div class=\"log-body\">貓頭夜鷹等寶可夢從手牌進化時，可選擇先處理自身進化特性或黑暗脈衝。沙漠之風、反轉之風、上搗角擊及付諸東流會依能量個數判定，並將選中的卡放回指定位置。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.724\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.724\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.687\">登入身分更新後，建立或加入房間會使用目前身分。座位暫時無法辨識時，可重新整理並從線上大廳回到房間。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.687\">登入身分更新後，建立或加入房間會使用目前身分。座位暫時無法辨識時，可重新整理並從線上大廳回到房間。</div>\n<div class=\"log-body\" data-ver=\"v6.686\">貓頭夜鷹等寶可夢從手牌進化時，可選擇先處理自身進化特性或黑暗脈衝。沙漠之風、反轉之風、上搗角擊及付諸東流會依能量個數判定，並將選中的卡放回指定位置。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.724\">\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n        <div class=\"log-body\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.686\">\n        <summary><span class=\"ver-badge\">v6.686</span> <b>修正進化特性的順序與能量放回</b><br>手牌進化遇上黑暗脈衝時，可依規則處理特性。部分招式可選擇提供多個能量的卡放回。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.742\n",
  "pairs": [
   [
    "6.742\n",
    "6.741\n"
   ]
  ]
 }
};

export function revertV6742IfPresent(path, source) {
  const edit = V6742_EDITS[path];
  let text = revertV6743IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6742 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
