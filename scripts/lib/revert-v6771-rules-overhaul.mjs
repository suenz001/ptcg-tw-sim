// v6.771 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.770）。
//   歷史守衛的還原鏈由新到舊：revert-v6770 先呼叫本檔，把 v6.771 的改動退回 v6.770。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6772IfPresent } from './revert-v6772-ui-and-chunks.mjs';

export const V6771_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.771';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.771';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.770';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/cards/cover-url.ts": {
  "marker": "\nimport { base } from '$app/paths';\nimport { cardThumb, isCardThumb } from './thumb';\n\n// v6.771 封面是官網卡圖 ⇒ 跟著後台「卡圖來源」走（官網 2026-12-27～2027-01-04 停機時不會空白）；\n//   官網活動頁的橫幅沒有備用圖 ⇒ 改用那一包的主打卡。卡圖來源選官方原圖時照舊。\nconst BANNER_CARD: Record<string, string> = { m5: 'tw00019190', m6: 'tw00019608', m6a: 'tw00019929', m7: 'tw00020184' };\n\n",
  "pairs": [
   [
    "\nimport { base } from '$app/paths';\nimport { cardThumb, isCardThumb } from './thumb';\n\n// v6.771 封面是官網卡圖 ⇒ 跟著後台「卡圖來源」走（官網 2026-12-27～2027-01-04 停機時不會空白）；\n//   官網活動頁的橫幅沒有備用圖 ⇒ 改用那一包的主打卡。卡圖來源選官方原圖時照舊。\nconst BANNER_CARD: Record<string, string> = { m5: 'tw00019190', m6: 'tw00019608', m6a: 'tw00019929', m7: 'tw00020184' };\n\n",
    "\nimport { base } from '$app/paths';\n\n"
   ],
   [
    "\n  if (!url) return '';\n  if (url.startsWith('http://') || url.startsWith('https://')) {\n    const card = BANNER_CARD[/\\/tw\\/archive\\/special\\/card\\/(m\\w+)\\//.exec(url)?.[1] ?? ''];\n    const thumb = cardThumb(card ? `https://asia.pokemon-card.com/tw/card-img/${card}.png` : url);\n    return isCardThumb(thumb) ? thumb : url;\n  }\n  return `${base}/${url}`;\n",
    "\n  if (!url) return '';\n  if (url.startsWith('http://') || url.startsWith('https://')) return url;\n  return `${base}/${url}`;\n"
   ]
  ]
 },
 "src/lib/decks/deck-image.ts": {
  "marker": "\n  const thumb = thumbOf(url), proxy = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\\/\\//, ''));\n  // v6.771 縮圖剛好抓失敗 ⇒ 隔 1、3 秒再抓，不讓一張圖毀掉整張匯出\n  const loadThumb = async (): Promise<HTMLImageElement> => {\n    for (const wait of [1000, 3000]) {\n      try { return await loadCorsImage(thumb, signal, 10000); } catch (error) { if (signal?.aborted) throw error; }\n      await new Promise((ok) => setTimeout(ok, wait));\n    }\n    return loadCorsImage(thumb + '?_r=' + Date.now(), signal);\n  };\n  if (thumb && officialImagesDown()) return loadThumb();\n  try {\n",
  "pairs": [
   [
    "\n  const thumb = thumbOf(url), proxy = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\\/\\//, ''));\n  // v6.771 縮圖剛好抓失敗 ⇒ 隔 1、3 秒再抓，不讓一張圖毀掉整張匯出\n  const loadThumb = async (): Promise<HTMLImageElement> => {\n    for (const wait of [1000, 3000]) {\n      try { return await loadCorsImage(thumb, signal, 10000); } catch (error) { if (signal?.aborted) throw error; }\n      await new Promise((ok) => setTimeout(ok, wait));\n    }\n    return loadCorsImage(thumb + '?_r=' + Date.now(), signal);\n  };\n  if (thumb && officialImagesDown()) return loadThumb();\n  try {\n",
    "\n  const thumb = thumbOf(url), proxy = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\\/\\//, ''));\n  if (thumb && officialImagesDown()) return loadCorsImage(thumb, signal);\n  try {\n"
   ],
   [
    "\n    if (!thumb || signal?.aborted) throw error;\n    return loadThumb();\n  }\n",
    "\n    if (!thumb || signal?.aborted) throw error;\n    return loadCorsImage(thumb, signal);\n  }\n"
   ]
  ]
 },
 "src/lib/game/ai-eval.ts": {
  "marker": "\n        if ((after._pendingOnDamaged?.length ?? 0) > 0 && after.pendingSelection && after.pendingSelection.actorIdx !== actorIdx) {\n          try { afterForSelf = settlePendingOnDamaged({ ...cloneState(after), pendingSelection: undefined }, pool, false); }\n          catch { afterForSelf = after; }\n",
  "pairs": [
   [
    "\n        if ((after._pendingOnDamaged?.length ?? 0) > 0 && after.pendingSelection && after.pendingSelection.actorIdx !== actorIdx) {\n          try { afterForSelf = settlePendingOnDamaged({ ...cloneState(after), pendingSelection: undefined }, pool, false); }\n          catch { afterForSelf = after; }\n",
    "\n        if ((after._pendingOnDamaged?.length ?? 0) > 0 && after.pendingSelection && after.pendingSelection.actorIdx !== actorIdx) {\n          try { afterForSelf = settlePendingOnDamaged({ ...cloneState(after), pendingSelection: undefined }, pool); }\n          catch { afterForSelf = after; }\n"
   ]
  ]
 },
 "src/lib/game/ai.ts": {
  "marker": "\nimport { hasEffectiveAbilityByInst } from './defense';\nimport { isAllPowerSoulBlocked, DISCARD_HAND_EFFECT } from './usable-gates';   // ⭐v6.528 全能靈魂（壯偉碩木候選）\nimport { activeEnergyDiscardCandidates, damageDistributeCandidates } from './selection-candidates';   // ⭐v6.523 能量 picker 候選與 UI 同一支；⭐v6.543 分配候選\n",
  "pairs": [
   [
    "\nimport { hasEffectiveAbilityByInst } from './defense';\nimport { isAllPowerSoulBlocked, DISCARD_HAND_EFFECT } from './usable-gates';   // ⭐v6.528 全能靈魂（壯偉碩木候選）\nimport { activeEnergyDiscardCandidates, damageDistributeCandidates } from './selection-candidates';   // ⭐v6.523 能量 picker 候選與 UI 同一支；⭐v6.543 分配候選\n",
    "\nimport { hasEffectiveAbilityByInst } from './defense';\nimport { isAllPowerSoulBlocked } from './usable-gates';   // ⭐v6.528 全能靈魂（壯偉碩木候選）\nimport { activeEnergyDiscardCandidates, damageDistributeCandidates } from './selection-candidates';   // ⭐v6.523 能量 picker 候選與 UI 同一支；⭐v6.543 分配候選\n"
   ],
   [
    "\nimport { GUST_SUPPORTER_NAMES } from './gust-supporters';\nimport { trainerTargetsWasted } from './effects/swap-immune';   // ⭐v6.771\nimport { planGust, isGustSupporter, gustTargetOutcomes, bestGustOutcome, plannedGustTarget } from './ai-gust';   // ⭐v6.436 老大的指令：打不打、拉誰（唯一判準）\n",
    "\nimport { GUST_SUPPORTER_NAMES } from './gust-supporters';\nimport { planGust, isGustSupporter, gustTargetOutcomes, bestGustOutcome, plannedGustTarget } from './ai-gust';   // ⭐v6.436 老大的指令：打不打、拉誰（唯一判準）\n"
   ],
   [
    "\n  let trainerIids = getPlayableTrainers(state, pool);\n  // ⭐v6.771 牌庫 0 張時丹瑜／青木的手法只會丟光自己的手牌 ⇒ 不打\n  if (state.players[myIdx].deck.length === 0) trainerIids = trainerIids.filter(iid => !DISCARD_HAND_EFFECT.includes(pool.get(state.players[myIdx].hand.find(c => c.iid === iid)?.cardId ?? '')?.name ?? ''));\n  // ⭐v6.771 對手只剩不受影響的目標（引擎允許打出、但沒有效果）⇒ 不白打（唯一判準 trainerTargetsWasted）\n  trainerIids = trainerIids.filter(iid => !trainerTargetsWasted(\n    pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name ?? '', state, myIdx, pool));\n  // ⭐v6.429 牌庫頂借招：已擺好的借招目標不可以被抽走／洗掉 ⇒ 會弄掉它的訓練家先不打\n",
    "\n  let trainerIids = getPlayableTrainers(state, pool);\n  // ⭐v6.429 牌庫頂借招：已擺好的借招目標不可以被抽走／洗掉 ⇒ 會弄掉它的訓練家先不打\n"
   ],
   [
    "\n      const validIids = sel.params?.validIids as string[] | undefined;\n      // ⭐v6.771 候選看 sourcePlayerIdx（與畫面同一份）：戲法舞步第二步等選的是「對手的」備戰 ⇒ 原本看自己的備戰、永遠答不出來，時間到也不會自動收尾\n      const baseBench = (sel.params?.includeActive === true && srcPlayer.active)\n        ? [srcPlayer.active, ...srcPlayer.bench]\n        : srcPlayer.bench;\n      let bench = validIids\n",
    "\n      const validIids = sel.params?.validIids as string[] | undefined;\n      const baseBench = (sel.params?.includeActive === true && actorPlayer.active)\n        ? [actorPlayer.active, ...actorPlayer.bench]\n        : actorPlayer.bench;\n      let bench = validIids\n"
   ],
   [
    "\n      if (bench.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };\n      // 選的是對手的備戰（把對手的能量搬過去）⇒ 給 HP 上限最低的那隻，不要走下面「幫自己充能」的評分\n      if (sel.sourcePlayerIdx !== sel.actorIdx) {\n        const hp = (c: CardInstance) => Number(pool.get(c.cardId)?.hp ?? 0);\n        return { type: 'RESOLVE_SELECTION', selectedIids: [...bench].sort((a, b) => hp(a) - hp(b)).slice(0, Math.max(1, sel.minCount ?? 1)).map(c => c.iid) };\n      }\n      // v2.147 — 多選時（如零之大空洞失效棄置）：依照「價值低」排序選 minCount 隻丟棄\n",
    "\n      if (bench.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };\n      // v2.147 — 多選時（如零之大空洞失效棄置）：依照「價值低」排序選 minCount 隻丟棄\n"
   ],
   [
    "\n      const validIidsOP = sel.params?.validIids as string[] | undefined;\n      const oppPoolAll = validIidsOP ? allOpp.filter(c => validIidsOP.includes(c.iid)) : allOpp;\n      if (oppPoolAll.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };\n      // ⭐v6.771 選得到但不受影響的（改造之錘等）⇒ 有其他目標時不選（同 opp-bench-choose）\n      const immuneOP = Array.isArray(sel.params?.immuneIids) ? (sel.params!.immuneIids as string[]) : [];\n      const effOP = oppPoolAll.filter(c => !immuneOP.includes(c.iid));\n      const oppPool = effOP.length ? effOP : oppPoolAll;\n      // v3.43 魔靈多龍 願增猿腎上腺腦力 — 優先壓 KO 線\n",
    "\n      const validIidsOP = sel.params?.validIids as string[] | undefined;\n      const oppPool = validIidsOP ? allOpp.filter(c => validIidsOP.includes(c.iid)) : allOpp;\n      if (oppPool.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };\n      // v3.43 魔靈多龍 願增猿腎上腺腦力 — 優先壓 KO 線\n"
   ],
   [
    "\n      }\n      const optsAll = (sel.params?.options as Array<{ id: string; text: string; disabled?: boolean }>) ?? [];\n      // ⭐v6.771 選項裡不受影響的（高溫燃燒器／道具拆除器）⇒ 有其他選項時不選\n      const immuneOpt = Array.isArray(sel.params?.immuneIids) ? (sel.params!.immuneIids as string[]) : [];\n      const optsEff = optsAll.filter(o => !immuneOpt.includes(o.id));\n      const opts = immuneOpt.length && optsEff.length ? optsEff : optsAll;\n\n",
    "\n      }\n      const opts = (sel.params?.options as Array<{ id: string; text: string; disabled?: boolean }>) ?? [];\n\n"
   ],
   [
    "\n    case 'energy-distribute': {\n      const _allValid = (sel.params?.validIids as string[] | undefined) ?? [];\n      // ⭐v6.771 過度放電：分配完就會昏厥的磁怪（params.selfKoAfter）不附，除非沒有別隻\n      const _alive = _allValid.filter(iid => iid !== sel.params?.selfKoAfter);\n      const validIids = _alive.length > 0 ? _alive : _allValid;\n      const totalCount = (sel.params?.totalCount as number | undefined) ?? sel.maxCount;\n",
    "\n    case 'energy-distribute': {\n      const validIids = (sel.params?.validIids as string[] | undefined) ?? [];\n      const totalCount = (sel.params?.totalCount as number | undefined) ?? sel.maxCount;\n"
   ]
  ]
 },
 "src/lib/game/as-of-declaration.ts": {
  "marker": "\n  // <<< v6493-b1-prize-holders\n  '貪婪食客',    // ⭐v6.771 三首惡龍ex — 自己同時昏厥也照算；消費點 effects.attackerKoBonusPrizes 直接讀宣告當時的名單\n];\n",
  "pairs": [
   [
    "\n  // <<< v6493-b1-prize-holders\n  '貪婪食客',    // ⭐v6.771 三首惡龍ex — 自己同時昏厥也照算；消費點 effects.attackerKoBonusPrizes 直接讀宣告當時的名單\n];\n",
    "\n  // <<< v6493-b1-prize-holders\n];\n"
   ],
   [
    "\n\n/** ⭐v6.771 宣告招式當下，這隻寶可夢的這個特性是否生效（不管牠現在還在不在場）。沒有快照（非招式路徑）⇒ undefined，呼叫端看現在的盤面。 */\nexport function wasEffectiveAtDeclaration(state: GameState, holderIdx: 0 | 1, abilityName: string, iid: string | null | undefined): boolean | undefined {\n  const declared = state._attackTimeHolders?.[asOfDeclarationSideKey(holderIdx)];\n  return declared && (declared[abilityName] ?? []).includes(iid ?? '');\n}\n\n/**\n",
    "\n\n/**\n"
   ]
  ]
 },
 "src/lib/game/effects.ts": {
  "marker": "\nimport { withAttackDamageTaken, addToolDiscardLog } from './effects/_shared'; // ⭐v6.256「受到的招式的傷害」唯一中央寫入點\nimport { PENDING_REFRESH_ON_POP, koEnergyStillInDiscard } from './effects/_shared'; // ⭐v6.771 排隊的視窗浮上來時重算候選\nimport { openGroupedDeckSearch } from './effects/_shared'; // ⭐v6.668 「各選 1 張」多組選擇中央管線\n",
  "pairs": [
   [
    "\nimport { withAttackDamageTaken, addToolDiscardLog } from './effects/_shared'; // ⭐v6.256「受到的招式的傷害」唯一中央寫入點\nimport { PENDING_REFRESH_ON_POP, koEnergyStillInDiscard } from './effects/_shared'; // ⭐v6.771 排隊的視窗浮上來時重算候選\nimport { openGroupedDeckSearch } from './effects/_shared'; // ⭐v6.668 「各選 1 張」多組選擇中央管線\n",
    "\nimport { withAttackDamageTaken, addToolDiscardLog } from './effects/_shared'; // ⭐v6.256「受到的招式的傷害」唯一中央寫入點\nimport { openGroupedDeckSearch } from './effects/_shared'; // ⭐v6.668 「各選 1 張」多組選擇中央管線\n"
   ],
   [
    "\n  TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS,\n  ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec,\n  ATTACK_USE_PRECONDITION,   // ⭐v6.350 per-attack 使用前提（engine 兩處共用同一份）\n",
    "\n  TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS,\n  ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE,\n  ATTACK_USE_PRECONDITION,   // ⭐v6.350 per-attack 使用前提（engine 兩處共用同一份）\n"
   ],
   [
    "\nexport { TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS, canPlayTrainer, clearActiveEffects };\nexport { ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec, getEnergyDiscardUnits, countAttachedEnergyAsUnits, effectivePreDiscardMin, preDiscardOptInThreshold };\nexport { ATTACK_USE_PRECONDITION };   // ⭐v6.350\n",
    "\nexport { TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS, canPlayTrainer, clearActiveEffects };\nexport { ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE, getEnergyDiscardUnits, countAttachedEnergyAsUnits, effectivePreDiscardMin, preDiscardOptInThreshold };\nexport { ATTACK_USE_PRECONDITION };   // ⭐v6.350\n"
   ],
   [
    "\n//   ⛔ 禁止在本檔自寫 `|| state._attackTime…`（v6.373 守衛 F1 的掃描器會抓）。\nimport { asOfDeclarationHolderIids, asOfDeclarationCardNameKey, wasEffectiveAtDeclaration } from './as-of-declaration';\n// <<< v6375-as-of-declaration-import\n",
    "\n//   ⛔ 禁止在本檔自寫 `|| state._attackTime…`（v6.373 守衛 F1 的掃描器會抓）。\nimport { asOfDeclarationHolderIids, asOfDeclarationCardNameKey } from './as-of-declaration';\n// <<< v6375-as-of-declaration-import\n"
   ],
   [
    "\nimport { applyDefenderReductionsBlockA, isToolsJammed, getEffectiveHP, computeActiveRetreatCostFor, energyTypeUnitsHostAware, energyProvidesType, energyUnitCounter, composeAttackFormula, attackFormulaReconstructs, type FormulaTerm } from './engine';\nimport { settlePendingOnDamagedFor, onDamagedBeforeKo } from './engine';   // ⭐v6.535 昏厥離場前先結算該持有者的受傷紀錄（執行期呼叫，非模組初始化）\nimport { applyOppActiveReturnedToBenchTriggers } from './engine'; // v5.831 對手回備戰觸發統一入口 // v5.544 防守方減傷中央收斂；v5.677 getEffectiveHP 單一來源；v5.702 host-aware 能量述詞移至 engine 單一來源\n",
    "\nimport { applyDefenderReductionsBlockA, isToolsJammed, getEffectiveHP, computeActiveRetreatCostFor, energyTypeUnitsHostAware, energyProvidesType, energyUnitCounter, composeAttackFormula, attackFormulaReconstructs, type FormulaTerm } from './engine';\nimport { settlePendingOnDamagedFor } from './engine';   // ⭐v6.535 昏厥離場前先結算該持有者的受傷紀錄（執行期呼叫，非模組初始化）\nimport { applyOppActiveReturnedToBenchTriggers } from './engine'; // v5.831 對手回備戰觸發統一入口 // v5.544 防守方減傷中央收斂；v5.677 getEffectiveHP 單一來源；v5.702 host-aware 能量述詞移至 engine 單一來源\n"
   ],
   [
    "\n  terms?: FormulaTerm[],\n  /** ⭐v6.771 受傷寶可夢的主人；沒傳＝對手（自己的招式打到自己的戰鬥寶可夢時傳 actorIdx）。 */\n  targetOwnerIdx: 0 | 1 = (1 - actorIdx) as 0 | 1,\n): number {\n",
    "\n  terms?: FormulaTerm[],\n): number {\n"
   ],
   [
    "\n  let d = dmg;\n  // ⭐v6.771：覆蓋伏特／掌握弱點「在下個自己的回合結束前…弱點改為【X】」⇒ 受招者自己的回合已經生效，\n  //   但旗標要到它自己的回合結束才從 NextTurn 升成 ThisTurn ⇒ 自己的招式打到自己時直接看 NextTurn。\n  const _own = targetOwnerIdx === actorIdx;\n  const w = getEffectiveWeaknessType(state, (1 - targetOwnerIdx) as 0 | 1,\n    _own && target?.weaknessOverrideTypeNextTurn ? { ...target, weaknessOverrideTypeThisTurn: target.weaknessOverrideTypeNextTurn } : target,\n    targetCard, pool);\n  // ⭐v6.353 弱點**倍率**不再硬寫 ×2，改問中央述詞（甜甜螢｜絕佳費洛蒙生效時為 3）。\n",
    "\n  let d = dmg;\n  const w = getEffectiveWeaknessType(state, actorIdx, target, targetCard, pool);\n  // ⭐v6.353 弱點**倍率**不再硬寫 ×2，改問中央述詞（甜甜螢｜絕佳費洛蒙生效時為 3）。\n"
   ],
   [
    "\n  if (!w.disabled && w.type && atkTypes.includes(w.type)) {\n    const mul = weaknessMultiplier(state, targetOwnerIdx, pool, targetCard);   // ⭐v6353-weakness-multiplier\n    d *= mul;\n",
    "\n  if (!w.disabled && w.type && atkTypes.includes(w.type)) {\n    const mul = weaknessMultiplier(state, (1 - actorIdx) as 0 | 1, pool, targetCard);   // ⭐v6353-weakness-multiplier\n    d *= mul;\n"
   ],
   [
    "\n// v5.246：effects.ts 內部 reg 用 (烏栗 / 衝浪手 / 鐵斑葉ex 等)\nimport { tryPromptPromoteActive, promptPromoteAfterThen } from './effects/_shared';\nimport { damageCounterCount } from './effects/_shared'; // v5.785 指示物個數中央（⭐v6.399 起是全站唯一一份）\n",
    "\n// v5.246：effects.ts 內部 reg 用 (烏栗 / 衝浪手 / 鐵斑葉ex 等)\nimport { tryPromptPromoteActive } from './effects/_shared';\nimport { damageCounterCount } from './effects/_shared'; // v5.785 指示物個數中央（⭐v6.399 起是全站唯一一份）\n"
   ],
   [
    "\nimport { isImmuneToOppSupporter as _gustImmuneSupporter } from './effects/cards/v3080_deferred_wave_c';\nimport { regTrainerTargets, regTrainerTargetOptions } from './trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）\nimport { immuneTargetPick, immuneToOppTrainerKind, trainerTargets, trainerTargetParams } from './effects/swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）\n// ⭐v6.532：給 engine（霍米加的演奏撤退判準）用的轉接——engine 直接 import 卡檔會新增反向 edge（anti-pattern-lint O）。\n",
    "\nimport { isImmuneToOppSupporter as _gustImmuneSupporter } from './effects/cards/v3080_deferred_wave_c';\n// ⭐v6.532：給 engine（霍米加的演奏撤退判準）用的轉接——engine 直接 import 卡檔會新增反向 edge（anti-pattern-lint O）。\n"
   ],
   [
    "\n): string | null {\n  if (!victimCard || !blindKoHolderEffective(state, victim, victimCard, ownerIdx, pool)) return null;\n  if (!blindKoHandIsFive(state, ownerIdx)) return null;\n  return blindKoNoteText(victimCard.name);\n}\n// >>> v6771-blind-ko-hold\n/**\n * ⭐⭐v6.771（站長 2026-12-27 判定第 2 題）障眼法拆成兩半，各只有一份：\n *   ① blindKoHolderEffective：**昏厥當下**特性有沒有效（位置依實際戰鬥場／備戰）。\n *   ② blindKoHandIsFive：手牌是不是 5 張。數的是「受到傷害時／昏厥時的效果處理完、拿獎賞之前」的手牌\n *      （官方 Q&A：幸運頭盔 3→5 不可拿；希望護身符選 3 張變 5 張不可拿；手牌 5 張因死亡宣告昏厥不可拿）\n *      ⇒ 這一輪昏厥處理中持有方自己拿進手牌的獎賞（_blindKoTaken）不算。\n *   招式傷害／效果／特性／自爆的昏厥：①成立就先記進 _blindKoPrizes（holdBlindKoPrize），動作出口 settleBlindKoPrizes 才判②。\n *   寶可夢檢查、混亂自傷：沒有任何「受到傷害時／昏厥時」的效果 ⇒ 當場用 blindKoNoPrizeNote 判①＋②（同一份判準）。\n */\nexport function blindKoHolderEffective(\n  state: GameState, victim: CardInstance | null | undefined, victimCard: Card | undefined,\n  ownerIdx: 0 | 1, pool: Map<string, Card>,\n): boolean {\n  if (!victim || !victimCard?.abilities?.some(a => a.name === '障眼法')) return false;\n  const loc: 'active' | 'bench' = state.players[ownerIdx]?.bench.some(b => b.iid === victim.iid) ? 'bench' : 'active';\n  return isAbilityHolderEffective(state, victim, victimCard, ownerIdx, '障眼法', loc, pool);\n}\nfunction blindKoHandIsFive(state: GameState, ownerIdx: 0 | 1): boolean {\n  return state.players[ownerIdx].hand.length - (state._blindKoTaken?.[ownerIdx === 0 ? 'p1' : 'p2'] ?? 0) === 5;\n}\nfunction blindKoNoteText(name: string): string {\n  return `「障眼法」啟動：${name} 昏厥，但持有者手牌剛好 5 張 → 對手無法獲得獎賞卡`;\n}\n/** 昏厥那一行的獎賞敘述（障眼法暫緩時還不知道張數）。 */\nexport function koPrizeLogText(n: number, held: boolean | undefined): string {\n  return held ? '獎賞卡待「障眼法」判定' : `+${n} 張獎賞卡`;\n}\n/** 暫緩一筆獎賞（prizes＝沒有障眼法時本來要給的張數，已含所有修正）。 */\nexport function holdBlindKoPrize(state: GameState, ownerIdx: 0 | 1, prizes: number, wasActive: boolean, name: string): GameState {\n  return { ...state, _blindKoPrizes: [...(state._blindKoPrizes ?? []),\n    { ownerIdx, takerIdx: (1 - ownerIdx) as 0 | 1, prizes, wasActive, name }] };\n}\n/**\n * 昏厥的「多獲得 N 張」（奇跡之吻、感激放大、神秘信號）：那一隻的獎賞正被障眼法暫緩 ⇒ 併進同一筆（一起給或一起不給），否則照常拿。\n *   activeOnly＝加碼只看戰鬥寶可夢的昏厥（奇跡之吻）。\n */\nfunction addKoBonusPrize(state: GameState, takerIdx: 0 | 1, n: number, activeOnly: boolean, pool: Map<string, Card>): GameState {\n  const q = state._blindKoPrizes ?? [];\n  const k = q.findIndex(r => r.takerIdx === takerIdx && (r.wasActive || !activeOnly));\n  if (k < 0) return addPendingPrize(state, takerIdx, n, pool);\n  return { ...state, _blindKoPrizes: q.map((r, i) => (i === k ? { ...r, prizes: r.prizes + n } : r)) };\n}\n/** 勝負要等障眼法這一筆 ⇒ 終局先收回、暫存旗標改記在佇列上（同 _pendingAttackKo.heldVerdict），視窗解完結算時再請中央重判。 */\nexport function holdBlindKoVerdict(state: GameState): GameState {\n  const c: GameState = { ...liftEndgameForOnKoV6361(state), _blindKoPrizes: (state._blindKoPrizes ?? []).map(r => ({ ...r, heldVerdict: true })) };\n  delete c._v6361NeedsVerdict; delete c._v6361LiftedWinner; delete c._v6361LiftedReason;\n  return c;\n}\n/**\n * 唯一出列點（engine.applyActionImpl 尾段；所有昏厥、昏厥時效果、選擇視窗都處理完之後）：全部用同一個盤面數手牌，再發獎賞。\n *   ⚠ 發完若取完獎賞／原本已判終局 ⇒ 收回交給 v6.361 中央重判。\n */\nexport function settleBlindKoPrizes(state: GameState, pool: Map<string, Card>): GameState {\n  const q = state._blindKoPrizes;\n  if (!q) return state;\n  let s: GameState = { ...state };\n  delete s._blindKoPrizes;\n  const five = ([0, 1] as const).map(i => blindKoHandIsFive(state, i));\n  const owed: [number, number] = [0, 0];\n  for (const r of q) {\n    if (five[r.ownerIdx]) { s = addLog(s, blindKoNoteText(r.name), null); continue; }\n    if (r.prizes <= 0) continue;\n    owed[r.takerIdx] += r.prizes;\n    s = addLog(s, `${r.name} 的持有者手牌不是 5 張 → ${s.players[r.takerIdx].name} 獲得 ${r.prizes} 張獎賞卡`, null);\n  }\n  s = liftEndgameForOnKoV6361(s);\n  for (const i of [0, 1] as const) if (owed[i] > 0) s = liftEndgameForOnKoV6361(addPendingPrize(s, i, owed[i], pool));\n  return q.some(r => r.heldVerdict) ? requestEndgameVerdictV6361(s) : s;\n}\n// <<< v6771-blind-ko-hold\n/** ⭐v6.672 障眼法擋下獎賞時一律走這支：寫 log ＋（受害者是**戰鬥寶可夢**時）記下「這個 action 內這一方的戰鬥寶可夢昏厥不給獎賞」。\n",
    "\n): string | null {\n  if (!victim || !victimCard?.abilities?.some(a => a.name === '障眼法')) return null;\n  const owner = state.players[ownerIdx];\n  if (!owner || owner.hand.length !== 5) return null;\n  const loc: 'active' | 'bench' = owner.bench.some(b => b.iid === victim.iid) ? 'bench' : 'active';\n  if (!isAbilityHolderEffective(state, victim, victimCard, ownerIdx, '障眼法', loc, pool)) return null;\n  return `「障眼法」啟動：${victimCard.name} 昏厥，但持有者手牌剛好 5 張 → 對手無法獲得獎賞卡`;\n}\n/** ⭐v6.672 障眼法擋下獎賞時一律走這支：寫 log ＋（受害者是**戰鬥寶可夢**時）記下「這個 action 內這一方的戰鬥寶可夢昏厥不給獎賞」。\n"
   ],
   [
    "\n}\n/** 被昏厥那隻的「基本獎賞張數」（koPrizeCount）再過 障眼法；⭐v6.771 held＝先不給（prizes 0），呼叫端用 holdBlindKoPrize 記下 base 張。 */\nexport function victimBasePrizes(\n",
    "\n}\n/** 被昏厥那隻的「基本獎賞張數」（koPrizeCount）再過 障眼法；回傳張數與要補的 log。 */\nexport function victimBasePrizes(\n"
   ],
   [
    "\n  ownerIdx: 0 | 1, pool: Map<string, Card>,\n): { prizes: number; base: number; held: boolean } {\n  const base = victimCard ? koPrizeCount(victimCard) : 1;\n  const held = blindKoHolderEffective(state, victim, victimCard, ownerIdx, pool);\n  return { prizes: held ? 0 : base, base, held };\n}\n",
    "\n  ownerIdx: 0 | 1, pool: Map<string, Card>,\n): { prizes: number; note: string | null } {\n  const note = blindKoNoPrizeNote(state, victim, victimCard, ownerIdx, pool);\n  if (note) return { prizes: 0, note };\n  return { prizes: victimCard ? koPrizeCount(victimCard) : 1, note: null };\n}\n"
   ],
   [
    "\n\n/** ⭐v6.771 古舊能量「每場 1 次」用掉（唯一寫入點）。preventedName＝這次獎賞因脆弱蛻殼變 0 張 ⇒ 另寫一行說明仍算生效。 */\nexport function markAncientEnergyUsed(state: GameState, defenderIdx: 0 | 1, preventedName?: string): GameState {\n  const f = [...(state.ancientEnergyMinusOneUsed ?? [false, false])] as [boolean, boolean];\n  f[defenderIdx] = true;\n  const s = { ...state, ancientEnergyMinusOneUsed: f };\n  return preventedName === undefined ? s\n    : addLog(s, `⚡ 古舊能量（ACE SPEC）：${preventedName} 附有「古舊能量」，視為已生效（這個效果每場對戰只生效 1 次）`, defenderIdx);\n}\n\n/**\n",
    "\n\n/**\n"
   ],
   [
    "\n\n// >>> v6771-attacker-ko-bonus\n/**\n * ⭐⭐v6.771（站長 2026-12-27 判定第 8／⑪ 題）攻擊方側「因招式的傷害而昏厥 ⇒ 多獲得 N 張」的唯一判準\n *   （engine.resolveAttackActiveKo 與 effects.koPrizesAdjusted 都呼叫這一支；只在招式傷害昏厥時呼叫）。\n *   判斷對象＝**宣告招式當下**的攻擊方（iid／卡面由呼叫端給快照），使用招式的寶可夢同時昏厥／離場也照算。\n *   ・白蕾雅：「對手的**戰鬥**寶可夢因自己的「太晶」寶可夢…」＋1\n *   ・巴貝娜與荷蓮娜：「對手的**戰鬥**寶可夢因自己的「N的寶可夢」…」＋3\n *   ・貪婪食客：「對手的【基礎】寶可夢因這隻寶可夢…」＋1（沒有限定戰鬥場；特性是否有效以宣告招式時為準）\n */\nexport function attackerKoBonusPrizes(\n  state: GameState, takerIdx: 0 | 1, attackerIid: string | null | undefined, attackerCard: Card | undefined,\n  koInst: CardInstance, koCard: Card, victimWasActive: boolean, pool: Map<string, Card>,\n): KoPrizeModifier[] {\n  const out: KoPrizeModifier[] = [];\n  if (!attackerCard) return out;\n  const p = state.players[takerIdx];\n  if (victimWasActive && p.teraKoBonusPrizeThisTurn && attackerCard.tags?.includes('太晶')) {\n    out.push({ label: '白蕾雅', delta: 1, log: '「白蕾雅」效果發動：太晶寶可夢的招式讓對手的戰鬥寶可夢昏厥 +1 張獎賞卡' });\n  }\n  if (victimWasActive && p.bagonElenaThisTurn && attackerCard.name?.startsWith('N的')) {\n    out.push({ label: '巴貝娜與荷蓮娜', delta: 3, log: '「巴貝娜與荷蓮娜」效果發動：「N 的」寶可夢的招式讓對手的戰鬥寶可夢昏厥 +3 張獎賞卡' });\n  }\n  if (attackerCard.abilities?.some(a => a.name === '貪婪食客') && isBasicPokemonOnField(koInst, koCard)) {\n    const live = [p.active, ...p.bench].find(c => c?.iid === attackerIid);\n    const effective = wasEffectiveAtDeclaration(state, takerIdx, '貪婪食客', attackerIid) ?? _v6196HasEffAbilByInst(state, takerIdx, live ?? null, pool, '貪婪食客');\n    if (effective) out.push({ label: '貪婪食客', delta: 1, log: `「貪婪食客」啟動：${attackerCard.name} 的招式讓對手的【基礎】寶可夢昏厥 → ${p.name} 多獲得 1 張獎賞卡` });\n  }\n  return out;\n}\n// <<< v6771-attacker-ko-bonus\n\n/**\n",
    "\n\n/**\n"
   ],
   [
    "\n *   (惡寶可夢被 ex 攻擊方 KO) / 脆弱蛻殼類歸 0。回傳調整後獎賞 + 更新 state(古舊能量 once flag)。\n *   ⭐v6.771：招式傷害昏厥時也含攻擊方側加成（白蕾雅／巴貝娜與荷蓮娜／貪婪食客，attackerKoBonusPrizes）；奇跡之吻由 miracleKissOnActiveFaint 另擲。\n *   @param koInst 被 KO 的 CardInstance（讀其道具/能量）；defenderIdx = 被 KO 那方。\n",
    "\n *   (惡寶可夢被 ex 攻擊方 KO) / 脆弱蛻殼類歸 0。回傳調整後獎賞 + 更新 state(古舊能量 once flag)。\n *   不含 attacker-context 加成(奇跡之吻擲幣/貪婪食客/N的/白百合等 — 那些主要對 active KO，engine 內處理)。\n *   @param koInst 被 KO 的 CardInstance（讀其道具/能量）；defenderIdx = 被 KO 那方。\n"
   ],
   [
    "\n  damageGroupBoard?: GameState,\n): { prizes: number; state: GameState; preventPrizeAll?: boolean; held?: boolean } {\n  let s = state;\n  if (!koCard) return { prizes: 1, state: s };\n  const base = koPrizeCount(koCard);\n",
    "\n  damageGroupBoard?: GameState,\n): { prizes: number; state: GameState; preventPrizeAll?: boolean } {\n  let s = state;\n  if (!koCard) return { prizes: 1, state: s };\n  // >>> v6672-blind-ko-adjusted\n  { const _bn = blindKoNoPrizeNote(s, koInst, koCard, defenderIdx, pool);\n    if (_bn) return { prizes: 0, state: markBlindKoNoPrize(s, _bn, defenderIdx, s.players[defenderIdx]?.active?.iid === koInst.iid), preventPrizeAll: true }; }   // 呼叫端都在移除受害者之前呼叫\n  // <<< v6672-blind-ko-adjusted\n  const base = koPrizeCount(koCard);\n"
   ],
   [
    "\n  const deferredBonus = (koInst.deferredPrizeBonusThisTurn && koInst.deferredPrizeBonusThisTurn > 0) ? koInst.deferredPrizeBonusThisTurn : 0;\n  // ⭐v6.771 招式傷害昏厥 ⇒ 攻擊方讀宣告招式當下的那一隻（可能已被反擊同時打昏）\n  const atkDeclared = koByAttackDamage && attackerIdx === s.activePlayerIndex ? s._attackTimeAttacker : undefined;\n  const atkRef = atkDeclared ?? s.players[attackerIdx].active ?? undefined;\n  const atkCard = atkRef ? pool.get(atkRef.cardId) : undefined;\n  const victimWasActive = s.players[defenderIdx].active?.iid === koInst.iid;\n  let adjust = 0;\n",
    "\n  const deferredBonus = (koInst.deferredPrizeBonusThisTurn && koInst.deferredPrizeBonusThisTurn > 0) ? koInst.deferredPrizeBonusThisTurn : 0;\n  const atkActive = s.players[attackerIdx].active;\n  const atkCard = atkActive ? pool.get(atkActive.cardId) : undefined;\n  let adjust = 0;\n"
   ],
   [
    "\n        s = addLog(s, `「${ab.name}」啟動：${koCard.name} 因 ${atkCard.name} 的招式昏厥，但對手無法獲得獎賞卡`, null);\n        // ⭐v6.771（站長 2026-12-27 判定第 ⑦ 題，推翻 2026-10-04；官方 Q&A 影藏 × 古舊能量「視為生效」）：獎賞變 0 張時古舊能量也算用掉\n        if (koDefenderSidePrizeModifiers({ boardState: damageGroupBoard ?? s, ancientFlagsState: s, koInst, koCard, defenderIdx, atkCard,\n          takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool }).ancientJustUsed) s = markAncientEnergyUsed(s, defenderIdx, koCard.name);\n        // ⭐v6.493（稽核 B6）：帶出「對手無法獲得獎賞卡」⇒ 呼叫端的奇跡之吻照擲但不加獎賞（與 engine 主傷害分支一致）\n",
    "\n        s = addLog(s, `「${ab.name}」啟動：${koCard.name} 因 ${atkCard.name} 的招式昏厥，但對手無法獲得獎賞卡`, null);\n        // ⭐v6.493（稽核 B6）：帶出「對手無法獲得獎賞卡」⇒ 呼叫端的奇跡之吻照擲但不加獎賞（與 engine 主傷害分支一致）\n"
   ],
   [
    "\n    });\n    if (_mods.ancientJustUsed) s = markAncientEnergyUsed(s, defenderIdx);\n    for (const m of _mods.mods) { adjust += m.delta; terms.push(m); }\n",
    "\n    });\n    if (_mods.ancientJustUsed) {\n      const f = [...(s.ancientEnergyMinusOneUsed ?? [false, false])] as [boolean, boolean];\n      f[defenderIdx] = true;\n      s = { ...s, ancientEnergyMinusOneUsed: f };\n    }\n    for (const m of _mods.mods) { adjust += m.delta; terms.push(m); }\n"
   ],
   [
    "\n  if (deferredBonus > 0) terms.push({ label: '多餘花粉', delta: deferredBonus });\n  if (koByAttackDamage) for (const m of attackerKoBonusPrizes(s, attackerIdx, atkRef?.iid, atkCard, koInst, koCard, victimWasActive, pool)) {\n    adjust += m.delta; terms.push(m);\n    s = addLog(s, m.log, attackerIdx);\n  }\n  const _prizes = Math.max(0, base + adjust + deferredBonus);\n",
    "\n  if (deferredBonus > 0) terms.push({ label: '多餘花粉', delta: deferredBonus });\n  const _prizes = Math.max(0, base + adjust + deferredBonus);\n"
   ],
   [
    "\n  if (_formula) s = addLog(s, _formula, null);\n  // >>> v6672-blind-ko-adjusted\n  // ⭐v6.771 障眼法：張數照算（古舊能量也照樣用掉，第 ⑦ 題），獎賞先暫緩。呼叫端都在移除受害者之前呼叫。\n  if (blindKoHolderEffective(state, koInst, koCard, defenderIdx, pool)) {\n    return { prizes: 0, held: true, state: holdBlindKoPrize(s, defenderIdx, _prizes, state.players[defenderIdx]?.active?.iid === koInst.iid, koCard.name) };\n  }\n  // <<< v6672-blind-ko-adjusted\n  return { prizes: _prizes, state: s };\n",
    "\n  if (_formula) s = addLog(s, _formula, null);\n  return { prizes: _prizes, state: s };\n"
   ],
   [
    "\n  let toolToDiscard: CardInstance | null = null;\n  const _ownAttack = defenderIdx === attackerIdx;   // ⭐v6.771 自己的招式：寫明「對手的」的減傷一律不生效\n  // v5.815：玩家層級「下個對手回合」型減傷也要套到備戰寶可夢(active 由 applyDefenderReductionsBlockA 處理)。\n",
    "\n  let toolToDiscard: CardInstance | null = null;\n  // v5.815：玩家層級「下個對手回合」型減傷也要套到備戰寶可夢(active 由 applyDefenderReductionsBlockA 處理)。\n"
   ],
   [
    "\n    const _defP = state.players[defenderIdx];\n    if (!_ownAttack && dmg > 0 && _defP.metalShieldThisTurn && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702\n      const _amt = 30 * (_defP.metalShieldThisTurn ?? 0);\n",
    "\n    const _defP = state.players[defenderIdx];\n    if (dmg > 0 && _defP.metalShieldThisTurn && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702\n      const _amt = 30 * (_defP.metalShieldThisTurn ?? 0);\n"
   ],
   [
    "\n    }\n    if (!_ownAttack && dmg > 0 && _defP.flatDamageReduceThisTurn && _defP.flatDamageReduceThisTurn > 0) {\n      const _b = dmg; dmg = Math.max(0, dmg - _defP.flatDamageReduceThisTurn);\n",
    "\n    }\n    if (dmg > 0 && _defP.flatDamageReduceThisTurn && _defP.flatDamageReduceThisTurn > 0) {\n      const _b = dmg; dmg = Math.max(0, dmg - _defP.flatDamageReduceThisTurn);\n"
   ],
   [
    "\n      if (!passiveReduceAppliesAtLocation(ab.name, _vloc)) continue;\n      if (_ownAttack && !OWN_ATTACK_COVERED_ABILITIES.has(ab.name)) continue;   // ⭐v6.771\n      const reduceN = PASSIVE_DAMAGE_REDUCE.get(ab.name);\n",
    "\n      if (!passiveReduceAppliesAtLocation(ab.name, _vloc)) continue;\n      const reduceN = PASSIVE_DAMAGE_REDUCE.get(ab.name);\n"
   ],
   [
    "\n  }\n  // ⭐v6.771：以下（岩石宮殿、守護之鐘、齒輪塗層、競技場、道具…）卡面都寫「對手的」⇒ 自己的招式到此為止（手冊 B-09）。\n  if (_ownAttack) return { amount: dmg, logs, toolToDiscard };\n  // === field-wide: 大吾的小碎鑽|岩石宮殿 ===\n",
    "\n  }\n  // === field-wide: 大吾的小碎鑽|岩石宮殿 ===\n"
   ],
   [
    "\n\n// >>> v6771-own-attack-damage\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 5、⑨ 題）：卡面寫「受到招式的傷害」、**沒有「對手的」**的特性\n *   ⇒ 自己的招式打到自己的寶可夢時一樣生效（Q[187] 太晶、Q[224] 猴技、Q[642] 輕飄躲避；寫明「對手的」的不生效＝Q[225] 浪之幕、手冊 B-09）。\n *   名單由 scripts/test-v6771-b-attacks.mjs 逐字對卡面，漏登記或多登記都會紅。\n */\nexport const OWN_ATTACK_COVERED_ABILITIES: ReadonlySet<string> = new Set<string>([\n  // 減傷\n  '鑽石膜', '堅硬甲殼', '密林之軀', '柔軟羊毛', '堅堅之軀', '堅硬身軀', '泥巴膜', '毛皮大衣', '爆炸頭防守', '岩石盔甲',\n  // 擲幣免傷\n  '順滑大衣', '躲藏高手', '腎上腺費洛蒙',\n  // 防止昏厥\n  '不朽身軀', '堅忍之軀', '結實', '勤奮之心',\n]);\n\n/**\n * ⭐v6.771「自己的招式讓自己的寶可夢受到 N 點傷害」的**唯一入口**（對手側是 dealAttackDamageToOppTargets）。\n *   ・戰鬥場 ⇒ dealSelfDamage（要算弱點・抵抗力，Q[41]）。\n *   ・備戰區 ⇒ 不計弱點・抵抗力；太晶免傷 → 擲幣免傷 → 減傷 → 擲幣免傷（躲藏高手型）→ 防止昏厥 → 昏厥由對手取獎。\n *   ・卡面「各受到」＝同時 ⇒ 減傷、HP 都看這一批開始時的盤面；中途有人取完獎賞時收回終局，勝負交中央重判（同對手側）。\n */\nexport function dealAttackDamageToOwnPokemon(\n  state: GameState, aIdx: 0 | 1, iids: readonly string[], amount: number, pool: Map<string, Card>, label: string,\n  opts?: { logHits?: boolean },\n): GameState {\n  if (amount <= 0 || iids.length === 0) return state;\n  const board = state;\n  const hitSet = new Set(iids);\n  let s = state;\n  if (s.players[aIdx].active && hitSet.has(s.players[aIdx].active!.iid)) s = dealSelfDamage(s, aIdx, amount, pool, label);\n  const hitNames: string[] = [];\n  const teraNames: string[] = [];\n  const reduceLogs: string[] = [];\n  const blindHeld: { name: string; prizes: number }[] = [];   // 障眼法暫緩（全部打完後一次記）\n  const koNames: string[] = [];\n  const koCards: (Card | undefined)[] = [];\n  let morePrizes = 0;\n  for (const c of board.players[aIdx].bench) {\n    if (!hitSet.has(c.iid)) continue;\n    const card = pool.get(c.cardId);\n    if (!card) continue;\n    if (card.tags?.includes('太晶')) { teraNames.push(card.name); continue; }   // 太晶規則沒有「對手的」\n    const coin = passiveCoinImmunity(s, aIdx, c, card, pool, aIdx);\n    s = coin.state;\n    if (coin.immune) continue;\n    const r = _applyBenchAbilityReduce(board, c, card, aIdx, aIdx, pool, amount);\n    if (r.logs.length > 0) reduceLogs.push(`${card.name}：${r.logs.join('、')}`);\n    if (r.amount <= 0) continue;\n    const avoid = applyDefenderCoinAvoid(s, c, card, aIdx, r.amount, pool);\n    s = avoid.state;\n    if (avoid.avoided) continue;\n    hitNames.push(card.name);\n    const hp = effectiveHPInline(c, pool, board);\n    const newDmg = c.damage + r.amount;\n    if (hp > 0 && newDmg >= hp) {\n      const pk = applyPreventKo(s, c, card, aIdx, false, r.amount, pool,\n        { kind: 'attack-damage', order: 'ability', hp, toolsJammed: false, ownAttack: true });\n      s = pk.state;\n      if (pk.prevented) continue;\n      const isk = resolveInfiniteShadowKo({ ...c, damage: newDmg }, pool, false, board, aIdx, 'bench');   // 無限之影寫「對手的」⇒ 不觸發\n      const vp = victimBasePrizes(board, c, card, aIdx, pool);\n      morePrizes += vp.prizes;\n      if (vp.held) blindHeld.push({ name: card.name, prizes: vp.base });   // ⭐v6.672 障眼法／v6.771 暫緩\n      koNames.push(card.name);\n      koCards.push(card);\n      s = updatePlayer(s, aIdx, p => ({ ...p, bench: p.bench.filter(b => b.iid !== c.iid), discard: [...p.discard, ...isk.toDiscard] }));\n    } else {\n      s = updatePlayer(s, aIdx, p => ({\n        ...p, bench: p.bench.map(b => b.iid === c.iid ? withAttackDamageTaken(b, c.damage, newDmg, 'attack-damage') : b),\n      }));\n    }\n  }\n  if (opts?.logHits && hitNames.length > 0) s = addLog(s, `${label}：對 ${hitNames.join('、')} 造成 ${amount} 傷害`, aIdx);\n  if (reduceLogs.length > 0) s = addLog(s, `${label} 特性減傷：${reduceLogs.join('；')}`, aIdx);\n  if (teraNames.length > 0) s = addLog(s, `${label}：${teraNames.join('、')} 為太晶寶可夢，在備戰位免疫招式傷害`, null);\n  for (const h of blindHeld) s = holdBlindKoPrize(s, aIdx, h.prizes, false, h.name);\n  if (koNames.length > 0) {\n    // ⭐v6421-ko-prize-taker：獎賞歸被打倒那一方的對手\n    s = addLog(s, `${label}：${koNames.join('、')} 昏厥，${s.players[koPrizeTaker(aIdx)].name} 額外取得 ${morePrizes} 張獎賞卡`, null);\n    s = addPendingPrize(s, koPrizeTaker(aIdx), morePrizes, pool);\n    for (const card of koCards) s = recordOppKO(s, aIdx, card, 'attack');\n    if (s.phase === 'game-over' && state.phase !== 'game-over') s = liftEndgameForOnKoV6361(s);\n  }\n  return s;\n}\n// <<< v6771-own-attack-damage\n\n// >>> v6421-ko-prize-taker\n",
    "\n\n// >>> v6421-ko-prize-taker\n"
   ],
   [
    "\n  // <<< v6536-hitbenchall-opp-central\n  // ⭐v6.771：打自己的備戰走唯一入口 dealAttackDamageToOwnPokemon。\n  const s0 = addLog(state, `${attackLabel}：對自己所有備戰寶可夢各造成 ${amount} 傷害`, attackerIdx);\n  return dealAttackDamageToOwnPokemon(s0, attackerIdx, target.bench.map(c => c.iid), amount, pool, attackLabel);\n}\n",
    "\n  // <<< v6536-hitbenchall-opp-central\n  // 以下只剩**打自己的備戰**（穿山王｜地震、焚焰蚣｜燃燒熱浪、固拉多｜大地裂破、電飛鼠｜天空波的自己側）：\n  //   不是「對手的招式」⇒ 不套中央閘、招致削傷、防昏厥、無限之影；昏厥時由對手取獎（v6.421）。\n  let morePrizes = 0;\n  const reduceLogsBlind: string[] = [];   // ⭐v6.672 障眼法 log（KO 迴圈結束後一次印）\n  const newBench: CardInstance[] = [];\n  const koDiscards: CardInstance[] = [];\n  const koNames: string[] = [];\n  const koCards: (Card | undefined)[] = [];  // v2.246 KO cause tracking\n  const teraImmunNames: string[] = [];        // v2.260 Bug #3 太晶備戰免疫名單\n  const reduceLogs: string[] = [];            // v5.293 特性減傷 log 累積\n\n  for (const c of target.bench) {\n    const card = pool.get(c.cardId);\n    // v2.260 Bug #3：太晶寶可夢規則 — 在備戰位免疫招式傷害（卡面規則性，沒有「對手的」）\n    if (card?.tags?.includes('太晶')) {\n      teraImmunNames.push(card.name ?? '?');\n      newBench.push(c);  // 保持原狀，不放傷害\n      continue;\n    }\n    // v5.293/v5.294 bench 招式傷害套特性減傷\n    let perAmt = amount;\n    let _btd: CardInstance | null = null;\n    if (perAmt > 0 && card) {\n      const r = _applyBenchAbilityReduce(state, c, card, targetIdx, attackerIdx, pool, perAmt);\n      perAmt = r.amount;\n      _btd = r.toolToDiscard;\n      if (r.logs.length > 0) {\n        reduceLogs.push(`${card.name}：${r.logs.join('、')}`);\n      }\n    }\n    const newDmg = c.damage + perAmt;\n    const hp = effectiveHPInline(c, pool, state);\n    if (hp > 0 && newDmg >= hp) {\n      // v5.934 無限之影：自傷不觸發（第三參數 false）⇒ 只取得要丟棄的卡\n      const _isk = resolveInfiniteShadowKo({ ...c, damage: newDmg }, pool, false, state, targetIdx, 'bench');\n      for (const _d of _isk.toDiscard) koDiscards.push(_d);\n      { const _vp = victimBasePrizes(state, c, card, targetIdx, pool); if (card) morePrizes += _vp.prizes; if (_vp.note) reduceLogsBlind.push(_vp.note); }   // ⭐v6.672 障眼法\n      koNames.push(card?.name ?? '?');\n      koCards.push(card);\n    } else {\n      // v5.818：防具道具(果實)觸發後丟棄(KO 已隨 getAllAttachedTools 進棄牌)\n      // ⭐v6.256：招式傷害（卡面「受到N點傷害」）⇒ 寫 damageTakenLastOppTurn\n      let _kept = withAttackDamageTaken(c, c.damage, newDmg, 'attack-damage');\n      if (_btd) { _kept = _stripBenchTool(_kept, _btd.iid); koDiscards.push(_btd); }\n      newBench.push(_kept);\n    }\n  }\n\n  const players = [...state.players] as [PlayerState, PlayerState];\n  const _tgtNow = state.players[targetIdx];\n  players[targetIdx] = { ..._tgtNow, bench: newBench, discard: [..._tgtNow.discard, ...koDiscards] };\n\n  let s: GameState = { ...state, players };\n  s = addLog(s, `${attackLabel}：對自己所有備戰寶可夢各造成 ${amount} 傷害`, attackerIdx);\n  // v5.293 特性減傷 log\n  if (reduceLogs.length > 0) {\n    s = addLog(s, `${attackLabel} 特性減傷：${reduceLogs.join('；')}`, attackerIdx);\n  }\n  // v2.260 Bug #3：太晶寶可夢備戰免疫日誌\n  if (teraImmunNames.length > 0) {\n    s = addLog(s, `${attackLabel}：${teraImmunNames.join('、')} 為太晶寶可夢，在備戰位免疫招式傷害`, null);\n  }\n  for (const _bn of reduceLogsBlind) s = markBlindKoNoPrize(s, _bn, targetIdx, false);   // ⭐v6.672 障眼法（只打備戰）\n  if (koNames.length > 0) {\n    // ⭐v6421-ko-prize-taker：獎賞歸被 KO 方的對手（打自己備戰時是對手取，不是攻擊方）\n    s = addLog(s, `${attackLabel}：${koNames.join('、')} 昏厥，${state.players[koPrizeTaker(targetIdx)].name} 額外取得 ${morePrizes} 張獎賞卡`, null);\n    s = addPendingPrize(s, koPrizeTaker(targetIdx), morePrizes, pool);\n    // v2.246 KO cause tracking（self-KO 由 recordOppKO 內部 skip）\n    for (const card of koCards) {\n      s = recordOppKO(s, targetIdx, card, 'attack');\n    }\n  }\n  return s;\n}\n"
   ],
   [
    "\n  // <<< v6536-benchhitn-opp-central\n  // ⭐v6.771：選自己的備戰（雙向頭擊）走唯一入口 dealAttackDamageToOwnPokemon。\n  return dealAttackDamageToOwnPokemon(st, actorIdx, selectedIids, amount, pool, label, { logHits: true });\n});\n",
    "\n  // <<< v6536-benchhitn-opp-central\n  // 以下只剩**選自己的備戰**（雙向頭擊）：不是「對手的招式」⇒ 不套中央閘、招致削傷、防昏厥、無限之影；\n  //   昏厥時由對手取獎（v6.421）。\n  let morePrizes = 0;\n  const reduceLogsBlind: string[] = [];   // ⭐v6.672 障眼法 log（KO 迴圈結束後一次印）\n  const newBench: CardInstance[] = [];\n  const koDiscards: CardInstance[] = [];\n  const hitNames: string[] = [];\n  const koNames: string[] = [];\n  const koCards: (Card | undefined)[] = [];  // v2.246 KO cause tracking\n  const teraImmunNames: string[] = [];        // v2.260 Bug #3 太晶備戰免疫名單\n  const benchReduceLogs: string[] = [];       // v5.293 特性減傷 log\n  const hitSet = new Set(selectedIids);\n\n  for (const c of target.bench) {\n    if (!hitSet.has(c.iid)) { newBench.push(c); continue; }\n    const card = pool.get(c.cardId);\n    // v2.260 Bug #3：太晶寶可夢規則 — 在備戰位免疫招式傷害（卡面規則性）\n    if (card?.tags?.includes('太晶')) {\n      teraImmunNames.push(card.name ?? '?');\n      newBench.push(c);\n      continue;\n    }\n    // v5.293/v5.294 bench 招式傷害套特性減傷\n    let perAmt = amount;\n    let _btd2: CardInstance | null = null;\n    if (perAmt > 0 && card) {\n      const r = _applyBenchAbilityReduce(st, c, card, targetIdx, actorIdx, pool, perAmt);\n      perAmt = r.amount;\n      _btd2 = r.toolToDiscard;\n      if (r.logs.length > 0) {\n        benchReduceLogs.push(`${card.name}：${r.logs.join('、')}`);\n      }\n    }\n    const newDmg = c.damage + perAmt;\n    const hp = effectiveHPInline(c, pool, st);\n    if (hp > 0 && newDmg >= hp) {\n      // v5.934 無限之影：自傷不觸發（第三參數 false）⇒ 只取得要丟棄的卡\n      const _isk = resolveInfiniteShadowKo({ ...c, damage: newDmg }, pool, false, st, targetIdx, 'bench');\n      for (const _d of _isk.toDiscard) koDiscards.push(_d);\n      { const _vp = victimBasePrizes(st, c, card, targetIdx, pool); if (card) morePrizes += _vp.prizes; if (_vp.note) reduceLogsBlind.push(_vp.note); }   // ⭐v6.672 障眼法\n      koNames.push(card?.name ?? '?');\n      koCards.push(card);\n    } else {\n      // v5.818：防具道具(果實)觸發後丟棄；⭐v6.256：招式傷害 ⇒ 寫 damageTakenLastOppTurn\n      let _kept = withAttackDamageTaken(c, c.damage, newDmg, 'attack-damage');\n      if (_btd2) { _kept = _stripBenchTool(_kept, _btd2.iid); koDiscards.push(_btd2); }\n      newBench.push(_kept);\n      hitNames.push(card?.name ?? '?');\n    }\n  }\n\n  const players = [...st.players] as [PlayerState, PlayerState];\n  const _tgtNowB = st.players[targetIdx];\n  players[targetIdx] = { ..._tgtNowB, bench: newBench, discard: [..._tgtNowB.discard, ...koDiscards] };\n\n  let s: GameState = { ...st, players };\n  if (hitNames.length > 0) {\n    s = addLog(s, `${label}：對 ${hitNames.join('、')} 造成 ${amount} 傷害`, actorIdx);\n  }\n  // v5.293 特性減傷 log\n  if (benchReduceLogs.length > 0) {\n    s = addLog(s, `${label} 特性減傷：${benchReduceLogs.join('；')}`, actorIdx);\n  }\n  // v2.260 Bug #3：太晶寶可夢備戰免疫日誌\n  if (teraImmunNames.length > 0) {\n    s = addLog(s, `${label}：${teraImmunNames.join('、')} 為太晶寶可夢，在備戰位免疫招式傷害`, null);\n  }\n  for (const _bn of reduceLogsBlind) s = markBlindKoNoPrize(s, _bn, targetIdx, false);   // ⭐v6.672 障眼法（只打備戰）\n  if (koNames.length > 0) {\n    // ⭐v6421-ko-prize-taker：獎賞歸被 KO 方的對手（打自己備戰時是對手取，不是攻擊方）\n    s = addLog(s, `${label}：${koNames.join('、')} 昏厥，${st.players[koPrizeTaker(targetIdx)].name} 額外取得 ${morePrizes} 張獎賞卡`, null);\n    s = addPendingPrize(s, koPrizeTaker(targetIdx), morePrizes, pool);\n    for (const card of koCards) {\n      s = recordOppKO(s, targetIdx, card, 'attack');\n    }\n  }\n  return s;\n});\n"
   ],
   [
    "\n// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('蓋伊', (st, idx) => {\n",
    "\n// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('蓋伊', (st, idx) => st.players[idx].deck.length > 0);\nreg('蓋伊', (st, idx) => {\n"
   ],
   [
    "\n// 卡面「擲1次硬幣若為正面，則從自己的牌庫選擇1張寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('精靈球', (st, idx, pool) => {\n",
    "\n// 卡面「擲1次硬幣若為正面，則從自己的牌庫選擇1張寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('精靈球', (st, idx) => st.players[idx].deck.length > 0);\nreg('精靈球', (st, idx, pool) => {\n"
   ],
   [
    "\n// 寶可夢捕捉器 — 擲硬幣，正面則選對手備戰與戰鬥寶可夢互換（物品）\n// ⭐v6.771（站長 2026-12-27 判定第 9、⑩ 題）：免疫（緊張感/融合為雪）的備戰可以選、選了不換；只剩牠們時也可以使用（照樣擲幣）\nregTrainerTargets('寶可夢捕捉器', 'item', 'bench');\nregG('寶可夢捕捉器', (st, idx, pool) => trainerTargets('寶可夢捕捉器', st, idx, pool).validIids.length > 0);\nreg('寶可夢捕捉器', (st, idx, pool) => {\n",
    "\n// 寶可夢捕捉器 — 擲硬幣，正面則選對手備戰與戰鬥寶可夢互換（物品）\n// v5.700：物品卡強制換位 → 過濾「緊張感/融合為雪」(卡面「物品卡或支援者卡不受影響」)免疫的對手備戰。\nregG('寶可夢捕捉器', (st, idx, pool) => st.players[(1 - idx) as 0 | 1].bench.some(b => !_gustImmuneTrainer(st, (1 - idx) as 0 | 1, b, pool)));\nreg('寶可夢捕捉器', (st, idx, pool) => {\n"
   ],
   [
    "\n  st = r.state;\n  const t = trainerTargets('寶可夢捕捉器', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '寶可夢捕捉器：正面，但對手沒有備戰寶可夢', idx);\n  st = addLog(st, '寶可夢捕捉器：正面 → 選對手備戰與戰鬥寶可夢互換', idx);\n",
    "\n  st = r.state;\n  const validIids = st.players[oppIdx].bench.filter(b => !_gustImmuneTrainer(st, oppIdx, b, pool)).map(b => b.iid);\n  if (validIids.length === 0) return addLog(st, '寶可夢捕捉器：正面，但對手備戰沒有可呼叫的寶可夢（緊張感/融合為雪 免疫）', idx);\n  st = addLog(st, '寶可夢捕捉器：正面 → 選對手備戰與戰鬥寶可夢互換', idx);\n"
   ],
   [
    "\n    type: 'opp-bench-choose', actorIdx: idx, sourcePlayerIdx: oppIdx,\n    minCount: 1, maxCount: 1, effectKey: 'gust-opp', params: trainerTargetParams('寶可夢捕捉器', t),\n  });\n",
    "\n    type: 'opp-bench-choose', actorIdx: idx, sourcePlayerIdx: oppIdx,\n    minCount: 1, maxCount: 1, effectKey: 'gust-opp', params: { validIids },\n  });\n"
   ],
   [
    "\n//   收斂原本散落 4 份相同實作（selfHitPost 主 + v2650/v2750/v2770 local + m5SelfDamagePost + addSelfDamage）。\n//   ⭐v6.771（站長 2026-12-27 判定第 17 題；Q[41]「自己的戰鬥寶可夢的傷害也需要計算弱點、抵抗力嗎？」需要計算。）⇒ 要算弱抗。\n//   不觸發對手受傷反擊（自傷非對手招式）。自我 KO 由 engine 攻擊後 sanityKOSweep 接住（已驗證無 bug）。\n//   log 格式完全保留：無 label → 「<卡名> 自身受到 N 點傷害」；有 label → 「<label>：自身受到 N 點傷害」。\nexport function dealSelfDamage(\n  state: GameState, aIdx: 0 | 1, printed: number, pool: Map<string, Card>, label?: string,\n): GameState {\n  const att = state.players[aIdx].active;\n  if (!att || printed <= 0) return state;\n  const terms: FormulaTerm[] = [];\n  const amount = applyWeakRes(state, aIdx, att, pool.get(att.cardId), printed, pool, terms, aIdx);   // ⭐v6.771\n  const _wr = terms.length > 0 ? `（${printed}${terms.map(t => ` ${t.sign}${t.value} ${t.label}`).join('')}）` : '';\n  const players = [...state.players] as [PlayerState, PlayerState];\n",
    "\n//   收斂原本散落 4 份相同實作（selfHitPost 主 + v2650/v2750/v2770 local + m5SelfDamagePost + addSelfDamage）。\n//   不計弱抗、不觸發對手受傷反擊（自傷非對手招式）。自我 KO 由 engine 攻擊後 sanityKOSweep 接住（已驗證無 bug）。\n//   log 格式完全保留：無 label → 「<卡名> 自身受到 N 點傷害」；有 label → 「<label>：自身受到 N 點傷害」。\nexport function dealSelfDamage(\n  state: GameState, aIdx: 0 | 1, amount: number, pool: Map<string, Card> | undefined, label?: string,\n): GameState {\n  const att = state.players[aIdx].active;\n  if (!att || amount <= 0) return state;\n  const players = [...state.players] as [PlayerState, PlayerState];\n"
   ],
   [
    "\n  const msg = label\n    ? `${label}：自身受到 ${amount} 點傷害${_wr}`\n    : `${pool.get(att.cardId)?.name ?? '?'} 自身受到 ${amount} 點傷害${_wr}`;\n  return addLog({ ...state, players }, msg, aIdx);\n",
    "\n  const msg = label\n    ? `${label}：自身受到 ${amount} 點傷害`\n    : `${pool?.get(att.cardId)?.name ?? '?'} 自身受到 ${amount} 點傷害`;\n  return addLog({ ...state, players }, msg, aIdx);\n"
   ],
   [
    "\n// 卡面「從自己的牌庫選擇最多3張【1階進化】寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('高級香氛', (st, idx) => {\n",
    "\n// 卡面「從自己的牌庫選擇最多3張【1階進化】寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('高級香氛', (st, idx) => st.players[idx].deck.length > 0);\nreg('高級香氛', (st, idx) => {\n"
   ],
   [
    "\n// 卡面「從牌庫抽出與自己的場上的『古代』寶可夢相同數量的卡」→ 0 隻古代或牌庫空＝抽 0 張＝無效果。\nregG('覺醒戰鼓', (st, idx, pool) => countAncientOnField(st, idx, pool) > 0);\nreg('覺醒戰鼓', (st, idx, pool) => {\n",
    "\n// 卡面「從牌庫抽出與自己的場上的『古代』寶可夢相同數量的卡」→ 0 隻古代或牌庫空＝抽 0 張＝無效果。\nregG('覺醒戰鼓', (st, idx, pool) => countAncientOnField(st, idx, pool) > 0 && st.players[idx].deck.length > 0);\nreg('覺醒戰鼓', (st, idx, pool) => {\n"
   ],
   [
    "\nregG('賽吉', (st, idx, pool) => {\n  // v4.977 修正方向：「擁有特性的寶可夢除外」是指**進化卡（牌庫拿的那張）**不能有特性，\n",
    "\nregG('賽吉', (st, idx, pool) => {\n  if (st.players[idx].deck.length === 0) return false;\n  // v4.977 修正方向：「擁有特性的寶可夢除外」是指**進化卡（牌庫拿的那張）**不能有特性，\n"
   ],
   [
    "\n  pool: Map<string, Card>,\n  /** ⭐v6.771 受傷寶可夢的主人；沒傳＝對手。自己的招式（＝actorIdx）只問卡面沒寫「對手的」的特性。 */\n  _defIdx: 0 | 1 = (1 - actorIdx) as 0 | 1,\n): { immune: boolean; state: GameState } {\n",
    "\n  pool: Map<string, Card>,\n): { immune: boolean; state: GameState } {\n"
   ],
   [
    "\n  if (!targetCard?.abilities) return { immune: false, state: s };\n  const atkInst = s.players[actorIdx].active;\n",
    "\n  if (!targetCard?.abilities) return { immune: false, state: s };\n  const _defIdx = (1 - actorIdx) as 0 | 1;\n  const atkInst = s.players[actorIdx].active;\n"
   ],
   [
    "\n  for (const ab of targetCard.abilities) {\n    if (_defIdx === actorIdx && !OWN_ATTACK_COVERED_ABILITIES.has(ab.name)) continue;   // ⭐v6.771\n    const immune = PASSIVE_IMMUNITY.get(ab.name);\n",
    "\n  for (const ab of targetCard.abilities) {\n    const immune = PASSIVE_IMMUNITY.get(ab.name);\n"
   ],
   [
    "\n    if (!_v6196HasEffAbilByInst(s, _defIdx, targetInst, pool, ab.name)) continue;\n    const result = immune(atkCard, 1, s, (1 - _defIdx) as 0 | 1, pool, targetCard.name);   // 第 4 參數＝持有者的對手（擲幣歸持有者）\n    if (typeof result !== 'boolean') {\n",
    "\n    if (!_v6196HasEffAbilByInst(s, _defIdx, targetInst, pool, ab.name)) continue;\n    const result = immune(atkCard, 1, s, actorIdx, pool, targetCard.name);\n    if (typeof result !== 'boolean') {\n"
   ],
   [
    "\n//   ⭐ 通則：**卡面的「查看」在前、「或者」在後 ⇒ 選擇 UI 必須在揭露之後**。\nreg('推理組合', (st, idx, _pool) => {\n",
    "\n//   ⭐ 通則：**卡面的「查看」在前、「或者」在後 ⇒ 選擇 UI 必須在揭露之後**。\nregG('推理組合', (st, idx) => st.players[idx].deck.length > 0);\nreg('推理組合', (st, idx, _pool) => {\n"
   ],
   [
    "\n// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('黑連', (st, idx) => updatePlayer(addLog(st, '黑連：抽 3 張', idx), idx, p => {\n",
    "\n// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('黑連', (st, idx) => st.players[idx].deck.length > 0);\nreg('黑連', (st, idx) => updatePlayer(addLog(st, '黑連：抽 3 張', idx), idx, p => {\n"
   ],
   [
    "\n// 卡面「擲1次硬幣。若為正面則抽4張，反面則抽2張」（無論正反都要有牌庫） → 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('野餐女孩', (st, idx) => {\n",
    "\n// 卡面「擲1次硬幣。若為正面則抽4張，反面則抽2張」（無論正反都要有牌庫） → 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('野餐女孩', (st, idx) => st.players[idx].deck.length > 0);\nreg('野餐女孩', (st, idx) => {\n"
   ],
   [
    "\n// 席藍 — 搜最多 3 張 ex 寶可夢加手牌\nreg('席藍', (st, idx, pool) => {\n",
    "\n// 席藍 — 搜最多 3 張 ex 寶可夢加手牌\nregG('席藍', (st, idx) => st.players[idx].deck.length > 0);\nreg('席藍', (st, idx, pool) => {\n"
   ],
   [
    "\nregPre('海豚俠|先鋒拳', (_state, _aIdx, _pool) => ({ state: _state, damage: 130 }));\nregPost('海豚俠|先鋒拳', (state, aIdx, pool) =>   // ⭐v6.771 改走中央 dealSelfDamage（算弱抗）\n  dealSelfDamage(state, aIdx, selfActiveCounters(state, aIdx) * 10, pool, '先鋒拳'));\n\n",
    "\nregPre('海豚俠|先鋒拳', (_state, _aIdx, _pool) => ({ state: _state, damage: 130 }));\nregPost('海豚俠|先鋒拳', (state, aIdx, _pool) => {\n  const n = selfActiveCounters(state, aIdx);\n  if (n === 0) return state;\n  const selfDmg = n * 10;\n  const s = updatePlayer(state, aIdx, p => {\n    if (!p.active) return p;\n    return { ...p, active: { ...p.active, damage: p.active.damage + selfDmg } };\n  });\n  return addLog(s, `先鋒拳：反彈 ${selfDmg} 傷害到自己！`, aIdx);\n});\n\n"
   ],
   [
    "\n  if (player.hand.length === 0) {\n    return thenNotExecuted(state, aIdx, '插入抽出', '沒有手牌可以丟棄');   // ⭐v6.771\n  }\n",
    "\n  if (player.hand.length === 0) {\n    // 沒手牌可棄 → 直接抽 2\n    return updatePlayer(addLog(state, '插入抽出：手牌為空 → 直接抽 2 張', aIdx), aIdx, p => {\n      const take = Math.min(2, p.deck.length);\n      return { ...p, hand: [...p.hand, ...p.deck.slice(0, take)], deck: p.deck.slice(take) };\n    });\n  }\n"
   ],
   [
    "\n      defender = { ...defender, active: null, discard: [...defender.discard, ...koDiscard] };\n      s = addLog(s, `${label}：${defCard?.name ?? '?'} 昏厥！${koPrizeLogText(p, _ko.held)}。`, null);\n      s = recordOppKO(s, dIdx, defCard, 'attack', false);\n",
    "\n      defender = { ...defender, active: null, discard: [...defender.discard, ...koDiscard] };\n      s = addLog(s, `${label}：${defCard?.name ?? '?'} 昏厥！+${p} 張獎賞卡。`, null);\n      s = recordOppKO(s, dIdx, defCard, 'attack', false);\n"
   ],
   [
    "\n      defender = { ...defender, discard: [...defender.discard, ...koDiscard] };\n      s = addLog(s, `${label}：${card?.name ?? '?'}（備戰）昏厥！${koPrizeLogText(p, _ko.held)}。`, null);\n      s = recordOppKO(s, dIdx, card, 'attack', false);\n",
    "\n      defender = { ...defender, discard: [...defender.discard, ...koDiscard] };\n      s = addLog(s, `${label}：${card?.name ?? '?'}（備戰）昏厥！+${p} 張獎賞卡。`, null);\n      s = recordOppKO(s, dIdx, card, 'attack', false);\n"
   ],
   [
    "\n    // 若 active 被擊倒且備戰空 → 勝利\n    // ⭐v6.771（站長 2026-12-27 判定第 1 題）：先拿獎賞再寫終局（否則「拿完＋雙方都放不出」會被判成平手）\n    s = addPendingPrize(s, aIdx, prizesTotal, pool);\n    if (s.phase !== 'game-over' && !defender.active && defender.bench.length === 0) {\n      return { ...s, phase: 'game-over', winner: aIdx, winReason: `${defender.name} 沒有可上場的寶可夢` };\n    }\n    return s;\n  }\n",
    "\n    // 若 active 被擊倒且備戰空 → 勝利\n    if (!defender.active && defender.bench.length === 0) {\n      return { ...s, phase: 'game-over', winner: aIdx, winReason: `${defender.name} 沒有可上場的寶可夢` };\n    }\n    return addPendingPrize(s, aIdx, prizesTotal, pool);\n  }\n"
   ],
   [
    "\n  const p = state.players[ownerIdx];\n  if (!abilityDeckUsable(state, ownerIdx, abilityName)) return false;   // ⭐v6.771 振翅高飛（唯一一份：usable-gates）\n  if (abilityName === '金屬之路') return p.bench.some(b => b.energyAttached.some(e => energyProvidesType(b, e, 'Metal', pool)));\n",
    "\n  const p = state.players[ownerIdx];\n  if (abilityName === '振翅高飛') return p.deck.length > 0;\n  if (abilityName === '金屬之路') return p.bench.some(b => b.energyAttached.some(e => energyProvidesType(b, e, 'Metal', pool)));\n"
   ],
   [
    "\n  baseDamage: number, pool: Map<string, Card>,\n  opts: { kind: DamageKind | null; order: 'ability' | 'tool'; hp: number; toolsJammed: boolean;\n    /** ⭐v6.771 自己的招式造成的傷害：倖存鍛鍊器（卡面「對手的」）不生效，特性只問沒寫「對手的」的。 */\n    ownAttack?: boolean },\n): { prevented: boolean; state: GameState; inst?: CardInstance } {\n",
    "\n  baseDamage: number, pool: Map<string, Card>,\n  opts: { kind: DamageKind | null; order: 'ability' | 'tool'; hp: number; toolsJammed: boolean },\n): { prevented: boolean; state: GameState; inst?: CardInstance } {\n"
   ],
   [
    "\n  const tryTool = (st0: GameState): { prevented: true; state: GameState; inst: CardInstance } | null => {\n    if (opts.toolsJammed || opts.ownAttack) return null;\n    const hit = firstPreventKoTool(inPlay, victimCard, baseDamage, pool);\n",
    "\n  const tryTool = (st0: GameState): { prevented: true; state: GameState; inst: CardInstance } | null => {\n    if (opts.toolsJammed) return null;\n    const hit = firstPreventKoTool(inPlay, victimCard, baseDamage, pool);\n"
   ],
   [
    "\n    for (const a of preventKoAbilityList(st0, inPlay, victimCard, defenderIdx, isActive, baseDamage, pool)) {\n      if (opts.ownAttack && !OWN_ATTACK_COVERED_ABILITIES.has(a.name)) continue;   // ⭐v6.771\n      if (COIN_PREVENT_KO_ABILITIES.has(a.name)) {\n",
    "\n    for (const a of preventKoAbilityList(st0, inPlay, victimCard, defenderIdx, isActive, baseDamage, pool)) {\n      if (COIN_PREVENT_KO_ABILITIES.has(a.name)) {\n"
   ],
   [
    "\n  players[dIdx] = newDefender;\n  let s = addLog({ ...st, players }, `${label}：${targetCard?.name ?? '?'} 昏厥！${koPrizeLogText(p, _ko.held)}。${_fSuffix}`, null);\n  if (_isk.toHand.length > 0) s = addLog(s, `無限之影：${targetCard?.name ?? '?'} 因對手招式的傷害【昏厥】→ 本體與進化來源卡放回手牌（附加能量/道具丟棄）`, dIdx);\n",
    "\n  players[dIdx] = newDefender;\n  let s = addLog({ ...st, players }, `${label}：${targetCard?.name ?? '?'} 昏厥！+${p} 張獎賞卡。${_fSuffix}`, null);\n  if (_isk.toHand.length > 0) s = addLog(s, `無限之影：${targetCard?.name ?? '?'} 因對手招式的傷害【昏厥】→ 本體與進化來源卡放回手牌（附加能量/道具丟棄）`, dIdx);\n"
   ],
   [
    "\n    ? fieldWideRetaliationAtHit(opts.damageGroupBoard, dIdx, target, targetCard, pool) : undefined;\n  // >>> v6771-lethal-order-defer\n  // ⭐v6.771：這一下會打倒戰鬥寶可夢、而牠「受到傷害時」的效果要先處理完（onDamagedBeforeKo）⇒ 與主管線相同：先記帳、暫留 HP 0，選完才判昏厥\n  const _v6771LethalAsk = !_v6534Defer && isActive && kind === 'attack-damage' && effDmg > 0 && actorIdx === st.activePlayerIndex\n    && !st._pendingAttackKo && isAttackResolving(st)\n    && onDamagedBeforeKo(st, { aIdx: actorIdx, dIdx, holderIid: targetIid, attackerIid: st.players[actorIdx].active?.iid ?? null, baseDamage: effDmg }, pool, { groupHit: !!opts?.damageGroupBoard });\n  // <<< v6771-lethal-order-defer\n  if (_v6534Defer || _v6771LethalAsk) {\n    st = { ...st, _pendingOnDamaged: [...(st._pendingOnDamaged ?? []), {\n",
    "\n    ? fieldWideRetaliationAtHit(opts.damageGroupBoard, dIdx, target, targetCard, pool) : undefined;\n  if (_v6534Defer) {\n    st = { ...st, _pendingOnDamaged: [...(st._pendingOnDamaged ?? []), {\n"
   ],
   [
    "\n  // <<< v6534-defer-effects-on-damaged\n  if (_onDamagedFired && !_v6534Defer && !_v6771LethalAsk) {\n    const _ph0 = st.phase;\n",
    "\n  // <<< v6534-defer-effects-on-damaged\n  if (_onDamagedFired && !_v6534Defer) {\n    const _ph0 = st.phase;\n"
   ],
   [
    "\n      if (_pk.prevented) return _pk.state;\n      if (_v6771LethalAsk) st = _pk.state;\n    }\n    if (_v6771LethalAsk) {\n      const ps = [...st.players] as [PlayerState, PlayerState];\n      ps[dIdx] = { ...ps[dIdx], active: withAttackDamageTaken(targetNow, targetNow.damage, newDmg, kind) };\n      const me = st._attackTimeAttacker ?? st.players[actorIdx].active;\n      return addLog({ ...st, players: ps, _pendingAttackKo: { aIdx: actorIdx, dIdx, victimIid: targetIid, attackerIid: me?.iid,\n        attackerCardId: me?.cardId ?? '', baseDamage: effDmg, peakTypeInst: target, effectKey: '', afterKoKeys: [] } },\n        `${label}：對 ${targetCard?.name ?? '?'} 造成 ${effDmg} 傷害${_fSuffix}`, actorIdx);\n    }\n",
    "\n      if (_pk.prevented) return _pk.state;\n    }\n"
   ],
   [
    "\nregPre('三海地鼠ex|三色炮', (state, _aIdx, _pool) => ({ state, damage: 0 }));\n// ⭐v6.771（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）：張數（0～3）與丟哪幾張由玩家在出招前選（與 盔甲鳥｜鋼鐵利刃 同一個視窗）；沒帶答覆（AI／借招）＝最多張。\nATTACK_PRE_DISCARD_CHOICE.set('三海地鼠ex|三色炮', { min: 0, max: 3, scope: 'hand-energy', baseDamage: 0, damagePerEnergy: 60 });\nregPost('三海地鼠ex|三色炮', (state, aIdx, pool, action) => {\n  const handEnergies = state.players[aIdx].hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');\n  const chosen = action?.discardedEnergyIids;\n  const toDiscard = (chosen === undefined ? handEnergies : handEnergies.filter(c => chosen.includes(c.iid))).slice(0, 3);\n  const discardedCount = toDiscard.length;\n  if (discardedCount === 0) {\n    return addLog(state, handEnergies.length === 0 ? '三色炮：手牌沒有能量卡' : '三色炮：沒有丟棄能量卡', aIdx);\n  }\n",
    "\nregPre('三海地鼠ex|三色炮', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('三海地鼠ex|三色炮', (state, aIdx, pool) => {\n  // 先從手牌丟最多 3 張能量\n  const handEnergies = state.players[aIdx].hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');\n  const toDiscard = handEnergies.slice(0, 3);\n  const discardedCount = toDiscard.length;\n  if (discardedCount === 0) {\n    return addLog(state, '三色炮：手牌沒有能量卡', aIdx);\n  }\n"
   ],
   [
    "\n  const fireCount = att.energyAttached.filter(e => energyProvidesType(att, e, 'Fire', pool)).length; // v5.683 host-aware(古舊/稜鏡等視為火)\n  // ⭐v6.771（站長 2026-12-27 判定第 10 題；手冊 C-18 FAQ2）：卡面只寫「全部丟棄」、沒寫「則這個招式失敗」\n  //   ⇒ 借用時身上沒有【火】能量，後面照做（180 照樣造成）。\n  if (fireCount === 0) return { state: addLog(state, '紅蓮引爆：身上沒有【火】能量可以丟棄', aIdx), damage: 0 };\n  return { state: addLog(state, `紅蓮引爆：丟棄 ${fireCount} 張火能量`, aIdx), damage: 0 };\n",
    "\n  const fireCount = att.energyAttached.filter(e => energyProvidesType(att, e, 'Fire', pool)).length; // v5.683 host-aware(古舊/稜鏡等視為火)\n  if (fireCount === 0) {\n    return { state: addLog(state, '紅蓮引爆：身上無火能量，招式失敗', aIdx), damage: 0 };\n  }\n  return { state: addLog(state, `紅蓮引爆：丟棄 ${fireCount} 張火能量`, aIdx), damage: 0 };\n"
   ],
   [
    "\n  if (!att) return state;\n  // 先丟棄火能量\n",
    "\n  if (!att) return state;\n  const fireEnergies = att.energyAttached.filter(e => energyProvidesType(att, e, 'Fire', pool)); // v5.683 host-aware\n  if (fireEnergies.length === 0) return state;\n  // 先丟棄火能量\n"
   ],
   [
    "\n    // ⭐v6.672 障眼法：任何原因昏厥都擋（昏厥前的盤面判）\n    const _vpSame = victimBasePrizes(s, att.active, card, aIdx, pool);\n    const oppPrizes = _vpSame.prizes;\n    if (_vpSame.held) s = holdBlindKoPrize(s, aIdx, _vpSame.base, true, card?.name ?? '?');\n    s = addLog({ ...s, players }, _vpSame.held ? `同命戰鬥：${card?.name ?? '?'} 也昏厥，${koPrizeLogText(0, true)}`\n      : `同命戰鬥：${card?.name ?? '?'} 也昏厥，對手待取 ${oppPrizes} 張獎賞卡`, null);\n    s = addPendingPrize(s, dIdx, oppPrizes, pool);\n",
    "\n    // ⭐v6.672 障眼法：任何原因昏厥都擋（昏厥前的盤面判）\n    const _bnSame = blindKoNoPrizeNote(s, att.active, card, aIdx, pool);\n    const oppPrizes = _bnSame ? 0 : (card ? (prizesForKOLocal(card)) : 1);\n    if (_bnSame) s = markBlindKoNoPrize(s, _bnSame, aIdx, true);\n    s = addLog({ ...s, players }, `同命戰鬥：${card?.name ?? '?'} 也昏厥，對手待取 ${oppPrizes} 張獎賞卡`, null);\n    s = addPendingPrize(s, dIdx, oppPrizes, pool);\n"
   ],
   [
    "\n      s = addLog(s,\n        `${label}：${targetCard?.name ?? '?'} 累計到第 ${placedBefore + placedThisBatch}/${totalCounters} 個指示物 → 昏厥！${koPrizeLogText(prizes, _ko.held)}`, actorIdx);\n      s = recordOppKO(s, dIdx, targetCard, 'attack', false);\n",
    "\n      s = addLog(s,\n        `${label}：${targetCard?.name ?? '?'} 累計到第 ${placedBefore + placedThisBatch}/${totalCounters} 個指示物 → 昏厥！+${prizes} 張獎賞卡`, actorIdx);\n      s = recordOppKO(s, dIdx, targetCard, 'attack', false);\n"
   ],
   [
    "\n// 共同 helper：攻擊後自己切換（備戰選 1 → 與出場互換）\n/** 自己有沒有得換（「將這隻寶可夢與備戰寶可夢互換」做不做得到）。⭐v6.771 */\nexport function canSelfSwap(state: GameState, aIdx: 0 | 1): boolean {\n  return !!state.players[aIdx].active && state.players[aIdx].bench.length > 0;\n}\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 ④、12 題）招式「●●。然後，▲▲」的共用判準：前半沒有執行 ⇒ 後半不執行（手冊 E-20；\n *   Q[1414] 潛入補給、Q[579] 激動森巴）。招式本身照常、傷害照算。全站「前半沒做到」的分支都走這一句。\n */\nexport function thenNotExecuted(state: GameState, aIdx: 0 | 1, label: string, why: string): GameState {\n  return addLog(state, `${label}：${why}，「然後」之後的效果不執行`, aIdx);\n}\n/** 「將這隻寶可夢與備戰寶可夢互換。然後，…」 */\nexport function selfSwapThenPost(label: string, then: AttackPostFn): AttackPostFn {\n  return (state, aIdx, pool, action) => {\n    if (!canSelfSwap(state, aIdx)) return thenNotExecuted(state, aIdx, label, '備戰區沒有寶可夢，無法互換');\n    return then(selfSwapPost(label, undefined, true)(state, aIdx, pool, action), aIdx, pool, action);\n  };\n}\nexport function selfSwapPost(label: string, benchType?: EnergyType, thenFollows = false): AttackPostFn {\n  // ⭐v6.702（審查 P2-1）：卡面「與備戰區的【X】寶可夢互換」（鍬農炮蟲｜伏特替換）⇒ benchType 限定候選；\n",
    "\n// 共同 helper：攻擊後自己切換（備戰選 1 → 與出場互換）\nexport function selfSwapPost(label: string, benchType?: EnergyType): AttackPostFn {\n  // ⭐v6.702（審查 P2-1）：卡面「與備戰區的【X】寶可夢互換」（鍬農炮蟲｜伏特替換）⇒ benchType 限定候選；\n"
   ],
   [
    "\n    const player = state.players[aIdx];\n    if (!canSelfSwap(state, aIdx)) {\n      return addLog(state, `${label}：備戰區沒有寶可夢，無法切換`, aIdx);\n",
    "\n    const player = state.players[aIdx];\n    if (!player.active || player.bench.length === 0) {\n      return addLog(state, `${label}：備戰區沒有寶可夢，無法切換`, aIdx);\n"
   ],
   [
    "\n      effectKey: 'do-switch',\n      ...(validIids || thenFollows ? { params: { ...(validIids ? { validIids } : {}), ...(thenFollows ? { thenFollows: true } : {}) } } : {}),\n    });\n",
    "\n      effectKey: 'do-switch',\n      ...(validIids ? { params: { validIids } } : {}),\n    });\n"
   ],
   [
    "\n// ── 狙射樹梟|強力射擊 170 — 若無法丟基本草能量則招式失敗 ────────────────────\n// >>> v6771-hand-cost-or-fail\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 18 題；手冊 E-33 FAQ 花切舞、Q[931]、Q[911]）：\n *   「從自己的手牌將 N 張「基本【X】能量」卡丟棄。…若無法丟棄…則這個招式失敗。」\n *   手牌夠 ⇒ 出招前問「丟棄／不丟（招式失敗）」（沿用 binary-yes-no 視窗，不能只丟一部分）；沒帶答覆（AI／借招）＝丟棄。\n *   手牌不夠 ⇒ 不問，招式失敗。付了代價時記 _attackOptInPaid（大蛇吐息的昏厥在 POST 要看）。\n */\nexport function registerHandCostOrFail(\n  key: string, type: EnergyType, n: number, damage: number, effectOnPaid?: AttackPostFn,\n): void {\n  const label = key.slice(key.indexOf('|') + 1);\n  const zh = ENERGY_LABEL[type];\n  const costCards = (state: GameState, aIdx: 0 | 1, pool: Map<string, Card>) =>\n    state.players[aIdx].hand.filter(c => isBasicEnergyOfType(pool.get(c.cardId), type));\n  ATTACK_PRE_DISCARD_CHOICE.set(key, {\n    min: 0, max: null, scope: 'binary-yes-no', baseDamage: 0, damagePerEnergy: 0,\n    choicePrompt: `是否從手牌將 ${n} 張「基本【${zh}】能量」卡丟棄？`,\n    choiceYesLabel: `丟棄 ${n} 張`,\n    choiceNoLabel: '不丟（招式失敗）',\n    askWhen: (state, aIdx, pool) => costCards(state, aIdx, pool).length >= n,\n  });\n  regPre(key, (state, aIdx, pool, action) => {\n    const have = costCards(state, aIdx, pool);\n    if (have.length < n) return { state: addLog(state, `${label}：手牌的基本【${zh}】能量不足 ${n} 張，招式失敗`, aIdx), damage: 0 };\n    if (action?.discardedEnergyIids !== undefined && action.discardedEnergyIids.length === 0) {\n      return { state: addLog(state, `${label}：選擇不丟棄，招式失敗`, aIdx), damage: 0 };\n    }\n    const pay = new Set(have.slice(-n).map(c => c.iid));\n    const s = updatePlayer(addLog(state, `${label}：丟棄手牌 ${n} 張基本【${zh}】能量`, aIdx), aIdx, p => ({\n      ...p, hand: p.hand.filter(c => !pay.has(c.iid)), discard: [...p.discard, ...p.hand.filter(c => pay.has(c.iid))],\n    }));\n    return { state: effectOnPaid ? { ...s, _attackOptInPaid: key } : s, damage };\n  });\n  if (effectOnPaid) regPost(key, (state, aIdx, pool, action) => {\n    if (state._attackOptInPaid !== key) return state;\n    const { _attackOptInPaid: _paid, ...rest } = state;\n    return effectOnPaid(rest, aIdx, pool, action);\n  });\n}\n// <<< v6771-hand-cost-or-fail\nregisterHandCostOrFail('狙射樹梟|強力射擊', 'Grass', 1, 170);\n\n",
    "\n// ── 狙射樹梟|強力射擊 170 — 若無法丟基本草能量則招式失敗 ────────────────────\nregPre('狙射樹梟|強力射擊', (state, aIdx, pool) => {\n  const p = state.players[aIdx];\n  const hasGrassEnergy = p.hand.some(c => {\n    const card = pool.get(c.cardId);\n    return isBasicEnergyOfType(card, 'Grass');\n  });\n  if (!hasGrassEnergy) {\n    return { state: addLog(state, '強力射擊：手牌無基本草能量，招式失敗', aIdx), damage: 0 };\n  }\n  return { state, damage: 170 };\n});\nregPost('狙射樹梟|強力射擊', (state, aIdx, pool) => {\n  const p = state.players[aIdx];\n  const gidx = p.hand.findIndex(c => isBasicEnergyOfType(pool.get(c.cardId), 'Grass'));\n  if (gidx < 0) return state;\n  const energy = p.hand[gidx];\n  const s = addLog(state, '強力射擊：丟棄手牌 1 張基本草能量', aIdx);\n  return updatePlayer(s, aIdx, pl => ({\n    ...pl,\n    hand: [...pl.hand.slice(0, gidx), ...pl.hand.slice(gidx + 1)],\n    discard: [...pl.discard, energy],\n  }));\n});\n\n"
   ],
   [
    "\n    // ⭐v6.672 障眼法：卡面「對手也無法獲得獎賞卡」⇒ 加碼的 +N 也不給\n    //   ⭐v6.771：那一隻的獎賞還在等障眼法判定 ⇒ 加碼併進同一筆\n    const s = addLog(state, `${label}：讓對手的寶可夢昏厥 → 多獲得 ${bonus} 張獎賞卡`, aIdx);\n    return addKoBonusPrize(s, aIdx, bonus, false, pool);\n  };\n",
    "\n    // ⭐v6.672 障眼法：卡面「對手也無法獲得獎賞卡」⇒ 加碼的 +N 也不給\n    if (blindKoPrevented(state, dIdx)) return addLog(state, `${label}：對手的寶可夢昏厥，但「障眼法」使這次無法獲得獎賞卡`, aIdx);\n    const s = addLog(state, `${label}：讓對手的寶可夢昏厥 → 多獲得 ${bonus} 張獎賞卡`, aIdx);\n    return addPendingPrize(s, aIdx, bonus, pool);\n  };\n"
   ],
   [
    "\n      const prizes = _vp.prizes;\n      if (_vp.held) s = holdBlindKoPrize(s, aIdx, _vp.base, true, attCard?.name ?? '?');\n      s = addLog({ ...s, players: players2 }, `瘋癲攻擊：${attCard?.name ?? '?'} 反噬昏厥！${_vp.held ? koPrizeLogText(0, true) : `對手將取得 ${prizes} 張獎賞卡`}`, null);\n      s = addPendingPrize(s, dIdx, prizes, pool);\n",
    "\n      const prizes = _vp.prizes;\n      if (_vp.note) s = markBlindKoNoPrize(s, _vp.note, aIdx, true);\n      s = addLog({ ...s, players: players2 }, `瘋癲攻擊：${attCard?.name ?? '?'} 反噬昏厥！對手將取得 ${prizes} 張獎賞卡`, null);\n      s = addPendingPrize(s, dIdx, prizes, pool);\n"
   ],
   [
    "\n    s = addLog(s, `「奇跡之吻」啟動：硬幣正面 → 多獲得 1 張獎賞卡`, attackerIdx);\n    s = addKoBonusPrize(s, attackerIdx, 1, true, pool);   // ⭐v6.771 障眼法暫緩中 ⇒ 併進同一筆\n  } else {\n",
    "\n    s = addLog(s, `「奇跡之吻」啟動：硬幣正面 → 多獲得 1 張獎賞卡`, attackerIdx);\n    s = addPendingPrize(s, attackerIdx, 1, pool);\n  } else {\n"
   ],
   [
    "\n  players[dIdx] = newDef;\n  s = addLog({ ...s, players }, `${label}：${card?.name ?? '?'} 昏厥！${koPrizeLogText(prizes, adj.held)}`, attackerIdx);\n  s = recordOppKO(s, dIdx, card, 'attack', false);\n  // ⭐v6.771（站長 2026-12-27 判定第 1 題）：先拿獎賞再寫終局（同 v6535-no-bench-take-prize-first）\n  s = addPendingPrize(s, attackerIdx, prizes, pool);\n  if (!deferVerdict && isActive && newDef.bench.length === 0) {\n    if (s.phase === 'game-over') return s;\n    return { ...s, phase: 'game-over', winner: attackerIdx, winReason: `${def.name} 沒有可上場的寶可夢` };\n  }\n  // v5.707：對手戰鬥位被效果KO → attacker 奇跡之吻(卡面「對手戰鬥寶可夢昏厥時」不分傷害/效果)\n",
    "\n  players[dIdx] = newDef;\n  s = addLog({ ...s, players }, `${label}：${card?.name ?? '?'} 昏厥！+${prizes} 張獎賞卡`, attackerIdx);\n  s = recordOppKO(s, dIdx, card, 'attack', false);\n  if (!deferVerdict && isActive && newDef.bench.length === 0) {\n    return { ...s, phase: 'game-over', winner: attackerIdx, winReason: `${def.name} 沒有可上場的寶可夢` };\n  }\n  s = addPendingPrize(s, attackerIdx, prizes, pool);\n  // v5.707：對手戰鬥位被效果KO → attacker 奇跡之吻(卡面「對手戰鬥寶可夢昏厥時」不分傷害/效果)\n"
   ],
   [
    "\n      effectKey: 'bench-from-discard-samename',\n      params: { validIids: cand.map(c => c.iid), targetName: cardName, label, allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0\n    });\n",
    "\n      effectKey: 'bench-from-discard-samename',\n      params: { validIids: cand.map(c => c.iid), targetName: cardName, label },\n    });\n"
   ],
   [
    "\n// v6.345：export 供 M6a 批次5 卡檔復用（皮卡丘｜存起來）。原為 local，行為完全未變。\n/** @param optional ⭐v6.771（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）卡面「選擇最多 N 張」⇒ true（可以 1 張都不選）；「選擇 1 張」⇒ false。 */\nexport function discardSearchToHandPost(max: number, filter: string, label: string, optional: boolean): AttackPostFn {\n  return (state, aIdx, pool) => {\n",
    "\n// v6.345：export 供 M6a 批次5 卡檔復用（皮卡丘｜存起來）。原為 local，行為完全未變。\nexport function discardSearchToHandPost(max: number, filter: string, label: string): AttackPostFn {\n  return (state, aIdx, pool) => {\n"
   ],
   [
    "\n      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      filter, minCount: optional ? 0 : 1, maxCount: realMax,\n      effectKey: 'discard-to-hand',\n      ...(optional ? { params: { allowSkipZero: true } } : {}),\n    });\n",
    "\n      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      filter, minCount: 1, maxCount: realMax,\n      effectKey: 'discard-to-hand',\n    });\n"
   ],
   [
    "\nregPre('鐵斑葉|補全之網', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('鐵斑葉|補全之網', discardSearchToHandPost(2, 'Pokemon', '補全之網', true));\n\n",
    "\nregPre('鐵斑葉|補全之網', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('鐵斑葉|補全之網', discardSearchToHandPost(2, 'Pokemon', '補全之網'));\n\n"
   ],
   [
    "\nregPre('破破舵輪|救援船錨', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('破破舵輪|救援船錨', discardSearchToHandPost(2, 'Pokemon', '救援船錨', true));\n\n",
    "\nregPre('破破舵輪|救援船錨', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('破破舵輪|救援船錨', discardSearchToHandPost(2, 'Pokemon', '救援船錨'));\n\n"
   ],
   [
    "\nregPre('斯魔茶|上茶', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('斯魔茶|上茶', discardSearchToHandPost(1, 'Energy:Grass', '上茶', false));\n\n",
    "\nregPre('斯魔茶|上茶', (state, _aIdx, _pool) => ({ state, damage: 0 }));\nregPost('斯魔茶|上茶', discardSearchToHandPost(1, 'Energy:Grass', '上茶'));\n\n"
   ],
   [
    "\n    if (!p.active) return state;\n    // v5.184：詛咒根擋手牌附能 ⇒ 沒有可附的能量\n    const cantAttachActive = p.active.cantAttachEnergyThisTurn === true;\n    const cand = cantAttachActive ? [] : p.hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');\n    // ⭐v6.771（手冊 E-20）：沒有附上能量 ⇒「然後」的恢復不執行（原本照樣恢復）\n    if (cand.length === 0) return thenNotExecuted(state, aIdx, label, cantAttachActive ? '受詛咒根影響，無法附加能量' : '手牌沒有能量卡');\n    const s = addLog(state, `${label}：從手牌選 1 張能量附於自己 + 回 ${heal} HP`, aIdx);\n",
    "\n    if (!p.active) return state;\n    // v5.184：詛咒根擋手牌附能 — 戰鬥位受詛咒根影響時，走「只回血」分支（PTCG: 招式效果分階段）\n    const cantAttachActive = p.active.cantAttachEnergyThisTurn === true;\n    const cand = cantAttachActive ? [] : p.hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');\n    if (cantAttachActive) {\n      state = addLog(state, `${label}：戰鬥寶可夢受詛咒根影響，無法附加能量；改為直接執行回血`, aIdx);\n    }\n    if (cand.length === 0) {\n      // 沒能量 (或詛咒根擋) → 只回血\n      const tname = pool.get(p.active.cardId)?.name ?? '?';\n      const newDmg = Math.max(0, p.active.damage - heal);\n      const healed = p.active.damage - newDmg;\n      if (healed === 0) return addLog(state, `${label}：手牌無能量且 ${tname} 無傷害`, aIdx);\n      const s = addLog(state, `${label}：手牌無能量，${tname} 回 ${healed} HP`, aIdx);\n      return updatePlayer(s, aIdx, pl => ({ ...pl, active: pl.active ? { ...pl.active, damage: newDmg } : pl.active }));\n    }\n    const s = addLog(state, `${label}：從手牌選 1 張能量附於自己 + 回 ${heal} HP`, aIdx);\n"
   ],
   [
    "\n    if (!d.active) return state;\n    // v5.388：強制互換是招式效果 → 對招式效果免疫的 active（化隱/純樸…）不被換位。\n    // ⭐v6.771（手冊 E-20）：卡面「互換。然後，**新上場的寶可夢**受到 N 點傷害」⇒ 沒有互換就沒有新上場的寶可夢，不造成傷害（同 幾何雪花｜拖出）。\n    const _swapG = canApplyEffectToTarget(state, aIdx, d.active, _pool.get(d.active.cardId), 'attack-effect', _pool);\n",
    "\n    if (!d.active) return state;\n    // v5.388：強制互換是招式效果 → 對招式效果免疫的 active（化隱/純樸…）不被換位；\n    //   但「受到 dmg」是招式傷害（化隱/純樸不擋傷害）→ 仍對原戰鬥寶可夢造成 dmg（比照「無備戰」分支）。\n    const _swapG = canApplyEffectToTarget(state, aIdx, d.active, _pool.get(d.active.cardId), 'attack-effect', _pool);\n"
   ],
   [
    "\n      const _why = _swapG.blocked ? `${_swapG.reason}（不被強制換位）` : '對手無備戰可交換';\n      return thenNotExecuted(state, aIdx, label, _why);\n    }\n",
    "\n      const _why = _swapG.blocked ? `${_swapG.reason}（不被強制換位）` : '對手無備戰可交換';\n      // v5.387：戰鬥場受的招式傷害要計弱點/抵抗 + 走傷害免疫 → 走中央 dealAttackDamageToTarget。\n      const s0 = addLog(state, `${label}：${_why}`, aIdx);\n      return dmg > 0 ? dealAttackDamageToTarget(s0, aIdx, d.active.iid, dmg, _pool, { kind: 'attack-damage', label }) : s0;\n    }\n"
   ],
   [
    "\n  const prizes = _vp.prizes;\n  if (_vp.held) state = holdBlindKoPrize(state, aIdx, _vp.base, isActive, tName);\n  const players = [...state.players] as [PlayerState, PlayerState];\n",
    "\n  const prizes = _vp.prizes;\n  if (_vp.note) state = markBlindKoNoPrize(state, _vp.note, aIdx, state.players[aIdx]?.active?.iid === target.iid);\n  const players = [...state.players] as [PlayerState, PlayerState];\n"
   ],
   [
    "\n  players[aIdx] = newP;\n  let s: GameState = addLog({ ...state, players }, `${label}：${tName} 昏厥！${_vp.held ? koPrizeLogText(0, true) : `對手待取 ${prizes} 張獎賞卡`}`, null);\n  // v3.792 Rule 10 修法：改用 addPendingPrize（移除直接派發 prizes→hand）\n",
    "\n  players[aIdx] = newP;\n  let s: GameState = addLog({ ...state, players }, `${label}：${tName} 昏厥！對手待取 ${prizes} 張獎賞卡`, null);\n  // v3.792 Rule 10 修法：改用 addPendingPrize（移除直接派發 prizes→hand）\n"
   ],
   [
    "\n    s = addLog({ ...s, players },\n      `${label}：在 ${targetCard?.name ?? '?'} 身上放 ${counters} 個傷害指示物 → 昏厥！${koPrizeLogText(prizes, _ko.held)}`, actorIdx);\n    s = addPendingPrize(s, actorIdx, prizes, pool);\n",
    "\n    s = addLog({ ...s, players },\n      `${label}：在 ${targetCard?.name ?? '?'} 身上放 ${counters} 個傷害指示物 → 昏厥！+${prizes} 張獎賞卡`, actorIdx);\n    s = addPendingPrize(s, actorIdx, prizes, pool);\n"
   ],
   [
    "\n// ── 過度放電 resolver + postFn ────────────────────────────────────────────\n// ⭐v6.771（站長 2026-12-27 判定第 13 題；Q[1407]）流程：選基本能量 → 分配給自己的【雷】寶可夢（含這隻磁怪自己、變隱龍｜同步之軀）\n//       → 全部附完，磁怪**最後**才昏厥（params.selfKoAfter 跟著視窗鏈走，見 finishSelfKoAfter）。\n\n",
    "\n// ── 過度放電 resolver + postFn ────────────────────────────────────────────\n// 流程：先自身 KO（active）→ 再 pending discard-search（BasicEnergy 任意屬性, 1-3）→\n//       resolver 選 1 隻自己雷寶可夢附上全部能量。\n\n"
   ],
   [
    "\n  //   解決 v5.501「混合屬性顯示通用『能量』、玩家看不出附哪種屬性」的問題。\n  const s = startEnergyChain(st, idx, iids, {\n    label, source: 'discard', scope: 'any-own', filterType: 'Lightning', selfKoAfter: params?.selfKoAfter as string | undefined,\n  }, pool);\n  if (!params?.selfKoAfter) return s;   // 升版前就開好的視窗：磁怪已經先昏厥\n  // 還要選目標 ⇒ 視窗帶著 selfKoAfter，分配完才昏厥；已經附完 ⇒ 現在昏厥\n  return s.pendingSelection ? s : finishSelfKoAfter(s, idx, params, pool);\n});\n/** ⭐v6.771 能量分配完之後，讓使用特性的寶可夢昏厥（過度放電）。params 沒有 selfKoAfter ⇒ 不做事。 */\nexport function finishSelfKoAfter(st: GameState, idx: 0 | 1, params: Record<string, unknown> | undefined, pool: Map<string, Card>): GameState {\n  const iid = params?.selfKoAfter;\n  return typeof iid === 'string' ? selfKOInstance(st, idx, iid, pool, String(params?.label ?? '特性')) : st;\n}\n\n",
    "\n  //   解決 v5.501「混合屬性顯示通用『能量』、玩家看不出附哪種屬性」的問題。\n  return startEnergyChain(st, idx, iids, {\n    label, source: 'discard', scope: 'any-own', filterType: 'Lightning',\n  }, pool);\n});\n\n"
   ],
   [
    "\nregR('overvolt-attach-commit', (st, _idx, _iids, _params, _pool) => st);\n\n",
    "\nregR('overvolt-attach-commit', (st, _idx, _iids, _params, _pool) => st);\n\nfunction overvoltAttackPost(label: string): AttackPostFn {\n  return (state, aIdx, pool) => {\n    const p = state.players[aIdx];\n    if (!p.active) return state;\n    // 可達鴨｜濕氣：自身 KO 類招式被消除（不 KO 自己也不找能量）\n    if (hasPsyduckDamp(state, pool)) {\n      return addLog(state, `${label}：被可達鴨的濕氣消除`, aIdx);\n    }\n    const userIid = p.active.iid;\n    // (1) 自身 KO\n    let s = selfKOInstance(state, aIdx, userIid, pool, label);\n    if (s.phase === 'game-over') return s;\n    // (2) 棄牌區基本雷能量候選\n    const cand = s.players[aIdx].discard.filter(c => {\n      const card = pool.get(c.cardId);\n      return card?.supertype === 'Energy' && card.subtype === 'Basic'; // v5.500：卡面「基本能量卡」任意屬性(雷限制只對附加目標)\n    });\n    if (cand.length === 0) return addLog(s, `${label}：棄牌區無基本能量`, aIdx);\n    // (3) 場上是否還有雷寶可夢\n    const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => !!c && fieldPokemonHasType(s, aIdx, c, pool, 'Lightning'));   // ⭐v6.702\n    if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n    // (4) pending discard-search\n    const realMax = Math.min(3, cand.length);\n    const s2 = addLog(s, `${label}：從棄牌區選 1-${realMax} 張基本能量`, aIdx);\n    return withPending(s2, {\n      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      filter: 'BasicEnergy', minCount: 1, maxCount: realMax,\n      effectKey: 'overvolt-attach-pick-target',\n      params: { label },\n    });\n  };\n}\n\n"
   ],
   [
    "\n  }\n  const s = st;\n  // (1) 棄牌區基本能量候選（gate 已擋掉沒有的情況，Q[827]）\n  const cand = s.players[aIdx].discard.filter(c => {\n",
    "\n  }\n  // (1) 自身 KO\n  let s = selfKOInstance(st, aIdx, userIid, pool, label);\n  if (s.phase === 'game-over') return s;\n  // (2) 棄牌區基本【雷】能量候選\n  const cand = s.players[aIdx].discard.filter(c => {\n"
   ],
   [
    "\n  });\n  if (cand.length === 0) return rejectAbilityUse(s, `${label}：棄牌區無基本能量`, aIdx);\n  // (2) 磁怪還在場上時選能量與目標（自己也是候選，Q[828]），附完才昏厥\n  const realMax = Math.min(3, cand.length);\n",
    "\n  });\n  if (cand.length === 0) return addLog(s, `${label}：棄牌區無基本能量`, aIdx);\n  // (3) 場上是否還有雷寶可夢（self KO 後）\n  const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => !!c && fieldPokemonHasType(s, aIdx, c, pool, 'Lightning'));   // ⭐v6.702\n  if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n  // (4) pending discard-search\n  const realMax = Math.min(3, cand.length);\n"
   ],
   [
    "\n    effectKey: 'overvolt-attach-pick-target',\n    params: { label, selfKoAfter: userIid },\n  });\n",
    "\n    effectKey: 'overvolt-attach-pick-target',\n    params: { label },\n  });\n"
   ],
   [
    "\n// 資料結構：道具 supertype='Pokemon' subtype='Other'（與 UI 'Tool' filter 對應）\nreg('珍寶配件', (st, idx) => {\n",
    "\n// 資料結構：道具 supertype='Pokemon' subtype='Other'（與 UI 'Tool' filter 對應）\nregG('珍寶配件', (st, idx) => st.players[idx].deck.length > 0);\nreg('珍寶配件', (st, idx) => {\n"
   ],
   [
    "\n// 與 能量輸送PRO 差異：本卡只搜 1 張、不需要不同屬性、log 強制公開（卡面要求「給對手看過」）\nreg('能量輸送', (st, idx, pool) => {\n",
    "\n// 與 能量輸送PRO 差異：本卡只搜 1 張、不需要不同屬性、log 強制公開（卡面要求「給對手看過」）\nregG('能量輸送', (st, idx) => st.players[idx].deck.length > 0);\nreg('能量輸送', (st, idx, pool) => {\n"
   ],
   [
    "\n// ── 能量輸送PRO（Item） ── 從牌庫選任意張數不同屬性基本能量加手牌 ──────\nreg('能量輸送PRO', (st, idx) => {\n",
    "\n// ── 能量輸送PRO（Item） ── 從牌庫選任意張數不同屬性基本能量加手牌 ──────\nregG('能量輸送PRO', (st, idx) => st.players[idx].deck.length > 0);\nreg('能量輸送PRO', (st, idx) => {\n"
   ],
   [
    "\n// ── 阿克羅瑪的執著（Supporter） ── 從牌庫選競技場卡 + 能量卡各 1 張加手牌\n// >>> v6668-selection-groups\n",
    "\n// ── 阿克羅瑪的執著（Supporter） ── 從牌庫選競技場卡 + 能量卡各 1 張加手牌\nregG('阿克羅瑪的執著', (st, idx) => st.players[idx].deck.length > 0);\n// >>> v6668-selection-groups\n"
   ],
   [
    "\n// ── 百萬噸吹風機（Item） ── 丟棄對手所有道具 + 特殊能量 + 場上競技場 ────\n// ⭐v6.771（站長 2026-12-27 判定第 33 題，取代 v6.532）：對手只剩緊張感／融合為雪的寶可夢身上有東西時也可以使用，但丟不掉\nregTrainerTargetOptions('百萬噸吹風機', 'item', (st, idx, pool) => {\n  const opp = st.players[(1 - idx) as 0 | 1];\n  // v3.20 多重轉接：getAllAttachedTools 含全部道具\n  const has = [...(opp.active ? [opp.active] : []), ...opp.bench].filter(c => getAllAttachedTools(c).length > 0\n    || c.energyAttached.some(e => pool.get(e.cardId)?.subtype === 'Special'));\n  return {\n    validIids: [...has.map(c => c.iid), ...(st.activeStadium ? ['stadium'] : [])],\n    immuneIids: has.filter(c => _gustImmuneTrainer(st, (1 - idx) as 0 | 1, c, pool)).map(c => c.iid),\n  };\n});\nregG('百萬噸吹風機', (st, idx, pool) => trainerTargets('百萬噸吹風機', st, idx, pool).validIids.length > 0);\nreg('百萬噸吹風機', (st, idx, pool) => {\n",
    "\n// ── 百萬噸吹風機（Item） ── 丟棄對手所有道具 + 特殊能量 + 場上競技場 ────\nregG('百萬噸吹風機', (st, idx, pool) => {\n  const opp = st.players[(1 - idx) as 0 | 1];\n  // ⭐v6.532：緊張感／融合為雪的寶可夢身上的道具與特殊能量不受影響（只看其他寶可夢）\n  const allOpp = [...(opp.active ? [opp.active] : []), ...opp.bench].filter(c => !_gustImmuneTrainer(st, (1 - idx) as 0 | 1, c, pool));\n  // v3.20 多重轉接：iterate 所有道具\n  const hasTool = allOpp.some(c => getAllAttachedTools(c).length > 0);\n  const hasSpecial = allOpp.some(c =>\n    c.energyAttached.some(e => pool.get(e.cardId)?.subtype === 'Special')\n  );\n  const hasStadium = !!st.activeStadium;\n  return hasTool || hasSpecial || hasStadium;\n});\nreg('百萬噸吹風機', (st, idx, pool) => {\n"
   ],
   [
    "\n// ── 8. 戰鬥鑼（Item）— 搜 1 張 [鬥] 基礎寶可夢 或 基本【鬥】能量 ───────────\nreg('戰鬥鑼', (st, idx) => {\n",
    "\n// ── 8. 戰鬥鑼（Item）— 搜 1 張 [鬥] 基礎寶可夢 或 基本【鬥】能量 ───────────\nregG('戰鬥鑼', (st, idx) => st.players[idx].deck.length > 0);\nreg('戰鬥鑼', (st, idx) => {\n"
   ],
   [
    "\n// 「擁有規則」= ex / VMAX / VSTAR / TAG TEAM 等。MVP 以 subtype==='ex' 或 name 尾 ex/EX 判定。\nreg('寶可平板', (st, idx) => {\n",
    "\n// 「擁有規則」= ex / VMAX / VSTAR / TAG TEAM 等。MVP 以 subtype==='ex' 或 name 尾 ex/EX 判定。\nregG('寶可平板', (st, idx) => st.players[idx].deck.length > 0);\nreg('寶可平板', (st, idx) => {\n"
   ],
   [
    "\n//   可以使用物品卡『改造之錘』將斧牙龍身上附加的『夜光能量』丟棄嗎？」「不可以。」\n//   ⭐v6.771（站長 2026-12-27 判定第 33 題）：那條 Q&A 只說「丟不掉」⇒ 免疫的寶可夢可以選、丟不掉；只剩牠們時也可以使用。\nregTrainerTargets('改造之錘', 'item', 'field', (pk, pool) => pk.energyAttached.some(e => {\n  const c = pool.get(e.cardId);\n  return c?.supertype === 'Energy' && c.subtype === 'Special';\n}));\nregG('改造之錘', (st, idx, pool) => trainerTargets('改造之錘', st, idx, pool).validIids.length > 0);\nreg('改造之錘', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('改造之錘', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '改造之錘：對手場上沒有特殊能量', idx);\n  const s = addLog(st, '改造之錘：選 1 隻對手附有特殊能量的寶可夢丟棄 1 張特殊能量', idx);\n",
    "\n//   可以使用物品卡『改造之錘』將斧牙龍身上附加的『夜光能量』丟棄嗎？」「不可以。」\n//   ⇒ 候選排除「不受對手物品卡效果影響」的寶可夢（緊張感／融合為雪，中央 isImmuneToOppTrainer，含特性消除）。\nfunction reformHammerCands(st: GameState, idx: number, pool: Map<string, Card>): CardInstance[] {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  const all = [...(dp.active ? [dp.active] : []), ...dp.bench];\n  return all.filter(pk => !_gustImmuneTrainer(st, dIdx, pk, pool) && pk.energyAttached.some(e => {\n    const c = pool.get(e.cardId);\n    return c?.supertype === 'Energy' && c.subtype === 'Special';\n  }));\n}\nregG('改造之錘', (st, idx, pool) => reformHammerCands(st, idx, pool).length > 0);\nreg('改造之錘', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const cand = reformHammerCands(st, idx, pool);\n  if (cand.length === 0) return addLog(st, '改造之錘：對手場上沒有特殊能量', idx);\n  const s = addLog(st, '改造之錘：選 1 隻對手附有特殊能量的寶可夢丟棄 1 張特殊能量', idx);\n"
   ],
   [
    "\n    effectKey: 'reform-hammer-discard',\n    params: { includeActive: true, ...trainerTargetParams('改造之錘', t) },\n  });\n",
    "\n    effectKey: 'reform-hammer-discard',\n    params: { includeActive: true, validIids: cand.map(c => c.iid) },\n  });\n"
   ],
   [
    "\n  if (!target) return st;\n  // ⭐v6.771：盤面重算；不受對手物品卡效果影響的寶可夢（緊張感／融合為雪）⇒ 丟不掉\n  const _imm = immuneTargetPick(st, idx, iids, trainerTargetParams('改造之錘', trainerTargets('改造之錘', st, idx, pool)), pool, '改造之錘', '特殊能量不會被丟棄');\n  if (_imm) return _imm;\n  // 列出該寶可夢身上所有「特殊能量」的 iid（一隻可能附多種不同特殊能量）\n",
    "\n  if (!target) return st;\n  // ⭐v6.528：不受對手物品卡效果影響的寶可夢（緊張感／融合為雪）不可以是目標\n  if (_gustImmuneTrainer(st, dIdx, target, pool)) return addLog(st, `改造之錘：${pool.get(target.cardId)?.name ?? '?'} 不受對手物品卡的效果影響`, idx);\n  // 列出該寶可夢身上所有「特殊能量」的 iid（一隻可能附多種不同特殊能量）\n"
   ],
   [
    "\n//      下方 koharu-phase1～3（舊的三段鏈）只保留給部署當下還停在舊 pending 的對局。\n// >>> v6668-selection-groups\n",
    "\n//      下方 koharu-phase1～3（舊的三段鏈）只保留給部署當下還停在舊 pending 的對局。\nregG('小光', (st, idx) => st.players[idx].deck.length > 0);\n// >>> v6668-selection-groups\n"
   ],
   [
    "\n// 卡面：從你的牌庫搜尋 1 張進化寶可夢 + 1 張能量卡，展示後加進手牌並重洗牌庫。\n// >>> v6668-selection-groups\n",
    "\n// 卡面：從你的牌庫搜尋 1 張進化寶可夢 + 1 張能量卡，展示後加進手牌並重洗牌庫。\nregG('鬥子', (st, idx) => st.players[idx].deck.length > 0);\n// >>> v6668-selection-groups\n"
   ],
   [
    "\n// ---- 火箭隊的接收器（Item）- 搜「火箭隊」Supporter 加手牌 ------------------\nreg('火箭隊的接收器', (st, idx) => {\n",
    "\n// ---- 火箭隊的接收器（Item）- 搜「火箭隊」Supporter 加手牌 ------------------\nregG('火箭隊的接收器', (st, idx) => st.players[idx].deck.length > 0);\nreg('火箭隊的接收器', (st, idx) => {\n"
   ],
   [
    "\nregG('火箭隊的雅典娜', (st, idx, pool) => {\n  const p = st.players[idx];\n  const field = [...(p.active ? [p.active] : []), ...p.bench];\n  const allRocket = field.length > 0 && field.every(c => isRocketTeamPokemonCard(pool.get(c.cardId)));\n",
    "\nregG('火箭隊的雅典娜', (st, idx, pool) => {\n  const p = st.players[idx];\n  if (p.deck.length === 0) return false;\n  const field = [...(p.active ? [p.active] : []), ...p.bench];\n  const allRocket = field.length > 0 && field.every(c => isRocketTeamPokemonCard(pool.get(c.cardId)));\n"
   ],
   [
    "\n//   所以這裡不需要對這張卡做任何特例。\nreg('火箭隊的蘭斯', (st, idx) => {\n",
    "\n//   所以這裡不需要對這張卡做任何特例。\nregG('火箭隊的蘭斯', (st, idx) => st.players[idx].deck.length > 0);\nreg('火箭隊的蘭斯', (st, idx) => {\n"
   ],
   [
    "\n//   - 若條件不齊（如戰鬥位非火箭隊 / 備戰沒有火箭隊）→ 跳過自換步驟直接進對方換。\nregTrainerTargets('火箭隊的坂木', 'supporter', 'bench');   // ⭐v6.771 對手互換的目標（免疫的可以選、選了不換）\nregG('火箭隊的坂木', (st, idx, pool) => {\n  const p = st.players[idx];\n  // v5.483 官方 Q&A：自己戰鬥場與備戰區都要有「火箭隊的寶可夢」才能使出（卡面第一句自換是必須效果，\n  //   無火箭隊寶可夢可換則不能使出）。\n  // ⭐v6.771（站長 2026-12-27 判定第 14 題；手冊 E-20）：對手沒有備戰 ⇒「然後」做不到，仍可只換自己的\n  const activeIsRocket = !!p.active && isRocketTeamPokemonCard(pool.get(p.active.cardId));\n  const benchHasRocket = p.bench.some(c => isRocketTeamPokemonCard(pool.get(c.cardId)));\n  return activeIsRocket && benchHasRocket;\n});\n",
    "\n//   - 若條件不齊（如戰鬥位非火箭隊 / 備戰沒有火箭隊）→ 跳過自換步驟直接進對方換。\nregG('火箭隊的坂木', (st, idx, pool) => {\n  const p = st.players[idx];\n  const opp = st.players[(1 - idx) as 0 | 1];\n  // v5.483 官方 Q&A：自己戰鬥場與備戰區都要有「火箭隊的寶可夢」才能使出（卡面第一句自換是必須效果，\n  //   無火箭隊寶可夢可換則不能使出）；加上對手要有備戰才能進行對手互換。\n  const activeIsRocket = !!p.active && isRocketTeamPokemonCard(pool.get(p.active.cardId));\n  const benchHasRocket = p.bench.some(c => isRocketTeamPokemonCard(pool.get(c.cardId)));\n  return activeIsRocket && benchHasRocket && opp.bench.length > 0;\n});\n"
   ],
   [
    "\n  st = addLog(st, '火箭隊的坂木：自方無可互換的火箭隊寶可夢，略過自換', idx);\n  return sakakiOppSwap(st, idx, pool);\n});\n/** 坂木後半「然後，選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換」（⭐v6.771 兩處共用一份） */\nfunction sakakiOppSwap(st: GameState, idx: 0 | 1, pool: Map<string, Card>, src?: 'copied-effect' | 'from-hand'): GameState {\n  const t = trainerTargets('火箭隊的坂木', st, idx, pool, src);\n  // 對手沒有備戰 ⇒ 做到這裡為止；自己剛換上場的特性由呼叫端問\n  if (t.validIids.length === 0) return addLog(st, '火箭隊的坂木：對手沒有備戰寶可夢，不互換', idx);\n  return withPending(st, {\n    type: 'opp-bench-choose',\n    actorIdx: idx, sourcePlayerIdx: (1 - idx) as 0 | 1,\n    minCount: 1, maxCount: 1,\n    effectKey: 'gust-opp', params: trainerTargetParams('火箭隊的坂木', t),\n  });\n}\nregR('sakaki-self-swap', (st, idx, iids, _params, pool) => {\n",
    "\n  st = addLog(st, '火箭隊的坂木：自方無可互換的火箭隊寶可夢，略過自換', idx);\n  {\n    // v5.700：supporter 強制換位 → 過濾化石/緊張感/融合為雪/廣域堡壘 免疫的對手備戰。\n    const _oppIdx = (1 - idx) as 0 | 1;\n    const _valid = st.players[_oppIdx].bench.filter(b => !_gustImmuneSupporter(st, _oppIdx, b, pool)).map(b => b.iid);\n    if (_valid.length === 0) return addLog(st, '火箭隊的坂木：對手備戰沒有可呼叫的寶可夢（化石/緊張感/融合為雪/廣域堡壘 免疫）', idx);\n    return withPending(st, {\n      type: 'opp-bench-choose',\n      actorIdx: idx, sourcePlayerIdx: _oppIdx,\n      minCount: 1, maxCount: 1,\n      effectKey: 'gust-opp', params: { validIids: _valid },\n    });\n  }\n});\nregR('sakaki-self-swap', (st, idx, iids, _params, pool) => {\n"
   ],
   [
    "\n  void _sakLeft;\n  // 再換對手的；自己換上場的特性以上場當下判斷、「然後」做完再問（v6.771）\n  return promptPromoteAfterThen(sakakiOppSwap(st, idx, pool, _suppSrc), idx, pool);\n});\n\n// ⭐v6.771：'self-swap-active-bench' 併入 items_misc 的 do-switch（自我互換唯一 resolver）。\n\n",
    "\n  void _sakLeft;\n  // 再強迫對方換\n  {\n    // v5.700：supporter 強制換位 → 過濾化石/緊張感/融合為雪/廣域堡壘 免疫的對手備戰。\n    const _oppIdx = (1 - idx) as 0 | 1;\n    const _valid = st.players[_oppIdx].bench.filter(b => !_gustImmuneSupporter(st, _oppIdx, b, pool, _suppSrc)).map(b => b.iid);\n    if (_valid.length === 0) return addLog(st, '火箭隊的坂木：對手備戰沒有可呼叫的寶可夢（化石/緊張感/融合為雪/廣域堡壘 免疫）', idx);\n    return withPending(st, {\n      type: 'opp-bench-choose',\n      actorIdx: idx, sourcePlayerIdx: _oppIdx,\n      minCount: 1, maxCount: 1,\n      effectKey: 'gust-opp', params: { validIids: _valid },\n    });\n  }\n});\n\n// v5.525：自身戰鬥↔備戰互換共用 resolver（敏捷蟲|褪殼猛毒 / 狡兔三窟 等 5 張卡的 effectKey）。\n//   先前完全沒註冊 → 玩家選了備戰寶可夢卻不互換（褪殼猛毒玩家回報）。鏡射 sakaki-self-swap：\n//   outgoing(戰鬥→備戰)走 clearActiveEffects 全清；incoming(備戰→戰鬥)只設 movedToActiveThisTurn、不清狀態(保留奔流之心等 buff)。\nregR('self-swap-active-bench', (st, idx, iids, _params, pool) => {\n  const pickIid = iids[0];\n  if (!pickIid) return st;  // 可不選(在 OPTIONAL_SELECTION_EFFECT_KEYS)：未選→不互換\n  const p = st.players[idx];\n  if (!p.active) return st;\n  const benchPick = p.bench.find(c => c.iid === pickIid);\n  if (!benchPick) return st;\n  const aName = pool.get(p.active.cardId)?.name ?? '?';\n  const bName = pool.get(benchPick.cardId)?.name ?? '?';\n  let s2 = addLog(st, `${aName}（戰鬥）↔ ${bName}（備戰）互換`, idx);\n  const _leftPoke = p.active;\n  let _res = updatePlayer(s2, idx, pl => {\n    if (!pl.active) return pl;\n    const newActive = { ...benchPick, movedToActiveThisTurn: true };\n    const cleared = clearActiveEffects(pl.active);  // 戰鬥→備戰：全清狀態(含本回合 buff)\n    const newBench = pl.bench.map(c => c.iid === pickIid ? cleared : c);\n    return { ...pl, active: newActive, bench: newBench };\n  });\n  // v5.852：自身戰鬥→備戰的觸發改由 applyActionImpl 中央偵測統一處理。\n  void _leftPoke;\n  return _res;\n});\n\n"
   ],
   [
    "\n// ---- 火箭隊的拉姆達（Supporter）- 搜任意 1 張訓練家加手牌 -------------------\nreg('火箭隊的拉姆達', (st, idx, pool) => {\n",
    "\n// ---- 火箭隊的拉姆達（Supporter）- 搜任意 1 張訓練家加手牌 -------------------\nregG('火箭隊的拉姆達', (st, idx) => st.players[idx].deck.length > 0);\nreg('火箭隊的拉姆達', (st, idx, pool) => {\n"
   ],
   [
    "\n// 機制與 米立龍｜集客 幾乎一樣，只是 top 6 → top 7。\nreg('寶可裝置3.0', (st, idx) => {\n",
    "\n// 機制與 米立龍｜集客 幾乎一樣，只是 top 6 → top 7。\nregG('寶可裝置3.0', (st, idx) => st.players[idx].deck.length > 0);\nreg('寶可裝置3.0', (st, idx) => {\n"
   ],
   [
    "\n// ---- 太晶珠（Item）- 從牌庫搜 1 張「太晶」寶可夢加手牌 -----------------------\nreg('太晶珠', (st, idx, pool) => {\n",
    "\n// ---- 太晶珠（Item）- 從牌庫搜 1 張「太晶」寶可夢加手牌 -----------------------\nregG('太晶珠', (st, idx) => st.players[idx].deck.length > 0);\nreg('太晶珠', (st, idx, pool) => {\n"
   ],
   [
    "\n// 機制類似 米立龍｜集客（Supporter:TOP6）：peek top N → pick up to 2 → 剩下回底重洗。\nreg('捕蟲組合', (st, idx) => {\n",
    "\n// 機制類似 米立龍｜集客（Supporter:TOP6）：peek top N → pick up to 2 → 剩下回底重洗。\nregG('捕蟲組合', (st, idx) => st.players[idx].deck.length > 0);\nreg('捕蟲組合', (st, idx) => {\n"
   ],
   [
    "\nexport { isAllPowerSoulBlocked } from './usable-gates';\nimport { abilityDeckUsable } from './usable-gates';   // ⭐v6.771\n\n",
    "\nexport { isAllPowerSoulBlocked } from './usable-gates';\n\n"
   ],
   [
    "\n]);\n\n// >>> v6771-ko-energy-order\n/**\n * ⭐⭐v6.771（站長 2026-12-27 判定第 16 題；官方 Q&A 託付願望 × 學習裝置：自己的兩個「昏厥時」效果由持有人選順序）\n *   會動「昏厥寶可夢身上能量」的昏厥時效果：沉重接力棒、光子纜線（各選幾張）、潛者捕捉（全部放回手牌）。\n *   ・潛者捕捉一次拿走全部 ⇒ 與另一個效果搶同一批能量時，先後會改變結果 ⇒ 問持有人（順序視窗同 v6.637）。\n *   ・只有「各選幾張」的效果同時發動 ⇒ 哪個先選都能得到同樣的結果 ⇒ 不問，後面那個浮上來時重算候選。\n *   ・希望護身符、牽絆披帶、最後鎖鏈（牌庫）、沙之羽擊（對手牌庫）、炸裂針／死亡宣告（攻擊方）與能量無關 ⇒ 不問。\n */\nconst KO_ENERGY_CLAIMS: Record<string, string> = {\n  'heavy-baton-pick-energies': '寶可夢道具「沉重接力棒」',\n  'photon-code-pick-energy': '特性「光子纜線」',\n  'diver-catch-confirm': '特性「潛者捕捉」',\n};\nexport const KO_ENERGY_ORDER = 'v6771-ko-energy-order';\nfunction koEnergyClaimIids(sel: PendingSelection | null | undefined): string[] {\n  if (!sel || !KO_ENERGY_CLAIMS[sel.effectKey]) return [];\n  if (sel.effectKey !== 'diver-catch-confirm') return (sel.params?.validIids as string[] | undefined) ?? [];\n  return ((sel.params?.heldEnergy as CardInstance[] | undefined) ?? []).map(e => e.iid);   // 已排過順序的（heldIids）不再問\n}\n/** engine.applyActionImpl 尾段（潛者捕捉的視窗排好之後）呼叫：把搶同一批能量的兩個視窗換成一個順序視窗。 */\nexport function arrangeKoEnergyOrder(state: GameState): GameState {\n  if (!state.pendingSelection || state.phase !== 'playing') return state;\n  const all = [state.pendingSelection, ...(state.pendingChainQueue ?? [])];\n  for (const diver of all) {\n    if (diver.effectKey !== 'diver-catch-confirm') continue;\n    const ids = koEnergyClaimIids(diver);\n    const other = all.find(x => x !== diver && x.actorIdx === diver.actorIdx && koEnergyClaimIids(x).some(i => ids.includes(i)));\n    if (!other) continue;\n    const owner = diver.actorIdx;\n    // 潛者捕捉暫扣的能量放進棄牌區，之後兩個效果都從那裡拿 ⇒ 先處理的拿走之後，剩下的才給後面的\n    const held = diver.params!.heldEnergy as CardInstance[];\n    const later: PendingSelection = { ...diver, params: { label: '潛者捕捉', koName: diver.params!.koName, heldIids: ids, options: diver.params!.options } };\n    const s = updatePlayer(state, owner, p => ({ ...p, discard: [...p.discard, ...held] }));\n    const ask: PendingSelection = {\n      type: 'modal-choice', actorIdx: owner, sourcePlayerIdx: owner, minCount: 1, maxCount: 1,\n      effectKey: KO_ENERGY_ORDER,\n      params: { label: `${diver.params!.koName}昏厥時：先處理哪一項？`,\n        options: [other, diver].map(x => ({ id: x.effectKey, text: `先處理${KO_ENERGY_CLAIMS[x.effectKey]}` })),\n        entries: [other, later] },\n    };\n    const [first, ...rest] = all.flatMap(x => (x === diver ? [] : x === other ? [ask] : [x]));\n    return { ...s, pendingSelection: first, pendingChainQueue: rest.length ? rest : undefined };\n  }\n  return state;\n}\nregR(KO_ENERGY_ORDER, (state, idx, iids, params) => {\n  const entries = (params?.entries as PendingSelection[] | undefined) ?? [];\n  const first = entries.find(e => e.effectKey === iids[0]) ?? entries[0];\n  if (!first) return state;\n  const rest = entries.filter(e => e !== first);\n  return { ...addLog(state, `持有者選擇先處理${KO_ENERGY_CLAIMS[first.effectKey]}`, idx),\n    pendingSelection: first, pendingChainQueue: [...rest, ...(state.pendingChainQueue ?? [])] };\n});\nPENDING_REFRESH_ON_POP.set('diver-catch-confirm', (state, sel) => {\n  if (!Array.isArray(sel.params?.heldIids)) return { state, sel };\n  const here = new Set(state.players[sel.actorIdx].discard.map(c => c.iid));\n  const left = (sel.params.heldIids as string[]).filter(i => here.has(i));\n  if (left.length === 0) return { state: addLog(state, '「潛者捕捉」：已沒有可放回手牌的「基本【水】能量」，效果結束', sel.actorIdx), sel: null };\n  return { state, sel: { ...sel, params: { ...sel.params, heldIids: left, options: [\n    { id: 'yes', text: `是（${left.length} 張「基本【水】能量」放回手牌）` }, { id: 'no', text: '否（一併進棄牌區）' }] } } };\n});\nPENDING_REFRESH_ON_POP.set('photon-code-pick-energy', (state, sel) => {\n  const left = koEnergyStillInDiscard(state, sel);\n  if (left.length === 0) return { state: addLog(state, '光子纜線：已沒有可改附的基本【雷】能量，效果結束', sel.actorIdx), sel: null };\n  return { state, sel: { ...sel, params: { ...sel.params, validIids: left } } };\n});\n// <<< v6771-ko-energy-order\n\n",
    "\n]);\n\n"
   ],
   [
    "\n\n// >>> v6771-on-damaged-touch\n/**\n * ⭐⭐v6.771（站長 2026-12-27 判定第 15 題）「受到傷害時」的效果各自動到什麼，engine.onDamagedConflict 依它判斷先後會不會改變結果。\n *   ⚠ 新增 TOOL_ON_DAMAGED／SPECIAL_ENERGY_ON_DAMAGED／PASSIVE_RETALIATION／PASSIVE_ON_DAMAGED 時一定要在這裡分類（test-v6771-a 逐一核對）。\n */\nexport type OnDamagedTouch = 'attackerEnergy' | 'attackerStatus' | 'ownDraw' | 'ownDeckSearch' | 'counters';\nexport const ON_DAMAGED_TOUCH: Record<string, OnDamagedTouch> = {\n  手持循環扇: 'attackerEnergy', 甲殼刺: 'attackerEnergy',\n  火箭隊的催眠裝置: 'attackerStatus', 毒刺: 'attackerStatus', 灼熱之軀: 'attackerStatus',\n  幸運頭盔: 'ownDraw', 逆境保險: 'ownDraw',\n  警備濁霧: 'ownDeckSearch',\n  凸凸頭盔: 'counters', 奢華炸彈: 'counters', 豪邁炸彈: 'counters', 扣殺能量: 'counters',\n  反擊: 'counters', 尖刺盔甲: 'counters', 反擊雞冠: 'counters', 自動用武: 'counters', 反擊針: 'counters', 快掃拳返: 'counters',\n  怨恨旋渦: 'counters', 群聚反擊: 'counters',\n};\n// <<< v6771-on-damaged-touch\n// ⭐v6.771 甲殼刺排在別的視窗後面（招式自己的視窗、手持循環扇）⇒ 浮上來時能量可能已經沒了：沒有能量可選就不開視窗\nPENDING_REFRESH_ON_POP.set('spike-shell-discard', (state, sel) => {\n  const p = state.players[sel.sourcePlayerIdx as 0 | 1];\n  const t = [p.active, ...p.bench].find(c => c?.iid === sel.params?.targetIid);\n  if (t && t.energyAttached.length > 0) return { state, sel };\n  return { state: addLog(state, '甲殼刺：使用招式的寶可夢身上已沒有能量可丟棄，效果結束', sel.actorIdx), sel: null };\n});\n\n/** 被招式 KO 時，若攻擊者符合 predicate 則對手獎賞 0 */\n",
    "\n\n/** 被招式 KO 時，若攻擊者符合 predicate 則對手獎賞 0 */\n"
   ],
   [
    "\n  if (p.bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return true;\n});\n",
    "\n  if (p.bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return p.deck.length > 0;\n});\n"
   ],
   [
    "\n// v2.226 加 regG：牌庫為空時不可打出\nreg('阿響的冒險', (st, idx, pool) => {\n",
    "\n// v2.226 加 regG：牌庫為空時不可打出\nregG('阿響的冒險', (st, idx) => st.players[idx].deck.length > 0);\nreg('阿響的冒險', (st, idx, pool) => {\n"
   ],
   [
    "\n  if (st.players[idx].hand.length < 4) return false;\n  return true;\n",
    "\n  if (st.players[idx].hand.length < 4) return false;\n  if (st.players[idx].deck.length === 0) return false;\n  return true;\n"
   ],
   [
    "\n  }\n  return thenNotExecuted(state, aIdx, '駭客攻擊', '自己沒有手牌可以丟棄');   // ⭐v6.771 對手也不丟（手冊 E-20）\n});\n",
    "\n  }\n  // 攻擊方手牌空 → 直接跳到對手\n  if (op.hand.length > 0) {\n    const s = addLog(state, '駭客攻擊：對手選 1 張自己手牌丟棄', aIdx);\n    return withPending(s, {\n      type: 'hand-discard',\n      actorIdx: dIdx, sourcePlayerIdx: dIdx,\n      minCount: 1, maxCount: 1,\n      effectKey: 'hack-attack-opp-only',\n    });\n  }\n  return state;\n});\n"
   ],
   [
    "\n// ── 洛拍棒（Item）— 牌庫上方 4 張看，挑任意數量支援者加手 + 剩餘洗回 ────────\nreg('洛拍棒', (st, idx) => {\n",
    "\n// ── 洛拍棒（Item）— 牌庫上方 4 張看，挑任意數量支援者加手 + 剩餘洗回 ────────\nregG('洛拍棒', (st, idx) => {\n  return st.players[idx].deck.length > 0;\n});\nreg('洛拍棒', (st, idx) => {\n"
   ],
   [
    "\n// 開第 2 個 modal 讓玩家選第 2 張或結束。\n// ⭐v6.771（站長 2026-12-27 判定第 33 題）：對手緊張感／融合為雪的寶可夢身上的道具可以選、丟不掉（自己的寶可夢不受限，卡面是「對手從手牌使出」）\nregTrainerTargetOptions('道具拆除器', 'item', (st, idx, pool) => {\n  const validIids: string[] = [], immuneIids: string[] = [];\n  for (const side of [0, 1] as const) {\n    const p = st.players[side];\n    for (const inst of [...(p.active ? [p.active] : []), ...p.bench]) {\n      // v3.20 多重轉接：iterate 所有道具\n      const ids = getAllAttachedTools(inst).map(t => `${side}:${inst.iid}:${t.iid}`);\n      validIids.push(...ids);\n      if (side !== idx && ids.length > 0 && immuneToOppTrainerKind(st, idx, inst, pool, 'item')) immuneIids.push(...ids);\n    }\n  }\n  return { validIids, immuneIids };\n});\nregG('道具拆除器', (st, idx, pool) => trainerTargets('道具拆除器', st, idx, pool).validIids.length > 0);\nfunction buildToolRemoverOptions(st: GameState, pool: Map<string, Card>, immuneIids: readonly string[]) {\n  // v5.191：每個 opt 加 inspectIid + inspectPlayerIdx，讓 UI 渲染放大鏡按鈕\n",
    "\n// 開第 2 個 modal 讓玩家選第 2 張或結束。\nregG('道具拆除器', (st) => {\n  const allTools: string[] = [];\n  for (const idx of [0, 1] as const) {\n    const p = st.players[idx];\n    // v3.20 多重轉接：iterate 所有道具\n    for (const t of getAllAttachedTools(p.active)) allTools.push(t.iid);\n    for (const b of p.bench) for (const t of getAllAttachedTools(b)) allTools.push(t.iid);\n  }\n  return allTools.length > 0;\n});\nfunction buildToolRemoverOptions(st: GameState, pool: Map<string, Card>) {\n  // v5.191：每個 opt 加 inspectIid + inspectPlayerIdx，讓 UI 渲染放大鏡按鈕\n"
   ],
   [
    "\n          id: `${idx}:${inst.iid}:${t.iid}`,\n          text: `🔧 ${sideLabel} ${pos} ${ownerName} 的「${toolName}」${immuneIids.includes(`${idx}:${inst.iid}:${t.iid}`) ? '（🛡 不受影響）' : ''}`,   // ⭐v6.771\n          inspectIid: inst.iid,\n",
    "\n          id: `${idx}:${inst.iid}:${t.iid}`,\n          text: `🔧 ${sideLabel} ${pos} ${ownerName} 的「${toolName}」`,\n          inspectIid: inst.iid,\n"
   ],
   [
    "\nreg('道具拆除器', (st, idx, pool) => {\n  const { immuneIids } = trainerTargets('道具拆除器', st, idx, pool);\n  const opts = buildToolRemoverOptions(st, pool, immuneIids);\n  if (opts.length === 0) return addLog(st, '道具拆除器：場上沒有道具卡可丟棄', idx);\n",
    "\nreg('道具拆除器', (st, idx, pool) => {\n  const opts = buildToolRemoverOptions(st, pool);\n  if (opts.length === 0) return addLog(st, '道具拆除器：場上沒有道具卡可丟棄', idx);\n"
   ],
   [
    "\n    //   2 → 第 1 張 pick 完 picksLeft=1 → 開第 2 個 modal → 第 2 張 pick 完 0 結束\n    params: { label: '道具拆除器（第 1 張，最多 2 張）', options: opts, picksLeft: 2, immuneIids },\n  });\n",
    "\n    //   2 → 第 1 張 pick 完 picksLeft=1 → 開第 2 個 modal → 第 2 張 pick 完 0 結束\n    params: { label: '道具拆除器（第 1 張，最多 2 張）', options: opts, picksLeft: 2 },\n  });\n"
   ],
   [
    "\n  };\n  // ⭐v6.771：選到不受對手物品卡影響的寶可夢身上的道具 ⇒ 丟不掉（算選過 1 張）\n  const _immT = trainerTargets('道具拆除器', s, aIdx, pool).immuneIids.includes(choice);\n  if (_immT) {\n    const host = [pp.active, ...pp.bench].find(c => c?.iid === targetIid);\n    s = addLog(s, `道具拆除器：${pool.get(host?.cardId ?? '')?.name ?? '?'} 不受對手物品卡的效果影響，道具不會被丟棄`, aIdx);\n  } else {\n    if (pp.active?.iid === targetIid) {\n      ownerName = pool.get(pp.active.cardId)?.name ?? '?';\n      pp.active = removeFromInst(pp.active);\n    } else {\n      const bIdx = pp.bench.findIndex(b => b.iid === targetIid);\n      if (bIdx >= 0) {\n        ownerName = pool.get(pp.bench[bIdx].cardId)?.name ?? '?';\n        pp.bench = [...pp.bench];\n        pp.bench[bIdx] = removeFromInst(pp.bench[bIdx]);\n      }\n    }\n    if (!removedTool) return addLog(s, '道具拆除器：找不到目標道具', aIdx);\n    pp.discard = [...pp.discard, removedTool];\n    players[pIdx] = pp;\n    s = { ...s, players };\n    const tname = pool.get(removedTool.cardId)?.name ?? '?';\n    s = addLog(s, `道具拆除器：丟棄 ${ownerName} 身上的「${tname}」`, aIdx);\n  }\n\n",
    "\n  };\n  if (pp.active?.iid === targetIid) {\n    ownerName = pool.get(pp.active.cardId)?.name ?? '?';\n    pp.active = removeFromInst(pp.active);\n  } else {\n    const bIdx = pp.bench.findIndex(b => b.iid === targetIid);\n    if (bIdx >= 0) {\n      ownerName = pool.get(pp.bench[bIdx].cardId)?.name ?? '?';\n      pp.bench = [...pp.bench];\n      pp.bench[bIdx] = removeFromInst(pp.bench[bIdx]);\n    }\n  }\n  if (!removedTool) return addLog(s, '道具拆除器：找不到目標道具', aIdx);\n  pp.discard = [...pp.discard, removedTool];\n  players[pIdx] = pp;\n  s = { ...s, players };\n  const tname = pool.get(removedTool.cardId)?.name ?? '?';\n  s = addLog(s, `道具拆除器：丟棄 ${ownerName} 身上的「${tname}」`, aIdx);\n\n"
   ],
   [
    "\n  if (picksLeft >= 1) {\n    const _imm2 = trainerTargets('道具拆除器', s, aIdx, pool).immuneIids;\n    const opts2 = buildToolRemoverOptions(s, pool, _imm2).filter(o => !(_immT && o.id === choice));   // 剛選過、丟不掉的那張不再列\n    if (opts2.length > 0) {\n",
    "\n  if (picksLeft >= 1) {\n    const opts2 = buildToolRemoverOptions(s, pool);\n    if (opts2.length > 0) {\n"
   ],
   [
    "\n        effectKey: 'tool-remover-pick',\n        params: { label: '道具拆除器（第 2 張）', options: opts2, picksLeft: 0, immuneIids: _imm2 },\n      });\n",
    "\n        effectKey: 'tool-remover-pick',\n        params: { label: '道具拆除器（第 2 張）', options: opts2, picksLeft: 0 },\n      });\n"
   ],
   [
    "\n]);\n\n// >>> v6771-retreat-to-bench-ready\n/** ⭐v6.771「從戰鬥場回到備戰區時，可使用1次」此刻有沒有事可做（做不到就不詢問；engine 兩個詢問點共用這一份） */\nexport function retreatToBenchAbilityReady(state: GameState, idx: 0 | 1, abilityName: string, pool: Map<string, Card>): boolean {\n  if (!abilityDeckUsable(state, idx, abilityName)) return false;   // 全能變身：牌庫 0 張（判定第 6 題）\n  if (abilityName === '返回重載') return state.players[idx].hand.some(c => isBasicEnergyOfType(pool.get(c.cardId), 'Water'));   // 手牌沒有符合的牌（第 ⑤ 題）\n  return true;\n}\n// <<< v6771-retreat-to-bench-ready\n\n",
    "\n]);\n\n"
   ],
   [
    "\n\n    if (!abilityDeckUsable(state, aIdx, ab.name)) continue;   // ⭐v6.771 牌庫 0 張 ⇒ 不能使用 ⇒ 不詢問（usable-gates，與按鈕同一份）\n\n    const isPlay = ON_PLAY_FROM_HAND_ABILITIES.has(ab.name);\n",
    "\n\n    const isPlay = ON_PLAY_FROM_HAND_ABILITIES.has(ab.name);\n"
   ],
   [
    "\n      if (ab.name === '悉心治癒' && !canHealOrCureActive(state, aIdx)) continue;\n      if (coinAbilityHeadsHasTarget(state, aIdx, inst, ab.name, pool) === false) continue;   // ⭐v6.494 站長裁定 4\n",
    "\n      if (ab.name === '悉心治癒' && !canHealOrCureActive(state, aIdx)) continue;\n      if (ab.name === '突然削退') {\n        const oppIdx = (1 - aIdx) as 0 | 1;\n        if (state.players[oppIdx].deck.length === 0) continue; // 對手牌庫空 → 確實無法丟\n      }\n      if (coinAbilityHeadsHasTarget(state, aIdx, inst, ab.name, pool) === false) continue;   // ⭐v6.494 站長裁定 4\n"
   ],
   [
    "\n      effectKey: 'sacred-ash-discard-to-deck',\n      params: { label, validIids: cand.map(c => c.iid), allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0\n    });\n",
    "\n      effectKey: 'sacred-ash-discard-to-deck',\n      params: { label, validIids: cand.map(c => c.iid) },\n    });\n"
   ],
   [
    "\n      effectKey: 'bench-from-discard-samename',\n      params: { validIids: cand.map(c => c.iid), targetName: targetDesc, label, allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0\n    });\n",
    "\n      effectKey: 'bench-from-discard-samename',\n      params: { validIids: cand.map(c => c.iid), targetName: targetDesc, label },\n    });\n"
   ]
  ]
 },
 "src/lib/game/effects/_shared.ts": {
  "marker": "\nimport { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';\nimport { isAllPowerSoulBlocked, trainerDeckUsable } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）\nimport { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\n",
  "pairs": [
   [
    "\nimport { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';\nimport { isAllPowerSoulBlocked, trainerDeckUsable } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）\nimport { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\n",
    "\nimport { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';\nimport { isAllPowerSoulBlocked } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）\nimport { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\n"
   ],
   [
    "\n  const [src, ...restSrc] = state.pendingCopyAttackSources ?? [];\n  const copiedPost = getAttackPost(key);\n  // 這一層沒有註冊 POST ⇒ 鏈就到此為止（剩下的層級沒有回放路徑，整條清掉）\n",
    "\n  const [src, ...restSrc] = state.pendingCopyAttackSources ?? [];\n  const copiedPost = ATTACK_POST.get(key);\n  // 這一層沒有註冊 POST ⇒ 鏈就到此為止（剩下的層級沒有回放路徑，整條清掉）\n"
   ],
   [
    "\nexport function regPost(key: string, fn: AttackPostFn) { ATTACK_POST.set(key, fn); }\n// >>> v6771-bench-full-attack\n/**\n * v5.010：bench-fill 招式名清單（⭐v6.771 從 engine.ts 搬來）。\n *   ⭐v6.771（站長 2026-12-27 判定第 19 題；Q[556]、Q[324]、Q[938]、手冊 C-11）：備戰滿時**可以宣告**，但不看牌庫、不放置，招式就結束。\n *   含「呼朋引伴」(31+ 張卡共用同名招式 — 毒電嬰/大嘴娃/火狐狸/伊布/花舞鳥/巨翅飛魚/\n *   電飛鼠/小山豬/N的迷你冰/波波/袋獸/呆火駝/燭光靈/向尾喵/粉蝶蟲/謎擬Q/大顎蟻 等)\n *\n * v5.061：玩家回報 螺釘地鼠|呼喚同伴 在備戰滿時 UI 沒變暗（按鈕仍可點，\n *   點下去才看到「備戰區已滿」log）。Audit 全 JSON 後找出 17 個 bench-fill\n *   類同模式招式（牌庫搜尋/牌庫上方查看 → 把基礎/特定寶可夢放備戰），\n *   regPost 內部 helper 雖有 cap check (v5.041 修過)，但 UI 層只認「呼朋引伴」\n *   一個招式名 → 其他 17 個按鈕都沒變暗 + engine.ts:3592 dispatch 攔截也漏。\n *   v5.061 一次補進 set 解決雙層問題（UI 灰 + dispatch 擋）。\n *\n *   17 個新加：呼喚同伴(螺釘地鼠 M5)、呼喚夥伴(同卡日文版翻譯)、\n *     並排(蟲電寶 SV7)、傳喚之門(人造細胞卵 SV5K)、召集標誌(大吾的天秤偶 SVOD)、\n *     亮光增長(燈火幽靈 M5)、大地之門(哲爾尼亞斯 M1S)、家族行軍(一家鼠 SV8)、\n *     急速信號(電螢蟲 SV6)、戲法傳送門(超級妖火紅狐ex M-P-J)、\n *     招花(莉莉艾的花療環環 MC)、洛托呼喚(洛托姆 M2a)、無伴奏合唱(聒噪鳥 MC)、\n *     硃砂誘餌(米立龍ex SV8)、組成陣形(列陣兵 SV7)、群聚(呱呱泡蛙/強顎雞母蟲)、\n *     邀請之吻(迷唇姐 SV6)、香味(狗仔包 MC)\n *\n *   未來其他「強制把寶可夢放備戰」類招式可加進來。\n */\nexport const BENCH_FILL_ATTACK_NAMES = new Set<string>([\n  '呼朋引伴',\n  '呼喚同伴',\n  '呼喚夥伴',\n  '並排',\n  '傳喚之門',\n  '召集標誌',\n  '亮光增長',\n  '親送挑戰',\n  '大地之門',\n  '家族行軍',\n  '急速信號',\n  '戲法傳送門',\n  '招花',\n  '洛托呼喚',\n  '無伴奏合唱',\n  '硃砂誘餌',\n  '組成陣形',\n  '群聚',\n  '邀請之吻',\n  '香味',\n  // ⭐v6.771 補齊（卡面整句只有「放置於備戰區」的招式；掃描守衛在 test-v6771-b-attacks 的 19-0）\n  '增長', '皮卡皮卡大遊行', '歡迎曲', '前往渡魂', '復生火焰', '轟鳴呼聲', '王之號召',\n]);\n/** ⭐v6.771 取招式的 POST（engine 與借招鏈共用）：備戰沒有空位的「放置於備戰區」招式 ⇒ 不執行、只留一行紀錄。 */\nexport function getAttackPost(key: string): AttackPostFn | undefined {\n  const fn = ATTACK_POST.get(key);\n  const name = key.slice(key.indexOf('|') + 1);\n  if (!fn || !BENCH_FILL_ATTACK_NAMES.has(name)) return fn;\n  return (state, aIdx, pool, action) => state.players[aIdx].bench.length >= getOwnBenchLimit(state, aIdx, pool)\n    ? addLog(state, `${name}：備戰區沒有空位，不放置寶可夢`, aIdx)\n    : fn(state, aIdx, pool, action);\n}\n// <<< v6771-bench-full-attack\n/**\n",
    "\nexport function regPost(key: string, fn: AttackPostFn) { ATTACK_POST.set(key, fn); }\n/**\n"
   ],
   [
    "\n  optInPay?: OptInPaySpec;\n  /** ⭐v6.771：這個條件成立時才需要問玩家（花切舞：手牌夠丟才問「丟棄／不丟」）；沒有寫＝一律問。畫面一律經 preAttackChoiceSpec 取。 */\n  askWhen?: (state: GameState, aIdx: 0 | 1, pool: Map<string, Card>) => boolean;\n  /** 僅退標的舊招保留原本的單位選擇方式。 */\n",
    "\n  optInPay?: OptInPaySpec;\n  /** 僅退標的舊招保留原本的單位選擇方式。 */\n"
   ],
   [
    "\nexport const ATTACK_PRE_DISCARD_CHOICE = new Map<string, PreDiscardSpec>();\n/** ⭐v6.771 這一招現在出招前要不要開選擇視窗（要的話回傳宣告；askWhen 不成立 ⇒ undefined）。 */\nexport function preAttackChoiceSpec(key: string, state: GameState, aIdx: 0 | 1, pool: Map<string, Card>): PreDiscardSpec | undefined {\n  const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);\n  return spec && spec.askWhen && !spec.askWhen(state, aIdx, pool) ? undefined : spec;\n}\n\n",
    "\nexport const ATTACK_PRE_DISCARD_CHOICE = new Map<string, PreDiscardSpec>();\n\n"
   ],
   [
    "\n\n// >>> v6771-hand-attach-energy-hook\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 3 題）：特殊能量卡面「**從手牌將這張卡附於**…身上時」（富裕能量、感應【超】能量…）\n *   不分「玩家手動附」或「招式／特性的效果附」（手冊 E-07，舉的例子就是富裕能量；Q&A 能量躍遷 × 感應【超】能量「會生效」）。\n *   原本只有 engine ATTACH_ENERGY 會觸發 ⇒ 收進「從手牌附能」的唯一出口 applyHandAttachReactions。\n *   剛附上的 n 張一律在目標 energyAttached 的最後面（全部呼叫端都是接在尾端）。後續視窗由 attacherIdx（附能的一方）回答。\n */\nexport function fireSpecialEnergyOnHandAttach(\n  state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>, n: number = 1,\n): GameState {\n  const host = findOwnFieldPokemon(state, attacherIdx, targetIid)?.inst;\n  if (!host) return state;\n  let s = state;\n  for (const e of host.energyAttached.slice(-Math.max(1, Math.floor(n)))) {\n    const hook = SPECIAL_ENERGY_ATTACH.get(pool.get(e.cardId)?.name ?? '');\n    if (hook) s = hook(s, attacherIdx, targetIid, pool);\n  }\n  return s;\n}\n// <<< v6771-hand-attach-energy-hook\n\n/**\n",
    "\n\n/**\n"
   ],
   [
    "\n  //   PLAY_TRAINER 這條路上**被它擋回去**。⚠ 不要再加回來。\n  if (!trainerDeckUsable(state, actorIdx, cardName)) return false;   // ⭐v6.771 牌庫 0 張等「已知不會有任何變化」（唯一一份：usable-gates）\n  const guard = TRAINER_GUARDS.get(cardName);\n",
    "\n  //   PLAY_TRAINER 這條路上**被它擋回去**。⚠ 不要再加回來。\n  const guard = TRAINER_GUARDS.get(cardName);\n"
   ],
   [
    "\n\n/** ⭐v6.771 昏厥寶可夢身上能量的候選（params.validIids）裡，此刻還在自己棄牌區的那些。 */\nexport function koEnergyStillInDiscard(state: GameState, sel: PendingSelection): string[] {\n  const here = new Set(state.players[sel.actorIdx].discard.map(c => c.iid));\n  return ((sel.params?.validIids as string[] | undefined) ?? []).filter(i => here.has(i));\n}\n\n/**\n",
    "\n\n/**\n"
   ],
   [
    "\n\n// >>> v6771-blind-ko-taken\n/** ⭐v6.771 障眼法要數的是「拿獎賞之前」的手牌 ⇒ 持有方在同一輪昏厥處理中拿進手牌的獎賞另外記數（沒有障眼法 ⇒ 原樣回傳）。 */\nexport function noteBlindKoPrizeTaken(state: GameState, ownerIdx: 0 | 1, n: number, pool: Map<string, Card>): GameState {\n  const p = state.players[ownerIdx];\n  const relevant = (state._blindKoPrizes ?? []).some(r => r.ownerIdx === ownerIdx)\n    || [p.active, ...p.bench].some(c => !!c && !!pool.get(c.cardId)?.abilities?.some(a => a.name === '障眼法'));\n  if (!relevant || n <= 0) return state;\n  const k = ownerIdx === 0 ? 'p1' : 'p2';\n  return { ...state, _blindKoTaken: { ...(state._blindKoTaken ?? {}), [k]: (state._blindKoTaken?.[k] ?? 0) + n } };\n}\n// <<< v6771-blind-ko-taken\nexport function addPendingPrize(state: GameState, ownerIdx: 0 | 1, n: number, pool: Map<string, Card>): GameState {\n",
    "\n\nexport function addPendingPrize(state: GameState, ownerIdx: 0 | 1, n: number, pool: Map<string, Card>): GameState {\n"
   ],
   [
    "\n  );\n  s = noteBlindKoPrizeTaken(s, ownerIdx, count, pool);   // ⭐v6.771\n  if (taker.prizes.length <= 0) {\n",
    "\n  );\n  if (taker.prizes.length <= 0) {\n"
   ],
   [
    "\n\n// >>> v6771-promote-after-then\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 7 題）：同一張卡「將…互換。**然後**，…」——能不能使用上場時特性以**上場當下**判斷，\n *   詢問排在「然後」做完之後（Q[338]、Q[578]：之後對手換上消除特性的寶可夢，仍可以使用）。\n *   呼叫時機：自己的寶可夢剛換上場、「然後」的選擇視窗已經開好或排隊時。沒有「然後」要做 ⇒ 立刻詢問。\n */\nexport function promptPromoteAfterThen(state: GameState, pIdx: 0 | 1, pool: Map<string, Card>): GameState {\n  const { pendingSelection, pendingChainQueue, ...rest } = state;\n  const queued = [...(pendingSelection ? [pendingSelection] : []), ...(pendingChainQueue ?? [])];\n  if (queued.length === 0) return tryPromptPromoteActive(state, pIdx, pool);\n  const asked = tryPromptPromoteActive(rest, pIdx, pool);\n  // 當下不能用 ⇒ 也記為已判斷過，後面的換位不可以再問一次\n  const { pendingSelection: prompt, ...base } = asked.pendingSelection ? asked : markPromoteAsked(asked, pIdx);\n  if (prompt) queued.push(prompt);\n  if (!pendingSelection) return { ...base, pendingChainQueue: queued };\n  return { ...base, pendingSelection, ...(queued.length > 1 ? { pendingChainQueue: queued.slice(1) } : {}) };\n}\n// <<< v6771-promote-after-then\n\n",
    "\n\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/draw_supporters.ts": {
  "marker": "\n// 卡面「從自己的牌庫抽出3張卡」→ 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('帕底亞的夥伴', (st, idx) => {\n",
  "pairs": [
   [
    "\n// 卡面「從自己的牌庫抽出3張卡」→ 牌庫為空＝完全無效果（官方 L821 同型）。\nreg('帕底亞的夥伴', (st, idx) => {\n",
    "\n// 卡面「從自己的牌庫抽出3張卡」→ 牌庫為空＝完全無效果（官方 L821 同型）。\nregG('帕底亞的夥伴', (st, idx) => st.players[idx].deck.length > 0);\nreg('帕底亞的夥伴', (st, idx) => {\n"
   ],
   [
    "\n//        則將自己的手牌全部丟棄。」→ 牌庫空＝抽不到卡，只剩回合結束棄手牌的代價。\nreg('納莉', (st, idx) => {\n",
    "\n//        則將自己的手牌全部丟棄。」→ 牌庫空＝抽不到卡，只剩回合結束棄手牌的代價。\nregG('納莉', (st, idx) => st.players[idx].deck.length > 0);\nreg('納莉', (st, idx) => {\n"
   ],
   [
    "\n// 丹瑜 — 手牌全丟，抽 5 張（先攻第一回合可用）\n// ⭐v6.771 站長 2026-12-28 改判：丟手牌是效果，牌庫 0 張也會讓現狀有變動 ⇒ 可以用（v6.128「只剩代價就不能用」作廢；同句型 Q&A 沐淨「可以」）。\n//   使用條件在 usable-gates（自己還有其他手牌、或牌庫有牌）。\n// 卡面：「這張卡可在先攻玩家的最初回合使用。將自己的手牌全部丟棄，從牌庫抽出5張卡。」\nreg('丹瑜', (st, idx) => {\n",
    "\n// 丹瑜 — 手牌全丟，抽 5 張（先攻第一回合可用）\n// ⭐ v6.128 **站長裁定（2026-08-08）**：這張卡在牌庫為空時**不能執行**。\n//   ⚠ 它屬於 v6.127 留下的「多部效果卡」灰區 —— 牌庫空時仍有第二段（棄手牌／回合結束）\n//     可以執行，依官方 L833 阿楓／L1712 夜間學院的通則「一部分能執行就可用」原本可能放行。\n//     但那半段對玩家**只有壞處**（棄自己的手牌／直接結束回合），站長裁定：主效果無法執行\n//     就不能使用，不讓玩家誤按而只吃到代價。\n// 卡面：「這張卡可在先攻玩家的最初回合使用。將自己的手牌全部丟棄，從牌庫抽出5張卡。」\n//   → 牌庫空＝抽不到卡，只剩「把自己手牌全丟掉」的代價。\nregG('丹瑜', (st, idx) => st.players[idx].deck.length > 0);\nreg('丹瑜', (st, idx) => {\n"
   ],
   [
    "\n//   regG：手牌至少 2 張（1 張支援者本身 + 1 張要丟）\n// ⭐v6.771：對手備戰 0 隻 ⇒ 抽 0 張，同艾莉絲的鬥志「抽不到牌不可以使用」（同型推論）；牌庫 0 張由 usable-gates 判\nregG('松葉的信心', (st, idx) => st.players[idx].hand.length >= 2 && st.players[(1 - idx) as 0 | 1].bench.length > 0);\nreg('松葉的信心', (st, idx) => {\n",
    "\n//   regG：手牌至少 2 張（1 張支援者本身 + 1 張要丟）\nregG('松葉的信心', (st, idx) => st.players[idx].hand.length >= 2);\nreg('松葉的信心', (st, idx) => {\n"
   ],
   [
    "\n//   （打出＋丟 1 張後仍 ≥6 張 ⇒ 抽不到牌。）手牌張數含這張卡：可用範圍 2～7 張。\n//   ⭐v6.771：「抽不到牌」（牌庫 0 張／手牌已滿）收進唯一一份 usable-gates TRAINER_DECK_GATE；這裡只剩付得出代價。\n//   ⚠ 取代 v6.089「抽 0 張也維持可打出」的站內慣例（那是設計決定，不是站長裁定；官方判例優先）。\nregG('艾莉絲的鬥志', (st, idx) => st.players[idx].hand.length >= 2);\nreg('艾莉絲的鬥志', (st, idx) => {\n",
    "\n//   （打出＋丟 1 張後仍 ≥6 張 ⇒ 抽不到牌。）手牌張數含這張卡：可用範圍 2～7 張。\n//   ⚠ 取代 v6.089「抽 0 張也維持可打出」的站內慣例（那是設計決定，不是站長裁定；官方判例優先）。\nregG('艾莉絲的鬥志', (st, idx) => st.players[idx].hand.length >= 2 && st.players[idx].hand.length <= 7);\nreg('艾莉絲的鬥志', (st, idx) => {\n"
   ],
   [
    "\n// v2.226 加 regG：牌庫為空時不可打出\nreg('探險家的嚮導', (st, idx) => {\n",
    "\n// v2.226 加 regG：牌庫為空時不可打出\nregG('探險家的嚮導', (st, idx) => st.players[idx].deck.length > 0);\nreg('探險家的嚮導', (st, idx) => {\n"
   ],
   [
    "\n//   ⇒ 打出後剩 h 張：至少丟 max(0, h−4) 張（pirouMinDiscard，唯一判準）；牌庫 1 張時可丟光再抽 1 張（L2807）。\n/** ⭐v6.528 琵魯打出後（手牌不含琵魯）至少要丟幾張：丟完必須 ≤4 張（才抽得到牌）。 */\n",
    "\n//   ⇒ 打出後剩 h 張：至少丟 max(0, h−4) 張（pirouMinDiscard，唯一判準）；牌庫 1 張時可丟光再抽 1 張（L2807）。\nregG('琵魯', (st, idx) => st.players[idx].deck.length > 0);\n/** ⭐v6.528 琵魯打出後（手牌不含琵魯）至少要丟幾張：丟完必須 ≤4 張（才抽得到牌）。 */\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/energy_cards.ts": {
  "marker": "\n  // engine 已限定只在「holder 是戰鬥場 + 受傷 > 0」時呼叫此 hook\n  if (!state.players[aIdx].active) return state;   // ⭐v6.771 使用招式的寶可夢已不在場上 ⇒ 不放、也不寫「放置」\n  const s = addLog(state, '扣殺能量：對攻擊方戰鬥寶可夢放置 2 個傷害指示物（+20）', dIdx);\n",
  "pairs": [
   [
    "\n  // engine 已限定只在「holder 是戰鬥場 + 受傷 > 0」時呼叫此 hook\n  if (!state.players[aIdx].active) return state;   // ⭐v6.771 使用招式的寶可夢已不在場上 ⇒ 不放、也不寫「放置」\n  const s = addLog(state, '扣殺能量：對攻擊方戰鬥寶可夢放置 2 個傷害指示物（+20）', dIdx);\n",
    "\n  // engine 已限定只在「holder 是戰鬥場 + 受傷 > 0」時呼叫此 hook\n  const s = addLog(state, '扣殺能量：對攻擊方戰鬥寶可夢放置 2 個傷害指示物（+20）', dIdx);\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/items_misc.ts": {
  "marker": "\nimport { joinCardNames, abilityUsedAfterSwap, toBareCard, buildDevolvedInstance, devolvableLayers } from '../_shared'; // v5.993 rescue 回牌庫裸化 + v6.020 buildDevolvedInstance(修奇異時鐘 TS2304 runtime 炸彈) + v6.330 devolvableLayers\nimport { tryPromptPromoteActive, promptPromoteAfterThen, PENDING_REFRESH_ON_POP } from '../_shared';\nimport { switchRetreatOrderInfo, switchRetreatOrderPending, fireSwitchRetreatAbility } from '../../effects';   // ⭐v6.548 回備戰特性 × 訓練家 的順序（中央）\n",
  "pairs": [
   [
    "\nimport { joinCardNames, abilityUsedAfterSwap, toBareCard, buildDevolvedInstance, devolvableLayers } from '../_shared'; // v5.993 rescue 回牌庫裸化 + v6.020 buildDevolvedInstance(修奇異時鐘 TS2304 runtime 炸彈) + v6.330 devolvableLayers\nimport { tryPromptPromoteActive, promptPromoteAfterThen, PENDING_REFRESH_ON_POP } from '../_shared';\nimport { switchRetreatOrderInfo, switchRetreatOrderPending, fireSwitchRetreatAbility } from '../../effects';   // ⭐v6.548 回備戰特性 × 訓練家 的順序（中央）\n",
    "\nimport { joinCardNames, abilityUsedAfterSwap, toBareCard, buildDevolvedInstance, devolvableLayers } from '../_shared'; // v5.993 rescue 回牌庫裸化 + v6.020 buildDevolvedInstance(修奇異時鐘 TS2304 runtime 炸彈) + v6.330 devolvableLayers\nimport { tryPromptPromoteActive, PENDING_REFRESH_ON_POP } from '../_shared';\nimport { switchRetreatOrderInfo, switchRetreatOrderPending, fireSwitchRetreatAbility } from '../../effects';   // ⭐v6.548 回備戰特性 × 訓練家 的順序（中央）\n"
   ],
   [
    "\nimport type { Card } from '$lib/cards/types'; // v5.861 重新啟動箱逐張分配 chain 型別\nimport { regTrainerTargets, regTrainerTargetOptions } from '../../trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）\nimport { immuneSwapPick, immuneTargetPick, trainerTargets, trainerTargetParams } from '../swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）\nimport { isBasicEnergyOfType, isBasicPokemonCard, isBasicPokemonOnField } from '../../selection-filter'; // v6.210：基本能量屬性判定收斂中央述詞（leaf，Check O 安全）／v6.251 場上【基礎】與卡片【基礎】兩個視角的中央述詞\n",
    "\nimport type { Card } from '$lib/cards/types'; // v5.861 重新啟動箱逐張分配 chain 型別\nimport { isBasicEnergyOfType, isBasicPokemonCard, isBasicPokemonOnField } from '../../selection-filter'; // v6.210：基本能量屬性判定收斂中央述詞（leaf，Check O 安全）／v6.251 場上【基礎】與卡片【基礎】兩個視角的中央述詞\n"
   ],
   [
    "\n\n// ⭐v6.771：自己的戰鬥寶可夢與備戰寶可夢互換的**唯一** resolver（11 個招式各自的複本已刪，換上場後都會詢問上場時特性）。\nconst doSwitch: Parameters<typeof regR>[1] = (st, idx, iids, _params, pool) => {\n  const prevPlayer = st.players[idx];\n  const target = prevPlayer.bench.find(c => c.iid === iids[0]);\n  if (!target || !prevPlayer.active) return st;\n  const newName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';\n",
    "\n\nregR('do-switch', (st, idx, iids, _params, pool) => {\n  const prevPlayer = st.players[idx];\n  const target = prevPlayer.bench.find(c => c.iid === iids[0]);\n  const newName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';\n"
   ],
   [
    "\n  // v5.243：包 tryPromptPromoteActive — 自方換位 ON_PROMOTE_TO_ACTIVE prompt\n  // ⭐v6.771：卡面「互換。然後，…」⇒ 以上場當下判斷、「然後」做完再問（thenFollows 由 selfSwapThenPost 帶）\n  return _params?.thenFollows ? promptPromoteAfterThen(_swapped, idx, pool) : tryPromptPromoteActive(_swapped, idx, pool);\n};\nregR('do-switch', doSwitch);\n// 升版前就開好的視窗（舊 effectKey）轉到同一支，不讓對局卡住。\nfor (const _old of ['self-swap-active-bench', 'v155-self-swap-active', 'm5-zeraora-teleport', 'h-wave2-self-swap']) regR(_old, doSwitch);\n\n",
    "\n  // v5.243：包 tryPromptPromoteActive — 自方換位 ON_PROMOTE_TO_ACTIVE prompt\n  return tryPromptPromoteActive(_swapped, idx, pool);\n});\n\n"
   ],
   [
    "\n// 頂尖捕捉器 — 選 1 隻對手備戰 → 換到對手場上；再選自己備戰 → 切換自己\n// ⭐v6.771（站長 2026-12-27 判定第 9、⑩ 題；手冊 E-29 就是這張 × 融合為雪）：免疫的可以選、選了不換、「然後」不做\nregTrainerTargets('頂尖捕捉器', 'item', 'bench');\nregG('頂尖捕捉器', (st, idx, pool) => trainerTargets('頂尖捕捉器', st, idx, pool).validIids.length > 0);\nreg('頂尖捕捉器', (st, idx, pool) => {\n  const oppIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('頂尖捕捉器', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '頂尖捕捉器：對手沒有備戰寶可夢', idx);\n  st = addLog(st, '頂尖捕捉器：選擇要呼叫的對手備戰寶可夢', idx);\n",
    "\n// 頂尖捕捉器 — 選 1 隻對手備戰 → 換到對手場上；再選自己備戰 → 切換自己\n// v3.06 緊張感 / 融合為雪 — 對手 trainer 免疫：filter 排除\nregG('頂尖捕捉器', (st, idx, pool) => {\n  const oppIdx = (1 - idx) as 0 | 1;\n  const valid = st.players[oppIdx].bench.filter(b => !_v3060IsImmuneOppTrainer(st, oppIdx, b, pool));\n  return valid.length > 0;\n});\nreg('頂尖捕捉器', (st, idx, pool) => {\n  const oppIdx = (1 - idx) as 0 | 1;\n  // v3.06 緊張感 / 融合為雪 — 對手 trainer 免疫：filter 排除\n  const validIids = st.players[oppIdx].bench\n    .filter(b => !_v3060IsImmuneOppTrainer(st, oppIdx, b, pool))\n    .map(b => b.iid);\n  if (validIids.length === 0) {\n    return addLog(st, '頂尖捕捉器：對手備戰區沒有可呼叫的寶可夢（緊張感/融合為雪 免疫）', idx);\n  }\n  st = addLog(st, '頂尖捕捉器：選擇要呼叫的對手備戰寶可夢', idx);\n"
   ],
   [
    "\n    effectKey: 'top-catcher-opp',\n    params: trainerTargetParams('頂尖捕捉器', t),\n  });\n",
    "\n    effectKey: 'top-catcher-opp',\n    params: { validIids },\n  });\n"
   ],
   [
    "\n  const oppIdx = (1 - idx) as 0 | 1;\n  const _imm = immuneSwapPick(st, idx, iids, _params, pool, '頂尖捕捉器');   // ⭐v6.771 對手沒換 ⇒「然後」自己也不換\n  if (_imm) return _imm;\n  const r = promoteOppBenchToActive(st, oppIdx, iids[0], pool, '頂尖捕捉器：', idx);\n",
    "\n  const oppIdx = (1 - idx) as 0 | 1;\n  const r = promoteOppBenchToActive(st, oppIdx, iids[0], pool, '頂尖捕捉器：', idx);\n"
   ],
   [
    "\n//\n// gate：必須要還有獎賞卡。牌庫 0 張也可以用（站長 2026-12-28 判定：放回獎賞卡是效果；同型 Q&A 莉莉艾的決意「可以」）。\nregG('調換票', (st, idx) => {\n  const p = st.players[idx];\n  return p.prizes.length > 0;\n});\n",
    "\n//\n// gate：必須要還有獎賞卡 + 牌庫至少 1 張（否則沒意義）。\nregG('調換票', (st, idx) => {\n  const p = st.players[idx];\n  return p.prizes.length > 0 && p.deck.length > 0;\n});\n"
   ],
   [
    "\n// 卡面：將自己的牌庫上方 2 張卡丟棄。\nreg('開洞之鏟', (st, idx, pool) => {\n",
    "\n// 卡面：將自己的牌庫上方 2 張卡丟棄。\nregG('開洞之鏟', (st, idx) => st.players[idx].deck.length > 0);\nreg('開洞之鏟', (st, idx, pool) => {\n"
   ],
   [
    "\n// 流程：先 coin flip → 正面開 opp-poke-choose（限有能量的）→ resolver 丟最後一張能量\n// ⭐v6.771（站長 2026-12-27 判定第 33 題，取代 v6.532）：緊張感／融合為雪的寶可夢可以選、丟不掉；只剩牠們時也可以使用（照樣擲幣）。\nregTrainerTargets('粉碎之錘', 'item', 'field', pk => pk.energyAttached.length > 0);\nregG('粉碎之錘', (st, idx, pool) => trainerTargets('粉碎之錘', st, idx, pool).validIids.length > 0);\nreg('粉碎之錘', (st, idx, pool) => {\n",
    "\n// 流程：先 coin flip → 正面開 opp-poke-choose（限有能量的）→ resolver 丟最後一張能量\n// ⭐v6.532：斧牙龍｜緊張感／浩大鯨ex｜融合為雪「對手從手牌使出物品卡…時，這隻寶可夢不會受到那個效果的影響」\n//   ⇒ 不可以是目標（同 v6.528 改造之錘，官方 Q&A PTCG_RULES L1688）。\nfunction crushHammerCands(st: GameState, idx: number, pool: Map<string, Card>): CardInstance[] {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  const all = [...(dp.active ? [dp.active] : []), ...dp.bench];\n  return all.filter(pk => pk.energyAttached.length > 0 && !_v3060IsImmuneOppTrainer(st, dIdx, pk, pool));\n}\nregG('粉碎之錘', (st, idx, pool) => crushHammerCands(st, idx, pool).length > 0);\nreg('粉碎之錘', (st, idx, pool) => {\n"
   ],
   [
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('粉碎之錘', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '粉碎之錘：對手場上沒有能量可丟', idx);\n  st = addLog(st, '粉碎之錘：選 1 隻對手寶可夢丟棄 1 張能量', idx);\n",
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  const cand = crushHammerCands(st, idx, pool);   // ⭐v6.532 排除緊張感／融合為雪\n  if (cand.length === 0) return addLog(st, '粉碎之錘：對手場上沒有能量可丟', idx);\n  st = addLog(st, '粉碎之錘：選 1 隻對手寶可夢丟棄 1 張能量', idx);\n"
   ],
   [
    "\n    effectKey: 'crush-hammer-pick-poke',\n    params: { includeActive: true, ...trainerTargetParams('粉碎之錘', t) },\n  });\n",
    "\n    effectKey: 'crush-hammer-pick-poke',\n    params: { includeActive: true, validIids: cand.map(c => c.iid) },\n  });\n"
   ],
   [
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  // ⭐v6.771：盤面重算（不只信 pending 的快照）；免疫的 ⇒ 丟不掉\n  const t = trainerTargets('粉碎之錘', st, idx, pool);\n  if (!t.validIids.includes(targetIid)) return addLog(st, '粉碎之錘：選擇的寶可夢不是合法目標', idx);\n  const _imm = immuneTargetPick(st, idx, iids, trainerTargetParams('粉碎之錘', t), pool, '粉碎之錘', '能量不會被丟棄');\n  if (_imm) return _imm;\n  return withPending(st, {\n",
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  // ⭐v6.532：payload 不可以是緊張感／融合為雪的寶可夢\n  if (!crushHammerCands(st, idx, pool).some(c => c.iid === targetIid)) return addLog(st, '粉碎之錘：選擇的寶可夢不是合法目標', idx);\n  return withPending(st, {\n"
   ],
   [
    "\n// 卡面：擲 2 次硬幣，若全部為正面，則從自己的牌庫選 1 張基本能量卡，附於自己的寶可夢身上。並重洗牌庫。\nregG('能量硬幣', (st, idx) => !!st.players[idx].active || st.players[idx].bench.length > 0);\nreg('能量硬幣', (st, idx) => {\n",
    "\n// 卡面：擲 2 次硬幣，若全部為正面，則從自己的牌庫選 1 張基本能量卡，附於自己的寶可夢身上。並重洗牌庫。\nregG('能量硬幣', (st, idx, pool) => {\n  const hasBasicEnergy = st.players[idx].deck.length > 0;\n  const hasPoke = !!st.players[idx].active || st.players[idx].bench.length > 0;\n  return hasBasicEnergy && hasPoke;\n});\nreg('能量硬幣', (st, idx) => {\n"
   ],
   [
    "\n// 卡面：從自己的牌庫選 1 張寶可夢卡，給對手看後加入手牌。並重洗牌庫。\nreg('大師球', (st, idx, pool) => {\n",
    "\n// 卡面：從自己的牌庫選 1 張寶可夢卡，給對手看後加入手牌。並重洗牌庫。\nregG('大師球', (st, idx) => st.players[idx].deck.length > 0);\nreg('大師球', (st, idx, pool) => {\n"
   ],
   [
    "\n// 卡面：若使用了這張卡，則自己的回合結束。從自己的牌庫選最多 2 張物品卡，給對手看後加入手牌並重洗。\nreg('訂購盒', (st, idx) => {\n",
    "\n// 卡面：若使用了這張卡，則自己的回合結束。從自己的牌庫選最多 2 張物品卡，給對手看後加入手牌並重洗。\nregG('訂購盒', (st, idx) => st.players[idx].deck.length > 0);\nreg('訂購盒', (st, idx) => {\n"
   ],
   [
    "\n  if (st.activePlayerIndex === st.firstPlayerIdx) return false;\n  return true;\n});\n",
    "\n  if (st.activePlayerIndex === st.firstPlayerIdx) return false;\n  return st.players[idx].deck.length > 0;\n});\n"
   ],
   [
    "\n// 卡面：擲 1 次硬幣若為正面，則從自己的牌庫選 1 張寶可夢卡，給對手看後加手牌。並重洗牌庫。\nreg('勝利之證', (st, idx, pool) => {\n",
    "\n// 卡面：擲 1 次硬幣若為正面，則從自己的牌庫選 1 張寶可夢卡，給對手看後加手牌。並重洗牌庫。\nregG('勝利之證', (st, idx) => st.players[idx].deck.length > 0);\nreg('勝利之證', (st, idx, pool) => {\n"
   ],
   [
    "\n// 卡面：從自己的牌庫選最多 3 張名稱中有「招式學習器」的「寶可夢道具」卡，給對手看後加手牌並重洗。\nreg('招式學習器機', (st, idx, pool) => {\n",
    "\n// 卡面：從自己的牌庫選最多 3 張名稱中有「招式學習器」的「寶可夢道具」卡，給對手看後加手牌並重洗。\nregG('招式學習器機', (st, idx) => st.players[idx].deck.length > 0);\nreg('招式學習器機', (st, idx, pool) => {\n"
   ],
   [
    "\n  if (_calmGroundBlocks(st, (1 - idx) as 0 | 1, pool)) return false; // v5.985 被回手的是對手的卡\n  return trainerTargets('悠哉尾草棒', st, idx, pool).validIids.length > 0;\n});\n// ⭐v6.771（站長 2026-12-27 判定第 33 題，取代 v6.532）：緊張感／融合為雪的寶可夢可以選、能量放不回手牌；只剩牠們時也可以使用\nregTrainerTargets('悠哉尾草棒', 'item', 'field', pk => pk.energyAttached.length > 0);\nreg('悠哉尾草棒', (st, idx, pool) => {\n",
    "\n  if (_calmGroundBlocks(st, (1 - idx) as 0 | 1, pool)) return false; // v5.985 被回手的是對手的卡\n  return lazyTailCands(st, idx, pool).length > 0;   // ⭐v6.532 排除緊張感／融合為雪\n});\n// ⭐v6.532：不受對手物品卡效果影響的寶可夢（緊張感／融合為雪）不可以是目標（同改造之錘，PTCG_RULES L1688）\nfunction lazyTailCands(st: GameState, idx: number, pool: Map<string, Card>): CardInstance[] {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  const all = [...(dp.active ? [dp.active] : []), ...dp.bench];\n  return all.filter(pk => pk.energyAttached.length > 0 && !_v3060IsImmuneOppTrainer(st, dIdx, pk, pool));\n}\nreg('悠哉尾草棒', (st, idx, pool) => {\n"
   ],
   [
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('悠哉尾草棒', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '悠哉尾草棒：對手場上沒有能量', idx);\n  st = addLog(st, '悠哉尾草棒：選 1 隻對手寶可夢，1 張能量放回對手手牌', idx);\n",
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  const cand = lazyTailCands(st, idx, pool);   // ⭐v6.532\n  if (cand.length === 0) return addLog(st, '悠哉尾草棒：對手場上沒有能量', idx);\n  st = addLog(st, '悠哉尾草棒：選 1 隻對手寶可夢，1 張能量放回對手手牌', idx);\n"
   ],
   [
    "\n    effectKey: 'lazy-tail-grass-bounce',\n    params: { includeActive: true, ...trainerTargetParams('悠哉尾草棒', t) },\n  });\n",
    "\n    effectKey: 'lazy-tail-grass-bounce',\n    params: { includeActive: true, validIids: cand.map(c => c.iid) },\n  });\n"
   ],
   [
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  // ⭐v6.771：盤面重算；免疫的 ⇒ 放不回手牌\n  const t = trainerTargets('悠哉尾草棒', st, idx, pool);\n  if (!t.validIids.includes(targetIid)) return addLog(st, '悠哉尾草棒：選擇的寶可夢不是合法目標', idx);\n  const _imm = immuneTargetPick(st, idx, iids, trainerTargetParams('悠哉尾草棒', t), pool, '悠哉尾草棒', '能量不會放回手牌');\n  if (_imm) return _imm;\n  return withPending(st, {\n",
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  // ⭐v6.532：payload 不可以是緊張感／融合為雪的寶可夢\n  if (!lazyTailCands(st, idx, pool).some(c => c.iid === targetIid)) return addLog(st, '悠哉尾草棒：選擇的寶可夢不是合法目標', idx);\n  return withPending(st, {\n"
   ],
   [
    "\n// gate：對手有 active + 至少 1 隻備戰。\n// ⭐v6.771（站長 2026-12-28 確認；手冊 E-29「效果不會對其造成影響，但這張卡牌仍可使用」）：對手戰鬥場是緊張感／融合為雪 ⇒ 可以用、不互換。\n//   登記目標（對手的戰鬥寶可夢）⇒ AI 不會對不受影響的對手白打。\nregTrainerTargetOptions('除蟲噴霧', 'item', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1, dp = st.players[dIdx];\n  if (!dp.active || dp.bench.length < 1) return { validIids: [], immuneIids: [] };\n  return { validIids: [dp.active.iid], immuneIids: _v3060IsImmuneOppTrainer(st, dIdx, dp.active, pool) ? [dp.active.iid] : [] };\n});\nregG('除蟲噴霧', (st, idx, pool) => trainerTargets('除蟲噴霧', st, idx, pool).validIids.length > 0);\nreg('除蟲噴霧', (st, idx, _pool) => {\n",
    "\n// gate：對手有 active + 至少 1 隻備戰。\nregG('除蟲噴霧', (st, idx, pool) => {\n  const dp = st.players[(1 - idx) as 0 | 1];\n  if (!dp.active || dp.bench.length < 1) return false;\n  // v5.995 audit：C-04 目標=對手戰鬥寶可夢 → 緊張感/融合為雪(不受對手物品)active 擋(HEAD 漏 gate)\n  return !_v3060IsImmuneOppTrainer(st, (1 - idx) as 0 | 1, dp.active, pool);\n});\nreg('除蟲噴霧', (st, idx, _pool) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m5_j_coverage_fix.ts": {
  "marker": "\nimport { isBasicEnergyOfType } from '../../engine';\nimport { dealAttackDamageToOwnPokemon } from '../../effects';\n\n",
  "pairs": [
   [
    "\nimport { isBasicEnergyOfType } from '../../engine';\nimport { dealAttackDamageToOwnPokemon } from '../../effects';\n\n",
    "\nimport { isBasicEnergyOfType } from '../../engine';\n\n"
   ],
   [
    "\n});\nregR('m5j-zarude-backthrow', (state, aIdx, iids, params, pool) =>   // ⭐v6.771 自己備戰走唯一入口\n  dealAttackDamageToOwnPokemon(state, aIdx, iids.slice(0, 1), Number(params?.amount ?? 30), pool, '後投', { logHits: true }));\n\n",
    "\n});\nregR('m5j-zarude-backthrow', (state, aIdx, iids, params) => {\n  if (iids.length === 0) return state;\n  const amount = (params?.amount as number | undefined) ?? 30;\n  const tid = iids[0];\n  return updatePlayer(state, aIdx, p => ({\n    ...p,\n    bench: p.bench.map(b => b.iid === tid ? { ...b, damage: (b.damage ?? 0) + amount } : b),\n  }));\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m5_preview.ts": {
  "marker": "\nimport { recruitNamedToBenchPost } from '../../effects'; // v6.069 收斂：牌庫指名放備戰\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { setSelfDamageBonusPendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\n",
  "pairs": [
   [
    "\nimport { recruitNamedToBenchPost } from '../../effects'; // v6.069 收斂：牌庫指名放備戰\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { setSelfDamageBonusPendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\n",
    "\nimport { recruitNamedToBenchPost } from '../../effects'; // v6.069 收斂：牌庫指名放備戰\nimport { setSelfDamageBonusPendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\n"
   ],
   [
    "\nimport type { Card } from '$lib/cards/types';  // v5.204 hotfix: Card 從 cards/types 而非 game/types\nimport { regTrainerTargets } from '../../trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）\nimport { immuneTargetPick, trainerTargets, trainerTargetParams } from '../swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）\nimport { canApplyEffectToTarget } from '../../defense';\nimport { isImmuneToOppTrainer } from './v3060_deferred_wave_b';   // ⭐v6.771 緊張感／融合為雪\n// ⭐⭐⭐ v6.262 鏽蝕組手下漏免疫：支援者效果目標免疫過濾（含陳舊的鰭之化石｜鰭之守護）\n\n",
    "\nimport type { Card } from '$lib/cards/types';  // v5.204 hotfix: Card 從 cards/types 而非 game/types\nimport { canApplyEffectToTarget } from '../../defense';\n// ⭐⭐⭐ v6.262 鏽蝕組手下漏免疫：支援者效果目標免疫過濾（含陳舊的鰭之化石｜鰭之守護）\nimport { isImmuneToOppSupporter } from './v3080_deferred_wave_c';\n\n"
   ],
   [
    "\n//   卡面：「將這隻寶可夢與備戰寶可夢互換。」\nregPost('超級捷拉奧拉ex|介秒迴轉', selfSwapPost('介秒迴轉'));   // ⭐v6.771 自我互換走中央（換上場後會詢問上場時特性）\n\n",
    "\n//   卡面：「將這隻寶可夢與備戰寶可夢互換。」\nregPost('超級捷拉奧拉ex|介秒迴轉', (state, aIdx) => {\n  const p = state.players[aIdx];\n  if (p.bench.length === 0) return addLog(state, '介秒迴轉：備戰區無寶可夢可換', aIdx);\n  return withPending(addLog(state, '介秒迴轉：選 1 隻備戰寶可夢與戰鬥寶可夢互換', aIdx), {\n    type: 'bench-choose',\n    actorIdx: aIdx, sourcePlayerIdx: aIdx,\n    minCount: 1, maxCount: 1,\n    effectKey: 'm5-zeraora-teleport',\n  });\n});\nregR('m5-zeraora-teleport', (state, aIdx, iids) => {\n  if (iids.length === 0) return state;\n  const targetIid = iids[0];\n  return updatePlayer(\n    addLog(state, '介秒迴轉：戰鬥寶可夢與備戰寶可夢互換完成', aIdx),\n    aIdx, p => {\n      const benchIdx = p.bench.findIndex(b => b.iid === targetIid);\n      if (benchIdx < 0 || !p.active) return p;\n      const oldActive = p.active;\n      // v4.978：set movedToActiveThisTurn — 振翅高飛/潔淨支援/金屬之路 等特性 gate 需要\n      const newActive = { ...p.bench[benchIdx], movedToActiveThisTurn: true };\n      const newBench = [...p.bench];\n      newBench[benchIdx] = clearActiveEffects(oldActive);  // v5.527：收斂中央(原 m5ClearTurnFlags 漏清 v5.443 後新鎖)\n      return { ...p, active: newActive, bench: newBench };\n    },\n  );\n});\n\n"
   ],
   [
    "\n    }\n    // ⭐v6.771 緊張感／融合為雪「對手從手牌使出物品卡…不會受到那個效果的影響」⇒ 不混亂；能不能使用照舊（與危險光線同）\n    if (side !== idx && isImmuneToOppTrainer(s, side, player.active, pool)) {\n      s = addLog(s, `暗黑鈴：${name} 不受對手物品卡的效果影響`, idx);\n      continue;\n    }\n    // v4.965: 對齊 statusPost 的混亂 immune checks\n",
    "\n    }\n    // v4.965: 對齊 statusPost 的混亂 immune checks\n"
   ],
   [
    "\n//   `energyAttached.length > 0`，於是陳舊的鰭之化石是唯一候選時仍被丟掉能量。\n//   ⭐v6.771（站長 2026-12-27 判定第 33 題，同改造之錘）：不受支援者影響的寶可夢可以選、丟不掉；只剩牠們時也可以使用\nregTrainerTargets('鏽蝕組手下', 'supporter', 'field', pk => (pk.energyAttached?.length ?? 0) > 0);\nregG('鏽蝕組手下', (st, idx, pool) => {\n",
    "\n//   `energyAttached.length > 0`，於是陳舊的鰭之化石是唯一候選時仍被丟掉能量。\nfunction rustHenchmanIsCandidate(\n  st: GameState, dIdx: 0 | 1, pk: CardInstance, pool: Map<string, Card>,\n): boolean {\n  if (isImmuneToOppSupporter(st, dIdx, pk, pool)) return false;\n  return (pk.energyAttached?.length ?? 0) > 0;\n}\nregG('鏽蝕組手下', (st, idx, pool) => {\n"
   ],
   [
    "\n  if ((attackKO + abilityKO) <= 0) return false;\n  return trainerTargets('鏽蝕組手下', st, idx, pool).validIids.length > 0;\n});\n",
    "\n  if ((attackKO + abilityKO) <= 0) return false;\n  const dIdx = (1 - idx) as 0 | 1;\n  const opp = st.players[dIdx];\n  const all = [...(opp.active ? [opp.active] : []), ...opp.bench];\n  return all.some(pk => rustHenchmanIsCandidate(st, dIdx, pk, pool));\n});\n"
   ],
   [
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  // v6.262：與 regG 共用同一份候選（⭐v6.771 中央 trainerTargets）\n  const t = trainerTargets('鏽蝕組手下', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '鏽蝕組手下：對手場上沒有附有能量的寶可夢', idx);\n  return withPending(\n",
    "\n  const dIdx = (1 - idx) as 0 | 1;\n  const opp = st.players[dIdx];\n  const allOpp: import('../../types').CardInstance[] = [\n    ...(opp.active ? [opp.active] : []),\n    ...opp.bench,\n  ];\n  // v6.262：與 regG 共用 rustHenchmanIsCandidate（含 supporter 免疫過濾）\n  const candidates = allOpp.filter(c => rustHenchmanIsCandidate(st, dIdx, c, pool));\n  if (candidates.length === 0) {\n    return addLog(st, '鏽蝕組手下：對手場上無可指定的附能寶可夢（化石/緊張感/融合為雪/廣域堡壘 免疫）', idx);\n  }\n  const validIids = candidates.map(c => c.iid);\n  return withPending(\n"
   ],
   [
    "\n      effectKey: 'm5-trainer-rust-henchman',\n      params: { includeActive: true, ...trainerTargetParams('鏽蝕組手下', t) },\n    },\n",
    "\n      effectKey: 'm5-trainer-rust-henchman',\n      params: { includeActive: true, validIids },\n    },\n"
   ],
   [
    "\n});\nregR('m5-trainer-rust-henchman', (state, aIdx, iids, params, pool) => {\n  if (iids.length === 0) return state;\n  const _imm = immuneTargetPick(state, aIdx, iids, params, pool, '鏽蝕組手下', '能量不會被丟棄');   // ⭐v6.771\n  if (_imm) return _imm;\n  const dIdx = (1 - aIdx) as 0 | 1;\n",
    "\n});\nregR('m5-trainer-rust-henchman', (state, aIdx, iids) => {\n  if (iids.length === 0) return state;\n  const dIdx = (1 - aIdx) as 0 | 1;\n"
   ],
   [
    "\n//        附於自己的1隻寶可夢身上。」→ 牌庫空＝附不到能量，只剩「回合直接結束」的代價。\nreg('小霞的朝氣', (st, idx) => {\n",
    "\n//        附於自己的1隻寶可夢身上。」→ 牌庫空＝附不到能量，只剩「回合直接結束」的代價。\nregG('小霞的朝氣', (st, idx) => st.players[idx].deck.length > 0);\nreg('小霞的朝氣', (st, idx) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m6_wave10.ts": {
  "marker": "\n//   ⚠ 重洗**只在最後一步做一次**（中途重洗會讓第二步的搜尋看到洗過的牌庫）。\n// >>> v6668-selection-groups\n",
  "pairs": [
   [
    "\n//   ⚠ 重洗**只在最後一步做一次**（中途重洗會讓第二步的搜尋看到洗過的牌庫）。\n// >>> v6668-selection-groups\n",
    "\n//   ⚠ 重洗**只在最後一步做一次**（中途重洗會讓第二步的搜尋看到洗過的牌庫）。\nregG('冒險提燈', (st, idx) => st.players[idx].deck.length > 0);\n// >>> v6668-selection-groups\n"
   ],
   [
    "\n//     filter 要同時涵蓋兩類（'SupporterOrStadium'，已登錄中央 selection-filter）。\nreg('基利', (st, idx) => withPending(\n",
    "\n//     filter 要同時涵蓋兩類（'SupporterOrStadium'，已登錄中央 selection-filter）。\nregG('基利', (st, idx) => st.players[idx].deck.length > 0);\nreg('基利', (st, idx) => withPending(\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m6a_wave3.ts": {
  "marker": "\n//     與 花舞鳥｜能量支援、怒鸚哥ex｜幹勁十足 相同）。\nregPost('超夢|賦予力量', discardEnergyAttachPost(2, null, '賦予力量', true, true));\n\n",
  "pairs": [
   [
    "\n//     與 花舞鳥｜能量支援、怒鸚哥ex｜幹勁十足 相同）。\nregPost('超夢|賦予力量', discardEnergyAttachPost(2, null, '賦予力量', true, true));\n\n",
    "\n//     與 花舞鳥｜能量支援、怒鸚哥ex｜幹勁十足 相同）。\nregPost('超夢|賦予力量', discardEnergyAttachPost(2, null, '賦予力量', false, true));\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m6a_wave4.ts": {
  "marker": "\n\nimport { selfSwapThenPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { selfSwapThenPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance } from '../../types';\n",
    "\n\nimport type { CardInstance } from '../../types';\n"
   ],
   [
    "\n//     玩家依序解（v4.933 既有機制），不會互相覆蓋。\n//   ⚠ 條件不足時不可當掉、也不可讓整招失敗：\n//     ・自己沒有備戰 ⇒ 前半沒做，「然後」之後就不做（⭐v6.771 站長 2026-12-27 判定第 ④ 題；Q[579]、手冊 E-20）⇒ 對手不換，只造成傷害。\n//     ・對手沒有備戰 ⇒ `forceOppSwapPost` 只 log（後半不執行）。\n//     ・對手戰鬥位免疫招式效果（化隱／純樸…）⇒ 中央 helper 直接不開 picker（C-04 既定判準）。\nregPost('帕路奇亞|蟲洞', selfSwapThenPost('蟲洞', forceOppSwapPost('蟲洞')));\n\n",
    "\n//     玩家依序解（v4.933 既有機制），不會互相覆蓋。\n//   ⚠ 任一段條件不足時**只是那一段不執行**，不可當掉、也不可讓整招失敗：\n//     ・自己沒有備戰 ⇒ `selfSwapPost` 只 log（前半不執行），後半照樣叫對手換。\n//     ・對手沒有備戰 ⇒ `forceOppSwapPost` 只 log（後半不執行）。\n//     ・對手戰鬥位免疫招式效果（化隱／純樸…）⇒ 中央 helper 直接不開 picker（C-04 既定判準）。\nregPost('帕路奇亞|蟲洞', (state, aIdx, pool) => {\n  const s = selfSwapPost('蟲洞')(state, aIdx, pool);\n  return forceOppSwapPost('蟲洞')(s, aIdx, pool);\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m6a_wave5.ts": {
  "marker": "\n//   ⚠ 同措辭正對照：鐵斑葉｜補全之網、破破舵輪｜救援船錨（最多 2 張寶可夢）。\nregPost('皮卡丘|存起來', discardSearchToHandPost(2, 'BasicEnergy', '存起來', true));\n\n",
  "pairs": [
   [
    "\n//   ⚠ 同措辭正對照：鐵斑葉｜補全之網、破破舵輪｜救援船錨（最多 2 張寶可夢）。\nregPost('皮卡丘|存起來', discardSearchToHandPost(2, 'BasicEnergy', '存起來', true));\n\n",
    "\n//   ⚠ 同措辭正對照：鐵斑葉｜補全之網、破破舵輪｜救援船錨（最多 2 張寶可夢）。\nregPost('皮卡丘|存起來', discardSearchToHandPost(2, 'BasicEnergy', '存起來'));\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m7_wave2.ts": {
  "marker": "\n\nimport { selfSwapThenPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport {\n",
  "pairs": [
   [
    "\n\nimport { selfSwapThenPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport {\n",
    "\n\nimport {\n"
   ],
   [
    "\n  registerHandRevealAttack, registerSelfDiscardMultiply, returnOpponentEnergyUnitsPost,\n  snipeOneOppBenchPost, preDiscardEnergyEligible, queueAttackEnergyPayment,\n} from '../../effects';\n",
    "\n  registerHandRevealAttack, registerSelfDiscardMultiply, returnOpponentEnergyUnitsPost,\n  selfSwapPost, snipeOneOppBenchPost, preDiscardEnergyEligible, queueAttackEnergyPayment,\n} from '../../effects';\n"
   ],
   [
    "\n  const selfIid = me.iid;\n  // ⭐v6.771：沒有互換 ⇒「然後」之後不附能（Q[1414]）\n  return selfSwapThenPost('潛入補給', (s) => {\n  const cand = s.players[aIdx].discard.filter(c => {\n",
    "\n  const selfIid = me.iid;\n  let s = selfSwapPost('潛入補給')(state, aIdx, pool);\n  const cand = s.players[aIdx].discard.filter(c => {\n"
   ],
   [
    "\n  });\n  })(state, aIdx, pool);\n});\n",
    "\n  });\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/m7_wave3.ts": {
  "marker": "\nimport { isImmuneToOppAbilityEffect } from '../../defense';\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.771 從手牌附能的唯一出口\nimport type { CardInstance, GameState, PendingSelection, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\nimport { isImmuneToOppAbilityEffect } from '../../defense';\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.771 從手牌附能的唯一出口\nimport type { CardInstance, GameState, PendingSelection, PlayerState } from '../../types';\n",
    "\nimport { isImmuneToOppAbilityEffect } from '../../defense';\nimport type { CardInstance, GameState, PendingSelection, PlayerState } from '../../types';\n"
   ],
   [
    "\n    effectKey: 'search-to-hand-reshuffle',\n    params: { privateReveal: true, koDeckSearch: true },\n  });\n",
    "\n    effectKey: 'search-to-hand-reshuffle',\n    params: { privateReveal: true },\n  });\n"
   ],
   [
    "\n//   ⚠ 附能是「對手的特性效果」⇒ 化隱／光之翼等免疫的寶可夢不能當目標（中央 isImmuneToOppAbilityEffect）。\n//   ⭐v6.771（站長 2026-12-27 判定第 3 題）：視為**對手**從手牌附上（Q&A「能量躍遷 × 感應【超】能量」會生效、\n//     「能量躍遷 × 侵蝕詛咒」可以放 2 個）⇒ 走唯一出口 applyHandAttachReactions，後續視窗由對手回答。\nregAByName('天然鳥', '能量躍遷', (st, idx, pool) => {\n",
    "\n//   ⚠ 附能是「對手的特性效果」⇒ 化隱／光之翼等免疫的寶可夢不能當目標（中央 isImmuneToOppAbilityEffect）。\n//   ⚠ 不是「從手牌附上能量」這個玩家動作（附的人不是持有者）⇒ 不觸發手牌附能的反應特性。\nregAByName('天然鳥', '能量躍遷', (st, idx, pool) => {\n"
   ],
   [
    "\n  });\n  return applyHandAttachReactions(\n    addLog(s, `能量躍遷：將對手手牌的 ${pool.get(e.cardId)?.name ?? '?'} 附於對手的 ${tName}`, idx), dIdx, tIid, pool, 1);\n});\n",
    "\n  });\n  return addLog(s, `能量躍遷：將對手手牌的 ${pool.get(e.cardId)?.name ?? '?'} 附於對手的 ${tName}`, idx);\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/maroon_dragon_deck.ts": {
  "marker": "\n  koPrizeCount,\n  victimBasePrizes, holdBlindKoPrize, koPrizeLogText,   // ⭐v6.672 障眼法\n  isBenchProtected,\n",
  "pairs": [
   [
    "\n  koPrizeCount,\n  victimBasePrizes, holdBlindKoPrize, koPrizeLogText,   // ⭐v6.672 障眼法\n  isBenchProtected,\n",
    "\n  koPrizeCount,\n  blindKoNoPrizeNote, markBlindKoNoPrize,   // ⭐v6.672 障眼法\n  isBenchProtected,\n"
   ],
   [
    "\n    // ⭐v6.672 障眼法：對手無法獲得獎賞卡（連多餘花粉的 +N 也不給）\n    const _vpM = victimBasePrizes(s, target, targetCard, (1 - actorIdx) as 0 | 1, pool);\n    const prizes = _vpM.held ? 0 : _vpM.base + (target.deferredPrizeBonusThisTurn ?? 0);\n    if (_vpM.held) s = holdBlindKoPrize(s, (1 - actorIdx) as 0 | 1, _vpM.base + (target.deferredPrizeBonusThisTurn ?? 0), isActive, targetCard?.name ?? '?');\n    const players = [...s.players] as [PlayerState, PlayerState];\n",
    "\n    // ⭐v6.672 障眼法：對手無法獲得獎賞卡（連多餘花粉的 +N 也不給）\n    const _bnM = blindKoNoPrizeNote(s, target, targetCard, (1 - actorIdx) as 0 | 1, pool);\n    const prizes = _bnM ? 0 : (targetCard ? koPrizeCount(targetCard) : 1) + (target.deferredPrizeBonusThisTurn ?? 0);\n    if (_bnM) s = markBlindKoNoPrize(s, _bnM, (1 - actorIdx) as 0 | 1, isActive);\n    const players = [...s.players] as [PlayerState, PlayerState];\n"
   ],
   [
    "\n    s = addLog({ ...s, players },\n      `腎上腺腦力：在 ${targetCard?.name ?? '?'} 身上放 ${amount} 傷害 → 昏厥！${koPrizeLogText(prizes, _vpM.held)}`, actorIdx);\n    s = addPendingPrize(s, actorIdx, prizes, pool);\n",
    "\n    s = addLog({ ...s, players },\n      `腎上腺腦力：在 ${targetCard?.name ?? '?'} 身上放 ${amount} 傷害 → 昏厥！+${prizes} 張獎賞卡`, actorIdx);\n    s = addPendingPrize(s, actorIdx, prizes, pool);\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/mega_decks.ts": {
  "marker": "\n// 最後洗牌。參考小光（v2.22）的 3 階段 pattern。\nreg('青木的手法', (st, idx) => {\n",
  "pairs": [
   [
    "\n// 最後洗牌。參考小光（v2.22）的 3 階段 pattern。\nreg('青木的手法', (st, idx) => {\n",
    "\n// 最後洗牌。參考小光（v2.22）的 3 階段 pattern。\nregG('青木的手法', (st, idx) => st.players[idx].deck.length > 0);\nreg('青木的手法', (st, idx) => {\n"
   ],
   [
    "\n  s = addLog(s, '青木的手法：丟棄所有手牌', idx);\n  if (s.players[idx].deck.length === 0) return addLog(s, '青木的手法：牌庫沒有卡，只丟棄手牌', idx);   // ⭐v6.771 牌庫 0 張可以用（站長 2026-12-28）⇒ 不開空的視窗\n  // >>> v6668-selection-groups\n",
    "\n  s = addLog(s, '青木的手法：丟棄所有手牌', idx);\n  // >>> v6668-selection-groups\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/pokemon_search.ts": {
  "marker": "\n  // v3.78：用 getOwnBenchLimit 支援零之大空洞（5→8 格）\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return true;\n});\nreg('好友寶芬', (st, idx, pool) => {\n",
  "pairs": [
   [
    "\n  // v3.78：用 getOwnBenchLimit 支援零之大空洞（5→8 格）\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return true;\n});\nreg('好友寶芬', (st, idx, pool) => {\n",
    "\n  // v3.78：用 getOwnBenchLimit 支援零之大空洞（5→8 格）\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return st.players[idx].deck.length > 0;\n});\nreg('好友寶芬', (st, idx, pool) => {\n"
   ],
   [
    "\n  // v3.78\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return true;\n});\nreg('赫普的包包', (st, idx, pool) => {\n",
    "\n  // v3.78\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return st.players[idx].deck.length > 0;\n});\nreg('赫普的包包', (st, idx, pool) => {\n"
   ],
   [
    "\n  if (oppNames.size === 0) return false;\n  return true;\n});\n",
    "\n  if (oppNames.size === 0) return false;\n  return st.players[idx].deck.length > 0;\n});\n"
   ],
   [
    "\n// 卡面「查看自己的牌庫下方7張卡，從其中選擇1張寶可夢卡…」→ 牌庫為空＝完全無效果。\nreg('黑暗球', (st, idx, pool) => {\n",
    "\n// 卡面「查看自己的牌庫下方7張卡，從其中選擇1張寶可夢卡…」→ 牌庫為空＝完全無效果。\nregG('黑暗球', (st, idx) => st.players[idx].deck.length > 0);\nreg('黑暗球', (st, idx, pool) => {\n"
   ],
   [
    "\n// 卡面「從自己的牌庫選擇最多2張【基礎】寶可夢卡，或者1張進化寶可夢卡…」→ 牌庫空＝完全無效果。\nreg('小剛的發掘', (st, idx) => {\n",
    "\n// 卡面「從自己的牌庫選擇最多2張【基礎】寶可夢卡，或者1張進化寶可夢卡…」→ 牌庫空＝完全無效果。\nregG('小剛的發掘', (st, idx) => st.players[idx].deck.length > 0);\nreg('小剛的發掘', (st, idx) => {\n"
   ],
   [
    "\n// ⚠️ 必須只過濾「超級進化 ex」（名字開頭「超級」），普通 ex（桃歹郎ex / 拉帝亞斯ex）不可被搜到\nreg('超級信號', (st, idx, pool) => {\n",
    "\n// ⚠️ 必須只過濾「超級進化 ex」（名字開頭「超級」），普通 ex（桃歹郎ex / 拉帝亞斯ex）不可被搜到\nregG('超級信號', (st, idx, pool) =>\n  st.players[idx].deck.length > 0\n);\nreg('超級信號', (st, idx, pool) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/six_decks.ts": {
  "marker": "\nimport { canApplyEffectToTarget } from '../../defense';\nimport { isBasicPokemonCard } from '../../engine';  // v5.270: 毒電嬰呼朋引伴 pre-scan basic\n",
  "pairs": [
   [
    "\nimport { canApplyEffectToTarget } from '../../defense';\nimport { isBasicPokemonCard } from '../../engine';  // v5.270: 毒電嬰呼朋引伴 pre-scan basic\n",
    "\nimport { canApplyEffectToTarget } from '../../defense';\nimport { isImmuneToOppTrainer as _v6532ImmuneOppTrainer } from './v3060_deferred_wave_b';   // ⭐v6.532 高溫燃燒器\nimport { isBasicPokemonCard } from '../../engine';  // v5.270: 毒電嬰呼朋引伴 pre-scan basic\n"
   ],
   [
    "\nimport type { Card } from '$lib/cards/types';\nimport { regTrainerTargetOptions } from '../../trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）\nimport { immuneToOppTrainerKind, trainerTargets } from '../swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）\nimport { regPre, regPost, regA, reg, regR, regG, addLog, addPrivateLog, drawCards, withPending, updatePlayer, applyBenchPlaceSideEffects, ATTACK_PRE, ATTACK_POST, ATTACK_PRE_DISCARD_CHOICE, discardActiveStadium, shuffle, getOwnBenchLimit,\n",
    "\nimport type { Card } from '$lib/cards/types';\nimport { regPre, regPost, regA, reg, regR, regG, addLog, addPrivateLog, drawCards, withPending, updatePlayer, applyBenchPlaceSideEffects, ATTACK_PRE, ATTACK_POST, ATTACK_PRE_DISCARD_CHOICE, discardActiveStadium, shuffle, getOwnBenchLimit,\n"
   ],
   [
    "\nregG('阿杏的秘招', (st, idx, pool) => {\n  const allMy = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n",
    "\nregG('阿杏的秘招', (st, idx, pool) => {\n  if (st.players[idx].deck.length === 0) return false;\n  const allMy = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n"
   ],
   [
    "\n//   優先順序：對手戰鬥位特殊能量 > 備戰位特殊能量 > 場地卡 > 戰鬥位 Tool > 備戰位 Tool。\n// ⭐v6.771（站長 2026-12-27 判定第 33 題，取代 v6.532）：緊張感／融合為雪的寶可夢身上的道具與特殊能量可以選、丟不掉；\n//   只剩牠們時也可以使用。候選（選項 id）、免疫、可不可以用、AI 全部問這一份。\nregTrainerTargetOptions('高溫燃燒器', 'item', (st, idx, pool) => {\n  const opp = st.players[(1 - idx) as 0 | 1];\n  const validIids: string[] = [], immuneIids: string[] = [];\n  for (const inst of [...(opp.active ? [opp.active] : []), ...opp.bench]) {\n    const ids = [\n      ...(inst.toolAttached ? [`tool:${inst.iid}`] : []),\n      ...inst.energyAttached.filter(e => {\n        const ec = pool.get(e.cardId);\n        return ec?.supertype === 'Energy' && ec?.subtype !== 'Basic';\n      }).map(e => `energy:${inst.iid}:${e.iid}`),\n    ];\n    validIids.push(...ids);\n    if (ids.length > 0 && immuneToOppTrainerKind(st, idx, inst, pool, 'item')) immuneIids.push(...ids);\n  }\n  if (st.activeStadium) validIids.push('stadium');\n  return { validIids, immuneIids };\n});\nregG('高溫燃燒器', (st, idx, pool) => {\n",
    "\n//   優先順序：對手戰鬥位特殊能量 > 備戰位特殊能量 > 場地卡 > 戰鬥位 Tool > 備戰位 Tool。\nregG('高溫燃燒器', (st, idx, pool) => {\n"
   ],
   [
    "\n  });\n  // 也要對手場上（或競技場）有東西可選，否則整張牌無意義\n  return hasFire && trainerTargets('高溫燃燒器', st, idx, pool).validIids.length > 0;\n});\n",
    "\n  });\n  if (!hasFire) return false;\n  // 也要對手場上有可敲對象，否則整張牌無意義\n  const dIdx = (1 - idx) as 0 | 1;\n  // ⭐v6.532：緊張感／融合為雪的寶可夢身上的道具與特殊能量不是合法目標\n  const oppAll = [...(st.players[dIdx].active ? [st.players[dIdx].active!] : []), ...st.players[dIdx].bench]\n    .filter(p => !_v6532ImmuneOppTrainer(st, dIdx, p, pool));\n  const hasTargetTool = oppAll.some(p => p.toolAttached);\n  const hasTargetSpecialE = oppAll.some(p => p.energyAttached.some(e => {\n    const ec = pool.get(e.cardId);\n    return ec?.supertype === 'Energy' && ec?.subtype !== 'Basic';\n  }));\n  const hasStadium = !!st.activeStadium;\n  return hasTargetTool || hasTargetSpecialE || hasStadium;\n});\n"
   ],
   [
    "\n\n  const t = trainerTargets('高溫燃燒器', st, idx, pool);\n  const options: { id: string; text: string }[] = [];\n  for (const { inst, pos } of oppAll) {\n    const ownerName = pool.get(inst.cardId)?.name ?? '?';\n",
    "\n\n  const options: { id: string; text: string }[] = [];\n  for (const { inst, pos } of oppAll) {\n    if (_v6532ImmuneOppTrainer(st, dIdx, inst, pool)) continue;   // ⭐v6.532 緊張感／融合為雪\n    const ownerName = pool.get(inst.cardId)?.name ?? '?';\n"
   ],
   [
    "\n\n  for (const o of options) if (t.immuneIids.includes(o.id)) o.text += '（🛡 不受影響）';   // ⭐v6.771\n  st = addLog(st, '高溫燃燒器：從對手場上選 1 張 Tool/特殊能量/Stadium 丟棄', idx);\n",
    "\n\n  st = addLog(st, '高溫燃燒器：從對手場上選 1 張 Tool/特殊能量/Stadium 丟棄', idx);\n"
   ],
   [
    "\n    effectKey: 'heat-burner-pick',\n    params: { label: '高溫燃燒器', options, immuneIids: t.immuneIids },\n  });\n",
    "\n    effectKey: 'heat-burner-pick',\n    params: { label: '高溫燃燒器', options },\n  });\n"
   ],
   [
    "\n  let s = state;\n  // ⭐v6.771：免疫的寶可夢身上的東西 ⇒ 丟不掉\n  if (trainerTargets('高溫燃燒器', s, aIdx, pool).immuneIids.includes(choice)) {\n    const host = [s.players[dIdx].active, ...s.players[dIdx].bench].find(c => c?.iid === choice.split(':')[1]);\n    return addLog(s, `高溫燃燒器：${pool.get(host?.cardId ?? '')?.name ?? '?'} 不受對手物品卡的效果影響，不會被丟棄`, aIdx);\n  }\n  const players = [...s.players] as [PlayerState, PlayerState];\n",
    "\n  let s = state;\n  const players = [...s.players] as [PlayerState, PlayerState];\n"
   ],
   [
    "\n// v2.226 加 regG：牌庫為空時不可打出\nreg('完全體攪拌器', (st, idx) => {\n",
    "\n// v2.226 加 regG：牌庫為空時不可打出\nregG('完全體攪拌器', (st, idx) => st.players[idx].deck.length > 0);\nreg('完全體攪拌器', (st, idx) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/slowking_lucario_deck.ts": {
  "marker": "\n//   最終 deck 順序：[topPick, secondPick, ...shuffle(remainingDeck)]\n// v6.006（線上穩健化）：原「兩步 chained deck-search（step1 先把選中卡從牌庫移出、把整個\n",
  "pairs": [
   [
    "\n//   最終 deck 順序：[topPick, secondPick, ...shuffle(remainingDeck)]\n// v6.006（線上穩健化）：原「兩步 chained deck-search（step1 先把選中卡從牌庫移出、把整個\n",
    "\n//   最終 deck 順序：[topPick, secondPick, ...shuffle(remainingDeck)]\nregG('暗碼迷的解讀', (st, idx) => {\n  return st.players[idx].deck.length > 0;\n});\n// v6.006（線上穩健化）：原「兩步 chained deck-search（step1 先把選中卡從牌庫移出、把整個\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/supporters_gust.ts": {
  "marker": "\nimport { tryPromptPromoteActive } from '../_shared';\nimport { oppBenchSwapTargets, immuneSwapPick, trainerTargets, trainerTargetParams } from '../swap-immune';   // ⭐v6.527 特性互換 × 化隱／光之翼 中央判準\nimport { promoteOppBenchToActive } from '../_shared';  // ⭐ v6.174 換場目標解析失敗一律 no-op + 據實 log\n",
  "pairs": [
   [
    "\nimport { tryPromptPromoteActive } from '../_shared';\nimport { oppBenchSwapTargets, immuneSwapPick, trainerTargets, trainerTargetParams } from '../swap-immune';   // ⭐v6.527 特性互換 × 化隱／光之翼 中央判準\nimport { promoteOppBenchToActive } from '../_shared';  // ⭐ v6.174 換場目標解析失敗一律 no-op + 據實 log\n",
    "\nimport { tryPromptPromoteActive } from '../_shared';\nimport { oppBenchSwapTargets, immuneSwapPick } from '../swap-immune';   // ⭐v6.527 特性互換 × 化隱／光之翼 中央判準\nimport { promoteOppBenchToActive } from '../_shared';  // ⭐ v6.174 換場目標解析失敗一律 no-op + 據實 log\n"
   ],
   [
    "\n} from '../_shared';\n// v6.191 Gust 系卡名單一來源（葉子模組，零 import，ai.ts 也讀同一份）\nimport { GUST_SUPPORTER_NAMES } from '../../gust-supporters';\nimport { regTrainerTargets } from '../../trainer-target-registry';   // ⭐v6.771\n\n",
    "\n} from '../_shared';\n// v3.06 對手 trainer 免疫 helper（斧牙龍｜緊張感 / 浩大鯨ex｜融合為雪）\nimport { isImmuneToOppTrainer as _isImmuneOppTrainer_unused } from './v3060_deferred_wave_b';\nvoid _isImmuneOppTrainer_unused;\n// v3.08 對手 supporter 免疫綜合 helper（含廣域堡壘 — 超甲狂犀戰鬥場時整體免疫）\nimport { isImmuneToOppSupporter } from './v3080_deferred_wave_c';\n// v6.191 Gust 系卡名單一來源（葉子模組，零 import，ai.ts 也讀同一份）\nimport { GUST_SUPPORTER_NAMES } from '../../gust-supporters';\n\n"
   ],
   [
    "\n * ⚠ 新的冠名版本一律加進 GUST_SUPPORTER_NAMES，禁另寫一份 regG/reg。\n * ⭐v6.771（站長 2026-12-27 判定第 9、⑩ 題）：目標走中央 regTrainerTargets —— 不受支援者影響的備戰\n *   （陳舊的鰭之化石／緊張感／融合為雪／廣域堡壘）可以選、選了不換；只剩牠們時也可以使用。被招式複製時（v6.262）免疫不適用，由中央判。\n */\nfunction registerGustSupporter(cardName: string): void {\n  regTrainerTargets(cardName, 'supporter', 'bench');\n  regG(cardName, (st, idx, pool) => trainerTargets(cardName, st, idx, pool).validIids.length > 0);\n  reg(cardName, (st, idx, pool) => {\n    const oppIdx = (1 - idx) as 0 | 1;\n    const t = trainerTargets(cardName, st, idx, pool);\n    if (t.validIids.length === 0) return addLog(st, `${cardName}：對手沒有備戰寶可夢`, idx);\n    st = addLog(st, `${cardName}：選擇要呼叫的對手備戰寶可夢`, idx);\n",
    "\n * ⚠ 新的冠名版本一律加進 GUST_SUPPORTER_NAMES，禁另寫一份 regG/reg。\n */\nfunction gustValidOppBenchIids(\n  st: import('../../types').GameState, idx: 0 | 1, pool: Map<string, import('$lib/cards/types').Card>,\n): string[] {\n  const oppIdx = (1 - idx) as 0 | 1;\n  // v2.388 陳舊的鰭之化石被動 — 不受對手支援者影響：filter 排除\n  // v3.06 緊張感 / 融合為雪 — 對手 trainer 免疫：filter 排除\n  // v3.08 廣域堡壘 — 超甲狂犀戰鬥場時，整個自方場上對 supporter 免疫\n  // ⚠ v6.262：原本這裡在中央述詞之前還手刻了一行\n  //   `if (b.fossilOnField && card?.name === '陳舊的鰭之化石') return false;` ——\n  //   那是 isImmuneToOppSupporter 首行的**重複**（v3.21 已整合），而且它繞過了\n  //   v6.262 新增的「來源必須是『從手牌使出』」前提 ⇒ 被招式複製的支援者仍會被它擋掉。\n  //   收斂成只留中央述詞一份。\n  return st.players[oppIdx].bench\n    .filter(b => !isImmuneToOppSupporter(st, oppIdx, b, pool))\n    .map(b => b.iid);\n}\n\nfunction registerGustSupporter(cardName: string): void {\n  regG(cardName, (st, idx, pool) => gustValidOppBenchIids(st, idx, pool).length > 0);\n  reg(cardName, (st, idx, pool) => {\n    const oppIdx = (1 - idx) as 0 | 1;\n    const validIids = gustValidOppBenchIids(st, idx, pool);\n    if (validIids.length === 0) {\n      return addLog(st, `${cardName}：對手備戰區沒有可呼叫的寶可夢（化石/緊張感/融合為雪/廣域堡壘 免疫）`, idx);\n    }\n    st = addLog(st, `${cardName}：選擇要呼叫的對手備戰寶可夢`, idx);\n"
   ],
   [
    "\n      effectKey: 'gust-opp',\n      params: trainerTargetParams(cardName, t),\n    });\n",
    "\n      effectKey: 'gust-opp',\n      params: { validIids },\n    });\n"
   ],
   [
    "\n  const _imm = immuneSwapPick(st, idx, iids, _params, pool);\n  if (_imm) return tryPromptPromoteActive(_imm, idx, pool);   // ⭐v6.771 火箭隊的坂木：自己已經換上場 ⇒ 對手沒換也要問上場特性\n  // <<< v6519-gust-immune-selectable\n",
    "\n  const _imm = immuneSwapPick(st, idx, iids, _params, pool);\n  if (_imm) return _imm;\n  // <<< v6519-gust-immune-selectable\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/tools.ts": {
  "marker": "\nimport type { EffectFn } from '../_shared';\nimport { isRocketTeamPokemonCard, getAllAttachedTools } from '../_shared';   // ⭐v6.534\nimport {\n",
  "pairs": [
   [
    "\nimport type { EffectFn } from '../_shared';\nimport { isRocketTeamPokemonCard, getAllAttachedTools } from '../_shared';   // ⭐v6.534\nimport {\n",
    "\nimport type { EffectFn } from '../_shared';\nimport { isRocketTeamPokemonCard } from '../_shared';   // ⭐v6.534\nimport {\n"
   ],
   [
    "\n  addLog, updatePlayer, withPending, shuffle,\n  hasMultiToolRelay, isLotomFamily, koEnergyStillInDiscard,\n} from '../_shared';\n",
    "\n  addLog, updatePlayer, withPending, shuffle,\n  hasMultiToolRelay, isLotomFamily,\n} from '../_shared';\n"
   ],
   [
    "\n  state = addLog(state, '希望護身符：從牌庫任意選擇最多 3 張卡加手牌並重洗', dIdx);\n  // ⭐v6.771（站長 2026-12-27 判定第 20 題）：「任意選擇」牌庫有牌就必須選 1 張以上（官方 Q&A 託付願望／仙后／青草命令同句型，v6.126）\n  return withPending(state, {\n",
    "\n  state = addLog(state, '希望護身符：從牌庫任意選擇最多 3 張卡加手牌並重洗', dIdx);\n  return withPending(state, {\n"
   ],
   [
    "\n    actorIdx: dIdx, sourcePlayerIdx: dIdx,\n    minCount: 1, maxCount: Math.min(3, state.players[dIdx].deck.length),\n    filter: 'any',\n",
    "\n    actorIdx: dIdx, sourcePlayerIdx: dIdx,\n    minCount: 0, maxCount: Math.min(3, state.players[dIdx].deck.length),\n    filter: 'any',\n"
   ],
   [
    "\n    //   **沒有**「在給對手看過後」→ 卡名不可對外公開。\n    params: { privateReveal: true, koDeckSearch: true },\n  });\n});\n// ⭐v6.771 昏厥時的「必選」牌庫視窗排隊期間，牌庫可能已被前一個效果拿光（最後鎖鏈＋希望護身符）⇒ 沒得選就收掉\nPENDING_REFRESH_ON_POP.set('search-to-hand-reshuffle', (state, sel) => {\n  if (sel.params?.koDeckSearch !== true || state.players[sel.sourcePlayerIdx].deck.length > 0) return { state, sel };\n  return { state: addLog(state, '牌庫已經沒有卡，不再選擇', sel.actorIdx), sel: null };\n});\n",
    "\n    //   **沒有**「在給對手看過後」→ 卡名不可對外公開。\n    params: { privateReveal: true },\n  });\n});\n"
   ],
   [
    "\n  // <<< v6673-heavy-baton-all-candidates\n});\n// ⭐v6.771 排在別的「昏厥時」效果後面 ⇒ 浮上來時只剩還在棄牌區的能量可選；一張都不剩就不開視窗\nPENDING_REFRESH_ON_POP.set('heavy-baton-pick-energies', (state, sel) => {\n  const left = koEnergyStillInDiscard(state, sel);\n  if (left.length === 0) return { state: addLog(state, '沉重接力棒：已沒有可改附的基本能量，效果結束', sel.actorIdx), sel: null };\n  return { state, sel: { ...sel, params: { ...sel.params, validIids: left,\n    titleOverride: `沉重接力棒：選擇 0∼${Math.min(HEAVY_BATON_MAX_PICK, left.length)} 張基本能量改附於備戰寶可夢` } } };\n});\n",
    "\n  // <<< v6673-heavy-baton-all-candidates\n});\n"
   ],
   [
    "\nregisterToolOnDamagedAndKO('凸凸頭盔', (state, _dIdx, aIdx) => {\n  if (!state.players[aIdx].active) return state;   // ⭐v6.771 使用招式的寶可夢已不在場上 ⇒ 不放、也不寫「放置」\n  return updatePlayer(addLog(state, '凸凸頭盔：對攻擊方放置 2 個傷害指示物（+20）', null), aIdx, p => {\n",
    "\nregisterToolOnDamagedAndKO('凸凸頭盔', (state, _dIdx, aIdx) => {\n  return updatePlayer(addLog(state, '凸凸頭盔：對攻擊方放置 2 個傷害指示物（+20）', null), aIdx, p => {\n"
   ],
   [
    "\n});\n// >>> v6771-counters-then-discard\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 4 題；官方 Q&A 霓虹魚V｜水迴旋 × 奢華炸彈：不能放、也「不丟棄」）\n *   「在使用招式的寶可夢身上放置 N 個傷害指示物。然後，將這張卡丟棄。」的唯一實作：\n *   前半做不到（使用招式的寶可夢已不在場上）⇒ 後半也不做，道具留著。\n *   丟的是持有者身上「這一張」（依卡名找，含多重轉接的第 2 張）；持有者已昏厥離場 ⇒ 道具已隨牠進棄牌區。\n */\nfunction placeCountersThenDiscardTool(\n  state: import('../../types').GameState, dIdx: 0 | 1, aIdx: 0 | 1, holder: CardInstance | null,\n  toolName: string, counters: number, log: string, pool: Map<string, import('$lib/cards/types').Card>,\n): import('../../types').GameState {\n  if (!state.players[aIdx].active) return state;\n  state = updatePlayer(state, aIdx, p => ({ ...p, active: { ...p.active!, damage: p.active!.damage + counters * 10 } }));\n  state = updatePlayer(state, dIdx, p => {\n    if (!p.active || !holder || p.active.iid !== holder.iid) return p;\n    const tool = getAllAttachedTools(p.active).find(t => pool.get(t.cardId)?.name === toolName);\n    if (!tool) return p;\n    const active: CardInstance = p.active.toolAttached?.iid === tool.iid\n      ? { ...p.active, toolAttached: undefined }\n      : { ...p.active, extraTools: (p.active.extraTools ?? []).filter(x => x.iid !== tool.iid) };\n    return { ...p, active, discard: [...p.discard, tool] };\n  });\n  return addLog(state, log, null);\n}\n// <<< v6771-counters-then-discard\nregisterToolOnDamagedAndKO('奢華炸彈', (state, dIdx, aIdx, _dmg, pool, _atkIid, holder) =>\n  placeCountersThenDiscardTool(state, dIdx, aIdx, holder, '奢華炸彈', 12, '奢華炸彈：反彈 120 傷害！', pool));\n\n",
    "\n});\nregisterToolOnDamagedAndKO('奢華炸彈', (state, dIdx, aIdx, _dmg, _pool, _atkIid, holder) => {\n  // 反彈 120 傷害到攻擊方，且道具丟棄\n  // ⭐v6.386：丟棄只在「holder 還站在戰鬥位」時做。holder 被這一招打死時，道具已經隨著\n  //   holder 一起進棄牌區；此時若照舊讀 players[dIdx].active，會把**補位上來的新寶可夢**\n  //   身上的道具誤丟掉（實測目前 active 為 null 所以沒出事，但那是巧合不是保證）。\n  state = updatePlayer(state, dIdx, p => {\n    if (!p.active || !holder || p.active.iid !== holder.iid || !p.active.toolAttached) return p;\n    const tool = p.active.toolAttached;\n    return { ...p, active: { ...p.active, toolAttached: undefined }, discard: [...p.discard, tool] };\n  });\n  state = updatePlayer(state, aIdx, p => {\n    if (!p.active) return p;\n    return { ...p, active: { ...p.active, damage: p.active.damage + 120 } };\n  });\n  return addLog(state, '奢華炸彈：反彈 120 傷害！', null);\n});\n\n"
   ],
   [
    "\n  // <<< v6402-luxury-bomb-tool\n  if (!getAllAttachedTools(dPlayer.active).some(t => pool.get(t.cardId)?.name === '豪邁炸彈')) return state;\n  // ⭐v6.771 放 12 個傷害指示物、然後丟棄：與奢華炸彈同一份\n  return placeCountersThenDiscardTool(state, dIdx, aIdx, dPlayer.active, '豪邁炸彈', 12,\n    `豪邁炸彈：${aCard?.name ?? '?'} 受到 ${baseDamage} 點超級進化ex 招式傷害（≥240） → 放 12 個傷害指示物（+120）！道具丟棄`, pool);\n});\n",
    "\n  // <<< v6402-luxury-bomb-tool\n  // 找出 defender 身上對應的「豪邁炸彈」instance（含 toolAttached + extraTools）\n  const allTools: CardInstance[] = [];\n  if (dPlayer.active.toolAttached) allTools.push(dPlayer.active.toolAttached);\n  if (dPlayer.active.extraTools) allTools.push(...dPlayer.active.extraTools);\n  const luxuryBombInst = allTools.find(t => pool.get(t.cardId)?.name === '豪邁炸彈');\n  if (!luxuryBombInst) return state;\n  // 1. 把該 豪邁炸彈 從 defender 移到棄牌堆\n  state = updatePlayer(state, dIdx, p => {\n    if (!p.active) return p;\n    let active = p.active;\n    if (active.toolAttached?.iid === luxuryBombInst.iid) {\n      active = { ...active, toolAttached: undefined };\n    } else if (active.extraTools) {\n      active = { ...active, extraTools: active.extraTools.filter(x => x.iid !== luxuryBombInst.iid) };\n    }\n    return { ...p, active, discard: [...p.discard, luxuryBombInst] };\n  });\n  // 2. 攻擊方 +120 傷害（12 個指示物）\n  state = updatePlayer(state, aIdx, p => {\n    if (!p.active) return p;\n    return { ...p, active: { ...p.active, damage: p.active.damage + 120 } };\n  });\n  return addLog(state,\n    `豪邁炸彈：${aCard?.name ?? '?'} 受到 ${baseDamage} 點超級進化ex 招式傷害（≥240） → 放 12 個傷害指示物（+120）！道具丟棄`,\n    null);\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v155_attacks.ts": {
  "marker": "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { attackEnergySurplus } from '../../engine';   // ⭐v6.530「比所需能量多 N 個」唯一判準\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { attackEnergySurplus } from '../../engine';   // ⭐v6.530「比所需能量多 N 個」唯一判準\n",
    "\n\nimport { attackEnergySurplus } from '../../engine';   // ⭐v6.530「比所需能量多 N 個」唯一判準\n"
   ],
   [
    "\nregPre('捲捲耳|雀躍', (state) => ({ state, damage: 0 }));\nregPost('捲捲耳|雀躍', selfSwapPost('雀躍'));   // ⭐v6.771 自我互換走中央（換上場後會詢問上場時特性）\n\n",
    "\nregPre('捲捲耳|雀躍', (state) => ({ state, damage: 0 }));\nregPost('捲捲耳|雀躍', (state, aIdx, pool) => {\n  const player = state.players[aIdx];\n  if (player.bench.length === 0) return addLog(state, '雀躍：備戰區無寶可夢可換', aIdx);\n  let s = addLog(state, '雀躍：選 1 隻備戰寶可夢與戰鬥寶可夢互換', aIdx);\n  return withPending(s, {\n    type: 'bench-choose',\n    actorIdx: aIdx, sourcePlayerIdx: aIdx,\n    minCount: 1, maxCount: 1,\n    effectKey: 'v155-self-swap-active',\n  });\n});\n\nregR('v155-self-swap-active', (st, aIdx, iids, _params, pool) => {\n  if (iids.length === 0) return st;\n  const targetIid = iids[0];\n  st = updatePlayerInline(st, aIdx, p => {\n    const benchIdx = p.bench.findIndex(b => b.iid === targetIid);\n    if (benchIdx < 0 || !p.active) return p;\n    const oldActive = p.active;\n    // v4.978：set movedToActiveThisTurn — 振翅高飛/潔淨支援/金屬之路 等特性 gate 需要\n    const newActive = { ...p.bench[benchIdx], movedToActiveThisTurn: true };\n    const newBench = [...p.bench];\n    newBench[benchIdx] = clearActiveEffects(oldActive);\n    return { ...p, active: newActive, bench: newBench };\n  });\n  return addLog(st, '雀躍：戰鬥寶可夢與備戰寶可夢互換完成', aIdx);\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v158_energy_chain.ts": {
  "marker": "\nimport { applyHandAttachReactions } from './v3000_g3_wave2';\nimport { getEffectivePokemonTypes, finishSelfKoAfter } from '../../effects';  // v6.207 中央「場上有效屬性」述詞\n\n",
  "pairs": [
   [
    "\nimport { applyHandAttachReactions } from './v3000_g3_wave2';\nimport { getEffectivePokemonTypes, finishSelfKoAfter } from '../../effects';  // v6.207 中央「場上有效屬性」述詞\n\n",
    "\nimport { applyHandAttachReactions } from './v3000_g3_wave2';\nimport { getEffectivePokemonTypes } from '../../effects';  // v6.207 中央「場上有效屬性」述詞\n\n"
   ],
   [
    "\n  if (selectedIids.length === 0 || energyIids.length === 0) {\n    return finishSelfKoAfter(addLog(st, `${label}：未分配任何能量`, aIdx), aIdx, params, pool);   // ⭐v6.771\n  }\n",
    "\n  if (selectedIids.length === 0 || energyIids.length === 0) {\n    return addLog(st, `${label}：未分配任何能量`, aIdx);\n  }\n"
   ],
   [
    "\n  }\n  return finishSelfKoAfter(s, aIdx, params, pool);   // ⭐v6.771 過度放電：附完才昏厥\n});\n",
    "\n  }\n  return s;\n});\n"
   ],
   [
    "\n  singleTarget?: boolean;\n  /** ⭐v6.771 能量分配完才昏厥的寶可夢（過度放電）；跟著視窗走，見 effects.finishSelfKoAfter。 */\n  selfKoAfter?: string;\n}\n",
    "\n  singleTarget?: boolean;\n}\n"
   ],
   [
    "\n        energyTypeName: zh,\n        ...(opts.selfKoAfter ? { selfKoAfter: opts.selfKoAfter } : {}),   // ⭐v6.771\n      },\n",
    "\n        energyTypeName: zh,\n      },\n"
   ],
   [
    "\n    validTargets.map(c => c.iid),\n    { label, scope, filterType, source, targetIids, selfKoAfter: opts.selfKoAfter },\n    pool,\n",
    "\n    validTargets.map(c => c.iid),\n    { label, scope, filterType, source, targetIids },\n    pool,\n"
   ],
   [
    "\n  validIids: string[],\n  opts: { label: string; scope: 'bench-only' | 'any-own'; filterType: EnergyTypeFilter; source?: 'deck' | 'discard' | 'hand'; targetIids?: string[]; selfKoAfter?: string },\n  pool: Map<string, Card>,\n",
    "\n  validIids: string[],\n  opts: { label: string; scope: 'bench-only' | 'any-own'; filterType: EnergyTypeFilter; source?: 'deck' | 'discard' | 'hand'; targetIids?: string[] },\n  pool: Map<string, Card>,\n"
   ],
   [
    "\n      energyTypeName: first.typeName,\n      ...(opts.selfKoAfter ? { selfKoAfter: opts.selfKoAfter } : {}),   // ⭐v6.771\n    },\n",
    "\n      energyTypeName: first.typeName,\n    },\n"
   ],
   [
    "\n  // 還有下一波 → 重算合法目標、發下一波 picker\n  if (remainingWaves.length === 0) return finishSelfKoAfter(st, aIdx, params, pool);   // ⭐v6.771 過度放電：附完才昏厥\n  const candidates: CardInstance[] = [];\n",
    "\n  // 還有下一波 → 重算合法目標、發下一波 picker\n  if (remainingWaves.length === 0) return st;\n  const candidates: CardInstance[] = [];\n"
   ],
   [
    "\n    const totalLeft = remainingWaves.reduce((n, w) => n + w.energyIids.length, 0);\n    return finishSelfKoAfter(addLog(st, `${label}：場上已無合法目標，剩 ${totalLeft} 張能量留在棄牌區`, aIdx), aIdx, params, pool);\n  }\n",
    "\n    const totalLeft = remainingWaves.reduce((n, w) => n + w.energyIids.length, 0);\n    return addLog(st, `${label}：場上已無合法目標，剩 ${totalLeft} 張能量留在棄牌區`, aIdx);\n  }\n"
   ],
   [
    "\n      energyTypeName: next.typeName,\n      ...(params?.selfKoAfter ? { selfKoAfter: params.selfKoAfter } : {}),   // ⭐v6.771\n    },\n",
    "\n      energyTypeName: next.typeName,\n    },\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v168_supporters.ts": {
  "marker": "\n// ── 毅萬與馥好 — 抽 2，手牌 ≥10 再抽 2 ────────────────────────────────────\nreg('毅萬與馥好', (st, idx) => {\n",
  "pairs": [
   [
    "\n// ── 毅萬與馥好 — 抽 2，手牌 ≥10 再抽 2 ────────────────────────────────────\nreg('毅萬與馥好', (st, idx) => {\n",
    "\n// ── 毅萬與馥好 — 抽 2，手牌 ≥10 再抽 2 ────────────────────────────────────\nregG('毅萬與馥好', (st, idx) => st.players[idx].deck.length > 0);\nreg('毅萬與馥好', (st, idx) => {\n"
   ],
   [
    "\n// ── 主持人的帶動 — 抽 2，對手獎賞 ≤3 再抽 2 ─────────────────────────────\nreg('主持人的帶動', (st, idx) => {\n",
    "\n// ── 主持人的帶動 — 抽 2，對手獎賞 ≤3 再抽 2 ─────────────────────────────\nregG('主持人的帶動', (st, idx) => st.players[idx].deck.length > 0);\nreg('主持人的帶動', (st, idx) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v169_supporters.ts": {
  "marker": "\n//        v4.914 強制 minCount=1 走錯方向，這版回到 minCount=0。\nreg('杜若', (st, idx) => {\n",
  "pairs": [
   [
    "\n//        v4.914 強制 minCount=1 走錯方向，這版回到 minCount=0。\nreg('杜若', (st, idx) => {\n",
    "\n//        v4.914 強制 minCount=1 走錯方向，這版回到 minCount=0。\nregG('杜若', (st, idx) => st.players[idx].deck.length > 0);\nreg('杜若', (st, idx) => {\n"
   ],
   [
    "\n// ── 女服務生 — top6 → 1 基本能量附自己寶可夢 ─────────────────────────────\nregG('女服務生', (st, idx) => !!st.players[idx].active || st.players[idx].bench.length > 0);\nreg('女服務生', (st, idx, pool) => {\n",
    "\n// ── 女服務生 — top6 → 1 基本能量附自己寶可夢 ─────────────────────────────\nregG('女服務生', (st, idx) => st.players[idx].deck.length > 0 && (!!st.players[idx].active || st.players[idx].bench.length > 0));\nreg('女服務生', (st, idx, pool) => {\n"
   ],
   [
    "\n// ── 吹火人 — 牌庫搜 ≤7 基本【火】能量加手 ──────────────────────────────────\n// v5.292 修吹火人: filter='BasicEnergy' 沒限定屬性, picker line 2518 不讀 validIids,\n",
    "\n// ── 吹火人 — 牌庫搜 ≤7 基本【火】能量加手 ──────────────────────────────────\nregG('吹火人', (st, idx) => st.players[idx].deck.length > 0);\n// v5.292 修吹火人: filter='BasicEnergy' 沒限定屬性, picker line 2518 不讀 validIids,\n"
   ],
   [
    "\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return true;\n});\n",
    "\n  if (st.players[idx].bench.length >= getOwnBenchLimit(st, idx, pool)) return false;\n  return st.players[idx].deck.length > 0;\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v172_hij_batch.ts": {
  "marker": "\nimport { deckWithCardsToBottom } from '../_shared'; // v6.124 「重洗放回牌庫下方」中央管線 // v5.995 可怕的哥哥:數/丟道具含 extraTools(多重轉接)\nimport { flipCoinsWithLog, applyStatusToOppActive } from '../../effects';\n",
  "pairs": [
   [
    "\nimport { deckWithCardsToBottom } from '../_shared'; // v6.124 「重洗放回牌庫下方」中央管線 // v5.995 可怕的哥哥:數/丟道具含 extraTools(多重轉接)\nimport { flipCoinsWithLog, applyStatusToOppActive } from '../../effects';\n",
    "\nimport { deckWithCardsToBottom } from '../_shared'; // v6.124 「重洗放回牌庫下方」中央管線 // v5.995 可怕的哥哥:數/丟道具含 extraTools(多重轉接)\nimport { isImmuneToOppSupporter } from './v3080_deferred_wave_c'; // v5.995 支援者效果目標免疫過濾\nimport { flipCoinsWithLog, applyStatusToOppActive } from '../../effects';\n"
   ],
   [
    "\nimport type { Card } from '$lib/cards/types';\nimport { regTrainerTargets } from '../../trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）\nimport { immuneSwapPick, immuneTargetPick, trainerTargets, trainerTargetParams } from '../swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）\nimport { isMegaExCard, isBasicPokemonOnField } from '../../selection-filter'; // v6.210：Mega ex 判定收斂中央述詞（leaf，Check O 安全）／v6.251 場上【基礎】中央述詞\n",
    "\nimport type { Card } from '$lib/cards/types';\nimport { isMegaExCard, isBasicPokemonOnField } from '../../selection-filter'; // v6.210：Mega ex 判定收斂中央述詞（leaf，Check O 安全）／v6.251 場上【基礎】中央述詞\n"
   ],
   [
    "\n// ── 火箭隊的超級球（Item / I）── coin → 進化/基礎「火箭隊的」搜\nreg('火箭隊的超級球', (st, idx, pool) => {\n",
    "\n// ── 火箭隊的超級球（Item / I）── coin → 進化/基礎「火箭隊的」搜\nregG('火箭隊的超級球', (st, idx) => st.players[idx].deck.length > 0);\nreg('火箭隊的超級球', (st, idx, pool) => {\n"
   ],
   [
    "\n    actorIdx: idx, sourcePlayerIdx: idx,\n    // ⭐v6.771（站長 2026-12-27 判定第 ⑤／16 題）：至少要選 1 張（手牌沒有寶可夢卡時由 regG 擋下，不能打出）\n    minCount: 1, maxCount: Math.min(2, handPokeIids.length),\n    filter: 'Pokemon',\n",
    "\n    actorIdx: idx, sourcePlayerIdx: idx,\n    minCount: 0, maxCount: Math.min(2, handPokeIids.length),\n    filter: 'Pokemon',\n"
   ],
   [
    "\n//   isImmuneToOppSupporter 的重複（該 helper 首行就在判鰭之化石，v3.21 已整合），故一併刪除。\n// ⭐v6.771（站長 2026-12-27 判定第 9、⑩ 題；Q&A 琉琪亞的展示可以選有免疫的寶可夢）：免疫的【基礎】可以選、選了不換也不混亂\nregTrainerTargets('琉琪亞的展示', 'supporter', 'bench', (c, pool) => isBasicPokemonOnField(c, pool.get(c.cardId)));\nregG('琉琪亞的展示', (st, idx, pool) =>\n  // 對手必須有戰鬥場 + 至少 1 隻【基礎】備戰（含基礎 ex、含場上化石）\n  !!st.players[(1 - idx) as 0 | 1].active && trainerTargets('琉琪亞的展示', st, idx, pool).validIids.length > 0);\nreg('琉琪亞的展示', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('琉琪亞的展示', st, idx, pool);\n  if (t.validIids.length === 0 || !st.players[dIdx].active) {\n    return addLog(st, '琉琪亞的展示：對手備戰無基礎寶可夢', idx);\n",
    "\n//   isImmuneToOppSupporter 的重複（該 helper 首行就在判鰭之化石，v3.21 已整合），故一併刪除。\nregG('琉琪亞的展示', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  // 對手必須有戰鬥場 + 至少 1 隻【基礎】備戰（含基礎 ex、含場上化石）\n  if (!st.players[dIdx].active) return false;\n  // v5.995：與 reg 同步 — supporter 免疫者不算合法目標\n  return st.players[dIdx].bench.some(c => {\n    if (!isBasicPokemonOnField(c, pool.get(c.cardId))) return false;\n    if (isImmuneToOppSupporter(st, dIdx, c, pool)) return false;\n    return true;\n  });\n});\nreg('琉琪亞的展示', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  // v5.995：加 supporter 免疫過濾（緊張感/融合為雪/廣域堡壘/陳舊的鰭之化石）— 對齊老大的指令\n  const validIids = dp.bench\n    .filter(c => {\n      if (!isBasicPokemonOnField(c, pool.get(c.cardId))) return false;\n      if (isImmuneToOppSupporter(st, dIdx, c, pool)) return false;\n      return true;\n    })\n    .map(c => c.iid);\n  if (validIids.length === 0 || !dp.active) {\n    return addLog(st, '琉琪亞的展示：對手備戰無基礎寶可夢', idx);\n"
   ],
   [
    "\n    effectKey: 'lucia-show',\n    params: trainerTargetParams('琉琪亞的展示', t),\n  });\n",
    "\n    effectKey: 'lucia-show',\n    params: { validIids },\n  });\n"
   ],
   [
    "\n  if (!target || !dp.active) return st;\n  const _imm = immuneSwapPick(st, idx, iids, _params, pool, '琉琪亞的展示');   // ⭐v6.771 對手沒換 ⇒「然後」也不混亂\n  if (_imm) return _imm;\n  const newName = pool.get(target.cardId)?.name ?? '?';\n",
    "\n  if (!target || !dp.active) return st;\n  const newName = pool.get(target.cardId)?.name ?? '?';\n"
   ],
   [
    "\n  // 必須 ≥2 張手牌（卡娜莉本身 + 至少 1 張可棄）+ 牌庫至少 1 張雷寶\n  return st.players[idx].hand.length >= 2;\n});\n",
    "\n  // 必須 ≥2 張手牌（卡娜莉本身 + 至少 1 張可棄）+ 牌庫至少 1 張雷寶\n  if (st.players[idx].hand.length < 2) return false;\n  return st.players[idx].deck.length > 0;\n});\n"
   ],
   [
    "\n// ── 可怕的哥哥（Supporter / I）── 對手 1 寶可夢 -1 道具 -1 特殊能量\n// v5.995 可怕的哥哥候選：道具含 extraTools（多重轉接，v5.835 通則）\n// ⭐v6.771（站長 2026-12-27 判定第 33 題，同改造之錘）：不受支援者影響的寶可夢可以選、丟不掉；只剩牠們時也可以使用\nregTrainerTargets('可怕的哥哥', 'supporter', 'field', (pk, pool) => getAllAttachedTools(pk).length > 0\n  || pk.energyAttached.some(e => {\n    const ec = pool.get(e.cardId);\n    return ec?.supertype === 'Energy' && ec.subtype === 'Special';\n  }));\nregG('可怕的哥哥', (st, idx, pool) => trainerTargets('可怕的哥哥', st, idx, pool).validIids.length > 0);\nreg('可怕的哥哥', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const t = trainerTargets('可怕的哥哥', st, idx, pool);\n  if (t.validIids.length === 0) return addLog(st, '可怕的哥哥：對手無可拆道具/特殊能量', idx);\n  st = addLog(st, '可怕的哥哥：選 1 隻對手寶可夢，丟 1 道具 + 1 特殊能量', idx);\n",
    "\n// ── 可怕的哥哥（Supporter / I）── 對手 1 寶可夢 -1 道具 -1 特殊能量\n// v5.995 可怕的哥哥候選述詞：道具含 extraTools（多重轉接，v5.835 通則）+ supporter 免疫過濾\nfunction creepyBroIsCandidate(st: GameState, dIdx: 0 | 1, pk: CardInstance, pool: Map<string, Card>): boolean {\n  if (isImmuneToOppSupporter(st, dIdx, pk, pool)) return false;\n  const hasTool = getAllAttachedTools(pk).length > 0;\n  const hasSpecial = pk.energyAttached.some(e => {\n    const ec = pool.get(e.cardId);\n    return ec?.supertype === 'Energy' && ec.subtype === 'Special';\n  });\n  return hasTool || hasSpecial;\n}\nregG('可怕的哥哥', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  const all = [...(dp.active ? [dp.active] : []), ...dp.bench];\n  return all.some(pk => creepyBroIsCandidate(st, dIdx, pk, pool));\n});\nreg('可怕的哥哥', (st, idx, pool) => {\n  const dIdx = (1 - idx) as 0 | 1;\n  const dp = st.players[dIdx];\n  const all = [...(dp.active ? [dp.active] : []), ...dp.bench];\n  const cand = all.filter(pk => creepyBroIsCandidate(st, dIdx, pk, pool));\n  if (cand.length === 0) return addLog(st, '可怕的哥哥：對手無可拆道具/特殊能量', idx);\n  st = addLog(st, '可怕的哥哥：選 1 隻對手寶可夢，丟 1 道具 + 1 特殊能量', idx);\n"
   ],
   [
    "\n    effectKey: 'creepy-bro-strip',\n    params: { includeActive: true, ...trainerTargetParams('可怕的哥哥', t) },\n  });\n",
    "\n    effectKey: 'creepy-bro-strip',\n    params: { includeActive: true, validIids: cand.map(c => c.iid) },\n  });\n"
   ],
   [
    "\n  if (!target) return st;\n  const _imm = immuneTargetPick(st, idx, iids, _params, pool, '可怕的哥哥', '道具與特殊能量不會被丟棄');   // ⭐v6.771\n  if (_imm) return _imm;\n  const tools = getAllAttachedTools(target);\n",
    "\n  if (!target) return st;\n  const tools = getAllAttachedTools(target);\n"
   ],
   [
    "\n  //         寶可夢時對手備戰上限 8。改用 getBenchLimit 精確判定。\n  return opp.bench.length < getOwnBenchLimit(st, oppIdx2, pool);\n});\n",
    "\n  //         寶可夢時對手備戰上限 8。改用 getBenchLimit 精確判定。\n  return opp.deck.length > 0 && opp.bench.length < getOwnBenchLimit(st, oppIdx2, pool);\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2348_j_mark_batch.ts": {
  "marker": "\n\n// J-mark batch v2.348：remaining P1 simple statuses / revenge / coin status.\n",
  "pairs": [
   [
    "\n\n// J-mark batch v2.348：remaining P1 simple statuses / revenge / coin status.\n",
    "\n\n// v5.438：委派中央 dealSelfDamage（自傷收斂）。\nfunction addSelfDamage(state: GameState, aIdx: 0 | 1, amount: number, label: string): GameState {\n  return dealSelfDamage(state, aIdx, amount, undefined, label);\n}\n\n// J-mark batch v2.348：remaining P1 simple statuses / revenge / coin status.\n"
   ],
   [
    "\nregPost('龍王蠍|危害之尾', (state, aIdx, pool) => {\n  let s = dealSelfDamage(state, aIdx, 70, pool, '危害之尾');\n  s = applyDefStatuses(s, aIdx, ['poisoned', 'paralyzed'], '危害之尾', pool);\n",
    "\nregPost('龍王蠍|危害之尾', (state, aIdx, pool) => {\n  let s = addSelfDamage(state, aIdx, 70, '危害之尾');\n  s = applyDefStatuses(s, aIdx, ['poisoned', 'paralyzed'], '危害之尾', pool);\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2353_j_mark_batch.ts": {
  "marker": "\n      label: '復生火焰',\n      allowSkipZero: true,   // ⭐v6.771 招式「選擇最多」可以選 0\n    },\n",
  "pairs": [
   [
    "\n      label: '復生火焰',\n      allowSkipZero: true,   // ⭐v6.771 招式「選擇最多」可以選 0\n    },\n",
    "\n      label: '復生火焰',\n    },\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2359_j_mark_batch.ts": {
  "marker": "\nimport type { AttackPreFn, AttackPostFn } from '../_shared';\nimport { canApplyAttackEffectToTarget, statusPost, coinStatusPost, flipCoinsWithLog, applyStatusToOppActive, defCantRetreatNextPost, dealSelfDamage } from '../../effects';\n\n",
  "pairs": [
   [
    "\nimport type { AttackPreFn, AttackPostFn } from '../_shared';\nimport { canApplyAttackEffectToTarget, statusPost, coinStatusPost, flipCoinsWithLog, applyStatusToOppActive, defCantRetreatNextPost, dealSelfDamage } from '../../effects';\n\n",
    "\nimport type { AttackPreFn, AttackPostFn } from '../_shared';\nimport { canApplyAttackEffectToTarget, statusPost, coinStatusPost, flipCoinsWithLog, applyStatusToOppActive, defCantRetreatNextPost } from '../../effects';\n\n"
   ],
   [
    "\n// 卡面：「30 這隻寶可夢受到 10 點傷害。」\nregPost('莉佳的走路草|突擊', (state, aIdx, pool) => dealSelfDamage(state, aIdx, 10, pool, '突擊'));   // ⭐v6.771 改走中央（算弱抗）\n\n",
    "\n// 卡面：「30 這隻寶可夢受到 10 點傷害。」\nregPost('莉佳的走路草|突擊', (state, aIdx, pool) => {\n  const att = state.players[aIdx].active;\n  if (!att) return state;\n  const attName = pool.get(att.cardId)?.name ?? '?';\n  const players = [...state.players] as [PlayerState, PlayerState];\n  players[aIdx] = {\n    ...state.players[aIdx],\n    active: { ...att, damage: att.damage + 10 },\n  };\n  return addLog({ ...state, players }, `突擊：${attName} 自身受到 10 點傷害`, aIdx);\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2380_j_attacks_batch.ts": {
  "marker": "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, GameState, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, GameState, PlayerState } from '../../types';\n",
    "\n\nimport type { CardInstance, GameState, PlayerState } from '../../types';\n"
   ],
   [
    "\nimport { isBasicEnergyOfType, getEnergyUnits, getEffectiveHP } from '../../engine';\nimport { flipCoinsWithLog, canApplyAttackEffectToTarget, koTargetByAttackEffect, relocateOwnCounterToOpp, discardOppActiveEnergyPost, hitBenchAllForCard, dealSelfDamage } from '../../effects'; // v5.825 改放指示物中央管線\n\n",
    "\nimport { isBasicEnergyOfType, getEnergyUnits, getEffectiveHP } from '../../engine';\nimport { flipCoinsWithLog, canApplyAttackEffectToTarget, koTargetByAttackEffect, relocateOwnCounterToOpp, discardOppActiveEnergyPost } from '../../effects'; // v5.825 改放指示物中央管線\n\n"
   ],
   [
    "\n  if (!_choseYes) return addLog(state, '狡兔三窟：選擇「否」 — 不互換', aIdx);\n  return selfSwapPost('狡兔三窟')(state, aIdx, pool);   // ⭐v6.771 自我互換走中央（換上場後會詢問上場時特性）\n});\n",
    "\n  if (!_choseYes) return addLog(state, '狡兔三窟：選擇「否」 — 不互換', aIdx);\n  const _cb: AttackPostFn = (state, aIdx, _pool) => {\n  const p = state.players[aIdx];\n  if (p.bench.length === 0) {\n    return addLog(state, '狡兔三窟：備戰區無寶可夢，無法互換', aIdx);\n  }\n  const s = addLog(state, '狡兔三窟：選 1 隻備戰寶可夢與戰鬥場互換', aIdx);\n  return withPending(s, {\n    type: 'bench-choose',\n    actorIdx: aIdx, sourcePlayerIdx: aIdx,\n    minCount: 0, maxCount: 1,\n    effectKey: 'self-swap-active-bench',\n    params: { label: '狡兔三窟' },\n  });\n};\n  return _cb(state, aIdx, pool);\n});\n"
   ],
   [
    "\nregPre('掘地兔|地震', (s, _a, _p) => ({ state: s, damage: 140 }));\nregPost('掘地兔|地震', (state, aIdx, pool) => hitBenchAllForCard(state, aIdx, aIdx, 30, pool, '地震'));   // ⭐v6.771 自己備戰走唯一入口\n\n",
    "\nregPre('掘地兔|地震', (s, _a, _p) => ({ state: s, damage: 140 }));\nregPost('掘地兔|地震', (state, aIdx, pool) => {\n  return updatePlayer(state, aIdx, p => ({\n    ...p,\n    bench: p.bench.map(b => ({ ...b, damage: b.damage + 30 })),\n  }));\n});\n\n"
   ],
   [
    "\n// ── 20-21. 雷吉艾斯ex / 雷吉斯奇魯ex｜雷吉充能 — 從棄牌區挑 ≤2 基本【水/鋼】 ───\n/** ⭐v6.771：雷吉洛克ex 也走這一支；招式「選擇最多」⇒ 可以選 0（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）。 */\nexport function regiChargePost(label: string, energyType: 'Water' | 'Metal' | 'Fighting') {\n  const zh = { Water: '水', Metal: '鋼', Fighting: '鬥' }[energyType];\n  return (state: import('../../types').GameState, aIdx: 0 | 1, pool: Map<string, import('$lib/cards/types').Card>) => {\n",
    "\n// ── 20-21. 雷吉艾斯ex / 雷吉斯奇魯ex｜雷吉充能 — 從棄牌區挑 ≤2 基本【水/鋼】 ───\nfunction regiChargePost(label: string, energyType: 'Water' | 'Metal') {\n  return (state: import('../../types').GameState, aIdx: 0 | 1, pool: Map<string, import('$lib/cards/types').Card>) => {\n"
   ],
   [
    "\n    if (candidates.length === 0) {\n      return addLog(state, `${label}：棄牌區無基本【${zh}】能量`, aIdx);\n    }\n    const s = addLog(state, `${label}：從棄牌區選最多 2 張基本【${zh}】能量附自身`, aIdx);\n    return withPending(s, {\n",
    "\n    if (candidates.length === 0) {\n      return addLog(state, `${label}：棄牌區無基本【${energyType === 'Water' ? '水' : '鋼'}】能量`, aIdx);\n    }\n    const s = addLog(state, `${label}：從棄牌區選最多 2 張基本【${energyType === 'Water' ? '水' : '鋼'}】能量附自身`, aIdx);\n    return withPending(s, {\n"
   ],
   [
    "\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 0, maxCount: Math.min(2, candidates.length),\n      effectKey: 'regi-charge',\n      params: { label, validIids: candidates.map(c => c.iid), allowSkipZero: true },\n    });\n",
    "\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 0, maxCount: 2,\n      effectKey: 'regi-charge',\n      params: { label, validIids: candidates.map(c => c.iid) },\n    });\n"
   ],
   [
    "\nregPre('青木的勇士雄鷹|勇鳥猛攻', (s, _a, _p) => ({ state: s, damage: 120 }));\nregPost('青木的勇士雄鷹|勇鳥猛攻', (state, aIdx, pool) => dealSelfDamage(state, aIdx, 30, pool, '勇鳥猛攻'));   // ⭐v6.771 改走中央（算弱抗）\n\n",
    "\nregPre('青木的勇士雄鷹|勇鳥猛攻', (s, _a, _p) => ({ state: s, damage: 120 }));\nregPost('青木的勇士雄鷹|勇鳥猛攻', (state, aIdx, _pool) => {\n  return updatePlayer(state, aIdx, p => ({\n    ...p,\n    active: p.active ? { ...p.active, damage: p.active.damage + 30 } : null,\n  }));\n});\n\n"
   ],
   [
    "\n    s = addLog(s, `幸福禮物：場上唯一目標 → ${allIids.length} 張能量全附到 ${tname}`, actorIdx);\n    s = applyHandAttachReactions(s, actorIdx, target.iid, pool, allIids.length);   // ⭐v6.771 備戰 0 隻的捷徑原本漏了唯一出口（第 3 題）\n    if (phase === 'opp') return luckyGiftSelfPickPhase(s, attackerIdx, pool);\n",
    "\n    s = addLog(s, `幸福禮物：場上唯一目標 → ${allIids.length} 張能量全附到 ${tname}`, actorIdx);\n    if (phase === 'opp') return luckyGiftSelfPickPhase(s, attackerIdx, pool);\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2401_i_wave2_draw_swap_search.ts": {
  "marker": "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
    "\n\nimport type { CardInstance, PlayerState } from '../../types';\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\n// helper: 自身與備戰互換 ⇒ ⭐v6.771 改用中央 selfSwapPost（換上場後會詢問上場時特性；卡面沒有「若希望」⇒ 必選）\n// 復用既有 'self-swap-active-bench' resolver\n// ══════════════════════════════════════════════════════════════════════════════\n// ══════════════════════════════════════════════════════════════════════════════\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\n// helper: selfSwapPostInline — 自身與備戰互換\n// 復用既有 'self-swap-active-bench' resolver\n// ══════════════════════════════════════════════════════════════════════════════\nfunction selfSwapPostInline(label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    const p = state.players[aIdx];\n    if (p.bench.length === 0) {\n      return addLog(state, `${label}：備戰區無寶可夢可互換`, aIdx);\n    }\n    const s = addLog(state, `${label}：選 1 隻備戰寶可夢與戰鬥場互換`, aIdx);\n    return withPending(s, {\n      type: 'bench-choose',\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 0, maxCount: 1,\n      effectKey: 'self-swap-active-bench',\n      params: { label },\n    });\n  };\n}\n\n// ══════════════════════════════════════════════════════════════════════════════\n"
   ],
   [
    "\nregPre('風妖精|急速折返', (s) => ({ state: s, damage: 50 }));\nregPost('風妖精|急速折返', selfSwapPost('急速折返'));\n\n",
    "\nregPre('風妖精|急速折返', (s) => ({ state: s, damage: 50 }));\nregPost('風妖精|急速折返', selfSwapPostInline('急速折返'));\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2490_i_wave3a_conditional.ts": {
  "marker": "\nimport { snipeAllOppBenchDamage } from '../../effects';\nimport { dealAttackDamageToOwnPokemon, dealSelfDamage } from '../../effects';   // ⭐v6.771 自己側唯一入口\nimport { dealAttackDamageToTarget } from '../../effects';   // ⭐v6.535 備戰狙擊收斂中央\n",
  "pairs": [
   [
    "\nimport { snipeAllOppBenchDamage } from '../../effects';\nimport { dealAttackDamageToOwnPokemon, dealSelfDamage } from '../../effects';   // ⭐v6.771 自己側唯一入口\nimport { dealAttackDamageToTarget } from '../../effects';   // ⭐v6.535 備戰狙擊收斂中央\n",
    "\nimport { snipeAllOppBenchDamage } from '../../effects';\nimport { dealAttackDamageToTarget } from '../../effects';   // ⭐v6.535 備戰狙擊收斂中央\n"
   ],
   [
    "\n//   備戰的擲幣免傷、備戰減傷、受傷反擊、防昏厥、中央 KO 與獎賞都漏）。\n//   自己那一側不是「對手的招式」⇒ 不套「對手的」型免疫（v5.268：自傷不受花之帷幔保護）；⭐v6.771 改走自己側的唯一入口。\n//   ⚠ 自己那一側先取快照：對手側的反擊不會改變自己的備戰名單，但仍以招式開始時為準。\n",
    "\n//   備戰的擲幣免傷、備戰減傷、受傷反擊、防昏厥、中央 KO 與獎賞都漏）。\n//   自己那一側不是「對手的招式」⇒ 維持直接加傷害、不套免疫閘（v5.268：自傷不受花之帷幔保護）。\n//   ⚠ 自己那一側先取快照：對手側的反擊不會改變自己的備戰名單，但仍以招式開始時為準。\n"
   ],
   [
    "\n    if (s.phase === 'game-over' || ownIids.size === 0) return s;\n    // ⭐v6.771 自己備戰走唯一入口\n    return dealAttackDamageToOwnPokemon(addLog(s, `${label}：自己的所有備戰寶可夢各受到 ${amount} 點傷害`, aIdx), aIdx, [...ownIids], amount, pool, label);\n  };\n",
    "\n    if (s.phase === 'game-over' || ownIids.size === 0) return s;\n    const players = [...s.players] as [PlayerState, PlayerState];\n    players[aIdx] = { ...players[aIdx], bench: players[aIdx].bench.map(b => ownIids.has(b.iid) ? { ...b, damage: (b.damage ?? 0) + amount } : b) };\n    return addLog({ ...s, players }, `${label}：自己的所有備戰寶可夢各受到 ${amount} 點傷害`, aIdx);\n  };\n"
   ],
   [
    "\n});\nregPost('捷克羅姆ex|電爆發', (state, aIdx, pool) => dealSelfDamage(state, aIdx, 30, pool, '電爆發'));   // ⭐v6.771 改走中央（算弱抗）\n\n",
    "\n});\nregPost('捷克羅姆ex|電爆發', (state, aIdx, _pool) => {\n  const players = [...state.players] as [PlayerState, PlayerState];\n  const p = { ...players[aIdx] };\n  if (p.active) p.active = { ...p.active, damage: (p.active.damage ?? 0) + 30 };\n  players[aIdx] = p;\n  return addLog({ ...state, players }, '電爆發：自身受到 30 點傷害', aIdx);\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2500_i_wave3b_discard.ts": {
  "marker": "\n\nimport { registerHandCostOrFail } from '../../effects';   // ⭐v6.771\nimport type { CardInstance, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { registerHandCostOrFail } from '../../effects';   // ⭐v6.771\nimport type { CardInstance, PlayerState } from '../../types';\n",
    "\n\nimport type { CardInstance, PlayerState } from '../../types';\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregisterHandCostOrFail('蘭螳花|花切舞', 'Grass', 2, 130);   // ⭐v6.771 可以選擇不丟（招式失敗）\n\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregPre('蘭螳花|花切舞', (state, aIdx, pool) => {\n  const player = state.players[aIdx];\n  const grassEnergies = player.hand.filter(c => {\n    const card = pool.get(c.cardId);\n    return card?.supertype === 'Energy' && card.subtype === 'Basic'\n      && (card.pokemonType === 'Grass' || /【草】/.test(card.name));\n  });\n  if (grassEnergies.length < 2) {\n    return { state: addLog(state, '花切舞：手牌不足 2 張基本【草】能量，招式失敗', aIdx), damage: 0 };\n  }\n  // 丟棄前 2 張（簡化：自動從尾端取）\n  const toDisc = grassEnergies.slice(grassEnergies.length - 2);\n  const toDiscIids = new Set(toDisc.map(c => c.iid));\n  const s = addLog(state, '花切舞：丟棄手牌 2 張基本【草】能量', aIdx);\n  return {\n    state: updatePlayer(s, aIdx, p => ({\n      ...p,\n      hand: p.hand.filter(c => !toDiscIids.has(c.iid)),\n      discard: [...p.discard, ...toDisc],\n    })),\n    damage: 130,\n  };\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2510_i_wave3c_status_self.ts": {
  "marker": "\nimport type { AttackPostFn } from '../_shared';\nimport { coinStatusPost, flipCoinsWithLog, dealSelfDamage } from '../../effects';\nimport { selfCountersMultiplyPre } from '../../effects'; // ⭐v6.388a 收斂：自身傷害指示物 × N（v6.349 中央）\n",
  "pairs": [
   [
    "\nimport type { AttackPostFn } from '../_shared';\nimport { coinStatusPost, flipCoinsWithLog, dealSelfDamage } from '../../effects';\nimport { selfCountersMultiplyPre } from '../../effects'; // ⭐v6.388a 收斂：自身傷害指示物 × N（v6.349 中央）\n",
    "\nimport type { AttackPostFn } from '../_shared';\nimport { coinStatusPost, flipCoinsWithLog } from '../../effects';\nimport { selfCountersMultiplyPre } from '../../effects'; // ⭐v6.388a 收斂：自身傷害指示物 × N（v6.349 中央）\n"
   ],
   [
    "\nregPre('火箭隊的拉達|顧前不顧後', (s) => ({ state: s, damage: 90 }));\nregPost('火箭隊的拉達|顧前不顧後', (state, aIdx, pool) => {\n  const r = flipCoinsWithLog(state, 2, '顧前不顧後', aIdx);\n  const allTails = r.heads === 0;\n  const s = addLog(r.state, `顧前不顧後：擲 2 次硬幣 → ${r.heads} 正面`, aIdx);\n  if (!allTails) return s;\n  return dealSelfDamage(s, aIdx, 90, pool, '顧前不顧後：全反面');   // ⭐v6.771 改走中央（算弱抗）\n});\n",
    "\nregPre('火箭隊的拉達|顧前不顧後', (s) => ({ state: s, damage: 90 }));\nregPost('火箭隊的拉達|顧前不顧後', (state, aIdx, _pool) => {\n  const r = flipCoinsWithLog(state, 2, '顧前不顧後', aIdx);\n  const allTails = r.heads === 0;\n  let s = addLog(r.state, `顧前不顧後：擲 2 次硬幣 → ${r.heads} 正面`, aIdx);\n  if (!allTails) return s;\n  s = addLog(s, '顧前不顧後：全反面 → 自身受到 90 點傷害', aIdx);\n  return updatePlayer(s, aIdx, p => ({\n    ...p,\n    active: p.active ? { ...p.active, damage: (p.active.damage ?? 0) + 90 } : null,\n  }));\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2540_i_wave4_misc.ts": {
  "marker": "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
    "\n\nimport type { CardInstance, PlayerState } from '../../types';\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\n// helper I: 自身換場 ⇒ ⭐v6.771 改用中央 selfSwapPost（換上場後會詢問上場時特性）\n// ══════════════════════════════════════════════════════════════════════════════\n\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\n// helper I: 自身換場（復用既有 'self-swap-active-bench' resolver）\n// ══════════════════════════════════════════════════════════════════════════════\nfunction selfSwapPost(label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    const p = state.players[aIdx];\n    if (p.bench.length === 0) {\n      return addLog(state, `${label}：備戰區無寶可夢可互換`, aIdx);\n    }\n    const s = addLog(state, `${label}：選 1 隻備戰寶可夢與戰鬥場互換`, aIdx);\n    return withPending(s, {\n      type: 'bench-choose',\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 0, maxCount: 1,\n      effectKey: 'self-swap-active-bench',\n      params: { label },\n    });\n  };\n}\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2550_i_wave5_meta.ts": {
  "marker": "\n\nimport { selfSwapPost, registerHandCostOrFail } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost, registerHandCostOrFail } from '../../effects';   // ⭐v6.771 自我互換中央\nimport type { CardInstance, PlayerState } from '../../types';\n",
    "\n\nimport type { CardInstance, PlayerState } from '../../types';\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\n// ⭐v6.771：自我互換改用中央 selfSwapPost（換上場後會詢問上場時特性；卡面沒有「若希望」⇒ 必選）。\n\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\nfunction selfSwapPost(label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    const p = state.players[aIdx];\n    if (p.bench.length === 0) {\n      return addLog(state, `${label}：備戰區無寶可夢可互換`, aIdx);\n    }\n    const s = addLog(state, `${label}：選 1 隻備戰寶可夢與戰鬥場互換`, aIdx);\n    return withPending(s, {\n      type: 'bench-choose',\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 0, maxCount: 1,\n      effectKey: 'self-swap-active-bench',\n      params: { label },\n    });\n  };\n}\n\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregisterHandCostOrFail('蒼炎刃鬼|煉獄斬', 'Fire', 4, 220);   // ⭐v6.771 可以選擇不丟（招式失敗）\n\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregPre('蒼炎刃鬼|煉獄斬', (state, aIdx, pool) => {\n  const player = state.players[aIdx];\n  const fireEnergies = player.hand.filter(c => {\n    const card = pool.get(c.cardId);\n    return card?.supertype === 'Energy' && card.subtype === 'Basic'\n      && (card.pokemonType === 'Fire' || /【火】/.test(card.name));\n  });\n  if (fireEnergies.length < 4) {\n    return { state: addLog(state, '煉獄斬：手牌不足 4 張基本【火】能量，招式失敗', aIdx), damage: 0 };\n  }\n  const toDisc = fireEnergies.slice(fireEnergies.length - 4);\n  const toDiscIids = new Set(toDisc.map(c => c.iid));\n  const s = addLog(state, '煉獄斬：丟棄手牌 4 張基本【火】能量', aIdx);\n  return {\n    state: updatePlayer(s, aIdx, p => ({\n      ...p,\n      hand: p.hand.filter(c => !toDiscIids.has(c.iid)),\n      discard: [...p.discard, ...toDisc],\n    })),\n    damage: 220,\n  };\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2610_i_wave11_misc4.ts": {
  "marker": "\n\nimport { regiChargePost } from './v2380_j_attacks_batch';   // ⭐v6.771\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\n",
  "pairs": [
   [
    "\n\nimport { regiChargePost } from './v2380_j_attacks_batch';   // ⭐v6.771\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\n",
    "\n\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\n"
   ],
   [
    "\nimport { applyStatusToOppActive, countEnergyTypeHostAware, flipCoinsWithLog, dealAttackDamageToTarget, selfReturnToHandPost, returnSelfActiveEnergyPost} from '../../effects'; // v5.795 host-aware；v5.797 中央施狀態\nimport { snipeAllOppBenchDamage, hitBenchAllForCard } from '../../effects';   // ⭐v6.413 對手全備戰傷害的唯一實作\nimport { regPre, regPost, addLog, updatePlayer, withPending, regR, fireOnHandEnergyAttached, shuffle } from '../_shared'; // v5.782 fire // v6.174 shuffle\n",
    "\nimport { applyStatusToOppActive, countEnergyTypeHostAware, flipCoinsWithLog, dealAttackDamageToTarget, selfReturnToHandPost, returnSelfActiveEnergyPost} from '../../effects'; // v5.795 host-aware；v5.797 中央施狀態\nimport { snipeAllOppBenchDamage } from '../../effects';   // ⭐v6.413 對手全備戰傷害的唯一實作\nimport { regPre, regPost, addLog, updatePlayer, withPending, regR, fireOnHandEnergyAttached, shuffle } from '../_shared'; // v5.782 fire // v6.174 shuffle\n"
   ],
   [
    "\nregPre('雷吉洛克ex|雷吉充能', (s) => ({ state: s, damage: 0 }));\nregPost('雷吉洛克ex|雷吉充能', (state, aIdx, pool) => regiChargePost('雷吉充能', 'Fighting')(state, aIdx, pool));   // ⭐v6.771 由玩家選張數與哪幾張（原本自動附滿）\n\n",
    "\nregPre('雷吉洛克ex|雷吉充能', (s) => ({ state: s, damage: 0 }));\nregPost('雷吉洛克ex|雷吉充能', (state, aIdx, pool) => {\n  const player = state.players[aIdx];\n  const fightInDiscard = player.discard.filter(c => {\n    const card = pool.get(c.cardId);\n    return card?.supertype === 'Energy' && card.subtype === 'Basic'\n      && (card.pokemonType === 'Fighting' || /【鬥】/.test(card.name));\n  });\n  if (fightInDiscard.length === 0) return addLog(state, '雷吉充能：棄牌區無基本【鬥】能量', aIdx);\n  // 自動取前 2 張附自身\n  const toAttach = fightInDiscard.slice(-Math.min(2, fightInDiscard.length));\n  const toAttachIids = new Set(toAttach.map(c => c.iid));\n  return updatePlayer(\n    addLog(state, `雷吉充能：從棄牌區挑 ${toAttach.length} 張基本【鬥】能量附自身`, aIdx),\n    aIdx, p => ({\n      ...p,\n      discard: p.discard.filter(c => !toAttachIids.has(c.iid)),\n      active: p.active ? {\n        ...p.active,\n        energyAttached: [...p.active.energyAttached, ...toAttach],\n      } : null,\n    }),\n  );\n});\n\n"
   ],
   [
    "\nregPre('土地雲|地震', (s) => ({ state: s, damage: 110 }));\nregPost('土地雲|地震', (state, aIdx, pool) => hitBenchAllForCard(state, aIdx, aIdx, 10, pool, '地震'));   // ⭐v6.771 自己備戰走唯一入口\n\n",
    "\nregPre('土地雲|地震', (s) => ({ state: s, damage: 110 }));\nregPost('土地雲|地震', (state, aIdx, _pool) => {\n  return updatePlayer(\n    addLog(state, '地震：自方備戰寶可夢各受到 10 點傷害', aIdx),\n    aIdx, p => ({\n      ...p,\n      bench: p.bench.map(b => ({ ...b, damage: (b.damage ?? 0) + 10 })),\n    }),\n  );\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2630_i_wave13_misc6.ts": {
  "marker": "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { dealAttackDamageToOppTargets, dealAttackDamageToOwnPokemon, hitBenchAllForCard } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport type { CardInstance, PlayerState } from '../../types';\n",
  "pairs": [
   [
    "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { dealAttackDamageToOppTargets, dealAttackDamageToOwnPokemon, hitBenchAllForCard } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport type { CardInstance, PlayerState } from '../../types';\n",
    "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport type { CardInstance, PlayerState } from '../../types';\n"
   ],
   [
    "\nfunction selfAllBenchAddDamagePost(amount: number, label: string): AttackPostFn {\n  return (state, aIdx, pool) => hitBenchAllForCard(state, aIdx, aIdx, amount, pool, label);   // ⭐v6.771 自己備戰走唯一入口\n}\n",
    "\nfunction selfAllBenchAddDamagePost(amount: number, label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    return updatePlayer(\n      addLog(state, `${label}：自方備戰寶可夢各受到 ${amount} 點傷害`, aIdx),\n      aIdx, p => ({\n        ...p,\n        bench: p.bench.map(b => ({ ...b, damage: (b.damage ?? 0) + amount })),\n      }),\n    );\n  };\n}\n"
   ],
   [
    "\n\nregR('wave13-self-bench-hit', (state, aIdx, iids, params, pool) =>   // ⭐v6.771 自己備戰走唯一入口\n  dealAttackDamageToOwnPokemon(state, aIdx, iids.slice(0, 1), Number(params?.amount ?? 0), pool, String(params?.label ?? '招式'), { logHits: true }));\n\n",
    "\n\nregR('wave13-self-bench-hit', (state, aIdx, iids, params, _pool) => {\n  if (iids.length === 0) return state;\n  const amount = (params?.amount as number | undefined) ?? 0;\n  const targetIid = iids[0];\n  return updatePlayer(state, aIdx, p => ({\n    ...p,\n    bench: p.bench.map(b => b.iid === targetIid ? { ...b, damage: (b.damage ?? 0) + amount } : b),\n  }));\n});\n\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2660_i_wave16_misc9.ts": {
  "marker": "\n\nimport { selfSwapPost, registerHandCostOrFail } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost, registerHandCostOrFail } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\n",
    "\n\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\n"
   ],
   [
    "\n  s = statusPost('confused')(s, aIdx, pool);\n  return selfSwapPost('褪殼猛毒')(s, aIdx, pool);   // ⭐v6.771 自我互換走中央（換上場後會詢問上場時特性）\n});\n",
    "\n  s = statusPost('confused')(s, aIdx, pool);\n  // 備戰區空 → 無法互換，addLog 帶過（招式仍正常結束）\n  const p = s.players[aIdx];\n  if (p.bench.length === 0) {\n    return addLog(s, '褪殼猛毒：備戰區無寶可夢可互換', aIdx);\n  }\n  // 卡面無「若希望」→ minCount:1 強制互換（復用 self-swap-active-bench resolver）\n  s = addLog(s, '褪殼猛毒：選 1 隻備戰寶可夢與戰鬥場互換', aIdx);\n  return withPending(s, {\n    type: 'bench-choose',\n    actorIdx: aIdx, sourcePlayerIdx: aIdx,\n    minCount: 1, maxCount: 1,\n    effectKey: 'self-swap-active-bench',\n    params: { label: '褪殼猛毒' },\n  });\n});\n"
   ],
   [
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregisterHandCostOrFail('蜜集大蛇|大蛇吐息', 'Grass', 6, 0, (state, aIdx, pool) => {   // ⭐v6.771 可以選擇不丟（招式失敗）\n  const da = state.players[(1 - aIdx) as 0 | 1].active;\n  return da ? koTargetByAttackEffect(addLog(state, '大蛇吐息：對手戰鬥寶可夢昏厥', aIdx), aIdx, da, true, pool, '大蛇吐息') : state;\n});\n",
    "\n// ══════════════════════════════════════════════════════════════════════════════\nregPre('蜜集大蛇|大蛇吐息', (state, aIdx, pool) => {\n  const p = state.players[aIdx];\n  const grassBasics = p.hand.filter(c => {\n    const card = pool.get(c.cardId);\n    return isBasicEnergyOfType(card, 'Grass');\n  });\n  if (grassBasics.length < 6) {\n    return { state: addLog(state, `大蛇吐息：手牌基本草能量 ${grassBasics.length} 張 < 6 → 招式失敗`, aIdx), damage: 0 };\n  }\n  return { state: addLog(state, '大蛇吐息：手牌基本草能量 ≥ 6 → 對手的戰鬥寶可夢昏厥', aIdx), damage: 0 };\n});\nregPost('蜜集大蛇|大蛇吐息', (state, aIdx, pool) => {\n  const p = state.players[aIdx];\n  const grassBasics = p.hand.filter(c => {\n    const card = pool.get(c.cardId);\n    return isEnergyOfType(card, 'Grass') && card?.subtype === 'Basic';\n  });\n  if (grassBasics.length < 6) return state;\n  const six = grassBasics.slice(0, 6);\n  const sixSet = new Set(six.map(c => c.iid));\n  let s = updatePlayer(state, aIdx, pl => ({\n    ...pl,\n    hand: pl.hand.filter(c => !sixSet.has(c.iid)),\n    discard: [...pl.discard, ...six],\n  }));\n  s = addLog(s, '大蛇吐息：手牌棄 6 張基本草能量', aIdx);\n  // 對手戰鬥 KO\n  const dIdx = (1 - aIdx) as 0 | 1;\n  const da = s.players[dIdx].active;\n  if (da) {\n    s = koTargetByAttackEffect(addLog(s, '大蛇吐息：對手戰鬥寶可夢昏厥', aIdx), aIdx, da, true, pool, '大蛇吐息');\n  }\n  return s;\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2750_h_wave2_full.ts": {
  "marker": "\n\nimport { selfSwapPost, selfSwapThenPost, forceOppSwapPost, thenNotExecuted } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { applyStatusToActive } from '../../effects';   // ⭐v6.529 中毒寫入走中央（三槽／變體）\nimport { dealAttackDamageToOppTargets, dealAttackDamageToOwnPokemon } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport {\n",
  "pairs": [
   [
    "\n\nimport { selfSwapPost, selfSwapThenPost, forceOppSwapPost, thenNotExecuted } from '../../effects';   // ⭐v6.771 自我互換中央\nimport { applyStatusToActive } from '../../effects';   // ⭐v6.529 中毒寫入走中央（三槽／變體）\nimport { dealAttackDamageToOppTargets, dealAttackDamageToOwnPokemon } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport {\n",
    "\n\nimport { applyStatusToActive } from '../../effects';   // ⭐v6.529 中毒寫入走中央（三槽／變體）\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\nimport {\n"
   ],
   [
    "\n        effectKey: 'v158-energy-chain-start',\n        params: { validIids, label, source: 'discard', scope: 'bench-only', filterType: 'Any', allowSkipZero: optional },\n      });\n",
    "\n        effectKey: 'v158-energy-chain-start',\n        params: { validIids, label, source: 'discard', scope: 'bench-only', filterType: 'Any' },\n      });\n"
   ],
   [
    "\nexport { discardSearchAttachToBenchPost };\n\n// ══════════════════════════════════════════════════════════════════════════════\n// === Section 1: 擲幣倍率（已存在 helper）— 4 張 ===\n",
    "\nexport { discardSearchAttachToBenchPost };\n\n// 自身互換戰鬥/備戰\nfunction selfSwapPostInline(label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    const p = state.players[aIdx];\n    if (p.bench.length === 0 || !p.active) return state;\n    return withPending(addLog(state, `${label}：選 1 備戰互換`, aIdx), {\n      type: 'bench-choose',\n      actorIdx: aIdx, sourcePlayerIdx: aIdx,\n      minCount: 1, maxCount: 1,\n      effectKey: 'h-wave2-self-swap',\n    });\n  };\n}\nregR('h-wave2-self-swap', (state, aIdx, iids, _params, _pool) => {\n  if (iids.length === 0) return state;\n  const targetIid = iids[0];\n  return updatePlayer(state, aIdx, p => {\n    if (!p.active) return p;\n    const idx = p.bench.findIndex(b => b.iid === targetIid);\n    if (idx < 0) return p;\n    const oldActive = p.active;\n    // v4.978：set movedToActiveThisTurn — 振翅高飛/潔淨支援/金屬之路 等特性 gate 需要\n    const newActive = { ...p.bench[idx], movedToActiveThisTurn: true };\n    // v5.790：戰鬥→備戰一律 clearActiveEffects(離開戰鬥位清特殊狀態/旗標)；\n    //   原直接 push oldActive → 中毒/灼傷/睡眠等殘留備戰(同 do-switch/self-swap-active-bench)。\n    const newBench = p.bench.map((b, i) => i === idx ? clearActiveEffects(oldActive) : b);\n    return { ...p, active: newActive, bench: newBench };\n  });\n});\n\n// ══════════════════════════════════════════════════════════════════════════════\n// === Section 1: 擲幣倍率（已存在 helper）— 4 張 ===\n"
   ],
   [
    "\nregPost('熱帶龍|果實豐收', (state, aIdx, _pool) => {\n  if (state.players[aIdx].hand.length === 0) return thenNotExecuted(state, aIdx, '果實豐收', '沒有手牌可以丟棄');   // ⭐v6.771（手冊 E-20）\n  return withPending(addLog(state, '果實豐收：棄 1 張手牌 + 抽 3 張', aIdx), {\n",
    "\nregPost('熱帶龍|果實豐收', (state, aIdx, _pool) => {\n  if (state.players[aIdx].hand.length === 0) return drawNPost(3, '果實豐收')(state, aIdx, new Map());\n  return withPending(addLog(state, '果實豐收：棄 1 張手牌 + 抽 3 張', aIdx), {\n"
   ],
   [
    "\n// 卡面（MC 133/742）：「從自己的棄牌區選擇最多 2 張『基本能量』卡，附於自己的 1 隻備戰寶可夢身上」\n// 卡面：「…最多2張基本能量卡，附於**1隻**備戰寶可夢身上。」⭐v6.771 招式「選擇最多」⇒ 可以選 0（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）\nregPost('花舞鳥|能量支援', discardSearchAttachToBenchPost(2, '能量支援', undefined, false, true));\n\n",
    "\n// 卡面（MC 133/742）：「從自己的棄牌區選擇最多 2 張『基本能量』卡，附於自己的 1 隻備戰寶可夢身上」\n// 卡面：「…最多2張基本能量卡，附於**1隻**備戰寶可夢身上。」——無「以任意方式」→ 站規維持必選\nregPost('花舞鳥|能量支援', discardSearchAttachToBenchPost(2, '能量支援', undefined, false, false));\n\n"
   ],
   [
    "\n    effectKey: 'h-wave2-discard-back-to-deck',\n    params: { validIids, allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0\n  });\n",
    "\n    effectKey: 'h-wave2-discard-back-to-deck',\n    params: { validIids },\n  });\n"
   ],
   [
    "\nregPre('大電海燕ex|迴旋充能', (s) => ({ state: s, damage: 0 }));\n// ⭐v6.771：沒有互換 ⇒「然後」之後不附能；卡面「選擇最多2張」⇒ 可以不選（手冊 D-05、E-33）。\nregPost('大電海燕ex|迴旋充能', (state, aIdx, pool, action) => {\n  const hostIid = state.players[aIdx].active?.iid;   // 互換前先抓住本體 iid\n  return selfSwapThenPost('迴旋充能', (s) => {\n    const validIids = s.players[aIdx].hand.filter(c => {\n      const card = pool.get(c.cardId);\n      return isEnergyOfType(card, 'Lightning') && card?.subtype === 'Basic';\n    }).map(c => c.iid);\n    if (validIids.length === 0) return s;\n    return withPending(s, {\n      type: 'hand-choose',\n",
    "\nregPre('大電海燕ex|迴旋充能', (s) => ({ state: s, damage: 0 }));\nregPost('大電海燕ex|迴旋充能', (state, aIdx, pool) => {\n  let s = state;\n  // 本體 iid：先在互換前抓住，之後不管它被換到哪一區都追得到。\n  const hostIid = state.players[aIdx].active?.iid;\n  // 2) 提供 hand-choose 互動讓玩家挑 0~2 張基本雷能量\n  const validIids = state.players[aIdx].hand.filter(c => {\n    const card = pool.get(c.cardId);\n    return isEnergyOfType(card, 'Lightning') && card?.subtype === 'Basic';\n  }).map(c => c.iid);\n  // 1) 自互（開 bench-choose；備戰為空時中央 helper 自己會跳過）\n  s = selfSwapPostInline('迴旋充能')(s, aIdx, pool);\n  if (validIids.length > 0) {\n    s = withPending(s, {\n      type: 'hand-choose',\n"
   ],
   [
    "\n      effectKey: 'h-wave2-attach-from-hand',\n      params: { validIids, hostIid, allowSkipZero: true },\n    });\n  })(state, aIdx, pool, action);\n});\n",
    "\n      effectKey: 'h-wave2-attach-from-hand',\n      params: { validIids, hostIid },\n    });\n  }\n  return s;\n});\n"
   ],
   [
    "\nregPre('遠古巨蜓|陀螺音波', (s) => ({ state: s, damage: 110 }));\nregPost('遠古巨蜓|陀螺音波', selfSwapPost('陀螺音波'));\n\n",
    "\nregPre('遠古巨蜓|陀螺音波', (s) => ({ state: s, damage: 110 }));\nregPost('遠古巨蜓|陀螺音波', selfSwapPostInline('陀螺音波'));\n\n"
   ],
   [
    "\n  if (!_choseYes) return addLog(state, '狡兔三窟：選擇「否」 — 不互換', aIdx);\n  const _cb: AttackPostFn = selfSwapPost('狡兔三窟');\n  return _cb(state, aIdx, pool);\n",
    "\n  if (!_choseYes) return addLog(state, '狡兔三窟：選擇「否」 — 不互換', aIdx);\n  const _cb: AttackPostFn = selfSwapPostInline('狡兔三窟');\n  return _cb(state, aIdx, pool);\n"
   ],
   [
    "\nregPre('鐵包袱|內部噴射', (s) => ({ state: s, damage: 60 }));\n// ⭐v6.771：自己沒有備戰（前半沒做）⇒ 對手也不換，只造成傷害；對手那一半走中央 forceOppSwapPost（同 帕路奇亞｜蟲洞）。\nregPost('鐵包袱|內部噴射', selfSwapThenPost('內部噴射', forceOppSwapPost('內部噴射')));\n\n",
    "\nregPre('鐵包袱|內部噴射', (s) => ({ state: s, damage: 60 }));\nregPost('鐵包袱|內部噴射', (state, aIdx, pool) => {\n  let s = selfSwapPostInline('內部噴射')(state, aIdx, pool);\n  // 對手必須互換\n  const dIdx = (1 - aIdx) as 0 | 1;\n  // v5.837：化隱/純樸等免疫招式效果的 active 不被強制換位（對齊中央 forceOppSwapPost）。\n  { const _sa = s.players[dIdx].active;\n    if (_sa) { const _sg = canApplyEffectToTarget(s, aIdx, _sa, pool.get(_sa.cardId), 'attack-effect', pool);\n      if (_sg.blocked) return addLog(s, `內部噴射：${_sg.reason}（不被強制換位）`, aIdx); } }\n  if (s.players[dIdx].bench.length === 0) return s;\n  return withPending(addLog(s, '內部噴射：對手必須將戰鬥/備戰互換', aIdx), {\n    type: 'bench-choose',\n    actorIdx: dIdx, sourcePlayerIdx: dIdx,\n    minCount: 1, maxCount: 1,\n    effectKey: 'h-wave2-force-opp-swap-by-self',\n  });\n});\n\n"
   ],
   [
    "\n  if (s.phase === 'game-over' || ownIids.size === 0) return s;\n  return dealAttackDamageToOwnPokemon(s, aIdx, [...ownIids], 50, pool, '捲入伏特', { logHits: true });   // ⭐v6.771 自己側走唯一入口\n  // <<< v6536-volt-tackle-central\n",
    "\n  if (s.phase === 'game-over' || ownIids.size === 0) return s;\n  s = updatePlayer(s, aIdx, pl => ({\n    ...pl,\n    active: pl.active && ownIids.has(pl.active.iid) ? { ...pl.active, damage: (pl.active.damage ?? 0) + 50 } : pl.active,\n    bench: pl.bench.map(b => ownIids.has(b.iid) ? { ...b, damage: (b.damage ?? 0) + 50 } : b),\n  }));\n  return s;\n  // <<< v6536-volt-tackle-central\n"
   ],
   [
    "\n  if (s.phase === 'game-over' || ownIids.size === 0) return s;\n  return dealAttackDamageToOwnPokemon(s, aIdx, [...ownIids], 40, pool, '大沙風暴', { logHits: true });   // ⭐v6.771 自己側走唯一入口\n  // <<< v6536-sandstorm-central\n",
    "\n  if (s.phase === 'game-over' || ownIids.size === 0) return s;\n  s = updatePlayer(s, aIdx, p => ({\n    ...p,\n    bench: p.bench.map(b => ownIids.has(b.iid) ? { ...b, damage: (b.damage ?? 0) + 40 } : b),\n  }));\n  return s;\n  // <<< v6536-sandstorm-central\n"
   ],
   [
    "\n//   卡面兩句都只限「自己的場上」⇒ 只看自己那一側（含這隻寶可夢自己）。\n//   自己的寶可夢受到 30 不是「對手的招式」⇒ 不套「對手的」型免疫。\nconst isDriftloonLine = (card: Card | undefined): boolean => card?.name === '飄飄球' || card?.name === '隨風球';\n",
    "\n//   卡面兩句都只限「自己的場上」⇒ 只看自己那一側（含這隻寶可夢自己）。\n//   自己的寶可夢受到 30 不是「對手的招式」⇒ 不套免疫閘，直接加傷害（昏厥由之後的結算處理）。\nconst isDriftloonLine = (card: Card | undefined): boolean => card?.name === '飄飄球' || card?.name === '隨風球';\n"
   ],
   [
    "\nregPost('隨風球|一同爆炸', (state, aIdx, pool) => {\n  // ⭐v6.771 自己側走唯一入口（戰鬥場算弱點・抵抗力，備戰不算）\n  const p = state.players[aIdx];\n  const iids = ([p.active, ...p.bench].filter(Boolean) as CardInstance[]).filter(c => isDriftloonLine(pool.get(c.cardId))).map(c => c.iid);\n  return dealAttackDamageToOwnPokemon(addLog(state, '一同爆炸：自己的場上飄飄球/隨風球各受到 30 點傷害', aIdx), aIdx, iids, 30, pool, '一同爆炸');\n});\n",
    "\nregPost('隨風球|一同爆炸', (state, aIdx, pool) => {\n  const s = updatePlayer(state, aIdx, p => {\n    const hit = (c: CardInstance): CardInstance => isDriftloonLine(pool.get(c.cardId)) ? { ...c, damage: (c.damage ?? 0) + 30 } : c;\n    return { ...p, active: p.active ? hit(p.active) : p.active, bench: p.bench.map(hit) };\n  });\n  return addLog(s, '一同爆炸：自己的場上飄飄球/隨風球各受到 30 點傷害', aIdx);\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2760_h_wave3_complex.ts": {
  "marker": "\n  if (opts.length === 0) return addLog(state, '掃除：對手場上無可丟棄的道具', aIdx);\n  opts.push({ id: 'end', text: '✋ 不丟棄' });   // ⭐v6.771 招式「選擇最多」可以選 0（判定第 9 題）\n  return withPending(addLog(state, '掃除：從對手場上選 1 張道具丟棄（最多 2 張）', aIdx), {\n",
  "pairs": [
   [
    "\n  if (opts.length === 0) return addLog(state, '掃除：對手場上無可丟棄的道具', aIdx);\n  opts.push({ id: 'end', text: '✋ 不丟棄' });   // ⭐v6.771 招式「選擇最多」可以選 0（判定第 9 題）\n  return withPending(addLog(state, '掃除：從對手場上選 1 張道具丟棄（最多 2 張）', aIdx), {\n",
    "\n  if (opts.length === 0) return addLog(state, '掃除：對手場上無可丟棄的道具', aIdx);\n  return withPending(addLog(state, '掃除：從對手場上選 1 張道具丟棄（最多 2 張）', aIdx), {\n"
   ],
   [
    "\n  const choice = iids[0];\n  if (choice === 'end') return addLog(state, params?.picksLeft === 2 ? '掃除：玩家選擇不丟棄' : '掃除：玩家選擇不丟第 2 張', aIdx);\n  const segs = choice.split(':');\n",
    "\n  const choice = iids[0];\n  if (choice === 'end') return addLog(state, '掃除：玩家選擇不丟第 2 張', aIdx);\n  const segs = choice.split(':');\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2930_high_use_abilities.ts": {
  "marker": "\n    params: {\n      allowSkipZero: true,   // ⭐v6.771（站長 2026-12-27 判定第 ⑤ 題；手冊 E-33）：從手牌選「最多 N 張」的特性可以選 0\n      validIids: fireEnergies.map(c => c.iid),\n",
  "pairs": [
   [
    "\n    params: {\n      allowSkipZero: true,   // ⭐v6.771（站長 2026-12-27 判定第 ⑤ 題；手冊 E-33）：從手牌選「最多 N 張」的特性可以選 0\n      validIids: fireEnergies.map(c => c.iid),\n",
    "\n    params: {\n      validIids: fireEnergies.map(c => c.iid),\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v2995_g4_wave1.ts": {
  "marker": "\n\nimport { tryPromptPromoteActive, promptPromoteAfterThen } from '../_shared';\nimport { canApplyEffectToTarget } from '../../defense'; // v5.839 換位免疫 gate\n",
  "pairs": [
   [
    "\n\nimport { tryPromptPromoteActive, promptPromoteAfterThen } from '../_shared';\nimport { canApplyEffectToTarget } from '../../defense'; // v5.839 換位免疫 gate\n",
    "\n\nimport { tryPromptPromoteActive } from '../_shared';\nimport { canApplyEffectToTarget } from '../../defense'; // v5.839 換位免疫 gate\n"
   ],
   [
    "\n  // v5.248：對手沒備戰可換的兩條 return 出口前先 prompt (此時 pendingSelection 未 set)\n  if (!dp.active) return promptPromoteAfterThen(addLog(st, '激流旋渦：對手戰鬥場無寶可夢，跳過', idx), idx, pool);\n  if (dp.bench.length === 0) {\n    return promptPromoteAfterThen(addLog(st, '激流旋渦：對手備戰區無寶可夢可互換', idx), idx, pool);\n  }\n",
    "\n  // v5.248：對手沒備戰可換的兩條 return 出口前先 prompt (此時 pendingSelection 未 set)\n  if (!dp.active) return tryPromptPromoteActive(addLog(st, '激流旋渦：對手戰鬥場無寶可夢，跳過', idx), idx, pool);\n  if (dp.bench.length === 0) {\n    return tryPromptPromoteActive(addLog(st, '激流旋渦：對手備戰區無寶可夢可互換', idx), idx, pool);\n  }\n"
   ],
   [
    "\n  if (dp.active) { const _g = canApplyEffectToTarget(st, idx, dp.active, pool.get(dp.active.cardId), 'ability-effect', pool);\n    if (_g.blocked) return promptPromoteAfterThen(addLog(st, `激流旋渦：對手 ${_g.reason}（不被換位）`, idx), idx, pool); }\n  st = addLog(st, '激流旋渦：對手選 1 隻自方備戰寶可夢與戰鬥場互換', idx);\n  // ⭐v6.771（站長 2026-12-27 判定第 7 題）：上場時特性以上場當下判斷，對手換完再問\n  return promptPromoteAfterThen(withPending(st, {\n    // 由對手選自己的備戰，所以 actorIdx = dIdx\n",
    "\n  if (dp.active) { const _g = canApplyEffectToTarget(st, idx, dp.active, pool.get(dp.active.cardId), 'ability-effect', pool);\n    if (_g.blocked) return tryPromptPromoteActive(addLog(st, `激流旋渦：對手 ${_g.reason}（不被換位）`, idx), idx, pool); }\n  st = addLog(st, '激流旋渦：對手選 1 隻自方備戰寶可夢與戰鬥場互換', idx);\n  return withPending(st, {\n    // 由對手選自己的備戰，所以 actorIdx = dIdx\n"
   ],
   [
    "\n    params: { validIids: dp.bench.map(c => c.iid) },\n  }), idx, pool);\n});\n",
    "\n    params: { validIids: dp.bench.map(c => c.iid) },\n  });\n});\n"
   ],
   [
    "\n  st = addLog(st, `激流旋渦：對手 ${oldName} ↔ ${newName} 互換完成`, dIdx);\n  // ⭐v6.771：大劍鬼方的上場時特性在換上場當下就判斷並排隊（promptPromoteAfterThen），這裡不再重判。\n  return updatePlayer(st, dIdx, pl => ({ ...pl, active: newActive, bench: newBench }));\n});\n",
    "\n  st = addLog(st, `激流旋渦：對手 ${oldName} ↔ ${newName} 互換完成`, dIdx);\n  // v5.248：對手換場完成後 prompt 大劍鬼方 (= 1 - dIdx) 的上場特性\n  //   (大劍鬼方在 samurott-vortex-self 階段已 set movedToActiveThisTurn=true,\n  //    helper 內 check 仍 true → 觸發 prompt)\n  const sajuIdx = (1 - dIdx) as 0 | 1;\n  return tryPromptPromoteActive(\n    updatePlayer(st, dIdx, pl => ({ ...pl, active: newActive, bench: newBench })),\n    sajuIdx, pool,\n  );\n});\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v3000_g3_wave2.ts": {
  "marker": "\nimport type { Card } from '$lib/cards/types';\nimport { regR, updatePlayer, addLog, withPending, fireOnHandEnergyAttached, fireSpecialEnergyOnHandAttach } from '../_shared';  // v5.464：潛者捕捉確認選單 resolver；⭐v6.540 從手牌附能的反應順序\n// ⭐ v6.196：特性生效性中央述詞（取代本檔原本的 local hasAbilityOnSide/hasAbilityOnActive）\n",
  "pairs": [
   [
    "\nimport type { Card } from '$lib/cards/types';\nimport { regR, updatePlayer, addLog, withPending, fireOnHandEnergyAttached, fireSpecialEnergyOnHandAttach } from '../_shared';  // v5.464：潛者捕捉確認選單 resolver；⭐v6.540 從手牌附能的反應順序\n// ⭐ v6.196：特性生效性中央述詞（取代本檔原本的 local hasAbilityOnSide/hasAbilityOnActive）\n",
    "\nimport type { Card } from '$lib/cards/types';\nimport { regR, updatePlayer, addLog, withPending, fireOnHandEnergyAttached } from '../_shared';  // v5.464：潛者捕捉確認選單 resolver；⭐v6.540 從手牌附能的反應順序\n// ⭐ v6.196：特性生效性中央述詞（取代本檔原本的 local hasAbilityOnSide/hasAbilityOnActive）\n"
   ],
   [
    "\n  const choice = (iids ?? [])[0];\n  const koName = (params?.koName as string | undefined) ?? '?';\n  // >>> v6771-diver-from-discard\n  // ⭐v6.771 與沉重接力棒排過順序的那一種：能量已在棄牌區，只記 iid（剩下的才放回手牌）\n  if (Array.isArray(params?.heldIids)) {\n    const ids = params.heldIids as string[];\n    const back = state.players[idx].discard.filter(c => ids.includes(c.iid));\n    if (choice !== 'yes' || back.length === 0) {\n      return addLog(state, `「潛者捕捉」：選擇不回手 → ${back.length} 張「基本【水】能量」留在棄牌區`, idx);\n    }\n    return updatePlayer(addLog(state, `「潛者捕捉」：將 ${koName} 身上的「基本【水】能量」${back.length} 張放回手牌`, idx),\n      idx, p => ({ ...p, hand: [...p.hand, ...back], discard: p.discard.filter(c => !ids.includes(c.iid)) }));\n  }\n  // <<< v6771-diver-from-discard\n  const held = (params?.heldEnergy as CardInstance[] | undefined) ?? [];\n  if (held.length === 0) return state;\n",
    "\n  const choice = (iids ?? [])[0];\n  const held = (params?.heldEnergy as CardInstance[] | undefined) ?? [];\n  const koName = (params?.koName as string | undefined) ?? '?';\n  if (held.length === 0) return state;\n"
   ],
   [
    "\n): GameState {\n  state = fireSpecialEnergyOnHandAttach(state, attacherIdx, targetIid, pool, n);   // ⭐v6.771 特殊能量「從手牌附於…時」（第 3 題）\n  const cmp = handAttachOrderOutcomes(state, attacherIdx, targetIid, pool, n);\n",
    "\n): GameState {\n  const cmp = handAttachOrderOutcomes(state, attacherIdx, targetIid, pool, n);\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v3050_deferred_wave_a.ts": {
  "marker": "\n      label: '返回重載',\n      allowSkipZero: true,   // ⭐v6.771（站長 2026-12-27 判定第 ⑤ 題；手冊 E-33）\n    },\n",
  "pairs": [
   [
    "\n      label: '返回重載',\n      allowSkipZero: true,   // ⭐v6.771（站長 2026-12-27 判定第 ⑤ 題；手冊 E-33）\n    },\n",
    "\n      label: '返回重載',\n    },\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/v6191_new_printings.ts": {
  "marker": "\n  if (megaExKOdInLastOppTurn(st, idx) <= 0) return false;\n  return megaExOnOwnField(st, idx, pool).length > 0;\n",
  "pairs": [
   [
    "\n  if (megaExKOdInLastOppTurn(st, idx) <= 0) return false;\n  return megaExOnOwnField(st, idx, pool).length > 0;\n",
    "\n  if (megaExKOdInLastOppTurn(st, idx) <= 0) return false;\n  if (st.players[idx].deck.length === 0) return false;\n  return megaExOnOwnField(st, idx, pool).length > 0;\n"
   ]
  ]
 },
 "src/lib/game/effects/cards/white_lily_akamatsu.ts": {
  "marker": "\n//   2d. 場上無寶可夢（罕見邊界）：全部退回手牌當 fallback\nreg('赤松', (st, idx) => {\n",
  "pairs": [
   [
    "\n//   2d. 場上無寶可夢（罕見邊界）：全部退回手牌當 fallback\nreg('赤松', (st, idx) => {\n",
    "\n//   2d. 場上無寶可夢（罕見邊界）：全部退回手牌當 fallback\nregG('赤松', (st, idx) => st.players[idx].deck.length > 0);\nreg('赤松', (st, idx) => {\n"
   ]
  ]
 },
 "src/lib/game/effects/swap-immune.ts": {
  "marker": "\nimport { addLog } from './_shared';\nimport { isImmuneToOppTrainer } from './cards/v3060_deferred_wave_b';\nimport { isImmuneToOppSupporter } from './cards/v3080_deferred_wave_c';\nimport { TRAINER_TARGETS, type OppTargets, type OppTrainerKind, type SupporterEffectSource } from '../trainer-target-registry';\n\n",
  "pairs": [
   [
    "\nimport { addLog } from './_shared';\nimport { isImmuneToOppTrainer } from './cards/v3060_deferred_wave_b';\nimport { isImmuneToOppSupporter } from './cards/v3080_deferred_wave_c';\nimport { TRAINER_TARGETS, type OppTargets, type OppTrainerKind, type SupporterEffectSource } from '../trainer-target-registry';\n\n",
    "\nimport { addLog } from './_shared';\n\n"
   ],
   [
    "\n * resolver：選到 params.immuneIids 裡的那隻 ⇒ 不互換（據實 log）；否則回 null（呼叫端照常互換）。\n *   沒帶 immuneIids 的呼叫端 ⇒ 一律回 null，行為不變。\n */\n",
    "\n * resolver：選到 params.immuneIids 裡的那隻 ⇒ 不互換（據實 log）；否則回 null（呼叫端照常互換）。\n *   沒帶 immuneIids 的呼叫端（老大的指令等支援者）⇒ 一律回 null，行為不變。\n */\n"
   ],
   [
    "\n): GameState | null {\n  return immuneTargetPick(st, actorIdx, iids, params, pool, label ?? '', '不會互換');\n}\n\n// >>> v6771-trainer-targets\n/**\n * ⭐v6.771（站長 2026-12-27 判定第 9、⑩、33 題）物品／支援者「選擇對手的寶可夢（或牠身上的東西）」的**唯一一份**目標判準。\n *   ・不受對手物品／支援者效果影響的寶可夢（緊張感／融合為雪；支援者另有鰭之守護／廣域堡壘）**可以選**，選了沒有效果；\n *     對手只剩這種目標時卡片照樣可以使用（手冊 E-29、Q&A 葉隱披風 × 老大的指令「可以」、化隱 × 大力捕捉器「可以選、不能互換」）。\n *   ・完全沒有目標 ⇒ 不能使用（Q&A 頂尖捕捉器：對手沒有備戰寶可夢「不可以」）。\n *   用法：卡檔 regTrainerTargets(卡名, 規格)（trainer-target-registry.ts）；regG 問 `.validIids.length > 0`、reg 把 trainerTargetParams 放進 pending（畫面標「🛡 不受影響」、\n *   AI 有其他目標時不選）、resolver 先問 immuneTargetPick；AI 要不要打出問 trainerTargetsWasted。\n *   新卡只要登記規格，黃框／候選／標示／AI 全部自動一致。\n */\n\n/** 對手這隻寶可夢不受「從手牌使出的物品／支援者卡」效果影響嗎？ */\nexport function immuneToOppTrainerKind(\n  st: GameState, actorIdx: 0 | 1, pk: CardInstance, pool: Map<string, Card>, kind: OppTrainerKind, src?: SupporterEffectSource,\n): boolean {\n  const dIdx = (1 - actorIdx) as 0 | 1;\n  return kind === 'item' ? isImmuneToOppTrainer(st, dIdx, pk, pool) : isImmuneToOppSupporter(st, dIdx, pk, pool, src);\n}\nexport function trainerTargets(\n  name: string, st: GameState, idx: 0 | 1, pool: Map<string, Card>, src?: SupporterEffectSource,\n): OppTargets {\n  const spec = TRAINER_TARGETS.get(name);\n  if (!spec) return { validIids: [], immuneIids: [] };\n  if ('options' in spec) return spec.options(st, idx, pool);\n  const opp = st.players[(1 - idx) as 0 | 1];\n  const all = (spec.scope === 'field' && opp.active ? [opp.active, ...opp.bench] : opp.bench).filter(pk => spec.want(pk, pool));\n  return {\n    validIids: all.map(pk => pk.iid),\n    immuneIids: all.filter(pk => immuneToOppTrainerKind(st, idx, pk, pool, spec.kind, src)).map(pk => pk.iid),\n  };\n}\n/** pending.params 要帶的欄位 */\nexport function trainerTargetParams(name: string, t: OppTargets): { validIids: string[]; immuneIids: string[]; immuneBy: string } {\n  return { ...t, immuneBy: TRAINER_TARGETS.get(name)?.kind === 'supporter' ? '支援者卡' : '物品卡' };\n}\n/** AI：有登記目標、但沒有任何一個真的會受影響 ⇒ 打了等於白打。沒登記的卡一律 false。 */\nexport function trainerTargetsWasted(name: string, st: GameState, idx: 0 | 1, pool: Map<string, Card>): boolean {\n  if (!TRAINER_TARGETS.has(name)) return false;\n  const t = trainerTargets(name, st, idx, pool);\n  return t.validIids.every(i => t.immuneIids.includes(i));\n}\n/** resolver：選到 params.immuneIids 裡的寶可夢 ⇒ 據實 log、什麼都不做；否則回 null（呼叫端照常處理）。 */\nexport function immuneTargetPick(\n  st: GameState, actorIdx: number, iids: readonly string[], params: unknown, pool: Map<string, Card>, label: string, tail: string,\n): GameState | null {\n  const { immuneIids: immune, immuneBy } = (params ?? {}) as { immuneIids?: unknown; immuneBy?: string };\n  const pick = iids[0];\n  if (!Array.isArray(immune) || pick == null || !immune.includes(pick)) return null;\n  const opp = st.players[1 - actorIdx];\n  const b = opp.active?.iid === pick ? opp.active : opp.bench.find(x => x.iid === pick);\n  const name = b ? (pool.get(b.cardId)?.name ?? '該寶可夢') : '該寶可夢';\n  return addLog(st, `${label ? label + '：' : ''}${name} 不受對手${immuneBy ?? '特性'}的效果影響，${tail}`, actorIdx as 0 | 1);\n}\n// <<< v6771-trainer-targets\n",
    "\n): GameState | null {\n  const immune = (params as { immuneIids?: unknown } | undefined)?.immuneIids;\n  const pick = iids[0];\n  if (!Array.isArray(immune) || pick == null || !immune.includes(pick)) return null;\n  const b = st.players[1 - actorIdx].bench.find(x => x.iid === pick);\n  const name = b ? (pool.get(b.cardId)?.name ?? '該寶可夢') : '該寶可夢';\n  return addLog(st, `${label ? label + '：' : ''}${name} 不受對手特性的效果影響，不會互換`, actorIdx as 0 | 1);\n}\n"
   ]
  ]
 },
 "src/lib/game/engine.ts": {
  "marker": "\nimport { promoteWaitSeat } from './modal-slots';   // ⭐v6.539 雙方同時補位的順序（leaf，唯一判準）\nimport { quickRhythmUsable, bigWingUsable, toolAttackUsableBy, abilityDeckUsable, stadiumDeckUsable } from './usable-gates'; // ⭐v6.528 快節奏／大飛翅 gate 唯一判準（leaf）\nimport { ancientKey, isPlayerLevelAttackOnCooldown } from './player-attack-cooldown';   // ⭐v6.435 leaf（玩家層級冷卻唯一判準）\n",
  "pairs": [
   [
    "\nimport { promoteWaitSeat } from './modal-slots';   // ⭐v6.539 雙方同時補位的順序（leaf，唯一判準）\nimport { quickRhythmUsable, bigWingUsable, toolAttackUsableBy, abilityDeckUsable, stadiumDeckUsable } from './usable-gates'; // ⭐v6.528 快節奏／大飛翅 gate 唯一判準（leaf）\nimport { ancientKey, isPlayerLevelAttackOnCooldown } from './player-attack-cooldown';   // ⭐v6.435 leaf（玩家層級冷卻唯一判準）\n",
    "\nimport { promoteWaitSeat } from './modal-slots';   // ⭐v6.539 雙方同時補位的順序（leaf，唯一判準）\nimport { quickRhythmUsable, bigWingUsable, toolAttackUsableBy } from './usable-gates'; // ⭐v6.528 快節奏／大飛翅 gate 唯一判準（leaf）\nimport { ancientKey, isPlayerLevelAttackOnCooldown } from './player-attack-cooldown';   // ⭐v6.435 leaf（玩家層級冷卻唯一判準）\n"
   ],
   [
    "\n  koDefenderSidePrizeModifiers, koPrizeFormulaLog,  // ⭐v6.471 KO 獎賞防守方側修正中央管線（張數與 log 同一份資料）\n  PASSIVE_ON_DAMAGED, ON_DAMAGED_TOUCH, PASSIVE_PREVENT_PRIZE, PASSIVE_ATTACKER_BUFF,\n  // >>> v6407-engine-imports\n",
    "\n  koDefenderSidePrizeModifiers, koPrizeFormulaLog,  // ⭐v6.471 KO 獎賞防守方側修正中央管線（張數與 log 同一份資料）\n  PASSIVE_ON_DAMAGED, PASSIVE_PREVENT_PRIZE, PASSIVE_ATTACKER_BUFF,\n  // >>> v6407-engine-imports\n"
   ],
   [
    "\n  BENCH_PLACE_TRIGGERS, JAMMING_TOWER_STADIUMS, ROCKET_WATCHTOWER_STADIUMS, BENCH_PROTECTION_STADIUMS,\n  SPECIAL_ENERGY_HP_BONUS, SPECIAL_ENERGY_RETREAT_MOD,\n",
    "\n  BENCH_PLACE_TRIGGERS, JAMMING_TOWER_STADIUMS, ROCKET_WATCHTOWER_STADIUMS, BENCH_PROTECTION_STADIUMS,\n  SPECIAL_ENERGY_ATTACH,\n  SPECIAL_ENERGY_HP_BONUS, SPECIAL_ENERGY_RETREAT_MOD,\n"
   ],
   [
    "\n  const newState: GameState = addPrivateLog(\n    noteBlindKoPrizeTaken({ ...state, players: newPlayers2, pendingPrizes: newPP }, ownerIdx, taken.length, pool),   // ⭐v6.771\n    `${taker.name} 取得了 ${taken.length} 張獎賞卡：${takenNames}（剩餘 ${taker.prizes.length} 張）`,\n",
    "\n  const newState: GameState = addPrivateLog(\n    { ...state, players: newPlayers2, pendingPrizes: newPP },\n    `${taker.name} 取得了 ${taken.length} 張獎賞卡：${takenNames}（剩餘 ${taker.prizes.length} 張）`,\n"
   ],
   [
    "\n// helper 定義在 effects/_shared.ts；engine / effects 兩邊共用一份。\nimport { sameEvoName, canEvolveOnto, recordOppKO, isAbilityBlockedByOakEye, getAllAttachedTools, reconcileMultiToolRelay , cardLink, addPrivateLog, addToolDiscardLog, hasStatusInAnySlot, resolveInfiniteShadowKo, toBareCard, ATTACK_AFTER_KO, getAttackPost } from './effects/_shared'; // v5.842 跨三槽狀態讀取\nimport { migrateCardId } from '../decks/cardIdMigration'; // v5.336：對戰咽喉點再 migrate 舊 M5 jp id\nimport { addPendingPrize, noteBlindKoPrizeTaken, getPendingPrize, hasAnyPendingPrize, getAbilityFn, hasAbilityFn, discardIllegalRocketEnergy, updatePlayer } from './effects/_shared';\nimport { withAttackDamageTaken, withPending } from './effects/_shared';\n",
    "\n// helper 定義在 effects/_shared.ts；engine / effects 兩邊共用一份。\nimport { sameEvoName, canEvolveOnto, recordOppKO, isAbilityBlockedByOakEye, getAllAttachedTools, reconcileMultiToolRelay , cardLink, addPrivateLog, addToolDiscardLog, hasStatusInAnySlot, resolveInfiniteShadowKo, toBareCard, ATTACK_AFTER_KO } from './effects/_shared'; // v5.842 跨三槽狀態讀取\nimport { migrateCardId } from '../decks/cardIdMigration'; // v5.336：對戰咽喉點再 migrate 舊 M5 jp id\nimport { addPendingPrize, getPendingPrize, hasAnyPendingPrize, getAbilityFn, hasAbilityFn, discardIllegalRocketEnergy, updatePlayer } from './effects/_shared';\nimport { withAttackDamageTaken, withPending } from './effects/_shared';\n"
   ],
   [
    "\nimport { koTargetAfterAttackDamage, koAttackerAfterRetaliation } from './effects';\nimport { blindKoNoPrizeNote, markBlindKoNoPrize, arrangeKoEnergyOrder, blindKoHolderEffective, markAncientEnergyUsed, holdBlindKoPrize, holdBlindKoVerdict, settleBlindKoPrizes, koPrizeLogText, attackerKoBonusPrizes } from './effects';   // ⭐v6.672 九尾｜障眼法（任何原因昏厥都擋，唯一判準）\nimport { miracleKissOnActiveFaint } from './effects';   // ⭐v6.493 奇跡之吻唯一入口（任何原因的戰鬥寶可夢昏厥）   // ⭐v6.490 備戰昏厥共用（受害者被效果換到備戰區後才昏厥）\n",
    "\nimport { koTargetAfterAttackDamage, koAttackerAfterRetaliation } from './effects';\nimport { blindKoNoPrizeNote, markBlindKoNoPrize } from './effects';   // ⭐v6.672 九尾｜障眼法（任何原因昏厥都擋，唯一判準）\nimport { miracleKissOnActiveFaint } from './effects';   // ⭐v6.493 奇跡之吻唯一入口（任何原因的戰鬥寶可夢昏厥）   // ⭐v6.490 備戰昏厥共用（受害者被效果換到備戰區後才昏厥）\n"
   ],
   [
    "\n//   askUseRetreatToBenchAbility：開 modal-choice 詢問玩家是否使用該特性（仿 askUsePlayAbility）\nimport { ON_RETREAT_TO_BENCH_ABILITIES, retreatToBenchAbilityReady, isBenchProtected, applyStatusToOppActive } from './effects';\nimport { askUseRetreatToBenchAbility } from './effects/cards/v3050_deferred_wave_a';\n",
    "\n//   askUseRetreatToBenchAbility：開 modal-choice 詢問玩家是否使用該特性（仿 askUsePlayAbility）\nimport { ON_RETREAT_TO_BENCH_ABILITIES, isBenchProtected, applyStatusToOppActive } from './effects';\nimport { askUseRetreatToBenchAbility } from './effects/cards/v3050_deferred_wave_a';\n"
   ],
   [
    "\nfunction koSweepLogLine(\n  inst: CardInstance, name: string, where: '戰鬥場' | '備戰位', hp: number, prizes: number, held = false,\n): string {\n",
    "\nfunction koSweepLogLine(\n  inst: CardInstance, name: string, where: '戰鬥場' | '備戰位', hp: number, prizes: number,\n): string {\n"
   ],
   [
    "\n  if (inst._faintReason) {\n    return `${inst._faintReason}：${who} 昏厥！（${where}）${held ? koPrizeLogText(0, true) : `對手獲得 ${prizes} 張獎賞卡`}`;\n  }\n  return `⚠️ 系統昏厥檢查：${who} 昏厥（${where}，傷害 ${inst.damage} ≥ HP ${hp}）${koPrizeLogText(prizes, held)}`;\n}\n",
    "\n  if (inst._faintReason) {\n    return `${inst._faintReason}：${who} 昏厥！（${where}）對手獲得 ${prizes} 張獎賞卡`;\n  }\n  return `⚠️ 系統昏厥檢查：${who} 昏厥（${where}，傷害 ${inst.damage} ≥ HP ${hp}）+${prizes} 張獎賞卡`;\n}\n"
   ],
   [
    "\n    ? updatedActive.deferredPrizeBonusThisTurn : 0;\n  // ⭐v6.771（站長 2026-12-27 判定第 8／⑪ 題）：攻擊方側的「多獲得」（白蕾雅／巴貝娜與荷蓮娜／貪婪食客）走中央 attackerKoBonusPrizes，\n  //   一律照宣告招式當下的攻擊方判斷（使用招式的寶可夢同時昏厥／離場也照算）；effects.koPrizesAdjusted 呼叫同一支。\n  const _atkBonus = attackerKoBonusPrizes(newState, aIdx, _attackerIidSnapshot, attackerCard, updatedActive, defenderCard, true, pool);\n  const _atkBonusSum = _atkBonus.reduce((a, m) => a + m.delta, 0);\n  // v2.103 古舊能量（ACE SPEC）／v2.260 每場每方 1 次 —— ⭐v6.471 起在上方 koDefenderSidePrizeModifiers 計算\n",
    "\n    ? updatedActive.deferredPrizeBonusThisTurn : 0;\n  // Wave 43：白蕾雅 — 本回合，攻擊方使用「太晶」寶可夢招式 KO 對手戰鬥位 → +1 獎賞卡。\n  // 條件：aIdx 玩家本回合有 teraKoBonusPrizeThisTurn 旗標，且攻擊方 active 為太晶寶可夢。\n  // v2.48：scraper 把太晶從 attacks[] 抽出，改查 card.tags 欄位。\n  let whiteLilyBonus = 0;\n  if (newState.players[aIdx].teraKoBonusPrizeThisTurn) {\n    const atkActive = _v6490AtkInst(newState);\n    const atkCard = atkActive ? pool.get(atkActive.cardId) : null;\n    const isTera = !!atkCard?.tags?.includes('太晶');\n    if (isTera) whiteLilyBonus = 1;\n  }\n  // v2.185：巴貝娜與荷蓮娜 — 本回合，攻擊方「N 的」寶可夢招式 KO 對手戰鬥位 → +3 獎賞卡。\n  let bagonElenaBonus = 0;\n  if (newState.players[aIdx].bagonElenaThisTurn) {\n    const atkActive = _v6490AtkInst(newState);\n    const atkCard = atkActive ? pool.get(atkActive.cardId) : null;\n    if (atkCard?.name?.startsWith('N的')) bagonElenaBonus = 3;\n  }\n  // v2.93a：三首惡龍ex｜貪婪食客 — 若招式 KO 對手【基礎】寶可夢 → +1 獎賞卡\n  // 卡面：「若對手的【基礎】寶可夢因這隻寶可夢使用的招式的傷害而【昏厥】了，則多獲得 1 張獎賞卡。」\n  // 條件：attacker 必須是擁有「貪婪食客」特性的寶可夢（即場上 active 為三首惡龍ex）；\n  //       且被 KO 的對手寶可夢 subtype === 'Basic'。\n  let greedyGourmetBonus = 0;\n  const atkActiveGG = _v6490AtkInst(newState);\n  const atkCardGG = atkActiveGG ? pool.get(atkActiveGG.cardId) : null;\n  // v5.483：原 subtype==='Basic' 對「基礎 ex」(如喵喵ex subtype='ex')失效 → 只給 base 2 不 +1。\n  // ⭐ v6.250：改走**場上視角**的中央述詞 isBasicPokemonOnField —— 被 KO 的是**場上**那隻，\n  //   化石在場上就是【基礎】寶可夢（官方 PTCG_RULES.json id 783/787），原本 isBasicPokemonCard\n  //   會把化石判成 Trainer 而漏掉 +1。updatedActive 是加完傷害的被 KO instance（帶 fossilOnField）。\n  // ⭐ v6.196：三首惡龍ex stage=Stage2 進化＋ex 規則寶可夢 ⇒ 熔岩洞／初始化 應消除貪婪食客。\n  if (hasEffectiveAbilityByInst(newState, aIdx, atkActiveGG, pool, '貪婪食客')\n      && isBasicPokemonOnField(updatedActive, defenderCard)) {\n    greedyGourmetBonus = 1;\n  }\n  // v2.103 古舊能量（ACE SPEC）／v2.260 每場每方 1 次 —— ⭐v6.471 起在上方 koDefenderSidePrizeModifiers 計算\n"
   ],
   [
    "\n  // >>> v6672-blind-ko-main\n  // ⭐v6.771 障眼法：張數照算，獎賞等昏厥時的效果處理完再判（holdBlindKoPrize → 動作出口 settleBlindKoPrizes）\n  const _blindHeld = blindKoHolderEffective(newState, koInst, defenderCard, dIdx, pool);\n  // <<< v6672-blind-ko-main\n",
    "\n  // >>> v6672-blind-ko-main\n  { const _bn = blindKoNoPrizeNote(newState, koInst, defenderCard, dIdx, pool);\n    if (_bn) { preventPrizeAll = true; newState = markBlindKoNoPrize(newState, _bn, dIdx, true); } }\n  // <<< v6672-blind-ko-main\n"
   ],
   [
    "\n  const prizes = preventPrizeAll ? 0\n    : Math.max(0, basePrizes + _v6471ModSum + deferredBonus + _atkBonusSum + togekissBonus + _v6259Victim.adjust);\n  // ⭐v6.471：每一個防守方側修正各印一行（來源＝真正的卡名），再印一行標出處的算式。\n",
    "\n  const prizes = preventPrizeAll ? 0\n    : Math.max(0, basePrizes + _v6471ModSum + deferredBonus + whiteLilyBonus + bagonElenaBonus + greedyGourmetBonus + togekissBonus + _v6259Victim.adjust);\n  // ⭐v6.471：每一個防守方側修正各印一行（來源＝真正的卡名），再印一行標出處的算式。\n"
   ],
   [
    "\n    }\n    for (const m of _atkBonus) newState = addLog(newState, m.log, aIdx);\n    const _formula = koPrizeFormulaLog(basePrizes, [\n",
    "\n    }\n    if (whiteLilyBonus > 0) {\n      newState = addLog(newState, `「白蕾雅」效果發動：太晶寶可夢的招式讓對手的戰鬥寶可夢昏厥 +${whiteLilyBonus} 張獎賞卡`, aIdx);\n    }\n    if (bagonElenaBonus > 0) {\n      newState = addLog(newState, `「巴貝娜與荷蓮娜」效果發動：「N 的」寶可夢的招式讓對手的戰鬥寶可夢昏厥 +${bagonElenaBonus} 張獎賞卡`, aIdx);\n    }\n    if (greedyGourmetBonus > 0) {\n      newState = addLog(newState, `「貪婪食客」啟動：${attackerCard.name} 的招式讓對手的【基礎】寶可夢昏厥 → ${attacker.name} 多獲得 ${greedyGourmetBonus} 張獎賞卡`, aIdx);\n    }\n    const _formula = koPrizeFormulaLog(basePrizes, [\n"
   ],
   [
    "\n      { label: '多餘花粉', delta: deferredBonus },\n      ..._atkBonus,\n      { label: '奇跡之吻', delta: togekissBonus },\n",
    "\n      { label: '多餘花粉', delta: deferredBonus },\n      { label: '白蕾雅', delta: whiteLilyBonus },\n      { label: '巴貝娜與荷蓮娜', delta: bagonElenaBonus },\n      { label: '貪婪食客', delta: greedyGourmetBonus },\n      { label: '奇跡之吻', delta: togekissBonus },\n"
   ],
   [
    "\n  // v2.260 Bug #4：若古舊能量這次有 -1，per-player flag 設為 true（之後不再 -1）\n  // ⭐v6.771（站長 2026-12-27 判定第 ⑦ 題，推翻 v6.473 的 2026-10-04 裁定）：脆弱蛻殼／障眼法讓獎賞變 0 張時，古舊能量仍算用掉（與 effects.koPrizesAdjusted 同一支寫入）。\n  newState = { ...newState, players: defPlayers, turnPhase: 'end', ancientEnergyMinusOneUsed: newState.ancientEnergyMinusOneUsed ?? [false, false] };\n  if (ancientEnergyJustUsed) newState = markAncientEnergyUsed(newState, dIdx, preventPrizeAll ? defenderCard.name : undefined);\n  newState = _blindHeld ? holdBlindKoPrize(newState, dIdx, prizes, true, defenderCard.name) : addPendingPrize(newState, aIdx, prizes, pool);\n  // v2.246 KO cause tracking — 招式 KO 對手戰鬥位\n",
    "\n  // v2.260 Bug #4：若古舊能量這次有 -1，per-player flag 設為 true（之後不再 -1）\n  // ⭐v6.473 站長裁定（2026-10-04）：脫殼忍者「脆弱蛻殼」讓對手拿不到獎賞卡時，觸發的是脆弱蛻殼、不是古舊能量的效果\n  //   ⇒ 古舊能量的「每場 1 次」**不算用掉**（原本照樣寫成已生效；effects 側 koPrizesAdjusted 本來就不寫，兩條管線從此一致）。\n  const newAncientFlags: [boolean, boolean] = (ancientEnergyJustUsed && !preventPrizeAll)\n    ? (() => {\n        const f = [...(newState.ancientEnergyMinusOneUsed ?? [false, false])] as [boolean, boolean];\n        f[dIdx] = true;\n        return f;\n      })()\n    : (newState.ancientEnergyMinusOneUsed ?? [false, false]);\n  newState = {\n    ...newState, players: defPlayers,\n    turnPhase: 'end',\n    ancientEnergyMinusOneUsed: newAncientFlags,\n  };\n  newState = addPendingPrize(newState, aIdx, prizes, pool);\n  // v2.246 KO cause tracking — 招式 KO 對手戰鬥位\n"
   ],
   [
    "\n  //    且算式先出現「+1（白蕾雅）」、來源說明在後）。\n  if (_blindHeld) {\n    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！${koPrizeLogText(prizes, true)}。`, null);\n  } else if (prizes > 0) {\n    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！${attacker.name} 取得 ${prizes} 張獎賞卡。`, null);\n",
    "\n  //    且算式先出現「+1（白蕾雅）」、來源說明在後）。\n  if (prizes > 0) {\n    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！${attacker.name} 取得 ${prizes} 張獎賞卡。`, null);\n"
   ],
   [
    "\nconst STATUS_ON_DAMAGED_SOURCES: ReadonlySet<string> = new Set(['毒刺', '灼熱之軀', '火箭隊的催眠裝置']);\n// >>> v6771-on-damaged-steps\ninterface OnDamagedStep { id: string; name: string; kind: string; run: (v: GameState) => GameState }\n/**\n * ⭐v6.771 一筆受傷紀錄要跑的觸發，拆成一步一步（原 fireOnDamagedInView 的 ①～⑧，內容與預設順序不變），\n *   好讓持有者可以指定先後（站長 2026-12-27 判定第 15 題；進階手冊 E-03：數張卡同時生效時由受到攻擊的寶可夢持有人決定順序）。\n *   每一步執行時都重讀盤面（持有者現在的卡、道具／能量還在不在、特性有沒有效）。\n */\nfunction onDamagedSteps(v0: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench: boolean): OnDamagedStep[] {\n  const { aIdx, dIdx, baseDamage } = rec;\n  const holder0 = v0.players[dIdx].active;\n  const card0 = holder0 ? pool.get(holder0.cardId) : undefined;\n  if (!holder0 || !card0) return [];\n  // 讓攻擊方陷入特殊狀態的觸發：攻擊方在備戰 ⇒ 不會發生，回傳寫好說明的盤面；null ⇒ 照常處理\n  const statusSkipped = (v: GameState, name: string): GameState | null => {\n    if (!attackerOnBench || !STATUS_ON_DAMAGED_SOURCES.has(name)) return null;\n    // ⭐v6.534（v6.533 審查 P3-8）：火箭隊的催眠裝置只在持有者是「火箭隊的」寶可夢時才會發動（同 tools.ts 的判準）⇒ 不是的話不寫說明\n    const h = v.players[dIdx].active;\n    const silent = name === '火箭隊的催眠裝置' && !(h && isRocketTeamPokemonCard(pool.get(h.cardId)));   // 判準與 tools.ts 同一份\n    return silent ? v : addLog(v, `${name}：使出招式的寶可夢在備戰區，不會陷入特殊狀態`, dIdx);\n  };\n  const shine = (v: GameState) => isImmuneToOppAbilityEffect(v, dIdx, v.players[aIdx].active, pool, true);\n  const now = (v: GameState): { h: CardInstance; c: Card } | null => {\n    const h = v.players[dIdx].active; const c = h ? pool.get(h.cardId) : undefined;\n    return h && c ? { h, c } : null;\n  };\n  const abilityOn = (v: GameState, name: string) => {\n    const n = now(v);\n    return !!n?.c.abilities?.some(x => x.name === name) && isAbilityHolderEffective(v, n.h, n.c, dIdx, name, holderLoc, pool);\n  };\n  const out: OnDamagedStep[] = [];\n  // ① 道具（「在戰鬥場受到傷害時」：受傷當下在戰鬥場已由紀錄保證）——結算時還附著才算（扣殺能量 Q&A 同理）\n  for (const t of getAllAttachedTools(holder0)) {\n    const tool = pool.get(t.cardId);\n    const fn = tool ? TOOL_ON_DAMAGED.get(tool.name) : undefined;\n    if (!fn || !tool) continue;\n    out.push({ id: `tool:${t.iid}`, name: tool.name, kind: '寶可夢道具', run: v => {\n      if (isToolsJammed(v, pool) || !getAllAttachedTools(v.players[dIdx].active).some(x => x.iid === t.iid)) return v;\n      return statusSkipped(v, tool.name) ?? fn(v, dIdx, aIdx, baseDamage, pool, rec.attackerIid ?? undefined);\n    } });\n  }\n  // ② 特殊能量（扣殺能量）：官方 Q&A 戲法舞步／戲法斗篷 ⇒ 招式效果移走了就不放\n  for (const e of holder0.energyAttached) {\n    const ec = pool.get(e.cardId);\n    const fn = ec ? SPECIAL_ENERGY_ON_DAMAGED.get(ec.name) : undefined;\n    if (fn && ec) out.push({ id: `energy:${e.iid}`, name: ec.name, kind: '特殊能量', run: v =>\n      (v.players[dIdx].active?.energyAttached.some(x => x.iid === e.iid) ? fn(v, dIdx, aIdx, baseDamage, pool) : v) });\n  }\n  // ③ 受傷反擊特性（讀**現在的卡**：退化光線退化後的卡沒有該特性 ⇒ 不生效）\n  for (const ab of card0.abilities ?? []) {\n    const retal = PASSIVE_RETALIATION.get(ab.name);\n    if (retal) out.push({ id: `ability:${ab.name}`, name: ab.name, kind: '特性', run: v =>\n      (shine(v) || !abilityOn(v, ab.name) ? v : statusSkipped(v, ab.name) ?? retal(v, dIdx, pool, v.players[dIdx].active)) });\n  }\n  out.push({ id: 'blocked-log', name: '', kind: '', run: v => {\n    const n = now(v);\n    if (!n || !shine(v)) return v;\n    const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n      // >>> v6703-retaliation-at-hit\n      blockedRetaliationNames(v, dIdx, n.h, n.c, pool, 'damaged', rec.fieldWideQualifiedAtHit));\n      // <<< v6703-retaliation-at-hit\n    return msg ? addLog(v, msg, aIdx) : v;\n  } });\n  // ④ 警備濁霧（只作用在持有者自己這一側 ⇒ 攻擊方豁免不擋）\n  for (const ab of card0.abilities ?? []) {\n    const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);\n    if (fnOD) out.push({ id: `ability:${ab.name}`, name: ab.name, kind: '特性', run: v => (abilityOn(v, ab.name) ? fnOD(v, dIdx, aIdx, pool, now(v)!.c) : v) });\n  }\n  // ⑤ 卡面內建受傷反擊（陳舊的頭蓋化石）\n  out.push({ id: 'inherent', name: '', kind: '', run: v => { const n = now(v); return n ? applyInherentRetaliation(v, dIdx, n.c, pool, n.h) : v; } });\n  // ⑥ field-wide（怨恨旋渦／群聚反擊）：宣告當時的持有者快照由紀錄帶著\n  out.push({ id: 'field-wide', name: '', kind: '', run: v => {\n    if (shine(v) || !v.players[dIdx].active) return v;\n    const prev = v._attackTimeFieldWideRetal;\n",
    "\nconst STATUS_ON_DAMAGED_SOURCES: ReadonlySet<string> = new Set(['毒刺', '灼熱之軀', '火箭隊的催眠裝置']);\nfunction fireOnDamagedInView(v: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench = false): GameState {\n  const statusSkipped = (name: string): boolean => {\n    if (!attackerOnBench || !STATUS_ON_DAMAGED_SOURCES.has(name)) return false;\n    // ⭐v6.534（v6.533 審查 P3-8）：火箭隊的催眠裝置只在持有者是「火箭隊的」寶可夢時才會發動（同 tools.ts 的判準）⇒ 不是的話不寫說明\n    const h = v.players[rec.dIdx].active;\n    const silent = name === '火箭隊的催眠裝置' && !(h && isRocketTeamPokemonCard(pool.get(h.cardId)));   // 判準與 tools.ts 同一份\n    if (!silent) v = addLog(v, `${name}：使出招式的寶可夢在備戰區，不會陷入特殊狀態`, rec.dIdx);\n    return true;\n  };\n  const { aIdx, dIdx, baseDamage } = rec;\n  const holder0 = v.players[dIdx].active;\n  if (!holder0) return v;\n  const holderCard = pool.get(holder0.cardId);\n  if (!holderCard) return v;\n  // ⭐v6.534：在備戰受到傷害（狙擊）⇒ 只有不限戰鬥場的受傷反擊（ANYWHERE_RETALIATION：快掃拳返）\n  if (rec.benchHit) {\n    if (!holderCard.abilities || isImmuneToOppAbilityEffect(v, dIdx, v.players[aIdx].active, pool, true)) return v;\n    for (const ab of holderCard.abilities) {\n      if (!ANYWHERE_RETALIATION.has(ab.name)) continue;\n      if (!isAbilityHolderEffective(v, holder0, holderCard, dIdx, ab.name, holderLoc, pool)) continue;\n      const fn = PASSIVE_RETALIATION.get(ab.name);\n      if (fn && !statusSkipped(ab.name)) v = fn(v, dIdx, pool, v.players[dIdx].active);\n    }\n    return v;\n  }\n  const toolsJammed = isToolsJammed(v, pool);\n  // ① 道具（「在戰鬥場受到傷害時」：受傷當下在戰鬥場已由紀錄保證）——結算時還附著才算（扣殺能量 Q&A 同理）\n  if (!toolsJammed) {\n    for (const t of getAllAttachedTools(holder0)) {\n      const tool = pool.get(t.cardId);\n      const fn = tool ? TOOL_ON_DAMAGED.get(tool.name) : undefined;\n      if (!fn || !tool) continue;\n      const nowHolder = v.players[dIdx].active;\n      if (!nowHolder || !getAllAttachedTools(nowHolder).some(x => x.iid === t.iid)) continue;\n      if (statusSkipped(tool.name)) continue;\n      v = fn(v, dIdx, aIdx, baseDamage, pool, rec.attackerIid ?? undefined);\n    }\n  }\n  // ② 特殊能量（扣殺能量）：官方 Q&A 戲法舞步／戲法斗篷 ⇒ 招式效果移走了就不放\n  {\n    const nowHolder = v.players[dIdx].active;\n    for (const e of (nowHolder?.energyAttached ?? [])) {\n      const ec = pool.get(e.cardId);\n      const fn = ec ? SPECIAL_ENERGY_ON_DAMAGED.get(ec.name) : undefined;\n      if (fn) v = fn(v, dIdx, aIdx, baseDamage, pool);\n    }\n  }\n  // ③ 受傷反擊特性（讀**現在的卡**：退化光線退化後的卡沒有該特性 ⇒ 不生效）\n  const shine = isImmuneToOppAbilityEffect(v, dIdx, v.players[aIdx].active, pool, true);\n  {\n    const nowHolder = v.players[dIdx].active;\n    const nowCard = nowHolder ? pool.get(nowHolder.cardId) : undefined;\n    if (nowHolder && nowCard?.abilities && !shine) {\n      for (const ab of nowCard.abilities) {\n        if (!isAbilityHolderEffective(v, nowHolder, nowCard, dIdx, ab.name, holderLoc, pool)) continue;\n        const retal = PASSIVE_RETALIATION.get(ab.name);\n        if (retal && !statusSkipped(ab.name)) v = retal(v, dIdx, pool, v.players[dIdx].active);\n      }\n    } else if (nowHolder && nowCard && shine) {\n      const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n        // >>> v6703-retaliation-at-hit\n        blockedRetaliationNames(v, dIdx, nowHolder, nowCard, pool, 'damaged', rec.fieldWideQualifiedAtHit));\n        // <<< v6703-retaliation-at-hit\n      if (msg) v = addLog(v, msg, aIdx);\n    }\n    // ④ 警備濁霧（只作用在持有者自己這一側 ⇒ 攻擊方豁免不擋）\n    if (nowHolder && nowCard?.abilities) {\n      for (const ab of nowCard.abilities) {\n        const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);\n        if (fnOD && isAbilityHolderEffective(v, nowHolder, nowCard, dIdx, ab.name, holderLoc, pool)) v = fnOD(v, dIdx, aIdx, pool, nowCard);\n      }\n    }\n    // ⑤ 卡面內建受傷反擊（陳舊的頭蓋化石）\n    if (nowHolder && nowCard) v = applyInherentRetaliation(v, dIdx, nowCard, pool, v.players[dIdx].active);\n  }\n  // ⑥ field-wide（怨恨旋渦／群聚反擊）：宣告當時的持有者快照由紀錄帶著\n  if (!shine && v.players[dIdx].active) {\n    const prev = v._attackTimeFieldWideRetal;\n"
   ],
   [
    "\n    // <<< v6703-deferred-retaliation-at-hit\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; return c; }\n    return { ...v, _attackTimeFieldWideRetal: prev };\n  } });\n  // ⑦ 招式旗標型（還擊斧／等待角擊／殼捲風旋轉／強大猛擊 'mirror'）\n  out.push({ id: 'attack-flag', name: '', kind: '', run: v => {\n    const flag = v.players[dIdx].active?.retaliateCountersOnNextHit;\n    const n = flag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof flag === 'number' ? flag : 0);\n    if (n <= 0) return v;\n    const rp = [...v.players] as [PlayerState, PlayerState];\n    if (rp[aIdx].active) rp[aIdx] = { ...rp[aIdx], active: { ...rp[aIdx].active!, damage: rp[aIdx].active!.damage + n * 10 } };\n    const na = { ...rp[dIdx].active! }; delete na.retaliateCountersOnNextHit;\n    rp[dIdx] = { ...rp[dIdx], active: na };\n    return addLog({ ...v, players: rp }, `反擊：對攻擊方放 ${n} 個傷害指示物（${n * 10} 點傷害）`, dIdx);\n  } });\n  // ⑧ 龐克頭盔（唯一判準 punkHelmetReflectDamageFor）\n  out.push({ id: 'punk-helmet', name: '', kind: '', run: v => {\n    const amt = punkHelmetReflectDamageFor(v, dIdx, v.players[dIdx].active, pool, { toolsJammed: isToolsJammed(v, pool), damageDealt: baseDamage });\n    const atk = v.players[aIdx].active;\n    if (!(amt > 0 && atk)) return v;\n    const rp = [...v.players] as [PlayerState, PlayerState];\n    rp[aIdx] = { ...rp[aIdx], active: { ...atk, damage: atk.damage + amt } };\n    return addLog({ ...v, players: rp }, `🔧 龐克頭盔：${pool.get(atk.cardId)?.name ?? '?'} 受到 ${amt} 傷害反擊！`, null);\n  } });\n  return out;\n}\n/** 一筆受傷紀錄的觸發（視角內：持有者＝dIdx 戰鬥位、攻擊方＝aIdx 戰鬥位或空）。only＝只跑持有者指定先處理的那一步。 */\nfunction fireOnDamagedInView(v: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench = false, only?: string): GameState {\n  // ⭐v6.534：在備戰受到傷害（狙擊）⇒ 只有不限戰鬥場的受傷反擊（ANYWHERE_RETALIATION：快掃拳返）\n  const benchOnly = (st: OnDamagedStep) => st.id.startsWith('ability:') && ANYWHERE_RETALIATION.has(st.name);\n  for (const st of onDamagedSteps(v, rec, holderLoc, pool, attackerOnBench)) {\n    if (rec.done?.includes(st.id) || (only !== undefined && st.id !== only) || (rec.benchHit && !benchOnly(st))) continue;\n    v = st.run(v);\n  }\n",
    "\n    // <<< v6703-deferred-retaliation-at-hit\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; v = c; }\n    else v = { ...v, _attackTimeFieldWideRetal: prev };\n  }\n  // ⑦ 招式旗標型（還擊斧／等待角擊／殼捲風旋轉／強大猛擊 'mirror'）\n  {\n    const nowHolder = v.players[dIdx].active;\n    const flag = nowHolder?.retaliateCountersOnNextHit;\n    const n = flag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof flag === 'number' ? flag : 0);\n    if (nowHolder && n > 0) {\n      const rp = [...v.players] as [PlayerState, PlayerState];\n      if (rp[aIdx].active) rp[aIdx] = { ...rp[aIdx], active: { ...rp[aIdx].active!, damage: rp[aIdx].active!.damage + n * 10 } };\n      const na = { ...rp[dIdx].active! }; delete na.retaliateCountersOnNextHit;\n      rp[dIdx] = { ...rp[dIdx], active: na };\n      v = addLog({ ...v, players: rp }, `反擊：對攻擊方放 ${n} 個傷害指示物（${n * 10} 點傷害）`, dIdx);\n    }\n  }\n  // ⑧ 龐克頭盔（唯一判準 punkHelmetReflectDamageFor）\n  {\n    const amt = punkHelmetReflectDamageFor(v, dIdx, v.players[dIdx].active, pool, { toolsJammed, damageDealt: baseDamage });\n    const atk = v.players[aIdx].active;\n    if (amt > 0 && atk) {\n      const rp = [...v.players] as [PlayerState, PlayerState];\n      rp[aIdx] = { ...rp[aIdx], active: { ...atk, damage: atk.damage + amt } };\n      v = addLog({ ...v, players: rp }, `🔧 龐克頭盔：${pool.get(atk.cardId)?.name ?? '?'} 受到 ${amt} 傷害反擊！`, null);\n    }\n  }\n"
   ],
   [
    "\n}\n/**\n * ⭐⭐v6.771 哪些觸發「先後會改變結果」（回傳要讓持有者選順序的那幾步；少於 2 步＝不必問）。\n *   依 effects.ON_DAMAGED_TOUCH 的分類，只看此刻真的會發生的步驟（試跑一次，盤面有變或開了視窗才算）：\n *   ・動攻擊方能量的步驟比攻擊方身上的能量還多（甲殼刺＋手持循環扇、只剩 1 個能量）\n *   ・自己抽牌＋自己從牌庫找卡（幸運頭盔／逆境保險＋警備濁霧）\n *   ・拿走某個能量會讓特殊狀態或特性效果變成有效／無效（泡沫【水】能量、祭典會場…）\n *   ・兩個特殊狀態互相蓋掉\n *   放傷害指示物的步驟不影響別的步驟（昏厥要等全部處理完才判）⇒ 不問。\n */\nfunction onDamagedConflict(v0: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench: boolean): OnDamagedStep[] {\n  if (rec.benchHit) return [];\n  const { aIdx } = rec;\n  const v: GameState = { ...v0, pendingSelection: undefined, pendingChainQueue: undefined };\n  const steps = onDamagedSteps(v, rec, holderLoc, pool, attackerOnBench)\n    .filter(x => !rec.done?.includes(x.id) && x.name !== '' && ON_DAMAGED_TOUCH[x.name] !== 'counters');\n  if (steps.length < 2) return [];\n  const touch = (x: OnDamagedStep) => ON_DAMAGED_TOUCH[x.name];\n  const live = (x: OnDamagedStep, on: GameState = v) => { const r = x.run(on); return !!r.pendingSelection || r.players !== on.players; };\n  const atk = v.players[aIdx].active;\n  const statusKey = (st: GameState) => { const a = st.players[aIdx].active; return [a?.status, a?.secondaryStatus, a?.tertiaryStatus].map(x => x ?? '').sort().join('|'); };\n  const energy = steps.filter(x => touch(x) === 'attackerEnergy' && live(x));\n  const draw = steps.filter(x => touch(x) === 'ownDraw' && live(x));\n  const search = steps.filter(x => touch(x) === 'ownDeckSearch' && live(x));\n  const status = steps.filter(x => touch(x) === 'attackerStatus');\n  const hit = new Set<OnDamagedStep>();\n  if (atk && energy.length > atk.energyAttached.length) energy.forEach(x => hit.add(x));\n  if (draw.length && search.length) [...draw, ...search].forEach(x => hit.add(x));\n  if (atk && energy.length) for (const e of atk.energyAttached) {\n    const ps = [...v.players] as [PlayerState, PlayerState];\n    ps[aIdx] = { ...ps[aIdx], active: { ...atk, energyAttached: atk.energyAttached.filter(x => x.iid !== e.iid) } };\n    const less: GameState = { ...v, players: ps };\n    for (const x of steps) {\n      const changes = touch(x) === 'attackerStatus' ? statusKey(x.run(v)) !== statusKey(x.run(less))\n        : touch(x) !== 'attackerEnergy' && live(x) !== live(x, less);\n      if (changes) { hit.add(x); energy.forEach(y => hit.add(y)); }\n    }\n  }\n  for (const x of status) for (const y of status) if (x !== y && statusKey(y.run(x.run(v))) !== statusKey(x.run(y.run(v)))) { hit.add(x); hit.add(y); }\n  return steps.filter(x => hit.has(x));\n}\n/** 盤面上這一筆受傷紀錄需不需要問順序。 */\nexport function onDamagedOrderMatters(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>): boolean {\n  return onDamagedInFieldView(s, rec, (v, loc, onBench) => onDamagedConflict(v, rec, loc, pool, onBench).length >= 2);\n}\n/** 昏厥前一定要先把受傷時效果處理完（engine 主管線與 effects 狙擊路徑都用它決定要不要延後結算）：\n *  ・要問順序；或 ・備戰空、而受傷時會從牌庫放寶可夢（警備濁霧）⇒ 補得上位就不算輸。\n *  groupHit＝備戰也會一起受傷（群體傷害）⇒ 現在有備戰也可能同時倒光；lethal＝false 代表這一下打不倒，不必為補位延後。\n *  依據：進階手冊 A-01「使出招式的順序」步驟 6「受到傷害時才生效的效果」先於步驟 7「昏厥的確認」。 */\nexport function onDamagedBeforeKo(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>, opts: { groupHit?: boolean; lethal?: boolean } = {}): boolean {\n  if (onDamagedOrderMatters(s, rec, pool)) return true;\n  if (rec.benchHit || opts.lethal === false || (!opts.groupHit && s.players[rec.dIdx].bench.length > 0)) return false;\n  return onDamagedInFieldView(s, rec, (v0, loc, onBench) => {\n    const v: GameState = { ...v0, pendingSelection: undefined, pendingChainQueue: undefined };\n    return onDamagedSteps(v, rec, loc, pool, onBench).some(x => ON_DAMAGED_TOUCH[x.name] === 'ownDeckSearch' && !!x.run(v).pendingSelection);\n  });\n}\nfunction onDamagedInFieldView(s: GameState, rec: PendingOnDamagedRec, ask: (v: GameState, loc: 'active' | 'bench', attackerOnBench: boolean) => boolean): boolean {\n  const hLoc = locateFieldIid(s.players[rec.dIdx], rec.holderIid);\n  if (hLoc === null) return false;\n  const aLoc = locateFieldIid(s.players[rec.aIdx], rec.attackerIid);\n  const vp = [...s.players] as [PlayerState, PlayerState];\n  vp[rec.dIdx] = swapIntoActiveView(s.players[rec.dIdx], rec.holderIid).view;\n  vp[rec.aIdx] = swapIntoActiveView(s.players[rec.aIdx], rec.attackerIid).view;\n  return ask({ ...s, players: vp }, hLoc === 'active' ? 'active' : 'bench', aLoc !== null && aLoc !== 'active');\n}\nconst ON_DAMAGED_ORDER = 'v6771-on-damaged-order';\nRESOLVERS.set(ON_DAMAGED_ORDER, (state, idx, iids, params) => {\n  const q = [...(state._pendingOnDamaged ?? [])];\n  const k = q.findIndex(r => r.dIdx === idx && r.holderIid === params?.holderIid);\n  if (k < 0) return state;\n  q[k] = { ...q[k], pick: iids[0] };\n  const text = ((params?.options ?? []) as { id: string; text: string }[]).find(o => o.id === iids[0])?.text ?? '';\n  return { ...addLog(state, `持有者選擇${text}`, idx), _pendingOnDamaged: q };\n});\n// <<< v6771-on-damaged-steps\n\n",
    "\n}\n\n"
   ],
   [
    "\n// <<< v6547-pop-pending-chain\n/** again＝這一筆還沒跑完（等持有者選順序，或只跑了指定的那一步）；呼叫端放回佇列最前面。canAsk＝false 時照預設順序一次跑完。 */\nfunction settleOneOnDamaged(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>, canAsk: boolean): { state: GameState; again?: PendingOnDamagedRec } {\n  const { aIdx, dIdx } = rec;\n  const hLoc = locateFieldIid(s.players[dIdx], rec.holderIid);\n  if (hLoc === null) return { state: s };   // 持有者已不在場上（被招式效果放回手牌／牌庫）⇒ 不觸發（類推：攻擊方離場同型判例）\n  const aLoc = locateFieldIid(s.players[aIdx], rec.attackerIid);\n  // >>> v6771-on-damaged-order\n  let only: string | undefined;\n  if (canAsk && s.phase === 'playing') {\n    if (rec.pick !== undefined) only = rec.pick;\n    else if (onDamagedOrderMatters(s, rec, pool)) {\n      if (s.pendingSelection) return { state: s, again: rec };   // 前一筆開的視窗先解完，再看還要不要問\n      const vp0 = [...s.players] as [PlayerState, PlayerState];\n      vp0[dIdx] = swapIntoActiveView(s.players[dIdx], rec.holderIid).view; vp0[aIdx] = swapIntoActiveView(s.players[aIdx], rec.attackerIid).view;\n      const steps = onDamagedConflict({ ...s, players: vp0 }, rec, hLoc === 'active' ? 'active' : 'bench', pool, aLoc !== null && aLoc !== 'active');\n      const name = pool.get(vp0[dIdx].active!.cardId)?.name ?? '?';\n      return { again: rec, state: withPending(s, {\n        type: 'modal-choice', actorIdx: dIdx, sourcePlayerIdx: dIdx, minCount: 1, maxCount: 1,\n        effectKey: ON_DAMAGED_ORDER,\n        params: { label: `${name}受到招式的傷害：先處理哪一項？`, holderIid: rec.holderIid,\n          options: steps.map(x => ({ id: x.id, text: `先處理${x.kind}「${x.name}」` })) },\n      }) };\n    }\n  }\n  // <<< v6771-on-damaged-order\n  if (aLoc === null && only === undefined) {\n    // 官方：攻擊方被招式效果放回手牌／牌庫（彎曲、挖逃閃光、夾尾巴逃跑）⇒ 對牠的反擊不會發生；寫一行說明（不留懸空狀態）\n",
    "\n// <<< v6547-pop-pending-chain\nfunction settleOneOnDamaged(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>): GameState {\n  const { aIdx, dIdx } = rec;\n  const hLoc = locateFieldIid(s.players[dIdx], rec.holderIid);\n  if (hLoc === null) return s;   // 持有者已不在場上（被招式效果放回手牌／牌庫）⇒ 不觸發（類推：攻擊方離場同型判例）\n  const aLoc = locateFieldIid(s.players[aIdx], rec.attackerIid);\n  if (aLoc === null) {\n    // 官方：攻擊方被招式效果放回手牌／牌庫（彎曲、挖逃閃光、夾尾巴逃跑）⇒ 對牠的反擊不會發生；寫一行說明（不留懸空狀態）\n"
   ],
   [
    "\n  vp[dIdx] = hv.view; vp[aIdx] = av.view;\n  let v = fireOnDamagedInView({ ...s, players: vp }, rec, hLoc === 'active' ? 'active' : 'bench', pool, aLoc !== null && aLoc !== 'active', only);\n  const bp = [...v.players] as [PlayerState, PlayerState];\n",
    "\n  vp[dIdx] = hv.view; vp[aIdx] = av.view;\n  let v = fireOnDamagedInView({ ...s, players: vp }, rec, hLoc === 'active' ? 'active' : 'bench', pool, aLoc !== null && aLoc !== 'active');\n  const bp = [...v.players] as [PlayerState, PlayerState];\n"
   ],
   [
    "\n  // <<< v6547-view-picker-refresh\n  // ⭐v6.771 先處理的只會是動能量／特殊狀態／牌庫的步驟；放指示物的步驟都在最後一輪 ⇒ 攻擊方昏厥也只在最後一輪判\n  const again: PendingOnDamagedRec | undefined = only === undefined ? undefined : { ...rec, done: [...(rec.done ?? []), only] };\n  if (again) delete again.pick;\n  if (!atkBefore) return { state: v, again };\n  // 攻擊方在備戰區：特殊狀態只存在於戰鬥寶可夢（規則）⇒ 視角內被加上的狀態撤回\n",
    "\n  // <<< v6547-view-picker-refresh\n  if (!atkBefore) return v;\n  // 攻擊方在備戰區：特殊狀態只存在於戰鬥寶可夢（規則）⇒ 視角內被加上的狀態撤回\n"
   ],
   [
    "\n  }\n  if (again) return { state: v, again };\n  // 攻擊方被反擊打昏 ⇒ 中央 koAttackerAfterRetaliation（戰鬥位）／koTargetAfterAttackDamage（備戰區）\n  if (v.phase !== 'playing') return { state: v };\n  if (v.players[aIdx].active?.iid === atkBefore.iid) {\n    return { state: koAttackerAfterRetaliation(v, aIdx, atkBefore.damage, pool) };\n  }\n",
    "\n  }\n  // 攻擊方被反擊打昏 ⇒ 中央 koAttackerAfterRetaliation（戰鬥位）／koTargetAfterAttackDamage（備戰區）\n  if (v.phase !== 'playing') return v;\n  if (v.players[aIdx].active?.iid === atkBefore.iid) {\n    return koAttackerAfterRetaliation(v, aIdx, atkBefore.damage, pool);\n  }\n"
   ],
   [
    "\n  }\n  return { state: v };\n}\n",
    "\n  }\n  return v;\n}\n"
   ],
   [
    "\n *   還有選擇視窗開著 ⇒ 不動。先清佇列再逐筆結算（結算中開的選擇視窗照常排隊）。\n *   ⭐v6.771：要持有者選順序的那一筆 ⇒ 放回佇列最前面、停在這裡，視窗解完再從這裡接著跑（canAsk＝false：AI 估算用，照預設順序不問）。\n */\nexport function settlePendingOnDamaged(state: GameState, pool: Map<string, Card>, canAsk = true): GameState {\n  if (!state._pendingOnDamaged || state._pendingOnDamaged.length === 0 || state.pendingSelection) return state;\n  const q = [...state._pendingOnDamaged];\n  let s: GameState = { ...state };\n  delete s._pendingOnDamaged;\n  while (q.length > 0) {\n    const r = settleOneOnDamaged(s, q.shift()!, pool, canAsk);\n    s = r.state;\n    if (!r.again) continue;\n    q.unshift(r.again);\n    if (s.pendingSelection) { s = { ...s, _pendingOnDamaged: [...q, ...(s._pendingOnDamaged ?? [])] }; break; }\n  }\n  // ⭐v6.533（審查 P2-1）：反擊把攻擊方打昏而寫了終局，但防守方這一下招式的昏厥還沒結算（_pendingAttackKo）\n",
    "\n *   還有選擇視窗開著 ⇒ 不動。先清佇列再逐筆結算（結算中開的選擇視窗照常排隊）。\n */\nexport function settlePendingOnDamaged(state: GameState, pool: Map<string, Card>): GameState {\n  const q = state._pendingOnDamaged;\n  if (!q || q.length === 0 || state.pendingSelection) return state;\n  let s: GameState = { ...state };\n  delete s._pendingOnDamaged;\n  for (const rec of q) s = settleOneOnDamaged(s, rec, pool);\n  // ⭐v6.533（審查 P2-1）：反擊把攻擊方打昏而寫了終局，但防守方這一下招式的昏厥還沒結算（_pendingAttackKo）\n"
   ],
   [
    "\n  if (rest.length === 0) delete s._pendingOnDamaged;\n  for (const rec of mine) s = settleOneOnDamaged(s, rec, pool, false).state;\n  return s;\n",
    "\n  if (rest.length === 0) delete s._pendingOnDamaged;\n  for (const rec of mine) s = settleOneOnDamaged(s, rec, pool);\n  return s;\n"
   ],
   [
    "\n// <<< v6531-verdict-differs\n// >>> v6771-blind-verdict-open\n/** ⭐v6.771 障眼法暫緩的獎賞「給」與「不給」會不會判出不同的勝負（中央判定問兩次）。 */\nfunction blindKoVerdictOpen(s: GameState): boolean {\n  const ps = [...s.players] as [PlayerState, PlayerState];\n  for (const r of s._blindKoPrizes ?? []) ps[r.takerIdx] = { ...ps[r.takerIdx], prizes: ps[r.takerIdx].prizes.slice(r.prizes) };\n  const a = judgeEndgameV6361(s, true), b = judgeEndgameV6361({ ...s, players: ps }, true);\n  return a.over !== b.over || (a.over && b.over && a.winner !== b.winner);\n}\n// <<< v6771-blind-verdict-open\nfunction sanityKOSweep(\n",
    "\n// <<< v6531-verdict-differs\nfunction sanityKOSweep(\n"
   ],
   [
    "\n      // ⭐v6.672 障眼法（昏厥前的盤面判：player 仍是本次掃描前的快照）\n      const _bnA = blindKoHolderEffective(s, ko, card, dIdx, pool);\n      player.discard = [...player.discard, ...koDiscard];\n",
    "\n      // ⭐v6.672 障眼法（昏厥前的盤面判：player 仍是本次掃描前的快照）\n      const _bnA = blindKoNoPrizeNote(s, ko, card, dIdx, pool);\n      player.discard = [...player.discard, ...koDiscard];\n"
   ],
   [
    "\n      if (card && !_bnA) prizesAcc += prizesForKO(card);\n      s = addLog(s, koSweepLogLine(ko, card?.name ?? '?', '戰鬥場', hp, card ? prizesForKO(card) : 1, _bnA), null);\n      if (_bnA && card) s = holdBlindKoPrize(s, dIdx, prizesForKO(card), true, card.name);\n      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterA);\n",
    "\n      if (card && !_bnA) prizesAcc += prizesForKO(card);\n      s = addLog(s, koSweepLogLine(ko, card?.name ?? '?', '戰鬥場', hp, _bnA ? 0 : (card ? prizesForKO(card) : 1)), null);\n      if (_bnA) s = markBlindKoNoPrize(s, _bnA, dIdx, true);\n      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterA);\n"
   ],
   [
    "\n      ];\n      const _bnB = blindKoHolderEffective(s, b, card, dIdx, pool);   // ⭐v6.672 障眼法\n      player.discard = [...player.discard, ...koDiscard];\n      if (card && !_bnB) prizesAcc += prizesForKO(card);\n      s = addLog(s, koSweepLogLine(b, card?.name ?? '?', '備戰位', hp, card ? prizesForKO(card) : 1, _bnB), null);\n      if (_bnB && card) s = holdBlindKoPrize(s, dIdx, prizesForKO(card), false, card.name);\n      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterB);\n",
    "\n      ];\n      const _bnB = blindKoNoPrizeNote(s, b, card, dIdx, pool);   // ⭐v6.672 障眼法\n      player.discard = [...player.discard, ...koDiscard];\n      if (card && !_bnB) prizesAcc += prizesForKO(card);\n      s = addLog(s, koSweepLogLine(b, card?.name ?? '?', '備戰位', hp, _bnB ? 0 : (card ? prizesForKO(card) : 1)), null);\n      if (_bnB) s = markBlindKoNoPrize(s, _bnB, dIdx, false);\n      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterB);\n"
   ],
   [
    "\n            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(ab.name)) continue;\n            if (!retreatToBenchAbilityReady(retreatState, aIdx, ab.name, pool)) continue;   // ⭐v6.771\n            const abilityKey = `${benchCard.name}|${i}`;\n",
    "\n            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(ab.name)) continue;\n            const abilityKey = `${benchCard.name}|${i}`;\n"
   ],
   [
    "\n    if (!stadiumCard) return state;\n    // ⭐v6.771（站長 2026-12-27 判定第 ② 題）：牌庫 0 張 ⇒ 已知不會有任何變化 ⇒ 不能使用（usable-gates STADIUM_DECK_GATE，唯一一份）\n    if (!stadiumDeckUsable(state, aIdx, stadiumCard.name)) {\n      return addLog(state, `${stadiumCard.name}：牌庫沒有卡，無法使用`, aIdx);\n    }\n\n",
    "\n    if (!stadiumCard) return state;\n\n"
   ],
   [
    "\n      const drawCount = Math.min(2, p.deck.length);\n      const drawn = p.deck.slice(0, drawCount);\n",
    "\n      const drawCount = Math.min(2, p.deck.length);\n      if (drawCount === 0) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '火箭隊的工廠：牌庫已空', aIdx);\n      }\n      const drawn = p.deck.slice(0, drawCount);\n"
   ],
   [
    "\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '化石採掘場：備戰區已滿', aIdx);\n      }\n",
    "\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '化石採掘場：備戰區已滿', aIdx);\n      }\n      if (p.deck.length === 0) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '化石採掘場：牌庫為空', aIdx);\n      }\n"
   ],
   [
    "\n      const psychicCountMG = allFieldMG.filter(pk => hasEffectivePokemonType(state, aIdx, pk, pool.get(pk.cardId), pool, 'Psychic')).length;\n      if (psychicCountMG < player.hand.length) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n",
    "\n      const psychicCountMG = allFieldMG.filter(pk => hasEffectivePokemonType(state, aIdx, pk, pool.get(pk.cardId), pool, 'Psychic')).length;\n      if (player.deck.length === 0 || psychicCountMG < player.hand.length) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n"
   ],
   [
    "\n          { ...state, stadiumUsedThisTurn: revert },\n          '神秘花園：手牌張數已達場上【超】寶可夢數量，丟棄能量也抽不到卡，無法使用',\n          aIdx\n",
    "\n          { ...state, stadiumUsedThisTurn: revert },\n          player.deck.length === 0\n            ? '神秘花園：牌庫沒有卡可抽，無法使用'\n            : '神秘花園：手牌張數已達場上【超】寶可夢數量，丟棄能量也抽不到卡，無法使用',\n          aIdx\n"
   ],
   [
    "\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '稜鏡塔：手牌不足 2 張', aIdx);\n      }\n",
    "\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '稜鏡塔：手牌不足 2 張', aIdx);\n      }\n      if (newState.players[aIdx].deck.length === 0) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n        return addLog({ ...state, stadiumUsedThisTurn: revert }, '稜鏡塔：牌庫已空', aIdx);\n      }\n"
   ],
   [
    "\n    if (ability.name === '腎上腺腦力' && (countEnergy(targetPoke, pool).get('Darkness') ?? 0) < 1) {\n      return state;\n",
    "\n    if (ability.name === '腎上腺腦力' && (countEnergy(targetPoke, pool).get('Darkness') ?? 0) < 1) {\n      return state;\n    }\n\n    // v5.519 土龍節節｜逃跑抽出 — 官方 Q&A：自己牌庫為 0 張時不能使用（特性需先從牌庫抽 3 張）。\n    if (ability.name === '逃跑抽出' && attacker.deck.length === 0) {\n      return state;\n"
   ],
   [
    "\n    );\n    // ⭐v6.771：特殊能量「從手牌附於…時」（富裕能量抽 4、感應【超】能量搜【超】基本）已收進下面的唯一出口 applyHandAttachReactions\n    // v5.539：對手附能反應收斂到中央 fireOnHandEnergyAttached（侵蝕詛咒 OPP_ENERGY_ATTACH_PASSIVE\n",
    "\n    );\n    // v2.22：特殊能量「附加時」hook（例：富裕能量抽 4、感應【超】能量搜【超】基本）\n    const energyName = getCard(energyCard.cardId, pool).name;\n    const attachHook = SPECIAL_ENERGY_ATTACH.get(energyName);\n    if (attachHook) {\n      afterAttach = attachHook(afterAttach, aIdx, target.iid, pool);\n    }\n    // v5.539：對手附能反應收斂到中央 fireOnHandEnergyAttached（侵蝕詛咒 OPP_ENERGY_ATTACH_PASSIVE\n"
   ],
   [
    "\n    if (!defender.active) return state;\n\n",
    "\n    if (!defender.active) return state;\n\n    // v5.010：bench-fill 招式（呼朋引伴等）defense-in-depth — UI 沒灰透過 sim/AI 仍可送來，\n    //   此處擋下避免 resolver `.slice` 截斷把寶可夢丟失。\n    {\n      const atkCard0 = pool.get(attacker.active.cardId);\n      const atkList0 = getEffectiveAttacks(state, attacker.active, pool);\n      const atk0 = atkList0[action.attackIndex]?.atk;\n      if (atk0 && BENCH_FILL_ATTACK_NAMES.has(atk0.name)) {\n        const benchLimit0 = getBenchLimit(state, aIdx, pool);\n        if (attacker.bench.length >= benchLimit0) {\n          return addLog(state, `${atkCard0?.name ?? '?'}｜${atk0.name}：備戰區已滿，無法使用此招式`, aIdx);\n        }\n      }\n    }\n\n"
   ],
   [
    "\n    // <<< v6414-attack-time-attack-name-set\n    workingState = { ...workingState, _attackTimeAttacker: { iid: attacker.active!.iid, cardId: attacker.active!.cardId } };   // ⭐v6.771 宣告招式的寶可夢\n    // >>> v6689-double-attack-snapshot\n",
    "\n    // <<< v6414-attack-time-attack-name-set\n    // >>> v6689-double-attack-snapshot\n"
   ],
   [
    "\n    };\n    // ⭐v6.771：沒有招式效果、但「受到傷害時」的效果要先處理完（選順序／最後一隻靠警備濁霧補位）⇒ 也走延後結算\n    const _v6490Defer = (_v6490Ctx.afterKoKeys ?? [effectKey]).some(k => ATTACK_POST.has(k) || ATTACK_AFTER_KO.has(k))\n      || (baseDamage > 0 && onDamagedBeforeKo({ ...newState, players: ([0, 1] as const).map(i => (i === dIdx ? defenderState : newState.players[i])) as GameState['players'] },\n        { aIdx, dIdx, holderIid: _v6490Ctx.victimIid, attackerIid: _attackerIidSnapshot ?? null, baseDamage }, pool, { lethal: wouldBeKO && !preventedKO }));\n    _v6533DeferOnDamaged = _v6490Defer;\n",
    "\n    };\n    const _v6490Defer = (_v6490Ctx.afterKoKeys ?? [effectKey]).some(k => ATTACK_POST.has(k) || ATTACK_AFTER_KO.has(k));\n    _v6533DeferOnDamaged = _v6490Defer;\n"
   ],
   [
    "\n    //   (defense.ts 605 僅文件登記,非行為碼。)比照 v5.333 純樸/飛翔/阿塞蘿拉 pattern。\n    const postFn = getAttackPost(effectKey);   // ⭐v6.771 含「備戰滿 ⇒ 不看牌庫、不放置」\n    // v5.333：以下僅資訊性提示「我方戰鬥寶可夢本回合免疫」；實際擋下由 per-target guard 精準處理\n",
    "\n    //   (defense.ts 605 僅文件登記,非行為碼。)比照 v5.333 純樸/飛翔/阿塞蘿拉 pattern。\n    const postFn = ATTACK_POST.get(effectKey);\n    // v5.333：以下僅資訊性提示「我方戰鬥寶可夢本回合免疫」；實際擋下由 per-target guard 精準處理\n"
   ],
   [
    "\n  if (raw._blindKoNoPrize !== undefined) { const _c1 = { ...raw }; delete _c1._blindKoNoPrize; raw = _c1; }\n  // ⭐v6.771 這一輪昏厥處理完（沒有選擇視窗）才清掉「已拿獎賞張數」\n  if (raw._blindKoTaken !== undefined && !raw.pendingSelection && !raw._blindKoPrizes) { const _c1 = { ...raw }; delete _c1._blindKoTaken; raw = _c1; }\n  // <<< v6672-blind-ko-transient\n",
    "\n  if (raw._blindKoNoPrize !== undefined) { const _c1 = { ...raw }; delete _c1._blindKoNoPrize; raw = _c1; }\n  // <<< v6672-blind-ko-transient\n"
   ],
   [
    "\n      const w: 0 | 1 = out[0] ? 0 : 1;\n      // ⭐v6.771（站長 2026-12-27 判定第 1 題；進階手冊 I-E 勝負表）：對手也放不出寶可夢 ⇒ 拿完獎賞的一方勝；只有自己放不出才平手。\n      if (noMon[w] && !noMon[1 - w]) {\n        return { over: true, winner: null,\n",
    "\n      const w: 0 | 1 = out[0] ? 0 : 1;\n      if (noMon[w]) {\n        return { over: true, winner: null,\n"
   ],
   [
    "\n            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(abR.name)) continue;\n            if (!retreatToBenchAbilityReady(next, rIdx, abR.name, pool)) continue;   // ⭐v6.771\n            if (!hasAbilityFn(benchCardR.name, abR.name, i)) continue;\n",
    "\n            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(abR.name)) continue;\n            if (!hasAbilityFn(benchCardR.name, abR.name, i)) continue;\n"
   ],
   [
    "\n  // <<< v6376-as-of-declaration-holders-clear\n  if (next._attackTimeAttacker !== undefined && !next.pendingSelection) {   // ⭐v6.771 與持有者快照同壽命\n    const cleared = { ...next };\n    delete cleared._attackTimeAttacker;\n    next = cleared;\n  }\n\n",
    "\n  // <<< v6376-as-of-declaration-holders-clear\n\n"
   ],
   [
    "\n    next = flushDiverCatchQueue(next, pool);\n    next = arrangeKoEnergyOrder(next);   // ⭐v6.771 沉重接力棒 × 潛者捕捉搶同一批能量 ⇒ 持有人先選順序\n  }\n\n  // >>> v6771-settle-blind-ko\n  // ⭐⭐v6.771（站長 2026-12-27 判定第 2 題）障眼法暫緩的獎賞：受傷／昏厥時的效果與選擇視窗都處理完才判手牌（唯一出列點）。\n  //   已判出終局而視窗沒人會再解 ⇒ 當場結算；只有「勝負取決於這筆獎賞給不給」時才讓視窗先解完再判（v6771-blind-verdict-hold）。\n  const _v6771Over = next.phase === 'game-over' || next._v6361NeedsVerdict === true;\n  const _v6771HoldVerdict = !!next._blindKoPrizes && !!next.pendingSelection && _v6771Over && blindKoVerdictOpen(next);\n  if (_v6771HoldVerdict) {\n    const _c = holdBlindKoVerdict(next);\n    // 勝負還沒定 ⇒ 這個動作先寫下的「獲勝！」改成「待判定」（與 v6.422 同一份改寫）\n    const _nm: [string, string] = [_c.players[0].name, _c.players[1].name];\n    _c.log = _c.log.map((e, i) => {\n      const w = i < state.log.length || typeof e?.message !== 'string' ? null : parseWinClaimV6422(e.message, _nm);\n      return w ? { ...e, message: w[1] + V6422_PENDING_NOTE } : e;\n    });\n    next = _c;\n  } else if (next._blindKoPrizes && (!next.pendingSelection || _v6771Over)) {\n    next = settleBlindKoPrizes(next, pool);\n  }\n  // 視窗還沒解完、上一個動作已經決定要等 ⇒ 這個動作也先不判\n  const _v6771Wait = !!next.pendingSelection && next.phase === 'playing' && !!next._blindKoPrizes?.some(r => r.heldVerdict);\n  // <<< v6771-settle-blind-ko\n\n",
    "\n    next = flushDiverCatchQueue(next, pool);\n  }\n\n"
   ],
   [
    "\n  // <<< v6534-hold-verdict-pending-ko\n  if (!_v6534HoldVerdict && !_v6771Wait && (next.phase === 'playing' || next._v6361NeedsVerdict === true)) {\n    const _v6361Need = next._v6361NeedsVerdict === true;\n",
    "\n  // <<< v6534-hold-verdict-pending-ko\n  if (!_v6534HoldVerdict && (next.phase === 'playing' || next._v6361NeedsVerdict === true)) {\n    const _v6361Need = next._v6361NeedsVerdict === true;\n"
   ],
   [
    "\n  // ⭐v6.534：_pendingAttackKo 還在等選擇視窗（見上方 v6534-hold-verdict-pending-ko）⇒ 這一輪不判；視窗一解完 drain 就會結算，不會卡住。\n  if (next.phase === 'playing' && !_v6534HoldVerdict && !_v6771Wait) {\n    for (const idx of [0, 1] as const) {\n",
    "\n  // ⭐v6.534：_pendingAttackKo 還在等選擇視窗（見上方 v6534-hold-verdict-pending-ko）⇒ 這一輪不判；視窗一解完 drain 就會結算，不會卡住。\n  if (next.phase === 'playing' && !_v6534HoldVerdict) {\n    for (const idx of [0, 1] as const) {\n"
   ],
   [
    "\n\n// v5.739 收斂:後攻方最初回合限定招式(吼叫尾ex｜絕叫、甜甜螢｜慢芬香)。\n",
    "\n\n/**\n * v5.010：bench-fill 招式名清單 — 備戰滿時禁用宣告。\n *   含「呼朋引伴」(31+ 張卡共用同名招式 — 毒電嬰/大嘴娃/火狐狸/伊布/花舞鳥/巨翅飛魚/\n *   電飛鼠/小山豬/N的迷你冰/波波/袋獸/呆火駝/燭光靈/向尾喵/粉蝶蟲/謎擬Q/大顎蟻 等)\n *\n * v5.061：玩家回報 螺釘地鼠|呼喚同伴 在備戰滿時 UI 沒變暗（按鈕仍可點，\n *   點下去才看到「備戰區已滿」log）。Audit 全 JSON 後找出 17 個 bench-fill\n *   類同模式招式（牌庫搜尋/牌庫上方查看 → 把基礎/特定寶可夢放備戰），\n *   regPost 內部 helper 雖有 cap check (v5.041 修過)，但 UI 層只認「呼朋引伴」\n *   一個招式名 → 其他 17 個按鈕都沒變暗 + engine.ts:3592 dispatch 攔截也漏。\n *   v5.061 一次補進 set 解決雙層問題（UI 灰 + dispatch 擋）。\n *\n *   17 個新加：呼喚同伴(螺釘地鼠 M5)、呼喚夥伴(同卡日文版翻譯)、\n *     並排(蟲電寶 SV7)、傳喚之門(人造細胞卵 SV5K)、召集標誌(大吾的天秤偶 SVOD)、\n *     亮光增長(燈火幽靈 M5)、大地之門(哲爾尼亞斯 M1S)、家族行軍(一家鼠 SV8)、\n *     急速信號(電螢蟲 SV6)、戲法傳送門(超級妖火紅狐ex M-P-J)、\n *     招花(莉莉艾的花療環環 MC)、洛托呼喚(洛托姆 M2a)、無伴奏合唱(聒噪鳥 MC)、\n *     硃砂誘餌(米立龍ex SV8)、組成陣形(列陣兵 SV7)、群聚(呱呱泡蛙/強顎雞母蟲)、\n *     邀請之吻(迷唇姐 SV6)、香味(狗仔包 MC)\n *\n *   未來其他「強制把寶可夢放備戰」類招式可加進來。\n */\nconst BENCH_FILL_ATTACK_NAMES = new Set<string>([\n  '呼朋引伴',\n  '呼喚同伴',\n  '呼喚夥伴',\n  '並排',\n  '傳喚之門',\n  '召集標誌',\n  '亮光增長',\n  '親送挑戰',\n  '大地之門',\n  '家族行軍',\n  '急速信號',\n  '戲法傳送門',\n  '招花',\n  '洛托呼喚',\n  '無伴奏合唱',\n  '硃砂誘餌',\n  '組成陣形',\n  '群聚',\n  '邀請之吻',\n  '香味',\n]);\n\n// v5.739 收斂:後攻方最初回合限定招式(吼叫尾ex｜絕叫、甜甜螢｜慢芬香)。\n"
   ],
   [
    "\n    if (!(handCard.abilities?.some(a => a.name === '震顫翅') ?? false)) return false;\n    return abilityDeckUsable(s, idx, '震顫翅');   // ⭐v6.771 唯一一份（usable-gates）\n  },\n",
    "\n    if (!(handCard.abilities?.some(a => a.name === '震顫翅') ?? false)) return false;\n    return s.players[idx].deck.length > 0;\n  },\n"
   ],
   [
    "\n      //   ⭐v6.438：判準搬進中央 ATTACK_USE_PRECONDITION（上方 v6350 區塊已判，借招候選也問同一份）。\n      // ⭐v6.771（站長 2026-12-27 判定第 19 題）：備戰滿時「放置於備戰區」的招式可以宣告（不看牌庫、不放置）⇒ 這裡不再禁用。\n      // v2.103：大竺葵繁茂 / 燃火能量倍率（傳 state+activePlayerIndex）\n",
    "\n      //   ⭐v6.438：判準搬進中央 ATTACK_USE_PRECONDITION（上方 v6350 區塊已判，借招候選也問同一份）。\n      // v5.010：bench-fill 類招式（如「呼朋引伴」放基礎寶可夢到備戰）— 備戰滿時禁用\n      //   原本只在 regPost 內做檢查（attack 已 fire、log「備戰區已滿」），\n      //   但 UI 按鈕沒灰 → 玩家以為能用、點下去攻擊發動了但什麼也沒發生 → 困惑。\n      //   此處在 UI 層直接擋下，類似「好友寶芬」item guard 行為。\n      if (BENCH_FILL_ATTACK_NAMES.has(atk.name)) {\n        const benchLimit = getBenchLimit(state, state.activePlayerIndex, pool);\n        if (player.bench.length >= benchLimit) return -1;\n      }\n      // v2.103：大竺葵繁茂 / 燃火能量倍率（傳 state+activePlayerIndex）\n"
   ],
   [
    "\n      // <<< v6489-passive-ability-no-button\n      // ⭐v6.771（站長 2026-12-27 判定第 6 題）：牌庫 0 張／抽不到牌 ⇒ 不能使用。所有特性只問這一份（usable-gates ABILITY_DECK_GATE）\n      if (!abilityDeckUsable(state, state.activePlayerIndex as 0 | 1, ab.name)) return;\n      // v2.320：已改為自動提示的特性，不在手動清單中顯示\n",
    "\n      // <<< v6489-passive-ability-no-button\n      // v2.320：已改為自動提示的特性，不在手動清單中顯示\n"
   ],
   [
    "\n      if (ab.name === '怨影使者') {\n        if (!player.akyoSecretPlayedThisTurn) return;  // 本回合需打過阿杏的秘招\n",
    "\n      if (ab.name === '怨影使者') {\n        if (player.deck.length === 0) return;\n        if (!player.akyoSecretPlayedThisTurn) return;  // 本回合需打過阿杏的秘招\n"
   ],
   [
    "\n      // v5.519 土龍節節｜逃跑抽出 — 官方 Q&A：牌庫為 0 時不能使用（需先抽 3 張）→ 不列入可用清單。\n      // >>> v6519-deep-sea-draw-gate\n",
    "\n      // v5.519 土龍節節｜逃跑抽出 — 官方 Q&A：牌庫為 0 時不能使用（需先抽 3 張）→ 不列入可用清單。\n      if (ab.name === '逃跑抽出' && player.deck.length === 0) return;\n      // >>> v6519-deep-sea-draw-gate\n"
   ],
   [
    "\n      //   （特性函式裡才擋的話，USE_ABILITY 會先蓋「本回合已用」再執行，次數照樣被吃掉）。\n      // <<< v6519-deep-sea-draw-gate\n",
    "\n      //   （特性函式裡才擋的話，USE_ABILITY 會先蓋「本回合已用」再執行，次數照樣被吃掉）。\n      if (ab.name === '深海抽出' && player.deck.length === 0) return;\n      // <<< v6519-deep-sea-draw-gate\n"
   ],
   [
    "\n        if (player.active?.iid === pk.iid) return;   // 在戰鬥場不可使用\n      }\n",
    "\n        if (player.active?.iid === pk.iid) return;   // 在戰鬥場不可使用\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        if (player.active?.iid !== pk.iid) return;\n        if (!player.bench.some(b => (pool.get(b.cardId)?.name ?? '').includes('列陣兵'))) return;\n",
    "\n        if (player.active?.iid !== pk.iid) return;\n        if (player.deck.length === 0) return;\n        if (!player.bench.some(b => (pool.get(b.cardId)?.name ?? '').includes('列陣兵'))) return;\n"
   ],
   [
    "\n      if (ab.name === '波導探求者') {\n        if (player.active?.iid !== pk.iid) return;\n      }\n      // 貓老大｜招財進寶「若自己的場上有2隻以上持有招式『聚寶功』的寶可夢，則在自己的回合時可使用1次。從自己的牌庫抽出2張卡。」\n",
    "\n      if (ab.name === '波導探求者') {\n        if (player.active?.iid !== pk.iid) return;\n        if (player.deck.length === 0) return;\n      }\n      // 貓老大｜招財進寶「若自己的場上有2隻以上持有招式『聚寶功』的寶可夢，則在自己的回合時可使用1次。從自己的牌庫抽出2張卡。」\n"
   ],
   [
    "\n        if (holders < 2) return;\n      }\n",
    "\n        if (holders < 2) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        //   （帶條件搜尋可宣告找不到，見 v6.131）。\n      }\n",
    "\n        //   （帶條件搜尋可宣告找不到，見 v6.131）。\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n      if (ab.name === '集客') {\n        if (player.active?.iid !== pk.iid) return;\n      }\n      // 精神抽出 / 龐克練肌 / 合金建造（v2.102）：只有本回合剛進化才能用\n",
    "\n      if (ab.name === '集客') {\n        if (player.active?.iid !== pk.iid) return;\n        if (player.deck.length === 0) return;\n      }\n      // 精神抽出 / 龐克練肌 / 合金建造（v2.102）：只有本回合剛進化才能用\n"
   ],
   [
    "\n      if (ab.name === '夜間工作') {\n        if (player.active?.iid !== pk.iid) return;\n      }\n      // 蒐證（貓鼬探長）：手牌 ≥ 1 + 牌庫 ≥ 1（要互換 1 張手牌與牌庫頂）\n",
    "\n      if (ab.name === '夜間工作') {\n        if (player.active?.iid !== pk.iid) return;\n        if (player.deck.length === 0) return;\n      }\n      // 蒐證（貓鼬探長）：手牌 ≥ 1 + 牌庫 ≥ 1（要互換 1 張手牌與牌庫頂）\n"
   ],
   [
    "\n        if (player.hand.length === 0) return;\n      }\n      // 搜尋點心（莫魯貝可，v2.95 實裝）：牌庫不空（要看牌庫頂 1 張）\n      // 增長繭（甲殼繭）：本回合進化 + 備戰未滿（要從牌庫搜進化形態放備戰）\n",
    "\n        if (player.hand.length === 0) return;\n        if (player.deck.length === 0) return;\n      }\n      // 搜尋點心（莫魯貝可，v2.95 實裝）：牌庫不空（要看牌庫頂 1 張）\n      if (ab.name === '搜尋點心' && player.deck.length === 0) return;\n      // 增長繭（甲殼繭）：本回合進化 + 備戰未滿（要從牌庫搜進化形態放備戰）\n"
   ],
   [
    "\n        if (player.bench.length >= getBenchLimit(state, state.activePlayerIndex, pool)) return;\n      }\n",
    "\n        if (player.bench.length >= getBenchLimit(state, state.activePlayerIndex, pool)) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        // v6.132 站長裁定：牌庫 0 時不能使用（同頸傘發電；只判張數不看內容）。\n      }\n",
    "\n        // v6.132 站長裁定：牌庫 0 時不能使用（同頸傘發電；只判張數不看內容）。\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n      if (ab.name === '交易') {\n        if (player.hand.length === 0) return;\n      }\n      // v2.340 哈克龍｜進化指引：持有者身上需有能量，牌庫需有進化寶可夢。\n",
    "\n      if (ab.name === '交易') {\n        if (player.hand.length === 0) return;\n        if (player.deck.length === 0) return;\n      }\n      // v2.340 哈克龍｜進化指引：持有者身上需有能量，牌庫需有進化寶可夢。\n"
   ],
   [
    "\n        //   牌庫**張數**是公開資訊 ⇒ 只 gate 到「牌庫是不是空的」（官方 L821 電氣發生器同判準）。\n      }\n",
    "\n        //   牌庫**張數**是公開資訊 ⇒ 只 gate 到「牌庫是不是空的」（官方 L821 電氣發生器同判準）。\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        if (state.turn > 1) return;\n      }\n",
    "\n        if (state.turn > 1) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        //   ⚠ 我一度想在這裡排除「即將昏厥的自己」來對齊 regA，那會與上面這條官方裁定相反 —— 不可以那樣做。\n        //   ⭐v6.771（站長 2026-12-27 判定第 13 題；Q[1407]）：regA 改成先附能、磁怪最後才昏厥 ⇒ 與這個 gate 一致。\n        const field = [...(player.active ? [player.active] : []), ...player.bench];\n",
    "\n        //   ⚠ 我一度想在這裡排除「即將昏厥的自己」來對齊 regA，那會與上面這條官方裁定相反 —— 不可以那樣做。\n        //   ⚠ 已知偏差（**既有**、非本版引入）：regA 是在 selfKOInstance **之後**才判「場上還有【雷】寶可夢」，\n        //     所以「場上只有這隻磁怪是【雷】」時 regA 會擋 ⇒ gate 放行但效果不發生。\n        //     照官方應該要能附給自己。要修得動 regA 的 KO/附加順序，已列 todo 待站長裁定，\n        //     本版**不動**（寧可保留既有偏差，也不引入與官方相反的新行為）。\n        const field = [...(player.active ? [player.active] : []), ...player.bench];\n"
   ],
   [
    "\n        // <<< v6410-festival-central-chongchong\n      }\n",
    "\n        // <<< v6410-festival-central-chongchong\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        if (!hasTera) return;\n      }\n",
    "\n        if (!hasTera) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n      // v2.229 多龍奇｜偵查指令：牌庫不空\n      // v2.229 超級妙蛙花ex｜日光轉移：場上有寶可夢身上有基本【草】能量\n",
    "\n      // v2.229 多龍奇｜偵查指令：牌庫不空\n      if (ab.name === '偵查指令' && player.deck.length === 0) return;\n      // v2.229 超級妙蛙花ex｜日光轉移：場上有寶可夢身上有基本【草】能量\n"
   ],
   [
    "\n        //   active 一定存在 ⇒ 場上必有可附加目標，只需 deck > 0。\n      }\n",
    "\n        //   active 一定存在 ⇒ 場上必有可附加目標，只需 deck > 0。\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n      // v2.229 阿響的火岩鼠｜旅途牽絆：牌庫不空\n      // v2.290 烈焰馬｜快走：牌庫不空（要抽 1 張）\n      // v2.295 烈火亂舞（炎武王）：手牌需有基本【火】能量（且場上有寶可夢可附）\n",
    "\n      // v2.229 阿響的火岩鼠｜旅途牽絆：牌庫不空\n      if (ab.name === '旅途牽絆' && player.deck.length === 0) return;\n      // v2.290 烈焰馬｜快走：牌庫不空（要抽 1 張）\n      if (ab.name === '快走' && player.deck.length === 0) return;\n      // v2.295 烈火亂舞（炎武王）：手牌需有基本【火】能量（且場上有寶可夢可附）\n"
   ],
   [
    "\n      if (ab.name === '瞬間移動者' && player.bench.length === 0) return;\n      // 魔幻假面喵｜表演時間：必須在備戰區 + 戰鬥場有寶可夢\n",
    "\n      if (ab.name === '瞬間移動者' && player.bench.length === 0) return;\n      // 雪絨蛾｜勸誘羽：雙方牌庫需不空（雙方各抽 1）\n      if (ab.name === '勸誘羽') {\n        const dIdx = (1 - state.activePlayerIndex) as 0 | 1;\n        if (player.deck.length === 0 && state.players[dIdx].deck.length === 0) return;\n      }\n      // 魔幻假面喵｜表演時間：必須在備戰區 + 戰鬥場有寶可夢\n"
   ],
   [
    "\n        if (currentHP > 30) return;\n      }\n",
    "\n        if (currentHP > 30) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n        if (player.hand.length < 2) return;\n      }\n",
    "\n        if (player.hand.length < 2) return;\n        if (player.deck.length < 1) return;\n      }\n"
   ],
   [
    "\n      if (ab.name === '鱗片律動') {\n        const field = [...(player.active ? [player.active] : []), ...player.bench];\n",
    "\n      if (ab.name === '鱗片律動') {\n        if (player.deck.length === 0) return;\n        const field = [...(player.active ? [player.active] : []), ...player.bench];\n"
   ],
   [
    "\n        if (player.hand.length !== 0) return;\n      }\n",
    "\n        if (player.hand.length !== 0) return;\n        if (player.deck.length === 0) return;\n      }\n"
   ],
   [
    "\n      //     那是對的（不能看**內容**），但**張數**是公開資訊，regA 端也早就寫了「牌庫為空」的拒絕。\n      // >>> v6494-coin-ability-gate\n",
    "\n      //     那是對的（不能看**內容**），但**張數**是公開資訊，regA 端也早就寫了「牌庫為空」的拒絕。\n      if ((ab.name === '王者呼聲' || ab.name === '金屬信號' || ab.name === '天空抽出')\n          && player.deck.length === 0) return;\n      // >>> v6494-coin-ability-gate\n"
   ]
  ]
 },
 "src/lib/game/selection-ui.ts": {
  "marker": "\n  'v327-octopus-water-clean',      // 章魚桶｜水流清洗：若希望\n  // ⭐v6.771 移除 'self-swap-active-bench'：自我互換全部走 selfSwapPost（do-switch）；「若希望」在出招前就問過，選了「是」就要選一隻。\n  'lucky-gift-self',               // 信使鳥｜幸福禮物（自方階段）：若希望\n",
  "pairs": [
   [
    "\n  'v327-octopus-water-clean',      // 章魚桶｜水流清洗：若希望\n  // ⭐v6.771 移除 'self-swap-active-bench'：自我互換全部走 selfSwapPost（do-switch）；「若希望」在出招前就問過，選了「是」就要選一隻。\n  'lucky-gift-self',               // 信使鳥｜幸福禮物（自方階段）：若希望\n",
    "\n  'v327-octopus-water-clean',      // 章魚桶｜水流清洗：若希望\n  'self-swap-active-bench',        // 狡兔三窟 等自身換場（共用 resolver）：若希望互換\n  'lucky-gift-self',               // 信使鳥｜幸福禮物（自方階段）：若希望\n"
   ]
  ]
 },
 "src/lib/game/types.ts": {
  "marker": "\n  _blindKoNoPrize?: { p1?: boolean; p2?: boolean };\n  /**\n   * ⭐v6.771（站長 2026-12-27 判定第 2 題；官方 Q&A：幸運頭盔／希望護身符／死亡宣告 × 九尾）：\n   *   障眼法生效中的寶可夢昏厥 ⇒ 獎賞先記在這裡，等「受到傷害時／昏厥時」的效果（含選擇視窗）全部處理完，\n   *   才由 effects.settleBlindKoPrizes 數一次手牌決定給不給。沒有障眼法的昏厥不會寫這個欄位。\n   *   heldVerdict＝勝負要等這一筆才能判（昏厥方也沒有寶可夢可上場、同時還有選擇視窗）。\n   */\n  _blindKoPrizes?: Array<{ ownerIdx: 0 | 1; takerIdx: 0 | 1; prizes: number; wasActive: boolean; name: string; heldVerdict?: boolean }>;\n  /** ⭐v6.771 這一輪昏厥處理中，障眼法持有方已經拿進手牌的獎賞張數（數手牌時要扣掉；沒有障眼法時不寫）。 */\n  _blindKoTaken?: { p1?: number; p2?: number };\n  _counterMoveSrcIids?: string[];  // v5.947 本 action 因「移動/改放傷害指示物」(非治療)而減傷的來源 iid;markHealsByDamageDecrease 跳過不誤標 healedThisTurn\n",
  "pairs": [
   [
    "\n  _blindKoNoPrize?: { p1?: boolean; p2?: boolean };\n  /**\n   * ⭐v6.771（站長 2026-12-27 判定第 2 題；官方 Q&A：幸運頭盔／希望護身符／死亡宣告 × 九尾）：\n   *   障眼法生效中的寶可夢昏厥 ⇒ 獎賞先記在這裡，等「受到傷害時／昏厥時」的效果（含選擇視窗）全部處理完，\n   *   才由 effects.settleBlindKoPrizes 數一次手牌決定給不給。沒有障眼法的昏厥不會寫這個欄位。\n   *   heldVerdict＝勝負要等這一筆才能判（昏厥方也沒有寶可夢可上場、同時還有選擇視窗）。\n   */\n  _blindKoPrizes?: Array<{ ownerIdx: 0 | 1; takerIdx: 0 | 1; prizes: number; wasActive: boolean; name: string; heldVerdict?: boolean }>;\n  /** ⭐v6.771 這一輪昏厥處理中，障眼法持有方已經拿進手牌的獎賞張數（數手牌時要扣掉；沒有障眼法時不寫）。 */\n  _blindKoTaken?: { p1?: number; p2?: number };\n  _counterMoveSrcIids?: string[];  // v5.947 本 action 因「移動/改放傷害指示物」(非治療)而減傷的來源 iid;markHealsByDamageDecrease 跳過不誤標 healedThisTurn\n",
    "\n  _blindKoNoPrize?: { p1?: boolean; p2?: boolean };\n  _counterMoveSrcIids?: string[];  // v5.947 本 action 因「移動/改放傷害指示物」(非治療)而減傷的來源 iid;markHealsByDamageDecrease 跳過不誤標 healedThisTurn\n"
   ],
   [
    "\n    fieldWideQualifiedAtHit?: string[];\n    /** ⭐v6.771 持有者選了「先處理哪一項」：pick＝剛選的那一步、done＝已經單獨跑完的步驟（engine.onDamagedSteps 的 id）。 */\n    pick?: string;\n    done?: string[];\n  }>;\n",
    "\n    fieldWideQualifiedAtHit?: string[];\n  }>;\n"
   ],
   [
    "\n  // <<< v6373-as-of-declaration-holders-type\n  /** ⭐v6.771 宣告這一招的寶可夢（iid＋卡號）：獎賞修正照宣告當下的攻擊方判斷，牠已同時昏厥／離場也讀得到。設定、清除與持有者快照同一處。 */\n  _attackTimeAttacker?: { iid: string; cardId: string };\n}\n",
    "\n  // <<< v6373-as-of-declaration-holders-type\n}\n"
   ]
  ]
 },
 "src/lib/game/usable-gates.ts": {
  "marker": "\nimport type { Card } from '$lib/cards/types';\nimport type { GameState } from './types';\n\n",
  "pairs": [
   [
    "\nimport type { Card } from '$lib/cards/types';\nimport type { GameState } from './types';\n\n",
    "\nimport type { Card } from '$lib/cards/types';\n\n"
   ],
   [
    "\n\n// >>> v6771-deck-gate\n/**\n * ⭐v6.771（站長 2026-12-27 判定）「牌庫（與手牌）張數已知 ⇒ 用了也不會有任何變化 ⇒ 不能使用」——特性、訓練家卡、競技場共用的**唯一一份**判準。\n *   依據：進階手冊 A-02（特性）、B-01／B-03／B-04（訓練家卡）；官方 Q&A：交易、重步跳躍、妮莫、能量輸送、桌台市、神秘花園「不可以」。\n *   ・只看**張數**（公開資訊），不看內容（帶條件的搜尋可以宣告找不到）。\n *   ・站長 2026-12-28 的標準（鐵律 Rule 26a）：寫「必須丟手牌才可使用」＝代價，只看後面那段；丟牌直接寫在效果裡＝效果。\n *   ・為了使用而付出的代價（高級球丟 2 張、艾莉絲的鬥志丟 1 張、閃焰魔法丟能量）**不算**有變化（Q&A 艾莉絲的鬥志手牌 8 張不可以）。\n *   ・丟棄／放回是「效果」的不在表上（調換票＝放回獎賞卡，站長 2026-12-28 判定牌庫 0 張可以用；沐淨、海岱、凰檗、夜間學院、狂歡浪舞鴨｜快節奏：牌庫 0 張仍可以使用）。\n *   新卡：卡面整個效果都要動到牌庫 ⇒ 在對應的表加一行（test-v6771-c 會用卡面掃描檢查漏列）。\n */\nexport type DeckGateNeed =\n  | 'own-deck'            // 自己的牌庫至少 1 張\n  | 'opp-deck'            // 對手的牌庫至少 1 張\n  | 'any-deck'            // 任一方的牌庫至少 1 張（雙方各抽 1 張）\n  | 'own-hand-or-deck'    // 自己的手牌洗回牌庫再抽（Q&A 莉莉艾的決意）\n  | 'opp-hand-or-deck'    // 對手的手牌洗回牌庫再抽（Q&A 曲扭未來：對手手牌 0 張可以）\n  | 'any-hand-or-deck'    // 雙方都洗回再抽（Q&A 裁判、滑稽演員：任一方手牌或牌庫有 1 張以上就可以）\n  | { fillTo: number; handCost: 0 | 1 };   // 抽到手牌滿 N 張（先付 handCost 張手牌後還要抽得到）\n\n/** hand／oppHand 都不含「正在使用的這張卡」 */\nexport interface DeckGateCounts { deck: number; oppDeck: number; hand: number; oppHand: number }\n\nexport function deckGateMet(need: DeckGateNeed, c: DeckGateCounts): boolean {\n  switch (need) {\n    case 'own-deck': return c.deck > 0;\n    case 'opp-deck': return c.oppDeck > 0;\n    case 'any-deck': return c.deck + c.oppDeck > 0;\n    case 'own-hand-or-deck': return c.hand + c.deck > 0;\n    case 'opp-hand-or-deck': return c.oppHand + c.oppDeck > 0;\n    case 'any-hand-or-deck': return c.hand + c.deck + c.oppHand + c.oppDeck > 0;\n    default: return c.deck > 0 && c.hand - need.handCost < need.fillTo;\n  }\n}\n\nconst deckGateRows = (rows: ReadonlyArray<readonly [DeckGateNeed, readonly string[]]>): ReadonlyMap<string, DeckGateNeed> =>\n  new Map(rows.flatMap(([need, names]) => names.map((n) => [n, need] as const)));\n\n/** 特性（鍵＝特性名）。按鈕、手牌特性、放置／進化／上場／回備戰的詢問都問這一份。 */\nexport const ABILITY_DECK_GATE = deckGateRows([\n  ['own-deck', [\n    // 抽牌\n    '逃跑抽出', '深海抽出', '天空抽出', '快走', '交易', '月光循環', '使者衝刺', '招財進寶', '再構築', '精神抽出', '扭轉乾坤',\n    // 查看牌庫／從牌庫選擇\n    '夜間工作', '波導探求者', '偵查指令', '集客', '搜尋點心', '震顫翅', '蒐證', '王者呼聲', '金屬信號', '進化指引', '風扇呼喚',\n    '收集香氣', '百花齊放', '毛象搬運', '四季變換', '旅途牽絆', '拍檔呼喚', '衝衝鼓', '殺手鐧捕捉', '搜尋寶石', '狂挖', '全能變身',\n    // 從牌庫附能／附道具／進化／放置\n    '惡棍衝天', '頸傘發電', 'X啟動', '鱗片律動', '金屬製造者', '日出', '團結之陣', '能量舞步', '霸者咆哮', '龐克練肌', '振翅高飛',\n    '臨場背負', '緊急進化', '脫殼', '增長繭',\n    '重步跳躍',   // 「將自己的牌庫下方1張卡丟棄。然後…」前半做不到 ⇒ 後半也不做（Q&A 不可以）\n  ]],\n  ['opp-deck', ['突然削退', '沙之羽擊']],\n  ['any-deck', ['勸誘羽', '勸誘亮光']],\n  ['opp-hand-or-deck', ['曲扭未來']],\n  [{ fillTo: 7, handCost: 1 }, ['閃焰魔法']],\n  [{ fillTo: 6, handCost: 0 }, ['閃光抽出']],\n  [{ fillTo: 8, handCost: 0 }, ['怨影使者']],\n]);\n\n/** 先丟光手牌、再從牌庫拿的卡。牌庫 0 張時可以用但只會丟手牌 ⇒ AI 不打（ai.ts）。 */\nexport const DISCARD_HAND_EFFECT: readonly string[] = ['丹瑜', '青木的手法'];\n\n/** 物品／支援者（鍵＝卡名）。手牌黃框、PLAY_TRAINER、AI、借用支援者效果的招式都經過 canPlayTrainer ⇒ 問這一份。 */\nexport const TRAINER_DECK_GATE = deckGateRows([\n  ['own-deck', [\n    // 物品\n    '開洞之鏟', '勝利之證', '超級信號', '寶可平板', '戰鬥鑼', '好友寶芬', '太晶珠', '赫普的包包', '捕蟲組合', '火箭隊的接收器', '冒險提燈',\n    '能量硬幣', '能量輸送', '能量輸送PRO', '覺醒戰鼓', '推理組合', '高級香氛', '貴重手推車', '寶可裝置3.0', '精靈球', '火箭隊的超級球',\n    '洛拍棒', '招式學習器機', '訂購盒', '甜蜜球', '秘密箱', '黑暗球', '珍寶配件', '完全體攪拌器', '大師球', '幫忙鈴', '高級球',\n    // 支援者\n    '小光', '鬥子', '蓋伊', '越橘的一步棋', '吹火人', '卡娜莉', '阿響的冒險', '火箭隊的雅典娜', '火箭隊的拉姆達', '火箭隊的蘭斯', '琵魯',\n    '小霞的朝氣', '主持人的帶動', '基利', '赤松', '暗碼迷的解讀', '女服務生', '杜若', '探險家的嚮導', '小剛的發掘',\n    '黑連', '野餐女孩', '毅萬與馥好', '阿克羅瑪的執著', '席藍', '納莉', '帕底亞的夥伴', '玳蘿', '阿杏的秘招', '賽吉',\n    '小楓與小南的修行', '松葉的信心', '捷朵', '八朔', '仙后',\n  ]],\n  ['opp-deck', ['配樂之笛']],\n  ['own-hand-or-deck', ['莉莉艾的決意', '紫竽', '朵拉塞娜',\n    // 「將自己的手牌全部丟棄，從牌庫…」：丟手牌是效果 ⇒ 牌庫 0 張也會讓現狀有變動、可以用（站長 2026-12-28 改判；同句型 Q&A 沐淨「可以」）\n    ...DISCARD_HAND_EFFECT]],\n  ['any-hand-or-deck', ['裁判', '滑稽演員', '悟松', '不公印章', '火箭隊的阿波羅']],\n  [{ fillTo: 6, handCost: 1 }, ['艾莉絲的鬥志']],\n]);\n\n/** 競技場「可使用1次」的效果（鍵＝卡名）；放置競技場本身不受影響。夜間學院是把手牌放上牌庫 ⇒ 不在表上（Q&A 可以）。 */\nexport const STADIUM_DECK_GATE = deckGateRows([\n  ['own-deck', ['密阿雷市', '尖釘鎮道館', '壯偉碩木', '化石採掘場', '稜鏡塔', '火箭隊的工廠', '神秘花園']],\n]);\n\nfunction deckGateOf(\n  table: ReadonlyMap<string, DeckGateNeed>, name: string | undefined, state: GameState, idx: 0 | 1, usedFromHand: 0 | 1,\n): boolean {\n  const need = name === undefined ? undefined : table.get(name);\n  if (!need) return true;\n  const me = state.players[idx], opp = state.players[(1 - idx) as 0 | 1];\n  return deckGateMet(need, {\n    deck: me.deck.length, oppDeck: opp.deck.length, hand: me.hand.length - usedFromHand, oppHand: opp.hand.length,\n  });\n}\nexport const abilityDeckUsable = (state: GameState, idx: 0 | 1, abilityName: string): boolean =>\n  deckGateOf(ABILITY_DECK_GATE, abilityName, state, idx, 0);\nexport const trainerDeckUsable = (state: GameState, idx: 0 | 1, cardName: string): boolean =>\n  deckGateOf(TRAINER_DECK_GATE, cardName, state, idx, 1);\nexport const stadiumDeckUsable = (state: GameState, idx: 0 | 1, stadiumName: string | undefined): boolean =>\n  deckGateOf(STADIUM_DECK_GATE, stadiumName, state, idx, 0);\n// <<< v6771-deck-gate\n",
    "\n"
   ]
  ]
 },
 "src/lib/img-retry.ts": {
  "marker": "\n  // v6.770 選官方原圖時，本站縮圖排最前面（代理也是去官網抓，官網停了兩條都不通）\n  // v6.771 官網停了 ⇒ 備用圖排最前面（它也沒有才試代理與官網）；沒停 ⇒ 備用圖排最後（盤面自己就在抓它）\n  const thumb = thumbOf(url), retry = thumb && thumb + '?_r=' + Date.now();\n  const list = (thumb && officialImagesDown() ? [retry, proxied(url, width), url] : [...new Set([isUsingOfficialCardImages() ? thumb : '', proxied(url, width), url, isUsingOfficialCardImages() ? '' : retry])]).filter(Boolean), runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n",
  "pairs": [
   [
    "\n  // v6.770 選官方原圖時，本站縮圖排最前面（代理也是去官網抓，官網停了兩條都不通）\n  // v6.771 官網停了 ⇒ 備用圖排最前面（它也沒有才試代理與官網）；沒停 ⇒ 備用圖排最後（盤面自己就在抓它）\n  const thumb = thumbOf(url), retry = thumb && thumb + '?_r=' + Date.now();\n  const list = (thumb && officialImagesDown() ? [retry, proxied(url, width), url] : [...new Set([isUsingOfficialCardImages() ? thumb : '', proxied(url, width), url, isUsingOfficialCardImages() ? '' : retry])]).filter(Boolean), runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n",
    "\n  // v6.770 選官方原圖時，本站縮圖排最前面（代理也是去官網抓，官網停了兩條都不通）\n  const list = [...new Set([isUsingOfficialCardImages() ? thumbOf(url) : '', proxied(url, width), url])].filter(Boolean), runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n"
   ],
   [
    "\n    if (over || i >= list.length || runs[i]) return;\n    if (i > 1) runs[i - 2]?.stop();                                // 一張卡同時最多兩條\n    const one = runs[i] = loadOne(list[i]);\n",
    "\n    if (over || i >= list.length || runs[i]) return;\n    const one = runs[i] = loadOne(list[i]);\n"
   ],
   [
    "\n  markOfficialImagesDown();\n  // 畫面上等著的先換；其餘（延遲載入、還沒捲到）分批換，圖多的頁面才不會卡一下（v6.770 複審）。\n  const seen = [...officialWait].map((n) => officialPending.get(n));\n  officialWait.forEach((n) => officialPending.delete(n));\n  const rest = [...officialPending.values()];\n  officialPending.clear(); officialWait.clear();\n  officialSeen?.disconnect(); officialSeen = null;\n  seen.forEach((useIt) => useIt?.());\n  const step = () => { rest.splice(0, 200).forEach((useIt) => useIt()); if (rest.length) setTimeout(step, 16); };\n  if (rest.length) step();\n}\n",
    "\n  markOfficialImagesDown();\n  const all = [...officialPending.values()];\n  officialPending.clear(); officialWait.clear();\n  officialSeen?.disconnect(); officialSeen = null;\n  all.forEach((useIt) => useIt());\n}\n"
   ],
   [
    "\n  /** 玩家點了還空著的那一格 ⇒ 不等退避，馬上再抓一次（原本的點擊動作照常）。 */\n  const tap = () => { if (disposed || !battleArt || shown()) return; raceN = 0; raceAt = Date.now() - RACE_BUSY_MS; racing.get(original)?.(); race(); };\n  const box = node.parentElement ?? null;\n",
    "\n  /** 玩家點了還空著的那一格 ⇒ 不等退避，馬上再抓一次（原本的點擊動作照常）。 */\n  const tap = () => { if (disposed || !battleArt || shown()) return; raceN = 0; raceAt = Date.now() - RACE_BUSY_MS; race(); };\n  const box = node.parentElement ?? null;\n"
   ],
   [
    "\n  const onStall = () => {\n    if (disposed || !original) return;\n    const cur = requestedUrl();\n",
    "\n  const onStall = () => {\n    if (disposed || tries >= MAX_RETRY || !original) return;\n    const cur = requestedUrl();\n"
   ],
   [
    "\n    clear();\n    if (tries >= MAX_RETRY) { keepTrying(); return; }\n    if (officialImagesDown() && thumbOf(original)) { fail(false); return; }   // v6.771 代理也是去官網抓 ⇒ 不走那條\n    if (cur.startsWith('https://images.weserv.nl/')) {\n",
    "\n    clear();\n    if (cur.startsWith('https://images.weserv.nl/')) {\n"
   ],
   [
    "\n\n  // >>> v6771-thumb-again\n  /** 備用圖（本站縮圖）也要重試：官網停了就先只抓它；沒停就和官網、代理輪流。網址加時間，不沿用剛失敗的那一次。 */\n  let late = 0;\n  const again = (): string => { const thumb = thumbOf(original); return thumb && thumb + '?_r=' + Date.now(); };\n  // 停機判定在同一頁不會自己解除 ⇒ 用完四次之後每第三次仍試官網（新卡還沒有縮圖、或官網已經恢復時才出得來）\n  const thumbTurn = (n: number) => late > 0 ? late % 3 !== 0 : officialImagesDown() || n === 3 || (n === 1 && !battleArt);\n  /** 四次都失敗、但格子還空著 ⇒ 隔 30、60、120 秒再試一次，不永遠放棄；背景、斷線時不抓。 */\n  const keepTrying = () => {\n    clear();\n    if (battleArt && canLoadImages()) return;                       // 手機盤面有 race() 一直在試\n    timer = setTimeout(() => {\n      if (disposed || shown()) return;\n      if (document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) { keepTrying(); return; }\n      late++; tries = MAX_RETRY - 1;\n      attempt();\n    }, 30_000 * 2 ** Math.min(late, 2));\n    (timer as unknown as { unref?: () => void })?.unref?.();\n  };\n  // <<< v6771-thumb-again\n  const attempt = (): void => {\n",
    "\n\n  const attempt = (): void => {\n"
   ],
   [
    "\n    const n = tries++;\n    const thumb = thumbTurn(n) ? again() : '';\n    if (thumb) { node.src = thumb; startWatch(); return; }\n    let next = original;\n",
    "\n    const n = tries++;\n    let next = original;\n"
   ],
   [
    "\n    const failedThumb = noted && !thumbBackup && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    if (noted && prioritiseThumbnail() && !officialImagesDown()) {\n      // 載入失敗的第一張縮圖先換另一個小圖來源，避免同批手牌立即下載多張大圖。\n",
    "\n    const failedThumb = noted && !thumbBackup && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    if (noted && prioritiseThumbnail()) {\n      // 載入失敗的第一張縮圖先換另一個小圖來源，避免同批手牌立即下載多張大圖。\n"
   ],
   [
    "\n    }\n    if (tries >= MAX_RETRY) { keepTrying(); return; }                // v6.771\n    const delay = awaitingBattleProxy() ? BATTLE_PROXY_FAILOVER_MS\n      : failedThumb && !officialImagesDown() ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)];\n    timer = setTimeout(attempt, delay);\n",
    "\n    }\n    const delay = awaitingBattleProxy() ? BATTLE_PROXY_FAILOVER_MS\n      : failedThumb ? 0 : BACKOFF_MS[Math.min(tries, BACKOFF_MS.length - 1)];\n    timer = setTimeout(attempt, delay);\n"
   ],
   [
    "\n    node.removeAttribute('data-img-retrying');\n    tries = 0; late = 0;                                              // 成功即歸零，之後再壞還有完整額度\n    clear();\n",
    "\n    node.removeAttribute('data-img-retrying');\n    tries = 0;                                                        // 成功即歸零，之後再壞還有完整額度\n    clear();\n"
   ],
   [
    "\n      if (battleArt) listen(url);\n      tries = 0; late = 0;\n      clear();\n",
    "\n      if (battleArt) listen(url);\n      tries = 0;\n      clear();\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.771';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.771';\n",
    "\n */\nexport const VERSION = '6.770';\n"
   ]
  ]
 },
 "src/routes/card/[id]/+page.svelte": {
  "marker": "\n  <div class=\"body\">\n    <img use:retryImg={{ url: card.imageUrl, width: 900 }} class=\"img\" src={card.imageUrl} alt={card.name} fetchpriority=\"high\" width=\"367\" height=\"512\" />\n    <div class=\"side\">\n",
  "pairs": [
   [
    "\n  <div class=\"body\">\n    <img use:retryImg={{ url: card.imageUrl, width: 900 }} class=\"img\" src={card.imageUrl} alt={card.name} fetchpriority=\"high\" width=\"367\" height=\"512\" />\n    <div class=\"side\">\n",
    "\n  <div class=\"body\">\n    <img use:retryImg={card.imageUrl} class=\"img\" src={card.imageUrl} alt={card.name} fetchpriority=\"high\" width=\"367\" height=\"512\" />\n    <div class=\"side\">\n"
   ]
  ]
 },
 "src/routes/cards/+page.svelte": {
  "marker": "\n          >\n            <img use:retryImg={{ url: selected.imageUrl, width: 900 }} class=\"detailImg\" src={selected.imageUrl} alt={selected.name} />\n            <span class=\"zoomHint\">🔍</span>\n",
  "pairs": [
   [
    "\n          >\n            <img use:retryImg={{ url: selected.imageUrl, width: 900 }} class=\"detailImg\" src={selected.imageUrl} alt={selected.name} />\n            <span class=\"zoomHint\">🔍</span>\n",
    "\n          >\n            <img use:retryImg={selected.imageUrl} class=\"detailImg\" src={selected.imageUrl} alt={selected.name} />\n            <span class=\"zoomHint\">🔍</span>\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n        <button class=\"pv-img-btn\" type=\"button\" onclick={() => openLightbox(pv.imageUrl)} title=\"點擊放大\">\n          <img use:retryImg={{ url: pv.imageUrl, width: 900 }} class=\"pv-img\" src={pv.imageUrl} alt={pv.name} />\n          <span class=\"pv-zoom-hint\">🔍</span>\n",
  "pairs": [
   [
    "\n        <button class=\"pv-img-btn\" type=\"button\" onclick={() => openLightbox(pv.imageUrl)} title=\"點擊放大\">\n          <img use:retryImg={{ url: pv.imageUrl, width: 900 }} class=\"pv-img\" src={pv.imageUrl} alt={pv.name} />\n          <span class=\"pv-zoom-hint\">🔍</span>\n",
    "\n        <button class=\"pv-img-btn\" type=\"button\" onclick={() => openLightbox(pv.imageUrl)} title=\"點擊放大\">\n          <img use:retryImg={pv.imageUrl} class=\"pv-img\" src={pv.imageUrl} alt={pv.name} />\n          <span class=\"pv-zoom-hint\">🔍</span>\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { fixedAttackEnergyDiscard } from '$lib/game/effects/_shared';\n  import { ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec, type PreDiscardSpec, PASSIVE_STADIUMS, getEnergyDiscardUnits, effectivePreDiscardMin, preDiscardOptInThreshold, ABILITY_RETREAT_MOD, SPECIAL_ENERGY_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS, energyProvidesType, preDiscardEnergyEligible, OPTIN_NO_PAYMENT, damageCounterCount, stampClientVersion, isAllPowerSoulBlocked } from '$lib/game/effects'; // v5.992 若希望 opt-in sentinel / ⭐v6.349 preDiscardEnergyEligible\n  import { JAMMING_TOWER_STADIUMS } from '$lib/game/effects/cards/stadiums';\n",
  "pairs": [
   [
    "\n  import { fixedAttackEnergyDiscard } from '$lib/game/effects/_shared';\n  import { ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec, type PreDiscardSpec, PASSIVE_STADIUMS, getEnergyDiscardUnits, effectivePreDiscardMin, preDiscardOptInThreshold, ABILITY_RETREAT_MOD, SPECIAL_ENERGY_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS, energyProvidesType, preDiscardEnergyEligible, OPTIN_NO_PAYMENT, damageCounterCount, stampClientVersion, isAllPowerSoulBlocked } from '$lib/game/effects'; // v5.992 若希望 opt-in sentinel / ⭐v6.349 preDiscardEnergyEligible\n  import { JAMMING_TOWER_STADIUMS } from '$lib/game/effects/cards/stadiums';\n",
    "\n  import { fixedAttackEnergyDiscard } from '$lib/game/effects/_shared';\n  import { ATTACK_PRE_DISCARD_CHOICE, type PreDiscardSpec, PASSIVE_STADIUMS, getEnergyDiscardUnits, effectivePreDiscardMin, preDiscardOptInThreshold, ABILITY_RETREAT_MOD, SPECIAL_ENERGY_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS, energyProvidesType, preDiscardEnergyEligible, OPTIN_NO_PAYMENT, damageCounterCount, stampClientVersion, isAllPowerSoulBlocked } from '$lib/game/effects'; // v5.992 若希望 opt-in sentinel / ⭐v6.349 preDiscardEnergyEligible\n  import { JAMMING_TOWER_STADIUMS } from '$lib/game/effects/cards/stadiums';\n"
   ],
   [
    "\n  import { estimateAllAttacks, estimateShortText, hasEstimateToShow, warnEstimateOnce, type DamageEstimate } from '$lib/game/damage-estimate';\n  import { stadiumDeckUsable } from '$lib/game/usable-gates';   // ⭐v6.771\n\n",
    "\n  import { estimateAllAttacks, estimateShortText, hasEstimateToShow, warnEstimateOnce, type DamageEstimate } from '$lib/game/damage-estimate';\n\n"
   ],
   [
    "\n    !(stadiumCard && PASSIVE_STADIUMS.has(stadiumCard.name)) &&\n    stadiumDeckUsable(game, myIdx, stadiumCard?.name) &&   // ⭐v6.771 牌庫 0 張不能使用的競技場（與引擎同一份）\n    // v5.212：祭典樂舞 pending 期間禁用場地卡\n",
    "\n    !(stadiumCard && PASSIVE_STADIUMS.has(stadiumCard.name)) &&\n    // v5.212：祭典樂舞 pending 期間禁用場地卡\n"
   ],
   [
    "\n      const _k = `${sourceCardName}|${atk.name}`;\n      const _needsChoice = isCopyAttackKey(_k) || !!preAttackChoiceSpec(_k, game, game.activePlayerIndex, pool);\n      if (uiAttackStep(game, activePlayer.active, attackIndex, _needsChoice) === 'gate') {\n",
    "\n      const _k = `${sourceCardName}|${atk.name}`;\n      const _needsChoice = isCopyAttackKey(_k) || !!ATTACK_PRE_DISCARD_CHOICE.get(_k);\n      if (uiAttackStep(game, activePlayer.active, attackIndex, _needsChoice) === 'gate') {\n"
   ],
   [
    "\n    const key = `${sourceCardName}|${atk.name}`;\n    const spec = preAttackChoiceSpec(key, game, game.activePlayerIndex, pool);   // ⭐v6.771 手牌不夠丟就不問（花切舞）\n    if (!spec) {\n",
    "\n    const key = `${sourceCardName}|${atk.name}`;\n    const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);\n    if (!spec) {\n"
   ],
   [
    "\n    const rest = chain.slice(1);\n    const spec = terminalKey && game ? preAttackChoiceSpec(terminalKey, game, game.activePlayerIndex, pool) : undefined;\n    if (spec && head) {\n",
    "\n    const rest = chain.slice(1);\n    const spec = terminalKey ? ATTACK_PRE_DISCARD_CHOICE.get(terminalKey) : undefined;\n    if (spec && head) {\n"
   ]
  ]
 },
 "src/routes/game/MobilePortraitBattle.svelte": {
  "marker": "\n  {#if stadiumCard}\n    <div class=\"mp-stadium-bg-layer\" style:background-image=\"url({cardThumb(stadiumCard.imageUrl)})\" aria-hidden=\"true\"></div>\n  {/if}\n",
  "pairs": [
   [
    "\n  {#if stadiumCard}\n    <div class=\"mp-stadium-bg-layer\" style:background-image=\"url({cardThumb(stadiumCard.imageUrl)})\" aria-hidden=\"true\"></div>\n  {/if}\n",
    "\n  {#if stadiumCard}\n    <div class=\"mp-stadium-bg-layer\" style:background-image=\"url({stadiumCard.imageUrl})\" aria-hidden=\"true\"></div>\n  {/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n        <div class=\"log-body\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n        <div class=\"log-body\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.755\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.754\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.755\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.754\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.754\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n        <div class=\"log-body\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.771</span> <b>修正約 30 項對戰規則；卡圖載不出來會自動重抓</b><br></summary>\n        <div class=\"log-body\">規則：拿完獎賞卡時雙方都沒有寶可夢，由拿完的一方獲勝；招式的「選擇最多 N 張」可以選 0 張；自己的招式打到自己的寶可夢會計算弱點、減傷和太晶；對手備戰只剩不受影響的寶可夢時，老大的指令仍可使用；牌庫沒有牌時，不能用抽牌或找牌的特性。卡圖或匯出牌組圖片抓不到圖時，會自動再抓。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.755\">\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n        <div class=\"log-body\"><ul><li>自動配對中可以切換到網站的其他頁面，照樣繼續排隊；畫面下方會顯示等待時間和取消按鈕，找到對手時在哪一頁都會跳出「接受／拒絕」。</li><li>積分賽和一般對戰可以同時排隊：先找到對手的先打，另一種先暫停；雙方都接受之後另一種自動取消，沒有成立的話兩種都繼續排，等待時間不會重算。</li><li>進入任何對戰（包含錦標賽上場、開房間、加入房間）、關閉網頁或登出，會自動停止排隊。</li><li>先攻後攻的選法全站統一成同一種按鈕。</li><li>牌組編輯器的功能按鈕分成「匯入、匯出、管理」三排。</li><li>卡片篩選選中的按鈕統一成綠色；名片上不公開的項目統一用刪除線表示；牌組公布欄的分頁改成底線樣式。</li><li>在一般對戰、積分賽或單機對戰中，已報名的錦標賽開放報到時會跳出報到視窗，不用離開對戰就能報到。</li><li>積分賽頁的「我的積分」新增 PR：和本季完成定級的玩家相比，積分大約高於多少百分比的玩家，只有自己看得到。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.727\">\n        <summary><span class=\"ver-badge\">v6.727</span> <b>牌組公布欄新增代表卡</b><br>投稿一般或賽事牌組時，可從牌組內挑選一張代表卡。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.771\n",
  "pairs": [
   [
    "6.771\n",
    "6.770\n"
   ]
  ]
 }
};

export function revertV6771IfPresent(path, source) {
  const edit = V6771_EDITS[path];
  let text = revertV6772IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6771 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
