/**
 * 訓練家效果登錄表
 *
 * TRAINER_EFFECTS: cardName → 效果函式（即時效果或回傳 pendingSelection）
 * RESOLVERS:       effectKey → 玩家選擇後的繼續函式
 *
 * M2 實裝：常見非互動支援者 + 常見物品（切換/球/藥水）
 * M3/M4 逐步填入更多效果
 */

import { energySelectionValid, pickFewestEnergyCards } from './energy-selection';
import { LEGACY_FIXED_ENERGY_DISCARDS, setFixedDiscardRules } from './effects/_shared';
import type { Card, EnergyType } from '$lib/cards/types';
import { STATUS_NAME } from './status-display';   // ⭐v6.556 狀態官方用詞的唯一出口
import { ENERGY_LABEL } from '$lib/cards/energy'; // v5.801 屬性→CJK 標籤(丟對手【X】能量 log)
import { hasOakEye, faceAttackDamage } from './effects/_shared'; // v5.789 監視之眼 gate
import { canEffectPlaceOnBench } from './effects/_shared'; // ⭐v6.634 效果放備戰：排除海豚俠ex｜全能靈魂
import { withAttackDamageTaken, addToolDiscardLog } from './effects/_shared'; // ⭐v6.256「受到的招式的傷害」唯一中央寫入點
import { PENDING_REFRESH_ON_POP, koEnergyStillInDiscard } from './effects/_shared'; // ⭐v6.771 排隊的視窗浮上來時重算候選
import { openGroupedDeckSearch } from './effects/_shared'; // ⭐v6.668 「各選 1 張」多組選擇中央管線
import { legendPeakPrizeReduction } from './effects/_shared'; // v6.077 傳說的山頂（【無】被招式傷害KO 獎賞-1）
import { markDamageCounterMovedFrom } from './effects/_shared'; // v5.947 移動指示物非治療
import { hasStatusInAnySlot, countSpecialConditions } from './effects/_shared'; // v5.834 跨三槽狀態讀取
import { dispatchCopiedAttack } from './effects/_shared'; // ⭐v6.337 借招轉接唯一出口
import { regAttackPrecondition, secondPlayerFirstTurnOnlyBlock } from './attack-use-precondition'; // ⭐v6.438 招式使用條件（leaf）
// ⭐v6.337 借招家族中央管線（候選枚舉 + 選招判準只有這一份）
import { copyAttackCandidates, copyAttackCooldownNote, pickCopiedAttack } from './copy-attack';

import type { GameState, PlayerState, CardInstance, PendingSelection, GameAction, SpecialCondition, FieldWideRetalHolderSnapshot } from './types';
// ⭐v6.213 2 階判定的 per-pool 索引（leaf，只 import type ⇒ 不可能循環）
import { isStage2ByEvoVariant } from './stage2-index';

// ── 基礎設施 → 從 effects/_shared.ts 匯入 ──────────────────────────────────
//
// v2.05 起，effects 模組的型別 / 登錄表 / 登錄函式 / 共用 helper 集中在
// ./effects/_shared.ts。所有 effects/cards/*.ts 子檔也從同一個地方 import，
// 確保 reg() / regR() / regG() 寫入的是同一份 Map 實例。
// effects.ts 仍保留所有尚未被搬遷的卡牌 reg 呼叫。

import type { EffectFn, ResolveFn, TrainerGuardFn, AttackPreFn, AttackPostFn, PreDiscardSpec } from './effects/_shared';
import { isBasicPokemonCard, isBasicPokemonOnField, getBasicEnergyType, isBasicEnergyOfType, isMegaExCard, isPokemonExCard, isRulePokemon, isRuleBoxExOrV, isRocketTeamPokemonCard } from './selection-filter'; // v6.069 getBasicEnergyType：基本能量 pokemonType 恒 null，禁直讀（v6.008）
// >>> v6402-luxury-bomb-import
// ⭐v6.402：超級進化ex 判準放在 leaf（selection-filter）而不是 tools.ts —— effects→tools 是既有反向 edge，
//   往那裡新增 symbol 會被 anti-pattern-lint [O] 擋（module-init 循環 TDZ）。本檔只轉發給 engine。
import { megaExAttackerAndNonMegaHolder, LUXURY_BOMB_DAMAGE_THRESHOLD, luxuryBombGateOk } from './selection-filter';
export { megaExAttackerAndNonMegaHolder, LUXURY_BOMB_DAMAGE_THRESHOLD, luxuryBombGateOk };
// <<< v6402-luxury-bomb-import
import { placedBenchInstance } from './effects/_shared'; // v5.745 放場裸化+justPlaced中央
import { mandatoryTargetCount } from './effects/_shared'; // ⭐v6.305 卡面寫死目標隻數 → 強制選滿
import { startEnergyChain } from './effects/cards/v158_energy_chain';
import { copyAttackPostDispatch } from './effects/_shared';
import { getKODefenderEnergyInDiscard, getKODefenderSnapshot, pluckOppEnergyActiveOrDiscard } from './effects/_shared'; // v5.774 KO 對手戰鬥位 pre-KO 快照中央存取
import { openDeckViewReshuffle, setBloomEffectiveFn, setAbilityHolderEffectiveFn, setAbilityHolderEffectiveAtFn, setEffectivePokemonTypesFn, abilityUsedAfterSwap, setPromoteAbilityReadyFn } from './effects/_shared';
import {
  // Maps
  TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS,
  ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec,
  ATTACK_USE_PRECONDITION,   // ⭐v6.350 per-attack 使用前提（engine 兩處共用同一份）
  BENCH_PLACE_TRIGGERS,
  SPECIAL_ENERGY_ATTACH,
  SPECIAL_ENERGY_HP_BONUS, SPECIAL_ENERGY_RETREAT_MOD,
  SPECIAL_ENERGY_STATUS_IMMUNE, SPECIAL_ENERGY_ON_DAMAGED,
  OPP_ENERGY_ATTACH_PASSIVE,
  fireOnHandEnergyAttached,
  // Register functions
  reg, regR, regG,
  regPre, regPost, regA,
  regAfterKO,   // ⭐v6.490
  // Public
  canPlayTrainer,
  // Helpers
  shuffle, deckWithCardsToBottom, updatePlayer, addLog, addPrivateLog,
  drawCards, discardHand, returnHandToDeck,
  withPending,
  clearActiveEffects,
  discardActiveStadium,
  recordOppKO,
  healResolver,
  sameEvoName, canEvolveOnto, getAllAttachedTools, toBareCard, resolveInfiniteShadowKo,
  bareCardsForReturn,
  buildDevolvedInstance, devolvableLayers, // v6.344 中央退化建構 + 「實際能退幾層」述詞（禁用卡面 stage 推論）
  applyBenchPlaceSideEffects,
  getEnergyDiscardUnits,
  effectivePreDiscardMin,
  preDiscardOptInThreshold,   // ⭐v6.456 若希望＋「這個情況下」全有或全無門檻（引擎／畫面／AI 共用）
  countAttachedEnergyAsUnits,
  triggerOakeyeMillIfApplicable,
  getOwnBenchLimit, joinCardNames,
  OPTIN_NO_PAYMENT, OPTIN_SENTINELS, type OptInPaySpec, // v5.992 若希望 opt-in 中央機制
  rejectAbilityUse,                                     // ⭐v6.181 中央「拒絕出口」
} from './effects/_shared';

// re-export helper 給 engine.ts / 其他 resolver 用
export { applyBenchPlaceSideEffects };

// 為 engine.ts / +page.svelte 的 import 路徑維持相容：re-export
export { TRAINER_EFFECTS, RESOLVERS, TRAINER_GUARDS, canPlayTrainer, clearActiveEffects };
export { ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, ATTACK_PRE_DISCARD_CHOICE, preAttackChoiceSpec, getEnergyDiscardUnits, countAttachedEnergyAsUnits, effectivePreDiscardMin, preDiscardOptInThreshold };
export { ATTACK_USE_PRECONDITION };   // ⭐v6.350
// v2.133 PASSIVE_PREVENT_KO 在本檔下方定義，匯出供 engine 使用
// （直接在此先 forward-ref：宣告處放到 v2.133 區塊，之後會由 engine import）
export { BENCH_PLACE_TRIGGERS };
export { SPECIAL_ENERGY_ATTACH, SPECIAL_ENERGY_HP_BONUS, SPECIAL_ENERGY_RETREAT_MOD, SPECIAL_ENERGY_STATUS_IMMUNE, SPECIAL_ENERGY_ON_DAMAGED, OPP_ENERGY_ATTACH_PASSIVE , fireOnHandEnergyAttached };
export type { ResolveFn, TrainerGuardFn, AttackPreFn, AttackPostFn, PreDiscardSpec };
export type { OptInPaySpec } from './effects/_shared'; // v5.992
// >>> v6402-holder-ctx-type-import
import type { SpecialEnergyHolderCtx } from './effects/_shared';  // ⭐v6.402 特殊能量 holder gate 的場上脈絡
// <<< v6402-holder-ctx-type-import
export { OPTIN_NO_PAYMENT, OPTIN_SENTINELS }; // v5.992

// ── 道具（Pokemon Tool）模組 — v2.09 從本檔抽離 ────────────────────────────
// tools.ts 包含 TOOL_* 所有登錄表、每張道具 entry、toolAttachEffect +
// attach-tool resolver、自動登記區塊。這裡 import {...} 同時：
//   (a) 觸發 tools.ts 的 side-effect（所有 reg / TOOL_*.set）
//   (b) 把 TOOL_* 拉進本檔 scope，供下方 effectiveHPInline 等區域 helper 使用
//   (c) 透過 export { ... } 轉發給 engine.ts（engine 從 './effects' import TOOL_*）
import {
  TOOL_HP_BONUS, TOOL_ATTACK_BONUS, TOOL_DEFENSE_REDUCE_BY_TYPE, TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY,
  TOOL_DEFENSE_REDUCE_BY_ATTACKER_CARD,  // v6.072 訂製背心
  TOOL_PREVENT_KO, TOOL_ON_KO, TOOL_PRIZE_BONUS, TOOL_ON_DAMAGED,
  TOOL_ON_KO_MIRRORED_FROM_DAMAGED,  // v6.120 防同一次傷害觸發兩次
  TOOL_ON_KO_BENCH_ALSO,             // v6.260 卡面無「在戰鬥場」的 on-KO 道具（備戰也觸發）
  TOOL_FIRE_AFTER_ATTACK_EFFECT,     // v6.215 官方序：招式效果 → 道具（engine 延後觸發名單）
  TOOL_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS,
  TOOL_ATTACH_GATE, TOOL_END_TURN_DISCARD,
} from './effects/cards/tools';
export {
  TOOL_HP_BONUS, TOOL_ATTACK_BONUS, TOOL_DEFENSE_REDUCE_BY_TYPE, TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY,
  TOOL_DEFENSE_REDUCE_BY_ATTACKER_CARD,
  TOOL_PREVENT_KO, TOOL_ON_KO, TOOL_PRIZE_BONUS, TOOL_ON_DAMAGED,
  TOOL_FIRE_AFTER_ATTACK_EFFECT,     // v6.215
  TOOL_ON_KO_MIRRORED_FROM_DAMAGED,  // ⭐v6.490 engine 延後昏厥時跳過鏡射道具（已在傷害當下觸發）
  TOOL_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS,
  TOOL_ATTACH_GATE, TOOL_END_TURN_DISCARD,
};

// ── 競技場卡（Stadium）模組 — v2.10 從本檔抽離 ─────────────────────────────
// stadiums.ts 包含 3 個 USE_STADIUM 的 pending resolver（神秘花園、夜間學院、
// 月光丘陵）以及 JAMMING_TOWER_STADIUMS / ROCKET_WATCHTOWER_STADIUMS 兩個
// 引擎側 hook 集合（道具無效 / 【無】寶可夢特性無效）。
import { JAMMING_TOWER_STADIUMS, ROCKET_WATCHTOWER_STADIUMS, BENCH_PROTECTION_STADIUMS, PASSIVE_STADIUMS } from './effects/cards/stadiums';
// v5.293: import field-wide damage-reduce helpers for bench damage path
import { steelixPalaceReduce, bronzongShelterReduce, gearCoatingReduce, hasIronTracksDualCore, curlWallReduce, shieldFossilGuardReduce } from './effects/cards/v2999_g3_wave1';
// >>> v6686-hand-evolution-import
import { hasRocketAmpharosDarkPulse } from './engine';
// <<< v6686-hand-evolution-import
import { isOppEvilEyeBlocking } from './effects/cards/v3001_g3_wave3'; // v5.887 神奇糖果進化也要過瞪眼效用 gate
// >>> v6373-as-of-declaration-import
// ⭐v6.373 站長裁定 A-3：「宣告當時」家族的全站唯一述詞（判準本體在該檔，本檔只消費）。
import { declarationHolderStillCounts, isEffectiveAsOfDeclaration } from './as-of-declaration';
// <<< v6373-as-of-declaration-import
// >>> v6375-as-of-declaration-import
// ⭐v6.375 站長裁定 A-1／A-3：凍原堡壘／垃圾洩氣的「宣告當時」判準一律走中央述詞。
//   ⛔ 禁止在本檔自寫 `|| state._attackTime…`（v6.373 守衛 F1 的掃描器會抓）。
import { asOfDeclarationHolderIids, asOfDeclarationCardNameKey, wasEffectiveAtDeclaration } from './as-of-declaration';
// <<< v6375-as-of-declaration-import
export { JAMMING_TOWER_STADIUMS, ROCKET_WATCHTOWER_STADIUMS, BENCH_PROTECTION_STADIUMS, PASSIVE_STADIUMS };
// v6.059：傳說競技場 fail-closed 述詞下沉 _shared(leaf) 以免底層反向 import 卡檔(lint Check O)
export { PENDING_STADIUMS, isStadiumPendingImplementation } from './effects/_shared';
export { PENDING_REFRESH_ON_POP } from './effects/_shared';  // v6.215 佇列取出時重算 picker params

// ══════════════════════════════════════════════════════════════════════════════
// v6.066 未實裝訓練家卡 fail-closed（Wilson 裁定）
// ──────────────────────────────────────────────────────────────────────────────
// 問題：`TRAINER_EFFECTS` 找不到 handler 時，engine 仍讓卡片打出、**消耗支援者權、進棄牌區**，
//   只補一行「效果尚未實裝，已棄置」→ 玩家白白損失一張卡＋該回合的支援者權。
//   這與傳說競技場「直接擋住不可打出」的待遇不一致。
//
// ⭐判定用**動態**而非硬編清單：`Item / Supporter / PokemonTool` 只要沒有 TRAINER_EFFECTS
//   handler 就視為未實裝。實測（v6.066）全站 live H/I/J 去重後，這三類共 207 張中
//   只有 7 張沒有 handler，且全部是尚未實作的 M6 新卡 → 零誤擋。
//   好處是**一勞永逸**：日後任何新卡包進資料庫但還沒實作效果時，會自動 fail-closed，
//   不會再出現「打得出去但沒效果」的 silent stub。
//
// ⚠ **Stadium 不適用**：34 張競技場**全部**沒有 TRAINER_EFFECTS handler（它們走
//   PASSIVE_STADIUMS / ACTIVE 觸發型），用這個判準會把全部競技場誤擋。
//   競技場另有 PENDING_STADIUMS 專門處理。
//
// ⚠ 若未來出現「刻意不需要 handler」的 Item/Tool（效果完全由別的被動管線實作），
//   把卡名加進下面的白名單，並在該處註明是哪條管線負責。目前為空。
export const TRAINER_NO_HANDLER_OK = new Set<string>([]);

/** 該訓練家卡是否「尚未實裝 → 禁止打出」。engine 打出路徑與可打出清單 filter 兩端共用。 */
export function isTrainerPendingImplementation(
  name: string | undefined | null, subtype: string | undefined | null,
): boolean {
  if (!name || !subtype) return false;
  if (subtype !== 'Item' && subtype !== 'Supporter' && subtype !== 'PokemonTool') return false;
  if (TRAINER_NO_HANDLER_OK.has(name)) return false;
  return !TRAINER_EFFECTS.has(name);
}

/**
 * v2.22：對戰圓形競技場（Stadium）— 備戰保護判定
 * 當場上活動場地卡為 BENCH_PROTECTION_STADIUMS（對戰圓形競技場）時，
 * 雙方所有備戰寶可夢不會因對手的招式/特性效果被放置傷害指示物。
 * 所有 snipe-*、cursed-bomb、bench-hit-N、damage-distribute、全體指示物 resolver
 * 在處理備戰目標前先呼叫這個 helper；true → 跳過放置並記 log。
 */
// >>> v6403-ex-criteria-central
/**
 * ⭐⭐⭐ v6.403：isPokemonExCard／isRulePokemon 的**定義**已下沉到
 *   `selection-filter.ts`（純 leaf），本檔只 re-export 給既有呼叫端。
 *
 * ⚠⚠ 為什麼要搬：v3.67~v6.402 期間 `isRulePokemon` 在 effects.ts 與 selection-filter.ts
 *   各有**一份逐字相同**的定義（只差大括號）。同一判準兩份 ＝ 任何針對其中一份的守衛
 *   都是安慰劑（IRON_RULES Rule 38／安慰劑型態 11：突變只改得到一份，另一份把行為撐住）。
 *   而 selection-filter.ts 是 leaf（不能 import effects.ts），所以只能往 leaf 收，
 *   不能反過來讓 leaf 去 import effects。
 *   同理 `isPokemonExCard` 原本留在 effects.ts（非 leaf）⇒ selection-filter 的
 *   FILTERS 'ex' 取不到它，只能就地再抄一次判準 —— 也是 Rule 38 的違反。
 *
 * ⚠ 這兩個述詞**語義不同**，不可互換：
 *   ・isPokemonExCard  ← 卡面寫「寶可夢【ex】」
 *                        （影藏／空手道王的演練／閃電急襲／上升劈打／AZ的平和／獎賞張數…）
 *   ・isRulePokemon    ← 卡面寫「擁有規則的寶可夢」或「寶可夢【ex】・【V】」
 *                        （水蓮的照顧／烏栗／幻影劫持／請假王ex 懶怠個性／中立中心…）
 */
export { isPokemonExCard, isRulePokemon, isRuleBoxExOrV };
// <<< v6403-ex-criteria-central

/**
 * v3.67 中立中心（Neutral Center）stadium set。
 * 卡面：「雙方的所有寶可夢（『擁有規則的寶可夢』除外），不會受到對手的
 *        『寶可夢【ex】・【V】』招式的傷害。」
 * 實裝點：① engine.ts 戰鬥場傷害計算（line ~3500 area）② resolveBenchGuard（本檔）
 */
export const NEUTRAL_CENTER_STADIUMS = new Set<string>(['中立中心']);

export function isNeutralCenterActive(state: GameState, pool: Map<string, Card>): boolean {
  const s = state.activeStadium;
  if (!s) return false;
  const card = pool.get(s.cardId);
  return !!card && NEUTRAL_CENTER_STADIUMS.has(card.name);
}

/**
 * v3.67 中立中心判定 helper：當前場上中立中心啟動 + attacker 為規則寶可夢 + defender 為非規則寶可夢
 * → 招式傷害變 0。
 */
export function wouldNeutralCenterBlock(
  state: GameState,
  pool: Map<string, Card>,
  attackerCard: Card | undefined,
  defenderCard: Card | undefined,
): boolean {
  if (!isNeutralCenterActive(state, pool)) return false;
  if (!attackerCard || !defenderCard) return false;
  // ⭐v6.403 兩半各自對齊卡面：「雙方的所有寶可夢（「擁有規則的寶可夢」除外），不會受到
  //   對手的「寶可夢【ex】・【V】」招式的傷害。」⇒ attacker 問 ex・V，defender 問擁有規則。
  if (!isRuleBoxExOrV(attackerCard)) return false;  // attacker：卡面「寶可夢【ex】・【V】」
  if (isRulePokemon(defenderCard)) return false;    // defender：卡面「擁有規則的寶可夢」除外
  return true;
}

/**
 * @deprecated v4.5+ 起新 caller 請改用 `canApplyEffectToTarget(state, idx, target, card, kind, pool, {isBench: true})`。
 *
 * 此 helper 只擋「對戰圓形競技場」一個 defense（bench-only）。
 * Unified helper 涵蓋 22 條 defense 規則自動 dispatch，避免 v4.54/v4.57/v4.58 反覆踩的「漏 helper」雷。
 *
 * defense.ts 內部 dispatch 仍可使用本 helper（by design）；其他外部 caller 應遷移。
 */
export function isBenchProtected(state: GameState, pool: Map<string, Card>): boolean {
  const s = state.activeStadium;
  if (!s) return false;
  const card = pool.get(s.cardId);
  if (!card) return false;
  return BENCH_PROTECTION_STADIUMS.has(card.name);
}

/**
 * v2.67：計算玩家場上「古代」tag 寶可夢數量（戰鬥場 + 備戰區）。
 * - 依據 card.tags?.includes('古代')（由 scraper + migration 補到 static/cards）
 * - 用於 故勒頓｜原生亂打、覺醒戰鼓…等以古代寶可夢為數量倍率的效果
 * - v2.48 的太晶 tag 屬同類機制；此 helper 可視為同一 pattern 的延伸
 */
export function countAncientOnField(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): number {
  const p = state.players[idx];
  const instances = [p.active, ...p.bench].filter((c): c is CardInstance => !!c);
  let count = 0;
  for (const inst of instances) {
    const card = pool.get(inst.cardId);
    if (card?.tags?.includes('古代')) count++;
  }
  return count;
}

/**
 * v2.46：招式/特性的傷害判定分類
 * - attack-damage：招式的【傷害】（例：殘酷箭、狙擊羽毛、暗影子彈的 30 點、電磁電光）
 *     → 不被對戰圓形擋；會被謝米「花之帷幔」擋（只擋備戰且非規則寶可夢）
 * - attack-effect：招式的【效果】（放傷害指示物，例：悄聲加害、飛來橫禍、幻影奇襲的 6 個指示物）
 *     → 被對戰圓形擋；不被花之帷幔擋
 * - ability-effect：特性的【效果】（放傷害指示物，例：咒詛炸彈）
 *     → 被對戰圓形擋；不被花之帷幔擋
 *
 * 起源：v2.46 Leon 發現「殘酷箭：土龍弟弟 因對戰圓形競技場效果不受傷害」是錯的。
 * 對戰圓形只擋「放置指示物」的效果，不擋招式本身的傷害。因此分離傷害 vs 效果兩個判定。
 * 類似於基本能量 vs 特殊能量當初的拆分原則。
 */
// v4.51 Phase 2：統一 defense helper
import { canApplyEffectToTarget, isOppActiveImmuneToAttackEffect, taikoBariBlocksAttackDamage, hasEffectiveAbilityByInst as _v6196HasEffAbilByInst, isImmuneToOppAbilityEffect, oppAbilityEffectBlockReason } from './defense';  // v6.196 中央述詞；v6.427 反擊豁免
// >>> v6410-festival-central-import-effects
// ⭐⭐⭐v6.410：祭典樂舞首擊判定收斂成**一份**（IRON_RULES Rule 38）。
//   原本這一檔有一份本地複製（註解寫「effects.ts 不能 import engine」）；
//   現在判準住在 leaf `./festival`，engine 與 effects 兩邊 import 同一份。
import { isFestivalDanceFirstAttack, hasFestivalVenue } from './festival';
// <<< v6410-festival-central-import-effects
import { applyDefenderReductionsBlockA, isToolsJammed, getEffectiveHP, computeActiveRetreatCostFor, energyTypeUnitsHostAware, energyProvidesType, energyUnitCounter, composeAttackFormula, attackFormulaReconstructs, type FormulaTerm } from './engine';
import { settlePendingOnDamagedFor, onDamagedBeforeKo } from './engine';   // ⭐v6.535 昏厥離場前先結算該持有者的受傷紀錄（執行期呼叫，非模組初始化）
import { applyOppActiveReturnedToBenchTriggers } from './engine'; // v5.831 對手回備戰觸發統一入口 // v5.544 防守方減傷中央收斂；v5.677 getEffectiveHP 單一來源；v5.702 host-aware 能量述詞移至 engine 單一來源

export type DamageKind = 'attack-damage' | 'attack-effect' | 'ability-effect';

/**
 * v2.46：檢查 defender 場上是否有謝米（花之帷幔）。
 * 花之帷幔：自己的所有備戰寶可夢（擁有規則的寶可夢除外）不會受到對手的招式的傷害。
 *   - 只擋「招式的傷害」（attack-damage）
 *   - 不擋招式的效果（放指示物）或特性效果
 *   - 不擋對戰鬥寶可夢的傷害
 *   - 目標若為「擁有規則的寶可夢」（ex/EX）不受保護
 */
export function hasFlowerVeil(
  state: GameState,
  defenderIdx: 0 | 1,
  pool: Map<string, Card>,
): boolean {
  const defender = state.players[defenderIdx];
  const allHolders: Array<{ inst: CardInstance; loc: 'active' | 'bench' }> = [];
  if (defender.active) allHolders.push({ inst: defender.active, loc: 'active' });
  for (const b of defender.bench) allHolders.push({ inst: b, loc: 'bench' });
  for (const { inst, loc } of allHolders) {
    const card = pool.get(inst.cardId);
    if (!card?.abilities?.some(a => a.name === '花之帷幔')) continue;
    // v5.224：holder 在 active 位置時，若被振翼髮暗夜羽擊壓制 → 特性失效，跳過
    if (!isAbilityHolderEffective(state, inst, card, defenderIdx, '花之帷幔', loc, pool)) continue;
    return true;
  }
  return false;
}

/**
 * v2.57：檢查 defender 場上是否有「火箭隊的急凍鳥｜抵抗之幕」特性。
 * 抵抗之幕：只要這隻寶可夢在場上，自己的場上所有【基礎】寶可夢的「火箭隊的寶可夢」，
 *           不會受到對手的寶可夢使用招式的效果的影響。
 *   - 只擋「招式的效果」（attack-effect）— 放指示物、debuff flag、異常狀態等
 *   - 不擋純招式傷害（那是 attack-damage）
 *   - 不擋對手的特性效果（卡面明確說「招式的」）
 *   - 目標條件：Basic stage + 名稱含「火箭隊的」
 */
export function hasRocketVeil(
  state: GameState,
  defenderIdx: 0 | 1,
  pool: Map<string, Card>,
): boolean {
  const defender = state.players[defenderIdx];
  const allHolders: Array<{ inst: CardInstance; loc: 'active' | 'bench' }> = [];
  if (defender.active) allHolders.push({ inst: defender.active, loc: 'active' });
  for (const b of defender.bench) allHolders.push({ inst: b, loc: 'bench' });
  for (const { inst, loc } of allHolders) {
    const card = pool.get(inst.cardId);
    if (!card?.abilities?.some(a => a.name === '抵抗之幕')) continue;
    // v5.224：holder 在 active 位置時，若被振翼髮暗夜羽擊壓制 → 特性失效，跳過
    if (!isAbilityHolderEffective(state, inst, card, defenderIdx, '抵抗之幕', loc, pool)) continue;
    return true;
  }
  return false;
}

/** v2.57：判斷 targetCard 是「基礎」且名稱含「火箭隊的」— 抵抗之幕保護對象
 * v3.46：原 subtype === 'Basic' 會誤排除 subtype='ex' 的基礎卡（如火箭隊的超夢ex）。
 *        改用 PTCG 標準基礎判定（!evolvesFrom 且非 Stage1/Stage2）。 */
/**
 * v5.565 收斂：寶可夢「進化階段」唯一判定。ex/超級(Mega) 卡 subtype 為 'ex' 會丟失階段，
 * 但 JSON 的 stage 欄位(v2.75 新增)保留原始 Basic/Stage1/Stage2 → 一律以 stage 為準(fallback subtype/evolvesFrom)。
 * 凡「對手/自己是 1 階/2 階/進化寶可夢」的傷害加成・數量計算，禁直接 subtype === 'Stage1'(會漏 ex 進化)。
 */
export function cardStage(c: Card | undefined): 'Basic' | 'Stage1' | 'Stage2' | 'Other' {
  const s = c?.stage ?? c?.subtype;
  return (s === 'Basic' || s === 'Stage1' || s === 'Stage2') ? s : (c?.evolvesFrom ? 'Stage1' : 'Other');
}
export const isStage1Card = (c: Card | undefined): boolean => cardStage(c) === 'Stage1';
export const isStage2Card = (c: Card | undefined): boolean => cardStage(c) === 'Stage2';
export const isEvolutionCard = (c: Card | undefined): boolean => { const s = cardStage(c); return s === 'Stage1' || s === 'Stage2'; };

export function isRocketBasicTarget(targetCard: Card | undefined): boolean {
  if (!targetCard) return false;
  if (targetCard.supertype !== 'Pokemon') return false;
  if (targetCard.subtype === 'Stage1' || targetCard.subtype === 'Stage2') return false;
  if (targetCard.subtype === 'Other') return false;
  if (targetCard.evolvesFrom) return false;
  return isRocketTeamPokemonCard(targetCard);   // ⭐v6.551 中央判準
}

/**
 * v2.57：檢查指定 player 場上是否有「莉莉艾的皮皮ex｜妖精領域」特性。
 * 妖精領域：只要這隻寶可夢在場上，對手的場上的所有【龍】寶可夢的弱點全部改爲【超】屬性。
 *   - engine 在計算弱點時查這個 flag：若 attacker 的一方有皮皮ex 且 defender 是【龍】，
 *     則把 defender 的弱點類型當作 'Psychic' 處理。
 *   - 被火箭監視塔壓制時（皮皮ex 是【妖精】不是【無】），此特性仍生效。
 */
export function hasFairyZoneField(
  state: GameState,
  ownerIdx: 0 | 1,
  pool: Map<string, Card>,
): boolean {
  const p = state.players[ownerIdx];
  const cards = [p.active, ...p.bench].filter((c): c is CardInstance => !!c);
  for (const c of cards) {
    const card = pool.get(c.cardId);
    if (!card?.abilities) continue;
    for (const a of card.abilities) {
      if (a.name !== '妖精領域') continue;
      // ⭐ v6.202：原本**完全沒有** gate。莉莉艾的皮皮ex 是「擁有規則的寶可夢」⇒
      //   鐵荊棘ex｜初始化 會消除它；在戰鬥場時暗夜羽擊兩型亦然。
      //   （上面那條註解仍然成立：皮皮ex 是【超】不是【無】，火箭隊的監視塔打不到它——
      //     中央述詞比對的正是 pokemonType==='Colorless'，行為不變。）
      if (!_v6196HasEffAbilByInst(state, ownerIdx, c, pool, '妖精領域')) continue;
      return true;
    }
  }
  return false;
}

/**
 * v5.562 收斂：計算 defender 戰鬥位的「有效弱點屬性」。引擎主管線 + 中央 dealAttackDamageToTarget 共用，
 * 避免走中央 helper 的招式(如 M5 詛咒娃娃|玩偶捕捉)漏套妖精領域/掌握弱點覆寫/弱點失效。
 *   妖精領域(莉莉艾的皮皮ex)：actorIdx 一方在場 → 對手【龍】寶可夢弱點改【超】；
 *   掌握弱點(智揮猩)：weaknessOverrideTypeThisTurn 覆寫；
 *   金屬防禦強化(鋁鋼橋龍ex)：weaknessDisabledThisTurn → disabled。actorIdx = 攻擊方(=皮皮ex 持有方)。
 */
export function getEffectiveWeaknessType(
  state: GameState,
  actorIdx: 0 | 1,
  defenderActive: CardInstance | null | undefined,
  defenderCard: Card | undefined,
  pool: Map<string, Card>,
): { type: string | undefined; disabled: boolean } {
  let t = defenderCard?.weakness?.type;
  if (hasEffectivePokemonType(state, (1 - actorIdx) as 0 | 1, defenderActive, defenderCard, pool, 'Dragon')   // ⭐v6.702
      && hasFairyZoneField(state, actorIdx, pool)) t = 'Psychic';
  // ⚠ types.ts 把這個欄位宣告成 string（來源是 weaknessOverrideTypeNextTurn，engine 8203 搬過來的）。
  //   它裝的就是屬性名，這裡就地斷言即可 —— 改 types.ts 會牽動 engine 的兩個賦值點，不值得。
  if (defenderActive?.weaknessOverrideTypeThisTurn) t = defenderActive.weaknessOverrideTypeThisTurn as typeof t;
  return { type: t, disabled: !!defenderActive?.weaknessDisabledThisTurn };
}

// ══════════════════════════════════════════════════════════════════════════════
// ⭐⭐⭐ v6.353 弱點**倍率**的中央述詞 —— 全站唯一一份
//
// 上面那支 getEffectiveWeaknessType 管的是「弱點是**哪個屬性**」（妖精領域／掌握弱點／
// 覆蓋伏特／金屬防禦強化）；這一支管的是「**要乘幾倍**」。兩者是**正交**的兩維，
// 刻意並列放在同一區，日後兩邊都只會有一份判準（Rule 38）。
//
// 卡面逐字（static/cards/M6a.json，甜甜螢 M6a 004/103 的 `abilities[].effect`）：
//   「若自己的場上有「電螢蟲」則生效。只要這隻寶可夢在場上，
//     雙方的戰鬥寶可夢的弱點以「×3」計算傷害。」
//
// ⚠⚠ 卡面有**三個不同的主詞**，不可混為一談：
//   ① 前提「**自己**的場上有『電螢蟲』」—— 「自己」＝甜甜螢**持有者**那一側；
//      「場上」＝戰鬥場 ＋ 備戰區。卡名**完全相等**比對
//      ⇒ M6a 19915 與 SV6 10418 兩種印刷都算，但「電螢蟲ex」之類未來卡不會被誤吃。
//   ② 持有者「只要這隻寶可夢**在場上**」⇒ 戰鬥場或備戰都生效（不是只有戰鬥場）。
//   ③ 影響範圍「**雙方**的戰鬥寶可夢」⇒ 不論持有者在哪一側，**兩邊** active 都以 ×3 結算。
//
// ⚠ 只影響「**戰鬥**寶可夢」：備戰位本來就不計弱點 —— engine 主管線只對 defender.active 算，
//   applyWeakRes 的三個呼叫端全部 gate 在 `isActive`。⇒ 本述詞不需要、也不可以再開備戰路徑。
//
// ⚠ 官方裁定（PTCG RULES/PTCG_RULES.md L1945-1946 與 L2100-2101，鐮刀盔｜遠古真理「×4」）：
//     「自己的鐮刀盔的特性『遠古真理』處於有效狀態時，若使用自己的智揮猩的招式『掌握弱點』…
//       那麼弱點會按照「×4」計算嗎？ A: 會按照「×4」計算。」
//     「…『妖精領域』…對手的【龍】寶可夢的弱點會變為【超】，那麼弱點計算會視為「×4」計算嗎？
//       A: 會視為「×4」計算。」
//   ⇒ **倍率改寫與屬性改寫可以疊加**，兩維互不 gate。本述詞與 getEffectiveWeaknessType
//     各自回答自己那一維，消費點把兩者相乘即可。
//   ⚠ 鐮刀盔｜遠古真理本身**站上尚未實裝**（grep 全站無此特性）；它就是本表的第二列預留位置。
//
// ⚠⚠ `weakness.value` 的值域（全站 4170 筆）：`×2` 4169 筆、`+20` 1 筆（由克希 M6a 20056）。
//   引擎**從來沒讀過** `weakness.value`（只讀 `.type`）⇒ `+20` 目前一律被當成 ×2 算（既有偏差）。
//   卡面說的是「弱點以『×3』計算」，對「+N」型弱點官方**查無裁定**（PTCG_RULES.md 全文無此條）
//   ⇒ 本述詞**只改寫「×N」型**，「+N」型一律回預設值＝維持站上既有行為。**待站長裁示**。
// ══════════════════════════════════════════════════════════════════════════════
export interface WeaknessMultiplierSpec {
  /** 特性名。 */
  ability: string;
  /** 生效時弱點要用幾倍。 */
  multiplier: number;
  /** 卡面前提：持有者**自己的場上**必須有這些卡名（完全相等比對）。空陣列＝無前提。 */
  requiresOwnOnField: readonly string[];
  /** 卡面逐字（守衛 scripts/test-v6353-weakness-multiplier.mjs 會拿它跟 static/cards 對拍）。 */
  face: string;
}

/** 沒有任何倍率改寫時的預設值（PTCG_RULES.md L155「寶可夢卡牌下方記載的『×2』…需要×2計算」）。 */
export const WEAKNESS_MULTIPLIER_DEFAULT = 2;

export const WEAKNESS_MULTIPLIER_ABILITIES: readonly WeaknessMultiplierSpec[] = [
  // ⭐v6.353 甜甜螢｜絕佳費洛蒙（M6a 19916 004/103，Basic 80HP【草】J 標）
  {
    ability: '絕佳費洛蒙',
    multiplier: 3,
    requiresOwnOnField: ['電螢蟲'],
    face: '若自己的場上有「電螢蟲」則生效。只要這隻寶可夢在場上，雙方的戰鬥寶可夢的弱點以「×3」計算傷害。',
  },
];

/** 「**自己**的場上（戰鬥場＋備戰）有名為 nm 的寶可夢」——卡名完全相等（不同印刷都算）。 */
function hasNamedPokemonOnOwnField(
  state: GameState, ownerIdx: 0 | 1, nm: string, pool: Map<string, Card>,
): boolean {
  const p = state.players[ownerIdx];
  if (!p) return false;
  return [...(p.active ? [p.active] : []), ...p.bench]
    .some((c) => pool.get(c.cardId)?.name === nm);
}

/**
 * 「這一次傷害結算時，弱點要用幾倍」——全站唯一一份。
 * 消費點：engine.ts 主傷害管線、effects.applyWeakRes（狙擊／多目標／延後傷害都走它）。
 *
 * @param defenderOwnerIdx 受招方。⚠ 現行唯一一張卡（絕佳費洛蒙）卡面寫的是「**雙方**的戰鬥
 *   寶可夢」⇒ 回傳值其實與受招方是誰無關。**參數刻意保留**：日後若出現「只有對手的戰鬥
 *   寶可夢」這種單邊卡，只要在 spec 加一個欄位就好，不必動兩個消費點的簽章。
 * @param defenderCard 受招方的卡（可省略）。只用來判「弱點是『×N』型還是『+N』型」——
 *   只有「×N」型會被改寫；省略時視為「×N」型（＝既有行為，不會更糟）。
 */
export function weaknessMultiplier(
  state: GameState,
  defenderOwnerIdx: 0 | 1,
  pool: Map<string, Card>,
  defenderCard?: Card,
): number {
  // 「+N」型弱點（由克希 M6a 20056「+20」）：卡面「以×3計算」對它沒有裁定 ⇒ 維持原樣。
  const wv = defenderCard?.weakness?.value;
  if (wv != null && !String(wv).startsWith('×')) return WEAKNESS_MULTIPLIER_DEFAULT;
  let mul = WEAKNESS_MULTIPLIER_DEFAULT;
  // >>> v6632-weakness-mult-opp-ability-immune
  // ⭐v6.632（官方 Q&A，30th CELEBRATION：甜甜螢｜絕佳費洛蒙 × 來悲粗茶｜化隱）：
  //   「對手戰鬥場上的特性『化隱』處於有效狀態的來悲粗茶的弱點會以『×3』計算傷害嗎？」⇒「不會。將以『×2』計算傷害。」
  //   ⇒ 受招方「不受對手特性效果影響」（化隱／光之翼…中央述詞）時，**對手那一側**的倍率特性對它無效；
  //     自己這一側的照算（卡面「雙方」）。受招方＝那一側的戰鬥寶可夢（本函式只在算戰鬥寶可夢弱點時呼叫）。
  const _v6632Def = state.players[defenderOwnerIdx]?.active ?? null;
  // <<< v6632-weakness-mult-opp-ability-immune
  // 卡面「**雙方**的戰鬥寶可夢」⇒ 持有者在哪一側都算，兩側都要掃。
  for (const ownerIdx of [0, 1] as const) {
    const p = state.players[ownerIdx];
    if (!p) continue;
    // 卡面「只要這隻寶可夢**在場上**」⇒ 戰鬥場 ＋ 備戰都要掃（漏掉備戰是最容易犯的錯）。
    const spots: Array<{ inst: CardInstance; loc: 'active' | 'bench' }> = [
      ...(p.active ? [{ inst: p.active, loc: 'active' as const }] : []),
      ...p.bench.map((b) => ({ inst: b, loc: 'bench' as const })),
    ];
    for (const { inst, loc } of spots) {
      const card = pool.get(inst.cardId);
      if (!card?.abilities) continue;
      for (const spec of WEAKNESS_MULTIPLIER_ABILITIES) {
        if (!card.abilities.some((a) => a.name === spec.ability)) continue;
        // 特性被消除（招式版／passive 暗夜羽擊、初始化、監視塔、熔岩洞、黏著束縛…）⇒ 不生效。
        if (!isAbilityHolderEffective(state, inst, card, ownerIdx, spec.ability, loc, pool)) continue;
        // 卡面前提：「**自己**的場上有『電螢蟲』」＝ 持有者那一側的戰鬥場＋備戰。
        if (!spec.requiresOwnOnField.every((nm) => hasNamedPokemonOnOwnField(state, ownerIdx, nm, pool))) continue;
        // >>> v6632-weakness-mult-opp-ability-immune
        if (ownerIdx !== defenderOwnerIdx && _v6632Def && isImmuneToOppAbilityEffect(state, ownerIdx, _v6632Def, pool, false)) continue;
        // <<< v6632-weakness-mult-opp-ability-immune
        if (spec.multiplier > mul) mul = spec.multiplier;
      }
    }
  }
  return mul;
}

/**
 * ⭐⭐⭐ v6.206 中央述詞：「**在場上**的這隻寶可夢，此刻的有效屬性是哪幾種」。
 *
 * 卡面逐字（static/cards 台灣官方，特性讀 abilities[].effect）：
 *   小碎鑽｜雙重屬性  「只要這隻寶可夢**在場上**，改為【鬥】與【超】2種屬性。」
 *   狠辣椒ex｜雙重屬性「只要這隻寶可夢**在場上**，改為【草】與【火】2種屬性。」
 *   鐵轍跡｜二重核心  「只要這隻寶可夢身上附有「驅勁能量 未來」，這隻寶可夢改為【鬥】與【鋼】2種屬性。」
 *
 * ⚠ v6.205 只把狠辣椒ex 接在 **攻擊路徑**（弱點/抵抗力）那一維，但卡面說的是「在場上」——
 *   備戰、以及所有「數場上【X】寶可夢」「附於【X】寶可夢」的消費點都還在讀印刷屬性。
 *   本版收斂成這一支述詞，location 由 `hasEffectiveAbilityByInst` 自己從 state 推
 *   ⇒ **戰鬥場與備戰一體適用**。
 * ⚠ 三張卡的 dual 都**包含**自己的印刷屬性（鬥+超⊃鬥、草+火⊃火、鬥+鋼⊃鋼）
 *   ⇒ 本述詞相對印刷屬性是**純新增**，沒有任何寶可夢會因此「失去」原本的屬性。
 * ⚠ 缺場上脈絡（state / ownerIdx / inst 任一缺席）⇒ 回印刷屬性＝維持舊行為，不會更糟。
 * ⚠⚠ **v6.208 起本述詞已經處理「化石在場上是【無】屬性」**（站長裁定）——
 *   `getAttackerEffectiveTypes` 開頭的 `if (attackerActive?.fossilOnField) return ['Colorless'];`。
 *   （這一段原本寫「本述詞不處理…列給站長裁定，本版不動」，是 v6.206 當時的狀態，
 *    v6.208 做完之後沒有跟著改 ⇒ v6.402 的獨立審查抓到它在說謊，已改成誠實版。）
 *   ⇒ 任何「印刷屬性 vs 有效屬性」的差分掃描，**輸入集一定要含化石**（`fossilOnField: true`），
 *     否則【無】那一格永遠掃不出差異＝空真（v6.402 守衛 E2 第一版就踩到）。
 */
export function getEffectivePokemonTypes(
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null | undefined,
  card: Card | undefined,
  pool: Map<string, Card>,
): string[] {
  return getAttackerEffectiveTypes(state, ownerIdx, inst, card, pool);
}

/**
 * v6.206：「這隻場上寶可夢此刻**是不是**【type】屬性」。
 * ⭐v6.702：全站「場上寶可夢屬性」判定已收斂到這組中央述詞（fieldPokemonHasType／getEffectivePokemonTypes），
 *   每一處 `.pokemonType` 讀取的用途登記在 scripts/test-v6702-multitype-field-consumers.mjs 的分類表；
 *   新增場上屬性判定一律呼叫中央述詞，直讀印刷屬性會讓該守衛的 S 組翻紅。
 *   （v6.206 原註解列的待辦已在 v6.207～v6.702 處理完。）
 */
export function hasEffectivePokemonType(
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null | undefined,
  card: Card | undefined,
  pool: Map<string, Card>,
  type: string,
): boolean {
  return getEffectivePokemonTypes(state, ownerIdx, inst, card, pool).includes(type);
}

// >>> v6402-field-type-central
/**
 * ⭐⭐⭐ v6.402 中央述詞：「**場上**的這隻寶可夢，此刻是不是【type】屬性」。
 *
 * 與 hasEffectivePokemonType 的差別只有一個：**不必由呼叫端自己 pool.get 卡片**。
 * 全站「場上寶可夢屬性比對」一律走這一支 ⇒ 判準只有一份（IRON_RULES Rule 38）。
 *
 * ⚠ 這一支**只服務場上**（戰鬥場／備戰）。牌庫／手牌／棄牌區的卡沒有 host 脈絡，
 *   雙重屬性／二重核心／化石在場上是【無】全都不成立 ⇒ 那些地方**直讀印刷屬性才對**，
 *   不可以改走這一支（同 Rule 52 的「有 host／沒有 host」兩個維度）。
 */
// >>> v6402-field-owner-idx
/**
 * ⭐v6.402：這個 CardInstance 此刻在**誰的場上**（戰鬥場或備戰）。
 * 給「拿得到 inst 卻不確定 owner」的呼叫端用（招式效果免疫閘、備戰免疫…），
 * 免得呼叫端各自猜一個 idx —— 猜錯會讓特性消除閘查到另一邊的場面。
 * ⚠ 找不到（已離場／在手牌棄牌區）回 undefined ⇒ 下游退回印刷屬性＝維持舊行為。
 */
/**
 * ⭐v6.402：這個 CardInstance 在**誰的場上、哪個位置**（戰鬥場／備戰）。
 * 收斂前 engine.ts 有**三份** inline 推導各寫一次（getEffectiveHP 的 owner 推導、
 * hpAbilityEffective 的 owner＋location 推導、getEffectiveAttacks 的 if/else 版）⇒ 全站只留這一支（Rule 38）。
 * ⚠ 找不到（已離場／在手牌棄牌區）回 null ⇒ 呼叫端一律「維持舊行為」，不得 fail-open 成別的判斷。
 */
export function fieldSlotOf(
  state: GameState | undefined,
  inst: CardInstance | null | undefined,
): { ownerIdx: 0 | 1; loc: 'active' | 'bench' } | null {
  if (!state || !inst) return null;
  for (const i of [0, 1] as const) {
    const p = state.players[i];
    if (p?.active?.iid === inst.iid) return { ownerIdx: i, loc: 'active' };
    if (p?.bench?.some((b) => b.iid === inst.iid)) return { ownerIdx: i, loc: 'bench' };
  }
  return null;
}

export function fieldOwnerIdxOf(
  state: GameState | undefined,
  inst: CardInstance | null | undefined,
): 0 | 1 | undefined {
  return fieldSlotOf(state, inst)?.ownerIdx;
}
// <<< v6402-field-owner-idx

export function fieldPokemonHasType(
  state: GameState | undefined,
  /** 不確定時傳 undefined ⇒ 由 fieldOwnerIdxOf 從 state 推（v6.402）。 */
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null | undefined,
  pool: Map<string, Card>,
  type: string,
): boolean {
  if (!inst) return false;
  const idx = ownerIdx ?? fieldOwnerIdxOf(state, inst);
  return hasEffectivePokemonType(state, idx, inst, pool.get(inst.cardId), pool, type);
}

// >>> v6402-special-energy-ctx
/**
 * ⭐⭐⭐ v6.402：特殊能量 holder gate 的場上脈絡（SpecialEnergyHolderCtx）的**唯一**建構點。
 * v6.206 只有 SPECIAL_ENERGY_HP_BONUS 吃 ctx，而且 ctx 是在 engine.getEffectiveHP 內
 * inline 組的；本版 RETREAT_MOD／STATUS_IMMUNE 也改吃 ctx ⇒ 組 ctx 的地方收成這一支。
 */
export function specialEnergyHolderCtx(
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance,
  pool: Map<string, Card>,
): SpecialEnergyHolderCtx {
  const idx = ownerIdx ?? fieldOwnerIdxOf(state, inst);
  return {
    state, ownerIdx: idx, inst, pool,
    effectiveTypes: getEffectivePokemonTypes(state, idx, inst, pool.get(inst.cardId), pool),
  };
}
// <<< v6402-special-energy-ctx

/** v6.402 龐克頭盔的反擊量（卡面「放置4個傷害指示物」＝ 40 點）。 */
export const PUNK_HELMET_REFLECT_DAMAGE = 40;

/**
 * ⭐⭐⭐ v6.402 龐克頭盔（PokemonTool）的**唯一**觸發判準。
 *
 * 卡面逐字（static/cards 台灣官方，rulesText）：
 *   「附有這張卡的【惡】寶可夢在戰鬥場受到對手的寶可夢招式的傷害時，
 *     在使用招式的寶可夢身上放置4個傷害指示物。」
 *
 * 收斂前有兩份：engine.ts 主管線（攻擊前預算 punkReflectDamage）與
 * effects.ts fireDefenderOnDamaged（狙擊／多目標管線），兩份各寫各的
 * ⇒ 針對其中一份的守衛必然是安慰劑（Rule 38／安慰劑型態 11）。
 *
 * ⚠ 收斂順手修掉兩份**都有**的兩個漏洞（在 H/I/J 目前都不可達，但不可留）：
 *   1. 只看 toolAttached ⇒ 洛托姆ex｜多重轉接的第 2 張道具在 extraTools 會被漏看
 *      （v5.835 通則：找 host 身上的道具一律 getAllAttachedTools）。
 *   2. 直讀 card.pokemonType ⇒ 改走場上**有效**屬性（雙重屬性／二重核心／化石【無】）。
 * ⚠ 「在戰鬥場」＝呼叫端傳進來的 defActive 必須是 players[dIdx].active（兩個呼叫端都是）。
 * ⚠ 「受到…傷害時」＝**實際**受到傷害 ⇒ damageDealt > 0；被擋到 0 就不反擊。
 */
export function punkHelmetReflectDamageFor(
  state: GameState,
  dIdx: 0 | 1,
  defActive: CardInstance | null | undefined,
  pool: Map<string, Card>,
  opts: { toolsJammed: boolean; damageDealt: number },
): number {
  if (opts.toolsJammed) return 0;
  if (!(opts.damageDealt > 0)) return 0;
  if (!defActive) return 0;
  if (!getAllAttachedTools(defActive).some((t) => pool.get(t.cardId)?.name === '龐克頭盔')) return 0;
  if (!fieldPokemonHasType(state, dIdx, defActive, pool, 'Darkness')) return 0;
  return PUNK_HELMET_REFLECT_DAMAGE;
}

/**
 * ⭐⭐⭐ v6.402 TOOL_DEFENSE_REDUCE_BY_TYPE（屬性條件型防禦道具）的**唯一**觸發判準。
 *
 * 收斂前有兩份逐字幾乎相同的實作：engine.ts 主管線（戰鬥場）與
 * effects.ts 的備戰／狙擊管線 ⇒ Rule 38。
 *
 * 兩層判準，都走場上**有效**屬性（v6.207 時是在兩份各自接上，本版把「兩份」變「一份」）：
 *   ① 攻擊方屬性 ∈ defense.types（果實類「受到對手的【X】寶可夢招式的傷害-N」）
 *   ② holder 屬性 ∈ defense.holderTypes（渾厚鱗片「附有這張卡的【龍】寶可夢」；未宣告＝不限）
 */
export function toolDefenseByTypeApplies(
  state: GameState,
  defense: { types: readonly EnergyType[]; holderTypes?: readonly EnergyType[] },
  attackerIdx: 0 | 1,
  attackerInst: CardInstance | null | undefined,
  attackerCard: Card | undefined,
  holderIdx: 0 | 1,
  holderInst: CardInstance | null | undefined,
  holderCard: Card | undefined,
  pool: Map<string, Card>,
): boolean {
  const atkTypes = getEffectivePokemonTypes(state, attackerIdx, attackerInst, attackerCard, pool);
  if (!atkTypes.some((t) => defense.types.includes(t as EnergyType))) return false;
  const ht = defense.holderTypes;
  if (!ht) return true;
  return getEffectivePokemonTypes(state, holderIdx, holderInst, holderCard, pool)
    .some((t) => ht.includes(t as EnergyType));
}
// <<< v6402-field-type-central

/**
 * v5.562 收斂：攻擊方戰鬥位的「有效屬性清單」(弱點/抵抗比對用)。
 *   小碎鑽|雙重屬性→【鬥】+【超】；鐵轍跡|二重核心(附驅勁能量 未來)→【鬥】+【鋼】；否則單一 pokemonType。
 * ⚠ v6.206：本函式已升格為「場上任一位置」通用（getEffectivePokemonTypes 是它的別名），
 *   參數名保留 attacker* 只是為了不動 v6.204/v6.205 兩份守衛的字串錨點。
 */
let _syncBodyDepth = false;   // ⭐v6.672 同步之軀防遞迴（單執行緒、函式內 set／finally 還原）
export function getAttackerEffectiveTypes(
  /** ⭐ v6.204：新增 state/attackerIdx —— 雙重屬性／二重核心都是 passive 特性，會被消除。 */
  state: GameState | undefined,
  attackerIdx: 0 | 1 | undefined,
  attackerActive: CardInstance | null | undefined,
  attackerCard: Card | undefined,
  pool: Map<string, Card>,
): string[] {
  // ⭐⭐⭐ v6.208【站長裁定 2026-08-18】化石卡放到場上是「HP60 的【無】屬性的【基礎】寶可夢」
  //   （卡面 rulesText 逐字，例：陳舊的顎之化石「這張卡可作為HP60的【無】屬性的【基礎】寶可夢放置於場上。」）。
  //   但**卡片本身**是 Trainer/Item、`pokemonType === null` ⇒ 本述詞原本回 `[]`（＝完全沒有屬性），
  //   所有「場上這隻現在是什麼屬性」的比對對化石一律不成立：逆境保險比不到弱點、
  //   森林行進／柔柔治癒 數不到它、屬性條件型防禦道具（福祿果那一族）也認不出它。
  //   ⚠ 判準**只認 `inst.fossilOnField`**（v6.145 的教訓：化石的「在場上身分」不能從卡片欄位推，
  //     卡片欄位 stage 是 undefined、subtype 是 'Item'）。
  //   ⚠ 放在最前面短路是安全的：化石卡沒有 abilities『雙重屬性』／『二重核心』，
  //     下面三條分支對化石本來就恆為 false（守衛 4e 有正對照釘住）。
  if (attackerActive?.fossilOnField) return ['Colorless'];
  // ⭐ v6.204：小碎鑽 = Basic /【鬥】/ 非規則寶可夢 ⇒ 熔岩洞・監視塔・初始化都打不到；
  //   打得到的是招式版暗夜羽擊與 passive 振翼髮｜暗夜羽擊（攻擊者必在戰鬥場）。
  //   走中央述詞 hasEffectiveAbilityByInst（它自己從 state 推 location）。
  if (attackerCard?.name === '小碎鑽'
      && _v6196HasEffAbilByInst(state, attackerIdx, attackerActive, pool, '雙重屬性')) return ['Fighting', 'Psychic'];
  // ⭐⭐ v6.205：狠辣椒ex｜雙重屬性 —— 卡面「只要這隻寶可夢在場上，改為【草】與【火】2種屬性。」
  //   v6.204 之前**完全沒實裝**（本函式只認小碎鑽那張），弱點/抵抗力一律照印刷的【火】算，
  //   對手若弱點【草】不會 ×2 —— 靜靜地不生效，不會報錯。
  //   ⚠ 狠辣椒ex = Stage1（進化）/【火】/ **ex（擁有規則的寶可夢）** ⇒ 消除來源比小碎鑽多：
  //     【傳說的熔岩洞】（消進化）與 鐵荊棘ex｜初始化（消「擁有規則的寶可夢」）都打得到它，
  //     招式版暗夜羽擊 / passive 振翼髮｜暗夜羽擊（戰鬥場）亦然；
  //     【火箭隊的監視塔】只消【無】、海兔獸｜黏著束縛只消備戰【2階進化】⇒ 打不到。
  //   ⇒ 沿用 v6.204 收斂好的同一份中央述詞（不新建第五份），它自己從 state 推 location。
  if (attackerCard?.name === '狠辣椒ex'
      && _v6196HasEffAbilByInst(state, attackerIdx, attackerActive, pool, '雙重屬性')) return ['Grass', 'Fire'];
  // >>> v6672-m7-types
  // ⭐v6.672 M7 托戈德瑪爾ex｜雙重屬性：「只要這隻寶可夢在場上，改為【雷】與【鋼】2種屬性。」（同狠辣椒ex 的寫法，以卡名分流）
  //   ⚠ 同名的 MC 托戈德瑪爾ex 沒有這個特性 ⇒ 中央述詞會因為卡面沒有該特性而不成立。
  if (attackerCard?.name === '托戈德瑪爾ex'
      && _v6196HasEffAbilByInst(state, attackerIdx, attackerActive, pool, '雙重屬性')) return ['Lightning', 'Metal'];
  // <<< v6672-m7-types
  if (attackerActive && attackerCard
      && hasIronTracksDualCore(state, attackerIdx, attackerActive, attackerCard, pool)) return ['Fighting', 'Metal'];
  const _printed = attackerCard?.pokemonType ? [attackerCard.pokemonType] : [];
  // >>> v6672-sync-body
  // ⭐v6.672 M7 變隱龍｜同步之軀：「只要這隻寶可夢在場上，除了原本的屬性外，還會擁有與自己的所有備戰寶可夢相同的屬性。
  //   （若有寶可夢擁有2種以上的屬性，則每個屬性皆會擁有。）」⇒ 印刷屬性 ∪ 自己每一隻備戰寶可夢的**有效**屬性。
  //   ⚠ 防遞迴：備戰裡也有同步之軀的變隱龍時，算它的屬性不再展開同步之軀（兩隻互相引用會無限遞迴）。
  if (!_syncBodyDepth && attackerCard?.name === '變隱龍' && state && attackerIdx !== undefined
      && _v6196HasEffAbilByInst(state, attackerIdx, attackerActive, pool, '同步之軀')) {
    _syncBodyDepth = true;
    try {
      const out = new Set<string>(_printed);
      for (const b of state.players[attackerIdx].bench) {
        if (b.iid === attackerActive?.iid) continue;
        for (const t of getAttackerEffectiveTypes(state, attackerIdx, b, pool.get(b.cardId), pool)) out.add(t);
      }
      return [...out];
    } finally { _syncBodyDepth = false; }
  }
  // <<< v6672-sync-body
  return _printed;
}

/**
 * v5.673 中央弱點/抵抗力計算 — 與引擎主管線一致:妖精領域(龍→超)/掌握弱點/弱點失效(disabled)
 *   + 攻擊方有效屬性(小碎鑽雙屬性/鐵轍跡二重核心)。所有「戰鬥位攻擊傷害」helper 共用,
 *   禁各自 raw `attackerCard.pokemonType === ...` 比對(會漏上述效果;狙擊/多目標 helper 曾漏)。
 */
export function applyWeakRes(
  state: GameState, actorIdx: 0 | 1,
  target: CardInstance | null | undefined, targetCard: Card | undefined,
  dmg: number, pool: Map<string, Card>,
  /**
   * ⭐v6.239 可選的 out-param：把「弱點 ×2」「抵抗力 -N」寫成公式項。
   * ⚠ label 逐字沿用引擎主管線（engine.ts 的 `'弱點'` / `'抵抗力'`），
   *   兩邊用不同字眼會讓同一件事在對戰紀錄裡長出兩種說法。
   */
  terms?: FormulaTerm[],
  /** ⭐v6.771 受傷寶可夢的主人；沒傳＝對手（自己的招式打到自己的戰鬥寶可夢時傳 actorIdx）。 */
  targetOwnerIdx: 0 | 1 = (1 - actorIdx) as 0 | 1,
): number {
  const atk = state.players[actorIdx].active;
  const atkCard = atk ? pool.get(atk.cardId) : undefined;
  const atkTypes = getAttackerEffectiveTypes(state, actorIdx, atk, atkCard, pool);
  let d = dmg;
  // ⭐v6.771：覆蓋伏特／掌握弱點「在下個自己的回合結束前…弱點改為【X】」⇒ 受招者自己的回合已經生效，
  //   但旗標要到它自己的回合結束才從 NextTurn 升成 ThisTurn ⇒ 自己的招式打到自己時直接看 NextTurn。
  const _own = targetOwnerIdx === actorIdx;
  const w = getEffectiveWeaknessType(state, (1 - targetOwnerIdx) as 0 | 1,
    _own && target?.weaknessOverrideTypeNextTurn ? { ...target, weaknessOverrideTypeThisTurn: target.weaknessOverrideTypeNextTurn } : target,
    targetCard, pool);
  // ⭐v6.353 弱點**倍率**不再硬寫 ×2，改問中央述詞（甜甜螢｜絕佳費洛蒙生效時為 3）。
  //   ⚠ 只在「這一次真的要算弱點」時才呼叫 —— 掃雙方場上有成本，狙擊/多目標管線會跑很多次。
  //   ⚠ 本函式的三個呼叫端（dealAttackDamageToTarget／多目標／snipe-multi）全部 gate 在
  //     `isActive`，備戰位根本不會進來 ⇒ 卡面「**戰鬥**寶可夢」這個限定自動成立。
  if (!w.disabled && w.type && atkTypes.includes(w.type)) {
    const mul = weaknessMultiplier(state, targetOwnerIdx, pool, targetCard);   // ⭐v6353-weakness-multiplier
    d *= mul;
    terms?.push({ sign: '×', value: mul, label: '弱點' });
  }
  if (targetCard?.resistance?.type && atkTypes.includes(targetCard.resistance.type)) {
    const rv = parseInt(String(targetCard.resistance.value ?? '0').replace(/[^-\d]/g, ''), 10);
    if (!isNaN(rv)) {
      const _before = d;
      d = Math.max(0, d + rv);
      // ⚠ 用實際變化量（Math.max(0,…) 可能夾住），公式才對得起最終數字。
      if (_before !== d) terms?.push({ sign: '-', value: _before - d, label: '抵抗力' });
    }
  }
  return d;
}

/**
 * v2.46：「對備戰目標」造成傷害/放指示物時，統一檢查是否被卡面/場地擋下。
 *   kind === 'attack-effect' / 'ability-effect' → 查對戰圓形（備戰不放指示物）
 *   kind === 'attack-damage'                   → 查花之帷幔（備戰且非 ex）、太晶（備戰）
 * 回傳：{ blocked: true, reason } 表示被擋下；{ blocked: false } 表示可進行。
 * 注意：actor 的對手 = defender，所以比對特性要對 defenderIdx 做。
 *
 * v2.48：加入太晶規則。太晶寶可夢在【備戰區】不會受到【招式】的【傷害】，
 *        但招式內的「指示物放置」效果（e.g. 幻影奇襲 的 6 counter）不受太晶保護，
 *        所以只在 kind === 'attack-damage' 分支檢查 tags。
 *        Active 的太晶寶可夢不受此保護 — caller 應只在目標為 bench 時呼叫本函式。
 *
 * @deprecated v4.5+ 起新 caller 請改用 `canApplyEffectToTarget(state, idx, target, card, kind, pool, {isBench: true})`。
 *
 * 此 helper 只涵蓋 bench-only defense bundle（對戰圓形 / 球形盾牌 / 花之帷幔 / 藏隱 /
 * 深度下潛 / 羽毛化石 / 太晶 / 中立中心）。不擋 attack-effect immunity（薄霧 / 抵抗之幕 等）
 * 也不擋光之翼。Unified helper 自動分派全部 22 條 defense 規則。
 *
 * defense.ts 內部 dispatch 仍可使用本 helper（by design）；其他外部 caller 應遷移。
 */
export function resolveBenchGuard(
  state: GameState,
  pool: Map<string, Card>,
  actorIdx: 0 | 1,
  targetCard: Card | undefined,
  kind: DamageKind,
  /**
   * ⭐ v6.204：`targetInst` 改成**必填** —— 底下的 `passiveImmunityDamageBlock` 要問中央述詞
   * 「這隻身上的這個特性此刻還在不在」，沒有場上實體就問不出來（見該函式的 v6.204 註解）。
   * v6.028：counterPlacement=false 代表「此效果不是放置傷害指示物」→ 對戰圓形不擋（見下）。
   */
  opts: { targetInst: CardInstance; counterPlacement?: boolean },
): { blocked: true; reason: string } | { blocked: false } {
  // v5.503：護城龍|太古防壁 — defender 備戰有護城龍 + 攻擊方能量單位 ≤2 → 擋對「備戰」的招式傷害。
  //   原僅 canApplyEffectToTarget(defense.ts) 檢查；但 bench-hit-N resolver(噴射打擊等「對備戰N傷害」)
  //   直接呼叫 resolveBenchGuard、繞過該檢查 → 太古防壁對備戰失效（玩家回報）。移到此低層 helper
  //   統一，所有 bench 傷害路徑共享。依攻擊宣告時能量快照(_attackTimeAttackerEnergyUnits,deferred
  //   picker 期間仍在；active 路徑同此快照)；缺席退回不擋(理論上 attack-damage 必有)。
  if (kind === 'attack-damage' && taikoBariBlocksAttackDamage(state, actorIdx, pool)) {
    // v5.832：收斂到中央述詞（bench-hit-N 等直呼 resolveBenchGuard 路徑）
    const _atkUnits = state._attackTimeAttackerEnergyUnits ?? Infinity;
    return { blocked: true, reason: `太鼓防壁 免疫能量 ${_atkUnits} 個（≤2）的對手招式傷害` };
  }
  // v6.028 對齊卡面：【對戰圓形競技場】只擋「被放置傷害指示物」，不擋其他招式/特性效果。
  //   卡面：「雙方的所有備戰寶可夢，不會因對手的招式與特性的效果而【被放置傷害指示物】。」
  //   舊版把所有 attack-effect / ability-effect 一律擋掉 → 誤擋了換位(C-05 家族)、退化、
  //   丟道具/特殊能量、回手/回牌庫、效果 KO 等十餘種效果（玩家回報：場上有對戰圓形時
  //   【鐵掌力士｜大力捕捉器】抓不到對手備戰）。
  //   counterPlacement 未傳時**保守照擋**（fail-closed，見 defense.ts 該旗標 JSDoc）。
  if ((kind === 'attack-effect' || kind === 'ability-effect') && opts?.counterPlacement !== false) {
    if (isBenchProtected(state, pool)) {
      return { blocked: true, reason: '對戰圓形競技場效果' };
    }
  }
  // v3.0 蟲甲聖｜球形盾牌 — 場上有此卡 → 自方所有備戰寶可夢不受對手寶可夢招式的「傷害與效果」。
  //   範圍涵蓋 attack-damage（招式直傷至 bench）+ attack-effect（招式效果 → bench 放指示物 / 狀態 等）。
  //   不擋 ability-effect（卡面明文「招式」），故 ability-effect 走原 isBenchProtected 路徑即可。
  //   resolveBenchGuard caller 已保證 target 在 bench，故無需再判斷 bench-only。
  //
  // v5.237：加 attack-time snapshot fallback — 蟲甲聖被同招式 KO 後 state 已沒蟲甲聖，
  //   但 _attackTimeOppBugShield snapshot 仍記得宣告當時有，per-target 仍擋。
  //   仿 v5.186 抵抗之幕 + v3.892 花之帷幔 pattern。
  //   情境：對手戰鬥位蟲甲聖（球形盾牌）被「幻影奇襲」類 AOE 招式擊倒後，
  //         備戰寶可夢仍應免疫此招式放置的指示物效果。
  if (kind === 'attack-damage' || kind === 'attack-effect') {
    const defenderIdxBA = (1 - actorIdx) as 0 | 1;
    // ⭐v6.373 站長裁定 A-3：改走全站唯一的「宣告當時」述詞（原 live || snapshot 過寬）。
    if (isEffectiveAsOfDeclaration(state, defenderIdxBA, '球形盾牌',
      hasBugAegislashShield(state, defenderIdxBA, pool), state._attackTimeOppBugShield === true)) {
      return { blocked: true, reason: '蟲甲聖 球形盾牌 效果' };
    }
  }
  // v3.06 斯魔茶｜藏隱 / 小霞的鯉魚王｜深度下潛 —
  //   「只要這隻寶可夢在備戰區，不會受到對手的寶可夢招式的傷害與效果的影響。」
  //   resolveBenchGuard caller 已保證 target 在備戰區，故此處直接判定 targetCard
  //   自身是否擁有此特性。
  // ⭐ v6.210：改問中央特性消除閘（定論註解在 v3060_deferred_wave_b.ts 該函式上方）。
  //   持有者是**防守方**的備戰寶可夢 ⇒ ownerIdx = 1 - actorIdx（與本函式內
  //   球形盾牌／抵抗之幕／花之帷幔 各段取 defenderIdx 的方式一致）。
  if (kind === 'attack-damage' || kind === 'attack-effect') {
    const _benchImmOwner = (1 - actorIdx) as 0 | 1;
    const _benchImmName = _v3060GetBenchImmName(state, _benchImmOwner, opts.targetInst, targetCard, pool);
    if (_benchImmName) {
      return { blocked: true, reason: `${targetCard?.name ?? '?'} ${_benchImmName} 效果` };
    }
  }
  if (kind === 'attack-effect') {
    // v2.57：火箭隊的急凍鳥「抵抗之幕」— 我方基礎火箭隊寶可夢不受對手【招式的效果】影響。
    // 因 resolveBenchGuard 僅在 target 為 bench 時被呼叫，這裡檢查備戰區上的目標即可。
    const defenderIdx = (1 - actorIdx) as 0 | 1;
    // v5.186：加 attack-time snapshot fallback — 急凍鳥被同招式 KO 後 state 已沒急凍鳥，
    //   但 _attackTimeOppRocketVeil snapshot 仍記得宣告當時有，per-target 仍擋。
    //   仿 v3.892 花之帷幔 pattern。
    // ⭐v6.373 站長裁定 A-3：改走全站唯一的「宣告當時」述詞（原 live || snapshot 過寬）。
    if (isEffectiveAsOfDeclaration(state, defenderIdx, '抵抗之幕',
      hasRocketVeil(state, defenderIdx, pool), state._attackTimeOppRocketVeil === true)
      && isRocketBasicTarget(targetCard)) {
      return { blocked: true, reason: '火箭隊的急凍鳥 抵抗之幕 效果' };
    }
  }
  if (kind === 'attack-damage') {
    const defenderIdx = (1 - actorIdx) as 0 | 1;
    // v3.94：加 attack-time snapshot fallback — 戰鬥場謝米被同招式 KO 後，
    //   state 已沒謝米但 _attackTimeOppFlowerVeil snapshot 仍記得宣告當時有，per-target 仍擋。
    // ⭐v6.373 站長裁定 A-3：改走全站唯一的「宣告當時」述詞（原 live || snapshot 過寬）。
    if (isEffectiveAsOfDeclaration(state, defenderIdx, '花之帷幔',
      hasFlowerVeil(state, defenderIdx, pool), state._attackTimeOppFlowerVeil === true)
      // ⭐⭐⭐v6.404：卡面逐字「自己的所有備戰寶可夢（「擁有規則的寶可夢」除外）不會受到
      //   對手的招式的傷害。」⇒ isRulePokemon，**不是**「寶可夢【ex】」。
      //   v6.403 把共用的 isExCard 整支換成 isPokemonExCard 時把這裡一起改錯了。
      && !isRulePokemon(targetCard)) {
      return { blocked: true, reason: '謝米 花之帷幔 效果' };
    }
    if (targetCard?.tags?.includes('太晶')) {
      return { blocked: true, reason: '太晶寶可夢 防禦效果' };
    }
    // v3.67 中立中心 stadium：非規則 defender 不受對手 ex/V 招式傷害（attacker 是規則寶可夢時生效）
    // 這裡 caller 已 supply attackerCard via state.players[actorIdx].active（在 engine attack pipeline 內呼叫）。
    // resolveBenchGuard 內目前只接 targetCard，attackerCard 從 state 查。
    const attackerInst = state.players[actorIdx].active;
    const attackerCard = attackerInst ? pool.get(attackerInst.cardId) : undefined;
    if (wouldNeutralCenterBlock(state, pool, attackerCard, targetCard)) {
      return { blocked: true, reason: '中立中心競技場 效果' };
    }
  }
  // v5.367：條件式完全免疫特性（神秘石居 等）也適用於備戰目標 — 狙擊/分配傷害類招式
  //   走 resolveBenchGuard 時一併擋（原只在 engine 主傷害管線消費）。
  if (kind === 'attack-damage') {
    const piBench = passiveImmunityDamageBlock(state, actorIdx, opts.targetInst, targetCard, pool);
    if (piBench.blocked) return piBench;
  }
  // v5.852 陳舊的羽毛化石（I）備戰免疫：卡面只寫「不會受到對手的寶可夢招式的傷害」=僅 attack-damage。
  //   v3.21 曾據「卡面明寫傷害與效果皆免」誤擴展到 attack-effect(幻覺卡面)→ 錯擋放指示物等招式效果
  //   (玩家回報：來悲粗茶|抹茶旋濺 放指示物被擋)。回歸 v2.191 原本正確的 damage-only(放指示物/狀態不擋)。
  //   caller 已保證 target 在 bench，這裡只比對 cardName。
  if (kind === 'attack-damage') {
    if (targetCard?.name === '陳舊的羽毛化石') {
      return { blocked: true, reason: '陳舊的羽毛化石 備戰免傷（僅招式傷害）' };
    }
  }
  return { blocked: false };
}

// SPECIAL_ENERGY_ATTACH 和 AttachEnergyHookFn 已搬到 _shared.ts（v2.66）。

// 已搬遷到 effects/cards/ 下的卡 — side-effect import 觸發 reg() 登錄。
// 未來要加更多搬遷檔時，也只需要在這裡加一行 import。
import './effects/cards/white_lily_akamatsu';
import './effects/cards/draw_supporters';
import './effects/cards/pokemon_search';
// v2.24：物品卡雜項（切換/藥水/棄牌區回收/頂尖捕捉器/不公印章）+ Gust 支援者
import './effects/cards/items_misc';
import './effects/cards/supporters_gust';
// v2.64：胡地 + 瑪俐的長毛巨魔ex 預組卡（Wave 44）
import './effects/cards/abra_mawile_deck';
// v2.65：魔靈多龍牌組 Wave 43（黑夜魔靈咒詛炸彈 / 多龍奇 / 願增猿 / 喵喵ex / 特殊紅牌 / 阿蜜的目光）
import './effects/cards/maroon_dragon_deck';
// v2.66：特殊能量卡 hook（富裕能量 / 感應【超】能量 / 火箭隊能量）
import './effects/cards/energy_cards';
// v2.89：呆呆王 + 超級路卡利歐 兩組預組卡效果（使者衝刺 / 機關槍合擊 / 波動突刺 /
//        超級勇氣 / 月光循環 / 宇宙光束 / 幻影碎 / 暗碼迷的解讀 等）
import './effects/cards/slowking_lucario_deck';
// v2.100：奧利瓦 / 鋁鋼橋龍 / 超級寶石海星 三組預組卡效果
import './effects/cards/mega_decks';
// v2.112：N的索羅亞克 / 火焰雞多龍 / 夠讚狗 / 顫弦蠑螈 / 蒼炎刃鬼 / 超級甲賀忍蛙 六組預組卡效果
import './effects/cards/six_decks';
// v2.340：M2/M2a 超級快龍ex / 花舞鳥ex / 超級噴火龍Xex / 超級噴火駝ex focused batch
import './effects/cards/m2_dragon_charizard_batch';
// v2.135：阿響的火爆獸 / 火箭隊的烏鴉頭頭 兩組預組卡效果（在本檔末尾 inline 註冊）
// v2.149：超級長耳兔 / 蜜集大蛇 / 火伊布 / 祭典樂舞 四組預組卡效果（熟成充能 / 衝衝鼓 / 搜尋寶石 / 祭典樂舞 註解）
import './effects/cards/lopunny_serperior_flareon_festival';
// v2.154：土龍多龍 / 大竺葵 / 太陽伊布 / 巨金怪 / 水牛超級袋獸 / 莉莉艾的皮皮 /
//         超級妙蛙花 / 超級袋獸阿勃梭魯 / 青銅鐘多龍 九組預組卡新效果
//         （日光轉移 / 金屬製造者 / 玻璃喇叭 / 超大冰淇淋；鈷藍指令、捲牆 inline）
import './effects/cards/v154_decks';
// v2.155：補實裝 20 個 preset 主力 ex 招式（audit 漏掃修正後找出的長期漏實裝）
import './effects/cards/v155_attacks';
// v2.158：通用「逐張附能量到玩家選的目標寶可夢」chain helper
//         供燃燒充能 / 電電充能 / 樂呵呵之吻 / 金屬製造者 / 玻璃喇叭 / X啟動 共用
import './effects/cards/v158_energy_chain';
import './effects/cards/v168_supporters';
import './effects/cards/v169_supporters';
import './effects/cards/v172_hij_batch';
import './effects/cards/v2306_meta_pokemon';
import './effects/cards/v2346_j_mark_batch';
import './effects/cards/v2347_j_mark_batch';
import './effects/cards/v2348_j_mark_batch';
import './effects/cards/v2349_j_mark_batch';
import './effects/cards/v2352_j_mark_batch';
import './effects/cards/v2353_j_mark_batch';
import './effects/cards/v2354_j_mark_batch';
import './effects/cards/v2355_j_mark_batch';
import './effects/cards/v2359_j_mark_batch';
import './effects/cards/v2360_j_mark_batch';
import './effects/cards/v2370_mp_promo';  // v4.952 M-P-J 特典卡（古歷 + 超級妖火紅狐ex）
import './effects/cards/v2362_new_decks_batch';
import './effects/cards/v2370_new_decks_batch';
import './effects/cards/v2374_rocket_brain';
import './effects/cards/v2380_j_attacks_batch';
import './effects/cards/v2380_j_abilities_batch';
import './effects/cards/v2390_j_trainers_batch';
import './effects/cards/v2400_i_wave1_recharge_status';
import './effects/cards/v2930_high_use_abilities';
import './effects/cards/v2401_i_wave2_draw_swap_search';
import './effects/cards/v2402_mega_gardevoir';
import './effects/cards/v2490_i_wave3a_conditional';
import './effects/cards/v2500_i_wave3b_discard';
import './effects/cards/v2510_i_wave3c_status_self';
import './effects/cards/v2540_i_wave4_misc';
import './effects/cards/v2550_i_wave5_meta';
import './effects/cards/v2560_i_wave6_complex';
import './effects/cards/v2570_i_wave7_heal_dualstatus';
import './effects/cards/v2580_i_wave8_misc2';
import './effects/cards/v2590_i_wave9_misc3';
import './effects/cards/v2600_i_wave10_conditional';
import './effects/cards/v2610_i_wave11_misc4';
import './effects/cards/v2620_i_wave12_misc5';
import './effects/cards/v2630_i_wave13_misc6';
import './effects/cards/v2640_i_wave14_misc7';
import './effects/cards/v2650_i_wave15_misc8';
import './effects/cards/v2660_i_wave16_misc9';
import './effects/cards/v2670_i_wave17_complex2';
import './effects/cards/v2680_i_wave18_copy_attacks';
import './effects/cards/v2690_i_wave19_engine_hooks';
import './effects/cards/v2740_h_wave1_simple';
import './effects/cards/v2750_h_wave2_full';
import './effects/cards/v2760_h_wave3_complex';
import './effects/cards/v2770_cross_mark_cleanup';
import './effects/cards/v2995_g4_wave1';
import './effects/cards/v2996_g4_wave2';
import './effects/cards/v2997_g4_wave3';
import './effects/cards/v2998_g2';
import './effects/cards/v3700_audit_orphans';
import './effects/cards/m5_preview';
import './effects/cards/m5_j_coverage_fix';
import './effects/cards/m6_wave1';  // v6.060 M6 招式實裝 批次1（純類推既有 helper）
import './effects/cards/m6_wave2';  // v6.061 M6 招式實裝 批次2（12 招）
import './effects/cards/m6_wave3';  // v6.062 M6 招式實裝 批次3（8 招）
import './effects/cards/m6_wave4';  // v6.063 M6 招式實裝 批次4（3 招）
import './effects/cards/m6_wave5';  // v6.067 M6 招式實裝 批次5（5 招）
import './effects/cards/m6_wave6';  // v6.068 M6 招式實裝 批次6（4 招）
import { desertDragonflyOnKo } from './effects/cards/v2998_g2';
import { addPendingPrize } from './effects/_shared';  // v6.346：getPendingPrize 最後一個使用點已移除
// v5.246：effects.ts 內部 reg 用 (烏栗 / 衝浪手 / 鐵斑葉ex 等)
import { tryPromptPromoteActive, promptPromoteAfterThen } from './effects/_shared';
import { damageCounterCount } from './effects/_shared'; // v5.785 指示物個數中央（⭐v6.399 起是全站唯一一份）
export { damageCounterCount };   // ⭐v6.399 re-export：UI（+page.svelte）與卡檔都從這裡拿，不要自己再除一次 10
import { buildEvolvedInstance } from './effects/_shared'; // v5.796 中央進化體建構(保留 base iid)
import { revealTopCardsLog } from './effects/_shared'; // v6.078 「翻到正面」公開揭示中央 log
import { getAbilityFn, hasAbilityFn } from './effects/_shared'; // v5.872 特性查詢中央(by-name+by-index)
// v3.0 Group 3 Wave 2 helper — 用於 resolveBenchGuard 蟲甲聖球形盾牌
import { hasBugAegislashShield, canRelicanthDiverCatchTrigger, isBasicWaterEnergy } from './effects/cards/v3000_g3_wave2';
// v5.237：re-export 給 engine.ts 用於 attack-time snapshot
export { hasBugAegislashShield };
// v3.06 Deferred Wave B helper — 在備戰時免疫對手招式（藏隱 / 深度下潛）
import {
  getBenchImmunityAbilityName as _v3060GetBenchImmName,
  attackerHasSpecialEnergy as _v3060AttackerHasSE,
} from './effects/cards/v3060_deferred_wave_b';
// v3.08 Deferred Wave C helper — 美納斯｜平穩境地（對手寶可夢/附加卡 → 對手手牌阻擋）
import { isReturnToHandBlockedByCalmGround as _calmGroundBlocks } from './effects/cards/v3080_deferred_wave_c'; // v5.985 傳「被回手卡持有者」idx
// v5.700 對手備戰強制換位(gust)免疫過濾：item 級(緊張感/融合為雪) / supporter 級(+化石/廣域堡壘)
import { isImmuneToOppTrainer as _gustImmuneTrainer } from './effects/cards/v3060_deferred_wave_b';
import { isImmuneToOppSupporter as _gustImmuneSupporter } from './effects/cards/v3080_deferred_wave_c';
import { regTrainerTargets, regTrainerTargetOptions } from './trainer-target-registry';   // ⭐v6.771 選對手目標的物品／支援者（登記）
import { immuneTargetPick, immuneToOppTrainerKind, trainerTargets, trainerTargetParams } from './effects/swap-immune';   // ⭐v6.771 免疫目標：可以選、沒有效果（唯一一份）
// ⭐v6.532：給 engine（霍米加的演奏撤退判準）用的轉接——engine 直接 import 卡檔會新增反向 edge（anti-pattern-lint O）。
//   固定 'from-hand'：延時旗標已另外記下「作為招式的效果」的情形（'as-attack-effect'），呼叫端在那之前就分流了。
export function isImmuneToOppSupporterFromHand(state: GameState, ownerIdx: 0 | 1, inst: CardInstance, pool: Map<string, Card>): boolean {
  return _gustImmuneSupporter(state, ownerIdx, inst, pool, 'from-hand');
}
// ⭐ v6.262 支援者效果來源（葉子模組，零 import）
import { getSupporterEffectSource } from './supporter-effect-source';

// ══════════════════════════════════════════════════════════════════════════════
// 即時支援者 / 互動支援者 — v2.12 搬到 effects/cards/draw_supporters.ts
// 管理員 / 帕底亞的夥伴 / 納莉 / 丹瑜 / 紫竽 / 松葉的信心 / 莉莉艾的決意（v2.24 搬）/
// 枇琶 / 艾莉絲的鬥志 / 探險家的嚮導 / 鳴依的勉勵
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// 物品卡 — 切換 / 藥水 / 棄牌區回收 / 頂尖捕捉器 / 不公印章
//   v2.24 搬到 effects/cards/items_misc.ts
// 包含：寶可夢交替 / 急進開關 / 好傷藥 / 龍之秘藥 / 夜間擔架 / 能量回收器 /
//       奇跡修正檔 / 頂尖捕捉器 / 不公印章
//       共用 resolver: do-switch / heal-60-discard-1 / heal-120 /
//                      discard-to-hand / energy-retrieval /
//                      miracle-codec-energy / miracle-codec-attach /
//                      top-catcher-opp
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// 物品卡 — 搜尋牌庫（球 + 小剛的發掘） — v2.19 已抽到 effects/cards/pokemon_search.ts
// 包含：好友寶芬、赫普的包包、甜蜜球、黑暗球、小剛的發掘、高級球、超級信號
//       共用 resolver: bench-basic-from-deck / search-pokemon-to-hand / ultra-ball-discard
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// 支援者 — 呼叫對手（Gust 系列）— v2.24 搬到 effects/cards/supporters_gust.ts
// 包含：老大的指令   共用 resolver: gust-opp
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// 招式效果
// ══════════════════════════════════════════════════════════════════════════════

/**
 * ATTACK_PRE：招式宣告後、傷害計算前的效果。
 * 接收現在 state 與攻擊方索引，回傳 { state, damage }（damage 為本次招式實際傷害）。
 *
 * ATTACK_POST：傷害施加（含擊倒判定）後的效果。
 * 可觸發 pendingSelection 讓玩家做額外選擇；回傳新 state。
 *
 * 注意：ATTACK 之後 turnPhase 已設為 'end'，
 * POST 設定的 pendingSelection 解析完後 turnPhase 保持 'end'，
 * 玩家確認取獎賞卡後再按 END_TURN 結束回合。
 */

// ATTACK_PRE / ATTACK_POST / regPre / regPost / PreDiscardSpec /
// ATTACK_PRE_DISCARD_CHOICE 已於 v2.64 搬到 ./effects/_shared.ts，
// 本檔於最上方 import 取得並 re-export 給 engine.ts / +page.svelte 繼續使用。

// ══════════════════════════════════════════════════════════════════════════════
// POST 共用 helper：bench 施傷 / KO 處理（v1.58 H13 批次）
// ══════════════════════════════════════════════════════════════════════════════

/** 計算 KO 獎賞張數（與 engine.prizesForKO 對齊；inline 以免 effects→engine 反向依賴） */
export function koPrizeCount(card: Card): number {
  // ⭐v6.403：官方規則（PTCG RULES/PTCG_RULES.md）寫的是「寶可夢ex」⇒ 走中央 isPokemonExCard。
  const isEx = isPokemonExCard(card);
  if (isMegaExCard(card)) return 3; // Mega ex
  return isEx ? 2 : 1;
}

// >>> v6672-blind-ko-no-prize
/**
 * ⭐⭐v6.672 M7 九尾｜障眼法：「若自己的手牌為5張，則這隻寶可夢就算【昏厥】，對手也無法獲得獎賞卡。」
 *   ⚠ 卡面**沒有**限定昏厥的原因（招式傷害／效果／寶可夢檢查／自己弄昏厥都算）⇒ 每一條 KO 獎賞路徑都要問這一支，
 *     不可以只接在「受到招式傷害」的分支（那是脆弱蛻殼的卡面）。
 *   ⚠ 「自己的手牌」＝被昏厥那隻的持有者的手牌，昏厥當下數（剛好 5 張）。
 *   ⚠ 特性此刻要有效（中央 isAbilityHolderEffective；位置依實際戰鬥場／備戰）。
 * @returns 擋下時的 log 句子；不擋 ⇒ null
 */
export function blindKoNoPrizeNote(
  state: GameState, victim: CardInstance | null | undefined, victimCard: Card | undefined,
  ownerIdx: 0 | 1, pool: Map<string, Card>,
): string | null {
  if (!victimCard || !blindKoHolderEffective(state, victim, victimCard, ownerIdx, pool)) return null;
  if (!blindKoHandIsFive(state, ownerIdx)) return null;
  return blindKoNoteText(victimCard.name);
}
// >>> v6771-blind-ko-hold
/**
 * ⭐⭐v6.771（站長 2026-12-27 判定第 2 題）障眼法拆成兩半，各只有一份：
 *   ① blindKoHolderEffective：**昏厥當下**特性有沒有效（位置依實際戰鬥場／備戰）。
 *   ② blindKoHandIsFive：手牌是不是 5 張。數的是「受到傷害時／昏厥時的效果處理完、拿獎賞之前」的手牌
 *      （官方 Q&A：幸運頭盔 3→5 不可拿；希望護身符選 3 張變 5 張不可拿；手牌 5 張因死亡宣告昏厥不可拿）
 *      ⇒ 這一輪昏厥處理中持有方自己拿進手牌的獎賞（_blindKoTaken）不算。
 *   招式傷害／效果／特性／自爆的昏厥：①成立就先記進 _blindKoPrizes（holdBlindKoPrize），動作出口 settleBlindKoPrizes 才判②。
 *   寶可夢檢查、混亂自傷：沒有任何「受到傷害時／昏厥時」的效果 ⇒ 當場用 blindKoNoPrizeNote 判①＋②（同一份判準）。
 */
export function blindKoHolderEffective(
  state: GameState, victim: CardInstance | null | undefined, victimCard: Card | undefined,
  ownerIdx: 0 | 1, pool: Map<string, Card>,
): boolean {
  if (!victim || !victimCard?.abilities?.some(a => a.name === '障眼法')) return false;
  const loc: 'active' | 'bench' = state.players[ownerIdx]?.bench.some(b => b.iid === victim.iid) ? 'bench' : 'active';
  return isAbilityHolderEffective(state, victim, victimCard, ownerIdx, '障眼法', loc, pool);
}
function blindKoHandIsFive(state: GameState, ownerIdx: 0 | 1): boolean {
  return state.players[ownerIdx].hand.length - (state._blindKoTaken?.[ownerIdx === 0 ? 'p1' : 'p2'] ?? 0) === 5;
}
function blindKoNoteText(name: string): string {
  return `「障眼法」啟動：${name} 昏厥，但持有者手牌剛好 5 張 → 對手無法獲得獎賞卡`;
}
/** 昏厥那一行的獎賞敘述（障眼法暫緩時還不知道張數）。 */
export function koPrizeLogText(n: number, held: boolean | undefined): string {
  return held ? '獎賞卡待「障眼法」判定' : `+${n} 張獎賞卡`;
}
/** 暫緩一筆獎賞（prizes＝沒有障眼法時本來要給的張數，已含所有修正）。 */
export function holdBlindKoPrize(state: GameState, ownerIdx: 0 | 1, prizes: number, wasActive: boolean, name: string): GameState {
  return { ...state, _blindKoPrizes: [...(state._blindKoPrizes ?? []),
    { ownerIdx, takerIdx: (1 - ownerIdx) as 0 | 1, prizes, wasActive, name }] };
}
/**
 * 昏厥的「多獲得 N 張」（奇跡之吻、感激放大、神秘信號）：那一隻的獎賞正被障眼法暫緩 ⇒ 併進同一筆（一起給或一起不給），否則照常拿。
 *   activeOnly＝加碼只看戰鬥寶可夢的昏厥（奇跡之吻）。
 */
function addKoBonusPrize(state: GameState, takerIdx: 0 | 1, n: number, activeOnly: boolean, pool: Map<string, Card>): GameState {
  const q = state._blindKoPrizes ?? [];
  const k = q.findIndex(r => r.takerIdx === takerIdx && (r.wasActive || !activeOnly));
  if (k < 0) return addPendingPrize(state, takerIdx, n, pool);
  return { ...state, _blindKoPrizes: q.map((r, i) => (i === k ? { ...r, prizes: r.prizes + n } : r)) };
}
/** 勝負要等障眼法這一筆 ⇒ 終局先收回、暫存旗標改記在佇列上（同 _pendingAttackKo.heldVerdict），視窗解完結算時再請中央重判。 */
export function holdBlindKoVerdict(state: GameState): GameState {
  const c: GameState = { ...liftEndgameForOnKoV6361(state), _blindKoPrizes: (state._blindKoPrizes ?? []).map(r => ({ ...r, heldVerdict: true })) };
  delete c._v6361NeedsVerdict; delete c._v6361LiftedWinner; delete c._v6361LiftedReason;
  return c;
}
/**
 * 唯一出列點（engine.applyActionImpl 尾段；所有昏厥、昏厥時效果、選擇視窗都處理完之後）：全部用同一個盤面數手牌，再發獎賞。
 *   ⚠ 發完若取完獎賞／原本已判終局 ⇒ 收回交給 v6.361 中央重判。
 */
export function settleBlindKoPrizes(state: GameState, pool: Map<string, Card>): GameState {
  const q = state._blindKoPrizes;
  if (!q) return state;
  let s: GameState = { ...state };
  delete s._blindKoPrizes;
  const five = ([0, 1] as const).map(i => blindKoHandIsFive(state, i));
  const owed: [number, number] = [0, 0];
  for (const r of q) {
    if (five[r.ownerIdx]) { s = addLog(s, blindKoNoteText(r.name), null); continue; }
    if (r.prizes <= 0) continue;
    owed[r.takerIdx] += r.prizes;
    s = addLog(s, `${r.name} 的持有者手牌不是 5 張 → ${s.players[r.takerIdx].name} 獲得 ${r.prizes} 張獎賞卡`, null);
  }
  s = liftEndgameForOnKoV6361(s);
  for (const i of [0, 1] as const) if (owed[i] > 0) s = liftEndgameForOnKoV6361(addPendingPrize(s, i, owed[i], pool));
  return q.some(r => r.heldVerdict) ? requestEndgameVerdictV6361(s) : s;
}
// <<< v6771-blind-ko-hold
/** ⭐v6.672 障眼法擋下獎賞時一律走這支：寫 log ＋（受害者是**戰鬥寶可夢**時）記下「這個 action 內這一方的戰鬥寶可夢昏厥不給獎賞」。
 *   消費點（奇跡之吻「對手的戰鬥寶可夢昏厥時」、KO 加碼）都是針對戰鬥寶可夢 ⇒ 備戰的九尾被擋下不可以連帶擋到別隻（複審 P2-2）。
 *   ⚠ 記號在 applyAction 最外層清除（哨兵 v6672-blind-ko-transient）。 */
export function markBlindKoNoPrize(state: GameState, note: string, ownerIdx: 0 | 1, victimWasActive: boolean): GameState {
  const s = addLog(state, note, null);
  if (!victimWasActive) return s;
  const k = ownerIdx === 0 ? 'p1' : 'p2';
  return { ...s, _blindKoNoPrize: { ...(s._blindKoNoPrize ?? {}), [k]: true } };
}
export function blindKoPrevented(state: GameState, ownerIdx: 0 | 1): boolean {
  return !!state._blindKoNoPrize?.[ownerIdx === 0 ? 'p1' : 'p2'];
}
/** 被昏厥那隻的「基本獎賞張數」（koPrizeCount）再過 障眼法；⭐v6.771 held＝先不給（prizes 0），呼叫端用 holdBlindKoPrize 記下 base 張。 */
export function victimBasePrizes(
  state: GameState, victim: CardInstance | null | undefined, victimCard: Card | undefined,
  ownerIdx: 0 | 1, pool: Map<string, Card>,
): { prizes: number; base: number; held: boolean } {
  const base = victimCard ? koPrizeCount(victimCard) : 1;
  const held = blindKoHolderEffective(state, victim, victimCard, ownerIdx, pool);
  return { prizes: held ? 0 : base, base, held };
}
// <<< v6672-blind-ko-no-prize

// >>> v6471-ko-prize-modifiers
/**
 * ⭐⭐⭐ v6.471 中央管線：KO 獎賞的「防守方側」修正 —— **算張數與寫 log 是同一份資料**。
 *
 * 站長回報：傳說的山頂讓獎賞卡少拿 1 張時，對戰紀錄寫成「『影藏』啟動」。
 *   根因：engine 主傷害 KO 分支把影藏與傳說的山頂累加進同一個 `prizeAdjust`，
 *   log 卻只看 `prizeAdjust < 0` 就一律印「影藏」（兩者疊加時還會寫成「減少 1 張」、實際少 2 張）；
 *   effects.ts 側的 koPrizesAdjusted（狙擊／指示物／多目標等 KO 路徑）則**完全不寫**這些修正的 log。
 *   ⇒ 每一個來源各自回傳 { 名稱, 張數, log }，張數由這份清單加總、log 由同一份清單印出，
 *     「算的」與「說的」從結構上不可能再分岔；新增修正來源只要加在這裡，兩條管線同時生效。
 *
 * 涵蓋（皆為卡面「受到對手的寶可夢招式的傷害而【昏厥】時」⇒ 呼叫端只在招式傷害 KO 時呼叫）：
 *   ・寶可夢道具（TOOL_PRIZE_BONUS：豪華斗篷 +1／莉莉艾的珍珠 −1）— 逐張列出道具名
 *   ・古舊能量（ACE SPEC，每場每方 1 次）
 *   ・傳說的山頂（競技場：【無】寶可夢）
 *   ・影藏（超級耿鬼ex 的特性：【惡】寶可夢被寶可夢【ex】的招式擊倒）
 *   （被 KO 者自身特性「鬆口氣」走 koVictimAbilityPrizeAdjust，自帶 log；攻擊方側加成各自有 log。）
 *
 * ⚠ 判準與 v6.470 以前**逐項相同**（只把散落各處的計算搬進來並補上正確的 log）：
 *   各項檢查用的盤面／實體由呼叫端給，engine 主分支沿用原本各自用的那一份（見 engine 呼叫點註解）。
 */
export interface KoPrizeModifier {
  /** 來源名稱（用於加總算式，例如「影藏」「傳說的山頂」「莉莉艾的珍珠」） */
  label: string;
  /** 對獎賞張數的修正量（−1／+1…） */
  delta: number;
  /** 寫進對戰紀錄的一行（古舊能量的寫法：來源（種類）：誰 → 誰的獎賞卡 ±N 張） */
  log: string;
}
export function koDefenderSidePrizeModifiers(args: {
  /** 判定影藏持有者、傳說的山頂、有效屬性用的盤面 */
  boardState: GameState;
  /** 被 KO 的場上實體（讀道具、判【無】屬性） */
  koInst: CardInstance | null | undefined;
  koCard: Card;
  /** 傳說的山頂判【無】屬性用的實體（engine 主分支沿用造成傷害前的快照；預設同 koInst） */
  typeInst?: CardInstance | null;
  /** 古舊能量讀的實體與「已用過」旗標所在的盤面（engine 主分支沿用 KO 前快照；預設同上） */
  ancientInst?: CardInstance | null;
  ancientFlagsState?: GameState;
  defenderIdx: 0 | 1;
  atkCard: Card | null | undefined;
  /** 取得獎賞的玩家名稱（log 用） */
  takerName: string;
  toolsJammed: boolean;
  pool: Map<string, Card>;
}): { mods: KoPrizeModifier[]; ancientJustUsed: boolean } {
  const { boardState, koInst, koCard, defenderIdx, atkCard, takerName, toolsJammed, pool } = args;
  const mods: KoPrizeModifier[] = [];
  const koName = koCard.name;
  const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  // ① 寶可夢道具（阻礙之塔在場時道具效果失效）
  if (!toolsJammed && koInst) {
    for (const t of getAllAttachedTools(koInst)) {
      const tool = pool.get(t.cardId);
      const fn = tool ? TOOL_PRIZE_BONUS.get(tool.name) : undefined;
      if (!tool || !fn) continue;
      const d = fn(koCard);
      if (d === 0) continue;
      mods.push({ label: tool.name, delta: d,
        log: `🔧 ${tool.name}（寶可夢道具）：${koName} 附有「${tool.name}」 → ${takerName} 獲得的獎賞卡 ${signed(d)} 張` });
    }
  }
  // ② 古舊能量（ACE SPEC）— 卡面「對戰中，自己的『古舊能量』的這個效果只生效 1 次」（per 防守方）
  let ancientJustUsed = false;
  const aInst = args.ancientInst === undefined ? koInst : args.ancientInst;
  const flags = (args.ancientFlagsState ?? boardState).ancientEnergyMinusOneUsed ?? [false, false];
  if (aInst && !flags[defenderIdx] && aInst.energyAttached.some(e => pool.get(e.cardId)?.name === '古舊能量')) {
    ancientJustUsed = true;
    mods.push({ label: '古舊能量', delta: -1,
      log: `⚡ 古舊能量（ACE SPEC）：${koName} 附有「古舊能量」 → ${takerName} 獲得的獎賞卡 -1 張（這個效果每場對戰只生效 1 次）` });
  }
  // ③ 傳說的山頂（競技場）—【無】寶可夢（化石等依場上有效屬性）
  if (legendPeakPrizeReduction(boardState, args.typeInst === undefined ? koInst : args.typeInst, koCard, defenderIdx, pool, true) < 0) {
    mods.push({ label: '傳說的山頂', delta: -1,
      log: `🏔️ 傳說的山頂（競技場）：${koName} 是【無】寶可夢，受到對手的寶可夢招式的傷害而昏厥 → ${takerName} 獲得的獎賞卡 -1 張` });
  }
  // ④ 影藏（超級耿鬼ex 的特性）—【惡】寶可夢被寶可夢【ex】的招式傷害 KO；持有者須處於有效狀態（§17.42.B）
  // ⭐v6.702 被 KO 者是不是【惡】＝場上有效屬性，輸入與傳說的山頂同一組（typeInst／boardState）
  if (isPokemonExCard(atkCard ?? undefined)
      && getEffectivePokemonTypes(boardState, defenderIdx, args.typeInst === undefined ? koInst : args.typeInst, koCard, pool).includes('Darkness')) {
    // 是否生效一律問中央 hasEffectiveKageHide（§17.42.B 持有者有效狀態）；持有者卡名只用於敘述
    if (hasEffectiveKageHide(boardState, defenderIdx, pool)) {
      const _p = boardState.players[defenderIdx];
      const holder = [_p.active, ..._p.bench].find(x => !!x && _v6196HasEffAbilByInst(boardState, defenderIdx, x, pool, '影藏'));
      const holderName = (holder && pool.get(holder.cardId)?.name) || '超級耿鬼ex';
      mods.push({ label: '影藏', delta: -1,
        log: `👻 影藏（${holderName} 的特性）：${koName} 是【惡】寶可夢，因寶可夢【ex】的招式傷害昏厥 → ${takerName} 獲得的獎賞卡 -1 張` });
    }
  }
  return { mods, ancientJustUsed };
}

/** ⭐v6.771 古舊能量「每場 1 次」用掉（唯一寫入點）。preventedName＝這次獎賞因脆弱蛻殼變 0 張 ⇒ 另寫一行說明仍算生效。 */
export function markAncientEnergyUsed(state: GameState, defenderIdx: 0 | 1, preventedName?: string): GameState {
  const f = [...(state.ancientEnergyMinusOneUsed ?? [false, false])] as [boolean, boolean];
  f[defenderIdx] = true;
  const s = { ...state, ancientEnergyMinusOneUsed: f };
  return preventedName === undefined ? s
    : addLog(s, `⚡ 古舊能量（ACE SPEC）：${preventedName} 附有「古舊能量」，視為已生效（這個效果每場對戰只生效 1 次）`, defenderIdx);
}

/**
 * ⭐v6.471：獎賞張數算式（有任何修正時才印）——每一項都標出處，疊加時也看得懂。
 *   例：「🧮 獎賞卡：基本 1 張 -1（傳說的山頂）= 0 張」
 *   ⚠ 總和低於 0 時以 0 計（卡面「減少」不會讓對手倒扣獎賞），算式後註明。
 */
export function koPrizeFormulaLog(base: number, terms: ReadonlyArray<{ label: string; delta: number }>, final: number): string | null {
  const t = terms.filter(x => x.delta !== 0);
  if (t.length === 0) return null;
  const raw = base + t.reduce((a, x) => a + x.delta, 0);
  const parts = t.map(x => `${x.delta > 0 ? '+' : '-'}${Math.abs(x.delta)}（${x.label}）`).join(' ');
  return `🧮 獎賞卡：基本 ${base} 張 ${parts} = ${final} 張` + (raw < final ? '（最少 0 張）' : '');
}
// <<< v6471-ko-prize-modifiers

// >>> v6771-attacker-ko-bonus
/**
 * ⭐⭐v6.771（站長 2026-12-27 判定第 8／⑪ 題）攻擊方側「因招式的傷害而昏厥 ⇒ 多獲得 N 張」的唯一判準
 *   （engine.resolveAttackActiveKo 與 effects.koPrizesAdjusted 都呼叫這一支；只在招式傷害昏厥時呼叫）。
 *   判斷對象＝**宣告招式當下**的攻擊方（iid／卡面由呼叫端給快照），使用招式的寶可夢同時昏厥／離場也照算。
 *   ・白蕾雅：「對手的**戰鬥**寶可夢因自己的「太晶」寶可夢…」＋1
 *   ・巴貝娜與荷蓮娜：「對手的**戰鬥**寶可夢因自己的「N的寶可夢」…」＋3
 *   ・貪婪食客：「對手的【基礎】寶可夢因這隻寶可夢…」＋1（沒有限定戰鬥場；特性是否有效以宣告招式時為準）
 */
export function attackerKoBonusPrizes(
  state: GameState, takerIdx: 0 | 1, attackerIid: string | null | undefined, attackerCard: Card | undefined,
  koInst: CardInstance, koCard: Card, victimWasActive: boolean, pool: Map<string, Card>,
): KoPrizeModifier[] {
  const out: KoPrizeModifier[] = [];
  if (!attackerCard) return out;
  const p = state.players[takerIdx];
  if (victimWasActive && p.teraKoBonusPrizeThisTurn && attackerCard.tags?.includes('太晶')) {
    out.push({ label: '白蕾雅', delta: 1, log: '「白蕾雅」效果發動：太晶寶可夢的招式讓對手的戰鬥寶可夢昏厥 +1 張獎賞卡' });
  }
  if (victimWasActive && p.bagonElenaThisTurn && attackerCard.name?.startsWith('N的')) {
    out.push({ label: '巴貝娜與荷蓮娜', delta: 3, log: '「巴貝娜與荷蓮娜」效果發動：「N 的」寶可夢的招式讓對手的戰鬥寶可夢昏厥 +3 張獎賞卡' });
  }
  if (attackerCard.abilities?.some(a => a.name === '貪婪食客') && isBasicPokemonOnField(koInst, koCard)) {
    const live = [p.active, ...p.bench].find(c => c?.iid === attackerIid);
    const effective = wasEffectiveAtDeclaration(state, takerIdx, '貪婪食客', attackerIid) ?? _v6196HasEffAbilByInst(state, takerIdx, live ?? null, pool, '貪婪食客');
    if (effective) out.push({ label: '貪婪食客', delta: 1, log: `「貪婪食客」啟動：${attackerCard.name} 的招式讓對手的【基礎】寶可夢昏厥 → ${p.name} 多獲得 1 張獎賞卡` });
  }
  return out;
}
// <<< v6771-attacker-ko-bonus

/**
 * v5.404：KO 獎賞「防守方側」調整 — effects.ts 的指示物/狙擊/手動 KO 路徑原本只用 base koPrizeCount，
 *   漏掉 engine 主傷害流程有的調整：莉莉艾的珍珠 -1 / 豪華斗篷 +1 / 古舊能量 -1(每場每方僅1次) / 影藏 -1
 *   (惡寶可夢被 ex 攻擊方 KO) / 脆弱蛻殼類歸 0。回傳調整後獎賞 + 更新 state(古舊能量 once flag)。
 *   ⭐v6.771：招式傷害昏厥時也含攻擊方側加成（白蕾雅／巴貝娜與荷蓮娜／貪婪食客，attackerKoBonusPrizes）；奇跡之吻由 miracleKissOnActiveFaint 另擲。
 *   @param koInst 被 KO 的 CardInstance（讀其道具/能量）；defenderIdx = 被 KO 那方。
 */
export function koPrizesAdjusted(
  state: GameState,
  koInst: CardInstance,
  koCard: Card | undefined,
  attackerIdx: 0 | 1,
  defenderIdx: 0 | 1,
  pool: Map<string, Card>,
  koByAttackDamage: boolean = true,  // v5.506：是否「受到招式傷害」昏厥（效果KO=false）
  damageGroupBoard?: GameState,
): { prizes: number; state: GameState; preventPrizeAll?: boolean; held?: boolean } {
  let s = state;
  if (!koCard) return { prizes: 1, state: s };
  const base = koPrizeCount(koCard);
  // v5.638：deferredPrizeBonusThisTurn（多餘花粉等「下個自己回合，此卡被昏厥時+N獎賞」）綁在「被KO的這隻
  //   instance」身上，卡面是「被【昏厥】時」→ 不論招式傷害KO 或 效果/特性KO（咒詛炸彈/深淵之瞳…）都該+N。
  //   原本只在 engine 攻擊傷害主管線 inline 加，所有走 koPrizesAdjusted 的效果/特性KO 路徑全漏（玩家回報
  //   多餘花粉被咒詛炸彈KO沒+2）。收斂到此中央函式 → 18+ 個 KO 路徑一致 +N，與 koByAttackDamage 無關。
  const deferredBonus = (koInst.deferredPrizeBonusThisTurn && koInst.deferredPrizeBonusThisTurn > 0) ? koInst.deferredPrizeBonusThisTurn : 0;
  // ⭐v6.771 招式傷害昏厥 ⇒ 攻擊方讀宣告招式當下的那一隻（可能已被反擊同時打昏）
  const atkDeclared = koByAttackDamage && attackerIdx === s.activePlayerIndex ? s._attackTimeAttacker : undefined;
  const atkRef = atkDeclared ?? s.players[attackerIdx].active ?? undefined;
  const atkCard = atkRef ? pool.get(atkRef.cardId) : undefined;
  const victimWasActive = s.players[defenderIdx].active?.iid === koInst.iid;
  let adjust = 0;
  const terms: { label: string; delta: number }[] = [];   // ⭐v6.471 算式 log 用
  // v5.506：以下獎賞調整卡面皆明寫「受到對手寶可夢招式的【傷害】而昏厥時」→ 只在傷害KO生效。
  //   效果KO（放傷害指示物：多龍巴魯托ex|幻影奇襲、咒詛炸彈、悄聲加害 等 attack-effect；
  //   或深淵之瞳式效果昏厥）koByAttackDamage=false → 一律不套。
  //   v5.728：脆弱蛻殼（PASSIVE_PREVENT_PRIZE→0）也移入此 gate — 卡面「受到對手寶可夢【ex】招式
  //   的『傷害』而昏厥，對手也無法獲得獎賞卡」確認限傷害KO（Wilson 裁定）；效果KO（幻影奇襲放指示物
  //   等）不觸發歸0，對手正常拿獎賞（修正先前放在 koByAttackDamage 外、效果KO 也誤歸0 的 bug）。
  if (koByAttackDamage) {
    // 脆弱蛻殼（脫殼忍者）等 PASSIVE_PREVENT_PRIZE → 0 張
    for (const ab of (koCard.abilities ?? [])) {
      // ⭐v6.260：位置依實際（備戰被狙擊 KO 時傳 'bench'，黏著束縛等 bench 限定消除才判得準）；
      //   純粹是「特性此刻是否被消除」的判定位置，不是卡面發動條件（脆弱蛻殼卡面無「在戰鬥場」）。
      const _ppLoc: 'active' | 'bench' = s.players[defenderIdx].bench.some(x => x.iid === koInst.iid) ? 'bench' : 'active';
      if (!isAbilityHolderEffective(s, koInst, koCard, (1 - attackerIdx) as 0 | 1, ab.name, _ppLoc, pool)) continue; // v5.655 被KO者特性被暗夜羽擊/初始化等壓制→脆弱蛻殼失效
      const fnPP = PASSIVE_PREVENT_PRIZE.get(ab.name);
      if (fnPP && atkCard && fnPP(atkCard)) {
        // ⭐v6.471：補 log（與 engine 主傷害 KO 分支同一句；原本這條路徑靜默歸 0）
        s = addLog(s, `「${ab.name}」啟動：${koCard.name} 因 ${atkCard.name} 的招式昏厥，但對手無法獲得獎賞卡`, null);
        // ⭐v6.771（站長 2026-12-27 判定第 ⑦ 題，推翻 2026-10-04；官方 Q&A 影藏 × 古舊能量「視為生效」）：獎賞變 0 張時古舊能量也算用掉
        if (koDefenderSidePrizeModifiers({ boardState: damageGroupBoard ?? s, ancientFlagsState: s, koInst, koCard, defenderIdx, atkCard,
          takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool }).ancientJustUsed) s = markAncientEnergyUsed(s, defenderIdx, koCard.name);
        // ⭐v6.493（稽核 B6）：帶出「對手無法獲得獎賞卡」⇒ 呼叫端的奇跡之吻照擲但不加獎賞（與 engine 主傷害分支一致）
        return { prizes: 0, state: s, preventPrizeAll: true };
      }
    }
    // ⭐v6.471：道具／古舊能量／傳說的山頂／影藏 收斂到中央 koDefenderSidePrizeModifiers（張數與 log 同一份資料）。
    //   順序與 v6.470 相同：道具 → 古舊能量 → 傳說的山頂 → 鬆口氣（被 KO 者自身特性）→ 影藏。
    const _mods = koDefenderSidePrizeModifiers({
      boardState: damageGroupBoard ?? s, ancientFlagsState: s, koInst, koCard, defenderIdx, atkCard,
      takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool,
    });
    if (_mods.ancientJustUsed) s = markAncientEnergyUsed(s, defenderIdx);
    for (const m of _mods.mods) { adjust += m.delta; terms.push(m); }
    // ⭐⭐⭐ v6.259 中央收斂：「被 KO 時**修改獎賞卡張數**」的被 KO 者自身特性
    //   （願增猿ex｜鬆口氣）—— 見 PASSIVE_KO_PRIZE_ADJUST 的註解。
    const _v6259 = koVictimAbilityPrizeAdjust(s, koInst, koCard, defenderIdx, pool, true);
    adjust += _v6259.adjust;
    if (_v6259.adjust !== 0) terms.push({ label: _v6259.names.join('、'), delta: _v6259.adjust });
    for (const m of _mods.mods) s = addLog(s, m.log, defenderIdx);
    for (const _line of _v6259.logs) s = addLog(s, _line, defenderIdx);
  }
  if (deferredBonus > 0) terms.push({ label: '多餘花粉', delta: deferredBonus });
  if (koByAttackDamage) for (const m of attackerKoBonusPrizes(s, attackerIdx, atkRef?.iid, atkCard, koInst, koCard, victimWasActive, pool)) {
    adjust += m.delta; terms.push(m);
    s = addLog(s, m.log, attackerIdx);
  }
  const _prizes = Math.max(0, base + adjust + deferredBonus);
  const _formula = koPrizeFormulaLog(base, terms, _prizes);
  if (_formula) s = addLog(s, _formula, null);
  // >>> v6672-blind-ko-adjusted
  // ⭐v6.771 障眼法：張數照算（古舊能量也照樣用掉，第 ⑦ 題），獎賞先暫緩。呼叫端都在移除受害者之前呼叫。
  if (blindKoHolderEffective(state, koInst, koCard, defenderIdx, pool)) {
    return { prizes: 0, held: true, state: holdBlindKoPrize(s, defenderIdx, _prizes, state.players[defenderIdx]?.active?.iid === koInst.iid, koCard.name) };
  }
  // <<< v6672-blind-ko-adjusted
  return { prizes: _prizes, state: s };
}

/**
 * 計算 CardInstance 的有效 HP（含道具 HP 加成 + 場地卡影響，與 engine.getEffectiveHP 對齊）。
 * v2.92：加 `state` 參數以套用場地效果（例：引力山岳 Stage2 -30）。
 * 現有 caller 都在 regPost / regR 內部，都持有 state；傳入即可。
 */
function effectiveHPInline(
  inst: CardInstance,
  pool: Map<string, Card>,
  state?: GameState,
): number {
  // v5.677 收斂：直接委派 engine.getEffectiveHP（單一有效 HP 來源），消除與其漂移。
  //   原本地實作鏡射了大部分 HP hook，卻漏掉 engine 版的三項：
  //     ① inst.fossilOnField → 永遠 60（化石上場不吃任何加成）
  //     ② isToolsJammed（阻礙之塔）→ 停用道具 HP 加成
  //     ③ 怪顎龍｜暴龍根性（附特殊能量 +150）
  //   → 效果KO/markFaintByEffect/狙擊 等 ~18 處 HP 判定對這些卡誤算
  //     （例：效果昏厥打不死「附特殊能量的怪顎龍」、化石被高估/低估）。
  //   委派後與 UI 顯示、引擎 KO sweep 完全一致，且日後新增 HP hook 只需改 engine 一處。
  return getEffectiveHP(inst, pool, state);
}

// v5.484：效果昏厥中央 helper — 將寶可夢 damage 設為「有效 maxHP」(含道具/特殊能量/場地 HP 加成)，
//   交給引擎 KO sweep 結算。所有「直接使昏厥」效果(非傷害,如怦怦炸彈/斧擊衝撞/大蛇吐息/嗡嗡榍石/
//   高速破壞自損)的 in-place faint 都該用它，避免用 base card.hp → 對手附「竹蘭的力量負重」(+70HP)
//   等道具時 damage 不足而打不死。
export function markFaintByEffect(
  inst: CardInstance,
  pool: Map<string, Card>,
  state?: GameState,
  reason?: string,
): CardInstance {
  // v6.037：帶上來源名稱（招式／特性名）。實際的棄牌／獎賞／game-over 結算都在
  //   sanityKOSweep（每個 action 結束雙邊掃），這裡只負責「標記 + 說明它為什麼死」。
  //   沒帶 reason 時行為完全不變。
  return {
    ...inst,
    damage: effectiveHPInline(inst, pool, state),
    _faintByEffect: true,
    ...(reason ? { _faintReason: reason } : {}),
  };
}

/**
 * 對指定方的「所有備戰寶可夢」施加固定 amount 傷害（bench 不計算弱點/抵抗力）。
 * KO 判定 + 棄牌遷移 + pendingPrizes 累計都在這裡處理。
 * 僅在擊倒的情況下寫 log；非 KO 僅回傳新 state 由 caller 寫總結 log。
 *
 * 注意：bench 被 KO 不會 set pendingSelection；攻擊方累計取獎後照流程進行。
 */
/**
 * v5.293: 對 bench victim 套用「招式傷害特性減傷」(active 也走 engine.ts 的對應 pipeline).
 *
 * PTCG 規則:
 *   - 弱點 / 抵抗力: 只對戰鬥場寶可夢生效 (此 helper 不處理, bench 不算)
 *   - 特性減傷: 按卡面條件無位置限制者, active + bench 都觸發
 *   - 道具減傷: 同樣按卡面
 *
 * 涵蓋:
 *   self-only PASSIVE_DAMAGE_REDUCE (鑽石膜/堅硬身軀/密林之軀/堅硬甲殼/堅堅之軀/
 *     泥巴膜/毛皮大衣/柔軟羊毛/爆炸頭防守 等)
 *   self-only 條件式 PASSIVE_DAMAGE_REDUCE_COND (雷吉洛克 岩石盔甲)
 *   field-wide:
 *     - 大吾的小碎鑽|岩石宮殿 (-30 對「大吾的」)
 *     - 青銅鐘|守護之鐘 (-10 對所有自方)
 *     - 齒輪怪|齒輪塗層 (-20 對附鋼能量)
 *     - 爆炸頭水牛|捲牆 (-60 對【無】基礎; ≥2 隻爆炸頭水牛 active+bench 計入)
 *     - 冰雪巨龍|凍原堡壘 (-50 對附水能量)
 *   stadium:
 *     - 全金屬實驗室 (-30 對【鋼】)
 *     - 石之洞窟 (-30 對「大吾的」)
 *
 * 位置限定 (卡面「只要這隻寶可夢在戰鬥場上」):
 *   - 火炎獅|威嚇之牙 —— ⚠ v6.207 以前這行註解寫「不涵蓋」，**但程式其實有涵蓋**
 *     （備戰被狙擊照樣 -30，實測 100→70）。v6.208 改由中央
 *     `passiveReduceAppliesAtLocation` 擋掉，註解與程式現在一致。
 *   - 灰塵山|垃圾洩氣 —— 是 field-wide 區塊（下方 dustyMountainReduce）自己判位置，不走本迴圈。
 */
// v5.599 受招式傷害「擲幣免傷」中央收斂（變隱龍 躲藏高手 / 吉雉雞 腎上腺費洛蒙 PASSIVE_COIN_AVOID）。
//   原本只在 engine.ts 主管線(active 一般攻擊,~4604)消費 → 走中央 dealAttackDamageToTarget / snipe-multi /
//   分身連打,或在備戰被狙擊時,全漏(完全不擲幣)。位置無關(active+bench);正面 → 回 avoided 讓呼叫端把該目標
//   傷害歸 0(連帶 on-damaged/KO 自然跳過,因都 gate >0)。dIdx 擲幣不誤觸重試徽章(flipCoinsWithLog aIdx gate)。
function applyDefenderCoinAvoid(
  state: GameState,
  victim: CardInstance,
  victimCard: Card | undefined,
  defenderIdx: 0 | 1,
  baseDamage: number,
  pool: Map<string, Card>,
): { avoided: boolean; state: GameState } {
  if (baseDamage <= 0 || !victimCard || !victimCard.abilities) return { avoided: false, state };
  // inline isColorlessAbilityBlocked（engine.ts 未 export,避免循環依賴；同 _applyBenchAbilityReduce 做法）
  if (victimCard.pokemonType === 'Colorless' && state.activeStadium) {
    const sdCard = pool.get(state.activeStadium.cardId);
    if (sdCard && ROCKET_WATCHTOWER_STADIUMS.has(sdCard.name)) return { avoided: false, state };
  }
  const defender = state.players[defenderIdx];
  const isActive = defender.active?.iid === victim.iid;
  const inPlay = isActive ? defender.active! : defender.bench.find(c => c.iid === victim.iid);
  if (!inPlay) return { avoided: false, state };
  const loc: 'active' | 'bench' = isActive ? 'active' : 'bench';
  let s = state;
  for (const ab of victimCard.abilities) {
    if (!isAbilityHolderEffective(s, inPlay, victimCard, defenderIdx, ab.name, loc, pool)) continue;
    const coinFn = PASSIVE_COIN_AVOID.get(ab.name);
    if (!coinFn) continue;
    if (!coinFn(inPlay, victimCard, pool)) continue;
    const r = flipCoinsWithLog(s, 1, `${victimCard.name}｜${ab.name}`, defenderIdx);
    s = addLog(r.state, `${victimCard.name}｜${ab.name}：${r.heads ? '正面 → 免疫此招式傷害！' : '反面 → 受傷害'}`, defenderIdx);
    if (r.heads) return { avoided: true, state: s };
  }
  return { avoided: false, state: s };
}

// v5.818：從備戰寶可夢實例移除指定 iid 的道具(供防具道具果實觸發後丟棄)。
function _stripBenchTool(inst: CardInstance, iid: string): CardInstance {
  if (inst.toolAttached?.iid === iid) return { ...inst, toolAttached: undefined };
  if (inst.extraTools?.some(t => t.iid === iid)) return { ...inst, extraTools: inst.extraTools.filter(t => t.iid !== iid) };
  return inst;
}
function _applyBenchAbilityReduce(
  state: GameState,
  victim: CardInstance,
  victimCard: Card,
  defenderIdx: 0 | 1,
  attackerIdx: 0 | 1,  // v5.294: 取 attacker active 推 attackerCard (供 BY_ATTACKER 用)
  pool: Map<string, Card>,
  baseDamage: number,
): { amount: number; logs: string[]; toolToDiscard: CardInstance | null } {
  let dmg = baseDamage;
  const logs: string[] = [];
  let toolToDiscard: CardInstance | null = null;
  const _ownAttack = defenderIdx === attackerIdx;   // ⭐v6.771 自己的招式：寫明「對手的」的減傷一律不生效
  // v5.815：玩家層級「下個對手回合」型減傷也要套到備戰寶可夢(active 由 applyDefenderReductionsBlockA 處理)。
  //   鐵之防禦強化(metalShieldThisTurn：自己所有【鋼】寶可夢 -30×張數)、
  //   阿蜜的目光(flatDamageReduceThisTurn：自己所有寶可夢含新上場 -N，無屬性限制)。
  //   先前 bench 路徑漏這兩個玩家層級旗標 → 備戰寶可夢被打沒減傷(玩家回報)。
  {
    const _defP = state.players[defenderIdx];
    if (!_ownAttack && dmg > 0 && _defP.metalShieldThisTurn && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702
      const _amt = 30 * (_defP.metalShieldThisTurn ?? 0);
      const _b = dmg; dmg = Math.max(0, dmg - _amt);
      if (_b > dmg) logs.push(`鐵之防禦強化 -${_b - dmg}`);
    }
    if (!_ownAttack && dmg > 0 && _defP.flatDamageReduceThisTurn && _defP.flatDamageReduceThisTurn > 0) {
      const _b = dmg; dmg = Math.max(0, dmg - _defP.flatDamageReduceThisTurn);
      if (_b > dmg) logs.push(`阿蜜的目光 -${_b - dmg}`);
    }
    // v5.816：跨回合「這隻本回合受招式傷害 +N」debuff(takeExtraDamageThisTurn)也套到備戰。
    //   active 由 engine block A 處理;bench 先前漏 → 帶此旗標者撤退到備戰被狙擊不 +N(泥巴魚/獒教父/超音波幼蟲)。
    //   位置鏡射 block A:在 metalShield/阿蜜(reduce) 後、下方 PASSIVE 減傷前。
    if (dmg > 0 && victim.takeExtraDamageThisTurn && victim.takeExtraDamageThisTurn > 0) {
      const _b = dmg; dmg = dmg + victim.takeExtraDamageThisTurn;
      logs.push(`受招式傷害 +${victim.takeExtraDamageThisTurn}（${_b}→${dmg}）`);
    }
  }
  const defender = state.players[defenderIdx];
  // v5.294: 取攻擊方 active 推 attackerCard, 供屬性條件減傷判定 (厚脂肪等)
  const attackerActive = state.players[attackerIdx].active;
  const attackerCard = attackerActive ? pool.get(attackerActive.cardId) : undefined;

  // local inline isColorlessAbilityBlocked (engine.ts 內未 export, 為避免循環依賴 inline)
  const _colorlessBlocked = (card: Card | undefined): boolean => {
    if (!card || card.pokemonType !== 'Colorless') return false;
    const sd = state.activeStadium;
    if (!sd) return false;
    const sdCard = pool.get(sd.cardId);
    if (!sdCard) return false;
    return ROCKET_WATCHTOWER_STADIUMS.has(sdCard.name);
  };

  // === self-only PASSIVE_DAMAGE_REDUCE + COND ===
  if (dmg > 0 && victimCard.abilities && !_colorlessBlocked(victimCard)) {
    const _vloc: 'active' | 'bench' = defender.active?.iid === victim.iid ? 'active' : 'bench';
    for (const ab of victimCard.abilities) {
      // v5.471：holder 特性被鐵荊棘ex 初始化/暗夜羽擊/黏著束縛等消除 → 跳過此減傷特性
      if (!isAbilityHolderEffective(state, victim, victimCard, defenderIdx, ab.name, _vloc, pool)) continue;
      // ⭐⭐⭐ v6.208：卡面「只要這隻寶可夢**在戰鬥場上**」型的被動減傷（火炎獅｜威嚇之牙）
      //   在備戰被狙擊時**不該**減傷。走中央 passiveReduceAppliesAtLocation（與 engine 戰鬥位
      //   管線、化石那份手刻 -30 同一份宣告），禁止在這裡自寫 location 判斷。
      if (!passiveReduceAppliesAtLocation(ab.name, _vloc)) continue;
      if (_ownAttack && !OWN_ATTACK_COVERED_ABILITIES.has(ab.name)) continue;   // ⭐v6.771
      const reduceN = PASSIVE_DAMAGE_REDUCE.get(ab.name);
      if (reduceN) {
        const before = dmg;
        dmg = Math.max(0, dmg - reduceN);
        if (before > dmg) logs.push(`${ab.name} -${before - dmg}`);
      }
      const condFn = PASSIVE_DAMAGE_REDUCE_COND.get(ab.name);
      if (condFn) {
        const r = condFn(victim, victimCard);
        if (r > 0) {
          const before = dmg;
          dmg = Math.max(0, dmg - r);
          if (before > dmg) logs.push(`${ab.name} -${before - dmg}`);
        }
      }
      // v5.294: 依攻擊者屬性條件減傷 (厚脂肪等)
      const atkFn = PASSIVE_DAMAGE_REDUCE_BY_ATTACKER.get(ab.name);
      if (atkFn) {
        const r = atkFn(victim, victimCard, attackerCard,
          getAttackerEffectiveTypes(state, attackerIdx, attackerActive, attackerCard, pool));   // ⭐v6.702 攻擊方場上有效屬性
        if (r > 0) {
          const before = dmg;
          dmg = Math.max(0, dmg - r);
          if (before > dmg) logs.push(`${ab.name} -${before - dmg}`);
        }
      }
    }
  }
  // ⭐v6.771：以下（岩石宮殿、守護之鐘、齒輪塗層、競技場、道具…）卡面都寫「對手的」⇒ 自己的招式到此為止（手冊 B-09）。
  if (_ownAttack) return { amount: dmg, logs, toolToDiscard };
  // === field-wide: 大吾的小碎鑽|岩石宮殿 ===
  if (dmg > 0) {
    const r = steelixPalaceReduce(state, defenderIdx, victimCard, pool);
    if (r > 0) {
      const before = dmg;
      dmg = Math.max(0, dmg - r);
      if (before > dmg) logs.push(`岩石宮殿 -${before - dmg}`);
    }
  }
  // === field-wide: 青銅鐘|守護之鐘 ===
  if (dmg > 0) {
    const r = bronzongShelterReduce(state, defenderIdx, pool);
    if (r > 0) {
      const before = dmg;
      dmg = Math.max(0, dmg - r);
      if (before > dmg) logs.push(`守護之鐘 -${before - dmg}`);
    }
  }
  // === field-wide: 陳舊的盾甲化石|盾之守護（v6.206 新實裝）===
  //   卡面：「只要這隻寶可夢在**戰鬥場上**，自己的所有寶可夢受到對手的寶可夢招式的傷害「-10」點。」
  //   ⚠ 條件是「在戰鬥場上」（不是青銅鐘｜守護之鐘 的「在場上」）⇒ helper 只認 active。
  //     但受惠對象是「自己的**所有**寶可夢」⇒ 備戰這條管線也要接。
  if (dmg > 0) {
    const r = shieldFossilGuardReduce(state, defenderIdx, pool);
    if (r > 0) {
      const before = dmg;
      dmg = Math.max(0, dmg - r);
      if (before > dmg) logs.push(`盾之守護 -${before - dmg}`);
    }
  }
  // === field-wide: 齒輪怪|齒輪塗層 ===
  if (dmg > 0) {
    const r = gearCoatingReduce(state, defenderIdx, victim, pool);
    if (r > 0) {
      const before = dmg;
      dmg = Math.max(0, dmg - r);
      if (before > dmg) logs.push(`齒輪塗層 -${before - dmg}`);
    }
  }
  // === field-wide: 爆炸頭水牛|捲牆 (≥2 隻爆炸頭水牛[依卡名] + 【無】基礎) — v5.614 共用 curlWallReduce ===
  if (dmg > 0) {
    const _cw = curlWallReduce(state, defenderIdx, victimCard, pool, victim);
    if (_cw > 0) {
      const before = dmg;
      dmg = Math.max(0, dmg - _cw);
      if (before > dmg) logs.push(`爆炸頭水牛 捲牆 -${before - dmg}`);
    }
  }
  // === field-wide: 冰雪巨龍|凍原堡壘 (victim 附水能量) ===
  if (dmg > 0) {
    const defAll: CardInstance[] = [
      ...(defender.active ? [defender.active] : []),
      ...defender.bench,
    ];
    // ⭐ v6.196：冰雪巨龍 stage=Stage2 進化 ⇒ 熔岩洞應消除凍原堡壘（原本無 gate）。
    // ⭐⭐v6375-as-of-declaration：live 這一半**一字不動**（含卡名條件），只把結果交給
    //   中央述詞補上「宣告當時生效、被這一招打到昏厥離場」的持有者。
    //   病灶實測（BASE）：冰雪巨龍在戰鬥位被 三首惡龍ex｜黑曜石 打死 ⇒ 後段備戰那 130 點
    //   完全不減（應為 80）。⚠ 卡面明文「這個特性的效果不會重複」⇒ 仍然是固定 -50。
    const _liveFrostIids: string[] = [];
    for (const c of defAll) {
      if (pool.get(c.cardId)?.name === '冰雪巨龍' && _v6196HasEffAbilByInst(state, defenderIdx, c, pool, '凍原堡壘')) _liveFrostIids.push(c.iid);
    }
    const hasFrost = asOfDeclarationHolderIids(state, defenderIdx, '凍原堡壘', _liveFrostIids).length > 0;
    if (hasFrost) {
      // ⭐v6.398 收斂（Rule 38）：原本這裡與 engine.ts 主管線各寫一份「附有【水】能量卡」判準，
      //   兩份都不是 host-aware（漏新衝天附於【2階進化】=全屬性、稜鏡附於【基礎】=全屬性）⇒ 都改走中央。
      const hasWaterE = hostHasEnergyType(victim, 'Water', pool);
      if (hasWaterE) {
        const before = dmg;
        dmg = Math.max(0, dmg - 50);
        if (before > dmg) logs.push(`凍原堡壘 -${before - dmg}`);
      }
    }
  }
  // === stadium: 全金屬實驗室 (-30 對【鋼】) ===
  if (dmg > 0) {
    const sd = state.activeStadium ? pool.get(state.activeStadium.cardId) : null;
    if (sd?.name === '全金屬實驗室' && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702
      const before = dmg;
      dmg = Math.max(0, dmg - 30);
      if (before > dmg) logs.push(`全金屬實驗室 -${before - dmg}`);
    }
    // === stadium: 石之洞窟 (-30 對「大吾的」) ===
    if (sd?.name === '石之洞窟' && victimCard.name.startsWith('大吾的')) {
      const before = dmg;
      dmg = Math.max(0, dmg - 30);
      if (before > dmg) logs.push(`石之洞窟 -${before - dmg}`);
    }
  }
  // v5.817：灰塵山|垃圾洩氣(場上有灰塵山 + 攻擊者戰鬥場附寶可夢道具 → 受傷 -20，field-wide)
  //   也套到備戰。block A(active)已處理;bench 先前漏(非 victim 自身特性，PASSIVE map 抓不到)。
  if (dmg > 0) {
    const _dp = state.players[defenderIdx];
    // ⭐ v6.196：灰塵山 stage=Stage1 進化 ⇒ 熔岩洞應消除垃圾洩氣（原本無 gate）。
    // ⭐⭐v6375-as-of-declaration：同 凍原堡壘 —— live 這一半一字不動，只補「宣告當時」。
    //   病灶實測（BASE）：灰塵山在戰鬥位被同一招打死 ⇒ 備戰那 130 點不減（應為 110）。
    //   ⚠ 判的是**攻擊方**身上有沒有道具（下方 _atkTools），與持有者條件無關，不動。
    const _liveGarbageIids: string[] = [];
    for (const cc of [...(_dp.active ? [_dp.active] : []), ..._dp.bench]) {
      if (pool.get(cc.cardId)?.name === '灰塵山' && _v6196HasEffAbilByInst(state, defenderIdx, cc, pool, '垃圾洩氣')) _liveGarbageIids.push(cc.iid);
    }
    const _hasGarbage = asOfDeclarationHolderIids(state, defenderIdx, '垃圾洩氣', _liveGarbageIids).length > 0;
    const _atkAct = state.players[attackerIdx].active;
    if (_hasGarbage && _atkAct) {
      const _atkTools = getAllAttachedTools(_atkAct);
      const _tc = _atkTools.length > 0 ? pool.get(_atkTools[0].cardId) : undefined;
      if (_tc?.subtype === 'PokemonTool') {
        // ⭐v6.527：攻擊方不受對手特性效果影響（化隱／光之翼）⇒ 不減（中央述詞，與 engine 戰鬥位那一段同一支）
        const _why = passiveReduceBlockedByAttackerImmunity(state, defenderIdx as 0 | 1, '垃圾洩氣', _atkAct, pool);
        if (_why) logs.push(`「垃圾洩氣」的減傷對 ${pool.get(_atkAct.cardId)?.name ?? '攻擊方'} 無效（${_why}）`);   // 與 engine 同一句（Fable P3-2）
        else {
          const _b = dmg; dmg = Math.max(0, dmg - 20);
          if (_b > dmg) logs.push(`垃圾洩氣 -${_b - dmg}`);
        }
      }
    }
  }
  // v5.818：防具道具減傷也套到備戰(鏡射 block A;active 已由 applyDefenderReductionsBlockA 處理)。
  //   TOOL_DEFENSE_REDUCE_BY_TYPE(果實:對特定屬性攻擊者 -N,discardOnTrigger→回傳 toolToDiscard 由 caller 丟棄;
  //   渾厚鱗片:holderTypes【龍】不丟棄)、TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY(神聖護符:對手有特性 -30 不丟棄)。
  //   卡面皆「附有這張卡的寶可夢…受到傷害」=holder-based,備戰適用。阻礙之塔(isToolsJammed)失效。
  if (dmg > 0 && !isToolsJammed(state, pool)) {
    const _atkInst = state.players[attackerIdx].active;
    const _atkCardT = _atkInst ? pool.get(_atkInst.cardId) : undefined;
    if (_atkCardT) {
      for (const t of getAllAttachedTools(victim)) {
        const defTool = pool.get(t.cardId);
        if (!defTool) continue;
        const defense = TOOL_DEFENSE_REDUCE_BY_TYPE.get(defTool.name);
        // >>> v6402-tool-defense-by-type-bench
        // ⭐v6.402：觸發判準（攻擊方屬性 ＋ holder 屬性）收斂到中央 toolDefenseByTypeApplies，
        //   與 engine 主管線共用**同一份**（v6.207 時是兩份逐字重複的實作 ⇒ Rule 38）。
        if (defense && dmg > 0
            && toolDefenseByTypeApplies(state, defense, attackerIdx, _atkInst, _atkCardT,
                                        defenderIdx, victim, victimCard, pool)) {
          const _b = dmg; dmg = Math.max(0, dmg - defense.amount);
          if (_b > dmg) logs.push(`${defTool.name} -${_b - dmg}`);
          if (defense.discardOnTrigger) toolToDiscard = t;
        }
        // <<< v6402-tool-defense-by-type-bench
        const abilFn = TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY.get(defTool.name);
        // v6.049：卡面「受到對手的**擁有特性的**寶可夢招式的傷害-30」→ 特性被消除就不該減。
        //   ⚠這是狙擊/備戰路徑，與 engine 主管線是兩份獨立實作，兩邊都要判（漏一邊就會漂移）。
        const _atkHasAbilityT = hasAnyEffectiveAbility(state, _atkInst, _atkCardT, attackerIdx, 'active', pool);
        if (abilFn && dmg > 0 && _atkHasAbilityT) {
          const reduce = abilFn(_atkCardT);
          if (reduce > 0) { const _b = dmg; dmg = Math.max(0, dmg - reduce); if (_b > dmg) logs.push(`${defTool.name} -${_b - dmg}`); }
        }
        // v6.072：依攻擊方**卡片**的減傷（訂製背心）— 無「攻擊方須有特性」前置，判準在 callback。
        const cardFn = TOOL_DEFENSE_REDUCE_BY_ATTACKER_CARD.get(defTool.name);
        if (cardFn && dmg > 0) {
          const reduce = cardFn(_atkCardT, victimCard);
          if (reduce > 0) { const _b = dmg; dmg = Math.max(0, dmg - reduce); if (_b > dmg) logs.push(`${defTool.name} -${_b - dmg}`); }
        }
      }
    }
  }
  return { amount: dmg, logs, toolToDiscard };
}

// >>> v6771-own-attack-damage
/**
 * ⭐v6.771（站長 2026-12-27 判定第 5、⑨ 題）：卡面寫「受到招式的傷害」、**沒有「對手的」**的特性
 *   ⇒ 自己的招式打到自己的寶可夢時一樣生效（Q[187] 太晶、Q[224] 猴技、Q[642] 輕飄躲避；寫明「對手的」的不生效＝Q[225] 浪之幕、手冊 B-09）。
 *   名單由 scripts/test-v6771-b-attacks.mjs 逐字對卡面，漏登記或多登記都會紅。
 */
export const OWN_ATTACK_COVERED_ABILITIES: ReadonlySet<string> = new Set<string>([
  // 減傷
  '鑽石膜', '堅硬甲殼', '密林之軀', '柔軟羊毛', '堅堅之軀', '堅硬身軀', '泥巴膜', '毛皮大衣', '爆炸頭防守', '岩石盔甲',
  // 擲幣免傷
  '順滑大衣', '躲藏高手', '腎上腺費洛蒙',
  // 防止昏厥
  '不朽身軀', '堅忍之軀', '結實', '勤奮之心',
]);

/**
 * ⭐v6.771「自己的招式讓自己的寶可夢受到 N 點傷害」的**唯一入口**（對手側是 dealAttackDamageToOppTargets）。
 *   ・戰鬥場 ⇒ dealSelfDamage（要算弱點・抵抗力，Q[41]）。
 *   ・備戰區 ⇒ 不計弱點・抵抗力；太晶免傷 → 擲幣免傷 → 減傷 → 擲幣免傷（躲藏高手型）→ 防止昏厥 → 昏厥由對手取獎。
 *   ・卡面「各受到」＝同時 ⇒ 減傷、HP 都看這一批開始時的盤面；中途有人取完獎賞時收回終局，勝負交中央重判（同對手側）。
 */
export function dealAttackDamageToOwnPokemon(
  state: GameState, aIdx: 0 | 1, iids: readonly string[], amount: number, pool: Map<string, Card>, label: string,
  opts?: { logHits?: boolean },
): GameState {
  if (amount <= 0 || iids.length === 0) return state;
  const board = state;
  const hitSet = new Set(iids);
  let s = state;
  if (s.players[aIdx].active && hitSet.has(s.players[aIdx].active!.iid)) s = dealSelfDamage(s, aIdx, amount, pool, label);
  const hitNames: string[] = [];
  const teraNames: string[] = [];
  const reduceLogs: string[] = [];
  const blindHeld: { name: string; prizes: number }[] = [];   // 障眼法暫緩（全部打完後一次記）
  const koNames: string[] = [];
  const koCards: (Card | undefined)[] = [];
  let morePrizes = 0;
  for (const c of board.players[aIdx].bench) {
    if (!hitSet.has(c.iid)) continue;
    const card = pool.get(c.cardId);
    if (!card) continue;
    if (card.tags?.includes('太晶')) { teraNames.push(card.name); continue; }   // 太晶規則沒有「對手的」
    const coin = passiveCoinImmunity(s, aIdx, c, card, pool, aIdx);
    s = coin.state;
    if (coin.immune) continue;
    const r = _applyBenchAbilityReduce(board, c, card, aIdx, aIdx, pool, amount);
    if (r.logs.length > 0) reduceLogs.push(`${card.name}：${r.logs.join('、')}`);
    if (r.amount <= 0) continue;
    const avoid = applyDefenderCoinAvoid(s, c, card, aIdx, r.amount, pool);
    s = avoid.state;
    if (avoid.avoided) continue;
    hitNames.push(card.name);
    const hp = effectiveHPInline(c, pool, board);
    const newDmg = c.damage + r.amount;
    if (hp > 0 && newDmg >= hp) {
      const pk = applyPreventKo(s, c, card, aIdx, false, r.amount, pool,
        { kind: 'attack-damage', order: 'ability', hp, toolsJammed: false, ownAttack: true });
      s = pk.state;
      if (pk.prevented) continue;
      const isk = resolveInfiniteShadowKo({ ...c, damage: newDmg }, pool, false, board, aIdx, 'bench');   // 無限之影寫「對手的」⇒ 不觸發
      const vp = victimBasePrizes(board, c, card, aIdx, pool);
      morePrizes += vp.prizes;
      if (vp.held) blindHeld.push({ name: card.name, prizes: vp.base });   // ⭐v6.672 障眼法／v6.771 暫緩
      koNames.push(card.name);
      koCards.push(card);
      s = updatePlayer(s, aIdx, p => ({ ...p, bench: p.bench.filter(b => b.iid !== c.iid), discard: [...p.discard, ...isk.toDiscard] }));
    } else {
      s = updatePlayer(s, aIdx, p => ({
        ...p, bench: p.bench.map(b => b.iid === c.iid ? withAttackDamageTaken(b, c.damage, newDmg, 'attack-damage') : b),
      }));
    }
  }
  if (opts?.logHits && hitNames.length > 0) s = addLog(s, `${label}：對 ${hitNames.join('、')} 造成 ${amount} 傷害`, aIdx);
  if (reduceLogs.length > 0) s = addLog(s, `${label} 特性減傷：${reduceLogs.join('；')}`, aIdx);
  if (teraNames.length > 0) s = addLog(s, `${label}：${teraNames.join('、')} 為太晶寶可夢，在備戰位免疫招式傷害`, null);
  for (const h of blindHeld) s = holdBlindKoPrize(s, aIdx, h.prizes, false, h.name);
  if (koNames.length > 0) {
    // ⭐v6421-ko-prize-taker：獎賞歸被打倒那一方的對手
    s = addLog(s, `${label}：${koNames.join('、')} 昏厥，${s.players[koPrizeTaker(aIdx)].name} 額外取得 ${morePrizes} 張獎賞卡`, null);
    s = addPendingPrize(s, koPrizeTaker(aIdx), morePrizes, pool);
    for (const card of koCards) s = recordOppKO(s, aIdx, card, 'attack');
    if (s.phase === 'game-over' && state.phase !== 'game-over') s = liftEndgameForOnKoV6361(s);
  }
  return s;
}
// <<< v6771-own-attack-damage

// >>> v6421-ko-prize-taker
/**
 * ⭐⭐⭐v6.421：寶可夢昏厥時，由**它的主人的對手**取獎賞 —— 與誰使出招式無關（官方基本規則）。
 *   實測（v6.421 全卡 smoke 抓到、正式站 v6.420 一般對局可重現）：焚焰蚣｜燃燒熱浪
 *   （卡面：自己的所有備戰寶可夢也各受到30點傷害。）打倒**自己的**備戰時，log 寫
 *   「A 額外取得 1 張獎賞卡」—— 攻擊方替自己的昏厥拿獎賞，直接加速自己獲勝。
 *   原因：hitBenchAll／bench-hit 兩處都寫死 `addPendingPrize(s, attackerIdx, …)`，
 *   沒有看 KO 的是哪一方。⇒ 兩處改走這一份。
 */
function koPrizeTaker(koOwnerIdx: 0 | 1): 0 | 1 {
  return (1 - koOwnerIdx) as 0 | 1;
}
// <<< v6421-ko-prize-taker
function hitBenchAll(
  state: GameState,
  attackerIdx: 0 | 1,
  targetIdx: 0 | 1,
  amount: number,
  pool: Map<string, Card>,
  attackLabel: string,
): GameState {
  const target = state.players[targetIdx];
  if (target.bench.length === 0 || amount <= 0) return state;
  // >>> v6536-hitbenchall-opp-central
  // ⭐⭐⭐v6.536：打**對手**的所有備戰 ⇒ 整段交給中央 snipeAllOppBenchDamage
  //   （逐隻 dealAttackDamageToTarget）。原本這裡自己跑迴圈：中央閘、招致削傷、太古防壁、
  //   花之帷幔（宣告當時）、備戰減傷、門檻免疫、防昏厥、無限之影、取獎、on-KO 都手刻了一份，
  //   但**沒有受傷觸發**（備戰的拖拖蚓ex｜快掃拳返不反擊）⇒ 判準兩份、其中一份漏一層（Rule 38）。
  //   v6.413／v6.415 那幾段（招致削傷只扣一次、擲幣由中央閘唯一負責）在中央 helper 裡都有同一份。
  if (attackerIdx !== targetIdx) {
    return snipeAllOppBenchDamage(state, attackerIdx, amount, pool, attackLabel);
  }
  // <<< v6536-hitbenchall-opp-central
  // ⭐v6.771：打自己的備戰走唯一入口 dealAttackDamageToOwnPokemon。
  const s0 = addLog(state, `${attackLabel}：對自己所有備戰寶可夢各造成 ${amount} 傷害`, attackerIdx);
  return dealAttackDamageToOwnPokemon(s0, attackerIdx, target.bench.map(c => c.iid), amount, pool, attackLabel);
}

/**
 * 對指定方的備戰寶可夢挑選 count 隻，各施加 amount 傷害。
 * 透過 pendingSelection（'bench-choose' / 'opp-bench-choose'）讓玩家選擇。
 * 挑選完後由 `bench-hit-N` resolver 施加傷害 / KO 判定。
 *
 * 若備戰數量不足 count，會改為 min(備戰數, count)；為 0 則直接返回（無動作）。
 */
export function hitBenchPickPost(
  state: GameState,
  attackerIdx: 0 | 1,
  targetSide: 'self' | 'opp',
  count: number,
  amount: number,
  attackLabel: string,
): GameState {
  const targetIdx = (targetSide === 'opp' ? (1 - attackerIdx) : attackerIdx) as 0 | 1;
  const target = state.players[targetIdx];
  if (target.bench.length === 0 || amount <= 0 || count <= 0) return state;
  // v3.94：移除 v3.892 入口整段 skip — picker 仍正常開，玩家可選任何備戰目標
  //   - 玩家選非規則寶可夢：bench-hit-N resolver 內 per-target resolveBenchGuard 擋（v3.888 + v3.94 snapshot fallback）
  //   - 玩家選 ex/V 等規則寶可夢：花之帷幔擋不到 → 造成傷害（玩家應有此選擇權）
  const { minCount, maxCount } = mandatoryTargetCount(count, target.bench.length); // ⭐v6.305 中央：強制選滿
  const pickCount = maxCount;
  const pendingType: PendingSelection['type'] = targetSide === 'opp' ? 'opp-bench-choose' : 'bench-choose';
  let s = addLog(state, `${attackLabel}：選擇 ${pickCount} 隻${targetSide === 'opp' ? '對手' : '自己'}備戰寶可夢，各造成 ${amount} 傷害`, attackerIdx);
  return withPending(s, {
    type: pendingType,
    actorIdx: attackerIdx,
    sourcePlayerIdx: targetIdx,
    minCount,
    maxCount,
    effectKey: 'bench-hit-N',
    params: { amount, attackLabel, targetIdx },
  });
}

// v5.901：卡面「在對手 N 隻備戰寶可夢身上放置 M 個傷害指示物」= 招式【效果】(attack-effect)，
//   不是「受到 M 點傷害」(attack-damage)。差異：放指示物不計弱抗、化隱/對戰圓形/急凍鳥【擋】，
//   但太晶備戰【不擋】(太晶規則只免疫傷害、不免疫指示物放置，見 canApplyEffectToTarget 內 386 註)。
//   原棄世猴|幽靈打擊誤用 hitBenchPickPost(走 bench-hit-N = attack-damage)→太晶備戰被誤擋(玩家回報打不到)。
//   走中央 dealAttackDamageToTarget(kind:'attack-effect')，KO/獎賞/gate 全共用。
export function placeCountersBenchPickPost(
  state: GameState,
  attackerIdx: 0 | 1,
  targetSide: 'self' | 'opp',
  count: number,
  counters: number,
  attackLabel: string,
): GameState {
  const targetIdx = (targetSide === 'opp' ? (1 - attackerIdx) : attackerIdx) as 0 | 1;
  const target = state.players[targetIdx];
  if (target.bench.length === 0 || counters <= 0 || count <= 0) return state;
  const { minCount, maxCount } = mandatoryTargetCount(count, target.bench.length); // ⭐v6.305 中央：強制選滿
  const pickCount = maxCount;
  const pendingType: PendingSelection['type'] = targetSide === 'opp' ? 'opp-bench-choose' : 'bench-choose';
  const s = addLog(state, `${attackLabel}：選擇 ${pickCount} 隻${targetSide === 'opp' ? '對手' : '自己'}備戰寶可夢，各放置 ${counters} 個傷害指示物`, attackerIdx);
  return withPending(s, {
    type: pendingType,
    actorIdx: attackerIdx,
    sourcePlayerIdx: targetIdx,
    minCount,
    maxCount,
    effectKey: 'bench-place-counters-N',
    params: { counters, attackLabel, targetIdx },
  });
}

// 放指示物 resolver(attack-effect)：dealAttackDamageToTarget(kind:'attack-effect')自動處理
//   化隱/對戰圓形/急凍鳥 gate(擋)、太晶【不擋】、不計弱抗、KO+獎賞。目前僅 opp 目標(dealAttackDamageToTarget 打對手方)。
regR('bench-place-counters-N', (st, actorIdx, selectedIids, params, pool) => {
  const counters = Number(params?.counters ?? 0);
  const label = String(params?.attackLabel ?? '招式');
  if (counters <= 0 || selectedIids.length === 0) return st;
  let s = st;
  for (const iid of selectedIids) {
    s = dealAttackDamageToTarget(s, actorIdx, iid, counters * 10, pool, { kind: 'attack-effect', label });
  }
  return s;
});

/**
 * 通用 resolver：對 selectedIids 指到的 bench 寶可夢各施加 params.amount 傷害，
 * 處理 KO + 棄牌遷移 + pendingPrizes 累計。
 * 支援「挑自己備戰」或「挑對手備戰」（sourcePlayerIdx 決定）。
 */
regR('bench-hit-N', (st, actorIdx, selectedIids, params, pool) => {
  const amount = Number(params?.amount ?? 0);
  const label = String(params?.attackLabel ?? '招式');
  const targetIdx = ((params?.targetIdx ?? (1 - actorIdx)) as 0 | 1);
  if (amount <= 0 || selectedIids.length === 0) return st;
  // v3.894：bench-hit-N 是「對備戰造成 N 點傷害」＝招式傷害（不是放指示物）⇒ 對戰圓形競技場不擋。
  const target = st.players[targetIdx];
  // >>> v6536-benchhitn-opp-central
  // ⭐⭐⭐v6.536：選**對手**的備戰 ⇒ 逐隻交給中央 dealAttackDamageToTarget（dealAttackDamageToOppTargets）。
  //   原本自己跑迴圈：中央閘、招致削傷、備戰減傷、門檻免疫、防昏厥、無限之影、取獎、on-KO 手刻一份，
  //   但**沒有受傷觸發**（備戰的拖拖蚓ex｜快掃拳返不反擊）⇒ 判準兩份（Rule 38）。
  //   ⚠ 只打「選到的、而且還在對手備戰區的」：防偽造 payload 指到戰鬥場（戰鬥場會被算弱點）。
  //   ⚠ 依備戰區的順序結算（與舊迴圈相同），不是依 payload 的順序。
  if (targetIdx !== actorIdx) {
    const hitSet0 = new Set(selectedIids);
    const iids = target.bench.filter(c => hitSet0.has(c.iid)).map(c => c.iid);
    return dealAttackDamageToOppTargets(st, actorIdx, iids, amount, pool, label);
  }
  // <<< v6536-benchhitn-opp-central
  // ⭐v6.771：選自己的備戰（雙向頭擊）走唯一入口 dealAttackDamageToOwnPokemon。
  return dealAttackDamageToOwnPokemon(st, actorIdx, selectedIids, amount, pool, label, { logHits: true });
});

// ── MBD 超級蒂安希ex ──────────────────────────────────────────────────────────

// 花冠射線 — 玩家選擇丟 0~2 個自身能量，造成張數×120 傷害
// UI：ATTACK_PRE_DISCARD_CHOICE 登錄後，按下招式會彈出能量選擇 modal。
// AI / 舊流程（action 未帶 iids）：退回自動丟棄至多 2 個的舊邏輯，保持向後相容。
ATTACK_PRE_DISCARD_CHOICE.set('超級蒂安希ex|花冠射線', {
  min: 0,
  max: 2,
  scope: 'attacker',
  baseDamage: 0,
  damagePerEnergy: 120,
});
regPre('超級蒂安希ex|花冠射線', (state, aIdx, _pool, action) => {
  const player = state.players[aIdx];
  if (!player.active) return { state, damage: 0 };
  const energies = player.active.energyAttached;

  const chosenIids = action?.discardedEnergyIids;
  let discarded: CardInstance[];
  let remaining: CardInstance[];
  if (chosenIids && chosenIids.length > 0) {
    // 限制最多 2 張，且只認得攻擊方出場身上的能量
    const allowed = new Set(energies.map(e => e.iid));
    const capped = chosenIids.filter(id => allowed.has(id)).slice(0, 2);
    const chosenSet = new Set(capped);
    discarded = energies.filter(e => chosenSet.has(e.iid));
    remaining = energies.filter(e => !chosenSet.has(e.iid));
  } else {
    // Fallback：自動丟最多 2 張（舊行為）
    const discardCount = Math.min(2, energies.length);
    discarded = energies.slice(-discardCount);
    remaining = energies.slice(0, energies.length - discardCount);
  }

  // ⭐⭐⭐v6.407：只登記（同 registerSelfDiscardMultiply）。傷害讀 `discarded.length` 不變。
  void remaining;
  let s = queueAttackEnergyPayment(state, aIdx, discarded, 'discard', '花冠射線');
  const dmg = discarded.length * 120;
  s = addLog(s, `花冠射線：選了 ${discarded.length} 個能量，造成 ${dmg} 傷害`, aIdx);
  return { state: s, damage: dmg };
});

// ── MBD 霜奶仙 ────────────────────────────────────────────────────────────────

// 甜點圓陣 — 自己場上寶可夢數量×20
regPre('霜奶仙|甜點圓陣', ownFieldCountMultiplyPre(20, '甜點圓陣'));   // ⭐v6.388 收斂

// ── MBD 布魯皇 ────────────────────────────────────────────────────────────────

// 致命刺擊 — 若對手戰鬥寶可夢有傷害指示物，+90 傷害
regPre('布魯皇|致命刺擊', defHasCountersBonusPre(90, 90, '致命刺擊'));   // ⭐v6.388 收斂

// ── MBG 黑暗鴉 ────────────────────────────────────────────────────────────────

// 伏擊 — 擲硬幣，正面 +20
regPre('黑暗鴉|伏擊', (state, aIdx, _pool) => {
  const r = flipCoinsWithLog(state, 1, '伏擊', aIdx);
  const dmg = 10 + (r.heads ? 20 : 0);
  return { state: addLog(r.state, `伏擊：${r.heads ? '+20' : '無加成'} → ${dmg} 傷害`, aIdx), damage: dmg };
});

// ── MBG 烏鴉頭頭 ──────────────────────────────────────────────────────────────

// 狙擊羽毛 — 丟棄 2 個能量，對對手任意1隻寶可夢造成 120 傷害（含出場）
// PRE：丟棄 2 個能量，回傳 damage=0（傷害由 POST 處理，不對出場造成傷害）
// v5.844：丟 2 能量改 SELF_DISCARD_UNITS_BATCH picker(玩家選,原 slice(-2) 自動取末端)；regPost 只留狙擊

// POST：選擇對手任意寶可夢，造成 120 傷害
regPost('烏鴉頭頭|狙擊羽毛', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defender = state.players[dIdx];
  if (defender.bench.length === 0 && !defender.active) return state;
  if (defender.bench.length === 0 && defender.active) {
    // v5.960 no-bench 也走中央 dealAttackDamageToTarget(對齊 picker 路徑):補 active 弱點/免疫/prevent-KO/受傷反擊/有效HP
    return dealAttackDamageToTarget(state, aIdx, defender.active.iid, 120, pool, { kind: 'attack-damage', label: '狙擊羽毛' });
  }
  // 有備戰，讓玩家選擇目標（含出場）
  let s = addLog(state, '狙擊羽毛：選擇對手任意寶可夢造成 120 傷害', aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-120',
    params: { includeActive: true },
  });
});

regR('snipe-120', (st, actorIdx, selectedIids, _params, pool) => {
  const targetIid = selectedIids[0];
  if (!targetIid) return st;
  // v5.440：改走中央 dealAttackDamageToTarget — 補 active 弱點(卡面僅備戰不計弱抗) + 受傷反擊。
  return dealAttackDamageToTarget(st, actorIdx, targetIid, 120, pool, { kind: 'attack-damage', label: '狙擊羽毛' });
});

// ── MBG 勾魂眼 ────────────────────────────────────────────────────────────────

// 動怒爪 — 自己備戰區有惡屬性2階進化寶可夢，+70
regPre('勾魂眼|動怒爪', (state, aIdx, pool) => {
  const hasStage2Dark = state.players[aIdx].bench.some(c => {
    const card = pool.get(c.cardId);
    if (!card || !fieldPokemonHasType(state, aIdx, c, pool, 'Darkness')) return false;   // ⭐v6.702 場上有效屬性
    // Stage 2 判斷：evolvesFrom 存在且該 Stage1 也有 evolvesFrom（含 ex 類型的 Stage2）
    // ⭐v6.213 改走中央 per-pool 索引（$lib/game/stage2-index）。判準逐字不變，
    //   只是不再對整個卡池（4935 張）線性掃描。
    return isStage2ByEvoVariant(card, pool);
  });
  return { state, damage: 20 + (hasStage2Dark ? 70 : 0) };
});

// ── MBG 桃歹郎ex ──────────────────────────────────────────────────────────────

// 煩煩爆炸 — 對手已取的獎賞卡數×60
regPre('桃歹郎ex|煩煩爆炸', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const taken = 6 - state.players[dIdx].prizes.length;
  return { state, damage: taken * 60 };
});

// ── MBG 阿勃梭魯 ──────────────────────────────────────────────────────────────

// 吸引 — 抽 2 張（POST，無傷害）
regPost('阿勃梭魯|吸引', (state, aIdx, _pool) => {
  let s = addLog(state, '吸引：從牌庫抽 2 張', aIdx);
  return updatePlayer(s, aIdx, p => {
    const n = Math.min(2, p.deck.length);
    return { ...p, hand: [...p.hand, ...p.deck.slice(0, n)], deck: p.deck.slice(n) };
  });
});

// ── MBD 小仙奶 ────────────────────────────────────────────────────────────────

// 吸取之吻 — 自身回復 10 HP
regPost('小仙奶|吸取之吻', (state, aIdx, _pool) => {
  return updatePlayer(state, aIdx, p => {
    if (!p.active) return p;
    return { ...p, active: { ...p.active, damage: Math.max(0, p.active.damage - 10) } };
  });
});

// ── MBG 超級耿鬼ex ────────────────────────────────────────────────────────────

// 空無強風 — 選 1 個自身能量改附於備戰。v5.847：卡面「選擇1個能量」=任意能量,收斂 returnSelfActiveEnergyPost
//   (多能量開 active-energy-discard picker 選能量→選備戰;原自動取末端 → 多屬性/特殊能量選錯)。
regPost('超級耿鬼ex|空無強風', returnSelfActiveEnergyPost(1, false, '空無強風'));

regR('gengar-move-energy', (st, idx, iids, params, pool) => {
  const energyIid    = params?.energyIid    as string | undefined;
  const energyCardId = params?.energyCardId as string | undefined;
  if (!energyIid || !energyCardId || iids.length === 0) return st;
  const targetIid = iids[0];
  const target = st.players[idx].bench.find(c => c.iid === targetIid);
  const targetName = target ? (pool.get(target.cardId)?.name ?? '備戰寶可夢') : '備戰寶可夢';
  const energyName = pool.get(energyCardId)?.name ?? '能量';
  st = addLog(st, `空無強風：將 ${energyName} 附加到 ${targetName}`, idx);
  // 重建能量 CardInstance（基本能量無狀態，iid 與 cardId 即可還原）
  const energyCard: CardInstance = { iid: energyIid, cardId: energyCardId, damage: 0, energyAttached: [] };
  return updatePlayer(st, idx, p => ({
    ...p,
    bench: p.bench.map(c => c.iid === targetIid
      ? { ...c, energyAttached: [...c.energyAttached, energyCard] }
      : c),
  }));
});

// ── MBD 克雷色利亞 ────────────────────────────────────────────────────────────

// 充溢之光 — 從牌庫選最多 2 張基本能量，附於自身（POST；無傷害）
regPost('克雷色利亞|充溢之光', (state, aIdx, pool) => {
  const player = state.players[aIdx];
  if (player.deck.length === 0) return addLog(state, '充溢之光：牌庫為空', aIdx);
  let s = addLog(state, '充溢之光：從牌庫選最多 2 張基本能量附於自身', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    // v2.40：卡面僅限基本能量；原本寫 'Energy' 會讓 UI 列出 Special Energy。
    filter: 'BasicEnergy:Psychic',  // v5.963 卡面「基本【超】能量」(原 'BasicEnergy' 過寬,任何屬性可附)
    minCount: 0, maxCount: 2,
    effectKey: 'cresselia-attach-energy',
  });
});

regR('cresselia-attach-energy', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) return openDeckViewReshuffle(st, idx, '充溢之光');  // v5.963 0-pick 重洗
  const player = st.players[idx];
  if (!player.active) return openDeckViewReshuffle(st, idx, '充溢之光');
  const activeName = pool.get(player.active.cardId)?.name ?? '出場寶可夢';
  const chosenInst = player.deck.filter(c => iids.includes(c.iid));
  const names = chosenInst.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  st = addLog(st, `充溢之光：將 ${names} 附加到 ${activeName}`, idx);
  return updatePlayer(st, idx, p => {
    if (!p.active) return p;
    const chosen   = p.deck.filter(c => iids.includes(c.iid));
    const newDeck  = p.deck.filter(c => !iids.includes(c.iid));
    return {
      ...p,
      deck:   shuffle(newDeck),
      active: { ...p.active, energyAttached: [...p.active.energyAttached, ...chosen] },
    };
  });
});

// ── MBD 美洛耶塔 ──────────────────────────────────────────────────────────────

// 治癒旋律 — 選備戰超寶可夢，回復 120 HP（POST；無傷害）
regPost('美洛耶塔|治癒旋律', (state, aIdx, pool) => {
  const bench = state.players[aIdx].bench;
  // ⭐ v6.207：「自己的備戰區的1隻【超】寶可夢」＝場上有效屬性（小碎鑽在備戰也算【超】）。
  const psychicBench = bench.filter(c => hasEffectivePokemonType(state, aIdx, c, pool.get(c.cardId), pool, 'Psychic'));
  if (psychicBench.length === 0) {
    return addLog(state, '治癒旋律：備戰區沒有超屬性寶可夢', aIdx);
  }
  let s = addLog(state, '治癒旋律：選擇恢復 120 HP 的備戰超寶可夢', aIdx);
  return withPending(s, {
    type: 'bench-choose',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'heal-120-bench',
    params: { validIids: psychicBench.map(c => c.iid) },
  });
});

regR('heal-120-bench', (st, idx, iids, _params, pool) => {
  const targetIid = iids[0];
  const target = st.players[idx].bench.find(c => c.iid === targetIid);
  if (target) {
    const name = pool.get(target.cardId)?.name ?? '?';
    const actualHeal = Math.min(target.damage, 120);
    st = addLog(st, `→ ${name} 恢復 ${actualHeal} HP`, idx);
  }
  return updatePlayer(st, idx, p => ({
    ...p,
    bench: p.bench.map(c => c.iid === targetIid
      ? { ...c, damage: Math.max(0, c.damage - 120) }
      : c),
  }));
});

// ══════════════════════════════════════════════════════════════════════════════
// 道具卡（Tool Card）附加 — v2.09 搬到 effects/cards/tools.ts
// ══════════════════════════════════════════════════════════════════════════════
// toolAttachEffect helper、reg('氣球'/'龐克頭盔')、regR('attach-tool') 以及
// TOOL_* 所有登錄均已搬遷。見 effects/cards/tools.ts 與本檔頂部的 side-effect
// import './effects/cards/tools'。

// ══════════════════════════════════════════════════════════════════════════════
// 神奇糖果（Rare Candy）
// ══════════════════════════════════════════════════════════════════════════════

// 神奇糖果 Guard：手牌中有「Stage2」且場上有其對應 Basic 目標才可打出
// v5.007：青銅鐘｜進化妨礙者 鎖「從手牌使出寶可夢並完成進化」— 神奇糖果效果是從手牌
//        打 Stage 2 上場進化，屬於同一機制，必須一起擋。卡面文字相符：玩家從手牌使出
//        進化卡（Stage 2）放置於 Basic 寶可夢身上 = 從手牌完成進化。
regG('神奇糖果', (st, idx, pool) => {
  const p = st.players[idx];
  // v5.007：青銅鐘｜進化妨礙者 / 其他 cantEvolve 機制 — 鎖手牌進化
  if (p.cantEvolveThisTurn) return false;
  // ⭐v6.213 改走中央 per-pool 索引。⚠ 這一支比海兔獸那支更熱：regG 是「這張手牌能不能打」，
  //   每次盤面重繪與每次 AI 評估都會對每一張手牌各跑一次。
  const isStage2 = (c?: Card) => isStage2ByEvoVariant(c, pool);
  const stage2sInHand = p.hand.filter(i => isStage2(pool.get(i.cardId)));
  if (stage2sInHand.length === 0) return false;
  const fieldPokes = [...(p.active ? [p.active] : []), ...p.bench];
  // 至少一張 Stage2 有合法 Basic 目標（Stage2→Stage1→Basic 鏈結完整，場上有該 Basic 且可進化）
  return stage2sInHand.some(hand => {
    const s2 = pool.get(hand.cardId)!;
    // v5.911：對手「瞪眼效用」阻擋的特性 Stage2 不算「可用目標」→ 手牌只有這種時 regG=false，
    //   神奇糖果不可打出(不被棄)；有其他非特性目標則可用(picker 已排除特性進化寶可夢)。
    if (isOppEvilEyeBlocking(st, idx, s2, pool)) return false;
    let basicName: string | undefined;
    for (const c of pool.values()) {
      if (sameEvoName(c.name, s2.evolvesFrom) && c.supertype === 'Pokemon' && c.evolvesFrom) {
        basicName = c.evolvesFrom;
        break;
      }
    }
    if (!basicName) return false;
    return fieldPokes.some(pk => {
      const bc = pool.get(pk.cardId);
      // v6.203：能不能把 Stage2 放上這隻 = 進化來源比對 ⇒ 逐字（中央述詞）
      return !!bc && canEvolveOnto(basicName, bc.name) && !pk.justPlaced && !pk.evolvedThisTurn;
    });
  });
});

reg('神奇糖果', (st, idx, pool) => {
  const p = st.players[idx];
  // 只列出手牌中的「Stage2」寶可夢（含 Stage2 ex）
  const isStage2 = (c?: Card) => isStage2ByEvoVariant(c, pool);   // ⭐v6.213 同上：中央 per-pool 索引
  // v5.340：只列出「在場上有合法【基礎】目標」的 Stage2（鏡射 guard + rare-candy-choose-target
  //   的鏈結判定）。原本只 filter isStage2 → 手牌有多張 Stage2 時會把「場上沒有對應基礎」那張也
  //   列出，玩家選到它 → 神奇糖果已打出被棄、卻無法進化 → 卡白白消耗（依規則不該能這樣用）。
  const rcFieldPokes = [...(p.active ? [p.active] : []), ...p.bench];
  const rcHasFieldBasic = (s2c: Card): boolean => {
    const stage1Name = s2c.evolvesFrom;
    let basicName: string | undefined;
    for (const [, c] of pool) {
      if (sameEvoName(c.name, stage1Name ?? '') && c.evolvesFrom) { basicName = c.evolvesFrom; break; }
    }
    if (!basicName) basicName = stage1Name;  // fallback：Stage2 直接 evolvesFrom 基礎（同 resolver）
    if (!basicName) return false;
    return rcFieldPokes.some(pk => {
      if (pk.justPlaced || pk.evolvedThisTurn) return false;
      const bc = pool.get(pk.cardId);
      return !!bc && canEvolveOnto(basicName!, bc.name);  // v6.203 逐字比對
    });
  };
  const validIids = p.hand
    // v5.887：對手戰鬥場有「瞪眼效用」→ 擁有特性(非火箭隊)的 Stage2 不可從手牌進化放置(神奇糖果亦然,同 EVOLVE gate)。
    .filter(inst => { const c = pool.get(inst.cardId); return !!c && isStage2(c) && rcHasFieldBasic(c) && !isOppEvilEyeBlocking(st, idx, c, pool); })
    .map(i => i.iid);
  if (validIids.length === 0) return addLog(st, '神奇糖果：手牌中沒有可進化的寶可夢（場上沒有對應的基礎，或受對手「瞪眼效用」阻擋）', idx);
  st = addLog(st, '神奇糖果：從手牌選擇要進化的 2 階寶可夢', idx);
  return withPending(st, {
    type: 'hand-choose', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, filter: '',
    effectKey: 'rare-candy-choose-target',
    params: { validIids },
  });
});

regR('rare-candy-choose-target', (st, idx, picked, _params, pool) => {
  const stage2Iid = picked[0];
  const p = st.players[idx];
  const stage2Inst = p.hand.find(i => i.iid === stage2Iid);
  if (!stage2Inst) return st;
  const stage2Card = pool.get(stage2Inst.cardId);
  if (!stage2Card?.evolvesFrom) return st;

  // Chain: basic → stage1 (evolvesFrom=basic) → stage2 (evolvesFrom=stage1)
  const stage1Name = stage2Card.evolvesFrom;
  let basicName: string | undefined;
  for (const [, c] of pool) {
    if (sameEvoName(c.name, stage1Name) && c.evolvesFrom) { basicName = c.evolvesFrom; break; }
  }
  // Fallback: stage2 directly evolvesFrom a basic
  if (!basicName) basicName = stage1Name;

  const fieldPokes = [...(p.active ? [p.active] : []), ...p.bench];
  // v3.823 fix：卡面明文「放置於可進化成那隻寶可夢的【基礎】寶可夢身上」— 只能選基礎，不能選 1 階。
  //   原 filter 用 `sameEvoName(c.name, basicName) || sameEvoName(c.name, stage1Name)` 是違規：
  //   stage1 進到場上即不可再用神奇糖果（神奇糖果 skip stage1 的設計就是給「基礎」直接跳到 stage2）。
  //   範例：場上 多龍梅西亞（基礎）+ 多龍奇（1階） → 選多龍巴魯托ex 後，只允許多龍梅西亞當 target。
  const validIids = fieldPokes
    .filter(pk => {
      if (pk.justPlaced || pk.evolvedThisTurn) return false;
      const c = pool.get(pk.cardId);
      return !!c && canEvolveOnto(basicName, c.name);  // v6.203 逐字比對
    })
    .map(pk => pk.iid);

  if (validIids.length === 0) return addLog(st, '神奇糖果：場上沒有可接受神奇糖果的寶可夢', idx);

  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, filter: '',
    effectKey: 'rare-candy-evolve',
    params: { stage2Iid, validIids },
  });
});

regR('rare-candy-evolve', (st, idx, picked, params, pool) => {
  const targetIid = picked[0];
  const stage2Iid = params?.stage2Iid as string;

  const prevPlayer = st.players[idx];
  const stage2InstPrev = prevPlayer.hand.find(i => i.iid === stage2Iid);
  const baseInstPrev = prevPlayer.active?.iid === targetIid
    ? prevPlayer.active
    : prevPlayer.bench.find(b => b.iid === targetIid);
  // v5.332 防呆：pending 設定後，進化目標基礎寶可夢可能已被其他動作進化/換位/移除（進化會把
  //   場上 instance 換成新 iid → 原 targetIid 失效）。此時 stage2InstPrev 或 baseInstPrev 為空，
  //   原邏輯仍會把 Stage2 從手牌移除卻沒放上場 → 進化卡憑空消失（玩家回報根因）。
  //   修法：任一不存在 → 中止進化且「不移除手牌 Stage2」，進化卡保留在手牌。
  if (!stage2InstPrev || !baseInstPrev) {
    return addLog(st, '神奇糖果：進化目標已不在場上，取消進化（進化卡保留在手牌）', idx);
  }
  const stage2Name = pool.get(stage2InstPrev.cardId)?.name ?? '?';
  const baseName = pool.get(baseInstPrev.cardId)?.name ?? '?';
  // v5.887 server guard：對手「瞪眼效用」→ 擁有特性(非火箭隊)的 Stage2 不可從手牌進化放置(神奇糖果 bypass 修正)。
  if (isOppEvilEyeBlocking(st, idx, pool.get(stage2InstPrev.cardId), pool)) {
    return addLog(st, `神奇糖果：${stage2Name} 因對手「瞪眼效用」效果，無法從手牌進化放置於場上（進化卡保留在手牌）`, idx);
  }
  st = addLog(st, `神奇糖果：${baseName} 直接進化為 ${stage2Name}！`, idx);

  let result = updatePlayer(st, idx, p => {
    const stage2Inst = p.hand.find(i => i.iid === stage2Iid);
    if (!stage2Inst) return p;

    const evolve = (pk: CardInstance): CardInstance => {
      if (pk.iid !== targetIid) return pk;
      // v5.796：收斂至中央 buildEvolvedInstance（同 engine EVOLVE / 11 站進化建構）。
      //   原手刻 spread ...stage2Inst 漏設 iid → 進化體沿用【手牌卡 iid】而非保留場上 base iid，
      //   與 engine EVOLVE「iid: basePoke.iid」不一致 → 前端用原 slot iid 對應斷裂，神奇糖果進化後
      //   該寶可夢的特性／選目標點不出（玩家回報黑夜魔靈「咒詛炸彈」無法使用）。
      //   buildEvolvedInstance 一次處理：保留 base iid + evolvedStatusAfter（含暈眩山谷保留混亂）
      //   + evolvedFromStack（神奇糖果跳 Stage1，鏈只含 Basic）+ evolvedThisTurn/justPlaced 旗標。
      return buildEvolvedInstance(pk, stage2Inst, st, pool);
    };

    return {
      ...p,
      hand: p.hand.filter(i => i.iid !== stage2Iid),
      active: p.active ? evolve(p.active) : null,
      bench: p.bench.map(evolve),
    };
  });

  // >>> v6686-candy-hand-evolution
  // 神奇糖果 E-05：精確找本次進化的場上實體，與一般進化共用觸發。
  const evolvedPlayer = result.players[idx];
  const evolvedInst = evolvedPlayer.active?.iid === targetIid
    ? evolvedPlayer.active : evolvedPlayer.bench.find(c => c.iid === targetIid);
  const evoCard = stage2InstPrev && pool.get(stage2InstPrev.cardId);
  if (evolvedInst && evoCard) {
    result = finishHandEvolution(result, idx, evoCard, evolvedInst, pool, 'effect');
  }
  // <<< v6686-candy-hand-evolution

  return result;
});

// ══════════════════════════════════════════════════════════════════════════════
// 神秘花園（Stadium）→ v2.10 搬到 effects/cards/stadiums.ts
// ══════════════════════════════════════════════════════════════════════════════
// miracle-garden-draw regR 已移至 stadiums.ts

// ── MBG 無極汰那 ─────────────────────────────────────────────────────────────

// 敲壞 — 丟棄場上競技場（v2.244：丟回擁有者棄牌堆）
regPost('無極汰那|敲壞', (state, aIdx, pool) => {
  if (!state.activeStadium) return addLog(state, '敲壞：場上沒有競技場', aIdx);
  const stadiumName = pool.get(state.activeStadium.cardId)?.name ?? '競技場';
  return addLog(discardActiveStadium(state, aIdx), `敲壞：${stadiumName} 被丟棄！`, aIdx);
});

// 力量猛攻 — 擲硬幣，反面則下回合無法使用招式
regPost('無極汰那|力量猛攻', (state, aIdx, _pool) => {
  const r = flipCoinsWithLog(state, 1, '力量猛攻', aIdx);
  if (!r.heads) {
    // tails → can't attack next turn (用 pending，將在擁有者下個回合開始時 promote)
    const players = [...r.state.players] as [PlayerState, PlayerState];
    const p = { ...players[aIdx] };
    if (p.active) p.active = { ...p.active, cantAttackPending: true };
    players[aIdx] = p;
    return addLog({ ...r.state, players }, '力量猛攻：反面 → 下回合無法使用招式', aIdx);
  }
  return addLog(r.state, '力量猛攻：正面 → 無附加效果', aIdx);
});

// ── MBD 拉帝亞斯ex ──────────────────────────────────────────────────────────

// 無限之刃 — 使用後下回合無法攻擊
regPost('拉帝亞斯ex|無限之刃', (state, aIdx, _pool) => {
  const players = [...state.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  if (p.active) p.active = { ...p.active, cantAttackPending: true };
  players[aIdx] = p;
  return addLog({ ...state, players }, '無限之刃：下回合無法使用招式。', aIdx);
});

// ── MBD 謎擬Q ─────────────────────────────────────────────────────────────────

// 呼朋引伴 — 從牌庫選 1 隻基礎寶可夢放備戰（POST；無傷害）
// v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
regPost('謎擬Q|呼朋引伴', (state, aIdx, pool) => {
  const player = state.players[aIdx];
  if (player.bench.length >= getOwnBenchLimit(state, aIdx, pool)) return addLog(state, '呼朋引伴：備戰區已滿', aIdx);
  if (player.deck.length === 0) return addLog(state, '呼朋引伴：牌庫為空', aIdx);
  // v2.993：卡面寫「選擇 1 張」mandatory；若牌庫無基礎寶可夢則允許 Pass
  const hasBasic = player.deck.some(c => {
    const card = pool.get(c.cardId);
    // v3.46：PTCG 基礎寶可夢判定（含 ex 等）
    if (card?.supertype !== 'Pokemon') return false;
    if (card.subtype === 'Stage1' || card.subtype === 'Stage2' || card.subtype === 'Other') return false;
    return !card.evolvesFrom;
  });
  let s = addLog(state, '呼朋引伴：從牌庫選 1 隻基礎寶可夢放備戰', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Basic',
    minCount: 0, maxCount: 1,
    effectKey: 'bench-basic-from-deck', // 複用好友寶芬的 resolver
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 主動特性（USE_ABILITY 觸發）
// ══════════════════════════════════════════════════════════════════════════════

// ABILITY_EFFECTS / regA 已於 v2.64 搬到 ./effects/_shared.ts，
// 本檔於最上方 import 並 re-export。

// ── 米立龍「集客」──────────────────────────────────────────────────────────────
// 若在戰鬥場上，每回合 1 次：查看牌庫頂 6 張，取 1 張支援者加手牌，其餘洗回。
regA('米立龍', 0, (st, idx) => {
  const p = st.players[idx];
  const top6 = p.deck.slice(0, 6);
  if (top6.length === 0) return rejectAbilityUse(st, '集客：牌庫為空', idx);
  st = addLog(st, '集客：查看牌庫上方 6 張，選 1 張支援者加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Supporter:TOP6',
    minCount: 0, maxCount: 1,
    effectKey: 'fetch-supporter',
    params: { top6Iids: top6.map(c => c.iid) },
  });
});

regR('fetch-supporter', (st, idx, iids, params, pool) => {
  const top6Iids = (params?.top6Iids as string[]) ?? [];
  let s = st;
  // v2.991：卡面「在給對手看過後加入手牌」— 公開揭示所選支援者（Iron Rule 8）
  if (iids.length > 0) {
    const p = s.players[idx];
    const chosenInst = p.deck.find(c => c.iid === iids[0]);
    const cardName = chosenInst ? (pool.get(chosenInst.cardId)?.name ?? '?') : '?';
    s = addLog(s, `集客：將「${cardName}」加入手牌（給對手看過）`, idx);
  } else {
    s = addLog(s, '集客：未選擇支援者，剩餘卡放回牌庫並重洗', idx);
  }
  return updatePlayer(s, idx, (p) => {
    const top6 = p.deck.filter(c => top6Iids.includes(c.iid));
    const rest = p.deck.filter(c => !top6Iids.includes(c.iid));
    const chosen = top6.filter(c => iids.includes(c.iid));
    const remaining = top6.filter(c => !iids.includes(c.iid));
    return {
      ...p,
      deck: shuffle([...rest, ...remaining]),
      hand: [...p.hand, ...chosen],
    };
  });
});

// ── 桃歹郎ex「支配鎖鏈」──────────────────────────────────────────────────────
// 每回合 1 次：選備戰的惡屬性寶可夢（桃歹郎ex除外）換到出場，新出場中毒。
regA('桃歹郎ex', 0, (st, idx, pool) => {
  const p = st.players[idx];
  const validBench = p.bench.filter(c => {
    const card = pool.get(c.cardId);
    return fieldPokemonHasType(st, idx, c, pool, 'Darkness') && card?.name !== '桃歹郎ex';   // ⭐v6.702
  });
  if (validBench.length === 0) {
    return rejectAbilityUse(st, '支配鎖鏈：備戰區沒有可切換的惡寶可夢', idx);
  }
  st = addLog(st, '支配鎖鏈：選 1 隻備戰惡屬性寶可夢換出場，並中毒', idx);
  return withPending(st, {
    type: 'bench-choose',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'dominance-chain',
    params: { validIids: validBench.map(c => c.iid) },
  });
});

regR('dominance-chain', (st, idx, iids, params, pool) => {
  const validIids = (params?.validIids as string[]) ?? [];
  const targetIid = iids[0];
  if (!validIids.includes(targetIid)) return st;
  const target = st.players[idx].bench.find(c => c.iid === targetIid);
  const newName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';
  const oldName = st.players[idx].active ? (pool.get(st.players[idx].active!.cardId)?.name ?? '?') : '?';
  st = addLog(st, `支配鎖鏈：將 ${oldName} 換到備戰區，派出 ${newName} 到戰鬥場（中毒）`, idx);
  // v5.247：補設 movedToActiveThisTurn + ON_PROMOTE_TO_ACTIVE prompt (自方換位特性)
  return tryPromptPromoteActive(updatePlayer(st, idx, (p) => {
    if (!p.active) return p;
    const bIdx = p.bench.findIndex(c => c.iid === targetIid);
    if (bIdx < 0) return p;
    // v3.812：preserve justPlaced（位置交換不該清除剛打出 flag）；status='poisoned' 由招式效果加上
    // v5.247：補 movedToActiveThisTurn flag
    const newActive = { ...p.bench[bIdx], status: 'poisoned' as const, movedToActiveThisTurn: true };
    const newBench = [...p.bench];
    // v2.08：離開戰鬥場清狀態旗標（新上場 active 的中毒已在 newActive 設定）
    newBench[bIdx] = clearActiveEffects(p.active);
    return { ...p, active: newActive, bench: newBench };
  }), idx, pool);
});

// ══════════════════════════════════════════════════════════════════════════════
// MC 破空焰ex — 火牌組預組主力（Session 24）
// ══════════════════════════════════════════════════════════════════════════════

// 烈火爆進 — 260 傷害，使用後本場上的這隻寶可夢無法再使用「烈火爆進」
// v2.159：升級為 blockedAttackNamesNextTurn 鎖招式名（之前用 cantAttackPending 鎖整隻過嚴）
// ⭐v6.544（小問題批次第 2 項，真 bug）：卡面「若使用了這個招式，則這隻寶可夢**離開戰鬥場前**無法使用『烈火爆進』」
//   ＝不是「下個回合」：原本鎖一回合就解除 ⇒ 再下一個自己回合仍在戰鬥場也能用。改鎖到離開戰鬥場（blockedAttackNamesUntilExit）；
//   官方 Q&A PTCG_RULES L1518：用寶可夢交替換到備戰、再撤退回場 ⇒「可以」使用（離場清除，CLEAR_ON_EXIT_FLAGS）。
regPost('破空焰ex|烈火爆進', (state, aIdx, _pool) => {
  const players = [...state.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  if (p.active) {
    const cur = p.active.blockedAttackNamesUntilExit ?? [];
    p.active = { ...p.active, blockedAttackNamesUntilExit: cur.includes('烈火爆進') ? cur : [...cur, '烈火爆進'] };
  }
  players[aIdx] = p;
  return addLog({ ...state, players }, '烈火爆進：這隻寶可夢離開戰鬥場前無法再使用「烈火爆進」', aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 30 B1 — 通用訓練家補實裝（10 張）
// ══════════════════════════════════════════════════════════════════════════════

// 傷藥 — 回 30 HP（物品）
regG('傷藥', (st, idx) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => c.damage > 0);
});
reg('傷藥', (st, idx) => {
  st = addLog(st, '傷藥：選擇恢復 30 HP 的寶可夢', idx);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'heal-30',
    params: { healAmount: 30, discardEnergy: 0 },
  });
});
regR('heal-30', healResolver);

// 西餐廚師 — 戰鬥寶可夢回 70 HP（支援者）
regG('西餐廚師', (st, idx) => !!st.players[idx].active && st.players[idx].active!.damage > 0);
reg('西餐廚師', (st, idx) => {
  return updatePlayer(addLog(st, '西餐廚師：戰鬥寶可夢恢復 70 HP', idx), idx, p => {
    if (!p.active) return p;
    return { ...p, active: { ...p.active, damage: Math.max(0, p.active.damage - 70) } };
  });
});

// 真菰 — 全體寶可夢各回 40 HP（支援者）
regG('真菰', (st, idx) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => c.damage > 0);
});
reg('真菰', (st, idx) => {
  return updatePlayer(addLog(st, '真菰：全體寶可夢各恢復 40 HP', idx), idx, p => ({
    ...p,
    active: p.active ? { ...p.active, damage: Math.max(0, p.active.damage - 40) } : null,
    bench: p.bench.map(c => ({ ...c, damage: Math.max(0, c.damage - 40) })),
  }));
});

// 白露的真心 — 選 HP≤30 的寶可夢回復全部 HP（支援者）
regG('白露的真心', (st, idx, pool) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => {
    const card = pool.get(c.cardId);
    const hp = effectiveHPInline(c, pool, st);  // v5.952 有效HP(含+HP加成)
    return hp > 0 && (hp - c.damage) <= 30;
  });
});
reg('白露的真心', (st, idx, pool) => {
  const p = st.players[idx];
  const validIids: string[] = [];
  const all = [...(p.active ? [p.active] : []), ...p.bench];
  for (const c of all) {
    const card = pool.get(c.cardId);
    const hp = effectiveHPInline(c, pool, st);  // v5.952 有效HP(含+HP加成)
    if (hp > 0 && (hp - c.damage) <= 30) validIids.push(c.iid);
  }
  st = addLog(st, '白露的真心：選 1 隻 HP≤30 的寶可夢恢復全部 HP', idx);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'heal-full',
    params: { healAmount: 9999, validIids },
  });
});
regR('heal-full', healResolver);

// 希特隆的機智 — 全體【雷】寶可夢回 60 HP（支援者）
regG('希特隆的機智', (st, idx, pool) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => fieldPokemonHasType(st, idx, c, pool, 'Lightning') && c.damage > 0);   // ⭐v6.702
});
reg('希特隆的機智', (st, idx, pool) => {
  // ⭐v6.702 用恢復前的 st 判屬性（同一批實體、同一位置）
  const isLightning = (c: CardInstance) => fieldPokemonHasType(st, idx, c, pool, 'Lightning');
  return updatePlayer(addLog(st, '希特隆的機智：全體【雷】寶可夢各恢復 60 HP', idx), idx, p => ({
    ...p,
    active: p.active && isLightning(p.active) ? { ...p.active, damage: Math.max(0, p.active.damage - 60) } : p.active,
    bench: p.bench.map(c => isLightning(c) ? { ...c, damage: Math.max(0, c.damage - 60) } : c),
  }));
});

// 蓋伊 — 從牌庫抽 3 張（支援者）
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。
reg('蓋伊', (st, idx) => {
  return updatePlayer(addLog(st, '蓋伊：從牌庫抽 3 張', idx), idx, p => {
    const taken = p.deck.slice(0, 3);
    return { ...p, deck: p.deck.slice(3), hand: [...p.hand, ...taken] };
  });
});

// 裁判 — 雙方洗手牌 + 各抽 4（支援者）
reg('裁判', (st, idx) => {
  st = addLog(st, '裁判：雙方洗手牌各抽 4 張', idx);
  const players = [...st.players] as [PlayerState, PlayerState];
  for (const i of [0, 1] as const) {
    const p = { ...players[i] };
    const newDeck = shuffle([...p.deck, ...p.hand]);
    const hand = newDeck.slice(0, 4);
    p.hand = hand;
    p.deck = newDeck.slice(4);
    players[i] = p;
  }
  return { ...st, players };
});

// 衝浪手 — 切換出場/備戰 + 抽牌至手牌滿 5 張（支援者）
regG('衝浪手', (st, idx) => !!st.players[idx].active && st.players[idx].bench.length > 0);
reg('衝浪手', (st, idx) => {
  st = addLog(st, '衝浪手：選要換入的備戰寶可夢，並抽牌至手牌 5 張', idx);
  return withPending(st, {
    type: 'bench-choose', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'surfer-switch',
  });
});
regR('surfer-switch', (st, idx, iids, _params, pool) => {
  const prevPlayer = st.players[idx];
  const target = prevPlayer.bench.find(c => c.iid === iids[0]);
  const newName = target ? (pool.get(target.cardId)?.name ?? '?') : '?';
  const oldName = prevPlayer.active ? (pool.get(prevPlayer.active.cardId)?.name ?? '?') : '?';
  const demotedIid = prevPlayer.active?.iid;
  st = addLog(st, `衝浪手：將 ${oldName} 換到備戰區，派出 ${newName} 到戰鬥場`, idx);
  // >>> v6541-surfer-order
  // ⭐v6.541 站長裁定（2026-10-12 第 6 項）＋官方 Q&A（PTCG_RULES L1844）：
  //   Q「若使用支援者卡『衝浪手』，將海豚俠從戰鬥場上退回了備戰區，那麼使用海豚俠的特性『全能變身』與支援者卡『衝浪手』
  //     從牌庫抽卡，何者先執行？」 A「可由海豚俠的持有者選擇。」
  //   ⚠ 鋼炮臂蝦｜返回重載 官方是**固定**先抽（L2459「先因支援者卡『衝浪手』從牌庫抽卡至自己的手牌滿5張」）⇒ 不問。
  //   ⇒ 換下來的是可以用全能變身的海豚俠、而且這一次會抽到牌 ⇒ 先問順序；選「先用全能變身」⇒ 直接發動特性，
  //     抽牌延後到特性的選擇視窗解完（engine 出口 _surferDeferredDraw）。其他情況照舊同一步換位＋抽牌。
  const swapped = updatePlayer(st, idx, p => {
    if (!p.active) return p;
    const bIdx = p.bench.findIndex(c => c.iid === iids[0]);
    if (bIdx < 0) return p;
    // v3.812：preserve justPlaced
    // v5.246：補 movedToActiveThisTurn flag — 疾風直撞類條件招式 + ON_PROMOTE prompt gate
    const newActive = { ...p.bench[bIdx], movedToActiveThisTurn: true };
    const newBench = [...p.bench];
    // v2.08：離開戰鬥場清狀態旗標
    newBench[bIdx] = clearActiveEffects(p.active);
    return { ...p, active: newActive, bench: newBench };
  });
  const drawN = surferDrawCount(swapped, idx);
  const demoted = demotedIid ? swapped.players[idx].bench.find(c => c.iid === demotedIid) : undefined;
  const demCard = demoted ? pool.get(demoted.cardId) : undefined;
  const chooseAbIdx = demCard?.abilities?.findIndex(a => SURFER_ORDER_CHOOSE_ABILITIES.has(a.name)) ?? -1;
  const canChoose = !!demoted && !!demCard && chooseAbIdx >= 0 && drawN > 0 && !demoted.abilityUsedThisTurn
    && hasAbilityFn(demCard.name, demCard.abilities![chooseAbIdx].name, chooseAbIdx)
    && isAbilityHolderEffective(swapped, demoted, demCard, idx, demCard.abilities![chooseAbIdx].name, 'bench', pool);
  if (canChoose) {
    const abName = demCard!.abilities![chooseAbIdx].name;
    return tryPromptPromoteActive(withPending(addLog(swapped, `衝浪手：「${abName}」與抽牌同時可以處理 ⇒ 由持有者選擇順序（官方 Q&A）`, idx), {
      type: 'modal-choice', actorIdx: idx, sourcePlayerIdx: idx, minCount: 1, maxCount: 1,
      effectKey: 'surfer-order',
      params: {
        label: '衝浪手：選擇處理順序',
        demotedIid, abilityName: abName, abilityKey: `${demCard!.name}|${chooseAbIdx}`, cardName: demCard!.name,
        options: [
          { id: 'draw-first', text: `先抽牌到手牌 5 張（之後再決定要不要使用「${abName}」）` },
          { id: 'ability-first', text: `先使用「${abName}」，再抽牌到手牌 5 張` },
        ],
      },
    }), idx, pool);
  }
  // <<< v6541-surfer-order
  return tryPromptPromoteActive(drawSurferCards(swapped, idx), idx, pool);
});
// >>> v6541-surfer-order
/** ⭐v6.541 衝浪手換下來時「由持有者選順序」的回備戰特性（L1844 全能變身）。返回重載是固定先抽（L2459），不在這裡。 */
export const SURFER_ORDER_CHOOSE_ABILITIES = new Set<string>(['全能變身']);
function surferDrawCount(st: GameState, idx: 0 | 1): number {
  const p = st.players[idx];
  return Math.max(0, Math.min(5 - p.hand.length, p.deck.length));
}
export function drawSurferCards(st: GameState, idx: 0 | 1): GameState {
  const count = surferDrawCount(st, idx);
  if (count === 0) return st;
  const handSize = st.players[idx].hand.length;
  return drawCards(st, idx, count,
    n => `衝浪手：從牌庫抽 ${n} 張（手牌 ${handSize + n} 張）`);
}
regR('surfer-order', (st, idx, iids, params, pool) => {
  const pick = iids[0] === 'ability-first' ? 'ability-first' : 'draw-first';
  const demotedIid = String(params?.demotedIid ?? '');
  if (pick === 'draw-first') {
    // 抽完之後，engine 出口的回備戰特性詢問（v5.335／v6.541 跨動作記錄）照常問要不要用
    return drawSurferCards(st, idx);
  }
  const p = st.players[idx];
  const inst = p.bench.find(c => c.iid === demotedIid);
  const abilityName = String(params?.abilityName ?? '');
  const cardName = String(params?.cardName ?? '');
  const abilityKey = String(params?.abilityKey ?? '');
  const abIdx = parseInt(abilityKey.slice(abilityKey.lastIndexOf('|') + 1), 10) || 0;
  const fn = getAbilityFn(cardName, abilityName, abIdx);
  // 特性已經不能用（理論上視窗期間不會變）⇒ 照常抽牌
  if (!inst || !fn || inst.abilityUsedThisTurn) {
    return drawSurferCards(st, idx);
  }
  // 標記「本回合已用」（同 resolve-retreat-to-bench-ability-prompt），抽牌延後到特性的視窗解完
  const marked = updatePlayer({ ...st, _surferDeferredDraw: idx }, idx, pl => ({
    ...pl, bench: pl.bench.map(c => c.iid === demotedIid ? { ...c, abilityUsedThisTurn: true } : c),
  }));
  return fn(marked, idx, pool, { ...inst, abilityUsedThisTurn: true });
});
// <<< v6541-surfer-order
// >>> v6548-switch-retreat-order
/**
 * ⭐v6.548 站長裁定（2026-10-12 第 7 項「應該可以選順序」）：急進開關／希嘉娜的信賴把有「回到備戰區時」特性的寶可夢換下 ⇒
 *   特性與訓練家剩下的「改附能量」由持有人選擇順序。
 *   ⚠ 敏感度規則（同第 8 項站長「可以」）：只在兩種順序**結果不同**時才問 ——
 *     ・返回重載（從手牌附最多 2 張基本【水】能量於這隻寶可夢）：手牌有基本【水】能量 ⇒ 先用特性的話，急進開關／希嘉娜可以把剛附上的能量一起改附 ⇒ 結果不同 ⇒ 問。
 *     ・全能變身（與牌庫的海豚俠ex互換，附加的卡全部保留）：兩種順序改附的都是同一批能量、最後盤面相同 ⇒ 不問（照舊訓練家先處理完，再由出口詢問）。
 *   值＝「這次會不會造成不同結果」的判斷。新增同類特性時在這裡登記。
 */
export const SWITCH_ORDER_ABILITIES = new Map<string, (st: GameState, idx: 0 | 1, pool: Map<string, Card>) => boolean>([
  ['返回重載', (st, idx, pool) => st.players[idx].hand.some(c => isBasicEnergyOfType(pool.get(c.cardId), 'Water'))],
]);
export interface SwitchOrderInfo { abilityName: string; abIdx: number; cardName: string }
/** 換下來的那一隻（現在在備戰）有沒有「要問順序」的回備戰特性；有就回傳特性資訊。 */
export function switchRetreatOrderInfo(st: GameState, idx: 0 | 1, demotedIid: string, pool: Map<string, Card>): SwitchOrderInfo | null {
  const d = st.players[idx].bench.find(c => c.iid === demotedIid);
  if (!d || d.abilityUsedThisTurn) return null;
  const card = pool.get(d.cardId);
  const abs = card?.abilities ?? [];
  for (let i = 0; i < abs.length; i++) {
    const differs = SWITCH_ORDER_ABILITIES.get(abs[i].name);
    if (!differs || !card) continue;
    if (!hasAbilityFn(card.name, abs[i].name, i)) continue;
    if (!isAbilityHolderEffective(st, d, card, idx, abs[i].name, 'bench', pool)) continue;
    if (!differs(st, idx, pool)) continue;
    return { abilityName: abs[i].name, abIdx: i, cardName: card.name };
  }
  return null;
}
/** 「先用特性」：標記本回合已用（同 resolve-retreat-to-bench-ability-prompt），直接發動特性。 */
export function fireSwitchRetreatAbility(st: GameState, idx: 0 | 1, demotedIid: string, info: SwitchOrderInfo, pool: Map<string, Card>): GameState {
  const fn = getAbilityFn(info.cardName, info.abilityName, info.abIdx);
  const inst = st.players[idx].bench.find(c => c.iid === demotedIid);
  if (!fn || !inst || inst.abilityUsedThisTurn) return st;
  const marked = updatePlayer(st, idx, pl => ({
    ...pl, bench: pl.bench.map(c => c.iid === demotedIid ? { ...c, abilityUsedThisTurn: true } : c),
  }));
  return fn(marked, idx, pool, { ...inst, abilityUsedThisTurn: true });
}
/** 問順序的選擇視窗（兩張卡共用同一份文字）。 */
export function switchRetreatOrderPending(st: GameState, idx: 0 | 1, label: string, effectKey: string, info: SwitchOrderInfo, params: Record<string, unknown>): GameState {
  return withPending(addLog(st, `${label}：「${info.abilityName}」與改附能量同時可以處理 ⇒ 由持有人選擇順序（站長裁定）`, idx), {
    type: 'modal-choice', actorIdx: idx, sourcePlayerIdx: idx, minCount: 1, maxCount: 1, effectKey,
    params: {
      label: `${label}：選擇處理順序`, ...params, ...info,
      options: [
        { id: 'trainer-first', text: `先改附能量（之後再決定要不要使用「${info.abilityName}」）` },
        { id: 'ability-first', text: `先使用「${info.abilityName}」，再改附能量（可以連剛附上的能量一起改附）` },
      ],
    },
  });
}
// <<< v6548-switch-retreat-order

// 精靈球 — 擲硬幣，正面則從牌庫選 1 張寶可夢加手牌（物品）
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「擲1次硬幣若為正面，則從自己的牌庫選擇1張寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。
reg('精靈球', (st, idx, pool) => {
  const r = flipCoinsWithLog(st, 1, '精靈球', idx);
  if (!r.heads) return addLog(r.state, '精靈球：反面 → 什麼都沒發生', idx);
  st = addLog(r.state, '精靈球：正面 → 從牌庫選 1 張寶可夢加手牌', idx);
  // v2.993：卡面寫「選 1 張」mandatory；牌庫無寶可夢時允許 Pass
  const hasPoke = st.players[idx].deck.some(c => pool.get(c.cardId)?.supertype === 'Pokemon');
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Pokemon', minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',
  });
});

// 寶可夢捕捉器 — 擲硬幣，正面則選對手備戰與戰鬥寶可夢互換（物品）
// ⭐v6.771（站長 2026-12-27 判定第 9、⑩ 題）：免疫（緊張感/融合為雪）的備戰可以選、選了不換；只剩牠們時也可以使用（照樣擲幣）
regTrainerTargets('寶可夢捕捉器', 'item', 'bench');
regG('寶可夢捕捉器', (st, idx, pool) => trainerTargets('寶可夢捕捉器', st, idx, pool).validIids.length > 0);
reg('寶可夢捕捉器', (st, idx, pool) => {
  const r = flipCoinsWithLog(st, 1, '寶可夢捕捉器', idx);
  if (!r.heads) return addLog(r.state, '寶可夢捕捉器：反面 → 什麼都沒發生', idx);
  const oppIdx = (1 - idx) as 0 | 1;
  st = r.state;
  const t = trainerTargets('寶可夢捕捉器', st, idx, pool);
  if (t.validIids.length === 0) return addLog(st, '寶可夢捕捉器：正面，但對手沒有備戰寶可夢', idx);
  st = addLog(st, '寶可夢捕捉器：正面 → 選對手備戰與戰鬥寶可夢互換', idx);
  return withPending(st, {
    type: 'opp-bench-choose', actorIdx: idx, sourcePlayerIdx: oppIdx,
    minCount: 1, maxCount: 1, effectKey: 'gust-opp', params: trainerTargetParams('寶可夢捕捉器', t),
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H1 — H 標批次實裝：狀態附加類攻擊（~25 張）
// ══════════════════════════════════════════════════════════════════════════════

/**
 * v2.91：檢查指定 CardInstance 是否對「混亂」免疫。
 * 目前只有 呆呆獸｜憨憨臉（卡面：「這隻寶可夢不會【混亂】」）。
 */
export function isConfusionImmune(
  /** ⭐ v6.204：新增 state/ownerIdx —— 憨憨臉是 passive 特性，被消除時就不再免疫【混亂】。 */
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null,
  pool: Map<string, Card>,
): boolean {
  if (!inst) return false;
  // ⭐ v6.204：呆呆獸（J）= Basic /【超】/ 非規則寶可夢 ⇒ 熔岩洞・監視塔・初始化・黏著束縛
  //   都打不到它；打得到的是招式版暗夜羽擊與 passive 振翼髮｜暗夜羽擊。
  //   全部 5 個呼叫端傳的都是某一方的**戰鬥位**實體，location 交給中央述詞自己推。
  return _v6196HasEffAbilByInst(state, ownerIdx, inst, pool, '憨憨臉');
}

/**
 * v2.92：檢查防禦方（戰鬥寶可夢）是否因附帶「硬岩【鬥】能量」而免疫對手招式效果。
 * 卡面：「附有這張卡的【鬥】寶可夢不會受到對手的寶可夢使用招式的效果的影響。
 *        （已經受到的效果不會消除。）」
 * 規則：
 *   - 已經施加的效果（例如目前的【中毒】）不會因附上此卡而消除 — 僅在效果施加時阻擋。
 *   - 「招式的效果」不含招式本身的傷害（此能量只擋效果）；呼叫端的
 *     regPost/statusPost 會 check 這個 shield 再決定是否施加。
 *   - 僅防禦方卡本體為 pokemonType === 'Fighting' 時才成立（卡面明寫「【鬥】寶可夢」）。
 *
 * v2.138 擴充：加入「薄霧能量」— 卡面「附有的寶可夢不受對手招式效果影響」，無屬性條件。
 *
 * 呼叫時機：defender-targeting POST effect（statusPost、coinStatusPost 等）在施加前檢查。
 */
function hasEffectShield(inst: CardInstance | null, pool: Map<string, Card>): boolean {
  if (!inst) return false;
  // 薄霧能量 — 無屬性條件，附了就免疫
  if (inst.energyAttached.some(e => pool.get(e.cardId)?.name === '薄霧能量')) return true;
  // v2.150 皇帝之勢（帝王拿波ex）— 寶可夢本身的特性，不會受到對手招式效果的影響
  const card = pool.get(inst.cardId);
  if (card?.abilities?.some(a => a.name === '皇帝之勢')) return true;
  // 硬岩【鬥】能量 — 限【鬥】寶可夢（pokemonType === 'Fighting'）附有此能量時免疫
  // 官網卡面：「附有這張卡的【鬥】寶可夢不會受到對手的寶可夢使用招式的效果的影響。」
  // 只檢查 pokemonType，不擴展到其他屬性+硬岩的組合（Fire+硬岩不享有免疫）。
  if (!card) return false;
  const hasHardRock = inst.energyAttached.some(e => pool.get(e.cardId)?.name === '硬岩【鬥】能量');
  if (!hasHardRock) return false;
  return card.pokemonType === 'Fighting';
}

/**
 * v2.90 「招式效果免疫」declarative tag map
 *
 * 設計：未來新增「免疫招式效果」的卡（特殊能量 / 特性 / Tool）只要往本 map .set() 一行即可，
 *      canApplyAttackEffectToTarget 會自動檢查所有註冊項。
 *
 * kind 列舉：
 *   - 'energy-on-target'  — 目標身上附有此名稱的能量（薄霧能量、硬岩【鬥】能量）
 *   - 'self-ability'      — 目標自身擁有此名稱的特性（帝王拿波ex 皇帝之勢）
 *   - 'field-ability'     — defender 場上有此名稱特性（火箭隊的急凍鳥 抵抗之幕）
 *
 * filter（可選）：
 *   - requireType: 目標寶可夢屬性必須相符（硬岩【鬥】只保護【鬥】寶可夢）
 *   - targetFilter: 'BasicRocket' — 目標必須是【基礎】火箭隊（抵抗之幕）
 *
 * 不在本 map 內的免疫機制：
 *   - 純樸（v6.538 起為骨紋巨聲鱷的特性，走下方 ATTACK_EFFECT_IMMUNITY self-ability；舊旗標已退休）
 *   - 陳舊的背蓋化石（fossilOnField）— engine ATTACK_POST 直接 short-circuit
 *   - 對戰圓形 / 太晶 / 花之帷幔 — resolveBenchGuard 處理（限備戰目標）
 */
export type AttackEffectImmunityKind =
  | 'energy-on-target'
  | 'self-ability'
  | 'field-ability';

export interface AttackEffectImmunityRule {
  kind: AttackEffectImmunityKind;
  requireType?: EnergyType;       // 限制目標寶可夢屬性（如 Fighting）
  targetFilter?: 'BasicRocket';   // 額外限制目標類別
}

/**
 * ⭐⭐⭐ v6.358 站長裁定 D-9：「**招式**的效果」免疫**不該**擋住「**特性**的效果」。
 *
 * 站長裁定逐字：
 *   「耿鬼ex的死亡宣告是『特性』的效果，不該被只寫『不會受到對手寶可夢的「招式」的效果影響』
 *     的內容擋住，請修正」
 *
 * 官方也是把兩者當**兩個不同的來源**在寫的（PTCG RULES/PTCG_RULES.md）：
 *   ・L1669：「因**特性**『咒詛炸彈』的效果，彷徨夜靈也會[昏厥]」
 *   ・L2544：「由於超級耿鬼ex是因**招式的效果**[昏厥]的，特性『影藏』的效果不會生效」
 *   ・L2308–L2309（⭐**直接判例**，就是本表的 A 類）：
 *       Q「對手的戰鬥場上放置有物品卡『陳舊的背蓋化石』時，可以使用火神蛾的**特性**
 *         『熱浪鱗粉』，從手牌丟棄基本【火】能量卡嗎？」 A「可以。」
 *       ——「陳舊的背蓋化石」卡面只寫「不會受到對手的寶可夢使用**招式**的效果的影響」，
 *         官方確認它擋不住**特性**的效果。
 *
 * ⭐⭐ 判準只有這一份（IRON_RULES Rule 38）：**每一筆免疫登記自己宣告它擋哪些來源**，
 *    而且來源分類由**卡面**決定。任何地方都不准再包第二層 bypass／特例。
 * ⚠ `source` 預設 'attack' ⇒ 既有全部呼叫端一個字都不用改、行為逐字不變。
 * ⚠ **fail-closed**：查無登記 ⇒ 視同「兩者都擋」（維持 BASE 舊行為），絕不無聲放行。
 * ⚠ 「不會受到招式的**傷害**」與「不會受到招式的**效果**」是**兩件事**；
 *   本表只決定「**效果**」這一維要不要擋，傷害那一維由 PASSIVE_IMMUNITY／各自管線負責。
 *
 * 分類（逐筆去 static/cards 抓台灣官方卡面逐字，見每一筆的 face）：
 *   A 只寫「…招式的效果…」        ⇒ blocks: ['attack']
 *   B 只寫「…特性的效果…」        ⇒ blocks: ['ability']          （目前**沒有**這一類）
 *   C 寫「招式**與/或**特性…」或沒限定 ⇒ blocks: ['attack', 'ability']
 */
export type EffectSource = 'attack' | 'ability';

export interface EffectSourceImmunityDecl {
  /** 卡面出處：static/cards 的 card.name（守衛拿它逐字比對） */
  readonly card: string;
  /** 逐字文字所在欄位：寶可夢＝abilities[].effect / attacks[].effect；訓練家・能量＝rulesText */
  readonly field: 'ability' | 'attack' | 'rulesText';
  /**
   * field 為 ability / attack 時的**特性名／招式名**。
   * ⚠ 同名不同卡是常態（同一個卡名的不同印刷可能印著完全不同的特性），
   *   守衛用「卡名 ＋ 這個 member 名」鎖定要比對的那一欄，才不會抓到隔壁那張。
   */
  readonly member?: string;
  /** ⭐台灣官方卡面**逐字**（守衛確認它真的出現在該欄位裡；卡面改版／抓錯印刷會翻紅） */
  readonly face: string;
  /** 卡面判定：這一筆擋哪些「效果來源」 */
  readonly blocks: readonly EffectSource[];
}

export const EFFECT_SOURCE_IMMUNITY = new Map<string, EffectSourceImmunityDecl>([
  // ── A 類：卡面只寫「招式的效果」⇒ 只擋 'attack' ─────────────────────────────
  ['陳舊的背蓋化石', {
    card: '陳舊的背蓋化石', field: 'ability', member: '背蓋守護',
    face: '這隻寶可夢不會受到對手的寶可夢使用招式的效果的影響。',
    blocks: ['attack'],
  }],
  ['薄霧能量', {
    card: '薄霧能量', field: 'rulesText',
    face: '附有這張卡的寶可夢不會受到對手的寶可夢使用招式的效果的影響。（已經受到的效果不會消除。）',
    blocks: ['attack'],
  }],
  ['硬岩【鬥】能量', {
    card: '硬岩【鬥】能量', field: 'rulesText',
    face: '附有這張卡的【鬥】寶可夢不會受到對手的寶可夢使用招式的效果的影響。（已經受到的效果不會消除。）',
    blocks: ['attack'],
  }],
  ['皇帝之勢', {
    card: '帝王拿波ex', field: 'ability', member: '皇帝之勢',
    face: '這隻寶可夢不會受到對手的寶可夢使用招式的效果的影響。',
    blocks: ['attack'],
  }],
  // ⭐v6.538：骨紋巨聲鱷｜純樸 改為特性（原本是「招式＋immuneToAttackEffectsThisTurn 旗標」，旗標整組退休）
  ['純樸', {
    card: '骨紋巨聲鱷', field: 'ability', member: '純樸',
    face: '這隻寶可夢不會受到對手的寶可夢使用招式的效果的影響。',
    blocks: ['attack'],
  }],
  ['璀璨鱗片', {
    card: '美納斯ex', field: 'ability', member: '璀璨鱗片',
    face: '這隻寶可夢不會受到對手的「太晶」寶可夢招式的傷害與效果的影響。',
    blocks: ['attack'],
  }],
  ['抵抗之幕', {
    card: '火箭隊的急凍鳥', field: 'ability', member: '抵抗之幕',
    face: '不會受到對手的寶可夢使用招式的效果的影響。（已經受到的效果不會消除。）',
    blocks: ['attack'],
  }],
  ['全能硬殼', {
    card: '肋骨海龜', field: 'ability', member: '全能硬殼',
    face: '這隻寶可夢不會受到對手的身上附有特殊能量卡的寶可夢招式的傷害與效果的影響。',
    blocks: ['attack'],
  }],
  // ── A 類（per-turn 旗標）：旗標本身就是一筆登記，餵它的卡全部同一句型 ──────────
  ['immuneToAllAttackThisTurn', {
    // 飛翔（咕咕鴿／喇叭啄鳥）・躲藏（雪吞蟲／小灰怪／百合根娃娃／瑪力露／粉蝶蛹）・
    // 要害斬（具甲武者）・高速移動（電海燕／音波龍）・躍起閃避（赫普的小木靈）・暗影側踢（瑪夏多）…
    card: '雪吞蟲', field: 'attack', member: '躲藏',
    face: '擲1次硬幣若為正面，則在下個對手的回合，這隻寶可夢不會受到招式的傷害與效果的影響。',
    blocks: ['attack'],
  }],
  ['immuneToExAttackThisTurn', {
    card: '阿塞蘿拉的惡作劇', field: 'rulesText',
    face: '那隻寶可夢不會受到對手的「寶可夢【ex】」招式的傷害與效果的影響。',
    blocks: ['attack'],
  }],
  // ── C 類：卡面寫「招式**與**特性」⇒ 兩者都擋 ────────────────────────────────
  ['化隱', {
    card: '斯魔茶', field: 'ability', member: '化隱',
    face: '這隻寶可夢不會受到對手的招式與特性的效果的影響。',
    blocks: ['attack', 'ability'],
  }],
]);

/**
 * ⭐v6.358 **唯一**的來源判準：這一筆免疫登記擋不擋 `source` 這個效果來源？
 * ⚠ 查無登記 ⇒ fail-closed 回 true（照擋 = BASE 舊行為），不會無聲放行。
 */
export function effectSourceBlocks(key: string, source: EffectSource): boolean {
  const d = EFFECT_SOURCE_IMMUNITY.get(key);
  if (!d) return true;
  return d.blocks.includes(source);
}

export const ATTACK_EFFECT_IMMUNITY = new Map<string, AttackEffectImmunityRule>([
  // 特殊能量
  ['薄霧能量',         { kind: 'energy-on-target' }],
  ['硬岩【鬥】能量',   { kind: 'energy-on-target', requireType: 'Fighting' }],
  // 自身特性
  ['皇帝之勢',         { kind: 'self-ability' }],
  ['純樸',             { kind: 'self-ability' }],   // ⭐v6.538 骨紋巨聲鱷（站長 10-12 裁定 2：改成特性）
  // v5.854 美納斯ex｜璀璨鱗片 — 卡面「不受太晶寶可夢招式的傷害與效果」；傷害側已在 PASSIVE_IMMUNITY,
  //   效果側補此 self-ability entry(attacker=太晶 的 special-case 在 canApplyAttackEffectToTarget)。
  ['璀璨鱗片',         { kind: 'self-ability' }],
  // 場上特性
  ['抵抗之幕',         { kind: 'field-ability', targetFilter: 'BasicRocket' }],
]);

/**
 * v2.90 「招式效果」分類 informational tag
 *
 * 標記每個 attack 的 POST 屬性，協助未來 audit / debug / 玩家提示：
 *
 * - ATTACK_EFFECT_ONLY: 純招式效果（regPre damage = 0，全部效果走 regPost），如：
 *     胡地|手之力量、來悲粗茶ex|熬返
 *
 * - ATTACK_DAMAGE_PLUS_EFFECT: 招式傷害 + 招式效果混合，如：
 *     多龍巴魯托ex|幻影奇襲（200 傷害 + 6 指示物）
 *     奧利瓦ex|油之機關槍（0 + 6×20 指示物，但分類為混合因為傷害以指示物形式表達）
 *
 * 兩個 set 是 informational，不直接驅動行為。免疫檢查仍由 ATTACK_EFFECT_IMMUNITY 走。
 */
export const ATTACK_EFFECT_ONLY = new Set<string>([
  '胡地|手之力量',
  '來悲粗茶ex|熬返',
]);

export const ATTACK_DAMAGE_PLUS_EFFECT = new Set<string>([
  '多龍巴魯托ex|幻影奇襲',
  '奧利瓦ex|油之機關槍',
]);

/**
 * v2.89/v2.90 統一檢查：「招式效果」是否可施加於指定目標寶可夢。
 *
 * PTCG 規則區分：
 *   - 招式傷害（attack-damage）— 卡面有列傷害值（如 210），走 weakness/resistance/減傷管線
 *   - 招式效果（attack-effect）— 卡面文字描述的效果（放傷害指示物、施加狀態、棄能量等）
 *
 * 本 helper 走 ATTACK_EFFECT_IMMUNITY map declarative 檢查（v2.90 重構）。
 *
 * 使用時機：在「直接放傷害指示物 / 對 defender 施加效果」的招式 regPost 或 resolver 中，
 *           實際對 target 加 damage 前呼叫。回傳 blocked: true 時應 log 並 skip 該目標。
 *
 * 真實案例：
 *   - 胡地｜手之力量（手牌張數×2 個指示物 → 對手戰鬥場）
 *   - 來悲粗茶ex｜熬返（草能量×2 個指示物 → 對手選 1 隻）
 *   - 多龍巴魯托ex｜幻影奇襲（6 個指示物 → 對手備戰自由分配；200 傷害不受此影響）
 *   - 奧利瓦ex｜油之機關槍（6×20 → 對手任意自由分配）
 *   - cursed-bomb（彷徨夜靈/黑夜魔靈 等：N 個指示物 → 任選對手）
 *
 * @deprecated v4.5+ 起新 caller 請改用 `canApplyEffectToTarget(state, idx, target, card, kind, pool, {isBench})`。
 *
 * 此 helper 只擋 ATTACK_EFFECT_IMMUNITY map（薄霧能量 / 抵抗之幕 / 皇帝之勢 / 全能硬殼 /
 * 硬岩能量 / 化石類）— 卡面寫「招式的效果」類 immunity。
 *
 * ⚠️ 若 source 卡面是「N 點傷害」(attack-damage) 而誤用此 helper，會過度擋（v4.54 修了 4 個招式
 * 因此 bug 過度擋；v4.57 修虛無歸零；v4.58 修大沙風暴）。
 *
 * Unified helper 強制 caller 指定 kind ('attack-damage' / 'attack-effect' / 'ability-effect')，
 * 杜絕此類 kind 弄錯 bug。defense.ts 內部 dispatch 仍可使用本 helper（by design）。
 */
export function canApplyAttackEffectToTarget(
  state: GameState,
  atkIdx: 0 | 1,
  target: CardInstance,
  targetCard: Card | undefined,
  pool: Map<string, Card>,
  // ⭐v6.358 站長裁定 D-9：效果的**來源**。預設 'attack' ⇒ 既有全部呼叫端行為逐字不變。
  //   每一筆免疫擋不擋，一律問 EFFECT_SOURCE_IMMUNITY（唯一判準），不准在外面包 bypass。
  source: EffectSource = 'attack',
): { blocked: true; reason: string } | { blocked: false } {
  // v3.21 陳舊的背蓋化石（H）— 卡面「不會受到對手寶可夢招式的『效果』影響」。
  //   engine.ts ATTACK_POST 階段的 short-circuit 只擋 POST 階段，
  //   但這裡 helper 涵蓋的是「直接放指示物 / 多目標 / 招式效果觸發」等通道
  //   （足球 / 卡害穴 / 多龍巴魯托ex 幻影奇襲 等），
  //   v2.191 漏未處理 → v3.21 在此開頭加 short-circuit 修補。
  //   僅 fossilOnField 即觸發；外部 caller 已保證 target.iid 為當前指定目標。
  // ⭐v6358-D9：官方判例 PTCG_RULES.md L2308–L2309 ——「熱浪鱗粉」（**特性**）不受背蓋化石阻擋。
  if (target.fossilOnField && effectSourceBlocks('陳舊的背蓋化石', source)) {
    const fossilCard = pool.get(target.cardId);
    if (fossilCard?.name === '陳舊的背蓋化石') {
      return { blocked: true, reason: '陳舊的背蓋化石 免疫招式效果' };
    }
  }
  // v5.213：化隱（M5 詛咒娃娃 / 斯魔茶 / 來悲粗茶 / 怨影娃娃）— 不受招式效果（含狀態）
  //   defense.ts L139 unified entry 已有此 check；legacy helper 補一份避免漏 caller。
  // v5.224：加 holder 位置 + 振翼髮暗夜羽擊壓制 check（target 在對手戰鬥場時若被壓制 → 失效）
  // ⭐v6358-D9：化隱卡面寫「招式**與**特性的效果」⇒ C 類，兩種來源都擋（行為不變）。
  if (effectSourceBlocks('化隱', source) && targetCard?.abilities?.some(a => a.name === '化隱')) {
    const dIdxForHy = (1 - atkIdx) as 0 | 1;
    const defActiveHy = state.players[dIdxForHy].active;
    const locHy: 'active' | 'bench' = (defActiveHy && defActiveHy.iid === target.iid) ? 'active' : 'bench';
    if (isAbilityHolderEffective(state, target, targetCard, dIdxForHy, '化隱', locHy, pool)) {
      return { blocked: true, reason: source === 'ability' ? '化隱 免疫特性效果' : '化隱 免疫招式效果' };
    }
  }
  // ⭐v6.427：來源是**特性**時，「不受對手特性效果影響」一律再問中央判準（光之翼…）。
  //   原本這份 legacy 表只登記了化隱 ⇒ 耿鬼ex｜死亡宣告 會讓超級皮可西ex（光之翼）昏厥。
  if (source === 'ability') {
    const _oppAbWhy = oppAbilityEffectBlockReason(state, atkIdx, target, pool, false);   // 效果昏厥＝非放指示物
    if (_oppAbWhy) return { blocked: true, reason: _oppAbWhy };
  }
  // v5.333：per-turn 招式免疫旗標（飛翔/要害斬/躲藏=immuneToAllAttackThisTurn、（純樸 v6.538 起改特性、
  //   不在此）、阿塞蘿拉=immuneToExAttackThisTurn）也納入此 legacy guard，
  //   與 unified canApplyEffectToTarget 一致 — 因 defCantAttackNextPost / defNextAtkReducePost /
  //   悄聲加害 等仍走此 helper。此 helper 永遠是 attack-effect 語境，三者皆擋。
  // ⭐v6358-D9：三個 per-turn 旗標的卡面都只寫「**招式**的…效果」⇒ A 類，只擋 'attack'。
  if (target.immuneToAllAttackThisTurn && effectSourceBlocks('immuneToAllAttackThisTurn', source)) {
    return { blocked: true, reason: '免疫招式的傷害與效果（飛翔/要害斬/躲藏類）' };
  }
  // ⭐v6.538：純樸改為特性 ⇒ 由下方 ATTACK_EFFECT_IMMUNITY 的 self-ability（過特性消除閘）判，旗標退休。
  if (target.immuneToExAttackThisTurn && effectSourceBlocks('immuneToExAttackThisTurn', source)) {
    const atkActiveIm = state.players[atkIdx].active;
    const atkCardIm = atkActiveIm ? pool.get(atkActiveIm.cardId) : undefined;
    if (isPokemonExCard(atkCardIm)) {   // ⭐v6.403 卡面「不會受到對手的「寶可夢【ex】」招式的傷害與效果的影響」
      return { blocked: true, reason: '免疫【ex】招式的傷害與效果（阿塞蘿拉的惡作劇）' };
    }
  }
  const dIdx = (1 - atkIdx) as 0 | 1;
  for (const [name, rule] of ATTACK_EFFECT_IMMUNITY) {
    // ⭐v6358-D9：這一筆擋不擋本次來源，由 EFFECT_SOURCE_IMMUNITY（唯一判準）決定。
    if (!effectSourceBlocks(name, source)) continue;
    if (rule.kind === 'energy-on-target') {
      // 目標身上附有此名稱的能量；若有 requireType，目標屬性必須相符
      // >>> v6402-immunity-require-type
      // ⭐v6.402 硬岩【鬥】能量「附有這張卡的【鬥】寶可夢」＝場上**有效**屬性（中央述詞）。
      //   target 可能是任一邊的場上寶可夢 ⇒ owner 交給 fieldOwnerIdxOf 推，不在此猜。
      if (rule.requireType && !fieldPokemonHasType(state, undefined, target, pool, rule.requireType)) continue;
      // <<< v6402-immunity-require-type
      if (target.energyAttached.some(e => pool.get(e.cardId)?.name === name)) {
        return { blocked: true, reason: `${name} 免疫招式效果` };
      }
    } else if (rule.kind === 'self-ability') {
      // 目標自身擁有此名稱特性
      if (targetCard?.abilities?.some(a => a.name === name)) {
        // v3.06 肋骨海龜｜全能硬殼 special-case — 還需 attacker 身上附有特殊能量才生效
        if (name === '全能硬殼') {
          if (!_v3060AttackerHasSE(state, atkIdx, pool)) continue;
        }
        // v5.854 美納斯ex｜璀璨鱗片 special-case — attacker 須為「太晶」才免疫(卡面條件)。重用
        //   PASSIVE_IMMUNITY.get('璀璨鱗片') 述詞單一來源→傷害側與效果側的太晶判定不漂移。
        if (name === '璀璨鱗片') {
          const _prAtt = state.players[atkIdx].active;
          const _prCard = _prAtt ? pool.get(_prAtt.cardId) : undefined;
          const _prPred = PASSIVE_IMMUNITY.get('璀璨鱗片');
          if (!_prCard || !_prPred || _prPred(_prCard, 1, state, atkIdx, pool, targetCard?.name) !== true) continue;
        }
        // v5.224：target 在對手戰鬥場時若被振翼髮暗夜羽擊壓制 → 特性失效
        const defActiveSelf = state.players[dIdx].active;
        const locSelf: 'active' | 'bench' = (defActiveSelf && defActiveSelf.iid === target.iid) ? 'active' : 'bench';
        if (!isAbilityHolderEffective(state, target, targetCard, dIdx, name, locSelf, pool)) continue;
        return { blocked: true, reason: `${name} 免疫招式效果` };
      }
    } else if (rule.kind === 'field-ability') {
      // defender 場上有此名稱特性 + 目標符合 targetFilter
      // v5.224：iterate 每個 holder 並過濾被振翼髮暗夜羽擊等機制壓制者
      const defender = state.players[dIdx];
      const allDef: Array<{ inst: CardInstance; loc: 'active' | 'bench' }> = [];
      if (defender.active) allDef.push({ inst: defender.active, loc: 'active' });
      for (const b of defender.bench) allDef.push({ inst: b, loc: 'bench' });
      const hasFieldAbility = allDef.some(({ inst, loc }) => {
        const card = pool.get(inst.cardId);
        if (!card?.abilities?.some(a => a.name === name)) return false;
        // v5.224：holder 被壓制（含 active 位置振翼髮）→ 該 holder 不算
        return isAbilityHolderEffective(state, inst, card, dIdx, name, loc, pool);
      });
      // v5.220：抵抗之幕 attack-time snapshot fallback (KO 後 holder 已消失)
      const snapshotFallback = name === '抵抗之幕' && state._attackTimeOppRocketVeil === true;
      // ⭐v6.373 站長裁定 A-3：改走全站唯一的「宣告當時」述詞（原 !live && !snapshot 過寬）。
      if (!isEffectiveAsOfDeclaration(state, dIdx, name, hasFieldAbility, snapshotFallback)) continue;
      // 檢查 targetFilter
      if (rule.targetFilter === 'BasicRocket') {
        if (!isRocketBasicTarget(targetCard)) continue;
      }
      return { blocked: true, reason: `${name} 效果` };
    }
  }
  return { blocked: false };
}

/**
 * v2.175 — Special Energy 狀態免疫判定
 * holder 身上若附有 STATUS_IMMUNE 命中該狀態的特殊能量，回傳 immune（與卡名）。
 */
// >>> v6402-status-immune-ctx
// ⭐v6.402：state **必填** —— 泡沫【水】能量的「附有這張卡的【水】寶可夢」要問場上有效屬性，
//   缺 state 就只能退回印刷屬性 ⇒ 乾脆由 TS 逼每個呼叫端把 state 傳進來。
export function checkSpecialEnergyStatusImmune(
  inst: CardInstance,
  status: SpecialCondition,
  pool: Map<string, Card>,
  state: GameState,
): { immune: true; energyName: string } | { immune: false } {
  const holderCard = pool.get(inst.cardId);
  if (!holderCard) return { immune: false };
  const ctx = specialEnergyHolderCtx(state, undefined, inst, pool);
  for (const e of inst.energyAttached) {
    const ec = pool.get(e.cardId);
    if (!ec) continue;
    const fn = SPECIAL_ENERGY_STATUS_IMMUNE.get(ec.name);
    if (!fn) continue;
    const set = fn(holderCard, ctx);
    if (set.has(status)) return { immune: true, energyName: ec.name };
  }
  return { immune: false };
}
// <<< v6402-status-immune-ctx

/** 祭典會場：身上附有能量卡的寶可夢不會陷入特殊狀態。 */
export function isFestivalVenueStatusProtected(
  state: GameState,
  inst: CardInstance,
  pool: Map<string, Card>,
): boolean {
  // >>> v6410-festival-venue-central-status
  // ⭐v6.410：「場上是不是祭典會場」的判準收斂到 `./festival`（原本全站五份）。
  return hasFestivalVenue(state, pool) && (inst.energyAttached?.length ?? 0) > 0;
  // <<< v6410-festival-venue-central-status
}

/** 祭典會場：雙方身上附有能量卡的寶可夢，將受到的特殊狀態全部恢復。
 *  v5.375：清除時補 log。原本靜默清除，使 支配鎖鏈／阿杏的秘招 等先 log「中毒」、
 *  再被本 sweep 清掉，玩家誤以為狀態真的生效。並擴及 secondaryStatus／tertiaryStatus
 *  三槽（卡面「特殊狀態全部恢復」＝含雙／三重狀態）。 */
export function clearFestivalVenueProtectedStatuses(
  state: GameState,
  pool: Map<string, Card>,
): GameState {
  // >>> v6410-festival-venue-central-clear
  if (!hasFestivalVenue(state, pool)) return state;
  // <<< v6410-festival-venue-central-clear

  // 特殊狀態 → 中文標籤（log 用）
  const STATUS_LABEL: Record<SpecialCondition, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
  const cleared: string[] = []; // 收集被恢復的寶可夢描述，事後一次補 log

  // 單一實例：身上有能量 + 任一狀態槽有特殊狀態 → 三槽全清，並記錄供 log
  const clean = (inst: CardInstance): CardInstance => {
    if ((inst.energyAttached?.length ?? 0) === 0) return inst;
    if (!inst.status && !inst.secondaryStatus && !inst.tertiaryStatus) return inst;
    const labels: string[] = [];
    for (const s of [inst.status, inst.secondaryStatus, inst.tertiaryStatus]) {
      if (s) labels.push(STATUS_LABEL[s] ?? s);
    }
    const name = pool.get(inst.cardId)?.name ?? '寶可夢';
    cleared.push(`${name}（${labels.join('、')}）`);
    return { ...inst, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined };
  };

  let changed = false;
  const players = state.players.map((player) => {
    let nextPlayer = player;
    if (player.active) {
      const na = clean(player.active);
      if (na !== player.active) {
        nextPlayer = { ...nextPlayer, active: na };
        changed = true;
      }
    }
    const bench = nextPlayer.bench.map((pk) => clean(pk));
    if (bench.some((pk, i) => pk !== nextPlayer.bench[i])) {
      nextPlayer = { ...nextPlayer, bench };
      changed = true;
    }
    return nextPlayer;
  }) as [PlayerState, PlayerState];

  if (!changed) return state;
  let next: GameState = { ...state, players };
  // 補 log：澄清「特殊狀態被祭典會場恢復」而非真的附加成功
  if (cleared.length > 0) {
    next = addLog(next, `🎪 祭典會場：${cleared.join('、')} 身上附有能量卡，特殊狀態全部恢復`, null);
  }
  return next;
}

/** v4.996: 附特殊能量後若 holder 被 SPECIAL_ENERGY_STATUS_IMMUNE 命中，
 *  清掉身上已有的 status / secondaryStatus（卡面後半句「全部恢復」）。
 *  類似 clearFestivalVenueProtectedStatuses 但 holder-scoped（per-Pokemon 的能量決定）。
 *  Usage: 在 ATTACH_ENERGY handler 跑完所有 hook 後呼叫一次 sweep 自方場面。
 */
export function clearSpecialEnergyProtectedStatuses(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): GameState {
  const player = state.players[idx];
  let changed = false;

  function cleanInst(inst: CardInstance | null): CardInstance | null {
    if (!inst) return inst;
    const holderCard = pool.get(inst.cardId);
    if (!holderCard) return inst;
    const immuneSet = new Set<SpecialCondition>();
    // >>> v6402-clear-status-ctx
    // ⭐v6.402：ctx 在**迴圈外**算一次（與「是哪一張能量」無關；放進迴圈會讓每張能量
    //   重跑一次全場特性掃描 —— 審查 Y5）。
    const _v6402ClearCtx = specialEnergyHolderCtx(state, idx, inst, pool);
    // <<< v6402-clear-status-ctx
    for (const e of inst.energyAttached) {
      const ec = pool.get(e.cardId);
      if (!ec) continue;
      const fn = SPECIAL_ENERGY_STATUS_IMMUNE.get(ec.name);
      if (!fn) continue;
      for (const s of fn(holderCard, _v6402ClearCtx)) immuneSet.add(s);
    }
    if (immuneSet.size === 0) return inst;
    let result = inst;
    if (inst.status && immuneSet.has(inst.status as SpecialCondition)) {
      result = { ...result, status: undefined };
      changed = true;
    }
    if (inst.secondaryStatus && immuneSet.has(inst.secondaryStatus as SpecialCondition)) {
      result = { ...result, secondaryStatus: undefined };
      changed = true;
    }
    // v5.856：補第三狀態槽 tertiaryStatus（三狀態制：睡眠+中毒+灼傷）——原漏 tertiary,泡沫【水】能量
    //   卡面「將受到的特殊狀態全部恢復」時第三槽灼傷不被清(玩家可重現)。與 status/secondary 一致逐槽比對 immuneSet。
    if (inst.tertiaryStatus && immuneSet.has(inst.tertiaryStatus as SpecialCondition)) {
      result = { ...result, tertiaryStatus: undefined };
      changed = true;
    }
    return result;
  }

  const newActive = cleanInst(player.active);
  const newBench = player.bench.map(cleanInst).filter((c): c is CardInstance => !!c);

  if (!changed) return state;
  const players = [...state.players] as [PlayerState, PlayerState];
  players[idx] = { ...player, active: newActive, bench: newBench };
  return { ...state, players };
}

/** 讓對手戰鬥寶可夢陷入指定狀態的 POST effect */
/**
 * v4.965：套用新狀態到 active 寶可夢，正確處理 status / secondaryStatus 兩格。
 *
 * PTCG 規則（與 types.ts:90-103 約定一致）：
 *   - 行動類狀態（asleep/confused/paralyzed）三者互斥，永遠放 status 主格
 *   - 傷害類狀態（poisoned/burned）兩者互斥
 *   - 1 行動類 + 1 傷害類**可共存**（中毒+混亂、灼傷+睡眠等）
 *
 * 之前多處直接 `{ ...active, status: newStatus }` 蓋掉原狀態 — 違反規則。
 * 例：寶可夢中毒（status='poisoned'）被暗黑鈴混亂 → 應該變 (confused, poisoned)
 * 而不是把中毒蓋掉。
 *
 * 用法：`active = applyStatusToActive(active, 'confused');`
 */
export function applyStatusToActive(active: CardInstance, newStatus: SpecialCondition): CardInstance {
  // v5.679：每次施加【混亂】先清除上一次的「混亂自傷指示物覆蓋」(電燈怪錯亂閃光=8)，
  //   一般混亂回預設 3 個(30)；錯亂閃光在套用混亂【之後】再設 8（見其 regPost）。
  if (newStatus === 'confused' && active.confusionSelfDamageCounters != null) {
    active = { ...active, confusionSelfDamageCounters: undefined };
  }
  // ⭐v6.528 官方 Q&A（PTCG_RULES L2978，叉字蝠｜毒音波 × 超級毒藻龍ex｜致死猛毒）：對「放置16個傷害指示物的[中毒]」再使用毒音波，
  //   寶可夢檢查放「1個」——「放置1個傷害指示物的[中毒]將覆蓋原有狀態」。⇒ 每次重新施加【中毒】先清掉上一次的
  //   中毒變體（poisonDamagePerCheckup），要變體的呼叫端在套用【之後】再設（applyStatusToOppActive／SelfActive 的 opts）。
  if (newStatus === 'poisoned' && active.poisonDamagePerCheckup != null) {
    active = { ...active, poisonDamagePerCheckup: undefined };
  }
  // v5.295: 三槽配置 — PTCG 規則允許行動類+中毒+灼傷 3 個並存
  const isNewAction = newStatus === 'asleep' || newStatus === 'confused' || newStatus === 'paralyzed';
  const isNewDamage = newStatus === 'poisoned' || newStatus === 'burned';
  const prev = active.status;
  const prevSec = active.secondaryStatus;
  const prevTer = active.tertiaryStatus;

  if (isNewAction) {
    // 行動類三者互斥 — 替換現有行動類 (status 主格), 保留傷害類兩槽
    // 若 prev 是傷害類 → 把 prev 搬到空的傷害槽 (避免覆蓋)
    const isPrevAction = prev === 'asleep' || prev === 'confused' || prev === 'paralyzed';
    if (isPrevAction) {
      // 簡單替換 status, 傷害類兩槽 (sec/ter) 都不動
      return { ...active, status: newStatus, secondaryStatus: prevSec, tertiaryStatus: prevTer };
    }
    // prev 是傷害類或空 → 把 prev 搬到任一空的傷害槽 (sec 優先)
    if (prev) {
      if (!prevSec) {
        return { ...active, status: newStatus, secondaryStatus: prev, tertiaryStatus: prevTer };
      } else if (!prevTer) {
        return { ...active, status: newStatus, secondaryStatus: prevSec, tertiaryStatus: prev };
      }
      // 兩傷害槽都滿 (理論不該發生因為只有 poisoned/burned 兩種) — 直接覆蓋 prev
    }
    return { ...active, status: newStatus, secondaryStatus: prevSec, tertiaryStatus: prevTer };
  }

  if (isNewDamage) {
    // 傷害類: 三槽掃描 — 若已有同名狀態, 不重複加
    if (prev === newStatus || prevSec === newStatus || prevTer === newStatus) {
      return active;
    }
    // 找空槽優先順序: status (若無行動類佔位) > secondaryStatus > tertiaryStatus
    if (!prev) {
      return { ...active, status: newStatus };
    }
    // status 被行動類或別的傷害類佔
    if (!prevSec) {
      return { ...active, secondaryStatus: newStatus };
    }
    if (!prevTer) {
      return { ...active, tertiaryStatus: newStatus };
    }
    // 三槽都滿 — 理論不該發生 (最多 1 行動類 + 2 傷害類, 已 3 槽), fallback: 不變
    return active;
  }

  // 其他 (不該到), fallback
  return active;
}

export function statusPost(status: 'poisoned' | 'burned' | 'asleep' | 'confused' | 'paralyzed'): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const def = { ...players[dIdx] };
    if (!def.active) return state;
    const defName = pool.get(def.active.cardId)?.name ?? '?';
    // v2.91：憨憨臉免疫混亂
    if (status === 'confused' && isConfusionImmune(state, dIdx, def.active, pool)) {
      return addLog(state, `${defName}｜憨憨臉：免疫【混亂】`, aIdx);
    }
    // v2.992：不眠（咕咕）— 免疫睡眠
    if (status === 'asleep' && isSleepImmune(state, dIdx, def.active, pool)) {
      return addLog(state, `${defName}｜不眠：免疫【睡眠】`, aIdx);
    }
    // v2.91：統一走 attack-effect immunity helper — 涵蓋薄霧能量 / 硬岩【鬥】能量 /
    // 皇帝之勢 / 抵抗之幕（基礎火箭隊）。
    // v5.213：改用 unified canApplyEffectToTarget(kind='attack-effect') — legacy
    //   canApplyAttackEffectToTarget 沒包含化隱 check，導致 M5 詛咒娃娃/斯魔茶等
    //   被狀態 attack（如險惡門牙）攻擊時化隱沒擋住中毒等狀態附加（Wilson 報告）。
    if (def.active) {
      const defCardForGuard = pool.get(def.active.cardId);
      const guardSP = canApplyEffectToTarget(state, aIdx, def.active, defCardForGuard, 'attack-effect', pool);
      if (guardSP.blocked) {
        const defName2 = pool.get(def.active.cardId)?.name ?? '?';
        return addLog(state, `${defName2}｜${guardSP.reason}`, aIdx);
      }
    }
    // v2.175：泡沫【水】能量 — 對指定狀態免疫
    const immune = checkSpecialEnergyStatusImmune(def.active, status, pool, state);  // ⭐v6.402 state 必填
    if (immune.immune) {
      const statusLabelImmune: Record<string, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
      return addLog(state, `${defName}｜${immune.energyName}：免疫【${statusLabelImmune[status]}】`, aIdx);
    }
    const statusLabelMap: Record<string, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
    if (isFestivalVenueStatusProtected(state, def.active, pool)) {
      return addLog(state, `${defName}｜祭典會場：免疫【${statusLabelMap[status]}】`, aIdx);
    }
    // v4.965: 用 applyStatusToActive 正確處理 status / secondaryStatus 兩格（保留共存狀態）
    def.active = applyStatusToActive(def.active, status);
    players[dIdx] = def;
    return addLog({ ...state, players }, `${defName} 陷入【${statusLabelMap[status]}】`, aIdx);
  };
}

/**
 * v5.444 中央上特殊狀態函式（一勞永逸）。
 * 所有「對【對手】戰鬥寶可夢施加特殊狀態」的招式 / 特性 / 效果都應走此函式，
 * 統一檢查全部免疫來源後才施加，避免各自 inline 漏判（化隱被波爾凱尼恩ex燒灼蒸汽
 * 灼傷的 bug 根因）。
 *
 * 免疫檢查順序（涵蓋全部來源）：
 *   1. 憨憨臉（混亂免疫，與來源無關）
 *   2. 不眠（睡眠免疫，與來源無關）
 *   3. canApplyEffectToTarget(kind) — kind='attack-effect'(招式) / 'ability-effect'(特性)：
 *        化隱（擋招式+特性效果）、純樸 / 薄霧 / 皇帝之勢 / 抵抗之幕（只擋招式效果）、
 *        對戰圓形競技場 等中央關卡一次到位。
 *   4. 泡沫【水】等特殊能量狀態免疫（per-status，與來源無關）
 *   5. 祭典會場（與來源無關）
 *
 * ⚠ 道具 / 訓練家卡（暗黑鈴、火箭隊的催眠裝置等）造成的狀態【不適用】化隱／純樸
 *   （化隱卡面只擋「對手的招式或特性的效果」），那類請勿改走 ability/attack-effect。
 *
 * @param kind 'attack-effect'（招式造成）或 'ability-effect'（特性造成）
 * @param label log 前綴（招式 / 特性名）
 * @param poisonDamagePerCheckup 強化中毒每次寶可夢檢查的傷害量（致死猛毒 160 等）
 */
export function applyStatusToOppActive(
  state: GameState,
  srcIdx: 0 | 1,
  status: SpecialCondition,
  pool: Map<string, Card>,
  // v5.674：新增 'item-effect' — 道具/訓練家卡造成的狀態。
  //   道具效果【不會】被化隱／純樸／光之翼等「對手招式或特性效果」免疫擋（卡面只擋招式/特性），
  //   故 item-effect 時跳過 canApplyEffectToTarget 那關；但憨憨臉/不眠/特殊能量/祭典會場
  //   屬「來源無關」的狀態免疫，對任何來源（含道具）都生效，照常套用。
  opts: { kind: 'attack-effect' | 'ability-effect' | 'item-effect'; label?: string; poisonDamagePerCheckup?: number } = { kind: 'attack-effect' },
): GameState {
  const dIdx = (1 - srcIdx) as 0 | 1;
  const def = state.players[dIdx];
  if (!def.active) return state;
  const defName = pool.get(def.active.cardId)?.name ?? '?';
  const prefix = opts.label ? `${opts.label}：` : '';
  const statusLabel: Record<string, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
  // 1. 憨憨臉 — 混亂免疫
  if (status === 'confused' && isConfusionImmune(state, dIdx, def.active, pool)) {
    return addLog(state, `${prefix}${defName}｜憨憨臉：免疫【混亂】`, srcIdx);
  }
  // 2. 不眠 — 睡眠免疫
  if (status === 'asleep' && isSleepImmune(state, dIdx, def.active, pool)) {
    return addLog(state, `${prefix}${defName}｜不眠：免疫【睡眠】`, srcIdx);
  }
  // 3. 統一免疫關卡（化隱 / 純樸 / 薄霧 / 皇帝之勢 / 抵抗之幕 / 對戰圓形 …）
  //    僅招式/特性來源適用；道具來源（item-effect）跳過——化隱等卡面只擋「對手招式或特性效果」。
  if (opts.kind !== 'item-effect') {
    // v6.029：此 helper 的效果恒為「附加特殊狀態」，不是放置傷害指示物 → 對戰圓形不該擋。
    const guard = canApplyEffectToTarget(state, srcIdx, def.active, pool.get(def.active.cardId), opts.kind, pool, { counterPlacement: false });
    if (guard.blocked) {
      return addLog(state, `${prefix}${defName}｜${guard.reason}`, srcIdx);
    }
  }
  // 4. 泡沫【水】等特殊能量狀態免疫
  const seImmune = checkSpecialEnergyStatusImmune(def.active, status, pool, state);  // ⭐v6.402b
  if (seImmune.immune) {
    return addLog(state, `${prefix}${defName}｜${seImmune.energyName}：免疫【${statusLabel[status]}】`, srcIdx);
  }
  // 5. 祭典會場
  if (isFestivalVenueStatusProtected(state, def.active, pool)) {
    return addLog(state, `${prefix}${defName}｜祭典會場：免疫【${statusLabel[status]}】`, srcIdx);
  }
  // 施加狀態（applyStatusToActive 正確處理 status / secondaryStatus 雙格共存）
  let newActive = applyStatusToActive(def.active, status);
  if (status === 'poisoned' && opts.poisonDamagePerCheckup) {
    newActive = { ...newActive, poisonDamagePerCheckup: opts.poisonDamagePerCheckup };
  }
  const players = [...state.players] as [PlayerState, PlayerState];
  players[dIdx] = { ...def, active: newActive };
  return addLog({ ...state, players }, `${prefix}${defName} 陷入【${statusLabel[status]}】`, srcIdx);
}

// v5.675：自身施加狀態（攻擊者讓自己中狀態，如暴走自身混亂、睡覺自身睡眠）。
//   自身狀態【不】受化隱／純樸影響（那是「對手的招式或特性」效果，自損非對手造成），
//   故不走 canApplyEffectToTarget；但憨憨臉(混亂)/不眠(睡眠)/特殊能量泡沫【水】/祭典會場(中毒灼傷)
//   等「來源無關」狀態免疫照常套用。欄位放置交給 applyStatusToActive（保留既有狀態、雙格共存）。
export function applyStatusToSelfActive(
  state: GameState,
  idx: 0 | 1,
  status: SpecialCondition,
  pool: Map<string, Card>,
  opts: { label?: string; poisonDamagePerCheckup?: number } = {},
): GameState {
  const me = state.players[idx];
  if (!me.active) return state;
  const myName = pool.get(me.active.cardId)?.name ?? '?';
  const prefix = opts.label ? `${opts.label}：` : '';
  const statusLabel: Record<string, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
  // 憨憨臉 — 混亂免疫
  if (status === 'confused' && isConfusionImmune(state, idx, me.active, pool)) {
    return addLog(state, `${prefix}${myName}｜憨憨臉：免疫【混亂】`, idx);
  }
  // 不眠 — 睡眠免疫
  if (status === 'asleep' && isSleepImmune(state, idx, me.active, pool)) {
    return addLog(state, `${prefix}${myName}｜不眠：免疫【睡眠】`, idx);
  }
  // 泡沫【水】等特殊能量狀態免疫
  const seImmune = checkSpecialEnergyStatusImmune(me.active, status, pool, state);  // ⭐v6.402
  if (seImmune.immune) {
    return addLog(state, `${prefix}${myName}｜${seImmune.energyName}：免疫【${statusLabel[status]}】`, idx);
  }
  // 祭典會場（中毒/灼傷）
  if (isFestivalVenueStatusProtected(state, me.active, pool)) {
    return addLog(state, `${prefix}${myName}｜祭典會場：免疫【${statusLabel[status]}】`, idx);
  }
  let newActive = applyStatusToActive(me.active, status);
  if (status === 'poisoned' && opts.poisonDamagePerCheckup) {
    newActive = { ...newActive, poisonDamagePerCheckup: opts.poisonDamagePerCheckup };
  }
  const players = [...state.players] as [PlayerState, PlayerState];
  players[idx] = { ...me, active: newActive };
  return addLog({ ...state, players }, `${prefix}${myName} 陷入【${statusLabel[status]}】`, idx);
}

// 中毒類
regPost('鬼斯通|毒之氣息', statusPost('poisoned'));
regPost('百足蜈蚣|毒液', statusPost('poisoned'));
regPost('猛惡菇|噴毒', statusPost('poisoned'));
regPost('溶食獸|毒之氣息', statusPost('poisoned'));
regPost('吞食獸|毒液一擊', statusPost('poisoned'));
regPost('破破袋|毒液一擊', statusPost('poisoned'));
regPost('灰塵山|毒液一擊', statusPost('poisoned'));

// 叉字蝠|劇毒牙：卡面「因這個中毒放置的傷害指示物改為 2 個」= 每次檢查 20 傷害。
// v5.819：狀態系統早已支援變強度中毒(致死猛毒 160 / 惡劣角擊 80),原 statusPost 只施普通中毒(10)
//   =漏設 poisonDamagePerCheckup。收斂至中央 applyStatusToOppActive(gate 化隱/特殊能量/祭典會場)。
regPost('叉字蝠|劇毒牙', (state, aIdx, pool) =>
  applyStatusToOppActive(state, aIdx, 'poisoned', pool, { kind: 'attack-effect', label: '劇毒牙', poisonDamagePerCheckup: 20 }));

// 混亂類
regPost('人造細胞卵|腦力震動', statusPost('confused'));
regPost('魔牆人偶|不祥波動', statusPost('confused'));
regPost('優雅貓|擺尾蠱惑', statusPost('confused'));
regPost('奇麒麟|不祥波動', statusPost('confused'));
regPost('願增猿|精神歪曲', statusPost('confused'));
// v5.113 胡地|奇異駭入 — 混亂 + 對手場上指示物重新分配
//   卡面：「將對手的戰鬥寶可夢【混亂】。選擇任意數量的對手的場上寶可夢身上放置的傷害
//          指示物，以任意方式改放於對手的場上寶可夢身上。」
//   原 v2.0+ 只 statusPost('confused') 漏掉 Part 2「指示物重新分配」整段效果。
//   簡化策略（Rule 14）：對手場上所有指示物加總 → 玩家選 1 隻對手寶可夢承接全部，
//   其餘歸 0。「任意方式」嚴格上是任意分配，這裡用「全集中」作 best-effort 實作。
//   對戰圓形 gate：若 target 是對手備戰，被擋 → addLog 提示玩家換目標。
regPost('胡地|奇異駭入', (state, aIdx, pool) => {
  if (hasOakEye(state, pool)) return addLog(state, '奇異駭入：被探探鼠的監視之眼擋下，傷害指示物無法改放', aIdx); // v5.789
  // Part 1：將對手戰鬥寶可夢【混亂】
  let s = statusPost('confused')(state, aIdx, pool);
  // Part 2（v5.442 重做為 2-picker）：先「抽走任意數量對手全場指示物」，再「任意分配回對手全場」。
  //   picker1 = damage-distribute(abraRemove:true,每隻上限=現有指示物)；picker2 = 標準 damage-distribute 放置。
  const dIdx = (1 - aIdx) as 0 | 1;
  const opp = s.players[dIdx];
  const allOppPokes = [opp.active, ...opp.bench].filter((c): c is CardInstance => !!c);
  const totalCounters = allOppPokes.reduce((n, pk) => n + damageCounterCount(pk), 0);
  if (totalCounters === 0) {
    return addLog(s, '奇異駭入：對手場上無傷害指示物可移動', aIdx);
  }
  s = addLog(s, `奇異駭入：選擇要從對手全場抽走的傷害指示物（最多 ${totalCounters} 個，可選 0 略過）`, aIdx);
  return withPending(s, {
    type: 'damage-distribute',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 0, maxCount: totalCounters,
    effectKey: 'abra-hack-remove',
    // v6.125 卡面：「將對手的戰鬥寶可夢【混亂】。選擇**任意數量**的對手的場上寶可夢身上
    //   放置的傷害指示物，以**任意方式**改放於對手的場上寶可夢身上。」→ 可以 1 個都不移動
    //   （【混亂】在開 picker 之前就結算完了，跳過移動不會連帶跳過混亂）。
    params: { abraRemove: true, totalCounters, counterDamage: 10, placedCounters: 0, includeActive: true, allowSkipZero: true },
  });
});

// v5.442 picker1 resolver — 從對手全場抽走玩家選定的指示物（每隻 clamp 現有），再開 picker2 分配。
RESOLVERS.set('abra-hack-remove', (st, idx, iids, _params, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  // 計每隻要抽走幾個（clamp 現有指示物數）
  const want = new Map<string, number>();
  for (const iid of iids) want.set(iid, (want.get(iid) ?? 0) + 1);
  const opp = st.players[dIdx];
  const allPokes = [opp.active, ...opp.bench].filter((c): c is CardInstance => !!c);
  const removeOf = new Map<string, number>();
  let removedTotal = 0;
  for (const pk of allPokes) {
    const have = damageCounterCount(pk);
    const rem = Math.min(want.get(pk.iid) ?? 0, have);
    if (rem > 0) { removeOf.set(pk.iid, rem); removedTotal += rem; }
  }
  if (removedTotal === 0) {
    return addLog(st, '奇異駭入：未抽走任何指示物（指示物維持原位）', idx);
  }
  let s = updatePlayer(st, dIdx, p => {
    const apply = (c: CardInstance | null): CardInstance | null =>
      c ? { ...c, damage: (c.damage ?? 0) - (removeOf.get(c.iid) ?? 0) * 10 } : c;
    return { ...p, active: apply(p.active), bench: p.bench.map(b => apply(b)!) };
  });
  s = addLog(s, `奇異駭入：抽走 ${removedTotal} 個傷害指示物 → 以任意方式分配回對手場上`, idx);
  s = markDamageCounterMovedFrom(s, ...Array.from(removeOf.keys()));  // v5.947 被抽走指示物的對手寶可夢是移動(非治療)
  return withPending(s, {
    type: 'damage-distribute',
    actorIdx: idx, sourcePlayerIdx: dIdx,
    minCount: removedTotal, maxCount: removedTotal,
    effectKey: 'abra-hack-place',
    params: { totalCounters: removedTotal, counterDamage: 10, placedCounters: 0, includeActive: true },
  });
});

// v5.442 picker2 resolver — 把抽走的指示物分配回對手全場（attack-effect 免疫：對戰圓形/化隱等照擋；KO 交 sweep）。
RESOLVERS.set('abra-hack-place', (st, idx, iids, _params, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  const place = new Map<string, number>();
  for (const iid of iids) place.set(iid, (place.get(iid) ?? 0) + 1);
  let s = st;
  for (const [iid, n] of place) {
    if (n <= 0) continue;
    const opp = s.players[dIdx];
    const isActive = opp.active?.iid === iid;
    const target = isActive ? opp.active : opp.bench.find(b => b.iid === iid);
    if (!target) continue;
    const tcard = pool.get(target.cardId);
    const guard = canApplyEffectToTarget(s, idx, target, tcard, 'attack-effect', pool, { isBench: !isActive });
    if (guard.blocked) {
      s = addLog(s, `奇異駭入：${tcard?.name ?? '?'}｜${guard.reason}（無法放置指示物）`, idx);
      continue;
    }
    s = updatePlayer(s, dIdx, p => ({
      ...p,
      active: p.active && p.active.iid === iid ? { ...p.active, damage: (p.active.damage ?? 0) + n * 10 } : p.active,
      bench: p.bench.map(b => b.iid === iid ? { ...b, damage: (b.damage ?? 0) + n * 10 } : b),
    }));
  }
  return addLog(s, '奇異駭入：傷害指示物重新分配完成', idx);
});
// 修建老匠|暴走：自己混亂（攻擊者自己中狀態）— v5.675 收斂到中央自身狀態 helper
regPost('修建老匠|暴走', (state, aIdx, pool) => applyStatusToSelfActive(state, aIdx, 'confused', pool, { label: '暴走' }));

// 睡眠類
regPost('雪吞蟲|細雪', statusPost('asleep'));
regPost('蚊香君|催眠術', statusPost('asleep'));
regPost('蚊香泳士|催眠術', statusPost('asleep'));
regPost('美納斯ex|昏睡飛濺', statusPost('asleep'));
regPost('海豹球|細雪', statusPost('asleep'));

// 燒傷類
regPost('焚焰蚣|灼熱', statusPost('burned'));
regPost('熾焰咆哮虎ex|火焰炸彈', statusPost('burned'));

// 九尾|奇異燈火（卡面：灼傷與混亂）— 逐狀態走中央 applyStatusToOppActive（含免疫檢查＋三狀態欄雙格共存），不再只套灼傷。
regPost('九尾|奇異燈火', (state, aIdx, pool) => {
  let s = applyStatusToOppActive(state, aIdx, 'burned', pool, { kind: 'attack-effect', label: '奇異燈火' });
  s = applyStatusToOppActive(s, aIdx, 'confused', pool, { kind: 'attack-effect', label: '奇異燈火' });
  return s;
});

// 麻痺（條件式）
// 托戈德瑪爾|麻麻時機 — 自己剩 1 獎賞卡時才麻痺對手
regPost('托戈德瑪爾|麻麻時機', (state, aIdx) => {
  if (state.players[aIdx].prizes.length !== 1) return state;
  return statusPost('paralyzed')(state, aIdx, new Map());
});
// 闇黑酋雷姆ex|冰河期 — 對手為龍屬時麻痺
regPost('闇黑酋雷姆ex|冰河期', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  if (!fieldPokemonHasType(state, dIdx, state.players[dIdx].active, pool, 'Dragon')) return state;   // ⭐v6.702
  return statusPost('paralyzed')(state, aIdx, pool);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H2 — 自傷類攻擊（反動）
// ══════════════════════════════════════════════════════════════════════════════

/** 攻擊後自傷 N */
// v5.438：自傷（recoil）中央 helper — 對「攻擊方自己的戰鬥寶可夢」放 amount 傷害 + log。
//   收斂原本散落 4 份相同實作（selfHitPost 主 + v2650/v2750/v2770 local + m5SelfDamagePost + addSelfDamage）。
//   ⭐v6.771（站長 2026-12-27 判定第 17 題；Q[41]「自己的戰鬥寶可夢的傷害也需要計算弱點、抵抗力嗎？」需要計算。）⇒ 要算弱抗。
//   不觸發對手受傷反擊（自傷非對手招式）。自我 KO 由 engine 攻擊後 sanityKOSweep 接住（已驗證無 bug）。
//   log 格式完全保留：無 label → 「<卡名> 自身受到 N 點傷害」；有 label → 「<label>：自身受到 N 點傷害」。
export function dealSelfDamage(
  state: GameState, aIdx: 0 | 1, printed: number, pool: Map<string, Card>, label?: string,
): GameState {
  const att = state.players[aIdx].active;
  if (!att || printed <= 0) return state;
  const terms: FormulaTerm[] = [];
  const amount = applyWeakRes(state, aIdx, att, pool.get(att.cardId), printed, pool, terms, aIdx);   // ⭐v6.771
  const _wr = terms.length > 0 ? `（${printed}${terms.map(t => ` ${t.sign}${t.value} ${t.label}`).join('')}）` : '';
  const players = [...state.players] as [PlayerState, PlayerState];
  players[aIdx] = { ...players[aIdx], active: { ...att, damage: att.damage + amount } };
  const msg = label
    ? `${label}：自身受到 ${amount} 點傷害${_wr}`
    : `${pool.get(att.cardId)?.name ?? '?'} 自身受到 ${amount} 點傷害${_wr}`;
  return addLog({ ...state, players }, msg, aIdx);
}

export function selfHitPost(amount: number, label?: string): AttackPostFn {
  return (state, aIdx, pool) => dealSelfDamage(state, aIdx, amount, pool, label);
}
regPost('燒火蚣|高溫奇襲', selfHitPost(10));
regPost('海地鼠|水炸彈', selfHitPost(20));
regPost('重泥挽馬|十萬馬力', selfHitPost(40));
regPost('蟲滾泥|撞一下', selfHitPost(10));
regPost('龍頭地鼠|狂野衝撞', selfHitPost(50));
regPost('佛烈托斯|鋼鐵衝撞', selfHitPost(40));
regPost('鐵啞鈴|鐵之衝撞', selfHitPost(10));
regPost('光電傘蜥|瘋狂伏特', selfHitPost(20));
regPost('洗翠 卡蒂狗|猛撞', selfHitPost(10));
regPost('轟擂金剛猩|木槌', selfHitPost(50));
regPost('火紅不倒翁|火焰衝撞', selfHitPost(20));
regPost('達摩狒狒|猛火猛撞', selfHitPost(70));
regPost('可可多拉|捨身衝撞', selfHitPost(10));
regPost('可多拉|鋼鐵衝撞', selfHitPost(20));
regPost('卡璞・哞哞|木槌', selfHitPost(30));
regPost('童偶熊|猛撞', selfHitPost(10));
regPost('爆焰龜獸|猛火猛撞', selfHitPost(60));
regPost('卡拉卡拉|突擊', selfHitPost(10));
regPost('齒輪組|鐵之衝撞', selfHitPost(20));
regPost('闇黑酋雷姆ex|闇黑冰霜', selfHitPost(30));
regPost('拳拳蛸|撞一下', selfHitPost(10));
regPost('豐蜜龍|狂野衝撞', selfHitPost(20));
regPost('火神蛾|怒濤羽擊', selfHitPost(50));
regPost('帝牙海獅|百萬噸墜落', selfHitPost(50));
regPost('傘電蜥|突擊', selfHitPost(10));
regPost('獨劍鞘|突擊', selfHitPost(10));
regPost('伊布|突擊', selfHitPost(10));
// M6 綠寶石風暴（v6.059）：無條件固定自傷，卡面 damage 由引擎讀卡資料，故只註冊 POST 自傷。
regPost('赫拉克羅斯|十萬馬力', selfHitPost(30));      // M6 130 傷 + 自傷30
regPost('風速狗|熱力衝撞', selfHitPost(50));          // M6 200 傷 + 自傷50
regPost('超級泥偶巨人ex|巨兵拳', selfHitPost(30));    // M6 300 傷 + 自傷30
// 鐵骨土人|蠻力：base 50 + 若希望 +30 + 自傷 30
// v2.159：升級為 modal-choice — 用 ATTACK_PRE_DISCARD_CHOICE 借殼讓 UI 彈出能量挑選
//   作為 binary 選擇（選 0 個 = 不執行；選 ≥1 個 = 執行 +30 自傷 30）
//   雖 base 卡面是「自傷」非「棄能量」，但 UX 上這是「玩家選 yes/no」最簡實現
//   實際邏輯在 PRE 處理：選了 = +30 + 自傷 30；沒選 = 純 50 不自傷
ATTACK_PRE_DISCARD_CHOICE.set('鐵骨土人|蠻力', {
  min: 0, max: null, scope: 'attacker', baseDamage: 0, damagePerEnergy: 0,
});
regPre('鐵骨土人|蠻力', (state, aIdx, _pool, action) => {
  const chosen = action?.discardedEnergyIids ?? [];
  if (chosen.length === 0) {
    return { state: addLog(state, '蠻力：未選增傷 → 50', aIdx), damage: 50 };
  }
  // 玩家選了 ≥1 個 → 執行 +30 + 自傷 30（不真棄能量，僅當作 binary 旗標）
  const s = addLog(state, '蠻力：增傷 +30，自傷 30 → 80', aIdx);
  return { state: s, damage: 80 };
});
regPost('鐵骨土人|蠻力', (state, aIdx, pool, action) => {
  const chosen = action?.discardedEnergyIids ?? [];
  if (chosen.length === 0) return state;
  // 自傷 30（共用既有 helper）
  return selfHitPost(30)(state, aIdx, pool);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H3 — 對手狀態時 +N 傷害（PRE）
// ══════════════════════════════════════════════════════════════════════════════

function defStatusBonus(base: number, condition: 'poisoned'|'burned'|'asleep'|'confused'|'paralyzed', bonus: number): AttackPreFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    // v5.069：補 secondaryStatus 同檢查（特殊狀態可疊加，如「灼傷+混亂」存在 status='confused'
    //   + secondaryStatus='burned'）。原本只 check status 漏判 secondaryStatus 攜帶狀態的情形。
    const act = state.players[dIdx].active;
    // v5.834：跨三槽讀取（傷害狀態[中毒/灼傷]可能在 secondary/tertiary，原漏 tertiary）。
    const hasStatus = hasStatusInAnySlot(act, condition);
    return { state, damage: base + (hasStatus ? bonus : 0) };
  };
}
regPre('熔岩蟲|炙燒', defStatusBonus(10, 'burned', 40));
regPre('卡璞・蝶蝶|心靈粉碎', defStatusBonus(90, 'confused', 90));
regPre('晶光花|毒液衝擊', defStatusBonus(30, 'poisoned', 100));

// v5.069: spike-shell-discard resolver — 甲殼刺 picker 解析器
RESOLVERS.set('spike-shell-discard', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) return st;
  const oppIdx = (1 - idx) as 0 | 1;
  const opp = st.players[oppIdx];
  // ⭐v6.533：依 targetIid 定位使用招式的寶可夢（戰鬥位或備戰）；舊存檔沒有 targetIid ⇒ 沿用戰鬥位
  const tIid = (_params as { targetIid?: string } | undefined)?.targetIid ?? opp.active?.iid;
  const target = opp.active?.iid === tIid ? opp.active : opp.bench.find(b => b.iid === tIid) ?? null;
  if (!target) return st;
  const set = new Set(iids);
  const removed = target.energyAttached.filter(e => set.has(e.iid));
  if (removed.length === 0) return st;
  const names = removed.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
  const attName = pool.get(target.cardId)?.name ?? '?';
  const s = addLog(st, `甲殼刺：丟棄 ${attName} 身上的 ${names}`, idx);
  const strip = (c: CardInstance) => c.iid === target.iid ? { ...c, energyAttached: c.energyAttached.filter(e => !set.has(e.iid)) } : c;
  return updatePlayer(s, oppIdx, pl => ({
    ...pl,
    active: pl.active ? strip(pl.active) : pl.active,
    bench: pl.bench.map(strip),
    discard: [...pl.discard, ...removed],
  }));
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H4 — 簡單訓練家（抽牌、搜尋、回血等）
// ══════════════════════════════════════════════════════════════════════════════

// 手部修剪器 — 雙方手牌丟至 5 張（對手先丟，玩家自選要丟哪些）
// v3.9991：原 v2 簡化用 p.hand.slice(-discardN) 自動取最後 N 張，違反 Iron Rule 7。
//   卡面：「雙方玩家各將自己的手牌丟棄直到變為 5 張為止。（對手先丟棄。手牌為 5 張以下的玩家不丟棄。）」
//   修法：chained picker — 先 actorIdx=oppIdx，resolver 完成後若 myNeed>0 再開 actorIdx=userIdx 自己 picker。
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「雙方玩家各將自己的手牌丟棄直到變為5張為止」→ 雙方手牌都 ≤5 就完全沒有卡會被丟。
//   ⚠ gate 時這張卡**還在自己手上**，所以自己那側要 −1。
regG('手部修剪器', (st, idx) => {
  const opp = st.players[(1 - idx) as 0 | 1];
  return opp.hand.length > 5 || (st.players[idx].hand.length - 1) > 5;
});
reg('手部修剪器', (st, idx) => {
  const oppIdx = (1 - idx) as 0 | 1;
  const opp = st.players[oppIdx];
  const me = st.players[idx];
  const oppNeed = Math.max(0, opp.hand.length - 5);
  const myNeed = Math.max(0, me.hand.length - 5);
  if (oppNeed === 0 && myNeed === 0) {
    return addLog(st, '手部修剪器：雙方手牌皆 ≤ 5 張，無人需丟棄', idx);
  }
  st = addLog(st, `手部修剪器：雙方手牌丟至 5 張（對手先丟 ${oppNeed} 張、自己 ${myNeed} 張）`, idx);
  if (oppNeed > 0) {
    // Step 1：對手先丟（卡面明文順序）
    return withPending(st, {
      type: 'hand-discard',
      actorIdx: oppIdx, sourcePlayerIdx: oppIdx,
      minCount: oppNeed, maxCount: oppNeed,
      effectKey: 'hand-clipper-opp-discard',
      params: {
        userIdx: idx,   // 記住用卡者，resolver 內接力開自己 picker
        myNeed,
        titleOverride: `手部修剪器：選擇要丟棄的 ${oppNeed} 張手牌（丟到剩 5 張）`,
      },
    });
  }
  // 對手不用丟（手牌已 ≤ 5），直接跳到自己 picker
  return withPending(st, {
    type: 'hand-discard',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: myNeed, maxCount: myNeed,
    effectKey: 'hand-clipper-self-discard',
    params: { titleOverride: `手部修剪器：選擇要丟棄的 ${myNeed} 張手牌（丟到剩 5 張）` },
  });
});

regR('hand-clipper-opp-discard', (st, idx, iids, params, pool) => {
  // idx 是 actor = oppIdx（被作用的對手）
  // v5.515：log 顯示丟棄的卡名（丟到棄牌區為公開資訊，雙方可見）
  const _hcNames = joinCardNames(st.players[idx].hand.filter(c => iids.includes(c.iid)), pool);
  st = updatePlayer(st, idx, p => {
    const discarded = p.hand.filter(c => iids.includes(c.iid));
    return {
      ...p,
      hand: p.hand.filter(c => !iids.includes(c.iid)),
      discard: [...p.discard, ...discarded],
    };
  });
  st = addPrivateLog(st,
    `手部修剪器：你丟棄了 ${_hcNames}`,
    `手部修剪器：對手丟棄了 ${_hcNames}`,
    idx);
  // 對手丟完 → 換用卡者丟（若 myNeed > 0）
  const userIdx = params?.userIdx as 0 | 1 | undefined;
  const myNeed = (params?.myNeed as number | undefined) ?? 0;
  if (userIdx !== undefined && myNeed > 0) {
    return withPending(st, {
      type: 'hand-discard',
      actorIdx: userIdx, sourcePlayerIdx: userIdx,
      minCount: myNeed, maxCount: myNeed,
      effectKey: 'hand-clipper-self-discard',
      params: { titleOverride: `手部修剪器：選擇要丟棄的 ${myNeed} 張手牌（丟到剩 5 張）` },
    });
  }
  return st;
});

regR('hand-clipper-self-discard', (st, idx, iids, _params, pool) => {
  // idx 是 actor = 用卡者
  // v5.515：log 顯示丟棄的卡名
  const _hcsNames = joinCardNames(st.players[idx].hand.filter(c => iids.includes(c.iid)), pool);
  st = updatePlayer(st, idx, p => {
    const discarded = p.hand.filter(c => iids.includes(c.iid));
    return {
      ...p,
      hand: p.hand.filter(c => !iids.includes(c.iid)),
      discard: [...p.discard, ...discarded],
    };
  });
  return addPrivateLog(st,
    `手部修剪器：你丟棄了 ${_hcsNames}`,
    `手部修剪器：對手丟棄了 ${_hcsNames}`,
    idx);
});

// 高級香氛 — 從牌庫選最多 3 張 Stage1 寶可夢加手牌
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「從自己的牌庫選擇最多3張【1階進化】寶可夢卡…加入手牌」 → 牌庫為空＝完全無效果（官方 L821 同型）。
reg('高級香氛', (st, idx) => {
  st = addLog(st, '高級香氛：從牌庫選最多 3 張 1 階進化寶可夢加手牌', idx);
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Stage1', minCount: 0, maxCount: 3,
    effectKey: 'search-pokemon-to-hand',
  });
});

// 覺醒戰鼓 — 抽與自己場上「古代」寶可夢相同數量的卡
// v2.67：改用真正的 card.tags 查詢（v2.48 太晶 tag 同 pattern）。
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「從牌庫抽出與自己的場上的『古代』寶可夢相同數量的卡」→ 0 隻古代或牌庫空＝抽 0 張＝無效果。
regG('覺醒戰鼓', (st, idx, pool) => countAncientOnField(st, idx, pool) > 0);
reg('覺醒戰鼓', (st, idx, pool) => {
  const count = countAncientOnField(st, idx, pool);
  if (count === 0) {
    return addLog(st, '覺醒戰鼓：場上無「古代」寶可夢，抽 0 張', idx);
  }
  return drawCards(st, idx, count,
    n => `覺醒戰鼓：場上 ${count} 隻「古代」寶可夢，抽 ${n} 張`);
});

// 賽吉（支援者）— v2.138 完整實裝
// 卡面：從牌庫選 1 張可進化自己場上某隻寶可夢的【1 階】或【2 階】寶可夢，直接進化（無視 justPlaced）。
// 流程：deck-search filter='Evolution'，玩家挑 1 → resolver 找場上能進化的目標自動進化。
//   sim/AI 端 fallback：若候選有多個（對手場上 active+bench 同時可進化），挑 active 為主。
regG('賽吉', (st, idx, pool) => {
  // v4.977 修正方向：「擁有特性的寶可夢除外」是指**進化卡（牌庫拿的那張）**不能有特性，
  //   非場上要被進化的目標。Gate：場上至少 1 隻寶可夢 + 牌庫至少 1 張「對應前階在場上
  //   + 自身無特性」的進化卡。
  const player = st.players[idx];
  const all = [player.active, ...player.bench].filter((c): c is CardInstance => !!c);
  if (all.length === 0) return false;
  const ownNames = new Set(all.map(c => pool.get(c.cardId)?.name ?? ''));
  return player.deck.some(c => {
    const card = pool.get(c.cardId);
    if (!card?.evolvesFrom) return false;
    if (!ownNames.has(card.evolvesFrom)) return false;
    // 進化卡本身不能有特性
    if (card.abilities && card.abilities.length > 0) return false;
    return true;
  });
});
reg('賽吉', (st, idx, pool) => {
  const player = st.players[idx];
  const all = [player.active, ...player.bench].filter((c): c is CardInstance => !!c);
  // v4.977 修正：場上目標可有特性（卡面限制的是**進化卡本身**，不是場上目標）
  const ownNames = new Set(all.map(c => pool.get(c.cardId)?.name ?? ''));
  // filter 用 'Evolution'（已支援）+ params.validIids 餵給 picker UI 做 intersect。
  // validIids 算法：「進化卡 evolvesFrom 在 ownNames + 進化卡自身 abilities 為空」
  const validIids = player.deck.filter(c => {
    const card = pool.get(c.cardId);
    if (!card?.evolvesFrom) return false;
    if (!ownNames.has(card.evolvesFrom)) return false;
    // v4.977: 卡面「擁有特性的寶可夢除外」— 進化卡自身不能有特性
    if (card.abilities && card.abilities.length > 0) return false;
    return true;
  }).map(c => c.iid);
  
  if (validIids.length === 0) {
    st = addLog(st, '賽吉：牌庫內無對應的進化卡（僅進行搜尋與重洗）', idx);
  } else {
    st = addLog(st, '賽吉：從牌庫選 1 張可進化自己場上寶可夢的進化卡，直接進化', idx);
  }
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    // ⭐ v6.104（Wilson 裁定）：牌庫搜尋一律 minCount 0（同火箭隊的超級球，理由見該處註解）。
    filter: 'Evolution', minCount: 0, maxCount: 1,
    effectKey: 'sage-evolve',
    params: { validIids },
  });
});
// v5.207：賽吉 helper — 把進化卡套到指定 targetIid（active 或 bench 任一）
//   舊版 regR 內 hardcode「active 優先」，多隻同名底時玩家無法選 bench，違反卡面「選擇 1 隻」語意。
//   新版抽 helper + 1/多目標分流：1 目標自動 / ≥ 2 目標開第二層 picker 讓玩家選。
function _sageEvolveApply(state: GameState, aIdx: 0 | 1, evoIid: string, targetIid: string, pool: Map<string, Card>): GameState {
  const players = [...state.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const evoIdx = p.deck.findIndex(c => c.iid === evoIid);
  if (evoIdx < 0) return addLog(state, '賽吉：找不到進化卡', aIdx);
  const evoInst = p.deck[evoIdx];
  const evoCard = pool.get(evoInst.cardId);
  if (!evoCard?.evolvesFrom) return addLog(state, '賽吉：所選非進化卡', aIdx);

  // v5.740：進化清除特殊狀態(PDF §I-A-05) — 同 v5.738 神奇糖果/正常 EVOLVE。
  //   原 `status: target.status` 把基底混亂/睡眠/麻痺/中毒/灼傷帶到進化體;改清除,
  //   唯暈眩山谷在場且基底混亂時保留混亂(同 preserveConfusion 例外)。
  const _sageDazeStadium = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
  const doEvolve = (target: CardInstance): CardInstance => ({
    ...evoInst,
    iid: target.iid,
    damage: target.damage,
    energyAttached: target.energyAttached,
    toolAttached: target.toolAttached,
    extraTools: target.extraTools,
    ...((_sageDazeStadium === '暈眩山谷' && target.status === 'confused') ? { status: 'confused' as const } : {}),
    evolvedFromStack: [...(target.evolvedFromStack ?? []), { ...target,
      iid: `${target.iid}_base_${target.cardId}_${Math.random().toString(36).slice(2, 8)}`,
      toolAttached: undefined, extraTools: [], energyAttached: [], evolvedFromStack: undefined }],
    evolvedThisTurn: true,
    // 賽吉特殊：覆寫 justPlaced（卡面註明對戰準備時 / 本回合剛使出的寶可夢也可使用）
    justPlaced: undefined, playedFromHand: undefined,
    movedToActiveThisTurn: undefined,
    cantAttackThisTurn: undefined, cantAttackPending: undefined,
    cantRetreatNextTurn: undefined, cantRetreatPendingSelf: undefined,
    damageBonusThisTurn: undefined, damageBonusPending: undefined,
    // ⭐v6.414 配對清除（少清一邊 ⇒ 招式限定殘留到別的寶可夢／別的回合）
    damageBonusThisTurnAttackName: undefined, damageBonusPendingAttackName: undefined,
    damageOverrideThisTurn: undefined, damageOverridePending: undefined,
    damageOverrideThisTurnAttackName: undefined, damageOverridePendingAttackName: undefined,
    damageReduceNextHit: undefined,
    blockedAttackNamesThisTurn: undefined, blockedAttackNamesNextTurn: undefined,
    abilityUsedThisTurn: undefined,
  });

  if (p.active && p.active.iid === targetIid) {
    if (!canEvolveOnto(evoCard.evolvesFrom, pool.get(p.active.cardId)?.name)) {  // v6.203 中央述詞
      return addLog(state, '賽吉：目標非對應底寶可夢', aIdx);
    }
    p.active = doEvolve(p.active);
  } else {
    const benchIdx = p.bench.findIndex(b => b.iid === targetIid);
    if (benchIdx < 0) return addLog(state, '賽吉：找不到進化目標', aIdx);
    const bTarget = p.bench[benchIdx];
    if (!canEvolveOnto(evoCard.evolvesFrom, pool.get(bTarget.cardId)?.name)) {  // v6.203 中央述詞
      return addLog(state, '賽吉：目標非對應底寶可夢', aIdx);
    }
    const newBench = [...p.bench];
    newBench[benchIdx] = doEvolve(bTarget);
    p.bench = newBench;
  }
  p.deck = shuffle(p.deck.filter((_, i) => i !== evoIdx));
  players[aIdx] = p;
  const targetName = evoCard.evolvesFrom ?? '?';
  return addLog({ ...state, players }, `賽吉：將 ${evoCard.name} 進化於場上的「${targetName}」並重洗牌庫`, aIdx);
}

regR('sage-evolve', (state, aIdx, iids, _params, pool) => {
  if (iids.length === 0) {
    return openDeckViewReshuffle(state, aIdx, '賽吉');  // v5.963 0-pick 也要重洗(卡面「並且重洗牌庫」;否則看完整副牌庫)
  }
  const evoIid = iids[0];
  const p = state.players[aIdx];
  const evoInst = p.deck.find(c => c.iid === evoIid);
  if (!evoInst) return addLog(state, '賽吉：找不到所選進化卡', aIdx);
  const evoCard = pool.get(evoInst.cardId);
  if (!evoCard?.evolvesFrom) return addLog(state, '賽吉：所選非進化卡', aIdx);

  // v5.207：找場上所有可進化目標（active + bench 中底名 = evoCard.evolvesFrom）
  //   舊版 hardcode active 優先 → 多隻同名時玩家無法選 bench (Wilson 報告：多龍奇)
  //   新版：1 目標自動 / ≥ 2 目標開第二層 bench-choose picker
  const targetIids: string[] = [];
  if (p.active && canEvolveOnto(evoCard.evolvesFrom, pool.get(p.active.cardId)?.name)) {  // v6.203 中央述詞
    targetIids.push(p.active.iid);
  }
  p.bench.forEach(b => {
    if (canEvolveOnto(evoCard.evolvesFrom, pool.get(b.cardId)?.name)) {  // v6.203 中央述詞
      targetIids.push(b.iid);
    }
  });

  if (targetIids.length === 0) {
    return addLog(state, `賽吉：場上無「${evoCard.evolvesFrom}」可進化`, aIdx);
  }
  if (targetIids.length === 1) {
    // 只 1 隻 → 自動進化（不必煩玩家）
    return _sageEvolveApply(state, aIdx, evoIid, targetIids[0], pool);
  }
  // ≥ 2 → 開第二層 picker
  const s2 = addLog(state, `賽吉：場上有 ${targetIids.length} 隻「${evoCard.evolvesFrom}」，請選擇要進化哪一隻`, aIdx);
  return withPending(s2, {
    type: 'bench-choose',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'sage-evolve-pick-target',
    params: {
      includeActive: true,
      validIids: targetIids,
      evoIid,
      titleOverride: `賽吉：選擇要進化的「${evoCard.evolvesFrom}」`,
    },
  });
});

// v5.207：賽吉第二層 picker resolver — 玩家從多隻同名底寶中選 1 後套進化
regR('sage-evolve-pick-target', (state, aIdx, iids, params, pool) => {
  const targetIid = iids[0];
  const evoIid = (params?.evoIid as string | undefined) ?? '';
  if (!targetIid || !evoIid) {
    return addLog(state, '賽吉：picker 資料缺失，進化中斷', aIdx);
  }
  return _sageEvolveApply(state, aIdx, evoIid, targetIid, pool);
});

// 八朔（支援者）— 上個對手的回合自己的寶可夢昏厥了才可用，看牌庫頂 8 選 3
//   卡面（資料庫驗證 SV6 10512/10576、MC 17192）：
//   「這張卡必須在上個對手的回合自己的寶可夢【昏厥】了才可使用。
//     查看自己的牌庫上方8張卡，從其中選擇最多3張卡加入手牌。將剩餘卡放回牌庫並重洗。」
//
// v2.246 升級為精確 KO cause tracking（不再有 false positive）：
//   PTCG 規則：寶可夢檢查階段（中毒/灼傷/冰冷之帳）不屬於任何玩家的回合 → 不算「對手回合昏厥」
//   合法觸發來源：對手主回合中的「招式 KO」+「主動特性 KO」
//   counter 來自 recordOppKO（engine + cursed-bomb resolver 等所有 KO 點）
regG('八朔', (st, idx) => {
  const attackKO = st.oppAttackKOdMeInLastOppTurn?.[idx] ?? 0;
  const abilityKO = st.oppAbilityKOdMeInLastOppTurn?.[idx] ?? 0;
  return (attackKO + abilityKO) > 0;
});
reg('八朔', (st, idx) => {
  const top8Iids = st.players[idx].deck.slice(0, 8).map(c => c.iid);
  st = addLog(st, '八朔：從牌庫上方 8 張選最多 3 張加手牌', idx);
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'TOP8', minCount: 0, maxCount: 3,
    effectKey: 'search-to-hand-reshuffle',
    // v2.993：八朔卡面無「給對手看過」→ 私下揭示
    params: { top8Iids, privateReveal: true },
  });
});

// 朵拉塞娜（支援者）— 手牌洗回，擲硬幣正面抽 8 反面抽 3
reg('朵拉塞娜', (st, idx) => {
  const r = flipCoinsWithLog(st, 1, '朵拉塞娜', idx);
  const drawN = r.heads ? 8 : 3;
  const shuffled = updatePlayer(r.state, idx, p => ({ ...p, hand: [], deck: shuffle([...p.deck, ...p.hand]) }));
  return drawCards(shuffled, idx, drawN,
    n => `朵拉塞娜：${r.heads ? '正面' : '反面'}，手牌洗回，抽 ${n} 張`);
});

// 海岱（支援者）— 手牌選 2 張放牌庫底 + 抽 4（需至少 2 張手牌）
regG('海岱', (st, idx) => st.players[idx].hand.length >= 3);
reg('海岱', (st, idx) => {
  st = addLog(st, '海岱：選 2 張手牌放回牌庫下方，再抽 4 張', idx);
  return withPending(st, {
    type: 'hand-discard', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 2, maxCount: 2, effectKey: 'hydai-bottom-draw4',
  });
});
regR('hydai-bottom-draw4', (st, idx, iids, _params, pool) => {
  const chosen = st.players[idx].hand.filter(c => iids.includes(c.iid));
  if (chosen.length > 0) {
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addPrivateLog(st, `海岱：${names} 放回牌庫下方`, `海岱：將 ${chosen.length} 張手牌放回牌庫下方`, idx);
  }
  const returned = updatePlayer(st, idx, p => {
    // v6.124：卡面「**以任意順序排列**，放回牌庫下方」——順序是玩家的權利，
    //   要照 picker 送出的 iids 順序排，不是照手牌原本的排列（牌庫底順序在本站可觀察：
    //   蟲甲聖ex｜相反抽出、蟲蟲恐慌、黑暗球 都會動到牌庫下方）。
    const picked = iids
      .map((iid) => p.hand.find((c) => c.iid === iid))
      .filter((c): c is NonNullable<typeof c> => !!c);
    const newHand = p.hand.filter(c => !iids.includes(c.iid));
    // 卡面沒有「重洗」→ keep-order。
    return { ...p, hand: newHand, deck: deckWithCardsToBottom(p.deck, picked, 'keep-order') };
  });
  return drawCards(returned, idx, 4, n => `海岱：抽 ${n} 張`);
});

// search-to-hand-reshuffle：從 TOP N 選幾張加手牌（剩餘放回重洗）
// v2.993：依 Iron Rule 8 加入揭示 log。預設 addLog（公開）— 大多數 caller 卡面寫「給對手看過」。
//   若 params.privateReveal === true → 改用 addPrivateLog（對手只見計數）。八朔、仙后 等卡使用此 flag。
regR('search-to-hand-reshuffle', (st, idx, iids, params, pool) => {
  const player = st.players[idx];
  const chosen = player.deck.filter(c => iids.includes(c.iid));
  const remaining = player.deck.filter(c => !iids.includes(c.iid));
  // 揭示 log
  if (chosen.length === 0) {
    st = addLog(st, '牌庫搜尋：未選擇任何卡（牌庫已重洗）', idx);
  } else {
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    if ((params as any)?.privateReveal === true) {
      // 私下揭示：自己看到名稱、對手只看到計數
      st = addPrivateLog(st,
        `搜到：${names} 加入手牌（牌庫已重洗）`,
        `搜到 ${chosen.length} 張卡加入手牌（牌庫已重洗）`,
        idx);
    } else {
      // 公開揭示（卡面「給對手看過」）
      st = addLog(st, `搜到：${names} 加入手牌（牌庫已重洗）`, idx);
    }
  }
  return updatePlayer(st, idx, p => {
    const picked = p.deck.filter(c => iids.includes(c.iid));
    const rest = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, hand: [...p.hand, ...picked], deck: shuffle(rest) };
  });
});

// ── v2.247 力之沙漏｜brailliant-attach ──────────────────────────────────────
// 玩家在 END_TURN 時選擇是否將棄牌區的基本能量附到有力之沙漏的寶可夢。
// selectedIids = []（跳過）或 [energyIid]（選擇1張能量）。
// >>> v6542-nanu-hourglass-order
// ⭐v6.542 力之沙漏 × 納莉（PTCG_RULES L2013 由力之沙漏的持有人選順序）的選擇結果。
//   先納莉 ⇒ 立刻把手牌全部丟棄（清掉 nanuDiscardAtTurnEnd，回合結束 finalize 就不會再丟一次），再開力之沙漏的選擇視窗；
//   先力之沙漏 ⇒ 開力之沙漏的選擇視窗，納莉照舊在 finalize 丟牌。兩條都帶 endTurnAfter（解完回到回合結束，與原本力之沙漏相同）。
RESOLVERS.set('nanu-hourglass-order', (st, idx, iids, _params, pool) => {
  let s = st;
  if (iids[0] === 'nanu-first') {
    const p = s.players[idx];
    if (p.nanuDiscardAtTurnEnd && p.hand.length >= 5) {
      const n = p.hand.length;
      s = updatePlayer(s, idx, pl => { const np = { ...pl, discard: [...pl.discard, ...pl.hand], hand: [] }; delete np.nanuDiscardAtTurnEnd; return np; });
      s = addLog(s, `納莉：回合結束時手牌 ${n} 張（≥5）→ 全部丟棄`, idx);
    }
  }
  const hasBasic = s.players[idx].discard.some(c => { const cd = pool.get(c.cardId); return cd?.supertype === 'Energy' && cd.subtype === 'Basic'; });
  if (!hasBasic || !s.players[idx].active) return s;
  return withPending(s, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx, filter: 'BasicEnergy',
    minCount: 0, maxCount: 1, effectKey: 'brailliant-attach', params: { endTurnAfter: true },
  });
});
// <<< v6542-nanu-hourglass-order
RESOLVERS.set('brailliant-attach', (st, idx, iids, params, pool) => {
  const player = st.players[idx];
  const active = player.active;
  if (!active || iids.length === 0) {
    // 玩家選擇跳過
    return addLog(st, `⚡ 力之沙漏：選擇跳過，不附能量`, idx);
  }
  // 將選中的能量實例從 discard 移到 active.energyAttached
  const energyInst = player.discard.find(c => c.iid === iids[0]);
  if (!energyInst) return addLog(st, `⚡ 力之沙漏：選擇無效（能量不存在）`, idx);
  const energyCard = pool.get(energyInst.cardId);
  const newDiscard = player.discard.filter(c => c.iid !== iids[0]);
  const newActive = { ...active, energyAttached: [...active.energyAttached, energyInst] };
  const newPlayer = { ...player, active: newActive, discard: newDiscard };
  let s = { ...st, players: [...st.players] as [typeof player, typeof player] };
  (s as any).pendingSelection = undefined;
  s.players[idx] = newPlayer;
  s = addLog(s, `⚡ 力之沙漏：將 ${energyCard?.name ?? '基本能量'} 附加到 ${pool.get(active.cardId)?.name ?? '?'}`, idx);
  // 若 endTurnAfter，設定 turnPhase 為 end 以繼續 END_TURN 流程
  if (params?.endTurnAfter) {
    s = { ...s, turnPhase: 'end' };
  }
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H5 — 擲硬幣正面 +N 傷害（PRE）
// ══════════════════════════════════════════════════════════════════════════════

// ⭐v6.391：改為 export —— M-P（J）批次 1 的 水水獺｜貝殼刃 要用同一份判準（Rule 38）。
export function coinPlusDmg(base: number, bonus: number): AttackPreFn {
  return (state, aIdx) => {
    const r = flipCoinsWithLog(state, 1, '招式擲硬幣', aIdx);
    const dmg = base + (r.heads ? bonus : 0);
    return { state: addLog(r.state, r.heads ? `→ +${bonus}（${dmg}）` : `→ 無加成（${dmg}）`, aIdx), damage: dmg };
  };
}
regPre('瑪力露麗|嬉鬧', coinPlusDmg(30, 30));
regPre('大炭車|擊飛', coinPlusDmg(20, 40));
regPre('土狼犬|咬盡', coinPlusDmg(30, 20));
regPre('小火焰猴|吹火', coinPlusDmg(20, 20));
regPre('伊布|電光一閃', coinPlusDmg(20, 20));
regPre('啃果蟲|回轉攻擊', coinPlusDmg(10, 20));
regPre('不良蛙|蛙跳', coinPlusDmg(20, 20));
regPre('強顎雞母蟲|伏擊', coinPlusDmg(10, 30));
regPre('炎兔兒|電光一閃', coinPlusDmg(10, 10));
regPre('花療環環|嬉鬧', coinPlusDmg(20, 20));
regPre('潤水鴨|燕返', coinPlusDmg(10, 20));

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H6 — 擲硬幣正面附加狀態（POST）
// ══════════════════════════════════════════════════════════════════════════════

export function coinStatusPost(status: 'poisoned'|'burned'|'asleep'|'confused'|'paralyzed'): AttackPostFn {
  return (state, aIdx, pool) => {
    const r = flipCoinsWithLog(state, 1, '招式擲硬幣', aIdx);
    if (!r.heads) return addLog(r.state, '→ 無附加狀態', aIdx);
    state = r.state;
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const def = { ...players[dIdx] };
    if (!def.active) return state;
    // v2.91：憨憨臉免疫混亂
    if (status === 'confused' && isConfusionImmune(state, dIdx, def.active, pool)) {
      const name = pool.get(def.active.cardId)?.name ?? '?';
      return addLog(state, `正面！但 ${name}｜憨憨臉：免疫【混亂】`, aIdx);
    }
    // v2.992：不眠（咕咕）— 免疫睡眠
    if (status === 'asleep' && isSleepImmune(state, dIdx, def.active, pool)) {
      const name = pool.get(def.active.cardId)?.name ?? '?';
      return addLog(state, `正面！但 ${name}｜不眠：免疫【睡眠】`, aIdx);
    }
    // v2.92：統一走 canApplyAttackEffectToTarget — 涵蓋薄霧能量 / 硬岩【鬥】能量 /
    // 皇帝之勢 / 抵抗之幕（基礎火箭隊）。
    if (def.active) {
      const defCardForGuard = pool.get(def.active.cardId);
      const guardCSP = canApplyEffectToTarget(state, aIdx, def.active, defCardForGuard, 'attack-effect', pool);
      if (guardCSP.blocked) {
        const defCoinName = pool.get(def.active.cardId)?.name ?? '?';
        return addLog(state, `正面！但 ${defCoinName}｜${guardCSP.reason}`, aIdx);
      }
    }
    // v4.965: 用 applyStatusToActive 正確處理狀態共存（不蓋掉原中毒/灼傷）
    def.active = applyStatusToActive(def.active, status);
    players[dIdx] = def;
    // ⭐v6.556：狀態名稱走 status-display.ts（台灣官方用詞「灼傷」，原本寫「燒傷」）
    return addLog({ ...state, players }, `正面！對手${STATUS_NAME[status] ?? status}`, aIdx);
  };
}
regPost('火斑喵|擊掌奇襲', coinStatusPost('paralyzed'));
regPost('捷拉奧拉|麻麻關節', coinStatusPost('paralyzed'));
regPost('大舌舔|泰山壓頂', coinStatusPost('paralyzed'));
regPost('呱頭蛙|麻麻水', coinStatusPost('paralyzed'));
regPost('閃電鳥|電磁波', coinStatusPost('paralyzed'));
regPost('電肚蛙|電擊', coinStatusPost('paralyzed'));
regPost('赫拉克羅斯|泰山壓頂', coinStatusPost('paralyzed'));
regPost('電海燕|電擊', coinStatusPost('paralyzed'));
regPost('頑皮熊貓|瞪眼', coinStatusPost('paralyzed'));
regPost('幾何雪花|冰凍光束', coinStatusPost('paralyzed'));
regPost('太陽伊布|念力', coinStatusPost('paralyzed'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H7 — 攻擊時抽牌（POST）
// ══════════════════════════════════════════════════════════════════════════════

function drawPost(n: number): AttackPostFn {
  return (state, aIdx) => updatePlayer(state, aIdx, p => {
    const taken = p.deck.slice(0, n);
    return { ...p, deck: p.deck.slice(n), hand: [...p.hand, ...taken] };
  });
}
regPost('凱路迪歐|快速抽出', drawPost(2));
regPost('古玉魚|吸引', drawPost(2));
regPost('傘電蜥|呼喚', drawPost(1));
regPost('鴨寶寶|雙重抽出', drawPost(2));
regPost('木木梟|叼', drawPost(1));
regPost('電擊獸|呼喚', drawPost(1));
regPost('齒輪兒|吸引', drawPost(1));

// 特殊：手牌洗回 + 抽 N
regPost('猛雷鼓ex|濺射咆哮', (state, aIdx) =>
  drawCards(discardHand(state, aIdx), aIdx, 6, n => `濺射咆哮：手牌全部丟棄，抽 ${n} 張`));

// 手牌洗回牌庫 + 抽 N
regPost('比克提尼|啪噠啪噠', (state, aIdx) => {
  const shuffled = updatePlayer(state, aIdx, p => ({ ...p, hand: [], deck: shuffle([...p.deck, ...p.hand]) }));
  return drawCards(shuffled, aIdx, 6, n => `啪噠啪噠：手牌洗回牌庫，抽 ${n} 張`);
});

// 雙方各抽 N
regPost('花療環環|花流浴', (state, aIdx) => {
  const oIdx = (1 - aIdx) as 0 | 1;
  const next = drawCards(state, aIdx, 3, n => `花流浴：${state.players[aIdx].name} 抽 ${n} 張`);
  return drawCards(next, oIdx, 3, n => `花流浴：${state.players[oIdx].name} 抽 ${n} 張`);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H8 — 下回合這隻無法使用招式（cantAttackPending 機制）
// ══════════════════════════════════════════════════════════════════════════════

export function selfCantAttackNextPost(): AttackPostFn {
  return (state, aIdx) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) att.active = { ...att.active, cantAttackPending: true };
    players[aIdx] = att;
    return { ...state, players };
  };
}
// v5.115：卡面區分「無法使用招式（全擋）」vs「無法使用『這招』（單擋）」兩類。
//   single-attack 類用 blockedAttackNamesNextTurn:[name]（仿哲爾尼亞斯|光明角擊 pattern），
//   讓下回合仍可用其他招式（含古空棘魚|潛入記憶提供的進化前招式）。
//   all-attacks 類保持 cantAttackPending 全擋。
function selfBlockSpecificAttackNextPost(attackName: string): AttackPostFn {
  return (state, aIdx) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) {
      const cur = att.active.blockedAttackNamesNextTurn ?? [];
      att.active = { ...att.active, blockedAttackNamesNextTurn: [...cur, attackName] };
    }
    players[aIdx] = att;
    return { ...state, players };
  };
}
// 卡面「無法使用『駭浪』」— 只擋這招（下回合仍可用其他招式 + 潛入記憶招式）
regPost('大力鱷|駭浪', selfBlockSpecificAttackNextPost('駭浪'));
// 卡面「無法使用『猛擊在地』」— 同上
regPost('飛天螳螂|猛擊在地', selfBlockSpecificAttackNextPost('猛擊在地'));
// 卡面「無法使用招式」— 全擋（含進化前招式）
regPost('瑪力露麗|力量衝撞', selfCantAttackNextPost());
regPost('斗笠菇|關節衝擊', selfCantAttackNextPost());
regPost('鐵斑葉ex|稜鏡刀鋒', selfCantAttackNextPost());

// 對手受招後下回合無法攻擊
export function applyOppActiveDebuffPost(
  label: string,
  mutate: (active: CardInstance) => CardInstance,
  successMsg?: string,
): AttackPostFn {
  // v5.806：通用「對手戰鬥位 debuff」中央管線 — 一律先過招式效果免疫 gate(化隱/純樸/薄霧能量/皇帝之勢…)
  //   再套 mutate。收斂散落卡檔手刻設「下個對手回合」debuff 旗標(原漏免疫 gate):詛咒根 無法附能 /
  //   鼓擊 增招式+撤退費 / 白日夢 附能即結束回合 等。
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    const defCard = pool.get(d.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, d.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state, `${label}：${defCard?.name ?? '?'}｜${guard.reason}`, aIdx);
    }
    const s = updatePlayer(state, dIdx, p => (p.active ? { ...p, active: mutate(p.active) } : p));
    return successMsg ? addLog(s, successMsg, aIdx) : s;
  };
}

export function defCantAttackNextPost(label = ''): AttackPostFn {
  // v5.805：export + 可選 label，收斂 v2590 漏免疫 gate 的本地同名版。
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const _pre = label ? `${label}：` : '';
    const players = [...state.players] as [PlayerState, PlayerState];
    const def = { ...players[dIdx] };
    if (!def.active) return state;
    // v2.91 招式效果免疫檢查
    const defCard = pool.get(def.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, def.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state, `${defCard?.name ?? '?'}｜${guard.reason}（不施加「下回合無法使用招式」）`, aIdx);
    }
    def.active = { ...def.active, cantAttackPending: true };
    players[dIdx] = def;
    return addLog({ ...state, players }, `${_pre}對手下回合無法使用招式`, aIdx);
  };
}
regPost('雪絨蛾|冰冷寒氣', defCantAttackNextPost());

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H9 — 下一次被攻擊傷害 -N（新機制 damageReduceNextHit）
// ══════════════════════════════════════════════════════════════════════════════

export function selfDmgReducePost(n: number): AttackPostFn {
  return (state, aIdx) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) att.active = { ...att.active, damageReduceNextHit: n };
    players[aIdx] = att;
    return addLog({ ...state, players }, `下次受到招式傷害 -${n}`, aIdx);
  };
}
regPost('樹林龜|甲殼衝撞', selfDmgReducePost(20));
regPost('橡實果|硬化', selfDmgReducePost(30));
regPost('巨鉗螳螂ex|鋼翼', selfDmgReducePost(50));
regPost('煤炭龜|甲殼衝撞', selfDmgReducePost(30));
regPost('波士可多拉|防守利爪', selfDmgReducePost(50));
regPost('噗隆隆|硬化', selfDmgReducePost(30));
regPost('飄飄球|膨脹', selfDmgReducePost(10));

// 對手受招後下回合使用招式傷害 -N
// v3.22：改寫 nextOwnAttackPenalty（attacker-side debuff，由對手變 attacker 時消耗）
//   原本寫 damageReduceNextHit 跟「自己下次被打 -N」共用 field 導致誤消耗 bug。
export function defNextAtkReducePost(n: number, label = ''): AttackPostFn {
  // v5.803：export + 可選 label，收斂 v2580/v2620 兩份漏免疫 gate 的本地同名版。
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const _pre = label ? `${label}：` : '';
    const players = [...state.players] as [PlayerState, PlayerState];
    const def = { ...players[dIdx] };
    if (!def.active) return state;
    // v2.91 招式效果免疫檢查
    const defCard = pool.get(def.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, def.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state, `${defCard?.name ?? '?'}｜${guard.reason}（不施加「下次出招 -${n}」）`, aIdx);
    }
    def.active = { ...def.active, nextOwnAttackPenalty: n };
    players[dIdx] = def;
    return addLog({ ...state, players }, `${_pre}對手下次使用招式傷害 -${n}`, aIdx);
  };
}
regPost('黑魯加|大聲咆哮', defNextAtkReducePost(100));
regPost('嘎啦嘎啦|叫聲', defNextAtkReducePost(40));
regPost('超級火炎獅ex|吠', defNextAtkReducePost(50)); // 受招寶可夢下回合使用招式傷害 -50

// ══════════════════════════════════════════════════════════════════════════════
// Session 38g H13 — bench snipe / spray 批次（13 張）
// 使用 hitBenchAll / hitBenchPickPost helper，bench 不計算弱點・抵抗力已內建
// ══════════════════════════════════════════════════════════════════════════════

// ── P1：對指定方「所有備戰」施加固定傷害（3 張）────────────────────────────
// 穿山王 地震 — 自己所有備戰 10
regPost('穿山王|地震', (state, aIdx, pool) =>
  hitBenchAll(state, aIdx, aIdx, 10, pool, '地震'));
// 焚焰蚣 燃燒熱浪 — 自己所有備戰 30
regPost('焚焰蚣|燃燒熱浪', (state, aIdx, pool) =>
  hitBenchAll(state, aIdx, aIdx, 30, pool, '燃燒熱浪'));
// 電飛鼠 天空波 — 雙方所有備戰各 10
regPost('電飛鼠|天空波', (state, aIdx, pool) => {
  // ⭐v6.536（Fable 審查 P1-1）：雙方的備戰同時受傷 ⇒ 自己那一側取完／被取完時寫的終局先收回，
  //   對手那一側照常結算，勝負交動作出口的中央重判（雙方同時取完 ⇒ 依放置規則）。
  const s0 = hitBenchAll(state, aIdx, aIdx, 10, pool, '天空波');
  const s1 = state.phase !== 'game-over' ? liftEndgameForOnKoV6361(s0) : s0;
  return hitBenchAll(s1, aIdx, (1 - aIdx) as 0 | 1, 10, pool, '天空波');
});

// ── P2：選 N 隻備戰各施加固定傷害（5 張）──────────────────────────────────
// 奇麒麟ex 惡劣光束 — 選對手 1 隻備戰 30
regPost('奇麒麟ex|惡劣光束', (state, aIdx, _pool) =>
  hitBenchPickPost(state, aIdx, 'opp', 1, 30, '惡劣光束'));
// 摩托蜥ex 突圍 — 選對手 1 隻備戰 30
regPost('摩托蜥ex|突圍', (state, aIdx, _pool) =>
  hitBenchPickPost(state, aIdx, 'opp', 1, 30, '突圍'));
// 冰伊布ex 冰霜子彈 — 選對手 1 隻備戰 30
regPost('冰伊布ex|冰霜子彈', (state, aIdx, _pool) =>
  hitBenchPickPost(state, aIdx, 'opp', 1, 30, '冰霜子彈'));
// 三首惡龍ex 黑曜石 — 選對手 2 隻備戰各 130
regPost('三首惡龍ex|黑曜石', (state, aIdx, _pool) =>
  hitBenchPickPost(state, aIdx, 'opp', 2, 130, '黑曜石'));
// 麒麟奇 雙向頭擊 — 選自己 1 隻備戰 10
regPost('麒麟奇|雙向頭擊', (state, aIdx, _pool) =>
  hitBenchPickPost(state, aIdx, 'self', 1, 10, '雙向頭擊'));

// ── P3：條件式 +N 傷害（regPre 修改傷害，3 張）────────────────────────────
// 老翁龍 盛怒炮 — 若自己所有備戰都有傷，+120（基礎 100）
regPre('老翁龍|盛怒炮', (state, aIdx, _pool) => {
  const bench = state.players[aIdx].bench;
  const bonus = bench.length > 0 && bench.every(c => c.damage > 0) ? 120 : 0;
  return { state, damage: 100 + bonus };
});
// 洗翠 風速狗 驕傲獠牙 — 若自己備戰任一有傷，+90（基礎 30）
regPre('洗翠 風速狗|驕傲獠牙', (state, aIdx, _pool) => {
  const anyDamaged = state.players[aIdx].bench.some(c => c.damage > 0);
  return { state, damage: 30 + (anyDamaged ? 90 : 0) };
});
// 鐵頭殼 滅絕斬 — 若對手備戰 ≥3 隻，+80（基礎 40）
regPre('鐵頭殼|滅絕斬', (state, aIdx, _pool) => {
  const oppBench = state.players[(1 - aIdx) as 0 | 1].bench.length;
  return { state, damage: 40 + (oppBench >= 3 ? 80 : 0) };
});

// ── P4：條件式 bench 傷害 + stadium 丟棄（1 張）────────────────────────────
// 古鼎鹿 大地斷裂 — 若場上有 Stadium：對手所有備戰 30 + 丟棄 Stadium
//   v2.244 升級：用 discardActiveStadium helper 丟回擁有者棄牌堆（不再簡化丟到攻擊方）。
regPost('古鼎鹿|大地斷裂', (state, aIdx, pool) => {
  if (!state.activeStadium) return state;
  const stadiumCard = pool.get(state.activeStadium.cardId);
  let s = discardActiveStadium(state, aIdx);
  s = addLog(s, `大地斷裂：將場地卡 ${stadiumCard?.name ?? '?'} 丟棄`, aIdx);
  return hitBenchAll(s, aIdx, (1 - aIdx) as 0 | 1, 30, pool, '大地斷裂');
});

// ── P5：條件式 選 2 隻對手備戰施加 120（1 張）──────────────────────────────
// 古簡蝸 貪婪危害 — 若自己牌庫 ≤3 張，對手選 2 隻備戰各 120
regPost('古簡蝸|貪婪危害', (state, aIdx, _pool) => {
  if (state.players[aIdx].deck.length > 3) return state;
  return hitBenchPickPost(state, aIdx, 'opp', 2, 120, '貪婪危害');
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 32 H11 — 被動特性：受傷減 N / 免疫
// ══════════════════════════════════════════════════════════════════════════════

/** 特性名 → 受招式傷害 -N（被動） */
export const PASSIVE_DAMAGE_REDUCE = new Map<string, number>([
  ['鑽石膜', 30],       // 超級蒂安希ex — 原本 hard-coded 在 engine
  ['堅硬甲殼', 20],     // 草苗龜
  ['密林之軀', 30],     // 巨蔓藤
  ['柔軟羊毛', 30],     // 毛毛角羊
  ['堅堅之軀', 30],     // 浩大鯨
  ['堅硬身軀', 20],     // v2.217 鐵殼蛹（J） — 受招式傷害 -20
  // v2.267 wave 1：純被動傷害減免 ───────────────────────────────────────
  ['威嚇之牙', 30],     // 火炎獅 M1S Stage1 130HP — 「只要這隻寶可夢在戰鬥場上，
                        //   對手的戰鬥寶可夢使用的招式的傷害『-30』點。」
                        //   持有者只在 active 才生效，但 PASSIVE_DAMAGE_REDUCE
                        //   套用點 (engine.ts) 是掃 defenderCard.abilities，
                        //   defenderCard 必為 active，所以條件天然成立。
  ['泥巴膜', 30],       // 重泥挽馬 SV9a Stage1 150HP — 「這隻寶可夢受到招式的傷害『-30』點。」
                        //   無 active 限制，但同樣只有 active 會被攻擊，效果等價。
  // v2.992 Group 1 (A 類)
  ['毛皮大衣', 20],     // 多麗米亞(H) — 受招式傷害 -20
  ['爆炸頭防守', 30],   // 爆炸頭水牛ex(I) — 受招式傷害 -30
  // ⭐v6.347 M6a 022/103 皮卡丘｜寂寞眼神（J，Basic【雷】60HP）—
  //   卡面逐字：「只要這隻寶可夢在戰鬥場上，對手的戰鬥寶可夢使用的招式的傷害「-20」點。」
  //   ⚠ 與 火炎獅｜威嚇之牙／陳舊的顎之化石｜威嚇之顎 **卡面逐字同構**（只差數字）
  //     ⇒ 位置限制一律登記在下方 ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES（v6.208 的唯一宣告），
  //       不可以在這裡或任何消費點另寫一份 location 判斷。
  ['寂寞眼神', 20],
]);

/**
 * ⭐⭐⭐ v6.208【中央宣告 + 中央述詞】被動減傷特性中，卡面寫「只要這隻寶可夢**在戰鬥場上**」的那一類。
 *
 * 站長裁定（2026-08-18）：火炎獅｜威嚇之牙 與 陳舊的顎之化石｜威嚇之顎 的卡面**逐字相同**
 *   「只要這隻寶可夢在戰鬥場上，對手的戰鬥寶可夢使用的招式的傷害「-30」點。」
 * ⇒ 位置限制**只能有一份宣告**，不可以兩張各寫一份 location 判斷。
 *
 * 真 bug（v6.208 行為端實測）：`PASSIVE_DAMAGE_REDUCE` 有兩個消費點 ——
 *   ・`engine.ts applyDefenderReductionsBlockA`（防守方一定是戰鬥位）
 *   ・`effects.ts _applyBenchAbilityReduce`（狙擊／多目標／hitBenchAll 打**備戰**）
 * 後者不分位置地掃 `victimCard.abilities`，所以 威嚇之牙 在**備戰被狙擊時也 -30**
 *   （實測：備戰火炎獅受 100 → 只吃到 70）。`PASSIVE_DAMAGE_REDUCE` 上方的區塊註解
 *   寫著「不涵蓋（戰鬥位 only，卡面明確）：火炎獅|威嚇之牙」—— **註解在說謊，程式有涵蓋**。
 *
 * ⚠ 這張表**不是白名單**：守衛 `test-v6208` 會掃全卡池 H/I/J，凡是
 *   「被動減傷路徑會消費到、且 `abilities[].effect` 以『只要這隻寶可夢在戰鬥場上』開頭」的特性
 *   一律必須出現在這裡，漏一個就亮紅（新卡自動抓得到）。
 */
export const ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES: ReadonlySet<string> = new Set<string>([
  '威嚇之牙',  // 火炎獅（M1S/I，Stage1）— PASSIVE_DAMAGE_REDUCE -30
  '威嚇之顎',  // 陳舊的顎之化石（J，化石 Item）— engine.ts 內按卡名手刻的 -30（v6.207 才接上消除閘）
  '寂寞眼神',  // ⭐v6.347 皮卡丘（M6a 022/103，J，Basic）— PASSIVE_DAMAGE_REDUCE -20
]);

// >>> v6519-attacker-immune-reduce
/**
 * ⭐v6.519【中央宣告＋中央述詞】被動減傷特性中，**減傷對象是攻擊方**（卡面「對手的戰鬥寶可夢使用的招式的傷害 -N」）的那一類。
 *   官方 Q&A（深淵之瞳）：化隱的詛咒娃娃對火炎獅使出玩偶捕捉 ⇒ 不會 -30；PTCG_RULES 同型判例：光之翼的超級皮可西ex 亦然。
 *   對照：鑽石膜這類「這隻寶可夢受到的傷害 -N」作用在持有者自己身上 ⇒ 攻擊方的化隱擋不住（不在本清單）。
 *   ⚠ 與 ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES 語意不同（一個講位置、一個講對象）⇒ 分開宣告。
 *   ⭐v6.527 加灰塵山｜垃圾洩氣（卡面「對手身上附有寶可夢道具卡的戰鬥寶可夢使用的招式的傷害 -20」，減傷對象同樣是攻擊方）：
 *     站長 2026-10-11 裁定「也不生效，化隱 光之翼不會受到對手特性影響」（與威嚇之牙同原理；Fable 補審 v6.519 F1）。
 *     它是 field-wide 寫法（不在 ACTIVE_ONLY 表、不走 PASSIVE_DAMAGE_REDUCE 迴圈），兩個消費點各自問這支述詞。
 */
export const ATTACKER_TARGETED_PASSIVE_REDUCE_ABILITIES: ReadonlySet<string> = new Set<string>(['威嚇之牙', '威嚇之顎', '寂寞眼神', '垃圾洩氣']);
/** 攻擊方不受持有者（holderIdx）一側的特性效果影響 ⇒ 回擋下的理由（log 用）；不擋回 null。 */
export function passiveReduceBlockedByAttackerImmunity(
  state: GameState, holderIdx: 0 | 1, abilityName: string,
  attackerInst: CardInstance | null | undefined, pool: Map<string, Card>,
): string | null {
  if (!attackerInst || !ATTACKER_TARGETED_PASSIVE_REDUCE_ABILITIES.has(abilityName)) return null;
  // 改變攻擊方招式的傷害，不是放置傷害指示物 ⇒ counterPlacement=false
  return oppAbilityEffectBlockReason(state, holderIdx, attackerInst, pool, false);
}
// <<< v6519-attacker-immune-reduce

/**
 * ⭐ 這個被動減傷特性在 `location` 這個位置生效嗎？（`ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES` 的唯一述詞）
 *
 * 兩個消費點（engine 戰鬥位管線 / effects 備戰管線）＋ 化石那份手刻 -30 一律問這一支，
 * **禁止再各寫一份 `location === 'active'`**。
 */
export function passiveReduceAppliesAtLocation(
  abilityName: string,
  location: 'active' | 'bench',
): boolean {
  if (!ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES.has(abilityName)) return true;
  return location === 'active';
}

/**
 * Wave 42：攻擊方場上的被動特性「+N 攻擊傷害」查表。
 * 特性名 → (attackerCard) => 是否對此攻擊者生效 & 加多少傷害。
 * engine 在 weakness 之前、已過 skipWeakRes/skipDefEffects 判斷區塊之外套用（屬於攻擊方效果，不受 skipDefEffects 影響）。
 * 多個來源可疊加（例如場上同時有 2 隻羅絲雷朵），以擁有特性的 Pokemon 張數乘算。
 */
// v2.133：簽名擴充 — 第二參數加入 defenderCard 讓某些被動能依對手卡片資訊判定加成
// v2.278 Wave 4：再擴 state / aIdx / pool — 讓被動能依場上局勢（獎賞數、自方場上其他寶可夢）判定加成
//   （原本 1~2 arg 的條目仍兼容；新加入的條目可選擇使用後三個參數）
export const PASSIVE_ATTACK_BONUS = new Map<string, (
  attackerCard: Card,
  defenderCard?: Card,
  state?: GameState,
  aIdx?: 0 | 1,
  pool?: Map<string, Card>,
  // ⭐ v6.258：特性**持有者**的實體。自指型（卡面「這隻寶可夢使用的招式」）條目需要它
  //   才能讀持有者自己的狀態（如 憤怒穴 的傷害指示物數）。由中央 dispatch
  //   collectPassiveAttackBonuses 一律傳入；未列入 PASSIVE_ATTACK_SELF_SUBJECT 的
  //   全場型條目可以忽略。
  holderInst?: CardInstance,
  // ⭐v6.702：攻擊方此刻的場上有效屬性（多重屬性特性），由 collectPassiveAttackBonuses 一律傳入。
  //   卡面「自己的【X】寶可夢使用的招式」型條目一律讀它，不可讀 attackerCard.pokemonType。
  attackerTypes?: string[],
) => number>([
  // 竹蘭的羅絲雷朵｜輝煌聲援 — 只要這隻在場上，自己「竹蘭的」寶可夢招式傷害 +30
  ['輝煌聲援', (att) => att.name.includes('竹蘭的') ? 30 : 0],
  // 電蜘蛛｜複眼 — 卡面逐字：「**這隻寶可夢**使用的招式，對對手的戰鬥場的擁有特性的
  //   寶可夢造成的傷害「+50」點。」⇒ 主詞＝持有者本人（自指型）。
  // v6.049：「擁有特性的」要看**當下有效的**特性（監視塔/初始化/暗夜羽擊/黏著束縛消除後就不算）
  // ⭐ v6.258：原本靠 `att.name !== '電蜘蛛'` 假裝自指 —— att 是**攻擊者**的卡，
  //   dispatch 掃的卻是整個己方場找持有者 ⇒ 沒印「複眼」的 電蜘蛛（SV11W 三張）當攻擊者、
  //   有印的（SV6a/MC）在備戰時會誤加成（實測 放電 50 → 100）。
  //   改由中央 PASSIVE_ATTACK_SELF_SUBJECT 主詞閘保證 holder === attacker。
  ['複眼', (_att, def, state, aIdx, pool) => {
    if (!def) return 0;
    if (!state || aIdx == null || !pool) return (def.abilities?.length ?? 0) > 0 ? 50 : 0;
    const dIdx = (1 - aIdx) as 0 | 1;
    const defInst = state.players[dIdx].active;
    return hasAnyEffectiveAbility(state, defInst, def, dIdx, 'active', pool) ? 50 : 0;
  }],
  // v2.154 鐵頭殼ex｜鈷藍指令 — 只要場上，自己「未來」寶可夢（鐵頭殼ex 除外）+20 傷害
  //   engine 在 attacker 場上每張卡都會檢查 abilities → 鐵頭殼ex 觸發此項
  //   bonus 套用到 attacker 卡 (att 是攻擊發動者本人，不是 鐵頭殼ex 自己)
  ['鈷藍指令', (att) => {
    if (att.name === '鐵頭殼ex') return 0;  // 鐵頭殼ex 自己除外
    return att.tags?.includes('未來') ? 20 : 0;
  }],
  // v2.267 wave 1：被動攻擊加成 ───────────────────────────────────────
  // 鹽石巨靈｜力之鹽 — 「只要這隻寶可夢在場上，自己的【鬥】寶可夢使用的招式，
  //   對對手的戰鬥寶可夢造成的傷害『+30』點。」(MC Stage2 180HP)
  //   ⭐v6.702「自己的【鬥】寶可夢」＝攻擊方場上有效屬性（第 7 參數由中央 collectPassiveAttackBonuses 傳入）
  ['力之鹽', (att, _d, _s, _a, _p, _h, atkTypes) => (atkTypes ?? (att.pokemonType ? [att.pokemonType] : [])).includes('Fighting') ? 30 : 0],
  // 君主蛇ex｜皇家聲援 — 「只要這隻寶可夢在場上，自己的寶可夢使用的招式，
  //   對對手的戰鬥寶可夢造成的傷害『+20』點。」(SV11B Stage2 320HP)
  //   無條件 +20（君主蛇ex 自己也算）。多隻場上會疊加，但 PTCG 場上不會
  //   有多隻 Stage2 ex，實務無疊加問題。
  ['皇家聲援', () => 20],
  // 赫普的卡比獸｜大方 — 「只要這隻寶可夢在場上，自己的『赫普的寶可夢』使用的招式，
  //   對對手的戰鬥寶可夢造成的傷害『+30』點。無論有多少隻擁有這個特性的寶可夢，
  //   這個效果也不會重複。」(SV9 Basic 150HP)
  // P2-3 fix：此特性在 engine.ts 的 PASSIVE_ATTACK_BONUS loop 中，
  //   透過 PASSIVE_ATTACK_NO_STACK set 確保只加成一次（dedup by ability name）。
  ['大方', (att) => att.name.includes('赫普的') ? 30 : 0],

  // v2.278 Wave 4：「自身招式」+ 對局狀態判定 ─────────────────────────
  //
  // 仆斬將軍｜大將（M2a Stage2 170HP）— 卡面逐字：
  //   「**這隻寶可夢**使用的招式，對對手的戰鬥寶可夢造成的傷害，
  //    依對手已經獲得的獎賞卡每1張「+30」點。」⇒ 主詞＝持有者本人（自指型）。
  //   - 對手「已獲得獎賞」= 6 - opp.prizes.length（剩餘的相反）。
  // ⭐ v6.258：原本 `att.name !== '仆斬將軍'` 的註解寫「attackerCard 永遠是攻擊發動者本人，
  //   所以這個 gate 等價於只在仆斬將軍自己攻擊時加成」—— **推論錯了**：dispatch 迴圈掃的是
  //   整個己方場找持有者，attacker 是誰跟 holder 是誰是兩件事。仆斬將軍【MC 473/742・H】
  //   這張印刷沒有「大將」，它當攻擊者時只要備戰有一隻 M2a 版就會誤加成
  //   （實測 肘擊 40 → 100）。改由中央 PASSIVE_ATTACK_SELF_SUBJECT 主詞閘保證
  //   holder === attacker（順帶治好「兩隻都有特性時備戰疊加」）。
  ['大將', (_att, _def, state, aIdx) => {
    if (!state || aIdx == null) return 0;
    const dIdx = (1 - aIdx) as 0 | 1;
    const taken = 6 - state.players[dIdx].prizes.length;
    return taken * 30;
  }],

  // 飯匙蛇｜激動力量（M2 Basic 120HP）—
  //   「若自己的場上有【惡】屬性的『超級進化寶可夢【ex】』，
  //    則這隻寶可夢使用的招式，對對手的戰鬥寶可夢造成的傷害『+120』點。」
  //   ⭐ v6.258：主詞是「**這隻寶可夢**使用的招式」⇒ 自指型，列入
  //     PASSIVE_ATTACK_SELF_SUBJECT，由中央閘保證 holder === attacker
  //     （飯匙蛇目前只有 M2 一種印刷，但主詞判定不該依賴「剛好只有一張」）。
  //   - 條件：自方場上 active 或 bench 任一張為 Darkness 屬 + subtype='ex' + name 開頭「超級」
  //     （Mega ex 識別模式：與專案其他地方一致，見 prizesForKO / pokemon_search.ts 等）。
  ['激動力量', (_att, _def, state, aIdx, pool) => {
    if (!state || aIdx == null || !pool) return 0;
    const me = state.players[aIdx];
    const all = [
      ...(me.active ? [me.active] : []),
      ...me.bench,
    ];
    for (const inst of all) {
      const c = pool.get(inst.cardId);
      if (!c) continue;
      if (isMegaExCard(c) && fieldPokemonHasType(state, aIdx, inst, pool, 'Darkness')) {   // ⭐v6.702
        return 120;
      }
    }
    return 0;
  }],
]);

/**
 * v2.42 / v2.422 Bug fix：原本 engine 對 PASSIVE_ATTACK_BONUS 全部 dedup by ability 名
 *   （一張只算 1 次）。但卡面語意可分兩類：
 *
 *   (A) 「自己的 X 寶可夢使用的招式 +N」型 — 主語=友方所有符合的 attacker，
 *       per-source 疊加（場上 N 隻擁有特性者貢獻 +N×N）。例：輝煌聲援、力之鹽、
 *       皇家聲援、勝利聲援、鈷藍指令。
 *
 *   (B) 「這隻寶可夢使用的招式 +N」/「自己的『X』攻擊時」型 — 主語=擁有特性者
 *       本人（=attacker），條件式：場上有 1+ 符合的擁有特性者就觸發一次。
 *       fn 內通常有 `att.name === 'X'` gate；engine loop 對 bench 的同名也會
 *       invoke 一次 → 場上 2 隻同名 → 加倍，**錯誤**。需 dedup by name。
 *
 *   (C) 卡面明文「無論有多少隻擁有這個特性的寶可夢，這個效果也不會重複」 —
 *       強制 NO_STACK。例：大方。
 *
 * 此 Set 列出 (B)+(C) 類；engine 對其餘特性允許 per-source 疊加。
 */
export const PASSIVE_ATTACK_NO_STACK: ReadonlySet<string> = new Set([
  '大方',      // (C) 赫普的卡比獸 — 卡面明文「不重複」
  '激動力量',  // (B) 飯匙蛇 — 「這隻寶可夢使用的招式」+ 條件式有【惡】Mega ex
  '大將',      // (B) 仆斬將軍 — 「這隻寶可夢使用的招式」依對手獎賞數
  '複眼',      // (B) 電蜘蛛 — 「自己的『電蜘蛛』攻擊時」對擁有特性的對手 +50
]);

/**
 * ⭐⭐⭐ v6.258 中央述詞：這個被動加成的「主詞」是不是**特性持有者本人**？
 *
 * 卡面逐字（`static/cards`，abilities[].effect）：
 *   ・仆斬將軍｜大將    「**這隻寶可夢**使用的招式，對對手的戰鬥寶可夢造成的傷害，依對手已經獲得的獎賞卡每1張「+30」點。」
 *   ・電蜘蛛｜複眼      「**這隻寶可夢**使用的招式，對對手的戰鬥場的擁有特性的寶可夢造成的傷害「+50」點。」
 *   ・棄世猴｜憤怒穴    「若**這隻寶可夢**身上放置有2個以上的傷害指示物，則**這隻寶可夢**使用的招式，對對手的戰鬥寶可夢造成的傷害「+120」點。」
 *   ・飯匙蛇｜激動力量  「若自己的場上有【惡】屬性的「超級進化寶可夢【ex】」，則**這隻寶可夢**使用的招式，對對手的戰鬥寶可夢造成的傷害「+120」點。」
 *   ⇒ 主詞是「這隻寶可夢」＝**持有者本人** ⇒ 持有者必須就是現在這個攻擊者。
 *
 * 其餘條目主詞是「只要這隻寶可夢在場上，**自己的**〈某類〉寶可夢使用的招式…」＝**全場型**
 *   （輝煌聲援／力之鹽／皇家聲援／鈷藍指令／大方／原始心得／大晴天／勝利聲援）：
 *   持有者只要在場上就對符合條件的友方攻擊者生效，持有者本人不必是攻擊者
 *   ⇒ **絕不可**列入本 Set（列入會把這 8 個特性整組關掉）。
 *
 * ⚠ 為什麼需要這個閘：dispatch 迴圈掃的是**整個己方場**找「印著這個特性的卡」，
 *   而加成卻套在 `attackerCard` 身上。自指型若只用 `att.name === '卡名'` 當 gate，
 *   遇到「**同名不同印刷、其中一版沒印這個特性**」就會誤加成 —— v6.257 實測：
 *   仆斬將軍【MC】肘擊 40→100、棄世猴【M5】幽靈打擊 100→220（直接 KO）、
 *   電蜘蛛【SV11W】放電 50→100。
 *
 * ⚠ 與「同名被動特性應疊加」（v5.725）不衝突：自指型天生只有一個持有者能通過本閘，
 *   全場型不受本閘影響、仍照舊 per-holder 疊加（唯 PASSIVE_ATTACK_NO_STACK 例外）。
 */
export const PASSIVE_ATTACK_SELF_SUBJECT: ReadonlySet<string> = new Set([
  '大將',      // 仆斬將軍 — 「這隻寶可夢使用的招式…依對手已經獲得的獎賞卡每1張+30」
  '複眼',      // 電蜘蛛   — 「這隻寶可夢使用的招式…對擁有特性的對手戰鬥寶可夢+50」
  '憤怒穴',    // 棄世猴   — 「若這隻寶可夢身上…2個以上傷害指示物，則這隻寶可夢使用的招式+120」
  '激動力量',  // 飯匙蛇   — 「…則這隻寶可夢使用的招式…+120」
]);

/**
 * ⭐⭐⭐ v6.258：攻擊方場上被動特性 +N 的**唯一 dispatch 入口**。
 *
 * 三個消費點共用這一份（呼叫端只負責寫 log／formula／加總）：
 *   1. engine.ts     ATTACK 主管線
 *   2. effects.ts    applyAttackerActiveDamageBonuses（狙擊／延後傷害中央 helper）
 *   3. mega_decks.ts computeOliveOilBuff（超級進化 multi-target 路徑）
 * 之前是三份各寫一次迴圈，v6.202 已經因為其中一份漏接特性消除閘吃過一次虧。
 * 守衛 `scripts/test-v6258-passive-attack-subject.mjs` Check L2 斷言
 * `PASSIVE_ATTACK_BONUS.get(` 只出現在本函式內。
 *
 * gate 順序（全部是 continue，順序不影響結果，只影響早退成本）：
 *   ① 火箭隊的監視塔壓制【無】屬性持有者
 *   ② ⭐ 主詞閘：自指型必須 holder === attacker
 *   ③ 特性此刻是否被消除（isAbilityHolderEffective：初始化／暗夜羽擊／黏著束縛／熔岩洞…）
 *   ④ PASSIVE_ATTACK_NO_STACK 卡面明文「不重複」者 dedup by 特性名
 */
export function collectPassiveAttackBonuses(
  state: GameState,
  attackerState: PlayerState,
  aIdx: 0 | 1,
  attackerInst: CardInstance,
  attackerCard: Card,
  defenderCard: Card | undefined,
  pool: Map<string, Card>,
): { name: string; bonus: number }[] {
  const out: { name: string; bonus: number }[] = [];
  const attAll: CardInstance[] = [
    ...(attackerState.active ? [attackerState.active] : []),
    ...attackerState.bench,
  ];
  // ① 火箭隊的監視塔：雙方【無】寶可夢特性失效
  const sdCard = state.activeStadium ? pool.get(state.activeStadium.cardId) : undefined;
  const watchtowerBlocks = !!sdCard && ROCKET_WATCHTOWER_STADIUMS.has(sdCard.name);
  const processedNoStack = new Set<string>();
  // ⭐v6.702 攻擊方場上有效屬性只算一次，傳給每個條目
  const attackerTypes = getAttackerEffectiveTypes(state, aIdx, attackerInst, attackerCard, pool);
  for (const inst of attAll) {
    const c = pool.get(inst.cardId);
    if (!c?.abilities) continue;
    if (watchtowerBlocks && c.pokemonType === 'Colorless') continue;
    const loc: 'active' | 'bench' = attackerState.active?.iid === inst.iid ? 'active' : 'bench';
    for (const ab of c.abilities) {
      const fn = PASSIVE_ATTACK_BONUS.get(ab.name);
      if (!fn) continue;
      // ② ⭐ 主詞閘（v6.258）
      if (PASSIVE_ATTACK_SELF_SUBJECT.has(ab.name) && inst.iid !== attackerInst.iid) continue;
      // ③ 特性此刻有沒有被消除
      if (!isAbilityHolderEffective(state, inst, c, aIdx, ab.name, loc, pool)) continue;
      // ④ 卡面明文「不重複」
      if (PASSIVE_ATTACK_NO_STACK.has(ab.name) && processedNoStack.has(ab.name)) continue;
      const bonus = fn(attackerCard, defenderCard, state, aIdx, pool, inst, attackerTypes);
      if (bonus > 0) {
        if (PASSIVE_ATTACK_NO_STACK.has(ab.name)) processedNoStack.add(ab.name);
        out.push({ name: ab.name, bonus });
      }
    }
  }
  return out;
}

/**
 * 特性名 → 判斷是否完全免疫此攻擊。
 *
 * v2.250 簽名擴充：可選回傳 `{ immune: boolean; newState: GameState }`，讓特性
 * 在判定免疫的同時 mutate state（例如「順滑大衣」需要寫硬幣 log）。
 * 既有 entry 回傳 boolean 仍向下相容；engine.ts loop 兩種型別都處理。
 *
 * 注意：engine 在算 baseDamage 路徑只會 invoke 一次此 check（line 2646-2654），
 * 不會被 UI 預覽多次呼叫，故含 Math.random() 的判定（順滑大衣）安全。
 */
export type ImmunityCheck = (
  attackerCard: Card,
  baseDamage: number,
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  defenderName?: string,
) => boolean | { immune: boolean; newState: GameState };
export const PASSIVE_IMMUNITY = new Map<string, ImmunityCheck>([
  // 奇麒麟ex 尾甲 — 免疫 Basic ex 招式
  // ⭐v6.403：卡面逐字「這隻寶可夢不會受到對手的【基礎】寶可夢的「寶可夢【ex】」招式的傷害。」
  //   ex 那一半收斂到中央述詞；【基礎】那一半**刻意逐字不動**（`!evolvesFrom`）——
  //   這裡拿得到的只有 Card 不是 instance，換成 isBasicPokemonOnField 需要 inst，
  //   換成 isBasicPokemonCard 會多排除 subtype==='Other'／Stage1／Stage2 ⇒ 不是零行為變更。
  ['尾甲', (att) => isPokemonExCard(att) && !att.evolvesFrom],
  // 厄鬼椪 礎石面具ex 礎石之勢 — 免疫有特性的寶可夢招式
  // v6.049：同上 —— 攻擊方特性被消除時就不是「擁有特性的寶可夢」，礎石之勢不該免疫
  ['礎石之勢', (att, _baseDamage, state, aIdx, pool) =>
    hasAnyEffectiveAbility(state, state?.players?.[aIdx]?.active, att, aIdx, 'active', pool)],
  // 暴噬龜 鐵壁硬殼 — 免疫 ≥200 傷害
  ['鐵壁硬殼', (_att, baseDamage) => baseDamage >= 200],
  // 堅盾劍怪 神秘之盾 — 免疫 ex/V 招式
  // ⭐v6.403：卡面「這隻寶可夢不會受到對手的「寶可夢【ex】・【V】」招式的傷害。」（G 標）
  ['神秘之盾', (att) => isRuleBoxExOrV(att)],
  // v2.250 奇諾栗鼠ex 順滑大衣 — 受招式傷害時擲硬幣，正面則不受該傷害
  // v2.253 改用 flipCoinsWithLog（log 含「— 正面/反面」明確格式 → UI queue 觸發動畫）
  ['順滑大衣', (_att, _baseDmg, state, aIdx, _pool, defenderName) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const r = flipCoinsWithLog(state, 1, `${defenderName ?? '?'}｜順滑大衣`, dIdx);
    const newState = addLog(r.state,
      `${defenderName ?? '?'}｜順滑大衣：${r.heads ? '正面 → 免疫此招式傷害！' : '反面 → 受傷害'}`,
      dIdx);
    return { immune: !!r.heads, newState };
  }],
  // v2.267 wave 1：條件式免疫 ───────────────────────────────────────────
  // 岩殿居蟹｜神秘石居 — 「這隻寶可夢不會受到對手的『寶可夢【ex】』招式的傷害。」
  //   (SV9a Stage1 150HP) 卡面只擋傷害（不擋效果），跟「神秘之盾」不同（神秘之盾還擋 V/VMAX，
  //   PTCG 繁中版實務沒 V/VMAX）。
  // v6.070：改走中央 isPokemonExCard（與 膽小蟲｜懦弱 同一述詞；實測零行為變更）
  ['神秘石居', (att) => isPokemonExCard(att)],
  // 美納斯ex｜璀璨鱗片 — 「這隻寶可夢不會受到對手的『太晶』寶可夢招式的傷害與效果的影響。」
  //   (SV8 Stage1 270HP) 太晶是 tags 元素（不是 subtype）。
  //   v2.267：先做擋傷害版本，「效果的影響」需要更廣的 hook（status / 拔能量 / 移指示物 等）
  //   暫不處理；如未來發現 bug 再加 PASSIVE_FULL_PROTECTION 類 set。
  ['璀璨鱗片', (att) => (att.tags ?? []).includes('太晶')],
  // v2.992 仙子伊布(H) | 神秘守護 — 不受對手 ex 招式的傷害
  // ⭐v6.403：卡面「這隻寶可夢不會受到對手的「寶可夢【ex】」招式的傷害。」
  //   ⚠ 與 岩殿居蟹｜神秘石居 是**一模一樣的一句卡面**，收斂前兩張卡卻用了不同述詞
  //     （石居走 isPokemonExCard、守護走 isRulePokemon）—— 散寫法本身就是 bug 的形狀。
  ['神秘守護', (att) => isPokemonExCard(att)],
  // ⭐v6.672 M7 象徵鳥ex｜超級護身：「這隻寶可夢不會受到對手的『超級進化寶可夢【ex】』招式的傷害。」（只擋傷害，不擋效果）
  ['超級護身', (att) => isMegaExCard(att)],
]);

// v5.367：條件式完全免疫特性（神秘石居 / 神秘守護 / 璀璨鱗片 / 尾甲 / 全能硬殼 等「不受對手某類
//   寶可夢招式傷害」型 PASSIVE_IMMUNITY）— 原本只在 engine.ts 主傷害管線消費，凡是「手動結算傷害」
//   的招式 resolver（油之機關槍 / 各狙擊 / bench-hit）都繞過 → 玩家回報：岩殿居蟹 神秘石居 在備戰
//   （甚至戰鬥位）仍被 奧利瓦ex 油之機關槍 打到。此 helper 讓 resolveBenchGuard（bench）與各 resolver
//   的 active 分支共用同一判定。只認「純 boolean predicate」型 entry（依攻擊方屬性判定、無副作用）；
//   跳過「順滑大衣」這種擲幣 mutate state 的 entry（resolveBenchGuard 會被 UI 預覽呼叫，預覽不能擲幣）—
//   擲幣型免疫仍只在主管線（active 防守方）生效。
/**
 * ⭐ v6.165【逐卡宣告】`PASSIVE_IMMUNITY` 裡**依「這一次的傷害量」判定**的特性名。
 *
 * 這張表存在的理由：`passiveImmunityDamageBlock` 服務的路徑（含會被 UI 預覽呼叫的
 * `resolveBenchGuard`）**拿不到真實傷害**，只能拿 `baseDamage = 1` 去探測述詞。對
 * 「攻擊方是不是 ex／有沒有特性」這種**與傷害量無關**的述詞完全正確；但對
 * **暴噬龜｜鐵壁硬殼**（卡面 SV7 10921：「這隻寶可夢不會受到對手的寶可夢『200』以上的
 * 招式的傷害。」）這種依傷害量的述詞，`1 >= 200` 恆為 false ⇒ **該特性在所有手動結算
 * 傷害的路徑上永遠不成立**（引擎主傷害管線有傳真實 baseDamage，那裡一直是對的）。
 *
 * ⇒ 這類特性改由 `passiveImmunityByDamageAmount` 在**最終傷害算完之後**判定
 *   （鏡射 engine.ts 主管線的順序：弱點／抵抗 → 防守方減傷 → PASSIVE_IMMUNITY → 擲幣免傷）。
 *
 * ⚠ 新增「依傷害量」的免疫特性時**必須**同時登記到這裡，否則它會被
 *   `passiveImmunityDamageBlock` 以假值 1 探測 ⇒ 靜默失效。
 *   `scripts/test-v6165-damage-threshold-immunity.mjs` 會掃 `PASSIVE_IMMUNITY` 的每個述詞，
 *   凡是「第 2 個參數（baseDamage）沒有以 `_` 開頭」＝有在用傷害量，卻不在本表 ⇒ FAIL。
 */
export const DAMAGE_AMOUNT_DEPENDENT_IMMUNITY = new Set<string>([
  '鐵壁硬殼',  // 暴噬龜（SV7 10921・H）— 免疫「200」以上的招式傷害
]);

export function passiveImmunityDamageBlock(
  state: GameState,
  actorIdx: 0 | 1,
  /** ⭐ v6.204：防守方的**場上實體**（必填，見下方註解）。 */
  targetInst: CardInstance,
  targetCard: Card | undefined,
  pool: Map<string, Card>,
): { blocked: true; reason: string } | { blocked: false } {
  if (!targetCard?.abilities) return { blocked: false };
  const _defIdx = (1 - actorIdx) as 0 | 1;
  const atkInst = state.players[actorIdx].active;
  const atkCard = atkInst ? pool.get(atkInst.cardId) : undefined;
  if (!atkCard) return { blocked: false };
  // ⭐⭐⭐ v6.204【兩份免疫實作的漂移收斂】
  //   engine.ts 主傷害管線（戰鬥位）早就逐個特性過 `isAbilityHolderEffective`，
  //   而這一份（resolveBenchGuard／狙擊／多目標／UI 預覽共用）只手刻了「初始化」與
  //   「火箭隊的監視塔」兩個來源 ⇒ 同一張卡在兩條路徑上對「特性還在不在」給出不同答案。
  //   實際打得到的漏網（卡面 static/cards 逐字查證）：
  //     ・岩殿居蟹｜神秘石居（Stage1）／美納斯ex｜璀璨鱗片（Stage1+ex）／
  //       奇麒麟ex｜尾甲（Stage1+ex）／仙子伊布｜神秘守護（Stage1）→【傳說的熔岩洞】
  //     ・肋骨海龜｜全能硬殼（**Stage2**）→ 熔岩洞 ＋ 海兔獸｜黏著束縛（備戰2階特性全消）
  //     ・全部 → 招式版暗夜羽擊（abilityNullifiedThisTurn）／passive 振翼髮｜暗夜羽擊
  //   改走 v6.196 中央述詞（location 由它自己從 state 推，呼叫端不必也不可自己算）。
  for (const ab of targetCard.abilities) {
    if (!_v6196HasEffAbilByInst(state, _defIdx, targetInst, pool, ab.name)) continue;
    if (ab.name === '順滑大衣') continue; // 擲幣型，有副作用，不在無狀態/預覽 guard 內呼叫
    // v6.165：依「傷害量」判定的述詞（鐵壁硬殼）不能用假值 1 探測 —— 交給
    //   passiveImmunityByDamageAmount 在最終傷害算完後判。**行為等價**：
    //   `1 >= 200` 本來就恆 false，所以這一行不改變任何既有結果（含 UI 預覽端）。
    if (DAMAGE_AMOUNT_DEPENDENT_IMMUNITY.has(ab.name)) continue;
    const immune = PASSIVE_IMMUNITY.get(ab.name);
    if (!immune) continue;
    const result = immune(atkCard, 1, state, actorIdx, pool, targetCard.name);
    if (result === true) {
      return { blocked: true, reason: `${ab.name}（不受對手該寶可夢招式的傷害）` };
    }
  }
  return { blocked: false };
}

/**
 * ⭐ v6.165【中央收斂】「依這一次的傷害量判定」的被動完全免疫（暴噬龜｜鐵壁硬殼）。
 *
 * **呼叫時機（非常重要）**：必須在該 target 的**最終傷害算完之後**、寫進 `damage` 之前，
 * 且在 on-damaged 反應／擲幣免傷之前 —— 鏡射 `engine.ts` 主傷害管線的既有順序
 * （弱點×2 → 抵抗力 → 防守方減傷 → **PASSIVE_IMMUNITY** → 擲幣免傷 → on-damaged）。
 * 早於弱點去判，「170×弱點2＝340」就會被判成 170 而漏擋。
 *
 * **為什麼不塞進 `resolveMultiTargetDamageGuard`**：那支閘是在算傷害**之前**跑的
 * （它要決定「這個 target 要不要整個跳過」），那時候還沒有傷害量可用。
 *
 * @param finalDamage 這一次**實際即將造成**的傷害（已含弱抗／加成／減傷）。
 * @returns blocked=true 時 caller 應 log `reason` 並把該 target 的傷害視為 0（不觸發 on-damaged）。
 */
export function passiveImmunityByDamageAmount(
  state: GameState,
  actorIdx: 0 | 1,
  target: CardInstance | undefined,
  targetCard: Card | undefined,
  pool: Map<string, Card>,
  finalDamage: number,
  opts: { isBench: boolean },
): { blocked: true; reason: string } | { blocked: false } {
  if (!targetCard?.abilities || !target || !(finalDamage > 0)) return { blocked: false };
  const atkInst = state.players[actorIdx].active;
  const atkCard = atkInst ? pool.get(atkInst.cardId) : undefined;
  if (!atkCard) return { blocked: false };
  const defenderIdx = (1 - actorIdx) as 0 | 1;
  const loc: 'active' | 'bench' = opts.isBench ? 'bench' : 'active';
  for (const ab of targetCard.abilities) {
    if (!DAMAGE_AMOUNT_DEPENDENT_IMMUNITY.has(ab.name)) continue;
    const immune = PASSIVE_IMMUNITY.get(ab.name);
    if (!immune) continue;
    // ⭐ 特性有效性走中央 isAbilityHolderEffective（鐵荊棘ex｜初始化／火箭隊的監視塔／
    //   **傳說的熔岩洞**（消除進化寶可夢特性；暴噬龜是 Stage1）／暗夜羽擊／黏著束縛…），
    //   與 engine.ts 主傷害管線同一條判準 —— 兩條路徑不可以對「特性還在不在」有不同答案。
    if (!isAbilityHolderEffective(state, target, targetCard, defenderIdx, ab.name, loc, pool)) continue;
    // 依傷害量的述詞一律是純 boolean（無副作用、不擲幣）—— 由守衛釘住，故此處不 thread state。
    const result = immune(atkCard, finalDamage, state, actorIdx, pool, targetCard.name);
    if (result === true) {
      return { blocked: true, reason: `${ab.name}（不受此傷害量的對手招式傷害）` };
    }
  }
  return { blocked: false };
}

// v5.368：擲幣型 PASSIVE_IMMUNITY（順滑大衣：受傷害時擲幣，正面則不受該傷害）— 卡面未限戰鬥場，
//   備戰被狙擊/分配傷害打到時也該擲幣。擲幣會 mutate state（寫硬幣 log），**只能在真正結算傷害的
//   resolver 內呼叫**，不可放進會被 UI 預覽呼叫的 resolveBenchGuard / passiveImmunityDamageBlock。
//   只處理「回傳物件（{immune,newState}）」型 entry（擲幣/有狀態）；純 boolean entry 由
//   passiveImmunityDamageBlock 處理，此處呼叫到也無副作用。
export function passiveCoinImmunity(
  state: GameState,
  actorIdx: 0 | 1,
  /** ⭐ v6.204：防守方的**場上實體**（必填，同 passiveImmunityDamageBlock）。 */
  targetInst: CardInstance,
  targetCard: Card | undefined,
  pool: Map<string, Card>,
  /** ⭐v6.771 受傷寶可夢的主人；沒傳＝對手。自己的招式（＝actorIdx）只問卡面沒寫「對手的」的特性。 */
  _defIdx: 0 | 1 = (1 - actorIdx) as 0 | 1,
): { immune: boolean; state: GameState } {
  let s = state;
  if (!targetCard?.abilities) return { immune: false, state: s };
  const atkInst = s.players[actorIdx].active;
  const atkCard = atkInst ? pool.get(atkInst.cardId) : undefined;
  if (!atkCard) return { immune: false, state: s };
  for (const ab of targetCard.abilities) {
    if (_defIdx === actorIdx && !OWN_ATTACK_COVERED_ABILITIES.has(ab.name)) continue;   // ⭐v6.771
    const immune = PASSIVE_IMMUNITY.get(ab.name);
    if (!immune) continue;
    // ⭐⭐⭐ v6.204：同上收斂。這一份原本連「初始化」都沒查（只查了監視塔）——
    //   順滑大衣的持有者奇諾栗鼠ex 是 **Stage1 ＋ ex ＋【無】**，
    //   熔岩洞／監視塔／初始化／暗夜羽擊兩型**四種來源全部打得到**。
    if (!_v6196HasEffAbilByInst(s, _defIdx, targetInst, pool, ab.name)) continue;
    const result = immune(atkCard, 1, s, (1 - _defIdx) as 0 | 1, pool, targetCard.name);   // 第 4 參數＝持有者的對手（擲幣歸持有者）
    if (typeof result !== 'boolean') {
      s = result.newState;
      if (result.immune) return { immune: true, state: s };
    }
  }
  return { immune: false, state: s };
}

// v5.368：手動結算傷害招式（m5 各狙擊等）的統一傷害免疫 guard。組合中立中心（active+bench）＋
//   bench 走 resolveBenchGuard（球形盾牌/花之帷幔/太晶/化石/v5.367 神秘石居等 boolean 免疫）／
//   active 走 passiveImmunityDamageBlock（boolean）＋ 擲幣型 passiveCoinImmunity。threads state。
//   只在真結算呼叫，不可用於預覽。

/**
 * v6.141【中央收斂】多目標／自跑傷害迴圈的「單一 target 招式傷害免疫」總閘。
 *
 * **為什麼需要**：engine 主路徑與 `dealAttackDamageToTarget` 都有完整的免疫判定，但
 * 「自己跑傷害迴圈」的 resolver（油之機關槍的 damage-distribute 之類）是各自手刻的，
 * 每次都要記得逐一補上每一層檢查，漏一層就是靜默的規則錯誤。
 *
 * 玩家回報（v6.141）：雷電獸｜閃光屏障（卡面「在下個對手的回合，這隻寶可夢不會受到
 * **進化寶可夢招式的傷害**」）擋不住奧利瓦ex｜油之機關槍（Stage2＝進化寶可夢）。
 * 根因是那條迴圈**完全沒有 active-side 的免疫判定** —— v4.18 把
 * `canApplyAttackEffectToTarget` 移掉（理由正確：薄霧能量那類只擋招式效果、不該擋傷害），
 * 但**沒有換成 attack-damage 語意的版本**，於是連「不受某類寶可夢招式傷害」這種
 * 純傷害免疫也一起失去了。
 *
 * 四層（順序與既有 resolver 手刻版一致 ⇒ 行為等價，外加補回 active 那層）：
 *   1. 中立中心競技場（規則寶可夢的招式 → 非規則寶可夢免疫）
 *   2. 條件式完全免疫**特性**（神秘石居／神秘守護 等）
 *   3. `canApplyEffectToTarget('attack-damage')` —— 內含備戰守衛（step 3）與
 *      **active 的 per-turn 免疫旗標**（step 4：飛翔／要害斬／阿塞蘿拉／中立中心／
 *      精神防護／**閃光屏障**／熔岩牆／防護代碼／塗層攻擊）
 *   4. 擲幣型免疫（順滑大衣等；會真的擲幣 ⇒ 必須回傳 state）
 *
 * ⚠ 用 `'attack-damage'` 而**不是** `'attack-effect'`：後者會把薄霧能量／對戰圓形／
 *   皇帝之勢／硬岩能量這些「只擋招式效果」的來源也算進來，那正是 v4.18 要修掉的誤擋。
 *
 * ⚠ 卡面寫「不計算對手的戰鬥寶可夢身上的附加效果」的招式（跳躍扣殺／偉大剪／星雲光束／
 *   高速星星／打垮／鑽破壞…）**不該**走這支 —— 它們用 `skipDefEffects` 由 engine 主路徑
 *   bypass 全部防禦。判準是**卡面逐字有沒有那句話**，不是實作方便。
 *
 * @returns `blocked=true` 時 caller 應 log `reason` 並跳過這個 target 的傷害。
 */
export function resolveMultiTargetDamageGuard(
  state: GameState,
  actorIdx: 0 | 1,
  target: CardInstance,
  targetCard: Card | undefined,
  pool: Map<string, Card>,
  opts: {
    isBench: boolean;
    skipCoin?: boolean;
    /**
     * ⭐ v6.164：多目標 resolver 有些同時服務「造成傷害」與「放置傷害指示物」兩種卡面
     * （snipe-multi 的 params.kind）。**只有 `attack-damage` 才是「招式傷害」**，
     * 才套第 1/2/4 層（中立中心／PASSIVE_IMMUNITY／擲幣免疫）——那些卡面一律寫
     * 「不會受到……招式的**傷害**」。`attack-effect`（放指示物）只走第 3 層。
     * 預設 'attack-damage'（維持既有 caller 行為不變）。
     */
    kind?: DamageKind;
    /** 透傳給 canApplyEffectToTarget（對戰圓形等「放置指示物」專屬判定）。 */
    counterPlacement?: boolean;
    /**
     * ⭐v6.703（站長裁定 2026-12-08：同一招同時打多隻／同時放多個指示物 ⇒ 屬性、HP、免疫都看出招當下）：
     *   第 1～3 層（中立中心／條件式免疫／中央閘）改用這份「同批起始場面」判定；
     *   第 4 層擲幣會消耗亂數 ⇒ 仍在當下狀態 `state` 上擲。沒給時與原本相同。
     */
    evalBoard?: GameState;
  },
): { state: GameState; blocked: boolean; reason: string } {
  let s = state;
  const ev = opts.evalBoard ?? state;
  const kind: DamageKind = opts.kind ?? 'attack-damage';
  const isDamage = kind === 'attack-damage';
  const attackerInst = s.players[actorIdx].active;
  const attackerCard = attackerInst ? pool.get(attackerInst.cardId) : undefined;

  if (isDamage) {
    // 1. 中立中心競技場
    if (wouldNeutralCenterBlock(ev, pool, attackerCard, targetCard)) {
      return { state: s, blocked: true, reason: '中立中心競技場 效果' };
    }
    // 2. 條件式完全免疫特性（礎石之勢／神秘之盾／神秘石居／神秘守護／璀璨鱗片／尾甲 …）
    //    ⚠ 已知限制：`passiveImmunityDamageBlock` 是以 `baseDamage = 1` 探測述詞（它同時
    //      服務會被 UI 預覽呼叫的 resolveBenchGuard，拿不到真實傷害），所以**依傷害量判定**
    //      的「暴噬龜｜鐵壁硬殼（免疫 ≥200 傷害）」在這條路徑永遠不成立；engine 主傷害管線
    //      有傳真實 baseDamage，那裡是正確的。現行 H/I/J 沒有單次 ≥200 的多目標招式 ⇒ 無實害。
    //    ⚠ 備戰側 resolveBenchGuard 早在 v5.367 就含這層，**戰鬥位側從來沒有**——
    //      漏的就是這裡（v6.164 玩家回報：酋雷姆｜三重冰霜 打得到戰鬥場的
    //      厄鬼椪 礎石面具ex，而它的特性「礎石之勢」寫明不受擁有特性的寶可夢招式傷害）。
    const pi = passiveImmunityDamageBlock(ev, actorIdx, target, targetCard, pool);
    if (pi.blocked) return { state: s, blocked: true, reason: pi.reason };
  }

  // 3. 中央閘：備戰守衛 ＋ active 的 per-turn 免疫旗標（閃光屏障就在這一層）
  const gate = canApplyEffectToTarget(ev, actorIdx, target, targetCard, kind, pool, {
    isBench: opts.isBench,
    counterPlacement: opts.counterPlacement,
  });
  if (gate.blocked) return { state: s, blocked: true, reason: gate.reason ?? '免疫招式傷害' };

  // 4. 擲幣型免疫（真結算擲幣 ⇒ 回傳 state）
  //   ⚠ `skipCoin`：caller 自己已經跑過擲幣段時必須傳 true。這一層會**真的消耗亂數**，
  //     跑兩次等於讓防守方多擲一次幣（v6.120「同一效果掛兩個 hook」的同型陷阱）。
  //   ⚠ 這是 PASSIVE_IMMUNITY 的擲幣型 entry（順滑大衣）；與 PASSIVE_COIN_AVOID
  //     （躲藏高手／腎上腺費洛蒙，走 applyDefenderCoinAvoid）是**兩張不同的表**，不重複。
  if (isDamage && !opts.skipCoin) {
    const coin = passiveCoinImmunity(s, actorIdx, target, targetCard, pool);
    s = coin.state;
    if (coin.immune) return { state: s, blocked: true, reason: '擲硬幣免疫（正面）' };
  }

  return { state: s, blocked: false, reason: '' };
}

// >>> v6415-manual-damage-immunity-removed
// ⭐v6.415：原本這裡有 `manualDamageImmunity`（v5.368 的「手動結算傷害招式統一 guard」）。
//   它是中央閘 `resolveMultiTargetDamageGuard` 的**第二份**（同樣四層、同樣的述詞），
//   但**全 src 零呼叫端**（只有 m5_preview.ts 的 import 清單裡掛著一個名字）。
//   v6.410 刪 `canResumeFestivalDanceSecondAttack` 的理由在這裡一字不差地成立：
//   留著只會被日後新卡照抄，變成「看起來有人在用的第二份判準」（Rule 38）。⇒ 整支刪除。
//   真的要手動結算傷害的免疫判定，請呼叫 `resolveMultiTargetDamageGuard`。
// <<< v6415-manual-damage-immunity-removed

// ══════════════════════════════════════════════════════════════════════════════
// v2.277 Wave 3 — 被動特性：撤退成本修正（ABILITY_RETREAT_MOD）
// ══════════════════════════════════════════════════════════════════════════════
//
// 撤退成本修正類特性（不屬於招式效果，而是 passive ability）。engine 在 canRetreat
// + RETREAT handler 兩處呼叫，在 TOOL_RETREAT_MOD / SPECIAL_ENERGY_RETREAT_MOD /
// 重力之玉 / 天空徑線 / N的城堡 / 樂園度假地 等 inline hook 之後套用，作為最後一層。
//
// 套用順序：
//   先彙總所有 entry 的 r.zero / r.reduceBy / r.addBy
//   1) 任一 zero → cost = 0
//   2) cost = max(0, cost - sum(reduceBy))
//   3) cost = cost + sum(addBy)
//
// 這個順序處理「鋼之橋（zero）vs 大網（addBy）」並存的情況：
//   鋼之橋先把 cost 歸零，大網再加 1 → 最終 cost = 1。
//
// 火箭監視塔（【無】寶可夢特性無效）／可達鴨濕氣（自 KO 特性無效）等 disable hook
// 不需檢查（ABILITY_RETREAT_MOD 不會用在【無】屬特性，也不是「自我 KO」類），
// engine 套用時也不必特別 gate。
export type AbilityRetreatModParams = {
  /** 持有此特性的寶可夢實例 */
  holderInst: CardInstance;
  /** 持有此特性的寶可夢卡片資料 */
  holderCard: Card;
  /** 持有者位置：active 或 bench */
  holderPosition: 'active' | 'bench';
  /** 持有者所屬玩家 index */
  holderOwnerIdx: 0 | 1;
  /** 正在撤退的寶可夢實例（總是某玩家的 active） */
  retreatingInst: CardInstance;
  /** 正在撤退的寶可夢卡片資料 */
  retreatingCard: Card;
  /** 撤退者所屬玩家 index */
  retreatingOwnerIdx: 0 | 1;
  state: GameState;
  pool: Map<string, Card>;
  /** engine 注入：取得寶可夢身上各屬性能量數量（含特殊能量處理） */
  countEnergy: (inst: CardInstance) => Map<string, number>;
};

/**
 * ⭐v6.388 「只要這隻寶可夢在備戰區，自己的戰鬥寶可夢【撤退】所需的能量減少 2 個。」的**唯一判準**。
 * 使用者：陸地水母｜森林秘道（SVM，H）、索羅亞克｜夜之秘道（MF，J）—— 兩張卡面逐字相同。
 * ⚠ 日後再出同措辭的特性，一律加進 ABILITY_RETREAT_MOD 指向這一份，禁複製函式本體。
 */
const benchAllyRetreatReduce2 = (p: AbilityRetreatModParams): { reduceBy?: number } => {
  if (p.holderOwnerIdx !== p.retreatingOwnerIdx) return {};
  if (p.holderPosition !== 'bench') return {};
  return { reduceBy: 2 };
};

export const ABILITY_RETREAT_MOD = new Map<string, (
  p: AbilityRetreatModParams
) => { zero?: boolean; reduceBy?: number; addBy?: number }>([
  // 小火龍｜一身輕（M2/M-P-I）—
  //   「若這隻寶可夢身上沒有附加能量卡，則這隻寶可夢【撤退】所需的能量全部消除。」
  //   只對自身生效；holder 必須等於 retreating（即小火龍自己上場時撤退）。
  ['一身輕', (p) => {
    if (p.holderInst.iid !== p.retreatingInst.iid) return {};
    if (p.retreatingInst.energyAttached.length > 0) return {};
    return { zero: true };
  }],

  // v5.297 莫魯貝可（SV8a）｜飢餓衝刺 — 同一身輕邏輯
  //   「若這隻寶可夢身上沒有附加能量卡，則這隻寶可夢【撤退】所需的能量全部消除。」
  ['飢餓衝刺', (p) => {
    if (p.holderInst.iid !== p.retreatingInst.iid) return {};
    if (p.retreatingInst.energyAttached.length > 0) return {};
    return { zero: true };
  }],

  // 阿響的熔岩蝸牛｜溶化流動（M2a/SV9a）— 與一身輕同效果
  ['溶化流動', (p) => {
    if (p.holderInst.iid !== p.retreatingInst.iid) return {};
    if (p.retreatingInst.energyAttached.length > 0) return {};
    return { zero: true };
  }],

  // 鋁鋼橋龍｜鋼之橋（MC/SV7/SV8a）—
  //   「只要這隻寶可夢在場上，自己的所有身上附有【鋼】能量的寶可夢
  //    【撤退】所需的能量全部消除。」
  //   - 持有者只要在自己場上（active 或 bench）即生效。
  //   - 撤退者必須是同陣營，且身上至少 1 個 Metal 能量單位。
  //     使用 countEnergy 取得能量類型 map，可正確處理特殊能量（如反偷襲能量）。
  ['鋼之橋', (p) => {
    if (p.holderOwnerIdx !== p.retreatingOwnerIdx) return {};
    const energyMap = p.countEnergy(p.retreatingInst);
    if ((energyMap.get('Metal') ?? 0) < 1) return {};
    return { zero: true };
  }],

  // v6.070 膽小蟲（M6・J）｜懦弱 —
  //   「若對手的場上有『寶可夢【ex】』，則這隻寶可夢【撤退】所需的能量全部消除。」
  //   - 只對自身生效（「這隻寶可夢」）→ holder 必須等於 retreating。
  //   - 「對手的場上」= 對手的戰鬥位 + 備戰區。
  //   ⚠ 同名卡陷阱：另有一張 J 標【水】膽小蟲沒有特性，本 map 以**特性名**為 key，
  //     只有真的帶「懦弱」的那張會進來，不會撞號。
  ['懦弱', (p) => {
    if (p.holderInst.iid !== p.retreatingInst.iid) return {};
    const oppIdx = (1 - p.holderOwnerIdx) as 0 | 1;
    const opp = p.state.players[oppIdx];
    const hasEx = [...(opp.active ? [opp.active] : []), ...opp.bench]
      .some(c => isPokemonExCard(p.pool.get(c.cardId)));
    return hasEx ? { zero: true } : {};
  }],

  // ⭐⭐v6.388 收斂（Rule 38：同一個判準只能有一份）——
  //   陸地水母｜森林秘道（SVM）與 索羅亞克｜夜之秘道（MF）的卡面**逐字相同**：
  //   「只要這隻寶可夢在備戰區，自己的戰鬥寶可夢【撤退】所需的能量減少 2 個。」
  //   ⇒ 共用 benchAllyRetreatReduce2（宣告在本 Map 上方），**禁再抄一份**。
  //   - 持有者必須在自己備戰區（不在戰鬥場）。
  //   - 撤退者必須同陣營（撤退者一定是 active，所以條件天然成立）。
  ['森林秘道', benchAllyRetreatReduce2],
  ['夜之秘道', benchAllyRetreatReduce2],

  // 阿利多斯｜大網（SV5a）—
  //   「只要這隻寶可夢在場上，對手的戰鬥場的進化寶可夢【撤退】所需的能量增加 1 個。」
  //   - 持有者只要在自己場上（active 或 bench）即生效。
  //   - 撤退者必須是對手且為進化寶可夢（有 evolvesFrom）。
  ['大網', (p) => {
    if (p.holderOwnerIdx === p.retreatingOwnerIdx) return {};
    if (!p.retreatingCard.evolvesFrom) return {};
    return { addBy: 1 };
  }],

  // 超級水晶燈火靈ex｜咒縛之炎（v4.88 / M5）—
  //   「只要這隻寶可夢在場上，對手的戰鬥寶可夢撤退所需的能量數增加 1 個。」
  //   - 持有者只要在自己場上（active 或 bench）即生效。
  //   - 撤退者必須是對手（無進化條件，所有對手戰鬥場撤退 +1）。
  ['咒縛火焰', (p) => {
    if (p.holderOwnerIdx === p.retreatingOwnerIdx) return {};
    return { addBy: 1 };
  }],
]);

// ══════════════════════════════════════════════════════════════════════════════
// Session 32 H12 — 被動特性：受傷反擊（中毒/灼傷/放指示物）
// ══════════════════════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════════════════════
// Stadium resolvers → v2.10 搬到 effects/cards/stadiums.ts
// ══════════════════════════════════════════════════════════════════════════════
// night-academy-top / moonlight-hill-heal regR 已移至 stadiums.ts

/** 特性名 → 受到招式傷害後對攻擊者的反擊（在 engine 裡呼叫）*/
export type RetaliationFn = (
  state: GameState,
  dIdx: 0 | 1,  // 被攻擊者 index
  pool: Map<string, Card>,
  defSnapshot?: CardInstance | null  // v5.548 KO 安全：holder 被擊倒時 state.players[dIdx].active 已 null，傳入受傷前快照
) => GameState;

// ════════════════════════════════════════════════════════════════════════════
// ⭐⭐v6.352 FIELD_WIDE_RETALIATION —「field-wide 受傷反擊」中央表（Rule 38）
//
// 卡面家族：「只要這隻寶可夢**在場上**，自己**戰鬥場**的〈X〉受到對手的寶可夢招式的
//   傷害時，在使用招式的寶可夢身上放置 N 個傷害指示物。」
//   ⇒ 持有者可以在**備戰**；觸發條件看的是「自己戰鬥場那一隻」符不符合〈X〉。
//
// v6.351 以前這個家族只有「花岩怪｜怨恨旋渦」一張，而且是 **4 處手寫**：
//   ① effects.ts PASSIVE_RETALIATION 的「怨恨旋渦」（持有者自己就在戰鬥位被打）
//   ② effects.ts fireDefenderOnDamaged 的 3b（掃備戰）
//   ③ engine.ts KO 分支的 field-wide 掃描
//   ④ engine.ts 非 KO 分支的 field-wide 掃描
//   加第二張卡（弱丁魚｜群聚反擊）要改 4 個地方 ⇒ 違反 Rule 38，故收斂成本表 + 一支 helper。
//
// ⚠ 「光之翼」（攻擊方不受對手的寶可夢特性效果影響）的豁免**留在三個消費點**，不搬進
//   helper —— 三處的條件**不是逐字相同**：
//     ・fireDefenderOnDamaged：`!attackerHasMagicalShine`（`_v6196HasEffAbilByInst`），
//       「有傷害」是靠函式開頭 `baseDamage <= 0 return` 早退；
//     ・engine KO 分支：`!_v456KoMagicalShine && baseDamage > 0`；
//     ・engine 非 KO 分支：`!_v5113RanInKoBranch && baseDamage > 0 && !attackerHasMagicalShine`。
//   硬搬進 helper 會把三處各自的其他前提（KO 分支去重、baseDamage 早退）一起改掉。
// ════════════════════════════════════════════════════════════════════════════
export interface FieldWideRetaliationSpec {
  /** 特性名（同時是 PASSIVE_RETALIATION 的 key）。 */
  ability: string;
  /** 放在攻擊方身上的傷害指示物個數（1 個 ＝ 10 點）。 */
  counters: number;
  /** 卡面的「〈X〉」：自己**戰鬥場**那一隻要符合什麼條件才觸發。 */
  activeQualifies: (activeCard: Card, ctx: { state: GameState; ownerIdx: 0 | 1; inst: CardInstance; pool: Map<string, Card> }) => boolean;
  /** 卡面逐字（守衛 scripts/test-v6352-field-wide-retaliation.mjs C2 會拿它跟 static/cards 對拍）。 */
  face: string;
}

export const FIELD_WIDE_RETALIATION: readonly FieldWideRetaliationSpec[] = [
  // 花岩怪｜怨恨旋渦（M1L 13996／M1L 14189／MC 16926，Basic 80HP【惡】）
  {
    ability: '怨恨旋渦',
    counters: 1,
    // ⭐v6.702「自己戰鬥場的【惡】寶可夢」＝場上有效屬性
    activeQualifies: (c, x) => hasEffectivePokemonType(x.state, x.ownerIdx, x.inst, c, x.pool, 'Darkness'),
    face: '只要這隻寶可夢在場上，自己戰鬥場的【惡】寶可夢受到對手的寶可夢招式的傷害時，在使用招式的寶可夢身上放置1個傷害指示物。',
  },
  // ⭐v6.352 弱丁魚｜群聚反擊（M6a 19928，Basic 30HP【水】）
  //   卡面「弱丁魚（包含『寶可夢【ex】』）」⇒ 戰鬥場是「弱丁魚」或「弱丁魚ex」都算。
  //   ⚠ 刻意明列兩個卡名而不是 startsWith('弱丁魚')：後者會把未來的別種同字首卡名一起吃進來。
  {
    ability: '群聚反擊',
    counters: 3,
    activeQualifies: (c) => c.name === '弱丁魚' || c.name === '弱丁魚ex',
    face: '只要這隻寶可夢在場上，自己戰鬥場的「弱丁魚（包含『寶可夢【ex】』）」受到對手的寶可夢招式的傷害時，在使用招式的寶可夢身上放置3個傷害指示物。',
  },
];

/**
 * 把 spec.counters 個傷害指示物放到攻擊方戰鬥位身上 ——**唯一**的數字與 log 產生點。
 * ⚠⚠ log 逐字沿用 v6.351 以前「怨恨旋渦」的格式，一個字都不能改：
 *   `怨恨旋渦：${攻擊方卡名} 身上放置 1 個傷害指示物（+10）`
 */
function placeFieldWideRetaliationCounters(
  state: GameState,
  dIdx: 0 | 1,
  pool: Map<string, Card>,
  spec: FieldWideRetaliationSpec,
): GameState {
  const aIdx = (1 - dIdx) as 0 | 1;
  const players = [...state.players] as [PlayerState, PlayerState];
  const att = { ...players[aIdx] };
  if (!att.active) return state;
  const dmg = spec.counters * 10;
  att.active = { ...att.active, damage: att.active.damage + dmg };
  players[aIdx] = att;
  const attName = pool.get(att.active.cardId)?.name ?? '?';
  return addLog({ ...state, players },
    `${spec.ability}：${attName} 身上放置 ${spec.counters} 個傷害指示物（+${dmg}）`,
    dIdx);
}

/**
 * 持有者**自己就是戰鬥位**那一份（由 PASSIVE_RETALIATION 主 loop 觸發）。
 * ⚠ 主 loop 掃的就是 defender 戰鬥位那張卡的 abilities ⇒ 這裡的 `def` 必然是持有者本人；
 *   activeQualifies 對現有兩張卡恆真（花岩怪必為【惡】、弱丁魚的卡名必為「弱丁魚」），
 *   留著是為了讓「卡面主詞」在兩條路徑上是同一份判準（Rule 38）。
 * ⚠ `if (!def) return state` 逐字沿用收斂前的寫法（KO 分支 defSnapshot 為 null 時的行為不變）。
 */
function makeFieldWideRetaliationFn(spec: FieldWideRetaliationSpec): RetaliationFn {
  return (state, dIdx, pool, defSnapshot) => {
    const def = defSnapshot ?? state.players[dIdx].active;
    if (!def) return state;
    const defCard = pool.get(def.cardId);
    if (!defCard || !spec.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: def, pool })) return state;
    return placeFieldWideRetaliationCounters(state, dIdx, pool, spec);
  };
}

/**
 * ⭐⭐v6.357 站長裁定 C-7 —— 「宣告當時」持有者快照的**唯一**產生點。
 * engine 在 ATTACK 宣告時（與 _attackTimeCalmGround 同一個設定點）對兩側各呼叫一次。
 *
 * ⚠ 只掃**備戰**：持有者自己在戰鬥位的那一份由 PASSIVE_RETALIATION 主 loop 觸發，
 *   把戰鬥位也記進來，聯集時就會變成雙重觸發。
 * ⚠ 存進來的是「當時 isAbilityHolderEffective 的**結果**」——宣告當時被熔岩洞／初始化／
 *   監視塔／暗夜羽擊／黏著束縛消除的持有者根本不會進快照，之後就算特性「恢復」也不觸發。
 */
export function snapshotFieldWideRetalHolders(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): FieldWideRetalHolderSnapshot[] {
  const out: FieldWideRetalHolderSnapshot[] = [];
  const bench = state.players?.[idx]?.bench;
  if (!bench) return out;
  for (const benchInst of bench) {
    const bc = pool.get(benchInst.cardId);
    if (!bc?.abilities) continue;
    for (const spec of FIELD_WIDE_RETALIATION) {
      if (!bc.abilities.some((ab) => ab.name === spec.ability)) continue;
      if (!isAbilityHolderEffective(state, benchInst, bc, idx, spec.ability, 'bench', pool)) continue;
      out.push({ iid: benchInst.iid, ability: spec.ability });
    }
  }
  return out;
}

function fieldWideRetaliationAtHit(state: GameState, dIdx: 0 | 1, inst: CardInstance, card: Card, pool: Map<string, Card>): string[] {
  return FIELD_WIDE_RETALIATION.filter(spec => spec.activeQualifies(card, { state, ownerIdx: dIdx, inst, pool })).map(spec => spec.ability);
}

/**
 * ⭐ field-wide 受傷反擊的**唯一**消費出口 —— engine 的 KO／非 KO 兩分支
 * 與 effects.fireDefenderOnDamaged 共 3 處呼叫它。
 *
 * 只掃 defender 的**備戰**：持有者自己在戰鬥位的那一份由 PASSIVE_RETALIATION 主 loop
 * 觸發（見 makeFieldWideRetaliationFn），這裡再掃一次就會變成雙重觸發。
 *
 * ⭐⭐v6.357 站長裁定 C-7：持有者「在不在場上」這一維改判「**當下盤面 ∪ 宣告當時快照**」，
 *   以持有者 iid 去重（同一隻同時出現在兩邊只算一次）。理由（站長逐字）：
 *   「備戰那一份傷害先結算 ⇒ 弱丁魚先昏厥離場，但還是要計算他當初留下的特性，
 *     因此還是要在使用招式的寶可夢身上放置3個傷害指示物」
 * 多目標同時受傷由 qualifiedAtHit 帶入同一批傷害的受傷對象條件；其他路徑沿用當下的戰鬥位判定。
 *
 * @param defSnapshot KO 分支專用：此時 state.players[dIdx].active 已被設成 null，
 *                    要用受傷前的快照來判「自己戰鬥場那一隻」符不符合卡面主詞。
 */
export function fireFieldWideRetaliation(
  state: GameState,
  dIdx: 0 | 1,
  pool: Map<string, Card>,
  defSnapshot?: CardInstance | null,
  qualifiedAtHit?: readonly string[],
): GameState {
  const da = defSnapshot ?? state.players[dIdx].active;
  if (!da) return state;
  const daCard = pool.get(da.cardId);
  if (!daCard) return state;
  // ⚠v6.359：欄位是 { p1, p2 } 不是 tuple（Firestore 禁巢狀陣列）⇒ 用 seat key 取。
  //   寫法沿用 v2750_h_wave2_full.ts 對 ancientAttackedIidsLastSelfTurn 的既有取法
  //   （engine.ts 的 ancientKey 在 effects 側 import 會造成循環）。
  // ⭐v6.373 站長裁定 A-3：本快照存的就是持有者 iid ⇒ 直接走同一份判準核心
  //   （昏厥離場仍算數＝站長 C-7 弱丁魚那一條；被放回手牌／洗回牌庫則不算數）。
  const atkTimeHolders = (state._attackTimeFieldWideRetal?.[dIdx === 0 ? 'p1' : 'p2'] ?? [])
    .filter((h) => declarationHolderStillCounts(state, dIdx, [h.iid]));
  let s = state;
  for (const spec of FIELD_WIDE_RETALIATION) {
    const qualifies = qualifiedAtHit?.includes(spec.ability) ?? spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool });
    if (!qualifies) continue;
    const holderIids = new Set<string>();
    for (const benchInst of s.players[dIdx].bench) {
      const bc = pool.get(benchInst.cardId);
      if (!bc?.abilities) continue;
      for (const ab of bc.abilities) {
        if (ab.name !== spec.ability) continue;
        // v5.656：holder 特性被初始化／暗夜羽擊／監視塔／熔岩洞等消除 → 不反擊
        if (!isAbilityHolderEffective(s, benchInst, bc, dIdx, spec.ability, 'bench', pool)) continue;
        holderIids.add(benchInst.iid);
      }
    }
    // ⭐v6.357：宣告當時在場上的持有者（快照已內含「當時特性生效」的判定結果）
    for (const h of atkTimeHolders) {
      if (h.ability === spec.ability) holderIids.add(h.iid);
    }
    for (let k = 0; k < holderIids.size; k++) {
      s = placeFieldWideRetaliationCounters(s, dIdx, pool, spec);
    }
  }
  return s;
}

export const PASSIVE_RETALIATION = new Map<string, RetaliationFn>([
  // 毒薔薇 / 羅絲雷朵 毒刺 — 攻擊者中毒
  // v5.979：走中央 applyStatusToOppActive(三槽共存:攻擊方已有其他狀態仍中毒/灼傷、且過來源無關免疫鏈+log)。
  //   原 `if(!att.active.status)` 單槽寫入→攻擊方已有任一狀態時完全不施加,違反三槽規則。kind='ability-effect'。
  ['毒刺', (state, dIdx, pool) => applyStatusToOppActive(state, dIdx, 'poisoned', pool, { kind: 'ability-effect', label: '毒刺' })],
  ['灼熱之軀', (state, dIdx, pool) => applyStatusToOppActive(state, dIdx, 'burned', pool, { kind: 'ability-effect', label: '灼熱之軀' })],
  // 磨牙彩皮魚 反擊 — 攻擊者放 3 個傷害指示物（= 30 傷害）
  ['反擊', (state, dIdx) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) att.active = { ...att.active, damage: att.active.damage + 30 };
    players[aIdx] = att;
    return { ...state, players };
  }],
  // v2.217 布里卡隆（J）｜尖刺盔甲 — 受到傷害時，將「自己身上【草】能量數×3」個傷害指示物
  // 放置於攻擊者身上。換算：N 張草能量 → N × 3 × 10 = N × 30 傷害。
  // 注意：是「能量卡張數」而非「能量單位數」（一張能量卡通常 = 1 個能量單位）。
  ['尖刺盔甲', (state, dIdx, pool, defSnapshot) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const def = defSnapshot ?? state.players[dIdx].active;
    if (!def) return state;
    // v5.439：改走中央 countEnergyTypeBloomAware（補大竺葵|繁茂：基本草×2）。
    //   官方 Q&A：布里卡隆附 2 張基本草 + 繁茂 → 視為 4 → 放 12 個指示物(4×3)。
    const grassCount = countEnergyTypeBloomAware(def, 'Grass', state, dIdx, pool);
    if (grassCount === 0) return state;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) {
      const dmg = grassCount * 30;
      att.active = { ...att.active, damage: att.active.damage + dmg };
      players[aIdx] = att;
      const defName = pool.get(def.cardId)?.name ?? '?';
      const attName = pool.get(att.active.cardId)?.name ?? '?';
      return addLog({ ...state, players },
        `尖刺盔甲：${defName} 草能量 ${grassCount} 張 → 對 ${attName} 造成 ${dmg} 傷害（${grassCount}×3 個傷害指示物）`,
        dIdx);
    }
    return state;
  }],
  // v2.268 wave 2：被動反擊類（defender 持有此特性 → 反擊攻擊者）─────────
  // ⭐v6.352：「花岩怪｜怨恨旋渦」與「弱丁魚｜群聚反擊」是同一個 field-wide 家族，
  //   一律由上方中央表 FIELD_WIDE_RETALIATION 產生 —— 指示物個數、log 格式、卡面主詞
  //   全站只有一份（Rule 38）。
  //   ⚠ 這裡登記的是「持有者自己就在戰鬥位被打」那一份；持有者在**備戰**的那一份走
  //     fireFieldWideRetaliation（engine 的 KO／非 KO 兩分支 + fireDefenderOnDamaged）。
  ...FIELD_WIDE_RETALIATION.map((spec) => [spec.ability, makeFieldWideRetaliationFn(spec)] as [string, RetaliationFn]),
  // 爆焰龜獸｜甲殼刺 (M3 Basic 120HP, Fire)
  // 卡面：「這隻寶可夢在戰鬥場上受到對手的寶可夢招式的傷害時，選擇 1 個使用招式的寶可夢身上附加的能量，將其丟棄。」
  // v5.069：完整實裝 — 改 picker（v5.066 龐克頭盔反擊、v5.067 沉重接力棒
  //   證明引擎支援「對手回合內 defender 觸發 pendingSelection」）。actorIdx=dIdx
  //   (爆焰龜獸 owner)，sourcePlayerIdx=aIdx (對手戰鬥位)，picker 顯示對手 active
  //   的全部 energyAttached，玩家選 1 張丟。卡面寫「選擇」=玩家自選，符合 Rule 15。
  ['甲殼刺', (state, dIdx, pool) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const att = state.players[aIdx].active;
    if (!att || att.energyAttached.length === 0) return state;
    const attName = pool.get(att.cardId)?.name ?? '?';
    const s = addLog(state,
      `甲殼刺：請選擇 ${attName} 身上 1 張能量丟棄`,
      dIdx);
    return withPending(s, {
      type: 'active-energy-discard',
      actorIdx: dIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'spike-shell-discard',
      // ⭐v6.533：帶使用招式的寶可夢的 iid（targetIid：選擇視窗與 resolver 都依它定位）——
      //   受傷觸發改在招式效果之後結算，攻擊方可能已被自己的招式換到備戰（官方：控制輪回備戰仍照樣處理）
      params: { titleOverride: `甲殼刺：選擇 1 張對手 ${attName} 身上的能量丟棄`, targetIid: att.iid },
    });
  }],
  // 超級頭巾混混ex｜反擊雞冠 (M2a Stage1 330HP, Darkness)
  // 卡面：「這隻寶可夢在戰鬥場受到對手的寶可夢招式的傷害時，在使用招式的寶可夢身上放置 5 個傷害指示物。」
  ['反擊雞冠', (state, dIdx, pool) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) {
      att.active = { ...att.active, damage: att.active.damage + 50 };
      players[aIdx] = att;
      const attName = pool.get(att.active.cardId)?.name ?? '?';
      return addLog({ ...state, players },
        `反擊雞冠：${attName} 身上放置 5 個傷害指示物（+50）`,
        dIdx);
    }
    return state;
  }],
  // v2.992 Group 1 反擊
  // 鐵脖頸(H) | 自動用武 — 戰鬥場受傷時放 3 指示物到攻擊者
  ['自動用武', (state, dIdx, pool) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) {
      att.active = { ...att.active, damage: att.active.damage + 30 };
      players[aIdx] = att;
      const attName = pool.get(att.active.cardId)?.name ?? '?';
      return addLog({ ...state, players },
        `自動用武：${attName} 身上放置 3 個傷害指示物（+30）`,
        dIdx);
    }
    return state;
  }],
  // 赫普的啪嚓海膽ex(I) | 反擊針 — 戰鬥場受傷時放 3 指示物到攻擊者
  ['反擊針', (state, dIdx, pool) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (att.active) {
      att.active = { ...att.active, damage: att.active.damage + 30 };
      players[aIdx] = att;
      const attName = pool.get(att.active.cardId)?.name ?? '?';
      return addLog({ ...state, players },
        `反擊針：${attName} 身上放置 3 個傷害指示物（+30）`,
        dIdx);
    }
    return state;
  }],
  // 拖拖蚓ex(H) | 快掃拳返 — 受傷時放 (鋼能量數×2) 個指示物
  ['快掃拳返', (state, dIdx, pool, defSnapshot) => {
    const aIdx = (1 - dIdx) as 0 | 1;
    const def = defSnapshot ?? state.players[dIdx].active;
    if (!def) return state;
    // v5.980：改走中央 host-aware countEnergyTypeHostAware(火箭隊/燃火/新衝天等倍率),原 inline 按張數。
    const metalCount = countEnergyTypeHostAware(def, 'Metal', pool, { state, ownerIdx: dIdx });
    if (metalCount === 0) return state;
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (!att.active) return state;
    const counters = metalCount * 2;
    const dmg = counters * 10;
    att.active = { ...att.active, damage: att.active.damage + dmg };
    players[aIdx] = att;
    const attName = pool.get(att.active.cardId)?.name ?? '?';
    return addLog({ ...state, players },
      `快掃拳返：鋼能量 ${metalCount} 個 → ${attName} 身上放置 ${counters} 個傷害指示物（+${dmg}）`,
      dIdx);
  }],
]);

// v5.980：卡面「受到...招式的傷害時」**無「在戰鬥場」**限制的 anywhere 型受傷反擊(唯一:拖拖蚓ex|快掃拳返)。
//   一般反擊卡面皆「在戰鬥場上」故 dispatch 全 active-only;此類在備戰被狙擊也要反擊,需備戰路徑特別觸發。
export const ANYWHERE_RETALIATION = new Set<string>(['快掃拳返']);

// ════════════════════════════════════════════════════════════════════════════
// v5.494 INHERENT_RETALIATION — 寶可夢「卡面內建」受傷反擊（非特性／非道具／非能量）
//   目前唯一：陳舊的頭蓋化石（化石作為 HP60【無】屬性【基礎】寶可夢放置於場上）。
//   卡面：「這隻寶可夢在戰鬥場受到對手的寶可夢招式的傷害時，在使用招式的寶可夢
//          身上放置 3 個傷害指示物。」（= 30 傷害）
//   ★ 與 PASSIVE_RETALIATION 差異：化石**無 abilities 陣列**，反擊主迴圈只掃
//      defenderCard.abilities → 永遠抓不到 → 玩家回報「沒在攻擊方放 3 個指示物」。
//      故必須**按卡名**獨立判定（key = 卡名 → counters）。
//   ★ ⚠⚠ v6.427 更正：台灣官方卡面（static/cards M5 id 19215）把這段印成
//      `abilities[0] = { label:"特性", name:"頭蓋尖刺" }` —— 它**是特性**（上面兩行「無 abilities」
//      「非特性」是 v5.494 當時卡資料的狀況，已過期）。所以：
//      ① 攻擊方「不受對手特性效果影響」（光之翼／化隱…）時**不觸發**（中央 isImmuneToOppAbilityEffect）；
//      ② 持有者的特性被消除（監視塔／初始化／暗夜羽擊…）時**不觸發**（中央 isAbilityHolderEffective）。
//      仍以卡名為 key（沿用既有三個呼叫點與 log 格式），判準一律走中央、不在這裡另寫。
//   ★ 依 PTCG 規則「受到傷害時」**含 KO 情境**（同龐克頭盔 v5.080）→ KO/非KO 兩分支都套。
//   ★ 卡面「在戰鬥場」→ 只在化石位於戰鬥場（active）受傷時觸發；備戰被狙擊不觸發
//      （三處呼叫點都在防守方 active 受招式傷害的路徑，天然符合）。
// ════════════════════════════════════════════════════════════════════════════
export const INHERENT_RETALIATION = new Map<string, number>([
  ['陳舊的頭蓋化石', 3], // 在攻擊方放 3 個傷害指示物（30 傷害）
]);

/**
 * 套用「卡面內建受傷反擊」：依防守方卡名在 INHERENT_RETALIATION 查 counters，
 * 於攻擊方戰鬥位放置該數量傷害指示物。
 * @param defenderCard 防守方（受傷化石）的卡片 — **由呼叫端傳入**，不從 state 讀 active，
 *        因為 KO 分支呼叫時化石可能已被移除（active=null）。
 * 反殺攻擊方（30 傷害剛好打死攻擊方）沿用既有 sanityKOSweep / 反彈擊倒檢查，與尖刺盔甲同。
 */
export function applyInherentRetaliation(
  state: GameState, dIdx: 0 | 1, defenderCard: Card | null | undefined, pool: Map<string, Card>,
  // ⭐v6.427：持有者（受傷的化石）實例 —— 判「特性有沒有被消除」要用（KO 分支傳受傷前的快照）。
  //   不傳＝不做持有者消除閘（只給單元測直呼用；三個正式呼叫點都有傳）。
  holderInst?: CardInstance | null,
): GameState {
  const counters = defenderCard ? INHERENT_RETALIATION.get(defenderCard.name) : undefined;
  if (!counters) return state;
  const aIdx = (1 - dIdx) as 0 | 1;
  if (!state.players[aIdx].active) return state; // 攻擊方無戰鬥寶可夢（理論上不會，保險）
  // ⭐v6.427 ②：持有者的特性被消除 ⇒ 不觸發
  const _abName = inherentRetaliationAbilityName(defenderCard);
  if (_abName && holderInst && !isAbilityHolderEffective(state, holderInst, defenderCard!, dIdx, _abName, 'active', pool)) return state;
  // ⭐v6.427 ①：攻擊方不受對手特性效果影響 ⇒ 不觸發（擋下的 log 由呼叫端的 blockedRetaliationNames 統一留一行）
  if (_abName && isImmuneToOppAbilityEffect(state, dIdx, state.players[aIdx].active, pool, true)) return state;
  const players = [...state.players] as [PlayerState, PlayerState];
  const dmg = counters * 10;
  players[aIdx] = {
    ...players[aIdx],
    active: { ...players[aIdx].active!, damage: players[aIdx].active!.damage + dmg },
  };
  const attName = pool.get(players[aIdx].active!.cardId)?.name ?? '攻擊方';
  return addLog({ ...state, players },
    `${defenderCard!.name}：在 ${attName} 身上放置 ${counters} 個傷害指示物（${dmg} 傷害）`, dIdx);
}

/** ⭐v6.427：卡名型受傷反擊在卡面上印的特性名（沒有印成特性 ⇒ null）。 */
export function inherentRetaliationAbilityName(card: Card | null | undefined): string | null {
  if (!card || !INHERENT_RETALIATION.has(card.name)) return null;
  return card.abilities?.[0]?.name ?? null;
}

/**
 * ⭐⭐v6.427：「本次受傷**本來會觸發**、但被攻擊方『不受對手特性效果影響』擋下」的反擊特性名 —— **log 專用**的唯一一份。
 *   engine（KO／非 KO）與 effects（fireDefenderOnDamaged／fireDefenderOnKO）四處擋下時都用它列名字，
 *   不再各自抄一份（v6.427 審查：engine 非 KO 分支原本列出防守方**全部**特性，化隱攻擊雪妖女會印「冰冷之帳 無效」）。
 *   ⚠ 只決定 log 要列哪些名字；**擋不擋**一律由 isImmuneToOppAbilityEffect 決定。
 * @param mode 'damaged'＝受傷反擊（PASSIVE_RETALIATION＋卡名型＋field-wide 備戰持有者）；
 *             'ko'＝只列被擊倒反擊（PASSIVE_KO_RETALIATION）；'all'＝兩者皆列（engine KO 分支一次留一行）
 */
export function blockedRetaliationNames(
  state: GameState, dIdx: 0 | 1, defInst: CardInstance | null | undefined, defCard: Card | null | undefined,
  pool: Map<string, Card>, mode: 'damaged' | 'ko' | 'all',
  qualifiedAtHit?: readonly string[],
): string[] {
  if (!defInst || !defCard) return [];
  const out: string[] = [];
  const eff = (name: string) => isAbilityHolderEffective(state, defInst, defCard, dIdx, name, 'active', pool);
  for (const ab of defCard.abilities ?? []) {
    const isDmg = PASSIVE_RETALIATION.has(ab.name) || inherentRetaliationAbilityName(defCard) === ab.name;
    const isKo = PASSIVE_KO_RETALIATION.has(ab.name);
    if (((mode !== 'ko' && isDmg) || (mode !== 'damaged' && isKo)) && eff(ab.name)) out.push(ab.name);
  }
  if (mode !== 'ko') {
    for (const sp of FIELD_WIDE_RETALIATION) {
      const qualifies = qualifiedAtHit?.includes(sp.ability) ?? sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool });
      if (!qualifies) continue;
      if (state.players[dIdx].bench.some((b) => {
        const bc = pool.get(b.cardId);
        return !!bc?.abilities?.some((ab) => ab.name === sp.ability)
          && isAbilityHolderEffective(state, b, bc, dIdx, sp.ability, 'bench', pool);
      })) out.push(sp.ability);
    }
  }
  return [...new Set(out)];
}

/** ⭐v6.427：擋下反擊時的 log 文字（唯一一份）。names 為空 ⇒ 回 null（不留 log）。 */
export function blockedRetaliationLog(
  state: GameState, dIdx: 0 | 1, attackerInst: CardInstance | null | undefined, pool: Map<string, Card>, names: string[],
): string | null {
  if (names.length === 0) return null;
  const why = (oppAbilityEffectBlockReason(state, dIdx, attackerInst, pool, true) ?? '光之翼').split(' ')[0];
  const atkName = attackerInst ? (pool.get(attackerInst.cardId)?.name ?? '?') : '?';
  return `${why}：${atkName} 不受對手特性效果影響（${names.join('、')} 無效）`;
}

// ══════════════════════════════════════════════════════════════════════════════
// Session 31 H10 — 更多通用訓練家（Item + Supporter）
// ══════════════════════════════════════════════════════════════════════════════

// 寶可生機劑A — 回 150 HP（物品）
regG('寶可生機劑A', (st, idx) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => c.damage > 0);
});
reg('寶可生機劑A', (st, idx) => {
  st = addLog(st, '寶可生機劑A：選擇恢復 150 HP 的寶可夢', idx);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'heal-150',
    params: { healAmount: 150, discardEnergy: 0 },
  });
});
regR('heal-150', healResolver);

// v3.68 寶可夢中心的姐姐 — 1 隻寶可夢回 60 HP + 解除所有特殊狀態（支援者）
// 卡面：「將自己的 1 隻寶可夢恢復『60』HP，特殊狀態也全部恢復。」
// 歷史：v2.199 已經把 healResolver 升級支援 clearStatus 參數（line 739），
//   但忘了寫 reg() 註冊 → 整張卡停在 stub 狀態到 v3.68 才補完。
// JSON 修正：原 SV-P-I.json name 開頭有 U+200C zero-width joiner 字元
//   （scraper artifact），v3.68 同步清掉，卡名 search / reg() 才能對齊。
regG('寶可夢中心的姐姐', (st, idx) => {
  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];
  return all.some(c => c.damage > 0 || c.status || c.secondaryStatus);
});
reg('寶可夢中心的姐姐', (st, idx) => {
  st = addLog(st, '寶可夢中心的姐姐：選 1 隻寶可夢回 60 HP + 解除所有特殊狀態', idx);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'pokemon-center-lady-heal',
    params: { healAmount: 60, discardEnergy: 0, clearStatus: true,
              titleOverride: '寶可夢中心的姐姐：選 1 隻寶可夢回 60 HP + 解狀態' },
  });
});
regR('pokemon-center-lady-heal', healResolver);

// 危險光線 — 對手戰鬥寶可夢同時陷入【灼傷】+【混亂】（v2.163 完整實裝）
// v5.674 收斂：改走中央 applyStatusToOppActive（kind:'item-effect'），一勞永逸處理
//   ① 狀態欄位（status 主格 / secondaryStatus）的雙格共存與保留既有狀態（applyStatusToActive）
//   ② 來源無關免疫：憨憨臉（混亂）/ 特殊能量泡沫【水】/ 祭典會場
//   ③ 危險光線是【道具】，化隱／純樸只擋「對手招式或特性效果」→ 不該擋道具
//      （原 v5.444 誤加 canApplyEffectToTarget('attack-effect') 化隱 gate，Wilson 裁定移除）
// 約定：行動類狀態（混亂）放 status 主格；傷害類狀態（灼傷）放 secondaryStatus（helper 自動處理）。
// ⭐v6.528 官方 Q&A（PTCG_RULES L1699）：「對手的戰鬥寶可夢已處於[灼傷]和[混亂]時，可以使用…危險光線嗎？」「不可以。」
//   L1697：混亂是「放 3 個指示物」的變體（confusionSelfDamageCounters）時「可以」（置換成一般混亂）；L1701：睡眠時可以。
//   ⚠ 防禦方的免疫不算進 gate（站長 2026-08-07 裁定，判準①）。
regG('危險光線', (st, idx) => {
  const a = st.players[(1-idx) as 0|1].active;
  if (!a) return false;
  const alreadyBoth = hasStatusInAnySlot(a, 'burned') && hasStatusInAnySlot(a, 'confused') && a.confusionSelfDamageCounters == null;
  return !alreadyBoth;
});
reg('危險光線', (st, idx, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  if (!st.players[dIdx].active) return st;
  // ⭐v6.532：斧牙龍｜緊張感／浩大鯨ex｜融合為雪「對手從手牌使出物品卡…時，這隻寶可夢不會受到那個效果的影響」
  //   ⇒ 不灼傷、不混亂。gate 不看免疫（站長 2026-08-07 裁定：防禦方的免疫不算進 gate），所以在這裡擋。
  //   ⚠ 不放進 applyStatusToOppActive 的 'item-effect'：火箭隊的催眠裝置（道具在受傷時觸發，不是「從手牌使出」）也走那條。
  if (_gustImmuneTrainer(st, dIdx, st.players[dIdx].active!, pool)) {
    return addLog(st, `危險光線：${pool.get(st.players[dIdx].active!.cardId)?.name ?? '?'} 不受對手物品卡的效果影響`, idx);
  }
  // 先灼傷、再混亂；各自處理自身免疫（特殊能量/憨憨臉/祭典會場）與欄位放置。
  let s = applyStatusToOppActive(st, idx, 'burned', pool, { kind: 'item-effect', label: '危險光線' });
  s = applyStatusToOppActive(s, idx, 'confused', pool, { kind: 'item-effect', label: '危險光線' });
  return s;
});

// 推理組合 — 卡面（台灣官方）：
//   「查看自己的牌庫上方3張卡，以任意順序排列，放回牌庫上方。
//     或者將那些卡全部翻回反面並重洗，放回牌庫下方。」
//
// ⭐⭐ v6.123 修正決策時序（玩家回報）：卡面是「**查看**…以任意順序排列…**或者**…」——
//   先看完 3 張，看完才二選一。v2.164 的實裝卻是**先開 modal-choice 問**，
//   這時玩家還沒看到那 3 張是什麼 —— 等於逼玩家盲猜，卡面資訊完全沒用上。
//   改法：直接開 reorder-deck-top（3 張攤開給玩家看），並在排序畫面上多給一顆
//   `altAction` 按鈕＝「重洗放回牌庫下方」。決策點因此落在資訊揭露之後。
//   ⭐ 通則：**卡面的「查看」在前、「或者」在後 ⇒ 選擇 UI 必須在揭露之後**。
reg('推理組合', (st, idx, _pool) => {
  const player = st.players[idx];
  const topN = Math.min(3, player.deck.length);
  const topCards = player.deck.slice(0, topN);
  st = addLog(st, `推理組合：查看牌庫上方 ${topN} 張，決定排序或重洗放回下方`, idx);
  return withPending(st, {
    type: 'reorder-deck-top',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: topN, maxCount: topN,  // 排序路徑必須全部保留（卡面沒有丟棄選項）
    effectKey: 'reorder-deck-top-apply',
    params: {
      candidateIids: topCards.map(c => c.iid),
      allowDiscard: false,
      titleOverride: '推理組合：查看牌庫上方 3 張',
      // ⭐ v6.123 次要動作：卡面「或者」那一半。id 放在 params 裡（不是全域魔法字串）
      //   ⇒ 沒帶 altAction 的 pending（蕾荷／天眼／攪亂雷達）在**建構上**就不可能觸發這條分支。
      altAction: {
        id: 'inference-shuffle-bottom',
        label: '🔀 重洗放回牌庫下方',
        logText: `推理組合：將查看的 ${topN} 張翻回反面並重洗，放回牌庫下方`,
      },
    },
  });
});
// ⚠ v6.123 相容用（**已無 producer**）：v6.123 之前的 client 若在這個 pending 掛著時
//   重整並換到新版，房間 state 裡會殘留 `inference-combination-choice`。
//   若這裡沒有 resolver，engine 會直接清掉 pending → 效果靜默蒸發。留著即可完全消除。
//   ⚠ anti-pattern-lint 的 Check N 只抓「effectKey 沒有 resolver」，不抓孤兒 resolver，
//   所以保留不會紅燈。等舊 client 都汰換後可以刪。
regR('inference-combination-choice', (state, aIdx, iids, _params, _pool) => {
  const choice = iids[0];
  const player = state.players[aIdx];
  const topN = Math.min(3, player.deck.length);
  const topCards = player.deck.slice(0, topN);
  if (choice === 'shuffle-bottom') {
    // (B) 全部翻反洗回底
    state = addLog(state, `推理組合：將牌庫上方 ${topN} 張翻反並重洗放回下方`, aIdx);
    return updatePlayer(state, aIdx, p => {
      const rest = p.deck.slice(topN);
      // v6.124 收斂：卡面是「將**那些卡**（3 張）翻回反面並重洗，放回牌庫下方」，
      //   牌庫其餘部分不得被重洗（v6.123 修過洗錯邊，v6.124 收斂到中央管線防再犯）。
      return { ...p, deck: deckWithCardsToBottom(rest, topCards, 'shuffled') };
    });
  }
  // (A) 排序放回頂 — 開 reorder-deck-top picker
  state = addLog(state, `推理組合：排序牌庫上方 ${topN} 張`, aIdx);
  return withPending(state, {
    type: 'reorder-deck-top',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: topN, maxCount: topN,  // 必須全部保留
    effectKey: 'reorder-deck-top-apply',
    params: {
      candidateIids: topCards.map(c => c.iid),
      allowDiscard: false,
      titleOverride: '推理組合：排序牌庫上方',
    },
  });
});

// 奇跡耳麥 — 從棄牌取最多 2 張支援者加手牌
regG('奇跡耳麥', (st, idx, pool) =>
  st.players[idx].discard.some(c => pool.get(c.cardId)?.subtype === 'Supporter')
);
reg('奇跡耳麥', (st, idx) => {
  st = addLog(st, '奇跡耳麥：從棄牌選最多 2 張支援者加手牌', idx);
  return withPending(st, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Supporter', minCount: 0, maxCount: 2,
    effectKey: 'discard-to-hand',
  });
});

// 反擊捕捉器 — 自己獎賞多時可用，呼叫對手備戰
// v5.700：物品卡強制換位 → 過濾「緊張感/融合為雪」免疫的對手備戰。
regG('反擊捕捉器', (st, idx, pool) =>
  st.players[idx].prizes.length > st.players[(1-idx) as 0|1].prizes.length &&
  st.players[(1-idx) as 0|1].bench.some(b => !_gustImmuneTrainer(st, (1-idx) as 0|1, b, pool))
);
reg('反擊捕捉器', (st, idx, pool) => {
  const oppIdx = (1 - idx) as 0 | 1;
  const validIids = st.players[oppIdx].bench.filter(b => !_gustImmuneTrainer(st, oppIdx, b, pool)).map(b => b.iid);
  if (validIids.length === 0) return addLog(st, '反擊捕捉器：對手備戰沒有可呼叫的寶可夢（緊張感/融合為雪 免疫）', idx);
  st = addLog(st, '反擊捕捉器：選對手備戰與戰鬥寶可夢互換', idx);
  return withPending(st, {
    type: 'opp-bench-choose', actorIdx: idx, sourcePlayerIdx: oppIdx,
    minCount: 1, maxCount: 1, effectKey: 'gust-opp', params: { validIids },
  });
});

// ── 鬼之假面（Item, SV6/SV8a/MC）— 從棄牌區選 1 張「厄鬼椪 ex」與場上 1 隻「厄鬼椪 ex」互換 ──
//   卡面：從自己棄牌區選 1 張名稱含「厄鬼椪」的「寶可夢ex」，與自己場上 1 隻名稱含「厄鬼椪」的
//   「寶可夢ex」互換（所附加的卡・傷害指示物・特殊狀態・效果全部保留），將換下的寶可夢丟棄。
//   實作：兩段 picker（棄牌→場上,皆用 validIids 限定只能選厄鬼椪ex）；互換=場上 instance 保留 iid
//   與全部附加物只換 cardId（新底牌上場）,換下的裸底牌進棄牌（重用被選棄牌卡已釋出的 iid）。
const _isOgerponEx = (c: Card | undefined): boolean =>
  isPokemonExCard(c) && !!c && c.name.includes('厄鬼椪');   // ⭐v6.403 收斂
regG('鬼之假面', (st, idx, pool) => {
  const me = st.players[idx];
  const inDiscard = me.discard.some(c => _isOgerponEx(pool.get(c.cardId)));
  const onField = [me.active, ...me.bench].some(p => !!p && _isOgerponEx(pool.get(p.cardId)));
  return inDiscard && onField;
});
reg('鬼之假面', (st, idx, pool) => {
  const me = st.players[idx];
  const validDiscard = me.discard.filter(c => _isOgerponEx(pool.get(c.cardId))).map(c => c.iid);
  st = addLog(st, '鬼之假面：從棄牌區選擇 1 張「厄鬼椪 ex」', idx);
  return withPending(st, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Pokemon', minCount: 1, maxCount: 1,
    effectKey: 'ghost-mask-pick-field',
    params: { validIids: validDiscard },
  });
});
regR('ghost-mask-pick-field', (st, idx, picked, _params, pool) => {
  const discardIid = picked[0];
  if (!discardIid) return st;
  const me = st.players[idx];
  const dc = me.discard.find(c => c.iid === discardIid);
  if (!dc || !_isOgerponEx(pool.get(dc.cardId))) return addLog(st, '鬼之假面：選擇無效，取消', idx);
  const validField = [me.active, ...me.bench]
    .filter((p): p is CardInstance => !!p && _isOgerponEx(pool.get(p.cardId)))
    .map(p => p.iid);
  if (validField.length === 0) return addLog(st, '鬼之假面：場上沒有「厄鬼椪 ex」可互換', idx);
  st = addLog(st, '鬼之假面：選擇場上 1 隻「厄鬼椪 ex」與其互換', idx);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, filter: '',
    effectKey: 'ghost-mask-swap',
    params: { discardIid, validIids: validField },
  });
});
regR('ghost-mask-swap', (st, idx, picked, params, pool) => {
  const fieldIid = picked[0];
  const discardIid = params?.discardIid as string | undefined;
  if (!fieldIid || !discardIid) return st;
  const me = st.players[idx];
  const discardCard = me.discard.find(c => c.iid === discardIid);
  const fieldInst = me.active?.iid === fieldIid ? me.active : me.bench.find(b => b.iid === fieldIid);
  if (!discardCard || !fieldInst
      || !_isOgerponEx(pool.get(discardCard.cardId)) || !_isOgerponEx(pool.get(fieldInst.cardId))) {
    return addLog(st, '鬼之假面：互換目標已失效，取消', idx);
  }
  const newName = pool.get(discardCard.cardId)?.name ?? '?';
  const oldName = pool.get(fieldInst.cardId)?.name ?? '?';
  // 新場上底牌：保留場上 instance 的 iid + 全部附加物/傷害/狀態/旗標，只換 cardId
  const newFieldInst: CardInstance = { ...fieldInst, cardId: discardCard.cardId, abilityUsedThisTurn: abilityUsedAfterSwap(fieldInst, pool.get(fieldInst.cardId), pool.get(discardCard.cardId)) };  // v5.625 官方QA：特性已使用以名稱保留
  // 換下的裸底牌：重用被選棄牌卡的 iid(已釋出,因 newFieldInst 用場上 iid)，附加物全留給新底牌
  const swappedOutBare: CardInstance = { ...discardCard, cardId: fieldInst.cardId };
  st = updatePlayer(st, idx, p => ({
    ...p,
    active: p.active && p.active.iid === fieldIid ? newFieldInst : p.active,
    bench: p.bench.map(b => b.iid === fieldIid ? newFieldInst : b),
    discard: [...p.discard.filter(c => c.iid !== discardIid), swappedOutBare],
  }));
  st = addLog(st, `鬼之假面：${oldName} 與棄牌區的 ${newName} 互換（保留所有附加物），${oldName} 丟棄`, idx);
  return st;
});

// 釣竿MAX — 棄牌取最多 5 張寶可夢或基本能量
// v2.43 修：卡面寫「寶可夢卡與『基本能量』卡合計最多5張」，原本 filter: 'PokemonOrEnergy'
// （含 Special Energy）違反卡面。改成 PokemonOrBasicEnergy；guard 也比照調整。
regG('釣竿MAX', (st, idx, pool) =>
  st.players[idx].discard.some(c => {
    const card = pool.get(c.cardId);
    if (card?.supertype === 'Pokemon') return true;
    if (card?.supertype === 'Energy' && card.subtype === 'Basic') return true;
    return false;
  })
);
reg('釣竿MAX', (st, idx) => {
  st = addLog(st, '釣竿MAX：從棄牌選最多 5 張寶可夢或基本能量加手牌', idx);
  return withPending(st, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'PokemonOrBasicEnergy', minCount: 0, maxCount: 5,
    effectKey: 'discard-to-hand',
  });
});

// 超級能量回收 — 丟 2 手牌 + 棄牌取最多 4 張基本能量
// v2.43 修：guard 原本寫 supertype==='Energy'（含 Special Energy）— 只剩 Special Energy 時
// 仍會讓 UI 顯示「可打出」，但 step2 的 BasicEnergy filter 會讓玩家卡在空選擇上。
regG('超級能量回收', (st, idx, pool) =>
  st.players[idx].hand.length >= 3 &&
  st.players[idx].discard.some(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  })
);
reg('超級能量回收', (st, idx) => {
  st = addLog(st, '超級能量回收：選 2 張手牌丟棄', idx);
  return withPending(st, {
    type: 'hand-discard', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 2, maxCount: 2, effectKey: 'super-energy-step2',
  });
});
regR('super-energy-step2', (st, idx, iids, _params, pool) => {
  const chosen = st.players[idx].hand.filter(c => iids.includes(c.iid));
  if (chosen.length > 0) {
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `超級能量回收：丟棄 ${names}`, idx);
  }
  st = updatePlayer(st, idx, p => {
    const toDiscard = p.hand.filter(c => iids.includes(c.iid));
    return { ...p, hand: p.hand.filter(c => !iids.includes(c.iid)), discard: [...p.discard, ...toDiscard] };
  });
  return withPending(st, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy', minCount: 0, maxCount: 4,
    effectKey: 'discard-to-hand',
  });
});

// 大地之容器 — 丟 1 手牌 + 搜最多 2 張基本能量
regG('大地之容器', (st, idx) => st.players[idx].hand.length >= 2);
reg('大地之容器', (st, idx) => {
  st = addLog(st, '大地之容器：選 1 張手牌丟棄', idx);
  return withPending(st, {
    type: 'hand-discard', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, effectKey: 'earth-pot-step2',
  });
});
regR('earth-pot-step2', (st, idx, iids, _params, pool) => {
  const chosen = st.players[idx].hand.filter(c => iids.includes(c.iid));
  if (chosen.length > 0) {
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `大地之容器：丟棄 ${names}`, idx);
  }
  st = updatePlayer(st, idx, p => {
    const toDiscard = p.hand.filter(c => iids.includes(c.iid));
    return { ...p, hand: p.hand.filter(c => !iids.includes(c.iid)), discard: [...p.discard, ...toDiscard] };
  });
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy', minCount: 0, maxCount: 2,
    effectKey: 'search-to-hand-reshuffle',
  });
});

// MJ 超級球 — 看牌庫頂 7 選 1 寶可夢加手牌
reg('超級球', (st, idx, pool) => {
  st = addLog(st, '超級球：從牌庫選 1 張寶可夢加手牌', idx);
  // v2.993：卡面寫「選 1 張」mandatory；牌庫無寶可夢時允許 Pass
  const hasPoke = st.players[idx].deck.some(c => pool.get(c.cardId)?.supertype === 'Pokemon');
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Pokemon', minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',
  });
});

// 黑連（支援者）— 抽 3
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「從自己的牌庫抽出3張卡」 → 牌庫為空＝完全無效果（官方 L821 同型）。
reg('黑連', (st, idx) => updatePlayer(addLog(st, '黑連：抽 3 張', idx), idx, p => {
  const taken = p.deck.slice(0, 3);
  return { ...p, deck: p.deck.slice(3), hand: [...p.hand, ...taken] };
}));

// 野餐女孩 — 擲硬幣 正面抽 4 反面抽 2
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「擲1次硬幣。若為正面則抽4張，反面則抽2張」（無論正反都要有牌庫） → 牌庫為空＝完全無效果（官方 L821 同型）。
reg('野餐女孩', (st, idx) => {
  const r = flipCoinsWithLog(st, 1, '野餐女孩', idx);
  const n = r.heads ? 4 : 2;
  return drawCards(r.state, idx, n,
    actual => `野餐女孩：${r.heads ? '正面' : '反面'}，抽 ${actual} 張`);
});

// 仙后 — 手牌只有這 1 張才可用，搜 2 張任意卡
regG('仙后', (st, idx) => st.players[idx].hand.length === 1);
reg('仙后', (st, idx) => {
  st = addLog(st, '仙后：從牌庫選最多 2 張卡加手牌', idx);
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
        // ⭐ v6.126 官方裁定（PTCG_RULES.md L1454 親送無人機／L1708 仙后／L2333 君主蛇ex｜青草命令／
    //   L1373 呆呆王ex｜才智頭擊）：從牌庫「**任意選擇**」（無類別限定）**不可以 1 張都不選**，
    //   必須選 1 張以上 —— 因為牌庫非空就一定找得到「任意 1 張」，不適用官方 fail-to-find。
    //   ⚠ 卡面就算寫「若希望」也一樣（君主蛇ex 就是「若希望，任意選擇最多3張」卻被裁定必選）。
    //   ⚠ 對照：**帶條件**的搜尋（找寶可夢卡／能量卡…）仍可宣告「找不到」而選 0。
    filter: '', minCount: 1, maxCount: 2,
    effectKey: 'search-to-hand-reshuffle',
    // v2.993：仙后卡面無「給對手看過」→ 私下揭示
    params: { privateReveal: true },
  });
});

// 庫瑟洛斯奇的企圖 — 對手手牌丟至 3 張
// v3.999：改為 hand-discard picker，actorIdx=oppIdx 讓被作用的對手自己選要丟哪些
//   原 v2 簡化實裝用 p.hand.slice(-discardN) 自動取最後 N 張，違反 Rule 7「嚴禁簡化實裝」+
//   PTCG 規則：自己手牌要丟的卡永遠由持有手牌的玩家自己選擇（卡面：「對手將對手自己的手牌丟棄」）
// v6.088 guard：卡面「對手將對手自己的手牌丟棄**直到變為3張為止**」→ 對手手牌 ≤3 張時
//   打出完全沒有效果，卻會白白吃掉一張卡＋該回合的支援者權（與 v6.066「未實裝訓練家 fail-closed」
//   同一個玩家保護原則；站內既有的「義務性前置檢查」慣例＝夜間擔架棄牌為空、寶可夢交替備戰為空…）。
//   ⚠ 對手手牌張數是**公開資訊**（雙方都看得到張數），用它當 gate 不洩漏任何隱藏資訊。
regG('庫瑟洛斯奇的企圖', (st, idx) => st.players[(1 - idx) as 0 | 1].hand.length > 3);
reg('庫瑟洛斯奇的企圖', (st, idx) => {
  const oppIdx = (1 - idx) as 0 | 1;
  const opp = st.players[oppIdx];
  if (opp.hand.length <= 3) {
    // v5.995：即使無牌可丟，支援者仍已使出 → 設旗標（勾結觸手條件）
    st = updatePlayer(st, idx, p => ({ ...p, kuceroskPlayedThisTurn: true }));
    return addLog(st, '庫瑟洛斯奇的企圖：對手手牌已 ≤ 3 張，無需丟棄', idx);
  }
  const discardN = opp.hand.length - 3;
  // v5.995：記錄本回合已從手牌使出「庫瑟洛斯奇的企圖」（烏賊王｜勾結觸手 條件判定用；END_TURN 重置）
  st = updatePlayer(st, idx, p => ({ ...p, kuceroskPlayedThisTurn: true }));
  st = addLog(st, `庫瑟洛斯奇的企圖：對手將自己的手牌丟棄 ${discardN} 張至 3 張`, idx);
  return withPending(st, {
    type: 'hand-discard',
    actorIdx: oppIdx,         // ← 對手自己選
    sourcePlayerIdx: oppIdx,
    minCount: discardN,
    maxCount: discardN,
    effectKey: 'opp-hand-discard-to-3',
    params: { titleOverride: `庫瑟洛斯奇的企圖：選擇要丟棄的 ${discardN} 張手牌（丟到剩 3 張）` },
  });
});
regR('opp-hand-discard-to-3', (st, idx, iids, _params, pool) => {
  // idx 是 actor = 被作用的對手；丟掉 iids 對應的手牌。棄牌區公開 → log 顯示被丟卡名
  const _khNames = st.players[idx].hand.filter(c => iids.includes(c.iid)).map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  return updatePlayer(addLog(
    st,
    `庫瑟洛斯奇的企圖：對手丟棄手牌 ${iids.length} 張 — ${_khNames}`,
    idx,
  ), idx, p => {
    const discarded = p.hand.filter(c => iids.includes(c.iid));
    return {
      ...p,
      hand: p.hand.filter(c => !iids.includes(c.iid)),
      discard: [...p.discard, ...discarded],
    };
  });
});

// 席藍 — 搜最多 3 張 ex 寶可夢加手牌
reg('席藍', (st, idx, pool) => {
  st = addLog(st, '席藍：搜尋牌庫，選擇最多 3 張寶可夢 ex 加手牌', idx);
  return withPending(st, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'ex', minCount: 0, maxCount: 3,
    effectKey: 'search-to-hand-reshuffle',
  });
});

// 寇沙 — 手牌洗回，抽比放回多 1 張
reg('寇沙', (st, idx) => {
  const drawN = st.players[idx].hand.length + 1;
  st = addLog(st, '寇沙：手牌洗回，抽 ' + drawN + ' 張', idx);
  return updatePlayer(st, idx, p => {
    const newDeck = shuffle([...p.deck, ...p.hand]);
    const taken = newDeck.slice(0, drawN);
    return { ...p, hand: taken, deck: newDeck.slice(drawN) };
  });
});

// 秋明 — 對手中毒時，手牌洗回，抽 7
// v4.4991 fix：對手中毒實際存 secondaryStatus，補 OR 檢查
regG('秋明', (st, idx) => {
  const opp = st.players[(1-idx) as 0|1].active;
  return opp?.status === 'poisoned' || opp?.secondaryStatus === 'poisoned' || opp?.tertiaryStatus === 'poisoned';
});
reg('秋明', (st, idx) => {
  st = addLog(st, '秋明：手牌洗回，抽 7 張', idx);
  return updatePlayer(st, idx, p => {
    const newDeck = shuffle([...p.deck, ...p.hand]);
    const taken = newDeck.slice(0, 7);
    return { ...p, hand: taken, deck: newDeck.slice(7) };
  });
});

// 蕾荷 — 卡面：看牌庫頂 5 張，選任意數量丟棄；剩餘以任意順序排列放回牌庫上方
// v2.164：完整實裝（reorder-deck-top with allowDiscard=true）
regG('蕾荷', (st, idx) => st.players[idx].deck.length > 0);
reg('蕾荷', (st, idx, _pool) => {
  const player = st.players[idx];
  const topN = Math.min(5, player.deck.length);
  const topCards = player.deck.slice(0, topN);
  st = addLog(st, `蕾荷：查看牌庫上方 ${topN} 張，選擇丟棄哪些並排序剩餘`, idx);
  return withPending(st, {
    type: 'reorder-deck-top',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 0, maxCount: topN,  // 玩家可全丟（保留 0 張）也可全留
    effectKey: 'reorder-deck-top-apply',
    params: {
      candidateIids: topCards.map(c => c.iid),
      allowDiscard: true,
      titleOverride: '蕾荷：丟棄+排序',
    },
  });
});

// ── 共用 resolver：reorder-deck-top-apply ────────────────────────────────────
// 玩家把 selectedIids 視為「保留並排序的 iid 列表」（index 0 = top of deck after apply）
// allowDiscard：未列出的 candidateIid 視為丟棄；否則 safety net 強行附在尾部保留
regR('reorder-deck-top-apply', (state, aIdx, iids, params, pool) => {
  const candidateIids = (params?.candidateIids as string[] | undefined) ?? [];
  const allowDiscard = (params?.allowDiscard as boolean | undefined) ?? false;
  // ⭐ v6.123 次要動作（推理組合的「或者：翻回反面重洗放回牌庫下方」）。
  //   ⚠ fail-closed：只有 pending 自己帶了 params.altAction 才可能進來
  //     ⇒ 蕾荷／天眼／攪亂雷達（不帶 altAction）在建構上不可能觸發，行為零變更。
  //   ⚠ 必須擺在下方 candidateSet 過濾之前 —— altAction.id 不是 iid，會被過濾掉。
  const _alt = params?.altAction as { id: string; label?: string; logText?: string } | undefined;
  if (_alt && iids.length > 0 && iids[0] === _alt.id) {
    const _tIdx = ((params?.targetIdx as 0 | 1 | undefined) ?? aIdx);
    const _n = candidateIids.length;
    state = addLog(state, _alt.logText ?? `將查看的 ${_n} 張翻回反面並重洗，放回牌庫下方`, aIdx);
    return updatePlayer(state, _tIdx, p => {
      const top = p.deck.slice(0, _n);
      const rest = p.deck.slice(_n);
      // v6.124 收斂：只重洗「那些卡」，牌庫其餘部分維持原順序（卡面沒有說要洗整個牌庫）
      return { ...p, deck: deckWithCardsToBottom(rest, top, 'shuffled') };
    });
  }
  // v5.903：targetIdx 支援排「對手」牌庫(天眼/攪亂雷達)；未指定=自己(推理組合等既有自己向不變)。
  //   log viewer 仍是 aIdx(執行者=看牌庫的攻擊方),私訊順序給攻擊方看。
  const targetIdx = ((params?.targetIdx as 0 | 1 | undefined) ?? aIdx);
  if (candidateIids.length === 0) return state;
  const candidateSet = new Set(candidateIids);
  // 過濾 selectedIids：只保留屬於候選且去重
  const seen = new Set<string>();
  const orderedKeep: string[] = [];
  for (const id of iids) {
    if (candidateSet.has(id) && !seen.has(id)) {
      seen.add(id);
      orderedKeep.push(id);
    }
  }
  const missingIds = candidateIids.filter(id => !seen.has(id));
  const discardIids: string[] = allowDiscard ? missingIds : [];
  // 非允許丟棄時，玩家漏選的 iid 強行附在尾部維持原順序，避免遺失牌
  const safetyAppend: string[] = allowDiscard ? [] : missingIds;
  const finalKeep = [...orderedKeep, ...safetyAppend];

  // 先取得卡名（在 mutate state 前讀 deck top N 對應 cardId）
  const N = candidateIids.length;
  const topByIid = new Map<string, CardInstance>();
  for (const c of state.players[targetIdx].deck.slice(0, N)) topByIid.set(c.iid, c);
  const ownerNames = finalKeep.map(id => {
    const c = topByIid.get(id);
    return c ? (pool.get(c.cardId)?.name ?? '?') : '?';
  });
  const discardNames = discardIids.map(id => {
    const c = topByIid.get(id);
    return c ? (pool.get(c.cardId)?.name ?? '?') : '?';
  });

  // 套用：deck 頂 N 張替換成排序後的 keep；discard 加上丟棄的 inst
  let newState = updatePlayer(state, targetIdx, p => {
    const remaining = p.deck.slice(N);
    const keepInsts = finalKeep.map(id => topByIid.get(id)).filter((x): x is CardInstance => !!x);
    const discardInsts = discardIids.map(id => topByIid.get(id)).filter((x): x is CardInstance => !!x);
    return { ...p, deck: [...keepInsts, ...remaining], discard: [...p.discard, ...discardInsts] };
  });

  // log（公開 = 數量；私訊 = 順序與被丟棄的卡名）
  const publicBits: string[] = [];
  publicBits.push(`保留並排序牌庫上方 ${finalKeep.length} 張`);
  if (discardIids.length > 0) publicBits.push(`丟棄 ${discardIids.length} 張`);
  const privateBits: string[] = [];
  if (finalKeep.length > 0) privateBits.push(`頂部順序：${ownerNames.join(' → ')}`);
  if (discardNames.length > 0) privateBits.push(`丟棄：${discardNames.join('、')}`);
  const publicMsg = publicBits.join('；');
  if (privateBits.length > 0) {
    return addPrivateLog(newState, `${publicMsg}（${privateBits.join('；')}）`, publicMsg, aIdx);
  }
  return addLog(newState, publicMsg, aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 32 H13 — 主動特性
// ══════════════════════════════════════════════════════════════════════════════

// 水晶燈火靈 勸誘亮光 — 每回合 1 次，雙方各抽 1
regA('水晶燈火靈', 0, (st, idx) => {
  st = addLog(st, '水晶燈火靈 勸誘亮光：雙方各抽 1 張', idx);
  const players = [...st.players] as [PlayerState, PlayerState];
  for (const i of [0, 1] as const) {
    const p = { ...players[i] };
    const taken = p.deck.slice(0, 1);
    p.hand = [...p.hand, ...taken];
    p.deck = p.deck.slice(1);
    players[i] = p;
  }
  return { ...st, players };
});

// 賽富豪ex 紅利硬幣 — 每回合 1 次，抽 1；若在戰鬥場再抽 1
regA('賽富豪ex', 0, (st, idx, pool) => {
  return updatePlayer(addLog(st, '賽富豪ex 紅利硬幣：抽牌', idx), idx, p => {
    // 若賽富豪ex 在戰鬥場抽 2，備戰只抽 1
    const isActive = !!p.active && pool.get(p.active.cardId)?.name === '賽富豪ex';
    const draw = isActive ? 2 : 1;
    const taken = p.deck.slice(0, draw);
    return { ...p, hand: [...p.hand, ...taken], deck: p.deck.slice(draw) };
  });
});

// 吉雉雞ex 扭轉乾坤 — 「上個對手的回合自己的寶可夢昏厥了」才可用，抽 3
//
// v2.246 升級為精確 KO cause tracking（不再有 false positive）：
//   合法觸發：對手主回合中的「招式 KO」+「主動特性 KO」（含 黑夜魔靈|咒詛炸彈 等對手特性 KO 我方）
//   排除：checkup KO（中毒/灼傷/冰冷之帳）+ 自 KO（自己 main phase 自爆）
//   getUsableAbilities 也同步修（engine.ts）。
regA('吉雉雞ex', 0, (st, idx) => {
  const attackKO = st.oppAttackKOdMeInLastOppTurn?.[idx] ?? 0;
  const abilityKO = st.oppAbilityKOdMeInLastOppTurn?.[idx] ?? 0;
  if (attackKO + abilityKO === 0) {
    return rejectAbilityUse(st, '扭轉乾坤：上個對手主回合自己沒有寶可夢昏厥，無法使用', idx);
  }
  return updatePlayer(addLog(st, '吉雉雞ex 扭轉乾坤：抽 3 張', idx), idx, p => {
    const taken = p.deck.slice(0, 3);
    return { ...p, hand: [...p.hand, ...taken], deck: p.deck.slice(3) };
  });
});

// >>> v6489-heal-cure-one-condition
// ⭐v6.489 中央：「將自己的戰鬥寶可夢恢復「N」HP，特殊狀態也恢復1個。」
//   卡面：愛管侍｜悉心治癒（H 標 SV8 11238／SV-P-H 12267）、密阿雷格雷派餅（物品）。
//   ・「恢復1個」＝ 玩家選哪一個（站長原則：絕不簡化成「自動挑第一個」）。
//     身上只有 1 個特殊狀態 ⇒ 直接恢復；有 2 個以上（中毒＋灼傷＋混亂可並存，三槽）⇒ 開選單讓玩家選。
//   ・原本愛管侍是「status 主格整個清掉、且是主動按鈕」，派餅是「依槽位優先序自動清 1 個」—— 兩份寫法各自簡化。
const COND_ZH_V6489: Record<SpecialCondition, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
type CondSlotV6489 = 'status' | 'secondaryStatus' | 'tertiaryStatus';
const COND_SLOTS_V6489: readonly CondSlotV6489[] = ['status', 'secondaryStatus', 'tertiaryStatus'];
/** 這隻寶可夢身上目前的特殊狀態（依槽位，略過空槽）。 */
export function activeConditionSlots(inst: CardInstance | null | undefined): Array<{ slot: CondSlotV6489; cond: SpecialCondition }> {
  if (!inst) return [];
  const out: Array<{ slot: CondSlotV6489; cond: SpecialCondition }> = [];
  for (const slot of COND_SLOTS_V6489) {
    const c = inst[slot];
    if (c) out.push({ slot, cond: c });
  }
  return out;
}
/** 效果是否「有事可做」（官方：效果完全無法執行時特性／物品不能使用）：有傷害可回復，或有特殊狀態可恢復。 */
export function canHealOrCureActive(st: GameState, idx: 0 | 1): boolean {
  const a = st.players[idx].active;
  return !!a && (a.damage > 0 || activeConditionSlots(a).length > 0);
}
export function healActiveAndCureOneCondition(
  st: GameState, idx: 0 | 1, pool: Map<string, Card>, heal: number, label: string,
): GameState {
  const a = st.players[idx].active;
  if (!a) return addLog(st, `${label}：沒有戰鬥寶可夢`, idx);
  const name = pool.get(a.cardId)?.name ?? '?';
  const healed = Math.min(heal, a.damage);
  let s = st;
  if (healed > 0) {
    s = updatePlayer(s, idx, p => (p.active ? { ...p, active: { ...p.active, damage: Math.max(0, p.active.damage - heal) } } : p));
    s = addLog(s, `${label}：${name} 恢復 ${healed} HP`, idx);
  }
  const conds = activeConditionSlots(s.players[idx].active);
  if (conds.length === 0) return healed > 0 ? s : addLog(s, `${label}：${name} 沒有需要恢復的傷害或特殊狀態`, idx);
  if (conds.length === 1) return cureConditionSlotV6489(s, idx, conds[0].slot, label, name);
  return withPending(addLog(s, `${label}：選擇要恢復的特殊狀態`, idx), {
    type: 'modal-choice',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'v6489-cure-one-condition',
    params: {
      label: `${label}：選擇要恢復的特殊狀態（1 個）`,
      options: conds.map(c => ({ id: c.slot, text: `恢復【${COND_ZH_V6489[c.cond]}】` })),
      targetIid: s.players[idx].active!.iid,
      srcLabel: label,
    },
  });
}
function cureConditionSlotV6489(st: GameState, idx: 0 | 1, slot: CondSlotV6489, label: string, name: string): GameState {
  const a = st.players[idx].active;
  const cond = a?.[slot];
  if (!a || !cond) return st;
  const s = updatePlayer(st, idx, p => (p.active ? { ...p, active: { ...p.active, [slot]: undefined } } : p));
  return addLog(s, `${label}：${name} 的【${COND_ZH_V6489[cond]}】恢復了`, idx);
}
regR('v6489-cure-one-condition', (st, idx, iids, params, pool) => {
  const slot = iids[0] as CondSlotV6489 | undefined;
  const a = st.players[idx].active;
  // 選單開出後戰鬥寶可夢換人（理論上不會）⇒ 不改任何東西
  if (!a || a.iid !== params?.targetIid) return st;
  if (!slot || !(COND_SLOTS_V6489 as readonly string[]).includes(slot)) return st;
  return cureConditionSlotV6489(st, idx, slot, (params?.srcLabel as string) ?? '恢復', pool.get(a.cardId)?.name ?? '?');
});
// <<< v6489-heal-cure-one-condition

// 愛管侍｜悉心治癒 — 卡面：「在自己的回合，從手牌將這張卡放置於備戰區時，可使用1次。
//   將自己的戰鬥寶可夢恢復「30」HP，特殊狀態也恢復1個。」
// ⭐v6.489：原本註解寫「我們沒『放置觸發』機制；改為主動」⇒ 變成任何回合都能按的按鈕。
//   放置觸發機制早已存在（ON_PLAY_FROM_HAND_ABILITIES ＋ promptPlayAbilities 彈窗）⇒ 改回卡面時機，
//   效果走中央 healActiveAndCureOneCondition（「恢復1個」由玩家選）。
regA('愛管侍', 0, (st, idx, pool) => healActiveAndCureOneCondition(st, idx as 0 | 1, pool, 30, '悉心治癒'));

// 普隆隆姆 轟鳴引擎 — 丟 1 能量 → 抽至手牌 6 張
// v2.234 升級為玩家自選（之前簡化為固定丟手牌第 1 張能量）
//   卡面：「將自己的 1 張手牌的能量卡放置於棄牌區。然後，從牌庫抽出
//          至自己的手牌成為 6 張」— 「將自己的 1 張」是玩家選。
regA('普隆隆姆', 0, (st, idx, pool) => {
  const energyInHand = st.players[idx].hand.filter(c =>
    pool.get(c.cardId)?.supertype === 'Energy'
  );
  if (energyInHand.length === 0) return rejectAbilityUse(st, '轟鳴引擎：手牌沒有能量', idx);
  st = addLog(st, '轟鳴引擎：選 1 張手牌能量丟棄，再從牌庫抽至手牌 6 張', idx);
  return withPending(st, {
    type: 'hand-discard',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    filter: 'Energy',
    effectKey: 'noisuru-rumble',
    params: { validIids: energyInHand.map(c => c.iid) },
  });
});
regR('noisuru-rumble', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) return st;
  const dropped = st.players[idx].hand.filter(c => iids.includes(c.iid));
  if (dropped.length === 0) return st;
  const names = dropped.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  let s = addLog(st, `轟鳴引擎：丟棄 ${names}`, idx);
  return updatePlayer(s, idx, p => {
    const newHand = p.hand.filter(c => !iids.includes(c.iid));
    const drawN = Math.max(0, 6 - newHand.length);
    const taken = p.deck.slice(0, drawN);
    return {
      ...p,
      hand: [...newHand, ...taken],
      deck: p.deck.slice(drawN),
      discard: [...p.discard, ...dropped],
    };
  });
});

// 鐵蟻ex｜突然削退 — v2.320 改為 promptPlayAbilities 互動提示
// 原本在 BENCH_PLACE_TRIGGERS 自動觸發（v2.241）；現改為 regA 路徑，
// 由 promptPlayAbilities 詢問玩家後呼叫。
// 卡面：「在自己的回合，從手牌將這張卡放置於備戰區時，可使用1次。將對手的牌庫上方1張卡丟棄。」
regA('鐵蟻ex', 0, (st, idx, pool) => {
  const oppIdx = (1 - idx) as 0 | 1;
  if (st.players[oppIdx].deck.length === 0) {
    return rejectAbilityUse(st, '突然削退：對手牌庫為空', idx);
  }
  const _sdTop = st.players[oppIdx].deck.slice(0, 1);
  st = addLog(st, `突然削退：丟棄對手牌庫上方 1 張：${joinCardNames(_sdTop, pool)}`, idx);
  return updatePlayer(st, oppIdx, p => {
    const top = p.deck.slice(0, 1);
    return { ...p, deck: p.deck.slice(1), discard: [...p.discard, ...top] };
  });
});

// 螺釘地鼠｜狂挖 — 從手牌將這張卡放置於備戰區的那個回合可用 1 次。
//   牌庫選最多 3 張基本【鬥】能量丟棄並重洗。
// v2.126 修：
//   1) 用 deck-search pending 讓玩家選 0~3 張（卡面「最多 3 張」表示可選 0 張）
//   2) filter 改 'Energy:Fighting'（基本能量 pokemonType 常為 undefined，UI 會用 name fallback）
//   3) gate「必須剛從手牌放置」(pk.justPlaced) 在 engine.ts getUsableAbilities 加
regA('螺釘地鼠', 0, (st, idx, pool) => {
  // v2.323：即使沒有鬥能量也要讓玩家執行搜尋（可檢視牌庫 + 重洗）— PTCG 隱藏資訊規則
  const fightEnergyIids = st.players[idx].deck.filter(c => {
    const card = pool.get(c.cardId);
    if (!card || card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
    return card.pokemonType === 'Fighting' || /【鬥】/.test(card.name);
  }).map(c => c.iid);
  const maxN = Math.min(3, fightEnergyIids.length);
  st = addLog(st, '狂挖：從牌庫選 0~3 張基本【鬥】能量丟棄（之後重洗）', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy:Fighting',
    minCount: 0, maxCount: maxN,
    effectKey: 'screwdig-discard-fight-e',
  });
});
regR('screwdig-discard-fight-e', (state, aIdx, selectedIids, _params, pool) => {
  const picks = state.players[aIdx].deck.filter(c => selectedIids.includes(c.iid));
  const names = picks.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  let s = updatePlayer(state, aIdx, p => ({
    ...p,
    deck: shuffle(p.deck.filter(c => !selectedIids.includes(c.iid))),
    discard: [...p.discard, ...picks],
  }));
  const msg = picks.length > 0
    ? `狂挖：丟棄 ${picks.length} 張基本【鬥】能量（${names}），重洗牌庫`
    : '狂挖：未選能量，重洗牌庫';
  return addLog(s, msg, aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 33 — 寶可夢道具（Tool）效果登錄表 — v2.09 搬到 effects/cards/tools.ts
// ══════════════════════════════════════════════════════════════════════════════
// TOOL_HP_BONUS / TOOL_ATTACK_BONUS / TOOL_DEFENSE_REDUCE_BY_TYPE /
// TOOL_PREVENT_KO / TOOL_ON_KO / TOOL_PRIZE_BONUS / TOOL_ON_DAMAGED /
// TOOL_RETREAT_MOD / TOOL_BOTH_SIDES_RETREAT_PLUS 以及每張道具的 entry、
// 自動登記 attach effect 區塊，全部移到 effects/cards/tools.ts；由本檔頂部
// 的 side-effect import 觸發登錄。effects.ts 仍 re-export TOOL_* 供 engine 用。

// ═══════════════════════════════════════════════════════════════════════════
// Session 38h H 標第 5 波 damage-multiply 批次（18 張）
// 通用：counter = Math.floor(inst.damage / 10)；preFn return { state, damage }
// ═══════════════════════════════════════════════════════════════════════════

/** 取得 state 某 side 某 inst 的 damage counter 數（每 10 點 = 1 counter） */
// ⭐v6.399：本檔原本的 local counterCount(dmg) 已刪除 —— 「指示物個數」的唯一一份判準是
//   _shared.ts 的 damageCounterCount(inst)（見該處檔頭）。

/** 計算自己攻擊方 active 身上的 counter 數 */
function selfActiveCounters(state: GameState, aIdx: 0 | 1): number {
  return damageCounterCount(state.players[aIdx].active);
}
/** 計算對手 active 身上的 counter 數 */
function oppActiveCounters(state: GameState, aIdx: 0 | 1): number {
  const dIdx = (1 - aIdx) as 0 | 1;
  return damageCounterCount(state.players[dIdx].active);
}
/** 計算對手全場（active + bench）所有 counter 和 */
function oppAllCounters(state: GameState, aIdx: 0 | 1): number {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[dIdx];
  let sum = damageCounterCount(p.active);
  for (const b of p.bench) if (b) sum += damageCounterCount(b);
  return sum;
}
/** 計算自己場上符合 filterFn 的寶可夢數（active + bench） */
// ⭐ v6.206：filterFn 多收一個「場上實體」——「場上【X】寶可夢」要問**有效**屬性
//   （狠辣椒ex｜雙重屬性 在場上是【草】＋【火】），只有卡片本身答不出來。
//   既有 caller 用 `c => …` 一個參數，TS 相容不受影響。
// v6.345：export 供 M6a 批次5 卡檔復用（一家鼠｜一同咬 要數自己場上的「一家鼠」）。
//   ⚠ 這是「自己場上（戰鬥場＋備戰）符合條件的寶可夢數量」的唯一一份判準，卡檔禁止另抄。
export function countOwnPokemon(state: GameState, aIdx: 0 | 1, pool: Map<string, Card>, filterFn: (c: Card, inst: CardInstance) => boolean): number {
  const p = state.players[aIdx];
  let n = 0;
  if (p.active) { const c = pool.get(p.active.cardId); if (c && filterFn(c, p.active)) n++; }
  for (const b of p.bench) if (b) { const c = pool.get(b.cardId); if (c && filterFn(c, b)) n++; }
  return n;
}
/** 計算對手場上符合 filterFn 的寶可夢數 */
export function countOppPokemon(state: GameState, aIdx: 0 | 1, pool: Map<string, Card>, filterFn: (c: Card) => boolean): number {
  const dIdx = (1 - aIdx) as 0 | 1;
  return countOwnPokemon(state, dIdx, pool, filterFn);
}

// ── A. 自己身上 damage counter × k（6 張） ─────────────────────────────────

// 醜醜魚｜抓狂 — 10× counter
//   ⭐v6.397 收斂到中央（Rule 38）。⚠ 這一張原本沒有 log ⇒ `{ log: false }` 保持逐位元不變。
regPre('醜醜魚|抓狂', selfCountersMultiplyPre(0, 10, '抓狂', { log: false }));

// 厄鬼椪 火灶面具ex｜憤怒之窯 — 20× counter
//   ⭐v6.397 收斂到中央（Rule 38）。⚠ 原本沒有 log ⇒ `{ log: false }` 保持逐位元不變。
regPre('厄鬼椪 火灶面具ex|憤怒之窯', selfCountersMultiplyPre(0, 20, '憤怒之窯', { log: false }));

// 鋁鋼龍｜激怒之錘 — 80 + 10× counter
regPre('鋁鋼龍|激怒之錘', selfCountersMultiplyPre(80, 10, '激怒之錘'));   // ⭐v6.388a 收斂

// 狠辣椒ex｜香料激怒 — 10 + 70× counter
regPre('狠辣椒ex|香料激怒', selfCountersMultiplyPre(10, 70, '香料激怒'));   // ⭐v6.388a 收斂

// 巨蔓藤｜覆蓋 — 150 - 10× counter（自己身上傷害減傷，最少 0）
regPre('巨蔓藤|覆蓋', (state, aIdx, _pool) => {
  const n = selfActiveCounters(state, aIdx);
  return { state, damage: Math.max(0, 150 - n * 10) };
});

// 尖牙籠｜覆蓋 — 130 - 10× counter
regPre('尖牙籠|覆蓋', (state, aIdx, _pool) => {
  const n = selfActiveCounters(state, aIdx);
  return { state, damage: Math.max(0, 130 - n * 10) };
});

// ── B. 對手戰鬥寶可夢 damage counter × k（6 張） ──────────────────────────

// ⭐⭐v6.399 收斂（Rule 38）：以下六張的卡面都是「（增加／造成）對手的戰鬥寶可夢身上
//   放置的傷害指示物的數量×N點傷害。」，收斂前是六份 inline。一律改走中央
//   oppCountersMultiplyPre —— **行為逐位元不變**：
//   ・原本都不寫 log ⇒ 一律傳 { log: false }（對戰紀錄逐字不變）
//   ・原本有 breakdown 的三張傳 { splitBreakdown: true }（形狀與標籤文字完全相同）
regPre('冰鬼護|傷害律動', oppCountersMultiplyPre(0, 20, '傷害律動', { log: false }));
regPre('蘋裹龍|酸味噴吐', oppCountersMultiplyPre(0, 20, '酸味噴吐', { log: false }));
regPre('麒麟奇|精神傷害', oppCountersMultiplyPre(20, 10, '精神傷害', { log: false }));
// ⚠ 太陽伊布｜精神傷害 這個印刷是 **G 標**（SV8a #12363，不在標準賽範圍）——
//   站長指示 G 標不處理，這裡只是把寫法併過來，數字與 breakdown 完全沒動。
regPre('太陽伊布|精神傷害', oppCountersMultiplyPre(30, 10, '精神傷害', { log: false, splitBreakdown: true }));
regPre('月月熊 赫月|瘋狂啃咬', oppCountersMultiplyPre(100, 30, '瘋狂啃咬', { log: false, splitBreakdown: true }));
regPre('猛惡菇|爆毆', oppCountersMultiplyPre(50, 50, '爆毆', { log: false, splitBreakdown: true }));

// ── C. 自己場上寶可夢計數（3 張） ──────────────────────────────────────────

// 土台龜ex｜森林行進 — 自己場上【草】寶可夢數 × 30
//   卡面：「造成自己的場上【草】寶可夢的數量×30點傷害。」
//   ⭐ v6.206：「場上【草】寶可夢」＝**有效**屬性。原本手刻 `c.pokemonType === 'Grass'`，
//     狠辣椒ex（卡面「只要這隻寶可夢在場上，改為【草】與【火】2種屬性。」）**不論在戰鬥場
//     還是備戰**都算不進來。改走中央 hasEffectivePokemonType（內含特性消除閘）。
regPre('土台龜ex|森林行進', (state, aIdx, pool) => {
  const n = countOwnPokemon(state, aIdx, pool, (c, inst) => hasEffectivePokemonType(state, aIdx, inst, c, pool, 'Grass'));
  return { state, damage: n * 30 };
});

// 奇麒麟｜中級轟鳴 — 自己場上【1階進化】寶可夢數 × 40
regPre('奇麒麟|中級轟鳴', (state, aIdx, pool) => {
  const n = countOwnPokemon(state, aIdx, pool, c => isStage1Card(c));
  return { state, damage: n * 40 };
});

// 投擲猴｜聯合投擲 — 自己場上【基礎】寶可夢數 × 20
regPre('投擲猴|聯合投擲', (state, aIdx, pool) => {
  // ⭐ v6.251：卡面「自己的**場上**的【基礎】寶可夢的數量」＝場上視角 ⇒ 中央述詞。
  //   原寫法是否定式（`!c.evolvesFrom`），而 countOwnPokemon 不濾 supertype ⇒ 場上化石
  //   （Trainer 卡、沒有 evolvesFrom）**意外地**被算進去，結果剛好正確。
  //   「意外正確」下一個人改判準就會壞掉，改成明確走中央述詞（計數結果完全相同）。
  const n = countOwnPokemon(state, aIdx, pool, (c, i) => isBasicPokemonOnField(i, c));
  return { state, damage: n * 20 };
});

// ── D. 其他計數類（3 張） ──────────────────────────────────────────────────

// 索羅亞克｜幻影劫持 — 對手場上 ex 數 × 60
regPre('索羅亞克|幻影劫持', (state, aIdx, pool) => {
  // ⭐⭐⭐v6.403 判準修正：卡面逐字「造成對手的場上的「寶可夢【ex】・【V】」的數量×60點傷害。」
  //   舊碼只判 subtype==='ex' ⇒ 【V】漏判。H/I/J 內【V】已不可達（0 張）⇒ 本版零行為變更，
  //   但判準對齊卡面，日後若 V 回鍋不會靜默算錯。
  const n = countOppPokemon(state, aIdx, pool, c => isRuleBoxExOrV(c));
  return { state, damage: n * 60 };
});

// 亞克諾姆｜意志強念 — 卡面「增加對手的**所有**寶可夢身上放置的傷害指示物的數量×10點傷害。」
// ⭐v6.399：同一支中央 helper 的 scope:'all'（行為逐位元不變，原本也不寫 log）。
regPre('亞克諾姆|意志強念', oppCountersMultiplyPre(10, 10, '意志強念', { log: false, scope: 'all' }));

// 水晶燈火靈｜意志統治者 — 對手手牌張數 × 30
regPre('水晶燈火靈|意志統治者', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const n = state.players[dIdx].hand.length;
  return { state, damage: n * 30 };
});

// ═══════════════════════════════════════════════════════════════════════════
// Session 38i H 標第 6 波 damage-multiply 第二批（10 張）
// ═══════════════════════════════════════════════════════════════════════════

// 蒼炎刃鬼ex｜深淵熾火 — 30 + 自己棄牌區能量卡 × 20
regPre('蒼炎刃鬼ex|深淵熾火', (state, aIdx, pool) => {
  const n = state.players[aIdx].discard.filter(c => pool.get(c.cardId)?.supertype === 'Energy').length;
  return { state, damage: 30 + n * 20 };
});

// 鐵蟻ex｜復仇粉碎 — 120 + 對手已獲得獎賞 × 30
//   對手取過的獎賞 = 6 - 對手目前獎賞堆張數
regPre('鐵蟻ex|復仇粉碎', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const taken = 6 - state.players[dIdx].prizes.length;
  return { state, damage: 120 + Math.max(0, taken) * 30 };
});

// 阿利多斯｜線帶纏繞 — 10 + 對手戰鬥寶可夢撤退能量數 × 30
regPre('阿利多斯|線帶纏繞', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  // v5.690：用有效撤退費(含咒縛火焰/重力之玉/浮遊/磁鐵能量等修正)，對齊影繩結/幻影迷宮，不再用 base retreatCost.length。
  const retreat = computeActiveRetreatCostFor(state, dIdx, pool);
  return { state, damage: 10 + retreat * 30 };
});

// 鐵包袱｜瞬風衝激 — 200 - 對手戰鬥寶可夢撤退 × 50
regPre('鐵包袱|瞬風衝激', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  // v5.690：有效撤退費(含各修正)，不再用 base retreatCost.length。
  const retreat = computeActiveRetreatCostFor(state, dIdx, pool);
  return { state, damage: Math.max(0, 200 - retreat * 50) };
});

// 鍬農炮蟲｜串聯加農炮 — 120 + 自己備戰區「蟲電寶」× 80
regPre('鍬農炮蟲|串聯加農炮', (state, aIdx, pool) => {
  const n = state.players[aIdx].bench.filter(b => b && pool.get(b.cardId)?.name === '蟲電寶').length;
  return { state, damage: 120 + n * 80 };
});

// 投羽梟｜團結之翼 — 自己棄牌區持有「團結之翼」招式的寶可夢卡 × 20
regPre('投羽梟|團結之翼', (state, aIdx, pool) => {
  const n = state.players[aIdx].discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Pokemon' && card.attacks?.some(a => a.name === '團結之翼');
  }).length;
  return { state, damage: n * 20 };
});

// 搖籃百合｜瘴氣之風 — 對手戰鬥寶可夢特殊狀態數 × 100
//   注意：目前引擎 status 單欄位，實際只能算 0 或 1 個狀態
regPre('搖籃百合|瘴氣之風', (state, aIdx, _pool) => {
  // v5.834：卡面「處於特殊狀態的數量×100」= 三槽非空狀態數（原只讀主格當 0/1，漏數 secondary/tertiary）。
  const dIdx = (1 - aIdx) as 0 | 1;
  const n = countSpecialConditions(state.players[dIdx].active);
  return { state, damage: n * 100 };
});

// 海豚俠｜先鋒拳 — 130，攻擊後自己再受 counter × 10 傷害
regPre('海豚俠|先鋒拳', (_state, _aIdx, _pool) => ({ state: _state, damage: 130 }));
regPost('海豚俠|先鋒拳', (state, aIdx, pool) =>   // ⭐v6.771 改走中央 dealSelfDamage（算弱抗）
  dealSelfDamage(state, aIdx, selfActiveCounters(state, aIdx) * 10, pool, '先鋒拳'));

// 波盪水｜蜿蜒割裂 — 卡面：「在這隻寶可夢身上放置最多 9 個傷害指示物，造成放置的數量 × 20 點傷害。」
// v2.256：完整實裝 — 借殼 ATTACK_PRE_DISCARD_CHOICE 加新 scope 'self-counter-stepper'，
//   UI 顯示 0~9 stepper（+/- 按鈕）讓玩家選 N 個指示物。
//   - 選 N 個 → 自身 +N×10 傷害（放 N 個指示物 = +N*10 自傷）+ 招式 N×20 傷害
//   AI fallback（chosenIids === undefined）→ 預設選 max=9 最大化攻擊。
ATTACK_PRE_DISCARD_CHOICE.set('波盪水|蜿蜒割裂', {
  min: 0, max: 9, scope: 'self-counter-stepper',
  baseDamage: 0, damagePerEnergy: 20,    // 每個 counter +20 傷害
  selfDamagePerCounter: 10,              // 每個 counter 自身 +10 傷害
  choicePrompt: '選擇放置幾個傷害指示物（每個 = 自身 +10 傷害、招式 +20 傷害）',
});
regPre('波盪水|蜿蜒割裂', (state, aIdx, _pool, action) => {
  const chosenIids = action?.discardedEnergyIids;
  // length = 玩家選的 N 個 counter；undefined = AI 預設最大化
  const n = chosenIids === undefined ? 9 : chosenIids.length;
  if (n === 0) {
    return { state: addLog(state, '蜿蜒割裂：選擇放 0 個指示物 → 0 傷害', aIdx), damage: 0 };
  }
  const selfDmg = n * 10;
  const atkDmg = n * 20;
  const s = updatePlayer(state, aIdx, p => {
    if (!p.active) return p;
    return { ...p, active: { ...p.active, damage: p.active.damage + selfDmg } };
  });
  const s2 = addLog(s, `蜿蜒割裂：在自己身上放置 ${n} 個指示物（自身 +${selfDmg}）→ 招式 ${atkDmg} 傷害`, aIdx);
  return { state: s2, damage: atkDmg };
});

// 吼叫尾｜大吼大叫 — 對手任 1 隻 × (自己 counter × 20)
//   v2.235：升級為 opp-poke-choose（戰鬥場套弱抗、備戰不計）
//   共用 clone-strike-multi-hit resolver（與甲賀忍蛙ex|分身連打 同 pattern）
regPost('吼叫尾|大吼大叫', (state, aIdx, _pool) => {
  const n = selfActiveCounters(state, aIdx);
  const amount = n * 20;
  if (amount === 0) return state;
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx];
  if (!def.active && def.bench.length === 0) return state;
  const s = addLog(state, `大吼大叫：選對手 1 隻寶可夢造成 ${amount} 傷害（戰鬥場套弱抗、備戰不計）`, aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'clone-strike-multi-hit',
    params: { dmg: amount, label: '大吼大叫' },
  });
});

// ═══════════════════════════════════════════════════════════════════════════
// Session 38j H 標第 7 波 雜項（硬幣、混亂、抽卡、下回合減傷）27 張
// ═══════════════════════════════════════════════════════════════════════════

/**
 * v2.253：擲幣統一 helper — 擲 N 次硬幣，每次寫 1 行「— 正面」/「— 反面」log，
 * UI 偵測（+page.svelte coinFlipQueue）會逐個排隊播放動畫。
 *
 * - count=1：log「{label}：擲硬幣 — 正面」（不寫「第 1 次」）
 * - count≥2：log「{label}：第 N 次擲硬幣 — 正面」
 * 回傳 { state, heads } — heads = 累計正面數，caller 自行決定總結 log 與傷害計算。
 */
export function flipCoinsWithLog(
  state: GameState,
  count: number,
  label: string,
  aIdx: 0 | 1,
  injectedFlips?: string[],  // v5.257：可選注入既定擲幣結果（已 deprecated, v5.262 改用 state queue）
): { state: GameState; heads: number } {
  let s = state;
  // v4.898 重試徽章：標記本次 ATTACK action 中已擲過幣（ATTACK 末端用此判定是否開 modal）。
  // v5.513 gate：只有「當前進攻方(active player)自己」因招式擲幣才算數。防守方特性擲幣
  //   (奇諾栗鼠ex 順滑大衣 dIdx / 變隱龍 躲藏高手·吉雉雞 腎上腺費洛蒙 PASSIVE_COIN_AVOID dIdx)、
  //   或招式讓「對手」擲幣(火箭隊的引夢貘人 備戰區操縱 dIdx) 皆 aIdx≠activePlayerIndex → 不設旗標，
  //   避免 ATTACK 末端誤觸發重試徽章 modal。卡面：「自己因附有這張卡的【無】寶可夢的招式而擲硬幣時」。
  if (count > 0 && aIdx === state.activePlayerIndex) s = { ...s, coinFlippedThisAttack: true };
  let heads = 0;
  const recordedFlips: string[] = [];
  // v5.262：state queue consume — 比 caller 傳的 injectedFlips 優先
  //   queue 由 engine.ts ATTACK keep path 設定. 每次擲幣前 shift 一個出來 inject.
  //   queue 空 → 用 caller 傳的 injectedFlips (legacy) → 都沒 → random.
  let queue: string[] | undefined = s._retryInjectedFlipsQueue ? [...s._retryInjectedFlipsQueue] : undefined;
  for (let i = 0; i < count; i++) {
    // 優先順序: state queue > caller injectedFlips > random
    let injected: string | undefined = undefined;
    if (queue && queue.length > 0) {
      injected = queue.shift();
    } else if (injectedFlips && i < injectedFlips.length) {
      injected = injectedFlips[i];
    }
    const isHeads = injected !== undefined ? (injected === '正面') : (Math.random() < 0.5);
    const prefix = count === 1 ? '' : `第 ${i + 1} 次`;
    const suffix = injected !== undefined ? '〔重試徽章：使用剛才擲硬幣結果〕' : '';
    s = addLog(s, `${label}：${prefix}擲硬幣 — ${isHeads ? '正面' : '反面'}${suffix}`, aIdx);
    if (isHeads) heads++;
    recordedFlips.push(isHeads ? '正面' : '反面');
  }
  // 同步更新 state queue (consume 後剩下的)
  if (queue !== undefined) {
    s = { ...s, _retryInjectedFlipsQueue: queue.length > 0 ? queue : undefined };
  }
  // v5.257：append 到 state._machineGunLastFlips（累加；同 ATTACK 內多次擲幣場景）
  if (count > 0) {
    const existing = s._machineGunLastFlips ?? [];
    s = { ...s, _machineGunLastFlips: [...existing, ...recordedFlips] };
  }
  return { state: s, heads };
}

/**
 * ⭐v6.234 「擲硬幣直到出現反面」的**唯一**中央實作。
 *
 * 為什麼要收斂：全站原本有 12 處各自手寫這個迴圈，安全上限散落成 **10 / 20 / 30 / 完全沒有**
 * 四種寫法（純粹是不同批次各寫各的，沒有任何卡面上的理由）。其中
 * `怪顎龍｜亂暴`（v2355）與 `洛奇亞ex｜破壞潮旋`（v155）是 `while (true)` **沒有上限**：
 * 真實對局靠 `Math.random` 必然收斂，所以那不是現行 bug；但只要有人把擲幣固定住
 * （預估傷害的乾跑、AI 評估、測試），迴圈就永遠不會結束 —— 分頁直接卡死。
 *
 * ⚠⚠ `maxFlips` 是**必填**參數，不給預設值：各卡的既有上限不同，給預設值等於默默改掉
 * 某些卡的行為（IRON_RULES Rule 28 —— 共用 factory 要強迫呼叫端回去讀自己那一張）。
 *
 * 語意：最多擲 `maxFlips` 次；擲出反面就停。回傳正面次數（≤ maxFlips）。
 * 與原本各處的 `for (let i = 0; i < N; i++)` / `while (true) { …; if (heads >= N) break; }`
 * **逐次等價**（兩種寫法都是「最多 N 次擲幣」），所以收斂不改變任何一張卡的實戰行為。
 */
export function flipCoinsUntilTails(
  state: GameState,
  aIdx: 0 | 1,
  label: string,
  maxFlips: number,
): { state: GameState; heads: number } {
  let s = state;
  let heads = 0;
  for (let i = 0; i < maxFlips; i++) {
    const r = flipCoinsWithLog(s, 1, label, aIdx);
    s = r.state;
    if (r.heads === 1) heads++;
    else break;
  }
  return { state: s, heads };
}

/** 簡易 coin flip +N helper：基礎傷害 + (正面 ? N : 0) */
// v6.061：export 供 M6 批次2 卡檔復用（原為 local，行為完全未變）
export function coinPlusPre(base: number, bonus: number, attackName: string): AttackPreFn {
  return (state, aIdx, _pool, action) => {
    // v5.257：forward action._retryInjectedFlips 給 flipCoinsWithLog
    const injected = (action as { _retryInjectedFlips?: string[] } | undefined)?._retryInjectedFlips;
    const r = flipCoinsWithLog(state, 1, attackName, aIdx, injected);
    const dmg = base + (r.heads ? bonus : 0);
    const s = addLog(r.state, `${attackName}：${r.heads ? `+${bonus} 傷害` : '無加成'} → ${dmg}`, aIdx);
    return { state: s, damage: dmg };
  };
}

// ── A. 硬幣加傷 (7 張) ─────────────────────────────────────────────────────
regPre('啃果蟲|打滾', coinPlusPre(20, 30, '打滾'));
regPre('炙燙鱷|高溫吐息', coinPlusPre(30, 50, '高溫吐息'));
regPre('電海燕|燕返', coinPlusPre(10, 20, '燕返'));
regPre('銅鏡怪|盾牌攻擊', coinPlusPre(20, 20, '盾牌攻擊'));
regPre('一對鼠|嬉鬧', coinPlusPre(10, 10, '嬉鬧'));
regPre('普隆隆姆|擊飛', coinPlusPre(90, 90, '擊飛'));

// 貓鼬斬｜連斬 — 擲 3 次硬幣，1 正 +20 / 2 正 +50 / 3 正 +80
// v5.844 清除重複死碼(貓鼬斬|連斬生效版在 8239 coinTripleHeadsPre),原行 5455

// ── B. 將對手混亂（regPost statusPost('confused')）6 張 ──────────────────
regPost('仙子伊布|魅惑之聲', statusPost('confused'));
regPost('麻花犬ex|奇跡閃耀', statusPost('confused'));
regPost('卡璞・蝶蝶|蠱惑', statusPost('confused'));
regPost('青綿鳥|魅惑之聲', statusPost('confused'));
regPost('月亮伊布ex|月亮幻想', statusPost('confused'));
// v5.679 完整實裝：卡面「將對手戰鬥寶可夢混亂。因這個混亂而放置的傷害指示物的數量改為 8 個」。
//   = 該寶可夢之後因混亂自傷時放 8 個指示物(80)而非預設 3 個(30)。先套混亂(走中央免疫)，再設覆蓋值。
regPost('電燈怪|錯亂閃光', (state, aIdx, pool) => {
  const s = statusPost('confused')(state, aIdx, pool);
  const dIdx = (1 - aIdx) as 0 | 1;
  const da = s.players[dIdx].active;
  // ⭐v6.047：第二句的覆蓋值也必須過招式效果免疫 gate。原本只判「defender 現在是不是混亂」，
  //   目標**本來就混亂**又對招式效果免疫（薄霧能量/化隱/純樸）時，混亂並沒有被重新施加
  //   （沒有卡面說的「這個【混亂】」），指示物覆蓋值卻照樣寫上去 → 之後混亂自傷從 30 變成 80。
  //   走 applyOppActiveDebuffPost 即自帶 gate 與免疫原因 log。
  if (!da || !(da.status === 'confused' || da.secondaryStatus === 'confused' || da.tertiaryStatus === 'confused')) {
    return s;
  }
  return applyOppActiveDebuffPost(
    '錯亂閃光',
    (a) => ({ ...a, confusionSelfDamageCounters: 8 }),
    '錯亂閃光：此混亂的自傷指示物改為 8 個（80）',
  )(s, aIdx, pool);
});

// ── C. 將自己混亂 2 張 ─────────────────────────────────────────────────────
function selfConfusePost(): AttackPostFn {
  // v5.675 收斂：自身混亂走中央自身狀態 helper（憨憨臉/泡沫水免疫 + 欄位保留）
  return (state, aIdx, pool) => applyStatusToSelfActive(state, aIdx, 'confused', pool);
}
regPost('流氓熊貓|暴走', selfConfusePost());
regPost('棄世猴|暴走', selfConfusePost());

// ── D. 抽卡類 7 張 ─────────────────────────────────────────────────────────
export function drawNPost(n: number, attackName: string): AttackPostFn {
  return (state, aIdx) => {
    let s = addLog(state, `${attackName}：從牌庫抽 ${n} 張`, aIdx);
    return updatePlayer(s, aIdx, p => {
      const take = Math.min(n, p.deck.length);
      return { ...p, hand: [...p.hand, ...p.deck.slice(0, take)], deck: p.deck.slice(take) };
    });
  };
}
regPost('摩托蜥ex|鋯石之路', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '鋯石之路：選擇「否」 — 跳過抽牌', aIdx);
  const _cb: AttackPostFn = drawNPost(5, '鋯石之路');
  return _cb(state, aIdx, pool);
});
regPost('蟲滾泥|呼喚', drawNPost(1, '呼喚'));
regPost('蟲甲聖|三重抽出', drawNPost(3, '三重抽出'));
regPost('斑斑馬|叼', drawNPost(1, '叼'));
regPost('金魚王|快速抽出', drawNPost(2, '快速抽出'));
regPost('時拉比|呼喚', drawNPost(1, '呼喚'));

// 鑰圈兒｜插入抽出 — 丟 1 張手牌後抽 2 張
// v2.159：升級為玩家自選棄哪張（之前簡化為隨機）
regPost('鑰圈兒|插入抽出', (state, aIdx, _pool) => {
  const player = state.players[aIdx];
  if (player.hand.length === 0) {
    return thenNotExecuted(state, aIdx, '插入抽出', '沒有手牌可以丟棄');   // ⭐v6.771
  }
  // 開 hand-discard picker 讓玩家選 1 張手牌棄
  const s = addLog(state, '插入抽出：選 1 張手牌棄置（之後抽 2 張）', aIdx);
  return withPending(s, {
    type: 'hand-discard',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'insert-and-draw-discard',
  });
});
regR('insert-and-draw-discard', (st, aIdx, iids, _params, pool) => {
  if (iids.length === 0) return st;
  const targetIid = iids[0];
  // v5.515：log 顯示丟棄的卡名（原本 dname 算了卻沒寫進 log）
  const _insDiscarded = st.players[aIdx].hand.find(c => c.iid === targetIid);
  const s2 = _insDiscarded
    ? addLog(st, `插入抽出：丟棄 ${joinCardNames([_insDiscarded], pool)} → 抽 2 張`, aIdx)
    : st;
  return updatePlayer(s2, aIdx, p => {
    const discarded = p.hand.find(c => c.iid === targetIid);
    if (!discarded) return p;
    const newHand = p.hand.filter(c => c.iid !== targetIid);
    const take = Math.min(2, p.deck.length);
    return {
      ...p,
      hand: [...newHand, ...p.deck.slice(0, take)],
      deck: p.deck.slice(take),
      discard: [...p.discard, discarded],
    };
  });
});

// ── E. 自己下回合受招式傷害 -N 4 張 ───────────────────────────────────────
regPost('龍捲雲|暴風障壁', selfDmgReducePost(50));
regPost('盔甲鳥|鋼翼', selfDmgReducePost(30));
regPost('振翼髮|月亮之力', defNextAtkReducePost(30, '月亮之力'));
regPost('仙子伊布ex|魔法魅惑', defNextAtkReducePost(100, '魔法魅惑'));

// ── F. 丟對手隨機 1 張手牌 2 張 ───────────────────────────────────────────
// v6.063：export 供 M6 批次4 卡檔復用（原為 local，行為完全未變）
export function oppDiscardRandomHand(n: number, attackName: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const pickCount = Math.min(n, state.players[dIdx].hand.length);
    if (pickCount === 0) return addLog(state, `${attackName}：對手手牌為空`, aIdx);
    let hand = [...state.players[dIdx].hand];
    const discarded: CardInstance[] = [];
    for (let i = 0; i < pickCount; i++) {
      const idx = Math.floor(Math.random() * hand.length);
      discarded.push(hand[idx]);
      hand = hand.filter((_, j) => j !== idx);
    }
    const _diids = new Set(discarded.map(c => c.iid));
    const s = addLog(state, `${attackName}：丟棄對手手牌 ${pickCount} 張：${joinCardNames(discarded, pool)}`, aIdx);
    return updatePlayer(s, dIdx, p => ({ ...p, hand: p.hand.filter(c => !_diids.has(c.iid)), discard: [...p.discard, ...discarded] }));
  };
}
regPost('功夫鼬|拍落', oppDiscardChosenConcealedPost(1, '拍落'));
// v3.9998 修 Rule 7：原 v2 用 oppDiscardRandomHand 隨機，違反卡面
//   「在不看正面的情況下，從對手的手牌選擇 1 張，將其丟棄」
//   改用 hand-discard picker + concealed=true：UI 端顯示卡背，玩家僅看到「幾張」
//   選 1 張，resolver 端丟棄到對手棄牌區。
// ══════════════════════════════════════════════════════════════════════════════
// v6.064 中央收斂：「在不看正面的情況下，從對手的手牌選擇 N 張，將其丟棄」
// ──────────────────────────────────────────────────────────────────────────────
// ⚠ 這個措辭**不是隨機**：卡面明寫「選擇」，攻方是盲選**位置**（看卡背），不是均勻抽樣。
//   差別有實戰意義 —— 手牌位置是可推理資訊（剛看過對手手牌、追蹤抽牌/回收順序）。
//   v3.9998 已對 太陽伊布ex｜精神出局 做過此裁定；本版抽成中央 helper 供同措辭卡共用。
// ⚠ resolver key 沿用既有的 'sunny-eevee-mental-out'（改 key 會弄壞既有 test 斷言），
//   但 label 改由 params 帶入，讓每張卡的對戰紀錄顯示自己的招式名。
// ── 同維度的「放回牌庫」變體 ─────────────────────────────────────────────────
// 卡面：「在不看正面的情況下，從對手的手牌選擇 N 張，**查看那些卡的正面後放回對手的牌庫並重洗**」
// ⚠ 揭示語義：卡面「查看…正面」的結果**公開**寫進對戰紀錄（與既有 火箭隊的喵喵｜占為己有 一致）。
//   這不是資訊洩漏 —— 對手看著自己的手牌，本來就知道少了哪張；公開只是讓觀戰/回放能還原。
// ⚠ 用中央 shuffle（禁 inline Math.random 洗牌，lint Check L）。
// ══════════════════════════════════════════════════════════════════════════════
// v6.067 中央收斂：「從自己的牌庫選擇最多 N 張【基礎】寶可夢卡，放置於備戰區。並且重洗牌庫。」
//   原本只有 六_decks 的 毒電嬰｜呼朋引伴 有實作；M6 電擊獸｜呼朋引伴 卡面**逐字相同**，
//   故抽成中央 helper 共用（resolver `recruit-to-bench` 是全域註冊，兩張共用同一份）。
// ⚠ 卡面是「**最多** N 張」→ minCount=0（玩家可以選 0 張跳過，這是合法選擇）。
//   v5.271 曾把 minCount 改成 1，Wilson 明確要求 revert —— 別再改。
// ⚠ 備戰區已滿 / 牌庫沒有基礎寶可夢時，直接寫 log 不開 picker（避免空視窗＝體感沒發動）。
export function recruitBasicToBenchPost(maxCards: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const limit = getOwnBenchLimit(state, aIdx, pool);   // v3.78：支援零之大空洞
    const free = limit - state.players[aIdx].bench.length;
    if (free <= 0) return addLog(state, `${label}：備戰區已滿`, aIdx);
    const maxN = Math.min(maxCards, free);
    const hasBasic = state.players[aIdx].deck.some(c => isBasicPokemonCard(pool.get(c.cardId)));
    if (!hasBasic) return addLog(state, `${label}：牌庫內無可選的基礎寶可夢`, aIdx);
    return withPending(addLog(state, `${label}：從牌庫選 0~${maxN} 張基礎寶可夢放備戰`, aIdx), {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'BasicPokemon',
      minCount: 0, maxCount: maxN,
      effectKey: 'recruit-to-bench',
    });
  };
}

export function oppReturnChosenConcealedToDeckPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const oppHand = state.players[dIdx].hand;
    if (oppHand.length === 0) return addLog(state, `${label}：對手手牌為空`, aIdx);
    const pick = Math.min(n, oppHand.length);
    if (pick <= 0) return addLog(state, `${label}：沒有可選的張數`, aIdx);
    const st = addLog(state, `${label}：在不看正面的情況下，從對手手牌（${oppHand.length} 張）選 ${pick} 張，查看後放回牌庫並重洗`, aIdx);
    return withPending(st, {
      type: 'hand-discard',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: pick, maxCount: pick,
      effectKey: 'meowth-thievery-reveal-return',
      params: { validIids: oppHand.map(c => c.iid), concealed: true, label,
                titleOverride: `${label}：選擇要查看並放回牌庫的對手手牌（不看正面）` },
    });
  };
}
regR('meowth-thievery-reveal-return', (state, aIdx, iids, _params, pool) => {
  if (iids.length === 0) return state;
  const dIdx = (1 - aIdx) as 0 | 1;
  const label = (typeof (_params as { label?: unknown })?.label === 'string'
    ? (_params as { label: string }).label : '占為己有');
  const picked = state.players[dIdx].hand.filter(c => iids.includes(c.iid));
  if (picked.length === 0) return state;
  const pids = new Set(picked.map(c => c.iid));
  // 卡面「查看那些卡的正面」→ 公開揭示卡名
  let s = addLog(state, `${label}：查看到 ${joinCardNames(picked, pool)}，放回對手牌庫並重洗`, aIdx);
  s = updatePlayer(s, dIdx, p => ({
    ...p,
    hand: p.hand.filter(c => !pids.has(c.iid)),
    deck: shuffle([...p.deck, ...picked]),
  }));
  return s;
});

export function oppDiscardChosenConcealedPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const oppHand = state.players[dIdx].hand;
    if (oppHand.length === 0) return addLog(state, `${label}：對手手牌為空`, aIdx);
    const pick = Math.min(n, oppHand.length);
    if (pick <= 0) return state;
    const st = addLog(state, `${label}：在不看正面的情況下，從對手手牌（${oppHand.length} 張）選 ${pick} 張丟棄`, aIdx);
    return withPending(st, {
      type: 'hand-discard',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: pick, maxCount: pick,
      effectKey: 'sunny-eevee-mental-out',
      params: {
        validIids: oppHand.map(c => c.iid),
        concealed: true,  // v3.9998：UI 端讀此 flag → 卡背顯示，不揭示卡名/圖
        label,
        titleOverride: `${label}：選擇要丟棄的對手手牌（不看正面）`,
      },
    });
  };
}
regPost('太陽伊布ex|精神出局', oppDiscardChosenConcealedPost(1, '精神出局'));
regR('sunny-eevee-mental-out', (state, aIdx, iids, _params, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const label = (typeof (_params as { label?: unknown })?.label === 'string'
    ? (_params as { label: string }).label : '精神出局');
  const targets = state.players[dIdx].hand.filter(c => iids.includes(c.iid));
  if (targets.length === 0) return state;
  const tids = new Set(targets.map(c => c.iid));
  let st = updatePlayer(state, dIdx, p => ({
    ...p,
    hand: p.hand.filter(c => !tids.has(c.iid)),
    discard: [...p.discard, ...targets],
  }));
  // v5.603：丟到棄牌區後本就是公開資訊 → 用中央 joinCardNames 在雙方對戰紀錄揭示被丟棄的卡名
  st = addLog(st, `${label}：丟棄了對手的 ${joinCardNames(targets, pool)}`, aIdx);
  return st;
});
// ⚠ 其餘同措辭卡（功夫鼬／滑滑小子／酷豹／班基拉斯ex／南瓜怪人ex／禿鷹娜ex／火箭隊的鈴鐺響／
//   超級頭巾混混ex／巨牙鯊｜咬棄 等）目前仍用隨機，是既有 bug，待 Wilson 裁定後一次收斂。
//   （原本此處註解寫「卡面寫『隨機』」與 static/cards 卡面不符，已更正。）


// 巨牙鯊｜咬棄 — 擲 3 次硬幣，丟對手正面數量的手牌（不看正面）
regPost('巨牙鯊|咬棄', (state, aIdx, pool) => {
  // v6.065：卡面「在不看手牌正面的情況下，**選擇**與正面出現的次數相同數量的對手的手牌」
  //   → 先擲幣定出張數，再由玩家盲選那麼多張（不是隨機）。0 個正面時不開 picker。
  const r = flipCoinsWithLog(state, 3, '咬棄', aIdx);
  if (r.heads === 0) return addLog(r.state, '咬棄：0 個正面 → 不丟棄', aIdx);
  return oppDiscardChosenConcealedPost(r.heads, '咬棄')(r.state, aIdx, pool);
});

// 鐵螯龍蝦｜喀嚓喀嚓 — 擲 2 次硬幣，對手牌庫上方正面數的牌丟棄
regPost('鐵螯龍蝦|喀嚓喀嚓', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const r = flipCoinsWithLog(state, 2, '喀嚓喀嚓', aIdx);
  const _kTake = Math.min(r.heads, r.state.players[dIdx].deck.length);
  const _kDiscarded = r.state.players[dIdx].deck.slice(0, _kTake);
  const s = addLog(r.state, `喀嚓喀嚓：${r.heads} 次正面 → 丟棄對手牌庫上方 ${_kTake} 張：${joinCardNames(_kDiscarded, pool)}`, aIdx);
  return updatePlayer(s, dIdx, p => {
    const take = Math.min(r.heads, p.deck.length);
    if (take === 0) return p;
    const discarded = p.deck.slice(0, take);
    return { ...p, deck: p.deck.slice(take), discard: [...p.discard, ...discarded] };
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38l v1.62 H 標第 7 波 — debuff-target 大批次（40+ 張）
// 機制:
//   (a) 對手下回合無法撤退（cantRetreatNextTurn；engine v1.62 加 RETREAT 檢查 + END_TURN 清除）
//   (b) 自己下回合無法使用招式（既有 selfCantAttackNextPost）
//   (c) 對手下回合無法使用招式（既有 defCantAttackNextPost）
//   (d) 上個對手回合被取走獎賞則傷害 +N（既有 oppPrizesAtMyLastTurnEnd 快照）
//   複合招式（中毒+不撤退、灼傷+不撤退、擲硬幣+自不攻）用 inline 組合
//
// 已知延後（不再列為簡化；待引擎 infra 後逐項升級為完整實裝）：
//   - 「指定招式名無法使用」（如「閃焰強襲」）統一視為「全部招式無法使用」
//   - 「無法從手牌使出能量/物品/支援者」機制延後（含晶光花、電蜘蛛ex、含羞苞、吼叫尾ex、青銅鐘）
//   - 「自己所有寶可夢下回合都無法攻擊」（電擊魔獸｜雷電在地）延後（需 player-level flag）
//   - 「僅基礎寶可夢/進化寶可夢無法攻擊」（帕底亞肯泰羅、鐵包袱）延後（需 pokemon-filter flag）
//   - 「本次自願 +100 點並下回合不攻擊」（大王銅象｜鼻之金勾臂）延後（需 optional-choice UI）
//   （v1.62 已修：懶人獺｜悠哉用 cantRetreatPendingSelf 完整實裝；v2.160 清過期註解。）
// ══════════════════════════════════════════════════════════════════════════════

// ── 輔助：對手戰鬥寶可夢下回合無法撤退（cantRetreatNextTurn）────────────────
export function defCantRetreatNextPost(label = ''): AttackPostFn {
  // v5.802：export + 可選 label，收斂卡檔 5 份本地同名版(其中 4 份漏免疫 gate=bug)。
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const _pre = label ? `${label}：` : '';
    // v5.333：免疫招式效果的 active 不受「無法撤退」（C-17 per-target guard）
    if (state.players[dIdx].active) {
      const _gr = canApplyEffectToTarget(state, aIdx, state.players[dIdx].active!, pool.get(state.players[dIdx].active!.cardId), 'attack-effect', pool);
      if (_gr.blocked) return addLog(state, `${_pre || '無法撤退效果：'}${_gr.reason}`, aIdx);
    }
    const players = [...state.players] as [PlayerState, PlayerState];
    const def = { ...players[dIdx] };
    if (def.active) def.active = { ...def.active, cantRetreatNextTurn: true };
    players[dIdx] = def;
    return addLog({ ...state, players }, `${_pre}對手下回合無法撤退`, aIdx);
  };
}

// ── A. 對手受招後下回合無法撤退（14 張）────────────────────────────────────
regPost('羅絲雷朵|束縛', defCantRetreatNextPost());
regPost('小鋸鱷|咬緊', defCantRetreatNextPost());
regPost('三海地鼠ex|麻痺控制', defCantRetreatNextPost());
regPost('厄鬼椪 水井面具ex|啜泣', defCantRetreatNextPost());
regPost('勒克貓|咬緊', defCantRetreatNextPost());
regPost('大狼犬|窮追不捨', defCantRetreatNextPost());
regPost('狃拉|逼近', defCantRetreatNextPost());
regPost('黑夜魔靈|影子束縛', defCantRetreatNextPost());
regPost('觸手百合|束縛', defCantRetreatNextPost());
regPost('拖拖蚓ex|岩石封鎖', defCantRetreatNextPost());
regPost('磨牙彩皮魚|咬緊', defCantRetreatNextPost());
regPost('噬沙堡爺ex|流沙地獄', defCantRetreatNextPost());

// 爆焰龜獸｜火焰陣 — 灼傷 + 對手下回合無法撤退
regPost('爆焰龜獸|火焰陣', (state, aIdx, pool) => {
  const s1 = statusPost('burned')(state, aIdx, pool);
  return defCantRetreatNextPost()(s1, aIdx, pool);
});

// 車輪毬｜毒陣 — 中毒 + 對手下回合無法撤退
regPost('車輪毬|毒陣', (state, aIdx, pool) => {
  const s1 = statusPost('poisoned')(state, aIdx, pool);
  return defCantRetreatNextPost()(s1, aIdx, pool);
});

// 桃歹郎｜猛毒連鎖 — 中毒 + 對手下回合無法撤退（非 ex 版本）
regPost('桃歹郎|猛毒連鎖', (state, aIdx, pool) => {
  const s1 = statusPost('poisoned')(state, aIdx, pool);
  return defCantRetreatNextPost()(s1, aIdx, pool);
});

// ── B. 自己下回合無法使用招式（指定招式名統一視為全招式）────────────────
regPost('炎熱喵|閃焰強襲', selfBlockSpecificAttackNextPost('閃焰強襲'));  // v5.730 卡面「無法使用『閃焰強襲』」=特定擋(炎熱喵另有咬住),原全擋誤鎖
regPost('咕咕鴿|噴射之翼', selfCantAttackNextPost());
regPost('高傲雉雞|潛力', selfCantAttackNextPost());
regPost('鐵螯龍蝦|暴亂之錘', selfCantAttackNextPost());
regPost('月月熊 赫月 ex|血月', selfCantAttackNextPost());
regPost('月月熊 赫月ex|血月', selfCantAttackNextPost());  // 兼容去空格寫法
regPost('波普海豚|水流斬', selfCantAttackNextPost());
regPost('海豚俠ex|終極衝擊', selfCantAttackNextPost());
regPost('吉利蛋|潛力', selfCantAttackNextPost());
regPost('大嘴蝠|漆黑利刃', selfCantAttackNextPost());
regPost('願增猿ex|惡劣頭擊', selfCantAttackNextPost());
regPost('閃焰王牌ex|閃焰強襲', selfBlockSpecificAttackNextPost('閃焰強襲'));  // v5.730 特定擋(另有石榴石截擊)
regPost('好勝毛蟹|揮大拳', selfCantAttackNextPost());
regPost('電燈怪|閃電伏特', selfCantAttackNextPost());
regPost('鋁鋼橋龍|鐵之引爆', selfCantAttackNextPost());
regPost('爆炸頭水牛|潛力', selfCantAttackNextPost());
regPost('蒼炎刃鬼|黑煙斬', selfCantAttackNextPost());
regPost('自爆磁怪|電磁炮', selfBlockSpecificAttackNextPost('電磁炮'));  // v5.730 特定擋(另有衝天電光/閃光伏特)
regPost('火伊布ex|紅玉髓', selfCantAttackNextPost());
regPost('鐵毒蛾|高熱光線', selfCantAttackNextPost());
regPost('水伊布ex|海藍寶石', selfCantAttackNextPost());
regPost('雷伊布ex|棕碧璽', selfCantAttackNextPost());
regPost('鐵武者ex|鐳射利刃', selfCantAttackNextPost());
regPost('沙鐵皮ex|大地扣殺', selfCantAttackNextPost());
regPost('月亮伊布|漆黑利刃', selfCantAttackNextPost());
regPost('猛惡菇|暴亂之錘', selfCantAttackNextPost());
regPost('雙劍鞘|猛擊在地', selfBlockSpecificAttackNextPost('猛擊在地'));  // v5.730 特定擋(另有劍武備)

// 朝北鼻｜力量猛攻 — 擲 1 次硬幣反面，自己下回合無法使用招式（60 dmg baseline）
regPost('朝北鼻|力量猛攻', (state, aIdx, pool) => {
  const r = flipCoinsWithLog(state, 1, '力量猛攻', aIdx);
  if (r.heads) return r.state;  // 正面：無附加效果
  const s = addLog(r.state, `力量猛攻：反面 → 自己下個回合無法使用招式`, aIdx);
  return selfCantAttackNextPost()(s, aIdx, pool);
});

// ── C. 對手受招後下回合無法使用招式 ─────────────────────────────────────────
regPost('豐蜜龍|甜蜜熔化', defCantAttackNextPost());

// ── D. 上個對手回合被取走獎賞則傷害 +N（revenge-dmg-plus）───────────────────
// 卡面共通條件：「在上個對手的回合，若自己的寶可夢**因招式的傷害**而【昏厥】了，則增加N點傷害」
// v2.246 修：精確 KO cause tracking — 只算「招式 KO」（attackKOdMe），
//   排除：對手主動特性 KO（如咒詛炸彈/腎上腺腦力）+ checkup KO + 自 KO
/**
 * ⭐ v6.342 中央收斂：「在上個對手的回合，若自己的寶可夢**因招式的傷害**而【昏厥】了，
 *   則增加 N 點傷害。」使用者：鐵斑葉｜復仇刀鋒(100+60)、普隆隆姆｜捲土重來(30+90)、
 *   月亮伊布｜報仇(30+100)。
 * ⚠ 讀的是既有欄位 `oppDamageKOdMeInLastOppTurn`（Rule 38：不得新增第二個記錄機制）——
 *   它只計「招式**傷害**KO」，排除效果昏厥（咒詛炸彈等，_faintByEffect）／checkup KO／自 KO。
 *   ⭐v6.577 起古玉魚｜嫉妒業火（卡面同一句）也走這裡。
 * ⚠ `oppAttackKOdMeInLastOppTurn`（含效果 KO）是給「被招式昏厥」不限傷害的卡用（不公印章等），
 *   兩者**不可互換**（scripts/test-revenge-damage-vs-effect-ko.mjs 在守）。
 */
export function revengeDamageKOPre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const attackKO = state.oppDamageKOdMeInLastOppTurn?.[aIdx] ?? 0;
    const tookPrize = attackKO > 0;
    const add = tookPrize ? bonus : 0;
    const s = tookPrize
      ? addLog(state, `${label}：上個對手的回合自己有寶可夢因招式的傷害昏厥 → +${bonus} 傷害`, aIdx)
      : state;
    return { state: s, damage: base + add };
  };
}
// 鐵斑葉｜復仇刀鋒 100+60
regPre('鐵斑葉|復仇刀鋒', revengeDamageKOPre(100, 60, '復仇刀鋒'));
// 普隆隆姆｜捲土重來 30+90
regPre('普隆隆姆|捲土重來', revengeDamageKOPre(30, 90, '捲土重來'));
// 古玉魚｜嫉妒業火 50+90
// ⭐v6.577（站長 2026-10-16 裁定「要修」）：卡面（static/cards 12337）是「在上個對手的回合，若自己的寶可夢**因招式的傷害**而【昏厥】了，
//   則增加90點傷害。」——與復仇刀鋒／捲土重來／報仇**同一句** ⇒ 改走同一個中央 revengeDamageKOPre（只算招式傷害昏厥）。
//   舊寫法讀 oppAttackKOdMeInLastOppTurn（含招式**效果**昏厥），舊註解說「措辭不同」是誤讀卡面。
regPre('古玉魚|嫉妒業火', revengeDamageKOPre(50, 90, '嫉妒業火'));

// ── E. 懶人獺｜悠哉 — heal 60 + 自己下回合不能撤退（cantRetreatPendingSelf）──
regPost('懶人獺|悠哉', (state, aIdx) => {
  const players = [...state.players] as [PlayerState, PlayerState];
  const att = { ...players[aIdx] };
  if (att.active) {
    const newDmg = Math.max(0, att.active.damage - 60);
    att.active = { ...att.active, damage: newDmg, cantRetreatPendingSelf: true };
  }
  players[aIdx] = att;
  return addLog({ ...state, players }, `悠哉：恢復 60 HP，下個自己的回合無法撤退`, aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38m v1.63 H 標第 8 波 — coin-heads-multiply 批次（24 張）
// 擲 N 次硬幣，正面出現次數 × k 點傷害。
// ══════════════════════════════════════════════════════════════════════════════

export function coinHeadsMultiplyPre(flips: number, perHead: number, attackName: string): AttackPreFn {
  return (state, aIdx, _pool, action) => {
    // v5.257：forward action._retryInjectedFlips
    const injected = (action as { _retryInjectedFlips?: string[] } | undefined)?._retryInjectedFlips;
    const r = flipCoinsWithLog(state, flips, attackName, aIdx, injected);
    const dmg = r.heads * perHead;
    // v5.786：存正面數供 regPost 讀（甜甜你「全反面→混亂」等依擲幣結果施加狀態，
    //   原本 POST 讀不到此 helper 的擲幣結果→脫鉤。比照雙重冰凍/鱗粉颶風的 _lastCoinHeads 模式。）
    const s = addLog({ ...r.state, _lastCoinHeads: r.heads }, `${attackName}：${r.heads}/${flips} 次正面 → ${r.heads}×${perHead} = ${dmg} 傷害`, aIdx);
    return { state: s, damage: dmg };
  };
}

regPre('木棉球|三重旋轉', coinHeadsMultiplyPre(3, 10, '三重旋轉'));
regPre('海豚俠|二連擊', coinHeadsMultiplyPre(2, 90, '二連擊'));
regPre('雙卵細胞球|雙重戲法', coinHeadsMultiplyPre(2, 30, '雙重戲法'));
regPre('長鼻葉|連出巴掌', coinHeadsMultiplyPre(3, 30, '連出巴掌'));
regPre('蘑蘑菇|二連頭錘', coinHeadsMultiplyPre(2, 10, '二連頭錘'));
regPre('佛烈托斯|尖刺加農炮', coinHeadsMultiplyPre(3, 30, '尖刺加農炮'));
regPre('大舌舔|舔舔颶風', coinHeadsMultiplyPre(4, 70, '舔舔颶風'));
// v6.329 超級米立龍ex（M-P 210/M-P，J 標）——卡面：「擲3次硬幣，造成正面出現的次數×150點傷害。」
//   ⚠ 這張卡的 id（19625）從 v6.093 起被本站拿去當「傳說的山頂」右半，所以一直收不進卡庫；
//     v6.328 把右半改號成 19622-1、v6.329 才把 id 還給官方這張卡。
//   ⭐「超級進化寶可夢【ex】」不必另外登錄：中央述詞 isMegaExCard 判「subtype==='ex' 且卡名以『超級』開頭」
//     ⇒ 被擊倒時對手取得 3 張獎賞卡、玳蘿／飯匙蛇｜激動力量 等既有機制自動涵蓋。
regPre('超級米立龍ex|三貫頭擊', coinHeadsMultiplyPre(3, 150, '三貫頭擊'));
regPre('向日種子|種子機關槍', coinHeadsMultiplyPre(4, 10, '種子機關槍'));
regPre('蚊香蝌蚪|擺尾拍打', coinHeadsMultiplyPre(2, 20, '擺尾拍打'));
regPre('蚊香君|連環巴掌', coinHeadsMultiplyPre(2, 30, '連環巴掌'));
regPre('穿山鼠|雙重抓', coinHeadsMultiplyPre(2, 20, '雙重抓'));
regPre('索羅亞|雙重抓', coinHeadsMultiplyPre(2, 20, '雙重抓'));
regPre('喵喵|亂抓', coinHeadsMultiplyPre(3, 20, '亂抓'));
regPre('貓老大|亂抓', coinHeadsMultiplyPre(3, 50, '亂抓'));
regPre('幼棉棉|雙重旋轉', coinHeadsMultiplyPre(2, 10, '雙重旋轉'));
regPre('燈籠魚|雙重伏特', coinHeadsMultiplyPre(2, 20, '雙重伏特'));
regPre('咕咕|三次撞', coinHeadsMultiplyPre(3, 10, '三次撞'));
regPre('爆香猿|雙重粉碎', coinHeadsMultiplyPre(2, 70, '雙重粉碎'));
regPre('猴怪|二連劈', coinHeadsMultiplyPre(2, 10, '二連劈'));
regPre('青銅鐘|雙重衝擊', coinHeadsMultiplyPre(2, 100, '雙重衝擊'));
regPre('一家鼠|連續門牙', coinHeadsMultiplyPre(4, 30, '連續門牙'));
regPre('三海地鼠|三連鞭', coinHeadsMultiplyPre(3, 70, '三連鞭'));
regPre('天然雀|三連撞', coinHeadsMultiplyPre(3, 10, '三連撞'));
regPre('袋獸|迷昏拳', coinHeadsMultiplyPre(2, 90, '迷昏拳'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38n v1.64 H 標第 9 波 — coin 混合三類（16 張）
// (A) coin-tails-fail：擲反面 → 招式失敗（damage=0）
// (B) coin-heads-immune-next：正面 → 下回合免疫（damageReduceNextHit=9999）
// (C) coin-until-tails-multiply：擲到反面為止，正面數 × k
// ══════════════════════════════════════════════════════════════════════════════

// ── (A) coin-tails-fail helper + 4 張 ─────────────────────────────────────
// v6.061：export 供 M6 批次2 卡檔復用（原為 local，行為完全未變）
export function coinTailsFailPre(base: number, attackName: string): AttackPreFn {
  return (state, aIdx, _pool, action) => {
    // v5.257：forward action._retryInjectedFlips
    const injected = (action as { _retryInjectedFlips?: string[] } | undefined)?._retryInjectedFlips;
    const r = flipCoinsWithLog(state, 1, attackName, aIdx, injected);
    if (!r.heads) {
      return { state: addLog(r.state, `${attackName}：反面 → 招式失敗`, aIdx), damage: 0 };
    }
    return { state: addLog(r.state, `${attackName}：正面 → ${base} 傷害`, aIdx), damage: base };
  };
}
regPre('單卵細胞球|偷襲', coinTailsFailPre(30, '偷襲'));
regPre('斯魔茶|偷襲', coinTailsFailPre(30, '偷襲'));
regPre('搬運小匠|全力拳', coinTailsFailPre(40, '全力拳'));
regPre('阿羅拉 地鼠|偷襲', coinTailsFailPre(30, '偷襲'));

// ── 飛翔型：擲 1 硬幣 — 反面→招式失敗(0傷,不設免疫)；正面→base傷害 + 下個對手回合
//   自身免疫招式的傷害與效果(immuneToAllAttackNextTurn)。卡面「擲1次硬幣」=單次擲幣同時
//   決定成敗與免疫，禁分兩次擲(否則違反卡面且重試徽章會雙觸發)。retry-badge-aware：
//   flipCoinsWithLog 自動 consume state._retryInjectedFlipsQueue。
//   收斂：原 咕咕鴿|飛翔 被誤丟進 COIN_IMMUNE 表(damage 寫死0+無反面失敗)→正面0傷 bug；
//   喇叭啄鳥|飛翔 原 m5_preview 亂碼雙註冊。兩張統一走此 helper。
function coinFlyPre(base: number, attackName: string): AttackPreFn {
  return (state, aIdx, _pool, action) => {
    const injected = (action as { _retryInjectedFlips?: string[] } | undefined)?._retryInjectedFlips;
    const r = flipCoinsWithLog(state, 1, attackName, aIdx, injected);
    if (!r.heads) {
      return { state: addLog(r.state, `${attackName}：反面 → 招式失敗`, aIdx), damage: 0 };
    }
    const s = updatePlayer(
      addLog(r.state, `${attackName}：正面 → ${base} 傷害 + 下個對手回合免疫招式傷害與效果`, aIdx),
      aIdx,
      p => (p.active ? { ...p, active: { ...p.active, immuneToAllAttackNextTurn: true } } : p),
    );
    return { state: s, damage: base };
  };
}
regPre('喇叭啄鳥|飛翔', coinFlyPre(30, '飛翔'));
regPre('咕咕鴿|飛翔', coinFlyPre(40, '飛翔'));

// ── (B) coin-heads-immune-next helper + 7 張 ──────────────────────────────
// 擲 1 次硬幣若正面，則在下個對手的回合，這隻寶可夢不會受到招式的傷害。
// 實作：damageReduceNextHit = 9999 → 招式傷害降到 0（卡面範圍即「招式傷害」，
// 不擋招式附加效果如異常狀態/放指示物，與卡面語意完全一致）。
export function coinHeadsSelfImmuneNextPost(attackName: string, immuneKind: 'all' | 'damage' = 'all'): AttackPostFn {
  return (state, aIdx, _pool) => {
    const r = flipCoinsWithLog(state, 1, attackName, aIdx);
    if (!r.heads) return addLog(r.state, `${attackName}：反面 → 無追加效果`, aIdx);
    const players = [...r.state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    // v5.441：改用「下個對手回合」回合範圍旗標 — 原 damageReduceNextHit:9999 是「下次被打」消費型，
    //   對手不攻擊就永久殘留(玩家回報效果保留到下下回合)。傷害+效果=immuneToAllAttackNextTurn、
    //   只免傷害(鐵壁/棉花之翼)=immuneToAttackDamageNextTurn(效果照常)。
    if (att.active) {
      att.active = immuneKind === 'all'
        ? { ...att.active, immuneToAllAttackNextTurn: true }
        : { ...att.active, immuneToAttackDamageNextTurn: true };
    }
    players[aIdx] = att;
    const txt = immuneKind === 'all' ? '下個對手回合免疫招式傷害與效果' : '下個對手回合免疫招式傷害';
    return addLog({ ...r.state, players }, `${attackName}：正面 → ${txt}`, aIdx);
  };
}
regPost('泥偶小人|鐵壁', coinHeadsSelfImmuneNextPost('鐵壁', 'damage'));
regPost('泥偶巨人|鐵壁', coinHeadsSelfImmuneNextPost('鐵壁', 'damage'));
regPost('土龍弟弟|挖洞', coinHeadsSelfImmuneNextPost('挖洞'));
regPost('電電蟲|躍起閃避', coinHeadsSelfImmuneNextPost('躍起閃避'));
regPost('東施喵|喵打滾', coinHeadsSelfImmuneNextPost('喵打滾'));
regPost('飄飄雛|躍起閃避', coinHeadsSelfImmuneNextPost('躍起閃避'));
regPost('七夕青鳥|棉花之翼', coinHeadsSelfImmuneNextPost('棉花之翼', 'damage'));
// ⭐v6.346 M6a 批次6 —— 卡面與上面 7 張逐字相同：
//   「擲1次硬幣若為正面，則在下個對手的回合，這隻寶可夢不會受到招式的傷害與效果的影響。」
//   ⇒ 同一支 local helper，immuneKind 用預設 'all'（傷害**與效果**全免 = immuneToAllAttackNextTurn）；
//     **不是** 'damage'（那是 鐵壁／棉花之翼「不會受到招式的傷害」的措辭，效果照常）。
//   ⚠ 反面時整個效果不發動（連減傷都沒有）。
// M6a 010/103 呆呆獸｜藏入井裡 [C] dmg=''
regPost('呆呆獸|藏入井裡', coinHeadsSelfImmuneNextPost('藏入井裡'));
// M6a 038/103 皮卡丘｜高速移動 [C] 10 —— 10 點傷害由引擎讀卡面，不寫 regPre
regPost('皮卡丘|高速移動', coinHeadsSelfImmuneNextPost('高速移動'));

// ── (C) coin-until-tails-multiply helper + 5 張 ───────────────────────────
// v2.252：改為每次擲幣寫 1 行 log（格式「第 N 次擲硬幣 — 正面/反面」），
//   UI parser（+page.svelte）逐個 enqueue 到 coinFlipQueue 排隊播放動畫，
//   玩家能看到每次擲幣的結果（不再合併成 1 次動畫且 heads=0 顯示錯面的 bug）。
// ⚠️ v5.787：注意參數順序為 (perHead, base)！v2620_i_wave12_misc5.ts 另有同名 local helper
//   簽名為 (base, perHead)（順序相反）。兩者公式皆 base+heads×perHead，但填參務必對照所在檔。
//   守衛：scripts/test-coin-until-tails-formula.mjs 以卡面印刷傷害驗全部 flip-until-tails 招式。
// ⭐v6.672 export：M7 六尾｜連續舞步（m7_wave1.ts）共用同一支，不另抄一份。
export function coinUntilTailsMultiplyPre(perHead: number, base: number, attackName: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    // v6.234：收斂到中央 flipCoinsUntilTails。**沿用原本的 20 次安全上限**，行為完全不變。
    // （逐次走 flipCoinsWithLog → 設 coinFlippedThisAttack（重試徽章）+ consume retry queue）
    const rf = flipCoinsUntilTails(state, aIdx, attackName, 20);
    let s = rf.state;
    const heads = rf.heads;
    const dmg = base + heads * perHead;
    s = addLog(s, `${attackName}：${heads} 次正面 → 基礎 ${base} + ${heads}×${perHead} = ${dmg} 傷害`, aIdx);
    return { state: s, damage: dmg };
  };
}
regPre('瑪力露|滾球', coinUntilTailsMultiplyPre(10, 0, '滾球'));
regPre('土狼犬|連續舞步', coinUntilTailsMultiplyPre(10, 0, '連續舞步'));
regPre('普隆隆姆|奔進', coinUntilTailsMultiplyPre(100, 0, '奔進'));
regPre('燈罩夜菇|螺旋衝刺', coinUntilTailsMultiplyPre(30, 60, '螺旋衝刺'));
regPre('索財靈|連續擲幣', coinUntilTailsMultiplyPre(20, 0, '連續擲幣'));
// v6.341 M6a 033/103 皮卡丘｜鐵尾 20×：擲硬幣直到出現反面，造成正面出現的次數×20點傷害。
regPre('皮卡丘|鐵尾', coinUntilTailsMultiplyPre(20, 0, '鐵尾'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38o v1.65 H 標第 10 波 — self-heal 招式（22 張）
// 招式造成傷害後，將自己（戰鬥寶可夢）恢復 N HP。
// ══════════════════════════════════════════════════════════════════════════════

// v6.062 中央收斂：原為 v2400 卡檔 local（單招 recharge：只鎖該招名，不鎖整隻）。
//   ⚠ 與 selfCantAttackNextPost（cantAttackPending＝鎖全部招式）是不同機制，別混用。
export function rechargePost(attackName: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    return updatePlayer(state, aIdx, p => ({
      ...p,
      active: p.active ? {
        ...p.active,
        blockedAttackNamesNextTurn: [...(p.active.blockedAttackNamesNextTurn ?? []), attackName],
      } : null,
    }));
  };
}

export function selfHealPost(amount: number, attackName: string): AttackPostFn {
  return (state, aIdx) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (!att.active) return state;
    const before = att.active.damage;
    const healed = Math.min(before, amount);
    if (healed === 0) return state;
    att.active = { ...att.active, damage: before - healed };
    players[aIdx] = att;
    return addLog({ ...state, players }, `${attackName}：恢復 ${healed} HP`, aIdx);
  };
}

regPost('土台龜ex|叢林之錘', selfHealPost(50, '叢林之錘'));
regPost('萌虻|小吸取', selfHealPost(10, '小吸取'));
regPost('波盪水|極光增輝', selfHealPost(20, '極光增輝'));
regPost('向日花怪|超級吸取', selfHealPost(30, '超級吸取'));
regPost('小木靈|寄生種子', selfHealPost(20, '寄生種子'));
regPost('墨海馬|紋絲不動', selfHealPost(30, '紋絲不動'));
regPost('尖牙籠|偷食', selfHealPost(40, '偷食'));
regPost('瑪沙那|冥想', selfHealPost(20, '冥想'));
regPost('薩戮德|綠葉吸取', selfHealPost(20, '綠葉吸取'));
regPost('走鯨|吸取鰭', selfHealPost(20, '吸取鰭'));
regPost('超能豔鴕|螺旋吸取', selfHealPost(30, '螺旋吸取'));
regPost('蛋蛋|吸取', selfHealPost(10, '吸取'));
regPost('波克基古|吸取之吻', selfHealPost(30, '吸取之吻'));
regPost('水伊布|螺旋吸取', selfHealPost(30, '螺旋吸取'));
regPost('蒼炎刃鬼|生命之紗', selfHealPost(30, '生命之紗'));
regPost('新葉喵ex|魔法葉', selfHealPost(30, '魔法葉'));
regPost('陸地水母|超級吸取', selfHealPost(30, '超級吸取'));

// ── 對自己所有寶可夢（含戰鬥+備戰）各恢復 N HP ─────────────────────────────
function healAllOwnPost(amount: number, benchOnly: boolean, attackName: string): AttackPostFn {
  return (state, aIdx) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const p = { ...players[aIdx] };
    let totalHealed = 0;
    if (!benchOnly && p.active) {
      const healed = Math.min(p.active.damage, amount);
      if (healed > 0) {
        p.active = { ...p.active, damage: p.active.damage - healed };
        totalHealed += healed;
      }
    }
    p.bench = p.bench.map(c => {
      const healed = Math.min(c.damage, amount);
      if (healed > 0) { totalHealed += healed; return { ...c, damage: c.damage - healed }; }
      return c;
    });
    players[aIdx] = p;
    if (totalHealed === 0) return state;
    const target = benchOnly ? '所有備戰' : '所有自己寶可夢';
    return addLog({ ...state, players }, `${attackName}：${target}各恢復 ${amount} HP（累計 ${totalHealed}）`, aIdx);
  };
}
regPost('來悲粗茶ex|抹茶飛濺', healAllOwnPost(30, false, '抹茶飛濺'));
regPost('克雷色利亞|治癒之舞', healAllOwnPost(20, false, '治癒之舞'));
regPost('葉伊布ex|苔紋瑪瑙', healAllOwnPost(100, true, '苔紋瑪瑙'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38p v1.66 H 標第 11 波 — 條件式增傷（20+ 張）
// 均為 regPre 判斷條件，若符合則 base + bonus，否則 base。
// ══════════════════════════════════════════════════════════════════════════════

// >>> v6404-isexcard-removed
// ⭐⭐⭐v6.404：原本這裡有一支共用的 `isExCard`，被 6 個呼叫點共用 ——
//   但那 6 張卡的**卡面不是同一句**（v6.404 逐字查證 static/cards）：
//     ・謝米｜花之帷幔 ×2      →「擁有規則的寶可夢」除外   ⇒ isRulePokemon
//     ・謝米｜精刺奇襲          →「寶可夢【ex】・【V】」    ⇒ isRuleBoxExOrV
//     ・爆焰龜獸｜灼燒盡        →「寶可夢【ex】」           ⇒ isPokemonExCard
//     ・古劍豹｜上升利刃        →「寶可夢【ex】」           ⇒ isPokemonExCard
//     ・密勒頓ex｜強子電光      →「寶可夢【ex】」           ⇒ isPokemonExCard
//   v3.67 把它接成 isRulePokemon、v6.403 又整支接成 isPokemonExCard —— 兩次都是
//   「把一個共用 helper 當成只有一句卡面」。**共用 resolver 的粒度天生解不了這件事**
//   （ptcg-card-audit skill：「effectKey 白名單的粒度天生解不了共用 resolver」），
//   所以正解是把它**拆掉**，讓每個呼叫端被迫回去讀自己的卡面。
//   ⚠ 不要因為「看起來很像」就再造一支共用的 isExCard 回來。
// <<< v6404-isexcard-removed
/** 與 engine.prizesForKO 同邏輯（避開 import cycle），統一給 effects.ts 內 KO 流程用。 */
// v5.172：加 export 給 m5_preview.ts 的深淵之瞳手動 KO 模式使用
export function prizesForKOLocal(c: Card | undefined): number {
  if (!c) return 1;
  // ⭐v6.404：直呼中央述詞（原本繞 isExCard，那支已拆）。
  //   ⚠ 已知限制：官方規則裡【V】／VSTAR 被擊倒也是 2 張獎賞，但本函式與 engine.prizesForKO
  //     都只認「寶可夢【ex】」⇒ 兩份**一致地**給 1 張。V 系不在 H/I/J（標準賽不可達），
  //     日後若 V 回鍋，這兩支要一起改成「規則盒 ⇒ 2」，不可以只改一支。
  if (!isPokemonExCard(c)) return 1;
  // 超級進化寶可夢 ex（Mega ex）取 3 張獎賞（與 engine.prizesForKO 同步）
  if (isMegaExCard(c)) return 3;
  return 2;
}
function isEvolvedCard(c: Card | undefined): boolean {
  return isEvolutionCard(c);
}

// 若對手戰鬥寶可夢處於特殊狀態 → +120
regPre('波盪水ex|宣洩吼嘯', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const hasStatus = !!state.players[dIdx].active?.status;
  return { state, damage: 120 + (hasStatus ? 120 : 0) };
});

// 若對手戰鬥寶可夢為 ex/V → +N（多張）
// v6.061：export 供 M6 批次2 卡檔復用（原為 local，行為完全未變）
/**
 * ⭐v6.403：本 helper 被 12 張卡共用，而它們的**卡面不是同一句**（逐字查證 static/cards）：
 *   ・「寶可夢【ex】」      → 火焰鳥｜鬥志之翼、眷戀雲｜上升之心、皮卡丘｜鬥志雷霆、
 *                             無極汰那｜汰那爆破               ⇒ alsoV = false（預設）
 *   ・「寶可夢【ex】・【V】」→ 泥偶巨人｜鬥志之拳、舞天鵝｜鬥志之翼、電蜘蛛ex｜衝天之線、
 *                             火伊布／水伊布／雷伊布｜鬥志系列、蒼炎刃鬼｜鬥士的巨劍（G 標）
 *                                                              ⇒ alsoV = true
 * ⚠ 收斂前整支只認一種判準 ＝ 把兩句不同的卡面壓成同一句（共用 resolver 的粒度問題，
 *   見 ptcg-card-audit skill「effectKey 白名單的粒度天生解不了共用 resolver」）。
 *   H/I/J 現況兩者等價 ⇒ 本版零行為變更，但呼叫端從此被迫回去讀卡面。
 */
export function defIsExPre(base: number, bonus: number, label: string, alsoV: boolean = false): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    const card = def ? pool.get(def.cardId) : undefined;
    if (alsoV ? isRuleBoxExOrV(card) : isPokemonExCard(card)) {
      return { state: addLog(state, `${label}：對手為 ex/V → +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
// ⭐v6.403 第 4 個參數 alsoV：卡面寫「寶可夢【ex】・【V】」的傳 true，只寫「寶可夢【ex】」的不傳。
regPre('泥偶巨人|鬥志之拳', defIsExPre(120, 120, '鬥志之拳', true));
regPre('舞天鵝|鬥志之翼', defIsExPre(20, 90, '鬥志之翼', true));
regPre('電蜘蛛ex|衝天之線', defIsExPre(110, 110, '衝天之線', true));
regPre('火伊布|鬥志猛火', defIsExPre(90, 90, '鬥志猛火', true));
regPre('水伊布|鬥志潮旋', defIsExPre(90, 90, '鬥志潮旋', true));
regPre('雷伊布|鬥志雷霆', defIsExPre(90, 90, '鬥志雷霆', true));
regPre('蒼炎刃鬼|鬥士的巨劍', defIsExPre(100, 100, '鬥士的巨劍', true));
regPre('無極汰那|汰那爆破', defIsExPre(10, 80, '汰那爆破'));   // 卡面只寫「寶可夢【ex】」

// 若對手戰鬥寶可夢為進化寶可夢 → +N
// v6.061：export 供 M6 批次2 卡檔復用（原為 local，行為完全未變）
export function defIsEvolvedPre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    const card = def ? pool.get(def.cardId) : undefined;
    if (isEvolvedCard(card)) {
      return { state: addLog(state, `${label}：對手為進化寶可夢 → +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
regPre('毒骷蛙|俐落一擊', defIsEvolvedPre(90, 90, '俐落一擊'));
regPre('肯泰羅|俐落一擊', defIsEvolvedPre(50, 50, '俐落一擊'));

// 若對手戰鬥寶可夢為【1階進化】→ +90
regPre('帕底亞 肯泰羅|真氣衝撞', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  const card = def ? pool.get(def.cardId) : undefined;
  if (isStage1Card(card)) {
    return { state: addLog(state, '真氣衝撞：對手為 1 階進化 → +90', aIdx), damage: 180 };
  }
  return { state, damage: 90 };
});

// M5 與 SV5K 同名招式，卡面分別要求對手為【鋼】或【超】。借招也以選中的版本為準。
regPre('銅鏡怪|鏡面攻擊', (state, aIdx, pool, _action, sourceAttack) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  const required = /若對手的戰鬥寶可夢為【(鋼|超)】寶可夢/.exec(sourceAttack?.effect ?? '')?.[1];
  const type = required === '鋼' ? 'Metal' : required === '超' ? 'Psychic' : null;
  if (type && fieldPokemonHasType(state, dIdx, def, pool, type)) {
    return { state: addLog(state, `鏡面攻擊：對手的戰鬥寶可夢為【${required}】 → +30`, aIdx), damage: 40 };
  }
  return { state, damage: 10 };
});

// 若對手戰鬥寶可夢身上放置有傷害指示物 → +80
regPre('暴噬龜|堅硬嚼碎', defHasCountersBonusPre(80, 80, '堅硬嚼碎'));   // ⭐v6.388a 收斂

// 若對手戰鬥寶可夢【撤退】所需的能量為2個以上 → +110
regPre('烈箭鷹|氣旋競爭', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  // v5.711：用有效撤退費(含咒縛火焰/重力之玉/磁鐵鋼/浮遊/特性歸0 等修正)，不再用 base retreatCost.length。
  //   對齊 v5.690 阿利多斯線帶纏繞/鐵包袱瞬風衝激/背負上投/影繩結/幻影迷宮。卡面「撤退所需的能量」=最終值。
  const retreat = computeActiveRetreatCostFor(state, dIdx, pool);
  if (retreat >= 2) {
    return { state: addLog(state, `氣旋競爭：對手撤退 ${retreat} ≥ 2 → +110`, aIdx), damage: 220 };
  }
  return { state, damage: 110 };
});

// 若自己備戰區有【鋼】寶可夢 → +80
function selfBenchHasTypePre(base: number, bonus: number, ptype: EnergyType, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const has = state.players[aIdx].bench.some(b => fieldPokemonHasType(state, aIdx, b, pool, ptype));   // ⭐v6.702
    if (has) {
      return { state: addLog(state, `${label}：備戰區有【${ptype}】→ +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
regPre('破破舵輪|鋼鐵船錨', selfBenchHasTypePre(80, 80, 'Metal', '鋼鐵船錨'));
regPre('龍頭地鼠|鑽粉碎', selfBenchHasTypePre(60, 80, 'Metal', '鑽粉碎'));

// 若對手場上有【水】寶可夢 → +120
regPre('電擊魔獸|漏電關節', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const d = state.players[dIdx];
  const has = [d.active, ...d.bench].some(c => c && fieldPokemonHasType(state, dIdx, c, pool, 'Water'));   // ⭐v6.702
  if (has) {
    return { state: addLog(state, '漏電關節：對手場上有【水】→ +120', aIdx), damage: 160 };
  }
  return { state, damage: 40 };
});

// 若自己備戰區有名為 X 的寶可夢 → +N
function selfBenchHasNamePre(base: number, bonus: number, targetName: string, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const has = state.players[aIdx].bench.some(b => pool.get(b.cardId)?.name === targetName);
    if (has) {
      return { state: addLog(state, `${label}：備戰區有「${targetName}」→ +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
regPre('大狼犬|群起打獵', selfBenchHasNamePre(30, 90, '大狼犬', '群起打獵'));
regPre('電螢蟲|聯合攻擊', selfBenchHasNamePre(20, 60, '甜甜螢', '聯合攻擊'));

// 若對手戰鬥寶可夢身上附有寶可夢道具 → +80
regPre('大朝北鼻|進擊鐳射', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  // v3.20 多重轉接：iterate 所有道具
  if (def && getAllAttachedTools(def).length > 0) {
    return { state: addLog(state, '進擊鐳射：對手附有道具 → +80', aIdx), damage: 160 };
  }
  return { state, damage: 80 };
});

// 若自己剩餘獎賞卡張數 > 對手 → +90（獎賞反擊）
function selfPrizesMorePre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const diff = state.players[aIdx].prizes.length - state.players[dIdx].prizes.length;
    if (diff > 0) {
      return { state: addLog(state, `${label}：獎賞較多 → +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
regPre('摔角鷹人|獎賞反擊', selfPrizesMorePre(50, 90, '獎賞反擊'));
regPre('卡璞・鳴鳴|獎賞反擊', selfPrizesMorePre(90, 90, '獎賞反擊'));

// 若對手剩餘獎賞卡張數 ≤ 4 → +70
regPre('破空焰|爆燃突擊', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  if (state.players[dIdx].prizes.length <= 4) {
    return { state: addLog(state, '爆燃突擊：對手獎賞 ≤4 → +70', aIdx), damage: 170 };
  }
  return { state, damage: 100 };
});

// 若自己牌庫剩餘 ≤ 3 → +200
regPre('蟲甲聖|絕地反攻', (state, aIdx, _pool) => {
  if (state.players[aIdx].deck.length <= 3) {
    return { state: addLog(state, '絕地反攻：牌庫 ≤3 → +200', aIdx), damage: 240 };
  }
  return { state, damage: 40 };
});

// 若對手手牌 ≤ 5 → +60
regPre('師父鼬|疾風迴旋', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  if (state.players[dIdx].hand.length <= 5) {
    return { state: addLog(state, '疾風迴旋：對手手牌 ≤5 → +60', aIdx), damage: 90 };
  }
  return { state, damage: 30 };
});

// 若這隻寶可夢身上附有【X】能量卡 → +N
// v5.214 Bug 2：原 pokemonType==='Lightning' 永遠 false（能量卡 JSON pokemonType=null）。
//   改用既有 isEnergyOfType helper（含「【X】」name fallback），基本/特殊雷能量都正確識別。
/**
 * ⭐ v6.342 中央收斂：「若這隻寶可夢身上附有【X】能量卡，則增加 N 點傷害。」
 *   使用者：電蜘蛛｜麻麻羅網(50+80/雷)、萊希拉姆｜鐳射火焰(80+80/雷)、
 *          捷克羅姆｜爆烈閃電(80+80/火)。
 * ⚠ 判定**只能**走 host-aware 的 energyProvidesType —— 基本能量卡的 pokemonType 恒 null，
 *   且古舊／稜鏡等「視為該屬性」的特殊能量同樣算「附有【X】能量卡」（v5.683 結論）。
 *   自己數 energyAttached／直讀 pokemonType 都會漏。
 */
export function selfHasEnergyTypePre(base: number, bonus: number, type: EnergyType, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return { state, damage: base };
    const has = att.energyAttached.some(e => energyProvidesType(att, e, type, pool));
    if (has) {
      const tag = TYPE_TO_TAG[type] ?? `【${type}】`;
      return { state: addLog(state, `${label}：附有${tag}能量 → +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}
regPre('電蜘蛛|麻麻羅網', selfHasEnergyTypePre(50, 80, 'Lightning', '麻麻羅網'));

// 若自己場上的【惡】能量有 3 個以上 → +50
regPre('阿勃梭魯|惡棍墜落', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  // v5.683：host-aware 型別計數（火箭隊能量=2個【惡】、古舊/稜鏡(Basic)視為惡；「個」= 單位）
  let count = 0;
  for (const c of [p.active, ...p.bench]) {
    if (!c) continue;
    count += countEnergyTypeHostAware(c, 'Darkness', pool, { state, ownerIdx: aIdx });
  }
  if (count >= 3) {
    return { state: addLog(state, `惡棍墜落：【惡】能量 ${count} ≥3 → +50`, aIdx), damage: 70 };
  }
  return { state, damage: 20 };
});

// 若場上有競技場卡 → +60，並丟棄那張競技場卡
regPre('古玉魚|大地熔化', (state, aIdx, _pool) => {
  if (state.activeStadium) {
    return { state: addLog(state, '大地熔化：場上有競技場 → +60', aIdx), damage: 120 };
  }
  return { state, damage: 60 };
});
regPost('古玉魚|大地熔化', (state, aIdx, pool) => {
  // v2.244 升級：用 discardActiveStadium helper 丟回擁有者棄牌堆（不再簡化）
  if (!state.activeStadium) return state;
  const _meltStadium = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
  return addLog(discardActiveStadium(state, aIdx), `大地熔化：丟棄競技場「${_meltStadium ?? '?'}」`, aIdx);
});

// 轟鳴月ex|災厄風暴 — 卡面：「若希望，將場上的競技場卡丟棄。這個情況下，增加120點傷害。」
//   v3.26 修：原有競技場時「強制棄 + 強制 +120」，違反卡面「若希望」。
//   借殼 binary-yes-no：場上有競技場時開 yes/no picker。
ATTACK_PRE_DISCARD_CHOICE.set('轟鳴月ex|災厄風暴', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 100, damagePerEnergy: 0,
  choicePrompt: '是否將場上的競技場卡丟棄，增加 120 點傷害？',
  choiceYesLabel: '是（+120 傷害 + 棄競技場）',
  choiceNoLabel: '否（保留競技場）',
});
regPre('轟鳴月ex|災厄風暴', (state, aIdx, _pool, action) => {
  if (!state.activeStadium) {
    return { state: addLog(state, '災厄風暴：場上無競技場 → 100', aIdx), damage: 100 };
  }
  const chosenIids = action?.discardedEnergyIids;
  const choseYes = chosenIids === undefined ? true : chosenIids.length >= 1;
  if (!choseYes) {
    return { state: addLog(state, '災厄風暴：選「否」 → 100 傷害（保留競技場）', aIdx), damage: 100 };
  }
  return { state: addLog(state, '災厄風暴：選「是」 → 100+120 = 220（POST 棄競技場）', aIdx), damage: 220 };
});
regPost('轟鳴月ex|災厄風暴', (state, aIdx, _pool, action) => {
  if (!state.activeStadium) return state;
  const chosenIids = action?.discardedEnergyIids;
  const choseYes = chosenIids === undefined ? true : chosenIids.length >= 1;
  if (!choseYes) return state;
  return discardActiveStadium(state, aIdx);
});

// 眷戀雲｜愛之同感：若自己場上有與對手場上寶可夢相同屬性的寶可夢 → +120
regPre('眷戀雲|愛之同感', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const a = state.players[aIdx], d = state.players[dIdx];
  // ⭐ v6.207：卡面「若自己的**場上**有與對手的**場上**寶可夢相同屬性的寶可夢」——
  //   兩側主詞都是場上實體 ⇒ 兩側都走中央有效屬性述詞（小碎鑽在場上是【鬥】＋【超】）。
  const oppTypes = new Set<string>();
  for (const c of [d.active, ...d.bench]) {
    if (!c) continue;
    for (const t of getEffectivePokemonTypes(state, dIdx, c, pool.get(c.cardId), pool)) oppTypes.add(t);
  }
  const match = [a.active, ...a.bench].some(c => {
    if (!c) return false;
    return getEffectivePokemonTypes(state, aIdx, c, pool.get(c.cardId), pool).some(t => oppTypes.has(t));
  });
  if (match) {
    return { state: addLog(state, '愛之同感：同屬性在場 → +120', aIdx), damage: 200 };
  }
  return { state, damage: 80 };
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38q v1.67 H 標第 12 波 — other-bucket 簡單機制（8 張）
//   (a) 對手牌庫頂丟棄 N 張 — 巨炭山|山崩、雄偉牙|地盤崩壞
//   (b) 對手出場已灼傷才生效 — 焚焰蚣|焦黑吐息
//   (c) 攻擊 + 自身施加狀態 — 熔岩蟲|熾熱熔岩（既有 statusPost）
//   (d) 不計算對手身上附加效果（skipDefEffects，Session 33 已正式實作）— 故勒頓|撕裂
//   (e) 自身中毒則增傷 — 夠讚狗ex|瘋狂連鎖
//   (f) 攻擊 + 抽 N 張 — 貓頭夜鷹|鉤爪搜尋（v2.159 升級為 deck-search 玩家自選）
//   (g) 對對手任一寶可夢造成傷害 — 皮卡丘|電磁電光（10 傷害，opp-poke-choose）
//
// 補完紀錄（此段原標「已知未補完項」，經核對均已實作，v5.843 更正過時註解）：
//   - 地盤崩壞「古代支援者」+3 張：已用 ancientSupporterPlayedThisTurn 追蹤（共 4 張）
//   - 撕裂「不計算身上附加效果」：已用 skipDefEffects 實作（Session 33）
//   - 鉤爪搜尋：v2.159 已升級為 deck-search 任選最多 2 張
// ══════════════════════════════════════════════════════════════════════════════

// 巨炭山|山崩 — 150 + 對手牌庫頂 2 張丟棄
regPost('巨炭山|山崩', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[dIdx];
  const take = Math.min(2, p.deck.length);
  if (take === 0) return state;
  const discarded = p.deck.slice(0, take);
  const s = addLog(state, `山崩：丟棄對手牌庫上方 ${take} 張：${joinCardNames(discarded, pool)}`, aIdx);
  return updatePlayer(s, dIdx, pl => ({
    ...pl, deck: pl.deck.slice(take), discard: [...pl.discard, ...discarded]
  }));
});

// 雄偉牙|地盤崩壞 — 0 傷害，丟對手牌庫頂 1 張；該回合用過「古代」支援者則再 +3 張（共 4 張）
// v2.160：補實裝古代支援者條件（用 v2.160 加的 ancientSupporterPlayedThisTurn flag）
regPre('雄偉牙|地盤崩壞', (state, _aIdx, _pool) => {
  return { state, damage: 0 };
});
regPost('雄偉牙|地盤崩壞', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[dIdx];
  // 基礎丟 1 張；本回合用過「古代」支援者再 +3 張
  const ancientUsed = state.players[aIdx].ancientSupporterPlayedThisTurn ?? false;
  const targetCount = ancientUsed ? 4 : 1;
  const take = Math.min(targetCount, p.deck.length);
  if (take === 0) return state;
  const discarded = p.deck.slice(0, take);
  const s = addLog(state,
    ancientUsed
      ? `地盤崩壞：本回合已用過「古代」支援者 → 丟棄對手牌庫上方 ${take} 張（1 + 3）：${joinCardNames(discarded, pool)}`
      : `地盤崩壞：丟棄對手牌庫上方 ${take} 張：${joinCardNames(discarded, pool)}`,
    aIdx);
  return updatePlayer(s, dIdx, pl => ({
    ...pl, deck: pl.deck.slice(take), discard: [...pl.discard, ...discarded]
  }));
});

// 焚焰蚣|焦黑吐息 — 對手戰鬥寶可夢已灼傷則 180，否則招式失敗（0 傷害）
regPre('焚焰蚣|焦黑吐息', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  // v5.842：灼傷可能在 status/secondaryStatus/tertiaryStatus 任一槽(三槽制) → 用中央跨槽讀取,原只讀主格漏槽。
  if (def && hasStatusInAnySlot(def, 'burned')) {
    return { state: addLog(state, '焦黑吐息：對手灼傷 → 180 傷害', aIdx), damage: 180 };
  }
  return { state: addLog(state, '焦黑吐息：對手未灼傷 → 招式失敗', aIdx), damage: 0 };
});

// 熔岩蟲|熾熱熔岩 — 20 + 灼傷
regPost('熔岩蟲|熾熱熔岩', statusPost('burned'));

// 故勒頓|撕裂 — 130（不計算對手戰鬥寶可夢身上的附加效果，Session 33 正式實作）
regPre('故勒頓|撕裂', (state, _aIdx, _pool) => {
  return { state, damage: 130, skipDefEffects: true };
});

// 故勒頓|原生亂打 — 30×自己場上「古代」寶可夢數量
// v2.67：實裝（Leon 回報備戰的猛雷鼓沒被計入）。依據 card.tags.includes('古代')
// 計算戰鬥 + 備戰區的古代寶可夢總數。
regPre('故勒頓|原生亂打', (state, aIdx, pool) => {
  const count = countAncientOnField(state, aIdx, pool);
  const damage = 30 * count;
  const s = addLog(
    state,
    `原生亂打：場上 ${count} 隻「古代」寶可夢 → ${damage} 傷害`,
    aIdx,
  );
  // v3.03：breakdown 顯示「古代寶可夢 N×30」
  if (count > 0) {
    return {
      state: s,
      damage,
      breakdown: [{ value: damage, label: `古代寶可夢 ${count}×30` }],
    };
  }
  return { state: s, damage };
});

// 夠讚狗ex|瘋狂連鎖 — 130 + 若自身中毒則 +130
regPre('夠讚狗ex|瘋狂連鎖', (state, aIdx, _pool) => {
  const att = state.players[aIdx].active;
  // v4.4991 fix：中毒實際存 secondaryStatus，補 OR 檢查
  const isSelfPoisoned = !!att && (att.status === 'poisoned' || att.secondaryStatus === 'poisoned' || att.tertiaryStatus === 'poisoned');
  if (isSelfPoisoned) {
    // v3.03：breakdown 拆「130(基礎) + 130(自身中毒)」
    return {
      state: addLog(state, '瘋狂連鎖：自身中毒 → +130', aIdx),
      damage: 260,
      breakdown: [
        { value: 130, label: '基礎' },
        { value: 130, label: '自身中毒' },
      ],
    };
  }
  return { state, damage: 130 };
});

// 貓頭夜鷹|鉤爪搜尋 70 — v5.534 收斂至中央 registerDamageThenOptionalDeckSearchToHand
//   （效果先於傷害；原 regPost 走共用 search-to-hand-reshuffle、傷害留引擎→KO 先拿獎才搜尋）
registerDamageThenOptionalDeckSearchToHand('貓頭夜鷹|鉤爪搜尋', { damage: 70, maxCount: 2, logName: '鉤爪搜尋' });

// ══════════════════════════════════════════════════════════════════════════════
// M-P 特典卡（J 標）新增招式 — 新葉喵/魔幻假面喵ex/索羅亞克ex/伊布ex
//   (2026-07 官網卡面查證；全部復用既有中央 helper，零新 import edge)
//   vanilla（無招式效果，引擎自套 DB damage）：蒂蕾喵|劈開60、索羅亞|踩10、索羅亞|抓30
// ══════════════════════════════════════════════════════════════════════════════

// 新葉喵|嬉鬧 10+ — 擲 1 幣正面 +20（中央 coinPlusDmg，同瑪力露麗|嬉鬧等）
regPre('新葉喵|嬉鬧', coinPlusDmg(10, 20));

// 魔幻假面喵ex|魔法子彈 120 — 附加：對手「身上有傷害指示物的 1 隻備戰寶可夢」也受 120（備戰不計弱抗）。
//   走 opp-bench-choose + wave3a-snipe-bench resolver + params.validIids（限受傷備戰）；
//   含 canApplyEffectToTarget 免疫 guard（化隱/球形盾牌/太晶備戰）。無受傷備戰則附加效果無效。
//   收斂為通用 helper（「受傷備戰狙擊」是官方常見模板，未來同型卡可直接復用）。
export function snipeDamagedBenchPost(amount: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    // validIids = 對手備戰中身上有傷害指示物（damage>0）的寶可夢
    const validIids = state.players[dIdx].bench.filter(c => (c.damage ?? 0) > 0).map(c => c.iid);
    if (validIids.length === 0) {
      return addLog(state, label + '：對手沒有身上有傷害指示物的備戰寶可夢，附加效果無效', aIdx);
    }
    const s = addLog(state, label + '：選 1 隻對手身上有傷害指示物的備戰寶可夢，受到 ' + amount + ' 點傷害', aIdx);
    return withPending(s, {
      type: 'opp-bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'wave3a-snipe-bench',
      params: { amount, label, validIids },
    });
  };
}
// 主傷害 120 打戰鬥場（正常算弱點），regPost 附加受傷備戰狙擊 120
regPre('魔幻假面喵ex|魔法子彈', (s) => ({ state: s, damage: 120 }));
regPost('魔幻假面喵ex|魔法子彈', snipeDamagedBenchPost(120, '魔法子彈'));

// 索羅亞克ex|狂暴亂打 20× — 造成「自己場上寶可夢的數量」×20（場上=戰鬥場+備戰）
regPre('索羅亞克ex|狂暴亂打', ownFieldCountMultiplyPre(20, '狂暴亂打'));   // ⭐v6.388 收斂

// 索羅亞克ex|猛擊在地 210 — 下個自己回合無法使用「猛擊在地」（單鎖，同蒼響ex/飛天螳螂|猛擊在地）
regPost('索羅亞克ex|猛擊在地', selfBlockSpecificAttackNextPost('猛擊在地'));

// 伊布ex|呼喚 — 從牌庫抽 3 張（中央 drawNPost）
regPost('伊布ex|呼喚', drawNPost(3, '呼喚'));

// 伊布ex|勇氣衝刺 200 — 擲 1 幣反面則自身受 30（反傷；中央 selfHitPost）
regPost('伊布ex|勇氣衝刺', (state, aIdx, pool) => {
  const r = flipCoinsWithLog(state, 1, '勇氣衝刺', aIdx);
  let s = addLog(r.state, '勇氣衝刺：擲 1 次硬幣 → ' + (r.heads === 1 ? '正面' : '反面'), aIdx);
  if (r.heads === 0) {
    s = selfHitPost(30, '勇氣衝刺')(s, aIdx, pool);  // 反面 → 自身受 30
  }
  return s;
});

// 皮卡丘|電磁電光 — 對對手任一寶可夢（含備戰）造成 10 傷害
regPre('皮卡丘|電磁電光', (_state, _aIdx, _pool) => {
  return { state: _state, damage: 0 };
});
regPost('皮卡丘|電磁電光', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defender = state.players[dIdx];
  if (defender.bench.length === 0 && !defender.active) return state;
  // 若無備戰，直接對出場施加 10
  if (defender.bench.length === 0 && defender.active) {
    // v5.960 no-bench 也走中央 dealAttackDamageToTarget(對齊 picker 路徑):補 active 弱點/免疫/prevent-KO/受傷反擊/有效HP
    return dealAttackDamageToTarget(state, aIdx, defender.active.iid, 10, pool, { kind: 'attack-damage', label: '電磁電光' });
  }
  // 有備戰，讓玩家選擇
  let s = addLog(state, '電磁電光：選擇對手任一寶可夢造成 10 傷害', aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-10',
    params: { includeActive: true },
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38r v1.68 H 標第 13 波 — other-bucket 續（9 張）
//   (a) 攻擊 + 自回血 = 基礎傷害 — 朽木妖|終極吸取
//   (b) 丟競技場 — 洗翠 卡蒂狗|全部燒光
//   (c) 灼傷 — 洗翠 風速狗|灼燒
//   (d) 對備戰 ex/V 60 傷害 — 謝米|精刺奇襲
//   (e) 牌庫搜尋 Basic → 備戰 — 聒噪鳥|無伴奏合唱、向尾喵|呼朋引伴
//   (f) 牌庫搜尋 Pokemon → 手牌 — 啃果蟲|尋找朋友
//   (g) 攻擊後自交替 — 藍鱷|逆向噴射
//   (h) 從棄牌區各附 1 張【鬥】能量到備戰 — 重泥挽馬|泥巴庫存
// ══════════════════════════════════════════════════════════════════════════════

// 朽木妖|終極吸取 — 50 傷害 + 自回血 = 實際造成的傷害量
// v2.160：用 state.lastDealtDamage 讀引擎套用後的實際傷害（含弱抗 / 道具減傷）
// v2.236：改用 selfHealByDealtPost 共用 helper（同 pattern 也用於鐵毒蛾|吸納、火神蛾|吸血）
regPost('朽木妖|終極吸取', selfHealByDealtPost('終極吸取'));

// 洗翠 卡蒂狗|全部燒光 — 無傷害，丟棄競技場卡
regPre('洗翠 卡蒂狗|全部燒光', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('洗翠 卡蒂狗|全部燒光', (state, aIdx, pool) => {
  if (!state.activeStadium) return addLog(state, '全部燒光：場上沒有競技場', aIdx);
  // v2.244：用 discardActiveStadium helper 丟回擁有者棄牌堆
  const _burnStadium = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
  return addLog(discardActiveStadium(state, aIdx), `全部燒光：丟棄競技場「${_burnStadium ?? '?'}」`, aIdx);
});

// 洗翠 風速狗|灼燒 — 90 + 灼傷
regPost('洗翠 風速狗|灼燒', statusPost('burned'));

// 謝米|精刺奇襲 — 對備戰的 ex/V 60 傷害（不計弱抗）
regPre('謝米|精刺奇襲', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('謝米|精刺奇襲', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defender = state.players[dIdx];
  const exBench = defender.bench.filter(c => {
    const card = pool.get(c.cardId);
    // ⭐⭐⭐v6.404：卡面逐字「對手的備戰區的1隻「寶可夢【ex】・【V】」受到60點傷害。」
    //   ⇒ isRuleBoxExOrV。v6.403 誤縮成 isPokemonExCard ⇒ 對 V 系不再成立（相對 v6.402 退化）。
    return isRuleBoxExOrV(card);
  });
  if (exBench.length === 0) {
    return addLog(state, '精刺奇襲：對手備戰區沒有 ex/V 寶可夢', aIdx);
  }
  let s = addLog(state, '精刺奇襲：選對手備戰的 1 隻 ex/V 造成 60 傷害', aIdx);
  return withPending(s, {
    type: 'opp-bench-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-60-ex',
    params: { validIids: exBench.map(c => c.iid) },
  });
});
regR('snipe-60-ex', (st, actorIdx, selectedIids, _params, pool) => {
  const dIdx = (1 - actorIdx) as 0 | 1;
  const targetIid = selectedIids[0];
  if (!targetIid) return st;
  if (!st.players[dIdx].bench.some(c => c.iid === targetIid)) return st;
  // ⭐⭐v6.535（收斂）：謝米｜精刺奇襲「對手的備戰區的1隻『寶可夢【ex】・【V】』受到60點傷害。[在備戰區不計算弱點・抵抗力。]」
  //   原本自己跑中央閘＋防昏厥＋獎賞＋on-KO，漏了招致削傷、備戰減傷、傷害量門檻免疫、擲幣免傷、備戰受傷觸發、無限之影、中央 log，
  //   且 KO／非 KO 分支用擲幣前的舊 defender 重組盤面（v6.534 後續審查）⇒ 整段改走中央 dealAttackDamageToTarget（判準只留一份）。
  return dealAttackDamageToTarget(st, actorIdx, targetIid, 60, pool, { kind: 'attack-damage', label: '精刺奇襲' });
});

// 聒噪鳥|無伴奏合唱 — 從牌庫選最多 3 張 Basic 寶可夢卡放到備戰
regPre('聒噪鳥|無伴奏合唱', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('聒噪鳥|無伴奏合唱', (state, aIdx, pool) => {
  const player = state.players[aIdx];
  // v5.041：bench limit 改用 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
  const benchRoom = getOwnBenchLimit(state, aIdx, pool) - player.bench.length;
  if (benchRoom <= 0) return addLog(state, '無伴奏合唱：備戰區已滿', aIdx);
  let s = addLog(state, '無伴奏合唱：從牌庫選最多 3 張基礎寶可夢放備戰', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Basic',
    minCount: 0, maxCount: Math.min(3, benchRoom),
    effectKey: 'bench-basic-from-deck',
  });
});

// 向尾喵|呼朋引伴 — 從牌庫選 1 張基礎寶可夢放備戰
regPre('向尾喵|呼朋引伴', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('向尾喵|呼朋引伴', (state, aIdx, pool) => {
  const player = state.players[aIdx];
  // v5.041：bench limit 改 getBenchLimit (5→8)
  if (player.bench.length >= getOwnBenchLimit(state, aIdx, pool)) return addLog(state, '呼朋引伴：備戰區已滿', aIdx);
  let s = addLog(state, '呼朋引伴：從牌庫選 1 張基礎寶可夢放備戰', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Basic',
    minCount: 0, maxCount: 1,
    effectKey: 'bench-basic-from-deck',
  });
});

// 啃果蟲|尋找朋友 — 從牌庫選 1 張寶可夢加手牌
regPre('啃果蟲|尋找朋友', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('啃果蟲|尋找朋友', (state, aIdx, _pool) => {
  let s = addLog(state, '尋找朋友：從牌庫選 1 張寶可夢加手牌', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Pokemon',
    minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',
  });
});

// v2.216 土龍弟弟|尋找朋友（SVM 12165）— 同名招式但卡名不同
// 卡面：「從自己的牌庫選擇 1 張寶可夢卡，在給對手看過後加入手牌。並且重洗牌庫。」
// 由 audit-all-preset-effects.mjs 偵測出 — 阿響的火爆獸 preset 用此卡。
regPre('土龍弟弟|尋找朋友', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('土龍弟弟|尋找朋友', (state, aIdx, _pool) => {
  let s = addLog(state, '尋找朋友：從牌庫選 1 張寶可夢加手牌', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Pokemon',
    minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',
  });
});

// 藍鱷|逆向噴射 — 30 傷害 + 自己戰鬥寶可夢與備戰寶可夢互換
regPost('藍鱷|逆向噴射', (state, aIdx, _pool) => {
  const player = state.players[aIdx];
  if (!player.active || player.bench.length === 0) {
    return addLog(state, '逆向噴射：沒有可交替的備戰寶可夢', aIdx);
  }
  let s = addLog(state, '逆向噴射：選擇換入的備戰寶可夢', aIdx);
  return withPending(s, {
    type: 'bench-choose',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'do-switch',
  });
});

// 重泥挽馬|泥巴庫存 — 從棄牌區給所有備戰各附 1 張基本【鬥】能量
regPre('重泥挽馬|泥巴庫存', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('重泥挽馬|泥巴庫存', (state, aIdx, pool) => {
  const player = state.players[aIdx];
  const benchLen = player.bench.length;
  if (benchLen === 0) return addLog(state, '泥巴庫存：沒有備戰寶可夢', aIdx);
  // 從棄牌區取出最多 benchLen 張「基本【鬥】能量」
  // v2.242 釐清（不再簡化）：filter 限定 subtype==='Basic' 且 (name 含「鬥」或 pokemonType==='Fighting')，
  //   排除「硬岩【鬥】」等特殊能量；候選同型 → 自動取前 N 張與卡面「各 1 張」等效。
  const fightingInDiscard: number[] = [];
  for (let i = 0; i < player.discard.length && fightingInDiscard.length < benchLen; i++) {
    const c = player.discard[i];
    const card = pool.get(c.cardId);
    if (card?.supertype === 'Energy' && card.subtype === 'Basic' && (card.name.includes('鬥') || card.pokemonType === 'Fighting')) {
      fightingInDiscard.push(i);
    }
  }
  if (fightingInDiscard.length === 0) {
    return addLog(state, '泥巴庫存：棄牌區沒有基本【鬥】能量', aIdx);
  }
  const benchNames = player.bench.map(c => pool.get(c.cardId)?.name ?? '?');
  const used = new Set(fightingInDiscard);
  const energiesToAttach = player.discard.filter((_, i) => used.has(i));
  const remainingDiscard = player.discard.filter((_, i) => !used.has(i));
  // 依序附給每個備戰（能量不足則只附前 N 個）
  const newBench = player.bench.map((b, i) => {
    if (i < energiesToAttach.length) {
      return { ...b, energyAttached: [...b.energyAttached, energiesToAttach[i]] };
    }
    return b;
  });
  const players = [...state.players] as [PlayerState, PlayerState];
  players[aIdx] = { ...player, bench: newBench, discard: remainingDiscard };
  const attached = energiesToAttach.length;
  const targets = benchNames.slice(0, attached).join('、');
  return addLog({ ...state, players }, `泥巴庫存：從棄牌區附 ${attached} 張【鬥】能量給備戰 (${targets})`, aIdx);
});

regR('snipe-10', (st, actorIdx, selectedIids, _params, pool) => {
  const targetIid = selectedIids[0];
  if (!targetIid) return st;
  // v5.440：改走中央 — 補 active 弱點 + 受傷反擊。
  return dealAttackDamageToTarget(st, actorIdx, targetIid, 10, pool, { kind: 'attack-damage', label: '電磁電光' });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38s v1.69 H 標第 14 波 — 傷害指示物直置 + 灼傷補齊（10 張）
//
// 新 helper:
//   applyDamageToAllOpp(state, aIdx, pool, amount, onlyDamaged, label)
//     → 對對手所有（或已有傷害指示物的）寶可夢各 +amount 傷害，處理 KO 串聯
//   setOppActiveHPPost(targetHP, label)  // v5.948:regPost,走 attack-effect(不觸發順滑大衣/弱抗)
//     → 放置傷害指示物讓對手戰鬥寶可夢剩餘 HP = targetHP(招式效果非傷害)
//
// 實裝清單:
//   (a) 灼傷補齊（3 張）:呆火鱷|熱灼燒、熔岩蝸牛ex|熾熱熔岩、飄浮泡泡 太陽的樣子|灼熱
//   (b) 單點指示物（1 張）:綿綿泡芙|悄聲加害（20 傷害=2 個指示物）→ opp-poke-choose
//   (c) 全體指示物（2 張）:由克希|痛楚記憶（全體 +20）、伊裴爾塔爾|侵蝕之風（已傷 +20）
//   (d) HP 設定（2 張）:蜈蚣王|偏道一回（剩 10）、恰雷姆ex|氣功指壓（剩 50）
//   (e) 條件失敗（1 張）:古鼎鹿|傲慢衝擊（220，若自身 ≥4 指示物則失敗）
//   (f) plain（1 張）:八爪武師|觸手激怒（130；v2.161 已升級為動態能量費用 hook）
// ══════════════════════════════════════════════════════════════════════════════

/** 對 opp 全體或已傷寶可夢各加 amount 傷害，含 KO 處理 */
export function applyDamageToAllOpp(
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  amount: number | ((t: CardInstance) => number),
  onlyDamaged: boolean,
  label: string
): GameState {
  const dIdx = (1 - aIdx) as 0 | 1;
  let s = state;
  let prizesTotal = 0;
  let _miracleActiveKO = false; // v5.830：對手戰鬥位被此 helper KO → 攻擊方奇跡之吻
  const players = [...s.players] as [PlayerState, PlayerState];
  let defender = { ...players[dIdx] };

  // 處理 active
  if (defender.active && (!onlyDamaged || defender.active.damage > 0)) {
    const defCard = pool.get(defender.active.cardId);
    // v5.820：放置傷害指示物是招式效果 → 化隱/純樸/薄霧能量等免疫者不被放置(規則:太晶不擋但化隱擋;bench 已 gate,active 先前漏)。
    const _gA = canApplyEffectToTarget(s, aIdx, defender.active, defCard, 'attack-effect', pool);
    if (_gA.blocked) {
      s = addLog(s, `${label}：${defCard?.name ?? '?'}（${_gA.reason}）不放指示物`, null);
    } else {
    const _amtA = typeof amount === 'function' ? amount(defender.active) : amount;
    const newDmg = defender.active.damage + _amtA;
    const hp = effectiveHPInline(defender.active, pool, s);  // v5.091
    if (hp > 0 && newDmg >= hp) {
      const koDiscard: CardInstance[] = [
        { ...defender.active, damage: newDmg },
        ...defender.active.energyAttached,
        ...getAllAttachedTools(defender.active),
        ...(defender.active.evolvedFromStack ?? []),
      ];
      // ⭐v6.260：本 helper 全部呼叫者（痛楚記憶/侵蝕之風/覆雪）皆「放置傷害指示物」＝效果 KO
      //   ⇒ koByAttackDamage=false（獎賞修正 豪華斗篷/珍珠/影藏/鬆口氣… 卡面皆「受到…傷害而
      //   昏厥」，效果 KO 不套用；BASE bug：痛楚記憶 KO 願增猿ex 時「鬆口氣」誤 -1 獎賞）。
      const _ko = koPrizesAdjusted(s, defender.active, defCard, (1 - dIdx) as 0 | 1, dIdx, pool, false);
      s = _ko.state;
      const p = _ko.prizes;
      prizesTotal += p;
      defender = { ...defender, active: null, discard: [...defender.discard, ...koDiscard] };
      s = addLog(s, `${label}：${defCard?.name ?? '?'} 昏厥！${koPrizeLogText(p, _ko.held)}。`, null);
      s = recordOppKO(s, dIdx, defCard, 'attack', false);
      // >>> v6493-b2-all-opp-miracle-kiss
      // ⭐v6.493（稽核 B2）：v5.830 宣告了這個旗標卻從來沒有設成 true ⇒ 痛楚記憶／侵蝕之風／覆雪 打昏
      //   對手戰鬥寶可夢時，波克基斯｜奇跡之吻 永遠不擲（卡面「每次當對手的戰鬥寶可夢【昏厥】時」不限原因）。
      _miracleActiveKO = true;
      // <<< v6493-b2-all-opp-miracle-kiss
      // ⭐v6.260：效果 KO ⇒ koByAttackDamage=false（TOOL_ON_KO/PASSIVE_ON_KO/潛者捕捉卡面
      //   皆要求「傷害而昏厥」；BASE bug：帶希望護身符被痛楚記憶 KO 誤開 picker）。
      s = fireDefenderOnKO(s, dIdx, (1 - dIdx) as 0 | 1, pool, koDiscard[0], true, false);
    } else {
      defender = { ...defender, active: { ...defender.active, damage: newDmg } };
    }
    }
  }

  // 處理 bench（篩選條件後再累積指示物；KO 的收到 discard）
  // v4.52 Phase 3：改 per-target unified('attack-effect') — 補球形盾牌/藏隱/深度下潛/羽毛化石/薄霧/抵抗之幕/全能硬殼 等
  const blockedBenchNames: string[] = [];
  const newBench: CardInstance[] = [];
  for (const b of defender.bench) {
    if (onlyDamaged && b.damage === 0) { newBench.push(b); continue; }
    const card = pool.get(b.cardId);
    // defense check：'attack-effect' on bench → unified dispatch
    const _aaoppGuard = canApplyEffectToTarget(s, aIdx, b, card, 'attack-effect', pool, { isBench: true });
    if (_aaoppGuard.blocked) {
      blockedBenchNames.push(`${card?.name ?? '?'}(${_aaoppGuard.reason})`);
      newBench.push(b);
      continue;
    }
    const _amtB = typeof amount === 'function' ? amount(b) : amount;
    const newDmg = b.damage + _amtB;
    const hp = effectiveHPInline(b, pool, s);  // v5.091
    if (hp > 0 && newDmg >= hp) {
      const koDiscard: CardInstance[] = [
        { ...b, damage: newDmg },
        ...b.energyAttached,
        ...getAllAttachedTools(b),
        ...(b.evolvedFromStack ?? []),
      ];
      // ⭐v6.260：效果 KO（放指示物）⇒ koByAttackDamage=false（同上 active 段）。
      const _ko = koPrizesAdjusted(s, b, card, (1 - dIdx) as 0 | 1, dIdx, pool, false);
      s = _ko.state;
      const p = _ko.prizes;
      prizesTotal += p;
      defender = { ...defender, discard: [...defender.discard, ...koDiscard] };
      s = addLog(s, `${label}：${card?.name ?? '?'}（備戰）昏厥！${koPrizeLogText(p, _ko.held)}。`, null);
      s = recordOppKO(s, dIdx, card, 'attack', false);
      // 不加入 newBench = 移除
    } else {
      newBench.push({ ...b, damage: newDmg });
    }
  }
  defender = { ...defender, bench: newBench };
  players[dIdx] = defender;
  s = { ...s, players };
  // v5.830：對手戰鬥位被 KO → 攻擊方奇跡之吻擲幣+1
  //   ⚠v6.493：走中央入口 miracleKissOnActiveFaint —— 對手已經沒有可上場的寶可夢（下面直接判勝負）時不擲。
  if (_miracleActiveKO) s = miracleKissOnActiveFaint(s, dIdx, pool);   // ⭐v6.493 中央入口（勝負已定時不擲）
  // v4.52 Phase 3：擋下的 bench targets 補一條 log
  if (blockedBenchNames.length > 0) {
    s = addLog(s, `${label}：${blockedBenchNames.join('、')} 未受影響`, aIdx);
  }

  if (prizesTotal > 0) {
    // 若 active 被擊倒且備戰空 → 勝利
    // ⭐v6.771（站長 2026-12-27 判定第 1 題）：先拿獎賞再寫終局（否則「拿完＋雙方都放不出」會被判成平手）
    s = addPendingPrize(s, aIdx, prizesTotal, pool);
    if (s.phase !== 'game-over' && !defender.active && defender.bench.length === 0) {
      return { ...s, phase: 'game-over', winner: aIdx, winReason: `${defender.name} 沒有可上場的寶可夢` };
    }
    return s;
  }
  return s;
}

/** v5.948「放置傷害指示物直到剩餘 HP = X」= 招式【效果】(非傷害):走 dealAttackDamageToTarget kind='attack-effect'
 *  → 擋化隱/對戰圓形(canApplyEffectToTarget)、太晶不擋、【不計弱抗】、【不觸發順滑大衣等擲幣免傷】(只在 attack-damage 語境套)。
 *  取代舊「回傳 damage 誤走傷害管線」版(順滑大衣/弱點×2 誤觸發;玩家回報偏道一回被奇諾栗鼠ex順滑大衣擋)。 */
function setOppActiveHPPost(targetHP: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    if (!def) return state;
    const card = pool.get(def.cardId);
    const hp = effectiveHPInline(def, pool, state);  // v5.952 有效HP(含+HP加成),非base card.hp
    if (hp <= targetHP) return addLog(state, `${label}：對手 HP 已在 ${targetHP} 以下，無效`, aIdx);
    const needed = hp - targetHP - def.damage;
    if (needed <= 0) return addLog(state, `${label}：對手已有足夠傷害指示物，無效`, aIdx);
    const s = addLog(state, `${label}：放置傷害指示物讓對手剩餘 HP = ${targetHP}（+${needed}，招式效果非傷害）`, aIdx);
    return dealAttackDamageToTarget(s, aIdx, def.iid, needed, pool, { kind: 'attack-effect', label });
  };
}

// 灼傷補齊
regPost('呆火鱷|熱灼燒', statusPost('burned'));
regPost('熔岩蝸牛ex|熾熱熔岩', statusPost('burned'));
regPre('飄浮泡泡 太陽的樣子|灼熱', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('飄浮泡泡 太陽的樣子|灼熱', statusPost('burned'));

// 綿綿泡芙／納噬草｜悄聲加害 — 在對手的 1 隻寶可夢身上放置 N 個傷害指示物
// v6.069：收斂到中央 snipeCountersPost（與 M6 勾魂眼｜不祥之眼 5 個版卡面逐字相同）。
//   原本的 regR('snipe-20') 專屬 resolver 由參數化的 'snipe-variable' 取代（行為相同：
//   attack-effect kind、no-bench 走中央 dealAttackDamageToTarget）。
regPre('綿綿泡芙|悄聲加害', (state) => ({ state, damage: 0 }));
regPost('綿綿泡芙|悄聲加害', snipeCountersPost(2, '悄聲加害'));

// 由克希|痛楚記憶 — 對手所有寶可夢各放置 2 個指示物（= 20 傷害）
regPre('由克希|痛楚記憶', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('由克希|痛楚記憶', (state, aIdx, pool) => {
  return applyDamageToAllOpp(state, aIdx, pool, 20, false, '痛楚記憶');
});

// 伊裴爾塔爾|侵蝕之風 — 對手已傷寶可夢各放置 2 個指示物
// v2.126 伊裴爾塔爾｜緊抓 20 — 在下個對手回合，受到此招式的寶可夢無法撤退
regPre('伊裴爾塔爾|緊抓', (state, _aIdx, _pool) => ({ state, damage: 20 }));
// v5.840：收斂至中央 defCantRetreatNextPost（原 inline 漏化隱/純樸 attack-effect 免疫 gate）。
regPost('伊裴爾塔爾|緊抓', defCantRetreatNextPost('緊抓'));

regPre('伊裴爾塔爾|侵蝕之風', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('伊裴爾塔爾|侵蝕之風', (state, aIdx, pool) => {
  return applyDamageToAllOpp(state, aIdx, pool, 20, true, '侵蝕之風');
});

// 蜈蚣王|偏道一回 — 將對手戰鬥寶可夢剩餘 HP 變為 10
regPre('蜈蚣王|偏道一回', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('蜈蚣王|偏道一回', setOppActiveHPPost(10, '偏道一回'));

// 恰雷姆ex|氣功指壓 — 剩餘 HP 變為 50
regPre('恰雷姆ex|氣功指壓', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('恰雷姆ex|氣功指壓', setOppActiveHPPost(50, '氣功指壓'));
// ⭐v6.346 M6a 099/103 洗翠 索羅亞克｜嗟怨漩渦 [C,C,C] dmg='' —— 與 氣功指壓 卡面逐字相同：
//   「在對手的戰鬥寶可夢身上放置傷害指示物直到剩餘HP變為「50」為止。」
//   ⚠ 剩餘 HP 已經 ≤50 時放 **0 個**（helper 的 hp <= targetHP / needed <= 0 兩道）。
//   ⚠ HP 取 effectiveHPInline（受特性／道具影響的**有效**最大 HP，v5.952），不是卡面 hp。
//   ⚠ 這是**放置傷害指示物**＝招式效果（不計弱抗、不觸發順滑大衣等擲幣免傷），不是傷害。
//   ⚠ 嗟怨漩渦 卡面沒有傷害（dmg=''）⇒ 不寫 regPre。
regPost('洗翠 索羅亞克|嗟怨漩渦', setOppActiveHPPost(50, '嗟怨漩渦'));

// 古鼎鹿|傲慢衝擊 — 220；若自身 ≥40 傷害（=4 指示物）則失敗
regPre('古鼎鹿|傲慢衝擊', (state, aIdx, _pool) => {
  const att = state.players[aIdx].active;
  if (att && att.damage >= 40) {
    return { state: addLog(state, '傲慢衝擊：自身 ≥4 指示物 → 招式失敗', aIdx), damage: 0 };
  }
  return { state, damage: 220 };
});

// 八爪武師|觸手激怒 — 130 plain；v2.161 補實裝動態能量費用
//   卡面：「若這隻寶可夢身上放置有傷害指示物，則這個招式只需要 1 個【鬥】能量即可使用。」
//   實作：engine canAffordAttack 內呼叫 getOctopusTentacleEffectiveCost helper 改寫 cost。
regPre('八爪武師|觸手激怒', (state, _aIdx, _pool) => ({ state, damage: 130 }));

// canAffordAttack hook — 給 engine 呼叫
export function getOctopusTentacleEffectiveCost(
  attackerInst: CardInstance,
  attackerName: string,
  attackName: string,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  // >>> v6632-copied-attack-self-cost
  // ⭐v6.632（官方 Q&A，30th CELEBRATION：夢幻ex｜記憶螺旋使出鐵螯龍蝦｜反撲剪）：
  //   「附有1個【惡】能量的自己的夢幻ex身上有放傷害指示物時，可以……使用『反撲剪』嗎？」⇒「可以。」
  //   卡面「若**這隻寶可夢**身上放置有傷害指示物」＝**使用招式的那一隻**，不是卡面原本的持有者。
  //   ⇒ 不再要求出招者的卡名是八爪武師（借來用的也照算，看的是出招者自己的指示物）。招式名全站唯一（v6.632 現查）。
  void attackerName;
  if (attackName !== '觸手激怒') return originalCost;
  // <<< v6632-copied-attack-self-cost
  if (attackerInst.damage <= 0) return originalCost;
  // 身上有傷害指示物 → 改為 1 個【鬥】
  return ['Fighting'];
}

// v4.976 鐵螯龍蝦｜反撲剪 — 仿 v2.161 八爪武師|觸手激怒 pattern
// 卡面：「若這隻寶可夢身上放置有傷害指示物，則這個招式只需要 1 個【惡】能量即可使用。」
// 標準 cost = [Darkness, Darkness, Colorless]（3 顆，130 damage），
// 身上有 damage 時 → [Darkness]（1 顆惡）。
export function getIronCrabCounterClipEffectiveCost(
  attackerInst: CardInstance,
  attackerName: string,
  attackName: string,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  // >>> v6632-copied-attack-self-cost
  // ⭐v6.632 同上（官方 Q&A 原句就是這一招）：看的是使用招式的那一隻身上有沒有指示物；
  //   反過來，指示物只在備戰的鐵螯龍蝦身上、夢幻ex 沒有 ⇒ 不減費（官方：「不可以」）。
  void attackerName;
  if (attackName !== '反撲剪') return originalCost;
  // <<< v6632-copied-attack-self-cost
  if (attackerInst.damage <= 0) return originalCost;
  // 身上有傷害指示物 → 改為 1 個【惡】
  return ['Darkness'];
}

// ══════════════════════════════════════════════════════════════════════════════
// Session 38t v1.70 H 標第 15 波 — attach-energy × multiplier（20 張）
//
// Helper:
//   countEnergy(instance, filter, pool) → 依 filter（'all'/'basic'/'special'/EnergyType）計數
//   selfAttachedEnergyMultiplyPre(base, per, filter, label) — 自身附加能量 × per
//   defActiveEnergyMultiplyPre(base, per, filter, label) — 對手戰鬥寶可夢身上能量 × per
//   oppAllEnergyMultiplyPre(base, per, filter, label) — 對手全場能量 × per
//   selfAllEnergyMultiplyPre(base, per, filter, label) — 自己全場能量 × per
//   bothActiveEnergyMultiplyPre(base, per, label) — 雙方出場能量之和 × per
// ══════════════════════════════════════════════════════════════════════════════

// v4.55：export 供 cards/*.ts callers 共用（修 9 處自寫 pokemonType === type pattern 漏 fallback）
export type EnergyFilter = 'all' | 'basic' | 'special' | EnergyType;

// v3.731：能量名稱中文 type 對照（fallback when pokemonType is null）
const ENERGY_NAME_TO_TYPE: Record<string, EnergyType> = {
  '草': 'Grass', '火': 'Fire', '水': 'Water', '雷': 'Lightning',
  '超': 'Psychic', '鬥': 'Fighting', '惡': 'Darkness', '鋼': 'Metal',
  '妖': 'Fairy', '龍': 'Dragon', '無': 'Colorless',
};
// v3.731：判定能量卡是否屬於某屬性 — 先看 pokemonType，沒設則 fallback 看 name【X】
function energyMatchesType(card: Card, filter: EnergyType): boolean {
  if (card.pokemonType === filter) return true;
  const m = card.name.match(/【(.+?)】/);
  return !!m && ENERGY_NAME_TO_TYPE[m[1]] === filter;
}

/**
 * ⚠⚠ v6.385：`ctx` 必填（拿不到場上脈絡就明確傳 `{ state: null, ownerIdx: null }`）。
 *   ⭐ 站長 2026-09-15 裁定：**「基本能量的數量」算的是「個數」，會受到繁茂的影響。**
 *     ⇒ filter='basic' 時，大竺葵｜繁茂在場的基本【草】能量算 **2 個**。
 *     目前唯一走這條的是 帕路奇亞｜空間粉碎（卡面：「這隻寶可夢身上附加的基本能量的數量×40」）。
 *   ⚠ 'special' 與屬性 filter 的語意**不變**（特殊能量不是繁茂的對象；屬性計數另有
 *     countEnergyTypeHostAware 這條 host-aware 管線）。
 *   ⚠ 「丟棄 N **張**基本能量卡 ⇒ 每張 ×M」那一類（電擊魔獸｜電壓錘、猛雷鼓ex｜極降駕）
 *     走的是另一條 registerSelfDiscardMultiply／registerFieldDiscardMultiply，卡面主詞是
 *     「卡」＝張數，**不經過這裡**，不受本次裁定影響。
 */
export function countOneEnergy(
  inst: CardInstance,
  filter: EnergyFilter,
  pool: Map<string, Card>,
  ctx: { state: GameState | null; ownerIdx: 0 | 1 | null },
): number {
  let count = 0;
  const _bloom = !!(ctx.state && ctx.ownerIdx != null && hasBloomOnField(ctx.state, ctx.ownerIdx, pool));
  for (const e of inst.energyAttached) {
    const card = pool.get(e.cardId);
    if (!card || card.supertype !== 'Energy') continue;
    if (filter === 'all') count++;
    else if (filter === 'basic' && card.subtype === 'Basic') {
      count += (_bloom && energyMatchesType(card, 'Grass')) ? 2 : 1;   // ⭐v6.385 個數語意（站長裁定）
    }
    else if (filter === 'special' && card.subtype === 'Special') count++;
    // v3.731：pokemonType=null 的 fallback — 看 card.name 的【X】
    else if (typeof filter === 'string' && energyMatchesType(card, filter as EnergyType)) count++;
  }
  return count;
}

// v4.797：host-aware 屬性能量計數 — 涵蓋特殊能量的 stage-dependent 行為
//   - 新衝天能量 on Stage2 → 任意屬性 ×2（同 engine.countEnergy）
//   - 稜鏡能量 on Basic → 任意屬性 ×1（on Evolution → Colorless ×1）
//   - 燃火能量 on Evolution → Colorless ×3（on Basic → ×1）
//   - 古舊能量 → 任意屬性 ×1（ACE SPEC 全屬性）
//   - 火箭隊能量 → Psychic ×2 + Darkness ×2（卡面「視為提供 2 個【超】【惡】2 種屬性的能量」=2 單位、每個都雙屬性）
//   - 其他特殊能量 / 基本能量：依 energyMatchesType（pokemonType + name【X】 fallback）
// 不從 engine import（avoid circular），inline 處理。若 engine.ts 的 SPECIAL_ENERGY_TYPES
// 改動需同步本檔。
// v5.682：單一附加能量「依 host 視為提供某屬性幾個單位」的單一來源。
//   countEnergyTypeHostAware（型別計數傷害）、energyProvidesType（選/移/丟「【X】能量」述詞）
//   與 UI energyTypeFilter 全部共用此邏輯，避免三份各自實作漂移（古舊/稜鏡/新衝天/燃火/火箭隊）。
// v5.702：energyTypeUnitsHostAware / energyProvidesType 已移至 engine.ts 單一底層來源
//   （讓 getUsableAbilities 可用性 gate 與本檔發動 handler 共用同一 host-aware 函式）。
//   此處 re-export 保持既有 caller（各 cards 檔 import from '../../effects'）不變。
export { energyTypeUnitsHostAware, energyProvidesType };

/**
 * ⭐⭐⭐ host 身上某屬性的能量**個數**（唯一出口）。
 *
 * ⚠⚠⚠ v6.385（玩家回報「大竺葵｜繁茂在場，椰蛋樹的草能量沒有算 2 個」後的全站 audit）：
 *   v6.385 之前這一支**完全沒有繁茂**，繁茂只存在於另一支 countEnergyTypeBloomAware ——
 *   而本支有 22 個呼叫點、那支只有 3 個。行為端實測確認 9 張卡因此少算一半：
 *     椰蛋樹｜木之重壓、暴雪王｜結冰木、代歐奇希斯／超能妙喵／蟲甲聖ex｜精神強念、
 *     巨鍛匠｜大橫掃、妖火紅狐｜能量風暴、班基拉斯ex｜壓碎、帕路奇亞｜空間粉碎。
 *   ⇒ 兩支合併成這一支（Rule 38：同一個判準只能有一份）。
 *
 * ⚠⚠ `ctx` 是**必填**的（拿不到場上脈絡就明確傳 `{ state: null, ownerIdx: null }`）。
 *   v6.385 之前所有「要不要算繁茂」的參數都是 optional ⇒「忘了傳」是**靜默**的，
 *   v6.069 修過 8 個呼叫點，後來新加的卡又漏回去。改必填之後，漏傳會是編譯錯誤。
 * ⚠ `ownerIdx` 必須是**能量持有者那一方**（繁茂卡面：「自己的所有寶可夢」）——
 *   數對手身上的能量時要傳 dIdx，不是 aIdx。
 */
export function countEnergyTypeHostAware(
  host: CardInstance,
  type: EnergyType,
  pool: Map<string, Card>,
  ctx: { state: GameState | null; ownerIdx: 0 | 1 | null },
): number {
  let count = 0;
  for (const e of host.energyAttached) count += energyTypeUnitsHostAware(host, e, type, pool);
  // ⭐ 大竺葵｜繁茂：自己的所有寶可夢身上附加的「基本【草】能量」卡，視為各提供 2 個【草】能量。
  //   （host-aware 已算 1，這裡再 +1 ⇒ 視為 2。特性被暗夜羽擊／黏著束縛／初始化／熔岩洞
  //    消除時 hasBloomOnField 會回 false，這裡就不加 —— 消除閘也只有那一份。）
  if (type === 'Grass' && ctx.state && ctx.ownerIdx != null && hasBloomOnField(ctx.state, ctx.ownerIdx, pool)) {
    for (const e of host.energyAttached) {
      const ec = pool.get(e.cardId);
      if (ec?.supertype === 'Energy' && ec.subtype === 'Basic' && energyMatchesType(ec, 'Grass')) count += 1;
    }
  }
  return count;
}

// v5.439：大竺葵|繁茂 — 自己場上有大竺葵|繁茂 → 自方所有寶可夢身上附加的「基本【草】能量」
//   各視為 2 個（官方：能量供給改寫，傷害計算亦適用）。多隻不疊加。集中於此一函式，凡「依
//   附加草能量數算傷害/指示物」的招式/特性都該改走 countEnergyTypeBloomAware（一勞永逸，
//   避免每張卡各自 inline 漏算 — 已重複出包多次：昆蟲加農炮 v5.439 / 尖刺盔甲 v5.439）。
export function hasBloomOnField(state: GameState, ownerIdx: 0 | 1, pool: Map<string, Card>): boolean {
  // v5.601：繁茂 holder 被振翼髮暗夜羽擊(active)/海兔獸黏著束縛(bench Stage2)/鐵荊棘ex初始化消除時
  //   不算數（鐵律：新被動套用前必查 holder-effective）→ 走中央 isAbilityHolderEffective。
  const p = state.players[ownerIdx];
  const act = p.active;
  if (act) {
    const ac = pool.get(act.cardId);
    if (ac?.abilities?.some(ab => ab.name === '繁茂')
        && isAbilityHolderEffective(state, act, ac, ownerIdx, '繁茂', 'active', pool)) return true;
  }
  return p.bench.some(b => {
    const bc = pool.get(b.cardId);
    return !!bc?.abilities?.some(ab => ab.name === '繁茂')
      && isAbilityHolderEffective(state, b, bc, ownerIdx, '繁茂', 'bench', pool);
  });
}
// v5.601：把 nullification-aware 的繁茂判定注入 _shared（getEnergyDiscardUnits 等 units/cost 路徑共用單一來源）。
setBloomEffectiveFn(hasBloomOnField);
// >>> v6494-coin-ability-heads-target
/**
 * ⭐⭐v6.494 站長裁定 4（2026-10-06，逐字）：「烈箭鷹｜穹天狩獵這類，如果正面也沒事可做，那就統一設成『不能按』」
 *   ＝「擲硬幣若為正面，則…」型特性的**唯一**判準（Rule 38）：正面時有沒有對象可以處理。
 *   手動按鈕（engine.getUsableAbilities）與觸發型詢問（進化時：臨場之錘／使壞之尾）都只問這一支。
 *   只看公開／已知資訊（對手手牌與牌庫只看**張數**）；防守方的免疫不算（站長裁定 2026-08-07）。
 * @returns null ＝ 不是這一類特性；true／false ＝ 正面時有沒有事可做
 */
export function coinAbilityHeadsHasTarget(
  state: GameState, ownerIdx: 0 | 1, _holder: CardInstance, abilityName: string, _pool: Map<string, Card>,
): boolean | null {
  const me = state.players[ownerIdx];
  const opp = state.players[(1 - ownerIdx) as 0 | 1];
  switch (abilityName) {
    // 「選擇1個對手的戰鬥寶可夢身上附加的能量，丟棄／放回手牌」
    case '微風吹拂': case '破壞頭錘': case '臨場之錘':
      return !!opp.active && opp.active.energyAttached.length > 0;
    // 「選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換」
    case '母親的誘引': case '媚惑引誘':
      return !!opp.active && opp.bench.length > 0;
    // 「從對手的手牌選擇…」（張數是公開資訊）
    case '穹天狩獵': case '使壞之尾':
      return opp.hand.length > 0;
    // 「從自己的牌庫選擇1張寶可夢卡」（帶條件搜尋，牌庫有牌就能宣告找不到）
    case '指引之舞':
      return me.deck.length > 0;
    // 「從【中毒】・【灼傷】・【混亂】中選擇1種」——三種都已經是了 ⇒ 正面也無事可做（官方 L2321 危險光線同判準）
    case '任選黏液':
      return !!opp.active && !(['poisoned', 'burned', 'confused'] as const).every(c => hasStatusInAnySlot(opp.active, c));
    default:
      return null;
  }
}
// <<< v6494-coin-ability-heads-target
// >>> v6494-promote-ability-ready
/**
 * ⭐v6.494「從備戰區放置於戰鬥場時，可使用1次」特性此刻有沒有事可做 —— 全站唯一一份（原本寫在 getUsableAbilities 的按鈕 gate）。
 *   站長裁定 3：這類特性只在放置當下詢問，沒有手動按鈕 ⇒ gate 搬到詢問端。
 *   ・振翅高飛：牌庫有牌（帶條件搜尋，找不到可以宣告找不到）
 *   ・金屬之路：自己的備戰寶可夢身上有【鋼】能量（host-aware）
 *   ・潔淨支援：自己的備戰寶可夢身上有能量卡
 */
export function promoteAbilityReady(state: GameState, ownerIdx: 0 | 1, _holder: CardInstance, abilityName: string, pool: Map<string, Card>): boolean {
  const p = state.players[ownerIdx];
  if (!abilityDeckUsable(state, ownerIdx, abilityName)) return false;   // ⭐v6.771 振翅高飛（唯一一份：usable-gates）
  if (abilityName === '金屬之路') return p.bench.some(b => b.energyAttached.some(e => energyProvidesType(b, e, 'Metal', pool)));
  if (abilityName === '潔淨支援') return p.bench.some(b => b.energyAttached.length > 0);
  return true;
}
setPromoteAbilityReadyFn(promoteAbilityReady);
// <<< v6494-promote-ability-ready
// v5.753：注入「active 位特性是否有效」給 _shared.tryPromptPromoteActive(上場時特性 gate 暗夜羽擊等)。
// ⭐ v6.202：原本把 location 寫死 'active'，但呼叫端 tryPromptPromoteActive 有一條餵的是
//   **備戰**持有者（潔淨支援：超級拉帝亞斯ex 上場、holder 拉帝歐斯在備戰）→ 那條的
//   黏著束縛判定被漏掉；v6.202 新接上的 hasOakEye / hasMultiToolRelay 也都是全場（active+bench）。
//   改走 v6.196 的 hasEffectiveAbilityByInst —— 它自己從 state 推 location，
//   呼叫端不再有算錯的機會（v6.196 建立此 wrapper 的理由）。
// v6.204：帶 location 的注入（KO 當下實體已離場時不可自推 location）——同一個中央述詞
// ⭐ v6.208：把中央「場上有效屬性」述詞注入 _shared（傳說的山頂要用它才看得到化石是【無】）。
setEffectivePokemonTypesFn((state, ownerIdx, inst, card, pool) =>
  getEffectivePokemonTypes(state, ownerIdx, inst, card, pool));
setAbilityHolderEffectiveAtFn((state, inst, card, ownerIdx, abilityName, location, pool) =>
  isAbilityHolderEffective(state, inst, card, ownerIdx, abilityName, location, pool));
setAbilityHolderEffectiveFn((state, inst, _card, ownerIdx, abilityName, pool) =>
  _v6196HasEffAbilByInst(state, ownerIdx, inst, pool, abilityName));

// ⭐⭐⭐v6.385：countEnergyTypeBloomAware 已**併入** countEnergyTypeHostAware（Rule 38）。
//   兩支並存的後果：有繁茂的那支只有 3 個呼叫點，沒繁茂的那支有 22 個 ⇒ 9 張卡少算一半。
//   保留這個薄 wrapper 只是為了不動既有呼叫端的可讀性；新程式碼請直接用
//   countEnergyTypeHostAware(host, type, pool, { state, ownerIdx })。
/** @deprecated v6.385：改用 countEnergyTypeHostAware(host, type, pool, { state, ownerIdx })。 */
export function countEnergyTypeBloomAware(
  host: CardInstance, type: EnergyType, state: GameState, ownerIdx: 0 | 1, pool: Map<string, Card>,
): number {
  return countEnergyTypeHostAware(host, type, pool, { state, ownerIdx });
}

// v4.963: 基本能量 pokemonType=null fallback helper — 認屬性能量含 name【X】 fallback。
function isEnergyOfType(ec: any, type: string): boolean {
  if (!ec || ec.supertype !== 'Energy') return false;
  if (ec.pokemonType === type) return true;
  const m = (ec.name || '').match(/【(.+?)】/);
  if (!m) return false;
  const zh: Record<string, string> = { '草':'Grass','火':'Fire','水':'Water','雷':'Lightning','超':'Psychic','鬥':'Fighting','惡':'Darkness','鋼':'Metal','妖':'Fairy','龍':'Dragon','無':'Colorless' };
  return zh[m[1]] === type;
}

// v5.671：移除 stale 重複定義 — countAttachedEnergyAsUnits 統一改用 _shared 版(host-aware:
//   火箭隊能量=2/燃火進化=3/新衝天Stage2=2/繁茂基本草×2),已於上方 import + 上方 re-export。
//   原 effects.ts 本地副本只認新衝天(火箭隊/燃火算1),違反卡面「能量的數量」=個語意(Wilson 裁定)。

// v6.069 ⭐ 全站「數能量單位」漏傳 state/ownerIdx 修正（8 個呼叫點）：
//   countAttachedEnergyAsUnits 不傳 state+ownerIdx 時，getEnergyDiscardUnits 拿不到
//   「大竺葵｜繁茂」(在場時自己寶可夢身上的基本【草】能量各算 2 個) → 整條繁茂修正失效。
//   證據：卡面逐字相同的 優雅貓｜能量粉碎(走 v2353 energyMultiplyPre，有傳) 同一盤面算 4 個，
//   而 塗標客｜能量塗鴉／霏歐納｜能量壓制(走本檔 helper) 只算 2 個 —— 同措辭兩種結果。
//   涵蓋 selfAttached / defActive / oppAll / selfAll 四個 helper ＋ 吞食獸｜張大嘴、
//   椰蛋樹｜投球時刻、迷唇姐｜精神強念 三處 inline。
// v6.342：export 供 M6a 批次2 卡檔復用（蓋歐卡｜水炮）— 原為 local，行為完全未變
export function selfAttachedEnergyMultiplyPre(base: number, per: number, filter: EnergyFilter, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return { state, damage: base };
    // v4.797：type filter 改走 host-aware（認新衝天能量等特殊能量的 stage-dependent unit）
    const isTypeFilter = filter !== 'all' && filter !== 'basic' && filter !== 'special';
    const count = isTypeFilter
      ? countEnergyTypeHostAware(att, filter as EnergyType, pool, { state, ownerIdx: aIdx })
      : filter === 'all' ? countAttachedEnergyAsUnits(att, pool, state, aIdx) : countOneEnergy(att, filter, pool, { state, ownerIdx: aIdx }); // v5.448：'all'→單位計數(新衝天Stage2×2)
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：自身能量 ${count} → ${dmg}`, aIdx), damage: dmg };
  };
}

// v6.342：export 供 M6a 批次2 卡檔復用（夢幻｜精神強念）— 原為 local，行為完全未變
export function defActiveEnergyMultiplyPre(base: number, per: number, filter: EnergyFilter, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    // v4.797：type filter 走 host-aware
    const isTypeFilter = filter !== 'all' && filter !== 'basic' && filter !== 'special';
    const count = def
      ? (isTypeFilter
          ? countEnergyTypeHostAware(def, filter as EnergyType, pool, { state, ownerIdx: dIdx })
          : filter === 'all' ? countAttachedEnergyAsUnits(def, pool, state, dIdx) : countOneEnergy(def, filter, pool, { state, ownerIdx: dIdx })) // v5.448：'all'→單位計數
      : 0;
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：對手出場能量 ${count} → ${dmg}`, aIdx), damage: dmg };
  };
}

export function oppAllEnergyMultiplyPre(base: number, per: number, filter: EnergyFilter, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    // v4.797：type filter 走 host-aware
    const isTypeFilter = filter !== 'all' && filter !== 'basic' && filter !== 'special';
    let count = 0;
    for (const p of [d.active, ...d.bench]) {
      if (!p) continue;
      count += isTypeFilter
        ? countEnergyTypeHostAware(p, filter as EnergyType, pool, { state, ownerIdx: dIdx })
        : filter === 'all' ? countAttachedEnergyAsUnits(p, pool, state, dIdx) : countOneEnergy(p, filter, pool, { state, ownerIdx: dIdx }); // v5.448：'all'→單位計數
    }
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：對手全場能量 ${count} → ${dmg}`, aIdx), damage: dmg };
  };
}

function selfAllEnergyMultiplyPre(base: number, per: number, filter: EnergyFilter, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const a = state.players[aIdx];
    // ⭐⭐⭐v6.385：原本這裡有一份 **inline 的繁茂分支**（v3.731 寫的，當時 effects.ts 還不能
    //   import engine.ts）。它與中央 host-aware 的算法不一致 —— inline 那份對「非基本但提供
    //   【草】的能量」（古舊／稜鏡／新衝天）一律只算 1，把 host-aware 的倍率吃掉了。
    //   ⇒ 整段刪掉，繁茂交給 countEnergyTypeHostAware 內部處理（Rule 38：只留一份判準）。
    const bloom = filter === 'Grass' && hasBloomOnField(state, aIdx, pool);   // 只用來寫 log
    let count = 0;
    const isTypeFilter = filter !== 'all' && filter !== 'basic' && filter !== 'special';
    for (const p of [a.active, ...a.bench]) {
      if (!p) continue;
      count += isTypeFilter
        ? countEnergyTypeHostAware(p, filter as EnergyType, pool, { state, ownerIdx: aIdx })
        : filter === 'all' ? countAttachedEnergyAsUnits(p, pool, state, aIdx) : countOneEnergy(p, filter, pool, { state, ownerIdx: aIdx }); // v5.448：'all'→單位計數
    }
    const bloomLog = bloom ? '（繁茂×2 套用基本【草】）' : '';
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：自己全場${filter}能量 ${count}${bloomLog} → ${dmg}`, aIdx), damage: dmg };
  };
}

function bothActiveEnergyMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const a = state.players[aIdx].active;
    const d = state.players[dIdx].active;
    // v5.671：收斂到中央 getEnergyDiscardUnits(host-aware 單一來源:火箭隊能量=2/燃火進化=3/
    //   新衝天Stage2=2/繁茂基本草×2)。原逐張只認新衝天+繁茂、漏火箭隊=2/燃火=3(卡面「能量的數量」=個)。
    function countWithBloom(inst: CardInstance | null | undefined, ownerIdx: 0 | 1): number {
      if (!inst) return 0;
      let n = 0;
      for (const e of inst.energyAttached) {
        const ec = pool.get(e.cardId);
        if (!ec || ec.supertype !== 'Energy') continue;
        n += getEnergyDiscardUnits(e.cardId, inst, pool, state, ownerIdx);
      }
      return n;
    }
    const count = countWithBloom(a, aIdx) + countWithBloom(d, dIdx);
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：雙方出場能量合計 ${count} → ${dmg}`, aIdx), damage: dmg };
  };
}

// 自身附加（filter）
regPre('奇諾栗鼠|特殊滾滾', selfAttachedEnergyMultiplyPre(0, 70, 'special', '特殊滾滾'));
// v2.250 奇諾栗鼠ex｜能量巴掌 — 自身附加能量數 × 40
regPre('奇諾栗鼠ex|能量巴掌', selfAttachedEnergyMultiplyPre(0, 40, 'all', '能量巴掌'));
regPre('巨炭山|機槍瀝青', selfAttachedEnergyMultiplyPre(40, 80, 'Fire', '機槍瀝青'));
regPre('吉雉雞|能量羽毛', selfAttachedEnergyMultiplyPre(0, 30, 'all', '能量羽毛'));
regPre('刺龍王ex|水炮', selfAttachedEnergyMultiplyPre(50, 50, 'Water', '水炮'));
regPre('拉普拉斯ex|力量飛濺', selfAttachedEnergyMultiplyPre(0, 40, 'all', '力量飛濺'));
regPre('帕路奇亞|空間粉碎', selfAttachedEnergyMultiplyPre(0, 40, 'basic', '空間粉碎'));

// 對手戰鬥寶可夢身上
regPre('蟲甲聖|精神強念', defActiveEnergyMultiplyPre(10, 30, 'all', '精神強念'));
regPre('霏歐納|能量壓制', defActiveEnergyMultiplyPre(0, 20, 'all', '能量壓制'));
regPre('勇基拉|精神強念', defActiveEnergyMultiplyPre(10, 30, 'all', '精神強念'));
regPre('胡地|精神強念', defActiveEnergyMultiplyPre(10, 50, 'all', '精神強念'));
regPre('洛托姆|能量短路', defActiveEnergyMultiplyPre(0, 20, 'all', '能量短路'));

// 對手全場
regPre('向日花怪|光返', oppAllEnergyMultiplyPre(0, 60, 'Fire', '光返'));
regPre('蒂安希|漫反射', oppAllEnergyMultiplyPre(0, 40, 'special', '漫反射'));
regPre('塗標客|能量塗鴉', oppAllEnergyMultiplyPre(0, 40, 'all', '能量塗鴉'));
regPre('葉伊布ex|綠葉風暴', oppAllEnergyMultiplyPre(0, 60, 'all', '綠葉風暴'));

// 自己全場
regPre('蜜集大蛇ex|蜜糖風暴', selfAllEnergyMultiplyPre(30, 30, 'Grass', '蜜糖風暴'));

// 雙方出場
regPre('厄鬼椪 碧草面具ex|萬葉陣雨', bothActiveEnergyMultiplyPre(30, 30, '萬葉陣雨'));

// 猛雷鼓|落雷風暴 — 0 base，傷害 = 自身能量 × 30，對對手任意 1 隻（含備戰）
regPre('猛雷鼓|落雷風暴', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  // v5.689：卡面「能量的數量」= host-aware 單位數(火箭隊2/燃火進化3)，原 countOneEnergy('all') 每張算1會少算。
  const count = att ? countAttachedEnergyAsUnits(att, pool, state, aIdx) : 0;
  // 不在這裡造成傷害給對手出場，由 POST 處理任意目標
  return { state: addLog(state, `落雷風暴：自身能量 ${count} → 對任一 ${count * 30} 傷害（不計弱抗）`, aIdx), damage: 0 };
});
regPost('猛雷鼓|落雷風暴', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  const count = att ? countAttachedEnergyAsUnits(att, pool, state, aIdx) : 0;
  const dmg = count * 30;
  if (dmg === 0) return state;
  const dIdx = (1 - aIdx) as 0 | 1;
  const defender = state.players[dIdx];
  if (defender.bench.length === 0 && !defender.active) return state;
  if (defender.bench.length === 0 && defender.active) {
    // v5.960 no-bench 也走中央 dealAttackDamageToTarget(對齊 picker 路徑):補 active 弱點/免疫/prevent-KO/受傷反擊/有效HP
    return dealAttackDamageToTarget(state, aIdx, defender.active.iid, dmg, pool, { kind: 'attack-damage', label: '落雷風暴' });
  }
  let s = addLog(state, `落雷風暴：選擇對手任一寶可夢造成 ${dmg} 傷害`, aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-variable',
    params: { includeActive: true, damage: dmg, label: '落雷風暴' },
  });
});

/**
 * v5.385：中央「對單一目標結算招式傷害」函式（一勞永逸）。
 *   收斂所有手動結算傷害的招式（狙擊/分配/多打）— 統一處理：
 *   免疫(canApplyEffectToTarget + PASSIVE_IMMUNITY + 擲幣) → 弱點×2/抵抗/攻擊方道具
 *   (僅 active + attack-damage 套) → 加傷 → 擊倒(獎賞卡 + game-over)。
 *   完整鏡射既有 snipe-variable(v5.369/v5.370) 邏輯；snipe-variable 改為薄包裝呼叫本函式。
 *   備戰目標不計弱抗；放傷害指示物(kind='attack-effect')亦不套弱抗。
 */
// ─────────────────────────────────────────────────────────────────────────────
// v5.435：防守方「受招式傷害時」反擊/觸發共用 helper。把主管線(engine.ts)散落的
//   6 種 on-damaged 機制收斂成一份，給手動結算傷害的狙擊/分配 resolver
//   （dealAttackDamageToTarget / snipe-multi）共用，讓被狙擊的寶可夢也能正常觸發反擊。
//   主管線維持自己那套（已 battle-tested，本次不動）。只處理「防守方 active 受招式傷害」。
//   涵蓋：1 TOOL_ON_DAMAGED(奢華炸彈/凸凸頭盔/幸運頭盔，阻礙之塔失效)
//        2 SPECIAL_ENERGY_ON_DAMAGED(扣殺能量)
//        3 PASSIVE_RETALIATION(毒刺/反擊/尖刺盔甲/怨恨旋渦…)+怨恨旋渦備戰 field-wide
//        4 PASSIVE_ON_DAMAGED(警備濁霧)
//        5 retaliateCountersOnNextHit(還擊斧/等待角擊/殼捲風旋轉)
//        6 龐克頭盔反射(戰鬥場【惡】+40，阻礙之塔失效)
//   光之翼(攻擊方)免疫對手特性反擊；反傷可反殺攻擊方(含 game-over)。
// ─────────────────────────────────────────────────────────────────────────────
export function fireDefenderOnDamaged(
  st: GameState, dIdx: 0 | 1, aIdx: 0 | 1, baseDamage: number, pool: Map<string, Card>,
  qualifiedAtHit?: readonly string[],
): GameState {
  if (baseDamage <= 0) return st;
  const defActive0 = st.players[dIdx].active;
  if (!defActive0) return st;
  const defCard = pool.get(defActive0.cardId);
  const atkCard0 = st.players[aIdx].active ? pool.get(st.players[aIdx].active!.cardId) : null;
  const stadiumCard = st.activeStadium ? pool.get(st.activeStadium.cardId) : null;
  const toolsJammed = !!stadiumCard && JAMMING_TOWER_STADIUMS.has(stadiumCard.name);
  // ⭐ v6.196：改走中央述詞 — 超級皮可西ex 是 Stage1 進化 + ex 規則寶可夢，
  //   【傳說的熔岩洞】(進化全消)／【鐵荊棘ex｜初始化】(規則全消) 在場時光之翼應被消除。
  // ⭐v6.427：豁免改問中央 isImmuneToOppAbilityEffect（光之翼＋化隱…）；原本寫死只認光之翼 ⇒ 化隱照樣被反擊。
  //   （變數名沿用 attackerHasMagicalShine，語意已是「攻擊方不受對手特性效果影響」。）
  const attackerHasMagicalShine = isImmuneToOppAbilityEffect(st, dIdx, st.players[aIdx].active, pool, true);
  let s = st;
  const atkDamageBefore = s.players[aIdx].active?.damage ?? 0;
  // 1. TOOL_ON_DAMAGED（阻礙之塔失效）
  if (!toolsJammed) {
    for (const t of getAllAttachedTools(defActive0)) {
      const tool = pool.get(t.cardId);
      if (!tool) continue;
      const fn = TOOL_ON_DAMAGED.get(tool.name);
      // v6.215：傳攻擊方 iid 快照（手持循環扇用它定位「使用招式的寶可夢」）。
      //   本 helper 是從 ATTACK_POST 內被呼叫的（狙擊／多目標／延後傷害），
      //   本來就已經在招式效果之後 ⇒ 不需要再延後，只需要目標定位正確。
      if (fn) s = fn(s, dIdx, aIdx, baseDamage, pool, s.players[aIdx].active?.iid);
    }
  }
  // 2. SPECIAL_ENERGY_ON_DAMAGED（扣殺能量）
  for (const e of defActive0.energyAttached) {
    const ec = pool.get(e.cardId);
    if (!ec) continue;
    const fn = SPECIAL_ENERGY_ON_DAMAGED.get(ec.name);
    if (fn) s = fn(s, dIdx, aIdx, baseDamage, pool);
  }
  // 3. PASSIVE_RETALIATION（攻擊方不受對手特性效果影響時擋：光之翼／化隱…，中央判準）
  if (!attackerHasMagicalShine && defCard?.abilities) {
    for (const ab of defCard.abilities) {
      if (!isAbilityHolderEffective(s, defActive0, defCard, dIdx, ab.name, 'active', pool)) continue; // v5.656 暗夜羽擊/初始化等壓制→反擊失效
      const retal = PASSIVE_RETALIATION.get(ab.name);
      if (retal) s = retal(s, dIdx, pool);
    }
  }
  // ⭐v6.427：擋下時留一行紀錄（原本這條路徑完全無聲，玩家看不出反擊為什麼沒發生）
  if (attackerHasMagicalShine && baseDamage > 0) {
    const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,
      blockedRetaliationNames(s, dIdx, defActive0, defCard, pool, 'damaged', qualifiedAtHit));
    if (_msg) s = addLog(s, _msg, aIdx);
  }
  // 4. PASSIVE_ON_DAMAGED（警備濁霧：受傷後從**自己的**牌庫找寶可夢放備戰）
  //   ⭐v6.427：效果只作用在持有者自己這一側、不作用在攻擊方 ⇒ 攻擊方的「不受對手特性效果影響」**不擋**
  //   （原本跟反擊一起被光之翼擋掉；改成中央判準後化隱也會誤擋，故拆開）。
  if (defCard?.abilities) {
    for (const ab of defCard.abilities) {
      if (!isAbilityHolderEffective(s, defActive0, defCard, dIdx, ab.name, 'active', pool)) continue; // v5.656
      const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);
      if (fnOD) s = fnOD(s, dIdx, aIdx, pool, defCard);
    }
  }
  // v5.494：卡面內建受傷反擊（陳舊的頭蓋化石｜頭蓋尖刺，按卡名）。
  //   ⭐v6.427：卡面印的是特性 ⇒ 攻擊方豁免／持有者消除都在 applyInherentRetaliation 裡走中央判準。
  if (baseDamage > 0) s = applyInherentRetaliation(s, dIdx, defCard, pool, defActive0);
  // 3b. ⭐v6.352 field-wide 受傷反擊（怨恨旋渦／群聚反擊）—— 持有者在**備戰**的那一份。
  //   光之翼的豁免**留在這裡**（理由見 FIELD_WIDE_RETALIATION 上方註解）。
  if (!attackerHasMagicalShine) {
    s = fireFieldWideRetaliation(s, dIdx, pool, undefined, qualifiedAtHit);
  }
  // 5. retaliateCountersOnNextHit（還擊斧/等待角擊/殼捲風旋轉）
  {
    const _retalFlag = s.players[dIdx].active?.retaliateCountersOnNextHit;
    // v5.979：'mirror'(藏瑪然特強大猛擊)=放與實際受傷(baseDamage,已弱點/減傷後)相同數值;數值型=固定 N 個。
    const retalN = _retalFlag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof _retalFlag === 'number' ? _retalFlag : 0);
    if (retalN > 0) {
      const refPlayers = [...s.players] as [PlayerState, PlayerState];
      if (refPlayers[aIdx].active) {
        refPlayers[aIdx] = { ...refPlayers[aIdx], active: { ...refPlayers[aIdx].active!, damage: refPlayers[aIdx].active!.damage + retalN * 10 } };
      }
      if (refPlayers[dIdx].active) {
        const newAct = { ...refPlayers[dIdx].active! };
        delete newAct.retaliateCountersOnNextHit;
        refPlayers[dIdx] = { ...refPlayers[dIdx], active: newAct };
      }
      s = addLog({ ...s, players: refPlayers }, `反擊：對攻擊方放 ${retalN} 個傷害指示物（${retalN * 10} 點傷害）`, dIdx);
    }
  }
  // 6. 龐克頭盔反射（戰鬥場【惡】+40，阻礙之塔失效）
  // >>> v6402-punk-helmet-effects
  // ⭐v6.402：觸發判準收斂到中央 punkHelmetReflectDamageFor（與 engine 主管線同一份）。
  {
    const _punkDmg = punkHelmetReflectDamageFor(s, dIdx, s.players[dIdx].active, pool,
      { toolsJammed, damageDealt: baseDamage });
    if (_punkDmg > 0 && s.players[aIdx].active) {
      const refPlayers = [...s.players] as [PlayerState, PlayerState];
      refPlayers[aIdx] = { ...refPlayers[aIdx], active: { ...refPlayers[aIdx].active!, damage: refPlayers[aIdx].active!.damage + _punkDmg } };
      s = addLog({ ...s, players: refPlayers }, `🔧 龐克頭盔：${atkCard0?.name ?? '攻擊方'} 受到 ${_punkDmg} 傷害反擊！`, null);
    }
  }
  // <<< v6402-punk-helmet-effects
  // 反傷反殺攻擊方（含 game-over）——⭐v6.492 改走中央 koAttackerAfterRetaliation（補奇跡之吻與算式紀錄）
  s = koAttackerAfterRetaliation(s, aIdx, atkDamageBefore, pool);
  return s;
}

// v5.495：共用「被 KO 觸發附加道具 TOOL_ON_KO」（沉重接力棒移能量 / 希望護身符抽牌）。
//   原本只有 engine 主管線(攻擊打對手 active)會呼叫 TOOL_ON_KO；中央傷害 helper
//   dealAttackDamageToTarget(狙擊/分配/中央結算)漏呼叫 → 走中央 helper 的招式 KO 帶
//   沉重接力棒的吼鯨王ex 時，5 顆能量直接進棄牌、反擊效果不觸發（玩家回報）。
//   gate：① isActive（兩張 TOOL_ON_KO 卡面皆「在戰鬥場…昏厥」才觸發）
//         ② 阻礙之塔(JAMMING_TOWER) → 道具失效
//         ③ 只在「招式傷害」KO 觸發（效果昏厥 koTargetByAttackEffect 不走這，卡面「受到…傷害而昏厥」）。
//   koInst = KO 前的 instance snapshot（含 tools + energy）。
export function fireDefenderOnKO(
  state: GameState, dIdx: 0 | 1, aIdx: 0 | 1, pool: Map<string, Card>,
  koInst: CardInstance, isActive: boolean, koByAttackDamage: boolean = true,
  // v6.120：這一次傷害是否**已經**跑過 fireDefenderOnDamaged。
  //   中央傷害 helper（狙擊／延後傷害／多目標）是「先 on-damaged、KO 時再 on-KO」，
  //   兩者都會跑；而 TOOL_ON_KO 裡有一批是從 TOOL_ON_DAMAGED **鏡射**過來的
  //   （卡面寫「受到…傷害時」，見 TOOL_ON_KO_MIRRORED_FROM_DAMAGED），
  //   不跳過就會同一次傷害觸發兩次。預設 false＝維持既有呼叫端行為。
  onDamagedAlreadyFired: boolean = false,
  // ⭐v6.490：使用招式的寶可夢（攻擊當下的 iid）。昏厥改在招式效果之後結算時，攻擊方可能已被自己的招式換到備戰區
  //   （急速折返類）⇒ 不可以再用「此刻的戰鬥位」認人。沒給時維持原行為（此刻的戰鬥位）。
  attackerIid?: string,
  damageBoard: GameState = state,
): GameState {
  // v5.573：收斂「戰鬥位被招式 KO」時的防守方 on-KO 機制——原本只有引擎主管線觸發，
  //   走中央 helper dealAttackDamageToTarget / inline 傷害 resolver 的招式 KO 戰鬥位時會漏。
  //   三類：① TOOL_ON_KO(沉重接力棒/希望護身符) ② PASSIVE_KO_RETALIATION(沙鈴仙人掌 炸裂針)
  //   ③ PASSIVE_ON_KO(桃歹郎 最後鎖鏈 / 願增猿ex 鬆口氣 / 密勒頓 光子纜線)。
  //   皆「戰鬥位」(isActive) 且「受招式傷害昏厥」(koByAttackDamage) 才觸發；效果KO不觸發。
  // v5.918 獵斑魚｜潛者捕捉:防守方(dIdx)自己的【水】寶可夢(戰鬥場「或備戰區」)受招式傷害昏厥→
  //   身上「基本【水】能量」不丟棄而放回手牌(確認)。呼叫端已把 koInst 全部能量推入 dIdx.discard,
  //   此處把基本水抽回並排入中央佇列(engine.ts dispatcher 末端 flushDiverCatchQueue 統一開 modal-choice)。
  //   涵蓋 active+bench→在 isActive gate 之前處理;獵斑魚自身昏厥也觸發(此時已離場,故除了 hasAbilityOnSide
  //   也認 koCard 自身有潛者捕捉,引用官方判例)。
  let s0 = state;
  if (koByAttackDamage) {
    const _dcCard = pool.get(koInst.cardId);
    // ⭐ v6.204：獵斑魚 = **Stage1**/【水】/非規則 ⇒【傳說的熔岩洞】（進化寶可夢特性全消）打得到它；
    //   在戰鬥場被 KO 時另有暗夜羽擊兩型。三者都是持續性效果 ⇒ 這一擊命中前特性就已經消除，
    //   「昏厥當下還算不算在場上」不影響判定。⚠ 呼叫端此時已把該隻移出場 ⇒ **不可**讓中央述詞
    //   自推 location，改用 fireDefenderOnKO 已知的 isActive。
    //   （另一條 canRelicanthDiverCatchTrigger＝場上還有別隻獵斑魚，早就走 hasAbilityOnSide 有閘。）
    const _dcSelfDiver = (_dcCard?.abilities?.some(a => a.name === '潛者捕捉') ?? false)
      && isAbilityHolderEffective(damageBoard, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);
    // 同時受到招式傷害的寶可夢依傷害發生時的場面認定屬性與特性，回手佇列仍寫入目前狀態。
    if (getEffectivePokemonTypes(damageBoard, dIdx, koInst, _dcCard, pool).includes('Water')
        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(damageBoard, dIdx, _dcCard, pool, koInst))) {
      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));
      if (_dcIds.size > 0) {
        const _owner = s0.players[dIdx];
        const _held = _owner.discard.filter(c => _dcIds.has(c.iid));
        if (_held.length > 0) {
          const _players = [...s0.players] as [PlayerState, PlayerState];
          _players[dIdx] = { ..._owner, discard: _owner.discard.filter(c => !_dcIds.has(c.iid)) };
          s0 = { ...s0, players: _players, _diverCatchQueue: [
            ...(s0._diverCatchQueue ?? []),
            { ownerIdx: dIdx, koName: _dcCard?.name ?? '?', heldEnergy: _held },
          ] };
        }
      }
    }
  }
  // ⭐⭐⭐ v6.260：移除「!isActive 一刀切早退」——卡面沒有「在戰鬥場」的 on-KO 效果
  //   （希望護身符／桃歹郎｜最後鎖鏈）備戰被對手招式傷害 KO 也要觸發。改為逐效果宣告
  //   （TOOL_ON_KO_BENCH_ALSO / PASSIVE_ON_KO_BENCH_ALSO，fail-closed：未宣告=只在戰鬥場，
  //   與舊行為一致，新卡不會突然過度觸發）。picker 併發由既有 pendingChainQueue 排隊
  //   （v4.933；token 對應見 v6.175 stampPendingToken）。
  let s = s0;
  const stadiumCard = s.activeStadium ? pool.get(s.activeStadium.cardId) : null;
  const toolsJammed = !!stadiumCard && JAMMING_TOWER_STADIUMS.has(stadiumCard.name);
  // ① TOOL_ON_KO（阻礙之塔失效）
  //   ⭐ v6.260 補 koByAttackDamage gate：希望護身符／沉重接力棒卡面皆「受到…傷害而【昏厥】時」，
  //   鏡射道具卡面皆「受到…傷害時」⇒ 效果 KO（放指示物：痛楚記憶／幻影奇襲等）一律不觸發
  //   （BASE bug：dealAttackDamageToTarget kind='attack-effect' KO 帶希望護身符仍誤開 picker）。
  if (!toolsJammed && koByAttackDamage) {
    for (const t of getAllAttachedTools(koInst)) {
      const tool = pool.get(t.cardId);
      if (!tool) continue;
      // v6.120 ⚠ 卡面寫「受到…傷害時」、只是為了引擎 KO 分支才鏡射進 TOOL_ON_KO 的道具
      //   （幸運頭盔／凸凸頭盔／火箭隊的催眠裝置／逆境保險／奢華炸彈／手持循環扇），
      //   若這一次傷害的 on-damaged 已經跑過，這裡再跑就是**第二次**。
      //   ⚠ 用 continue 而非把它們從 TOOL_ON_KO 拿掉 —— 引擎主管線的 KO 分支
      //   （不跑 on-damaged）仍然要靠這條鏡射才會觸發。
      if (onDamagedAlreadyFired && TOOL_ON_KO_MIRRORED_FROM_DAMAGED.has(tool.name)) continue;
      // ⭐ v6.260：備戰被 KO 時只觸發卡面沒有「在戰鬥場」的道具（目前僅希望護身符）。
      if (!isActive && !TOOL_ON_KO_BENCH_ALSO.has(tool.name)) continue;
      const fn = TOOL_ON_KO.get(tool.name);
      if (fn) s = fn(s, dIdx, aIdx, pool, koInst, attackerIid ?? s.players[aIdx].active?.iid);  // v6.215 攻擊方 iid 快照（⭐v6.490 優先用呼叫端給的）
    }
  }
  if (koByAttackDamage) {
    const koCard = pool.get(koInst.cardId);
    // ⭐ v6.196：改走中央述詞（熔岩洞/初始化 等消除來源）— 原只比對特性名。
    // ⭐v6.427：同上（光之翼＋化隱，中央判準）
    const attackerHasMagicalShine = isImmuneToOppAbilityEffect(s, dIdx, s.players[aIdx].active, pool, true);
    // ② PASSIVE_KO_RETALIATION（炸裂針）→ 對攻擊方放指示物（光之翼擋；初始化/暗夜羽擊等消除 holder 特性則跳過）
    if (koCard?.abilities && !attackerHasMagicalShine) {
      for (const ab of koCard.abilities) {
        // ⭐ v6.260：炸裂針卡面「在戰鬥場上…」⇒ 備戰不觸發（目前無 anywhere 型 on-KO 反擊）。
        if (!isActive && !PASSIVE_ON_KO_BENCH_ALSO.has(ab.name)) continue;
        if (!isAbilityHolderEffective(state, koInst, koCard, dIdx, ab.name, isActive ? 'active' : 'bench', pool)) continue;
        const ret = PASSIVE_KO_RETALIATION.get(ab.name);
        if (!ret) continue;
        const refPlayers = [...s.players] as [PlayerState, PlayerState];
        if (refPlayers[aIdx].active) {
          const dmg = ret.counters * 10;
          refPlayers[aIdx] = { ...refPlayers[aIdx], active: { ...refPlayers[aIdx].active!, damage: refPlayers[aIdx].active!.damage + dmg } };
          const attName = pool.get(refPlayers[aIdx].active!.cardId)?.name ?? '?';
          s = addLog({ ...s, players: refPlayers }, `「${ab.name}」啟動：${attName} 身上放置 ${ret.counters} 個傷害指示物（+${dmg}）`, dIdx);
        }
      }
    } else if (attackerHasMagicalShine && isActive) {   // 炸裂針卡面「在戰鬥場上」⇒ 只在戰鬥位留 log
      // ⭐v6.427：擋下時留一行紀錄（與 engine KO 分支同一份文字）
      const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,
        blockedRetaliationNames(state, dIdx, koInst, koCard, pool, 'ko'));
      if (_msg) s = addLog(s, _msg, aIdx);
    }
    // ③ PASSIVE_ON_KO（桃歹郎/鬆口氣/光子纜線）— v5.756 比照 engine.ts 主管線(v5.655)與本函式 ①②：
    //   holder 特性被暗夜羽擊/初始化/監視塔/黏著束縛等消除時,被KO觸發特性失效(fireDefenderOnKO 開頭已 gate isActive→傳 'active')。
    if (koCard?.abilities) {
      for (const ab of koCard.abilities) {
        // ⭐ v6.260：只有卡面沒有「在戰鬥場」的才在備戰觸發（最後鎖鏈）；
        //   沙之羽擊／光子纜線卡面「在戰鬥場上受到…」⇒ 備戰維持不觸發。
        if (!isActive && !PASSIVE_ON_KO_BENCH_ALSO.has(ab.name)) continue;
        if (!isAbilityHolderEffective(state, koInst, koCard, dIdx, ab.name, isActive ? 'active' : 'bench', pool)) continue;
        const fnKO = PASSIVE_ON_KO.get(ab.name);
        if (fnKO) s = fnKO(s, dIdx, aIdx, pool, koCard, koInst);
      }
    }
  }
  // ⭐⭐⭐ v6.355 ④ PASSIVE_ON_KO_AFTER_PRIZE（耿鬼ex｜死亡宣告）——「獎賞結算完才輪到」的 on-KO 特性。
  //   這裡只**入列**，不執行；真正的觸發在 engine.sanityKOSweep 的唯一 drain 點。
  //   為什麼不能跟 ③ 一樣就地執行：本函式在 effects.ts 的三條路徑上是
  //   「fireDefenderOnKO → addPendingPrize」（dealAttackDamageToTarget／狙擊自傷／clone-strike），
  //   而 engine 主管線是「addPendingPrize → PASSIVE_ON_KO」——順序相反（v6.259 的定論）。
  //   會發獎賞／清掉攻擊方 active／可能終局的效果就地執行必然兩邊不等價（v6.347 撤回的真因）。
  //   ⚠ **刻意放在「if (koByAttackDamage)」區塊外面**：卡面條件「受到…**傷害**而昏厥」的 gate
  //     全站只留 firePassiveOnKoAfterPrize 裡那一份（與 engine 主管線共用同一支）。
  //     放在區塊裡的話那道 gate 會變成到不了的死碼 ＝ 安慰劑（__m6a/mutcheck_v6355.mjs M8 釘住）。
  s = firePassiveOnKoAfterPrize(s, dIdx, aIdx, pool, koInst, isActive, koByAttackDamage, attackerIid);
  return s;
}

/**
 * v5.517 收斂中央管線：攻擊方「對對手戰鬥寶可夢」的招式傷害加成（weakness 前套用）。
 * 單一來源，供引擎主管線與中央 helper dealAttackDamageToTarget 共用，避免兩邊分歧
 * （玩家報「力量蛋白飲對波動突刺沒生效」= 波動突刺主傷害走中央 helper、繞過引擎加成）。
 * 涵蓋：伏特【雷】能量 / 攻擊道具 TOOL_ATTACK_BONUS / 被動特性 PASSIVE_ATTACK_BONUS /
 *       力量蛋白飲(【鬥】+30) / 夠讚狗 腎上腺力量 / 化朗鎮 / 空手道王演練 / 烏栗。
 * 不含「消耗型旗標」(下回合加傷 damageBonusThisTurn / 招致削傷 nextOwnAttackPenalty /
 *       格拉吉歐的決戰)——這些有消耗語意，留在引擎主管線結算。
 * guard：state._attackerActiveBonusDone 為 true(引擎已套)時不重複；dmg<=0 不套不標記
 *        (讓 regPre=0 的招式由中央 helper 補套)。
 */
// v5.535 收斂：引擎主管線 inline 的「回合型/消耗型」加成（回合加傷／受招削傷／格拉吉歐的決戰）
//   原本只在 engine 主傷害區套用；走中央 dealAttackDamageToTarget 的招式（延後傷害如忍之利刃／
//   狙擊類）會漏。現納入 applyAttackerActiveDamageBonuses（受 _attackerActiveBonusDone guard：
//   一般攻擊 engine 已 inline 套用並設旗標→中央 helper 早退、不雙套；只有 baseDamage=0 的延後／
//   狙擊路徑才會在此套用）。祭典樂舞首擊不消耗消耗型旗標，需本地複製判定（effects.ts 不能 import engine）。
// >>> v6410-festival-central-removed-effects
// ⭐⭐⭐v6.410：原本這裡的本地複製已刪除，改用檔頭 import 進來的中央述詞。
//   行為零改變：舊版的前置 `card?.abilities?.some(...)` 是冗餘的
//   （中央述詞 hasEffectiveAbilityByInst 第一行就做同一個比對）。
// <<< v6410-festival-central-removed-effects
// >>> v6413-self-penalty-central
/**
 * ⭐⭐⭐v6.413：「招致削傷」（nextOwnAttackPenalty）的**唯一實作**（IRON_RULES Rule 38）。
 *
 * 【卡面】逐字（黑魯加｜大聲咆哮、超級火炎獅ex｜吠、嘎啦嘎啦／菊草葉／尼多蘭／布撥｜叫聲、
 *   振翼髮｜月亮之力、仙子伊布ex｜魔法魅惑、捲捲耳｜撒嬌、赫普的稚山雀｜恐怖視線…）：
 *   「在下個對手的回合，受到這個招式的寶可夢**使用招式的傷害**「-N」點。」
 *   ⚠⚠ 它**沒有目標位置限定** —— 不是「對對手的**戰鬥**寶可夢造成的傷害」。
 *   對照：力量蛋白飲／伏特【雷】能量／極限腰帶… 的卡面都**明寫**「對對手的戰鬥寶可夢」，
 *   而且官方 §17.46.E 還特別裁定「對備戰寶可夢造成的傷害不會 +30」⇒ 那些只對戰鬥位。
 *
 * 【官方】§18.E：「雖然招式『跳躍扣殺』不計算對手的戰鬥寶可夢身上的附加效果，但**會計算
 *   超級長耳兔ex自己身上的附加效果**，因此…使用的招式的傷害會「－50」點。」
 *   ⇒ 這是**攻擊方自己身上**的效果：打備戰要扣，`skipDefEffects` 型招式也要扣。
 *
 * 【站長裁定 2026-09-20】一招打多隻時**每一隻都扣 -N**，旗標**只消耗一次**
 *   （卡面說的是「這一次招式的傷害」，不是「對每一隻的傷害」）。
 *   ⇒ 第一次讀到旗標時把值寫進 `state._attackSelfPenalty`（engine 每次 ATTACK 開頭重置），
 *     後續目標改讀它。
 *
 * ⚠ 祭典樂舞首擊不消耗旗標（與其他消耗型旗標一致）。
 * ⚠ **不在這裡 clamp**（v6.409 站長裁定：所有加減先算完，最後才不得低於 0）。
 *
 * @param snapshotInst 讀取來源（engine 主管線讀的是攻擊方**快照**，v6.408 的契約）；不傳則讀最新盤面。
 */
export function applyAttackerSelfPenalty(
  stateIn: GameState,
  aIdx: 0 | 1,
  dmg: number,
  pool: Map<string, Card>,
  snapshotInst?: CardInstance | null,
): { damage: number; state: GameState; amount: number } {
  let s = stateIn;
  const cur = snapshotInst !== undefined ? snapshotInst : s.players[aIdx].active;
  const fromFlag = cur?.nextOwnAttackPenalty ?? 0;
  const fromSnap = s._attackSelfPenalty ?? 0;
  const pen = fromFlag > 0 ? fromFlag : fromSnap;
  if (!(pen > 0)) return { damage: dmg, state: s, amount: 0 };
  if (fromFlag > 0) {
    // 第一次讀到旗標：記進本次攻擊快照，並（非祭典樂舞首擊時）消耗掉旗標。
    s = { ...s, _attackSelfPenalty: fromFlag } as GameState;
    if (!isFestivalDanceFirstAttack(stateIn, aIdx, pool) && s.players[aIdx].active) {
      const na = { ...s.players[aIdx].active! };
      delete na.nextOwnAttackPenalty;
      const ps = [...s.players] as [PlayerState, PlayerState];
      ps[aIdx] = { ...ps[aIdx], active: na };
      s = { ...s, players: ps };
    }
  }
  return { damage: dmg - pen, state: s, amount: pen };
}
// <<< v6413-self-penalty-central

// >>> v6413-snipe-all-opp-bench-central
/**
 * ⭐⭐⭐v6.413：「對手的**所有備戰**寶可夢各受到 N 點傷害」的**唯一實作**（IRON_RULES Rule 38）。
 *
 * 【為什麼要收】站內原本有**兩份同名** `snipeAllOppBenchPost`（不同卡檔各一份）：
 *   ・`v2610_i_wave11_misc4.ts`：走中央 `dealAttackDamageToTarget` ✅
 *   ・`v2490_i_wave3a_conditional.ts`：**自跑迴圈**，只做 `canApplyEffectToTarget` 然後
 *     直接 `damage + amount` ⇒ 缺備戰減傷、擲幣免傷、傷害量門檻免疫、防 KO、
 *     **KO 與獎賞卡**、on-KO、`withAttackDamageTaken`、招致削傷…
 *     ⚠ 最嚴重的是**備戰被打死不會昏厥**（傷害只是加上去，沒有任何 KO 判定）。
 *   兩份同名、行為天差地遠，正是 Rule 38 要擋的東西。
 *
 * ⚠ 卡面「在備戰區不計算弱點・抵抗力」由中央 helper 的 isActive 分支承接（備戰本來就不套）。
 */
export function snipeAllOppBenchDamage(
  state: GameState, aIdx: 0 | 1, amount: number, pool: Map<string, Card>, label: string,
): GameState {
  const dIdx = (1 - aIdx) as 0 | 1;
  const benchIids = state.players[dIdx].bench.map(b => b.iid);
  if (benchIids.length === 0) return addLog(state, `${label}：對手備戰區無寶可夢`, aIdx);
  const s = addLog(state, `${label}：對手所有備戰寶可夢各受到 ${amount} 點傷害`, aIdx);
  return dealAttackDamageToOppTargets(s, aIdx, benchIids, amount, pool, label);
}
// <<< v6413-snipe-all-opp-bench-central

// >>> v6536-opp-targets-central
/**
 * ⭐⭐⭐v6.536：「對手的**多隻**寶可夢各受到 N 點傷害」的**唯一迴圈**（IRON_RULES Rule 38）。
 *
 * 【為什麼要收】v6.535 的全站 audit 找到多目標招式各自手寫迴圈，打對手的寶可夢時直接
 *   `damage + N`，漏掉中央 dealAttackDamageToTarget 的整組處理（備戰的擲幣免傷、
 *   備戰減傷、傷害量門檻免疫、受傷觸發（快掃拳返）、防昏厥、中央 KO 與獎賞…）：
 *   ・hitBenchAll（電飛鼠｜天空波、古鼎鹿｜大地斷裂、急凍鳥｜冰雹、蓋歐卡｜狂暴漩渦、堅果啞鈴｜轟爆尖刺）
 *   ・bench-hit-N（奇麒麟ex｜惡劣光束、三首惡龍ex｜黑曜石、代歐奇希斯｜精神尖槍…共 8 招）
 *   ・雪絨蛾｜冰凍羽擊、雷丘｜捲入伏特、河馬獸｜大沙風暴、臭臭花｜灑口水（對手側）
 *   ⇒ 全部改走這一份。
 *
 * 規則：
 *   ・iids 由呼叫端在**傷害之前**取快照（例：卡面「身上放置有傷害指示物的」要看招式開始時的盤面）。
 *   ・逐隻呼叫中央 helper。卡面「各受到」＝**同時**受傷 ⇒ 中途有人取完獎賞（addPendingPrize 當場寫終局）
 *     或攻擊方被反擊打昏時**不停**：收回終局（liftEndgameForOnKoV6361）、其餘目標照常結算，
 *     勝負交給動作出口的中央重判（v6.361；雙方同時取完 ⇒ 依放置規則，PTCG_RULES §17.26 咒詛炸彈判例同型）。
 *     （v6.536 第一稿是「遇到終局就停」⇒ 雙方同時取完被判成單方勝 ── Fable 審查 P1-1。）
 *   ・已經不在對手場上的 iid（前一隻的效果讓它離場）由中央 helper 自己略過。
 *   ⚠ 只能打**對手側**：中央 helper 的免疫、減傷、取獎都是「對手的招式」語意；
 *     打自己的寶可夢（地震、燃燒熱浪、捲入伏特的自己側…）呼叫端自己處理，不可以拿這支代打。
 *   ⚠ 戰鬥場的 iid 會照中央 helper 的戰鬥位分支計算弱點・抵抗力與攻擊方加成；
 *     卡面寫「在備戰區不計算弱點・抵抗力」的招式，備戰本來就不套。
 */
export function dealAttackDamageToOppTargets(
  state: GameState, aIdx: 0 | 1, iids: readonly string[], amount: number, pool: Map<string, Card>, label: string,
  // 其餘中央 helper 選項（snipe-multi 的 kind／flat）；未傳 ＝ 一般招式傷害
  opts?: { kind?: DamageKind; noWeakness?: boolean; skipDefEffects?: boolean },
): GameState {
  let s = state;
  if (s.phase === 'game-over') return s;
  // 同一招同時造成的傷害共用場面。逐隻結算時，先昏厥者仍是這批傷害的屬性來源。
  // ⭐v6.703（Claude 複審 P3）：放指示物（attack-effect）也比照同時判定（站長裁定③）
  const damageGroupBoard = iids.length > 1 ? state : undefined;
  for (const iid of iids) {
    s = dealAttackDamageToTarget(s, aIdx, iid, amount, pool, { kind: 'attack-damage', ...opts, label, damageGroupBoard });
    // >>> v6536-multi-target-lift
    if (s.phase === 'game-over') s = liftEndgameForOnKoV6361(s);
    // <<< v6536-multi-target-lift
  }
  return s;
}
// <<< v6536-opp-targets-central

export function applyAttackerActiveDamageBonuses(
  stateIn: GameState, aIdx: 0 | 1, dmg: number, pool: Map<string, Card>,
  // >>> v6408-attacker-snapshot-param
  // ⭐⭐⭐v6.408：engine 攻擊主管線整條讀的是 `const attacker = { ...players[aIdx] }` 這個
  //   **快照**（v6.351／v6.367 那一家族的理由），不是 state.players[aIdx]。
  //   收斂時把那一份 inline 刪掉、改呼叫本函式，就必須把同一個快照傳進來，
  //   否則讀取來源換了＝行為換了（而且是無聲的）。
  //   ⚠ 沒有傳的時候（延後／狙擊路徑照舊直呼）行為與 v6.407 完全相同。
  opts?: { attackerSnapshot?: PlayerState },
  // <<< v6408-attacker-snapshot-param
): { damage: number; state: GameState; formula: { sign: string; value: number; label: string }[] } {
  // >>> v6408-attacker-snapshot-read
  // ⚠⚠ 快照**只用於讀取**，不可以整格蓋回 state.players[aIdx]：
  //   那個快照是 handlePlaying 最上面抓走的，ATTACK_PRE 之前被清掉的旗標
  //   （例如 attackFailureFlipCountThisTurn）在它上面還活著 ⇒ 蓋回去等於**復活**
  //   （test-v6367 C1 當場抓到）。寫回一律以「最新的 s.players[aIdx].active」為基底。
  const state: GameState = stateIn;
  const formula: { sign: string; value: number; label: string }[] = [];
  if (dmg <= 0) return { damage: dmg, state, formula };
  if (state._attackerActiveBonusDone) return { damage: dmg, state, formula };
  const attacker = opts?.attackerSnapshot ?? state.players[aIdx];
  // <<< v6408-attacker-snapshot-read
  const aInst = attacker.active;
  if (!aInst) return { damage: dmg, state, formula };
  const aCard = pool.get(aInst.cardId);
  if (!aCard) return { damage: dmg, state, formula };
  const defender = state.players[(1 - aIdx) as 0 | 1];
  const dInst = defender.active;
  if (!dInst) return { damage: dmg, state, formula };
  const dCard = pool.get(dInst.cardId);
  let d = dmg;
  let s = state;
  // >>> v6409-clamp-at-the-end
  // ⭐⭐⭐v6.409 站長裁定（2026-09-20）：**攻擊方的所有加減先算完，最後才不能低於 0。**
  //   逐字：「傷害應該是 50+40-100=-10 然後等於 0」。
  //   ⇒ 中途**不**夾 0：招致削傷之後即使變成負的，後面的加項照樣累加。
  //   例：基礎 50、受「吠」-50、身上 2 張伏特【雷】能量
  //       舊：50-50=0 ⇒ 逐段閘擋掉後面 ⇒ **0**
  //       新：50-50+40 = **40**
  //   例：基礎 50、受「大聲咆哮」-100、2 張伏特
  //       50-100+40 = -10 ⇒ 最後 clamp ⇒ **0**（新舊同值）
  //
  // ⚠ v6.408 曾在這裡放一組 `_perTermGate` 逐段閘，逐字保留 engine inline 版的
  //   「中途 clamp 之後不再加」。那是**未裁定前不夾帶行為改變**的權宜；裁定下來之後拆掉。
  // ⚠ 兩條路徑（engine 主管線 / 延後・狙擊）現在**共用同一套算法**，不再分歧。
  // ⚠ `_engineMainline` 只剩一個用途：旗標 `_attackerActiveBonusDone` 的設定時機
  //   （engine 主管線沿用「最終 > 0 才標記」，讓最終 0 的招式仍能由中央 helper 補套）。
  const _engineMainline = !!opts?.attackerSnapshot;
  // <<< v6409-clamp-at-the-end
  const _colorlessBlocked = (card: Card | undefined): boolean => {
    if (!card || card.pokemonType !== 'Colorless') return false;
    const sd = state.activeStadium; if (!sd) return false;
    const sdCard = pool.get(sd.cardId); if (!sdCard) return false;
    return ROCKET_WATCHTOWER_STADIUMS.has(sdCard.name);
  };
  const _toolsJammed = !!state.activeStadium
    && JAMMING_TOWER_STADIUMS.has(pool.get(state.activeStadium.cardId)?.name ?? '');
  // >>> v6414-attack-scoped-override
  // ⭐⭐⭐v6.414：「在下個自己的回合，這隻寶可夢『某招』的傷害**改為**『N』點」（步哨鼠｜聚氣）。
  //   ⚠ 這是**覆寫**不是加傷：改掉的是招式本身的數字，所以放在所有加成之前，
  //     後面的弱點・抵抗力、道具加傷等照常在它之上計算。
  //   ⚠ 站內先前用 `damageBonusPending: 160` 逼近（必殺門牙 80 + 160 = 240），
  //     註解自承「簡化：所有招式都 +160」—— 兩重錯誤（別的招式也吃到、而且會與其他加成相加）。
  //   ⚠ 覆寫一律是招式限定的（沒有通用版卡面）⇒ 招式名快照缺席時**不生效**（fail-closed），
  //     與加傷那段（快照缺席時照舊生效，fail-open）刻意相反：加傷有通用版、覆寫沒有。
  if (aInst.damageOverrideThisTurn && aInst.damageOverrideThisTurn > 0
    && aInst.damageOverrideThisTurnAttackName
    && state._attackTimeAttackName === aInst.damageOverrideThisTurnAttackName) {
    const _ov = aInst.damageOverrideThisTurn;
    const _before = d;
    d = _ov;
    s = addLog(s, `${aCard.name}「${aInst.damageOverrideThisTurnAttackName}」的傷害改為 ${_ov}（${_before} → ${_ov}）`, aIdx);
    // ⚠ **刻意不 push 進 formula**：formula 記的是「加成項」（+N／-N），而覆寫改的是
    //   招式本身的基礎數字 ⇒ 它不是加成項。真要顯示的話應該改「基礎」那一項，
    //   那是 engine 產生的，與本函式無關。改動由上面的 addLog 對玩家交代。
    //   （也因此 test-v6408 C1 的「formula.push 數 === A 段組數」不受本版影響。）
    if (!isFestivalDanceFirstAttack(state, aIdx, pool) && s.players[aIdx].active) {
      const na = { ...s.players[aIdx].active! };
      delete na.damageOverrideThisTurn;
      delete na.damageOverrideThisTurnAttackName;
      const ps = [...s.players] as [PlayerState, PlayerState]; ps[aIdx] = { ...ps[aIdx], active: na };
      s = { ...s, players: ps };
    }
  }
  // <<< v6414-attack-scoped-override
  // ── v5.535 回合加傷（damageBonusThisTurn；巨金怪彗星拳／大電海燕風力充能／奔流之心，下次攻擊 +N）──
  //   消耗型，祭典樂舞首擊不消耗。一般攻擊 engine 已 inline 套+設 guard→此處只在延後/狙擊(baseDamage=0)路徑生效。
  // >>> v6414-attack-scoped-gate
  // ⭐⭐⭐v6.414：**招式限定**的加傷只有招式名相符時才生效（卡面「這隻寶可夢『某招』的傷害」）。
  //   ⚠ 招式名快照由 engine 在攻擊宣告時寫進 `state._attackTimeAttackName`（Rule 38：只有一份，
  //     延後結算／狙擊路徑讀到的也是它）。快照缺席時**照舊生效**（不改變既有通用卡的行為）。
  //   ⚠ 不相符時**不加也不消耗** —— END_TURN 的清除器會清掉，不會殘留到下一個回合。
  const _scopedName = aInst.damageBonusThisTurnAttackName;
  const _thisAttackName = state._attackTimeAttackName;
  const _scopeOk = !_scopedName || !_thisAttackName || _scopedName === _thisAttackName;
  if (aInst.damageBonusThisTurn && _scopeOk) {
  // <<< v6414-attack-scoped-gate
    const b = aInst.damageBonusThisTurn; d += b;
    s = addLog(s, _scopedName
      ? `${aCard.name}「${_scopedName}」的傷害 +${b}（回合加傷效果）`
      : `${aCard.name} 招式傷害 +${b}（回合加傷效果）`, aIdx);
    formula.push({ sign: '+', value: b, label: '回合加傷' });
    // ⚠v6.408：基底一律是**最新的** s.players[aIdx].active（不是快照）——
    //   用快照當基底會把 PRE 之前清掉的其他旗標一起復活。
    if (!isFestivalDanceFirstAttack(state, aIdx, pool) && s.players[aIdx].active) {
      const na = { ...s.players[aIdx].active! };
      delete na.damageBonusThisTurn;
      delete na.damageBonusThisTurnAttackName;   // ⭐v6.414 配對清除
      const ps = [...s.players] as [PlayerState, PlayerState]; ps[aIdx] = { ...ps[aIdx], active: na };
      s = { ...s, players: ps };
    }
  }
  // ── v5.535 受招削傷（nextOwnAttackPenalty；對手叫聲/吠/咆哮設給我方 active，自己出招 -N）──
  //   消耗型，祭典樂舞首擊不消耗。
  {
    // >>> v6413-self-penalty-call
    // ⭐⭐⭐v6.413：收斂到中央 `applyAttackerSelfPenalty`（全站只剩這一份實作）。
    //   ⚠v6.408 的契約保留：**讀**用快照（aInst），寫回以最新盤面為基底。
    //   ⚠v6.409 的契約保留：中途不夾 0，函式結尾才 clamp。
    const _sp = applyAttackerSelfPenalty(s, aIdx, d, pool, aInst);
    if (_sp.amount > 0) {
      d = _sp.damage;
      s = _sp.state;
      s = addLog(s, `${aCard.name} 招式傷害 -${_sp.amount}（受招致使傷害削減效果）`, aIdx);
      formula.push({ sign: '-', value: _sp.amount, label: '招致削傷' });
    }
    // <<< v6413-self-penalty-call
  }
  // ── v5.535 格拉吉歐的決戰（player-level +80，非規則寶可夢；END_TURN 清、不在此消耗）──
  if (attacker.gladionDuelBonusThisTurn && !isRulePokemon(aCard)) {
    d += 80;
    s = addLog(s, `${aCard.name} 招式傷害 +80（格拉吉歐的決戰，非規則寶可夢加成）`, aIdx);
    formula.push({ sign: '+', value: 80, label: '格拉吉歐的決戰' });
  }
  // ── 伏特【雷】能量（【雷】屬性附加者 +20/張）─────────────────────────────
  // >>> v6402-volt-lightning-effects
  // ⭐v6.402「附有這張卡的【雷】寶可夢」＝場上**有效**屬性（與 engine 主管線同一支述詞）。
  if (fieldPokemonHasType(s, aIdx, aInst, pool, 'Lightning')) {
  // <<< v6402-volt-lightning-effects
    const n = aInst.energyAttached.filter(e => pool.get(e.cardId)?.name === '伏特【雷】能量').length;
    if (n > 0) {
      const b = 20 * n; d += b;
      s = addLog(s, `${aCard.name} 招式傷害 +${b}（伏特【雷】能量 ${n} 張 × 20，【雷】屬性）`, aIdx);
      formula.push({ sign: '+', value: b, label: `伏特【雷】能量×${n}` });
    }
  }
  // ── 攻擊方道具加成（極限腰帶 / 猛攻手鐲 等；阻礙之塔時失效）─────────────
  if (!_toolsJammed) {
    for (const t of getAllAttachedTools(aInst)) {
      const atkTool = pool.get(t.cardId); if (!atkTool) continue;
      const fn = TOOL_ATTACK_BONUS.get(atkTool.name); if (!fn) continue;
      // ⚠ dCard 來自 pool.get(dInst.cardId)，9023 已確認 dInst 存在 ⇒ 場上的卡必在 pool 裡。
      //   這裡只補型別；**不可以**改成 `if (!dCard) continue;`，那會改變行為（原本 undefined 也照樣呼叫 fn）。
      const b = fn(aCard, aInst, dCard!, dInst);
      if (b > 0) {
        d += b;
        s = addLog(s, `🔧 ${atkTool.name}：${aCard.name} 招式傷害 +${b}（${d - b} → ${d}）`, aIdx);
        formula.push({ sign: '+', value: b, label: atkTool.name });
      }
    }
  }
  // ── 被動特性 +N — ⭐ v6.258 改接中央 dispatch collectPassiveAttackBonuses ─────
  //   （主詞閘／監視塔／特性消除／NO_STACK dedup 全在中央；這裡只寫 log 與加總）
  for (const { name, bonus } of collectPassiveAttackBonuses(s, attacker, aIdx, aInst, aCard, dCard, pool)) {
    d += bonus;
    s = addLog(s, `「${name}」啟動：${aCard.name} 招式傷害 +${bonus}`, aIdx);
    formula.push({ sign: '+', value: bonus, label: name });
  }
  // ── 力量蛋白飲（本回合自己【鬥】寶可夢對對手戰鬥位 +30，累加）─────────────
  if (attacker.damageBoostFightingThisTurn && fieldPokemonHasType(state, aIdx, attacker.active, pool, 'Fighting')) {   // ⭐v6.702
    const b = attacker.damageBoostFightingThisTurn; d += b;
    s = addLog(s, `「力量蛋白飲」啟動：${aCard.name} 招式傷害 +${b}`, aIdx);
    formula.push({ sign: '+', value: b, label: '力量蛋白飲' });
  }
  // ── 夠讚狗｜腎上腺力量（自身附【惡】能量 +100）─────────────────────────
  if (aCard.name === '夠讚狗' && isAbilityHolderEffective(state, aInst, aCard, aIdx, '腎上腺力量', 'active', pool) && countEnergyTypeHostAware(aInst, 'Darkness', pool, { state, ownerIdx: aIdx }) >= 1) {
    d += 100;
    s = addLog(s, `「腎上腺力量」啟動：夠讚狗 招式傷害 +100`, aIdx);
    formula.push({ sign: '+', value: 100, label: '腎上腺力量' });
  }
  // ── 化朗鎮（赫普的寶可夢 +30）───────────────────────────────────────────
  if (aCard.name.startsWith('赫普的')) {
    const stN = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
    if (stN === '化朗鎮') {
      d += 30;
      s = addLog(s, `「化朗鎮」啟動：${aCard.name} 招式傷害 +30`, aIdx);
      formula.push({ sign: '+', value: 30, label: '化朗鎮' });
    }
  }
  // ── 空手道王的演練（本回合對對手戰鬥位 ex +40）────────────────────────
  if (attacker.karateKingBonusThisTurn && dCard && isPokemonExCard(dCard)) {   // ⭐v6.403 收斂
    d += 40;
    s = addLog(s, `「空手道王的演練」啟動：對 ${dCard.name}（ex）+40`, aIdx);
    formula.push({ sign: '+', value: 40, label: '空手道王演練' });
  }
  // ── 烏栗（本回合對對手戰鬥位 ex/V +30）──────────────────────────────────
  if (attacker.unrudaBonusThisTurn && dCard) {
    // ⭐v6.403 收斂：卡面「…對對手的戰鬥場的「寶可夢【ex】・【V】」造成的傷害「+30」點。」
    const isExV = isRuleBoxExOrV(dCard);
    if (isExV) {
      d += 30;
      s = addLog(s, `「烏栗」啟動：對 ${dCard.name}（ex/V）+30`, aIdx);
      formula.push({ sign: '+', value: 30, label: '烏栗' });
    }
  }
  // >>> v6672-korrina-full-power
  // ── ⭐v6.672 可爾妮的全力（本回合自己的「超級進化寶可夢【ex】」對對手戰鬥位 +20 × 對手已獲得的獎賞卡張數）──
  //   張數在出招當下數（6 − 對手剩餘獎賞張數，與 鐵蟻ex｜復仇粉碎 同一算法）。
  if (attacker.korrinaFullPowerThisTurn && isMegaExCard(aCard)) {
    const taken = Math.max(0, 6 - defender.prizes.length);
    if (taken > 0) {
      const b = 20 * taken; d += b;
      s = addLog(s, `「可爾妮的全力」啟動：對手已獲得 ${taken} 張獎賞卡 → ${aCard.name} 招式傷害 +${b}`, aIdx);
      formula.push({ sign: '+', value: b, label: `可爾妮的全力×${taken}` });
    }
  }
  // <<< v6672-korrina-full-power
  // ⭐⭐v6.409：**唯一的 clamp 點**（站長裁定：所有加減算完才不能低於 0）。
  //   ⚠ 這一行是本函式對外的保證：回傳的 damage 永遠 ≥ 0，呼叫端不必自己再夾一次。
  if (d < 0) d = 0;
  // ⚠v6.408：engine 主管線沿用「**加成後** > 0 才設這個旗標」（最終 0 時不設，
  //   讓中央 helper 之後還能補套）。延後／狙擊路徑照舊無條件設。
  if (!_engineMainline || d > 0) s = { ...s, _attackerActiveBonusDone: true } as GameState;
  return { damage: d, state: s, formula };
}

// v5.594 prevent-KO 收斂：受招式傷害昏厥前，查 TOOL_PREVENT_KO(倖存鍛鍊器)+PASSIVE_PREVENT_KO
//   (堅忍之軀/不朽身軀/勤奮之心/結實)。命中 → 該寶可夢留 leaveHP 不昏厥(道具型丟棄道具)，回傳新 state。
//   位置無關(active/bench 皆可，snipe 可 KO 備戰)；與引擎主管線(engine.ts wouldBeKO)inline 同邏輯，
//   分屬不同 KO 路徑(中央 helper / snipe-multi / clone-strike)不雙觸發。只在「招式傷害」昏厥語境呼叫。
export function applyPreventKOToVictim(   // ⭐v6.260 export：mega_decks olive-oil-distribute 用
  state: GameState,
  victim: CardInstance,
  victimCard: Card | undefined,
  defenderIdx: 0 | 1,
  baseDamage: number,
  pool: Map<string, Card>,
  /**
   * ⭐⭐⭐ v6.256【必填】這一下是不是「招式的傷害」。
   * 防 KO 成功時本函式會把 damage 改寫成「剩餘 HP = leaveHP」，那個差額就是
   * 「這隻寶可夢受到的招式的傷害」（官方 PTCG_RULES.md L1933-1934）。
   * 做成必填參數是為了強迫新的呼叫端回去讀卡面（Rule 28）—— v6.256 之前這三條
   * 呼叫端在防 KO 成功時全部提早 return，damageTakenLastOppTurn 一律漏記。
   */
  kind: DamageKind,
): { prevented: boolean; state: GameState } {
  if (baseDamage <= 0 || !victimCard) return { prevented: false, state };
  const defender = state.players[defenderIdx];
  const isActive = defender.active?.iid === victim.iid;
  const inPlay = isActive ? defender.active! : defender.bench.find(c => c.iid === victim.iid);
  if (!inPlay) return { prevented: false, state };
  // >>> v6522-prevent-ko-central
  // ⭐v6.522（站長 2026-10-10：「把兩份防止昏厥的套用程式碼合成一份」）：
  //   本函式只負責「找出這一隻、決定順序」，真正的套用全部交給 applyPreventKo（engine 主管線也呼叫同一支）。
  //   本路徑（狙擊／多目標／延後傷害）在招式效果裡面，無法暫停 ⇒ preventKoOrderDecision(…, canPause=false)。
  const jam = isToolsJammed(state, pool);
  const cand = preventKoCandidates(state, inPlay, victimCard, defenderIdx, isActive, baseDamage, pool, jam);
  const order = preventKoOrderDecision(cand, null, false) === 'ability' ? 'ability' : 'tool';
  const r = applyPreventKo(state, inPlay, victimCard, defenderIdx, isActive, baseDamage, pool,
    { kind, order, hp: effectiveHPInline(inPlay, pool, state), toolsJammed: jam });
  return { prevented: r.prevented, state: r.state };
  // <<< v6522-prevent-ko-central
}

// >>> v6522-prevent-ko-central
/** ⭐v6.522 第一個「會生效」的防昏厥道具（倖存鍛鍊器）。阻礙之塔由呼叫端判（toolsJammed）。查詢與套用共用這一支。 */
function firstPreventKoTool(inst: CardInstance, card: Card, baseDamage: number, pool: Map<string, Card>):
  { tool: CardInstance; toolCard: Card; leaveHP: number } | null {
  for (const t of getAllAttachedTools(inst)) {
    const tc = pool.get(t.cardId); if (!tc) continue;
    const fn = TOOL_PREVENT_KO.get(tc.name); if (!fn) continue;
    const r = fn(inst, card, baseDamage);
    if (r.prevent) return { tool: t, toolCard: tc, leaveHP: r.leaveHP };
  }
  return null;
}
/** ⭐v6.522 依卡面順序列出「有效、條件成立」的防昏厥特性（擲幣型要不要擲由套用端處理）。查詢與套用共用這一支。
 *   ⭐ v6.202 的特性有效判定（isAbilityHolderEffective，備戰依位置判）也只在這裡。 */
function preventKoAbilityList(state: GameState, inst: CardInstance, card: Card, ownerIdx: 0 | 1, isActive: boolean,
  baseDamage: number, pool: Map<string, Card>): Array<{ name: string; leaveHP: number }> {
  const out: Array<{ name: string; leaveHP: number }> = [];
  for (const ab of card.abilities ?? []) {
    const fn = PASSIVE_PREVENT_KO.get(ab.name); if (!fn) continue;
    if (!isAbilityHolderEffective(state, inst, card, ownerIdx, ab.name, isActive ? 'active' : 'bench', pool)) continue;
    const r = fn(inst, card, baseDamage);
    if (r.prevent) out.push({ name: ab.name, leaveHP: r.leaveHP });
  }
  return out;
}
/**
 * ⭐⭐⭐v6.522 防止昏厥的**唯一套用點**（engine 主管線與 effects 狙擊／多目標路徑都呼叫這一支）。
 *   呼叫端已確定「這一下會昏厥」；本函式依 order 先試道具或特性，成功就把 damage 寫成「剩餘 HP = leaveHP」。
 *   - 道具（倖存鍛鍊器）：丟棄道具＋道具丟棄 log（v5.518；v6.522 前狙擊路徑漏印這一行）。
 *   - 特性：擲幣型（堅忍之軀／不朽身軀）走 flipCoinsWithLog，反面繼續找下一個（含之後再試道具）。
 *   - opts.kind：要記「受到的招式的傷害」時傳 DamageKind；null ＝ 呼叫端自己記（engine 存活分支用絕對值記一次，不可重記）。
 *   - opts.hp：用哪個最大 HP 算剩餘（engine 沿用攻擊開始時算的 defenderHP，逐位元不變）。
 *   回傳 inst：成功時寫進盤面的那一隻（engine 要同步回它自己的 defenderState）。
 */
export function applyPreventKo(
  state: GameState, inPlay: CardInstance, victimCard: Card, defenderIdx: 0 | 1, isActive: boolean,
  baseDamage: number, pool: Map<string, Card>,
  opts: { kind: DamageKind | null; order: 'ability' | 'tool'; hp: number; toolsJammed: boolean;
    /** ⭐v6.771 自己的招式造成的傷害：倖存鍛鍊器（卡面「對手的」）不生效，特性只問沒寫「對手的」的。 */
    ownAttack?: boolean },
): { prevented: boolean; state: GameState; inst?: CardInstance } {
  const mkInst = (target: number): CardInstance => opts.kind
    ? withAttackDamageTaken(inPlay, inPlay.damage, target, opts.kind)
    : { ...inPlay, damage: target };
  const writeInst = (st: GameState, ni: CardInstance, discarded?: CardInstance): GameState =>
    updatePlayer(st, defenderIdx, p => {
      const discard = discarded ? [...p.discard, discarded] : p.discard;
      return isActive ? { ...p, active: ni, discard } : { ...p, bench: p.bench.map(c => c.iid === inPlay.iid ? ni : c), discard };
    });
  const tryTool = (st0: GameState): { prevented: true; state: GameState; inst: CardInstance } | null => {
    if (opts.toolsJammed || opts.ownAttack) return null;
    const hit = firstPreventKoTool(inPlay, victimCard, baseDamage, pool);
    if (!hit) return null;
    let ni = mkInst(Math.max(0, opts.hp - hit.leaveHP));
    if (ni.toolAttached?.iid === hit.tool.iid) ni = { ...ni, toolAttached: undefined };
    else if (ni.extraTools) ni = { ...ni, extraTools: ni.extraTools.filter(x => x.iid !== hit.tool.iid) };
    let s = writeInst(st0, ni, hit.tool);
    s = addLog(s, `${hit.toolCard.name}：${victimCard.name} 避免昏厥，剩餘 HP ${hit.leaveHP}！`, null);
    s = addToolDiscardLog(s, [hit.tool], pool, defenderIdx);
    return { prevented: true, state: s, inst: ni };
  };
  const tryAbility = (st0: GameState): { done: { prevented: true; state: GameState; inst: CardInstance } | null; state: GameState } => {
    let ws = st0;
    for (const a of preventKoAbilityList(st0, inPlay, victimCard, defenderIdx, isActive, baseDamage, pool)) {
      if (opts.ownAttack && !OWN_ATTACK_COVERED_ABILITIES.has(a.name)) continue;   // ⭐v6.771
      if (COIN_PREVENT_KO_ABILITIES.has(a.name)) {
        const cf = flipCoinsWithLog(ws, 1, a.name, defenderIdx);
        ws = cf.state;
        if (cf.heads === 0) continue;   // 反面：保留擲幣 log，繼續找下一個
      }
      const ni = mkInst(Math.max(0, opts.hp - a.leaveHP));
      let s = writeInst(ws, ni);
      s = addLog(s, `「${a.name}」啟動：${victimCard.name} 避免昏厥，剩餘 HP ${a.leaveHP}！`, null);
      return { done: { prevented: true, state: s, inst: ni }, state: s };
    }
    return { done: null, state: ws };
  };
  if (opts.order === 'ability') {
    const a = tryAbility(state); if (a.done) return a.done;
    const t = tryTool(a.state); if (t) return t;
    return { prevented: false, state: a.state };
  }
  const t = tryTool(state); if (t) return t;
  const a = tryAbility(state); if (a.done) return a.done;
  return { prevented: false, state: a.state };
}
// <<< v6522-prevent-ko-central

// >>> v6490-ko-target-after-attack-damage
/**
 * ⭐v6.490 「受到招式的傷害、已達昏厥」的寶可夢做昏厥結算（獎賞修正、無限之影、TOOL_ON_KO／on-KO 特性、奇跡之吻、終局）。
 *   原本是 dealAttackDamageToTarget 內聯的一段；抽出後 dealAttackDamageToTarget 與
 *   engine.drainPendingAttackKo（受害者被招式效果換到備戰區後才昏厥）共用同一份（Rule 38）。
 * @param targetNow 受害者實體（damage 已是含這一下的最終值）；必須在 actorIdx 的對手場上（戰鬥場或備戰區）。
 */
export function koTargetAfterAttackDamage(
  st: GameState, actorIdx: 0 | 1, targetNow: CardInstance, pool: Map<string, Card>,
  opts: { kind?: DamageKind; label: string; suffix?: string; onDamagedFired: boolean; attackerIid?: string;
    /** ⭐v6.520：受到這一下傷害時在戰鬥場（之後才被招式效果換到備戰區，例：頭蓋龍｜推倒）。
     *  卡面「在戰鬥場上受到…傷害而昏厥」的 on-KO 效果看的是受傷當下的位置（官方 Q&A：密勒頓被推倒換到備戰區後昏厥 ⇒ 光子纜線照樣發動）；
     *  移出場、奇跡之吻等與實際昏厥位置有關的處理仍以此刻位置為準。 */
    damagedWhileActive?: boolean; damageGroupBoard?: GameState },
): GameState {
  const kind = opts.kind ?? 'attack-damage';
  const label = opts.label;
  const _fSuffix = opts.suffix ?? '';
  const _onDamagedFired = opts.onDamagedFired;
  const dIdx = (1 - actorIdx) as 0 | 1;
  // >>> v6535-settle-holder-before-ko
  // ⭐v6.535（v6.534 審查 P3-1）：這一隻先前受到的招式傷害還有待結算的受傷觸發（_pendingOnDamaged）⇒ 昏厥離場前先結算
  //   （否則持有者離場後結算時找不到 ⇒ 幸運頭盔／扣殺能量等「即使昏厥也會觸發」的效果被吃掉）。
  if ((st._pendingOnDamaged ?? []).some(r => r.holderIid === targetNow.iid)) {
    st = settlePendingOnDamagedFor(st, targetNow.iid, pool);
    const d0 = st.players[dIdx];
    const re = d0.active?.iid === targetNow.iid ? d0.active : d0.bench.find(c => c.iid === targetNow.iid);
    if (!re) return st;
    targetNow = { ...re, damage: Math.max(re.damage, targetNow.damage) };
  }
  // <<< v6535-settle-holder-before-ko
  const defenderNow = st.players[dIdx];
  const targetIid = targetNow.iid;
  const isActive = defenderNow.active?.iid === targetIid;
  if (!isActive && !defenderNow.bench.some(c => c.iid === targetIid)) return st;
  const targetCard = pool.get(targetNow.cardId);
  const newDmg = targetNow.damage;
  // v5.934 無限之影中央收斂：受【對手】招式【傷害】KO(kind==='attack-damage' && dIdx!==actorIdx) → 本體+進化鏈回手;放指示物(attack-effect)/自傷不觸發
  const _isk = resolveInfiniteShadowKo(targetNow, pool, kind === 'attack-damage' && dIdx !== actorIdx && !_calmGroundBlocks(st, dIdx, pool), st, dIdx, isActive ? 'active' : 'bench');
  const ko: CardInstance[] = _isk.toDiscard;
  // v6.703（Claude 審查 P3-6）：沒有同批快照時用 st（本隻 KO 移除前、已套傷害的盤面）；舊版用的是出招前的 s0。
  // 單一目標時兩者在屬性／特性判定上等價（同一隻、其餘場面未變）；多目標一律由呼叫端傳 damageGroupBoard（站長裁定：同時判定）。
  const damageBoard = opts.damageGroupBoard ?? st;
  const _ko = koPrizesAdjusted(st, targetNow, targetCard, actorIdx, dIdx, pool, kind === 'attack-damage', opts.damageGroupBoard);
  st = _ko.state;
  const p = _ko.prizes;
  const players = [...st.players] as [PlayerState, PlayerState];
  const newDefender = { ...defenderNow, discard: [...defenderNow.discard, ...ko] };
  if (_isk.toHand.length > 0) newDefender.hand = [...defenderNow.hand, ..._isk.toHand];
  if (isActive) newDefender.active = null;
  else newDefender.bench = defenderNow.bench.filter(c => c.iid !== targetIid);
  players[dIdx] = newDefender;
  let s = addLog({ ...st, players }, `${label}：${targetCard?.name ?? '?'} 昏厥！${koPrizeLogText(p, _ko.held)}。${_fSuffix}`, null);
  if (_isk.toHand.length > 0) s = addLog(s, `無限之影：${targetCard?.name ?? '?'} 因對手招式的傷害【昏厥】→ 本體與進化來源卡放回手牌（附加能量/道具丟棄）`, dIdx);
  s = recordOppKO(s, dIdx, targetCard, 'attack', kind === 'attack-damage');
  // v5.495：被 KO 觸發附加道具 TOOL_ON_KO（沉重接力棒移能量 / 希望護身符抽牌）——
  //   中央 helper 原漏呼叫，導致狙擊/分配招式 KO 帶接力棒的寶可夢時能量直接消失。
  s = fireDefenderOnKO(s, dIdx, actorIdx, pool, targetNow, isActive || opts.damagedWhileActive === true, kind === 'attack-damage', _onDamagedFired, opts.attackerIid, damageBoard);   // ⭐v6.520 v6520-ko-damaged-while-active
  // ⭐v6.535（審查 P1-1 第二段）：on-KO 效果（炸裂針等）寫了終局 ⇒ 原本直接 return、這一下的取獎被吃掉 ⇒ 收回後照常取獎，終局交中央重判
  if (s.phase === 'game-over' && st.phase !== 'game-over') s = liftEndgameForOnKoV6361(s);
  if (s.phase === 'game-over') return s;
  // v5.830：對手戰鬥位被狙擊/延後傷害 KO → 攻擊方「奇跡之吻」擲幣+1(卡面「對手戰鬥寶可夢昏厥時」不分主傷害/狙擊)。
  //   ⭐v6.493：走中央入口；脆弱蛻殼讓獎賞為 0 時照擲但不加（B6）
  if (isActive) s = miracleKissOnActiveFaint(s, dIdx, pool, _ko.preventPrizeAll === true);
  // >>> v6535-no-bench-take-prize-first
  // ⭐v6.535（v6.534 審查 P2-1）：對手沒有備戰時原本直接寫終局、**不取獎** ⇒ 雙方同時取完的判定失真
  //   （官方 L622：雙方同時達成勝利條件時，依可否放置判定）。改成先取獎（與 engine 主管線 legacy 分支相同），再寫「沒有可上場的寶可夢」。
  if (isActive && newDefender.bench.length === 0) {
    s = addPendingPrize(s, actorIdx, p, pool);
    if (s.phase === 'game-over') return s;
    // ⭐v6.535（審查 P3-5）：補「沒有可上場的寶可夢，獲勝！」那一行（engine／drain／koAttackerAfterRetaliation 都有，這裡原本漏）
    s = addLog(s, `${defenderNow.name} 沒有可上場的寶可夢，${s.players[actorIdx].name} 獲勝！`, null);
    return { ...s, phase: 'game-over', winner: actorIdx, winReason: `${defenderNow.name} 沒有可上場的寶可夢` };
  }
  // <<< v6535-no-bench-take-prize-first
  return addPendingPrize(s, actorIdx, p, pool);
}
// <<< v6490-ko-target-after-attack-damage

// >>> v6492-attacker-retaliation-ko
/**
 * ⭐v6.492（站長裁定 2026-10-06：攻擊方被反擊打昏也改走中央的昏厥結算）
 *   攻擊方被「受到傷害時」的反擊（凸凸頭盔／龐克頭盔／奢華炸彈／豪邁炸彈／毒刺／扣殺能量／炸裂針…）打昏時，
 *   原本三處各自就地處理（engine 兩處、本檔 fireDefenderOnDamaged 一處），只給基本獎賞張數：
 *   ・沒有擲 波克基斯｜奇跡之吻（卡面「對手的戰鬥寶可夢昏厥時」不限原因）；
 *   ・沒有 🧮 獎賞卡算式那一行。
 *   ⇒ 一律交給 koTargetAfterAttackDamage（kind='ability-effect' ＝ 不是「受到對手招式的傷害」）：
 *   古舊能量／莉莉艾的珍珠／傳說的山頂／影藏／希望護身符等卡面寫「招式的傷害」的，照舊**不**套用。
 * @param damageBefore 這一輪反擊之前攻擊方身上的傷害；只有反擊真的讓它變多才處理
 *                     （避免把「自己招式的自傷」造成的昏厥誤當成反擊，那條由 v6.421 的終局流程負責）。
 */
export function koAttackerAfterRetaliation(
  st: GameState, atkIdx: 0 | 1, damageBefore: number, pool: Map<string, Card>, label: string = '反彈傷害',
): GameState {
  const a = st.players[atkIdx].active;
  if (!a || a.damage <= damageBefore) return st;
  const hp = effectiveHPInline(a, pool, st);
  if (!(hp > 0 && a.damage >= hp)) return st;
  const takerIdx = (1 - atkIdx) as 0 | 1;
  const loserName = st.players[atkIdx].name;
  let s = koTargetAfterAttackDamage(st, takerIdx, a, pool, { kind: 'ability-effect', label, onDamagedFired: false });
  if (s.phase === 'game-over' && st.phase !== 'game-over' && s.winner === takerIdx
      && !s.players[atkIdx].active && s.players[atkIdx].bench.length === 0) {
    s = addLog(s, `${loserName} 沒有可上場的寶可夢，${s.players[takerIdx].name} 獲勝！`, null);
  }
  return s;
}
// <<< v6492-attacker-retaliation-ko

// >>> v6549-attack-resolving
/**
 * ⭐v6.549：現在是不是「某個招式正在處理中」（含它開出的選擇視窗鏈）。
 *   判準沿用既有的宣告當時快照 _attackTimeFieldWideRetal：每次 ATTACK 都在效果開始前無條件設定、
 *   只在 applyAction 收尾「沒有待選視窗」時清除（v6357-field-wide-retal-snapshot-clear-wrapper）⇒ 範圍恰好等於一個招式的處理期間。
 *   （不另開一個 ATTACK 起點 hook ⇒ Rule 38。）
 */
export function isAttackResolving(st: GameState): boolean {
  return st._attackTimeFieldWideRetal !== undefined;
}
// <<< v6549-attack-resolving
export function dealAttackDamageToTarget(
  st: GameState,
  actorIdx: 0 | 1,
  targetIid: string,
  dmg: number,
  pool: Map<string, Card>,
  // >>> v6412-skip-def-effects-opt
  //   ⭐⭐⭐v6.412：`skipDefEffects` ＝ 卡面「這個招式的傷害不計算受傷寶可夢身上附加的效果」
  //   （跳躍扣殺／雙刃劍／出奇一擊…）。逐字鏡射 engine 主管線的 `!skipDefEffects` 闘：
  //   跳過免疫 guard、Block A、備戰減傷、下次被擊減傷（且**不消耗**）、變硬、傷害量門檻免疫、擲幣免傷。
  //   ⚠⚠ **不跳過攻擊方自己身上的效果**（官方 §18.E：「雖然招式『跳躍扣殺』不計算對手的
  //     戰鬥寶可夢身上的附加效果，但**會計算超級長耳兔ex自己身上的附加效果**」）
  //     ⇒ `applyAttackerActiveDamageBonuses` 照樣套。
  //   ⚠ 與 `noWeakness` 是兩件事：弱點・抵抗力不是「身上的附加效果」，engine 也分開兩個旗標。
  opts?: { kind?: DamageKind; label?: string; noWeakness?: boolean; skipDefEffects?: boolean;
    /** ⭐v6.549：招式進行中把目標打到 HP 0 時不當場昏厥，招式結束後才判（官方 L2198；目前只有侵蝕詛咒傳）。見 v6549-defer-effect-ko。 */
    deferKoDuringAttack?: boolean; damageGroupBoard?: GameState },
  // <<< v6412-skip-def-effects-opt
): GameState {
  const kind = opts?.kind ?? 'attack-damage';
  const _skipDef = opts?.skipDefEffects === true;   // ⭐v6.412
  const label = opts?.label ?? '攻擊';
  const dIdx = (1 - actorIdx) as 0 | 1;
  const defender = st.players[dIdx];
  if (!targetIid || dmg === 0) return st;
  const isActive = defender.active?.iid === targetIid;
  const target = isActive ? defender.active! : defender.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const targetCard = pool.get(target.cardId);
  // v4.979: 統一 — active + bench 都過 canApplyEffectToTarget
  //   bench: 對戰圓形 / 花之帷幔 / 太晶 / 中立中心 等
  //   active: 飛翔 / 要害斬 / 阿塞蘿拉 / 中立中心 / 精神防護 / 閃光屏障 / 熔岩牆 / 防護代碼 / 塗層攻擊
  //   注意：kind 透傳（snipe-variable 同時用於 attack-damage 跟 attack-effect — 飛來橫禍等放指示物）
  // v6.029：本 helper 的 kind='attack-effect' **僅用於「放置傷害指示物」語意**（悄聲加害／熬返／
  //   侵蝕詛咒／詛咒水滴／惡作劇之手／setOppActiveHPPost「放到剩 X HP」…）→ 對戰圓形應擋。
  //   ⚠新卡若是「非放指示物」的招式效果（換位/退化/丟道具/bounce），**請勿走本 helper**，
  //     否則會被對戰圓形誤擋；請直接呼叫 canApplyEffectToTarget 並傳 counterPlacement:false。
  //   （kind='attack-damage' 時對戰圓形本來就不擋，此旗標無作用。）
  // >>> v6415-immunity-guard-central
  // ⭐⭐⭐v6.415：傷害免疫的判準收斂成**一份** —— 中央閘 `resolveMultiTargetDamageGuard`
  //   （四層：中立中心 → 條件式完全免疫 PASSIVE_IMMUNITY → canApplyEffectToTarget
  //    → 擲幣型免疫），active 與 bench 兩邊都走它（IRON_RULES Rule 38）。
  //
  // 【修掉的真 bug】本函式原本是：guard 只用 `canApplyEffectToTarget`，
  //   然後**只在 `isActive` 時**補 `passiveImmunityDamageBlock` ＋ `passiveCoinImmunity`
  //   ⇒ **備戰目標完全不擲幣**。
  //   奇諾栗鼠ex｜順滑大衣「**這隻寶可夢**受到招式的傷害時，自己擲1次硬幣。若為正面，
  //   則這隻寶可夢不會受到那個傷害。」與 吉雉雞｜腎上腺費洛蒙（附【惡】能量時）
  //   卡面都**沒有**「在戰鬥場」⇒ 備戰也適用。
  //   實測（甲賀忍蛙ex｜分身連打 120，40 次）：
  //     ・奇諾栗鼠ex 在**戰鬥位** → 擲幣 40 次、免疫 21 次 ✅
  //     ・奇諾栗鼠ex 在**備戰**   → 擲幣 0 次、免疫 0 次、照吃 120 🔴
  //   而同樣打備戰的 `hitBenchAll` / `bench-hit-N` 兩條路徑**有**擲幣段
  //   ⇒ 典型的「判準多份、其中一份漏掉一層」（守衛安慰劑型態 11 的實害版）。
  //
  // ⚠ `skipDefEffects`（v6.412 契約）仍然整段跳過。
  // ⚠ `kind='attack-effect'`（放置傷害指示物）時中央閘自己只走第 3 層 —— 卡面寫的是
  //   「受到招式的**傷害**時」，放指示物不擲幣。這一點由中央閘的 `isDamage` 判斷，
  //   本函式不再自己分流。
  let guard: { blocked: boolean; reason: string };
  if (_skipDef) {
    guard = { blocked: false, reason: '' };
  } else {
    const _g = resolveMultiTargetDamageGuard(st, actorIdx, target, targetCard, pool, {
      isBench: !isActive, counterPlacement: true, kind,
      evalBoard: opts?.damageGroupBoard,   // ⭐v6.703 同批傷害／同批指示物：免疫看出招當下的場面
    });
    st = _g.state;   // ⚠ 擲幣會消耗亂數 ⇒ 必須把 state 接回來
    guard = { blocked: _g.blocked, reason: _g.reason };
  }
  // <<< v6415-immunity-guard-central
  if (guard.blocked) {
    const name = targetCard?.name ?? '?';
    // ⭐v6.535（審查 P3-1）：放置傷害指示物型（attack-effect）不是「傷害」⇒ 文案依 kind 區分
    return addLog(st, `${label}：${name} 因${guard.reason}${kind === 'attack-effect' ? '不受招式效果影響（不放置傷害指示物）' : '不受傷害'}`, actorIdx);
  }
  // v5.369：戰鬥位（active）的招式【傷害】要套弱點×2 + 抵抗力 + 攻擊方道具加成（猛攻手鐲等）。
  //   備戰位不計弱抗（卡面標準「備戰不計弱抗」）；放傷害指示物(kind='attack-effect',如飛來橫禍)
  //   也不套（指示物為 flat）。鏡射多目標 snipe resolver 的 active 公式（v5.153）。
  //   玩家回報：閃焰王牌ex 石榴石截擊 打弱火的 蜜集大蛇ex 沒 ×2（180→應 360）。
  let effDmg = dmg;
  /**
   * ⭐⭐⭐v6.239 這一次傷害的公式項。
   *
   * 這條路徑（狙擊／「先跑效果、最後才造成傷害」的延後範本）過去**完全沒有公式**：
   * 各個加減傷來源其實都已經算出「差多少」了（`applyAttackerActiveDamageBonuses` 甚至
   * 已經回傳 `formula`），只是被丟掉。⇒ 這裡把它們收起來，最後用**引擎那一份**
   * `composeAttackFormula` 組字串（同一支函式，不可能與主管線長不一樣）。
   * ⚠ 只在「對手戰鬥位的招式傷害」語境收集 —— 備戰不計弱抗、放指示物不是傷害，
   *   引擎主管線也從不為它們寫公式，這裡跟著一致。
   */
  const _formula: FormulaTerm[] = [{ sign: '=', value: dmg, label: '基礎' }];
  // v5.434：noWeakness — 卡面「這個招式的傷害不計算弱點・抵抗力」(整招 flat，如 重磅驟雨/橄欖石音波)。
  //   只略過弱點/抵抗/攻擊方道具加成；免疫(太晶/神秘石居/對戰圓形)與 KO 仍照走。
  // v5.517：收斂中央管線 — 戰鬥位招式傷害先套「攻擊方加成」(力量蛋白飲/烏栗/空手道王/
  //   化朗鎮/夠讚狗/伏特雷能量/PASSIVE_ATTACK_BONUS/攻擊道具)，與引擎主管線共用單一函式，
  //   weakness 前套。noWeakness 招式仍套這些加成(只略過弱抗，不略過 +N，鏡射引擎)。
  if (isActive && kind === 'attack-damage') {
    const _ab = applyAttackerActiveDamageBonuses(st, actorIdx, effDmg, pool);
    effDmg = _ab.damage;
    st = _ab.state;
    // ⭐v6.239 這些 + 項本來就算出來了（helper 一直有回傳 formula），只是過去被丟掉。
    for (const t of _ab.formula) _formula.push(t as FormulaTerm);
  }
  // >>> v6672-bench-damage-bonus
  // ⭐v6.672 M7 水箭龜｜增水泵：「只要這隻寶可夢在場上，自己的【水】寶可夢使用的招式，對對手的備戰寶可夢造成的傷害
  //   『+30』點。這個特性的效果不會重複。」⇒ 對手**備戰**的招式傷害（全站打備戰都走這一支）＋30，場上幾隻都只 +30。
  //   ⚠ 攻擊者屬性走中央有效屬性（雙重屬性／同步之軀等）；持有者特性此刻要有效。放指示物（attack-effect）不是傷害 ⇒ 不加。
  if (!isActive && kind === 'attack-damage' && effDmg > 0) {
    const _ap = st.players[actorIdx];
    const _atk = _ap.active;
    const _atkC = _atk ? pool.get(_atk.cardId) : undefined;
    if (_atk && hasEffectivePokemonType(st, actorIdx, _atk, _atkC, pool, 'Water')
        && [_atk, ..._ap.bench].some(x => _v6196HasEffAbilByInst(st, actorIdx, x, pool, '增水泵'))) {
      effDmg += 30;
      st = addLog(st, `「增水泵」啟動：${_atkC?.name ?? '?'} 對備戰寶可夢的招式傷害 +30`, actorIdx);
    }
  }
  // <<< v6672-bench-damage-bonus
  if (isActive && kind === 'attack-damage' && !opts?.noWeakness) {
    // v5.673：弱點+抵抗力統一走中央 applyWeakRes(原抵抗力仍用 raw pokemonType→漏小碎鑽雙屬性,收斂)。
    effDmg = applyWeakRes(opts?.damageGroupBoard ?? st, actorIdx, target, targetCard, effDmg, pool, _formula);
  }
  // v5.544：戰鬥位招式【傷害】套防守方減傷（中央 applyDefenderReductionsBlockA，與引擎主管線共用單一段）。
  //   修「狙擊/延後型招式(走中央函式)漏套鐵之防禦/全金屬實驗室/防護充能/果實道具等防守方減傷」。
  //   位置：弱抗後、on-damaged 反擊前（反擊量依減傷後傷害；減到 0 不觸發反擊）。
  if (isActive && kind === 'attack-damage' && effDmg > 0) {
    const _defP = st.players[dIdx];
    const _atkP = st.players[actorIdx];
    const _atkCardR = _atkP.active ? pool.get(_atkP.active.cardId) : undefined;
    if (_atkCardR && targetCard) {
      // ⭐v6.239 `_fm` 從 v5.544 起就一直被建出來又丟掉 —— 防守方的每一項減傷
      //   （鐵之防禦／守護之鐘／福祿果…）其實都在裡面。現在併進 `_formula`。
      const _fm: FormulaTerm[] = [];
      const _rr = applyDefenderReductionsBlockA(
        st, opts?.damageGroupBoard ?? st, _defP, _atkP, targetCard, _atkCardR, effDmg, _skipDef,   // ⭐v6.412 第 8 參數就是 skipDefEffects
        isToolsJammed(st, pool), dIdx, actorIdx, _fm, pool);
      st = _rr.workingState;
      effDmg = _rr.baseDamage;
      for (const t of _fm) _formula.push(t);
      // 減傷果實道具丟棄（福祿果/巧可果等 discardOnTrigger）
      if (_rr.defenseReduceToolToDiscard) {
        const _tool = _rr.defenseReduceToolToDiscard;
        st = updatePlayer(st, dIdx, p => {
          if (!p.active) return p;
          let act = p.active;
          if (act.toolAttached?.iid === _tool.iid) act = { ...act, toolAttached: undefined };
          else if (act.extraTools) act = { ...act, extraTools: act.extraTools.filter(x => x.iid !== _tool.iid) };
          return { ...p, active: act, discard: [...p.discard, _tool] };
        });
      }
      // damageReduceNextHit（下次被擊減傷）消耗 — 鏡射引擎 step 4（祭典樂舞首擊不消耗）
      const _dAct = st.players[dIdx].active;
      if (!_skipDef && effDmg > 0 && _dAct?.damageReduceNextHit) {   // ⭐v6.412（跳過時旗標也不消耗）
        const _drBefore = effDmg;
        effDmg = Math.max(0, effDmg - _dAct.damageReduceNextHit);
        // v5.900：狙擊/延後型路徑補寫「下次被擊減傷」log(此路徑只顯示最終傷害、無公式，原本傷害少了卻無任何說明；鏡射主引擎 formula「下次被擊減傷」項)
        const _drAmt = _drBefore - effDmg;
        if (_drAmt > 0) st = addLog(st, `${targetCard.name}：下次被擊減傷 -${_drAmt}`, dIdx);
        if (_drAmt > 0) _formula.push({ sign: '-', value: _drAmt, label: '下次被擊減傷' });  // ⭐v6.239 對齊 engine 的同名項
        if (!isFestivalDanceFirstAttack(st, actorIdx, pool)) {
          st = updatePlayer(st, dIdx, p => ({ ...p, active: p.active ? { ...p.active, damageReduceNextHit: undefined } : p.active }));
        }
      }
      // v5.886 變硬:最終傷害 ≤ N 歸 0(持續整回合,不消耗) — 鏡射引擎主路徑。
      const _dAct886 = st.players[dIdx].active;
      if (!_skipDef && effDmg > 0 && _dAct886?.blockAttackDamageIfLTEThisTurn != null && effDmg <= _dAct886.blockAttackDamageIfLTEThisTurn) {   // ⭐v6.412
        // v5.900：狙擊/延後型路徑補寫「變硬」免傷 log(原本傷害歸 0 卻無任何說明；鏡射主引擎 engine.ts 4848)
        st = addLog(st, `${targetCard.name} 因變硬效果，不受「${_dAct886.blockAttackDamageIfLTEThisTurn}」以下招式的傷害`, dIdx);
        // ⭐v6.239 對齊 engine 主管線的同名項
        _formula.push({ sign: '-', value: effDmg, label: `變硬(≤${_dAct886.blockAttackDamageIfLTEThisTurn}免傷)` });
        effDmg = 0;
      }
    }
  }
  // >>> v6413-self-penalty-bench
  // ⭐⭐⭐v6.413：招致削傷（吠／叫聲／大聲咆哮…）**不限目標位置** —— 卡面是
  //   「受到這個招式的寶可夢**使用招式的傷害**「-N」點」，沒有「對對手的戰鬥寶可夢」這一句。
  //   官方 §18.E 也明說那是**攻擊方自己身上**的附加效果（跳躍扣殺仍要扣）。
  //   戰鬥位那一份由 `applyAttackerActiveDamageBonuses` 內部套（它整體只對戰鬥位呼叫），
  //   這裡補**備戰**目標那一份，兩邊呼叫的是同一支中央 helper（Rule 38）。
  // ⚠ 站長裁定（2026-09-20）：一招打多隻時每一隻都扣、旗標只消耗一次
  //   （helper 用 `state._attackSelfPenalty` 實現）。
  // ⚠ `skipDefEffects` **不擋它**（§18.E）⇒ 這裡刻意沒有 `!_skipDef`。
  // ⚠ 備戰分支後面沒有任何加項 ⇒ 這裡直接夾 0 是安全的（不違反 v6.409 的「最後才 clamp」）。
  if (!isActive && kind === 'attack-damage' && effDmg > 0) {
    const _sp = applyAttackerSelfPenalty(st, actorIdx, effDmg, pool);
    if (_sp.amount > 0) {
      st = _sp.state;
      const _before = effDmg;
      effDmg = Math.max(0, _sp.damage);
      st = addLog(st, `${label}：${targetCard?.name ?? '?'} 受到的傷害 -${_sp.amount}（攻擊方受招致使傷害削減效果，${_before} → ${effDmg}）`, actorIdx);
    }
  }
  // <<< v6413-self-penalty-bench
  // v5.583：bench 受招式【傷害】→ 套防守方特性/場地減傷（捲牆/守護之鐘/齒輪塗層/凍原堡壘/
  //   自身 PASSIVE_DAMAGE_REDUCE 等）。active 已於上方 applyDefenderReductionsBlockA 處理，故只補 bench。
  //   收斂：與 hitBenchAll/hitBenchPickPost/snipe-multi 同一條 _applyBenchAbilityReduce。
  if (!_skipDef && !isActive && kind === 'attack-damage' && effDmg > 0 && targetCard) {   // ⭐v6.412
    const _rb = _applyBenchAbilityReduce(opts?.damageGroupBoard ?? st, target, targetCard, dIdx, actorIdx, pool, effDmg);
    if (_rb.amount !== effDmg && _rb.logs.length > 0) st = addLog(st, `${targetCard.name}：${_rb.logs.join('、')}`, null);
    effDmg = _rb.amount;
    if (_rb.toolToDiscard) { // v5.818：防具道具果實觸發 → 從備戰目標丟棄(KO 時已不再附著,不重複)
      const _td = _rb.toolToDiscard;
      st = updatePlayer(st, dIdx, pl => ({ ...pl, bench: pl.bench.map(b => b.iid === targetIid ? _stripBenchTool(b, _td.iid) : b), discard: [...pl.discard, _td] }));
    }
  }
  // v6.165：依傷害量判定的被動免疫（暴噬龜｜鐵壁硬殼）。狙擊/延後型招式對戰鬥位可以輕鬆
  //   超過 200（例：180 × 弱點 2 = 360），過去這條路徑用假值 1 探測 ⇒ 該特性完全失效。
  if (!_skipDef && kind === 'attack-damage' && effDmg > 0) {   // ⭐v6.412
    const _pdt = passiveImmunityByDamageAmount(st, actorIdx, target, targetCard, pool, effDmg, { isBench: !isActive });
    if (_pdt.blocked) {
      return addLog(st, `${label}：${targetCard?.name ?? '?'} ${_pdt.reason}`, actorIdx);
    }
  }
  // v5.599 受招式傷害擲幣免傷（躲藏高手/腎上腺費洛蒙）：active+bench 皆套（中央 helper 過去漏,只引擎主管線有）。
  if (!_skipDef && kind === 'attack-damage' && effDmg > 0) {   // ⭐v6.412
    const _ca = applyDefenderCoinAvoid(st, target, targetCard, dIdx, effDmg, pool);
    st = _ca.state;
    if (_ca.avoided) effDmg = 0;
  }
  // ⭐⭐⭐v6.238 記下「這一次對**對手戰鬥位**造成的招式傷害」（見 types.ts 的欄位說明）。
  //   位置：effDmg 已經是最終值（弱抗／減傷／免傷都套完），但還沒進 KO 判定 ⇒ 就算這一下
  //   把對手打昏、傷害指示物隨著卡片一起離場，數字仍然留得下來。
  //   ⚠ `actorIdx === st.activePlayerIndex` 這一關是必要的：本 helper 的「defender」是相對於
  //     傳進來的 actorIdx，自傷型招式會用 `dealAttackDamageToTarget(s, dIdx, 自己的iid, …)`
  //     反過來呼叫 —— 那時候 helper 眼中的「對手戰鬥位」其實是攻擊方自己，不可以計入。
  if (kind === 'attack-damage' && isActive && effDmg > 0 && actorIdx === st.activePlayerIndex) {
    st = { ...st, attackDamageToDefActive: (st.attackDamageToDefActive ?? 0) + effDmg };
  }
  /**
   * ⭐⭐⭐v6.239 傷害公式字串。**不新增任何一行 log** —— 只是把 `【…】` 接在
   * 這條路徑本來就會寫的那一行（未昏厥＝「造成 N 傷害」／昏厥＝「被擊倒！+N 張獎賞卡。」）後面，
   * 格式與引擎主管線逐字相同（同一支 `composeAttackFormula`）。
   *
   * ⚠ `attackFormulaReconstructs` 是硬性關卡：這條路徑上有少數免傷來源
   *   （擲幣免傷的特性、`passiveImmunityByDamageAmount`）沒有把自己寫成公式項，
   *   少一項就會印出「[130(基礎)] ×2(弱點) = 0」這種自相矛盾的算式。
   *   對不起來就**不印**（退回 v6.238 的樣子），絕不猜一個標籤把帳湊平。
   */
  const _formulaStr = (isActive && kind === 'attack-damage' && attackFormulaReconstructs(_formula, effDmg))
    ? composeAttackFormula(_formula, effDmg) : '';
  const _fSuffix = _formulaStr ? `【${_formulaStr}】` : '';
  // v5.435：active 受招式傷害 → 觸發防守方 on-damaged 反擊（扣殺能量/奢華炸彈/凸凸頭盔/
  //   龐克頭盔/還擊斧/反擊特性/警備濁霧）。共用 fireDefenderOnDamaged，與 snipe-multi 同一條。
  // v6.120：記下「這一次傷害有沒有跑過 on-damaged」，下方 fireDefenderOnKO 需要它
  //   才知道要不要跳過鏡射型道具（否則手持循環扇/幸運頭盔等會觸發兩次）。
  const _onDamagedFired = isActive && kind === 'attack-damage' && effDmg > 0;
  // >>> v6534-defer-effects-on-damaged
  // ⭐⭐⭐v6.534（站長 2026-10-12 裁定：受傷反擊整體移到招式效果之後；v6.533 已改 engine 主管線）：
  //   本中央傷害路徑（狙擊、選擇視窗型招式、POST 才造成傷害的招式）在**招式的效果裡**被呼叫 ⇒
  //   這一下沒有把目標打倒時，受傷觸發改記一筆 _pendingOnDamaged，招式效果全部結束後由 engine.settlePendingOnDamaged 結算。
  //   ⚠ 只限「攻擊方＝現在輪到的玩家」（自傷型招式反向呼叫本 helper 時不延後，行為不變）。
  //   ⚠ 這一下就把目標打倒（或觸發防昏厥）⇒ 照舊當場觸發後立刻結算昏厥（本路徑的昏厥本來就不延後；已知差異，見 changelog-internal）。
  const _v6534Defer = kind === 'attack-damage' && effDmg > 0 && actorIdx === st.activePlayerIndex && (() => {
    const t0 = isActive ? st.players[dIdx].active : st.players[dIdx].bench.find(c => c.iid === targetIid);
    if (!t0) return false;
    const hp0 = effectiveHPInline(t0, pool, opts?.damageGroupBoard ?? st);
    return !(hp0 > 0 && t0.damage + effDmg >= hp0);
  })();
  const qualifiedAtHit = opts?.damageGroupBoard && isActive && kind === 'attack-damage' && effDmg > 0 && targetCard
    ? fieldWideRetaliationAtHit(opts.damageGroupBoard, dIdx, target, targetCard, pool) : undefined;
  // >>> v6771-lethal-order-defer
  // ⭐v6.771：這一下會打倒戰鬥寶可夢、而牠「受到傷害時」的效果要先處理完（onDamagedBeforeKo）⇒ 與主管線相同：先記帳、暫留 HP 0，選完才判昏厥
  const _v6771LethalAsk = !_v6534Defer && isActive && kind === 'attack-damage' && effDmg > 0 && actorIdx === st.activePlayerIndex
    && !st._pendingAttackKo && isAttackResolving(st)
    && onDamagedBeforeKo(st, { aIdx: actorIdx, dIdx, holderIid: targetIid, attackerIid: st.players[actorIdx].active?.iid ?? null, baseDamage: effDmg }, pool, { groupHit: !!opts?.damageGroupBoard });
  // <<< v6771-lethal-order-defer
  if (_v6534Defer || _v6771LethalAsk) {
    st = { ...st, _pendingOnDamaged: [...(st._pendingOnDamaged ?? []), {
      aIdx: actorIdx, dIdx, holderIid: targetIid, attackerIid: st.players[actorIdx].active?.iid ?? null, baseDamage: effDmg,
      ...(isActive ? {} : { benchHit: true }),
      ...(qualifiedAtHit ? { fieldWideQualifiedAtHit: qualifiedAtHit } : {}),
      ...(st._attackTimeFieldWideRetal ? { fieldWide: st._attackTimeFieldWideRetal } : {}),
    }] };
  }
  // <<< v6534-defer-effects-on-damaged
  if (_onDamagedFired && !_v6534Defer && !_v6771LethalAsk) {
    const _ph0 = st.phase;
    st = fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool, qualifiedAtHit);
    // >>> v6535-lift-after-ondamaged
    // ⭐v6.535（審查 P1-1）：受傷反擊把攻擊方打昏而寫了終局 ⇒ 原本這裡直接 return ⇒ 防守方這一下的傷害與昏厥整個遺失、勝負判錯。
    //   ⇒ 收回 'playing'，讓這一下照常結算，終局交 applyActionImpl 末端 v6.361 中央重判（與 v6534-legacy-ko-lift 同型）。
    if (st.phase === 'game-over' && _ph0 !== 'game-over') st = liftEndgameForOnKoV6361(st);
    // <<< v6535-lift-after-ondamaged
  }
  // v5.980：anywhere 型受傷反擊(快掃拳返,卡面無「在戰鬥場」)在備戰被狙擊時也觸發(active 已走上方 fireDefenderOnDamaged)。
  if (!isActive && kind === 'attack-damage' && effDmg > 0 && !_v6534Defer) {
    const _bt = st.players[dIdx].bench.find(c => c.iid === targetIid);
    const _btCard = _bt ? pool.get(_bt.cardId) : null;
    if (_bt && _btCard?.abilities) {
      for (const ab of _btCard.abilities) {
        // ⭐v6.427：備戰 anywhere 型反擊原本**完全沒問**攻擊方豁免（連光之翼都沒有）⇒ 補中央判準
        if (ANYWHERE_RETALIATION.has(ab.name) && isAbilityHolderEffective(st, _bt, _btCard, dIdx, ab.name, 'bench', pool)
            && !isImmuneToOppAbilityEffect(st, dIdx, st.players[actorIdx].active, pool, true)) {
          const fn = PASSIVE_RETALIATION.get(ab.name);
          if (fn) {
            const _atkBefore = st.players[actorIdx].active?.damage ?? 0;
            st = fn(st, dIdx, pool, _bt);
            // ⭐v6.535（審查 P3-2）：攻擊方被反擊打昏 ⇒ 中央 koAttackerAfterRetaliation（v6.492 裁定；原本交 sanityKOSweep 簡化處理）
            const _ph1 = st.phase;
            st = koAttackerAfterRetaliation(st, actorIdx, _atkBefore, pool, ab.name);
            if (st.phase === 'game-over' && _ph1 !== 'game-over') st = liftEndgameForOnKoV6361(st);
          }
        }
      }
    }
  }
  // re-fetch（helper 可能消費還擊旗標 / 改 attacker 狀態）
  const defenderNow = st.players[dIdx];
  const targetNow = isActive ? defenderNow.active : defenderNow.bench.find(c => c.iid === targetIid);
  if (!targetNow) return st;
  const newDmg = targetNow.damage + effDmg;
  const hp = effectiveHPInline(targetNow, pool, opts?.damageGroupBoard ?? st);
  // >>> v6549-defer-effect-ko
  // ⭐v6.549（站長裁定第 10 項；官方 PTCG_RULES L2198：漸強波附 5 張水能量 → 侵蝕詛咒讓櫻花魚 HP 變 0 ⇒
  //   「應先處理招式『漸強波』造成的傷害，再處理櫻花魚的[昏厥]」）：
  //   招式進行中（isAttackResolving）由呼叫端表態 deferKoDuringAttack 的效果傷害 ⇒ 指示物照放、這裡不昏厥，
  //   排進 _pendingEffectKo，招式效果全部結束時由 engine.drainPendingEffectKo 重判（那時已回滿 HP ⇒ 不昏厥）。
  //   ⚠（審查 P3-1）只給「效果」傷害用：attack-damage 要先過下面的防昏厥（堅忍之軀等）⇒ 這裡排除，不可放寬。
  if (hp > 0 && newDmg >= hp && opts?.deferKoDuringAttack === true && kind !== 'attack-damage' && isAttackResolving(st)) {
    const players = [...st.players] as [PlayerState, PlayerState];
    const nd = { ...defenderNow };
    const upd = (c: CardInstance): CardInstance => c.iid === targetIid ? withAttackDamageTaken(c, c.damage, newDmg, kind) : c;
    if (isActive) nd.active = upd(targetNow); else nd.bench = defenderNow.bench.map(upd);
    players[dIdx] = nd;
    const q = st._pendingEffectKo ?? [];
    const s2: GameState = { ...st, players,
      _pendingEffectKo: q.some(e => e.targetIid === targetIid) ? q : [...q, { actorIdx, targetIid, kind, label }] };
    return addLog(s2, `${label}：在 ${targetCard?.name ?? '?'} 身上放置 ${Math.round(effDmg / 10)} 個傷害指示物（剩餘 HP 0 ⇒ 招式處理完後才判定昏厥）`, actorIdx);
  }
  // <<< v6549-defer-effect-ko
  if (hp > 0 && newDmg >= hp) {
    // v5.594 受招式傷害昏厥前查 prevent-KO（堅忍之軀/倖存鍛鍊器等）；命中則留 HP 不昏厥
    if (kind === 'attack-damage') {
      const _pk = applyPreventKOToVictim(st, targetNow, targetCard, dIdx, effDmg, pool, kind);
      if (_pk.prevented) return _pk.state;
      if (_v6771LethalAsk) st = _pk.state;
    }
    if (_v6771LethalAsk) {
      const ps = [...st.players] as [PlayerState, PlayerState];
      ps[dIdx] = { ...ps[dIdx], active: withAttackDamageTaken(targetNow, targetNow.damage, newDmg, kind) };
      const me = st._attackTimeAttacker ?? st.players[actorIdx].active;
      return addLog({ ...st, players: ps, _pendingAttackKo: { aIdx: actorIdx, dIdx, victimIid: targetIid, attackerIid: me?.iid,
        attackerCardId: me?.cardId ?? '', baseDamage: effDmg, peakTypeInst: target, effectKey: '', afterKoKeys: [] } },
        `${label}：對 ${targetCard?.name ?? '?'} 造成 ${effDmg} 傷害${_fSuffix}`, actorIdx);
    }
    // ⭐v6.490：昏厥結算段抽成 koTargetAfterAttackDamage（引擎延後結算「被效果換到備戰區的受害者」共用同一支）
    return koTargetAfterAttackDamage(st, actorIdx, { ...targetNow, damage: newDmg }, pool,
      { kind, label, suffix: _fSuffix, onDamagedFired: _onDamagedFired, damageGroupBoard: opts?.damageGroupBoard });
  }
  const players = [...st.players] as [PlayerState, PlayerState];
  const newDefender = { ...defenderNow };
  // v5.780：累計「受到的招式傷害」(超級赫拉克羅斯ex|重裝角擊)。引擎主管線僅 active 主傷害記錄,
  //   狙擊/多目標傷害(走此中央 helper,含【備戰】)過去漏記 → §17.44.E 案2「備戰受傷後上場」誤算。
  //   只記攻擊傷害(attack-damage),放傷害指示物(attack-effect)非「受到傷害」不計;END_TURN 已含 bench reset。
  // ⭐v6.256：改走 withAttackDamageTaken（newDmg − targetNow.damage === effDmg ⇒ 逐位元同 v6.255）。
  if (isActive) newDefender.active = withAttackDamageTaken(targetNow, targetNow.damage, newDmg, kind);
  else newDefender.bench = defenderNow.bench.map(c => c.iid === targetIid ? withAttackDamageTaken(c, c.damage, newDmg, kind) : c);
  players[dIdx] = newDefender;
  // ⭐v6.535（審查 P3-1）：放置傷害指示物型（attack-effect，例：夢妖魔｜刺殺魔法）寫「放置 N 個傷害指示物」
  if (kind === 'attack-effect') return addLog({ ...st, players }, `${label}：在 ${targetCard?.name ?? '?'} 身上放置 ${Math.round(effDmg / 10)} 個傷害指示物`, actorIdx);
  return addLog({ ...st, players }, `${label}：對 ${targetCard?.name ?? '?'} 造成 ${effDmg} 傷害${_fSuffix}`, actorIdx);
}

/**
 * v5.446：單一共用「狙擊對手 1 隻備戰」helper（原 v2640/v2650/v2750/v3700 各有一份近乎
 *   相同的 snipeOneOppBenchPost，差別只在 exOnly filter 與 log 文字 → 收斂成此超集）。
 *   開 opp-bench-choose picker → wave3a-snipe-bench resolver（備戰傷害，不計弱抗）。
 * @param exOnly 只能選對手的 ex 寶可夢（閃電急襲等）。
 */
export function snipeOneOppBenchPost(amount: number, label: string, exOnly: boolean = false): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const bench = state.players[dIdx].bench;
    if (bench.length === 0) {
      return addLog(state, `${label}：對手備戰區無寶可夢`, aIdx);
    }
    // v5.996：exOnly 限「寶可夢【ex】」。⚠opp-bench-choose picker（UI/AI）只認 params.validIids，
    //   會忽略 pending 的 filter 欄 → 必須用 validIids 過濾，否則 exOnly 形同虛設（可打非 ex）。
    const validIids = exOnly
      ? bench.filter(b => isPokemonExCard(_pool.get(b.cardId))).map(b => b.iid)   // ⭐v6.403 收斂
      : bench.map(b => b.iid);
    if (validIids.length === 0) {
      return addLog(state, `${label}：對手備戰區沒有可選目標${exOnly ? '（限【ex】寶可夢）' : ''}`, aIdx);
    }
    const s = addLog(state, `${label}：選 1 隻對手備戰寶可夢，受到 ${amount} 點傷害${exOnly ? '（限【ex】）' : ''}`, aIdx);
    return withPending(s, {
      type: 'opp-bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'wave3a-snipe-bench',
      params: { amount, label, validIids },
    });
  };
}

regR('snipe-variable', (st, actorIdx, selectedIids, params, pool) => {
  // v5.385：改為呼叫中央 dealAttackDamageToTarget（行為不變）。
  let s = st;
  let dmg = (params?.damage as number) ?? 0;
  const label = (params?.label as string) ?? '遠程攻擊';
  const kind = ((params?.kind as DamageKind) ?? 'attack-damage');
  // ⭐ v6.342：params.perCounter ＝「傷害依**選定目標**身上的傷害指示物數而定」
  //   （甲賀忍蛙ex｜隱密斬：「對手的1隻寶可夢受到那隻寶可夢身上放置的傷害指示物的數量×30點傷害」）
  //   —— 目標選好之前算不出數字，只能在 resolver 內算；其餘路徑（params.damage）完全不受影響。
  const perCounter = params?.perCounter as number | undefined;
  if (typeof perCounter === 'number') {
    const dIdx = (1 - actorIdx) as 0 | 1;
    const d = s.players[dIdx];
    const tgt = d.active?.iid === selectedIids[0] ? d.active : d.bench.find(c => c.iid === selectedIids[0]);
    const n = damageCounterCount(tgt);
    dmg = n * perCounter;
    s = addLog(s, `${label}：目標身上 ${n} 個傷害指示物 × ${perCounter} → ${dmg} 點傷害`, actorIdx);
  }
  return dealAttackDamageToTarget(s, actorIdx, selectedIids[0], dmg, pool, { kind, label });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38u v1.71 H 標第 16 波 — bench-count × multiplier + 能量/手牌 multiplier（~11 張）
//
// Helpers:
//   selfBenchMultiplyPre(base, per, label) — 自己備戰數 × per
//   oppBenchMultiplyPre(base, per, label) — 對手備戰數 × per
//   bothBenchMultiplyPre(base, per, label) — 雙方備戰數總和 × per
// 特殊：
//   熔岩蝸牛ex|大地灼燒 — 雙方牌庫頂各 1 張丟棄，其中能量張數 × 140
//   薩戮德|叢林鞭打 — 自身能量全部收回手牌 → +80（AI 永遠吃加成）
//   吞食獸|張大嘴 — 若自身能量 > 對手戰鬥能量 → +160
//   三海地鼠ex|三色炮 — 自動從手牌丟最多 3 張能量卡，對 opp active 造成 × 60
//   賽富豪ex|淘金潮 — 自動從手牌丟棄全部基本能量，× 50
//   雪童子|驚嚇 — 20 + 對手手牌隨機 1 張回對手牌庫並重洗
// ══════════════════════════════════════════════════════════════════════════════

function selfBenchMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const count = state.players[aIdx].bench.length;
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：自己備戰 ${count} 隻 → ${dmg}`, aIdx), damage: dmg };
  };
}

// v6.061：export 供 M6 批次2 卡檔復用（原為 local，行為完全未變）
// ══════════════════════════════════════════════════════════════════════════════
// v6.061 中央收斂：以下 3 個 helper 原本分散在卡檔（v2347 / v2490）為 local function，
//   M6 批次2 需要復用 → **逐字搬到中央並 export**，原卡檔改 import（刪掉 local 版）。
//   逐字搬移＝行為與 log 字串完全不變，既有卡的 test 斷言不受影響。
// ══════════════════════════════════════════════════════════════════════════════
export function chooseOppPokemonDamage(state: GameState, aIdx: 0 | 1, damage: number, label: string) {
  const dIdx = 1 - aIdx as 0 | 1;
  const d = state.players[dIdx];
  if (!d.active && d.bench.length === 0) return addLog(state, `${label}：對手場上無寶可夢`, aIdx);
  return withPending(addLog(state, `${label}：選擇對手 1 隻寶可夢造成 ${damage} 傷害`, aIdx), {
    type: 'opp-poke-choose', actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-variable',
    params: { damage, label, kind: 'attack-damage' },
  });
}

export function chooseOppBenchDamage(state: GameState, aIdx: 0 | 1, damage: number, label: string) {
  const dIdx = 1 - aIdx as 0 | 1;
  if (state.players[dIdx].bench.length === 0) return addLog(state, `${label}：對手無備戰寶可夢`, aIdx);
  return withPending(addLog(state, `${label}：選擇對手 1 隻備戰寶可夢造成 ${damage} 傷害`, aIdx), {
    type: 'opp-bench-choose', actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-variable',
    params: { damage, label, kind: 'attack-damage' },
  });
}

export function prizesConditionPre(
  base: number,
  bonus: number,
  side: 'self' | 'opp',
  comparison: 'gte' | 'lte' | 'eq',
  threshold: number,  // 比對的張數（注意：「剩餘獎賞」= prizes.length；「已獲得獎賞」= 6 - prizes.length）
  measureType: 'remaining' | 'taken',
  label: string,
): AttackPreFn {
  return (state, aIdx, _pool) => {
    const targetIdx = side === 'self' ? aIdx : (1 - aIdx) as 0 | 1;
    const remaining = state.players[targetIdx].prizes.length;
    const value = measureType === 'remaining' ? remaining : (6 - remaining);
    let cond = false;
    if (comparison === 'gte') cond = value >= threshold;
    else if (comparison === 'lte') cond = value <= threshold;
    else cond = value === threshold;
    const dmg = cond ? base + bonus : base;
    const s = addLog(state, `${label}：${side === 'self' ? '自方' : '對方'}${measureType === 'remaining' ? '剩餘' : '已獲得'}獎賞 ${value} 張 → ${cond ? `+${bonus}` : '不增傷'} = ${dmg}`, aIdx);
    return { state: s, damage: dmg };
  };
}

export function oppBenchMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const count = state.players[dIdx].bench.length;
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：對手備戰 ${count} 隻 → ${dmg}`, aIdx), damage: dmg };
  };
}

export function bothBenchMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const count = state.players[aIdx].bench.length + state.players[dIdx].bench.length;
    const dmg = base + per * count;
    return { state: addLog(state, `${label}：雙方備戰 ${count} 隻 → ${dmg}`, aIdx), damage: dmg };
  };
}

// 裹蜜蟲|朋友之環 — 自己備戰數 × 20
regPre('裹蜜蟲|朋友之環', selfBenchMultiplyPre(0, 20, '朋友之環'));

// 厄鬼椪 碧草面具|鬼返 — 20 + 對手備戰數 × 20
regPre('厄鬼椪 碧草面具|鬼返', oppBenchMultiplyPre(20, 20, '鬼返'));

// 捷拉奧拉|鬥戰雷電 — 20 + 對手備戰數 × 20
regPre('捷拉奧拉|鬥戰雷電', oppBenchMultiplyPre(20, 20, '鬥戰雷電'));

// 骨紋巨聲鱷|閃焰獨唱會 — 60 + 雙方備戰數 × 20
regPre('骨紋巨聲鱷|閃焰獨唱會', bothBenchMultiplyPre(60, 20, '閃焰獨唱會'));

// 太樂巴戈斯ex|聯盟擊 — 後攻第一回合不可使用；否則 自己備戰數 × 30
// v3.877：state.turn 只在後攻方 END_TURN 才 +1（engine.ts:5737），state.turn===1 涵蓋雙方第 1 動作回合。
//   後攻方第 1 動作回合 = aIdx !== firstPlayerIdx && state.turn === 1
//   原 `state.turn === 1 + state.firstPlayerIdx` 算出 turn=1 或 2 — firstPlayerIdx=1 時誤把 turn=2 當後攻 1st。
regPre('太樂巴戈斯ex|聯盟擊', (state, aIdx, _pool) => {
  const isSecondPlayerFirstTurn =
    aIdx !== state.firstPlayerIdx && state.turn === 1;
  if (isSecondPlayerFirstTurn) {
    return { state: addLog(state, '聯盟擊：後攻第一回合無法使用，招式失敗', aIdx), damage: 0 };
  }
  const count = state.players[aIdx].bench.length;
  const dmg = count * 30;
  return { state: addLog(state, `聯盟擊：自己備戰 ${count} 隻 → ${dmg}`, aIdx), damage: dmg };
});

// 熔岩蝸牛ex|大地灼燒 — 雙方牌庫頂各 1 張丟棄，其中能量張數 × 140，基礎 140
regPre('熔岩蝸牛ex|大地灼燒', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const topA = state.players[aIdx].deck[0];
  const topB = state.players[dIdx].deck[0];
  let energyCount = 0;
  if (topA) {
    const c = pool.get(topA.cardId);
    if (c?.supertype === 'Energy') energyCount++;
  }
  if (topB) {
    const c = pool.get(topB.cardId);
    if (c?.supertype === 'Energy') energyCount++;
  }
  const dmg = 140 + energyCount * 140;
  return { state: addLog(state, `大地灼燒：雙方牌庫上方各丟棄 1 張，其中能量卡 ${energyCount} 張 → ${dmg}`, aIdx), damage: dmg };
});
regPost('熔岩蝸牛ex|大地灼燒', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const players = [...state.players] as [PlayerState, PlayerState];
  let s = state;
  const _bgDiscarded: CardInstance[] = [];
  for (const idx of [aIdx, dIdx] as (0 | 1)[]) {
    const p = players[idx];
    if (p.deck.length === 0) continue;
    const top = p.deck[0];
    _bgDiscarded.push(top);
    players[idx] = { ...p, deck: p.deck.slice(1), discard: [...p.discard, top] };
  }
  s = { ...s, players };
  return addLog(s, `大地灼燒：雙方牌庫上方 1 張丟入棄牌區：${joinCardNames(_bgDiscarded, pool)}`, aIdx);
});

// 薩戮德|叢林鞭打 — 卡面：「若希望，將這隻寶可夢身上附加的能量卡全部放回手牌，增加80點傷害。」
//   v3.26 修：原實裝「自身有能量 → 必收 + 必加 +80」(AI 永遠吃加成)，違反卡面「若希望」。
//   借殼 binary-yes-no：玩家可選擇是否收回所有能量。
ATTACK_PRE_DISCARD_CHOICE.set('薩戮德|叢林鞭打', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 80, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢身上附加的能量卡全部放回手牌，增加 80 點傷害？（無能量也可，+80 照給）',
  choiceYesLabel: '是（+80 傷害 + 全能量回手）',
  choiceNoLabel: '否（保留能量）',
  verb: 'return-to-hand', // 卡面：「將能量卡全部放回手牌」
  optInPay: { payMax: null, scope: 'attacker', verb: 'return-to-hand' }, // v5.992
});
regPre('薩戮德|叢林鞭打', (state, aIdx, _pool, action) => {
  // v5.992 中央收斂 resolveOptInPayment：opt-in 即使 0 能量固定加傷 +80 照給（Wilson 裁定）；
  //   付出（全能量回手）移到 PRE（宣告時付出），原 regPost 刪除。
  const pay = ATTACK_PRE_DISCARD_CHOICE.get('薩戮德|叢林鞭打')!.optInPay!;
  const blocked = _calmGroundBlocks(state, aIdx, _pool); // v5.986 平穩境地：能量無法放回手牌
  const r = resolveOptInPayment(state, aIdx, _pool, action, '叢林鞭打', pay, { aiDefault: 'opt-in', blockPayment: blocked });
  if (!r.optedIn) return { state: addLog(r.state, '叢林鞭打：選「否」 → 80 傷害（保留能量）', aIdx), damage: 80 };
  // v5.994 Wilson 裁定：付出與加傷獨立 → 平穩境地擋回手時,能量留身但加傷仍照給。
  if (r.paymentBlocked) return { state: addLog(r.state, '叢林鞭打：對手場上有【平穩境地】，能量無法放回手牌，依裁定仍 +80 → 160', aIdx), damage: 160 };
  if (r.paidCount === 0) return { state: addLog(r.state, '叢林鞭打：身上無能量，依裁定仍 +80 → 160', aIdx), damage: 160 };
  return { state: addLog(r.state, '叢林鞭打：選「是」 → 收回自身能量 → 80+80 = 160', aIdx), damage: 160 };
});

// 吞食獸|張大嘴 — 若自身能量 > 對手出場能量 則 +160，基礎 10
regPre('吞食獸|張大嘴', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  // v5.676：卡面「能量的數量」= 能量單位數(個)，非卡張數 → host-aware（火箭隊能量=2、燃火進化=3 等）
  const selfE = att ? countAttachedEnergyAsUnits(att, pool, state, aIdx) : 0;
  const defE = def ? countAttachedEnergyAsUnits(def, pool, state, dIdx) : 0;
  const bonus = selfE > defE ? 160 : 0;
  const dmg = 10 + bonus;
  return { state: addLog(state, `張大嘴：自能量 ${selfE} vs 對手 ${defE}${bonus ? ' +160' : ''} → ${dmg}`, aIdx), damage: dmg };
});

// 三海地鼠ex|三色炮 — 從手牌丟最多 3 張能量卡，對對手 1 隻寶可夢造成 ×60 傷害
//   卡面（資料庫驗證 SV5K 9795/10210）：「從自己的手牌將最多 3 張能量卡丟棄，
//   對對手的 1 隻寶可夢，造成其張數×60 點傷害。[在備戰區不計算弱點・抵抗力。]」
//
// v2.242 升級為 opp-poke-choose（不再簡化為「直接打 active」）：
//   1. PRE 不算傷害（damage=0），讓主流程不自動套用到 active
//   2. POST 自動從手牌取最多 3 張能量丟棄（候選同型基本/特殊能量計入；player 選擇空間有限）
//   3. 開 opp-poke-choose pending，玩家任選 1 隻對手寶可夢，clone-strike-multi-hit
//      自動處理戰鬥場弱抗 / 備戰不計弱抗 / KO 流程
regPre('三海地鼠ex|三色炮', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// ⭐v6.771（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）：張數（0～3）與丟哪幾張由玩家在出招前選（與 盔甲鳥｜鋼鐵利刃 同一個視窗）；沒帶答覆（AI／借招）＝最多張。
ATTACK_PRE_DISCARD_CHOICE.set('三海地鼠ex|三色炮', { min: 0, max: 3, scope: 'hand-energy', baseDamage: 0, damagePerEnergy: 60 });
regPost('三海地鼠ex|三色炮', (state, aIdx, pool, action) => {
  const handEnergies = state.players[aIdx].hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');
  const chosen = action?.discardedEnergyIids;
  const toDiscard = (chosen === undefined ? handEnergies : handEnergies.filter(c => chosen.includes(c.iid))).slice(0, 3);
  const discardedCount = toDiscard.length;
  if (discardedCount === 0) {
    return addLog(state, handEnergies.length === 0 ? '三色炮：手牌沒有能量卡' : '三色炮：沒有丟棄能量卡', aIdx);
  }
  const discardIids = new Set(toDiscard.map(c => c.iid));
  let s = updatePlayer(state, aIdx, p => ({
    ...p,
    hand: p.hand.filter(c => !discardIids.has(c.iid)),
    discard: [...p.discard, ...toDiscard],
  }));
  s = addLog(s, `三色炮：丟棄手牌 ${discardedCount} 張能量`, aIdx);
  // 開 opp-poke-choose
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = s.players[dIdx];
  if (!def.active && def.bench.length === 0) return s;
  const dmg = discardedCount * 60;
  s = addLog(s, `三色炮：選對手 1 隻寶可夢造成 ${dmg} 傷害（戰鬥場套弱抗、備戰不計）`, aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'clone-strike-multi-hit',
    params: { dmg, label: '三色炮' },
  });
});

// 賽富豪ex|淘金潮 — 自動從手牌丟棄全部基本能量，× 50
regPre('賽富豪ex|淘金潮', (state, aIdx, pool) => {
  const basics = state.players[aIdx].hand.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  });
  const count = basics.length;
  const dmg = count * 50;
  return { state: addLog(state, `淘金潮：丟棄 ${count} 張基本能量${count ? `：${joinCardNames(basics, pool)}` : ''} → ${dmg}`, aIdx), damage: dmg };
});
regPost('賽富豪ex|淘金潮', (state, aIdx, pool) => {
  return updatePlayer(state, aIdx, p => {
    const discarded: CardInstance[] = [];
    const kept: CardInstance[] = [];
    for (const c of p.hand) {
      const card = pool.get(c.cardId);
      if (card?.supertype === 'Energy' && card.subtype === 'Basic') discarded.push(c);
      else kept.push(c);
    }
    return { ...p, hand: kept, discard: [...p.discard, ...discarded] };
  });
});

// 雪童子｜驚嚇 — v6.065：卡面是「在不看正面的情況下，從對手的手牌**選擇**1張，
//   查看那張卡的正面後放回對手的牌庫並重洗」→ 玩家盲選，不是隨機。
regPost('雪童子|驚嚇', oppReturnChosenConcealedToDeckPost(1, '驚嚇'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38v v1.72 H 標第 17 波 — self-discard-N-energy post-attack（26 張）
//
// Helpers:
//   selfDiscardNEnergyPost(n, label) — 攻擊後自身丟 N 張能量（從後往前取）
//   selfDiscardAllEnergyPost(label)  — 攻擊後自身丟全部能量
//
// 全都對應「選擇 N 個這隻寶可夢身上附加的能量，將其丟棄」／「全部丟棄」的招式後效。
// AI sim 與 UI 預設都自動從後往前丟（最近附加的優先丟），夠用又不影響重要先附能量。
// ══════════════════════════════════════════════════════════════════════════════

function selfDiscardNEnergyPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att || att.energyAttached.length === 0) return state;
    const attName = pool.get(att.cardId)?.name ?? '?';
    const discardCount = Math.min(n, att.energyAttached.length);
    let s = addLog(state, `${label}：${attName} 丟棄 ${discardCount} 個能量`, aIdx);
    return updatePlayer(s, aIdx, p => {
      if (!p.active) return p;
      const remaining = p.active.energyAttached.slice(0, p.active.energyAttached.length - discardCount);
      const discarded = p.active.energyAttached.slice(p.active.energyAttached.length - discardCount);
      return { ...p, active: { ...p.active, energyAttached: remaining }, discard: [...p.discard, ...discarded] };
    });
  };
}

// v6.343：export 供 M6a 批次3 卡檔復用（索爾迦雷歐｜流星閃衝、鳳王｜神聖之息）。原為 local，行為完全未變。
export function selfDiscardAllEnergyPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att || att.energyAttached.length === 0) return state;
    const attName = pool.get(att.cardId)?.name ?? '?';
    let s = addLog(state, `${label}：${attName} 丟棄全部能量（${att.energyAttached.length} 個）`, aIdx);
    return updatePlayer(s, aIdx, p => {
      if (!p.active) return p;
      const discarded = p.active.energyAttached;
      return { ...p, active: { ...p.active, energyAttached: [] }, discard: [...p.discard, ...discarded] };
    });
  };
}

// v5.398：以上「選擇 N 個能量丟棄」(純 cost) 已移至檔末 SELF_DISCARD_UNITS_BATCH 表 → units + picker。

// ── 全部自身能量 ─────────────────────────────────────────────────────────────
regPost('閃電鳥|十萬伏特', selfDiscardAllEnergyPost('十萬伏特'));
regPost('燈火幽靈|燃燒盡', selfDiscardAllEnergyPost('燃燒盡'));
regPost('倫琴貓ex|伏特強襲', selfDiscardAllEnergyPost('伏特強襲'));
regPost('齒輪怪|高級光束', selfDiscardAllEnergyPost('高級光束'));
regPost('蒼炎刃鬼ex|紫水晶激怒', selfDiscardAllEnergyPost('紫水晶激怒'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38w v1.73 H 標第 18 波 — 綜合（coin+discard+status 等，~10 張）
//
// Helpers:
//   coinHeadsOppDiscardEnergyPost(label) — 正面時對手戰鬥寶可夢隨機丟 1 個能量
//   coinTripleHeadsPre(base, b1, b2, b3, label) — 3 硬幣，正面次數 1/2/3 各加 b1/b2/b3
// ══════════════════════════════════════════════════════════════════════════════

function coinHeadsOppDiscardEnergyPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const r = flipCoinsWithLog(state, 1, label, aIdx);
    if (!r.heads) return addLog(r.state, `${label}：反面 → 無追加效果`, aIdx);
    // v5.973：正面 → 走中央 discardOppActiveEnergyPost(攻擊方以 picker 選哪張 + attack-effect 免疫 gate),
    //   取代原「自動丟末張」(卡面皆為「選擇1個…能量丟棄」,玩家應有選擇權;gate 本已有,選擇權缺)。
    return discardOppActiveEnergyPost(label, 'any')(addLog(r.state, `${label}：正面`, aIdx), aIdx, pool);
  };
}

function coinTripleHeadsPre(base: number, b1: number, b2: number, b3: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const r = flipCoinsWithLog(state, 3, label, aIdx);
    const bonus = r.heads === 3 ? b3 : r.heads === 2 ? b2 : r.heads === 1 ? b1 : 0;
    const dmg = base + bonus;
    return {
      state: addLog(r.state, `${label}：${r.heads}/3 次正面 → 基礎 ${base} + ${bonus} = ${dmg} 傷害`, aIdx),
      damage: dmg,
    };
  };
}

// ── Coin-heads-opp-discard-energy (6 張) ─────────────────────────────────────
regPost('鬼斯|神秘光束', coinHeadsOppDiscardEnergyPost('神秘光束'));
regPost('角金魚|潮旋', coinHeadsOppDiscardEnergyPost('潮旋'));
regPost('伊裴爾塔爾|破壞光束', coinHeadsOppDiscardEnergyPost('破壞光束'));
regPost('鑽角犀獸|破壞之角', coinHeadsOppDiscardEnergyPost('破壞之角'));
regPost('火爆猴|掃腿', coinHeadsOppDiscardEnergyPost('掃腿'));
regPost('火伊布|破壞火', coinHeadsOppDiscardEnergyPost('破壞火'));

// ── 貓鼬斬|連斬 (10+, 3 硬幣正面 1/2/3 次各 +20/+50/+80) ─────────────────────
regPre('貓鼬斬|連斬', coinTripleHeadsPre(10, 20, 50, 80, '連斬'));

// ── 瑪狃拉|冰雹爪 (70, 丟棄自身全部能量，麻痺對手) ───────────────────────────
regPost('瑪狃拉|冰雹爪', (state, aIdx, pool) => {
  let s = selfDiscardAllEnergyPost('冰雹爪')(state, aIdx, pool);
  return statusPost('paralyzed')(s, aIdx, pool);
});

// ── 自爆磁怪|強勁磁場 (80, 混亂 + 下回合無法撤退) ───────────────────────────
regPost('自爆磁怪|強勁磁場', (state, aIdx, pool) => {
  let s = statusPost('confused')(state, aIdx, pool);
  return defCantRetreatNextPost()(s, aIdx, pool);
});

// ── 紅蓮鎧騎|紅蓮引爆：丟棄自身全部火能量 → 對手備戰 1 隻 180 傷害 ───────────
// 有火能量才能觸發；若對手備戰 0 則不進 pendingSelection
regPre('紅蓮鎧騎|紅蓮引爆', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  if (!att) return { state, damage: 0 };
  const fireCount = att.energyAttached.filter(e => energyProvidesType(att, e, 'Fire', pool)).length; // v5.683 host-aware(古舊/稜鏡等視為火)
  // ⭐v6.771（站長 2026-12-27 判定第 10 題；手冊 C-18 FAQ2）：卡面只寫「全部丟棄」、沒寫「則這個招式失敗」
  //   ⇒ 借用時身上沒有【火】能量，後面照做（180 照樣造成）。
  if (fireCount === 0) return { state: addLog(state, '紅蓮引爆：身上沒有【火】能量可以丟棄', aIdx), damage: 0 };
  return { state: addLog(state, `紅蓮引爆：丟棄 ${fireCount} 張火能量`, aIdx), damage: 0 };
});
regPost('紅蓮鎧騎|紅蓮引爆', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  if (!att) return state;
  // 先丟棄火能量
  // v6.343 中央收斂：與 皮卡丘｜雷電落（「將這隻寶可夢身上附加的【雷】能量卡全部丟棄」）
  //   逐字同措辭 ⇒ 共用 selfDiscardAllEnergyOfTypePost（同一支 host-aware 判準）。
  let s = selfDiscardAllEnergyOfTypePost('Fire', '紅蓮引爆')(state, aIdx, pool);
  // 然後 opp-bench-choose 選 1 隻打 180
  const dIdx = (1 - aIdx) as 0 | 1;
  if (s.players[dIdx].bench.length === 0) {
    return addLog(s, '紅蓮引爆：對手無備戰寶可夢，無法施傷', aIdx);
  }
  return withPending(s, {
    type: 'opp-bench-choose',
    actorIdx: aIdx,
    sourcePlayerIdx: dIdx,
    minCount: 1,
    maxCount: 1,
    effectKey: 'snipe-variable',
    params: { damage: 180, label: '紅蓮引爆' },
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38x v1.74 H 標第 19 波 — swap + discard-multiply + KO 綜合（10 張）
//
// Helpers / Resolvers:
//   regR('opp-swap-dmg') — 對手備戰互換到戰鬥場，並對新上場寶可夢施傷（含 KO 串聯）
//   registerSelfDiscardMultiply(key, spec) — ATTACK_PRE_DISCARD_CHOICE + regPre 一鍵註冊
//     scope='attacker'；支援 typeFilter（'all'/'basic'/EnergyType）
// ══════════════════════════════════════════════════════════════════════════════

regR('opp-swap-dmg', (st, actorIdx, iids, params, pool) => {
  const dIdx = (1 - actorIdx) as 0 | 1;
  const defender = st.players[dIdx];
  const oldActive = defender.active;
  if (!oldActive || defender.bench.length === 0) return st;
  const benchIdx = defender.bench.findIndex(c => c.iid === iids[0]);
  if (benchIdx < 0) return st;
  const dmg = (params?.damage as number) ?? 0;
  const label = (params?.label as string) ?? '';
  // v5.995 fail-safe：被選備戰目標若免疫招式效果（化隱等）→ 不互換（正常已被 validIids 擋，防繞過）。
  {
    const _tg = canApplyEffectToTarget(st, actorIdx, defender.bench[benchIdx], pool.get(defender.bench[benchIdx].cardId), 'attack-effect', pool, { isBench: true, counterPlacement: false });  // v6.028 互換≠放指示物`
    if (_tg.blocked) return addLog(st, `${label}：${_tg.reason}（此備戰寶可夢不可被選為互換目標）`, actorIdx);
  }
  const newActiveOrig = defender.bench[benchIdx];
  const newActiveCard = pool.get(newActiveOrig.cardId);
  const oldActiveName = pool.get(oldActive.cardId)?.name ?? '?';
  const newActiveName = newActiveCard?.name ?? '?';

  // swap first — v2.08：離開戰鬥場清狀態旗標
  const newBench = [...defender.bench];
  newBench[benchIdx] = clearActiveEffects(oldActive);
  // v3.812：preserve justPlaced + playedFromHand（位置交換不該清除剛打出 flag）
  let newDefender = { ...defender, active: { ...newActiveOrig }, bench: newBench };
  let s: GameState = { ...st };
  let players = [...s.players] as [PlayerState, PlayerState];
  players[dIdx] = newDefender;
  s = addLog({ ...s, players }, `${label}：${oldActiveName} 回備戰，${newActiveName} 上場`, null);

  if (dmg <= 0) return s;

  // v5.995 收斂：「然後，新上場的寶可夢受到 N 點傷害」— 新上場者此時已是戰鬥寶可夢，
  //   招式傷害須計弱點/減傷道具/傷害免疫/有效 HP，KO 結算（獎賞+on-KO 特性+補位）全走中央
  //   dealAttackDamageToTarget（對齊 v5.387 forceOppSwapThenDamage / v5.960 狙擊收斂）。
  //   舊 inline 直加 damage：漏弱點×2、漏減傷道具、漏傷害免疫。
  if (!newDefender.active) return s;
  return dealAttackDamageToTarget(s, actorIdx, newDefender.active.iid, dmg, pool, { kind: 'attack-damage', label });
});

// ── swap-opp + dmg (3 張) ────────────────────────────────────────────────────
// 共用 pre：不造成戰鬥寶可夢傷害（傷害在 resolver 中施加）
// v5.825：中央「改放/移動傷害指示物到對手目標」管線 — source-first(依 Q2758:來源照樣移除,
//   目標免疫則僅不放置)。removeFromSource 一律執行;target 過 canApplyEffectToTarget(kind),未擋才放置。
export function relocateOwnCounterToOpp(
  state: GameState, aIdx: 0 | 1, sourceIid: string, targetIid: string,
  amount: number, kind: 'attack-effect' | 'ability-effect', label: string,
  pool: Map<string, Card>,
): GameState {
  if (amount <= 0) return state;
  const dIdx = (1 - aIdx) as 0 | 1;
  // 目標須存在(通常對手戰鬥位)
  const opp = state.players[dIdx];
  const isActive = opp.active?.iid === targetIid;
  const target = isActive ? opp.active! : opp.bench.find(b => b.iid === targetIid);
  if (!target) return state; // 無合法目標 → 招式無效果(來源不移除)
  // 1. 一律從來源(自方 active/bench)移除 amount(clamp 0)
  let s = updatePlayer(state, aIdx, p => ({
    ...p,
    active: p.active?.iid === sourceIid ? { ...p.active, damage: Math.max(0, p.active.damage - amount) } : p.active,
    bench: p.bench.map(b => b.iid === sourceIid ? { ...b, damage: Math.max(0, b.damage - amount) } : b),
  }));
  s = markDamageCounterMovedFrom(s, sourceIid);  // v5.947 來源指示物是被移動(非治療)→不算 healedThisTurn
  // 2. 目標免疫 gate(化隱/純樸=attack-effect;光之翼=ability-effect)。被擋 → 來源已移除,不放置。
  // v6.029：把自己身上的傷害指示物「改放」到對手身上，對目標而言就是「被放置傷害指示物」→ 對戰圓形應擋。
  const g = canApplyEffectToTarget(s, aIdx, target, pool.get(target.cardId), kind, pool, { isBench: !isActive, counterPlacement: true });
  if (g.blocked) {
    return addLog(s, `${label}：${pool.get(target.cardId)?.name ?? '?'}｜${g.reason}（來源指示物已移除,不放置於此目標）`, aIdx);
  }
  // 3. 放到目標
  s = updatePlayer(s, dIdx, p => ({
    ...p,
    active: p.active?.iid === targetIid ? { ...p.active, damage: p.active.damage + amount } : p.active,
    bench: p.bench.map(b => b.iid === targetIid ? { ...b, damage: b.damage + amount } : b),
  }));
  return addLog(s, `${label}：移轉 ${amount} 點傷害指示物`, aIdx);
}

export function oppPokemonImmuneToAttackEffect(
  state: GameState, aIdx: 0 | 1, iid: string, pool: Map<string, Card>,
): { blocked: boolean; reason: string; name: string } {
  // v5.809：對手寶可夢被招式效果(bounce/退化/換位…)鎖定前的免疫述詞 — 化隱/純樸等不受招式效果(含 bench)。
  const dIdx = (1 - aIdx) as 0 | 1;
  const dp = state.players[dIdx];
  const inst = dp.active?.iid === iid ? dp.active : (dp.bench.find(b => b.iid === iid) ?? null);
  if (!inst) return { blocked: false, reason: '', name: '?' };
  // v6.028：本述詞的所有 caller 都是「非放指示物」的招式效果（回手/回牌庫、丟特殊能量、
  //   強制留下…）→ 恒傳 counterPlacement:false，對戰圓形不該擋這些。
  //   ⚠若未來有「放置傷害指示物」的效果想做免疫判定，**不要**用本述詞（會 fail-open），
  //   請直接呼叫 canApplyEffectToTarget 並傳 counterPlacement:true。
  const g = canApplyEffectToTarget(state, aIdx, inst, pool.get(inst.cardId), 'attack-effect', pool, { isBench: dp.active?.iid !== iid, counterPlacement: false });
  // ⚠ DefenseCheckResult 是 union：`reason` 只存在於 blocked:true 那一支。
  //   `g.blocked ? g.reason : ''` 與原本的 `g.reason ?? ''` 逐值等價（未擋下時原本就是 undefined ?? ''）。
  return { blocked: g.blocked, reason: g.blocked ? g.reason : '', name: pool.get(inst.cardId)?.name ?? '?' };
}

/**
 * ⭐ v6.344 中央出口：「從對手的**所有**進化的寶可夢身上，各移除 1 張『進化卡』使其退化。」
 *
 * 逐字同措辭的兩張卡共用本支（差別只在被移除的進化卡去哪裡）：
 *   ・太陽伊布ex｜阿賽斯特萊石 —— 將移除的卡放回對手的**牌庫**並重洗（dest='deck'）
 *   ・太陽伊布｜奇跡璨耀（M6a 058/103）—— 將移除的卡放回對手的**手牌**（dest='hand'）
 * ⚠ Rule 38：v155_attacks.ts 的第二份實作已於本版移除（登錄一併搬到這裡），禁再抄回去。
 *
 * ⚠ 「各移除 **1 張**」＝只退**一層**，不是退到基礎。
 * ⚠⚠ 「是不是進化的寶可夢」一律問 `devolvableLayers`（＝實際進化堆疊深度），
 *   **不可**用卡面 stage 推論 —— v6.330：神奇糖果（凱西→胡地，中間沒有勇基拉）與
 *   「進化寶可夢被直接放置於場上」（燈火幽靈｜亮光增長等）兩種情形卡面 stage 都會騙人。
 *   （舊 v155 版以 stage 選 target、再靠 buildDevolvedInstance 回 null 兜底 ⇒ 結果一樣但
 *     log 的隻數會多算；本版改成選 target 時就問對述詞。）
 * ⚠⚠ 免疫閘**逐隻各過一次**（化隱／純樸…），走中央 `oppPokemonImmuneToAttackEffect`
 *   （內部已處理 isBench，並帶 counterPlacement:false —— 退化不是「放置傷害指示物」，
 *    對戰圓形不該擋，見 v6.028；舊 v155 版的 active 分支漏傳，與同段 bench 分支不一致）。
 *   被擋的那一隻只是**不退化**，其餘照退。`scripts/test-devolve-attack-hidden-immunity.mjs` 在守。
 * ⚠⚠ dest='hand' 的卡還要過【平穩境地】（美納斯）閘 —— 那張卡管的是「場上的卡放回**手牌**」，
 *   回牌庫不在它的射程內。**閘不在本 helper 裡**：effects.ts 不可以 import
 *   ./effects/cards/v3001_g3_wave3 的 symbol（scripts/anti-pattern-lint.mjs 的反向 edge 規則，
 *   module-init 循環 TDZ）⇒ 判準（中央的 `isReturnToHandBlockedByCalmGround`）由**卡檔**套用，
 *   與站上所有「場上的卡回手牌」的卡（念力土偶｜退化光線 等）完全一致。
 *   ⚠ 新增 dest='hand' 的卡時**務必**在卡檔補這一閘。
 */
export function devolveAllOppEvolvedPost(label: string, dest: 'hand' | 'deck'): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const dp0 = state.players[dIdx];
    // 先抓 iid 快照：退化只改 cardId/堆疊，不動位置，所以 iid 在整段迴圈內都有效。
    const targetIids = [dp0.active, ...dp0.bench]
      .filter((c): c is CardInstance => !!c && devolvableLayers(c) >= 1)
      .map(c => c.iid);
    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無進化寶可夢`, aIdx);

    let s = state;
    let done = 0;
    for (const iid of targetIids) {
      const dp = s.players[dIdx];
      const target = dp.active?.iid === iid ? dp.active : dp.bench.find(b => b.iid === iid);
      if (!target || devolvableLayers(target) < 1) continue;
      const g = oppPokemonImmuneToAttackEffect(s, aIdx, iid, pool);
      if (g.blocked) { s = addLog(s, `${label}：${g.name}｜${g.reason}（不退化）`, aIdx); continue; }
      const dv = buildDevolvedInstance(target, 1, s, pool);
      if (!dv) continue;
      const oldName = pool.get(target.cardId)?.name ?? '?';
      const newName = pool.get(dv.devolved.cardId)?.name ?? '?';
      s = updatePlayer(s, dIdx, p => ({
        ...p,
        active: p.active?.iid === iid ? dv.devolved : p.active,
        bench: p.bench.map(b => (b.iid === iid ? dv.devolved : b)),
        ...(dest === 'hand'
          ? { hand: [...p.hand, ...dv.removedCards] }
          : { deck: [...p.deck, ...dv.removedCards] }),
      }));
      s = addLog(s, `${label}：對手 ${oldName} 退化為 ${newName}（移除的進化卡放回對手的${dest === 'hand' ? '手牌' : '牌庫'}）`, aIdx);
      done++;
    }
    if (done === 0) return s;
    // 「放回對手的牌庫」⇒ 要重洗（放回手牌的那一型卡面沒有重洗）。
    if (dest === 'deck') s = updatePlayer(s, dIdx, p => ({ ...p, deck: shuffle([...p.deck]) }));
    return addLog(s, `${label}：對手共 ${done} 隻進化寶可夢退化`, aIdx);
  };
}

// 太陽伊布ex｜阿賽斯特萊石 — 0 傷 + 對手所有進化寶可夢退化（進化卡回對手牌庫並重洗）
//   v6.344：登錄從 v155_attacks.ts 搬來這裡（與中央 helper 同一處，禁兩地各一份）。
regPre('太陽伊布ex|阿賽斯特萊石', (state) => ({ state, damage: 0 }));
regPost('太陽伊布ex|阿賽斯特萊石', devolveAllOppEvolvedPost('阿賽斯特萊石', 'deck'));

export function oppSwapDmgPost(dmg: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const defender = state.players[dIdx];
    if (!defender.active || defender.bench.length === 0) {
      return addLog(state, `${label}：對手無備戰寶可夢，無法互換`, aIdx);
    }
    // v5.995 C-05 方向修正（官方判例 §17.3.D 催眠貘｜強行入眠）：
    //   「選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換」的效果對象是【被選的備戰寶可夢】——
    //   原戰鬥位的「不受招式效果」（化隱/純樸等）不擋互換（v5.333 舊 gate 方向相反 → 移除）。
    //   免疫 gate 收斂到目標端：備戰候選過 canApplyEffectToTarget(isBench) — 免疫招式效果的
    //   備戰寶可夢不可被選為互換目標（同老大的指令 validIids 過濾模式）。
    const validIids = defender.bench
      // v6.028：互換位置不是「放置傷害指示物」→ 對戰圓形不該擋（filter 與上面 resolver 的
      //   fail-safe 必須同步，否則會變成 picker 列得出來但點了無效）。
      .filter(b => !canApplyEffectToTarget(state, aIdx, b, pool.get(b.cardId), 'attack-effect', pool, { isBench: true, counterPlacement: false }).blocked)
      .map(b => b.iid);
    if (validIids.length === 0) {
      return addLog(state, `${label}：對手備戰寶可夢皆不受招式效果影響，無法互換`, aIdx);
    }
    let s = addLog(state, `${label}：選擇對手備戰 1 隻與戰鬥場互換`, aIdx);
    return withPending(s, {
      type: 'opp-bench-choose',
      actorIdx: aIdx,
      sourcePlayerIdx: dIdx,
      minCount: 1,
      maxCount: 1,
      effectKey: 'opp-swap-dmg',
      params: { damage: dmg, label, validIids },
    });
  };
}

regPre('大嘴娃|誘導敲詐', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('大嘴娃|誘導敲詐', oppSwapDmgPost(30, '誘導敲詐'));

regPre('裹蜜蟲|蜜糖捕捉器', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('裹蜜蟲|蜜糖捕捉器', oppSwapDmgPost(70, '蜜糖捕捉器'));

regPre('勇士雄鷹|拖出', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('勇士雄鷹|拖出', oppSwapDmgPost(40, '拖出'));

// ── self-discard-multiply (3 張) ─────────────────────────────────────────────
type DiscardMultiplyFilter = 'all' | 'basic' | EnergyType;

// v4.71: EnergyType → 中文 tag map，給基本能量 name fallback 判斷用
//   原因：基本能量 JSON 沒有 pokemonType 欄位（只有 supertype/subtype/name），
//   單看 c.pokemonType === typeFilter 永遠 false。
//   solution: 基本能量靠 name 含「【鋼】」「【火】」等 tag 判定。
const TYPE_TO_TAG: Record<string, string> = {
  Fire: '【火】', Water: '【水】', Grass: '【草】', Lightning: '【雷】',
  Psychic: '【超】', Fighting: '【鬥】', Darkness: '【惡】', Metal: '【鋼】',
  Fairy: '【妖】', Dragon: '【龍】', Colorless: '【無】',
};

/**
 * ⭐⭐⭐ v6.349 中央出口：「選 N 個能量丟棄」型招式的**唯一**候選述詞。
 *
 * `ATTACK_PRE_DISCARD_CHOICE` 的 picker（`+page.svelte` 的 `getDiscardableEnergies`）與
 * `registerSelfDiscardMultiply` 的 `regPre` 以前**各寫一份**，判準不同：
 *   ・picker ＝ host-aware 的 `energyProvidesType`（古舊能量視為全屬性、稜鏡附[基礎]視為全屬性…）
 *   ・regPre ＝ `card.pokemonType === type` 或卡名含【X】（**看不到**古舊／稜鏡／新衝天）
 * ⇒ 玩家在 picker 選得到、引擎卻不認。v6.349 實測（`__m6a/probe_energy_2.mjs`）：
 *   ・鳳王｜紅蓮之翼（min=max=1）身上 1 古舊 + 1 基本【火】，**只選古舊** ⇒
 *     log 寫「紅蓮之翼：丟棄 **0** 個能量 → 130」，古舊能量原封留在身上、130 照給（白嫖）。
 *   ・巨鉗螳螂ex｜十字破壞（per=120, max=2）身上 1 古舊 + 1 基本【鋼】兩張都選 ⇒
 *     只丟 1 張、傷害 **120**；換成兩張基本【鋼】則是 **240**。玩家看到的候選與實際倍率差一半。
 *   ・四季鹿｜落葉衝撞 選稜鏡能量（附於[基礎]四季鹿 ⇒ 視為【草】）⇒ 同樣丟 0 個。
 *
 * 方向依卡面：這些卡寫的是「【火】能量」「【鋼】能量卡」——**沒有「基本」二字** ⇒
 * 依官方規則看的是「這張能量**現在提供什麼屬性**」，古舊／稜鏡等當然算 ⇒ 兩端都用 host-aware。
 * 卡面寫「**基本**能量卡」的（電擊魔獸｜電壓錘）才走 `basicOnly`（實測兩端本來就一致）。
 *
 * ⚠ 兩個條件**正交**：`basicOnly` 篩「卡片本身是基本能量卡」，`type` 篩「視為某屬性」。
 *   同時給 = 兩者都要滿足（卡面「基本【水】能量」型）。
 * ⚠ 兩個條件都沒給（卡面只寫「能量」）⇒ 一律是候選，**不**額外檢查 supertype ——
 *   維持既有 typeFilter='all' 的行為（附加區裡的非能量卡照樣被「全部丟棄」帶走）。
 */
export function preDiscardEnergyEligible(
  host: { cardId: string } | null | undefined,
  e: { cardId: string },
  pool: Map<string, Card>,
  opts: { basicOnly?: boolean; type?: EnergyType | null },
): boolean {
  if (!opts.basicOnly && !opts.type) return true;
  const ec = pool.get(e.cardId);
  if (!ec) return false;
  if (opts.basicOnly && !(ec.supertype === 'Energy' && ec.subtype === 'Basic')) return false;
  if (opts.type && (!host || !energyProvidesType(host, e, opts.type, pool))) return false;
  return true;
}
setFixedDiscardRules({ eligible: preDiscardEnergyEligible, unitCounter: energyUnitCounter });

/**
 * ⭐⭐⭐ v6.398 中央出口：「這隻寶可夢**身上附加的【X】能量卡**」的唯一述詞（單位＝**張**）。
 *
 * 【為什麼要有這一支】站長 v6.398 回報：超級噴火龍Xex｜烈獄狂火X（卡面「將自己的場上寶可夢
 * 身上附加的任意數量的【火】能量卡丟棄，造成其**張數**×90點傷害」）**丟不掉新衝天能量**。
 * 追下去發現 picker 端（+page.svelte 的 getDiscardableEnergies）自 v6.349 起已經走
 * host-aware 的 preDiscardEnergyEligible → energyProvidesType，但**手寫的 regPre**（不走
 * registerSelfDiscardMultiply 這條 factory 的卡）各自留著一份
 * 「pokemonType === 'X' 或卡名含【X】」的舊判準 ⇒ 玩家在 picker 勾得到、引擎卻不認：
 * 勾了新衝天 ⇒ 丟 0 張、傷害 0。
 *
 * ⚠⚠ 單位是「**卡**」不是「能量的個數」（站長 v6.398 裁示，同型：火箭隊的超夢ex｜擦除球
 *   「將…能量**卡**丟棄，增加其**張數**×60」）：新衝天能量附於【2階進化】雖然視為提供 **2 個**
 *   所有屬性的能量，但它終究只是 **1 張卡** ⇒ 只算 1 張、只加 1 倍。
 *   ⇒ 本述詞回傳的是**卡的清單**，呼叫端一律取其長度；要算「能量的**數量**」請改用
 *     countEnergyTypeHostAware / totalEnergyUnits（那是另一個維度，別混用）。
 *
 * ⚠ 篩選一律 host-aware：同一張新衝天能量附在【2階進化】身上算【火】，附在【基礎】身上
 *   只算【無】⇒ 沒有 host 就答不出來（稜鏡、燃火、火箭隊、古舊同理）。
 */
export function hostEnergyCardsOfType(
  host: CardInstance | null | undefined,
  type: EnergyType,
  pool: Map<string, Card>,
): CardInstance[] {
  if (!host) return [];
  return host.energyAttached.filter(e => energyProvidesType(host, e, type, pool));
}

/**
 * ⭐⭐⭐ v6.398：「這隻寶可夢身上**附有**【X】能量卡」的唯一述詞。
 * ⚠ 必須呼叫 hostEnergyCardsOfType（Rule 38：同一判準只能有一份）——
 *   不可以在這裡再寫一次 some(...)，否則突變只改得到其中一邊。
 */
export function hostHasEnergyType(
  host: CardInstance | null | undefined,
  type: EnergyType,
  pool: Map<string, Card>,
): boolean {
  return hostEnergyCardsOfType(host, type, pool).length > 0;
}

// v6.063：export 供 M6 批次4 卡檔復用（原為 local，行為完全未變）
// ═════════════════════════════════════════════════════════════════════════════
// ⭐⭐⭐ v6.407 自身能量「付出」的中央管線（登記 → engine 單點執行）
//
// 【問題】玩家回報：超級雷電獸ex｜狂暴噴射打 330，身上的伏特【雷】能量沒有 +20。
//   根因：付出（丟能量）寫在 ATTACK_PRE 裡，而伏特加成是傷害計算時讀
//   `attacker.active.energyAttached` 算的 ⇒ 那時能量已經不在身上。
//
// 【官方裁定】招式結算是**三段**，不是兩段：
//   ① 傷害計算與造成 → ② 招式效果（含丟自己的能量）→ ③ 受傷時的特性／道具
//   ・①→②：`PTCG RULES/PTCG_RULES.md` §17.46.D（粉碎箭 vs 凍原堡壘）：
//     「在因招式「粉碎箭」的效果丟棄…能量之前，就會先計算招式的傷害」
//     ＋伏特【雷】能量的官方 Q&A（閃電鳥｜十萬伏特：丟光能量仍然 +60，
//     「會在造成招式傷害後，才丟棄…能量卡」）
//   ・②→③：§17.46.A（螺旋關節 vs 甲殼刺：能量已放回手牌 ⇒ 甲殼刺選不到）、
//     §17.46.D（夾尾巴逃跑 vs 甲殼刺）、§17.22.A（幸運頭盔 vs 脅迫獸牙）
//   ⇒ 甲殼刺／手持循環扇在招式自丟能量後「撲空」是**正確行為**，不是 bug。
//
// 【收斂】PRE 只**登記**要付出什麼（不動狀態），engine 在「傷害造成後、
//   龐克頭盔反擊與 KO 結算之前」單點 flush。這樣：
//   ・傷害管線（伏特加成、弱點、防守減傷）讀到的是**能量還在身上**的盤面 ⇒ 符合①
//   ・甲殼刺／受傷道具看到的是**已經付出完**的盤面 ⇒ 符合③
//   ・ATTACK_POST 看到的狀態與以前完全相同（都是已付出）⇒ 現有 POST 不受影響
//
// ⚠⚠ 退化點是 **v6.367**（站長裁定六-9）不是 v5.992：v5.992 把付出搬到 PRE 時，
//   傷害管線讀的還是 PRE **之前**的 attacker 快照 ⇒ 加成意外正確；
//   v6.367 把「PRE 造成的差異疊回快照」之後才暴露出來（實測 v6.366：390；v6.406：330）。
//   ⚠ v6.367 本身是對的（卡面寫「在造成傷害前…」的效果要生效），**不要去動它**；
//     要改的是「付出根本不該在 PRE 執行」。
// ═════════════════════════════════════════════════════════════════════════════

/** v6.407 付出方式（與 `OptInPaySpec.verb` 同一組）。 */
export type AttackEnergyPayVerb = 'discard' | 'return-to-hand' | 'return-to-deck';

/**
 * ⭐⭐⭐ v6.407：**登記**一筆自身能量付出（不動狀態）。
 *
 * 呼叫端只要把原本「從 active 移除 ＋ 推進 discard／hand／deck」的那幾行換成這一行。
 * 傷害算式**一律不動**：站內這一類招式的傷害都是讀「選擇集合」（picked/discarded 的長度），
 * 不是讀「狀態差值」，所以延後執行不會拿走算傷害所需的資訊。
 *
 * ⚠ 同一次 ATTACK 可以登記多筆（排隊）；aIdx 不同時以**最後一筆**為準並重置，
 *   因為一次招式只會有一個攻擊方（借招也是同一個 aIdx）。
 */
export function queueAttackEnergyPayment(
  state: GameState,
  aIdx: 0 | 1,
  picked: readonly CardInstance[],
  verb: AttackEnergyPayVerb,
  label: string,
): GameState {
  if (picked.length === 0) return state;
  const prev = state._attackEnergyPayment;
  const items = (prev && prev.aIdx === aIdx) ? prev.items : [];
  return {
    ...state,
    _attackEnergyPayment: {
      aIdx,
      items: [...items, { iids: picked.map(e => e.iid), verb, label }],
    },
  };
}

/**
 * ⭐⭐⭐ v6.407：**執行**所有登記的付出，並把欄位清掉。由 engine 在傷害造成後呼叫。
 *
 * ⚠ 找不到的 iid（攻擊方已經不在戰鬥場、或能量被別的效果先拿走）**安靜跳過**：
 *   那不是錯誤，是「要付的東西已經不在了」—— 官方對這種情形的一貫裁定是「選不到就算了」。
 * ⚠ log 刻意在這裡才印（不是登記時）—— **log 的順序本身就是時序證據**：
 *   「造成 N 點傷害」必須在「將 M 張能量丟棄」之前，守衛直接斷言這個順序。
 */
export function flushAttackEnergyPayment(state: GameState, pool: Map<string, Card>): GameState {
  const q = state._attackEnergyPayment;
  if (!q || q.items.length === 0) {
    if (!q) return state;
    const { _attackEnergyPayment: _drop, ...rest } = state;
    return rest as GameState;
  }
  const aIdx = q.aIdx;
  let s: GameState = state;
  for (const item of q.items) {
    const want = new Set(item.iids);
    // ⚠ iid 要在**戰鬥場與備戰都找**：有一類招式（猛雷鼓ex｜極降駕、來悲粗茶｜傾瀉茶）
    //   卡面是「自己**場上**的能量」，不只是這隻寶可夢身上。iid 全域唯一，直接比就行。
    const cur = s.players[aIdx];
    const paid: CardInstance[] = [];
    if (cur.active) for (const e of cur.active.energyAttached) if (want.has(e.iid)) paid.push(e);
    for (const b of cur.bench) for (const e of b.energyAttached) if (want.has(e.iid)) paid.push(e);
    if (paid.length === 0) continue;                     // 要付的東西已經不在了 ⇒ 安靜跳過
    const paidSet = new Set(paid.map(e => e.iid));
    s = updatePlayer(s, aIdx, p => {
      const np = {
        ...p,
        active: p.active ? { ...p.active, energyAttached: p.active.energyAttached.filter(e => !paidSet.has(e.iid)) } : null,
        bench: p.bench.map(b => (b.energyAttached.some(e => paidSet.has(e.iid))
          ? { ...b, energyAttached: b.energyAttached.filter(e => !paidSet.has(e.iid)) }
          : b)),
      };
      if (item.verb === 'return-to-hand') return { ...np, hand: [...np.hand, ...paid] };
      if (item.verb === 'return-to-deck') return { ...np, deck: shuffle([...np.deck, ...paid]) };
      return { ...np, discard: [...np.discard, ...paid] };
    });
    const verbTxt = item.verb === 'return-to-hand' ? '放回手牌'
      : item.verb === 'return-to-deck' ? '放回牌庫並重洗' : '丟棄';
    s = addLog(s, `${item.label}：將 ${paid.length} 張能量${verbTxt}（${joinCardNames(paid, pool)}）`, aIdx);
  }
  const { _attackEnergyPayment: _done, ...rest } = s;
  return rest as GameState;
}

export function registerSelfDiscardMultiply(
  key: string,
  label: string,
  baseDamage: number,
  per: number,
  max: number,
  typeFilter: DiscardMultiplyFilter = 'all',
  // v4.72: forceAll=true 時跳過 picker，regPre 直接丟全部 eligible 能量。
  //   用於卡面寫「全部丟棄」的招式（席多藍恩 鋼鐵爆炸 / 電蜘蛛 放電）。
  //   forceAll=false（預設）保持 picker 行為，用於「最多 N 張」型。
  forceAll: boolean = false,
  // v5.080: min 強制最少丟 N 張（=max 即「強制丟剛好 N 張」型，卡面寫「選擇 N 個」）。
  //   per=0「強制 N 個 cost」型招式（火山流星/水射擊/冰之牢籠/防守回轉等）必須傳 min=max。
  min: number = 0,
) {
  if (!forceAll) {
    ATTACK_PRE_DISCARD_CHOICE.set(key, {
      min,
      max,
      scope: 'attacker',
      baseDamage,
      damagePerEnergy: per,
      // v5.391：per=0（純 cost 型「選擇剛好 N 個能量丟棄」）→ 按「能量單位數」計（units），
      //   讓 1 張燃火能量（進化 host=3 個）/ 火箭隊能量（2 個）/ 新衝天能量（Stage2=2 個）可滿足「N 個」。
      //   per>0（丟越多傷越高，傷害=per×張數）維持按「張」計，避免 units 與傷害倍率語意衝突。
      //   受惠：火山流星(2) / 防守回轉(2) / 冰之牢籠(2) / 水射擊(1)。
      countMode: (per === 0 && min > 0) ? ('units' as const) : undefined,
      // v4.71: picker 也限定屬性（玩家不會選到非該屬性能量造成 UX 混淆）
      // ⭐v6.349：'Fairy' 不再被排除（PreDiscardSpec.energyTypeFilter 已收錄【妖】）——
      //   原本 Fairy 會讓 picker 完全不過濾、regPre 卻照樣過濾，是同一類兩端不一致。
      energyTypeFilter: (typeFilter === 'all' || typeFilter === 'basic')
        ? undefined
        : typeFilter,
      // v6.078：typeFilter='basic'（卡面「基本能量卡」）時，picker 也要只顯示基本能量。
      //   原本只有 regPre 端過濾 → picker 會列出特殊能量，玩家勾了卻丟不掉、傷害對不上。
      basicEnergyOnly: typeFilter === 'basic' ? true : undefined,
      legacyFixedDiscard: LEGACY_FIXED_ENERGY_DISCARDS.some(legacyKey => legacyKey === key) || undefined,
    });
  }
  regPre(key, (state, aIdx, pool, action, sourceAttack) => {   // ⭐v6.703 sourceAttack：借招讀被借的卡面
    const player = state.players[aIdx];
    // ⭐⭐⭐v6.393（站長裁示）：ATTACK_PRE 的 key 沒有印刷維度 ⇒ 傷害一律讀**出招那張卡自己的卡面**，
    //   參數 baseDamage 降級成 fallback（借招／卡面不是純數字／讀不到卡時才用）。
    //   前科見 _shared.ts 的 faceAttackDamage 檔頭：皮卡丘ex｜打雷 SVM 220 vs M6a 200。
    //   ⚠ 只有「純數字」卡面會覆蓋 ⇒ per>0 的倍率型招式（baseDamage=0）完全不受影響。
    const faceBase = faceAttackDamage(state, aIdx, pool, label, baseDamage, sourceAttack);
    if (!player.active) return { state, damage: baseDamage };
    const all = player.active.energyAttached;
    // ⭐v6.349 收斂：與 picker 端（+page.svelte getDiscardableEnergies）**共用同一支述詞**。
    //   原本這裡是「pokemonType 直接比對 + 卡名【X】fallback」，picker 端卻是 host-aware 的
    //   energyProvidesType ⇒ 玩家選得到的能量與實際被丟／算進倍率的能量不一致
    //   （實測數字見 preDiscardEnergyEligible 的註解）。
    const eligible = all.filter(e => preDiscardEnergyEligible(player.active, e, pool, {
      basicOnly: typeFilter === 'basic',
      type: (typeFilter === 'all' || typeFilter === 'basic') ? null : typeFilter,
    }));
    const chosenIids = action?.discardedEnergyIids;
    let discarded: CardInstance[];
    let remaining: CardInstance[];
    if (forceAll) {
      // v4.72: 強制全丟（不看玩家 picker 選擇），直接 discard 所有 eligible
      const setIds = new Set(eligible.map(e => e.iid));
      discarded = all.filter(e => setIds.has(e.iid));
      remaining = all.filter(e => !setIds.has(e.iid));
    } else if (chosenIids !== undefined) {
      // ⚠ v6.083：`!== undefined` 而非 `length > 0` —— [] 是玩家按「不丟（0 傷害）」的明確選擇，
      //   原本會落到下面的 fallback「自動丟到上限」（電壓錘 max=99 → 基本能量全丟光）。
      //   undefined（AI/headless 沒傳）才走 fallback。同時修好 熔岩光芒 等既有 min=0 的卡。
      const allowed = new Set(eligible.map(e => e.iid));
      const capped = chosenIids.filter(id => allowed.has(id)).slice(0, max);
      const setIds = new Set(capped);
      discarded = all.filter(e => setIds.has(e.iid));
      remaining = all.filter(e => !setIds.has(e.iid));
    } else {
      const n = Math.min(max, eligible.length);
      const toDiscard = eligible.slice(-n);
      const setIds = new Set(toDiscard.map(e => e.iid));
      discarded = all.filter(e => setIds.has(e.iid));
      remaining = all.filter(e => !setIds.has(e.iid));
    }
    // ⭐⭐⭐v6.407：只**登記**，不動狀態 —— engine 會在「傷害造成後」才真的丟。
    //   官方裁定與整套理由寫在 queueAttackEnergyPayment 的檔頭。
    //   ⚠ `remaining` 刻意**不再使用**：能量還在身上，傷害管線（伏特【雷】能量加成等）
    //     就是要讀到這些能量。傷害算式讀的是 `discarded.length`（**選擇集合**），
    //     不是狀態差值 ⇒ 延後執行不會改變任何一張卡的傷害。
    void remaining;
    let s = queueAttackEnergyPayment(state, aIdx, discarded, 'discard', label);
    const dmg = faceBase + per * discarded.length;
    // ⚠v6.407：這裡只是「選了幾張」；真正的「丟棄」由 flush 在傷害之後印，
    //   兩行都寫「丟棄」會讓玩家以為丟了兩次。
    s = addLog(s, `${label}：選了 ${discarded.length} 個能量 → ${dmg}`, aIdx);
    return { state: s, damage: dmg };
  });
}

registerSelfDiscardMultiply('巨鉗螳螂ex|十字破壞', '十字破壞', 0, 120, 2, 'Metal');
registerSelfDiscardMultiply('固拉多|熔岩光芒', '熔岩光芒', 0, 60, 4, 'all');

// 席多藍恩|鋼鐵爆炸 — 丟棄所有自身 Metal 能量 × 50（卡面「全部丟棄」= 強制）
// v4.72: forceAll=true，不開 picker，regPre 直接全丟
registerSelfDiscardMultiply('席多藍恩|鋼鐵爆炸', '鋼鐵爆炸', 0, 50, 99, 'Metal', true);

// 電擊魔獸｜電壓錘 — v6.078 M6：將**這隻寶可夢**身上附加的任意數量**基本能量卡**丟棄，張數 × 60。
//   scope='attacker'（卡面主詞是「這隻寶可夢」，不是「場上」）；typeFilter='basic' 讓
//   picker 與 regPre 兩端都只認基本能量卡（古舊／稜鏡／火箭隊等特殊能量不可選）。
registerSelfDiscardMultiply('電擊魔獸|電壓錘', '電壓錘', 0, 60, 99, 'basic');

// ── KO 類（2 張） ──────────────────────────────────────────────────────────

// 棄世猴|同命戰鬥 — 雙方戰鬥寶可夢 KO
regPre('棄世猴|同命戰鬥', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('棄世猴|同命戰鬥', (state, aIdx, pool) => {
  // >>> v6493-b3-mutual-faint
  // ⭐⭐v6.493（稽核 B3＋站長裁定 2026-10-06）：卡面「將雙方的戰鬥寶可夢【昏厥】」＝同時昏厥。
  //   ① 對手那一隻走中央 koTargetByAttackEffect（原本手刻一份、漏奇跡之吻）；
  //   ② 自己那一隻：對手取獎賞＋對手的奇跡之吻（裁定 2「自己把自己弄昏厥」也要擲）；
  //   ③ 勝負不在這裡判 —— 原本「自己沒有備戰 ⇒ 對手獲勝」在雙方都沒有備戰時是錯的（官方 L622：平手）。
  //      任一步若已判出終局就先收回，交給 applyActionImpl 末端的中央判定（含「雙方同時取完獎賞」）。
  const dIdx = (1 - aIdx) as 0 | 1;
  let s = state;
  const defActive = s.players[dIdx].active;
  if (defActive) {
    s = koTargetByAttackEffect(s, aIdx, defActive, true, pool, '同命戰鬥', 'attack', true);
    s = liftEndgameForOnKoV6361(s);
  }
  const att = s.players[aIdx];
  if (att.active) {
    const card = pool.get(att.active.cardId);
    const ko: CardInstance[] = [
      { ...att.active, damage: (card?.hp ?? 0) },
      ...att.active.energyAttached,
      ...getAllAttachedTools(att.active),
      ...(att.active.evolvedFromStack ?? []),
    ];
    const players = [...s.players] as [PlayerState, PlayerState];
    players[aIdx] = { ...att, active: null, discard: [...att.discard, ...ko] };
    // v5.469：自損昏厥（不是「受到對手招式傷害」）⇒ 古舊能量等不觸發，維持基本張數。
    // ⭐v6.672 障眼法：任何原因昏厥都擋（昏厥前的盤面判）
    const _vpSame = victimBasePrizes(s, att.active, card, aIdx, pool);
    const oppPrizes = _vpSame.prizes;
    if (_vpSame.held) s = holdBlindKoPrize(s, aIdx, _vpSame.base, true, card?.name ?? '?');
    s = addLog({ ...s, players }, _vpSame.held ? `同命戰鬥：${card?.name ?? '?'} 也昏厥，${koPrizeLogText(0, true)}`
      : `同命戰鬥：${card?.name ?? '?'} 也昏厥，對手待取 ${oppPrizes} 張獎賞卡`, null);
    s = addPendingPrize(s, dIdx, oppPrizes, pool);
    s = miracleKissOnActiveFaint(s, aIdx, pool);
    s = liftEndgameForOnKoV6361(s);
  }
  return s;
  // <<< v6493-b3-mutual-faint
});

// 雙斧戰龍|斧擊在地 — 若對手戰鬥寶可夢身上附有特殊能量卡，則將那隻寶可夢 KO
regPre('雙斧戰龍|斧擊在地', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('雙斧戰龍|斧擊在地', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx];
  if (!def.active) return state;
  const hasSpecial = def.active.energyAttached.some(e => {
    const c = pool.get(e.cardId);
    return c?.supertype === 'Energy' && c.subtype === 'Special';
  });
  if (!hasSpecial) return addLog(state, '斧擊在地：對手戰鬥寶可夢無特殊能量，無效', aIdx);
  // >>> v6493-b3-axe-central
  // ⭐v6.493（稽核 B3）：原本手刻的效果昏厥流程漏了奇跡之吻 ⇒ 收斂到中央 koTargetByAttackEffect。
  return koTargetByAttackEffect(state, aIdx, def.active, true, pool, '斧擊在地');
  // <<< v6493-b3-axe-central
});

// ── damage-counter bench ────────────────────────────────────────────────
// 10 點 = 1 個指示物。
// 振翼髮|飛來橫禍 (90 + 2 指示物以「任意方式」放置於對手備戰)
// 卡面："將2個傷害指示物以任意方式放置於對手的備戰寶可夢身上。"
// → 「放置指示物」= 招式【效果】；會被對戰圓形擋，不受花之帷幔擋。
//
// v2.221：升級為 damage-distribute（複用 dragapult-snipe resolver；只允許備戰）—
//   2 個 counter 可任意分配到對手 1~2 隻備戰（同隻 ×2 或不同隻各 ×1）
regPre('振翼髮|飛來橫禍', (state, _aIdx, _pool) => ({ state, damage: 90 }));
regPost('振翼髮|飛來橫禍', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  if (state.players[dIdx].bench.length === 0) return state;
  let s = addLog(state, '飛來橫禍：將 2 個傷害指示物自由分配到對手備戰寶可夢（必須全部放完）', aIdx);
  return withPending(s, {
    type: 'damage-distribute',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 2, maxCount: 2,  // v3.911：必須全部放完（「以任意方式放置 N 個」官方規則）
    effectKey: 'dragapult-snipe',
    params: {
      totalCounters: 2, placedCounters: 0, counterDamage: 10,
      label: '飛來橫禍', includeActive: false,
    },
  });
});

// 多龍巴魯托ex|幻影奇襲 (200 + 6 個傷害指示物自由分配到對手備戰寶可夢身上)
// 規則：6 個傷害指示物（每個 10 傷害），玩家可任意分配給任意數量的對手備戰寶可夢。
//
// v2.20 UX 改寫：改用新的 `damage-distribute` pending type。
//   - UI 顯示「已放置 X/60」進度條
//   - 可一次點多隻備戰各 1 counter（或同一隻多次）再統一確認，批次應用
//   - 按一次「確認」後若還有未用 counter 且對手仍有備戰，modal 再開；直到 60/60 或對手清空
//
// 舊版問題：每放 1 個 counter 就強制彈 1 次 modal，放 6 個要按 6 次確認。
regPre('多龍巴魯托ex|幻影奇襲', (state, _aIdx, _pool) => ({ state, damage: 200 }));
regPost('多龍巴魯托ex|幻影奇襲', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  if (state.players[dIdx].bench.length === 0) return state;
  // v5.187：拿掉 entry pre-filter — 玩家反饋希望「即使被免疫也能放指示物，只是不造成傷害」。
  //   原 v4.990 pre-filter（化隱 / 球形盾牌 / 對戰圓形 / 太晶 等）會讓 modal 不出現 → UX 不佳。
  //   resolver L7084 已有 per-target check（v4.917）：immune target counter 消耗 + 不放 + log「無效」。
  //   minCount=6 即使全免疫也不會卡死（counter 計入 placedThisBatch，v3.91 邏輯）。
  //   picker UI 因此顯示所有 bench；玩家可選任何一隻，免疫者照 counter 消耗、實際 damage=0。
  const defender = state.players[dIdx];
  const validIids: string[] = defender.bench.map(c => c.iid);
  const s = addLog(state, '幻影奇襲：將 6 個傷害指示物自由分配到對手備戰寶可夢（必須全部放完，昏厥／免疫後溢出的指示物作廢）', aIdx);
  return withPending(s, {
    type: 'damage-distribute',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 6, maxCount: 6,  // v3.911：必須全部放完（玩家補充規則：對手備戰有寶可夢時必須放完 6 顆）
    effectKey: 'dragapult-snipe',
    params: {
      totalCounters: 6,
      placedCounters: 0,
      counterDamage: 10,
      label: '幻影奇襲',
      validIids,  // v4.990: picker UI 只顯示這些 bench iid
    },
  });
});

// 幻影奇襲 resolver — iids 陣列每出現 1 次 iid = 放 1 個 counter 到該寶可夢。
// 相同 iid 可出現多次（同一隻放多個 counter）。依序處理並在每次放置時檢查 KO。
// 若仍有剩餘 counter 且對手仍有備戰，再起一個 damage-distribute pending。
regR('dragapult-snipe', (st, actorIdx, selectedIids, params, pool) => {
  const totalCounters = (params?.totalCounters as number) ?? 6;
  const placedBefore = (params?.placedCounters as number) ?? 0;
  const counterDamage = (params?.counterDamage as number) ?? 10;
  const label = (params?.label as string) ?? '幻影奇襲';
  const dIdx = (1 - actorIdx) as 0 | 1;

  if (selectedIids.length === 0) return st;
  // v2.22 對戰圓形競技場：備戰完全不受對手招式傷害指示物 → 整批放置取消
  if (isBenchProtected(st, pool)) {
    return addLog(st, `${label}：對戰圓形競技場效果 — 對手備戰不受傷害指示物放置`, actorIdx);
  }

  let s: GameState = st;
  let placedThisBatch = 0;

  // 聚合每隻本批次的 counter 數量，方便產生一條精簡 log（不每個 counter 刷一行）
  const batchTally = new Map<string, number>();
  for (const iid of selectedIids) batchTally.set(iid, (batchTally.get(iid) ?? 0) + 1);

  // 逐隻寫入指示物與昏厥。同一批指示物的免疫與 HP 都以放置前的場面判定。
  // v2.89：每個 target 都要單獨檢查招式效果免疫（薄霧/硬岩/皇帝之勢/抵抗之幕）
  const blockedTargets = new Set<string>();
  // v3.91：追蹤每隻 target 的溢出 counter 數（已 KO 後玩家本批次仍宣告要放的 counter）
  //   PTCG 規則：「以任意方式放置」允許溢傷（30HP 含羞包可放 6 個），
  //   KO 後剩餘 counter 不能挪到其他寶可夢 → 計入 placedThisBatch 視為消耗。
  const overflowByIid = new Map<string, number>();
  for (const iid of selectedIids) {
    const defender = s.players[dIdx];
    const target = defender.bench.find(c => c.iid === iid);
    if (!target) {
      // v3.91：target 已被本批次稍早的 counter 擊倒 → 後續對它的 counter 視為「溢出消耗」
      //   原本 continue 不計 placedThisBatch → 會 spawn next picker 強迫挪走，違反規則。
      //   現在 placedThisBatch++ 計入消耗，不 spawn next picker。
      placedThisBatch++;
      overflowByIid.set(iid, (overflowByIid.get(iid) ?? 0) + 1);
      continue;
    }

    const targetCard = pool.get(target.cardId);

    // v4.917：統一 canApplyEffectToTarget（kind='attack-effect'）— 涵蓋 化隱 + 光之翼 +
    //   ATTACK_EFFECT_IMMUNITY map（薄霧 / 硬岩 / 皇帝之勢 / 抵抗之幕 / 全能硬殼 / 陳舊背蓋化石）
    //   + bench 保護（對戰圓形 / 球形盾牌 / 藏隱 / 深度下潛 / 羽毛化石 / 太晶 / 中立中心）。
    //   合併原 v2.89 canApplyAttackEffectToTarget + v4.4999 resolveBenchGuard 兩段為一個入口；
    //   玩家回報 M5「化隱」（斯魔茶 / 來悲粗茶 / 怨影娃娃 / 詛咒娃娃）幻影奇襲 / 飛來橫禍 仍生效
    //   — root cause: dragapult-snipe 還在用舊散裝 helper，沒走 unified 入口（漏 1b 化隱分支）。
    //   target 永遠是 bench（dragapult-snipe 限制 sourcePlayerIdx 對手備戰）→ isBench: true。
    const _snipeGuard = canApplyEffectToTarget(st, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });
    if (_snipeGuard.blocked) {
      if (!blockedTargets.has(iid)) {
        blockedTargets.add(iid);
        s = addLog(s, `${label}：${targetCard?.name ?? '?'} ${_snipeGuard.reason}（該指示物無效）`, actorIdx);
      }
      placedThisBatch++; // 仍計數本批次（消耗 counter，但不放置）
      continue;
    }

    const tHp = effectiveHPInline(target, pool, st);
    const newDmg = target.damage + counterDamage;
    placedThisBatch++;

    if (tHp > 0 && newDmg >= tHp) {
      // 被這個 counter 擊倒
      const koDiscard: CardInstance[] = [
        { ...target, damage: newDmg },
        ...target.energyAttached,
        ...getAllAttachedTools(target),
        ...(target.evolvedFromStack ?? []),
      ];
      // v5.404：套用防守方側獎賞調整（莉莉艾的珍珠/豪華斗篷/古舊能量/影藏）— 原只用 base koPrizeCount。
      const _ko = koPrizesAdjusted(s, target, targetCard, actorIdx, dIdx, pool, false);
      const prizes = _ko.prizes;
      s = _ko.state;
      const players = [...s.players] as [PlayerState, PlayerState];
      players[dIdx] = {
        ...s.players[dIdx],
        discard: [...s.players[dIdx].discard, ...koDiscard],
        bench: s.players[dIdx].bench.filter(c => c.iid !== iid),
      };
      s = addPendingPrize({ ...s, players }, actorIdx, prizes, pool);
      s = addLog(s,
        `${label}：${targetCard?.name ?? '?'} 累計到第 ${placedBefore + placedThisBatch}/${totalCounters} 個指示物 → 昏厥！${koPrizeLogText(prizes, _ko.held)}`, actorIdx);
      s = recordOppKO(s, dIdx, targetCard, 'attack', false);
    } else {
      const players = [...s.players] as [PlayerState, PlayerState];
      players[dIdx] = {
        ...defender,
        bench: defender.bench.map(c => c.iid === iid ? { ...c, damage: newDmg } : c),
      };
      s = { ...s, players };
    }
  }

  // 批次結束後補 1 條總結 log（未 KO 的部分）
  const summaryParts: string[] = [];
  for (const [iid, cnt] of batchTally) {
    // 尋找最後存活的狀態（可能已被 KO → 跳過，避免跟 KO log 重複）
    const stillThere = s.players[dIdx].bench.find(c => c.iid === iid);
    if (stillThere) {
      const name = pool.get(stillThere.cardId)?.name ?? '?';
      summaryParts.push(`${name}×${cnt}`);
    }
  }
  const placedAfter = placedBefore + placedThisBatch;
  if (summaryParts.length > 0) {
    s = addLog(s,
      `${label}：本批次放置 ${summaryParts.join('、')} → 累計 ${placedAfter}/${totalCounters}`, actorIdx);
  }
  // v3.91：溢出 counter log（KO 後剩餘指示物消耗訊息）
  if (overflowByIid.size > 0) {
    const overflowParts: string[] = [];
    for (const [_iid, cnt] of overflowByIid) {
      overflowParts.push(`${cnt} 個`);
    }
    s = addLog(s,
      `${label}：溢出 ${overflowParts.join('、')} 指示物（昏厥後溢出的作廢，不挪到其他寶可夢）`, actorIdx);
  }

  // 還有 counter 要放 + 對手仍有備戰 → 再開 pending
  // v3.911：minCount = nextRemaining（必須全部放完，同 v3.911 規則修正）。
  //   實務上 v3.91 KO 溢出計入 placedThisBatch 後，這個分支幾乎不會觸發 —
  //   玩家在第一個 picker 就必須放滿 maxCount，且溢出已被消耗，nextRemaining 通常為 0。
  //   但保險起見仍把 minCount 改成跟 maxCount 相同，避免任何邊界 case 玩家少放。
  const nextRemaining = totalCounters - placedAfter;
  if (nextRemaining > 0 && s.players[dIdx].bench.length > 0) {
    // v5.187：拿掉 re-filter — 同 entry 邏輯，玩家可放在任何 bench，免疫者照 counter 消耗。
    const reValidIids: string[] = s.players[dIdx].bench.map(c => c.iid);
    return withPending(s, {
      type: 'damage-distribute',
      actorIdx, sourcePlayerIdx: dIdx,
      minCount: nextRemaining, maxCount: nextRemaining,
      effectKey: 'dragapult-snipe',
      params: {
        totalCounters,
        placedCounters: placedAfter,
        counterDamage,
        label,
        validIids: reValidIids,
      },
    });
  }
  if (nextRemaining > 0) {
    s = addLog(s, `${label}：對手已無備戰寶可夢，剩 ${nextRemaining} 個指示物作廢`, actorIdx);
  }
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38x+ v1.75 H 標第 20 波 — swap + energy return + count-multiply（10 張）
//
// Helpers:
//   discardOppActiveEnergyPost(label, filter?) — 攻後丟對手戰鬥寶可夢 1 張能量
//     filter: 'any' | 'special'；'special' 僅丟特殊能量
//   returnSelfActiveEnergyPost(n, toHand, label) — 攻後移除自身能量 n 張，toHand=true 放回手牌，否則改附備戰
//   returnOppActiveEnergyPost(n, label) — 攻後將對手戰鬥能量 n 張放回對手手牌
//   countDamagedSelfMultiplyPre(per, label) — pre 傷害 = 自己場上被傷害的寶可夢數 × per
// 特殊：
//   古月鳥|噴吐射擊 — 丟自身全部能量 + opp-poke-choose 120
//   噬沙堡爺ex|重晶石之獄 — 對手所有備戰設置 damage 直到剩 HP=100
// ══════════════════════════════════════════════════════════════════════════════

// >>> v6686-opponent-energy-return
// 台灣「上搗角擊」與「螺旋射擊」Q&A：選擇能量個數與選擇卡片張數有別，整張卡移動。
type OpponentEnergyReturnParams = {
  opponentEnergyReturn: true;
  unitTarget: number;
  unitOwnerIdx: 0 | 1;
  dest: 'hand' | 'deck';
  label: string;
  targetIid: string;
  validIids: string[];
  fromDiscard: boolean;
  titleOverride: string;
};

function opponentEnergyReturnSource(state: GameState, actor: 0 | 1, params: OpponentEnergyReturnParams, pool: Map<string, Card>) {
  const owner = (1 - actor) as 0 | 1;
  const host = params.fromDiscard ? getKODefenderSnapshot(state, owner) : state.players[owner].active;
  if (!host || host.iid !== params.targetIid) return null;
  const attached = params.fromDiscard ? getKODefenderEnergyInDiscard(state, owner) : host.energyAttached;
  const unitOf = energyUnitCounter(pool, state, owner, host);
  const allowed = new Set(params.validIids);
  return { owner, unitOf, candidates: attached.filter(e => allowed.has(e.iid) && unitOf(e) > 0) };
}

export function validateOpponentEnergyReturn(
  state: GameState, actor: 0 | 1, params: Record<string, unknown> | undefined, ids: readonly string[], pool: Map<string, Card>,
): boolean {
  if (params?.opponentEnergyReturn !== true) return false;
  const spec = params as OpponentEnergyReturnParams;
  const src = opponentEnergyReturnSource(state, actor, spec, pool);
  if (!src) return false;
  const chosen = src.candidates.filter(e => ids.includes(e.iid));
  return chosen.length === ids.length && energySelectionValid(chosen.map(src.unitOf), spec.unitTarget, 'fixed');
}

export function chooseOpponentEnergyReturn(
  state: GameState, actor: 0 | 1, params: Record<string, unknown>, pool: Map<string, Card>,
): string[] {
  const spec = params as OpponentEnergyReturnParams;
  const src = opponentEnergyReturnSource(state, actor, spec, pool);
  if (!src) return [];
  return pickFewestEnergyCards(src.candidates, spec.unitTarget, src.unitOf).map(e => e.iid);
}

export function resolveOpponentEnergyReturn(
  state: GameState, actor: 0 | 1, ids: string[], params: Record<string, unknown>, pool: Map<string, Card>,
): GameState {
  if (!validateOpponentEnergyReturn(state, actor, params, ids, pool)) return state;
  const spec = params as OpponentEnergyReturnParams;
  const owner = (1 - actor) as 0 | 1;
  const defender = state.players[owner];
  const picked = new Set(ids);
  const energies = (spec.fromDiscard ? defender.discard : defender.active!.energyAttached).filter(e => picked.has(e.iid));
  const next = updatePlayer(state, owner, p => ({
    ...p,
    ...(spec.fromDiscard ? { discard: p.discard.filter(e => !picked.has(e.iid)) }
      : { active: { ...p.active!, energyAttached: p.active!.energyAttached.filter(e => !picked.has(e.iid)) } }),
    ...(spec.dest === 'deck' ? { deck: shuffle([...p.deck, ...energies]) } : { hand: [...p.hand, ...energies] }),
  }));
  const destination = spec.dest === 'deck' ? '對手牌庫並重洗' : '對手手牌';
  const names = energies.map(e => pool.get(e.cardId)?.name ?? '能量').join('、');
  return addLog(next, `${spec.label}：將 ${names}（${energies.length} 張，計為 ${spec.unitTarget} 個）放回${destination}`, actor);
}

export function returnOpponentEnergyUnitsPost(label: string, effectKey: string, dest: 'hand' | 'deck', stage2Only = false): AttackPostFn {
  return (state, actor, pool, action) => {
    if (action?.discardedEnergyIids?.length === 0) return addLog(state, `${label}：選擇「否」 — 不放回對手能量`, actor);
    const owner = (1 - actor) as 0 | 1;
    if (dest === 'hand' && _calmGroundBlocks(state, owner, pool)) {
      return addLog(state, `${label}：平穩境地生效，能量不能放回手牌`, actor);
    }
    const active = state.players[owner].active;
    const host = active ?? getKODefenderSnapshot(state, owner);
    if (!host) return state;
    const card = pool.get(host.cardId);
    if (stage2Only && card?.stage !== 'Stage2') return addLog(state, `${label}：對手戰鬥場非 2 階進化，沒有附加效果`, actor);
    const guard = canApplyEffectToTarget(state, actor, host, card, 'attack-effect', pool, { isBench: false, counterPlacement: false });
    if (guard.blocked) return addLog(state, `${label}：${guard.reason}（能量不放回）`, actor);
    const unitOf = energyUnitCounter(pool, state, owner, host);
    const attached = active ? host.energyAttached : getKODefenderEnergyInDiscard(state, owner);
    const candidates = attached.filter(e => unitOf(e) > 0);
    const total = candidates.reduce((sum, e) => sum + unitOf(e), 0);
    if (total === 0) return addLog(state, `${label}：對手戰鬥寶可夢沒有能量可以放回`, actor);
    const need = Math.min(2, total);
    const title = `${label}：選擇合計 ${need} 個能量放回${dest === 'deck' ? '對手牌庫' : '對手手牌'}`;
    const params: OpponentEnergyReturnParams = {
      opponentEnergyReturn: true, unitTarget: need, unitOwnerIdx: owner, dest, label,
      targetIid: host.iid, validIids: candidates.map(e => e.iid), fromDiscard: !active, titleOverride: title,
    };
    // 沙漠之風沿用唯一合法組合自動結算，供能超過需求而有選項時才打開選擇。
    if (dest === 'deck' && candidates.every(e => total - unitOf(e) < need)) {
      return resolveOpponentEnergyReturn(state, actor, params.validIids, params, pool);
    }
    return withPending(addLog(state, title, actor), {
      type: 'active-energy-discard', actorIdx: actor, sourcePlayerIdx: owner,
      minCount: 1, maxCount: Math.min(need, candidates.length), effectKey, params,
    });
  };
}
// <<< v6686-opponent-energy-return

export function discardOppActiveEnergyPost(
  label: string,
  filter: 'any' | 'special' | EnergyType = 'any',
  count = 1,
  kind: 'attack-effect' | 'ability-effect' = 'attack-effect',
  /** ⭐v6.672：卡面「放回對手的牌庫並重洗」（M7 沙漠蜻蜓｜沙漠之風）⇒ 'deck'。預設 'discard'（既有卡行為不變）。 */
  dest: 'discard' | 'deck' = 'discard',
): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const defender = state.players[dIdx];
    if (!defender.active) return state;
    const _verbTxt = dest === 'deck' ? '放回牌庫並重洗' : '丟棄';
    // v5.333：免疫招式效果的 active 不受此效果（C-17 per-target guard）
    {
      // v6.029：丟棄能量不是放置傷害指示物 → 對戰圓形不該擋（目標亦為 active，實務上走不到）。
      const _g = canApplyEffectToTarget(state, aIdx, defender.active, pool.get(defender.active.cardId), kind, pool, { counterPlacement: false });
      if (_g.blocked) return addLog(state, `${label}：${_g.reason}`, aIdx);
    }
    const defName = pool.get(defender.active.cardId)?.name ?? '?';
    const energies = defender.active.energyAttached;
    // v5.800：卡面「選擇 1 個…能量丟棄」= 攻擊方選哪張。原自動取末張違反「選能量須 picker」鐵律
    //   (v5.663，玩家報自動選錯)；對手混合能量(基本+古舊/特殊)時無法挑。1 張符合→直接丟(無選擇空間，
    //   同流氓熊貓單招直接鎖)；2+ 張→開 active-energy-discard picker 讓攻擊方選。
    // v5.801：filter 可為屬性(EnergyType) — host-aware energyProvidesType(古舊/稜鏡等視為該屬性)。
    const _isTyped = filter !== 'any' && filter !== 'special';
    const _fdesc = filter === 'special' ? '特殊' : (_isTyped ? `【${ENERGY_LABEL[filter as EnergyType]}】` : '');
    const matchIids = energies
      .filter(e => {
        if (filter === 'special') { const cc = pool.get(e.cardId); return cc?.supertype === 'Energy' && cc.subtype === 'Special'; }
        if (_isTyped) return energyProvidesType(defender.active!, e, filter as EnergyType, pool);
        return true;
      })
      .map(e => e.iid);
    if (matchIids.length === 0) {
      return addLog(state, `${label}：${defName} 無${_fdesc}能量可丟`, aIdx);
    }
    const effCount = Math.min(count, matchIids.length);
    if (effCount <= 0) {
      return addLog(state, `${label}：無需丟棄${_fdesc}能量`, aIdx);
    }
    if (matchIids.length <= effCount) {
      const matchSet = new Set(matchIids);
      const discarded = energies.filter(e => matchSet.has(e.iid));
      const names = discarded.map(e => pool.get(e.cardId)?.name ?? '能量').join('、');
      const s = addLog(state, `${label}：${defName} ${_verbTxt} ${discarded.length} 張${_fdesc}能量（${names}）`, aIdx);
      return updatePlayer(s, dIdx, p => p.active ? ({
        ...p,
        active: { ...p.active, energyAttached: p.active.energyAttached.filter(e => !matchSet.has(e.iid)) },
        ...(dest === 'deck' ? { deck: shuffle([...p.deck, ...discarded]) } : { discard: [...p.discard, ...discarded] }),
      }) : p);
    }
    return withPending(
      addLog(state, `${label}：選擇要${_verbTxt}的對手的戰鬥寶可夢身上的 ${effCount} 張${_fdesc}能量`, aIdx),
      {
        type: 'active-energy-discard', actorIdx: aIdx, sourcePlayerIdx: dIdx,
        minCount: effCount, maxCount: effCount,
        effectKey: 'discard-opp-active-energy-pick',
        params: { targetIid: defender.active.iid, validIids: matchIids, count: effCount, label, titleOverride: `選擇要${_verbTxt}的對手能量（${label}）`, ...(dest === 'deck' ? { dest } : {}) },
      },
    );
  };
}
regR('discard-opp-active-energy-pick', (st, idx, iids, params, pool) => {
  // >>> v6686-deck-energy-return-resolver
  if (params?.opponentEnergyReturn === true) return resolveOpponentEnergyReturn(st, idx, iids, params, pool);
  // <<< v6686-deck-energy-return-resolver
  const dIdx = (1 - idx) as 0 | 1;
  const label = (params?.label as string | undefined) ?? '丟棄能量';
  const dp = st.players[dIdx];
  if (!iids.length || !dp.active) return st;
  // ⭐v6.672 公平性自驗（審查 P2-3）：只收候選內、去重、最多卡面張數（params.count；舊 pending 沒有這欄 ⇒ 不夾）
  const _valid = Array.isArray(params?.validIids) ? new Set(params!.validIids as string[]) : null;
  const _cap = typeof params?.count === 'number' ? (params.count as number) : Infinity;
  const picked = new Set([...new Set(iids)].filter(i => !_valid || _valid.has(i)).slice(0, _cap));
  const toDiscard = dp.active.energyAttached.filter(e => picked.has(e.iid));
  if (!toDiscard.length) return st;
  const names = toDiscard.map(e => pool.get(e.cardId)?.name ?? '能量').join('、');
  const defName = pool.get(dp.active.cardId)?.name ?? '?';
  const toDeck = params?.dest === 'deck';   // ⭐v6.672 放回對手牌庫並重洗（沙漠之風）
  return updatePlayer(addLog(st, `${label}：${defName} ${toDeck ? '放回牌庫並重洗' : '丟棄'} ${toDiscard.length} 張能量（${names}）`, idx), dIdx, p => p.active ? ({
    ...p,
    active: { ...p.active, energyAttached: p.active.energyAttached.filter(e => !picked.has(e.iid)) },
    ...(toDeck ? { deck: shuffle([...p.deck, ...toDiscard]) } : { discard: [...p.discard, ...toDiscard] }),
  }) : p);
});

export function returnSelfActiveEnergyPost(n: number, toHand: boolean, label: string, typeFilter?: EnergyType, basicOnly = false): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return state;
    const attName = pool.get(att.cardId)?.name ?? '?';
    // v5.985 美納斯｜平穩境地(官方Q&A)：被回手的是「自己」場上的能量 → 對手側有平穩境地則擋。
    //   只擋 toHand;「改附備戰」不是放回手牌，不受限。
    if (toHand && _calmGroundBlocks(state, aIdx, pool)) {
      return addLog(state, `${label}：對手場上有【平穩境地】，能量無法放回手牌`, aIdx);
    }
    // v5.826：typeFilter 時只取「提供該屬性」的能量(含古舊/稜鏡等特殊,走中央 energyProvidesType 禁 isEnergyOfType)。
    // v5.976：basicOnly 時只取「基本能量」(卡面「選擇1個…基本能量」,如龍捲雲|暴風)。
    const energies = typeFilter
      ? att.energyAttached.filter(e => energyProvidesType(att, e, typeFilter, pool))
      : basicOnly
        ? att.energyAttached.filter(e => { const c = pool.get(e.cardId); return c?.supertype === 'Energy' && c.subtype === 'Basic'; })
        : att.energyAttached;
    if (energies.length === 0) {
      return addLog(state, `${label}：${attName} 沒有可移動的${typeFilter ? '該屬性' : basicOnly ? '基本' : ''}能量`, aIdx);
    }
    const takeCount = Math.min(n, energies.length);
    const moved = energies.slice(energies.length - takeCount);
    const remaining = energies.slice(0, energies.length - takeCount);
    if (toHand) {
      // v5.845：多於 takeCount 個可選能量時讓玩家選要放回哪些(原自動取末端 → 多屬性/特殊能量選錯)。
      if (energies.length > takeCount) {
        return withPending(state, {
          type: 'active-energy-discard',
          actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: takeCount, maxCount: takeCount,
          effectKey: 'return-self-energy-pick-to-hand',
          params: { titleOverride: `${label}：選擇 ${takeCount} 個要放回手牌的能量`, label, validIids: energies.map(e => e.iid) },
        });
      }
      // 可選能量數 <= takeCount → 全放回,無需選(等價)
      let s = addLog(state, `${label}：${attName} 將 ${takeCount} 張能量放回手牌`, aIdx);
      return updatePlayer(s, aIdx, p => {
        if (!p.active) return p;
        return {
          ...p,
          active: { ...p.active, energyAttached: remaining },
          hand: [...p.hand, ...moved],
        };
      });
    }
    // 改附於備戰：卡面「選擇 1 個這隻身上的能量，改附於備戰」。
    if (state.players[aIdx].bench.length === 0) {
      return addLog(state, `${label}：沒有備戰寶可夢，能量留在原位`, aIdx);
    }
    // v5.708：active 身上有多個能量時讓玩家選「哪個能量」(原自動取末張 moved[0] → 不能選不同屬性);
    //   單一能量自動。選來源後 resolver 接 bench-choose 選目標備戰。
    if (energies.length > 1) {
      return withPending(state, {
        type: 'active-energy-discard',
        actorIdx: aIdx, sourcePlayerIdx: aIdx,
        minCount: 1, maxCount: 1,
        effectKey: 'return-self-energy-pick-to-bench',
        params: { titleOverride: `${label}：選擇 1 個要改附於備戰寶可夢的能量`, label, validIids: energies.map(e => e.iid) },
      });
    }
    const toMove = energies[0];
    let s = updatePlayer(state, aIdx, p => ({
      ...p,
      active: p.active ? { ...p.active, energyAttached: p.active.energyAttached.filter(e => e.iid !== toMove.iid) } : null,
    }));
    s = addLog(s, `${label}：將能量改附於備戰寶可夢`, aIdx);
    return withPending(s, {
      type: 'bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'gengar-move-energy',
      params: { energyIid: toMove.iid, energyCardId: toMove.cardId },
    });
  };
}

// v5.708：returnSelfActiveEnergyPost 改附分支的「選能量」picker 收尾 — 收選定能量 → 從 active 移除 → 開 bench-choose 選目標備戰。
regR('return-self-energy-pick-to-bench', (st, idx, iids, params, pool) => {
  const energyIid = iids[0];
  if (!energyIid) return st;
  const active = st.players[idx].active;
  if (!active) return st;
  const energy = active.energyAttached.find(e => e.iid === energyIid);
  if (!energy) return st;
  const label = (params?.label as string) ?? '改附能量';
  let s = updatePlayer(st, idx, p => ({
    ...p,
    active: p.active ? { ...p.active, energyAttached: p.active.energyAttached.filter(e => e.iid !== energyIid) } : null,
  }));
  s = addLog(s, `${label}：將能量改附於備戰寶可夢`, idx);
  return withPending(s, {
    type: 'bench-choose',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'gengar-move-energy',
    params: { energyIid: energy.iid, energyCardId: energy.cardId },
  });
});

// v5.845：returnSelfActiveEnergyPost toHand 分支的「選能量放回手牌」picker 收尾。
regR('return-self-energy-pick-to-hand', (st, idx, _iids, params, _pool) => {
  const iids = _iids;
  if (iids.length === 0) return st;
  const active = st.players[idx].active;
  if (!active) return st;
  const set = new Set(iids);
  const moved = active.energyAttached.filter(e => set.has(e.iid));
  if (moved.length === 0) return st;
  const label = (params?.label as string) ?? '放回能量';
  let s = updatePlayer(st, idx, p => ({
    ...p,
    active: p.active ? { ...p.active, energyAttached: p.active.energyAttached.filter(e => !set.has(e.iid)) } : null,
    // ⚠ 原本手刻 `{cardId, iid}`，缺了 CardInstance 必填的 damage／energyAttached（半成品 instance）。
    //   改走中央的 toBareCard —— 它就是「離場一律裸化」的單一來源（Rule 38）。
    hand: [...p.hand, ...moved.map(toBareCard)],
  }));
  return addLog(s, `${label}：將 ${moved.length} 個能量放回手牌`, idx);
});

function returnOppActiveEnergyPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const defender = state.players[dIdx];
    if (!defender.active) return state;
      // v5.333：免疫招式效果的 active 不受此效果（C-17 per-target guard）
      {
        const _g = canApplyEffectToTarget(state, aIdx, defender.active, pool.get(defender.active.cardId), 'attack-effect', pool);
        if (_g.blocked) return addLog(state, `${label}：${_g.reason}`, aIdx);
      }
    const defName = pool.get(defender.active.cardId)?.name ?? '?';
    // v3.08 美納斯｜平穩境地：對手場上有美納斯 → 阻擋對手能量回對手手牌
    if (_calmGroundBlocks(state, (1 - aIdx) as 0 | 1, pool)) { // v5.985 被回手的是對手的能量
      return addLog(state, `${label}：對手場上有【平穩境地】，能量回手效果無效`, aIdx);
    }
    const energies = defender.active.energyAttached;
    if (energies.length === 0) {
      return addLog(state, `${label}：${defName} 沒有能量可放回`, aIdx);
    }
    const takeCount = Math.min(n, energies.length);
    const returned = energies.slice(energies.length - takeCount);
    const remaining = energies.slice(0, energies.length - takeCount);
    let s = addLog(state, `${label}：${defName} 的 ${takeCount} 張能量放回對手手牌`, aIdx);
    return updatePlayer(s, dIdx, p => {
      if (!p.active) return p;
      return {
        ...p,
        active: { ...p.active, energyAttached: remaining },
        hand: [...p.hand, ...returned],
      };
    });
  };
}

function countDamagedSelfMultiplyPre(per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    const all = [p.active, ...p.bench].filter((x): x is CardInstance => !!x);
    const count = all.filter(c => c.damage > 0).length;
    const dmg = count * per;
    return {
      state: addLog(state, `${label}：自己被傷害的寶可夢 ${count} 隻 × ${per} → ${dmg}`, aIdx),
      damage: dmg,
    };
  };
}

// 1. 比克提尼|燒落 — 30 + 丟對手戰鬥場 1 張特殊能量
regPre('比克提尼|燒落', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('比克提尼|燒落', discardOppActiveEnergyPost('燒落', 'special'));

// 2. 大蔥鴨|音速斬 — 30 + 丟對手戰鬥場 1 張特殊能量
regPre('大蔥鴨|音速斬', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('大蔥鴨|音速斬', discardOppActiveEnergyPost('音速斬', 'special'));

// 3. 吼叫尾ex|咬碎 — 120 + 丟對手戰鬥場 1 張能量（任意）
regPre('吼叫尾ex|咬碎', (state, _aIdx, _pool) => ({ state, damage: 120 }));
regPost('吼叫尾ex|咬碎', discardOppActiveEnergyPost('咬碎', 'any'));

// 4. 狡猾天狗|能量閉環 — 140 + 將 1 張自身能量放回手牌
regPre('狡猾天狗|能量閉環', (state, _aIdx, _pool) => ({ state, damage: 140 }));
regPost('狡猾天狗|能量閉環', returnSelfActiveEnergyPost(1, true, '能量閉環'));

// 5. 鐵荊棘ex|伏特旋風 — 140 + 將 1 張自身能量改附於備戰
regPre('鐵荊棘ex|伏特旋風', (state, _aIdx, _pool) => ({ state, damage: 140 }));
regPost('鐵荊棘ex|伏特旋風', returnSelfActiveEnergyPost(1, false, '伏特旋風'));

// 6. 鐵轍跡|路徑輪 — 60 + 將 1 張自身能量改附於備戰
regPre('鐵轍跡|路徑輪', (state, _aIdx, _pool) => ({ state, damage: 60 }));
regPost('鐵轍跡|路徑輪', returnSelfActiveEnergyPost(1, false, '路徑輪'));

// 7. 高傲雉雞|反轉之風 — 70 + 若希望，選擇 2 個對手戰鬥寶可夢身上的能量，放回對手手牌。
// v3.27：原 returnOppActiveEnergyPost(2, ...) 為自動取末端 N 張（違反 Rule 7「若希望」必須玩家選）。
//   改為 active-energy-discard picker（sourcePlayerIdx=dIdx + minCount=0 + 自訂 resolver 把能量放對手手）。
regPre('高傲雉雞|反轉之風', (state, _aIdx, _pool) => ({ state, damage: 70 }));
// >>> v6686-opponent-energy-return
regPost('高傲雉雞|反轉之風', returnOpponentEnergyUnitsPost('反轉之風', 'v327-unfezant-reverse-wind', 'hand'));
// <<< v6686-opponent-energy-return
regR('v327-unfezant-reverse-wind', (st, idx, iids, params, pool) => {
  // >>> v6686-wind-energy-return-resolver
  if (params?.opponentEnergyReturn === true) return resolveOpponentEnergyReturn(st, idx, iids, params, pool);
  // <<< v6686-wind-energy-return-resolver
  if (iids.length === 0) return addLog(st, '反轉之風：玩家選擇不發動效果', idx);
  const dIdx = (1 - idx) as 0 | 1;
  // v5.769：能量可能在對手 active（未KO）或棄牌區（已被本招式KO）→ source-agnostic pluck。
  let dp = st.players[dIdx];
  const moved: CardInstance[] = [];
  for (const iid of iids) {
    const { player, energy } = pluckOppEnergyActiveOrDiscard(dp, iid);
    if (energy) { dp = player; moved.push(energy); }
  }
  if (moved.length === 0) return st;
  const names = moved.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
  const players = [...st.players] as [PlayerState, PlayerState];
  players[dIdx] = { ...dp, hand: [...dp.hand, ...moved] };
  return addLog({ ...st, players }, `反轉之風：將對手的戰鬥寶可夢身上的 ${names}（${moved.length} 張）放回對手手牌`, idx);
});

// 8. 波士可多拉|發怒猛進 — 自己場上身上有傷害指示物的寶可夢數 × 50
regPre('波士可多拉|發怒猛進', countDamagedSelfMultiplyPre(50, '發怒猛進'));

// 9. 古月鳥|噴吐射擊 — 丟自身全部能量；對手 1 隻寶可夢受 120 傷害（備戰不計弱抗）
regPre('古月鳥|噴吐射擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('古月鳥|噴吐射擊', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  if (!att) return state;
  const attName = pool.get(att.cardId)?.name ?? '?';
  const energyCount = att.energyAttached.length;
  if (energyCount === 0) {
    return addLog(state, `噴吐射擊：${attName} 沒有能量可丟，招式失敗`, aIdx);
  }
  // 丟全部自身能量
  let s = addLog(state, `噴吐射擊：${attName} 丟棄全部 ${energyCount} 張能量`, aIdx);
  s = updatePlayer(s, aIdx, p => {
    if (!p.active) return p;
    return {
      ...p,
      active: { ...p.active, energyAttached: [] },
      discard: [...p.discard, ...p.active.energyAttached],
    };
  });
  const dIdx = (1 - aIdx) as 0 | 1;
  // 對手必定有 active（否則攻擊無法進行）
  if (!s.players[dIdx].active && s.players[dIdx].bench.length === 0) return s;
  s = addLog(s, '噴吐射擊：選擇對手任一寶可夢造成 120 傷害', aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'snipe-variable',
    params: { includeActive: true, damage: 120, label: '噴吐射擊' },
  });
});

// 10. 噬沙堡爺ex|重晶石之獄 — 對手所有備戰設置 damage 直到剩 HP=100
regPre('噬沙堡爺ex|重晶石之獄', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('噬沙堡爺ex|重晶石之獄', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defender = state.players[dIdx];
  if (defender.bench.length === 0) {
    return addLog(state, '重晶石之獄：對手無備戰寶可夢', aIdx);
  }
  // v4.51 Phase 2：per-target 加 canApplyEffectToTarget（attack-effect）— 原版完全沒檢查
  //   涵蓋對戰圓形 / 球形盾牌 / 藏隱 / 深度下潛 / 羽毛化石 / 抵抗之幕 / 薄霧 / 全能硬殼 等
  const blockedNames: string[] = [];
  let s = state;
  const newBench = defender.bench.map(c => {
    const card = pool.get(c.cardId);
    const hp = effectiveHPInline(c, pool, s);  // v5.952 有效HP(含+HP加成)
    if (hp <= 100) return c;
    const targetDamage = hp - 100;
    if (c.damage >= targetDamage) return c;
    // defense check
    const guard = canApplyEffectToTarget(s, aIdx, c, card, 'attack-effect', pool, { isBench: true });
    if (guard.blocked) {
      blockedNames.push(`${card?.name ?? '?'}(${guard.reason})`);
      return c;
    }
    return { ...c, damage: targetDamage };
  });
  const affected = newBench.filter((c, i) => c.damage !== defender.bench[i].damage).length;
  const players = [...s.players] as [PlayerState, PlayerState];
  players[dIdx] = { ...defender, bench: newBench };
  s = addLog({ ...s, players }, `重晶石之獄：對手備戰 ${affected} 隻被放置傷害指示物至剩 HP 100`, aIdx);
  if (blockedNames.length > 0) {
    s = addLog(s, `重晶石之獄：${blockedNames.join('、')} 未受影響`, aIdx);
  }
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38z v1.76 H 標第 21 波 — snipe + stadium discard + peek hand（12 張）
//
// Helpers:
//   oppSnipePost(dmg, label) — 設置 pending 讓玩家選對手任一寶可夢造成 dmg（走 snipe-variable）
//   discardStadiumPost(label, failIfNone?) — 攻後丟棄場上競技場；failIfNone=true 時若無競技場則無效
//   peekOppHandPost(label) — 攻後「查看對手手牌」；目前僅記 log（UI 未來可做 reveal UI）
// ══════════════════════════════════════════════════════════════════════════════

function oppSnipePost(dmg: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const defender = state.players[dIdx];
    // 若對手場上沒有任何寶可夢，跳過（理論不可能）
    if (!defender.active && defender.bench.length === 0) return state;
    const s = addLog(state, `${label}：選擇對手任一寶可夢造成 ${dmg} 傷害`, aIdx);
    return withPending(s, {
      type: 'opp-poke-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'snipe-variable',
      params: { includeActive: true, damage: dmg, label },
    });
  };
}

// ⭐v6.672 export：M7 鯰魚王｜激烈搖晃（m7_wave2.ts）
export function discardStadiumPost(label: string, failIfNone: boolean = false): AttackPostFn {
  return (state, aIdx, pool) => {
    if (!state.activeStadium) {
      if (failIfNone) return addLog(state, `${label}：場上無競技場，招式效果失敗`, aIdx);
      return addLog(state, `${label}：場上無競技場`, aIdx);
    }
    const stadiumName = pool.get(state.activeStadium.cardId)?.name ?? '競技場';
    // v2.244：用 discardActiveStadium helper 丟回擁有者棄牌堆
    return addLog(discardActiveStadium(state, aIdx), `${label}：${stadiumName} 被丟棄`, aIdx);
  };
}

// v5.876：查看對手手牌是玩家權益(重要戰略資訊)。開 hand-choose picker(sourcePlayerIdx=對手,maxCount0
//   純查看,參考枇琶 v2.41)讓玩家在畫面上完整查看對手整副手牌;public log 只張數(不洩漏卡名給觀戰者,
//   對齊 addPrivateLog 隱私模型);對手手牌空則跳過。整副手牌由 UI +page.svelte 揭露區塊(hand-choose +
//   sourcePlayerIdx!=actorIdx)顯示。
export function openPeekOppHandView(state: GameState, aIdx: 0 | 1, label: string): GameState {
  const dIdx = (1 - aIdx) as 0 | 1;
  const hand = state.players[dIdx].hand;
  if (hand.length === 0) {
    return addLog(state, `${label}：對手手牌為空`, aIdx);
  }
  const s = addLog(state, `${label}：查看對手手牌（${hand.length} 張）`, aIdx);
  return withPending(s, {
    type: 'hand-choose', actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 0, maxCount: 0,
    effectKey: 'peek-opp-hand-view-only',
    params: { validIids: [], titleOverride: `${label}：查看對手手牌（僅供查看，確認後結束）` },
  });
}
regR('peek-opp-hand-view-only', (state) => state);

export function peekOppHandPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => openPeekOppHandView(state, aIdx, label);
}

// 1-5. 簡單 snipe（對對手任一寶可夢造成 dmg，備戰不計弱抗）
regPre('變隱龍|舌之鞭打', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('變隱龍|舌之鞭打', oppSnipePost(30, '舌之鞭打'));

regPre('雷伊布|直擊彈', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('雷伊布|直擊彈', oppSnipePost(30, '直擊彈'));

regPre('拉帝歐斯|直擊飛行', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('拉帝歐斯|直擊飛行', oppSnipePost(50, '直擊飛行'));

regPre('吉雉雞ex|殘酷箭', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('吉雉雞ex|殘酷箭', oppSnipePost(100, '殘酷箭'));

regPre('閃焰王牌ex|石榴石截擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('閃焰王牌ex|石榴石截擊', oppSnipePost(180, '石榴石截擊'));

// 6. 盔甲鳥|大風暴 — 90 + 丟棄場上競技場卡
regPre('盔甲鳥|大風暴', (state, _aIdx, _pool) => ({ state, damage: 90 }));
regPost('盔甲鳥|大風暴', discardStadiumPost('大風暴', false));

// 7. 無極汰那|世界之末 — 230 + 丟棄場上競技場（無則失敗）
// pre 依競技場存在設定傷害，不存在則 0
regPre('無極汰那|世界之末', (state, aIdx, _pool) => {
  if (!state.activeStadium) {
    return { state: addLog(state, '世界之末：場上無競技場，招式失敗', aIdx), damage: 0 };
  }
  return { state, damage: 230 };
});
regPost('無極汰那|世界之末', discardStadiumPost('世界之末', false));

// 8. 毛辮羊|搗碎 — 30 + 可選丟棄競技場（AI 永遠丟）
regPre('毛辮羊|搗碎', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('毛辮羊|搗碎', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '搗碎：選擇「否」 — 不丟競技場', aIdx);
  const _cb: AttackPostFn = discardStadiumPost('搗碎', false);
  return _cb(state, aIdx, pool);
});

// 9. 毛毛角羊|搗碎 — 70 + 可選丟棄競技場（AI 永遠丟）
regPre('毛毛角羊|搗碎', (state, _aIdx, _pool) => ({ state, damage: 70 }));
regPost('毛毛角羊|搗碎', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '搗碎：選擇「否」 — 不丟競技場', aIdx);
  const _cb: AttackPostFn = discardStadiumPost('搗碎', false);
  return _cb(state, aIdx, pool);
});

// 10-11. peek opp hand 類（僅 log，真實 reveal UI 另做）
regPre('咕咕|靜默之翼', (state, _aIdx, _pool) => ({ state, damage: 20 }));
regPost('咕咕|靜默之翼', peekOppHandPost('靜默之翼'));

regPre('催眠貘|不祥視線', (state, _aIdx, _pool) => ({ state, damage: 10 }));
regPost('催眠貘|不祥視線', peekOppHandPost('不祥視線'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38aa v1.77 H 標第 22 波 — heal-any-own + 呼朋引伴 + deck-mill（15 張）
//
// Helpers:
//   healAnyOwnPost(amount, label) — 攻後設置 pending heal-target（重用 'heal-30' resolver）
//   benchBasicFromDeckPost(max, label) — 攻後設置 pending deck-search Basic → bench
//   millSelfDeckTopPost(n, label) — 攻後丟自己牌庫頂 n 張
//   millOppDeckTopPost(n, label) — 攻後丟對手牌庫頂 n 張
// ══════════════════════════════════════════════════════════════════════════════

function healAnyOwnPost(amount: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    const all = [p.active, ...p.bench].filter((x): x is CardInstance => !!x);
    if (!all.some(c => c.damage > 0)) {
      return addLog(state, `${label}：沒有寶可夢需要療傷`, aIdx);
    }
    let s = addLog(state, `${label}：選擇恢復 ${amount} HP 的寶可夢`, aIdx);
    return withPending(s, {
      type: 'heal-target',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: amount === 30 ? 'heal-30' : amount === 120 ? 'heal-120' : 'heal-30',
      params: { healAmount: amount, discardEnergy: 0 },
    });
  };
}

function benchBasicFromDeckPost(max: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const player = state.players[aIdx];
    // v5.041：bench limit 改 getBenchLimit (5→8)
    const limit = getOwnBenchLimit(state, aIdx, pool);
    if (player.bench.length >= limit) return addLog(state, `${label}：備戰區已滿`, aIdx);
    const slots = limit - player.bench.length;
    const takeMax = Math.min(max, slots);
    let s = addLog(state, `${label}：從牌庫選最多 ${takeMax} 張基礎寶可夢放備戰`, aIdx);
    return withPending(s, {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Basic',
      minCount: 0, maxCount: takeMax,
      effectKey: 'bench-basic-from-deck',
    });
  };
}

// v6.345：export 供 M6a 批次5 卡檔復用（暴飛龍ex｜龍之波動）。
//   實作下沉到 millSelfTopCards —— 「將自己的牌庫上方 N 張卡丟棄」只有那一份判準，
//   讓「丟完還要從其中選 1 張」的 莫魯貝可｜選點心 共用同一段，不再抄第二份（Rule 38）。
export function millSelfDeckTopPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => millSelfTopCards(state, aIdx, pool, n, label).state;
}

export function millOppDeckTopPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const p = state.players[dIdx];
    if (p.deck.length === 0) return addLog(state, `${label}：對手牌庫為空`, aIdx);
    const taken = p.deck.slice(0, n);
    // v5.194：log 加上實際丟棄的卡名（玩家可確認 mill 到什麼牌），仿枇琶 log pattern
    const takenNames = taken.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    let s = updatePlayer(
      addLog(state, `${label}：對手牌庫上方 ${taken.length} 張丟入棄牌區 — ${takenNames}`, aIdx),
      dIdx,
      pl => ({ ...pl, deck: pl.deck.slice(taken.length), discard: [...pl.discard, ...taken] }),
    );
    // v2.388 堅果啞鈴｜整人擊落 trigger
    s = triggerOakeyeMillIfApplicable(s, dIdx, taken, pool);
    return s;
  };
}

// ── pending heal（2 張） ────────────────────────────────────────────────────
regPre('啃果蟲|營養素', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('啃果蟲|營養素', healAnyOwnPost(30, '營養素'));

regPre('花蓓蓓|療傷', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('花蓓蓓|療傷', healAnyOwnPost(30, '療傷'));

// ── 造傷 + self heal by dealt-damage（2 張；v2.236 不再簡化）─────────────────
//   v2.236 升級為「實際造成的傷害量」(state.lastDealtDamage)，含弱抗 / 道具減傷
//   （原版只算 base dmg 30，對手有弱抗時不正確；共用 selfHealByDealtPost helper，
//    與朽木妖|終極吸取 同 pattern）。
export function selfHealByDealtPost(attackName: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const actual = state.lastDealtDamage ?? 0;
    if (actual <= 0) return addLog(state, `${attackName}：實際傷害為 0，不回血`, aIdx);
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (!att.active) return state;
    const attName = pool.get(att.active.cardId)?.name ?? '?';
    const newDmg = Math.max(0, att.active.damage - actual);
    const realHeal = att.active.damage - newDmg;
    if (realHeal === 0) return addLog(state, `${attackName}：${attName} 沒有受傷，不回血`, aIdx);
    att.active = { ...att.active, damage: newDmg };
    players[aIdx] = att;
    return addLog({ ...state, players },
      `${attackName}：${attName} 恢復 ${realHeal} HP（=本招式造成的 ${actual} 傷害）`, aIdx);
  };
}
regPre('鐵毒蛾|吸納', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('鐵毒蛾|吸納', selfHealByDealtPost('吸納'));

regPre('火神蛾|吸血', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('火神蛾|吸血', selfHealByDealtPost('吸血'));

// ── 呼朋引伴 / 組成陣形 系列（5 張）───────────────────────────────────────────
regPre('狗仔包|香味', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('狗仔包|香味', benchBasicFromDeckPost(1, '香味'));

regPre('燭光靈|呼朋引伴', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('燭光靈|呼朋引伴', benchBasicFromDeckPost(1, '呼朋引伴'));

regPre('粉蝶蟲|呼朋引伴', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('粉蝶蟲|呼朋引伴', benchBasicFromDeckPost(1, '呼朋引伴'));

regPre('大顎蟻|呼朋引伴', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('大顎蟻|呼朋引伴', benchBasicFromDeckPost(2, '呼朋引伴'));

regPre('列陣兵|組成陣形', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('列陣兵|組成陣形', benchBasicFromDeckPost(2, '組成陣形'));

// ── 牌庫 mill（6 張）─────────────────────────────────────────────────────────
// 自己 mill
regPre('斧牙龍|龍之波動', (state, _aIdx, _pool) => ({ state, damage: 80 }));
regPost('斧牙龍|龍之波動', millSelfDeckTopPost(1, '龍之波動'));

regPre('雙斧戰龍|龍之波動', (state, _aIdx, _pool) => ({ state, damage: 230 }));
regPost('雙斧戰龍|龍之波動', millSelfDeckTopPost(3, '龍之波動'));

regPre('古簡蝸|捲入鞭打', (state, _aIdx, _pool) => ({ state, damage: 130 }));
regPost('古簡蝸|捲入鞭打', millSelfDeckTopPost(3, '捲入鞭打'));

// 對手 mill
regPre('螺釘地鼠|掘掘', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('螺釘地鼠|掘掘', millOppDeckTopPost(1, '掘掘'));

regPre('龍頭地鼠|挖洞爪', (state, _aIdx, _pool) => ({ state, damage: 20 }));
regPost('龍頭地鼠|挖洞爪', millOppDeckTopPost(1, '挖洞爪'));

regPre('三首惡龍ex|粉碎頭', (state, _aIdx, _pool) => ({ state, damage: 200 }));
regPost('三首惡龍ex|粉碎頭', millOppDeckTopPost(3, '粉碎頭'));

regPre('單首龍|踩落', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('單首龍|踩落', millOppDeckTopPost(1, '踩落'));

regPre('雙首暴龍|踩落', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('雙首暴龍|踩落', millOppDeckTopPost(2, '踩落'));

// ── Session 38ab (v1.78) H 標第 23 波：deck/discard search to hand + self-swap ──
// 共同 helper：攻擊後自己切換（備戰選 1 → 與出場互換）
/** 自己有沒有得換（「將這隻寶可夢與備戰寶可夢互換」做不做得到）。⭐v6.771 */
export function canSelfSwap(state: GameState, aIdx: 0 | 1): boolean {
  return !!state.players[aIdx].active && state.players[aIdx].bench.length > 0;
}
/**
 * ⭐v6.771（站長 2026-12-27 判定第 ④、12 題）招式「●●。然後，▲▲」的共用判準：前半沒有執行 ⇒ 後半不執行（手冊 E-20；
 *   Q[1414] 潛入補給、Q[579] 激動森巴）。招式本身照常、傷害照算。全站「前半沒做到」的分支都走這一句。
 */
export function thenNotExecuted(state: GameState, aIdx: 0 | 1, label: string, why: string): GameState {
  return addLog(state, `${label}：${why}，「然後」之後的效果不執行`, aIdx);
}
/** 「將這隻寶可夢與備戰寶可夢互換。然後，…」 */
export function selfSwapThenPost(label: string, then: AttackPostFn): AttackPostFn {
  return (state, aIdx, pool, action) => {
    if (!canSelfSwap(state, aIdx)) return thenNotExecuted(state, aIdx, label, '備戰區沒有寶可夢，無法互換');
    return then(selfSwapPost(label, undefined, true)(state, aIdx, pool, action), aIdx, pool, action);
  };
}
export function selfSwapPost(label: string, benchType?: EnergyType, thenFollows = false): AttackPostFn {
  // ⭐v6.702（審查 P2-1）：卡面「與備戰區的【X】寶可夢互換」（鍬農炮蟲｜伏特替換）⇒ benchType 限定候選；
  //   屬性一律走場上有效屬性（fieldPokemonHasType）。候選以 params.validIids 宣告：UI（fieldPickerBaseCandidates）、
  //   AI 與引擎的中央消毒閘 sanitizeSelectedIids 都以它為準 ⇒ 送不在清單內的 iid 會被濾掉。
  return (state, aIdx, pool) => {
    const player = state.players[aIdx];
    if (!canSelfSwap(state, aIdx)) {
      return addLog(state, `${label}：備戰區沒有寶可夢，無法切換`, aIdx);
    }
    const validIids = benchType
      ? player.bench.filter(b => fieldPokemonHasType(state, aIdx, b, pool, benchType)).map(b => b.iid)
      : undefined;
    if (validIids && validIids.length === 0) {
      return addLog(state, `${label}：備戰區沒有【${ENERGY_LABEL[benchType!]}】寶可夢，無法互換`, aIdx);
    }
    const s = addLog(state, `${label}：選擇換入的備戰寶可夢`, aIdx);
    return withPending(s, {
      type: 'bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'do-switch',
      ...(validIids || thenFollows ? { params: { ...(validIids ? { validIids } : {}), ...(thenFollows ? { thenFollows: true } : {}) } } : {}),
    });
  };
}

// 從牌庫選 N 張（filter）加手牌（使用 search-to-hand-reshuffle）
// v6.068：export 供 M6 批次6 復用（原為 local，行為未變）
export function deckSearchToHandPost(max: number, filter: string, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    if (p.deck.length === 0) return addLog(state, `${label}：牌庫為空`, aIdx);
    const s = addLog(state, `${label}：從牌庫選最多 ${max} 張（${filter}）加手牌`, aIdx);
    return withPending(s, {
      type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter, minCount: 0, maxCount: max,
      effectKey: 'search-to-hand-reshuffle',
    });
  };
}

// ── 自己切換（5 張） ─────────────────────────────────────────────────────────
regPre('原蓋海龜|飛濺迴轉', (state, _aIdx, _pool) => ({ state, damage: 70 }));
regPost('原蓋海龜|飛濺迴轉', selfSwapPost('飛濺迴轉'));

regPre('粉蝶蛹|走來走去', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('粉蝶蛹|走來走去', selfSwapPost('走來走去'));

regPre('醜醜魚|躍起逃走', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('醜醜魚|躍起逃走', selfSwapPost('躍起逃走'));

regPre('沙漠蜻蜓ex|風暴返', (state, _aIdx, _pool) => ({ state, damage: 130 }));
regPost('沙漠蜻蜓ex|風暴返', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '風暴返：選擇「否」 — 不互換', aIdx);
  const _cb: AttackPostFn = selfSwapPost('風暴返');
  return _cb(state, aIdx, pool);
});

regPre('鍬農炮蟲|伏特替換', (state, _aIdx, _pool) => ({ state, damage: 90 }));
regPost('鍬農炮蟲|伏特替換', selfSwapPost('伏特替換', 'Lightning'));   // ⭐v6.702 卡面「與備戰區的【雷】寶可夢互換」

// ── 牌庫選基本能量到手牌（1張 — 小火馬 svhk） ──────────────────────────────
regPre('小火馬|蓄能量', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('小火馬|蓄能量', deckSearchToHandPost(1, 'BasicEnergy', '蓄能量'));

// ── 牌庫選基本能量到手牌（2張 — 基拉祈） ──────────────────────────────────
regPre('基拉祈|蓄能量', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('基拉祈|蓄能量', deckSearchToHandPost(2, 'BasicEnergy', '蓄能量'));

regPre('厄鬼椪 碧草面具|步山', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('厄鬼椪 碧草面具|步山', deckSearchToHandPost(2, 'BasicEnergy', '步山'));

regPre('花葉蒂|小使者', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('花葉蒂|小使者', deckSearchToHandPost(3, 'BasicEnergy', '小使者'));

regPre('索財靈|小使者', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('索財靈|小使者', deckSearchToHandPost(2, 'BasicEnergy', '小使者'));

// 伊布|鮮豔捕捉 — 最多 3 張各不同屬性的基本能量
// v2.162：用新 filter 'BasicEnergy:DistinctTypes' 讓 UI 端動態排除已選屬性
regPre('伊布|鮮豔捕捉', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('伊布|鮮豔捕捉', (state, aIdx, _pool) => {
  const p = state.players[aIdx];
  if (p.deck.length === 0) return addLog(state, '鮮豔捕捉：牌庫為空', aIdx);
  const s = addLog(state, '鮮豔捕捉：從牌庫選最多 3 張各不同屬性的基本能量加手牌', aIdx);
  return withPending(s, {
    type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'BasicEnergy:DistinctTypes',
    minCount: 0, maxCount: 3,
    effectKey: 'search-to-hand-reshuffle',
  });
});

// 光電傘蜥|拋物面充電 — 從牌庫選最多 4 張能量卡加手牌（含特殊能量）
//   v2.235 已升級：filter 'Energy' = supertype===Energy（任意基本/特殊能量），
//   無遺漏，符合卡面「能量卡」（不再簡化）。
regPre('光電傘蜥|拋物面充電', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('光電傘蜥|拋物面充電', deckSearchToHandPost(4, 'Energy', '拋物面充電'));

// ── 牌庫選寶可夢到手牌（2 張） ──────────────────────────────────────────────
regPre('幾何雪花|呼喚信號', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('幾何雪花|呼喚信號', deckSearchToHandPost(1, 'Pokemon', '呼喚信號'));

// 卡璞・鳴鳴|召喚雷電 — 最多 2 張【雷】寶可夢
regPre('卡璞・鳴鳴|召喚雷電', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('卡璞・鳴鳴|召喚雷電', deckSearchToHandPost(2, 'Pokemon:Lightning', '召喚雷電'));

// ── 棄牌區選卡到手牌（3 張） ────────────────────────────────────────────────
regPre('呆呆獸|垂尾巴', (state, _aIdx, _p) => ({ state, damage: 0 }));
// 'Pokemon' filter — 棄牌區寶可夢
regPost('呆呆獸|垂尾巴', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  const cand = p.discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Pokemon';
  });
  if (cand.length === 0) return addLog(state, '垂尾巴：棄牌區沒有寶可夢', aIdx);
  const s = addLog(state, '垂尾巴：從棄牌區選 1 張寶可夢加手牌', aIdx);
  return withPending(s, {
    type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Pokemon', minCount: 1, maxCount: 1,
    effectKey: 'discard-to-hand',
  });
});

regPre('咚咚鼠|電磁聲納', (state, _aIdx, _p) => ({ state, damage: 0 }));
regPost('咚咚鼠|電磁聲納', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  const cand = p.discard.filter(c => pool.get(c.cardId)?.supertype === 'Trainer');
  if (cand.length === 0) return addLog(state, '電磁聲納：棄牌區沒有訓練家卡', aIdx);
  const s = addLog(state, '電磁聲納：從棄牌區選 1 張訓練家卡加手牌', aIdx);
  return withPending(s, {
    type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Trainer', minCount: 1, maxCount: 1,
    effectKey: 'discard-to-hand',
  });
});

regPre('霏歐納|招喚', (state, _aIdx, _p) => ({ state, damage: 0 }));
regPost('霏歐納|招喚', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  const cand = p.discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Trainer' && card.subtype === 'Supporter';
  });
  if (cand.length === 0) return addLog(state, '招喚：棄牌區沒有支援者卡', aIdx);
  const s = addLog(state, '招喚：從棄牌區選 1 張支援者卡加手牌', aIdx);
  return withPending(s, {
    type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Supporter', minCount: 1, maxCount: 1,
    effectKey: 'discard-to-hand',
  });
});

// ── 優雅貓|能量攪拌 跳過（太複雜的任意方式改附）────────────────────────────

// ── 狙射樹梟|強力射擊 170 — 若無法丟基本草能量則招式失敗 ────────────────────
// >>> v6771-hand-cost-or-fail
/**
 * ⭐v6.771（站長 2026-12-27 判定第 18 題；手冊 E-33 FAQ 花切舞、Q[931]、Q[911]）：
 *   「從自己的手牌將 N 張「基本【X】能量」卡丟棄。…若無法丟棄…則這個招式失敗。」
 *   手牌夠 ⇒ 出招前問「丟棄／不丟（招式失敗）」（沿用 binary-yes-no 視窗，不能只丟一部分）；沒帶答覆（AI／借招）＝丟棄。
 *   手牌不夠 ⇒ 不問，招式失敗。付了代價時記 _attackOptInPaid（大蛇吐息的昏厥在 POST 要看）。
 */
export function registerHandCostOrFail(
  key: string, type: EnergyType, n: number, damage: number, effectOnPaid?: AttackPostFn,
): void {
  const label = key.slice(key.indexOf('|') + 1);
  const zh = ENERGY_LABEL[type];
  const costCards = (state: GameState, aIdx: 0 | 1, pool: Map<string, Card>) =>
    state.players[aIdx].hand.filter(c => isBasicEnergyOfType(pool.get(c.cardId), type));
  ATTACK_PRE_DISCARD_CHOICE.set(key, {
    min: 0, max: null, scope: 'binary-yes-no', baseDamage: 0, damagePerEnergy: 0,
    choicePrompt: `是否從手牌將 ${n} 張「基本【${zh}】能量」卡丟棄？`,
    choiceYesLabel: `丟棄 ${n} 張`,
    choiceNoLabel: '不丟（招式失敗）',
    askWhen: (state, aIdx, pool) => costCards(state, aIdx, pool).length >= n,
  });
  regPre(key, (state, aIdx, pool, action) => {
    const have = costCards(state, aIdx, pool);
    if (have.length < n) return { state: addLog(state, `${label}：手牌的基本【${zh}】能量不足 ${n} 張，招式失敗`, aIdx), damage: 0 };
    if (action?.discardedEnergyIids !== undefined && action.discardedEnergyIids.length === 0) {
      return { state: addLog(state, `${label}：選擇不丟棄，招式失敗`, aIdx), damage: 0 };
    }
    const pay = new Set(have.slice(-n).map(c => c.iid));
    const s = updatePlayer(addLog(state, `${label}：丟棄手牌 ${n} 張基本【${zh}】能量`, aIdx), aIdx, p => ({
      ...p, hand: p.hand.filter(c => !pay.has(c.iid)), discard: [...p.discard, ...p.hand.filter(c => pay.has(c.iid))],
    }));
    return { state: effectOnPaid ? { ...s, _attackOptInPaid: key } : s, damage };
  });
  if (effectOnPaid) regPost(key, (state, aIdx, pool, action) => {
    if (state._attackOptInPaid !== key) return state;
    const { _attackOptInPaid: _paid, ...rest } = state;
    return effectOnPaid(rest, aIdx, pool, action);
  });
}
// <<< v6771-hand-cost-or-fail
registerHandCostOrFail('狙射樹梟|強力射擊', 'Grass', 1, 170);

// ── 超甲狂犀|直衝鑽 180 — 丟對手戰鬥寶可夢 1 張能量（任意）──────────────────
regPre('超甲狂犀|直衝鑽', (state, _aIdx, _pool) => ({ state, damage: 180 }));
regPost('超甲狂犀|直衝鑽', discardOppActiveEnergyPost('直衝鑽', 'any'));

// ── 爆焰龜獸|灼燒盡 — 對手戰鬥場是 ex 才生效 ────────────────────────────────
regPre('爆焰龜獸|灼燒盡', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('爆焰龜獸|灼燒盡', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  if (!def) return state;
  // v5.810：丟對手能量是招式效果 → 化隱/純樸等免疫者不被丟。
  {
    const _g = canApplyEffectToTarget(state, aIdx, def, pool.get(def.cardId), 'attack-effect', pool);
    if (_g.blocked) return addLog(state, `灼燒盡：${pool.get(def.cardId)?.name ?? '?'}｜${_g.reason}（不丟能量）`, aIdx);
  }
  const defCard = pool.get(def.cardId);
  if (!defCard || !isPokemonExCard(defCard)) {   // ⭐v6.404 卡面「選擇1個對手的戰鬥場的「寶可夢【ex】」…」
    return addLog(state, '灼燒盡：對手戰鬥寶可夢非 ex，無效果', aIdx);
  }
  if (def.energyAttached.length === 0) {
    return addLog(state, '灼燒盡：對手戰鬥 ex 寶可夢無附加能量', aIdx);
  }
  const last = def.energyAttached[def.energyAttached.length - 1];
  const defName = defCard.name;
  const lastEnergyName = pool.get(last.cardId)?.name ?? '能量';
  const s = addLog(state, `灼燒盡：丟棄對手 ${defName} 身上的 ${lastEnergyName}`, aIdx);
  return updatePlayer(s, dIdx, pl => {
    if (!pl.active) return pl;
    return {
      ...pl,
      active: { ...pl.active, energyAttached: pl.active.energyAttached.slice(0, -1) },
      discard: [...pl.discard, last],
    };
  });
});

// ── 月亮伊布ex|縞瑪瑙 — 丟自身全部能量 + 獲得 1 張獎賞 ─────────────────────
regPre('月亮伊布ex|縞瑪瑙', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('月亮伊布ex|縞瑪瑙', (state, aIdx, pool) => {
  let s = state;
  const p = s.players[aIdx];
  if (p.active && p.active.energyAttached.length > 0) {
    const energies = p.active.energyAttached;
    s = addLog(s, `縞瑪瑙：丟棄自身 ${energies.length} 張能量`, aIdx);
    s = updatePlayer(s, aIdx, pl => {
      if (!pl.active) return pl;
      return {
        ...pl,
        active: { ...pl.active, energyAttached: [] },
        discard: [...pl.discard, ...energies],
      };
    });
  }
  if (s.players[aIdx].prizes.length === 0) {
    return addLog(s, '縞瑪瑙：獎賞區已空，無法獲得獎賞', aIdx);
  }
  s = addLog(s, '縞瑪瑙：額外待取 1 張獎賞（按「取得」按鈕領取）', aIdx);
  // v3.792 Rule 10：改用 addPendingPrize（移除直接 prize→hand），讓玩家點「取得」按鈕。
  s = addPendingPrize(s, aIdx, 1, pool);
  return s;
});

// ── 烈咬陸鯊ex|音波奇襲 — 丟 2 自身能量 + 對手 1 隻任意 120 ──────────────────
regPre('烈咬陸鯊ex|音波奇襲', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('烈咬陸鯊ex|音波奇襲', (state, aIdx, pool) => {
  let s = state;
  // 先丟 2 張自身能量（從後往前）
  const p = s.players[aIdx];
  if (!p.active) return s;
  const take = Math.min(2, p.active.energyAttached.length);
  if (take < 2) {
    return addLog(s, '音波奇襲：自身能量不足 2 張', aIdx);
  }
  const removed = p.active.energyAttached.slice(-2);
  s = addLog(s, '音波奇襲：丟棄自身 2 張能量', aIdx);
  s = updatePlayer(s, aIdx, pl => {
    if (!pl.active) return pl;
    return {
      ...pl,
      active: { ...pl.active, energyAttached: pl.active.energyAttached.slice(0, -2) },
      discard: [...pl.discard, ...removed],
    };
  });
  return oppSnipePost(120, '音波奇襲')(s, aIdx, pool);
});

// ── 大電海燕|風暴伏特 160 — 將自身所有能量「以任意方式」改附於備戰寶可夢 ──────
//   v2.220：升級為逐張選擇 — 每張能量可附到不同備戰寶可夢（之前簡化為全部到 1 隻）
//   實作：先把 active 上所有能量拔下來，依張數開 N 次 bench-choose pending，
//        每次 resolver 把當前 1 張能量附到玩家選的備戰，再開下一個 pending；
//        params.remainingEnergies 攜帶剩餘待分配的能量陣列。
regPre('大電海燕|風暴伏特', (state, _aIdx, _pool) => ({ state, damage: 160 }));
regPost('大電海燕|風暴伏特', (state, aIdx, _pool) => {
  const p = state.players[aIdx];
  if (!p.active || p.active.energyAttached.length === 0) {
    return addLog(state, '風暴伏特：自身無能量可改附', aIdx);
  }
  if (p.bench.length === 0) {
    return addLog(state, '風暴伏特：備戰區沒有寶可夢', aIdx);
  }
  const energies = p.active.energyAttached;
  // 先把能量從 active 拔下來（暫存在 pending params 裡）
  let s = updatePlayer(state, aIdx, pl => {
    if (!pl.active) return pl;
    return { ...pl, active: { ...pl.active, energyAttached: [] } };
  });
  s = addLog(s, `風暴伏特：將自身 ${energies.length} 張能量逐一改附於備戰寶可夢`, aIdx);
  return withPending(s, {
    type: 'bench-choose', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'storm-volt-distribute',
    params: { remainingEnergies: energies, totalCount: energies.length, placedCount: 0 },
  });
});
regR('storm-volt-distribute', (st, idx, iids, params, pool) => {
  const remaining = (params?.remainingEnergies as CardInstance[] | undefined) ?? [];
  const totalCount = (params?.totalCount as number) ?? remaining.length;
  const placedCount = (params?.placedCount as number) ?? 0;
  if (remaining.length === 0) return st;
  const targetIid = iids[0];
  const energy = remaining[0];
  const rest = remaining.slice(1);
  const p = st.players[idx];
  const target = p.bench.find(c => c.iid === targetIid);
  if (!target) {
    // 目標不存在（例：被互換到別處）：把剩下的能量直接送到棄牌區避免遺失
    let s = addLog(st, `風暴伏特：目標備戰已不存在，剩餘 ${remaining.length} 張能量送往棄牌區`, idx);
    return updatePlayer(s, idx, pl => ({ ...pl, discard: [...pl.discard, ...remaining] }));
  }
  const targetName = pool.get(target.cardId)?.name ?? '?';
  let s = addLog(st, `風暴伏特：將第 ${placedCount + 1}/${totalCount} 張能量改附於 ${targetName}`, idx);
  s = updatePlayer(s, idx, pl => ({
    ...pl,
    bench: pl.bench.map(c => c.iid === targetIid
      ? { ...c, energyAttached: [...c.energyAttached, energy] }
      : c),
  }));
  if (rest.length > 0) {
    return withPending(s, {
      type: 'bench-choose', actorIdx: idx, sourcePlayerIdx: idx,
      minCount: 1, maxCount: 1,
      effectKey: 'storm-volt-distribute',
      params: { remainingEnergies: rest, totalCount, placedCount: placedCount + 1 },
    });
  }
  return s;
});

// ── （legacy）storm-volt-move resolver — 由「飄浮泡泡 太陽的樣子｜陽光支援」共用 ──
//   陽光支援 卡面：「全部改附於1隻備戰寶可夢身上。」（單一目標，正確簡單版）
regR('storm-volt-move', (st, idx, iids, _params, pool) => {
  const targetIid = iids[0];
  const p = st.players[idx];
  if (!p.active) return st;
  const target = p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const energies = p.active.energyAttached;
  const targetName = pool.get(target.cardId)?.name ?? '?';
  let s = addLog(st, `陽光支援：將 ${energies.length} 張能量改附於 ${targetName}`, idx);
  return updatePlayer(s, idx, pl => {
    if (!pl.active) return pl;
    return {
      ...pl,
      active: { ...pl.active, energyAttached: [] },
      bench: pl.bench.map(c => c.iid === targetIid
        ? { ...c, energyAttached: [...c.energyAttached, ...energies] }
        : c),
    };
  });
});

// ── 飄浮泡泡 太陽的樣子|陽光支援 50 — 同上模式（改附於 1 隻備戰）─────────────
regPre('飄浮泡泡 太陽的樣子|陽光支援', (state, _aIdx, _pool) => ({ state, damage: 50 }));
regPost('飄浮泡泡 太陽的樣子|陽光支援', (state, aIdx, _pool) => {
  const p = state.players[aIdx];
  if (!p.active || p.active.energyAttached.length === 0) {
    return addLog(state, '陽光支援：自身無能量可改附', aIdx);
  }
  if (p.bench.length === 0) {
    return addLog(state, '陽光支援：備戰區沒有寶可夢', aIdx);
  }
  const s = addLog(state, `陽光支援：選擇 1 隻備戰寶可夢，將自身能量改附`, aIdx);
  return withPending(s, {
    type: 'bench-choose', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'storm-volt-move',
  });
});

// 12. 噗隆隆|金屬塗層 — 招式：從棄牌區 1 張基本鋼能量附於自身（auto）
//   實際卡池中此為招式（非特性），登錄為 ATTACK_POST，pre 傷害 0
regPre('噗隆隆|金屬塗層', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('噗隆隆|金屬塗層', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (!p.active) return addLog(state, '金屬塗層：場上無戰鬥寶可夢', aIdx);
  const idx = p.discard.findIndex(c => {
    const card = pool.get(c.cardId);
    return isBasicEnergyOfType(card, 'Metal');
  });
  if (idx < 0) return addLog(state, '金屬塗層：棄牌區沒有基本鋼能量', aIdx);
  const energy = p.discard[idx];
  const attName = pool.get(p.active.cardId)?.name ?? '?';
  let s = addLog(state, `金屬塗層：從棄牌區附加 1 張基本鋼能量到 ${attName}`, aIdx);
  return updatePlayer(s, aIdx, p2 => {
    if (!p2.active) return p2;
    return {
      ...p2,
      discard: [...p2.discard.slice(0, idx), ...p2.discard.slice(idx + 1)],
      active: { ...p2.active, energyAttached: [...p2.active.energyAttached, energy] },
    };
  });
});

// ── Session 38ac (v1.79) H 標第 24 波：棄牌能量附加 + 多目標 snipe ──────────────
// 共同 helper：棄牌區選 N 張特定屬性基本能量 → 選 1 隻自己寶可夢附加
// 兩步：步驟 1 選能量（discard-search），步驟 2 選目標（heal-target 類，任一自己寶可夢）
// v6.343：export 供 M6a 批次3 卡檔復用（超夢｜賦予力量）。原為 local，行為完全未變。
export function discardEnergyAttachPost(
  max: number,
  typeFilter: EnergyType | null,
  label: string,
  /**
   * v6.125：卡面是否允許「1 張都不選」。**必填**，強迫呼叫端回去讀卡面。
   *   true  = 卡面有「任意數量／以任意方式／若希望／任意選擇」（莫魯貝可｜撿拾附上）
   *   false = 卡面是「最多N張…附於自己的**1隻**寶可夢身上」等無上述字樣者
   * ⚠ 這個 factory 被多張卡共用，effectKey 都是 'v158-energy-chain-start' ——
   *   所以**不能**用 effectKey 白名單表達（會一次放行全部，含該必選的卡）。
   */
  optional: boolean,
  /**
   * ⭐ v6.343：卡面是「附於自己的**1隻**寶可夢身上」→ 選好的能量全部附到同一隻，不可分散。
   *   預設 false ＝「**以任意方式**附於自己的寶可夢身上」型（莫魯貝可｜撿拾附上）。
   *   ⚠ 這兩種卡面是**不同的規則**（見 EnergyChainOpts.singleTarget 的長註解）；
   *     這裡只是把那個既有旗標透傳下去，不是第二份判準。
   */
  singleTarget: boolean = false,
): AttackPostFn {
  // v3.12 升級：改用 v158-energy-chain-start resolver（source: 'discard'），
  // 支援多目標分配（單一目標自動全附；同類能量批次 +/- UI；混合屬性逐張 picker）。
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const cand = p.discard.filter(c => {
      const card = pool.get(c.cardId);
      if (!card || card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
      if (typeFilter && !energyMatchesType(card, typeFilter as EnergyType)) return false; // v5.450：基本能量 pokemonType=null，名稱-aware
      return true;
    });
    if (cand.length === 0) {
      return addLog(state, `${label}：棄牌區沒有符合的基本能量`, aIdx);
    }
    const realMax = Math.min(max, cand.length);
    const filterStr = typeFilter ? `Energy:${typeFilter}` : 'BasicEnergy';
    const s = addLog(state, `${label}：從棄牌區選 0-${realMax} 張基本能量`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: filterStr,
      // v6.125：minCount 由卡面決定（非一律 0）——不可選 0 的卡就該由 minCount 擋，
      //   而不是靠「effectKey 不在白名單」這種間接的巧合。
      minCount: optional ? 0 : 1, maxCount: realMax,
      effectKey: 'v158-energy-chain-start',
      params: {
        label,
        source: 'discard',
        scope: 'any-own',
        allowSkipZero: optional,
        singleTarget: singleTarget ? true : undefined,  // v6.343 「附於自己的1隻寶可夢身上」
      },
    });
  };
}

// 多目標 snipe：對手任意 N 隻寶可夢各 D 傷害
function multiSnipePost(targetCount: number, damage: number, label: string, opts: { flat?: boolean } = {}): AttackPostFn {
  // v5.784：flat=true → 整招「不計算弱點・抵抗力與身上附加效果」(雙刃劍/出奇一擊)，
  //   打對手戰鬥位時也不套 W/R 與防守方減傷(身上附加效果)。預設 false(僅備戰不計弱抗的標準狙擊不變)。
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    const all = [d.active, ...d.bench].filter((c): c is CardInstance => !!c);
    if (all.length === 0) return state;
    // ⭐ v6.305：卡面「對手的N隻寶可夢各受到…」無「最多」＝強制選滿 min(N, 可選數)。
    //   原本 minCount:1 讓玩家只選 1 隻（酋雷姆｜三重冰霜／鐵頭殼ex｜雙刃劍）→ 走中央述詞。
    const { minCount, maxCount } = mandatoryTargetCount(targetCount, all.length);
    const s = addLog(state, `${label}：選擇對手 ${maxCount} 隻寶可夢各造成 ${damage} 傷害`, aIdx);
    return withPending(s, {
      type: 'opp-poke-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount, maxCount,
      effectKey: 'snipe-multi',
      params: { damage, label, flat: opts.flat ? true : undefined },
    });
  };
}
regR('snipe-multi', (st, actorIdx, selectedIids, params, pool) => {
  // ⭐⭐⭐v6.412 收斂：整段 inline 傷害管線刪掉，改成逐目標呼叫中央 `dealAttackDamageToTarget`
  //   （理由與 clone-strike-multi-hit 完全相同，見那一段的註解：缺 10 項攻擊方加成、
  //     缺 Block A、缺下次被擊減傷與變硬、加成與弱點的順序也相反）。
  //
  // ⚠ `flat`（雙刃劍／出奇一擊，卡面「不計算弱點・抵抗力」＋「不計算受傷寶可夢身上附加的效果」）
  //   對應中央 helper 的 `noWeakness` ＋ v6.412 新增的 `skipDefEffects`。
  //   ⚠⚠ 官方 §18.E：這種招式**仍然計算攻擊方自己身上的附加效果** ⇒ 中央 helper 的
  //     `applyAttackerActiveDamageBonuses` 照樣套（skipDefEffects 不擋它），與舊 inline 版
  //     「flat 就整段跳過」不同 —— 這是**本版修正的行為**，不是退化。
  // ⚠ `kind` 由 params 帶進來（'attack-effect' ＝放指示物型），照舊透傳給中央 helper。
  const dmg = (params?.damage as number) ?? 0;
  const label = (params?.label as string) ?? '多目標攻擊';
  const kind = ((params?.kind as DamageKind) ?? 'attack-damage');
  const flat = !!params?.flat;
  if (dmg === 0 || selectedIids.length === 0) return st;
  // ⭐v6.536（Fable 審查 P3-1）：迴圈收斂到中央 dealAttackDamageToOppTargets（同時受傷、終局收回後繼續）。
  return dealAttackDamageToOppTargets(st, actorIdx, selectedIids, dmg, pool, label,
    { kind, noWeakness: flat, skipDefEffects: flat });
});

// ── 棄牌能量附加（6 張） ────────────────────────────────────────────────────
regPre('古劍豹|雪之到來', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('古劍豹|雪之到來', discardEnergyAttachPost(2, 'Water', '雪之到來', false));

regPre('古玉魚|閃焰到來', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('古玉魚|閃焰到來', discardEnergyAttachPost(2, 'Fire', '閃焰到來', false));

regPre('古簡蝸|綠葉到來', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('古簡蝸|綠葉到來', discardEnergyAttachPost(2, 'Grass', '綠葉到來', false));

regPre('古鼎鹿|沙之到來', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('古鼎鹿|沙之到來', discardEnergyAttachPost(2, 'Fighting', '沙之到來', false));

regPre('土地雲|真氣之拳', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('土地雲|真氣之拳', (state, aIdx, pool) => {
  // 棄牌選 1 張基本能量附於自身（無屬性限制）
  const p = state.players[aIdx];
  const cand = p.discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  });
  if (cand.length === 0) return addLog(state, '真氣之拳：棄牌區沒有基本能量', aIdx);
  const s = addLog(state, '真氣之拳：從棄牌區選 1 張基本能量', aIdx);
  return withPending(s, {
    type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'BasicEnergy', minCount: 1, maxCount: 1,
    // v3.12: 改用新 resolver（原 'discard-energy-attach-pick-target' 已 chain 化）
    effectKey: 'v312-attach-energy-to-active',
    params: { label: '真氣之拳' },
  });
});

// v3.12 補：把選自棄牌區的能量附於自方戰鬥寶可夢（土地雲|真氣之拳 等用）
regR('v312-attach-energy-to-active', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '附於自身';
  const p = st.players[idx];
  if (!p.active) return addLog(st, `${label}：自身不在場上`, idx);
  if (iids.length === 0) return addLog(st, `${label}：未選擇能量`, idx);
  const energies = p.discard.filter(c => iids.includes(c.iid));
  if (energies.length === 0) return addLog(st, `${label}：能量遺失`, idx);
  const tname = pool.get(p.active.cardId)?.name ?? '?';
  // v6.334：改列出實際能量卡名（可點，指到本場那一張印刷）
  let s = addLog(st, `${label}：將 ${joinCardNames(energies, pool)} 附加到 ${tname}（戰鬥場）`, idx);
  return updatePlayer(s, idx, pl => ({
    ...pl,
    discard: pl.discard.filter(c => !iids.includes(c.iid)),
    active: pl.active ? { ...pl.active, energyAttached: [...pl.active.energyAttached, ...energies] } : null,
  }));
});

regPre('多麗米亞|能量支援', (state, _aIdx, _pool) => ({ state, damage: 30 }));
// >>> v6616-discard-energy-to-bench
// ⭐ v6.616：卡面「從自己的棄牌區選擇1張基本能量卡，附於備戰寶可夢身上。」抽成中央 helper
//   （多麗米亞｜能量支援、SVI 基拉祈｜充溢祈願 共用；log 字串逐字沿用，label 由呼叫端帶入）。
export function discardBasicEnergyToBenchPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    // 棄牌 1 張基本能量 → 附於備戰寶可夢
    const p = state.players[aIdx];
    if (p.bench.length === 0) return addLog(state, `${label}：備戰區沒有寶可夢`, aIdx);
    const cand = p.discard.filter(c => {
      const card = pool.get(c.cardId);
      return card?.supertype === 'Energy' && card.subtype === 'Basic';
    });
    if (cand.length === 0) return addLog(state, `${label}：棄牌區沒有基本能量`, aIdx);
    const s = addLog(state, `${label}：從棄牌區選 1 張基本能量`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'BasicEnergy', minCount: 1, maxCount: 1,
      effectKey: 'discard-energy-attach-bench-only',
      params: { label },
    });
  };
}
regPost('多麗米亞|能量支援', discardBasicEnergyToBenchPost('能量支援'));
// <<< v6616-discard-energy-to-bench
regR('discard-energy-attach-bench-only', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '棄牌附能';
  const p = st.players[idx];
  if (p.bench.length === 0) return st;
  if (p.bench.length === 1) {
    const target = p.bench[0];
    const energies = p.discard.filter(c => iids.includes(c.iid));
    const tname = pool.get(target.cardId)?.name ?? '?';
    // v6.334：原本連張數都沒有，改列出實際能量卡名
    let s = addLog(st, `${label}：將 ${joinCardNames(energies, pool)} 附加到備戰 ${tname}`, idx);
    return updatePlayer(s, idx, pl => ({
      ...pl,
      discard: pl.discard.filter(c => !iids.includes(c.iid)),
      bench: pl.bench.map(c => c.iid === target.iid
        ? { ...c, energyAttached: [...c.energyAttached, ...energies] }
        : c),
    }));
  }
  return withPending(st, {
    type: 'bench-choose', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'discard-energy-attach-commit-bench',
    params: { energyIids: iids, label },
  });
});
regR('discard-energy-attach-commit-bench', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '棄牌附能';
  const energyIids = (params?.energyIids as string[]) ?? [];
  const targetIid = iids[0];
  const p = st.players[idx];
  const target = p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const energies = p.discard.filter(c => energyIids.includes(c.iid));
  const tname = pool.get(target.cardId)?.name ?? '?';
  // v6.334：改列出實際能量卡名
  let s = addLog(st, `${label}：將 ${joinCardNames(energies, pool)} 附加到備戰 ${tname}`, idx);
  return updatePlayer(s, idx, pl => ({
    ...pl,
    discard: pl.discard.filter(c => !energyIids.includes(c.iid)),
    bench: pl.bench.map(c => c.iid === targetIid
      ? { ...c, energyAttached: [...c.energyAttached, ...energies] }
      : c),
  }));
});

// ── 多目標 snipe（1 張）─────────────────────────────────────────────────────
// 甲賀忍蛙ex｜分身連打 — v2.222 移除：v2.129 已在 line 10665 重新實裝為
//   ATTACK_PRE_DISCARD_CHOICE（玩家自選棄能量）+ opp-poke-choose（玩家自選 2 隻
//   對手寶可夢，戰鬥場仍套弱抗、備戰位不計）。舊版 slice(-2) 自動丟最後 2 張+
//   multiSnipePost(2, 120) 不正確（玩家無法選能量、目標、且戰/備抗區待遇相同）。
//   保留舊登錄會讓後者覆蓋，但 dead code 容易誤導，整段移除。

// 酋雷姆｜三重冰霜 — 丟自身全部能量 → 對手 3 隻各 110
regPre('酋雷姆|三重冰霜', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('酋雷姆|三重冰霜', (state, aIdx, pool) => {
  let s = state;
  const p = s.players[aIdx];
  if (!p.active || p.active.energyAttached.length === 0) {
    return addLog(s, '三重冰霜：自身無能量', aIdx);
  }
  const energies = p.active.energyAttached;
  s = addLog(s, `三重冰霜：丟棄自身 ${energies.length} 張能量`, aIdx);
  s = updatePlayer(s, aIdx, pl => {
    if (!pl.active) return pl;
    return {
      ...pl,
      active: { ...pl.active, energyAttached: [] },
      discard: [...pl.discard, ...energies],
    };
  });
  return multiSnipePost(3, 110, '三重冰霜')(s, aIdx, pool);
});

// ── 莫魯貝可｜能量車輪 70 — 選 2 張自身【惡】能量 → 改附於 1 隻備戰 ──────────
regPre('莫魯貝可|能量車輪', (state, _aIdx, _pool) => ({ state, damage: 70 }));
regPost('莫魯貝可|能量車輪', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (!p.active) return state;
  // 列出自身【惡】能量 iid
  const darkIids = p.active.energyAttached
    .filter(e => {
      const card = pool.get(e.cardId);
      return isBasicEnergyOfType(card, 'Darkness');
    })
    .map(e => e.iid);
  if (darkIids.length < 2) {
    return addLog(state, '能量車輪：自身【惡】能量不足 2 張', aIdx);
  }
  if (p.bench.length === 0) {
    return addLog(state, '能量車輪：備戰區沒有寶可夢', aIdx);
  }
  // v2.237 釐清（不再簡化）：候選都是「基本【惡】能量」（filter 已限定 Basic+Darkness），
  //   所有候選 cardId 相同 → 自動挑前 2 個與玩家手選功能等效（移哪 2 張不影響後續狀態）。
  const picked = darkIids.slice(0, 2);
  const pickedEnergies = p.active.energyAttached.filter(e => picked.includes(e.iid));
  let s = addLog(state, '能量車輪：將自身 2 張【惡】能量改附於備戰', aIdx);
  s = updatePlayer(s, aIdx, pl => {
    if (!pl.active) return pl;
    return {
      ...pl,
      active: {
        ...pl.active,
        energyAttached: pl.active.energyAttached.filter(e => !picked.includes(e.iid)),
      },
    };
  });
  // 讓玩家選備戰目標
  return withPending(s, {
    type: 'bench-choose', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'energy-wheel-attach',
    params: { energies: pickedEnergies },
  });
});
regR('energy-wheel-attach', (st, idx, iids, params, pool) => {
  const energies = (params?.energies as CardInstance[]) ?? [];
  const targetIid = iids[0];
  const p = st.players[idx];
  const target = p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const tname = pool.get(target.cardId)?.name ?? '?';
  // v6.334：改列出實際能量卡名
  let s = addLog(st, `能量車輪：將 ${joinCardNames(energies, pool)} 附加到 ${tname}`, idx);
  return updatePlayer(s, idx, pl => ({
    ...pl,
    bench: pl.bench.map(c => c.iid === targetIid
      ? { ...c, energyAttached: [...c.energyAttached, ...energies] }
      : c),
  }));
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38ad v1.80 H 標第 25 波 — field discard×multiplier + 特能清除 + coin×energy
//
// Helpers:
//   fieldDiscardMultiplyPre(base, per, max, typeFilter, label) — 可丟場上（含備戰）能量
//   oppDiscardAllSpecialEnergyPost(label) — 清空對手全場特殊能量
//   coinByActiveEnergyPre(base, per, label, scope: 'self'|'both') — 擲硬幣=出場能量數
// 卡牌：
//   來悲粗茶 傾瀉茶 70×（草 max 3 場上）
//   猛雷鼓ex 極降駕 70×（basic 任意 場上）
//   蒼炎刃鬼 火焰咒詛（清除全場特殊能量）
//   厄鬼椪 火灶面具ex 極限火焰 140（若對手進化 +140 並丟全部自身能量）
//   怖納噬草 強力尖刺 80×硬幣正面數（=自身能量數）
//   椰蛋樹 投球時刻 60×硬幣正面數（=雙方出場能量和）
// ══════════════════════════════════════════════════════════════════════════════

type FieldDiscardFilter = 'all' | 'basic' | EnergyType;

function fieldDiscardMultiplyPre(
  baseDamage: number,
  per: number,
  max: number,
  typeFilter: FieldDiscardFilter,
  label: string,
): AttackPreFn {
  return (state, aIdx, pool, action) => {
    const player = state.players[aIdx];
    // 列出場上（含備戰）所有符合條件的能量
    type Loc = { host: 'active' | number; energy: CardInstance };
    const eligible: Loc[] = [];
    // ⭐v6.398 收斂：與 picker 端（+page.svelte 的 getDiscardableEnergies）**共用同一支述詞**
    //   preDiscardEnergyEligible（host-aware）。原本這裡是非 host-aware 的 energyMatchesType，
    //   且 registerFieldDiscardMultiply 的 spec 根本沒把 filter 傳給 picker ⇒ 兩端都不一致
    //   （來悲粗茶｜傾瀉茶：picker 列出全部能量，勾了非【草】的丟不掉；猛雷鼓ex｜極降駕同理）。
    //   ⚠ host 必須是那張能量**當下附著的寶可夢**，不是出招者 ⇒ 由呼叫端傳入。
    //   ⚠ typeFilter==='all' 時中央述詞一律回 true（維持既有「附加區非能量卡也被全部丟棄」語意），
    //     所以這裡仍要自己擋掉非能量卡 —— 那一層與屬性判準正交，不是第二份判準。
    const matches = (host: CardInstance, e: CardInstance): boolean => {
      if (pool.get(e.cardId)?.supertype !== 'Energy') return false;
      return preDiscardEnergyEligible(host, e, pool, {
        basicOnly: typeFilter === 'basic',
        type: (typeFilter === 'all' || typeFilter === 'basic') ? null : (typeFilter as EnergyType),
      });
    };
    if (player.active) {
      for (const e of player.active.energyAttached) {
        if (matches(player.active, e)) eligible.push({ host: 'active', energy: e });
      }
    }
    player.bench.forEach((b, i) => {
      for (const e of b.energyAttached) {
        if (matches(b, e)) eligible.push({ host: i, energy: e });
      }
    });

    // 決定要丟的 iid 清單
    const chosenIids = action?.discardedEnergyIids;
    let selected: Loc[];
    if (chosenIids && chosenIids.length > 0) {
      const idSet = new Set(chosenIids);
      selected = eligible.filter(l => idSet.has(l.energy.iid)).slice(0, max);
    } else {
      // 自動 fallback：從尾端挑 max 個
      const n = Math.min(max, eligible.length);
      selected = eligible.slice(-n);
    }
    if (selected.length === 0) {
      return { state: addLog(state, `${label}：未丟棄任何能量 → ${baseDamage}`, aIdx), damage: baseDamage };
    }

    // 依 host 分組
    const activeRm = new Set<string>();
    const benchRm = new Map<number, Set<string>>();
    for (const s of selected) {
      if (s.host === 'active') activeRm.add(s.energy.iid);
      else {
        const st = benchRm.get(s.host) ?? new Set<string>();
        st.add(s.energy.iid);
        benchRm.set(s.host, st);
      }
    }

    const discardList = selected.map(s => s.energy);
    // ⭐⭐⭐v6.407：只登記，engine 在傷害造成後才真的丟（理由見 queueAttackEnergyPayment 檔頭）。
    //   ⚠ `activeRm`／`benchRm` 刻意不再使用：flush 會自己用 iid 在戰鬥場＋備戰找。
    //   ⚠ 傷害讀的是 `selected.length`（選擇集合），不是狀態差值 ⇒ 延後不改變傷害。
    void activeRm; void benchRm;
    let s2 = queueAttackEnergyPayment(state, aIdx, discardList, 'discard', label);
    const dmg = baseDamage + per * selected.length;
    s2 = addLog(s2, `${label}：選了 ${selected.length} 個能量 → ${dmg}`, aIdx);
    return { state: s2, damage: dmg };
  };
}

function registerFieldDiscardMultiply(
  key: string,
  label: string,
  baseDamage: number,
  per: number,
  max: number,
  typeFilter: FieldDiscardFilter,
) {
  ATTACK_PRE_DISCARD_CHOICE.set(key, {
    min: 0,
    max,
    scope: 'any-own',
    baseDamage,
    damagePerEnergy: per,
    // ⭐v6.398：picker 也要吃同一組 filter（原本完全沒傳 ⇒ 玩家看得到非【草】/非基本的能量，
    //   勾了卻被 regPre 濾掉：丟 0 張、傷害 0）。對齊 registerSelfDiscardMultiply 的寫法。
    energyTypeFilter: (typeFilter === 'all' || typeFilter === 'basic') ? undefined : typeFilter,
    basicEnergyOnly: typeFilter === 'basic' ? true : undefined,
  });
  regPre(key, fieldDiscardMultiplyPre(baseDamage, per, max, typeFilter, label));
}

// 來悲粗茶｜傾瀉茶 — 最多 3 張自己場上【草】能量 × 70
registerFieldDiscardMultiply('來悲粗茶|傾瀉茶', '傾瀉茶', 0, 70, 3, 'Grass');

// 猛雷鼓ex｜極降駕 — 任意張數自己場上基本能量 × 70（以大 max 近似 "任意"）
registerFieldDiscardMultiply('猛雷鼓ex|極降駕', '極降駕', 0, 70, 20, 'basic');

// ── 蒼炎刃鬼｜火焰咒詛 — 將對手全場特殊能量全部丟棄 ───────────────────────
regPre('蒼炎刃鬼|火焰咒詛', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('蒼炎刃鬼|火焰咒詛', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const d = state.players[dIdx];
  let removed = 0;
  let blockedReason = ''; // v6.002：有特殊能量卻被免疫(薄霧能量等)→ log 顯示原因,不誤報「沒有」。
  const removedEnergies: CardInstance[] = [];
  const stripSpecial = (inst: CardInstance): CardInstance => {
    // v5.810：化隱/純樸等免疫招式效果者(含 bench)不被丟特殊能量。
    const _imm = oppPokemonImmuneToAttackEffect(state, aIdx, inst.iid, pool);
    if (_imm.blocked) {
      if (inst.energyAttached.some(e => { const c = pool.get(e.cardId); return c?.supertype === 'Energy' && c.subtype === 'Special'; })) blockedReason = _imm.reason || '免疫招式效果';
      return inst;
    }
    const specials: CardInstance[] = [];
    const kept: CardInstance[] = [];
    for (const e of inst.energyAttached) {
      const c = pool.get(e.cardId);
      if (c && c.supertype === 'Energy' && c.subtype === 'Special') {
        specials.push(e);
      } else {
        kept.push(e);
      }
    }
    removed += specials.length;
    removedEnergies.push(...specials);
    return { ...inst, energyAttached: kept };
  };
  let s = state;
  s = updatePlayer(s, dIdx, p => ({
    ...p,
    active: p.active ? stripSpecial(p.active) : null,
    bench: p.bench.map(stripSpecial),
    discard: [...p.discard, ...removedEnergies],
  }));
  if (removed === 0) {
    // v6.002：有特殊能量卻全被免疫→顯示原因,不誤報「沒有」。
    if (blockedReason) return addLog(s, `火焰咒詛：對手寶可夢｜${blockedReason}（特殊能量無法丟棄）`, aIdx);
    return addLog(s, '火焰咒詛：對手全場沒有特殊能量', aIdx);
  }
  return addLog(s, `火焰咒詛：丟棄對手全場特殊能量 — ${joinCardNames(removedEnergies, pool)}`, aIdx);
});

// ── 厄鬼椪 火灶面具ex｜極限火焰 — 140（若對手是進化寶可夢 +140，並丟自身全部能量）
regPre('厄鬼椪 火灶面具ex|極限火焰', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  if (!def) return { state, damage: 140 };
  const defCard = pool.get(def.cardId);
  const isEvo = isEvolutionCard(defCard); // v5.860：收斂中央 isEvolutionCard(遵 effects.ts:278 鐵律,防資料缺 evolvesFrom 漏判)
  if (!isEvo) {
    return { state: addLog(state, '極限火焰：對手非進化寶可夢', aIdx), damage: 140 };
  }
  // 是進化寶可夢：+140 並丟自身全部能量
  const att = state.players[aIdx].active;
  if (!att) return { state, damage: 280 };
  let s = addLog(state, `極限火焰：對手為進化寶可夢 → +140（丟自身 ${att.energyAttached.length} 張能量）`, aIdx);
  // ⭐⭐⭐v6.407：只登記，engine 在傷害造成後才真的丟。
  //   ⚠ 這一支是**條件分支**（只有對手是進化寶可夢時才丟）⇒ 行為端探針預設盤面拓不到，
    //   是逆著「哪些地方直接動 energyAttached」一支一支看出來的。
  s = queueAttackEnergyPayment(s, aIdx, att.energyAttached, 'discard', '極限火焰');
  return { state: s, damage: 280 };
});

// ── 怖納噬草｜強力尖刺 — 擲與自身能量數同次硬幣，正面 × 80 ──────────────
regPre('怖納噬草|強力尖刺', (state, aIdx, pool) => {
  const att = state.players[aIdx].active;
  if (!att) return { state, damage: 0 };
  // v5.833：卡面「能量的數量」= host-aware 單位數(火箭隊能量2/燃火進化3/繁茂草2)，
  //   原 countOneEnergy('all') 逐張計數會少擲硬幣（與姊妹卡 光電傘蜥/職務猛攻/投球時刻 收斂）。
  const n = countAttachedEnergyAsUnits(att, pool, state, aIdx);
  if (n === 0) return { state: addLog(state, '強力尖刺：自身無能量', aIdx), damage: 0 };
  const r = flipCoinsWithLog(state, n, '強力尖刺', aIdx);
  const dmg = r.heads * 80;
  const s = addLog(r.state, `強力尖刺：${r.heads}/${n} 次正面 → ${r.heads}×80 = ${dmg} 傷害`, aIdx);
  return { state: s, damage: dmg };
});

// ── 椰蛋樹｜投球時刻 — 擲與雙方出場能量和同次硬幣，正面 × 60 ────────────
// v4.959：「能量和」按 unit 計（host-aware 新衝天能量 on Stage2 = 2）
regPre('椰蛋樹|投球時刻', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const att = state.players[aIdx].active;
  const def = state.players[dIdx].active;
  const n = (att ? countAttachedEnergyAsUnits(att, pool, state, aIdx) : 0) + (def ? countAttachedEnergyAsUnits(def, pool, state, dIdx) : 0);
  if (n === 0) return { state: addLog(state, '投球時刻：雙方出場皆無能量', aIdx), damage: 0 };
  const r = flipCoinsWithLog(state, n, '投球時刻', aIdx);
  const dmg = r.heads * 60;
  const s = addLog(r.state, `投球時刻：${r.heads}/${n} 次正面 → ${r.heads}×60 = ${dmg} 傷害`, aIdx);
  return { state: s, damage: dmg };
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38ae v1.81 H 標第 26 波 — damage-plus 下回合加傷 + 特性加傷（4 張）
//
// 引擎新增：CardInstance.damageBonusPending / damageBonusThisTurn
//   POST 設 damageBonusPending = N → END_TURN promote 為 damageBonusThisTurn
//   → 下個自己回合招式發動時，base damage +N（weakness 前套用），用完即清
//
// Helpers:
//   setSelfDamageBonusPendingPost(amount, label) — 打完招設下 N
// 卡牌：
//   巨金怪 彗星拳 60（下回合 +60）
//   大電海燕 風力充能 10（下回合 +120）
//   電蜘蛛 複眼（PRE：若對手戰鬥擁有特性則 +50，和 麻麻羅網 疊加）
// ══════════════════════════════════════════════════════════════════════════════

// >>> v6414-attack-scoped-bonus-setter
/**
 * ⭐⭐⭐v6.414：「在下個自己的回合…傷害 +N」的**唯一** setter（IRON_RULES Rule 38）。
 *
 * 站內原本有 6 個地方各自手刻 `damageBonusPending: N` ⇒ 判準六份，
 * 而且其中 5 張卡的卡面其實是**招式限定**的，手刻版全部漏掉限定條件。
 *
 * @param attackName 有值 ⇒ **只有**用這一招時才加（卡面「這隻寶可夢『某招』的傷害」）；
 *                   不傳 ⇒ 通用（卡面「這隻寶可夢**使用的招式**…」），行為與 v6.413 相同。
 */
export function setSelfDamageBonusPendingPost(amount: number, label: string, attackName?: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return state;
    const name = pool.get(att.cardId)?.name ?? '?';
    const s = addLog(state, attackName
      ? `${label}：${name} 下回合「${attackName}」的傷害 +${amount}`
      : `${label}：${name} 下回合招式傷害 +${amount}`, aIdx);
    return updatePlayer(s, aIdx, p => ({
      ...p,
      active: p.active
        ? {
          ...p.active,
          damageBonusPending: (p.active.damageBonusPending ?? 0) + amount,
          ...(attackName ? { damageBonusPendingAttackName: attackName } : {}),
        }
        : null,
    }));
  };
}

/**
 * ⭐v6.414：「在下個自己的回合，這隻寶可夢『某招』的傷害**改為**『N』點」的唯一 setter。
 * 目前只有步哨鼠｜聚氣（「必殺門牙」改為 240）。
 * ⚠ 與加傷是**不同語意**：覆寫的是招式的基礎傷害，不與 +N 相加。
 */
export function setSelfDamageOverridePendingPost(amount: number, label: string, attackName: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return state;
    const name = pool.get(att.cardId)?.name ?? '?';
    const s = addLog(state, `${label}：${name} 下回合「${attackName}」的傷害改為 ${amount}`, aIdx);
    return updatePlayer(s, aIdx, p => ({
      ...p,
      active: p.active
        ? { ...p.active, damageOverridePending: amount, damageOverridePendingAttackName: attackName }
        : null,
    }));
  };
}
// <<< v6414-attack-scoped-bonus-setter

// ⭐v6.414：卡面「這隻寶可夢**「彗星拳」**的傷害『+60』點」⇒ 招式限定（第三參數）。
regPost('巨金怪|彗星拳', setSelfDamageBonusPendingPost(60, '彗星拳', '彗星拳'));
regPost('大電海燕|風力充能', setSelfDamageBonusPendingPost(120, '風力充能'));

// 電蜘蛛｜麻麻羅網 — 複眼 +50（對「擁有特性」的對手戰鬥寶可夢）由 PASSIVE_ATTACK_BONUS['複眼']
//   統一處理（見上方 map + NO_STACK），涵蓋電蜘蛛所有招式、在 weakness ×2 前套用，符合卡面
//   「這隻寶可夢使用的招式」。base 麻麻羅網 regPre（含 +80 雷邏輯）在 L5517。
//   v5.327：移除原本此處的 inline 複眼 +50 wrapper —— 它與 PASSIVE_ATTACK_BONUS['複眼'] 重複，
//   兩個 +50 都在 weakness 前套用，打到弱點時各被 ×2 → 多算 100（玩家回報 460，正解 360）。

// ══════════════════════════════════════════════════════════════════════════════
// Session 38af v1.82 H 標第 27 波 — KO-check / self-damage / 條件 cantAttackPending
//
// 新實裝 6 張（懶人獺 已於 E 區就地修改）：
//   1. 轟鳴月ex｜瘋癲攻擊     — KO 對手戰鬥寶可夢；自己受 200 傷害
//   2. 鐵臂膀ex｜感激放大     — 120 傷害；若 KO 對手，+1 獎賞卡
//   3. 鐵包袱｜冷卻噴射       — 80 傷害；若對手為進化寶可夢，下回合無法使用招式
//   4. 帕底亞 肯泰羅｜障礙踩踏 — 90 傷害；若對手為基礎寶可夢，下回合無法使用招式
//   5. 冰伊布ex｜藍柱石       — 選 1 隻身上放有 ≥6 傷害指示物的對手寶可夢 KO
//
// 機制：
//   - bonusPrizeIfKOPost：post 階段檢查 def.active === null（KO 了）→ +N pendingPrizes
//   - defCantAttackIfSubtypePost：若對手仍存活且符合 subtype → 設 cantAttackPending
//   - 藍柱石：透過 opp-poke-choose pendingSelection（含出場，但需 damage ≥ 60）
// ══════════════════════════════════════════════════════════════════════════════

// 攻擊後若對手出場已 KO（active === null）→ 額外加 N 張獎賞卡
function bonusPrizeIfKOPost(bonus: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    // ⭐v6.490：改由 ATTACK_AFTER_KO 呼叫（只在這一招真的讓對手昏厥後）⇒ 不再用「對手戰鬥場是空的」判斷
    //   （受害者可能是被效果換到備戰區後才昏厥，戰鬥場另有其人）。
    // ⭐⭐v6.346 修正「自 v5.466 起的死碼」：原條件是「待取獎賞數 <= 0 就 return」，
    //   但 v5.466「自動給獎賞」之後 pendingPrizes **恆為 0**（獎賞在 KO 當下就直接進手牌）
    //   ⇒ 這個 helper 從那時起完全不生效（實測 鐵臂膀ex｜感激放大 KO 後只取 1 張，應為 2）。
    //   卡面逐字「若對手的寶可夢因這個招式的**傷害**而【昏厥】了」⇒ 判準改讀中央計數
    //   `oppDamageKOdMeThisTurn`（recordOppKO 只在 cause==='attack' && byDamage 時 ++），
    //   與復仇家族的 `oppDamageKOdMeInLastOppTurn` 同一份判準（Rule 38：不新增第二個記錄機制）。
    //   ⇒ 招式**效果**造成的昏厥（byDamage=false，如放指示物打死）**不**加碼，完全對齊卡面。
    if ((state.oppDamageKOdMeThisTurn?.[dIdx] ?? 0) <= 0) return state;
    // ⭐v6.672 障眼法：卡面「對手也無法獲得獎賞卡」⇒ 加碼的 +N 也不給
    //   ⭐v6.771：那一隻的獎賞還在等障眼法判定 ⇒ 加碼併進同一筆
    const s = addLog(state, `${label}：讓對手的寶可夢昏厥 → 多獲得 ${bonus} 張獎賞卡`, aIdx);
    return addKoBonusPrize(s, aIdx, bonus, false, pool);
  };
}

// 攻擊後若對手 Active 仍存活且符合 subtype（Basic/進化）→ 設 cantAttackPending
function defCantAttackIfSubtypePost(
  cond: 'basic' | 'evolved',
  label: string,
): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    if (!def) return state;
    const card = pool.get(def.cardId);
    if (!card) return state;
    // ⭐ v6.251：cond==='basic' 問的是「對手**場上**那隻是不是【基礎】」＝場上視角 ⇒ 中央述詞。
    //   （化石沒有招式，所以對局結果零差異；但原本會對化石印出「對手不符合條件」的錯誤 log。）
    const matches =
      cond === 'basic'
        ? isBasicPokemonOnField(def, card)
        : isEvolutionCard(card);
    if (!matches) {
      return addLog(state, `${label}：對手不符合條件（${cond === 'basic' ? '基礎' : '進化'}寶可夢），無附加效果`, aIdx);
    }
    // v6.046：卡面（冷卻噴射／障礙踩踏）「在下個對手的回合，受到這個招式的…寶可夢無法使用招式」
    //   ＝招式效果 → 收斂中央 applyOppActiveDebuffPost（原直接寫旗標漏免疫 gate）。
    return applyOppActiveDebuffPost(
      label,
      (a) => ({ ...a, cantAttackPending: true }),
      `${label}：${card.name} 在下個對手回合無法使用招式`,
    )(state, aIdx, pool);
  };
}

// 鐵臂膀ex｜感激放大 — 120 傷害，若 KO → +1 獎賞卡
// ⭐v6.490：改登記 ATTACK_AFTER_KO（昏厥在招式效果全部結束後才結算；引擎只在真的昏厥後呼叫）
regAfterKO('鐵臂膀ex|感激放大', bonusPrizeIfKOPost(1, '感激放大'));
// ⭐v6.346 M6a 060/103 未知圖騰｜神秘信號 [P,P] 40 —— 卡面與 感激放大 逐字相同：
//   「若對手的寶可夢因這個招式的傷害而【昏厥】了，則多獲得1張獎賞卡。」
//   ⚠⚠ 條件是「因這個招式的**傷害**而昏厥」—— 招式**效果**造成的昏厥不算
//     （長期記憶 reference-ko-prize-modifiers-damage-only / revenge-damage-vs-effect-ko）。
//     bonusPrizeIfKOPost 讀中央計數 `oppDamageKOdMeThisTurn`（只在「招式 ＋ 傷害」KO 時 ++）
//     就是這條判準 —— 效果 KO（例如放指示物打死）不加碼。
//   ⚠ 取獎賞一律走中央 addPendingPrize（helper 內），禁自己動 prizes 陣列。
//   ⚠ 40 點傷害由引擎讀卡面，不寫 regPre。
regAfterKO('未知圖騰|神秘信號', bonusPrizeIfKOPost(1, '神秘信號'));   // ⭐v6.490 同上

// 鐵包袱｜冷卻噴射 — 80 傷害，若對手為進化寶可夢 → 下回合無法使用招式
regPost('鐵包袱|冷卻噴射', defCantAttackIfSubtypePost('evolved', '冷卻噴射'));

// 帕底亞 肯泰羅｜障礙踩踏 — 90 傷害，若對手為基礎寶可夢 → 下回合無法使用招式
regPost('帕底亞 肯泰羅|障礙踩踏', defCantAttackIfSubtypePost('basic', '障礙踩踏'));

// 轟鳴月ex｜瘋癲攻擊 — KO 對手戰鬥寶可夢，然後自己受 200 傷害
regPre('轟鳴月ex|瘋癲攻擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('轟鳴月ex|瘋癲攻擊', (state, aIdx, pool) => {
  // >>> v6493-b3-roaring-moon
  // ⭐⭐v6.493（稽核 B3＋站長裁定 2026-10-06）：同命戰鬥同型 ——
  //   對手那一隻走中央 koTargetByAttackEffect（補奇跡之吻）；自己反噬昏厥時對手也擲奇跡之吻；
  //   勝負交給 applyActionImpl 末端的中央判定（原本先判「對手沒備戰 ⇒ 自己獲勝」就 return，
  //   跳過了自己的 200 反噬；雙方都沒有備戰時應為平手，L622）。
  const dIdx = (1 - aIdx) as 0 | 1;
  let s = state;
  // (1) 將對手的戰鬥寶可夢昏厥（效果昏厥）
  const defActive = s.players[dIdx].active;
  if (defActive) {
    s = koTargetByAttackEffect(s, aIdx, defActive, true, pool, '瘋癲攻擊', 'attack', true);
    s = liftEndgameForOnKoV6361(s);
  }
  // (2) 自己受 200 傷害（若達 HP → 反噬昏厥，對手取獎）
  const players2 = [...s.players] as [PlayerState, PlayerState];
  const att = { ...players2[aIdx] };
  if (att.active) {
    const attCard = pool.get(att.active.cardId);
    const newDmg = att.active.damage + 200;
    const hp = effectiveHPInline(att.active, pool, s);
    if (hp > 0 && newDmg >= hp) {
      const ko: CardInstance[] = [
        { ...att.active, damage: newDmg },
        ...att.active.energyAttached,
        ...getAllAttachedTools(att.active),
        ...(att.active.evolvedFromStack ?? []),
      ];
      att.active = null;
      att.discard = [...att.discard, ...ko];
      players2[aIdx] = att;
      const _vp = victimBasePrizes(s, s.players[aIdx].active, attCard, aIdx, pool);   // ⭐v6.672 障眼法（昏厥前的盤面判）
      const prizes = _vp.prizes;
      if (_vp.held) s = holdBlindKoPrize(s, aIdx, _vp.base, true, attCard?.name ?? '?');
      s = addLog({ ...s, players: players2 }, `瘋癲攻擊：${attCard?.name ?? '?'} 反噬昏厥！${_vp.held ? koPrizeLogText(0, true) : `對手將取得 ${prizes} 張獎賞卡`}`, null);
      s = addPendingPrize(s, dIdx, prizes, pool);
      s = miracleKissOnActiveFaint(s, aIdx, pool);
      s = liftEndgameForOnKoV6361(s);
    } else {
      att.active = { ...att.active, damage: newDmg };
      players2[aIdx] = att;
      s = addLog({ ...s, players: players2 }, `瘋癲攻擊：${attCard?.name ?? '?'} 受到 200 傷害`, aIdx);
    }
  }
  return s;
  // <<< v6493-b3-roaring-moon
});

// 冰伊布ex｜藍柱石 — 選 1 隻身上放有 ≥6 傷害指示物的對手寶可夢（含出場）→ KO
regPre('冰伊布ex|藍柱石', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('冰伊布ex|藍柱石', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx];
  // v5.785：卡面「放置有 6 個傷害指示物」= 剛好 6 個（無「以上」），用 === 6（原 >=60 誤含 7+）。
  const heavy = (c: CardInstance): boolean => damageCounterCount(c) === 6;
  const candidates: CardInstance[] = [];
  if (def.active && heavy(def.active)) candidates.push(def.active);
  for (const b of def.bench) if (heavy(b)) candidates.push(b);
  if (candidates.length === 0) {
    return addLog(state, '藍柱石：對手無剛好 6 個傷害指示物的寶可夢，無效', aIdx);
  }
  if (candidates.length === 1) {
    // 只有一隻符合條件 → 直接 KO，不需 pendingSelection
    const target = candidates[0];
    const isActive = def.active?.iid === target.iid;
    return resolveLanzhushi(state, aIdx, target, isActive, pool);
  }
  // 多個候選 → 以 opp-poke-choose pendingSelection
  let s = addLog(state, `藍柱石：選擇 1 隻身上剛好 6 個傷害指示物的對手寶可夢，將其昏厥`, aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx,
    sourcePlayerIdx: dIdx,
    minCount: 1,
    maxCount: 1,
    effectKey: 'lanzhushi-ko',
    // ⭐ v6.176：卡面「選擇1隻對手的**身上放置有6個傷害指示物的**寶可夢，將其【昏厥】」——
    //   目標範圍**帶條件**，不是「對手任意1隻」。原本沒有 validIids ⇒ UI 的 opp-poke-choose
    //   會列出對手全部寶可夢，玩家勾了不符條件的那隻，resolver 只會 `return st`（靜默把招式
    //   吃掉、連 log 都沒有）。candidates 就是 gate 用的同一份，直接傳下去 ⇒ 顯示 = 能勾。
    params: { exactCounters: 6, validIids: candidates.map((c) => c.iid) },
  });
});

// 藍柱石 resolver 共用：直接 KO target
function resolveLanzhushi(
  state: GameState,
  aIdx: 0 | 1,
  target: CardInstance,
  isActive: boolean,
  pool: Map<string, Card>,
): GameState {
  // >>> v6493-b3-lanzhushi-central
  // ⭐v6.493（稽核 B3）：原本手刻一份與 koTargetByAttackEffect 逐行相同的流程，只少了奇跡之吻
  //   ⇒ 收斂到中央（免疫判定、效果昏厥獎賞、補位終局、奇跡之吻 同一份）。
  return koTargetByAttackEffect(state, aIdx, target, isActive, pool, '藍柱石');
  // <<< v6493-b3-lanzhushi-central
}

// v5.485：招式效果「使昏厥」中央 helper（仿 深淵之瞳 / 藍柱石）。
//   「直接使對手寶可夢昏厥」型招式效果(非傷害)統一入口：
//   1. canApplyAttackEffectToTarget 效果免疫判定(化隱/純樸/太晶/阿塞蘿拉/薄霧/化石…) → 擋則不昏厥。
//   2. 直接移除目標 + 附加卡進棄牌(不走 damage 管線/不觸發傷害 hook)。
//   3. prizesForKOLocal(效果KO base 獎賞；古舊能量/影藏只在「招式傷害」昏厥才 -1)。
//   4. recordOppKO + 補位空場 game-over + addPendingPrize 自動發獎。
//   ⚠ 只用於「對手」effect-KO；自損昏厥(高速破壞)用 markFaintByEffect；狀態延遲KO(浸蝕污泥)維持 getEffectiveHP。
// v5.707：對手戰鬥位被 KO(任何方式) → 攻擊方「波克基斯|奇跡之吻」擲幣,正面多 1 獎賞(不重複)。
//   原僅 engine 招式傷害 KO 主管線觸發,效果 KO(放指示物/koTargetByAttackEffect)漏 → 抽共用 helper。
export function applyMiracleKissOnOppActiveKO(state: GameState, attackerIdx: 0 | 1, pool: Map<string, Card>, preventPrizeAll = false): GameState {
  const owner = state.players[attackerIdx];
  // ⭐ v6.196：原本沒 gate，而同一張卡的招式-KO 路徑(canTogekissMiracleKissTrigger)有 gate
  //   → 熔岩洞在場時「誰把對手 KO 的」會得到不同答案（split-brain，直接影響獎賞卡數）。
  //   波克基斯 stage=Stage2 進化 ⇒ 熔岩洞應消除奇跡之吻。兩條路徑收斂到同一判準。
  const has = [...(owner.active ? [owner.active] : []), ...owner.bench]
    .some(c => _v6196HasEffAbilByInst(state, attackerIdx, c, pool, '奇跡之吻'));
  if (!has) return state;
  const r = flipCoinsWithLog(state, 1, '波克基斯｜奇跡之吻', attackerIdx);
  let s = r.state;
  if (r.heads === 1 && preventPrizeAll) {
    // ⭐v6.493（B6）：脆弱蛻殼等「對手無法獲得獎賞卡」⇒ 擲幣照舊（亂數序不變），不加獎賞；句子與 engine 主傷害分支相同
    s = addLog(s, `「奇跡之吻」啟動：硬幣正面，但這次對手無法獲得獎賞卡 → 不增加獎賞卡`, attackerIdx);
  } else if (r.heads === 1) {
    s = addLog(s, `「奇跡之吻」啟動：硬幣正面 → 多獲得 1 張獎賞卡`, attackerIdx);
    s = addKoBonusPrize(s, attackerIdx, 1, true, pool);   // ⭐v6.771 障眼法暫緩中 ⇒ 併進同一筆
  } else {
    s = addLog(s, `「奇跡之吻」啟動：硬幣反面 → 不增加獎賞卡`, attackerIdx);
  }
  return s;
}

// >>> v6493-miracle-kiss-on-active-faint
/**
 * ⭐⭐v6.493「某一方的戰鬥寶可夢昏厥了」⇒ 它的**對手**擲 波克基斯｜奇跡之吻（全站唯一入口）。
 *   卡面「每次當對手的戰鬥寶可夢【昏厥】時」不限原因。站長裁定（2026-10-06，逐字）：
 *     1.「奇跡之吻在寶可夢檢查階段，當對手的戰鬥寶可夢昏厥時，要擲幣」
 *     2.「奇跡之吻在對手的戰鬥寶可夢『自己把自己弄昏厥』時，要擲幣」
 *   ⇒ 招式傷害／招式效果／特性／寶可夢檢查（中毒、灼傷、冰冷之帳、揚沙）／混亂自傷／自爆／反擊 一律走這裡。
 * @param faintedIdx 戰鬥寶可夢昏厥的那一方（擲幣的是 1 - faintedIdx）
 *   ⚠ 對局已經結束，或昏厥方已經沒有任何寶可夢（勝負已定）⇒ 不擲（與 koTargetByAttackEffect 原本的順序相同）。
 */
export function miracleKissOnActiveFaint(state: GameState, faintedIdx: 0 | 1, pool: Map<string, Card>, preventPrizeAll = false): GameState {
  if (state.phase === 'game-over') return state;
  const fp = state.players[faintedIdx];
  if (!fp.active && fp.bench.length === 0) return state;
  // ⭐v6.672 障眼法：這一方本 action 的昏厥不給獎賞 ⇒ 奇跡之吻的 +1 也不給（呼叫端不必各自傳參數）
  return applyMiracleKissOnOppActiveKO(state, (1 - faintedIdx) as 0 | 1, pool, preventPrizeAll || blindKoPrevented(state, faintedIdx));
}
// <<< v6493-miracle-kiss-on-active-faint

export function koTargetByAttackEffect(
  state: GameState, attackerIdx: 0 | 1, target: CardInstance, isActive: boolean,
  pool: Map<string, Card>, label: string,
  // ⭐v6.358 站長裁定 D-9：「讓別人因效果昏厥」的來源可以是**招式**也可以是**特性**
  //   （耿鬼ex｜死亡宣告）。預設 'attack' ⇒ 既有 9 個呼叫端行為逐字不變。
  //   ⚠ 這裡**只**透傳，不做任何判斷 —— 判準只有 EFFECT_SOURCE_IMMUNITY 一份。
  source: EffectSource = 'attack',
  // ⭐v6.493：同一個效果還要讓「自己」也昏厥（同命戰鬥／瘋癲攻擊）⇒ 不在這裡判勝負，
  //   交給 applyActionImpl 末端的中央判定（L622：雙方都無法放置 ⇒ 平手）。
  deferVerdict = false,
): GameState {
  const dIdx = (1 - attackerIdx) as 0 | 1;
  const def = state.players[dIdx];
  const card = pool.get(target.cardId);
  const guard = canApplyAttackEffectToTarget(state, attackerIdx, target, card, pool, source);
  if (guard.blocked) {
    return addLog(state, `${label}：${card?.name ?? '?'}｜${guard.reason}（不昏厥）`, attackerIdx);
  }
  // v5.707：獎賞走中央 koPrizesAdjusted(koByAttackDamage=false)→脆弱蛻殼0/多餘花粉(deferred)+N 一致;
  //   效果KO 不套道具/古舊能量調整(卡面限「受招式傷害昏厥」)。原 prizesForKOLocal(純count)漏這些。
  const adj = koPrizesAdjusted(state, target, card, attackerIdx, dIdx, pool, false);
  let s = adj.state;
  const prizes = adj.prizes;
  const ko: CardInstance[] = [
    { ...target, damage: (card?.hp ?? 0) },
    ...target.energyAttached,
    ...getAllAttachedTools(target),
    ...(target.evolvedFromStack ?? []),
  ];
  const players = [...s.players] as [PlayerState, PlayerState];
  const newDef = { ...s.players[dIdx], discard: [...s.players[dIdx].discard, ...ko] };
  if (isActive) newDef.active = null;
  else newDef.bench = s.players[dIdx].bench.filter(b => b.iid !== target.iid);
  players[dIdx] = newDef;
  s = addLog({ ...s, players }, `${label}：${card?.name ?? '?'} 昏厥！${koPrizeLogText(prizes, adj.held)}`, attackerIdx);
  s = recordOppKO(s, dIdx, card, 'attack', false);
  // ⭐v6.771（站長 2026-12-27 判定第 1 題）：先拿獎賞再寫終局（同 v6535-no-bench-take-prize-first）
  s = addPendingPrize(s, attackerIdx, prizes, pool);
  if (!deferVerdict && isActive && newDef.bench.length === 0) {
    if (s.phase === 'game-over') return s;
    return { ...s, phase: 'game-over', winner: attackerIdx, winReason: `${def.name} 沒有可上場的寶可夢` };
  }
  // v5.707：對手戰鬥位被效果KO → attacker 奇跡之吻(卡面「對手戰鬥寶可夢昏厥時」不分傷害/效果)
  if (isActive) s = miracleKissOnActiveFaint(s, dIdx, pool);   // ⭐v6.493 中央入口
  return s;
}

regR('lanzhushi-ko', (st, actorIdx, selectedIids, params, pool) => {
  const dIdx = (1 - actorIdx) as 0 | 1;
  const def = st.players[dIdx];
  const exactCounters = Number(params?.exactCounters ?? 6); // v5.785 剛好 N 個
  const targetIid = selectedIids[0];
  if (!targetIid) return st;
  const isActive = def.active?.iid === targetIid;
  const target = isActive ? def.active! : def.bench.find(b => b.iid === targetIid);
  if (!target || damageCounterCount(target) !== exactCounters) return st;
  return resolveLanzhushi(st, actorIdx, target, isActive, pool);
});

// ══════════════════════════════════════════════════════════════════════════════
// Session 38ag v1.83 H 標第 28 波 — 抽卡批次 + 狀態補完 + 自傷 + 其他簡單機制
//
// 不新增機制，大多是把剩下符合現有 helper 的卡牌補齊。
// 1) 抽 N 張（22 張）— reuse drawNPost
// 2) 對手狀態（5 張）— reuse statusPost
// 3) 自己狀態（2 張）— selfStatusPost(status)
// 4) 自傷反動（3 張）— reuse selfHitPost
// 5) 其他：丟競技場 1 張、對手牌庫頂丟 1 張、道具防守回轉
// ══════════════════════════════════════════════════════════════════════════════

// ── (1) 抽 N 張 ─────────────────────────────────────────────────────────────
regPost('貓鼬少|呼喚', drawNPost(1, '呼喚'));
regPost('拉魯拉絲|呼喚', drawNPost(1, '呼喚'));
regPost('木棉球|呼喚', drawNPost(1, '呼喚'));
regPost('瑪沙那|呼喚', drawNPost(1, '呼喚'));
regPost('呱呱泡蛙|呼喚', drawNPost(1, '呼喚'));
regPost('火稚雞|呼喚', drawNPost(1, '呼喚'));
regPost('花椰猴|呼喚', drawNPost(1, '呼喚'));
regPost('冷水猴|呼喚', drawNPost(1, '呼喚'));
regPost('爆香猴|呼喚', drawNPost(1, '呼喚'));
// v5.843 移除失效尖括號死碼 key(正確版已在 card 檔註冊)
regPost('嗡蝠|快速抽出', drawNPost(1, '快速抽出'));

regPost('超級巨牙鯊ex|貪心之牙', drawNPost(2, '貪心之牙'));
regPost('劈斬司令|快速抽出', drawNPost(2, '快速抽出'));
regPost('瑪機雅娜|扣殺抽出', drawNPost(2, '扣殺抽出'));
regPost('龜腳腳|雙重抽出', drawNPost(2, '雙重抽出'));
regPost('拉帝亞斯|吸引', drawNPost(2, '吸引'));
regPost('象徵鳥|雙重抽出', drawNPost(2, '雙重抽出'));
regPost('胡帕|偷盜', drawNPost(2, '偷盜'));
regPost('貓鼬斬ex|扣殺抽出', drawNPost(2, '扣殺抽出'));
regPost('怒鸚哥|叼', drawNPost(2, '叼'));

regPost('青銅鐘|三重抽出', drawNPost(3, '三重抽出'));
regPost('大王燕|叼', drawNPost(3, '叼'));

regPost('高傲雉雞|叼', drawNPost(4, '叼'));

// ── (2) 對手狀態（補完）─────────────────────────────────────────────────────
regPost('狡猾天狗|蠱惑', statusPost('confused'));
regPost('波爾凱尼恩|灼熱', statusPost('burned'));
regPost('滋汁鼴|毒擊', statusPost('poisoned'));
regPost('蔓藤怪|毒粉', statusPost('poisoned'));
regPost('火炎獅|灼燒', statusPost('burned'));

// ── (3) 自己狀態（攻擊者自身）────────────────────────────────────────────────
export function selfStatusPost(status: SpecialCondition): AttackPostFn {
  return (state, aIdx, pool) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    const att = { ...players[aIdx] };
    if (!att.active) return state;
    const attName = pool.get(att.active.cardId)?.name ?? '?';
    const statusLabelMap: Record<string, string> = { ...STATUS_NAME }   /* ⭐v6.556 走 status-display.ts 唯一出口 */;
    // v5.017：補 SPECIAL_ENERGY_STATUS_IMMUNE 免疫 check（泡沫【水】能量 等）
    //   玩家回報：吼鯨王ex（水）附 泡沫【水】能量 後使用「摔落」自身睡眠，
    //   仍進入睡眠狀態 — 因 selfStatusPost 漏檢查（statusPost 對對手有，selfStatusPost 沒有）。
    const immune = checkSpecialEnergyStatusImmune(att.active, status, pool, state);  // ⭐v6.402
    if (immune.immune) {
      return addLog(state, `${attName}｜${immune.energyName}：免疫【${statusLabelMap[status]}】`, aIdx);
    }
    if (isFestivalVenueStatusProtected(state, att.active, pool)) {
      return addLog(state, `${attName}｜祭典會場：免疫【${statusLabelMap[status]}】`, aIdx);
    }
    // v5.017：用 applyStatusToActive 正確處理 status / secondaryStatus 雙格共存（與 statusPost 一致）
    att.active = applyStatusToActive(att.active, status);
    players[aIdx] = att;
    return addLog({ ...state, players }, `${attName} 陷入【${statusLabelMap[status]}】`, aIdx);
  };
}
regPost('卡比獸|倒下', selfStatusPost('asleep'));
regPost('章魚桶|暴走', selfStatusPost('confused'));

// ── (4) 自傷反動（補完）─────────────────────────────────────────────────────
regPost('龍蝦小兵|猛撞', selfHitPost(10));
regPost('鐵掌力士|狂野壓制', selfHitPost(70));
regPost('毒骷蛙|突擊', selfHitPost(20));

// ── (5) 其他單張簡單機制 ────────────────────────────────────────────────────

// 切割洛托姆｜割除利刃 20 — 將場上競技場卡丟棄
regPost('切割洛托姆|割除利刃', discardStadiumPost('割除利刃', false));

// 花岩怪｜崩山 10 — 將對手牌庫頂 1 張丟棄
regPost('花岩怪|崩山', millOppDeckTopPost(1, '崩山'));

// 頓甲｜防守回轉 120 — 自己丟 2 張能量（作為成本）+ 下回合受招式傷害 -100
// 先登 ATTACK_PRE_DISCARD_CHOICE 讓 UI 彈窗，再在 PRE 執行丟棄與傷害，POST 設置減傷旗標
registerSelfDiscardMultiply('頓甲|防守回轉', '防守回轉', 120, 0, 2, 'all', false, 2);  // v5.080: min=2
regPost('頓甲|防守回轉', selfDmgReducePost(100));

// 古劍豹｜冰柱閉環 120 — 選 1 張自身能量放回手牌
regPost('古劍豹|冰柱閉環', returnSelfActiveEnergyPost(1, true, '冰柱閉環'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 29 (v1.84) — 看對手手牌 + 對手手牌丟棄 + 狀態/自傷批次補完
// ══════════════════════════════════════════════════════════════════════════════

// ── (1) 查看對手手牌（新增 3 張）────────────────────────────────────────────
regPre('妙喵|看透', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('妙喵|看透', peekOppHandPost('看透'));

regPre('小貓怪|好奇心', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('小貓怪|好奇心', peekOppHandPost('好奇心'));

regPre('豆豆鴿|偵察', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('豆豆鴿|偵察', peekOppHandPost('偵察'));

// ── (2) 洛托姆｜粉碎脈衝 — 查看對手手牌，將其中「物品」「道具」卡全部丟棄 ─
regPre('洛托姆|粉碎脈衝', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('洛托姆|粉碎脈衝', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[dIdx];
  if (p.hand.length === 0) return addLog(state, '粉碎脈衝：對手手牌為空', aIdx);
  const handNames = p.hand.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v5.876：揭示對手手牌改 addPrivateLog(僅 actor 看卡名,觀戰者只見張數;隨後公開棄牌 log 會顯示丟了哪些)
  let s = addPrivateLog(state,
    `粉碎脈衝：查看對手手牌（${p.hand.length} 張）— ${handNames}`,
    `粉碎脈衝：查看對手手牌（${p.hand.length} 張）`,
    aIdx);
  const toDiscard = p.hand.filter(c => {
    const card = pool.get(c.cardId);
    if (!card) return false;
    // 「物品」= Trainer/Item, 「寶可夢道具」= Pokemon/Other (tool)
    const isItem = card.supertype === 'Trainer' && card.subtype === 'Item';
    const isTool = card.supertype === 'Trainer' && card.subtype === 'PokemonTool';
    return isItem || isTool;
  });
  if (toDiscard.length === 0) {
    return addLog(s, '粉碎脈衝：對手手牌無物品或道具卡', aIdx);
  }
  const discardNames = toDiscard.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  const toDiscardIids = new Set(toDiscard.map(c => c.iid));
  const players = [...s.players] as [PlayerState, PlayerState];
  players[dIdx] = {
    ...players[dIdx],
    hand: p.hand.filter(c => !toDiscardIids.has(c.iid)),
    discard: [...p.discard, ...toDiscard],
  };
  return addLog({ ...s, players }, `粉碎脈衝：將對手 ${toDiscard.length} 張物品/道具卡丟棄 — ${discardNames}`, aIdx);
});

// ── (3) statusPost 批次補完 ─────────────────────────────────────────────────
// 混亂類
regPost('光電傘蜥|閃光彈', statusPost('confused'));
regPost('火箭隊的大嘴蝠|奇異之光', statusPost('confused'));
regPost('超能妙喵|蠱惑', statusPost('confused'));
regPost('超音蝠|超音波', statusPost('confused'));
regPost('死神棺|蠱惑', statusPost('confused'));
regPost('花舞鳥|眩目舞', statusPost('confused'));
regPost('音波龍|恐慌嚎鳴', statusPost('confused'));
regPost('火箭隊的貓老大ex|殘酷斬', statusPost('confused'));
regPost('雙彈瓦斯|充滿瓦斯', statusPost('confused'));

// 中毒類
regPost('天蠍|毒擊', statusPost('poisoned'));
regPost('鉗尾蠍|毒擊', statusPost('poisoned'));
regPost('火箭隊的超音蝠|噴毒', statusPost('poisoned'));
// v5.843 移除失效尖括號死碼 key(正確版已在 card 檔註冊)
regPost('哎呀球菇|毒之孢子', statusPost('poisoned'));
regPost('灰塵山|垃圾射擊', statusPost('poisoned'));
regPost('火箭隊的小拉達|險惡門牙', statusPost('poisoned'));
regPost('百足蜈蚣|噴毒', statusPost('poisoned'));

// 睡眠類
regPost('超級雪妖女ex|純粹雪', statusPost('asleep'));
regPost('冰雪龍|冰凍之風', statusPost('asleep'));
regPost('派拉斯特|蘑菇孢子', statusPost('asleep'));
regPost('火箭隊的催眠貘|催眠光線', statusPost('asleep'));
regPost('夢夢蝕|睡眠波動', statusPost('asleep'));

// 灼傷類
regPost('六尾|灼熱', statusPost('burned'));
regPost('炒炒豬|火焰灼燒', statusPost('burned'));
regPost('達摩狒狒|灼燒', statusPost('burned'));
regPost('厄鬼椪 火灶面具|灼燒', statusPost('burned'));
regPost('加熱洛托姆|灼熱', statusPost('burned'));

// ── (4) 自傷反動批次補完（selfHitPost）────────────────────────────────────
regPost('落雷獸|電流攻擊', selfHitPost(10));
regPost('墓仔狗|猛撞', selfHitPost(10));
regPost('萊希拉姆|燃燒閃焰', selfHitPost(60));
regPost('帕底亞 肯泰羅|捨身衝撞', selfHitPost(20));
regPost('利牙魚|突擊', selfHitPost(10));
regPost('火箭隊的團珠蛛|猛撞', selfHitPost(10));
regPost('火箭隊的椰蛋樹|捨身衝撞', selfHitPost(30));
regPost('頑皮熊貓|突擊', selfHitPost(10));
regPost('仆斬將軍|雙刃斬', selfHitPost(50));
regPost('赫普的卡比獸|極限壓制', selfHitPost(80));
regPost('藤藤蛇|突擊', selfHitPost(10));
regPost('小拉達|猛撞', selfHitPost(10));
regPost('泡沫栗鼠|猛撞', selfHitPost(10));
// v5.843 移除失效尖括號死碼 key(正確版已在 card 檔註冊)
regPost('烈焰馬|猛火猛撞', selfHitPost(30));
regPost('超級炎武王ex|深紅炸彈', selfHitPost(60));
regPost('小鋸鱷|撞一下', selfHitPost(10));
regPost('阿羅拉 隆隆岩|百萬噸墜落', selfHitPost(40));
regPost('固拉多|百萬噸墜落', selfHitPost(30));
// v2.22：訓練家寶可夢卡名統一 strip 掉 <> 冠名（pool.ts loadSet 會 normalize）
regPost('派帕的原野水母|撞一下', selfHitPost(10));
regPost('派帕的陸地水母|突擊', selfHitPost(30));
regPost('瑪俐的頭巾混混|狂野衝撞', selfHitPost(30));
regPost('索羅亞|猛撞', selfHitPost(10));
regPost('下石鳥|突擊', selfHitPost(20));
regPost('騎士蝸牛|狂野槍', selfHitPost(30));
regPost('伽勒爾 泥巴魚|飛撲啃咬', selfHitPost(30));
regPost('寶貝龍|突擊', selfHitPost(10));
regPost('故勒頓ex|凱撒衝撞', selfHitPost(60));
regPost('貓鼬斬ex|狂野剪', selfHitPost(30));
// v5.843 移除失效尖括號死碼 key(正確版已在 card 檔註冊)
regPost('刺梭魚|突擊', selfHitPost(10));
regPost('沙基拉斯|猛撞', selfHitPost(20));

// ── (5) Mill 對手牌庫補完 ───────────────────────────────────────────────────
regPost('超級赫拉克羅斯ex|推山', millOppDeckTopPost(2, '推山'));
regPost('鐵骨土人|臂錘', millOppDeckTopPost(1, '臂錘'));
regPost('厄鬼椪 礎石面具|推山', millOppDeckTopPost(1, '推山'));
regPost('火箭隊的幼基拉斯|嚼山', millOppDeckTopPost(1, '嚼山'));
regPost('班基拉斯|斷裂頓足', millOppDeckTopPost(2, '斷裂頓足'));

// ── (6) 自己 mill（將自己的牌庫頂 N 張丟棄）─ 沿用既有 millSelfDeckTopPost ─
regPost('黏美龍|龍之波動', millSelfDeckTopPost(1, '龍之波動'));


// ══════════════════════════════════════════════════════════════════════════════
// Wave 30 (v1.85) — 補完現有 helper 套用 + 新增 helpers（單一/條件/能量×倍率）
// ══════════════════════════════════════════════════════════════════════════════

// ── (A) 既有 coin helper 補完 ───────────────────────────────────────────────
// coinPlusDmg(base, bonus) — 擲 1 次硬幣若正面 +N
regPre('來電汪|嬉鬧', coinPlusDmg(20, 20));

// coinHeadsMultiplyPre(flips, perHead, label)
regPre('變澀蜥|二連撞', coinHeadsMultiplyPre(2, 30, '二連撞'));
regPre('跳跳豬|三重旋轉', coinHeadsMultiplyPre(3, 10, '三重旋轉'));

// coinTailsFailPre(base, label)
regPre('炎兔兒|踹', coinTailsFailPre(30, '踹'));

// coinUntilTailsMultiplyPre(perHead, base, label)
regPre('胖丁|滾球', coinUntilTailsMultiplyPre(20, 0, '滾球'));
regPre('無畏小子|叩叩打擊', coinUntilTailsMultiplyPre(30, 10, '叩叩打擊'));

// coinHeadsSelfImmuneNextPost(label) — 0 dmg + 正面則自己下回合免疫
regPre('銅鏡怪|鐵壁', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('銅鏡怪|鐵壁', coinHeadsSelfImmuneNextPost('鐵壁', 'damage'));

// ── (B) registerSelfDiscardMultiply 補完（自身丟能量為 cost） ─────────────
// 千面避役｜水射擊 110 — 丟 1 自身能量（cost）
registerSelfDiscardMultiply('千面避役|水射擊', '水射擊', 110, 0, 1, 'all', false, 1);  // v5.080: min=1

// 超級噴火駝ex｜火山流星 280 — 丟 2 自身能量
registerSelfDiscardMultiply('超級噴火駝ex|火山流星', '火山流星', 280, 0, 2, 'all', false, 2);  // v5.080: min=2

// v5.394：以下 4 張卡面「選擇 2 個能量丟棄」，原走 selfDiscardNEnergyPost(v2500/v2640) 按「張」計且無 picker。
//   改走此 helper：per=0 → 自動 countMode='units'(燃火/火箭隊等特殊能量算多個) + picker(可自選)。
//   已從 v2500 SELF_DISC_N / v2640 DISCARD_N 移除，避免殘留 regPost 造成 double-discard(同火山流星教訓)。
registerSelfDiscardMultiply('蓋歐卡|漩渦波', '漩渦波', 130, 0, 2, 'all', false, 2);
registerSelfDiscardMultiply('噴火駝|力量踩踏', '力量踩踏', 170, 0, 2, 'all', false, 2);
registerSelfDiscardMultiply('象牙豬|暴雪刀鋒', '暴雪刀鋒', 200, 0, 2, 'all', false, 2);
registerSelfDiscardMultiply('達摩狒狒|粉碎頭擊', '粉碎頭擊', 180, 0, 2, 'all', false, 2);

// v5.395：再補完所有「選擇 N 個能量丟棄」(純 cost)→ units+picker。原走 selfDiscardNEnergyPost(v2500/v2620)。
registerSelfDiscardMultiply('伽勒爾 堵攔熊|龐克粉碎', '龐克粉碎', 160, 0, 1, 'all', false, 1);
registerSelfDiscardMultiply('火箭隊的黑魯加|燃燒殆盡', '燃燒殆盡', 120, 0, 1, 'all', false, 1);
registerSelfDiscardMultiply('舞天鵝|空氣斬', '空氣斬', 120, 0, 1, 'all', false, 1);
registerSelfDiscardMultiply('雷電雲|災難伏特', '災難伏特', 110, 0, 1, 'all', false, 1);
registerSelfDiscardMultiply('卡璞・鳴鳴|雷電爆破', '雷電爆破', 130, 0, 2, 'all', false, 2);
registerSelfDiscardMultiply('巨炭山|巨體碰撞', '巨體碰撞', 220, 0, 3, 'all', false, 3);

// v5.398：批次轉換「選擇 N 個能量丟棄」(純 cost) → units + picker。
//   原走 selfDiscardNEnergyPost(按張數、無 picker)。傷害值取自卡面 JSON(已逐張核對)。
//   表欄位：[key, 招式名, 傷害, N(=min=max), 屬性filter('all'/'Grass'/'Fire'...)]
const SELF_DISCARD_UNITS_BATCH: Array<[string, string, number, number, DiscardMultiplyFilter]> = [
  // n=1
  ['四季鹿|落葉衝撞', '落葉衝撞', 40, 1, 'Grass'],
  ['捷拉奧拉|強力伏特', '強力伏特', 120, 1, 'all'],
  ['猛火猴|高溫打擊', '高溫打擊', 80, 1, 'all'],
  ['烈焰猴|燃燒殆盡', '燃燒殆盡', 200, 1, 'all'],
  ['冰鬼護|瘋狂頭', '瘋狂頭', 140, 1, 'all'],
  ['大電海燕|強力伏特', '強力伏特', 100, 1, 'all'],
  ['晶光芽|岩石射擊', '岩石射擊', 30, 1, 'all'],
  ['夜盜火蜥|火花', '火花', 30, 1, 'all'],
  ['焰后蜥|噴射火焰', '噴射火焰', 130, 1, 'all'],
  ['炭小侍|噴射火焰', '噴射火焰', 70, 1, 'all'],
  ['請假王ex|偉大橫掃', '偉大橫掃', 280, 1, 'all'],
  ['尖牙陸鯊|力量爆破', '力量爆破', 50, 1, 'all'],
  ['阿響的火球鼠|火花', '火花', 30, 1, 'all'],
  // n=2
  ['鐵磐岩ex|力量踩踏', '力量踩踏', 200, 2, 'all'],
  ['巨金怪|潔淨爆破', '潔淨爆破', 200, 2, 'all'],
  ['煤炭龜|火焰旋渦', '火焰旋渦', 110, 2, 'all'],
  ['爬地翅|粉碎之翼', '粉碎之翼', 130, 2, 'all'],
  ['長毛巨魔|擊拳', '擊拳', 160, 2, 'all'],
  ['鋁鋼龍|鋁鋼光束', '鋁鋼光束', 130, 2, 'all'],
  ['爆炸頭水牛|粉碎頭擊', '粉碎頭擊', 150, 2, 'all'],
  ['古劍豹|氣忿利刃', '氣忿利刃', 130, 2, 'all'],
  // n=3
  ['皮卡丘ex|黃玉伏特', '黃玉伏特', 300, 3, 'all'],
  // v5.399：批次2 — v2620/v2740/v2750/v3700 的「選擇N個能量丟棄」
  ['暴飛龍ex|狂龍衝擊', '狂龍衝擊', 300, 2, 'all'],
  ['顫弦蠑螈ex|刷弦閃電', '刷弦閃電', 240, 2, 'all'],
  ['燈火幽靈|大字爆炎', '大字爆炎', 50, 1, 'all'],
  ['紅蓮鎧騎ex|鎧農炮', '鎧農炮', 200, 1, 'Fire'],
  ['萊希拉姆ex|燃燒殆盡', '燃燒殆盡', 200, 1, 'all'],
  ['蓋歐卡ex|潮汐巨浪', '潮汐巨浪', 230, 2, 'all'],
  ['花舞鳥|花火', '花火', 30, 1, 'all'],
  ['噴火龍ex|爆焰旋渦', '爆焰旋渦', 330, 3, 'all'],
  // v5.401：B類2張(丟能量+狙擊)——丟能量改units+picker,狙擊效果留在各card檔的 regPost
  ['火焰雞|業火連踢', '業火連踢', 120, 2, 'all'],
  ['雙尾怪手|雙尾', '雙尾', 0, 2, 'all'],
  // v5.499：自身丟能量改 picker（原 inline discardOwnNEnergyFn/discardActiveEnergies/單卡自動丟最後N張，
  //   玩家無法選；卡面「選擇N個這隻寶可夢身上附加的能量丟棄」應由玩家選）。移除各 card 檔 inline reg。
  ['長尾火狐|噴射火焰', '噴射火焰', 80, 1, 'all'],
  ['雷丘|強力伏特', '強力伏特', 150, 1, 'Lightning'],  // 卡面限【雷】能量（原 inline 沒過濾屬性，順手修）
  ['倫琴貓|強力伏特', '強力伏特', 200, 2, 'all'],
  ['頓甲|粉碎頭擊', '粉碎頭擊', 180, 2, 'all'],
  ['鳳王|紅蓮之翼', '紅蓮之翼', 130, 1, 'Fire'],  // 卡面限【火】能量
  ['大朝北鼻|鼻衝撞', '鼻衝撞', 260, 3, 'all'],
  ['火恐龍|大字爆炎', '大字爆炎', 90, 1, 'all'],
  // v5.844：原用 discardActiveEnergy/slice 自動取末端 → 收斂 batch picker(玩家選丟哪 N 個)
  ['超級噴火龍Yex|炎獄狂爆Y', '炎獄狂爆Y', 0, 3, 'all'],
  ['青木的姆克鷹|羽毛強襲', '羽毛強襲', 150, 2, 'all'],
  ['烏鴉頭頭|狙擊羽毛', '狙擊羽毛', 0, 2, 'all'],
  // ⭐v6.391：M-P（J 標）慶祝系列御三家三張。卡面「選擇1個這隻寶可夢身上附加的能量，將其丟棄。」
  //   與 長尾火狐｜噴射火焰 等 24 個既有 key 逐字相同（__m6a/v391_scan.mjs 實測）⇒ 指這張表，不另寫。
  ['小火龍|火花', '火花', 30, 1, 'all'],
  ['暖暖豬|火花', '火花', 40, 1, 'all'],
  ['呆火鱷|噴射火焰', '噴射火焰', 70, 1, 'all'],
];
for (const [key, label, dmg, n, tf] of SELF_DISCARD_UNITS_BATCH) {
  registerSelfDiscardMultiply(key, label, dmg, 0, n, tf, false, n);
}

// 鋼炮臂蝦｜水之發射器 210 — 丟所有自身能量
registerSelfDiscardMultiply('鋼炮臂蝦|水之發射器', '水之發射器', 210, 0, 99, 'all', true);  // v5.080: forceAll=true 卡面「全部丟棄」

// 雷吉艾斯ex｜冰之牢籠 140 — 丟 2 自身能量 + 對手【麻痺】
registerSelfDiscardMultiply('雷吉艾斯ex|冰之牢籠', '冰之牢籠', 140, 0, 2, 'all', false, 2);  // v5.080: min=2
regPost('雷吉艾斯ex|冰之牢籠', statusPost('paralyzed'));

// ── (C) selfHealPost 補完 ────────────────────────────────────────────────
// 超級妙蛙花ex｜叢林拋擲 240 + 自癒 30
regPost('超級妙蛙花ex|叢林拋擲', selfHealPost(30, '叢林拋擲'));

// 麻麻小魚｜紋絲不動 0 + 自癒 10
regPre('麻麻小魚|紋絲不動', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('麻麻小魚|紋絲不動', selfHealPost(10, '紋絲不動'));

// ── (D) statusPost 多狀態（取主要狀態） ─────────────────────────────────
// 霸王花｜花粉炸彈（卡面：中毒與睡眠）— 逐狀態走中央 applyStatusToOppActive，不再只套中毒。
regPost('霸王花|花粉炸彈', (state, aIdx, pool) => {
  let s = applyStatusToOppActive(state, aIdx, 'poisoned', pool, { kind: 'attack-effect', label: '花粉炸彈' });
  s = applyStatusToOppActive(s, aIdx, 'asleep', pool, { kind: 'attack-effect', label: '花粉炸彈' });
  return s;
});

// ── (E) oppDiscardRandomHand / oppSwapDmgPost / discardOppActiveEnergyPost ──
// 滑滑小子｜拍落 20 + 對手手牌隨機丟 1
regPost('滑滑小子|拍落', oppDiscardChosenConcealedPost(1, '拍落'));

// 皮皮｜看我嘛 0 + 選對手備戰 1 隻與戰鬥場互換（無傷）
regPre('皮皮|看我嘛', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('皮皮|看我嘛', oppSwapDmgPost(0, '看我嘛'));

// 鋁鋼龍｜破壞光線 70 + 丟對手戰鬥能量 1 張
regPost('鋁鋼龍|破壞光線', discardOppActiveEnergyPost('破壞光線', 'any'));

// ── (F) selfSwapPost / selfDmgReducePost / selfCantAttackNextPost ──────
// 鐵面忍者｜急速折返 90 + 自己換場
regPost('鐵面忍者|急速折返', selfSwapPost('急速折返'));

// 椰蛋樹｜防守壓制 30 + 下次受傷 -30
regPost('椰蛋樹|防守壓制', selfDmgReducePost(30));

// 巨石丁｜潛力 140 + 自己下回合無法使用招式
regPost('巨石丁|潛力', selfCantAttackNextPost());

// 妙蛙種子｜束縛 10 + 對手下回合無法撤退
regPost('妙蛙種子|束縛', defCantRetreatNextPost());

// ── (G) defIsExPre — 對手為 ex/V → +N ──────────────────────────────────
regPre('火焰鳥|鬥志之翼', defIsExPre(20, 90, '鬥志之翼'));

// ── (H) deck-search 補完 ────────────────────────────────────────────────
// 炭小侍｜集力 0 + 從牌庫選最多 2 張基本能量加手牌
regPre('炭小侍|集力', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('炭小侍|集力', deckSearchToHandPost(2, 'BasicEnergy', '集力'));

// 呆火駝｜呼朋引伴 0 + 從牌庫選最多 2 隻基礎寶可夢放備戰
regPre('呆火駝|呼朋引伴', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('呆火駝|呼朋引伴', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (p.deck.length === 0) return addLog(state, '呼朋引伴：牌庫為空', aIdx);
  // v5.041：bench limit 改 getBenchLimit (5→8)
  const limit = getOwnBenchLimit(state, aIdx, pool);
  if (p.bench.length >= limit) return addLog(state, '呼朋引伴：備戰區已滿', aIdx);
  const s = addLog(state, '呼朋引伴：從牌庫選最多 2 隻基礎寶可夢放備戰', aIdx);
  return withPending(s, {
    type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Basic',
    minCount: 0, maxCount: Math.min(2, limit - p.bench.length),
    effectKey: 'bench-basic-from-deck',
  });
});

// ── (I) 條件式 +N 傷害（其他）──────────────────────────────────────────
// 火箭隊的尼多力諾｜角裂 60 + 若對手有傷害指示物 +60
regPre('火箭隊的尼多力諾|角裂', defHasCountersBonusPre(60, 60, '角裂'));   // ⭐v6.388a 收斂

// N的萊希拉姆｜強力激怒 — 自身傷害指示物數 × 20（damage / 10 = 指示物數）
regPre('N的萊希拉姆|強力激怒', (state, aIdx, _pool) => {
  const att = state.players[aIdx].active;
  const counters = damageCounterCount(att);
  const dmg = counters * 20;
  const s = addLog(state, `強力激怒：自身傷害指示物 ${counters} × 20 → ${dmg}`, aIdx);
  return { state: s, damage: dmg };
});

// 迷唇姐｜精神強念 — 對手戰鬥寶可夢能量數 × 30
// v4.959：用 host-aware unit count（新衝天能量 on Stage2 = 2）
regPre('迷唇姐|精神強念', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  const energyCount = def ? countAttachedEnergyAsUnits(def, pool, state, dIdx) : 0;
  const dmg = 30 + energyCount * 30;
  const s = addLog(state, `精神強念：對手能量 ${energyCount} × 30 → ${dmg}`, aIdx);
  return { state: s, damage: dmg };
});

// ── (J) coin + 既有 helper 組合 ────────────────────────────────────────
// 大岩蛇｜綁緊 30 + 擲硬幣正面則對手【麻痺】
regPost('大岩蛇|綁緊', (state, aIdx, pool) => {
  const r = flipCoinsWithLog(state, 1, '綁緊', aIdx);
  if (!r.heads) return addLog(r.state, '綁緊：反面 → 無附加效果', aIdx);
  return statusPost('paralyzed')(addLog(r.state, '綁緊：正面 → 對手【麻痺】', aIdx), aIdx, pool);
});

// 破破袋｜酸液炸彈 10 + 擲硬幣正面則丟對手戰鬥 1 張能量
regPost('破破袋|酸液炸彈', (state, aIdx, pool) => {
  const r = flipCoinsWithLog(state, 1, '酸液炸彈', aIdx);
  if (!r.heads) return addLog(r.state, '酸液炸彈：反面 → 無附加效果', aIdx);
  return discardOppActiveEnergyPost('酸液炸彈', 'any')(addLog(r.state, '酸液炸彈：正面 → 丟對手能量', aIdx), aIdx, pool);
});

// ── (K) 抽卡到 6 張 ──────────────────────────────────────────────────
// 狐大盜｜貪慾狩獵 20 + 從牌庫抽到手牌滿 6
regPost('狐大盜|貪慾狩獵', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '貪慾狩獵：選擇「否」 — 跳過抽牌', aIdx);
  const _cb: AttackPostFn = (state, aIdx, _pool) => {
  const p = state.players[aIdx];
  const need = Math.max(0, 6 - p.hand.length);
  if (need === 0) return addLog(state, '貪慾狩獵：手牌已滿 6 張', aIdx);
  const drawn = Math.min(need, p.deck.length);
  if (drawn === 0) return addLog(state, '貪慾狩獵：牌庫為空', aIdx);
  const s = addLog(state, `貪慾狩獵：抽到手牌滿 6（補 ${drawn} 張）`, aIdx);
  return drawCards(s, aIdx, drawn);
};
  return _cb(state, aIdx, pool);
});


// ══════════════════════════════════════════════════════════════════════════════
// Wave 31 (v1.86) — 抽到 N + 牌庫搜 Item/Tool/Supporter + 同名群聚 + 手牌附能
//                 + 對手 ex snipe + 先丟對手道具 + 多目標 + 單目標 snipe
// ══════════════════════════════════════════════════════════════════════════════

// ── Helper: drawToHandPost — 從牌庫抽卡直到手牌滿 N ────────────────────────
export function drawToHandPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    const need = Math.max(0, n - p.hand.length);
    if (need === 0) return addLog(state, `${label}：手牌已滿 ${n} 張`, aIdx);
    const drawn = Math.min(need, p.deck.length);
    if (drawn === 0) return addLog(state, `${label}：牌庫為空`, aIdx);
    const s = addLog(state, `${label}：抽到手牌滿 ${n}（補 ${drawn} 張）`, aIdx);
    return drawCards(s, aIdx, drawn);
  };
}

// ── Helper: handAttachEnergyPost — 從手牌選基本能量附於自己場上寶可夢 ────
// typeFilter=null 不限屬性；max=99 表示不限上限
// v6.343：export 供 M6a 批次3 卡檔復用（皮卡丘ex｜劈哩劈哩夜狂歡）。原為 local，行為完全未變。
export function handAttachEnergyPost(
  max: number,
  typeFilter: EnergyType | null,
  label: string,
  /** v6.125：卡面是否允許「1 張都不選」。必填，理由同 discardEnergyAttachPost。 */
  optional: boolean,
): AttackPostFn {
  // v3.12 升級：原本只支援單一目標寶可夢接收（多目標也是全附給同一隻）。
  // 現透過 v158-energy-chain-start resolver 將「source: hand」能量分配到自方任意寶可夢，
  // 場上 1 隻自動全附；多隻同類型 → +/- 計數器 UI；多隻混合屬性 → 逐張 picker。
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const cand = p.hand.filter(c => {
      const card = pool.get(c.cardId);
      if (!card || card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
      if (typeFilter && !energyMatchesType(card, typeFilter as EnergyType)) return false; // v5.450：基本能量 pokemonType=null，名稱-aware
      return true;
    });
    if (cand.length === 0) return addLog(state, `${label}：手牌沒有符合的基本能量`, aIdx);
    const realMax = Math.min(max, cand.length);
    const filterStr = typeFilter ? `Energy:${typeFilter}` : 'BasicEnergy';
    const s = addLog(state, `${label}：從手牌選最多 ${realMax} 張基本能量`, aIdx);
    return withPending(s, {
      type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: filterStr,
      // v6.125：minCount 由卡面決定。原本一律 0 是錯的 —— 吉利蛋｜幸運貼附卡面是
      //   「從自己的手牌選擇**1張**基本能量卡」＝必選，minCount 本來就該是 1。
      minCount: optional ? 0 : 1, maxCount: realMax,
      effectKey: 'v158-energy-chain-start',
      params: {
        label,
        source: 'hand',
        scope: 'any-own',
        validIids: cand.map(c => c.iid),
        allowSkipZero: optional,
      },
    });
  };
}

// ── Helper: deckSameNameBenchPost — 從牌庫選最多 N 張「同名卡」放備戰 ─────
// v4.941：filter 'Basic' → 'Basic:SameName' — 原 'Basic' picker UI 沒讀 params.validIids，
//   顯示所有基礎寶可夢（規則違反）；新 filter 用 params.targetName 限定只顯示同名卡。
// v5.085：filter 名稱保留 'Basic:SameName' 向後相容，但 UI 已拿掉 isBasicPokemonCard
//   限制 — 蟲電寶|並排（蟲電寶 Stage1）+ 一家鼠|家族行軍（一家鼠 Stage1）卡面寫
//   「放置於備戰區」是規則例外，允許直接放 Stage1+ 同名卡到備戰（卡牌效果優先於
//   「備戰只能放基礎」通則）。語意上更接近 'Pokemon:SameName'，但 rename 影響範圍
//   大（4 處 callsites + UI），先用註解標明語意演化。
function deckSameNameBenchPost(max: number, cardName: string, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (p.deck.length === 0) return addLog(state, `${label}：牌庫為空`, aIdx);
    // v5.041：bench limit 改 getBenchLimit (5→8)
    const limit = getOwnBenchLimit(state, aIdx, pool);
    if (p.bench.length >= limit) return addLog(state, `${label}：備戰區已滿`, aIdx);
    const cand = p.deck.filter(c => pool.get(c.cardId)?.name === cardName);
    if (cand.length === 0) return openDeckViewReshuffle(state, aIdx, label); // v5.496：仍開檢視 picker
    const slots = Math.min(max, limit - p.bench.length, cand.length);
    const s = addLog(state, `${label}：從牌庫選最多 ${slots} 張「${cardName}」放備戰`, aIdx);
    return withPending(s, {
      type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Basic:SameName', minCount: 0, maxCount: slots,
      effectKey: 'bench-basic-from-deck',
      params: {
        validIids: cand.map(c => c.iid),
        targetName: cardName,
        titleOverride: `${label}：從牌庫選最多 ${slots} 張「${cardName}」放備戰`,
      },
    });
  };
}

// ── Helper: discardSameNameBenchPost — 從棄牌區選最多 N 張「同名卡」放備戰 ─
function discardSameNameBenchPost(max: number, cardName: string, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    // v5.041：bench limit 改 getBenchLimit (5→8)
    const limit = getOwnBenchLimit(state, aIdx, pool);
    if (p.bench.length >= limit) return addLog(state, `${label}：備戰區已滿`, aIdx);
    const cand = p.discard.filter(c => pool.get(c.cardId)?.name === cardName);
    if (cand.length === 0) return addLog(state, `${label}：棄牌區無「${cardName}」`, aIdx);
    const slots = Math.min(max, limit - p.bench.length, cand.length);
    const s = addLog(state, `${label}：從棄牌區選最多 ${slots} 張「${cardName}」放備戰`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Pokemon', minCount: 0, maxCount: slots,
      effectKey: 'bench-from-discard-samename',
      params: { validIids: cand.map(c => c.iid), targetName: cardName, label, allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0
    });
  };
}
regR('bench-from-discard-samename', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '同名回備戰';
  const p = st.players[idx];
  // ⭐v6.634：resolver 自己再驗一次（不信任 payload）：不可被效果放上備戰區的卡（海豚俠ex｜全能靈魂）不收、留在棄牌區
  // ⭐v6.635：也再驗 params.validIids（卡面條件：同名／【水】／【基礎】…）；有宣告才縮限
  const _vi635 = Array.isArray(params?.validIids) ? new Set(params.validIids as string[]) : null;
  const picked = p.discard.filter(c => iids.includes(c.iid) && canEffectPlaceOnBench(pool.get(c.cardId)) && (!_vi635 || _vi635.has(c.iid)));
  if (picked.length === 0) return addLog(st, `${label}：未選擇`, idx);
  // v5.041：bench limit 改 getBenchLimit (5→8)
  // ⭐v6.635：夾 0（備戰已超過上限時 slice(0, 負數) 會變成「取前面幾張」）；放不下任何一張 ⇒ 只寫 log
  const slots = Math.max(0, getOwnBenchLimit(st, idx, pool) - p.bench.length);
  const take = picked.slice(0, slots).map(c => ({ ...c, damage: 0, energyAttached: [], justPlaced: true } as CardInstance));
  if (take.length === 0) return addLog(st, `${label}：備戰區已滿，沒有放置寶可夢`, idx);
  const names = take.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // ⭐v6.635：log 一律列實際卡名（原本把條件描述套進引號 ⇒「放置 2 張「【水】寶可夢」到備戰」）
  let s = addLog(st, `${label}：從棄牌區放置 ${take.length} 張到備戰區（${names}）`, idx);
  return updatePlayer(s, idx, pl => ({
    ...pl,
    bench: [...pl.bench, ...take.map(placedBenchInstance)],
    discard: pl.discard.filter(c => !take.some(t => t.iid === c.iid)),
  }));
});

// ── Helper: snipeAllOppExPost — 對手所有 ex/V 各 N 傷害（不計弱抵與附加效果）
// ⭐v6.346：加上 noWeakness 參數（預設 true＝既有兩張卡的行為完全不變）。
//   卡面差異：重磅驟雨／橄欖石音波 另有「這個招式的傷害不計算弱點・抵抗力」⇒ 整招 flat；
//   超夢ex｜光子彈 只有規則提示括號「[在備戰區不計算弱點・抵抗力。]」⇒ 戰鬥位照算弱抗 ⇒ 傳 false。
function snipeAllOppExPost(dmg: number, filterType: 'ex' | 'ex-or-v', label: string, noWeakness: boolean = true): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    const all = [d.active, ...d.bench].filter((c): c is CardInstance => !!c);
    const targetIids = all.filter(c => {
      const card = pool.get(c.cardId);
      if (!card) return false;
      // ⭐v6.403：'ex' → 卡面「寶可夢【ex】」（重磅驟雨／光子彈）；
      //   'ex-or-v' → 卡面「寶可夢【ex】・【V】」（橄欖石音波）。兩者各自走中央述詞。
      //   ⚠ 原手刻分支漏了 VSTAR（只認 V／VMAX 的卡名結尾）⇒ 阿爾宙斯VSTAR〔F 標〕被漏打。
      //     F 標不在 H/I/J，本修正對標準賽零影響。
      if (filterType === 'ex-or-v') return isRuleBoxExOrV(card);
      return isPokemonExCard(card);
    }).map(c => c.iid);
    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無 ex 寶可夢`, aIdx);
    const s = addLog(state, `${label}：對手 ${targetIids.length} 隻 ex 寶可夢各 ${dmg} 傷害`, aIdx);
    return dealAttackDamageToOppTargets(s, aIdx, targetIids, dmg, pool, label, { noWeakness });
  };
}

// ── Helper: defToolDiscardPre — 攻擊前丟對手戰鬥寶可夢道具卡 ──────────────
function defToolDiscardPre(base: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    // v3.20 多重轉接：丟第 1 張可用的道具（無論在 toolAttached 還是 extraTools）
    const allDefTools = def ? getAllAttachedTools(def) : [];
    if (!def || allDefTools.length === 0) {
      return { state: addLog(state, `${label}：對手戰鬥寶可夢無道具`, aIdx), damage: base };
    }
    const defCardForGuard = pool.get(def.cardId);
    const guard = canApplyEffectToTarget(state, aIdx, def, defCardForGuard, 'attack-effect', pool);
    if (guard.blocked) {
      const dName = pool.get(def.cardId)?.name ?? '?';
      return {
        state: addLog(state, `${label}：${dName}｜${guard.reason}（不丟道具，傷害正常造成）`, aIdx),
        damage: base,
      };
    }
    // v5.779：卡面「將對手戰鬥寶可夢身上附加的『寶可夢道具』卡丟棄」+ §17.46.D 對「多重轉接」附 2 道具的
    //   洛托姆ex 明示「可以全數丟棄」→ 丟『全部』道具(toolAttached + extraTools),非僅第 1 張。
    const discardIids = new Set(allDefTools.map(t => t.iid));
    const toolNames = allDefTools.map(t => pool.get(t.cardId)?.name ?? '?').join('、');
    const defName = pool.get(def.cardId)?.name ?? '?';
    let s = addLog(state, `${label}：丟棄 ${defName} 的道具「${toolNames}」（${allDefTools.length} 張）`, aIdx);
    s = updatePlayer(s, dIdx, pl => {
      if (!pl.active) return pl;
      const newAct = {
        ...pl.active,
        toolAttached: pl.active.toolAttached && discardIids.has(pl.active.toolAttached.iid) ? undefined : pl.active.toolAttached,
        extraTools: pl.active.extraTools ? pl.active.extraTools.filter(x => !discardIids.has(x.iid)) : pl.active.extraTools,
      };
      return { ...pl, active: newAct, discard: [...pl.discard, ...allDefTools] };
    });
    return { state: s, damage: base };
  };
}

// ── Helper: damagedMultiSnipePost — 對手身上有傷害指示物的 N 隻各 D 傷害 ──
function damagedMultiSnipePost(targetCount: number, dmg: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    const all = [d.active, ...d.bench].filter((c): c is CardInstance => !!c);
    const damaged = all.filter(c => c.damage > 0);
    if (damaged.length === 0) return addLog(state, `${label}：對手場上無帶傷寶可夢`, aIdx);
    const realMax = Math.min(targetCount, damaged.length);
    const s = addLog(state, `${label}：選擇對手 ${realMax} 隻「帶傷」寶可夢各 ${dmg} 傷害`, aIdx);
    return withPending(s, {
      type: 'opp-poke-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: realMax,
      effectKey: 'snipe-multi',
      params: { damage: dmg, label, validIids: damaged.map(c => c.iid) },
    });
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// Wave 31 招式登記
// ══════════════════════════════════════════════════════════════════════════════

// ── (A) 抽到 N 張 ──────────────────────────────────────────────────────────
regPre('狙射樹梟|羽毛庫存', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('狙射樹梟|羽毛庫存', drawToHandPost(7, '羽毛庫存'));

// v5.509：抽牌移到 regPre（傷害前）— 氣絕拿獎(自動進手牌)若在抽牌前會少抽1張，故先補滿手牌再結算傷害/氣絕/拿獎。
regPre('霓虹魚|報恩', (state, aIdx, pool, action) => {
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return { state: addLog(state, '報恩：選擇「否」 — 跳過抽牌', aIdx), damage: 20 };
  return { state: drawToHandPost(6, '報恩')(state, aIdx, pool), damage: 20 };
});

// v5.509：抽牌移到 regPre（傷害前）— 氣絕拿獎(自動進手牌)若在抽牌前會少抽1張，故先補滿手牌再結算傷害/氣絕/拿獎。
regPre('幸福蛋ex|報恩', (state, aIdx, pool, action) => {
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return { state: addLog(state, '報恩：選擇「否」 — 跳過抽牌', aIdx), damage: 180 };
  return { state: drawToHandPost(6, '報恩')(state, aIdx, pool), damage: 180 };
});

// ── (B) 牌庫搜 Item / Supporter（需搭配 UI 新 filter） ────────────────────
regPre('海地鼠|挖到寶', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('海地鼠|挖到寶', deckSearchToHandPost(1, 'Item', '挖到寶'));

regPre('海刺龍|援軍', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('海刺龍|援軍', deckSearchToHandPost(3, 'Pokemon', '援軍'));

regPre('超音蝠|引路', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('超音蝠|引路', deckSearchToHandPost(1, 'Supporter', '引路'));

// ── (C) 棄牌區能量附加 ──────────────────────────────────────────────────
regPre('莫魯貝可|撿拾附上', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// 卡面：「從自己的棄牌區選擇最多2張基本能量卡，**以任意方式**附於自己的寶可夢身上。」→ 可選 0
regPost('莫魯貝可|撿拾附上', discardEnergyAttachPost(2, null, '撿拾附上', true));

// ── (D) 單目標 + 多目標 snipe ──────────────────────────────────────────
regPre('月亮伊布|出奇一擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('月亮伊布|出奇一擊', multiSnipePost(1, 50, '出奇一擊', { flat: true })); // v5.784 整招不計弱抗+附加效果

regPre('鐵頭殼ex|雙刃劍', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('鐵頭殼ex|雙刃劍', multiSnipePost(2, 50, '雙刃劍', { flat: true })); // v5.784 整招不計弱抗+附加效果

// 鐵脖頸|自動導向頭擊 — 對手 3 隻有傷害指示物各 50
regPre('鐵脖頸|自動導向頭擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('鐵脖頸|自動導向頭擊', damagedMultiSnipePost(3, 50, '自動導向頭擊'));

// ── (E) 同名群聚（牌庫搜同名） ────────────────────────────────────────
regPre('強顎雞母蟲|群聚', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('強顎雞母蟲|群聚', deckSameNameBenchPost(2, '強顎雞母蟲', '群聚'));

regPre('一家鼠|家族行軍', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('一家鼠|家族行軍', deckSameNameBenchPost(2, '一家鼠', '家族行軍'));

regPre('蟲電寶|並排', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('蟲電寶|並排', deckSameNameBenchPost(3, '蟲電寶', '並排'));

regPre('呱呱泡蛙|群聚', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('呱呱泡蛙|群聚', deckSameNameBenchPost(2, '呱呱泡蛙', '群聚'));

// ── (F) 同名群聚（棄牌區搜同名） ──────────────────────────────────────
regPre('夜巡靈|前往渡魂', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('夜巡靈|前往渡魂', discardSameNameBenchPost(3, '夜巡靈', '前往渡魂'));

// ── (G) 手牌附能（基本能量從手牌） ────────────────────────────────────
regPre('艾姆利多|滿載心田', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// 卡面：「…選擇最多2張『基本【超】能量』卡，**以任意方式**附於自己的寶可夢身上。」→ 可選 0
regPost('艾姆利多|滿載心田', handAttachEnergyPost(2, 'Psychic', '滿載心田', true));

regPre('固拉多|充溢之力', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// 固拉多是 G 標（不在維護範圍）；卡面「選擇1張」＝必選，與吉利蛋同型，維持必選。
regPost('固拉多|充溢之力', handAttachEnergyPost(1, 'Fighting', '充溢之力', false));

regPre('吉利蛋|幸運貼附', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// ⚠ 卡面：「從自己的手牌選擇**1張**基本能量卡，附於自己的寶可夢身上。」——沒有「最多」
//   也沒有「任意數量/以任意方式」→ **必選**。原本 minCount 是 0，只靠「effectKey 不在
//   OPTIONAL 白名單」擋著才沒破功，是脆弱的巧合；v6.125 改由 minCount 正面擋。
regPost('吉利蛋|幸運貼附', handAttachEnergyPost(1, null, '幸運貼附', false));

regPre('阿羅拉 椰蛋樹ex|熱帶狂燒', (state, _aIdx, _pool) => ({ state, damage: 150 }));
// 卡面：「…選擇**任意數量**的基本能量卡，以任意方式附於自己的寶可夢身上。」→ 可選 0
regPost('阿羅拉 椰蛋樹ex|熱帶狂燒', handAttachEnergyPost(99, null, '熱帶狂燒', true));

// ── (H) 對手所有 ex/V snipe ─────────────────────────────────────────
regPre('水伊布ex|重磅驟雨', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('水伊布ex|重磅驟雨', snipeAllOppExPost(60, 'ex', '重磅驟雨'));

regPre('沙漠蜻蜓ex|橄欖石音波', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('沙漠蜻蜓ex|橄欖石音波', snipeAllOppExPost(100, 'ex-or-v', '橄欖石音波'));

// ⭐v6.346 M6a 055/103・134/103 超夢ex｜光子彈 [P,P] dmg=''：
//   「對手的所有「寶可夢【ex】」各受到50點傷害。[在備戰區不計算弱點・抵抗力。]」
//   ⭐⭐⭐ 這是**傷害**（卡面「受到50點傷害」），不是「放置傷害指示物」
//     ⇒ 走 dealAttackDamageToTarget kind='attack-damage'（helper 內），
//       不可以用 applyDamageToAllOpp（那是指示物型的中央出口，不報傷害預估）。
//   ⚠⚠ 與 重磅驟雨／橄欖石音波 的唯一差異：那兩張卡面另有一句「這個招式的傷害不計算
//     弱點・抵抗力」⇒ 整招 flat；光子彈只有「[在備戰區不計算弱點・抵抗力。]」這個**規則提示
//     括號**（備戰本來就不計弱抗）⇒ 對手**戰鬥位**的那隻 ex 仍照算弱點×2／抵抗力
//     ⇒ noWeakness = false。
//   ⚠ 只打「寶可夢【ex】」（filterType='ex'），非 ex 不受影響；對手場上沒有 ex 就整招無目標。
//   ⚠ 卡面沒有傷害（dmg=''）⇒ 不寫 regPre；戰鬥位那一份由本 helper 統一處理，不走 mainline
//     （與 重磅驟雨 同型：目標是否存在取決於「是不是 ex」，mainline 無法表達這個條件）。
regPost('超夢ex|光子彈', snipeAllOppExPost(50, 'ex', '光子彈', false));

// ── (I) 攻擊前丟對手道具 ────────────────────────────────────────────
regPre('金魚王|啄落', defToolDiscardPre(50, '啄落'));
regPre('破破舵輪|破壞船錨', defToolDiscardPre(80, '破壞船錨'));

// ══════════════════════════════════════════════════════════════════════════════
// Session 38ak v1.87 H 標第 32 波 — 棄牌到手牌/備戰 + 手牌附能+heal + 自牌庫找基本能量附自 + 手牌 tool×damage + 先丟附加能量 + 條件進化
//
// 新 Helper:
//   • discardSearchToHandPost(max, filter, label) — 從棄牌區選最多 N 張 X 加手牌（重用 discard-to-hand resolver）
//   • deckEnergyAttachSelfPost(typeFilter, label) — 從牌庫選 1 張基本能量附於自己，重洗
//   • selfActiveHandAttachHealPost(heal, label) — 從手牌選 1 張能量附於自己戰鬥寶可夢 + 回 heal HP
//   • benchHandAttachFullHealPost(typeFilter, label) — 從手牌選 1 張基本能量附於備戰 + 將該寶可夢全回復
//
// 新 regPre：
//   • 灰塵山|丟棄 — 宣告時用 hand-discard 選任意數量的「寶可夢道具」卡，×50 傷害
//   • 切割洛托姆|割除衝刺 — 造傷害前丟對手戰鬥寶可夢的 toolAttached + 所有特殊能量
//   • 賽富豪|富裕強襲 — 若本回合從「索財靈」進化，則 +90
// ══════════════════════════════════════════════════════════════════════════════

// (A) 棄牌區選卡到手牌：Pokemon×2
// v6.345：export 供 M6a 批次5 卡檔復用（皮卡丘｜存起來）。原為 local，行為完全未變。
/** @param optional ⭐v6.771（站長 2026-12-27 判定第 11 題；手冊 D-05、E-33、Q[1017]）卡面「選擇最多 N 張」⇒ true（可以 1 張都不選）；「選擇 1 張」⇒ false。 */
export function discardSearchToHandPost(max: number, filter: string, label: string, optional: boolean): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const cand = p.discard.filter(c => {
      const card = pool.get(c.cardId);
      if (!card) return false;
      if (filter === 'Pokemon') return card.supertype === 'Pokemon';
      if (filter === 'BasicEnergy') return card.supertype === 'Energy' && card.subtype === 'Basic';
      if (filter.startsWith('Energy:')) {
        // v2.121：加 name fallback（基本能量 pokemonType 常為 undefined）
        const t = filter.slice(7);
        if (card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
        if (card.pokemonType === t) return true;
        const zhByType: Record<string, string> = {
          Grass: '草', Fire: '火', Water: '水', Lightning: '雷',
          Psychic: '超', Fighting: '鬥', Darkness: '惡', Metal: '鋼',
          Dragon: '龍', Colorless: '無',
        };
        return card.name.includes(`【${zhByType[t] ?? ''}】`);
      }
      return true;
    });
    if (cand.length === 0) return addLog(state, `${label}：棄牌區沒有可選的卡`, aIdx);
    const realMax = Math.min(max, cand.length);
    const s = addLog(state, `${label}：從棄牌區選最多 ${realMax} 張加手牌`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter, minCount: optional ? 0 : 1, maxCount: realMax,
      effectKey: 'discard-to-hand',
      ...(optional ? { params: { allowSkipZero: true } } : {}),
    });
  };
}

// 鐵斑葉|補全之網 — 從棄牌區選最多 2 張寶可夢卡加手牌
regPre('鐵斑葉|補全之網', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('鐵斑葉|補全之網', discardSearchToHandPost(2, 'Pokemon', '補全之網', true));

// 破破舵輪|救援船錨 — 從棄牌區選最多 2 張寶可夢卡加手牌
regPre('破破舵輪|救援船錨', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('破破舵輪|救援船錨', discardSearchToHandPost(2, 'Pokemon', '救援船錨', true));

// 斯魔茶|上茶 — 從棄牌區選 1 張基本草能量加手牌
regPre('斯魔茶|上茶', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('斯魔茶|上茶', discardSearchToHandPost(1, 'Energy:Grass', '上茶', false));

// (B) 刺龍王ex|王之號召 — 從棄牌區選最多 3 張【水】寶可夢卡放備戰（重用 bench-from-discard-samename resolver，validIids=水寶可夢）
regPre('刺龍王ex|王之號召', (state, _aIdx, _pool) => ({ state, damage: 0 }));
// ⭐ v6.345 收斂：與 暴飛龍ex｜轟鳴呼聲（M6a，最多3張【龍】寶可夢）**逐字同措辭**
//   ⇒ 共用中央 discardPokemonToBenchPost（Rule 38）。log 文字與 pending 形狀完全不變。
regPost('刺龍王ex|王之號召', discardPokemonToBenchPost(3, '王之號召', c => c.pokemonType === 'Water', '【水】寶可夢'));

// (C) 甲賀忍蛙ex|忍之利刃 — v2.222 移除：v2.129 已在 line 10626 重新實裝為
//   「若希望」可選 0~1 張，舊版 deckSearchToHandPost(1) 強制搜 1 張不正確；
//   保留舊登錄會讓後者覆蓋前者，但這段註解化避免將來誤讀。

// 美錄坦|搬運破爛 — 從牌庫選 1 張寶可夢道具卡加手牌並重洗
regPre('美錄坦|搬運破爛', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('美錄坦|搬運破爛', deckSearchToHandPost(1, 'Tool', '搬運破爛'));

// (D) 穿著熊|力量充能 30 — 從牌庫選 1 張基本能量附於自己，並重洗
// v6.069：opts.anyEnergy —— 卡面寫「能量卡」= 任意能量(含特殊)，寫「基本能量卡」才限基本。
//   雷公ex｜雷霆纏身 是前者；既有 caller 都不傳 opts，行為完全不變。
export function deckEnergyAttachSelfPost(
  typeFilter: EnergyType | null,
  label: string,
  // v6.343：opts.max —— 卡面寫「最多 N 張」時的上限（皮卡丘｜充電衝刺＝擲幣正面數）。
  //   預設 1 ＝ 既有呼叫端（穿著熊｜力量充能／雷公ex｜雷霆纏身）行為完全不變。
  opts?: { anyEnergy?: boolean; max?: number },
): AttackPostFn {
  const anyEnergy = opts?.anyEnergy === true;
  const maxPick = opts?.max ?? 1;
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    const cand = p.deck.filter(c => {
      const card = pool.get(c.cardId);
      if (!card || card.supertype !== 'Energy') return false;
      if (!anyEnergy && card.subtype !== 'Basic') return false;
      if (typeFilter && !energyMatchesType(card, typeFilter as EnergyType)) return false; // v5.450：基本能量 pokemonType=null，名稱-aware
      return true;
    });
    if (cand.length === 0) return openDeckViewReshuffle(state, aIdx, label); // v5.496
    const filterStr = typeFilter ? `Energy:${typeFilter}` : (anyEnergy ? 'Energy' : 'BasicEnergy');
    // v6.343：上限為 0（例：充電衝刺 0 次正面）⇒ 不開 picker，但卡面「並且重洗牌庫」照做。
    if (maxPick <= 0) {
      return updatePlayer(addLog(state, `${label}：可附加張數為 0，未附加能量（重洗牌庫）`, aIdx),
        aIdx, p => ({ ...p, deck: shuffle(p.deck) }));
    }
    const realMaxPick = Math.min(maxPick, cand.length);
    const s = addLog(state, `${label}：從牌庫選最多 ${realMaxPick} 張${anyEnergy ? '能量' : '基本能量'}附於自己`, aIdx);
    return withPending(s, {
      type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: filterStr, minCount: 0, maxCount: realMaxPick,
      effectKey: 'deck-energy-attach-self',
      params: { validIids: cand.map(c => c.iid), label },
    });
  };
}
regR('deck-energy-attach-self', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '自牌庫附能';
  const p = st.players[idx];
  if (!p.active) return st;
  const picked = p.deck.filter(c => iids.includes(c.iid));
  if (picked.length === 0) return openDeckViewReshuffle(st, idx, label);  // v5.963 0-pick 重洗(卡面「並且重洗牌庫」)
  const tname = pool.get(p.active.cardId)?.name ?? '?';
  const ename = pool.get(picked[0].cardId)?.name ?? '?';
  // v6.343：maxCount 可能 >1（充電衝刺）⇒ log 要說得出總張數，不能只報第 1 張。
  let s = addLog(st, `${label}：將 ${ename}${picked.length > 1 ? ` 等 ${picked.length} 張` : ''} 附加到 ${tname}（重洗牌庫）`, idx);
  return updatePlayer(s, idx, pl => {
    if (!pl.active) return pl;
    const newDeck = shuffle(pl.deck.filter(c => !iids.includes(c.iid)));
    return {
      ...pl,
      deck: newDeck,
      active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...picked] },
    };
  });
});
regPre('穿著熊|力量充能', (state, _aIdx, _pool) => ({ state, damage: 30 }));
regPost('穿著熊|力量充能', deckEnergyAttachSelfPost(null, '力量充能'));

// (E) 卡比獸|吃飽先 — 從手牌選 1 張能量附於自己 + 回 60 HP
function selfActiveHandAttachHealPost(heal: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    // v5.184：詛咒根擋手牌附能 ⇒ 沒有可附的能量
    const cantAttachActive = p.active.cantAttachEnergyThisTurn === true;
    const cand = cantAttachActive ? [] : p.hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');
    // ⭐v6.771（手冊 E-20）：沒有附上能量 ⇒「然後」的恢復不執行（原本照樣恢復）
    if (cand.length === 0) return thenNotExecuted(state, aIdx, label, cantAttachActive ? '受詛咒根影響，無法附加能量' : '手牌沒有能量卡');
    const s = addLog(state, `${label}：從手牌選 1 張能量附於自己 + 回 ${heal} HP`, aIdx);
    return withPending(s, {
      type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Energy', minCount: 1, maxCount: 1,
      effectKey: 'self-active-hand-attach-heal',
      params: { heal, label, validIids: cand.map(c => c.iid) },
    });
  };
}
regR('self-active-hand-attach-heal', (st, idx, iids, params, pool) => {
  const heal = (params?.heal as number) ?? 0;
  const label = (params?.label as string) ?? '手牌附能+回血';
  const p = st.players[idx];
  if (!p.active) return st;
  const picked = p.hand.filter(c => iids.includes(c.iid));
  if (picked.length === 0) return st;
  const tname = pool.get(p.active.cardId)?.name ?? '?';
  const ename = pool.get(picked[0].cardId)?.name ?? '?';
  // >>> v6549-attach-react-then-heal
  // ⭐v6.549（站長裁定第 10 項）：卡面順序「附於這隻寶可夢 → 然後回復」⇒ 附上去的當下先觸發對手的附能反應（侵蝕詛咒），
  //   再回復（回復量看反應之後的傷害）。侵蝕詛咒放到 HP 0 時由中央 v6549-defer-effect-ko 延到招式處理完才判 ⇒ 回血救得回來（官方 L2198 類推）。
  //   原本「先回血再觸發反應」⇒ 詛咒的指示物留在身上。
  const hostIid = p.active.iid;
  let s = addLog(st, `${label}：${ename} 附於 ${tname}`, idx);
  s = updatePlayer(s, idx, pl => {
    if (!pl.active) return pl;
    return { ...pl, hand: pl.hand.filter(c => !iids.includes(c.iid)),
      active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...picked] } };
  });
  // v5.539：從手牌附能後觸發對手附能被動（侵蝕詛咒 等）
  s = _handAttachReactions(s, idx, hostIid, pool);   // ⭐v6.540 唯一入口（張數沿用原本的 1）
  const a2 = s.players[idx].active;
  if (!a2 || a2.iid !== hostIid) return s;
  const newDmg = Math.max(0, a2.damage - heal);
  const healed = a2.damage - newDmg;
  s = addLog(s, `${label}：${tname} 回 ${healed} HP`, idx);
  return updatePlayer(s, idx, pl => (pl.active && pl.active.iid === hostIid ? { ...pl, active: { ...pl.active, damage: newDmg } } : pl));
  // <<< v6549-attach-react-then-heal
});
regPre('卡比獸|吃飽先', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('卡比獸|吃飽先', selfActiveHandAttachHealPost(60, '吃飽先'));

// (F) 葉伊布|嫩葉之恩 — 從手牌選 1 張基本草能量附於備戰 + 全回復
function benchHandAttachFullHealPost(typeFilter: EnergyType | null, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (p.bench.length === 0) return addLog(state, `${label}：無備戰寶可夢`, aIdx);
    // v5.184：詛咒根擋手牌附能 — filter 可接受能量的備戰
    const validBench = p.bench.filter(c => !c.cantAttachEnergyThisTurn);
    if (validBench.length === 0) return addLog(state, `${label}：備戰寶可夢全數受詛咒根影響，無法附加能量`, aIdx);
    const cand = p.hand.filter(c => {
      const card = pool.get(c.cardId);
      if (!card || card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
      if (typeFilter && !energyMatchesType(card, typeFilter as EnergyType)) return false; // v5.450：基本能量 pokemonType=null，名稱-aware
      return true;
    });
    if (cand.length === 0) return addLog(state, `${label}：手牌無符合的基本能量`, aIdx);
    const filterStr = typeFilter ? `Energy:${typeFilter}` : 'BasicEnergy';
    const s = addLog(state, `${label}：從手牌選 1 張基本能量附於備戰並全部恢復`, aIdx);
    return withPending(s, {
      type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: filterStr, minCount: 1, maxCount: 1,
      effectKey: 'bench-hand-attach-fullheal-pick-energy',
      params: { label, validIids: cand.map(c => c.iid), benchValidIids: validBench.map(c => c.iid) },
    });
  };
}
regR('bench-hand-attach-fullheal-pick-energy', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '附能+全部恢復';
  const p = st.players[idx];
  if (p.bench.length === 0) return st;
  // v5.184：用 benchValidIids（gate 端已過濾詛咒根）；fallback 給舊 caller
  const benchValidIids = (params?.benchValidIids as string[] | undefined) ?? p.bench.map(c => c.iid);
  if (benchValidIids.length === 0) return st;
  if (benchValidIids.length === 1) {
    // 只有 1 隻合法備戰，自動選定
    // v5.747：補傳 pool（原漏第 6 參→ applyBenchAttachFullHeal 末尾 fireOnHandEnergyAttached
    //   收到 undefined pool → pool.get() TypeError 崩。葉伊布|嫩葉之恩 恰 1 隻合法備戰即崩）
    return applyBenchAttachFullHeal(st, idx, iids, benchValidIids[0], label, pool);
  }
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'bench-hand-attach-fullheal-commit',
    params: { energyIids: iids, label, validIids: benchValidIids },
  });
});
regR('bench-hand-attach-fullheal-commit', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '附能+全部恢復';
  const energyIids = (params?.energyIids as string[]) ?? [];
  return applyBenchAttachFullHeal(st, idx, energyIids, iids[0], label, pool);
});
function applyBenchAttachFullHeal(st: GameState, idx: 0 | 1, energyIids: string[], targetIid: string, label: string, pool: Map<string, Card>): GameState {
  const p = st.players[idx];
  const target = p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const energies = p.hand.filter(c => energyIids.includes(c.iid));
  if (energies.length === 0) return st;
  // >>> v6549-bench-attach-react-then-heal
  // ⭐v6.549（站長裁定第 10 項）：卡面「附於備戰寶可夢身上。然後，將附上那張卡的寶可夢的HP全部恢復」
  //   ⇒ 附能 → 對手的附能反應（侵蝕詛咒）→ 然後全回復（同 v6549-attach-react-then-heal）。
  // v6.334：改列出實際能量卡名
  let s = addLog(st, `${label}：將 ${joinCardNames(energies, pool)} 附加到備戰`, idx);
  s = updatePlayer(s, idx, pl => ({
    ...pl,
    hand: pl.hand.filter(c => !energyIids.includes(c.iid)),
    bench: pl.bench.map(c => c.iid === targetIid ? { ...c, energyAttached: [...c.energyAttached, ...energies] } : c),
  }));
  // v5.539：從手牌附能後觸發對手附能被動（侵蝕詛咒 等）
  s = _handAttachReactions(s, idx, targetIid, pool);   // ⭐v6.540 唯一入口（張數沿用原本的 1）
  const t2 = s.players[idx].bench.find(c => c.iid === targetIid);
  if (!t2) return s;
  s = addLog(s, `${label}：全部恢復（恢復 ${t2.damage} HP）`, idx);
  return updatePlayer(s, idx, pl => ({ ...pl, bench: pl.bench.map(c => c.iid === targetIid ? { ...c, damage: 0 } : c) }));
  // <<< v6549-bench-attach-react-then-heal
}
regPre('葉伊布|嫩葉之恩', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('葉伊布|嫩葉之恩', benchHandAttachFullHealPost('Grass', '嫩葉之恩'));

// (G) 灰塵山|丟棄 — 手牌丟任意數量「寶可夢道具」×50 傷害
// v2.254：完整實裝 — 借殼 ATTACK_PRE_DISCARD_CHOICE + 新 scope 'hand-tool'，
//   UI 彈出 modal 讓玩家自選要丟哪些道具（與 火箭羽毛 'hand-rocket-supporter' 同 pattern）。
//   舊版自動全丟玩家無選擇權；現玩家可選 0~N 張。
ATTACK_PRE_DISCARD_CHOICE.set('灰塵山|丟棄', {
  min: 0,
  max: null,           // 不限上限
  scope: 'hand-tool',
  baseDamage: 0,
  damagePerEnergy: 50, // 每張 +50（damagePerCard 語意，scope=hand-* 時通用）
});
regPre('灰塵山|丟棄', (state, aIdx, pool, action) => {
  const p = state.players[aIdx];
  const chosenIids = action?.discardedEnergyIids;
  let idxs: number[];
  if (chosenIids && chosenIids.length > 0) {
    // 玩家明確指定：用這幾張
    const idSet = new Set(chosenIids);
    idxs = [];
    p.hand.forEach((c, i) => {
      if (idSet.has(c.iid)) {
        const card = pool.get(c.cardId);
        if (card?.supertype === 'Trainer' && card.subtype === 'PokemonTool') {
          idxs.push(i);
        }
      }
    });
  } else {
    // AI / 未開 modal fallback：自動全丟（最大化攻擊）
    idxs = [];
    p.hand.forEach((c, i) => {
      const card = pool.get(c.cardId);
      if (card?.supertype === 'Trainer' && card.subtype === 'PokemonTool') {
        idxs.push(i);
      }
    });
  }
  if (idxs.length === 0) {
    return { state: addLog(state, '丟棄：未丟棄任何道具 → 0 傷害', aIdx), damage: 0 };
  }
  const damage = idxs.length * 50;
  const discarded = idxs.map(i => p.hand[i]);
  const discardNames = discarded.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  let s = addLog(state, `丟棄：丟 ${discarded.length} 張道具（${discardNames}），造成 ${damage} 傷害`, aIdx);
  s = updatePlayer(s, aIdx, pl => ({
    ...pl,
    hand: pl.hand.filter((_, i) => !idxs.includes(i)),
    discard: [...pl.discard, ...discarded],
  }));
  return { state: s, damage };
});

// (H) 切割洛托姆|割除衝刺 30 — 造成傷害前丟對手戰鬥寶可夢 toolAttached + 所有特殊能量
regPre('切割洛托姆|割除衝刺', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = state.players[dIdx].active;
  if (!def) return { state, damage: 30 };
  const dname = pool.get(def.cardId)?.name ?? '?';
  // v5.810：丟對手道具/能量是招式效果 → 化隱/純樸等免疫者不被丟(傷害正常造成)。
  {
    const _g = canApplyEffectToTarget(state, aIdx, def, pool.get(def.cardId), 'attack-effect', pool);
    if (_g.blocked) return { state: addLog(state, `割除衝刺：${dname}｜${_g.reason}（不丟道具/能量）`, aIdx), damage: 30 };
  }
  let s = state;
  const newDiscards: CardInstance[] = [];
  // 丟 tool
  let newActive = { ...def };
  // v3.20 多重轉接：割除衝刺把對手 active 所有道具丟棄
  const _glrAllTools = getAllAttachedTools(def);
  if (_glrAllTools.length > 0) {
    const tname = pool.get(_glrAllTools[0].cardId)?.name ?? '?'; void tname;
    for (const t of _glrAllTools) newDiscards.push(t);
    newActive = { ...newActive, toolAttached: undefined, extraTools: [] };
    s = addLog(s, `割除衝刺：丟棄 ${dname} 的道具 ${tname}`, aIdx);
  }
  // 丟所有特殊能量
  const keepEnergies: CardInstance[] = [];
  const specialEnergies: CardInstance[] = [];
  for (const e of def.energyAttached) {
    const card = pool.get(e.cardId);
    if (card?.supertype === 'Energy' && card.subtype !== 'Basic') specialEnergies.push(e);
    else keepEnergies.push(e);
  }
  if (specialEnergies.length > 0) {
    newDiscards.push(...specialEnergies);
    newActive = { ...newActive, energyAttached: keepEnergies };
    const enames = specialEnergies.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
    s = addLog(s, `割除衝刺：丟棄 ${dname} 的特殊能量 ${specialEnergies.length} 張（${enames}）`, aIdx);
  }
  if (newDiscards.length === 0) return { state: s, damage: 30 };
  const players = [...s.players] as [PlayerState, PlayerState];
  players[dIdx] = {
    ...players[dIdx],
    active: newActive,
    discard: [...players[dIdx].discard, ...newDiscards],
  };
  s = { ...s, players };
  return { state: s, damage: 30 };
});

// (I) 賽富豪|富裕強襲 30+ — 若本回合從「索財靈」進化，則 +90
regPre('賽富豪|富裕強襲', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (!p.active) return { state, damage: 30 };
  const evolved = p.active.evolvedThisTurn;
  const stack = p.active.evolvedFromStack ?? [];
  const fromName = stack.length > 0 ? pool.get(stack[stack.length - 1].cardId)?.name : undefined;
  if (evolved && fromName === '索財靈') {
    return { state: addLog(state, '富裕強襲：本回合從「索財靈」進化 → +90', aIdx), damage: 120 };
  }
  return { state, damage: 30 };
});

// ══════════════════════════════════════════════════════════════════════════════
// Wave 33 — 引擎擴充：skipWeakRes / skipDefEffects 旗標
//
// 本波新增招式旗標（AttackPreFn 回傳 skipWeakRes / skipDefEffects）：
//
//   skipWeakRes    — 傷害不計算弱點與抵抗力（引擎 v2.260 已實作抵抗力計算；此旗標同時跳過兩者）
//   skipDefEffects — 傷害不計算對手戰鬥寶可夢身上的「附加效果」：
//                    被動減傷特性、特定屬性防禦道具、下次被攻擊 -N、條件式完全免疫
//
// 實作對照：engine.ts 傷害管線
//   if (!skipWeakRes)    → 套用弱點 ×2
//   if (!skipDefEffects) → 套用 PASSIVE_DAMAGE_REDUCE / TOOL_DEFENSE_REDUCE_BY_TYPE /
//                          PASSIVE_IMMUNITY / damageReduceNextHit
//
// 注意：並非實卡所有「附加效果」文字都等同於引擎全部防禦機制；此處採取保守實作，
// 將所有 defender-side 的減傷/免疫機制一起納入 skipDefEffects 範圍（符合大多數實戰情境）。
// ══════════════════════════════════════════════════════════════════════════════

/** 固定傷害 + 跳過弱點/抵抗力。 */
function skipWeakResPre(baseDmg: number, _label: string): AttackPreFn {
  return (state, _aIdx, _pool) => ({ state, damage: baseDmg, skipWeakRes: true });
}

/** 固定傷害 + 跳過對手戰鬥寶可夢身上附加效果。 */
export function skipDefEffectsPre(baseDmg: number, _label: string): AttackPreFn {
  return (state, _aIdx, _pool) => ({ state, damage: baseDmg, skipDefEffects: true });
}

/** 固定傷害 + 同時跳過弱點/抵抗力與身上附加效果。 */
function skipBothPre(baseDmg: number, _label: string): AttackPreFn {
  return (state, _aIdx, _pool) => ({ state, damage: baseDmg, skipWeakRes: true, skipDefEffects: true });
}

/** v4.495 固定傷害 + 只跳過抵抗力（不影響弱點計算）。卡面「這個招式的傷害不計算抵抗力。」 */
function skipResistancePre(baseDmg: number, _label: string): AttackPreFn {
  return (state, _aIdx, _pool) => ({ state, damage: baseDmg, skipResistance: true });
}

/** v4.495 固定傷害 + 只跳過弱點（不影響抵抗力計算）。卡面「這個招式的傷害不計算弱點。」 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function skipWeaknessPre(baseDmg: number, _label: string): AttackPreFn {
  return (state, _aIdx, _pool) => ({ state, damage: baseDmg, skipWeakness: true });
}

// ── Wave 33 招式登記 ───────────────────────────────────────────────────────
// 恰雷姆ex｜瑜伽踢 — 190，傷害不計算弱點・抵抗力
regPre('恰雷姆ex|瑜伽踢', skipWeakResPre(190, '瑜伽踢'));

// 厄鬼椪 礎石面具ex｜打爆 — 140，不計算弱點・抵抗力與對手戰鬥寶可夢身上的附加效果
regPre('厄鬼椪 礎石面具ex|打爆', skipBothPre(140, '打爆'));

// 安瓢蟲｜高速星星 — 70，不計算弱點・抵抗力與對手戰鬥寶可夢身上的附加效果
regPre('安瓢蟲|高速星星', skipBothPre(70, '高速星星'));
// ⭐v6.346 M6a 081/103・132/103 基拉祈ex｜高速星星 [C,C,C] 150 —— 與 安瓢蟲｜高速星星 卡面逐字相同：
//   「這個招式的傷害不計算弱點・抵抗力與對手的戰鬥寶可夢身上的附加效果。」
//   ⇒ skipWeakRes ＋ skipDefEffects 兩個旗標 ＝ 既有的 skipBothPre（照同型卡寫法，不自創）。
//   ⚠ 「flat/skipDefEffects 會 bypass 全免疫」是**已知的既有坑**
//     （長期記憶 reference-flat-skipdefeffects-immunity-bypass），本版維持既有行為不另作處理。
//   ⚠ 用 regPre 寫死 150 已跑過同名印刷碰撞檢查（__m6a/collide_w6.mjs）：全卡庫 2 個印刷都是 150。
regPre('基拉祈ex|高速星星', skipBothPre(150, '高速星星'));

// 輕身鱈｜音波刀鋒 — 110，不計算對手戰鬥寶可夢身上的附加效果
regPre('輕身鱈|音波刀鋒', skipDefEffectsPre(110, '音波刀鋒'));

// 米立龍ex｜突襲水泵 — 100，不計算對手戰鬥寶可夢身上的附加效果
regPre('米立龍ex|突襲水泵', skipDefEffectsPre(100, '突襲水泵'));

// 頓甲｜打垮 — 40，不計算對手戰鬥寶可夢身上的附加效果
regPre('頓甲|打垮', skipDefEffectsPre(40, '打垮'));

// 堅盾劍怪｜堅硬猛擊 — 120，不計算對手戰鬥寶可夢身上的附加效果
regPre('堅盾劍怪|堅硬猛擊', skipDefEffectsPre(120, '堅硬猛擊'));

// 晶光芽｜岩石投擲 — 10，不計算抵抗力（v4.495 改 skipResistancePre — 弱點仍套用）
regPre('晶光芽|岩石投擲', skipResistancePre(10, '岩石投擲'));

// 土地雲｜粗暴橫掃 — 130，不計算抵抗力（v4.495 改 skipResistancePre — 弱點仍套用）
regPre('土地雲|粗暴橫掃', skipResistancePre(130, '粗暴橫掃'));

// 鐵頭殼ex｜雙刃劍 — 已於 Wave 31 以 multiSnipePost 實作；snipe-multi 本身即繞過弱點/附加效果，
// Session 33 不需額外旗標改寫。保留此註記以避免未來重複登記。

// ══════════════════════════════════════════════════════════════════════════════
// Wave 34 — 引擎擴充：CardInstance.movedToActiveThisTurn 旗標
//
// 新增旗標：`movedToActiveThisTurn`（在 RETREAT 與 SEND_NEW_ACTIVE 時設，
// 於擁有者下回合 END_TURN 時 clearTurnFlags 一併清除）。
// 作用：招式效果「在這個回合，若從備戰區將這隻寶可夢放置於戰鬥場，則增加 N 點傷害」。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * base + bonus（若本回合剛從備戰區被放到戰鬥場）。
 * 條件以 attacker.active.movedToActiveThisTurn 判斷。
 */
function movedToActivePre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const att = state.players[aIdx].active;
    if (att?.movedToActiveThisTurn) {
      return {
        state: addLog(state, `${label}：本回合從備戰區放置戰鬥場 → +${bonus}`, aIdx),
        damage: base + bonus,
      };
    }
    return { state, damage: base };
  };
}

// ── Wave 34 招式登記（4 張） ───────────────────────────────────────────────
// 普隆隆姆ex｜暴衝閃光 — 20+120 = 140
regPre('普隆隆姆ex|暴衝閃光', movedToActivePre(20, 120, '暴衝閃光'));

// 超級長耳兔ex｜疾風直撞 — 60+170 = 230
regPre('超級長耳兔ex|疾風直撞', movedToActivePre(60, 170, '疾風直撞'));

// 烈空坐｜進擊破壞 — 20+90 = 110
regPre('烈空坐|進擊破壞', movedToActivePre(20, 90, '進擊破壞'));

// 凱路迪歐ex｜疾風直撞 — 30+90 = 120
regPre('凱路迪歐ex|疾風直撞', movedToActivePre(30, 90, '疾風直撞'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 35 — 自身回手牌 / 回牌庫 類招式
//
// 對 active 自身結算完傷害後，將 active（含附加能量 / 道具 / evolvedFromStack）
// 一併送回手牌或牌庫，active 設為 null → 引擎會自動觸發 pending SEND_NEW_ACTIVE。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * 自身回手牌：active + 所有附加卡全部放回手牌，active=null。
 * 使用時機：post（傷害已結算）。
 */
export function selfReturnToHandPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    // v5.985 美納斯｜平穩境地(官方Q&A)：被回手的是「自己」場上的寶可夢與附加卡 → 對手側有平穩境地則擋。
    if (_calmGroundBlocks(state, aIdx, _pool)) {
      return addLog(state, `${label}：對手場上有【平穩境地】，無法放回手牌`, aIdx);
    }
    const inst = p.active;
    const returning: CardInstance[] = [
      // 把進化棧底重設為未進化版本（保留最底層 card），其實不必拆棧 —
      // 整疊連附加一起送回手牌即可，但 evolvedFromStack 裡每張都是獨立的 CardInstance，
      // 逐一加入手牌才符合「附加的卡」語義。
      // 主體（含目前 cardId 與 iid）
      // v5.705：主體與附加卡全部裸化成乾淨卡牌（中央白名單，取代手動黑名單避免漏清旗標）
      toBareCard(inst),
      ...inst.energyAttached.map(toBareCard),
      ...getAllAttachedTools(inst).map(toBareCard),
      ...(inst.evolvedFromStack ?? []).map(toBareCard),
    ];
    const players = [...state.players] as [PlayerState, PlayerState];
    players[aIdx] = {
      ...p,
      active: null,
      hand: [...p.hand, ...returning],
    };
    return addLog({ ...state, players }, `${label}：將自身（含附加）全部放回手牌`, aIdx);
  };
}

/**
 * 自身回牌庫（重洗）：active + 所有附加卡放回牌庫並 shuffle，active=null。
 */
// v6.344：export 供 M6a 批次4（飄飄球｜飄舞）復用（原為 local，行為完全未變）
export function selfReturnToDeckPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    const inst = p.active;
    const returning: CardInstance[] = bareCardsForReturn(inst); // v5.781 中央收斂
    const players = [...state.players] as [PlayerState, PlayerState];
    players[aIdx] = {
      ...p,
      active: null,
      deck: shuffle([...p.deck, ...returning]),
    };
    return addLog({ ...state, players }, `${label}：將自身（含附加）全部放回自己牌庫並重洗`, aIdx);
  };
}

/**
 * 自身回牌庫 + 從牌庫任意選最多 N 張加入手牌。
 * 做法：先把 active 送回牌庫（不洗）→ 觸發 pending deck-search（filter=Any, max=N）→
 * resolver 處理抽完後 shuffle 牌庫。
 */
function selfReturnToDeckThenSearchPost(maxSearch: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    const inst = p.active;
    const returning: CardInstance[] = bareCardsForReturn(inst); // v5.781 中央收斂
    const players = [...state.players] as [PlayerState, PlayerState];
    players[aIdx] = {
      ...p,
      active: null,
      // 先「放」回牌庫（不 shuffle）— resolver 做 search → 取到手牌後 shuffle
      deck: [...p.deck, ...returning],
    };
    const afterReturn = addLog({ ...state, players }, `${label}：將自身（含附加）全部放回自己牌庫`, aIdx);
    // deck-search 預設 filter=Any（maxCount 張數上限，由玩家自選）
    return withPending(afterReturn, {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
            // ⭐ v6.126 官方裁定（PTCG_RULES.md L1454 親送無人機／L1708 仙后／L2333 君主蛇ex｜青草命令／
      //   L1373 呆呆王ex｜才智頭擊）：從牌庫「**任意選擇**」（無類別限定）**不可以 1 張都不選**，
      //   必須選 1 張以上 —— 因為牌庫非空就一定找得到「任意 1 張」，不適用官方 fail-to-find。
      //   ⚠ 卡面就算寫「若希望」也一樣（君主蛇ex 就是「若希望，任意選擇最多3張」卻被裁定必選）。
      //   ⚠ 對照：**帶條件**的搜尋（找寶可夢卡／能量卡…）仍可宣告「找不到」而選 0。
      minCount: Math.min(1, maxSearch), maxCount: maxSearch,
      effectKey: 'search-to-hand-reshuffle',
      filter: 'Any',
      // v6.097：白蓬蓬｜微風之禮 卡面「…從牌庫任意選擇最多3張卡加入手牌。並且重洗牌庫。」
      //   **沒有**「在給對手看過後」→ 卡名不可對外公開。
      params: { label, privateReveal: true },
    });
  };
}

/**
 * 備戰寶可夢回牌庫：玩家選 1 隻自己備戰寶可夢，連同附加一起回牌庫並重洗。
 * 使用既有 bench-choose pending + 新 resolver `self-bench-return-to-deck`。
 */
function selfBenchReturnToDeckPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    if (p.bench.length === 0) return addLog(state, `${label}：沒有備戰寶可夢`, aIdx);
    const s = addLog(state, `${label}：選擇 1 隻備戰寶可夢回到牌庫`, aIdx);
    return withPending(s, {
      type: 'bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'self-bench-return-to-deck',
      params: { label },
    });
  };
}

regR('self-bench-return-to-deck', (st, actorIdx, selectedIids, params, _pool) => {
  const label = (params?.label as string) ?? '回家鐘聲';
  const iid = selectedIids[0];
  const p = st.players[actorIdx];
  const picked = p.bench.find(c => c.iid === iid);
  if (!picked) return st;
  const returning: CardInstance[] = bareCardsForReturn(picked); // v5.781 中央收斂
  const players = [...st.players] as [PlayerState, PlayerState];
  players[actorIdx] = {
    ...p,
    bench: p.bench.filter(c => c.iid !== iid),
    deck: shuffle([...p.deck, ...returning]),
  };
  return addLog({ ...st, players }, `${label}：備戰寶可夢連附加放回牌庫並重洗`, actorIdx);
});

// ── Wave 35 招式登記 ──────────────────────────────────────────────────────

// 喵喵ex｜夾尾巴逃跑 — 60 + 自身回手牌
regPre('喵喵ex|夾尾巴逃跑', (state, _a, _p) => ({ state, damage: 60 }));
regPost('喵喵ex|夾尾巴逃跑', selfReturnToHandPost('夾尾巴逃跑'));

// 賽富豪｜賽富迴旋 — 100 + 「若希望」自身回牌庫
//   v2.220：升級為 modal-choice — 玩家在 POST 階段選「回 / 不回」
regPre('賽富豪|賽富迴旋', (state, _a, _p) => ({ state, damage: 100 }));
regPost('賽富豪|賽富迴旋', (state, aIdx, pool, action) => {
  // v5.063：若希望 binary-yes-no guard
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return addLog(state, '賽富迴旋：選擇「否」 — 不回牌庫', aIdx);
  const _cb: AttackPostFn = (state, aIdx, _pool) => {
  const p = state.players[aIdx];
  if (!p.active) return state;
  const s = addLog(state, '賽富迴旋：選擇是否將自身（含附加）放回牌庫並重洗', aIdx);
  return withPending(s, {
    type: 'modal-choice',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'sigorhof-back-choice',
    params: {
      label: '賽富迴旋',
      options: [
        { id: 'return', text: '①將自身與附加的卡全部放回牌庫並重洗' },
        { id: 'skip', text: '②不返回（留在戰鬥場）' },
      ],
    },
  });
};
  return _cb(state, aIdx, pool);
});
regR('sigorhof-back-choice', (state, aIdx, iids, _params, pool) => {
  if (iids[0] === 'return') {
    return selfReturnToDeckPost('賽富迴旋')(state, aIdx, pool);
  }
  return addLog(state, '賽富迴旋：選擇留在戰鬥場（不返回）', aIdx);
});

// 蚊香泳士｜跳躍衝天 — 卡面：「若希望，增加 120 點傷害。這個情況下，將這隻寶可夢與附加的卡，全部放回自己的牌庫並重洗。」
// v2.255：完整實裝 — 借殼 ATTACK_PRE_DISCARD_CHOICE 加新 scope 'binary-yes-no'，
//   UI 彈出 yes/no overlay 讓玩家決定是否 +120 + 自身回牌庫。
//   - 選「否」 → 120 傷害，自身留場
//   - 選「是」 → 240 傷害 + 自身回牌庫
//   AI fallback：未指定 → 預設選「是」（最大化攻擊）。
ATTACK_PRE_DISCARD_CHOICE.set('蚊香泳士|跳躍衝天', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 120, damagePerEnergy: 0,  // damagePerEnergy 不適用 binary，僅 placeholder
  choicePrompt: '是否將這隻寶可夢與附加的卡放回牌庫並重洗，增加 120 點傷害？',
  choiceYesLabel: '是（+120 + 回牌庫）',
  choiceNoLabel: '否（留在戰鬥場）',
});
regPre('蚊香泳士|跳躍衝天', (state, aIdx, _pool, action) => {
  const chosenIids = action?.discardedEnergyIids;
  // length>=1 = yes（玩家選了 +120），length=0 = no
  // AI fallback（chosenIids === undefined）→ 預設 yes 最大化攻擊
  const choseYes = chosenIids === undefined ? true : chosenIids.length >= 1;
  if (!choseYes) {
    return { state: addLog(state, '跳躍衝天：選擇「否」 → 120 傷害（自身留場）', aIdx), damage: 120 };
  }
  return { state: addLog(state, '跳躍衝天：選擇「是」 → 240 傷害（自身將回牌庫）', aIdx), damage: 240 };
});
regPost('蚊香泳士|跳躍衝天', (state, aIdx, pool, action) => {
  // POST 階段也需要看 action 決定是否回牌庫（與 PRE 同步）
  const chosenIids = action?.discardedEnergyIids;
  const choseYes = chosenIids === undefined ? true : chosenIids.length >= 1;
  if (!choseYes) return state;  // 選否 → 不回牌庫
  return selfReturnToDeckPost('跳躍衝天')(state, aIdx, pool);
});

// 白蓬蓬｜微風之禮 — 0 傷 + 自身回牌庫 + 從牌庫任選最多 3 張加手牌
regPre('白蓬蓬|微風之禮', (state, _a, _p) => ({ state, damage: 0 }));
regPost('白蓬蓬|微風之禮', selfReturnToDeckThenSearchPost(3, '微風之禮'));

// 風鈴鈴｜回家鐘聲 — 0 傷 + 備戰選 1 隻連附加回牌庫
regPre('風鈴鈴|回家鐘聲', (state, _a, _p) => ({ state, damage: 0 }));
regPost('風鈴鈴|回家鐘聲', selfBenchReturnToDeckPost('回家鐘聲'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 36 — 引擎擴充：player-level noAttacksNextTurn + 跨回合加傷
//
// 引擎新增：
//   - PlayerState.noAttacksNextTurn / noAttacksThisTurn（玩家級，涵蓋新上場寶可夢）
//   - CardInstance.takeExtraDamageNextTurn / takeExtraDamageThisTurn（跨回合目標 +N 受傷）
//
// 搭配的 END_TURN 變化：
//   - 於 aIdx（結束方）promote takeExtraDamageNextTurn → ThisTurn
//   - 於 dIdx（下個行動方）promote noAttacksNextTurn → ThisTurn
//   - 於 dIdx 清除 takeExtraDamageThisTurn、aIdx 清除 noAttacksThisTurn
// ══════════════════════════════════════════════════════════════════════════════

/**
 * ATTACK_POST：對自己（攻擊方）設 noAttacksNextTurn = true。
 * 使用時機：打爆類 AoE 代價招式（雷電在地）。
 */
function playerNoAttacksNextPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const players = [...state.players] as [PlayerState, PlayerState];
    players[aIdx] = { ...players[aIdx], noAttacksNextTurn: true };
    return addLog({ ...state, players },
      `${label}：自己下個回合所有寶可夢將無法使用招式（含新上場的）`, aIdx);
  };
}

/**
 * ATTACK_POST：對對手戰鬥場設 takeExtraDamageNextTurn = N。
 * 若對手此攻擊被擊倒（active 已 null），旗標自然失效。
 */
function oppTargetTakeExtraNextPost(bonus: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    // v2.91 招式效果免疫檢查
    const defCard = pool.get(d.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, d.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state,
        `${label}：${defCard?.name ?? '?'}｜${guard.reason}（不施加「下回合受招式 +${bonus}」）`, aIdx);
    }
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = {
      ...d,
      active: { ...d.active, takeExtraDamageNextTurn: (d.active.takeExtraDamageNextTurn ?? 0) + bonus },
    };
    const nm = players[dIdx].active ? (state.players[dIdx].active ? '對手戰鬥寶可夢' : '?') : '?';
    return addLog({ ...state, players }, `${label}：${nm}下個自己回合受到招式傷害 +${bonus}`, aIdx);
  };
}

// ── Wave 36 招式登記（2 張） ───────────────────────────────────────────────

// 電擊魔獸｜雷電在地 — 220，自己下個回合所有寶可夢皆無法使用招式
regPre('電擊魔獸|雷電在地', (state, _a, _p) => ({ state, damage: 220 }));
regPost('電擊魔獸|雷電在地', playerNoAttacksNextPost('雷電在地'));

// 超音波幼蟲｜刺耳聲 — 0 傷，對手戰鬥寶可夢下個自己（攻擊方）回合受招式 +50
regPre('超音波幼蟲|刺耳聲', (state, _a, _p) => ({ state, damage: 0 }));
regPost('超音波幼蟲|刺耳聲', oppTargetTakeExtraNextPost(50, '刺耳聲'));
// ⭐v6.346 M6a 089/103 心鱗寶｜刺耳聲 [C] dmg='' —— 與 超音波幼蟲｜刺耳聲 卡面逐字相同（只差數值）：
//   「在下個自己的回合，受到這個招式的寶可夢受到招式的傷害「+30」點。」
//   ⚠⚠ 主詞：「受到這個招式的寶可夢**受到**招式的傷害 +30」＝ **易傷 debuff**（打在對手身上），
//     ・不是 defNextAtkReducePost（那是對手**使用**招式的傷害 -N，本批 尼多蘭｜叫聲）
//     ・不是 selfDmgReducePost（那是**自己**受到的傷害 -N，本批 凝固／盾牌壓制）
//     長期記憶 reference-defnextatk-vs-self-reduce-subject-v5997 專記這個坑。
//   ⚠ 施加在對手身上 ⇒ helper 內已含 canApplyAttackEffectToTarget 免疫閘。
//   ⚠ 心鱗寶｜刺耳聲 卡面沒有傷害（dmg=''）⇒ 不寫 regPre（超音波幼蟲那張的 regPre damage:0 是舊寫法）。
regPost('心鱗寶|刺耳聲', oppTargetTakeExtraNextPost(30, '刺耳聲'));

// v2.464 泥巴魚|飛撲圈套 — 30；
//   下個對手回合：受到此招的寶可夢無法撤退
//   下個自己回合：受到此招的寶可夢受到招式傷害 +100
//   若對手用「寶可夢交替」等換場到備戰 → 兩個旗標都會被 clearActiveEffects 清掉
//   （cantRetreatNextTurn / takeExtraDamageNextTurn / takeExtraDamageThisTurn 均在 clearActiveEffects 列表內）
regPre('泥巴魚|飛撲圈套', (state, _a, _p) => ({ state, damage: 30 }));
regPost('泥巴魚|飛撲圈套', (state, aIdx, pool, action) => {
  let s = defCantRetreatNextPost()(state, aIdx, pool, action);
  s = oppTargetTakeExtraNextPost(100, '飛撲圈套')(s, aIdx, pool, action);
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// v2.48 仙子伊布ex 兩招（H 標 Stage1 Psychic）
// ══════════════════════════════════════════════════════════════════════════════
// 1) 魔法魅惑 [PCC] 160 — 「下個對手回合，受到這個招式的寶可夢使用招式的傷害 -100」
//    v5.997：修正 v5.727 誤讀。卡面主詞「受到這個招式的寶可夢」= 被此招打到的【對手】寶可夢
//    (受到=承受;若指自身會寫「這隻寶可夢受到」如龍捲雲暴風障壁/盔甲鳥鋼翼)，其【下回合使用招式的
//    輸出傷害】-100。與黑魯加大聲咆哮/嘎啦嘎啦叫聲/超級火炎獅ex吠等同句式(全走 defNextAtkReducePost)。
//    v5.727 把 defNextAtkReducePost 誤當自身防護改成 selfDmgReducePost=blanket 減自己受傷、且綁在
//    仙子伊布自身→被打的對手昏厥換同名替身後仍套用(玩家實測 bug)。故 regPost 改回同族正確的
//    defNextAtkReducePost(100)(對手免疫招式效果時不施加=正確;削弱對手對所有目標傷害=符合卡面未限目標)。
//    振翼髮|月亮之力(-30)同一誤讀,一併收斂。regPre 基礎傷害 160 不變。
regPre('仙子伊布ex|魔法魅惑', (s, _a, _p) => ({ state: s, damage: 160 }));

// 2) 天仙石 [WLP] 0 — 選 0~2 隻對手備戰，連附加卡放回對手牌庫並重洗
//    Gate：「在上個自己的回合，若自己的寶可夢使出了天仙石，則無法使用」
//    用既有 blockedAttackNamesNextTurn 機制（per-attacker，跟「烈火爆進」同 pattern）：
//    使用後在這隻寶可夢上鎖「天仙石」一回合，下回合若仍是同隻 active 就無法再用。
//    註：卡面是「自己的寶可夢」(player level)，但實務切換 active 仙子伊布ex 需 retreat
//    + 重建能量 (3 cost)，per-attacker gate 已涵蓋 95% 場景；保持實作簡潔。
regPre('仙子伊布ex|天仙石', (s, _a, _p) => ({ state: s, damage: 0 }));
regPost('仙子伊布ex|天仙石', (state, aIdx, _pool) => {
  // v5.967 冷卻改玩家層級：由 engine 招式禁用 gate 掃中央 attackUsedLastSelfTurn 判定
  //   (attackUsedThisTurn 已於招式結算自動蓋章)。不再鎖 attacker instance(會被撤退/換位/第二張同名卡繞過)。
  let s = state;
  const oppIdx = (1 - aIdx) as 0 | 1;
  const oppBench = s.players[oppIdx].bench;
  if (oppBench.length === 0) {
    return addLog(s, '天仙石：對手備戰區無寶可夢，效果無作用', aIdx);
  }
  const { minCount, maxCount } = mandatoryTargetCount(2, oppBench.length); // ⭐v6.305 中央：強制選滿
  s = addLog(s, `天仙石：選 ${maxCount} 隻對手備戰寶可夢，連同附加卡放回對手牌庫並重洗`, aIdx);
  return withPending(s, {
    type: 'opp-bench-choose',
    actorIdx: aIdx, sourcePlayerIdx: oppIdx,
    // v2.991：卡面寫「選 2 隻」是強制；對手備戰<2 時取全部
    minCount, maxCount,
    effectKey: 'sylveon-skystone-bounce',
  });
});

regR('sylveon-skystone-bounce', (state, aIdx, iids, _params, pool) => {
  const oppIdx = (1 - aIdx) as 0 | 1;
  if (iids.length === 0) {
    return addLog(state, '天仙石：未選擇備戰寶可夢', aIdx);
  }
  const set = new Set(iids);
  const opp = state.players[oppIdx];
  // v5.809：bounce 是招式效果 → 化隱等免疫者不被放回(逐 target 過濾)。
  const bouncing = opp.bench.filter(b => set.has(b.iid) && !oppPokemonImmuneToAttackEffect(state, aIdx, b.iid, pool).blocked);
  // 把每隻 bench pokemon + 它的 energyAttached + toolAttached + evolvedFromStack 全部清回 deck
  // 寶可夢本體要清掉所有臨時狀態（damage / status / 各種旗標）— 比照「自己備戰回牌庫」 pattern
  const returning: CardInstance[] = [];
  for (const b of bouncing) {
    returning.push({
      ...b,
      damage: 0,
      energyAttached: [],
      toolAttached: undefined, extraTools: [],
      status: undefined,
      secondaryStatus: undefined,
      tertiaryStatus: undefined,
      evolvedFromStack: undefined,
      evolvedThisTurn: undefined,
      justPlaced: undefined,
      playedFromHand: undefined,
      movedToActiveThisTurn: undefined,
      damageBonusThisTurn: undefined,
      damageReduceNextHit: undefined,
      abilityUsedThisTurn: undefined,
      cantAttackThisTurn: undefined,
      cantAttackPending: undefined,
      cantRetreatNextTurn: undefined,
      cantRetreatPendingSelf: undefined,
      damageBonusPending: undefined,
      damageBonusThisTurnAttackName: undefined,   // ⭐v6.414 配對清除
      damageBonusPendingAttackName: undefined,
      damageOverrideThisTurn: undefined,
      damageOverridePending: undefined,
      damageOverrideThisTurnAttackName: undefined,
      damageOverridePendingAttackName: undefined,
      takeExtraDamageThisTurn: undefined,
      takeExtraDamageNextTurn: undefined,
      blockedAttackNamesNextTurn: undefined,
    });
    returning.push(...b.energyAttached);
    // v3.20 多重轉接：iterate 所有道具
    for (const t of getAllAttachedTools(b)) returning.push(t);
    if (b.evolvedFromStack) returning.push(...b.evolvedFromStack);
  }
  const names = bouncing.map(b => pool.get(b.cardId)?.name ?? '?').join('、');
  let s = addLog(state, `天仙石：${bouncing.length} 隻備戰（${names}）連附加全部放回對手牌庫並重洗`, aIdx);
  // v5.809：只移除實際 bounce(非免疫)的;化隱等免疫者留在備戰(不可用 set 否則免疫者被移除卻沒回牌庫=消失)。
  const _bounceSet = new Set(bouncing.map(b => b.iid));
  return updatePlayer(s, oppIdx, p => ({
    ...p,
    bench: p.bench.filter(b => !_bounceSet.has(b.iid)),
    deck: shuffle([...p.deck, ...returning]),
  }));
});

// ══════════════════════════════════════════════════════════════════════════════
// Wave 37 — 強制對手將戰鬥寶可夢與備戰寶可夢互換（由對手選）
//
// 機制：
//   - ATTACK_POST 觸發 pending 'bench-choose'，actorIdx=defenderIdx（對手自選）
//   - resolver 負責執行 swap，並給新上場的寶可夢設 movedToActiveThisTurn
//   - 變種：互換後對新上場寶可夢造成 N 點傷害（長毛巨魔｜挑釁抓擊）
//   - 若對手備戰為空：post 僅結算原本傷害，不觸發 pending
// ══════════════════════════════════════════════════════════════════════════════

/**
 * ATTACK_POST：強制對手將戰鬥寶可夢與備戰寶可夢互換（由對手選）。
 * 若對手備戰為空 → 無效果（本來 damage 已在 pre 結算）。
 */
export function forceOppSwapPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    // v5.388：強制互換是招式效果 → 對招式效果免疫的 active（化隱/純樸/阿塞蘿拉…）不被強制換位。
    const _swapG = canApplyEffectToTarget(state, aIdx, d.active, _pool.get(d.active.cardId), 'attack-effect', _pool);
    if (_swapG.blocked) return addLog(state, `${label}：${_swapG.reason}（不被強制換位）`, aIdx);
    if (d.bench.length === 0) {
      return addLog(state, `${label}：對手沒有備戰寶可夢可交換`, aIdx);
    }
    const s = addLog(state, `${label}：對手必須將戰鬥寶可夢與備戰寶可夢互換（由對手選擇）`, aIdx);
    return withPending(s, {
      type: 'bench-choose',
      actorIdx: dIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'force-opp-swap',
      params: { label, attackerIdx: aIdx },
    });
  };
}

/**
 * ATTACK_POST：強制對手 swap 後，對新上場的寶可夢造成 dmg 點傷害（不計弱點 / 抵抗力 / 附加效果）。
 * 若對手備戰為空：直接對現戰鬥寶可夢造成 dmg（因無處可替換，但招式還是要執行傷害部分）。
 */
function forceOppSwapThenDamagePost(dmg: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    // v5.388：強制互換是招式效果 → 對招式效果免疫的 active（化隱/純樸…）不被換位。
    // ⭐v6.771（手冊 E-20）：卡面「互換。然後，**新上場的寶可夢**受到 N 點傷害」⇒ 沒有互換就沒有新上場的寶可夢，不造成傷害（同 幾何雪花｜拖出）。
    const _swapG = canApplyEffectToTarget(state, aIdx, d.active, _pool.get(d.active.cardId), 'attack-effect', _pool);
    if (_swapG.blocked || d.bench.length === 0) {
      const _why = _swapG.blocked ? `${_swapG.reason}（不被強制換位）` : '對手無備戰可交換';
      return thenNotExecuted(state, aIdx, label, _why);
    }
    const s = addLog(state, `${label}：對手必須將戰鬥寶可夢與備戰寶可夢互換，然後新上場的寶可夢受到 ${dmg} 點傷害（由對手選）`, aIdx);
    return withPending(s, {
      type: 'bench-choose',
      actorIdx: dIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'force-opp-swap-then-damage',
      params: { label, attackerIdx: aIdx, dmg },
    });
  };
}

regR('force-opp-swap', (st, actorIdx, iids, params, pool) => {
  const label = (params?.label as string) ?? '強制互換';
  const attackerIdx = ((params?.attackerIdx ?? (1 - actorIdx)) as 0 | 1);
  const p = st.players[actorIdx];
  if (!p.active) return st;
  const bIdx = p.bench.findIndex(c => c.iid === iids[0]);
  if (bIdx < 0) return st;
  const oldActiveName = pool.get(p.active.cardId)?.name ?? '?';
  const newActiveName = pool.get(p.bench[bIdx].cardId)?.name ?? '?';
  const newBench = [...p.bench];
  // v2.08：離開戰鬥場清狀態旗標
  newBench[bIdx] = clearActiveEffects(p.active);
  const newActive: CardInstance = { ...p.bench[bIdx], movedToActiveThisTurn: true };
  const players = [...st.players] as [PlayerState, PlayerState];
  players[actorIdx] = { ...p, active: newActive, bench: newBench };
  return addLog({ ...st, players },
    `${label}：${oldActiveName} 退回備戰區，${newActiveName} 上場`, attackerIdx);
});

regR('force-opp-swap-then-damage', (st, actorIdx, iids, params, pool) => {
  const label = (params?.label as string) ?? '強制互換';
  const attackerIdx = ((params?.attackerIdx ?? (1 - actorIdx)) as 0 | 1);
  const dmg = Number(params?.dmg ?? 0);
  const p = st.players[actorIdx];
  if (!p.active) return st;
  const bIdx = p.bench.findIndex(c => c.iid === iids[0]);
  if (bIdx < 0) return st;
  const oldActiveName = pool.get(p.active.cardId)?.name ?? '?';
  const swappingIn = p.bench[bIdx];
  const newActiveName = pool.get(swappingIn.cardId)?.name ?? '?';
  const newBench = [...p.bench];
  // v2.08：離開戰鬥場清狀態旗標
  newBench[bIdx] = clearActiveEffects(p.active);

  // v5.387：先完成互換，再對「新上場的戰鬥寶可夢」造成招式傷害。
  //   原本 flat（不計弱抗）是錯的 — 戰鬥場受的招式傷害要計弱點/抵抗，並走傷害免疫。改走中央函式。
  const newActive: CardInstance = { ...swappingIn, movedToActiveThisTurn: true };
  const players = [...st.players] as [PlayerState, PlayerState];
  players[actorIdx] = { ...p, active: newActive, bench: newBench };
  let s: GameState = addLog({ ...st, players },
    `${label}：${oldActiveName} 退回備戰區，${newActiveName} 上場`, attackerIdx);
  if (dmg > 0) {
    s = dealAttackDamageToTarget(s, attackerIdx, newActive.iid, dmg, pool, { kind: 'attack-damage', label });
  }
  return s;
});

// ── Wave 37 招式登記（4 張） ───────────────────────────────────────────────

// 大狼犬｜踹開 — 50 + 強制對手互換
regPre('大狼犬|踹開', (state, _a, _p) => ({ state, damage: 50 }));
regPost('大狼犬|踹開', forceOppSwapPost('踹開'));

// v4.791：月桂葉｜推倒 — 卡面 damage 50（不是 10）+ 強制對手互換
//   舊 bug：寫死 damage 10。卡面實際是 50。
regPre('月桂葉|推倒', (state, _a, _p) => ({ state, damage: 50 }));
regPost('月桂葉|推倒', forceOppSwapPost('推倒'));

// 小箭雀｜送回 — 10 + 強制對手互換
regPre('小箭雀|送回', (state, _a, _p) => ({ state, damage: 10 }));
regPost('小箭雀|送回', forceOppSwapPost('送回'));

// 長毛巨魔｜挑釁抓擊 — 0 pre，互換後新上場寶可夢受 160 傷害
regPre('長毛巨魔|挑釁抓擊', (state, _a, _p) => ({ state, damage: 0 }));
regPost('長毛巨魔|挑釁抓擊', forceOppSwapThenDamagePost(160, '挑釁抓擊'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 38 — 攻擊前丟道具卡系列
//
// 已有 helper：defToolDiscardPre(base, label) — 丟對手戰鬥寶可夢的 tool + base 傷。
// 本波新增：
//   • selfToolDiscardOrFailPre — 先丟自身 tool，若無則招式失敗（0 傷）
//   • defToolDiscardParalyzePre — 丟對手 tool，若實際有丟棄則再施加【麻痺】
//
// 本波實裝卡片：
//   • 烈雀｜啄食 (M1L/MC) ─ 10 + 丟對手 tool
//   • 拉達｜削落 (M3) ─ 20 + 丟對手 tool
//   • 燃燒蟲｜啄落 (SV11B) ─ 10 + 丟對手 tool
//   • 派帕的貪心栗鼠｜咬取 (SV9a) ─ 10 + 丟對手 tool
//   • N的電電蟲｜劈哩啪啦短路 (SV9) ─ 30 + 丟對手 tool + 有丟棄則麻痺
//   • 美錄梅塔｜重塑斧 (SV7) ─ 250 + 必須丟自身 tool，無 tool 則失敗
//
// DEFER：安瓢蟲｜繁星花紋 (SV7) — 為【特性】（on-evolve ability），
// 需要新增進化觸發式 ability infra，拆到後續 wave 處理。
// ══════════════════════════════════════════════════════════════════════════════

/** 自身 tool 必須丟棄，否則招式失敗（0 傷）。用於「重塑斧」。 */
function selfToolDiscardOrFailPre(base: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    // v3.20 多重轉接：丟自身第 1 張道具
    const allMyTools = p.active ? getAllAttachedTools(p.active) : [];
    if (!p.active || allMyTools.length === 0) {
      return { state: addLog(state, `${label}：自身無道具可丟棄 → 招式失敗`, aIdx), damage: 0 };
    }
    const attName = pool.get(p.active.cardId)?.name ?? '?';
    const discarded = allMyTools[0];
    const toolName = pool.get(discarded.cardId)?.name ?? '?';
    let s = addLog(state, `${label}：丟棄 ${attName} 的道具「${toolName}」`, aIdx);
    s = updatePlayer(s, aIdx, pl => {
      if (!pl.active) return pl;
      let newAct = pl.active;
      if (newAct.toolAttached?.iid === discarded.iid) {
        newAct = { ...newAct, toolAttached: undefined };
      } else if (newAct.extraTools) {
        newAct = { ...newAct, extraTools: newAct.extraTools.filter(x => x.iid !== discarded.iid) };
      }
      return { ...pl, active: newAct, discard: [...pl.discard, discarded] };
    });
    return { state: s, damage: base };
  };
}

/** 丟對手 tool + base 傷，且「若有丟棄」再將對手戰鬥寶可夢【麻痺】。 */
function defToolDiscardParalyzePre(base: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx].active;
    // v3.20 多重轉接：丟第 1 張可用道具
    const allDefTools2 = def ? getAllAttachedTools(def) : [];
    if (!def || allDefTools2.length === 0) {
      return { state: addLog(state, `${label}：對手戰鬥寶可夢無道具（不觸發麻痺）`, aIdx), damage: base };
    }
    const defCardForGuard = pool.get(def.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, def, defCardForGuard, pool);
    if (guard.blocked) {
      const dName = pool.get(def.cardId)?.name ?? '?';
      return {
        state: addLog(state, `${label}：${dName}｜${guard.reason}（不丟道具、不麻痺，傷害正常造成）`, aIdx),
        damage: base,
      };
    }
    const defName = pool.get(def.cardId)?.name ?? '?';
    const discarded = allDefTools2[0];
    const toolName = pool.get(discarded.cardId)?.name ?? '?';
    let s = addLog(state, `${label}：丟棄 ${defName} 的道具「${toolName}」`, aIdx);
    s = updatePlayer(s, dIdx, pl => {
      if (!pl.active) return pl;
      let newAct = pl.active;
      if (newAct.toolAttached?.iid === discarded.iid) {
        newAct = { ...newAct, toolAttached: undefined };
      } else if (newAct.extraTools) {
        newAct = { ...newAct, extraTools: newAct.extraTools.filter(x => x.iid !== discarded.iid) };
      }
      return {
        ...pl,
        active: newAct,
        discard: [...pl.discard, discarded],
      };
    });
    // v5.675 收斂：麻痺改走中央（補泡沫水等特殊能量免疫 + 欄位保留；化隱已於上方 guard 判過）
    s = applyStatusToOppActive(s, aIdx, 'paralyzed', pool, { kind: 'attack-effect', label });
    return { state: s, damage: base };
  };
}

// ── Wave 38 招式登記 ──────────────────────────────────────────────────────

// 重用 defToolDiscardPre（對手 tool 丟棄）
regPre('烈雀|啄食', defToolDiscardPre(10, '啄食'));
regPre('拉達|削落', defToolDiscardPre(20, '削落'));
regPre('燃燒蟲|啄落', defToolDiscardPre(10, '啄落'));
regPre('派帕的貪心栗鼠|咬取', defToolDiscardPre(10, '咬取'));
// v6.344 M6a 086/103 藏瑪然特｜彈落 [M] 20：
//   「在造成傷害前，將對手的戰鬥寶可夢身上附加的『寶可夢道具』卡丟棄。」
//   ⚠⚠ 「**在造成傷害前**」⇒ 必須落在 PRE（丟掉猛攻手鐲之類會改傷害的道具後才算傷害），
//     不可以做成 POST。與 金魚王｜啄落／烈雀｜啄食／拉達｜削落 逐字同措辭，共用同一支
//     local helper defToolDiscardPre（內含免疫閘 + getAllAttachedTools 的 toolAttached+extraTools）。
//   ⚠ base 20 = 卡面數字（`scripts/test-fixed-damage-base.mjs` 在守）；
//     同名同招碰撞檢查 `__m6a/collide_w4.mjs` 全綠（全卡庫只有 M6a 這一個印刷）。
regPre('藏瑪然特|彈落', defToolDiscardPre(20, '彈落'));

// 丟對手 tool + 有丟棄則麻痺
regPre('N的電電蟲|劈哩啪啦短路', defToolDiscardParalyzePre(30, '劈哩啪啦短路'));

// 必須丟自身 tool，否則招式失敗
regPre('美錄梅塔|重塑斧', selfToolDiscardOrFailPre(250, '重塑斧'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 39 — 玩家級禁卡 / 卡片級能量附加鎖 / 跨回合獎賞加成
//
// 新 Helper（effects.ts）：
//   • oppCantPlayItemNextPost(label)       — 對手下個回合無法從手牌使出物品卡
//   • oppCantPlaySupporterNextPost(label)  — 對手下個回合無法從手牌使出支援者卡
//   • oppTrainerCoinFlipNextPost(label)    — ⭐v6.356 對手下個回合每次從手牌使出訓練家卡前擲 1 次硬幣
//   • oppCantEvolveNextPost(label)         — 對手下個回合無法從手牌使出寶可夢並完成進化
//   • oppActiveCantAttachEnergyNextPost(label) — 對手戰鬥寶可夢下個回合無法附上從手牌的能量
//   • oppActiveDeferredPrizeNextPost(bonus, label) — 對手戰鬥寶可夢在攻擊方下個回合被 KO 時 +N 張獎賞卡
//   • selfDiscardAllEnergyPost(label)      — 自丟自身 active 所有附加能量
//
// 引擎聯動：
//   - PlayerState.cantPlayItemNextTurn/ThisTurn、cantPlaySupporterNext/This、cantEvolveNext/This
//   - CardInstance.cantAttachEnergyNextTurn/ThisTurn、deferredPrizeBonusNextTurn/ThisTurn
//   - engine.ts PLAY_TRAINER / EVOLVE / ATTACH_ENERGY gate 檢查上述旗標
//   - engine.ts END_TURN：於 nextIdx promote Next → This；於 aIdx 清除 This
//   - engine.ts KO 路徑讀取 deferredPrizeBonusThisTurn 加到 pendingPrizes
//
// 本波實裝（6 張）：
//   • 含羞苞｜癢癢花粉 10 + cantPlayItem
//   • 青銅鐘｜進化妨礙者 30 + cantEvolve
//   • 吼叫尾ex｜絕叫 0 + cantPlaySupporter（v2.219 補「後攻最初回合限定」gate）
//   • 電蜘蛛ex｜雷擊石 180 + 自丟所有能量 + cantPlayItem
//   • 晶光花｜侵蝕碎塊 20 + 中毒 + cantAttachEnergy
//   • 蝶結萌虻｜多餘花粉 30 + deferredPrizeBonus=2
// ══════════════════════════════════════════════════════════════════════════════

function oppCantPlayItemNextPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = { ...players[dIdx], cantPlayItemNextTurn: true };
    return addLog({ ...state, players }, `${label}：對手下個回合無法從手牌使出物品卡`, aIdx);
  };
}

function oppCantPlaySupporterNextPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = { ...players[dIdx], cantPlaySupporterNextTurn: true };
    return addLog({ ...state, players }, `${label}：對手下個回合無法從手牌使出支援者卡`, aIdx);
  };
}

/**
 * ⭐v6.356 蟾蜍王｜撼盪拳（M6a 19982）—— 「在下個對手的回合，每次對手從手牌使出訓練家卡時，
 * 使用前擲1次硬幣。若為反面，則不算使用過那張卡，將其丟棄。」
 *
 * 本 helper 只負責**設旗標**（與 oppCantPlayItemNextPost／oppCantPlaySupporterNextPost 同形）；
 * 真正的擲幣／丟棄由 engine.ts 的中央閘 tremorPunchTrainerGate 執行
 * （PLAY_TRAINER ＋ PLAY_FOSSIL 兩個「從手牌使出訓練家卡」的 handler 共用同一支）。
 *
 * ⚠ 旗標掛在**對手玩家（dIdx）**身上，不是掛在蟾蜍王這張卡上
 *   ⇒ 蟾蜍王之後被 KO／被換下場／被退化都**不影響**效果（卡面沒有任何「只要牠還在場上」的條件）。
 * ⚠ 布林 ⇒ 兩隻蟾蜍王連續兩回合使用也只擲 1 次（卡面「擲1次硬幣」，不疊加）。
 * ⚠ 與同家族一致：這是**玩家級**效果（不是加在對手寶可夢身上的 debuff）
 *   ⇒ 不過 canApplyAttackEffectToTarget（該閘是保護「寶可夢」的；
 *      oppCantPlayItemNextPost／oppCantPlaySupporterNextPost／oppCantEvolveNextPost 同樣沒有過閘）。
 */
function oppTrainerCoinFlipNextPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = { ...players[dIdx], trainerCoinFlipNextTurn: true };
    return addLog({ ...state, players },
      `${label}：在下個對手的回合，對手每次從手牌使出訓練家卡前都要擲 1 次硬幣（反面則不算使用過、直接丟棄）`,
      aIdx);
  };
}

function oppCantEvolveNextPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = { ...players[dIdx], cantEvolveNextTurn: true };
    return addLog({ ...state, players }, `${label}：對手下個回合無法從手牌使出寶可夢並完成進化`, aIdx);
  };
}

function oppActiveCantAttachEnergyNextPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    // v2.91 招式效果免疫檢查
    const defCard = pool.get(d.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, d.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state,
        `${label}：${defCard?.name ?? '?'}｜${guard.reason}（不施加「下回合不能附能量」）`, aIdx);
    }
    const dName = pool.get(d.active.cardId)?.name ?? '?';
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = { ...d, active: { ...d.active, cantAttachEnergyNextTurn: true } };
    return addLog({ ...state, players }, `${label}：${dName} 下個回合無法附上從手牌使出的能量卡`, aIdx);
  };
}

function oppActiveDeferredPrizeNextPost(bonus: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    if (!d.active) return state;
    // v2.91 招式效果免疫檢查
    const defCard = pool.get(d.active.cardId);
    const guard = canApplyAttackEffectToTarget(state, aIdx, d.active, defCard, pool);
    if (guard.blocked) {
      return addLog(state,
        `${label}：${defCard?.name ?? '?'}｜${guard.reason}（不施加「昏厥時多 +${bonus} 張獎賞卡」）`, aIdx);
    }
    const dName = pool.get(d.active.cardId)?.name ?? '?';
    const players = [...state.players] as [PlayerState, PlayerState];
    players[dIdx] = {
      ...d,
      active: {
        ...d.active,
        deferredPrizeBonusNextTurn: (d.active.deferredPrizeBonusNextTurn ?? 0) + bonus,
      },
    };
    return addLog(
      { ...state, players },
      `${label}：${dName} 若在攻擊方下個回合昏厥，多 +${bonus} 張獎賞卡`,
      aIdx,
    );
  };
}

// 註：selfDiscardAllEnergyPost 已於 4971 行定義，直接重用。

// ── Wave 39 招式登記 ──────────────────────────────────────────────────────

// 含羞苞｜癢癢花粉 10 + 下回合對手禁物品卡
regPre('含羞苞|癢癢花粉', (s, _a, _p) => ({ state: s, damage: 10 }));
regPost('含羞苞|癢癢花粉', oppCantPlayItemNextPost('癢癢花粉'));

// 青銅鐘｜進化妨礙者 30 + 下回合對手禁進化
regPre('青銅鐘|進化妨礙者', (s, _a, _p) => ({ state: s, damage: 30 }));
regPost('青銅鐘|進化妨礙者', oppCantEvolveNextPost('進化妨礙者'));

// 吼叫尾ex｜絕叫 0 + 下回合對手禁支援者
// ⭐v6.438 使用條件走中央登記表（ATTACK handler／UI 反白／借招候選共用；原 engine 私有集合 SECOND_PLAYER_FIRST_TURN_ONLY）
regAttackPrecondition('吼叫尾ex|絕叫', (s, aIdx, pool) => secondPlayerFirstTurnOnlyBlock(s, aIdx, pool, '絕叫'));
regPre('吼叫尾ex|絕叫', (s, _a, _p) => ({ state: s, damage: 0 }));
regPost('吼叫尾ex|絕叫', oppCantPlaySupporterNextPost('絕叫'));

// ⭐v6.356 蟾蜍王｜撼盪拳（M6a 070/103 id=19982）[F] 60 + 下回合對手每次出訓練家卡前擲幣
//   ⚠ 只登 regPost，傷害 60 讓引擎讀卡面（v6.333 皮卡丘ex｜打雷硬寫 220 的前科；
//     scripts/test-fixed-damage-base.mjs 在守）。
//   ⚠ 同名不同印刷：全卡庫「蟾蜍王」共 4 張（M6a 19982 ＋ SV11B 12966/13714/13891），
//     但招式名「撼盪拳」**只有 M6a 這一張**（另外三張是 輪唱／巨聲）
//     ⇒ 鍵「蟾蜍王|撼盪拳」不會撞到別的印刷，不需要印刷閘。
regPost('蟾蜍王|撼盪拳', oppTrainerCoinFlipNextPost('撼盪拳'));

// 電蜘蛛ex｜雷擊石 180 + 自丟所有能量 + 下回合對手禁物品卡
regPre('電蜘蛛ex|雷擊石', (s, _a, _p) => ({ state: s, damage: 180 }));
regPost('電蜘蛛ex|雷擊石', (state, aIdx, pool) => {
  let s = selfDiscardAllEnergyPost('雷擊石')(state, aIdx, pool);
  s = oppCantPlayItemNextPost('雷擊石')(s, aIdx, pool);
  return s;
});

// 晶光花｜侵蝕碎塊 20 + 中毒 + 下回合對手戰鬥寶可夢無法附能
regPre('晶光花|侵蝕碎塊', (s, _a, _p) => ({ state: s, damage: 20 }));
regPost('晶光花|侵蝕碎塊', (state, aIdx, pool) => {
  let s = statusPost('poisoned')(state, aIdx, pool);
  s = oppActiveCantAttachEnergyNextPost('侵蝕碎塊')(s, aIdx, pool);
  return s;
});

// 蝶結萌虻｜多餘花粉 30 + 跨回合獎賞 +2
regPre('蝶結萌虻|多餘花粉', (s, _a, _p) => ({ state: s, damage: 30 }));
regPost('蝶結萌虻|多餘花粉', oppActiveDeferredPrizeNextPost(2, '多餘花粉'));

// ══════════════════════════════════════════════════════════════════════════════
// Wave 40 — 自身 KO 類特性 / 招式（v1.95）
//
// 共 2 張：
//   1. 彷徨夜靈|咒詛炸彈   — 自身昏厥 + 在對手 1 隻寶可夢身上放 5 個傷害指示物
//   2. 三合一磁怪|過度放電 — 自身昏厥 + 從自己棄牌區選最多 3 張基本【雷】能量
//                            以任意方式附於自己的【雷】寶可夢身上
//                            （v2.221 升級為「逐張分配」chain，每張能量可附不同雷寶）
//
// 兩張的卡牌資料在部分套牌登記為 abilities[]（→ regA），其餘套牌以 attacks[] 形式
// 登記（名稱前綴 ZWJ U+200C + [特性]）。兩種路徑都需要註冊以確保涵蓋。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * 自身 KO 某隻特定 iid 寶可夢 — 含附加卡送棄牌 + 對手即時取獎賞 + 勝負檢查。
 * （自身 KO 時，對手的獎賞不經 pendingPrizes，因攻擊方無法自己取自己 KO 的獎賞。）
 */
export function selfKOInstance(
  state: GameState,
  aIdx: 0 | 1,
  iid: string,
  pool: Map<string, Card>,
  label: string,
): GameState {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[aIdx];
  const isActive = p.active?.iid === iid;
  const target = isActive ? p.active! : p.bench.find(c => c.iid === iid);
  if (!target) return state;
  const tCard = pool.get(target.cardId);
  const tName = tCard?.name ?? '?';
  const ko: CardInstance[] = [
    { ...target, damage: tCard?.hp ?? 999 },
    ...target.energyAttached,
    ...getAllAttachedTools(target),
    ...(target.evolvedFromStack ?? []),
  ];
  const _vp = victimBasePrizes(state, target, tCard, aIdx, pool);   // ⭐v6.672 障眼法
  const prizes = _vp.prizes;
  if (_vp.held) state = holdBlindKoPrize(state, aIdx, _vp.base, isActive, tName);
  const players = [...state.players] as [PlayerState, PlayerState];
  const newP: PlayerState = {
    ...p,
    discard: [...p.discard, ...ko],
    active: isActive ? null : p.active,
    bench: isActive ? p.bench : p.bench.filter(c => c.iid !== iid),
  };
  players[aIdx] = newP;
  let s: GameState = addLog({ ...state, players }, `${label}：${tName} 昏厥！${_vp.held ? koPrizeLogText(0, true) : `對手待取 ${prizes} 張獎賞卡`}`, null);
  // v3.792 Rule 10 修法：改用 addPendingPrize（移除直接派發 prizes→hand）
  //   舊版邏輯（v2.98 之前）認為「自身 KO 時對手獎賞無法經 pendingPrizes，因攻擊方不能取
  //   自己 KO 的獎賞」。但 v2.98 起 pendingPrizes 是 per-player tuple，dIdx 那邊 pending > 0
  //   就會顯示「取得」按鈕給對手點，與「攻擊方點」是兩件事 — Rule 10 已釐清。
  //   勝負條件（取得所有獎賞卡）改由 TAKE_PRIZES handler 在玩家點按鈕後檢查。
  s = addPendingPrize(s, dIdx, prizes, pool);
  // >>> v6493-self-ko-miracle-kiss
  // ⭐v6.493 站長裁定 2：「對手的戰鬥寶可夢『自己把自己弄昏厥』時，要擲幣」（咒詛炸彈等在戰鬥場自爆）
  if (isActive) s = miracleKissOnActiveFaint(s, aIdx, pool);
  // <<< v6493-self-ko-miracle-kiss
  // 自身是否無後繼（這條與獎賞無關，保留）
  if (isActive && newP.bench.length === 0) {
    return { ...s, phase: 'game-over', winner: dIdx, winReason: `${p.name} 沒有可上場的寶可夢` };
  }
  return s;
}

/**
 * 找本回合已觸發特性且 cardName 符合的 CardInstance iid（regA 內部用）。
 *
 * ⚠️ v5.074 DEPRECATED：此 helper 在「同回合多隻同名寶可夢同時用特性」時會壞掉。
 *   找的是「第一個有 abilityUsedThisTurn=true 的」— 2~N 隻時掃到第 1 隻就 return，
 *   後續觸發都被誤歸到第 1 隻（玩家回報 3 隻火箭隊的操陷蛛｜充能 能量全附第 1 隻）。
 *
 * 正確做法：engine.ts L3329 已把觸發的 CardInstance 當第 4 參數傳給 abilityFn，
 *   regA callback 直接接 `(st, idx, pool, cardInst) => ...` 用 cardInst.iid 即可。
 *   v5.074 已把 4 處 caller（操陷蛛、彷徨夜靈、三合一磁怪、黑夜魔靈）改用第 4 參數，
 *   helper 保留只是防 import 破壞，新註冊請勿使用。
 */
export function findAbilityUserIid(
  state: GameState,
  aIdx: 0 | 1,
  cardName: string,
  pool: Map<string, Card>,
): string | null {
  const p = state.players[aIdx];
  const all = [p.active, ...p.bench].filter((c): c is CardInstance => !!c);
  for (const c of all) {
    if (!c.abilityUsedThisTurn) continue;
    const card = pool.get(c.cardId);
    if (card?.name === cardName) return c.iid;
  }
  return null;
}

// ── 咒詛炸彈 resolver ─────────────────────────────────────────────────────
// 流程：opp-poke-choose → 對目標 +N counter（N 由 params.counters 決定，預設 5）→ 自身 KO。
// 若目標被 +N 擊倒，pendingPrizes 照常累積；若自身 KO 後對手 prize 歸零 → 對手勝。
// counters: 5 = 彷徨夜靈（+50 傷害）；13 = 黑夜魔靈（+130 傷害）
regR('cursed-bomb', (st, actorIdx, selectedIids, params, pool) => {
  const label = (params?.label as string) ?? '咒詛炸彈';
  const userIid = params?.userIid as string | undefined;
  const counters = (params?.counters as number) ?? 5;
  const addDmg = counters * 10;
  const dIdx = (1 - actorIdx) as 0 | 1;
  const defender = st.players[dIdx];
  const targetIid = selectedIids[0];
  if (!targetIid) return st;
  const isActive = defender.active?.iid === targetIid;
  const target = isActive ? defender.active! : defender.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  // v4.52 Phase 3：合併 isBenchProtected + 光之翼 inline 為 unified helper
  //   kind='ability-effect'：unified 內部會 dispatch
  //     - 光之翼（self-only，active + bench 都擋特性效果）
  //     - 對戰圓形（bench-only，擋招式/特性的效果）
  //   不擋（依 v3.825 fix）：抵抗之幕 / 薄霧能量 / 硬岩能量 / 皇帝之勢（這些只擋招式效果，不擋特性）
  //   行為等價：unified('ability-effect') 對 active+bench 走 light wing，對 bench 加走 resolveBenchGuard。
  const targetCard = pool.get(target.cardId);
  const _cursedGuard = canApplyEffectToTarget(st, actorIdx, target, targetCard, 'ability-effect', pool, { isBench: !isActive });
  if (_cursedGuard.blocked) {
    let s = addLog(st, `${label}：${targetCard?.name ?? '?'} ${_cursedGuard.reason}（不放指示物）`, actorIdx);
    if (userIid) {
      s = selfKOInstance(s, actorIdx, userIid, pool, label);
    }
    return s;
  }
  const tHp = effectiveHPInline(target, pool, st);  // v5.091
  const newDmg = target.damage + addDmg;
  let s: GameState = st;
  if (tHp > 0 && newDmg >= tHp) {
    // 目標被放 N 個指示物擊倒
    const koDiscard: CardInstance[] = [
      { ...target, damage: newDmg },
      ...target.energyAttached,
      ...getAllAttachedTools(target),
      ...(target.evolvedFromStack ?? []),
    ];
    const _ko = koPrizesAdjusted(s, target, targetCard, (1 - dIdx) as 0 | 1, dIdx, pool, false);
    s = _ko.state;
    const prizes = _ko.prizes;
    const players = [...s.players] as [PlayerState, PlayerState];
    const newDefender: PlayerState = {
      ...defender,
      discard: [...defender.discard, ...koDiscard],
      active: isActive ? null : defender.active,
      bench: isActive ? defender.bench : defender.bench.filter(c => c.iid !== targetIid),
    };
    players[dIdx] = newDefender;
    s = addLog({ ...s, players },
      `${label}：在 ${targetCard?.name ?? '?'} 身上放 ${counters} 個傷害指示物 → 昏厥！${koPrizeLogText(prizes, _ko.held)}`, actorIdx);
    s = addPendingPrize(s, actorIdx, prizes, pool);
    // v2.246：對手主動特性 KO 對手寶可夢（從 dIdx victim 視角是「對手特性 KO 我方」）
    s = recordOppKO(s, dIdx, targetCard, 'ability');
    // v5.830：對手戰鬥位被特性(咒詛炸彈)放指示物 KO → 攻擊方「奇跡之吻」擲幣+1(卡面「昏厥時」不分招式/特性)。
    if (isActive) s = miracleKissOnActiveFaint(s, dIdx, pool);   // ⭐v6.493 中央入口
    // ⭐v6.530：不在這裡提早判勝——咒詛炸彈的使用者也同時昏厥，勝負由下方「雙方都處理完」後的中央判定決定（PTCG_RULES L1669）。
  } else {
    const players = [...s.players] as [PlayerState, PlayerState];
    const newDefender = { ...defender };
    if (isActive) newDefender.active = { ...target, damage: newDmg };
    else newDefender.bench = defender.bench.map(c => c.iid === targetIid ? { ...c, damage: newDmg } : c);
    players[dIdx] = newDefender;
    s = addLog({ ...s, players }, `${label}：在 ${targetCard?.name ?? '?'} 身上放 ${counters} 個傷害指示物`, actorIdx);
  }
  // 自身 KO（不論目標是否被擊倒）
  if (userIid) {
    s = selfKOInstance(s, actorIdx, userIid, pool, label);
  }
  // ⭐v6.530 官方 Q&A（PTCG_RULES L1669）：「雙方的獎賞卡剩餘張數皆為1張時，對手的彷徨夜靈使用特性『咒詛炸彈』，
  //   自己的戰鬥寶可夢和對手的彷徨夜靈同時[昏厥]了。…」「可以從備戰區放置寶可夢到戰鬥場的玩家獲勝。若雙方都可以放置，
  //   或雙方都無法放置，則為平手。」⇒ 上方不再提早寫「使用方獲勝」；兩隻都處理完後交給 applyActionImpl 出口的中央
  //   judgeEndgameV6361 重判（唯一一份）。
  //   ⚠ 兩次 addPendingPrize 都可能取完最後一張而各自寫 game-over（後寫的覆蓋前寫的；Fable 審查 v6.530 P1-1）
  //     ⇒ v6.531 起由 applyActionImpl 出口的 centralVerdictDiffersV6531 統一收回重判（通則，不再逐 resolver 補 lift）。
  return s;
});

/**
 * 可達鴨｜濕氣 — 內嵌判定（避免循環 import）。
 * 只要任一方場上有可達鴨（active 或 bench），所有「將自己昏厥」類效果
 * （ability / [特性]招式）全部不觸發。
 *
 * v5.220 Bug 2 修補：原本只純檢查名為 '濕氣' 的 ability，沒檢查該 ability 是否被消除。
 *   PTCG 規則：特性被「無視」(暗夜羽擊 / 黏著束縛 等) 時就不存在 → 不應再
 *   擋自我 KO 招式。修法：iterate 時逐隻檢查特性消除狀態：
 *     (1) inst.abilityNullifiedThisTurn — 招式版 暗夜羽擊 (v2.362 promote)
 *     (2) isAbilityNullifiedByPassive — passive 振翼髮｜暗夜羽擊 (v3.01) /
 *         海兔獸｜黏著束縛 (v3.01) 等同類「對手特性消除」passive
 *   被消除的 濕氣 跳過不算，繼續找下一隻；全部都被消除才回 false (放行自爆)。
 *
 * ⭐⭐⭐ v6.253：(2) 原本用的 isAbilityNullifiedByPassive **比中央閘窄** —— 它只涵蓋
 *   初始化／振翼髮暗夜羽擊／黏著束縛，漏掉【火箭隊的監視塔】與【傳說的熔岩洞】。
 *   哥達鴨（M2a 14693／16289／16290、SV-P-I 12850）是【1階進化】⇒ 熔岩洞打得到它的
 *   「濕氣」。而 engine.ts 的 isSelfKOEffectBlocked（v6.201）早就走中央閘
 *   isAbilityHolderEffective ⇒ 同一張卡在兩支實作裡會得到**不同答案**。
 *   本版把這一支也收斂到中央閘，兩份判定重新對齊。
 */
function hasPsyduckDamp(state: GameState, pool: Map<string, Card>): boolean {
  for (const ownerIdx of [0, 1] as const) {
    const p = state.players[ownerIdx];
    const allPokes: Array<{ inst: CardInstance; loc: 'active' | 'bench' }> = [];
    if (p.active) allPokes.push({ inst: p.active, loc: 'active' });
    for (const b of p.bench) allPokes.push({ inst: b, loc: 'bench' });
    for (const { inst, loc } of allPokes) {
      const card = pool.get(inst.cardId);
      if (!card?.abilities?.some(a => a.name === '濕氣')) continue;
      // v5.220 Bug 2: 濕氣被消除時不算這隻
      if (inst.abilityNullifiedThisTurn) continue;
      // ⭐⭐⭐ v6.253：改走中央述詞（見上方 JSDoc）。
      if (!isAbilityHolderEffective(state, inst, card, ownerIdx, '濕氣', loc, pool)) continue;
      return true;
    }
  }
  return false;
}

/** 招式式 [特性]咒詛炸彈 — 攻擊者 = active。counters: 放幾個傷害指示物（預設 5） */
export function cursedBombAttackPost(label: string, counters: number = 5): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    // 可達鴨｜濕氣：自身 KO 類招式被消除（不放指示物也不自 KO）
    if (hasPsyduckDamp(state, pool)) {
      return addLog(state, `${label}：被可達鴨的濕氣消除`, aIdx);
    }
    const userIid = p.active.iid;
    const dIdx = (1 - aIdx) as 0 | 1;
    const dp = state.players[dIdx];
    if (!dp.active && dp.bench.length === 0) {
      return selfKOInstance(addLog(state, `${label}：對手無可選寶可夢`, aIdx),
        aIdx, userIid, pool, label);
    }
    const s = addLog(state, `${label}：選 1 隻對手寶可夢放 ${counters} 個傷害指示物`, aIdx);
    return withPending(s, {
      type: 'opp-poke-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'cursed-bomb',
      params: { label, userIid, includeActive: true, counters },
    });
  };
}

// ── 過度放電 resolver + postFn ────────────────────────────────────────────
// ⭐v6.771（站長 2026-12-27 判定第 13 題；Q[1407]）流程：選基本能量 → 分配給自己的【雷】寶可夢（含這隻磁怪自己、變隱龍｜同步之軀）
//       → 全部附完，磁怪**最後**才昏厥（params.selfKoAfter 跟著視窗鏈走，見 finishSelfKoAfter）。

regR('overvolt-attach-pick-target', (st, idx, iids, params, pool) => {
  const label = (params?.label as string) ?? '過度放電';
  // v5.502：統一改用 startEnergyChain（仿大吾的巨金怪ex|X啟動）取代原 inline 分配邏輯。
  //   能量已在 discard（從 discard-search picker 選），source='discard'；目標=自己【雷】寶可夢。
  //   startEnergyChain 自動處理：0 目標→能量留棄牌、1 目標→全附、同屬性→單 picker 顯示該屬性、
  //   **混合屬性→「逐屬性分波」**(第1波火 modal 顯示【火】、第2波水顯示【水】…)，
  //   解決 v5.501「混合屬性顯示通用『能量』、玩家看不出附哪種屬性」的問題。
  const s = startEnergyChain(st, idx, iids, {
    label, source: 'discard', scope: 'any-own', filterType: 'Lightning', selfKoAfter: params?.selfKoAfter as string | undefined,
  }, pool);
  if (!params?.selfKoAfter) return s;   // 升版前就開好的視窗：磁怪已經先昏厥
  // 還要選目標 ⇒ 視窗帶著 selfKoAfter，分配完才昏厥；已經附完 ⇒ 現在昏厥
  return s.pendingSelection ? s : finishSelfKoAfter(s, idx, params, pool);
});
/** ⭐v6.771 能量分配完之後，讓使用特性的寶可夢昏厥（過度放電）。params 沒有 selfKoAfter ⇒ 不做事。 */
export function finishSelfKoAfter(st: GameState, idx: 0 | 1, params: Record<string, unknown> | undefined, pool: Map<string, Card>): GameState {
  const iid = params?.selfKoAfter;
  return typeof iid === 'string' ? selfKOInstance(st, idx, iid, pool, String(params?.label ?? '特性')) : st;
}

// v2.87：overvolt-attach-commit 已被 v87-energy-distribute-flat 取代。
regR('overvolt-attach-commit', (st, _idx, _iids, _params, _pool) => st);

// ── 註冊 ─────────────────────────────────────────────────────────────────

// 彷徨夜靈｜咒詛炸彈（5 counter）— 正統 ability 路徑
// v2.95：JSON migration 後 abilities[0]={name:'咒詛炸彈'} 穩定存在，attack-style
// ZWJ 變體註冊全部移除（見 v2.95 commit）。
// v5.074：用第 4 參數 cardInst.iid 取代 findAbilityUserIid（同回合 2 隻彷徨夜靈時不誤判）
regA('彷徨夜靈', 0, (st, aIdx, pool, cardInst) => {
  const userIid = cardInst?.iid;
  if (!userIid) return st;
  const dIdx = (1 - aIdx) as 0 | 1;
  const dp = st.players[dIdx];
  if (!dp.active && dp.bench.length === 0) {
    return selfKOInstance(addLog(st, '咒詛炸彈：對手無可選寶可夢', aIdx),
      aIdx, userIid, pool, '咒詛炸彈');
  }
  const s = addLog(st, '咒詛炸彈：選 1 隻對手寶可夢放 5 個傷害指示物', aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'cursed-bomb',
    params: { label: '咒詛炸彈', userIid, includeActive: true },
  });
});

// 三合一磁怪｜過度放電（自身 KO + 從棄牌選 1-3 張基本【雷】能量附自己【雷】寶可夢）
// v2.95：JSON migration 後從 attack-style 改為正統 ability 路徑。
// 行為對齊原 overvoltAttackPost（維持相同 semantics，不改既有 filter 規則）。
// v5.074：用第 4 參數 cardInst.iid 取代 findAbilityUserIid（同回合 2 隻時不誤判）
regA('三合一磁怪', 0, (st, aIdx, pool, cardInst) => {
  const label = '過度放電';
  const userIid = cardInst?.iid;
  if (!userIid) return st;
  // 可達鴨｜濕氣：自身 KO 類特性被消除
  if (hasPsyduckDamp(st, pool)) {
    return addLog(st, `${label}：被可達鴨的濕氣消除`, aIdx);
  }
  const s = st;
  // (1) 棄牌區基本能量候選（gate 已擋掉沒有的情況，Q[827]）
  const cand = s.players[aIdx].discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic'; // v5.500：卡面「基本能量卡」任意屬性(雷限制只對附加目標)
  });
  if (cand.length === 0) return rejectAbilityUse(s, `${label}：棄牌區無基本能量`, aIdx);
  // (2) 磁怪還在場上時選能量與目標（自己也是候選，Q[828]），附完才昏厥
  const realMax = Math.min(3, cand.length);
  const s2 = addLog(s, `${label}：從棄牌區選 1-${realMax} 張基本能量`, aIdx);
  return withPending(s2, {
    type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'BasicEnergy', minCount: 1, maxCount: realMax,
    effectKey: 'overvolt-attach-pick-target',
    params: { label, selfKoAfter: userIid },
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// Wave 41 — 訓練家補實裝：
//   珍寶配件 / 能量輸送PRO / 水蓮的照顧 / 寶可夢旋風回收機 /
//   阿克羅瑪的執著 / 百萬噸吹風機
// ══════════════════════════════════════════════════════════════════════════════

// ── 珍寶配件（Item） ── 從牌庫選最多 5 張寶可夢道具加手牌 ────────────────
// 資料結構：道具 supertype='Pokemon' subtype='Other'（與 UI 'Tool' filter 對應）
reg('珍寶配件', (st, idx) => {
  st = addLog(st, '珍寶配件：從牌庫選最多 5 張寶可夢道具加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Tool',
    minCount: 0, maxCount: 5,
    effectKey: 'search-generic-to-hand',
  });
});

// v2.993：私下版本通用 resolver — 選到的卡加入手牌、重洗、addPrivateLog（自己看到名稱、對手看計數）
// 用於卡面「沒寫『給對手看過』」的搜尋類效果（如：啪咚猴 衝衝鼓）。
regR('search-generic-to-hand-private', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) {
    return addLog(updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) })),
      '牌庫搜尋：未選擇任何卡（牌庫已重洗）', idx);
  }
  const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
  const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  st = addPrivateLog(st,
    `搜到：${names} 加入手牌（牌庫已重洗）`,
    `搜到 ${chosen.length} 張卡加入手牌（牌庫已重洗）`,
    idx);
  return updatePlayer(st, idx, (p) => {
    const picked = p.deck.filter(c => iids.includes(c.iid));
    const rest = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, deck: shuffle(rest), hand: [...p.hand, ...picked] };
  });
});

// 通用 resolver（公開）：選到的卡加入手牌、重洗牌庫、log 卡名
regR('search-generic-to-hand', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) {
    return addLog(updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) })),
      '牌庫搜尋：未選擇任何卡（牌庫已重洗）', idx);
  }
  const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
  const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v2.993：所有此 resolver 的 caller 卡面都寫「給對手看過」→ 公開揭示卡名（Iron Rule 8）
  // 影響：戰鬥鑼、寶可平板、火箭隊的拉姆達、珍寶配件、王者呼聲（竹蘭的尖牙陸鯊）
  st = addLog(st, `搜到：${names} 加入手牌（牌庫已重洗）`, idx);
  return updatePlayer(st, idx, (p) => {
    const picked = p.deck.filter(c => iids.includes(c.iid));
    const rest = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, deck: shuffle(rest), hand: [...p.hand, ...picked] };
  });
});

// ── 能量輸送（Item / MC 639）── 從牌庫選 1 張基本能量加手牌（給對手看）+ 重洗
// v2.165：實裝（之前未實裝；火箭隊的烏鴉頭頭 preset 用）
//   卡面：「從自己的牌庫選擇1張基本能量卡，在給對手看過後加入手牌。並且重洗牌庫。」
// 與 能量輸送PRO 差異：本卡只搜 1 張、不需要不同屬性、log 強制公開（卡面要求「給對手看過」）
reg('能量輸送', (st, idx, pool) => {
  st = addLog(st, '能量輸送：從牌庫選 1 張基本能量加入手牌（給對手看）', idx);
  // v2.993：卡面寫「選 1 張」mandatory；牌庫無基本能量時允許 Pass
  const hasBE = st.players[idx].deck.some(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card?.subtype === 'Basic';
  });
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy',
    minCount: 0, maxCount: 1,
    effectKey: 'energy-transfer-search',
  });
});
regR('energy-transfer-search', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) {
    return addLog(updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) })),
      '能量輸送：未選擇任何能量（牌庫已重洗）', idx);
  }
  const picked = st.players[idx].deck.filter(c => iids.includes(c.iid));
  const pickedNames = picked.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v2.993：能量輸送卡面寫「在給對手看過後加入手牌」→ 公開揭示（Iron Rule 8）
  st = addLog(st, `能量輸送：搜到 ${pickedNames} 加入手牌`, idx);
  return updatePlayer(st, idx, (p) => {
    const pickedIids = new Set(iids);
    const pickedInDeck = p.deck.filter(c => pickedIids.has(c.iid));
    const rest = p.deck.filter(c => !pickedIids.has(c.iid));
    return { ...p, deck: shuffle(rest), hand: [...p.hand, ...pickedInDeck] };
  });
});

// ── 能量輸送PRO（Item） ── 從牌庫選任意張數不同屬性基本能量加手牌 ──────
reg('能量輸送PRO', (st, idx) => {
  st = addLog(st, '能量輸送PRO：從牌庫選任意張數基本能量加手牌（同屬只取 1 張）', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy',
    minCount: 0, maxCount: 8,
    effectKey: 'energy-pro-search',
  });
});
regR('energy-pro-search', (st, idx, iids, _params, pool) => {
  if (iids.length === 0) {
    return addLog(updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) })),
      '能量輸送PRO：未選擇任何能量（牌庫已重洗）', idx);
  }
  // 依「卡名」去重（基本能量名唯一對應屬性，例：基本【雷】能量）
  const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
  const seen = new Set<string>();
  const kept: CardInstance[] = [];
  const dupes: CardInstance[] = [];
  for (const c of chosen) {
    const nm = pool.get(c.cardId)?.name ?? '';
    if (seen.has(nm)) { dupes.push(c); continue; }
    seen.add(nm);
    kept.push(c);
  }
  const keptNames = kept.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v6.097 修：卡面（SV7a 11082）「從自己的牌庫選擇任意數量的各不同屬性的基本能量卡各1張，
  //   **在給對手看過後**加入手牌。並且重洗牌庫。」→ 必須**公開**揭示卡名，原本用 addPrivateLog
  //   （對手只看得到張數）違反站規；姊妹卡「能量輸送」本來就是公開的，兩張原本不一致。
  st = addLog(st, `能量輸送PRO：搜到 ${keptNames}（${kept.length} 張）加入手牌`, idx);
  if (dupes.length > 0) {
    st = addLog(st, `（同屬重複 ${dupes.length} 張放回牌庫）`, idx);
  }
  return updatePlayer(st, idx, (p) => {
    const keptIids = new Set(kept.map(c => c.iid));
    const pickedInDeck = p.deck.filter(c => keptIids.has(c.iid));
    const rest = p.deck.filter(c => !keptIids.has(c.iid));
    return { ...p, deck: shuffle(rest), hand: [...p.hand, ...pickedInDeck] };
  });
});

// ── 水蓮的照顧（Supporter） ── 棄牌區選寶可夢（非 rule-box）+ 基本能量合計最多 3 張
regG('水蓮的照顧', (st, idx, pool) => {
  return st.players[idx].discard.some(c => {
    const card = pool.get(c.cardId);
    if (!card) return false;
    // ⭐⭐⭐v6.403 判準修正：卡面是「擁有規則的寶可夢」除外，不是「ex」除外。
    //   ⚠ 這道 gate 必須與 selection-filter 的 'PokemonNonExOrBasicEnergy' **同一份判準**，
    //     否則會出現「gate 放行但 picker 沒有候選」的 pendingStuckEmpty（安慰劑線索①）。
    if (card.supertype === 'Pokemon' && !isRulePokemon(card)) return true;
    if (card.supertype === 'Energy' && card.subtype === 'Basic') return true;
    return false;
  });
});
reg('水蓮的照顧', (st, idx) => {
  st = addLog(st, '水蓮的照顧：從棄牌區選寶可夢（不含 ex）+ 基本能量合計最多 3 張加手牌', idx);
  return withPending(st, {
    type: 'discard-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'PokemonNonExOrBasicEnergy',
    minCount: 0, maxCount: 3,
    effectKey: 'discard-to-hand',
  });
});

// ── 寶可夢旋風回收機（Item） ── 選 1 自己場上寶可夢 → 本體+附加全放回手牌
regG('寶可夢旋風回收機', (st, idx, pool) => {
  const p = st.players[idx];
  // >>> v6537-vortex-calm-ground
  // ⭐v6.537：美納斯｜平穩境地「對手的場上寶可夢與那隻寶可夢身上附加的卡，全部無法放回手牌」
  //   ⇒ 對手（相對於我）有生效中的平穩境地時，卡面唯一的效果完全無法執行 ⇒ 不能使用（判準①，官方 L805／L819 物品同型）。
  //   這是依平穩境地卡面與判準①的類推，官方沒有這張卡的直接 Q&A。
  if (_calmGroundBlocks(st, idx, pool)) return false;
  // <<< v6537-vortex-calm-ground
  // 只有 active 且備戰空 → 不可打（否則場上就沒有寶可夢）
  // 只要備戰 >= 1（或 active 有且備戰也有），就可用
  if (!p.active && p.bench.length === 0) return false;
  if (p.active && p.bench.length === 0) return false; // 只有 active，回收了就沒了
  if (!p.active && p.bench.length > 0) return true;   // 只有備戰
  return true;                                         // active + bench 皆有
});
reg('寶可夢旋風回收機', (st, idx) => {
  const p = st.players[idx];
  const all = [...(p.active ? [p.active] : []), ...p.bench];
  // 若備戰空而只有 active → 不應進入此函式（guard 應攔下）。仍做防禦：只列備戰
  const validIids = (p.bench.length === 0)
    ? []
    : all.map(c => c.iid);
  st = addLog(st, '寶可夢旋風回收機：選 1 隻自己場上的寶可夢放回手牌（含附加卡）', idx);
  return withPending(st, {
    type: 'heal-target',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: '', minCount: 1, maxCount: 1,
    params: { validIids },
    effectKey: 'wind-vortex-return',
  });
});
regR('wind-vortex-return', (st, idx, iids, _params, pool) => {
  const targetIid = iids[0];
  if (!targetIid) return st;
  // ⭐v6.537：防時間差（打出後到選擇之間盤面變化）—— 同一份述詞，擋下時什麼都不做
  if (_calmGroundBlocks(st, idx, pool)) return addLog(st, '寶可夢旋風回收機：對手場上有【平穩境地】，無法放回手牌', idx);
  const p = st.players[idx];
  const isActive = p.active?.iid === targetIid;
  const target = isActive ? p.active! : p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const tName = pool.get(target.cardId)?.name ?? '?';
  // 重置為純淨狀態（清除傷害、狀態、旗標、能量、道具、進化棧）
  // v5.705：主體與附加卡全部裸化成乾淨卡牌（中央白名單）
  const returning: CardInstance[] = [
    toBareCard(target),
    ...target.energyAttached.map(toBareCard),
    ...getAllAttachedTools(target).map(toBareCard),
    ...(target.evolvedFromStack ?? []).map(toBareCard),
  ];
  const s = addLog(st, `寶可夢旋風回收機：將 ${tName} 與附加的 ${returning.length - 1} 張卡放回手牌`, idx);
  return updatePlayer(s, idx, pp => ({
    ...pp,
    active: isActive ? null : pp.active,
    bench: isActive ? pp.bench : pp.bench.filter(c => c.iid !== targetIid),
    hand: [...pp.hand, ...returning],
  }));
});

// ── 阿克羅瑪的執著（Supporter） ── 從牌庫選競技場卡 + 能量卡各 1 張加手牌
// >>> v6668-selection-groups
// ⭐v6.668：同一個視窗自由選（akuroma-step1／2 保留給舊 pending）
reg('阿克羅瑪的執著', (st, idx) => openGroupedDeckSearch(st, idx, {
  label: '阿克羅瑪的執著',
  groups: [
    { label: '【競技場】', filter: 'Stadium' },
    { label: '【能量】', filter: 'Energy' },
  ],
}));
// <<< v6668-selection-groups
regR('akuroma-step1-stadium', (st, idx, iids, _params, pool) => {
  let s = st;
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    // v2.993：卡面寫「給對手看過」→ 公開揭示（Iron Rule 8）
    s = addLog(s, `阿克羅瑪的執著：搜到 ${names}（競技場）加入手牌`, idx);
    s = updatePlayer(s, idx, (p) => {
      const picked = p.deck.filter(c => iids.includes(c.iid));
      const rest = p.deck.filter(c => !iids.includes(c.iid));
      return { ...p, deck: rest, hand: [...p.hand, ...picked] };
    });
  } else {
    s = addLog(s, '阿克羅瑪的執著：未選擇競技場卡', idx);
  }
  // Step 2
  s = addLog(s, '阿克羅瑪的執著：步驟 2／2 — 從牌庫選 1 張能量卡加手牌', idx);
  // v2.993：卡面寫「各 1 張」mandatory；牌庫無能量卡時允許 Pass
  const hasEnergy = s.players[idx].deck.some(c => pool.get(c.cardId)?.supertype === 'Energy');
  return withPending(s, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy',
    minCount: 0, maxCount: 1,
    effectKey: 'akuroma-step2-energy',
  });
});
regR('akuroma-step2-energy', (st, idx, iids, _params, pool) => {
  let s = st;
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    // v2.993：卡面寫「給對手看過」→ 公開揭示（Iron Rule 8）
    s = addLog(s, `阿克羅瑪的執著：搜到 ${names}（能量）加入手牌`, idx);
    s = updatePlayer(s, idx, (p) => {
      const picked = p.deck.filter(c => iids.includes(c.iid));
      const rest = p.deck.filter(c => !iids.includes(c.iid));
      return { ...p, deck: rest, hand: [...p.hand, ...picked] };
    });
  } else {
    s = addLog(s, '阿克羅瑪的執著：未選擇能量卡', idx);
  }
  // 最後重洗牌庫
  return updatePlayer(s, idx, (p) => ({ ...p, deck: shuffle(p.deck) }));
});

// ── 百萬噸吹風機（Item） ── 丟棄對手所有道具 + 特殊能量 + 場上競技場 ────
// ⭐v6.771（站長 2026-12-27 判定第 33 題，取代 v6.532）：對手只剩緊張感／融合為雪的寶可夢身上有東西時也可以使用，但丟不掉
regTrainerTargetOptions('百萬噸吹風機', 'item', (st, idx, pool) => {
  const opp = st.players[(1 - idx) as 0 | 1];
  // v3.20 多重轉接：getAllAttachedTools 含全部道具
  const has = [...(opp.active ? [opp.active] : []), ...opp.bench].filter(c => getAllAttachedTools(c).length > 0
    || c.energyAttached.some(e => pool.get(e.cardId)?.subtype === 'Special'));
  return {
    validIids: [...has.map(c => c.iid), ...(st.activeStadium ? ['stadium'] : [])],
    immuneIids: has.filter(c => _gustImmuneTrainer(st, (1 - idx) as 0 | 1, c, pool)).map(c => c.iid),
  };
});
regG('百萬噸吹風機', (st, idx, pool) => trainerTargets('百萬噸吹風機', st, idx, pool).validIids.length > 0);
reg('百萬噸吹風機', (st, idx, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  const opp = st.players[dIdx];

  // 收集要丟棄的道具與特殊能量
  const removedTools: CardInstance[] = [];
  const removedSpecials: CardInstance[] = [];
  const toolNames: string[] = [];
  const specialNames: string[] = [];
  const immuneNames: string[] = [];   // ⭐v6.532 緊張感／融合為雪
  const stripOne = (c: CardInstance | null): CardInstance | null => {
    if (!c) return c;
    // ⭐v6.532：斧牙龍｜緊張感／浩大鯨ex｜融合為雪「不會受到那個效果的影響」⇒ 身上的道具與特殊能量留著
    if (_gustImmuneTrainer(st, dIdx, c, pool)) {
      // 只有身上真的有會被丟的卡才說明（審查 v6.532 P3-3：否則玩家以為沒生效是 bug）
      if (getAllAttachedTools(c).length > 0 || c.energyAttached.some(e => pool.get(e.cardId)?.subtype === 'Special')) immuneNames.push(pool.get(c.cardId)?.name ?? '?');
      return c;
    }
    // v3.20 多重轉接：把 toolAttached 與 extraTools 全部丟棄
    for (const t of getAllAttachedTools(c)) {
      removedTools.push(t);
      toolNames.push(pool.get(t.cardId)?.name ?? '?');
    }
    const keptEnergies: CardInstance[] = [];
    for (const e of c.energyAttached) {
      if (pool.get(e.cardId)?.subtype === 'Special') {
        removedSpecials.push(e);
        specialNames.push(pool.get(e.cardId)?.name ?? '?');
      } else {
        keptEnergies.push(e);
      }
    }
    return { ...c, toolAttached: undefined, extraTools: [], energyAttached: keptEnergies };
  };
  const newOppActive = stripOne(opp.active);
  const newOppBench = opp.bench.map(b => stripOne(b)).filter((x): x is CardInstance => !!x);
  const players = [...st.players] as [PlayerState, PlayerState];
  players[dIdx] = {
    ...opp,
    active: newOppActive,
    bench: newOppBench,
    discard: [...opp.discard, ...removedTools, ...removedSpecials],
  };
  let s: GameState = { ...st, players };
  if (toolNames.length > 0) {
    s = addLog(s, `百萬噸吹風機：丟棄對手 ${toolNames.length} 張道具（${toolNames.join('、')}）`, idx);
  }
  if (specialNames.length > 0) {
    s = addLog(s, `百萬噸吹風機：丟棄對手 ${specialNames.length} 張特殊能量（${specialNames.join('、')}）`, idx);
  }
  for (const nm of immuneNames) s = addLog(s, `百萬噸吹風機：${nm} 不受對手物品卡的效果影響（身上的道具與特殊能量留著）`, idx);
  // 丟棄場上的競技場（v2.244：丟回擁有者棄牌堆）
  if (s.activeStadium) {
    const stadName = pool.get(s.activeStadium.cardId)?.name ?? '?';
    s = discardActiveStadium(s, idx);
    s = addLog(s, `百萬噸吹風機：丟棄場上的競技場 ${stadName}`, idx);
  }
  if (toolNames.length === 0 && specialNames.length === 0) {
    // 若連 stadium 都沒有，由 guard 攔下；進到這裡表示只有 stadium 被丟，已 log 過
  }
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// Wave 42 — 「竹蘭的烈咬陸鯊EX」JP meta 牌組實裝（v1.97）
//
// 項目：
//   1. 竹蘭的烈咬陸鯊ex｜螺旋俯衝  — 100 + 抽到滿 6
//   2. 竹蘭的烈咬陸鯊ex｜龍之爆發  — 260 + 自己全丟能量
//   3. 竹蘭的尖牙陸鯊｜王者呼聲    — 特性，搜 1 張「竹蘭的」寶可夢到手牌
//   4. 竹蘭的圓陸鯊｜岩石投擲      — 20 不計算抵抗力（v4.495 修正：弱點仍算）
//   5. 竹蘭的羅絲雷朵｜輝煌聲援    — 被動特性，場上時「竹蘭的」寶可夢招式 +30
//   6. 竹蘭的花岩怪｜激怒咒詛      — 備戰「竹蘭的」×10，不計算弱點（v4.495 修正：抵抗力仍算）
//   7. 力量蛋白飲（Item）            — 本回合 [鬥] 寶可夢招式 +30（player flag）
//   8. 戰鬥鑼（Item）                 — 搜 1 張 [鬥] 基礎寶可夢 或 基本【鬥】能量到手牌
//   9. 寶可平板（Item）              — 搜 1 張「非擁有規則」寶可夢到手牌
//   10. 竹蘭的力量負重（道具）       — 「竹蘭的」寶可夢 HP +70（已由 TOOL_HP_BONUS 處理）
//   11. 火箭隊的拉姆達（Supporter）  — 搜 1 張訓練家卡到手牌
//   12. 硬岩【鬥】能量（特殊能量）   — 屬性：鬥（免疫效果延後）
// ══════════════════════════════════════════════════════════════════════════════

// ── 1. 螺旋俯衝 — 100 傷害 + 抽到滿 6 ────────────────────────────────────────
// v2.22：卡名統一（pool.ts loadSet strip <>），只登錄純名稱即可
// v5.509：抽牌移到 regPre（傷害前）— 先補滿手牌再結算傷害/氣絕/拿獎，避免氣絕自動拿獎(進手牌)使抽牌少1張。
//   傷害仍回 100 走引擎（保留竹蘭的羅絲雷朵 +30 等 PASSIVE_ATTACK_BONUS / 弱抗）。
regPre('竹蘭的烈咬陸鯊ex|螺旋俯衝', (state, aIdx, pool, action) => {
  const _chosenIids = action?.discardedEnergyIids;
  const _choseYes = _chosenIids === undefined ? true : _chosenIids.length >= 1;
  if (!_choseYes) return { state: addLog(state, '螺旋俯衝：選擇「否」 — 跳過抽牌', aIdx), damage: 100 };
  return { state: drawToHandPost(6, '螺旋俯衝')(state, aIdx, pool), damage: 100 };
});

// ── 2. 龍之爆發 — 260 傷害 + 自己全部能量丟棄 ─────────────────────────────
regPost('竹蘭的烈咬陸鯊ex|龍之爆發', selfDiscardAllEnergyPost('龍之爆發'));

// ── 3. 竹蘭的尖牙陸鯊｜王者呼聲（特性）──────────────────────────────────────
// 每回合 1 次（ABILITY_USED 一次性規則由 engine 管控）：從牌庫選 1 張「竹蘭的」寶可夢加手牌。
regA('竹蘭的尖牙陸鯊', 0, (st, idx, pool) => {
  const p = st.players[idx];
  if (p.deck.length === 0) return rejectAbilityUse(st, '王者呼聲：牌庫為空', idx);
  
  st = addLog(st, '王者呼聲：從牌庫搜尋 1 張「竹蘭的」寶可夢加入手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'CynthiaPokemon',
    minCount: 0, maxCount: 1,
    effectKey: 'search-generic-to-hand',
  });
});

// ── 4. 竹蘭的圓陸鯊｜岩石投擲 — 20 傷害（v4.495 改 skipResistancePre — 不計算抵抗力，弱點仍算）
//   玩家回報修補：原本誤套 skipWeakRes 連弱點也忽略，攻擊喵喵ex 沒套 ×2。卡面只說「不計算抵抗力」。
regPre('竹蘭的圓陸鯊|岩石投擲', skipResistancePre(20, '岩石投擲'));

// ── 5. 輝煌聲援（被動）— 上面 PASSIVE_ATTACK_BONUS 已登記，不需 regA ────────
// 被動特性在 engine 傷害計算時自動掃場觸發，不透過 ABILITY_EFFECTS。

// ── 6. 竹蘭的花岩怪｜激怒咒詛 —————————————————————————————————————
// 基礎傷害 0，對方戰鬥寶可夢每張自己備戰「竹蘭的」寶可夢的傷害指示物 +10；卡面「這個招式的傷害不計算弱點。」
// v2.22：卡名統一（pool.ts loadSet strip <>），只登錄純名稱即可
// v4.495：卡面只說「不計算弱點」（抵抗力仍計算）— 從 skipWeakRes 改為 skipWeakness
regPre('竹蘭的花岩怪|激怒咒詛', (state, aIdx, pool, _action) => {
  const p = state.players[aIdx];
  let totalMarkers = 0;
  for (const b of p.bench) {
    const card = pool.get(b.cardId);
    if (card?.name.includes('竹蘭的')) {
      // 以 10 為單位計數（傷害指示物每顆 10 HP）
      totalMarkers += damageCounterCount(b);
    }
  }
  const damage = totalMarkers * 10;
  const s = addLog(state, `激怒咒詛：備戰「竹蘭的」寶可夢傷害指示物合計 ${totalMarkers} 顆 → ${damage} 傷害（不計算弱點）`, aIdx);
  return { state: s, damage, skipWeakness: true };
});

// ── 7. 力量蛋白飲（Item）— 本回合自己 [鬥] 寶可夢招式傷害 +30 ──────────────
regG('力量蛋白飲', () => true);
reg('力量蛋白飲', (st, idx) => {
  st = addLog(st, '力量蛋白飲：本回合自己的【鬥】寶可夢招式傷害 +30', idx);
  return updatePlayer(st, idx, p => ({
    ...p,
    damageBoostFightingThisTurn: (p.damageBoostFightingThisTurn ?? 0) + 30,
  }));
});

// ── 8. 戰鬥鑼（Item）— 搜 1 張 [鬥] 基礎寶可夢 或 基本【鬥】能量 ───────────
reg('戰鬥鑼', (st, idx) => {
  st = addLog(st, '戰鬥鑼：從牌庫選 1 張 [鬥] 基礎寶可夢 或 基本【鬥】能量加入手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'FightingBasicOrFightingEnergy',
    minCount: 0, maxCount: 1,
    effectKey: 'search-generic-to-hand',
  });
});

// ── 9. 寶可平板（Item）— 搜 1 張「非擁有規則」寶可夢 ─────────────────────
// 「擁有規則」= ex / VMAX / VSTAR / TAG TEAM 等。MVP 以 subtype==='ex' 或 name 尾 ex/EX 判定。
reg('寶可平板', (st, idx) => {
  st = addLog(st, '寶可平板：從牌庫選 1 張「非擁有規則」寶可夢加入手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'PokemonNonRule',
    minCount: 0, maxCount: 1,
    effectKey: 'search-generic-to-hand',
  });
});

// ── 10. 竹蘭的力量負重（道具）— TOOL_HP_BONUS 提供 +70 HP；
//        attach resolver 由 TOOL_* 自動登記區塊統一註冊 toolAttachEffect。 ────────

// ── 11. 火箭隊的拉姆達（Supporter）— v5.728 移除此處重複死碼；生效版實裝在下方
//        「搜任意 1 張訓練家加手牌」(filter AnyTrainer + search-pokemon-to-hand)。

// ── 12. 硬岩【鬥】能量 — 屬性：鬥（已由 engine SPECIAL_ENERGY_TYPES 處理） ──
// 補充：卡面另有「附著此能量的寶可夢不會受到對手寶可夢招式的效果的影響」，
// 這個 effect-immunity 子句目前暫未實裝，後續獨立一波處理（需在 ATTACK_POST / status / flag 套用前判斷）。

// 魔靈多龍牌組 Wave 43（黑夜魔靈 咒詛炸彈 / 多龍奇 / 願增猿 / 喵喵ex / 特殊紅牌 / 阿蜜的目光）
// — v2.65 搬到 effects/cards/maroon_dragon_deck.ts。side-effect import 見本檔頂部。
// BENCH_PLACE_TRIGGERS Map 實例亦一併搬到 _shared，本檔 re-export 給 engine.ts 使用。

// 白蕾雅：已搬遷到 ./effects/cards/white_lily_akamatsu.ts（v2.05）
// 莉莉艾的珍珠（Pokemon Tool）— v2.09 搬到 effects/cards/tools.ts
// Wave 44（胡地 + 瑪俐的長毛巨魔ex 兩組預組）— v2.64 搬到 effects/cards/abra_mawile_deck.ts

// ══════════════════════════════════════════════════════════════════════════════
// v2.22 新增：6 張卡
//   - 改造之錘（Item）—— 丟對手 1 隻寶可夢身上的 1 張特殊能量
//   - 小光（Supporter）—— 依序搜尋 1 基礎/1 一階進化/1 二階進化加手牌
//   - 鬥子（Supporter）—— 搜尋 1 進化寶可夢 + 1 能量加手牌
//   - 對戰圓形競技場（Stadium）—— 被動：備戰免於對手招式/特性放指示物（BENCH_PROTECTION_STADIUMS）
//   - 富裕能量（ACE SPEC Special Energy）—— 從手牌附加時抽 4
//   - 感應【超】能量（Special Energy）—— 附加到【超】寶可夢時搜尋至多 2 隻基礎【超】到備戰
// ══════════════════════════════════════════════════════════════════════════════

// ── 改造之錘（Item） ─────────────────────────────────────────────────────────
// 卡面：從對手任一隻寶可夢身上丟棄 1 張特殊能量。
// Guard：對手場上（含出場 + 備戰）至少 1 隻寶可夢附有特殊能量。
// UI：opp-poke-choose 並用 validIids 只顯示有特殊能量的寶可夢。
// Resolver：把該寶可夢身上「最後一張」特殊能量丟到對手棄牌區。
// ⭐v6.528 官方 Q&A（PTCG_RULES L1688，改造之錘 × 斧牙龍｜緊張感）：「特性『緊張感』處於有效狀態的對手的斧牙龍附有『夜光能量』時，
//   可以使用物品卡『改造之錘』將斧牙龍身上附加的『夜光能量』丟棄嗎？」「不可以。」
//   ⭐v6.771（站長 2026-12-27 判定第 33 題）：那條 Q&A 只說「丟不掉」⇒ 免疫的寶可夢可以選、丟不掉；只剩牠們時也可以使用。
regTrainerTargets('改造之錘', 'item', 'field', (pk, pool) => pk.energyAttached.some(e => {
  const c = pool.get(e.cardId);
  return c?.supertype === 'Energy' && c.subtype === 'Special';
}));
regG('改造之錘', (st, idx, pool) => trainerTargets('改造之錘', st, idx, pool).validIids.length > 0);
reg('改造之錘', (st, idx, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  const t = trainerTargets('改造之錘', st, idx, pool);
  if (t.validIids.length === 0) return addLog(st, '改造之錘：對手場上沒有特殊能量', idx);
  const s = addLog(st, '改造之錘：選 1 隻對手附有特殊能量的寶可夢丟棄 1 張特殊能量', idx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: idx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'reform-hammer-discard',
    params: { includeActive: true, ...trainerTargetParams('改造之錘', t) },
  });
});
// v5.423 Rule 7：原本選完寶可夢後自動丟末尾特殊能量 → 一隻身上有多種特殊能量時玩家無法選。
//   改成第二段 active-energy-discard（targetIid + validIids 只列特殊能量）讓玩家挑哪張。
//   參照粉碎之錘 crush-hammer 兩段範式，差別：只篩特殊能量。
regR('reform-hammer-discard', (st, idx, iids, _params, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  const targetIid = iids[0];
  if (!targetIid) return st;
  const dp = st.players[dIdx];
  const target = dp.active?.iid === targetIid
    ? dp.active
    : dp.bench.find(c => c.iid === targetIid) ?? null;
  if (!target) return st;
  // ⭐v6.771：盤面重算；不受對手物品卡效果影響的寶可夢（緊張感／融合為雪）⇒ 丟不掉
  const _imm = immuneTargetPick(st, idx, iids, trainerTargetParams('改造之錘', trainerTargets('改造之錘', st, idx, pool)), pool, '改造之錘', '特殊能量不會被丟棄');
  if (_imm) return _imm;
  // 列出該寶可夢身上所有「特殊能量」的 iid（一隻可能附多種不同特殊能量）
  const specialIids = target.energyAttached
    .filter(e => { const c = pool.get(e.cardId); return c?.supertype === 'Energy' && c.subtype === 'Special'; })
    .map(e => e.iid);
  if (specialIids.length === 0) {
    const tn = pool.get(target.cardId)?.name ?? '?';
    return addLog(st, `改造之錘：${tn} 身上沒有特殊能量`, idx);
  }
  const tn = pool.get(target.cardId)?.name ?? '?';
  const s = addLog(st, `改造之錘：選擇 ${tn} 身上要丟棄的 1 張特殊能量`, idx);
  // 第二段 picker：active-energy-discard 指向該對手寶可夢，validIids 只列特殊能量
  return withPending(s, {
    type: 'active-energy-discard',
    actorIdx: idx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'reform-hammer-energy-pick',
    params: { targetIid, validIids: specialIids, titleOverride: '選擇要丟棄的對手特殊能量' },
  });
});
// v5.423 第二段：玩家在選定寶可夢身上挑 1 張特殊能量丟棄
regR('reform-hammer-energy-pick', (st, idx, iids, params, pool) => {
  const energyIid = iids[0];
  const targetIid = params?.targetIid as string | undefined;
  if (!energyIid || !targetIid) return st;
  const dIdx = (1 - idx) as 0 | 1;
  const dp = st.players[dIdx];
  const target = dp.active?.iid === targetIid
    ? dp.active
    : dp.bench.find(c => c.iid === targetIid) ?? null;
  if (!target) return st;
  const removed = target.energyAttached.find(e => e.iid === energyIid);
  if (!removed) return st;
  // 防呆：只允許丟特殊能量（picker 已篩，再驗一層）
  const rc = pool.get(removed.cardId);
  if (!(rc?.supertype === 'Energy' && rc.subtype === 'Special')) return st;
  const energyName = rc?.name ?? '特殊能量';
  const targetName = pool.get(target.cardId)?.name ?? '?';
  const s = addLog(st, `改造之錘：丟棄 ${targetName} 身上的特殊能量（${energyName}）`, idx);
  return updatePlayer(s, dIdx, p => {
    const updated = { ...target, energyAttached: target.energyAttached.filter(e => e.iid !== energyIid) };
    return {
      ...p,
      active: p.active?.iid === targetIid ? updated : p.active,
      bench: p.bench.map(c => c.iid === targetIid ? updated : c),
      discard: [...p.discard, removed],
    };
  });
});

// ── 小光（Supporter） ───────────────────────────────────────────────────────
// 卡面：從你的牌庫搜尋 1 張基礎寶可夢、1 張進化一階寶可夢、1 張進化二階寶可夢，
//      展示給對手後加進手牌，並重洗牌庫。
// 實裝：⭐v6.668 起同一個視窗自由選三組（openGroupedDeckSearch，每組 0～1 張，最後重洗一次）。
//      下方 koharu-phase1～3（舊的三段鏈）只保留給部署當下還停在舊 pending 的對局。
// >>> v6668-selection-groups
// ⭐v6.668（玩家建議）：改成同一個視窗自由選三組（openGroupedDeckSearch）；下方 koharu-phase1～3 保留給部署當下還停在舊 pending 的對局。
reg('小光', (st, idx) => openGroupedDeckSearch(st, idx, {
  label: '小光',
  groups: [
    { label: '【基礎】', filter: 'Basic' },
    { label: '【1階進化】', filter: 'Stage1' },
    { label: '【2階進化】', filter: 'Stage2' },
  ],
}));
// <<< v6668-selection-groups
regR('koharu-phase1', (st, idx, iids, _params, pool) => {
  // 第 1 階段：Basic
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `小光（基礎）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '小光（基礎）：未選擇', idx);
  }
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Stage1',
    minCount: 0, maxCount: 1,
    effectKey: 'koharu-phase2',
  });
});
regR('koharu-phase2', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `小光（進化一階）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '小光（進化一階）：未選擇', idx);
  }
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Stage2',
    minCount: 0, maxCount: 1,
    effectKey: 'koharu-phase3',
  });
});
regR('koharu-phase3', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `小光（進化二階）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '小光（進化二階）：未選擇', idx);
  }
  // 三階段結束後重洗牌庫
  return updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) }));
});

// ── 鬥子（Supporter） ───────────────────────────────────────────────────────
// 卡面：從你的牌庫搜尋 1 張進化寶可夢 + 1 張能量卡，展示後加進手牌並重洗牌庫。
// >>> v6668-selection-groups
// ⭐v6.668：同一個視窗自由選（touko-phase1／2 保留給舊 pending）
reg('鬥子', (st, idx) => openGroupedDeckSearch(st, idx, {
  label: '鬥子',
  groups: [
    { label: '【進化】', filter: 'EvolutionPokemon' },
    { label: '【能量】', filter: 'Energy' },
  ],
}));
// <<< v6668-selection-groups
regR('touko-phase1', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `鬥子（進化寶可夢）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '鬥子（進化寶可夢）：未選擇', idx);
  }
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy',
    minCount: 0, maxCount: 1,
    effectKey: 'touko-phase2',
  });
});
regR('touko-phase2', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `鬥子（能量）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '鬥子（能量）：未選擇', idx);
  }
  return updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) }));
});

// ── 對戰圓形競技場（Stadium） ─────────────────────────────────────────────────
// 純被動：雙方備戰寶可夢不會因對手的招式與特性被放置傷害指示物。
// 放置走 engine PLAY_TRAINER/Stadium 分支；無需 reg(TRAINER_EFFECTS)。
// 被動 gate 在 stadiums.ts 的 BENCH_PROTECTION_STADIUMS 集合，所有 bench-damage resolver
// 都已經在觸發點呼叫 isBenchProtected(state, pool) 跳過傷害放置。

// 富裕能量 / 感應【超】能量 hooks 已搬到 effects/cards/energy_cards.ts（v2.66）。

// ══════════════════════════════════════════════════════════════════════════════
// v2.35：火箭隊的超夢ex / 猛雷鼓ex 兩組預組新卡的 effects（已全部實裝）
//
// 演進歷史：
//   v2.35：建立兩組 preset 卡表 + 大部分 effect 實裝；4 個 ability 與 1 個 stub
//          tool 留 known-gap stub（純 log 不阻塞遊戲）。
//   v2.57：把 4 個 known gap ability 全部補完：
//          - 操陷蛛｜充能 → regA（10462 起）
//          - 急凍鳥｜抵抗之幕 → PASSIVE_IMMUNITY hook（163/246/250）
//          - 莉莉艾的皮皮ex｜妖精領域 → 弱點覆寫 hook（215 + engine.ts:2479）
//          - 超夢ex｜力量抑制者 → engine ATTACK gate（engine.ts:2302）
//          擦除球（PRE_DISCARD_CHOICE 丟能）+ 謎擬Ｑ｜扮晶晶酒（copy-attack）也補完。
//   v2.52/v2.56：寶可裝置3.0 完整實裝（牌庫頂 7 → 選 1 張支援者，10618 起）。
//   v2.63 Bug C：力量抑制者 gate 細節調整（含戰鬥場計入 4 隻）。
//
// 故本檔案 10148-10170 行的「known gap」inventory comment 已在 v2.258 清掉。
// 若未來再新增類似批次卡表，記得別重複「inventory comment」pattern：
// 那種大塊註解很快就過時，演進歷史寫到對應 reg 旁邊更耐用。
// ══════════════════════════════════════════════════════════════════════════════

// 火箭隊能量 hook 已搬到 effects/cards/energy_cards.ts（v2.66）。

// ---- 火箭隊的接收器（Item）- 搜「火箭隊」Supporter 加手牌 ------------------
reg('火箭隊的接收器', (st, idx) => {
  st = addLog(st, '火箭隊的接收器：從牌庫選 1 張「火箭隊」支援者加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'RocketSupporter',
    minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',   // 復用（與 Pokemon 搜尋同機制：加手牌+洗牌）
  });
});

// ---- 火箭隊的雅典娜（Supporter）- 抽到 5（若全場都是火箭隊則抽到 8）----------
// ⭐ v6.127 官方判準（PTCG_RULES.md）：**效果完全無法執行時，訓練家卡／特性不能使用**。
//   L805 電氣發生器（備戰無雷寶）「不可以」／L819 野餐籃（雙方無傷害指示物）「不可以」／
//   L821 電氣發生器（牌庫0）「不可以」／L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以」。
//   ⚠ 招式不同：L1578 鐵斑葉｜補全之網 棄牌區只有1張仍「可以」使用（效果不發動即可）。
// 卡面「從牌庫抽卡直到自己的手牌滿5張（全『火箭隊的』寶可夢則8張）為止」
//   → 手牌已達標或牌庫空＝抽 0 張。⚠ gate 時這張卡還在手上，要 −1。
regG('火箭隊的雅典娜', (st, idx, pool) => {
  const p = st.players[idx];
  const field = [...(p.active ? [p.active] : []), ...p.bench];
  const allRocket = field.length > 0 && field.every(c => isRocketTeamPokemonCard(pool.get(c.cardId)));
  return (p.hand.length - 1) < (allRocket ? 8 : 5);
});
reg('火箭隊的雅典娜', (st, idx, pool) => {
  const p = st.players[idx];
  const field = [...(p.active ? [p.active] : []), ...p.bench];
  const allRocket = field.length > 0 && field.every(c => isRocketTeamPokemonCard(pool.get(c.cardId)));
  const target = allRocket ? 8 : 5;
  const toDraw = Math.max(0, target - p.hand.length);
  return drawCards(st, idx, toDraw, n => `火箭隊的雅典娜：抽 ${n} 張（手牌 ${p.hand.length + n} 張）`);
});

// ---- 火箭隊的蘭斯（Supporter）- 搜最多 3 張基礎火箭隊寶可夢 ------------------
//   備註：卡面「先攻玩家的最初回合也可使用」— engine 的 isFirstTurn supporter gate
//   會呼叫 canPlaySupporterOnFirstTurn(card) 檢查 rulesText 是否包含
//   「先攻玩家的最初回合」，命中就 bypass。v2.69 起改成由 engine 統一處理，
//   所以這裡不需要對這張卡做任何特例。
reg('火箭隊的蘭斯', (st, idx) => {
  st = addLog(st, '火箭隊的蘭斯：從牌庫選最多 3 張基礎的「火箭隊」寶可夢加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'RocketBasic',
    minCount: 0, maxCount: 3,
    effectKey: 'search-pokemon-to-hand',
  });
});

// ---- 火箭隊的坂木（Supporter）- 本方自換 + 對方被迫換 -----------------------
// 卡面：將自己的戰鬥場的「火箭隊的寶可夢」與備戰區的「火箭隊的寶可夢」互換。
//       然後，選 1 隻對手備戰寶可夢與對手戰鬥寶可夢互換。
// 實裝：
//   - 若戰鬥位與備戰皆有至少 1 隻火箭隊的寶可夢 → 進入 bench-choose（自方火箭隊備戰）
//     self-swap-rocket resolver 執行後接 opp-bench-choose → gust-opp。
//   - 若條件不齊（如戰鬥位非火箭隊 / 備戰沒有火箭隊）→ 跳過自換步驟直接進對方換。
regTrainerTargets('火箭隊的坂木', 'supporter', 'bench');   // ⭐v6.771 對手互換的目標（免疫的可以選、選了不換）
regG('火箭隊的坂木', (st, idx, pool) => {
  const p = st.players[idx];
  // v5.483 官方 Q&A：自己戰鬥場與備戰區都要有「火箭隊的寶可夢」才能使出（卡面第一句自換是必須效果，
  //   無火箭隊寶可夢可換則不能使出）。
  // ⭐v6.771（站長 2026-12-27 判定第 14 題；手冊 E-20）：對手沒有備戰 ⇒「然後」做不到，仍可只換自己的
  const activeIsRocket = !!p.active && isRocketTeamPokemonCard(pool.get(p.active.cardId));
  const benchHasRocket = p.bench.some(c => isRocketTeamPokemonCard(pool.get(c.cardId)));
  return activeIsRocket && benchHasRocket;
});
reg('火箭隊的坂木', (st, idx, pool) => {
  const p = st.players[idx];
  const activeIsRocket = p.active && isRocketTeamPokemonCard(pool.get(p.active.cardId));
  const rocketBench = p.bench.filter(c => isRocketTeamPokemonCard(pool.get(c.cardId)));
  st = addLog(st, '火箭隊的坂木：自己戰鬥↔備戰互換火箭隊寶可夢，然後對手備戰↔戰鬥互換', idx);
  if (activeIsRocket && rocketBench.length > 0) {
    // 先自換：選 1 隻備戰火箭隊寶可夢
    return withPending(st, {
      type: 'bench-choose',
      actorIdx: idx, sourcePlayerIdx: idx,
      minCount: 1, maxCount: 1,
      effectKey: 'sakaki-self-swap',
      // ⭐⭐⭐ v6.262：坂木是站內**唯一**在 resolver（跨一次 applyAction）才算免疫候選的消費點。
      //   「支援者效果來源」是模組層級的環境值，等玩家回答第一段 picker 時早就還原了
      //   ⇒ 必須在 pending 誕生的此刻把它蓋進 params，由 regR 讀回來明確傳下去。
      params: { validIids: rocketBench.map(c => c.iid), __suppSrc: getSupporterEffectSource() },
    });
  }
  // 條件不符：直接對方換
  st = addLog(st, '火箭隊的坂木：自方無可互換的火箭隊寶可夢，略過自換', idx);
  return sakakiOppSwap(st, idx, pool);
});
/** 坂木後半「然後，選擇1隻對手的備戰寶可夢，與戰鬥寶可夢互換」（⭐v6.771 兩處共用一份） */
function sakakiOppSwap(st: GameState, idx: 0 | 1, pool: Map<string, Card>, src?: 'copied-effect' | 'from-hand'): GameState {
  const t = trainerTargets('火箭隊的坂木', st, idx, pool, src);
  // 對手沒有備戰 ⇒ 做到這裡為止；自己剛換上場的特性由呼叫端問
  if (t.validIids.length === 0) return addLog(st, '火箭隊的坂木：對手沒有備戰寶可夢，不互換', idx);
  return withPending(st, {
    type: 'opp-bench-choose',
    actorIdx: idx, sourcePlayerIdx: (1 - idx) as 0 | 1,
    minCount: 1, maxCount: 1,
    effectKey: 'gust-opp', params: trainerTargetParams('火箭隊的坂木', t),
  });
}
regR('sakaki-self-swap', (st, idx, iids, _params, pool) => {
  // v6.262：來源由 reg 端蓋在 params 上（跨 applyAction）。⚠ 舊 pending／缺欄位一律
  //   fall back 成 'from-hand'（fail-closed：免疫照 v6.261 生效）。
  const _suppSrc = _params?.__suppSrc === 'copied-effect' ? 'copied-effect' as const : 'from-hand' as const;
  const pickIid = iids[0];
  if (!pickIid) return st;
  const p = st.players[idx];
  const benchPick = p.bench.find(c => c.iid === pickIid);
  if (!p.active || !benchPick) return st;
  const aName = pool.get(p.active.cardId)?.name ?? '?';
  const bName = pool.get(benchPick.cardId)?.name ?? '?';
  st = addLog(st, `火箭隊的坂木：${aName}（戰鬥）↔ ${bName}（備戰）互換`, idx);
  const _sakLeft = p.active;
  st = updatePlayer(st, idx, pl => {
    if (!pl.active) return pl;
    // v4.978：set movedToActiveThisTurn — 振翅高飛/潔淨支援/金屬之路 等特性 gate 需要
    const newActive = { ...benchPick, movedToActiveThisTurn: true };
    // v2.49：離開戰鬥場清狀態旗標（修 sakaki-self-swap 的 bench status leak）
    const cleared = clearActiveEffects(pl.active);
    const newBench = pl.bench.map(c => c.iid === pickIid ? cleared : c);
    return { ...pl, active: newActive, bench: newBench };
  });
  // v5.852：自身戰鬥→備戰的觸發(漩渦言靈/熔岩地域/凹洞)改由 applyActionImpl 中央偵測統一處理。
  void _sakLeft;
  // 再換對手的；自己換上場的特性以上場當下判斷、「然後」做完再問（v6.771）
  return promptPromoteAfterThen(sakakiOppSwap(st, idx, pool, _suppSrc), idx, pool);
});

// ⭐v6.771：'self-swap-active-bench' 併入 items_misc 的 do-switch（自我互換唯一 resolver）。

// ---- 火箭隊的阿波羅（Supporter）- 上回合火箭隊寶可夢 KO'd 才可用 ------------
// 卡面：這張卡必須在上個對手的回合自己的「火箭隊的寶可夢」【昏厥】了才可使用。
//       雙方手牌放回牌庫重洗。然後抽牌：自己 5 張，對手 3 張。
// v2.70 gate：套用與「不公印章」相同的快照對比手法，但比的是
//   「自己棄牌堆中火箭隊寶可夢數量」而不是「對手獎賞張數」。
// v2.246 修：精確 KO cause tracking（不再有 false positive）
//   合法觸發：對手主回合中我方「火箭隊的」寶可夢被「招式 KO」+「主動特性 KO」
//   排除：checkup KO（中毒/灼傷/冰冷之帳）+ 自 KO（自己 main phase 自爆）
regG('火箭隊的阿波羅', (st, idx) => {
  const attackKO = st.oppAttackKOdMyRocketInLastOppTurn?.[idx] ?? 0;
  const abilityKO = st.oppAbilityKOdMyRocketInLastOppTurn?.[idx] ?? 0;
  return (attackKO + abilityKO) > 0;
});
reg('火箭隊的阿波羅', (st, idx) => {
  const oppIdx = (1 - idx) as 0 | 1;
  st = addLog(st, '火箭隊的阿波羅：雙方手牌洗回牌庫', idx);
  st = returnHandToDeck(st, idx);
  st = returnHandToDeck(st, oppIdx);
  st = drawCards(st, idx, 5, n => `火箭隊的阿波羅：${st.players[idx].name} 抽 ${n} 張`);
  return drawCards(st, oppIdx, 3, n => `火箭隊的阿波羅：${st.players[oppIdx].name} 抽 ${n} 張`);
});

// ---- 火箭隊的拉姆達（Supporter）- 搜任意 1 張訓練家加手牌 -------------------
reg('火箭隊的拉姆達', (st, idx, pool) => {
  st = addLog(st, '火箭隊的拉姆達：從牌庫搜尋 1 張訓練家卡加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'AnyTrainer',
    minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',   // resolver 為「加手牌 + 洗牌」，對訓練家同樣適用
  });
});

// ---- 火箭隊的工廠（Stadium）— v2.57 實裝、實作在 engine.ts ----------------
// 卡面：在這個回合從手牌使出了名稱中有「火箭隊」的支援者卡的玩家，可從自己的牌庫抽出 2 張卡。
// 實裝路徑（不在這個檔案）：
//   - engine.ts PLAY_TRAINER Supporter 路徑：名稱含「火箭隊」→ 設 rocketSupporterPlayedThisTurn 旗標
//   - engine.ts USE_STADIUM 路徑：name === '火箭隊的工廠' → 檢查旗標 + 抽 2 張
//   - engine.ts END_TURN：清旗標
//   - types.ts PlayerState.rocketSupporterPlayedThisTurn 欄位
// v2.63 Bug B 後續調過抽卡按鈕觸發條件。

// ---- 碧草面具ex｜碧綠之舞（Ability）- 1/回合 附加基本草能量到自身 + 抽 1 ----
// 卡面原文：「從自己的手牌選擇1張『基本【草】能量』卡，附於這隻寶可夢身上。
//            然後，從自己的牌庫抽出1張卡。」
// 關鍵字「這隻寶可夢」＝發動特性的厄鬼椪 碧草面具ex 自身（非任意【草】寶可夢）。
// v2.53：先加 getUsableAbilities gate（手牌無基本草能量時不顯示特性按鈕）。
// v2.54：修正效果 — 自動附加到觸發源（無選擇 UI），再抽 1 張。
// v2.61：engine 會以第 4 參數 cardInst 傳入觸發源。舊實作在同回合兩隻同名
//   碧草面具ex 先後發動時，find(abilityUsedThisTurn===true) 會命中第一隻，
//   導致 B 發動卻附到 A。改用 cardInst.iid 精確定位，保留 name 掃場作為 fallback。
regA('厄鬼椪 碧草面具ex', 0, (st, idx, pool, cardInst) => {
  const p = st.players[idx];
  // 找觸發源（發動特性的寶可夢）— 以 iid 為準
  const allPokes: CardInstance[] = [
    ...(p.active ? [p.active] : []),
    ...p.bench,
  ];
  const src = cardInst
    ? allPokes.find(c => c.iid === cardInst.iid)
    : allPokes.find(c => {
        const card = pool.get(c.cardId);
        return card?.name === '厄鬼椪 碧草面具ex' && c.abilityUsedThisTurn === true;
      });
  if (!src) return st;
  // v5.184：詛咒根擋手牌附能 — 自身受詛咒根影響時，無法附加能量
  if (src.cantAttachEnergyThisTurn) return addLog(st, '碧綠之舞：受詛咒根影響，本回合無法從手牌附加能量', idx);
  // 手牌需有基本草能量
  const grassEnergyInst = p.hand.find(c => {
    return isBasicEnergyOfType(pool.get(c.cardId), 'Grass');
  });
  if (!grassEnergyInst) return rejectAbilityUse(st, '碧綠之舞：手牌中沒有基本草能量', idx);
  const eName = pool.get(grassEnergyInst.cardId)?.name ?? '基本草能量';
  const sName = pool.get(src.cardId)?.name ?? '厄鬼椪 碧草面具ex';
  // 步驟 1：把能量從手牌直接附到自己身上（無需選擇 UI）
  st = addLog(st, `碧綠之舞：將 ${eName} 附加到 ${sName}`, idx);
  st = updatePlayer(st, idx, pl => {
    const newHand = pl.hand.filter(c => c.iid !== grassEnergyInst.iid);
    const attach = (c: CardInstance): CardInstance =>
      c.iid === src.iid ? { ...c, energyAttached: [...c.energyAttached, grassEnergyInst] } : c;
    return {
      ...pl,
      hand: newHand,
      active: pl.active ? attach(pl.active) : null,
      bench: pl.bench.map(attach),
    };
  });
  st = _handAttachReactions(st, idx, src.iid, pool);  // ⭐v6.540 自動治癒＋對手附能反應（唯一入口）
  // 步驟 2：抽 1 張
  st = addLog(st, '碧綠之舞：從牌庫抽 1 張', idx);
  return drawCards(st, idx, 1);
});

// ---- 超夢ex｜擦除球 attack（160 + 丟備戰能 ×60） --------------------------
// 卡面原文：160 — 若希望，將最多 2 張自己的備戰寶可夢身上附加的能量卡丟棄，
//            增加其張數×60 點傷害。
// v2.35 stub 對卡面誤解成「丟自己（戰鬥場）的超能量」。v2.57 修：
//   scope='own-bench'（只能丟備戰），min=0 max=2，每張 +60（base 160→最高 280）。
ATTACK_PRE_DISCARD_CHOICE.set('火箭隊的超夢ex|擦除球', {
  min: 0, max: 2, scope: 'own-bench', baseDamage: 160, damagePerEnergy: 60,
});
regPre('火箭隊的超夢ex|擦除球', (state, aIdx, _pool, action) => {
  const player = state.players[aIdx];
  // 只列備戰寶可夢身上的能量
  type Loc = { benchIdx: number; energy: CardInstance };
  const eligible: Loc[] = [];
  player.bench.forEach((b, i) => {
    for (const e of b.energyAttached) eligible.push({ benchIdx: i, energy: e });
  });

  const chosenIids = action?.discardedEnergyIids;
  let selected: Loc[];
  if (chosenIids && chosenIids.length > 0) {
    const idSet = new Set(chosenIids);
    selected = eligible.filter(l => idSet.has(l.energy.iid)).slice(0, 2);
  } else {
    // AI fallback：不丟能（保守，基礎 160 即可）
    selected = [];
  }
  if (selected.length === 0) {
    return { state: addLog(state, '擦除球：未丟棄備戰能量 → 160', aIdx), damage: 160 };
  }

  const benchRm = new Map<number, Set<string>>();
  for (const s of selected) {
    const st = benchRm.get(s.benchIdx) ?? new Set<string>();
    st.add(s.energy.iid);
    benchRm.set(s.benchIdx, st);
  }
  const discardList = selected.map(s => s.energy);
  let s2 = updatePlayer(state, aIdx, p => ({
    ...p,
    bench: p.bench.map((b, i) => {
      const rm = benchRm.get(i);
      if (!rm || rm.size === 0) return b;
      return { ...b, energyAttached: b.energyAttached.filter(e => !rm.has(e.iid)) };
    }),
    discard: [...p.discard, ...discardList],
  }));
  const dmg = 160 + 60 * selected.length;
  s2 = addLog(s2, `擦除球：丟棄 ${selected.length} 個備戰能量 → ${dmg}`, aIdx);
  return { state: s2, damage: dmg };
});

// ---- 火箭隊的急凍鳥｜暗黑冰霜 ------------------------------------------------
// 卡面原文：60 — 若這隻寶可夢身上附有「火箭隊能量」，則增加 60 點傷害。
// v2.35 的 stub 註解把條件寫成「對手有特殊能量 +30」— 是錯的。
// v2.57 修正：條件是【攻擊者自身附有 "火箭隊能量" 特殊能量】，加成是 +60（60→120）。
regPre('火箭隊的急凍鳥|暗黑冰霜', (state, aIdx, pool) => {
  const atk = state.players[aIdx].active;
  let base = 60;
  if (atk) {
    const hasRocketEnergy = atk.energyAttached.some(e => {
      const card = pool.get(e.cardId);
      return card?.supertype === 'Energy' && card.name === '火箭隊能量';
    });
    if (hasRocketEnergy) base += 60;
  }
  return { state, damage: base };
});

// ---- v2.57：火箭隊的超夢 預組 特性實裝 --------------------------------------
// 操陷蛛｜充能（主動）：1 回合 1 次，從棄牌區選 1 張基本能量附於此寶可夢。
// 實裝方式：regA → discard-search filter=BasicEnergy → 自訂 resolver 附於觸發源。
// v5.074 (Wilson 玩家回報根因)：用第 4 參數 cardInst.iid 取代 findAbilityUserIid。
//   原 helper 在 3 隻同回合用「充能」時掃到第 1 隻已標記的就 return，導致後續觸發
//   都把能量誤附到第 1 隻。改用 engine 傳的觸發 CardInstance 直接讀正確的 iid。
regA('火箭隊的操陷蛛', 0, (st, idx, pool, cardInst) => {
  const userIid = cardInst?.iid;
  if (!userIid) return st;
  const p = st.players[idx];
  const cand = p.discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  });
  if (cand.length === 0) return rejectAbilityUse(st, '充能：棄牌區沒有基本能量', idx);
  st = addLog(st, '充能：從棄牌區選 1 張基本能量附於此寶可夢', idx);
  return withPending(st, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy', minCount: 1, maxCount: 1,
    effectKey: 'rocket-ariados-attach-self',
    params: { userIid, label: '充能' },
  });
});

regR('rocket-ariados-attach-self', (st, idx, iids, params, pool) => {
  const userIid = params?.userIid as string | undefined;
  const label = (params?.label as string) ?? '充能';
  if (!userIid) return st;
  const p = st.players[idx];
  const energies = p.discard.filter(c => iids.includes(c.iid));
  if (energies.length === 0) return st;
  const target = p.active?.iid === userIid ? p.active : p.bench.find(c => c.iid === userIid);
  if (!target) return st;
  const tname = pool.get(target.cardId)?.name ?? '?';
  const eName = pool.get(energies[0].cardId)?.name ?? '能量';
  const s = addLog(st, `${label}：將 ${eName} 附加到 ${tname}`, idx);
  return updatePlayer(s, idx, pl => {
    const rest = pl.discard.filter(c => !iids.includes(c.iid));
    if (pl.active && pl.active.iid === userIid) {
      return { ...pl, discard: rest,
        active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...energies] } };
    }
    return { ...pl, discard: rest,
      bench: pl.bench.map(c => c.iid === userIid
        ? { ...c, energyAttached: [...c.energyAttached, ...energies] } : c) };
  });
});

// ---- 火箭隊的謎擬Ｑ｜扮晶晶酒（copy-attack, v2.57／v2.70） -----------------
// 卡面原文：選擇1個對手的戰鬥場的「太晶」寶可夢持有的招式，作為這個招式使用。
//
// 實裝策略（v2.57 務實版）：
//   AttackPreFn 是同步的，無法在攻擊中途彈 UI 讓玩家挑招式。
//   因此採「自動挑選」路線 — 只考慮對手戰鬥場，若為太晶寶可夢：
//     (1) 挑「印刷傷害最高」的招式（解析前導整數；全 0 則退回第一招）。
//     (2) 非太晶 / 無戰鬥場 → log 並回傳 damage=0。
//
// v2.70 修正（Leon 回報）：萬葉陣雨（= 基礎 30 + 雙方出場能量 × 30）用扮晶晶酒
//   複製只出 30 點傷害，因為舊版只解析「印刷的前導整數」。這版改成：
//   1) 遞迴呼叫被複製招式的 ATTACK_PRE，取回正確 damage + skipWeakRes / skipDefEffects。
//   2) 將被複製的 effectKey 存到 state.pendingCopyAttackKey，好讓下面的 regPost 能
//      轉接呼叫被複製招式的 ATTACK_POST（處理 pendingSelection 類附加效果）。
//   3) 若被複製招式沒有註冊 PRE，維持 v2.57 路徑（解析印刷傷害）。
//   引擎仍會自己走弱點／抵抗／道具 +N 那段流程；這裡只接 PRE/POST 附加效果層。
regPre('火箭隊的謎擬Ｑ|扮晶晶酒', (state, aIdx, pool, action) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const oppActive = state.players[dIdx].active;
  if (!oppActive) {
    return { state: addLog(state, '扮晶晶酒：對手沒有戰鬥寶可夢', aIdx), damage: 0 };
  }
  const oppCard = pool.get(oppActive.cardId);
  if (!oppCard || !oppCard.tags?.includes('太晶')) {
    const oname = oppCard?.name ?? '?';
    return { state: addLog(state, `扮晶晶酒：${oname} 不是「太晶」寶可夢，無法扮演`, aIdx), damage: 0 };
  }
  // ⭐ v6.337：候選枚舉改走中央 copyAttackCandidates（與 UI picker 同一份來源）
  const _cands = copyAttackCandidates('火箭隊的謎擬Ｑ|扮晶晶酒', state, aIdx, pool);
  // ⭐v6.435 冷卻中被排除的招式在對戰紀錄說明（判準與候選同一份：copyAttackCooldownNote）
  { const _cdNote = copyAttackCooldownNote('火箭隊的謎擬Ｑ|扮晶晶酒', state, aIdx, pool); if (_cdNote) state = addLog(state, _cdNote, aIdx); }
  if (_cands.length === 0) {
    return { state: addLog(state, `扮晶晶酒：${oppCard.name} 沒有可以扮演的招式`, aIdx), damage: 0 };
  }
  // ⭐⭐⭐ v6.337：選招改走中央 pickCopiedAttack（全站唯一判準）。
  //   ⚠ 這裡原本是 `if (choice && choice.attackIndex >= 0 && choice.attackIndex < atks.length)`
  //     —— **完全不驗 choice.pokeIid**。借招鏈（呆呆王｜耀閃挑戰 → 火箭隊的謎擬Ｑ → 扮晶晶酒）
  //     時，上一層「謎擬Ｑ 的第 0 招」被這裡當成「對手太晶寶可夢的第 0 招」用 ⇒
  //     玩家永遠只能打到對手的第 1 招（玩家回報）。
  //   中央判準要求 pokeIid 必須真的是**本層候選的持有者**，結構上擋死串味。
  const _pick = pickCopiedAttack(_cands, action);
  if (!_pick.candidate) {
    return { state: addLog(state, `扮晶晶酒：${oppCard.name} 沒有可以扮演的招式`, aIdx), damage: 0 };
  }
  const copiedKey = `${_pick.candidate.ownerName}|${_pick.candidate.attackName}`;
  const s = addLog(state,
    `扮晶晶酒：扮演 ${_pick.candidate.ownerName} 的「${_pick.candidate.attackName}」（${_pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);
  // ⭐ v6.338：弱抗旗標的繼承改由中央出口一律處理（站長裁示：招式自己寫的「不計算弱點・
  //   抵抗力」屬於招式本身，借過來要跟著生效）⇒ 這裡不再需要第 8 參。
  return dispatchCopiedAttack(s, aIdx, pool, _pick.candidate, action, _pick.restChain);
});

// POST 轉接：engine 走完傷害施加後，查本招式的 POST → 這邊將 state.pendingCopyAttackKey
// 轉去呼叫被複製招式的 POST（例如 pendingSelection 類附加效果），完成後清除旗標。
// v3.873：接收 action 並轉接 — 激流水泵 等 option-style POST 需要 action.discardedEnergyIids 判斷是否觸發。
regPost('火箭隊的謎擬Ｑ|扮晶晶酒', copyAttackPostDispatch); // v5.722 收斂

// ---- Known gap 特性 stubs（log only）--------------------------------------
// 這些特性需要引擎擴充才能完整實裝。目前寫成說明 log，避免預組無法放入編輯器。
// v2.57 進度：操陷蛛 充能 / 急凍鳥 抵抗之幕 / 皮皮ex 妖精領域 / 超夢ex 力量抑制者 → 全部已實裝。
// 力量抑制者為 engine 層 gate（見 engine.ts 的 ATTACK handler + getAvailableAttacks），不在此處 regA。
// 扮晶晶酒為務實 copy-attack（自動挑對手太晶最高傷害招式，不遞迴附加效果）。

// ══════════════════════════════════════════════════════════════════════════════
// 猛雷鼓預組：新物品卡
// ══════════════════════════════════════════════════════════════════════════════

// ---- 能量回收（Item）- 棄牌區選最多 2 張基本能量 → 給對手看 → 加手牌 -------------
// 卡面（MC/SV11W/SVQL 同）：「從自己的棄牌區選擇最多2張基本能量卡，在給對手看過後加入手牌。」
// v2.60 修正：原本錯誤沿用上古版（擲幣：正 4/反 2），實際新版 I/J regulation 已不擲幣。
// 「給對手看」語意在本模擬器中為隱含 — 棄牌區對雙方公開、picker UI 選擇也會留 log。
regG('能量回收', (st, idx, pool) =>
  st.players[idx].discard.some(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  })
);
reg('能量回收', (st, idx) => {
  st = addLog(st, '能量回收：從棄牌區選最多 2 張基本能量加入手牌（給對手看）', idx);
  return withPending(st, {
    type: 'discard-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy',  // 只基本能量（v2.40 根源 bug 修正後；不含 Special Energy）
    minCount: 0, maxCount: 2,
    effectKey: 'discard-to-hand',
  });
});

// ---- 寶可裝置3.0（Item）- 查看牌庫頂 7，選 1 張支援者加手牌 ------------------
// v2.56 修正：原 stub 註解誤寫成「附加到自己的寶可夢類 Tool」— 實際卡面是 Item：
//   「查看自己的牌庫上方7張卡，從其中選擇1張支援者卡，在給對手看過後加入手牌。
//    將剩餘卡放回牌庫並重洗。」
// 機制與 米立龍｜集客 幾乎一樣，只是 top 6 → top 7。
reg('寶可裝置3.0', (st, idx) => {
  const p = st.players[idx];
  const top7 = p.deck.slice(0, 7);
  if (top7.length === 0) return addLog(st, '寶可裝置3.0：牌庫為空', idx);
  st = addLog(st, '寶可裝置3.0：查看牌庫上方 7 張，選 1 張支援者加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Supporter:TOP7',
    minCount: 0, maxCount: 1,
    effectKey: 'pokegear-fetch-supporter',
    params: { top7Iids: top7.map(c => c.iid) },
  });
});
regR('pokegear-fetch-supporter', (st, idx, iids, params, pool) => {
  const top7Iids = (params?.top7Iids as string[]) ?? [];
  // v5.053 Rule 8 揭示資訊：卡面「在給對手看過後加入手牌」— 必須公開揭示卡名（addLog 非 addPrivateLog）
  // 玩家回報「對手用寶可裝置3.0 後 log 看不到對方選了哪張卡」— 修補揭示。
  const p0 = st.players[idx];
  const chosenInsts = p0.deck.filter(c => top7Iids.includes(c.iid) && iids.includes(c.iid));
  const chosenNames = chosenInsts.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  const s0 = chosenNames
    ? addLog(st, `寶可裝置3.0：選擇了「${chosenNames}」加入手牌（公開）`, idx)
    : addLog(st, '寶可裝置3.0：未選擇任何支援者，重洗牌庫', idx);
  return updatePlayer(s0, idx, (p) => {
    const top7 = p.deck.filter(c => top7Iids.includes(c.iid));
    const rest = p.deck.filter(c => !top7Iids.includes(c.iid));
    const chosen = top7.filter(c => iids.includes(c.iid));
    const remaining = top7.filter(c => !iids.includes(c.iid));
    return {
      ...p,
      deck: shuffle([...rest, ...remaining]),
      hand: [...p.hand, ...chosen],
    };
  });
});

// ---- 太晶珠（Item）- 從牌庫搜 1 張「太晶」寶可夢加手牌 -----------------------
reg('太晶珠', (st, idx, pool) => {
  st = addLog(st, '太晶珠：從牌庫搜尋 1 張「太晶」寶可夢卡加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'TeraPokemon',
    minCount: 0, maxCount: 1,
    effectKey: 'search-pokemon-to-hand',
  });
});

// ---- 捕蟲組合（Item）- 查看牌庫頂 7，選最多 2 張草寶可夢/草能量加手牌 -------
// v2.54 修正：卡面明寫「上方 7 張」（原實裝為 top 6 — 錯誤）。
// v2.55 修正：filter 改用 ':TOP7' 後綴把範圍限定在前 7 張 — v2.54 只改了數字但沒
// 改 filter，UI selectionItems 走 default 分支還是檢索整個牌庫。
// 機制類似 米立龍｜集客（Supporter:TOP6）：peek top N → pick up to 2 → 剩下回底重洗。
reg('捕蟲組合', (st, idx) => {
  const p = st.players[idx];
  const top7 = p.deck.slice(0, 7);
  if (top7.length === 0) return addLog(st, '捕蟲組合：牌庫為空', idx);
  st = addLog(st, '捕蟲組合：查看牌庫上方 7 張，選最多 2 張基本草寶可夢或基本草能量加手牌', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'GrassBasicOrGrassEnergy:TOP7',
    minCount: 0, maxCount: 2,
    effectKey: 'bug-catcher-set',
    params: { top7Iids: top7.map(c => c.iid) },
  });
});
regR('bug-catcher-set', (st, idx, iids, params, pool) => {
  const top7Iids = new Set<string>((params?.top7Iids as string[]) ?? []);
  const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid) && top7Iids.has(c.iid));
  const chosenIids = new Set(chosen.map(c => c.iid));
  if (chosen.length > 0) {
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `捕蟲組合：${names} 加入手牌，其餘放回牌庫並重洗`, idx);
  } else {
    st = addLog(st, '捕蟲組合：未選擇任何卡，全部放回牌庫並重洗', idx);
  }
  return updatePlayer(st, idx, p => ({
    ...p,
    hand: [...p.hand, ...chosen],
    deck: shuffle(p.deck.filter(c => !chosenIids.has(c.iid))),
  }));
});

// ---- 能量轉移（Item）- 把 1 張基本能量從自己的寶可夢移到另一隻 -------------
// v2.231 升級為完整 3 步（不再簡化）：
//   1. 選來源（自己寶可夢身上有基本能量者）— heal-target validIids
//   2. 選來源身上的基本能量（多張時開 modal-choice 列舉，1 張時 fast path）
//   3. 選目的地寶可夢 — heal-target
// （之前自動挑第 1 張基本能量對多色寶可夢不正確）
regG('能量轉移', (st, idx, pool) => {
  const p = st.players[idx];
  const allField = [...(p.active ? [p.active] : []), ...p.bench];
  if (allField.length < 2) return false;  // 至少 2 隻才有「轉移」空間
  return allField.some(poke => poke.energyAttached.some(e => {
    const card = pool.get(e.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  }));
});
reg('能量轉移', (st, idx, pool) => {
  const p = st.players[idx];
  const allField = [...(p.active ? [p.active] : []), ...p.bench];
  const sources = allField.filter(poke => poke.energyAttached.some(e => {
    const card = pool.get(e.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  }));
  if (sources.length === 0) return addLog(st, '能量轉移：沒有寶可夢身上有基本能量', idx);
  st = addLog(st, '能量轉移：選擇「移出」基本能量的來源寶可夢', idx);
  return withPending(st, {
    type: 'heal-target',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'energy-switch-src',
    params: {
      validIids: sources.map(c => c.iid),
      titleOverride: '能量轉移：選擇要移出基本能量的寶可夢',
    },
  });
});
regR('energy-switch-src', (st, idx, iids, _params, pool) => {
  const srcIid = iids[0];
  if (!srcIid) return st;
  const p = st.players[idx];
  const srcPoke = p.active?.iid === srcIid ? p.active : p.bench.find(c => c.iid === srcIid);
  if (!srcPoke) return st;
  // 找來源身上所有基本能量
  const basicEnergies = srcPoke.energyAttached.filter(e => {
    const card = pool.get(e.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  });
  if (basicEnergies.length === 0) return st;
  const srcName = pool.get(srcPoke.cardId)?.name ?? '?';
  // v2.231：多張基本能量 → 開 modal-choice 讓玩家選；1 張時 fast path 直接走 dst
  if (basicEnergies.length > 1) {
    st = addLog(st, `能量轉移：${srcName} 身上有 ${basicEnergies.length} 張基本能量，選擇 1 張移出`, idx);
    return withPending(st, {
      type: 'modal-choice',
      actorIdx: idx, sourcePlayerIdx: idx,
      minCount: 1, maxCount: 1,
      effectKey: 'energy-switch-pick-energy',
      params: {
        label: '能量轉移',
        srcIid,
        energyIids: basicEnergies.map(e => e.iid),
        options: basicEnergies.map((e, i) => ({
          id: `${i}`,
          text: `${i + 1}. ${pool.get(e.cardId)?.name ?? '?'}`,
        })),
      },
    });
  }
  // 1 張：fast path
  return resolveEnergySwitchAfterPick(st, idx, srcIid, basicEnergies[0], pool);
});
// v2.231：玩家選完能量後，繼續選目的地
regR('energy-switch-pick-energy', (st, idx, iids, params, pool) => {
  const choiceIdx = parseInt(iids[0] ?? '0', 10);
  const energyIids = (params?.energyIids as string[] | undefined) ?? [];
  const srcIid = (params?.srcIid as string | undefined) ?? '';
  const energyIid = energyIids[choiceIdx];
  if (!srcIid || !energyIid) return st;
  const p = st.players[idx];
  const srcPoke = p.active?.iid === srcIid ? p.active : p.bench.find(c => c.iid === srcIid);
  if (!srcPoke) return st;
  const energyInst = srcPoke.energyAttached.find(e => e.iid === energyIid);
  if (!energyInst) return st;
  return resolveEnergySwitchAfterPick(st, idx, srcIid, energyInst, pool);
});
// v2.231 helper：取下能量並開目的地 pending（pick energy 之後 / 1 張時 fast path）
function resolveEnergySwitchAfterPick(
  st: GameState, idx: 0 | 1, srcIid: string,
  energyInst: CardInstance, pool: Map<string, Card>,
): GameState {
  const srcPoke = st.players[idx].active?.iid === srcIid
    ? st.players[idx].active
    : st.players[idx].bench.find(c => c.iid === srcIid);
  const srcName = srcPoke ? (pool.get(srcPoke.cardId)?.name ?? '?') : '?';
  const eName = pool.get(energyInst.cardId)?.name ?? '?';
  // 從來源移除 energyInst
  st = updatePlayer(st, idx, pl => {
    const remove = (c: CardInstance) => ({
      ...c, energyAttached: c.energyAttached.filter(e => e.iid !== energyInst.iid)
    });
    let active = pl.active;
    if (active?.iid === srcIid) active = remove(active);
    const bench = pl.bench.map(c => c.iid === srcIid ? remove(c) : c);
    return { ...pl, active, bench };
  });
  st = addLog(st, `能量轉移：從 ${srcName} 取下 ${eName}，選擇目的地寶可夢`, idx);
  const pp = st.players[idx];
  const allTargets = [...(pp.active ? [pp.active] : []), ...pp.bench]
    .filter(c => c.iid !== srcIid);
  if (allTargets.length === 0) {
    st = addLog(st, '能量轉移：沒有其他寶可夢，能量移回手牌', idx);
    return updatePlayer(st, idx, pl => ({ ...pl, hand: [...pl.hand, energyInst] }));
  }
  return withPending(st, {
    type: 'heal-target',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'energy-switch-dst',
    params: {
      energyInstance: energyInst,
      validIids: allTargets.map(c => c.iid),
      titleOverride: `能量轉移：選擇附加 ${eName} 的目的地寶可夢`,
    },
  });
}
regR('energy-switch-dst', (st, idx, iids, params, pool) => {
  const dstIid = iids[0];
  const energyInst = params?.energyInstance as CardInstance | undefined;
  if (!dstIid || !energyInst) return st;
  const p = st.players[idx];
  const dstPoke = p.active?.iid === dstIid ? p.active : p.bench.find(c => c.iid === dstIid);
  if (!dstPoke) return st;
  const dstName = pool.get(dstPoke.cardId)?.name ?? '?';
  const eName = pool.get(energyInst.cardId)?.name ?? '?';
  st = addLog(st, `能量轉移：將 ${eName} 附加到 ${dstName}`, idx);
  return updatePlayer(st, idx, pl => {
    const attach = (c: CardInstance) => ({ ...c, energyAttached: [...c.energyAttached, energyInst] });
    let active = pl.active;
    if (active?.iid === dstIid) active = attach(active);
    const bench = pl.bench.map(c => c.iid === dstIid ? attach(c) : c);
    return { ...pl, active, bench };
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// v2.127 — preset 牌組未實裝招式/特性補完（Leon 要求全部實裝）
// 9 張卡：甲賀忍蛙ex MC｜變幻手裏劍 / SV5a｜忍之利刃 + 分身連打、月月熊 赫月｜經驗法則
//   菊草葉｜叫聲、呱頭蛙｜招集之術、巨金怪｜彈回 + 金屬之錘、酋雷姆｜反等離子
// ══════════════════════════════════════════════════════════════════════════════

// ── 1) 甲賀忍蛙ex (MC 208/742)｜變幻手裏劍 100+ — 擲幣正面 +100
regPre('甲賀忍蛙ex|變幻手裏劍', coinPlusDmg(100, 100));

// ══════════════════════════════════════════════════════════════════════════
// v5.534 中央收斂：「傷害 + 若希望從牌庫任選最多 N 張加手牌（重洗）」型招式
//   ── 效果（牌庫搜尋）先於傷害（同 v5.509 螺旋俯衝精神 / 櫻花魚漸強波 regPre0 範本）
//
// 玩家報：甲賀忍蛙ex｜忍之利刃 KO 對手時，會「先拿獎賞卡才開搜尋視窗」。
//   根因＝v5.466 自動拿獎在 KO 當下發生於引擎主傷害區；而這類招式原本把傷害留在
//   引擎（regPre 設傷害），搜尋 picker 在 regPost（傷害之後）→ KO→拿獎 先於玩家選卡。
//   官方順序應是先做招式效果（搜尋），昏厥／拿獎在招式完全結算後。
//
// 修法（中央管線，一勞永逸）：regPre 把傷害設 0（延後），搜尋 picker 的 resolver
//   做完搜尋後，才用中央 dealAttackDamageToTarget 造傷害（弱抗／免疫／攻擊方加成／
//   KO／自動拿獎一次到位）。順序變為：(若希望 yes/no) → 搜尋選卡 → 造傷害 → 昏厥 → 拿獎。
//   ⚠ 引擎 inline 的「消耗型」加成（damageBonusThisTurn 回合加傷／nextOwnAttackPenalty
//     ／格拉吉歐的決戰）在 baseDamage=0 時不套（v5.517 既定「消耗型旗標留引擎」）；
//     這幾隻攻擊者實務上無卡會對其設這些旗標（格拉吉歐限非規則寶可夢且為低傷輔助招），
//     與 櫻花魚漸強波／波動突刺 同 pattern，可接受。
const DAMAGE_AFTER_DECK_SEARCH_KEY = 'damage-after-deck-search-to-hand';
export function registerDamageThenOptionalDeckSearchToHand(
  attackName: string, opts: { damage: number; maxCount: number; logName: string },
): void {
  // 傷害延後：引擎主管線造 0，真正傷害在搜尋後由 resolver / 「否」分支結算
  regPre(attackName, (state) => ({ state, damage: 0 }));
  regPost(attackName, (state, aIdx, pool, action) => {
    const ln = opts.logName;
    const dealNow = (s: GameState): GameState => {
      const dIid = s.players[(1 - aIdx) as 0 | 1].active?.iid;
      return dIid ? dealAttackDamageToTarget(s, aIdx, dIid, opts.damage, pool, { label: ln }) : s;
    };
    // 若希望 binary-yes-no：選「否」→ 不搜尋，直接造傷害
    const chosen = action?.discardedEnergyIids;
    const choseYes = chosen === undefined ? true : chosen.length >= 1;
    if (!choseYes) return dealNow(addLog(state, `${ln}：選擇「否」 — 跳過搜尋`, aIdx));
    const p = state.players[aIdx];
    if (p.deck.length === 0) return dealNow(addLog(state, `${ln}：牌庫已空，跳過搜尋`, aIdx));
    const max = Math.min(opts.maxCount, p.deck.length);
    // ⭐v6.523：log 跟著 minCount 寫（v6.126 起任意選擇必選 ≥1，原本寫「0~N」與實際不符）
    const _min = Math.min(1, max);
    const s = addLog(state, `${ln}：從牌庫任意選擇 ${_min === max ? max : `${_min}~${max}`} 張卡加入手牌（之後重洗），確定後造成傷害`, aIdx);
    return withPending(s, {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'any',
      // ⭐ v6.126 官方裁定（PTCG_RULES.md L1454 親送無人機／L1708 仙后／L2333 君主蛇ex｜青草命令／
      //   L1373 呆呆王ex｜才智頭擊）：從牌庫「**任意選擇**」（無類別限定）**不可以 1 張都不選**，
      //   必須選 1 張以上 —— 因為牌庫非空就一定找得到「任意 1 張」，不適用官方 fail-to-find。
      //   ⚠ 卡面就算寫「若希望」也一樣（君主蛇ex 就是「若希望，任意選擇最多3張」卻被裁定必選）。
      //   ⚠ 對照：**帶條件**的搜尋（找寶可夢卡／能量卡…）仍可宣告「找不到」而選 0。
      minCount: Math.min(1, max), maxCount: max,
      effectKey: DAMAGE_AFTER_DECK_SEARCH_KEY,
      params: { dmg: opts.damage, logName: ln },
    });
  });
}
// 共用 resolver：搜尋（加手牌＋重洗）→ 最後才造傷害（效果先於傷害）
regR(DAMAGE_AFTER_DECK_SEARCH_KEY, (state, aIdx, selectedIids, params, pool) => {
  const ln = (params?.logName as string) ?? '招式';
  let s = state;
  const picks = s.players[aIdx].deck.filter(c => selectedIids.includes(c.iid));
  s = updatePlayer(s, aIdx, p => ({
    ...p,
    deck: shuffle(p.deck.filter(c => !selectedIids.includes(c.iid))),
    hand: [...p.hand, ...picks],
  }));
  if (picks.length > 0) {
    const names = picks.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    // 自牌庫搜尋具體卡名僅給自己看；對手看脫敏版
    s = addPrivateLog(s,
      `${ln}：搜到 ${names} 加入手牌，重洗牌庫`,
      `${ln}：搜到 ${picks.length} 張卡加入手牌，重洗牌庫`, aIdx);
  } else {
    s = addLog(s, `${ln}：未選卡，重洗牌庫`, aIdx);
  }
  // 搜尋完才造傷害（KO→自動拿獎在此之後發生）
  const dmg = Number(params?.dmg) || 0;
  const dIid = s.players[(1 - aIdx) as 0 | 1].active?.iid;
  if (dIid && dmg > 0) s = dealAttackDamageToTarget(s, aIdx, dIid, dmg, pool, { label: ln });
  return s;
});
// ── 2) 甲賀忍蛙ex (SV5a)｜忍之利刃 170 — 若希望，從牌庫任選 1 張卡加手牌（重洗）
registerDamageThenOptionalDeckSearchToHand('甲賀忍蛙ex|忍之利刃', { damage: 170, maxCount: 1, logName: '忍之利刃' });
// 詛咒娃娃|玩偶捕捉 80（原在 m5_preview.ts，v5.534 收斂集中至此）
registerDamageThenOptionalDeckSearchToHand('詛咒娃娃|玩偶捕捉', { damage: 80, maxCount: 1, logName: '玩偶捕捉' });

// ── 3) 甲賀忍蛙ex (SV5a)｜分身連打 — 棄 2 個能量 → 對手 2 隻寶可夢各 120 傷
//   卡面：「對手的 2 隻寶可夢各受到 120 點傷害。[在備戰區不計算弱點・抵抗力。]」
//   ＝ 戰鬥場那隻仍計算弱抗；備戰位才不計。
//   v2.129：能量丟棄改用 'units' — 1 張燃火能量（附於進化）= 3 個無能量單位 → 1 張就達標。
// v4.09 修：原 max:null 無上限導致玩家可丟超過 2 units 把能量丟光光。
//   卡面「將 2 個能量丟棄」是恰好 2 units（非 ≥2），改 max: 2 鎖住上限。
ATTACK_PRE_DISCARD_CHOICE.set('甲賀忍蛙ex|分身連打', {
  min: 2, max: 2, scope: 'attacker', baseDamage: 0, damagePerEnergy: 0,
  countMode: 'units',
});
// v4.48 修：原 PRE 沒讀 action.discardedEnergyIids 也沒丟能量 — 玩家在 picker 選的能量
// 永遠不會被丟（玩家回報 bug）。仿龍之滑翔 v4.13 pattern 補上能量丟棄邏輯。
regPre('甲賀忍蛙ex|分身連打', (state, aIdx, _pool, action) => {
  let s = state;
  const p = state.players[aIdx];
  const all = p.active?.energyAttached ?? [];
  // 玩家所選 / AI fallback（取後 2 個自身能量）
  const selected = action?.discardedEnergyIids && action.discardedEnergyIids.length > 0
    ? action.discardedEnergyIids.slice(0, 2)
    : all.slice(-2).map(e => e.iid);
  if (selected.length > 0) {
    const chosenSet = new Set(selected);
    s = updatePlayer(state, aIdx, pl => {
      if (!pl.active) return pl;
      const discarded = pl.active.energyAttached.filter(e => chosenSet.has(e.iid));
      return {
        ...pl,
        active: { ...pl.active, energyAttached: pl.active.energyAttached.filter(e => !chosenSet.has(e.iid)) },
        discard: [...pl.discard, ...discarded],
      };
    });
    s = addLog(s, `分身連打：丟棄 ${selected.length} 個自身能量`, aIdx);
  }
  return { state: s, damage: 0 };
});
regPost('甲賀忍蛙ex|分身連打', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const d = state.players[dIdx];
  const all = [...(d.active ? [d.active] : []), ...d.bench];
  if (all.length === 0) {
    return addLog(state, '分身連打：對手場上無寶可夢', aIdx);
  }
  const { minCount, maxCount } = mandatoryTargetCount(2, all.length); // ⭐v6.305 中央：強制選滿
  const s = addLog(state, `分身連打：選對手 ${maxCount} 隻寶可夢，各 120 點傷害（戰鬥場計算弱抗、備戰位不計）`, aIdx);
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount, maxCount,
    effectKey: 'clone-strike-multi-hit',
    params: { dmg: 120, label: '分身連打' },
  });
});
// v2.129：通用「對所選任一寶可夢造成 dmg；戰鬥場套弱抗、備戰不計」resolver。
//   完整 KO 流程（取獎、棄牌、game-over check）。
//   也可給未來其他「對 N 隻寶可夢各造成傷害（在備戰區不計算弱抗）」的招式重用。
regR('clone-strike-multi-hit', (st, actorIdx, selectedIids, params, pool) => {
  // ⭐⭐⭐v6.412 收斂：整段 inline 傷害管線刪掉，改成逐目標呼叫中央 `dealAttackDamageToTarget`
  //   （與 wave16-snipe-multi／wave13-snipe-multi-opp-bench 同一個範本）。
  //
  // 【為什麼】這一份 inline 管線缺了**一大塊**，而且是玩家看得到的：
  //   ・攻擊方 11 項加成只做了 TOOL_ATTACK_BONUS ⇒ 力量蛋白飲／伏特【雷】能量／回合加傷／
  //     招致削傷／格拉吉歐的決戰／PASSIVE_ATTACK_BONUS／化朗鎮／空手道王演練／烏栗／腎上腺力量 **全漏**
  //   ・防守方 Block A（威嚇之顎／同步脈衝／鐵之防禦…）整塊沒有，只有備戰用的 _applyBenchAbilityReduce
  //   ・下次被擊減傷（鐵羽毛類）、變硬 兩項沒有
  //   ・順序也錯：inline 是「弱點 → 道具加成」，官方與 engine 主管線都是「加成 → 弱點」
  //   實測（v6.412 探針）：甲賀忍蛙ex｜分身連打【鬥】，本回合用過力量蛋白飲 ⇒ 打 120（應 150）；
  //   對手帶「下次被擊減傷 30」⇒ 仍打 120（應 90）；對手「變硬」⇒ 仍打 120（應 0）；
  //   攻擊方帶「招致削傷 -50」⇒ 仍打 120（應 70）且旗標沒被消耗。
  //
  // ⚠ 卡面「[在備戰區不計算弱點・抵抗力。]」由中央 helper 的 isActive 分支承接（它對備戰本來就不套弱抗）。
  // ⚠ 免疫、prevent-KO、獎賞、on-damaged／on-KO、withAttackDamageTaken、無限之影、奇跡之吻、
  //   傷害公式字串、attackDamageToDefActive（傷害預估要讀）全部由中央 helper 一次做完。
  const baseDmg = (params?.dmg as number) ?? 0;
  const label = (params?.label as string) ?? '招式';
  if (baseDmg <= 0 || selectedIids.length === 0) return st;
  // ⭐v6.536：迴圈收斂到中央 dealAttackDamageToOppTargets（同一份逐隻＋遊戲結束即停）。
  return dealAttackDamageToOppTargets(st, actorIdx, selectedIids, baseDmg, pool, label);
});

// ── 4) 月月熊 赫月｜經驗法則 — 從手牌選最多 2 張基本【鬥】能量附給自己（剛上備戰才可用）
//   gate「pk.justPlaced」在 engine.ts getUsableAbilities 加（同螺釘地鼠）。
regA('月月熊 赫月', 0, (st, idx, pool, cardInst) => {
  if (!cardInst) return st;
  const fightInHand = st.players[idx].hand.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Energy' && card?.subtype === 'Basic'
      && (card.pokemonType === 'Fighting' || /【鬥】/.test(card.name));
  });
  if (fightInHand.length === 0) {
    return addLog(st, '經驗法則：手牌無基本【鬥】能量', idx);
  }
  const maxN = Math.min(2, fightInHand.length);
  st = addLog(st, `經驗法則：從手牌選 0~${maxN} 張基本【鬥】能量附給這隻寶可夢`, idx);
  return withPending(st, {
    type: 'hand-discard',  // 用 hand-discard 讓玩家從手牌挑（resolver 改寫為附加而非丟棄）
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicFightingEnergy',
    minCount: 0, maxCount: maxN,
    effectKey: 'ursaluna-bm-attach',
    params: { hostIid: cardInst.iid },
  });
});
regR('ursaluna-bm-attach', (state, aIdx, selectedIids, params, pool) => {
  const hostIid = params?.hostIid as string | undefined;
  if (!hostIid) return state;
  const energies = state.players[aIdx].hand.filter(c => selectedIids.includes(c.iid));
  if (energies.length === 0) {
    return addLog(state, '經驗法則：未選能量', aIdx);
  }
  const players = [...state.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  p.hand = p.hand.filter(c => !selectedIids.includes(c.iid));
  if (p.active?.iid === hostIid) {
    p.active = { ...p.active, energyAttached: [...p.active.energyAttached, ...energies] };
  } else {
    p.bench = p.bench.map(b => b.iid === hostIid
      ? { ...b, energyAttached: [...b.energyAttached, ...energies] }
      : b);
  }
  players[aIdx] = p;
  const names = energies.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v5.782：從手牌附能 → 補對手反應(侵蝕詛咒/麻痺門牙)
  // v6.164：卡面「最多2張」→ per-energy-card（侵蝕詛咒/自動治癒 各張都算）
  return _handAttachReactions(addLog({ ...state, players }, `經驗法則：附 ${energies.length} 張基本【鬥】能量（${names}）到月月熊 赫月`, aIdx), aIdx, hostIid, pool, energies.length);   // ⭐v6.540 唯一入口
});

// ── 5) 菊草葉｜叫聲 — 對手戰鬥位下回合招式 -20（沿用 嘎啦嘎啦|叫聲 的 helper）
regPre('菊草葉|叫聲', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('菊草葉|叫聲', defNextAtkReducePost(20));

// ── 6) 呱頭蛙｜招集之術 — 牌庫選最多 3 張寶可夢加手牌 + 重洗
regPre('呱頭蛙|招集之術', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('呱頭蛙|招集之術', (state, aIdx, _pool) => {
  if (state.players[aIdx].deck.length === 0) {
    return addLog(state, '招集之術：牌庫為空', aIdx);
  }
  const s = addLog(state, '招集之術：從牌庫選 0~3 張寶可夢卡加手牌（之後重洗）', aIdx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Pokemon',
    minCount: 0, maxCount: 3,
    effectKey: 'froakie-summon-tactics',
  });
});
regR('froakie-summon-tactics', (state, aIdx, selectedIids, _params, pool) => {
  const picks = state.players[aIdx].deck.filter(c => selectedIids.includes(c.iid));
  let s = updatePlayer(state, aIdx, p => ({
    ...p,
    deck: shuffle(p.deck.filter(c => !selectedIids.includes(c.iid))),
    hand: [...p.hand, ...picks],
  }));
  if (picks.length > 0) {
    const names = picks.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    // v2.993：卡面寫「給對手看過」→ 公開揭示（Iron Rule 8）
    s = addLog(s, `招集之術：搜到 ${picks.length} 張寶可夢加入手牌（${names}），重洗牌庫`, aIdx);
  } else {
    s = addLog(s, '招集之術：未選卡，重洗牌庫', aIdx);
  }
  return s;
});

// ── 7) 巨金怪 (M4)｜彈回 60 — 對手 active↔備戰互換（由對手選）
regPre('巨金怪|彈回', (state, _aIdx, _pool) => ({ state, damage: 60 }));
regPost('巨金怪|彈回', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const d = state.players[dIdx];
  // v5.837：化隱/純樸等免疫招式效果的 active 不被強制換位（對齊中央 forceOppSwapPost）。
  if (d.active) {
    const _sg = canApplyEffectToTarget(state, aIdx, d.active, _pool.get(d.active.cardId), 'attack-effect', _pool);
    if (_sg.blocked) return addLog(state, `彈回：${_sg.reason}（不被強制換位）`, aIdx);
  }
  if (!d.active || d.bench.length === 0) {
    return addLog(state, '彈回：對手無備戰可交換', aIdx);
  }
  const s = addLog(state, '彈回：對手必須將戰鬥寶可夢與備戰寶可夢互換（由對手選）', aIdx);
  return withPending(s, {
    type: 'bench-choose',
    actorIdx: dIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'force-opp-swap',  // resolver 已實裝（line 8034）
    params: { label: '彈回', attackerIdx: aIdx },
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// v5.992 「若希望，付出（丟棄/放回）N 個能量 → 加傷/施加狀態」E-10 中央管線
//   Wilson 官方裁定（金屬之錘 QA 一般化）：
//     1. opt-in 一律可選（能量不足/為 0 也可）；付得出多少付多少 = min(available, N)；
//        固定加傷/施加狀態照給全額（付出與效果為獨立事件）。
//        變動加傷（×實付張數，如 擦除球/閃光尖矛/射攻月亮）不走此管線 — 0 張本來就 +0。
//     2. 公平性：opt-in 後引擎強制足額付款（玩家送短少 iids 或 sentinel 但身上有可付能量時
//        自動補足到 min(N, available)），杜絕「拿加成不付費」。
//   使用方式：spec.optInPay 宣告（UI 一般化二段流程）+ regPre/regPost 呼叫本函式；
//   禁逐卡手刻 sentinel 分支。
export interface OptInPaymentOutcome {
  state: GameState;
  /** 玩家是否選「希望」 */
  optedIn: boolean;
  /** 實際付出張數（0 = 無可付 / 被 blockPayment 擋） */
  paidCount: number;
  /** 付出動作被外部效果（如平穩境地擋回手）阻擋 */
  paymentBlocked: boolean;
}
export function resolveOptInPayment(
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  action: { discardedEnergyIids?: string[] } | null | undefined,
  label: string,
  pay: OptInPaySpec,
  opts?: { aiDefault?: 'opt-in' | 'skip'; blockPayment?: boolean },
): OptInPaymentOutcome {
  const chosen = action?.discardedEnergyIids;
  if (chosen !== undefined && !Array.isArray(chosen)) {
    return { state, optedIn: false, paidCount: 0, paymentBlocked: false };
  }
  const aiDefault = opts?.aiDefault ?? 'skip';
  let optedIn: boolean;
  let explicit: string[] = [];
  if (chosen === undefined) {
    optedIn = aiDefault === 'opt-in'; // AI / fallback：無 UI 選擇 → 依各卡既有 AI 行為
  } else if (chosen.length === 0) {
    optedIn = false; // 玩家選「否」
  } else {
    optedIn = true;  // 玩家選「是」（sentinel 或具體 iids）
    explicit = chosen.filter(id => !OPTIN_SENTINELS.has(id));
  }
  if (!optedIn) return { state, optedIn: false, paidCount: 0, paymentBlocked: false };
  if (opts?.blockPayment) return { state, optedIn: true, paidCount: 0, paymentBlocked: true };
  const att = state.players[aIdx].active;
  if (!att) return { state, optedIn: true, paidCount: 0, paymentBlocked: false };
  const filter = pay.energyTypeFilter;
  const eligible = att.energyAttached.filter(e => !filter || energyProvidesType(att, e, filter as import('$lib/cards/types').EnergyType, pool));
  if (eligible.length === 0) return { state, optedIn: true, paidCount: 0, paymentBlocked: false };
  const useUnits = pay.countMode === 'units';
  const fixedDiscard = useUnits && (pay.verb ?? 'discard') === 'discard' && pay.payMax !== null;
  const unitOf = fixedDiscard ? energyUnitCounter(pool, state, aIdx, att)
    : (e: CardInstance) => useUnits ? getEnergyDiscardUnits(e.cardId, att, pool, state, aIdx) : 1;
  const availUnits = eligible.reduce((n, e) => n + unitOf(e), 0);
  const requiredUnits = pay.payMax === null ? availUnits : Math.min(pay.payMax, availUnits);
  // 玩家指定的 iid 優先；不足 requiredUnits 依序自動補足（公平性防護）
  const explicitSet = new Set(explicit);
  const selected = eligible.filter(e => explicitSet.has(e.iid));
  // 固定數量的丟棄保留合法選擇；自動付款採最少張數。其他動詞沿用原補足規則。
  const keepSelection = explicit.length === selected.length && energySelectionValid(selected.map(unitOf), requiredUnits, 'fixed');
  const picked: CardInstance[] = fixedDiscard
    ? (keepSelection ? selected : pickFewestEnergyCards(eligible, requiredUnits, unitOf))
    : [];
  let units = fixedDiscard ? requiredUnits : 0;
  for (const e of eligible) {
    if (units >= requiredUnits) break;
    if (explicitSet.has(e.iid)) { picked.push(e); units += unitOf(e); }
  }
  for (const e of eligible) {
    if (units >= requiredUnits) break;
    if (!explicitSet.has(e.iid)) { picked.push(e); units += unitOf(e); }
  }
  if (picked.length === 0) return { state, optedIn: true, paidCount: 0, paymentBlocked: false };
  const verb = pay.verb ?? 'discard';
  // ⭐⭐⭐v6.407：只**登記**，不動狀態（理由見 queueAttackEnergyPayment 檔頭）。
  //   log 也搬到 flush 才印 ⇒ **log 的順序本身就是時序證據**（「造成 N 點傷害」在前）。
  //   ⚠ `paidCount` 仍然是 `picked.length`：呼叫端的加傷算式完全不變。
  const s = queueAttackEnergyPayment(state, aIdx, picked, verb, label);
  return { state: s, optedIn: true, paidCount: picked.length, paymentBlocked: false };
}

// ── 8) 巨金怪 (M4)｜金屬之錘 150+ — v4.46: 2-stage picker（依官方 QA 修正）
//   卡面：「若希望，將 3 個這隻寶可夢身上附加的【鋼】能量丟棄，增加 150 點傷害。」
//   官方 QA：「丟鋼能」與「+150 傷害」是**獨立事件**，即使身上 0 鋼能也能拿 +150。
//
//   v4.46 改為 binary-yes-no scope，2-stage 流程：
//     Stage 1（spec 提供）: yes/no 選「是否希望 +150」
//     Stage 2（UI 處理）:
//       0 鋼能 → sentinel '__metal_hammer_no_metal__' → +150 不丟
//       1-3 鋼能 → 自動全丟（min=max=count）→ +150
//       4+ 鋼能 → 玩家選 3 顆（picker min=max=3）→ +150
//     Stage 2 在 game/+page.svelte 的 binary-yes-no Yes 按鈕特殊處理。
//
//   耀閃挑戰借此招的處理（slowking_lucario_deck.ts）：
//     - copiedSpec.scope === 'binary-yes-no' → 自動注入 '__yaoshan_borrowed_yes__' sentinel
//     - 此 PRE 偵測 sentinel → +150 不丟（依 QA「不用丟鋼能也能 +150」）
//
//   v4.17 → v4.46 變更原因：v4.17 改成 attacker picker 後破壞兩個 case：
//     1. 自己 巨金怪 用、0 鋼能 → picker 空、玩家只能選 0 → 沒 +150（v4.17 comment 自承）
//     2. 耀閃挑戰借 → sentinel injection 不再觸發 → 借者也 +0（更慘）
//   v4.46 revert 為 binary-yes-no + UI Stage 2，兩個 case 都修好。
ATTACK_PRE_DISCARD_CHOICE.set('巨金怪|金屬之錘', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 150, damagePerEnergy: 0,
  choicePrompt: '是否將最多 3 個【鋼】能量丟棄並增加 150 點傷害？（若身上無鋼能，仍 +150）',
  choiceYesLabel: '是（+150 傷害）',
  choiceNoLabel: '否（僅 150 傷害）',
  // v5.992 一般化：原 v4.46 UI hardcode Stage 2 改由 optInPay 宣告驅動
  optInPay: { payMax: 3, scope: 'attacker', verb: 'discard', energyTypeFilter: 'Metal', countMode: 'units' },
});
regPre('巨金怪|金屬之錘', (state, aIdx, pool, action) => {
  // v5.992 中央收斂 resolveOptInPayment（官方 QA：丟鋼能與 +150 為獨立事件；
  //   opt-in 有鋼能即強制丟 min(3, 持有) — 含借招 sentinel 路徑的公平性補足）
  const pay = ATTACK_PRE_DISCARD_CHOICE.get('巨金怪|金屬之錘')!.optInPay!;
  const r = resolveOptInPayment(state, aIdx, pool, action, '金屬之錘', pay, { aiDefault: 'skip' });
  if (!r.optedIn) return { state: addLog(r.state, '金屬之錘：不希望 → 150 base', aIdx), damage: 150 };
  if (r.paidCount === 0) return { state: addLog(r.state, '金屬之錘：希望 +150 但身上無鋼能 → 不丟 +150 → 300', aIdx), damage: 300 };
  return { state: addLog(r.state, `金屬之錘：丟 ${r.paidCount} 張鋼能 → +150 = 300`, aIdx), damage: 300 };
});

// v2.133 月月熊 赫月ex｜老練招式（被動）— 「血月」所需【無】能量減少對手已獲得獎賞卡數
//   原本血月 cost = 5×Colorless；對手已取 3 張獎賞 → 改為 2×Colorless。
//   engine.ts canAffordAttack 開頭呼叫此 helper 改寫 cost。
export function getUrsalunaBloodMoonEffectiveCost(
  attackerName: string,
  attackName: string,
  state: GameState,
  pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  // v3.69：JSON 內「月月熊 赫月ex」有兩種寫法 — 有空格（SV5a 5 張）vs 無空格（SV8a 2 張）。
  //   normalize 去空格比對才能涵蓋兩變體；之前只認無空格寫法，SV5a 老練招式失效。
  //   line 4242-4243 的 血月 attack post 已有處理雙寫法，這裡是 v3.69 補上 cost-modifier 漏網。
  const normalizedName = attackerName.replace(/\s+/g, '');
  if (normalizedName !== '月月熊 赫月ex'.replace(/\s+/g, '')) return originalCost;
  if (attackName !== '血月') return originalCost;
  const aIdx = state.activePlayerIndex;
  // 對手已獲得獎賞 = 6 - 對手剩餘獎賞
  const oppPrizes = state.players[(1 - aIdx) as 0 | 1].prizes.length;
  const taken = Math.max(0, 6 - oppPrizes);
  // 從 originalCost 移除 `taken` 個 Colorless
  if (taken === 0) return originalCost;
  const reduced: import('$lib/cards/types').EnergyType[] = [];
  let toRemove = taken;
  for (const c of originalCost) {
    if (c === 'Colorless' && toRemove > 0) { toRemove--; continue; }
    reduced.push(c);
  }
  return reduced;
}

// ── 9) 酋雷姆｜反等離子 — 對手棄牌區有名稱含「阿克羅瑪」的卡時，
//   「三重冰霜」所需能量改為 1 個【無】。engine canAffordAttack 必須 hook。
//   實作：engine.ts 內 attack 成本檢查時呼叫此 helper 改寫 cost。
//   為避免在 effects.ts 改 engine，這裡只 export helper 給 engine import。
export function getKyuremElectroplasmaEffectiveCost(
  attackerName: string,
  attackName: string,
  state: GameState,
  pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  if (attackerName !== '酋雷姆') return originalCost;
  if (attackName !== '三重冰霜') return originalCost;
  // 檢查酋雷姆場上有「反等離子」特性（防範同名卡未來不同特性）
  // 對手棄牌區是否有名稱含「阿克羅瑪」的卡
  const aIdx = state.activePlayerIndex;
  const dIdx = (1 - aIdx) as 0 | 1;
  const oppDiscard = state.players[dIdx].discard;
  const hasAcroma = oppDiscard.some(c => {
    const card = pool.get(c.cardId);
    return card?.name?.includes('阿克羅瑪') ?? false;
  });
  if (hasAcroma) return ['Colorless'];
  return originalCost;
}

/**
 * ⭐⭐v6.145 中央閘：**特性型**「招式所需能量改寫」一律先問「這個特性此刻還有效嗎」。
 *
 * 事故：canAffordAttack 內 7 個費用改寫點（狙擊手之眼／化身團結／喧鬧競技／事先準備／
 *   老練招式／反等離子／原始根）全都只判「卡名或特性名對不對」，**完全沒有問特性有沒有
 *   被消除**。行為端實測：把持有者標上 `abilityNullifiedThisTurn`（招式版暗夜羽擊）後，
 *   7 個點的減費／加費**照樣生效** —— 也就是特性明明被消掉了，玩家仍然打得出招式。
 *   （同檔的被動最大HP v5.999、繁茂 v5.601 早就走 isAbilityHolderEffective，
 *     費用改寫這一族是漏網的 outlier。）
 *
 * 涵蓋的消除來源全部由 isAbilityHolderEffective 統一處理：
 *   鐵荊棘ex｜初始化／火箭隊的監視塔（【無】）／傳說的熔岩洞（進化）／
 *   招式版暗夜羽擊（active）／振翼髮｜暗夜羽擊（對手 active）／海兔獸｜黏著束縛（備戰2階）。
 *
 * ⚠ fail-open 的兩種情形（皆為「維持既有行為」而非放行 bug）：
 *   ①場上脈絡不齊（沒有 state／instance／pool）→ 回 true。canAffordAttack 有不傳 state 的呼叫端。
 *   ②這張卡根本沒印這個特性 → 回 true，交由原本的卡名比對決定（不歸本閘管）。
 */
export function isCostModifierAbilityEffective(
  state: GameState | undefined,
  holderInst: CardInstance | null | undefined,
  holderCard: Card | null | undefined,
  holderOwnerIdx: 0 | 1 | undefined,
  abilityName: string,
  pool: Map<string, Card> | undefined,
): boolean {
  if (!state || !holderInst || !holderCard || holderOwnerIdx == null || !pool) return true;
  if (!(holderCard.abilities ?? []).some(a => a.name === abilityName)) return true;
  const loc: 'active' | 'bench' =
    state.players[holderOwnerIdx]?.active?.iid === holderInst.iid ? 'active' : 'bench';
  return isAbilityHolderEffective(state, holderInst, holderCard, holderOwnerIdx, abilityName, loc, pool);
}

/**
 * v6.070 中央 registry：卡面「這隻寶可夢使用招式所需的【無】能量**全部消除**」型特性。
 *   key = 特性名（⚠ 不是卡名 —— 同名卡可能沒有這個特性）；value = 條件述詞。
 *   目前成員：
 *     ・狙擊手之眼（狙射樹梟ex）—— 對手手牌恰為 4 張
 *     ・化身團結（龍捲雲／雷電雲／土地雲／眷戀雲，M6）—— 自己場上四種化身雲**全部**在場
 * ⚠ 只收「全部消除」這一子語意；「減少 N 個【無】」（事先準備／喧鬧競技等）語意不同，不併入。
 */
export const ABILITY_COLORLESS_COST_ZERO = new Map<string, (
  holderCard: Card, state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,
) => boolean>([
  // v2.385 狙射樹梟ex｜狙擊手之眼 — 對手手牌恰為 4 張（中文「恰為4張」= === 4）
  ['狙擊手之眼', (_c, state) => {
    const dIdx = (1 - state.activePlayerIndex) as 0 | 1;
    return state.players[dIdx].hand.length === 4;
  }],
  // v6.070 化身團結（M6・J，四張各一份）—
  //   「若自己的場上有『龍捲雲』『雷電雲』『土地雲』『眷戀雲』，則這隻寶可夢使用招式
  //     所需的【無】能量全部消除。」
  //   ⭐ Wilson 裁定（2026-07-31）：**四種都要同時在場**（AND）。
  //     依據：同一卡包的 鴨嘴炎獸｜拍檔提升 要表達「或」時明寫「或者」，本卡沒寫。
  //   ⚠ 只看**卡名**（不看是不是帶特性的那一版）—— 卡面寫的是卡名，不是特性。
  ['化身團結', (_c, state, aIdx, pool) => {
    const p = state.players[aIdx];
    const names = new Set(
      [...(p.active ? [p.active] : []), ...p.bench].map(c => pool.get(c.cardId)?.name ?? ''),
    );
    return ['龍捲雲', '雷電雲', '土地雲', '眷戀雲'].every(n => names.has(n));
  }],
]);

/**
 * v2.385 狙射樹梟ex｜狙擊手之眼 → v6.070 改為集合驅動（見 ABILITY_COLORLESS_COST_ZERO）。
 *   attacker 只要**自己**帶了登錄在冊的特性且條件成立，其所有招式的【無】需求全部消除。
 * ⚠ 這是「這隻寶可夢」型（不是場上任一隻），所以只讀 attackerCard 自己的 abilities。
 */
export function getDecidueyeSnipeEffectiveCost(
  attackerCard: Card,
  state: GameState,
  originalCost: import('$lib/cards/types').EnergyType[],
  pool: Map<string, Card> | undefined,
  // ⭐v6.145：**必填**——「這個特性此刻有效嗎」。刻意不給預設值，
  //   新增呼叫端若忘了傳，TypeScript 直接報錯（而不是靜默地又變回沒有 gate 的舊行為）。
  abilityEffective: (abilityName: string) => boolean,
): import('$lib/cards/types').EnergyType[] {
  const abs = attackerCard.abilities ?? [];
  if (abs.length === 0) return originalCost;
  const aIdx = state.activePlayerIndex as 0 | 1;
  const hit = abs.some(a => {
    const cond = ABILITY_COLORLESS_COST_ZERO.get(a.name);
    return !!cond && abilityEffective(a.name) && cond(attackerCard, state, aIdx, pool ?? new Map());
  });
  if (!hit) return originalCost;
  // 移除 cost 中的 Colorless（【無】能量需求消除）
  const filtered = originalCost.filter(c => c !== 'Colorless');
  return filtered.length === originalCost.length ? originalCost : filtered;
}

/**
 * v2.997 好勝毛蟹｜事先準備 / 輕身鱈｜事先準備
 *   卡面：「這隻寶可夢使用招式所需的【無】能量，減少自己的棄牌區的『海岱』的張數。」
 *   範圍：對持有此特性的寶可夢的所有招式生效（卡面非 attack-specific）。
 *   實作：count 自方棄牌區內 cardName === '海岱' 的張數 N，從 cost 移除 N 個 Colorless。
 *   兩張卡共用同一個 helper（卡名 OR 判斷）。
 */
export function getCorphishPreparationEffectiveCost(
  attackerName: string,
  _attackName: string,
  state: GameState,
  pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  if (attackerName !== '好勝毛蟹' && attackerName !== '輕身鱈') return originalCost;
  const aIdx = state.activePlayerIndex;
  const ownDiscard = state.players[aIdx].discard;
  const haidaiCount = ownDiscard.reduce((acc, c) => {
    const card = pool.get(c.cardId);
    return acc + (card?.name === '海岱' ? 1 : 0);
  }, 0);
  if (haidaiCount === 0) return originalCost;
  // 從 originalCost 移除最多 haidaiCount 個 Colorless
  const reduced: import('$lib/cards/types').EnergyType[] = [];
  let toRemove = haidaiCount;
  for (const c of originalCost) {
    if (c === 'Colorless' && toRemove > 0) { toRemove--; continue; }
    reduced.push(c);
  }
  return reduced.length === originalCost.length ? originalCost : reduced;
}

/**
 * v2.997 熾焰咆哮虎ex｜喧鬧競技
 *   卡面：「這隻寶可夢使用招式所需的【無】能量，減少對手的備戰寶可夢的數量。」
 *   範圍：對熾焰咆哮虎ex 持有的所有招式生效。
 *   實作：對手備戰數 N（最多 5），從 cost 移除 N 個 Colorless。
 */
export function getSkeledirgeRowdyContestEffectiveCost(
  attackerName: string,
  _attackName: string,
  state: GameState,
  _pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  if (attackerName !== '熾焰咆哮虎ex') return originalCost;
  const aIdx = state.activePlayerIndex;
  const oppBenchCount = state.players[(1 - aIdx) as 0 | 1].bench.length;
  if (oppBenchCount === 0) return originalCost;
  const reduced: import('$lib/cards/types').EnergyType[] = [];
  let toRemove = oppBenchCount;
  for (const c of originalCost) {
    if (c === 'Colorless' && toRemove > 0) { toRemove--; continue; }
    reduced.push(c);
  }
  return reduced.length === originalCost.length ? originalCost : reduced;
}

/**
 * v2.997 瑪力露麗｜亮亮泡
 *   卡面：「若自己的場上有『太晶』寶可夢，則這隻寶可夢使用『捨身衝撞』所需的能量，
 *         改為 1 個【超】能量。」
 *   範圍：限定 attackName === '捨身衝撞'。
 *   實作：自方場上（active+bench）有 tag 太晶 的寶可夢時，cost 整個替換為 ['Psychic']。
 */
export function getAzumarillSparkleSplashEffectiveCost(
  attackerName: string,
  attackName: string,
  state: GameState,
  pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  if (attackerName !== '瑪力露麗') return originalCost;
  if (attackName !== '捨身衝撞') return originalCost;
  const aIdx = state.activePlayerIndex;
  const me = state.players[aIdx];
  const all: CardInstance[] = [...(me.active ? [me.active] : []), ...me.bench];
  const hasTera = all.some(c => pool.get(c.cardId)?.tags?.includes('太晶'));
  if (!hasTera) return originalCost;
  return ['Psychic'];
}

/**
 * v2.997 音波龍｜調諧迴響
 *   卡面：「若自己的手牌與對手的手牌張數相同，則這隻寶可夢使用『恐慌嚎鳴』所需的
 *         能量全部消除。」
 *   範圍：限定 attackName === '恐慌嚎鳴'。
 *   實作：state.players[aIdx].hand.length === state.players[1-aIdx].hand.length 時，
 *         cost 替換為空陣列 []。
 */
export function getSonidoTuningResonanceEffectiveCost(
  attackerName: string,
  attackName: string,
  state: GameState,
  _pool: Map<string, Card>,
  originalCost: import('$lib/cards/types').EnergyType[],
): import('$lib/cards/types').EnergyType[] {
  if (attackerName !== '音波龍') return originalCost;
  if (attackName !== '恐慌嚎鳴') return originalCost;
  const aIdx = state.activePlayerIndex;
  if (state.players[aIdx].hand.length !== state.players[(1 - aIdx) as 0 | 1].hand.length) {
    return originalCost;
  }
  return [];
}

/**
 * v2.997 請假王ex｜懶怠個性
 *   卡面：「若對手的場上沒有『寶可夢【ex】・【V】』，則這隻寶可夢無法使用招式。」
 *   範圍：對 請假王ex 的所有招式生效。
 *   實作：engine getAvailableAttacks + ATTACK handler 兩處呼叫此 helper，
 *         若對手場上沒有任何 ex/V 寶可夢 → 回傳 true（禁止）。
 *   ex/V 判定：subtype === 'ex' / name 結尾含 ex/EX/V/VMAX/VSTAR（與既有 isExV 一致）。
 */
export function isLazyTraitBlockingAttack(
  attacker: CardInstance,
  state: GameState,
  pool: Map<string, Card>,
): boolean {
  const atkCard = pool.get(attacker.cardId);
  if (atkCard?.name !== '請假王ex') return false;
  // 防範同名卡未來不同特性 — 必須有「懶怠個性」特性
  if (!atkCard.abilities?.some(a => a.name === '懶怠個性')) return false;
  // ⚠ v6.113：這裡**只判卡面條件**（對手場上有沒有 ex/V）。
  //   「特性有沒有被消除」一律交給 engine 的 selfAttackPreconditionBlock →
  //   isAbilityHolderEffective 統一處理（火箭隊的監視塔／傳說的熔岩洞／鐵荊棘ex 初始化／
  //   招式版暗夜羽擊／振翼髮 passive 全都涵蓋）。
  //   舊版在這裡自己 gate 了監視塔一種，結果**漏掉其餘四種**——那正是 v6.113 修的 bug。
  const aIdx = state.activePlayerIndex;
  const dIdx = (1 - aIdx) as 0 | 1;
  const opp = state.players[dIdx];
  const oppAll: CardInstance[] = [...(opp.active ? [opp.active] : []), ...opp.bench];
  const hasExV = oppAll.some(inst => {
    const c = pool.get(inst.cardId);
    if (!c) return false;
    // ⭐v6.403 收斂：卡面「若對手的場上沒有「寶可夢【ex】・【V】」，則這隻寶可夢無法使用招式。」
    //   （原本手刻的 6 條 or 就是 isRuleBoxExOrV 的展開，收斂後判準只有一份）。
    return isRuleBoxExOrV(c);
  });
  return !hasExV; // 沒有 ex/V → block attack
}

/**
 * v2.997 小嘴蝸 / 蓋蓋蟲｜刺激進化
 *   卡面：「若自己的場上有『蓋蓋蟲』（小嘴蝸 持有此特性時的對應卡名相反），
 *         則這隻寶可夢就算在自己的最初回合或者剛使出的回合，也可進化。」
 *   範圍：base 是小嘴蝸 / 蓋蓋蟲，且 base 卡有「刺激進化」特性。
 *   實作：engine canEvolve（getEvolvableTargets）+ EVOLVE handler 兩處呼叫，
 *         若 base 卡名相符 + 自方場上（active+bench）有 partner → 允許 bypass
 *         isFirstTurn / justPlaced / evolvedThisTurn 三項 gate。
 *   注意：partner 自身不需要有此特性（卡面條件是「場上有 X」，不限同名疊加）。
 */
export function hasShellinkEvolveBypass(
  baseCard: Card,
  /** ⭐ v6.204：新增 base 的**場上實體** —— 原簽名有 state 卻沒有 holder inst，問不到中央閘。 */
  baseInst: CardInstance | null | undefined,
  state: GameState,
  ownerIdx: 0 | 1,
  pool: Map<string, Card>,
): boolean {
  // base 必須是小嘴蝸 或 蓋蓋蟲，且有「刺激進化」特性
  if (baseCard.name !== '小嘴蝸' && baseCard.name !== '蓋蓋蟲') return false;
  // ⭐ v6.204：小嘴蝸／蓋蓋蟲 = Basic /【草】/ 非規則 ⇒ 熔岩洞・監視塔・初始化・黏著束縛都
  //   打不到；打得到的是招式版暗夜羽擊與 passive 振翼髮｜暗夜羽擊（僅戰鬥位）。
  //   ⚠ 卡面條件「若自己的場上有『蓋蓋蟲』」的**partner 不需要有特性**（卡面只寫「場上有 X」），
  //     所以 partner 那一段**不加** gate —— 只有「這隻寶可夢」（＝特性持有者 base）要問。
  if (!_v6196HasEffAbilByInst(state, ownerIdx, baseInst, pool, '刺激進化')) return false;
  // partner = 另一張（小嘴蝸 → 蓋蓋蟲；蓋蓋蟲 → 小嘴蝸）
  const partnerName = baseCard.name === '小嘴蝸' ? '蓋蓋蟲' : '小嘴蝸';
  const me = state.players[ownerIdx];
  const all: CardInstance[] = [...(me.active ? [me.active] : []), ...me.bench];
  return all.some(c => pool.get(c.cardId)?.name === partnerName);
}

/**
 * v2.997 海豚俠ex｜全能靈魂（rule marker）
 *   卡面：「這張卡只可依據『海豚俠』的特性『全能變身』的效果放置於場上。」
 *   實作：engine PLAY_BASIC handler 進入時呼叫；若卡名為 海豚俠ex 且有此特性 →
 *         回傳 true → engine 拒絕從手牌打出（傳回原 state + addLog）。
 *   全能變身（H 標）目前未實裝（engine 沒對應 hook），但本 marker 仍 block
 *   PLAY_BASIC，避免玩家直接從手牌打出海豚俠ex。
 */
// ⭐v6.528：判準搬到 leaf usable-gates.ts（壯偉碩木的畫面／AI／resolver 也要用），這裡 re-export 保持既有 import 不變。
export { isAllPowerSoulBlocked } from './usable-gates';
import { abilityDeckUsable } from './usable-gates';   // ⭐v6.771


// ══════════════════════════════════════════════════════════════════════════════
// v2.133 — 電電蟲 + 超級袋獸厄鬼椪 預組新卡實裝
//   特性 6 個：複眼（已加 PASSIVE_ATTACK_BONUS）/ 勤奮之心 / 老練招式（已加 helper）
//             / 迅速游標 / 藏青浪濤 / 沉雪
//   訓練家/能量 3 個：貴重手推車（Item ACE SPEC）/ 電氣球（Tool）/ 薄霧能量（Special Energy）
// ══════════════════════════════════════════════════════════════════════════════

// ── 皮卡丘ex｜勤奮之心 ─────────────────────────────────────────────────────
// 卡面：HP 全滿時受招式而昏厥 → 不昏厥，剩下 HP=10 留場。
// v2.133 實裝為 PASSIVE_PREVENT_KO map（不再簡化）：engine 在 wouldBeKO 路徑
// 走完 TOOL_PREVENT_KO 後再查 PASSIVE_PREVENT_KO，命中則攔下擊倒並留 leaveHP。
// 與「自帶倖存鍛鍊器但不消耗」效果等價，且不依賴實際 Tool 卡。
export const PASSIVE_PREVENT_KO = new Map<string, (
  holderInst: CardInstance, holderCard: Card, incomingDamage: number
) => { prevent: boolean; leaveHP: number }>();
// v5.596 擲幣型 prevent-KO 特性（堅忍之軀/不朽身軀）：呼叫端(engine inline + applyPreventKOToVictim)
//   要走 flipCoinsWithLog 擲 1 幣，正面才真的防 KO（其餘如勤奮之心/結實是滿血條件型，無幣）。
export const COIN_PREVENT_KO_ABILITIES = new Set<string>(['堅忍之軀', '不朽身軀']);
// >>> v6521-prevent-ko-order
/**
 * ⭐v6.521 「這一下會昏厥時，有哪個道具、哪個特性可以防止昏厥」——**不擲幣、不改盤面**的純查詢。
 *   官方 Q&A（綠寶石風暴）：倖存鍛鍊器與不朽身軀同時可用時，持有者可以選擇處理順序。
 *   兩者都回名稱 ⇒ engine 主管線開順序選擇視窗；effects 狙擊／多目標路徑則先處理特性（持有者的最佳順序，見 applyPreventKOToVictim）。
 *   判準與實際套用的兩段完全相同（道具：阻礙之塔失效；特性：isAbilityHolderEffective＋fn.prevent）。
 */
export function preventKoCandidates(
  state: GameState, inst: CardInstance, card: Card | undefined, ownerIdx: 0 | 1, isActive: boolean,
  baseDamage: number, pool: Map<string, Card>, toolsJammed: boolean,
): { tool: string | null; ability: string | null } {
  if (!card || baseDamage <= 0) return { tool: null, ability: null };
  // ⭐v6.522：與 applyPreventKo 共用同兩支 helper（判準只有一份）
  const tool = toolsJammed ? null : (firstPreventKoTool(inst, card, baseDamage, pool)?.toolCard.name ?? null);
  const ability = preventKoAbilityList(state, inst, card, ownerIdx, isActive, baseDamage, pool)[0]?.name ?? null;
  return { tool, ability };
}
/**
 * ⭐v6.521 防止昏厥的處理順序：**唯一判準**（engine 主管線與 effects 狙擊路徑都問這裡，不各寫一份）。
 *   - 道具、特性只有一邊能用（或都不能）⇒ 'tool'（＝原本「先道具、後特性」，沒有差別）
 *   - 兩者都能用、持有者已經選過 ⇒ 照選擇
 *   - 兩者都能用、還沒選：能暫停回到攻擊前（engine 攻擊戰鬥寶可夢）⇒ 'ask' 開選擇視窗；
 *     不能暫停（招式效果裡的狙擊／多目標／延後傷害）⇒ 'ability'（持有者的最佳順序：特性成功道具留著，失敗再用道具）
 */
export function preventKoOrderDecision(
  cand: { tool: string | null; ability: string | null }, chosen: 'ability' | 'tool' | null | undefined, canPause: boolean,
): 'ask' | 'ability' | 'tool' {
  if (!cand.tool || !cand.ability) return 'tool';
  if (chosen === 'ability' || chosen === 'tool') return chosen;
  return canPause ? 'ask' : 'ability';
}
// <<< v6521-prevent-ko-order
PASSIVE_PREVENT_KO.set('勤奮之心', (inst, card, _dmg) => {
  // 全血才能觸發（damage === 0）
  if (inst.damage > 0) return { prevent: false, leaveHP: 0 };
  // 一回合限一次：使用 inst.activeIndustryHeartUsedThisGame 作旗標（暫不限）
  // 卡面沒明說「一場限一次」，所以每次滿血被打都觸發。
  return { prevent: true, leaveHP: 10 };
});

// v2.93b 岩殿居蟹（SV11B）｜結實 ─────────────────────────────────────────────
// 卡面：「這隻寶可夢的HP是全滿的狀態下，這隻寶可夢受到招式的傷害而【昏厥】時，
//        這隻寶可夢不會【昏厥】，而是以剩餘HP為「10」的狀態留在場上。」
// 邏輯與「勤奮之心」完全一致 — 直接共用 PASSIVE_PREVENT_KO 機制。
// 注意：岩殿居蟹 SV11B 版本特性是「結實」；M2a/MC/SV9a 版本是「神秘石居」（在 PASSIVE_IMMUNITY 已實裝）。
PASSIVE_PREVENT_KO.set('結實', (inst, _card, _dmg) => {
  if (inst.damage > 0) return { prevent: false, leaveHP: 0 };
  return { prevent: true, leaveHP: 10 };
});

// v2.992 超級摔角鷹人ex(I) | 堅忍之軀 — 受招式傷害昏厥時擲 1 幣，正面留 10HP（無滿血條件）。
// v5.596：擲幣移至呼叫端走 flipCoinsWithLog（見 COIN_PREVENT_KO_ABILITIES）→ 有 log/動畫/線上同步；
//   fn 只回報「擲到正面就能防」的意圖，是否真防由呼叫端擲幣決定。
PASSIVE_PREVENT_KO.set('堅忍之軀', (_inst, _card, _dmg) => ({ prevent: true, leaveHP: 10 }));

// v4.89 棄世猴(M5) | 不朽之軀 — 與「堅忍之軀」邏輯完全等價
// 卡面：「這隻寶可夢因招式傷害而【昏厥】時，擲 1 次硬幣，若為正面，這隻寶可夢
//        不會【昏厥】，並以剩餘 HP 為「10」的狀態留在場上。」
// engine 觸發點：wouldBeKO (baseDamage > 0 由招式傷害) → 走 PASSIVE_PREVENT_KO map，
// 卡面「因招式傷害而昏厥」這個前提天然成立（engine 不會在特性 KO 或自殺 KO 時呼叫此 hook）。
PASSIVE_PREVENT_KO.set('不朽身軀', (_inst, _card, _dmg) => ({ prevent: true, leaveHP: 10 }));  // v5.596 擲幣移至呼叫端(flipCoinsWithLog)

// ============================================================================
// v2.992 Group 1 — 7 new passive hook maps
// ============================================================================

/** 條件式被動受傷減免：fn(inst, card) => 要減的點數(0=不觸發) */
export const PASSIVE_DAMAGE_REDUCE_COND = new Map<string, (
  inst: CardInstance, card: Card,
) => number>([
  // 雷吉洛克(I) | 岩石盔甲 — 附能量時受招式傷害 -30
  ['岩石盔甲', (inst) => inst.energyAttached.length > 0 ? 30 : 0],
  // v6.070 大鋼蛇(M6・J) | 高密度盔甲 —
  //   「若這隻寶可夢的HP是全滿的狀態，則這隻寶可夢受到對手的寶可夢招式的傷害『-60』點。」
  //   ⚠「HP 全滿」= 身上沒有傷害指示物（damage === 0）。不可讀 getEffectiveHP 去比
  //     ——+HP 道具/特性讓上限變動時，damage===0 仍然就是「全滿」。
  //   ⚠ 同名卡陷阱：另有 I 標【鋼】大鋼蛇（無特性），本 map 以特性名為 key，不會撞號。
  ['高密度盔甲', (inst) => (inst.damage ?? 0) === 0 ? 60 : 0],
]);

/**
 * v5.294: 依攻擊者屬性條件的被動受傷減免：fn(victim_inst, victim_card, attacker_card) => 要減的點數.
 * 套用點: engine.ts (active 防守) + effects.ts _applyBenchAbilityReduce (bench 防守).
 *
 * 與 PASSIVE_DAMAGE_REDUCE_COND 區別：本 map 額外接 attacker_card 用以判定屬性條件
 *   (如「受到【火】或【水】寶可夢招式」這種屬性限制)
 */
export const PASSIVE_DAMAGE_REDUCE_BY_ATTACKER = new Map<string, (
  inst: CardInstance, card: Card, attackerCard: Card | undefined,
  /** ⭐v6.702 攻擊方此刻的場上有效屬性（呼叫端用 getAttackerEffectiveTypes 算好傳入）。 */
  attackerTypes: string[],
) => number>([
  // 白海獅(M2) | 厚脂肪 — 對手【火】或【水】寶可夢招式 -30
  // JSON: 「這隻寶可夢受到對手的【火】或者【水】寶可夢招式的傷害『-30』點。」
  //   ⭐v6.702「【火】或者【水】寶可夢」＝攻擊方場上有效屬性；多屬性也只算一次（-30 不疊）
  ['厚脂肪', (_inst, _card, atk, atkTypes) => {
    if (!atk || atk.supertype !== 'Pokemon') return 0;
    return (atkTypes.includes('Fire') || atkTypes.includes('Water')) ? 30 : 0;
  }],
]);

/** 受招式傷害時擲硬幣免傷 */
export const PASSIVE_COIN_AVOID = new Map<string, (
  inst: CardInstance, card: Card, pool: Map<string, Card>,
) => boolean>([
  // 變隱龍(H) | 躲藏高手 — 無條件擲幣
  ['躲藏高手', () => true],
  // 吉雉雞(H) | 腎上腺費洛蒙 — 附惡能量時擲幣
  // ⭐v6.398：卡面「若這隻寶可夢身上附有【惡】能量卡」⇒ 走中央 host-aware 述詞
  //   （原本 inline 一份，漏古舊能量／稜鏡附於【基礎】／火箭隊能量 —— 這些都視為提供【惡】）。
  ['腎上腺費洛蒙', (inst, _card, pool) => hostHasEnergyType(inst, 'Darkness', pool)],
]);

/** 被招式 KO 時對攻擊者放指示物 */
export const PASSIVE_KO_RETALIATION = new Map<string, { counters: number }>([
  // 沙鈴仙人掌(I) | 炸裂針 — 戰鬥場 KO 時放 6 個指示物
  ['炸裂針', { counters: 6 }],
]);

/** 受招式 KO 時的廣義 hook(不只放指示物)
 * v4.893：加 defenderInst?: CardInstance（KO 前的 instance 快照，含 energyAttached
 *         / toolAttached / damage 等）。給需要讀取 KO 前狀態的特性（如 密勒頓 光子纜線）。
 *         向後相容：舊 fn 簽名忽略此參數仍可運作。 */
export type PassiveOnKoFn = (
  state: GameState,
  dIdx: 0 | 1,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  defenderCard: Card,
  defenderInst?: CardInstance,
) => GameState;
/**
 * ⭐⭐⭐ v6.260：卡面**沒有**「在戰鬥場」的 on-KO 特性（備戰被對手招式傷害 KO 也觸發）。
 * 供 fireDefenderOnKO ②③ 段共用（fail-closed：未宣告 = 只在戰鬥場觸發）。
 * 卡面逐字（static/cards 台灣官方）：
 *   桃歹郎｜最後鎖鏈（M2a 14775/16421/16422，I 標）
 *   「這隻寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，從自己的牌庫任意選擇1張卡加入手牌。並且重洗牌庫。」
 *     —— 沒有「在戰鬥場」⇒ 備戰也觸發。
 *   對照（卡面有「在戰鬥場」，不列入）：沙之羽擊（M-P-I 14432）／光子纜線（M-P-J 19235）／
 *   炸裂針（SV9 12468）。鬆口氣（獎賞修正）已走 PASSIVE_KO_PRIZE_ADJUST（v6.259，
 *   koVictimAbilityPrizeAdjust 不做位置 gate，備戰本來就涵蓋）。
 */
//   ⭐v6.355：耿鬼ex｜死亡宣告（M6a 076/103，id 19988）卡面同樣**沒有**「在戰鬥場」：
//     「這隻寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，自己擲1次硬幣。
//       若為正面，則將使用招式的寶可夢【昏厥】。」
//     ⇒ 備戰區被狙擊／全體傷害 KO 時照樣觸發。
//     （v6.347 曾因「兩條 KO 管線相對 addPendingPrize 順序相反」把它整個撤回；
//      v6.355 改接下方的 PASSIVE_ON_KO_AFTER_PRIZE ＋ 單一 drain 點之後解除，見該段註解。）
//   ⚠ 本 Set 供 fireDefenderOnKO ②③④ 三段共用（fail-closed：未宣告 = 只在戰鬥場觸發）。
export const PASSIVE_ON_KO_BENCH_ALSO = new Set<string>(['最後鎖鏈', '死亡宣告']);
// ⚠⚠⚠ v6.347 這裡曾經是「耿鬼ex｜死亡宣告 待站長裁示、未實裝」的理由，⭐v6.355 已解除。
//   歷史（**不要刪**，這是設計判準的由來）：
//     卡面「這隻寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，自己擲1次硬幣。
//           若為正面，則將使用招式的寶可夢【昏厥】。」
//     觸發時機落在 PASSIVE_ON_KO，但效果是「**把攻擊方也昏厥**」——會發獎賞、會把攻擊方的
//     active 清成 null、甚至可能終局。而 PASSIVE_ON_KO 在兩條 KO 管線中相對 addPendingPrize
//     的執行點**是相反的**：
//       ・engine.ts 主 ATTACK 管線：addPendingPrize → PASSIVE_ON_KO
//       ・effects.ts dealAttackDamageToTarget：fireDefenderOnKO（→PASSIVE_ON_KO）→ addPendingPrize
//     v6.347 行為端實測：主管線攻擊方取 2 張獎賞（剩 4）；中央 helper 取 0 張（剩 6）。**不等價。**
//   ⇒ v6.355 的解法：新增 PASSIVE_ON_KO_AFTER_PRIZE 家族（見下方），
//     入列兩點共用同一支 gate、出列**只有一個點**（engine.sanityKOSweep）⇒ 結構上不可能分岔。
//   ⚠ 以下三條**禁令**依然成立（v6.355 的實作全部遵守，守衛 scripts/test-v6355-death-declaration.mjs 釘住）：
//     ① 不可以掛在 PASSIVE_KO_RETALIATION（它的型別只有 { counters }）。
//     ② 不可以用 selfKOInstance（那是「使用者**自己**昏厥」的語意）。
//     ③ 不可以「把攻擊方的 damage 設到有效 HP、交給 sanityKOSweep」——
//        那會把「效果昏厥」偽裝成「招式傷害昏厥」，錯誤地讓防 KO 道具（勤奮之心／結實／
//        堅忍之軀／倖存鍛鍊器）、影藏／古舊能量的獎賞修正、以及傷害路徑的免疫閘全部被套用；
//        而且那條路的獎賞是 sanityKOSweep 自己算的 prizesForKO（**繞過** v6.259 的中央獎賞
//        管線 koPrizesAdjusted／koVictimAbilityPrizeAdjust），觸發時機也整個交給 sweep，
//        本家族「兩條管線由同一行決定」的保證會消失。
//     ⇒ v6.355 改走既有中央路徑 koTargetByAttackEffect（「讓**別人**因效果昏厥」的唯一入口）：
//        它 ① 直接把目標移出場（不走 damage 管線 ⇒ 防 KO／傷害免疫閘都不會被套用）
//           ② 獎賞走 koPrizesAdjusted(..., koByAttackDamage=false)（⇒ 影藏／古舊能量不生效，
//              官方判例 PTCG_RULES.md L2544：「因招式的效果[昏厥]，影藏不會生效」同一句型）
//           ③ recordOppKO(..., byDamage=false)（復仇家族不誤觸發）。
export const PASSIVE_ON_KO = new Map<string, PassiveOnKoFn>([
  // 桃歹郎(I) | 最後鎖鏈 — 從牌庫任選 1 張加手 + 重洗
  ['最後鎖鏈', (state, dIdx, _aIdx, _pool, _defCard) => {
    if (state.players[dIdx].deck.length === 0) {
      return addLog(state, '最後鎖鏈：牌庫為空，無法觸發', dIdx);
    }
    const s = addLog(state, '最後鎖鏈：從牌庫任選 1 張加手牌（並重洗）', dIdx);
    return withPending(s, {
      type: 'deck-search',
      actorIdx: dIdx, sourcePlayerIdx: dIdx,
      filter: 'Any',
            // ⭐ v6.126 官方裁定（PTCG_RULES.md L1454 親送無人機／L1708 仙后／L2333 君主蛇ex｜青草命令／
      //   L1373 呆呆王ex｜才智頭擊）：從牌庫「**任意選擇**」（無類別限定）**不可以 1 張都不選**，
      //   必須選 1 張以上 —— 因為牌庫非空就一定找得到「任意 1 張」，不適用官方 fail-to-find。
      //   ⚠ 卡面就算寫「若希望」也一樣（君主蛇ex 就是「若希望，任意選擇最多3張」卻被裁定必選）。
      //   ⚠ 對照：**帶條件**的搜尋（找寶可夢卡／能量卡…）仍可宣告「找不到」而選 0。
      minCount: 1, maxCount: 1,
      effectKey: 'search-to-hand-reshuffle',
      // v6.097：桃歹郎｜最後鎖鏈 特性卡面「…從自己的牌庫任意選擇1張卡加入手牌。並且重洗牌庫。」
      //   **沒有**「在給對手看過後」→ 卡名不可對外公開。
      params: { privateReveal: true },
    });
  }],
  // ⭐⭐⭐ v6.259：願增猿ex｜鬆口氣已**移出 PASSIVE_ON_KO**，改接 PASSIVE_KO_PRIZE_ADJUST。
  //   原因：它的舊實作是「從攻擊方手牌把剛拿的獎賞卡拿回來」（claw-back），
  //   而 claw-back **依賴 addPendingPrize 已經跑過**。兩條管線順序相反：
  //     ・engine.ts 主 ATTACK：addPendingPrize → PASSIVE_ON_KO（恰好可行）
  //     ・effects.ts dealAttackDamageToTarget：fireDefenderOnKO → addPendingPrize（順序相反）
  //   → 走中央 helper 的招式（超級路卡利歐ex｜波動突刺等）手牌空時完全不發動，
  //     手牌非空時更糟：把攻擊方一張**真的手牌**塞進獎賞堆（且那張多抽的獎賞已經被看過）。
  //   → 改成「獎賞張數修正子」後，根本不存在順序依賴。
  // v2.998 沙漠蜻蜓｜沙之羽擊 — 在戰鬥場被招式 KO 時，將對手牌庫上方 2 張卡丟棄
  // 卡面：「進化時 + 被招式 KO 時，各可使用 1 次」— 此處為 KO 端，進化端走 regA。
  // PASSIVE_ON_KO 只在「被招式 KO」時觸發（engine 篩選），不會誤觸特性 KO。
  ['沙之羽擊', (state, dIdx, aIdx, pool, defCard) => desertDragonflyOnKo(state, dIdx, aIdx, pool, defCard)],

  // v4.893 密勒頓(M5) | 光子纜線 — 在戰鬥場 KO 時，從身上基本能量最多 2 張改附給 1 隻備戰
  // 卡面：「這隻寶可夢在戰鬥場受到對手寶可夢的招式傷害而【昏厥】時，從這隻寶可夢身上
  //        附加的『基本能量』最多選擇 2 張，改附給 1 隻備戰寶可夢。」
  // 注意：engine PASSIVE_ON_KO 呼叫時已在 KO sweep 後（active=null，能量已進 discard）。
  //       透過 v4.893 擴充的 defenderInst 參數拿到 KO 前的快照，提取 basic 能量 iids。
  //       資源（actual 移動）由 m5_preview.ts regR('m5-mirieton-photon-code') 完成。
  // v5.846：N≥3 張基本雷能量時,讓玩家從棄牌區選哪 2 張(原 auto-pick 前 2 = 技術債)。
  ['光子纜線', (state, dIdx, _aIdx, pool, _defCard, defInst) => {
    if (!defInst) return state;
    // v5.710：卡面 19171(M5正式)「基本【雷】能量」(原實作沿用 preview「光子密碼」的任意基本能量→
    //   會誤搬非雷基本能量)。限基本【雷】(基本能量限定,非視為雷的特殊能量,故 isBasic+Lightning 非 energyProvidesType)。
    const basicEnergyIids = defInst.energyAttached
      .filter(e => {
        const ec = pool.get(e.cardId);
        return ec?.supertype === 'Energy' && ec?.subtype === 'Basic'
          && (ec.pokemonType === 'Lightning' || /【雷】/.test(ec.name ?? ''));
      })
      .map(e => e.iid);
    if (basicEnergyIids.length === 0) {
      return addLog(state, '光子纜線：身上無基本能量，效果不發動', dIdx);
    }
    const defPlayer = state.players[dIdx];
    if (defPlayer.bench.length === 0) {
      return addLog(state, '光子纜線：備戰區無寶可夢，效果不發動', dIdx);
    }
    const maxPick = Math.min(2, basicEnergyIids.length);
    return withPending(
      addLog(state, `光子纜線：從自身基本【雷】能量最多選擇 ${maxPick} 張，改附於 1 隻備戰寶可夢（可不選）`, dIdx),
      {
        type: 'discard-search',
        actorIdx: dIdx, sourcePlayerIdx: dIdx,
        minCount: 0, maxCount: maxPick,
        // v6.129 卡面「選擇最多2張**這隻寶可夢身上附加的**『基本【雷】能量』卡」。
        //   ⚠原本 validIids 寫在 pending **頂層** → 型別沒這個欄位、三端(UI/AI/engine)全讀
        //   params.validIids → 限制完全失效：UI 顯示**整個棄牌區**、resolver 又不驗卡型，
        //   玩家可把棄牌區任意 2 張卡（訓練家/寶可夢）當能量附到備戰寶可夢身上。
        //   修：filter 補上卡型（中央 discard-search 的 'BasicEnergy:<屬性>' prefix）＋
        //       validIids 移進 params（本次 KO 前的身上能量快照，兩者取交集）。
        filter: 'BasicEnergy:Lightning',
        effectKey: 'photon-code-pick-energy',
        // ⭐ v6.126 站長裁定 B 案：兩段一致可跳過。
        //   ⚠ phase 2（'m5-mirieton-photon-code'）早就在 OPTIONAL 白名單（log 寫「或跳過」），
        //   phase 1 卻強制 → 玩家被迫選能量、再在第二步跳過（淨零效果）。半套必錯。
        params: { label: '光子纜線', allowSkipZero: true, validIids: basicEnergyIids },
      },
    );
  }],
]);

// >>> v6771-ko-energy-order
/**
 * ⭐⭐v6.771（站長 2026-12-27 判定第 16 題；官方 Q&A 託付願望 × 學習裝置：自己的兩個「昏厥時」效果由持有人選順序）
 *   會動「昏厥寶可夢身上能量」的昏厥時效果：沉重接力棒、光子纜線（各選幾張）、潛者捕捉（全部放回手牌）。
 *   ・潛者捕捉一次拿走全部 ⇒ 與另一個效果搶同一批能量時，先後會改變結果 ⇒ 問持有人（順序視窗同 v6.637）。
 *   ・只有「各選幾張」的效果同時發動 ⇒ 哪個先選都能得到同樣的結果 ⇒ 不問，後面那個浮上來時重算候選。
 *   ・希望護身符、牽絆披帶、最後鎖鏈（牌庫）、沙之羽擊（對手牌庫）、炸裂針／死亡宣告（攻擊方）與能量無關 ⇒ 不問。
 */
const KO_ENERGY_CLAIMS: Record<string, string> = {
  'heavy-baton-pick-energies': '寶可夢道具「沉重接力棒」',
  'photon-code-pick-energy': '特性「光子纜線」',
  'diver-catch-confirm': '特性「潛者捕捉」',
};
export const KO_ENERGY_ORDER = 'v6771-ko-energy-order';
function koEnergyClaimIids(sel: PendingSelection | null | undefined): string[] {
  if (!sel || !KO_ENERGY_CLAIMS[sel.effectKey]) return [];
  if (sel.effectKey !== 'diver-catch-confirm') return (sel.params?.validIids as string[] | undefined) ?? [];
  return ((sel.params?.heldEnergy as CardInstance[] | undefined) ?? []).map(e => e.iid);   // 已排過順序的（heldIids）不再問
}
/** engine.applyActionImpl 尾段（潛者捕捉的視窗排好之後）呼叫：把搶同一批能量的兩個視窗換成一個順序視窗。 */
export function arrangeKoEnergyOrder(state: GameState): GameState {
  if (!state.pendingSelection || state.phase !== 'playing') return state;
  const all = [state.pendingSelection, ...(state.pendingChainQueue ?? [])];
  for (const diver of all) {
    if (diver.effectKey !== 'diver-catch-confirm') continue;
    const ids = koEnergyClaimIids(diver);
    const other = all.find(x => x !== diver && x.actorIdx === diver.actorIdx && koEnergyClaimIids(x).some(i => ids.includes(i)));
    if (!other) continue;
    const owner = diver.actorIdx;
    // 潛者捕捉暫扣的能量放進棄牌區，之後兩個效果都從那裡拿 ⇒ 先處理的拿走之後，剩下的才給後面的
    const held = diver.params!.heldEnergy as CardInstance[];
    const later: PendingSelection = { ...diver, params: { label: '潛者捕捉', koName: diver.params!.koName, heldIids: ids, options: diver.params!.options } };
    const s = updatePlayer(state, owner, p => ({ ...p, discard: [...p.discard, ...held] }));
    const ask: PendingSelection = {
      type: 'modal-choice', actorIdx: owner, sourcePlayerIdx: owner, minCount: 1, maxCount: 1,
      effectKey: KO_ENERGY_ORDER,
      params: { label: `${diver.params!.koName}昏厥時：先處理哪一項？`,
        options: [other, diver].map(x => ({ id: x.effectKey, text: `先處理${KO_ENERGY_CLAIMS[x.effectKey]}` })),
        entries: [other, later] },
    };
    const [first, ...rest] = all.flatMap(x => (x === diver ? [] : x === other ? [ask] : [x]));
    return { ...s, pendingSelection: first, pendingChainQueue: rest.length ? rest : undefined };
  }
  return state;
}
regR(KO_ENERGY_ORDER, (state, idx, iids, params) => {
  const entries = (params?.entries as PendingSelection[] | undefined) ?? [];
  const first = entries.find(e => e.effectKey === iids[0]) ?? entries[0];
  if (!first) return state;
  const rest = entries.filter(e => e !== first);
  return { ...addLog(state, `持有者選擇先處理${KO_ENERGY_CLAIMS[first.effectKey]}`, idx),
    pendingSelection: first, pendingChainQueue: [...rest, ...(state.pendingChainQueue ?? [])] };
});
PENDING_REFRESH_ON_POP.set('diver-catch-confirm', (state, sel) => {
  if (!Array.isArray(sel.params?.heldIids)) return { state, sel };
  const here = new Set(state.players[sel.actorIdx].discard.map(c => c.iid));
  const left = (sel.params.heldIids as string[]).filter(i => here.has(i));
  if (left.length === 0) return { state: addLog(state, '「潛者捕捉」：已沒有可放回手牌的「基本【水】能量」，效果結束', sel.actorIdx), sel: null };
  return { state, sel: { ...sel, params: { ...sel.params, heldIids: left, options: [
    { id: 'yes', text: `是（${left.length} 張「基本【水】能量」放回手牌）` }, { id: 'no', text: '否（一併進棄牌區）' }] } } };
});
PENDING_REFRESH_ON_POP.set('photon-code-pick-energy', (state, sel) => {
  const left = koEnergyStillInDiscard(state, sel);
  if (left.length === 0) return { state: addLog(state, '光子纜線：已沒有可改附的基本【雷】能量，效果結束', sel.actorIdx), sel: null };
  return { state, sel: { ...sel, params: { ...sel.params, validIids: left } } };
});
// <<< v6771-ko-energy-order

/**
 * ⭐⭐⭐ v6.355 中央收斂：「被 KO 之後、**獎賞已經結算完**才輪到」的防守方 on-KO 特性。
 *
 * 為什麼不能繼續用 PASSIVE_ON_KO（＝ v6.347 撤回的真因，見上方註解）：
 *   PASSIVE_ON_KO 在兩條 KO 管線中相對 addPendingPrize 的執行點**是相反的**，
 *   任何「會發獎賞／清掉攻擊方 active／可能終局」的 on-KO 效果就地執行就必然兩邊不等價。
 *
 * v6.355 的形狀（站長要求「一勞永逸的收斂式中央管線」——呼叫點越少越好）：
 *   ① **入列**只有 2 個點，而且兩點呼叫的是**同一支** gate firePassiveOnKoAfterPrize：
 *        ・effects.ts fireDefenderOnKO ④ 段
 *          —— 一口氣涵蓋 effects.ts 側全部「受對手招式傷害而昏厥」的路徑：
 *             dealAttackDamageToTarget（狙擊／延後傷害／中央結算）、hitBenchAll（地震／燃燒熱浪／
 *             天空波／大地斷裂）、bench-hit-N、clone-strike-multi-hit（分身連打／三色炮）…
 *        ・engine.ts 主 ATTACK 管線的 PASSIVE_ON_KO 迴圈旁（主管線**不走** fireDefenderOnKO）。
 *   ② **出列（drain）只有 1 個點**：engine.ts sanityKOSweep 的函式開頭。
 *      sanityKOSweep 是每一條 action 的 KO 收斂點（USE_ATTACK 末端／RESOLVE_SELECTION 末端／
 *      每個 dispatch 末端雙邊掃），位置**必然**在該次 action 全部 addPendingPrize 之後
 *      ⇒ 兩條管線的觸發時機由**同一行程式碼**決定，結構上不可能再分岔。
 *      （也因此，連「addPendingPrize 排在 fireDefenderOnKO **前面**」的那三條路徑
 *        ——hitBenchAll／bench-hit-N／clone-strike-multi-hit——都一樣正確。）
 *   ③ 佇列 state._onKoAfterPrize 在 drain 的第一步就整個清空 ⇒ 結構上不可能再入／雙觸發。
 *
 * ⭐ 卡面逐字（static/cards 台灣官方，abilities[].effect）：
 *   耿鬼ex｜死亡宣告（M6a 076/103，id 19988，HP280，Stage2，【惡】）
 *   「這隻寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，自己擲1次硬幣。
 *     若為正面，則將使用招式的寶可夢【昏厥】。」
 *   ⇒ ① 只限「受到對手招式的**傷害**而昏厥」（koByAttackDamage）——效果昏厥（渾沌傷痛等
 *        放指示物）、中毒／灼傷檢查階段 KO、自傷 KO 一律不觸發；
 *      ② 卡面**沒有**「在戰鬥場」⇒ 備戰也觸發（已登記進 PASSIVE_ON_KO_BENCH_ALSO）；
 *      ③ 「將使用招式的寶可夢【昏厥】」是**效果昏厥**，獎賞由持有者（dIdx）這一側取得。
 */
export type PassiveOnKoAfterPrizeFn = (
  state: GameState,
  /** 被 KO 那一方（特性持有者的擁有者）＝ 取得獎賞的那一方 */
  dIdx: 0 | 1,
  /** 使出招式的那一方 */
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  defenderCard: Card,
  defenderInst?: CardInstance,
  /** 「使用招式的寶可夢」的 iid 快照（KO 當下 aIdx 的戰鬥寶可夢） */
  attackerIid?: string,
) => GameState;

export const PASSIVE_ON_KO_AFTER_PRIZE = new Map<string, PassiveOnKoAfterPrizeFn>([
  // 耿鬼ex(J) | 死亡宣告 — 擲 1 次硬幣，正面則讓「使用招式的寶可夢」效果昏厥
  ['死亡宣告', (state, dIdx, aIdx, pool, defCard, _defInst, attackerIid) => {
    // ⭐ 卡面：「…自己擲1次硬幣。若為正面，則…」——擲幣是**無條件**的（就算目標已經不在場上
    //   也照擲），所以先擲再找目標。dIdx 擲幣 ⇒ 不會誤設 coinFlippedThisAttack（v5.513），
    //   也就不會誤觸重試徽章 modal。
    const fr = flipCoinsWithLog(state, 1, `${defCard.name}｜死亡宣告`, dIdx);
    let s = fr.state;
    // 「使用招式的寶可夢」＝ KO 當下 aIdx 的戰鬥寶可夢（用 iid 快照認人，不是「現在的戰鬥位」）。
    const atkP = s.players[aIdx];
    const isAtkActive = !!attackerIid && atkP.active?.iid === attackerIid;
    const target = isAtkActive ? atkP.active! : atkP.bench.find(b => b.iid === attackerIid);
    const targetName = target ? (pool.get(target.cardId)?.name ?? '?') : '使用招式的寶可夢';
    if (fr.heads !== 1) {
      return addLog(s, `「死亡宣告」啟動：硬幣反面 → ${targetName} 不昏厥`, dIdx);
    }
    if (!target) {
      return addLog(s, '「死亡宣告」啟動：硬幣正面，但使用招式的寶可夢已經不在場上 → 沒有可昏厥的目標', dIdx);
    }
    s = addLog(s, `「死亡宣告」啟動：硬幣正面 → 將使用招式的 ${targetName} 【昏厥】`, dIdx);
    // ⭐ 走全站既有的「讓**別人**因效果昏厥」唯一中央入口（深淵之瞳／藍柱石／千面避役同一支）：
    //   直接移除目標（不走 damage 管線）＋ koPrizesAdjusted(koByAttackDamage=false) ＋
    //   recordOppKO(byDamage=false) ＋ 補位空場 game-over ＋ addPendingPrize 自動發獎。
    //   ⚠ 這裡的「attackerIdx」參數語意是「**取得獎賞**的那一方」= dIdx（耿鬼ex 的擁有者）。
    //   ⭐v6.358 站長裁定 D-9：死亡宣告是「**特性**的效果」⇒ source='ability'。
    //     只寫「不會受到對手寶可夢**招式**的效果影響」的免疫（薄霧能量／硬岩【鬥】能量／
    //     皇帝之勢／璀璨鱗片／抵抗之幕／全能硬殼／陳舊的背蓋化石／純樸／飛翔躲藏類／
    //     阿塞蘿拉的惡作劇）擋不住它；化隱（卡面寫「招式**與**特性」）仍然擋得住。
    return koTargetByAttackEffect(s, dIdx, target, isAtkActive, pool, '死亡宣告', 'ability');
  }],
]);

// >>> v6416-client-version-stamp-central
/**
 * ⭐⭐⭐v6.416：把「算這一手的那台 client 的引擎版本」蓋進盤面 —— **唯一寫入點**（Rule 38）。
 *
 * 休閒線上對戰是「誰做動作誰算、再推整份盤面」⇒ 一局裡每一手可能由不同版本算出來。
 * 這支 helper 在版本**第一次出現或改變**時寫一行 log，讓對戰記錄自己說明白
 * （2026-09-20 的「死亡宣告沒觸發」就是靠逐版重現才定案的，有這行就不必）。
 *
 * ⚠ 同版本重複呼叫是 no-op（不會每一手都刷一行）。
 * ⚠ 兩個欄位都是純量（Firestore 禁巢狀陣列）。
 */
export function stampClientVersion(state: GameState, seat: 0 | 1, ver: string): GameState {
  if (!ver) return state;
  const cur = seat === 0 ? state._clientVerP0 : state._clientVerP1;
  if (cur === ver) return state;
  const s: GameState = seat === 0
    ? { ...state, _clientVerP0: ver }
    : { ...state, _clientVerP1: ver };
  const name = state.players[seat]?.name ?? (seat === 0 ? 'P1' : 'P2');
  return addLog(s, cur
    ? `⚙️ ${name} 的對戰引擎版本：v${ver}（原本記錄的是 v${cur}）`
    : `⚙️ ${name} 的對戰引擎版本：v${ver}`, null);
}
// <<< v6416-client-version-stamp-central

/**
 * ⭐⭐⭐ v6.355 入列唯一入口（gate 只有這一份）。兩個呼叫點共用：
 *   ・effects.ts fireDefenderOnKO ④ 段
 *   ・engine.ts 主 ATTACK 管線
 * gate 逐條對齊 fireDefenderOnKO ③ 段的既有寫法：
 *   ① koByAttackDamage（卡面「受到…**傷害**而昏厥」⇒ 效果KO／中毒／檢查時KO 不觸發）
 *   ② 卡面沒有「在戰鬥場」才在備戰觸發（PASSIVE_ON_KO_BENCH_ALSO，fail-closed）
 *   ③ isAbilityHolderEffective（初始化／暗夜羽擊／監視塔／熔岩洞／黏著束縛 消除持有者特性）
 */
export function firePassiveOnKoAfterPrize(
  state: GameState,
  dIdx: 0 | 1,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  koInst: CardInstance,
  isActive: boolean,
  koByAttackDamage: boolean,
  attackerIid?: string,   // ⭐v6.490 使用招式的寶可夢（攻擊當下的 iid）；沒給時＝此刻的戰鬥位（原行為）
): GameState {
  // >>> v6416-onko-gate-diagnostics
  // ⭐⭐⭐v6.416（站長裁示）：這四道 gate 原本**一個字都不寫 log**。
  //   2026-09-20 的「耿鬼ex｜死亡宣告沒觸發」回報就卡在這裡：全靜默 ⇒ 分不出
  //   「被規則正確擋掉」與「這台 client 根本沒有這張卡的實作（舊 bundle）」，
  //   最後是靠逐版重現（v6.354 的 log 與玩家截圖逐字相同）才定案的。
  //   ⇒ 只要這張卡**印著**本家族的特性，被哪一道擋掉就寫清楚。
  //   ⚠ 沒印本家族特性的卡（絕大多數）一行都不會寫 —— 不製造噪音。
  //   ⚠ 純 log，行為零改變（守衛 test-v6416 的 B 段逐條釘住「擋不擋」與原本相同）。
  const koCard = pool.get(koInst.cardId);
  const _famNames = (koCard?.abilities ?? [])
    .filter(ab => PASSIVE_ON_KO_AFTER_PRIZE.has(ab.name))
    .map(ab => ab.name);
  const _who = koCard?.name ?? '?';
  if (!koByAttackDamage) {
    if (_famNames.length === 0) return state;
    return addLog(state,
      `${_who}｜${_famNames.join('・')}：不觸發（卡面是「受到…招式的**傷害**而【昏厥】時」，這次不是傷害造成的昏厥）`,
      dIdx);
  }
  if (!koCard) {
    // ⚠ 這一條在 engine 主管線通常到不了（getCard 查不到會先 throw），
    //   但 effects.ts 那條路徑到得了。拿不到卡面就無從判定，據實說出來。
    return addLog(state,
      `⚠ 找不到昏厥寶可夢的卡片資料（cardId=${koInst.cardId}）⇒ 「昏厥時觸發」的特性無法判定`, null);
  }
  if (!koCard.abilities) return state;
  const queued: NonNullable<GameState['_onKoAfterPrize']> = [];
  let s: GameState = state;
  for (const ab of koCard.abilities) {
    if (!PASSIVE_ON_KO_AFTER_PRIZE.has(ab.name)) continue;
    if (!isActive && !PASSIVE_ON_KO_BENCH_ALSO.has(ab.name)) {
      s = addLog(s, `${_who}｜${ab.name}：不觸發（卡面寫「在戰鬥場」，在備戰區昏厥不算）`, dIdx);
      continue;
    }
    if (!isAbilityHolderEffective(state, koInst, koCard, dIdx, ab.name, isActive ? 'active' : 'bench', pool)) {
      s = addLog(s, `${_who}｜${ab.name}：不觸發（特性此刻被消除 —— 初始化／監視塔／傳說的熔岩洞／黏著束縛 之類）`, dIdx);
      continue;
    }
    queued.push({
      ability: ab.name, dIdx, aIdx, koInst,
      attackerIid: attackerIid ?? state.players[aIdx].active?.iid,
    });
  }
  // <<< v6416-onko-gate-diagnostics
  // ⭐v6.416：`s` 可能已經帶著上面的診斷 log ⇒ 一律以 `s` 為基底（原本是 `state`）。
  if (queued.length === 0) return s;
  return { ...s, _onKoAfterPrize: [...(s._onKoAfterPrize ?? []), ...queued] };
}

/**
 * ⭐⭐⭐ v6.355 出列唯一入口。**全站只能有一個呼叫點**（engine.sanityKOSweep 開頭），
 * 那裡必然在該次 action 全部 addPendingPrize 之後 ⇒ 兩條 KO 管線等價。
 * ⚠ 第一件事就是把佇列整個清空：結構上不可能再入（效果本身會再呼叫 addPendingPrize）。
 */
// >>> v6361-lift-endgame
/**
 * ⭐⭐⭐ v6.361 站長裁定 D-10（逐字：「應該先結算死亡宣告再判勝負」）。
 * 把「已經判出的終局」暫時收回 'playing'，並留下 _v6361NeedsVerdict，讓 engine 的
 * 中央重判點（applyActionImpl 末端的 v6361-central-endgame-apply）在 on-KO 特性
 * **全部結算完之後**重新判一次勝負（含平手）。
 * ⚠ 同時把原本判出的勝方／原因留在 _v6361Lifted*，當作重判不成立時的 fail-safe 還原值
 *   ——「絕不把一局吊在半空」。first-write-wins（同一個 action 內只記最早那一次）。
 * ⚠ 三個欄位都是**純量**，不是 per-player 陣列（Firestore 巢狀陣列禁令，v6.056／v6.359）。
 */
export function liftEndgameForOnKoV6361(state: GameState): GameState {
  if (state.phase !== 'game-over') return state;
  const s: GameState = { ...state, phase: 'playing', _v6361NeedsVerdict: true };
  if (s._v6361LiftedReason === undefined && state.winReason !== undefined) s._v6361LiftedReason = state.winReason;
  if (s._v6361LiftedWinner === undefined && (state.winner === 0 || state.winner === 1)) s._v6361LiftedWinner = state.winner;
  delete (s as { winner?: 0 | 1 }).winner;
  delete (s as { winReason?: string }).winReason;
  return s;
}
// <<< v6361-lift-endgame
// >>> v6502-request-verdict
/**
 * ⭐v6.502：寶可夢檢查停下來等補位時，若有一方已經完全沒有寶可夢（或檢查中有人取完獎賞），
 *   請 applyActionImpl 末端的中央重判點「先結清排隊中的取獎視窗（v6.419）、再依獎賞＋放置規則判」。
 *   與 liftEndgameForOnKoV6361 同一組暫存旗標、同一處清除；這裡不是收回終局（沒有 Lifted* 還原值），
 *   只用在「依放置規則一定會判出終局」的盤面（重判不成立的 fail-safe 不會走到）。engine 不得自己組這個旗標。
 */
export function requestEndgameVerdictV6361(state: GameState): GameState {
  if (state.phase !== 'playing' || state._v6361NeedsVerdict === true) return state;
  return { ...state, _v6361NeedsVerdict: true };
}
// <<< v6502-request-verdict
export function drainOnKoAfterPrize(state: GameState, pool: Map<string, Card>): GameState {
  const q = state._onKoAfterPrize;
  if (!q || q.length === 0) return state;
  // >>> v6417-drain-delete-not-undefined
  // ⭐⭐v6.417：原本是 `{ ...state, _onKoAfterPrize: undefined }`。
  //   `undefined` 會讓那個 key **仍然存在**（`'_onKoAfterPrize' in obj === true`），
  //   而 `buildRoomPatch`（`oracle-client.ts`）的差分判準正是 `if (!(k2 in ns)) … del.push(p)`
  //   ⇒ 留著 key 就不會走 `del`，會走 `set[p] = undefined`；那個 patch 一旦被
  //   `JSON.stringify` 送上線，`undefined` 會被整個丟掉 ⇒ **伺服器端的舊佇列永遠刪不掉**。
  //   ⚠ **目前不可達**（已自行查證）：`oracleUpsertRoomDelta` 的
  //     `next = JSON.parse(JSON.stringify(data))` 會先把 undefined 的 key 抹掉
  //     ⇒ 實際走的是 `del`、行為正確。
  //   ⇒ 所以這不是在修一個現行 bug，是把「只要有人改動推送順序就會引爆」的地雷拆掉
  //     （與 v6.410 刪死碼、v6.415 刪 manualDamageImmunity 同一個理由）。
  //   ⚠ 行為逐位元不變：round-trip 之後兩種寫法的結果完全相同（守衛 B3 釘住）。
  const s0: GameState = { ...state };
  delete s0._onKoAfterPrize;
  let s: GameState = s0;
  // <<< v6417-drain-delete-not-undefined
  for (const e of q) {
    // ⭐v6361-settle-before-verdict 站長裁定 D-10：原本這一行是「已經分出勝負 ⇒ 後面的 on-KO
    //   效果不再結算」（break）——站長把順序**反過來**：「應該先結算死亡宣告再判勝負」。
    //   ⇒ 改成把終局暫時收回，全部結算完之後由 engine 的中央重判點重新判（含平手）。
    //   ⚠ 不可以退回 break：那等於「判勝負優先於結算」，耿鬼ex 是最後一隻時死亡宣告整支不會跑。
    s = liftEndgameForOnKoV6361(s);
    const fn = PASSIVE_ON_KO_AFTER_PRIZE.get(e.ability);
    if (!fn) continue;
    const koCard = pool.get(e.koInst.cardId);
    if (!koCard) continue;
    s = fn(s, e.dIdx, e.aIdx, pool, koCard, e.koInst, e.attackerIid);
  }
  return s;
}

/**
 * ⭐⭐⭐ v6.259 中央收斂：「被 KO 時直接改變對手獲得的獎賞卡張數」的防守方特性。
 *
 * 為什麼不能繼續放在 PASSIVE_ON_KO：
 *   PASSIVE_ON_KO 在兩條 KO 管線中的執行點**相對於 addPendingPrize 是相反的**：
 *     ・engine.ts 主 ATTACK 管線：addPendingPrize → PASSIVE_ON_KO
 *     ・effects.ts dealAttackDamageToTarget / snipe-multi / clone-strike：
 *       fireDefenderOnKO（→PASSIVE_ON_KO） → addPendingPrize
 *   任何「要動獎賞」的 on-KO 特性寫在 PASSIVE_ON_KO 裡都會兩邊不一致。
 *   → 改成**獎賞張數的修正子**，在「算獎賞張數」的那一刻就算進去，
 *     順序依賴從設計上消失（跟 影藏 / 古舊能量 / 傳說的山頂 同一類）。
 *
 * ⭐ 卡面逐字（static/cards 台灣官方）：
 *   願增猿ex｜鬆口氣（SV6a 10619 / SV8a 11628）
 *   「這隻寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，
 *     若自己的場上有「桃歹郎【ex】」，則被獲得的獎賞卡減少1張。」
 *   ⇒ ① 只限「受到對手招式的**傷害**而昏厥」（koByAttackDamage），
 *        效果 KO（嗡嗡榍石/斧擊衝撞）、放指示物 KO（咒詛炸彈）、
 *        中毒/灼傷檢查階段 KO、自傷 KO **都不觸發**；
 *      ② 卡面**沒有**「在戰鬥場」—— 備戰區被狙擊 KO 也算（對比：光子纜線/沙之羽擊/
 *        炸裂針/沉重接力棒 都寫了「在戰鬥場」）。
 */
export type KoPrizeAdjustFn = (
  state: GameState,
  koInst: CardInstance,
  koCard: Card,
  /** 被 KO 那一方（特性持有者的擁有者） */
  dIdx: 0 | 1,
  pool: Map<string, Card>,
) => { adjust: number; log?: string };
export const PASSIVE_KO_PRIZE_ADJUST = new Map<string, KoPrizeAdjustFn>([
  ['鬆口氣', (state, _koInst, _koCard, dIdx, pool) => {
    // >>> v6493-b1-relief-as-of-declaration
    // ⭐⭐v6.493：「場上有桃歹郎ex」改以宣告當時判定（官方 L1664-1665：多龍巴魯托ex｜幻影奇襲 同一招
    //   打昏備戰的桃歹郎ex 與戰鬥位的願增猿ex ⇒ 對手獲得 3 張，鬆口氣仍生效）。
    //   live ＝ 此刻場上卡名「桃歹郎ex」的 iid；宣告當時那一半交給 asOfDeclarationHolderIids（唯一判準）。
    const me = state.players[dIdx];
    const liveIids = [...(me.active ? [me.active] : []), ...me.bench]
      .filter(inst => pool.get(inst.cardId)?.name === '桃歹郎ex').map(inst => inst.iid);
    const hasMomotaroEx = asOfDeclarationHolderIids(state, dIdx, asOfDeclarationCardNameKey('桃歹郎ex'), liveIids).length > 0;
    // <<< v6493-b1-relief-as-of-declaration
    if (!hasMomotaroEx) return { adjust: 0 };
    return { adjust: -1, log: '「鬆口氣」啟動：場上有桃歹郎ex → 對手獲得的獎賞卡減少 1 張' };
  }],
]);

/**
 * ⭐⭐⭐ v6.259 唯一入口：算「被 KO 者自身特性」對獎賞張數的修正。
 * 兩條算獎賞的管線都只能呼叫這一支：
 *   ・effects.ts `koPrizesAdjusted`（涵蓋 effects.ts 側全部 KO 路徑）
 *   ・engine.ts 主 ATTACK 管線的 inline 獎賞計算
 * ⭐ 因為只在「算張數」那一刻呼叫一次，**結構上不可能觸發兩次**。
 * @param koByAttackDamage 是否「受對手招式的傷害而昏厥」（效果/指示物/檢查階段 KO = false）
 */
export function koVictimAbilityPrizeAdjust(
  state: GameState,
  koInst: CardInstance | null | undefined,
  koCard: Card | null | undefined,
  dIdx: 0 | 1,
  pool: Map<string, Card>,
  koByAttackDamage: boolean,
): { adjust: number; logs: string[]; names: string[] } {
  if (!koByAttackDamage || !koInst || !koCard?.abilities) return { adjust: 0, logs: [], names: [] };
  // ⭐ 位置：純粹是為了問「這個特性此刻還算不算數」（熔岩洞/初始化/監視塔…），
  //   不是卡面的發動條件 —— 鬆口氣卡面沒有「在戰鬥場」。
  //   呼叫點都在「被 KO 者還在場上」時，找不到就退回 'active'（主管線的情形）。
  const _p = state.players[dIdx];
  const _loc: 'active' | 'bench' =
    _p.bench.some(b => b.iid === koInst.iid) ? 'bench' : 'active';
  let adjust = 0;
  const logs: string[] = [];
  const names: string[] = [];   // ⭐v6.471 獎賞算式 log 標出處用
  for (const ab of koCard.abilities) {
    const fn = PASSIVE_KO_PRIZE_ADJUST.get(ab.name);
    if (!fn) continue;
    if (!isAbilityHolderEffective(state, koInst, koCard, dIdx, ab.name, _loc, pool)) continue;
    const r = fn(state, koInst, koCard, dIdx, pool);
    if (r.adjust === 0) continue;
    adjust += r.adjust;
    names.push(ab.name);
    if (r.log) logs.push(r.log);
  }
  return { adjust, logs, names };
}

/** 受招式傷害時的廣義 hook(造成 ≥1 傷害即觸發，不需 KO) */
export type PassiveOnDamagedFn = (
  state: GameState,
  dIdx: 0 | 1,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  defenderCard: Card,
) => GameState;
export const PASSIVE_ON_DAMAGED = new Map<string, PassiveOnDamagedFn>([
  // 火箭隊的瓦斯彈(I) | 警備濁霧 — 戰鬥場受傷時搜 ≤2 張瓦斯彈到備戰
  // v5.041：bench limit 改 getBenchLimit (5→8)
  ['警備濁霧', (state, dIdx, _aIdx, pool, _defCard) => {
    const me = state.players[dIdx];
    const slots = getOwnBenchLimit(state, dIdx, pool) - me.bench.length;
    if (slots <= 0) return addLog(state, '警備濁霧：備戰區已滿', dIdx);
    if (me.deck.length === 0) return addLog(state, '警備濁霧：牌庫為空', dIdx);
    const s = addLog(state,
      `警備濁霧：從牌庫選最多 ${Math.min(2, slots)} 張「瓦斯彈」放置於備戰區（並重洗）`, dIdx);
    return withPending(s, {
      type: 'deck-search',
      actorIdx: dIdx, sourcePlayerIdx: dIdx,
      // v6.025 修「特性沒發動」真根因：原用 'NameContains:瓦斯彈'，但該 filter 是 v5.155 為
      //   【化石採掘場】寫的，UI/AI 端硬性限定 supertype==='Trainer' && subtype==='Item'（只列物品卡）
      //   → 本特性要搜的是**寶可夢**卡，picker 一張都篩不出來＝玩家看到空視窗，體感「特性沒發動」。
      //   改用中央三端（UI／AI／selection-filter 求值器）都已支援的 'Pokemon:NameContains='。
      filter: 'Pokemon:NameContains=瓦斯彈',
      minCount: 0, maxCount: Math.min(2, slots),
      // v5.881 修:原 effectKey 'search-bench-reshuffle' 是死 key(無 resolver)→搜到沒放備戰。
      //   改用中央 bench-named-basic-from-deck(放備戰+重洗+公開 log),params.nameContains 對齊卡面「名稱中有瓦斯彈」。
      effectKey: 'bench-named-basic-from-deck',
      params: { nameContains: '瓦斯彈' },
    });
  }],
]);

// >>> v6771-on-damaged-touch
/**
 * ⭐⭐v6.771（站長 2026-12-27 判定第 15 題）「受到傷害時」的效果各自動到什麼，engine.onDamagedConflict 依它判斷先後會不會改變結果。
 *   ⚠ 新增 TOOL_ON_DAMAGED／SPECIAL_ENERGY_ON_DAMAGED／PASSIVE_RETALIATION／PASSIVE_ON_DAMAGED 時一定要在這裡分類（test-v6771-a 逐一核對）。
 */
export type OnDamagedTouch = 'attackerEnergy' | 'attackerStatus' | 'ownDraw' | 'ownDeckSearch' | 'counters';
export const ON_DAMAGED_TOUCH: Record<string, OnDamagedTouch> = {
  手持循環扇: 'attackerEnergy', 甲殼刺: 'attackerEnergy',
  火箭隊的催眠裝置: 'attackerStatus', 毒刺: 'attackerStatus', 灼熱之軀: 'attackerStatus',
  幸運頭盔: 'ownDraw', 逆境保險: 'ownDraw',
  警備濁霧: 'ownDeckSearch',
  凸凸頭盔: 'counters', 奢華炸彈: 'counters', 豪邁炸彈: 'counters', 扣殺能量: 'counters',
  反擊: 'counters', 尖刺盔甲: 'counters', 反擊雞冠: 'counters', 自動用武: 'counters', 反擊針: 'counters', 快掃拳返: 'counters',
  怨恨旋渦: 'counters', 群聚反擊: 'counters',
};
// <<< v6771-on-damaged-touch
// ⭐v6.771 甲殼刺排在別的視窗後面（招式自己的視窗、手持循環扇）⇒ 浮上來時能量可能已經沒了：沒有能量可選就不開視窗
PENDING_REFRESH_ON_POP.set('spike-shell-discard', (state, sel) => {
  const p = state.players[sel.sourcePlayerIdx as 0 | 1];
  const t = [p.active, ...p.bench].find(c => c?.iid === sel.params?.targetIid);
  if (t && t.energyAttached.length > 0) return { state, sel };
  return { state: addLog(state, '甲殼刺：使用招式的寶可夢身上已沒有能量可丟棄，效果結束', sel.actorIdx), sel: null };
});

/** 被招式 KO 時，若攻擊者符合 predicate 則對手獎賞 0 */
export const PASSIVE_PREVENT_PRIZE = new Map<string, (
  attackerCard: Card,
) => boolean>([
  // 脫殼忍者(I) | 脆弱蛻殼 — 被 ex 攻擊者 KO 時對手 0 獎賞
  // ⭐v6.403：卡面「這隻寶可夢就算受到對手的「寶可夢【ex】」招式的傷害而【昏厥】，
  //   對手也無法獲得獎賞卡。」
  ['脆弱蛻殼', (att) => isPokemonExCard(att)],
]);

/** 攻擊方持有此特性 → 攻擊時自動帶這些 buff */
export const PASSIVE_ATTACKER_BUFF = new Map<string, { skipDefEffects?: boolean; skipResistance?: boolean }>([
  // 波盪水ex(H) | 藏青浪濤 — 自身招式不計算對手戰鬥場附加效果(永遠 skipDefEffects)
  ['藏青浪濤', { skipDefEffects: true }],
  // ⭐v6.672 M7 怪力｜練過的手臂：「這隻寶可夢使用招式的傷害，不計算抵抗力與對手的戰鬥寶可夢身上的附加效果。」
  //   ⚠ 只有抵抗力（弱點照算）＋附加效果，兩個旗標都要。
  ['練過的手臂', { skipDefEffects: true, skipResistance: true }],
]);

// ============================================================================
// v2.992 Group 1 — 狀態免疫 helper：isSleepImmune (咕咕 | 不眠)
// ============================================================================
function isSleepImmune(
  /** ⭐ v6.204：新增 state/ownerIdx —— 不眠是 passive 特性，被消除時就不再免疫【睡眠】。 */
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null,
  pool: Map<string, Card>,
): boolean {
  if (!inst) return false;
  // ⭐ v6.204：咕咕（H）= Basic /【無】⇒ **火箭隊的監視塔**打得到它，另有暗夜羽擊兩型。
  return _v6196HasEffAbilByInst(state, ownerIdx, inst, pool, '不眠');
}


// ── 古劍豹｜沉雪 ──────────────────────────────────────────────────────────
// 卡面：「在自己的回合，從手牌將這張卡放置於備戰區時，可使用 1 次。將場上的競技場卡丟棄。」
// gate：pk.justPlaced（同 狂挖 / 經驗法則 pattern，engine.ts getUsableAbilities 加）
// v2.244：用 discardActiveStadium helper 丟回擁有者棄牌堆（不再簡化丟到觸發方）。
regA('古劍豹', 0, (st, idx, pool, cardInst) => {
  if (!cardInst) return st;
  if (!st.activeStadium) return rejectAbilityUse(st, '沉雪：場上沒有競技場卡', idx);
  const stadiumCard = pool.get(st.activeStadium.cardId);
  return addLog(
    discardActiveStadium(st, idx),
    `沉雪：場上的競技場卡「${stadiumCard?.name ?? '?'}」被丟棄`,
    idx,
  );
});

// ── 鐵斑葉ex｜迅速游標 ─────────────────────────────────────────────────────
// 卡面：「在自己的回合，從手牌將這張卡放置於備戰區時，可使用1次。將這隻寶可夢與戰鬥寶可夢互換。
//        互換的情況下，選擇自己的場上寶可夢身上附加的任意數量的能量卡，改附於這隻寶可夢身上。」
// v3.826：picker 化（修 v2.138 違規簡化）— 玩家可從自方所有寶可夢身上的能量挑「任意數量」改附過來。
//   step 1: 互換（active ↔ 此 cardInst）+ 開 picker（active-energy-discard + scope='all-own'）
//   step 2: resolver 把 picked 能量從各來源移除 + 改附到新戰鬥場（鐵斑葉ex）
regA('鐵斑葉ex', 0, (st, idx, pool, cardInst) => {
  if (!cardInst) return st;
  const player = st.players[idx];
  if (!player.active || player.active.iid === cardInst.iid) {
    return rejectAbilityUse(st, '迅速游標：必須從備戰區發動且戰鬥場有寶可夢', idx);
  }
  const benchIdx = player.bench.findIndex(c => c.iid === cardInst.iid);
  if (benchIdx < 0) return st;
  const oldActiveCard = pool.get(player.active.cardId);
  const newActiveCard = pool.get(cardInst.cardId);
  // 互換 active ↔ bench[benchIdx]，能量先保留各自寶可夢身上（不直接搬）
  const players = [...st.players] as [PlayerState, PlayerState];
  const newBench = [...player.bench];
  const oldActiveAsBench = clearActiveEffects(player.active);
  newBench[benchIdx] = oldActiveAsBench;
  const newActive: CardInstance = {
    ...player.bench[benchIdx],
    movedToActiveThisTurn: true,
  };
  players[idx] = { ...player, active: newActive, bench: newBench };
  let s = addLog(
    { ...st, players },
    `迅速游標：${oldActiveCard?.name ?? '?'} 退回備戰區，${newActiveCard?.name ?? '?'} 上場`,
    idx,
  );
  // 收集自方所有寶可夢身上的能量（active 是新鐵斑葉ex；bench 含舊戰鬥場 + 原備戰）
  const sourcePokes: CardInstance[] = [
    ...(players[idx].active ? [players[idx].active!] : []),
    ...players[idx].bench,
  ];
  const allEnergyIids: string[] = [];
  for (const pk of sourcePokes) {
    for (const e of pk.energyAttached) allEnergyIids.push(e.iid);
  }
  if (allEnergyIids.length === 0) {
    // 場上沒能量可挑 → 直接結束
    return s;
  }
  return withPending(s, {
    type: 'active-energy-discard',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 0,
    maxCount: allEnergyIids.length,
    effectKey: 'swiftcursor-energy-pick',
    params: {
      scope: 'all-own',       // v3.826 新增：UI 端讀此 flag 改列「自方所有寶可夢身上能量」
      validIids: allEnergyIids,
      targetIid: newActive.iid,
      titleOverride: `迅速游標：選擇任意數量的能量改附於 ${newActiveCard?.name ?? '鐵斑葉ex'}（可以不選）`,
    },
  });
});

// v3.826: 迅速游標 resolver — 把 picked 能量從各來源移除，改附到 target 寶可夢
regR('swiftcursor-energy-pick', (st, idx, pickedIids, params, pool) => {
  const targetIid = params?.targetIid as string | undefined;
  if (!targetIid) return st;
  // v5.907：label 通用化 → 潔淨支援/金屬之路 等「移場上能量到剛上場寶可夢」共用本 resolver。
  const _lbl = (params?.label as string) ?? '迅速游標';
  if (pickedIids.length === 0) {
    return addLog(st, `${_lbl}：未選擇能量轉移`, idx);
  }
  const pickedSet = new Set(pickedIids);
  let s = st;
  const moved: CardInstance[] = [];
  // 從自方所有寶可夢（active + bench）抽出 picked 能量
  s = updatePlayer(s, idx, p => {
    const stripFrom = (pk: CardInstance | null): CardInstance | null => {
      if (!pk) return pk;
      const keep: CardInstance[] = [];
      for (const e of pk.energyAttached) {
        if (pickedSet.has(e.iid) && pk.iid !== targetIid) {
          // 從非 target 寶可夢身上抽出（不從 target 自己抽 → 自轉沒意義）
          moved.push(e);
        } else {
          keep.push(e);
        }
      }
      return { ...pk, energyAttached: keep };
    };
    return {
      ...p,
      active: stripFrom(p.active),
      bench: p.bench.map(b => stripFrom(b)!) as CardInstance[],
    };
  });
  if (moved.length === 0) {
    return addLog(s, `${_lbl}：所選能量無有效轉移目標`, idx);
  }
  // 把抽出的能量附到 target
  s = updatePlayer(s, idx, p => {
    const attachTo = (pk: CardInstance | null): CardInstance | null => {
      if (!pk || pk.iid !== targetIid) return pk;
      return { ...pk, energyAttached: [...pk.energyAttached, ...moved] };
    };
    return {
      ...p,
      active: attachTo(p.active),
      bench: p.bench.map(b => attachTo(b)!) as CardInstance[],
    };
  });
  const targetCard = s.players[idx].active?.iid === targetIid
    ? pool.get(s.players[idx].active!.cardId)
    : pool.get(s.players[idx].bench.find(b => b.iid === targetIid)?.cardId ?? '');
  const energyNames = moved.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
  s = addLog(s, `${_lbl}：將 ${moved.length} 張能量（${energyNames}）改附於 ${targetCard?.name ?? '?'}`, idx);
  return s;
});

// ── 波盪水ex｜藏青浪濤 — 招式不計算對手戰鬥場附加效果 ─────────────────────
// 既有 regPre('波盪水ex|宣洩吼嘯') 已實裝（line 3114）；補上 skipDefEffects 旗標。
// 為避免雙處同步遺漏，這裡 wrap 既有 PRE：先呼叫舊實作，再覆蓋 skipDefEffects=true。
{
  const oldPre = ATTACK_PRE.get('波盪水ex|宣洩吼嘯');
  if (oldPre) {
    regPre('波盪水ex|宣洩吼嘯', (state, aIdx, pool, action) => {
      const r = oldPre(state, aIdx, pool, action);
      // ⭐ v6.202：藏青浪濤有**兩份**實作（PASSIVE_ATTACKER_BUFF entry ＋ 本 wrapper），
      //   兩份原本都沒問「特性此刻有沒有被消除」。只修 registry 那份會被本 wrapper 蓋回去
      //   （波盪水ex 只有這一招 ⇒ 本 wrapper 是實際生效的那條路徑）。
      //   波盪水ex 是「擁有規則的寶可夢」⇒ 鐵荊棘ex｜初始化 會消除它；
      //   攻擊者依定義在戰鬥場 ⇒ 招式版暗夜羽擊與 passive 振翼髮 亦然。
      const _atk = state.players[aIdx].active;
      if (!_v6196HasEffAbilByInst(state, aIdx, _atk, pool, '藏青浪濤')) return r;
      return { ...r, skipDefEffects: true };
    });
  }
}

// ── 貴重手推車 (Item ACE SPEC) — 從牌庫選任意數量基礎寶可夢放備戰並重洗 ────
regG('貴重手推車', (st, idx, pool) => {
  // 牌庫有基礎寶可夢 + 備戰未滿
  // v5.041：bench limit 改 getBenchLimit (5→8)
  const p = st.players[idx];
  if (p.bench.length >= getOwnBenchLimit(st, idx, pool)) return false;
  return true;
});
reg('貴重手推車', (st, idx, pool) => {
  // v5.041：bench limit 改 getBenchLimit (5→8)
  const p = st.players[idx];
  const slots = getOwnBenchLimit(st, idx, pool) - p.bench.length;
  if (slots <= 0) return addLog(st, '貴重手推車：備戰區已滿', idx);
  st = addLog(st, `貴重手推車：從牌庫選 0~${slots} 張基礎寶可夢卡放置於備戰區`, idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Basic',
    minCount: 0, maxCount: slots,
    effectKey: 'precious-cart-bench',
  });
});
regR('precious-cart-bench', (state, aIdx, selectedIids, _params, pool) => {
  let s = state;
  const players = [...s.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const picks = p.deck.filter(c => selectedIids.includes(c.iid));
  p.deck = shuffle(p.deck.filter(c => !selectedIids.includes(c.iid)));
  const placedNames: string[] = [];
  // v5.041：bench limit 改 getBenchLimit (5→8)
  const benchLimit = getOwnBenchLimit(s, aIdx, pool);
  for (const pk of picks) {
    if (p.bench.length >= benchLimit) break;
    const card = pool.get(pk.cardId);
    p.bench = [...p.bench, { ...pk, justPlaced: true }];
    placedNames.push(card?.name ?? '?');
  }
  players[aIdx] = p;
  s = { ...s, players };
  if (placedNames.length > 0) {
    s = addLog(s, `貴重手推車：${placedNames.join('、')} 放置於備戰區，重洗牌庫`, aIdx);
    // v5.866 險惡廢墟改走 applyAction 出口中央偵測
  } else {
    s = addLog(s, '貴重手推車：未選卡，重洗牌庫', aIdx);
  }
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// v2.135 — 阿響的火爆獸 + 火箭隊的烏鴉頭頭 兩組 preset 卡效果
//
// 阿響的火爆獸 牌組：
//   • 阿響的火球鼠｜火花 30 + 自棄 1 能量
//   • 阿響的火岩鼠｜烈焰 40（純傷害）+ 旅途牽絆（regA：搜阿響的冒險到手）
//   • 阿響的火爆獸｜拍檔爆破 40 + 棄牌區「阿響的冒險」×60
//   • 阿響的火爆獸｜爆熱炮 160（純傷害）
//   • 阿響的冒險（Supporter）— 搜「阿響的寶可夢 OR 基本火能量」≤3 加手 + 重洗
//   • 比克提尼｜勝利聲援（PASSIVE_ATTACK_BONUS：自方火屬性進化寶可夢 +10）
//   • 烏栗（Supporter）— 二選一：1) 自方戰鬥↔備戰互換，2) 本回合對 ex/V +30
//   • 猛攻手鐲（Tool）— 對對手戰鬥場 ex +30
//   • 聖灰（Item）— 從棄牌區挑最多 5 張寶可夢卡放回牌庫並重洗
//   • 秘密箱 ACE（Item）— 棄 3 手牌，搜物品/道具/支援者/競技場各 1 張到手
//
// 火箭隊的烏鴉頭頭 牌組：
//   • 火箭隊的烏鴉頭頭｜火箭羽毛 60×（手牌火箭隊支援者卡張數，自動全丟）
//   • 火箭隊的烏鴉頭頭｜頭突 100（純傷害）
//   • 火箭隊的黑暗鴉｜誑騙 0 + 牌庫搜支援者到手
//   • 火箭隊的黑暗鴉｜無理取鬧 30 + 鎖對手戰鬥位 1 招式（v2.230 完整實裝，不再簡化）
//   • 火箭隊的多邊獸｜駭客攻擊 0 + 雙方棄 1 手牌
//   • 火箭隊的多邊獸Ⅱ｜R指令 20×（自方棄牌區火箭隊支援者卡張數）
//   • 洛拍棒（Item）— 牌庫上方 4 張看，挑任意數量支援者加手 + 剩餘洗回
// ══════════════════════════════════════════════════════════════════════════════

// ── 比克提尼｜勝利聲援（被動）────────────────────────────────────────────────
// 自己火屬性進化寶可夢使用招式對對手戰鬥場 +10。透過 PASSIVE_ATTACK_BONUS。
PASSIVE_ATTACK_BONUS.set('勝利聲援', (att, _d, _s, _a, _p, _h, atkTypes) => {
  if (!(atkTypes ?? (att.pokemonType ? [att.pokemonType] : [])).includes('Fire')) return 0;   // ⭐v6.702
  if (!att.evolvesFrom) return 0; // 進化寶可夢必有 evolvesFrom
  return 10;
});

// ── 阿響的火球鼠｜火花 30 + 自棄 1 能量 ─────────────────────────────────────
// v5.398：阿響的火球鼠|火花 移至 SELF_DISCARD_UNITS_BATCH

// ── 阿響的火岩鼠｜烈焰 40（無附加效果，預設處理）── 不需 reg

// ── 阿響的火岩鼠｜旅途牽絆（特性）— 搜「阿響的冒險」到手 ────────────────────
regA('阿響的火岩鼠', 0, (st, idx) => {
  const p = st.players[idx];
  if (p.deck.length === 0) return rejectAbilityUse(st, '旅途牽絆：牌庫為空', idx);
  st = addLog(st, '旅途牽絆：從牌庫選 1 張「阿響的冒險」加手牌並重洗', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Card:阿響的冒險',
    minCount: 0, maxCount: 1,
    effectKey: 'search-to-hand-reshuffle',
  });
});

// ── 阿響的火爆獸｜拍檔爆破 40 + 棄牌區「阿響的冒險」×60 ──────────────────────
regPre('阿響的火爆獸|拍檔爆破', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  const adventureCount = p.discard.filter(c => pool.get(c.cardId)?.name === '阿響的冒險').length;
  const bonus = adventureCount * 60;
  const damage = 40 + bonus;
  const s = addLog(state, `拍檔爆破：棄牌區有 ${adventureCount} 張「阿響的冒險」→ +${bonus}（合計 ${damage}）`, aIdx);
  return { state: s, damage };
});

// ── 阿響的火爆獸｜爆熱炮 160（無附加效果，預設處理）── 不需 reg

// ── 阿響的冒險（Supporter）— 搜「阿響的寶可夢 OR 基本火能量」≤3 加手牌 ──────
// v2.226 加 regG：牌庫為空時不可打出
reg('阿響的冒險', (st, idx, pool) => {
  if (st.players[idx].deck.length === 0) {
    return addLog(st, '阿響的冒險：牌庫為空', idx);
  }
  st = addLog(st, '阿響的冒險：從牌庫選最多 3 張「阿響的寶可夢 / 基本火能量」加手牌並重洗', idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'RakiPokemonOrFireEnergy',
    minCount: 0, maxCount: 3,
    effectKey: 'search-to-hand-reshuffle',
  });
});

// ── 烏栗（Supporter）— v2.139 完整實裝 modal 二選一 ────────────────────────
// 卡面 2 選項：(1) 自己戰鬥場↔備戰互換  (2) 本回合自己寶可夢招式對 ex/V +30
// gate：只要至少 1 個選項可用即允許使用
regG('烏栗', (st, idx) => {
  // 選項 1 至少需要備戰；選項 2 任何時候都可用 → 永遠 true（除非整個場都空）
  return !!st.players[idx].active;
});
reg('烏栗', (st, idx, _pool) => {
  const benchLen = st.players[idx].bench.length;
  st = addLog(st, '烏栗：選擇 1 個效果使用', idx);
  return withPending(st, {
    type: 'modal-choice',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'unruda-choice',
    params: {
      label: '烏栗',
      options: [
        // 若無備戰可換，選項 1 顯示 disabled
        { id: 'swap', text: '①自方戰鬥↔備戰互換', disabled: benchLen === 0 },
        { id: 'boost', text: '②本回合自方招式對 ex/V +30' },
      ],
    },
  });
});
regR('unruda-choice', (state, aIdx, iids, _params, _pool) => {
  const choice = iids[0];
  if (choice === 'swap') {
    const p = state.players[aIdx];
    if (p.bench.length === 0) {
      return addLog(state, '烏栗：備戰區無寶可夢，互換失敗', aIdx);
    }
    if (p.bench.length === 1) {
      // v5.246：補 movedToActiveThisTurn + ON_PROMOTE prompt
      return tryPromptPromoteActive(updatePlayer(addLog(state, '烏栗：自方戰鬥↔備戰互換', aIdx), aIdx, pl => {
        if (!pl.active) return pl;
        const old = pl.active;
        const newActive = pl.bench[0];
        // v5.348：舊 active 退備戰時清除 active-only 旗標（含 cantAttackPending 招式鎖），
        //   與其他互換 resolver 一致，符合 PTCG 規則（退場清狀態）。
        return { ...pl, active: { ...newActive, status: undefined, movedToActiveThisTurn: true }, bench: [clearActiveEffects(old)] };
      }), aIdx, _pool);
    }
    state = addLog(state, '烏栗：選 1 隻備戰寶可夢與戰鬥互換', aIdx);
    return withPending(state, {
      type: 'bench-choose',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'unruda-swap',
    });
  }
  if (choice === 'boost') {
    const players = [...state.players] as [PlayerState, PlayerState];
    const p = { ...players[aIdx] };
    p.unrudaBonusThisTurn = true;  // v2.139 專屬 flag：對 ex/V +30（engine 檢查）
    players[aIdx] = p;
    return addLog({ ...state, players },
      '烏栗：本回合自方寶可夢招式對對手戰鬥場「ex / V」+30 傷害', aIdx);
  }
  return state;
});
regR('unruda-swap', (state, aIdx, iids, _params, pool) => {
  if (iids.length === 0) return state;
  // v5.246：補 movedToActiveThisTurn + ON_PROMOTE prompt
  return tryPromptPromoteActive(updatePlayer(state, aIdx, pl => {
    if (!pl.active) return pl;
    const idx = pl.bench.findIndex(c => c.iid === iids[0]);
    if (idx < 0) return pl;
    const newActive = pl.bench[idx];
    const newBench = [...pl.bench];
    newBench.splice(idx, 1);
    newBench.push(clearActiveEffects(pl.active)); // v5.348：退備戰清招式鎖等 active-only 旗標
    return { ...pl, active: { ...newActive, status: undefined, movedToActiveThisTurn: true }, bench: newBench };
  }), aIdx, pool);
});



// ── 聖灰（Item）— 從棄牌區挑最多 5 張寶可夢卡放回牌庫並重洗 ─────────────────
regG('聖灰', (st, idx, pool) => {
  return st.players[idx].discard.some(c => pool.get(c.cardId)?.supertype === 'Pokemon');
});
reg('聖灰', (st, idx, pool) => {
  const p = st.players[idx];
  const pokeCount = p.discard.filter(c => pool.get(c.cardId)?.supertype === 'Pokemon').length;
  if (pokeCount === 0) return addLog(st, '聖灰：棄牌區無寶可夢可選', idx);
  st = addLog(st, '聖灰：從棄牌區挑最多 5 張寶可夢放回牌庫並重洗', idx);
  return withPending(st, {
    type: 'discard-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Pokemon', minCount: 0, maxCount: 5,
    effectKey: 'sacred-ash-discard-to-deck',
  });
});
regR('sacred-ash-discard-to-deck', (state, aIdx, iids, params, pool) => {
  // ⭐ v6.345：label 參數化 —— 「從棄牌區選最多N張，放回牌庫並重洗」不只聖灰一張
  //   （帝牙盧卡｜反轉時間 M6a 逐字同措辭）⇒ 共用同一支 resolver（Rule 38）。
  //   ⚠ effectKey **不改**（相容紀律 A：部署瞬間停在舊 pending 的玩家仍要解得掉）；
  //     舊 pending 沒有 params ⇒ 一律 fallback，不可假設有值。
  const label = (params?.label as string) ?? '聖灰';
  // v6.009：resolver 自行 re-validate client 傳來的 iids。
  //   ⚠ 只有「有傳 validIids」的 caller 才收斂；聖灰沒傳 ⇒ 行為與 v6.344 完全相同。
  const valid = (params?.validIids as string[] | undefined) ?? null;
  const iids2 = valid ? iids.filter(i => valid.includes(i)) : iids;
  let s = state;
  const players = [...s.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const picked = p.discard.filter(c => iids2.includes(c.iid));
  if (picked.length === 0) return addLog(s, `${label}：未選任何卡`, aIdx);
  p.discard = p.discard.filter(c => !iids2.includes(c.iid));
  // v5.993：進牌庫前 toBareCard 裸化(v5.705 契約) — 棄牌區的卡(KO 進棄牌)帶著 abilityUsedThisTurn
  //   等場上 transient 旗標，直接回牌庫會讓旗標跟著卡回到手牌/場上(咒詛炸彈第二隻被擋根因鏈之一)。
  p.deck = shuffle([...p.deck, ...picked.map(toBareCard)]);
  players[aIdx] = p;
  s = { ...s, players };
  const names = picked.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // 卡面「在給對手看過後放回牌庫」⇒ 公開揭示卡名（聖灰無此措辭但棄牌區本來就是公開資訊）。
  return addLog(s, `${label}：${names}（${picked.length} 張）放回牌庫並重洗`, aIdx);
});

// ── 秘密箱 ACE（Item）— 棄 3 手牌，搜「物品/道具/支援者/競技場」各 1 張到手 ──
regG('秘密箱', (st, idx) => {
  // 卡面：「必須將自己的 3 張手牌丟棄才可使用」— 手牌（含此卡）需 ≥4 張
  if (st.players[idx].hand.length < 4) return false;
  return true;
});
reg('秘密箱', (st, idx) => {
  st = addLog(st, '秘密箱：先選 3 張手牌丟棄', idx);
  return withPending(st, {
    type: 'hand-discard', actorIdx: idx, sourcePlayerIdx: idx,
    filter: '', minCount: 3, maxCount: 3,
    effectKey: 'mystery-box-step1',
  });
});
regR('mystery-box-step1', (state, aIdx, iids, _params, pool) => {
  let s = state;
  const players = [...s.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const picked = p.hand.filter(c => iids.includes(c.iid));
  p.hand = p.hand.filter(c => !iids.includes(c.iid));
  p.discard = [...p.discard, ...picked];
  players[aIdx] = p;
  s = { ...s, players };
  const names = picked.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  s = addLog(s, `秘密箱：丟棄 ${picked.length} 張手牌（${names}）`, aIdx);
  // >>> v6668-selection-groups
  // ⭐v6.668：四組同一個視窗自由選（mystery-box-pick-item／tool／supporter／stadium 保留給舊 pending）
  return openGroupedDeckSearch(s, aIdx, {
    label: '秘密箱',
    groups: [
      { label: '【物品】', filter: 'Item' },
      { label: '【道具】', filter: 'Tool' },
      { label: '【支援者】', filter: 'Supporter' },
      { label: '【競技場】', filter: 'Stadium' },
    ],
  });
  // <<< v6668-selection-groups
});

// v2.144 — 秘密箱串接 resolver（不在中途重洗，最後一步才 shuffle）──
regR('mystery-box-pick-item', (state, aIdx, iids, _params, pool) => {
  let s = updatePlayer(state, aIdx, p => {
    const chosen = p.deck.filter(c => iids.includes(c.iid));
    const remaining = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, hand: [...p.hand, ...chosen], deck: remaining };
  });
  if (iids.length > 0) {
    const card = pool.get(s.players[aIdx].hand[s.players[aIdx].hand.length - 1].cardId);
    s = addLog(s, `秘密箱：取得「${card?.name ?? '?'}」（物品）`, aIdx);
  } else {
    s = addLog(s, '秘密箱：跳過物品', aIdx);
  }
  s = addLog(s, '秘密箱：第 2 步—從牌庫選 1 張「寶可夢道具」加手牌（可跳過）', aIdx);
  return withPending(s, {
    type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Tool', minCount: 0, maxCount: 1,
    effectKey: 'mystery-box-pick-tool',
  });
});
regR('mystery-box-pick-tool', (state, aIdx, iids, _params, pool) => {
  let s = updatePlayer(state, aIdx, p => {
    const chosen = p.deck.filter(c => iids.includes(c.iid));
    const remaining = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, hand: [...p.hand, ...chosen], deck: remaining };
  });
  if (iids.length > 0) {
    const card = pool.get(s.players[aIdx].hand[s.players[aIdx].hand.length - 1].cardId);
    s = addLog(s, `秘密箱：取得「${card?.name ?? '?'}」（寶可夢道具）`, aIdx);
  } else {
    s = addLog(s, '秘密箱：跳過寶可夢道具', aIdx);
  }
  s = addLog(s, '秘密箱：第 3 步—從牌庫選 1 張「支援者」加手牌（可跳過）', aIdx);
  return withPending(s, {
    type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Supporter', minCount: 0, maxCount: 1,
    effectKey: 'mystery-box-pick-supporter',
  });
});
regR('mystery-box-pick-supporter', (state, aIdx, iids, _params, pool) => {
  let s = updatePlayer(state, aIdx, p => {
    const chosen = p.deck.filter(c => iids.includes(c.iid));
    const remaining = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, hand: [...p.hand, ...chosen], deck: remaining };
  });
  if (iids.length > 0) {
    const card = pool.get(s.players[aIdx].hand[s.players[aIdx].hand.length - 1].cardId);
    s = addLog(s, `秘密箱：取得「${card?.name ?? '?'}」（支援者）`, aIdx);
  } else {
    s = addLog(s, '秘密箱：跳過支援者', aIdx);
  }
  s = addLog(s, '秘密箱：第 4 步—從牌庫選 1 張「競技場」加手牌（可跳過）', aIdx);
  return withPending(s, {
    type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
    filter: 'Stadium', minCount: 0, maxCount: 1,
    effectKey: 'mystery-box-pick-stadium',
  });
});
regR('mystery-box-pick-stadium', (state, aIdx, iids, _params, pool) => {
  // 最後一步：抽完重洗
  let s = updatePlayer(state, aIdx, p => {
    const chosen = p.deck.filter(c => iids.includes(c.iid));
    const remaining = p.deck.filter(c => !iids.includes(c.iid));
    return { ...p, hand: [...p.hand, ...chosen], deck: shuffle(remaining) };
  });
  if (iids.length > 0) {
    const card = pool.get(s.players[aIdx].hand[s.players[aIdx].hand.length - 1].cardId);
    s = addLog(s, `秘密箱：取得「${card?.name ?? '?'}」（競技場）`, aIdx);
  } else {
    s = addLog(s, '秘密箱：跳過競技場', aIdx);
  }
  s = addLog(s, '秘密箱：完成搜尋並重洗牌庫', aIdx);
  return s;
});

// ── 火箭隊的烏鴉頭頭｜火箭羽毛 60× v2.143 完整實裝（玩家自選張數） ──────────
// 卡面：從手牌任意數量「火箭隊」支援者丟棄，造成 ×60 傷害。
// 註冊到 ATTACK_PRE_DISCARD_CHOICE — UI 端宣告招式時彈 modal 給玩家選張數，
// 確認後 action.discardedEnergyIids 帶手牌 iid（v2.143 重用既有欄位，雖名為
// energy 實際裝手牌 iid）。AI 端 fallback：自動全丟（最大化攻擊）。
ATTACK_PRE_DISCARD_CHOICE.set('火箭隊的烏鴉頭頭|火箭羽毛', {
  min: 0,
  max: null,  // 不限上限
  scope: 'hand-rocket-supporter',
  baseDamage: 0,
  damagePerEnergy: 60,
});
regPre('火箭隊的烏鴉頭頭|火箭羽毛', (state, aIdx, pool, action) => {
  const p = state.players[aIdx];
  const chosenIids = action?.discardedEnergyIids;  // 玩家挑選的手牌 iid（PRE_DISCARD_CHOICE 流程）
  let idxs: number[];
  if (chosenIids && chosenIids.length > 0) {
    // 玩家明確指定：用這幾張
    const idSet = new Set(chosenIids);
    idxs = [];
    p.hand.forEach((c, i) => {
      if (idSet.has(c.iid)) {
        const card = pool.get(c.cardId);
        if (card?.supertype === 'Trainer' && card.subtype === 'Supporter' && card.name.includes('火箭隊')) {
          idxs.push(i);
        }
      }
    });
  } else {
    // AI / 未開 modal fallback：自動全丟（最大化攻擊）
    idxs = [];
    p.hand.forEach((c, i) => {
      const card = pool.get(c.cardId);
      if (card?.supertype === 'Trainer' && card.subtype === 'Supporter' && card.name.includes('火箭隊')) {
        idxs.push(i);
      }
    });
  }
  if (idxs.length === 0) {
    return { state: addLog(state, '火箭羽毛：未丟棄任何手牌 → 0 傷害', aIdx), damage: 0 };
  }
  const damage = idxs.length * 60;
  const discarded = idxs.map(i => p.hand[i]);
  const names = discarded.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  let s = addLog(state, `火箭羽毛：丟 ${discarded.length} 張（${names}），造成 ${damage} 傷害`, aIdx);
  s = updatePlayer(s, aIdx, pl => ({
    ...pl,
    hand: pl.hand.filter((_, i) => !idxs.includes(i)),
    discard: [...pl.discard, ...discarded],
  }));
  return { state: s, damage };
});

// ── 火箭隊的烏鴉頭頭｜頭突 100（無附加效果） ─── 不需 reg

// ── 火箭隊的黑暗鴉｜誑騙 0 + 搜支援者到手 ───────────────────────────────────
regPre('火箭隊的黑暗鴉|誑騙', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('火箭隊的黑暗鴉|誑騙', deckSearchToHandPost(1, 'Supporter', '誑騙'));

// ── 火箭隊的黑暗鴉|無理取鬧 30 + 鎖對手戰鬥位 1 招式（下回合）── v2.138 / v2.230 升級
// 卡面：選 1 個對手戰鬥寶可夢持有的招式。下回合對手戰鬥位寶可夢無法使用此招式。
// v2.230：升級為 modal-choice — 玩家在 ATTACK_POST 階段從對手戰鬥位招式中選 1 個鎖
//   （v2.230 不再簡化；原版自動鎖最後 1 個，與卡面「選 1 個」不符）。
//   若對手只有 1 招直接套用 fast path，無需 modal。
//   若對手換戰鬥位，鎖招會自動失效（卡面就是這樣設計）。
regPre('火箭隊的黑暗鴉|無理取鬧', (state, _aIdx, _pool) => ({ state, damage: 30 }));
// v5.793：「選擇1個對手戰鬥寶可夢持有的招式→下回合無法使用」中央 helper（玩家選，非自動）。
//   火箭隊的黑暗鴉/流氓熊貓 無理取鬧、鑰圈兒 記憶之鎖 等共用語義(鑰圈兒用自己的 resolver)。
export function lockOppChosenAttackPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const def = state.players[dIdx];
    if (!def.active) return state;
    // v5.975：鎖對手招式是「招式效果」→ 免疫招式效果者(化隱/薄霧能量/純樸等)不受鎖
    //   (比照全封型 defCantAttackNextPost 的 gate;blockedAttackNamesNextTurn 不在 v5.344 sweep 故需源頭 gate)。
    {
      const _g = canApplyEffectToTarget(state, aIdx, def.active, pool.get(def.active.cardId), 'attack-effect', pool);
      if (_g.blocked) return addLog(state, `${label}：${_g.reason}`, aIdx);
    }
    const defCard = pool.get(def.active.cardId);
    const attacks = defCard?.attacks ?? [];
    if (attacks.length === 0) return state;
    if (attacks.length === 1) {
      const lockedName = attacks[0].name;
      const players = [...state.players] as [PlayerState, PlayerState];
      const newDef = { ...def };
      const cur = newDef.active!.blockedAttackNamesNextTurn ?? [];
      newDef.active = { ...newDef.active!, blockedAttackNamesNextTurn: [...cur, lockedName] };
      players[dIdx] = newDef;
      return addLog({ ...state, players }, `${label}：${defCard?.name ?? '?'} 下回合無法使用「${lockedName}」`, aIdx);
    }
    const s = addLog(state, `${label}：選擇 1 個對手 ${defCard?.name ?? '?'} 持有的招式鎖住`, aIdx);
    return withPending(s, {
      type: 'modal-choice', actorIdx: aIdx, sourcePlayerIdx: aIdx, minCount: 1, maxCount: 1,
      effectKey: 'unreasonable-lock-attack',
      params: { label, options: attacks.map((a, i) => ({ id: `${i}`, text: `${i + 1}. ${a.name}` })), defenderName: defCard?.name ?? '?', attackNames: attacks.map(a => a.name) },
    });
  };
}
regPost('火箭隊的黑暗鴉|無理取鬧', lockOppChosenAttackPost('無理取鬧'));
regR('unreasonable-lock-attack', (st, aIdx, iids, params, _pool) => {
  const choiceIdx = parseInt(iids[0] ?? '0', 10);
  const attackNames = (params?.attackNames as string[] | undefined) ?? [];
  const lockedName = attackNames[choiceIdx];
  const defenderName = (params?.defenderName as string | undefined) ?? '?';
  if (!lockedName) return st;
  const dIdx = (1 - aIdx) as 0 | 1;
  const def = st.players[dIdx];
  // 對手可能在等待期間換戰鬥位 — 若已不在原位則放棄鎖
  if (!def.active) return addLog(st, `無理取鬧：對手的戰鬥寶可夢已變動，鎖招失效`, aIdx);
  // v5.975：resolve 時再過一次招式效果免疫 gate(防等待期間換上免疫者)
  {
    const _g = canApplyEffectToTarget(st, aIdx, def.active, _pool.get(def.active.cardId), 'attack-effect', _pool);
    if (_g.blocked) return addLog(st, `無理取鬧：${_g.reason}`, aIdx);
  }
  const players = [...st.players] as [PlayerState, PlayerState];
  const newDef = { ...def };
  const cur = newDef.active!.blockedAttackNamesNextTurn ?? [];
  newDef.active = {
    ...newDef.active!,
    blockedAttackNamesNextTurn: [...cur, lockedName],
  };
  players[dIdx] = newDef;
  return addLog({ ...st, players },
    `無理取鬧：${defenderName} 下回合無法使用「${lockedName}」`, aIdx);
});

// ── 火箭隊的多邊獸｜駭客攻擊 0 + 雙方各棄 1 手牌 ─────────────────────────────
// v2.230 升級為 chained pending（不再簡化）。
//   卡面：「雙方玩家各自將自己的 1 張手牌丟棄」 → 兩邊都應該由各自玩家選。
//   原版自動丟最右是錯的（玩家應該能選哪張）。
//   修法：先開玩家的 hand-discard pending（minCount=1，maxCount=1）；
//   resolver 處理完玩家後再開對手的 hand-discard pending（actorIdx=dIdx）。
regPre('火箭隊的多邊獸|駭客攻擊', (state, _aIdx, _pool) => ({ state, damage: 0 }));
regPost('火箭隊的多邊獸|駭客攻擊', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const p = state.players[aIdx];
  const op = state.players[dIdx];
  if (p.hand.length === 0 && op.hand.length === 0) {
    return addLog(state, '駭客攻擊：雙方手牌皆空', aIdx);
  }
  // 先處理攻擊方（自己選 1 張丟）
  if (p.hand.length > 0) {
    const s = addLog(state, '駭客攻擊：選 1 張自己手牌丟棄', aIdx);
    return withPending(s, {
      type: 'hand-discard',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'hack-attack-self-then-opp',
    });
  }
  return thenNotExecuted(state, aIdx, '駭客攻擊', '自己沒有手牌可以丟棄');   // ⭐v6.771 對手也不丟（手冊 E-20）
});
regR('hack-attack-self-then-opp', (st, aIdx, iids, _params, pool) => {
  // 攻擊方丟棄選的卡
  let s = st;
  const players = [...s.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const dropped = p.hand.filter(c => iids.includes(c.iid));
  p.hand = p.hand.filter(c => !iids.includes(c.iid));
  p.discard = [...p.discard, ...dropped];
  players[aIdx] = p;
  s = { ...s, players };
  if (dropped.length > 0) {
    const names = dropped.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    s = addLog(s, `駭客攻擊：自己丟棄 ${names}`, aIdx);
  }
  // 接著要求對手做選擇
  const dIdx = (1 - aIdx) as 0 | 1;
  if (s.players[dIdx].hand.length === 0) return s;
  s = addLog(s, '駭客攻擊：對手選 1 張自己手牌丟棄', aIdx);
  return withPending(s, {
    type: 'hand-discard',
    actorIdx: dIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'hack-attack-opp-only',
  });
});
regR('hack-attack-opp-only', (st, _aIdx, iids, _params, pool) => {
  // 注意：actorIdx 是對手（dIdx），但 effectKey 從攻擊方視角觸發；
  //   resolver 收到的 _aIdx 在 RESOLVERS 統一是 actorIdx（即對手 idx）
  //   — 所以這裡直接用 _aIdx（=dIdx）操作 hand
  const dIdx = _aIdx; // 對手選了，所以 actorIdx = dIdx
  let s = st;
  const players = [...s.players] as [PlayerState, PlayerState];
  const o = { ...players[dIdx] };
  const dropped = o.hand.filter(c => iids.includes(c.iid));
  o.hand = o.hand.filter(c => !iids.includes(c.iid));
  o.discard = [...o.discard, ...dropped];
  players[dIdx] = o;
  s = { ...s, players };
  if (dropped.length > 0) {
    const names = dropped.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    s = addLog(s, `駭客攻擊：對手丟棄 ${names}`, dIdx);
  }
  return s;
});

// ── 火箭隊的多邊獸Ⅱ｜R指令 20×（自方棄牌區「火箭隊」支援者卡張數） ────────
regPre('火箭隊的多邊獸Ⅱ|R指令', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  const count = p.discard.filter(c => {
    const card = pool.get(c.cardId);
    return card?.supertype === 'Trainer' && card.subtype === 'Supporter' && card.name.includes('火箭隊');
  }).length;
  const damage = count * 20;
  const s = addLog(state, `R指令：棄牌區「火箭隊」支援者 ${count} 張 → ${damage} 傷害`, aIdx);
  return { state: s, damage };
});

// ── 洛拍棒（Item）— 牌庫上方 4 張看，挑任意數量支援者加手 + 剩餘洗回 ────────
reg('洛拍棒', (st, idx) => {
  const p = st.players[idx];
  const top4 = p.deck.slice(0, 4);
  if (top4.length === 0) return addLog(st, '洛拍棒：牌庫為空', idx);
  st = addLog(st, `洛拍棒：查看牌庫上方 ${top4.length} 張，選任意數量支援者加手牌`, idx);
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Supporter:TOP4',
    minCount: 0, maxCount: 4,
    effectKey: 'recall-rod',
    params: { top4Iids: top4.map(c => c.iid) },
  });
});
regR('recall-rod', (state, aIdx, iids, _params, pool) => {
  let s = state;
  const players = [...s.players] as [PlayerState, PlayerState];
  const p = { ...players[aIdx] };
  const picked = p.deck.filter(c => iids.includes(c.iid));
  p.hand = [...p.hand, ...picked];
  p.deck = shuffle(p.deck.filter(c => !iids.includes(c.iid)));
  players[aIdx] = p;
  s = { ...s, players };
  if (picked.length > 0) {
    const names = picked.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    s = addLog(s, `洛拍棒：${names}（${picked.length} 張）加手牌，剩餘洗回牌庫`, aIdx);
  } else {
    s = addLog(s, '洛拍棒：未選卡，剩餘洗回牌庫', aIdx);
  }
  return s;
});

// ── v2.144 道具拆除器（Item）─────────────────────────────────────────────────
// 卡面：選擇最多 2 張雙方場上寶可夢身上附加的「寶可夢道具」卡，將其丟棄。
// 用 modal-choice 列雙方所有 Tool；玩家選 1 張 → resolver 丟掉 → 若還剩 ≥1 張 Tool
// 開第 2 個 modal 讓玩家選第 2 張或結束。
// ⭐v6.771（站長 2026-12-27 判定第 33 題）：對手緊張感／融合為雪的寶可夢身上的道具可以選、丟不掉（自己的寶可夢不受限，卡面是「對手從手牌使出」）
regTrainerTargetOptions('道具拆除器', 'item', (st, idx, pool) => {
  const validIids: string[] = [], immuneIids: string[] = [];
  for (const side of [0, 1] as const) {
    const p = st.players[side];
    for (const inst of [...(p.active ? [p.active] : []), ...p.bench]) {
      // v3.20 多重轉接：iterate 所有道具
      const ids = getAllAttachedTools(inst).map(t => `${side}:${inst.iid}:${t.iid}`);
      validIids.push(...ids);
      if (side !== idx && ids.length > 0 && immuneToOppTrainerKind(st, idx, inst, pool, 'item')) immuneIids.push(...ids);
    }
  }
  return { validIids, immuneIids };
});
regG('道具拆除器', (st, idx, pool) => trainerTargets('道具拆除器', st, idx, pool).validIids.length > 0);
function buildToolRemoverOptions(st: GameState, pool: Map<string, Card>, immuneIids: readonly string[]) {
  // v5.191：每個 opt 加 inspectIid + inspectPlayerIdx，讓 UI 渲染放大鏡按鈕
  const opts: { id: string; text: string; inspectIid?: string; inspectPlayerIdx?: 0 | 1 }[] = [];
  for (const idx of [0, 1] as const) {
    const p = st.players[idx];
    const sideLabel = idx === st.activePlayerIndex ? '我方' : '對手';
    const all = [
      ...(p.active ? [{ inst: p.active, pos: '戰鬥' as const }] : []),
      ...p.bench.map(b => ({ inst: b, pos: '備戰' as const })),
    ];
    for (const { inst, pos } of all) {
      // v3.20 多重轉接：iterate 所有道具
      const tools = getAllAttachedTools(inst);
      if (tools.length === 0) continue;
      const ownerName = pool.get(inst.cardId)?.name ?? '?';
      for (const t of tools) {
        const toolName = pool.get(t.cardId)?.name ?? '?';
        opts.push({
          id: `${idx}:${inst.iid}:${t.iid}`,
          text: `🔧 ${sideLabel} ${pos} ${ownerName} 的「${toolName}」${immuneIids.includes(`${idx}:${inst.iid}:${t.iid}`) ? '（🛡 不受影響）' : ''}`,   // ⭐v6.771
          inspectIid: inst.iid,
          inspectPlayerIdx: idx,
        });
      }
    }
  }
  return opts;
}
reg('道具拆除器', (st, idx, pool) => {
  const { immuneIids } = trainerTargets('道具拆除器', st, idx, pool);
  const opts = buildToolRemoverOptions(st, pool, immuneIids);
  if (opts.length === 0) return addLog(st, '道具拆除器：場上沒有道具卡可丟棄', idx);
  st = addLog(st, '道具拆除器：選 1 張雙方場上的道具卡丟棄（最多可丟 2 張）', idx);
  return withPending(st, {
    type: 'modal-choice',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'tool-remover-pick',
    // v5.190：picksLeft: 1 → 2 (卡面「最多 2 張」)
    //   原 1 → resolver L14386 (1-1=0) → if (picksLeft >= 1) 不觸發 → 第 2 個 modal 不開
    //   2 → 第 1 張 pick 完 picksLeft=1 → 開第 2 個 modal → 第 2 張 pick 完 0 結束
    params: { label: '道具拆除器（第 1 張，最多 2 張）', options: opts, picksLeft: 2, immuneIids },
  });
});
regR('tool-remover-pick', (state, aIdx, iids, params, pool) => {
  if (iids.length === 0) return state;
  const choice = iids[0];
  // v5.208：「結束（不丟第 2 張）」option id='end' early return — 不走 split + iid 解析路徑
  //   舊版走到 L14584 「找不到目標道具」誤導 log；現改正確 log
  if (choice === 'end') {
    return addLog(state, '道具拆除器：玩家選擇不丟第 2 張', aIdx);
  }
  // v3.20 多重轉接：選項 ID 從 'pIdx:instIid' 改為 'pIdx:instIid:toolIid' 以區分主道具與 extraTools
  const segs = choice.split(':');
  const pIdxStr = segs[0];
  const targetIid = segs[1];
  const targetToolIid = segs[2];
  const pIdx = parseInt(pIdxStr) as 0 | 1;
  let s = state;
  const players = [...s.players] as [PlayerState, PlayerState];
  const pp = { ...players[pIdx] };
  // closure 內 mutation TS 不追蹤 → 用 any 規避 never 推論
  let removedTool: any = undefined;
  let ownerName = '?';
  const removeFromInst = (inst: import('./types').CardInstance) => {
    if (targetToolIid) {
      if (inst.toolAttached?.iid === targetToolIid) {
        removedTool = inst.toolAttached;
        return { ...inst, toolAttached: undefined };
      }
      if (inst.extraTools && inst.extraTools.length > 0) {
        const found = inst.extraTools.find(x => x.iid === targetToolIid);
        if (found) {
          removedTool = found;
          return { ...inst, extraTools: inst.extraTools.filter(x => x.iid !== targetToolIid) };
        }
      }
      return inst;
    }
    if (inst.toolAttached) {
      removedTool = inst.toolAttached;
      return { ...inst, toolAttached: undefined };
    }
    return inst;
  };
  // ⭐v6.771：選到不受對手物品卡影響的寶可夢身上的道具 ⇒ 丟不掉（算選過 1 張）
  const _immT = trainerTargets('道具拆除器', s, aIdx, pool).immuneIids.includes(choice);
  if (_immT) {
    const host = [pp.active, ...pp.bench].find(c => c?.iid === targetIid);
    s = addLog(s, `道具拆除器：${pool.get(host?.cardId ?? '')?.name ?? '?'} 不受對手物品卡的效果影響，道具不會被丟棄`, aIdx);
  } else {
    if (pp.active?.iid === targetIid) {
      ownerName = pool.get(pp.active.cardId)?.name ?? '?';
      pp.active = removeFromInst(pp.active);
    } else {
      const bIdx = pp.bench.findIndex(b => b.iid === targetIid);
      if (bIdx >= 0) {
        ownerName = pool.get(pp.bench[bIdx].cardId)?.name ?? '?';
        pp.bench = [...pp.bench];
        pp.bench[bIdx] = removeFromInst(pp.bench[bIdx]);
      }
    }
    if (!removedTool) return addLog(s, '道具拆除器：找不到目標道具', aIdx);
    pp.discard = [...pp.discard, removedTool];
    players[pIdx] = pp;
    s = { ...s, players };
    const tname = pool.get(removedTool.cardId)?.name ?? '?';
    s = addLog(s, `道具拆除器：丟棄 ${ownerName} 身上的「${tname}」`, aIdx);
  }

  // 若還可以丟第 2 張，且場上還有 Tool → 開第 2 個 modal-choice 讓玩家選或結束
  const picksLeft = (params?.picksLeft as number ?? 1) - 1;
  if (picksLeft >= 1) {
    const _imm2 = trainerTargets('道具拆除器', s, aIdx, pool).immuneIids;
    const opts2 = buildToolRemoverOptions(s, pool, _imm2).filter(o => !(_immT && o.id === choice));   // 剛選過、丟不掉的那張不再列
    if (opts2.length > 0) {
      // 加「結束（不丟第 2 張）」選項
      opts2.push({ id: 'end', text: '✋ 結束（不丟第 2 張）' });
      s = withPending(s, {
        type: 'modal-choice',
        actorIdx: aIdx, sourcePlayerIdx: aIdx,
        minCount: 1, maxCount: 1,
        effectKey: 'tool-remover-pick',
        params: { label: '道具拆除器（第 2 張）', options: opts2, picksLeft: 0, immuneIids: _imm2 },
      });
    }
  }
  return s;
});
// 'end' choice handler — 沒做事，只是結束 chain
regR('tool-remover-end', (state) => state);

// ══════════════════════════════════════════════════════════════════════════════
// SV11W 炎武王｜烈火亂舞（v2.296）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「在自己的回合時，可不限次數使用。從自己的手牌選擇 1 張「基本【火】能量」
//         卡，附於自己的寶可夢身上。」
// 實裝要點：
//   - 此特性不受每回合 1 次限制（已在 UNLIMITED_USE_ABILITY_NAMES 白名單）
//   - 附加目標是「自己任何一隻寶可夢」（戰鬥 + 備戰）
//   - 手牌選 1 張 BasicFireEnergy → bench-or-active choose 選目標
// ──────────────────────────────────────────────────────────────────────────────
regA('炎武王', 0, (st, idx, pool) => {
  const player = st.players[idx];
  // gate：手牌需有基本【火】能量
  const fireEnergyIids = player.hand
    .filter(c => {
      const cc = pool.get(c.cardId);
      return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
        && (cc.pokemonType === 'Fire' || /【火】/.test(cc.name));
    })
    .map(c => c.iid);
  if (fireEnergyIids.length === 0) {
    return rejectAbilityUse(st, '烈火亂舞：手牌中沒有基本【火】能量', idx);
  }
  st = addLog(st, '烈火亂舞：從手牌選 1 張基本【火】能量附於自己的寶可夢', idx);
  return withPending(st, {
    type: 'hand-choose',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, filter: '',
    effectKey: 'inferno-fandango-pick-energy',
    params: { validIids: fireEnergyIids },
  });
});

regR('inferno-fandango-pick-energy', (st, idx, iids, _params, pool) => {
  const energyIid = iids[0];
  if (!energyIid) return st;
  const player = st.players[idx];
  const energyInst = player.hand.find(c => c.iid === energyIid);
  if (!energyInst) return st;
  const energyName = pool.get(energyInst.cardId)?.name ?? '能量';
  // v5.184：詛咒根擋手牌附能 — filter 場上可附目標（在移除手牌能量之前先驗證）
  const field = [
    ...(player.active ? [player.active] : []),
    ...player.bench,
  ].filter(c => !c.cantAttachEnergyThisTurn);
  if (field.length === 0) {
    return addLog(st, `烈火亂舞：場上寶可夢全數受詛咒根影響，無法附加 ${energyName}`, idx);
  }
  // 從手牌移除能量（暫存 params）並要求選附加目標
  st = updatePlayer(st, idx, p => ({
    ...p,
    hand: p.hand.filter(c => c.iid !== energyIid),
  }));
  st = addLog(st, `烈火亂舞：選擇要附加 ${energyName} 的寶可夢`, idx);
  return withPending(st, {
    type: 'heal-target',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1, filter: '',
    effectKey: 'inferno-fandango-attach',
    params: { energyIid, energyCardId: energyInst.cardId, validIids: field.map(c => c.iid) },
  });
});

regR('inferno-fandango-attach', (st, idx, iids, params, pool) => {
  const targetIid = iids[0];
  const energyIid = params?.energyIid as string | undefined;
  const energyCardId = params?.energyCardId as string | undefined;
  if (!targetIid || !energyIid || !energyCardId) return st;
  const energyInst: import('./types').CardInstance = { iid: energyIid, cardId: energyCardId, damage: 0, energyAttached: [] };
  const energyName = pool.get(energyCardId)?.name ?? '能量';
  const _attached = updatePlayer(st, idx, p => {
    const attachTo = (inst: import('./types').CardInstance | null): import('./types').CardInstance | null => {
      if (!inst || inst.iid !== targetIid) return inst;
      const name = pool.get(inst.cardId)?.name ?? '?';
      st = addLog(st, `烈火亂舞：將 ${energyName} 附加到 ${name}`, idx);
      return { ...inst, energyAttached: [...inst.energyAttached, energyInst] };
    };
    return {
      ...p,
      active: attachTo(p.active) as import('./types').CardInstance | null,
      bench: p.bench.map(c => attachTo(c) ?? c),
    };
  });
  // v5.782：從手牌附能 → 補對手反應(侵蝕詛咒/麻痺門牙),原只 _magHeal 漏 fire
  return _handAttachReactions(_attached, idx, targetIid, pool);   // ⭐v6.540 唯一入口
});

// v3.07 Deferred Wave D — 手牌觸發特性 effect fn（給 ON_DISCARD_FROM_HAND_ABILITIES /
// ON_HAND_ACTIVATE_ABILITIES Map literal 使用）
import {
  supercatExpAbility_LureTail,
  volcaronaAbility_HeatScale,
  klingerAbility_EmergencyRotate, talonflameExAbility_ExcitingDive } from './effects/cards/v3070_deferred_wave_d';

// ══════════════════════════════════════════════════════════════════════════════
// v2.320 — 「從手牌使出/進化時」特性自動提示機制
// 將原本分散在 BENCH_PLACE_TRIGGERS / getUsableAbilities 的特性觸發，
// 統一為放置/進化後立即彈出「是否使用特性？」的 modal-choice 詢問。
// ══════════════════════════════════════════════════════════════════════════════

/** 「從手牌放置於備戰區時」可發動 1 次的特性名稱 */
export const ON_PLAY_FROM_HAND_ABILITIES = new Set([
  '殺手鐧捕捉',   // 喵喵ex — 搜支援者
  '狂挖',         // 螺釘地鼠 — 牌庫選鬥能量丟棄
  '經驗法則',     // 月月熊 赫月 — 手牌鬥能量附給自己
  '沉雪',         // 古劍豹 — 丟棄場上競技場
  '迅速游標',     // 鐵斑葉ex — 與戰鬥場互換+搬能量
  '突然削退',     // 鐵蟻ex — 丟對手牌庫頂
  '臨場背負',     // v2.998 大蔥鴨 — 牌庫搜寶可夢道具附身 + 重洗
  '霸者咆哮',     // v6.081 M6 超級烈空坐ex — 牌庫上方4張選1基本能量附於自己，其餘重洗放牌庫下方
  '悉心治癒',     // ⭐v6.489 愛管侍 — 放置於備戰區時：戰鬥寶可夢恢復30HP＋特殊狀態恢復1個（原誤作主動按鈕）
]);

/** 「從手牌進化時」可發動 1 次的特性名稱 */
export const ON_EVOLVE_FROM_HAND_ABILITIES = new Set([
  '龐克練肌',     // 瑪俐的長毛巨魔ex — 搜惡能量附於瑪俐的寶可夢
  '精神抽出',     // 勇基拉/胡地 — 抽卡
  '搜尋寶石',     // 貓頭夜鷹 — 場上有太晶時搜訓練家
  '能量舞步',     // 噗噗豬 — 牌庫上方4張找基本能量
  '脫殼',         // 鐵面忍者 — 搜脫殼忍者上備戰
  '合金建造',     // 鋁鋼橋龍ex — 棄牌區鋼能量附給鋼寶可夢
  '大力捕捉器',   // v2.94 鐵掌力士 — 對手備戰 1 隻 ↔ 戰鬥場
  '增長繭',       // v5.588 甲殼繭 — 進化時搜牌庫放甲殼繭/盾甲繭上備戰（改自動提示 modal，原僅手動按鈕）
  // v2.998 Group 2 — 12 張進化觸發特性 + 1 張雙觸發（沙之羽擊也走 PASSIVE_ON_KO）
  '繁星花紋',     // 安瓢蟲 — HP≤90 對手備戰 ↔ 戰鬥場互換
  '使壞之尾',     // 雙尾怪手 — 擲 2 幣，正面數量由玩家盲選對手手牌放回牌庫並重洗（v6.065 改盲選）
  '柔柔治癒',     // 風妖精 — 戰鬥場是【草】寶可夢時全恢復 HP + 棄能量
  '飽腹時間',     // 麻花犬ex — 自方所有進化全恢復 HP + 棄能量
  '臨場之錘',     // 巧鍛匠 — 擲 1 幣，正面則丟對手戰鬥位 1 個能量
  '恐慌牢籠',     // 怖納噬草 — 對手戰鬥場【混亂】
  '貪慾點餐',     // 派帕的藏飽栗鼠 — 棄牌區搜最多 2 張「派帕的三明治」入手
  '亂咬',         // 火箭隊的叉字蝠ex — 對手 2 隻寶可夢各放 2 個傷害指示物
  '暗中咬住',     // 火箭隊的大嘴蝠 — 對手 1 隻寶可夢放 2 個傷害指示物
  '邀請眨眼',     // 莉莉艾的蝶結萌虻 — 看對手手牌 → 任意數量基礎寶可夢放對手備戰
  '挑戰角擊',     // 赫普的毛毛角羊 — 對手備戰 ↔ 戰鬥場互換
  '尖刺纏身',     // 鬃岩狼人 — 棄牌區搜最多 2 張「扣殺能量」附於這隻
  '沙之羽擊',     // 沙漠蜻蜓 — 對手牌庫上方 2 張丟棄（KO 時亦觸發；見 PASSIVE_ON_KO）
  '全滿旋律',     // v5.950 西獅海壬 — 進化(糖果/Stage1)時可用1次:恢復自方1隻全部HP。原漏收→進化不自動彈窗、時好時壞(玩家報)
  '能量躍遷',     // ⭐v6.672 M7 天然鳥 — 看對手手牌，選 1 張能量卡附於對手的寶可夢身上（m7_wave3.ts）
]);

/**
 * v3.05 — 「從戰鬥場回備戰時」可發動 1 次的特性名稱。
 * 觸發時機：寶可夢從戰鬥場回到備戰區（撤退、招式效果換場、特性效果換場、被吹回）。
 * 本波先 hook 在 RETREAT 路徑；其他路徑（招式 / 特性 / 風扇呼喚等）後續逐一補上。
 */
export const ON_RETREAT_TO_BENCH_ABILITIES = new Set([
  '全能變身',     // 海豚俠 — 與牌庫的「海豚俠ex」互換並保留全部附加
  '返回重載',     // 鋼炮臂蝦 — 從手牌附最多 2 張基本【水】能量
]);

// >>> v6771-retreat-to-bench-ready
/** ⭐v6.771「從戰鬥場回到備戰區時，可使用1次」此刻有沒有事可做（做不到就不詢問；engine 兩個詢問點共用這一份） */
export function retreatToBenchAbilityReady(state: GameState, idx: 0 | 1, abilityName: string, pool: Map<string, Card>): boolean {
  if (!abilityDeckUsable(state, idx, abilityName)) return false;   // 全能變身：牌庫 0 張（判定第 6 題）
  if (abilityName === '返回重載') return state.players[idx].hand.some(c => isBasicEnergyOfType(pool.get(c.cardId), 'Water'));   // 手牌沒有符合的牌（第 ⑤ 題）
  return true;
}
// <<< v6771-retreat-to-bench-ready

// v5.243：set 搬到 _shared.ts（leaf module）避免 circular import；此檔 re-export 對外 API
export { ON_PROMOTE_TO_ACTIVE_ABILITIES, tryPromptPromoteActive, askUsePromoteActiveAbility, isPromoteTriggerAbility } from './effects/_shared';

/**
 * v3.07 Deferred Wave D — 「從手牌將 1 張指定卡丟棄則觸發場上特性」的 trigger holder 名稱
 * → effect fn 對應表。Key = trigger holder 卡名（場上有此卡才能用）。
 *
 * 觸發路徑：玩家從手牌按按鈕 → engine USE_HAND_DISCARD_ABILITY handler 驗證並棄牌 →
 *   查此 Map 取得 fn → 執行效果（通常開 pendingSelection）。
 *
 * 卡片清單見 v3070_deferred_wave_d.ts。
 */
// v5.510：熱浪鱗粉(火神蛾) / 誘導之尾(超能妙喵) 從「手牌棄牌按鈕」改為「寶可夢上的 regA 啟動特性」
//   （碧綠之舞 pattern；玩家回報按鈕跑到手牌、應在寶可夢身上）。發動時自動丟手牌資源(基本火能量 /
//   悠哉尾草棒)再執行原效果。每隻寶可夢 1 回 1 次由 engine abilityUsedThisTurn 管控；按鈕顯示 gate
//   在 getUsableAbilities（手牌需有資源 + 目標合法）。1/turn 改 instance-based 也更正確(各自1次)。
regA('火神蛾', 0, (st, idx, pool) => {
  const p = st.players[idx];
  const fire = p.hand.find(c => {
    const cc = pool.get(c.cardId);
    return isBasicEnergyOfType(cc, 'Fire');
  });
  if (!fire) return rejectAbilityUse(st, '熱浪鱗粉：手牌中沒有基本【火】能量', idx);
  let s = updatePlayer(st, idx, pl => ({ ...pl, hand: pl.hand.filter(c => c.iid !== fire.iid), discard: [...pl.discard, fire] }));
  s = addLog(s, `熱浪鱗粉：從手牌丟棄 ${pool.get(fire.cardId)?.name ?? '基本【火】能量'}`, idx);
  return volcaronaAbility_HeatScale(s, idx, pool, fire);
});
regA('超能妙喵', 0, (st, idx, pool) => {
  const p = st.players[idx];
  const slow = p.hand.find(c => pool.get(c.cardId)?.name === '悠哉尾草棒');
  if (!slow) return rejectAbilityUse(st, '誘導之尾：手牌中沒有「悠哉尾草棒」', idx);
  let s = updatePlayer(st, idx, pl => ({ ...pl, hand: pl.hand.filter(c => c.iid !== slow.iid), discard: [...pl.discard, slow] }));
  s = addLog(s, '誘導之尾：從手牌丟棄「悠哉尾草棒」', idx);
  return supercatExpAbility_LureTail(s, idx, pool, slow);
});

export const ON_DISCARD_FROM_HAND_ABILITIES = new Map<
  string,
  (state: GameState, idx: 0 | 1, pool: Map<string, Card>, triggerInst: CardInstance) => GameState
>([
  // v5.510：超能妙喵|誘導之尾 / 火神蛾|熱浪鱗粉 已改為寶可夢上的 regA 啟動特性（見上方 regA），
  //   不再走手牌棄牌按鈕；從此 map 移除避免雙按鈕。effect fn 仍由 regA wrapper 呼叫。
]);

/**
 * v3.07 Deferred Wave D — 「手牌寶可夢自身為 trigger，自己上場」型特性。
 * Key = 該手牌寶可夢卡名。
 *
 * 觸發路徑：玩家從手牌按按鈕 → engine USE_HAND_ABILITY handler 驗證 →
 *   查此 Map 取得 fn → 執行效果（通常把 inst 從 hand 搬到 bench）。
 *
 * 與 ON_DISCARD_FROM_HAND 的差別：trigger 不是棄掉「另一張」手牌，而是『此手牌卡自身』。
 */
// >>> v6672-shiver-wing
/**
 * ⭐v6.672 M7 超音波幼蟲｜震顫翅：「若手牌有這張卡，則在自己的回合時可使用1次，若使用，則將這張卡丟棄。
 *   查看自己的牌庫上方1張卡，回復原樣。」
 *   ⚠ 丟棄是「使用的代價」⇒ 一定先丟；查看＝只有自己看得到（走 reorder-deck-top 的 1 張檢視，順序不變＝回復原樣）。
 *   ⚠ 公開 log 只寫「查看了牌庫上方 1 張」，不寫卡名（牌庫是隱藏資訊）。
 */
function trapinchShiverWing(state: GameState, idx: 0 | 1, pool: Map<string, Card>, handInst: CardInstance): GameState {
  let s = updatePlayer(state, idx, p => ({ ...p, hand: p.hand.filter(c => c.iid !== handInst.iid), discard: [...p.discard, handInst] }));
  s = addLog(s, `震顫翅：將手牌的 ${pool.get(handInst.cardId)?.name ?? '超音波幼蟲'} 丟棄`, idx);
  const top = s.players[idx].deck[0];
  if (!top) return addLog(s, '震顫翅：牌庫沒有卡', idx);
  return withPending(addLog(s, '震顫翅：查看自己的牌庫上方 1 張卡（回復原樣）', idx), {
    type: 'reorder-deck-top', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'reorder-deck-top-apply',
    params: { candidateIids: [top.iid], allowDiscard: false, targetIdx: idx, titleOverride: '震顫翅：查看自己的牌庫上方 1 張卡（確認後放回原處）' },
  });
}
// <<< v6672-shiver-wing

export const ON_HAND_ACTIVATE_ABILITIES = new Map<
  string,
  (state: GameState, idx: 0 | 1, pool: Map<string, Card>, handInst: CardInstance) => GameState
>([
  ['齒輪怪', klingerAbility_EmergencyRotate], // 對手有 Stage 2 時放此卡到備戰
  // v6.080 M6：烈箭鷹ex｜激動俯衝 —— 自己場上有【無】超級進化ex 時放此卡到備戰（gate 在 engine）
  ['烈箭鷹ex', talonflameExAbility_ExcitingDive],
  // ⭐v6.672 M7：超音波幼蟲｜震顫翅 —— 丟棄這張卡、查看自己的牌庫上方1張卡（回復原樣）。gate 在 engine HAND_ACTIVATE_GATES。
  ['超音波幼蟲', trapinchShiverWing],
]);


/**
 * 詢問玩家是否使用「從手牌放置/進化時」的特性。
 * 彈出 modal-choice（是/否），玩家選「是」則自動執行對應的 ABILITY_EFFECTS。
 */
export function askUsePlayAbility(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
  inst: CardInstance,
  abilityName: string,
  abilityKey: string
): GameState {
  const cardName = pool.get(inst.cardId)?.name ?? '?';
  return withPending(state, {
    type: 'modal-choice',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'resolve-play-ability-prompt',
    params: {
      label: `是否使用 ${cardName} 的「${abilityName}」特性？`,
      options: [
        { id: 'yes', text: '✅ 使用特性' },
        { id: 'no', text: '❌ 不使用' }
      ],
      abilityKey,
      abilityName,        // v5.872：讓 resolver 可走 getAbilityFn(by-name)
      cardName,           // v5.872
      targetIid: inst.iid
    }
  });
}

// >>> v6686-hand-evolution
export const HAND_EVOLUTION_ORDER = 'hand-evolution-trigger-order';
type HandEvolutionTarget = NonNullable<GameState['_afterHandEvolutionPulse']>;

function evolvedInPlay(state: GameState, { owner, iid, cardId }: HandEvolutionTarget) {
  const player = state.players[owner];
  const inst = player.active?.iid === iid ? player.active : player.bench.find(card => card.iid === iid);
  return inst?.cardId === cardId ? inst : undefined;
}

function handEvolutionPulseBlock(state: GameState, owner: 0 | 1, inst: CardInstance, pool: Map<string, Card>) {
  return oppAbilityEffectBlockReason(state, (1 - owner) as 0 | 1, inst, pool, true);
}

function applyHandEvolutionPulse(state: GameState, target: HandEvolutionTarget, pool: Map<string, Card>): GameState {
  const inst = evolvedInPlay(state, target);
  const card = inst && pool.get(inst.cardId);
  if (!inst || !card) return state;
  const { owner } = target;
  const source = (1 - owner) as 0 | 1;
  const blocked = handEvolutionPulseBlock(state, owner, inst, pool);
  if (blocked) return addLog(state, `黑暗脈衝：${card.name} ${blocked}（不放指示物）`, source);
  const hit = { ...inst, damage: (inst.damage ?? 0) + 40 };
  const next = updatePlayer(state, owner, p => p.active?.iid === inst.iid
    ? { ...p, active: hit }
    : { ...p, bench: p.bench.map(b => b.iid === inst.iid ? hit : b) });
  return addLog(next, `黑暗脈衝：${card.name} 身上放置 4 個傷害指示物`, source);
}

/** 台灣官方「搜尋寶石」「全滿油」問答及進階手冊 E-05：由完成進化的一方決定順序。 */
export function finishHandEvolution(
  state: GameState, owner: 0 | 1, card: Card, inst: CardInstance, pool: Map<string, Card>, source: 'normal' | 'effect',
): GameState {
  const own = promptPlayAbilities(state, owner, card, inst, pool, true);
  const standard = card.regulationMark === 'H' || card.regulationMark === 'I' || card.regulationMark === 'J';
  if ((!standard && source === 'effect') || !hasRocketAmpharosDarkPulse(state, owner, pool)) return own;
  const target: HandEvolutionTarget = { owner, iid: inst.iid, cardId: inst.cardId };
  if (!standard || own.pendingSelection === state.pendingSelection || handEvolutionPulseBlock(state, owner, inst, pool)) {
    return applyHandEvolutionPulse(own, target, pool);
  }
  const label = own.pendingSelection?.params?.abilityName as string;
  return withPending(state, {
    type: 'modal-choice', actorIdx: owner, sourcePlayerIdx: owner, minCount: 1, maxCount: 1,
    effectKey: HAND_EVOLUTION_ORDER,
    params: {
      target, label: '選擇先處理的進化效果',
      options: [
        { id: 'ability-first', text: `先處理${label}` },
        { id: 'pulse-first', text: '先處理黑暗脈衝' },
      ],
    },
  });
}

regR(HAND_EVOLUTION_ORDER, (state, actor, selected, params, pool) => {
  const target = params?.target as HandEvolutionTarget | undefined;
  const inst = target?.owner === actor ? evolvedInPlay(state, target) : undefined;
  const card = inst && pool.get(inst.cardId);
  if (!target || !inst || !card) return state;
  if (selected[0] === 'pulse-first') {
    const next = applyHandEvolutionPulse(state, target, pool);
    const after = evolvedInPlay(next, target);
    // 先處理黑暗脈衝且已達昏厥條件時，交給既有昏厥管線處理。
    return after && after.damage < getEffectiveHP(after, pool, next)
      ? promptPlayAbilities(next, actor, card, after, pool, true) : next;
  }
  const next = promptPlayAbilities(state, actor, card, inst, pool, true);
  return next.pendingSelection ? { ...next, _afterHandEvolutionPulse: target } : applyHandEvolutionPulse(next, target, pool);
});

export function settleHandEvolutionPulse(state: GameState, pool: Map<string, Card>): GameState {
  const target = state._afterHandEvolutionPulse;
  if (!target || (state.phase === 'playing' && (state.pendingSelection || state.pendingChainQueue?.length))) return state;
  const next = { ...state };
  delete next._afterHandEvolutionPulse;
  return next.phase === 'playing' ? applyHandEvolutionPulse(next, target, pool) : next;
}
// <<< v6686-hand-evolution

// ── resolve-play-ability-prompt resolver ─────────────────────────────────────
regR('resolve-play-ability-prompt', (state, actorIdx, selectedIids, params, pool) => {
  const choice = selectedIids[0] ?? 'no';
  if (choice !== 'yes') {
    return state; // 玩家選擇不使用，直接繼續
  }
  const abilityKey = params?.abilityKey as string;
  const targetIid = params?.targetIid as string;
  if (!abilityKey) return state;

  // v5.872：改用中央 getAbilityFn(by-name 優先,fallback by-index),涵蓋 regAByName 特性
  //   (恐慌牢籠等)。原只 ABILITY_EFFECTS.get(index-key) 對 regAByName 特性拿不到 fn → 確認後無效果。
  const abilityName = params?.abilityName as string | undefined;
  const cardName = (params?.cardName as string | undefined) ?? abilityKey.slice(0, abilityKey.lastIndexOf('|'));
  const abIdx = parseInt(abilityKey.slice(abilityKey.lastIndexOf('|') + 1), 10) || 0;
  const fn = getAbilityFn(cardName, abilityName ?? '', abIdx) ?? ABILITY_EFFECTS.get(abilityKey);
  if (!fn) return state;

  const player = state.players[actorIdx];
  const inst = player.active?.iid === targetIid
    ? player.active
    : player.bench.find(c => c.iid === targetIid);
  if (!inst) return state;

  // ⭐v6.437 與 engine USE_ABILITY 同一個作法：發動特性的那一隻先換成新物件再交給特性函式 ——
  //   有特性函式會就地改實體（例：喵喵ex｜殺手鐧捕捉 `instInPlay.abilityUsedThisTurn = true`），
  //   沿用舊 state 的物件就會連傳進來的舊 state 一起改（診斷：30 局 AI 對戰裡 15 次）。
  const acting: CardInstance = { ...inst };
  const detached = updatePlayer(state, actorIdx, (pl) => ({
    ...pl,
    active: pl.active?.iid === targetIid ? acting : pl.active,
    bench: pl.bench.map((b) => (b.iid === targetIid ? acting : b)),
  }));
  return fn(detached, actorIdx, pool, acting);
});

/**
 * 在 PLAY_BASIC / EVOLVE 後呼叫，檢查該寶可夢是否有「從手牌使出/進化時」的特性，
 * 若有則自動彈出詢問 modal。
 *
 * @param isEvolve  true = 進化觸發；false = 從手牌放置觸發
 */
export function promptPlayAbilities(
  state: GameState,
  aIdx: 0 | 1,
  card: Card,
  inst: CardInstance,
  pool: Map<string, Card>,
  isEvolve: boolean
): GameState {
  if (!card.abilities) return state;
  // 如果已經有 pendingSelection（例如 BENCH_PLACE_TRIGGERS 已觸發），不要覆蓋
  if (state.pendingSelection) return state;
  // v3.76：火箭隊的監視塔在場時，【無】寶可夢的所有特性（含 on-play / on-evolve）消除
  //   gate 在函式入口集中處理 — engine.ts 三個 caller (BENCH_PLACE / EVOLVE / 神奇糖果)
  //   都會經此 gate，避免每個 caller 各自加 check 漏網。
  if (card.pokemonType === 'Colorless' && state.activeStadium) {
    const stadiumCard = pool.get(state.activeStadium.cardId);
    if (stadiumCard && ROCKET_WATCHTOWER_STADIUMS.has(stadiumCard.name)) {
      return state;
    }
  }
  // v5.528：鐵荊棘ex｜初始化 — 收斂至中央 isInitializeNullified（單一來源，與 getUsableAbilities/
  //   USE_ABILITY/被動套用點同一判定；rule-box + 「未來」除外 + 場上有初始化 的規則只維護在 v3001 一處）。
  //   涵蓋「剛上場/進化即確認是否發動」型(喵喵ex 殺手鐧捕捉等 on-play/on-evolve)。鐵斑葉ex|迅速游標
  //   為「未來」寶可夢→卡面明示不受初始化影響(正確不擋)。
  // ⭐v6.254：接上 holder 脈絡 —— 光之翼（超級皮可西ex）不受**對手的**寶可夢特性效果影響
  //   （官方 L2818/L2733），初始化不得消除它；競技場卡與招式版暗夜羽擊仍照消除。
  if (isInitializeNullified(state, card, pool, inst, aIdx,
      state.players[aIdx].active?.iid === inst.iid ? 'active' : 'bench')) return state;

  for (let i = 0; i < card.abilities.length; i++) {
    const ab = card.abilities[i];
    const key = `${card.name}|${i}`;
    // v5.872：只處理有註冊 handler 的特性。原只查 ABILITY_EFFECTS(index-based regA),
    //   漏 regAByName 註冊到 ABILITY_EFFECTS_BY_NAME 的特性(怖納噬草|恐慌牢籠 因同名卡別的
    //   index-0 是雜草魂,必須用 by-name 消歧義)→ on-evolve 提示永不彈窗(玩家回報)。
    //   改中央 hasAbilityFn(by-name + by-index 兩 map)。
    if (!hasAbilityFn(card.name, ab.name, i)) continue;

    // v5.751：on-play/on-evolve 自動觸發特性也要受「特性消除」影響 — 中央 isAbilityHolderEffective
    //   gate(涵蓋 鐵荊棘ex初始化 / 振翼髮暗夜羽擊(對手戰鬥場特性消除) / 招式版暗夜羽擊
    //   abilityNullifiedThisTurn / 海兔獸黏著束縛)。原本入口只 gate 監視塔+初始化,漏暗夜羽擊
    //   → 對手有振翼髮時,胡地進化的「精神抽出」等 on-evolve 特性仍觸發(玩家回報)。
    //   逐特性 gate(暗夜羽擊只擋 active 位,進化在備戰不受影響=正確)。三 caller(EVOLVE/
    //   神奇糖果/on-play 放置)共用此函式,一次收斂全部。
    const _abLoc: 'active' | 'bench' = state.players[aIdx].active?.iid === inst.iid ? 'active' : 'bench';
    if (!isAbilityHolderEffective(state, inst, card, aIdx, ab.name, _abLoc, pool)) continue;

    if (!abilityDeckUsable(state, aIdx, ab.name)) continue;   // ⭐v6.771 牌庫 0 張 ⇒ 不能使用 ⇒ 不詢問（usable-gates，與按鈕同一份）

    const isPlay = ON_PLAY_FROM_HAND_ABILITIES.has(ab.name);
    const isEvolveAb = ON_EVOLVE_FROM_HAND_ABILITIES.has(ab.name);

    // ── 放置觸發 ──
    if (!isEvolve && isPlay) {
      // 各特性的前置條件 gate — 只保留「公開資訊」的檢查
      // v2.321：依 v2.316 原則（PTCG 隱藏資訊規則），牌庫搜尋類特性
      // 不應因「牌庫裡沒有目標」就禁止使用，玩家可藉此檢視牌庫內容。
      if (ab.name === '沉雪' && !state.activeStadium) continue;        // 場上無競技場 → 無意義
      if (ab.name === '迅速游標' && state.players[aIdx].active?.iid === inst.iid) continue; // 必須從備戰發動
      if (ab.name === '經驗法則') {
        // 卡面：「從手牌選最多 2 張基本鬥能量附於這隻寶可夢」— 手牌是玩家可見資訊
        const hasFight = state.players[aIdx].hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc?.subtype === 'Basic'
            && (cc.pokemonType === 'Fighting' || /【鬥】/.test(cc.name));
        });
        if (!hasFight) continue;
      }
      // 狂挖：牌庫搜尋 → 不檢查牌庫內容（v2.321 修正）
      // 殺手鐧捕捉：牌庫搜尋 → 不檢查牌庫是否為空（v2.321 修正）
      if (ab.name === '殺手鐧捕捉') {
        if (state.players[aIdx].abilityNamesUsedThisTurn?.includes('殺手鐧捕捉')) continue;
      }
      // ⭐v6.489 悉心治癒：戰鬥寶可夢沒有傷害也沒有特殊狀態 ⇒ 效果完全無法執行 ⇒ 不能使用（官方判準①）
      if (ab.name === '悉心治癒' && !canHealOrCureActive(state, aIdx)) continue;
      if (coinAbilityHeadsHasTarget(state, aIdx, inst, ab.name, pool) === false) continue;   // ⭐v6.494 站長裁定 4
      return askUsePlayAbility(state, aIdx, pool, inst, ab.name, key);
    }

    // ── 進化觸發 ──
    if (isEvolve && isEvolveAb) {
      // v2.321：移除牌庫/棄牌區內容檢查，只保留公開資訊 gate
      // 龐克練肌：牌庫搜尋 → 不檢查牌庫是否有惡能量（v2.321 修正）
      // 精神抽出：查看牌庫上方 → 不檢查牌庫是否為空（v2.321 修正）
      if (ab.name === '搜尋寶石') {
        // 場上有太晶寶可夢是公開可見的條件
        const field = [...(state.players[aIdx].active ? [state.players[aIdx].active] : []), ...state.players[aIdx].bench];
        const hasTera = field.some(c => pool.get(c!.cardId)?.tags?.includes('太晶'));
        if (!hasTera) continue;
        // 不檢查牌庫是否為空（v2.321 修正）
      }
      if (ab.name === '合金建造') {
        // 棄牌區是公開資訊 → 保留此檢查
        const hasMetalEInDiscard = state.players[aIdx].discard.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc?.subtype === 'Basic'
            && (cc.pokemonType === 'Metal' || /【鋼】/.test(cc.name));
        });
        if (!hasMetalEInDiscard) continue;
        // 場上鋼寶可夢是公開資訊 → 保留此檢查
        const field = [...(state.players[aIdx].active ? [state.players[aIdx].active] : []), ...state.players[aIdx].bench];
        const hasMetalPoke = field.some(c => fieldPokemonHasType(state, aIdx, c, pool, 'Metal'));   // ⭐v6.702
        if (!hasMetalPoke) continue;
      }
      // v5.588 增長繭（甲殼繭）：備戰已滿無法放置 → 不提示（牌庫是否有目標屬隱藏資訊，不查）
      if (ab.name === '增長繭' && state.players[aIdx].bench.length >= getOwnBenchLimit(state, aIdx, pool)) continue;
      // ⭐v6.494 站長裁定 4：臨場之錘（對手戰鬥位沒有能量）／使壞之尾（對手手牌 0 張）⇒ 不詢問
      if (coinAbilityHeadsHasTarget(state, aIdx, inst, ab.name, pool) === false) continue;
      return askUsePlayAbility(state, aIdx, pool, inst, ab.name, key);
    }
  }
  return state;
}

// ══════════════════════════════════════════════════════════════════════════════
// 被動特性鉤子（OPP_ENERGY_ATTACH_PASSIVE）
// 觸發時機：engine.ts ATTACH_ENERGY handler，對手能量附著完成後
// ══════════════════════════════════════════════════════════════════════════════

// 耿鬼ex SV5K 047/071｜侵蝕詛咒
// 卡面效果：「只要這隻寶可夢在場上，每次對手從手牌將能量卡附於寶可夢身上時，
//            在那隻寶可夢身上放置2個傷害指示物。」
OPP_ENERGY_ATTACH_PASSIVE.set('侵蝕詛咒', (state, gIdx, _oppIdx, targetIid, pool) => {
  // gIdx = 侵蝕詛咒 擁有者；附能的那隻寶可夢在「對手(attacker = 1-gIdx = _oppIdx)」場上。
  // v5.536 收斂＋修 bug：原實作誤用 player = state.players[gIdx]（擁有者自己場上）去找 targetIid，
  //   但 targetIid 在【對手】場上 → 永遠找不到 → return state（沒放指示物，玩家回報）。
  //   改走中央 dealAttackDamageToTarget（放 2 個傷害指示物 = 20，flat）：
  //   actorIdx=gIdx → 內部 dIdx=1-gIdx=對手，依 targetIid 在對手場上正確命中；
  //   一次處理免疫(化隱/太晶備戰/對戰圓形/光之翼)＋昏厥＋自動拿獎(原實作都漏)。
  // ⭐⭐⭐v6366 站長裁定 六-3：侵蝕詛咒是【特性】的效果（卡面 label「特性」），v5.536 卻沿用
  //   kind:'attack-effect'（＝**招式**效果）⇒ 被一整排只寫「招式」的免疫誤擋（球形盾牌／藏隱／
  //   深度下潛／抵抗之幕／薄霧能量／皇帝之勢／背蓋化石／躲藏類旗標…），又躲過只擋「特性」的
  //   【光之翼】。改用**既有**的 'ability-effect'（DamageKind 早就有這個值，必殺手裡劍／咒詛炸彈／
  //   揚沙 等 20 餘個特性呼叫端都用它）——不是新增第三種 kind。
  //   ⚠ 數字那一維**不動**：dealAttackDamageToTarget 內的弱點／抵抗力／防守方減傷／防 KO 全部
  //     gate 在 `kind === 'attack-damage'`，'attack-effect' 與 'ability-effect' 一律 flat。
  //     卡面「放置2個傷害指示物」＝ 20 點 flat，實測不變（v6.366 守衛 §D 釘住行為端數字）。
  // ⭐v6.549：招式進行中（吃飽先／漸強波…從手牌附能）放到 HP 0 ⇒ 招式結束後才判昏厥（官方 L2198）
  return dealAttackDamageToTarget(state, gIdx, targetIid, 20, pool, { kind: 'ability-effect', label: '侵蝕詛咒', deferKoDuringAttack: true });
});

// ══════════════════════════════════════════════════════════════════════════════
// 主動特性（regA）
// ══════════════════════════════════════════════════════════════════════════════

// 幸福蛋ex SV6 085/101｜幸福切換
// 卡面效果：「在自己的回合時可使用1次。選擇1個自己的場上寶可夢身上附加的基本能量，
//            改附於自己的其他寶可夢身上。」
// 實作：複用現有 energy-switch 機制（energy-switch-src → energy-switch-pick-energy → energy-switch-dst）
regA('幸福蛋ex', 0, (st, idx, pool) => {
  const p = st.players[idx];
  // 找有基本能量的自己寶可夢（排除沒有能量的）
  const sources = [...(p.active ? [p.active] : []), ...p.bench].filter(poke =>
    poke.energyAttached.some(e => {
      const card = pool.get(e.cardId);
      return card?.supertype === 'Energy' && card.subtype === 'Basic';
    })
  );
  if (sources.length === 0) {
    return rejectAbilityUse(st, '幸福切換：沒有寶可夢身上有基本能量', idx);
  }
  return withPending(st, {
    type: 'heal-target',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'happy-switch-src',
    params: {
      validIids: sources.map(c => c.iid),
      titleOverride: '幸福切換：選擇要移出基本能量的寶可夢',
    },
  });
});
regR('happy-switch-src', (st, idx, iids, _params, pool) => {
  // 複用 energy-switch-src 邏輯（只是 effectKey 不同）
  const srcIid = iids[0];
  if (!srcIid) return st;
  const p = st.players[idx];
  const srcPoke = p.active?.iid === srcIid ? p.active : p.bench.find(c => c.iid === srcIid);
  if (!srcPoke) return st;
  const basicEnergies = srcPoke.energyAttached.filter(e => {
    const card = pool.get(e.cardId);
    return card?.supertype === 'Energy' && card.subtype === 'Basic';
  });
  if (basicEnergies.length === 0) return st;
  const srcName = pool.get(srcPoke.cardId)?.name ?? '?';
  if (basicEnergies.length > 1) {
    return withPending(st, {
      type: 'modal-choice',
      actorIdx: idx, sourcePlayerIdx: idx,
      minCount: 1, maxCount: 1,
      effectKey: 'happy-switch-pick',
      params: {
        label: '幸福切換',
        srcIid,
        energyIids: basicEnergies.map(e => e.iid),
        options: basicEnergies.map((e, i) => ({
          id: `${i}`,
          text: `${i + 1}. ${pool.get(e.cardId)?.name ?? '?'}`,
        })),
      },
    });
  }
  // 1 張 fast path
  return resolveEnergySwitchAfterPick(st, idx, srcIid, basicEnergies[0], pool);
});
regR('happy-switch-pick', (st, idx, iids, params, pool) => {
  const choiceIdx = parseInt(iids[0] ?? '0', 10);
  const energyIids = (params?.energyIids as string[] | undefined) ?? [];
  const srcIid = (params?.srcIid as string | undefined) ?? '';
  const energyIid = energyIids[choiceIdx];
  if (!srcIid || !energyIid) return st;
  const p = st.players[idx];
  const srcPoke = p.active?.iid === srcIid ? p.active : p.bench.find(c => c.iid === srcIid);
  if (!srcPoke) return st;
  const energyInst = srcPoke.energyAttached.find(e => e.iid === energyIid);
  if (!energyInst) return st;
  return resolveEnergySwitchAfterPick(st, idx, srcIid, energyInst, pool);
});

// ══════════════════════════════════════════════════════════════════════════════
// 招式後處理（regPost）
// ══════════════════════════════════════════════════════════════════════════════

// 倫琴貓ex SV6 041/101｜突刺目光
// 費用：[無][無] / 傷害：120
// 效果：「查看對手的手牌，從其中選擇1張卡，將其丟棄。」
regPre('倫琴貓ex|突刺目光', (state, _aIdx, _pool) => ({ state, damage: 120 }));
regPost('倫琴貓ex|突刺目光', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const oppHand = state.players[dIdx].hand;
  if (oppHand.length === 0) {
    return addLog(state, '突刺目光：對手手牌為空', aIdx);
  }
  // 先讓雙方都看到對手手牌內容（公開 log）
  const handNames = oppHand.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
  // v5.877：揭示對手手牌改 addPrivateLog(僅 actor 看卡名,觀戰者只見張數;隨後公開丟棄 log 會顯示丟了哪張)
  let s = addPrivateLog(state,
    `突刺目光：查看對手手牌（${oppHand.length} 張）— ${handNames}`,
    `突刺目光：查看對手手牌（${oppHand.length} 張）`,
    aIdx);
  // 讓攻擊方玩家選擇要丟棄的卡
  return withPending(s, {
    type: 'modal-choice',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'electro-shot-discard',
    params: {
      label: '突刺目光：選擇要丟棄的卡',
      options: oppHand.map((c, i) => ({
        id: c.iid,
        text: `${i + 1}. ${pool.get(c.cardId)?.name ?? '?'}`,
      })),
    },
  });
});
regR('electro-shot-discard', (st, idx, iids, params, pool) => {
  // idx = 攻擊方玩家
  const dIdx = (1 - idx) as 0 | 1;
  const selectedIid = iids[0];
  if (!selectedIid) return st;
  const oppPlayer = st.players[dIdx];
  const cardInst = oppPlayer.hand.find(c => c.iid === selectedIid);
  if (!cardInst) return st;
  const cardName = pool.get(cardInst.cardId)?.name ?? '?';
  const players = [...st.players] as [PlayerState, PlayerState];
  players[dIdx] = {
    ...oppPlayer,
    hand: oppPlayer.hand.filter(c => c.iid !== selectedIid),
    discard: [...oppPlayer.discard, cardInst],
  };
  return addLog({ ...st, players }, `突刺目光：將對手 ${cardName} 丟棄`, idx);
});

// 耿鬼ex SV5K 047/071｜戲法舞步
// 費用：[惡][惡] / 傷害：160
// 效果：「若希望，選擇1個對手的戰鬥寶可夢身上附加的能量，改附於對手的備戰寶可夢身上。」
regPre('耿鬼ex|戲法舞步', (state, _aIdx, _pool) => ({ state, damage: 160 }));
// v5.717 戲法舞步中央 helper（耿鬼ex/超能妙喵共用）：「若希望，選擇1個對手戰鬥寶可夢的能量，改附對手備戰」。
//   原耿鬼ex 用 trick-step-energy(stage1 先從 active 移除能量)+trick-step-dst(stage2 從已移除的 active
//   find energyInst→undefined→return st) → 能量從戰鬥場消失、沒附到備戰(玩家回報)。
//   超能妙喵原自動取末張+隨機備戰(違反卡面「選擇1個」)。收斂：選能量用 active-energy-discard picker
//   (符合通則 reference-nplot-energy-pick)，pick 階段「不移除」、attach 階段從仍持有的 active 一步移除+附加。
// v5.769：戲法舞步/反轉之風 — 對手戰鬥位被本招式傷害 KO 後，欲搬移的能量已在棄牌區(snapshot)。
//   共用述詞：從對手 active 或棄牌區取出指定能量(回傳更新後 player + 該能量)，讓 pick/attach/回手 resolver source-agnostic。
export function trickStepPost(): AttackPostFn {
  return (state, aIdx, pool, action) => {
    // 若希望 binary-yes-no guard（ATTACK_PRE_DISCARD_CHOICE）
    const chosen = action?.discardedEnergyIids;
    const choseYes = chosen === undefined ? true : chosen.length >= 1;
    if (!choseYes) return addLog(state, '戲法舞步：選擇「否」 — 不改附對手能量', aIdx);
    // v5.555 免疫 gate：硬岩【鬥】/薄霧/純樸/化隱… 免疫對手招式效果 → 不可搬能量
    const _imm = isOppActiveImmuneToAttackEffect(state, aIdx, pool);
    if (_imm.blocked) return addLog(state, `戲法舞步：${_imm.reason}（對手戰鬥寶可夢不受招式效果影響）`, aIdx);
    const dIdx = (1 - aIdx) as 0 | 1;
    const opp = state.players[dIdx];
    // v5.769：對手戰鬥位被本招式 160 傷害 KO（active=null）→ 官方順序「招式效果先於昏厥結算」，
    //   仍可把 KO 前戰鬥位的能量（此刻在棄牌區，由 _koDefenderEnergySnapshot 記錄 iid）改附對手備戰。
    if (!opp.active) {
      const koEnergyIids = getKODefenderEnergyInDiscard(state, dIdx).map(e => e.iid);
      if (koEnergyIids.length === 0) return addLog(state, '戲法舞步：對手戰鬥寶可夢沒有可改附的能量', aIdx);
      if (opp.bench.length === 0) return addLog(state, '戲法舞步：對手備戰區沒有寶可夢，無法移動能量', aIdx);
      return withPending(addLog(state, '戲法舞步：對手戰鬥寶可夢已昏厥 — 可從棄牌區改附其能量到對手備戰', aIdx), {
        type: 'active-energy-discard',
        actorIdx: aIdx, sourcePlayerIdx: dIdx,
        minCount: 1, maxCount: 1,
        effectKey: 'trick-step-pick',
        params: {
          fromDiscard: true,
          validIids: koEnergyIids,
          titleOverride: '戲法舞步：選擇要改附的能量（對手已昏厥的戰鬥寶可夢）',
        },
      });
    }
    if (!opp.active || opp.active.energyAttached.length === 0) {
      return addLog(state, '戲法舞步：對手戰鬥寶可夢沒有附能量', aIdx);
    }
    if (opp.bench.length === 0) {
      return addLog(state, '戲法舞步：對手備戰區沒有寶可夢，無法移動能量', aIdx);
    }
    // 選對手戰鬥能量（active-energy-discard picker；validIids 限對手 active 能量）
    return withPending(state, {
      type: 'active-energy-discard',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'trick-step-pick',
      params: {
        scope: 'all-opp',
        // ⚠ 不可傳 targetIid：前端 all-opp 分支會 `if (pk.iid === targetIid) continue` 跳過該寶可夢能量。
        //   戲法舞步要選的正是對手戰鬥位(active)能量，若把 active 設 targetIid → 能量全被跳過→選不到(v5.718)。
        validIids: opp.active.energyAttached.map(e => e.iid),
        titleOverride: '戲法舞步：選擇要移動的對手戰鬥能量',
      },
    });
  };
}
regPost('耿鬼ex|戲法舞步', trickStepPost());
regR('trick-step-pick', (st, idx, iids, _params, pool) => {
  // v5.717 修復：pick 階段「不移除」能量（原 trick-step-energy 先移除 → attach 階段找不到 → 能量消失）。
  //   只確認能量仍在對手 active 上，開 bench-choose 選對手備戰目標；實際移動延到 attach 一步完成。
  const energyIid = iids[0];
  if (!energyIid) return st;
  const dIdx = (1 - idx) as 0 | 1;
  const opp = st.players[dIdx];
  // v5.769：能量可能在對手 active（未KO）或棄牌區（已被本招式KO）。
  const energyInst = opp.active?.energyAttached.find(e => e.iid === energyIid)
    ?? opp.discard.find(e => e.iid === energyIid);
  if (!energyInst) return st;
  if (opp.bench.length === 0) return st;
  const oppActiveName = opp.active ? (pool.get(opp.active.cardId)?.name ?? '?') : '已昏厥的戰鬥寶可夢';
  const eName = pool.get(energyInst.cardId)?.name ?? '?';
  return withPending(
    addLog(st, `戲法舞步：選擇 ${oppActiveName} 的 ${eName} 要移至的對手備戰寶可夢`, idx),
    {
      type: 'bench-choose',
      actorIdx: idx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'trick-step-attach',
      params: {
        validIids: opp.bench.map(c => c.iid),
        titleOverride: '戲法舞步：選擇能量要移至的備戰寶可夢',
        energyIid,
      },
    },
  );
});
regR('trick-step-attach', (st, idx, iids, params, pool) => {
  // v5.717：energyInst 從「仍持有能量的對手 active」取得（pick 階段未移除）→ 一步：從 active 移除 + 附到備戰。
  const benchTargetIid = iids[0];
  const energyIid = (params?.energyIid as string | undefined) ?? '';
  if (!benchTargetIid || !energyIid) return st;
  const dIdx = (1 - idx) as 0 | 1;
  // v5.769：能量可能在對手 active（未KO）或棄牌區（已被本招式KO）→ source-agnostic pluck。
  const { player: oppPlucked, energy: energyInst } = pluckOppEnergyActiveOrDiscard(st.players[dIdx], energyIid);
  if (!energyInst) return st;
  const benchTarget = oppPlucked.bench.find(c => c.iid === benchTargetIid);
  if (!benchTarget) return st;
  const eName = pool.get(energyInst.cardId)?.name ?? '?';
  const targetName = pool.get(benchTarget.cardId)?.name ?? '?';
  const newBench = oppPlucked.bench.map(c =>
    c.iid === benchTargetIid
      ? { ...c, energyAttached: [...c.energyAttached, energyInst] }
      : c,
  );
  const players = [...st.players] as [PlayerState, PlayerState];
  players[dIdx] = { ...oppPlucked, bench: newBench };
  return addLog({ ...st, players },
    `戲法舞步：${eName} 移至 ${targetName} 的備戰`, idx);
});

// 來悲粗茶ex SV5a 009/066｜熬返
// 費用：[無] / 無直接傷害
// 效果：「在給對手看過自己的棄牌區的所有『基本【草】能量』卡後，
//        將與其張數×2個的相同數量的傷害指示物，放置於對手的1隻寶可夢身上。
//        然後，將給對手看過的能量卡放回牌庫並重洗。」
regPost('來悲粗茶ex|熬返', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  // 找出棄牌區所有基本草能量
  const grassEnergies = p.discard.filter(e => {
    const card = pool.get(e.cardId);
    if (!card) return false;
    if (card.supertype !== 'Energy' || card.subtype !== 'Basic') return false;
    // 草屬性：pokemonType === 'Grass' 或 name 含【草】
    return card.pokemonType === 'Grass' || /【草】/.test(card.name);
  });
  if (grassEnergies.length === 0) {
    return addLog(state, '熬返：棄牌區沒有基本草能量', aIdx);
  }
  const names = grassEnergies.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
  // 先記公開 log（雙方都看到有草能量，但不揭露準確張數細節）
  let s = addLog(state, `熬返：展示棄牌區草能量（${grassEnergies.length} 張）— ${names}`, aIdx);
  // 讓對手確認（給對手看過）— 這裡用 addPrivateLog 讓對手也看到
  const dIdx = (1 - aIdx) as 0 | 1;
  s = addPrivateLog(s, `對手來悲粗茶ex的熬返展示了：${names}`, `熬返：展示${grassEnergies.length}張基本草能量`, dIdx);
  // 讓攻擊方選擇對手哪隻寶可夢
  return withPending(s, {
    type: 'opp-poke-choose',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'brew-back-target',
    params: {
      includeActive: true,
      grassCount: grassEnergies.length,
      grassEnergyIids: grassEnergies.map(e => e.iid),
    },
  });
});
regR('brew-back-target', (st, idx, iids, params, pool) => {
  const dIdx = (1 - idx) as 0 | 1;
  const targetIid = iids[0];
  const grassCount = (params?.grassCount as number) ?? 0;
  const grassEnergyIids = (params?.grassEnergyIids as string[] | undefined) ?? [];
  if (!targetIid || grassCount === 0) return st;
  const dmg = grassCount * 20; // 每張草能量 = 2 個傷害指示物 = 20 傷害
  // v5.961 放指示物走中央 dealAttackDamageToTarget(kind='attack-effect'):補完整免疫(化隱/對戰圓形)+
  //   KO 結算(koPrizesAdjusted/prevent-KO/TOOL_ON_KO)+ 標記效果KO(_faintByEffect→復仇家族 bucket 不誤觸發)。
  let s = dealAttackDamageToTarget(st, idx, targetIid, dmg, pool, { kind: 'attack-effect', label: '熬返' });
  // 然後:將給對手看過的草能量從棄牌區移回牌庫並重洗(卡面「然後」;不論是否 KO)
  const p = s.players[idx];
  const toReturn = p.discard.filter(e => grassEnergyIids.includes(e.iid));
  const remainingDiscard = p.discard.filter(e => !grassEnergyIids.includes(e.iid));
  const newDeck = shuffle([...p.deck, ...toReturn]);
  s = updatePlayer(s, idx, pp => ({ ...pp, discard: remainingDiscard, deck: newDeck }));
  s = addLog(s, `熬返：${grassCount} 張草能量回牌庫並重洗`, idx);
  return addPrivateLog(s, `你的來悲粗茶熬返將 ${toReturn.map(e => pool.get(e.cardId)?.name ?? '?').join('、')} 回牌庫`, '', dIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// J 標 Batch A1 — M3 簡單招式效果（來源：static/cards/M3.json）
// ══════════════════════════════════════════════════════════════════════════════

// 圓絲蛛｜緊纏之絲：10；在下個對手的回合，受到這個招式的寶可夢無法撤退。
regPost('圓絲蛛|緊纏之絲', defCantRetreatNextPost());

// 阿利多斯｜毒陣：50；中毒 + 下個對手回合無法撤退。
regPost('阿利多斯|毒陣', (state, aIdx, pool) => {
  const s1 = statusPost('poisoned')(state, aIdx, pool);
  return defCantRetreatNextPost()(s1, aIdx, pool);
});

// 君主蛇｜皇家指令：自己的場上寶可夢數量 × 20。
regPre('君主蛇|皇家指令', ownFieldCountMultiplyPre(20, '皇家指令'));   // ⭐v6.388 收斂

// 彩粉蝶｜穿堂風：60；若場上有競技場卡，+60。
regPre('彩粉蝶|穿堂風', (state, aIdx, _pool) => {
  const bonus = state.activeStadium ? 60 : 0;
  const s = bonus > 0 ? addLog(state, '穿堂風：場上有競技場卡 → +60 傷害', aIdx) : state;
  return { state: s, damage: 60 + bonus };
});

// 爆焰龜獸｜高溫吐息：80；擲1次硬幣若為正面，+80。
regPre('爆焰龜獸|高溫吐息', coinPlusPre(80, 80, '高溫吐息'));

// 小貓怪｜雙重抓：擲2次硬幣，正面數 × 10。
regPre('小貓怪|雙重抓', coinHeadsMultiplyPre(2, 10, '雙重抓'));

// 妙喵｜小憩：將這隻寶可夢恢復 20 HP。
regPost('妙喵|小憩', selfHealPost(20, '小憩'));

// 芳香精｜吸取之吻：50；將這隻寶可夢恢復 30 HP。
regPost('芳香精|吸取之吻', selfHealPost(30, '吸取之吻'));

// ══════════════════════════════════════════════════════════════════════════════
// J 標 Batch A2 — M3 變動傷害簡單招式（來源：static/cards/M3.json）
// ══════════════════════════════════════════════════════════════════════════════

function attachedEnergyNameIncludes(inst: CardInstance | null | undefined, pool: Map<string, Card>, typeLabel: string): number {
  if (!inst) return 0;
  let count = 0;
  for (const e of inst.energyAttached) {
    const ec = pool.get(e.cardId);
    if (ec?.name?.includes(`【${typeLabel}】`)) count++;
  }
  return count;
}

// 波爾凱尼恩｜強力蒸汽：擲與身上【水】能量數相同次數硬幣，正面數 × 90。
regPre('波爾凱尼恩|強力蒸汽', (state, aIdx, pool) => {
  // v5.688：改用中央 countEnergyTypeHostAware — 「擲與【水】能量數相同次數」應認列古舊/稜鏡等視為水的特殊能量。
  const _act = state.players[aIdx].active;
  const waterCount = _act ? countEnergyTypeHostAware(_act, 'Water', pool, { state, ownerIdx: aIdx }) : 0;
  const r = flipCoinsWithLog(state, waterCount, '強力蒸汽', aIdx);
  const damage = r.heads * 90;
  return { state: addLog(r.state, `強力蒸汽：${r.heads}/${waterCount} 次正面 → ${damage} 傷害`, aIdx), damage };
});

// 倫琴貓｜猛力進攻：自己已獲得獎賞卡張數 × 70。
// ⭐v6.349 收斂：與 呆火鱷ex｜心情好火焰 / 超級大嘴娃ex｜貪心 卡面逐字同措辭 ⇒ 共用中央
//   prizesTakenMultiplyPre。v6.342 當時因為「它額外回 breakdown、形狀不同」把它留在原處，
//   本版把 breakdown 做成中央 helper 的選項（MultiplyPreOpts），判準就只剩一份。
// ⚠ log: false ＝ 收斂前後**對戰紀錄逐字不變**（原 inline 版不寫 log，只回 breakdown）。
regPre('倫琴貓|猛力進攻', prizesTakenMultiplyPre(70, '猛力進攻', {
  breakdownLabel: (n) => `已取獎賞 ${n}×70`, log: false,
}));

// 寶寶暴龍｜勃然大怒：自身傷害指示物數量 × 20。
// ⭐v6.349 收斂：指示物數改問中央述詞（selfCountersMultiplyPre 內部的 selfActiveCounters），
//   原本在這裡自己寫 Math.floor(damage / 10) 是同一個判準的第二份。
// ⚠ 傷害數字與對戰紀錄皆不變（log: false；base=0、per=20 與原式等價）。
regPre('寶寶暴龍|勃然大怒', selfCountersMultiplyPre(0, 20, '勃然大怒', {
  breakdownLabel: (n) => `自身指示物 ${n}×20`, log: false,
}));

// 摔角鷹人｜復仇踢：若自己的備戰寶可夢身上有傷害指示物，+60。
regPre('摔角鷹人|復仇踢', (state, aIdx, _pool) => {
  const hasDamagedBench = state.players[aIdx].bench.some(c => c.damage > 0);
  return { state, damage: 30 + (hasDamagedBench ? 60 : 0) };
});

// 耿鬼｜意志劫持：10 + 對手備戰寶可夢數量 × 30。
regPre('耿鬼|意志劫持', (state, aIdx, _pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  return { state, damage: 10 + state.players[dIdx].bench.length * 30 };
});

// 古劍豹｜上升利刃：若對手戰鬥寶可夢為 ex，+80。
regPre('古劍豹|上升利刃', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defCard = state.players[dIdx].active ? pool.get(state.players[dIdx].active!.cardId) : undefined;
  return { state, damage: 80 + (isPokemonExCard(defCard) ? 80 : 0) };   // ⭐v6.404 卡面「寶可夢【ex】」
});

// ══════════════════════════════════════════════════════════════════════════════
// J 標 Batch A3 — M4/MC 簡單招式效果（來源：static/cards/M4.json、MC.json）
// ══════════════════════════════════════════════════════════════════════════════

// 雷丘｜快速攻擊：20；擲1次硬幣若正面，+50。
regPre('雷丘|快速攻擊', coinPlusPre(20, 50, '快速攻擊'));

// 密勒頓ex｜強子電光：120；若對手戰鬥寶可夢為 ex，+120。
regPre('密勒頓ex|強子電光', (state, aIdx, pool) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const defCard = state.players[dIdx].active ? pool.get(state.players[dIdx].active!.cardId) : undefined;
  return { state, damage: 120 + (isPokemonExCard(defCard) ? 120 : 0) };   // ⭐v6.404 卡面「寶可夢【ex】」
});

// 布里卡隆｜圍困：160；下個對手回合，受到招式的寶可夢無法撤退。
regPost('布里卡隆|圍困', defCantRetreatNextPost());

// 超級火炎獅ex｜大爆炸之火：290 - 自身傷害指示物數量×10。
// v3.03：breakdown 顯示「290(基礎) - 自身指示物 N×10」（如有自殘）
regPre('超級火炎獅ex|大爆炸之火', (state, aIdx, _pool) => {
  const counters = damageCounterCount(state.players[aIdx].active);
  const damage = Math.max(0, 290 - counters * 10);
  if (counters > 0) {
    // 自損部分用負值 + 加法表達（注意：此處先在 breakdown 裡轉成「基礎」單一項已減過，
    // 因 FormulaTerm 限定 base 為 = 號；採用簡化形式 — 顯示一個 base = damage、label
    // 描述如「290 - 指示物 N×10」即可，避免大改 schema 引入 - sign breakdown）。
    return {
      state,
      damage,
      breakdown: [{ value: damage, label: `290 - 自身指示物 ${counters}×10` }],
    };
  }
  return { state, damage };
});

// 天秤偶｜連續旋轉：擲硬幣直到反面，正面數×30。
regPre('天秤偶|連續旋轉', coinUntilTailsMultiplyPre(30, 0, '連續旋轉'));

// 堅果啞鈴｜特殊鞭打：70；若自身附有特殊能量，+70。
// v3.03：breakdown 拆「70(基礎) + 70(特殊能量)」
regPre('堅果啞鈴|特殊鞭打', (state, aIdx, pool) => {
  const active = state.players[aIdx].active;
  const hasSpecial = !!active?.energyAttached.some(e => pool.get(e.cardId)?.subtype === 'Special');
  if (hasSpecial) {
    return {
      state,
      damage: 140,
      breakdown: [
        { value: 70, label: '基礎' },
        { value: 70, label: '特殊能量' },
      ],
    };
  }
  return { state, damage: 70 };
});

// v2.9991 hotfix: 此檔案需在 PASSIVE_ATTACK_BONUS Map 宣告之後 import
//   原本放在頂端 (L362) 會因 ESM 模組載入順序在 Map.set() 時拋 TypeError
//   (PASSIVE_ATTACK_BONUS = undefined)。移到末尾確保 Map 已初始化。
// v2.9992 hotfix: 從 v2999_g3_wave1 拿 register 函式（不再依賴 module top-level .set()）
import { registerV2999G3W1Passives } from './effects/cards/v2999_g3_wave1';
// 在 effects.ts 自己 body 末端呼叫，確保 PASSIVE_ATTACK_BONUS 已初始化
registerV2999G3W1Passives();

// v3.0 Group 3 Wave 2 — 10 張對手互動 / 特殊機制 passive 特性
// 同 v2.9992 lazy register pattern：register 函式內目前無 .set() 需要做，
//   但保留模板以利未來擴充；幾個 helper 由 engine.ts 直接 import 使用。
// hasBugAegislashShield 已在頂部 import 給 resolveBenchGuard 用。
import { registerV3000G3W2Passives } from './effects/cards/v3000_g3_wave2';
registerV3000G3W2Passives();

// v3.01 Group 3 Wave 3 — 14 張最複雜 passive（多需新 hook）
// 同 lazy register pattern：本波無對 effects.ts 內 Map 的 .set() 需要做，
//   但保留模板以利未來擴充。helpers 全部由 engine.ts 直接 import 使用。
// 對手不能使出 X / 對手特性消除 / 寶可夢檢查指示物 / 撤退觸發 / 進化觸發 等 hook 全部 inline 在 engine.ts。
import { registerV3001G3W3Passives, isAbilityHolderEffective, isInitializeNullified, hasEffectiveKageHide, hasAnyEffectiveAbility } from './effects/cards/v3001_g3_wave3';
registerV3001G3W3Passives();

// v3.05 Deferred Wave A — 5 張需新 hook 特性卡（Phase 1 兩張本波實裝）
//   - 海豚俠｜全能變身 + 鋼炮臂蝦｜返回重載 走新 hook ON_RETREAT_TO_BENCH（撤退路徑）
//   - 超能妙喵｜誘導之尾、火神蛾｜熱浪鱗粉、齒輪怪｜緊急迴轉 仍 deferred（待手牌觸發 hook 補）
import { registerV3050DeferredWaveA } from './effects/cards/v3050_deferred_wave_a';
registerV3050DeferredWaveA();

// v3.06 Deferred Wave B — 5 張免疫類 passive 特性
//   - 藏隱 / 深度下潛：在 resolveBenchGuard / hitBenchAll inline 處理（self-ability gate）
//   - 緊張感 / 融合為雪：對手 trainer resolver 內呼叫 isImmuneToOppTrainer 過濾候選
//   - 全能硬殼：PASSIVE_IMMUNITY entry + ATTACK_EFFECT_IMMUNITY entry（special-case）
import { registerV3060DeferredWaveBPassives } from './effects/cards/v3060_deferred_wave_b';
registerV3060DeferredWaveBPassives();

// v3.07 Deferred Wave D — 3 張需要手牌 UI 元件層 hook 的特性
//   - 超能妙喵｜誘導之尾、火神蛾｜熱浪鱗粉 走 ON_DISCARD_FROM_HAND（玩家手牌主動丟卡觸發）
//   - 齒輪怪｜緊急迴轉 走 ON_HAND_ACTIVATE（手牌寶可夢自身觸發放上備戰）
// effect fn 由前文 import 後直接寫入 Map literal；register 函式留空（無 .set() 需要 lazy）。
import { registerV3070DeferredWaveD } from './effects/cards/v3070_deferred_wave_d';
registerV3070DeferredWaveD();

// v3.08 Deferred Wave C — Group 3 剩餘 4 張最複雜 deferred passive
//   - 超甲狂犀｜廣域堡壘：擴展 isImmuneToOppTrainer 路徑（新 helper isImmuneToOppSupporter 含廣域堡壘）
//     已在 supporters_gust.ts / v168_supporters.ts 的 老大的指令 系列 改用新 helper
//   - 美納斯｜平穩境地：oppHasMenasureCalmGround helper，已在 effects.ts (returnOppActiveEnergyPost)
//     / items_misc.ts (悠哉尾草棒) / v2354 (退化光線) / v2760 (奧密之眼) / v2996 (原始之翼/微風吹拂) inline gate
//   - 古空棘魚｜潛入記憶：engine.ts getEffectiveAttacks 擴展加 evolvedFromStack 招式
//   - [v3.20 IMPLEMENTED] 洛托姆ex｜多重轉接：CardInstance.extraTools array 重構（已實裝）
// register 函式為空 body，僅維持 wave 模板一致；所有 hook 都是 helper 直接 import 使用，無 Map .set()。
import { registerV3080DeferredWaveC } from './effects/cards/v3080_deferred_wave_c';
registerV3080DeferredWaveC();

// v3.21 奧爾迪加 (Supporter, G) + 化石卡完整補漏
//   - 奧爾迪加：借 hand-choose + modal-choice 兩階段 pendingSelection，透過 actorIdx
//     切換達成「對手 yes/no」機制（UI 已原生支援）
//   - 化石補漏在本 effects.ts inline 改完（resolveBenchGuard 羽毛 / canApplyAttackEffectToTarget 背蓋）
//   - 鰭之化石整合進 v3080_deferred_wave_c.ts 的 isImmuneToOppSupporter（單獨 patch）
import { registerV3210Ordiga } from './effects/cards/v3210_ordiga';
import { applyHandAttachReactions as _handAttachReactions } from './effects/cards/v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口
registerV3210Ordiga();

// ============================================================================
// v5.063 — 「若希望」binary-yes-no prompt 集中註冊（32 個招式）
// ============================================================================

ATTACK_PRE_DISCARD_CHOICE.set('狐大盜|貪慾狩獵', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 40, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('夢妖魔ex|六之魔法', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 150, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('竹蘭的烈咬陸鯊ex|螺旋俯衝', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('代歐奇希斯|精神高速', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 30, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 5 張為止？',
  choiceYesLabel: '是（抽到 5）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('霓虹魚|報恩', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 20, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('幸福蛋ex|報恩', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 180, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('差不多娃娃|報恩', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 30, damagePerEnergy: 0,
  choicePrompt: '是否從牌庫抽卡直到自己的手牌滿 6 張為止？',
  choiceYesLabel: '是（抽到 6）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('摩托蜥ex|鋯石之路', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否從自己的牌庫抽出 5 張卡？',
  choiceYesLabel: '是（抽 5）',
  choiceNoLabel: '否（跳過抽牌）',
});

ATTACK_PRE_DISCARD_CHOICE.set('超級拉帝亞斯ex|狡兔三窟', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 40, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢與備戰寶可夢互換？',
  choiceYesLabel: '是（換到備戰）',
  choiceNoLabel: '否（留在戰鬥場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('古劍豹|狡兔三窟', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 20, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢與備戰寶可夢互換？',
  choiceYesLabel: '是（換到備戰）',
  choiceNoLabel: '否（留在戰鬥場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('沙漠蜻蜓ex|風暴返', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 130, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢與備戰寶可夢互換？',
  choiceYesLabel: '是（換到備戰）',
  choiceNoLabel: '否（留在戰鬥場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('音波龍ex|狡兔三窟', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 50, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢與備戰寶可夢互換？',
  choiceYesLabel: '是（換到備戰）',
  choiceNoLabel: '否（留在戰鬥場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('蓋歐卡ex|蜿蜒浪', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 80, damagePerEnergy: 0,
  choicePrompt: '是否將對手的戰鬥寶可夢與備戰寶可夢互換？（由對手選擇放置於戰鬥場的寶可夢）',
  choiceYesLabel: '是（強制換對手）',
  choiceNoLabel: '否（不換對手）',
});

ATTACK_PRE_DISCARD_CHOICE.set('毛辮羊|搗碎', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 30, damagePerEnergy: 0,
  choicePrompt: '是否將場上的競技場卡丟棄？',
  choiceYesLabel: '是（丟棄競技場）',
  choiceNoLabel: '否（保留競技場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('毛毛角羊|搗碎', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 70, damagePerEnergy: 0,
  choicePrompt: '是否將場上的競技場卡丟棄？',
  choiceYesLabel: '是（丟棄競技場）',
  choiceNoLabel: '否（保留競技場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('超能妙喵|戲法舞步', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 80, damagePerEnergy: 0,
  choicePrompt: '是否選擇 1 個對手戰鬥寶可夢身上附加的能量，改附於對手的備戰寶可夢身上？',
  choiceYesLabel: '是（改附對手能量）',
  choiceNoLabel: '否（不改附）',
});

ATTACK_PRE_DISCARD_CHOICE.set('耿鬼ex|戲法舞步', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 160, damagePerEnergy: 0,
  choicePrompt: '是否選擇 1 個對手戰鬥寶可夢身上附加的能量，改附於對手的備戰寶可夢身上？',
  choiceYesLabel: '是（改附對手能量）',
  choiceNoLabel: '否（不改附）',
});

ATTACK_PRE_DISCARD_CHOICE.set('火箭隊的閃電鳥|阻礙之翼', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 30, damagePerEnergy: 0,
  choicePrompt: '是否選擇 1 個對手戰鬥寶可夢身上附加的能量，改附於對手的備戰寶可夢身上？',
  choiceYesLabel: '是（改附對手能量）',
  choiceNoLabel: '否（不改附）',
});

ATTACK_PRE_DISCARD_CHOICE.set('高傲雉雞|反轉之風', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 70, damagePerEnergy: 0,
  choicePrompt: '是否選擇 2 個對手戰鬥寶可夢身上附加的能量，放回對手的手牌？',
  choiceYesLabel: '是（放回 2 顆能量）',
  choiceNoLabel: '否（不放回）',
});

ATTACK_PRE_DISCARD_CHOICE.set('帕底亞 肯泰羅|上搗角擊', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 30, damagePerEnergy: 0,
  choicePrompt: '是否選擇 2 個對手戰鬥場的【2階進化】寶可夢身上附加的能量，放回對手的手牌？',
  choiceYesLabel: '是（放回 2 顆能量）',
  choiceNoLabel: '否（不放回）',
});

ATTACK_PRE_DISCARD_CHOICE.set('章魚桶|水流清洗', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 20, damagePerEnergy: 0,
  choicePrompt: '是否選擇 1 個對手戰鬥寶可夢身上附加的能量，放回對手的手牌？',
  choiceYesLabel: '是（放回 1 顆能量）',
  choiceNoLabel: '否（不放回）',
});

ATTACK_PRE_DISCARD_CHOICE.set('呆呆王|付諸東流', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 70, damagePerEnergy: 0,
  choicePrompt: '是否選擇 2 個對手戰鬥寶可夢身上附加的能量，放回對手的手牌？',
  choiceYesLabel: '是（放回 2 顆能量）',
  choiceNoLabel: '否（不放回）',
});

ATTACK_PRE_DISCARD_CHOICE.set('詛咒娃娃|玩偶捕捉', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否從自己的牌庫選擇 1 張任意卡加入手牌？（然後重洗牌庫）',
  choiceYesLabel: '是（搜 1 張）',
  choiceNoLabel: '否（跳過搜尋）',
});

ATTACK_PRE_DISCARD_CHOICE.set('君主蛇ex|青草命令', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 150, damagePerEnergy: 0,
  choicePrompt: '是否從自己的牌庫任意選擇最多 3 張卡加入手牌？（並且重洗牌庫）',
  choiceYesLabel: '是（搜 ≤3 張）',
  choiceNoLabel: '否（跳過搜尋）',
});

ATTACK_PRE_DISCARD_CHOICE.set('甲賀忍蛙ex|忍之利刃', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 170, damagePerEnergy: 0,
  choicePrompt: '是否從自己的牌庫任意選擇 1 張卡加入手牌？（並且重洗牌庫）',
  choiceYesLabel: '是（搜 1 張）',
  choiceNoLabel: '否（跳過搜尋）',
});

ATTACK_PRE_DISCARD_CHOICE.set('貓頭夜鷹|鉤爪搜尋', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否從自己的牌庫任意選擇最多 2 張卡加入手牌？（並且重洗牌庫）',
  choiceYesLabel: '是（搜 ≤2 張）',
  choiceNoLabel: '否（跳過搜尋）',
});

ATTACK_PRE_DISCARD_CHOICE.set('信使鳥|幸福禮物', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否雙方各從手牌選擇最多 3 張基本能量卡附給自己的寶可夢？（對手先選）',
  choiceYesLabel: '是（執行禮物交換）',
  choiceNoLabel: '否（跳過）',
});

ATTACK_PRE_DISCARD_CHOICE.set('賽富豪|賽富迴旋', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 100, damagePerEnergy: 0,
  choicePrompt: '是否將這隻寶可夢與附加的卡全部放回自己的牌庫並重洗？',
  choiceYesLabel: '是（自身回牌庫）',
  choiceNoLabel: '否（留在戰鬥場）',
});

ATTACK_PRE_DISCARD_CHOICE.set('火箭隊的貓老大ex|高傲指令', {
  min: 0, max: null, scope: 'binary-yes-no',
  baseDamage: 0, damagePerEnergy: 0,
  choicePrompt: '是否選擇對手牌庫上方 10 張其中 1 個寶可夢持有的招式，作為這個招式使用？',
  choiceYesLabel: '是（複製招式）',
  choiceNoLabel: '否（跳過複製）',
});

// v5.464：櫻花魚|漸強波 改走 regPost hand-choose picker（見 v2610_i_wave11_misc4.ts），移除 binary-yes-no pre-choice。

// v5.868：魔牆人偶|相仿秀 移除 binary-yes-no pre-choice。卡面「查看對手的手牌」是無條件的
//   (一律揭示),「若希望，選擇1張支援者」由 regPost 開的 hand-choose picker(minCount=0)處理,
//   避免「先問是否查看」與「picker」雙重詢問。實作見 v2760_h_wave3_complex.ts。

// v5.681：好啦魷|惡作劇觸手 改用 modal-choice（先揭示對手牌庫頂再決定重洗），不再借殼 binary-yes-no。


// ══════════════════════════════════════════════════════════════════════════════
// v6.069 M6 批次7 中央 helper —— 同時把同措辭的既有卡收斂進來（見各 helper 註解）
// ══════════════════════════════════════════════════════════════════════════════

/**
 * 「從自己的牌庫選擇最多 N 張『某卡名』，放置於備戰區。並且重洗牌庫。」
 * 收斂自 燈火幽靈｜亮光增長（v5.389 備戰上限 trim ／ v5.496 0 候選仍開檢視重洗）。
 * ⚠ 卡面「最多 N 張」仍受備戰上限約束——撐爆備戰會誤觸「零之大空洞效果失去」清除。
 * ⚠ 候選 0 張也要開牌庫檢視 + 重洗（v5.963：不重洗＝看完整副牌庫可被利用）。
 */
export function recruitNamedToBenchPost(cardName: string, maxN: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (p.deck.length === 0) return addLog(state, `${label}：牌庫為空`, aIdx);
    const candidates = p.deck.filter(c => pool.get(c.cardId)?.name === cardName);
    if (candidates.length === 0) return openDeckViewReshuffle(state, aIdx, label);
    const limit = getOwnBenchLimit(state, aIdx, pool);
    const remainingSlots = Math.max(0, limit - p.bench.length);
    if (remainingSlots <= 0) {
      return updatePlayer(addLog(state, `${label}：備戰區已滿，僅重洗牌庫`, aIdx), aIdx, pp => ({
        ...pp, deck: shuffle([...pp.deck]),
      }));
    }
    const n = Math.min(maxN, candidates.length, remainingSlots);
    return withPending(addLog(state, `${label}：從牌庫選 ≤${n} 張「${cardName}」放備戰（可選 0 張）`, aIdx), {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: `Name:${cardName}`,
      minCount: 0, maxCount: n,
      effectKey: 'recruit-named-to-bench',
      params: { benchLimitAtPick: limit, cardName, label },
    });
  };
}
regR('recruit-named-to-bench', (state, aIdx, iids, params, pool) => {
  const label = (params?.label as string) ?? '放置備戰';
  const cardName = (params?.cardName as string) ?? '';
  if (iids.length === 0) {
    return updatePlayer(addLog(state, `${label}：玩家選 0 張，僅重洗牌庫`, aIdx), aIdx, p => ({
      ...p, deck: shuffle([...p.deck]),
    }));
  }
  // v5.389 safety trim：防 picker 漏 cap（撐爆備戰會誤觸大空洞清除）。
  // v6.009：resolver 一律自行 re-validate client 傳來的 iids（禁原封處理）。
  const p0 = state.players[aIdx];
  const validAll = p0.deck.filter(c => iids.includes(c.iid) && pool.get(c.cardId)?.name === cardName);
  const limitAtPick = (params?.benchLimitAtPick as number | undefined) ?? 5;
  const slotsAvail = Math.max(0, limitAtPick - p0.bench.length);
  const safeIids = new Set(validAll.slice(0, slotsAvail).map(c => c.iid));
  return updatePlayer(addLog(state, `${label}：放置 ${safeIids.size} 張「${cardName}」到備戰並重洗`, aIdx), aIdx, p => {
    const placed = p.deck.filter(c => safeIids.has(c.iid));
    const remaining = p.deck.filter(c => !safeIids.has(c.iid));
    return { ...p, deck: shuffle([...remaining]), bench: [...p.bench, ...placed.map(placedBenchInstance)] };
  });
});

/**
 * 「在給對手看過自己的棄牌區的所有『基本【X】能量』卡後，造成其張數×N 點傷害。
 *   然後，將給對手看過的能量卡放回牌庫並重洗。」
 * 收斂自 蓋歐卡｜逆流（原逐張手刻 + 直讀 pokemonType）。
 * ⚠ 卡面是「張數」不是「數量」→ **逐張**計數，不走 host-aware units。
 * ⚠ v6.008：現役基本能量 pokemonType 恒 null → 一律走中央 getBasicEnergyType（卡名推）。
 * ⚠ 棄牌區是公開資訊，「給對手看過」不需額外揭示 log（與搜牌庫加手牌不同）。
 */
export function registerDiscardBasicEnergyMultiply(
  key: string, energyType: EnergyType, per: number, label: string,
): void {
  const pickIids = (state: GameState, aIdx: 0 | 1, pool: Map<string, Card>): string[] =>
    state.players[aIdx].discard
      .filter(c => getBasicEnergyType(pool.get(c.cardId)) === energyType)
      .map(c => c.iid);
  regPre(key, (state, aIdx, pool) => {
    const n = pickIids(state, aIdx, pool).length;
    const dmg = n * per;
    return { state: addLog(state, `${label}：棄牌區基本能量 ${n} 張 × ${per} → ${dmg}`, aIdx), damage: dmg };
  });
  regPost(key, (state, aIdx, pool) => {
    const iids = new Set(pickIids(state, aIdx, pool));
    if (iids.size === 0) return state;
    return updatePlayer(
      addLog(state, `${label}：將 ${iids.size} 張基本能量從棄牌區放回牌庫並重洗`, aIdx),
      aIdx, p => {
        const moved = p.discard.filter(c => iids.has(c.iid));
        const rest = p.discard.filter(c => !iids.has(c.iid));
        return { ...p, discard: rest, deck: shuffle([...p.deck, ...moved]) };
      });
  });
}

/**
 * 「在對手的 1 隻寶可夢身上放置 N 個傷害指示物。」
 * 收斂自 綿綿泡芙／納噬草｜悄聲加害。
 * ⚠ 放置傷害指示物＝**招式效果**（化隱擋、太晶不擋、不計弱點抵抗力），
 *   一律 kind:'attack-effect'，禁走 attack-damage。
 * ⚠ 對手沒有備戰時仍要走中央 dealAttackDamageToTarget 打 active
 *   （v5.960：inline 分支會漏弱點／免疫／prevent-KO／有效 HP）。
 */
export function snipeCountersPost(counters: number, label: string): AttackPostFn {
  const dmg = counters * 10;   // 1 個傷害指示物 = 10 點
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const defender = state.players[dIdx];
    if (!defender.active && defender.bench.length === 0) return state;
    if (defender.bench.length === 0 && defender.active) {
      return dealAttackDamageToTarget(state, aIdx, defender.active.iid, dmg, pool, { kind: 'attack-effect', label });
    }
    return withPending(addLog(state, `${label}：選擇對手任一寶可夢，放置 ${counters} 個傷害指示物`, aIdx), {
      type: 'opp-poke-choose',
      actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'snipe-variable',
      params: { includeActive: true, damage: dmg, label, kind: 'attack-effect' },
    });
  };
}

/**
 * 「雙方玩家各自將手牌全部放回牌庫並重洗。然後，各自從牌庫抽出 N 張卡。」
 * ⚠ 這是**玩家層級**效果（不作用於某隻寶可夢）→ **不**過 canApplyEffectToTarget
 *   （v5.929 背蓋化石誤擋玩家層級 lock 的教訓）。
 */
export function bothReturnHandAndDrawPost(n: number, label: string): AttackPostFn {
  return (state, aIdx) => {
    const oIdx = (1 - aIdx) as 0 | 1;
    let s = addLog(state, `${label}：雙方手牌放回牌庫重洗`, aIdx);
    s = returnHandToDeck(s, aIdx);
    s = returnHandToDeck(s, oIdx);
    s = drawCards(s, aIdx, n, actual => `${label}：${s.players[aIdx].name} 抽 ${actual} 張`);
    return drawCards(s, oIdx, n, actual => `${label}：${s.players[oIdx].name} 抽 ${actual} 張`);
  };
}

/**
 * 「增加對手的場上擁有特性的寶可夢的數量 × N 點傷害。」
 * ⚠ v6.049：「擁有特性」＝**當下有效的**特性 —— 特性被消除（監視塔／初始化／暗夜羽擊／
 *   黏著束縛）就不算；「效果被擋」（監視之眼）仍算有特性。一律走中央 hasAnyEffectiveAbility，
 *   禁裸判 `abilities.length`。
 */
export function oppAbilityHolderCountPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const d = state.players[dIdx];
    let n = 0;
    if (d.active && hasAnyEffectiveAbility(state, d.active, pool.get(d.active.cardId), dIdx, 'active', pool)) n++;
    for (const b of d.bench) {
      if (hasAnyEffectiveAbility(state, b, pool.get(b.cardId), dIdx, 'bench', pool)) n++;
    }
    const dmg = base + per * n;
    return { state: addLog(state, `${label}：對手場上有特性的寶可夢 ${n} 隻 × ${per} + ${base} → ${dmg}`, aIdx), damage: dmg };
  };
}

/**
 * 「在下個對手的回合，這隻寶可夢不會受到招式的傷害。」
 * ⚠ 只免**傷害**，招式效果照常 → immuneToAttackDamageNextTurn。
 *   卡面若寫「不會受到招式的傷害與效果」才是 immuneToAllAttackNextTurn（別混用，
 *   v5.888 全免疫 vs 減傷 helper 同名 footgun 的同一家族）。
 */
export function selfImmuneToAttackDamageNextPost(label: string): AttackPostFn {
  return (state, aIdx) => {
    const p = state.players[aIdx];
    if (!p.active) return state;
    return updatePlayer(
      addLog(state, `${label}：下個對手回合這隻寶可夢不會受到招式的傷害`, aIdx),
      aIdx, pl => (pl.active ? { ...pl, active: { ...pl.active, immuneToAttackDamageNextTurn: true } } : pl),
    );
  };
}

/**
 * v6.070：卡面「只要這隻寶可夢在場上，自己的所有【基礎】寶可夢【撤退】所需的能量全部消除。」
 * 目前兩張逐字相同：拉帝亞斯ex｜天空徑線（既有）、七夕青鳥｜棉花搬運（M6）。
 * engine computeActiveRetreatCostFor 讀本集合（原本硬編 '天空徑線' 單一字串）。
 * ⚠ 持有者的特性必須「當下有效」（被初始化/暗夜羽擊等消除則失效）——gate 在 engine 端。
 */
export const FREE_RETREAT_BASIC_ABILITY_NAMES = new Set<string>(['天空徑線', '棉花搬運']);

/**
 * v6.071 超級烈空坐ex｜綠寶石風暴
 *   卡面：「造成自己的所有寶可夢身上附加的【火】與【雷】能量的數量×50點傷害。」
 * ⭐ Wilson 裁定（2026-07-31）：**同一張能量卡只算一次（取聯集）**。
 *   例：一張古舊能量（提供全屬性各 1 個）算 1 個，不是「火 1 + 雷 1 = 2」。
 *   實作＝逐張能量，只要它「提供【火】**或**【雷】」就取它在該 host 上的單位數（取兩者較大者），
 *   而不是把火的計數與雷的計數相加。
 * ⚠ 單位數仍是 host-aware（火箭隊能量=2、燃火附進化=3、新衝天 on Stage2=2、繁茂基本草=2）。
 */
export function countOwnFireLightningEnergyUnion(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,
): number {
  const p = state.players[aIdx];
  let n = 0;
  for (const host of [...(p.active ? [p.active] : []), ...p.bench]) {
    for (const e of host.energyAttached) {
      const ec = pool.get(e.cardId);
      if (!ec || ec.supertype !== 'Energy') continue;
      const isFire = energyProvidesType(host, e, 'Fire', pool);
      const isLtng = energyProvidesType(host, e, 'Lightning', pool);
      if (!isFire && !isLtng) continue;
      // 聯集：同一張只算一次，取它在此 host 上的單位數
      n += getEnergyDiscardUnits(e.cardId, host, pool, state, aIdx);
    }
  }
  return n;
}



// ══════════════════════════════════════════════════════════════════════════════
// v6.078 M6 批次11 — 三個跨卡中央 helper（原本各卡複製貼上，本版收斂成單一來源）
//
// ⚠ 收斂原則：卡面措辭**逐字相同**的招式才共用 helper；措辭不同（多目標／限屬性／
//   「所有備戰」型）一律不併入，見各 helper 上方「不適用」清單。
// ══════════════════════════════════════════════════════════════════════════════

// ── (1) 「從自己的牌庫選擇1張從這隻寶可夢進化而來的卡，放置於這隻寶可夢身上完成進化。
//         並且重洗牌庫。」──────────────────────────────────────────────────────
// 適用（措辭逐字相同，僅傷害值與 cost 不同）：
//   石居蟹|覺醒(M2a) / 夢妖|覺醒(M2a) / 伊布|覺醒(SV5a) /
//   火箭隊的沙基拉斯|爆裂覺醒(SV10, 30 傷害) / 穿山鼠|覺醒(M6)
// **不**適用（措辭不同，各自實作）：
//   蛋蛋|早熟進化（多一句「可在先攻玩家的最初回合使用」）
//   火箭隊的尼多娜|惡之覺醒（最多 2 隻自己的【惡】寶可夢）
//   雙卵細胞球|細胞進化（1 隻自己的**場上**寶可夢，不限戰鬥位）
//   人造細胞卵|細胞覺醒（所有**備戰**寶可夢各 1 張）
// ⚠ 招式效果進化不受「該回合放置／進化速度」限制（不是 EVOLVE action），故不 gate。
// ⚠ 進化體一律走中央 buildEvolvedInstance（保留 iid / 傷害 / 能量 / 道具 / 狀態規則）。
export function registerDirectEvolveAwaken(
  attackKey: string,      // 'ex: 穿山鼠|覺醒'
  baseName: string,       // 這隻寶可夢的卡名（= 進化卡的 evolvesFrom）
  damage: number,         // 招式印刷傷害（多數為 0）
  effectKey: string,      // ⚠ 既有卡沿用原 effectKey，勿更動（既有回歸測試會斷言）
) {
  const label = attackKey.split('|')[1] ?? attackKey;
  regPre(attackKey, (s) => ({ state: s, damage }));
  regPost(attackKey, (state, aIdx, pool) => {
    const player = state.players[aIdx];
    if (!player.active) return addLog(state, `${label}：戰鬥場無寶可夢`, aIdx);
    const activeCard = pool.get(player.active.cardId);
    if (activeCard?.name !== baseName) {
      // 戰鬥場已非該 base（被換走等罕見情形）→ 僅重洗
      return updatePlayer(
        addLog(state, `${label}：戰鬥場已非「${baseName}」，僅重洗牌庫`, aIdx),
        aIdx, p => ({ ...p, deck: shuffle(p.deck) }),
      );
    }
    const validIids = player.deck
      .filter(c => canEvolveOnto(pool.get(c.cardId)?.evolvesFrom, baseName))  // v6.203 中央述詞
      .map(c => c.iid);
    const s = addLog(state,
      validIids.length > 0
        ? `${label}：從牌庫選 1 張從「${baseName}」進化而來的卡，立即進化於自身`
        : `${label}：牌庫內無對應的進化卡（仍進行搜尋並重洗）`,
      aIdx);
    return withPending(s, {
      type: 'deck-search',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Evolution',
      minCount: 0, maxCount: 1,
      effectKey,
      params: { validIids, baseName },
    });
  });
  regR(effectKey, (state, aIdx, iids, params, pool) => {
    const baseN = (params?.baseName as string | undefined) ?? baseName;
    const player = state.players[aIdx];
    if (iids.length === 0 || !player.active) {
      return updatePlayer(state, aIdx, p => ({ ...p, deck: shuffle(p.deck) }));
    }
    const evoIid = iids[0];
    const evoIdx = player.deck.findIndex(c => c.iid === evoIid);
    if (evoIdx < 0) return addLog(state, `${label}：找不到所選進化卡，僅重洗牌庫`, aIdx);
    const evoInst = player.deck[evoIdx];
    const evoCard = pool.get(evoInst.cardId);
    if (!canEvolveOnto(evoCard?.evolvesFrom, baseN)) {  // v6.203 中央述詞
      return addLog(state, `${label}：所選非從「${baseN}」進化的卡，僅重洗牌庫`, aIdx);
    }
    const activeCard = pool.get(player.active.cardId);
    if (activeCard?.name !== baseN) {
      return addLog(state, `${label}：戰鬥場已非「${baseN}」，僅重洗牌庫`, aIdx);
    }
    const evolved: CardInstance = buildEvolvedInstance(player.active, evoInst, state, pool);
    const s = updatePlayer(state, aIdx, p => ({
      ...p,
      active: evolved,
      deck: shuffle(p.deck.filter((_, i) => i !== evoIdx)),
    }));
    // ⚠ evoCard 必非 undefined：上面的 canEvolveOnto(evoCard?.evolvesFrom, baseN) 在 undefined 時回 false ⇒ 已提早 return。
    return addLog(s, `${label}：${evoCard!.name} 進化於戰鬥場的「${baseN}」，並重洗牌庫`, aIdx);
  });
}

// ── (2) 蟲蟲恐慌（燒火蚣 M5 / 雨翅蛾・三蜜蜂・圓絲蛛 M6）─────────────────────
// 卡面：「將自己的牌庫下方7張卡翻到正面，造成其中持有招式『蟲蟲恐慌』的寶可夢卡的
//         張數×50點傷害。將翻到正面的寶可夢卡放回牌庫並重洗。將剩餘卡丟棄。」
// ⚠ 計數限「持有『蟲蟲恐慌』招式的寶可夢」；但「放回牌庫」的是**全部寶可夢卡**
//   （包含沒有此招式的），兩者範圍不同，勿混用。
// ⚠ 「翻到正面」= 公開揭示 → log 逐張列出卡名（雙方可見）。
// ⚠ 用 attacks.some(name==='蟲蟲恐慌') 判定，未來新增同招式的卡自動計入（禁硬編卡名清單）。
// ⚠ 常數放函式內（不是模組層級 const）—— effects.ts 在檔尾 import 卡檔形成循環，
//   `export function` 會 hoist 但模組層級 `const` 不會（TDZ），卡檔若在更早的 import
//   位置就呼叫 helper 會 ReferenceError。
export function registerBugPanicAttack(cardName: string) {
  const BUG_PANIC_ATTACK_NAME = '蟲蟲恐慌';
  const BUG_PANIC_BOTTOM_N = 7;
  const BUG_PANIC_PER = 50;
  const key = `${cardName}|${BUG_PANIC_ATTACK_NAME}`;
  regPre(key, (state, aIdx, pool) => {
    const deck = state.players[aIdx].deck;
    if (deck.length === 0) {
      return { state: addLog(state, `${BUG_PANIC_ATTACK_NAME}：牌庫為空 → 0 傷害`, aIdx), damage: 0 };
    }
    const bottomCount = Math.min(BUG_PANIC_BOTTOM_N, deck.length);
    const bottom = deck.slice(deck.length - bottomCount);
    let count = 0;
    for (const inst of bottom) {
      const c = pool.get(inst.cardId);
      if (c?.supertype === 'Pokemon' && c.attacks?.some(a => a.name === BUG_PANIC_ATTACK_NAME)) count++;
    }
    const dmg = count * BUG_PANIC_PER;
    return {
      state: addLog(state,
        `${BUG_PANIC_ATTACK_NAME}：牌庫下方 ${bottomCount} 張中，擁有「${BUG_PANIC_ATTACK_NAME}」招式的寶可夢 ${count} 張 → ${count} × ${BUG_PANIC_PER} = ${dmg} 傷害`,
        aIdx),
      damage: dmg,
    };
  });
  regPost(key, (state, aIdx, pool) => {
    const p = state.players[aIdx];
    if (p.deck.length === 0) return state;
    const bottomCount = Math.min(BUG_PANIC_BOTTOM_N, p.deck.length);
    const bottom = p.deck.slice(p.deck.length - bottomCount);
    const remaining = p.deck.slice(0, p.deck.length - bottomCount);
    const revealNames = bottom.map(b => pool.get(b.cardId)?.name ?? '?').join('、');
    let s = addLog(state, `${BUG_PANIC_ATTACK_NAME}：翻為正面 ${bottom.length} 張 ─ ${revealNames}`, aIdx);
    const pokemon = bottom.filter(inst => pool.get(inst.cardId)?.supertype === 'Pokemon');
    const nonPokemon = bottom.filter(inst => pool.get(inst.cardId)?.supertype !== 'Pokemon');
    s = updatePlayer(s, aIdx, pl => ({
      ...pl,
      deck: shuffle([...remaining, ...pokemon]),
      discard: [...pl.discard, ...nonPokemon],
    }));
    return addLog(s,
      `${BUG_PANIC_ATTACK_NAME}：${pokemon.length} 張寶可夢卡洗回牌庫，${nonPokemon.length} 張其他卡進棄牌區`,
      aIdx);
  });
}

// ── (3) 「將對手的牌庫上方N張卡翻到正面，從其中選擇任意數量的【基礎】寶可夢卡，
//         放置於對手的備戰區。將剩餘卡放回牌庫並重洗。」─────────────────────────
// 適用：配樂之笛(SV6, Item, 5 張) / 勾魂眼|引誘出來(M6, 招式, 5 張)
// ⚠ 對手備戰上限一律走 getOwnBenchLimit（零之大空洞＋太晶 → 上限 8，禁硬編 5）。
// ⚠ 即使無基礎寶可夢可放也開 picker（讓玩家看完揭示資訊；v5.704 教訓）。
// ⚠ 放到對手備戰一律走 placedBenchInstance（裸化 + justPlaced，v5.745）。
// ⚠ 目標是「對手的牌庫／備戰區」而非對手某隻寶可夢 → 不套 canApplyEffectToTarget
//   （化隱保護的是「這隻寶可夢」，此效果不指定寶可夢）。與配樂之笛既有行為一致。
export function openLureOutOppTopN(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,
  label: string, effectKey: string, topN: number,
): GameState {
  const oppIdx = (1 - aIdx) as 0 | 1;
  const opp = state.players[oppIdx];
  const top = opp.deck.slice(0, topN);
  const topIids = top.map(c => c.iid);
  let s = addLog(state,
    `${label}：將對手牌庫上方 ${topN} 張翻到正面，選任意數量基礎寶可夢放對手備戰`, aIdx);
  s = revealTopCardsLog(s, aIdx, top, pool, label);
  const space = Math.max(0, getOwnBenchLimit(s, oppIdx, pool) - opp.bench.length);
  const basics = top.filter(c => isBasicPokemonCard(pool.get(c.cardId)));
  const placeableN = Math.min(space, basics.length);
  // ⚠ topN 目前只支援 5：filter 字面量 'Basic:TOP5' 已同時接線 UI(routes/game/+page.svelte)、
  //   AI(ai.ts) 與 anti-pattern-lint Check S 白名單。要新增其他 N 必須**同 commit** 補這三處，
  //   否則 picker 掉 fallthrough（列不出可勾的卡＝玩家體感「特性/招式沒發動」，v6.025 教訓）。
  const filterKey = topN === 5 ? 'Basic:TOP5' : `Basic:TOP${topN}`;
  return withPending(s, {
    type: 'deck-search',
    actorIdx: aIdx, sourcePlayerIdx: oppIdx,
    filter: filterKey,
    minCount: 0, maxCount: Math.max(1, placeableN),
    effectKey,
    params: {
      topIids,
      top5Iids: topIids, // 相容：配樂之笛既有 params 名稱
      titleOverride: placeableN > 0
        ? `${label}：${opp.name} 牌庫上方 ${topN} 張中的基礎寶可夢（選 0–${placeableN} 隻放對手備戰）`
        : `${label}：${opp.name} 牌庫上方 ${topN} 張（無基礎寶可夢可放，看過後確認洗回）`,
    },
  });
}
export function resolveLureOutOppTopN(
  state: GameState, aIdx: 0 | 1, iids: string[], pool: Map<string, Card>,
  label: string, topN: number,
): GameState {
  const oppIdx = (1 - aIdx) as 0 | 1;
  const opp = state.players[oppIdx];
  const top = opp.deck.slice(0, topN);
  const chosenSet = new Set(iids);
  // v6.009 公平性：resolver 一律自驗 client 傳來的 iid（必須在翻開的 N 張內、且是基礎寶可夢、
  //   且不超過對手備戰空位），禁原封照收。
  const space = Math.max(0, getOwnBenchLimit(state, oppIdx, pool) - opp.bench.length);
  const chosen = top
    .filter(c => chosenSet.has(c.iid) && isBasicPokemonCard(pool.get(c.cardId)))
    .slice(0, space);
  const chosenIids = new Set(chosen.map(c => c.iid));
  const rest = top.filter(c => !chosenIids.has(c.iid));
  let s = state;
  if (chosen.length > 0) {
    s = addLog(s, `${label}：將 ${joinCardNames(chosen, pool)} 放到 ${opp.name} 的備戰區`, aIdx);
  } else {
    s = addLog(s, `${label}：未選擇任何寶可夢，全部洗回對手牌庫`, aIdx);
  }
  return updatePlayer(s, oppIdx, p => ({
    ...p,
    bench: [...p.bench, ...chosen.map(c => placedBenchInstance(c))],
    deck: shuffle([...p.deck.slice(top.length), ...rest]),
  }));
}


// ── (4) v6.078「從自己的手牌將**任意數量**的○○**給對手看過後**，造成…傷害」───────
// 適用：雙劍鞘｜劍武備（限三個指名卡名，張數×60）、變隱龍｜鮮豔鞭打（寶可夢卡，屬性種類×30）
// ⚠ 只揭示、**不移動任何卡**（regPre 不動 hand）。
// ⚠ 卡面「任意數量」→ 一律開 picker 由玩家挑；**禁自動全展示**（少展示是有意義的選擇，
//   手牌是隱藏資訊）。這是 v6.078 修正 劍武備 的點。
// ⚠ 揭示 = 公開資訊 → 公開 addLog 列出實際展示的卡名（Iron Rule：給對手看過必須公開揭示）。
// ⚠ 公平性：regPre 自驗 client 傳來的 iid 必須在手牌內且符合卡面條件（v6.009 通則）。
export function registerHandRevealAttack(opts: {
  key: string;
  label: string;
  names?: string[];
  supertype?: 'Pokemon' | 'Trainer' | 'Energy';
  revealLabel: string;
  /** 依「實際展示的卡」算傷害 */
  damageOf: (revealed: Card[]) => number;
  /** log 用的計算說明（例：「3 種屬性 × 30」） */
  describe: (revealed: Card[], damage: number) => string;
  /** 沒有任何可展示的卡時的 log 文字 */
  emptyText: string;
  /** ⭐v6.672：卡面印刷的基本傷害（例：沼王｜熱血頭擊 20+、浮潛鼬ex｜衝勁螺旋 40+）。
   *   沒展示或沒有可展示的卡時打這個數字；預設 0（既有兩招的行為不變）。 */
  baseDamage?: number;
  /** ⭐v6.672：最多可展示幾張（例：熱血頭擊「選擇1張」）。預設不限（既有兩招的行為不變）。 */
  max?: number;
}) {
  const { key, label, names, supertype, revealLabel, damageOf, describe, emptyText } = opts;
  const baseDamage = opts.baseDamage ?? 0;
  const maxReveal = opts.max ?? null;
  const eligibleOf = (hand: CardInstance[], pool: Map<string, Card>): CardInstance[] =>
    hand.filter(h => {
      const c = pool.get(h.cardId);
      if (!c) return false;
      if (names && !names.includes(c.name)) return false;
      if (supertype && c.supertype !== supertype) return false;
      return true;
    });

  ATTACK_PRE_DISCARD_CHOICE.set(key, {
    min: 0, max: maxReveal, scope: 'hand-reveal', baseDamage,
    // damagePerEnergy 只影響 UI 的「預估傷害」；屬性種類型無法用線性倍率表示，
    // 給 0 讓 UI 不顯示估算（真實傷害由 regPre 的 damageOf 決定）。
    damagePerEnergy: 0,
    verb: 'reveal',
    handRevealNames: names,
    handRevealSupertype: supertype,
    handRevealLabel: revealLabel,
  });

  regPre(key, (state, aIdx, pool, action) => {
    const hand = state.players[aIdx].hand;
    const eligible = eligibleOf(hand, pool);
    if (eligible.length === 0) {
      return { state: addLog(state, `${label}：${emptyText} → ${baseDamage} 傷害`, aIdx), damage: baseDamage };
    }
    const chosenIids = action?.discardedEnergyIids;
    // 自驗：只認「在手牌內 ∧ 符合卡面條件」的 iid
    const allowed = new Set(eligible.map(c => c.iid));
    // ⚠ v6.083：判準必須是 `!== undefined` 而不是 `length > 0`。
    //   action 契約（actions.ts v3.28）：undefined = 沒傳（AI/headless）→ fallback；
    //   [] = 玩家在 picker 按了「不給對手看（0 傷害）」→ **就是要展示 0 張**。
    //   原本用 length>0 會把 [] 當「沒傳」→ 玩家拒絕展示反而把手牌中全部符合的卡
    //   強制公開展示並照全額算傷害（意圖反轉 ＋ 隱藏資訊外洩）。
    const pickedAll = (chosenIids !== undefined)
      ? eligible.filter(c => allowed.has(c.iid) && chosenIids.includes(c.iid))
      // AI / headless fallback：沒傳選擇 → 全部展示（傷害最大化）
      : eligible;
    // ⭐v6.672：卡面有張數上限時夾住（例：「選擇1張」）——送多了只認前 max 張
    const picked = maxReveal === null ? pickedAll : pickedAll.slice(0, maxReveal);
    if (picked.length === 0) {
      return { state: addLog(state, `${label}：未展示任何卡 → ${baseDamage} 傷害`, aIdx), damage: baseDamage };
    }
    const cards = picked.map(c => pool.get(c.cardId)!).filter(Boolean);
    const dmg = damageOf(cards);
    const s = addLog(state,
      `${label}：給對手看 ${picked.length} 張（${joinCardNames(picked, pool)}）→ ${describe(cards, dmg)}`,
      aIdx);
    return { state: s, damage: dmg };
  });
}

import './effects/cards/m6_wave11'; // v6.078 M6 新機制招式 批次11
import './effects/cards/m6_wave12'; // v6.078 M6 新機制招式 批次12

/**
 * v6.084：把 local `hitBenchAll` 開放給卡檔用（M6 蓋歐卡｜狂暴漩渦）。
 * 「對手的所有備戰寶可夢各受到 N 點傷害。[在備戰區不計算弱點・抵抗力。]」
 * ⚠ 一律走這個中央路徑 —— 內建「不計弱抗」＋太古防壁／太晶備戰免疫等 gate（v5.832）。
 */
export function hitBenchAllForCard(
  state: GameState, attackerIdx: 0 | 1, targetIdx: 0 | 1,
  amount: number, pool: Map<string, Card>, attackLabel: string,
): GameState {
  return hitBenchAll(state, attackerIdx, targetIdx, amount, pool, attackLabel);
}

import './effects/cards/m6_wave14'; // v6.081 M6 能量加速特性 批次14
import './effects/cards/m6_wave15'; // v6.084 M6 傳說競技場連動三卡 批次15
import './effects/cards/m6_wave10'; // v6.072 M6 訓練家實裝 批次10
import './effects/cards/m6_wave9';  // v6.071 M6 特性/招式實裝 批次9
import './effects/cards/m6_wave8';  // v6.070 M6 特性實裝 批次8
import './effects/cards/m6_wave7';  // v6.069 M6 招式實裝 批次7（12 招）
import './effects/cards/v6191_new_printings'; // v6.191 官方完整性補收（玳蘿）

// ══════════════════════════════════════════════════════════════════════════════
// v6.342 M6a 招式實裝 批次2「傷害計算類」—— 中央 helper
//
// ⚠ 本區每一支都是「卡面措辭逐字相同才共用」。措辭不同的一律各自實作。
// ⚠ 能量相關一律走 host-aware 中央述詞（countEnergyTypeHostAware / energyProvidesType /
//   getBasicEnergyType）—— 特殊能量提供的屬性與張數不是一對一，直讀 pokemonType 恒 null。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * ⭐v6.349「×N 倍率」型中央 helper 的共用選項。
 *
 * ⚠ 為什麼需要 `log`：收斂**既有**卡時，對戰紀錄必須逐字不變 —— log 是玩家看得到的介面，
 *   也是多支守衛的比對對象。被收斂進來的兩支 inline regPre（倫琴貓｜猛力進攻、
 *   寶寶暴龍｜勃然大怒）原本就不寫 log、只回 breakdown。
 * ⚠ `breakdownLabel` 只在 n > 0 時才產生 breakdown —— 沿用既有形狀
 *   （n=0 時沒有「理由」可寫，讓引擎照常印「0(基礎)」）。
 */
export interface MultiplyPreOpts {
  /** 傷害預估明細（`AttackPreResult.breakdown`）的標籤產生器；不給 = 不回 breakdown。 */
  breakdownLabel?: (n: number) => string;
  /** 預設 true（寫一行 log）。false = 完全不寫 log。 */
  log?: boolean;
}

/**
 * ⭐⭐⭐ v6.399：「對手的寶可夢身上放置的傷害指示物的數量×N」的**唯一**中央 helper（Rule 38）。
 *
 * 【為什麼要有這一支】收斂前這條卡面（static/cards 逐字查證，H/I/J 共 11 招）站上有**四種寫法**：
 *   ・effects.ts 六個 inline regPre（冰鬼護｜傷害律動、蘋裹龍｜酸味噴吐、麒麟奇｜精神傷害、
 *     太陽伊布｜精神傷害[G 標]、月月熊 赫月｜瘋狂啃咬、猛惡菇｜爆毆、亞克諾姆｜意志強念）
 *   ・v2490 的 local factory oppActiveDamageCountPre（脫殼忍者｜傷害律動）
 *   ・v2620 的 local factory oppActiveCounterCountPre（伽勒爾 堵攔熊｜傷疤嚎叫、鬃岩狼人｜抓擊獠牙）
 *   ・v2740 的 inline（閃電鳥｜追擊伏特）／v2346 的 inline（朽木妖｜超頻傷痛）
 * 兩個 local factory 還各自把「指示物數 ＝ Math.floor(damage / 10)」**就地再寫了一次** ——
 * 中央明明已經有 counterCount()。判準散三份，日後有人改其中一份就會靜默分歧。
 *
 * ⚠ 單位是「**傷害指示物的數量**」＝ Math.floor(damage / 10)，不是傷害值本身。
 *   朽木妖｜超頻傷痛 原本寫的是「傷害值總和」——在站上恆等價（傷害一律 10 的倍數），
 *   但那是**巧合而不是判準**，一併收斂（守衛 A5 用零回歸斷言釘住等價）。
 */
export interface OppCountersPreOpts {
  /** 預設 true（寫一行 log）。false = 完全不寫 log（收斂既有不寫 log 的卡時用，對戰紀錄逐字不變）。 */
  log?: boolean;
  /** true = n>0 時回「指示物 N×per」＋「基礎」兩段 breakdown（沿用既有三張卡的形狀）。 */
  splitBreakdown?: boolean;
  /** 'active'（預設，卡面「對手的戰鬥寶可夢」）｜'all'（卡面「對手的所有寶可夢」）。 */
  scope?: 'active' | 'all';
}
export function oppCountersMultiplyPre(
  base: number, per: number, label: string, opts: OppCountersPreOpts = {},
): AttackPreFn {
  return (state, aIdx, _pool) => {
    const n = opts.scope === 'all' ? oppAllCounters(state, aIdx) : oppActiveCounters(state, aIdx);
    const dmg = base + per * n;
    const where = opts.scope === 'all' ? '對手全場' : '對手戰鬥場';
    const s = opts.log === false
      ? state
      : addLog(state, `${label}：${where}傷害指示物 ${n} 個 × ${per} → ${dmg}`, aIdx);
    if (opts.splitBreakdown && n > 0) {
      return {
        state: s,
        damage: dmg,
        breakdown: [
          { value: n * per, label: `指示物 ${n}×${per}` },
          { value: base, label: '基礎' },
        ],
      };
    }
    return { state: s, damage: dmg };
  };
}

/**
 * 「造成自己已經獲得的獎賞卡的張數×N點傷害。」
 * 使用者：呆火鱷ex｜心情好火焰(70)、超級大嘴娃ex｜貪心(80)、
 *        ⭐v6.349 併入 倫琴貓｜猛力進攻(70，帶 breakdown「已取獎賞 N×70」、不寫 log)。
 * ⚠「已獲得」＝ 6 − 自己**剩餘**獎賞數（取獎賞時取走的是自己那一疊）。
 */
export function prizesTakenMultiplyPre(per: number, label: string, opts: MultiplyPreOpts = {}): AttackPreFn {
  return (state, aIdx, _pool) => {
    const taken = Math.max(0, 6 - state.players[aIdx].prizes.length);
    const dmg = taken * per;
    const s = opts.log === false
      ? state
      : addLog(state, `${label}：自己已取獎賞 ${taken} 張 → 造成 ${dmg} 點傷害`, aIdx);
    if (opts.breakdownLabel && taken > 0) {
      return { state: s, damage: dmg, breakdown: [{ value: dmg, label: opts.breakdownLabel(taken) }] };
    }
    return { state: s, damage: dmg };
  };
}

/**
 * 「增加這隻寶可夢身上放置的傷害指示物的數量×N點傷害。」
 * 使用者（⭐v6.388a 收斂後共 9 張，改動時請重跑 `git grep selfCountersMultiplyPre(` 核對）：
 *   皮卡丘｜氣沖沖伏特(10+10×)、鋁鋼龍｜激怒之錘(80+10×)、雷吉斯奇魯｜激怒之錘(60+10×)、
 *   狠辣椒ex｜香料激怒(10+70×)、莫魯貝可ex｜空腹轟炸(40+40×)、故勒頓ex｜復仇懲處(20+10×)、
 *   袋獸｜憤怒(20+10×, MF)、吃吼霸ex｜駭浪反攻(30+10×)、
 *   ⭐v6.349 併入 寶寶暴龍｜勃然大怒（卡面「**造成**…×20點傷害」⇒ base=0，
 *   帶 breakdown「自身指示物 N×20」、不寫 log）。
 * ⚠v6.388a：本檔曾另有一支 selfCountersBonusPre 做同一件事（Rule 38 違規），已刪除。
 *   要加新卡時請**直接指向這一支**，不要再開第二個名字。
 * ⚠ 指示物數走既有中央述詞 selfActiveCounters（= damage ÷ 10），不要自己除。
 */
export function selfCountersMultiplyPre(base: number, per: number, label: string, opts: MultiplyPreOpts = {}): AttackPreFn {
  return (state, aIdx, _pool) => {
    const n = selfActiveCounters(state, aIdx);
    const dmg = base + per * n;
    const s = opts.log === false
      ? state
      : addLog(state, `${label}：自身傷害指示物 ${n} 個 × ${per} → ${dmg}`, aIdx);
    if (opts.breakdownLabel && n > 0) {
      return { state: s, damage: dmg, breakdown: [{ value: dmg, label: opts.breakdownLabel(n) }] };
    }
    return { state: s, damage: dmg };
  };
}

/**
 * 「增加自己的棄牌區的能量卡的張數×N點傷害。」
 * 使用者：露奈雅拉｜午夜之光(20+20×)。
 * ⚠ 卡面是「**張數**」不是「數量」⇒ 逐張計數，**不**走 host-aware 單位數
 *   （火箭隊能量在場上算 2 個，但在棄牌區就只是 1 張）。
 * ⚠ 「能量卡」含特殊能量（卡面沒限定「基本」）。
 */
export function selfDiscardEnergyMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const n = state.players[aIdx].discard.filter(c => pool.get(c.cardId)?.supertype === 'Energy').length;
    const dmg = base + per * n;
    return { state: addLog(state, `${label}：棄牌區能量卡 ${n} 張 × ${per} → ${dmg}`, aIdx), damage: dmg };
  };
}

/**
 * 「造成自己的手牌的張數×N點傷害。」
 * 使用者：伽勒爾 喵喵｜寶物猛攻(10×)。
 * （對手手牌版是另一組措辭，見 超級雪妖女ex｜怨言 / 引夢貘人｜意志統治者。）
 */
export function selfHandMultiplyPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const n = state.players[aIdx].hand.length;
    const dmg = base + per * n;
    return { state: addLog(state, `${label}：自己手牌 ${n} 張 × ${per} → ${dmg}`, aIdx), damage: dmg };
  };
}

/**
 * 「若這隻寶可夢身上附有「寶可夢道具」卡，則增加 N 點傷害。」
 * 使用者：蒼響｜堅硬利刃(20+40)。
 * ⚠ 一律走 getAllAttachedTools —— 洛托姆ex｜多重轉接開啟的第 2 張道具放在 extraTools，
 *   只看 toolAttached 會漏（v3.20）。
 */
export function selfHasToolPre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const att = state.players[aIdx].active;
    if (getAllAttachedTools(att).length > 0) {
      return { state: addLog(state, `${label}：附有「寶可夢道具」卡 → +${bonus}`, aIdx), damage: base + bonus };
    }
    return { state, damage: base };
  };
}

/**
 * 「造成自己的場上的「XXX（包含『寶可夢【ex】』）」的數量×N點傷害。」
 * 使用者：皮卡丘｜皮卡連鎖(40×)。
 * ⚠ 括號「包含『寶可夢【ex】』」＝ 只多收 `XXXex` 這一種卡名；
 *   `皮卡丘&捷克羅姆GX` 這類卡名不同的聯合卡**不算**（卡面沒寫）。
 * ⚠ 計數走既有中央 countOwnPokemon（含戰鬥場＋備戰）。
 */
export function selfNamedPokemonMultiplyPre(base: number, per: number, baseName: string, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const n = countOwnPokemon(state, aIdx, pool, c => c.name === baseName || c.name === `${baseName}ex`);
    const dmg = base + per * n;
    return { state: addLog(state, `${label}：自己場上的「${baseName}」${n} 隻 × ${per} → ${dmg}`, aIdx), damage: dmg };
  };
}

/**
 * 「造成自己的所有寶可夢身上附加的**基本能量的屬性種類**的數量×N點傷害。」
 * 使用者：仙子伊布ex｜鮮豔和聲(50×)。
 * ⚠ 數的是**屬性種類**（3 張基本【草】只算 1 種），不是張數也不是單位數。
 * ⚠ 現役基本能量卡的 `pokemonType` 恒 null（v6.008 踩過的坑）⇒ 一律走中央
 *   getBasicEnergyType（由卡名推）；它對特殊能量回 null ⇒ 「基本能量」自動被濾出。
 */
export function selfBasicEnergyTypeCountPre(base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const types = new Set<EnergyType>();
    for (const host of [...(p.active ? [p.active] : []), ...p.bench]) {
      for (const e of host.energyAttached) {
        const t = getBasicEnergyType(pool.get(e.cardId));
        if (t) types.add(t);
      }
    }
    const dmg = base + per * types.size;
    return {
      state: addLog(state, `${label}：自方全場基本能量 ${types.size} 種屬性 × ${per} → ${dmg}`, aIdx),
      damage: dmg,
    };
  };
}

/**
 * 「造成自己的最大HP為「H」的**備戰**寶可夢的數量×N點傷害。」
 * 使用者：寶寶丁｜軟彈陣(HP30, 30×)。
 * ⚠ 卡面主詞是「**備戰**寶可夢」⇒ 不含戰鬥場的自己。
 *
 * ⭐⭐ v6.362 站長裁定 A-3（逐字）：「如果改變hp，就以當下hp來算，因此如果當最大HP不是30hp，
 *   則不列入計算(例如場上有激動競技場)」
 *   ⇒ 讀的是**當下的有效最大 HP** —— 全站唯一那支中央述詞 「engine.getEffectiveHP」
 *     （道具 TOOL_HP_BONUS／特殊能量 SPECIAL_ENERGY_HP_BONUS／場地〔激動競技場【基礎】+30、
 *     引力山岳【2階進化】-30、昂主花葉蒂 +150〕／被動最大HP特性〔雜草魂／生機森巴／大師工藝／
 *     腎上腺力量…〕，外加阻礙之塔與特性消除閘，全部在那一支裡），**不是**印刷的 「card.hp」。
 *   ⚠ v6.361 以前讀 「card.hp」：場上有激動競技場時，HP30 的【基礎】備戰實際最大 HP 是 60，
 *     卻照樣被算進去（實測 90 而不是 0）。
 *   ⚠ 「最大 HP」是**上限**，不是「剩餘 HP」—— 受傷不會改變最大 HP ⇒ 這裡**不可以**扣「damage」。
 *   ⚠ 反方向同樣成立：印刷 HP 不是 30、但被場地／道具調成 30 的**要**列入
 *     （例：引力山岳把印刷 60 的【2階進化】壓成 30）。
 */
export function selfBenchMaxHpMultiplyPre(maxHp: number, base: number, per: number, label: string): AttackPreFn {
  return (state, aIdx, pool) => {
    let n = 0;
    for (const b of state.players[aIdx].bench) {
      if (getEffectiveHP(b, pool, state) === maxHp) n++;
    }
    const dmg = base + per * n;
    return {
      state: addLog(state, `${label}：自己備戰最大HP「${maxHp}」的寶可夢 ${n} 隻 × ${per} → ${dmg}`, aIdx),
      damage: dmg,
    };
  };
}

/**
 * 「增加與在上個對手的回合這隻寶可夢受到的招式的傷害相同數值的傷害。」
 * 使用者：超級赫拉克羅斯ex｜重裝角擊(100+)、鬃岩狼人｜雙倍奉還(10+)。
 * ⚠ 讀的是既有欄位 `damageTakenLastOppTurn`（唯一寫入點＝_shared 的 withAttackDamageTaken，
 *   由 scripts/test-v6256-damage-taken-central.mjs 守；防 KO 時記的是「實際扣到的」）。
 */
export function damageTakenLastOppTurnPlusPre(base: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const a = state.players[aIdx].active;
    const dmgTaken = a?.damageTakenLastOppTurn ?? 0;
    const dmg = base + dmgTaken;
    return {
      state: addLog(state, `${label}：上個對手回合受到 ${dmgTaken} 點招式傷害 → ${base} + ${dmgTaken} = ${dmg}`, aIdx),
      damage: dmg,
    };
  };
}

/**
 * 「對手的1隻寶可夢受到**那隻寶可夢身上放置的傷害指示物的數量**×N點傷害。
 *   [在備戰區不計算弱點・抵抗力。]」
 * 使用者：甲賀忍蛙ex｜隱密斬(30×)。
 * ⚠ 傷害依**選定目標**而定 ⇒ 只能在 snipe-variable resolver 內算（params.perCounter）。
 * ⚠ 卡面主詞是「1隻**寶可夢**」（含戰鬥場）⇒ opp-poke-choose，不是 opp-bench-choose。
 * ⚠ 括號「在備戰區不計算弱點・抵抗力」是中央 dealAttackDamageToTarget 的既有行為，
 *   不需要也不可以再加旗標。
 */
export function chooseOppPokemonDamageByCounters(state: GameState, aIdx: 0 | 1, per: number, label: string) {
  const dIdx = (1 - aIdx) as 0 | 1;
  const d = state.players[dIdx];
  if (!d.active && d.bench.length === 0) return addLog(state, `${label}：對手場上無寶可夢`, aIdx);
  return withPending(
    addLog(state, `${label}：選擇對手 1 隻寶可夢，受到「那隻身上的傷害指示物數 × ${per}」點傷害`, aIdx),
    {
      type: 'opp-poke-choose', actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'snipe-variable',
      params: { perCounter: per, label, kind: 'attack-damage' },
    });
}

// ══════════════════════════════════════════════════════════════════════════════
// v6.343（M6a 批次3）中央出口：能量操作三支
// ══════════════════════════════════════════════════════════════════════════════

/**
 * 「將這隻寶可夢身上附加的【X】能量卡**全部**丟棄」型的唯一判準。
 * 使用者：紅蓮鎧騎｜紅蓮引爆（【火】）、皮卡丘｜雷電落（【雷】）。
 * ⚠ 屬性一律走 host-aware energyProvidesType（古舊／稜鏡(Basic host)／新衝天(Stage2) 等
 *   「視為該屬性」的特殊能量同樣算數；基本能量卡的 pokemonType 恒 null，直讀必錯）。
 */
export function selfDiscardAllEnergyOfTypePost(type: EnergyType, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return state;
    const tag = TYPE_TO_TAG[type] ?? '';
    const hit = att.energyAttached.filter(e => energyProvidesType(att, e, type, pool));
    if (hit.length === 0) return addLog(state, `${label}：身上沒有${tag}能量可丟棄`, aIdx);
    const ids = new Set(hit.map(e => e.iid));
    const s = updatePlayer(state, aIdx, p => {
      if (!p.active) return p;
      return {
        ...p,
        active: { ...p.active, energyAttached: p.active.energyAttached.filter(e => !ids.has(e.iid)) },
        discard: [...p.discard, ...hit],
      };
    });
    return addLog(s, `${label}：丟棄全部${tag}能量（${hit.length} 個）`, aIdx);
  };
}

/**
 * 「將自己的1隻備戰寶可夢的HP全部恢復。」的唯一判準（＝傷害指示物清成 0，不是回固定點數）。
 * 使用者：風妖精｜治癒棉絮（v2.58 原 inline，v6.343 收斂至此）、鳳王｜神聖之息。
 * ⚠ 主詞是「**備戰**」⇒ picker 的 validIids 只列備戰，且只列**受傷**的（沒受傷的選了沒意義）。
 * ⚠ 沒有備戰／備戰都沒受傷時只記一行 log 就結束 —— 這兩張卡面都沒有寫「否則招式失敗」。
 */
/**
 * ⭐v6.388 「造成自己的場上寶可夢的數量×N點傷害。」的**唯一判準**。
 * 場上＝戰鬥場 ＋ 備戰區（卡面「場上」一律含 active）。
 * 使用者：君主蛇｜皇家指令、霜奶仙｜甜點圓陣、索羅亞克ex｜狂暴亂打、大宇怪｜宇宙律動（皆 ×20）、
 *   太陽伊布ex｜陽光律動（MF，×30）。
 * ⚠ 日後再出同措辭的招式，一律指向這一支，禁再抄一份數量算式。
 */
export function ownFieldCountMultiplyPre(per: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const p = state.players[aIdx];
    const count = (p.active ? 1 : 0) + p.bench.length;
    const dmg = count * per;
    return { state: addLog(state, `${label}：自己場上寶可夢 ${count} 隻 → ${count}×${per} = ${dmg}`, aIdx), damage: dmg };
  };
}

// ⛔v6.388a（Fable 5 複審 R1）：這裡原本有一支 selfCountersBonusPre —— 它與
//   **既有的 selfCountersMultiplyPre（v6.349，本檔上方）做的是同一件事**，
//   等於我自己新造了第二份判準，正是 Rule 38 禁止的。已刪除，8 個同措辭 key 全部
//   改指向 selfCountersMultiplyPre。
//   ⚠ 教訓：開新 helper 前要搜「有沒有別的**名字**在做同一件事」，
//     不是只搜「我想用的那個名字存不存在」。

/**
 * ⭐v6.388 「若對手的戰鬥寶可夢身上放置有傷害指示物，則增加N點傷害。」的**唯一判準**。
 * 使用者（v6.388a 收斂後共 9 張，改動時請重跑 `git grep defHasCountersBonusPre(` 核對）：
 *   布魯皇｜致命刺擊(90+90)、超級大力鱷ex｜晶光嚼碎(200+200)、超級具甲武者ex｜致命刺擊(60+160)、
 *   月亮伊布ex｜月光利爪(100+140, MF)、暴噬龜｜堅硬嚼碎(80+80)、火箭隊的尼多力諾｜角裂(60+60)、
 *   青木的毛頭小鷹｜啄傷口(20+80)、劈斬司令｜致命刺擊(60+60)、密勒頓ex｜抵制伏特(60+100)。
 * ⚠ 判準是「對手 active.damage > 0」（damage 即傷害指示物×10），
 *   **不是**「受過傷」——被治療回滿的寶可夢身上沒有指示物，卡面就不該加傷。
 */
export function defHasCountersBonusPre(base: number, bonus: number, label: string): AttackPreFn {
  return (state, aIdx, _pool) => {
    const def = state.players[(1 - aIdx) as 0 | 1];
    const hurt = (def.active?.damage ?? 0) > 0;
    const dmg = base + (hurt ? bonus : 0);
    return {
      state: addLog(state, `${label}：對手${hurt ? `身上有傷害指示物 +${bonus}` : '身上無傷害指示物'} = ${dmg}`, aIdx),
      damage: dmg,
    };
  };
}

/**
 * ⭐v6.388 「擲1次硬幣若為正面，則在下個對手的回合，受到這個招式的寶可夢無法撤退。」的**唯一判準**。
 * 使用者：黑暗鴉｜抓一下（MF）。
 * ⚠ 組合既有兩支中央實作（flipCoinsWithLog ＋ defCantRetreatNextPost），
 *   寫法比照 大岩蛇｜綁緊（擲幣 ＋ statusPost）；**不得**自己再手刻「無法撤退」的旗標，
 *   defCantRetreatNextPost 內已含招式效果免疫 gate。
 */
export function coinHeadsDefCantRetreatPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const r = flipCoinsWithLog(state, 1, label, aIdx);
    if (!r.heads) return addLog(r.state, `${label}：反面 → 無附加效果`, aIdx);
    // ⚠v6.388a（Fable 5 複審 Y5）：這裡原本自己再 addLog 一行「正面 → 對手下個回合無法撤退」，
    //   但 defCantRetreatNextPost(label) 內部已經會寫「${label}：對手下回合無法撤退」，
    //   兩邊都寫 ⇒ 對戰紀錄連續兩行講同一件事。擲幣結果 flipCoinsWithLog 已經寫過了。
    return defCantRetreatNextPost(label)(r.state, aIdx, pool);
  };
}

/**
 * ⭐v6.388 「擲N次硬幣，選擇與正面出現的次數相同數量的對手的戰鬥寶可夢身上附加的能量，將其丟棄。」
 * 的**唯一判準**。使用者（v6.388a 收斂後共 3 張）：
 *   ・三首惡龍｜三首啃咬（MF，擲 3 次）
 *   ・焚焰蚣｜緊束粉碎（v2560，擲 2 次，另有 regPre 50 點固定傷害）
 *   ・毛崖蟹｜喀嚓鉗（v2660，擲 2 次，regPre 0 點）
 * ⚠ 丟棄走既有中央 discardOppActiveEnergyPost（攻擊方以 picker 選哪幾張 ＋ attack-effect 免疫 gate
 *   ＋ 對手能量不足時只丟得到的那幾張）——**不得**自己再手刻丟棄迴圈。
 * ⚠ 0 次正面 ⇒ 什麼都不丟（卡面「與正面出現的次數相同數量」），據實 log。
 */
export function coinHeadsDiscardOppEnergyPost(coins: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const r = flipCoinsWithLog(state, coins, label, aIdx);
    if (r.heads <= 0) return addLog(r.state, `${label}：${coins} 次全反面 → 不丟棄能量`, aIdx);
    const s = addLog(r.state, `${label}：${r.heads}/${coins} 次正面 → 丟棄對手 ${r.heads} 個能量`, aIdx);
    return discardOppActiveEnergyPost(label, 'any', r.heads)(s, aIdx, pool);
  };
}

/**
 * ⭐v6.388 「將自己的1隻備戰寶可夢恢復「N」HP。」的**唯一判準**（帶量版）。
 * 使用者：花療環環｜平和芳香（MF，80）。
 * ⚠ 與既有的 healOneOwnBenchFullPost（「HP**全部**恢復」）是**不同的卡面措辭**，
 *   兩者共用同一套 picker 形狀但 resolver 不同 key：
 *   ・全恢復 → `heal-full-bench-one`（＋舊相容 key `wave8-heal-full-bench`）
 *   ・恢復 N → `heal-bench-one-amount`（params.amount）
 *   ⚠⚠ 絕不可以把新措辭塞進舊 key —— pendingSelection 存在對戰狀態裡，
 *   部署那一瞬間停在舊 key 的玩家會拿到錯的恢復量。
 * ⚠ 主詞是「**備戰**」⇒ validIids 只列備戰，且只列**受傷**的。
 * ⚠ 沒有備戰／備戰都沒受傷時只記一行 log 就結束（卡面沒有寫「否則招式失敗」）。
 */
export function healOneOwnBenchPost(amount: number, label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const player = state.players[aIdx];
    if (player.bench.length === 0) return addLog(state, `${label}：備戰區無寶可夢`, aIdx);
    const wounded = player.bench.filter(b => (b.damage ?? 0) > 0);
    if (wounded.length === 0) return addLog(state, `${label}：備戰區無受傷寶可夢`, aIdx);
    const s = addLog(state, `${label}：選 1 隻備戰寶可夢恢復 ${amount} HP`, aIdx);
    return withPending(s, {
      type: 'heal-target',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'heal-bench-one-amount',
      params: { label, amount, validIids: wounded.map(b => b.iid) },
    });
  };
}

regR('heal-bench-one-amount', (state, aIdx, iids, params, _pool) => {
  const label = (params?.label as string) ?? '恢復';
  const amount = Number(params?.amount ?? 0);
  if (iids.length === 0 || !(amount > 0)) return state;
  const targetIid = iids[0];
  const before = state.players[aIdx].bench.find(b => b.iid === targetIid)?.damage ?? 0;
  const healed = Math.min(before, amount);
  return updatePlayer(
    addLog(state, `${label}：選定備戰寶可夢恢復 ${healed} HP`, aIdx),
    aIdx, p => ({
      ...p,
      bench: p.bench.map(b => b.iid === targetIid ? { ...b, damage: Math.max(0, b.damage - amount) } : b),
    }),
  );
});

export function healOneOwnBenchFullPost(label: string): AttackPostFn {
  return (state, aIdx, _pool) => {
    const player = state.players[aIdx];
    if (player.bench.length === 0) return addLog(state, `${label}：備戰區無寶可夢`, aIdx);
    const wounded = player.bench.filter(b => (b.damage ?? 0) > 0);
    if (wounded.length === 0) return addLog(state, `${label}：備戰區無受傷寶可夢`, aIdx);
    const s = addLog(state, `${label}：選 1 隻備戰寶可夢回滿 HP`, aIdx);
    return withPending(s, {
      type: 'heal-target',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'heal-full-bench-one',
      params: { label, validIids: wounded.map(b => b.iid) },
    });
  };
}
/**
 * ⚠⚠ effectKey 改名必須留相容別名：`pendingSelection` 是**存在對戰狀態裡**的，
 *   部署的那一瞬間若有玩家正停在舊 key 的選擇視窗，新版找不到 resolver ⇒ 那一局**卡死**
 *   （v6.175「遲到的答案」同一類事故）。舊 key `wave8-heal-full-bench`（v2.58 風妖精｜治癒棉絮）
 *   因此繼續註冊，指到同一支實作。⚠ 舊 pending 的 params 沒有 `label` ⇒ 走下面的 fallback 文案。
 */
const _healOneOwnBenchFullResolver: Parameters<typeof regR>[1] = (state, aIdx, iids, params, _pool) => {
  const label = (params?.label as string) ?? '恢復';
  if (iids.length === 0) return state;
  const targetIid = iids[0];
  return updatePlayer(
    addLog(state, `${label}：選定備戰寶可夢恢復至滿 HP`, aIdx),
    aIdx, p => ({
      ...p,
      bench: p.bench.map(b => b.iid === targetIid ? { ...b, damage: 0 } : b),
    }),
  );
};
regR('heal-full-bench-one', _healOneOwnBenchFullResolver);
regR('wave8-heal-full-bench', _healOneOwnBenchFullResolver);   // ⚠ v2.58 起的舊 key，相容用，不可刪

/** v6.343 內部：把攻擊者身上指定 iid 的那 1 張能量丟到棄牌區（單一寫入點）。 */
function discardOneAttachedEnergyFromActive(
  state: GameState, aIdx: 0 | 1, iid: string, label: string, pool: Map<string, Card>,
): GameState {
  const att = state.players[aIdx].active;
  if (!att) return state;
  const e = att.energyAttached.find(x => x.iid === iid);
  if (!e) return state;
  const ename = pool.get(e.cardId)?.name ?? '?';
  const s = updatePlayer(state, aIdx, p => {
    if (!p.active) return p;
    return {
      ...p,
      active: { ...p.active, energyAttached: p.active.energyAttached.filter(x => x.iid !== iid) },
      discard: [...p.discard, e],
    };
  });
  return addLog(s, `${label}：丟棄 ${ename}`, aIdx);
}

// >>> v6638-discard-type-assignment
/**
 * 官方 Q&A（30th CELEBRATION，2026-11-12 複核）：
 * Q：身上附有基本【火】能量卡、基本【水】能量卡、「稜鏡能量」卡各1張的洛奇亞使用招式「元素爆破」時，可以將「稜鏡能量」卡視為【火】能量卡丟棄，而不丟棄基本【火】能量卡嗎？
 * A：不可以。這種情況下，將「基本【火】能量」、「基本【水】能量」、「稜鏡能量」各1張丟棄。
 * https://asia.pokemon-card.com/tw/rules/search/?regulation=1&keyword=元素爆破
 * 每張卡只能分配給一個待丟屬性；候選必須保留其餘需求的最大可完成數。
 * 只用本效果最多三個屬性的位元集合（最多八種狀態），不枚舉出牌排列。
 */
function discardEachTypeCandidates(att: CardInstance, types: EnergyType[], pool: Map<string, Card>): CardInstance[] {
  const masks = att.energyAttached.map(e => types.reduce((m, t, i) => energyProvidesType(att, e, t, pool) ? m | (1 << i) : m, 0));
  const count = (m: number): number => { let n = 0; for (; m; m &= m - 1) n++; return n; };
  const best = (skip: number, allowed: number): number => {
    let reachable = new Set([0]);
    for (let j = 0; j < masks.length; j++) {
      if (j === skip || !(masks[j] & allowed)) continue;
      const next = new Set(reachable);
      for (const used of reachable) for (let i = 0; i < types.length; i++) {
        const bit = 1 << i;
        if ((masks[j] & allowed & bit) && !(used & bit)) next.add(used | bit);
      }
      reachable = next;
    }
    return Math.max(...[...reachable].map(count));
  };
  const all = (1 << types.length) - 1;
  const required = best(-1, all);
  // 同一供能位元集合的卡片可互換；最多七種非空集合，只重算一次，避免附能量多時平方成長。
  const remaining = new Map<number, number>();
  const after = (i: number): number => {
    const mask = masks[i];
    if (!remaining.has(mask)) remaining.set(mask, best(i, all & ~1));
    return remaining.get(mask)!;
  };
  return att.energyAttached.filter((_, i) => (masks[i] & 1) !== 0 && 1 + after(i) === required);
}
// <<< v6638-discard-type-assignment
/**
 * ⭐⭐ 「選擇這隻寶可夢身上附加的【A】【B】【C】能量**各 1 個**，將其丟棄。」
 *   使用者：洛奇亞｜元素爆破（【火】【水】【雷】各 1 個）。
 *
 * ⚠ 為什麼不走 ATTACK_PRE_DISCARD_CHOICE：中央 PreDiscardSpec 只有**單一**
 *   energyTypeFilter，表達不了「三種屬性各剛好 1 個」；而這張卡的 250 是卡面印刷、
 *   與丟幾個能量無關 ⇒ 不需要 PRE。改走 POST 的中央能量 picker（active-energy-discard，
 *   ＋ params.validIids 走中央消毒閘），一行共用的 PRE_DISCARD UI 都不用動。
 * ⚠ 屬性判定 host-aware（energyProvidesType）—— 與 紅蓮引爆／雷電落 同一支述詞。
 * ⚠ 某一屬性**只有 1 個候選**時直接丟（沒有可選的餘地，不該為此彈一次視窗）；
 *   2 個以上才開 picker —— 玩家可能想留下稜鏡／古舊等特殊能量。
 * ⚠ 某一屬性**沒有**候選時只記 log 並往下一個屬性走（卡面沒有寫「否則招式失敗」）。
 */
export function discardOneEnergyOfEachTypePost(types: EnergyType[], label: string): AttackPostFn {
  return (state, aIdx, pool) => runDiscardOneEachType(state, aIdx, pool, types, label);
}
function runDiscardOneEachType(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>, types: EnergyType[], label: string,
): GameState {
  let s = state;
  for (let i = 0; i < types.length; i++) {
    const t = types[i];
    const tag = TYPE_TO_TAG[t] ?? '';
    const att = s.players[aIdx].active;
    if (!att) return addLog(s, `${label}：戰鬥場已無寶可夢，停止丟棄`, aIdx);
    const cand = discardEachTypeCandidates(att, types.slice(i), pool); // v6638：不能讓先選的多色能量吃掉後續必要屬性
    if (cand.length === 0) { s = addLog(s, `${label}：身上沒有${tag}能量可丟棄`, aIdx); continue; }
    if (cand.length === 1) { s = discardOneAttachedEnergyFromActive(s, aIdx, cand[0].iid, `${label}（${tag}）`, pool); continue; }
    return withPending(addLog(s, `${label}：選擇 1 個${tag}能量丟棄`, aIdx), {
      type: 'active-energy-discard',
      actorIdx: aIdx, sourcePlayerIdx: aIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'discard-one-each-type',
      params: {
        label, targetIid: att.iid, energyType: t, // v6638：resolver 重新核對候選，不能只信舊 pending 白名單
        validIids: cand.map(e => e.iid),
        restTypes: types.slice(i + 1),
        titleOverride: `${label}：選擇 1 個${tag}能量丟棄`,
      },
    });
  }
  return s;
}
regR('discard-one-each-type', (st, aIdx, iids, params, pool) => {
  const label = String(params?.label ?? '招式');
  const rest = (params?.restTypes as EnergyType[] | undefined) ?? [];
  // >>> v6638-discard-resolver-validation
  // 舊版已開啟的選擇沒有 energyType；沿用原標題的屬性標籤恢復當前步驟。
  const current = (params?.energyType as EnergyType | undefined)
    ?? (Object.keys(TYPE_TO_TAG) as EnergyType[]).find(t => String(params?.titleOverride ?? '').includes(TYPE_TO_TAG[t]));
  const att = st.players[aIdx].active;
  if (current && att) {
    const valid = discardEachTypeCandidates(att, [current, ...rest], pool);
    if (!iids.length || !valid.some(e => e.iid === iids[0])) return runDiscardOneEachType(st, aIdx, pool, [current, ...rest], label);
  }
  // <<< v6638-discard-resolver-validation
  let s = st;
  if (iids.length > 0) s = discardOneAttachedEnergyFromActive(s, aIdx, iids[0], label, pool);
  return runDiscardOneEachType(s, aIdx, pool, rest, label);
});

// ══════════════════════════════════════════════════════════════════════════════
// ⭐v6.347 M6a 三神鳥「羽擊」三支特性 —— 中央規格表 + 唯一可用性述詞
//
// 卡面逐字（static/cards/M6a.json，abilities[].effect；三張只差「屬性」與「前提的兩隻」）：
//   006/105 火焰鳥｜燃燒羽擊「若自己的場上有『急凍鳥』『閃電鳥』，則在自己的回合時可使用1次。
//                            從自己的手牌選擇1張『基本【火】能量』卡，附於這隻寶可夢身上。」
//   012/107 急凍鳥｜嚴寒羽擊「…『火焰鳥』『閃電鳥』…『基本【水】能量』…」
//   049/108 閃電鳥｜濺射羽擊「…『火焰鳥』『急凍鳥』…『基本【雷】能量』…」
//
// ⚠ 為什麼放在 effects.ts：engine.getUsableAbilities（決定按鈕亮不亮／USE_ABILITY 能不能跑）
//   與 m6a_wave7.ts 的 regAByName（實際執行）必須問同一份條件。v6.127／v6.131／v6.132 三次
//   事故全是「能不能按」與「按下去做什麼」各寫一份、改了一邊忘了另一邊。
// ⚠ 一律寫成**函式宣告**（會提升）：effects.ts 在檔尾 import 卡檔，而 ESM 的 import 會被提升
//   ⇒ 卡檔的模組主體比本檔主體先跑；卡檔若在模組主體讀本檔的 const 會 TDZ ReferenceError。
// ⚠ 「自己的場上」＝ 戰鬥場 + 備戰區；卡名一律**完全相等**比對（「超級急凍鳥ex」不算）。
export type M6aWingSpec = {
  /** 持有者卡名 */
  holder: string;
  /** 卡面指定「自己的場上」必須有的另外兩隻 */
  partners: readonly [string, string];
  /** 要從手牌附加的基本能量屬性 */
  energyType: EnergyType;
  /** 卡面屬性字（log / picker 標題用） */
  zh: string;
};
const M6A_WING_SPECS: ReadonlyMap<string, M6aWingSpec> = new Map<string, M6aWingSpec>([
  ['燃燒羽擊', { holder: '火焰鳥', partners: ['急凍鳥', '閃電鳥'], energyType: 'Fire', zh: '火' }],
  ['嚴寒羽擊', { holder: '急凍鳥', partners: ['火焰鳥', '閃電鳥'], energyType: 'Water', zh: '水' }],
  ['濺射羽擊', { holder: '閃電鳥', partners: ['火焰鳥', '急凍鳥'], energyType: 'Lightning', zh: '雷' }],
]);

export function m6aWingSpec(abilityName: string): M6aWingSpec | undefined {
  return M6A_WING_SPECS.get(abilityName);
}
export function isM6aWingAbility(abilityName: string): boolean {
  return M6A_WING_SPECS.has(abilityName);
}
/**
 * ⭐ 三神鳥羽擊特性「現在能不能用」的唯一述詞。
 *   engine.getUsableAbilities（按鈕／USE_ABILITY 前置閘）與卡檔的 regAByName 都問這一支。
 *   ⚠ 不含「每回合 1 次」與「特性被消除」—— 那兩層由 getUsableAbilities 的共用段落負責。
 */
export function m6aWingAbilityReady(
  state: GameState, idx: 0 | 1, abilityName: string, pool: Map<string, Card>,
): { ok: boolean; reason?: string } {
  const spec = M6A_WING_SPECS.get(abilityName);
  if (!spec) return { ok: false, reason: '不是三神鳥的羽擊特性' };
  const p = state.players[idx];
  const field = [...(p.active ? [p.active] : []), ...p.bench];
  for (const nm of spec.partners) {
    if (!field.some(c => pool.get(c.cardId)?.name === nm)) {
      return { ok: false, reason: '自己的場上沒有「' + nm + '」' };
    }
  }
  if (!p.hand.some(c => isBasicEnergyOfType(pool.get(c.cardId), spec.energyType))) {
    return { ok: false, reason: '手牌沒有「基本【' + spec.zh + '】能量」' };
  }
  return { ok: true };
}

import './effects/cards/m6a_wave1'; // v6.341 M6a「30th CELEBRATION」招式實裝 批次1（26 招）
import './effects/cards/m6a_wave2'; // v6.342 M6a 招式實裝 批次2（16 招｜傷害計算類）
import './effects/cards/m6a_wave3'; // v6.343 M6a 招式實裝 批次3（11 招｜能量操作）
import './effects/cards/m6a_wave4'; // v6.344 M6a 招式實裝 批次4（7 招｜換位／回牌庫／退化）
import './effects/cards/m6a_wave5'; // v6.345 M6a 招式實裝 批次5（18 招｜牌庫／手牌／棄牌區操作）
import './effects/cards/m6a_wave6'; // v6.346 M6a 招式實裝 批次6（8 招｜防禦旗標／減傷／全體傷害／指示物）
import './effects/cards/m6a_wave7'; // v6.347 M6a **特性**實裝 批次7（主動特性 6 個；被動的登記在各中央表）
import './effects/cards/mf_wave1';  // v6.388 MF 招式實裝 批次1（純類推既有中央 helper）
import './effects/cards/mf_wave2';  // v6.388 MF 招式實裝 批次2（6 招，需要新的中央 helper）
import './effects/cards/mp_j_wave1'; // v6.391 M-P（J 標）招式實裝 批次1（11 招，全部純類推既有中央 helper）
import './effects/cards/mp_j_wave2'; // v6.670 M-P 補漏收錄 批次2（超級席多藍恩ex｜巨重壓、支援者 春紫）
import './effects/cards/m7_wave1'; // v6.672 M7「波導探求者」批次1（卡面與既有卡逐字相同的招式）
import './effects/cards/m7_wave2'; // v6.672 M7「波導探求者」批次2（新機制招式）
import './effects/cards/m7_wave3'; // v6.672 M7「波導探求者」批次3（主動特性、訓練家、血紅恐懼）
import './effects/cards/svi_wave1'; // v6.616 SVI「Trianers Camp」招式實裝（6 招，全部純類推既有中央 helper）
// ══════════════════════════════════════════════════════════════════════════════
// ⭐ v6.345 M6a 批次5 —— 牌庫／手牌／棄牌區操作的中央出口
//   （BRIEF §2 Rule 38：同一個判準只能有一份；卡檔只負責「哪一張卡用哪一支」。）
// ══════════════════════════════════════════════════════════════════════════════

/** 「將自己的牌庫上方 N 張卡丟棄」的唯一一份判準；回傳被丟掉的那幾張（給後續還要挑的卡用）。 */
function millSelfTopCards(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>, n: number, label: string,
): { state: GameState; taken: CardInstance[] } {
  const p = state.players[aIdx];
  // ⚠ 牌庫不足 N 張時丟到沒有為止（slice 自然截斷），不可當掉。
  if (p.deck.length === 0) return { state: addLog(state, `${label}：自己牌庫為空`, aIdx), taken: [] };
  const taken = p.deck.slice(0, n);
  const s = updatePlayer(
    addLog(state, `${label}：自己牌庫上方 ${taken.length} 張丟入棄牌區：${joinCardNames(taken, pool)}`, aIdx),
    aIdx,
    pl => ({ ...pl, deck: pl.deck.slice(taken.length), discard: [...pl.discard, ...taken] }),
  );
  return { state: s, taken };
}

/**
 * 「將自己的牌庫上方 N 張卡丟棄，從其中選擇 1 張卡，在給對手看過後加入手牌。」
 * 使用者：莫魯貝可｜選點心（M6a 052）。
 * ⚠ 丟棄與挑選是**兩段**：先真的丟進棄牌區（公開可見），再從「剛丟的那幾張」挑。
 *   ⇒ picker 的候選必須用 validIids 綁死在剛丟的那幾張，不能讓玩家從整個棄牌區挑。
 * ⚠ 這幾張已經攤開＝**已知資訊**，卡面又是「選擇1張」（沒有「最多／任意」）⇒ minCount = 1。
 *   （對照 v6.104：那條「minCount 必須永遠 0」只適用於**牌庫**搜尋，牌庫是隱藏資訊。）
 * ⚠ 「在給對手看過後加入手牌」＝公開揭示 ⇒ 共用 'discard-to-hand' resolver（它會 addLog 卡名）。
 */
export function millSelfThenPickOneToHandPost(n: number, label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const r = millSelfTopCards(state, aIdx, pool, n, label);
    if (r.taken.length === 0) return r.state;
    const validIids = r.taken.map(c => c.iid);
    const s = addLog(r.state, `${label}：從剛丟棄的 ${r.taken.length} 張中選 1 張，在給對手看過後加入手牌`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Any', minCount: 1, maxCount: 1,
      effectKey: 'discard-to-hand',
      params: { validIids, titleOverride: `${label}：從剛丟棄的 ${r.taken.length} 張中選 1 張加入手牌` },
    });
  };
}

/**
 * 「從自己的牌庫**任意選擇** N 張卡加入手牌。並且重洗牌庫。」
 * 使用者：索財靈｜走個夠（M6a 067，擲幣正面才發動）。
 * ⭐⭐ v6.126 官方裁定（PTCG_RULES.md L1454 親送無人機／L1708 仙后／L2333 君主蛇ex｜青草命令／
 *   L1373 呆呆王ex｜才智頭擊）：從牌庫「任意選擇」（**無類別限定**）**不可以 1 張都不選**
 *   ⇒ minCount = N（牌庫非空就一定找得到「任意 1 張」，不適用官方 fail-to-find）。
 *   ⚠ 對照：**帶條件**的搜尋（找寶可夢卡／能量卡…）走 deckSearchToHandPost，那支 minCount = 0。
 * ⚠ 卡面**沒有**「在給對手看過後」⇒ 私下揭示（privateReveal，對手只看到張數）。
 */
export function deckSearchAnyToHandPost(n: number, label: string): AttackPostFn {
  return (state, aIdx) => {
    const p = state.players[aIdx];
    if (p.deck.length === 0) return addLog(state, `${label}：牌庫為空`, aIdx);
    const pick = Math.min(n, p.deck.length);
    const s = addLog(state, `${label}：從牌庫任意選擇 ${pick} 張卡加入手牌（並且重洗牌庫）`, aIdx);
    return withPending(s, {
      type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Any', minCount: pick, maxCount: pick,
      effectKey: 'search-to-hand-reshuffle',
      params: { privateReveal: true },
    });
  };
}

/**
 * 「從自己的棄牌區選擇（predicate）合計最多 N 張，在給對手看過後放回牌庫並重洗。」
 * 使用者：帝牙盧卡｜反轉時間（M6a 082，寶可夢卡與基本能量卡**合計**最多 3 張）。
 * ⚠ 「合計」＝**一個** picker、兩種卡型混選、總數上限 N（不是開兩個 picker）
 *   ⇒ filter 用既有的混選述詞 'PokemonOrBasicEnergy'（selection-filter.ts 已收錄）。
 * ⚠ 共用既有 'sacred-ash-discard-to-deck' resolver（聖灰 I 同措辭）；它已在
 *   scripts/test-v6125-optional-picker-skip.mjs 的 MANDATORY_BY_SITE_RULE 裡
 *   （棄牌區＝已知資訊，純「最多N張」措辭依 2026-08-07 站長裁定維持必選 ≥1 的站規；
 *    minCount 0 是「候選可能為空」的技術性設定）。
 * ⚠ 回牌庫的卡由 resolver 統一 toBareCard 裸化（v5.705 契約）。
 */
export function discardSearchToDeckPost(
  max: number, filter: string, label: string, predicate: (c: Card) => boolean,
): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const cand = p.discard.filter(c => { const card = pool.get(c.cardId); return !!card && predicate(card); });
    if (cand.length === 0) return addLog(state, `${label}：棄牌區沒有可選的卡`, aIdx);
    const maxN = Math.min(max, cand.length);
    const s = addLog(state, `${label}：從棄牌區選最多 ${maxN} 張，在給對手看過後放回牌庫並重洗`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter, minCount: 0, maxCount: maxN,
      effectKey: 'sacred-ash-discard-to-deck',
      params: { label, validIids: cand.map(c => c.iid), allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0
    });
  };
}

/**
 * 「從自己的棄牌區選擇最多 N 張（predicate）寶可夢卡，放置於備戰區。」
 * 使用者：刺龍王ex｜王之號召（H，【水】）／暴飛龍ex｜轟鳴呼聲（M6a 088，【龍】）—— 逐字同措辭。
 * ⚠ 備戰上限一律走 getOwnBenchLimit（零之大空洞＋太晶＝8），禁硬編 5；
 *   放場的實例一律過 placedBenchInstance（resolver 內，裸化＋justPlaced）。
 * ⚠ 備戰區已滿／棄牌區沒有符合條件的卡 ⇒ 只寫 log 不開 picker（避免空視窗＝體感沒發動）。
 */
export function discardPokemonToBenchPost(
  max: number, label: string, predicate: (c: Card) => boolean, targetDesc: string,
): AttackPostFn {
  return (state, aIdx, pool) => {
    const p = state.players[aIdx];
    const limit = getOwnBenchLimit(state, aIdx, pool);
    if (p.bench.length >= limit) return addLog(state, `${label}：備戰區已滿`, aIdx);
    const cand = p.discard.filter(c => {
      const card = pool.get(c.cardId);
      // ⭐v6.634：改走中央 canEffectPlaceOnBench（海豚俠ex｜全能靈魂不可以被放上備戰區；刺龍王ex｜王之號召選【水】時會碰到）
      return canEffectPlaceOnBench(card) && predicate(card!);
    });
    if (cand.length === 0) return addLog(state, `${label}：棄牌區無${targetDesc}`, aIdx);
    const slots = Math.min(max, limit - p.bench.length, cand.length);
    const s = addLog(state, `${label}：從棄牌區選最多 ${slots} 張${targetDesc}放備戰`, aIdx);
    return withPending(s, {
      type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
      filter: 'Pokemon', minCount: 0, maxCount: slots,
      effectKey: 'bench-from-discard-samename',
      params: { validIids: cand.map(c => c.iid), targetName: targetDesc, label, allowSkipZero: true },   // ⭐v6.771 招式「選擇最多」可以選 0
    });
  };
}

/**
 * 「對手將對手自己的手牌全部放回牌庫並重洗。然後，對手從牌庫抽出 N 張卡。」
 * 使用者：滑滑小子｜挑毛病（M6a 078）。
 * ⚠ 與 bothReturnHandAndDrawPost 的差別：只作用在**對手**一側（卡面主詞是「對手」）。
 * ⚠ 這是**玩家層級**效果（不作用於某隻寶可夢）→ **不**過 canApplyEffectToTarget
 *   （v5.929 背蓋化石誤擋玩家層級 lock 的教訓）。
 * ⚠ 對手牌庫不足 N 張時抽到沒有為止（drawCards 內部 Math.min），不可當掉。
 */
export function oppReturnHandAndDrawPost(n: number, label: string): AttackPostFn {
  return (state, aIdx) => {
    const oIdx = (1 - aIdx) as 0 | 1;
    const st = addLog(state, `${label}：對手手牌放回牌庫重洗`, aIdx);
    return drawCards(returnHandToDeck(st, oIdx), oIdx, n, actual => `${label}：對手抽 ${actual} 張`);
  };
}

/**
 * 「查看對手的手牌，從其中選擇 1 張（predicate）卡，放回對手的牌庫下方。」
 * 使用者：伊布｜叼去藏（M6a 094，物品卡）。
 * ⚠⚠ Check T：picker **之前**不可以用公開 log 印出對手手牌內容 —— 一律 addPrivateLog
 *   （actor 私訊看得到卡名、公開訊息只有張數）。v5.877 突刺目光／舌引 的 view-leak 事故，
 *   scripts/test-peek-view-leak-inline.mjs 在守這條。
 * ⚠ 「查看對手的手牌」是**無條件**的玩家權益：就算對手手牌裡沒有符合條件的卡，
 *   仍要讓玩家看完整副手牌（開 maxCount 0 的純檢視 picker，與 能量撢子 同一種做法）。
 * ⚠ 卡面「選擇1張」沒有「最多／若希望」⇒ 有候選時 minCount = 1（必選）。
 * ⚠ 「放回牌庫**下方**」沒有「重洗」⇒ 走中央 deckWithCardsToBottom 的 'keep-order'（v6.124）。
 * ⭐v6.349 能量撢子（Item，能量卡版）已一併收斂進來（items_misc.ts 的 reg）：
 *   官方判準（`PTCG RULES/PTCG_RULES.md`）與站上定論一致 ——「選擇1張」＝必選（minCount 1），
 *   「可以選擇／最多N張／任意數量」才可選 0；找不到符合條件的卡則自然無事可做（§ 查看牌庫
 *   沒有「寶可夢道具」⇒ 洗切牌庫結束招式；墓仔狗｜黃泉散步 對手沒有支援者 ⇒ 查看後結束）。
 *   兩張卡的卡面除了「能量卡／物品卡」四個字以外**逐字相同** ⇒ 判準相同，不該一個必選一個可選 0。
 *   ・原 effectKey 'energy-duster-pick' 已從 selection-ui 的 OPTIONAL 白名單移除（已成死條目）；
 *     但 **regR 仍保留為相容別名**（見下方），部署瞬間停在舊 pending 的玩家才不會卡死。
 *   ・predicate 用 `supertype === 'Energy'`（含特殊能量）—— 官方 Q&A：
 *     「使用物品卡『能量撢子』時，可以選擇對手手牌中的『特殊能量卡』嗎？ A: 可以。」
 */
export function peekOppPickToDeckBottomPost(
  filter: string, label: string, predicate: (c: Card) => boolean, targetDesc: string,
): AttackPostFn {
  return (state, aIdx, pool) => {
    const dIdx = (1 - aIdx) as 0 | 1;
    const oppHand = state.players[dIdx].hand;
    if (oppHand.length === 0) return addLog(state, `${label}：對手手牌為空`, aIdx);
    const handNames = oppHand.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    const s = addPrivateLog(state,
      `${label}：查看對手手牌（${oppHand.length} 張）— ${handNames}`,
      `${label}：查看對手手牌（${oppHand.length} 張）`,
      aIdx);
    const validIids = oppHand
      .filter(c => { const card = pool.get(c.cardId); return !!card && predicate(card); })
      .map(c => c.iid);
    if (validIids.length === 0) {
      return withPending(addLog(s, `${label}：對手手牌無${targetDesc}（僅查看）`, aIdx), {
        type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: dIdx,
        minCount: 0, maxCount: 0, filter,
        effectKey: 'peek-pick-to-deck-bottom',
        params: { validIids: [], label, targetDesc,
                  titleOverride: `${label}：查看對手手牌（無${targetDesc}可選，確認後結束）` },
      });
    }
    return withPending(addLog(s, `${label}：選 1 張${targetDesc}放回對手的牌庫下方`, aIdx), {
      type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: 1, filter,
      effectKey: 'peek-pick-to-deck-bottom',
      params: { validIids, label, targetDesc,
                titleOverride: `${label}：選 1 張${targetDesc}放回對手的牌庫下方` },
    });
  };
}
export function peekPickToDeckBottomResolve(
  st: GameState, idx: 0 | 1, iids: string[],
  params: Record<string, unknown> | undefined, pool: Map<string, Card>,
): GameState {
  const label = (params?.label as string) ?? '叼去藏';
  const dIdx = (1 - idx) as 0 | 1;
  // v6.009：resolver 自行 re-validate client 傳來的 iids（候選集合以 params.validIids 為準）。
  const valid = (params?.validIids as string[] | undefined) ?? [];
  const pickIid = iids.find(i => valid.includes(i));
  if (!pickIid) return addLog(st, `${label}：未選擇任何卡`, idx);
  const inst = st.players[dIdx].hand.find(c => c.iid === pickIid);
  if (!inst) return addLog(st, `${label}：對手手牌中找不到所選卡`, idx);
  const name = pool.get(inst.cardId)?.name ?? '?';
  // 揭示：卡面「查看對手的手牌」⇒ 被放回的那一張雙方都明知 → 公開 log（與 奧爾迪加 同一條判準）。
  const s = addLog(st, `${label}：將對手的「${name}」從手牌放回牌庫下方`, idx);
  return updatePlayer(s, dIdx, p => ({
    ...p,
    hand: p.hand.filter(c => c.iid !== pickIid),
    // 卡面「放回對手的牌庫下方」沒有「重洗」→ keep-order（v6.124 中央管線）。
    deck: deckWithCardsToBottom(p.deck, [inst], 'keep-order'),
  }));
}
regR('peek-pick-to-deck-bottom', peekPickToDeckBottomResolve);
// ⚠⚠ v6.349 舊 key，相容用，**不可刪**（BRIEF 紀律 A）：能量撢子在 v6.349 之前用
//   'energy-duster-pick'，pendingSelection 是存在對戰狀態裡的 —— 部署那一瞬間若有玩家正停在
//   舊 key 的選擇視窗，新版找不到 resolver ⇒ 那一局卡死。
//   舊 pending 的 params 只有 { validIids, titleOverride }（沒有 label/targetDesc）⇒ 這裡補上
//   label，讓舊視窗解掉時 log 仍寫「能量撢子」而不是 fallback 的「叼去藏」。
regR('energy-duster-pick', (st, idx, iids, params, pool) =>
  peekPickToDeckBottomResolve(st, idx, iids, { label: '能量撢子', ...(params ?? {}) }, pool));


/**
 * ⭐v6.346 中央出口：「將這隻寶可夢的特殊狀態全部恢復。」（主詞＝出招的自己）
 *
 * 卡面逐字（台灣官方 static/cards，attacks[].effect）：
 *   M6a 040/103            皮卡丘｜吹吹風    「將這隻寶可夢的特殊狀態全部恢復。」
 *   MC 071 / SV10 012・111 奧利瓦ex｜芳香射擊「將這隻寶可夢的特殊狀態全部恢復。」（逐字相同）
 *
 * ⚠⚠ 特殊狀態是**三槽制**（status / secondaryStatus / tertiaryStatus，v4.965／v5.295／v5.728）
 *   ⇒「全部恢復」必須三槽都清。mega_decks 原本的本地實作只清 status 主格，
 *     雙／三重狀態（灼傷＋混亂、睡＋毒＋燒）會殘留 —— 本版收斂到這一支並一併修正。
 * ⚠ 主詞是「這隻寶可夢」＝出招的自己、而且對自己有利 ⇒ **不**過 canApplyEffectToTarget
 *   （免疫閘是擋「對手施加的效果」；v5.929 背蓋化石誤擋自身／玩家層級效果的教訓）。
 * ⚠ 與 clearActiveEffects（離場清旗標）不同：那一支是換場／回手時清跨回合 debuff，不是這個。
 */
export function selfClearAllStatusPost(label: string): AttackPostFn {
  return (state, aIdx, pool) => {
    const att = state.players[aIdx].active;
    if (!att) return state;
    if (!att.status && !att.secondaryStatus && !att.tertiaryStatus) {
      return addLog(state, `${label}：這隻寶可夢沒有特殊狀態`, aIdx);
    }
    const name = pool.get(att.cardId)?.name ?? '?';
    return updatePlayer(
      addLog(state, `${label}：${name} 的特殊狀態全部恢復`, aIdx),
      aIdx,
      p => (p.active
        ? { ...p, active: { ...p.active, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined } }
        : p),
    );
  };
}
