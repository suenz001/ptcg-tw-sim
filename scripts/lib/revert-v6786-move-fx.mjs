// v6.786 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.785）。
//   歷史守衛的還原鏈由新到舊：revert-v6785 先呼叫本檔，把 v6.786 的改動退回 v6.785。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6787IfPresent } from './revert-v6787-fx-size.mjs';

export const V6786_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.786';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.786';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.785';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.786';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.786';\n",
    "\n */\nexport const VERSION = '6.785';\n"
   ]
  ]
 },
 "src/routes/+page.svelte": {
  "marker": "\n    <h4 class=\"disclaimer-section\">版權與智慧財產權聲明</h4>\n    <p>本站所使用之卡牌美術圖面、招式動畫、卡片文字、商標、標誌及遊戲規則等相關數位資產，其智慧財產權、著作權與商標權皆屬於 The Pokémon Company、Nintendo、Creatures Inc.、GAME FREAK 及各該權利人所有，本站不擁有任何上述版權物之所有權，亦無意侵害任何相關權利人之合法權益。</p>\n\n",
  "pairs": [
   [
    "\n    <h4 class=\"disclaimer-section\">版權與智慧財產權聲明</h4>\n    <p>本站所使用之卡牌美術圖面、招式動畫、卡片文字、商標、標誌及遊戲規則等相關數位資產，其智慧財產權、著作權與商標權皆屬於 The Pokémon Company、Nintendo、Creatures Inc.、GAME FREAK 及各該權利人所有，本站不擁有任何上述版權物之所有權，亦無意侵害任何相關權利人之合法權益。</p>\n\n",
    "\n    <h4 class=\"disclaimer-section\">版權與智慧財產權聲明</h4>\n    <p>本站所使用之卡牌美術圖面、卡片文字、商標、標誌及遊戲規則等相關數位資產，其智慧財產權、著作權與商標權皆屬於 The Pokémon Company、Nintendo、Creatures Inc.、GAME FREAK 及各該權利人所有，本站不擁有任何上述版權物之所有權，亦無意侵害任何相關權利人之合法權益。</p>\n\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import BattleDialog from './BattleDialog.svelte';\n  import MoveFx from '$lib/battle-fx/MoveFx.svelte';   // ⭐v6.786 招式動畫（先只有 AI 對戰）\n  import MoveFxSetting from '$lib/battle-fx/MoveFxSetting.svelte';\n  import { approvedFx, fxSheet, loadApprovedFx, moveFxEnabled, planMoveFx, preloadFx, type MoveFxPlan } from '$lib/battle-fx/play';\n  import type { GameAction } from '$lib/game/types';\n  import { uiAlert, uiConfirm, clearBattleDialogs, battleDialogPeek } from '$lib/game/battle-dialog';\n  // ⭐v6.715（審查 P3）：按了確定、但重新檢查時局面已經變了 ⇒ 告訴玩家「沒有送出」，不要什麼都沒發生\n",
  "pairs": [
   [
    "\n  import BattleDialog from './BattleDialog.svelte';\n  import MoveFx from '$lib/battle-fx/MoveFx.svelte';   // ⭐v6.786 招式動畫（先只有 AI 對戰）\n  import MoveFxSetting from '$lib/battle-fx/MoveFxSetting.svelte';\n  import { approvedFx, fxSheet, loadApprovedFx, moveFxEnabled, planMoveFx, preloadFx, type MoveFxPlan } from '$lib/battle-fx/play';\n  import type { GameAction } from '$lib/game/types';\n  import { uiAlert, uiConfirm, clearBattleDialogs, battleDialogPeek } from '$lib/game/battle-dialog';\n  // ⭐v6.715（審查 P3）：按了確定、但重新檢查時局面已經變了 ⇒ 告訴玩家「沒有送出」，不要什麼都沒發生\n",
    "\n  import BattleDialog from './BattleDialog.svelte';\n  import { uiAlert, uiConfirm, clearBattleDialogs } from '$lib/game/battle-dialog';\n  // ⭐v6.715（審查 P3）：按了確定、但重新檢查時局面已經變了 ⇒ 告訴玩家「沒有送出」，不要什麼都沒發生\n"
   ],
   [
    "\n  };\n  // ⭐v6.786 動畫編號一律用流水號：原本的「Date.now() + Math.random()」在這個大小只剩約 1/4096 的精度，\n  //   開局一次發 14 張時約 2% 撞號 ⇒ 畫面直接出現「對戰畫面發生錯誤」（each_key_duplicate）。\n  let animIdSeq = 0;\n  let prizePickAnims = $state<PrizePickAnim[]>([]);\n",
    "\n  };\n  let prizePickAnims = $state<PrizePickAnim[]>([]);\n"
   ],
   [
    "\n        capturedPicks.forEach((p, i) => {\n          const id = ++animIdSeq;\n          const startDelay = i * stagger;\n",
    "\n        capturedPicks.forEach((p, i) => {\n          const id = Date.now() + Math.random() + i * 0.001;\n          const startDelay = i * stagger;\n"
   ],
   [
    "\n            const rect = el.getBoundingClientRect();\n            const popId = ++animIdSeq;\n            damagePops = [...damagePops, {\n",
    "\n            const rect = el.getBoundingClientRect();\n            const popId = Date.now() + Math.random();\n            damagePops = [...damagePops, {\n"
   ],
   [
    "\n        capturedNew.forEach((iid, i) => {\n          const id = ++animIdSeq;\n          const anim: DrawAnim = {\n",
    "\n        capturedNew.forEach((iid, i) => {\n          const id = Date.now() + Math.random() + i * 0.001;\n          const anim: DrawAnim = {\n"
   ],
   [
    "\n  function tickAI() {\n    if (moveFxHold) return;   // ⭐v6.786 招式動畫播完、盤面更新後會再排程\n    if (!game || !poolReady || aiPlayerIndex === null) return;\n",
    "\n  function tickAI() {\n    if (!game || !poolReady || aiPlayerIndex === null) return;\n"
   ],
   [
    "\n\n  // >>> v6786-move-fx\n  // ⭐v6.786 招式動畫（Rule 109）：新盤面在出招當下就算好，動畫播完（或略過、切走分頁、圖沒載好）才放上畫面。先只有 AI 對戰。\n  let moveFx = $state<ReturnType<typeof MoveFx> | null>(null);\n  let moveFxOn = $state(moveFxEnabled()), moveFxReady = $state(0);\n  let moveFxHold = false;   // 播放中：不收任何動作、AI 也不往下走\n  const moveFxHere = $derived(moveFxOn && mode === 'local' && aiPlayerIndex !== null && !isTReplay && !!game);\n  $effect(() => { if (moveFxHere) void loadApprovedFx().then((m) => { moveFxReady = m.size; }); });\n  $effect(() => {   // 寶可夢上場就先載牠的圖\n    if (!moveFxHere || !moveFxReady || !game) return;\n    for (const p of game.players) for (const c of [p.active, ...p.bench]) { const it = c && approvedFx().get(pool.get(c.cardId)?.name ?? ''); if (it) preloadFx(it); }\n  });\n  $effect(() => { void game; if (moveFxHold) moveFx?.finish(); });   // 播到一半換局、返回、悔棋 ⇒ 立刻停\n  /** 玩家開著設定、卡片放大或確認視窗 ⇒ 不蓋上去 */\n  const moveFxCovered = () => showSettingsModal || !!zoomCard || !!lightboxUrl || !!battleDialogPeek();\n  /** 這一手要播的動畫；null＝照舊立刻結算（同步判斷，其他模式的出招流程完全不變） */\n  function moveFxPlanFor(prev: GameState, next: GameState, action: GameAction) {\n    if (!moveFxHere || !moveFx || action.type !== 'ATTACK' || moveFxCovered()) return null;\n    const a = prev.players[prev.activePlayerIndex].active;\n    try {\n      const plan = planMoveFx(prev, next, action, pool, approvedFx(), a ? getEffectiveAttacks(prev, a, pool)[action.attackIndex]?.atk.name ?? '' : '');\n      return plan && !document.hidden && fxSheet(plan.attacker.item, 'attack') ? plan : null;   // 圖還沒載好 ⇒ 照舊立刻結算\n    } catch { return null; }\n  }\n  /** 這一手擲的硬幣先播（不然動畫會先爆結果）；前一手的硬幣、出牌展示也等它播完。最多等 7 秒；回傳 false＝不播招式、直接結算 */\n  async function moveFxCoins(prev: GameState, next: GameState): Promise<boolean> {\n    const batch: Parameters<typeof enqueueCoinFlips>[0] = [];\n    for (const e of next.log) if ((e.timestamp ?? 0) > lastLogProcessed) for (const c of parseCoinFlipAnimationEvents(e.message)) batch.push({ result: c.result, label: c.label, source: coinFlipSource(e.message), hold: coinLogHoldKeyFor(next.log, e) });\n    lastLogProcessed = Math.max(lastLogProcessed, ...next.log.slice(-400).map((e) => e.timestamp ?? 0));   // 結算後不再播一次\n    enqueueCoinFlips(batch);\n    const busy = () => !!coinFlip || coinFlipQueue.length > 0 || !!cardRevealCur || cardRevealQueue.length > 0;\n    for (const end = Date.now() + 7000; busy() && game === prev && Date.now() < end && !document.hidden && !moveFxGone;) await new Promise((r) => setTimeout(r, 50));\n    return !busy() && game === prev && !moveFxGone && !moveFxCovered();\n  }\n  let moveFxGone = false; onDestroy(() => { moveFxGone = true; });\n  /** ok＝false：播放期間盤面已經被換掉，這一手作廢。hit＝打中的音效已經播過 */\n  async function playMoveFx(plan: MoveFxPlan, prev: GameState, next: GameState, action: GameAction): Promise<{ ok: boolean; hit: boolean }> {\n    moveFxHold = true; turnBanner = null;\n    let hit = false;\n    try { if (await moveFxCoins(prev, next)) hit = await moveFx!.run(plan, () => playSfxEvents(computeSfxEvents(prev, next, action as never, pool, { mode: 'local', myPlayerIndex, aiPlayerIndex }).filter((e) => e.name.startsWith('attack')))); }\n    catch (e) { console.warn('[move-fx]', e); }\n    finally { moveFxHold = false; }\n    const ok = game === prev && !moveFxGone;\n    if (!ok && !moveFxGone && game && aiPlayerIndex !== null) scheduleAI();   // 播放期間 AI 的那一拍被跳過，補排一次\n    return { ok, hit };\n  }\n  // <<< v6786-move-fx\n\n  async function dispatch(\n",
    "\n\n  async function dispatch(\n"
   ],
   [
    "\n    if (!game || !poolReady) return;\n    if (moveFxHold) return;   // ⭐v6.786\n    if (rankedSurrenderId === game.id) return;\n",
    "\n    if (!game || !poolReady) return;\n    if (rankedSurrenderId === game.id) return;\n"
   ],
   [
    "\n    }\n    // ⭐v6.786 有動畫才等；沒有就照舊同步往下走\n    let _fxHit = false;\n    const _fxPlan = newState !== prevState ? moveFxPlanFor(prevState, newState, action as GameAction) : null;\n    if (_fxPlan) { const r = await playMoveFx(_fxPlan, prevState, newState, action as GameAction); if (!r.ok) return; _fxHit = r.hit; }\n    // v4.74 + v4.75 練習模式：在「人類玩家主要 action」前 snapshot 1 步\n",
    "\n    }\n    // v4.74 + v4.75 練習模式：在「人類玩家主要 action」前 snapshot 1 步\n"
   ],
   [
    "\n    if (newState !== prevState) {\n      dispatchSfxForAction(action, prevState, newState, _fxHit);\n    }\n",
    "\n    if (newState !== prevState) {\n      dispatchSfxForAction(action, prevState, newState);\n    }\n"
   ],
   [
    "\n    if (!canAct) return;   // ⭐v6.197 觀戰／認不出座位：連本地的 copy-attack 選單都不開\n    if (moveFxHold) return;   // ⭐v6.786 播放中用鍵盤按到底下的招式鈕也不算\n    // >>> v6640-turn-start-guard\n",
    "\n    if (!canAct) return;   // ⭐v6.197 觀戰／認不出座位：連本地的 copy-attack 選單都不開\n    // >>> v6640-turn-start-guard\n"
   ],
   [
    "\n    next: GameState,\n    attackPlayed = false,   // ⭐v6.786 招式動畫打中時已經播過攻擊音\n  ): void {\n",
    "\n    next: GameState,\n  ): void {\n"
   ],
   [
    "\n      playSfxEvents(computeSfxEvents(prev, next, action as unknown as ({ type: string } & Record<string, unknown>),\n        pool, { mode, myPlayerIndex, aiPlayerIndex }).filter((e) => !attackPlayed || !e.name.startsWith('attack')));\n    } catch { /* 音效不影響遊戲 */ }\n",
    "\n      playSfxEvents(computeSfxEvents(prev, next, action as unknown as ({ type: string } & Record<string, unknown>),\n        pool, { mode, myPlayerIndex, aiPlayerIndex }));\n    } catch { /* 音效不影響遊戲 */ }\n"
   ],
   [
    "\n<BattleDialog />\n<MoveFx bind:this={moveFx} mySeat={myIdx} imageOf={(id) => pool.get(id)?.imageUrl ?? ''} />\n\n",
    "\n<BattleDialog />\n\n"
   ],
   [
    "\n        {#if game}<button type=\"button\" class=\"toggle-btn\" style=\"width:100%\" aria-live=\"polite\" onclick={copyBattleLog}>{logCopied || '📋 複製對戰紀錄'}</button>{/if}\n        {#if mode === 'local' && aiPlayerIndex !== null}<MoveFxSetting onchange={(on) => { moveFxOn = on; }} />{/if}\n        <KbdShortcutsSetting />\n",
    "\n        {#if game}<button type=\"button\" class=\"toggle-btn\" style=\"width:100%\" aria-live=\"polite\" onclick={copyBattleLog}>{logCopied || '📋 複製對戰紀錄'}</button>{/if}\n        <KbdShortcutsSetting />\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n        <div class=\"log-body\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n        <div class=\"log-body\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.773\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n<div class=\"log-body\" data-ver=\"v6.772\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.773\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n<div class=\"log-body\" data-ver=\"v6.772\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.772\">線上大廳沒登入時會自動給訪客名稱。手機對戰上排按鈕更好點，選牌視窗不會因為圖片還沒載入而跳動。卡牌資料庫第一列可以直接搜尋，牌組編輯器的篩選可以收起來，測抽可以看每張卡的起手與獎賞機率。設定裡可以複製對戰紀錄。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.786</span> <b>AI 對戰可以播放招式動畫（測試中）</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，有動畫的寶可夢出招會播放攻擊動畫，播完才結算；點一下可以略過，也可以在設定關閉。目前只有部分寶可夢有動畫。另外修正開局時偶爾出現「對戰畫面發生錯誤」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.784</span> <b>擲硬幣動畫變快，點一下可以直接看結果</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.786</span> <b>AI 對戰可以播放招式動畫（測試中）</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，有動畫的寶可夢出招會播放攻擊動畫，播完才結算；點一下可以略過，也可以在設定關閉。目前只有部分寶可夢有動畫。另外修正開局時偶爾出現「對戰畫面發生錯誤」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.784</span> <b>擲硬幣動畫變快，點一下可以直接看結果</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.784</span> <b>擲硬幣動畫變快，點一下可以直接看結果</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.773\">\n        <summary><span class=\"ver-badge\">v6.773</span> <b>卡牌頁新增相關卡牌與卡包目錄</b><br></summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.773</span> <b>卡牌頁新增相關卡牌與卡包目錄</b><br></summary>\n        <div class=\"log-body\">單卡頁可以直接點到同名卡、進化前後的卡，以及同卡包的前後張；新增卡包目錄頁。對戰聊天室與背景中的錦標賽分頁減少連線次數。熱門牌組場數太少時不顯示勝率。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.746\">\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.786\n",
  "pairs": [
   [
    "6.786\n",
    "6.785\n"
   ]
  ]
 }
};

export function revertV6786IfPresent(path, source) {
  const edit = V6786_EDITS[path];
  let text = revertV6787IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6786 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
