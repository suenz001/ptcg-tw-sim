<script lang="ts">
  // >>> v6656-trait-filter-imports
  import TraitFilters from '$lib/cards/TraitFilters.svelte';
  import { matchesCardTraits, type RarityFilter, type AbilityFilter } from '$lib/cards/trait-filter';
  // <<< v6656-trait-filter-imports
  // >>> v6636-cost-filter-imports
  import CostFilters from '$lib/cards/CostFilters.svelte';
  import { matchesPrintedCosts, printedCostOptions } from '$lib/cards/cost-filter';
  // <<< v6636-cost-filter-imports
  import { compileCardQuery, cardSearchFields, SEARCH_SYNTAX_HINT } from '$lib/cards/search-query';   // ⭐v6.481 搜尋語法（兩頁共用）
  import { MediaQuery } from 'svelte/reactivity';
  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一
  import AccountBar from '$lib/ui/AccountBar.svelte';
  import { registerAccountPage } from '$lib/account/account-store';
  import { MOBILE_FILTER_QUERY, countActiveFilters, filterToggleLabel } from '$lib/mobile-filters';   // ⭐v6.497 手機篩選收合
  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）
  import { deckSortDrag, moveIdTo } from '$lib/deck-sort-drag';   // ⭐v6.460 牌組拖曳排序（唯一來源）
  import { onMount } from 'svelte';
  import { base } from '$app/paths';
  import type { Card, EnergyType } from '$lib/cards/types';
  import { retryImg } from '$lib/img-retry';
  import OpeningHandSim from '$lib/decks/OpeningHandSim.svelte';
  import DeckNotes from '$lib/decks/DeckNotes.svelte';   // ⭐v6.486 牌組備註欄（獨立元件、自己的樣式）   // ⭐v6.485 🎲 測抽（獨立元件、自己的樣式）
  import { cardThumb } from '$lib/cards/thumb'; // v6.464 小尺寸顯示改用縮圖（失敗由 retryImg 立刻退回官方原圖）
  import { getEvolutionChainNames, getEvolutionChainGrouped } from '$lib/cards/evolutionChain';
  import { isMegaExCard } from '$lib/game/selection-filter'; // v6.210：Mega ex 判定收斂中央述詞
  import { ENERGY_LABEL, ENERGY_COLOR, ENERGY_TEXT_COLOR } from '$lib/cards/energy';   // ⭐v6.512 屬性色塊上的字色
  import { loadAllSets, loadIndex, buildCardIndex } from '$lib/cards/pool';
  // ⭐ v6.194 下架卡：全站唯一述詞。牌池(pool)＝玩家「可以挑的卡」，
  //   poolById＝「畫得出來的卡」——**兩者刻意不同**，見下方 onMount 的註解。
  import { filterPlayerSelectable, resolvePlayerFacingCardId } from '$lib/cards/visibility';
  import { buildPrintingIndex, findPrinting, firstPrintingCard, otherPrintingLabels } from '$lib/cards/printing';   // ⭐v6.739 同一印刷對應哪張卡：全站唯一判準
  import {
    loadDecks,
    saveDecksChecked,
    upsertDeckChecked,
    deleteDeckChecked,
    newDeck,
    sortDecks
  } from '$lib/decks/storage';
  // >>> v6602-managed-presets
  import { PRESET_DECKS as BUILTIN_PRESET_DECKS } from '$lib/decks/presets';
  import PresetCatalog from '$lib/decks/PresetCatalog.svelte';
  let PRESET_DECKS = $state<Deck[]>(import.meta.env.VITE_ORACLE_API_URL ? [] : BUILTIN_PRESET_DECKS);
  const PRESET_IDS = $derived(new Set([...BUILTIN_PRESET_DECKS.map(d => d.id), ...PRESET_DECKS.map(d => d.id)]));
  // <<< v6602-managed-presets
  import { buildDeckSheetModel, deckSheetHtml } from '$lib/decks/deck-sheet';   // ⭐v6.559 匯出套牌構築表（道館賽報名用）
  import type { Deck } from '$lib/decks/types';
  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';   // ⭐v6.599 牌組先後攻偏好（唯一判準）
  import DeckToolRow from '$lib/decks/DeckToolRow.svelte';   // ⭐v6.755
  import DeckCoinPref from '$lib/decks/DeckCoinPref.svelte';      // ⭐v6.599 先後攻偏好選單（獨立元件、自己的樣式）
  import { downloadDeckImage, renderDeckImage } from '$lib/decks/deck-image';
  import { compareDeckCards } from '$lib/decks/deck-order';   // ⭐v6.594 牌組卡片順序（與牌組公布欄共用）
  import { validateDeck, maxCopies, isBasicEnergy, isStandardReprintLegal, isAceSpec, aceSpecCount, sameNameTotal, remainingCapacity, sameNameKey, isTwoCardStadium, twoCardStadiumPartnerCardId, twoCardStadiumSide } from '$lib/decks/validation';
  import { isCardMarkStandardLegal, filterDeckSelectable, getCardPolicy, DEFAULT_CARD_POLICY, ALL_REGULATION_MARKS } from '$lib/cards/regulation';
  // ⭐ v6.340：可選的標跟著後台政策走 ⇒ 這一頁也要載入政策（同一個分頁只會真的讀一次）
  import { loadCardPolicyOnce } from '$lib/cards/policy-loader';
  import { splitTwoCardStadiumEntries, mergeTwoCardStadiumEntries } from '$lib/decks/cardIdMigration';
  //   splitTwoCardStadiumEntries：匯入時攤成左右各半（v6.094）
  //   mergeTwoCardStadiumEntries：v6.101 匯出到官網前把右半併回官方 id（官網沒有右半的 id）
  import { syncDeckToCloud, removeDeckFromCloud, loadDecksFromCloud,
    checkCloudDecksRev, revBeforeFullPull, retryPendingDecksRevBump, recordCloudDecksRev, bumpCloudDecksRev, readLocalDecksRevUid, clearLocalDecksRev } from '$lib/decks/cloud';  // v6.273 讀取減量；⭐v6.711 rev 與牌組快照一致
  import {
    readDeckOwnership,
    writeDeckOwnership,
    hasDeckOwnershipRecord,
    readFavOwner,
    writeFavOwner,
    markAnonLocalEdit,
    markAnonLocalDelete,
    markMemberLocalEdit,
    markMemberCloudDeleteResult,
    planMemberDeckSync,
    finalizeOwnershipAfterSync,
    planFavoritesMigration,
    combineLocalSaveResults,
    isCrossAccountOwnership,
    isolateCrossAccountLocalStorage,
  } from '$lib/decks/member-sync';
  import { cloneDecks, reconcileDeckSync, favoritesEqual, createCloudTaskQueue } from '$lib/decks/sync-commit';
  import { readLocalRecovery, initializeLegacyAnonymousOwnership, markMemberCloudPushSucceeded } from '$lib/decks/member-sync';
  import DecksSyncBanner from '$lib/decks/DecksSyncBanner.svelte';
  // v6.267 套牌戰績：`/api/deck-stats` 的唯一出口（快取／防連點／哨兵判定都在裡面）
  import { fetchDeckStats, deckStatsHidden, deckStatsTournamentReady, type DeckStats } from '$lib/decks/deck-stats';
  import { loadFavorites, readLocalFavoriteSnapshot, saveFavoritesChecked, saveLocalFavoriteSnapshot, type LocalFavoriteSnapshot } from '$lib/decks/favorites';
  import { saveFavoritesToCloud, loadFavoritesFromCloud } from '$lib/decks/favoritesCloud';
  import { VERSION } from '$lib/version';
  import GoogleAuthButton from '$lib/auth/GoogleAuthButton.svelte';
  import { authUiState, createAuthGeneration, googleAuthBusy, googleAuthRevision } from '$lib/auth/google-auth';
  // ⭐v6.717 原生 alert／confirm／prompt 全部換成頁內視窗（佇列唯一一份；畫面由 +layout 掛）
  import { uiAlert, uiConfirm, uiPrompt } from '$lib/game/battle-dialog';
  import { auth } from '$lib/firebase';
  import {
    signInAnonymously,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    linkWithCredential,
    EmailAuthProvider,
    signOut,
    onAuthStateChanged,
    sendPasswordResetEmail,
    updatePassword,
    reauthenticateWithCredential,
    type User
  } from 'firebase/auth';

  // ── Data state ─────────────────────────────────────────────────────────
  let decks = $state<Deck[]>([]);
  let activeId = $state<string | null>(null);
  let pool = $state<Card[]>([]);
  let poolById = $state<Map<string, Card>>(new Map());
  let poolReady = $state(false);
  let poolError = $state<string | null>(null);
  let sets = $state<{ code: string; name: string; regulationMark?: string | null }[]>([]);

  // ── Firebase / cloud state ─────────────────────────────────────────────
  let firebaseUser = $state<User | null>(null);
  let authInitializing = $state(true);
  const authGeneration = createAuthGeneration(() => auth.currentUser?.uid ?? null);
  let _authSessionEpoch = 0;
  let _lastEpochUid: string | null = null;
  let _pageDestroyed = false;
  function trackSessionUid(uid: string | null) {
    if (uid !== _lastEpochUid) {
      _lastEpochUid = uid;
      _authSessionEpoch++;
    }
  }
  function isOpAlive(uid: string, epoch: number): boolean {
    return !_pageDestroyed && epoch === _authSessionEpoch && auth.currentUser?.uid === uid;
  }
  let syncStatus = $state<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  // v5.114：dirty tracking — 牌組編輯後標 dirty，等手動「💾 存檔」才推 cloud
  //   取代 v5.078/v5.092 的自動 debounce push（每次編輯都 setDoc）。
  //   預期 1h decks writes 從 ~500-800 降到 ~6（按玩家手動存檔頻率）。
  //   防丟資料：localStorage 既有 saveDecks 同步寫；beforeunload dirty 才警告。
  let dirtyDeckIds = $state<Set<string>>(new Set());
  let syncError = $state<string | null>(null);
  let localSaveError = $state<string | null>(null);
  let _localSaveErrSlots: { decks?: string; favs?: string; owner?: string } = {};
  const isMemberUser = (u: User | null | undefined): u is User => !!u && !u.isAnonymous;
  // >>> v6658-sync-safety
  const enqueueCloudTask = createCloudTaskQueue(() => auth.currentUser?.uid ?? null);
  let recoveryCount = $state(0);
  async function downloadLocalRecovery() {
    if (!(await uiConfirm('請確認這是自己的裝置與牌組。下載保留的本機牌組備份？', { okText: '下載' }))) return;
    // ⭐v6.717 確定之後才讀（視窗開著時可能換了帳號）
    const records = readLocalRecovery().filter((r) => !r.memberOnly || r.sourceUid === firebaseUser?.uid);
    const blob = new Blob([JSON.stringify({ recoveryVersion: 1, records }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = '保留牌組備份.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  // <<< v6658-sync-safety

  function recordLocalSaveResult(
    res: { ok: true } | { ok: false; error: string },
    slot: 'decks' | 'favs' | 'owner' | 'all' = 'all',
  ): boolean {
    try { recoveryCount = readLocalRecovery().filter((r) => !r.memberOnly || r.sourceUid === firebaseUser?.uid).length; } catch { /* 原始備份保留，隔離時會中止 */ }
    const msg = (e: string) => `⚠️ 瀏覽器本機儲存失敗（${e}）：請檢查瀏覽器容量或隱私設定，重新整理後變更可能會遺失。`;
    if (slot === 'all') {
      _localSaveErrSlots = res.ok ? {} : { decks: res.error };
    } else if (!res.ok) {
      _localSaveErrSlots = { ..._localSaveErrSlots, [slot]: res.error };
    } else if (_localSaveErrSlots[slot] !== undefined) {
      const next = { ..._localSaveErrSlots };
      delete next[slot];
      _localSaveErrSlots = next;
    }
    const errs = Object.values(_localSaveErrSlots).filter(Boolean) as string[];
    localSaveError = errs.length > 0 ? msg(errs.join('；')) : null;
    return res.ok;
  }

  function persistSingleDeckLocally(deck: Deck): Deck[] {
    const res = upsertDeckChecked(deck);
    recordLocalSaveResult(res.save, 'decks');
    if (!res.save.ok) {
      const next = [...decks];
      const idx = next.findIndex((d) => d.id === deck.id);
      if (idx >= 0) next[idx] = { ...deck, updatedAt: new Date().toISOString() };
      else next.push({ ...deck, updatedAt: new Date().toISOString() });
      return sortDecks(next);
    }
    const rOwn = isMemberUser(firebaseUser)
      ? markMemberLocalEdit(firebaseUser.uid, [deck.id])
      : markAnonLocalEdit([deck.id]);
    recordLocalSaveResult(rOwn, 'owner');
    return res.decks;
  }

  // ── Auth modal state ───────────────────────────────────────────────────
  let showAuthModal = $state(false);
  let authTab = $state<'upgrade' | 'login'>('upgrade');
  let authEmail = $state('');
  let authPassword = $state('');
  let authError = $state<string | null>(null);
  let authLoading = $state(false);

  // v3.92 忘記密碼（login tab 內 toggle 切換）
  let forgotMode = $state(false);
  let resetEmailSent = $state(false);

  // v3.92 更改密碼 modal（已登入用戶）
  let showChangePasswordModal = $state(false);
  let cpOldPassword = $state('');
  let cpNewPassword = $state('');
  let cpNewPasswordConfirm = $state('');
  let cpError = $state<string | null>(null);
  let cpSuccess = $state(false);
  let cpLoading = $state(false);

  const accountAuthState = $derived(authUiState(firebaseUser, $googleAuthRevision));
  const isAnonymous = $derived(accountAuthState.isAnonymous);
  // ⭐v6.733 帳號列搬到全站帳號區塊：原本傳給 AccountBar 的資料與按鈕原封註冊過去（流程仍是這頁的函式）
  $effect(() => registerAccountPage({
    uid: firebaseUser?.uid ?? null,
    ready: !authInitializing,
    email: accountAuthState.email,
    anonymous: !firebaseUser || isAnonymous,
    syncStatus,
    syncError,
    unsaved: dirtyDeckIds.size,
    busy: authInitializing || authLoading || cpLoading || $googleAuthBusy,
    hasPassword: !!firebaseUser && !isAnonymous && !!accountAuthState.password,
    googleUser: firebaseUser,
    onGoogleComplete: (user) => { void triggerMemberSyncAfterAuth(user); },
    onCreateAccount: firebaseUser ? openAuthModal : undefined,
    onChangePassword: firebaseUser && accountAuthState.password ? openChangePasswordModal : undefined,
    onSignOut: firebaseUser ? handleSignOut : undefined,
  }));

  // ── UI state ───────────────────────────────────────────────────────────
  let search = $state('');
  let searchMode = $state<'normal' | 'keyword' | 'evolution'>('normal');
  // v4.954：keyword 模式下進一步限定搜尋範圍
  //   all       — 全文（同舊 keyword 行為）
  //   attacks   — 只搜招式（name + effect）
  //   abilities — 只搜特性（label + name + effect）
  let keywordScope = $state<'all' | 'attacks' | 'abilities'>('all');
  let setFilter = $state<string>('');
  let pickerPreview = $state<Card | null>(null);

  // v5.320: deck 排序改 ⬆️⬇️ 按鈕 (拿掉 v5.311~v5.319 拖曳邏輯 — 跨裝置 quirks 太多)
  // v5.352：reorder 後把新位置寫進每副牌的 order 欄位，存本地 + 同步雲端（只同步 order 變動者），
  //   讓自訂順序跨裝置 / 對戰選牌組都一致（原本只 saveDecks 本地、且各處用 createdAt 排序會洗掉）。
  function persistDeckOrder(arr: Deck[]) {
    if (_localSaveErrSlots.decks) { decks = arr; return; } // 本機寫入失敗時保留畫面草稿，不能退回舊disk
    const latest = loadDecks();
    const byId = new Map(latest.map((d) => [d.id, d]));
    const requested = new Set(arr.map((d) => d.id));
    arr = [...arr.filter((d) => byId.has(d.id)).map((d) => byId.get(d.id)!), ...latest.filter((d) => !requested.has(d.id))];
    const now = new Date().toISOString();
    const changedIds: string[] = [];
    const renum = arr.map((d, idx) => {
      if (d.order === idx) return d;
      changedIds.push(d.id);
      return { ...d, order: idx, updatedAt: now };
    });
    decks = renum;
    const rDecks = saveDecksChecked(renum);
    recordLocalSaveResult(rDecks, 'decks');
    const rOwn = (rDecks.ok && changedIds.length > 0)
      ? (isMemberUser(firebaseUser) ? markMemberLocalEdit(firebaseUser.uid, changedIds) : markAnonLocalEdit(changedIds))
      : null;
    if (rOwn) recordLocalSaveResult(rOwn, 'owner');
    if (isMemberUser(firebaseUser) && changedIds.length > 0) {
      const uid = firebaseUser.uid;
      const epoch = _authSessionEpoch;
      const changedDecks = renum.filter((d) => changedIds.includes(d.id));
      void enqueueCloudTask(async () => {
        if (!isOpAlive(uid, epoch)) return;
        const failedIds: string[] = [];
        let pushedCount = 0;
        for (const d of changedDecks) {
          if (!isOpAlive(uid, epoch)) return;
          try {
            await withTimeout(syncDeckToCloud(uid, d));
            pushedCount++;
          } catch {
            failedIds.push(d.id);
          }
        }
        if (!isOpAlive(uid, epoch)) return;
        let revOk = true;
        if (pushedCount > 0) {
          try {
            await bumpCloudDecksRev(uid);
          } catch {
            revOk = false;
          }
        }
        if (!isOpAlive(uid, epoch)) return;
        if (failedIds.length > 0 || !revOk) {
          dirtyDeckIds = new Set([...dirtyDeckIds, ...failedIds]);
          syncStatus = 'error';
          syncError = '牌組順序雲端同步失敗，已保留於本機，請按存檔或重試同步';
        } else {
          recordLocalSaveResult(markMemberCloudPushSucceeded(uid, changedIds, changedDecks), 'owner');
        }
      });
    }
  }
  // v5.798：新增 / 複製 / 匯入產生的新牌組一律置於最頂（越新越頂）。
  //   upsertDeck 會 push 到尾；改為加入後重排成 index 0 並 persistDeckOrder（寫 order 欄位，
  //   跨重載 / 雲端都維持置頂）。所有「產生新牌組」路徑統一走此 helper。
  function addDeckOnTop(d: Deck): void {
    const all = persistSingleDeckLocally(d);
    const created = all.find(x => x.id === d.id);
    if (!created) { decks = all; return; }
    persistDeckOrder([created, ...all.filter(x => x.id !== d.id)]);
  }

  // ⭐v6.460：拖曳排序放手時呼叫一次（deck-sort-drag.ts）。拖曳途中清單不動，只有這裡改順序，
  //   存檔與雲端同步沿用 persistDeckOrder（與 ▲▼ 同一條路）。
  function moveDeckTo(deckId: string, toIndex: number) {
    const arr = moveIdTo(decks, deckId, toIndex);
    if (arr === decks) return;
    persistDeckOrder([...arr]);
  }
  function moveDeckUp(deckId: string) {
    const i = decks.findIndex(d => d.id === deckId);
    if (i <= 0) return;
    const arr = [...decks];
    [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
    persistDeckOrder(arr);
  }
  function moveDeckDown(deckId: string) {
    const i = decks.findIndex(d => d.id === deckId);
    if (i < 0 || i >= decks.length - 1) return;
    const arr = [...decks];
    [arr[i], arr[i + 1]] = [arr[i + 1], arr[i]];
    persistDeckOrder(arr);
  }

  // v5.310: 常用卡牌 (favorites) state — 本地 localStorage, 手動雲端同步
  let favorites = $state<Set<string>>(loadFavorites());
  let favoritesOnly = $state<boolean>(false);  // filter chip toggle
  function isFavorite(cardId: string): boolean { return favorites.has(cardId); }
  // >>> v6704-favorite-write-reduction
  let favoriteLocalEdit: { epoch: number; changes: Map<string, boolean> } | null = null;

  function currentFavoriteLocalEdit() {
    return favoriteLocalEdit?.epoch === _authSessionEpoch ? favoriteLocalEdit : null;
  }

  function canEditLocalFavorites(uid: string): boolean {
    const owner = readFavOwner();
    return (!owner || owner === 'anon' || owner === uid)
      && !isCrossAccountOwnership(firebaseUser?.uid ?? '', readDeckOwnership(),
        hasDeckOwnershipRecord(), readLocalDecksRevUid());
  }

  function persistFavoriteLocalEdit(): boolean {
    const edit = currentFavoriteLocalEdit();
    if (!edit) return true;
    const owner = isMemberUser(firebaseUser) ? firebaseUser.uid : 'anon';
    if (!canEditLocalFavorites(owner)) {
      // 另一個帳號已接手本機資料，不可將舊分頁的收藏改掛到新帳號。
      return recordLocalSaveResult({ ok: false, error: '收藏歸屬已變更，請重新同步帳號' }, 'favs');
    }
    const snapshot = readLocalFavoriteSnapshot();
    for (const [id, selected] of edit.changes) {
      if (selected) snapshot.values.add(id);
      else snapshot.values.delete(id);
    }
    favorites = snapshot.values;
    const knownOwner = readFavOwner();
    // 既有匿名收藏先保留待合併身分，登入時才與會員的雲端清單合併。
    snapshot.pendingOwner = knownOwner === 'anon' || (!knownOwner && readDeckOwnership().kind !== 'member')
      ? 'anon' : owner;
    if (!recordLocalSaveResult(saveLocalFavoriteSnapshot(snapshot), 'favs')) return false;
    favoriteLocalEdit = null;
    return true;
  }

  function toggleFavorite(cardId: string): void {
    if ((firebaseUser?.uid ?? null) !== (auth.currentUser?.uid ?? null)) return;
    const owner = isMemberUser(firebaseUser) ? firebaseUser.uid : 'anon';
    if (!canEditLocalFavorites(owner)) {
      syncStatus = 'error'; syncError = '收藏歸屬已變更，請重新同步帳號。'; return;
    }
    const changes = currentFavoriteLocalEdit()?.changes ?? new Map<string, boolean>();
    changes.set(cardId, !(changes.get(cardId) ?? loadFavorites().has(cardId)));
    favoriteLocalEdit = { epoch: _authSessionEpoch, changes };
    persistFavoriteLocalEdit();
  }

  function favoriteSnapshotMatches(a: LocalFavoriteSnapshot, b: LocalFavoriteSnapshot): boolean {
    return a.pendingOwner === b.pendingOwner && a.readRetryUid === b.readRetryUid && favoritesEqual(a.values, b.values);
  }
  // <<< v6704-favorite-write-reduction
  // v5.330：常用卡牌雲端存/讀已合併進「牌組存檔/讀取」按鈕（saveAllDecksToCloud /
  //   loadAllDecksFromCloud），不再有獨立的常用存/讀函式與按鈕。

  // ── Category filter (chip multi-select) ────────────────────────────────
  type CategoryKey = 'Pokemon' | 'Supporter' | 'Item' | 'Tool' | 'Stadium' | 'BasicEnergy' | 'SpecialEnergy';
  const CATEGORY_LABEL: Record<CategoryKey, string> = {
    Pokemon: '寶可夢', Supporter: '支援者', Item: '物品',
    Tool: '寶可夢道具', Stadium: '競技場',
    BasicEnergy: '基本能量', SpecialEnergy: '特殊能量'
  };
  const CATEGORY_ORDER: CategoryKey[] = ['Pokemon', 'Supporter', 'Item', 'Tool', 'Stadium', 'BasicEnergy', 'SpecialEnergy'];
  let selectedCategories = $state<Set<CategoryKey>>(new Set());

  function cardCategory(c: Card): CategoryKey {
    if (c.supertype === 'Energy') return c.subtype === 'Basic' ? 'BasicEnergy' : 'SpecialEnergy';
    if (c.supertype === 'Pokemon') return 'Pokemon';
    if (c.subtype === 'PokemonTool') return 'Tool';
    if (c.subtype === 'Supporter') return 'Supporter';
    if (c.subtype === 'Stadium') return 'Stadium';
    return 'Item';
  }
  function toggleCategory(cat: CategoryKey) {
    const next = new Set(selectedCategories);
    if (next.has(cat)) next.delete(cat); else next.add(cat);
    selectedCategories = next;
  }
  function clearCategories() { selectedCategories = new Set(); }

  // ── Tag filter ─────────────────────────────────────────────────────────
  type TagKey = 'ACE SPEC' | '古代' | '未來' | '太晶' | '超級進化' | '訓練家冠名';
  const TAG_ORDER: TagKey[] = ['ACE SPEC', '古代', '未來', '太晶', '超級進化', '訓練家冠名'];
  let selectedTags = $state<Set<TagKey>>(new Set());

  // v6.210：收斂中央述詞 isMegaExCard（selection-filter.ts）—— 與對戰端／AI 同一份判準
  const isMegaEx = (c: Card): boolean => isMegaExCard(c);
  function hasTag(c: Card, tag: TagKey): boolean {
    if (tag === '超級進化') return isMegaEx(c);
    return (c.tags ?? []).includes(tag);
  }
  function toggleTag(tag: TagKey) {
    const next = new Set(selectedTags);
    if (next.has(tag)) next.delete(tag); else next.add(tag);
    selectedTags = next;
  }
  function clearTags() { selectedTags = new Set(); }

  // ── Type filter ────────────────────────────────────────────────────────
  const ENERGY_ORDER: EnergyType[] = [
    'Grass', 'Fire', 'Water', 'Lightning', 'Psychic',
    'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'
  ];
  let selectedTypes = $state<Set<EnergyType>>(new Set());

  const ALL_TYPES: EnergyType[] = ['Grass','Fire','Water','Lightning','Psychic','Fighting','Darkness','Metal','Colorless'];
  const ENERGY_TYPE_MAP: Record<string, EnergyType[]> = {
    '基本【草】能量': ['Grass'], '基本【火】能量': ['Fire'],
    '基本【水】能量': ['Water'], '基本【雷】能量': ['Lightning'],
    '基本【超】能量': ['Psychic'], '基本【鬥】能量': ['Fighting'],
    '基本【惡】能量': ['Darkness'], '基本【鋼】能量': ['Metal'],
    '古舊能量': ALL_TYPES, '夜光能量': ALL_TYPES, '新衝天能量': ALL_TYPES, '稜鏡能量': ALL_TYPES,
    '增強【草】能量': ['Grass','Colorless'], '燃料【火】能量': ['Fire','Colorless'],
    '泡沫【水】能量': ['Water','Colorless'], '感應【超】能量': ['Psychic','Colorless'],
    '硬岩【鬥】能量': ['Fighting','Colorless'], '磁鐵【鋼】能量': ['Metal','Colorless'],
    // v5.065：閃電【雷】、暗影【惡】（之前漏加，牌組編輯器篩選找不到）
    '伏特【雷】能量': ['Lightning','Colorless'], '暗影【惡】能量': ['Darkness','Colorless'],
    '火箭隊能量': ['Psychic','Darkness'],
    '富裕能量': ['Colorless'], '燃火能量': ['Colorless'], '噴射能量': ['Colorless'],
    '回力鏢能量': ['Colorless'], '扣殺能量': ['Colorless'], '薄霧能量': ['Colorless'],
  };
  function cardTypes(c: Card): EnergyType[] {
    if (c.pokemonType) return [c.pokemonType];
    if (c.supertype === 'Energy') return ENERGY_TYPE_MAP[c.name] ?? ['Colorless'];
    return [];
  }
  function toggleType(t: EnergyType) {
    const next = new Set(selectedTypes);
    if (next.has(t)) next.delete(t); else next.add(t);
    selectedTypes = next;
  }
  function clearTypes() { selectedTypes = new Set(); }

  // ── Stage filter ───────────────────────────────────────────────────────
  type StageKey = 'Basic' | 'Stage1' | 'Stage2';
  const STAGE_LABEL: Record<StageKey, string> = { Basic: '基礎', Stage1: '1階進化', Stage2: '2階進化' };
  const STAGE_ORDER: StageKey[] = ['Basic', 'Stage1', 'Stage2'];
  let selectedStages = $state<Set<StageKey>>(new Set());
  // >>> v6656-trait-filter-state
  let selectedRarity = $state<RarityFilter>('all');
  let selectedAbility = $state<AbilityFilter>('all');
  // <<< v6656-trait-filter-state
  // >>> v6636-cost-filter-state
  let selectedRetreatCosts = $state<Set<number>>(new Set());
  let selectedAttackCosts = $state<Set<number>>(new Set());
  const retreatOptions = $derived(printedCostOptions(pool, 'retreat'));
  const attackOptions = $derived(printedCostOptions(pool, 'attack'));
  // <<< v6636-cost-filter-state

  function cardStage(c: Card): StageKey | null {
    if (c.supertype !== 'Pokemon') return null;
    if (c.stage) return c.stage;
    if (c.subtype === 'Basic') return 'Basic';
    if (c.subtype === 'Stage1') return 'Stage1';
    if (c.subtype === 'Stage2') return 'Stage2';
    return c.evolvesFrom ? 'Stage1' : 'Basic';
  }
  function toggleStage(s: StageKey) {
    const next = new Set(selectedStages);
    if (next.has(s)) next.delete(s); else next.add(s);
    selectedStages = next;
  }
  function clearStages() { selectedStages = new Set(); }

  // ── Regulation mark filter ─────────────────────────────────────────────
  // ⭐⭐ v6.340：可選的標**跟著後台政策走**（今天 H/I/J；明年賽季改成 I/J/K 時
  //   站長在後台把 H 取消勾選，這一頁的鈕就自動少一顆，不必改碼）。
  type RegMarkKey = string;
  /** 後台政策載入完成後 +1，讓吃到政策的 $derived 重算一次。 */
  let policyGen = $state(0);
  /** 玩家有沒有自己動過賽季鈕 —— 動過就不要被政策到貨覆蓋掉他的選擇。 */
  let regMarksTouched = $state(false);
  // ⚠ 依 A~K 時序排（不是 Firestore 存進來的順序）—— 與 /cards 走同一份中央排序。
  const REG_MARK_ORDER = $derived.by((): RegMarkKey[] => {
    void policyGen;
    const allowed = new Set(getCardPolicy().allowedMarks);
    return ALL_REGULATION_MARKS.filter((m) => allowed.has(m)) as RegMarkKey[];
  });
  // v4.9：預設選全部容許的標（標準賽全範圍），玩家可自行點選縮小範圍
  let selectedRegMarks = $state<Set<RegMarkKey>>(new Set(DEFAULT_CARD_POLICY.allowedMarks));
  // >>> v6497-mobile-filter-fold
  // ⭐v6.497 手機版找卡區：篩選列（分類～卡包）預設收起，只留搜尋列＋「篩選（已選 N 項）」按鈕（站長手機清單第 3 項）。
  //   桌機（>600px）永遠展開，與原本完全相同。⚠ 本頁不可新增 $effect／onMount（見上方註解）——
  //   MediaQuery 是 svelte/reactivity 的響應式值，不是在本頁註冊 effect。
  //   賽季：預設就是「全部容許的標」⇒ 只有跟預設不同（且不是清成空＝不限）時才算進已選項數。
  const narrowView = new MediaQuery(MOBILE_FILTER_QUERY, false);
  let filtersOpen = $state(false);
  const regMarksNarrowed = $derived.by((): Set<RegMarkKey> => {
    const all = new Set(REG_MARK_ORDER);
    const same = selectedRegMarks.size === all.size && [...selectedRegMarks].every((m) => all.has(m));
    return same ? new Set() : selectedRegMarks;
  });
  const activeFilterCount = $derived(countActiveFilters(
    [selectedCategories, selectedTags, selectedTypes, selectedStages, selectedRetreatCosts, selectedAttackCosts, regMarksNarrowed],
    [favoritesOnly, setFilter !== '', selectedRarity !== 'all', selectedAbility !== 'all'],
  ));
  const showFilters = $derived(!narrowView.current || filtersOpen);
  /** ⭐v6.772 桌機平常只露出「分類、屬性」兩列，其他收在「更多篩選」（第一張卡才看得到）；手機照舊一次全開。條件收起來照樣生效，按鈕上有數字。 */
  const showMoreFilters = $derived(filtersOpen);
  const moreFilterCount = $derived(activeFilterCount - selectedCategories.size - selectedTypes.size);
  // <<< v6497-mobile-filter-fold
  // ⚠⚠ 這一頁**不可以**新增 `$effect`／`onMount`／計時器／fetch ——
  //   v6.267 D0、v6.271、v6.277 C6 三支效能守衛都把「/decks 的載入路徑只有 $state 初始化」
  //   當成量測口徑，多一個就等於把那三支的結論作廢。
  //   ⇒ 直接在元件初始化時呼叫一次：loader 自己擋 SSR，而且整個分頁只會真的讀一次。
  loadCardPolicyOnce().then(() => {
    policyGen += 1;
    // 玩家還沒自己動過賽季鈕時，跟著新政策更新預設勾選
    if (!regMarksTouched) selectedRegMarks = new Set(getCardPolicy().allowedMarks);
    // ⭐⭐ 玩家動過鈕時：保留他的選擇，但要把「政策已經拿掉的標」剔除 ——
    //   留著的話，那顆鈕已經不在畫面上（REG_MARK_ORDER 只列容許的標），
    //   卻還留在過濾條件裡，玩家會看到「我什麼都沒改，候選池卻空了」而且**點不掉**。
    //   ⚠ 交集變空時退回「全部容許的標」＝ 預設狀態，不要留一個永遠空的清單；
    //     但玩家自己按【清除】清成空的（size === 0）是他的本意，不碰。
    else if (selectedRegMarks.size > 0) {
      const allowedNow = new Set(getCardPolicy().allowedMarks);
      const kept = new Set([...selectedRegMarks].filter((m) => allowedNow.has(m)));
      selectedRegMarks = kept.size > 0 ? kept : new Set(getCardPolicy().allowedMarks);
    }
    // ⭐⭐⭐ pool 是 onMount 裡的**一次性賦值**，不是 $derived ⇒ 政策到貨後不會自己重算。
    //   沒有這一行的話：站長把某個卡包鎖起來之後，第一次進站（或快取過期）的玩家
    //   會拿到用**程式內建政策**建起來的候選清單 —— 也就是那個卡包照樣挑得到、組得進去
    //   （validateDeck 事後會擋，但 UI 已經讓他組進去了）。這是收緊方向上的 fail-open 窗口。
    //   ⚠ 兩種到貨順序都正確：政策先到 ⇒ _rawAllCards 還是空的、跳過，下面 onMount 用新政策建；
    //     卡片先到 ⇒ 這裡用新政策重建一次。
    if (_rawAllCards.length > 0) pool = filterDeckSelectable(filterPlayerSelectable(_rawAllCards));
  });
  function toggleRegMark(m: RegMarkKey) {
    regMarksTouched = true;
    const next = new Set(selectedRegMarks);
    if (next.has(m)) next.delete(m); else next.add(m);
    selectedRegMarks = next;
  }
  function clearRegMarks() { regMarksTouched = true; selectedRegMarks = new Set(); }
  // v2.129 全螢幕卡牌放大 — 鏡射 /cards lightbox：preview 內點圖即放大；列表 thumb 也可直接放大
  let lightboxUrl = $state<string | null>(null);
  function openLightbox(url: string) { lightboxUrl = url; }
  function closeLightbox() { lightboxUrl = null; }

  // Text format modal
  let showTextModal = $state(false);
  let textModalMode = $state<'export' | 'import'>('export');
  let importTextInput = $state('');

  // v4.970：官網代碼匯入 loading flag
  let twCodeImportLoading = $state(false);

  // v4.973：官網代碼匯出 loading flag + 上次匯出代碼（顯示在 button 旁方便玩家複製）
  let twCodeExportLoading = $state(false);

  // v4.974：匯出結果 modal — 取代 alert，玩家可方便複製代碼 / 開官網連結
  let showExportCodeModal = $state(false);
  let exportedDeckCode = $state('');
  let exportedTotalKinds = $state(0);
  let exportedTotalCards = $state(0);
  // copy flag 三態：'idle'(尚未複製) / 'copied'(成功) / 'failed'(瀏覽器拒絕)
  let exportCopyFlag = $state<'idle' | 'copied' | 'failed'>('idle');

  // v4.91：匯出圖片功能 state
  let exportingImage = $state(false);
  let exportImageError = $state('');

  // ── Derived ────────────────────────────────────────────────────────────
  // v2.13：支援檢視內建預組（唯讀）。activeId 先找使用者牌組，再退回預組。
  const active = $derived(
    decks.find((d) => d.id === activeId)
    ?? PRESET_DECKS.find((d) => d.id === activeId)
    ?? null
  );
  /** 目前檢視的是否為內建預組 —— true 時編輯器鎖定為唯讀 */
  const isPresetActive = $derived(!!activeId && PRESET_IDS.has(activeId));

  /** 目前預覽的卡片在作用中牌組裡的張數 */
  const previewCount = $derived(
    pickerPreview && active
      ? (active.entries.find((e) => e.cardId === pickerPreview!.id)?.count ?? 0)
      : 0
  );

  const validation = $derived(
    active ? validateDeck(active, poolById) : null
  );

  /** 二級索引：`${setCode}-${collectorNumber}` → 該印刷的所有卡（供文字格式／官網代碼匯入用）。
   *  ⭐v6.739：以前是「卡包-卡號 → 最後一張」，不看卡名（「樂園度假地 M-P-J M-P」被對成同卡號的勝利之證），
   *  同一印刷多個 id 時也跟 admin 預組選的不同。查卡一律走 $lib/cards/printing 的 findPrinting（全站唯一判準）。 */
  const poolBySetNum = $derived(buildPrintingIndex(pool));

  // v5.381：去藝術版本後綴（例：「老大的指令（赤日）」→「老大的指令」）。
  // ⚠ v6.192 收斂：這條規則**同時**是牌組「同名 4 張」的分組 key（站長裁定
  //   「老大的指令」與「老大的指令（烏羽）」算同名卡）。這裡**不可以再寫一份正則**
  //   —— 兩份「去括號」邏輯必然漂移。唯一來源是 `$lib/decks/validation` 的 sameNameKey。
  const stripArtSuffix = (s: string | undefined | null): string => sameNameKey(s);
  // v5.382：官網改名對照（舊官方名 → 本站現用名）。官網代碼匯入舊版牌組時，名稱對應前先套用。
  const CARD_NAME_ALIASES: Record<string, string> = {
    '寶可齒輪3.0': '寶可裝置3.0', // 官方改名：寶可齒輪3.0 → 寶可裝置3.0
  };
  /**
   * ⭐ v6.340：未經政策過濾的全卡快照。**刻意不是 `$state`** ——
   * 它只是給「政策到貨後重算 pool」用的來源，本身不需要驅動任何畫面
   * （/decks 有三支效能守衛盯著 $state／$effect 的數量）。
   */
  let _rawAllCards: Card[] = [];
  /** 三級索引：去後綴卡名 → 本站「標準合法」Card（H/I/J 標 / 基本能量 / reprint-legal 優先）。
   *  供官網代碼匯入：舊版合法卡無法以 id / set+number 對應（常 setCode/collectorNumber 為 null）
   *  時，自動替換成同名的本站合法版（好友寶芬 / 高級球 / 老大的指令 / 基本能量 等）。 */
  const poolByName = $derived((() => {
    void policyGen;   // ⭐ v6.340：isLegal 讀政策（模組層級狀態）⇒ 政策到貨要重算
    const isLegal = (c: Card): boolean =>
      // v6.333 Rule 38：H/I/J 判準唯一來源＝$lib/cards/regulation（無標 fail-closed）。
      isCardMarkStandardLegal(c.regulationMark) || isBasicEnergy(c) || isStandardReprintLegal(c);
    const m = new Map<string, Card>();
    for (const c of pool) {
      const key = stripArtSuffix(c.name);
      if (!key) continue;
      const existing = m.get(key);
      if (!existing) { m.set(key, c); continue; }
      if (isLegal(c) && !isLegal(existing)) m.set(key, c); // 用合法版取代非標準版
    }
    return m;
  })());

  /** 文字格式匯出內容 */
  const textExportContent = $derived.by(() => {
    if (!active || activeEntries.length === 0) return '';
    const lines = [`// ${active.name}`, ''];
    for (const { entry, card } of activeEntries) {
      lines.push(`${entry.count} ${card.name} ${card.setCode} ${card.collectorNumber}`);
    }
    return lines.join('\n');
  });

  /** 目前 active 牌組的 ACE SPEC 總張數（跨卡名）。UI 用來禁用 + 按鈕。 */
  const activeAceSpecCount = $derived(active ? aceSpecCount(active, poolById) : 0);

  /** 在 list / modal 的「+」按鈕決定是否禁用（已達 ACE SPEC 限額 + 非同一張）。 */
  function aceSpecBlocked(card: Card): boolean {
    if (!isAceSpec(card)) return false;
    if (activeAceSpecCount <= 0) return false;
    // 已經是這張 ACE SPEC 本身 → 由 maxCopies=1 的 pvCount >= pvMax 負責擋；不重複擋。
    const already = active?.entries.find((e) => e.cardId === card.id);
    return !already || already.count <= 0;
  }

  /** 各類型張數統計，用於牌組摘要列 */
  const deckStats = $derived.by(() => {
    if (!active || !poolReady) return { Pokemon: 0, Trainer: 0, Energy: 0 };
    let p = 0, t = 0, e = 0;
    for (const entry of active.entries) {
      const card = poolById.get(entry.cardId);
      if (!card) continue;
      if (card.supertype === 'Pokemon') p += entry.count;
      else if (card.supertype === 'Trainer') t += entry.count;
      else e += entry.count;
    }
    return { Pokemon: p, Trainer: t, Energy: e };
  });

  // v4.987: 進化鏈名字 cache — 在搜尋字串 / mode / pool 變動時重算，filter 內 O(1) lookup
  const chainNames = $derived.by(() => {
    if (searchMode !== 'evolution') return new Set<string>();
    const q = search.trim();
    if (!q) return new Set<string>();
    return getEvolutionChainNames(q, pool);
  });
  // ⭐v6.481 搜尋字串只在改變時編譯一次（不是每張卡各編譯一次）
  const compiledQuery = $derived(compileCardQuery(search));
  const filteredPool = $derived.by(() => {
    // ⭐ v6.340：讀政策的判準散在下面的 filter callback 裡，必須在**本體第一行**登記依賴 ——
    //   寫在 callback 內時，只要 early-return（poolReady 還沒好）那一次求值就不會登記。
    void policyGen;
    if (!poolReady) return [] as Card[];
    const q = search.trim().toLowerCase();
    const cats = selectedCategories;
    const tags = selectedTags;
    const types = selectedTypes;
    const stages = selectedStages;
    const marks = selectedRegMarks;
    const rarity = selectedRarity, ability = selectedAbility; // v6656：在清單推導本體追蹤
    const retreatCosts = selectedRetreatCosts, attackCosts = selectedAttackCosts; // v6636：明確追蹤兩組選擇
    return pool.filter((c) => {
      if (!matchesCardTraits(c, rarity, ability)) return false; // v6656：共用稀有度與特性判準
      if (!matchesPrintedCosts(c, retreatCosts, attackCosts)) return false; // v6636：只讀印刷費用
      // Category chip filter
      if (cats.size > 0 && !cats.has(cardCategory(c))) return false;
      // Tag chip filter (OR)
      if (tags.size > 0) {
        let any = false;
        for (const t of tags) { if (hasTag(c, t)) { any = true; break; } }
        if (!any) return false;
      }
      // Type chip filter (OR)
      if (types.size > 0) {
        const ct = cardTypes(c);
        if (ct.length === 0 || !ct.some(t => types.has(t))) return false;
      }
      // Stage chip filter (OR)
      if (stages.size > 0) {
        const stage = cardStage(c);
        if (!stage || !stages.has(stage)) return false;
      }
      // Regulation mark chip filter (OR)
      if (marks.size > 0) {
        if (!c.regulationMark || !marks.has(c.regulationMark as RegMarkKey)) return false;
      }
      // Set filter (dropdown)
      if (setFilter && c.setCode !== setFilter) return false;
      // v5.310: 常用卡牌篩選 (chip toggle)
      if (favoritesOnly && !favorites.has(c.id)) return false;
      // Search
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

  // ── Cloud sync helpers ─────────────────────────────────────────────────
  /** 給 Promise 加上逾時，避免 Firestore 未建立時永遠卡住 */
  function withTimeout<T>(p: Promise<T>, ms = 8000): Promise<T> {
    return Promise.race([
      p,
      new Promise<T>((_, rej) =>
        setTimeout(() => rej(new Error(`雲端操作逾時（${ms / 1000}s）— 請確認 Firebase Firestore 資料庫已建立`)), ms)
      )
    ]);
  }

  // v5.078：actualPushDeck 是真正的 cloud setDoc 動作（被 pushDeck debounce 包覆）
  async function actualPushDeck(deck: Deck) {
    if (!isMemberUser(firebaseUser)) return;
    const uid = firebaseUser.uid;
    const epoch = _authSessionEpoch;
    syncStatus = 'syncing';
    try {
      await withTimeout(syncDeckToCloud(uid, deck));
      if (!isOpAlive(uid, epoch)) return;
      void bumpCloudDecksRev(uid);  // v6.273：此路徑目前無人呼叫（v5.114 改手動存檔），防未來啟用時漏 bump
      syncStatus = 'synced';
    } catch (e) {
      if (!isOpAlive(uid, epoch)) return;
      syncStatus = 'error';
      syncError = e instanceof Error ? e.message : String(e);
    }
  }

  // v5.078 / v5.092：Firebase 寫入暴量元兇 — addCard/removeCard 每次都 setDoc。
  //   v5.078 加 1.5s debounce 後仍高（1h ~2000 writes，~1900 是 decks）。
  //   v5.092（Wilson 選 5s）：
  //     (1) PUSH_DEBOUNCE_MS 1500 → 5000ms（更激進 debounce — 連續編輯 5s 內所有變更合併成 1 個 setDoc）
  //     (2) 加 lastPushedSnapshot 比對 — JSON.stringify(deck) 跟上次寫入完全相同就 skip
  //         （防玩家 add→remove→add 同卡時 timer fire，內容沒實質變但仍誤寫；或頁面切換
  //          觸發 reactive 重算 deck 物件 ref 變但內容沒變）
  //   預期再減 70%+ deck 寫入。
  // 防丟資料：
  //   (a) addCard/removeCard 本就先寫 localStorage upsertDeck（同步）→ 重整頁面不丟
  //   (b) beforeunload event flush 所有 pending push 立即送出
  //   (c) 5s 內 reload → 從 local 還原
  const PUSH_DEBOUNCE_MS = 5000;  // v5.092: 1500 → 5000
  const pushTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const pendingPushes = new Map<string, Deck>();
  // v5.092: 紀錄每個 deck 上次成功推送的 snapshot（JSON 化），用於 dirty-check
  const lastPushedSnapshot = new Map<string, string>();

  function pushDeck(deck: Deck) {
    if (!isMemberUser(firebaseUser)) return;
    // v5.092 dirty-check：snapshot 跟上次成功推送完全一樣就 skip 整個排程
    //   注意：必須跟「上次成功推送」比，不能跟 pendingPushes 比 — 那是「下次要推」
    const snapshot = JSON.stringify(deck);
    if (lastPushedSnapshot.get(deck.id) === snapshot && !pushTimers.has(deck.id)) {
      // 沒 pending timer + 內容跟上次推送相同 → 完全不用動
      return;
    }
    // 取消舊 timer，存最新版本
    const existingTimer = pushTimers.get(deck.id);
    if (existingTimer) clearTimeout(existingTimer);
    pendingPushes.set(deck.id, deck);
    syncStatus = 'syncing';  // 立即顯示同步中（UI 反饋）
    const timer = setTimeout(() => {
      const finalDeck = pendingPushes.get(deck.id);
      pendingPushes.delete(deck.id);
      pushTimers.delete(deck.id);
      if (!finalDeck || !isMemberUser(firebaseUser)) return;
      // v5.092 dirty-check (二次)：timer fire 時 final snapshot 跟上次 push 比
      //   若玩家 add→remove 又 revert 回原狀 → 沒實質變更就 skip setDoc
      const finalSnapshot = JSON.stringify(finalDeck);
      if (lastPushedSnapshot.get(finalDeck.id) === finalSnapshot) {
        // 內容跟上次推送相同 — 直接 skip setDoc（避免無謂寫入）
        syncStatus = 'synced';
        return;
      }
      actualPushDeck(finalDeck).then(() => {
        // 推送成功才記 snapshot
        lastPushedSnapshot.set(finalDeck.id, finalSnapshot);
      }).catch(() => {
        // 失敗不 set snapshot — 下次仍會 push
      });
    }, PUSH_DEBOUNCE_MS);
    pushTimers.set(deck.id, timer);
  }

  // v5.114：setDirty — 取代 pushDeck 在編輯場景的呼叫。
  //   匿名訪客僅更新本機歸屬紀錄、絕不觸發 Firestore 同步；正式會員標記待存檔。
  function setDirty(deckId: string) {
    if (!isMemberUser(firebaseUser)) {
      recordLocalSaveResult(markAnonLocalEdit([deckId]), 'owner');
      return;
    }
    recordLocalSaveResult(markMemberLocalEdit(firebaseUser.uid, [deckId]), 'owner');
    if (dirtyDeckIds.has(deckId)) return;  // 已 dirty 不重複（避免 reactive 重渲染）
    dirtyDeckIds = new Set([...dirtyDeckIds, deckId]);
  }

  /** 立即執行所有 pending push（beforeunload / onDestroy 用）。
   *  v5.114 後：pushTimers 永遠空（編輯場景已改 setDirty），這個函式變成 no-op。
   *  v6.657：匿名狀態僅清計時器、絕不寫入雲端。 */
  function flushPendingPushes() {
    if (!isMemberUser(firebaseUser)) {
      for (const timer of pushTimers.values()) clearTimeout(timer);
      pushTimers.clear();
      pendingPushes.clear();
      return;
    }
    for (const [deckId, timer] of pushTimers) {
      clearTimeout(timer);
      const deck = pendingPushes.get(deckId);
      if (deck) {
        // v5.092 dirty-check 也套用 — 內容沒變則 beforeunload 也跳過
        const snapshot = JSON.stringify(deck);
        if (lastPushedSnapshot.get(deckId) === snapshot) continue;
        // fire-and-forget — beforeunload 時可能等不到 await
        actualPushDeck(deck);
        lastPushedSnapshot.set(deckId, snapshot);
      }
    }
    pushTimers.clear();
    pendingPushes.clear();
  }

  async function dropDeck(deckId: string) {
    if (!isMemberUser(firebaseUser)) { recordLocalSaveResult(markAnonLocalDelete(deckId), 'owner'); return; }
    const uid = firebaseUser.uid, epoch = _authSessionEpoch;
    recordLocalSaveResult(markMemberCloudDeleteResult(uid, deckId, false), 'owner');
    return enqueueCloudTask(async () => { if (isOpAlive(uid, epoch)) await dropDeckNow(deckId); });
  }

  async function dropDeckNow(deckId: string) {
    if (!isMemberUser(firebaseUser)) {
      recordLocalSaveResult(markAnonLocalDelete(deckId), 'owner');
      return;
    }
    const uid = firebaseUser.uid;
    const epoch = _authSessionEpoch;
    if (dirtyDeckIds.has(deckId)) {
      const nextDirty = new Set(dirtyDeckIds);
      nextDirty.delete(deckId);
      dirtyDeckIds = nextDirty;
    }
    syncStatus = 'syncing';
    try {
      await withTimeout(removeDeckFromCloud(uid, deckId));
      if (!isOpAlive(uid, epoch)) return;
      if (loadDecks().some((d) => d.id === deckId)) {
        recordLocalSaveResult(markMemberLocalEdit(uid, [deckId]), 'owner');
      } else recordLocalSaveResult(markMemberCloudDeleteResult(uid, deckId, true), 'owner');
      void bumpCloudDecksRev(uid);  // v6.273：刪除也是雲端牌組寫入
      syncStatus = dirtyDeckIds.size > 0 ? 'error' : 'synced';
    } catch (e) {
      if (!isOpAlive(uid, epoch)) return;
      recordLocalSaveResult(markMemberCloudDeleteResult(uid, deckId, false), 'owner');
      syncStatus = 'error';
      syncError = e instanceof Error ? e.message : String(e);
    }
  }

  /** v5.114：手動存檔 — 匿名模式僅保存本機並明確提示；會員推差異且失敗保留狀態可重試。 */
  async function saveAllDecksToCloud() {
    const uid = firebaseUser?.uid ?? null, epoch = _authSessionEpoch;
    return enqueueCloudTask(async () => {
      if (firebaseUser?.uid !== uid || _authSessionEpoch !== epoch) return;
      await saveAllDecksToCloudNow();
    });
  }

  async function saveAllDecksToCloudNow() {
    // 每次編輯已即時寫本機；只在先前失敗時重試記憶體內容，避免舊分頁把別頁新資料寫回舊版。
    const deckSaved = !_localSaveErrSlots.decks || recordLocalSaveResult(saveDecksChecked(decks), 'decks');
    // >>> v6704-favorite-write-reduction
    const favSaved = persistFavoriteLocalEdit();
    // <<< v6704-favorite-write-reduction
    if (!deckSaved || !favSaved) {
      void uiAlert(localSaveError || '本機儲存失敗'); return;
    }
    if (!isMemberUser(firebaseUser)) {
      syncStatus = 'idle'; syncError = null;
      void uiAlert('已保存於此瀏覽器本機；登入或建立帳號後可同步跨裝置使用。'); return;
    }
    const uid = firebaseUser.uid, epoch = _authSessionEpoch;
    const before = cloneDecks(loadDecks()), favBefore = readLocalFavoriteSnapshot();
    const ownBefore = readDeckOwnership();
    if (ownBefore.kind !== 'member' || ownBefore.memberUid !== uid) {
      syncStatus = 'error'; syncError = '請先重試帳號同步，再保存修改。'; return;
    }
    const ids = new Set([...dirtyDeckIds, ...ownBefore.pendingUpsertIds]);
    const targets = before.filter((d) => ids.has(d.id));
    const favoriteOwnerBefore = readFavOwner();
    syncStatus = 'syncing'; syncError = null;
    const uploaded: Deck[] = [], deleted: string[] = [], failedUploads: string[] = [], failedDeletes: string[] = [];
    for (const id of ownBefore.pendingDeleteIds) {
      if (!isOpAlive(uid, epoch)) return;
      try { await withTimeout(removeDeckFromCloud(uid, id)); deleted.push(id); }
      catch { failedDeletes.push(id); }
    }
    for (const d of targets) {
      if (!isOpAlive(uid, epoch)) return;
      try { await withTimeout(syncDeckToCloud(uid, d)); uploaded.push(d); }
      catch { failedUploads.push(d.id); }
    }
    if (!isOpAlive(uid, epoch)) return;
    // >>> v6704-favorite-write-reduction
    let favoritesUploaded = false;
    if ((favBefore.pendingOwner === uid || (ownBefore.pendingFavorites && !favBefore.pendingOwner))
      && favoriteOwnerBefore === uid && readFavOwner() === uid && canEditLocalFavorites(uid)
      && !currentFavoriteLocalEdit() && favoriteSnapshotMatches(favBefore, readLocalFavoriteSnapshot())) {
      try {
        await withTimeout(saveFavoritesToCloud(uid, favBefore.values));
        favoritesUploaded = true;
      } catch { /* 保留待同步標記，下次存檔重試 */ }
    }
    // <<< v6704-favorite-write-reduction
    if (!isOpAlive(uid, epoch)) return;
    if (uploaded.length || deleted.length) await bumpCloudDecksRev(uid);
    if (!isOpAlive(uid, epoch)) return;
    const currentOwn = readDeckOwnership();
    if (currentOwn.kind !== 'member' || currentOwn.memberUid !== uid) return;
    const committed = reconcileDeckSync({ uid, before, current: loadDecks(), planned: before,
      currentOwnership: currentOwn, cloudIds: ownBefore.knownCloudIds,
      uploaded, deleted, failedUploads, failedDeletes });
    // >>> v6704-favorite-write-reduction
    const latestFavorites = readLocalFavoriteSnapshot();
    if (favoritesUploaded && !currentFavoriteLocalEdit() && readFavOwner() === uid
      && favoriteSnapshotMatches(favBefore, latestFavorites)) {
      const ownerSave = writeFavOwner(uid);
      if (recordLocalSaveResult(ownerSave, 'owner')
        && recordLocalSaveResult(saveFavoritesChecked(favBefore.values), 'favs')) {
        committed.ownership.pendingFavorites = false;
      }
    }
    recordLocalSaveResult(writeDeckOwnership(committed.ownership), 'owner');
    // <<< v6704-favorite-write-reduction
    dirtyDeckIds = new Set(committed.ownership.pendingUpsertIds);
    const remainingFavorites = readLocalFavoriteSnapshot();
    const pending = dirtyDeckIds.size || committed.ownership.pendingDeleteIds.length
      || committed.ownership.pendingFavorites || !!remainingFavorites.pendingOwner || !!currentFavoriteLocalEdit();
    const needsFavoriteReload = remainingFavorites.readRetryUid === uid;
    syncStatus = pending || needsFavoriteReload || localSaveError ? 'error' : 'synced';
    syncError = pending ? '仍有未同步的修改，已保留於本機，請再存檔或重試。'
      : needsFavoriteReload ? '收藏尚未從雲端讀取，請使用讀取功能重試。' : null;
    // >>> v6704-favorite-write-reduction
    if (syncError || localSaveError) void uiAlert(syncError || localSaveError);
    else void uiAlert(uploaded.length || deleted.length || favoritesUploaded ? '已將本次修改存檔至雲端。' : '沒有需要存檔的變更。');
    // <<< v6704-favorite-write-reduction
  }

  /** Force reload all decks from Firebase (discard local changes). */
  async function loadAllDecksFromCloud() {
    if (!isMemberUser(firebaseUser)) { void uiAlert('請先登入或建立帳號再從雲端讀取。'); return; }
    if (!(await uiConfirm('從雲端重新比對牌組？本機尚未同步的修改會保留並一起同步。', { okText: '從雲端讀取' }))) return;
    if (!isMemberUser(firebaseUser)) return;   // ⭐v6.717 視窗開著時登出了 ⇒ 不讀
    await retryMemberSync();
  }

  let _activeMemberSync: { uid: string; forceCloudRead: boolean; promise: Promise<void> } | null = null;
  let _lastManualMemberSync = { uid: '', at: 0 };

  async function syncMemberAccount(
    user: User,
    authCurrent: () => boolean,
    opts: { forceCloudRead?: boolean } = {},
  ): Promise<void> {
    const uid = user.uid;
    trackSessionUid(uid);
    const runPromise = enqueueCloudTask(async () => {
      if (!authCurrent()) return;
      if (_localSaveErrSlots.decks) {
        const recovered = new Map(loadDecks().map((d) => [d.id, d]));
        for (const d of decks) if (dirtyDeckIds.has(d.id)) recovered.set(d.id, d);
        if (!recordLocalSaveResult(saveDecksChecked([...recovered.values()]), 'decks')) { syncStatus = 'error'; return; }
      }
      const legacyRevUid = readLocalDecksRevUid();
      const rawOwnership = readDeckOwnership();
      const rawHasOwnerRec = hasDeckOwnershipRecord();
      const isCrossAccount = isCrossAccountOwnership(uid, rawOwnership, rawHasOwnerRec, legacyRevUid);

      // P1-2：偵測到跨帳號切換時，發起任何雲端請求前立即清洗 localStorage 與記憶體中前帳號的快取與常用清單，
      // 確保即使後續讀取雲端失敗且玩家離線編輯，重試時也絕不會把前會員資料誤傳給新帳號。
      let local = cloneDecks(loadDecks());
      let ownership = rawOwnership;
      let hasOwnerRec = rawHasOwnerRec;
      let isoSaveRes: { ok: true } | { ok: false; error: string } = { ok: true };
      const curFavOwner = readFavOwner();
      if (isCrossAccount || (!!curFavOwner && curFavOwner !== 'anon' && curFavOwner !== uid)) {
        const iso = isolateCrossAccountLocalStorage(uid, legacyRevUid);
        isoSaveRes = iso.save;
        if (!iso.save.ok) {
          recordLocalSaveResult(iso.save, 'all'); syncStatus = 'error'; syncError = iso.save.error; return;
        }
        if (iso.clearedFavorites) favorites = new Set();
        local = iso.isolatedDecks;
        ownership = iso.ownership;
        hasOwnerRec = true;
        decks = sortDecks(local);
        dirtyDeckIds = new Set();
        activeId = (activeId && decks.some((d) => d.id === activeId)) ? activeId : (decks[0]?.id ?? null);
        recordLocalSaveResult(isoSaveRes, 'all');
      }

      // >>> v6704-favorite-write-reduction
      // 先修復同帳號尚未寫入的收藏，重讀時才能包含這次本機編輯。
      if (currentFavoriteLocalEdit()) {
        if (!persistFavoriteLocalEdit()) { syncStatus = 'error'; syncError = localSaveError; return; }
        ownership = readDeckOwnership();
      }
      // <<< v6704-favorite-write-reduction
      const favBefore = readLocalFavoriteSnapshot(); // 隔離完成後才取收藏快照，不能帶入前會員內容
      syncStatus = 'syncing';
      syncError = null;

      try {
        const canCheckUnchanged =
          !opts.forceCloudRead
          && !isCrossAccount
          && ownership.kind === 'member'
          && ownership.memberUid === uid
          && ownership.pendingUpsertIds.length === 0
          && ownership.pendingDeleteIds.length === 0
          && !ownership.pendingFavorites
          && !favBefore.pendingOwner
          && favBefore.readRetryUid !== uid
          && dirtyDeckIds.size === 0
          && local.length > 0;

        await retryPendingDecksRevBump(uid);   // ⭐v6.711 上次欠的 rev 先補（平常 0 讀 0 寫）
        if (!authCurrent()) return;
        let knownCloudRev: string | null | undefined = undefined;
        if (canCheckUnchanged) {
          const chk = await checkCloudDecksRev(uid, local.length);
          knownCloudRev = chk.cloudRev;
          if (!authCurrent()) return;
          if (chk.unchanged) {
            decks = sortDecks(loadDecks());
            activeId = (activeId && decks.some((d) => d.id === activeId)) ? activeId : (decks[0]?.id ?? null);
            const current = readDeckOwnership();
            const latestFavorites = readLocalFavoriteSnapshot();
            const pending = dirtyDeckIds.size || current.pendingUpsertIds.length || current.pendingDeleteIds.length
              || current.pendingFavorites || latestFavorites.pendingOwner || latestFavorites.readRetryUid === uid || localSaveError;
            syncStatus = pending ? 'error' : 'synced';
            syncError = pending ? '有新的修改尚未同步，請存檔。' : null;
            return;
          }
        }

        const revBefore = await withTimeout(revBeforeFullPull(uid, knownCloudRev)).catch(() => undefined);   // ⭐v6.711 整批讀取「之前」的 rev（逾時／失敗 ⇒ 記錄時再讀）
        if (!authCurrent()) return;
        const cloud = await withTimeout(loadDecksFromCloud(uid));
        if (!authCurrent()) return;

        const plan = planMemberDeckSync({
          uid,
          localDecks: local,
          cloudDecks: cloud,
          ownership,
          hasOwnershipRecord: hasOwnerRec,
          legacyCloudRevUid: legacyRevUid,
        });

        const deletedIds: string[] = [];
        const failedDeleteIds: string[] = [];
        for (const delId of plan.toDeleteFromCloud) {
          if (!authCurrent()) return;
          try {
            await withTimeout(removeDeckFromCloud(uid, delId));
            deletedIds.push(delId);
          } catch {
            failedDeleteIds.push(delId);
          }
        }

        const uploadedIds: string[] = [];
        const uploadedSnapshots: Deck[] = [];
        const failedUploadIds: string[] = [];
        for (const d of plan.toUpload) {
          if (!authCurrent()) return;
          try {
            await withTimeout(syncDeckToCloud(uid, d));
            uploadedIds.push(d.id);
            uploadedSnapshots.push(d);
          } catch {
            failedUploadIds.push(d.id);
          }
        }
        if (!authCurrent()) return;

        if (uploadedIds.length > 0 || deletedIds.length > 0) {
          await bumpCloudDecksRev(uid);
        } else if (cloud.length > 0 && failedUploadIds.length === 0 && failedDeleteIds.length === 0) {
          await recordCloudDecksRev(uid, { revBefore });
        }
        if (!authCurrent()) return;

        // 常用卡牌遷移與雲端重讀。讀取重試與確實修改過的收藏分開記錄。
        let favOk = true;
        let pendingFavoritesRemaining = !!ownership.pendingFavorites;
        let rFavSave: { ok: true } | { ok: false; error: string } = { ok: true };
        let rFavOwn: { ok: true } | { ok: false; error: string } = { ok: true };
        const favBeforeRead = readLocalFavoriteSnapshot();
        const needFavSync =
          opts.forceCloudRead
          || ownership.kind !== 'member'
          || ownership.memberUid !== uid
          || !!ownership.pendingFavorites
          || !!favBefore.pendingOwner
          || favBefore.readRetryUid === uid
          || isCrossAccount
          || plan.isCrossAccount;
        const favoriteOwnerBeforeRead = readFavOwner();
        const favoriteReadIsCurrent = () => !currentFavoriteLocalEdit()
          && readFavOwner() === favoriteOwnerBeforeRead
          && canEditLocalFavorites(uid)
          && favoriteSnapshotMatches(favBeforeRead, readLocalFavoriteSnapshot());
        if (needFavSync) {
          try {
            const cloudFav = await withTimeout(loadFavoritesFromCloud(uid));
            if (!authCurrent()) return;
            if (favoriteReadIsCurrent()) {
              const favPlan = planFavoritesMigration({
                uid,
                localFavorites: favBeforeRead.values,
                cloudFavorites: cloudFav,
                favOwner: favoriteOwnerBeforeRead,
                isCrossAccount: isCrossAccount || plan.isCrossAccount,
                replaceOwned: favBeforeRead.pendingOwner === uid || !!ownership.pendingFavorites,
              });
              if (favPlan.needsCloudUpload) {
                await withTimeout(saveFavoritesToCloud(uid, favPlan.merged));
                if (!authCurrent()) return;
              }
              if (favoriteReadIsCurrent()) {
                rFavOwn = writeFavOwner(uid);
                if (rFavOwn.ok) rFavSave = saveFavoritesChecked(favPlan.merged);
                if (rFavOwn.ok && rFavSave.ok) {
                  favorites = favPlan.merged;
                  pendingFavoritesRemaining = false;
                } else {
                  // 牌組仍可完成同步，收藏須等下一次讀取後再確認落地。
                  const retrySave = saveLocalFavoriteSnapshot({ ...favBeforeRead, readRetryUid: uid });
                  rFavSave = combineLocalSaveResults(rFavSave, retrySave);
                }
              }
            }
          } catch {
            if (!authCurrent()) return;
            favOk = false;
            const currentFavorites = readLocalFavoriteSnapshot();
            if (readFavOwner() === favoriteOwnerBeforeRead) {
              rFavSave = saveLocalFavoriteSnapshot({ ...currentFavorites, readRetryUid: uid });
            }
          }
        }

        if (_localSaveErrSlots.decks) { syncStatus = 'error'; syncError = localSaveError; return; }
        const currentOwn = readDeckOwnership();
        if (currentOwn.kind === 'member' && currentOwn.memberUid !== uid) return;
        const committed = reconcileDeckSync({ uid, before: local, current: loadDecks(), planned: plan.mergedDecks,
          currentOwnership: currentOwn, cloudIds: cloud.map((d) => d.id),
          uploaded: uploadedSnapshots, deleted: deletedIds, failedUploads: failedUploadIds, failedDeletes: failedDeleteIds });
        if (committed.decks.length === 0) committed.decks = [newDeck('我的第一個牌組')];
        const rDecksSave = saveDecksChecked(committed.decks);
        if (!rDecksSave.ok) {
          clearLocalDecksRev();
          recordLocalSaveResult(rDecksSave, 'decks');
          syncStatus = 'error'; syncError = rDecksSave.error; return;
        }
        decks = committed.decks;
        activeId = (activeId && decks.some((d) => d.id === activeId)) ? activeId : (decks[0]?.id ?? null);
        const pendingLocalFavorites = !!currentFavoriteLocalEdit();
        if (!needFavSync) pendingFavoritesRemaining = !!currentOwn.pendingFavorites;
        committed.ownership.pendingFavorites = pendingFavoritesRemaining;
        const rOwnSave = writeDeckOwnership(committed.ownership);
        if (!pendingLocalFavorites) recordLocalSaveResult(isoSaveRes, 'all');
        recordLocalSaveResult(rDecksSave, 'decks');
        if (!pendingLocalFavorites) recordLocalSaveResult(rFavSave, 'favs');
        const ownerSave = combineLocalSaveResults(rFavOwn, rOwnSave);
        if (!pendingLocalFavorites || !ownerSave.ok) recordLocalSaveResult(ownerSave, 'owner');
        dirtyDeckIds = new Set(committed.ownership.pendingUpsertIds);
        const latestFavorites = readLocalFavoriteSnapshot();
        const pending = dirtyDeckIds.size || committed.ownership.pendingDeleteIds.length || pendingLocalFavorites
          || pendingFavoritesRemaining || latestFavorites.pendingOwner || latestFavorites.readRetryUid === uid || !favOk || localSaveError;
        syncStatus = pending ? 'error' : 'synced';
        syncError = pending ? '仍有未同步的修改，已保留於本機，請再存檔或重試。' : null;
      } catch (e) {
        if (!authCurrent()) return;
        decks = sortDecks(loadDecks());
        activeId = (activeId && decks.some((d) => d.id === activeId)) ? activeId : (decks[0]?.id ?? null);
        syncStatus = 'error';
        syncError = e instanceof Error ? e.message : String(e || '雲端同步失敗');
      }
    });

    const tracker = { uid, forceCloudRead: !!opts.forceCloudRead, promise: runPromise };
    _activeMemberSync = tracker;
    try {
      await runPromise;
    } finally {
      if (_activeMemberSync === tracker) _activeMemberSync = null;
    }
  }

  async function triggerMemberSyncAfterAuth(user: User | null | undefined) {
    if (!user) return;
    firebaseUser = user;
    authInitializing = false;
    if (!isMemberUser(user)) return;
    if (_activeMemberSync && _activeMemberSync.uid === user.uid) {
      const hadForce = _activeMemberSync.forceCloudRead;
      await _activeMemberSync.promise;
      if (hadForce || auth.currentUser?.uid !== user.uid) return;
    }
    _lastManualMemberSync = { uid: user.uid, at: Date.now() };
    const authCurrent = authGeneration.begin(user.uid);
    await syncMemberAccount(user, authCurrent, { forceCloudRead: true });
  }

  async function retryMemberSync() {
    if (!isMemberUser(firebaseUser)) return;
    const targetUser = firebaseUser;
    if (_activeMemberSync && _activeMemberSync.uid === targetUser.uid) {
      const hadForce = _activeMemberSync.forceCloudRead;
      await _activeMemberSync.promise;
      if (hadForce || auth.currentUser?.uid !== targetUser.uid) return;
    }
    const authCurrent = authGeneration.begin(targetUser.uid);
    await syncMemberAccount(targetUser, authCurrent, { forceCloudRead: true });
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────
  onMount(() => {
    // ① Load card pool (independent of auth)
    loadAllSets().then((allCards) => {
      // ⭐⭐⭐ v6.194 站長裁定「資料留著、但玩家選不到」——分界就在這兩行：
      //   ・`pool`（陣列）＝**可挑選／可搜尋**的牌池：濾掉下架卡。
      //     filteredPool（列表）、poolBySetNum／poolByName（匯入對應）、sameNameVariants、
      //     previewChain、chainNames 全部由它衍生 ⇒ 一處濾掉，所有候選一起消失。
      //   ・`poolById`（Map）＝**畫得出來**的卡：**不濾**。
      //     已存牌組若還帶著下架卡的 id，activeEntries／validateDeck／deckStats 都靠它，
      //     濾掉會讓那張卡變成「缺卡」（entry 直接消失、張數少 N）——正是站長要求避免的。
      //   ⭐ v6.333 再疊一層：`filterDeckSelectable` 濾掉「暫不開放組牌」的卡包（M6a）。
      //     站長裁定「可查卡、暫不開放組牌」⇒ /cards 照樣看得到，只有這裡的候選清單擋。
      //     ⚠ 同樣**不能**濾 poolById，否則已存牌組裡的 M6a 卡會變成「缺卡」而不是被 validateDeck 指出來。
      _rawAllCards = allCards;   // ⭐ v6.340：留一份未過濾的快照，政策到貨時要重新過濾一次
      pool = filterDeckSelectable(filterPlayerSelectable(allCards));
      poolById = buildCardIndex(allCards);
      poolReady = true;
    }).catch((e) => { poolError = e instanceof Error ? e.message : String(e); });

    loadIndex().then((setIndex) => {
      sets = setIndex.map((s) => ({
        code: s.code,
        name: s.name,
        regulationMark: s.regulationMark
      }));
    }).catch(() => {/* non-critical */});

    // ② Firebase auth; anonymous stays local-only, members run diff sync
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (user && !user.isAnonymous) {
        if (_activeMemberSync && _activeMemberSync.uid === user.uid) {
          firebaseUser = user;
          authInitializing = false;
          await _activeMemberSync.promise;
          return;
        }
        if (_lastManualMemberSync.uid === user.uid && Date.now() - _lastManualMemberSync.at < 3000) {
          firebaseUser = user;
          authInitializing = false;
          return;
        }
      }
      const authCurrent = authGeneration.begin(user?.uid ?? null);
      trackSessionUid(user?.uid ?? null);
      firebaseUser = user;
      if (user) authInitializing = false;
      if (!user) {
        // v4.985: 若 admin tab 已登入（localStorage 'ptcg_admin_active' flag），
        //   跳過匿名 sign-in — 等 IndexedDB 從 admin tab cross-tab sync 過來。
        //   避免覆蓋 admin user 導致 admin polling 拿到 anonymous token → 403。
        const isAdminActive = typeof window !== 'undefined'
          && !!localStorage.getItem('ptcg_admin_active');
        if (isAdminActive) { authInitializing = false; return; }
        // Not signed in yet — start anonymous sign-in
        authInitializing = true;
        try { await signInAnonymously(auth); } catch { /* will retry on next visit */ }
        finally { authInitializing = false; }
        return;
      }

      if (user.isAnonymous) {
        // v6.657：純匿名訪客只使用瀏覽器本機儲存，對 Firestore 發 0 次讀寫；若先前提他頁登出殘留前帳號快取亦先隔離
        dirtyDeckIds = new Set();
        syncStatus = 'idle';
        syncError = null;
        _lastManualMemberSync = { uid: '', at: 0 };
        recordLocalSaveResult(initializeLegacyAnonymousOwnership(user.uid, readLocalDecksRevUid()), 'owner');
        const iso = isolateCrossAccountLocalStorage(null);
        if (!iso.save.ok) { recordLocalSaveResult(iso.save, 'all'); syncStatus = 'error'; return; }
        if (iso.clearedFavorites) favorites = new Set();
        const local = iso.isolatedDecks;
        if (!authCurrent()) return;
        if (local.length === 0) {
          const first = newDeck('我的第一個牌組');
          const res = upsertDeckChecked(first);
          recordLocalSaveResult(iso.save, 'all');
          recordLocalSaveResult(res.save, 'decks');
          decks = res.save.ok ? res.decks : [first];
          activeId = first.id;
        } else {
          recordLocalSaveResult(iso.save, 'all');
          decks = local;
          activeId = (activeId && decks.some((d) => d.id === activeId)) ? activeId : decks[0].id;
        }
        return;
      }

      await syncMemberAccount(user, authCurrent, { forceCloudRead: false });
    });

    // v5.114：beforeunload 改成「未存檔 dirty 才警告離開」。
    //   原 v5.078 是 flush pending push（auto-debounce 時代）。改純手動後，dirty
    //   表示玩家編輯後沒按存檔；觸發瀏覽器原生「未儲存變更，確定離開？」prompt。
    //   localStorage 已 sync 寫過 → 重整不丟，僅警告 cloud 同步缺失。
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyDeckIds.size > 0 || localSaveError !== null || currentFavoriteLocalEdit()) {
        e.preventDefault();
        e.returnValue = '';  // 瀏覽器顯示原生 prompt
        return '';
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleBeforeUnload);
    }

    return () => {
      _pageDestroyed = true;
      _authSessionEpoch++;
      authGeneration.invalidate();
      unsubAuth();
      // v5.078：cleanup — flush 待推 + 移除 beforeunload listener
      flushPendingPushes();
      if (typeof window !== 'undefined') {
        window.removeEventListener('beforeunload', handleBeforeUnload);
      }
    };
  });

  // ── Deck actions ───────────────────────────────────────────────────────
  function createDeck() {
    const d = newDeck(`牌組 ${decks.length + 1}`);
    addDeckOnTop(d);
    activeId = d.id;
    setDirty(d.id);  // v5.114
  }

  async function removeDeck(id: string) {
    if (!(await uiConfirm('確定要刪除這個牌組嗎？', { okText: '刪除', danger: true }))) return;
    if (!decks.some((d) => d.id === id)) return;   // ⭐v6.717 視窗開著時這副已經不在（雲端同步、別的分頁）⇒ 不動
    const res = deleteDeckChecked(id);
    recordLocalSaveResult(res.save, 'decks');
    decks = res.save.ok ? res.decks : decks.filter((d) => d.id !== id);
    if (activeId === id) activeId = decks[0]?.id ?? null;
    void dropDeck(id);
  }

  // ══ v6.267 套牌戰績（🔍，就在 ✕ 旁邊）══════════════════════════════════════
  //   ⚠⚠ **頁面載入時一發請求都不打**：`deckStatsHidden()` 是純函式（只讀
  //     `VITE_ORACLE_API_URL` 與模組層級的哨兵旗標），不碰網路。
  //     ⇒ 放大鏡先顯示，玩家**點下去**才打；打不通就當場說明並記住不再顯示。
  //   ⚠ 快取／防連點在 `$lib/decks/deck-stats` 內（60 秒、同一副牌同時只有一發）。
  //   ⭐⭐v6.277 錦標賽欄改讀真資料（伺服器 v6.276 起收得到）。三態：
  //     `status:'ok'` ⇒ 勝率／場次／對各原型；`'not-collected'` ⇒「累積中」；
  //     **舊伺服器**（回應裡沒有 `tournament.since`）⇒ **fail-open 退回「累積中」**。
  //   ⚠⚠ 判準集中在 `deckStatsTournamentReady()`，只讀伺服器回應，**絕不寫死版本號**。
  let statsHidden = $state(deckStatsHidden());
  let statsDeckId = $state<string | null>(null);   // 正在看哪一副（null＝視窗沒開）
  let statsDeckName = $state('');
  let statsLoading = $state(false);
  let statsData = $state<DeckStats | null>(null);
  let statsError = $state<string | null>(null);

  async function openDeckStats(d: Deck) {
    statsDeckId = d.id;
    statsDeckName = d.name || '(未命名)';
    statsData = null;
    statsError = null;
    statsLoading = true;
    const r = await fetchDeckStats(d.id);
    // ⚠ 玩家可能已經關掉視窗、或改看另一副 ⇒ 只有還在看同一副時才寫回畫面（防競態蓋錯）
    if (statsDeckId !== d.id) return;
    statsLoading = false;
    if (r.ok) { statsData = r.data; return; }
    statsError = r.message;
    // ⭐⭐ 哨兵缺席（舊伺服器 404／端點自我停用回 503）⇒ 記住，之後整個藏起來，
    //   而且 `fetchDeckStats` 自己也會擋掉後續呼叫，一發都不會再打。
    if (r.unsupported) statsHidden = true;
  }

  // ⭐⭐v6.277 錦標賽欄要不要顯示真數字。⚠ 純衍生狀態，不發任何請求（載入請求數不變）。
  const tournReady = $derived(statsData !== null && deckStatsTournamentReady(statsData.tournament));

  function closeDeckStats() { statsDeckId = null; }

  /** 勝率顯示。分母（勝＋敗）為 0 時伺服器回 null ⇒ 顯示破折號，不可顯示 0%。 */
  function fmtWinRate(v: number | null): string {
    return v === null ? '—' : (v * 100).toFixed(1) + '%';
  }

  /** ⭐v6.486 牌組備註（存在牌組的 notes 欄位；本機與雲端同步都是整份牌組，不必另外處理）。 */
  function setActiveNotes(notes: string) {
    if (!active || isPresetActive) return;
    const updated = { ...active, notes };
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);
  }

  /** ⭐v6.599 牌組先後攻偏好。'' ＝ 不設定（欄位整個拿掉，選牌組時不改動入口目前的選擇）。 */
  function setActiveCoinPref(v: string) {
    if (!active || isPresetActive) return;
    const p = normalizeDeckCoinPref(v);
    const updated: Deck = { ...active };
    if (p) updated.coinPref = p; else delete updated.coinPref;
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);
  }

  function renameActive(name: string) {
    if (!active || isPresetActive) return;
    const updated = { ...active, name };
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);  // v5.114
  }

  function addCard(card: Card) {
    if (!active || isPresetActive) return;
    // v3.61：改用 remainingCapacity 統一處理 4 張同名 / ACE SPEC 1 張 / 基本能量無上限 三規則。
    //   key 點：同名 4 張上限是「跨版本累計」— 4 張呱呱泡蛙 SV5a 後再點 呱呱泡蛙 M4 也擋。
    //   ex / 非 ex / 超級進化 ex 因卡名不同（甲賀忍蛙 / 甲賀忍蛙ex / 超級甲賀忍蛙ex），各自獨立計 4 張。
    const remaining = remainingCapacity(active, card, poolById);
    if (remaining <= 0) {
      if (isAceSpec(card)) {
        void uiAlert('一副牌最多只能放 1 張 ACE SPEC 卡。');
      } else if (!isBasicEnergy(card)) {
        const total = sameNameTotal(active, card.name, poolById);
        // v6.192：括號冠名的藝術版本與本名共用額度 ⇒ 訊息用 sameNameKey 顯示的本名，
        //   玩家才看得懂「我明明只放了 1 張（烏羽）為什麼滿了」。
        void uiAlert(`同名卡片「${sameNameKey(card.name)}」已達 4 張上限（目前 ${total} 張，跨版本/招式/藝術版本累計）`);
      }
      return;
    }
    // v6.093「兩張合一」競技場：左右是**兩張不同的卡**，但要成套才能用 →
    //   按任何一半都是「左右各 +1」（一次佔 2 張容量）。容量不足 2 時不給加。
    const partnerId = twoCardStadiumPartnerCardId(card.id);
    if (partnerId && remaining < 2) {
      void uiAlert(`「${card.name}」的左右兩張要成套加入（一次 2 張），目前剩餘容量不足。`);
      return;
    }
    const entries = [...active.entries];
    const bump = (id: string, n: number) => {
      const k = entries.findIndex((e) => e.cardId === id);
      if (k >= 0) entries[k] = { ...entries[k], count: entries[k].count + n };
      else entries.push({ cardId: id, count: n });
    };
    bump(card.id, 1);
    if (partnerId) bump(partnerId, 1);
    const updated = { ...active, entries };
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);  // v5.114
  }

  function removeCard(cardId: string) {
    if (!active || isPresetActive) return;
    // v6.093：「兩張合一」競技場左右各 −1（與 ＋ 對稱，避免留下半張湊不成套）
    const partnerId = twoCardStadiumPartnerCardId(cardId);
    const drop = new Set([cardId, ...(partnerId ? [partnerId] : [])]);
    const entries = active.entries
      .map((e) => (drop.has(e.cardId) ? { ...e, count: e.count - 1 } : e))
      .filter((e) => e.count > 0);
    const updated = { ...active, entries };
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);  // v5.114
  }

  async function clearDeck() {
    if (!active || isPresetActive) return;
    const targetId = active.id;
    if (!(await uiConfirm('清空此牌組？', { okText: '清空', danger: true }))) return;
    if (!active || isPresetActive || active.id !== targetId) return;   // ⭐v6.717 視窗開著時換了牌組 ⇒ 不清別副
    const updated = { ...active, entries: [] };
    decks = persistSingleDeckLocally(updated);
    setDirty(updated.id);  // v5.114
  }

  /** 從內建預組複製一份到使用者牌組（可編輯）。
   *  ⭐v6.486（站長同意的建議 #4）：自己的牌組也能「複製一份」做變體（A／B 版），不用再匯出 JSON 再匯入。 */
  function copyPresetToMine() {
    if (!active) return;
    const copy: Deck = {
      ...newDeck(`${active.name}（複製）`),
      entries: active.entries.map((e) => ({ ...e })),
      notes: active.notes,
      ...(normalizeDeckCoinPref(active.coinPref) ? { coinPref: normalizeDeckCoinPref(active.coinPref) } : {}),   // ⭐v6.599
    };
    addDeckOnTop(copy);
    activeId = copy.id;
    setDirty(copy.id);  // v5.114
  }

  // ── Import / export ────────────────────────────────────────────────────
  function exportJson() {
    if (!active) return;
    const blob = new Blob([JSON.stringify(active, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name || 'deck'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // >>> v6559-deck-sheet
  // ⭐v6.559（站長 2026-10-13）：匯出可列印的「套牌構築表」（道館賽報名用，版面依官方紙本精神、站長確認過預覽）。
  //   內容只由 deck-sheet.ts 產生（唯一來源）；開新分頁，頁面上有「列印／另存 PDF」按鈕。
  //   彈出視窗被擋時改成下載 .html（開啟後一樣能列印）。
  //   Blob 網址在下一次匯出時才釋放（新分頁還要讀它；不另開計時器，test-v6271 不准 /decks 多計時器）。
  let lastSheetUrl: string | null = null;
  function exportDeckSheet() {
    if (!active || active.entries.length === 0) return;
    if (lastSheetUrl) { URL.revokeObjectURL(lastSheetUrl); lastSheetUrl = null; }
    const html = deckSheetHtml(buildDeckSheetModel(active.entries, poolById), { deckName: active.name });
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const w = window.open(url, '_blank');
    if (!w) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `套牌構築表-${active.name || 'deck'}.html`;
      a.click();
    }
    lastSheetUrl = url;
  }
  // <<< v6559-deck-sheet

  async function importJson(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.recoveryVersion === 1 && Array.isArray(parsed.records)) {
        const saved = parsed.records.flatMap((x: any) => Array.isArray(x.decks) ? x.decks : []);
        if (!saved.every((d: any) => typeof d?.name === 'string' && Array.isArray(d.entries))) throw new Error('備份格式不正確');
        if (!(await uiConfirm(`將備份中的 ${saved.length} 副牌組複製至目前帳號／本機？請確認這些牌組屬於自己。`, { okText: '複製進來' }))) return;
        for (const d of saved) { const incoming = { ...newDeck(d.name), entries: d.entries, notes: d.notes, ...(normalizeDeckCoinPref(d.coinPref) ? { coinPref: normalizeDeckCoinPref(d.coinPref) } : {}) }; addDeckOnTop(incoming); setDirty(incoming.id); }
        return;
      }
      if (!parsed || !Array.isArray(parsed.entries) || typeof parsed.name !== 'string') {
        void uiAlert('檔案格式不正確');
        return;
      }
      const incoming: Deck = {
        ...newDeck(parsed.name),
        entries: parsed.entries,
        notes: parsed.notes,
        ...(normalizeDeckCoinPref(parsed.coinPref) ? { coinPref: normalizeDeckCoinPref(parsed.coinPref) } : {}),   // ⭐v6.599 匯入的值未消毒
      };
      addDeckOnTop(incoming);
      activeId = incoming.id;
      setDirty(incoming.id);  // v5.114
    } catch (e) {
      void uiAlert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);
    }
  }

  function onFileChosen(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    if (f) importJson(f);
    input.value = '';
  }

  // ── Text format (Phase C) ──────────────────────────────────────────────
  function openTextExport() {
    if (!active) return;
    textModalMode = 'export';
    showTextModal = true;
  }

  // v3.83: 控制 modal 內「📦 從官方訓練家網站匯入」摺疊區預設展開狀態
  //   讓主畫面「🔖 從官方匯入」按鈕能直接跳到那段，不要每次都要手動展開。
  let officialHelpOpen = $state(false);

  function openTextImport(opts?: { autoOpenOfficial?: boolean }) {
    importTextInput = '';
    textModalMode = 'import';
    officialHelpOpen = opts?.autoOpenOfficial ?? false;
    showTextModal = true;
  }

  // v3.83: 直接從主畫面開官方匯入 — 同 openTextImport 但自動展開書籤教學區
  function openOfficialImport() {
    openTextImport({ autoOpenOfficial: true });
  }

  async function copyToClipboard() {
    try {
      await navigator.clipboard.writeText(textExportContent);
      void uiAlert('已複製到剪貼簿！');
    } catch {
      void uiAlert('複製失敗，請手動選取文字複製。');
    }
  }

  function downloadTextFile() {
    const blob = new Blob([textExportContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active?.name || 'deck'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function exportDeckAsImage() {
    if (!active || activeEntries.length === 0 || exportingImage) return;
    const name = active.name;
    const cards = activeEntries.map(({ card, entry }) => ({
      name: card.name, imageUrl: card.imageUrl, count: entry.count,
      stadiumSide: twoCardStadiumSide(card.id) ?? undefined,
    }));
    exportingImage = true;
    exportImageError = '';
    try {
      downloadDeckImage(await renderDeckImage(cards), name);
    } catch (e) {
      exportImageError = e instanceof Error ? e.message : String(e);
    } finally {
      exportingImage = false;
    }
  }

  // v4.970：從台灣官網牌組代碼匯入（XXXXXX-XXXXXX-XXXXXX 格式）
  //   流程：prompt 輸入代碼 → fetch Oracle backend /api/decode-tw-deck/:code
  //   → backend 爬官網 deck-build/recipe/{code}/ HTML → 解析 60 張牌
  //   → client 用 cardId 對應，fallback setCode+collectorNumber
  async function importFromTwOfficialCode(): Promise<void> {
    if (twCodeImportLoading) return;
    if (!active) { void uiAlert('請先建立或選擇一個牌組'); return; }
    if (active.preset) { void uiAlert('內建牌組不可覆寫，請先複製到我的牌組再匯入'); return; }
    const code = ((await uiPrompt('貼上台灣官網牌組代碼\n（格式：XXXXXX-XXXXXX-XXXXXX，例如 BYkvfk-zjikXf-SGtfpc）', { title: '從官網代碼匯入', okText: '匯入', placeholder: 'XXXXXX-XXXXXX-XXXXXX' })) ?? '').trim();
    if (!code) return;
    if (twCodeImportLoading || !active || active.preset) return;   // ⭐v6.717 視窗開著時已在匯入、或換成內建牌組 ⇒ 不做
    if (!/^[A-Za-z0-9]{6}-[A-Za-z0-9]{6}-[A-Za-z0-9]{6}$/.test(code)) {
      void uiAlert('代碼格式錯誤！正確格式：XXXXXX-XXXXXX-XXXXXX（3 段，每段 6 個英數字）');
      return;
    }
    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';
    if (!apiUrl) {
      void uiAlert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');
      return;
    }
    twCodeImportLoading = true;
    // v6.224：前端逾時 25 秒 —— 比後端的 20 秒稍長，讓後端先逾時並回覆有意義的訊息；
    //   這一層只是「連後端的訊息都到不了（連線本身掛住）」時的保險，避免玩家無限等待。
    const twImportAbort = new AbortController();
    const twImportTimer = setTimeout(() => twImportAbort.abort(), 25 * 1000);
    try {
      const r = await fetch(`${apiUrl}/api/decode-tw-deck/${code}`, { signal: twImportAbort.signal });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: r.statusText }));
        void uiAlert(`匯入失敗：${err.error || r.statusText}`);
        return;
      }
      const data = await r.json() as { code: string; entries: Array<{ cardId: string; name: string; setCode: string | null; collectorNumber: string | null; count: number }>; cached?: boolean };
      if (!data.entries || data.entries.length === 0) {
        void uiAlert('官網回傳空牌組，代碼可能無效');
        return;
      }
      // 對應到本地 pool — 先 cardId direct match，再 setCode+collectorNumber fallback
      const matched: DeckEntry[] = [];
      const unmatched: string[] = [];
      const substitutedList: string[] = [];  // v5.381：被「同名合法版」自動替換的卡（透明回報）
      for (const e of data.entries) {
        // v4.971 hotfix: pool 是 Card[] 沒 .get；用 poolById Map
        // v6.194：官網理論上不會回港版 id，但這條也走同一份述詞（冪等，不在表上原樣回傳）。
        let card = poolById.get(resolvePlayerFacingCardId(e.cardId));
        if (!card && e.setCode && e.collectorNumber) {
          card = findPrinting(poolBySetNum, e.name, e.setCode, e.collectorNumber);
        }
        // v5.381：第三層 fallback — 舊版/未收錄印刷版（常 setCode/collectorNumber 為 null）
        //   以「去後綴卡名」對應到本站同名的合法版（好友寶芬 / 高級球 / 老大的指令 / 基本能量 等）。
        let substituted = false;
        if (!card) {
          const baseName = stripArtSuffix(e.name);
          const lookupName = CARD_NAME_ALIASES[baseName] ?? baseName; // v5.382：先套官網改名別名
          const nameCard = poolByName.get(lookupName);
          if (nameCard) { card = nameCard; substituted = true; }
        }
        if (card) {
          matched.push({ cardId: card.id, count: e.count });
          if (substituted) substitutedList.push(`${e.name} → ${card.name}（${card.setCode ?? '?'} ${card.collectorNumber ?? '?'}）`);
        } else {
          unmatched.push(`${e.name} (${e.setCode ?? '?'} ${e.collectorNumber ?? '?'} × ${e.count})`);
        }
      }
      if (matched.length === 0) {
        void uiAlert('全部卡片都無法對應到本站資料庫，可能官網收錄但我們未爬到的版本');
        return;
      }
      const proceed = unmatched.length === 0 || await uiConfirm(
        `成功對應 ${matched.length} 種，但有 ${unmatched.length} 種未對應：\n\n${unmatched.slice(0, 8).join('\n')}${unmatched.length > 8 ? `\n…（共 ${unmatched.length} 種）` : ''}\n\n是否繼續匯入已對應的部分？`
      );
      if (!proceed) return;
      // v5.381：合併相同 cardId（不同官方印刷版可能替換到同一張本站版）
      const mergedMap = new Map<string, number>();
      for (const mEntry of matched) mergedMap.set(mEntry.cardId, (mergedMap.get(mEntry.cardId) ?? 0) + mEntry.count);
      let mergedEntries: DeckEntry[] = [...mergedMap].map(([cardId, count]) => ({ cardId, count }));
      // v6.101：官網回傳的是「傳說」場地卡的官方單一 id ×N（N＝實體張數），本站要展開成左右各半
      //   ——文字匯入在 v6.094 就已經套了，官網代碼這條漏掉：匯入當下畫面會變成「左半 ×N」，
      //   要等下次重載才自癒。（split 是冪等的，重複套用不會愈拆愈多。）
      mergedEntries = splitTwoCardStadiumEntries({ entries: mergedEntries } as Deck).entries;
      // 更新 active deck — v4.972 hotfix: saveDecks 沒 module top-level import
      //   仿 line 374 pattern：dynamic import storage.saveDecks + pushDeck() cloud sync
      // ⚠ v6.329：`Deck.updatedAt` 的型別是 **ISO 字串**（`newDeck`／`upsertDeck` 都寫 ISO）。
      //   這裡原本寫 `Date.now()`（數字）⇒ 雲端合併的 `d.updatedAt > existing.updatedAt`
      //   會拿數字跟 ISO 字串比大小，永遠比不出正確結果。
      const updated = { ...active!, entries: mergedEntries, updatedAt: new Date().toISOString() };
      decks = persistSingleDeckLocally(updated);
      setDirty(updated.id);  // v5.114
      const totalCards = mergedEntries.reduce((s, e) => s + e.count, 0);
      const cachedNote = data.cached ? '（cache hit）' : '';
      const subNote = substitutedList.length > 0
        ? `\n\n🔄 自動替換 ${substitutedList.length} 種為本站合法版：\n${substitutedList.slice(0, 10).join('\n')}${substitutedList.length > 10 ? `\n…（共 ${substitutedList.length} 種）` : ''}`
        : '';
      void uiAlert(`✅ 從官網代碼 ${code} 匯入 ${mergedEntries.length} 種卡 / 共 ${totalCards} 張 ${cachedNote}${subNote}`);
    } catch (e) {
      // v6.224：逾時被中止時給玩家看得懂的訊息，不顯示 AbortError 原文
      if (e instanceof DOMException && e.name === 'AbortError') {
        void uiAlert('匯入失敗：官網回應太慢，請稍後再試');
        return;
      }
      void uiAlert(`匯入失敗：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      clearTimeout(twImportTimer);
      twCodeImportLoading = false;
    }
  }

  // v4.973：把 active deck 匯出為官網牌組代碼
  //   流程：confirm 警告 → POST /api/encode-tw-deck → server 端跑 3-step
  //   GET token → POST beforecheck/ → POST register/ → 拿到 deckCode
  //   注意：register/ 真正寫入官網 DB，因此 server 端 rate-limit 嚴 (3/min + 12/hr per IP)
  //   且 client 端先 confirm 警告玩家「會在官網永久留下這份牌組紀錄」。
  async function exportToTwOfficialCode(): Promise<void> {
    if (twCodeExportLoading) return;
    if (!active) { void uiAlert('請先選擇要匯出的牌組'); return; }
    if (activeEntries.length === 0) { void uiAlert('牌組空白，無法匯出'); return; }
    const totalCards = activeEntries.reduce((s, x) => s + x.entry.count, 0);
    // 構造 entries — cardId 用我們系統的 id（= 官網 cardId，v4.970 已驗證），cardName 用繁中卡名
    const entriesRaw = activeEntries.map(({ entry, card }) => ({
      // v5.533：優先用 twDeckBuildId（台灣官網對應 id）。少數特典卡（古歷/超級妖火紅狐ex）
      //   資料來自港版、其 id 台灣官網 deck-builder 不認得，會導致匯出失敗；補登錄後採用之。
      cardId: card.twDeckBuildId ?? card.id,
      cardName: card.name,
      count: entry.count,
    }));
    // ⚠⚠ v6.101：「傳說」場地卡的右半 id（v6.328 起是 19621-1／19622-1／19623-1）是本站自己造的，**官網沒有這個 id**。
    //   官網 API 連 id 存不存在都不驗 → 送出去不會報錯，而是**靜默發行一副含幽靈 id 的壞牌組**。
    //   ⇒ 送出前一律先把右半併回官方那張卡的 id（count 相加＝實體張數，與官網 count 語義一致）。
    //   ⭐ 直接把含 cardName 的 entry 丟進去合併（helper 會保留其餘欄位）：左右半的官方卡名
    //   逐字相同，所以就算牌組只剩右半（壞資料）也拿得到正確卡名，不會送出空的 cardName。
    const entries = mergeTwoCardStadiumEntries(entriesRaw);
    // 警告 — 牌組會在官網 DB 永久留下紀錄
    const warnMsg = totalCards < 60
      ? `牌組目前 ${totalCards} 張（未滿 60），官網實測仍可發行但屬「非正規」狀態。\n\n按確定後會把此牌組永久發行到台灣官網，並回傳代碼。確定繼續嗎？`
      : `按確定後會把此牌組（${totalCards} 張）永久發行到台灣官網（每次匯出會產生新代碼），並回傳給你。\n\n確定繼續嗎？`;
    if (!(await uiConfirm(warnMsg, { okText: '發行到官網' }))) return;
    if (twCodeExportLoading || !active) return;   // ⭐v6.717 視窗開著時已在匯出 ⇒ 不重送
    const apiUrl = (((import.meta as unknown) as { env?: { VITE_ORACLE_API_URL?: string } }).env?.VITE_ORACLE_API_URL) || '';
    if (!apiUrl) {
      void uiAlert('Oracle API 未設定 — 此功能僅在 Oracle 站台 (www.ptcg-tw-sim.com) 可用');
      return;
    }
    twCodeExportLoading = true;
    // v6.230：前端逾時 55 秒 —— 比後端的總預算（50 秒）稍長，讓後端先逾時並回覆
    //   分段的友善訊息；這一層只是「連後端的訊息都到不了（連線本身掛住）」時的保險。
    const twExportAbort = new AbortController();
    const twExportTimer = setTimeout(() => twExportAbort.abort(), 55 * 1000);
    try {
      const r = await fetch(`${apiUrl}/api/encode-tw-deck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
        signal: twExportAbort.signal,
      });
      if (!r.ok) {
        const err = await r.json().catch(() => ({ error: r.statusText }));
        void uiAlert(`匯出失敗：${err.error || r.statusText}`);
        return;
      }
      const data = await r.json() as { deckCode: string; totalKinds: number; totalCards: number };
      // v4.974: state 賽好後開 modal — modal 內可方便複製 / 開官網
      exportedDeckCode = data.deckCode;
      exportedTotalKinds = data.totalKinds;
      exportedTotalCards = data.totalCards;
      exportCopyFlag = 'idle';
      // 嘗試在 user-gesture 還有效的 callback 內自動複製（成功的話 modal 內按鈕就會顯示 ✓ 已複製）
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(data.deckCode);
          exportCopyFlag = 'copied';
        }
      } catch { /* ignore — 玩家可手動點 modal 內「複製」按鈕 */ }
      showExportCodeModal = true;
    } catch (e) {
      // v6.230：逾時被中止時給玩家看得懂的訊息，不顯示 AbortError 原文。
      //   走到這裡代表連後端的分段訊息都沒收到；發行是否已在官網完成無法確認，一併提醒。
      if (e instanceof DOMException && e.name === 'AbortError') {
        void uiAlert('匯出失敗：官網或伺服器回應太慢，請稍後再試。\n（若官網當時其實已完成發行，重試會多產生一份新的官網牌組紀錄）');
        return;
      }
      void uiAlert(`匯出失敗：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      clearTimeout(twExportTimer);
      twCodeExportLoading = false;
    }
  }

  // v4.974: modal 內「複製」按鈕 — 玩家點下時必定在 user-gesture context，clipboard API 成功率高
  async function copyExportedCode() {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(exportedDeckCode);
        exportCopyFlag = 'copied';
        // 2 秒後恢復 idle，讓玩家可重複複製（例如想分享多次）
        setTimeout(() => { if (exportCopyFlag === 'copied') exportCopyFlag = 'idle'; }, 2000);
        return;
      }
    } catch { /* fall through */ }
    // fallback: 用 textarea + execCommand('copy')（老瀏覽器 / 不安全 context）
    try {
      const ta = document.createElement('textarea');
      ta.value = exportedDeckCode;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      exportCopyFlag = ok ? 'copied' : 'failed';
      if (ok) setTimeout(() => { if (exportCopyFlag === 'copied') exportCopyFlag = 'idle'; }, 2000);
    } catch {
      exportCopyFlag = 'failed';
    }
  }

  function closeExportCodeModal() {
    showExportCodeModal = false;
  }

  async function importFromText() {
    if (!importTextInput.trim()) return;

    const lines = importTextInput.split('\n');
    const entries: { cardId: string; count: number }[] = [];
    const errors: string[] = [];
    const ambiguities: { name: string; used: string; alternatives: string[] }[] = [];
    let deckName = '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      // Comment line: optional deck name
      if (line.startsWith('//') || line.startsWith('#')) {
        if (!deckName) deckName = line.replace(/^\/\/\s*|^#\s*/, '').trim();
        continue;
      }
      // Format C（最精確，bookmarklet 輸出）：{count} {name} #{cardId}
      const mId = line.match(/^(\d+)\s+(.+?)\s+#(\d+)$/);
      // Format A（完整）：{count} {name} {setCode} {collectorNumber}
      // v3.831: setCode 允許含 `-` — 修玩家回報「呱呱泡蛙 M-P-J 089/M-P」與
      //   「基本【水】能量 M-P-J 098/M-P」無法匯入。原 regex 是 [A-Za-z0-9]+ 不含 `-`，
      //   M-P-J / SV-P-I / SV-P-H 等 promo setCode 全 fall through 到簡易格式而失敗。
      const mFull = !mId ? line.match(/^(\d+)\s+(.+?)\s+([A-Za-z0-9-]+)\s+(\S+)$/) : null;
      // Format B（簡易）：{count} {name}  / {count}x{name}  / {count} × {name}
      const mSimple = (!mId && !mFull) ? line.match(/^(\d+)\s*[x×]?\s+(.+?)$/) : null;
      // v3.832 Format D（無張數的完整格式）：{name} {setCode} {collectorNumber}
      //   玩家從官方頁面或別處複製可能漏掉開頭張數。預設補 1 張並警示「請手動調整數量」。
      //   ※ 注意 order — mFull / mSimple 都失敗才走這條，避免吃到正常含張數的格式。
      const mNoCount = (!mId && !mFull && !mSimple) ? line.match(/^(.+?)\s+([A-Za-z0-9-]+)\s+(\S+)$/) : null;
      // v4.912 Format E（從 admin 對戰紀錄複製出來的格式）：
      //   「卡名 卡包代號 · 卡號 · 賽季 × 張數」（卡名在前，數量在尾，· 與 × 為 unique markers）
      //   例：「怨影娃娃 M5 · 031/081 · J × 2」「月月熊 赫月 ex SV5a · 052/066 · H × 1」
      //   regex 末尾的 ([GHIJ]) 限定賽季標籤避免吃到其他單字母。
      const mAdmin = (!mId && !mFull && !mSimple && !mNoCount)
        ? line.match(/^(.+)\s+(\S+)\s+·\s+(\S+)\s+·\s+([GHIJ])\s+×\s+(\d+)$/)
        : null;

      let card: Card | undefined;
      let countStr = '';
      let label = '';

      if (mId) {
        countStr = mId[1];
        // v6.194：貼卡表指到已下架的 id（例：港版 18965）→ 換成開放的台版那張。
        //   下架卡仍在 poolById 裡（已存牌組要畫得出來），所以**不能**直接 get，
        //   否則匯入等於幫玩家新增了一張選不到的卡。
        const cardId = resolvePlayerFacingCardId(mId[3]);
        const name = mId[2].trim();
        card = poolById.get(cardId);
        label = `${name} (id=${mId[3]})`;
        // Fallback：cardId 找不到（可能是標外卡或更早 set），改用同名卡替代
        if (!card) {
          const fallback = pool.find(c => c.name === name);
          if (fallback) {
            card = fallback;
            ambiguities.push({
              name,
              used: `${fallback.setCode} · ${fallback.collectorNumber} (自動替代)`,
              alternatives: [`原版本 id=${cardId} 不在 H/I/J 標池 — 若是基本能量或同名卡效果通常相同`],
            });
          }
        }
      } else if (mFull) {
        countStr = mFull[1];
        const setCode = mFull[3];
        const collectorNumber = mFull[4];
        card = findPrinting(poolBySetNum, mFull[2], setCode, collectorNumber);
        label = `${setCode} ${collectorNumber}`;
        // v6.194：卡包代號／卡號會因為官方 metadata 更正而改變（本版就把 8 張基本能量的
        //   卡號改成官方的 GRA/FIR/… 字母編號、並把另外 8 張搬到 SV-P-J）。舊的文字牌表
        //   會因此對不上 (setCode, 卡號) ⇒ 退回卡名精確比對（與下方 Format E 同一手法），
        //   免得玩家手上存的牌表整份匯不進來。
        if (!card) {
          const nm = mFull[2].trim();
          const exact = pool.filter(c => c.name === nm);
          if (exact.length >= 1) {
            card = firstPrintingCard(exact);   // ⭐v6.739：同印刷多 id 與主路徑選同一個
            ambiguities.push({
              name: nm,
              used: `${card!.setCode} · ${card!.collectorNumber}（自動替代，原 ${setCode} ${collectorNumber} 不在牌池）`,
              alternatives: otherPrintingLabels(exact, card),
            });
          }
        }
      } else if (mSimple) {
        countStr = mSimple[1];
        const name = mSimple[2].trim();
        label = name;
        // 依名稱精確匹配 — 若同名多張，記錄歧義，取第一張但警告
        const exact = pool.filter(c => c.name === name);
        if (exact.length === 0) {
          // v6.004：放寬比對 — 去【】/[]/空白正規化(基本能量「基本火能量」/「基本【火】能量」/「火能量」皆可)
          const normNm = (s: string) => s.replace(/[【】\[\]\s]/g, '');
          const nname = normNm(name);
          const relaxed = nname ? pool.filter(c => normNm(c.name) === nname) : [];
          if (relaxed.length >= 1) {
            card = relaxed[0];
            if (relaxed.length > 1) ambiguities.push({ name, used: `${relaxed[0].setCode} · ${relaxed[0].collectorNumber}`, alternatives: relaxed.slice(1).map(c => `${c.setCode} · ${c.collectorNumber}`) });
          } else {
            card = pool.find(c => c.name.includes(name)) ?? (nname ? pool.find(c => normNm(c.name).includes(nname)) : undefined);
          }
        } else if (exact.length === 1) {
          card = exact[0];
        } else {
          // 多個版本：取第一張（⭐v6.739：同印刷多 id 時用中央 firstPrintingCard 固定選同一個），並收集歧義提示
          card = firstPrintingCard(exact);
          // ⭐v6.739：同名的卡其實都是同一個印刷（只是官網給了多個 id）⇒ 沒有真的歧義，不跳確認視窗
          const others = otherPrintingLabels(exact, card);
          if (others.length > 0) ambiguities.push({
            name,
            used: `${card!.setCode} · ${card!.collectorNumber}`,
            alternatives: others,
          });
        }
      } else if (mNoCount) {
        // v3.832: 無張數格式 — 預設 1 張 + 加 ambiguities 警示
        countStr = '1';
        const name = mNoCount[1].trim();
        const setCode = mNoCount[2];
        const collectorNumber = mNoCount[3];
        card = findPrinting(poolBySetNum, name, setCode, collectorNumber);
        label = `${setCode} ${collectorNumber}`;
        // v6.194：同 Format A —— 官方 metadata 更正後舊牌表的 (setCode, 卡號) 會對不上，退回卡名比對。
        if (!card) {
          const exact = pool.filter(c => c.name === name);
          if (exact.length >= 1) card = firstPrintingCard(exact);   // ⭐v6.739
        }
        if (card) {
          ambiguities.push({
            name,
            used: `${card.setCode} · ${card.collectorNumber}（自動補 1 張）`,
            alternatives: [`原始輸入未指定張數 — 匯入後請手動調整數量`],
          });
        }
      } else if (mAdmin) {
        // v4.912: admin 對戰紀錄格式 — 用 (setCode, collectorNumber) 精準對到牌池
        // 找不到時 fall back 到名稱模糊匹配，避免少數版本差異卡到匯入流程
        const name = mAdmin[1].trim();
        const setCode = mAdmin[2];
        const collectorNumber = mAdmin[3];
        countStr = mAdmin[5];
        card = findPrinting(poolBySetNum, name, setCode, collectorNumber);
        label = `${setCode} ${collectorNumber}`;
        if (!card) {
          // fallback：同名取一張（與 Format B 行為一致）
          const exact = pool.filter(c => c.name === name);
          if (exact.length >= 1) {
            card = firstPrintingCard(exact);   // ⭐v6.739
            ambiguities.push({
              name,
              used: `${card!.setCode} · ${card!.collectorNumber}（自動替代，原 ${setCode}-${collectorNumber} 不在牌池）`,
              alternatives: otherPrintingLabels(exact, card),
            });
          }
        }
      } else {
        errors.push(`無法解析：「${line}」\n  → 每行需以「張數」開頭，例如：4 呱呱泡蛙 M-P-J 089/M-P`);
        continue;
      }

      if (!card) {
        errors.push(`找不到：${label}`);
        continue;
      }
      const count = Math.max(1, parseInt(countStr, 10));
      const existing = entries.find((e) => e.cardId === card!.id);
      if (existing) existing.count += count;
      else entries.push({ cardId: card.id, count });
    }

    // 歧義提示：同名多張時，告訴使用者匯入了哪張、還有哪些選擇
    if (ambiguities.length > 0) {
      const msg = `⚠ 以下 ${ambiguities.length} 張卡有多個版本，已自動取第一張：\n\n`
        + ambiguities.map(a =>
            `• ${a.name}\n   使用：${a.used}` + (a.alternatives.length ? `\n   其他版本：${a.alternatives.join(', ')}` : '')
          ).join('\n\n')
        + `\n\n若要使用特定版本，請改用「卡名 #cardId」格式（建議從官方網站透過書籤列匯入，會自動帶 cardId）。\n\n要繼續匯入嗎？`;
      if (!(await uiConfirm(msg, { okText: '繼續匯入' }))) return;
    }

    if (errors.length > 0) {
      const msg = `以下 ${errors.length} 張卡片找不到，是否繼續匯入其餘卡片？\n\n${errors.slice(0, 10).join('\n')}${errors.length > 10 ? `\n…（共 ${errors.length} 筆）` : ''}`;
      if (!(await uiConfirm(msg, { okText: '匯入其餘卡片' }))) return;
    }
    if (entries.length === 0) { void uiAlert('沒有找到任何可匯入的卡片'); return; }

    // v6.094：匯入的來源（卡名／setCode+編號／官方書籤 cardId）都只會對到左半那張 →
    //   直接存會變成「左 4 右 0」，玩家一匯入就看到「左右要成套」的紅字。這裡先攤成左右各半（冪等）。
    const d = splitTwoCardStadiumEntries({ ...newDeck(deckName || '匯入牌組'), entries });
    addDeckOnTop(d);
    activeId = d.id;
    setDirty(d.id);  // v5.114
    showTextModal = false;
    importTextInput = '';
  }

  // ── Auth actions ───────────────────────────────────────────────────────
  function openAuthModal() {
    authTab = isAnonymous ? 'upgrade' : 'login';
    authEmail = '';
    authPassword = '';
    authError = null;
    showAuthModal = true;
  }

  /** 匿名帳號升級為 Email 帳號（保留現有 uid 與牌組；同 UID 升級也必須遞增 revision 並主動觸發遷移同步） */
  async function upgradeAccount() {
    if (authLoading || $googleAuthBusy) return;
    if (!authEmail || !authPassword) { authError = '請輸入 Email 和密碼'; return; }
    authLoading = true; authError = null;
    try {
      const credential = EmailAuthProvider.credential(authEmail, authPassword);
      const result = await linkWithCredential(auth.currentUser!, credential);
      showAuthModal = false;
      authPassword = '';
      googleAuthRevision.update((v) => v + 1);
      await triggerMemberSyncAfterAuth(result?.user ?? auth.currentUser);
    } catch (e: any) {
      authError = friendlyAuthError(e.code);
    } finally { authLoading = false; }
  }

  /** 用 Email 登入（切換帳號，從雲端載入該帳號的牌組） */
  async function loginWithEmail() {
    if (authLoading || $googleAuthBusy) return;
    if (!authEmail || !authPassword) { authError = '請輸入 Email 和密碼'; return; }
    authLoading = true; authError = null;
    try {
      const result = await signInWithEmailAndPassword(auth, authEmail, authPassword);
      showAuthModal = false;
      authPassword = '';
      googleAuthRevision.update((v) => v + 1);
      await triggerMemberSyncAfterAuth(result?.user ?? auth.currentUser);
    } catch (e: any) {
      authError = friendlyAuthError(e.code);
    } finally { authLoading = false; }
  }

  /** 登出（回到匿名狀態） */
  async function handleSignOut() {
    const signOutUid = auth.currentUser?.uid;
    if ($googleAuthBusy) return;
    const msg = dirtyDeckIds.size > 0
      ? `尚有 ${dirtyDeckIds.size} 個牌組尚未同步至雲端，確定要登出嗎？登出後將改回匿名本機模式。`
      : '確定登出？登出後將以匿名模式繼續使用。';
    if (!(await uiConfirm(msg, { okText: '登出' }))) return;
    if ($googleAuthBusy) return;   // ⭐v6.717 視窗開著時已經在登入／登出中
    // ⭐v6.780 確認視窗開啟期間另一分頁可能已換帳號，不能清掉新帳號的牌組。
    if (!signOutUid || auth.currentUser?.uid !== signOutUid) return;
    _authSessionEpoch++;
    authGeneration.invalidate();
    for (const timer of pushTimers.values()) clearTimeout(timer);
    pushTimers.clear();
    pendingPushes.clear();
    dirtyDeckIds = new Set();
    syncStatus = 'idle';
    syncError = null;
    _lastManualMemberSync = { uid: '', at: 0 };
    // 登出後隔離前帳號的本機快取（僅保留匿名自建牌組與匿名常用清單），避免共用瀏覽器殘留或跨帳號誤認
    const iso = isolateCrossAccountLocalStorage(null);
    if (!iso.save.ok) { recordLocalSaveResult(iso.save, 'all'); void uiAlert(iso.save.error); return; }
    decks = iso.isolatedDecks;
    activeId = decks[0]?.id ?? null;
    if (iso.clearedFavorites) favorites = new Set();
    recordLocalSaveResult(iso.save);
    await signOut(auth);
    // onAuthStateChanged 會觸發並以匿名重新登入
  }

  // v3.92 忘記密碼：寄送 Firebase 重設信
  async function sendResetEmail() {
    if (authLoading || $googleAuthBusy) return;
    if (!authEmail) { authError = '請輸入 Email'; return; }
    authLoading = true; authError = null; resetEmailSent = false;
    try {
      await sendPasswordResetEmail(auth, authEmail);
      resetEmailSent = true;
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code ?? '';
      authError = friendlyAuthError(code);
    } finally { authLoading = false; }
  }

  // v3.92 開啟更改密碼 modal（已登入且非匿名用戶）
  function openChangePasswordModal() {
    cpOldPassword = '';
    cpNewPassword = '';
    cpNewPasswordConfirm = '';
    cpError = null;
    cpSuccess = false;
    showChangePasswordModal = true;
  }

  // v3.92 送出更改密碼：reauthenticate 舊密碼 → updatePassword 新密碼
  async function submitChangePassword() {
    if (cpLoading || authLoading || $googleAuthBusy) return;
    if (!cpOldPassword || !cpNewPassword) { cpError = '請輸入舊密碼與新密碼'; return; }
    if (cpNewPassword.length < 6) { cpError = '新密碼至少需要 6 個字元'; return; }
    if (cpNewPassword !== cpNewPasswordConfirm) { cpError = '兩次輸入的新密碼不一致'; return; }
    const user = auth.currentUser;
    const passwordEmail = authUiState(user).passwordEmail; // v6652：驗證密碼登入方式的信箱，不使用 Google 信箱。
    if (!user || !passwordEmail) { cpError = '請使用具密碼登入方式的帳號'; return; }
    if (cpNewPassword === cpOldPassword) { cpError = '新密碼不能與舊密碼相同'; return; }
    cpLoading = true; cpError = null;
    try {
      // 先用舊密碼 reauthenticate（Firebase 對敏感操作要求最近一次登入認證）
      const cred = EmailAuthProvider.credential(passwordEmail, cpOldPassword);
      await reauthenticateWithCredential(user, cred);
      // 通過後 updatePassword
      await updatePassword(user, cpNewPassword);
      cpSuccess = true;
      cpOldPassword = '';
      cpNewPassword = '';
      cpNewPasswordConfirm = '';
    } catch (e: unknown) {
      const code = (e as { code?: string })?.code ?? '';
      cpError = friendlyAuthError(code);
    } finally { cpLoading = false; }
  }

  function friendlyAuthError(code: string): string {
    const map: Record<string, string> = {
      'auth/email-already-in-use': '此 Email 已被其他帳號使用',
      'auth/invalid-email': 'Email 格式不正確',
      'auth/weak-password': '密碼至少需要 6 個字元',
      'auth/wrong-password': '密碼錯誤',
      'auth/user-not-found': '找不到此 Email 的帳號',
      'auth/too-many-requests': '嘗試次數過多，請稍後再試',
      'auth/credential-already-in-use': '此帳號已存在，請直接登入',
      'auth/invalid-credential': '帳號或密碼錯誤',
      'auth/requires-recent-login': '此操作需要最近一次登入認證，請重新登入後再試',
      'auth/missing-email': '請輸入 Email',
      'auth/network-request-failed': '網路連線失敗，請檢查網路後重試',
    };
    return map[code] ?? `操作失敗（${code}）`;
  }

  // ── Card preview ───────────────────────────────────────────────────────
  function openPreview(card: Card) { pickerPreview = card; }
  function closePreview() { pickerPreview = null; }
  // v4.988: modal 內進化鏈 click 切換 preview 到該名字第一張卡
  function switchPreviewToName(name: string) {
    const card = pool.find(c => c.name === name);
    if (card) pickerPreview = card;
  }
  // v4.988: 目前預覽卡的進化鏈分階
  const previewChain = $derived.by(() => {
    if (!pickerPreview) return [];
    // v5.358: 化石(Trainer/Item)也是進化鏈起點（如 陳舊的顎之化石 → 寶寶暴龍 → 怪顎龍），放行讓化石
    //   詳細頁也顯示進化鏈。一般物品卡無寶可夢由它進化 → getEvolutionChainGrouped 回鏈長 1 → 不顯示，安全。
    if (pickerPreview.supertype !== 'Pokemon'
        && !(pickerPreview.supertype === 'Trainer' && pickerPreview.subtype === 'Item')) return [];
    return getEvolutionChainGrouped(pickerPreview.name, pool);
  });
  // v4.989: 目前預覽卡的所有同名變體（不同 setCode/collectorNumber 的版本）
  const sameNameVariants = $derived.by(() => {
    if (!pickerPreview) return [] as Card[];
    return pool.filter(c => c.name === pickerPreview!.name);
  });
  // v4.989: 在同名變體之間 cycle（左右導航按鈕 + 鍵盤 ←/→ 共用）
  function cycleVariant(dir: 1 | -1) {
    if (!pickerPreview) return;
    if (sameNameVariants.length <= 1) return;
    const idx = sameNameVariants.findIndex(c => c.id === pickerPreview!.id);
    if (idx < 0) return;
    const newIdx = (idx + dir + sameNameVariants.length) % sameNameVariants.length;
    pickerPreview = sameNameVariants[newIdx];
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      // v2.129：先關 lightbox，再關 preview（疊加狀態）
      if (lightboxUrl) { closeLightbox(); return; }
      closePreview();
      return;
    }
    // v4.989: modal 開且 lightbox 未開時，←/→ cycle 同名變體
    if (pickerPreview && !lightboxUrl) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); cycleVariant(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cycleVariant(1); }
    }
  }

  // Sum of the active deck, used for the running count in the header.
  const totalCount = $derived(
    active ? active.entries.reduce((n, e) => n + e.count, 0) : 0
  );

  // Entries paired with their Card for display. Filter out unresolved ids.
  // v3.35：把 typeof active.entries[number] 抽出 type alias，避免在 narrow 後的 type-position
  // 仍因「type expression 不走 control-flow narrowing」被 ts 警告 active 可能 null。
  // ⭐v6.485 🎲 測抽視窗
  let showOpeningSim = $state(false);
  const activeEntries = $derived.by(() => {
    type DeckEntry = { cardId: string; count: number };
    if (!active) return [] as { entry: DeckEntry; card: Card }[];
    const result: { entry: DeckEntry; card: Card }[] = [];
    for (const entry of active.entries) {
      const card = poolById.get(entry.cardId);
      if (card) result.push({ entry, card });
    }
    // v5.363：細分類排序 寶可夢 → 物品 → 支援者 → 競技場 → 能量（當時與棄牌區 / 牌庫 picker 同一套順序；⭐v6.597 起寶可夢道具分出來排在物品後面，對戰頁的 picker 沒有跟著改），
    //   同類內依卡名。原本訓練家全歸一類(物品/支援者/競技場混在一起)，現在分開方便檢視。
    // ⭐v6.594：判準搬到 $lib/decks/deck-order.ts（牌組公布欄明細共用同一份，站長選「共用一份」），行為不變。
    result.sort((a, b) => compareDeckCards(a.card, b.card));
    return result;
  });
</script>

<svelte:window onkeydown={onKeydown} />

<main>
<PresetCatalog onupdate={(items) => { PRESET_DECKS = items; }} />
  <!-- ⭐v6.507 全站頁首統一：標題＋捷徑 → 副標 → 帳號列（PageHeader／AccountBar 共用元件） -->
  <PageHeader title="🧩 牌組編輯器" sub={`Standard · ${REG_MARK_ORDER.join(' / ')} 標`} cls="page-head">
    {#snippet actions()}
      <!-- v6.139：牌組公布欄入口 -->
      <a href="{base}/deck-posts" class="to-board">📋 牌組公布欄</a>
    {/snippet}
  </PageHeader>
  <!-- ⭐v6.733 帳號列搬到全站帳號區塊（網頁版頂端列最右邊／手機底部選單最右邊，見 registerAccountPage）。
       這頁只留「未存檔／離線」的提醒（不提醒的話玩家可能沒存就離開）；平常同步正常時不佔版面。 -->
  {#if dirtyDeckIds.size > 0 || syncStatus === 'error'}
    <div class="deck-sync-hint"><AccountBar {syncStatus} {syncError} unsaved={dirtyDeckIds.size} /></div>
  {/if}

  {#if poolError}
    <p class="error">載入卡池失敗：{poolError}</p>
  {/if}

  <div class="layout">
    <!-- ── Deck list (left rail) ────────────────────────────────────── -->
    <aside class="rail" use:deckSortDrag={{ itemSelector: 'ul.deck-list:not(.preset-list) > li[data-deck-sort-item]', exclude: '.deck-reorder-btn, .icon', onMove: moveDeckTo }}>
      <div class="rail-head">
        <strong>我的牌組</strong>
        <div class="rail-actions">
          <button class="small" onclick={createDeck}>+ 新增</button>
          {#if recoveryCount > 0}<button class="small" onclick={downloadLocalRecovery} title="下載先前保留的牌組，透過匯入JSON還原">保留牌組</button>{/if}
          <button class="small cloud-btn" class:has-dirty={dirtyDeckIds.size > 0} onclick={saveAllDecksToCloud} title={isAnonymous ? '儲存至目前瀏覽器本機（匿名模式不會上傳雲端）' : (dirtyDeckIds.size > 0 ? `有 ${dirtyDeckIds.size} 個牌組待存檔（連同常用卡牌一起存）` : '將牌組與常用卡牌存檔至雲端')}>存檔{#if dirtyDeckIds.size > 0} ●{/if}</button>
          <button class="small cloud-btn" onclick={loadAllDecksFromCloud} title={isAnonymous ? '登入或建立帳號後可從雲端讀取牌組' : '從雲端重新讀取牌組與常用卡牌'}>讀取</button>
        </div>
      </div>
      <DecksSyncBanner anonymous={isAnonymous} initializing={authInitializing} {syncStatus} {syncError} {localSaveError} onOpenAuth={openAuthModal} onRetrySync={retryMemberSync} />
      <ul class="deck-list">
        {#each decks as d (d.id)}
          <li class:active={d.id === activeId} data-deck-sort-item data-deck-id={d.id}>
            <!-- v5.320: 改 ⬆️⬇️ 按鈕排序 (取代 v5.311~v5.319 拖曳, 跨裝置 100% 可靠)
                 ⭐v6.460：另外可以按住整列拖曳（電腦按住拖、手機長按 0.3 秒再拖；見 deck-sort-drag.ts）。▲▼ 保留當備援。 -->
            <div class="deck-reorder-col">
              <button class="deck-reorder-btn" title="上移"
                disabled={decks[0]?.id === d.id}
                onclick={(e) => { e.stopPropagation(); moveDeckUp(d.id); }}
                aria-label="上移">▲</button>
              <button class="deck-reorder-btn" title="下移"
                disabled={decks[decks.length - 1]?.id === d.id}
                onclick={(e) => { e.stopPropagation(); moveDeckDown(d.id); }}
                aria-label="下移">▼</button>
            </div>
            <button class="deck-pick" onclick={() => (activeId = d.id)}>
              <span class="deck-name">{d.name || '(未命名)'}</span>
              <span class="deck-size">
                {d.entries.reduce((n, e) => n + e.count, 0)} / 60
              </span>
            </button>
            <!-- v6.267：戰績（🔍）就放在刪除（✕）旁邊。
                 哨兵缺席／這個 build 沒有 Oracle API 時整顆藏起來，不顯示壞掉的 UI。 -->
            {#if !statsHidden}
              <button
                class="icon deck-stats-btn"
                onclick={() => openDeckStats(d)}
                title="查看這副牌的戰績"
                aria-label="查看牌組戰績"
              >🔍</button>
            {/if}
            <button
              class="icon"
              onclick={() => removeDeck(d.id)}
              title="刪除"
              aria-label="刪除牌組"
            >×</button>
          </li>
        {/each}
      </ul>

      <!-- v2.13：內建預組（唯讀檢視）；v4.983 改 <details> 預設摺疊 -->
      {#if PRESET_DECKS.length > 0}
        <details class="preset-section">
          <summary class="preset-summary">🎴 內建預組（唯讀）<span class="preset-count">{PRESET_DECKS.length} 套</span></summary>
        <ul class="deck-list preset-list">
          {#each PRESET_DECKS as d (d.id)}
            <li class:active={d.id === activeId}>
              <button class="deck-pick" onclick={() => (activeId = d.id)} title="檢視預組內容（點『複製』可改成自己的牌組）">
                <span class="deck-name">🔒 {d.name}</span>
                <span class="deck-size">
                  {d.entries.reduce((n, e) => n + e.count, 0)} / 60
                </span>
              </button>
            </li>
          {/each}
        </ul>
        </details>
      {/if}
    </aside>

    <!-- ── Deck detail ──────────────────────────────────────────────── -->
    <section class="deck-pane">
      {#if !active}
        <p>請從牌組清單選擇或新增牌組。</p>
      {:else}
        <div class="deck-header">
          <input
            class="deck-title"
            aria-label="牌組名稱"
            value={active.name}
            placeholder="牌組名稱"
            oninput={(e) => renameActive((e.target as HTMLInputElement).value)}
            readonly={isPresetActive}
            title={isPresetActive ? '內建預組不可改名；請先複製一份' : ''}
          />
          <span class="count" class:bad={totalCount !== 60}>{totalCount} / 60</span>
          <div class="deck-actions">
            <!-- ⭐v6.755 分成三排、每一顆等寬（排版在 DeckToolRow）；完整名稱放在 aria-label 與 title -->
            {#snippet exportRest()}
              <button class="small" onclick={openTextExport} disabled={!active || active.entries.length === 0} aria-label="匯出文字/圖片">文字／圖片</button>
              <button class="small" onclick={exportDeckSheet} disabled={!active || active.entries.length === 0 || !poolReady} aria-label="匯出套牌構築表" title="產生可列印的套牌構築表（道館賽報名用）">構築表</button>
              <button class="small" onclick={exportJson} aria-label="匯出 JSON">JSON</button>
            {/snippet}
            {#if isPresetActive}
              <span class="preset-badge" title="內建預組，僅供檢視">🔒 預組（唯讀）</span>
              <DeckToolRow label="匯出">{@render exportRest()}</DeckToolRow>
              <DeckToolRow label="管理"><button class="small primary" onclick={copyPresetToMine} aria-label="複製到我的牌組" title="複製到我的牌組，就可以修改">複製</button></DeckToolRow>
            {:else}
              <DeckToolRow label="匯入">
                <!-- v4.970：直接貼官網代碼匯入（XXXXXX-XXXXXX-XXXXXX 格式），透過 Oracle backend 爬解 -->
                <button class="small primary" onclick={importFromTwOfficialCode} disabled={!poolReady || twCodeImportLoading} aria-label="官網代碼匯入" title="貼上台灣官網牌組代碼（如 BYkvfk-zjikXf-SGtfpc）自動匯入">{twCodeImportLoading ? '⏳ 解析中…' : '官網代碼'}</button>
                <!-- v4.972：官網代碼匯入取代了書籤工具流程，舊按鈕隱藏但保留 code -->
                <button class="small primary" hidden onclick={openOfficialImport} disabled={!poolReady} title="從官方訓練家網站一鍵匯入牌組（首次需設定書籤）">🔖 從官方匯入</button>
                <button class="small" onclick={openTextImport} disabled={!poolReady} aria-label="匯入文字" title="貼上 PTCG 文字格式（包含官方訓練家網站可透過下方書籤工具一鍵匯入）">文字</button>
                <label class="small file" aria-label="匯入 JSON">
                  JSON
                  <input type="file" accept="application/json" onchange={onFileChosen} />
                </label>
              </DeckToolRow>
              <DeckToolRow label="匯出">
                <!-- v4.973：匯出此牌組成官網代碼（會寫入官網 DB，client 端先 confirm 警告） -->
                <button class="small" onclick={exportToTwOfficialCode} disabled={!active || activeEntries.length === 0 || twCodeExportLoading} aria-label="匯出為官網代碼" title="把此牌組發行到官方訓練家網站並取得分享代碼（會在官網永久留下紀錄）">{twCodeExportLoading ? '⏳ 發行中…' : '官網代碼'}</button>
                {@render exportRest()}
              </DeckToolRow>
              <DeckToolRow label="管理">
                <button class="small" onclick={copyPresetToMine} title="複製一份這副牌組（做 A／B 版用）">複製一份</button>
                <button class="small danger" onclick={clearDeck}>清空</button>
              </DeckToolRow>
            {/if}
          </div>
        </div>

        <!-- ⭐v6.599 先後攻偏好：選這副牌組對戰／報名錦標賽時自動帶入（仍可手動改）。預組唯讀不顯示。 -->
        {#if !isPresetActive}
          {#key active.id}<DeckCoinPref value={active.coinPref} onchange={setActiveCoinPref} />{/key}
        {/if}

        {#if validation}
          <div class="validation" class:ok={validation.legal}>
            {#if validation.legal}
              <span>✓ 合法牌組</span>
            {:else}
              <ul>
                {#each validation.issues as issue}
                  <li>{issue}</li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}

        <!-- ⭐v6.486 牌組備註（換牌組時重建元件 ⇒ 展開狀態跟著那副牌） -->
        {#key active.id}
          <DeckNotes value={active.notes ?? ''} readonly={isPresetActive} onchange={setActiveNotes} />
        {/key}

        <!-- Deck stats bar -->
        <div class="stats-bar">
          <span class="stat pokemon">寶可夢 {deckStats.Pokemon}</span>
          <span class="stat trainer">訓練家 {deckStats.Trainer}</span>
          <span class="stat energy">能量 {deckStats.Energy}</span>
          {#if totalCount >= 7}<button class="small" onclick={() => (showOpeningSim = true)} title="洗牌抽 7 張起手、擺 6 張獎賞，看看手感">🎲 測抽</button>{/if}
          {#if totalCount > 0}
            <div class="stat-track" title="寶可夢 / 訓練家 / 能量">
              {#if deckStats.Pokemon > 0}
                <div class="stat-seg poke" style="width:{(deckStats.Pokemon/60*100).toFixed(1)}%"></div>
              {/if}
              {#if deckStats.Trainer > 0}
                <div class="stat-seg train" style="width:{(deckStats.Trainer/60*100).toFixed(1)}%"></div>
              {/if}
              {#if deckStats.Energy > 0}
                <div class="stat-seg ene" style="width:{(deckStats.Energy/60*100).toFixed(1)}%"></div>
              {/if}
            </div>
          {/if}
        </div>

        {#if active.entries.length === 0}
          <p class="empty">尚未加入任何卡片。請從右側搜尋並點擊「+」加入。</p>
        {:else}
          <ul class="deck-entries">
            {#each activeEntries as { entry, card } (card.id)}
              <li class="entry" data-st={card.supertype}>
                <button class="entry-thumb" onclick={() => openPreview(card)} title="查看詳情">
                  <!-- v6.092：這裡本來 v6.091 想依份數把左右半並排，但 .entry 的第一個 grid 欄
                       是固定 40px（:2621），塞 N 張 40px 圖會被壓成細條或整排溢出蓋到卡名 →
                       撤回成單張、固定顯示左半（與下方卡片選擇區一致）。
                       牌組清單要怎麼呈現「左 N 張／右 N 張」需要重新設計版面，待 Wilson 拍板。 -->
                  <img use:retryImg={card.imageUrl} src={cardThumb(card.imageUrl)} alt={card.name} loading="lazy"
                    class:legend-half-l={twoCardStadiumSide(card.id) === 0}
                    class:legend-half-r={twoCardStadiumSide(card.id) === 1} />
                </button>
                <div class="entry-meta">
                  <div class="entry-name">{card.name}</div>
                  <div class="entry-sub">
                    {card.setCode} · {card.collectorNumber}
                    {#if card.regulationMark}· {card.regulationMark}{/if}
                  </div>
                </div>
                <div class="counter">
                  <button class="icon" onclick={() => removeCard(card.id)} disabled={isPresetActive}>−</button>
                  <span>{entry.count}</span>
                  <button
                    class="icon"
                    onclick={() => addCard(card)}
                    disabled={isPresetActive || (!isBasicEnergy(card) && entry.count >= 4)}
                  >+</button>
                </div>
              </li>
            {/each}
          </ul>
        {/if}
      {/if}
    </section>

    <!-- ── Card picker ──────────────────────────────────────────────── -->
    <section class="picker">
      <div class="pk-filters">
        <div class="pk-search-row">
          <input
            class="pk-search"
            aria-label="搜尋卡牌"
            title={SEARCH_SYNTAX_HINT}
            placeholder={searchMode === 'normal'
              ? '搜尋卡名、招式名、特性名、卡號...'
              : keywordScope === 'attacks'
              ? '關鍵字搜尋招式名 / 招式效果敘述...'
              : keywordScope === 'abilities'
              ? '關鍵字搜尋特性名 / 特性效果敘述...'
              : '關鍵字搜尋（招式 + 特性 + 效果文字 + rules）...'}
            bind:value={search}
          />
          <!-- v4.954：單一 <select> 取代雙按鈕；4 選項涵蓋 一般 / 關鍵字-不限/招式/特性 -->
          <select
            class="pk-mode-select"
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
          <button type="button" class="pk-filter-toggle" class:has-active={activeFilterCount > 0}
            aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>{filterToggleLabel(activeFilterCount, filtersOpen)}</button>
        {/if}
        {#if showFilters}
        <!-- <<< v6497-mobile-filter-toggle -->
        <div class="pk-chip-row" role="group" aria-label="分類">
          <span class="pk-label">分類：</span>
          <div class="pk-options">
          <button class="pk-chip" class:active={selectedCategories.size === 0}
            onclick={clearCategories}>全部</button>
          {#each CATEGORY_ORDER as cat (cat)}
            <button class="pk-chip" class:active={selectedCategories.has(cat)}
              onclick={() => toggleCategory(cat)}>{CATEGORY_LABEL[cat]}</button>
          {/each}
          </div>
        </div>
        {#if showMoreFilters}
        <div class="pk-chip-row" role="group" aria-label="標籤">
          <span class="pk-label">標籤：</span>
          <div class="pk-options">
          <button class="pk-chip pk-chip-tag" class:active={selectedTags.size === 0}
            onclick={clearTags}>不限</button>
          {#each TAG_ORDER as tag (tag)}
            <button class="pk-chip pk-chip-tag" class:active={selectedTags.has(tag)}
              onclick={() => toggleTag(tag)}>{tag}</button>
          {/each}
          </div>
        </div>
        {/if}
        <div class="pk-chip-row" role="group" aria-label="屬性">
          <span class="pk-label">屬性：</span>
          <div class="pk-options">
          <button class="pk-chip pk-chip-type" class:active={selectedTypes.size === 0}
            onclick={clearTypes}>不限</button>
          {#each ENERGY_ORDER as etype (etype)}
            <button class="pk-chip pk-chip-type" class:active={selectedTypes.has(etype)}
              onclick={() => toggleType(etype)} style:--type-bg={ENERGY_COLOR[etype]} style:--type-fg={ENERGY_TEXT_COLOR[etype]}>
              <span class="pk-type-dot" style:background={ENERGY_COLOR[etype]} style:color={ENERGY_TEXT_COLOR[etype]}>{ENERGY_LABEL[etype]}</span>
            </button>
          {/each}
          </div>
        </div>
        {#if !narrowView.current}
          <button type="button" class="pk-more-toggle" class:has-active={moreFilterCount > 0}
            aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>{filterToggleLabel(moreFilterCount, filtersOpen).replace('篩選', '更多篩選')}</button>
        {/if}
        {#if showMoreFilters}
        <div class="pk-chip-row" role="group" aria-label="階段">
          <span class="pk-label">階段：</span>
          <div class="pk-options">
          <button class="pk-chip pk-chip-stage" class:active={selectedStages.size === 0}
            onclick={clearStages}>不限</button>
          {#each STAGE_ORDER as stg (stg)}
            <button class="pk-chip pk-chip-stage" class:active={selectedStages.has(stg)}
              onclick={() => toggleStage(stg)}>{STAGE_LABEL[stg]}</button>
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
        <div class="pk-chip-row" role="group" aria-label="賽季">
          <span class="pk-label">賽季：</span>
          <div class="pk-options">
          <button class="pk-chip pk-chip-mark" class:active={selectedRegMarks.size === 0}
            onclick={clearRegMarks}>不限</button>
          {#each REG_MARK_ORDER as m (m)}
            <button class="pk-chip pk-chip-mark" class:active={selectedRegMarks.has(m)}
              onclick={() => toggleRegMark(m)}>{m} 標</button>
          {/each}
          </div>
        </div>
        <div class="pk-chip-row" role="group" aria-label="常用">
          <span class="pk-label">常用：</span>
          <div class="pk-options">
          <button class="pk-chip pk-chip-fav" class:active={!favoritesOnly}
            onclick={() => favoritesOnly = false}>全部</button>
          <button class="pk-chip pk-chip-fav fav-only" class:active={favoritesOnly}
            onclick={() => favoritesOnly = true}>⭐ 只看常用（{favorites.size}）</button>
          </div>
        </div>
        <div class="pk-chip-row">
          <span class="pk-label">卡包：</span>
          <div class="pk-options">
          <select class="pk-set-select" aria-label="卡包篩選" bind:value={setFilter}>
            <option value="">全部卡包</option>
            {#each sets as s}
              <option value={s.code}>
                {s.regulationMark ?? '?'} · {s.code} {s.name}
              </option>
            {/each}
          </select>
          </div>
        </div>
        {/if}
        {/if}<!-- v6497-mobile-filter-toggle -->
      </div>

      {#if !poolReady}
        <p class="muted">正在載入卡池…</p>
      {:else}
        <p class="muted">{#if activeFilterCount > 0 || search.trim()}符合 {filteredPool.length} 張{/if}</p>
        <ul class="picker-list">
          {#each filteredPool.slice(0, 120) as card (card.id)}
            <li class:previewing={pickerPreview?.id === card.id}>
              <button class="pick-thumb" onclick={() => openPreview(card)} title="查看詳情">
                <!-- v6.091：選擇區每張卡只出現一次、沒有「第幾份」概念 → 固定顯示左半
                     （左半含完整卡名框，代表性最高；點縮圖開 preview 仍看得到整張橫圖）。 -->
                <img use:retryImg={card.imageUrl} src={cardThumb(card.imageUrl)} alt={card.name} loading="lazy"
                  class:legend-half-l={twoCardStadiumSide(card.id) === 0}
                  class:legend-half-r={twoCardStadiumSide(card.id) === 1} />
              </button>
              <button class="pick-meta" onclick={() => openPreview(card)}>
                <div class="pick-name">{card.name}</div>
                <div class="pick-sub">
                  {card.setCode} · {card.collectorNumber}
                  {#if card.regulationMark}
                    <span class="mark mark-{card.regulationMark}">{card.regulationMark}</span>
                  {/if}
                </div>
              </button>
              <!-- v5.312: ⭐ 常用按鈕移到 + 加入按鈕左邊 (Wilson 嫌右上角標擋圖) -->
              <button
                class="icon pick-fav-btn" class:active={isFavorite(card.id)}
                onclick={(e) => { e.stopPropagation(); toggleFavorite(card.id); }}
                title={isFavorite(card.id) ? '取消常用' : '標記為常用卡牌'}
                aria-label={isFavorite(card.id) ? '取消常用' : '標記常用'}>{isFavorite(card.id) ? '★' : '☆'}</button>
              <button
                class="icon add-btn"
                onclick={() => addCard(card)}
                title={isPresetActive ? '預組唯讀' : aceSpecBlocked(card) ? '一副牌最多 1 張 ACE SPEC' : '加入牌組'}
                disabled={isPresetActive || aceSpecBlocked(card)}>+</button>
            </li>
          {/each}
        </ul>
        {#if filteredPool.length > 120}
          <p class="muted tight">僅顯示前 120 張，請縮小搜尋條件。</p>
        {/if}
      {/if}
    </section>
  </div>
</main>

<!-- ── Card preview modal ──────────────────────────────────────────────── -->
{#if pickerPreview}
  {@const pv = pickerPreview}
  {@const pvCount = previewCount}
  {@const pvSameName = active && !isBasicEnergy(pv) && !isAceSpec(pv) ? sameNameTotal(active, pv.name, poolById) : 0}
  {@const pvRemaining = active ? remainingCapacity(active, pv, poolById) : maxCopies(pv)}
  {@const pvMax = pvCount + (pvRemaining === Infinity ? 0 : pvRemaining)}
  <div use:pageScrollLock class="pv-overlay" role="dialog" aria-modal="true" aria-label="卡片詳情"
    onclick={closePreview}>
    <div class="pv-inner" onclick={(e) => e.stopPropagation()}>
      <button class="pv-close" onclick={closePreview} aria-label="關閉">×</button>
      <!-- v4.989: 左右導航按鈕（同名變體 cycle）— 鍵盤 ←/→ 也可用 -->
      {#if sameNameVariants.length > 1}
        <button class="pv-nav pv-nav-prev" onclick={() => cycleVariant(-1)}
          aria-label="上一個版本" title="上一個版本（←）">‹</button>
        <button class="pv-nav pv-nav-next" onclick={() => cycleVariant(1)}
          aria-label="下一個版本" title="下一個版本（→）">›</button>
        <span class="pv-variant-counter">{sameNameVariants.findIndex(c => c.id === pv.id) + 1} / {sameNameVariants.length} 版本</span>
      {/if}

      <!-- Top: image + quick info -->
      <div class="pv-top">
        <button class="pv-img-btn" type="button" onclick={() => openLightbox(pv.imageUrl)} title="點擊放大">
          <img use:retryImg={{ url: pv.imageUrl, width: 900 }} class="pv-img" src={pv.imageUrl} alt={pv.name} />
          <span class="pv-zoom-hint">🔍</span>
        </button>

        <div class="pv-info">
          <h2 class="pv-name">
            {pv.name}
            <!-- v5.310: 常用卡牌大星按鈕 -->
            <button class="pv-fav-btn" class:active={isFavorite(pv.id)}
              onclick={() => toggleFavorite(pv.id)}
              title={isFavorite(pv.id) ? '取消常用' : '加入常用卡牌'}>
              {isFavorite(pv.id) ? '★' : '☆'}
            </button>
          </h2>
          <!-- v4.989: 頂部 +/- 數量按鈕 — 玩家不用 scroll 到底部就能加減牌組 -->
          {#if active && !isPresetActive && !isBasicEnergy(pv)}
            <div class="pv-top-counter">
              <button class="icon" onclick={() => removeCard(pv.id)} disabled={pvCount <= 0} aria-label="減少">−</button>
              <span class="pv-top-count-label">牌組中：<strong>{pvCount} / {pvMax}</strong></span>
              <button class="icon" onclick={() => addCard(pv)}
                title={aceSpecBlocked(pv) ? '一副牌最多 1 張 ACE SPEC' : '加入牌組'}
                disabled={(!isBasicEnergy(pv) && pvCount >= pvMax) || aceSpecBlocked(pv)} aria-label="增加">+</button>
            </div>
          {/if}

          <!-- badges row -->
          <div class="pv-badges">
            {#if pv.pokemonType}
              <span class="type-badge" style="background:{ENERGY_COLOR[pv.pokemonType]};color:{ENERGY_TEXT_COLOR[pv.pokemonType]}">
                {ENERGY_LABEL[pv.pokemonType]}
              </span>
            {/if}
            <span class="sub-badge">{pv.subtype}</span>
            {#if pv.hp}
              <span class="hp-badge">HP {pv.hp}</span>
            {/if}
            {#if pv.regulationMark}
              <span class="mark mark-{pv.regulationMark}">{pv.regulationMark}</span>
            {/if}
          </div>

          {#if pv.evolvesFrom}
            <p class="pv-evolve">進化自：{pv.evolvesFrom}</p>
          {/if}
          <!-- v4.988: 進化鏈視覺化 — 點任一名字切換預覽 -->
          {#if previewChain.length > 1}
            <div class="pv-evo-chain">
              <span class="pv-evo-chain-label">🌱 進化鏈</span>
              <div class="pv-evo-chain-row">
                {#each previewChain as group, gi (group.stage)}
                  {#if gi > 0}<span class="evo-arrow">→</span>{/if}
                  <div class="evo-stage-group">
                    {#each group.names as nm, ni (nm)}
                      {#if ni > 0}<span class="evo-or">／</span>{/if}
                      <button class="evo-card-link" class:current={nm === pv.name}
                        onclick={() => switchPreviewToName(nm)} title="點擊切換預覽">{nm}</button>
                    {/each}
                  </div>
                {/each}
              </div>
            </div>
          {/if}

          <!-- Abilities -->
          {#if pv.abilities?.length}
            <div class="pv-section">
              {#each pv.abilities as ab}
                <div class="pv-ability">
                  <span class="ab-label">{ab.label}</span>
                  <strong class="ab-name">{ab.name}</strong>
                  <p class="ab-effect">{ab.effect}</p>
                </div>
              {/each}
            </div>
          {/if}

          <!-- Attacks -->
          {#if pv.attacks?.length}
            <div class="pv-section">
              {#each pv.attacks as atk}
                <div class="pv-attack">
                  <div class="atk-head">
                    <span class="atk-cost">
                      {#each atk.cost as e}
                        <span class="energy-pip" style="background:{ENERGY_COLOR[e]};color:{ENERGY_TEXT_COLOR[e]}" title={ENERGY_LABEL[e]}>
                          {ENERGY_LABEL[e]}
                        </span>
                      {/each}
                    </span>
                    <strong class="atk-name">{atk.name}</strong>
                    {#if atk.damage}
                      <span class="atk-dmg">{atk.damage}</span>
                    {/if}
                  </div>
                  {#if atk.effect}
                    <p class="atk-effect">{atk.effect}</p>
                  {/if}
                </div>
              {/each}
            </div>
          {/if}

          <!-- Rules text (Trainer / Energy) -->
          {#if pv.rulesText}
            <div class="pv-section pv-rules">{pv.rulesText}</div>
          {/if}

          <!-- Weakness / Resistance / Retreat -->
          {#if pv.weakness || pv.resistance || pv.retreatCost?.length}
            <div class="pv-wrc">
              {#if pv.weakness}
                <span>弱點：
                  <span class="energy-pip sm" style="background:{ENERGY_COLOR[pv.weakness.type]};color:{ENERGY_TEXT_COLOR[pv.weakness.type]}">
                    {ENERGY_LABEL[pv.weakness.type]}
                  </span>
                  {pv.weakness.value}
                </span>
              {/if}
              {#if pv.resistance}
                <span>抵抗力：
                  <span class="energy-pip sm" style="background:{ENERGY_COLOR[pv.resistance.type]};color:{ENERGY_TEXT_COLOR[pv.resistance.type]}">
                    {ENERGY_LABEL[pv.resistance.type]}
                  </span>
                  {pv.resistance.value}
                </span>
              {/if}
              {#if pv.retreatCost?.length}
                <span>撤退：
                  {#each pv.retreatCost as e}
                    <span class="energy-pip sm" style="background:{ENERGY_COLOR[e]};color:{ENERGY_TEXT_COLOR[e]}">{ENERGY_LABEL[e]}</span>
                  {/each}
                </span>
              {/if}
            </div>
          {/if}

          <!-- Set info -->
          <p class="pv-setinfo">{pv.setCode} · {pv.collectorNumber}</p>

          <!-- Deck counter -->
          <div class="pv-counter">
            {#if active}
              <span class="pv-count-label">牌組中：<strong>{pvCount} / {pvMax}</strong></span>
              <button class="icon" onclick={() => removeCard(pv.id)} disabled={isPresetActive || pvCount <= 0}>−</button>
              <button
                class="icon"
                onclick={() => addCard(pv)}
                title={aceSpecBlocked(pv) ? '一副牌最多 1 張 ACE SPEC' : ''}
                disabled={isPresetActive || (!isBasicEnergy(pv) && pvCount >= pvMax) || aceSpecBlocked(pv)}>+</button>
              {#if isPresetActive}<span class="pv-count-label muted" style="margin-left:.5rem">（預組唯讀）</span>{/if}
            {:else}
              <span class="pv-count-label muted">請先選擇牌組</span>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>
{/if}

<!-- ── Auth modal ───────────────────────────────────────────────────────── -->
{#if showAuthModal}
  <div use:pageScrollLock class="pv-overlay" onclick={() => { showAuthModal = false; }}>
    <div class="pv-inner auth-modal" onclick={(e) => e.stopPropagation()}>
      <button class="pv-close" onclick={() => { showAuthModal = false; }} aria-label="關閉">×</button>

      <h3 class="modal-title">帳號管理</h3>
      <GoogleAuthButton user={firebaseUser} disabled={authInitializing || authLoading || cpLoading} oncomplete={(user) => { authPassword = ''; showAuthModal = false; void triggerMemberSyncAfterAuth(user); }} />

      <!-- Tab bar -->
      <div class="auth-tabs">
        <button class:active={authTab === 'upgrade'} onclick={() => { authTab = 'upgrade'; authError = null; }}>
          {isAnonymous ? '🆕 建立新帳號' : '🆕 建立帳號'}
        </button>
        <button class:active={authTab === 'login'} onclick={() => { authTab = 'login'; authError = null; }}>
          🔑 登入現有帳號
        </button>
      </div>

      {#if authTab === 'upgrade'}
        {#if isAnonymous}
          <p class="auth-desc">建立帳號後，你目前的所有牌組將永久保存，換電腦也能繼續使用。</p>
        {:else}
          <p class="auth-desc">為其他裝置建立新帳號。</p>
        {/if}
        <div class="auth-form">
          <input type="email" placeholder="Email" bind:value={authEmail} onkeydown={(e) => e.key === 'Enter' && upgradeAccount()} />
          <input type="password" placeholder="密碼（至少 6 碼）" bind:value={authPassword} onkeydown={(e) => e.key === 'Enter' && upgradeAccount()} />
          {#if authError}<p class="auth-error">{authError}</p>{/if}
          <button class="small primary" onclick={upgradeAccount} disabled={authLoading || $googleAuthBusy}>
            {authLoading ? '處理中…' : isAnonymous ? '建立並綁定帳號' : '建立帳號'}
          </button>
        </div>
      {:else}
        <!-- v3.92：login tab 內 toggle 切換「正常登入」⇄「忘記密碼寄重設信」 -->
        {#if !forgotMode}
          <p class="auth-desc">登入後將從雲端載入該帳號的牌組。</p>
          <div class="auth-form">
            <input type="email" placeholder="Email" bind:value={authEmail} onkeydown={(e) => e.key === 'Enter' && loginWithEmail()} />
            <input type="password" placeholder="密碼" bind:value={authPassword} onkeydown={(e) => e.key === 'Enter' && loginWithEmail()} />
            {#if authError}<p class="auth-error">{authError}</p>{/if}
            <button class="small primary" onclick={loginWithEmail} disabled={authLoading || $googleAuthBusy}>
              {authLoading ? '登入中…' : '登入'}
            </button>
            <button class="auth-link" onclick={() => { forgotMode = true; authError = null; resetEmailSent = false; }}>
              忘記密碼？寄送重設信
            </button>
          </div>
        {:else}
          <p class="auth-desc">輸入註冊時的 Email，我們會寄送密碼重設信到該信箱。</p>
          <div class="auth-form">
            <input type="email" placeholder="Email" bind:value={authEmail} onkeydown={(e) => e.key === 'Enter' && sendResetEmail()} />
            {#if authError}<p class="auth-error">{authError}</p>{/if}
            {#if resetEmailSent}<p class="auth-success">重設信已寄出！請查收信箱（含垃圾郵件夾），點擊信中連結重設密碼。</p>{/if}
            <button class="small primary" onclick={sendResetEmail} disabled={authLoading || $googleAuthBusy}>
              {authLoading ? '寄送中…' : '寄送重設信'}
            </button>
            <button class="auth-link" onclick={() => { forgotMode = false; authError = null; resetEmailSent = false; }}>
              ← 返回登入
            </button>
          </div>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<!-- ── v3.92 Change Password modal ───────────────────────────────────────── -->
{#if showChangePasswordModal}
  <div use:pageScrollLock class="pv-overlay" onclick={() => { showChangePasswordModal = false; }}>
    <div class="pv-inner auth-modal" onclick={(e) => e.stopPropagation()}>
      <button class="pv-close" onclick={() => { showChangePasswordModal = false; }} aria-label="關閉">×</button>
      <h3 class="modal-title">🔑 更改密碼</h3>
      {#if cpSuccess}
        <p class="auth-success">密碼已成功更改！下次登入請使用新密碼。</p>
        <div class="auth-form">
          <button class="small primary" onclick={() => { showChangePasswordModal = false; }}>關閉</button>
        </div>
      {:else}
        <p class="auth-desc">更改密碼需要先輸入舊密碼確認身分。</p>
        <div class="auth-form">
          <input type="password" placeholder="舊密碼" bind:value={cpOldPassword} autocomplete="current-password" />
          <input type="password" placeholder="新密碼（至少 6 碼）" bind:value={cpNewPassword} autocomplete="new-password" />
          <input type="password" placeholder="再次輸入新密碼" bind:value={cpNewPasswordConfirm} autocomplete="new-password" onkeydown={(e) => e.key === 'Enter' && submitChangePassword()} />
          {#if cpError}<p class="auth-error">{cpError}</p>{/if}
          <button class="small primary" onclick={submitChangePassword} disabled={cpLoading}>
            {cpLoading ? '處理中…' : '確認更改密碼'}
          </button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<!-- ── v4.974：匯出官網代碼成功 modal ───────────────────────────────────── -->
<!-- 取代 v4.973 的 alert，提供大字代碼顯示 + 複製按鈕 + 官網連結 -->
{#if showExportCodeModal}
  <div use:pageScrollLock class="pv-overlay" onclick={closeExportCodeModal}>
    <div class="pv-inner export-code-modal" onclick={(e) => e.stopPropagation()}>
      <button class="pv-close" onclick={closeExportCodeModal} aria-label="關閉">×</button>
      <h3 class="modal-title">✅ 匯出成功 — 官網代碼</h3>
      <p class="muted">已永久發行到台灣官網。把代碼貼給朋友，他們在「🎫 官網代碼匯入」按鈕貼上即可載入相同牌組。</p>
      <div class="exported-code-display">{exportedDeckCode}</div>
      <div class="exported-totals muted">共 {exportedTotalKinds} 種卡 / {exportedTotalCards} 張</div>
      <div class="exported-actions">
        <button class="small primary" onclick={copyExportedCode}>
          {exportCopyFlag === 'copied' ? '✓ 已複製' : exportCopyFlag === 'failed' ? '⚠ 複製失敗，請手動選取' : '📋 複製代碼'}
        </button>
        <a class="small button-like" href={`https://asia.pokemon-card.com/tw/deck-build/code/?deckCode=${exportedDeckCode}`} target="_blank" rel="noopener">🔗 在官網查看</a>
        <button class="small" onclick={closeExportCodeModal}>關閉</button>
      </div>
    </div>
  </div>
{/if}

<!-- ── v6.267 套牌戰績 modal（🔍）─────────────────────────────────────────
     ⚠ 點背景關閉用的是一顆**透明按鈕**（不是在 div 上掛 onclick）——
       那樣既能點外面關閉，又不會多出 a11y 警告（警告數是版面沒被改壞的金絲雀）。 -->
{#if showOpeningSim && active}
  <OpeningHandSim entries={activeEntries.map((x) => ({ card: x.card, count: x.entry.count }))} onclose={() => (showOpeningSim = false)} />
{/if}
{#if statsDeckId}
  <div use:pageScrollLock class="pv-overlay">
    <button class="ds-backdrop" data-scroll-outside onclick={closeDeckStats} aria-label="關閉戰績視窗"></button>
    <div class="pv-inner deck-stats-modal">
      <button class="pv-close" onclick={closeDeckStats} aria-label="關閉">×</button>
      <h3 class="modal-title">🔍 牌組戰績</h3>
      <p class="ds-deckname">{statsDeckName}</p>
      {#if statsLoading}
        <p class="ds-msg">統計中…</p>
      {:else if statsError}
        <p class="ds-msg ds-err">{statsError}</p>
      {:else if statsData}
        <div class="ds-cards">
          <div class="ds-card">
            <div class="ds-card-h">休閒對戰（線上）</div>
            <div class="ds-rate">{fmtWinRate(statsData.casual.winRate)}</div>
            <div class="ds-sub">{statsData.casual.games} 場：{statsData.casual.wins} 勝 {statsData.casual.losses} 敗{#if statsData.casual.draws > 0} {statsData.casual.draws} 平{/if}</div>
          </div>
          {#if statsData.ranked}
            <div class="ds-card">
              <div class="ds-card-h">積分賽</div>
              <div class="ds-rate">{fmtWinRate(statsData.ranked.winRate)}</div>
              <div class="ds-sub">{statsData.ranked.games} 場：{statsData.ranked.wins} 勝 {statsData.ranked.losses} 敗{#if statsData.ranked.draws > 0} {statsData.ranked.draws} 平{/if}</div>
            </div>
          {/if}
          <div class="ds-card">
            <div class="ds-card-h">錦標賽</div>
            {#if tournReady}
              <div class="ds-rate">{fmtWinRate(statsData.tournament.winRate)}</div>
              <div class="ds-sub">{statsData.tournament.games} 場：{statsData.tournament.wins} 勝 {statsData.tournament.losses} 敗{#if statsData.tournament.draws > 0} {statsData.tournament.draws} 平{/if}</div>
            {:else}
              <div class="ds-rate ds-pending">累積中</div>
              <div class="ds-sub">{statsData.tournament.since ? '自 ' + statsData.tournament.since + ' 起的賽事還沒有這副牌的紀錄' : '賽事的牌組紀錄尚未開始收集'}</div>
            {/if}
          </div>
        </div>
        <h4 class="ds-h4">對各牌組原型的勝率{#if tournReady || statsData.ranked}（休閒）{/if}</h4>
        {#if statsData.vsArchetype.length === 0}
          <p class="ds-msg">還沒有可以分類的對手牌組。累積幾場線上休閒對戰之後就會出現。</p>
        {:else}
          <div class="ds-table-wrap">
            <table class="ds-table">
              <thead>
                <tr><th>對手的牌組原型</th><th>場次</th><th>勝敗</th><th>勝率</th></tr>
              </thead>
              <tbody>
                {#each statsData.vsArchetype as row (row.name)}
                  <tr>
                    <td class="ds-name">{row.name}</td>
                    <td>{row.games}</td>
                    <td>{row.wins} 勝 {row.losses} 敗{#if row.draws > 0} {row.draws} 平{/if}</td>
                    <td class:ds-good={row.winRate !== null && row.winRate >= 0.55} class:ds-bad={row.winRate !== null && row.winRate <= 0.45}>{fmtWinRate(row.winRate)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        {#if statsData.ranked && statsData.ranked.vsArchetype.length > 0}
          <h4 class="ds-h4">對各牌組原型的勝率（積分賽）</h4>
          <div class="ds-table-wrap">
            <table class="ds-table">
              <thead>
                <tr><th>對手的牌組原型</th><th>場次</th><th>勝敗</th><th>勝率</th></tr>
              </thead>
              <tbody>
                {#each statsData.ranked.vsArchetype as row (row.name)}
                  <tr>
                    <td class="ds-name">{row.name}</td>
                    <td>{row.games}</td>
                    <td>{row.wins} 勝 {row.losses} 敗{#if row.draws > 0} {row.draws} 平{/if}</td>
                    <td class:ds-good={row.winRate !== null && row.winRate >= 0.55} class:ds-bad={row.winRate !== null && row.winRate <= 0.45}>{fmtWinRate(row.winRate)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        {#if tournReady && statsData.tournament.vsArchetype.length > 0}
          <h4 class="ds-h4">對各牌組原型的勝率（錦標賽）</h4>
          <div class="ds-table-wrap">
            <table class="ds-table">
              <thead>
                <tr><th>對手的牌組原型</th><th>場次</th><th>勝敗</th><th>勝率</th></tr>
              </thead>
              <tbody>
                {#each statsData.tournament.vsArchetype as row (row.name)}
                  <tr>
                    <td class="ds-name">{row.name}</td>
                    <td>{row.games}</td>
                    <td>{row.wins} 勝 {row.losses} 敗{#if row.draws > 0} {row.draws} 平{/if}</td>
                    <td class:ds-good={row.winRate !== null && row.winRate >= 0.55} class:ds-bad={row.winRate !== null && row.winRate <= 0.45}>{fmtWinRate(row.winRate)}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        {/if}
        <ul class="ds-notes">
          {#if tournReady}
            <li>休閒的統計<b>自 {statsData.since} 起計</b>、錦標賽的統計<b>自 {statsData.tournament.since} 起計</b>，在那之前的對戰沒有紀錄、不會列入。</li>
            <li>休閒只計算線上休閒對戰；與電腦對戰、同一台裝置的雙人對戰都不列入。錦標賽只計算已經結束的賽事。</li>
          {:else}
            <li>這份統計<b>自 {statsData.since} 起計</b>，在那之前的對戰沒有紀錄、不會列入。</li>
            <li>只計算線上休閒對戰；與電腦對戰、同一台裝置的雙人對戰都不列入。</li>
          {/if}
          <li>紀錄跟著這副牌走：修改牌組內容不會歸零，按 × 刪除才會一起消失。</li>
          {#if statsData.truncated}
            <li>⚠ 這副牌的場次較多，目前只統計最近 {statsData.scanCap} 場。</li>
          {/if}
          {#if tournReady && statsData.tournament.truncated}
            <li>⚠ 這副牌參加過的賽事較多，錦標賽只統計最近 {statsData.tournament.scanCap} 場賽事。</li>
          {/if}
        </ul>
      {/if}
    </div>
  </div>
{/if}

<!-- ── Text format modal ────────────────────────────────────────────────── -->
{#if showTextModal}
  <div use:pageScrollLock class="pv-overlay" onclick={() => { showTextModal = false; }}>
    <div class="pv-inner text-modal" onclick={(e) => e.stopPropagation()}>
      <button class="pv-close" onclick={() => { showTextModal = false; }} aria-label="關閉">×</button>

      {#if textModalMode === 'export'}
        <h3 class="modal-title">匯出牌組（文字格式）</h3>
        <p class="muted">格式：<code>張數 卡名 卡包代號 卡號</code>　可貼到其他模擬器或分享給對手</p>
        <textarea class="text-area" readonly value={textExportContent}></textarea>
        <div class="text-actions">
          <button class="small" onclick={copyToClipboard}>📋 複製到剪貼簿</button>
          <button class="small" onclick={downloadTextFile}>⬇ 下載 .txt</button>
          <button class="small" onclick={exportDeckAsImage} disabled={exportingImage}>
            {exportingImage ? '⏳ 產生中...' : '📸 匯出圖片'}
          </button>
        </div>
        {#if exportImageError}
          <div class="export-image-error">⚠ 匯出圖片失敗：{exportImageError}</div>
        {:else if !exportingImage}
          <p class="muted small-note">📸 匯出圖片：純卡牌 grid（4:3 比例，方便手機分享）。</p>
        {/if}

      {:else}
        <h3 class="modal-title">匯入牌組（文字格式）</h3>
        <p class="muted">
          支援三種格式：<br>
          ① 完整格式：<code>張數 卡名 卡包代號 卡號</code><br>
          ② 簡易格式：<code>張數 卡名</code>（同名取第一張）<br>
          ③ 卡號格式：<code>張數 卡名 #卡片編號</code>（指定卡片版本）<br>
          首行可選：<code>// 牌組名稱</code>
        </p>

        <!-- v3.83: bind:open 讓主畫面「🔖 從官方匯入」按鈕能直接自動展開 -->
        <details class="official-import-help" bind:open={officialHelpOpen}>
          <summary>📦 從官方訓練家網站匯入（一次設定永久可用）</summary>
          <div class="help-body">
            <p><strong>✨ 一次性設定</strong>（之後每次都只要點書籤）：</p>
            <ol>
              <li>顯示瀏覽器書籤列：Firefox 按 <kbd>Ctrl+B</kbd> 或 Chrome 按 <kbd>Ctrl+Shift+B</kbd></li>
              <li>把下面這個藍色按鈕<strong>用滑鼠拖曳到書籤列</strong>放開</li>
              <!-- ⭐v6.717 誤點書籤按鈕的提醒改用頁內視窗：{@html} 裡的按鈕發出 bmclickhint 事件，這裡接住（原本是原生 alert） -->
              <li class="bm-drag-wrapper" onbmclickhint={() => void uiAlert('請將此按鈕用滑鼠拖到瀏覽器書籤列，不是點擊')}>
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html `<a class="bm-drag-btn" href="javascript:(function(){const cs=document.querySelectorAll('%23decklistZoneCardContainer > .card');if(!cs.length){alert('找不到牌組，請在官方牌組構築頁執行');return;}const lines=[];cs.forEach(c=>{const n=c.dataset.cardName||'';const id=c.dataset.cardId||'';const k=c.children[1]%3F.innerText%3F.trim()||'1';lines.push(k+' '+n+(id%3F' %23'+id:''));});const text=lines.join('\\n');function done(ok){const w=document.createElement('div');w.style.cssText='position:fixed;top:20px;left:20px;right:20px;z-index:99999;background:%23fff;border:3px solid '+(ok%3F'%23228a3a':'%232a5aa0')+';padding:15px;box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:system-ui;';w.innerHTML='<div style=%22font-weight:bold;margin-bottom:8px;color:'+(ok%3F'%23228a3a':'%232a5aa0')+';%22>'+(ok%3F'✅ 已自動複製 ':'⚠ 自動複製失敗，請手動 Ctrl%2BC — 共 ')+cs.length+' 種卡</div>';const ta=document.createElement('textarea');ta.value=text;ta.rows=Math.min(20,lines.length%2B1);ta.style.cssText='width:100%25;font-family:monospace;font-size:13px;padding:8px;border:1px solid %23aaa;box-sizing:border-box;';w.appendChild(ta);const btn=document.createElement('button');btn.innerText='關閉';btn.style.cssText='margin-top:8px;padding:6px 14px;cursor:pointer;';btn.onclick=function(){w.remove();};w.appendChild(btn);document.body.appendChild(w);setTimeout(function(){ta.focus();ta.select();if(!ok){try{document.execCommand('copy');}catch(e){}}},100);if(ok)setTimeout(function(){w.remove();},2500);}if(navigator.clipboard%26%26navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){done(true);}).catch(function(){done(false);});}else{done(false);}})();" onclick="event.preventDefault(); this.dispatchEvent(new CustomEvent('bmclickhint',{bubbles:true}));" draggable="true">🔖 PTCG 匯入</a>`}
              </li>
            </ol>
            <p><strong>📥 之後每次匯入牌組</strong>：</p>
            <ol>
              <li>到 <a href="https://asia.pokemon-card.com/tw/deck-build/" target="_blank" rel="noopener">官方牌組構築工具</a>編輯好牌組</li>
              <li>點剛才加到書籤列的「🔖 PTCG 匯入」書籤 — <strong>會自動複製到剪貼簿</strong>（綠框提示 2.5 秒後自動消失）</li>
              <li>回本頁，在下方輸入框 <kbd>Ctrl+V</kbd> 貼 → 按「匯入」</li>
            </ol>
            <p class="small-note">※ 若瀏覽器阻擋自動複製（藍框提示），跳出的浮層文字已選取好，手動按 <kbd>Ctrl+C</kbd> 即可</p>
            <details class="fallback-help">
              <summary style="font-size:0.8rem;color:#777;">書籤列不能拖？或用 Firefox 嚴格模式？開啟 F12 手動執行</summary>
              <p style="font-size:0.8rem;">在官網按 <kbd>F12</kbd> → Console 分頁，貼下面程式碼按 Enter：</p>
              <textarea class="bm-code" readonly rows="3" onclick={(e) => (e.currentTarget as HTMLTextAreaElement).select()}>{`(function(){const cs=document.querySelectorAll('#decklistZoneCardContainer > .card');if(!cs.length){alert('找不到牌組');return;}const lines=[];cs.forEach(c=>{const n=c.dataset.cardName||'';const k=c.children[1]?.innerText?.trim()||'1';lines.push(k+' '+n);});const text=lines.join('\\n');const w=document.createElement('div');w.style.cssText='position:fixed;top:20px;left:20px;right:20px;z-index:99999;background:#fff;border:3px solid #2a5aa0;padding:15px;box-shadow:0 8px 24px rgba(0,0,0,.3);font-family:system-ui;';w.innerHTML='<div style=\"font-weight:bold;margin-bottom:8px;color:#2a5aa0;\">✅ 共 '+cs.length+' 種卡 — 按 Ctrl+C 複製</div>';const ta=document.createElement('textarea');ta.value=text;ta.rows=Math.min(20,lines.length+1);ta.style.cssText='width:100%;font-family:monospace;font-size:13px;padding:8px;border:1px solid #aaa;box-sizing:border-box;';w.appendChild(ta);const btn=document.createElement('button');btn.innerText='關閉';btn.style.cssText='margin-top:8px;padding:6px 14px;cursor:pointer;';btn.onclick=function(){w.remove();};w.appendChild(btn);document.body.appendChild(w);setTimeout(function(){ta.focus();ta.select();},100);})();`}</textarea>
            </details>
          </div>
        </details>

        <textarea class="text-area" bind:value={importTextInput}
          placeholder={"// 我的火系牌組\n4 小火龍\n2 火恐龍\n3 破空焰ex\n14 基本【火】能量\n..."}></textarea>
        <div class="text-actions">
          <button class="small" onclick={importFromText} disabled={!importTextInput.trim()}>匯入</button>
          <button class="small" onclick={() => { showTextModal = false; }}>取消</button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<!-- v2.129 全螢幕卡牌放大（鏡射 /cards lightbox 樣式）─────────────────────── -->
{#if lightboxUrl}
  <div
    class="lightboxOverlay" use:pageScrollLock
    role="dialog"
    aria-modal="true"
    aria-label="放大卡牌圖片"
    onclick={closeLightbox}
  >
    <img class="lightboxImg" use:retryImg={{ url: lightboxUrl, width: 900 }} src={lightboxUrl} alt="放大圖片" onclick={closeLightbox} />
    <button class="lightboxClose" onclick={closeLightbox} aria-label="關閉">×</button>
  </div>
{/if}

<style>

  main {
    max-width: 1200px;
    margin: calc(1.5rem + var(--safe-top, 0px)) auto 1.5rem;
    padding: 0 1rem 3rem;
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif;
    color: #1a1a1a;
  }
  /* ⭐v6.733 只在未存檔／離線時出現的同步提醒（帳號列已搬到全站帳號區塊） */
  .deck-sync-hint { margin: -4px 0 10px; }
  .page-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .page-head h1 {
    margin: 0;
    font-size: 1.4rem;
  }
  /* v4.493 手機 RWD：縮小 h1 與元素間距，配合 .page-head flex-wrap，
     讓多個元素在小螢幕上更緊湊、避免橫向溢出。 */
  @media (max-width: 600px) {
    .page-head {
      gap: 0.5rem 0.6rem;
    }
    .page-head h1 {
      font-size: 1.15rem;
    }
    .page-head .hint {
      font-size: 0.78rem;
    }
  }
  .back {
    color: #0066cc;
    text-decoration: none;
  }
  .back:hover {
    text-decoration: underline;
  }
  .hint {
    color: #888;
    font-size: 0.85rem;
  }
  .version-tag { font-size: 0.7rem; color: #888; font-family: monospace; background: #e8e4ee; padding: 0.1rem 0.4rem; border-radius: 3px; vertical-align: middle; margin-left: 0.3rem; font-weight: 400; }
  .error {
    color: #c00;
    background: #fee;
    padding: 0.75rem 1rem;
    border-radius: 6px;
  }

  .layout {
    display: grid;
    grid-template-columns: 260px minmax(0, 1fr) minmax(0, 1fr);
    gap: 1rem;
  }
  @media (max-width: 900px) {
    .layout {
      /* ⭐⭐⭐v6.213 手機版「畫面可以左右滑動」的**結構性根因**就在這一行。
         桌機那行（上面）早就寫了 `minmax(0, 1fr)`，手機這行卻只有 `1fr`。
         CSS Grid 的 `1fr` 展開後是 `minmax(auto, 1fr)` —— **最小值是 auto ＝ 內容的
         min-content**，所以只要欄位裡任何一個子元素的 min-content 比視窗寬，
         這個軌道就會被撐大、連帶把 .layout / main 一起撐出視窗 ⇒ 整頁可以橫向捲。
         （手機是單欄，扣掉 main 的左右 padding 各 1rem 之後可用寬度只剩 ~328px。）
         改成 `minmax(0, 1fr)` ＝ 允許軌道縮到 0，內容自己去換行／收縮。
         ⚠ 這正是卡牌資料庫 /cards 在 v6.044 用的同一招（`repeat(N, minmax(0, 1fr))`）。
         ⚠ 桌機（>900px）完全走上面那條規則，一個像素都不受影響。 */
      grid-template-columns: minmax(0, 1fr);
    }
  }

  /* Left rail */
  .rail {
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    padding: 0.75rem;
  }
  /* v4.982: rail-head 改 column — label 一行 + 按鈕區一行；按鈕用 grid 3 cols 滿寬等高 */
  .rail-head {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 0.4rem;
    margin-bottom: 0.55rem;
  }
  .rail-head > strong {
    font-size: 0.95rem;
    color: #374151;
  }
  .rail-actions {
    display: flex;
    flex-wrap: wrap;   /* v5.799：放不下就換行，永不截字/溢出（取代 v5.798 grid+ellipsis 截成「...」） */
    gap: 0.3rem;
  }
  .rail-actions > button {
    flex: 1 1 auto;    /* 等分撐滿，內容不足時仍填滿一列 */
    min-width: 0;
    text-align: center;
    padding: 0.4rem 0.35rem;
    font-size: 0.8rem;
    white-space: nowrap;
    box-sizing: border-box;
  }
  .cloud-btn {
    background: #0066cc !important;
    color: #fff !important;
    border-color: #0066cc !important;
  }
  .cloud-btn:hover {
    background: #0052a3 !important;
    border-color: #0052a3 !important;
  }
  /* v5.114：未存檔時 💾 存檔 按鈕脈動紅光（提示玩家未存檔） */
  .cloud-btn.has-dirty {
    background: #d93838 !important;
    border-color: #d93838 !important;
    animation: dirty-pulse 1.6s ease-in-out infinite;
  }
  .cloud-btn.has-dirty:hover {
    background: #b32828 !important;
    border-color: #b32828 !important;
  }
  @keyframes dirty-pulse {
    0%, 100% { box-shadow: 0 0 0 0 rgba(255, 80, 80, 0.75); }
    50%      { box-shadow: 0 0 0 5px rgba(255, 80, 80, 0); }
  }
  /* v5.114：sync-pill 未存檔狀態（橘色提示） */
  .sync-pill.sync-unsaved {
    background: #f5a623 !important;
    color: #fff !important;
    border-color: #f5a623 !important;
  }
  .deck-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .deck-list li {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    border-radius: 4px;
  }
  .deck-list li.active {
    background: #eef4ff;
  }
  /* 預組區塊 — 淡橙底讓人知道是唯讀 */
  .rail-head.preset-head { margin-top: 1rem; }
  /* v4.983: 內建預組改 <details> 預設摺疊 — 玩家點開才展開 */
  .preset-section { margin-top: 1rem; border-top: 1px dashed #d8d8d8; padding-top: 0.7rem; }
  .preset-section > .preset-summary {
    font-weight: 700;
    font-size: 0.95rem;
    color: #374151;
    cursor: pointer;
    padding: 0.25rem 0;
    user-select: none;
    list-style: none;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .preset-section > .preset-summary::-webkit-details-marker { display: none; }
  .preset-section > .preset-summary::before {
    content: '▶';
    font-size: 0.7rem;
    color: #888;
    transition: transform 0.15s ease;
    display: inline-block;
  }
  .preset-section[open] > .preset-summary::before { transform: rotate(90deg); }
  .preset-section > .preset-summary:hover { color: #0066cc; }
  .preset-count {
    margin-left: auto;
    font-size: 0.78rem;
    font-weight: 500;
    color: #888;
    background: #f4f6fa;
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
  }
  .preset-section > .deck-list { margin-top: 0.4rem; }
  .preset-list li { background: #f1e6d3; }   /* ⭐v6.511 淺色主題降亮度（原 #fff5e6） */
  .preset-list li.active { background: #ffe6c4; box-shadow: inset 0 0 0 1px #d9aa4a; }
  /* ⭐v6.510（站長 2026-10-07：「深色模式的編輯牌組裡面的預設牌組的字太淡了 根本看不清楚」）：
     上面的淡橙底是淺色主題寫死的；深色主題字是淺色 ⇒ 淺字配淺底。深色改用色票的凹陷底（與一般牌組列同一套色），
     選中那一列照舊用上面主題規則的強調底（:not(.active) 不蓋掉它）。 */
  :global(html[data-theme='dark']) .preset-list li:not(.active) { background: var(--ui-bg-sunken); }
  .preset-badge { background:#d9aa4a; color:#2b1d00; font-size:.72rem; font-weight:700; padding:.18rem .45rem; border-radius:4px; white-space:nowrap; }
  .deck-pick {
    flex: 1;
    min-width: 0;  /* v4.982: 允許子元素 shrink → deck-name 才能 truncate */
    text-align: left;
    display: flex;
    /* v6.271: 改直向 —— 牌組名稱獨佔一整列，不再與「60 / 60」共用同一行。 */
    flex-direction: column;
    justify-content: center;
    align-items: stretch;
    gap: 0.1rem;
    background: transparent;
    border: none;
    padding: 0.35rem 0.5rem;
    cursor: pointer;
    font: inherit;
    color: inherit;
  }
  .deck-name {
    font-weight: 500;
    /* v6.271: 由「一行 nowrap 截斷」改成「最多兩行截斷」。
       ⚠ 這四條缺任何一條，line-clamp 都會靜默失效退回一行：
         display: -webkit-box / -webkit-box-orient: vertical /
         -webkit-line-clamp: 2 / white-space 不可以是 nowrap。 */
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.25;
    min-width: 0;
    flex: none;
  }
  .deck-size {
    color: #888;
    /* v6.271: 移到牌組名稱下一列，字級縮小以補回多出來的列高。 */
    font-size: 0.75rem;
    line-height: 1.15;
    flex-shrink: 0;  /* v4.982: 數字 60/60 不被 shrink */
    white-space: nowrap;
  }

  /* Centre: deck detail */
  .deck-pane {
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    padding: 1rem;
  }
  /* v4.981: 牌組編輯器 header grid 佈局 — title + count 第一列，actions 第二列 wrap */
  .deck-header {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "title count"
      "actions actions";
    column-gap: 0.6rem;
    row-gap: 0.55rem;
    align-items: center;
  }
  .deck-title {
    grid-area: title;
    font-size: 1.1rem;
    font-weight: 600;
    padding: 0.4rem 0.5rem;
    border: 1px solid #ddd;
    border-radius: 4px;
    min-width: 8rem;
    width: 100%;
    box-sizing: border-box;
  }
  /* v4.981: count 改 pill badge — 視覺更整潔 */
  .count {
    grid-area: count;
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    font-size: 0.95rem;
    padding: 0.3rem 0.7rem;
    background: #eef2f8;
    border: 1px solid #d6dce6;
    border-radius: 999px;
    color: #2a4a78;
    white-space: nowrap;
  }
  .count.bad {
    background: #fee2e2;
    border-color: #fca5a5;
    color: #c00;
  }
  .to-board {
    font-size: .8rem; text-decoration: none; padding: 3px 10px; border-radius: 999px;
    border: 1px solid rgba(80,140,255,.45); background: rgba(80,140,255,.12); white-space: nowrap;
  }
  .deck-actions {
    grid-area: actions;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
  }
  /* v4.981: button 加 nowrap — 防中文字在窄欄被擠成垂直堆 */
  .deck-actions button.small,
  .deck-actions label.file {
    white-space: nowrap;
  }
  /* v4.981: 手機板 (≤600px) — actions 改 grid 2 cols 滿寬，清空獨佔一行 */
  @media (max-width: 600px) {
    .deck-header { column-gap: 0.4rem; }
    .deck-title { font-size: 1rem; padding: 0.35rem 0.45rem; min-width: 6rem; }
    .count { font-size: 0.88rem; padding: 0.25rem 0.55rem; }
    .deck-actions {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 0.35rem;
    }
    .deck-actions > button.small,
    .deck-actions > label.file,
    .deck-actions > .preset-badge {
      width: 100%;
      text-align: center;
      justify-content: center;
      padding: 0.45rem 0.4rem;
      font-size: 0.85rem;
      box-sizing: border-box;
    }
    /* 清空 button 獨佔一整行 — 危險動作視覺強調 */
    .deck-actions > button.small.danger {
      grid-column: 1 / -1;
    }
  }
  .validation {
    margin: 0.75rem 0;
    padding: 0.6rem 0.8rem;
    border-radius: 6px;
    background: #fff4e5;
    color: #8a4a00;
    font-size: 0.9rem;
  }
  .validation.ok {
    background: #e6f6e6;
    color: #105a10;
  }
  .validation ul {
    margin: 0;
    padding-left: 1.1rem;
  }
  .empty {
    color: #888;
    padding: 2rem 0;
    text-align: center;
  }
  .deck-entries {
    list-style: none;
    padding: 0;
    margin: 1rem 0 0;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
  }
  .entry {
    display: grid;
    grid-template-columns: 40px 1fr auto;
    align-items: center;
    gap: 0.6rem;
    padding: 0.35rem 0.5rem;
    background: #fafafa;
    border-radius: 4px;
  }
  .entry[data-st='Pokemon'] {
    border-left: 3px solid #2c7a3c;
  }
  .entry[data-st='Trainer'] {
    border-left: 3px solid #8a3a80;
  }
  .entry[data-st='Energy'] {
    border-left: 3px solid #c77a00;
  }
  .entry img {
    width: 40px;
    height: 56px;
    object-fit: cover;
    border-radius: 2px;
  }
  .entry-name {
    font-weight: 500;
  }
  .entry-sub {
    font-size: 0.78rem;
    color: #888;
  }
  .counter {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-variant-numeric: tabular-nums;
  }

  /* Right: picker */
  .picker {
    background: #fff;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  /* ── Picker filter system ────────────────────────────────────── */
  .pk-filters {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-bottom: 0.5rem;
  }
  .pk-search-row {
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }
  .pk-search {
    flex: 1;
    padding: 0.45rem 0.6rem;
    border: 1px solid #ddd;
    border-radius: 6px;
    font: inherit;
    font-size: 0.88rem;
  }
  /* v4.954：原 .pk-mode-toggle / .pk-mode-btn 已被單一 <select> 取代，樣式保留作防禦 */
  .pk-mode-toggle {
    display: flex;
    gap: 0;
    border: 1px solid #ccc;
    border-radius: 6px;
    overflow: hidden;
    background: #fff;
    flex-shrink: 0;
  }
  .pk-mode-btn {
    padding: 0.4rem 0.6rem;
    border: 0;
    background: #fff;
    cursor: pointer;
    font-size: 0.78rem;
    color: #555;
  }
  .pk-mode-btn + .pk-mode-btn { border-left: 1px solid #e0e0e0; }
  .pk-mode-btn.active { background: #1a1a1a; color: #fff; }
  .pk-mode-btn:hover:not(.active) { background: #f0f0f0; }
  /* v4.954：搜尋模式 dropdown */
  .pk-mode-select {
    padding: 0.4rem 0.55rem;
    border: 1px solid #ccc;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
    font-size: 0.78rem;
    color: #333;
    font-family: inherit;
    flex-shrink: 0;
  }
  .pk-mode-select.keyword {
    background: #1a1a1a;
    color: #fff;
    border-color: #1a1a1a;
  }
  .pk-mode-select:hover:not(.keyword) {
    background: #f0f0f0;
  }

  /* v5.320: deck 排序 ⬆️⬇️ 按鈕 (取代 v5.311~v5.319 拖曳) */
  .deck-list li { display: flex; align-items: center; gap: 4px; }
  .deck-reorder-col {
    display: flex; flex-direction: column; gap: 1px;
    flex: 0 0 auto;
  }
  .deck-reorder-btn {
    background: transparent;
    border: 1px solid #2a4a2a;
    color: #6cba6c;
    cursor: pointer;
    font-size: 0.6rem;
    line-height: 1;
    padding: 1px 4px;
    border-radius: 3px;
    min-width: 18px;
  }
  .deck-reorder-btn:hover:not(:disabled) { background: rgba(108, 186, 108, 0.2); border-color: #6cba6c; }
  .deck-reorder-btn:disabled { opacity: 0.25; cursor: not-allowed; }

  /* v5.312: 常用卡牌 ⭐ 按鈕 — 放在 + 加入按鈕左邊 (取代 v5.310 卡圖角標, 避免擋圖) */
  .pick-fav-btn { color: #888; transition: color 0.15s, background 0.15s, border-color 0.15s; }
  .pick-fav-btn:hover { color: #ffd700; background: rgba(255, 215, 0, 0.12); }
  .pick-fav-btn.active { color: #ffd700; border-color: rgba(255, 215, 0, 0.6); background: rgba(80, 60, 0, 0.35); }
  .pv-fav-btn {
    margin-left: 0.5rem;
    background: rgba(0, 0, 0, 0.35);
    border: 1.5px solid rgba(255, 215, 0, 0.4);
    border-radius: 8px;
    color: #888;
    cursor: pointer;
    font-size: 1.4rem;
    padding: 0 0.5rem;
    line-height: 1.6;
    vertical-align: middle;
    transition: all 0.15s;
  }
  .pv-fav-btn:hover { background: rgba(255, 215, 0, 0.15); color: #ffd700; }
  .pv-fav-btn.active { color: #ffd700; border-color: #ffd700; background: rgba(80, 60, 0, 0.55); }
  .pk-chip-fav.fav-only.active { background: linear-gradient(135deg, #b8860b, #ffd700); color: #1a1a1a; border-color: #ffd700; }

  .pk-chip-row {
    display: flex;
    gap: 0.25rem;
    flex-wrap: wrap;
    align-items: center;
  }
  /* v4.982: pk-label 固定寬度 + 右對齊 — 所有 chip row 的 label 起點對齊（分類/標籤/屬性/階段/賽季/卡包）*/
  .pk-label {
    color: #6b7280;
    font-size: 0.78rem;
    width: 3.2em;
    text-align: right;
    margin-right: 0.15rem;
    flex-shrink: 0;
  }
  .pk-chip {
    padding: 0.3rem 0.65rem;
    border: 1px solid #ccc;
    background: #fff;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.78rem;
    color: #333;
    white-space: nowrap;
  }
  .pk-chip.active {
    background: #1a1a1a;
    color: #fff;
    border-color: #1a1a1a;
  }
  .pk-chip:hover:not(.active) { background: #f5f5f5; }

  /* Tag chips */
  .pk-chip-tag { color: #4b5563; }
  .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }

  /* Type chips */
  .pk-chip-type {
    display: inline-flex;
    align-items: center;
    gap: 0.2rem;
    color: #4b5563;
  }
  .pk-chip-type.active {
    background: var(--type-bg, var(--ui-chip-active-bg));
    color: var(--type-fg, var(--ui-chip-active-text));   /* ⭐v6.512 字色跟著屬性（淺色屬性用深字） */
    border-color: var(--type-bg, var(--ui-chip-active-bg));
  }
  .pk-chip-type.active .pk-type-dot {
    background: rgba(255,255,255,0.35) !important;
  }
  .pk-type-dot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.2em;
    height: 1.2em;
    border-radius: 50%;
    color: #fff;
    font-size: 0.65rem;
    font-weight: 700;
    text-shadow: 0 1px 1px rgba(0,0,0,0.3);
    flex-shrink: 0;
  }

  /* Stage chips */
  .pk-chip-stage { font-size: 0.75rem; }
  .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }

  /* Regulation mark chips */
  .pk-chip-mark { font-size: 0.75rem; }
  .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }

  /* Set dropdown */
  .pk-set-select {
    padding: 0.3rem 0.5rem;
    font: inherit;
    font-size: 0.82rem;
    border: 1px solid #ccc;
    border-radius: 6px;
    max-width: 260px;
  }
  .muted {
    color: #888;
    font-size: 0.85rem;
    margin: 0.5rem 0;
  }
  .muted.tight {
    margin-top: 0.25rem;
  }
  .picker-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    max-height: 640px;
    overflow-y: auto;
  }
  .picker-list li {
    display: grid;
    /* v5.314: 從 3 cols 改 4 cols, 容納縮圖 / 卡名 / ⭐ / + 不換行 (手機窄 viewport 也要排同一列) */
    grid-template-columns: 40px minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.4rem;
    border-radius: 4px;
  }
  /* v5.314: 手機版進一步縮 — gap + icon padding 縮緊, 圖縮小 */
  @media (max-width: 768px) {
    .picker-list li {
      grid-template-columns: 36px minmax(0, 1fr) auto auto;
      gap: 0.25rem;
      padding: 0.25rem 0.3rem;
    }
    .picker-list img { width: 36px; height: 50px; }
    .picker-list li button.icon { padding: 0.2rem 0.4rem; font-size: 0.9rem; min-width: 1.6rem; }
    .pick-name { font-size: 0.82rem; }
    .pick-sub { font-size: 0.7rem; }
  }
  .picker-list li:hover {
    background: #f4f8ff;
  }
  .picker-list img {
    width: 40px;
    height: 56px;
    object-fit: cover;
    border-radius: 2px;
  }
  .pick-name {
    font-weight: 500;
  }
  .pick-sub {
    font-size: 0.78rem;
    color: #888;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .mark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 3px;
    font-size: 0.7rem;
    font-weight: 700;
    color: #fff;
  }
  .mark-H { background: #2563eb; }   /* ⭐v6.512 同卡牌資料庫：白字 ≥ 4.5；J 改深字 */
  .mark-I { background: #7c3aed; }
  .mark-J { background: #f59e0b; color: #1a1a1a; }

  /* Buttons */
  button {
    font: inherit;
    cursor: pointer;
  }
  button.small {
    padding: 0.35rem 0.65rem;
    border-radius: 4px;
    border: 1px solid #cfcfcf;
    background: #fff;
  }
  button.small:hover {
    background: #f4f4f4;
  }
  button.small.danger {
    color: #c00;
    border-color: #f0c0c0;
  }
  label.file {
    display: inline-flex;
    align-items: center;
    border: 1px solid #cfcfcf;
    border-radius: 4px;
    padding: 0.35rem 0.65rem;
    background: #fff;
    cursor: pointer;
  }
  label.file input {
    display: none;
  }
  button.icon {
    width: 1.6rem;
    height: 1.6rem;
    border: 1px solid #ccc;
    border-radius: 4px;
    background: #fff;
    line-height: 1;
    font-size: 1rem;
  }
  button.icon:hover:not(:disabled) {
    background: #f0f0f0;
  }
  button.icon:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  /* Stats bar */
  .stats-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin: 0.5rem 0 0.25rem;
    flex-wrap: wrap;
  }
  .stat {
    font-size: 0.82rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
  }
  .stat.pokemon { background: #d4edda; color: #1a6b2e; }
  .stat.trainer { background: #e8d4f0; color: #5a1a80; }
  .stat.energy  { background: #fff0d0; color: #7a4a00; }
  .stat-track {
    flex: 1;
    min-width: 80px;
    height: 6px;
    background: #eee;
    border-radius: 3px;
    overflow: hidden;
    display: flex;
  }
  .stat-seg { height: 100%; }
  .stat-seg.poke  { background: #2c7a3c; }
  .stat-seg.train { background: #8a3a80; }
  .stat-seg.ene   { background: #c77a00; }

  /* Entry thumbnail as button */
  .entry-thumb {
    background: none;
    border: none;
    padding: 0;
    cursor: zoom-in;
    border-radius: 2px;
  }
  .entry-thumb img {
    display: block;
    width: 40px;
    height: 56px;
    object-fit: cover;
    border-radius: 2px;
  }
  /* v6.091「傳說」兩張合一競技場縮圖裁半。
     ⚠ 這裡不需要 aspect-ratio（v6.087 那個陷阱是「只設 width」）：本框 width/height 兩維都固定
     且已是 object-fit:cover，橫圖 cover 後寬恰為兩張直卡 → 只要 object-position 就能精準取半。
     附帶修好一件事：現況這些縮圖顯示的是橫圖正中間亂裁的一條。 */
  .entry-thumb img.legend-half-l, .pick-thumb img.legend-half-l { object-position: 0% 50%; }
  .entry-thumb img.legend-half-r, .pick-thumb img.legend-half-r { object-position: 100% 50%; }

  /* Picker enhancements */
  .pick-thumb {
    background: none;
    border: none;
    padding: 0;
    cursor: zoom-in;
    flex-shrink: 0;
  }
  .pick-thumb img {
    display: block;
    width: 40px;
    height: 56px;
    object-fit: cover;
    border-radius: 2px;
  }
  .pick-meta {
    flex: 1;
    text-align: left;
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    font: inherit;
    color: inherit;
    min-width: 0;
  }
  .picker-list li.previewing {
    background: #eef4ff;
    outline: 2px solid #4a7fd4;
    outline-offset: -1px;
    border-radius: 4px;
  }
  .add-btn {
    flex-shrink: 0;
  }

  /* ── v6.267 套牌戰績 modal（🔍）──────────────────────────────────────── */
  .ds-backdrop {
    position: absolute;
    inset: 0;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: zoom-out;
  }
  .deck-stats-modal {
    max-width: 620px;
    position: relative;
    z-index: 1;
    text-align: left;
  }
  .ds-deckname { margin: 0.2rem 0 0.6rem; font-weight: 700; font-size: 1.02rem; }
  .ds-msg { margin: 0.7rem 0; color: #555; font-size: 0.9rem; line-height: 1.6; }
  .ds-err { color: #b00020; }
  .ds-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr)); gap: 0.6rem; margin: 0.6rem 0 0.2rem; }
  .ds-card { border: 1px solid #e0e0e0; border-radius: 10px; padding: 0.6rem 0.75rem; background: #fafafa; }
  .ds-card-h { font-size: 0.8rem; color: #666; }
  .ds-rate { font-size: 1.5rem; font-weight: 700; line-height: 1.35; }
  .ds-pending { font-size: 1.05rem; color: #888; }
  .ds-sub { font-size: 0.8rem; color: #555; }
  .ds-h4 { margin: 1rem 0 0.35rem; font-size: 0.95rem; }
  .ds-table-wrap { max-height: 38vh; overflow-y: auto; }
  .ds-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
  .ds-table th, .ds-table td { padding: 0.3rem 0.5rem; border-bottom: 1px solid #eee; text-align: right; }
  .ds-table th:first-child, .ds-table td.ds-name { text-align: left; }
  .ds-table thead th { position: sticky; top: 0; background: #fff; color: #666; font-weight: 600; }
  .ds-good { color: #12803a; font-weight: 700; }
  .ds-bad { color: #b00020; font-weight: 700; }
  .ds-notes { margin: 0.9rem 0 0; padding-left: 1.1em; font-size: 0.78rem; color: #666; line-height: 1.7; }
  @media (max-width: 600px) {
    .ds-cards { grid-template-columns: 1fr; }
    .ds-table { font-size: 0.8rem; }
    .ds-table th, .ds-table td { padding: 0.28rem 0.3rem; }
  }

  /* ── Preview modal ───────────────────────────────────────────────────── */
  .pv-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.72);
    z-index: 100;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: 1rem;
    padding-top: calc(var(--safe-top, 0px) + 1rem);
    padding-bottom: calc(var(--safe-bottom, 0px) + 1rem);   /* ⭐v6.598（審查 P3-2）下方也讓開 iPhone 底部橫條 */
    cursor: zoom-out;
  }
  .pv-inner {
    overscroll-behavior: contain; /* ⭐v6.457 捲到底不把整頁帶走（桌機滾輪／手機手指都是） */
    background: #fff;
    border-radius: 12px;
    max-width: 1170px;
    width: 100%;
    max-height: calc(100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem - 3rem);   /* iOS 15.4 以前不認 dvh 的備援（同樣扣掉內距，複審 P3-b） */
    max-height: calc(100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 2rem - 3rem);   /* ⭐v6.598 扣掉遮罩上下 1rem 與自己的上下內距 1.5rem（content-box；不改 border-box 以免桌機變窄） */
    margin: auto;
    overflow-y: auto;
    overflow-x: hidden; /* v4.999: 同 cards modalInner — 強制阻擋水平 scrollbar */
    position: relative;
    padding: 1.5rem;
    cursor: default;
    box-shadow: 0 20px 60px rgba(0,0,0,0.4);
  }
  /* ⭐v6.598 手機全面檢查（站長 2026-10-24）：①內容很長往下捲時，✕ 原本跟著捲走（捲到一半會停在狀態列底下按不到）⇒ 改成 sticky，一直固定在視窗右上角；
     ②視窗是 content-box，上下內距加在 max-height 外面 ⇒ 底部跑進 iPhone 底部橫條底下 ⇒ dvh 那一行把內距一起扣掉。 */
  .pv-close {
    position: sticky;
    top: -0.25rem;   /* sticky 的上限是內容框 ⇒ 用負值才回到原本 top:1.25rem 的位置（審查 P3-1） */
    display: block;
    margin: -0.25rem -0.25rem -2.35rem auto;   /* 不佔版面高度，右邊與原本 right:1.25rem 相同 */
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
    border: 1px solid #ddd;
    background: #f4f4f4;
    font-size: 1.45rem;
    line-height: 1;
    cursor: pointer;
    z-index: 1;
  }
  .pv-close:hover { background: #e8e8e8; }

  .pv-top {
    display: grid;
    grid-template-columns: minmax(260px, 338px) 1fr;
    gap: 1.9rem;
    align-items: start;
  }
  @media (max-width: 640px) {
    .pv-top { grid-template-columns: 1fr; }
    .pv-img { width: 140px; }
  }
  .pv-img {
    width: 100%;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    display: block;
  }

  .pv-name {
    margin: 0 0 0.5rem;
    font-size: 1.7rem;
  }
  .pv-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-bottom: 0.5rem;
  }
  .type-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    color: #fff;
    font-size: 1.05rem;
    font-weight: 700;
  }
  .sub-badge {
    padding: 0.15rem 0.5rem;
    background: #eee;
    border-radius: 4px;
    font-size: 1.05rem;
  }
  .hp-badge {
    padding: 0.15rem 0.5rem;
    background: #ffe5e5;
    color: #c00;
    border-radius: 4px;
    font-size: 1.05rem;
    font-weight: 700;
  }
  .pv-evolve {
    margin: 0.25rem 0 0.5rem;
    font-size: 1.1rem;
    color: #666;
  }
  /* v4.988: 進化鏈視覺化 */
  .pv-evo-chain { margin: 0.6rem 0 0.4rem; padding: 0.55rem 0.7rem; background: #f4f6fa; border-left: 3px solid #4a7ab5; border-radius: 4px; }
  .pv-evo-chain-label { display: inline-block; font-size: 0.78rem; font-weight: 700; color: #2a4a78; margin-bottom: 0.3rem; }
  .pv-evo-chain-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
  .evo-stage-group { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.2rem; }
  .evo-arrow { color: #6b7280; font-weight: 600; }
  .evo-or { color: #888; }
  .evo-card-link {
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
  .evo-card-link:hover { background: #e7eef8; }
  .evo-card-link.current { background: #2a4a78; color: #fff; border-color: #2a4a78; cursor: default; }

  .pv-setinfo {
    margin: 0.5rem 0 0;
    font-size: 1.05rem;
    color: #999;
  }

  /* Sections */
  .pv-section {
    border-top: 1px solid #eee;
    margin-top: 0.75rem;
    padding-top: 0.6rem;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .pv-rules {
    font-size: 1.15rem;
    color: #444;
    white-space: pre-wrap;
  }

  /* Ability */
  .pv-ability {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.2rem 0.5rem;
    align-items: baseline;
  }
  .ab-label {
    grid-row: 1;
    background: #c00;
    color: #fff;
    font-size: 0.9rem;
    font-weight: 700;
    padding: 0.1rem 0.35rem;
    border-radius: 3px;
    align-self: center;
  }
  .ab-name {
    grid-row: 1;
    font-size: 1.25rem;
  }
  .ab-effect {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 1.1rem;
    color: #444;
  }

  /* Attack */
  .pv-attack { display: flex; flex-direction: column; gap: 0.2rem; }
  .atk-head {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .atk-cost { display: flex; gap: 0.2rem; flex-wrap: wrap; }
  .atk-name { font-size: 1.25rem; }
  .atk-dmg {
    margin-left: auto;
    font-weight: 700;
    font-size: 1.3rem;
  }
  .atk-effect {
    margin: 0;
    font-size: 1.1rem;
    color: #444;
  }

  /* Energy pip */
  .energy-pip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 1.7rem;
    height: 1.7rem;
    border-radius: 50%;
    font-size: 0.85rem;
    font-weight: 700;
    color: #fff;
    flex-shrink: 0;
  }
  .energy-pip.sm {
    width: 1.4rem;
    height: 1.4rem;
    font-size: 0.8rem;
  }

  /* Weakness / Resistance / Retreat */
  .pv-wrc {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-top: 0.5rem;
    font-size: 1.1rem;
    color: #555;
    align-items: center;
  }
  .pv-wrc span {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
  }

  /* Deck counter in preview */
  .pv-counter {
    margin-top: 1rem;
    padding-top: 0.75rem;
    border-top: 1px solid #eee;
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  /* v4.989: 左右導航 + 同名變體 counter */
  /* v4.998: 改用 transform 偏移 — 不影響 parent overflow extent，消除水平 scrollbar */
  .pv-nav {
    position: absolute;
    top: 50%;
    width: 42px;
    height: 42px;
    border-radius: 50%;
    /* v5.798：半透明化（比照卡牌瀏覽頁 modal-nav），避免擋住下方卡牌數值（如咬碎 120）。
       箭頭以 text-shadow 白色光暈維持可讀，hover 才加深底色給回饋。 */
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
  .pv-nav:hover { background: rgba(231, 238, 248, 0.6); }
  /* v5.000: button 完整放 modal 內側 16px，避免被 overflow-x: hidden 切掉 */
  .pv-nav-prev { left: 16px; transform: translateY(-50%); }
  .pv-nav-next { right: 16px; transform: translateY(-50%); }
  .pv-variant-counter {
    position: absolute;
    top: 0.6rem;
    left: 50%;
    transform: translateX(-50%);
    font-size: 0.78rem;
    color: #666;
    background: #f4f6fa;
    border: 1px solid #d6dce6;
    border-radius: 999px;
    padding: 0.2rem 0.7rem;
    z-index: 4;
    white-space: nowrap;
  }
  .pv-top-counter {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0.4rem 0 0.5rem;
    padding: 0.4rem 0.6rem;
    background: #f5f9ff;
    border: 1px solid #cfdcee;
    border-radius: 6px;
    font-size: 0.9rem;
  }
  .pv-top-count-label { flex: 1; color: #2a4a78; }
  /* 手機板：左右 nav 改放 modal 內部邊緣 */
  @media (max-width: 600px) {
    /* v4.998: 手機板維持 modal 內側放置 */
    .pv-nav-prev { left: 0.3rem; transform: translateY(-50%); }
    .pv-nav-next { right: 0.3rem; transform: translateY(-50%); }
    .pv-nav { width: 36px; height: 36px; font-size: 1.4rem; }
  }

  .pv-count-label {
    font-size: 1.15rem;
    margin-right: auto;
  }

  /* Sync status pill */
  .sync-pill {
    font-size: 0.78rem;
    padding: 0.15rem 0.5rem;
    border-radius: 10px;
    margin-left: auto;
  }
  .sync-idle    { background: #eee; color: #888; }
  .sync-syncing { background: #fff8d0; color: #7a5800; }
  .sync-synced  { background: #e0f4e0; color: #1a6020; }
  .sync-error   { background: #fdeaea; color: #900; cursor: help; }

  /* Auth header elements */
  .auth-btn {
    background: #fff8e0;
    border: 1px solid #e0c040;
    border-radius: 6px;
    padding: 0.25rem 0.6rem;
    cursor: pointer;
    font: inherit;
    font-size: 0.82rem;
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }
  .auth-btn:hover { background: #fff0b0; }
  .auth-sub { color: #0066cc; font-size: 0.78rem; }
  .auth-user {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .auth-email {
    font-size: 0.82rem;
    color: #444;
    max-width: 160px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  /* Auth modal */
  .auth-modal { max-width: 420px; }
  .auth-tabs {
    display: flex;
    gap: 0;
    border-bottom: 2px solid #eee;
    margin-bottom: 1rem;
  }
  .auth-tabs button {
    flex: 1;
    background: none;
    border: none;
    padding: 0.5rem;
    font: inherit;
    font-size: 0.88rem;
    cursor: pointer;
    color: #888;
    border-bottom: 2px solid transparent;
    margin-bottom: -2px;
  }
  .auth-tabs button.active {
    color: #0066cc;
    border-bottom-color: #0066cc;
    font-weight: 600;
  }
  .auth-desc {
    font-size: 0.88rem;
    color: #555;
    margin: 0 0 1rem;
  }
  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
  }
  .auth-form input {
    padding: 0.5rem 0.65rem;
    border: 1px solid #ddd;
    border-radius: 6px;
    font: inherit;
    font-size: 0.95rem;
  }
  .auth-form input:focus { outline: 2px solid #4a7fd4; border-color: transparent; }
  /* v3.92 忘記密碼 link button 樣式 + 成功訊息綠色 */
  .auth-link {
    background: none;
    border: none;
    color: #4a90e2;
    text-decoration: underline;
    font-size: 0.9em;
    padding: 4px 0;
    cursor: pointer;
    text-align: center;
  }
  .auth-link:hover {
    color: #2d6cc0;
  }
  .auth-success {
    color: #2d8d3e;
    background: #e8f5ea;
    padding: 8px 10px;
    border-radius: 6px;
    border: 1px solid #b8e0c0;
    font-size: 0.9em;
    margin: 4px 0;
  }
  .auth-error {
    margin: 0;
    color: #c00;
    font-size: 0.85rem;
  }
  button.small.primary {
    background: #0066cc;
    color: #fff;
    border-color: #0066cc;
  }
  button.small.primary:hover:not(:disabled) { background: #0055aa; }
  button.small.primary:disabled { opacity: 0.5; cursor: not-allowed; }

  /* Text format modal */
  .text-modal { max-width: 560px; }
  .modal-title { margin: 0 0 0.5rem; font-size: 1.1rem; }
  .export-image-error { margin-top:10px; padding:8px 12px; background:#fef0f0; border-left:3px solid #c53030; color:#742a2a; font-size:0.9rem; border-radius:4px; }
  /* v4.974：匯出官網代碼 modal */
  .export-code-modal { max-width: 480px; padding: 1.2rem 1.5rem; }
  .exported-code-display {
    margin: 0.8rem 0 0.4rem;
    padding: 0.7rem 0.9rem;
    background: #f5f7fa;
    border: 2px dashed #4a7ab5;
    border-radius: 6px;
    font-family: 'Menlo', 'Consolas', 'Monaco', monospace;
    font-size: 1.3rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    color: #1e3a5f;
    text-align: center;
    user-select: all;
    word-break: break-all;
  }
  .exported-totals { margin: 0 0 0.8rem; font-size: 0.85rem; text-align: center; }
  .exported-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; align-items: center; margin-top: 0.6rem; }
  .exported-actions .button-like {
    display: inline-block;
    padding: 0.32rem 0.7rem;
    background: #eef2f8;
    border: 1px solid #c9d2e0;
    border-radius: 5px;
    color: #2a5aa0;
    text-decoration: none;
    font-size: 0.85rem;
    cursor: pointer;
    transition: background 0.15s;
  }
  .exported-actions .button-like:hover { background: #dfe7f3; }
  @media (max-width: 600px) {
    .export-code-modal { max-width: 92vw; padding: 1rem 1rem; }
    .exported-code-display { font-size: 1.05rem; padding: 0.6rem 0.5rem; }
    .exported-actions { flex-direction: column; align-items: stretch; }
    .exported-actions > * { width: 100%; text-align: center; }
  }
  .official-import-help { background:#f4f7fa; border:1px solid #d0dbe7; border-radius:6px; padding:0.5rem 0.8rem; margin:0.5rem 0; font-size:0.85rem; }
  .official-import-help summary { cursor:pointer; font-weight:600; color:#2a5aa0; }
  .official-import-help .help-body { margin-top:0.5rem; }
  .official-import-help ol { margin:0.3rem 0 0.6rem 1.2rem; padding:0; line-height:1.6; }
  .official-import-help kbd { background:#eee; border:1px solid #ccc; border-radius:3px; padding:0 0.25rem; font-family:monospace; font-size:0.8em; }
  .official-import-help a { color:#2a5aa0; }
  .bm-code { width:100%; font-family:'Consolas','Menlo',monospace; font-size:0.72rem; padding:0.4rem; border:1px solid #c5d0de; border-radius:4px; background:#eef3f9; color:#222; margin-bottom:0.3rem; box-sizing:border-box; white-space:pre; overflow-x:auto; }
  .bm-drag-wrapper { list-style:none; text-align:center; margin:0.6rem 0; }
  .bm-drag-btn { display:inline-block; background:linear-gradient(135deg,#2a5aa0,#4a7ac5); color:#fff !important; padding:0.6rem 1.4rem; border-radius:6px; font-weight:700; text-decoration:none; cursor:move; box-shadow:0 3px 8px rgba(42,90,160,.35); user-select:none; border:2px solid #1a4080; }
  .bm-drag-btn:hover { transform:translateY(-1px); box-shadow:0 4px 12px rgba(42,90,160,.5); }
  .bm-drag-btn:active { cursor:grabbing; }
  .fallback-help { margin-top:0.8rem; padding:0.4rem 0.6rem; background:#f9f9f9; border:1px dashed #ccc; border-radius:4px; }
  .fallback-help summary { cursor:pointer; }
  .small-note { font-size:0.78rem; color:#666; margin:0.3rem 0 0; }
  .text-area {
    width: 100%;
    min-height: 260px;
    font-family: 'Consolas', 'Menlo', monospace;
    font-size: 0.85rem;
    padding: 0.6rem;
    border: 1px solid #ddd;
    border-radius: 6px;
    resize: vertical;
    box-sizing: border-box;
    background: #fafafa;
  }
  .text-actions {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
    flex-wrap: wrap;
  }
  code {
    background: #eef;
    padding: 0.1rem 0.35rem;
    border-radius: 3px;
    font-size: 0.82rem;
  }

  /* v2.129：preview modal 內的卡圖點擊放大 */
  .pv-img-btn {
    position: relative;
    display: block;
    background: none;
    border: none;
    padding: 0;
    cursor: zoom-in;
  }
  .pv-img-btn:hover .pv-zoom-hint { opacity: 1; }
  .pv-zoom-hint {
    position: absolute;
    top: 0.4rem; right: 0.4rem;
    background: rgba(0, 0, 0, 0.5);
    color: #fff;
    padding: 0.15rem 0.4rem;
    border-radius: 0.4rem;
    font-size: 0.85rem;
    opacity: 0.6;
    pointer-events: none;
    transition: opacity 0.12s;
  }
  /* v2.129：全螢幕放大 lightbox（與 /cards 一致） */
  .lightboxOverlay {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.88);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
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

  /* ══════════════════════════════════════════════════════════════════════════
     ⭐⭐⭐ v6.213 手機版牌組編輯器：①不再左右滑動 ②聚焦輸入框不再放大
     ──────────────────────────────────────────────────────────────────────────
     做法**比照卡牌資料庫 /cards**（v6.044 修過手機版面）：
       ・軌道一律 `minmax(0, 1fr)`（見上面 .layout 的 @media 900px），
       ・並排的控制項用 `flex-wrap: wrap` 讓它換行（/cards 的 .controls 本來就是），
       ・會收縮的 flex 子項補 `min-width: 0`（否則 flex item 的自動最小尺寸是 min-content）。

     ⚠ 這一整塊只在 ≤600px 生效 ⇒ **桌機一個像素都不會變**（正對照見
       scripts/test-v6213-mobile-deck-editor.mjs：桌機分支的宣告逐字未動）。
     ⚠ 放在樣式區塊最尾端是刻意的：`.pk-search`（:2743）、`.deck-title`（:2632）、
       `.auth-form input`（:3502）、`.text-area`／`.bm-code`（:3594~）都在前面，
       同權重時後出現者勝 —— 放在前面會被它們蓋掉而**靜默失效**。
     ══════════════════════════════════════════════════════════════════════════ */
  @media (max-width: 600px) {
    /* ── ① 橫向溢出：搜尋列 ─────────────────────────────────────────────
       `.pk-search-row` 是 `display:flex` 且**沒有** wrap；裡面是
         ・`.pk-search`（input）—— flex 子項的自動最小尺寸是 min-content，
           而 input 的 min-content 是它的內建尺寸（預設 size=20，約 150~180px）；
         ・`.pk-mode-select`（select，`flex-shrink: 0`）—— 最長選項
           「關鍵字（搜尋招式）」是 nowrap，約 120~140px。
       兩者相加就已經逼近手機可用寬度，再加上 .picker 的 padding 與 main 的 padding
       就一定超出 ⇒ 這是撐大 `1fr` 軌道的主要來源之一。 */
    .pk-search-row { flex-wrap: wrap; }
    .pk-search { min-width: 0; flex: 1 1 100%; }
    /* 卡包下拉：桌機是 `max-width: 260px`，手機可用寬度可能比這還窄。 */
    .pk-set-select { max-width: 100%; }
    /* ── ② iOS 聚焦自動放大 ────────────────────────────────────────────
       iOS Safari 在聚焦 font-size < 16px 的表單控制項時，會**自動把整個畫面放大**
       （放大後畫面比視窗寬 ⇒ 又可以左右拖，兩個症狀會一起出現）。
       ⚠ app.html 的 viewport 已經寫了 `user-scalable=no, maximum-scale=1`，
         但 iOS 10 之後 Safari **不保證遵守**這兩個值（而且它們本身有無障礙代價），
         所以**不能**靠它們，也刻意不去加碼。唯一可靠又不傷無障礙的做法就是
         把手機上會被聚焦的控制項字級提到 16px。
       ⚠ 用 `px` 不用 `rem`：門檻是瀏覽器寫死的 16 **CSS px**，使用者若把瀏覽器
         根字級調小，`1rem` 就會 < 16px 而靜默失效。
       ⚠ 只有這一塊（≤600px）改，桌機字級完全不動。 */
    .pk-search,
    .pk-mode-select,
    .pk-set-select,
    .deck-title,
    .text-area,
    .bm-code,
    .auth-form input { font-size: 16px; }
    /* >>> v6497-mobile-filter-css */
    /* ⭐v6.497 手機篩選收合鈕（只在 ≤600px 渲染，見 $lib/mobile-filters）：44px 高（觸控目標） */
    .pk-filter-toggle {
      min-height: 44px; width: 100%; box-sizing: border-box;
      border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #374151;
      font: inherit; font-size: 0.95rem; font-weight: 600; cursor: pointer;
    }
    .pk-filter-toggle.has-active { border-color: var(--ui-accent); color: var(--ui-link); background: var(--ui-accent-soft); }
    /* 觸控目標（站長手機清單第 5 項）：篩選鈕 36px、其餘按鈕與輸入框 40px 高；摺疊標題用上下內距放大可點範圍 */
    .pk-chip { min-height: 36px; box-sizing: border-box; }
    .to-board, .auth-btn, button.small, .deck-title, .pk-search, .pk-set-select { min-height: 40px; box-sizing: border-box; }
    .to-board { display: inline-flex; align-items: center; }
    .preset-section > .preset-summary { padding-top: 10px; padding-bottom: 10px; }
    /* （排序 ▲▼ 與卡片 ＋／☆ 的尺寸在下方 pointer:coarse 區塊，那裡排在後面、同權重會蓋過這裡） */
    /* <<< v6497-mobile-filter-css */
  }
  /* ⭐v6.468（全站 audit）：觸控裝置上牌組排序 ▲▼（原 18×14px）與卡片 ＋／−／☆／×（原 26px）放大到手指點得到。
     只在 pointer:coarse 生效 ⇒ 桌機滑鼠的版面不變。 */
  @media (pointer: coarse) {
    /* ⭐v6.497：再放大到 36／40px（站長手機清單第 5 項：觸控目標 36～44px） */
    .deck-reorder-btn { min-width: 36px; min-height: 36px; font-size: 0.75rem; }
    button.icon, .picker-list li button.icon { min-width: 40px; min-height: 40px; }
    /* ⭐v6.631（站長：iPad 10.5 上放大鏡、星星最愛等圖示「稍微位置偏移」）：iPad／手機 Safari 的按鈕有預設內距，
       表情符號字形的盒子又比字大 ⇒ 圖示會往一邊偏。改成彈性置中、拿掉預設內距（尺寸不變，只是置中）。
       只放在觸控分支：桌機 CSS 有逐字指紋守衛（test-v6213）。 */
    button.icon { display: inline-flex; align-items: center; justify-content: center; padding: 0; }
    .pv-fav-btn { display: inline-flex; align-items: center; justify-content: center; }
    /* 「← 首頁」可點範圍放大（padding＋等量負 margin，版面不動）。⚠ 本頁的桌機 CSS 有逐字指紋守衛（test-v6213）⇒ 只放在觸控分支 */
    .back { display: inline-block; padding: 10px 8px; margin: -10px -8px; }
  }
  /* >>> v6476-desktop-theme */
  /* ══ v6.476 網頁版（≥1024px）：淺色／深色主題＋版面優化 ══════════════════════════════
     ・顏色一律讀 layout 的 --ui-* 色票；整頁底色由 layout 依 THEMED_ROUTES 掛 data-ui-themed。
     ・全部在 min-width:1024px 內 ⇒ 手機不變；而且 test-v6213 的「桌機 CSS 指紋」只取 @media 以外的部分
       ⇒ 上方原本的桌機樣式一個宣告都沒動（指紋不變）。
     ・網頁版有全站頂端列 ⇒ 頁首的「← 首頁」收起；頁首變成一張卡片，三欄面板加圓角與陰影。
     ・所有視窗（卡片詳情、帳號、匯出、套牌戰績）共用 .pv-inner ⇒ 一起換色。 */
  @media (min-width: 1024px) {
    main { max-width: 1280px; margin-top: 24px; color: var(--ui-text); }
    .page-head {
      padding: 16px 22px;
      background: var(--ui-hero-bg);
      border: 1px solid var(--ui-border);
      border-radius: 16px;
      box-shadow: var(--ui-shadow);
      align-items: center;
      margin-bottom: 18px;
    }
    .page-head > .back { display: none; }
    .page-head h1 { color: var(--ui-text); font-size: 1.5rem; }
    .hint, .muted, .deck-size, .entry-sub, .pick-sub, .empty, .small-note { color: var(--ui-text-muted); }
    .version-tag { background: var(--ui-accent-soft); color: var(--ui-link); }
    .back, .auth-sub, .auth-link { color: var(--ui-link); }
    .to-board { color: var(--ui-link); border-color: var(--ui-border); background: var(--ui-bg-elev); }
    .layout { gap: 18px; }
    /* ⭐v6.480（站長：「依你的建議處理」第 7 項）找卡面板黏在頂端列下方：牌組很長、往下捲去調張數時，
       右邊的搜尋與卡片清單一直看得到，不用捲回最上面。面板高度＝視窗高度扣頂端列，清單吃剩下的空間自己捲。
       ⚠ 只有面板自己 align-self:start（其他兩欄維持等高）。
       ⚠ 矮螢幕：清單至少留 240px，放不下時整個面板自己捲（overflow-y:auto），不會有看不到的部分。 */
    .picker {
      position: sticky;
      top: calc(var(--safe-top, 0px) + 72px);
      align-self: start;
      max-height: calc(100vh - var(--safe-top, 0px) - 88px);
      overflow-y: auto;
      box-sizing: border-box;
    }
    .picker-list { max-height: none; flex: 1 1 auto; min-height: 240px; }
    .rail, .deck-pane, .picker {
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 14px;
      box-shadow: var(--ui-shadow);
    }
    .rail-head > strong, .preset-section > .preset-summary { color: var(--ui-text); }
    .preset-section { border-top-color: var(--ui-border); }
    .preset-count { background: var(--ui-bg-sunken); color: var(--ui-text-muted); }
    .deck-list li:hover { background: var(--ui-bg-sunken); }
    .deck-list li.active { background: var(--ui-accent-soft); box-shadow: inset 3px 0 0 var(--ui-accent); }
    .deck-pick { color: var(--ui-text); }
    .deck-reorder-btn { border-color: var(--ui-border); color: var(--ui-accent); }
    .deck-title, .pk-search, .pk-mode-select, .pk-set-select, .text-area, .bm-code, .auth-form input {
      background: var(--ui-input-bg);
      color: var(--ui-text);
      border-color: var(--ui-border);
    }
    .pk-mode-select.keyword { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .pk-mode-select:hover:not(.keyword) { background: var(--ui-bg-sunken); }
    .count { background: var(--ui-accent-soft); border-color: var(--ui-border); color: var(--ui-link); }
    .count.bad { background: rgba(224, 83, 63, 0.14); border-color: #e0533f; color: #e0533f; }
    .validation { background: rgba(245, 166, 35, 0.14); color: var(--ui-text); border: 1px solid rgba(245, 166, 35, 0.45); }
    .validation.ok { background: var(--ui-accent-soft); color: var(--ui-text); border-color: var(--ui-accent); }
    .entry { background: var(--ui-bg-sunken); border-radius: 8px; }
    .entry-name, .pick-name { color: var(--ui-text); }
    .picker-list li:hover { background: var(--ui-bg-sunken); }
    .picker-list li.previewing { background: var(--ui-accent-soft); outline-color: var(--ui-accent); }
    .pk-label { color: var(--ui-text-muted); }
    .pk-chip {
      background: var(--ui-bg-elev);
      color: var(--ui-text);
      border-color: var(--ui-border);
      border-radius: 999px;
    }
    .pk-chip:hover:not(.active) { background: var(--ui-bg-sunken); border-color: var(--ui-accent); }
    .pk-chip.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .pk-chip-tag, .pk-chip-type { color: var(--ui-text); }
    .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    .pk-chip-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }
    .pk-chip-stage { border-color: var(--ui-border); }
    .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    .pk-chip-mark { border-color: var(--ui-border); }
    .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
    button.small, label.file, button.icon {
      background: var(--ui-bg-elev);
      color: var(--ui-text);
      border-color: var(--ui-border);
    }
    button.small:hover, button.icon:hover:not(:disabled) { background: var(--ui-bg-sunken); }
    button.small.danger { color: #e0533f; border-color: rgba(224, 83, 63, 0.45); }
    button.small.primary { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    button.small.primary:hover:not(:disabled) { filter: brightness(1.08); background: var(--ui-chip-active-bg); }
    .stat-track { background: var(--ui-bg-sunken); }
    .auth-btn { background: var(--ui-bg-elev); border-color: var(--ui-border); color: var(--ui-text); }
    .auth-btn:hover { background: var(--ui-accent-soft); }
    .auth-email { color: var(--ui-text-muted); }
    /* 視窗 */
    .pv-inner { background: var(--ui-bg-elev); color: var(--ui-text); border: 1px solid var(--ui-border); }
    .pv-close { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
    .pv-close:hover { background: var(--ui-accent-soft); }
    .pv-variant-counter, .pv-top-counter { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text-muted); }
    .pv-top-count-label, .pv-evo-chain-label, .evo-card-link { color: var(--ui-link); }
    .pv-evolve, .pv-setinfo, .pv-wrc, .evo-arrow, .evo-or { color: var(--ui-text-muted); }
    .pv-rules, .ab-effect, .atk-effect { color: var(--ui-text); }
    .pv-section, .pv-counter { border-top-color: var(--ui-border); }
    .pv-evo-chain { background: var(--ui-accent-soft); border-left-color: var(--ui-accent); }
    .evo-card-link { background: var(--ui-bg-elev); border-color: var(--ui-border); }
    .evo-card-link:hover { background: var(--ui-accent-soft); }
    .evo-card-link.current { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .sub-badge { background: var(--ui-bg-sunken); color: var(--ui-text); }
    .auth-tabs { border-bottom-color: var(--ui-border); }
    .auth-tabs button { color: var(--ui-text-muted); }
    .auth-tabs button.active { color: var(--ui-link); border-bottom-color: var(--ui-accent); }
    .auth-desc, .ds-msg, .ds-sub, .ds-card-h, .ds-notes, .ds-pending { color: var(--ui-text-muted); }
    .ds-card { background: var(--ui-bg-sunken); border-color: var(--ui-border); }
    .ds-table th, .ds-table td { border-bottom-color: var(--ui-border); }
    .ds-table thead th { background: var(--ui-bg-elev); color: var(--ui-text-muted); }
    .exported-code-display, .official-import-help, .fallback-help { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
    .exported-actions .button-like { background: var(--ui-bg-elev); border-color: var(--ui-border); color: var(--ui-link); }
    .exported-actions .button-like:hover { background: var(--ui-accent-soft); }
    .official-import-help summary, .official-import-help a { color: var(--ui-link); }
    .official-import-help kbd, code { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
  }
  /* <<< v6476-desktop-theme */
  /* >>> v6475-desktop-theme */
  /* ⭐v6.475：卡片詳情的左右箭頭與卡牌資料庫那一組必須逐字相同（test-v6303 F1／F3：兩頁箭頭同一套）⇒ 網頁版主題的箭頭配色兩頁一起改。
     只在 min-width:1024px（test-v6213 的桌機指紋只取 @media 以外 ⇒ 不受影響）。
     ⚠ v6.476 修正：站長 v6.303 裁定箭頭是「半透明底＋半透明框」（test-v6303 G C③ 在 CI 量 1366 寬）⇒ 只換字色、hover 用半透明綠，
       不可以蓋成不透明的底色或框線（v6.475 這樣寫，CI 紅）。 */
  @media (min-width: 1024px) {
    .pv-nav { color: var(--ui-text); }
    .pv-nav:hover { background: rgba(61, 187, 122, 0.22); }
  }
  /* <<< v6475-desktop-theme */
  /* >>> v6498-mobile-dark */
  /* ⭐v6.504 全站版面統一（站長選「以電腦版現有綠色系為基準」）：本區塊的條件從「手機＋深色」放寬成「手機（不分深淺）」，
     前綴 :global(html:not([data-ui-wide])) ⇒ 手機淺色也改讀同一套 --ui-* 色票，與網頁版淺色一致。下方 v6.498 的原說明保留作歷史紀錄。 */
  /* ⭐v6.498 手機／平板深色主題（站長手機清單第 6 項：深色主題原本只有網頁版 ≥1024px）。
     ・條件：<html data-theme='dark'> 且不是網頁版（沒有 data-ui-wide）⇒ 手機淺色（預設）一個像素都不變，網頁版也不變。
     ・內容：本頁網頁版主題區塊（min-width:1024px）裡「只跟顏色有關」的宣告，原樣換成上面的條件（線寬、版面、尺寸一律不帶）；
       框線簡寫只取顏色（border-color），不會替手機版多出原本沒有的框。顏色讀 layout 的 --ui-* 深色色票。
     ・不用 @media（本頁的 @media 數量／桌機 CSS 指紋有守衛在釘）。 */
  :global(html:not([data-ui-wide])) main { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .page-head { background: var(--ui-hero-bg); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .page-head h1 { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hint,
  :global(html:not([data-ui-wide])) .muted,
  :global(html:not([data-ui-wide])) .deck-size,
  :global(html:not([data-ui-wide])) .entry-sub,
  :global(html:not([data-ui-wide])) .pick-sub,
  :global(html:not([data-ui-wide])) .empty,
  :global(html:not([data-ui-wide])) .small-note { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .version-tag { background: var(--ui-accent-soft); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .back,
  :global(html:not([data-ui-wide])) .auth-sub,
  :global(html:not([data-ui-wide])) .auth-link { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .to-board { color: var(--ui-link); border-color: var(--ui-border); background: var(--ui-bg-elev); }
  :global(html:not([data-ui-wide])) .rail,
  :global(html:not([data-ui-wide])) .deck-pane,
  :global(html:not([data-ui-wide])) .picker { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .rail-head > strong,
  :global(html:not([data-ui-wide])) .preset-section > .preset-summary { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .preset-section { border-top-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .preset-count { background: var(--ui-bg-sunken); color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .deck-list li:hover { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .deck-list li.active { background: var(--ui-accent-soft); box-shadow: inset 3px 0 0 var(--ui-accent); }
  :global(html:not([data-ui-wide])) .deck-pick { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .deck-reorder-btn { border-color: var(--ui-border); color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .deck-title,
  :global(html:not([data-ui-wide])) .pk-search,
  :global(html:not([data-ui-wide])) .pk-mode-select,
  :global(html:not([data-ui-wide])) .pk-set-select,
  :global(html:not([data-ui-wide])) .text-area,
  :global(html:not([data-ui-wide])) .bm-code,
  :global(html:not([data-ui-wide])) .auth-form input { background: var(--ui-input-bg); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pk-mode-select.keyword { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .pk-mode-select:hover:not(.keyword) { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .count { background: var(--ui-accent-soft); border-color: var(--ui-border); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .count.bad { background: rgba(224, 83, 63, 0.14); border-color: #e0533f; color: #e0533f; }
  :global(html:not([data-ui-wide])) .validation { background: rgba(245, 166, 35, 0.14); color: var(--ui-text); border-color: rgba(245, 166, 35, 0.45); }
  :global(html:not([data-ui-wide])) .validation.ok { background: var(--ui-accent-soft); color: var(--ui-text); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .entry { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .entry-name,
  :global(html:not([data-ui-wide])) .pick-name { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .picker-list li:hover { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .picker-list li.previewing { background: var(--ui-accent-soft); outline-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .pk-label { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .pk-chip { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pk-chip:hover:not(.active) { background: var(--ui-bg-sunken); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .pk-chip.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .pk-chip-tag,
  :global(html:not([data-ui-wide])) .pk-chip-type { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .pk-chip-tag.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) .pk-chip-type.active { background: var(--type-bg, var(--ui-chip-active-bg)); border-color: var(--type-bg, var(--ui-chip-active-bg)); color: var(--type-fg, var(--ui-chip-active-text)); }
  :global(html:not([data-ui-wide])) .pk-chip-stage { border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pk-chip-stage.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) .pk-chip-mark { border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pk-chip-mark.active { background: var(--ui-chip-active-bg); border-color: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  :global(html:not([data-ui-wide])) button.small,
  :global(html:not([data-ui-wide])) label.file,
  :global(html:not([data-ui-wide])) button.icon { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) button.small:hover,
  :global(html:not([data-ui-wide])) button.icon:hover:not(:disabled) { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) button.small.danger { color: #e0533f; border-color: rgba(224, 83, 63, 0.45); }
  :global(html:not([data-ui-wide])) button.small.primary { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) button.small.primary:hover:not(:disabled) { background: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .stat-track { background: var(--ui-bg-sunken); }
  :global(html:not([data-ui-wide])) .auth-btn { background: var(--ui-bg-elev); border-color: var(--ui-border); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .auth-btn:hover { background: var(--ui-accent-soft); }
  :global(html:not([data-ui-wide])) .auth-email { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .pv-inner { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pv-close { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .pv-close:hover { background: var(--ui-accent-soft); }
  :global(html:not([data-ui-wide])) .pv-variant-counter,
  :global(html:not([data-ui-wide])) .pv-top-counter { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .pv-top-count-label,
  :global(html:not([data-ui-wide])) .pv-evo-chain-label,
  :global(html:not([data-ui-wide])) .evo-card-link { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .pv-evolve,
  :global(html:not([data-ui-wide])) .pv-setinfo,
  :global(html:not([data-ui-wide])) .pv-wrc,
  :global(html:not([data-ui-wide])) .evo-arrow,
  :global(html:not([data-ui-wide])) .evo-or { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .pv-rules,
  :global(html:not([data-ui-wide])) .ab-effect,
  :global(html:not([data-ui-wide])) .atk-effect { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .pv-section,
  :global(html:not([data-ui-wide])) .pv-counter { border-top-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pv-evo-chain { background: var(--ui-accent-soft); border-left-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .evo-card-link { background: var(--ui-bg-elev); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .evo-card-link:hover { background: var(--ui-accent-soft); }
  :global(html:not([data-ui-wide])) .evo-card-link.current { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .sub-badge { background: var(--ui-bg-sunken); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .auth-tabs { border-bottom-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .auth-tabs button { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .auth-tabs button.active { color: var(--ui-link); border-bottom-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .auth-desc,
  :global(html:not([data-ui-wide])) .ds-msg,
  :global(html:not([data-ui-wide])) .ds-sub,
  :global(html:not([data-ui-wide])) .ds-card-h,
  :global(html:not([data-ui-wide])) .ds-notes,
  :global(html:not([data-ui-wide])) .ds-pending { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .ds-card { background: var(--ui-bg-sunken); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .ds-table th,
  :global(html:not([data-ui-wide])) .ds-table td { border-bottom-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .ds-table thead th { background: var(--ui-bg-elev); color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .exported-code-display,
  :global(html:not([data-ui-wide])) .official-import-help,
  :global(html:not([data-ui-wide])) .fallback-help { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .exported-actions .button-like { background: var(--ui-bg-elev); border-color: var(--ui-border); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .exported-actions .button-like:hover { background: var(--ui-accent-soft); }
  :global(html:not([data-ui-wide])) .official-import-help summary,
  :global(html:not([data-ui-wide])) .official-import-help a { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .official-import-help kbd,
  :global(html:not([data-ui-wide])) code { background: var(--ui-bg-sunken); border-color: var(--ui-border); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .pv-nav { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .pv-nav:hover { background: rgba(61, 187, 122, 0.22); }
  /* 手機專用元件與網頁版收起的元素（上面抽不到）：篩選收合鈕、「← 首頁」 */
  :global(html:not([data-ui-wide])) .pk-filter-toggle { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .pk-filter-toggle.has-active { background: var(--ui-accent-soft); color: var(--ui-link); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .back { color: var(--ui-link); }
  /* <<< v6498-mobile-dark */
  /* >>> v6504-unify */
  /* ⭐v6.504 全站版面統一（站長選「以電腦版現有綠色系為基準」「手機拿掉 ← 首頁」「版本號只留首頁與頂端列」）：
     ・手機頁首改成與網頁版同一種卡片（框線、圓角、內距；底色由上方 v6498 區塊給），「← 首頁」收起。
     ・版本號標籤所有寬度都收起（版本號只在首頁與網頁版頂端列）。
     ・不用 @media（本頁桌機 CSS 有逐字指紋守衛）。 */
  :global(html:not([data-ui-wide])) .page-head { padding: 12px 14px; border: 1px solid var(--ui-border); border-radius: 14px; align-items: center; }
  :global(html:not([data-ui-wide])) .page-head > .back { display: none; }
  :global(html:not([data-ui-wide])) .page-head h1 { font-size: 1.3rem; }
  :global(html) .version-tag { display: none; }
  :global(html:not([data-ui-wide])) main { margin-top: calc(12px + var(--safe-top, 0px)); }   /* 頁首卡片頂端與其他頁一致（12px） */
  /* ⭐v6.506 全站版面統一 第 3 步：主要按鈕統一成綠色主色（原本「存檔／讀取」與 primary 小按鈕是藍色 #0066cc）——所有寬度 */
  :global(html) .cloud-btn { background: var(--ui-accent) !important; color: var(--ui-accent-contrast) !important; border-color: var(--ui-accent) !important; }
  :global(html) .cloud-btn:hover { background: var(--ui-accent) !important; filter: brightness(1.08); }
  :global(html) button.small.primary { background: var(--ui-accent); color: var(--ui-accent-contrast); border-color: var(--ui-accent); }
  :global(html) button.small.primary:hover:not(:disabled) { background: var(--ui-accent); filter: brightness(1.08); }
  :global(html) .auth-tabs button.active { color: var(--ui-link); border-bottom-color: var(--ui-accent); }
  :global(html) .preset-section > .preset-summary:hover { color: var(--ui-link); }
  :global(html) .to-board { color: var(--ui-link); border-color: var(--ui-border); background: var(--ui-bg-elev); }
  :global(html) .sync-idle { background: var(--ui-bg-sunken); color: var(--ui-text-muted); }   /* 「⬜ 本機」標籤：深色主題下原本是亮白色 */
  /* <<< v6504-unify */

  /* >>> v6656-aligned-filter-rows */
  .pk-filters { --card-filter-label-width: 4.75rem; gap: .45rem; min-width: 0; }
  .pk-filters .pk-chip-row { display: grid; grid-template-columns: var(--card-filter-label-width) minmax(0, 1fr); gap: .4rem; align-items: start; }
  .pk-filters .pk-label { width: auto; text-align: left; margin: 0; font-size: .8rem; line-height: 36px; white-space: nowrap; }
  .pk-filters .pk-options { display: flex; flex-wrap: wrap; align-items: center; gap: .35rem; min-width: 0; }
  .pk-filters .pk-chip { min-height: 36px; min-width: 36px; box-sizing: border-box; }
  .pk-filters .pk-set-select { min-width: 0; max-width: 100%; min-height: 36px; }
  /* <<< v6656-aligned-filter-rows */
  /* 共用篩選列在卡牌資料庫使用橫向 flex。編輯器直排時，依內容決定區塊高度。 */
  .pk-filters > :global(.trait-filters),
  .pk-filters > :global(.cost-filters) { flex-basis: auto; }
  /* ⭐v6.772 桌機「更多篩選」 */
  @media (min-width: 601px) {
    .pk-more-toggle { align-self: flex-start; min-height: 34px; padding: 0 .9rem; border: 1px solid var(--ui-border); border-radius: 8px; background: var(--ui-bg-elev); color: var(--ui-text); font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer; }
    .pk-more-toggle.has-active { border-color: var(--ui-accent); color: var(--ui-link); background: var(--ui-accent-soft); }
  }
</style>
