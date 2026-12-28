// v6.772 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.771）。
//   歷史守衛的還原鏈由新到舊：revert-v6771 先呼叫本檔，把 v6.772 的改動退回 v6.771。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6773IfPresent } from './revert-v6773-server-and-seo.mjs';

export const V6772_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.772';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.772';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.771';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "vite.config.js": {
  "marker": "\n\n// v6.772 對戰引擎＋卡片效果獨立成一個檔：沒動引擎的版本，檔名（內容雜湊）不變 ⇒ 玩家更新時不用重抓那 1.5MB。\n//   BATTLE_SHARED＝引擎和其他頁（卡牌、牌組…）都用到的模組，要另放一檔，否則其他頁會被迫載入整包引擎。\n//   清單由 scripts/test-v6772-ui-and-chunks.mjs 用實際的匯入關係核對，多了少了都會紅。\nexport const BATTLE_SHARED = ['cards/energy', 'cards/visibility', 'decks/cardIdMigration', 'game/selection-filter', 'game/types'];\n//   LAYOUT_SHARED＝引擎和每一頁（含首頁）的版型都用到的。只放零匯入的小模組：放了會匯入 svelte 的，整包執行環境會被拉進來，\n//   之後畫面一改、這檔的檔名就變，引擎（匯入這檔）也跟著變，玩家又要重抓。\nexport const LAYOUT_SHARED = ['game/modal-slots', 'game/server-clock'];\nexport function battleChunks(id) {\n  // 每頁都要的兩樣固定位置；不固定的話會被切碎、併進牌組儲存那一檔，首頁就多載好幾檔（≤12，test-v6474 E0）\n  if (id.includes('vite/preload-helper')) return 'layout-shared';\n  if (/[\\\\/]node_modules[\\\\/]svelte[\\\\/]/.test(id)) return 'svelte';\n  const [, f] = id.split('?')[0].replaceAll('\\\\', '/').replace(/\\.ts$/, '').split('/src/lib/');\n  if (!f || !id.split('?')[0].endsWith('.ts')) return undefined;\n  if (LAYOUT_SHARED.includes(f)) return 'layout-shared';\n  if (BATTLE_SHARED.includes(f)) return 'battle-shared';\n  return f === 'game/engine' || f === 'game/effects' || f.startsWith('game/effects/') ? 'battle-engine' : undefined;\n}\n\nexport default defineConfig(({ mode }) => {\n",
  "pairs": [
   [
    "\n\n// v6.772 對戰引擎＋卡片效果獨立成一個檔：沒動引擎的版本，檔名（內容雜湊）不變 ⇒ 玩家更新時不用重抓那 1.5MB。\n//   BATTLE_SHARED＝引擎和其他頁（卡牌、牌組…）都用到的模組，要另放一檔，否則其他頁會被迫載入整包引擎。\n//   清單由 scripts/test-v6772-ui-and-chunks.mjs 用實際的匯入關係核對，多了少了都會紅。\nexport const BATTLE_SHARED = ['cards/energy', 'cards/visibility', 'decks/cardIdMigration', 'game/selection-filter', 'game/types'];\n//   LAYOUT_SHARED＝引擎和每一頁（含首頁）的版型都用到的。只放零匯入的小模組：放了會匯入 svelte 的，整包執行環境會被拉進來，\n//   之後畫面一改、這檔的檔名就變，引擎（匯入這檔）也跟著變，玩家又要重抓。\nexport const LAYOUT_SHARED = ['game/modal-slots', 'game/server-clock'];\nexport function battleChunks(id) {\n  // 每頁都要的兩樣固定位置；不固定的話會被切碎、併進牌組儲存那一檔，首頁就多載好幾檔（≤12，test-v6474 E0）\n  if (id.includes('vite/preload-helper')) return 'layout-shared';\n  if (/[\\\\/]node_modules[\\\\/]svelte[\\\\/]/.test(id)) return 'svelte';\n  const [, f] = id.split('?')[0].replaceAll('\\\\', '/').replace(/\\.ts$/, '').split('/src/lib/');\n  if (!f || !id.split('?')[0].endsWith('.ts')) return undefined;\n  if (LAYOUT_SHARED.includes(f)) return 'layout-shared';\n  if (BATTLE_SHARED.includes(f)) return 'battle-shared';\n  return f === 'game/engine' || f === 'game/effects' || f.startsWith('game/effects/') ? 'battle-engine' : undefined;\n}\n\nexport default defineConfig(({ mode }) => {\n",
    "\n\nexport default defineConfig(({ mode }) => {\n"
   ],
   [
    "\n    // v6.656：依 Rollup 的原始碼估算大小合併小型共用片段，保留首頁 ≤12 個預載的預算。\n    build: { rollupOptions: { output: { experimentalMinChunkSize: 3000, manualChunks: battleChunks } } },\n  };\n",
    "\n    // v6.656：依 Rollup 的原始碼估算大小合併小型共用片段，保留首頁 ≤12 個預載的預算。\n    build: { rollupOptions: { output: { experimentalMinChunkSize: 3000 } } },\n  };\n"
   ]
  ]
 },
 "src/lib/HomeVideo.svelte": {
  "marker": "\n    <p class=\"hv-hint\">\n      <a href={watchUrl} target=\"_blank\" rel=\"noopener noreferrer\">在 YouTube 開啟</a>\n",
  "pairs": [
   [
    "\n    <p class=\"hv-hint\">\n      <a href={watchUrl} target=\"_blank\" rel=\"noopener noreferrer\">在 YouTube 開啟</a>\n",
    "\n    <p class=\"hv-hint\">\n      按下播放鍵才會載入 YouTube 播放器・\n      <a href={watchUrl} target=\"_blank\" rel=\"noopener noreferrer\">在 YouTube 開啟</a>\n"
   ]
  ]
 },
 "src/lib/LobbyUnify.svelte": {
  "marker": "\n  :global(html:not([data-battle-view]) body .lobby .mode-card.mode-card.mode-card .mode-title) { color: var(--ui-text); }\n\n",
  "pairs": [
   [
    "\n  :global(html:not([data-battle-view]) body .lobby .mode-card.mode-card.mode-card .mode-title) { color: var(--ui-text); }\n\n",
    "\n  :global(html:not([data-battle-view]) body .lobby .mode-card.mode-card.mode-card .mode-title) { color: var(--ui-text); }\n  :global(html:not([data-battle-view]) body .lobby .mode-card.mode-card.mode-card .mode-desc) { color: var(--ui-text-muted); }\n\n"
   ],
   [
    "\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .mode-card .mode-title) { font-size: 1.25rem; }\n  /* 本機對戰：兩張玩家卡片等寬吃滿 */\n",
    "\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .mode-card .mode-title) { font-size: 1.25rem; }\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .mode-card .mode-desc) { font-size: 0.95rem; }\n  /* 本機對戰：兩張玩家卡片等寬吃滿 */\n"
   ]
  ]
 },
 "src/lib/cards/cover-url.ts": {
  "marker": "\n  }\n  return `${base}/${url.replace(/\\.png$/, '.webp')}`;   // v6.772 站內封面改用 400px WebP（scripts/gen-covers.py；原檔 7.1MB → 0.7MB）\n}\n",
  "pairs": [
   [
    "\n  }\n  return `${base}/${url.replace(/\\.png$/, '.webp')}`;   // v6.772 站內封面改用 400px WebP（scripts/gen-covers.py；原檔 7.1MB → 0.7MB）\n}\n",
    "\n  }\n  return `${base}/${url}`;\n}\n"
   ]
  ]
 },
 "src/lib/decks/OpeningHandSim.svelte": {
  "marker": "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { expandDeck, dealOpening, drawOne, classifyOpening, basicInOpeningProb, isBasicOf, cardOdds, type SimState } from '$lib/decks/opening-hand';\n\n",
  "pairs": [
   [
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { expandDeck, dealOpening, drawOne, classifyOpening, basicInOpeningProb, isBasicOf, cardOdds, type SimState } from '$lib/decks/opening-hand';\n\n",
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { expandDeck, dealOpening, drawOne, classifyOpening, basicInOpeningProb, isBasicOf, type SimState } from '$lib/decks/opening-hand';\n\n"
   ],
   [
    "\n\n  let showOdds = $state(false);\n  const odds = $derived(showOdds ? cardOdds(deck) : []);\n  const kind = $derived(classifyOpening(st.hand.slice(0, 7)));\n",
    "\n\n  const kind = $derived(classifyOpening(st.hand.slice(0, 7)));\n"
   ],
   [
    "\n\n    <h4 class=\"ohs-h\">每張卡的機率 <button class=\"ohs-link\" aria-expanded={showOdds} onclick={() => (showOdds = !showOdds)}>{showOdds ? '收起' : '打開'}</button></h4>\n    {#if showOdds}\n      <table class=\"ohs-odds\">\n        <thead><tr><th>卡名</th><th>張數</th><th>起手有</th><th>獎賞卡有</th></tr></thead>\n        <tbody>{#each odds as o (o.name)}<tr><td>{o.name}</td><td>{o.count}</td><td>{pct(o.hand)}</td><td>{pct(o.prize)}</td></tr>{/each}</tbody>\n      </table>\n    {/if}\n\n    </div>\n",
    "\n\n    </div>\n"
   ],
   [
    "\n  .ohs-card figcaption { font-size: 0.72rem; line-height: 1.25; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n  .ohs-odds { width: 100%; border-collapse: collapse; font-size: .88rem; font-variant-numeric: tabular-nums; }\n  .ohs-odds th, .ohs-odds td { padding: .35rem .4rem; text-align: right; border-bottom: 1px solid var(--ui-border, #ddd); white-space: nowrap; }\n  .ohs-odds th:first-child, .ohs-odds td:first-child { text-align: left; white-space: normal; overflow-wrap: anywhere; }\n  .ohs-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }\n",
    "\n  .ohs-card figcaption { font-size: 0.72rem; line-height: 1.25; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n  .ohs-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }\n"
   ]
  ]
 },
 "src/lib/decks/opening-hand.ts": {
  "marker": "\n\n/** ⭐v6.772 每一種卡（同名算一種）「起手至少 1 張」「獎賞卡裡至少 1 張」的機率。\n *  起手沒有能放戰鬥場的寶可夢要重抽 ⇒ 兩個都是「留下來的那一副起手」的條件機率：\n *  N＝牌組、S＝能放戰鬥場的張數、c＝這種卡張數。test-v6772-ui 用實際洗牌核對。 */\nexport interface CardOdds { name: string; count: number; hand: number; prize: number }\nexport function cardOdds(deck: readonly SimCard[]): CardOdds[] {\n  const N = deck.length, H = OPENING_HAND, Z = PRIZE_COUNT;\n  if (N < H + Z) return [];\n  const by = new Map<string, { count: number; start: number }>();\n  for (const { card } of deck) {\n    const g = by.get(card.name) ?? { count: 0, start: 0 };\n    g.count += 1; if (canStartActive(card)) g.start += 1;\n    by.set(card.name, g);\n  }\n  const S = [...by.values()].reduce((n, g) => n + g.start, 0);\n  const keep = comb(N, H) - comb(N - S, H);   // 不用重抽的起手有幾種\n  if (keep <= 0) return [];\n  return [...by].map(([name, { count: c, start: s }]) => {\n    // 起手沒有它、但有別的能放戰鬥場\n    const handNone = comb(N - c, H) - comb(N - c - (S - s), H);\n    // 獎賞卡沒有它（不管起手）－ 其中起手要重抽的\n    let redo = 0; const rest = N - S, own = c - s;   // rest＝不能放戰鬥場的張數、own＝其中這種卡\n    for (let j = 0; j <= Math.min(own, H); j++) redo += comb(own, j) * comb(rest - own, H - j) * comb(N - H - (c - j), Z);\n    const prizeNone = comb(N - c, Z) * comb(N - Z, H) - redo;\n    return { name, count: c, hand: 1 - handNone / keep, prize: 1 - prizeNone / (keep * comb(N - H, Z)) };\n  });\n}\n\n/** 這張卡是不是基礎寶可夢（畫面標示用；直接呼叫中央述詞）。 */\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.772 每一種卡（同名算一種）「起手至少 1 張」「獎賞卡裡至少 1 張」的機率。\n *  起手沒有能放戰鬥場的寶可夢要重抽 ⇒ 兩個都是「留下來的那一副起手」的條件機率：\n *  N＝牌組、S＝能放戰鬥場的張數、c＝這種卡張數。test-v6772-ui 用實際洗牌核對。 */\nexport interface CardOdds { name: string; count: number; hand: number; prize: number }\nexport function cardOdds(deck: readonly SimCard[]): CardOdds[] {\n  const N = deck.length, H = OPENING_HAND, Z = PRIZE_COUNT;\n  if (N < H + Z) return [];\n  const by = new Map<string, { count: number; start: number }>();\n  for (const { card } of deck) {\n    const g = by.get(card.name) ?? { count: 0, start: 0 };\n    g.count += 1; if (canStartActive(card)) g.start += 1;\n    by.set(card.name, g);\n  }\n  const S = [...by.values()].reduce((n, g) => n + g.start, 0);\n  const keep = comb(N, H) - comb(N - S, H);   // 不用重抽的起手有幾種\n  if (keep <= 0) return [];\n  return [...by].map(([name, { count: c, start: s }]) => {\n    // 起手沒有它、但有別的能放戰鬥場\n    const handNone = comb(N - c, H) - comb(N - c - (S - s), H);\n    // 獎賞卡沒有它（不管起手）－ 其中起手要重抽的\n    let redo = 0; const rest = N - S, own = c - s;   // rest＝不能放戰鬥場的張數、own＝其中這種卡\n    for (let j = 0; j <= Math.min(own, H); j++) redo += comb(own, j) * comb(rest - own, H - j) * comb(N - H - (c - j), Z);\n    const prizeNone = comb(N - c, Z) * comb(N - Z, H) - redo;\n    return { name, count: c, hand: 1 - handNone / keep, prize: 1 - prizeNone / (keep * comb(N - H, Z)) };\n  });\n}\n\n/** 這張卡是不是基礎寶可夢（畫面標示用；直接呼叫中央述詞）。 */\n",
    "\n\n/** 這張卡是不是基礎寶可夢（畫面標示用；直接呼叫中央述詞）。 */\n"
   ]
  ]
 },
 "src/lib/friends/FriendsPanel.svelte": {
  "marker": "\n    onprofile,\n    /** 未登入時的「登入」按鈕要做什麼；沒給就不顯示按鈕（v6.772）。 */\n    onlogin = null,\n  }: {\n",
  "pairs": [
   [
    "\n    onprofile,\n    /** 未登入時的「登入」按鈕要做什麼；沒給就不顯示按鈕（v6.772）。 */\n    onlogin = null,\n  }: {\n",
    "\n    onprofile,\n  }: {\n"
   ],
   [
    "\n    onprofile?: ((r: FriendRow) => void) | null;\n    onlogin?: (() => void) | null;\n  } = $props();\n",
    "\n    onprofile?: ((r: FriendRow) => void) | null;\n  } = $props();\n"
   ],
   [
    "\n    <!-- 匿名玩家：明講，不做半死的按鈕（後端對匿名一律 401） -->\n    <p class=\"notice\">好友功能要用 <b>email 帳號</b>登入才能使用。</p>\n    {#if onlogin}<button type=\"button\" class=\"fr-login\" onclick={onlogin}>登入</button>{/if}\n  {:else if failKind === 'unsupported'}\n",
    "\n    <!-- 匿名玩家：明講，不做半死的按鈕（後端對匿名一律 401） -->\n    <p class=\"notice\">\n      好友功能需要以 <b>email 帳號</b>登入才能使用。請先從帳號選單（網頁版右上角、手機版底部選單最右邊）建立帳號或登入，再回到這裡。\n    </p>\n  {:else if failKind === 'unsupported'}\n"
   ],
   [
    "\n  .notice a { color: var(--fr-gold); }\n  .fr-login { display: block; width: 100%; max-width: 20rem; min-height: 48px; margin: 14px auto 0; border: 0; border-radius: 12px; background: var(--ui-accent); color: var(--ui-accent-contrast); font: inherit; font-weight: 700; cursor: pointer; }\n  .error { color: var(--fr-danger); font-size: .9rem; }\n",
    "\n  .notice a { color: var(--fr-gold); }\n  .error { color: var(--fr-danger); font-size: .9rem; }\n"
   ]
  ]
 },
 "src/lib/game/log_view.ts": {
  "marker": "\n\n/** ⭐v6.772 整份紀錄變成純文字（設定裡的「複製對戰紀錄」）。只放雙方都看得到的內容：列要用 viewer＝null 建。 */\nexport function logPlainText(rows: readonly LogViewRow[]): string {\n  const out: string[] = [];\n  for (const { row: r } of mergeLogRows(rows)) {\n    if (r.kind === 'turn') { out.push('', `第 ${r.turn} 回合　${r.who}`); continue; }\n    const who = r.who ? r.who + ' ' : '';\n    if (r.head) out.push(who + strip(r.head));\n    r.res.forEach((t, i) => out.push('　・' + (!r.head && i === 0 ? who : '') + strip(t)));\n  }\n  return out.join('\\n').trim();\n}\n\n/** 單獨一句（回放摘要列）：改用詞、去掉開頭的玩家名字。 */\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.772 整份紀錄變成純文字（設定裡的「複製對戰紀錄」）。只放雙方都看得到的內容：列要用 viewer＝null 建。 */\nexport function logPlainText(rows: readonly LogViewRow[]): string {\n  const out: string[] = [];\n  for (const { row: r } of mergeLogRows(rows)) {\n    if (r.kind === 'turn') { out.push('', `第 ${r.turn} 回合　${r.who}`); continue; }\n    const who = r.who ? r.who + ' ' : '';\n    if (r.head) out.push(who + strip(r.head));\n    r.res.forEach((t, i) => out.push('　・' + (!r.head && i === 0 ? who : '') + strip(t)));\n  }\n  return out.join('\\n').trim();\n}\n\n/** 單獨一句（回放摘要列）：改用詞、去掉開頭的玩家名字。 */\n",
    "\n\n/** 單獨一句（回放摘要列）：改用詞、去掉開頭的玩家名字。 */\n"
   ]
  ]
 },
 "src/lib/game/log_wording.ts": {
  "marker": "\n  r(`\\\\[([${TYPES}無])\\\\]`, '【$1】'), after(/(?:基本|任意|^|[^【\\u4e00-\\u9fff])$/, new RegExp(`([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, 'g'), '【$1】'), r(`(戰鬥|備戰|附加的|的|張|個|或|與|無|有|身上)([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, '$1【$2】'), r(`([${TYPES}])屬性(?=寶可夢|能量)`, '【$1】'),\n  [/【?基礎】?寶可夢(?:卡)?/g, '【基礎】寶可夢'], [/【?([12一二]) ?階(?:進化)?】?(?=寶可夢|進化)/g, (_m: string, n: string) => `【${CN[n]}階進化】`], [/【([12])階進化】進化】?(?!寶)/g, '【$1階進化】'], [/進化([一二])階/g, (_m: string, n: string) => `${CN[n]}階進化`],\n  [/寶可夢 ?ex(?![A-Za-z】]) ?/g, '寶可夢【ex】'], [/的 ?ex (?=傷害)/g, '的寶可夢【ex】的'], [/選擇?對手任一寶可夢(?=造成)/g, '選擇 1 隻對手的寶可夢，'],\n",
  "pairs": [
   [
    "\n  r(`\\\\[([${TYPES}無])\\\\]`, '【$1】'), after(/(?:基本|任意|^|[^【\\u4e00-\\u9fff])$/, new RegExp(`([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, 'g'), '【$1】'), r(`(戰鬥|備戰|附加的|的|張|個|或|與|無|有|身上)([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, '$1【$2】'), r(`([${TYPES}])屬性(?=寶可夢|能量)`, '【$1】'),\n  [/【?基礎】?寶可夢(?:卡)?/g, '【基礎】寶可夢'], [/【?([12一二]) ?階(?:進化)?】?(?=寶可夢|進化)/g, (_m: string, n: string) => `【${CN[n]}階進化】`], [/【([12])階進化】進化】?(?!寶)/g, '【$1階進化】'], [/進化([一二])階/g, (_m: string, n: string) => `${CN[n]}階進化`],\n  [/寶可夢 ?ex(?![A-Za-z】]) ?/g, '寶可夢【ex】'], [/的 ?ex (?=傷害)/g, '的寶可夢【ex】的'], [/選擇?對手任一寶可夢(?=造成)/g, '選擇 1 隻對手的寶可夢，'],\n",
    "\n  r(`\\\\[([${TYPES}無])\\\\]`, '【$1】'), after(/(?:基本|任意|^|[^【\\u4e00-\\u9fff])$/, new RegExp(`([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, 'g'), '【$1】'), r(`(戰鬥|備戰|附加的|的|張|個|或|與|無|有|身上)([${TYPES}])(?:屬性)?(?=能量|寶可夢)`, '$1【$2】'), r(`([${TYPES}])屬性(?=寶可夢|能量)`, '【$1】'),\n  [/【?基礎】?寶可夢(?:卡)?/g, '【基礎】寶可夢'], [/【?([12一二]) ?階(?:進化)?】?(?=寶可夢|進化)/g, (_m: string, n: string) => `【${CN[n]}階進化】`], [/【([12])階進化】進化(?!寶)/g, '【$1階進化】'], [/進化([一二])階/g, (_m: string, n: string) => `${CN[n]}階進化`],\n  [/寶可夢 ?ex(?![A-Za-z】]) ?/g, '寶可夢【ex】'], [/的 ?ex (?=傷害)/g, '的寶可夢【ex】的'], [/選擇?對手任一寶可夢(?=造成)/g, '選擇 1 隻對手的寶可夢，'],\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.772';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.772';\n",
    "\n */\nexport const VERSION = '6.771';\n"
   ]
  ]
 },
 "src/routes/+layout.svelte": {
  "marker": "\n  }\n  /* v6.772 沒指定字型的地方（積分賽、卡片詳情…）在 iPhone 會變成襯線字 ⇒ 給全站一個底；牌桌畫面不動。:where 不加權重，各頁自己的設定照舊優先 */\n  :global(:where(html:not([data-battle-view])) body) { font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }\n  :global(:where(html:not([data-battle-view]) :is(button, input, select, textarea))) { font-family: inherit; }\n\n",
  "pairs": [
   [
    "\n  }\n  /* v6.772 沒指定字型的地方（積分賽、卡片詳情…）在 iPhone 會變成襯線字 ⇒ 給全站一個底；牌桌畫面不動。:where 不加權重，各頁自己的設定照舊優先 */\n  :global(:where(html:not([data-battle-view])) body) { font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }\n  :global(:where(html:not([data-battle-view]) :is(button, input, select, textarea))) { font-family: inherit; }\n\n",
    "\n  }\n\n"
   ]
  ]
 },
 "src/routes/+page.svelte": {
  "marker": "\n      <p class=\"subtitle\">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>\n    </div>\n",
  "pairs": [
   [
    "\n      <p class=\"subtitle\">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>\n    </div>\n",
    "\n      <p class=\"subtitle\">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>\n      <p class=\"tagline\">Deck building testing and card database 牌組構築測試與卡牌資料庫</p>\n    </div>\n"
   ],
   [
    "\n        <img src=\"{base}/line-group-qr.png\" alt=\"LINE 群組邀請 QR Code\" class=\"qr-image\" />\n      </div>\n      <div class=\"link-block\">\n        <a class=\"line-button\"\n",
    "\n        <img src=\"{base}/line-group-qr.png\" alt=\"LINE 群組邀請 QR Code\" class=\"qr-image\" />\n        <span class=\"qr-caption\">掃描 QR Code</span>\n      </div>\n      <div class=\"link-block\">\n        <p class=\"link-label\">或點擊連結直接加入：</p>\n        <a class=\"line-button\"\n"
   ],
   [
    "\n        </a>\n      </div>\n",
    "\n        </a>\n        <p class=\"community-hint\">（免費・隨時可退出・歡迎所有玩家）</p>\n      </div>\n"
   ],
   [
    "\n  <footer class=\"disclaimer\">\n    <details>\n    <summary class=\"disclaimer-title\">本站使用須知與免責聲明</summary>\n    <p>本網站（以下簡稱「本站」）為非官方、非營利之寶可夢集換式卡牌遊戲（PTCG）愛好者社群交流與規則演練工具。</p>\n",
    "\n  <footer class=\"disclaimer\">\n    <h3 class=\"disclaimer-title\">本站使用須知與免責聲明</h3>\n    <p>本網站（以下簡稱「本站」）為非官方、非營利之寶可夢集換式卡牌遊戲（PTCG）愛好者社群交流與規則演練工具。</p>\n"
   ],
   [
    "\n    <p>若版權方或相關權利人認為本站之運作有任何不妥之處，或認為特定內容侵害了您的權益，請隨時 <button class=\"link-btn\" onclick={() => showFeedbackModal = true}>點此提交意見</button> 告知。我們將抱持最高誠意，全力配合進行內容修正、移除或關閉相關功能。</p>\n    </details>\n  </footer>\n",
    "\n    <p>若版權方或相關權利人認為本站之運作有任何不妥之處，或認為特定內容侵害了您的權益，請隨時 <button class=\"link-btn\" onclick={() => showFeedbackModal = true}>點此提交意見</button> 告知。我們將抱持最高誠意，全力配合進行內容修正、移除或關閉相關功能。</p>\n  </footer>\n"
   ],
   [
    "\n    letter-spacing: 0.5px;\n  }\n",
    "\n    letter-spacing: 0.5px;\n  }\n  .tagline {\n    color: #666;\n    margin-top: 0;\n  }\n"
   ],
   [
    "\n  }\n  .disclaimer details, .disclaimer details[open],\n  :global(html:not([data-ui-wide])) .disclaimer details, :global(html:not([data-ui-wide])) .disclaimer details[open] { border: 0; background: none; }   /* 不吃上面更新紀錄用的外框與底色 */\n  .disclaimer summary { padding-left: 0; }\n  .disclaimer p {\n",
    "\n  }\n  .disclaimer p {\n"
   ],
   [
    "\n  .disclaimer-title {\n    cursor: pointer;\n    font-size: 1rem;\n",
    "\n  .disclaimer-title {\n    font-size: 1rem;\n"
   ],
   [
    "\n  }\n  .link-block {\n",
    "\n  }\n  .qr-caption {\n    font-size: 0.78rem;\n    color: #555;\n  }\n  .link-block {\n"
   ],
   [
    "\n    min-width: 200px;\n  }\n",
    "\n    min-width: 200px;\n  }\n  .link-label {\n    margin: 0 0 0.6rem 0;\n    color: #2c4a2c;\n    font-size: 0.95rem;\n  }\n"
   ],
   [
    "\n    gap: 0.6rem;\n    background: #047a3a;   /* v6.772 白字對比 5.4（原本 #06C755 只有 2.3） */\n    color: #fff !important;\n",
    "\n    gap: 0.6rem;\n    background: #06C755;\n    color: #fff !important;\n"
   ],
   [
    "\n  .line-button:hover {\n    background: #03642f;\n    transform: translateY(-1px);\n",
    "\n  .line-button:hover {\n    background: #05a847;\n    transform: translateY(-1px);\n"
   ],
   [
    "\n    letter-spacing: 0.05em;\n  }\n",
    "\n    letter-spacing: 0.05em;\n  }\n  .community-hint {\n    margin: 0.6rem 0 0 0;\n    font-size: 0.78rem;\n    color: #5a7a5a;\n  }\n"
   ],
   [
    "\n  .hm-hero-text .subtitle { margin: 0 0 .3rem; }\n\n  /* 更新鈕在版本號旁邊（放不下就換到下一行）：玩家一進站在最上面就按得到 */\n  /* 手機看不到自己螢幕上的 QR Code ⇒ 只留加入按鈕 */\n  @media (max-width: 1023px) { .qr-block { display: none; } }\n  .hm-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .5rem; margin-bottom: .4rem; }\n",
    "\n  .hm-hero-text .subtitle { margin: 0 0 .3rem; }\n  .hm-hero-text .tagline { margin: 0; }\n\n  /* 更新鈕在版本號旁邊（放不下就換到下一行）：玩家一進站在最上面就按得到 */\n  .hm-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .5rem; margin-bottom: .4rem; }\n"
   ],
   [
    "\n    .subtitle { color: var(--ui-text); opacity: 0.88; }\n    .version {\n",
    "\n    .subtitle { color: var(--ui-text); opacity: 0.88; }\n    .tagline { color: var(--ui-text-muted); }\n    .version {\n"
   ],
   [
    "\n    /* ── 玩家社群（左欄，寬度夠 ⇒ QR 與按鈕維持橫排）── */\n    .community-desc { color: var(--ui-text); }\n    .qr-block { background: #fff; }              /* ⚠ 深色主題 QR 底也必須是白的，否則掃不到 */\n\n",
    "\n    /* ── 玩家社群（左欄，寬度夠 ⇒ QR 與按鈕維持橫排）── */\n    .community-desc, .link-label { color: var(--ui-text); }\n    .community-hint { color: var(--ui-text-muted); }\n    .qr-block { background: #fff; }              /* ⚠ 深色主題 QR 底也必須是白的，否則掃不到 */\n    .qr-caption { color: #555; }\n\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .subtitle { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .version { background: var(--ui-accent-soft); color: var(--ui-link); border-color: var(--ui-border); }\n",
    "\n  :global(html:not([data-ui-wide])) .subtitle { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .tagline { color: var(--ui-text-muted); }\n  :global(html:not([data-ui-wide])) .version { background: var(--ui-accent-soft); color: var(--ui-link); border-color: var(--ui-border); }\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) main > :global(.hv-section) :global(.hv-hint a) { color: var(--ui-link); }\n  :global(html:not([data-ui-wide])) .community-desc { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .qr-block { background: #fff; }\n  :global(html:not([data-ui-wide])) .changelog-outer > summary h2::before { color: var(--ui-text-muted); }\n",
    "\n  :global(html:not([data-ui-wide])) main > :global(.hv-section) :global(.hv-hint a) { color: var(--ui-link); }\n  :global(html:not([data-ui-wide])) .community-desc,\n  :global(html:not([data-ui-wide])) .link-label { color: var(--ui-text); }\n  :global(html:not([data-ui-wide])) .community-hint { color: var(--ui-text-muted); }\n  :global(html:not([data-ui-wide])) .qr-block { background: #fff; }\n  :global(html:not([data-ui-wide])) .qr-caption { color: #555; }\n  :global(html:not([data-ui-wide])) .changelog-outer > summary h2::before { color: var(--ui-text-muted); }\n"
   ]
  ]
 },
 "src/routes/card/[id]/+page.svelte": {
  "marker": "\n  <nav class=\"links\">\n    <a href=\"{base}/cards?set={card.setCode}\">← 「{card.setCode}」全部卡牌</a>\n    <a href=\"{base}/deck-posts?q={encodeURIComponent(card.name)}\">🔍 用「{card.name}」的公開牌組</a>\n    <a href=\"{base}/decks\">🧩 牌組編輯器 →</a>\n  </nav>\n",
  "pairs": [
   [
    "\n  <nav class=\"links\">\n    <a href=\"{base}/cards?set={card.setCode}\">← 「{card.setCode}」全部卡牌</a>\n    <a href=\"{base}/deck-posts?q={encodeURIComponent(card.name)}\">🔍 用「{card.name}」的公開牌組</a>\n    <a href=\"{base}/decks\">🧩 牌組編輯器 →</a>\n  </nav>\n",
    "\n  <nav class=\"links\">\n    <a href=\"{base}/cards?set={card.setCode}\">← 在卡牌資料庫查看「{card.setCode}」全部卡牌</a>\n    <a href=\"{base}/deck-posts?q={encodeURIComponent(card.name)}\">🔍 查看投入「{card.name}」的公開牌組與實戰復盤</a>\n    <a href=\"{base}/decks\">前往牌組編輯器 →</a>\n  </nav>\n"
   ],
   [
    "\n  .dmg { margin-left: auto; font-weight: 800; color: #c0392b; }\n  .links { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 26px; font-size: 14px; }\n  .links a { flex: 1 1 14rem; box-sizing: border-box; min-height: 44px; display: flex; align-items: center; justify-content: center; text-align: center; padding: 6px 12px; border: 1px solid currentColor; border-radius: 10px; color: #c0392b; text-decoration: none; }\n  .foot { margin-top: 18px; font-size: 12px; color: #666; text-align: center; }   /* ⭐v6.468 #999 對比 2.6 太淡 */\n",
    "\n  .dmg { margin-left: auto; font-weight: 800; color: #c0392b; }\n  .links { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-top: 26px; font-size: 14px; }\n  .links a { color: #c0392b; text-decoration: none; }\n  .foot { margin-top: 18px; font-size: 12px; color: #666; text-align: center; }   /* ⭐v6.468 #999 對比 2.6 太淡 */\n"
   ]
  ]
 },
 "src/routes/cards/+page.svelte": {
  "marker": "\n\n<main style=\"display:contents\">\n{#if data.mode === 'index'}\n",
  "pairs": [
   [
    "\n\n<main style=\"display:contents\">\n{#if data.mode === 'index'}\n",
    "\n\n{#if data.mode === 'index'}\n"
   ],
   [
    "\n\n  {@const totalAllCards = STANDARD_CARD_COUNT}\n  <!-- ⭐v6.772 第一列就是搜尋：送出後到「全部卡牌」並帶上關鍵字（/cards?set=ALL&q=…） -->\n  <form class=\"allSearch\" action=\"{base}/cards\" method=\"get\" role=\"search\">\n    <input type=\"hidden\" name=\"set\" value=\"ALL\" />\n    <input type=\"search\" name=\"q\" placeholder=\"搜尋卡名、招式、特性\" aria-label=\"搜尋全部卡牌\" />\n    <button type=\"submit\">搜尋</button>\n    <a href=\"{base}/cards?set=ALL\">看全部 {totalAllCards} 張</a>\n  </form>\n\n",
    "\n\n  <!-- ═══════════════ ALL (virtual aggregator) ═══════════════ -->\n  {@const totalAllCards = STANDARD_CARD_COUNT}\n  <div class=\"markSection\">\n    <h2 class=\"markHeader\">\n      <span class=\"markBadge mark-ALL\">★</span>\n      <span>全部 · 合併 {MARKS_LABEL} 所有卡包</span>\n    </h2>\n    <div class=\"setGrid\">\n      <a class=\"setTile setTileAll\" href=\"{base}/cards?set=ALL\">\n        <img src=\"{base}/covers/ALL.svg\" alt=\"全部卡牌\" loading=\"lazy\" />\n        <div class=\"setInfo\">\n          <div class=\"setCode\">ALL</div>\n          <div class=\"setName\">全部 {MARKS_LABEL} 卡牌</div>\n          <div class=\"setCount\">{totalAllCards} 張</div>\n        </div>\n      </a>\n    </div>\n  </div>\n\n"
   ],
   [
    "\n{/if}\n</main>\n\n",
    "\n{/if}\n\n"
   ],
   [
    "\n  .mark-J { background: #f59e0b; color: #1a1a1a; }\n  /* v4.77 日版搶先 M5 — 紅橘漸層 + 內含 M 文字（不是徽章樣式，這裡是 1.6em 寬度容器） */\n",
    "\n  .mark-J { background: #f59e0b; color: #1a1a1a; }\n  .mark-ALL {\n    background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 55%, #f59e0b 100%);\n  }\n  /* v4.77 日版搶先 M5 — 紅橘漸層 + 內含 M 文字（不是徽章樣式，這裡是 1.6em 寬度容器） */\n"
   ],
   [
    "\n  /* Highlight the ALL aggregator tile so it stands out from real packs */\n\n",
    "\n  /* Highlight the ALL aggregator tile so it stands out from real packs */\n  .setTileAll {\n    border-color: transparent;\n    background:\n      linear-gradient(#fff, #fff) padding-box,\n      linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box;\n    border: 2px solid transparent;\n  }\n  .setTileAll:hover {\n    box-shadow: 0 6px 18px rgba(139, 92, 246, 0.25);\n    border-color: transparent;\n  }\n  .setTileAll .setCode {\n    color: #6d28d9;\n    font-weight: 700;\n  }\n\n"
   ],
   [
    "\n    .setCode, .setCount, .setDate { color: var(--ui-text-muted); }\n\n",
    "\n    .setCode, .setCount, .setDate { color: var(--ui-text-muted); }\n    .setTileAll {\n      background:\n        linear-gradient(var(--ui-bg-elev), var(--ui-bg-elev)) padding-box,\n        linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box;\n      border: 2px solid transparent;\n    }\n    .setTileAll .setCode { color: var(--ui-violet); }   /* ⭐v6.512 原 #8b5cf6 在深色底只有 2.3、淺色底 3.7 */\n\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .setDate { color: var(--ui-text-muted); }\n  :global(html:not([data-ui-wide])) .controls { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }\n",
    "\n  :global(html:not([data-ui-wide])) .setDate { color: var(--ui-text-muted); }\n  :global(html:not([data-ui-wide])) .setTileAll { background: linear-gradient(var(--ui-bg-elev), var(--ui-bg-elev)) padding-box,\n        linear-gradient(135deg, #3b82f6, #8b5cf6, #f59e0b) border-box; border-color: transparent; }\n  :global(html:not([data-ui-wide])) .setTileAll .setCode { color: var(--ui-violet); }   /* ⭐v6.512 */\n  :global(html:not([data-ui-wide])) .controls { background: var(--ui-bg-elev); border-color: var(--ui-border); box-shadow: var(--ui-shadow); }\n"
   ],
   [
    "\n  /* <<< v6656-aligned-filter-rows */\n  /* v6.772 卡包列表最上面的搜尋列（顏色用 --ui-*，深淺主題共用） */\n  .allSearch { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; width: calc(100% - 2rem); max-width: 1200px; box-sizing: border-box; margin: 0 auto 1.2rem; padding: .8rem 1rem; background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; }\n  @media (max-width: 1023px) { .allSearch { width: calc(100% - 24px); } }\n  .allSearch input[type='search'] { flex: 1 1 16rem; min-width: 0; min-height: 44px; font-size: 16px; }\n  .allSearch button { min-height: 44px; padding: 0 1.2rem; border: 0; border-radius: 8px; background: var(--ui-accent); color: var(--ui-accent-contrast); font: inherit; font-weight: 700; cursor: pointer; }\n  .allSearch a { min-height: 44px; display: inline-flex; align-items: center; color: var(--ui-link); font-weight: 600; }\n</style>\n",
    "\n  /* <<< v6656-aligned-filter-rows */\n</style>\n"
   ]
  ]
 },
 "src/routes/deck-posts/+page.svelte": {
  "marker": "\n  // >>> v6594-deck-post-thumbs\n  import { splitNoteSource } from '$lib/deck-posts/note-source';\n  import { cardThumb } from '$lib/cards/thumb';   // ⭐v6.594 明細縮圖（全站單一來源；後台切官方原圖時照政策走原圖）\n",
  "pairs": [
   [
    "\n  // >>> v6594-deck-post-thumbs\n  import { splitNoteSource } from '$lib/deck-posts/note-source';\n  import { cardThumb } from '$lib/cards/thumb';   // ⭐v6.594 明細縮圖（全站單一來源；後台切官方原圖時照政策走原圖）\n",
    "\n  // >>> v6594-deck-post-thumbs\n  import { cardThumb } from '$lib/cards/thumb';   // ⭐v6.594 明細縮圖（全站單一來源；後台切官方原圖時照政策走原圖）\n"
   ],
   [
    "\n                  </div>\n                {:else if p.notes && splitNoteSource(p.notes).text}\n                  <p class=\"notes\">{splitNoteSource(p.notes).text}</p>\n                {/if}\n",
    "\n                  </div>\n                {:else if p.notes}\n                  <p class=\"notes\">{p.notes}</p>\n                {/if}\n"
   ],
   [
    "\n              <option value={m.archetype}>\n                📊 {m.archetype}{m.winRate !== null ? ` ｜ 勝率 ${Math.round(m.winRate * 100)}%（${m.games} 場）` : ''}{m.topCuts > 0 ? ` ｜ ${m.topCuts}🏆` : ''}{m.postCount > 0 ? ` ｜ ${m.postCount} 篇` : ''}\n              </option>\n",
    "\n              <option value={m.archetype}>\n                📊 {m.archetype}{m.winRate !== null ? ` ｜ 勝率 ${Math.round(m.winRate * 100)}%` : ''}{m.topCuts > 0 ? ` ｜ ${m.topCuts}🏆` : ''}{m.postCount > 0 ? ` ｜ ${m.postCount} 篇` : ''}\n              </option>\n"
   ],
   [
    "\n              <span class=\"meta-arch\">{m.archetype}</span>\n              {#if m.winRate !== null}<span class=\"meta-wr\">勝率 {Math.round(m.winRate * 100)}%（{m.games} 場）</span>{/if}\n              {#if m.topCuts > 0}<span class=\"meta-cut\">{m.topCuts}🏆</span>{/if}\n",
    "\n              <span class=\"meta-arch\">{m.archetype}</span>\n              {#if m.winRate !== null}<span class=\"meta-wr\">勝率 {Math.round(m.winRate * 100)}%</span>{/if}\n              {#if m.topCuts > 0}<span class=\"meta-cut\">{m.topCuts}🏆</span>{/if}\n"
   ],
   [
    "\n                </div>\n                {#if p.notes && splitNoteSource(p.notes).text}\n                  <p class=\"notes\">{splitNoteSource(p.notes).text}</p>\n                {/if}\n",
    "\n                </div>\n                {#if p.notes}\n                  <p class=\"notes\">{p.notes}</p>\n                {/if}\n"
   ],
   [
    "\n        {#if openPost.notes}\n          {@const src = splitNoteSource(openPost.notes)}\n          <p class=\"notes-full\">{src.text}{#if src.url}&nbsp;<a href={src.url} target=\"_blank\" rel=\"noopener noreferrer nofollow\">來源 ↗</a>{/if}</p>\n        {/if}\n",
    "\n        {#if openPost.notes}\n          <p class=\"notes-full\">{openPost.notes}</p>\n        {/if}\n"
   ],
   [
    "\n    .sorts button { min-height: 44px; }\n    .filter { min-height: 40px; }\n    .filter input { width: 20px; height: 20px; }\n  }\n",
    "\n    .sorts button { min-height: 44px; }\n    .filter { min-height: 32px; }\n  }\n"
   ],
   [
    "\n  /* <<< v6594-deck-post-thumbs-css */\n  .author-card-trig { position: relative; display: inline-flex; align-items: center; justify-content: center; padding: 0 4px; border-radius: 5px; cursor: pointer; font-size: .78rem; opacity: .88; flex-shrink: 0; }\n  .author-card-trig::after { content: ''; position: absolute; inset: -11px -8px; }   /* 可點範圍約 40px，外觀不變 */\n  .author-card-trig:hover { background: rgba(128,128,128,.2); opacity: 1; }\n",
    "\n  /* <<< v6594-deck-post-thumbs-css */\n  .author-card-trig { display: inline-flex; align-items: center; justify-content: center; padding: 0 4px; border-radius: 5px; cursor: pointer; font-size: .78rem; opacity: .88; flex-shrink: 0; }\n  .author-card-trig:hover { background: rgba(128,128,128,.2); opacity: 1; }\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n  const showFilters = $derived(!narrowView.current || filtersOpen);\n  /** ⭐v6.772 桌機平常只露出「分類、屬性」兩列，其他收在「更多篩選」（第一張卡才看得到）；手機照舊一次全開。條件收起來照樣生效，按鈕上有數字。 */\n  const showMoreFilters = $derived(filtersOpen);\n  const moreFilterCount = $derived(activeFilterCount - selectedCategories.size - selectedTypes.size);\n  // <<< v6497-mobile-filter-fold\n",
  "pairs": [
   [
    "\n  const showFilters = $derived(!narrowView.current || filtersOpen);\n  /** ⭐v6.772 桌機平常只露出「分類、屬性」兩列，其他收在「更多篩選」（第一張卡才看得到）；手機照舊一次全開。條件收起來照樣生效，按鈕上有數字。 */\n  const showMoreFilters = $derived(filtersOpen);\n  const moreFilterCount = $derived(activeFilterCount - selectedCategories.size - selectedTypes.size);\n  // <<< v6497-mobile-filter-fold\n",
    "\n  const showFilters = $derived(!narrowView.current || filtersOpen);\n  // <<< v6497-mobile-filter-fold\n"
   ],
   [
    "\n        </div>\n        {#if showMoreFilters}\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"標籤\">\n",
    "\n        </div>\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"標籤\">\n"
   ],
   [
    "\n        </div>\n        {/if}\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"屬性\">\n",
    "\n        </div>\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"屬性\">\n"
   ],
   [
    "\n        </div>\n        {#if !narrowView.current}\n          <button type=\"button\" class=\"pk-more-toggle\" class:has-active={moreFilterCount > 0}\n            aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>{filterToggleLabel(moreFilterCount, filtersOpen).replace('篩選', '更多篩選')}</button>\n        {/if}\n        {#if showMoreFilters}\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"階段\">\n",
    "\n        </div>\n        <div class=\"pk-chip-row\" role=\"group\" aria-label=\"階段\">\n"
   ],
   [
    "\n        </div>\n        {/if}\n        {/if}<!-- v6497-mobile-filter-toggle -->\n",
    "\n        </div>\n        {/if}<!-- v6497-mobile-filter-toggle -->\n"
   ],
   [
    "\n      {:else}\n        <p class=\"muted\">{#if activeFilterCount > 0 || search.trim()}符合 {filteredPool.length} 張{/if}</p>\n        <ul class=\"picker-list\">\n",
    "\n      {:else}\n        <p class=\"muted\">符合 {filteredPool.length} 張</p>\n        <ul class=\"picker-list\">\n"
   ],
   [
    "\n  .pk-filters > :global(.cost-filters) { flex-basis: auto; }\n  /* ⭐v6.772 桌機「更多篩選」 */\n  @media (min-width: 601px) {\n    .pk-more-toggle { align-self: flex-start; min-height: 34px; padding: 0 .9rem; border: 1px solid var(--ui-border); border-radius: 8px; background: var(--ui-bg-elev); color: var(--ui-text); font: inherit; font-size: .88rem; font-weight: 600; cursor: pointer; }\n    .pk-more-toggle.has-active { border-color: var(--ui-accent); color: var(--ui-link); background: var(--ui-accent-soft); }\n  }\n</style>\n",
    "\n  .pk-filters > :global(.cost-filters) { flex-basis: auto; }\n</style>\n"
   ]
  ]
 },
 "src/routes/friends/+page.svelte": {
  "marker": "\n  import FriendsPanel from '$lib/friends/FriendsPanel.svelte';\n  import { accountMenuRequest } from '$lib/account/account-store';\n  import DmPanel from './DmPanel.svelte';\n",
  "pairs": [
   [
    "\n  import FriendsPanel from '$lib/friends/FriendsPanel.svelte';\n  import { accountMenuRequest } from '$lib/account/account-store';\n  import DmPanel from './DmPanel.svelte';\n",
    "\n  import FriendsPanel from '$lib/friends/FriendsPanel.svelte';\n  import DmPanel from './DmPanel.svelte';\n"
   ],
   [
    "\n<main>\n  <FriendsPanel {head} {foot} ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={afterAct} onprofile={openFriendProfile} onlogin={() => accountMenuRequest.update((n) => n + 1)} />\n  <PlayerProfileModal open={!!profileTarget} target={profileTarget} viewerUid={profileViewerUid} getAuthCtx={ctx} onclose={() => { profileTarget = null; }} />\n",
    "\n<main>\n  <FriendsPanel {head} {foot} ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={afterAct} onprofile={openFriendProfile} />\n  <PlayerProfileModal open={!!profileTarget} target={profileTarget} viewerUid={profileViewerUid} getAuthCtx={ctx} onclose={() => { profileTarget = null; }} />\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import \"$lib/game/card-back.css\";\n  import { buildLogView, buildLogNames, logLineText, logPlainText, type LogViewEntry } from '$lib/game/log_view';   // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞\n  import LogRow from '$lib/game/LogRow.svelte';\n",
  "pairs": [
   [
    "\n  import \"$lib/game/card-back.css\";\n  import { buildLogView, buildLogNames, logLineText, logPlainText, type LogViewEntry } from '$lib/game/log_view';   // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞\n  import LogRow from '$lib/game/LogRow.svelte';\n",
    "\n  import \"$lib/game/card-back.css\";\n  import { buildLogView, buildLogNames, logLineText, type LogViewEntry } from '$lib/game/log_view';   // ⭐v6.758 對戰紀錄：時間軸排版＋官方用詞\n  import LogRow from '$lib/game/LogRow.svelte';\n"
   ],
   [
    "\n  let myName      = $state(_lastMyName);\n  /** v6.772 訪客名稱：確定沒登入、又沒填過名稱才給 ⇒ 大廳的按鈕直接能按。只放記憶體、不存檔（積分賽頁讀同一格存檔，不可以把它帶進登入帳號）。 */\n  let guestName = '';\n  function useGuestName(anon: boolean) {\n    if (!anon) { if (guestName && myName === guestName) myName = ''; guestName = ''; return; }\n    try { guestName ||= sessionStorage.getItem('ptcg-tw-sim:guestName') ?? ''; } catch { /* 隱私模式 */ }   // 同一個分頁重新整理後名稱不變\n    guestName ||= '訪客' + String(1000 + Math.floor(Math.random() * 9000));\n    try { sessionStorage.setItem('ptcg-tw-sim:guestName', guestName); } catch { /* 同上 */ }\n    if (!myName.trim()) myName = guestName;\n  }\n  let myDeckId    = $state('');           // 在房間內選牌組用\n  // 訪客當場綁定 Google 時 onAuthStateChanged 不一定會再叫一次 ⇒ 看登入狀態，變成會員就收掉訪客名稱\n  $effect(() => { if (firebaseUser && !isAnonymous) untrack(() => useGuestName(false)); });\n  let roomNameInput = $state(_lastRoomName);  // v5.311: 預設沿用上次房間名\n",
    "\n  let myName      = $state(_lastMyName);\n  let myDeckId    = $state('');           // 在房間內選牌組用\n  let roomNameInput = $state(_lastRoomName);  // v5.311: 預設沿用上次房間名\n"
   ],
   [
    "\n    try {\n      if (myName && !guestName.includes(myName)) localStorage.setItem('ptcg-tw-sim:lastMyName', myName);   // 逐字刪訪客名稱時的殘字也不存\n      if (roomNameInput) localStorage.setItem('ptcg-tw-sim:lastRoomName', roomNameInput);\n",
    "\n    try {\n      if (myName) localStorage.setItem('ptcg-tw-sim:lastMyName', myName);\n      if (roomNameInput) localStorage.setItem('ptcg-tw-sim:lastRoomName', roomNameInput);\n"
   ],
   [
    "\n  let openRooms = $state<Room[]>([]);\n  let openRoomsReady = $state(false);   // v6.772 第一次讀到之前不說「沒有房間」\n  let openRoomsErr = $state('');\n",
    "\n  let openRooms = $state<Room[]>([]);\n  let openRoomsErr = $state('');\n"
   ],
   [
    "\n  // ⭐v6.735 站長 2026-12-19：結算視窗的「匯出 log（.txt／.json）」拿掉（復盤檔已涵蓋完整對戰紀錄，可在「開始對戰 → 🎞️ 復盤」逐步回看）。\n\n  // v6.772 設定裡的「複製對戰紀錄」：只複製雙方都看得到的內容（自己抽到什麼不會跟著貼出去）\n  let logCopied = $state('');\n  async function copyBattleLog() {\n    try { await navigator.clipboard.writeText(logPlainText(buildLogView(logShown, null, logNames))); logCopied = '✅ 已複製'; }\n    catch { logCopied = '⚠️ 這個瀏覽器不給複製'; }\n    setTimeout(() => { logCopied = ''; }, 2500);\n  }\n\n",
    "\n  // ⭐v6.735 站長 2026-12-19：結算視窗的「匯出 log（.txt／.json）」拿掉（復盤檔已涵蓋完整對戰紀錄，可在「開始對戰 → 🎞️ 復盤」逐步回看）。\n\n"
   ],
   [
    "\n      if (u) authInitializing = false;\n      if (u && !u.isAnonymous) useGuestName(false);   // v6.772 先收掉訪客名稱再回房間\n      void rkReturnToUnfinished(!u || u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n",
    "\n      if (u) authInitializing = false;\n      void rkReturnToUnfinished(!u || u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n"
   ],
   [
    "\n      }\n      useGuestName(u.isAnonymous);   // v6.772\n      // v4.925：跟著 user 變化同步雲端牌組（修「換帳號後仍顯示舊牌組」bug）。\n",
    "\n      }\n      // v4.925：跟著 user 變化同步雲端牌組（修「換帳號後仍顯示舊牌組」bug）。\n"
   ],
   [
    "\n      await linkWithCredential(auth.currentUser!, credential);\n      googleAuthRevision.update((v) => v + 1);   // 綁定不會再通知登入狀態 ⇒ 和牌組頁一樣自己通知\n      showAuthModal = false;\n",
    "\n      await linkWithCredential(auth.currentUser!, credential);\n      showAuthModal = false;\n"
   ],
   [
    "\n        (rooms, raw) => {\n          openRooms = rooms; openRoomsErr = ''; openRoomsReady = true;\n          // v6.525：自己的房不套「給別人看」的過濾（死房／過久／私密房），從未過濾的原始列表找\n",
    "\n        (rooms, raw) => {\n          openRooms = rooms; openRoomsErr = '';\n          // v6.525：自己的房不套「給別人看」的過濾（死房／過久／私密房），從未過濾的原始列表找\n"
   ],
   [
    "\n    const text = chatInput.trim();\n    if (!text || !roomCode) return;\n    try {\n      await sendMessage(roomCode, myName.trim() || roomData?.seats[mySeatIdx]?.name || '玩家', text);\n      chatInput = '';\n",
    "\n    const text = chatInput.trim();\n    if (!text || !roomCode || !myName.trim()) return;\n    try {\n      await sendMessage(roomCode, myName.trim(), text);\n      chatInput = '';\n"
   ],
   [
    "\n      const label = pendingSelection?.params?.label as string | undefined;\n      if (label && /[？?]$/.test(label)) return label;   // v6.772 本身就是問句（先處理哪一項？）⇒ 不再接「：選擇效果」\n      return label ? `${label}：選擇效果` : '選擇效果';\n",
    "\n      const label = pendingSelection?.params?.label as string | undefined;\n      return label ? `${label}：選擇效果` : '選擇效果';\n"
   ],
   [
    "\n    <!-- ⭐v6.507 全站頁首統一：標題 → 副標（v6.733 帳號列搬到全站帳號區塊） -->\n    <PageHeader title=\"⚔️ 開始對戰\" />\n    {#if !poolReady}<p class=\"muted\">載入卡池中…</p>{/if}\n",
    "\n    <!-- ⭐v6.507 全站頁首統一：標題 → 副標（v6.733 帳號列搬到全站帳號區塊） -->\n    <PageHeader title=\"⚔️ 開始對戰\" sub=\"選擇對戰方式\" />\n    {#if !poolReady}<p class=\"muted\">載入卡池中…</p>{/if}\n"
   ],
   [
    "\n      <button class=\"mode-card\" onclick={() => mode='local'} disabled={!poolReady || replayLoading}>\n        <div class=\"mode-icon\">🤖</div>\n        <div class=\"mode-title\">AI 練習・同機雙人</div>\n      </button>\n",
    "\n      <button class=\"mode-card\" onclick={() => mode='local'} disabled={!poolReady || replayLoading}>\n        <div class=\"mode-icon\">🖥️</div>\n        <div class=\"mode-title\">本機雙人對戰</div>\n        <div class=\"mode-desc\">同一台裝置輪流操作，或和 AI 練習</div>\n      </button>\n"
   ],
   [
    "\n        <div class=\"mode-title\">線上連線對戰</div>\n      </button>\n",
    "\n        <div class=\"mode-title\">線上連線對戰</div>\n        <div class=\"mode-desc\">各自裝置，即時對戰</div>\n      </button>\n"
   ],
   [
    "\n        {#if replayLobbyMsg}<p class=\"replay-msg\">{replayLobbyMsg}</p>{/if}\n        <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.online} onclick={() => toggleReplayFold('online')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.online ? '▾' : '▸'}</span>🌐 線上連線對戰<span class=\"muted replay-hint\">（{replayList.length} 場）</span></button></h4>\n        {#if !replayFold.online}\n",
    "\n        {#if replayLobbyMsg}<p class=\"replay-msg\">{replayLobbyMsg}</p>{/if}\n        <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.online} onclick={() => toggleReplayFold('online')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.online ? '▾' : '▸'}</span>🌐 線上連線對戰<span class=\"muted replay-hint\">（存在這台裝置，最近 {MAX_SAVED_REPLAYS} 場{replayFold.online ? '' : '・目前 ' + replayList.length + ' 場'}）</span></button></h4>\n        {#if !replayFold.online}\n"
   ],
   [
    "\n        {#if myTournMatches}\n          <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.tourn} onclick={() => toggleReplayFold('tourn')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.tourn ? '▾' : '▸'}</span>🏆 我的錦標賽對戰<span class=\"muted replay-hint\">{myTournMatches.needLogin ? '' : `（${myTournMatches.matches.length} 場）`}</span></button></h4>\n          {#if !replayFold.tourn}\n",
    "\n        {#if myTournMatches}\n          <h4 class=\"replay-sub\"><button type=\"button\" class=\"replay-fold-btn\" aria-expanded={replayFold.tourn} onclick={() => toggleReplayFold('tourn')}><span class=\"replay-fold-arrow\" aria-hidden=\"true\">{replayFold.tourn ? '▾' : '▸'}</span>🏆 我的錦標賽對戰<span class=\"muted replay-hint\">（最近 10 場，跟著帳號{replayFold.tourn || myTournMatches.needLogin ? '' : '・目前 ' + myTournMatches.matches.length + ' 場'}）</span></button></h4>\n          {#if !replayFold.tourn}\n"
   ],
   [
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑 -->\n    <PageHeader title={aiPlayerIndex === 1 ? '🤖 和 AI 對戰' : '🖥️ 本機雙人對戰'}>\n      {#snippet actions()}<button class=\"back-btn\" onclick={() => mode=null}>← 返回</button>{/snippet}\n",
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑 -->\n    <PageHeader title=\"🖥️ 本機雙人對戰\" sub=\"遊戲開始時會擲硬幣決定先後手\">\n      {#snippet actions()}<button class=\"back-btn\" onclick={() => mode=null}>← 返回</button>{/snippet}\n"
   ],
   [
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑（在房間裡不顯示，理由同上） -->\n    <PageHeader title=\"🌐 線上連線對戰\">\n      {#snippet actions()}\n",
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑（在房間裡不顯示，理由同上） -->\n    <PageHeader title=\"🌐 線上連線對戰\" sub=\"建立或加入房間，與其他玩家即時對戰\">\n      {#snippet actions()}\n"
   ],
   [
    "\n          <span class=\"name-label\">玩家名稱</span>\n          <input class=\"name-input\" placeholder=\"輸入你的名稱\" aria-label=\"你的名稱\" bind:value={myName} onblur={() => { if (guestName && !myName.trim()) myName = guestName; }} />\n        </label>\n",
    "\n          <span class=\"name-label\">玩家名稱</span>\n          <input class=\"name-input\" placeholder=\"輸入你的名稱\" aria-label=\"你的名稱\" bind:value={myName} />\n        </label>\n"
   ],
   [
    "\n                  <span class=\"cri-title\">自動配對（標準賽）</span>\n                </span>\n",
    "\n                  <span class=\"cri-title\">自動配對（標準賽）</span>\n                  <span class=\"cri-sub\">選好牌組就幫你找對手，雙方接受後自動開房對戰（限登入玩家）</span>\n                </span>\n"
   ],
   [
    "\n                <span class=\"cri-title\">建立新房間</span>\n              </span>\n",
    "\n                <span class=\"cri-title\">建立新房間</span>\n                <span class=\"cri-sub\">產生房號等對手加入（可選練習 / 私密房）</span>\n              </span>\n"
   ],
   [
    "\n              </div>\n            {/each}\n          </div>\n        {/if}\n",
    "\n              </div>\n            {/each}\n            <p class=\"mor-hint\">也可以直接開新房間；開新房時，這個瀏覽器裡已經沒在用、還沒開打的舊房會自動關掉，別人就不會進去空等。</p>\n          </div>\n        {/if}\n"
   ],
   [
    "\n        <div class=\"open-rooms-section\">\n          <h3>🌐 等待中的房間{#if openRoomsReady}（{lobbyRooms.length}）{/if}</h3>\n          {#if openRoomsErr}\n",
    "\n        <div class=\"open-rooms-section\">\n          <h3>🌐 等待中的房間（{lobbyRooms.length}）</h3>\n          {#if openRoomsErr}\n"
   ],
   [
    "\n          {#if lobbyRooms.length === 0 && !openRoomsErr}\n            <p class=\"muted small\">{openRoomsReady ? '目前沒有等待中的房間' : '⏳ 讀取中…'}</p>\n          {:else if lobbyRooms.length > 0}\n",
    "\n          {#if lobbyRooms.length === 0 && !openRoomsErr}\n            <p class=\"muted small\">目前沒有等待中的房間</p>\n          {:else if lobbyRooms.length > 0}\n"
   ],
   [
    "\n                  </div>\n                  <!-- ⚠ 等待中的房間永遠不顯示任何牌組／場面資訊：雙方已選牌組但還沒開打，\n",
    "\n                  </div>\n                  {#if !myName.trim()}<div class=\"or-hint\">↑ 請先在上方填寫玩家名稱才能加入</div>{/if}\n                  <!-- ⚠ 等待中的房間永遠不顯示任何牌組／場面資訊：雙方已選牌組但還沒開打，\n"
   ],
   [
    "\n        <div class=\"open-rooms-section\">\n          <h3>👁 對戰中的房間{#if openRoomsReady}（{playingRooms.length}）{/if}</h3>\n          {#if playingRooms.length === 0}\n            <p class=\"muted small\">{openRoomsReady ? '目前無進行中且開放觀戰的房間。' : openRoomsErr ? '讀取失敗' : '⏳ 讀取中…'}</p>\n          {:else}\n",
    "\n        <div class=\"open-rooms-section\">\n          <h3>👁 對戰中的房間（{playingRooms.length}）</h3>\n          {#if playingRooms.length === 0}\n            <p class=\"muted small\">目前無進行中且開放觀戰的房間。</p>\n          {:else}\n"
   ],
   [
    "\n                  </div>\n                </li>\n",
    "\n                  </div>\n                  {#if !myName.trim()}<div class=\"or-hint\">↑ 請先在上方填寫玩家名稱才能觀戰</div>{/if}\n                </li>\n"
   ],
   [
    "\n    <span class=\"turn-info\">\n      回合 {game.turn}　{#if game.phase !== 'setup'}<strong>{activePlayer?.name}</strong> 行動中{/if}\n      {#if game.phase !== 'setup' && game.isFirstTurn && aIdx === game.firstPlayerIdx}<span class=\"hint\">（先手第1回合不能攻擊 / 進化 / 用支援者）</span>{/if}\n    </span>\n",
    "\n    <span class=\"turn-info\">\n      回合 {game.turn}　<strong>{activePlayer?.name}</strong> 行動中\n      {#if game.isFirstTurn && aIdx === game.firstPlayerIdx}<span class=\"hint\">（先手第1回合不能攻擊 / 進化 / 用支援者）</span>{/if}\n    </span>\n"
   ],
   [
    "\n    <span class=\"phase-tag\">\n      {#if game.phase === 'setup'}🎴 設置\n      {:else if game.turnPhase === 'draw'}📥 抽牌\n      {:else if game.turnPhase === 'main'}🎮 主階段\n",
    "\n    <span class=\"phase-tag\">\n      {#if game.turnPhase === 'draw'}📥 抽牌\n      {:else if game.turnPhase === 'main'}🎮 主階段\n"
   ],
   [
    "\n            {:else}\n              <div class=\"alert info-alert\">✅ 可加入備戰（最多 5 隻）</div>\n            {/if}\n",
    "\n            {:else}\n              <div class=\"alert info-alert\">✅ 可加入備戰（最多 5 隻） · 準備完成後點下方按鈕</div>\n            {/if}\n"
   ],
   [
    "\n        {/if}\n        {#if game}<button type=\"button\" class=\"toggle-btn\" style=\"width:100%\" aria-live=\"polite\" onclick={copyBattleLog}>{logCopied || '📋 複製對戰紀錄'}</button>{/if}\n        <KbdShortcutsSetting />\n",
    "\n        {/if}\n        <KbdShortcutsSetting />\n"
   ],
   [
    "\n  .mode-title{ font-size:1.05rem; font-weight:700; color:#fff; }\n  .mode-badge{ position:absolute; top:0.6rem; right:0.6rem; background:#2a5aaa; color:#adf; font-size:0.65rem; font-weight:700; padding:0.15rem 0.4rem; border-radius:10px; }\n",
    "\n  .mode-title{ font-size:1.05rem; font-weight:700; color:#fff; }\n  .mode-desc{ font-size:0.82rem; color:#aaa; text-align:center; }\n  .mode-badge{ position:absolute; top:0.6rem; right:0.6rem; background:#2a5aaa; color:#adf; font-size:0.65rem; font-weight:700; padding:0.15rem 0.4rem; border-radius:10px; }\n"
   ],
   [
    "\n  .mor-act{ margin-left:auto; }\n  .open-rooms-section h3{ margin:0 0 .5rem; font-size:.95rem; color:#aaffcc; }\n",
    "\n  .mor-act{ margin-left:auto; }\n  .mor-hint{ margin:.4rem 0 0; color:#b8c8a8; font-size:.78rem; }\n  .open-rooms-section h3{ margin:0 0 .5rem; font-size:.95rem; color:#aaffcc; }\n"
   ],
   [
    "\n  .or-act{ margin-left:auto; }\n  .or-host{ flex:1; min-width:6rem; font-weight:600; color:#f0f0f0; word-break:break-word; }\n",
    "\n  .or-act{ margin-left:auto; }\n  .or-hint{ font-size:.75rem; color:#e0b060; }\n  .or-host{ flex:1; min-width:6rem; font-weight:600; color:#f0f0f0; word-break:break-word; }\n"
   ],
   [
    "\n  .sel-zoom:hover{ background:rgba(74,138,74,.9); color:#fff; }\n  /* v6.772 先固定卡片比例：圖還沒到時格子不塌、圖一到版面不會往下推（避免點錯牌） */\n  .sel-card img{ width:64px; border-radius:3px; aspect-ratio:868 / 1212; height:auto; object-fit:cover; background:#1d2330; }\n  /* v6.091「傳說」兩張合一競技場：picker 選擇盤 / 棄牌區也裁半（與手牌一致）。\n",
    "\n  .sel-zoom:hover{ background:rgba(74,138,74,.9); color:#fff; }\n  .sel-card img{ width:64px; border-radius:3px; }\n  /* v6.091「傳說」兩張合一競技場：picker 選擇盤 / 棄牌區也裁半（與手牌一致）。\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mode-title { color: #000000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .setup-card { background: #eff1ef; border: 1px solid #a4c6a4; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mode-title { color: #000000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .mode-desc { color: #555555; }\n    :global(html[data-theme='light']:not([data-battle-view])) .setup-card { background: #eff1ef; border: 1px solid #a4c6a4; }\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mor-st { color: #7b5100; }\n    :global(html[data-theme='light']:not([data-battle-view])) .open-rooms-section h3 { color: #005522; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .mor-st { color: #7b5100; }\n    :global(html[data-theme='light']:not([data-battle-view])) .mor-hint { color: #475836; }\n    :global(html[data-theme='light']:not([data-battle-view])) .open-rooms-section h3 { color: #005522; }\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .or-meta { color: #5b5b5b; }\n    :global(html[data-theme='light']:not([data-battle-view])) .or-host { color: #0f0f0f; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .or-meta { color: #5b5b5b; }\n    :global(html[data-theme='light']:not([data-battle-view])) .or-hint { color: #7b5515; }\n    :global(html[data-theme='light']:not([data-battle-view])) .or-host { color: #0f0f0f; }\n"
   ]
  ]
 },
 "src/routes/game/MobilePortraitBattle.svelte": {
  "marker": "\n  .mp-end-btn, .mp-icon-btn { flex-shrink: 0; }\n  /* v6.772 按鈕外觀不變，可以點的範圍往下延伸到計時器那一列（計時器沒有可點的東西），高度約 40px */\n  @supports (overflow-x: clip) {\n    .mp > .mp-top { overflow-x: clip; overflow-y: visible; z-index: 2; }\n    .mp-end-btn, .mp-icon-btn { position: relative; }\n    .mp-end-btn::after, .mp-icon-btn::after { content: ''; position: absolute; inset: -5px -2px -17px; }\n  }\n  .mp-turn-text, .mp-phase, .mp-tag { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n",
  "pairs": [
   [
    "\n  .mp-end-btn, .mp-icon-btn { flex-shrink: 0; }\n  /* v6.772 按鈕外觀不變，可以點的範圍往下延伸到計時器那一列（計時器沒有可點的東西），高度約 40px */\n  @supports (overflow-x: clip) {\n    .mp > .mp-top { overflow-x: clip; overflow-y: visible; z-index: 2; }\n    .mp-end-btn, .mp-icon-btn { position: relative; }\n    .mp-end-btn::after, .mp-icon-btn::after { content: ''; position: absolute; inset: -5px -2px -17px; }\n  }\n  .mp-turn-text, .mp-phase, .mp-tag { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n",
    "\n  .mp-end-btn, .mp-icon-btn { flex-shrink: 0; }\n  .mp-turn-text, .mp-phase, .mp-tag { min-width: 0; overflow: hidden; text-overflow: ellipsis; }\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n        <div class=\"col\">\n          {#if loggedIn}\n          <section class=\"card\" aria-label=\"我的積分\">\n            <h2>📊 我的積分</h2>\n            {#if !status || status.seasonError}\n              <p class=\"rk-muted\">暫時讀不到自己的積分，請稍後再試。</p>\n",
  "pairs": [
   [
    "\n        <div class=\"col\">\n          {#if loggedIn}\n          <section class=\"card\" aria-label=\"我的積分\">\n            <h2>📊 我的積分</h2>\n            {#if !status || status.seasonError}\n              <p class=\"rk-muted\">暫時讀不到自己的積分，請稍後再試。</p>\n",
    "\n        <div class=\"col\">\n          <section class=\"card\" aria-label=\"我的積分\">\n            <h2>📊 我的積分</h2>\n            {#if !loggedIn}\n              <p class=\"rk-muted\">登入帳號後就能查看自己的積分與最近的對戰紀錄。</p>\n            {:else if !status || status.seasonError}\n              <p class=\"rk-muted\">暫時讀不到自己的積分，請稍後再試。</p>\n"
   ],
   [
    "\n          </section>\n          {/if}\n\n",
    "\n          </section>\n\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n        <div class=\"log-body\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n        <div class=\"log-body\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.756\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.755\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.756\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.755\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.755\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n        <div class=\"log-body\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n        <div class=\"log-body\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.756\">\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n        <div class=\"log-body\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.728\">\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.772\n",
  "pairs": [
   [
    "6.772\n",
    "6.771\n"
   ]
  ]
 }
};

export function revertV6772IfPresent(path, source) {
  const edit = V6772_EDITS[path];
  let text = revertV6773IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6772 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
