import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6706IfPresent } from './revert-v6706-board-touch-preview.mjs';

export const V6705_PAIRS = {
  "oracle-admin/admin.html": [
    [
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.705';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
      "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.704';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
    ]
  ],
  "src/routes/game/+page.svelte": [
    [
      "  } from '$lib/audio/settings';\n  // v2.284 Phase 1：手機直式 layout 元件 — 用條件 render 切換\n  import MobilePortraitBattle from './MobilePortraitBattle.svelte';\n  import EndTurnConfirmation from './EndTurnConfirmation.svelte';\n  import { hasTakenTurnAction } from '$lib/game/turn-activity';\n  // ⭐v6.233 預估傷害（只在休閒對戰）——計算全部收斂在 damage-estimate.ts，\n  //   手機直式（MobilePortraitBattle）與桌機（本檔）兩套 UI 各自渲染，**但只有這一份計算**。\n  import { estimateAllAttacks, estimateShortText, hasEstimateToShow, warnEstimateOnce, type DamageEstimate } from '$lib/game/damage-estimate';\n",
      "  } from '$lib/audio/settings';\n  // v2.284 Phase 1：手機直式 layout 元件 — 用條件 render 切換\n  import MobilePortraitBattle from './MobilePortraitBattle.svelte';\n  // ⭐v6.233 預估傷害（只在休閒對戰）——計算全部收斂在 damage-estimate.ts，\n  //   手機直式（MobilePortraitBattle）與桌機（本檔）兩套 UI 各自渲染，**但只有這一份計算**。\n  import { estimateAllAttacks, estimateShortText, hasEstimateToShow, warnEstimateOnce, type DamageEstimate } from '$lib/game/damage-estimate';\n"
    ],
    [
      "    game = null; tVersion = -1; tStep = 'lobby'; myPlayerIndex = null; mySeatIdx = -1; tActiveRoom = T_ROOM; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0;\n  }\n\n  // >>> v6705-empty-turn-confirmation\n  let emptyTurnConfirmation = $state<string | null>(null);\n\n  function onlineManualEndTurn() {\n    if (mode !== 'online' || !canAct || !game || game.phase !== 'playing'\n      || myPlayerIndex !== game.activePlayerIndex) return null;\n    return game;\n  }\n\n  function emptyOnlineTurnKey(current: GameState | null = onlineManualEndTurn()): string | null {\n    if (!current || current.turnPhase === 'end' || attackGateLocked || hasPendingActions(current)\n      || current.endTurnActiveIidAtEnd != null || current.endTurnSnapshotDone || current.endTurnEffectsDone\n      || hasTakenTurnAction(current)) return null;\n    return JSON.stringify([isTournament ? tActiveRoom : roomCode, current.id, current.turn,\n      current.activePlayerIndex, current.currentTurnStartTime]);\n  }\n\n  function requestEndTurn() {\n    if (mode !== 'online') return dispatch(GameActions.endTurn());\n    const current = onlineManualEndTurn();\n    if (!current || emptyTurnConfirmation !== null) return;\n    const key = emptyOnlineTurnKey(current);\n    if (key !== null) { emptyTurnConfirmation = key; return; }\n    return dispatch(GameActions.endTurn());\n  }\n\n  const showEmptyTurnConfirmation = $derived(emptyTurnConfirmation !== null\n    && emptyTurnConfirmation === emptyOnlineTurnKey());\n  $effect(() => {\n    if (emptyTurnConfirmation !== null && !showEmptyTurnConfirmation) emptyTurnConfirmation = null;\n  });\n\n  function confirmEmptyTurn() {\n    const key = emptyTurnConfirmation;\n    if (key === null || actionSending || isSyncing) return;\n    emptyTurnConfirmation = null;\n    if (key === emptyOnlineTurnKey()) void dispatch(GameActions.endTurn());\n  }\n  // <<< v6705-empty-turn-confirmation\n\n  async function dispatch(\n    action: ReturnType<typeof GameActions[keyof typeof GameActions]>,\n    opts: { fromAI?: boolean } = {}\n",
      "    game = null; tVersion = -1; tStep = 'lobby'; myPlayerIndex = null; mySeatIdx = -1; tActiveRoom = T_ROOM; isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0;\n  }\n\n  async function dispatch(\n    action: ReturnType<typeof GameActions[keyof typeof GameActions]>,\n    opts: { fromAI?: boolean } = {}\n"
    ],
    [
      "  </div>\n  </div>\n  <!-- <<< v6576-notice-stack-end -->\n  {#if showEmptyTurnConfirmation}\n    <EndTurnConfirmation busy={actionSending || isSyncing}\n      onCancel={() => { emptyTurnConfirmation = null; }} onConfirm={confirmEmptyTurn} />\n  {/if}\n\n  {#if isPortraitMobile && game}\n    <MobilePortraitBattle\n      {game}\n",
      "  </div>\n  </div>\n  <!-- <<< v6576-notice-stack-end -->\n  {#if isPortraitMobile && game}\n    <MobilePortraitBattle\n      {game}\n"
    ],
    [
      "      actionSending={actionSending}\n      actionQueued={tActQueue.length}\n      onAction={dispatch}\n      onEndTurn={requestEndTurn}\n      onInitiateAttack={initiateAttack}\n      attackEstimates={damageEstimates}\n      onOpenZoom={openZoom}\n",
      "      actionSending={actionSending}\n      actionQueued={tActQueue.length}\n      onAction={dispatch}\n      onInitiateAttack={initiateAttack}\n      attackEstimates={damageEstimates}\n      onOpenZoom={openZoom}\n"
    ],
    [
      "                 PTCG 「跳過攻擊」= 自己選擇放棄本回合攻擊直接結束，應永遠可按。 -->\n            <button class=\"btn-act secondary\"\n              disabled={actionBusy || (!!pendingSelection && pendingSelection.actorIdx === myIdx)}\n              onclick={requestEndTurn}>跳過攻擊 →</button>\n          {/if}\n          {#if canUseStadium && isMyTurn()}\n            <button class=\"btn-act stadium-btn\" disabled={actionBusy} onclick={()=>dispatch(GameActions.useStadium())}>\n",
      "                 PTCG 「跳過攻擊」= 自己選擇放棄本回合攻擊直接結束，應永遠可按。 -->\n            <button class=\"btn-act secondary\"\n              disabled={actionBusy || (!!pendingSelection && pendingSelection.actorIdx === myIdx)}\n              onclick={()=>dispatch(GameActions.endTurn())}>跳過攻擊 →</button>\n          {/if}\n          {#if canUseStadium && isMyTurn()}\n            <button class=\"btn-act stadium-btn\" disabled={actionBusy} onclick={()=>dispatch(GameActions.useStadium())}>\n"
    ],
    [
      "            </button>\n          {/if}\n          {#if canEndTurn}\n            <button class=\"btn-act primary\" disabled={actionBusy} onclick={requestEndTurn}>⏭ 結束回合</button>\n          {/if}\n          <!-- v4.74 練習模式 — AI 對戰悔棋（直接回到上一手）-->\n          {#if undoBtnVisible && mode !== 'online'}\n",
      "            </button>\n          {/if}\n          {#if canEndTurn}\n            <button class=\"btn-act primary\" disabled={actionBusy} onclick={()=>dispatch(GameActions.endTurn())}>⏭ 結束回合</button>\n          {/if}\n          <!-- v4.74 練習模式 — AI 對戰悔棋（直接回到上一手）-->\n          {#if undoBtnVisible && mode !== 'online'}\n"
    ]
  ],
  "src/routes/game/MobilePortraitBattle.svelte": [
    [
      "    attackEstimates?: DamageEstimate[] | null;\n    // Callbacks\n    onAction: (action: ReturnType<(typeof GameActions)[keyof typeof GameActions]>) => void | Promise<void>;\n    onEndTurn: () => void | Promise<void>;\n    onInitiateAttack: (attackIndex: number) => void;\n    onOpenZoom: (cardId: string, inst: CardInstance | null) => void;\n    onOpenEnergy: (iid: string) => void;\n",
      "    attackEstimates?: DamageEstimate[] | null;\n    // Callbacks\n    onAction: (action: ReturnType<(typeof GameActions)[keyof typeof GameActions]>) => void | Promise<void>;\n    onInitiateAttack: (attackIndex: number) => void;\n    onOpenZoom: (cardId: string, inst: CardInstance | null) => void;\n    onOpenEnergy: (iid: string) => void;\n"
    ],
    [
      "    actionSending = false,  // v6.172\n    actionQueued = 0,       // v6.172\n    attackEstimates = null, // v6.233\n    onAction, onEndTurn, onInitiateAttack, onOpenZoom, onOpenSettings, onLeave,\n    onOpenEnergy,\n    onOpenReplayDeck,\n    onOpenPrizes,   // v6.190（回放限定）\n",
      "    actionSending = false,  // v6.172\n    actionQueued = 0,       // v6.172\n    attackEstimates = null, // v6.233\n    onAction, onInitiateAttack, onOpenZoom, onOpenSettings, onLeave,\n    onOpenEnergy,\n    onOpenReplayDeck,\n    onOpenPrizes,   // v6.190（回放限定）\n"
    ],
    [
      "      {:else if needSendActiveOpp}\n        <button class=\"mp-end-btn\" disabled title=\"等待對手送出新戰鬥寶可夢\">⏭ 結束回合</button>\n      {:else}\n        <button class=\"mp-end-btn\" disabled={actionBusy} onclick={onEndTurn}>⏭ 結束回合</button>\n      {/if}\n    {/if}\n    <button class=\"mp-icon-btn\" onclick={onOpenSettings} title=\"設定\">⚙</button>\n",
      "      {:else if needSendActiveOpp}\n        <button class=\"mp-end-btn\" disabled title=\"等待對手送出新戰鬥寶可夢\">⏭ 結束回合</button>\n      {:else}\n        <button class=\"mp-end-btn\" disabled={actionBusy} onclick={() => onAction(GameActions.endTurn())}>⏭ 結束回合</button>\n      {/if}\n    {/if}\n    <button class=\"mp-icon-btn\" onclick={onOpenSettings} title=\"設定\">⚙</button>\n"
    ]
  ],
  "src/lib/version.ts": [
    [
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.705';\n",
      " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.704';\n"
    ]
  ],
  "static/site-version.txt": [
    [
      "6.705\n",
      "6.704\n"
    ]
  ]
};

export function revertV6705IfPresent(path, source) {
  let text = revertV6706IfPresent(path, normEol(String(source)));
  const pairs = V6705_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6705 逆轉 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
