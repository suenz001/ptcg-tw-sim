// v6.735 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.734）。
//   歷史守衛的還原鏈由新到舊：revert-v6734 先呼叫本檔，把 v6.735 的改動退回 v6.734。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6736IfPresent } from './revert-v6736-account-sheet.mjs';   // ⭐v6.736：還原鏈由新到舊，先退回 v6.735

export const V6735_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.735';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.735';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.734';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.735';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.735';\n",
    "\n */\nexport const VERSION = '6.734';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n\n  // ⭐v6.735 站長 2026-12-19：結算視窗的「匯出 log（.txt／.json）」拿掉（復盤檔已涵蓋完整對戰紀錄，可在「開始對戰 → 🎞️ 復盤」逐步回看）。\n\n",
  "pairs": [
   [
    "\n\n  // ⭐v6.735 站長 2026-12-19：結算視窗的「匯出 log（.txt／.json）」拿掉（復盤檔已涵蓋完整對戰紀錄，可在「開始對戰 → 🎞️ 復盤」逐步回看）。\n\n",
    "\n\n  // 對戰結束後匯出 log（.txt 給玩家肉眼復盤；.json 給外部工具分析）\n  // v5.090：strip cardLink marker（\\uE100<iid>\\uE101<name>\\uE102 PUA 字元）→ 純 name。\n  //   匯出 log 時若不處理，PUA 字元在文字編輯器顯示「?」+ 後續 iid 亂碼（玩家回報）。\n  //   tokenizer 在 UI 端正常解析 marker 顯示卡名 button，但匯出純文字檔需手動 strip。\n  function stripCardLinkMarkers(s: string): string {\n    if (!s) return s;\n    // capture group 1 = name；group 0 = 整個 marker（含 iid + PUA boundary）\n    return s.replace(/\\uE100[^\\uE100\\uE101\\uE102]+\\uE101([^\\uE100\\uE101\\uE102]+)\\uE102/g, '$1');\n  }\n  function exportLogAs(format: 'txt' | 'json') {\n    if (!game) return;\n    const ts = new Date();\n    const pad = (n: number) => String(n).padStart(2, '0');\n    const stamp = `${ts.getFullYear()}${pad(ts.getMonth()+1)}${pad(ts.getDate())}-${pad(ts.getHours())}${pad(ts.getMinutes())}${pad(ts.getSeconds())}`;\n    const p0 = game.players[0]?.name ?? 'P0';\n    const p1 = game.players[1]?.name ?? 'P1';\n    const winnerName = game.winner !== null && game.winner !== undefined ? (game.players[game.winner]?.name ?? '?') : '?';\n    const reason = game.winReason ?? '';\n    let blob: Blob;\n    let filename: string;\n    if (format === 'txt') {\n      const lines: string[] = [];\n      lines.push(`=== PTCG 對戰紀錄 ===`);\n      lines.push(`匯出時間：${ts.toISOString()}`);\n      lines.push(`玩家：${p0}（P0）vs ${p1}（P1）`);\n      lines.push(`勝者：${winnerName}`);\n      lines.push(`原因：${reason}`);\n      lines.push(`版本：v${VERSION}`);\n      lines.push(`==================`);\n      for (const e of (game.log ?? [])) {\n        const who = e.playerIndex === 0 ? `[T${e.turn} P0:${p0}]`\n                  : e.playerIndex === 1 ? `[T${e.turn} P1:${p1}]`\n                  : `[T${e.turn} —]`;\n        // v2.130：玩家匯出時自己看私有訊息；對手看公開版\n        const text = (e.privateMessage && e.playerIndex === myIdx) ? e.privateMessage : e.message;\n        lines.push(`${who} ${stripCardLinkMarkers(text ?? '')}`);\n      }\n      blob = new Blob([lines.join('\\n')], { type: 'text/plain;charset=utf-8' });\n      filename = `ptcg-log-${stamp}.txt`;\n    } else {\n      // v5.090：JSON 匯出也 strip 一份 message（保留原 message 做 raw 欄位，新增 messageDisplay 為純文字）\n      const cleanLog = (game.log ?? []).map(e => ({\n        ...e,\n        message: stripCardLinkMarkers(e.message ?? ''),\n        ...(e.privateMessage ? { privateMessage: stripCardLinkMarkers(e.privateMessage) } : {}),\n      }));\n      const payload = {\n        meta: {\n          exportedAt: ts.toISOString(),\n          version: VERSION,\n          players: [p0, p1],\n          winner: game.winner,\n          winnerName,\n          winReason: reason,\n          finalTurn: game.turn,\n        },\n        log: cleanLog,\n      };\n      blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });\n      filename = `ptcg-log-${stamp}.json`;\n    }\n    const url = URL.createObjectURL(blob);\n    const a = document.createElement('a');\n    a.href = url; a.download = filename;\n    document.body.appendChild(a); a.click();\n    document.body.removeChild(a);\n    setTimeout(() => URL.revokeObjectURL(url), 1000);\n  }\n\n"
   ],
   [
    "\n\n<!-- ⭐v6.735 結算視窗整理（站長 2026-12-19：「很多功能一直加上去，很亂」）：勝負與平手兩個視窗共用這一份。\n     主要動作（再來一局／離開房間／返回賽事大廳）在上面那一排；這裡是次要的小按鈕列與一行復盤狀態。 -->\n{#snippet gameoverExtras()}\n  <!-- （審查 P3）一顆都沒有時（例：錦標賽測試房）整列不畫，不留一條空的分隔線 -->\n  {#if (replayForThisGame && !isTReplay) || tournReplayMatchId || (friendsBattleOn && friendsBattleTarget) || !isTournament}\n  <div class=\"go-extras\">\n    {#if replayForThisGame && !isTReplay}<button class=\"go-link\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n    {#if tournReplayMatchId}<button class=\"go-link\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}\n    {#if friendsBattleOn && friendsBattleTarget}\n      <button class=\"go-link\" onclick={addOpponentAsFriend} disabled={friendReqState === 'busy' || friendReqState === 'done'} aria-live=\"polite\" title=\"送出好友邀請（雙方都同意才會成為好友）\">\n        {#if friendReqState === 'idle'}👥 加為好友{:else if friendReqState === 'busy'}⏳ 送出中…{:else}{friendReqMsg}{/if}\n      </button>\n    {/if}\n    {#if !isTournament}<a href=\"{base}/\" class=\"go-link\">🏠 回首頁</a>{/if}\n  </div>\n  {/if}\n  {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"go-note\">{tournReplayDl.msg}</p>\n  {:else if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"go-note\">🎞️ 正在存到這台裝置的復盤紀錄…</p>\n  {:else if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"go-note\">⚠️ 沒能存到這台裝置（儲存空間不足或被封鎖），想留存請按「下載復盤檔」</p>\n  {:else if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"go-note\">🎞️ 已自動存到這台裝置的復盤紀錄（開始對戰 → 🎞️ 復盤）</p>\n  {:else if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"go-note\">🎞️ 本機對戰不會自動保存，想留存請按「下載復盤檔」</p>\n  {/if}\n{/snippet}\n\n<!-- ══ ⭐v6.733 全站帳號面板（名片／好友／通知）的內容 ══════════════════════════════\n",
    "\n\n<!-- ══ ⭐v6.733 全站帳號面板（名片／好友／通知）的內容 ══════════════════════════════\n"
   ],
   [
    "\n        {#if rkResultText && rkRoomCode && roomCode === rkRoomCode && (!rkResultGameId || String(game.id ?? '') === rkResultGameId)}<p class=\"rk-result\">{rkResultText}</p>{/if}<!-- ⭐v6.693 積分賽結算 -->\n        {#if mode === 'online' || roomCode}\n          <div class=\"lobby-btns go-main\">\n            <button class=\"btn-secondary\" onclick={() => { game = null; leaveOnlineGame(); }}>離開房間</button>\n          </div>\n        {:else}\n          <div class=\"lobby-btns go-main\">\n            <button class=\"btn-primary\" onclick={() => { game = null; }}>再來一局</button>\n          </div>\n        {/if}\n        {@render gameoverExtras()}\n      </div>\n",
    "\n        {#if rkResultText && rkRoomCode && roomCode === rkRoomCode && (!rkResultGameId || String(game.id ?? '') === rkResultGameId)}<p class=\"rk-result\">{rkResultText}</p>{/if}<!-- ⭐v6.693 積分賽結算 -->\n        <div class=\"lobby-btns export-btns\">\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('txt')} title=\"匯出純文字 log 供復盤\">\n            📄 匯出 log（.txt）\n          </button>\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('json')} title=\"匯出結構化 log 供外部工具分析\">\n            🧾 匯出 log（.json）\n          </button>\n          {#if replayForThisGame && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"muted small replay-saved-note\">🎞️ 正在把這場存到這台裝置的復盤紀錄…</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"muted small replay-saved-note\">⚠️ 這場沒能存進這台裝置的復盤紀錄（可能是瀏覽器儲存空間不足或被封鎖）；想留存請按「下載復盤檔」。</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if mode === 'online' || roomCode}\n          <div class=\"lobby-btns\">\n            <button class=\"btn-secondary\" onclick={() => { game = null; leaveOnlineGame(); }}>離開房間</button>\n          </div>\n          <a href=\"{base}/\" class=\"back-home-link\">回首頁</a>\n        {:else}\n          <div class=\"lobby-btns\">\n            <button class=\"btn-primary\" onclick={() => { game = null; }}>再來一局</button>\n            <a href=\"{base}/\" class=\"btn-secondary\">回首頁</a>\n          </div>\n        {/if}\n      </div>\n"
   ],
   [
    "\n        {#if rkResultText && rkRoomCode && roomCode === rkRoomCode && (!rkResultGameId || String(game.id ?? '') === rkResultGameId)}<p class=\"rk-result\">{rkResultText}</p>{/if}<!-- ⭐v6.693 積分賽結算 -->\n        {#if isTournament}\n          <div class=\"lobby-btns go-main\">\n            <button class=\"btn-primary\" onclick={tLeaveMatch}>🏆 返回賽事大廳</button>\n",
    "\n        {#if rkResultText && rkRoomCode && roomCode === rkRoomCode && (!rkResultGameId || String(game.id ?? '') === rkResultGameId)}<p class=\"rk-result\">{rkResultText}</p>{/if}<!-- ⭐v6.693 積分賽結算 -->\n        <div class=\"lobby-btns export-btns\">\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('txt')} title=\"匯出純文字 log 供復盤\">\n            📄 匯出 log（.txt）\n          </button>\n          <button class=\"btn-secondary\" onclick={()=>exportLogAs('json')} title=\"匯出結構化 log 供外部工具分析\">\n            🧾 匯出 log（.json）\n          </button>\n          {#if replayForThisGame && !isTReplay}<button class=\"btn-secondary\" onclick={downloadLastReplay} title=\"下載這場的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">🎞️ 下載復盤檔</button>{/if}\n          {#if tournReplayMatchId}<button class=\"btn-secondary\" disabled={tournReplayDl.busy} onclick={downloadTournReplay} title=\"下載這場錦標賽的復盤檔（可在「開始對戰 → 🎞️ 復盤」匯入）\">{tournReplayDl.busy ? '⏳ 下載中…' : '🎞️ 下載復盤檔'}</button>{/if}<!-- ⭐v6.595 -->\n        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"muted small replay-saved-note\">🎞️ 正在把這場存到這台裝置的復盤紀錄…</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"muted small replay-saved-note\">⚠️ 這場沒能存進這台裝置的復盤紀錄（可能是瀏覽器儲存空間不足或被封鎖）；想留存請按「下載復盤檔」。</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if isTournament}\n          <div class=\"lobby-btns\">\n            <button class=\"btn-primary\" onclick={tLeaveMatch}>🏆 返回賽事大廳</button>\n"
   ],
   [
    "\n        {:else if mode === 'online' || roomCode}\n          <div class=\"lobby-btns go-main\">\n            {#if !(rkRoomCode && roomCode === rkRoomCode)}<!-- ⭐v6.693 積分賽一場配對只計一局：不提供再來一局 -->\n",
    "\n        {:else if mode === 'online' || roomCode}\n          <div class=\"lobby-btns\">\n            {#if !(rkRoomCode && roomCode === rkRoomCode)}<!-- ⭐v6.693 積分賽一場配對只計一局：不提供再來一局 -->\n"
   ],
   [
    "\n          {/if}\n        {:else}\n          <div class=\"lobby-btns go-main\">\n            <button class=\"btn-primary\" onclick={() => { game = null; }}>再來一局</button>\n          </div>\n        {/if}\n        {@render gameoverExtras()}\n      </div>\n",
    "\n          {/if}\n          <a href=\"{base}/\" class=\"back-home-link\">回首頁</a>\n        {:else}\n          <div class=\"lobby-btns\">\n            <button class=\"btn-primary\" onclick={() => { game = null; }}>再來一局</button>\n            <a href=\"{base}/\" class=\"btn-secondary\">回首頁</a>\n          </div>\n        {/if}\n        <!-- v6.284 賽後「將對手加為好友」—— 放在既有按鈕**之後**：modal 是 fixed 置中＋max-height/overflow-y:auto，\n             長高只會讓整體上移、既有四顆鈕彼此的相對位置不變（量測見 docs/changelog-internal.md v6.284）。\n             這段與上面一樣在兩套對戰版面分支**之外** ⇒ 手機直式與桌機三版面共用同一份。\n             匿名／哨兵未知／觀戰／本機對戰／錦標賽測試房 ⇒ 整顆不渲染。送出後同一顆鈕換成狀態文字（同高，不二次位移）。 -->\n        {#if friendsBattleOn && friendsBattleTarget}\n          <div class=\"lobby-btns\">\n            <button class=\"btn-secondary\" onclick={addOpponentAsFriend} disabled={friendReqState === 'busy' || friendReqState === 'done'} style={friendReqState === 'done' ? 'cursor:default' : undefined} aria-live=\"polite\" title=\"送出好友邀請（雙方都送出才會成為好友）\">\n              {#if friendReqState === 'idle'}👥 將對手加為好友{:else if friendReqState === 'busy'}⏳ 送出中…{:else}{friendReqMsg}{/if}\n            </button>\n          </div>\n        {/if}\n      </div>\n"
   ],
   [
    "\n  .replay-actions{ display:flex; gap:.4rem; flex-wrap:wrap; margin-top:.35rem; }\n  .mode-cards.compact{ max-width:500px; }\n",
    "\n  .replay-actions{ display:flex; gap:.4rem; flex-wrap:wrap; margin-top:.35rem; }\n  .replay-saved-note{ margin:.4rem 0 0; }\n  .mode-cards.compact{ max-width:500px; }\n"
   ],
   [
    "\n  .lobby-btns{ display:flex; gap:1rem; margin-top:1.5rem; align-items:center; }\n  .winner-text{ font-size:1.4rem; font-weight:700; color:#ffdd55; }\n",
    "\n  .lobby-btns{ display:flex; gap:1rem; margin-top:1.5rem; align-items:center; }\n  .export-btns{ margin-top:1rem; }\n  .export-btns .btn-secondary{ font-size:.9rem; padding:.5rem .9rem; }\n  .winner-text{ font-size:1.4rem; font-weight:700; color:#ffdd55; }\n"
   ],
   [
    "\n  .rematch-hint { font-size:.95rem; margin-top:.8rem; text-align:center; color:#aacccc; }\n\n",
    "\n  .rematch-hint { font-size:.95rem; margin-top:.8rem; text-align:center; color:#aacccc; }\n  .back-home-link { display:inline-block; margin-top:.6rem; color:#88aacc; font-size:.85rem; text-decoration:underline; }\n  .back-home-link:hover { color:#bbccdd; }\n\n"
   ],
   [
    "\n  .gameover-modal-body .rematch-hint { font-size: 0.78rem; margin-top: 0.4rem; }\n  /* ⭐v6.735 結算視窗整理：主要動作一排（大按鈕）→ 次要小按鈕列（復盤檔／加好友／回首頁）→ 一行復盤狀態 */\n  .gameover-modal-body .go-main { margin-top: 0.9rem; }\n  /* （審查 P2）不可以 flex-basis 0＋min-width 0：會把「✓ 已準備（取消）」壓得比文字還窄而溢出；放不下時寧可換行 */\n  .gameover-modal-body .go-main > :global(button) { flex: 1 1 auto; max-width: 14rem; padding-left: 0.7rem; padding-right: 0.7rem; white-space: nowrap; }\n  .gameover-modal-body .go-extras { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.4rem; margin-top: 1rem;\n    padding-top: 0.75rem; border-top: 1px solid var(--bt-border, rgba(255, 255, 255, 0.12)); }\n  .gameover-modal-body .go-link { background: none; border: 1px solid var(--bt-border, rgba(255, 255, 255, 0.18)); border-radius: 999px; color: var(--bt-text, #c9d8e8);\n    font: inherit; font-size: 0.8rem; padding: 0.35rem 0.75rem; min-height: 2.25rem; max-width: 100%;\n    display: inline-flex; align-items: center; justify-content: center; white-space: normal; overflow-wrap: anywhere; cursor: pointer; text-decoration: none; line-height: 1.3; }\n  .gameover-modal-body .go-link:hover:not(:disabled) { background: rgba(255, 255, 255, 0.08); }\n  .gameover-modal-body .go-link:disabled { opacity: 0.75; cursor: default; }\n  .gameover-modal-body .go-note { margin: 0.55rem 0 0; font-size: 0.75rem; color: var(--bt-muted, #9fb0a8); line-height: 1.45; }\n  @media (max-width: 600px) and (orientation: portrait) {\n",
    "\n  .gameover-modal-body .rematch-hint { font-size: 0.78rem; margin-top: 0.4rem; }\n  .gameover-modal-body .back-home-link { display: inline-block; margin-top: 0.6rem; font-size: 0.8rem; color: #88aacc; }\n  @media (max-width: 600px) and (orientation: portrait) {\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n        <div class=\"log-body\">・網路不穩時，瀏覽器可能先拿舊的卡片資料頂著；舊資料裡沒有對手的新卡時，現在會等一下自動重抓，不再白白多下載其他卡包。<br>・線上對戰結束時，復盤要真的存進這台裝置才會顯示「已自動存」；沒存成（例如瀏覽器儲存空間不足）會照實提示，請按「下載復盤檔」留存。<br>・匯入復盤檔加上大小上限，太大的檔案會直接擋下，不會讓畫面卡住。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n        <div class=\"log-body\">・網路不穩時，瀏覽器可能先拿舊的卡片資料頂著；舊資料裡沒有對手的新卡時，現在會等一下自動重抓，不再白白多下載其他卡包。<br>・線上對戰結束時，復盤要真的存進這台裝置才會顯示「已自動存」；沒存成（例如瀏覽器儲存空間不足）會照實提示，請按「下載復盤檔」留存。<br>・匯入復盤檔加上大小上限，太大的檔案會直接擋下，不會讓畫面卡住。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.682\">・網站更新的那幾分鐘內進站的玩家，瀏覽器可能把舊的卡片資料當成新版存起來，之後對手出新卡就會顯示空白、HP 0/0、無法出招，連按「更新網站」也沒用。<br>・現在每次載入卡片資料都會核對內容，不對就自動繞過暫存重新下載，並把正確的資料存回去。<br>・卡牌資料庫頁也一起套用。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.682\">・網站更新的那幾分鐘內進站的玩家，瀏覽器可能把舊的卡片資料當成新版存起來，之後對手出新卡就會顯示空白、HP 0/0、無法出招，連按「更新網站」也沒用。<br>・現在每次載入卡片資料都會核對內容，不對就自動繞過暫存重新下載，並把正確的資料存回去。<br>・卡牌資料庫頁也一起套用。</div>\n<div class=\"log-body\" data-ver=\"v6.681\">・網路不穩時，瀏覽器可能先拿舊的卡片資料頂著；舊資料裡沒有對手的新卡時，現在會等一下自動重抓，不再白白多下載其他卡包。<br>・線上對戰結束時，復盤要真的存進這台裝置才會顯示「已自動存」；沒存成（例如瀏覽器儲存空間不足）會照實提示，請按「下載復盤檔」留存。<br>・匯入復盤檔加上大小上限，太大的檔案會直接擋下，不會讓畫面卡住。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n        <div class=\"log-body\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.735</span> <b>對戰結算畫面整理：按鈕分成主要與次要兩排，拿掉匯出 log</b><br>結算畫面改得更清楚，常用的按鈕放在最前面。</summary>\n        <div class=\"log-body\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.718\">\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n        <div class=\"log-body\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.681\">\n        <summary><span class=\"ver-badge\">v6.681</span> <b>新卡資料不完整時正確重抓；復盤沒存成功會照實提示</b><br>網路不穩時新卡的資料會自動補齊；線上對戰結束後的復盤要真的存好才顯示「已存」。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.735\n",
  "pairs": [
   [
    "6.735\n",
    "6.734\n"
   ]
  ]
 }
};

export function revertV6735IfPresent(path, source) {
  const edit = V6735_EDITS[path];
  let text = revertV6736IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6735 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
