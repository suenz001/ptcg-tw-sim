// v6.782 還原表：按 v6.781 的 Git blob 逐段比對，還原後逐字驗證。
import assert from 'node:assert/strict';
import { revertV6783IfPresent } from './revert-v6783-profile-nick.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6782_EDITS = {
 "src/lib/cards/policy-loader.ts": {
  "marker": "      const snap = await getDoc(doc(db, 'config', 'cardPolicy'));\n      if (!snap.exists()) setReplayRevealRankedPref(undefined);   // ⭐v6.767\n      if (!snap.exists()) setReplayRevealOppPref(undefined);   // ⭐v6.560 文件不存在 ⇒ 復盤公開由玩家決定\n      if (!snap.exists()) { setThumbSourcePref(undefined); writeCache(null); return; }   // ⭐ 負快取：沒有設定也記下來（這是「查到了，就是沒有」）\n      const data = snap.data() as (Partial<CardPolicy> & { thumbSource?: unknown }) | undefined;\n      // ⭐v6.472 卡圖來源（與合法性無關；不經 setCardPolicy 驗證，讀到什麼記什麼，非 'official' 一律＝縮圖）\n      setThumbSourcePref(data?.thumbSource);\n      // ⭐v6.560 線上對戰復盤要不要攤開對手的手牌與獎賞卡（後台總開關；未設定由玩家決定）\n      setReplayRevealOppPref((data as { replayRevealOpp?: unknown } | undefined)?.replayRevealOpp);\n      setReplayRevealRankedPref((data as { replayRevealOppRanked?: unknown } | undefined)?.replayRevealOppRanked);   // ⭐v6.767 積分賽另外設\n",
  "pairs": [
   [
    "      const snap = await getDoc(doc(db, 'config', 'cardPolicy'));\n      if (!snap.exists()) setReplayRevealRankedPref(undefined);   // ⭐v6.767\n      if (!snap.exists()) setReplayRevealOppPref(undefined);   // ⭐v6.560 文件不存在 ⇒ 復盤公開由玩家決定\n      if (!snap.exists()) { setThumbSourcePref(undefined); writeCache(null); return; }   // ⭐ 負快取：沒有設定也記下來（這是「查到了，就是沒有」）\n      const data = snap.data() as (Partial<CardPolicy> & { thumbSource?: unknown }) | undefined;\n      // ⭐v6.472 卡圖來源（與合法性無關；不經 setCardPolicy 驗證，讀到什麼記什麼，非 'official' 一律＝縮圖）\n      setThumbSourcePref(data?.thumbSource);\n      // ⭐v6.560 線上對戰復盤要不要攤開對手的手牌與獎賞卡（後台總開關；未設定由玩家決定）\n      setReplayRevealOppPref((data as { replayRevealOpp?: unknown } | undefined)?.replayRevealOpp);\n      setReplayRevealRankedPref((data as { replayRevealOppRanked?: unknown } | undefined)?.replayRevealOppRanked);   // ⭐v6.767 積分賽另外設\n",
    "      const snap = await getDoc(doc(db, 'config', 'cardPolicy'));\n      if (!snap.exists()) setReplayRevealRankedPref(undefined);   // ⭐v6.767\n      if (!snap.exists()) setReplayRevealOppPref(undefined);   // ⭐v6.560 文件不存在 ⇒ 復盤遮蔽開關回預設（關）\n      if (!snap.exists()) { setThumbSourcePref(undefined); writeCache(null); return; }   // ⭐ 負快取：沒有設定也記下來（這是「查到了，就是沒有」）\n      const data = snap.data() as (Partial<CardPolicy> & { thumbSource?: unknown }) | undefined;\n      // ⭐v6.472 卡圖來源（與合法性無關；不經 setCardPolicy 驗證，讀到什麼記什麼，非 'official' 一律＝縮圖）\n      setThumbSourcePref(data?.thumbSource);\n      // ⭐v6.560 線上對戰復盤要不要攤開對手的手牌與獎賞卡（admin 監控開關；預設關）\n      setReplayRevealOppPref((data as { replayRevealOpp?: unknown } | undefined)?.replayRevealOpp);\n      setReplayRevealRankedPref((data as { replayRevealOppRanked?: unknown } | undefined)?.replayRevealOppRanked);   // ⭐v6.767 積分賽另外設\n"
   ]
  ]
 },
 "src/lib/game/replay-policy.ts": {
  "marker": "maySeeOpponentReplay",
  "pairs": [
   [
    "// 後台總開關沿用卡牌政策快取。玩家的公開選擇只在本機保存，準備時隨座位送出。\nexport const REPLAY_REVEAL_KEY = 'ptcg_replay_reveal_opp_v1';\n\nlet _reveal = (() => {\n  try { return typeof localStorage !== 'undefined' && localStorage.getItem(REPLAY_REVEAL_KEY) !== '0'; } catch { return false; }\n})();\n\n/** 未設定時允許玩家自行決定，明確關閉或格式錯誤則遮蔽。 */\nexport function setReplayRevealOppPref(v: unknown): void {\n  _reveal = v === undefined || v === true;\n  try { if (typeof localStorage !== 'undefined') localStorage.setItem(REPLAY_REVEAL_KEY, _reveal ? '1' : '0'); } catch { /* */ }\n}\n",
    "// ⭐v6.560 站長裁定（2026-10-13）：「線上對戰的復盤能不能看到對手的手牌和獎賞卡 … 請你先幫我在 admin 監控那邊做一個開關，\n//   先預設是看不到對方的，如果有很多玩家反應希望能看到的話，我再去 admin 監控那邊改」\n//\n// ・設定存在 Firestore `config/cardPolicy` 的 `replayRevealOpp` 欄位（只有明確 true 才算開；沒有或其他值＝關）。\n//   掛在卡牌政策同一份文件 ⇒ 玩家端不多一次讀取（比照 v6.472 卡圖來源 thumbSource）。\n// ・policy-loader 讀到後寫進 localStorage；本模組載入時同步讀一次，沒有就是預設「看不到」。\n// ・只影響「休閒線上對戰」：本機雙人／vs AI 是同一個人，一律全部攤開；錦標賽回放維持原本的全部攤開。\n// ・在**存檔當下**套用（遮住的資訊根本不寫進復盤檔），之後改開關不會回頭影響已存的復盤。\n\nexport const REPLAY_REVEAL_KEY = 'ptcg_replay_reveal_opp_v1';\n\nlet _reveal = (() => {\n  try { return typeof localStorage !== 'undefined' && localStorage.getItem(REPLAY_REVEAL_KEY) === '1'; } catch { return false; }\n})();\n\n/** policy-loader 讀到 Firestore 設定時呼叫（只有 true 才開）。 */\nexport function setReplayRevealOppPref(v: unknown): void {\n  _reveal = v === true;\n  try { if (typeof localStorage !== 'undefined') localStorage.setItem(REPLAY_REVEAL_KEY, _reveal ? '1' : '0'); } catch { /* */ }\n}\n"
   ],
   [
    "})();\nexport function setReplayRevealRankedPref(v: unknown): void {\n  _ranked = v === undefined ? null : v === true;\n  try { if (typeof localStorage !== 'undefined') { if (_ranked === null) localStorage.removeItem(REPLAY_REVEAL_RANKED_KEY); else localStorage.setItem(REPLAY_REVEAL_RANKED_KEY, _ranked ? '1' : '0'); } } catch { /* */ }\n}\n",
    "})();\nexport function setReplayRevealRankedPref(v: unknown): void {\n  _ranked = typeof v === 'boolean' ? v : null;\n  try { if (typeof localStorage !== 'undefined') { if (_ranked === null) localStorage.removeItem(REPLAY_REVEAL_RANKED_KEY); else localStorage.setItem(REPLAY_REVEAL_RANKED_KEY, _ranked ? '1' : '0'); } } catch { /* */ }\n}\n"
   ],
   [
    "/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。ranked：這一場是積分賽。 */\nexport function replayRevealsOpponent(ranked = false): boolean { return ranked && _ranked !== null ? _ranked : _reveal; }\n\nconst SHARE_PREFIX = 'ptcg_replay_share_v1:';\n\n/** 每個帳號在這台裝置上的選擇。讀不到設定時保守遮蔽。 */\nexport function readReplayShare(uid: string | undefined): boolean {\n  if (!uid) return false;\n  try {\n    const value = localStorage.getItem(SHARE_PREFIX + uid);\n    return value === null || value === '1';\n  } catch { return false; }\n}\n\nexport function writeReplayShare(uid: string, allow: boolean): boolean {\n  if (!uid) return false;\n  try {\n    localStorage.setItem(SHARE_PREFIX + uid, allow ? '1' : '0');\n    return true;\n  } catch { return false; }\n}\n\n/** 雙方在準備時都同意才互相公開，缺欄位或格式錯誤一律遮蔽。 */\nexport function agreedReplayShare(seats: readonly { replayShare?: boolean }[] | undefined): boolean {\n  return seats?.[0]?.replayShare === true && seats?.[1]?.replayShare === true;\n}\n\nexport function maySeeOpponentReplay(ranked: boolean, agreed: unknown): boolean {\n  return agreed === true && replayRevealsOpponent(ranked);\n}\n",
    "/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。ranked：這一場是積分賽。 */\nexport function replayRevealsOpponent(ranked = false): boolean { return ranked && _ranked !== null ? _ranked : _reveal; }\n"
   ]
  ]
 },
 "src/lib/game/replay-store.ts": {
  "marker": "DB_NAME + ':' + owner",
  "pairs": [
   [
    "\n// ── IndexedDB ────────────────────────────────────────────────────────────\n// 舊版未記錄擁有者，保留原資料庫，避免將它指派給後來登入的帳號。\nfunction openDb(owner: string): Promise<IDBDatabase | null> {\n  return new Promise((resolve) => {\n    try {\n      if (!owner || typeof indexedDB === 'undefined') return resolve(null);\n      const req = indexedDB.open(DB_NAME + ':' + owner, 1);\n      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };\n      req.onsuccess = () => resolve(req.result);\n",
    "\n// ── IndexedDB ────────────────────────────────────────────────────────────\nfunction openDb(): Promise<IDBDatabase | null> {\n  return new Promise((resolve) => {\n    try {\n      if (typeof indexedDB === 'undefined') return resolve(null);\n      const req = indexedDB.open(DB_NAME, 1);\n      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' }); };\n      req.onsuccess = () => resolve(req.result);\n"
   ],
   [
    "\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport function saveReplay(data: ReplayData, owner: string): Promise<string | null> { return inOrder(() => saveReplayNow(data, owner)); }\nasync function saveReplayNow(data: ReplayData, owner: string): Promise<string | null> {\n  const db = await openDb(owner); if (!db) return null;\n  try {\n    const gz = await gzipText(JSON.stringify(data));\n",
    "\n/** 存一場完成的復盤；超過 10 場就刪最舊的。同一局（gameId）重複存只留一份。回傳存檔 id；⭐v6.681 寫入沒有真的完成（中止、空間不足、例外）回 null。 */\nexport function saveReplay(data: ReplayData): Promise<string | null> { return inOrder(() => saveReplayNow(data)); }\nasync function saveReplayNow(data: ReplayData): Promise<string | null> {\n  const db = await openDb(); if (!db) return null;\n  try {\n    const gz = await gzipText(JSON.stringify(data));\n"
   ],
   [
    "\n/** 最近的復盤（新→舊），只回摘要。 */\nexport async function listReplays(owner: string): Promise<SavedReplayInfo[]> {\n  const db = await openDb(owner); if (!db) return [];\n  try {\n    // ⭐v6.600 站長：本機的對戰（本機雙人、vs AI）完全不需要復盤紀錄 ⇒ v6.563 以前留下的舊紀錄不列出（存新的一場時順便清掉）\n",
    "\n/** 最近的復盤（新→舊），只回摘要。 */\nexport async function listReplays(): Promise<SavedReplayInfo[]> {\n  const db = await openDb(); if (!db) return [];\n  try {\n    // ⭐v6.600 站長：本機的對戰（本機雙人、vs AI）完全不需要復盤紀錄 ⇒ v6.563 以前留下的舊紀錄不列出（存新的一場時順便清掉）\n"
   ],
   [
    " *   讀和寫在同一筆交易裡，不會蓋掉同時在存的回放。回傳更正了幾份。\n */\nexport function correctReplayResults(truth: readonly ReplayTruth[], owner: string): Promise<number> { return inOrder(() => correctNow(truth, owner)); }\nexport interface ReplayTruth { gameId?: string | null; won: boolean | null; oppNick?: string }\n/** 摘要改成這個勝敗；有改才回 true。 */\n",
    " *   讀和寫在同一筆交易裡，不會蓋掉同時在存的回放。回傳更正了幾份。\n */\nexport function correctReplayResults(truth: readonly ReplayTruth[]): Promise<number> { return inOrder(() => correctNow(truth)); }\nexport interface ReplayTruth { gameId?: string | null; won: boolean | null; oppNick?: string }\n/** 摘要改成這個勝敗；有改才回 true。 */\n"
   ],
   [
    "  return true;\n}\nasync function correctNow(truth: readonly ReplayTruth[], owner: string): Promise<number> {\n  const want = new Map<string, ReplayTruth>();\n  for (const t of truth) if (t.gameId && typeof t.won === 'boolean') want.set(t.gameId, t);\n  if (!want.size) return 0;\n  const db = await openDb(owner); if (!db) return 0;\n  let n = 0;\n  try {\n",
    "  return true;\n}\nasync function correctNow(truth: readonly ReplayTruth[]): Promise<number> {\n  const want = new Map<string, ReplayTruth>();\n  for (const t of truth) if (t.gameId && typeof t.won === 'boolean') want.set(t.gameId, t);\n  if (!want.size) return 0;\n  const db = await openDb(); if (!db) return 0;\n  let n = 0;\n  try {\n"
   ],
   [
    "          if (r.id === IN_PROGRESS_ID || !r.meta || !t) continue;\n          const m = { ...r.meta };\n          // 舊資料可能缺少座位標記，仍保留對手名稱的交叉檢查。\n          const own = m.viewerSeat === 1 ? m.p2name : m.p1name, opp = m.viewerSeat === 1 ? m.p1name : m.p2name;\n          if (t.oppNick && own === t.oppNick && opp !== t.oppNick) continue;\n",
    "          if (r.id === IN_PROGRESS_ID || !r.meta || !t) continue;\n          const m = { ...r.meta };\n          // 回放存在裝置、不分帳號：記錄的那一側就是我的「對手」⇒ 這份是對手的帳號在同一台裝置存的，標示本來就對\n          const own = m.viewerSeat === 1 ? m.p2name : m.p1name, opp = m.viewerSeat === 1 ? m.p1name : m.p2name;\n          if (t.oppNick && own === t.oppNick && opp !== t.oppNick) continue;\n"
   ],
   [
    "}\n\nexport async function loadReplay(id: string, owner: string): Promise<ReplayData | null> {\n  const db = await openDb(owner); if (!db) return null;\n  try {\n    const row = await tx<Row>(db, 'readonly', (s) => s.get(id) as IDBRequest<Row>);\n",
    "}\n\nexport async function loadReplay(id: string): Promise<ReplayData | null> {\n  const db = await openDb(); if (!db) return null;\n  try {\n    const row = await tx<Row>(db, 'readonly', (s) => s.get(id) as IDBRequest<Row>);\n"
   ],
   [
    "}\n\nexport async function deleteReplay(id: string, owner: string): Promise<boolean> {\n  const db = await openDb(owner); if (!db) return false;\n  try { await tx(db, 'readwrite', (s) => { s.delete(id); }); return true; } finally { db.close(); }\n}\n\n/** 進行中的對局：存目前為止的步驟（只留一份，換局就覆蓋）。 */\nexport function saveInProgress(gameId: string, steps: ReplayStep[], owner: string): Promise<void> {\n  return inOrder(() => saveProgressNow(gameId, steps, owner));\n}\nasync function saveProgressNow(gameId: string, steps: ReplayStep[], owner: string): Promise<void> {\n  const db = await openDb(owner); if (!db) return;\n  try {\n    const gz = await gzipText(JSON.stringify(steps));\n",
    "}\n\nexport async function deleteReplay(id: string): Promise<boolean> {\n  const db = await openDb(); if (!db) return false;\n  try { await tx(db, 'readwrite', (s) => { s.delete(id); }); return true; } finally { db.close(); }\n}\n\n/** 進行中的對局：存目前為止的步驟（只留一份，換局就覆蓋）。 */\nexport async function saveInProgress(gameId: string, steps: ReplayStep[]): Promise<void> {\n  const db = await openDb(); if (!db) return;\n  try {\n    const gz = await gzipText(JSON.stringify(steps));\n"
   ],
   [
    "}\n/** 重新整理後接著記：只有同一局（gameId 相同）才拿得到。 */\nexport async function loadInProgress(gameId: string, owner: string): Promise<ReplayStep[] | null> {\n  const db = await openDb(owner); if (!db) return null;\n  try {\n    const row = await tx<Row>(db, 'readonly', (s) => s.get(IN_PROGRESS_ID) as IDBRequest<Row>);\n",
    "}\n/** 重新整理後接著記：只有同一局（gameId 相同）才拿得到。 */\nexport async function loadInProgress(gameId: string): Promise<ReplayStep[] | null> {\n  const db = await openDb(); if (!db) return null;\n  try {\n    const row = await tx<Row>(db, 'readonly', (s) => s.get(IN_PROGRESS_ID) as IDBRequest<Row>);\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "const committed = await oracleTx",
  "pairs": [
   [
    "import type { GameState } from './types';\nimport type { Card } from '$lib/cards/types';\nimport { agreedReplayShare } from './replay-policy';\nimport { createGame } from './engine';\nimport { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）\n",
    "import type { GameState } from './types';\nimport type { Card } from '$lib/cards/types';\nimport { createGame } from './engine';\nimport { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）\n"
   ],
   [
    "    const myEmail = auth.currentUser?.email ?? null;\n    const newSeats = seats.map((s, i) => {\n      if (moveUp && i === existingIdx) return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      if (i !== targetIdx) return s;\n      return { ...s, replayShare: false, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: (i < 2 && exp?.first) || ('random' as const) };\n    });\n    if (note) note.own = { uid, made: Number(cur.createdAt) || 0, at: targetIdx };\n",
    "    const myEmail = auth.currentUser?.email ?? null;\n    const newSeats = seats.map((s, i) => {\n      if (moveUp && i === existingIdx) return { ...s, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      if (i !== targetIdx) return s;\n      return { ...s, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: (i < 2 && exp?.first) || ('random' as const) };\n    });\n    if (note) note.own = { uid, made: Number(cur.createdAt) || 0, at: targetIdx };\n"
   ],
   [
    "      const i = findMySeatIdx(seats, own.uid);\n      if (cur.createdAt !== own.made || i < 0 || i !== own.at || (i < 2 && cur.status !== 'lobby')) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n    }, { expectedUid: own.uid });\n",
    "      const i = findMySeatIdx(seats, own.uid);\n      if (cur.createdAt !== own.made || i < 0 || i !== own.at || (i < 2 && cur.status !== 'lobby')) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n    }, { expectedUid: own.uid });\n"
   ],
   [
    "    const newSeats = seats.map((s, i) => {\n      if (i === myIdx) {\n        return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      }\n      if (i === targetIdx) {\n        return { ...s, replayShare: false, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      }\n      return s;\n",
    "    const newSeats = seats.map((s, i) => {\n      if (i === myIdx) {\n        return { ...s, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      }\n      if (i === targetIdx) {\n        return { ...s, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n      }\n      return s;\n"
   ],
   [
    "    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設牌組');\n    const newSeats = data.seats.map((s, i) =>\n      i === myIdx ? { ...s, replayShare: false, deckEntries, deckId: deckId ?? null, ready: false } : s\n    );\n    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n",
    "    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能設牌組');\n    const newSeats = data.seats.map((s, i) =>\n      i === myIdx ? { ...s, deckEntries, deckId: deckId ?? null, ready: false } : s\n    );\n    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n"
   ],
   [
    "}\n\nexport async function setSeatReady(roomCode: string, ready: boolean, replayShare = false): Promise<void> {\n  const uid = await getMyUid();\n  await oracleTx(roomCode.toUpperCase(), (data) => {\n",
    "}\n\nexport async function setSeatReady(roomCode: string, ready: boolean): Promise<void> {\n  const uid = await getMyUid();\n  await oracleTx(roomCode.toUpperCase(), (data) => {\n"
   ],
   [
    "    if (myIdx < 0) throw new Error('你不在此房間');\n    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');\n    if (data.status !== 'lobby' || data.gameState) throw new Error('對戰已開始');\n    const seat = data.seats[myIdx];\n    if (ready && countDeckCards(seat.deckEntries) !== 60) {\n      throw new Error('請先選擇 60 張牌組');\n    }\n    const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready, replayShare: ready && replayShare === true } : s);\n    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n  });\n",
    "    if (myIdx < 0) throw new Error('你不在此房間');\n    if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');\n    const seat = data.seats[myIdx];\n    if (ready && countDeckCards(seat.deckEntries) !== 60) {\n      throw new Error('請先選擇 60 張牌組');\n    }\n    const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready } : s);\n    return { ...data, seats: newSeats, memberUids: computeMemberUids(newSeats) };\n  });\n"
   ],
   [
    "      if (i < 0) throw NOT_LOBBY;\n      const ns = seats.map((s, k) =>\n        k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n      );\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n",
    "      if (i < 0) throw NOT_LOBBY;\n      const ns = seats.map((s, k) =>\n        k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n      );\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n"
   ],
   [
    "      const i = findMySeatIdx(seats, uid);\n      if ((own && cur.createdAt !== own.made) || cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n    }, { expectedUid: uid });\n",
    "      const i = findMySeatIdx(seats, uid);\n      if ((own && cur.createdAt !== own.made) || cur.status !== 'lobby' || i < 0 || cur.hostUid !== uid || seats.some((s, k) => k !== i && !!s?.uid)) throw KEEP;\n      const ns = seats.map((s, k) => (k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s));\n      return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n    }, { expectedUid: uid });\n"
   ],
   [
    "}\n\nexport async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<GameState | void> {\n  const uid = oracleCurrentUid();\n  if (!uid) return;\n",
    "}\n\nexport async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<void> {\n  const uid = oracleCurrentUid();\n  if (!uid) return;\n"
   ],
   [
    "        || myIdx > 1 || oracleCurrentUid() !== uid) return;\n      const staleSurrender = new Error('stale-surrender');\n      const committed = await oracleTx(code, (cur) => {\n        if (cur.status !== 'playing' || cur.createdAt !== data.createdAt || cur.gameState?.id !== forfeitGameId\n          || findMySeatIdx(cur.seats, uid) !== myIdx) throw staleSurrender;\n",
    "        || myIdx > 1 || oracleCurrentUid() !== uid) return;\n      const staleSurrender = new Error('stale-surrender');\n      await oracleTx(code, (cur) => {\n        if (cur.status !== 'playing' || cur.createdAt !== data.createdAt || cur.gameState?.id !== forfeitGameId\n          || findMySeatIdx(cur.seats, uid) !== myIdx) throw staleSurrender;\n"
   ],
   [
    "        return { ...cur, gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended' };\n      }, { expectedUid: uid }).catch(error => { if (error !== staleSurrender) throw error; });\n      const final = committed?.gameState;\n      if (final?.id === forfeitGameId && final.phase === 'game-over') return final;\n      return;\n    }\n",
    "        return { ...cur, gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended' };\n      }, { expectedUid: uid }).catch(error => { if (error !== staleSurrender) throw error; });\n      return;\n    }\n"
   ],
   [
    "        if (i < 2 || cur.createdAt !== data.createdAt) throw staleSpectator;\n        const ns = seats.map((s, k) =>\n          k === i ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n        );\n        return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n",
    "        if (i < 2 || cur.createdAt !== data.createdAt) throw staleSpectator;\n        const ns = seats.map((s, k) =>\n          k === i ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n        );\n        return { ...cur, seats: ns, memberUids: computeMemberUids(ns) };\n"
   ],
   [
    "      return {\n        ...data,\n        gameState: JSON.parse(JSON.stringify({ ...newGame, replayShared: data.gameState?.replayShared === true })),\n        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中（一般重開本來就是 playing，不變）\n        restartProposed: null,\n",
    "      return {\n        ...data,\n        gameState: JSON.parse(JSON.stringify(newGame)),\n        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中（一般重開本來就是 playing，不變）\n        restartProposed: null,\n"
   ],
   [
    "      if (data.status !== 'lobby') return data;\n      if (data.gameState) return data;\n      // 每輪重試都取交易內最新座位，贏得建局的一方也使用這份盤面。\n      gameState.replayShared = agreedReplayShare(data.seats);\n      // ⭐v6.761 寫入途中對方剛好離開（這一輪是撞版本後重做）⇒ 不開一局對面沒有人的對戰\n      if (Array.isArray(data.seats) && data.seats.length > 1 && (!data.seats[0]?.uid || !data.seats[1]?.uid)) return data;\n",
    "      if (data.status !== 'lobby') return data;\n      if (data.gameState) return data;\n      // ⭐v6.761 寫入途中對方剛好離開（這一輪是撞版本後重做）⇒ 不開一局對面沒有人的對戰\n      if (Array.isArray(data.seats) && data.seats.length > 1 && (!data.seats[0]?.uid || !data.seats[1]?.uid)) return data;\n"
   ],
   [
    "      ?.gameState?.id;\n    if (typeof finalId === 'string' && typeof gameState.id === 'string') {\n      if (finalId !== gameState.id) return false;\n      gameState.replayShared = room.gameState?.replayShared === true;\n      return true;\n    }\n    return marked;\n",
    "      ?.gameState?.id;\n    if (typeof finalId === 'string' && typeof gameState.id === 'string') {\n      return finalId === gameState.id;\n    }\n    return marked;\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "replayShare?: boolean",
  "pairs": [
   [
    "import type { Card } from '$lib/cards/types';\n// v4.60 checkAndAcceptRestart transaction calls createGame internally\nimport { agreedReplayShare } from './replay-policy';\nimport { createGame } from './engine';\nimport { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）\n",
    "import type { Card } from '$lib/cards/types';\n// v4.60 checkAndAcceptRestart transaction calls createGame internally\nimport { createGame } from './engine';\nimport { buildConcededGame } from './concede';   // ⭐v6.582 認輸並提議重新開局（唯一判準）\n"
   ],
   [
    "  deckId?: string | null;\n  ready: boolean;\n  /** 本局準備時同意對手在復盤查看隱藏牌。舊版未送出時視為未同意。 */\n  replayShare?: boolean;\n  /** v3.75：本玩家在贏擲幣時希望先攻 / 後攻 / 隨機（對手看不到自己選什麼）。\n   *  預設 'random' — 等同舊版行為。 */\n",
    "  deckId?: string | null;\n  ready: boolean;\n  /** v3.75：本玩家在贏擲幣時希望先攻 / 後攻 / 隨機（對手看不到自己選什麼）。\n   *  預設 'random' — 等同舊版行為。 */\n"
   ],
   [
    "  const newSeats = seats.map((s, i) => {\n    if (i !== targetIdx) return s;\n    return { ...s, replayShare: false, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n  });\n\n",
    "  const newSeats = seats.map((s, i) => {\n    if (i !== targetIdx) return s;\n    return { ...s, uid, email: myEmail, name: guestName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n  });\n\n"
   ],
   [
    "    if (i === myIdx) {\n      // 清空原座位\n      return { ...s, replayShare: false, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n    }\n    if (i === targetIdx) {\n      return { ...s, replayShare: false, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n    }\n    return s;\n",
    "    if (i === myIdx) {\n      // 清空原座位\n      return { ...s, uid: null, email: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n    }\n    if (i === targetIdx) {\n      return { ...s, uid, email: myEmail, name: myName, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const };\n    }\n    return s;\n"
   ],
   [
    "\n  const newSeats = data.seats.map((s, i) =>\n    i === myIdx ? { ...s, replayShare: false, deckEntries, deckId: deckId ?? null, ready: false } : s\n  );\n  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });\n",
    "\n  const newSeats = data.seats.map((s, i) =>\n    i === myIdx ? { ...s, deckEntries, deckId: deckId ?? null, ready: false } : s\n  );\n  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });\n"
   ],
   [
    "  roomCode: string,\n  ready: boolean,\n  replayShare = false,\n): Promise<void> {\n  const uid = auth.currentUser?.uid;\n",
    "  roomCode: string,\n  ready: boolean,\n): Promise<void> {\n  const uid = auth.currentUser?.uid;\n"
   ],
   [
    "  if (myIdx < 0) throw new Error('你不在此房間');\n  if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');\n  if (data.status !== 'lobby' || data.gameState) throw new Error('對戰已開始');\n  const seat = data.seats[myIdx];\n  if (ready && countDeckCards(seat.deckEntries) !== 60) {\n",
    "  if (myIdx < 0) throw new Error('你不在此房間');\n  if (data.seats[myIdx].role === 'spectator') throw new Error('觀戰位不能準備');\n  const seat = data.seats[myIdx];\n  if (ready && countDeckCards(seat.deckEntries) !== 60) {\n"
   ],
   [
    "  }\n\n  const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready, replayShare: ready && replayShare === true } : s);\n  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });\n}\n",
    "  }\n\n  const newSeats = data.seats.map((s, i) => i === myIdx ? { ...s, ready } : s);\n  await updateDoc(ref, { seats: newSeats, memberUids: computeMemberUids(newSeats), updatedAt: serverTimestamp() });\n}\n"
   ],
   [
    "\n// >>> v6687-firestore-leave\nexport async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<GameState | void> {\n  const uid = auth.currentUser?.uid;\n  if (!uid) return;\n  const ref = doc(db, 'rooms', roomCode.toUpperCase());\n  return runTransaction(db, async tx => {\n    const snap = await tx.get(ref);\n    if (!snap.exists() || auth.currentUser?.uid !== uid) return;\n",
    "\n// >>> v6687-firestore-leave\nexport async function leaveRoom(roomCode: string, forfeitGameId?: string): Promise<void> {\n  const uid = auth.currentUser?.uid;\n  if (!uid) return;\n  const ref = doc(db, 'rooms', roomCode.toUpperCase());\n  await runTransaction(db, async tx => {\n    const snap = await tx.get(ref);\n    if (!snap.exists() || auth.currentUser?.uid !== uid) return;\n"
   ],
   [
    "      };\n      tx.update(ref, { gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended', updatedAt: serverTimestamp() });\n      return forfeitGame;\n    }\n    // 以交易當下的座位為準，開打後只清除自己占用的觀戰位。\n    if (data.status !== 'lobby' && myIdx < 2) return;\n    const newSeats = data.seats.map((s, i) =>\n      i === myIdx ? { ...s, replayShare: false, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n    );\n    if (data.status === 'lobby' && newSeats.every(s => s.uid === null)) tx.delete(ref);\n",
    "      };\n      tx.update(ref, { gameState: JSON.parse(JSON.stringify(forfeitGame)), status: 'ended', updatedAt: serverTimestamp() });\n      return;\n    }\n    // 以交易當下的座位為準，開打後只清除自己占用的觀戰位。\n    if (data.status !== 'lobby' && myIdx < 2) return;\n    const newSeats = data.seats.map((s, i) =>\n      i === myIdx ? { ...s, uid: null, name: null, deckEntries: null, deckId: null, ready: false, firstChoicePreference: 'random' as const } : s\n    );\n    if (data.status === 'lobby' && newSeats.every(s => s.uid === null)) tx.delete(ref);\n"
   ],
   [
    "      );\n      tx.update(ref, {\n        gameState: JSON.parse(JSON.stringify({ ...newGame, replayShared: data.gameState?.replayShared === true })),\n        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中\n        restartProposed: deleteField(),\n",
    "      );\n      tx.update(ref, {\n        gameState: JSON.parse(JSON.stringify(newGame)),\n        status: 'playing',          // ⭐v6.582 認輸後重開：房間從 'ended' 回到對戰中\n        restartProposed: deleteField(),\n"
   ],
   [
    "      if (data.status !== 'lobby') return false;\n      if (data.gameState) return false;\n      // 每輪重試都取交易內最新座位，贏得建局的一方也使用這份盤面。\n      gameState.replayShared = agreedReplayShare(data.seats);\n      tx.update(ref, {\n        gameState: JSON.parse(JSON.stringify(gameState)),\n",
    "      if (data.status !== 'lobby') return false;\n      if (data.gameState) return false;\n      tx.update(ref, {\n        gameState: JSON.parse(JSON.stringify(gameState)),\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "dprSeq++; dprLocal = [];",
  "pairs": [
   [
    "      if (firebaseUser?.uid !== u?.uid) {\n        mineAccountSeq++;\n        dprSeq++; dprLocal = [];\n        eligible = [];\n        tournamentPost = null;\n",
    "      if (firebaseUser?.uid !== u?.uid) {\n        mineAccountSeq++;\n        eligible = [];\n        tournamentPost = null;\n"
   ],
   [
    "      try {\n        const RS = await import('$lib/game/replay-store');\n        const rows = await RS.listReplays(firebaseUser?.uid ?? '');\n        if (seq !== dprSeq) return;\n        dprLocal = rows as LocalReplayRow[];\n",
    "      try {\n        const RS = await import('$lib/game/replay-store');\n        const rows = await RS.listReplays();\n        if (seq !== dprSeq) return;\n        dprLocal = rows as LocalReplayRow[];\n"
   ],
   [
    "    try {\n      const RS = await import('$lib/game/replay-store');\n      const owner = firebaseUser?.uid;\n      if (!owner) return;\n      const data = await RS.loadReplay(id, owner);\n      if (owner !== firebaseUser?.uid) return;\n      if (!data) { dprMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n      const bytes = await RS.gzipText(JSON.stringify(data));\n      if (owner === firebaseUser?.uid) await dprUpload(bytes);\n    } catch (e: any) { dprMsg = String(e?.message ?? e); }\n  }\n",
    "    try {\n      const RS = await import('$lib/game/replay-store');\n      const data = await RS.loadReplay(id);\n      if (!data) { dprMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n      await dprUpload(await RS.gzipText(JSON.stringify(data)));\n    } catch (e: any) { dprMsg = String(e?.message ?? e); }\n  }\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "let rankedSurrenderId",
  "pairs": [
   [
    "  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, correctReplayResults, applyReplayResult, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { maySeeOpponentReplay, readReplayShare, writeReplayShare } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n  import { evaluateSelectionFilter, isKnownSelectionFilter, isMegaExCard, isPokemonExCard,\n           isBasicEnergyOfType as isBasicEnergyOfTypeCentral,\n",
    "  import { replayKeyAction, REPLAY_KEY_BLOCKING_OVERLAYS } from '$lib/game/replay-keys';   // ⭐v6.649 回放鍵盤快捷鍵的唯一判準\n  import { saveReplay, correctReplayResults, applyReplayResult, listReplays, loadReplay, deleteReplay, saveInProgress, loadInProgress, downloadReplayFile, parseReplayBytes, MAX_SAVED_REPLAYS, replayImportByteLimit, type SavedReplayInfo } from '$lib/game/replay-store';\n  import { replayRevealsOpponent } from '$lib/game/replay-policy';   // ⭐v6.557 手牌互疊量依實際寬度計算（唯一判準）\n  import { evaluateSelectionFilter, isKnownSelectionFilter, isMegaExCard, isPokemonExCard,\n           isBasicEnergyOfType as isBasicEnergyOfTypeCentral,\n"
   ],
   [
    "  let replayLobbyOpen = $state(false);\n  let replayList = $state<SavedReplayInfo[]>([]);\n  // 登入還原完成但匿名登入失敗時，訪客有自己的本機分區。\n  const replayOwner = $derived(firebaseUser?.uid ?? (tAuthResolved && !auth.currentUser ? 'guest' : ''));\n  let replayShare = $state(false);\n  let replayListSeq = 0;\n  let replaySession = $state.raw<{ owner: string; revealOpp: boolean } | null>(null);\n\n  function updateReplayShare(allow: boolean) {\n    if (!writeReplayShare(replayOwner, allow)) {\n      replayLobbyMsg = '無法儲存公開設定，請確認瀏覽器允許本機儲存。';\n      return;\n    }\n    replayShare = allow;\n    replayLobbyMsg = '';\n  }\n  let replayLobbyMsg = $state('');\n  // ⭐v6.563 站長：「本機雙人和 vs AI，我覺得沒有必要放入復盤的紀錄裏面，復盤只要放一般對戰就好」⇒ 只記休閒線上對戰（自己是 P1／P2）\n",
    "  let replayLobbyOpen = $state(false);\n  let replayList = $state<SavedReplayInfo[]>([]);\n  let replayLobbyMsg = $state('');\n  // ⭐v6.563 站長：「本機雙人和 vs AI，我覺得沒有必要放入復盤的紀錄裏面，復盤只要放一般對戰就好」⇒ 只記休閒線上對戰（自己是 P1／P2）\n"
   ],
   [
    "  let replaySaveState = $state<'none' | 'local' | 'saving' | 'saved' | 'failed'>('none');\n  // ⭐v6.678（審查 P2-1）終局視窗只認「這一局」的復盤檔：換到不記錄的模式（vs AI、錦標賽）時，上一局的檔不會留在下一局的結算視窗\n  const replayForThisGame = $derived(lastSavedReplay && game && lastSavedReplay.meta?.gameId === game.id\n    && (mode !== 'online' || replaySession?.owner === replayOwner) ? lastSavedReplay : null);\n  $effect(() => {\n    const g = game;\n    if (!g || !(replayRecordable || replayLocalDownloadOnly)) return;\n    if (replayRecordable && !replayOwner) return;\n    untrack(() => onReplayGameState(g));\n  });\n",
    "  let replaySaveState = $state<'none' | 'local' | 'saving' | 'saved' | 'failed'>('none');\n  // ⭐v6.678（審查 P2-1）終局視窗只認「這一局」的復盤檔：換到不記錄的模式（vs AI、錦標賽）時，上一局的檔不會留在下一局的結算視窗\n  const replayForThisGame = $derived(lastSavedReplay && game && lastSavedReplay.meta?.gameId === game.id ? lastSavedReplay : null);\n  $effect(() => {\n    const g = game;\n    if (!g || !(replayRecordable || replayLocalDownloadOnly)) return;\n    untrack(() => onReplayGameState(g));\n  });\n"
   ],
   [
    "    if (!g?.id) return;\n    const _store = mode === 'online';   // ⭐v6.678 只有線上對戰存進裝置（本機雙人只給下載）\n    if (!_replayRec || _replayRec.gameId !== g.id || (_store && replaySession?.owner !== replayOwner)) {\n      replaySession = {\n        owner: _store ? replayOwner : '',\n        revealOpp: _store && maySeeOpponentReplay(rkGame, g.replayShared),\n      };\n      const rec = createReplayRecorder(g.id);\n      _replayRec = rec; _replayLastHalf = '';\n      // 換帳號時不接回另一個帳號的步驟，終局也要重新歸屬。\n      if (_replayFinalizedId === g.id) _replayFinalizedId = '';\n      _replayDecks = { gameId: g.id, my: replayMyDeckName(), opp: null, tries: 0, busy: false };   // ⭐v6.600\n      if (_store) replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) { lastSavedReplay = null; lastReplayStored = false; replaySaveState = 'none'; }\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n      if (_store) loadInProgress(g.id, replaySession.owner).then((prev) => {\n        if (!prev || !prev.length || _replayRec !== rec) return;\n        _replayResumedId = g.id;   // ⭐v6.762 前半場是存檔時已遮住對手手牌的版本\n",
    "    if (!g?.id) return;\n    const _store = mode === 'online';   // ⭐v6.678 只有線上對戰存進裝置（本機雙人只給下載）\n    if (!_replayRec || _replayRec.gameId !== g.id) {\n      const rec = createReplayRecorder(g.id);\n      _replayRec = rec; _replayLastHalf = '';\n      _replayDecks = { gameId: g.id, my: replayMyDeckName(), opp: null, tries: 0, busy: false };   // ⭐v6.600\n      if (_store) replayFetchOppArchetype(g);\n      if (_replayFinalizedId !== g.id) { lastSavedReplay = null; lastReplayStored = false; replaySaveState = 'none'; }\n      // 重新整理後的同一局：把之前存的進度接在前面（只取比目前更早的步驟）\n      if (_store) loadInProgress(g.id).then((prev) => {\n        if (!prev || !prev.length || _replayRec !== rec) return;\n        _replayResumedId = g.id;   // ⭐v6.762 前半場是存檔時已遮住對手手牌的版本\n"
   ],
   [
    "    }\n    const rec = _replayRec;\n    if (!replaySession || (_store && replaySession.owner !== replayOwner)) return;\n    if (recordStep(rec, g)) {\n      const half = (g.turn ?? 0) + '|' + (g.activePlayerIndex ?? '');\n",
    "    }\n    const rec = _replayRec;\n    if (recordStep(rec, g)) {\n      const half = (g.turn ?? 0) + '|' + (g.activePlayerIndex ?? '');\n"
   ],
   [
    "        replayFetchOppArchetype(g);\n        // 線上對戰、遮蔽開關關閉 ⇒ 進行中那份也先遮再存（中離時它會留在瀏覽器裡）\n        const toSave = stepsForStorage(rec.steps, { online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null, revealOpp: replaySession.revealOpp });\n        if (toSave) void saveInProgress(rec.gameId, toSave, replaySession.owner);\n      }\n    }\n",
    "        replayFetchOppArchetype(g);\n        // 線上對戰、遮蔽開關關閉 ⇒ 進行中那份也先遮再存（中離時它會留在瀏覽器裡）\n        const toSave = stepsForStorage(rec.steps, { online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null, revealOpp: replayRevealsOpponent(rkGame) });\n        if (toSave) void saveInProgress(rec.gameId, toSave);\n      }\n    }\n"
   ],
   [
    "      _replayFinalizedId = g.id; rec.endKey = _end;\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n        ai: aiPlayerIndex !== null, revealOpp: replaySession.revealOpp, appVersion: VERSION, now: gameClockNow(),\n        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      // ⭐v6.681（sol 6.2 審查 P2）等寫入確認完成才說「已存」；沒存成要照實說（保留下載鈕）。快速換局時只更新同一份資料的狀態\n      if (data) {\n        lastSavedReplay = data; lastReplayStored = false; replaySaveState = _store ? 'saving' : 'local';\n        if (_store) { const d = data; void saveReplay(d, replaySession.owner).then((sid) => { if (lastSavedReplay !== d) return; lastReplayStored = !!sid; replaySaveState = sid ? 'saved' : 'failed'; }, () => { if (lastSavedReplay === d) replaySaveState = 'failed'; }); }\n      }\n    }\n",
    "      _replayFinalizedId = g.id; rec.endKey = _end;\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n        ai: aiPlayerIndex !== null, revealOpp: replayRevealsOpponent(rkGame), appVersion: VERSION, now: gameClockNow(),\n        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n      // ⭐v6.681（sol 6.2 審查 P2）等寫入確認完成才說「已存」；沒存成要照實說（保留下載鈕）。快速換局時只更新同一份資料的狀態\n      if (data) {\n        lastSavedReplay = data; lastReplayStored = false; replaySaveState = _store ? 'saving' : 'local';\n        if (_store) { const d = data; void saveReplay(d).then((sid) => { if (lastSavedReplay !== d) return; lastReplayStored = !!sid; replaySaveState = sid ? 'saved' : 'failed'; }, () => { if (lastSavedReplay === d) replaySaveState = 'failed'; }); }\n      }\n    }\n"
   ],
   [
    "  // <<< v6595-tourn-replay-download\n  async function refreshReplayList() {\n    const seq = ++replayListSeq;\n    const owner = replayOwner;\n    const list = await listReplays(owner);\n    if (seq === replayListSeq && owner === replayOwner) replayList = list;\n  }\n  function openReplayLobby() {\n",
    "  // <<< v6595-tourn-replay-download\n  async function refreshReplayList() {\n    replayList = await listReplays();\n  }\n  function openReplayLobby() {\n"
   ],
   [
    "  $effect(() => {\n    // 回到「開始對戰」畫面（mode===null、不在錦標賽頁）就刷新清單；登入狀態改變時也重抓錦標賽那一區\n    const owner = replayOwner;\n    replayList = [];\n    replayShare = readReplayShare(owner);\n    if (!atHub) return;\n    const _u = owner + '|' + isAnonymous;\n    // ⭐v6.778 打完一場、離開房間也會回到這裡 ⇒ 只有換了登入身分才不受 30 秒節流\n    untrack(() => { replayLobbyOpen = true; void refreshReplayList(); if (_u !== _myTournFor) { _myTournFor = _u; _myTournAt = 0; } void loadMyTournMatches(); });\n",
    "  $effect(() => {\n    // 回到「開始對戰」畫面（mode===null、不在錦標賽頁）就刷新清單；登入狀態改變時也重抓錦標賽那一區\n    if (!atHub) return;\n    const _u = (firebaseUser?.uid ?? '') + '|' + isAnonymous;\n    // ⭐v6.778 打完一場、離開房間也會回到這裡 ⇒ 只有換了登入身分才不受 30 秒節流\n    untrack(() => { replayLobbyOpen = true; void refreshReplayList(); if (_u !== _myTournFor) { _myTournFor = _u; _myTournAt = 0; } void loadMyTournMatches(); });\n"
   ],
   [
    "    replayLoading = true;\n    try {\n    if (fromRanked) await auth.authStateReady();\n    const owner = fromRanked ? auth.currentUser?.uid ?? '' : replayOwner;\n    const data = await loadReplay(id, owner);\n    if (owner !== (fromRanked ? auth.currentUser?.uid ?? '' : replayOwner)) return;\n    if (!data && fromRanked) { saveRankedNotice('讀不到這份回放（可能已被較新的對戰取代，或瀏覽器資料被清除）'); void goto(base + '/ranked', { replaceState: true }); return; }\n    if (!data) { replayLobbyMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n",
    "    replayLoading = true;\n    try {\n    const data = await loadReplay(id);\n    if (!data && fromRanked) { saveRankedNotice('讀不到這份回放（可能已被較新的對戰取代，或瀏覽器資料被清除）'); void goto(base + '/ranked', { replaceState: true }); return; }\n    if (!data) { replayLobbyMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n"
   ],
   [
    "  }\n  async function downloadSavedReplay(id: string) {\n    const owner = replayOwner;\n    const data = await loadReplay(id, owner);\n    if (owner !== replayOwner) return;\n    if (data) await downloadReplayFile(data); else replayLobbyMsg = '讀不到這份復盤';\n  }\n  async function removeSavedReplay(id: string) {\n    await deleteReplay(id, replayOwner);\n    await refreshReplayList();\n  }\n",
    "  }\n  async function downloadSavedReplay(id: string) {\n    const data = await loadReplay(id);\n    if (data) await downloadReplayFile(data); else replayLobbyMsg = '讀不到這份復盤';\n  }\n  async function removeSavedReplay(id: string) {\n    await deleteReplay(id);\n    await refreshReplayList();\n  }\n"
   ],
   [
    "  //   現在只有**佇列已滿**（前面已經排了 TACT_QUEUE_MAX 個手勢還沒送出）才會真的擋，\n  //   而且擋下來一定有文字說明（tActSay ／ TACT_BLOCKED_MSG）。\n  let rankedSurrenderId = $state('');\n  const actionSending = $derived(isTournament && tInFlight);\n  const actionBusy = $derived(isTournament && tInFlight && tActQueue.length >= TACT_QUEUE_MAX);\n",
    "  //   現在只有**佇列已滿**（前面已經排了 TACT_QUEUE_MAX 個手勢還沒送出）才會真的擋，\n  //   而且擋下來一定有文字說明（tActSay ／ TACT_BLOCKED_MSG）。\n  const actionSending = $derived(isTournament && tInFlight);\n  const actionBusy = $derived(isTournament && tInFlight && tActQueue.length >= TACT_QUEUE_MAX);\n"
   ],
   [
    "  ) {\n    if (!game || !poolReady) return;\n    if (rankedSurrenderId === game.id) return;\n    // v2.276 Phase 3：觀戰者所有 action 都被擋（read-only）\n    // ⭐v6.197 改問中央述詞 canAct（fail-closed：認不出座位一律當觀戰者）\n",
    "  ) {\n    if (!game || !poolReady) return;\n    // v2.276 Phase 3：觀戰者所有 action 都被擋（read-only）\n    // ⭐v6.197 改問中央述詞 canAct（fail-closed：認不出座位一律當觀戰者）\n"
   ],
   [
    "    rkReportedFor = rkRoomCode;\n    const code = rkRoomCode;\n    const owner = replayOwner;\n    rkResultGameId = String(g.id ?? '');\n    rkResultText = '🏆 積分賽：結算中…';\n",
    "    rkReportedFor = rkRoomCode;\n    const code = rkRoomCode;\n    rkResultGameId = String(g.id ?? '');\n    rkResultText = '🏆 積分賽：結算中…';\n"
   ],
   [
    "          if (r.result?.scored && r.result.gameId) {   // ⭐v6.757 回放的勝敗以計分結果為準（已存的、結算視窗正要下載的都改）\n            if (lastSavedReplay?.meta?.gameId === r.result.gameId) applyReplayResult(lastSavedReplay.meta, r.result.won);\n            void correctReplayResults([{ gameId: r.result.gameId, won: r.result.won }], owner);\n          }\n          if (r.replay && _rpRec) {   // ⭐v6.762 伺服器說需要 ⇒ 結算後傳一次整場紀錄；離開頁面也照樣傳完，失敗不提示\n",
    "          if (r.result?.scored && r.result.gameId) {   // ⭐v6.757 回放的勝敗以計分結果為準（已存的、結算視窗正要下載的都改）\n            if (lastSavedReplay?.meta?.gameId === r.result.gameId) applyReplayResult(lastSavedReplay.meta, r.result.won);\n            void correctReplayResults([{ gameId: r.result.gameId, won: r.result.won }]);\n          }\n          if (r.replay && _rpRec) {   // ⭐v6.762 伺服器說需要 ⇒ 結算後傳一次整場紀錄；離開頁面也照樣傳完，失敗不提示\n"
   ],
   [
    "    if (!_fpOk) { cmReportFault(); cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    if (cmKind === 'ranked') {   // ⭐v6.761 失敗可能只是回應遺失、其實已經開局 ⇒ 再試一次，仍失敗也不當場離開（會變成丟下已開打的對局）；真的沒開局，60 秒時自動取消\n      if (await setSeatReady(roomCode, true, readReplayShare(replayOwner)).then(() => true, () => false) || _stale()) return;\n      if (!(await setSeatReady(roomCode, true, readReplayShare(replayOwner)).then(() => true, () => false)) && !_stale()) cmReportFault();\n      return;\n    }\n    await setSeatReady(roomCode, true, readReplayShare(replayOwner)).catch((e: any) => { if (_stale()) return; cmReportFault(); cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n  }\n  // >>> v6698-ranked-room-pending\n",
    "    if (!_fpOk) { cmReportFault(); cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    if (cmKind === 'ranked') {   // ⭐v6.761 失敗可能只是回應遺失、其實已經開局 ⇒ 再試一次，仍失敗也不當場離開（會變成丟下已開打的對局）；真的沒開局，60 秒時自動取消\n      if (await setSeatReady(roomCode, true).then(() => true, () => false) || _stale()) return;\n      if (!(await setSeatReady(roomCode, true).then(() => true, () => false)) && !_stale()) cmReportFault();\n      return;\n    }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmReportFault(); cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n  }\n  // >>> v6698-ranked-room-pending\n"
   ],
   [
    "  async function rkClockTick() {\n    const g = game;\n    if (!rkClockOn || !g || rankedSurrenderId === g.id || rkClockBusy === rkClockGame || !poolReady || isSyncing) return;\n    if (rkClockRetry.game !== rkClockGame) rkClockRetry = { game: rkClockGame, at: 0, rejects: 0, key: '' };\n    if (Date.now() < rkClockRetry.at) return;\n",
    "  async function rkClockTick() {\n    const g = game;\n    if (!rkClockOn || !g || rkClockBusy === rkClockGame || !poolReady || isSyncing) return;\n    if (rkClockRetry.game !== rkClockGame) rkClockRetry = { game: rkClockGame, at: 0, rejects: 0, key: '' };\n    if (Date.now() < rkClockRetry.at) return;\n"
   ],
   [
    "    if (!seat) return;\n    onlineError = '';\n    try { await setSeatReady(roomCode, !seat.ready, readReplayShare(replayOwner)); }\n    catch (e: any) { onlineError = e.message ?? '切換準備狀態失敗'; }\n  }\n",
    "    if (!seat) return;\n    onlineError = '';\n    try { await setSeatReady(roomCode, !seat.ready); }\n    catch (e: any) { onlineError = e.message ?? '切換準備狀態失敗'; }\n  }\n"
   ],
   [
    "    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    const gid = game?.id;\n    const ranked = rkGame;\n    const code = roomCode;\n    const owner = replayOwner;\n    if (gid && rankedSurrenderId === gid) return;\n    if (!(await uiConfirm(rkGame ? '現在離開算輸，會扣積分。確定要投降嗎？' : '中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: rkGame ? '投降並查看結算' : '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n    if (!game || game.id !== gid || roomCode !== code || replayOwner !== owner || rkGame !== ranked) return;\n    if (ranked && game.phase === 'game-over') return;\n    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    // v5.568：錦標賽模式投降 → 伺服器即時判對手勝+晉級，再返回賽事大廳(不走一般 leaveOnlineGame)\n    if (isTournament) { tForfeitAndLeave(); return; }\n    if (rkGame && gid) {\n      await surrenderRanked(gid);\n      return;\n    }\n    if (game?.id) leaveOnlineGame(game.id);\n  }\n  async function surrenderRanked(gid: string) {\n    const code = roomCode;\n    const owner = replayOwner;\n    const seat = myPlayerIndex;\n    if (rankedSurrenderId === gid || !owner || (seat !== 0 && seat !== 1)) return;\n    rankedSurrenderId = gid;\n    try {\n      // 沿用離房的交易，保留訂閱。只有已確認的終盤才能進入既有結算和存檔流程。\n      const final = await leaveRoom(code, gid);\n      if (roomCode !== code || game?.id !== gid || replayOwner !== owner || myPlayerIndex !== seat || !rkGame) return;\n      if (game.phase === 'game-over') return;\n      if (final?.id === gid && final.phase === 'game-over') game = final;\n      else void uiAlert('尚未確認投降結果，請確認連線後再試。');\n    } catch {\n      if (roomCode === code && game?.id === gid && game.phase !== 'game-over' && owner === replayOwner) {\n        void uiAlert('尚未確認投降結果，請確認連線後再試。');\n      }\n    } finally {\n      if (rankedSurrenderId === gid) rankedSurrenderId = '';\n    }\n  }\n  async function tForfeitAndLeave() {\n",
    "    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    const gid = game?.id;\n    if (!(await uiConfirm(rkGame ? '現在離開算輸，會扣積分。確定要投降嗎？' : '中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n    if (!game || game.id !== gid) return;\n    if (!canAct) { if (mode === 'online' && isTournSpectator) tLeaveSpectate(); else leaveOnlineGame(); return; }\n    // v5.568：錦標賽模式投降 → 伺服器即時判對手勝+晉級，再返回賽事大廳(不走一般 leaveOnlineGame)\n    if (isTournament) { tForfeitAndLeave(); return; }\n    if (game?.id) leaveOnlineGame(game.id);\n  }\n  async function tForfeitAndLeave() {\n"
   ],
   [
    "            <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <p class=\"tourn-field\">先後攻：<b>{coinPrefLabel(tCoinPref)}</b></p>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n              <button class=\"btn-primary tourn-join\" onclick={tPropose} disabled={tBusy || !tDeckObj || !tNickname.trim() || !tProposeName.trim()}>{tBusy ? '發起中…' : '📣 確認發起（你會自動報名）'}</button>\n",
    "            <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n              <button class=\"btn-primary tourn-join\" onclick={tPropose} disabled={tBusy || !tDeckObj || !tNickname.trim() || !tProposeName.trim()}>{tBusy ? '發起中…' : '📣 確認發起（你會自動報名）'}</button>\n"
   ],
   [
    "                <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <p class=\"tourn-field\">先後攻：<b>{coinPrefLabel(tCoinPref)}</b></p>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n                  <button class=\"btn-primary tourn-join\" onclick={() => (lateJoin ? tLateJoin(ev._id) : tournEnroll(ev._id))} disabled={tBusy || !tDeckObj || !tNickname.trim()}>{tBusy ? (lateJoin ? '補報名中…' : '報名中…') : (lateJoin ? '✅ 確認補報名並直接報到' : '✅ 確認報名（鎖定名稱與牌組）')}</button>\n",
    "                <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n                  <button class=\"btn-primary tourn-join\" onclick={() => (lateJoin ? tLateJoin(ev._id) : tournEnroll(ev._id))} disabled={tBusy || !tDeckObj || !tNickname.trim()}>{tBusy ? (lateJoin ? '補報名中…' : '報名中…') : (lateJoin ? '✅ 確認補報名並直接報到' : '✅ 確認報名（鎖定名稱與牌組）')}</button>\n"
   ],
   [
    "      <section class=\"replay-lobby be-card\">\n        <h3>🎞️ 最近的對戰復盤 <label class=\"btn-secondary replay-import small\">📂 匯入復盤檔<input type=\"file\" accept=\".ptcgreplay,.json,application/json,application/octet-stream\" onchange={onReplayFileChosen} disabled={hubLocked} hidden /></label></h3>\n        <label class=\"replay-share\">\n          <input type=\"checkbox\" checked={replayShare} disabled={!replayOwner || hubLocked}\n            onchange={(e) => {\n              updateReplayShare(e.currentTarget.checked);\n              e.currentTarget.checked = replayShare;\n            }} />\n          <span>允許對手在復盤查看我的隱藏牌</span>\n        </label>\n        <p class=\"muted replay-hint\">一般對戰與積分賽須雙方都開啟，才能在復盤互看手牌、牌庫順序與獎賞卡。任一方關閉，雙方都只能看自己的隱藏牌。此裝置從下次準備起生效。</p>\n        {#if replayLobbyMsg}<p class=\"replay-msg\">{replayLobbyMsg}</p>{/if}\n        <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.online} onclick={() => toggleReplayFold('online')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.online ? '▾' : '▸'}</span>🌐 線上連線對戰<span class=\"muted replay-hint\">（{replayList.length} 場）</span></button></h4>\n",
    "      <section class=\"replay-lobby be-card\">\n        <h3>🎞️ 最近的對戰復盤 <label class=\"btn-secondary replay-import small\">📂 匯入復盤檔<input type=\"file\" accept=\".ptcgreplay,.json,application/json,application/octet-stream\" onchange={onReplayFileChosen} disabled={hubLocked} hidden /></label></h3>\n        {#if replayLobbyMsg}<p class=\"replay-msg\">{replayLobbyMsg}</p>{/if}\n        <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.online} onclick={() => toggleReplayFold('online')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.online ? '▾' : '▸'}</span>🌐 線上連線對戰<span class=\"muted replay-hint\">（{replayList.length} 場）</span></button></h4>\n"
   ],
   [
    "  </div>\n  <!-- <<< v6576-notice-stack-end -->\n  {#if game && rankedSurrenderId === game.id && game.phase !== 'game-over'}\n    <div class=\"ranked-surrender-wait\" role=\"status\">正在確認投降結果…</div>\n  {/if}\n  {#if showEmptyTurnConfirmation}\n    <EndTurnConfirmation busy={actionSending || isSyncing}\n",
    "  </div>\n  <!-- <<< v6576-notice-stack-end -->\n  {#if showEmptyTurnConfirmation}\n    <EndTurnConfirmation busy={actionSending || isSyncing}\n"
   ],
   [
    "  <header class=\"battle-header\">\n    {#if mode === 'online' && !isSpectator}\n      <button class=\"small-back\" onclick={surrenderLeave} disabled={!!game && rankedSurrenderId === game.id}>🏳 {rkGame ? '投降並查看結算' : '投降離開'}</button>\n    {:else if seatUnknown}\n      <button class=\"small-back\" onclick={reloadCasualSeat}>↻ 重新整理</button>\n",
    "  <header class=\"battle-header\">\n    {#if mode === 'online' && !isSpectator}\n      <button class=\"small-back\" onclick={surrenderLeave}>🏳 投降離開</button>\n    {:else if seatUnknown}\n      <button class=\"small-back\" onclick={reloadCasualSeat}>↻ 重新整理</button>\n"
   ],
   [
    "  .tourn-still-here .tsh-btn:disabled { opacity: 0.6; cursor: default; }\n  .tourn-still-here .tsh-note { margin-top: 8px; font-size: 12px; color: #ffd35a; }\n  .tourn-chat-input { display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid #2a3a2a; }\n  .tourn-chat-input input { flex: 1; padding: 6px 8px; border-radius: 6px; border: 1px solid #4a6a4a; background: #142414; color: #eaf5ea; }\n",
    "  .tourn-still-here .tsh-btn:disabled { opacity: 0.6; cursor: default; }\n  .tourn-still-here .tsh-note { margin-top: 8px; font-size: 12px; color: #ffd35a; }\n  .tourn-coin-hint { display: block; color: #889; font-size: 11px; margin-top: 3px; }\n  .tourn-chat-input { display: flex; gap: 6px; padding: 8px 10px; border-top: 1px solid #2a3a2a; }\n  .tourn-chat-input input { flex: 1; padding: 6px 8px; border-radius: 6px; border: 1px solid #4a6a4a; background: #142414; color: #eaf5ea; }\n"
   ],
   [
    "  /* ⭐v6.560 復盤清單 */\n  .replay-lobby{ margin:0 0 1.5rem; padding:1rem; border:1px solid #2a4a2a; border-radius:10px; background:rgba(10,22,10,.6); }\n  .replay-lobby h3{ margin:0 0 .4rem; display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; }\n  .ranked-surrender-wait{ position:fixed; inset:0; z-index:999; display:grid; place-items:center;\n    background:#07150fcc; color:white; font-size:1.1rem; font-weight:600; }\n  .replay-share{ display:flex; align-items:center; gap:.55rem; min-height:44px; cursor:pointer; }\n  .replay-share input{ flex:none; width:1.15rem; height:1.15rem; accent-color:#216445; }\n  .replay-share + .replay-hint{ margin:0; line-height:1.55; }\n  .replay-import{ display:inline-block; cursor:pointer; margin-left:auto; font-weight:normal; font-size:.85rem; }\n  .replay-hint{ font-size:.8rem; font-weight:normal; }   /* ⚠ 本元件的 .small 是按鈕樣式（有框），說明文字不可以用 */\n",
    "  /* ⭐v6.560 復盤清單 */\n  .replay-lobby{ margin:0 0 1.5rem; padding:1rem; border:1px solid #2a4a2a; border-radius:10px; background:rgba(10,22,10,.6); }\n  .replay-lobby h3{ margin:0 0 .4rem; display:flex; align-items:center; gap:.6rem; }\n  .replay-import{ display:inline-block; cursor:pointer; margin-left:auto; font-weight:normal; font-size:.85rem; }\n  .replay-hint{ font-size:.8rem; font-weight:normal; }   /* ⚠ 本元件的 .small 是按鈕樣式（有框），說明文字不可以用 */\n"
   ],
   [
    "    :global(html[data-theme='light']:not([data-battle-view])) .tourn-vergate .tvg-ghost { color: #2f4458; border: 1px solid #93a4ba; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-still-here .tsh-note { color: #775700; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-chat-input { border-top: 1px solid #b5cab5; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-chat-input input { border: 1px solid #94b694; background: #f5f8f5; color: #0a150a; }\n",
    "    :global(html[data-theme='light']:not([data-battle-view])) .tourn-vergate .tvg-ghost { color: #2f4458; border: 1px solid #93a4ba; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-still-here .tsh-note { color: #775700; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-coin-hint { color: #5b5b6b; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-chat-input { border-top: 1px solid #b5cab5; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-chat-input input { border: 1px solid #94b694; background: #f5f8f5; color: #0a150a; }\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "const owner = uid;",
  "pairs": [
   [
    "  }\n  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */\n  async function readReplays(seq: number) {\n    const owner = uid;\n    if (!owner || !hist?.length) return;\n    await correctReplayResults(hist.filter((h) => h.state === 'scored'), owner);\n    const list = await listReplays(owner).catch(() => []);\n    if (seq === loadSeq && owner === uid) replays = rankedReplayMap(list);\n  }\n\n  /** ⭐v6.747 只重讀狀態（開放時間到了、或剛才讀失敗）。⚠ 不可用 load()：它會把整頁換成「讀取中」⇒ 配對卡片重建、進行中的配對被取消。 */\n",
    "  }\n  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */\n  async function readReplays(seq: number) { if (!hist?.length) return; await correctReplayResults(hist.filter((h) => h.state === 'scored')); /* ⭐v6.757 回放標的勝敗跟積分賽紀錄一致 */ const l = await listReplays().catch(() => []); if (seq === loadSeq) replays = rankedReplayMap(l); }\n\n  /** ⭐v6.747 只重讀狀態（開放時間到了、或剛才讀失敗）。⚠ 不可用 load()：它會把整頁換成「讀取中」⇒ 配對卡片重建、進行中的配對被取消。 */\n"
   ],
   [
    "      if (id === lastUid) return;\n      lastUid = id;\n      uid = id; loggedIn = logged; replays = new Map();\n      void load(logged);\n    });\n",
    "      if (id === lastUid) return;\n      lastUid = id;\n      uid = id; loggedIn = logged;\n      void load(logged);\n    });\n"
   ]
  ]
 },
 "src/lib/game/types.ts": {
  "marker": "replayShared?: boolean",
  "pairs": [
   [
    "\nexport interface GameState {\n  /** 線上開局交易固定的雙方復盤公開選擇，只供本機復盤使用。 */\n  replayShared?: boolean;\n  /** 本局唯一 ID */\n  id: string;\n",
    "\nexport interface GameState {\n  /** 本局唯一 ID */\n  id: string;\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "雙方都同意才公開",
  "pairs": [
   [
    "    (async function () {\n      if (!_need('settings')) return null;\n      try { const snap = await _policy(); const value = snap.exists() ? snap.data().replayRevealOpp : undefined; return value === undefined || value === true ? 'on' : 'off'; }\n      catch (e) { return null; }\n    })(),\n",
    "    (async function () {\n      if (!_need('settings')) return null;\n      try { const snap = await _policy(); return (snap.exists() && snap.data().replayRevealOpp === true) ? 'on' : 'off'; }\n      catch (e) { return null; }\n    })(),\n"
   ],
   [
    "    (async function () {\n      if (!_need('settings')) return null;\n      try { const d = (await _policy()).data() || {}; return d.replayRevealOppRanked === undefined ? (d.replayRevealOpp === undefined || d.replayRevealOpp === true) : d.replayRevealOppRanked === true; }\n      catch (e) { return null; }\n    })(),\n",
    "    (async function () {\n      if (!_need('settings')) return null;\n      try { const d = (await _policy()).data() || {}; return typeof d.replayRevealOppRanked === 'boolean' ? d.replayRevealOppRanked : d.replayRevealOpp === true; }\n      catch (e) { return null; }\n    })(),\n"
   ],
   [
    "  html += '<div id=\"mon-replay-reveal\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">一般對戰回放看得到對手的牌　'\n    + (replayReveal === 'on' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#8a6d00;\">雙方都同意才公開</span>'\n      : replayReveal === 'off' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#2e7d32;\">看不到（只留自己當時看得到的）</span>'\n      : '<span id=\"mon-replay-reveal-state\" style=\"color:#c62828;\">讀不到</span>')\n    + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">一般對戰復盤雙方都同意才公開。關閉時一律遮蔽對手手牌、未翻開的獎賞卡與牌庫順序。'\n    + '本機雙人／vs AI 一律攤開；積分賽、社群賽、網站賽在下面各自設定。<br>⚠ 開局時套用：改開關只影響之後開始的對局；玩家端有 10 分鐘快取。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"monSetReplayReveal(false, this)\">全部遮蔽</button> '\n    + '<button style=\"' + btnW + '\" onclick=\"monSetReplayReveal(true, this)\">依玩家設定（預設）</button>'\n    + '</div>';\n  // ⭐v6.767（站長 2026-12-26）回放要不要攤開雙方的牌：積分賽、網站賽、社群賽各一個開關\n  const replayRow = (id, title, st, help, fn) => '<div id=\"' + id + '\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">' + title + '　'\n    + (st === null ? '<span style=\"color:#c62828;\">讀不到</span>' : st ? '<span style=\"color:#8a6d00;\">' + (id === 'mon-replay-ranked' ? '雙方都同意才公開' : '看得到（全部攤開）') + '</span>' : '<span style=\"color:#2e7d32;\">看不到</span>') + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">' + help + '</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"' + fn + '(false, this)\">看不到</button> <button style=\"' + btnW + '\" onclick=\"' + fn + '(true, this)\">看得到</button></div>';\n  html += replayRow('mon-replay-ranked', '積分賽回放看得到對手的牌', replayRanked, '開啟時仍須雙方都允許。玩家端有 10 分鐘快取。沒設定過就跟上面「一般對戰」一樣。', 'monSetReplayRanked');\n  const _rpHelp = '看不到：手牌、牌庫、蓋著的獎賞卡伺服器都不送出；參賽者本人仍看得到自己那一側，管理員看得到全部。改了立刻生效，以前的場次也一起。';\n  html += replayRow('mon-replay-comm', '社群賽回放看得到雙方的牌', rpo && rpo.replayOpenApi === 1 ? rpo.comm : null, _rpHelp, 'monSetReplayComm');\n",
    "  html += '<div id=\"mon-replay-reveal\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">一般對戰回放看得到對手的牌　'\n    + (replayReveal === 'on' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#8a6d00;\">看得到（全部攤開）</span>'\n      : replayReveal === 'off' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#2e7d32;\">看不到（只留自己當時看得到的）</span>'\n      : '<span id=\"mon-replay-reveal-state\" style=\"color:#c62828;\">讀不到</span>')\n    + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">只影響一般線上對戰結束後自動存下的復盤：關閉時，對手手牌、雙方蓋著的獎賞卡與牌庫在復盤檔裡就是卡背（不會寫進檔案）。'\n    + '本機雙人／vs AI 一律攤開；積分賽、社群賽、網站賽在下面各自設定。<br>⚠ 在存檔當下套用：改開關只影響之後打完的對局；玩家端有 10 分鐘快取。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"monSetReplayReveal(false, this)\">看不到（預設）</button> '\n    + '<button style=\"' + btnW + '\" onclick=\"monSetReplayReveal(true, this)\">看得到</button>'\n    + '</div>';\n  // ⭐v6.767（站長 2026-12-26）回放要不要攤開雙方的牌：積分賽、網站賽、社群賽各一個開關\n  const replayRow = (id, title, st, help, fn) => '<div id=\"' + id + '\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">' + title + '　'\n    + (st === null ? '<span style=\"color:#c62828;\">讀不到</span>' : st ? '<span style=\"color:#8a6d00;\">看得到（全部攤開）</span>' : '<span style=\"color:#2e7d32;\">看不到</span>') + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">' + help + '</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"' + fn + '(false, this)\">看不到</button> <button style=\"' + btnW + '\" onclick=\"' + fn + '(true, this)\">看得到</button></div>';\n  html += replayRow('mon-replay-ranked', '積分賽回放看得到對手的牌', replayRanked, '只影響之後打完的對局（存檔當下決定）；玩家端有 10 分鐘快取。沒設定過就跟上面「一般對戰」一樣。', 'monSetReplayRanked');\n  const _rpHelp = '看不到：手牌、牌庫、蓋著的獎賞卡伺服器都不送出；參賽者本人仍看得到自己那一側，管理員看得到全部。改了立刻生效，以前的場次也一起。';\n  html += replayRow('mon-replay-comm', '社群賽回放看得到雙方的牌', rpo && rpo.replayOpenApi === 1 ? rpo.comm : null, _rpHelp, 'monSetReplayComm');\n"
   ],
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.782';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.781';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "6.782",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.782';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.781';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.782",
  "pairs": [
   [
    "6.782\n",
    "6.781\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "v6.782",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.782</span> <b>積分賽投降可看結算，復盤互看由雙方決定</b><br>線上復盤依帳號分開，錦標賽沿用上方先後攻選擇。</summary>\n        <div class=\"log-body\"><p>積分賽投降後可查看結算並保留復盤。一般對戰投降仍直接離開。雙方都開啟公開設定，才能互看手牌、牌庫順序與獎賞卡。設定在「最近的對戰復盤」下方。新復盤依帳號分開保存，舊版未標記帳號的紀錄不會列入。錦標賽報名沿用上方先後攻選項。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.781</span> <b>卡牌資料庫統一使用本站卡包封面</b><br>卡包列表與卡片出處顯示一致。</summary>\n        <div class=\"log-body\"><p>卡包和牌組組合改用包裝圖，特典卡與訓練家營地使用系列封面。卡包封面獨立於卡圖來源設定。</p></div>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.781</span> <b>卡牌資料庫統一使用本站卡包封面</b><br>卡包列表與卡片出處顯示一致。</summary>\n        <div class=\"log-body\"><p>卡包和牌組組合改用包裝圖，特典卡與訓練家營地使用系列封面。卡包封面獨立於卡圖來源設定。</p></div>\n"
   ],
   [
    "        <div class=\"log-body\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n      </details>\n      <details data-ver=\"v6.770\">\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n      </details>\n      <details data-ver=\"v6.769\">\n",
    "        <div class=\"log-body\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n        <div class=\"log-body\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n      </details>\n      <details data-ver=\"v6.769\">\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
    "        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n      </details>\n      <details data-ver=\"v6.743\">\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n",
  "pairs": [
   [
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.743</span> <b>積分賽頁面：我的積分、排行榜與階級外框</b><br>選單新增「積分賽」，可查看本季積分、最近 20 場與排行榜；達到階級後可在名片設定戴上階級外框。</summary>\n        <div class=\"log-body\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n",
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n        <div class=\"log-body\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.770\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.770\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.769\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
    "<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
   ]
  ]
 }
};

export function revertV6782IfPresent(path, source) {
  const edit = V6782_EDITS[path];
  let text = revertV6783IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6782 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
