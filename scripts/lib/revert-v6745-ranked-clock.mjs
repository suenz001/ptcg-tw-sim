// v6.745 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.744）。
//   歷史守衛的還原鏈由新到舊：revert-v6744 先呼叫本檔，把 v6.745 的改動退回 v6.744。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6746IfPresent } from './revert-v6746-tourn-reward.mjs';   // ⭐v6.746：還原鏈由新到舊，先退回 v6.745

export const V6745_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n",
  "pairs": [
   [
    "\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n",
    "\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.745';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.744';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）\n      clockEnabled: false,            // ⭐v2.17 個人總時數計時（預設關）：額度用完後每半回合 30 秒，到時自動收尾\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n    });\n",
  "pairs": [
   [
    "\n      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）\n      clockEnabled: false,            // ⭐v2.17 個人總時數計時（預設關）：額度用完後每半回合 30 秒，到時自動收尾\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n    });\n",
    "\n      keepPrevSeasonFrames: false,    // 新賽季時保留上一季最高階級外框（預設：否，取本賽季最高）\n    });\n"
   ],
   [
    "\n      out.keepPrevSeasonFrames = r.keepPrevSeasonFrames === true;\n      out.clockEnabled = r.clockEnabled === true;\n      out.clockMinutes = _rkClampInt(r.clockMinutes, 1, 120, D.clockMinutes);\n      return out;\n",
    "\n      out.keepPrevSeasonFrames = r.keepPrevSeasonFrames === true;\n      return out;\n"
   ],
   [
    "\n          showOppTier: cfg.showOppTier, showOppRating: cfg.showOppRating, reportButton: cfg.reportButton,\n          clockMin: cfg.clockEnabled ? cfg.clockMinutes : 0,   // ⭐v2.17 配對前的說明文字用\n          me, frames,\n",
    "\n          showOppTier: cfg.showOppTier, showOppRating: cfg.showOppRating, reportButton: cfg.reportButton,\n          me, frames,\n"
   ],
   [
    "\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId, clockMin: Number.isInteger(p.clockMin) ? p.clockMin : 0 });   // ⭐v2.17 clockMin 取自配對（不讀現在的設定）\n        } finally { if (_release) _release(); }\n",
    "\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId });\n        } finally { if (_release) _release(); }\n"
   ],
   [
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0, clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0,   // ⭐v2.17 clockMin：這一場的個人總時數（分鐘；0＝不計時）\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n",
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0,\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n\n// >>> v6745-push-if\n/** ⭐v6.745 有條件推送：對「伺服器當下的盤面」判斷 ok 才寫（與寫入同一個 CAS 交易）；不符 ⇒ 一個位元都不寫、回 false。 */\nexport async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {\n  const SKIP = new Error('push-if-skip');\n  try {\n    await oracleTx(roomCode.toUpperCase(), (data) => {\n      if (!ok((data as unknown as { gameState?: GameState | null }).gameState ?? null)) throw SKIP;\n      return { ...data, gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing' };\n    });\n    return true;\n  } catch (e) { if (e === SKIP) return false; throw e; }\n}\n// <<< v6745-push-if\n\n/**\n",
  "pairs": [
   [
    "\n\n// >>> v6745-push-if\n/** ⭐v6.745 有條件推送：對「伺服器當下的盤面」判斷 ok 才寫（與寫入同一個 CAS 交易）；不符 ⇒ 一個位元都不寫、回 false。 */\nexport async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {\n  const SKIP = new Error('push-if-skip');\n  try {\n    await oracleTx(roomCode.toUpperCase(), (data) => {\n      if (!ok((data as unknown as { gameState?: GameState | null }).gameState ?? null)) throw SKIP;\n      return { ...data, gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing' };\n    });\n    return true;\n  } catch (e) { if (e === SKIP) return false; throw e; }\n}\n// <<< v6745-push-if\n\n/**\n",
    "\n\n/**\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "\n\n// >>> v6745-push-if\n/** ⭐v6.745 有條件推送（鏡射 Oracle，說明見 room-oracle.ts）。 */\nexport async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {\n  const ref = doc(db, 'rooms', roomCode);\n  return runTransaction(db, async (tx) => {\n    const snap = await tx.get(ref);\n    if (!ok((snap.exists() ? (snap.data() as { gameState?: GameState | null }).gameState : null) ?? null)) return false;\n    tx.update(ref, { gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing', updatedAt: serverTimestamp() });\n    return true;\n  });\n}\n// <<< v6745-push-if\n\n/**\n",
  "pairs": [
   [
    "\n\n// >>> v6745-push-if\n/** ⭐v6.745 有條件推送（鏡射 Oracle，說明見 room-oracle.ts）。 */\nexport async function pushGameStateIf(roomCode: string, gameState: GameState, ok: (cur: GameState | null) => boolean): Promise<boolean> {\n  const ref = doc(db, 'rooms', roomCode);\n  return runTransaction(db, async (tx) => {\n    const snap = await tx.get(ref);\n    if (!ok((snap.exists() ? (snap.data() as { gameState?: GameState | null }).gameState : null) ?? null)) return false;\n    tx.update(ref, { gameState: JSON.parse(JSON.stringify(gameState)), status: gameState.phase === 'game-over' ? 'ended' : 'playing', updatedAt: serverTimestamp() });\n    return true;\n  });\n}\n// <<< v6745-push-if\n\n/**\n",
    "\n\n/**\n"
   ]
  ]
 },
 "src/lib/game/sync-guards.ts": {
  "marker": "\nimport { tryAdvanceToPlaying, effectiveOpeningDone, ensureOpeningFinalized } from './engine';\nimport { autoStepCount } from './auto-step';\n\n",
  "pairs": [
   [
    "\nimport { tryAdvanceToPlaying, effectiveOpeningDone, ensureOpeningFinalized } from './engine';\nimport { autoStepCount } from './auto-step';\n\n",
    "\nimport { tryAdvanceToPlaying, effectiveOpeningDone, ensureOpeningFinalized } from './engine';\n\n"
   ],
   [
    "\n  if (current.phase === 'playing' && incoming.phase === 'setup') return true;\n  // ⭐v6.745 我這份是「電腦自動收尾」之前的舊盤面 → skip（推送很慢、對手已代為收尾時，log 可能反而較長；其他對局兩邊都是 0，不受影響）\n  if (autoStepCount(incoming) < autoStepCount(current)) return true;\n  // 同局：playing×playing 且 log 嚴格較短 → skip\n",
    "\n  if (current.phase === 'playing' && incoming.phase === 'setup') return true;\n  // 同局：playing×playing 且 log 嚴格較短 → skip\n"
   ],
   [
    "\n\n/** ⭐v6.745 取獎賞合併後的計時：以結算得比較晚的那一份為底（at 與已用時間要成對，否則同一段會扣兩次），已用時間逐座位取較大值。沒有計時 ⇒ 原樣。 */\nfunction mergeRankedClock(g: GameState, x: GameState, y: GameState): GameState {\n  const a = x.rankedClock, b = y.rankedClock;\n  if (!a || !b || a.gameStart !== b.gameStart) return g;\n  const late = b.at > a.at ? b : a;\n  return { ...g, rankedClock: { ...late, spent: [Math.max(a.spent[0], b.spent[0]), Math.max(a.spent[1], b.spent[1])] } };\n}\n\nexport function resolveRoomUpdate(\n",
    "\n\nexport function resolveRoomUpdate(\n"
   ],
   [
    "\n\n  // ⭐v6.745 3.2 積分賽計時的自動收尾（條件寫入在房間上）：次數較多的那一份才是最新的。\n  //   本機已經是結束畫面也一樣（致勝一擊送太慢、房間早已被收尾而那一擊沒寫進去 ⇒ 對局其實還在打，不可停在自己的結束畫面）。\n  //   房間較多 ⇒ 直接採用（可能連我方的獎賞、補位都被代為完成，不可再走下面「我方側保留本機」的合併）；較少 ⇒ 收尾前的舊快照，拒收。\n  if (local && (local.phase === 'playing' || local.phase === 'game-over')) {\n    const la = autoStepCount(local), ia = autoStepCount(incoming);\n    if (ia > la) return { kind: 'adopt', game: incoming };\n    if (ia < la && local.phase === 'playing' && incoming.phase === 'playing') return { kind: 'reject', reason: 'before-auto-step' };\n  }\n\n  // 3.5 取獎賞窗口 per-player 單調合併（v5.459，須在下方 stale-reject 之前）。\n",
    "\n\n  // 3.5 取獎賞窗口 per-player 單調合併（v5.459，須在下方 stale-reject 之前）。\n"
   ],
   [
    "\n    const merged = mergePrizeWindowMonotonic(local, incoming, ctx.myPlayerIndex);\n    if (merged) return { kind: 'merge-prize', game: mergeRankedClock(merged, local, incoming) };\n  }\n",
    "\n    const merged = mergePrizeWindowMonotonic(local, incoming, ctx.myPlayerIndex);\n    if (merged) return { kind: 'merge-prize', game: merged };\n  }\n"
   ],
   [
    "\n    const protectedGame = mergePrizeMonotonic(local, incoming, ctx.myPlayerIndex);\n    if (protectedGame) return { kind: 'merge-prize', game: mergeRankedClock(protectedGame, local, incoming) };\n  }\n",
    "\n    const protectedGame = mergePrizeMonotonic(local, incoming, ctx.myPlayerIndex);\n    if (protectedGame) return { kind: 'merge-prize', game: protectedGame };\n  }\n"
   ]
  ]
 },
 "src/lib/game/types.ts": {
  "marker": "\n  playerTurnTimeMs?: [number, number];\n  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */\n  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number };   // auto：自動收尾的次數（auto-step.ts）\n  /** 由 createGame 擲硬幣決定的先手方 */\n",
  "pairs": [
   [
    "\n  playerTurnTimeMs?: [number, number];\n  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */\n  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number };   // auto：自動收尾的次數（auto-step.ts）\n  /** 由 createGame 擲硬幣決定的先手方 */\n",
    "\n  playerTurnTimeMs?: [number, number];\n  /** 由 createGame 擲硬幣決定的先手方 */\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\nimport { auth } from '$lib/firebase';\nimport { parseRankedClockMinutes } from './ranked-clock';\n\n",
  "pairs": [
   [
    "\nimport { auth } from '$lib/firebase';\nimport { parseRankedClockMinutes } from './ranked-clock';\n\n",
    "\nimport { auth } from '$lib/firebase';\n\n"
   ],
   [
    "\n  frames?: string[];\n  /** ⭐v6.745 個人計時：每人每場總額度（分鐘；0＝沒開） */\n  clockMin?: number;\n  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */\n",
    "\n  frames?: string[];\n  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */\n"
   ],
   [
    "\n/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */\nexport async function rankedBind(roomCode: string): Promise<{ ok: boolean; clockMin: number; gameId: string }> {\n  const r = await call('POST', '/api/ranked/bind', { roomCode });\n  // ⭐v6.745 clockMin：這一場的個人總時數（分鐘；0＝不計時；舊伺服器沒有這個欄位 ⇒ 0）\n  return { ok: r.ok && !!(r.data && r.data.bound), clockMin: parseRankedClockMinutes(r.data && r.data.clockMin), gameId: String((r.data && r.data.gameId) || '') };\n}\n",
    "\n/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */\nexport async function rankedBind(roomCode: string): Promise<boolean> {\n  const r = await call('POST', '/api/ranked/bind', { roomCode });\n  return r.ok && !!(r.data && r.data.bound);\n}\n"
   ]
  ]
 },
 "src/lib/tournament/player-clock-runtime.ts": {
  "marker": "\n  type PlayerClockPolicy, type PlayerClockState } from './player-clock';\nimport { timeoutStep } from '../game/timeout-step';   // ⭐v6.745 與積分賽共用同一份「走一步」\nimport type { GameState } from '../game/types';\n",
  "pairs": [
   [
    "\n  type PlayerClockPolicy, type PlayerClockState } from './player-clock';\nimport { timeoutStep } from '../game/timeout-step';   // ⭐v6.745 與積分賽共用同一份「走一步」\nimport type { GameState } from '../game/types';\n",
    "\n  type PlayerClockPolicy, type PlayerClockState } from './player-clock';\nimport { timeoutAction } from '../game/timeout-action';\nimport { applyAction } from '../game/engine';\nimport type { GameState } from '../game/types';\n"
   ],
   [
    "\n        if (!c || seat === undefined) { remember(room, c); break; }\n        const next: GameState | null = timeoutStep(room.gameState, deps.pool, seat);   // null ⇒ 以下改標記，保留盤面讓真人恢復\n        if (!loaded || configuring || !policy.enabled || revision !== policy.changedAt) break;\n",
    "\n        if (!c || seat === undefined) { remember(room, c); break; }\n        let next: GameState | null = null;\n        try {\n          const action = timeoutAction(room.gameState, deps.pool, seat);\n          if (action) {\n            const source = action.type === 'RESOLVE_SELECTION'\n              ? { ...room.gameState, _rejectedResolveStreak: 0, _rejectedResolveTok: room.gameState.pendingSelection?.token }\n              : room.gameState;\n            const result = applyAction(source, action, deps.pool);\n            // 不消耗引擎「連續拒絕三次就放行」保護，避免 AI 藉空選擇跳過卡牌效果。\n            const rejected = action.type === 'RESOLVE_SELECTION' && (result._rejectedResolveStreak ?? 0) > 0;\n            const sameSelection = action.type === 'RESOLVE_SELECTION' && !!result.pendingSelection\n              && result.pendingSelection.token === source.pendingSelection?.token\n              && result.pendingSelection.effectKey === source.pendingSelection?.effectKey;\n            if (result !== source && !rejected && !sameSelection) next = result;\n          }\n        } catch { /* 以下改標記，保留盤面讓真人恢復 */ }\n        if (!loaded || configuring || !policy.enabled || revision !== policy.changedAt) break;\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.745';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.745';\n",
    "\n */\nexport const VERSION = '6.744';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import {\n    createRoom, joinRoom, subscribeRoom, pushGameState, pushGameStateIf, pushUndoRollback, subscribeOpenRooms,\n    takeSeat, setSeatDeck, setSeatReady, setSeatFirstChoice, startGame, leaveRoom, claimOpponentForfeit,\n",
  "pairs": [
   [
    "\n  import {\n    createRoom, joinRoom, subscribeRoom, pushGameState, pushGameStateIf, pushUndoRollback, subscribeOpenRooms,\n    takeSeat, setSeatDeck, setSeatReady, setSeatFirstChoice, startGame, leaveRoom, claimOpponentForfeit,\n",
    "\n  import {\n    createRoom, joinRoom, subscribeRoom, pushGameState, pushUndoRollback, subscribeOpenRooms,\n    takeSeat, setSeatDeck, setSeatReady, setSeatFirstChoice, startGame, leaveRoom, claimOpponentForfeit,\n"
   ],
   [
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n  import { timeoutStep } from '$lib/game/timeout-step';\n  import { autoStepCount } from '$lib/game/auto-step';\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n",
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n"
   ],
   [
    "\n    if (isTournament) { await tournamentDispatch(action); return; }\n    // >>> v6745-dispatch-gate\n    // ⭐v6.745 積分賽計時：電腦正在替這一局收尾 ⇒ 這一下不算；出招與結束回合只收「輪到我」的（時間到換回合後，舊視窗送出的不可替對手執行）\n    if (rkClockOn && (rkClockBusy === rkClockGame || ((action.type === 'ATTACK' || action.type === 'END_TURN') && game.activePlayerIndex !== mySeatIdx))) return;\n    // <<< v6745-dispatch-gate\n    const prevState = game;\n",
    "\n    if (isTournament) { await tournamentDispatch(action); return; }\n    const prevState = game;\n"
   ],
   [
    "\n    // <<< v6416-client-version-stamp-call\n    // ⭐v6.745 積分賽個人計時：這一手結算到現在，寫進盤面跟著推送（沒有計時的對局原樣不動）\n    if (rkClockOn && newState !== prevState && getServerClockOffsetMs() !== null) newState = stampRankedClock(prevState, newState, rkClockMin, gameClockNow());\n    game = newState;\n",
    "\n    // <<< v6416-client-version-stamp-call\n    game = newState;\n"
   ],
   [
    "\n      for (let i = 0; i < 10; i++) {\n        const b = await rankedBind(code);\n        if (b.ok) { rkClockFor = { room: code, game: b.gameId, min: b.clockMin }; return; }   // ⭐v6.745 這一場的個人總時數由配對決定\n        if (rkRoomCode !== code || (game as any)?.phase === 'game-over') return;\n",
    "\n      for (let i = 0; i < 10; i++) {\n        if (await rankedBind(code)) return;\n        if (rkRoomCode !== code || (game as any)?.phase === 'game-over') return;\n"
   ],
   [
    "\n\n  // >>> v6745-ranked-clock\n  // ⭐v6.745 積分賽個人總時數計時（規則與錦標賽同一份；說明見 lib/ranked/ranked-clock.ts）。\n  //   ・計時狀態跟著盤面走（dispatch 裡 stampRankedClock），顯示用本機每秒的 timerNow 投影 ⇒ 零新增請求。\n  //   ・到時：自己的瀏覽器收尾；對手分頁不在 ⇒ 過緩衝時間後由這裡代為收尾（寫入條件 rankedAutoPushOk：房間已經變了就不寫）。\n  let rkClockFor = $state<{ room: string; game: string; min: number }>({ room: '', game: '', min: 0 });\n  const rkClockMin = $derived(rkClockFor.room === roomCode && !!game && rkClockFor.game === game.id ? rkClockFor.min : 0);\n  // 只有自動配對開的房（或已知是積分賽房）才採信盤面上的計時：一般休閒房裡被塞進來的不算\n  const rkClockOn = $derived(mode === 'online' && !isTournament && !isTReplay && !!roomCode && (mySeatIdx === 0 || mySeatIdx === 1)\n    && (rkRoomCode === roomCode || roomData?.autoMatch === true) && rankedClockMinutes(game, rkClockMin) > 0);\n  let rkClockStalled = $state<{ key: string; seat: 0 | 1 } | null>(null);   // 電腦推不動的那個盤面與座位（盤面或卡池變了就再試）\n  let rkClockBusy = $state('');           // 正在替哪一局收尾（房號＋對局 id；換房或換局後不再相符 ⇒ 不影響別的對局）\n  let rkClockProxied = '';                // 已經代對手走過一步的半回合\n  let rkClockRetry = { game: '', at: 0, rejects: 0, key: '' };\n  const rkClockGame = $derived(roomCode + '|' + (game?.id ?? ''));\n  const rkBoardKey = (g: GameState) => actionTurnKey(g) + ':' + (g.log?.length ?? 0) + ':' + (g.pendingSelection?.token ?? '') + ':' + pool.size;\n  const rkClock = $derived.by(() => {\n    if (!rkClockOn || !game) return null;\n    const c = rankedClockView(game, rkClockMin, timerNow);\n    if (c && rkClockStalled && rkClockStalled.key === rkBoardKey(game)) c.stalled[rkClockStalled.seat] = true;\n    return c;\n  });\n  async function rkClockTick() {\n    const g = game;\n    if (!rkClockOn || !g || rkClockBusy === rkClockGame || !poolReady || isSyncing) return;\n    if (rkClockRetry.game !== rkClockGame) rkClockRetry = { game: rkClockGame, at: 0, rejects: 0, key: '' };\n    if (Date.now() < rkClockRetry.at) return;\n    if (getServerClockOffsetMs() === null) return;   // 還沒跟伺服器對過時 ⇒ 不自動操作\n    const me = mySeatIdx as 0 | 1;\n    const seat = rankedAutoSeat(g, rkClockMin, gameClockNow(), me, rkClockProxied);\n    if (seat === null || rkClockStalled?.key === rkBoardKey(g)) return;\n    const room = roomCode, id = rkClockGame, retry = rkClockRetry;\n    if (retry.key !== rkBoardKey(g)) { retry.key = rkBoardKey(g); retry.rejects = 0; }   // 盤面有往前走 ⇒ 重新計算「連續」被拒\n    rkClockBusy = id;\n    const mark = _beginPushTrack();\n    try {\n      const step = timeoutStep(g, pool, seat);\n      if (!step) { rkClockStalled = { key: rkBoardKey(g), seat }; return; }\n      const next = sealRankedAuto(g, step, rkClockMin, gameClockNow());\n      if (!(await pushGameStateIf(room, next, (cur) => rankedAutoPushOk(cur, g, seat === me)))) {\n        // 房間已經往前走了 ⇒ 等輪詢帶回新盤面；連續 3 次都不符（本機盤面一直沒跟上）⇒ 重新訂閱並改用房間那一份\n        retry.rejects++;\n        retry.at = Date.now() + (retry.rejects >= 3 ? 15000 : 1500);\n        // 還有沒送達的操作、或別的推送在途 ⇒ 不做方向決策（同 v6.212／v6.247），交給原本的自癒\n        if (retry.rejects >= 3 && rkClockGame === id && !_unpushedState && _pushInFlightMarks.length <= 1) { _forceAdoptNext = true; try { unsubRoom?.(); unsubRoom = subscribeRoom(room, handleRoomUpdate, () => myPlayerIndex === null, casualWaitingSelfInput); } catch { /* 下一輪再試 */ } }\n        return;\n      }\n      retry.rejects = 0;\n      if (seat !== me) rkClockProxied = actionTurnKey(g);\n      if (rkClockGame === id) {\n        _unpushedState = null; _repushAttempts = 0;   // 收尾寫成 ⇒ 之前沒送達的那份已經作廢\n        if (game === g) {\n          try { detectSpectatorStateDiffSfx(g, next); } catch { /* 音效不影響遊戲 */ }\n          game = next;\n        }\n      }\n    } catch (e) {\n      retry.at = Date.now() + 5000;\n      console.warn('[ranked clock] 自動收尾沒有送達，稍後再試:', e);\n    } finally { _endPushTrack(mark); if (rkClockBusy === id) rkClockBusy = ''; }\n  }\n  $effect(() => {\n    if (!rkClockOn) return;\n    const iv = setInterval(() => { void rkClockTick(); }, 1000);\n    return () => clearInterval(iv);\n  });\n  // 時間到、回合被電腦結束時，本機還開著的出招／借招／進化／撤退視窗要關掉（不關的話，之後按確認會變成用對手的寶可夢出招）\n  let rkClockTurnSeen = '';\n  function rkClockCloseStale() {\n    const k = rkClockOn && game ? actionTurnKey(game) + ':' + autoStepCount(game) : '';\n    if (k === rkClockTurnSeen) return;\n    const had = rkClockTurnSeen; rkClockTurnSeen = k;\n    // 本機以為打完了、房間其實還在打 ⇒ 真正結束時要能再回報一次\n    if (k && rkReportedFor === roomCode) { rkReportedFor = ''; rkResultText = ''; }\n    if (!had || (!k && game?.phase !== 'game-over')) return;\n    preAttackDiscard = null; copyAttackPicker = null; attackListPicker = null; personateAttackPicker = null; brightChallengePicker = null; rocketCommandPicker = null;\n    floatingEvoMenu = null; floatingRetreatMenu = null; selectedEnergyIid = null;\n  }\n  $effect(() => { void rkClockOn; void game; untrack(rkClockCloseStale); });\n  // <<< v6745-ranked-clock\n\n  // >>> v6689-double-attack-pool-resume\n",
    "\n\n  // >>> v6689-double-attack-pool-resume\n"
   ],
   [
    "\n  <PlayerClockNotice clock={tPlayerClock} seat={mySeatIdx} now={tNow} />\n{/if}\n<!-- ⭐v6.745 積分賽個人計時：同一個小視窗 -->\n{#if rkClock && (mySeatIdx === 0 || mySeatIdx === 1)}\n  <PlayerClockNotice clock={rkClock} seat={mySeatIdx} now={timerNow} />\n{/if}\n",
    "\n  <PlayerClockNotice clock={tPlayerClock} seat={mySeatIdx} now={tNow} />\n{/if}\n"
   ],
   [
    "\n                  </div>\n                  {#if cmFormKind === 'ranked' && rkStatus?.clockMin}<p class=\"cm-notice\">⏱ 每人每場總時間 {rkStatus.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n                  <div class=\"form-btns\">\n",
    "\n                  </div>\n                  <div class=\"form-btns\">\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if status?.clockMin}<br />每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n",
  "pairs": [
   [
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if status?.clockMin}<br />每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n",
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n        <div class=\"log-body\">巴布土撥可先用德爾塔之禮再用音速伏特。祭典樂舞依寶可夢自己卡面上的招式判定，仍按原流程處理取獎及補位。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.688</span> <b>手機對戰新增寶可夢道具縮圖</b><br>手機直式牌桌會在戰鬥場與備戰區的寶可夢卡圖上標示附加道具。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n        <div class=\"log-body\">巴布土撥可先用德爾塔之禮再用音速伏特。祭典樂舞依寶可夢自己卡面上的招式判定，仍按原流程處理取獎及補位。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.688</span> <b>手機對戰新增寶可夢道具縮圖</b><br>手機直式牌桌會在戰鬥場與備戰區的寶可夢卡圖上標示附加道具。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.688</span> <b>手機對戰新增寶可夢道具縮圖</b><br>手機直式牌桌會在戰鬥場與備戰區的寶可夢卡圖上標示附加道具。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.690\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.690\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n<div class=\"log-body\" data-ver=\"v6.689\">巴布土撥可先用德爾塔之禮再用音速伏特。祭典樂舞依寶可夢自己卡面上的招式判定，仍按原流程處理取獎及補位。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n        <div class=\"log-body\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n        <div class=\"log-body\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.728\">\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n        <div class=\"log-body\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.689\">\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.745\n",
  "pairs": [
   [
    "6.745\n",
    "6.744\n"
   ]
  ]
 }
};

export function revertV6745IfPresent(path, source) {
  const edit = V6745_EDITS[path];
  let text = revertV6746IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6745 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
