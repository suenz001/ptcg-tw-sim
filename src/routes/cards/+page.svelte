<script lang="ts">
  // >>> v6656-trait-filter-imports
  import TraitFilters from '$lib/cards/TraitFilters.svelte';
  import { matchesCardTraits, readTraitFilterSearch, writeTraitFilterSearch, type RarityFilter, type AbilityFilter } from '$lib/cards/trait-filter';
  // <<< v6656-trait-filter-imports
  // >>> v6636-cost-filter-imports
  import CostFilters from '$lib/cards/CostFilters.svelte';
  import { matchesPrintedCosts, printedCostOptions, readCostFilterSearch, writeCostFilterSearch } from '$lib/cards/cost-filter';
  // <<< v6636-cost-filter-imports
  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一
  import { compileCardQuery, cardSearchFields, SEARCH_SYNTAX_HINT } from '$lib/cards/search-query';   // ⭐v6.481 搜尋語法（兩頁共用）
  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）
  import { base } from '$app/paths';
  import { retryImg } from '$lib/img-retry';
  import { cardThumb } from '$lib/cards/thumb'; // v6.464 小尺寸顯示改用縮圖（失敗由 retryImg 立刻退回官方原圖）
  import type { Card, SetSummary, EnergyType } from '$lib/cards/types';
  import { getEvolutionChainNames, getEvolutionChainGrouped } from '$lib/cards/evolutionChain';
  import { ENERGY_LABEL, ENERGY_COLOR, ENERGY_TEXT_COLOR } from '$lib/cards/energy';   // ⭐v6.512 屬性色塊上的字色
  // v6.045 卡包排序（越新越靠左上、特典卡墊底）抽成模組才測得到，見 set-order.ts
  import { orderSetsForPicker } from '$lib/cards/set-order';
  import { cardRegMarkFilterKey, regMarkFilterKeys, regMarkFilterLabel, getCardPolicy, isCardMarkStandardLegal } from '$lib/cards/regulation';
  // ⭐ v6.340：賽季鈕要跟著後台政策走 ⇒ 這一頁也要載入政策（同一個分頁只會真的讀一次）
  import { loadCardPolicyOnce } from '$lib/cards/policy-loader';
  import { isMegaExCard } from '$lib/game/selection-filter'; // v6.210：Mega ex 判定收斂中央述詞
  import CardsMiniBar from '$lib/cards/CardsMiniBar.svelte';   // ⭐v6.480 網頁版：篩選面板捲出畫面後浮出迷你搜尋列
  import { replaceState, afterNavigate } from '$app/navigation';
  // >>> v6586-cards-pagination-imports
  import { tick } from 'svelte';
  import CardsPager from '$lib/cards/CardsPager.svelte';
  import { readCardsPage, cardsPageRange, writeCardsPageSearch } from '$lib/cards/pagination';
  // <<< v6586-cards-pagination-imports
  import { readCardsUrlState, writeCardsUrlSearch } from '$lib/cards/url-state';   // ⭐v6.483 搜尋／篩選條件寫進網址
  import { cardPageHref } from '$lib/cards/card-page';   // ⭐v6.483 卡片視窗連到單卡頁
  import SetSourceCard from '$lib/components/SetSourceCard.svelte';   // ⭐v6.617 出自於卡包（封面＋連結）
  import { MediaQuery } from 'svelte/reactivity';
  import { MOBILE_FILTER_QUERY, countActiveFilters, filterToggleLabel } from '$lib/mobile-filters';   // ⭐v6.497 手機篩選收合

  // ⭐v6.617：卡包封面網址改由 $lib/cards/cover-url 提供（與 SetSourceCard 共用一份，Rule 38）
  import { coverUrl } from '$lib/cards/cover-url';

  type LoadData =
    | { mode: 'index'; sets: SetSummary[] }
    | { mode: 'set'; setCode: string; setName?: string; cards: Card[]; sets?: SetSummary[] };

  let { data }: { data: LoadData } = $props();

  // ─── Set-index mode state ────────────────────────────────────────────
  // (declared at top level so Svelte 5 $state works; only used when data.mode === 'index')

  // ─── Single-set browser state ────────────────────────────────────────
  // 分類 key 對應 (supertype, subtype) — 跟 sim engine 一致：
  //   - Pokemon: supertype='Pokemon'
  //   - Tool (寶可夢道具): supertype='Trainer' && subtype === 'PokemonTool'
  //   - Supporter / Item / Stadium: supertype='Trainer' && 對應 subtype
  //   - Energy: supertype='Energy' (Basic / Special)
  type CategoryKey = 'Pokemon' | 'Supporter' | 'Item' | 'Tool' | 'Stadium' | 'BasicEnergy' | 'SpecialEnergy';
  const CATEGORY_LABEL: Record<CategoryKey, string> = {
    Pokemon: '寶可夢',
    Supporter: '支援者',
    Item: '物品',
    Tool: '寶可夢道具',
    Stadium: '競技場',
    BasicEnergy: '基本能量',
    SpecialEnergy: '特殊能量'
  };
  // 顯示順序（左到右）
  const CATEGORY_ORDER: CategoryKey[] = ['Pokemon', 'Supporter', 'Item', 'Tool', 'Stadium', 'BasicEnergy', 'SpecialEnergy'];

  function cardCategory(c: Card): CategoryKey {
    if (c.supertype === 'Energy') return c.subtype === 'Basic' ? 'BasicEnergy' : 'SpecialEnergy';
    if (c.supertype === 'Pokemon') return 'Pokemon';
    // Trainer
    if (c.subtype === 'PokemonTool') return 'Tool';
    if (c.subtype === 'Supporter') return 'Supporter';
    if (c.subtype === 'Stadium') return 'Stadium';
    return 'Item';
  }

  let query = $state('');
  let controlsEl = $state<HTMLElement | null>(null);   // ⭐v6.480 迷你搜尋列用來判斷篩選面板是否捲出畫面
  /**
   * v6.118：搜尋改吃「延遲 150ms 的查詢字串」。
   * 「所有卡牌」有 4930 張，每敲一個字就對全部重跑 filter＋做 4930 節點的 keyed diff，
   * 打字會一頓一頓。debounce 之後只有停手才算一次。
   */
  let debouncedQuery = $state('');
  $effect(() => {
    const q = query;
    const id = setTimeout(() => { debouncedQuery = q; }, 150);
    return () => clearTimeout(id);
  });
  /**
   * v6.118 增量渲染：以前 `{#each filtered}` 是**全量**掛上去 ——「所有卡牌」4930 張
   * ×每張約 5~6 個 DOM 節點 ≈ 近 3 萬個節點在同一個任務裡建完，主執行緒整段凍住，
   * 體感就是「開啟所有卡牌會卡住」。改成先渲染 PAGE_SIZE 張，捲到底再追加。
   * ⚠ 篩選條件或搜尋字串一變就要歸零，否則會停在上一次的捲動量。
   */
  const PAGE_SIZE = 240;
  let visibleCount = $state(PAGE_SIZE);
  // >>> v6586-cards-pagination-state
  let currentPage = $state(1);
  let lastAllFilterKey: string | null = null;
  let allPageTop = $state<HTMLElement | null>(null);
  // <<< v6586-cards-pagination-state
  // v2.184：搜尋模式切換
  //   normal  — 只搜卡名 / 招式名 / 特性名 / 卡號（原行為）
  //   keyword — 全文搜尋，含 rulesText、招式 effect、特性 effect、特性 label
  // v4.954：新增 keywordScope — 在關鍵字模式下細分搜尋範圍
  //   all       — 全文（卡名、招式、特性、rules，原 keyword 行為）
  //   attacks   — 只搜招式（attacks[].name + attacks[].effect）
  //   abilities — 只搜特性（abilities[].label + abilities[].name + abilities[].effect）
  let searchMode = $state<'normal' | 'keyword' | 'evolution'>('normal');
  let keywordScope = $state<'all' | 'attacks' | 'abilities'>('all');
  // 多選：空 Set = 全部；非空 = 只顯示這些分類
  // 點一次加入、點兩次移除；按「全部」清空 Set。
  let selectedCategories = $state<Set<CategoryKey>>(new Set());
  let selected = $state<Card | null>(null);
  let lightbox = $state<string | null>(null);

  // v2.70: tag chip 列 — PTCG 常見跨 supertype 分類標籤。邏輯為 OR：命中任一選中
  // tag 即顯示（與 category filter 以 AND 結合）。「超級進化」不是 scraper tag，而是
  // runtime 依卡名前綴「超級」+ subtype='ex' 偵測（與 engine.prizesForKO 同邏輯），
  // 這樣資料不用重跑 migration 也能立即篩。
  type TagKey = 'ACE SPEC' | '古代' | '未來' | '太晶' | '超級進化' | '訓練家冠名';
  const TAG_ORDER: TagKey[] = ['ACE SPEC', '古代', '未來', '太晶', '超級進化', '訓練家冠名'];
  let selectedTags = $state<Set<TagKey>>(new Set());

  // v2.86: 屬性篩選 — 以 pokemonType 過濾寶可夢+能量卡（移除已不存在的妖精屬性）
  const ENERGY_ORDER: EnergyType[] = [
    'Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
    'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'
  ];
  let selectedTypes = $state<Set<EnergyType>>(new Set());

  // v2.86: 能量卡的屬性映射 — 讓能量卡也能被屬性篩選找到
  // 基本能量：對應其單一屬性。
  // 特殊能量：依據卡片效果提供的能量屬性分類。
  //   - 全屬性能量（古舊能量、夜光能量等）→ 所有 10 種屬性
  //   - 無屬性能量（富裕能量、燃火能量等）→ 只有 Colorless
  //   - 單屬性特殊能量（增強【草】能量等）→ 該屬性 + Colorless
  //   - 雙屬性能量（火箭隊能量等）→ 對應的兩個屬性
  // v2.184：移除 'Dragon' — 目前無【龍】基本能量卡，故彩色特殊能量（古舊 / 夜光 /
  //   新衝天 / 稜鏡）不該被視為提供龍能量。寶可夢屬性篩選的 ENERGY_ORDER 仍保留 Dragon
  //   讓玩家可篩出龍屬性寶可夢；只有特殊能量映射的「all-types」這個概念排除 Dragon。
  const ALL_TYPES: EnergyType[] = ['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Colorless'];
  const ENERGY_TYPE_MAP: Record<string, EnergyType[]> = {
    // 基本能量
    '基本【草】能量': ['Grass'],
    '基本【火】能量': ['Fire'],
    '基本【水】能量': ['Water'],
    '基本【雷】能量': ['Lightning'],
    '基本【超】能量': ['Psychic'],
    '基本【鬥】能量': ['Fighting'],
    '基本【惡】能量': ['Darkness'],
    '基本【鋼】能量': ['Metal'],
    // 全屬性特殊能量（可以當作任何屬性）
    '古舊能量': ALL_TYPES,
    '夜光能量': ALL_TYPES,
    '新衝天能量': ALL_TYPES,
    '稜鏡能量': ALL_TYPES,
    // 單屬性特殊能量
    '增強【草】能量': ['Grass', 'Colorless'],
    '燃料【火】能量': ['Fire', 'Colorless'],
    '泡沫【水】能量': ['Water', 'Colorless'],
    '感應【超】能量': ['Psychic', 'Colorless'],
    '硬岩【鬥】能量': ['Fighting', 'Colorless'],
    '磁鐵【鋼】能量': ['Metal', 'Colorless'],
    // v5.065：伏特【雷】能量、暗影【惡】能量（之前漏加，玩家報無法用屬性篩選找到）
    '伏特【雷】能量': ['Lightning', 'Colorless'],
    '暗影【惡】能量': ['Darkness', 'Colorless'],
    // 雙屬性特殊能量
    '火箭隊能量': ['Psychic', 'Darkness'],
    // 無色/效果型特殊能量（只提供無色能量）
    '富裕能量': ['Colorless'],
    '燃火能量': ['Colorless'],
    '噴射能量': ['Colorless'],
    '回力鏢能量': ['Colorless'],
    '扣殺能量': ['Colorless'],
    '薄霧能量': ['Colorless'],
  };

  /** 取得卡片匹配的屬性列表（用於屬性篩選） */
  function cardTypes(c: Card): EnergyType[] {
    // 寶可夢：直接用 pokemonType
    if (c.pokemonType) return [c.pokemonType];
    // 能量卡：查表
    if (c.supertype === 'Energy') {
      return ENERGY_TYPE_MAP[c.name] ?? ['Colorless'];
    }
    return [];
  }

  // v2.74: 階段篩選 — 基礎 / 1階 / 2階
  // ex 卡的 subtype 被 scraper 統一設為 'ex'，不保留原始 stage。
  // 因此需要 runtime 推斷：
  //   - 有 evolvesFrom → 至少是 1階（若 evolvesFrom 卡本身也有 evolvesFrom → 2階）
  //   - 無 evolvesFrom → 視為基礎（但超級進化除外，超級進化一定是進化的）
  // 注意：這只是近似值，部分 ex 卡的 evolvesFrom 資料可能缺失。
  type StageKey = 'Basic' | 'Stage1' | 'Stage2';
  const STAGE_LABEL: Record<StageKey, string> = {
    Basic: '基礎',
    Stage1: '1階進化',
    Stage2: '2階進化'
  };
  const STAGE_ORDER: StageKey[] = ['Basic', 'Stage1', 'Stage2'];
  let selectedStages = $state<Set<StageKey>>(new Set());
  // >>> v6656-trait-filter-state
  let selectedRarity = $state<RarityFilter>('all');
  let selectedAbility = $state<AbilityFilter>('all');
  // <<< v6656-trait-filter-state
  // >>> v6636-cost-filter-state
  let selectedRetreatCosts = $state<Set<number>>(new Set());
  let selectedAttackCosts = $state<Set<number>>(new Set());
  const retreatOptions = $derived(printedCostOptions(setCards, 'retreat'));
  const attackOptions = $derived(printedCostOptions(setCards, 'attack'));
  // <<< v6636-cost-filter-state

  // v2.84: 賽制賽季標記篩選
  // ⭐⭐ v6.340 站長交辦：拿掉【G 標】鈕，改成一顆【已退標】。
  //   ⚠ 判準**不是**寫死 A~G，而是「有標、但不在目前容許清單裡」（見 regulation.ts）——
  //     今天容許 H/I/J，結果剛好等於 A~G；明年站長在後台把 H 關掉之後，
  //     H 標卡會自動落進【已退標】，這一頁一個字都不用改。
  //   ⚠ 鈕的順序與文字一律由 regMarkFilterKeys()／regMarkFilterLabel() 產生（Rule 38）。
  // ⭐ v6.333 新增 'none'＝【無標】（站長 2026-09-09 交辦，按鈕排在【不限】右邊）。
  //   M6a「30th CELEBRATION」帶進 21 張官網 `.alpha` 顯示 n/a 的純收藏卡
  //   （皮卡丘 136/103、洛奇亞、耿鬼、N、小霞、烈空坐EX、達克萊伊＆克雷色利亞LEGEND …），
  //   這些卡沒有任何賽制標記、不能對戰，但仍要能在卡牌資料庫查得到。
  //   ⚠ 站長裁定【無標】**只收真的完全沒有標的**：M6a 另外那 8 張帶舊標的收藏卡
  //     （索爾迦雷歐GX／爆肌蚊GX=A、皮卡丘&捷克羅姆GX=C、蒼響V／雷公=D、夢幻VMAX=E、
  //     阿爾宙斯VSTAR=F、鯉魚王=G）**不併進【無標】**。
  //     ⭐ v6.340 起它們全部落在【已退標】（先前只在【不限】看得到）。
  type RegMarkKey = string;
  /** 後台政策載入完成後 +1，讓下面吃到政策的 $derived 重算一次。 */
  let policyGen = $state(0);
  $effect(() => { loadCardPolicyOnce().then(() => { policyGen += 1; }); });
  const REG_MARK_ORDER = $derived.by((): RegMarkKey[] => { void policyGen; return regMarkFilterKeys(); });
  // ⭐ v6.340：畫面上的「標準賽 H / I / J 標」字樣與「幾個標準卡包」統計，
  //   一律由政策產生（Rule 38：一個判準只留一份）。原本是三處字串 ＋ 兩處
  //   `s.regulationMark === 'H' || ... 'I' || ... 'J'` 寫死，賽季一換就全部說謊。
  const MARKS_LABEL = $derived.by(() => { void policyGen; return getCardPolicy().allowedMarks.join(' / '); });
  const STANDARD_SETS = $derived.by(() => {
    void policyGen;
    // ⚠ index 模式與 set 模式的 LoadData 是聯集型別，sets 在型別上可能缺席 ⇒ 先給空陣列。
    return (data.sets ?? []).filter((s) => isCardMarkStandardLegal(s.regulationMark));
  });
  const STANDARD_CARD_COUNT = $derived(STANDARD_SETS.reduce((n, s) => n + s.cardCount, 0));
  let selectedRegMarks = $state<Set<RegMarkKey>>(new Set());
  // >>> v6497-mobile-filter-fold
  // ⭐v6.497 手機版：篩選列預設收起，只留搜尋列＋「篩選（已選 N 項）」按鈕（站長手機清單第 2 項）。
  //   桌機（>600px）永遠展開，與原本完全相同。
  const narrowView = new MediaQuery(MOBILE_FILTER_QUERY, false);
  let filtersOpen = $state(false);
  const activeFilterCount = $derived(countActiveFilters([selectedCategories, selectedTags, selectedTypes, selectedStages, selectedRetreatCosts, selectedAttackCosts, selectedRegMarks], [selectedRarity !== 'all', selectedAbility !== 'all']));
  const showFilters = $derived(!narrowView.current || filtersOpen);
  // <<< v6497-mobile-filter-fold

  /** 取得寶可夢的階段。v2.75 起 JSON 有 `stage` 欄位（由 migration 補齊），
   *  直接用即可，不再需要 runtime 推斷。
   *  fallback：若 stage 欄位缺失（老資料未跑 migration），用 subtype。*/
  function cardStage(c: Card): StageKey | null {
    if (c.supertype !== 'Pokemon') return null;
    // v2.75: 直接讀 stage 欄位
    if (c.stage) return c.stage;
    // fallback for un-migrated data
    if (c.subtype === 'Basic') return 'Basic';
    if (c.subtype === 'Stage1') return 'Stage1';
    if (c.subtype === 'Stage2') return 'Stage2';
    // ex without stage field — conservative Basic
    return c.evolvesFrom ? 'Stage1' : 'Basic';
  }

  // v6.210：收斂中央述詞 isMegaExCard（selection-filter.ts）—— 與對戰端／AI 同一份判準
  const isMegaEx = (c: Card): boolean => isMegaExCard(c);
  function hasTag(c: Card, tag: TagKey): boolean {
    if (tag === '超級進化') return isMegaEx(c);
    return (c.tags ?? []).includes(tag);
  }

  function toggleCategory(cat: CategoryKey) {
    const next = new Set(selectedCategories);
    if (next.has(cat)) next.delete(cat);
    else next.add(cat);
    selectedCategories = next;
  }
  function clearCategories() {
    selectedCategories = new Set();
  }
  function toggleTag(tag: TagKey) {
    const next = new Set(selectedTags);
    if (next.has(tag)) next.delete(tag);
    else next.add(tag);
    selectedTags = next;
  }
  function clearTags() {
    selectedTags = new Set();
  }
  function toggleType(t: EnergyType) {
    const next = new Set(selectedTypes);
    if (next.has(t)) next.delete(t);
    else next.add(t);
    selectedTypes = next;
  }
  function clearTypes() {
    selectedTypes = new Set();
  }
  function toggleStage(s: StageKey) {
    const next = new Set(selectedStages);
    if (next.has(s)) next.delete(s);
    else next.add(s);
    selectedStages = next;
  }
  function clearStages() {
    selectedStages = new Set();
  }
  function toggleRegMark(m: RegMarkKey) {
    const next = new Set(selectedRegMarks);
    if (next.has(m)) next.delete(m);
    else next.add(m);
    selectedRegMarks = next;
  }
  function clearRegMarks() {
    selectedRegMarks = new Set();
  }

  function openLightbox(url: string) { lightbox = url; }
  function closeLightbox() { lightbox = null; }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') { closeLightbox(); if (!lightbox) selected = null; return; }
    // v4.989: modal 開且 lightbox 未開時，←/→ cycle 同名變體
    if (selected && !lightbox) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); cycleVariant(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cycleVariant(1); }
    }
  }

  const setCards = $derived(data.mode === 'set' ? data.cards : []);

  // ⭐v6.483 搜尋／篩選條件寫進網址（$lib/cards/url-state）：進頁時讀回一次，之後條件一變就（延遲 300ms）
  //   用 replaceState 改網址 ⇒ 重新整理、按返回再回來、把網址傳給別人都會是同一組條件；不新增瀏覽紀錄。
  //   ⚠ 只在卡片列表（data.mode==='set'）做；卡包列表頁（沒有 ?set=）不寫。
  //   ⚠ 寫網址用 query（不是 debouncedQuery）：進頁還原的搜尋字要 150ms 後才進 debouncedQuery，用它會先把 q 洗掉。
  let _urlRestored = false;
  function restoreFromUrl(force = false) {
    if ((_urlRestored && !force) || data.mode !== 'set' || typeof location === 'undefined') return;
    _urlRestored = true;
    const st = readCardsUrlState(location.search, {
      cat: CATEGORY_ORDER, tag: TAG_ORDER, type: ENERGY_ORDER, stage: STAGE_ORDER, mark: regMarkFilterKeys(),
    });
    query = st.q; debouncedQuery = st.q;
    if (data.setCode === 'ALL') currentPage = readCardsPage(location.search); // v6.586 保留分享／返回的頁碼
    searchMode = st.mode; keywordScope = st.scope;
    selectedCategories = new Set(st.cat as CategoryKey[]);
    selectedTags = new Set(st.tag as TagKey[]);
    selectedTypes = new Set(st.type as EnergyType[]);
    selectedStages = new Set(st.stage as StageKey[]);
    selectedRegMarks = new Set(st.mark as RegMarkKey[]);
    const costs = readCostFilterSearch(location.search, retreatOptions, attackOptions); // v6636
    selectedRetreatCosts = new Set(costs.retreat); selectedAttackCosts = new Set(costs.attack);
    const traits = readTraitFilterSearch(location.search);
    selectedRarity = traits.rarity; selectedAbility = traits.ability;
    selected = st.card ? setCards.find((x) => String(x.id) === st.card) ?? null : null;
    lastAllFilterKey = allFilterKey(); // 導頁還原不是玩家修改篩選，不重設還原的頁碼
  }
  restoreFromUrl();
  afterNavigate(() => restoreFromUrl(true)); // 同 /cards 元件沿用時也還原返回／前進的網址
  $effect(() => {
    if (data.mode !== 'set') return;
    const st = {
      q: query, mode: searchMode, scope: keywordScope,
      cat: [...selectedCategories], tag: [...selectedTags], type: [...selectedTypes],
      stage: [...selectedStages], mark: [...selectedRegMarks], card: selected ? String(selected.id) : null,
    };
    const costs = { retreat: selectedRetreatCosts, attack: selectedAttackCosts }; // v6636：在 effect 中追蹤
    const traits = { rarity: selectedRarity, ability: selectedAbility }; // v6656：篩選網址往返
    const pageToWrite = data.setCode === 'ALL' ? pageRange.page : null; // v6.586 在 effect 內追蹤頁碼
    const id = setTimeout(() => {
      try {
        const conditions = writeTraitFilterSearch(writeCostFilterSearch(writeCardsUrlSearch(location.search, st), costs), traits);
        const next = pageToWrite === null ? conditions : writeCardsPageSearch(conditions, pageToWrite);
        if (next !== location.search) replaceState(location.pathname + next + location.hash, {});
      } catch { /* 路由還沒準備好等情況：不寫網址，不影響畫面 */ }
    }, 300);
    return () => clearTimeout(id);
  });
  // ⭐v6.483 卡片視窗的「單卡頁」連結與複製連結
  const selectedPageHref = $derived(selected ? cardPageHref(base, selected) : null);
  let linkCopied = $state(false);
  async function copyCardLink() {
    const url = selectedPageHref ? location.origin + selectedPageHref : location.href;
    try { await navigator.clipboard.writeText(url); linkCopied = true; setTimeout(() => { linkCopied = false; }, 1500); }
    catch { linkCopied = false; }
  }

  // v2.184：setCode → 卡包資料對照（給 modal 的「出自於卡包」用）
  // ⭐v6.617：原本只取中文名，改成整筆卡包摘要（封面、發售日、張數）給 SetSourceCard
  const setByCode = $derived.by(() => {
    if (data.mode !== 'set') return {} as Record<string, SetSummary>;
    const map: Record<string, SetSummary> = {};
    for (const s of (data.sets ?? [])) map[s.code] = s;
    return map;
  });

  // v4.987: 進化鏈名字 cache — pool 用 setCards（玩家想跨 set 可切「全部卡包」）
  const chainNames = $derived.by(() => {
    if (searchMode !== 'evolution') return new Set<string>();
    const q = query.trim();
    if (!q) return new Set<string>();
    return getEvolutionChainNames(q, setCards);
  });
  // v4.988: 目前 modal 卡的進化鏈分階（用 setCards 為 pool；跨 set 鏈需切「全部卡包」）
  const selectedChain = $derived.by(() => {
    if (!selected) return [];
    // v5.273: 拿掉 supertype==='Pokemon' gate, 讓化石卡 (Trainer/Item)
    //   也走 chain logic (evolutionChain.ts v5.271 seeds 已支援化石起點)
    return getEvolutionChainGrouped(selected.name, setCards);
  });
  // v4.989: 目前 modal 卡的同名變體（pool = setCards；跨 set 變體需切「全部卡包」）
  const sameNameVariants = $derived.by(() => {
    if (!selected) return [] as Card[];
    return setCards.filter(c => c.name === selected!.name);
  });
  function cycleVariant(dir: 1 | -1) {
    if (!selected) return;
    if (sameNameVariants.length <= 1) return;
    const idx = sameNameVariants.findIndex(c => c.id === selected!.id);
    if (idx < 0) return;
    const newIdx = (idx + dir + sameNameVariants.length) % sameNameVariants.length;
    selected = sameNameVariants[newIdx];
  }
  // v4.988: modal 內進化鏈 click 切換到該名字第一張卡（限 setCards 範圍）
  function switchSelectedToName(name: string) {
    const card = setCards.find(c => c.name === name);
    if (card) selected = card;
  }
  // ⭐v6.481 搜尋字串只在改變時編譯一次（不是每張卡各編譯一次）
  const compiledQuery = $derived(compileCardQuery(debouncedQuery));
  const filtered = $derived.by(() => {
    if (data.mode !== 'set') return [];
    // ⭐ v6.340：cardRegMarkFilterKey 會讀政策（【已退標】＝不在容許清單裡），
    //   政策是模組層級狀態、不是 rune ⇒ 這裡明確讀一次 policyGen，政策到貨才會重算。
    void policyGen;
    const q = debouncedQuery.trim().toLowerCase();
    const cats = selectedCategories;
    const tags = selectedTags;
    const types = selectedTypes;
    const stages = selectedStages;
    const marks = selectedRegMarks;
    const rarity = selectedRarity, ability = selectedAbility; // v6656：在清單推導本體追蹤
    const retreatCosts = selectedRetreatCosts, attackCosts = selectedAttackCosts; // v6636：明確追蹤兩組選擇
    return setCards.filter((c) => {
      if (!matchesCardTraits(c, rarity, ability)) return false; // v6656：共用稀有度與特性判準
      if (!matchesPrintedCosts(c, retreatCosts, attackCosts)) return false; // v6636：只讀印刷費用
      if (cats.size > 0 && !cats.has(cardCategory(c))) return false;
      // tag filter: OR across selected tags
      if (tags.size > 0) {
        let any = false;
        for (const t of tags) { if (hasTag(c, t)) { any = true; break; } }
        if (!any) return false;
      }
      // v2.86: 屬性篩選（OR）— 寶可夢用 pokemonType，能量卡用 ENERGY_TYPE_MAP
      if (types.size > 0) {
        const ct = cardTypes(c);
        if (ct.length === 0 || !ct.some(t => types.has(t))) return false;
      }
      // v2.74: 階段篩選（OR）
      if (stages.size > 0) {
        const stage = cardStage(c);
        if (!stage || !stages.has(stage)) return false;
      }
      // v2.83: 賽季標記篩選（OR）
      // v6.333：改走 regMarkKeyOf —— 舊寫法 `!c.regulationMark || ...` 讓無標卡
      //   在**任何**賽季鈕下都被濾掉，新的【無標】鈕會永遠是空的。
      if (marks.size > 0) {
        if (!marks.has(cardRegMarkFilterKey(c.regulationMark) as RegMarkKey)) return false;
      }
      if (!q) return true;
      // v4.987: 進化鏈搜尋模式 — 輸入名字顯示整條進化鏈
      if (searchMode === 'evolution') {
        return chainNames.has(c.name);
      }
      // ⭐v6.481 搜尋語法（空白＝而且、|＝或、-＝排除、引號、/正規表示式/）：唯一實作在 $lib/cards/search-query.ts，
      //   與牌組編輯器共用；只打一個詞時結果與改版前逐張相同（唯一例外：卡號改不分大小寫，只多不少；test-v6481 C1 用全部真實卡資料比對）。
      return compiledQuery.test(cardSearchFields(c, searchMode, keywordScope));
    });
  });
  // >>> v6586-cards-pagination-range
  const pageRange = $derived(cardsPageRange(filtered.length, currentPage, PAGE_SIZE));
  const shown = $derived(data.setCode === 'ALL'
    ? filtered.slice(pageRange.start, pageRange.end) : filtered.slice(0, visibleCount));
  const hasMore = $derived(data.setCode !== 'ALL' && visibleCount < filtered.length);
  // <<< v6586-cards-pagination-range
  /** 任何會改變 filtered 的輸入變動 → 回到第一頁。 */
  function allFilterKey() {
    return JSON.stringify([query, searchMode, keywordScope, data.mode === 'set' ? data.setCode : '',
      [...selectedCategories], [...selectedTags], [...selectedTypes], [...selectedStages], [...selectedRegMarks], [...selectedRetreatCosts], [...selectedAttackCosts], selectedRarity, selectedAbility]);
  }
  $effect(() => {
    const filterKey = allFilterKey();
    if (data.setCode === 'ALL' && lastAllFilterKey !== null && lastAllFilterKey !== filterKey) currentPage = 1;
    lastAllFilterKey = filterKey;
    void debouncedQuery; void selectedCategories; void selectedTags;
    void selectedTypes; void selectedStages; void selectedRegMarks; void selectedRetreatCosts; void selectedAttackCosts; void data.setCode;
    visibleCount = PAGE_SIZE;
  });
  /** 捲到接近底部時追加下一批（sentinel 進入視窗即觸發）。 */
  function moreSentinel(node: HTMLElement) {
    if (data.setCode === 'ALL' || typeof IntersectionObserver === 'undefined') return; // v6.586 全部卡牌固定上限，單包維持追加

    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting && visibleCount < filtered.length) visibleCount += PAGE_SIZE;
      }
    }, { rootMargin: '600px 0px' });
    io.observe(node);
    return { destroy() { io.disconnect(); } };
  }

  // >>> v6586-cards-pagination-change
  async function changeAllPage(page: number) {
    currentPage = cardsPageRange(filtered.length, page, PAGE_SIZE).page;
    await tick();
    allPageTop?.focus({ preventScroll: true });
    allPageTop?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  // <<< v6586-cards-pagination-change

  function closeModal() {
    selected = null;
  }
</script>

<svelte:window onkeydown={onKeydown} />

<svelte:head>
  <title>
    {data.mode === 'set' ? `${data.setCode} 卡牌瀏覽` : '卡牌資料庫'} · PTCG 對戰模擬器
  </title>
</svelte:head>

{#if data.mode === 'index'}
  <!-- ═══════════════════════ Set picker ═══════════════════════ -->
  {@const markGroups = orderSetsForPicker(data.sets)}

  {@const markStartDate: Record<string, string> = {
    // v2.114 台灣賽制 regulation mark 啟用日期（以台灣區第一個該 mark set 發售日為準）
    H: '2024-02-02',  // SV5K/SV5M/svhk/svhm 同日發售
    I: '2025-02-07',  // SV9 對戰搭檔
    J: '2026-01-16',  // MC 超級進化初階牌組 100（主系列 J 標啟用）
  }}
  {@const markLabel = (m: string, count: number) => {
    // v4.9：M5（深淵之瞳）已併入 J 標，無需特殊 label
    const d = markStartDate[m];
    return d ? `${m} 標 · ${count} 個卡包 (自 ${d})` : `${m} 標 · ${count} 個卡包`;
  }}

  <!-- ⭐v6.507 全站頁首統一（PageHeader 共用元件） -->
  <PageHeader title="🃏 卡牌資料庫" sub={`${STANDARD_SETS.length} 個標準卡包 · 共 ${STANDARD_CARD_COUNT} 張卡（標準賽 ${MARKS_LABEL} 標，繁體中文）`} cls="cards-ph" />

  <!-- ═══════════════ ALL (virtual aggregator) ═══════════════ -->
  {@const totalAllCards = STANDARD_CARD_COUNT}
  <div class="markSection">
    <h2 class="markHeader">
      <span class="markBadge mark-ALL">★</span>
      <span>全部 · 合併 {MARKS_LABEL} 所有卡包</span>
    </h2>
    <div class="setGrid">
      <a class="setTile setTileAll" href="{base}/cards?set=ALL">
        <img src="{base}/covers/ALL.svg" alt="全部卡牌" loading="lazy" />
        <div class="setInfo">
          <div class="setCode">ALL</div>
          <div class="setName">全部 {MARKS_LABEL} 卡牌</div>
          <div class="setCount">{totalAllCards} 張</div>
        </div>
      </a>
    </div>
  </div>

  {#each markGroups as [mark, sets] (mark)}
    <div class="markSection">
      <h2 class="markHeader">
        <span class="markBadge mark-{mark}">{mark}</span>
        <span>{markLabel(mark, sets.length)}</span>
      </h2>
      <div class="setGrid">
        {#each sets as set (set.code)}
          <a class="setTile" href="{base}/cards?set={set.code}">
            <img src={coverUrl(set.coverImageUrl)} alt="" loading="lazy" />
            <div class="setInfo">
              <div class="setCode">{set.code}</div>
              <div class="setName" title={set.name}>{set.name}</div>
              {#if set.releaseDate}
                <div class="setDate">發售 {set.releaseDate}</div>
              {/if}
              <div class="setCount">{set.cardCount} 張</div>
            </div>
          </a>
        {/each}
      </div>
    </div>
  {/each}
{:else}
  <!-- ═══════════════════════ Card grid ═══════════════════════ -->
  <!-- ⭐v6.507 全站頁首統一：「← 卡包列表」放到右上捷徑 -->
  <PageHeader title={`📦 ${data.setCode}${data.setName ? '　' + data.setName : ''}`} sub={`共 ${setCards.length} 張卡 · 顯示 ${filtered.length} 張`} cls="cards-ph">
    {#snippet actions()}<a class="back" href="{base}/cards">← 卡包列表</a>{/snippet}
  </PageHeader>

  <div class="controls" bind:this={controlsEl}>
    <div class="searchRow">
      <input
        type="search"
        bind:value={query}
        title={SEARCH_SYNTAX_HINT}
        placeholder={searchMode === 'normal'
          ? '搜尋卡名、招式名、特性名、卡號...'
          : keywordScope === 'attacks'
          ? '關鍵字搜尋招式名 / 招式效果敘述...'
          : keywordScope === 'abilities'
          ? '關鍵字搜尋特性名 / 特性效果敘述...'
          : '關鍵字搜尋（招式 + 特性敘述 + 效果文字 + 卡面 rules）...'}
        aria-label="搜尋" />
      <!-- v4.954：單一 <select> 取代雙按鈕；4 選項涵蓋 一般 / 關鍵字-不限/招式/特性 -->
      <select
        class="modeSelect"
        class:keyword={searchMode === 'keyword'}
        class:evolution={searchMode === 'evolution'}
        value={searchMode === 'normal' ? 'normal' : searchMode === 'evolution' ? 'evolution' : `keyword:${keywordScope}`}
        onchange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          if (v === 'normal') {
            searchMode = 'normal';
          } else if (v === 'evolution') {
            searchMode = 'evolution';
          } else {
            searchMode = 'keyword';
            keywordScope = v.slice('keyword:'.length) as 'all' | 'attacks' | 'abilities';
          }
        }}
        aria-label="搜尋模式"
      >
        <option value="normal">一般搜尋</option>
        <option value="keyword:all">關鍵字（不限）</option>
        <option value="keyword:attacks">關鍵字（搜尋招式）</option>
        <option value="keyword:abilities">關鍵字（搜尋特性）</option>
        <option value="evolution">🌱 進化鏈搜尋</option>
      </select>
    </div>
    <!-- >>> v6497-mobile-filter-toggle -->
    {#if narrowView.current}
      <button type="button" class="filterToggle" class:hasActive={activeFilterCount > 0}
        aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>{filterToggleLabel(activeFilterCount, filtersOpen)}</button>
    {/if}
    {#if showFilters}
    <!-- <<< v6497-mobile-filter-toggle -->
    <div class="filters" role="group" aria-label="卡片分類篩選（可複選，再點一次取消）">
      <button
        class="filter"
        class:active={selectedCategories.size === 0}
        onclick={clearCategories}
        title="清除所有分類篩選"
      >全部</button>
      {#each CATEGORY_ORDER as cat (cat)}
        <button
          class="filter"
          class:active={selectedCategories.has(cat)}
          onclick={() => toggleCategory(cat)}
          title="點一次選取、點兩次取消"
        >{CATEGORY_LABEL[cat]}</button>
      {/each}
    </div>
    <div class="filters tagFilters filter-row" role="group" aria-label="標籤篩選（可複選）">
      <span class="tagLabel">標籤：</span>
      <div class="filter-options">
      <button
        class="filter filter-tag"
        class:active={selectedTags.size === 0}
        onclick={clearTags}
        title="清除所有標籤篩選"
      >不限</button>
      {#each TAG_ORDER as tag (tag)}
        <button
          class="filter filter-tag"
          class:active={selectedTags.has(tag)}
          onclick={() => toggleTag(tag)}
          title="點一次選取、點兩次取消"
        >{tag}</button>
      {/each}
      </div>
    </div>
    <div class="filters typeFilters filter-row" role="group" aria-label="屬性篩選（可複選）">
      <span class="tagLabel">屬性：</span>
      <div class="filter-options">
      <button
        class="filter filter-type"
        class:active={selectedTypes.size === 0}
        onclick={clearTypes}
        title="清除所有屬性篩選"
      >不限</button>
      {#each ENERGY_ORDER as etype (etype)}
        <button
          class="filter filter-type"
          class:active={selectedTypes.has(etype)}
          onclick={() => toggleType(etype)}
          title="{ENERGY_LABEL[etype]}屬性 — 點一次選取、點兩次取消"
          style:--type-bg={ENERGY_COLOR[etype]}
          style:--type-fg={ENERGY_TEXT_COLOR[etype]}
        >
          <span class="typeChip" style:background={ENERGY_COLOR[etype]} style:color={ENERGY_TEXT_COLOR[etype]}>{ENERGY_LABEL[etype]}</span>
        </button>
      {/each}
      </div>
    </div>
    <div class="filters stageFilters filter-row" role="group" aria-label="階段篩選（可複選）">
      <span class="tagLabel">階段：</span>
      <div class="filter-options">
      <button
        class="filter filter-stage"
        class:active={selectedStages.size === 0}
        onclick={clearStages}
        title="清除所有階段篩選"
      >不限</button>
      {#each STAGE_ORDER as stg (stg)}
        <button
          class="filter filter-stage"
          class:active={selectedStages.has(stg)}
          onclick={() => toggleStage(stg)}
          title="點一次選取、點兩次取消"
        >{STAGE_LABEL[stg]}</button>
      {/each}
      </div>
    </div>
    <!-- >>> v6656-trait-filters -->
    <TraitFilters bind:rarity={selectedRarity} bind:ability={selectedAbility} />
    <!-- <<< v6656-trait-filters -->
    <!-- >>> v6636-cost-filters -->
    <CostFilters bind:retreat={selectedRetreatCosts} bind:attack={selectedAttackCosts}
      {retreatOptions} {attackOptions} />
    <!-- <<< v6636-cost-filters -->
    <div class="filters markFilters filter-row" role="group" aria-label="賽季標記篩選（可複選）">
      <span class="tagLabel">賽季：</span>
      <div class="filter-options">
      <button
        class="filter filter-mark"
        class:active={selectedRegMarks.size === 0}
        onclick={clearRegMarks}
        title="清除所有賽季標記篩選"
      >不限</button>
      {#each REG_MARK_ORDER as m (m)}
        <button
          class="filter filter-mark"
          class:active={selectedRegMarks.has(m)}
          onclick={() => toggleRegMark(m)}
          title="點一次選取、點兩次取消"
        >{regMarkFilterLabel(m)}</button>
      {/each}
      </div>
    </div>
    {/if}<!-- v6497-mobile-filter-toggle -->
  </div>

  <CardsMiniBar bind:query count={filtered.length} target={controlsEl} placeholder="搜尋卡名、招式名、特性名、卡號（與上方搜尋框同步）" />
  <!-- >>> v6586-cards-pagination-top -->
  {#if data.setCode === 'ALL' && pageRange.pages > 1}
    <div class="cards-page-start" bind:this={allPageTop} tabindex="-1" role="group" aria-label="卡牌分頁">
      <CardsPager range={pageRange} position="top" onchange={changeAllPage} />
    </div>
  {/if}
  <!-- <<< v6586-cards-pagination-top -->
  <div class="grid">
    {#each shown as card (card.id)}
      <button class="cardBtn" onclick={() => (selected = card)} aria-label={card.name}>
        <img use:retryImg={card.imageUrl} src={cardThumb(card.imageUrl)} alt={card.name} loading="lazy" />
        <span class="cardLabel">
          <span class="num">
            {#if data.setCode === 'ALL'}<span class="setPrefix">{card.setCode}</span>{' '}{/if}{card.collectorNumber}
          </span>
          <span class="name">{card.name}</span>
        </span>
      </button>
    {/each}
  </div>
  {#if data.setCode === 'ALL' && pageRange.pages > 1}
    <CardsPager range={pageRange} position="bottom" onchange={changeAllPage} />
  {:else if hasMore}
    <!-- v6.118：捲到這裡就再載一批（不是按鈕，使用者無感） -->
    <div class="moreSentinel" use:moreSentinel>載入更多…（已顯示 {shown.length} / {filtered.length}）</div>
  {/if}

  {#if selected}
    <div use:pageScrollLock class="modal" role="dialog" aria-modal="true" onclick={closeModal}>
      <div class="modalInner" onclick={(e) => e.stopPropagation()} role="document">
        <button class="close" onclick={closeModal} aria-label="關閉">×</button>
        <!-- v4.989: 左右導航按鈕（同名變體 cycle）— 鍵盤 ←/→ 也可用 -->
        {#if sameNameVariants.length > 1}
          <button class="modal-nav modal-nav-prev" onclick={() => cycleVariant(-1)}
            aria-label="上一個版本" title="上一個版本（←）">‹</button>
          <button class="modal-nav modal-nav-next" onclick={() => cycleVariant(1)}
            aria-label="下一個版本" title="下一個版本（→）">›</button>
          <span class="modal-variant-counter">{sameNameVariants.findIndex(c => c.id === selected.id) + 1} / {sameNameVariants.length} 版本</span>
        {/if}
        <div class="detailGrid">
          <button
            class="detailImgBtn"
            onclick={() => openLightbox(selected!.imageUrl)}
            aria-label="放大卡牌圖片"
            title="點擊放大"
          >
            <img use:retryImg={{ url: selected.imageUrl, width: 900 }} class="detailImg" src={selected.imageUrl} alt={selected.name} />
            <span class="zoomHint">🔍</span>
          </button>
          <div class="detailInfo">
            <h2>{selected.name}</h2>
            <p class="tag">
              {selected.supertype} / {selected.subtype}
              {#if cardStage(selected)}
                · {STAGE_LABEL[cardStage(selected)!] ?? cardStage(selected)}
              {/if}
              {#if selected.hp}· HP {selected.hp}{/if}
              {#if selected.pokemonType}
                · <span class="energy" style:background={ENERGY_COLOR[selected.pokemonType]} style:color={ENERGY_TEXT_COLOR[selected.pokemonType]}>
                  {ENERGY_LABEL[selected.pokemonType]}
                </span>
              {/if}
            </p>
            {#if selected.evolvesFrom}
              <p class="evo">從「{selected.evolvesFrom}」進化</p>
            {/if}
            <!-- v4.988: 進化鏈視覺化 — 點任一名字切換到該卡（限當前卡包） -->
            {#if selectedChain.length > 1}
              <div class="pv-evo-chain">
                <span class="pv-evo-chain-label">🌱 進化鏈</span>
                <div class="pv-evo-chain-row">
                  {#each selectedChain as group, gi (group.stage)}
                    {#if gi > 0}<span class="evo-arrow">→</span>{/if}
                    <div class="evo-stage-group">
                      {#each group.names as nm, ni (nm)}
                        {#if ni > 0}<span class="evo-or">／</span>{/if}
                        <button class="evo-card-link" class:current={nm === selected.name}
                          onclick={() => switchSelectedToName(nm)} title="點擊切換到該卡">{nm}</button>
                      {/each}
                    </div>
                  {/each}
                </div>
              </div>
            {/if}

            {#if (selected.tags && selected.tags.length) || isMegaEx(selected)}
              <p class="tagChips">
                {#each selected.tags ?? [] as t}
                  <span class="tagChip">{t}</span>
                {/each}
                {#if isMegaEx(selected)}
                  <span class="tagChip">超級進化</span>
                {/if}
              </p>
            {/if}

            {#if selected.abilities?.length}
              <section>
                <h3>特性</h3>
                {#each selected.abilities as ab}
                  <div class="skill">
                    <div class="skillHead">
                      <span class="abilityLabel">[{ab.label}]</span>
                      <span class="skillName">{ab.name}</span>
                    </div>
                    <p class="skillEffect">{ab.effect}</p>
                  </div>
                {/each}
              </section>
            {/if}

            {#if selected.attacks?.length}
              <section>
                <h3>招式</h3>
                {#each selected.attacks as atk}
                  <div class="skill">
                    <div class="skillHead">
                      <span class="cost">
                        {#each atk.cost as e}<span
                            class="energyDot"
                            style:background={ENERGY_COLOR[e]} style:color={ENERGY_TEXT_COLOR[e]}
                            title={ENERGY_LABEL[e]}>{ENERGY_LABEL[e]}</span>{/each}
                      </span>
                      <span class="skillName">{atk.name}</span>
                      {#if atk.damage}<span class="damage">{atk.damage}</span>{/if}
                    </div>
                    {#if atk.effect}<p class="skillEffect">{atk.effect}</p>{/if}
                  </div>
                {/each}
              </section>
            {/if}

            {#if selected.rulesText}
              <section>
                <h3>效果</h3>
                <p class="rules">{selected.rulesText}</p>
              </section>
            {/if}

            {#if selected.weakness || selected.resistance || selected.retreatCost}
              <section class="stats">
                {#if selected.weakness}
                  <div>
                    <strong>弱點</strong>
                    <span class="energy" style:background={ENERGY_COLOR[selected.weakness.type]} style:color={ENERGY_TEXT_COLOR[selected.weakness.type]}>
                      {ENERGY_LABEL[selected.weakness.type]}
                    </span>
                    {selected.weakness.value}
                  </div>
                {/if}
                {#if selected.resistance}
                  <div>
                    <strong>抵抗力</strong>
                    <span class="energy" style:background={ENERGY_COLOR[selected.resistance.type]} style:color={ENERGY_TEXT_COLOR[selected.resistance.type]}>
                      {ENERGY_LABEL[selected.resistance.type]}
                    </span>
                    {selected.resistance.value}
                  </div>
                {/if}
                {#if selected.retreatCost}
                  <div>
                    <strong>撤退</strong>
                    {#each selected.retreatCost as e}<span
                        class="energyDot small"
                        style:background={ENERGY_COLOR[e]} style:color={ENERGY_TEXT_COLOR[e]}>{ENERGY_LABEL[e]}</span>{/each}
                  </div>
                {/if}
              </section>
            {/if}

            <p class="foot">
              {selected.setCode} · {selected.collectorNumber}
              {#if selected.regulationMark}· {selected.regulationMark}{/if}
              {#if selected.illustrator}· 繪師 {selected.illustrator}{/if}
            </p>
            <!-- ⭐v6.617 玩家建議：出處改成卡包封面＋連到該卡包（正在看的就是這個卡包時只顯示、不連結） -->
            {#if setByCode[selected.setCode]}
              <SetSourceCard set={setByCode[selected.setCode]}
                href={selected.setCode === data.setCode ? null : `${base}/cards?set=${encodeURIComponent(selected.setCode)}`} />
            {/if}
            <!-- ⭐v6.483 單卡頁連結＋複製連結（沒有單卡頁的卡：複製的是目前這個資料庫網址，開起來一樣會打開這張卡） -->
            <p class="footLinks">
              {#if selectedPageHref}<a class="cardPageLink" href={selectedPageHref}>📄 單卡頁</a>{/if}
              <button type="button" class="copyLinkBtn" onclick={copyCardLink}>{linkCopied ? '✓ 已複製' : '🔗 複製連結'}</button>
            </p>
          </div>
        </div>
      </div>
    </div>
  {/if}

  {#if lightbox}
    <div
      class="lightboxOverlay" use:pageScrollLock
      role="dialog"
      aria-modal="true"
      aria-label="放大卡牌圖片"
      onclick={closeLightbox}
    >
      <img class="lightboxImg" use:retryImg={{ url: lightbox, width: 900 }} src={lightbox} alt="放大圖片" onclick={closeLightbox} />
      <button class="lightboxClose" onclick={closeLightbox} aria-label="關閉">×</button>
    </div>
  {/if}
{/if}

<style>
  /* >>> v6586-cards-pagination-css */
  .cards-page-start { scroll-margin-top: 140px; }
  /* <<< v6586-cards-pagination-css */

  header {
    max-width: 1200px;
    margin: calc(1rem + var(--safe-top, 0px)) auto 0.5rem;
    padding: 0 1rem;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
  }
  .back {
    color: #666;
    text-decoration: none;
    font-size: 0.9rem;
  }
  .back:hover {
    color: #000;
  }
  h1 {
    margin: 0.5rem 0 0.25rem;
  }
  .setTitleName {
    margin-left: 0.75rem;
    font-size: 0.7em;
    font-weight: 500;
    color: #4b5563;
  }
  .meta {
    margin: 0;
    color: #777;
    font-size: 0.9rem;
  }

  /* ── Set-index grid ── */
  .setGrid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 1rem;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
  }
  .setTile {
    display: flex;
    flex-direction: column;
    padding: 0.75rem;
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 10px;
    text-decoration: none;
    color: inherit;
    transition: transform 0.08s, box-shadow 0.08s, border-color 0.08s;
  }
  .setTile:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
    border-color: #d0d0d0;
  }
  .setTile img {
    width: 100%;
    aspect-ratio: 0.71;
    object-fit: cover;
    background: #eee;
    border-radius: 6px;
    margin-bottom: 0.55rem;
  }
  .setInfo {
    min-width: 0; /* let the 2-line clamp actually work inside flex/grid */
  }
  .setCode {
    font-size: 0.72rem;
    color: #888;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
  }
  .setName {
    font-weight: 600;
    font-size: 0.95rem;
    margin: 0.15rem 0 0.25rem;
    line-height: 1.35;
    /* Allow wrap up to 2 lines; long 中文卡包名完整顯示不截斷 */
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    /* Reserve 2 lines so every tile has the same height regardless of name length */
    min-height: 2.7em;
  }
  .setCount {
    font-size: 0.8rem;
    color: #666;
  }
  /* v2.30: 發售日 — 放在中文名稱下方，比 setCount 再淡一階。
     用 tabular-nums 讓每片 tile 的日期在同一列對齊。 */
  .setDate {
    font-size: 0.72rem;
    color: #6b7280;   /* ⭐v6.468 #9ca3af 對白底對比 2.5，小字看不清 */
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.02em;
    margin-bottom: 0.1rem;
  }

  /* ── Regulation mark sections ── */
  .markSection {
    max-width: 1200px;
    margin: 0 auto 2rem;
    padding: 0 1rem;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
  }
  .markHeader {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0 0 0.75rem;
    font-size: 1.05rem;
    line-height: 1.6em;
    color: #555;
    font-weight: 500;
  }
  .markBadge {
    display: inline-grid;
    place-items: center;
    width: 1.6em;
    height: 1.6em;
    border-radius: 4px;
    color: #fff;
    font-weight: 700;
    font-size: 0.95rem;
    line-height: 1;
    /* Monospace keeps H/I/J optical width similar so the badge doesn't look lopsided */
    font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
  }
  .mark-H { background: #2563eb; }   /* ⭐v6.512 白字對比 ≥ 4.5（原 #3b82f6／#8b5cf6 是 3.7／4.2；J 的橘黃底白字只有 2.2 ⇒ 深字） */
  .mark-I { background: #7c3aed; }
  .mark-J { background: #f59e0b; color: #1a1a1a; }
  .mark-ALL {
    background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 55%, #f59e0b 100%);
  }
  /* v4.77 日版搶先 M5 — 紅橘漸層 + 內含 M 文字（不是徽章樣式，這裡是 1.6em 寬度容器） */
  .mark-M5 {
    background: linear-gradient(135deg, #dc2626 0%, #f59e0b 100%);
    font-size: 0.72rem;
    letter-spacing: -0.04em;
  }

  /* Highlight the ALL aggregator tile so it stands out from real packs */
  .setTileAll {
    border-color: transparent;
    background:
      linear-gradient(#fff, #fff) padding-box,
      linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box;
    border: 2px solid transparent;
  }
  .setTileAll:hover {
    box-shadow: 0 6px 18px rgba(139, 92, 246, 0.25);
    border-color: transparent;
  }
  .setTileAll .setCode {
    color: #6d28d9;
    font-weight: 700;
  }

  /* ── Single-set browser ── */
  .controls {
    max-width: 1200px;
    margin: 1rem auto;
    padding: 0 1rem;
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
    align-items: center;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
  }
  input[type='search'] {
    flex: 1;
    min-width: 240px;
    padding: 0.55rem 0.8rem;
    border: 1px solid #ccc;
    border-radius: 6px;
    font-size: 0.95rem;
  }
  /* v2.184: 搜尋輸入 + 模式切換並排 */
  .searchRow {
    flex: 1;
    display: flex;
    gap: 0.5rem;
    align-items: center;
    min-width: 320px;
  }
  /* v4.954：原 .searchModeToggle / .modeBtn 雙按鈕已被單一 <select> 取代 — */
  /* 樣式保留作為防禦（若日後有 a/b test 還原），目前 DOM 不會掛這些 class 上 */
  .searchModeToggle {
    display: flex;
    gap: 0;
    border: 1px solid #ccc;
    border-radius: 6px;
    overflow: hidden;
    background: #fff;
  }
  .modeBtn {
    padding: 0.5rem 0.8rem;
    border: 0;
    background: #fff;
    cursor: pointer;
    font-size: 0.85rem;
    color: #555;
  }
  .modeBtn + .modeBtn {
    border-left: 1px solid #e0e0e0;
  }
  .modeBtn.active {
    background: #1a1a1a;
    color: #fff;
  }
  .modeBtn:hover:not(.active) {
    background: #f0f0f0;
  }
  /* v4.954：搜尋模式 dropdown — 一般狀態白底，keyword 狀態深色背景 */
  .modeSelect {
    padding: 0.5rem 0.8rem;
    border: 1px solid #ccc;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
    font-size: 0.85rem;
    color: #333;
    font-family: inherit;
  }
  .modeSelect.keyword {
    background: #1a1a1a;
    color: #fff;
    border-color: #1a1a1a;
  }
  .modeSelect:hover:not(.keyword) {
    background: #f0f0f0;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .filter {
    padding: 0.5rem 0.9rem;
    border: 1px solid #ccc;
    background: #fff;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.9rem;
  }
  .filter.active {
    background: #1a1a1a;
    color: #fff;
    border-color: #1a1a1a;
  }
  /* tag filter — 次要欄，視覺上比分類 chip 再淡一階 */
  .tagFilters,
  .typeFilters,
  .stageFilters {
    flex-basis: 100%;
    align-items: center;
    gap: 0.3rem;
  }
  .tagLabel {
    color: #6b7280;
    font-size: 0.85rem;
    margin-right: 0.2rem;
  }
  .filter-tag {
    padding: 0.35rem 0.7rem;
    font-size: 0.82rem;
    color: #4b5563;
  }
  .filter-tag.active {
    background: #236447;
    color: #fff;
    border-color: #236447;
  }
  /* v2.74: 屬性篩選 chip — 帶能量色 dot */
  .filter-type {
    padding: 0.35rem 0.6rem;
    font-size: 0.82rem;
    color: #4b5563;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }
  .filter-type.active {
    background: var(--type-bg, #236447);
    color: var(--type-fg, #fff);   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */
    border-color: var(--type-bg, #236447);
  }
  .filter-type.active .typeChip {
    background: rgba(255,255,255,0.35) !important;
  }
  .typeChip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.3em;
    height: 1.3em;
    border-radius: 50%;
    color: #fff;
    font-size: 0.72rem;
    font-weight: 700;
    text-shadow: 0 1px 1px rgba(0,0,0,0.3);
    flex-shrink: 0;
  }
  /* v2.74: 階段篩選 chip */
  .filter-stage {
    font-size: 0.8rem;
    padding: 0.2rem 0.5rem;
  }
  .filter-stage.active {
    background: #236447;
    color: #fff;
    border-color: #236447;
  }

  .filter-mark {
    font-size: 0.8rem;
    padding: 0.2rem 0.5rem;
  }
  .filter-mark.active {
    background: #236447;
    color: #fff;
    border-color: #236447;
  }

  /* v6.118 增量渲染的哨兵列（捲到這裡自動載下一批） */
  .moreSentinel {
    grid-column: 1 / -1;
    padding: 1.2rem 0 2rem;
    text-align: center;
    color: #778;
    font-size: 0.85rem;
  }
  .grid {
    max-width: 1200px;
    margin: 0 auto 3rem;
    padding: 0 1rem;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 0.75rem;
  }
  .cardBtn {
    display: flex;
    flex-direction: column;
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    overflow: hidden;
    padding: 0;
    cursor: pointer;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
    transition: transform 0.08s, box-shadow 0.08s;
  }
  .cardBtn:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
  .cardBtn img {
    width: 100%;
    aspect-ratio: 0.71;
    object-fit: cover;
    background: #eee;
  }
  .cardLabel {
    display: flex;
    flex-direction: column;
    padding: 0.35rem 0.5rem;
    font-size: 0.75rem;
    text-align: left;
  }
  .cardLabel .num {
    color: #888;
    font-variant-numeric: tabular-nums;
  }
  /* Set-code prefix shown on each card tile in ALL mode */
  .setPrefix {
    display: inline-block;
    padding: 0 0.3em;
    margin-right: 0.15em;
    background: #e0e7ff;
    color: #4338ca;
    border-radius: 3px;
    font-weight: 600;
    font-size: 0.95em;
  }
  .cardLabel .name {
    font-weight: 500;
    color: #1a1a1a;
  }

  /* Modal */
  .modal {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 1rem;
    padding-top: calc(var(--safe-top, 0px) + 1rem);
    padding-bottom: calc(var(--safe-bottom, 0px) + 1rem);   /* ⭐v6.598（審查 P3-2）下方也讓開 iPhone 底部橫條 */
    z-index: 100;
  }
  .modalInner {
    background: #fff;
    border-radius: 12px;
    max-width: 1170px;
    width: 100%;
    max-height: calc(100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem - 3rem);   /* iOS 15.4 以前不認 dvh 的備援（同樣扣掉內距，複審 P3-b） */
    max-height: calc(100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem - 3rem);   /* ⭐v6.598 扣掉遮罩上下 1rem 與自己的上下內距 1.5rem（content-box；不改 border-box 以免桌機變窄） */
    margin: auto;
    overflow-y: auto;
    overflow-x: hidden; /* v4.999: 明確阻擋水平 scrollbar — modal-nav transform 在某些瀏覽器仍算進 overflow extent */
    overscroll-behavior: contain; /* ⭐v6.457 捲到底不把整頁帶走（桌機滾輪／手機手指都是） */
    position: relative;
    padding: 1.5rem;
    font-family: system-ui, 'Microsoft JhengHei', sans-serif;
  }
  /* v4.989: 卡牌資料庫 modal 左右導航 + 同名變體 counter */
  /* v4.998: 改用 transform 偏移 — 不影響 parent overflow extent，消除水平 scrollbar */
  .modal-nav {
    position: absolute;
    top: 50%;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    /* ⚠v6.044 修配色 bug：.modalInner 是白底(#fff)，但這裡原本沿用對戰頁的深色主題
       配色（淺藍字 #cce0ff ＋ 近乎透明的白底），在白底上幾乎看不見，玩家找不到左右
       切換鈕。改用 decks 頁同功能已在用的淺色配色。 */
    /* ⭐⭐ v6.303 站長交辦：箭頭會擋住後面的文字／數值 ⇒ **照抄牌組編輯器 .pv-nav 那一套**
       （decks/+page.svelte v5.798 就是為了同一個理由半透明化的）。
       深藍字 #2a4a78 ＋ 白色光暈 text-shadow 在白底上仍然清楚，不會回到 v6.044 修掉的
       「看不見」問題；hover 才加深底色給回饋。尺寸／位置逐字未動 ⇒ 零位移。 */
    border: 1px solid rgba(201, 210, 224, 0.55);
    background: rgba(255, 255, 255, 0.18);
    color: #2a4a78;
    text-shadow: 0 1px 2px rgba(255, 255, 255, 0.85), 0 0 3px rgba(255, 255, 255, 0.7);
    font-size: 1.6rem;
    font-weight: 700;
    cursor: pointer;
    z-index: 5;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    line-height: 1;
  }
  .modal-nav:hover { background: rgba(231, 238, 248, 0.6); }
  /* v5.000: button 完整放 modal 內側 16px，避免被 overflow-x: hidden 切掉 */
  .modal-nav-prev { left: 16px; transform: translateY(-50%); }
  .modal-nav-next { right: 16px; transform: translateY(-50%); }
  .modal-variant-counter {
    position: absolute;
    top: 0.6rem;
    left: 50%;
    transform: translateX(-50%);
    font-size: 0.78rem;
    color: #aaccee;
    background: rgba(74, 122, 181, 0.18);
    border: 1px solid #5a7aaa;
    border-radius: 999px;
    padding: 0.2rem 0.7rem;
    z-index: 4;
    white-space: nowrap;
  }
  @media (max-width: 600px) {
    /* v4.998: 手機板維持 modal 內側放置（按鈕完整顯示在 modal 內）*/
    .modal-nav-prev { left: 0.3rem; transform: translateY(-50%); }
    .modal-nav-next { right: 0.3rem; transform: translateY(-50%); }
    .modal-nav { width: 36px; height: 36px; font-size: 1.4rem; }
  }

  /* ⭐v6.598 手機全面檢查（站長 2026-10-24）：①內容很長往下捲時，✕ 原本跟著捲走（捲到一半會停在狀態列底下按不到）⇒ 改成 sticky，一直固定在視窗右上角；
     ②視窗是 content-box，上下內距加在 max-height 外面 ⇒ 底部跑進 iPhone 底部橫條底下 ⇒ dvh 那一行把內距一起扣掉。 */
  .close {
    position: sticky;
    top: -0.5rem;   /* sticky 的上限是內容框（內距 1.5rem 以內）⇒ 用負值才回到原本 top:1rem 的位置（審查 P3-1） */
    margin: -0.5rem -0.5rem -2.3rem auto;   /* 不佔版面高度（-2.8rem＋0.5rem 上移），右邊與原本 right:1rem 相同 */
    width: 2.8rem;
    height: 2.8rem;
    background: rgba(255, 255, 255, 0.9);
    border-radius: 50%;
    border: none;
    font-size: 1.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: #333;
    z-index: 10;
    box-shadow: 0 2px 6px rgba(0,0,0,0.2);
  }
  .close:hover {
    background: #fff;
    color: #000;
  }
  .detailGrid {
    display: grid;
    grid-template-columns: minmax(260px, 338px) 1fr;
    gap: 1.9rem;
  }
  @media (max-width: 640px) {
    .detailGrid {
      grid-template-columns: 1fr;
    }
  }
  /* Clickable card image in modal */
  .detailImgBtn {
    position: relative;
    display: block;
    background: none;
    border: none;
    padding: 0;
    cursor: zoom-in;
    width: 100%;
    border-radius: 8px;
    overflow: hidden;
  }
  .detailImgBtn:hover .zoomHint {
    opacity: 1;
  }
  .zoomHint {
    position: absolute;
    bottom: 0.4rem;
    right: 0.4rem;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 1rem;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    transition: opacity 0.15s;
    pointer-events: none;
  }
  .detailImg {
    width: 100%;
    border-radius: 8px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    display: block;
  }

  /* Lightbox */
  .lightboxOverlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.88);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 200;
    cursor: zoom-out;
    padding: 1rem;
    /* ⭐v6.598 手機全面檢查：卡圖放大時上下讓開狀態列／底部橫條（iPhone 加到主畫面時，原本卡圖上緣會跑進狀態列底下） */
    padding-top: calc(var(--safe-top, 0px) + 1rem);
    padding-bottom: calc(var(--safe-bottom, 0px) + 1rem);
  }
  .lightboxImg {
    max-width: min(600px, 95vw);
    max-height: 92vh;
    max-height: calc(100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem);
    object-fit: contain;
    border-radius: 12px;
    box-shadow: 0 8px 40px rgba(0, 0, 0, 0.6);
    cursor: default;
  }
  .lightboxClose {
    position: absolute;
    top: 4rem;
    top: calc(var(--safe-top, 0px) + 1.5rem);
    right: 1.5rem;
    background: rgba(255, 255, 255, 0.15);
    border: none;
    color: #fff;
    font-size: 2rem;
    line-height: 1;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .lightboxClose:hover {
    background: rgba(255, 255, 255, 0.3);
  }
  .detailInfo h2 {
    margin: 0 0 0.25rem;
    font-size: 1.95rem;
  }
  .tag {
    color: #666;
    margin: 0 0 0.5rem;
    font-size: 1.15rem;
  }
  .evo {
    color: #666;
    font-size: 1.15rem;
    margin: 0.25rem 0 0.75rem;
  }
  /* v4.988: 進化鏈視覺化 */
  .pv-evo-chain { margin: 0.6rem 0 0.4rem; padding: 0.55rem 0.7rem; background: rgba(74, 122, 181, 0.08); border-left: 3px solid #4a7ab5; border-radius: 4px; }
  .pv-evo-chain-label { display: inline-block; font-size: 0.78rem; font-weight: 700; color: #aaccee; margin-bottom: 0.3rem; }
  .pv-evo-chain-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
  .evo-stage-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.2rem; }
  .evo-arrow { color: #99aacc; font-weight: 600; }
  .evo-or { color: #99aacc; }
  .evo-card-link {
    /* ⚠同上：白底 modal 內不可用深色主題的淺藍字，對比度過低 */
    border: 1px solid #c9d2e0;
    background: #fff;
    color: #2a4a78;
    border-radius: 4px;
    padding: 0.18rem 0.55rem;
    font-size: 0.85rem;
    cursor: pointer;
    font: inherit;
    transition: background 0.12s;
  }
  .evo-card-link:hover { background: #eef3fa; border-color: #9fb4d0; }
  .evo-card-link.current { background: #4a7ab5; color: #fff; border-color: #4a7ab5; cursor: default; }

  .tagChips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin: 0.25rem 0 0.75rem;
  }
  .tagChip {
    display: inline-block;
    padding: 0.15rem 0.5rem;
    background: #eef2ff;
    color: #4338ca;
    border-radius: 10px;
    font-size: 1.05rem;
    font-weight: 500;
  }
  .detailInfo h3 {
    font-size: 1.25rem;
    margin: 1rem 0 0.4rem;
    color: #333;
  }
  .skill {
    margin-bottom: 0.6rem;
    padding: 0.5rem 0.75rem;
    background: #fafafa;
    border-left: 3px solid #ddd;
    border-radius: 4px;
  }
  .skillHead {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .skillName {
    font-weight: 600;
    font-size: 1.15rem;
  }
  .abilityLabel {
    font-size: 1.05rem;
    padding: 0.1rem 0.4rem;
    background: #e04a2f;
    color: #fff;
    border-radius: 3px;
  }
  .damage {
    margin-left: auto;
    font-weight: 700;
    font-size: 1.2rem;
    font-variant-numeric: tabular-nums;
  }
  .skillEffect,
  .rules {
    margin: 0.4rem 0 0;
    font-size: 1.15rem;
    color: #333;
    line-height: 1.6;
    white-space: pre-wrap;
  }
  .cost {
    display: inline-flex;
    gap: 0.15rem;
  }
  .energyDot,
  .energy {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.4em;
    height: 1.4em;
    border-radius: 50%;
    color: #fff;
    font-size: 1rem;
    font-weight: 700;
    text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
  }
  .energyDot.small {
    width: 1.1em;
    height: 1.1em;
    font-size: 0.9rem;
  }
  .stats {
    display: flex;
    gap: 1.25rem;
    flex-wrap: wrap;
    margin-top: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid #eee;
    font-size: 1.15rem;
  }
  .stats div {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }
  .stats strong {
    color: #555;
    font-weight: 500;
  }
  .foot {
    margin-top: 1rem;
    padding-top: 0.75rem;
    border-top: 1px solid #eee;
    font-size: 1.05rem;
    color: #888;
  }
  /* v2.184: 顯示出自卡包中文名稱（⭐v6.617 起改用 SetSourceCard 元件，原本的 .footSet 樣式已移除） */
  /* ⭐v6.483 單卡頁連結＋複製連結 */
  .footLinks { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; margin: 0.6rem 0 0; font-size: 0.95rem; }
  .cardPageLink { font-weight: 700; color: #2563eb; text-decoration: none; }
  .cardPageLink:hover { text-decoration: underline; }
  .copyLinkBtn { padding: 0.3rem 0.8rem; border-radius: 999px; border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; font-size: 0.9rem; cursor: pointer; }
  /* v4.492 手機 RWD：縮小 filter button 尺寸，配合 .filters flex-wrap，
     讓更多 chip 能在一行內容納，減少換行佔用垂直空間。 */
  @media (max-width: 600px) {
    .filter { padding: 0.35rem 0.55rem; font-size: 0.78rem; }
    .filter-tag, .filter-type, .filter-stage, .filter-mark { padding: 0.28rem 0.5rem; font-size: 0.74rem; }
    .typeChip { padding: 0.05rem 0.3rem; font-size: 0.74rem; }

    /* ⭐v6.044 手機密度：Wilson 回報「每個按鈕圖案都太大，要翻很累」。
       成因是欄寬用 minmax 固定下限 —— 手機扣掉 padding 只剩約 343px：
         卡包列表 minmax(180px) → 一列只放得下 **1 個**，40 個卡包要滑 40 張全寬大圖；
         卡片牆   minmax(140px) → 一列只有 **2 張**。
       改為明確指定欄數，翻動距離直接砍半以上。桌機完全不受影響。 */
    .setGrid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
    .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; padding: 0 0.6rem; }
    /* 3 欄後卡名會太擠，縮字避免長卡名把卡片撐高、破壞對齊。
       ⚠class 名是 `cardLabel`（駝峰）不是 card-label —— 寫錯不會報錯、只會靜默失效，
         唯一的偵測管道是 svelte 的 unused CSS selector 警告。 */
    .cardLabel { font-size: 0.68rem; line-height: 1.25; }
    .cardLabel .num { font-size: 0.64rem; }
    /* ⚠content-visibility：讓瀏覽器跳過畫面外卡片的排版成本（本頁 H/I/J 共 4040 張，
       ALL 模式一次 render 全部 DOM）。純 CSS、零行為變更；不支援的瀏覽器等於沒加。 */
    .cardBtn { content-visibility: auto; contain-intrinsic-size: auto 210px; }
  }
  /* >>> v6439-cards-mobile */
  /* ══════════════════════════════════════════════════════════════════════════
     ⭐⭐⭐ v6.439 手機版卡牌資料庫：①不再左右滑動 ②「一般搜尋」不再超出畫面 ③聚焦不放大
     ──────────────────────────────────────────────────────────────────────────
     站長回報（2026-09-29，手機截圖）：卡包頁可以左右滑動，「一般搜尋」下拉選單超出畫面右緣。
     實測（Playwright，寬 320／375／390／430）：整頁唯一超出視窗的就是搜尋列 ——
     `.modeSelect` 右緣固定落在 435px，scrollWidth＝435 ＞ 視窗寬 ⇒ 整頁可以左右拖。
     根因三個疊加：
       ・`.searchRow` 寫死 `min-width: 320px`，再加 .controls 左右 padding 1rem ⇒ 320 寬的手機本身就放不下；
       ・`input[type='search']` 寫死 `min-width: 240px`；
       ・`<select>` 的寬度＝最長選項「關鍵字（搜尋招式）」，而 flex 子項的自動最小寬度是 min-content，縮不下來。
     做法**比照牌組編輯器 v6.213**（/decks 同一個搜尋列＋下拉的組合）：會收縮的 flex 子項補 `min-width: 0`，
     下拉給上限讓它截斷顯示，手機上會聚焦的控制項字級提到 16px（iOS 聚焦 <16px 會自動放大，放大後又能左右拖）。
     ⚠ 用 `px` 不用 `rem`：iOS 的門檻是寫死的 16 CSS px。
     ⚠ 這一塊只在 ≤600px 生效 ⇒ 桌機一個像素都不會變；放在樣式區塊最尾端是刻意的
       （同權重時後出現者勝，放前面會被上方 `.searchRow`／`input[type='search']` 的宣告蓋掉而靜默失效）。
     守衛：scripts/test-v6439-cards-mobile-no-hscroll.mjs（含 Playwright 實量 scrollWidth）。
     ══════════════════════════════════════════════════════════════════════════ */
  @media (max-width: 600px) {
    .searchRow { min-width: 0; flex: 1 1 100%; }
    input[type='search'] { min-width: 0; flex: 1 1 auto; }
    .modeSelect { min-width: 0; flex: 0 1 auto; max-width: 40%; }
    input[type='search'],
    .modeSelect { font-size: 16px; }
    /* >>> v6497-mobile-filter-css */
    /* ⭐v6.497 手機篩選收合鈕（按鈕只在 ≤600px 渲染，見 $lib/mobile-filters）：滿寬、44px 高（觸控目標） */
    .filterToggle {
      flex: 1 1 100%; min-height: 44px; box-sizing: border-box;
      border: 1px solid #ccc; border-radius: 8px; background: #fff; color: #333;
      font: inherit; font-size: 0.95rem; font-weight: 600; cursor: pointer;
    }
    .filterToggle.hasActive { border-color: #236447; color: #236447; background: #e4f0e9; }
    /* 展開後的篩選鈕至少 36px 高（原本約 27～30px，站長手機清單第 5 項） */
    .filter { min-height: 36px; display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; }
    /* 一排三張時卡號／卡名放大（原本 9.7px／10.9px，站長手機清單第 4 項）；長卡名最多兩行 */
    .cardLabel { font-size: 12.5px; line-height: 1.3; }
    .cardLabel .num { font-size: 12px; }
    .cardLabel .name { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
    /* <<< v6497-mobile-filter-css */
  }
  /* <<< v6439-cards-mobile */

  /* >>> v6475-desktop-theme */
  /* ══ v6.475 網頁版（≥1024px）：淺色／深色主題＋版面優化 ══════════════════════════════
     站長：「深色和淺色主題只影響第一個頁面」「除了首頁以外的選項應該也要可以優化」。
     ・顏色一律讀 layout 的 --ui-* 色票（淺色＝:root、深色＝html[data-theme='dark']）；整頁底色由 layout 依
       THEMED_ROUTES 掛 data-ui-themed 處理（$lib/site-theme.ts）。
     ・只在 min-width:1024px ⇒ 手機與平板直向一個像素都不變（上方原本的樣式一個字都沒改）。
     ・網頁版有全站頂端列 ⇒「← 首頁」收起（「← 卡包列表」保留：那是回上一層，不是回首頁）。 */
  @media (min-width: 1024px) {
    header, .markSection, .controls, .grid, .moreSentinel { color: var(--ui-text); }
    header {
      margin: 24px auto 20px;
      padding: 20px 24px;
      background: var(--ui-hero-bg);
      border: 1px solid var(--ui-border);
      border-radius: 16px;
      box-shadow: var(--ui-shadow);
      max-width: 1200px;
      box-sizing: border-box;   /* 與下方卡包格線（1200 寬、左右 1rem 內距）的內容邊緣對齊 */
    }
    .back { color: var(--ui-link); }
    .back:hover { color: var(--ui-text); }
    .back[href$="/"] { display: none; }
    h1 { color: var(--ui-text); font-size: 1.75rem; }
    .setTitleName, .meta, .hint { color: var(--ui-text-muted); }

    /* 卡包列表 */
    .markHeader { color: var(--ui-text); font-weight: 700; }
    .setGrid { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 18px; }
    .setTile {
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 14px;
      box-shadow: var(--ui-shadow);
      color: var(--ui-text);
      transition: transform 0.14s ease, box-shadow 0.14s ease, border-color 0.14s ease;
    }
    .setTile:hover { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
    .setTile img { background: var(--ui-bg-sunken); border-radius: 8px; }
    .setCode, .setCount, .setDate { color: var(--ui-text-muted); }
    .setTileAll {
      background:
        linear-gradient(var(--ui-bg-elev), var(--ui-bg-elev)) padding-box,
        linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box;
      border: 2px solid transparent;
    }
    .setTileAll .setCode { color: var(--ui-violet); }   /* ⭐v6.512 原 #8b5cf6 在深色底只有 2.3、淺色底 3.7 */

    /* 卡片列表：搜尋與篩選收進一張面板 */
    .controls {
      margin: 0 auto 20px;
      max-width: 1200px;
      box-sizing: border-box;
      padding: 16px 20px;
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 16px;
      box-shadow: var(--ui-shadow);
    }
    input[type='search'], .modeSelect {
      background: var(--ui-input-bg);
      color: var(--ui-text);
      border-color: var(--ui-border);
    }
    input[type='search']:focus, .modeSelect:focus { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
    .modeSelect.keyword { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .modeSelect:hover:not(.keyword) { background: var(--ui-bg-sunken); }
    .filter {
      background: var(--ui-bg-elev);
      color: var(--ui-text);
      border-color: var(--ui-border);
      border-radius: 999px;
      transition: background-color 0.12s, border-color 0.12s;
    }
    .filter:hover:not(.active) { border-color: var(--ui-accent); }
    .filter.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .filter-tag, .filter-type { color: var(--ui-text); }
    .filter-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    .filter-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }
    .filter-stage { border-color: var(--ui-border); }
    .filter-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    .filter-mark { border-color: var(--ui-border); }
    .filter-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    .tagLabel { color: var(--ui-text-muted); }

    .grid { gap: 16px; }
    .cardBtn {
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 12px;
      box-shadow: var(--ui-shadow);
    }
    .cardBtn:hover { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
    /* ⭐v6.480（站長：「依你的建議處理」第 6 項）滑鼠停在卡上 0.25 秒後放大 1.2 倍，不用點開就看得清卡面。
       ⚠ 1.2 倍：1024 寬時最左／最右一欄外擴約 15px，小於格線左右各 1rem 的內距 ⇒ 不會冒出橫向捲軸。
       ⚠ 只有滑鼠停住才放大（transition-delay），快速掃過不會一直閃。 */
    .cardBtn { position: relative; transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease; }
    .cardBtn:hover { z-index: 3; transform: scale(1.2); transition-delay: 0.25s; }
    .cardBtn img { background: var(--ui-bg-sunken); }
    .cardLabel .num { color: var(--ui-text-muted); }
    .cardLabel .name { color: var(--ui-text); }
    .setPrefix { background: var(--ui-accent-soft); color: var(--ui-link); }
    .moreSentinel { color: var(--ui-text-muted); }

    /* 卡片詳情視窗 */
    .modalInner { background: var(--ui-bg-elev); color: var(--ui-text); border: 1px solid var(--ui-border); }
    .close { background: var(--ui-bg-sunken); color: var(--ui-text); }
    .close:hover { background: var(--ui-accent-soft); color: var(--ui-text); }
    .modal-nav { color: var(--ui-text); }
    .modal-nav:hover { background: rgba(61, 187, 122, 0.22); }
    .modal-variant-counter { color: var(--ui-link); background: var(--ui-accent-soft); border-color: var(--ui-border); }
    .detailInfo h2, .detailInfo h3 { color: var(--ui-text); }
    .tag, .evo, .stats strong, .foot { color: var(--ui-text-muted); }
    .rules, .skillEffect { color: var(--ui-text); }   /* ⭐v6.512 招式／特性說明原本寫死 #333，深色主題看不見 */
    .pv-evo-chain { background: var(--ui-accent-soft); border-left-color: var(--ui-accent); }
    .pv-evo-chain-label { color: var(--ui-link); }
    .evo-arrow, .evo-or { color: var(--ui-text-muted); }
    .evo-card-link { background: var(--ui-bg-elev); color: var(--ui-link); border-color: var(--ui-border); }
    .evo-card-link:hover { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
    .evo-card-link.current { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .tagChip { background: var(--ui-accent-soft); color: var(--ui-link); }
    .skill { background: var(--ui-bg-sunken); border-left-color: var(--ui-accent); }
    .stats, .foot { border-top-color: var(--ui-border); }
    .cardPageLink { color: var(--ui-link); }   /* ⭐v6.483 */
    .copyLinkBtn { background: var(--ui-bg-sunken); color: var(--ui-text); border-color: var(--ui-border); }
  }
  @media (min-width: 1024px) and (prefers-reduced-motion: reduce) {
    .setTile, .setTile:hover, .filter { transition: none; transform: none; }
    .cardBtn, .cardBtn:hover { transition: none; transform: none; }   /* ⭐v6.480 減少動態：不放大 */
  }
  /* <<< v6475-desktop-theme */
  /* ⭐v6.468（全站 audit）：「← 首頁」只有 16～21px 高，手機上很難點。用 padding＋等量負 margin 放大可點範圍，
     版面位置一點都不動（純文字連結、沒有底色或框線 ⇒ 桌機看起來也完全一樣）。
     ⚠ 刻意不包 @media：本頁的 @media 數量有守衛在釘（手機／桌機不靠斷點切版），而這條在桌機也無害。 */
  .back { display: inline-block; padding: 10px 8px; margin: -10px -8px; }
  /* >>> v6498-mobile-dark */
  /* ⭐v6.504 全站版面統一（站長選「以電腦版現有綠色系為基準」）：本區塊的條件從「手機＋深色」放寬成「手機（不分深淺）」，
     前綴 :global(html:not([data-ui-wide])) ⇒ 手機淺色也改讀同一套 --ui-* 色票，與網頁版淺色一致。下方 v6.498 的原說明保留作歷史紀錄。 */
  /* ⭐v6.498 手機／平板深色主題（站長手機清單第 6 項：深色主題原本只有網頁版 ≥1024px）。
     ・條件：<html data-theme='dark'> 且不是網頁版（沒有 data-ui-wide）⇒ 手機淺色（預設）一個像素都不變，網頁版也不變。
     ・內容：本頁網頁版主題區塊（min-width:1024px）裡「只跟顏色有關」的宣告，原樣換成上面的條件（線寬、版面、尺寸一律不帶）；
       框線簡寫只取顏色（border-color），不會替手機版多出原本沒有的框。顏色讀 layout 的 --ui-* 深色色票。
     ・不用 @media（本頁的 @media 數量／桌機 CSS 指紋有守衛在釘）。 */
  :global(html:not([data-ui-wide])) .markSection,
  :global(html:not([data-ui-wide])) .controls,
  :global(html:not([data-ui-wide])) .grid,
  :global(html:not([data-ui-wide])) .moreSentinel { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) header { background: var(--ui-hero-bg); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .back { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .back:hover { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) h1 { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .setTitleName,
  :global(html:not([data-ui-wide])) .meta,
  :global(html:not([data-ui-wide])) .hint { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .markHeader { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .setTile { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .setTile:hover { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
  :global(html:not([data-ui-wide])) .setTile img { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .setCode,
  :global(html:not([data-ui-wide])) .setCount,
  :global(html:not([data-ui-wide])) .setDate { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .setTileAll { background: linear-gradient(var(--ui-bg-elev), var(--ui-bg-elev)) padding-box,
        linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box; border-color: transparent; }
  :global(html:not([data-ui-wide])) .setTileAll .setCode { color: var(--ui-violet); }   /* ⭐v6.512 */
  :global(html:not([data-ui-wide])) .controls { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) input[type='search'],
  :global(html:not([data-ui-wide])) .modeSelect { background: var(--ui-input-bg); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .modeSelect.keyword { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .modeSelect:hover:not(.keyword) { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .filter { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .filter:hover:not(.active) { border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .filter.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .filter-tag,
  :global(html:not([data-ui-wide])) .filter-type { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .filter-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) .filter-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }
  :global(html:not([data-ui-wide])) .filter-stage { border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .filter-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) .filter-mark { border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .filter-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) .tagLabel { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .cardBtn { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .cardBtn:hover { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
  :global(html:not([data-ui-wide])) .cardBtn img { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .cardLabel .num { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .cardLabel .name { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .setPrefix { background: var(--ui-accent-soft); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .moreSentinel { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .modalInner { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .close { background: var(--ui-bg-sunken); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .close:hover { background: var(--ui-accent-soft); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .modal-nav { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .modal-nav:hover { background: rgba(61, 187, 122, 0.22); }
  :global(html:not([data-ui-wide])) .modal-variant-counter { color: var(--ui-link); background: var(--ui-accent-soft); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .detailInfo h2,
  :global(html:not([data-ui-wide])) .detailInfo h3 { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .tag,
  :global(html:not([data-ui-wide])) .evo,
  :global(html:not([data-ui-wide])) .stats strong,
  :global(html:not([data-ui-wide])) .foot { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .rules,
  :global(html:not([data-ui-wide])) .skillEffect { color: var(--ui-text); }   /* ⭐v6.512 */
  :global(html:not([data-ui-wide])) .pv-evo-chain { background: var(--ui-accent-soft); border-left-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .pv-evo-chain-label { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .evo-arrow,
  :global(html:not([data-ui-wide])) .evo-or { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .evo-card-link { background: var(--ui-bg-elev); color: var(--ui-link); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .evo-card-link:hover { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .evo-card-link.current { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .tagChip { background: var(--ui-accent-soft); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .skill { background: var(--ui-bg-sunken); border-left-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .stats,
  :global(html:not([data-ui-wide])) .foot { border-top-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .cardPageLink { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .copyLinkBtn { background: var(--ui-bg-sunken); color: var(--ui-text); border-color: var(--ui-border); }
  /* 手機專用元件（網頁版沒有，所以上面抽不到）：篩選收合鈕 */
  :global(html:not([data-ui-wide])) .filterToggle { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .filterToggle.hasActive { background: var(--ui-accent-soft); color: var(--ui-link); border-color: var(--ui-accent); }
  /* <<< v6498-mobile-dark */
  /* >>> v6504-unify */
  /* ⭐v6.504 全站版面統一（站長：「每個功能都是在不同次更新做的…看能不能把每個功能的排版、色調都弄得一致」；
     選定「以電腦版現有綠色系為基準」「手機拿掉 ← 首頁」）。手機（沒有 data-ui-wide）專用：
     ・頁首改成與網頁版同一種卡片（漸層底、框線、圓角、陰影），字級縮小；「← 首頁」收起（底部導覽列已有）。
     ・「← 卡包列表」保留（回上一層，不是回首頁）。不用 @media（本頁 @media 數量有守衛）。 */
  :global(html:not([data-ui-wide])) header {
    margin: calc(12px + var(--safe-top, 0px)) 12px 14px;
    padding: 14px 16px;
    border: 1px solid var(--ui-border);
    border-radius: 14px;
    box-shadow: var(--ui-shadow);
    box-sizing: border-box;
  }
  :global(html:not([data-ui-wide])) .back[href$="/"] { display: none; }
  :global(html:not([data-ui-wide])) h1 { font-size: 1.3rem; margin: 0.1rem 0 0.25rem; }
  /* ⭐v6.506 全站版面統一 第 3 步：卡片視窗的「單卡頁」連結改用主題連結色（原本藍色）——所有寬度 */
  :global(html) .cardPageLink { color: var(--ui-link); }
  /* ⭐v6.507 全站頁首統一：本頁內容不在有內距的容器裡 ⇒ 頁首卡片的外距由本頁補（沿用 v6.504 本頁頁首的外距：
     網頁版與下方 1200px 卡包格線同寬置中；手機左右各 12px、頂端讓出瀏海安全區）。類別重複兩次以蓋過元件的預設外距。 */
  :global(html[data-ui-wide]) :global(.ph.cards-ph.cards-ph) { max-width: 1200px; margin: 24px auto 20px; }
  :global(html:not([data-ui-wide])) :global(.ph.cards-ph.cards-ph) { margin: calc(12px + var(--safe-top, 0px)) 12px 14px; }
  /* <<< v6504-unify */

  /* >>> v6656-aligned-filter-rows */
  .controls { gap: .65rem; --card-filter-label-width: 4.75rem; }
  .controls .filters.filter-row { display: grid; grid-template-columns: var(--card-filter-label-width) minmax(0, 1fr); flex: 0 0 100%; gap: .4rem; align-items: start; min-width: 0; }
  .controls .filter-row .tagLabel { margin: 0; font-size: .8rem; line-height: 36px; white-space: nowrap; }
  .controls .filter-options { display: flex; flex-wrap: wrap; gap: .35rem; min-width: 0; }
  .controls .filter-options .filter { min-height: 36px; min-width: 36px; box-sizing: border-box; }
  /* <<< v6656-aligned-filter-rows */
</style>
