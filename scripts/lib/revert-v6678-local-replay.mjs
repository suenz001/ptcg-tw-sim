// v6.678 的精確歷史還原（本機雙人復盤下載：+page.svelte），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 dbd4b42f（v6.677）。
// 鏈：v6.679 起由 revert-v6679 接在本檔前面；revert-v6677 的 revertV6677IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6679IfPresent } from './revert-v6679-pool-stale.mjs';   // v6.679 由新到舊

export const V6678_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && !lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if isTournament}\n",
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if lastSavedReplay && !isTReplay}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if isTournament}\n"
  ],
  [
   "          </button>\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('json')} title=\"匯出結構化 log 供外部工具分析\">\n            🧾 匯出 log（.json）\n          </button>\n          {#if replayForThisGame && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n",
   "          </button>\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('json')} title=\"匯出結構化 log 供外部工具分析\">\n            🧾 匯出 log（.json）\n          </button>\n          {#if lastSavedReplay && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n"
  ],
  [
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && !lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if mode === 'online' || roomCode}\n",
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if lastSavedReplay && !isTReplay}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if mode === 'online' || roomCode}\n"
  ],
  [
   "          </button>\n          {#if replayForThisGame && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n",
   "          </button>\n          {#if lastSavedReplay && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n"
  ],
  [
   "  async function downloadLastReplay() {\n    if (replayForThisGame) await downloadReplayFile(replayForThisGame);\n  }\n",
   "  async function downloadLastReplay() {\n    if (lastSavedReplay) await downloadReplayFile(lastSavedReplay);\n  }\n"
  ],
  [
   "        ai: aiPlayerIndex !== null, revealOpp: replayRevealsOpponent(), appVersion: VERSION, now: gameClockNow(),\n        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      if (data) { lastSavedReplay = data; lastReplayStored = _store; if (_store) void saveReplay(data); }\n    }\n",
   "        ai: aiPlayerIndex !== null, revealOpp: replayRevealsOpponent(), appVersion: VERSION, now: gameClockNow(),\n        decks: _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      if (data) { lastSavedReplay = data; void saveReplay(data); }\n    }\n"
  ],
  [
   "      const half = (g.turn ?? 0) + '|' + (g.activePlayerIndex ?? '');\n      if (_store && half !== _replayLastHalf) {\n        _replayLastHalf = half;\n",
   "      const half = (g.turn ?? 0) + '|' + (g.activePlayerIndex ?? '');\n      if (half !== _replayLastHalf) {\n        _replayLastHalf = half;\n"
  ],
  [
   "      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n      if (_store) loadInProgress(g.id).then((prev) => {\n        if (!prev || !prev.length || _replayRec !== rec) return;\n",
   "      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n      loadInProgress(g.id).then((prev) => {\n        if (!prev || !prev.length || _replayRec !== rec) return;\n"
  ],
  [
   "      _replayDecks = { gameId: g.id, my: replayMyDeckName(), opp: null, tries: 0, busy: false };   // ⭐v6.600\n      if (_store) replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) { lastSavedReplay = null; lastReplayStored = false; }\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n",
   "      _replayDecks = { gameId: g.id, my: replayMyDeckName(), opp: null, tries: 0, busy: false };   // ⭐v6.600\n      replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) lastSavedReplay = null;\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n"
  ],
  [
   "    if (!g?.id) return;\n    const _store = mode === 'online';   // ⭐v6.678 只有線上對戰存進裝置（本機雙人只給下載）\n    if (!_replayRec || _replayRec.gameId !== g.id) {\n",
   "    if (!g?.id) return;\n    if (!_replayRec || _replayRec.gameId !== g.id) {\n"
  ],
  [
   "    const g = game;\n    if (!g || !(replayRecordable || replayLocalDownloadOnly)) return;\n    untrack(() => onReplayGameState(g));\n",
   "    const g = game;\n    if (!g || !replayRecordable) return;\n    untrack(() => onReplayGameState(g));\n"
  ],
  [
   "    && mode === 'online' && !isSpectator && (myPlayerIndex === 0 || myPlayerIndex === 1));\n  // ⭐v6.678 玩家建議：本機雙人對戰結束時也可以下載復盤檔留存。\n  //   只記在記憶體、結束時給下載鈕；**不存進這台裝置的復盤紀錄**（不佔「最近 10 場」、也不存進行中的進度）。\n  //   vs AI 不記（v6.563 站長裁定維持）。\n  const replayLocalDownloadOnly = $derived(!!game && !isTournament && !isTReplay && !isTournSpectator && !isAdminMode\n    && mode === 'local' && aiPlayerIndex === null);\n  let lastReplayStored = $state(false);   // ⭐v6.678 lastSavedReplay 是否已存進裝置的復盤紀錄（本機雙人只給下載 ⇒ false）\n  // ⭐v6.678（審查 P2-1）終局視窗只認「這一局」的復盤檔：換到不記錄的模式（vs AI、錦標賽）時，上一局的檔不會留在下一局的結算視窗\n  const replayForThisGame = $derived(lastSavedReplay && game && lastSavedReplay.meta?.gameId === game.id ? lastSavedReplay : null);\n  $effect(() => {\n",
   "    && mode === 'online' && !isSpectator && (myPlayerIndex === 0 || myPlayerIndex === 1));\n  $effect(() => {\n"
  ]
 ],
 "src/lib/game/replay-label.ts": [
  [
   "\n/** 本機的對戰（本機雙人、vs AI）——不存進裝置、不列在清單、存新紀錄時清掉舊的（⭐v6.678 起本機雙人結束時可以下載檔案，但仍不存裝置）。 */\nexport function isLocalReplayKind(kind: unknown): boolean {\n",
   "\n/** 本機的對戰（本機雙人、vs AI）——站長：完全不需要任何復盤紀錄（不記、不列、存新紀錄時清掉舊的）。 */\nexport function isLocalReplayKind(kind: unknown): boolean {\n"
  ],
  [
   " *   ・錦標賽的對手牌組查不到 ⇒ 顯示「未知」可以接受。\n *   ・本機的對戰（本機雙人、vs AI）不存進裝置的復盤紀錄（v6.563 起只存線上連線對戰；⭐v6.678 本機雙人結束時只給下載）。\n *\n",
   " *   ・錦標賽的對手牌組查不到 ⇒ 顯示「未知」可以接受。\n *   ・本機的對戰（本機雙人、vs AI）完全不記錄復盤（v6.563 起就只記線上連線對戰）。\n *\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6678_MARKERS = {"src/routes/game/+page.svelte": [9, 11], "src/lib/game/replay-label.ts": [0, 1]};

export function revertV6678IfPresent(path, source) {
  let text = revertV6679IfPresent(path, normEol(String(source)));   // ⭐v6.679 由新到舊：先退回 v6.679
  const pairs = V6678_PAIRS[path];
  if (!pairs || V6678_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6678 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
