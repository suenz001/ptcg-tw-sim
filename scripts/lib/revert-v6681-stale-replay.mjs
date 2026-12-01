// v6.681 的精確歷史還原（舊卡包退避、復盤寫入確認、匯入上限：+page.svelte、pool.ts、replay-store.ts），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 07ad2512（v6.680）。
// 鏈：revert-v6680 的 revertV6680IfPresent 會先呼叫本檔；本檔先呼叫 revert-v6682。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6682IfPresent } from './revert-v6682-card-verify.mjs';   // v6.682 由新到舊

export const V6681_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if isTournament}\n",
   "        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && !lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if isTournament}\n"
  ],
  [
   "        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"muted small replay-saved-note\">🎞️ 正在把這場存到這台裝置的復盤紀錄…</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"muted small replay-saved-note\">⚠️ 這場沒能存進這台裝置的復盤紀錄（可能是瀏覽器儲存空間不足或被封鎖）；想留存請按「下載復盤檔」。</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n",
   "        </div>\n        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n"
  ],
  [
   "        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'local'}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if mode === 'online' || roomCode}\n",
   "        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n        {#if replayForThisGame && !isTReplay && !lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」，之後可到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」回看。</p>{/if}\n        {#if mode === 'online' || roomCode}\n"
  ],
  [
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'saving'}<p class=\"muted small replay-saved-note\">🎞️ 正在把這場存到這台裝置的復盤紀錄…</p>{/if}\n        {#if replayForThisGame && !isTReplay && replaySaveState === 'failed'}<p class=\"muted small replay-saved-note\">⚠️ 這場沒能存進這台裝置的復盤紀錄（可能是瀏覽器儲存空間不足或被封鎖）；想留存請按「下載復盤檔」。</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n",
   "        {#if tournReplayMatchId && tournReplayDl.msg && tournReplayDl.mid === tournReplayMatchId}<p class=\"muted small replay-saved-note\">{tournReplayDl.msg}</p>{/if}\n        {#if replayForThisGame && !isTReplay && lastReplayStored}<p class=\"muted small replay-saved-note\">🎞️ 這場已自動存到這台裝置的復盤紀錄（最近 {MAX_SAVED_REPLAYS} 場），可到「開始對戰 → 🎞️ 復盤」逐步回看。</p>{/if}\n"
  ],
  [
   "    dpReturnPost = null;   // ⭐v6.583（審查 P3-6）\n    if (f.size > replayImportByteLimit(new Uint8Array(await f.slice(0, 2).arrayBuffer()))) { replayLobbyMsg = '匯入失敗：檔案太大，不像是復盤檔'; return; }   // ⭐v6.681 先看大小再讀進記憶體（gzip 與原文上限不同）\n    const r = await parseReplayBytes(new Uint8Array(await f.arrayBuffer()));\n",
   "    dpReturnPost = null;   // ⭐v6.583（審查 P3-6）\n    const r = await parseReplayBytes(new Uint8Array(await f.arrayBuffer()));\n"
  ],
  [
   "        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      // ⭐v6.681（sol 6.2 審查 P2）等寫入確認完成才說「已存」；沒存成要照實說（保留下載鈕）。快速換局時只更新同一份資料的狀態\n      if (data) {\n        lastSavedReplay = data; lastReplayStored = false; replaySaveState = _store ? 'saving' : 'local';\n        if (_store) { const d = data; void saveReplay(d).then((sid) => { if (lastSavedReplay !== d) return; lastReplayStored = !!sid; replaySaveState = sid ? 'saved' : 'failed'; }, () => { if (lastSavedReplay === d) replaySaveState = 'failed'; }); }\n      }\n    }\n",
   "        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      if (data) { lastSavedReplay = data; lastReplayStored = _store; if (_store) void saveReplay(data); }\n    }\n"
  ],
  [
   "      if (_store) replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) { lastSavedReplay = null; lastReplayStored = false; replaySaveState = 'none'; }\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n",
   "      if (_store) replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) { lastSavedReplay = null; lastReplayStored = false; }\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n"
  ],
  [
   "  let lastReplayStored = $state(false);   // ⭐v6.678 lastSavedReplay 是否已存進裝置的復盤紀錄（本機雙人只給下載 ⇒ false）\n  // ⭐v6.681 存檔狀態：'local'＝本機雙人只給下載；'saving'＝正在寫入；'saved'＝寫入確認完成；'failed'＝沒存成（空間不足等）\n  let replaySaveState = $state<'none' | 'local' | 'saving' | 'saved' | 'failed'>('none');\n  // ⭐v6.678（審查 P2-1）終局視窗只認「這一局」的復盤檔：換到不記錄的模式（vs AI、錦標賽）時，上一局的檔不會留在下一局的結算視窗\n",
   "  let lastReplayStored = $state(false);   // ⭐v6.678 lastSavedReplay 是否已存進裝置的復盤紀錄（本機雙人只給下載 ⇒ false）\n  // ⭐v6.678（審查 P2-1）終局視窗只認「這一局」的復盤檔：換到不記錄的模式（vs AI、錦標賽）時，上一局的檔不會留在下一局的結算視窗\n"
  ],
  [
   "  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n",
   "  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n"
  ]
 ],
 "src/lib/cards/pool.ts": [
  [
   "  const failedIds = [...setOf].filter(([, code]) => fs.has(code)).map(([id]) => id);\n  // ⭐v6.681（sol 6.2 審查 P2）舊卡包裡缺所需的卡 ⇒ 跟下載失敗一樣算（它在下載層已記退避）。\n  //   原本當成成功 ⇒ failedIds 空 ⇒ 呼叫端以為是對照表問題而全載其他卡包，自動重試也不會排。\n  const have = new Set(cards.map((c) => String(c.id)));\n  for (const [id, code] of setOf) {\n    if (staleSets.has(code) && !have.has(id)) { failedIds.push(id); if (!fs.has(code)) { fs.add(code); failedSets.push(code); } }\n  }\n  // 對照表本身是舊資料（沒進快取）⇒ 對照表裡找不到的卡也可能只是舊表沒有：同樣算退避中，不全載\n  let missing = missingIds;\n  if (cardSetMapCache !== map && missingIds.length > 0) {   // 同上：比實例\n    failedIds.push(...missingIds.map((id) => migrateCardId(id)));\n    failedSets.push(STALE_CARD_SET_MAP);\n    missing = [];\n  }\n  return { cards, missingIds: missing, failedSets, failedIds };\n}\n",
   "  const failedIds = [...setOf].filter(([, code]) => fs.has(code)).map(([id]) => id);\n  return { cards, missingIds, failedSets, failedIds };\n}\n"
  ],
  [
   "  const failedSets: string[] = [];\n  const staleSets = new Set<string>();\n  settled.forEach((r, i) => {\n    if (r.status === 'fulfilled') { cards.push(...r.value); if (setCache.get(codes[i]) !== r.value) staleSets.add(codes[i]); }   // 拿到的不是快取那一份＝service worker 退回的舊資料（v6.681 審查：比實例，不比「有沒有快取」——並發的 loadSet 可能已把新的寫進快取，手上這份仍是舊的）\n    else failedSets.push(codes[i]);\n  });\n  // failedIds（migrate 後的 id）：屬於下載失敗卡包的卡 ⇒ 呼叫端知道「缺這些不是對照表的問題，全載也救不回來」\n",
   "  const failedSets: string[] = [];\n  settled.forEach((r, i) => { if (r.status === 'fulfilled') cards.push(...r.value); else failedSets.push(codes[i]); });\n  // failedIds（migrate 後的 id）：屬於下載失敗卡包的卡 ⇒ 呼叫端知道「缺這些不是對照表的問題，全載也救不回來」\n"
  ],
  [
   "\n/** ⭐v6.681 loadDeckSets 的 failedSets 裡代表「對照表是舊資料」的標記（不是卡包代號；cardDataRetryAfterMs 本來就會看對照表的退避）。 */\nexport const STALE_CARD_SET_MAP = '(對照表舊資料)';\nexport async function loadDeckSets(\n",
   "\nexport async function loadDeckSets(\n"
  ]
 ],
 "src/lib/game/replay-store.ts": [
  [
   "    });\n    return ok ? id : null;\n  } catch { return null; } finally { db.close(); }\n}\n",
   "    });\n    return id;\n  } finally { db.close(); }\n}\n"
  ],
  [
   "    const drop = keep.slice(MAX_SAVED_REPLAYS - 1).map((r) => r.id);\n    const ok = await txWrite(db, (s) => {\n      for (const x of [...dupes, ...locals, ...drop]) s.delete(x);\n",
   "    const drop = keep.slice(MAX_SAVED_REPLAYS - 1).map((r) => r.id);\n    await tx(db, 'readwrite', (s) => {\n      for (const x of [...dupes, ...locals, ...drop]) s.delete(x);\n"
  ],
  [
   "    const gz = await gzipText(JSON.stringify(data));\n    // 審查 P3-2：讀舊紀錄失敗（null）不可以當成空清單——那樣不刪重複、不輪替，卻回報已存 ⇒ 直接算沒存到（空的 store 回 []，分得出來）\n    const rows = await tx<Row[]>(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>);\n    if (!rows) return null;\n    const all = rows.filter((r) => r.id !== IN_PROGRESS_ID);\n    const id = 'r_' + data.meta.savedAt + '_' + String(data.meta.gameId).slice(0, 12);\n",
   "    const gz = await gzipText(JSON.stringify(data));\n    const all = ((await tx<Row[]>(db, 'readonly', (s) => s.getAll() as IDBRequest<Row[]>)) ?? []).filter((r) => r.id !== IN_PROGRESS_ID);\n    const id = 'r_' + data.meta.savedAt + '_' + String(data.meta.gameId).slice(0, 12);\n"
  ],
  [
   "\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport async function saveReplay(data: ReplayData): Promise<string | null> {\n",
   "\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id。 */\nexport async function saveReplay(data: ReplayData): Promise<string | null> {\n"
  ],
  [
   "}\n/** ⭐v6.681 寫入用：交易真的完成才回 true（中止、錯誤、儲存空間不足都回 false）。原本 tx 對寫入不分成功失敗都回 null。 */\nfunction txWrite(db: IDBDatabase, fn: (s: IDBObjectStore) => void): Promise<boolean> {\n  return new Promise((resolve) => {\n    let t: IDBTransaction | null = null;\n    try {\n      t = db.transaction(STORE, 'readwrite');\n      t.oncomplete = () => resolve(true);\n      t.onerror = () => resolve(false);\n      t.onabort = () => resolve(false);\n      fn(t.objectStore(STORE));\n    } catch {\n      // 審查 P3-3：fn 中途丟錯（例如 put 的 DataCloneError）時，前面排好的刪除不可以自動送出 ⇒ 整筆中止\n      try { t?.abort(); } catch { /* 已結束 */ }\n      resolve(false);\n    }\n  });\n}\ninterface Row { id: string; meta?: ReplayMeta; gz: Uint8Array; savedAt: number; gameId?: string }\n",
   "}\ninterface Row { id: string; meta?: ReplayMeta; gz: Uint8Array; savedAt: number; gameId?: string }\n"
  ],
  [
   "  let text: string;\n  try { text = await gunzipText(bytes, REPLAY_JSON_MAX_BYTES); } catch (e) { return { error: e instanceof Error ? e.message : '無法解壓縮' }; }\n  let obj: unknown;\n",
   "  let text: string;\n  try { text = await gunzipText(bytes); } catch (e) { return { error: e instanceof Error ? e.message : '無法解壓縮' }; }\n  let obj: unknown;\n"
  ],
  [
   "export async function parseReplayBytes(bytes: Uint8Array): Promise<{ data: ReplayData } | { error: string }> {\n  if (bytes.length > replayImportByteLimit(bytes)) return { error: '檔案太大，不像是復盤檔' };   // ⭐v6.681\n  let text: string;\n",
   "export async function parseReplayBytes(bytes: Uint8Array): Promise<{ data: ReplayData } | { error: string }> {\n  let text: string;\n"
  ],
  [
   "  }\n  if (bytes.length > maxOut) throw new Error('檔案太大，不像是復盤檔');\n  return new TextDecoder().decode(bytes);\n",
   "  }\n  return new TextDecoder().decode(bytes);\n"
  ],
  [
   "    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));\n    const reader = stream.getReader();\n    // 逐塊解碼（stream:true 會把跨區塊的多位元組字元留到下一塊）⇒ 不必另外拼一份完整的位元組副本（審查 P3-4：手機記憶體）\n    const dec = new TextDecoder();\n    const parts: string[] = [];\n    let total = 0;\n    for (;;) {\n      const { done, value } = await reader.read();\n      if (done) break;\n      total += value.length;\n      if (total > maxOut) { try { await reader.cancel(); } catch { /* ignore */ } throw new Error('檔案解壓後太大，不像是復盤檔'); }\n      parts.push(dec.decode(value, { stream: true }));\n    }\n    parts.push(dec.decode());\n    return parts.join('');\n  }\n",
   "    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));\n    return await new Response(stream).text();\n  }\n"
  ],
  [
   "}\n/**\n * ⭐v6.681 匯入復盤檔的大小上限（sol 6.2 審查 P3：原本整檔讀入、完整解壓，沒有上限）。\n *   實測（AI 對打 8 局、122～207 步）：每步約 15KB JSON、壓縮後整局 37～64KB。\n *   上限步數 4000（MAX_REPLAY_STEPS）× 每步 30KB（實測的兩倍）＝ 120MB ⇒ JSON（解壓後，或未壓縮的檔案）上限 120MB；gzip 壓縮檔上限 30MB。\n *   未壓縮的檔案（沒有 CompressionStream 的瀏覽器下載的、玩家自己解壓的 JSON）走 JSON 上限，合法長局不會被擋（審查 P3-4）。\n */\nexport const REPLAY_FILE_MAX_BYTES = 30 * 1024 * 1024;\nexport const REPLAY_JSON_MAX_BYTES = 120 * 1024 * 1024;\n/** 是不是 gzip（前兩個位元組 1f 8b）。 */\nexport function isGzipBytes(head: Uint8Array): boolean { return head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b; }\n/** ⭐v6.681 匯入檔案的大小上限（唯一判準；頁面讀檔前與 parseReplayBytes 共用）：gzip 用壓縮檔上限，原文用 JSON 上限。head＝檔案前兩個位元組。 */\nexport function replayImportByteLimit(head: Uint8Array): number { return isGzipBytes(head) ? REPLAY_FILE_MAX_BYTES : REPLAY_JSON_MAX_BYTES; }\n/** gzip 或原文都能讀（看前兩個位元組 1f 8b）。maxOut：解壓後超過就中止（不會整份解完才發現）。 */\nexport async function gunzipText(bytes: Uint8Array, maxOut = Infinity): Promise<string> {\n  if (isGzipBytes(bytes)) {\n    if (typeof DecompressionStream === 'undefined') throw new Error('這個瀏覽器太舊，無法讀取壓縮的復盤檔');\n",
   "}\n/** gzip 或原文都能讀（看前兩個位元組 1f 8b）。 */\nexport async function gunzipText(bytes: Uint8Array): Promise<string> {\n  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {\n    if (typeof DecompressionStream === 'undefined') throw new Error('這個瀏覽器太舊，無法讀取壓縮的復盤檔');\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6681_MARKERS = {"src/routes/game/+page.svelte": [0, 1, 2], "src/lib/cards/pool.ts": [0, 1, 2], "src/lib/game/replay-store.ts": [0, 1, 2]};

export function revertV6681IfPresent(path, source) {
  let text = revertV6682IfPresent(path, normEol(String(source)));   // ⭐v6.682 由新到舊：先退回 v6.681
  const pairs = V6681_PAIRS[path];
  if (!pairs || V6681_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6681 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
