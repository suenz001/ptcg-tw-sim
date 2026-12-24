// v6.758 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.757）。
//   歷史守衛的還原鏈由新到舊：revert-v6757 先呼叫本檔，把 v6.758 的改動退回 v6.757。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6759IfPresent } from './revert-v6759-admin-redesign.mjs';

export const V6758_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.758';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.758';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.757';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/game/log_format.ts": {
  "marker": "\n  // 獎賞卡：+N 張獎賞卡 / 取得 N 張獎賞卡\n  { re: /\\+\\d+\\s*張獎賞卡|(?:多)?獲得\\s*\\d+\\s*張獎賞卡|取得\\s*\\d+\\s*張獎賞卡|取走\\s*\\d+\\s*張獎賞卡/g, cls: 'log-prize' },\n  // 傷害數字：N 點傷害 / +N 傷害 / 造成 N 點 / -N 傷害\n  { re: /[+\\-]?\\d+\\s*點傷害|造成\\s*\\d+\\s*點(?:傷害)?|[+\\-]\\d+\\s*傷害/g, cls: 'log-damage' },\n  // 回血：回 N HP / 恢復 N HP\n",
  "pairs": [
   [
    "\n  // 獎賞卡：+N 張獎賞卡 / 取得 N 張獎賞卡\n  { re: /\\+\\d+\\s*張獎賞卡|(?:多)?獲得\\s*\\d+\\s*張獎賞卡|取得\\s*\\d+\\s*張獎賞卡|取走\\s*\\d+\\s*張獎賞卡/g, cls: 'log-prize' },\n  // 傷害數字：N 點傷害 / +N 傷害 / 造成 N 點 / -N 傷害\n  { re: /[+\\-]?\\d+\\s*點傷害|造成\\s*\\d+\\s*點(?:傷害)?|[+\\-]\\d+\\s*傷害/g, cls: 'log-damage' },\n  // 回血：回 N HP / 恢復 N HP\n",
    "\n  // 獎賞卡：+N 張獎賞卡 / 取得 N 張獎賞卡\n  { re: /\\+\\d+\\s*張獎賞卡|取得\\s*\\d+\\s*張獎賞卡|取走\\s*\\d+\\s*張獎賞卡/g, cls: 'log-prize' },\n  // 傷害數字：N 點傷害 / +N 傷害 / 造成 N 點 / -N 傷害\n  { re: /[+\\-]?\\d+\\s*點傷害|造成\\s*\\d+\\s*點|[+\\-]\\d+\\s*傷害/g, cls: 'log-damage' },\n  // 回血：回 N HP / 恢復 N HP\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.758';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.758';\n",
    "\n */\nexport const VERSION = '6.757';\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n  :global(html:not([data-ui-wide])) .sorts button,\n  :global(html:not([data-ui-wide])) .pager button { color: var(--ui-text); border-color: var(--ui-border); }   /* ⭐v6.758 這一行在 v6.755 被誤刪 ⇒ 沒選到的也變深綠 */\n  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n",
  "pairs": [
   [
    "\n  :global(html:not([data-ui-wide])) .sorts button,\n  :global(html:not([data-ui-wide])) .pager button { color: var(--ui-text); border-color: var(--ui-border); }   /* ⭐v6.758 這一行在 v6.755 被誤刪 ⇒ 沒選到的也變深綠 */\n  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n",
    "\n  :global(html:not([data-ui-wide])) .sorts button,\n  :global(html:not([data-ui-wide])) .pager button,\n  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import \"$lib/game/card-back.css\";\n  import { buildLogView, buildLogNames, logLineText, type LogViewEntry } from '$lib/game/log_view';   // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞\n  import LogRow from '$lib/game/LogRow.svelte';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n",
  "pairs": [
   [
    "\n  import \"$lib/game/card-back.css\";\n  import { buildLogView, buildLogNames, logLineText, type LogViewEntry } from '$lib/game/log_view';   // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞\n  import LogRow from '$lib/game/LogRow.svelte';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n",
    "\n  import \"$lib/game/card-back.css\";\n  import { tokenizeLogMessage, lineClass as logLineClass } from '$lib/game/log_format';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n"
   ],
   [
    "\n  let logPlayerNames = $derived([game?.players?.[0]?.name, game?.players?.[1]?.name]);\n  // ⭐v6.758 對戰紀錄的顯示資料：卡名與招式名只在卡池載好時整理一次；同一句的用詞轉換有快取（換對手才清）\n  const _logCards = $derived(poolReady ? buildLogNames(pool.values()) : null);\n  const _logP0 = $derived(game?.players?.[0]?.name ?? ''), _logP1 = $derived(game?.players?.[1]?.name ?? '');\n  const logNames = $derived({ ...(_logCards ?? buildLogNames([])), players: [_logP0, _logP1] });\n  const _logCache = $derived.by(() => { void logNames; return new Map<string, string>(); });\n  const logShown = $derived(((isTReplay && replayLogFull && tReplay?.finalLog ? tReplay.finalLog : battleLogView) ?? []) as LogViewEntry[]);\n  const logRows = $derived(game ? buildLogView(logShown, myIdx, logNames, _logCache) : []);\n  const tMatchLogView = $derived({ ...(_logCards ?? buildLogNames([])), players: tMatchLogNames });\n  // v5.034：beta 站還原 — 移除 v4.935 加的 github.io → .com 強制 redirect。\n",
    "\n  let logPlayerNames = $derived([game?.players?.[0]?.name, game?.players?.[1]?.name]);\n  // v5.034：beta 站還原 — 移除 v4.935 加的 github.io → .com 強制 redirect。\n"
   ],
   [
    "\n    try {\n      // ⭐v6.758 操作提示那種列不畫 ⇒ 往後（沒有就往前）找最近有畫出來的一列\n      let at = k; while (at < logRows.length && logRows[at]?.kind === 'skip') at++; if (at >= logRows.length) { at = k; while (at > 0 && logRows[at]?.kind === 'skip') at--; }\n      const el = document.querySelector(`.log-col [data-log-idx=\"${at}\"]`) as HTMLElement | null;\n      const box = el?.closest('.log-col') as HTMLElement | null;\n",
    "\n    try {\n      const el = document.querySelector(`.log-col [data-log-idx=\"${k}\"]`) as HTMLElement | null;\n      const box = el?.closest('.log-col') as HTMLElement | null;\n"
   ],
   [
    "\n              <div class=\"mlog-list\">\n                {#each buildLogView(tMatchLog.log, null, tMatchLogView) as row, i}\n                  {@const entry = tMatchLog.log[i]}\n                  <LogRow {row} cards={cardNamesSorted} players={tMatchLogNames} onCard={(n, iid) => openZoomByName(n, iid ?? entry.sourceIid, entry.playerIndex)} />\n                {/each}\n",
    "\n              <div class=\"mlog-list\">\n                {#each tMatchLog.log as entry}\n                  {@const _mlc = logLineClass(entry.message ?? '')}\n                  {@const _mtk = tokenizeLogMessage(entry.message ?? '', cardNamesSorted, tMatchLogNames)}\n                  <div class=\"log-line {_mlc}\" class:log-sys={entry.playerIndex === null}>\n                    {#each _mtk as tok}{#if tok.cls === 'log-card-link'}<button type=\"button\" class=\"log-card-link\" onclick={() => openZoomByName(tok.text, tok.iid ?? entry.sourceIid, entry.playerIndex)}>{tok.text}</button>{:else}<span class={tok.cls}>{tok.text}</span>{/if}{/each}\n                  </div>\n                {/each}\n"
   ],
   [
    "\n              {#if _ri.turnOnly}<span class=\"log-replay-note\">此回放僅提供回合級定位</span>{/if}\n              {#if _sum.count === 0}盤面更新{:else}{#if _who && !_sum.text.startsWith(_who)}<b class=\"log-replay-who\">{_who}</b>：{/if}{logLineText(_sum.text, logNames)}{#if _sum.count > 1}<span class=\"log-replay-n\">（共 {_sum.count} 行）</span>{/if}{/if}\n            </div>\n",
    "\n              {#if _ri.turnOnly}<span class=\"log-replay-note\">此回放僅提供回合級定位</span>{/if}\n              {#if _sum.count === 0}盤面更新{:else}{#if _who && !_sum.text.startsWith(_who)}<b class=\"log-replay-who\">{_who}</b>：{/if}{_sum.text}{#if _sum.count > 1}<span class=\"log-replay-n\">（共 {_sum.count} 行）</span>{/if}{/if}\n            </div>\n"
   ],
   [
    "\n                {#if _sum.count === 0}<span class=\"log-replay-text\">盤面更新</span>\n                {:else}{#if _who && !_sum.text.startsWith(_who)}<b class=\"log-replay-who\">{_who}</b>：{/if}<span class=\"log-replay-text\">{logLineText(_sum.text, logNames)}</span>{#if _sum.count > 1}<span class=\"log-replay-n\">（共 {_sum.count} 行）</span>{/if}{/if}\n              </div>\n",
    "\n                {#if _sum.count === 0}<span class=\"log-replay-text\">盤面更新</span>\n                {:else}{#if _who && !_sum.text.startsWith(_who)}<b class=\"log-replay-who\">{_who}</b>：{/if}<span class=\"log-replay-text\">{_sum.text}</span>{#if _sum.count > 1}<span class=\"log-replay-n\">（共 {_sum.count} 行）</span>{/if}{/if}\n              </div>\n"
   ],
   [
    "\n        <!-- ⭐v6.649 回放：📜 整局紀錄打開時改列整份紀錄（之後的行變淡）；其他時候照舊只列到這一步 -->\n        <!-- ⭐v6.758 時間軸：每筆 log 一列（索引不變，回放定位照舊）；只是操作提示的列不畫。卡片連結、私有訊息、用詞都在 LogRow／log_view -->\n        {#each [...logShown.entries()].reverse() as [origIdx, entry], i (origIdx)}\n          {@const _row = logRows[origIdx]}\n          {@const _rIdxL = isTReplay ? replayIndex() : null}\n          {@const _rStepL = _rIdxL && origIdx < _rIdxL.lineStep.length ? _rIdxL.lineStep[origIdx] : -1}\n          {#if _row && _row.kind !== 'skip'}\n          <div class=\"log-line lv\" class:log-latest={isTReplay && replayLogFull ? origIdx === (game.log?.length ?? 0) - 1 : i===0}\n            class:log-step-new={_rIdxL !== null && _rStepL === tReplayStep} class:log-future={_rIdxL !== null && _rStepL > tReplayStep} data-log-idx={origIdx}>\n            {#snippet locate()}<button type=\"button\" class=\"log-locate\" title=\"跳到這一行發生的那一步\" aria-label=\"跳到這一行發生的那一步\" onclick={() => replayLocateLine(origIdx)}>↗</button>{/snippet}\n            <LogRow row={_row} me={myIdx} cards={cardNamesSorted} players={logPlayerNames} time={formatLogTime(entry, game?.gameStartTime).replace(/[[\\]]/g, '')}\n              lead={_rIdxL !== null && _rStepL >= 0 ? locate : undefined} onCard={(n, iid) => openZoomByName(n, iid ?? entry.sourceIid, entry.playerIndex)} />\n          </div>\n          {/if}\n        {/each}\n",
    "\n        <!-- ⭐v6.649 回放：📜 整局紀錄打開時改列整份紀錄（之後的行變淡）；其他時候照舊只列到這一步 -->\n        {#each [...((isTReplay && replayLogFull && tReplay?.finalLog ? tReplay.finalLog : battleLogView)??[]).entries()].reverse() as [origIdx, entry], i (origIdx)}\n          <!-- v2.130：privateMessage 只給 entry.playerIndex 本人看（對手 / 系統 fallback 到 message） -->\n          <!-- v2.88：tokenize 後依類別套色 + 整行類別（turn-marker / victory）-->\n          {@const _isPrivate = !!(entry.privateMessage && entry.playerIndex === myIdx)}\n          {@const _msgText = _isPrivate ? entry.privateMessage : entry.message}\n          {@const _lineCls = logLineClass(_msgText ?? '')}\n          {@const _tokens = tokenizeLogMessage(_msgText ?? '', cardNamesSorted, logPlayerNames)}\n          {@const _rIdxL = isTReplay ? replayIndex() : null}\n          {@const _rStepL = _rIdxL && origIdx < _rIdxL.lineStep.length ? _rIdxL.lineStep[origIdx] : -1}\n          <div class=\"log-line {_lineCls}\" class:log-sys={entry.playerIndex===null} class:log-latest={isTReplay && replayLogFull ? origIdx === (game.log?.length ?? 0) - 1 : i===0} class:log-private={_isPrivate}\n            class:log-step-new={_rIdxL !== null && _rStepL === tReplayStep} class:log-future={_rIdxL !== null && _rStepL > tReplayStep} data-log-idx={origIdx}>\n            {#if _rIdxL !== null && _rStepL >= 0}<button type=\"button\" class=\"log-locate\" title=\"跳到這一行發生的那一步\" aria-label=\"跳到這一行發生的那一步\" onclick={() => replayLocateLine(origIdx)}>↗</button>{/if}\n            {#if formatLogTime(entry, game?.gameStartTime)}<span class=\"log-time\">{formatLogTime(entry, game?.gameStartTime)}</span>{/if}\n            {#if _isPrivate}<span class=\"log-private-icon\" title=\"只有你看得到\">🔒</span>{/if}\n            {#each _tokens as tok}{#if tok.cls === 'log-card-link'}<button type=\"button\" class=\"log-card-link\" title=\"點擊查看 {tok.text} 卡片詳情\" onclick={() => openZoomByName(tok.text, tok.iid ?? entry.sourceIid, entry.playerIndex)}>{tok.text}</button>{:else}<span class={tok.cls}>{tok.text}</span>{/if}{/each}\n          </div>\n        {/each}\n"
   ],
   [
    "\n  .mlog-list { --scroll-list-max: 62vh; background: #0d140d; border: 1px solid #2a3a2a; border-radius: 8px; padding: 8px 10px; font-size: .82rem; line-height: 1.5; }\n  /* 排行榜 */\n",
    "\n  .mlog-list { --scroll-list-max: 62vh; background: #0d140d; border: 1px solid #2a3a2a; border-radius: 8px; padding: 8px 10px; font-size: .82rem; line-height: 1.5; }\n  .mlog-list .log-line { padding: 2px 0; border-bottom: 1px solid #161f16; word-break: break-word; }\n  .mlog-list .log-line:last-child { border-bottom: none; }\n  /* 排行榜 */\n"
   ],
   [
    "\n  /* v5.068：log 時間戳 [mm:ss] 樣式 — 灰色淡化、固定寬度，不擾干主訊息 */\n  .log-line:last-child{ border-bottom:none; }\n  /* ⭐v6.758 時間軸版：外框、顏色都在 LogRow.svelte */\n  .log-line.lv{ padding:0; border:0; color:#c9d5ee; word-break:normal; flex:0 0 auto; }\n  /* >>> v6649-replay-log-css */\n",
    "\n  /* v5.068：log 時間戳 [mm:ss] 樣式 — 灰色淡化、固定寬度，不擾干主訊息 */\n  .log-line .log-time { color:#6a8a6a; font-size:.72rem; margin-right:.3rem; font-variant-numeric:tabular-nums; opacity:.75; }\n  .log-line:last-child{ border-bottom:none; }\n  .log-sys{ color:#aaffcc; font-weight:600; }\n  .log-latest{ background:rgba(170,255,204,.06); padding-left:.3rem; border-left:2px solid #aaffcc; }\n  /* v2.88 戰鬥 log 著色 — 各類別 token 樣式 ─────────────────────────── */\n  .log-line .log-bracket   { color:#ffd166; font-weight:700; }       /* 招式/特性名【XX】*/\n  .log-line .log-ko        { color:#ff6b6b; font-weight:700; }       /* 被擊倒 / KO */\n  .log-line .log-prize     { color:#ffc93c; font-weight:700; }       /* +N 張獎賞卡 */\n  .log-line .log-damage    { color:#ff8a65; font-weight:600; }       /* N 點傷害 */\n  .log-line .log-heal      { color:#7fdc7f; font-weight:600; }       /* 回 N HP */\n  .log-line .log-status    { color:#ce93d8; font-weight:600; }       /* 中毒/灼傷/麻痺/睡眠/混亂 */\n  .log-line .log-evolve    { color:#7fdc7f; font-weight:600; }       /* 進化成 */\n  .log-line .log-coin      { color:#fff59d; font-weight:600; }       /* 擲硬幣/正面/反面 */\n  .log-line .log-secondary { color:#7a8a7a; }                        /* 抽牌/重洗/搜尋牌庫（淡化）*/\n  /* v3.02 卡名可點連結 — 用 button 保留可鍵盤聚焦 / a11y */\n  .log-line .log-card-link {\n    display: inline;\n    background: transparent;\n    border: none;\n    padding: 0;\n    margin: 0;\n    font: inherit;\n    color: #80c0ff;\n    text-decoration: underline;\n    cursor: pointer;\n    line-height: inherit;\n  }\n  .log-line .log-card-link:hover { color: #a0d0ff; background: rgba(128,192,255,0.1); }\n  .log-line .log-card-link:focus { outline: 1px dotted #a0d0ff; outline-offset: 2px; }\n  /* 整行類別 ──────────────────────────────────────────────────────── */\n  .log-line.log-turn-marker {\n    background:rgba(170,200,255,.08); border-top:1px solid rgba(170,200,255,.3);\n    border-bottom:1px solid rgba(170,200,255,.3); margin:.3rem 0;\n    padding:.35rem .3rem; color:#bcd4ff; font-weight:700;\n  }\n  .log-line.log-victory {\n    background:rgba(255,200,80,.12); border:1px solid rgba(255,200,80,.5);\n    border-radius:4px; padding:.4rem; margin:.3rem 0;\n    color:#ffe082; font-weight:700;\n  }\n  /* ⭐v6.571（站長：「讓『昏厥』那行變紅」）：有寶可夢真的昏厥的那一行（判準在 log_format.ts lineClass） */\n  .log-line.log-ko-line {\n    background:rgba(255,90,90,.10); border-left:3px solid #ff6b6b; padding-left:.3rem; color:#ffb4b4;\n  }\n  .log-line.log-private {\n    background:rgba(170,140,255,.05); border-left:2px solid rgba(170,140,255,.4); padding-left:.3rem;\n  }\n  .log-private-icon { margin-right:.2rem; opacity:.8; font-size:.85em; }\n  /* >>> v6649-replay-log-css */\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mlog-list { background: #fafbfa; border: 1px solid #b5cab5; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-lb-card { border: 1px solid #94b694; background: #f5f8f5; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mlog-list { background: #fafbfa; border: 1px solid #b5cab5; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .mlog-list .log-line { border-bottom: 1px solid #b4cbb4; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-lb-card { border: 1px solid #94b694; background: #f5f8f5; }\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .small.primary { background: #e8efe8; color: #004455; border-color: #73b773; }\n    :global(html[data-theme='light']:not([data-battle-view])) .deck-count-info.ok { color: #006600; background: rgba(219,231,219,0.15); border: 1px solid rgba(161,217,161,0.30); }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .small.primary { background: #e8efe8; color: #004455; border-color: #73b773; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .log-line { color: #446344; border-bottom: 1px solid rgba(173,210,173,0.40); }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .log-sys { color: #005522; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .log-line .log-card-link { color: #00407f; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .log-line .log-card-link:hover { color: #00305f; background: rgba(201,219,237,0.10); }\n    :global(html[data-theme='light']:not([data-battle-view])) .deck-count-info.ok { color: #006600; background: rgba(219,231,219,0.15); border: 1px solid rgba(161,217,161,0.30); }\n"
   ]
  ]
 },
 "src/routes/game/MobilePortraitBattle.svelte": {
  "marker": "\n  // v3.02：log 著色 + 卡名可點連結\n  import { buildLogView, buildLogNames, mergeLogRows } from '$lib/game/log_view';   // ⭐v6.758\n  import LogRow from '$lib/game/LogRow.svelte';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n",
  "pairs": [
   [
    "\n  // v3.02：log 著色 + 卡名可點連結\n  import { buildLogView, buildLogNames, mergeLogRows } from '$lib/game/log_view';   // ⭐v6.758\n  import LogRow from '$lib/game/LogRow.svelte';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n",
    "\n  // v3.02：log 著色 + 卡名可點連結\n  import { tokenizeLogMessage, lineClass as logLineClass } from '$lib/game/log_format';\n  import { statusIcon, statusLabel, statusSlots } from '$lib/game/status-display';   // ⭐v6.556 特殊狀態圖示與官方用詞的唯一出口\n"
   ],
   [
    "\n  });\n  // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞（和桌機同一份 log_view；同一個動作併成一行）\n  const _logCards = $derived(buildLogNames(pool.values()));\n  const _logP0 = $derived(game?.players?.[0]?.name ?? ''), _logP1 = $derived(game?.players?.[1]?.name ?? '');\n  const logNames = $derived({ ..._logCards, players: [_logP0, _logP1] });\n  const _logCache = $derived.by(() => { void logNames; return new Map<string, string>(); });\n  const logShown = $derived(logView ?? game?.log ?? []);\n  const logRows = $derived(mergeLogRows(buildLogView(logShown, myIdx, logNames, _logCache)));\n  function openZoomByName(cardName: string, hintSourceIid?: string, hintPlayerIdx?: 0 | 1 | null) {\n",
    "\n  });\n  function openZoomByName(cardName: string, hintSourceIid?: string, hintPlayerIdx?: 0 | 1 | null) {\n"
   ],
   [
    "\n    <!-- ⭐v6.716 logView：擲硬幣動畫播完前先不顯示結果那一行（父層 battleLogView；沒傳就是整份 game.log） -->\n    {#each logRows as r, i (r.key)}\n      {@const entry = logShown[r.key]}\n      <div class=\"mp-log-line\" class:latest={i === logRows.length - 1}>\n        <LogRow row={r.row} me={myIdx} compact cards={cardNamesSorted} players={[_logP0, _logP1]} time={formatLogTimeShort(entry, game?.gameStartTime).replace(/[[\\]]/g, '')}\n          onCard={(n, iid) => openZoomByName(n, iid ?? entry.sourceIid, entry.playerIndex)} />\n      </div>\n",
    "\n    <!-- ⭐v6.716 logView：擲硬幣動畫播完前先不顯示結果那一行（父層 battleLogView；沒傳就是整份 game.log） -->\n    {#each (logView ?? game.log ?? []) as entry, i (i + (entry.message ?? ''))}\n      {@const _isPrivate = !!(entry.privateMessage && entry.playerIndex === myIdx)}\n      {@const _msgText = _isPrivate ? entry.privateMessage : entry.message}\n      {@const _lineCls = logLineClass(_msgText ?? '')}\n      {@const _tokens = tokenizeLogMessage(_msgText ?? '', cardNamesSorted, [game?.players?.[0]?.name, game?.players?.[1]?.name])}\n      {@const _ts = formatLogTimeShort(entry, game?.gameStartTime)}\n      <div class=\"mp-log-line {_lineCls}\" class:latest={i === ((logView ?? game.log ?? []).length - 1)} class:sys={entry.playerIndex === null} class:private={_isPrivate}>\n        {#if _ts}<span class=\"log-time\">{_ts}</span>{/if}\n        {#if _isPrivate}<span class=\"log-private-icon\" title=\"只有你看得到\">🔒</span>{/if}\n        {#each _tokens as tok}{#if tok.cls === 'log-card-link'}<button type=\"button\" class=\"log-card-link\" title=\"點擊查看 {tok.text} 卡片詳情\" onclick={() => openZoomByName(tok.text, tok.iid ?? entry.sourceIid, entry.playerIndex)}>{tok.text}</button>{:else}<span class={tok.cls}>{tok.text}</span>{/if}{/each}\n      </div>\n"
   ],
   [
    "\n    overflow-y: auto;\n    padding: 0;\n    font-size: 0.75rem;\n    line-height: 1.4;\n    background: rgba(0,0,0,0.4);\n",
    "\n    overflow-y: auto;\n    padding: 3px 8px;\n    font-size: 0.65rem;\n    line-height: 1.3;\n    background: rgba(0,0,0,0.4);\n"
   ],
   [
    "\n  }\n  /* ⭐v6.758 每一列的樣式都在 $lib/game/LogRow.svelte（時間軸版，手機用 compact） */\n  .mp-log-line { flex: 0 0 auto; }\n\n",
    "\n  }\n  /* v5.194：log timestamp 樣式（鏡射桌面版 .log-line .log-time） */\n  .mp-log-line .log-time { color:#6a8a6a; font-size:.68rem; margin-right:.3rem; font-variant-numeric:tabular-nums; opacity:.75; }\n  .mp-log-line {\n    padding: 1px 0;\n    border-bottom: 1px solid rgba(255,255,255,0.04);\n    color: #bbb;\n  }\n  .mp-log-line.latest { color: #ffd44a; font-weight: 600; }\n  .mp-log-line.sys { color: #8cf; font-style: italic; }\n  /* v3.02：log 內 token 著色（mobile 端對應 +page.svelte 主版色票，但縮小） */\n  .mp-log-line .log-bracket   { color:#ffd166; font-weight:700; }\n  .mp-log-line .log-ko        { color:#ff6b6b; font-weight:700; }\n  .mp-log-line .log-prize     { color:#ffc93c; font-weight:700; }\n  .mp-log-line .log-damage    { color:#ff8a65; font-weight:600; }\n  .mp-log-line .log-heal      { color:#7fdc7f; font-weight:600; }\n  .mp-log-line .log-status    { color:#ce93d8; font-weight:600; }\n  .mp-log-line .log-evolve    { color:#7fdc7f; font-weight:600; }\n  .mp-log-line .log-coin      { color:#fff59d; font-weight:600; }\n  .mp-log-line .log-secondary { color:#7a8a7a; }\n  /* v3.02 卡名可點連結 — button 形式 */\n  .mp-log-line .log-card-link {\n    display: inline;\n    background: transparent; border: none; padding: 0; margin: 0;\n    font: inherit;\n    color: #80c0ff;\n    text-decoration: underline;\n    cursor: pointer;\n    line-height: inherit;\n  }\n  .mp-log-line .log-card-link:hover { color: #a0d0ff; background: rgba(128,192,255,0.1); }\n  .mp-log-line .log-card-link:focus { outline: 1px dotted #a0d0ff; outline-offset: 1px; }\n  .mp-log-line.log-turn-marker { background: rgba(170,200,255,.08); color:#bcd4ff; font-weight:700; padding: 2px 4px; }\n  .mp-log-line.log-ko-line { background: rgba(255,90,90,.10); border-left: 3px solid #ff6b6b; padding-left: 4px; color:#ffb4b4; }   /* ⭐v6.571 昏厥那一行整行標紅 */\n  .mp-log-line.log-victory { background: rgba(255,200,80,.12); color:#ffe082; font-weight:700; padding: 2px 4px; }\n  .mp-log-line.private { color: #d0c0ff; }\n  .log-private-icon { margin-right:.2rem; opacity:.8; font-size:.85em; }\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n        <div class=\"log-body\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n        <div class=\"log-body\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.758</span> <b>對戰紀錄改成時間軸排版、統一用官方卡牌用詞</b><br>對戰紀錄重新排版，用詞統一成官方卡牌的寫法。</summary>\n        <div class=\"log-body\"><ul><li>對戰紀錄每回合有標題，同一個動作的結果收在一起；藍色是自己、橘色是對手。電腦版、手機版、回放、錦標賽戰報都一樣。</li><li>用詞統一成官方卡牌與規則書的寫法，例如「附於」「放置於備戰區」「抽出 2 張卡」「傷害指示物」「使用招式」。</li><li>手機直式的對戰紀錄字放大。</li><li>修正手機版牌組公布欄的排序按鈕全部顯示成深綠色。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正少數情況下回放的勝負沒有跟著更新。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.758</span> <b>對戰紀錄改成時間軸排版、統一用官方卡牌用詞</b><br>對戰紀錄重新排版，用詞統一成官方卡牌的寫法。</summary>\n        <div class=\"log-body\"><ul><li>對戰紀錄每回合有標題，同一個動作的結果收在一起；藍色是自己、橘色是對手。電腦版、手機版、回放、錦標賽戰報都一樣。</li><li>用詞統一成官方卡牌與規則書的寫法，例如「附於」「放置於備戰區」「抽出 2 張卡」「傷害指示物」「使用招式」。</li><li>手機直式的對戰紀錄字放大。</li><li>修正手機版牌組公布欄的排序按鈕全部顯示成深綠色。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正少數情況下回放的勝負沒有跟著更新。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正積分賽獲勝，對戰演練頁的回放卻標成「敗」。打開一次積分賽頁，已經標錯的也會更正。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.746\">\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n        <div class=\"log-body\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.716\">\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.758\n",
  "pairs": [
   [
    "6.758\n",
    "6.757\n"
   ]
  ]
 }
};

export function revertV6758IfPresent(path, source) {
  const edit = V6758_EDITS[path];
  let text = revertV6759IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6758Tail 退回
    assert.equal(text.split(from).length, 2, 'v6758 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
