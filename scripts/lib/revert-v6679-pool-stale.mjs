// v6.679 的精確歷史還原（卡片資料過舊提示：+page.svelte），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 30b303be（v6.678）。
// 鏈：v6.680 起由 revert-v6680 接在本檔前面；revert-v6678 的 revertV6678IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6680IfPresent } from './revert-v6680-pool-diag.mjs';   // v6.680 由新到舊

export const V6679_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-err { color: #650000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .pool-stale-banner { background: #f7f3f1; color: #3b1e00; border: 1px solid #ff8f35; }\n    :global(html[data-theme='light']:not([data-battle-view])) .pool-stale-x { color: #3b1e00; }\n    :global(html[data-theme='light']:not([data-battle-view])) .pool-stale-pill { background: #f7f3f1; color: #3b1e00; border: 1px solid #ff8f35; }\n    :global(html[data-theme='light']:not([data-battle-view])) .create-room-inline { background: #f2f5f2; border: 1px solid #73b773; }\n",
   "    :global(html[data-theme='light']:not([data-battle-view])) .cm-found .cm-err { color: #650000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .create-room-inline { background: #f2f5f2; border: 1px solid #73b773; }\n"
  ],
  [
   "  /* v6.676 對戰畫面錯誤保護（svelte:boundary 的 failed 畫面） */\n  /* v6.679 卡片資料比對手舊的提示（固定在畫面上方，手機也看得到） */\n  .pool-stale-banner{ position:fixed; top:calc(var(--safe-top, 0px) + 8px); left:50%; transform:translateX(-50%); z-index:95;   /* 在選擇視窗（100）之下 */ box-sizing:border-box; width:min(560px, calc(100vw - 24px)); display:flex; gap:.6rem; align-items:center; padding:.6rem .8rem; border-radius:10px; background:#3a1f12; color:#ffe2c4; border:1px solid #ff9a4a; box-shadow:0 4px 16px rgba(0,0,0,.5); font-size:.9rem; line-height:1.35; }\n  .pool-stale-banner .btn-primary{ flex:none; white-space:nowrap; }\n  .pool-stale-x{ flex:none; background:none; border:none; color:#ffe2c4; font-size:1.1rem; padding:.2rem .4rem; cursor:pointer; }\n  .pool-stale-pill{ position:fixed; top:calc(var(--safe-top, 0px) + 8px); left:50%; transform:translateX(-50%); white-space:nowrap; z-index:95;   /* 置中：手機頁首左右兩端是 ← 與 ⚙ */ padding:.3rem .7rem; border-radius:999px; background:#3a1f12; color:#ffe2c4; border:1px solid #ff9a4a; font-size:.8rem; cursor:pointer; }\n  .battle-crash{ max-width:520px; margin:12vh auto 0; padding:1.2rem 1.4rem; border-radius:12px; background:#1a2233; color:#e8ecf2; border:1px solid #c0392b; text-align:center; }\n",
   "  /* v6.676 對戰畫面錯誤保護（svelte:boundary 的 failed 畫面） */\n  .battle-crash{ max-width:520px; margin:12vh auto 0; padding:1.2rem 1.4rem; border-radius:12px; background:#1a2233; color:#e8ecf2; border:1px solid #c0392b; text-align:center; }\n"
  ],
  [
   "{:else}\n<!-- ⭐v6.679 這場對戰有這個網頁還不認得的卡（卡片資料比較舊）⇒ 請玩家更新網站；可收合成小鈕；對戰結束後不顯示 -->\n{#if game && !isTReplay && game.phase !== 'game-over' && poolUnknownCardIds.length > 0}\n  {#if poolStaleCollapsed}\n    <button class=\"pool-stale-pill\" onclick={() => { poolStaleCollapsed = false; }}>⚠️ 卡片資料過舊</button>\n  {:else}\n    <div class=\"pool-stale-banner\" role=\"alert\">\n      <span>⚠️ 這場有網頁還不認得的卡（可能是新卡包），會顯示空白、也可能無法出招。{#if isTournament}更新後會自動回到對局。{:else if mode === 'online'}更新後在線上大廳按「回到房間」。{/if}</span>\n      <button class=\"btn-primary\" disabled={poolStaleUpdating} onclick={poolStaleUpdateNow}>{poolStaleUpdating ? '更新中…' : '🔄 更新網站'}</button>\n      <button class=\"pool-stale-x\" aria-label=\"收合\" onclick={() => { poolStaleCollapsed = true; }}>✕</button>\n    </div>\n  {/if}\n{/if}\n<!-- >>> v6676-battle-boundary：對戰畫面任何一處在算畫面或跑效果時出錯 ⇒ 改顯示錯誤訊息與「重新整理／離開對戰」，\n",
   "{:else}\n<!-- >>> v6676-battle-boundary：對戰畫面任何一處在算畫面或跑效果時出錯 ⇒ 改顯示錯誤訊息與「重新整理／離開對戰」，\n"
  ],
  [
   "    if (ids.length === 0) return;\n    if (ids.every(_cardInPool)) { if (poolUnknownCardIds.length) poolUnknownCardIds = []; return; } // 已全載 → 免動作（⭐v6.677 與 ensurePoolForDeckEntries 同一份判準）\n    const failedSets = await ensurePoolForDeckEntries([ids.map((id) => ({ cardId: id }))], true);\n    // ⭐v6.679 全部卡包都載完（沒有下載失敗、也不在退避中）還是找不到的卡 ⇒ 這個網頁的卡片資料比對手舊\n    //   （例如對手用了新卡包、自己還開著舊版網頁）。重抓也救不回來 ⇒ 請玩家更新網站（站長 2026-12-01 玩家回報：對手的卡 HP 0/0、不能攻擊）\n    const still = [...new Set(ids.filter((id) => !_cardInPool(id)))];\n    poolUnknownCardIds = still.length > 0 && Array.isArray(failedSets) && failedSets.length === 0 && cardDataRetryAfterMs() === 0 ? still : [];\n  }\n  // ⭐v6.679 這個網頁的卡片資料裡找不到的卡（不是下載失敗）⇒ 顯示「請更新網站」橫幅\n  let poolUnknownCardIds = $state<string[]>([]);\n  let poolStaleUpdating = $state(false);\n  let poolStaleCollapsed = $state(false);   // 玩家按 ✕ 收合成一顆小鈕（不想現在更新時不要一直擋畫面）\n  // 換局／離開對戰就清掉（審查 P2-1：線上遇到後回大廳開 AI 對戰，橫幅不可以殘留）\n  let _poolStaleGameId: string | null = null;\n  $effect(() => {\n    const gid = (game?.id as string | undefined) ?? null;\n    if (gid !== _poolStaleGameId) { _poolStaleGameId = gid; poolUnknownCardIds = []; poolStaleCollapsed = false; }\n  });\n  async function poolStaleUpdateNow() {\n    if (poolStaleUpdating) return;\n    poolStaleUpdating = true;\n    // 休閒線上：重新整理後直接落在線上大廳（玩家再按「回到房間」）；錦標賽本來就會自己接回\n    try { if (mode === 'online' && !isTournament) { const u = new URL(location.href); u.searchParams.set('mode', 'online'); history.replaceState(history.state, '', u.toString()); } } catch { /* ignore */ }\n    // hardRefreshNow 保證會呼叫 location.replace，但不保證瀏覽器真的換頁（v5.909 那一族）⇒ 5 秒後解鎖按鈕\n    setTimeout(() => { poolStaleUpdating = false; }, 5000);\n    try { await hardRefreshNow(); } catch { poolStaleUpdating = false; }\n  }\n",
   "    if (ids.length === 0) return;\n    if (ids.every(_cardInPool)) return; // 已全載 → 免動作（⭐v6.677 與 ensurePoolForDeckEntries 同一份判準）\n    await ensurePoolForDeckEntries([ids.map((id) => ({ cardId: id }))], true);\n  }\n"
  ],
  [
   "      if (!opts.fromAI) {\n        // ⭐v6.679 盤面上有這個網頁不認得的卡 ⇒ 多半是卡片資料比較舊：改請玩家更新網站；否則維持原訊息並馬上再補載一次\n        if (poolUnknownCardIds.length > 0) {\n          poolStaleCollapsed = false;\n          try { alert('這場有網頁還不認得的卡（可能是新卡包），所以這個動作做不了。請按畫面上方的「🔄 更新網站」' + (mode === 'online' ? '，更新後在線上大廳按「回到房間」。' : '。')); } catch { /* ignore */ }\n        } else {\n          try { alert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。'); } catch { /* ignore */ }\n          void ensurePoolForStateIds(game);\n        }\n      }\n",
   "      if (!opts.fromAI) {\n        try { alert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。'); } catch { /* ignore */ }\n      }\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6679_MARKERS = {"src/routes/game/+page.svelte": [1, 2, 3]};

export function revertV6679IfPresent(path, source) {
  let text = revertV6680IfPresent(path, normEol(String(source)));   // ⭐v6.680 由新到舊：先退回 v6.680
  const pairs = V6679_PAIRS[path];
  if (!pairs || V6679_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6679 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
