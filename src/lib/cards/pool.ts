// Card pool loader — used by the deck editor to look up cards by id,
// search by name, and enumerate cards per set.
//
// We fetch each set's JSON lazily the first time it's needed and keep the
// results in module-level memory. The deck editor often needs the *whole*
// Standard pool (to validate / resolve card ids), so `loadAllSets()` fans
// out the per-set loads in parallel.

import { base } from '$app/paths';
import type { Card, SetSummary } from './types';
// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache（每次版本 bump 觸發 cache miss）
import { fetchCardData } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據；⭐v6.682 下載時驗證內容雜湊（唯一出口）
// v6.193：已下架的重複卡 id 要先對照回保留版，否則對照表查不到 → 卡包永遠載不進來。
//   ⚠ cardIdMigration 是零 runtime 相依的葉子模組（只 import type），不會造成循環。
import { migrateCardId } from '$lib/decks/cardIdMigration';

const setCache = new Map<string, Card[]>();
let indexCache: SetSummary[] | null = null;
let indexInflight: Promise<SetSummary[]> | null = null;
const inflight = new Map<string, Promise<Card[]>>();

// >>> v6677-card-data-fetch
// ⭐v6.677 卡包資料下載的唯一出口：失敗退避＋不快取 service worker 的舊資料（站長 2026-11-30：新卡空白、對戰卡死）。
//   ① 失敗退避：某個檔下載失敗後 5 秒內不再抓、再失敗 15 秒、之後每 60 秒最多一次。
//      對戰頁每次盤面更新都可能要求補載；沒有退避的話，原點回 5xx 時會一直重打已經很忙的伺服器（站長鐵律：不可加重伺服器負擔）。
//      瀏覽器回到線上（online 事件）時清掉退避，馬上可以重抓。
//   ② service worker 在網路失敗時會退回同路徑的舊資料，並加標頭 X-PTCG-Stale: 1（src/service-worker.ts）。
//      舊資料照用（總比空白好），但**不寫進記憶體快取**、並記一次退避 ⇒ 之後還會重抓到新的。
export const CARD_DATA_BACKOFF_MS = [5000, 15000, 60000] as const;
/** 單次下載上限（毫秒）。 */
export const CARD_DATA_FETCH_TIMEOUT_MS = 20000;
// ⭐v6.680 why（診斷碼用）：N＝網路錯誤、T＝逾時中止、H＋狀態碼、J＝內容不是預期的 JSON、S＝service worker 退回舊資料、⭐v6.682 V＝內容與雜湊不符（重抓也一樣）
const _fail = new Map<string, { until: number; n: number; why: string }>();
const _stale = new Map<string, unknown>();
function _noteFail(key: string, why = '?'): void {
  const n = (_fail.get(key)?.n ?? 0) + 1;
  _fail.set(key, { until: Date.now() + CARD_DATA_BACKOFF_MS[Math.min(n, CARD_DATA_BACKOFF_MS.length) - 1], n, why });
}
if (typeof window !== 'undefined') {
  try { window.addEventListener('online', () => { _fail.clear(); }); } catch { /* 非瀏覽器環境 */ }
}
/** 下載一個卡包資料檔。回傳 { data, fresh }：fresh=false ＝ 是 service worker 退回的舊資料，呼叫端不可以快取。 */
async function _fetchCardJson<T>(key: string, rel: string, fetchFn: typeof fetch, shape: 'array' | 'object' = 'array'): Promise<{ data: T; fresh: boolean }> {
  const f = _fail.get(key);
  if (f && Date.now() < f.until) {
    if (_stale.has(key)) return { data: _stale.get(key) as T, fresh: false };
    throw new Error(`${rel}：剛下載失敗，稍後再試`);
  }
  let res: Response;
  // 下載上限 CARD_DATA_FETCH_TIMEOUT_MS：連線掛住時不讓在途記錄（與建局前的補載）一直卡著；逾時當成一次失敗、進退避
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), CARD_DATA_FETCH_TIMEOUT_MS) : null;
  try {
    try { res = await fetchCardData(base, rel, fetchFn, ctl ? { signal: ctl.signal } : undefined); } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'N'); throw e; }
    if (!res.ok) { _noteFail(key, 'H' + res.status); throw new Error(`Failed to load ${rel}: HTTP ${res.status}`); }
    let data: T;
    try { data = (await res.json()) as T; } catch (e) { _noteFail(key, ctl?.signal.aborted ? 'T' : 'J'); throw e; }
    // ⭐v6.680（審查 P2-4）內容形狀不對（例如 200 但回的是 HTML 錯誤頁轉成的物件）⇒ 當成失敗、進退避，不可以當成功快取
    const okShape = shape === 'array' ? Array.isArray(data) : (!!data && typeof data === 'object' && !Array.isArray(data));
    if (!okShape) { _noteFail(key, 'J'); throw new Error(`${rel}：內容格式不對`); }
    return _finishCardJson(key, res, data);
  } finally { if (timer) clearTimeout(timer); }
}
function _finishCardJson<T>(key: string, res: Response, data: T): { data: T; fresh: boolean } {
  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';
  // ⭐v6.682 V＝內容與雜湊不符；⭐v6.683 重抓時原點回錯誤碼 ⇒ VH＋狀態碼
  if (stale) { const vf = res.headers?.get?.('X-PTCG-Verify') ?? ''; _noteFail(key, vf === 'bad' ? 'V' : /^VH\d+$/.test(vf) ? vf : 'S'); _stale.set(key, data); return { data, fresh: false }; }
  _fail.delete(key); _stale.delete(key);
  return { data, fresh: true };
}
// <<< v6677-card-data-fetch

export async function loadIndex(
  fetchFn: typeof fetch = fetch
): Promise<SetSummary[]> {
  if (indexCache) return indexCache;
  // ⭐v6.467：同時呼叫只抓一次（比照 loadSet）—— 牌組頁冷進站會兩處同時呼叫，原本各抓一份 index.json。
  //   失敗時清掉在途記錄，下一次呼叫照舊重試（與原本行為相同）。
  if (indexInflight) return indexInflight;
  indexInflight = (async () => {
    const { data, fresh } = await _fetchCardJson<SetSummary[]>('cards/index.json', 'cards/index.json', fetchFn);   // ⭐v6.677
    if (fresh) indexCache = data;   // 舊資料不快取 ⇒ 下次照樣重抓
    return data;
  })();
  try { return await indexInflight; } finally { indexInflight = null; }
}

export async function loadSet(
  setCode: string,
  fetchFn: typeof fetch = fetch
): Promise<Card[]> {
  const cached = setCache.get(setCode);
  if (cached) return cached;
  const pending = inflight.get(setCode);
  if (pending) return pending;

  const p = (async () => {
    const { data: raw, fresh } = await _fetchCardJson<Card[]>('set:' + setCode, `cards/${setCode}.json`, fetchFn);   // ⭐v6.677
    // v2.22：統一訓練家寶可夢命名 — 部分 set（SV9a/MC/SVOM/SVOD）原始卡名帶有
    // <>冠名括號（例：<竹蘭的>烈咬陸鯊ex、<瑪俐的>搗蛋小妖），M2a 復刻版則不帶。
    // 為了統一 effects.ts 裡的效果登錄 key（regA / regPre / regPost 都用純名），
    // 在載入時 strip 掉 `<` 與 `>`。UI 顯示也隨之一致（皆為「竹蘭的XXX」/「瑪俐的XXX」）。
    // v2.71：migrate-trainer-branded.mjs 已把 JSON 層級的 `<>` 全部 strip，parse-card.js
    // 也改在存檔前 strip，所以這個 runtime strip 變成 defensive no-op — 留著以防
    // 有人手動塞回帶 `<>` 的 JSON 或重爬未 migrate 的老 set。
    // v2.172：同時 strip U+200C (ZWNJ, zero-width non-joiner) — SV-P-I 的「寶可夢中心的姐姐」
    // 卡名前帶 ZWNJ 字元，導致 effects.ts 的 reg('寶可夢中心的姐姐') 無法 match。
    // 統一 normalize：移除 <>＜＞ 與 ZWNJ。
    const cards = raw.map(c => {
      if (!c.name) return c;
      const cleaned = c.name.replace(/[<>＜＞‌]/g, '');
      return cleaned !== c.name ? { ...c, name: cleaned } : c;
    });
    if (fresh) setCache.set(setCode, cards);   // ⭐v6.677 service worker 退回的舊資料照用、不快取
    return cards;
  })();
  inflight.set(setCode, p);
  // ⭐v6.677 失敗也要清掉在途記錄：原本只在成功時清 ⇒ 下載一次失敗（手機網路閃斷），
  //   之後每一次 loadSet 都拿到同一個失敗結果、整頁再也不會重抓 ⇒ 那個卡包（多半是剛上架、還沒快取的新卡包）
  //   的卡一直顯示不出來，引擎找不到卡就整局卡死（站長 2026-11-30 玩家回報）。
  p.then(() => { inflight.delete(setCode); }, () => { inflight.delete(setCode); });
  return p;
}

/** Load every set listed in index.json in parallel. */
export async function loadAllSets(
  fetchFn: typeof fetch = fetch
): Promise<Card[]> {
  const index = await loadIndex(fetchFn);
  const batches = await Promise.all(
    index.map((s) => loadSet(s.code, fetchFn))
  );
  return batches.flat();
}

/**
 * ⭐v6.677 對戰補載用：載得到幾包就回幾包（失敗的卡包略過、交給退避之後再試）。
 *   牌組編輯器等要「全部都要有」的地方照舊用 loadAllSets（任一失敗就丟錯）。
 */
export async function loadAllSetsSettled(fetchFn: typeof fetch = fetch): Promise<Card[]> {
  const index = await loadIndex(fetchFn);
  const settled = await Promise.allSettled(index.map((s) => loadSet(s.code, fetchFn)));
  return settled.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
}

/**
 * ⭐v6.677 卡包下載失敗還要退避多久（毫秒；沒有在退避 ⇒ 0）。線上建局的自我重試用它排下一次，不在退避期間把重試次數一口氣用完。
 *   setCodes：只看這幾個卡包（＋對照表與卡包清單）；不給 ⇒ 看全部。
 */
export function cardDataRetryAfterMs(setCodes?: readonly string[] | null): number {
  const now = Date.now();
  const keys = setCodes ? new Set(['card-set-map.json', 'cards/index.json', ...setCodes.map((c) => 'set:' + c)]) : null;
  let m = 0;
  for (const [k, f] of _fail) if (!keys || keys.has(k)) m = Math.max(m, f.until - now);
  return Math.max(0, m);
}

/**
 * ⭐v6.680 診斷碼（站長 2026-12-01：玩家回報對手的卡 HP 0/0、不能攻擊，版本 ≥ 6.677 仍發生、伺服器資料實查無缺卡）。
 *   對每個找不到的卡號，回報它在「這個網頁」的載入狀態，讓玩家截圖就能看出卡在哪一步。只讀記憶體，不發請求。
 *   例：「20184(M7:已載入)」「20184(M7:失敗2次/12s後重試)」「20184(對照表沒有)」「20184(對照表:未載入)」
 */
export function cardDataDiag(cardIds: readonly string[], poolHas?: (id: string) => boolean): string[] {
  const now = Date.now();
  const st = (key: string, loaded: boolean, inflightNow: boolean): string => {
    const f = _fail.get(key);
    if (f) { const left = Math.ceil((f.until - now) / 1000); return `失敗${f.n}次${f.why}` + (left > 0 ? `/${left}s後重試` : '/可重試') + (_stale.has(key) ? '/用舊資料' : ''); }
    if (loaded) return '已載入';
    if (inflightNow) return '下載中';
    return '未載入';
  };
  return cardIds.map((raw) => {
    const id = String(raw);
    const mid = migrateCardId(id);
    const tag = id + (mid !== id ? '→' + mid : '');
    const staleMap = !cardSetMapCache && _stale.has('card-set-map.json');
    const map = cardSetMapCache ?? (_stale.get('card-set-map.json') as Record<string, string> | undefined) ?? null;
    if (!map) return `${tag}(對照表:${st('card-set-map.json', false, !!cardSetMapInflight)})`;
    const code = map[mid];
    if (!code) return `${tag}(對照表${staleMap ? '(舊)' : ''}沒有/idx:${st('cards/index.json', !!indexCache, !!indexInflight)})`;
    const set = setCache.get(code);
    const s = st('set:' + code, !!set, inflight.has(code));
    const inSet = set ? set.some((c) => c && String(c.id) === mid) : null;
    const extra = inSet === false ? `/卡包裡沒有(n${set!.length})` : inSet && poolHas && !poolHas(id) ? (poolHas(mid) ? '/池有新號' : '/未併入') : '';
    return `${tag}(${code}:${s}${extra})`;
  });
}

/** Build a Map<cardId, Card> for quick lookup during validation. */
export function buildCardIndex(cards: Card[]): Map<string, Card> {
  const m = new Map<string, Card>();
  for (const c of cards) m.set(c.id, c);
  return m;
}

// v5.894：對戰「按牌組只載必要卡包」——避免對戰載入全部 40 個卡包(4.6MB)。
//   card-set-map.json = { cardId: setCode }（由 build-sets-index.js 產生，只含 live 卡包）。
let cardSetMapCache: Record<string, string> | null = null;
let cardSetMapInflight: Promise<Record<string, string>> | null = null;

export async function loadCardSetMap(
  fetchFn: typeof fetch = fetch
): Promise<Record<string, string>> {
  if (cardSetMapCache) return cardSetMapCache;
  if (cardSetMapInflight) return cardSetMapInflight;
  cardSetMapInflight = (async () => {
    const { data, fresh } = await _fetchCardJson<Record<string, string>>('card-set-map.json', 'card-set-map.json', fetchFn, 'object');   // ⭐v6.677（v6.680 檢查形狀）
    if (fresh) cardSetMapCache = data;
    return data;
  })();
  // ⭐v6.677 失敗也清掉在途記錄（同 loadSet：原本失敗一次就永遠不重抓）
  const p = cardSetMapInflight;
  p.then(() => { if (cardSetMapInflight === p) cardSetMapInflight = null; }, () => { if (cardSetMapInflight === p) cardSetMapInflight = null; });
  return p;
}

/**
 * v5.894：只載入「傳入 cardId 集合所屬的卡包」的卡（去重後 fan-out loadSet，沿用其快取）。
 *   用於對戰：傳入雙方牌組所有 cardId → 只抓那幾個卡包，而非全部 40 包。
 *   回傳 { cards, missingIds }：missingIds = 對照表查不到 set 的 cardId（呼叫端據此決定是否 fallback 全載）。
 */
/** v5.894：判斷一副牌組的所有卡（cardId）是否都已在 pool 內。
 *   對戰按牌組載入時，用來（a）驗牌 derived 對「部分 pool」容錯（缺卡→走輕量檢查、不誤判無效）、
 *   （b）建局前 gate（缺卡→先載入該牌組卡包）。*/
export function deckEntriesAllInPool(
  entries: { cardId: string }[] | null | undefined,
  pool: Map<string, unknown>
): boolean {
  if (!entries || entries.length === 0) return false;
  // v6.193：舊牌組可能還帶著已下架的重複卡 id（例：港版 18965）。這個 gate 是線上房
  //   建局的前置條件（game/+page.svelte checkAndStartOnlineGame），不 migrate 的話那張卡
  //   **永遠**補不進 pool ⇒ 重試 6 次後直接「建局卡住」，房間開不了局。
  for (const e of entries) if (!pool.has(migrateCardId(String(e.cardId)))) return false;
  return true;
}

/** ⭐v6.681 loadDeckSets 的 failedSets 裡代表「對照表是舊資料」的標記（不是卡包代號；cardDataRetryAfterMs 本來就會看對照表的退避）。 */
export const STALE_CARD_SET_MAP = '(對照表舊資料)';
export async function loadDeckSets(
  cardIds: string[],
  fetchFn: typeof fetch = fetch
): Promise<{ cards: Card[]; missingIds: string[]; failedSets: string[]; failedIds: string[] }> {
  const map = await loadCardSetMap(fetchFn);
  const neededSets = new Set<string>();
  const missingIds: string[] = [];
  const setOf = new Map<string, string>();
  for (const id of cardIds) {
    const code = map[migrateCardId(String(id))];   // v6.193：已下架重複卡 → 保留版所在卡包
    if (code) { neededSets.add(code); setOf.set(migrateCardId(String(id)), code); }
    else missingIds.push(String(id));
  }
  // ⭐v6.677 個別卡包失敗不連累其他卡包（原本 Promise.all：一包失敗，整副牌其他卡包也一起併不進來 ⇒ 整副空白）
  const codes = [...neededSets];
  const settled = await Promise.allSettled(codes.map((code) => loadSet(code, fetchFn)));
  const cards: Card[] = [];
  const failedSets: string[] = [];
  const staleSets = new Set<string>();
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') { cards.push(...r.value); if (setCache.get(codes[i]) !== r.value) staleSets.add(codes[i]); }   // 拿到的不是快取那一份＝service worker 退回的舊資料（v6.681 審查：比實例，不比「有沒有快取」——並發的 loadSet 可能已把新的寫進快取，手上這份仍是舊的）
    else failedSets.push(codes[i]);
  });
  // failedIds（migrate 後的 id）：屬於下載失敗卡包的卡 ⇒ 呼叫端知道「缺這些不是對照表的問題，全載也救不回來」
  const fs = new Set(failedSets);
  const failedIds = [...setOf].filter(([, code]) => fs.has(code)).map(([id]) => id);
  // ⭐v6.681（sol 6.2 審查 P2）舊卡包裡缺所需的卡 ⇒ 跟下載失敗一樣算（它在下載層已記退避）。
  //   原本當成成功 ⇒ failedIds 空 ⇒ 呼叫端以為是對照表問題而全載其他卡包，自動重試也不會排。
  const have = new Set(cards.map((c) => String(c.id)));
  for (const [id, code] of setOf) {
    if (staleSets.has(code) && !have.has(id)) { failedIds.push(id); if (!fs.has(code)) { fs.add(code); failedSets.push(code); } }
  }
  // 對照表本身是舊資料（沒進快取）⇒ 對照表裡找不到的卡也可能只是舊表沒有：同樣算退避中，不全載
  let missing = missingIds;
  if (cardSetMapCache !== map && missingIds.length > 0) {   // 同上：比實例
    failedIds.push(...missingIds.map((id) => migrateCardId(id)));
    failedSets.push(STALE_CARD_SET_MAP);
    missing = [];
  }
  return { cards, missingIds: missing, failedSets, failedIds };
}
