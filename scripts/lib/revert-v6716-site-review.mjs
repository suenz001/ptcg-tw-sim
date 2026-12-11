// v6.716 歷史守衛的精確還原，逐區塊回到 v6.715（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6717IfPresent } from './revert-v6717-site-dialogs.mjs';

export const V6716_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.716';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.715';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/game/coinAnimation.ts": [
  [
   "}\n\n// >>> v6716-coin-log-hold\n// ⭐v6.716 擲硬幣的結果不先出現在對戰紀錄（站長回報：引擎在動畫前就擲完，「— 正面」那一行比動畫先出現）。\n//   哪一行要先藏起來，用「時間戳＋訊息＋同時間同訊息的第幾行」認（同一動作裡連擲多次時，時間戳與訊息可能完全相同）；\n//   不用索引：伺服器的 log 會截尾，索引會位移。\n\n/** 某一枚擲幣對應的那一行對戰紀錄。 */\nexport type CoinLogHoldKey = { ts: number; msg: string; nth: number };\ntype LogLike = { timestamp?: number; message?: string };\n\n/** 由 log 陣列中的那一行（同一個物件）算出它的 hold key；找不到 ⇒ null（不延後任何東西）。 */\nexport function coinLogHoldKeyFor(log: readonly LogLike[], entry: LogLike): CoinLogHoldKey | null {\n  const idx = log.indexOf(entry);\n  if (idx < 0) return null;\n  const ts = entry.timestamp ?? 0, msg = entry.message ?? '';\n  let nth = 0;\n  for (let i = 0; i < idx; i++) if ((log[i].timestamp ?? 0) === ts && (log[i].message ?? '') === msg) nth++;\n  return { ts, msg, nth };\n}\n\n/** 對戰紀錄要從第幾行開始先藏起來（那一行與之後全部）；沒有要藏的 ⇒ -1。 */\nexport function coinLogHoldIndex(log: readonly LogLike[], hold: CoinLogHoldKey | null): number {\n  if (!hold) return -1;\n  let n = 0;\n  for (let i = 0; i < log.length; i++) {\n    if ((log[i].timestamp ?? 0) === hold.ts && (log[i].message ?? '') === hold.msg) { if (n === hold.nth) return i; n++; }\n  }\n  return -1;   // 那一行已經不在（例如 log 被截尾）⇒ 不藏，寧可提早顯示也不可以卡住\n}\n// <<< v6716-coin-log-hold\n",
   "}\n"
  ]
 ],
 "src/lib/game/engine.ts": [
  [
   "    let next: GameState = { ...state, mulliganRevealConfirmed: newConfirmed };\n    // >>> v6716-mulligan-log-zh：對戰紀錄不夾英文（站外審查 2026-12-11）：mulligan ⇒ 重抽（只改字，行為不變）\n    next = addLog(next, `${state.players[senderIdx].name} 已確認對方重抽時公開的手牌`, senderIdx);\n    // <<< v6716-mulligan-log-zh\n    next = tryAdvanceToPlaying(next);\n",
   "    let next: GameState = { ...state, mulliganRevealConfirmed: newConfirmed };\n    next = addLog(next, `${state.players[senderIdx].name} 已確認對方的 mulligan 揭示`, senderIdx);\n    next = tryAdvanceToPlaying(next);\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.716';\n",
   " */\nexport const VERSION = '6.715';\n"
  ]
 ],
 "src/routes/+layout.svelte": [
  [
   "  import { VERSION } from '$lib/version';\n  import { routeTitleFor } from '$lib/route-titles';   // ⭐v6.716 沒有自己設標題的頁面，換頁時統一設定分頁標題\n  import { showTopBar, isThemedRoute, isLobbyRoute, applyTheme, setTheme, followSystemTheme, trackWideAttr, type UiTheme } from '$lib/site-theme';\n",
   "  import { VERSION } from '$lib/version';\n  import { showTopBar, isThemedRoute, isLobbyRoute, applyTheme, setTheme, followSystemTheme, trackWideAttr, type UiTheme } from '$lib/site-theme';\n"
  ],
  [
   "  afterNavigate((nav) => { try { curPath = (nav.to && nav.to.url && nav.to.url.pathname) || location.pathname; } catch { /* 維持原值 */ } });\n  afterNavigate((nav) => { try { const t = routeTitleFor((nav.to && nav.to.url && nav.to.url.pathname) || location.pathname, base); if (t) document.title = t; } catch { /* 標題設不了不影響頁面 */ } });\n\n",
   "  afterNavigate((nav) => { try { curPath = (nav.to && nav.to.url && nav.to.url.pathname) || location.pathname; } catch { /* 維持原值 */ } });\n\n"
  ]
 ],
 "src/routes/card/[id]/+page.svelte": [
  [
   "  <div class=\"body\">\n    <img use:retryImg={card.imageUrl} class=\"img\" src={card.imageUrl} alt={card.name} fetchpriority=\"high\" width=\"367\" height=\"512\" />\n    <div class=\"side\">\n",
   "  <div class=\"body\">\n    <img use:retryImg={card.imageUrl} class=\"img\" src={card.imageUrl} alt={card.name} loading=\"lazy\" width=\"367\" height=\"512\" />\n    <div class=\"side\">\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  import { buildActNeed } from '$lib/notify-core';\n  import { parseCoinFlipAnimationEvents, coinLogHoldKeyFor, coinLogHoldIndex, type CoinLogHoldKey } from '$lib/game/coinAnimation';\n  import {\n",
   "  import { buildActNeed } from '$lib/notify-core';\n  import { parseCoinFlipAnimationEvents } from '$lib/game/coinAnimation';\n  import {\n"
  ],
  [
   "  // queue 排隊播放（每個 1.4s），玩家能完整看到每次擲幣結果。\n  // ⭐v6.716 hold：這一次擲幣對應的那一行對戰紀錄（動畫播完才顯示，見下方 battleLogView）\n  let coinFlip = $state<null | { result: 'heads' | 'tails'; label: string; id: number; hold: CoinLogHoldKey | null }>(null);\n  let coinFlipQueue = $state<Array<{ result: 'heads' | 'tails'; label: string; id: number; hold: CoinLogHoldKey | null }>>([]);\n  let coinTimer: ReturnType<typeof setTimeout> | null = null;\n",
   "  // queue 排隊播放（每個 1.4s），玩家能完整看到每次擲幣結果。\n  let coinFlip = $state<null | { result: 'heads' | 'tails'; label: string; id: number }>(null);\n  let coinFlipQueue = $state<Array<{ result: 'heads' | 'tails'; label: string; id: number }>>([]);\n  let coinTimer: ReturnType<typeof setTimeout> | null = null;\n"
  ],
  [
   "\n  function enqueueCoinFlip(result: 'heads' | 'tails', label: string, hold: CoinLogHoldKey | null = null) {\n    coinFlipQueue = [...coinFlipQueue, { result, label, id: coinFlipIdCounter++, hold }];\n    if (!coinFlip) processCoinQueue();\n",
   "\n  function enqueueCoinFlip(result: 'heads' | 'tails', label: string) {\n    coinFlipQueue = [...coinFlipQueue, { result, label, id: coinFlipIdCounter++ }];\n    if (!coinFlip) processCoinQueue();\n"
  ],
  [
   "      for (const event of parseCoinFlipAnimationEvents(msg)) {\n        enqueueCoinFlip(event.result, event.label, coinLogHoldKeyFor(logs, entry));\n      }\n    }\n  });\n\n  // ⭐v6.716「一張都不選」那顆鈕的文字：按鈕與選擇視窗上方的提示共用這一份（審查 P3）\n  function selectionSkipLabel(effectKey: string | undefined): string {\n    return effectKey === 'attach-tool' ? '取消（道具退回手牌）' : effectKey === 'sakura-crescendo-attach' ? '不附能量（直接造成傷害）' : '不選（跳過）';\n  }\n\n  // >>> v6716-coin-log-hold\n  // ⭐v6.716 站長回報（一直以來的問題）：引擎在動畫之前就擲完了 ⇒ 結果「— 正面／反面」的那一行會比硬幣動畫先出現在對戰紀錄。\n  //   作法：還在排隊或播放中的擲幣，它那一行（以及之後的所有行，例如傷害、昏厥）在對戰紀錄裡先不顯示；\n  //   那一枚硬幣動畫播完（換下一枚或結束）那一刻才出現。只影響「畫面上的對戰紀錄」，\n  //   盤面、引擎、伺服器、匯出的 log 一律不變；觀戰與第一次載入（不播動畫）也不會延後。\n  //   判準唯一一份：$lib/game/coinAnimation 的 coinLogHoldIndex（桌機紀錄欄與手機直式紀錄共用）。\n  const coinLogHold = $derived(coinFlip?.hold ?? coinFlipQueue[0]?.hold ?? null);\n  const battleLogView = $derived(coinLogHoldIndex(game?.log ?? [], coinLogHold) >= 0\n    ? (game?.log ?? []).slice(0, coinLogHoldIndex(game?.log ?? [], coinLogHold))\n    : (game?.log ?? []));\n  // <<< v6716-coin-log-hold\n\n",
   "      for (const event of parseCoinFlipAnimationEvents(msg)) {\n        enqueueCoinFlip(event.result, event.label);\n      }\n    }\n  });\n\n"
  ],
  [
   "        <div class=\"mode-title\">本機雙人對戰</div>\n        <div class=\"mode-desc\">同一台裝置輪流操作，或和 AI 練習</div>\n      </button>\n",
   "        <div class=\"mode-title\">本機雙人對戰</div>\n        <div class=\"mode-desc\">同一台裝置輪流操作</div>\n      </button>\n"
  ],
  [
   "      {game}\n      logView={battleLogView}\n      {pool}\n",
   "      {game}\n      {pool}\n"
  ],
  [
   "        <!-- ⭐v6.649 回放：📜 整局紀錄打開時改列整份紀錄（之後的行變淡）；其他時候照舊只列到這一步 -->\n        {#each [...((isTReplay && replayLogFull && tReplay?.finalLog ? tReplay.finalLog : battleLogView)??[]).entries()].reverse() as [origIdx, entry], i (origIdx)}\n          <!-- v2.130：privateMessage 只給 entry.playerIndex 本人看（對手 / 系統 fallback 到 message） -->\n",
   "        <!-- ⭐v6.649 回放：📜 整局紀錄打開時改列整份紀錄（之後的行變淡）；其他時候照舊只列到這一步 -->\n        {#each [...((isTReplay && replayLogFull && tReplay?.finalLog ? tReplay.finalLog : game.log)??[]).entries()].reverse() as [origIdx, entry], i (origIdx)}\n          <!-- v2.130：privateMessage 只給 entry.playerIndex 本人看（對手 / 系統 fallback 到 message） -->\n"
  ],
  [
   "              {#if isPokePicker}· 點放大鏡 🔍 查看詳情{/if}\n              <!-- ⭐v6.716 選 0 張要按另一顆鈕（確定鈕至少 1 張，v5.424 防誤按）⇒ 還沒選時講清楚；判準與下方按鈕同一支 selectionAllowsSkip -->\n              {#if selectionPicked.size === 0 && pendingSelection.minCount === 0 && pendingSelection.type !== 'reorder-deck-top' && selectionAllowsSkip({ type: pendingSelection.type, actorIdx: pendingSelection.actorIdx, sourcePlayerIdx: pendingSelection.sourcePlayerIdx, effectKey: pendingSelection.effectKey, minCount: pendingSelection.minCount, allowSkipZero: pendingSelection.params?.allowSkipZero === true })}<span class=\"sel-skip-hint\">· 一張都不選請按「{selectionSkipLabel(pendingSelection.effectKey)}」</span>{/if}\n            </p>\n",
   "              {#if isPokePicker}· 點放大鏡 🔍 查看詳情{/if}\n            </p>\n"
  ],
  [
   "            {#if selectionAllowsSkip({ type: pendingSelection.type, actorIdx: pendingSelection.actorIdx, sourcePlayerIdx: pendingSelection.sourcePlayerIdx, effectKey: pendingSelection.effectKey, minCount: pendingSelection.minCount, allowSkipZero: pendingSelection.params?.allowSkipZero === true })}\n              <button class=\"btn-act secondary\" disabled={actionBusy} onclick={abandonSelection}>{selectionSkipLabel(pendingSelection.effectKey)}</button>\n            {:else if selectionAllowsCancel({ effectKey: pendingSelection.effectKey, allowCancel: pendingSelection.params?.allowCancel === true })}\n",
   "            {#if selectionAllowsSkip({ type: pendingSelection.type, actorIdx: pendingSelection.actorIdx, sourcePlayerIdx: pendingSelection.sourcePlayerIdx, effectKey: pendingSelection.effectKey, minCount: pendingSelection.minCount, allowSkipZero: pendingSelection.params?.allowSkipZero === true })}\n              <button class=\"btn-act secondary\" disabled={actionBusy} onclick={abandonSelection}>{pendingSelection.effectKey === 'attach-tool' ? '取消（道具退回手牌）' : pendingSelection.effectKey === 'sakura-crescendo-attach' ? '不附能量（直接造成傷害）' : '不選（跳過）'}</button>\n            {:else if selectionAllowsCancel({ effectKey: pendingSelection.effectKey, allowCancel: pendingSelection.params?.allowCancel === true })}\n"
  ],
  [
   "        <div class=\"gameover-icon\">🤝</div>\n        <h1 class=\"gameover-title\" style=\"color:#e8d9a0;\">平手</h1>\n        <p class=\"winner-text\">本局平手！</p>\n",
   "        <div class=\"gameover-icon\">🤝</div>\n        <h1 class=\"gameover-title\" style=\"color:#e8d9a0;\">Draw</h1>\n        <p class=\"winner-text\">本局平手！</p>\n"
  ],
  [
   "        <h1 class=\"gameover-title {isWin ? 'win' : 'lose'}\">\n          {isWin ? '勝利！' : '落敗'}\n        </h1>\n",
   "        <h1 class=\"gameover-title {isWin ? 'win' : 'lose'}\">\n          {isWin ? 'Victory!' : 'Defeat'}\n        </h1>\n"
  ]
 ],
 "src/routes/game/MobilePortraitBattle.svelte": [
  [
   "    game: GameState;\n    /** ⭐v6.716 畫面上要顯示的對戰紀錄（擲硬幣動畫播完前先不含結果那一行）；沒傳 ⇒ 整份 game.log */\n    logView?: GameState['log'];\n    pool: Map<string, Card>;\n",
   "    game: GameState;\n    pool: Map<string, Card>;\n"
  ],
  [
   "  let {\n    game, logView, pool, myIdx, oppIdx,\n    stadiumCard, pendingSelection,\n",
   "  let {\n    game, pool, myIdx, oppIdx,\n    stadiumCard, pendingSelection,\n"
  ],
  [
   "  <section class=\"mp-log\" use:followBattleLog>\n    <!-- ⭐v6.716 logView：擲硬幣動畫播完前先不顯示結果那一行（父層 battleLogView；沒傳就是整份 game.log） -->\n    {#each (logView ?? game.log ?? []) as entry, i (i + (entry.message ?? ''))}\n      {@const _isPrivate = !!(entry.privateMessage && entry.playerIndex === myIdx)}\n",
   "  <section class=\"mp-log\" use:followBattleLog>\n    {#each (game.log ?? []) as entry, i (i + (entry.message ?? ''))}\n      {@const _isPrivate = !!(entry.privateMessage && entry.playerIndex === myIdx)}\n"
  ],
  [
   "      {@const _ts = formatLogTimeShort(entry, game?.gameStartTime)}\n      <div class=\"mp-log-line {_lineCls}\" class:latest={i === ((logView ?? game.log ?? []).length - 1)} class:sys={entry.playerIndex === null} class:private={_isPrivate}>\n        {#if _ts}<span class=\"log-time\">{_ts}</span>{/if}\n",
   "      {@const _ts = formatLogTimeShort(entry, game?.gameStartTime)}\n      <div class=\"mp-log-line {_lineCls}\" class:latest={i === ((game.log ?? []).length - 1)} class:sys={entry.playerIndex === null} class:private={_isPrivate}>\n        {#if _ts}<span class=\"log-time\">{_ts}</span>{/if}\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.716\n",
   "6.715\n"
  ]
 ]
};

export function revertV6716IfPresent(path, source) {
  let text = revertV6717IfPresent(path, normEol(String(source)));   // ⭐v6.717 由新到舊：先還原 v6.717
  const pairs = V6716_PAIRS[path];
  // 用 every：只有整份都是本版的文字才還原（避免舊鏈重呼叫時誤判）
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6716 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
