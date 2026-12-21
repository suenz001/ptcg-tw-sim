// v6.740 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.739）。
//   歷史守衛的還原鏈由新到舊：revert-v6739 先呼叫本檔，把 v6.740 的改動退回 v6.739。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6741IfPresent } from './revert-v6741-seo-automated-rules.mjs';   // ⭐v6.741：還原鏈由新到舊，先退回 v6.740

export const V6740_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.740';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.740';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.739';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/audio/sfx.ts": {
  "marker": "\nconst activeNodes = new Set<AudioScheduledSourceNode>();\n// ⭐v6.740（站長 2026-12-20：開局「遊戲開始」音效被擲硬幣聲蓋掉）\n//   根因：開局先播 ready-go（錄音檔，1 個節點），緊接著 coin-spin 一次排好 10 聲 × 4 個振盪器＝40 個節點\n//   ⇒ 立刻超過舊上限 32，「最舊的」ready-go 被 stop() 掉；coin-spin 自己最前面幾聲也被擠掉。\n//   修法：① 上限提高到 64（coin-spin＋起手發牌＋ready-go 同時也放得下）；\n//         ② 錄音檔類（ready-go）標成不可擠掉：超過上限時跳過它，改擠最舊的合成短音。\nconst MAX_ACTIVE = 64;\nconst noEvict = new WeakSet<AudioScheduledSourceNode>();\n\nfunction trackNode(node: AudioScheduledSourceNode, keep = false): void {\n  activeNodes.add(node);\n  if (keep) noEvict.add(node);\n  node.addEventListener('ended', () => activeNodes.delete(node));\n  // 超過上限 → dequeue 最舊、且不是錄音檔的節點（Set iteration order = insertion order）\n  if (activeNodes.size > MAX_ACTIVE) {\n    for (const oldest of activeNodes) {\n      if (noEvict.has(oldest)) continue;\n      try { oldest.stop(); } catch { /* already stopped */ }\n      activeNodes.delete(oldest);\n      break;\n    }\n",
  "pairs": [
   [
    "\nconst activeNodes = new Set<AudioScheduledSourceNode>();\n// ⭐v6.740（站長 2026-12-20：開局「遊戲開始」音效被擲硬幣聲蓋掉）\n//   根因：開局先播 ready-go（錄音檔，1 個節點），緊接著 coin-spin 一次排好 10 聲 × 4 個振盪器＝40 個節點\n//   ⇒ 立刻超過舊上限 32，「最舊的」ready-go 被 stop() 掉；coin-spin 自己最前面幾聲也被擠掉。\n//   修法：① 上限提高到 64（coin-spin＋起手發牌＋ready-go 同時也放得下）；\n//         ② 錄音檔類（ready-go）標成不可擠掉：超過上限時跳過它，改擠最舊的合成短音。\nconst MAX_ACTIVE = 64;\nconst noEvict = new WeakSet<AudioScheduledSourceNode>();\n\nfunction trackNode(node: AudioScheduledSourceNode, keep = false): void {\n  activeNodes.add(node);\n  if (keep) noEvict.add(node);\n  node.addEventListener('ended', () => activeNodes.delete(node));\n  // 超過上限 → dequeue 最舊、且不是錄音檔的節點（Set iteration order = insertion order）\n  if (activeNodes.size > MAX_ACTIVE) {\n    for (const oldest of activeNodes) {\n      if (noEvict.has(oldest)) continue;\n      try { oldest.stop(); } catch { /* already stopped */ }\n      activeNodes.delete(oldest);\n      break;\n    }\n",
    "\nconst activeNodes = new Set<AudioScheduledSourceNode>();\nconst MAX_ACTIVE = 32;\n\nfunction trackNode(node: AudioScheduledSourceNode): void {\n  activeNodes.add(node);\n  node.addEventListener('ended', () => activeNodes.delete(node));\n  // 超過上限 → dequeue 最舊（Set iteration order = insertion order）\n  if (activeNodes.size > MAX_ACTIVE) {\n    const oldest = activeNodes.values().next().value;\n    if (oldest) {\n      try { oldest.stop(); } catch { /* already stopped */ }\n      activeNodes.delete(oldest);\n    }\n"
   ],
   [
    "\n  src.start(t);\n  trackNode(src, true);   // ⭐v6.740：開始音效不可被同時發出的擲硬幣聲擠掉\n}\n",
    "\n  src.start(t);\n  trackNode(src);\n}\n"
   ]
  ]
 },
 "src/lib/decks/PresetCatalog.svelte": {
  "marker": "\n  let busy = $state(false);\n  let hasSnapshot = $state(false);\n  let currentIds: string[] = [];\n",
  "pairs": [
   [
    "\n  let busy = $state(false);\n  let hasSnapshot = $state(false);\n  let currentIds: string[] = [];\n",
    "\n  let busy = $state(false);\n  let hasSnapshot = false;\n  let currentIds: string[] = [];\n"
   ],
   [
    "\n      const data = parsePresetCatalog(JSON.parse(localStorage.getItem(key) || 'null'));\n      // ⭐v6.740（站長 2026-12-20「我不想看到抖動」）：有上次的清單就直接用，背景靜默更新，不再顯示「正在更新」\n      //   （原本每次進頁面都在頁首插一行提示、更新完又拿掉 ⇒ 整頁往下推再彈回）。只有失敗才提示。\n      if (data) { adopt(data.decks); hasSnapshot = true; }\n    } catch { /* 沒有快照，等待伺服器 */ }\n",
    "\n      const data = parsePresetCatalog(JSON.parse(localStorage.getItem(key) || 'null'));\n      if (data) { adopt(data.decks); hasSnapshot = true; message = '正在更新預設牌組，暫時顯示先前清單…'; }\n    } catch { /* 沒有快照，等待伺服器 */ }\n"
   ],
   [
    "\n</script>\n<!-- ⭐v6.740：提示改成浮在畫面下方（position:fixed），出現或消失都不推動頁面版面 -->\n{#if removed || message}\n  <div class=\"preset-catalog-toast\">\n    {#if removed}<p role=\"status\">預設牌組清單已更新；若已選牌組被下架，請重新選擇。進行中的對戰與已報名牌表仍保留。 <button onclick={() => { removed = false; }}>知道了</button></p>{/if}\n    {#if message}<p role=\"status\">{message} <button onclick={refresh} disabled={busy}>重新載入預組</button>{#if hasSnapshot}<button onclick={() => { message = ''; }}>知道了</button>{/if}</p>{/if}\n  </div>\n{/if}\n\n<style>\n  .preset-catalog-toast {\n    position: fixed;\n    left: 50%;\n    transform: translateX(-50%);\n    /* 手機底部有帳號導覽列 ⇒ 抬高；再加 iPhone 底部安全區 */\n    bottom: calc(var(--safe-bottom, 0px) + 76px);\n    z-index: 40;\n    width: max-content;\n    max-width: min(92vw, 560px);\n    display: flex;\n    flex-direction: column;\n    gap: 6px;\n    pointer-events: none;\n  }\n  .preset-catalog-toast p {\n    pointer-events: auto;\n    margin: 0;\n    padding: 8px 12px;\n    border-radius: 10px;\n    background: var(--ui-bg-elev, #fff);\n    color: var(--ui-text, #222);\n    border: 1px solid var(--ui-border, rgba(0, 0, 0, 0.15));\n    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);\n    font-size: 0.9rem;\n    line-height: 1.45;\n  }\n  .preset-catalog-toast button { margin-left: 6px; }\n  /* ⭐v6.740（審查 P2）對戰畫面不顯示：浮動提示會蓋到手牌與行動按鈕（對戰中有上次的清單就夠用） */\n  :global(html[data-battle-view]) .preset-catalog-toast { display: none; }\n</style>\n",
    "\n</script>\n{#if removed}<p role=\"status\">預設牌組清單已更新；若已選牌組被下架，請重新選擇。進行中的對戰與已報名牌表仍保留。</p>{/if}\n{#if message}<p role=\"status\">{message} <button onclick={refresh} disabled={busy}>重新載入預組</button></p>{/if}\n"
   ]
  ]
 },
 "src/lib/game/ai.ts": {
  "marker": "\n// >>> v6686-opponent-energy-ai-import\nimport { chooseOpponentEnergyReturn, hostEnergyCardsOfType } from './effects';\n// <<< v6686-opponent-energy-ai-import\nimport { ATTACK_PRE_DISCARD_CHOICE, getEnergyDiscardUnits, preDiscardOptInThreshold, damageCounterCount, cardPrintsAbility } from './effects/_shared';   // ⭐v6.456 若希望全有或全無門檻（與引擎／畫面同一支）\n// v6.202：「這隻場上寶可夢的這個特性此刻是否生效」中央述詞（v6.196 建立於 defense.ts）。\n",
  "pairs": [
   [
    "\n// >>> v6686-opponent-energy-ai-import\nimport { chooseOpponentEnergyReturn, hostEnergyCardsOfType } from './effects';\n// <<< v6686-opponent-energy-ai-import\nimport { ATTACK_PRE_DISCARD_CHOICE, getEnergyDiscardUnits, preDiscardOptInThreshold, damageCounterCount, cardPrintsAbility } from './effects/_shared';   // ⭐v6.456 若希望全有或全無門檻（與引擎／畫面同一支）\n// v6.202：「這隻場上寶可夢的這個特性此刻是否生效」中央述詞（v6.196 建立於 defense.ts）。\n",
    "\n// >>> v6686-opponent-energy-ai-import\nimport { chooseOpponentEnergyReturn } from './effects';\n// <<< v6686-opponent-energy-ai-import\nimport { ATTACK_PRE_DISCARD_CHOICE, getEnergyDiscardUnits, preDiscardOptInThreshold, damageCounterCount } from './effects/_shared';   // ⭐v6.456 若希望全有或全無門檻（與引擎／畫面同一支）\n// v6.202：「這隻場上寶可夢的這個特性此刻是否生效」中央述詞（v6.196 建立於 defense.ts）。\n"
   ],
   [
    "\nimport { copyAttackCandidates } from './copy-attack';   // ⭐v6.553 借招候選唯一來源（leaf，不會成環）\nimport { actionLosesGameNow, actionWeakensAttackThisTurn, bestNowOutcome, estimateIfPromoted, evaluateAttack, isInSimResolve, isPointlessAttack, LOSE_SCORE, PRIZE_SCORE_UNIT, setSimSelectionResolver, type AttackEval } from './ai-eval';\n// ⭐v6.429 呆呆王「牌庫頂借招」打法（站長說明）；只對場上／手上有會耀閃挑戰寶可夢的一方生效\n",
    "\nimport { copyAttackCandidates } from './copy-attack';   // ⭐v6.553 借招候選唯一來源（leaf，不會成環）\nimport { actionLosesGameNow, actionWeakensAttackThisTurn, estimateIfPromoted, evaluateAttack, isInSimResolve, isPointlessAttack, LOSE_SCORE, PRIZE_SCORE_UNIT, setSimSelectionResolver, type AttackEval } from './ai-eval';\n// ⭐v6.429 呆呆王「牌庫頂借招」打法（站長說明）；只對場上／手上有會耀閃挑戰寶可夢的一方生效\n"
   ],
   [
    "\n\n  // ⭐v6.740 小秘書 AI 強化（實驗 2～14）只在小秘書量測過的兩副牌生效（超級路卡利歐Z／巨金怪、多龍巴魯托／火焰雞）。\n  //   其他牌組維持原本行為：它們沒有量測過，不能讓沒驗證過的改動影響（評估只能否決不能認可）。\n  const _museAxis = isLucarioZMetagross(player, pool) || isBlazikenDragapult(player, pool);\n  // 進化\n  const evoTargets = getEvolvableTargets(state, pool).filter(t => {\n    if (!_museAxis) return true;   // ⭐v6.740：限兩副量測過的牌\n    // 實驗3b（2026-12-20 Chang）：金屬怪是填能引擎（金屬製造者），不急著進化巨金怪。\n    //   保留金屬怪，只在：場上還有另一隻金屬怪接續製造／該金屬怪鋼≥3（金屬之錘將成）／\n    //   它在戰鬥場／我方獎勵剩≤2（終局集中）時才進化。\n    const from = [player.active, ...player.bench].find(c => c?.iid === t.fromIid);\n    // ⭐v6.740：只認印有「金屬製造者」的金屬怪（同名其他印刷沒有這個特性；test-v6257 E2）\n    if (!from || pool.get(from.cardId)?.name !== '金屬怪' || !cardPrintsAbility(pool.get(from.cardId), '金屬製造者')) return true;\n    const toName = pool.get(player.hand.find(c => c.iid === t.toIids[0])?.cardId ?? '')?.name;\n    if (toName !== '巨金怪') return true;\n    const otherMetang = player.bench.some(c => c.iid !== from.iid && cardPrintsAbility(pool.get(c.cardId), '金屬製造者') && pool.get(c.cardId)?.name === '金屬怪');\n    const steel = hostEnergyCardsOfType(from, 'Metal', pool).length;   // ⭐v6.740：走中央 host-aware 述詞（基本鋼能量結果相同）\n    return otherMetang || steel >= 3 || player.active?.iid === from.iid || player.prizes.length <= 2;\n  });\n  if (evoTargets.length > 0) {\n    // 實驗9（2026-12-21）：進化優先序——原本取第一個目標無判準。主攻線二階/最終型優先\n    //   （多龍巴魯托ex/火焰雞ex/超級路卡利歐Zex/巨金怪）> 主攻線一階（多龍奇/力壯雞/金屬怪）\n    //   > 其他；同級戰鬥場優先、已附能量多者優先（接力線先成型）。\n    const evoScore = (t: typeof evoTargets[number]): number => {\n      const toName = pool.get(player.hand.find(c => c.iid === t.toIids[0])?.cardId ?? '')?.name ?? '';\n      const from = [player.active, ...player.bench].find(c => c?.iid === t.fromIid);\n      let s = 0;\n      if (['多龍巴魯托ex', '火焰雞ex', '超級路卡利歐Zex', '巨金怪'].includes(toName)) s += 300;\n      else if (['多龍奇', '力壯雞', '金屬怪'].includes(toName)) s += 200;\n      else if (toName.endsWith('ex')) s += 100;\n      if (player.active?.iid === t.fromIid) s += 10;\n      s += (from?.energyAttached.length ?? 0);\n      return s;\n    };\n    const t = _museAxis ? [...evoTargets].sort((a, b) => evoScore(b) - evoScore(a))[0] : evoTargets[0];   // ⭐v6.740：其他牌組維持取第一個\n    return { type: 'EVOLVE', fromIid: t.fromIid, toIid: t.toIids[0] };\n",
    "\n\n  // 進化\n  const evoTargets = getEvolvableTargets(state, pool);\n  if (evoTargets.length > 0) {\n    const t = evoTargets[0];\n    return { type: 'EVOLVE', fromIid: t.fromIid, toIid: t.toIids[0] };\n"
   ],
   [
    "\n  if (player.bench.length < 5) {\n    // 實驗5（2026-12-20 小秘書）dominated-action mask：謝米（花之帷幔防特性傷害）只在對手場上\n    //   有特性傷害威脅（願增猿/黑夜魔靈/彷徨夜靈）時才下備戰；無威脅下備戰＝白送獎勵靶＋占位。\n    //   ⚠ v6.740 查卡面（static/cards 14672）：花之帷幔是「自己的備戰寶可夢（擁有規則的除外）不會受到對手**招式**的傷害」，\n    //     不是防特性；上面三隻的特性（移動／放置傷害指示物）它擋不到。這條是小秘書量測有效的行為，先原樣保留（只限兩副牌），\n    //     判準的理由待小秘書重新確認。\n    const _oppField = [state.players[(1 - myIdx) as 0 | 1].active, ...state.players[(1 - myIdx) as 0 | 1].bench];\n    const _abilityDmgThreat = _oppField.some(c => c && ['願增猿', '黑夜魔靈', '彷徨夜靈'].includes(pool.get(c.cardId)?.name ?? ''));\n    const basics = getPlayableBasics(state, pool).filter(iid => {\n      const inst = player.hand.find(c => c.iid === iid);\n      if (_museAxis && inst && cardPrintsAbility(pool.get(inst.cardId), '花之帷幔') && pool.get(inst.cardId)?.name === '謝米' && !_abilityDmgThreat) return false;   // ⭐v6.740：限兩副量測過的牌\n      return true;\n    });\n    if (basics.length > 0) {\n",
    "\n  if (player.bench.length < 5) {\n    const basics = getPlayableBasics(state, pool);\n    if (basics.length > 0) {\n"
   ],
   [
    "\n  if (!player.energyAttachedThisTurn && player.active) {\n    if (isMarruneDragapult(player, pool) || isBlazikenDragapult(player, pool)) {\n      const dragapultAct = dragapultEnergyAction(state, player, pool, myIdx);\n      if (dragapultAct) return dragapultAct;\n    } else if (isLucarioZMetagross(player, pool)\n      // ⭐v6.740（審查 P3）手上沒有基本【鋼】能量時（玩家自組的同軸牌組帶別種能量）回到通用附能邏輯，不整回合不附\n      && aiAttachableHandEnergies(state, myIdx, pool).some(e => getBasicEnergyType(pool.get(e.cardId)) === 'Metal')) {\n      const lucAct = lucarioZEnergyAction(state, player, pool, myIdx);\n      if (lucAct) return lucAct;\n      // 沒目標 → 跳過附能量（不亂填、不超填）\n    } else {\n",
    "\n  if (!player.energyAttachedThisTurn && player.active) {\n    if (isMarruneDragapult(player, pool)) {\n      const dragapultAct = dragapultEnergyAction(state, player, pool, myIdx);\n      if (dragapultAct) return dragapultAct;\n      // 沒目標 → 跳過附能量（不亂填）\n    } else {\n"
   ],
   [
    "\n  if (trainerIids.length > 0) {\n    // 實驗7（2026-12-20 小秘書）支援者優先序：依盤面選支援者，無用時保留不用\n    //   赤松：棄牌有基本能量且備戰有缺能攻擊手才打，否則保留；滿充：戰鬥場受傷才打，否則保留；\n    //   莉莉艾手牌≤4 優先、手牌多降優先；裁判手牌≤3 優先；搜尋系（小剛/拉姆達/空手道王）前期優先。\n    //   老大的指令已由 planGust 中央判定（能收獎優先、否則保留），不在此列。\n    const _nameOf = (iid: string) => pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name ?? '';\n    const _discardBasicEnergy = player.discard.filter(c => { const cc = pool.get(c.cardId); return cc?.supertype === 'Energy' && cc?.subtype === 'Basic'; }).length;\n    const _benchNeedsEnergy = player.bench.some(b => {\n      const bc = pool.get(b.cardId);\n      return !!bc?.attacks?.length && Math.max(...bc.attacks.map(a => a.cost?.length ?? 0)) > b.energyAttached.length;\n    });\n    // 實驗7b：多龍 -2.33pp 觸擋（赤松保留/莉莉艾降優先有害），路卡Z +0.38pp；\n    //   赤松保留與莉莉艾/裁判分級只在路卡Z軸生效，多龍維持原行為。\n    const _lucZ = isLucarioZMetagross(player, pool);\n    // 實驗12（2026-12-21）物品保留/順序：原本物品一律 5 分排支援者後、無保留判準。\n    //   夜間擔架棄牌無主攻線/基本能量先保留；神奇糖果只給主攻二階；寶芬備戰滿保留；\n    //   搜尋物品（寶芬/平板/高級球）排在抽牌支援者前先展開，糖果最高。\n    const _drag = isBlazikenDragapult(player, pool);\n    const _mainLine = _drag\n      ? ['多龍梅西亞', '多龍奇', '多龍巴魯托ex', '火稚雞', '力壯雞', '火焰雞ex', '願增猿', '含羞苞']\n      : ['利歐路', '超級路卡利歐Zex', '鐵啞鈴', '金屬怪', '巨金怪'];\n    const _fieldNames = [player.active, ...player.bench].filter(Boolean).map(c => pool.get(c!.cardId)?.name ?? '');\n    const _handNames = player.hand.map(h => pool.get(h.cardId)?.name ?? '');\n    trainerIids = trainerIids.filter(iid => {\n      const n = _nameOf(iid);\n      if (!_drag && !_lucZ) return true;\n      if (n === '夜間擔架') {\n        return player.discard.some(c => _mainLine.includes(pool.get(c.cardId)?.name ?? ''))\n          || _discardBasicEnergy >= 1;\n      }\n      if (n === '神奇糖果') {\n        return (_handNames.includes('多龍巴魯托ex') && _fieldNames.includes('多龍梅西亞'))\n          || (_handNames.includes('火焰雞ex') && _fieldNames.includes('火稚雞'));\n      }\n      if (n === '好友寶芬') return player.bench.length < 5;\n      return true;\n    });\n    trainerIids = trainerIids.filter(iid => {\n      const n = _nameOf(iid);\n      if (n === '赤松' && _lucZ) return _discardBasicEnergy >= 1 && _benchNeedsEnergy;\n      if (n === '滿充的體貼' && (_drag || _lucZ)) return (player.active?.damage ?? 0) > 0 && player.bench.length > 0;   // ⭐v6.740：限兩副量測過的牌\n      return true;\n    });\n    const sorted = [...trainerIids].sort((a, b) => {\n",
    "\n  if (trainerIids.length > 0) {\n    const sorted = [...trainerIids].sort((a, b) => {\n"
   ],
   [
    "\n        const c = pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '');\n        if (c?.subtype === 'Supporter' && !(_drag || _lucZ)) return 10;   // ⭐v6.740：其他牌組維持原本「支援者一律 10」\n        if (c?.subtype === 'Supporter') {\n          const hand = player.hand.length;\n          switch (c.name) {\n            case '赤松': return _lucZ ? 30 : 10;\n            case '滿充的體貼': return (player.active?.damage ?? 0) >= 60 ? 25 : 8;\n            case '莉莉艾的決意': return _lucZ ? (hand <= 4 ? 25 : hand <= 6 ? 12 : 4) : 10;\n            case '裁判': return _lucZ ? (hand <= 3 ? 20 : 6) : 10;\n            case '小剛的發掘': case '火箭隊的拉姆達': case '空手道王的演練':\n              return player.prizes.length >= 5 ? 18 : 10;\n            default: return 10;\n          }\n        }\n        if (c?.supertype === 'Energy') return 0;\n        // 實驗12：物品依缺口排序（搜尋展開先於抽牌支援者，糖果進化最高）\n        if (_drag || _lucZ) {\n          switch (c?.name) {\n            case '神奇糖果': return 28;\n            case '好友寶芬': return player.bench.length <= 3 ? 26 : 14;\n            case '寶可平板': return 24;\n            case '高級球': return player.hand.length >= 5 ? 22 : 12;\n            case '夜間擔架': return 16;\n            case '能量回收器': return _discardBasicEnergy >= 3 ? 15 : 4;\n            // 實驗14：競技場早打（壓對手競技場/先建立場地），不排在所有物品後\n            case '阻礙之塔': case '火箭隊的監視塔': case '引力山岳':\n              return state.activeStadium ? 15 : 18;\n            default: return 5;\n          }\n        }\n        return 5;\n",
    "\n        const c = pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '');\n        if (c?.subtype === 'Supporter') return 10; // 支援者優先\n        if (c?.supertype === 'Energy') return 0;\n        return 5;\n"
   ],
   [
    "\n\n  // 實驗8（2026-12-20 小秘書）撤退保獎勵（多龍 -0.22pp、路卡Z +0.18pp，限路卡Z軸）：戰鬥場規則寶可夢殘血（remHP≤140）下回合大概率被收、\n  //   本回合攻擊拿不到獎賞、備戰有已填能接力、撤退費≤1 ⇒ 先撤退保獎勵，不站著送。\n  if (isLucarioZMetagross(player, pool) && player.active && player.bench.length > 0 && canRetreat(state, pool)\n      && computeActiveRetreatCostFor(state, myIdx, pool) <= 1\n      && isRulePokemon(pool.get(player.active.cardId))\n      && _remHP(player.active, pool, state) <= 140\n      && player.active.damage > 0) {\n    const _ready = player.bench.find(b => {\n      const bc = pool.get(b.cardId);\n      return !!bc?.attacks?.length && b.energyAttached.length >= Math.min(...bc.attacks.map(a => a.cost?.length ?? 99));\n    });\n    if (_ready) {\n      let _canKo = false;\n      try { _canKo = bestNowOutcome(state, myIdx, pool).prizes >= 0.99; } catch { _canKo = false; }\n      if (!_canKo) return { type: 'RETREAT', newActiveIid: _ready.iid };\n    }\n  }\n  // >>> v6689-ai-attack-select\n",
    "\n\n  // >>> v6689-ai-attack-select\n"
   ],
   [
    "\n        if (!card || card.supertype !== 'Pokemon') return 1;  // 非寶可夢中性\n        // 實驗10（2026-12-21）：搜尋目標依缺口選（多龍/路卡Z軸）——\n        //   缺主攻基礎 > 缺主攻進化（上一階在場）> 缺封鎖手含羞苞 > 其他基礎 > 針對卡。\n        //   原本只有基礎3/可進化2/無用0＋HP排序，寶芬常抓高HP副手而非缺的主攻基礎。\n        if (isBlazikenDragapult(actorPlayer, pool) || isLucarioZMetagross(actorPlayer, pool)) {\n          const mainBasics = ['多龍梅西亞', '火稚雞', '利歐路', '鐵啞鈴'];\n          const mainEvos = ['多龍奇', '多龍巴魯托ex', '力壯雞', '火焰雞ex', '金屬怪', '超級路卡利歐Zex', '巨金怪'];\n          const fieldNames = new Set([\n            actorPlayer.active ? pool.get(actorPlayer.active.cardId)?.name : null,\n            ...actorPlayer.bench.map(c => pool.get(c.cardId)?.name),\n          ].filter((n): n is string => !!n));\n          if (mainBasics.includes(card.name)) return _fieldHandNames.has(card.name) ? 20 : 50;\n          if (mainEvos.includes(card.name)) {\n            if (card.evolvesFrom && fieldNames.has(card.evolvesFrom)) return 40;\n            if (card.evolvesFrom && _fieldHandNames.has(card.evolvesFrom)) return 25;\n            return 8;\n          }\n          if (card.name === '含羞苞') return _fieldHandNames.has('含羞苞') ? 5 : 35;\n          if (cardPrintsAbility(card, '花之帷幔') && card.name === '謝米') return 5;   // ⭐v6.740：只認有花之帷幔的印刷\n          if (Boolean(isBasicPokemonCard(card))) return 15;\n          if (card.evolvesFrom && _fieldHandNames.has(card.evolvesFrom)) return 10;\n          return 0;\n        }\n        if (_lineNeed && ((_lineNeed.needBasic && card.name === _lineNeed.basicName) || (_lineNeed.needEvo && card.name === _lineNeed.evoName))) return 5;\n",
    "\n        if (!card || card.supertype !== 'Pokemon') return 1;  // 非寶可夢中性\n        if (_lineNeed && ((_lineNeed.needBasic && card.name === _lineNeed.basicName) || (_lineNeed.needEvo && card.name === _lineNeed.evoName))) return 5;\n"
   ],
   [
    "\n      // <<< v6673-ai-no-self-loss\n      // ⭐v6.740（審查 P2）小秘書 patch 的「實驗11 道具附著目標」已移除：附道具的選擇視窗類型是 heal-target（effects/cards/tools.ts），\n      //   不是 bench-choose ⇒ 那段永遠不會執行，量測數字也不含它。要做道具目標請改在 heal-target 分支、重新量測。\n      // 實驗13：附能類 bench 選擇依預想表選主攻缺能者，不取第一隻\n      //   ⚠ v6.740 查證：實際走到這裡的是 bench-choose 型的附能（能量硬幣、能量貼紙、女服務生等）；\n      //     沸騰鬥志（blaziken-boiling-attach）是 heal-target、金屬製造者是 deck-search，都不經過這段。\n      if ((sel.effectKey ?? '').includes('attach')\n        && isBlazikenDragapult(actorPlayer, pool)) { // 實驗13b 限多龍軸\n        const attachScore = (c: CardInstance): number => {\n          const card = pool.get(c.cardId);\n          const name = card?.name ?? '';\n          let s = 0;\n          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) s += 100;\n          else if (['火焰雞ex', '巨金怪'].includes(name)) s += 80;\n          else if (['多龍奇', '力壯雞', '金屬怪'].includes(name)) s += 50;\n          else if (['含羞苞', '謝米', '願增猿'].includes(name)) s -= 100;\n          const maxCost = Math.max(0, ...(card?.attacks ?? []).map(a => a.cost?.length ?? 0));\n          if (c.energyAttached.length >= maxCost) s -= 200; // 已湊滿不超填\n          if (actorPlayer.active?.iid === c.iid) s += 20;\n          return s;\n        };\n        const pick = [...bench].sort((a, b) => attachScore(b) - attachScore(a))[0];\n        return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };\n      }\n      // 實驗14：換位上場選已填能主攻手，不取第一隻（工具怪殿後）\n      if ((sel.effectKey ?? '').includes('switch')\n        && (isBlazikenDragapult(actorPlayer, pool) || isLucarioZMetagross(actorPlayer, pool))) {\n        const switchScore = (c: CardInstance): number => {\n          const name = pool.get(c.cardId)?.name ?? '';\n          let s = c.energyAttached.length * 30 - c.damage / 10;\n          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) s += 100;\n          else if (['火焰雞ex', '巨金怪'].includes(name)) s += 80;\n          else if (['含羞苞', '謝米', '願增猿', '金屬怪'].includes(name)) s -= 80;\n          return s;\n        };\n        const pick = [...bench].sort((a, b) => switchScore(b) - switchScore(a))[0];\n        return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };\n      }\n      // 單選：選 HP 剩最少（最危險的）給支援\n",
    "\n      // <<< v6673-ai-no-self-loss\n      // 單選：選 HP 剩最少（最危險的）給支援\n"
   ],
   [
    "\n        const me = state.players[sel.actorIdx];\n        // 實驗13：火焰雞軸願增猿搬傷也走 KO 線判準（原本只認魔靈軸，其餘選殘血最少）\n        if (isMarruneDragapult(me, pool) || isBlazikenDragapult(me, pool)) {\n          const amount = (sel.params?.amount as number) ?? 30;\n",
    "\n        const me = state.players[sel.actorIdx];\n        if (isMarruneDragapult(me, pool)) {\n          const amount = (sel.params?.amount as number) ?? 30;\n"
   ],
   [
    "\n      }\n      // 實驗13：多龍/路卡Z軸依預想表分配（主攻缺能優先、湊滿招式費用就停），不平均散\n      if (isBlazikenDragapult(actorPlayer, pool)) { // 實驗13b：路卡Z -3.20pp 觸擋，限多龍軸\n        const field = [actorPlayer.active, ...actorPlayer.bench].filter(Boolean) as CardInstance[];\n        const targets = validIids\n          .map(iid => field.find(c => c.iid === iid))\n          .filter(Boolean) as CardInstance[];\n        const prio = (c: CardInstance) => {\n          const name = pool.get(c.cardId)?.name ?? '';\n          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) return 100;\n          if (['火焰雞ex', '巨金怪'].includes(name)) return 80;\n          if (['多龍奇', '力壯雞', '金屬怪'].includes(name)) return 50;\n          if (['含羞苞', '謝米', '願增猿'].includes(name)) return -100;\n          return 10;\n        };\n        const needOf = (c: CardInstance) => {\n          const card = pool.get(c.cardId);\n          const maxCost = Math.max(0, ...(card?.attacks ?? []).map(a => a.cost?.length ?? 0));\n          return Math.max(0, maxCost - c.energyAttached.length);\n        };\n        const sorted = [...targets].sort((a, b) => prio(b) - prio(a));\n        const out: string[] = [];\n        for (const t of sorted) {\n          const give = Math.min(needOf(t), totalCount - out.length);\n          for (let i = 0; i < give; i++) out.push(t.iid);\n          if (out.length >= totalCount) break;\n        }\n        let i = 0;\n        while (out.length < totalCount && sorted.length) { out.push(sorted[i % sorted.length].iid); i++; }\n        if (out.length) return { type: 'RESOLVE_SELECTION', selectedIids: out };\n      }\n      // round-robin：把 totalCount 個 counter 平均散在 validIids 上\n",
    "\n      }\n      // round-robin：把 totalCount 個 counter 平均散在 validIids 上\n"
   ],
   [
    "\n\n// 實驗2（2026-12-20 小秘書）：火焰雞軸多龍也走能量預想表特化（原本只有魔靈軸）。\n//   判準：牌組含多龍巴魯托ex＋火焰雞ex＋含羞苞。\nfunction isBlazikenDragapult(player: PlayerState, pool: Map<string, Card>): boolean {\n  const all = [\n    ...(player.active ? [player.active] : []),\n    ...player.bench, ...player.hand, ...player.deck, ...player.discard, ...player.prizes,\n  ];\n  let hasDragapult = false, hasBlaziken = false, hasBudew = false;\n  for (const c of all) {\n    const n = pool.get(c.cardId)?.name;\n    if (!n) continue;\n    if (n === '多龍巴魯托ex') hasDragapult = true;\n    else if (n === '火焰雞ex') hasBlaziken = true;\n    else if (n === '含羞苞') hasBudew = true;\n    if (hasDragapult && hasBlaziken && hasBudew) return true;\n  }\n  return false;\n}\n\n// v3.71：用 getEffectiveHP 含 Tool/Stadium/passive 加成\n",
    "\n\n// v3.71：用 getEffectiveHP 含 Tool/Stadium/passive 加成\n"
   ],
   [
    "\n    } else if (isDark) {\n      // 惡 → 願增猿（1 顆即可，腎上腺腦力觸發條件）；絕不預埋多龍奇/巴魯托（能量預想表）\n      for (const t of allMine) {\n",
    "\n    } else if (isDark) {\n      // 惡 → 願增猿（1 顆即可，腎上腺腦力觸發條件）\n      for (const t of allMine) {\n"
   ],
   [
    "\n        if (countOn(t, 'Darkness') >= 1) continue;\n        return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };\n      }\n    }\n    // 實驗2（2026-12-20）：火能量在多龍線已滿（1火+1超）時改給火焰雞ex（燃燒旋踢火+無），\n    //   含羞苞零費招式/撤退永遠不填（此函式本就不填含羞苞）。\n    if (isFire) {\n      for (const t of allMine) {\n        if (pool.get(t.cardId)?.name !== '火焰雞ex') continue;\n        if (t.cantAttachEnergyThisTurn) continue;\n        if (countOn(t, 'Fire') >= 1) continue;\n        return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };\n",
    "\n        if (countOn(t, 'Darkness') >= 1) continue;\n        return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };\n"
   ],
   [
    "\n    return { type: 'ATTACH_ENERGY', energyIid: energies[0].iid, targetIid: player.active.iid };\n  }\n  return null;\n}\n\n// 實驗3（2026-12-20 小秘書）：超級路卡利歐Z／巨金怪能量預想表特化（原本無特化，走通用邏輯）。\n//   三池：主攻池舞力拳鋼鋼2顆湊滿就停；接力池第二路卡Z 2／巨金怪線預埋至金屬之錘4顆湊滿就停；\n//   副攻池（蓋諾/盔甲鳥/大嘴娃）只填戰鬥場當回合收獎手至招式費用上限；\n//   利歐路（鬥費招）/謝米不填鋼。原則（Chang）：能量不超過招式所需，多的留接力線。\nfunction isLucarioZMetagross(player: PlayerState, pool: Map<string, Card>): boolean {\n  const all = [\n    ...(player.active ? [player.active] : []),\n    ...player.bench, ...player.hand, ...player.deck, ...player.discard, ...player.prizes,\n  ];\n  let hasLucario = false, hasMetagrossLine = false;\n  for (const c of all) {\n    const n = pool.get(c.cardId)?.name;\n    if (n === '超級路卡利歐Zex') hasLucario = true;\n    else if (n === '巨金怪' || n === '金屬怪') hasMetagrossLine = true;\n    if (hasLucario && hasMetagrossLine) return true;\n  }\n  return false;\n}\n\nfunction lucarioZEnergyAction(\n  state: GameState, player: PlayerState, pool: Map<string, Card>, me: 0 | 1,\n): GameAction | null {\n  const energies = aiAttachableHandEnergies(state, me, pool);\n  const steel = energies.find(e => getBasicEnergyType(pool.get(e.cardId)) === 'Metal');   // ⭐v6.740：手牌的基本【鋼】能量（中央判準）\n  if (!steel) return null;\n  const allMine = [...(player.active ? [player.active] : []), ...player.bench];\n  const nameOf = (t: CardInstance) => pool.get(t.cardId)?.name;\n  const steelOn = (t: CardInstance) => hostEnergyCardsOfType(t, 'Metal', pool).length;   // ⭐v6.740：中央 host-aware 述詞\n  // [名稱, 上限] 依優先序：戰鬥場路卡Z → 備戰路卡Z → 巨金怪 → 金屬怪（預埋）→ 戰鬥場副攻\n  const pools: Array<[string, number, boolean]> = [\n    ['超級路卡利歐Zex', 2, true],\n    ['超級路卡利歐Zex', 2, false],\n    ['巨金怪', 4, false],\n    ['金屬怪', 4, false],\n    ['蓋諾賽克特ex', 3, true],\n    ['超級盔甲鳥ex', 3, true],\n    ['超級大嘴娃ex', 3, true],\n  ];\n  for (const [name, cap, activeOnly] of pools) {\n    for (const t of allMine) {\n      if (nameOf(t) !== name) continue;\n      const isActive = player.active?.iid === t.iid;\n      if (activeOnly !== isActive && name === '超級路卡利歐Zex') continue;\n      if (activeOnly && !isActive) continue;\n      if (t.cantAttachEnergyThisTurn) continue;\n      if (steelOn(t) >= cap) continue; // 湊滿招式費用就停，不超填\n      return { type: 'ATTACH_ENERGY', energyIid: steel.iid, targetIid: t.iid };\n    }\n  }\n",
    "\n    return { type: 'ATTACH_ENERGY', energyIid: energies[0].iid, targetIid: player.active.iid };\n  }\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.740';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.740';\n",
    "\n */\nexport const VERSION = '6.739';\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n        <div class=\"log-body\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n        <div class=\"log-body\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.684</span> <b>修正招式丟棄多單位能量的選擇</b><br>部分招式現在能正確選擇同時提供多個能量的卡。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.722\"><p>錦標賽與一般對戰共用卡圖重試。當部分卡圖長時間沒有回應，系統會分批切換圖片來源，無須等待下個回合。</p></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.686\">貓頭夜鷹等寶可夢從手牌進化時，可選擇先處理自身進化特性或黑暗脈衝。沙漠之風、反轉之風、上搗角擊及付諸東流會依能量個數判定，並將選中的卡放回指定位置。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.686\">貓頭夜鷹等寶可夢從手牌進化時，可選擇先處理自身進化特性或黑暗脈衝。沙漠之風、反轉之風、上搗角擊及付諸東流會依能量個數判定，並將選中的卡放回指定位置。</div>\n<div class=\"log-body\" data-ver=\"v6.685\">含傳說的山頂、傳說的海溝或傳說的熔岩洞的牌組投稿時，兩個半張卡號會正確保存。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.723\">\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n        <div class=\"log-body\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.685\">\n        <summary><span class=\"ver-badge\">v6.685</span> <b>修正含雙連競技場的牌組無法投稿</b><br>牌組公布欄可正常收錄含雙連競技場的合法牌組。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.740\n",
  "pairs": [
   [
    "6.740\n",
    "6.739\n"
   ]
  ]
 }
};

export function revertV6740IfPresent(path, source) {
  const edit = V6740_EDITS[path];
  let text = revertV6741IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6740 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
