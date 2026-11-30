// v6.677 的精確歷史還原（卡包重抓＋暗碼迷的解讀標號：+page.svelte、pool.ts、slowking_lucario_deck.ts、service-worker.ts、deck-posts），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 9b527304（v6.676）。
// 鏈：v6.678 起由 revert-v6678 接在本檔前面；revert-v6676 的 revertV6676IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6678IfPresent } from './revert-v6678-local-replay.mjs';   // v6.678 由新到舊

export const V6677_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "  .sel-check{ position:absolute; top:2px; right:4px; font-size:.9rem; color:#aaff44; font-weight:700; }\n  /* v6.677 放回牌庫上方的位置（1＝最上面） */\n  .sel-top-pos{ position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); min-width:2.2rem; height:2.2rem; padding:0 .3rem; border-radius:50%; background:rgba(20,30,60,.88); border:2px solid #ffd54a; color:#ffd54a; font-size:1.4rem; font-weight:800; line-height:2rem; text-align:center; pointer-events:none; box-shadow:0 0 6px rgba(0,0,0,.7); }\n  .sel-empty{ color:#666; font-size:.85rem; grid-column:1/-1; text-align:center; padding:1rem; }\n",
   "  .sel-check{ position:absolute; top:2px; right:4px; font-size:.9rem; color:#aaff44; font-weight:700; }\n  .sel-empty{ color:#666; font-size:.85rem; grid-column:1/-1; text-align:center; padding:1rem; }\n"
  ],
  [
   "                    {#if selectionPicked.has(item.iid)}<span class=\"sel-check\">✓</span>{/if}\n                    <!-- ⭐v6.677 放回牌庫上方的順序（暗碼迷的解讀）：1＝最上面、2＝下面那張 -->\n                    {#if selTopPositions.has(item.iid)}<span class=\"sel-top-pos\" aria-label=\"放回後在牌庫由上數第 {selTopPositions.get(item.iid)} 張（1＝最上面）\">{selTopPositions.get(item.iid)}</span>{/if}\n                  </button>\n",
   "                    {#if selectionPicked.has(item.iid)}<span class=\"sel-check\">✓</span>{/if}\n                  </button>\n"
  ],
  [
   "    if (typeof _startGraceTimer !== 'undefined' && _startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }\n    if (typeof _poolWaitTimer !== 'undefined' && _poolWaitTimer !== null) { clearTimeout(_poolWaitTimer); _poolWaitTimer = null; }   // v6.677\n    // v3.34 Fix #3：先 unsubRoom 阻斷 onSnapshot callback，再 stopHeartbeat，\n",
   "    if (typeof _startGraceTimer !== 'undefined' && _startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }\n    // v3.34 Fix #3：先 unsubRoom 阻斷 onSnapshot callback，再 stopHeartbeat，\n"
  ],
  [
   "    }\n    if (_poolRetry > 6 && onlineError.startsWith('建局卡住：牌組卡包')) onlineError = '';   // ⭐v6.677 退避後補齊了 ⇒ 舊的卡住訊息收掉\n    _poolRetry = 0;\n",
   "    }\n    _poolRetry = 0;\n"
  ],
  [
   "    if (!deckEntriesAllInPool(p1.deckEntries, pool) || !deckEntriesAllInPool(p2.deckEntries, pool)) {\n      // ⭐v6.677 先補載，補完再判斷：\n      //   補齊了 ⇒ 馬上重判；還缺、而且缺的卡包正在下載失敗的退避中 ⇒ 不算一次重試，等退避結束再排一次（只排一個計時器）；\n      //   還缺、不在退避 ⇒ 才算一次重試。原本退避期間不發請求、立刻失敗，6 次重試幾毫秒就用完 ⇒ 永遠「建局卡住」。\n      if (_poolEnsuring) return;\n      _poolEnsuring = true;\n      ensurePoolForDeckEntries([p1.deckEntries, p2.deckEntries], true).then((failedSets) => {\n        _poolEnsuring = false;\n        const _a = roomData?.seats?.[0]?.deckEntries, _b = roomData?.seats?.[1]?.deckEntries;\n        if (_a && _b && deckEntriesAllInPool(_a, pool) && deckEntriesAllInPool(_b, pool)) { checkAndStartOnlineGame(); return; }\n        // failedSets 是 null＝對照表就失敗 ⇒ 只看對照表與卡包清單的退避\n        const _wait = cardDataRetryAfterMs(failedSets ?? []);\n        if (_wait > 0) {\n          if (_poolWaitTimer === null) _poolWaitTimer = setTimeout(() => { _poolWaitTimer = null; checkAndStartOnlineGame(); }, _wait + 300);\n          return;\n        }\n        _poolRetry += 1;\n        if (_poolRetry > 6) {\n          const _miss = [...(_a ?? []), ...(_b ?? [])].map((e) => e.cardId).filter((id) => !_cardInPool(String(id)));\n          onlineError = `建局卡住：牌組卡包載入失敗（已重試 ${_poolRetry - 1} 次）。缺少卡片 id：`\n            + [...new Set(_miss)].slice(0, 8).join('、') + (_miss.length > 8 ? ' …' : '');\n          console.error('[建局診斷] pool 載入失敗', _miss);\n          // 顯示卡住之後仍每 30 秒（或退避結束後）自己再試一次（雙方都準備好之後房間可能不再更新）；只排一個\n          if (_poolWaitTimer === null) _poolWaitTimer = setTimeout(() => { _poolWaitTimer = null; checkAndStartOnlineGame(); }, Math.max(cardDataRetryAfterMs(failedSets ?? []), 30000));\n          return;\n        }\n        checkAndStartOnlineGame();\n      }, () => { _poolEnsuring = false; });\n      return;\n",
   "    if (!deckEntriesAllInPool(p1.deckEntries, pool) || !deckEntriesAllInPool(p2.deckEntries, pool)) {\n      _poolRetry += 1;\n      if (_poolRetry > 6) {\n        const _miss = [...p1.deckEntries, ...p2.deckEntries]\n          .map((e) => e.cardId).filter((id) => !pool.has(String(id)));\n        onlineError = `建局卡住：牌組卡包載入失敗（已重試 ${_poolRetry - 1} 次）。缺少卡片 id：`\n          + [...new Set(_miss)].slice(0, 8).join('、') + (_miss.length > 8 ? ' …' : '');\n        console.error('[建局診斷] pool 載入失敗', _miss);\n        return;\n      }\n      ensurePoolForDeckEntries([p1.deckEntries, p2.deckEntries], true).then(() => checkAndStartOnlineGame());\n      return;\n"
  ],
  [
   "    if (ids.length === 0) return;\n    if (ids.every(_cardInPool)) return; // 已全載 → 免動作（⭐v6.677 與 ensurePoolForDeckEntries 同一份判準）\n    await ensurePoolForDeckEntries([ids.map((id) => ({ cardId: id }))], true);\n",
   "    if (ids.length === 0) return;\n    if (ids.every((id) => pool.has(id))) return; // 已全載 → 免動作\n    await ensurePoolForDeckEntries([ids.map((id) => ({ cardId: id }))], true);\n"
  ],
  [
   "    };\n    // ⭐v6.677 場上的競技場（含傳說競技場的另一半）也要算：原本漏收，別人牌組的競技場會顯示不出來\n    pushInst(state.activeStadium);\n    pushInst(state.activeStadiumPartner);\n    for (const pl of ps) {\n",
   "    };\n    for (const pl of ps) {\n"
  ],
  [
   "  }\n  // ⭐v6.677 「這張卡已經在卡池裡」的唯一判準：原 id 或 migrate 後的 id（已下架重複卡導向保留版）在 pool 就算\n  function _cardInPool(id: string): boolean { return pool.has(id) || pool.has(migrateCardId(id)); }\n\n",
   "  }\n\n"
  ],
  [
   "      console.error('[pool] ensurePoolForDeckEntries 失敗，fallback 全載', e);\n      try { _mergeIn(await loadAllSetsSettled()); } catch { /* ignore（pool.ts 有失敗退避，下次盤面更新再試） */ }\n      return null;\n    }\n",
   "      console.error('[pool] ensurePoolForDeckEntries 失敗，fallback 全載', e);\n      try { const all = await loadAllSets(); const merged = new Map(pool); for (const c of all) merged.set(c.id, c); pool = merged; } catch { /* ignore */ }\n    }\n"
  ],
  [
   "    try {\n      const { cards, missingIds, failedSets, failedIds } = await loadDeckSets(ids);\n      const have = new Set(pool.keys());\n      for (const c of cards) have.add(c.id);\n      // ⭐v6.677 屬於下載失敗卡包的卡不算進「還缺」：全載也救不回同一個失敗的卡包，只會讓每個人多下載全部卡包\n      const failedIdSet = new Set(failedIds);\n      const stillMissing = forceComplete ? want.filter((id, i) => !have.has(id) && !have.has(ids[i]) && !failedIdSet.has(id)) : [];\n      const added = [...cards];\n      if (missingIds.length > 0 || stillMissing.length > 0) added.push(...(await loadAllSetsSettled()));\n      // ⭐v6.677 等完所有下載之後才併進「當下的」pool：原本在第二次等待前就先複製了 pool，\n      //   同時有兩個補載在跑時，晚完成的那個會把先完成的那個補進來的卡蓋掉。\n      _mergeIn(added);\n      return failedSets;\n    } catch (e) {\n",
   "    try {\n      const { cards, missingIds } = await loadDeckSets(ids);\n      const merged = new Map(pool);\n      for (const c of cards) merged.set(c.id, c);\n      const stillMissing = forceComplete ? ids.filter((id) => !merged.has(id)) : [];\n      if (missingIds.length > 0 || stillMissing.length > 0) {\n        const all = await loadAllSets();\n        for (const c of all) merged.set(c.id, c);\n      }\n      pool = merged;\n    } catch (e) {\n"
  ],
  [
   "    for (const entries of entriesList) if (entries) for (const e of entries) ids.push(String(e.cardId));\n    if (ids.length === 0) return [];\n    // ⭐v6.677 比對用 _cardInPool（原 id 或 migrate 後的 id 在 pool 就算）：原本已下架的舊 id 永遠不在 pool 裡 ⇒ 每次都重來一輪\n    if (ids.every(_cardInPool)) return [];  // 已全部載入 → 免動作（避免重複抓取/迴圈）\n    const want = ids.map((id) => migrateCardId(id));\n    // ⭐v6.677 只有真的多了卡才換 pool：pool 每換一次整頁都要重算，而且會讓讀它的 $effect 再跑一次（原本不論有沒有新卡都換 ⇒ 缺卡時自己觸發自己）\n    const _mergeIn = (added: Card[]) => {\n      const cur = pool;\n      if (!added.some((c) => !cur.has(c.id))) return;\n      const merged = new Map(cur);\n      for (const c of added) merged.set(c.id, c);\n      pool = merged;\n    };\n    try {\n",
   "    for (const entries of entriesList) if (entries) for (const e of entries) ids.push(String(e.cardId));\n    if (ids.length === 0) return;\n    if (ids.every((id) => pool.has(id))) return;  // 已全部載入 → 免動作（避免重複抓取/迴圈）\n    try {\n"
  ],
  [
   "    forceComplete = false,\n  ): Promise<string[] | null> {\n    // ⭐v6.677 回傳這次下載失敗的卡包（null＝對照表就失敗了，不知道是哪些）；呼叫端（線上建局）用它算要等多久\n    const ids: string[] = [];\n",
   "    forceComplete = false,\n  ): Promise<void> {\n    const ids: string[] = [];\n"
  ],
  [
   "      const incoming = room.gameState;\n      // ⭐v6.677 休閒線上（含觀戰）也依盤面上實際出現的卡補載卡包（錦標賽 v5.921 起就有）：\n      //   原本只靠房間座位上的牌組補載 ⇒ 卡包下載失敗、或座位資料不完整時，對手的新卡一直顯示不出來。\n      //   全部都載過時只是一輪比對（不打請求）；缺卡才去抓靜態卡包檔（不經伺服器 API）。\n      void ensurePoolForStateIds(incoming);\n      // v5.587 強制自癒：自癒升級——卡 >=25s 後本次 snapshot 強制採用伺服器狀態(繞過下方 stale 守衛)＝等同重整。\n",
   "      const incoming = room.gameState;\n      // v5.587 強制自癒：自癒升級——卡 >=25s 後本次 snapshot 強制採用伺服器狀態(繞過下方 stale 守衛)＝等同重整。\n"
  ],
  [
   "    if (typeof _startGraceTimer !== 'undefined' && _startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }\n    if (typeof _poolWaitTimer !== 'undefined' && _poolWaitTimer !== null) { clearTimeout(_poolWaitTimer); _poolWaitTimer = null; }   // v6.677\n    // ⭐v6.274：進入／換一間房＝grace 計時必須從頭起算。`_onlineReadyAt` 是 per-page 的、\n",
   "    if (typeof _startGraceTimer !== 'undefined' && _startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }\n    // ⭐v6.274：進入／換一間房＝grace 計時必須從頭起算。`_onlineReadyAt` 是 per-page 的、\n"
  ],
  [
   "    if (_startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }   // v6.518\n    if (_poolWaitTimer !== null) { clearTimeout(_poolWaitTimer); _poolWaitTimer = null; }   // v6.677\n    // >>> v6467-destroy-timers\n",
   "    if (_startGraceTimer !== null) { clearTimeout(_startGraceTimer); _startGraceTimer = null; }   // v6.518\n    // >>> v6467-destroy-timers\n"
  ],
  [
   "  let selectionPicked = $state<Set<string>>(new Set());\n  // ⭐v6.677 依點選順序放回牌庫上方的選擇視窗：每張已點的卡放回後的位置（判準在 deck-top-order.ts，與引擎同一份）\n  //   位置依「這是第幾張點的」固定（要選滿 maxCount 張）⇒ 點了之後數字不會再變\n  const selTopPositions = $derived(deckTopPositions([...selectionPicked], (pendingSelection?.params as { topOrderMode?: DeckTopOrderMode } | undefined)?.topOrderMode, pendingSelection?.maxCount ?? 0));\n  // damage-distribute 專用：每隻目標本批次要放幾個 counter\n",
   "  let selectionPicked = $state<Set<string>>(new Set());\n  // damage-distribute 專用：每隻目標本批次要放幾個 counter\n"
  ],
  [
   "  let _poolRetry = 0;\n  let _poolEnsuring = false;   // ⭐v6.677 建局前的卡包補載正在跑（同時只跑一個，不重複計次）\n  let _poolWaitTimer: ReturnType<typeof setTimeout> | null = null;   // ⭐v6.677 卡包退避中的建局重試計時器（只留一個）\n  /**\n",
   "  let _poolRetry = 0;\n  /**\n"
  ],
  [
   "  import { loadAllSets, buildCardIndex, loadDeckSets, deckEntriesAllInPool, loadCardSetMap } from '$lib/cards/pool';\n  import { deckTopPositions, type DeckTopOrderMode } from '$lib/game/deck-top-order';   // ⭐v6.677 暗碼迷的解讀：卡上標放回後的位置\n  import { migrateCardId } from '$lib/decks/cardIdMigration';   // ⭐v6.677 卡池補載的比對用 migrate 後的 id（與 loadDeckSets 同一份）\n  import { loadAllSetsSettled, cardDataRetryAfterMs } from '$lib/cards/pool';   // ⭐v6.677 對戰補載：失敗的卡包不連累其他；建局重試依退避排程\n  import { getBroadcastConfig, type BroadcastConfig } from '$lib/game/broadcast';\n",
   "  import { loadAllSets, buildCardIndex, loadDeckSets, deckEntriesAllInPool, loadCardSetMap } from '$lib/cards/pool';\n  import { getBroadcastConfig, type BroadcastConfig } from '$lib/game/broadcast';\n"
  ]
 ],
 "src/lib/cards/pool.ts": [
  [
   "  }\n  // ⭐v6.677 個別卡包失敗不連累其他卡包（原本 Promise.all：一包失敗，整副牌其他卡包也一起併不進來 ⇒ 整副空白）\n  const codes = [...neededSets];\n  const settled = await Promise.allSettled(codes.map((code) => loadSet(code, fetchFn)));\n  const cards: Card[] = [];\n  const failedSets: string[] = [];\n  settled.forEach((r, i) => { if (r.status === 'fulfilled') cards.push(...r.value); else failedSets.push(codes[i]); });\n  // failedIds（migrate 後的 id）：屬於下載失敗卡包的卡 ⇒ 呼叫端知道「缺這些不是對照表的問題，全載也救不回來」\n  const fs = new Set(failedSets);\n  const failedIds = [...setOf].filter(([, code]) => fs.has(code)).map(([id]) => id);\n  return { cards, missingIds, failedSets, failedIds };\n}\n",
   "  }\n  const batches = await Promise.all([...neededSets].map((code) => loadSet(code, fetchFn)));\n  return { cards: batches.flat(), missingIds };\n}\n"
  ],
  [
   "    const code = map[migrateCardId(String(id))];   // v6.193：已下架重複卡 → 保留版所在卡包\n    if (code) { neededSets.add(code); setOf.set(migrateCardId(String(id)), code); }\n    else missingIds.push(String(id));\n",
   "    const code = map[migrateCardId(String(id))];   // v6.193：已下架重複卡 → 保留版所在卡包\n    if (code) neededSets.add(code);\n    else missingIds.push(String(id));\n"
  ],
  [
   "  const missingIds: string[] = [];\n  const setOf = new Map<string, string>();\n  for (const id of cardIds) {\n",
   "  const missingIds: string[] = [];\n  for (const id of cardIds) {\n"
  ],
  [
   "  fetchFn: typeof fetch = fetch\n): Promise<{ cards: Card[]; missingIds: string[]; failedSets: string[]; failedIds: string[] }> {\n  const map = await loadCardSetMap(fetchFn);\n",
   "  fetchFn: typeof fetch = fetch\n): Promise<{ cards: Card[]; missingIds: string[] }> {\n  const map = await loadCardSetMap(fetchFn);\n"
  ],
  [
   "  })();\n  // ⭐v6.677 失敗也清掉在途記錄（同 loadSet：原本失敗一次就永遠不重抓）\n  const p = cardSetMapInflight;\n  p.then(() => { if (cardSetMapInflight === p) cardSetMapInflight = null; }, () => { if (cardSetMapInflight === p) cardSetMapInflight = null; });\n  return p;\n}\n",
   "  })();\n  return cardSetMapInflight;\n}\n"
  ],
  [
   "  cardSetMapInflight = (async () => {\n    const { data, fresh } = await _fetchCardJson<Record<string, string>>('card-set-map.json', 'card-set-map.json', fetchFn);   // ⭐v6.677\n    if (fresh) cardSetMapCache = data;\n    return data;\n  })();\n",
   "  cardSetMapInflight = (async () => {\n    const res = await fetchFn(cardDataUrl(base, 'card-set-map.json'));\n    if (!res.ok) throw new Error(`Failed to load card-set-map.json: HTTP ${res.status}`);\n    cardSetMapCache = (await res.json()) as Record<string, string>;\n    cardSetMapInflight = null;\n    return cardSetMapCache;\n  })();\n"
  ],
  [
   "  return batches.flat();\n}\n\n/**\n * ⭐v6.677 對戰補載用：載得到幾包就回幾包（失敗的卡包略過、交給退避之後再試）。\n *   牌組編輯器等要「全部都要有」的地方照舊用 loadAllSets（任一失敗就丟錯）。\n */\nexport async function loadAllSetsSettled(fetchFn: typeof fetch = fetch): Promise<Card[]> {\n  const index = await loadIndex(fetchFn);\n  const settled = await Promise.allSettled(index.map((s) => loadSet(s.code, fetchFn)));\n  return settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));\n}\n\n/**\n * ⭐v6.677 卡包下載失敗還要退避多久（毫秒；沒有在退避 ⇒ 0）。線上建局的自我重試用它排下一次，不在退避期間把重試次數一口氣用完。\n *   setCodes：只看這幾個卡包（＋對照表與卡包清單）；不給 ⇒ 看全部。\n */\nexport function cardDataRetryAfterMs(setCodes?: readonly string[] | null): number {\n  const now = Date.now();\n  const keys = setCodes ? new Set(['card-set-map.json', 'cards/index.json', ...setCodes.map((c) => 'set:' + c)]) : null;\n  let m = 0;\n  for (const [k, f] of _fail) if (!keys || keys.has(k)) m = Math.max(m, f.until - now);\n  return Math.max(0, m);\n}\n",
   "  return batches.flat();\n}\n"
  ],
  [
   "  inflight.set(setCode, p);\n  // ⭐v6.677 失敗也要清掉在途記錄：原本只在成功時清 ⇒ 下載一次失敗（手機網路閃斷），\n  //   之後每一次 loadSet 都拿到同一個失敗結果、整頁再也不會重抓 ⇒ 那個卡包（多半是剛上架、還沒快取的新卡包）\n  //   的卡一直顯示不出來，引擎找不到卡就整局卡死（站長 2026-11-30 玩家回報）。\n  p.then(() => { inflight.delete(setCode); }, () => { inflight.delete(setCode); });\n  return p;\n",
   "  inflight.set(setCode, p);\n  return p;\n"
  ],
  [
   "    });\n    if (fresh) setCache.set(setCode, cards);   // ⭐v6.677 service worker 退回的舊資料照用、不快取\n    return cards;\n",
   "    });\n    setCache.set(setCode, cards);\n    inflight.delete(setCode);\n    return cards;\n"
  ],
  [
   "  const p = (async () => {\n    const { data: raw, fresh } = await _fetchCardJson<Card[]>('set:' + setCode, `cards/${setCode}.json`, fetchFn);   // ⭐v6.677\n    // v2.22：統一訓練家寶可夢命名 — 部分 set（SV9a/MC/SVOM/SVOD）原始卡名帶有\n",
   "  const p = (async () => {\n    const res = await fetchFn(cardDataUrl(base, `cards/${setCode}.json`));\n    if (!res.ok) throw new Error(`Set ${setCode} not found (HTTP ${res.status})`);\n    const raw = (await res.json()) as Card[];\n    // v2.22：統一訓練家寶可夢命名 — 部分 set（SV9a/MC/SVOM/SVOD）原始卡名帶有\n"
  ],
  [
   "  indexInflight = (async () => {\n    const { data, fresh } = await _fetchCardJson<SetSummary[]>('cards/index.json', 'cards/index.json', fetchFn);   // ⭐v6.677\n    if (fresh) indexCache = data;   // 舊資料不快取 ⇒ 下次照樣重抓\n    return data;\n  })();\n",
   "  indexInflight = (async () => {\n    const res = await fetchFn(cardDataUrl(base, 'cards/index.json'));\n    if (!res.ok) throw new Error(`Failed to load index.json: HTTP ${res.status}`);\n    indexCache = (await res.json()) as SetSummary[];\n    return indexCache;\n  })();\n"
  ],
  [
   "\n// >>> v6677-card-data-fetch\n// ⭐v6.677 卡包資料下載的唯一出口：失敗退避＋不快取 service worker 的舊資料（站長 2026-11-30：新卡空白、對戰卡死）。\n//   ① 失敗退避：某個檔下載失敗後 5 秒內不再抓、再失敗 15 秒、之後每 60 秒最多一次。\n//      對戰頁每次盤面更新都可能要求補載；沒有退避的話，原點回 5xx 時會一直重打已經很忙的伺服器（站長鐵律：不可加重伺服器負擔）。\n//      瀏覽器回到線上（online 事件）時清掉退避，馬上可以重抓。\n//   ② service worker 在網路失敗時會退回同路徑的舊資料，並加標頭 X-PTCG-Stale: 1（src/service-worker.ts）。\n//      舊資料照用（總比空白好），但**不寫進記憶體快取**、並記一次退避 ⇒ 之後還會重抓到新的。\nexport const CARD_DATA_BACKOFF_MS = [5000, 15000, 60000] as const;\n/** 單次下載上限（毫秒）。 */\nexport const CARD_DATA_FETCH_TIMEOUT_MS = 20000;\nconst _fail = new Map<string, { until: number; n: number }>();\nconst _stale = new Map<string, unknown>();\nfunction _noteFail(key: string): void {\n  const n = (_fail.get(key)?.n ?? 0) + 1;\n  _fail.set(key, { until: Date.now() + CARD_DATA_BACKOFF_MS[Math.min(n, CARD_DATA_BACKOFF_MS.length) - 1], n });\n}\nif (typeof window !== 'undefined') {\n  try { window.addEventListener('online', () => { _fail.clear(); }); } catch { /* 非瀏覽器環境 */ }\n}\n/** 下載一個卡包資料檔。回傳 { data, fresh }：fresh=false ＝ 是 service worker 退回的舊資料，呼叫端不可以快取。 */\nasync function _fetchCardJson<T>(key: string, rel: string, fetchFn: typeof fetch): Promise<{ data: T; fresh: boolean }> {\n  const f = _fail.get(key);\n  if (f && Date.now() < f.until) {\n    if (_stale.has(key)) return { data: _stale.get(key) as T, fresh: false };\n    throw new Error(`${rel}：剛下載失敗，稍後再試`);\n  }\n  let res: Response;\n  // 下載上限 CARD_DATA_FETCH_TIMEOUT_MS：連線掛住時不讓在途記錄（與建局前的補載）一直卡著；逾時當成一次失敗、進退避\n  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;\n  const timer = ctl ? setTimeout(() => ctl.abort(), CARD_DATA_FETCH_TIMEOUT_MS) : null;\n  try {\n    try { res = await fetchFn(cardDataUrl(base, rel), ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key); throw e; }\n    if (!res.ok) { _noteFail(key); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }\n    let data: T;\n    try { data = (await res.json()) as T; } catch (e) { _noteFail(key); throw e; }\n    return _finishCardJson(key, res, data);\n  } finally { if (timer) clearTimeout(timer); }\n}\nfunction _finishCardJson<T>(key: string, res: Response, data: T): { data: T; fresh: boolean } {\n  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n  return { data, fresh: true };\n}\n// <<< v6677-card-data-fetch\n\nexport async function loadIndex(\n",
   "\nexport async function loadIndex(\n"
  ]
 ],
 "src/lib/game/effects/cards/slowking_lucario_deck.ts": [
  [
   "  // 先選的放上方第 2 位、後選的放最上方 → 牌庫頂順序 = 選取序反轉\n  const topOrder = deckTopOrderFromPicks(chosen, 'last-is-top');   // ⭐v6.677 與選擇視窗的數字同一份判準\n  const arranged = updatePlayer(st, idx, pl => ({ ...pl, deck: [...topOrder, ...shuffle(rest)] }));\n",
   "  // 先選的放上方第 2 位、後選的放最上方 → 牌庫頂順序 = 選取序反轉\n  const topOrder = [...chosen].reverse();\n  const arranged = updatePlayer(st, idx, pl => ({ ...pl, deck: [...topOrder, ...shuffle(rest)] }));\n"
  ],
  [
   "    effectKey: 'cipher-geek-arrange-top',\n    // ⭐v6.677 topOrderMode：選擇視窗在卡上標「放回後的位置」（1＝最上面、2＝下面那張）\n    params: { titleOverride: '暗碼迷的解讀：選 2 張放回牌庫上方（卡上的數字＝放回後的位置，1 在最上面）', topOrderMode: 'last-is-top' },\n  });\n",
   "    effectKey: 'cipher-geek-arrange-top',\n    params: { titleOverride: '暗碼迷的解讀：選 2 張放回牌庫上方（先選＝上方第 2 位、後選＝最上方）' },\n  });\n"
  ],
  [
   "\nimport { deckTopOrderFromPicks } from '../../deck-top-order';   // ⭐v6.677 葉子模組\nimport type { CardInstance, GameAction, GameState } from '../../types';\n",
   "\nimport type { CardInstance, GameAction, GameState } from '../../types';\n"
  ]
 ],
 "src/service-worker.ts": [
  [
   "        const old = await dc.match(event.request, { ignoreSearch: true });\n        // ⭐v6.677 退回的是舊資料（可能不含新卡）⇒ 加標頭讓頁面知道：照用、但不快取，之後還要重抓（src/lib/cards/pool.ts）\n        if (old) { const h = new Headers(old.headers); h.set('X-PTCG-Stale', '1'); h.delete('content-length'); h.delete('content-encoding'); return new Response(old.body, { status: old.status, statusText: old.statusText, headers: h }); }\n        throw new Error('offline and not cached: ' + url.pathname);\n",
   "        const old = await dc.match(event.request, { ignoreSearch: true });\n        if (old) return old;\n        throw new Error('offline and not cached: ' + url.pathname);\n"
  ]
 ],
 "src/routes/deck-posts/+page.svelte": [
  [
   "      if (seq !== detailSeq) return;\n      // ⭐v6.677 loadDeckSets 改成個別卡包失敗不丟錯 ⇒ 這裡要自己當成錯誤（不可以無聲缺卡）\n      if (failedSets.length > 0) throw new Error('卡片資料載入失敗，請稍後再試');\n      openPost = post;\n",
   "      if (seq !== detailSeq) return;\n      openPost = post;\n"
  ],
  [
   "      const post: PostDetail = r.post;\n      const { cards, missingIds, failedSets } = await loadDeckSets(post.entries.map((e) => e.cardId));\n      if (seq !== detailSeq) return;\n",
   "      const post: PostDetail = r.post;\n      const { cards, missingIds } = await loadDeckSets(post.entries.map((e) => e.cardId));\n      if (seq !== detailSeq) return;\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6677_MARKERS = {"src/routes/game/+page.svelte": [0, 1, 2], "src/lib/cards/pool.ts": [0, 4, 5], "src/lib/game/effects/cards/slowking_lucario_deck.ts": [0, 1, 2], "src/service-worker.ts": [0], "src/routes/deck-posts/+page.svelte": [0]};

export function revertV6677IfPresent(path, source) {
  let text = revertV6678IfPresent(path, normEol(String(source)));   // ⭐v6.678 由新到舊：先退回 v6.678
  const pairs = V6677_PAIRS[path];
  if (!pairs || V6677_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6677 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
