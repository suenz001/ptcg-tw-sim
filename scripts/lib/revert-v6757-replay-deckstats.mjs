// v6.757 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.756）。
//   歷史守衛的還原鏈由新到舊：revert-v6756 先呼叫本檔，把 v6.757 的改動退回 v6.756。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6758IfPresent } from './revert-v6758-log-timeline.mjs';

export const V6757_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.757';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.757';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.756';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n        const oppArchetypeOf = (cc) => archetypeNameOf(ccToEntries(cc), nameMap, rules);\n        // ⭐v2.28（站長 2026-12-24）休閒與積分賽分開算：積分賽的紀錄本來就帶 ranked:true（v1.93 起）⇒ 同一趟掃描逐筆分桶，不多查一次，舊紀錄也分得出來。\n        const _tally = () => ({ games: 0, wins: 0, losses: 0, draws: 0 });\n        const casualT = _tally(), rankedT = _tally();\n        const casualArch = new Map(), rankedArch = new Map();\n        let scanned = 0, truncated = false;\n        const _cursor = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.deckId': 1, 'p2.deckId': 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, ranked: 1 } })\n          .sort({ endedAt: -1 });\n",
  "pairs": [
   [
    "\n        const oppArchetypeOf = (cc) => archetypeNameOf(ccToEntries(cc), nameMap, rules);\n        // ⭐v2.28（站長 2026-12-24）休閒與積分賽分開算：積分賽的紀錄本來就帶 ranked:true（v1.93 起）⇒ 同一趟掃描逐筆分桶，不多查一次，舊紀錄也分得出來。\n        const _tally = () => ({ games: 0, wins: 0, losses: 0, draws: 0 });\n        const casualT = _tally(), rankedT = _tally();\n        const casualArch = new Map(), rankedArch = new Map();\n        let scanned = 0, truncated = false;\n        const _cursor = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.deckId': 1, 'p2.deckId': 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, ranked: 1 } })\n          .sort({ endedAt: -1 });\n",
    "\n        const oppArchetypeOf = (cc) => archetypeNameOf(ccToEntries(cc), nameMap, rules);\n        const overall = { games: 0, wins: 0, losses: 0, draws: 0 };\n        const byArch = new Map();\n        let scanned = 0, truncated = false;\n        const _cursor = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.deckId': 1, 'p2.deckId': 1, 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })\n          .sort({ endedAt: -1 });\n"
   ],
   [
    "\n          const r = casualSideResult(m.winner, isP1);            // 雙方同一副牌時以 p1 側為準\n          const overall = m.ranked === true ? rankedT : casualT, byArch = m.ranked === true ? rankedArch : casualArch;   // ⭐v2.28\n          overall.games++;\n",
    "\n          const r = casualSideResult(m.winner, isP1);            // 雙方同一副牌時以 p1 側為準\n          overall.games++;\n"
   ],
   [
    "\n        const wr = (w, l) => ((w + l) > 0 ? w / (w + l) : null);\n        const _archRows = (map) => [...map.entries()]\n          .map(([name, v]) => ({ name, games: v.games, wins: v.wins, losses: v.losses, draws: v.draws, winRate: wr(v.wins, v.losses) }))\n          .sort((a, b) => b.games - a.games || String(a.name).localeCompare(String(b.name)));\n        // ── ⭐v6.276 錦標賽勝率（來源與口徑見上方 DECK_STATS_TARCH_CAP 的說明）────────\n",
    "\n        const wr = (w, l) => ((w + l) > 0 ? w / (w + l) : null);\n        // ── ⭐v6.276 錦標賽勝率（來源與口徑見上方 DECK_STATS_TARCH_CAP 的說明）────────\n"
   ],
   [
    "\n            scope: 'online-only',        // 站長裁定：vsAI 與本機雙人不計入\n            games: casualT.games, wins: casualT.wins, losses: casualT.losses, draws: casualT.draws,\n            winRate: wr(casualT.wins, casualT.losses),\n          },\n          vsArchetype: _archRows(casualArch),\n          // ⭐v2.28 積分賽（舊伺服器沒有這個欄位 ⇒ 前端不顯示這一格）\n          ranked: { ...rankedT, winRate: wr(rankedT.wins, rankedT.losses), vsArchetype: _archRows(rankedArch) },\n          // ⭐v6.276（P3a）：錦標賽勝率上線 —— TREGS 報名與歸檔 players[] 從本版起帶 deckId。\n",
    "\n            scope: 'online-only',        // 站長裁定：vsAI 與本機雙人不計入\n            games: overall.games, wins: overall.wins, losses: overall.losses, draws: overall.draws,\n            winRate: wr(overall.wins, overall.losses),\n          },\n          vsArchetype: [...byArch.entries()]\n            .map(([name, v]) => ({ name, games: v.games, wins: v.wins, losses: v.losses, draws: v.draws, winRate: wr(v.wins, v.losses) }))\n            .sort((a, b) => b.games - a.games || String(a.name).localeCompare(String(b.name))),\n          // ⭐v6.276（P3a）：錦標賽勝率上線 —— TREGS 報名與歸檔 players[] 從本版起帶 deckId。\n"
   ]
  ]
 },
 "src/lib/decks/deck-stats.ts": {
  "marker": "\n  vsArchetype: DeckStatsArchetypeRow[];\n  /** ⭐v6.757 積分賽（伺服器 v2.28 起與休閒分開）；舊伺服器沒有 ⇒ null，畫面不顯示這一格。 */\n  ranked: (DeckStatsTally & { vsArchetype: DeckStatsArchetypeRow[] }) | null;\n  /**\n",
  "pairs": [
   [
    "\n  vsArchetype: DeckStatsArchetypeRow[];\n  /** ⭐v6.757 積分賽（伺服器 v2.28 起與休閒分開）；舊伺服器沒有 ⇒ null，畫面不顯示這一格。 */\n  ranked: (DeckStatsTally & { vsArchetype: DeckStatsArchetypeRow[] }) | null;\n  /**\n",
    "\n  vsArchetype: DeckStatsArchetypeRow[];\n  /**\n"
   ],
   [
    "\n  const t = (body.tournament ?? {}) as Record<string, unknown>;\n  const k = (body.ranked && typeof body.ranked === 'object' ? body.ranked : null) as Record<string, unknown> | null;\n  const rows = Array.isArray(body.vsArchetype) ? (body.vsArchetype as Record<string, unknown>[]) : [];\n",
    "\n  const t = (body.tournament ?? {}) as Record<string, unknown>;\n  const rows = Array.isArray(body.vsArchetype) ? (body.vsArchetype as Record<string, unknown>[]) : [];\n"
   ],
   [
    "\n    vsArchetype: rows.map(archRow),\n    ranked: k ? {\n      games: toInt(k.games), wins: toInt(k.wins), losses: toInt(k.losses), draws: toInt(k.draws), winRate: toRate(k.winRate),\n      vsArchetype: Array.isArray(k.vsArchetype) ? k.vsArchetype.map(archRow) : [],\n    } : null,\n    tournament: {\n",
    "\n    vsArchetype: rows.map(archRow),\n    tournament: {\n"
   ]
  ]
 },
 "src/lib/game/replay-record.ts": {
  "marker": "\n  lastKey: string;\n  /** ⭐v6.757 已存檔的勝負（座位編號或 draw）；之後變了要重存 */\n  endKey?: string;\n}\n",
  "pairs": [
   [
    "\n  lastKey: string;\n  /** ⭐v6.757 已存檔的勝負（座位編號或 draw）；之後變了要重存 */\n  endKey?: string;\n}\n",
    "\n  lastKey: string;\n}\n"
   ]
  ]
 },
 "src/lib/game/replay-store.ts": {
  "marker": "\n\n/** ⭐v6.757 存檔與更正依序執行：同一局先後存兩次、或更正比存檔早到時，不會互相漏看。 */\nlet _tail: Promise<unknown> = Promise.resolve();\nfunction inOrder<T>(fn: () => Promise<T>): Promise<T> { const p = _tail.then(fn, fn); _tail = p.catch(() => {}); return p; }\n\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport function saveReplay(data: ReplayData): Promise<string | null> { return inOrder(() => saveReplayNow(data)); }\nasync function saveReplayNow(data: ReplayData): Promise<string | null> {\n  const db = await openDb(); if (!db) return null;\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.757 存檔與更正依序執行：同一局先後存兩次、或更正比存檔早到時，不會互相漏看。 */\nlet _tail: Promise<unknown> = Promise.resolve();\nfunction inOrder<T>(fn: () => Promise<T>): Promise<T> { const p = _tail.then(fn, fn); _tail = p.catch(() => {}); return p; }\n\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport function saveReplay(data: ReplayData): Promise<string | null> { return inOrder(() => saveReplayNow(data)); }\nasync function saveReplayNow(data: ReplayData): Promise<string | null> {\n  const db = await openDb(); if (!db) return null;\n",
    "\n\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport async function saveReplay(data: ReplayData): Promise<string | null> {\n  const db = await openDb(); if (!db) return null;\n"
   ],
   [
    "\n\n/**\n * ⭐v6.757 用伺服器計分的勝敗更正這台裝置的回放標示（已存的舊回放也會修好）。只改摘要，不動盤面；資料沒變就不寫。\n *   讀和寫在同一筆交易裡，不會蓋掉同時在存的回放。回傳更正了幾份。\n */\nexport function correctReplayResults(truth: readonly ReplayTruth[]): Promise<number> { return inOrder(() => correctNow(truth)); }\nexport interface ReplayTruth { gameId?: string | null; won: boolean | null; oppNick?: string }\n/** 摘要改成這個勝敗；有改才回 true。 */\nexport function applyReplayResult(m: ReplayMeta, won: boolean): boolean {\n  const result = won ? 'win' as const : 'loss' as const;\n  if ((m.viewerSeat !== 0 && m.viewerSeat !== 1) || m.result === result) return false;\n  m.result = result; m.winnerName = (won === (m.viewerSeat === 0) ? m.p1name : m.p2name) ?? null;\n  return true;\n}\nasync function correctNow(truth: readonly ReplayTruth[]): Promise<number> {\n  const want = new Map<string, ReplayTruth>();\n  for (const t of truth) if (t.gameId && typeof t.won === 'boolean') want.set(t.gameId, t);\n  if (!want.size) return 0;\n  const db = await openDb(); if (!db) return 0;\n  let n = 0;\n  try {\n    const ok = await txWrite(db, (s) => {\n      const req = s.getAll() as IDBRequest<Row[]>;\n      req.onsuccess = () => {\n        for (const r of req.result) {\n          const t = r.meta ? want.get(String(r.meta.gameId).slice(0, 80)) : undefined;\n          if (r.id === IN_PROGRESS_ID || !r.meta || !t) continue;\n          const m = { ...r.meta };\n          // 回放存在裝置、不分帳號：記錄的那一側就是我的「對手」⇒ 這份是對手的帳號在同一台裝置存的，標示本來就對\n          const own = m.viewerSeat === 1 ? m.p2name : m.p1name, opp = m.viewerSeat === 1 ? m.p1name : m.p2name;\n          if (t.oppNick && own === t.oppNick && opp !== t.oppNick) continue;\n          if (!applyReplayResult(m, t.won === true)) continue;\n          s.put({ ...r, meta: m });\n          n++;\n        }\n      };\n    });\n    return ok ? n : 0;\n  } catch { return 0; } finally { db.close(); }\n}\n\nexport async function loadReplay(id: string): Promise<ReplayData | null> {\n",
    "\n\nexport async function loadReplay(id: string): Promise<ReplayData | null> {\n"
   ],
   [
    "\n    const r = await parseReplayBytes(new Uint8Array(row.gz));\n    if (!('data' in r)) return null;\n    if (row.meta?.result) { r.data.meta.result = row.meta.result; r.data.meta.winnerName = row.meta.winnerName; }   // ⭐v6.757 摘要更正過勝敗 ⇒ 下載的檔也一致\n    return r.data;\n  } catch { return null; } finally { db.close(); }\n",
    "\n    const r = await parseReplayBytes(new Uint8Array(row.gz));\n    return 'data' in r ? r.data : null;\n  } catch { return null; } finally { db.close(); }\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.757';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.757';\n",
    "\n */\nexport const VERSION = '6.756';\n"
   ]
  ]
 },
 "src/routes/+layout.svelte": {
  "marker": "\n  import { VERSION } from '$lib/version';\n  import { startIosViewportFix } from '$lib/ios-viewport-fix';   // ⭐v6.757 iOS 鍵盤收起後底部選單停在畫面中間\n  import { routeTitleFor } from '$lib/route-titles';\n",
  "pairs": [
   [
    "\n  import { VERSION } from '$lib/version';\n  import { startIosViewportFix } from '$lib/ios-viewport-fix';   // ⭐v6.757 iOS 鍵盤收起後底部選單停在畫面中間\n  import { routeTitleFor } from '$lib/route-titles';\n",
    "\n  import { VERSION } from '$lib/version';\n  import { routeTitleFor } from '$lib/route-titles';\n"
   ],
   [
    "\n  afterNavigate((nav) => { try { const t = routeTitleFor((nav.to && nav.to.url && nav.to.url.pathname) || location.pathname, base); if (t) document.title = t; } catch { /* 標題設不了不影響頁面 */ } });\n\n  // ⭐v6.757 換頁前收鍵盤、換頁後確認一次（規則見 $lib/ios-viewport-fix.ts；非 iOS 什麼都不做）\n  let vpFix: ReturnType<typeof startIosViewportFix> | null = null;\n  beforeNavigate((nav) => { try { const p = nav.to && nav.to.url && nav.to.url.pathname; if (p && p !== location.pathname) vpFix?.blurForNavigation(); } catch { /* 收不掉不影響換頁 */ } });\n  afterNavigate(() => vpFix?.check());\n\n",
    "\n  afterNavigate((nav) => { try { const t = routeTitleFor((nav.to && nav.to.url && nav.to.url.pathname) || location.pathname, base); if (t) document.title = t; } catch { /* 標題設不了不影響頁面 */ } });\n\n"
   ],
   [
    "\n    initTracking();\n    try { vpFix = startIosViewportFix(window); } catch { /* 舊瀏覽器：維持原樣 */ }\n    // v5.968 version-skew 保險：新版部署後，開著舊分頁 lazy import 舊 hash chunk 若 404(chunk load error)\n",
    "\n    initTracking();\n    // v5.968 version-skew 保險：新版部署後，開著舊分頁 lazy import 舊 hash chunk 若 404(chunk load error)\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n          </div>\n          {#if statsData.ranked}\n            <div class=\"ds-card\">\n              <div class=\"ds-card-h\">積分賽</div>\n              <div class=\"ds-rate\">{fmtWinRate(statsData.ranked.winRate)}</div>\n              <div class=\"ds-sub\">{statsData.ranked.games} 場：{statsData.ranked.wins} 勝 {statsData.ranked.losses} 敗{#if statsData.ranked.draws > 0} {statsData.ranked.draws} 平{/if}</div>\n            </div>\n          {/if}\n          <div class=\"ds-card\">\n",
  "pairs": [
   [
    "\n          </div>\n          {#if statsData.ranked}\n            <div class=\"ds-card\">\n              <div class=\"ds-card-h\">積分賽</div>\n              <div class=\"ds-rate\">{fmtWinRate(statsData.ranked.winRate)}</div>\n              <div class=\"ds-sub\">{statsData.ranked.games} 場：{statsData.ranked.wins} 勝 {statsData.ranked.losses} 敗{#if statsData.ranked.draws > 0} {statsData.ranked.draws} 平{/if}</div>\n            </div>\n          {/if}\n          <div class=\"ds-card\">\n",
    "\n          </div>\n          <div class=\"ds-card\">\n"
   ],
   [
    "\n        </div>\n        <h4 class=\"ds-h4\">對各牌組原型的勝率{#if tournReady || statsData.ranked}（休閒）{/if}</h4>\n        {#if statsData.vsArchetype.length === 0}\n",
    "\n        </div>\n        <h4 class=\"ds-h4\">對各牌組原型的勝率{#if tournReady}（休閒）{/if}</h4>\n        {#if statsData.vsArchetype.length === 0}\n"
   ],
   [
    "\n                {#each statsData.vsArchetype as row (row.name)}\n                  <tr>\n                    <td class=\"ds-name\">{row.name}</td>\n                    <td>{row.games}</td>\n                    <td>{row.wins} 勝 {row.losses} 敗{#if row.draws > 0} {row.draws} 平{/if}</td>\n                    <td class:ds-good={row.winRate !== null && row.winRate >= 0.55} class:ds-bad={row.winRate !== null && row.winRate <= 0.45}>{fmtWinRate(row.winRate)}</td>\n                  </tr>\n                {/each}\n              </tbody>\n            </table>\n          </div>\n        {/if}\n        {#if statsData.ranked && statsData.ranked.vsArchetype.length > 0}\n          <h4 class=\"ds-h4\">對各牌組原型的勝率（積分賽）</h4>\n          <div class=\"ds-table-wrap\">\n            <table class=\"ds-table\">\n              <thead>\n                <tr><th>對手的牌組原型</th><th>場次</th><th>勝敗</th><th>勝率</th></tr>\n              </thead>\n              <tbody>\n                {#each statsData.ranked.vsArchetype as row (row.name)}\n                  <tr>\n",
    "\n                {#each statsData.vsArchetype as row (row.name)}\n                  <tr>\n"
   ],
   [
    "\n  .ds-err { color: #b00020; }\n  .ds-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 0.6rem; margin: 0.6rem 0 0.2rem; }\n  .ds-card { border: 1px solid #e0e0e0; border-radius: 10px; padding: 0.6rem 0.75rem; background: #fafafa; }\n",
    "\n  .ds-err { color: #b00020; }\n  .ds-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin: 0.6rem 0 0.2rem; }\n  .ds-card { border: 1px solid #e0e0e0; border-radius: 10px; padding: 0.6rem 0.75rem; background: #fafafa; }\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, correctReplayResults, applyReplayResult, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n",
  "pairs": [
   [
    "\n  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, correctReplayResults, applyReplayResult, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n",
    "\n  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n"
   ],
   [
    "\n  let _replayLastHalf = '';\n  let lastSavedReplay = $state.raw<ReplayData | null>(null);   // ⭐v6.757 raw：下面用 === 比對是不是同一份（一般 $state 會包一層，永遠不相等 ⇒ 一直停在「正在存」）\n  // ⭐v6.600 復盤要標的雙方牌組（站長：我方＝自己取的牌組名稱、對手＝牌組原型）。\n",
    "\n  let _replayLastHalf = '';\n  let lastSavedReplay = $state<ReplayData | null>(null);\n  // ⭐v6.600 復盤要標的雙方牌組（站長：我方＝自己取的牌組名稱、對手＝牌組原型）。\n"
   ],
   [
    "\n    }\n    // ⭐v6.757 站長回報：積分賽獲勝，回放卻標「敗」。原本只認「第一次看到的結束畫面」；之後對局又繼續（悔棋、伺服器盤面較新）\n    //   或勝負被伺服器那一份更正時，存下來的還是舊結果 ⇒ 繼續打就作廢、勝負變了就重存（同一局只留一份）。\n    if (g.phase === 'playing' && _replayFinalizedId === g.id) { _replayFinalizedId = ''; lastSavedReplay = null; lastReplayStored = false; replaySaveState = 'none'; }\n    const _end = String(g.winner ?? 'draw');\n    if (g.phase === 'game-over' && (_replayFinalizedId !== g.id || (rec.endKey !== undefined && rec.endKey !== _end)) && rec.steps.length > 0) {\n      _replayFinalizedId = g.id; rec.endKey = _end;\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n",
    "\n    }\n    if (g.phase === 'game-over' && _replayFinalizedId !== g.id && rec.steps.length > 0) {\n      _replayFinalizedId = g.id;\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n"
   ],
   [
    "\n    const g = game as any;\n    // ⭐v6.757 回報過的同一局又繼續打（房間其實還沒結束）⇒ 打完要再回報一次\n    if (g && g.phase === 'playing' && rkReportedFor && rkReportedFor === rkRoomCode && rkResultGameId === String(g.id ?? '')) { rkReportedFor = ''; rkResultText = ''; }\n    if (!rkRoomCode || roomCode !== rkRoomCode || !g || g.phase !== 'game-over') return;\n",
    "\n    const g = game as any;\n    if (!rkRoomCode || roomCode !== rkRoomCode || !g || g.phase !== 'game-over') return;\n"
   ],
   [
    "\n          if (r.result?.gameId) rkResultGameId = r.result.gameId;   // 伺服器計的是哪一局就顯示在哪一局\n          if (r.result?.scored && r.result.gameId) {   // ⭐v6.757 回放的勝敗以計分結果為準（已存的、結算視窗正要下載的都改）\n            if (lastSavedReplay?.meta?.gameId === r.result.gameId) applyReplayResult(lastSavedReplay.meta, r.result.won);\n            void correctReplayResults([{ gameId: r.result.gameId, won: r.result.won }]);\n          }\n          rkResultText = rankedResultText(r.result, rkStatus?.tiers) || '🏆 積分賽：已結算';\n",
    "\n          if (r.result?.gameId) rkResultGameId = r.result.gameId;   // 伺服器計的是哪一局就顯示在哪一局\n          rkResultText = rankedResultText(r.result, rkStatus?.tiers) || '🏆 積分賽：已結算';\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  import { casualMatchAvailable } from '$lib/casual-match/match-api';\n  import { listReplays, correctReplayResults } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n",
  "pairs": [
   [
    "\n  import { casualMatchAvailable } from '$lib/casual-match/match-api';\n  import { listReplays, correctReplayResults } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n",
    "\n  import { casualMatchAvailable } from '$lib/casual-match/match-api';\n  import { listReplays } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n"
   ],
   [
    "\n  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */\n  async function readReplays(seq: number) { if (!hist?.length) return; await correctReplayResults(hist.filter((h) => h.state === 'scored')); /* ⭐v6.757 回放標的勝敗跟積分賽紀錄一致 */ const l = await listReplays().catch(() => []); if (seq === loadSeq) replays = rankedReplayMap(l); }\n\n",
    "\n  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */\n  async function readReplays(seq: number) { if (!hist?.length) return; const l = await listReplays().catch(() => []); if (seq === loadSeq) replays = rankedReplayMap(l); }\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n        <div class=\"log-body\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n        <div class=\"log-body\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正積分賽獲勝，對戰演練頁的回放卻標成「敗」。打開一次積分賽頁，已經標錯的也會更正。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.757</span> <b>牌組戰績分成休閒、積分賽、錦標賽，修正回放勝負與手機選單位置</b><br>牌組頁的戰績現在分三種看。</summary>\n        <div class=\"log-body\"><ul><li>牌組戰績（🔍）分成休閒、積分賽、錦標賽，各自有勝率與對各牌組原型的勝率。以前打過的積分賽也會分出來。</li><li>修正積分賽獲勝，對戰演練頁的回放卻標成「敗」。打開一次積分賽頁，已經標錯的也會更正。</li><li>修正 iPhone 收起鍵盤後，底部選單有時停在畫面中間。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.745\">\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n        <div class=\"log-body\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.715\">\n        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.757\n",
  "pairs": [
   [
    "6.757\n",
    "6.756\n"
   ]
  ]
 }
};

export function revertV6757IfPresent(path, source) {
  const edit = V6757_EDITS[path];
  let text = revertV6758IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6757Tail 退回
    assert.equal(text.split(from).length, 2, 'v6757 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
