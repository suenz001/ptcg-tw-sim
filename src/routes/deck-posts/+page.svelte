<script lang="ts">
  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一
  import { uiConfirm } from '$lib/game/battle-dialog';   // ⭐v6.717 原生 confirm 換成頁內視窗
  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）
  // 牌組公布欄（v6.139 批次 2：讀 ＋ 匯入）。
  //
  // 設計定案：docs/牌組公布欄-設計定案.md。後端是 v6.138 批次 1。
  // 本批只做「瀏覽 ＋ 匯入到自己的牌組」；投稿入口與按讚按鈕在批次 3。
  //
  // ⚠ 幾件刻意的決定：
  //   ・明細用 loadDeckSets 只載這副牌需要的卡包，不是 loadAllSets（40 個卡包 4.6MB，
  //     /cards 全量渲染曾經是效能事故源，v6.118）。
  //   ・卡圖只在打開投稿明細時載入，每個卡號顯示一格。
  //   ・API 只有正式站有（beta github.io 沒有 Oracle 端點）→ 明確顯示，不要讓人以為壞了。
  //   ・所有欄位都走 Svelte 的預設 escape，全頁不得出現 {@html}（投稿內容是玩家自由輸入）。
  import { onMount } from 'svelte';
  import { base } from '$app/paths';
  import { replaceState } from '$app/navigation';
  import { postIdFromSearch, postShareUrl, withPostParam } from '$lib/deck-posts/share-link';   // ⭐v6.484 每篇投稿有自己的網址
  import type { Card } from '$lib/cards/types';
  import { loadDeckSets, buildCardIndex } from '$lib/cards/pool';
  // >>> v6594-deck-post-thumbs
  import { splitNoteSource } from '$lib/deck-posts/note-source';
  import { cardThumb } from '$lib/cards/thumb';   // ⭐v6.594 明細縮圖（全站單一來源；後台切官方原圖時照政策走原圖）
  import { retryImg } from '$lib/img-retry';     // ⭐v6.594 縮圖失敗立刻改官方原圖；最後還是失敗 ⇒ 全站共用的「暗框＋卡名」外觀（不換卡背）
  import DeckImageGrid from '$lib/deck-posts/DeckImageGrid.svelte';
  import PostCoverPicker from '$lib/deck-posts/PostCoverPicker.svelte';
  import { withPostDeadline } from '$lib/deck-posts/request-deadline';
  import { downloadDeckImage, renderDeckImage } from '$lib/decks/deck-image';
  import { buildDetailGroups, zoomableItems, stepZoomKey, loadDetailView, saveDetailView, type DetailView, type DetailItem } from '$lib/deck-posts/detail-view';
  // <<< v6594-deck-post-thumbs
  import { migrateDeck, migrateCardId, repairHistoricPostEntries } from '$lib/decks/cardIdMigration';
  import { newDeck, upsertDeck, loadDecks } from '$lib/decks/storage';
  import { syncDeckToCloud, readLocalDecksRevUid, bumpCloudDecksRev, markDecksRevBumpPending } from '$lib/decks/cloud';   // ⭐v6.711 匯入後更新 rev
  import {
    isolateCrossAccountLocalStorage,
    markAnonLocalEdit,
    markMemberLocalEdit,
    markMemberCloudPushSucceeded,
  } from '$lib/decks/member-sync';
  import { twoCardStadiumSide, validateDeck } from '$lib/decks/validation';
  // ⭐ v6.340：這一頁也會跑 validateDeck。不載政策的話，玩家從外部連結直接開公布欄時
  //   會拿程式內建政策判定 ⇒ 出現「公布欄說合法、牌組編輯器說不合法」的分裂。
  //   ⚠ 刻意**不**放進 +layout：首頁在 v6.306 特地做成 0 次 Firestore 讀取，不能被這條打回去。
  import { loadCardPolicyOnce } from '$lib/cards/policy-loader';
  import type { Deck } from '$lib/decks/types';
  import { VERSION } from '$lib/version';
  import { auth } from '$lib/firebase';
  import { onAuthStateChanged, type User } from 'firebase/auth';

  // ⭐ v6.340：載入後台政策（同一個分頁只會真的讀一次；讀不到就維持程式內建值）。
  //   ⚠ 公布欄的合法性顯示是玩家點開牌組時才算，那時候政策早就到了。
  void loadCardPolicyOnce();
  // ⚠ 留言載入失敗時「保留上一份好資料」一律走 v6.177 的中央述詞，不另寫一套、也不清空。
  import { adoptOrKeep } from '$lib/ui/stale-keep';
  // ⭐v6.583 投稿附加對戰紀錄（錦標賽回放＋一般對戰復盤）
  import { DPR_API, parseDprList, parseDprCandidates, dprWatchUrl, dprResultText, isAttachableLocalReplay, type DprList, type DprCandidate } from '$lib/deck-posts/replays';
  import PlayerProfileModal from '$lib/profile/PlayerProfileModal.svelte';
  import type { ProfileAuthCtx, ProfileLookupTarget } from '$lib/profile/profile-api';

  let profileTarget = $state<ProfileLookupTarget | null>(null);
  function openAuthorProfile(post: { id: string; authorName: string }) {
    profileTarget = { postId: post.id, fallbackNick: post.authorName };
  }
  async function getProfileAuthCtx(): Promise<ProfileAuthCtx | null> {
    const u = firebaseUser ?? auth.currentUser;
    if (!u || u.isAnonymous) return null;
    let token: string | null = null;
    try { token = await u.getIdToken(); } catch { token = null; }
    return { uid: u.uid, token };
  }

  type PostSummary = {
    id: string;
    authorName: string;
    deckName: string;
    notes: string;
    archetype: string;
    cardTotal: number;
    coverCard?: { cardId: string; name: string; imageUrl: string };
    likeCount: number;
    downloadCount: number;
    // ⚠ 宣告成選填：伺服器一定會回，但玩家瀏覽器可能還握著上一版（或 30 秒列表快取）
    //   的舊 payload，全部讀取點一律 `?? 0`。
    commentCount?: number;
    replayCount?: number;
    createdAt: number;
    tournament: null | { eventId: string; eventName: string; finishedAt: number; placementLabel: string };
  };
  type PostDetail = PostSummary & {
    entries: { cardId: string; count: number }[];
    likedByMe?: boolean;
    downloadedByMe?: boolean;
    mine?: boolean;
  };
  type MyPost = PostSummary & { status: 'published' | 'hidden' | 'deleted' };
  /** 一則留言。⚠ 伺服器不回 uid：`mine` 是伺服器比對後的布林值。 */
  type PostComment = {
    id: string;
    postId: string;
    authorName: string;
    text: string;
    createdAt: number;
    admin: boolean;
    mine: boolean;
  };
  type Eligible = { eventId: string; eventName: string; finishedAt: number; placementLabel: string; alreadyPosted: boolean; coverCardIds?: string[] };

  // ⚠ 賽事與「我的投稿」端點的路徑是 /api/deck-posts-xxx（**連字號**，不是 /api/deck-posts/xxx）。
  //   後者會被伺服器的 `/api/deck-posts/:id` 單段 pattern 整個吃掉、永遠回 404（v6.138 踩過）。
  //   所以下面呼叫時是 api('-mine') / api('-tournament/submit')，字串直接接在 API 後面。
  const API = '/api/deck-posts';

  let firebaseUser = $state<User | null>(null);
  let posts = $state<PostSummary[]>([]);
  let total = $state(0);
  let page = $state(1);
  const pageSize = 20;
  // ⭐v6.185 新增 'comments' =「最新留言」（最近有人留言的牌組排最前面）。
  //   ⚠ 伺服器端照 deckPosts.lastCommentAt 排，沒有任何留言的投稿該欄位是 0 ⇒
  //     一律排在有留言的之後、彼此依發布時間新→舊，名次穩定不亂跳。
  let sort = $state<'new' | 'likes' | 'downloads' | 'comments' | 'replays'>('new');
  let tournamentOnly = $state(false);
  // ⭐v6.754 只看網站官方帳號（網站小秘書）投稿的牌組；舊伺服器不認識（回應沒有 officialFilter）⇒ 不顯示這個選項
  let officialOnly = $state(false);
  let officialSupported = $state(false);
  let replayStatsSupported = $state(false);
  // ── v6.218 關鍵字搜尋 ──────────────────────────────────────────────
  //   同一個輸入框：空白分隔多個關鍵字＝每個都要命中（AND）；單一關鍵字命中＝
  //   牌組名∨作者∨說明∨留言 含該字，∨ 牌組裡有卡名含該字的卡（都是部分比對）。
  //   ⚠ 搜尋是**伺服器端**的（?q=）——公布欄分頁載入，前端只篩得到當頁，
  //     玩家會誤以為那個牌組不存在。卡名→cardId 的解析也在伺服器（那邊有完整卡池），
  //     前端不必為了搜尋載卡片資料庫、也沒有 id 清單塞爆 URL 的問題。
  let searchQ = $state(typeof location !== 'undefined' ? (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 60) : '');
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  // 舊伺服器不認識 ?q=（回應沒有 q 哨兵欄位）⇒ 會靜默回「未過濾」的完整列表。
  //   要明講，不能讓玩家以為搜尋有生效（v1.17 combined:true 哨兵的同一課）。
  let searchUnsupported = $state(false);
  let loading = $state(true);
  let loadError = $state('');
  let apiUnavailable = $state(false);

  // 明細
  let openPost = $state<PostDetail | null>(null);
  let detailLoading = $state(false);
  let detailError = $state('');
  let detailCards = $state<Map<string, Card>>(new Map());
  let detailMissing = $state<string[]>([]);
  // >>> v6594-deck-post-thumbs-state
  // ⭐v6.594 牌表顯示方式（牌組圖／縮圖／文字，瀏覽器記住）與大圖檢視（記 key，不記物件：換篇後找不到就自動關閉）
  let detailView = $state<DetailView>(loadDetailView());
  let zoomKey = $state<string | null>(null);
  function setDetailView(v: DetailView) { detailView = v; saveDetailView(v); }
  // <<< v6594-deck-post-thumbs-state
  let imageJob = $state<AbortController | null>(null);
  let detailImageError = $state('');
  let importMsg = $state('');
  let importWarn = $state('');
  let likeBusy = $state(false);
  // ⚠ 按讚失敗**不能**寫進 detailError：modal 的分支順序是 detailLoading → detailError → openPost，
  //   detailError 一有值就會把整份牌表換成一行錯誤，看起來像明細壞掉（Fable 5 review 指出）。
  let likeError = $state('');
  // ⚠ 刪除是不可逆的（讚數與收藏數會歸零），而且連點第二下會撞伺服器的
  //   `status: { $ne: 'deleted' }` 條件回 404 ——「刪除明明成功了卻對玩家報錯」。
  let deleteBusy = $state('');
  let mineSeq = 0;
  let mineAccountSeq = 0;
  // 編輯顯示名稱與說明（⚠ 牌組內容 entries 與 deckName 永遠不可改 —— 換皮繼承讚的
  //   風險在牌組本身，名稱與說明文字不影響「這是哪一副牌」）
  let editId = $state('');
  let editNotes = $state('');
  let editBusy = $state(false);

  // v6.140 批次 3：分頁、投稿、我的投稿、賽事名次一鍵投稿
  let tab = $state<'all' | 'mine'>('all');
  let myPosts = $state<MyPost[]>([]);
  let myLoading = $state(false);
  let myError = $state('');
  let myNextCursor = $state<string | null>(null);
  let eligible = $state<Eligible[]>([]);

  let postOpen = $state(false);
  let myDecks = $state<Deck[]>([]);
  let pickDeckId = $state('');
  let postNotes = $state('');
  let postBusy = $state(false);
  let postError = $state('');
  let postOk = $state('');

  let coverSelectionSupported = $state(false);
  let postCoverId = $state('');
  let tournamentPost = $state<Eligible | null>(null);
  let tournamentCoverId = $state('');
  let tSubmitBusy = $state('');
  let tSubmitMsg = $state('');
  let tSubmitError = $state('');

  // ── v6.182 留言板 ─────────────────────────────────────────────────
  //   ⚠ 這整組狀態**與明細的載入狀態完全分開**。留言區的任何錯誤只能寫進 commentError，
  //     絕不可以寫 detailError —— modal 的分支順序是 detailLoading → detailError → openPost，
  //     detailError 一有值就會把整份牌表換成一行錯誤（v6.140 按讚踩過同一個坑）。
  const COMMENT_MAX = 300;                       // ⚠ 與伺服器的 DP_CMT_MAX 對齊
  let comments = $state<PostComment[]>([]);
  let commentsLoading = $state(false);
  let commentsHasMore = $state(false);
  let commentsOlderBusy = $state(false);
  let commentStale = $state(false);              // 這一份是沿用上一次的好資料（adoptOrKeep）
  let commentIsAdmin = $state(false);            // 只決定畫不畫刪除鈕；真正授權在伺服器
  let commentText = $state('');
  let commentBusy = $state(false);
  let commentDeleteBusy = $state('');
  let commentError = $state('');
  let commentSeq = 0;

  // ⚠ 請求代次（Fable 5 review 指出，我查證屬實）。兩個問題共用同一套解法：
  //   ① 明細載入中沒有關閉按鈕、closeDetail 又不清 detailLoading ⇒ 慢請求會把玩家鎖在
  //      全屏 backdrop 後面；而且「以為關掉了」之後，遲到的回應還會把 modal 重新彈開。
  //   ② 列表快速切排序／換頁時，慢的舊回應最後到就會蓋掉新的 ⇒ tab 與內容對不上
  //      （與 v6.135 錦標賽輪詢亂序是同一類 bug）。
  //   只有「這一發仍是最新一發」才允許寫回狀態。
  let listSeq = 0;
  let detailSeq = 0;

  const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));

  onMount(() => {
    const un = onAuthStateChanged(auth, (u) => {
      if (firebaseUser?.uid !== u?.uid) {
        mineAccountSeq++;
        dprSeq++; dprLocal = [];
        eligible = [];
        tournamentPost = null;
        tournamentCoverId = '';
        tSubmitBusy = ''; tSubmitError = ''; tSubmitMsg = '';
        postOpen = false;
        postBusy = false;
        mineSeq++;
        deleteBusy = '';
        editBusy = false;
        cancelEdit();
        myPosts = [];
        myNextCursor = null;
        myLoading = false;
        myError = '';
      }
      firebaseUser = u;
      // ⚠ 登入狀態要等 Firebase 還原完才知道（v6.026 推播的教訓：訂閱 effect 跑得比 auth 還早
      //   → 拿不到 token → 401 被吞掉）。所以這兩支只在拿到「非匿名使用者」後才發。
      if (u && !u.isAnonymous) { void fetchEligibility(); if (tab === 'mine') void fetchMine(); }
      else { eligible = []; myPosts = []; }
    });
    void fetchList();
    // ⭐v6.484 網址帶 ?post=<id> ⇒ 直接打開那一篇（玩家在 LINE 群分享的連結）
    const sharedId = postIdFromSearch(location.search);
    if (sharedId) void openDetail(sharedId);
    return () => {
      un();
      if (searchTimer) clearTimeout(searchTimer);
      cancelPostImage();
    };
  });

  // ⭐v6.484 開著哪一篇就把 post 參數寫進網址（replaceState：不新增瀏覽紀錄、不重新載入）；關掉就拿掉。
  //   ⚠ 用 urlPostId（openDetail 一開始就設）而不是 openPost：載入中重新整理也要能回到同一篇。
  let urlPostId = $state<string | null>(null);
  $effect(() => {
    const id = urlPostId;
    try {
      const next = withPostParam(location.search, id);
      if (next !== location.search) replaceState(location.pathname + next + location.hash, {});
    } catch { /* 路由還沒準備好：不寫網址 */ }
  });
  let shareCopied = $state(false);

  // >>> v6583-deck-post-replays
  // ⭐v6.583（站長 2026-10-17）：投稿可以附上這副牌的對戰紀錄（錦標賽回放、一般對戰復盤），不限場次；
  //   一般對戰復盤裡對手的名字由伺服器一律改成「對手」；vs AI／本機雙人不開放；投稿者本人與 admin 可以個別移除。
  //   ⚠ 這一區的請求**不走 api()**：api() 遇到非 JSON 會把整頁標成「測試站沒有 API」⇒ 舊伺服器沒有這支端點時
  //     會把整個公布欄藏掉。這裡拿不到就只是這一區不顯示（沒有 dprApi 哨兵＝不支援）。
  type LocalReplayRow = { id: string; meta: any; bytes: number };
  let dprList = $state<DprList | null>(null);
  let dprError = $state('');
  let dprBusy = $state('');
  let dprAttachOpen = $state(false);
  let dprTab = $state<'tournament' | 'casual'>('tournament');
  let dprCands = $state<DprCandidate[] | null>(null);
  let dprCandsLoading = $state(false);
  let dprLocal = $state<LocalReplayRow[] | null>(null);
  let dprMsg = $state('');
  let dprSeq = 0;
  async function dprFetch(path: string, init?: RequestInit): Promise<any | null> {
    let res: Response;
    try { res = await fetch(DPR_API + path, init); } catch { throw new Error('連線失敗，請稍後再試'); }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      if (res.status >= 500) throw new Error('伺服器暫時無法連線，請稍後再試');
      // ⭐複審 P2-2：動作（POST）拿到非 JSON 的回應（nginx／Cloudflare 的錯誤頁、express 預設錯誤頁）一律當失敗，
      //   不可以讓呼叫端以為成功而顯示「已附加」。讀取（GET）維持回 null（舊伺服器沒有端點 ⇒ 這一區不顯示）。
      if ((init?.method || 'GET').toUpperCase() === 'POST') throw new Error(res.status === 413 ? '復盤檔太大' : '操作失敗（HTTP ' + res.status + '），請稍後再試');
      return null;
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || ('HTTP ' + res.status));
    return data;
  }
  function dprReset() {
    dprSeq++;
    dprList = null; dprError = ''; dprBusy = ''; dprAttachOpen = false; dprTab = 'tournament';
    dprCands = null; dprCandsLoading = false; dprLocal = null; dprMsg = '';
  }
  async function fetchReplays(postId: string) {
    const seq = ++dprSeq;
    try {
      const r = await dprFetch('?postId=' + encodeURIComponent(postId), { headers: await authHeaders() });
      if (seq !== dprSeq || openPost?.id !== postId) return;   // ⭐審查 P2-3：換篇後晚到的回應（含別篇動作完成後的重抓）一律作廢
      dprList = r ? parseDprList(r) : null; dprError = '';
    } catch (e: any) {
      if (seq !== dprSeq || openPost?.id !== postId) return;
      dprError = String(e?.message ?? e);
    }
  }
  /** 動作（附加／上傳／移除）完成時，玩家還停在同一篇嗎？換篇了就什麼都不寫（審查 P2-3） */
  const dprSamePost = (postId: string) => openPost?.id === postId;
  async function dprOpenAttach() {
    if (!openPost) return;
    dprAttachOpen = !dprAttachOpen; dprMsg = '';
    if (dprAttachOpen) await dprLoadTab(dprTab);
  }
  async function dprLoadTab(t: 'tournament' | 'casual') {
    dprTab = t; dprMsg = '';
    const post = openPost; if (!post) return;
    const seq = dprSeq;
    if (t === 'tournament') {
      dprCandsLoading = true;
      try {
        const r = await dprFetch('/candidates?postId=' + encodeURIComponent(post.id), { headers: await authHeaders() });
        if (seq !== dprSeq || !dprSamePost(post.id)) return;
        dprCands = r ? parseDprCandidates(r) ?? [] : [];
      } catch (e: any) { if (seq === dprSeq) { dprCands = []; dprMsg = String(e?.message ?? e); } }
      finally { if (seq === dprSeq) dprCandsLoading = false; }
    } else {
      try {
        const RS = await import('$lib/game/replay-store');
        const rows = await RS.listReplays(firebaseUser?.uid ?? '');
        if (seq !== dprSeq) return;
        dprLocal = rows as LocalReplayRow[];
      } catch { if (seq === dprSeq) dprLocal = []; }
    }
  }
  async function dprAttachTournament(matchId: string) {
    const post = openPost; if (!post || dprBusy) return;
    dprBusy = 'attach'; dprMsg = '';
    try {
      await dprFetch('/tournament', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ postId: post.id, matchId }) });
      void fetchList(true);   // 附加／移除後安靜更新列表計數，不收起明細。
      if (!dprSamePost(post.id)) return;
      dprMsg = '✅ 已附加';
      await fetchReplays(post.id); if (dprSamePost(post.id)) await dprLoadTab('tournament');
    } catch (e: any) { if (dprSamePost(post.id)) dprMsg = String(e?.message ?? e); } finally { if (dprSamePost(post.id)) dprBusy = ''; }
  }
  async function dprUpload(bytes: Uint8Array) {
    const post = openPost; if (!post || dprBusy) return;
    dprBusy = 'attach'; dprMsg = '';
    try {
      await dprFetch('/upload?postId=' + encodeURIComponent(post.id), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', ...(await authHeaders()) }, body: bytes as BodyInit });
      void fetchList(true);   // 附加／移除後安靜更新列表計數，不收起明細。
      if (!dprSamePost(post.id)) return;
      dprMsg = '✅ 已附加（對手的名字已改成「對手」）';
      await fetchReplays(post.id);
    } catch (e: any) { if (dprSamePost(post.id)) dprMsg = String(e?.message ?? e); } finally { if (dprSamePost(post.id)) dprBusy = ''; }
  }
  async function dprAttachLocal(id: string) {
    try {
      const RS = await import('$lib/game/replay-store');
      const owner = firebaseUser?.uid;
      if (!owner) return;
      const data = await RS.loadReplay(id, owner);
      if (owner !== firebaseUser?.uid) return;
      if (!data) { dprMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }
      const bytes = await RS.gzipText(JSON.stringify(data));
      if (owner === firebaseUser?.uid) await dprUpload(bytes);
    } catch (e: any) { dprMsg = String(e?.message ?? e); }
  }
  async function dprAttachFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0]; input.value = '';
    if (!f) return;
    if (f.size > 512 * 1024) { dprMsg = '復盤檔太大'; return; }
    await dprUpload(new Uint8Array(await f.arrayBuffer()));
  }
  async function dprRemove(id: string) {
    const post = openPost; if (!post || dprBusy) return;
    if (!(await uiConfirm('確定要移除這份對戰紀錄嗎？移除後其他玩家就看不到了。', { okText: '刪除', danger: true }))) return;
    if (dprBusy || openPost !== post) return;   // ⭐v6.717 視窗開著時換了牌組或已在處理 ⇒ 不送
    dprBusy = id; dprMsg = '';
    try {
      await dprFetch('/remove', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify({ id }) });
      void fetchList(true);   // 附加／移除後安靜更新列表計數，不收起明細。
      if (!dprSamePost(post.id)) return;
      await fetchReplays(post.id);
      if (dprSamePost(post.id) && dprAttachOpen && dprTab === 'tournament') await dprLoadTab('tournament');
    } catch (e: any) { if (dprSamePost(post.id)) dprMsg = String(e?.message ?? e); } finally { if (dprSamePost(post.id)) dprBusy = ''; }
  }
  function dprWhen(at: number): string {
    if (!at) return '';
    const d = new Date(at);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  // <<< v6583-deck-post-replays
  async function copyShareLink() {
    if (!openPost) return;
    try {
      await navigator.clipboard.writeText(postShareUrl(location.origin + base, openPost.id));
      shareCopied = true; setTimeout(() => { shareCopied = false; }, 1500);
    } catch { shareCopied = false; }
  }

  const canPost = $derived(!!firebaseUser && !firebaseUser.isAnonymous);

  /** 帶 Firebase ID token（拿不到就不帶 —— 未登入者仍可瀏覽與匯入，只是不計數）。 */
  async function authHeaders(): Promise<Record<string, string>> {
    const h: Record<string, string> = {};
    try {
      const u = auth.currentUser;
      if (u && !u.isAnonymous) h['Authorization'] = 'Bearer ' + (await u.getIdToken());
    } catch { /* 取 token 失敗 → 當未登入處理 */ }
    return h;
  }

  /**
   * 呼叫公布欄 API。
   * ⚠ beta 測試站（github.io）沒有 Oracle 端點，請求會被靜態站的 404 頁接走 →
   *   回應不是 JSON。要把這種情況跟「真的出錯」分開，否則玩家看到的是莫名其妙的解析錯誤。
   */
  async function api(path: string, init?: RequestInit): Promise<any> {
    let res: Response;
    try {
      res = await fetch(API + path, init);
    } catch (e: any) {
      throw new Error('連線失敗：' + String(e?.message ?? e));
    }
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      // ⚠ 「回應不是 JSON」有兩種完全不同的原因，不能混為一談（Fable 5 review 指出）：
      //   ・測試站根本沒有這個 API（靜態站的 404 頁）→ 告訴玩家哪裡才有
      //   ・正式站的 tunnel 掛了（502/530 的 HTML 錯誤頁）→ 這是暫時性故障
      //   舊寫法一律當前者 ⇒ 正式站玩家會看到一段斷言他在測試站的公告，而且永久隱藏整個 UI。
      if (res.status >= 500) throw new Error('伺服器暫時無法連線，請稍後再試');
      apiUnavailable = true;
      throw new Error('unavailable');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error || ('HTTP ' + res.status));
    return data;
  }

  async function fetchList(quiet = false) {
    const seq = ++listSeq;
    if (!quiet) loading = true; loadError = '';
    try {
      const q = new URLSearchParams({ sort, page: String(page), pageSize: String(pageSize) });
      if (tournamentOnly) q.set('tournamentOnly', '1');
      if (officialOnly) q.set('official', '1');
      // v6.218：空白輸入＝不篩選（不送 q 參數，回到原本列表）。
      const qs = searchQ.trim();
      if (qs) q.set('q', qs);
      const r = await api('?' + q.toString());
      if (seq !== listSeq) return;              // 已經有更新的一發，這份結果作廢
      const lastPage = Math.max(1, Math.ceil((r.total || 0) / pageSize));
      if (page > lastPage) { page = lastPage; await fetchList(quiet); return; }
      replayStatsSupported = r.replayStats === 1;
      officialSupported = r.officialFilter === 1;
      coverSelectionSupported = r.coverSelection === 1;
      posts = r.posts || [];
      total = r.total || 0;
      searchUnsupported = !!qs && typeof r.q === 'undefined';
    } catch (e: any) {
      if (seq !== listSeq) return;
      if (String(e?.message) !== 'unavailable') loadError = String(e?.message ?? e);
    } finally {
      if (seq === listSeq) loading = false;
    }
  }

  function changeSort(s: 'new' | 'likes' | 'downloads' | 'comments' | 'replays') {
    if (sort === s) return;
    sort = s; page = 1; void fetchList();
  }
  function toggleTournamentOnly() {
    tournamentOnly = !tournamentOnly; page = 1; void fetchList();
  }
  function toggleOfficialOnly() {
    officialOnly = !officialOnly; page = 1; void fetchList();
  }
  function goPage(p: number) {
    const np = Math.max(1, Math.min(totalPages, p));
    if (np === page) return;
    page = np; void fetchList();
  }
  /** v6.218 搜尋輸入 debounce ~300ms：等玩家停手才發請求，不是每按一個鍵就打一發。 */
  function onSearchInput() {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { searchTimer = null; page = 1; void fetchList(); }, 300);
  }
  function clearSearch() {
    if (searchTimer) { clearTimeout(searchTimer); searchTimer = null; }
    if (!searchQ) return;
    searchQ = ''; searchUnsupported = false; page = 1; void fetchList();
  }

  async function openDetail(id: string) {
    cancelPostImage();
    const seq = ++detailSeq;
    urlPostId = id;   // ⭐v6.484
    detailLoading = true; detailError = ''; importMsg = ''; importWarn = ''; detailImageError = '';
    openPost = null; detailCards = new Map(); detailMissing = []; zoomKey = null;   // ⭐v6.594 上一篇的大圖不可以留在這一篇
    // 留言區重置：⚠ 用 commentSeq 讓上一篇還在飛的留言回應作廢，否則會把 A 篇的留言畫在 B 篇上。
    commentSeq++;
    comments = []; commentsHasMore = false; commentStale = false;
    commentError = ''; commentText = ''; commentIsAdmin = false;
    commentsLoading = false; commentsOlderBusy = false;
    dprReset();   // ⭐v6.583 上一篇的對戰紀錄不可以畫在這一篇
    try {
      const r = await api('/' + encodeURIComponent(id), { headers: await authHeaders() });
      if (seq !== detailSeq) return;           // 玩家已關閉或改點別篇 ⇒ 不得把 modal 彈回來
      const stored: PostDetail = r.post;
      // 一般投稿採建檔時間；賽事牌表採伺服器歸檔時間，可能多年後才投稿。
      const sourceAt = stored.tournament ? stored.tournament.finishedAt : stored.createdAt;
      const entries = repairHistoricPostEntries(stored.entries, sourceAt);
      const post = entries === stored.entries ? stored : { ...stored, entries };
      const { cards, missingIds, failedSets } = await loadDeckSets(post.entries.map((e) => e.cardId));
      if (seq !== detailSeq) return;
      // ⭐v6.677 loadDeckSets 改成個別卡包失敗不丟錯 ⇒ 這裡要自己當成錯誤（不可以無聲缺卡）
      if (failedSets.length > 0) throw new Error('卡片資料載入失敗，請稍後再試');
      openPost = post;
      detailCards = buildCardIndex(cards);
      detailMissing = missingIds;
      // ⚠ 不 await：留言慢或掛掉都不該拖住牌表的呈現，錯誤也只會落在留言區。
      void fetchComments(post.id);
      void fetchReplays(post.id);   // ⭐v6.583 對戰紀錄（同樣不拖住牌表）
    } catch (e: any) {
      if (seq !== detailSeq) return;
      if (String(e?.message) !== 'unavailable') detailError = String(e?.message ?? e);
    } finally {
      if (seq === detailSeq) detailLoading = false;
    }
  }
  /** ⚠ 一定要遞增 detailSeq 並清掉 detailLoading，否則載入中的 modal 關不掉。 */
  function closeDetail() {
    cancelPostImage();
    detailSeq++;
    urlPostId = null;   // ⭐v6.484
    commentSeq++;                       // 還在飛的留言回應作廢（不然關掉後才到的會寫進下一篇）
    openPost = null; detailLoading = false; detailError = ''; importMsg = ''; importWarn = ''; likeError = ''; zoomKey = null;   // ⭐v6.594
    comments = []; commentsLoading = false; commentError = ''; commentText = '';
    commentsHasMore = false; commentStale = false; commentIsAdmin = false; commentsOlderBusy = false;
    dprReset();   // ⭐v6.583
  }

  /** ⭐v6.594 依類型分組的牌表（縮圖與文字模式共用同一份；分組／順序判準在 $lib/deck-posts/detail-view.ts）。
   *  順序：寶可夢 → 物品 → 寶可夢道具 → 支援者 → 競技場 → 能量，同類依卡名（與牌組編輯器共用 $lib/decks/deck-order.ts；站長 2026-10-23，寶可夢道具 2026-10-24 分出來）。
   *  ⭐v6.597 訓練家底下另有小類別（g.subs）。 */
  const detailRows = $derived.by(() => {
    const p = openPost;
    if (!p) return [];
    // v6.193：舊投稿可能引用已下架的重複卡 id（港版）⇒ 退而查對照後的保留版，
    //   查得到就照常顯示卡名（查不到才顯示「本站沒有這張卡」，維持既有降級）。
    return buildDetailGroups(p.entries, (id) => detailCards.get(id) ?? detailCards.get(migrateCardId(id)));
  });
  const detailImageCards = $derived(detailRows.flatMap(group => group.items));
  function cancelPostImage() {
    imageJob?.abort();
    imageJob = null;
  }
  async function exportPostImage() {
    if (!openPost || detailImageCards.length === 0 || imageJob) return;
    const job = new AbortController();
    const name = openPost.deckName;
    imageJob = job;
    detailImageError = '';
    try {
      const blob = await renderDeckImage(detailImageCards, job.signal);
      if (imageJob === job) downloadDeckImage(blob, name);
    } catch (e) {
      if (imageJob === job) detailImageError = e instanceof Error ? e.message : '下載牌組圖片失敗。';
    } finally {
      if (imageJob === job) cancelPostImage();
    }
  }

  // >>> v6594-deck-post-zoom
  /** 可以開大圖的卡（依畫面順序）與目前開著的那一張；換篇或關明細時 key 對不上 ⇒ 自動是 null（遲到的回應不會讓舊卡復活） */
  const zoomList = $derived(zoomableItems(detailRows));
  const zoomItem = $derived(zoomKey ? zoomList.find((x) => x.key === zoomKey) ?? null : null);
  const zoomPos = $derived(zoomItem ? zoomList.indexOf(zoomItem) : -1);
  const zoomPrev = $derived(stepZoomKey(zoomList, zoomKey, -1));
  const zoomNext = $derived(stepZoomKey(zoomList, zoomKey, 1));
  function openZoom(key: string) { if (zoomList.some((x) => x.key === key)) zoomKey = key; }
  function closeZoom() { zoomKey = null; }
  let zoomPrevBtn = $state<HTMLButtonElement | null>(null);
  let zoomNextBtn = $state<HTMLButtonElement | null>(null);
  /** 上一張／下一張（按鈕與 ← → 共用）。⚠ 換完之後那顆按鈕若變成 disabled（到頭／到尾），焦點會掉到 body（審查 P3-5）
   *  ⇒ 焦點移到反方向那顆（複審 P3：放到「關閉」的話，鍵盤連按 Enter 多按一下就把大圖關掉）；只有一張卡時才放「關閉」。 */
  function zoomStep(dir: -1 | 1) {
    const k = dir < 0 ? zoomPrev : zoomNext;
    if (!k) return;
    const hadFocus = typeof document !== 'undefined' && !!document.activeElement && !!(zoomPrevBtn?.contains(document.activeElement) || zoomNextBtn?.contains(document.activeElement));
    zoomKey = k;
    if (hadFocus && !stepZoomKey(zoomList, k, dir)) {
      const other = dir < 0 ? zoomNextBtn : zoomPrevBtn;
      (stepZoomKey(zoomList, k, (dir < 0 ? 1 : -1) as -1 | 1) && other ? other : zoomCloseBtn)?.focus({ preventScroll: true });
    }
  }
  /** 大圖開著時：Esc 只關大圖（明細留著）、← → 換上一張／下一張 */
  function onZoomKey(e: KeyboardEvent) {
    if (!zoomItem) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeZoom(); }
    else if (e.key === 'ArrowLeft' && zoomPrev) { e.preventDefault(); zoomStep(-1); }   // 複審 P3：方向鍵也走 zoomStep（到底時焦點不掉到 body）
    else if (e.key === 'ArrowRight' && zoomNext) { e.preventDefault(); zoomStep(1); }
  }
  let zoomCloseBtn = $state<HTMLButtonElement | null>(null);
  // 打開大圖時把焦點放到「關閉」（鍵盤使用者）；關掉後由 pageScrollLock 把焦點還給剛按的那張縮圖
  //   ⚠ 只在「剛打開」那一下移焦點：按上一張／下一張時焦點要留在那顆按鈕上（可以連按）
  let zoomWasOpen = false;
  $effect(() => {
    const open = !!zoomItem && !!zoomCloseBtn;
    if (open && !zoomWasOpen) zoomCloseBtn!.focus({ preventScroll: true });
    zoomWasOpen = open;
  });
  // <<< v6594-deck-post-zoom

  const detailCounts = $derived.by(() => {
    const p = openPost;
    if (!p) return { total: 0 };
    return { total: p.entries.reduce((n, e) => n + e.count, 0) };
  });

  /** 匯入到自己的牌組（本機儲存；雲端同步沿用牌組編輯器既有流程，這裡不重複實作）。 */
  function doImport() {
    const p = openPost;
    if (!p) return;
    importMsg = ''; importWarn = '';
    try {
      // 置頂：sortDecks 把沒有 order 的排在所有已設 order 的**後面**，
      //   不給 order 的話匯入的牌組會沉到最底（設計定案 §6 寫的是置頂）。
      const minOrder = loadDecks().reduce((m, x) => Math.min(m, x.order ?? 0), 0);
      const d: Deck = migrateDeck({
        ...newDeck(p.deckName + '（公布欄）'),
        entries: p.entries.map((e) => ({ cardId: e.cardId, count: e.count })),
        order: minOrder - 1,
      });
      const u = auth.currentUser;
      const memberUid = u && !u.isAnonymous ? u.uid : null;
      if (memberUid) {
        const isolated = isolateCrossAccountLocalStorage(memberUid, readLocalDecksRevUid());
        if (!isolated.save.ok) throw new Error(isolated.save.error);
      }
      upsertDeck(d);
      if (typeof localStorage !== 'undefined' && !loadDecks().some((x) => x.id === d.id)) {
        throw new Error('瀏覽器本機儲存失敗，無法保存匯入牌組');
      }
      const ownRes = memberUid ? markMemberLocalEdit(memberUid, [d.id]) : markAnonLocalEdit([d.id]);
      if (!ownRes.ok) {
        throw new Error('本機歸屬紀錄寫入失敗：' + ownRes.error);
      }
      // ⚠ 雲端同步不能等玩家去編輯才做：牌組編輯器只在「儲存」時 syncDeckToCloud，
      //   而它的「從雲端載入」是整包覆蓋 ⇒ 匯入後沒編輯過的牌組會被無聲洗掉。
      if (u && !u.isAnonymous) {
        void syncDeckToCloud(u.uid, d)
          .then(() => {
            markMemberCloudPushSucceeded(u.uid, [d.id], [d]);
            // ⭐v6.711（審查 P2-1）：寫了雲端牌組就要更新 rev，否則其他裝置比對 rev 相同、看不到這副匯入的牌
            //   匯入途中換了帳號／登出 ⇒ 不在這裡替舊帳號 bump（會清掉新帳號的本機 rev），改記「舊帳號欠一次」，它下次同步前補
            if (auth.currentUser?.uid !== u.uid) { markDecksRevBumpPending(u.uid); return; }
            return bumpCloudDecksRev(u.uid);
          })
          .catch(() => { /* 離線時靜默，已記於 pendingUpsertIds 待同步 */ });
      }
      // 合法性只是提示，不擋匯入 —— 標準輪替後舊投稿仍有保存與參考價值。
      const v = validateDeck(d, detailCards);
      if (!v.legal && v.issues.length) importWarn = v.issues[0];
      importMsg = '已加入你的牌組列表：' + d.name;
      void countDownload(p.id);
    } catch (e: any) {
      importWarn = '匯入失敗：' + String(e?.message ?? e);
    }
  }

  /** 下載計數。未登入時伺服器回 204 不計數 —— 這裡不需要區別，失敗也不影響匯入。 */
  async function countDownload(id: string) {
    try {
      await fetch(API + '/' + encodeURIComponent(id) + '/download', { method: 'POST', headers: await authHeaders() });
    } catch { /* 計數失敗不影響玩家，靜默 */ }
  }

  // ── 按讚 ──────────────────────────────────────────────────────────
  async function toggleLike() {
    const p = openPost;
    if (!p || likeBusy || !canPost) return;
    likeBusy = true; likeError = '';
    const on = !p.likedByMe;
    try {
      const r = await api('/' + encodeURIComponent(p.id) + '/like', {
        method: on ? 'POST' : 'DELETE',
        headers: await authHeaders(),
      });
      // 伺服器是唯一權威：它回什麼就顯示什麼（唯一鍵擋重放，重複按不會加倍）
      if (openPost && openPost.id === p.id) {
        openPost = { ...openPost, likedByMe: on, likeCount: r.likeCount ?? openPost.likeCount };
      }
      const i = posts.findIndex((x) => x.id === p.id);
      if (i >= 0) { const c = [...posts]; c[i] = { ...c[i], likeCount: r.likeCount ?? c[i].likeCount }; posts = c; }
    } catch (e: any) {
      if (String(e?.message) !== 'unavailable') likeError = String(e?.message ?? e);
    } finally {
      likeBusy = false;
    }
  }

  // ── 我的投稿 ──────────────────────────────────────────────────────
  async function fetchMine(append = false) {
    if (!canPost) { myPosts = []; myNextCursor = null; return; }
    const cursor = append ? myNextCursor : null;
    if (append && (!cursor || myLoading || deleteBusy || editBusy)) return;
    const query = cursor ? '?paged=1&before=' + encodeURIComponent(cursor) : '?paged=1';
    // 代次：auth callback 與切分頁可能同時在飛兩發，而 deleteMine 只改本地狀態 ——
    //   一發遲到的舊回應會把「已刪除」蓋回「published」，刪除鈕重新出現，再點就是假 404。
    const seq = ++mineSeq;
    myLoading = true; myError = '';
    try {
      const headers = await authHeaders();
      if (seq !== mineSeq) return;
      const r = await api('-mine' + query, { headers });
      if (seq !== mineSeq) return;
      const rows: MyPost[] = r.posts || [];
      if (append) {
        const seen = new Set(myPosts.map((post) => post.id));
        myPosts = [...myPosts, ...rows.filter((post) => !seen.has(post.id))];
      } else {
        myPosts = rows;
      }
      myNextCursor = typeof r.nextCursor === 'string' ? r.nextCursor : null;
    } catch (e: any) {
      if (seq !== mineSeq) return;
      if (String(e?.message) !== 'unavailable') myError = String(e?.message ?? e);
    } finally {
      if (seq === mineSeq) myLoading = false;
    }
  }
  function switchTab(t: 'all' | 'mine') {
    if (tab === t) return;
    tab = t;
    if (t === 'mine' && canPost) void fetchMine();
  }
  async function deleteMine(id: string) {
    if (!canPost || deleteBusy) return;
    const accountSeq = mineAccountSeq;
    const target = myPosts.find((x) => x.id === id);
    if (!(await uiConfirm('確定要刪除「' + (target ? target.deckName : '這篇投稿') + '」嗎？\n\n'
      + '刪除後其他玩家就看不到了，讚數與收藏數也會歸零。重新投稿會從零開始計算，無法復原。', { okText: '刪除投稿', danger: true }))) return;
    if (!canPost || deleteBusy || accountSeq !== mineAccountSeq) return;
    deleteBusy = id;
    mineSeq++;   // 讓還在飛的 fetchMine 回應作廢，否則會把「已刪除」蓋回去
    myLoading = false;
    myError = '';
    try {
      const headers = await authHeaders();
      if (accountSeq !== mineAccountSeq) return;
      await api('/' + encodeURIComponent(id), { method: 'DELETE', headers });
      if (accountSeq !== mineAccountSeq) return;
      mineSeq++;
      myLoading = false;
      myPosts = myPosts.map((x) => (x.id === id ? { ...x, status: 'deleted' as const } : x));
      void fetchList();
    } catch (e: any) {
      if (accountSeq === mineAccountSeq && String(e?.message) !== 'unavailable') myError = String(e?.message ?? e);
    } finally {
      if (accountSeq === mineAccountSeq) deleteBusy = '';
    }
  }

  // ── 編輯顯示名稱與說明 ───────────────────────────────────────────
  function startEdit(p: MyPost) { editId = p.id; editNotes = p.notes || ''; }
  function cancelEdit() { editId = ''; editNotes = ''; }
  async function saveEdit() {
    if (!editId || editBusy) return;
    editBusy = true; myError = '';
    mineSeq++;
    myLoading = false;
    const id = editId;
    const notes = editNotes;
    const accountSeq = mineAccountSeq;
    try {
      const headers = await authHeaders();
      if (accountSeq !== mineAccountSeq) return;
      const r = await api('/' + encodeURIComponent(id) + '/rename', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        // ⚠ 只送說明。牌組內容不在可編輯範圍內；⭐v6.778 名稱一律用玩家檔案的，投稿後不能另外改。
        body: JSON.stringify({ notes }),
      });
      if (accountSeq !== mineAccountSeq) return;
      mineSeq++;
      myLoading = false;
      myPosts = myPosts.map((x) => (x.id === id
        ? { ...x, notes: r.notes ?? notes }
        : x));
      cancelEdit();
      void fetchList();   // 公開列表上的說明也要跟著換
    } catch (e: any) {
      if (accountSeq === mineAccountSeq && String(e?.message) !== 'unavailable') myError = String(e?.message ?? e);
    } finally {
      if (accountSeq === mineAccountSeq) editBusy = false;
    }
  }

  // ── 投稿 ──────────────────────────────────────────────────────────
  /** ⭐v6.778 名稱一律用玩家檔案的：這台瀏覽器還沒讀過名片 ⇒ 讀一次（伺服器會替沒設過名稱的人補上），之後不再讀。 */
  async function readMyName() {
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return;
    try { const m = await import('$lib/profile/my-profile-cache'); await Promise.race([m.ensureMyProfileCached(u.uid), new Promise((ok) => setTimeout(ok, 2000))]); } catch { /* 讀不到不影響投稿 */ }
  }
  function openPostModal() {
    void readMyName();
    if (postBusy) return;
    postOpen = true; postError = ''; postOk = ''; postNotes = ''; postNotesTouched = false; postCoverId = '';
    myDecks = loadDecks();
    pickDeckId = myDecks.length ? myDecks[0].id : '';
  }
  function closePostModal() { postOpen = false; }

  const pickedDeck = $derived(myDecks.find((d) => d.id === pickDeckId) ?? null);
  // ⭐v6.486 投稿說明預填牌組的「備註」（牌組編輯器 v6.486 新增的欄位）；玩家自己改過就不再覆蓋。說明欄上限 200 字。
  let postNotesTouched = $state(false);
  $effect(() => {
    const d = pickedDeck;
    if (!postOpen || postNotesTouched) return;
    postNotes = String(d?.notes ?? '').slice(0, 200);
  });
  const pickedIssue = $derived.by(() => {
    const d = pickedDeck;
    if (!d) return '';
    const n = d.entries.reduce((a, e) => a + e.count, 0);
    // 只擋「一定會被伺服器退回」的結構問題；完整合法性由伺服器用同一份 validateDeck 判。
    if (n !== 60) return '這副牌是 ' + n + ' 張，投稿需要剛好 60 張';
    return '';
  });

  async function doPost() {
    const d = pickedDeck;
    if (!d || postBusy || pickedIssue) return;
    const accountSeq = mineAccountSeq;
    const coverCardId = coverSelectionSupported && d.entries.some(e => String(e.cardId) === postCoverId) ? postCoverId : '';
    postBusy = true; postError = ''; postOk = '';
    try {
      await withPostDeadline(async (signal) => {
        const headers = await authHeaders();
        if (signal.aborted || accountSeq !== mineAccountSeq) return;
        return api('', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            deckName: d.name,
            ...(coverCardId ? { coverCardId } : {}),
            notes: postNotes,
            entries: d.entries.map((e) => ({ cardId: e.cardId, count: e.count })),
          }),
        });
      }, 20_000);
      if (accountSeq !== mineAccountSeq) return;
      postOk = '投稿完成，其他玩家已經可以看到了。';
      postOpen = false;                      // 關掉 modal，避免玩家對著成功訊息再按一次吃 409
      page = 1; sort = 'new';
      void fetchList();
      if (tab === 'mine') void fetchMine();
    } catch (e: any) {
      if (accountSeq !== mineAccountSeq) return;
      postError = String(e?.message) === 'unavailable' ? '這個功能只在正式站提供' : String(e?.message ?? e);
    } finally {
      if (accountSeq === mineAccountSeq) postBusy = false;
    }
  }

  // ── 賽事名次一鍵投稿 ─────────────────────────────────────────────
  async function fetchEligibility() {
    const accountSeq = mineAccountSeq;
    try {
      const headers = await authHeaders();
      if (accountSeq !== mineAccountSeq) return;
      const r = await api('-tournament/eligibility', { headers });
      if (accountSeq === mineAccountSeq) eligible = r.events || [];
    } catch {
      if (accountSeq === mineAccountSeq) eligible = [];
    }
  }
  function openTournamentPost(ev: Eligible) {
    if (tSubmitBusy) return;
    tournamentCoverId = ''; tSubmitError = ''; tSubmitMsg = '';
    tournamentPost = ev;
  }
  function closeTournamentPost() { tournamentPost = null; }
  async function submitTournament() {
    const ev = tournamentPost;
    if (!ev || tSubmitBusy) return;
    const accountSeq = mineAccountSeq;
    const coverCardId = ev.coverCardIds?.includes(tournamentCoverId) ? tournamentCoverId : '';
    tSubmitBusy = ev.eventId; tSubmitMsg = ''; tSubmitError = '';
    try {
      const r = await withPostDeadline(async (signal) => {
        const headers = await authHeaders();
        if (signal.aborted || accountSeq !== mineAccountSeq) return;
        return api('-tournament/submit', {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({ eventId: ev.eventId, ...(coverCardId ? { coverCardId } : {}) }),
        });
      }, 20_000);
      if (accountSeq !== mineAccountSeq) return;
      tSubmitMsg = '已分享「' + ev.eventName + '」的' + (r.placementLabel || ev.placementLabel) + '牌組。';
      tournamentPost = null;
      eligible = eligible.map((x) => (x.eventId === ev.eventId ? { ...x, alreadyPosted: true } : x));
      page = 1; sort = 'new';
      void fetchList();
      if (tab === 'mine') void fetchMine();
    } catch (e: any) {
      if (accountSeq !== mineAccountSeq) return;
      tSubmitError = String(e?.message) === 'unavailable' ? '這個功能只在正式站提供' : String(e?.message ?? e);
    } finally {
      if (accountSeq === mineAccountSeq) tSubmitBusy = '';
    }
  }

  // ── 留言板 ────────────────────────────────────────────────────────
  //   路徑是 /api/deck-posts-comments（**連字號前綴**）。寫成 /api/deck-posts/comments
  //   會被伺服器的 `/api/deck-posts/:id` 單段 pattern 整個吃掉、永遠回 404（v6.138 教訓）。

  /** 載入第一頁（最新 50 則）。⚠ 失敗時走 adoptOrKeep 保留畫面上那份，不清空。 */
  async function fetchComments(postId: string) {
    const seq = ++commentSeq;
    commentsLoading = true; commentError = '';
    let next: PostComment[] | null = null;       // ⚠ null = 這一發不可信（stale-keep 的約定）
    try {
      const r = await api('-comments?' + new URLSearchParams({ postId }).toString(), { headers: await authHeaders() });
      if (seq !== commentSeq) return;
      next = (r.comments || []) as PostComment[];
      commentsHasMore = !!r.hasMore;
      commentIsAdmin = !!r.isAdmin;
      // 明細標題的數字與這一份列表對齊：開啟明細與抓留言是兩發請求，中間別人留言了
      //   就會出現「畫了 5 則、標題寫 3」。伺服器回的 total 是同一次讀出來的權威值。
      if (openPost && openPost.id === postId && typeof r.total === 'number') {
        openPost = { ...openPost, commentCount: Math.max(0, r.total) };
      }
    } catch (e: any) {
      if (seq !== commentSeq) return;
      if (String(e?.message) !== 'unavailable') commentError = String(e?.message ?? e);
      next = null;
    } finally {
      if (seq === commentSeq) commentsLoading = false;
    }
    if (seq !== commentSeq) return;
    const kept = adoptOrKeep(comments, next);
    comments = kept.data;
    commentStale = kept.stale;
  }

  /** 往上載入更早的留言（游標＝目前最舊那則的時間）。失敗只顯示訊息，已載入的不動。 */
  async function loadOlderComments() {
    const p = openPost;
    if (!p || commentsOlderBusy || comments.length === 0) return;
    const seq = commentSeq;
    commentsOlderBusy = true; commentError = '';
    try {
      const q = new URLSearchParams({ postId: p.id, before: String(comments[0].createdAt) });
      const r = await api('-comments?' + q.toString(), { headers: await authHeaders() });
      if (seq !== commentSeq) return;
      const older = (r.comments || []) as PostComment[];
      const seen = new Set(comments.map((c) => c.id));
      comments = [...older.filter((c) => !seen.has(c.id)), ...comments];
      commentsHasMore = !!r.hasMore;
    } catch (e: any) {
      if (seq !== commentSeq) return;
      if (String(e?.message) !== 'unavailable') commentError = String(e?.message ?? e);
    } finally {
      commentsOlderBusy = false;
    }
  }

  /** 留言數是三個地方顯示的同一個值（明細／全部投稿列表／我的投稿）⇒ 一起改。 */
  function bumpCommentCount(postId: string, delta: number) {
    const nxt = (n: number | undefined) => Math.max(0, (n ?? 0) + delta);
    if (openPost && openPost.id === postId) openPost = { ...openPost, commentCount: nxt(openPost.commentCount) };
    const i = posts.findIndex((x) => x.id === postId);
    if (i >= 0) { const c = [...posts]; c[i] = { ...c[i], commentCount: nxt(c[i].commentCount) }; posts = c; }
    const j = myPosts.findIndex((x) => x.id === postId);
    if (j >= 0) { const c = [...myPosts]; c[j] = { ...c[j], commentCount: nxt(c[j].commentCount) }; myPosts = c; }
  }

  async function submitComment() {
    const p = openPost;
    const t = commentText.trim();
    if (!p || commentBusy || !canPost || !t) return;
    // ⚠ 代次要在**寫入路徑**也擋一次。fetchComments/openDetail/closeDetail 都有，
    //   唯獨這裡漏了：送出中玩家關掉 modal 再開另一篇，遲到的成功回應照樣
    //   `comments = [...comments, r.comment]` ⇒ A 篇的留言被畫進 B 篇
    //   （Fable 5 review 指出，我查證屬實）。
    const seq = commentSeq;
    commentBusy = true; commentError = '';
    try {
      if (typeof readMyName === 'function') await readMyName();
      const r = await api('-comments', {
        method: 'POST',
        headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: p.id, text: t }),
      });
      // ⚠ 留言數用捕獲的 p.id 記帳（那一篇的計數確實 +1 了，就算玩家已經切走也要對）。
      bumpCommentCount(p.id, 1);
      if (seq !== commentSeq) return;          // 已經切到別篇 ⇒ 不得把這則接到別人的列表上
      if (r && r.comment) comments = [...comments, r.comment as PostComment];
      // ⚠ 只有**送出成功**才清空輸入框。失敗時玩家打的字必須留著 ——
      //   「使用者輸入被丟棄」是本站反覆踩過的回報來源（v6.175）。
      commentText = '';
      commentStale = false;
    } catch (e: any) {
      if (seq !== commentSeq) return;
      commentError = String(e?.message) === 'unavailable' ? '這個功能只在正式站提供' : String(e?.message ?? e);
    } finally {
      commentBusy = false;
    }
  }

  /**
   * 刪除一則留言（自己的；站長可刪任何一則）。
   * ⚠ 伺服器是冪等的：連點第二下回 `changed:false` 且 HTTP 200，不會噴「找不到」。
   *   這裡也只在 `changed` 為真時才把留言數 -1，否則連點兩下會少算一則（v6.140 教訓）。
   */
  async function deleteComment(cid: string) {
    if (!canPost || commentDeleteBusy) return;
    if (!(await uiConfirm('確定要刪除這則留言嗎？刪除後無法復原。', { okText: '刪除', danger: true }))) return;
    if (!canPost || commentDeleteBusy) return;   // ⭐v6.717 視窗開著時已登出或正在刪別則 ⇒ 不送
    const p = openPost;
    const seq = commentSeq;
    commentDeleteBusy = cid; commentError = '';
    try {
      const r = await api('-comments/' + encodeURIComponent(cid), { method: 'DELETE', headers: await authHeaders() });
      if (p && r && r.changed) bumpCommentCount(p.id, -1);
      if (seq !== commentSeq) return;
      comments = comments.filter((c) => c.id !== cid);
    } catch (e: any) {
      if (seq !== commentSeq) return;
      if (String(e?.message) !== 'unavailable') commentError = String(e?.message ?? e);
    } finally {
      commentDeleteBusy = '';
    }
  }

  function fmtDateTime(ts: number): string {
    if (!ts) return '';
    const d = new Date(ts);
    const q = (n: number) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + q(d.getMonth() + 1) + '-' + q(d.getDate()) + ' ' + q(d.getHours()) + ':' + q(d.getMinutes());
  }

  function fmtDate(ts: number): string {
    if (!ts) return '';
    const d = new Date(ts);
    const p = (n: number) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // ── SEO 動態標題與描述 ＋ 實戰環境熱門牌組統計（Meta 快照） ──
  type MetaArchetypeRow = { archetype: string; postCount: number; topCuts: number; games: number; wins: number; winRate: number | null };
  let metaRows = $state<MetaArchetypeRow[]>([]);
  onMount(() => {
    void (async () => {
      try {
        const r = await fetch('/api/meta-stats', { headers: { Accept: 'application/json' } });
        if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return;
        const j = await r.json();
        if (j && j.metaApi === 1 && Array.isArray(j.items)) metaRows = j.items;
      } catch { /* 舊伺服器或離線時靜默略過 */ }
    })();
  });
  function selectMetaArchetype(arch: string, fromSelect = false) {
    const next = fromSelect ? arch : (searchQ.trim() === arch ? '' : arch);
    searchQ = next;
    searchUnsupported = false;
    page = 1;
    void fetchList();
  }
  const seoTitle = $derived.by(() => {
    if (openPost) {
      const arch = openPost.archetype ? `（${openPost.archetype}）` : '';
      const trn = openPost.tournament ? ` · ${openPost.tournament.eventName}${openPost.tournament.placementLabel}` : '';
      return `${openPost.deckName}${arch}${trn} - ${openPost.authorName}｜PTCG 牌組公布欄 · ptcg-tw-sim`;
    }
    const q = searchQ.trim();
    if (q) return `「${q}」牌組配置與實戰復盤搜尋結果｜PTCG 牌組公布欄 · ptcg-tw-sim`;
    return '牌組公布欄 · ptcg-tw-sim';
  });
  const seoDescription = $derived.by(() => {
    if (openPost) {
      const cards = detailRows.flatMap((g) => g.items).slice(0, 8).map((i) => `${i.name}×${i.count}`).join('、');
      const notes = openPost.notes ? `｜${openPost.notes.slice(0, 80)}` : '';
      return `${openPost.authorName} 分享的 PTCG 牌組「${openPost.deckName}」${openPost.archetype ? '（' + openPost.archetype + '）' : ''}${notes}${cards ? '。核心卡片：' + cards : ''}。可直接匯入模擬器線上對戰與觀看實戰復盤。`;
    }
    const q = searchQ.trim();
    if (q) return `查看包含「${q}」的玩家分享寶可夢集換式卡牌（PTCG）實戰牌組配置、賽事名次牌組與對戰紀錄回放，可直接匯入牌組列表。`;
    return '玩家分享的寶可夢集換式卡牌牌組，可直接匯入到自己的牌組列表。';
  });
  const seoCanonical = $derived.by(() => {
    if (openPost) return `https://www.ptcg-tw-sim.com/api/deck-share/${encodeURIComponent(openPost.id)}`;   // ⭐v6.773 同一篇只認有完整內容的分享頁
    const q = searchQ.trim();
    if (q) return `https://www.ptcg-tw-sim.com/deck-posts?q=${encodeURIComponent(q)}`;
    return 'https://www.ptcg-tw-sim.com/deck-posts';
  });
</script>

<svelte:head>
  <title>{seoTitle}</title>
  <meta name="description" content={seoDescription} />
  <link rel="canonical" href={seoCanonical} />
  <meta property="og:title" content={seoTitle} />
  <meta property="og:description" content={seoDescription} />
</svelte:head>

<main>
  <!-- ⭐v6.507 全站頁首統一（PageHeader 共用元件） -->
  <PageHeader title="📋 牌組公布欄" sub="玩家分享的牌組，可直接匯入" cls="page-head">
    {#snippet actions()}<a href="{base}/decks" class="to-decks">🧩 我的牌組</a>{/snippet}
  </PageHeader>

  {#if apiUnavailable}
    <p class="notice">
      這個功能只在正式站 <a href="https://www.ptcg-tw-sim.com/deck-posts">www.ptcg-tw-sim.com</a> 提供。
      目前所在的測試站沒有公布欄的伺服器端。
    </p>
  {:else}
    {#if eligible.length > 0}
      <section class="tourn-banner">
        <h2>你在網站賽有名次，可以分享當時的牌組</h2>
        <p class="sub">分享的是報名時登記的那一副，系統會自動附上賽事名稱與名次。</p>
        <ul>
          {#each eligible as ev (ev.eventId)}
            <li>
              <span class="ev-name">{ev.eventName}</span>
              <span class="badge tourn">{ev.placementLabel}</span>
              {#if ev.alreadyPosted}
                <span class="done">已分享</span>
              {:else}
                <button class="primary small" disabled={!!tSubmitBusy} onclick={() => openTournamentPost(ev)}>
                  {tSubmitBusy === ev.eventId ? '分享中…' : '分享這副牌組'}
                </button>
              {/if}
            </li>
          {/each}
        </ul>
        {#if tSubmitMsg}<p class="ok">{tSubmitMsg}</p>{/if}
        {#if tSubmitError && !tournamentPost}<p class="error">{tSubmitError}</p>{/if}

      </section>
    {/if}

    <div class="tabs">
      <button class:active={tab === 'all'} onclick={() => switchTab('all')}>全部投稿</button>
      <button class:active={tab === 'mine'} onclick={() => switchTab('mine')}>我的投稿</button>
      <span class="spacer"></span>
      {#if canPost}
        <button class="primary small post-submit-cta" disabled={postBusy} onclick={openPostModal}>＋ 投稿牌組</button>
      {:else}
        <span class="hint">登入 email 帳號後就能投稿</span>
      {/if}
    </div>

    {#if tab === 'mine'}
      {#if !canPost}
        <p class="empty">請先登入 email 帳號。</p>
      {:else if myPosts.length === 0 && myLoading}
        <p class="empty">載入中…</p>
      {:else if myPosts.length === 0 && myError}
        <p class="error">{myError}</p>
      {:else if myPosts.length === 0}
        <p class="empty">你還沒有投稿過牌組。</p>
      {:else}
        <ul class="post-list">
          {#each myPosts as p (p.id)}
            <li>
              <div class="post-card mine-card">
                <div class="row1">
                  <span class="deck-name">{p.deckName}</span>
                  {#if p.tournament}
                    <span class="badge tourn">{p.tournament.eventName} ｜ {p.tournament.placementLabel}</span>
                  {/if}
                  {#if p.status === 'hidden'}
                    <span class="badge hidden-b">已被站長下架</span>
                  {:else if p.status === 'deleted'}
                    <span class="badge hidden-b">已刪除</span>
                  {/if}
                </div>
                <div class="row2">
                  {#if editId !== p.id}
                    <span class="author">{p.authorName}</span>
                    {#if p.status !== 'deleted'}
                      <button class="small" onclick={() => startEdit(p)} title="修改說明">編輯</button>
                    {/if}
                  {/if}
                  <span class="dot">·</span>
                  <span class="date">{fmtDate(p.createdAt)}</span>
                  <span class="spacer"></span>
                  <span class="stat">♥ {p.likeCount}</span>
                  <span class="stat">⬇ {p.downloadCount}</span>
                  <span class="stat" title="留言數">💬 {p.commentCount ?? 0}</span>
                  <!-- 被下架的投稿仍由本人管理。 -->
                  {#if p.status !== 'deleted'}
                    <button class="small danger" disabled={deleteBusy === p.id}
                            onclick={() => deleteMine(p.id)}>{deleteBusy === p.id ? '刪除中…' : '刪除'}</button>
                  {/if}
                </div>
                {#if editId === p.id}
                  <div class="edit-box">
                    <label class="field">
                      <span>說明（最多 200 字）</span>
                      <textarea bind:value={editNotes} maxlength="200" rows="3"
                                onkeydown={(e) => { if (e.key === 'Escape') cancelEdit(); }}
                                placeholder="這副牌的打法重點、對局思路…"></textarea>
                    </label>
                    <p class="hint small-note">牌組內容與牌組名稱不能修改，要更新請刪除後重新投稿。</p>
                    <div class="edit-actions">
                      <button class="primary small" disabled={editBusy} onclick={saveEdit}>
                        {editBusy ? '存檔中…' : '儲存'}
                      </button>
                      <button class="small" onclick={cancelEdit}>取消</button>
                    </div>
                  </div>
                {:else if p.notes && splitNoteSource(p.notes).text}
                  <p class="notes">{splitNoteSource(p.notes).text}</p>
                {/if}
              </div>
            </li>
          {/each}
        </ul>
        {#if myError}<p class="error" role="status">{myError}</p>{/if}
        {#if myNextCursor}
          <button class="small more-btn" type="button" disabled={myLoading || !!deleteBusy || editBusy} onclick={() => fetchMine(true)}>
            {myLoading ? '載入中…' : '載入更多投稿'}
          </button>
        {/if}
        <p class="hint small-note">
          說明可以隨時修改；<b>牌組內容不能改</b>，要更新請刪除後重新投稿（按讚與下載會重新計算）。
        </p>
      {/if}
    {:else}
    {#if metaRows.length > 0}
      <section class="meta-bar" aria-label="熱門環境牌組排行">
        <div class="meta-bar-head">
          <span class="meta-bar-title">📊 實戰環境熱門牌組排行</span>
        </div>
        <div class="meta-mobile-row">
          <select
            class="meta-select"
            aria-label="熱門環境牌組排行"
            value={metaRows.some((m) => m.archetype === searchQ.trim()) ? searchQ.trim() : ''}
            onchange={(e) => selectMetaArchetype((e.currentTarget as HTMLSelectElement).value, true)}
          >
            <option value="">📊 實戰環境熱門牌組排行（點選篩選）</option>
            {#each metaRows as m (m.archetype)}
              <option value={m.archetype}>
                📊 {m.archetype}{m.winRate !== null && m.games >= 20 ? ` ｜ 勝率 ${Math.round(m.winRate * 100)}%（${m.games} 場）` : ''}{m.topCuts > 0 ? ` ｜ ${m.topCuts}🏆` : ''}{m.postCount > 0 ? ` ｜ ${m.postCount} 篇` : ''}
              </option>
            {/each}
          </select>
        </div>
        <div class="meta-chips">
          {#each metaRows as m (m.archetype)}
            <button
              type="button"
              class="meta-chip"
              class:active={searchQ.trim() === m.archetype}
              onclick={() => selectMetaArchetype(m.archetype)}
            >
              <span class="meta-arch">{m.archetype}</span>
              {#if m.winRate !== null && m.games >= 20}<span class="meta-wr">勝率 {Math.round(m.winRate * 100)}%（{m.games} 場）</span>{/if}
              {#if m.topCuts > 0}<span class="meta-cut">{m.topCuts}🏆</span>{/if}
              {#if m.postCount > 0}<span class="meta-cnt">{m.postCount} 篇</span>{/if}
            </button>
          {/each}
        </div>
      </section>
    {/if}
    <div class="toolbar">
      <div class="search">
        <input
          type="search"
          aria-label="搜尋牌組"
          placeholder="搜尋：牌組名／作者／說明／留言／卡名（空白分隔＝都要有）"
          bind:value={searchQ}
          oninput={onSearchInput}
        />
        {#if searchQ}
          <button class="search-clear" title="清除搜尋" onclick={clearSearch}>✕</button>
        {/if}
      </div>
      <div class="sorts">
        <button class:active={sort === 'new'} onclick={() => changeSort('new')}>最新</button>
        <button class:active={sort === 'likes'} onclick={() => changeSort('likes')}>最多讚</button>
        <button class:active={sort === 'downloads'} onclick={() => changeSort('downloads')}>最多收藏</button>
        <button class:active={sort === 'comments'} onclick={() => changeSort('comments')}>最新留言</button>
        {#if replayStatsSupported}<button class:active={sort === 'replays'} onclick={() => changeSort('replays')}>最多對戰</button>{/if}
        {#if officialSupported}<button class="official" class:active={officialOnly} aria-pressed={officialOnly} title="只看網站官方（網站小秘書）投稿的牌組，可以和排序一起用" onclick={toggleOfficialOnly}>網站官方</button>{/if}
      </div>
      <div class="filters">
        <label class="filter">
          <input type="checkbox" checked={tournamentOnly} onchange={toggleTournamentOnly} />
          只看賽事名次牌組
        </label>
      </div>
    </div>

    {#if searchUnsupported}
      <p class="warn">伺服器還不認識搜尋功能（可能尚未更新），目前顯示的是未過濾的完整列表。</p>
    {/if}
    {#if searchQ.trim() && !loading && !loadError && !searchUnsupported}
      <p class="hint small-note">符合「{searchQ.trim()}」的投稿共 {total} 篇。</p>
    {/if}
    {#if loadError}
      <p class="error">載入失敗：{loadError}</p>
    {/if}
    {#if postOk}<p class="ok">{postOk}</p>{/if}

    {#if loading}
      <p class="empty">載入中…</p>
    {:else if posts.length === 0}
      <p class="empty">
        {#if searchQ.trim()}沒有符合「{searchQ.trim()}」的投稿。{:else if tournamentOnly}目前還沒有賽事名次牌組。{:else}目前還沒有人投稿。{/if}
      </p>
    {:else}
      <ul class="post-list">
        {#each posts as p (p.id)}
          <li>
            <button class="post-card" class:with-post-cover={p.coverCard} onclick={() => openDetail(p.id)}>
              {#if p.coverCard}
                <img class="post-cover" src={cardThumb(p.coverCard.imageUrl)} use:retryImg={p.coverCard.imageUrl}
                     alt={p.coverCard.name} loading="lazy" decoding="async" width="62" height="86"
                     data-stadium-side={twoCardStadiumSide(p.coverCard.cardId) ?? undefined} />
              {/if}
              <div class="post-card-copy">
                <div class="row1">
                  <span class="deck-name">{p.deckName}</span>
                  {#if p.tournament}
                    <span class="badge tourn">{p.tournament.eventName} ｜ {p.tournament.placementLabel}</span>
                  {/if}
                  {#if p.archetype}
                    <span class="badge arche">{p.archetype}</span>
                  {/if}
                </div>
                <div class="row2">
                  <span class="post-meta">
                    <span class="author">{p.authorName}</span>
                    <span role="button" tabindex="0" class="author-card-trig" title="查看作者名片" aria-label="查看作者名片" onclick={(e) => { e.stopPropagation(); openAuthorProfile(p); }} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openAuthorProfile(p); } }}>🪪</span>
                    <span class="dot">·</span>
                    <span class="date">{fmtDate(p.createdAt)}</span>
                  </span>
                  <span class="post-stats">
                    <span class="stat" title="有多少位玩家按讚">♥ {p.likeCount}</span>
                    <span class="stat" title="有多少位不同玩家收藏過這副牌">⬇ {p.downloadCount}</span>
                    <span class="stat" title="這副牌組的留言數">💬 {p.commentCount ?? 0}</span>
                    {#if replayStatsSupported}<span class="stat replay-stat" title="這副牌組附加的對戰紀錄數" aria-label={'對戰紀錄：' + (p.replayCount ?? 0) + ' 場'}>📼 {p.replayCount ?? 0}</span>{/if}
                  </span>
                </div>
                {#if p.notes && splitNoteSource(p.notes).text}
                  <p class="notes">{splitNoteSource(p.notes).text}</p>
                {/if}
              </div>
            </button>
          </li>
        {/each}
      </ul>

      {#if totalPages > 1}
        <nav class="pager">
          <button disabled={page <= 1} onclick={() => goPage(page - 1)}>← 上一頁</button>
          <span>{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onclick={() => goPage(page + 1)}>下一頁 →</button>
        </nav>
      {/if}
    {/if}
    {/if}
  {/if}
</main>

{#if openPost || detailLoading || detailError}
  <div use:pageScrollLock class="modal-backdrop" role="presentation" onclick={closeDetail}>
    <div class="modal" role="dialog" aria-modal="true" aria-label="牌組明細" onclick={(e) => e.stopPropagation()}>
      {#if detailLoading}
        <p class="empty">載入中…</p>
      {:else if detailError}
        <p class="error">{detailError}</p>
        <div class="modal-foot"><button onclick={closeDetail}>關閉</button></div>
      {:else if openPost}
        <header class="modal-head">
          <h2>{openPost.deckName}</h2>
          <button class="close" onclick={closeDetail} aria-label="關閉">✕</button>
        </header>
        <div class="meta">
          <span class="author">{openPost.authorName}</span>
          <button type="button" class="author-card-btn" title="查看作者名片" onclick={() => openAuthorProfile(openPost!)}>🪪 名片</button>
          <span class="dot">·</span>
          <span>{fmtDate(openPost.createdAt)}</span>
          <span class="dot">·</span>
          <span>{detailCounts.total} 張</span>
          {#if openPost.tournament}
            <span class="badge tourn">{openPost.tournament.eventName} ｜ {openPost.tournament.placementLabel}</span>
          {/if}
          {#if openPost.archetype}
            <span class="badge arche">{openPost.archetype}</span>
          {/if}
        </div>
        {#if openPost.notes}
          {@const src = splitNoteSource(openPost.notes)}
          <p class="notes-full">{src.text}{#if src.url}&nbsp;<a href={src.url} target="_blank" rel="noopener noreferrer nofollow">來源 ↗</a>{/if}</p>
        {/if}

        {#if detailMissing.length > 0}
          <p class="warn">有 {detailMissing.length} 張卡片在本站卡庫查不到（可能已輪替或尚未收錄），匯入後會顯示為未知卡片。</p>
        {/if}

        <!-- >>> v6594-deck-post-thumbs-markup -->
        <!-- ⭐v6.594 牌表：牌組圖／縮圖／文字切換（預設牌組圖、瀏覽器記住）。一個條目一格（精確卡號、×張數），點卡看大圖。
             ⚠ 流量靠的是「一個條目一張＋縮圖站 webp」與「只在打開明細時才渲染」：loading=lazy 在明細這種捲動容器裡門檻很大
               （Chromium 4G 約 1250px），一般 ≤35 種卡的牌組打開就幾乎全載，不能當效能保證（審查 P3-3 實測）。
               大圖（官方原圖）只在點開時才載；文字模式完全不載圖。 -->
        <div class="dpv-controls">
          <div class="dpv-bar" role="group" aria-label="牌表顯示方式">
            <button type="button" class:active={detailView === 'image'} aria-pressed={detailView === 'image'} onclick={() => setDetailView('image')}>牌組圖</button>
            <button type="button" class:active={detailView === 'thumb'} aria-pressed={detailView === 'thumb'} onclick={() => setDetailView('thumb')}>🖼 縮圖</button>
            <button type="button" class:active={detailView === 'text'} aria-pressed={detailView === 'text'} onclick={() => setDetailView('text')}>☰ 文字</button>
          </div>
          <button class="small dpv-download" type="button" onclick={exportPostImage}
            disabled={!!imageJob || detailImageCards.length === 0}>
            {imageJob ? '圖片產生中…' : '下載牌組圖'}
          </button>
        </div>
        {#if detailImageError}<p class="warn" role="alert">{detailImageError}</p>{/if}
        <!-- ⭐v6.597 一張卡片清單（縮圖或文字）—— 大類別與訓練家的小類別共用同一份標記 -->
        {#snippet cardList(items: DetailItem[])}
          {#if detailView === 'thumb'}
            <ul class="dpv-grid">
              {#each items as it (it.key)}
                <li>
                  {#if it.imageUrl}
                    <button type="button" class="dpv-tile" onclick={() => openZoom(it.key)} aria-label={`${it.name}${it.sub ? '（' + it.sub + '）' : ''} ${it.count} 張，看大圖`}>
                      <span class="dpv-img">
                        <img src={cardThumb(it.imageUrl)} use:retryImg={it.imageUrl} alt={it.name} loading="lazy" decoding="async" width="245" height="342" data-stadium-side={it.stadiumSide} />
                        <span class="dpv-cnt">×{it.count}</span>
                      </span>
                      <span class="dpv-nm">{it.name}</span>
                      {#if it.sub}<span class="dpv-sub">{it.sub}</span>{/if}
                    </button>
                  {:else}
                    <div class="dpv-tile dpv-noimg-tile">
                      <span class="dpv-img dpv-noimg"><span class="dpv-noimg-txt">沒有卡圖</span><span class="dpv-cnt">×{it.count}</span></span>
                      <span class="dpv-nm">{it.name}</span>
                      {#if it.sub}<span class="dpv-sub">{it.sub}</span>{/if}
                    </div>
                  {/if}
                </li>
              {/each}
            </ul>
          {:else}
            <ul>
              {#each items as it (it.key)}
                <li>
                  <span class="cnt">{it.count}</span>
                  {#if it.imageUrl}
                    <button type="button" class="nm nm-link" onclick={() => openZoom(it.key)} aria-label={`${it.name} ${it.count} 張，看大圖`}>{it.name}</button>
                  {:else}
                    <span class="nm">{it.name}</span>
                  {/if}
                  {#if it.sub}<span class="sub">{it.sub}</span>{/if}
                </li>
              {/each}
            </ul>
          {/if}
        {/snippet}
        {#if detailView === 'image'}
          <DeckImageGrid cards={detailImageCards} onZoom={openZoom} />
        {:else}
          <div class="deck-table" class:thumbs={detailView === 'thumb'}>
            {#each detailRows as g (g.group)}
              <section>
                <h3><span>{g.group}</span><span class="gtotal">{g.total} 張</span></h3>
                {#if g.subs && g.subs.length}
                  <!-- ⭐v6.597 站長裁定：訓練家底下分小標題（物品／寶可夢道具／支援者／競技場，各自張數） -->
                  {#each g.subs as sb (sb.name)}
                    <h4 class="dpv-subh"><span>{sb.name}</span><span class="gtotal">{sb.total} 張</span></h4>
                    {@render cardList(sb.items)}
                  {/each}
                {:else}
                  {@render cardList(g.items)}
                {/if}
              </section>
            {/each}
          </div>
        {/if}
        <!-- <<< v6594-deck-post-thumbs-markup -->

        <!-- >>> v6583-deck-post-replays-markup -->
        {#if dprList}
          <section class="dpr">
            <h3 class="dpr-title"><span>📼 對戰紀錄</span><span class="cnum">{dprList.items.length}</span>
              {#if dprList.canAttach}<button class="small" onclick={dprOpenAttach}>{dprAttachOpen ? '收起' : '＋ 附加對戰紀錄'}</button>{/if}
            </h3>
            {#if dprList.items.length === 0}
              <p class="empty small-note">{dprList.canAttach ? '還沒有附加對戰紀錄。可以附上用這副牌打的錦標賽回放或一般對戰復盤，讓其他玩家學習。' : '投稿者還沒有附上對戰紀錄。'}</p>
            {:else}
              <ul class="dpr-list">
                {#each dprList.items as it (it.id)}
                  {@const url = dprWatchUrl(base, it, openPost.id)}
                  <li class="dpr-item">
                    <span class="dpr-res" class:win={it.result === 'win'} class:lose={it.result === 'lose'}>{dprResultText(it.result)}</span>
                    <span class="dpr-label">{it.kind === 'tournament' ? '🏆 ' : '🎞️ '}{it.label}{#if it.turns}・{it.turns} 回合{/if}</span>
                    <span class="dpr-src" title={it.kind === 'tournament' ? '伺服器記錄的錦標賽回放' : '玩家上傳的復盤檔，伺服器無法保證沒有被修改過；對手的名字一律顯示為「對手」'}>{it.kind === 'tournament' ? '伺服器紀錄' : '玩家上傳'}</span>
                    <span class="spacer"></span>
                    {#if url}<a class="linkbtn small" href={url}>▶ 觀看</a>{/if}
                    {#if it.canRemove}<button class="small danger" disabled={dprBusy === it.id} onclick={() => dprRemove(it.id)}>{dprBusy === it.id ? '移除中…' : '移除'}</button>{/if}
                  </li>
                {/each}
              </ul>
            {/if}
            {#if dprList.canAttach && dprAttachOpen}
              <div class="dpr-attach">
                <div class="dpr-tabs" role="tablist">
                  <button role="tab" class:active={dprTab === 'tournament'} aria-selected={dprTab === 'tournament'} onclick={() => dprLoadTab('tournament')}>錦標賽</button>
                  <button role="tab" class:active={dprTab === 'casual'} aria-selected={dprTab === 'casual'} onclick={() => dprLoadTab('casual')}>一般對戰</button>
                </div>
                {#if dprTab === 'tournament'}
                  <p class="small-note">只列出你最近打過、已結束的錦標賽對局；登記的牌組要跟這篇投稿完全相同才能附加。</p>
                  {#if dprCandsLoading}<p class="empty">載入中…</p>
                  {:else if !dprCands || dprCands.length === 0}<p class="empty">沒有找到可以附加的錦標賽對局。</p>
                  {:else}
                    <ul class="dpr-list">
                      {#each dprCands as c (c.matchId)}
                        <li class="dpr-item">
                          <span class="dpr-res" class:win={c.result === 'win'} class:lose={c.result === 'lose'}>{dprResultText(c.result)}</span>
                          <span class="dpr-label">{dprWhen(c.at)}・{c.eventName}{#if c.round}・第 {c.round} 輪{/if}{#if c.turns}・{c.turns} 回合{/if}</span>
                          <span class="spacer"></span>
                          {#if c.attached}<span class="dpr-src">已附加</span>
                          {:else if !c.sameDeck}<span class="dpr-src" title="這場登記的牌組跟這篇投稿不一樣">牌組不同</span>
                          {:else}<button class="small primary" disabled={!!dprBusy} onclick={() => dprAttachTournament(c.matchId)}>附加</button>{/if}
                        </li>
                      {/each}
                    </ul>
                  {/if}
                {:else}
                  <p class="small-note">只開放線上對戰的復盤（vs AI 與本機雙人不開放）；上傳後對手的名字會改成「對手」，對手的手牌與蓋著的獎賞卡一律不會出現（伺服器會重新遮蔽）。看得到的卡必須都在這篇投稿的牌組裡。</p>
                  {#if dprLocal === null}<p class="empty">載入中…</p>
                  {:else}
                    {@const _att = dprLocal.filter((r) => isAttachableLocalReplay(r.meta))}
                    {#if _att.length === 0}<p class="empty">這個瀏覽器裡沒有可以附加的線上對戰復盤。</p>
                    {:else}
                      <ul class="dpr-list">
                        {#each _att as r (r.id)}
                          <li class="dpr-item">
                            <span class="dpr-label">{dprWhen(r.meta?.savedAt ?? 0)}・{r.meta?.p1name ?? '?'} vs {r.meta?.p2name ?? '?'}{#if r.meta?.finalTurn}・{r.meta.finalTurn} 回合{/if}</span>
                            <span class="spacer"></span>
                            <button class="small primary" disabled={!!dprBusy} onclick={() => dprAttachLocal(r.id)}>附加</button>
                          </li>
                        {/each}
                      </ul>
                    {/if}
                  {/if}
                  <label class="dpr-file small-note">或上傳下載過的復盤檔：<input type="file" accept=".ptcgreplay,.json,.gz,application/octet-stream" disabled={!!dprBusy} onchange={dprAttachFile} /></label>
                {/if}
              </div>
            {/if}
            {#if dprMsg}<p class="small-note dpr-msg">{dprMsg}</p>{/if}
          </section>
        {:else if dprError}
          <p class="warn small-note">對戰紀錄載入失敗：{dprError}</p>
        {/if}
        <!-- <<< v6583-deck-post-replays-markup -->

        {#if importMsg}<p class="ok">{importMsg}</p>{/if}
        {#if importWarn}<p class="warn">{importWarn}</p>{/if}
        {#if likeError}<p class="warn">{likeError}</p>{/if}

        <div class="modal-foot">
          {#if canPost}
            <button class="like-btn" class:liked={openPost.likedByMe} disabled={likeBusy} onclick={toggleLike}
                    title={openPost.likedByMe ? '取消讚' : '給這副牌組一個讚'}>
              {openPost.likedByMe ? '♥' : '♡'} {openPost.likeCount}
            </button>
          {:else}
            <span class="stat" title="登入 email 帳號後可以按讚">♥ {openPost.likeCount}</span>
          {/if}
          <button class="primary" onclick={doImport}>匯入到我的牌組</button>
          <button class="share-btn" onclick={copyShareLink} title="複製這篇投稿的網址（可以貼到 LINE 群）">{shareCopied ? '✓ 已複製' : '🔗 複製連結'}</button>
          <a class="linkbtn" href="{base}/decks">前往牌組編輯器</a>
          <button onclick={closeDetail}>關閉</button>
        </div>

        <section class="comments">
          <h3 class="cmt-title">
            <span>留言</span>
            <span class="cnum">{openPost.commentCount ?? 0}</span>
            {#if commentStale}<span class="stale">更新中…</span>{/if}
          </h3>

          {#if commentsHasMore}
            <button class="small more-btn" disabled={commentsOlderBusy} onclick={loadOlderComments}>
              {commentsOlderBusy ? '載入中…' : '載入更早的留言'}
            </button>
          {/if}

          {#if commentsLoading && comments.length === 0}
            <p class="empty">留言載入中…</p>
          {:else if comments.length === 0 && commentError}
            <p class="warn">留言載入失敗：{commentError}</p>
          {:else if comments.length === 0}
            <p class="empty">還沒有人留言，來當第一個吧。</p>
          {:else}
            <ul class="cmt-list">
              {#each comments as c (c.id)}
                <li class="cmt">
                  <div class="cmt-head">
                    <span class="cmt-name" class:adm={c.admin}>{c.authorName}</span>
                    <span class="dot">·</span>
                    <span class="cmt-time">{fmtDateTime(c.createdAt)}</span>
                    <span class="spacer"></span>
                    {#if c.mine || commentIsAdmin}
                      <button class="small danger" disabled={commentDeleteBusy === c.id}
                              onclick={() => deleteComment(c.id)}>
                        {commentDeleteBusy === c.id ? '刪除中…' : '刪除'}
                      </button>
                    {/if}
                  </div>
                  <p class="cmt-text">{c.text}</p>
                </li>
              {/each}
            </ul>
          {/if}

          {#if comments.length > 0 && commentError}
            <p class="warn">{commentError}</p>
          {/if}

          {#if canPost}
            <div class="cmt-form">
              <textarea bind:value={commentText} maxlength={COMMENT_MAX} rows="2"
                        placeholder="聊聊這副牌組的打法、對局心得…"></textarea>
              <div class="cmt-form-foot">
                <span class="cmt-count">{commentText.trim().length} / {COMMENT_MAX}</span>
                <button class="primary small" disabled={commentBusy || !commentText.trim()} onclick={submitComment}>
                  {commentBusy ? '送出中…' : '送出留言'}
                </button>
              </div>
            </div>
          {:else}
            <p class="hint small-note">登入 email 帳號後可以留言討論。</p>
          {/if}
        </section>
      {/if}
    </div>
  </div>
{/if}

<!-- >>> v6594-deck-post-zoom-markup -->
<!-- ⭐v6.594 大圖檢視：疊在明細上面（pageScrollLock 有引用計數，手機背景照樣鎖住）。點背景／關閉／Esc 只關這一層。
     上一張／下一張只在這副牌、目前順序、有圖片的卡之間移動。大圖用官方原圖（放大檢視的全站規則）。 -->
{#if zoomItem}
  <div use:pageScrollLock class="dpz-backdrop" role="presentation" onclick={closeZoom}>
    <div class="dpz" role="dialog" aria-modal="true" aria-label={`卡片大圖：${zoomItem.name}`} onclick={(e) => e.stopPropagation()}>
      <div class="dpz-img">
        <!-- 圖片模式已載縮圖；文字模式只載這張大圖。 -->
        <img src={zoomItem.imageUrl} use:retryImg={{ url: zoomItem.imageUrl, width: 900 }} alt={zoomItem.name} decoding="async" data-stadium-side={zoomItem.stadiumSide} style:background-image={detailView !== 'text' ? `url("${cardThumb(zoomItem.imageUrl)}")` : null} />
      </div>
      <div class="dpz-info">
        <b class="dpz-name">{zoomItem.name}</b>
        {#if zoomItem.sub}<span class="dpz-sub">{zoomItem.sub}</span>{/if}
        <span class="dpz-cnt">此牌組 {zoomItem.count} 張</span>
        <span class="dpz-pos">{zoomPos + 1} / {zoomList.length}</span>
      </div>
      <div class="dpz-nav">
        <button type="button" bind:this={zoomPrevBtn} disabled={!zoomPrev} onclick={() => zoomStep(-1)} aria-label="上一張">◀ 上一張</button>
        <button type="button" class="dpz-close" bind:this={zoomCloseBtn} onclick={closeZoom}>✕ 關閉</button>
        <button type="button" bind:this={zoomNextBtn} disabled={!zoomNext} onclick={() => zoomStep(1)} aria-label="下一張">下一張 ▶</button>
      </div>
    </div>
  </div>
{/if}
<svelte:window onkeydown={onZoomKey} />
<!-- <<< v6594-deck-post-zoom-markup -->

{#if tournamentPost}
  <div use:pageScrollLock class="modal-backdrop" role="presentation" onclick={closeTournamentPost}>
    <div class="modal narrow" role="dialog" aria-modal="true" aria-label="投稿賽事牌組" tabindex="-1"
         onclick={(e) => e.stopPropagation()} onkeydown={(e) => { if (e.key === 'Escape') closeTournamentPost(); }}>
      <header class="modal-head">
        <h2>投稿賽事牌組</h2>
        <button class="close" onclick={closeTournamentPost} aria-label="關閉">✕</button>
      </header>
      <p>{tournamentPost.eventName} ｜ {tournamentPost.placementLabel}</p>
      {#if tournamentPost.coverCardIds?.length}
        {#key tournamentPost.eventId}
          <PostCoverPicker cardIds={tournamentPost.coverCardIds} bind:value={tournamentCoverId} disabled={!!tSubmitBusy} />
        {/key}
      {/if}
      {#if tSubmitError}<p class="error">{tSubmitError}</p>{/if}
      <div class="modal-foot">
        <button class="primary" disabled={!!tSubmitBusy} onclick={submitTournament}>{tSubmitBusy ? '送出中…' : '確認投稿'}</button>
        <button onclick={closeTournamentPost}>關閉</button>
      </div>
    </div>
  </div>
{/if}

{#if postOpen}
  <div use:pageScrollLock class="modal-backdrop" role="presentation" onclick={closePostModal}>
    <div class="modal narrow" role="dialog" aria-modal="true" aria-label="投稿牌組" onclick={(e) => e.stopPropagation()}>
      <header class="modal-head">
        <h2>投稿牌組</h2>
        <button class="close" onclick={closePostModal} aria-label="關閉">✕</button>
      </header>
      {#if myDecks.length === 0}
        <p class="empty">你還沒有任何牌組。先去牌組編輯器建一副吧。</p>
        <div class="modal-foot"><a class="linkbtn" href="{base}/decks">前往牌組編輯器</a></div>
      {:else}
        <label class="field">
          <span>選擇要分享的牌組</span>
          <select bind:value={pickDeckId} onchange={() => { postCoverId = ''; }} disabled={postBusy}>
            {#each myDecks as d (d.id)}
              <option value={d.id}>{d.name}</option>
            {/each}
          </select>
        </label>
        {#if pickedIssue}
          <p class="warn">{pickedIssue}</p>
        {/if}
        {#if coverSelectionSupported && pickedDeck?.entries.length}
          {#key pickedDeck.id}
            <PostCoverPicker cardIds={pickedDeck.entries.map(e => String(e.cardId))} bind:value={postCoverId} disabled={postBusy} />
          {/key}
        {/if}
        <label class="field">
          <span>說明（選填，最多 200 字）</span>
          <textarea bind:value={postNotes} oninput={() => (postNotesTouched = true)} maxlength="200" rows="3"
                    placeholder="這副牌的打法重點、對局思路…"></textarea>
        </label>
        <p class="hint small-note">
          投稿會公開顯示你的暱稱與牌組內容，而且<b>不能修改</b>——要更新請刪除後重新投稿。
        </p>
        {#if postError}<p class="error">{postError}</p>{/if}
        {#if postOk}<p class="ok">{postOk}</p>{/if}
        <div class="modal-foot">
          <button class="primary" disabled={postBusy || !!pickedIssue || !pickedDeck} onclick={doPost}>
            {postBusy ? '送出中…' : '確認投稿'}
          </button>
          <button onclick={closePostModal}>關閉</button>
        </div>
      {/if}
    </div>
  </div>
{/if}

<PlayerProfileModal
  open={!!profileTarget}
  target={profileTarget}
  viewerUid={firebaseUser && !firebaseUser.isAnonymous ? firebaseUser.uid : ''}
  getAuthCtx={getProfileAuthCtx}
  onclose={() => { profileTarget = null; }}
/>

<style>
  /* iOS 動態島／瀏海：viewport-fit=cover 已在 app.html，env() 才有值。
     比照 /cards（1rem）、/decks（1.5rem）、首頁（2rem）的全站標準 —— 沒加的話
     「← 首頁」會被動態島蓋住按不到。左右也補，處理橫向瀏海。 */
  main {
    /* ⭐v6.468：本頁原本沒有指定字型 ⇒ 顯示成瀏覽器預設的襯線體（Windows 繁中是新細明體），與其他頁不一致 */
    font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif;
    max-width: 900px;
    margin: 0 auto;
    padding: calc(12px + var(--safe-top, 0px))
             max(16px, var(--safe-right, 0px))
             48px
             max(16px, var(--safe-left, 0px));
  }
  .page-head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
  .page-head h1 { font-size: 1.35rem; margin: 0; }
  .version-tag { font-size: .7rem; opacity: .55; font-weight: 400; }
  .back, .to-decks { font-size: .85rem; text-decoration: none; opacity: .8; }
  .to-decks { margin-left: auto; }
  .hint { font-size: .8rem; opacity: .6; }

  .notice { background: rgba(80,140,255,.12); border: 1px solid rgba(80,140,255,.4); border-radius: 8px; padding: 12px 14px; font-size: .9rem; line-height: 1.6; }
  .error { color: #d33; font-size: .9rem; }
  .ok { color: #1a8f4a; font-size: .9rem; }
  .warn { color: #b26a00; font-size: .85rem; line-height: 1.5; }
  .empty { opacity: .6; padding: 24px 0; text-align: center; }

  .toolbar { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 12px; }
  .sorts { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
  .filters { display: flex; flex-wrap: wrap; gap: 8px 16px; flex-basis: 100%; }
  .sorts button { padding: 5px 12px; border-radius: 999px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; font-size: .85rem; }
  .sorts button.active { background: rgba(80,140,255,.18); border-color: rgba(80,140,255,.6); font-weight: 600; }
  .filter { font-size: .85rem; display: flex; align-items: center; gap: 6px; cursor: pointer; }
  /* v6.218 搜尋框：flex-basis 100% 自成一列，手機上靠 toolbar 既有的 flex-wrap 自然全寬，
     不用 @media 當手機開關（手機/桌機分支紀律）。 */
  .search { position: relative; flex: 1 1 100%; display: flex; }
  .search input { width: 100%; padding: 7px 32px 7px 12px; border-radius: 8px; border: 1px solid rgba(128,128,128,.35); background: transparent; color: inherit; font-size: 16px; }
  .search-clear { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); border: 0; background: transparent; cursor: pointer; font-size: .9rem; opacity: .6; padding: 4px 8px; color: inherit; }
  .search-clear:hover { opacity: 1; }

  .post-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .post-card { width: 100%; text-align: left; background: rgba(128,128,128,.07); border: 1px solid rgba(128,128,128,.2); border-radius: 10px; padding: 10px 12px; cursor: pointer; font: inherit; color: inherit; }
  .post-card:hover { background: rgba(128,128,128,.13); }
  .post-card.with-post-cover { display: flex; align-items: center; gap: 11px; }
  .post-card-copy { min-width: 0; flex: 1; overflow-wrap: anywhere; }
  .post-cover { width: 53px; height: 74px; object-fit: contain; flex: none; border-radius: 5px; }
  .post-cover[data-stadium-side] { object-fit: cover; }
  .post-cover[data-stadium-side="0"] { object-position: left center; }
  .post-cover[data-stadium-side="1"] { object-position: right center; }
  .with-post-cover .badge { max-width: 100%; white-space: normal; }
  .with-post-cover .row2 { column-gap: 6px; }
  .with-post-cover .post-meta { gap: 4px; }
  .row1 { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .deck-name { font-weight: 600; }
  /* ⭐v6.737 列表卡（沒有封面的卡、「我的投稿」）的比賽徽章與英數長牌組名也要能換行，不撐寬整頁 */
  .row1 .badge { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  .mine-card { overflow-wrap: anywhere; }
  .row2 { display: flex; align-items: center; gap: 6px; font-size: .8rem; opacity: .75; margin-top: 4px; }
  /* ⭐v6.468：作者名稱很長時日期被折成「2026-10-」「03」兩行 ⇒ 日期不換行、作者名稱用省略號 */
  .row2 .date { white-space: nowrap; flex-shrink: 0; }
  .row2 .author { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* v6.588：作者／日期與統計分組換行，狹窄螢幕不互相擠壓。 */
  .post-card .row2 { flex-wrap: wrap; gap: 5px 12px; }
  .post-meta { display: flex; align-items: center; gap: 6px; flex: 1 1 160px; min-width: 0; }
  .post-stats { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 6px 10px; min-width: 0; margin-left: auto; font-variant-numeric: tabular-nums; }
  .spacer { flex: 1; }
  .stat { white-space: nowrap; }
  .dot { opacity: .5; }
  /* ⭐v6.737 列表（含「我的投稿」：它沒有包 .post-card-copy）的說明也要讓長網址斷行 */
  .notes { margin: 6px 0 0; font-size: .82rem; opacity: .8; line-height: 1.5; overflow-wrap: anywhere; word-break: break-word; }

  .badge { font-size: .72rem; padding: 2px 8px; border-radius: 999px; white-space: nowrap; }
  .badge.tourn { background: rgba(220,160,40,.2); border: 1px solid rgba(220,160,40,.5); }
  .badge.arche { background: rgba(80,140,255,.15); border: 1px solid rgba(80,140,255,.4); }

  .pager { display: flex; align-items: center; justify-content: center; gap: 14px; margin-top: 16px; font-size: .85rem; }
  .pager button { padding: 5px 12px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; }
  .pager button:disabled { opacity: .4; cursor: default; }

  /* modal 同樣要避開動態島：手機上 modal 貼齊上緣時關閉鈕會被蓋住。
     比照 /decks 的 .pv-overlay / .pv-inner 寫法。 */
  /* >>> v6598-modal-top-safe */
  /* ⭐v6.598（站長 2026-10-24 iPhone 截圖：明細視窗頂端跑進狀態列底下、標題被模糊、✕ 很難按）：
     原因是 align-items:center —— 視窗比遮罩可用高度高時，flex 置中會把多出來的一半推到上緣「之外」。
     視窗會比可用高度高有兩個來源：① .modal 是 content-box，上下內距 34px 加在 max-height 外面（必定發生，iPhone 量到上緣 58 < 狀態列 59＋16）；
     ② iOS Safari 的 100vh 比實際看得到的高度大。
     改成與 /decks、/cards 的預覽視窗相同的寫法：align-items:flex-start＋視窗 margin:auto
     ⇒ 放得下時照樣置中；放不下時從上緣（已讓開狀態列）往下排，頂端永遠不會被推出去。
     max-height 先寫 vh 再寫 dvh（看得到的高度；iOS 15.4 以前不認 dvh 就用前一行）。 */
  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(0,0,0,.55);
    display: flex; align-items: flex-start; justify-content: center;
    padding: 16px;
    padding-top: calc(var(--safe-top, 0px) + 16px);
    padding-bottom: calc(var(--safe-bottom, 0px) + 16px);
    z-index: 60;
  }
  .modal {
    background: var(--bg, #fff); color: inherit; border-radius: 12px;
    max-width: 720px; width: 100%;
    max-height: calc(100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 32px - 34px);
    /* ⭐v6.598 真兇之一：視窗是 content-box ⇒ 上下內距 34px（16＋18）加在 max-height 外面，原本視窗比可用高度多 34px，置中後上緣跑進狀態列 17px。
       dvh 這一行把內距一起扣掉（不改成 border-box：那會讓桌機視窗變窄 36px） */
    max-height: calc(100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 32px - 34px);
    margin: auto;
    overflow-y: auto; padding: 16px 18px 18px;
    overflow-x: hidden; /* ⭐v6.737 保險：任何內容超寬都不讓整個視窗左右滑 */
    overscroll-behavior: contain; /* ⭐v6.457 捲到底不把整頁帶走 */
  }
  /* 標題列（含 ✕）在視窗裡捲動時固定在上方：長牌組往下看也隨時按得到關閉；✕ 放大到 44×44（手機好按，同 /cards 的關閉鈕尺寸） */
  .modal-head { position: sticky; top: -16px; z-index: 2; background: inherit; padding: 6px 0; margin-top: -6px; }
  .modal-head .close { min-width: 44px; min-height: 44px; font-size: 1.25rem; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; }
  /* <<< v6598-modal-top-safe */
  :global(html.dark) .modal { background: #1c1f24; }
  .modal-head { display: flex; align-items: center; gap: 12px; }
  .modal-head h2 { margin: 0; font-size: 1.1rem; flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .close { background: transparent; border: none; font-size: 1.1rem; cursor: pointer; color: inherit; padding: 4px 8px; }
  .meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .82rem; opacity: .8; margin: 6px 0 10px; }
  /* ⭐v6.737 明細視窗不再左右捲 ⇒ 很長的比賽名稱徽章、作者名、牌組名（.modal-head h2 那條）要能換行（否則會被裁掉） */
  .meta .badge, .meta .author { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  /* ⭐v6.737 說明裡的長網址會把視窗撐寬、整個視窗可以左右滑（站長 2026-12-19 iPhone 截圖）⇒ 允許在任意位置斷行 */
  .notes-full { font-size: .88rem; line-height: 1.6; background: rgba(128,128,128,.08); border-radius: 8px; padding: 8px 10px; margin: 0 0 12px; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }

  .deck-table { display: flex; flex-direction: column; gap: 12px; }
  .deck-table section h3 { font-size: .85rem; margin: 0 0 4px; opacity: .7; }
  .deck-table ul { list-style: none; margin: 0; padding: 0; }
  .deck-table li { display: flex; align-items: baseline; gap: 8px; font-size: .88rem; padding: 2px 0; }
  .cnt { min-width: 1.6em; text-align: right; font-variant-numeric: tabular-nums; opacity: .7; }
  .nm { flex: 1; }
  .sub { font-size: .72rem; opacity: .5; }

  .modal-foot { display: flex; align-items: center; gap: 10px; margin-top: 16px; flex-wrap: wrap; }
  .modal-foot button, .linkbtn { padding: 7px 14px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; font: inherit; color: inherit; text-decoration: none; }
  .modal-foot button.primary { background: rgba(80,140,255,.9); border-color: transparent; color: #fff; font-weight: 600; }

  .tourn-banner { background: rgba(220,160,40,.12); border: 1px solid rgba(220,160,40,.45); border-radius: 10px; padding: 12px 14px; margin-bottom: 12px; }
  .tourn-banner h2 { font-size: .95rem; margin: 0 0 2px; }
  .tourn-banner .sub { font-size: .78rem; opacity: .75; margin: 0 0 8px; }
  .tourn-banner ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .tourn-banner li { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: .85rem; }
  .ev-name { font-weight: 600; }
  .done { font-size: .78rem; opacity: .6; }

  /* ⭐v6.755 分頁＝底線（排序、篩選＝圓角按鈕），兩種不再長得一樣 */
  .tabs { display: flex; align-items: center; gap: 4px 18px; margin-bottom: 12px; flex-wrap: wrap; border-bottom: 1px solid var(--ui-border); }
  .tabs > button { min-height: 40px; padding: 6px 2px; border: 0; border-bottom: 3px solid transparent; margin-bottom: -1px; background: transparent; cursor: pointer; font: inherit; color: inherit; font-size: .85rem; }
  .tabs > button.active { border-bottom-color: var(--ui-accent); font-weight: 700; }
  button.primary { background: rgba(80,140,255,.9); border-color: transparent; color: #fff; font-weight: 600; }
  button.primary:disabled { opacity: .5; }
  button.small { padding: 4px 12px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; font: inherit; color: inherit; font-size: .8rem; }
  button.danger { color: #d33; border-color: rgba(211,51,51,.4); }
  .edit-box {
    margin-top: 8px; padding: 10px; border-radius: 8px;
    background: rgba(128,128,128,.08); border: 1px solid rgba(128,128,128,.25);
  }
  .edit-box .field { margin: 6px 0; }
  .edit-box input, .edit-box textarea {
    font: inherit; font-size: .85rem; padding: 5px 8px; border-radius: 6px;
    border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit;
    width: 100%; box-sizing: border-box;
  }
  .edit-box textarea { resize: vertical; }
  .edit-actions { display: flex; gap: 8px; margin-top: 8px; }
  .mine-card { cursor: default; }
  .mine-card:hover { background: rgba(128,128,128,.07); }
  .badge.hidden-b { background: rgba(211,51,51,.15); border: 1px solid rgba(211,51,51,.4); }
  .small-note { font-size: .76rem; opacity: .65; margin-top: 10px; line-height: 1.5; }

  .modal.narrow { max-width: 460px; }
  .field { display: flex; flex-direction: column; gap: 4px; margin: 10px 0; font-size: .85rem; }
  .field select, .field textarea { font: inherit; padding: 6px 8px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; color: inherit; width: 100%; box-sizing: border-box; }
  .field textarea { resize: vertical; }

  /* 留言板。⚠ 這一區刻意**不用 @media 當手機開關** —— 版型全靠 flex-wrap 與
     width:100%/box-sizing:border-box 自適應，手機直式與桌機是同一套結構。
     （本站的「手機/桌機兩套獨立分支」規範是給對戰畫面的；這頁一直是單一自適應版面，
     再切一套分支只會多一份會漂移的樣式。） */
  /* >>> v6583-deck-post-replays-css */
  .dpr { margin-top: 14px; border-top: 1px solid rgba(128,128,128,.25); padding-top: 10px; }
  .dpr-title { display: flex; align-items: center; gap: 8px; font-size: .92rem; margin: 0 0 8px; flex-wrap: wrap; }
  .dpr-title .cnum { font-size: .78rem; opacity: .7; background: rgba(128,128,128,.15); border-radius: 999px; padding: 1px 8px; }
  .dpr-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .dpr-item { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 6px 8px; border-radius: 8px; background: rgba(128,128,128,.08); }
  .dpr-res { font-size: .78rem; font-weight: 700; padding: 1px 8px; border-radius: 6px; background: rgba(128,128,128,.25); }
  .dpr-res.win { background: rgba(46,160,90,.25); color: #3cb371; }
  .dpr-res.lose { background: rgba(200,70,70,.22); color: #e06666; }
  .dpr-label { font-size: .85rem; min-width: 0; overflow-wrap: anywhere; }
  .dpr-src { font-size: .72rem; opacity: .7; border: 1px solid rgba(128,128,128,.35); border-radius: 999px; padding: 0 7px; }
  .dpr-item .spacer { flex: 1 1 auto; }
  .dpr-attach { margin-top: 8px; padding: 8px; border: 1px dashed rgba(128,128,128,.4); border-radius: 8px; }
  .dpr-tabs { display: flex; gap: 6px; margin-bottom: 6px; }
  .dpr-tabs button.active { font-weight: 700; outline: 2px solid rgba(79,140,255,.6); }
  .dpr-file { display: block; margin-top: 8px; }
  /* <<< v6583-deck-post-replays-css */
  .comments { margin-top: 18px; border-top: 1px solid rgba(128,128,128,.25); padding-top: 12px; }
  .cmt-title { display: flex; align-items: center; gap: 8px; font-size: .92rem; margin: 0 0 8px; flex-wrap: wrap; }
  .cmt-title .cnum { font-size: .78rem; opacity: .7; background: rgba(128,128,128,.15); border-radius: 999px; padding: 1px 8px; }
  .cmt-title .stale { font-size: .72rem; opacity: .6; font-weight: 400; }
  .more-btn { margin-bottom: 8px; }
  .cmt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .cmt { background: rgba(128,128,128,.07); border-radius: 8px; padding: 8px 10px; }
  .cmt-head { display: flex; align-items: center; gap: 6px; font-size: .78rem; opacity: .8; flex-wrap: wrap; }
  .cmt-name { font-weight: 600; }
  .cmt-name.adm { color: #c0392b; }
  .cmt-time { font-variant-numeric: tabular-nums; }
  /* ⚠ 玩家自由輸入：一定要斷字，否則貼一長串英數字會把 modal 撐爆（手機直式先爆）。 */
  .cmt-text { margin: 4px 0 0; font-size: .86rem; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; }
  .cmt-form { margin-top: 10px; }
  .cmt-form textarea {
    font: inherit; font-size: .86rem; padding: 6px 8px; border-radius: 6px;
    border: 1px solid rgba(128,128,128,.4); background: transparent; color: inherit;
    width: 100%; box-sizing: border-box; resize: vertical;
  }
  .cmt-form-foot { display: flex; align-items: center; gap: 10px; margin-top: 6px; flex-wrap: wrap; }
  .cmt-count { font-size: .74rem; opacity: .55; font-variant-numeric: tabular-nums; }
  .cmt-form-foot button { margin-left: auto; }

  .like-btn { padding: 7px 14px; border-radius: 6px; border: 1px solid rgba(128,128,128,.35); background: transparent; cursor: pointer; font: inherit; color: inherit; }
  .like-btn.liked { color: #d3467a; border-color: rgba(211,70,122,.5); background: rgba(211,70,122,.1); font-weight: 600; }
  .like-btn:disabled { opacity: .5; }

  @media (max-width: 600px) {
    /* ⚠ 這裡只縮小基礎邊距，env() 那一項**必須保留** —— 直接寫 `padding: 10px 12px 40px`
       會把上面的 safe-area 整條覆蓋掉，動態島機種就又會按不到「← 首頁」。 */
    /* ⭐v6.503（站長回報：手機底部導覽列按「公布欄」時畫面往上跳一下）：本頁手機頂端只留 10px，標題比牌組編輯器（24px）、
       卡牌資料庫高一截 ⇒ 在頁籤間切換時看起來像整頁往上跳。改成與牌組編輯器相同的 24px。 */
    main {
      padding: calc(24px + var(--safe-top, 0px))
               max(12px, var(--safe-right, 0px))
               40px
               max(12px, var(--safe-left, 0px));
    }
    .to-decks { margin-left: 0; }
    .sorts button { min-height: 44px; }
    .filter { min-height: 40px; }
    .filter input { width: 20px; height: 20px; }
  }

  /* ⭐v6.468（全站 audit）：「← 首頁」只有 16～21px 高，手機上很難點。用 padding＋等量負 margin 放大可點範圍，
     版面位置一點都不動（純文字連結、沒有底色或框線 ⇒ 桌機看起來也完全一樣）。
     ⚠ 刻意不包 @media：本頁的 @media 數量有守衛在釘（手機／桌機不靠斷點切版），而這條在桌機也無害。 */
  .back, .to-decks { display: inline-block; padding: 10px 8px; margin: -10px -8px; }

  /* >>> v6476-desktop-theme */
  /* ══ v6.476 網頁版（≥1024px）：淺色／深色主題＋版面優化 ══════════════════════════════
     ・本頁原本就大量用半透明灰與 color:inherit（不寫死深淺）⇒ 只要把頁面底色、文字色、卡片面、視窗面接上 --ui-*。
     ・全部在 min-width:1024px 內 ⇒ 手機不變。網頁版有全站頂端列 ⇒ 頁首「← 首頁」收起，頁首變卡片。
     ・投稿列表改兩欄（每則都是獨立的一張卡，grid 只排卡片、不排文字 ⇒ 不會重演 v6.030 的爆版）。 */
  @media (min-width: 1024px) {
    main { max-width: 1200px; padding-top: 24px; color: var(--ui-text); }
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
    .page-head h1 { font-size: 1.5rem; color: var(--ui-text); }
    .to-decks, .notice a { color: var(--ui-link); opacity: 1; }
    .hint { color: var(--ui-text-muted); opacity: 1; }
    .toolbar {
      padding: 14px 18px;
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 14px;
      box-shadow: var(--ui-shadow);
      margin-bottom: 16px;
    }
    .sorts button, .pager button { color: var(--ui-text); border-color: var(--ui-border); }
    .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
    .search input { background: var(--ui-input-bg); border-color: var(--ui-border); }
    .post-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
    .post-card {
      height: 100%;
      box-sizing: border-box;
      background: var(--ui-bg-elev);
      border-color: var(--ui-border);
      border-radius: 14px;
      box-shadow: var(--ui-shadow);
      padding: 14px 16px;
      overflow-wrap: anywhere;
    }
    .post-card:hover { background: var(--ui-bg-elev); border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
    .post-card.with-post-cover { gap: 13px; }
    .post-cover { width: 62px; height: 86px; }
    .modal { background: var(--ui-bg-elev); color: var(--ui-text); border: 1px solid var(--ui-border); }
    .tourn-banner { background: var(--ui-accent-soft); border-color: var(--ui-border); }
  }
  /* <<< v6476-desktop-theme */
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
  :global(html:not([data-ui-wide])) .to-decks,
  :global(html:not([data-ui-wide])) .notice a { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .hint { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .toolbar { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .sorts button,
  :global(html:not([data-ui-wide])) .pager button { color: var(--ui-text); border-color: var(--ui-border); }   /* ⭐v6.758 這一行在 v6.755 被誤刪 ⇒ 沒選到的也變深綠 */
  :global(html:not([data-ui-wide])) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html:not([data-ui-wide])) .search input { background: var(--ui-input-bg); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .post-card { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .post-card:hover { background: var(--ui-bg-elev); border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
  :global(html:not([data-ui-wide])) .modal { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .tourn-banner { background: var(--ui-accent-soft); border-color: var(--ui-border); }
  /* 網頁版收起的「← 首頁」（上面抽不到） */
  :global(html:not([data-ui-wide])) .back { color: var(--ui-link); }
  /* <<< v6498-mobile-dark */
  /* >>> v6504-unify */
  /* ⭐v6.504 全站版面統一（同牌組編輯器）：手機頁首改成與網頁版同一種卡片、「← 首頁」收起；版本號標籤所有寬度都收起。 */
  :global(html:not([data-ui-wide])) .page-head {
    padding: 12px 14px;
    background: var(--ui-hero-bg);
    border: 1px solid var(--ui-border);
    border-radius: 14px;
    box-shadow: var(--ui-shadow);
    align-items: center;
  }
  :global(html:not([data-ui-wide])) .page-head > .back { display: none; }
  :global(html:not([data-ui-wide])) .page-head h1 { font-size: 1.3rem; }
  :global(html) .version-tag { display: none; }
  :global(html:not([data-ui-wide])) main { padding-top: calc(12px + var(--safe-top, 0px)); }   /* 頁首卡片頂端與其他頁一致（12px；v6.503 的 24px 是頁首還沒有卡片時的對齊） */
  /* ⭐v6.506 全站版面統一 第 3 步：主要按鈕、排序鈕、提示框、原型標籤改用綠色主色（原本是藍色）——所有寬度 */
  :global(html) button.primary, :global(html) .modal-foot button.primary { background: var(--ui-accent); color: var(--ui-accent-contrast); border-color: var(--ui-accent); }
  :global(html) .sorts button.active { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); border-color: var(--ui-chip-active-bg); }
  :global(html) .notice { background: var(--ui-accent-soft); border-color: var(--ui-border); color: var(--ui-text); }
  :global(html) .badge.arche { background: var(--ui-accent-soft); border-color: var(--ui-border); }
  /* <<< v6504-unify */
  /* >>> v6629-post-cta */
  /* v6.629：投稿主要按鈕固定森林綠白字，不沿用深色主題的淡綠底深字。 */
  .tabs > button.primary.post-submit-cta { background: #236447; color: #fff; border: 0; border-radius: 999px; padding: 6px 16px; margin: 0 0 8px; font-weight: 700; }
  /* <<< v6629-post-cta */
  /* >>> v6594-deck-post-thumbs-css */
  /* ⭐v6.594 牌組明細：縮圖／文字切換、縮圖格、大圖檢視（站長 2026-10-23 核准第一期）。
     ・不用媒體查詢（本頁的數量有守衛在釘）：格子用 auto-fill＋minmax 依明細寬度自己排 ——
       明細內容寬 252px（320 寬手機）⇒ 2 欄、322～362px（390／430 寬）⇒ 3 欄、桌機（明細上限 720）⇒ 6 欄（上限 6 欄寫在 minmax 下限）。
     ・顏色一律讀 --ui-*（layout 的淺色＝:root、深色＝data-theme='dark'，所有寬度都有）⇒ 深淺色自動跟著。
     ・卡面完整不裁切（63:88、object-fit: contain）、張數徽章比照牌組編輯器「匯出圖片」（右下黑底白字）。
     ・按鈕至少 44px 高（手機觸控）。 */
  .dpv-bar { display: inline-flex; gap: 0; margin: 0 0 10px; border: 1px solid var(--ui-border, rgba(128,128,128,.35)); border-radius: 10px; overflow: hidden; }
  .dpv-bar button { min-height: 44px; min-width: 88px; padding: 0 14px; border: 0; background: transparent; color: inherit; font: inherit; font-size: .88rem; cursor: pointer; }
  .dpv-bar button + button { border-left: 1px solid var(--ui-border, rgba(128,128,128,.35)); }
  .dpv-bar button.active { background: var(--ui-chip-active-bg, #236447); color: var(--ui-chip-active-text, #fff); font-weight: 600; }
  .dpv-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .dpv-controls .dpv-bar { margin: 0; max-width: 100%; }
  .dpv-controls .dpv-bar button { min-width: 0; padding-inline: clamp(8px, 2.5vw, 14px); white-space: nowrap; }
  .dpv-download { min-height: 44px; }
  .deck-table section h3 { display: flex; align-items: baseline; gap: 8px; }
  .gtotal { font-weight: 400; font-size: .78rem; opacity: .85; font-variant-numeric: tabular-nums; }
  /* >>> v6597-deck-post-subheads：訓練家的小類別標題（物品／寶可夢道具／支援者／競技場）——比大類別小一級、左邊一條細線，顏色讀主題變數（深淺色自動） */
  .deck-table section h4.dpv-subh { display: flex; align-items: baseline; gap: 8px; margin: 8px 0 4px; padding-left: 7px; border-left: 3px solid var(--ui-border, rgba(127,127,127,.45)); font-size: .8rem; font-weight: 600; opacity: .85; }
  .deck-table section h4.dpv-subh:first-of-type { margin-top: 2px; }
  /* <<< v6597-deck-post-subheads */
  .deck-table .dpv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(96px, calc((100% - 40px) / 6)), 1fr)); gap: 10px 8px; }   /* 一列最多 6 張（minmax 下限至少是 1/6 寬）、最少 96px */
  .deck-table .dpv-grid > li { display: block; padding: 0; min-width: 0; }
  .dpv-tile { display: flex; flex-direction: column; align-items: stretch; gap: 3px; width: 100%; min-height: 44px; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: 8px; }
  .dpv-tile:hover .dpv-img { box-shadow: 0 0 0 2px var(--ui-accent, #2f7d57); }
  .dpv-tile:focus-visible { outline: 2px solid var(--ui-accent, #2f7d57); outline-offset: 2px; }
  .dpv-noimg-tile { cursor: default; }
  .dpv-img { position: relative; display: block; width: 100%; aspect-ratio: 63 / 88; border-radius: 6px; overflow: hidden; background: rgba(128,128,128,.14); }
  .dpv-img img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .dpv-cnt { position: absolute; right: 4px; bottom: 4px; min-width: 26px; padding: 2px 6px; border-radius: 6px; background: rgba(0,0,0,.85); color: #fff; font-weight: 700; font-size: .85rem; line-height: 1.3; text-align: center; font-variant-numeric: tabular-nums; pointer-events: none; }
  .dpv-noimg { display: flex; align-items: center; justify-content: center; border: 1px dashed var(--ui-border, rgba(128,128,128,.45)); box-sizing: border-box; }
  .dpv-noimg-txt { font-size: .72rem; opacity: .7; padding: 0 6px; text-align: center; }
  .dpv-nm { font-size: .78rem; line-height: 1.3; overflow-wrap: anywhere; }
  .dpv-sub { font-size: .66rem; opacity: .6; line-height: 1.2; }
  .nm-link { flex: 1; min-width: 0; min-height: 44px; padding: 0; border: 0; background: transparent; color: var(--ui-link, inherit); font: inherit; text-align: left; cursor: pointer; text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 3px; }
  /* 大圖：疊在明細（z-index 60）上面；高度扣掉安全區與資訊列，短螢幕也看得到整張卡與按鈕 */
  .dpz-backdrop {
    position: fixed; inset: 0; z-index: 70; background: rgba(0,0,0,.82);
    display: flex; align-items: flex-start; justify-content: center;   /* ⭐v6.598 同上：放不下時不往上緣外推 */
    padding: calc(var(--safe-top, 0px) + 10px) max(10px, var(--safe-right, 0px)) calc(var(--safe-bottom, 0px) + 10px) max(10px, var(--safe-left, 0px));
  }
  .dpz { display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: min(520px, 100%); width: 100%; max-height: 100%; margin: auto; background: var(--ui-bg-elev, #fff); color: var(--ui-text, inherit); border: 1px solid var(--ui-border, transparent); border-radius: 12px; padding: 10px; box-sizing: border-box; }
  .dpz-img { flex: 0 1 auto; min-height: 0; width: 100%; display: flex; justify-content: center; }
  /* 複審 P2：寬度由「可用高度 × 63/88」推出（不用 width/height:auto＋max-height）⇒ 原圖還在下載時 img 就有尺寸，
     縮圖底圖看得到、視窗不會先塌掉再跳大。先寫 vh 再寫 dvh（iOS 15.4 以前不認 dvh，審查 P3-7）。 */
  .dpz-img img { display: block; height: auto; aspect-ratio: 63 / 88; object-fit: contain; border-radius: 10px; background: center / contain no-repeat;
    width: min(100%, calc((100vh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88));
    width: min(100%, calc((100dvh - var(--safe-top, 0px) - var(--safe-bottom, 0px) - 150px) * 63 / 88)); }
  /* 傳說競技場的左右編號共用橫圖；縮圖、放大原圖與放大時的縮圖底圖都只顯示對應半張。 */
  .dpv-img img[data-stadium-side], .dpz-img img[data-stadium-side] { object-fit: cover; background-size: cover; }
  .dpv-img img[data-stadium-side="0"], .dpz-img img[data-stadium-side="0"] { object-position: left center; background-position: left center; }
  .dpv-img img[data-stadium-side="1"], .dpz-img img[data-stadium-side="1"] { object-position: right center; background-position: right center; }
  .dpz-info { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; gap: 4px 10px; font-size: .88rem; text-align: center; }
  .dpz-name { font-size: .98rem; overflow-wrap: anywhere; }
  .dpz-sub, .dpz-pos { font-size: .76rem; opacity: .7; }
  .dpz-cnt { font-weight: 600; }
  .dpz-nav { display: flex; gap: 8px; width: 100%; }
  .dpz-nav button { flex: 1 1 0; min-height: 44px; padding: 0 8px; border-radius: 8px; border: 1px solid var(--ui-border, rgba(128,128,128,.35)); background: transparent; color: inherit; font: inherit; font-size: .88rem; cursor: pointer; }
  .dpz-nav button:disabled { opacity: .4; cursor: default; }
  .dpz-nav .dpz-close { background: var(--ui-chip-active-bg, #236447); color: var(--ui-chip-active-text, #fff); border-color: var(--ui-chip-active-bg, #236447); font-weight: 600; }
  /* <<< v6594-deck-post-thumbs-css */
  .author-card-trig { position: relative; display: inline-flex; align-items: center; justify-content: center; padding: 0 4px; border-radius: 5px; cursor: pointer; font-size: .78rem; opacity: .88; flex-shrink: 0; }
  .author-card-trig::after { content: ''; position: absolute; inset: -11px -8px; }   /* 可點範圍約 40px，外觀不變 */
  .author-card-trig:hover { background: rgba(128,128,128,.2); opacity: 1; }
  .author-card-btn { padding: 2px 8px; border-radius: 999px; border: 1px solid var(--ui-border, rgba(128,128,128,.35)); background: transparent; color: inherit; font: inherit; font-size: .74rem; cursor: pointer; }
  .author-card-btn:hover { background: rgba(128,128,128,.16); }
  .meta-bar { background: var(--ui-bg-elev, #fff); border: 1px solid var(--ui-border, rgba(128,128,128,.25)); border-radius: 12px; padding: 10px 12px; margin-bottom: 12px; box-shadow: var(--ui-shadow, none); }
  .meta-bar-head { display: flex; align-items: center; margin-bottom: 8px; }
  .meta-bar-title { font-weight: 700; font-size: .9rem; color: var(--ui-text, inherit); }
  .meta-mobile-row { display: none; }
  .meta-select { width: 100%; min-width: 0; min-height: 38px; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--ui-border, rgba(128,128,128,.35)); background: var(--ui-input-bg, var(--ui-bg-sunken, #fff)); color: var(--ui-text, inherit); font: inherit; font-size: .86rem; box-sizing: border-box; }
  .meta-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .meta-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 4px 11px; border-radius: 999px; border: 1px solid var(--ui-border, rgba(128,128,128,.3)); background: var(--ui-bg-sunken, rgba(128,128,128,.08)); color: var(--ui-text, inherit); font: inherit; font-size: .8rem; cursor: pointer; }
  .meta-chip:hover { border-color: var(--ui-accent, #236447); }
  .meta-chip.active { background: var(--ui-chip-active-bg, #236447); color: var(--ui-chip-active-text, #fff); border-color: var(--ui-chip-active-bg, #236447); }
  .meta-arch { font-weight: 600; }
  .meta-wr, .meta-cut, .meta-cnt { font-size: .72rem; opacity: .88; font-variant-numeric: tabular-nums; }
  @media (max-width: 1023px) {
    .meta-bar { padding: 6px 8px; margin-bottom: 10px; }
    .meta-bar-head { display: none; }
    .meta-chips { display: none; }
    .meta-mobile-row { display: flex; }
  }
</style>
