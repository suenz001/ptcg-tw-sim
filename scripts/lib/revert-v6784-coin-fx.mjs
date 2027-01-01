// v6.784 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.783）。
//   歷史守衛的還原鏈由新到舊：revert-v6783 先呼叫本檔，把 v6.784 的改動退回 v6.783。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6785IfPresent } from './revert-v6785-anim-path.mjs';

export const V6784_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.784', internal:true, dup:true, summaryHtml:'<b>後台新增動畫檢查頁（/admin/animations）</b>', bodyHtml:'小秘書上傳對戰動畫後，可以逐幀播放、對照官方卡圖，按通過或要重畫，並複製重畫清單。只有站長帳號看得到。' },\n  { ver:'v6.778', internal:true, dup:true, summaryHtml:'<b>玩家名稱統一、投降核對場次的伺服器端（server v2.42）</b>', bodyHtml:'沒設過名稱的帳號會自動補上名稱（上次報名的暱稱、大廳用過的名稱，都沒有就是訪客加四位數字），好友名單改讀玩家檔案。錦標賽投降只算在按下去的那一場。' },\n",
  "pairs": [
   [
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.784', internal:true, dup:true, summaryHtml:'<b>後台新增動畫檢查頁（/admin/animations）</b>', bodyHtml:'小秘書上傳對戰動畫後，可以逐幀播放、對照官方卡圖，按通過或要重畫，並複製重畫清單。只有站長帳號看得到。' },\n  { ver:'v6.778', internal:true, dup:true, summaryHtml:'<b>玩家名稱統一、投降核對場次的伺服器端（server v2.42）</b>', bodyHtml:'沒設過名稱的帳號會自動補上名稱（上次報名的暱稱、大廳用過的名稱，都沒有就是訪客加四位數字），好友名單改讀玩家檔案。錦標賽投降只算在按下去的那一場。' },\n",
    "\nconst CL_ADMIN_ONLY_ENTRIES = [\n  { ver:'v6.778', internal:true, dup:true, summaryHtml:'<b>玩家名稱統一、投降核對場次的伺服器端（server v2.42）</b>', bodyHtml:'沒設過名稱的帳號會自動補上名稱（上次報名的暱稱、大廳用過的名稱，都沒有就是訪客加四位數字），好友名單改讀玩家檔案。錦標賽投降只算在按下去的那一場。' },\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.784';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.783';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/game/coinAnimation.ts": {
  "marker": "\n}\n\n// >>> v6784-coin-pace\n// ⭐v6.784（站長 2027-01-01：連擲到正面的招式，結算早就好了動畫還沒播完）：一批擲幣的播放節奏，唯一一份。\n//   只擲 1 枚 0.9 秒；連擲時第一枚 0.9 秒、最後一枚 0.6 秒，中間平均分、越多枚越快，整批最多 3 秒。\nexport const COIN_FIRST_MS = 900, COIN_LAST_MS = 600, COIN_MID_MS = 450, COIN_BATCH_MAX_MS = 3000;\nexport function coinFlipDurations(n: number): number[] {\n  if (!(n >= 1)) return [];\n  if (n === 1) return [COIN_FIRST_MS];\n  const mid = n === 2 ? 0 : Math.min(COIN_MID_MS, Math.floor((COIN_BATCH_MAX_MS - COIN_FIRST_MS - COIN_LAST_MS) / (n - 2)));\n  return [COIN_FIRST_MS, ...Array<number>(n - 2).fill(mid), COIN_LAST_MS];\n}\n/** 這一枚是誰的擲幣：紀錄「機關槍合擊：第 3 次擲硬幣 — 正面」取冒號前的名稱。 */\nexport function coinFlipSource(msg: string): string { const i = msg.indexOf('：'); return i > 0 ? msg.slice(0, i).trim() : ''; }\n/** 一批擲幣排成播放清單：每一枚播多久、播到這一枚時累計幾正幾反。時間照整批算；累計只算同一個來源（混亂判定跟招式的擲幣不可以加在一起），來源只有一枚就不顯示累計。 */\nexport function coinFlipBatch<T extends { result: 'heads' | 'tails'; source: string }>(flips: readonly T[]): Array<T & { ms: number; tally: string; first: boolean }> {\n  const ms = coinFlipDurations(flips.length); let h = 0, n = 0;\n  return flips.map((f, i) => {\n    if (i === 0 || flips[i - 1].source !== f.source) { h = 0; n = 0; }\n    const first = n === 0;\n    n++; if (f.result === 'heads') h++;\n    const many = n > 1 || flips[i + 1]?.source === f.source;\n    return { ...f, ms: ms[i], first, tally: many ? `正面 ×${h}　反面 ×${n - h}` : '' };\n  });\n}\n// <<< v6784-coin-pace\n\n",
  "pairs": [
   [
    "\n}\n\n// >>> v6784-coin-pace\n// ⭐v6.784（站長 2027-01-01：連擲到正面的招式，結算早就好了動畫還沒播完）：一批擲幣的播放節奏，唯一一份。\n//   只擲 1 枚 0.9 秒；連擲時第一枚 0.9 秒、最後一枚 0.6 秒，中間平均分、越多枚越快，整批最多 3 秒。\nexport const COIN_FIRST_MS = 900, COIN_LAST_MS = 600, COIN_MID_MS = 450, COIN_BATCH_MAX_MS = 3000;\nexport function coinFlipDurations(n: number): number[] {\n  if (!(n >= 1)) return [];\n  if (n === 1) return [COIN_FIRST_MS];\n  const mid = n === 2 ? 0 : Math.min(COIN_MID_MS, Math.floor((COIN_BATCH_MAX_MS - COIN_FIRST_MS - COIN_LAST_MS) / (n - 2)));\n  return [COIN_FIRST_MS, ...Array<number>(n - 2).fill(mid), COIN_LAST_MS];\n}\n/** 這一枚是誰的擲幣：紀錄「機關槍合擊：第 3 次擲硬幣 — 正面」取冒號前的名稱。 */\nexport function coinFlipSource(msg: string): string { const i = msg.indexOf('：'); return i > 0 ? msg.slice(0, i).trim() : ''; }\n/** 一批擲幣排成播放清單：每一枚播多久、播到這一枚時累計幾正幾反。時間照整批算；累計只算同一個來源（混亂判定跟招式的擲幣不可以加在一起），來源只有一枚就不顯示累計。 */\nexport function coinFlipBatch<T extends { result: 'heads' | 'tails'; source: string }>(flips: readonly T[]): Array<T & { ms: number; tally: string; first: boolean }> {\n  const ms = coinFlipDurations(flips.length); let h = 0, n = 0;\n  return flips.map((f, i) => {\n    if (i === 0 || flips[i - 1].source !== f.source) { h = 0; n = 0; }\n    const first = n === 0;\n    n++; if (f.result === 'heads') h++;\n    const many = n > 1 || flips[i + 1]?.source === f.source;\n    return { ...f, ms: ms[i], first, tally: many ? `正面 ×${h}　反面 ×${n - h}` : '' };\n  });\n}\n// <<< v6784-coin-pace\n\n",
    "\n}\n\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.784';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.784';\n",
    "\n */\nexport const VERSION = '6.783';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { buildActNeed } from '$lib/notify-core';\n  import { parseCoinFlipAnimationEvents, coinFlipBatch, coinFlipSource, coinLogHoldKeyFor, coinLogHoldIndex, type CoinLogHoldKey } from '$lib/game/coinAnimation';\n  import {\n",
  "pairs": [
   [
    "\n  import { buildActNeed } from '$lib/notify-core';\n  import { parseCoinFlipAnimationEvents, coinFlipBatch, coinFlipSource, coinLogHoldKeyFor, coinLogHoldIndex, type CoinLogHoldKey } from '$lib/game/coinAnimation';\n  import {\n",
    "\n  import { buildActNeed } from '$lib/notify-core';\n  import { parseCoinFlipAnimationEvents, coinLogHoldKeyFor, coinLogHoldIndex, type CoinLogHoldKey } from '$lib/game/coinAnimation';\n  import {\n"
   ],
   [
    "\n  // ── 擲硬幣動畫（Session 34） ────────────────────────────────────────────────\n  // 新遊戲開始時播放 1.2 秒硬幣旋轉 + 1.3 秒結果揭曉（⭐v6.784 原本 3.8 秒）；有重抽懲罰要看時多留 0.8 秒\n  let coinFlipStage = $state<'flipping' | 'revealing' | 'done'>('done');\n",
    "\n  // ── 擲硬幣動畫（Session 34） ────────────────────────────────────────────────\n  // 新遊戲開始時播放 2 秒硬幣旋轉 + 1.5 秒結果揭曉\n  let coinFlipStage = $state<'flipping' | 'revealing' | 'done'>('done');\n"
   ],
   [
    "\n    coinFlipStage = 'flipping';\n    coinFlipTimers.push(setTimeout(() => { coinFlipStage = 'revealing'; }, 1200));\n    coinFlipTimers.push(setTimeout(() => { coinFlipStage = 'done'; }, (game.mulliganCounts ?? []).some((n) => n > 0) ? 3300 : 2500));\n  });\n",
    "\n    coinFlipStage = 'flipping';\n    coinFlipTimers.push(setTimeout(() => { coinFlipStage = 'revealing'; }, 2000));\n    coinFlipTimers.push(setTimeout(() => { coinFlipStage = 'done'; }, 3800));\n  });\n"
   ],
   [
    "\n    for (const t of drawAnimTimers) clearTimeout(t);\n    for (const t of [coinTimer, coinTallyTimer, ...coinFlipTimers]) if (t !== null) clearTimeout(t);   // v6.784 離開後不再出擲幣聲\n  });\n",
    "\n    for (const t of drawAnimTimers) clearTimeout(t);\n  });\n"
   ],
   [
    "\n  // 每次擲幣 log 一行（格式『… — 正面』/『… — 反面』），UI 解析後逐個 push 到\n  // queue 排隊播放；⭐v6.784 節奏看 coinFlipBatch（單枚 0.9 秒，連擲整批最多 3 秒），點一下畫面直接看結果。\n  // ⭐v6.716 hold：這一次擲幣對應的那一行對戰紀錄（動畫播完才顯示，見下方 battleLogView）\n  type CoinFlipItem = { result: 'heads' | 'tails'; label: string; source: string; id: number; hold: CoinLogHoldKey | null; ms: number; tally: string; first: boolean };\n  let coinFlip = $state<null | CoinFlipItem>(null);\n  let coinFlipQueue = $state<CoinFlipItem[]>([]);\n  let coinTally = $state('');   // 連擲的累計；這一枚翻到一半才更新，不先爆結果\n  let coinTallyTimer: ReturnType<typeof setTimeout> | null = null;\n  let coinShownAt = 0;   // 遮罩出現的時間：連點招式鈕的第二下不算略過\n  let coinTimer: ReturnType<typeof setTimeout> | null = null;\n",
    "\n  // 每次擲幣 log 一行（格式『… — 正面』/『… — 反面』），UI 解析後逐個 push 到\n  // queue 排隊播放（每個 1.4s），玩家能完整看到每次擲幣結果。\n  // ⭐v6.716 hold：這一次擲幣對應的那一行對戰紀錄（動畫播完才顯示，見下方 battleLogView）\n  let coinFlip = $state<null | { result: 'heads' | 'tails'; label: string; id: number; hold: CoinLogHoldKey | null }>(null);\n  let coinFlipQueue = $state<Array<{ result: 'heads' | 'tails'; label: string; id: number; hold: CoinLogHoldKey | null }>>([]);\n  let coinTimer: ReturnType<typeof setTimeout> | null = null;\n"
   ],
   [
    "\n  let coinFlipIdCounter = 0; // 每次擲幣獨立 id，讓 {#key} 強制重建 DOM、重播 CSS 動畫\n\n  function processCoinQueue() {\n    if (coinTallyTimer !== null) { clearTimeout(coinTallyTimer); coinTallyTimer = null; }\n    if (coinFlipQueue.length === 0) {\n      coinFlip = null; coinTally = '';\n      coinTimer = null;\n",
    "\n  let coinFlipIdCounter = 0; // 每次擲幣獨立 id，讓 {#key} 強制重建 DOM、重播 CSS 動畫\n  // 每個 flip 動畫播放時間（含 css 翻轉 + label 顯示）— 太短看不清、太長拖節奏\n  const COIN_FLIP_MS = 1400;\n\n  function processCoinQueue() {\n    if (coinFlipQueue.length === 0) {\n      coinFlip = null;\n      coinTimer = null;\n"
   ],
   [
    "\n    try { playSfx(next.result === 'heads' ? 'coin' : 'coin-tails', { force: true }); } catch { /* 音效不影響遊戲 */ }\n    if (!next.tally) coinTally = '';\n    else {\n      if (next.first) coinTally = '';   // 新的一組從零開始\n      coinTallyTimer = setTimeout(() => { coinTally = next.tally; }, next.ms * 0.5);\n    }\n    coinTimer = setTimeout(processCoinQueue, next.ms);\n  }\n\n  /** 同一次更新裡的擲幣整批進來（節奏要先知道總共幾枚） */\n  function enqueueCoinFlips(batch: Array<{ result: 'heads' | 'tails'; label: string; source: string; hold: CoinLogHoldKey | null }>) {\n    if (!batch.length) return;\n    coinFlipQueue = [...coinFlipQueue, ...coinFlipBatch(batch).map((f) => ({ ...f, id: coinFlipIdCounter++ }))];\n    if (!coinFlip) { coinShownAt = Date.now(); processCoinQueue(); }\n  }\n  /** ⭐v6.784 點一下：剩下的都不播，直接看結果 */\n  function skipCoinFlips() {\n    if (Date.now() - coinShownAt < 300) return;\n    if (coinTimer !== null) clearTimeout(coinTimer);\n    coinFlipQueue = [];\n    processCoinQueue();\n  }\n",
    "\n    try { playSfx(next.result === 'heads' ? 'coin' : 'coin-tails', { force: true }); } catch { /* 音效不影響遊戲 */ }\n    coinTimer = setTimeout(processCoinQueue, COIN_FLIP_MS);\n  }\n\n  function enqueueCoinFlip(result: 'heads' | 'tails', label: string, hold: CoinLogHoldKey | null = null) {\n    coinFlipQueue = [...coinFlipQueue, { result, label, id: coinFlipIdCounter++, hold }];\n    if (!coinFlip) processCoinQueue();\n  }\n"
   ],
   [
    "\n    lastLogProcessed = _maxTs;\n    const batch: Parameters<typeof enqueueCoinFlips>[0] = [];\n    for (const entry of fresh) {\n",
    "\n    lastLogProcessed = _maxTs;\n    for (const entry of fresh) {\n"
   ],
   [
    "\n      for (const event of parseCoinFlipAnimationEvents(msg)) {\n        batch.push({ result: event.result, label: event.label, source: coinFlipSource(msg), hold: coinLogHoldKeyFor(logs, entry) });\n      }\n    }\n    untrack(() => enqueueCoinFlips(batch));\n  });\n",
    "\n      for (const event of parseCoinFlipAnimationEvents(msg)) {\n        enqueueCoinFlip(event.result, event.label, coinLogHoldKeyFor(logs, entry));\n      }\n    }\n  });\n"
   ],
   [
    "\n  {#if coinFlip}\n    <button type=\"button\" class=\"coin-overlay\" aria-label=\"略過擲硬幣動畫\" onclick={skipCoinFlips} in:fade={{ duration: 200 }} out:fade={{ duration: 250 }}>\n      <div class=\"coin-stage\">\n",
    "\n  {#if coinFlip}\n    <div class=\"coin-overlay\" in:fade={{ duration: 200 }} out:fade={{ duration: 250 }}>\n      <div class=\"coin-stage\">\n"
   ],
   [
    "\n          <!-- key = 每次擲幣唯一 id，確保連續同結果（例如連 3 正面）也會重建 DOM、重播 CSS 動畫與文字 -->\n          <div class=\"coin coin-{coinFlip.result}\" style={coinFlip.ms < 300 ? 'animation:none' : `animation-duration:${Math.round(coinFlip.ms * 0.75)}ms`}>\n            <div class=\"coin-face coin-heads\">🪙</div>\n",
    "\n          <!-- key = 每次擲幣唯一 id，確保連續同結果（例如連 3 正面）也會重建 DOM、重播 CSS 動畫與文字 -->\n          <div class=\"coin coin-{coinFlip.result}\">\n            <div class=\"coin-face coin-heads\">🪙</div>\n"
   ],
   [
    "\n          </div>\n          <!-- 翻面約占 3/4，文字在快翻好時出現；連擲時改成一直看得到的累計 -->\n          {#if !coinFlip.tally}<div class=\"coin-label\" in:fly={{ y: 20, duration: 200, delay: coinFlip.ms * 0.5 }}>{coinFlip.label}</div>{/if}\n        {/key}\n        {#if coinFlip.tally}<div class=\"coin-label\">{coinFlip.source ? coinFlip.source + '　' : ''}{coinTally || '擲硬幣…'}</div>{/if}\n      </div>\n    </button>\n  {/if}\n",
    "\n          </div>\n          <!-- delay 600ms：讓文字在硬幣翻面後立即出現，並在 1400ms 換下一次前保持可見 -->\n          <div class=\"coin-label\" in:fly={{ y: 20, duration: 300, delay: 600 }}>{coinFlip.label}</div>\n        {/key}\n      </div>\n    </div>\n  {/if}\n"
   ],
   [
    "\n  /* ── 硬幣動畫（Session 28） ── */\n  .coin-overlay{ position:fixed; inset:0; z-index:9000; display:flex; align-items:center; justify-content:center; background:radial-gradient(circle at 50% 50%, rgba(0,0,0,.55), rgba(0,0,0,.88)); backdrop-filter:blur(3px); border:0; padding:0; margin:0; font:inherit; cursor:pointer; }\n  .coin-stage{ display:flex; flex-direction:column; align-items:center; gap:1.2rem; }\n",
    "\n  /* ── 硬幣動畫（Session 28） ── */\n  .coin-overlay{ position:fixed; inset:0; z-index:9000; display:flex; align-items:center; justify-content:center; background:radial-gradient(circle at 50% 50%, rgba(0,0,0,.55), rgba(0,0,0,.88)); backdrop-filter:blur(3px); pointer-events:none; }\n  .coin-stage{ display:flex; flex-direction:column; align-items:center; gap:1.2rem; }\n"
   ],
   [
    "\n  .coin-tails{ transform:rotateY(180deg); background:linear-gradient(135deg,#555,#222); color:#eee; box-shadow:0 0 30px rgba(136,136,136,.4), inset 0 0 20px rgba(0,0,0,.5); border-color:#333; }\n  /* ⭐v6.784 外層跟開局那顆共用 .coin（有 filter）、又跟正反面共用 .coin-heads／.coin-tails（有底色）⇒ 立體被壓平，反面也畫成正面、還露出灰色方塊 */\n  .coin-stage > .coin{ filter:none; background:none; border:0; box-shadow:none; }\n  .coin.coin-heads{ animation-name:coin-flip-heads; }\n",
    "\n  .coin-tails{ transform:rotateY(180deg); background:linear-gradient(135deg,#555,#222); color:#eee; box-shadow:0 0 30px rgba(136,136,136,.4), inset 0 0 20px rgba(0,0,0,.5); border-color:#333; }\n  .coin.coin-heads{ animation-name:coin-flip-heads; }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n        <div class=\"log-body\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n        <div class=\"log-body\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.772\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n<div class=\"log-body\" data-ver=\"v6.771\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.772\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n<div class=\"log-body\" data-ver=\"v6.771\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.771\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.745\"><ul><li>積分賽啟用計時後，對戰畫面會顯示個人剩餘時間的小視窗，可拖曳、可縮小，與錦標賽相同。</li><li>只扣輪到操作的那一方；等待對手時暫停。</li><li>總時間用完後，每個半回合有 30 秒，時間到由電腦完成必要動作並結束回合。</li><li>對手離線或關閉網頁時，時間到也會自動結束他的回合，對局不會卡住。</li><li>配對前的畫面與積分賽頁會寫明每人每場的總時間；一般對戰與錦標賽不受影響。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.784</span> <b>擲硬幣動畫變快，點一下可以直接看結果</b><br></summary>\n        <div class=\"log-body\">連續擲很多次硬幣時，全部最多約 3 秒播完，並顯示正面和反面的累計次數。修正擲到反面時硬幣仍畫成正面的問題。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.783</span> <b>名片改名後同步更新對戰暱稱</b><br>儲存名片後，已開啟的對戰大廳也會更新暱稱。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.784</span> <b>擲硬幣動畫變快，點一下可以直接看結果</b><br></summary>\n        <div class=\"log-body\">連續擲很多次硬幣時，全部最多約 3 秒播完，並顯示正面和反面的累計次數。修正擲到反面時硬幣仍畫成正面的問題。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.783</span> <b>名片改名後同步更新對戰暱稱</b><br>儲存名片後，已開啟的對戰大廳也會更新暱稱。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.783</span> <b>名片改名後同步更新對戰暱稱</b><br>儲存名片後，已開啟的對戰大廳也會更新暱稱。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.772\">\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.772</span> <b>畫面更簡潔，更新時下載更少</b><br></summary>\n        <div class=\"log-body\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.745\">\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.784\n",
  "pairs": [
   [
    "6.784\n",
    "6.783\n"
   ]
  ]
 }
};

export function revertV6784IfPresent(path, source) {
  const edit = V6784_EDITS[path];
  let text = revertV6785IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6784 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
