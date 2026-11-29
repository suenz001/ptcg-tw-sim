// v6.675 的精確歷史還原（自動配對遮罩，+page.svelte），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 60a7967c（v6.674）。
// 鏈：v6.676 起由 revert-v6676 接在本檔前面；revert-v6674 的 revertV6674IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6676IfPresent } from './revert-v6676-loose-ends.mjs';   // v6.676 由新到舊

export const V6675_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-left { color: #435567; }\n    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-wait-hint { color: #7b5100; }\n    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-err { color: #650000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .create-room-inline { background: #f2f5f2; border: 1px solid #73b773; }\n",
   "    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-left { color: #435567; }\n    :global(html[data-theme='light']:not([data-battle-view])) .create-room-inline { background: #f2f5f2; border: 1px solid #73b773; }\n"
  ],
  [
   "  .cm-found .form-btns{ display:flex; gap:.6rem; justify-content:center; }\n  .cm-found .cm-secs{ opacity:.75; font-variant-numeric:tabular-nums; }   /* v6.675 遮罩進度 */\n  .cm-found .cm-wait-hint{ font-size:.8rem; color:#ffd27a; margin:0 0 .6rem; }\n  .cm-found .cm-err{ font-size:.75rem; color:#ff9a9a; margin:0 0 .6rem; word-break:break-all; }\n  /* 展開狀態：完整 inline 表單 */\n",
   "  .cm-found .form-btns{ display:flex; gap:.6rem; justify-content:center; }\n  /* 展開狀態：完整 inline 表單 */\n"
  ],
  [
   "      <div class=\"cm-found-backdrop\" role=\"dialog\" aria-modal=\"true\" aria-label=\"找到對手\">\n        <div class=\"cm-found\" use:modalDrag={{ collapsible: false }}>   <!-- ⭐v6.675（審查 P2-1）折疊後「接受」會消失、背景仍擋住 -->\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n",
   "      <div class=\"cm-found-backdrop\" role=\"dialog\" aria-modal=\"true\" aria-label=\"找到對手\">\n        <div class=\"cm-found\" use:modalDrag>\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n"
  ],
  [
   "          <p class=\"cm-opp\">{cmRoomOverlay.opp}</p>\n          <!-- >>> v6675-automatch-overlay-stage：目前在等什麼＋秒數；等太久提示可離開；程式出錯時顯示錯誤（截圖就看得到原因） -->\n          <p class=\"cm-left\">{cmOverlayStage} <span class=\"cm-secs\" aria-hidden=\"true\">{cmOverlaySecs} 秒</span></p>\n          {#if cmOverlaySecs * 1000 >= CM_OVERLAY_LEAVE_HINT_MS && !(onlineStep === 'room' && roomData?.status && roomData.status !== 'lobby')}<p class=\"cm-wait-hint\">等太久了嗎？可以按「離開」重新開始自動配對。</p>{/if}\n          {#if cmOverlayErr}<p class=\"cm-err\">⚠ 發生錯誤：{cmOverlayErr}</p>{/if}\n          <!-- <<< v6675-automatch-overlay-stage -->\n          <div class=\"form-btns\"><button class=\"btn-sm\" onclick={cmLeaveFromOverlay}>離開</button></div>\n",
   "          <p class=\"cm-opp\">{cmRoomOverlay.opp}</p>\n          <p class=\"cm-left\">正在進入對戰…</p>\n          <div class=\"form-btns\"><button class=\"btn-sm\" onclick={cmLeaveFromOverlay}>離開</button></div>\n"
  ],
  [
   "      <div class=\"cm-found-backdrop cm-enter-backdrop\" role=\"status\" aria-live=\"polite\">\n        <!-- ⭐v6.675（審查 P2-1）不可折疊：折疊後「離開」會被藏起來，而不透明背景仍擋住整頁 ⇒ 看起來就是按不了離開 -->\n        <div class=\"cm-found\" use:modalDrag={{ collapsible: false }}>\n          <h3 class=\"modal-drag-handle\">⚡ 配對成功！</h3>\n",
   "      <div class=\"cm-found-backdrop cm-enter-backdrop\" role=\"status\" aria-live=\"polite\">\n        <div class=\"cm-found\" use:modalDrag>\n          <h3 class=\"modal-drag-handle\">⚡ 配對成功！</h3>\n"
  ],
  [
   "  // <<< v6645-casual-automatch\n  // >>> v6675-automatch-overlay-stage\n  // ⭐v6.675 遮罩上顯示「現在在等什麼＋已等幾秒」；遮罩開著時網頁程式出錯 ⇒ 把錯誤訊息顯示在遮罩上（下次截圖就看得出原因）。\n  //   只讀玩家端已有的資料，不打任何請求；計時器與錯誤監聽只在遮罩開著時存在。\n  let cmOverlayNow = $state(0);\n  let cmOverlayErr = $state('');\n  const cmOverlayStage = $derived(cmRoomOverlay ? cmOverlayStageText({\n    cmState: cmView?.state ?? null, inRoom: onlineStep === 'room', roomStatus: roomData?.status ?? null,\n    seats: roomData?.seats ?? null,\n    mySeat: roomData?.seats ? roomData.seats.findIndex((x: any) => !!x?.uid && x.uid === myUid) : -1,\n    poolReady,\n  }) : '');\n  const cmOverlaySecs = $derived(cmRoomOverlay ? Math.max(0, Math.floor(((cmOverlayNow || cmRoomOverlay.at) - cmRoomOverlay.at) / 1000)) : 0);\n  // 審查 P3-3：只在遮罩「從關到開」時重設（進房時遮罩換新物件不清掉已抓到的錯誤）\n  const cmOverlayOpen = $derived(!!cmRoomOverlay);\n  $effect(() => {\n    if (!cmOverlayOpen || typeof window === 'undefined') return;\n    cmOverlayErr = '';\n    cmOverlayNow = Date.now();\n    const t = setInterval(() => { cmOverlayNow = Date.now(); }, 1000);\n    // 審查 P3-3：已知無害的訊息（ResizeObserver 迴圈、跨網域腳本的「Script error.」）不顯示；附上檔名最後一段與行號方便定位\n    const onErr = (e: ErrorEvent) => {\n      const m = String(e?.message || e?.error || '未知錯誤');\n      if (cmOverlayErr || /ResizeObserver loop|^Script error\\.?$/i.test(m)) return;\n      const at = e?.filename ? ' @' + String(e.filename).split('/').pop() + ':' + (e.lineno ?? '') : '';\n      cmOverlayErr = (m + at).slice(0, 160);\n    };\n    const onRej = (e: PromiseRejectionEvent) => { if (!cmOverlayErr) cmOverlayErr = String((e?.reason as any)?.message ?? e?.reason ?? '未知錯誤').slice(0, 160); };\n    window.addEventListener('error', onErr);\n    window.addEventListener('unhandledrejection', onRej);\n    return () => { clearInterval(t); window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); };\n  });\n  // <<< v6675-automatch-overlay-stage\n\n",
   "  // <<< v6645-casual-automatch\n\n"
  ],
  [
   "    cmError = '進房失敗：' + lastErr;\n    cmStop(false, true);\n  }\n",
   "    cmError = '進房失敗：' + lastErr;\n    cmStop();\n  }\n"
  ],
  [
   "      cmError = e?.message ?? '建立房間失敗';\n      cmStop(false, true);\n    }\n",
   "      cmError = e?.message ?? '建立房間失敗';\n      cmStop();\n    }\n"
  ],
  [
   "      await cmSeatReady();\n      if (gen !== cmGen) return;   // ⭐v6.675（審查 P3-1）準備途中按了離開 ⇒ 不再設 45 秒等待計時\n      // 對手 45 秒內沒進房 ⇒ 收掉這間房，請玩家重新配對\n",
   "      await cmSeatReady();\n      // 對手 45 秒內沒進房 ⇒ 收掉這間房，請玩家重新配對\n"
  ],
  [
   "    if (!_fpOk) _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n    if (_stale()) return;\n    if (!_fpOk) { cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n",
   "    if (!_fpOk) _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n    if (!_fpOk) { cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n"
  ],
  [
   "    let _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n    if (_stale()) return;\n    if (!_fpOk) _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n",
   "    let _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n    if (!_fpOk) _fpOk = await setSeatFirstChoice(roomCode, cmFirstPref).then(() => true, () => false);\n"
  ],
  [
   "    const ok = await handleSetDeck();\n    if (_stale()) return;\n    if (!ok) { cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n",
   "    const ok = await handleSetDeck();\n    if (!ok) { cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n"
  ],
  [
   "    if (!roomCode) return;\n    // ⭐v6.675（審查 P3-1）中途按了離開（世代號變了）或換了房 ⇒ 之後的步驟一律不做（不對空房號／新房送準備、不亂報錯）\n    const _g = cmGen, _code = roomCode;\n    const _stale = () => _g !== cmGen || _code !== roomCode;\n    myDeckId = cmDeckId;\n",
   "    if (!roomCode) return;\n    myDeckId = cmDeckId;\n"
  ],
  [
   "  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  function cmStop(keepalive = false, forceLeave = false) {   // ⭐v6.675 forceLeave：遮罩上的「離開」一定通知伺服器\n    const wasActive = cmActive || (forceLeave && !!cmView);\n    cmGen++; cmClearTimer(); cmRestoreTitle();\n",
   "  function cmRestoreTitle() { if (cmOrigTitle !== null) { try { document.title = cmOrigTitle; } catch { /* noop */ } cmOrigTitle = null; } }\n  function cmStop(keepalive = false) {\n    const wasActive = cmActive;\n    cmGen++; cmClearTimer(); cmRestoreTitle();\n"
  ],
  [
   "  /** 遮罩上的「離開」：放棄這場、回大廳（審查 P3-4）；還沒進房 ⇒ 取消配對 */\n  // >>> v6675-automatch-overlay-leave\n  // ⭐v6.675（站長 2026-11-29：玩家停在「配對成功！正在進入對戰…」按不了離開）：不論卡在哪一步，按了就\n  //   ①拿掉遮罩 ②結束這次配對（世代號 +1：所有還在途中的請求、輪詢、建房／進房回來都作廢）③**一定**通知伺服器取消\n  //   （舊版只有在配對狀態還在「找到對手／建房」時才通知；已建好房的 hosting／join 不通知、本機狀態也沒清）④在房裡就離開房間。\n  function cmLeaveFromOverlay() {\n    const inRoom = onlineStep === 'room';\n    cmStop(false, true);\n    if (inRoom) leaveOnlineGame().catch(() => { /* noop */ });\n  }\n  // <<< v6675-automatch-overlay-leave\n  // <<< v6648-automatch-direct\n",
   "  /** 遮罩上的「離開」：放棄這場、回大廳（審查 P3-4）；還沒進房 ⇒ 取消配對 */\n  function cmLeaveFromOverlay() { cmHideRoomOverlay(); if (onlineStep === 'room') leaveOnlineGame().catch(() => { /* noop */ }); else void cmStop(); }\n  // <<< v6648-automatch-direct\n"
  ],
  [
   "    if (onlineStep === 'room') { if (!onlineError) onlineError = '對戰畫面載入逾時，請重新整理頁面'; return; }\n    cmStop(false, true); cmError = '進入對戰逾時，請重新開始自動配對';   // ⭐v6.675（審查 P3-2）一律通知伺服器\n  }\n",
   "    if (onlineStep === 'room') { if (!onlineError) onlineError = '對戰畫面載入逾時，請重新整理頁面'; return; }\n    cmStop(); cmError = '進入對戰逾時，請重新開始自動配對';\n  }\n"
  ],
  [
   "    onlineError = '';   // 進場前大廳殘留的錯誤訊息清掉（否則遮罩一出現就被「有錯誤」條件拿掉）\n    cmRoomOverlay = { opp, at: cmRoomOverlay?.at ?? Date.now(), inRoom };   // ⭐v6.675（審查 P3-4）遮罩已開著（進房時換新物件）⇒ 秒數不重新起算   // ⭐v6.648 inRoom＝已經進了房（之後離開房間就拿掉）；false＝雙方剛接受、還在建房／等房號\n    if (cmOverlayTimer) clearTimeout(cmOverlayTimer);\n",
   "    onlineError = '';   // 進場前大廳殘留的錯誤訊息清掉（否則遮罩一出現就被「有錯誤」條件拿掉）\n    cmRoomOverlay = { opp, at: Date.now(), inRoom };   // ⭐v6.648 inRoom＝已經進了房（之後離開房間就拿掉）；false＝雙方剛接受、還在建房／等房號\n    if (cmOverlayTimer) clearTimeout(cmOverlayTimer);\n"
  ],
  [
   "  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { cmOverlayStageText, CM_OVERLAY_LEAVE_HINT_MS } from '$lib/casual-match/overlay-stage';   // ⭐v6.675 遮罩顯示進度\n  // ⭐v6.525 回到我之前的房間（中央模組）\n",
   "  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  // ⭐v6.525 回到我之前的房間（中央模組）\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6675_MARKERS = {"src/routes/game/+page.svelte": [3, 5, 13, 14, 17]};

export function revertV6675IfPresent(path, source) {
  let text = revertV6676IfPresent(path, normEol(String(source)));   // ⭐v6.676 由新到舊：先退回 v6.676
  const pairs = V6675_PAIRS[path];
  if (!pairs || V6675_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6675 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
