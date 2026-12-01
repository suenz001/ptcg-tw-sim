// v6.680 的精確歷史還原（診斷碼：+page.svelte、pool.ts），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 1aea7639（v6.679）。
// 鏈：v6.681 起由 revert-v6681 接在本檔前面；revert-v6679 的 revertV6679IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6681IfPresent } from './revert-v6681-stale-replay.mjs';   // v6.681 由新到舊

export const V6680_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "  .pool-stale-banner .btn-primary{ flex:none; white-space:nowrap; }\n  /* v6.680 診斷碼：橫幅最下面一整行小字（截圖回報用） */\n  .pool-stale-banner{ flex-wrap:wrap; }\n  .pool-stale-diag{ order:9; flex-basis:100%; font-size:.72rem; opacity:.85; word-break:break-all; line-height:1.3; }\n  .pool-stale-x{ flex:none; background:none; border:none; color:#ffe2c4; font-size:1.1rem; padding:.2rem .4rem; cursor:pointer; }\n",
   "  .pool-stale-banner .btn-primary{ flex:none; white-space:nowrap; }\n  .pool-stale-x{ flex:none; background:none; border:none; color:#ffe2c4; font-size:1.1rem; padding:.2rem .4rem; cursor:pointer; }\n"
  ],
  [
   "      <span>⚠️ 這場有網頁還不認得的卡（可能是新卡包），會顯示空白、也可能無法出招。{#if isTournament}更新後會自動回到對局。{:else if mode === 'online'}更新後在線上大廳按「回到房間」。{/if}</span>\n      <small class=\"pool-stale-diag\">{poolDiagText(game)}</small>\n      <button class=\"btn-primary\" disabled={poolStaleUpdating} onclick={poolStaleUpdateNow}>{poolStaleUpdating ? '更新中…' : '🔄 更新網站'}</button>\n",
   "      <span>⚠️ 這場有網頁還不認得的卡（可能是新卡包），會顯示空白、也可能無法出招。{#if isTournament}更新後會自動回到對局。{:else if mode === 'online'}更新後在線上大廳按「回到房間」。{/if}</span>\n      <button class=\"btn-primary\" disabled={poolStaleUpdating} onclick={poolStaleUpdateNow}>{poolStaleUpdating ? '更新中…' : '🔄 更新網站'}</button>\n"
  ],
  [
   "    const gid = (game?.id as string | undefined) ?? null;\n    if (gid !== _poolStaleGameId) {\n      _poolStaleGameId = gid; poolUnknownCardIds = []; poolStaleCollapsed = false;\n      if (_poolStateRetryTimer !== null) { clearTimeout(_poolStateRetryTimer); _poolStateRetryTimer = null; }   // ⭐v6.680\n    }\n  });\n",
   "    const gid = (game?.id as string | undefined) ?? null;\n    if (gid !== _poolStaleGameId) { _poolStaleGameId = gid; poolUnknownCardIds = []; poolStaleCollapsed = false; }\n  });\n"
  ],
  [
   "    poolUnknownCardIds = still.length > 0 && Array.isArray(failedSets) && failedSets.length === 0 && cardDataRetryAfterMs() === 0 ? still : [];\n    // ⭐v6.680（審查找到的缺卡路徑）卡包下載失敗後，原本要等下一次盤面更新才會再補載；\n    //   輪到自己出招時對手不動 ⇒ 沒有盤面更新 ⇒ 那張卡整個回合都是「?」、按招式就出錯。\n    //   ⇒ 還缺卡、而且是下載失敗（或對照表失敗）⇒ 等退避結束自己再補載一次（只排一個；換局清掉）。只抓靜態卡包檔，退避 5／15／60 秒。\n    if (still.length > 0 && (failedSets === null || failedSets.length > 0) && _poolStateRetryTimer === null) {\n      _poolStateRetryTimer = setTimeout(() => { _poolStateRetryTimer = null; if (game) void ensurePoolForStateIds(game); }, Math.max(5000, cardDataRetryAfterMs(failedSets ?? []) + 300));   // 下限 5 秒：失敗卻沒有退避紀錄時也不會每 300ms 重跑\n    }\n  }\n  let _poolStateRetryTimer: ReturnType<typeof setTimeout> | null = null;\n  // ⭐v6.680 診斷碼：盤面上找不到的卡（與引擎 getCard 同樣只查原 id）各自的載入狀態＋卡池張數＋版本＋錯誤訊息。\n  //   只在玩家畫面上顯示（截圖回報用），不回傳伺服器。\n  function poolDiagText(state: any, err?: unknown, actionType?: string): string {\n    try {\n      const m = err ? String((err as { message?: unknown })?.message ?? err).slice(0, 60) : '';\n      const miss = [...new Set(collectStateCardIds(state).filter((id) => !pool.has(id)))];\n      // 錯誤訊息裡點名的卡號（引擎 getCard 丟的）不在盤面收集範圍時也一起查（審查 P2-2）\n      const named = /Card not found in pool: (\\S+)/.exec(m)?.[1];\n      if (named && !miss.includes(named) && !pool.has(named)) miss.unshift(named);\n      const parts: string[] = [];\n      parts.push(miss.length ? '缺 ' + cardDataDiag(miss.slice(0, 3), (id) => pool.has(id)).join('、') + (miss.length > 3 ? ` 等${miss.length}張` : '') : '不缺卡');\n      parts.push('卡池 ' + pool.size);\n      parts.push('v' + VERSION);\n      parts.push(isTournament ? (isSpectator ? '錦標賽觀戰' : '錦標賽') : mode === 'online' ? (isSpectator ? '觀戰' : '線上') : (mode ?? '?'));\n      const pend = (state as { pendingSelection?: { type?: string } } | null)?.pendingSelection?.type;\n      if (actionType) parts.push(actionType + (pend ? '/' + pend : ''));\n      if (m) parts.push(m);\n      return '診斷碼：' + parts.join('｜');\n    } catch { return '診斷碼：（無法產生）'; }\n  }\n",
   "    poolUnknownCardIds = still.length > 0 && Array.isArray(failedSets) && failedSets.length === 0 && cardDataRetryAfterMs() === 0 ? still : [];\n  }\n"
  ],
  [
   "  async function ensurePoolForStateIds(state: any): Promise<void> {\n    // ⭐v6.680 盤面卡號的收集抽成葉子模組（診斷碼共用同一份）；錦標賽隱藏佔位 id 照舊不收（v6.150）、競技場照舊收（v6.677）\n    const ids = collectStateCardIds(state);\n    if (ids.length === 0) return;\n",
   "  async function ensurePoolForStateIds(state: any): Promise<void> {\n    const ps = state && state.players;\n    if (!Array.isArray(ps)) return;\n    const ids: string[] = [];\n    // v6.150：錦標賽伺服器把**對手隱藏區**（手牌/牌庫/獎賞）的 cardId 換成佔位 id。\n    //   它不是真卡、永遠不在 pool 裡 ⇒ 不濾掉的話 `ids.every(pool.has)` 永遠 false，\n    //   每次盤面更新都會走 loadDeckSets → missingIds 非空 → loadAllSets() 把 40 個卡包\n    //   重建一次 Map（觀戰端從 v0.68 起就一直在做這件事，同步修掉）。\n    const HIDDEN_CARD_ID = '__HIDDEN__';\n    const pushInst = (it: any) => {\n      if (!it) return;\n      if (it.cardId && String(it.cardId) !== HIDDEN_CARD_ID) ids.push(String(it.cardId));\n      if (Array.isArray(it.energyAttached)) for (const e of it.energyAttached) if (e && e.cardId) ids.push(String(e.cardId));\n      if (it.toolAttached && it.toolAttached.cardId) ids.push(String(it.toolAttached.cardId));\n      if (Array.isArray(it.extraTools)) for (const t of it.extraTools) if (t && t.cardId) ids.push(String(t.cardId));\n      if (Array.isArray(it.evolvedFromStack)) for (const s of it.evolvedFromStack) if (s && s.cardId) ids.push(String(s.cardId));\n    };\n    // ⭐v6.677 場上的競技場（含傳說競技場的另一半）也要算：原本漏收，別人牌組的競技場會顯示不出來\n    pushInst(state.activeStadium);\n    pushInst(state.activeStadiumPartner);\n    for (const pl of ps) {\n      if (!pl) continue;\n      pushInst(pl.active);\n      for (const z of ['bench', 'hand', 'deck', 'discard', 'prizes'] as const) {\n        const arr = pl[z];\n        if (Array.isArray(arr)) for (const it of arr) pushInst(it);\n      }\n    }\n    if (ids.length === 0) return;\n"
  ],
  [
   "        } else {\n          try { alert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n          void ensurePoolForStateIds(game);\n",
   "        } else {\n          try { alert('這個動作發生錯誤，已略過。若持續卡住，請按「投降」結束本局，或重新整理頁面。'); } catch { /* ignore */ }\n          void ensurePoolForStateIds(game);\n"
  ],
  [
   "          poolStaleCollapsed = false;\n          try { alert('這場有網頁還不認得的卡（可能是新卡包），所以這個動作做不了。請按畫面上方的「🔄 更新網站」' + (mode === 'online' ? '，更新後在線上大廳按「回到房間」。' : '。') + '\\n\\n' + poolDiagText(game, err, (action as { type?: string })?.type)); } catch { /* ignore */ }\n        } else {\n",
   "          poolStaleCollapsed = false;\n          try { alert('這場有網頁還不認得的卡（可能是新卡包），所以這個動作做不了。請按畫面上方的「🔄 更新網站」' + (mode === 'online' ? '，更新後在線上大廳按「回到房間」。' : '。')); } catch { /* ignore */ }\n        } else {\n"
  ],
  [
   "    if (_poolWaitTimer !== null) { clearTimeout(_poolWaitTimer); _poolWaitTimer = null; }   // v6.677\n    if (_poolStateRetryTimer !== null) { clearTimeout(_poolStateRetryTimer); _poolStateRetryTimer = null; }   // v6.680\n    // >>> v6467-destroy-timers\n",
   "    if (_poolWaitTimer !== null) { clearTimeout(_poolWaitTimer); _poolWaitTimer = null; }   // v6.677\n    // >>> v6467-destroy-timers\n"
  ],
  [
   "  import { migrateCardId } from '$lib/decks/cardIdMigration';   // ⭐v6.677 卡池補載的比對用 migrate 後的 id（與 loadDeckSets 同一份）\n  import { loadAllSetsSettled, cardDataRetryAfterMs, cardDataDiag } from '$lib/cards/pool';   // ⭐v6.677 對戰補載：失敗的卡包不連累其他；建局重試依退避排程（v6.680 診斷碼）\n  import { collectStateCardIds } from '$lib/cards/state-card-ids';   // ⭐v6.680 盤面卡號（補載與診斷碼共用）\n  import { getBroadcastConfig, type BroadcastConfig } from '$lib/game/broadcast';\n",
   "  import { migrateCardId } from '$lib/decks/cardIdMigration';   // ⭐v6.677 卡池補載的比對用 migrate 後的 id（與 loadDeckSets 同一份）\n  import { loadAllSetsSettled, cardDataRetryAfterMs } from '$lib/cards/pool';   // ⭐v6.677 對戰補載：失敗的卡包不連累其他；建局重試依退避排程\n  import { getBroadcastConfig, type BroadcastConfig } from '$lib/game/broadcast';\n"
  ]
 ],
 "src/lib/cards/pool.ts": [
  [
   "  cardSetMapInflight = (async () => {\n    const { data, fresh } = await _fetchCardJson<Record<string, string>>('card-set-map.json', 'card-set-map.json', fetchFn, 'object');   // ⭐v6.677（v6.680 檢查形狀）\n    if (fresh) cardSetMapCache = data;\n",
   "  cardSetMapInflight = (async () => {\n    const { data, fresh } = await _fetchCardJson<Record<string, string>>('card-set-map.json', 'card-set-map.json', fetchFn);   // ⭐v6.677\n    if (fresh) cardSetMapCache = data;\n"
  ],
  [
   "\n/**\n * ⭐v6.680 診斷碼（站長 2026-12-01：玩家回報對手的卡 HP 0/0、不能攻擊，版本 ≥ 6.677 仍發生、伺服器資料實查無缺卡）。\n *   對每個找不到的卡號，回報它在「這個網頁」的載入狀態，讓玩家截圖就能看出卡在哪一步。只讀記憶體，不發請求。\n *   例：「20184(M7:已載入)」「20184(M7:失敗2次/12s後重試)」「20184(對照表沒有)」「20184(對照表:未載入)」\n */\nexport function cardDataDiag(cardIds: readonly string[], poolHas?: (id: string) => boolean): string[] {\n  const now = Date.now();\n  const st = (key: string, loaded: boolean, inflightNow: boolean): string => {\n    const f = _fail.get(key);\n    if (f) { const left = Math.ceil((f.until - now) / 1000); return `失敗${f.n}次${f.why}` + (left > 0 ? `/${left}s後重試` : '/可重試') + (_stale.has(key) ? '/用舊資料' : ''); }\n    if (loaded) return '已載入';\n    if (inflightNow) return '下載中';\n    return '未載入';\n  };\n  return cardIds.map((raw) => {\n    const id = String(raw);\n    const mid = migrateCardId(id);\n    const tag = id + (mid !== id ? '→' + mid : '');\n    const staleMap = !cardSetMapCache && _stale.has('card-set-map.json');\n    const map = cardSetMapCache ?? (_stale.get('card-set-map.json') as Record<string, string> | undefined) ?? null;\n    if (!map) return `${tag}(對照表:${st('card-set-map.json', false, !!cardSetMapInflight)})`;\n    const code = map[mid];\n    if (!code) return `${tag}(對照表${staleMap ? '(舊)' : ''}沒有/idx:${st('cards/index.json', !!indexCache, !!indexInflight)})`;\n    const set = setCache.get(code);\n    const s = st('set:' + code, !!set, inflight.has(code));\n    const inSet = set ? set.some((c) => c && String(c.id) === mid) : null;\n    const extra = inSet === false ? `/卡包裡沒有(n${set!.length})` : inSet && poolHas && !poolHas(id) ? (poolHas(mid) ? '/池有新號' : '/未併入') : '';\n    return `${tag}(${code}:${s}${extra})`;\n  });\n}\n\n/** Build a Map<cardId, Card> for quick lookup during validation. */\n",
   "\n/** Build a Map<cardId, Card> for quick lookup during validation. */\n"
  ],
  [
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key, 'S'); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n",
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n"
  ],
  [
   "    let data: T;\n    try { data = (await res.json()) as T; } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'J'); throw e; }\n    // ⭐v6.680（審查 P2-4）內容形狀不對（例如 200 但回的是 HTML 錯誤頁轉成的物件）⇒ 當成失敗、進退避，不可以當成功快取\n    const okShape = shape === 'array' ? Array.isArray(data) : (!!data && typeof data === 'object' && !Array.isArray(data));\n    if (!okShape) { _noteFail(key, 'J'); throw new Error(`${rel}：內容格式不對`); }\n    return _finishCardJson(key, res, data);\n",
   "    let data: T;\n    try { data = (await res.json()) as T; } catch (e) { _noteFail(key); throw e; }\n    return _finishCardJson(key, res, data);\n"
  ],
  [
   "  try {\n    try { res = await fetchFn(cardDataUrl(base, rel), ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'N'); throw e; }\n    if (!res.ok) { _noteFail(key, 'H' + res.status); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }\n    let data: T;\n",
   "  try {\n    try { res = await fetchFn(cardDataUrl(base, rel), ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key); throw e; }\n    if (!res.ok) { _noteFail(key); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }\n    let data: T;\n"
  ],
  [
   "/** 下載一個卡包資料檔。回傳 { data, fresh }：fresh=false ＝ 是 service worker 退回的舊資料，呼叫端不可以快取。 */\nasync function _fetchCardJson<T>(key: string, rel: string, fetchFn: typeof fetch, shape: 'array' | 'object' = 'array'): Promise<{ data: T; fresh: boolean }> {\n  const f = _fail.get(key);\n",
   "/** 下載一個卡包資料檔。回傳 { data, fresh }：fresh=false ＝ 是 service worker 退回的舊資料，呼叫端不可以快取。 */\nasync function _fetchCardJson<T>(key: string, rel: string, fetchFn: typeof fetch): Promise<{ data: T; fresh: boolean }> {\n  const f = _fail.get(key);\n"
  ],
  [
   "  const n = (_fail.get(key)?.n ?? 0) + 1;\n  _fail.set(key, { until: Date.now() + CARD_DATA_BACKOFF_MS[Math.min(n, CARD_DATA_BACKOFF_MS.length) - 1], n, why });\n}\n",
   "  const n = (_fail.get(key)?.n ?? 0) + 1;\n  _fail.set(key, { until: Date.now() + CARD_DATA_BACKOFF_MS[Math.min(n, CARD_DATA_BACKOFF_MS.length) - 1], n });\n}\n"
  ],
  [
   "const _stale = new Map<string, unknown>();\nfunction _noteFail(key: string, why = '?'): void {\n  const n = (_fail.get(key)?.n ?? 0) + 1;\n",
   "const _stale = new Map<string, unknown>();\nfunction _noteFail(key: string): void {\n  const n = (_fail.get(key)?.n ?? 0) + 1;\n"
  ],
  [
   "export const CARD_DATA_FETCH_TIMEOUT_MS = 20000;\n// ⭐v6.680 why（診斷碼用）：N＝網路錯誤、T＝逾時中止、H＋狀態碼、J＝內容不是預期的 JSON、S＝service worker 退回舊資料\nconst _fail = new Map<string, { until: number; n: number; why: string }>();\nconst _stale = new Map<string, unknown>();\n",
   "export const CARD_DATA_FETCH_TIMEOUT_MS = 20000;\nconst _fail = new Map<string, { until: number; n: number }>();\nconst _stale = new Map<string, unknown>();\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6680_MARKERS = {"src/routes/game/+page.svelte": [0, 2, 3], "src/lib/cards/pool.ts": [0, 1, 3]};

export function revertV6680IfPresent(path, source) {
  let text = revertV6681IfPresent(path, normEol(String(source)));   // ⭐v6.681 由新到舊：先退回 v6.681
  const pairs = V6680_PAIRS[path];
  if (!pairs || V6680_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6680 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
