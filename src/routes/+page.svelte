<script lang="ts">
  import { askHardRefresh } from '$lib/hard-refresh-ask';   // ⭐v6.751 全站共用（實際動作仍是 $lib/hard-refresh 的 hardRefreshNow()）
  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）
  import { onMount } from 'svelte';
  import { changelogTitlesOnly } from '$lib/changelog-titles';   // ⭐v6.567 首頁更新記錄只顯示大標題


  import { base } from '$app/paths';
  // v5.971：firebase 改動態 import(見 onMount),讓 firebase chunk 離開首頁關鍵路徑(首屏先畫再連線)。
  import type { User } from 'firebase/auth';
  import type { Unsubscribe } from 'firebase/firestore';
  import { VERSION } from '$lib/version';
  // ⭐ v6.340：首頁**刻意不連 Firestore**（v6.267／v6.271／v6.277 三支效能守衛的量測口徑），
  //   所以這一行用的是**程式內建**的賽季值，不是後台設定值。
  //   ⚠ 站長在後台改賽季之後，其他頁面即時跟上，首頁這行要等下一次版本更新才會變。
  import { DEFAULT_CARD_POLICY } from '$lib/cards/regulation';
  const STD_MARKS_LABEL = DEFAULT_CARD_POLICY.allowedMarks.join(' / ');
  // v6.264 較舊 changelog 條目的補充說明「展開才取得」（純函式抽在 lib，守衛可直接執行）
  import { CHANGELOG_BODIES_FILE, isValidChangelogVer, pickChangelogBody } from '$lib/changelog-lazy';
  // v6.273 首頁 changelog override 的 localStorage TTL 快取（省最大宗 Firestore 讀取）
  // v6.306 靜態檔閘門：changelog.html 檔尾的世代訊號 = 0 ⇒ 連 getDoc 都不發（parseOverrideGen）
  import { loadHomeChangelogOverride, parseOverrideGen } from '$lib/home-changelog-cache';
  import HomeVideo from '$lib/HomeVideo.svelte';    // v6.166 首頁最新影片（lazy facade，點擊前不建 iframe）
  import homeVideoData from '$lib/home-video.json';  // v6.166 建置時寫入的最新影片（見 scripts/fetch-latest-video.mjs）
  // ⭐v6.479 網頁版右欄「錦標賽動態」小卡（免登入摘要端點；抓不到就整張不顯示）
  import { fetchHomeTournSummary, homeTournStatusLabel, homeTournCountLabel, formatHmTW, type HomeTournEvent } from '$lib/home-tourn';

  // v2.53 我的回饋歷史 + admin 回覆顯示
  interface FeedbackHistoryItem {
    id: string;
    content: string;
    createdAt?: { seconds?: number };
    reply?: string;
    repliedAt?: { seconds?: number };
    repliedBy?: string;
    uid?: string;
    deviceId?: string;
  }

  let user = $state<User | null>(null);
  let error = $state<string | null>(null);
  let status = $state('初始化中...');
  let changelogOverride = $state('');  // v5.755 admin 可在後台編輯的首頁更新記錄(Firebase config/homeChangelog);空=用程式內建
  // ⭐v6.567 站長：首頁更新記錄只給玩家看每一版的大標題（摘要與細節收到 admin「📋 更新記錄」分頁）。
  //   資料檔不動（完整內容），只在顯示時轉換；內部維護版本（data-internal）整則不顯示。同一份字串只轉一次。
  let _clvIn = '', _clvOut = '';
  function changelogTitlesView(html: string): string { if (html !== _clvIn) { _clvIn = html; _clvOut = changelogTitlesOnly(html); } return _clvOut; }
  let changelogBuiltin = $state('');   // v5.969 內建 changelog 改由 static/changelog.html 執行時 fetch(移出 bundle,縮小首頁 route node)
  // v6.166 首頁「最新影片」：影片 ID 在**建置時**就由 scripts/fetch-latest-video.mjs
  //   抓 YouTube 頻道 RSS 寫進 src/lib/home-video.json，這裡由 vite 直接編進 bundle。
  //   ⭐所以玩家端：對 YouTube 零 runtime 依賴、零額外請求，而且首繪就決定要不要畫這一區
  //     （不會等 fetch 回來才插進版面把下面的更新記錄往下推 ＝ 零版面跳動）。
  //   ⚠fail-open：抓不到影片時這個 JSON 的 videoId 會是空字串 ⇒ 整區不顯示，首頁其餘照常。
  //   ⚠仍然驗一次 11 碼格式：資料是建置時寫進來的，但不該讓任何來源直接決定 iframe 的網址。
  const homeVideoId = /^[A-Za-z0-9_-]{11}$/.test(homeVideoData.videoId) ? homeVideoData.videoId : '';
  const homeVideoTitle = homeVideoId ? homeVideoData.title : '';

  // ─────────────────── v6.264 較舊條目的補充說明：展開時才取得 ───────────────────
  //   static/changelog.html 只內嵌最新 12 則的內文；更舊的 38 則只留標題，details 上帶 data-ver。
  //   玩家展開其中一則時才 fetch 一次 static/changelog-bodies.html（整份共用，之後不再抓）。
  //   ⚠ toggle 事件**不會冒泡**，所以事件委派必須用**捕獲階段**（addEventListener 第三參數 true）；
  //     掛在 <section> 上而不是 .changelog-list，是因為後者在 {#if} 裡、{@html} 重繪會換掉節點。
  //   ⚠ 失敗時不把 Promise 留在快取（下次展開可重試），也不靜默留白（會顯示可重試的提示）。
  let changelogSectionEl = $state<HTMLElement | null>(null);
  let changelogBodiesPromise: Promise<string> | null = null;
  function loadChangelogBodies(): Promise<string> {
    if (!changelogBodiesPromise) {
      changelogBodiesPromise = fetch(`${base}/${CHANGELOG_BODIES_FILE}?v=${VERSION}`)
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .catch((e) => { changelogBodiesPromise = null; throw e; });
    }
    return changelogBodiesPromise;
  }
  async function onChangelogToggle(ev: Event) {
    const d = ev.target as HTMLElement | null;
    if (!d || d.tagName !== 'DETAILS') return;
    const ver = d.getAttribute('data-ver') || '';
    if (!isValidChangelogVer(ver)) return;               // 最新 12 則與外層折疊沒有 data-ver ⇒ 略過
    if (!(d as HTMLDetailsElement).open) return;         // 收合不必做事
    const st = d.getAttribute('data-body-state');
    if (st === 'loading' || st === 'done') return;
    d.setAttribute('data-body-state', 'loading');
    for (const old of Array.from(d.querySelectorAll('.log-body'))) old.remove(); // 重試時不疊第二塊
    const holder = document.createElement('div');
    holder.className = 'log-body';
    holder.textContent = '補充說明載入中…';
    d.appendChild(holder);
    try {
      const inner = pickChangelogBody(await loadChangelogBodies(), ver);
      if (inner === null) throw new Error('changelog body not found: ' + ver);
      holder.innerHTML = inner;
      d.setAttribute('data-body-state', 'done');
    } catch {
      holder.textContent = '補充說明載入失敗，收合後再展開一次即可重試。';
      d.setAttribute('data-body-state', 'error');        // 不是 done ⇒ 下次展開會再試一次
    }
  }

  // v5.971：firebase 模組於 onMount 動態載入後填入;feedback 相關函式使用它們並以 guard 防未載入。
  let fbMod: typeof import('$lib/firebase') | null = null;
  let fsMod: typeof import('firebase/firestore') | null = null;

  // ⭐v6.479 錦標賽動態：null＝沒抓／抓不到（不顯示）；陣列＝伺服器回的開放中賽事（空陣列也不顯示）
  let homeTourn = $state<HomeTournEvent[] | null>(null);

  onMount(() => {
    // ⭐v6.479 只在網頁版（≥1024px，與 layout／SiteTopBar 同一斷點）抓 ⇒ 手機一發都不多、DOM 也完全不變。
    //   放在首屏畫完之後（setTimeout 0）⇒ 不跟首屏資源搶，也不擋任何東西；失敗一律安靜地不顯示。
    let _tournTimer: ReturnType<typeof setTimeout> | null = null;
    let _tournGone = false;   // 離開首頁後才回來的回應不寫入（Fable 審查建議）
    try {
      if (typeof matchMedia === 'function' && matchMedia('(min-width: 1024px)').matches) {
        _tournTimer = setTimeout(() => { void fetchHomeTournSummary().then((evs) => { if (!_tournGone) homeTourn = evs; }); }, 0);
      }
    } catch { /* matchMedia 不可用 ⇒ 不顯示 */ }
    // v5.969：內建 changelog 改由 static/changelog.html 執行時載入(不再編譯進 bundle,縮小首頁)。override(Firestore)仍優先。
    // v6.100：changelog.html 只留最近 50 則(173KB→33KB)，更早的移到 static/changelog-archive.html。
    //   ⚠ 該檔是靜態片段、用 {@html} 插入，裡面寫不了 svelte 的 {base}；因此連結先寫成
    //   `__BASE__/changelog-archive.html` 佔位，載入時在這裡換成實際 base（GitHub Pages 有子路徑前綴）。
    // v6.306：同一次 fetch 順便解析檔尾的世代訊號 <!-- ptcg-override-gen:N -->（缺訊號／載入失敗 ⇒ 0）。
    //   這個 Promise 決定下面要不要讀 Firestore 的 config/homeChangelog：0 ⇒ 完全不發請求。
    const changelogGen: Promise<number> = fetch(`${base}/changelog.html?v=${VERSION}`)
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => { if (t) changelogBuiltin = t.replaceAll('__BASE__', base); return parseOverrideGen(t); })
      .catch(() => 0);   /* 載入失敗就顯示載入中；訊號視為 0（不讀 Firestore） */

    // v6.264：較舊 changelog 條目的補充說明用捕獲階段委派（toggle 不冒泡）。
    const clSection = changelogSectionEl;
    clSection?.addEventListener('toggle', onChangelogToggle, true);

    // v5.971：firebase 動態載入(首屏先畫、mount 後才連線)。onMount 不可宣告為 async(其回傳值不會被當 teardown)，
    //   故用內層 async IIFE + disposed/unsub 收尾模式，確保 onAuthStateChanged 的退訂在元件卸載時正確執行。
    let unsub: (() => void) | null = null;
    let disposed = false;
    void (async () => {
      const [firebase, authMod, firestore] = await Promise.all([
        import('$lib/firebase'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);
      fbMod = firebase;
      fsMod = firestore;
      const { auth, db } = firebase;
      const { signInAnonymously, onAuthStateChanged } = authMod;
      const { doc, getDoc } = firestore;
      // v5.755：首頁更新記錄可由 admin 後台編輯(Firebase config/homeChangelog,兩站共用);讀到才覆蓋程式內建。
      // v6.273：加 localStorage TTL 快取（6 小時）—— 這份 override 幾乎沒在用（多數時間文件
      //   根本不存在），卻是全站最大宗的 Firestore 讀取（每次首頁載入 1 讀、不分匿名）。
      //   TTL 內直接用快取（含「確認過不存在」的負結果，0 讀）；localStorage 不可用（隱私
      //   模式）→ 照舊每次讀。
      // v6.281：負結果 TTL 6 小時 → 30 天，且快取綁站台版本（版本一變即失效）——
      //   6 小時對「一天來一次」的玩家是零命中。
      // v6.306 ⭐ 靜態檔閘門：改綁 changelog.html 檔尾的世代訊號（取代站台版本）。
      //   訊號 0（現況）⇒ loadHomeChangelogOverride 直接回 null、getDoc 一次都不發——
      //   首訪、匿名、內嵌瀏覽器、爬蟲全部 0 讀，不依賴 localStorage 是否持久。
      //   admin 要啟用 override：把訊號改成非 0（每改一次 override 就 +1）並出一版即全站生效。
      changelogGen.then((gen) => loadHomeChangelogOverride(gen, async () => {
        const snap = await getDoc(doc(db, 'config', 'homeChangelog'));
        if (!snap.exists()) return null;
        const h = snap.data()?.html;
        return typeof h === 'string' && h.trim() ? h : null;
      })).then((h) => {
        // v6.100：後台 override 的內容若也貼了 __BASE__ 佔位（例如複製了封存連結），一併換掉，
        //   否則連結會變成字面 __BASE__/... 而 404。（快取存原始字串，替換一律在這裡做）
        if (h) changelogOverride = h.replaceAll('__BASE__', base);
      }).catch(() => { /* 沒設定/讀取失敗 → 用程式內建 */ });
      const u = onAuthStateChanged(
        auth,
        (usr) => {
          user = usr;
          if (usr) {
            status = '已連線';
          } else {
            status = '正在匿名登入...';
            signInAnonymously(auth).catch((e: Error) => {
              error = e.message;
              status = '登入失敗';
            });
          }
        },
        (e: Error) => {
          error = e.message;
          status = '連線失敗';
        }
      );
      if (disposed) u(); else unsub = u;
    })();
    return () => { _tournGone = true; if (_tournTimer) clearTimeout(_tournTimer); disposed = true; unsub?.(); clSection?.removeEventListener('toggle', onChangelogToggle, true); };
  });

  // 意見回饋相關狀態
  let showFeedbackModal = $state(false);
  let feedbackText = $state('');
  let feedbackSubmitting = $state(false);
  let feedbackStatus = $state<'idle' | 'success' | 'error'>('idle');

  // v2.53 / v2.7 我的回饋歷史
  // ──────────────────────────────────────────────────────────────────────
  // v2.7 (2026-05) 重構：getDocs 一次性 → onSnapshot 即時監聽 + deviceId 雙路徑
  //
  // 過去問題：admin 從後台寫回覆後，玩家端要關閉 modal 重開才能拿到最新資料；
  //   此外匿名玩家若清過 storage / 換 session，uid 改變，舊回饋查不到。
  //
  // 修法：
  //   1) 開啟 modal 時用 onSnapshot 訂閱 (uid==self.uid) 與 (deviceId==localStorage)
  //      兩條 query；admin updateDoc 後 Firestore 會 push 給訂閱者，畫面即時更新。
  //   2) 兩條 query 結果 by id 合併去重（同一筆 doc 會被 deviceId 與 uid 兩路命中）。
  //   3) 關 modal 時 unsubscribe，避免無限保持連線。
  //   4) deviceId 查詢需要 Firestore rules 允許（v2.7 一併放寬：read 條件加上
  //      "deviceId 與 request.auth.token.firebase.identities 中某 deviceId 比對"
  //      ⇒ 簡化做法：採取「auth 用戶可讀任何含 deviceId 的 feedback」，因 deviceId
  //      是長隨機 UUID 不可猜，且 feedback 內容本身屬於玩家提交給管理員，敏感性低）。
  // ══════════════════════════════════════════════════════════════════════
  let myFeedbacks = $state<FeedbackHistoryItem[]>([]);
  let loadingHistory = $state(false);
  let unsubUidQuery: Unsubscribe | null = null;
  let unsubDeviceQuery: Unsubscribe | null = null;
  // 雙路徑結果各自快取，merge 後寫入 myFeedbacks
  let feedbacksByUid = $state<FeedbackHistoryItem[]>([]);
  let feedbacksByDevice = $state<FeedbackHistoryItem[]>([]);

  function mergeFeedbacks() {
    // by id 合併去重；createdAt desc 排序
    const map = new Map<string, FeedbackHistoryItem>();
    for (const f of feedbacksByUid) map.set(f.id, f);
    for (const f of feedbacksByDevice) {
      // 若兩條都有，留下較新（reply 欄位較完整的那一筆）
      const existing = map.get(f.id);
      if (!existing) map.set(f.id, f);
      else {
        // 取 reply / repliedAt 較新的（如有差異）
        const merged = { ...existing, ...f };
        // 若 existing 有 reply 但 f 沒有，保留 existing 的 reply
        if (existing.reply && !f.reply) merged.reply = existing.reply;
        if (existing.repliedAt && !f.repliedAt) merged.repliedAt = existing.repliedAt;
        map.set(f.id, merged);
      }
    }
    const arr = Array.from(map.values());
    arr.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
    myFeedbacks = arr.slice(0, 20);
  }

  function unsubscribeFeedbacks() {
    if (unsubUidQuery) { unsubUidQuery(); unsubUidQuery = null; }
    if (unsubDeviceQuery) { unsubDeviceQuery(); unsubDeviceQuery = null; }
    feedbacksByUid = [];
    feedbacksByDevice = [];
  }

  function subscribeFeedbacks() {
    unsubscribeFeedbacks();
    if (!user || !fbMod || !fsMod) { myFeedbacks = []; return; }
    const { collection, query, where, limit, onSnapshot } = fsMod;
    const { db } = fbMod;
    loadingHistory = true;
    let deviceId = 'unknown';
    try { deviceId = localStorage.getItem('ptcg_device_id') ?? 'unknown'; } catch {}

    // Path 1: 依 uid（已登入或同 anon session）
    try {
      // v2.71：拿掉 orderBy('createdAt', 'desc') 避免需要 Firestore 複合索引
      //   （where + orderBy 需要建索引；玩家 feedback 量少，client-side 排序即可）
      const qUid = query(
        collection(db, 'feedbacks'),
        where('uid', '==', user.uid),
        limit(50),  // 比 20 多撈一些，client-side 取前 20 才不會丟最新
      );
      unsubUidQuery = onSnapshot(qUid,
        (snap) => {
          feedbacksByUid = snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FeedbackHistoryItem,'id'>) }));
          mergeFeedbacks();
          loadingHistory = false;
        },
        (err) => {
          console.error('uid feedback subscription failed:', err);
          loadingHistory = false;
        },
      );
    } catch (err) {
      console.error('Failed to subscribe by uid:', err);
    }

    // Path 2: 依 deviceId（跨匿名 session）— 只有在 deviceId 不是 unknown 才訂
    if (deviceId !== 'unknown') {
      try {
        // v2.71：同上拿掉 orderBy 避免需要複合索引
        const qDev = query(
          collection(db, 'feedbacks'),
          where('deviceId', '==', deviceId),
          limit(50),
        );
        unsubDeviceQuery = onSnapshot(qDev,
          (snap) => {
            feedbacksByDevice = snap.docs.map(d => ({ id: d.id, ...(d.data() as Omit<FeedbackHistoryItem,'id'>) }));
            mergeFeedbacks();
          },
          (err) => {
            // 若 rules 拒絕（暫時未部署 v2.7 rules）會走到這裡 — 沉默 fallback 即可
            console.warn('deviceId feedback subscription not available (rules?):', err);
          },
        );
      } catch (err) {
        console.warn('Failed to subscribe by deviceId:', err);
      }
    }
  }

  // 開 modal 時訂閱；關 modal 時取消訂閱
  $effect(() => {
    if (showFeedbackModal && user) subscribeFeedbacks();
    else if (!showFeedbackModal) unsubscribeFeedbacks();
  });

  function fmtFbTime(t?: { seconds?: number } | null): string {
    if (!t?.seconds) return '?';
    return new Date(t.seconds * 1000).toLocaleString('zh-TW');
  }

  async function submitFeedback() {
    if (!feedbackText.trim() || feedbackSubmitting) return;
    if (!fbMod || !fsMod) { feedbackStatus = 'error'; return; }
    const { collection, addDoc, serverTimestamp } = fsMod;
    const { db } = fbMod;
    feedbackSubmitting = true;
    try {
      // v2.53：附加 deviceId（給 admin 跨 anon session 識別同裝置玩家）
      let deviceId = 'unknown';
      try { deviceId = localStorage.getItem('ptcg_device_id') ?? 'unknown'; } catch {}
      await addDoc(collection(db, 'feedbacks'), {
        content: feedbackText.trim(),
        createdAt: serverTimestamp(),
        uid: user?.uid || 'anonymous',
        userAgent: navigator.userAgent,
        deviceId,
      });
      feedbackStatus = 'success';
      feedbackText = '';
      // v2.7：onSnapshot 會自動帶入剛送出的這筆，不需要手動重載
      setTimeout(() => {
        feedbackStatus = 'idle';
      }, 2000);
    } catch (err) {
      console.error('Failed to submit feedback:', err);
      feedbackStatus = 'error';
    } finally {
      feedbackSubmitting = false;
    }
  }

  // v5.197：強制更新按鈕 — 解套 iOS PWA「加入主畫面」cache 不更新問題
  //   玩家回報 iOS 加入主畫面後 app cache 卡舊版，關 app 重開仍是舊版本。
  // ⭐⭐v6.160：清快取的實際動作**抽到 `$lib/hard-refresh` 成為全站唯一一份**
  //   （錦標賽報到的「版本太舊」提示視窗要按同一顆鈕，兩份實作會漂移）。
  //   本函式只保留「確認對話框 + 按鈕狀態」這層 UI，動作一律委派給 hardRefreshNow()。
  //   ⚠ hardRefreshNow() 內建 2.5 秒逾時保險（v5.909 的「一直卡在更新中…」），這裡不必再包一層。
  let hardRefreshing = $state(false);
  async function hardRefresh() {
    if (hardRefreshing) return;
    hardRefreshing = true;
    try { await askHardRefresh(); } finally { hardRefreshing = false; }   // ⭐v6.751 詢問視窗與動作改用全站共用的一支（每一頁都能更新）
  }
</script>

<main class:hm-has-evt={!!(homeTourn && homeTourn.length > 0)}>
  <!-- ══ v6.044 首頁（單一版面）══════════════════════════════════════════
       v6.042 曾同時提供新舊兩版與切換鈕；Wilson 實測後認為兩版差異不大，
       決定**只保留新版**並移除切換機制（少一套版面就少一份日後的維護與漂移）。
       ⚠更新鈕放在 hero 標題的版本號旁邊—— 它是 iOS PWA 卡在舊版時
         玩家唯一的自救管道，必須一進站在最上面就看得到，不能藏在頁尾。 -->
  <div class="hm-hero">
    <!-- ⭐v6.474 網頁版 hero 的 logo（手機版 display:none，版面不變）。
         ⚠ 刻意用 app.html 載入畫面「同一個 URL」（含 ?v=）⇒ 瀏覽器早就有這張圖，不多發請求、也不增加 SW 預快取。 -->
    <img class="hm-logo" src="{base}/icons/icon-192.png?v=6.183" alt="" width="72" height="72" />
    <div class="hm-hero-text">
      <div class="hm-title-row">
        <h1>PTCG 實體賽事演練</h1>
        <!-- ⭐v6.751（玩家建議）版本號旁邊就是更新；其他頁：網頁版按頂端列的版本號、手機在帳號選單 -->
        <button class="hard-refresh-btn hm-refresh-top" onclick={hardRefresh} disabled={hardRefreshing}
          title="清快取並重新載入網頁（iOS PWA 加入主畫面後若卡舊版，點此可強制更新）">
          <span class="version">v{VERSION}</span>{hardRefreshing ? '⏳ 更新中…' : '🔄更新'}
        </button>
      </div>
      <p class="subtitle">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>
      <p class="tagline">Deck building testing and card database 牌組構築測試與卡牌資料庫</p>
    </div>
  </div>

  <nav class="hm-grid" aria-label="主要功能入口">
    <a class="hm-card hm-card-cards" href="{base}/cards">
      <span class="hm-icon" aria-hidden="true">🃏</span>
      <span class="hm-body">
        <span class="hm-title">卡牌資料庫</span>
        <span class="hm-desc">標準賽 {STD_MARKS_LABEL} 標</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
    <a class="hm-card hm-card-decks" href="{base}/decks">
      <span class="hm-icon" aria-hidden="true">🛠️</span>
      <span class="hm-body">
        <span class="hm-title">牌組編輯器</span>
        <span class="hm-desc">登入後跨裝置同步</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
    <a class="hm-card hm-card-decks" href="{base}/deck-posts">
      <span class="hm-icon" aria-hidden="true">📋</span>
      <span class="hm-body">
        <span class="hm-title">牌組公布欄</span>
        <span class="hm-desc">看別人的牌組，一鍵匯入</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
    <a class="hm-card hm-card-game" href="{base}/game">
      <span class="hm-icon" aria-hidden="true">⚔️</span>
      <span class="hm-body">
        <span class="hm-title">對戰演練</span>
        <span class="hm-desc">牌組實戰測試及規則學習</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
    <a class="hm-card hm-card-ranked" href="{base}/ranked">
      <span class="hm-icon" aria-hidden="true">🎖️</span>
      <span class="hm-body">
        <span class="hm-title">積分賽</span>
        <span class="hm-desc">自動配對，累積積分</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
    <a class="hm-card hm-card-tourn" href="{base}/tournament">
      <span class="hm-icon" aria-hidden="true">🏆</span>
      <span class="hm-body">
        <span class="hm-title">錦標賽</span>
        <span class="hm-desc">瑞士制／淘汰制</span>
      </span>
      <span class="hm-arrow" aria-hidden="true">→</span>
    </a>
  </nav>

  <!-- v2.43 社群連結：LINE 群組 + QR Code -->
  <section class="community-section">
    <h2>💬 玩家社群</h2>
    <p class="community-desc">
      想找對手切磋、討論牌組、回報 bug 或追蹤更新嗎？歡迎加入我們的 LINE 群組！
    </p>
    <div class="community-card">
      <div class="qr-block">
        <img src="{base}/line-group-qr.png" alt="LINE 群組邀請 QR Code" class="qr-image" />
        <span class="qr-caption">掃描 QR Code</span>
      </div>
      <div class="link-block">
        <p class="link-label">或點擊連結直接加入：</p>
        <a class="line-button"
           href="https://line.me/ti/g2/UyxBE5oRISqn-Df0t-pmxgGRiOJ-ewkXgzNlIw?utm_source=invitation&utm_medium=link_copy&utm_campaign=default"
           target="_blank"
           rel="noopener noreferrer">
          <span class="line-icon">LINE</span>
          <span>加入 PTCG 演練群組 →</span>
        </a>
        <p class="community-hint">（免費・隨時可退出・歡迎所有玩家）</p>
      </div>
    </div>
  </section>

  <!-- v6.166 最新影片（站長指定位置：玩家社群 QR Code 之下、版本更新記錄之上）。
       ⚠沒有影片設定時整個元件不渲染，這一段就完全不存在。 -->
  <HomeVideo videoId={homeVideoId} title={homeVideoTitle} />

  <!-- ⭐v6.479 網頁版右欄「錦標賽動態」：只有網頁版才會抓資料，有開放中的賽事才渲染（手機永遠不存在）。 -->
  {#if homeTourn && homeTourn.length > 0}
    <section class="hm-evt" aria-label="錦標賽動態">
      <h2>🏆 錦標賽動態</h2>
      <ul class="hm-evt-list">
        {#each homeTourn as ev, i (i)}
          <li class="hm-evt-item">
            <div class="hm-evt-name">{#if ev.community}<span class="hm-evt-tag">社群</span>{/if}{ev.name}</div>
            <div class="hm-evt-meta">
              <span class="hm-evt-st" class:live={ev.status === 'running'} class:open={ev.status === 'registration' || ev.status === 'checkin'}>{homeTournStatusLabel(ev)}</span>
              <span>{homeTournCountLabel(ev)}</span>
              {#if ev.status === 'registration' && ev.registrationCloseAt}<span>報名至 {formatHmTW(ev.registrationCloseAt)}</span>{/if}
            </div>
          </li>
        {/each}
      </ul>
      <a class="hm-evt-go" href="{base}/tournament">前往錦標賽 →</a>
    </section>
  {/if}

  <section class="changelog-section" bind:this={changelogSectionEl}>
    <details class="changelog-outer">
    <summary><h2>📋 版本更新記錄</h2></summary>
    {#if changelogOverride}<div class="changelog-list">{@html changelogTitlesView(changelogOverride)}</div>
    {:else if changelogBuiltin}<div class="changelog-list">{@html changelogTitlesView(changelogBuiltin)}</div>
    {:else}<div class="changelog-list"><p class="hint">更新記錄載入中…</p></div>{/if}
    </details>
  </section>
  <section class="feedback-section">
    <h2>💬 意見回饋</h2>
    <p>
      發現 Bug 或是對模擬器有任何建議嗎？
      <button class="link-btn" onclick={() => showFeedbackModal = true}>點此提交意見 →</button>
    </p>
  </section>

  {#if showFeedbackModal}
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div use:pageScrollLock class="modal-overlay" onclick={() => { if(!feedbackSubmitting) showFeedbackModal = false; }} role="dialog">
      <div class="modal-content fb-modal" onclick={e => e.stopPropagation()}>
        <h3>💬 意見回饋</h3>

        <!-- v2.53 我的回饋歷史 + admin 回覆 -->
        {#if loadingHistory}
          <div class="fb-history-loading">載入歷史回饋中...</div>
        {:else if myFeedbacks.length > 0}
          <div class="fb-history-section">
            <h4>📋 我的回饋歷史</h4>
            <div class="fb-history-list">
              {#each myFeedbacks as fb (fb.id)}
                <div class="fb-history-item" class:has-reply={!!fb.reply}>
                  <div class="fb-h-meta">
                    <span class="fb-h-time">📅 {fmtFbTime(fb.createdAt)}</span>
                    {#if fb.reply}<span class="fb-h-replied">✓ 已回覆</span>{/if}
                  </div>
                  <div class="fb-h-content">{fb.content}</div>
                  {#if fb.reply}
                    <div class="fb-h-reply">
                      <div class="fb-h-reply-header">
                        <strong>💬 管理員回覆</strong>
                        <span class="fb-h-reply-time">{fmtFbTime(fb.repliedAt)}</span>
                      </div>
                      <div class="fb-h-reply-text">{fb.reply}</div>
                    </div>
                  {/if}
                </div>
              {/each}
            </div>
          </div>
        {/if}

        <!-- 提交新意見 -->
        <div class="fb-new-section">
          <h4>{myFeedbacks.length > 0 ? '✉️ 提交新意見' : '✉️ 提交意見'}</h4>
          {#if feedbackStatus === 'success'}
            <div class="success-msg">✅ 感謝你的回饋！已送出。管理員回覆後可再次開啟此視窗查看。</div>
          {:else}
            <textarea
              bind:value={feedbackText}
              placeholder="請描述你遇到的問題或建議..."
              rows="4"
              disabled={feedbackSubmitting}
            ></textarea>
            {#if feedbackStatus === 'error'}
              <div class="error-msg">❌ 提交失敗，請稍後再試。</div>
            {/if}
            <div class="modal-actions">
              <button class="btn-cancel" onclick={() => showFeedbackModal = false} disabled={feedbackSubmitting}>關閉</button>
              <button class="btn-submit" onclick={submitFeedback} disabled={!feedbackText.trim() || feedbackSubmitting}>
                {feedbackSubmitting ? '送出中...' : '送出'}
              </button>
            </div>
          {/if}
        </div>
      </div>
    </div>
  {/if}

  <footer class="disclaimer">
    <h3 class="disclaimer-title">本站使用須知與免責聲明</h3>
    <p>本網站（以下簡稱「本站」）為非官方、非營利之寶可夢集換式卡牌遊戲（PTCG）愛好者社群交流與規則演練工具。</p>

    <h4 class="disclaimer-section">推廣與教育性質</h4>
    <p>本站建立之初衷，旨在提供台灣及繁體中文圈新手玩家學習實體卡牌的正確規則與對戰流程，並協助實體賽事玩家進行策略模擬，本站積極鼓勵並引導玩家購買官方正版實體卡牌、參與官方認證之實體賽事，共同維護並繁榮台灣 PTCG 實體玩家生態圈。</p>

    <h4 class="disclaimer-section">資料來源聲明</h4>
    <p>本站所使用之卡牌資訊與數據，皆轉載、引用自<a href="https://asia.pokemon-card.com/tw/" target="_blank" rel="noopener noreferrer">寶可夢集換式卡牌遊戲官方主頁「訓練家網站」in 台灣</a>。本站不對其內容進行任何未授權之營利或竄改。</p>

    <h4 class="disclaimer-section">版權與智慧財產權聲明</h4>
    <p>本站所使用之卡牌美術圖面、卡片文字、商標、標誌及遊戲規則等相關數位資產，其智慧財產權、著作權與商標權皆屬於 The Pokémon Company、Nintendo、Creatures Inc.、GAME FREAK 及各該權利人所有，本站不擁有任何上述版權物之所有權，亦無意侵害任何相關權利人之合法權益。</p>

    <h4 class="disclaimer-section">支持官方數位生態系</h4>
    <p>本站作為台灣實體卡牌環境的輔助演練工具，旨在彌補當前跨區域數位推廣之局限，未來若官方於台灣市場正式推出相關系統或應用程式（App），本站將於第一時間立即自主關閉並停止營運。</p>

    <h4 class="disclaimer-section">權利人聯絡管道</h4>
    <p>若版權方或相關權利人認為本站之運作有任何不妥之處，或認為特定內容侵害了您的權益，請隨時 <button class="link-btn" onclick={() => showFeedbackModal = true}>點此提交意見</button> 告知。我們將抱持最高誠意，全力配合進行內容修正、移除或關閉相關功能。</p>
  </footer>
</main>

<style>

  /* v5.199：強制更新按鈕 — 改用淺色低調風，跟首頁淡灰白底搭配 */
  .hard-refresh-row {
    display: flex; align-items: center; gap: .6rem; flex-wrap: wrap;
    margin: .4rem 0 1rem 0;
  }
  .hard-refresh-btn {
    background: #f5f9ff;
    color: #2563eb;
    border: 1px solid #c8d8f0;
    border-radius: 6px;
    padding: .42rem .9rem;
    font-size: .85rem;
    font-weight: 600;
    cursor: pointer;
    transition: background .15s, border-color .15s, color .15s;
  }
  .hard-refresh-btn:hover {
    background: #e8edf5;
    border-color: #3b82f6;
    color: #1d4ed8;
  }
  .hard-refresh-btn:active { transform: scale(0.98); }
  .hard-refresh-btn:disabled { opacity: .55; cursor: wait; }

  .version { font-size: 0.75rem; font-weight: 400; color: #5a5566; font-family: monospace; vertical-align: middle; margin-left: 0.3rem; background: #e8e4ee; padding: 0.1rem 0.4rem; border-radius: 3px; }
  main {
    max-width: 680px;
    margin: calc(2rem + var(--safe-top, 0px)) auto 2rem;
    padding: 0 1.25rem 3rem;
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif;
    line-height: 1.6;
    color: #1a1a1a;
  }
  h1 {
    margin-bottom: 0.1rem;
  }
  /* v4.953：主標下方副標 — 補長尾關鍵字「寶可夢集換式卡牌模擬器」+ 視覺層次 */
  .subtitle {
    font-size: 1.05rem;
    font-weight: 600;
    color: #444;
    margin: 0 0 0.35rem;
    letter-spacing: 0.5px;
  }
  .tagline {
    color: #666;
    margin-top: 0;
  }
  section {
    margin-top: 1.5rem;
    padding: 1rem 1.25rem;
    border: 1px solid #e5e5e5;
    border-radius: 8px;
    background: #fff;
  }
  h2 {
    margin-top: 0;
    font-size: 1.05rem;
    color: #333;
  }
  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.35rem 1rem;
    margin: 0;
  }
  dt {
    color: #888;
    font-weight: 500;
  }
  dd {
    margin: 0;
  }
  .uid {
    font-family: ui-monospace, 'Cascadia Code', monospace;
    font-size: 0.85rem;
    word-break: break-all;
  }
  .error {
    color: #c00;
  }
  ol {
    margin: 0;
    padding-left: 1.5rem;
  }
  li {
    margin-bottom: 0.25rem;
  }
  a {
    color: #0066cc;
    text-decoration: none;
    font-weight: 500;
  }
  a:hover, .link-btn:hover {
    text-decoration: underline;
  }
  .link-btn {
    background: none;
    border: none;
    padding: 0;
    color: #0066cc;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .feedback-section {
    background: #f8fbff;
    border-color: #cce0ff;
  }
  .changelog-section {
    background: #fafafa;
    border-color: #e0e0e0;
  }
  .changelog-outer > summary {
    cursor: pointer;
    list-style: none;
    display: flex;
    align-items: center;
  }
  .changelog-outer > summary::-webkit-details-marker { display: none; }
  .changelog-outer > summary h2 {
    margin: 0;
    user-select: none;
  }
  .changelog-outer > summary h2::before {
    content: "▶ ";
    font-size: 0.75em;
    color: #888;
    margin-right: 0.3em;
  }
  .changelog-outer[open] > summary h2::before {
    content: "▼ ";
  }
  .changelog-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }
  details {
    border: 1px solid #e5e5e5;
    border-radius: 6px;
    background: #fff;
    overflow: hidden;
  }
  details[open] {
    border-color: #c8d8f0;
    background: #f5f9ff;
  }
  summary {
    padding: 0.55rem 0.85rem;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: 500;
    color: #333;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    user-select: none;
    list-style: none;
  }
  summary::-webkit-details-marker { display: none; }
  summary::before {
    content: '\25B6';
    font-size: 0.65rem;
    color: #999;
    transition: transform 0.15s;
    flex-shrink: 0;
  }
  details[open] summary::before {
    transform: rotate(90deg);
  }
  /* ⭐v6.468：「版本更新記錄」外層標題自己有 ▶／▼（見 .changelog-outer > summary h2::before），
     通用的 summary::before 也套上來 ⇒ 原本顯示成「▸ ▶ 📋 版本更新記錄」兩個箭頭。 */
  .changelog-outer > summary::before { content: none; }
  .ver-badge {
    font-family: ui-monospace, 'Cascadia Code', monospace;
    font-size: 0.78rem;
    font-weight: 600;
    background: #e8edf5;
    color: #3a5a8a;
    padding: 0.1rem 0.45rem;
    border-radius: 4px;
    flex-shrink: 0;
  }
  details[open] .ver-badge {
    background: #d0e3fa;
    color: #1a4a8a;
  }
  details ul {
    margin: 0;
    padding: 0.5rem 0.85rem 0.7rem 1.8rem;
    font-size: 0.85rem;
    color: #444;
    line-height: 1.7;
  }
  details li {
    margin-bottom: 0.1rem;
  }

  /* v5.969 fetched changelog(改由 static/changelog.html 以 {@html} 載入,內容無 scoped hash class)→ 用 :global 補樣式,同時修好既有 Firestore override 顯示路徑的樣式缺失。 */
  .changelog-list :global(details) { border: 1px solid #e5e5e5; border-radius: 6px; background: #fff; overflow: hidden; }
  .changelog-list :global(details[open]) { border-color: #c8d8f0; background: #f5f9ff; }
  /* ⚠v6.030：這裡原本是 `display:flex; gap:.5rem`——但 changelog 的 summary 內容是**整段文字**，
     flex 會把裡面每一個 inline 元素（<b>、<br>）與被切開的文字節點都變成獨立的 flex item，
     各自佔一欄、還被塞進 gap 空隙，整條排版就爆掉（v6.028 的 <b> 與 v6.024 的 <br> 中招）。
     改回正常的文字流（block），三角與版本徽章用 inline-block 排在句首即可。 */
  .changelog-list :global(summary) { padding: 0.55rem 0.85rem; cursor: pointer; font-size: 0.9rem; font-weight: 500; color: #333; line-height: 1.65; user-select: none; list-style: none; }
  .changelog-list :global(summary::-webkit-details-marker) { display: none; }
  .changelog-list :global(summary::before) { content: '\25B6'; font-size: 0.65rem; color: #999; transition: transform 0.15s; display: inline-block; width: 0.95em; margin-right: 0.15rem; vertical-align: 0.12em; }
  .changelog-list :global(details[open] summary::before) { transform: rotate(90deg); }
  .changelog-list :global(.ver-badge) { font-family: ui-monospace, 'Cascadia Code', monospace; font-size: 0.78rem; font-weight: 600; background: #e8edf5; color: #3a5a8a; padding: 0.1rem 0.45rem; border-radius: 4px; display: inline-block; margin-right: 0.35rem; vertical-align: 0.05em; }
  .changelog-list :global(details[open] .ver-badge) { background: #d0e3fa; color: #1a4a8a; }
  /* ⚠v6.133：`.log-body`（v6.129 起用來放「展開才看到的補充說明」）**當初漏了這條規則** →
     changelog.html 是用 {@html} 載入的，Svelte 的 scoped 樣式對它無效，**沒寫 :global() 就等於沒樣式**，
     於是它吃瀏覽器預設的 1rem（16px），比 summary 的 0.9rem 明顯大一截，四則新紀錄的字都爆掉。
     ⇒ 新增 `test-changelog-html-classes-have-global-css` 守衛：changelog.html／archive 用到的每個
     class 都必須在這裡有對應的 :global() 規則，不能再靠人記得。 */
  .changelog-list :global(.log-body) { padding: 0 0.85rem 0.7rem 1.95rem; font-size: 0.85rem; color: #555; line-height: 1.7; }
  /* ⭐v6.567 玩家端每一則只剩「版本＋大標題」（changelog-titles.ts 轉出來的 .log-item），不可展開。 */
  .changelog-list :global(.log-item) { border: 1px solid #e5e5e5; border-radius: 6px; background: #fff; padding: 0.55rem 0.85rem; font-size: 0.9rem; font-weight: 500; color: #333; line-height: 1.65; overflow-wrap: anywhere; }
  /* 同一個缺陷的第二例（守衛一寫完就抓到）：「查看更早的更新紀錄」連結也沒有 :global 規則。 */
  .changelog-list :global(.changelog-archive-link) { display: block; text-align: center; padding: 0.6rem; font-size: 0.85rem; color: #3a5a8a; text-decoration: none; }
  .changelog-list :global(.changelog-archive-link:hover) { text-decoration: underline; }
  .changelog-list :global(details ul) { margin: 0; padding: 0.5rem 0.85rem 0.7rem 1.8rem; font-size: 0.85rem; color: #444; line-height: 1.7; }
  .changelog-list :global(details li) { margin-bottom: 0.1rem; }

  .hint {
    color: #888;
    font-size: 0.85rem;
    margin-left: 0.5rem;
  }
  .disclaimer {
    margin-top: 2.5rem;
    padding: 1.25rem 1.5rem;
    border-top: 1px solid #ddd;
    font-size: 0.8rem;
    line-height: 1.7;
    color: #666;   /* ⭐v6.468 #888 對 #f4f4f6 對比只有 3.2（小字要 4.5 以上） */
  }
  .disclaimer p {
    margin: 0.3rem 0;
  }
  .disclaimer-title {
    font-size: 1rem;
    font-weight: 700;
    color: #555;
    margin: 0 0 0.6rem;
    padding-bottom: 0.4rem;
    border-bottom: 1px dashed #ccc;
  }
  .disclaimer-section {
    font-size: 0.88rem;
    font-weight: 600;
    color: #666;
    margin: 0.85rem 0 0.25rem;
  }
  .disclaimer a {
    color: #0066cc;
    font-weight: 500;
    font-size: 0.8rem;
  }

  /* Modal */
  .modal-overlay {
    position: fixed;
    top: 0; left: 0; right: 0; bottom: 0;
    background: rgba(0,0,0,0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 1rem;
  }
  .modal-content {
    background: #fff;
    border-radius: 12px;
    padding: 1.5rem;
    width: 100%;
    max-width: 500px;
    box-shadow: 0 10px 25px rgba(0,0,0,0.2);
  }
  .modal-content h3 {
    margin-top: 0;
    margin-bottom: 1rem;
  }
  textarea {
    width: 100%;
    box-sizing: border-box;
    padding: 0.75rem;
    border: 1px solid #ccc;
    border-radius: 6px;
    font-family: inherit;
    resize: vertical;
    margin-bottom: 1rem;
  }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
  }
  .modal-actions button {
    padding: 0.5rem 1.25rem;
    border-radius: 6px;
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
  .btn-cancel {
    background: #f0f0f0;
    border: 1px solid #ccc;
    color: #333;
  }
  .btn-submit {
    background: #0066cc;
    border: 1px solid #005bb5;
    color: white;
  }
  .btn-submit:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .success-msg {
    color: #2c7a3c;
    background: #e6f6e6;
    padding: 1rem;
    border-radius: 6px;
    text-align: center;
    font-weight: 500;
  }
  .error-msg {
    color: #c00;
    margin-bottom: 1rem;
    font-size: 0.9rem;
  }

  /* v2.53 意見回饋 modal 歷史顯示 */
  :global(.fb-modal) {
    max-width: 600px !important;
    max-height: 85vh;
    overflow-y: auto;
  }
  .fb-history-loading {
    color: #888;
    font-size: 0.86rem;
    padding: 0.5rem 0;
  }
  .fb-history-section {
    margin: 0.8rem 0 1.2rem 0;
    padding-bottom: 0.8rem;
    border-bottom: 1px dashed #ccc;
  }
  .fb-history-section h4 {
    margin: 0 0 0.5rem 0;
    font-size: 0.95rem;
    color: #2c4a6a;
  }
  .fb-history-list {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    max-height: 300px;
    overflow-y: auto;
    padding-right: 4px;
  }
  .fb-history-item {
    background: #f7f7fa;
    border: 1px solid #d8d8e0;
    border-radius: 6px;
    padding: 0.6rem 0.8rem;
  }
  .fb-history-item.has-reply {
    border-left: 3px solid #06C755;
  }
  .fb-h-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.74rem;
    color: #666;
    margin-bottom: 0.3rem;
  }
  .fb-h-replied {
    background: #06C755;
    color: #fff;
    padding: 0.1rem 0.4rem;
    border-radius: 3px;
    font-weight: 600;
  }
  .fb-h-content {
    white-space: pre-wrap;
    font-size: 0.88rem;
    line-height: 1.5;
    color: #1a1a1a;
  }
  .fb-h-reply {
    margin-top: 0.5rem;
    padding: 0.5rem 0.7rem;
    background: #e8f5e8;
    border-radius: 4px;
    border-left: 3px solid #06C755;
  }
  .fb-h-reply-header {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 0.78rem;
    color: #2c4a2c;
    margin-bottom: 0.25rem;
  }
  .fb-h-reply-time { color: #5a7a5a; font-weight: normal; }
  .fb-h-reply-text {
    white-space: pre-wrap;
    font-size: 0.86rem;
    color: #1a3a1a;
  }
  .fb-new-section h4 {
    margin: 0 0 0.5rem 0;
    font-size: 0.95rem;
    color: #2c4a6a;
  }

  /* v2.43 玩家社群區塊 */
  .community-section {
    background: linear-gradient(135deg, #f0f9f0 0%, #e8f5e8 100%);
    border: 1px solid #c8e6c8;
    border-radius: 10px;
    padding: 1.25rem 1.5rem;
    margin-top: 1.5rem;
  }
  .community-section h2 {
    margin-top: 0;
  }
  .community-desc {
    margin: 0 0 1rem 0;
    color: #2c4a2c;
    font-size: 0.95rem;
  }
  .community-card {
    display: flex;
    gap: 1.5rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .qr-block {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.4rem;
    background: #fff;
    padding: 0.75rem;
    border-radius: 8px;
    box-shadow: 0 2px 6px rgba(0,0,0,0.08);
  }
  .qr-image {
    width: 140px;
    height: 140px;
    display: block;
    image-rendering: pixelated;
  }
  .qr-caption {
    font-size: 0.78rem;
    color: #555;
  }
  .link-block {
    flex: 1;
    min-width: 200px;
  }
  .link-label {
    margin: 0 0 0.6rem 0;
    color: #2c4a2c;
    font-size: 0.95rem;
  }
  .line-button {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    background: #06C755;
    color: #fff !important;
    padding: 0.7rem 1.2rem;
    border-radius: 8px;
    text-decoration: none;
    font-weight: 600;
    font-size: 1rem;
    transition: background 0.15s, transform 0.1s;
    box-shadow: 0 2px 6px rgba(6,199,85,0.25);
  }
  .line-button:hover {
    background: #05a847;
    transform: translateY(-1px);
  }
  .line-icon {
    background: #fff;
    color: #06C755;
    font-weight: 800;
    font-size: 0.78rem;
    padding: 0.15rem 0.45rem;
    border-radius: 4px;
    letter-spacing: 0.05em;
  }
  .community-hint {
    margin: 0.6rem 0 0 0;
    font-size: 0.78rem;
    color: #5a7a5a;
  }
  @media (max-width: 480px) {
    .community-card {
      justify-content: center;
    }
    .link-block {
      text-align: center;
    }
  }
  /* ══ v6.042 新版首頁（modern）══════════════════════════════════════════
     舊版樣式一律未動；以下皆為 .hm- 前綴的新增規則，切回舊版時完全不生效。
     ⚠不新增任何圖片資源 —— 首頁的 SW precache 體積曾經是白屏事故的根因
       （v5.966，82MB→9MB），所以視覺一律用 CSS 漸層與既有 emoji 做。 */
  .hm-hero {
    display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem;
    padding: 1.6rem 1.4rem 1.4rem; margin-bottom: 1.4rem; border-radius: 14px;
    background: linear-gradient(135deg, #fdf2f2 0%, #f4f7fb 55%, #f2f9f4 100%);
    border: 1px solid #eceff3;
  }
  /* ⚠hero 內是「文字容器」，本身不設 flex —— v6.030 首頁 changelog 爆版就是
     因為裝整段文字的容器設了 display:flex，內含的 b 標籤與文字各自成為 flex item。 */
  .hm-hero-text { min-width: 0; }
  .hm-hero-text h1 { margin: 0 0 .4rem; font-size: 1.7rem; line-height: 1.25; }
  .hm-hero-text .subtitle { margin: 0 0 .3rem; }
  .hm-hero-text .tagline { margin: 0; }

  /* 更新鈕在版本號旁邊（放不下就換到下一行）：玩家一進站在最上面就按得到 */
  .hm-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .5rem; margin-bottom: .4rem; }
  .hm-title-row h1 { margin-bottom: 0; }
  .hm-refresh-top { flex-shrink: 0; white-space: nowrap; display: inline-flex; align-items: center; }
  /* 版本號與更新是同一顆按鈕：裡面的版本號不再另畫底色，手機才放得進標題同一行 */
  .hm-title-row .hm-refresh-top { padding: .25rem .5rem; font-size: .78rem; gap: .3rem; }
  @media (max-width: 1023px) { .hm-title-row .hm-refresh-top { min-height: 40px; } }
  .hm-title-row .hm-refresh-top .version { margin: 0; padding: 0; border: 0; background: none; font-size: .74rem; }

  .hm-grid {
    margin-top: 0;
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: .9rem; margin-bottom: 1.4rem;
  }
  /* ⭐整張卡都是連結（舊版只有一行文字可點，觸控命中面積太小） */
  .hm-card {
    display: flex; align-items: center; gap: .9rem;
    padding: 1.05rem 1.1rem; border-radius: 12px; text-decoration: none;
    background: #fff; border: 1px solid #e6e9ee;
    box-shadow: 0 1px 2px rgba(16, 24, 40, .04);
    transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease;
  }
  .hm-card:hover {
    transform: translateY(-2px); border-color: #d3dae4;
    box-shadow: 0 6px 18px rgba(16, 24, 40, .10);
  }
  .hm-card:active { transform: translateY(0); }
  .hm-icon {
    flex-shrink: 0; width: 46px; height: 46px; border-radius: 11px;
    display: flex; align-items: center; justify-content: center; font-size: 1.45rem;
  }
  .hm-body { display: flex; flex-direction: column; gap: .18rem; min-width: 0; }
  .hm-title { font-size: 1.02rem; font-weight: 700; color: #1f2733; }
  .hm-desc  { font-size: .82rem; color: #6b7683; line-height: 1.5; }
  .hm-arrow { margin-left: auto; font-size: 1.1rem; color: #aab4c0; transition: transform .16s, color .16s; }
  .hm-card:hover .hm-arrow { transform: translateX(3px); color: #5b6673; }

  /* 四個入口各給一個低飽和主題色，建立可辨識性（不是裝飾，是讓玩家用顏色記位置） */
  .hm-card-cards .hm-icon { background: #eaf2fe; }
  .hm-card-decks .hm-icon { background: #eaf7ee; }
  .hm-card-game  .hm-icon { background: #fdeeec; }
  .hm-card-ranked .hm-icon { background: #f1ecfd; }
  .hm-card-tourn .hm-icon { background: #fdf4e3; }


  /* ⭐響應式：桌機與手機的差異純粹是排版（幾欄、多大），行為完全相同，
     所以用 media query 而不是拆兩套元件。
     ⚠專案規矩「禁用 @media 當手機開關」指的是**對戰頁**——那裡手機與桌機是兩套
       不同的互動模型（拖曳／面板／手勢），必須拆元件。導覽層沒有行為差異。 */
  @media (max-width: 720px) {
    .hm-hero { flex-direction: column; gap: .8rem; padding: 1.2rem 1rem 1.1rem; }
    .hm-hero-text h1 { font-size: 1.35rem; }
    .hm-grid { grid-template-columns: 1fr; gap: .7rem; }
    /* 手機改橫式列，整列可點；高度足夠拇指點擊 */
    .hm-card { min-height: 76px; padding: .9rem 1rem; }
    .hm-icon { width: 42px; height: 42px; font-size: 1.3rem; }
    .hm-title { font-size: .98rem; }
    .hm-desc { font-size: .78rem; }
    /* >>> v6497-mobile-home-grid */
    /* ⭐v6.497 手機首頁（站長手機清單第 7 項：首頁很長、五張功能卡約兩個螢幕）：
       功能卡改兩欄小方塊（圖示＋標題＋一行說明），最後一張（第 5 張）橫跨兩欄；箭頭在小方塊裡省略。 */
    .hm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .6rem; }
    .hm-card { flex-direction: column; align-items: flex-start; gap: .45rem; min-height: 0; padding: .8rem .85rem; }
    .hm-card:last-child:nth-child(odd) { grid-column: 1 / -1; flex-direction: row; align-items: center; }
    .hm-arrow { display: none; }
    .hm-icon { width: 38px; height: 38px; font-size: 1.2rem; }
    .hm-desc { font-size: .74rem; line-height: 1.4; }
    /* <<< v6497-mobile-home-grid */
    /* >>> v6497-mobile-tap */
    /* ⭐v6.497 手機觸控目標（站長手機清單第 5 項：連結約 17px 高）——至少 40px 高；
       行內連結用 padding＋等量負 margin 放大可點範圍、版面不動。 */
    .hard-refresh-btn { min-height: 40px; }
    .link-btn { padding: 10px 4px; margin: -10px -4px; }
    .changelog-list :global(.changelog-archive-link a) { display: inline-block; padding: 10px 6px; margin: -10px -6px; }
    /* <<< v6497-mobile-tap */
  }

  /* hero 的 logo：手機與平板不顯示（版面不變），網頁版才出現。 */
  .hm-logo { display: none; }

  /* ══ v6.474 網頁版（≥1024px）首頁：兩欄＋淺色／深色主題 ══════════════════════════
     站長：「網頁版為了迎合手機版而顯得簡陋」⇒ 只在 min-width:1024px 生效，手機版一個像素都不變。
     色票是 layout 的 --ui-*（淺色＝:root、深色＝html[data-theme='dark']），這裡不寫死顏色。
     版面（Fable 5.1 規劃、我實作時修正）：
       ┌──────── hero（logo＋標題＋強制更新鈕）────────┐
       │ 功能入口（3＋2 格）          │ 最新影片          │
       │ 玩家社群（QR 與按鈕橫排）     │ 意見回饋（跨兩列） │
       │ 版本更新記錄                  │                   │
       └──────────── 免責聲明 ─────────────────────────┘
     ⚠ 用 grid-template-areas 擺位置、**不改 DOM 順序** ⇒ 手機版的區塊順序不變（DOM 順序就是手機順序）。
     ⚠ 欄寬用 minmax(0,1fr)：grid item 預設 min-width:auto，changelog 長行會把欄撐爆。
     ⚠ grid 只裝「整張區塊卡片」；裝整段文字的容器（changelog 的 details／summary）維持 block（v6.030 爆版教訓）。 */
  /* ⭐v6.479 錦標賽動態卡：手機不顯示（手機也不會去抓資料；這條只防「網頁版抓到後把視窗縮窄」） */
  .hm-evt { display: none; }
  @media (min-width: 1024px) {
    main {
      max-width: 1200px;
      margin: 28px auto 0;
      padding: 0 24px 48px;
      color: var(--ui-text);
      display: grid;
      grid-template-columns: minmax(0, 1fr) 360px;
      grid-template-areas:
        'hero hero'
        'nav  vid'
        'comm fb'
        'log  fb'
        'foot foot';
      grid-template-rows: auto auto auto 1fr auto;
      column-gap: 24px;
      row-gap: 24px;
      align-items: start;
    }
    .hm-hero { grid-area: hero; }
    .hm-grid { grid-area: nav; align-self: stretch; }
    main > :global(.hv-section) { grid-area: vid; }
    .community-section { grid-area: comm; }
    .changelog-section { grid-area: log; }
    .feedback-section { grid-area: fb; }
    .disclaimer { grid-area: foot; }
    /* ⭐v6.479 有錦標賽動態卡時：右欄改成「影片 → 錦標賽動態 → 意見回饋」。
       錦標賽卡跨「社群＋紀錄上半」兩列、紀錄跨兩列 ⇒ 左欄社群與紀錄之間不會因為右欄比較高而空出一截。 */
    main.hm-has-evt {
      grid-template-areas:
        'hero hero'
        'nav  vid'
        'comm evt'
        'log  evt'
        'log  fb'
        'foot foot';
      grid-template-rows: auto auto auto auto 1fr auto;
    }
    .hm-evt { display: block; grid-area: evt; }
    .hm-evt h2 { margin: 0 0 12px; }
    .hm-evt-list { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; gap: 10px; }
    .hm-evt-item { padding: 10px 12px; border-radius: 10px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); }
    .hm-evt-name { font-weight: 700; color: var(--ui-text); line-height: 1.4; overflow-wrap: anywhere; }
    .hm-evt-tag { display: inline-block; margin-right: 6px; padding: 0 6px; border-radius: 6px; font-size: 0.72rem; font-weight: 700; vertical-align: 1px; background: var(--ui-accent-soft); color: var(--ui-link); }
    .hm-evt-meta { margin-top: 4px; display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 0.85rem; color: var(--ui-text-muted); }
    .hm-evt-st { font-weight: 700; color: var(--ui-text); }
    .hm-evt-st.live { color: #d9433a; }
    .hm-evt-st.open { color: var(--ui-link); }
    .hm-evt-go { font-weight: 700; text-decoration: none; }
    .hm-evt-go:hover { text-decoration: underline; }

    /* 區塊卡片通則 */
    /* ⚠ 要把有自己底色的區塊（社群＝淡綠、回饋＝淡藍、紀錄＝淡灰）一起列出來：
       base 規則是 class 選擇器，只寫 section（型別選擇器）權重比較低、蓋不掉。 */
    section, .community-section, .changelog-section, .feedback-section, main > :global(.hv-section) {
      margin: 0;
      padding: 20px 22px;
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      border-radius: 14px;
      box-shadow: var(--ui-shadow);
    }
    h2 { font-size: 1.05rem; color: var(--ui-text); }
    a, .link-btn { color: var(--ui-link); }

    /* ── hero ── */
    .hm-hero {
      align-items: center;
      gap: 22px;
      margin: 0;
      padding: 28px 32px;
      border-radius: 18px;
      background: var(--ui-hero-bg);
      border: 1px solid var(--ui-border);
      box-shadow: var(--ui-shadow);
      position: relative;
      overflow: hidden;
    }
    /* 屬性色環的 18 色細線（與頂端列同一組顏色），壓在 hero 下緣 */
    .hm-hero::after {
      content: '';
      position: absolute;
      left: 0; right: 0; bottom: 0;
      height: 3px;
      background: linear-gradient(90deg, #7AC74C, #EE8130, #6390F0, #F7D02C, #A33EA1, #A8B820, #C22E28, #705746, #B7B7CE, #F95587, #A98FF3, #6F35FC, #E2BF65, #96D9D6, #735797, #B6A136, #A6B91A, #A8A77A);
      opacity: 0.9;
    }
    .hm-logo {
      display: block;
      width: 72px; height: 72px;
      border-radius: 18px;
      flex-shrink: 0;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
    }
    .hm-hero-text { flex: 1; }
    .hm-refresh-top { display: none; }   /* ⭐v6.751（站長）網頁版的更新鈕在最上方標題列的版本號旁邊（每一頁都有）⇒ 首頁不重複放；手機沒有標題列，照舊在這裡 */
    .hm-hero-text h1 { font-size: 1.9rem; color: var(--ui-text); letter-spacing: 0.5px; }
    .subtitle { color: var(--ui-text); opacity: 0.88; }
    .tagline { color: var(--ui-text-muted); }
    .version {
      background: var(--ui-accent-soft);
      color: var(--ui-link);
      border: 1px solid var(--ui-border);
      border-radius: 999px;
      padding: 0.1rem 0.55rem;
    }
    .hard-refresh-btn {
      background: var(--ui-bg-elev);
      color: var(--ui-text);
      border: 1px solid var(--ui-border);
      border-radius: 10px;
      padding: 0.55rem 1rem;
    }
    .hard-refresh-btn:hover {
      background: var(--ui-accent-soft);
      border-color: var(--ui-accent);
      color: var(--ui-text);
    }

    /* ── 功能入口：上排三格（卡牌／牌組／公布欄）、下排三格主要動作（對戰／積分賽／錦標賽；⭐v6.751 加上積分賽，六格同寬） ── */
    .hm-grid {
      margin: 0;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-auto-rows: 1fr;
      gap: 16px;
    }
    /* 直式（圖示在上、箭頭在右上）：欄寬只有約 250px，橫排會把說明擠成三行 */
    .hm-card {
      position: relative;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-start;
      gap: 12px;
    }
    .hm-arrow { position: absolute; top: 18px; right: 18px; margin: 0; }
    .hm-card {
      padding: 18px 18px;
      border-radius: 14px;
      background: var(--ui-bg-elev);
      border: 1px solid var(--ui-border);
      box-shadow: var(--ui-shadow);
      transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
    }
    .hm-card:hover {
      transform: translateY(-2px);
      border-color: var(--ui-accent);
      box-shadow: var(--ui-shadow-hover);
      text-decoration: none;
    }
    .hm-title { color: var(--ui-text); font-size: 1.05rem; }
    .hm-desc { color: var(--ui-text-muted); }
    .hm-arrow { color: var(--ui-text-muted); }
    .hm-card:hover .hm-arrow { color: var(--ui-accent); }
    .hm-card-cards .hm-icon, .hm-card-decks .hm-icon { background: var(--ui-accent-soft); }
    /* 對戰／積分賽／錦標賽＝主要動作：淡綠（淺色主題）／深綠（深色主題）的漸層卡＋綠框，比上排三格醒目。
       ⭐v6.475（站長：「對戰演練和錦標賽在淺色主題還是深綠色的」）⇒ 顏色全部讀 --ui-cta-*，跟著主題變。 */
    .hm-card-game, .hm-card-ranked, .hm-card-tourn {
      background: var(--ui-cta-bg);
      border-color: var(--ui-cta-border);
    }
    .hm-card-game .hm-title, .hm-card-ranked .hm-title, .hm-card-tourn .hm-title { color: var(--ui-cta-text); font-size: 1.15rem; }
    .hm-card-game .hm-desc, .hm-card-ranked .hm-desc, .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }
    .hm-card-game .hm-arrow, .hm-card-ranked .hm-arrow, .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }
    .hm-card-game:hover .hm-arrow, .hm-card-ranked:hover .hm-arrow, .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }
    .hm-card-game .hm-icon, .hm-card-ranked .hm-icon, .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }
    .hm-card-game:hover, .hm-card-ranked:hover, .hm-card-tourn:hover { border-color: var(--ui-accent); }
    .hm-card:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }

    /* ── 最新影片（HomeVideo 元件；從這裡用 :global 改外觀，元件本身不動） ── */
    main > :global(.hv-section) :global(.hv-title) { color: var(--ui-text); }
    main > :global(.hv-section) :global(.hv-hint) { color: var(--ui-text-muted); }
    main > :global(.hv-section) :global(.hv-hint a) { color: var(--ui-link); }

    /* ── 玩家社群（左欄，寬度夠 ⇒ QR 與按鈕維持橫排）── */
    .community-desc, .link-label { color: var(--ui-text); }
    .community-hint { color: var(--ui-text-muted); }
    .qr-block { background: #fff; }              /* ⚠ 深色主題 QR 底也必須是白的，否則掃不到 */
    .qr-caption { color: #555; }

    /* ── 版本更新記錄 ── */
    .changelog-outer > summary h2::before { color: var(--ui-text-muted); }
    details { background: var(--ui-bg-elev); border-color: var(--ui-border); }
    details[open] { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
    summary { color: var(--ui-text); }
    summary::before { color: var(--ui-text-muted); }
    .changelog-outer { border: 0; background: transparent; }
    .changelog-outer[open] { background: transparent; }
    .changelog-list :global(details) { background: var(--ui-bg-elev); border-color: var(--ui-border); overflow-wrap: anywhere; }
    .changelog-list :global(details[open]) { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
    .changelog-list :global(summary) { color: var(--ui-text); }
    .changelog-list :global(summary::before) { color: var(--ui-text-muted); }
    .changelog-list :global(.ver-badge) { background: var(--ui-bg-sunken); color: var(--ui-link); }
    .changelog-list :global(details[open] .ver-badge) { background: var(--ui-bg-elev); color: var(--ui-link); }
    .changelog-list :global(details ul) { color: var(--ui-text); }
    .changelog-list :global(.log-body) { color: var(--ui-text-muted); }
    .changelog-list :global(.log-item) { background: var(--ui-bg-elev); border-color: var(--ui-border); color: var(--ui-text); }
    .changelog-list :global(.changelog-archive-link) { color: var(--ui-link); }
    .hint { color: var(--ui-text-muted); }

    /* ── 免責聲明 ── */
    .disclaimer {
      margin: 24px 0 0;
      padding: 24px 4px 0;
      border-top: 1px solid var(--ui-border);
      color: var(--ui-text-muted);
    }
    .disclaimer-title { color: var(--ui-text); border-bottom-color: var(--ui-border); }
    .disclaimer-section { color: var(--ui-text); opacity: 0.85; }
    .disclaimer a { color: var(--ui-link); }
  }
  @media (min-width: 1024px) and (prefers-reduced-motion: reduce) {
    .hm-card, .hm-card:hover, .hm-arrow { transition: none; transform: none; }
  }
  /* >>> v6498-mobile-dark */
  /* ⭐v6.504 全站版面統一（站長選「以電腦版現有綠色系為基準」）：本區塊的條件從「手機＋深色」放寬成「手機（不分深淺）」，
     前綴 :global(html:not([data-ui-wide])) ⇒ 手機淺色也改讀同一套 --ui-* 色票，與網頁版淺色一致。下方 v6.498 的原說明保留作歷史紀錄。 */
  /* ⭐v6.498 手機／平板深色主題（站長手機清單第 6 項：深色主題原本只有網頁版 ≥1024px）。
     ・條件：<html data-theme='dark'> 且不是網頁版（沒有 data-ui-wide）⇒ 手機淺色（預設）一個像素都不變，網頁版也不變。
     ・內容：本頁網頁版主題區塊（min-width:1024px）裡「只跟顏色有關」的宣告，原樣換成上面的條件（線寬、版面、尺寸一律不帶）；
       框線簡寫只取顏色（border-color），不會替手機版多出原本沒有的框。顏色讀 layout 的 --ui-* 深色色票。
     ・不用 @media（本頁的 @media 數量／桌機 CSS 指紋有守衛在釘）。 */
  :global(html:not([data-ui-wide])) main { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hm-evt-item { background: var(--ui-bg-sunken); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .hm-evt-name { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hm-evt-tag { background: var(--ui-accent-soft); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .hm-evt-meta { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .hm-evt-st { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hm-evt-st.live { color: #d9433a; }
  :global(html:not([data-ui-wide])) .hm-evt-st.open { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) section,
  :global(html:not([data-ui-wide])) .community-section,
  :global(html:not([data-ui-wide])) .changelog-section,
  :global(html:not([data-ui-wide])) .feedback-section,
  :global(html:not([data-ui-wide])) main > :global(.hv-section) { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) h2 { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) a,
  :global(html:not([data-ui-wide])) .link-btn { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .hm-hero { background: var(--ui-hero-bg); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .hm-hero::after { background: linear-gradient(90deg, #7AC74C, #EE8130, #6390F0, #F7D02C, #A33EA1, #A8B820, #C22E28, #705746, #B7B7CE, #F95587, #A98FF3, #6F35FC, #E2BF65, #96D9D6, #735797, #B6A136, #A6B91A, #A8A77A); }
  :global(html:not([data-ui-wide])) .hm-logo { box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18); }
  :global(html:not([data-ui-wide])) .hm-hero-text h1 { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .subtitle { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .tagline { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .version { background: var(--ui-accent-soft); color: var(--ui-link); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .hard-refresh-btn { background: var(--ui-bg-elev); color: var(--ui-text); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .hard-refresh-btn:hover { background: var(--ui-accent-soft); border-color: var(--ui-accent); color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hm-card { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }
  :global(html:not([data-ui-wide])) .hm-card:hover { border-color: var(--ui-accent); box-shadow: var(--ui-shadow-hover); }
  :global(html:not([data-ui-wide])) .hm-title { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .hm-desc { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .hm-arrow { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .hm-card:hover .hm-arrow { color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .hm-card-cards .hm-icon,
  :global(html:not([data-ui-wide])) .hm-card-decks .hm-icon { background: var(--ui-accent-soft); }
  :global(html:not([data-ui-wide])) .hm-card-game,
  :global(html:not([data-ui-wide])) .hm-card-ranked,
  :global(html:not([data-ui-wide])) .hm-card-tourn { background: var(--ui-cta-bg); border-color: var(--ui-cta-border); }
  :global(html:not([data-ui-wide])) .hm-card-game .hm-title,
  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-title,
  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-title { color: var(--ui-cta-text); }
  :global(html:not([data-ui-wide])) .hm-card-game .hm-desc,
  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-desc,
  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }
  :global(html:not([data-ui-wide])) .hm-card-game .hm-arrow,
  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-arrow,
  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }
  :global(html:not([data-ui-wide])) .hm-card-game:hover .hm-arrow,
  :global(html:not([data-ui-wide])) .hm-card-ranked:hover .hm-arrow,
  :global(html:not([data-ui-wide])) .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .hm-card-game .hm-icon,
  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-icon,
  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }
  :global(html:not([data-ui-wide])) .hm-card-game:hover,
  :global(html:not([data-ui-wide])) .hm-card-ranked:hover,
  :global(html:not([data-ui-wide])) .hm-card-tourn:hover { border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) main > :global(.hv-section) :global(.hv-title) { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) main > :global(.hv-section) :global(.hv-hint) { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) main > :global(.hv-section) :global(.hv-hint a) { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .community-desc,
  :global(html:not([data-ui-wide])) .link-label { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .community-hint { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .qr-block { background: #fff; }
  :global(html:not([data-ui-wide])) .qr-caption { color: #555; }
  :global(html:not([data-ui-wide])) .changelog-outer > summary h2::before { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) details { background: var(--ui-bg-elev); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) details[open] { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) summary { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) summary::before { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .changelog-outer { background: transparent; }
  :global(html:not([data-ui-wide])) .changelog-outer[open] { background: transparent; }
  :global(html:not([data-ui-wide])) .changelog-list :global(details) { background: var(--ui-bg-elev); border-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .changelog-list :global(details[open]) { background: var(--ui-accent-soft); border-color: var(--ui-accent); }
  :global(html:not([data-ui-wide])) .changelog-list :global(summary) { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .changelog-list :global(summary::before) { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .changelog-list :global(.ver-badge) { background: var(--ui-bg-sunken); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .changelog-list :global(details[open] .ver-badge) { background: var(--ui-bg-elev); color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .changelog-list :global(details ul) { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .changelog-list :global(.log-body) { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .changelog-list :global(.changelog-archive-link) { color: var(--ui-link); }
  :global(html:not([data-ui-wide])) .hint { color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .disclaimer { border-top-color: var(--ui-border); color: var(--ui-text-muted); }
  :global(html:not([data-ui-wide])) .disclaimer-title { color: var(--ui-text); border-bottom-color: var(--ui-border); }
  :global(html:not([data-ui-wide])) .disclaimer-section { color: var(--ui-text); }
  :global(html:not([data-ui-wide])) .disclaimer a { color: var(--ui-link); }
  /* <<< v6498-mobile-dark */
</style>
