// v6.728 歷史守衛共用的逐位元還原表。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6729IfPresent } from './revert-v6729-tourn-chat.mjs';

const EDITS = {
 "src/lib/img-retry.ts": {
  "marker": "const BATTLE_PROXY_FAILOVER_MS",
  "pairs": [
   [
    "const BACKOFF_MS = [1000, 3000, 8000, 20000];\n/** 一般盤面／手牌小圖的代理寬度；放大檢視要更清晰，由呼叫端傳 width 覆寫。 */\nconst DEFAULT_PROXY_WIDTH = 420;\n// 手機盤面與手牌的首張縮圖優先恢復。仍依共用巡查與每輪切換上限處理。\nconst BATTLE_THUMB_STALL_MS = 8_000;\nconst BATTLE_THUMB_MAX_STALL_MS = 20_000;\nconst BATTLE_PROXY_FAILOVER_MS = 1_000;\n\nexport type RetryImgParam = string | null | undefined | { url?: string | null; width?: number; battleArt?: boolean };\n\nfunction paramUrl(p: RetryImgParam): string {\n  if (typeof p === 'string') return p;\n",
    "const BACKOFF_MS = [1000, 3000, 8000, 20000];\n/** 一般盤面／手牌小圖的代理寬度；放大檢視要更清晰，由呼叫端傳 width 覆寫。 */\nconst DEFAULT_PROXY_WIDTH = 420;\n\nexport type RetryImgParam = string | null | undefined | { url?: string | null; width?: number };\n\nfunction paramUrl(p: RetryImgParam): string {\n  if (typeof p === 'string') return p;\n"
   ],
   [
    "export function retryImg(node: HTMLImageElement, param?: RetryImgParam) {\n  let original = paramUrl(param) || node.currentSrc || node.src;\n  let width = paramWidth(param);\n  let battleArt = typeof param === 'object' && param?.battleArt === true;\n  let tries = 0;\n  let timer: ReturnType<typeof setTimeout> | null = null;\n  let disposed = false;\n",
    "export function retryImg(node: HTMLImageElement, param?: RetryImgParam) {\n  let original = paramUrl(param) || node.currentSrc || node.src;\n  let width = paramWidth(param);\n  let tries = 0;\n  let timer: ReturnType<typeof setTimeout> | null = null;\n  let disposed = false;\n"
   ],
   [
    "  let regrants = 0, lastRegrantAt = -Infinity;\n  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。\n  const requestedUrl = () => node.src || node.currentSrc;\n  const prioritiseThumbnail = () =>\n    battleArt && tries === 0 && isCardThumb(requestedUrl()) && !isCardThumb(original) &&\n    isExternalUrl(original) && width <= DEFAULT_PROXY_WIDTH && node.getAttribute('loading') !== 'lazy';\n  const awaitingBattleProxy = () =>\n    battleArt && tries === 2 && requestedUrl().startsWith('https://images.weserv.nl/');\n  const check = (now: number, hidden: boolean): boolean => {\n    if (disposed || !loading) { loading = false; return true; }\n    if (node.complete) { loading = false; return true; }           // 已載完或已失敗（事件會處理）\n    if (hidden) { startedAt = now; return false; }                // 背景不計時（回前景重新起算）\n    // 有其他圖完成時先保留這次請求，單張的等待上限仍以這次載入的開始時間為準。\n    const hostAt = progressByHost.get(hostOf(requestedUrl())) ?? 0;\n    const firstBattleImage = prioritiseThumbnail() || awaitingBattleProxy();\n    const maxWait = firstBattleImage ? BATTLE_THUMB_MAX_STALL_MS : MAX_STALL_MS;\n    const idleWait = firstBattleImage ? BATTLE_THUMB_STALL_MS : STALL_MS;\n    if (now - startedAt < maxWait && now - Math.max(startedAt, hostAt) < idleWait) return false;\n    if (switchedThisSweep >= STALL_SWITCH_MAX) return false;     // 這一輪換夠了，下一輪再說\n    switchedThisSweep++;\n    loading = false;\n",
    "  let regrants = 0, lastRegrantAt = -Infinity;\n  // 卡圖以 src 換來源。在新請求完成前，currentSrc 可能仍指向已顯示的上一張圖。\n  const requestedUrl = () => node.src || node.currentSrc;\n  const check = (now: number, hidden: boolean): boolean => {\n    if (disposed || !loading) { loading = false; return true; }\n    if (node.complete) { loading = false; return true; }           // 已載完或已失敗（事件會處理）\n    if (hidden) { startedAt = now; return false; }                // 背景不計時（回前景重新起算）\n    // 有其他圖完成時先保留這次請求，單張的等待上限仍以這次載入的開始時間為準。\n    const hostAt = progressByHost.get(hostOf(requestedUrl())) ?? 0;\n    if (now - startedAt < MAX_STALL_MS && now - Math.max(startedAt, hostAt) < STALL_MS) return false;\n    if (switchedThisSweep >= STALL_SWITCH_MAX) return false;     // 這一輪換夠了，下一輪再說\n    switchedThisSweep++;\n    loading = false;\n"
   ],
   [
    "    clear();\n    if (cur.startsWith('https://images.weserv.nl/')) {\n      // 瀏覽器可能沿用仍在等待的同一個代理請求。保留退避，下一次改用最後的原圖備援。\n      if (!awaitingBattleProxy()) tries = Math.max(tries, MAX_RETRY - 1);\n      fail(false);\n      return;\n    }\n",
    "    clear();\n    if (cur.startsWith('https://images.weserv.nl/')) {\n      // 瀏覽器可能沿用仍在等待的同一個代理請求。保留退避，下一次改用最後的原圖備援。\n      tries = Math.max(tries, MAX_RETRY - 1);\n      fail(false);\n      return;\n    }\n"
   ],
   [
    "    if (disposed || tries >= MAX_RETRY || !original) return;\n    const n = tries++;\n    let next = original;\n    // 手機對戰在代理失敗後換原圖，避免行動瀏覽器沿用同一個失敗的代理請求。\n    if (n === 1 || (n === 2 && !battleArt)) next = proxied(original, width);\n    if (n === MAX_RETRY - 1) next += (next.includes('?') ? '&' : '?') + `_r=${Date.now()}`;\n    node.src = next;\n    startWatch();\n",
    "    if (disposed || tries >= MAX_RETRY || !original) return;\n    const n = tries++;\n    let next = original;\n    if (n === 1 || n === 2) next = proxied(original, width);          // 中間兩次走代理縮圖\n    if (n === MAX_RETRY - 1) next += (next.includes('?') ? '&' : '?') + `_r=${Date.now()}`;\n    node.src = next;\n    startWatch();\n"
   ],
   [
    "    //   attempt() 第一次（n=0）設的就是官方原圖（original 永遠是呼叫端傳入的官方網址）。\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = noted && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    if (noted && prioritiseThumbnail()) {\n      // 載入失敗的第一張縮圖先換另一個小圖來源，避免同批手牌立即下載多張大圖。\n      tries = 1;\n      timer = setTimeout(attempt, 0);\n      return;\n    }\n    const delay = awaitingBattleProxy() ? BATTLE_PROXY_FAILOVER_MS\n      : failedThumb ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)];\n    timer = setTimeout(attempt, delay);\n  };\n  const onLoad = () => {\n    loading = false;\n",
    "    //   attempt() 第一次（n=0）設的就是官方原圖（original 永遠是呼叫端傳入的官方網址）。\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = noted && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    timer = setTimeout(attempt, failedThumb ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)]);\n  };\n  const onLoad = () => {\n    loading = false;\n"
   ],
   [
    "    update(next?: RetryImgParam) {\n      const url = paramUrl(next);\n      width = paramWidth(next);\n      battleArt = typeof next === 'object' && next?.battleArt === true;\n      if (!url || url === original) return;\n      original = url;\n      tries = 0;\n",
    "    update(next?: RetryImgParam) {\n      const url = paramUrl(next);\n      width = paramWidth(next);\n      if (!url || url === original) return;\n      original = url;\n      tries = 0;\n"
   ]
  ]
 },
 "src/routes/game/MobilePortraitBattle.svelte": {
  "marker": "fetchpriority=\"high\"",
  "pairs": [
   [
    "      <span aria-hidden=\"true\">🔧</span>\n      {#if first?.imageUrl}\n        {#key first.imageUrl}\n          <img class=\"mp-tool-image\" use:retryImg={{ url: first.imageUrl, battleArt: true }}\n            src={cardThumb(first.imageUrl)} alt=\"\" aria-hidden=\"true\"\n            onload={event => event.currentTarget.setAttribute('data-tool-ready', '')}\n            onerror={event => event.currentTarget.removeAttribute('data-tool-ready')} />\n",
    "      <span aria-hidden=\"true\">🔧</span>\n      {#if first?.imageUrl}\n        {#key first.imageUrl}\n          <img class=\"mp-tool-image\" use:retryImg={first.imageUrl}\n            src={cardThumb(first.imageUrl)} alt=\"\" aria-hidden=\"true\"\n            onload={event => event.currentTarget.setAttribute('data-tool-ready', '')}\n            onerror={event => event.currentTarget.removeAttribute('data-tool-ready')} />\n"
   ],
   [
    "{#snippet activeCardArt(inst: CardInstance, card: Card | null)}\n  <div class=\"mp-active-art\">\n    <div class=\"mp-active-face\">\n      {#if card?.imageUrl}<img use:retryImg={{ url: card.imageUrl, battleArt: true }} src={cardThumb(card.imageUrl)} alt={card.name} fetchpriority=\"high\"/>{/if}\n      {@render attachedToolBadge(inst)}\n    </div>\n  </div>\n",
    "{#snippet activeCardArt(inst: CardInstance, card: Card | null)}\n  <div class=\"mp-active-art\">\n    <div class=\"mp-active-face\">\n      {#if card?.imageUrl}<img use:retryImg={card.imageUrl} src={cardThumb(card.imageUrl)} alt={card.name}/>{/if}\n      {@render attachedToolBadge(inst)}\n    </div>\n  </div>\n"
   ],
   [
    "        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-opp-slot\" onclick={() => onOpenZoom(inst.cardId, inst)}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n            {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n            {@render attachedToolBadge(inst)}\n            <span class=\"mp-slot-hp\">{hpRemaining(inst)}</span>\n            {#if inst.energyAttached.length > 0}\n",
    "        <!-- svelte-ignore a11y_no_static_element_interactions -->\n        <div class=\"mp-slot mp-opp-slot\" onclick={() => onOpenZoom(inst.cardId, inst)}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n            {#if c?.imageUrl}<img use:retryImg={c.imageUrl} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n            {@render attachedToolBadge(inst)}\n            <span class=\"mp-slot-hp\">{hpRemaining(inst)}</span>\n            {#if inst.energyAttached.length > 0}\n"
   ],
   [
    "        <div class=\"mp-slot mp-my-slot\"\n          class:mp-actionable={hasUsableAbility || isEvoTarget} onclick={() => sheet = { type: 'bench', inst }}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n          {@render attachedToolBadge(inst)}\n          <span class=\"mp-slot-hp\">{hpRemaining(inst)}</span>\n          {#if inst.energyAttached.length > 0}\n",
    "        <div class=\"mp-slot mp-my-slot\"\n          class:mp-actionable={hasUsableAbility || isEvoTarget} onclick={() => sheet = { type: 'bench', inst }}>\n          <button class=\"mp-card-open\" type=\"button\" aria-label={c?.name ?? '查看寶可夢'}></button>\n          {#if c?.imageUrl}<img use:retryImg={c.imageUrl} src={cardThumb(c.imageUrl)} alt={c.name}/>{/if}\n          {@render attachedToolBadge(inst)}\n          <span class=\"mp-slot-hp\">{hpRemaining(inst)}</span>\n          {#if inst.energyAttached.length > 0}\n"
   ],
   [
    "      {#each dedupeByIid(myPlayer.hand) as inst (inst.iid)}\n        {@const c = cardOf(inst)}\n        <button class=\"mp-hand-card mp-hand-replay\" onclick={() => onOpenZoom(inst.cardId, inst)} title={c?.name} aria-label={c?.name ?? '手牌'}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 0}\n            class:legend-half-r={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 1}/>{:else}<div class=\"mp-card-back mp-hand-back-fill\"><span class=\"mp-card-back-mark\">?</span></div>{/if}\n        </button>\n",
    "      {#each dedupeByIid(myPlayer.hand) as inst (inst.iid)}\n        {@const c = cardOf(inst)}\n        <button class=\"mp-hand-card mp-hand-replay\" onclick={() => onOpenZoom(inst.cardId, inst)} title={c?.name} aria-label={c?.name ?? '手牌'}>\n          {#if c?.imageUrl}<img use:retryImg={c.imageUrl} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 0}\n            class:legend-half-r={twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool) === 1}/>{:else}<div class=\"mp-card-back mp-hand-back-fill\"><span class=\"mp-card-back-mark\">?</span></div>{/if}\n        </button>\n"
   ],
   [
    "        <!-- v6.086「兩張合一」競技場：手牌顯示成兩張直立的卡（同一張合併橫圖裁左半／右半） -->\n        {@const _half = twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool)}\n        <button class=\"mp-hand-card\" class:mp-playable={playable} disabled={actionBusy} onclick={() => tapHand(inst)} title={c?.name}>\n          {#if c?.imageUrl}<img use:retryImg={{ url: c.imageUrl, battleArt: true }} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={_half === 0} class:legend-half-r={_half === 1}/>{/if}\n          {#if isPlayableTrainer && isMyTurn}\n            <div class=\"mp-card-hint\">{c?.subtype === 'Stadium' ? '🏟' : c?.subtype === 'Supporter' ? '👤' : '🎴'}</div>\n",
    "        <!-- v6.086「兩張合一」競技場：手牌顯示成兩張直立的卡（同一張合併橫圖裁左半／右半） -->\n        {@const _half = twoCardStadiumHalfIndex(myPlayer.hand, inst.iid, pool)}\n        <button class=\"mp-hand-card\" class:mp-playable={playable} disabled={actionBusy} onclick={() => tapHand(inst)} title={c?.name}>\n          {#if c?.imageUrl}<img use:retryImg={c.imageUrl} src={cardThumb(c.imageUrl)} alt={c.name}\n            class:legend-half-l={_half === 0} class:legend-half-r={_half === 1}/>{/if}\n          {#if isPlayableTrainer && isMyTurn}\n            <div class=\"mp-card-hint\">{c?.subtype === 'Stadium' ? '🏟' : c?.subtype === 'Supporter' ? '👤' : '🎴'}</div>\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "VERSION = '6.728'",
  "pairs": [
   [
    " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.728';\n",
    " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.727';\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "SITE_VERSION_HINT = '6.728'",
  "pairs": [
   [
    "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.728';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
    "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.727';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.728",
  "pairs": [
   [
    "6.728\n",
    "6.727\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "ver-badge\">v6.728<",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.728</span> <b>改善手機對戰首次載入卡圖的速度</b><br>手機對戰優先載入戰鬥場卡圖，縮圖失敗或遲遲沒回應時會更早換到備援圖源。</summary>\n        <div class=\"log-body\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n        <div class=\"log-body\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n      </details>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n        <div class=\"log-body\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n      </details>\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n        <div class=\"log-body\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n      </details>\n      <details data-ver=\"v6.714\">\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n      </details>\n      <details data-ver=\"v6.713\">\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n",
    "        <summary><span class=\"ver-badge\">v6.715</span> <b>對戰中的提示與確認改用網站自己的視窗</b><br>瀏覽器的灰色小框（確定退賽、投降離開、提議重新開局、錯誤提示等）全部換成跟牌桌同色的視窗；對手無回應、等待對方同意、對方拒絕等提示收進畫面上方同一個提示區。</summary>\n        <div class=\"log-body\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n        <div class=\"log-body\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n      </details>\n      <details data-ver=\"v6.713\">\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n"
   ],
   [
    "      <details data-ver=\"v6.678\">\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n",
    "      <details data-ver=\"v6.678\">\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n      </details>\n      <details data-ver=\"v6.677\">\n        <summary><span class=\"ver-badge\">v6.677</span> <b>修正新卡有時顯示不出來、對戰卡住；暗碼迷的解讀選卡時標出放回的順序</b><br>卡包下載失敗一次後會重新下載；暗碼迷的解讀的選卡畫面在卡上標 1、2（1＝放回後最上面那張）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n        <a href=\"__BASE__/changelog-archive.html\" target=\"_blank\" rel=\"noopener\" style=\"color:#2a5fa8;font-weight:600;\">查看完整更新歷史</a>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "data-ver=\"v6.714\"",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.714\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.713\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n<div class=\"log-body\" data-ver=\"v6.708\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n<div class=\"log-body\" data-ver=\"v6.707\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.713\">傳說的海溝、傳說的山頂與傳說的熔岩洞，會在牌組圖、縮圖與下載的牌組圖片中各自顯示對應的半張卡。</div>\n<div class=\"log-body\" data-ver=\"v6.708\">・公布欄明細的「牌組圖」：手機、平板、電腦都是一排 7 張，卡片種類少的牌組卡片也不會被放大。<br>・公布欄和牌組編輯器下載的牌組圖片也照同樣的排法（不滿 7 種卡時圖片只有實際那麼寬）。</div>\n<div class=\"log-body\" data-ver=\"v6.707\">牌組公布欄新增「牌組圖」，依卡牌類型排列並標示張數，可點擊放大或下載 PNG 分享。首次查看預設顯示牌組圖，保留縮圖和文字模式。<br>【毅萬與馥好】的追加抽牌會寫入對戰紀錄，並修正多項效果的實際抽牌張數。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.680\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n<div class=\"log-body\" data-ver=\"v6.679\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n<div class=\"log-body\" data-ver=\"v6.678\">・本機雙人對戰（不含 vs AI）結束時，結算視窗會出現「🎞️ 下載復盤檔」，下載的檔案可以到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」逐步回看。<br>・本機雙人的對戰不會自動存進這台裝置的復盤紀錄（不佔「最近 10 場」），要留存請記得下載。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n",
    "<div class=\"log-body\" data-ver=\"v6.680\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n<div class=\"log-body\" data-ver=\"v6.679\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n<div class=\"log-body\" data-ver=\"v6.678\">・本機雙人對戰（不含 vs AI）結束時，結算視窗會出現「🎞️ 下載復盤檔」，下載的檔案可以到「開始對戰 → 🎞️ 復盤 → 📂 匯入復盤檔」逐步回看。<br>・本機雙人的對戰不會自動存進這台裝置的復盤紀錄（不佔「最近 10 場」），要留存請記得下載。</div>\n<div class=\"log-body\" data-ver=\"v6.677\">・對戰中某個卡包（多半是剛上架的新卡包）下載失敗一次之後，整頁就不會再重新下載，那個卡包的卡會一直空白、顯示 HP 0/0，對戰也可能卡住；現在失敗後會自動重新下載。<br>・休閒線上對戰（含觀戰）也會依場上實際出現的卡補載卡包；場上的競技場也算進去。<br>・暗碼迷的解讀：選 2 張的畫面會在卡上標數字，1＝放回後牌庫最上面那張、2＝下面那張（規則不變：後點的那張在最上面）。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n     由 src/routes/+page.svelte 依 data-ver 取出對應的內文注入回該則的 details 裡面。\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "ver-badge\">v6.677<",
  "pairs": [
   [
    "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.677</span> <b>修正新卡有時顯示不出來、對戰卡住；暗碼迷的解讀選卡時標出放回的順序</b><br>卡包下載失敗一次後會重新下載；暗碼迷的解讀的選卡畫面在卡上標 1、2（1＝放回後最上面那張）。</summary>\n        <div class=\"log-body\">・對戰中某個卡包（多半是剛上架的新卡包）下載失敗一次之後，整頁就不會再重新下載，那個卡包的卡會一直空白、顯示 HP 0/0，對戰也可能卡住；現在失敗後會自動重新下載。<br>・休閒線上對戰（含觀戰）也會依場上實際出現的卡補載卡包；場上的競技場也算進去。<br>・暗碼迷的解讀：選 2 張的畫面會在卡上標數字，1＝放回後牌庫最上面那張、2＝下面那張（規則不變：後點的那張在最上面）。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.676</span> <b>對戰畫面出錯時改顯示錯誤與重新整理鈕，通知與自動配對的細節修正</b><br>對戰畫面如果發生程式錯誤，不會再整頁卡住，而是顯示錯誤訊息與「重新整理頁面」按鈕（連線對戰與錦標賽會接回原本的對局）。另外修正通知開關的顯示、自動配對在連線不穩時的等待，以及電腦對手使用吉憲的熱血的時機。</summary>\n        <div class=\"log-body\">・對戰畫面發生錯誤時，改顯示錯誤訊息與「重新整理頁面」，一般連線對戰另有「離開對戰」按鈕；方便的話請截圖回報。\n・通知權限被瀏覽器撤銷時，通知勾選框不會再顯示成已勾選，勾一下就會重新詢問權限。\n",
    "  <h1>完整更新歷史</h1>\n  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.676</span> <b>對戰畫面出錯時改顯示錯誤與重新整理鈕，通知與自動配對的細節修正</b><br>對戰畫面如果發生程式錯誤，不會再整頁卡住，而是顯示錯誤訊息與「重新整理頁面」按鈕（連線對戰與錦標賽會接回原本的對局）。另外修正通知開關的顯示、自動配對在連線不穩時的等待，以及電腦對手使用吉憲的熱血的時機。</summary>\n        <div class=\"log-body\">・對戰畫面發生錯誤時，改顯示錯誤訊息與「重新整理頁面」，一般連線對戰另有「離開對戰」按鈕；方便的話請截圖回報。\n・通知權限被瀏覽器撤銷時，通知勾選框不會再顯示成已勾選，勾一下就會重新詢問權限。\n"
   ]
  ]
 }
};

export function revertV6728IfPresent(path, source) {
  let text = normEol(revertV6729IfPresent(path, source));
  const edit = EDITS[path];
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6728 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
