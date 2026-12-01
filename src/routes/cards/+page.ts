import { base } from '$app/paths';
import type { Card, SetSummary } from '$lib/cards/types';
// v4.956：fetch URL 帶版本參數，繞過 Cloudflare 邊緣 cache
import { fetchCardData } from '$lib/cards/data-url';   // ⭐v6.509 卡包資料用內容雜湊當快取依據；⭐v6.682 下載時驗證內容雜湊（唯一出口）
// v6.194：已對玩家下架的卡不得出現在卡牌資料庫（唯一述詞，見 $lib/cards/visibility）。
import { filterPlayerSelectable, applyHiddenCountsToSets } from '$lib/cards/visibility';
// ⭐⭐ v6.340：「標準環境」不再寫死 H/I/J，改由後台政策決定（見 $lib/cards/regulation）。
import { getCardPolicy, isCardMarkStandardLegal } from '$lib/cards/regulation';
import { loadCardPolicyOnce } from '$lib/cards/policy-loader';

/**
 * Loads either:
 *  - the set index (list of all sets) when no `?set=` query is present
 *  - a single set's cards when `?set=SV10` is present
 *  - **ALL** combined cards across every standard-legal set when `?set=ALL` is present
 *    (virtual set — v2.29)
 *
 * Card JSONs live under static/cards/*.json, fetched at runtime.
 */
export async function load({ fetch, url }: { fetch: typeof globalThis.fetch; url: URL }) {
  const setCode = url.searchParams.get('set');

  if (!setCode) {
    const res = await fetchCardData(base, 'cards/index.json', fetch);
    if (!res.ok) throw new Error(`Failed to load sets index: HTTP ${res.status}`);
    // v6.194：卡包磚的張數要扣掉下架卡，否則「92 張」點進去只有 90 張。
    const sets: SetSummary[] = applyHiddenCountsToSets(await res.json());
    return { mode: 'index' as const, sets };
  }

  // ── Virtual "ALL" set — combine every set's cards for one big browser ──
  // This is heavy (~4k+ cards), but card images are always lazy-loaded and
  // the filter/search is O(n) which is still fine at that size.
  if (setCode === 'ALL') {
    // ⭐v6.467：卡牌政策（Firestore，快取過期時要先動態載入 firebase、初始化登入、再 getDoc）
    //   改成與 index.json **同時**開始，不再排在 index 之後才起跑；判斷邏輯與結果完全不變。
    //   （先掛一個空 catch：index 先失敗時不要冒出未處理的 rejection；下面照舊 await 原本那個 promise。）
    const policyP = loadCardPolicyOnce();
    policyP.catch(() => {});
    const indexRes = await fetchCardData(base, 'cards/index.json', fetch);
    if (!indexRes.ok) throw new Error(`Failed to load sets index: HTTP ${indexRes.status}`);
    const sets: SetSummary[] = applyHiddenCountsToSets(await indexRes.json());

    // Fetch every set's cards in parallel. Individual set failures are
    // tolerated — one broken file shouldn't bomb the whole ALL view.
    // v4.77/v4.9：ALL = 標準環境合併；M5（深淵之瞳）已於 v4.9 改 regulationMark 為 J，自然納入此 filter
    // ⭐⭐⭐ v6.340：容許的標改由後台政策決定（原本三個字串寫死 H/I/J）——
    //   站長「明年只要把 H 的容許關掉就好」的承諾，這一頁也要跟著兌現，
    //   否則賽季換了之後「全部」虛擬卡包還是舊的 H/I/J，K 標卡包一張都進不來。
    //   ⚠ loader 自己擋 SSR（伺服器端／預先渲染時直接回程式內建值），所以這裡 await 是安全的，
    //     而且整個分頁只會真的讀一次（10 分鐘 TTL ＋ 負快取）。
    await policyP;
    const standardSets = sets.filter((s) => isCardMarkStandardLegal(s.regulationMark));
    const results = await Promise.all(
      standardSets.map(async (s) => {
        try {
          const r = await fetchCardData(base, `cards/${s.code}.json`, fetch);
          if (!r.ok) return [] as Card[];
          return (await r.json()) as Card[];
        } catch {
          return [] as Card[];
        }
      })
    );
    // v6.194：下架卡不列入（資料仍在、對戰／回放照常，只是玩家瀏覽不到）。
    const cards: Card[] = filterPlayerSelectable(results.flat());

    return {
      mode: 'set' as const,
      setCode: 'ALL',
      setName: `全部 ${getCardPolicy().allowedMarks.join(' / ')} 卡牌`,
      cards,
      sets,  // v2.184：給 modal foot 顯示「出自於卡包【XXX】」用
    };
  }

  // Validate setCode looks legitimate (avoid letting arbitrary strings hit static).
  // Allow dash — M-P (promo 特典卡) uses it.
  if (!/^[A-Za-z0-9-]+$/.test(setCode)) {
    throw new Error(`Invalid set code: ${setCode}`);
  }

  // Fetch the cards AND the index in parallel — we need the Chinese set name
  // (e.g. "超級交響樂" for M1S) for the header display.
  const [cardsRes, indexRes] = await Promise.all([
    fetchCardData(base, `cards/${setCode}.json`, fetch),
    fetchCardData(base, 'cards/index.json', fetch)
  ]);
  if (!cardsRes.ok) throw new Error(`Set ${setCode} not found (HTTP ${cardsRes.status})`);
  // v6.194：單一卡包檢視同樣濾掉下架卡（與 ALL 檢視共用同一份述詞）。
  const cards: Card[] = filterPlayerSelectable((await cardsRes.json()) as Card[]);

  let setName: string | undefined;
  let sets: SetSummary[] = [];
  if (indexRes.ok) {
    sets = applyHiddenCountsToSets(await indexRes.json());
    setName = sets.find((s) => s.code === setCode)?.name;
  }
  // v2.184：sets 也回傳，給 modal foot 顯示「出自於卡包【XXX】」用
  return { mode: 'set' as const, setCode, setName, cards, sets };
}
