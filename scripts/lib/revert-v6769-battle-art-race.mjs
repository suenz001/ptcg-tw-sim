// v6.769 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.768）。
//   歷史守衛的還原鏈由新到舊：revert-v6768 先呼叫本檔，把 v6.769 的改動退回 v6.768。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6770IfPresent } from './revert-v6770-official-down.mjs';

export const V6769_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.769';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.769';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.768';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/img-retry.ts": {
  "marker": "\n *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。\n * v6.769（站長：「手機版的卡片顯示不出來 就算我已經查看詳情…還是不顯示 這個問題修了很多次了」）：以前每次都在調「等多久才換路徑」，\n *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n",
  "pairs": [
   [
    "\n *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。\n * v6.769（站長：「手機版的卡片顯示不出來 就算我已經查看詳情…還是不顯示 這個問題修了很多次了」）：以前每次都在調「等多久才換路徑」，\n *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n",
    "\n *      每張圖 REGRANT_COOLDOWN_MS（60 秒）內最多一次、最多 REGRANT_MAX 輪 ⇒ 反覆切 App 不會無限重抓。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n"
   ],
   [
    "\n\nimport { cardThumb, isCardThumb } from './cards/thumb';\n\n",
    "\n\nimport { isCardThumb } from './cards/thumb';\n\n"
   ],
   [
    "\n\n// >>> v6769-battle-art-race\n/**\n * 手機盤面／手牌（battleArt）專用，全部在瀏覽器裡做，不打本站：\n *   ① 首選的縮圖 2.5 秒還沒好 ⇒ 不中斷它，另外用背景圖片去拿備援（小圖代理，再 3 秒不行就官方原圖），誰先好就用誰。\n *      同時最多 2 張在搶，而且同一個圖源還在陸續出圖時先等到 10 秒（慢網不加倍下載，v6.631 審查 P1）。\n *      已經有一份好了、或沒有格子在等了 ⇒ 沒用到的備援馬上停掉（審查 P2-1：不停的話弱網會多抓好幾倍）。\n *   ② 同一張卡在這個頁面任何地方載好（放大檢視、備援、預先下載）⇒ 還空著的那一格馬上用那一份。\n *      四次重試用完、最後一次又掛著不回也一樣（Sol 6.2：以前這時監看名單已經空了，詳情載好也補不回來）；點那一格＝馬上再抓。\n *   ③ 「載入完成」不等於畫得出來：載好後先確認解得開（decode），解不開就換來源；再請瀏覽器重畫那一格一次。\n *      打開放大檢視 ⇒ 盤面那一格改用放大檢視那一份（已經看得到的圖，不用再下載）；切回前景時也重畫一次。\n *   ④ 對戰開始先把自己牌組的小圖慢慢抓好（畫面上的圖都好了才抓、一次 2 張；新的牌要出圖時讓路），抽到時就已經在了。\n */\nexport const RACE_AFTER_MS = 2500;\nconst RACE_BUSY_MS = 10000;\nconst RACE_STEP_MS = 3000;\nconst RACE_GIVE_UP_MS = 20000;\nconst RACE_MAX = 2;\nconst READY_MAX = 80;\n/** 官方網址 → 已經載好、解得開的網址；im 留著圖片物件 ⇒ 不會被瀏覽器清掉，也不用再回圖源問一次有沒有更新。 */\nconst ready = new Map<string, { src: string; im: HTMLImageElement }>();\nconst artNodes = new Map<string, Set<(src: string, zoom: boolean) => void>>();\n/** 正在搶備援的卡 → 停止函式。 */\nconst racing = new Map<string, () => void>();\n/** 預先下載中的卡（官方網址 → 停止函式）；盤面有圖要載時先停掉讓路。 */\nconst preloading = new Map<string, () => void>();\nconst canLoadImages = () => typeof Image !== 'undefined';\nfunction noteReady(url: string, src: string, im: HTMLImageElement | null, zoom = false): void {\n  if (!canLoadImages() || !url || !src) return;\n  racing.get(url)?.();\n  const old = ready.get(url);\n  ready.delete(url);\n  // 已經有一份就沿用；放大檢視那一份是玩家親眼看到的 ⇒ 換成它\n  if (old && !zoom) ready.set(url, old);\n  else {\n    if (!im) { im = new Image(); im.src = src; }\n    ready.set(url, { src, im });\n    if (ready.size > READY_MAX) ready.delete(ready.keys().next().value as string);\n  }\n  artNodes.get(url)?.forEach((f) => f(ready.get(url)!.src, zoom));\n}\n/** 在背景載一張；載好而且解得開才算成功。stop＝不要了（把連線讓出來）。 */\nfunction loadOne(src: string): { done: Promise<HTMLImageElement | null>; stop: () => void } {\n  const im = new Image();\n  let end: (v: HTMLImageElement | null) => void = () => {};\n  const done = new Promise<HTMLImageElement | null>((ok) => { end = ok; });\n  im.onload = () => { noteProgress(src); if (im.decode) im.decode().then(() => end(im), () => end(null)); else end(im); };\n  im.onerror = () => end(null);\n  im.src = src;\n  return { done, stop: () => { im.onload = im.onerror = null; im.removeAttribute('src'); end(null); } };\n}\n/** 去拿備援；名額滿了回 false（呼叫端晚點再試）。 */\nfunction raceBackup(url: string, width: number): boolean {\n  if (ready.has(url) || racing.has(url)) return true;\n  if (racing.size >= RACE_MAX) return false;\n  const list = [...new Set([proxied(url, width), url])], runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n  const finish = () => { if (over) return; over = true; clearTimeout(giveUp); racing.delete(url); runs.forEach((x) => x.stop()); };\n  const giveUp = setTimeout(finish, RACE_GIVE_UP_MS);\n  racing.set(url, finish);\n  const go = (i: number) => {\n    if (over || i >= list.length || runs[i]) return;\n    const one = runs[i] = loadOne(list[i]);\n    const next = setTimeout(() => go(i + 1), RACE_STEP_MS);\n    void one.done.then((im) => {\n      clearTimeout(next);\n      if (over) return;\n      if (im) { runs.splice(i, 1, { ...one, stop: () => {} }); finish(); noteReady(url, list[i], im); return; }\n      if (--left === 0) finish(); else go(i + 1);\n    });\n  };\n  go(0);\n  return true;\n}\n/** 先把這些卡的小圖抓好。畫面上的圖優先；切到背景、圖源切成官方原圖時不抓。回傳停止函式。 */\nexport function preloadBattleArt(urls: string[]): () => void {\n  const list = [...new Set(urls)].filter((u) => isCardThumb(cardThumb(u)));\n  let stopped = !canLoadImages(), i = 0;\n  const nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));\n  const work = async () => {\n    while (!stopped && i < list.length) {\n      if (pending.size > 0 || racing.size > 0 || document.visibilityState === 'hidden') { await nap(1000); continue; }\n      const url = list[i++];\n      if (ready.has(url)) continue;\n      const src = cardThumb(url), one = loadOne(src), t = setTimeout(one.stop, RACE_GIVE_UP_MS);\n      let gaveWay = false;\n      preloading.set(url, () => { gaveWay = true; one.stop(); });\n      const im = await one.done;\n      clearTimeout(t); preloading.delete(url);\n      if (im) noteReady(url, src, im);\n      else if (gaveWay && !stopped) list.push(url);              // 讓路的排到最後再抓\n    }\n  };\n  if (!stopped) { void work(); void work(); }\n  return () => { stopped = true; [...preloading.values()].forEach((f) => f()); };\n}\n// <<< v6769-battle-art-race\n\nexport function retryImg(node: HTMLImageElement, param?: RetryImgParam) {\n",
    "\n\nexport function retryImg(node: HTMLImageElement, param?: RetryImgParam) {\n"
   ],
   [
    "\n  let regrants = 0, lastRegrantAt = -Infinity;\n  // ⭐v6.769 broken＝載好了卻解不開；raceAt＝這張卡從什麼時候開始等\n  let broken = 0, raceAt = 0, raceN = 0, raceTimer: ReturnType<typeof setTimeout> | null = null, artUrl = '', adopted = '';\n  const shown = () => node.complete && node.naturalWidth > 0 && broken === 0;\n  const repaint = () => {\n    if (typeof requestAnimationFrame === 'undefined' || !node.style) return;\n    node.style.opacity = '0.99';\n    requestAnimationFrame(() => requestAnimationFrame(() => { node.style.opacity = ''; }));\n  };\n  const adopt = (src: string, zoom: boolean) => {\n    if (disposed || !battleArt) return;\n    if (shown() && (!zoom || requestedUrl() === src)) { if (zoom) repaint(); return; }\n    clear();\n    loading = false; broken = 0; adopted = src;\n    node.src = src;\n    startWatch();\n  };\n  const race = () => {\n    if (raceTimer !== null) { clearTimeout(raceTimer); raceTimer = null; }\n    if (disposed || !battleArt || !canLoadImages() || !isExternalUrl(original) || shown()) return;\n    const got = ready.get(original);\n    if (got && adopted !== got.src && requestedUrl() !== got.src) { adopt(got.src, false); return; }\n    // 背景、斷線時不抓，時間重新起算\n    const now = Date.now(), away = document.visibilityState === 'hidden' || (typeof navigator !== 'undefined' && navigator.onLine === false);\n    if (!raceAt || away) raceAt = now;\n    const age = now - raceAt, busy = now - (progressByHost.get(hostOf(requestedUrl())) ?? 0) < RACE_AFTER_MS;\n    const wait = age < RACE_AFTER_MS ? RACE_AFTER_MS - age : (busy && age < RACE_BUSY_MS) || !raceBackup(original, width) ? 500 : 0;\n    // 備援也拿不到 ⇒ 隔 5、10、20、40、80 秒再試，不連發；只要還空著就不會永遠放棄\n    raceTimer = setTimeout(race, wait || 5000 * 2 ** Math.min(raceN++, 4));\n  };\n  /** 玩家點了還空著的那一格 ⇒ 不等退避，馬上再抓一次（原本的點擊動作照常）。 */\n  const tap = () => { if (disposed || !battleArt || shown()) return; raceN = 0; raceAt = Date.now() - RACE_BUSY_MS; race(); };\n  const box = node.parentElement ?? null;\n  /** 登記「這張卡載好了要通知誰」；換卡、卸載時移除。 */\n  const listen = (url: string) => {\n    if (artUrl) { const l = artNodes.get(artUrl); l?.delete(adopt); if (l && l.size === 0) { artNodes.delete(artUrl); racing.get(artUrl)?.(); } }\n    artUrl = url;\n    if (url) { const l = artNodes.get(url) ?? new Set(); l.add(adopt); artNodes.set(url, l); }\n  };\n  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。\n",
    "\n  let regrants = 0, lastRegrantAt = -Infinity;\n  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。\n"
   ],
   [
    "\n    const cur = requestedUrl();\n    if (battleArt) race();\n    if (requestedUrl() !== cur) return;                           // 已經換成別處載好的那一份（裡面會重新監看）\n    // GitHub Pages 測試站的縮圖與網頁同源，但切換後仍只向外部圖源請求。\n",
    "\n    const cur = requestedUrl();\n    // GitHub Pages 測試站的縮圖與網頁同源，但切換後仍只向外部圖源請求。\n"
   ],
   [
    "\n    startedAt = Date.now();\n    if (battleArt) preloading.forEach((stop, url) => { if (url !== original) stop(); });   // ⭐v6.769 盤面的圖優先\n    if (!loading) { loading = true; watchPending(check); }\n",
    "\n    startedAt = Date.now();\n    if (!loading) { loading = true; watchPending(check); }\n"
   ],
   [
    "\n\n  const onError = () => {\n    if (ready.get(original)?.src === requestedUrl()) { ready.delete(original); adopted = ''; }   // 那一份也壞了 ⇒ 不再拿它來用\n    fail(true);\n  };\n  /** 失敗處理；noted=false 代表是看門狗判定的「卡住」，不可以算成該主機有進度。 */\n",
    "\n\n  const onError = () => fail(true);\n  /** 失敗處理；noted=false 代表是看門狗判定的「卡住」，不可以算成該主機有進度。 */\n"
   ],
   [
    "\n    clear();\n    // ⭐v6.769 載好 ⇒ 確認解得開，才算數、才通知其他同卡的格子\n    const src = requestedUrl(), url = original;\n    if (!battleArt) {\n      // 放大檢視：盤面上有同一張卡 ⇒ 確認解得開才共用\n      if (artNodes.has(url) && node.decode) node.decode().then(() => { if (requestedUrl() === src) noteReady(url, src, null, width > DEFAULT_PROXY_WIDTH); }, () => {});\n      return;\n    }\n    racing.get(url)?.();                                             // 自己先好了 ⇒ 備援不用再抓\n    if (!canLoadImages() || !node.decode) return;\n    node.decode().then(() => {\n      if (disposed || requestedUrl() !== src) return;\n      broken = 0; raceAt = 0; raceN = 0;\n      noteReady(url, src, null);\n      repaint();\n    }, () => {\n      if (disposed || requestedUrl() !== src || !node.complete || ++broken > 2) return;   // 換卡時 decode 也會被取消；同一張最多換兩次\n      fail(false);\n      race();\n    });\n  };\n",
    "\n    clear();\n  };\n"
   ],
   [
    "\n  const kick = (resetTries: boolean) => {\n    if (disposed) return;\n    if (resetTries) raceN = 0;\n    if (battleArt && document.visibilityState !== 'hidden' && shown()) repaint();   // ⭐v6.769 切回前景 ⇒ 重畫一次\n    if (!node.hasAttribute('data-img-retrying')) return;\n    // 切到背景時不重試：那裡網路常被掐斷，只會快速失敗並燒掉額度。\n",
    "\n  const kick = (resetTries: boolean) => {\n    if (disposed || !node.hasAttribute('data-img-retrying')) return;\n    // 切到背景時不重試：那裡網路常被掐斷，只會快速失敗並燒掉額度。\n"
   ],
   [
    "\n  kickers.add(kick);\n  if (battleArt && original) listen(original);\n  if (battleArt) box?.addEventListener('click', tap);\n\n",
    "\n  kickers.add(kick);\n\n"
   ],
   [
    "\n      original = url;\n      broken = 0; raceAt = 0; raceN = 0; adopted = '';\n      if (battleArt) listen(url);\n      tries = 0;\n",
    "\n      original = url;\n      tries = 0;\n"
   ],
   [
    "\n      disposed = true;\n      listen('');\n      box?.removeEventListener('click', tap);\n      if (raceTimer !== null) clearTimeout(raceTimer);\n      loading = false;                                            // 看門狗下一輪會把它移出名單\n",
    "\n      disposed = true;\n      loading = false;                                            // 看門狗下一輪會把它移出名單\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.769';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.769';\n",
    "\n */\nexport const VERSION = '6.768';\n"
   ]
  ]
 },
 "src/routes/game/MobilePortraitBattle.svelte": {
  "marker": "\n  import type { GameState, CardInstance, PendingSelection } from '$lib/game/types';\n  import { retryImg, preloadBattleArt } from '$lib/img-retry';\n  // >>> v6688-mobile-tools-import\n",
  "pairs": [
   [
    "\n  import type { GameState, CardInstance, PendingSelection } from '$lib/game/types';\n  import { retryImg, preloadBattleArt } from '$lib/img-retry';\n  // >>> v6688-mobile-tools-import\n",
    "\n  import type { GameState, CardInstance, PendingSelection } from '$lib/game/types';\n  import { retryImg } from '$lib/img-retry';\n  // >>> v6688-mobile-tools-import\n"
   ],
   [
    "\n  import { cardThumb } from '$lib/cards/thumb'; // v6.464 小尺寸顯示改用縮圖（失敗由 retryImg 立刻退回官方原圖）\n  import { untrack } from 'svelte';\n  import { modalDrag } from '$lib/modal-drag';   // ⭐v6.420：與桌機版共用同一份拖曳＋邊界夾制\n",
    "\n  import { cardThumb } from '$lib/cards/thumb'; // v6.464 小尺寸顯示改用縮圖（失敗由 retryImg 立刻退回官方原圖）\n  import { modalDrag } from '$lib/modal-drag';   // ⭐v6.420：與桌機版共用同一份拖曳＋邊界夾制\n"
   ],
   [
    "\n  let myPlayer = $derived(game.players[myIdx]);\n  // >>> v6769-preload-my-art\n  // 對戰開始先把自己牌組的小圖抓好，抽到時就不用等（只抓縮圖站，不打本站；手牌內容被伺服器遮住的查不到卡，自然略過）\n  //   ⚠ game 每一步都是新物件 ⇒ 一定要先取成 $derived，換局才重跑（直接讀 game.id 會每一步都停掉重抓）\n  const artGameId = $derived(game.id);\n  $effect(() => {\n    void artGameId; void myIdx;\n    if (pool.size === 0) return;\n    return untrack(() => {\n      const p = game.players[myIdx];\n      const urls = [...p.hand, ...p.deck].map((x) => pool.get(x.cardId)?.imageUrl).filter((u): u is string => !!u);\n      return preloadBattleArt(urls);\n    });\n  });\n  // <<< v6769-preload-my-art\n  let oppPlayer = $derived(game.players[oppIdx]);\n",
    "\n  let myPlayer = $derived(game.players[myIdx]);\n  let oppPlayer = $derived(game.players[oppIdx]);\n"
   ],
   [
    "\n  <div class=\"mp-active-art\">\n    <div class=\"mp-active-face\" data-ph={card?.name}>\n      {#if card?.imageUrl}<img use:retryImg={{ url: card.imageUrl, battleArt: true }} decoding=\"sync\" src={cardThumb(card.imageUrl)} alt={card.name} fetchpriority=\"high\"/>{/if}\n      {@render attachedToolBadge(inst)}\n",
    "\n  <div class=\"mp-active-art\">\n    <div class=\"mp-active-face\">\n      {#if card?.imageUrl}<img use:retryImg={{ url: card.imageUrl, battleArt: true }} src={cardThumb(card.imageUrl)} alt={card.name} fetchpriority=\"high\"/>{/if}\n      {@render attachedToolBadge(inst)}\n"
   ],
   [
    "\n        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-opp-slot\" data-ph={c?.name} onclick={() => onOpenZoom(inst.cardId, inst)}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n            {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} decoding=\"sync\" src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n            {@render attachedToolBadge(inst)}\n",
    "\n        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-opp-slot\" onclick={() => onOpenZoom(inst.cardId, inst)}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n            {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n            {@render attachedToolBadge(inst)}\n"
   ],
   [
    "\n        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-my-slot\" data-ph={c?.name}\n          class:mp-actionable={hasUsableAbility || isEvoTarget} onclick={() => sheet = { type: 'bench', inst }}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} decoding=\"sync\" src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n          {@render attachedToolBadge(inst)}\n",
    "\n        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-my-slot\"\n          class:mp-actionable={hasUsableAbility || isEvoTarget} onclick={() => sheet = { type: 'bench', inst }}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n          {@render attachedToolBadge(inst)}\n"
   ],
   [
    "\n        {@const c = cardOf(inst)}\n        <button class=\"mp-hand-card mp-hand-replay\" data-ph={c?.name} onclick={() => onOpenZoom(inst.cardId, inst)} title={c?.name} aria-label={c?.name ?? '手牌'}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} decoding=\"sync\" src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 0}\n",
    "\n        {@const c = cardOf(inst)}\n        <button class=\"mp-hand-card mp-hand-replay\" onclick={() => onOpenZoom(inst.cardId, inst)} title={c?.name} aria-label={c?.name ?? '手牌'}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 0}\n"
   ],
   [
    "\n        {@const _half = twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool)}\n        <button class=\"mp-hand-card\" data-ph={c?.name} class:mp-playable={playable} disabled={actionBusy} onclick={() => tapHand(inst)} title={c?.name}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} decoding=\"sync\" src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={_half === 0} class:legend-half-r={_half === 1}/>{/if}\n",
    "\n        {@const _half = twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool)}\n        <button class=\"mp-hand-card\" class:mp-playable={playable} disabled={actionBusy} onclick={() => tapHand(inst)} title={c?.name}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={_half === 0} class:legend-half-r={_half === 1}/>{/if}\n"
   ],
   [
    "\n\n  /* v6.769：圖還沒出來（或瀏覽器沒畫出來）時看得到卡名。墊在卡圖下面，圖一出來就蓋住；不影響版面，也不給螢幕閱讀器重複唸。 */\n  [data-ph] { isolation: isolate; }\n  /* 重試中的暗框是半透明的 ⇒ 別讓 alt 和墊底的卡名疊在一起 */\n  [data-ph] > :global(img[data-img-retrying]) { color: transparent; background: transparent; }\n  [data-ph]::before {\n    content: attr(data-ph); content: attr(data-ph) / '';\n    position: absolute; inset: 0; z-index: -1;\n    display: flex; align-items: center; justify-content: center;\n    padding: 2px; box-sizing: border-box; overflow: hidden;\n    color: rgba(255, 255, 255, 0.72);\n    font-size: 10px; line-height: 1.25; text-align: center; overflow-wrap: anywhere; pointer-events: none;\n  }\n\n  /* ── 手牌底部橫向 scroll ─────────────────────────────────────── */\n",
    "\n\n  /* ── 手牌底部橫向 scroll ─────────────────────────────────────── */\n"
   ],
   [
    "\n    overflow: hidden;\n    position: relative;\n  }\n",
    "\n    overflow: hidden;\n  }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n        <div class=\"log-body\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n        <div class=\"log-body\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.753\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.752\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.753\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.752\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.752\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.726\"><ul><li>👥 在一般對戰的房間等待室按「邀請好友進房」，選好友按「邀請」；好友在線上對戰大廳時會跳出確認視窗，按「加入房間」就能直接進來（邀請 60 秒內有效）。</li><li>🪪 名片的「投稿互動」改成預設顯示；互動數是 0 的玩家維持不顯示，自己在名片設定裡切換過的照玩家自己的選擇。</li><li>📱 手機查看名片時，代表榮譽的冠軍／亞軍／4強一定看得到，空間不夠時會省略開賽時段（例如 21:00）。</li><li>🔔 自動配對找到對手時、開局擲硬幣時，都會播放音效。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.726\"><ul><li>👥 在一般對戰的房間等待室按「邀請好友進房」，選好友按「邀請」；好友在線上對戰大廳時會跳出確認視窗，按「加入房間」就能直接進來（邀請 60 秒內有效）。</li><li>🪪 名片的「投稿互動」改成預設顯示；互動數是 0 的玩家維持不顯示，自己在名片設定裡切換過的照玩家自己的選擇。</li><li>📱 手機查看名片時，代表榮譽的冠軍／亞軍／4強一定看得到，空間不夠時會省略開賽時段（例如 21:00）。</li><li>🔔 自動配對找到對手時、開局擲硬幣時，都會播放音效。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.724\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n        <div class=\"log-body\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n        <div class=\"log-body\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.753\">\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.753</span> <b>自動配對：同時開多個分頁、取消後馬上重新配對更穩定</b><br>一般自動配對和積分賽配對，在多個分頁同時使用時更穩定。</summary>\n        <div class=\"log-body\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.724\">\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.769\n",
  "pairs": [
   [
    "6.769\n",
    "6.768\n"
   ]
  ]
 }
};

export function revertV6769IfPresent(path, source) {
  const edit = V6769_EDITS[path];
  let text = revertV6770IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6769 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
