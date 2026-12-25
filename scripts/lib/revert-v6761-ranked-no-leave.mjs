// v6.761 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.760）。
//   歷史守衛的還原鏈由新到舊：revert-v6760 先呼叫本檔，把 v6.761 的改動退回 v6.760。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6762IfPresent } from './revert-v6762-ranked-replays.mjs';

export const V6761_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.761';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.761';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.760';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n      if (data.gameState) return data;\n      // ⭐v6.761 寫入途中對方剛好離開（這一輪是撞版本後重做）⇒ 不開一局對面沒有人的對戰\n      if (Array.isArray(data.seats) && data.seats.length > 1 && (!data.seats[0]?.uid || !data.seats[1]?.uid)) return data;\n      mark();\n",
  "pairs": [
   [
    "\n      if (data.gameState) return data;\n      // ⭐v6.761 寫入途中對方剛好離開（這一輪是撞版本後重做）⇒ 不開一局對面沒有人的對戰\n      if (Array.isArray(data.seats) && data.seats.length > 1 && (!data.seats[0]?.uid || !data.seats[1]?.uid)) return data;\n      mark();\n",
    "\n      if (data.gameState) return data;\n      mark();\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.761';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.761';\n",
    "\n */\nexport const VERSION = '6.760';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n    // <<< v6698-ranked-room-pending\n    if (cmKind === 'ranked' && onlineStep === 'room') { void cmRankedStartCheck('對戰沒有開成'); return; }   // ⭐v6.761 遮罩留著，由伺服器上的房間狀態決定\n    cmRoomOverlay = null; cmOverlayTimeout();\n",
  "pairs": [
   [
    "\n    // <<< v6698-ranked-room-pending\n    if (cmKind === 'ranked' && onlineStep === 'room') { void cmRankedStartCheck('對戰沒有開成'); return; }   // ⭐v6.761 遮罩留著，由伺服器上的房間狀態決定\n    cmRoomOverlay = null; cmOverlayTimeout();\n",
    "\n    // <<< v6698-ranked-room-pending\n    cmRoomOverlay = null; cmOverlayTimeout();\n"
   ],
   [
    "\n  function cmOverlayShouldHide(): boolean {\n    // ⭐v6.761 積分賽進房之後：錯誤顯示在遮罩裡，不露出有「離開房間」的房間畫面；房間不見了由 cmRankedAbort 處理\n    if (cmKind === 'ranked' && cmRoomOverlay?.inRoom && onlineStep === 'room') return !!game || (!!roomData && roomData.status !== 'lobby' && roomData.status !== 'playing');\n    if (game || roomGone || onlineError) return true;   // 審查 P3-3：不看 cmError —— 還沒進房時輪詢偶爾失敗一次不該露出大廳；真的失敗都會走 cmStop 或伺服器狀態改變\n",
    "\n  function cmOverlayShouldHide(): boolean {\n    if (game || roomGone || onlineError) return true;   // 審查 P3-3：不看 cmError —— 還沒進房時輪詢偶爾失敗一次不該露出大廳；真的失敗都會走 cmStop 或伺服器狀態改變\n"
   ],
   [
    "\n  function cmReportFault() { if (cmKind === 'ranked' && cmView?.matchId) void casualMatchLeave({ flow: cmFlow, fail: true, report: true, matchId: cmView.matchId }, cmKind); }\n  // >>> v6761-ranked-no-leave\n  // ⭐v6.761（站長 2026-12-25：「按接受後就沒有離開的按鈕，只能進入對戰畫面，要離開只能投降」）積分賽雙方都接受之後，遮罩上不再有「離開」。\n  //   對戰沒開成（套不上牌組、對手沒準備好、對手不見了、等 60 秒還沒開局）⇒ 自動取消、回積分賽頁說明原因，不露出有離開鈕的房間畫面；都不是玩家自己要走 ⇒ 帶 fail（不扣分）。\n  /** 回 true＝已處理；一般自動配對 ⇒ false，照舊露出房間畫面讓玩家自己處理。 */\n  function cmRankedAbort(why: string): boolean {\n    if (cmKind !== 'ranked') return false;\n    cmOppSat = ''; cmStartSlow = false;\n    saveRankedNotice(why + '，已取消這次配對，可以重新開始。');\n    cmStop(false, true, 'fail');\n    leaveOnlineGame().catch(() => { /* noop */ });\n    return true;\n  }\n  let cmStartSlow = $state(false);   // 60 秒到了、伺服器說不是等待中的房間（已開打，或連不上）⇒ 遮罩上給「重新整理」\n  /**\n   * 該開局了還沒開（進房 60 秒、房主等對手 45 秒）：手上的 roomData 可能是舊的（手機切到背景、斷線），對局說不定已經開打\n   *   ⇒ 在交易裡確認還是等待中的房間才讓出座位並取消；不是 ⇒ 留著遮罩等對戰畫面，10 秒後再看一次。平常不會走到這裡，不多請求。\n   */\n  async function cmRankedStartCheck(why: string) {\n    const g = cmGen, code = roomCode;\n    if (!code || game) return;\n    if (cmOverlayTimer) { clearTimeout(cmOverlayTimer); cmOverlayTimer = null; }\n    const gone = roomData?.status === 'lobby' && !!myUid && findMySeatIdx(roomData.seats ?? [], myUid) < 0;   // 上一次其實已經讓出，只是回應遺失\n    const free = gone || (roomData?.status !== 'playing' && await releaseLobbySeat(code).catch(() => false));\n    if (g !== cmGen || code !== roomCode || game) return;\n    if (free) { cmRankedAbort(why); return; }\n    cmStartSlow = true;\n    if (cmOverlayTimer) clearTimeout(cmOverlayTimer);\n    cmOverlayTimer = setTimeout(cmOverlayFire, 10000);\n  }\n  let cmOppSat = '';   // 對手坐進來過的那一間（之後座位空了＝他走了）\n  $effect(() => {\n    if (cmKind !== 'ranked' || !cmRoomOverlay?.inRoom || !roomCode || onlineStep !== 'room') return;\n    if (roomGone) { untrack(() => { cmRankedAbort('房間已經不存在'); }); return; }\n    if (roomData?.status !== 'lobby' || (mySeatIdx !== 0 && mySeatIdx !== 1)) return;\n    if (roomData.seats?.[1 - mySeatIdx]?.uid) cmOppSat = roomCode;\n    else if (cmOppSat === roomCode) untrack(() => { cmRankedAbort('對手離開了'); });\n  });\n  // <<< v6761-ranked-no-leave\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號；fail＝自動流程失敗（不算玩家自己離開）。後兩者只取消這一輪加入的\n",
    "\n  function cmReportFault() { if (cmKind === 'ranked' && cmView?.matchId) void casualMatchLeave({ flow: cmFlow, fail: true, report: true, matchId: cmView.matchId }, cmKind); }\n  // ⭐v6.752 why：user＝玩家自己按的；auto＝關頁或換帳號；fail＝自動流程失敗（不算玩家自己離開）。後兩者只取消這一輪加入的\n"
   ],
   [
    "\n    const _hd = typeof rkHandoffDeck !== 'undefined' && rkHandoffDeck?.gen === _g ? rkHandoffDeck.deck : undefined;   // ⭐v6.747 積分賽頁帶過來的那一副\n    let ok = await handleSetDeck(_hd);\n    if (!ok && cmKind === 'ranked' && !_stale()) ok = await handleSetDeck(_hd);   // ⭐v6.761 積分賽沒有房間畫面可以手動補 ⇒ 先自動再試一次\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n    if (!ok && cmRankedAbort('牌組沒有套用成功')) return;\n    if (!ok) { cmReportFault(); cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n",
    "\n    const _hd = typeof rkHandoffDeck !== 'undefined' && rkHandoffDeck?.gen === _g ? rkHandoffDeck.deck : undefined;   // ⭐v6.747 積分賽頁帶過來的那一副\n    const ok = await handleSetDeck(_hd);\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n    if (!ok) { cmReportFault(); cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n"
   ],
   [
    "\n    if (_stale()) return;\n    if (!_fpOk && cmRankedAbort('先後攻設定失敗')) return;\n    if (!_fpOk) { cmReportFault(); cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    if (cmKind === 'ranked') {   // ⭐v6.761 失敗可能只是回應遺失、其實已經開局 ⇒ 再試一次，仍失敗也不當場離開（會變成丟下已開打的對局）；真的沒開局，60 秒時自動取消\n      if (await setSeatReady(roomCode, true).then(() => true, () => false) || _stale()) return;\n      if (!(await setSeatReady(roomCode, true).then(() => true, () => false)) && !_stale()) cmReportFault();\n      return;\n    }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmReportFault(); cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n",
    "\n    if (_stale()) return;\n    if (!_fpOk) { cmReportFault(); cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmReportFault(); cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n"
   ],
   [
    "\n      const _code = code;\n      cmHostWaitTimer = setTimeout(async () => {\n        cmHostWaitTimer = null;\n        if (roomCode !== _code || roomData?.status !== 'lobby' || roomData?.seats?.[1]?.uid) return;\n        if (cmKind === 'ranked') { void cmRankedStartCheck('對手沒有進房'); return; }   // ⭐v6.747 離開積分賽房會回積分賽頁，說明在那裡顯示\n        // ⭐v6.761 roomData 可能是舊的（切到背景再回來）⇒ 確認還是等待中的房間才離開，不丟下已經開打的對局\n        if (!(await releaseLobbySeat(_code).catch(() => false)) || roomCode !== _code) return;\n        leaveOnlineGame().catch(() => { /* noop */ });\n",
    "\n      const _code = code;\n      cmHostWaitTimer = setTimeout(() => {\n        cmHostWaitTimer = null;\n        if (roomCode !== _code || roomData?.status !== 'lobby' || roomData?.seats?.[1]?.uid) return;\n        if (cmKind === 'ranked') saveRankedNotice('對手沒有進房，已取消這次配對，可以重新開始。');   // ⭐v6.747 離開積分賽房會回積分賽頁，說明在那裡顯示\n        leaveOnlineGame().catch(() => { /* noop */ });\n"
   ],
   [
    "\n  const cmOverlaySecs = $derived(cmRoomOverlay ? Math.max(0, Math.floor(((cmOverlayNow || cmRoomOverlay.at) - cmRoomOverlay.at) / 1000)) : 0);\n  // ⭐v6.761 積分賽沒有「離開」；唯一例外：網路斷了、房間一直確認不到（最長 9 分鐘），等超過 60 秒才出現，不會卡在沒有按鈕的畫面\n  const cmOverlayCanLeave = $derived(cmKind !== 'ranked' || (onlineStep !== 'room' && cmOverlaySecs > 60));\n  // 審查 P3-3：只在遮罩「從關到開」時重設（進房時遮罩換新物件不清掉已抓到的錯誤）\n",
    "\n  const cmOverlaySecs = $derived(cmRoomOverlay ? Math.max(0, Math.floor(((cmOverlayNow || cmRoomOverlay.at) - cmRoomOverlay.at) / 1000)) : 0);\n  // 審查 P3-3：只在遮罩「從關到開」時重設（進房時遮罩換新物件不清掉已抓到的錯誤）\n"
   ],
   [
    "\n    if (!cmOverlayOpen || typeof window === 'undefined') return;\n    cmOverlayErr = ''; cmStartSlow = false;\n    cmOverlayNow = Date.now();\n",
    "\n    if (!cmOverlayOpen || typeof window === 'undefined') return;\n    cmOverlayErr = '';\n    cmOverlayNow = Date.now();\n"
   ],
   [
    "\n          <p class=\"cm-left\">{cmOverlayStage} <span class=\"cm-secs\" aria-hidden=\"true\">{cmOverlaySecs} 秒</span></p>\n          {#if cmOverlayCanLeave}{#if cmOverlaySecs * 1000 >= CM_OVERLAY_LEAVE_HINT_MS && !(onlineStep === 'room' && roomData?.status && roomData.status !== 'lobby')}<p class=\"cm-wait-hint\">等太久了嗎？可以按「離開」重新開始自動配對。</p>{/if}{/if}\n          {#if cmOverlayErr}<p class=\"cm-err\">⚠ 發生錯誤：{cmOverlayErr}</p>{/if}\n          <!-- <<< v6675-automatch-overlay-stage -->\n          {#if cmKind === 'ranked' && onlineStep === 'room' && onlineError}<p class=\"cm-err\">⚠ {onlineError}</p>{/if}\n          {#if cmStartSlow && onlineStep === 'room'}<div class=\"form-btns\"><button class=\"btn-sm\" onclick={() => { location.href = base + '/game?mode=online&rkback=' + roomCode; }}>重新整理</button></div>{/if}\n          {#if cmOverlayCanLeave}<div class=\"form-btns\"><button class=\"btn-sm\" onclick={cmLeaveFromOverlay}>離開</button></div>{/if}\n        </div>\n",
    "\n          <p class=\"cm-left\">{cmOverlayStage} <span class=\"cm-secs\" aria-hidden=\"true\">{cmOverlaySecs} 秒</span></p>\n          {#if cmOverlaySecs * 1000 >= CM_OVERLAY_LEAVE_HINT_MS && !(onlineStep === 'room' && roomData?.status && roomData.status !== 'lobby')}<p class=\"cm-wait-hint\">等太久了嗎？可以按「離開」重新開始自動配對。</p>{/if}\n          {#if cmOverlayErr}<p class=\"cm-err\">⚠ 發生錯誤：{cmOverlayErr}</p>{/if}\n          <!-- <<< v6675-automatch-overlay-stage -->\n          <div class=\"form-btns\"><button class=\"btn-sm\" onclick={cmLeaveFromOverlay}>離開</button></div>\n        </div>\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n        <div class=\"log-body\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n        <div class=\"log-body\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n        <div class=\"log-body\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n        <div class=\"log-body\"><ul><li>積分賽雙方都接受後，進入對戰的畫面不再有「離開」按鈕。進到對戰後要離開只能投降，算輸並扣積分，對手照樣加分。</li><li>對手一直沒進來，或對戰沒有開成時會自動取消，雙方都不扣分。</li><li>修正：配對成功後切到別的 App 再回來，偶爾會誤以為對手沒有進房而離開已經開始的對戰。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.748\">\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n        <div class=\"log-body\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.718\">\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.761\n",
  "pairs": [
   [
    "6.761\n",
    "6.760\n"
   ]
  ]
 }
};

export function revertV6761IfPresent(path, source) {
  const edit = V6761_EDITS[path];
  let text = revertV6762IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6761 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
