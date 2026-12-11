// v6.715 歷史守衛的精確還原，逐區塊回到 v6.714（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6716IfPresent } from './revert-v6716-site-review.mjs';

export const V6715_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.715';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.714';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.715';\n",
   " */\nexport const VERSION = '6.714';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  import EndTurnConfirmation from './EndTurnConfirmation.svelte';\n  // ⭐v6.715 原生 alert／confirm 全部換成頁內視窗（站長 2026-12-11 裁定）；佇列與判準唯一一份在 battle-dialog.ts\n  import BattleDialog from './BattleDialog.svelte';\n  import { uiAlert, uiConfirm, clearBattleDialogs } from '$lib/game/battle-dialog';\n  // ⭐v6.715（審查 P3）：按了確定、但重新檢查時局面已經變了 ⇒ 告訴玩家「沒有送出」，不要什麼都沒發生\n  const notifyStaleConfirm = () => void uiAlert('沒有送出：視窗開著的時候局面已經變了（例如對方先提出了提議、這一局已經結束，或換了房間）。');\n  import { hasTakenTurnAction } from '$lib/game/turn-activity';\n",
   "  import EndTurnConfirmation from './EndTurnConfirmation.svelte';\n  import { hasTakenTurnAction } from '$lib/game/turn-activity';\n"
  ],
  [
   "  onDestroy(() => setBattleViewAttr(false));\n  // ⭐v6.715 離開對戰頁：還沒回答的確認視窗一律當「取消」結束（不留 pending 的 Promise、不在別頁跳出來）\n  onDestroy(() => clearBattleDialogs());\n\n",
   "  onDestroy(() => setBattleViewAttr(false));\n\n"
  ],
  [
   "        if (!(isLotomFam && hasMultiRelay && extraCount < 1)) {\n          void uiAlert(`「${targetCard?.name ?? '該寶可夢'}」已附有道具，無法再附加（一隻寶可夢只能附加一個道具）。`);\n          return;\n",
   "        if (!(isLotomFam && hasMultiRelay && extraCount < 1)) {\n          alert(`「${targetCard?.name ?? '該寶可夢'}」已附有道具，無法再附加（一隻寶可夢只能附加一個道具）。`);\n          return;\n"
  ],
  [
   "    if ($googleAuthBusy) return;\n    if (!(await uiConfirm('確定登出？登出後將以匿名模式繼續使用。', { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.715 視窗開著時可能已經在登入／登出中\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { void uiAlert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n",
   "    if ($googleAuthBusy) return;\n    if (!confirm('確定登出？登出後將以匿名模式繼續使用。')) return;\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { alert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n"
  ],
  [
   "    _profileBootUid = ''; profileSelf = null; profileModalTarget = null; profileModalPreview = null; battleSeatAvatars = [null, null]; battleSeatFrames = [null, null]; _battleAvRoomKey = '';\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { void uiAlert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n    try { await signOut(auth); } catch { /* ignore */ }\n",
   "    _profileBootUid = ''; profileSelf = null; profileModalTarget = null; profileModalPreview = null; battleSeatAvatars = [null, null]; battleSeatFrames = [null, null]; _battleAvRoomKey = '';\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { alert(iso.save.error); return; }\n    decks = iso.isolatedDecks;\n    try { await signOut(auth); } catch { /* ignore */ }\n"
  ],
  [
   "  async function tournUnregister(eventId: string) {\n    if (!(await uiConfirm('確定退賽？', { okText: '退賽', danger: true }))) return;\n    tBusy = true; tError = '';\n",
   "  async function tournUnregister(eventId: string) {\n    if (!confirm('確定退賽？')) return;\n    tBusy = true; tError = '';\n"
  ],
  [
   "  async function tCancelProposal(eventId: string) {\n    if (!(await uiConfirm('確定要取消這場你發起的社群賽嗎？取消後所有已報名者都會解除報名。', { okText: '取消這場賽事', cancelText: '保留', danger: true }))) return;\n    tBusy = true; tError = '';\n",
   "  async function tCancelProposal(eventId: string) {\n    if (!confirm('確定要取消這場你發起的社群賽嗎？取消後所有已報名者都會解除報名。')) return;\n    tBusy = true; tError = '';\n"
  ],
  [
   "  async function tournamentReset() {\n    const room = tActiveRoom;\n    if (!(await uiConfirm('重置測試房？會清空目前對局，雙方需重新選牌組進場。', { okText: '重置', danger: true }))) return;\n    if (tActiveRoom !== room) { notifyStaleConfirm(); return; }   // ⭐v6.715（審查 P3）視窗開著時換了房 ⇒ 不重置別間\n    tBusy = true; tError = '';\n    try { await tApi('/reset', { room, playerId: tPlayerId() }); }\n    catch (e: any) { tError = String(e?.message ?? e); }\n",
   "  async function tournamentReset() {\n    if (!confirm('重置測試房？會清空目前對局，雙方需重新選牌組進場。')) return;\n    tBusy = true; tError = '';\n    try { await tApi('/reset', { room: tActiveRoom, playerId: tPlayerId() }); }\n    catch (e: any) { tError = String(e?.message ?? e); }\n"
  ],
  [
   "          poolStaleCollapsed = false;\n          try { void uiAlert('這場有網頁還不認得的卡（可能是新卡包），所以這個動作做不了。請按畫面上方的「🔄 更新網站」' + (mode === 'online' ? '，更新後在線上大廳按「回到房間」。' : '。') + '\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n        } else {\n          try { void uiAlert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n          void ensurePoolForStateIds(game);\n",
   "          poolStaleCollapsed = false;\n          try { alert('這場有網頁還不認得的卡（可能是新卡包），所以這個動作做不了。請按畫面上方的「🔄 更新網站」' + (mode === 'online' ? '，更新後在線上大廳按「回到房間」。' : '。') + '\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n        } else {\n          try { alert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n          void ensurePoolForStateIds(game);\n"
  ],
  [
   "  // v4.60 propose-restart handlers\n  async function handleProposeRestartButton() {\n    showSettingsModal = false;\n    if (!game) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { void uiAlert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode) return;\n      if (!canProposeRestart) return;\n      const rc = roomCode;\n      if (!(await uiConfirm('向對手提議重新開局？\\n對方收到後會被詢問是否同意（30 秒回應時間）。', { okText: '提議重新開局' }))) return;\n      // ⭐v6.715 視窗不會凍結頁面 ⇒ 等待期間房間、提議狀態都可能變了：重新檢查（換房間、對方先提議、局已結束 ⇒ 不送）\n      if (!game || mode !== 'online' || roomCode !== rc || !canProposeRestart) { notifyStaleConfirm(); return; }\n      proposeRestart(rc).catch((e: any) => {\n        void uiAlert('提議重新開局失敗：' + (e?.message ?? e));\n      });\n    } else {\n      const gid = game.id;\n      if (!(await uiConfirm('確定要重新開局嗎？目前盤面將清空，從擲硬幣決定先攻重新開始。', { okText: '重新開局' }))) return;\n      if (!game || game.id !== gid || mode === 'online') { notifyStaleConfirm(); return; }   // ⭐v6.715 等待期間這一局已經被換掉 ⇒ 不再重開\n      aiThinking = false;\n",
   "  // v4.60 propose-restart handlers\n  function handleProposeRestartButton() {\n    showSettingsModal = false;\n    if (!game) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { alert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode) return;\n      if (!canProposeRestart) return;\n      if (!confirm('向對手提議重新開局？\\n對方收到後會被詢問是否同意（30 秒回應時間）。')) return;\n      proposeRestart(roomCode).catch((e: any) => {\n        alert('提議重新開局失敗：' + (e?.message ?? e));\n      });\n    } else {\n      if (!confirm('確定要重新開局嗎？目前盤面將清空，從擲硬幣決定先攻重新開始。')) return;\n      aiThinking = false;\n"
  ],
  [
   "    if (!roomCode) return;\n    if (rkRoomCode && roomCode === rkRoomCode) { respondRestart(roomCode, false).catch(() => { /* noop */ }); void uiAlert('積分賽對局不能重新開局，已自動拒絕。'); return; }   // ⭐v6.693\n    respondRestart(roomCode, true).catch((e: any) => void uiAlert('接受失敗：' + (e?.message ?? e)));\n  }\n  function handleRejectOppRestart() {\n    if (!roomCode) return;\n    respondRestart(roomCode, false).catch((e: any) => void uiAlert('拒絕失敗：' + (e?.message ?? e)));\n  }\n",
   "    if (!roomCode) return;\n    if (rkRoomCode && roomCode === rkRoomCode) { respondRestart(roomCode, false).catch(() => { /* noop */ }); alert('積分賽對局不能重新開局，已自動拒絕。'); return; }   // ⭐v6.693\n    respondRestart(roomCode, true).catch((e: any) => alert('接受失敗：' + (e?.message ?? e)));\n  }\n  function handleRejectOppRestart() {\n    if (!roomCode) return;\n    respondRestart(roomCode, false).catch((e: any) => alert('拒絕失敗：' + (e?.message ?? e)));\n  }\n"
  ],
  [
   "  );\n  async function handleConcedeRestartButton() {\n    showSettingsModal = false;\n    if (!game || !concedeRestartAvailable) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { void uiAlert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode || !canProposeRestart) return;\n      const rc = roomCode;\n      if (!(await uiConfirm('確定要認輸並提議重新開局嗎？\\n\\n・這一局會立刻判你落敗、對手獲勝（記入戰績）。\\n・同時向對手提議用同一副牌組重新開局（30 秒回應時間）。\\n・對手不同意時，這一局仍然維持你認輸。', { okText: '認輸並提議重開', danger: true }))) return;\n      // ⭐v6.715 等待期間局可能已經結束、對方可能先提議 ⇒ 重新檢查（伺服器端另有同樣的拒絕，這裡是不讓玩家看到英文錯誤）\n      if (!game || roomCode !== rc || !concedeRestartAvailable || !canProposeRestart) { notifyStaleConfirm(); return; }\n      concedeAndProposeRestart(rc).catch((e: any) => {\n        // ⭐審查 P3-4：同時有人提議、局剛好結束等競態 ⇒ 給看得懂的說明（房間 API 的錯誤字串是英文）\n        const m = String(e?.message ?? e);\n        void uiAlert(/proposal already in progress/.test(m) ? '認輸沒有送出：對方剛好也提出了重新開局（或返回房間）的提議，請先回應對方。'\n          : /game not in progress|game already over/.test(m) ? '認輸沒有送出：這一局已經結束了。'\n",
   "  );\n  function handleConcedeRestartButton() {\n    showSettingsModal = false;\n    if (!game || !concedeRestartAvailable) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { alert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode || !canProposeRestart) return;\n      if (!confirm('確定要認輸並提議重新開局嗎？\\n\\n・這一局會立刻判你落敗、對手獲勝（記入戰績）。\\n・同時向對手提議用同一副牌組重新開局（30 秒回應時間）。\\n・對手不同意時，這一局仍然維持你認輸。')) return;\n      concedeAndProposeRestart(roomCode).catch((e: any) => {\n        // ⭐審查 P3-4：同時有人提議、局剛好結束等競態 ⇒ 給看得懂的說明（房間 API 的錯誤字串是英文）\n        const m = String(e?.message ?? e);\n        alert(/proposal already in progress/.test(m) ? '認輸沒有送出：對方剛好也提出了重新開局（或返回房間）的提議，請先回應對方。'\n          : /game not in progress|game already over/.test(m) ? '認輸沒有送出：這一局已經結束了。'\n"
  ],
  [
   "    if (aiPlayerIndex === null) return;\n    if (!buildConcededGame(game, (1 - aiPlayerIndex) as 0 | 1, gameClockNow())) return;\n    const gid = game.id;\n    if (!(await uiConfirm('確定要認輸並重新開局嗎？\\n\\n這一局會判你落敗、AI 獲勝（記入戰績），然後從擲硬幣重新開始。', { okText: '認輸並重開', danger: true }))) return;\n    // ⭐v6.715 視窗開著時 AI 照常行動 ⇒ 用「按下確定當下」的盤面重算認輸結果；局已換掉或已結束 ⇒ 不做\n    if (!game || game.id !== gid || aiPlayerIndex === null || !concedeRestartAvailable) { notifyStaleConfirm(); return; }\n    const conceded = buildConcededGame(game, (1 - aiPlayerIndex) as 0 | 1, gameClockNow());\n    if (!conceded) return;\n    aiThinking = false;\n",
   "    if (aiPlayerIndex === null) return;\n    const conceded = buildConcededGame(game, (1 - aiPlayerIndex) as 0 | 1, gameClockNow());\n    if (!conceded) return;\n    if (!confirm('確定要認輸並重新開局嗎？\\n\\n這一局會判你落敗、AI 獲勝（記入戰績），然後從擲硬幣重新開始。')) return;\n    aiThinking = false;\n"
  ],
  [
   "  // v5.180 提議返回房間 handlers\n  async function handleProposeReturnRoomButton() {\n    showSettingsModal = false;\n    if (!game) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { void uiAlert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode) return;\n      if (!canProposeReturnRoom) return;\n      const rc = roomCode;\n      if (!(await uiConfirm('向對手提議返回房間？\\n雙方同意後將回到房間選牌組介面 (30 秒回應時間)。', { okText: '提議返回房間' }))) return;\n      if (!game || mode !== 'online' || roomCode !== rc || !canProposeReturnRoom) { notifyStaleConfirm(); return; }   // ⭐v6.715 等待期間狀態可能變了\n      proposeReturnToRoom(rc).catch((e: any) => {\n        void uiAlert('提議返回房間失敗：' + (e?.message ?? e));\n      });\n",
   "  // v5.180 提議返回房間 handlers\n  function handleProposeReturnRoomButton() {\n    showSettingsModal = false;\n    if (!game) return;\n    if (mode === 'online') {\n      if (rkRoomCode && roomCode === rkRoomCode) { alert('積分賽對局不能重新開局或返回房間；要結束請使用投降。'); return; }   // ⭐v6.693 一場配對只計一局\n      if (!roomCode) return;\n      if (!canProposeReturnRoom) return;\n      if (!confirm('向對手提議返回房間？\\n雙方同意後將回到房間選牌組介面 (30 秒回應時間)。')) return;\n      proposeReturnToRoom(roomCode).catch((e: any) => {\n        alert('提議返回房間失敗：' + (e?.message ?? e));\n      });\n"
  ],
  [
   "      //   而非 navigate 回首頁。Wilson 要求回到「本機雙人對戰 選牌組」介面。\n      const gid = game.id;\n      if (!(await uiConfirm('確定要返回對戰模式選擇介面嗎？目前對戰將結束，可重新選擇牌組。', { okText: '返回', danger: true }))) return;\n      if (!game || game.id !== gid || mode === 'online') { notifyStaleConfirm(); return; }   // ⭐v6.715 這一局已經被換掉 ⇒ 不再結束它\n      aiThinking = false;\n",
   "      //   而非 navigate 回首頁。Wilson 要求回到「本機雙人對戰 選牌組」介面。\n      if (!confirm('確定要返回對戰模式選擇介面嗎？目前對戰將結束，可重新選擇牌組。')) return;\n      aiThinking = false;\n"
  ],
  [
   "    if (!roomCode) return;\n    if (rkRoomCode && roomCode === rkRoomCode) { respondReturnToRoom(roomCode, false).catch(() => { /* noop */ }); void uiAlert('積分賽對局不能返回房間，已自動拒絕。'); return; }   // ⭐v6.693\n    respondReturnToRoom(roomCode, true).catch((e: any) => void uiAlert('接受失敗：' + (e?.message ?? e)));\n  }\n  function handleRejectOppReturnRoom() {\n    if (!roomCode) return;\n    respondReturnToRoom(roomCode, false).catch((e: any) => void uiAlert('拒絕失敗：' + (e?.message ?? e)));\n  }\n  function handleCancelMyReturnRoom() {\n    if (!roomCode) return;\n    cancelReturnToRoom(roomCode).catch((e: any) => void uiAlert('取消失敗：' + (e?.message ?? e)));\n  }\n",
   "    if (!roomCode) return;\n    if (rkRoomCode && roomCode === rkRoomCode) { respondReturnToRoom(roomCode, false).catch(() => { /* noop */ }); alert('積分賽對局不能返回房間，已自動拒絕。'); return; }   // ⭐v6.693\n    respondReturnToRoom(roomCode, true).catch((e: any) => alert('接受失敗：' + (e?.message ?? e)));\n  }\n  function handleRejectOppReturnRoom() {\n    if (!roomCode) return;\n    respondReturnToRoom(roomCode, false).catch((e: any) => alert('拒絕失敗：' + (e?.message ?? e)));\n  }\n  function handleCancelMyReturnRoom() {\n    if (!roomCode) return;\n    cancelReturnToRoom(roomCode).catch((e: any) => alert('取消失敗：' + (e?.message ?? e)));\n  }\n"
  ],
  [
   "      if (v2.issues.length === 0) lines.push('  ✓ 合法'); else v2.issues.forEach(s => lines.push(`  • ${s}`));\n      void uiAlert(lines.join('\\n'), { title: '無法開始對戰' });\n      return;\n",
   "      if (v2.issues.length === 0) lines.push('  ✓ 合法'); else v2.issues.forEach(s => lines.push(`  • ${s}`));\n      alert(lines.join('\\n'));\n      return;\n"
  ],
  [
   "        try { unsubRoom?.(); unsubRoom = subscribeRoom(roomCode, handleRoomUpdate, () => myPlayerIndex === null, casualWaitingSelfInput); } catch { /* ignore */ }\n        void uiAlert('對手其實已經行動了，現在輪到你！畫面已為你重新同步。');\n      }\n",
   "        try { unsubRoom?.(); unsubRoom = subscribeRoom(roomCode, handleRoomUpdate, () => myPlayerIndex === null, casualWaitingSelfInput); } catch { /* ignore */ }\n        alert('對手其實已經行動了，現在輪到你！畫面已為你重新同步。');\n      }\n"
  ],
  [
   "    if (!roomCode || !roomData) return;\n    const rc = roomCode;\n    if (!(await uiConfirm('確定要解散此房間嗎？\\n\\n偵測到對方已離線超過 5 分鐘，房間將被刪除，雙方都會回到大廳。', { okText: '解散房間', danger: true }))) return;\n    // ⭐v6.715 等待期間已經離開／換房 ⇒ 不刪；對手在這段時間回來了（不再是離線房）⇒ 也不刪（審查 P3）\n    if (!roomCode || !roomData || roomCode !== rc || !oppStale) { notifyStaleConfirm(); return; }\n    onlineLoading = true;\n",
   "    if (!roomCode || !roomData) return;\n    if (!confirm('確定要解散此房間嗎？\\n\\n偵測到對方已離線超過 5 分鐘，房間將被刪除，雙方都會回到大廳。')) return;\n    onlineLoading = true;\n"
  ],
  [
   "    if (decks.length === 0) {\n      void uiAlert('「我的牌組」是空的，請先到牌組頁建立至少一個牌組，或從內建預組挑選。');\n      return '';\n",
   "    if (decks.length === 0) {\n      alert('「我的牌組」是空的，請先到牌組頁建立至少一個牌組，或從內建預組挑選。');\n      return '';\n"
  ],
  [
   "  // v5.560：對戰中「投降離開」前先確認，減少順手中離影響對手體驗\n  async function surrenderLeave() {\n    // ⭐⭐⭐v6.197 投降是「玩家專屬」的動作：不能操作的人連確認視窗都不該看到。\n    //   玩家回報「觀戰按離開卻冒出投降」就是走到這裡；上層 onLeave 已分流，這裡是第二道。\n    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    const gid = game?.id;\n    if (!(await uiConfirm('中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n    if (!game || game.id !== gid) return;\n    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    // v5.568：錦標賽模式投降 → 伺服器即時判對手勝+晉級，再返回賽事大廳(不走一般 leaveOnlineGame)\n",
   "  // v5.560：對戰中「投降離開」前先確認，減少順手中離影響對手體驗\n  function surrenderLeave() {\n    // ⭐⭐⭐v6.197 投降是「玩家專屬」的動作：不能操作的人連確認視窗都不該看到。\n    //   玩家回報「觀戰按離開卻冒出投降」就是走到這裡；上層 onLeave 已分流，這裡是第二道。\n    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    if (!confirm('中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？')) return;\n    // v5.568：錦標賽模式投降 → 伺服器即時判對手勝+晉級，再返回賽事大廳(不走一般 leaveOnlineGame)\n"
  ],
  [
   "<PresetCatalog onupdate={(items) => { PRESET_DECKS = items; }} />\n<!-- ⭐v6.715 頁內確認／提示視窗（取代原生 alert／confirm）：放在最外層 ⇒ 大廳、錦標賽大廳、牌桌都用同一個 -->\n<BattleDialog />\n\n",
   "<PresetCatalog onupdate={(items) => { PRESET_DECKS = items; }} />\n\n"
  ],
  [
   "  <!-- >>> v6576-notice-stack-end -->\n  <!-- >>> v6715-notice-move：⭐v6.715 原本各自 position:fixed 浮在不同位置（頂端全寬黃條、上方琥珀膠囊、下方紅色 toast…）的對戰中提示，\n       收進這個浮動提醒堆疊：位置、字級、可拖曳都跟其他提醒一致；顏色照三級（注意＝橘、一般＝藍、拒絕＝紅）。\n       ⚠ 這個堆疊在版面分支之外 ⇒ 手機直式與桌機共用同一份（v6.107／v6.596 的教訓：不可搬回任何一個版面分支）。 -->\n  {#if oppInactivityWarn && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n    <div class=\"opp-inactive-banner\" role=\"alert\">\n      <span class=\"opp-inactive-text\">⚠️ 對手長時間無回應</span>\n      <button class=\"opp-inactive-btn\" onclick={onClickClaimForfeit}>宣告對手棄權獲勝</button>\n    </div>\n  {/if}\n  <!-- >>> v6596-gate-banner-markup：已擲完硬幣、選擇視窗沒開著時的提示（版面分支之外 ⇒ 手機與桌機共用） -->\n  {#if attackGateLocked && !attackGatePickerOpen}\n    {#key gateNudgeAt}\n    <div class=\"gate-pending-strip\" class:nudged={gateNudgeAt > 0} role=\"status\">\n      <span>🎲 已通過出招前的擲硬幣：請先完成「{attackGateName}」的選擇（宣告了就要出招）</span>\n      <button class=\"restart-cancel-btn gate-reopen-btn\" disabled={!attackGateReady} onclick={reopenGatePicker}>{attackGateReady ? '打開選擇視窗' : '載入卡片中…'}</button>\n    </div>\n    {/key}\n  {/if}\n  <!-- <<< v6596-gate-banner-markup -->\n  {#if myRestartProposed && mode === 'online'}\n    <div class=\"restart-waiting-strip\" role=\"status\">\n      <span>⏳ 等待對方同意重新開局... ({restartCountdown}s)</span>\n      <button class=\"restart-cancel-btn\" onclick={handleCancelMyRestart}>取消</button>\n    </div>\n  {/if}\n  {#if restartRejectedToast}\n    <div class=\"restart-rejected-toast\" role=\"status\">❌ 對方拒絕了重新開局的提議</div>\n  {/if}\n  {#if myReturnRoomProposed && mode === 'online'}\n    <div class=\"restart-waiting-strip\" role=\"status\">\n      <span>⏳ 等待對方同意返回房間... ({returnRoomCountdown}s)</span>\n      <button class=\"restart-cancel-btn\" onclick={handleCancelMyReturnRoom}>取消</button>\n    </div>\n  {/if}\n  {#if returnRoomRejectedToast}\n    <div class=\"restart-rejected-toast\" role=\"status\">❌ 對方拒絕了返回房間的提議</div>\n  {/if}\n  <!-- <<< v6715-notice-move -->\n  {#if abilityRegBroken}\n",
   "  <!-- >>> v6576-notice-stack-end -->\n  {#if abilityRegBroken}\n"
  ],
  [
   "  {/if}<!-- /isPortraitMobile && playing -->\n{#if showForfeitConfirm}\n",
   "  {/if}<!-- /isPortraitMobile && playing -->\n\n<!-- ⭐ v6.107：「對手長時間無回應 → 宣告棄權」banner 與確認視窗原本寫在上面那個\n     {#if isPortraitMobile}…{:else}…{/if} 的**桌機分支內**，手機直式版完全看不到 ——\n     計時邏輯照跑、oppInactivityWarn 照樣變 true，但沒有任何 UI 消費它\n     （與 v6.098「黃框會亮但按鈕不存在」同型）。移到區塊外，兩種版面共用同一份。\n     ⚠ 不要再把它搬回任何一個版面分支裡。 -->\n{#if oppInactivityWarn && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n  <div class=\"opp-inactive-banner\">\n    <span class=\"opp-inactive-text\">⚠️ 對手長時間無回應</span>\n    <button class=\"opp-inactive-btn\" onclick={onClickClaimForfeit}>宣告對手棄權獲勝</button>\n  </div>\n{/if}\n{#if showForfeitConfirm}\n"
  ],
  [
   "\n  <!-- v5.180 提議返回房間 modal/strip/toast -->\n",
   "\n  <!-- v4.60 我方等待 strip -->\n  {#if myRestartProposed && mode === 'online'}\n    <div class=\"restart-waiting-strip\">\n      <span>⏳ 等待對方同意重新開局... ({restartCountdown}s)</span>\n      <button class=\"restart-cancel-btn\" onclick={handleCancelMyRestart}>取消</button>\n    </div>\n  {/if}\n\n  <!-- v4.60 拒絕 toast -->\n  {#if restartRejectedToast}\n    <div class=\"restart-rejected-toast\">\n      ❌ 對方拒絕了重新開局的提議\n    </div>\n  {/if}\n\n  <!-- v5.180 提議返回房間 modal/strip/toast -->\n"
  ],
  [
   "    </div>\n  {/if}\n\n  <!-- ⭐⭐⭐v6.190 獎賞卡檢視（回放限定） —— 位置刻意放在\n",
   "    </div>\n  {/if}\n  {#if myReturnRoomProposed && mode === 'online'}\n    <div class=\"restart-waiting-strip\">\n      <span>⏳ 等待對方同意返回房間... ({returnRoomCountdown}s)</span>\n      <button class=\"restart-cancel-btn\" onclick={handleCancelMyReturnRoom}>取消</button>\n    </div>\n  {/if}\n  {#if returnRoomRejectedToast}\n    <div class=\"restart-rejected-toast\">\n      ❌ 對方拒絕了返回房間的提議\n    </div>\n  {/if}\n  <!-- >>> v6596-gate-banner-markup：已擲完硬幣、選擇視窗沒開著時的提示（版面分支之外 ⇒ 手機與桌機共用） -->\n  {#if attackGateLocked && !attackGatePickerOpen}\n    {#key gateNudgeAt}\n    <div class=\"gate-pending-strip\" class:nudged={gateNudgeAt > 0} role=\"status\">\n      <span>🎲 已通過出招前的擲硬幣：請先完成「{attackGateName}」的選擇（宣告了就要出招）</span>\n      <button class=\"restart-cancel-btn gate-reopen-btn\" disabled={!attackGateReady} onclick={reopenGatePicker}>{attackGateReady ? '打開選擇視窗' : '載入卡片中…'}</button>\n    </div>\n    {/key}\n  {/if}\n  <!-- <<< v6596-gate-banner-markup -->\n\n  <!-- ⭐⭐⭐v6.190 獎賞卡檢視（回放限定） —— 位置刻意放在\n"
  ],
  [
   "  /* <<< v6714-battle-tokens */\n  /* >>> v6715-notice-css */\n  /* ⭐v6.715 收進浮動提醒堆疊的對戰中提示：不再各自 fixed；外觀比照堆疊裡的其他提醒（6px 圓角、細框、同字級），三級配色：\n     注意（橘，同「自動重送中」）＝對手長時間無回應、出招前擲幣後還沒選；一般（藍，同「對手連線不穩」）＝等待對方同意；拒絕（紅）＝對方拒絕了提議。 */\n  .battle-notice-stack > .opp-inactive-banner,\n  .battle-notice-stack > .gate-pending-strip,\n  .battle-notice-stack > .restart-waiting-strip,\n  .battle-notice-stack > .restart-rejected-toast{\n    position:static; inset:auto; transform:none; z-index:auto; max-width:none; box-sizing:border-box;\n    display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; justify-content:center; text-align:center;\n    border-radius:6px; font-weight:600;\n  }\n  .battle-notice-stack > .opp-inactive-banner,\n  .battle-notice-stack > .gate-pending-strip{ background:#5a3a12; color:#ffe9c9; border:1px solid #b8791f; }\n  .battle-notice-stack > .restart-waiting-strip{ background:#16324a; color:#cfe6ff; border:1px solid #2f6d9e; }\n  .battle-notice-stack > .restart-rejected-toast{ background:#5a1f1f; color:#ffdede; border:1px solid #a34; animation:noticeStackFade 4s ease forwards; }\n  @keyframes noticeStackFade { 0% { opacity:0; } 8% { opacity:1; } 85% { opacity:1; } 100% { opacity:0; } }\n  .battle-notice-stack > .gate-pending-strip.nudged{ animation:noticeStackNudge .6s ease 2; }\n  @keyframes noticeStackNudge { 50% { background:#8a5410; border-color:#fbbf24; } }\n  /* 堆疊裡的按鈕：比照 .net-warn-btn（白底），觸控維持 44px 高（v6.187／v6.596 的觸控目標）；宣告棄權維持紅色（會立刻判勝） */\n  .battle-notice-stack > .restart-waiting-strip .restart-cancel-btn,\n  .battle-notice-stack > .gate-pending-strip .restart-cancel-btn{ background:#fff; color:#1f2a3a; border:none; border-radius:4px; padding:.3rem .8rem; min-height:44px; font:inherit; font-weight:700; cursor:pointer; }\n  .battle-notice-stack > .restart-waiting-strip .restart-cancel-btn:hover:not(:disabled),\n  .battle-notice-stack > .gate-pending-strip .restart-cancel-btn:hover:not(:disabled){ background:#e6ecf5; }\n  .battle-notice-stack > .gate-pending-strip .restart-cancel-btn:disabled{ opacity:.6; cursor:default; }\n  .battle-notice-stack > .opp-inactive-banner .opp-inactive-btn{ min-height:44px; padding:.3rem .8rem; border-radius:4px; font:inherit; font-weight:700; }\n  .battle-notice-stack > .opp-inactive-banner .opp-inactive-text{ font-size:inherit; }\n  /* ⭐v6.715 大廳（不在牌桌畫面）選了淺色主題時，頁內確認視窗跟著網站淺色色票（牌桌畫面一律跟版面，見 v6714-battle-tokens）。\n     深色主題的大廳本來就是墨綠 ⇒ 沿用預設的墨綠色票。 */\n  :global(html[data-ui-themed][data-theme='light']:not([data-battle-view])){\n    --bt-surface:var(--ui-bg-elev); --bt-border:var(--ui-border); --bt-text:var(--ui-text); --bt-title:var(--ui-text); --bt-muted:var(--ui-text-muted);\n    --bt-primary:var(--ui-accent); --bt-primary-hover:var(--ui-accent); --bt-primary-border:var(--ui-accent); --bt-primary-text:var(--ui-accent-contrast);\n    --bt-secondary:var(--ui-bg); --bt-secondary-hover:var(--ui-bg-sunken); --bt-secondary-border:var(--ui-border); --bt-secondary-text:var(--ui-text);\n    --bt-danger:var(--ui-danger); --bt-danger-hover:var(--ui-danger); --bt-focus:var(--ui-accent); --bt-shadow:var(--ui-shadow);\n  }\n  /* <<< v6715-notice-css */\n</style>\n",
   "  /* <<< v6714-battle-tokens */\n</style>\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.715\n",
   "6.714\n"
  ]
 ]
};

export function revertV6715IfPresent(path, source) {
  let text = revertV6716IfPresent(path, normEol(String(source)));   // ⭐v6.716 由新到舊：先還原 v6.716
  const pairs = V6715_PAIRS[path];
  // ⚠ 用 every 不用 some：本版把整段標記搬了位置，部分還原錨點在舊版文字裡也找得到（舊鏈再呼叫一次時會誤判成「是本版」）
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6715 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
