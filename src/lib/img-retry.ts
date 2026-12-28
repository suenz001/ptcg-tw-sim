/**
 * v6.101：卡圖載入失敗自動重試（Svelte action，全站單一來源）
 *
 * 玩家回報：手機版手牌常常有幾張圖片不顯示，做了別的動作或過幾回合才突然出現。
 *
 * 成因（實測）：卡圖來自**官網 CDN**（asia.pokemon-card.com/tw/card-img/…）——
 *   ・單張是 ~880KB 的 PNG
 *   ・回應**沒有 cache-control**（只有 ETag/Last-Modified）→ 瀏覽器只能啟發式快取
 *   ・**沒有 CORS**（Service Worker 只能 opaque 快取，因此 SW 刻意跳過跨域）
 *   手機弱網下大圖很容易逾時失敗，而 `<img>` 失敗後瀏覽器**永遠不會自己重試** →
 *   要等別的操作讓畫面重建、重新請求，才會「突然出現」。
 *
 * 重試策略（四次，換路徑而不是傻等）：
 *   ① 原圖             —— 瀏覽器不會負面快取失敗的圖，直接重指派同一個 URL 就會重新請求
 *   ②③ 圖片代理縮圖    —— ~30–50KB、帶 CORS 與長效快取，弱網命中率高得多。
 *      該代理本站 v4.911 匯出牌組圖片時就已在用，不是新依賴。
 *   ④ 原圖 ＋ cache-buster —— **刻意退回原圖**：這樣代理本身掛掉時仍有一條活路
 *      （雙路備援）；cache-buster 只在最後一次加，前幾次加會打穿 CDN edge 快取反而更慢。
 *
 * 另外監聽 `online` 與 `visibilitychange` —— 手機切出去再回來、或訊號恢復時補一次。
 *   ⚠ 只在「切回前景」時補，切到背景不補：背景常被瀏覽器掐斷網路，
 *     在那裡重試只會快速失敗、白白燒掉額度。
 *   ⚠ `online` 事件同時把次數歸零：訊號恢復本來就該給完整額度，
 *     否則在背景/斷網期間用完 4 次的圖會永遠停在空白。
 *
 * ⭐ **一定要傳入目前的圖片網址**（`use:retryImg={c.imageUrl}`）。
 *   Svelte 的 keyed `{#each}` 會**重用 DOM 節點只換 src**（備戰以 iid 為 key，進化不換 iid；
 *   戰鬥位撤退／KO 換上場、zoom 視窗左右切卡也都是就地換 src），此時 action **不會重跑**。
 *   若只在掛載時記住網址，之後重試會把 src 設回**上一張卡**的圖 —— 那張多半已在快取、會載入成功，
 *   結果畫面顯示錯的卡且毫無異狀，比原本的空白更糟。
 *   因此改成參數化 action：`update()` 收到新網址時重設狀態，永遠只重試「現在該顯示的那張」。
 *
 * 失敗期間會在該 <img> 上掛 `data-img-retrying`，樣式在 `+layout.svelte`（:global）。
 * ⚠ 這裡**不換成卡背圖**：卡背代表「未揭曉的牌」，用在載入失敗會誤導玩家判讀盤面。
 *
 * v6.631（站長：「手機版常常會出現圖片未顯示的狀況，雖然點選查看詳情後，圖示就會重新讀取進來」）：
 *   截圖裡備戰區是**整格空白**（只剩 HP），而載入失敗時會顯示暗色框＋卡名 ⇒ 那幾張圖不是「失敗」，是**卡住**：
 *   手機弱網下請求掛著不回、也不報錯 ⇒ 上面的重試完全不會啟動。補兩件事：
 *   ① 卡住看門狗：非延遲載入（loading 不是 lazy）的外部小圖（盤面／手牌，不含放大檢視），畫面在前景時
 *      STALL_MS（15 秒）還沒載完，**而且這 15 秒內整頁沒有任何一張卡圖完成（載入或失敗）** ⇒ 判定卡住。
 *      ⚠ 審查 P1：弱網下 25 張縮圖同時搶頻寬，22 秒才載完是「慢」不是「卡」；若照單張計時，
 *        15 秒時會把十幾張縮圖（約 53KB）整批換成官方原圖（約 427KB）⇒ 位元組放大 8 倍、反而讓玩家更 lag。
 *        ⇒ 只要別張圖還在陸續完成就不介入；而且卡住時一律改走**小的**代理圖（不升級成官方原圖），
 *          每一輪最多換 STALL_SWITCH_MAX 張。
 *      ・只看「還在載入中」的那幾張（pending 集合），全部載完就停掉計時器；背景時間不計（含 iOS 背景凍結 JS）。
 *      ・只對外部網址（縮圖站、官方 CDN、圖片代理）生效，**本站自己的檔案不會因此多一個請求**（站長 2026-11-07：
 *        「不管你以後作任何改版，都不可以加重伺服器的負擔」）。
 *   ② 額度用完的圖，切回前景時再給一輪額度（原本只有 `online` 事件會歸零 ⇒ 弱網下用完 4 次就永遠空白）；
 *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。
 * v6.769（站長：「手機版的卡片顯示不出來 就算我已經查看詳情…還是不顯示 這個問題修了很多次了」）：以前每次都在調「等多久才換路徑」，
 *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。
 * v6.770（官網 12/27～1/4 停機）：後台卡圖來源選「官方原圖」時，以前官網抓不到只會改走圖片代理，而代理也是去官網抓 ⇒ 全部空白。
 *   現在官網或代理抓不到 ⇒ 馬上改用本站圖庫的縮圖（每張卡一輪試一次）；放大檢視等 5 秒還沒好 ⇒ 先顯示縮圖，原圖好了再換上。
 *   官網「卡住不回」也要處理（審查 P2-1：延遲載入的圖沒有看門狗會永遠空白、桌機 25 張要 55 秒）⇒ 看得到的官網圖等了 6 秒、
 *   期間官網一張都沒成功（或連續 3 張失敗）⇒ 判定官網掛了，整頁還沒出來的一次換成縮圖，之後新畫的也直接用縮圖。
 * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。
 */

import { cardThumb, isCardThumb, isUsingOfficialCardImages, markOfficialImagesDown, officialImagesDown, thumbOf } from './cards/thumb';

const MAX_RETRY = 4;
const BACKOFF_MS = [1000, 3000, 8000, 20000];
/** 一般盤面／手牌小圖的代理寬度；放大檢視要更清晰，由呼叫端傳 width 覆寫。 */
const DEFAULT_PROXY_WIDTH = 420;
// 手機盤面與手牌的首張縮圖優先恢復。仍依共用巡查與每輪切換上限處理。
const BATTLE_THUMB_STALL_MS = 8_000;
const BATTLE_THUMB_MAX_STALL_MS = 20_000;
const BATTLE_PROXY_FAILOVER_MS = 1_000;

export type RetryImgParam = string | null | undefined | { url?: string | null; width?: number; battleArt?: boolean };

function paramUrl(p: RetryImgParam): string {
  if (typeof p === 'string') return p;
  return p?.url ?? '';
}
function paramWidth(p: RetryImgParam): number {
  return (typeof p === 'object' && p?.width) || DEFAULT_PROXY_WIDTH;
}

/**
 * v6.118 全域事件收斂：以前**每一個掛了 use:retryImg 的 <img> 都各自** addEventListener
 * 'online' 與 'visibilitychange'。卡牌資料庫「所有卡牌」一次渲染 4930 張卡 ＝
 * 近 1 萬個全域監聽器，掛載／卸載本身就是可觀成本，而且每次切回分頁瀏覽器要同步
 * 迭代全部 handler。改成**模組層級各一個** listener，用 Set 分發給還活著的節點。
 */
const kickers = new Set<(resetTries: boolean) => void>();
/** 記「已經綁過的 window 物件」而不是一個布林 —— SSR→CSR、或測試換掉 globalThis.window 時
 *  才會重新綁；正常瀏覽器只有一個 window，所以實際上就是各綁一次。 */
const boundWindows = new WeakSet<object>();
function bindGlobalOnce() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (boundWindows.has(window as unknown as object)) return;
  boundWindows.add(window as unknown as object);
  window.addEventListener('online', () => { kickers.forEach((k) => k(true)); });
  document.addEventListener('visibilitychange', () => {
    // v6.631（審查 P2-1）：iOS 背景會凍結 JS ⇒ 背景期間根本沒有巡邏、lastSweepHidden 不會被設成 true。
    //   切換前景／背景的當下就標記「下一輪重新起算」，背景時間才真的不算進 15 秒。
    lastSweepHidden = true;
    kickers.forEach((k) => k(false));
  });
}

/** v6.631 卡住看門狗：載入中超過這麼久（畫面在前景的時間）就當成失敗換路徑。 */
export const STALL_MS = 15000;
// 先讓同主機上仍在傳輸的圖完成，但抽牌等後續請求的進度不能讓先卡住的圖無限等待。
const MAX_STALL_MS = STALL_MS * 3;
/** 看門狗多久巡一次（只在有圖片載入中時才跑）。 */
const SWEEP_MS = 5000;
/** 每一輪最多把幾張卡住的圖換路徑（避免一次大量重抓）。 */
export const STALL_SWITCH_MAX = 3;
/** 額度用完後「切回前景再給一輪」：每張圖的冷卻與最多幾輪。 */
export const REGRANT_COOLDOWN_MS = 60000;
export const REGRANT_MAX = 3;
/** 整頁最近一次有卡圖完成（載入或失敗）的時間：還有圖在陸續完成 ⇒ 是頻寬不足，不是卡住。 */
//   ⭐複審 P2-a：**依主機分開記**。只用一個全頁時間的話，換成代理圖（weserv）陸續載入成功，會把整頁「有進度」的時間
//   一直往後推 ⇒ 還卡在死掉的縮圖站連線上的那幾張要每 20 秒才輪到 3 張（實測 25 張全部恢復要 175 秒）。
const progressByHost = new Map<string, number>();
function hostOf(url: string): string { const m = /^https?:\/\/([^/?#]+)/i.exec(url); return m ? m[1].toLowerCase() : ''; }
function noteProgress(url: string) { const h = hostOf(url); if (h) progressByHost.set(h, Date.now()); }
/** 本輪巡邏已換路徑的張數（sweep 開頭歸零）。 */
let switchedThisSweep = 0;
/** 還在載入中的節點：值是「檢查函式」，回傳 true 代表已經不用再看（載完／失敗／卸載）。 */
const pending = new Set<(now: number, hidden: boolean) => boolean>();
let sweepTimer: ReturnType<typeof setInterval> | null = null;
let lastSweepHidden = false;
/** 巡一次（export 給守衛直接驅動；正式環境由 setInterval 呼叫）。 */
export function sweepStalledImages(now: number = Date.now()): void {
  const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  // 剛從背景回來的這一輪也當成「重新起算」：背景期間的時間一律不算進 15 秒
  const restart = hidden || lastSweepHidden;
  lastSweepHidden = hidden;
  switchedThisSweep = 0;
  for (const check of [...pending]) { if (check(now, restart)) pending.delete(check); }
  if (pending.size === 0 && sweepTimer !== null) { clearInterval(sweepTimer); sweepTimer = null; }
}
/** 守衛用：巡邏計時器是否在跑。 */
export function stallSweepActive(): boolean { return sweepTimer !== null; }
function watchPending(check: (now: number, hidden: boolean) => boolean) {
  pending.add(check);
  if (sweepTimer === null && typeof window !== 'undefined') {
    sweepTimer = setInterval(() => sweepStalledImages(), SWEEP_MS);
    // Node（守衛）裡不要讓計時器撐住行程；瀏覽器回傳的是數字，沒有 unref
    (sweepTimer as unknown as { unref?: () => void })?.unref?.();
  }
}
/** 守衛用：目前在看門狗名單上的張數。 */
export function stalledWatchCount(): number { return pending.size; }
/** 只有外部網址才需要看門狗（本站檔案由 Service Worker／CDN 處理，也不可以因此多打本站）。 */
function isExternalUrl(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  try { return typeof location === 'undefined' || !url.startsWith(location.origin + '/'); } catch { return true; }
}

/** 官網 CDN → 圖片代理縮圖（帶 CORS、長效快取、體積小很多） */
function proxied(url: string, width: number): string {
  // ⚠ 只代理絕對 http(s) 網址。站內相對路徑（/covers/…、data:、blob:）交給代理會直接壞掉，
  //   而且本站自己的檔案由 Service Worker 快取，本來就不需要代理。
  if (!/^https?:\/\//i.test(url)) return url;
  const bare = url.replace(/^https?:\/\//i, '');
  return `https://images.weserv.nl/?url=${encodeURIComponent(bare)}&w=${width}&output=webp`;
}

// >>> v6769-battle-art-race
/**
 * 手機盤面／手牌（battleArt）專用，全部在瀏覽器裡做，不打本站：
 *   ① 首選的縮圖 2.5 秒還沒好 ⇒ 不中斷它，另外用背景圖片去拿備援（小圖代理，再 3 秒不行就官方原圖），誰先好就用誰。
 *      同時最多 2 張在搶，而且同一個圖源還在陸續出圖時先等到 10 秒（慢網不加倍下載，v6.631 審查 P1）。
 *      已經有一份好了、或沒有格子在等了 ⇒ 沒用到的備援馬上停掉（審查 P2-1：不停的話弱網會多抓好幾倍）。
 *   ② 同一張卡在這個頁面任何地方載好（放大檢視、備援、預先下載）⇒ 還空著的那一格馬上用那一份。
 *      四次重試用完、最後一次又掛著不回也一樣（Sol 6.2：以前這時監看名單已經空了，詳情載好也補不回來）；點那一格＝馬上再抓。
 *   ③ 「載入完成」不等於畫得出來：載好後先確認解得開（decode），解不開就換來源；再請瀏覽器重畫那一格一次。
 *      打開放大檢視 ⇒ 盤面那一格改用放大檢視那一份（已經看得到的圖，不用再下載）；切回前景時也重畫一次。
 *   ④ 對戰開始先把自己牌組的小圖慢慢抓好（畫面上的圖都好了才抓、一次 2 張；新的牌要出圖時讓路），抽到時就已經在了。
 */
export const RACE_AFTER_MS = 2500;
const RACE_BUSY_MS = 10000;
const RACE_STEP_MS = 3000;
const RACE_GIVE_UP_MS = 20000;
const RACE_MAX = 2;
/** v6.770 放大檢視等官方原圖多久，還沒好就先顯示縮圖。 */
export const BIG_WAIT_MS = 5000;
const READY_MAX = 80;
/** 官方網址 → 已經載好、解得開的網址；im 留著圖片物件 ⇒ 不會被瀏覽器清掉，也不用再回圖源問一次有沒有更新。 */
const ready = new Map<string, { src: string; im: HTMLImageElement }>();
const artNodes = new Map<string, Set<(src: string, zoom: boolean) => void>>();
/** 正在搶備援的卡 → 停止函式。 */
const racing = new Map<string, () => void>();
/** 預先下載中的卡（官方網址 → 停止函式）；盤面有圖要載時先停掉讓路。 */
const preloading = new Map<string, () => void>();
const canLoadImages = () => typeof Image !== 'undefined';
function noteReady(url: string, src: string, im: HTMLImageElement | null, zoom = false): void {
  if (!canLoadImages() || !url || !src) return;
  racing.get(url)?.();
  const old = ready.get(url);
  ready.delete(url);
  // 已經有一份就沿用；放大檢視那一份是玩家親眼看到的 ⇒ 換成它
  if (old && !zoom) ready.set(url, old);
  else {
    if (!im) { im = new Image(); im.src = src; }
    ready.set(url, { src, im });
    if (ready.size > READY_MAX) ready.delete(ready.keys().next().value as string);
  }
  artNodes.get(url)?.forEach((f) => f(ready.get(url)!.src, zoom));
}
/** 在背景載一張；載好而且解得開才算成功。stop＝不要了（把連線讓出來）。 */
function loadOne(src: string): { done: Promise<HTMLImageElement | null>; stop: () => void } {
  const im = new Image();
  let end: (v: HTMLImageElement | null) => void = () => {};
  const done = new Promise<HTMLImageElement | null>((ok) => { end = ok; });
  im.onload = () => { noteProgress(src); if (im.decode) im.decode().then(() => end(im), () => end(null)); else end(im); };
  im.onerror = () => end(null);
  im.src = src;
  return { done, stop: () => { im.onload = im.onerror = null; im.removeAttribute('src'); end(null); } };
}
/** 去拿備援；名額滿了回 false（呼叫端晚點再試）。 */
function raceBackup(url: string, width: number): boolean {
  if (ready.has(url) || racing.has(url)) return true;
  if (racing.size >= RACE_MAX) return false;
  // v6.770 選官方原圖時，本站縮圖排最前面（代理也是去官網抓，官網停了兩條都不通）
  // v6.771 官網停了 ⇒ 備用圖排最前面（它也沒有才試代理與官網）；沒停 ⇒ 備用圖排最後（盤面自己就在抓它）
  const thumb = thumbOf(url), retry = thumb && thumb + '?_r=' + Date.now();
  const list = (thumb && officialImagesDown() ? [retry, proxied(url, width), url] : [...new Set([isUsingOfficialCardImages() ? thumb : '', proxied(url, width), url, isUsingOfficialCardImages() ? '' : retry])]).filter(Boolean), runs: ReturnType<typeof loadOne>[] = [];
  let left = list.length, over = false;
  const finish = () => { if (over) return; over = true; clearTimeout(giveUp); racing.delete(url); runs.forEach((x) => x.stop()); };
  const giveUp = setTimeout(finish, RACE_GIVE_UP_MS);
  racing.set(url, finish);
  const go = (i: number) => {
    if (over || i >= list.length || runs[i]) return;
    if (i > 1) runs[i - 2]?.stop();                                // 一張卡同時最多兩條
    const one = runs[i] = loadOne(list[i]);
    const next = setTimeout(() => go(i + 1), RACE_STEP_MS);
    void one.done.then((im) => {
      clearTimeout(next);
      if (over) return;
      if (im) { runs.splice(i, 1, { ...one, stop: () => {} }); finish(); noteReady(url, list[i], im); return; }
      if (--left === 0) finish(); else go(i + 1);
    });
  };
  go(0);
  return true;
}
/** 先把這些卡的小圖抓好。畫面上的圖優先；切到背景、圖源切成官方原圖時不抓。回傳停止函式。 */
export function preloadBattleArt(urls: string[]): () => void {
  const list = [...new Set(urls)].filter((u) => isCardThumb(cardThumb(u)));
  let stopped = !canLoadImages(), i = 0;
  const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const work = async () => {
    while (!stopped && i < list.length) {
      if (pending.size > 0 || racing.size > 0 || document.visibilityState === 'hidden') { await nap(1000); continue; }
      const url = list[i++];
      if (ready.has(url)) continue;
      const src = cardThumb(url), one = loadOne(src), t = setTimeout(one.stop, RACE_GIVE_UP_MS);
      let gaveWay = false;
      preloading.set(url, () => { gaveWay = true; one.stop(); });
      const im = await one.done;
      clearTimeout(t); preloading.delete(url);
      if (im) noteReady(url, src, im);
      else if (gaveWay && !stopped) list.push(url);              // 讓路的排到最後再抓
    }
  };
  if (!stopped) { void work(); void work(); }
  return () => { stopped = true; [...preloading.values()].forEach((f) => f()); };
}
// <<< v6769-battle-art-race

// >>> v6770-official-hang
/** 看得到的官網圖等多久、期間一張都沒成功 ⇒ 判定官網掛了。 */
export const OFFICIAL_DOWN_MS = 6000;
const OFFICIAL_ERRORS = 3;
/** 還沒出來的官網圖（不含放大檢視）：節點 → 換成縮圖；officialWait＝其中正在畫面上等的（延遲載入的圖進到畫面才算）。 */
const officialPending = new Map<Element, () => void>();
const officialWait = new Set<Element>();
let officialFrom = 0, officialErrors = 0, officialTimer: ReturnType<typeof setTimeout> | null = null;
let officialSeen: IntersectionObserver | null = null;
const isOfficialImage = (url: string) => !!url && thumbOf(url) !== '';
function armOfficial() {
  if (officialTimer !== null || officialWait.size === 0 || officialImagesDown()) return;
  officialTimer = setTimeout(() => {
    officialTimer = null;
    if (document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) officialFrom = Date.now();                             // 背景、斷線的時間不算
    if (officialWait.size > 0 && Date.now() - officialFrom >= OFFICIAL_DOWN_MS) officialGone();
    else armOfficial();
  }, Math.max(200, officialFrom + OFFICIAL_DOWN_MS - Date.now()));
  (officialTimer as unknown as { unref?: () => void })?.unref?.();
}
function officialGone() {
  markOfficialImagesDown();
  // 畫面上等著的先換；其餘（延遲載入、還沒捲到）分批換，圖多的頁面才不會卡一下（v6.770 複審）。
  const seen = [...officialWait].map((n) => officialPending.get(n));
  officialWait.forEach((n) => officialPending.delete(n));
  const rest = [...officialPending.values()];
  officialPending.clear(); officialWait.clear();
  officialSeen?.disconnect(); officialSeen = null;
  seen.forEach((useIt) => useIt?.());
  const step = () => { rest.splice(0, 200).forEach((useIt) => useIt()); if (rest.length) setTimeout(step, 16); };
  if (rest.length) step();
}
function waitOfficial(node: Element) {
  if (officialWait.has(node)) return;
  if (officialWait.size === 0) officialFrom = Date.now();
  officialWait.add(node);
  armOfficial();
}
function trackOfficial(node: HTMLImageElement, useIt: () => void) {
  if (typeof document === 'undefined') return;
  officialPending.set(node, useIt);
  if (node.getAttribute('loading') !== 'lazy') { waitOfficial(node); return; }
  if (typeof IntersectionObserver === 'undefined') return;
  officialSeen ??= new IntersectionObserver((list) => list.forEach((x) => {
    if (x.isIntersecting && officialPending.has(x.target)) waitOfficial(x.target); else officialWait.delete(x.target);
  }));
  officialSeen.observe(node);
}
/** 這一格不用再等官網了：載好、失敗、換卡或卸載。 */
function settleOfficial(node: Element, result?: 'ok' | 'error') {
  if (result === 'ok') { officialFrom = Date.now(); officialErrors = 0; }
  if (officialPending.delete(node)) officialSeen?.unobserve(node);
  officialWait.delete(node);
  if (result === 'error' && ++officialErrors >= OFFICIAL_ERRORS && !officialImagesDown() && globalThis.navigator?.onLine !== false) officialGone();
}
// <<< v6770-official-hang

export function retryImg(node: HTMLImageElement, param?: RetryImgParam) {
  let original = paramUrl(param) || node.currentSrc || node.src;
  let width = paramWidth(param);
  let battleArt = typeof param === 'object' && param?.battleArt === true;
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const clear = () => { if (timer !== null) { clearTimeout(timer); timer = null; } };
  // v6.631 卡住看門狗：startedAt＝這一次載入開始的時間（只累計前景時間）；loading=false 代表目前沒在看
  let startedAt = 0, loading = false;
  let regrants = 0, lastRegrantAt = -Infinity;
  // ⭐v6.769 broken＝載好了卻解不開；raceAt＝這張卡從什麼時候開始等
  let broken = 0, raceAt = 0, raceN = 0, raceTimer: ReturnType<typeof setTimeout> | null = null, artUrl = '', adopted = '';
  const shown = () => node.complete && node.naturalWidth > 0 && broken === 0;
  const repaint = () => {
    if (typeof requestAnimationFrame === 'undefined' || !node.style) return;
    node.style.opacity = '0.99';
    requestAnimationFrame(() => requestAnimationFrame(() => { node.style.opacity = ''; }));
  };
  const adopt = (src: string, zoom: boolean) => {
    if (disposed || !battleArt) return;
    if (shown() && (!zoom || requestedUrl() === src)) { if (zoom) repaint(); return; }
    clear();
    loading = false; broken = 0; adopted = src;
    node.src = src;
    startWatch();
  };
  const race = () => {
    if (raceTimer !== null) { clearTimeout(raceTimer); raceTimer = null; }
    if (disposed || !battleArt || !canLoadImages() || !isExternalUrl(original) || shown()) return;
    const got = ready.get(original);
    if (got && adopted !== got.src && requestedUrl() !== got.src) { adopt(got.src, false); return; }
    // 背景、斷線時不抓，時間重新起算
    const now = Date.now(), away = document.visibilityState === 'hidden' || (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (!raceAt || away) raceAt = now;
    const age = now - raceAt, busy = now - (progressByHost.get(hostOf(requestedUrl())) ?? 0) < RACE_AFTER_MS;
    const wait = age < RACE_AFTER_MS ? RACE_AFTER_MS - age : (busy && age < RACE_BUSY_MS) || !raceBackup(original, width) ? 500 : 0;
    // 備援也拿不到 ⇒ 隔 5、10、20、40、80 秒再試，不連發；只要還空著就不會永遠放棄
    raceTimer = setTimeout(race, wait || 5000 * 2 ** Math.min(raceN++, 4));
  };
  /** 玩家點了還空著的那一格 ⇒ 不等退避，馬上再抓一次（原本的點擊動作照常）。 */
  const tap = () => { if (disposed || !battleArt || shown()) return; raceN = 0; raceAt = Date.now() - RACE_BUSY_MS; racing.get(original)?.(); race(); };
  const box = node.parentElement ?? null;
  /** 登記「這張卡載好了要通知誰」；換卡、卸載時移除。 */
  const listen = (url: string) => {
    if (artUrl) { const l = artNodes.get(artUrl); l?.delete(adopt); if (l && l.size === 0) { artNodes.delete(artUrl); racing.get(artUrl)?.(); } }
    artUrl = url;
    if (url) { const l = artNodes.get(url) ?? new Set(); l.add(adopt); artNodes.set(url, l); }
  };
  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。
  const requestedUrl = () => node.src || node.currentSrc;
  const prioritiseThumbnail = () =>
    battleArt && tries === 0 && isCardThumb(requestedUrl()) && !isCardThumb(original) &&
    isExternalUrl(original) && width <= DEFAULT_PROXY_WIDTH && node.getAttribute('loading') !== 'lazy';
  const awaitingBattleProxy = () =>
    battleArt && tries === 2 && requestedUrl().startsWith('https://images.weserv.nl/');
  // >>> v6770-official-down
  /** thumbUsed＝這張卡這一輪已經用過縮圖（本來就是縮圖也算）；thumbBackup＝縮圖是官網抓不到才換上的。 */
  let thumbUsed = false, thumbBackup = false, bigTimer: ReturnType<typeof setTimeout> | null = null, stopBig: (() => void) | null = null;
  const forgetThumb = () => { thumbUsed = false; thumbBackup = false; };
  const useThumb = (): boolean => {
    const thumb = thumbOf(original);
    if (isCardThumb(requestedUrl())) thumbUsed = true;
    if (thumbUsed || !thumb) return false;
    thumbUsed = thumbBackup = true;
    node.src = thumb;
    startWatch();
    return true;
  };
  const clearBig = () => { if (bigTimer !== null) { clearTimeout(bigTimer); bigTimer = null; } stopBig?.(); stopBig = null; };
  /** 放大檢視：原圖等太久 ⇒ 先顯示縮圖，原圖在背景繼續載，好了再換上。 */
  const watchBig = () => {
    clearBig();
    if (disposed || width <= DEFAULT_PROXY_WIDTH || !canLoadImages() || node.complete || node.getAttribute('loading') === 'lazy' || !thumbOf(original)) return;
    bigTimer = setTimeout(() => {
      bigTimer = null;
      if (disposed || node.complete || requestedUrl() !== original) return;
      const url = original, big = loadOne(url);                    // 先接手原本那個請求，再換掉畫面上的
      if (!useThumb()) { big.stop(); return; }
      stopBig = big.stop;
      void big.done.then((im) => { if (stopBig === big.stop) stopBig = null; if (im && !disposed && original === url) node.src = url; });
    }, officialImagesDown() ? 0 : BIG_WAIT_MS);
  };
  // <<< v6770-official-down
  const check = (now: number, hidden: boolean): boolean => {
    if (disposed || !loading) { loading = false; return true; }
    if (node.complete) { loading = false; return true; }           // 已載完或已失敗（事件會處理）
    if (hidden) { startedAt = now; return false; }                // 背景不計時（回前景重新起算）
    // 有其他圖完成時先保留這次請求，單張的等待上限仍以這次載入的開始時間為準。
    const hostAt = progressByHost.get(hostOf(requestedUrl())) ?? 0;
    const firstBattleImage = prioritiseThumbnail() || awaitingBattleProxy();
    const maxWait = firstBattleImage ? BATTLE_THUMB_MAX_STALL_MS : MAX_STALL_MS;
    const idleWait = firstBattleImage ? BATTLE_THUMB_STALL_MS : STALL_MS;
    if (now - startedAt < maxWait && now - Math.max(startedAt, hostAt) < idleWait) return false;
    if (switchedThisSweep >= STALL_SWITCH_MAX) return false;     // 這一輪換夠了，下一輪再說
    switchedThisSweep++;
    loading = false;
    onStall();
    return !loading;                                              // 換成代理後又重新監看 ⇒ 留在名單上（不可被這一輪移除）
  };
  const startWatch = () => {
    const cur = requestedUrl();
    if (isCardThumb(cur)) thumbUsed = true;
    settleOfficial(node);
    if (!disposed && !thumbUsed && width <= DEFAULT_PROXY_WIDTH && isOfficialImage(cur) && !shown()) {
      if (officialImagesDown() && useThumb()) return;                // 已經知道官網掛了 ⇒ 不用再等
      trackOfficial(node, () => { if (!disposed && !shown()) useThumb(); });
    }
    if (battleArt) race();
    if (requestedUrl() !== cur) return;                           // 已經換成別處載好的那一份（裡面會重新監看）
    // GitHub Pages 測試站的縮圖與網頁同源，但切換後仍只向外部圖源請求。
    if (disposed || !cur || (!isCardThumb(cur) && !isExternalUrl(cur))) { loading = false; return; }
    if (node.getAttribute('loading') === 'lazy') { loading = false; return; }  // 延遲載入的圖不在畫面上時本來就不會載（舊 Safari 沒有 .loading 屬性）
    if (width > DEFAULT_PROXY_WIDTH) { loading = false; return; }             // 放大檢視的大圖慢是正常的，不監看
    if (node.complete) { loading = false; return; }
    startedAt = Date.now();
    if (battleArt) preloading.forEach((stop, url) => { if (url !== original) stop(); });   // ⭐v6.769 盤面的圖優先
    if (!loading) { loading = true; watchPending(check); }
  };
  /** 卡住：改走小的代理圖（不升級成官方原圖，避免弱網下位元組放大）；代理本身卡住才交給一般失敗流程。 */
  const onStall = () => {
    if (disposed || !original) return;
    const cur = requestedUrl();
    node.setAttribute('data-img-retrying', '1');
    clear();
    if (tries >= MAX_RETRY) { keepTrying(); return; }
    if (officialImagesDown() && thumbOf(original)) { fail(false); return; }   // v6.771 代理也是去官網抓 ⇒ 不走那條
    if (cur.startsWith('https://images.weserv.nl/')) {
      // 瀏覽器可能沿用仍在等待的同一個代理請求。保留退避，下一次改用最後的原圖備援。
      if (!awaitingBattleProxy()) tries = Math.max(tries, MAX_RETRY - 1);
      fail(false);
      return;
    }
    tries = Math.max(tries, 2);                                   // 等同走到「代理」那一步（之後再壞照原本順序：代理→官方原圖＋cache-buster）
    node.src = proxied(original, width);
    startWatch();
  };

  // >>> v6771-thumb-again
  /** 備用圖（本站縮圖）也要重試：官網停了就先只抓它；沒停就和官網、代理輪流。網址加時間，不沿用剛失敗的那一次。 */
  let late = 0;
  const again = (): string => { const thumb = thumbOf(original); return thumb && thumb + '?_r=' + Date.now(); };
  // 停機判定在同一頁不會自己解除 ⇒ 用完四次之後每第三次仍試官網（新卡還沒有縮圖、或官網已經恢復時才出得來）
  const thumbTurn = (n: number) => late > 0 ? late % 3 !== 0 : officialImagesDown() || n === 3 || (n === 1 && !battleArt);
  /** 四次都失敗、但格子還空著 ⇒ 隔 30、60、120 秒再試一次，不永遠放棄；背景、斷線時不抓。 */
  const keepTrying = () => {
    clear();
    if (battleArt && canLoadImages()) return;                       // 手機盤面有 race() 一直在試
    timer = setTimeout(() => {
      if (disposed || shown()) return;
      if (document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) { keepTrying(); return; }
      late++; tries = MAX_RETRY - 1;
      attempt();
    }, 30_000 * 2 ** Math.min(late, 2));
    (timer as unknown as { unref?: () => void })?.unref?.();
  };
  // <<< v6771-thumb-again
  const attempt = (): void => {
    if (disposed || tries >= MAX_RETRY || !original) return;
    const n = tries++;
    const thumb = thumbTurn(n) ? again() : '';
    if (thumb) { node.src = thumb; startWatch(); return; }
    let next = original;
    // 手機對戰在代理失敗後換原圖，避免行動瀏覽器沿用同一個失敗的代理請求。
    if (n === 1 || (n === 2 && !battleArt)) next = proxied(original, width);
    if (n === MAX_RETRY - 1) next += (next.includes('?') ? '&' : '?') + `_r=${Date.now()}`;
    node.src = next;
    startWatch();
  };

  const onError = () => {
    if (ready.get(original)?.src === requestedUrl()) { ready.delete(original); adopted = ''; }   // 那一份也壞了 ⇒ 不再拿它來用
    fail(true);
  };
  /** 失敗處理；noted=false 代表是看門狗判定的「卡住」，不可以算成該主機有進度。 */
  const fail = (noted: boolean) => {
    if (disposed) return;
    if (noted) noteProgress(node.currentSrc || node.src);
    const failed = requestedUrl();
    loading = false;
    node.setAttribute('data-img-retrying', '1');
    clear();
    settleOfficial(node, noted && isOfficialImage(failed) ? 'error' : undefined);
    if (useThumb()) return;                                         // v6.770 官網／代理抓不到 ⇒ 馬上改用本站縮圖
    // v6.464：失敗的是本站縮圖（新卡還沒產生縮圖／GitHub Pages 掛掉）⇒ **立刻**改官方原圖，不等退避；
    //   attempt() 第一次（n=0）設的就是官方原圖（original 永遠是呼叫端傳入的官方網址）。
    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。
    const failedThumb = noted && !thumbBackup && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);
    if (noted && prioritiseThumbnail() && !officialImagesDown()) {
      // 載入失敗的第一張縮圖先換另一個小圖來源，避免同批手牌立即下載多張大圖。
      tries = 1;
      timer = setTimeout(attempt, 0);
      return;
    }
    if (tries >= MAX_RETRY) { keepTrying(); return; }                // v6.771
    const delay = awaitingBattleProxy() ? BATTLE_PROXY_FAILOVER_MS
      : failedThumb && !officialImagesDown() ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)];
    timer = setTimeout(attempt, delay);
  };
  const onLoad = () => {
    loading = false;
    noteProgress(node.currentSrc || node.src);
    node.removeAttribute('data-img-retrying');
    tries = 0; late = 0;                                              // 成功即歸零，之後再壞還有完整額度
    clear();
    // ⭐v6.769 載好 ⇒ 確認解得開，才算數、才通知其他同卡的格子
    const src = requestedUrl(), url = original;
    settleOfficial(node, isOfficialImage(src) ? 'ok' : undefined);
    if (!battleArt) {
      // 放大檢視：盤面上有同一張卡 ⇒ 確認解得開才共用
      if (artNodes.has(url) && node.decode) node.decode().then(() => { if (requestedUrl() === src) noteReady(url, src, null, width > DEFAULT_PROXY_WIDTH); }, () => {});
      return;
    }
    racing.get(url)?.();                                             // 自己先好了 ⇒ 備援不用再抓
    if (!canLoadImages() || !node.decode) return;
    node.decode().then(() => {
      if (disposed || requestedUrl() !== src) return;
      broken = 0; raceAt = 0; raceN = 0;
      noteReady(url, src, null);
      repaint();
    }, () => {
      if (disposed || requestedUrl() !== src || !node.complete || ++broken > 2) return;   // 換卡時 decode 也會被取消；同一張最多換兩次
      fail(false);
      race();
    });
  };
  /** 訊號恢復／切回前景時，若還在失敗狀態就立刻補一次（不等退避）。 */
  const kick = (resetTries: boolean) => {
    if (disposed) return;
    if (resetTries) raceN = 0;
    if (battleArt && document.visibilityState !== 'hidden' && shown()) repaint();   // ⭐v6.769 切回前景 ⇒ 重畫一次
    if (!node.hasAttribute('data-img-retrying')) return;
    // 切到背景時不重試：那裡網路常被掐斷，只會快速失敗並燒掉額度。
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    // v6.631：額度已用完的圖，切回前景也再給一輪（原本只有 online 會歸零 ⇒ 弱網下用完就永遠空白）；
    //   審查 P2-2：每張圖 60 秒內最多一次、最多 REGRANT_MAX 輪（反覆切 App 不會無限重抓）
    if (resetTries) { tries = 0; forgetThumb(); }
    else if (tries >= MAX_RETRY) {
      const t = Date.now();
      if (regrants >= REGRANT_MAX || t - lastRegrantAt < REGRANT_COOLDOWN_MS) return;
      regrants++; lastRegrantAt = t; tries = 0; forgetThumb();
    }
    clear();
    attempt();
  };
  node.addEventListener('error', onError);
  node.addEventListener('load', onLoad);
  // v6.118：改登記到模組層級的單一 listener（見檔案上方 kickers）
  bindGlobalOnce();
  kickers.add(kick);
  if (battleArt && original) listen(original);
  if (battleArt) box?.addEventListener('click', tap);

  // 掛上時就已經是失敗狀態（例如前一次渲染就壞了）→ 立刻排一次重試
  if (node.complete && node.naturalWidth === 0 && (node.currentSrc || node.src)) onError();
  else { startWatch(); watchBig(); }                              // v6.631：還在載入中 ⇒ 交給卡住看門狗

  return {
    /**
     * 綁定的網址變了（節點被重用來顯示另一張卡）→ 整組狀態重設。
     * 少了這段，重試會把畫面換成上一張卡的圖。
     */
    update(next?: RetryImgParam) {
      const url = paramUrl(next);
      width = paramWidth(next);
      battleArt = typeof next === 'object' && next?.battleArt === true;
      if (!url || url === original) return;
      original = url;
      broken = 0; raceAt = 0; raceN = 0; adopted = '';
      if (battleArt) listen(url);
      tries = 0; late = 0;
      clear();
      node.removeAttribute('data-img-retrying');
      regrants = 0; lastRegrantAt = -Infinity;
      // v6.631：換卡＝新的一次載入，重新起算。⚠ Svelte 5 的 action update 排在 src 屬性寫入**之前**（審查實測編譯結果）
      //   ⇒ 等這一輪 DOM 更新把新 src 寫上去之後再看；先清掉上一張的監看。
      loading = false;
      forgetThumb(); clearBig();
      queueMicrotask(() => { startWatch(); watchBig(); });
    },
    destroy() {
      disposed = true;
      clearBig(); settleOfficial(node);
      listen('');
      box?.removeEventListener('click', tap);
      if (raceTimer !== null) clearTimeout(raceTimer);
      loading = false;                                            // 看門狗下一輪會把它移出名單
      clear();
      node.removeEventListener('error', onError);
      node.removeEventListener('load', onLoad);
      kickers.delete(kick);   // v6.118：從模組層級的分發集合移除（全域 listener 不解綁）
    },
  };
}
