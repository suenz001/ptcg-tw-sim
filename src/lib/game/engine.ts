/**
 * PTCG 對戰引擎 — 核心純函式
 *
 * 所有函式都是純函式：接收舊 state 回傳新 state，不做任何副作用。
 * 這讓引擎可以：
 *   - 單元測試
 *   - 動作日誌回放
 *   - M3 多人連線時只需傳送動作序列
 */

import { attackGateMatches, attackGateAllows, attackNeedsGateFlip } from './attack-gate';   // ⭐v6.595 出招前擲幣判定與兩步出招
import { promoteWaitSeat } from './modal-slots';   // ⭐v6.539 雙方同時補位的順序（leaf，唯一判準）
import { quickRhythmUsable, bigWingUsable, toolAttackUsableBy, abilityDeckUsable, stadiumDeckUsable } from './usable-gates'; // ⭐v6.528 快節奏／大飛翅 gate 唯一判準（leaf）
import { ancientKey, isPlayerLevelAttackOnCooldown } from './player-attack-cooldown';   // ⭐v6.435 leaf（玩家層級冷卻唯一判準）
import { modalChoicePayloadValid, selectionAllowsCancel } from './selection-ui';   // >>> v6331-modal-choice-payload-import（v6.523 加 selectionAllowsCancel）
import type { Card, EnergyType, Attack } from '$lib/cards/types';
// v5.988：平穩境地述詞改從 v3001 既有安全 import 取得(移除此處早期反向 import 卡檔 v3080，杜絕 module-init TDZ)
import { BENCH_SCRUB_LOCK_FLAGS, OPP_ATTACK_DEBUFF_FLAGS, isAttackNameBlocked } from './instance-flags';
// ⭐v6.214③ 伺服器單一時鐘（leaf 模組，零 import ⇒ 不可能參與循環 import；沒同步過回 null）
import { serverNowOrNull, gameClockNow } from './server-clock';   // ⭐v6.565 gameClockNow：對戰計時／紀錄時間戳用遊戲時鐘
import type {
  GameState, GameAction, CardInstance,
  PlayerState, PendingSelection, LogEntry, TurnPhase, GamePhase, ActionRecord, TurnActionLog} from './types';
import { RULE_BOX_SUBTYPES } from './types';
// v6.018 批5：4 卡片述詞 helper + ZH_ENERGY_TYPE 下沉 selection-filter.ts（解循環）；engine re-export 給既有 importer
import { isBasicPokemonCard, isBasicPokemonOnField, isRulePokemon, isPokemonExCard, isRuleBoxExOrV, isBasicEnergyOfType, getBasicEnergyType, isMegaExCard, ZH_ENERGY_TYPE, evaluateSelectionFilter, isKnownSelectionFilter, sanitizeSelectionSet, isGroupsFilter } from './selection-filter';
// v6.176：場上目標型 picker 的候選述詞（UI 與中央消毒閘共用同一份，見 selection-candidates.ts）
import { fieldPickerBaseIids, FIELD_TARGET_PICKER_TYPES, handDiscardCandidates, damageDistributeCandidates } from './selection-candidates';
export { isBasicPokemonCard, isBasicPokemonOnField, isRulePokemon, isPokemonExCard, isRuleBoxExOrV, isBasicEnergyOfType, getBasicEnergyType };
import {
  TRAINER_EFFECTS, RESOLVERS, ATTACK_PRE, ATTACK_POST, ABILITY_EFFECTS, canPlayTrainer,
  PASSIVE_DAMAGE_REDUCE, PASSIVE_IMMUNITY, PASSIVE_RETALIATION, PASSIVE_ATTACK_BONUS, PASSIVE_ATTACK_NO_STACK,
  collectPassiveAttackBonuses,   // v6.258 攻擊方被動加成唯一 dispatch
  PASSIVE_DAMAGE_REDUCE_COND, passiveReduceAppliesAtLocation, passiveReduceBlockedByAttackerImmunity,
  PASSIVE_DAMAGE_REDUCE_BY_ATTACKER, PASSIVE_COIN_AVOID, PASSIVE_KO_RETALIATION, PASSIVE_ON_KO,
  koVictimAbilityPrizeAdjust,  // ⭐v6.259 被 KO 者自身特性的獎賞張數修正（願增猿ex｜鬆口氣）
  koDefenderSidePrizeModifiers, koPrizeFormulaLog,  // ⭐v6.471 KO 獎賞防守方側修正中央管線（張數與 log 同一份資料）
  PASSIVE_ON_DAMAGED, ON_DAMAGED_TOUCH, PASSIVE_PREVENT_PRIZE, PASSIVE_ATTACKER_BUFF,
  // >>> v6407-engine-imports
  flushAttackEnergyPayment,                   // ⭐⭐⭐v6.407 自身能量付出：登記後的單點執行
  // <<< v6407-engine-imports
  // >>> v6347-engine-imports
  countEnergyTypeBloomAware,                  // ⭐v6.347 一長再長：「6個以上【草】能量」host-aware 個數
  countEnergyTypeHostAware,                   // ⭐v6.385b 大師工藝：【鬥】能量**個數**（同一支中央述詞）
  isM6aWingAbility, m6aWingAbilityReady,      // ⭐v6.347 三神鳥羽擊：唯一可用性述詞（與 regAByName 共用）
  // <<< v6347-engine-imports
  // >>> v6350-engine-imports
  ATTACK_USE_PRECONDITION,                    // ⭐v6.350 per-attack 使用前提（本檔兩處共用同一份）
  // <<< v6350-engine-imports
  TOOL_HP_BONUS, TOOL_ATTACK_BONUS, TOOL_DEFENSE_REDUCE_BY_TYPE, TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY,
  TOOL_DEFENSE_REDUCE_BY_ATTACKER_CARD,  // v6.072 訂製背心（依攻擊方卡片減傷）
  TOOL_ON_KO, TOOL_PRIZE_BONUS, TOOL_ON_DAMAGED,   // v6.522：TOOL_PREVENT_KO 只在 effects applyPreventKo 用
  TOOL_FIRE_AFTER_ATTACK_EFFECT,   // v6.215 官方序：招式效果 → 道具（延後觸發名單）
  TOOL_ON_KO_MIRRORED_FROM_DAMAGED,   // ⭐v6.490
  PENDING_REFRESH_ON_POP,          // v6.215 佇列取出時重算 picker params
  hasFlowerVeil,
  // v5.186：抵抗之幕 attack-time snapshot 仿 v3.892 花之帷幔 pattern
  hasRocketVeil,
  // v5.237：球形盾牌 attack-time snapshot 同 pattern
  hasBugAegislashShield,
  TOOL_RETREAT_MOD, TOOL_BOTH_SIDES_RETREAT_PLUS,
  TOOL_END_TURN_DISCARD,
  ABILITY_RETREAT_MOD,
  FREE_RETREAT_BASIC_ABILITY_NAMES,  // v6.070 天空徑線/棉花搬運（撤退費歸零・【基礎】限定）
  BENCH_PLACE_TRIGGERS, JAMMING_TOWER_STADIUMS, ROCKET_WATCHTOWER_STADIUMS, BENCH_PROTECTION_STADIUMS,
  SPECIAL_ENERGY_HP_BONUS, SPECIAL_ENERGY_RETREAT_MOD,
  SPECIAL_ENERGY_STATUS_IMMUNE, SPECIAL_ENERGY_ON_DAMAGED,
  OPP_ENERGY_ATTACH_PASSIVE,
  fireOnHandEnergyAttached,
  clearActiveEffects,
  clearFestivalVenueProtectedStatuses,
  clearSpecialEnergyProtectedStatuses,
  hasFairyZoneField,
  getEffectiveWeaknessType,
  getAttackerEffectiveTypes,
  getEffectivePokemonTypes,   // v6.206 中央「場上有效屬性」述詞
  hasEffectivePokemonType,    // v6.207 同上（單一屬性版）
  // >>> v6402-engine-imports
  fieldPokemonHasType,            // ⭐v6.402 場上屬性比對唯一入口（呼叫端免自己 pool.get）
  punkHelmetReflectDamageFor,     // ⭐v6.402 龐克頭盔唯一判準
  toolDefenseByTypeApplies,       // ⭐v6.402 屬性條件型防禦道具唯一判準
  luxuryBombGateOk,               // ⭐v6.402 豪邁炸彈唯一 gate
  fieldOwnerIdxOf,                // ⭐v6.402 inst 在誰的場上（唯一一份推導）
  fieldSlotOf,                    // ⭐v6.402 inst 在誰的場上＋哪個位置（同上，含 loc）
  specialEnergyHolderCtx,         // ⭐v6.402 特殊能量 holder gate 脈絡的唯一建構點
  // <<< v6402-engine-imports
  applyBenchPlaceSideEffects,
  getKyuremElectroplasmaEffectiveCost,
  getOctopusTentacleEffectiveCost,
  getUrsalunaBloodMoonEffectiveCost,
  getDecidueyeSnipeEffectiveCost,
  isCostModifierAbilityEffective,
  getCorphishPreparationEffectiveCost,
  getSkeledirgeRowdyContestEffectiveCost,
  getAzumarillSparkleSplashEffectiveCost,
  getSonidoTuningResonanceEffectiveCost,
  // v4.976: 鐵螯龍蝦|反撲剪 cost reduction helper
  getIronCrabCounterClipEffectiveCost,
  isLazyTraitBlockingAttack,
  hasShellinkEvolveBypass,
  isAllPowerSoulBlocked,
  COIN_PREVENT_KO_ABILITIES, preventKoCandidates, preventKoOrderDecision, applyPreventKo,
  flipCoinsWithLog,
  hasBloomOnField,
  promptPlayAbilities,
  ON_PLAY_FROM_HAND_ABILITIES,
  ON_EVOLVE_FROM_HAND_ABILITIES,
  wouldNeutralCenterBlock,  // v3.67 中立中心 stadium damage block
  applyInherentRetaliation,  // v5.494 化石卡面內建受傷反擊
  blockedRetaliationNames, blockedRetaliationLog,  // ⭐v6.427 擋下反擊時的 log（唯一一份）
  // >>> v6352-field-wide-retal-import
  fireFieldWideRetaliation,  // ⭐v6.352 field-wide 受傷反擊中央管線（怨恨旋渦／群聚反擊）
  ANYWHERE_RETALIATION,      // ⭐v6.534 備戰受傷（狙擊）也會觸發的受傷反擊（快掃拳返）
  // <<< v6352-field-wide-retal-import
  // >>> v6357-field-wide-retal-snapshot-import
  snapshotFieldWideRetalHolders,  // ⭐v6.357 站長裁定 C-7：field-wide 反擊「宣告當時」持有者快照
  // <<< v6357-field-wide-retal-snapshot-import
  // >>> v6353-weakness-multiplier-import
  weaknessMultiplier,  // ⭐v6.353 弱點**倍率**中央述詞（甜甜螢｜絕佳費洛蒙 ×3）
  // <<< v6353-weakness-multiplier-import
  // >>> v6408-attacker-bonus-import
  applyAttackerActiveDamageBonuses,   // ⭐⭐⭐v6.408 攻擊方加成收斂成一份（原本 engine 這裡還有第二份 inline）
  // <<< v6408-attacker-bonus-import
} from './effects';
import {
  steelixPalaceReduce,
  bronzongShelterReduce,
  gearCoatingReduce,
  curlWallReduce,
  shieldFossilGuardReduce,   // v6.206 陳舊的盾甲化石｜盾之守護
} from './effects/cards/v2999_g3_wave1';
// v3.0 Group 3 Wave 2 helpers
import {
  magmarFlowingBurnBonus,
  isBasicWaterEnergy,
  canRelicanthDiverCatchTrigger,
  canTogekissMiracleKissTrigger,
  hasMeloettaExDebut,
  FIRST_TURN_USABLE_ATTACKS,
  magearnaAutoHealAmount,
  applyHandAttachReactions,   // ⭐v6.540 從手牌附能的反應順序（唯一入口）
} from './effects/cards/v3000_g3_wave2';
// v3.08 Deferred Wave C helpers — 古空棘魚｜潛入記憶（進化前招式擴展）
import {
  hasArchaeoglobinDiveMemory,
  getAttacksFromEvolvedFromStack,
} from './effects/cards/v3080_deferred_wave_c';
import { isImmuneToOppSupporterFromHand as _v6532ImmuneOppSupporter } from './effects';   // ⭐v6.532 霍米加的演奏（經 effects.ts 轉接：engine→卡檔反向 edge 白名單只准縮，anti-pattern-lint O）

// >>> v6532-homika-immune
/**
 * ⭐v6.532 霍米加的演奏「在下個對手的回合，對手的【中毒】的寶可夢無法撤退」的唯一判準（RETREAT／getRetreatCost／getRetreatBlockReason 三處共用）。
 *   斧牙龍｜緊張感等「對手從手牌使出支援者卡時，這隻寶可夢不會受到那個效果的影響」⇒ 那隻中毒了照樣可以撤退。
 *   旗標值 'as-attack-effect'（靈怪變化／相仿秀作為招式的效果使出）⇒ 免疫不適用。
 */
export function homikaPoisonRetreatLocked(state: GameState, pIdx: 0 | 1, pool: Map<string, Card>): boolean {
  const p = state.players[pIdx];
  const a = p?.active;
  if (!p?.cantRetreatIfPoisonedThisTurn || !a) return false;
  if (!(a.status === 'poisoned' || a.secondaryStatus === 'poisoned' || a.tertiaryStatus === 'poisoned')) return false;
  if (p.cantRetreatIfPoisonedThisTurn === 'as-attack-effect') return true;
  return !_v6532ImmuneOppSupporter(state, pIdx, a, pool);
}
// <<< v6532-homika-immune

// v2.341：鐵荊棘ex SV5a 033/066｜初始化
// 「只要這隻寶可夢在戰鬥場上，雙方場上『擁有規則的寶可夢』（『未來』寶可夢除外）的特性全部消除。」
// 實作：使用 Rule Box 檢查（isRuleBox）遮蔽任意特性的發動。
// 觸發時機：在 engine.ts USE_ABILITY handler 的 ability 後檢查。
function isInitializeBlocking(
  state: GameState,
  targetPoke: CardInstance,
  pool: Map<string, Card>,
  // ⭐v6.254：光之翼（超級皮可西ex）豁免「對手的寶可夢特性」型消除源所需的 holder 脈絡。
  //   選填 —— 不給就退回 v6.253 行為（不豁免），舊 caller byte-identical。
  holderOwnerIdx?: 0 | 1,
  holderLocation?: 'active' | 'bench',
): boolean {
  // v5.528：收斂至中央 isInitializeNullified（v3001）— rule-box + 「未來」除外 + 任一方戰鬥場有「初始化」
  //   的判定只維護在一處，避免各發動點散裝重複（USE_ABILITY / BENCH_PLACE / promptPlayAbilities /
  //   getUsableAbilities / 被動套用點 全部走同一函式）。保留本 wrapper 名稱與 caller 的清楚 log。
  return isInitializeNullified(state, pool.get(targetPoke.cardId), pool, targetPoke, holderOwnerIdx, holderLocation);
}

// ── 阻礙之塔（阻礙道具發動）── 輔助判定 ──────────────────────────────────────
// 當場上活動場地卡為 JAMMING_TOWER_STADIUMS 所列競技場卡時，雙方所有【道具】不發動效果。
// 這個閘門會包在所有 TOOL_* 查找上，讓道具的 HP 加成、攻擊 +N、退避減免等全部失效。
export function isToolsJammed(state: GameState, pool: Map<string, Card>): boolean {
  const s = state.activeStadium;
  if (!s) return false;
  const card = pool.get(s.cardId);
  if (!card) return false;
  return JAMMING_TOWER_STADIUMS.has(card.name);
}

// v2.322：蓋諾賽克特｜ACE消弭 — 若對手場上有蓋諾賽克特且附有寶可夢道具，
//   則當前玩家不能從手牌使出 ACE SPEC 卡。
// 卡面（SV6a 040/064 蓋諾賽克特，H 標）：「若這隻寶可夢附有『寶可夢道具』卡，
//   則對手無法從手牌使出『【ACE SPEC】』卡。」
// ⭐v6.200：改 export —— 手牌可用操作的中央述詞（hand-card-ops.ts）要用同一份，
//   避免 UI 端再鏡射一份 aceCancelActiveLocal（那是第二份，會漂移）。
// ⭐⭐⭐v6.201：**這是持有者自己的 passive 特性**，原本只比對特性名，
//   從來沒問過「這個特性此刻有沒有被消除」（v6.196 那一族的漏網）。
//   已用 harness 重現：對手戰鬥場的蓋諾賽克特被 招式版「暗夜羽擊」(abilityNullifiedThisTurn)
//   或 振翼髮｜暗夜羽擊 passive 消除特性後，ACE SPEC 仍然打不出來。
//   ⇒ 改走 v6.196 建立的中央 helper hasEffectiveAbilityByInst（不另建第四份）。
//   ⚠ 蓋諾賽克特 stage=Basic、pokemonType=Metal ⇒ 傳說的熔岩洞（只消除進化寶可夢）
//     與 火箭隊的監視塔（只消除【無】）本來就不適用；真正會踩到的是暗夜羽擊那兩條路徑。
export function isAceCancelActive(state: GameState, playerIdx: 0 | 1, pool: Map<string, Card>): boolean {
  const oppIdx = (1 - playerIdx) as 0 | 1;
  const opp = state.players[oppIdx];
  const allOpp = [...(opp.active ? [opp.active] : []), ...opp.bench];
  return allOpp.some(pk => {
    const c = pool.get(pk.cardId);
    if (!c) return false;
    // 必須是蓋諾賽克特（非 ex 版本）且有**此刻生效的** ACE消弭 特性
    if (c.name !== '蓋諾賽克特') return false;
    if (!hasEffectiveAbilityByInst(state, oppIdx, pk, pool, 'ACE消弭')) return false;
    // 必須附有寶可夢道具（且道具未被阻礙之塔無效化 → 阻礙之塔只無效道具效果，不影響特性判定）
    return !!pk.toolAttached || !!(pk.extraTools && pk.extraTools.length > 0);
  });
}

// ── v2.136 零之大空洞：備戰位上限 ──────────────────────────────────────────────
// 場上活動場地卡為「零之大空洞」且自己場上有「太晶」寶可夢時，該玩家備戰可放 8 隻；
// 場地離場 / 失去太晶 → enforceBenchLimit 自動丟備戰至 5。
// 太晶判定：card.tags?.includes('太晶')（v2.48 scraper 把太晶從 attacks 抽到 tags）。
export function getBenchLimit(state: GameState, idx: 0 | 1, pool: Map<string, Card>): number {
  const s = state.activeStadium;
  if (!s) return 5;
  const stadiumCard = pool.get(s.cardId);
  if (stadiumCard?.name !== '零之大空洞') return 5;
  const player = state.players[idx];
  const all = [player.active, ...player.bench].filter((c): c is CardInstance => !!c);
  const hasTera = all.some(c => pool.get(c.cardId)?.tags?.includes('太晶'));
  return hasTera ? 8 : 5;
}

/**
 * v5.055：透過 iid 在 player 的所有 zone（hand/active/bench/discard/deck）找對應 CardInstance，
 * 回傳 cardId 給對手回合動作 panel 用。找不到回 null（不應該發生，但 safety net）。
 */
function findCardIdByIid(state: GameState, idx: 0 | 1, iid: string | undefined | null): string | null {
  if (!iid) return null;
  const p = state.players[idx];
  const all: CardInstance[] = [
    ...(p.hand ?? []),
    ...(p.active ? [p.active] : []),
    ...(p.bench ?? []),
    ...(p.discard ?? []),
    ...(p.deck ?? []),
    ...(p.prizes ?? []),
  ];
  return all.find(c => c.iid === iid)?.cardId ?? null;
}

/**
 * v5.055：把單一 ActionRecord push 到 player.currentTurnActions buffer。
 * 不可變 — 回傳新 state（GameState 是 immutable）。
 */
function pushCurrentTurnAction(state: GameState, idx: 0 | 1, rec: ActionRecord): GameState {
  if (!rec.cardId) return state;
  const players = [...state.players] as [PlayerState, PlayerState];
  const p = players[idx];
  players[idx] = {
    ...p,
    currentTurnActions: [...(p.currentTurnActions ?? []), rec],
  };
  return { ...state, players };
}

/**
 * v5.055：applyAction wrapper — 比對 before/after state，依 action.type 自動 push
 * 對應的 ActionRecord 到 currentTurnActions。只記錄 7 類玩家主動動作（MVP scope）。
 * Rule 9（特性 gate）: 只在 phase === 'playing' 且 state 真的變了才記錄。
 */
function recordTurnAction(
  before: GameState,
  after: GameState,
  action: GameAction,
  pool: Map<string, Card>,
): GameState {
  // state 沒變 = action failed / gate 擋住 → 不記錄
  if (before === after) return after;
  if (after.phase !== 'playing') return after;
  // >>> v6517-attack-reject-identity
  // ⭐v6.517 只差內部簿記欄位（攻擊開頭清掉的 KO 快照）也算「沒變」：
  //   上一次攻擊留下快照時，下一次被退回的攻擊仍會換新物件 ⇒ 用「除了簿記欄位，其餘欄位都是同一個參照」判定。
  {
    const BOOKKEEPING = new Set(['_koDefenderSnapshot']);
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    let onlyBookkeeping = true;
    for (const k of keys) {
      if (BOOKKEEPING.has(k)) continue;
      if ((before as unknown as Record<string, unknown>)[k] !== (after as unknown as Record<string, unknown>)[k]) { onlyBookkeeping = false; break; }
    }
    if (onlyBookkeeping) return after;
  }
  // <<< v6517-attack-reject-identity
  const aIdx = before.activePlayerIndex;

  let rec: ActionRecord | null = null;
  // v5.892：記下「本 action 從手牌打出的那張卡的 iid」。用於 recordDiscardDiff 精準去重
  //   （trainer 打出即自棄是同一實體卡 iid、同一 applyAction），取代原本「用 cardId 跨整個回合去重」
  //   的舊做法——舊做法會誤抑制「本回合打過同 cardId、之後真的又棄掉另一張同 cardId 卡」的棄牌顯示。
  let justPlayedIid: string | undefined;

  if (action.type === 'PLAY_TRAINER') {
    const cardId = findCardIdByIid(before, aIdx, action.iid);
    if (cardId) { rec = { type: 'play_hand', cardId }; justPlayedIid = action.iid; }
  } else if (action.type === 'ATTACH_ENERGY') {
    // 只在能量是從手牌附時記錄（其他來源如「能量回收」走 resolver 不算此路徑）
    const inHand = (before.players[aIdx].hand ?? []).some(c => c.iid === action.energyIid);
    if (inHand) {
      const cardId = findCardIdByIid(before, aIdx, action.energyIid);
      if (cardId) { rec = { type: 'play_hand', cardId }; justPlayedIid = action.energyIid; }
    }
  } else if (action.type === 'PLAY_BASIC') {
    const cardId = findCardIdByIid(before, aIdx, action.iid);
    if (cardId) { rec = { type: 'play_hand', cardId }; justPlayedIid = action.iid; }
  } else if (action.type === 'EVOLVE') {
    // 進化卡是 toIid（手牌內進化卡）
    const cardId = findCardIdByIid(before, aIdx, action.toIid);
    if (cardId) { rec = { type: 'play_hand', cardId }; justPlayedIid = action.toIid; }
  } else if (action.type === 'ATTACK') {
    const active = before.players[aIdx].active;
    if (active) {
      const card = pool.get(active.cardId);
      const atkName = card?.attacks?.[action.attackIndex]?.name;
      rec = { type: 'attack', cardId: active.cardId, extra: atkName };
    }
  } else if (action.type === 'RETREAT') {
    const oldActive = before.players[aIdx].active;
    if (oldActive) {
      const newActiveInst = (before.players[aIdx].bench ?? []).find(c => c.iid === action.newActiveIid);
      const newActiveName = newActiveInst ? pool.get(newActiveInst.cardId)?.name : undefined;
      rec = {
        type: 'retreat',
        cardId: oldActive.cardId,
        extra: newActiveName ? `→ ${newActiveName}` : undefined,
      };
    }
  } else if (action.type === 'USE_ABILITY') {
    const cardId = findCardIdByIid(before, aIdx, action.iid);
    if (cardId) {
      const card = pool.get(cardId);
      const abName = card?.abilities?.[action.abilityIndex]?.name;
      rec = { type: 'use_ability', cardId, extra: abName };
    }
  }

  // >>> v6369-illegal-play-not-recorded
  // ⭐⭐v6.369 站長裁定 六-13：「宣告了但被引擎判定非法」不算使用過那張卡 ⇒ 流水帳不該記。
  //   BASE 的兩條競技場非法路徑本身就不一致（Rule 38）：
  //     ・每回合額度（stadiumPlacementBlock ①）回傳的是**同一個 state 物件**
  //       ⇒ 上面 `before === after` 早退 ⇒ 本來就不記；
  //     ・同名競技場覆蓋（②）多寫了一行規則 log ⇒ 回傳新 state ⇒ 記上一筆 play_hand。
  //   判準刻意取**行為層**而不是「哪一條路徑」：那張卡**還在手上** ＝ 它根本沒有被使出。
  //   ⇒ 同一份判準一次涵蓋所有「寫了 log 才退回」的非法打出（尚未實裝的競技場／燒灼大地／
  //     大王銅象｜爆大身軀…），不必逐條列舉，也不會再長出第三種不一致。
  //   ⚠ 只作用在「從手牌打出」的四種 record（PLAY_TRAINER／ATTACH_ENERGY／PLAY_BASIC／EVOLVE）
  //     —— justPlayedIid 只有這四支會設。ATTACK／RETREAT／USE_ABILITY 不是手牌卡，不受影響。
  //   ⚠ 撼盪拳反面（v6.356「不算使用過那張卡，將其丟棄」）**不在此列**：那張卡已經離開手牌
  //     進了棄牌區 ⇒ 維持 BASE 行為（已列入待站長裁示）。
  if (rec !== null && justPlayedIid !== undefined
      && (after.players[aIdx].hand ?? []).some(c => c.iid === justPlayedIid)) {
    rec = null;
    justPlayedIid = undefined;
  }
  // <<< v6369-illegal-play-not-recorded
  // >>> v6595-gate-not-recorded
  // ⭐v6.595（審查 P2-1）：兩步出招的第一步正面時只是「通過擲幣、停下來等玩家選擇」，招式還沒使出 ⇒ 不記「攻擊」，
  //   等第二步真的出招才記一筆（不然對手的回合面板會出現兩筆同一招）。混亂反面那一步照記（招式宣告了、只是失敗）。
  // >>> v6684-declared-attack-not-recorded
  // 單步出招在能量選擇無效後也可進入待選，真正結算時才記錄攻擊。
  if (rec !== null && action.type === 'ATTACK' && attackGateMatches(after, aIdx, action.attackIndex)) rec = null;
  // <<< v6684-declared-attack-not-recorded
  // <<< v6595-gate-not-recorded
  // v5.055：先 push 主要 action record（如果有）
  let state = rec ? pushCurrentTurnAction(after, aIdx, rec) : after;

  // v5.057：偵測「該 action 引起的棄牌」— 比對 before/after aIdx player 的 discard pile
  //   v5.892：排除「本 action 剛從手牌打出的那張卡」(同一 iid,如 trainer 打出即自棄)避免重複顯示
  state = recordDiscardDiff(before, state, aIdx, justPlayedIid);
  return state;
}

/**
 * v5.057：偵測動作執行者自己 discard pile 該 action 新增的 cards，
 * push 為 type:'discard' record。排除已在 currentTurnActions 內被 play_hand
 * 記錄過的 cardId（i.e. trainer 自己進棄牌不重複顯示）。
 */
function recordDiscardDiff(before: GameState, after: GameState, aIdx: 0 | 1, justPlayedIid?: string): GameState {
  const beforeDiscard = before.players[aIdx].discard ?? [];
  const afterDiscard = after.players[aIdx].discard ?? [];
  if (afterDiscard.length <= beforeDiscard.length) return after;

  const beforeIids = new Set(beforeDiscard.map(c => c.iid));
  const newDiscards = afterDiscard.filter(c => !beforeIids.has(c.iid));
  if (newDiscards.length === 0) return after;

  // v5.892：改用 iid 精準去重——只排除「本 action 剛從手牌打出的那張實體卡」(如 trainer 打出即自棄,
  //   同一 iid、同一 applyAction 進棄牌)。原本「用 cardId 跨整個回合去重」會誤抑制:本回合打過某 cardId
  //   後,之後真的又棄掉「另一張同 cardId 的卡」(例:先附了 1 張水能量,再用稜鏡塔棄另 1 張水能量)。
  const newRecords: ActionRecord[] = [];
  for (const inst of newDiscards) {
    if (justPlayedIid && inst.iid === justPlayedIid) continue;  // 同一張剛打出的卡(hand→discard)不重複記
    newRecords.push({ type: 'discard', cardId: inst.cardId });
  }

  if (newRecords.length === 0) return after;
  const players = [...after.players] as [PlayerState, PlayerState];
  const p = players[aIdx];
  players[aIdx] = {
    ...p,
    currentTurnActions: [...(p.currentTurnActions ?? []), ...newRecords],
  };
  return { ...after, players };
}

/**
 * v5.055→v5.056：activePlayerIndex 切換時把「剛結束玩家」的 currentTurnActions 搬到 turnActionsLog。
 *
 * v5.055 bug：原本用 state.turn 變化偵測，但 PTCG state.turn 是「整個 round」概念
 * （先攻+後攻各 1 回合 = state.turn 1），雙方輪一次才 +1。導致我方整個回合期間
 * 對手剛剛的動作還沒搬進 turnActionsLog，我方按 END_TURN 才一起搬。慢一個玩家回合。
 *
 * v5.056 修法：改用 before.activePlayerIndex !== after.activePlayerIndex 偵測單一玩家
 * 回合切換 — 對手 END_TURN 後立刻搬對手的 currentTurnActions，我方下回合一開始
 * 就能看到對手剛剛的動作。同時只搬「剛結束玩家」（endedIdx = before.activePlayerIndex），
 * 不動我方的 currentTurnActions。
 */
function maybePushTurnLog(before: GameState, after: GameState): GameState {
  if (before.activePlayerIndex === after.activePlayerIndex) return after;
  // activePlayerIndex 改變 = 單一玩家回合結束
  const endedIdx = before.activePlayerIndex;
  const players = [...after.players] as [PlayerState, PlayerState];
  const p = players[endedIdx];
  const current = p.currentTurnActions ?? [];
  if (current.length === 0) return after;
  const history = (p.turnActionsLog ?? []).slice(-4);  // 保留近 4 回合，加新 1 = 5 回合
  players[endedIdx] = {
    ...p,
    turnActionsLog: [...history, { turn: before.turn, actions: current }],
    currentTurnActions: [],
  };
  return { ...after, players };
}

// 當零之大空洞被換掉/失去太晶時，玩家的備戰上限掉回 5；超出的部分要由玩家自選棄置。
// 由 applyAction 末尾呼叫。卡面要求「持有人先丟」— sim 用 activePlayerIndex 順序。
//
// v2.147 — 改為設 pending（玩家自選），不再自動棄尾端。
//   流程：
//     1) 若 state 已有 pendingSelection → 等下次 applyAction 再 trigger（避免 race）
//     2) 找順序中第一個超過上限的玩家 → 設 bench-choose pending（minCount=maxCount=excess）
//     3) 玩家解 pending → resolver 'enforce-bench-limit' 把選的搬棄牌區
//     4) applyAction 末尾再 call enforceBenchLimit；若另一方還超過 → 再開一個 pending
//   結果：兩邊都需棄時自動串接，且持有人（這裡用 activePlayerIndex 近似）先處理。
function enforceBenchLimit(state: GameState, pool: Map<string, Card>): GameState {
  if (state.phase !== 'playing') return state;
  if (state.pendingSelection) return state;  // 已有 pending — 等
  // >>> v6545-void-holder-first
  // ⭐v6.545（小問題批次第 1 項，**直接卡面**）：卡面「若雙方都要丟棄，則這張卡的持有人先丟棄」。
  //   原本用 activePlayerIndex 近似 ⇒ 對手的零之大空洞被我方換掉時變成我方先丟（錯）。
  //   零之大空洞還在場（失去太晶）⇒ 現在的持有人；已被換掉／丟掉 ⇒ 最近一次在場時記下的持有人（_voidHolderIdx）。
  const _voidNow = state.activeStadium && pool.get(state.activeStadium.cardId)?.name === '零之大空洞';
  const holder: 0 | 1 = (_voidNow ? state.activeStadiumOwnerIdx : state._voidHolderIdx) ?? state.activePlayerIndex;
  const order: (0 | 1)[] = [holder, (1 - holder) as 0 | 1];
  // <<< v6545-void-holder-first
  for (const idx of order) {
    const limit = getBenchLimit(state, idx, pool);
    const p = state.players[idx];
    if (p.bench.length <= limit) continue;
    const excess = p.bench.length - limit;
    return {
      ...state,
      pendingSelection: {
        type: 'bench-choose',
        actorIdx: idx,
        sourcePlayerIdx: idx,
        filter: '',
        minCount: excess,
        maxCount: excess,
        effectKey: 'enforce-bench-limit',
        params: {
          titleOverride: `零之大空洞效果失去：選 ${excess} 隻備戰寶可夢丟棄（剩 ${limit} 隻）`,
        },
      },
    };
  }
  return state;
}

// v2.147 — enforce-bench-limit resolver：把選的 bench iid 搬到棄牌區。
RESOLVERS.set('enforce-bench-limit', (state, actorIdx, selectedIids, _params, pool) => {
  const p = state.players[actorIdx];
  const drop = p.bench.filter(c => selectedIids.includes(c.iid));
  if (drop.length === 0) return state;
  const keep = p.bench.filter(c => !selectedIids.includes(c.iid));
  const discardAdds: CardInstance[] = [];
  for (const inst of drop) {
    discardAdds.push(
      inst,
      ...inst.energyAttached,
      ...getAllAttachedTools(inst),
      ...(inst.evolvedFromStack ?? []),
    );
  }
  const players = [...state.players] as [PlayerState, PlayerState];
  players[actorIdx] = { ...p, bench: keep, discard: [...p.discard, ...discardAdds] };
  let s: GameState = { ...state, players };
  const dropNames = drop.map(d => pool.get(d.cardId)?.name ?? '?').join('、');
  s = addLog(s, `零之大空洞效果失去：${players[actorIdx].name} 將備戰多餘的 ${drop.length} 隻寶可夢（${dropNames}）丟棄`, actorIdx);
  return s;
});

// ── v5.878 獎賞卡「翻到正面」＋取獎選擇（克雷色利亞｜弦月光芒）────────────────
// 依 iid 取走指定的獎賞卡，含所有副作用：pendingPrizes 更新、私訊 log（本人看卡名/對手看張數）、
// 勝負判定（取完獲勝）、嘉年華補位。抽出成共用 helper，讓「一般前端取」與「有正面獎賞時的
// 選擇取」共用同一套結算，避免兩份邏輯漂移。進入手牌後剝除 faceUp（不再是獎賞卡）。
function takeSpecificPrizes(
  state: GameState,
  ownerIdx: 0 | 1,
  iidsToTake: string[],
  pool: Map<string, Card>
): GameState {
  const owed = getPendingPrize(state, ownerIdx);
  const taker = { ...state.players[ownerIdx] };
  const takeSet = new Set(iidsToTake);
  const taken = taker.prizes.filter(c => takeSet.has(c.iid));
  if (taken.length === 0) return state;
  const takenBare = taken.map(({ faceUp, ...rest }) => rest as CardInstance);  // 剝除 faceUp
  taker.prizes = taker.prizes.filter(c => !takeSet.has(c.iid));
  taker.hand = [...taker.hand, ...takenBare];
  const newPlayers2 = [...state.players] as [PlayerState, PlayerState];
  newPlayers2[ownerIdx] = taker;
  const newPP: [number, number] = [...(state.pendingPrizes ?? [0, 0])] as [number, number];
  newPP[ownerIdx] = Math.max(0, owed - taken.length);

  const takenNames = taken.map(c => cardLink(c.iid, getCard(c.cardId, pool).name)).join('、');
  const newState: GameState = addPrivateLog(
    noteBlindKoPrizeTaken({ ...state, players: newPlayers2, pendingPrizes: newPP }, ownerIdx, taken.length, pool),   // ⭐v6.771
    `${taker.name} 取得了 ${taken.length} 張獎賞卡：${takenNames}（剩餘 ${taker.prizes.length} 張）`,
    `${taker.name} 取得了 ${taken.length} 張獎賞卡（剩餘 ${taker.prizes.length} 張）`,
    ownerIdx
  );

  // 勝利條件：獎賞卡全取完
  if (taker.prizes.length <= 0) {
    return {
      ...newState,
      phase: 'game-over',
      winner: ownerIdx,
      winReason: `${taker.name} 取得所有獎賞卡`,
      log: [...newState.log, { turn: newState.turn, playerIndex: null, message: `${taker.name} 取得所有獎賞卡，獲勝！`, timestamp: gameClockNow() }]   // ⭐v6.565 遊戲時鐘
    };
  }
  return tryPromoteToMainForFestival(newState, pool);
}

// v5.880 取獎賞逐張 picker（支援多張正面朝上獎賞、手機純文字友善）。
//   每次讓玩家從剩餘獎賞選 1 張取走：正面朝上顯示卡名（可指定）、蓋著的顯示編號。取 1 張後若還需取
//   且仍有正面朝上獎賞 → 再開 picker；沒有正面朝上獎賞了 → 自動取剩餘蓋著的（玩家分辨不出、無資訊差異）。
// v5.890：蓋著的獎賞彼此對玩家無差異(全未知),故不逐張列出 #1/#2/#3 —— 只讓玩家決定
//   「要不要取翻正面的那幾張」,其餘用單一「隨機取一張蓋著的」選項交給系統代抽。
const PRIZE_TAKE_RANDOM_FACEDOWN = '__prize_random_facedown__';
function buildPrizeTakeOptions(prizes: CardInstance[], pool: Map<string, Card>): { id: string; text: string }[] {
  const opts: { id: string; text: string }[] = [];
  for (const pr of prizes) {
    if (pr.faceUp) opts.push({ id: pr.iid, text: `🔆 正面朝上：${getCard(pr.cardId, pool).name}` });
  }
  // 有任何蓋著的獎賞 → 給一個彙總的「隨機取一張蓋著的」選項(系統代抽,不逐張列)。
  if (prizes.some(pr => !pr.faceUp)) {
    opts.push({ id: PRIZE_TAKE_RANDOM_FACEDOWN, text: `🂠 隨機取一張蓋著的獎賞` });
  }
  return opts;
}
function openPrizeTakePicker(state: GameState, ownerIdx: 0 | 1, remaining: number, pool: Map<string, Card>): GameState {
  return {
    ...state,
    pendingSelection: {
      type: 'modal-choice',
      actorIdx: ownerIdx, sourcePlayerIdx: ownerIdx,
      minCount: 1, maxCount: 1,
      effectKey: 'take-prize-choose',
      params: {
        remaining,
        titleOverride: `取獎賞：還需取 ${remaining} 張。可指定翻正面的獎賞,或選「隨機取一張蓋著的」由系統代抽`,
        options: buildPrizeTakeOptions(state.players[ownerIdx].prizes, pool),
      },
    },
  };
}
// >>> v6418-prize-picker-refresh
// ⭐⭐⭐v6.418：`take-prize-choose` 從 `pendingChainQueue` 取出時重算候選（v6.215 的機制）。
//
// 【為什麼一定要有】v6.418 讓「取獎賞」的 picker 可以排隊（原本已有 pending 就自動取，
//   會剝奪玩家指定的權利）。但排隊期間獎賞區可能已經被別的路徑動過：
//   ・獎賞被取光 ⇒ 這一筆沒有對象了 ⇒ 回 `sel: null` 丟掉（v6.215 的契約）。
//   ・`remaining` 比現有獎賞數還多 ⇒ 夾制，否則 resolver 會一直續開到空轉。
//   ・已經沒有正面朝上的了 ⇒ 問也沒意義（蓋著的彼此無差異）⇒ 直接自動取完、丟掉這一筆。
// ⚠ 依 v6.215 契約：refresher **只准改 `params`**，
//   `type`／`effectKey`／`minCount`／`maxCount`／`actorIdx`／`sourcePlayerIdx` 一律照抄。
PENDING_REFRESH_ON_POP.set('take-prize-choose', (state, sel, pool) => {
  const idx = sel.actorIdx as 0 | 1;
  const prizes = state.players[idx]?.prizes ?? [];
  if (prizes.length === 0) return { state, sel: null };
  const want = (sel.params?.remaining as number) ?? 1;
  const remaining = Math.min(Math.max(1, want), prizes.length);
  if (!prizes.some(c => c.faceUp)) {
    // 沒有正面朝上的了 ⇒ 蓋著的彼此無差異，直接自動取完（與 resolver 尾端同一套語意）
    const front = prizes.slice(0, remaining).map(c => c.iid);
    return { state: takeSpecificPrizes(state, idx, front, pool), sel: null };
  }
  return {
    state,
    sel: {
      ...sel,
      params: {
        ...sel.params,
        remaining,
        titleOverride: `取獎賞：還需取 ${remaining} 張。可指定翻正面的獎賞,或選「隨機取一張蓋著的」由系統代抽`,
        options: buildPrizeTakeOptions(prizes, pool),
      },
    },
  };
});
// <<< v6418-prize-picker-refresh
RESOLVERS.set('take-prize-choose', (state, ownerIdx, selectedIids, params, pool) => {
  const pickedIid = selectedIids[0];
  const remaining = (params?.remaining as number) ?? 1;
  const taker = state.players[ownerIdx];
  // v5.890：選「隨機取一張蓋著的」→ 取第一張蓋著的(彼此無差異=隨機);
  //   否則取玩家指定的那張正面獎賞。防呆:選到不存在 → 取第一張。
  let validIid: string | undefined;
  if (pickedIid === PRIZE_TAKE_RANDOM_FACEDOWN) {
    validIid = taker.prizes.find(c => !c.faceUp)?.iid ?? taker.prizes[0]?.iid;
  } else {
    validIid = taker.prizes.some(c => c.iid === pickedIid) ? pickedIid : taker.prizes[0]?.iid;
  }
  if (!validIid) return state;
  const s = takeSpecificPrizes(state, ownerIdx, [validIid], pool);  // 取這 1 張
  if (s.phase === 'game-over') return s;
  const stillOwe = remaining - 1;
  if (stillOwe <= 0) return s;
  const p = s.players[ownerIdx];
  if (p.prizes.length === 0) return s;
  // 還需取：仍有正面朝上獎賞 → 繼續讓玩家指定；否則自動取剩餘蓋著的
  if (p.prizes.some(c => c.faceUp)) return openPrizeTakePicker(s, ownerIdx, stillOwe, pool);
  const front = p.prizes.slice(0, stillOwe).map(c => c.iid);
  return takeSpecificPrizes(s, ownerIdx, front, pool);
});

// ── 火箭隊的監視塔（【無】寶可夢特性無效）── 輔助判定 ────────────────────────
// 當場上活動場地卡為 ROCKET_WATCHTOWER_STADIUMS 所列競技場卡時，
// 雙方所有【無】屬寶可夢（pokemonType === 'Colorless'）的特性全部消除。
// 包在 USE_ABILITY / getUsableAbilities / BENCH_PLACE_TRIGGERS 三個發動點。
function isColorlessAbilityBlocked(
  state: GameState,
  pokeCard: Card | undefined,
  pool: Map<string, Card>
): boolean {
  if (!pokeCard || pokeCard.pokemonType !== 'Colorless') return false;
  const s = state.activeStadium;
  if (!s) return false;
  const stadiumCard = pool.get(s.cardId);
  if (!stadiumCard) return false;
  return ROCKET_WATCHTOWER_STADIUMS.has(stadiumCard.name);
}

// ── 可達鴨｜濕氣（防自 KO 特性）── 輔助判定 ─────────────────────────────────
// 卡面文字：「只要這隻寶可夢在場上，雙方所有寶可夢的『將自己【昏厥】的效果』的特性，
//           全部消除。」
// 也就是說：只要「任一方」場上有可達鴨（active 或 bench），所有「自身 KO」類特性
// 都不會觸發。目前適用（v2.95 起統一走 ability 路徑）：
//   - 彷徨夜靈｜咒詛炸彈（5 counter）
//   - 黑夜魔靈｜咒詛炸彈（13 counter）
//   - 三合一磁怪｜過度放電（自身 KO 後附能）
// 註：「自爆磁怪 強勁磁場」等招式是扣己方 HP 不屬「將自己昏厥的特性」，不受影響。
export const SELF_KO_ABILITY_NAMES = new Set<string>([
  '咒詛炸彈',
  '過度放電',
]);

/**
 * v2.93：「同名特性一回合共享 1 次」的白名單。
 * 卡面含「在使用了其他的『XX』的回合，這個特性無法使用」字樣的特性才適用。
 * 全卡池掃描後僅有以下兩張（v2.93-2026-04-24）：
 *   - 月光循環（月石 M1L/M2a/MC）
 *   - 使者衝刺（超級袋獸ex M1S 051/080/089）
 *
 * v2.91 首次實裝時我錯把 gate 套到所有特性，導致兩隻同名寶可夢（例：
 * 土龍節節｜逃跑抽出）同回合都想用時第二隻被誤擋。v2.93 以白名單限定修正。
 *
 * 加入新卡時：只有卡面明寫「在使用了其他的『XX』的回合，這個特性無法使用」
 * 才加入本 set；「在自己的回合時可使用 1 次」屬 per-instance 限制（由既有
 * `CardInstance.abilityUsedThisTurn` flag 負責），不在此範圍。
 */
export const SHARED_ONCE_PER_TURN_ABILITY_NAMES = new Set<string>([
  '月光循環',
  '使者衝刺',
  // v2.218 風扇呼喚（旋轉洛托姆）— 卡面：「在這個回合，若已經使出了其他的「風扇呼喚」，
  //   則這個特性無法使用。」多隻洛托姆同回合只能整個玩家側用 1 次。
  '風扇呼喚',
  // v2.471：補上既有 ad-hoc 實作的 shared 特性（防禦性 — 即使實作層忘記寫 gate，engine 也擋）
  '扭轉乾坤',  // 吉雉雞ex — 卡面：「若已經使出其他扭轉乾坤則無法使用」
  '殺手鐧捕捉', // 喵喵ex — 卡面：「若已經使出名稱中有殺手鐧的特性則無法使用」
  // v5.811：補上同樣 name-based「使出其他X則無法使用」每回合限1次特性(先前漏列)。
  '支配鎖鏈',  // 桃歹郎ex
  '音速搜索',  // 大比鳥ex
  '裝酷重抽',  // 怒鸚哥ex
]);

/**
 * v2.295 「不限次數」主動特性白名單。
 * 卡面明寫「可不限次數使用」的特性列於此，
 * 引擎將跳過每回合 1 次的 abilityUsedThisTurn gate 與標記。
 *
 * ⚠️ 鐵律：新增「不限次數」regA 卡時，務必同步加入此 set，否則：
 *   - getUsableAbilities (engine.ts:~6104) 第二次按時 pk.abilityUsedThisTurn=true 會被擋
 *   - USE_ABILITY (engine.ts:~2687) markUsed 會把 abilityUsedThisTurn 設成 true
 *   雙重 gate 導致卡面「不限次數」變成「一次」。effects 端註解寫「不限次數」是不夠的。
 *   v3.65 補上 4 個漏加的（日光轉移 / 火箭腦力 / 沖刷 / 收集泡泡）。
 */
export const UNLIMITED_USE_ABILITY_NAMES = new Set<string>([
  '烈火亂舞', // 炎武王 — 在自己的回合時，可不限次數使用：從手牌選拉1張「基本【火】能量」卡附於自己的寶可夢身上。
  '激動渦輪', // 花舞鳥ex — 場上有【火】超級進化ex 時，可不限次數使用：手牌基本【火】能量附於備戰【火】寶可夢。
  '電氣流',   // v2.996 奇樹的電肚蛙ex — 在自己的回合時，可不限次數使用：手牌基本【雷】能量附於自己的「奇樹的」寶可夢。
  '日光轉移', // v3.65 超級妙蛙花ex — 在自己的回合時，可不限次數使用：移場上某寶可夢的基本【草】能量到另一隻。
  '火箭腦力', // v3.65 火箭隊的以歐路普 — 在自己的回合時，可不限次數使用：移自己「火箭隊的」寶可夢身上的傷害指示物。
  '沖刷',     // v3.65 白海獅 — 在自己的回合時，可不限次數使用：將備戰【水】能量改附戰鬥場。
  '收集泡泡', // v3.65 瑪力露麗ex — 在自己的回合時，可不限次數使用：將場上其他寶可夢身上的能量改附自身。
]);

// v2.94 的 isPassiveOnlyAttackEntry guard 於 v2.95 移除。
// 根因修已完成：scraper 修 ZWJ strip（parse-card.js）+ migration 腳本把全卡池
// 73 個「[特性]XXX」entry 從 attacks[] 搬到 abilities[]（v2.95 同 commit），
// 引擎層不再需要名稱檢查。彷徨夜靈 / 黑夜魔靈 / 三合一磁怪 的自爆特性
// 改走 regA 正統 ability 路徑（ABILITY_EFFECTS key 為 '卡名|0'）。
// ⭐⭐⭐v6.201：可達鴨／哥達鴨｜濕氣（卡面：「只要這隻寶可夢在場上，雙方所有寶可夢的
//   將自己【昏厥】的效果的特性，全部消除。」）也是 passive 特性 —— 這裡原本只比對特性名，
//   **沒問特性此刻有沒有被消除**。同檔 effects.ts 的姊妹版 hasPsyduckDamp 早在 v5.220
//   就補上了 gate，兩份因此不一致（v6.196 那一族的漏網；harness 已重現：
//   我方戰鬥場放 振翼髮｜暗夜羽擊、對手戰鬥場放 哥達鴨，咒詛炸彈仍被擋）。
//   哥達鴨 stage=Stage1 ⇒ 傳說的熔岩洞也會消除它。改走中央 hasEffectiveAbilityByInst。
export function isSelfKOEffectBlocked(
  state: GameState,
  pool: Map<string, Card>
): boolean {
  for (const ownerIdx of [0, 1] as const) {
    const p = state.players[ownerIdx];
    const allPokes: CardInstance[] = [
      ...(p.active ? [p.active] : []),
      ...p.bench,
    ];
    for (const pk of allPokes) {
      if (hasEffectiveAbilityByInst(state, ownerIdx, pk, pool, '濕氣')) return true;
    }
  }
  return false;
}

// ── 先攻可使用的支援者（bypass 先手第 1 回合禁打支援者）── 輔助判定 ──────────
// PTCG 規則：先攻玩家的第 1 回合不能使用支援者。但部分支援者卡面明寫「這張卡
// 在先攻玩家的最初回合也可使用」或「這張卡可在先攻玩家的最初回合使用」。這些
// 支援者可以 bypass 該 restriction。用 rulesText 偵測（官網兩種寫法都包含
// 「先攻玩家的最初回合」字串，直接用這當 marker）。
//
// 目前已知適用：
//   - 火箭隊的蘭斯（M2a 211/165 / MC 174/189 / SV10 重印）
//   - 丹瑜（SV6 / SV8a / MC 重印）
//   - 可能還有：未來有新卡附此文字會自動適用，不用改 code
export function canPlaySupporterOnFirstTurn(card: Card): boolean {
  if (card.supertype !== 'Trainer' || card.subtype !== 'Supporter') return false;
  return !!card.rulesText && /先攻玩家的最初回合/.test(card.rulesText);
}

// ── 工具函式 ─────────────────────────────────────────────────────────────────

/** 產生一個輕量隨機 ID */
function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** Fisher-Yates 洗牌（回傳新陣列） */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 從 pool 取得 Card 資料（不存在則拋錯） */
function getCard(cardId: string, pool: Map<string, Card>): Card {
  const c = pool.get(cardId);
  if (!c) throw new Error(`Card not found in pool: ${cardId}`);
  return c;
}

/** 建立新的 CardInstance */
function newInstance(cardId: string): CardInstance {
  return { iid: uid(), cardId, damage: 0, energyAttached: [] };
}

/** 把一組 cardId 轉為 CardInstance 陣列（供建立牌組用） */
function deckToInstances(
  entries: { cardId: string; count: number }[],
  pool?: Map<string, Card>,
): CardInstance[] {
  const result: CardInstance[] = [];
  for (const { cardId, count } of entries) {
    for (let i = 0; i < count; i++) result.push(newInstance(cardId));
  }
  // v6.090：兩張合一競技場在建牌組時就定下左右身分（依牌組內出現序交錯）。
  //   之後洗牌／抽牌／棄牌都不會改變身分 —— 這正是 Wilson 要的「左右各是一張卡片」。
  return assignTwoCardStadiumHalves(result, pool);
}

/**
 * 判斷一張 Card 物件是否為「基礎寶可夢」。
 *
 * ⚠️ 重要：不能只看 `subtype === 'Basic'`！
 * ex 基礎寶可夢（如拉帝亞斯ex / 蒂安希ex / 桃歹郎ex）的 `subtype` 是 `'ex'`，
 * 但它們沒有 `evolvesFrom`，規則上屬於基礎寶可夢、可直接出場/放備戰。
 * 正確判斷：supertype === 'Pokemon' 且沒有 evolvesFrom。
 *
 * 例外：道具卡（寶可夢道具）也是 Pokemon supertype 但 subtype === 'Other'，
 * 必須排除掉。
 *
 * v2.62 加固：若 subtype 明確是 'Stage1' / 'Stage2'，不論 evolvesFrom 有無
 * 一律**不是**基礎寶可夢。這是防禦 scraper 漏抓 evolvesFrom 的資料壞案例
 * （例：<火箭隊的>操陷蛛 SV10 009/098 在原 JSON 缺 evolvesFrom、卻 subtype
 * 明確是 Stage1 → 若只靠 evolvesFrom 判斷會被誤當成 Basic 而直接上場）。
 */
// isBasicPokemonCard: 已下沉 selection-filter.ts（engine re-export）

/** 從 pool 判斷一張牌是否為「基礎寶可夢」 */
function isBasicPokemon(cardId: string, pool: Map<string, Card>): boolean {
  return isBasicPokemonCard(pool.get(cardId));
}

/**
 * v2.42 新增：是否可在起手對戰準備時放置於戰鬥場（PLACE_ACTIVE）。
 *
 * 卡面：閃焰王牌（M1L 13974，Stage2）—「【特性】瞬間爆發力：進行對戰準備
 *       將寶可夢放置於戰鬥場上時，若手牌有這張卡，則可將這張卡反面朝上
 *       放置於戰鬥場。」
 *
 * 注意：此例外只允許「戰鬥場」(active)；備戰位仍只能放基礎寶可夢。
 *
 * 不使用 type guard（`card is Card`），因為 isBasicPokemonCard 已是 type guard，
 * 串接會導致 TS 把 false branch 推導成 never。改回傳 boolean。
 */
export function canBeInitialActiveCard(card: Card | undefined): boolean {
  if (!card) return false;
  if (card.supertype !== 'Pokemon') return false;
  if (card.subtype === 'Other') return false;
  // 基礎寶可夢
  if (card.subtype !== 'Stage1' && card.subtype !== 'Stage2' && !card.evolvesFrom) return true;
  // 含「瞬間爆發力」特性的寶可夢（閃焰王牌）
  if (card.abilities?.some((ab) => ab.name === '瞬間爆發力')) return true;
  return false;
}

/**
 * v3.66 統一的「擁有規則的寶可夢」判定（規則盒寶可夢 / Rule Box Pokemon）。
 *
 * PTCG 規則：規則盒寶可夢 = ex / V / VMAX / VSTAR / GX / EX / Mega ex / Tag Team GX 等。
 *   被擊倒時對手獲得 2 張獎賞（部分卡 3 張）— 跟一般寶可夢不同。
 *   下個月（2026 年中）PTCG 預計推出新規則盒寶可夢類型，本 helper 預先把判定統一管理。
 *
 * 判定優先序：
 *   1. tags 含 '規則盒' / RULE_BOX_SUBTYPES 中任一字串 — scraper 未來可在新卡標 tag
 *   2. subtype 在 RULE_BOX_SUBTYPES set 中（'ex' / 'V' / 'VMAX' / 'VSTAR' / 'GX' / 'EX' / 'MegaEvolution'）
 *   3. rulesText 含「擁有規則」字串 — fallback，scraper 未來如撈到該字串就會生效
 *   4. 卡名結尾 ex/EX — 防漏網（理論上 subtype 應覆蓋，這是最後保險）
 *
 * 新規則寶可夢類型上線時，只需把新 subtype 字串加進 types.ts 的 RULE_BOX_SUBTYPES set。
 * 不必再追 5 處 inline 判定（v3.66 前的散落 anti-pattern）。
 *
 * ⚠️ 鐵律：日後新寫「ex / 非 ex 區分」邏輯時，務必用本 helper，不要 inline 寫
 *           `subtype === 'ex' || name.endsWith('ex')` — 那會錯過 V/VMAX/VSTAR/GX
 *           以及未來新規則盒類型。grep `card.subtype === 'ex'` 確認沒有新增散落點。
 */
// isRulePokemon: 已下沉 selection-filter.ts（engine re-export）

/** 從 pool 判斷一張牌是否「可作為起始戰鬥寶可夢」（基礎 OR 瞬間爆發力） */
function canBeInitialActive(cardId: string, pool: Map<string, Card>): boolean {
  return canBeInitialActiveCard(pool.get(cardId));
}

/**
 * v6.056：per-player 欄位在 GameState 裡若寫成 `T[][]`，Firestore 會整包拒收
 * （`Nested arrays are not supported`）→ 線上對局根本存不進房間。
 * 因此這類欄位一律用 `{ p1, p2 }`，並用這個 helper 把 seat index 轉成 key。
 */
// ⭐v6.435 ancientKey 搬到 leaf 模組 player-attack-cooldown.ts（借招候選也要用同一個冷卻判準，
//   copy-attack.ts 不可 import engine.ts）；這裡 re-export，既有 `import { ancientKey } from './engine'` 不受影響。
export { ancientKey };

// ══════════════════════════════════════════════════════════════════════════════
// v6.051 互動式開局（閃焰王牌｜瞬間爆發力）
//
// 官方 PTCG RULES §17.40.G（規則庫原文）：
//   Q: 在對戰準備時，若最初抽出的7張手牌中沒有[基礎]寶可夢，僅有閃焰王牌，
//      可以因特性「瞬間爆發力」的效果，將閃焰王牌放置於戰鬥場上並開始對戰嗎？  A: 可以。
//   Q: …那麼**可以不將**閃焰王牌放置於戰鬥場上嗎？
//      A: **可以。／這個情況下，可選擇是否將閃焰王牌放置於戰鬥場上。**
// 也就是這是**玩家的選擇**，而引擎原本一律替玩家選了「放上去」，等於剝奪了一個官方選項
// —— 而且它會影響「誰重抽比較多次」，進而影響對手可以多抽幾張。
//
// 其他相關官方明文（同檔）：
//   ・手牌有 1 張以上【基礎】寶可夢時**不可以**重抽 → 選擇權只存在於「無基礎 ∧ 有瞬爆卡」
//   ・重抽不限次數，直到手牌有【基礎】寶可夢為止
//   ・對手可抽「對手重抽次數 − 自己重抽次數」張，且**可選擇**抽或不抽（現行 NET 公式正確）
// Wilson 裁定（官方查無明文的兩點）：
//   ・重抽後又只抽到閃焰王牌 → **可以再選一次**（每輪判準相同、不限次數）
//   ・雙方各自獨立決定、**不互相等待**，也不顯示對手目前的重抽次數
//
// ⚠**風險控制**：只有「雙方牌組任一含此特性」的對局才會走這條新路；其餘對局一個 byte 都不動。
//   本批（v6.051）再收窄到**本機／AI**：線上、再來一局、錦標賽的呼叫端一律傳
//   `forceLegacyOpening: true`，等本機跑穩再逐條打開。
// ══════════════════════════════════════════════════════════════════════════════

/** v6.051 一鍵回滾點：設 false → 所有對局都走 v6.050 以前的同步發牌。 */
export const INTERACTIVE_OPENING_ENABLED = true;

/**
 * 牌組是否含「瞬間爆發力」特性的卡。
 * ⚠**用特性名判定，不要用卡名/卡號**：官方 Q&A §17.6.G 顯示還有另一張同特性的「倫琴貓」
 *   （目前未收錄本站卡池）。用特性名的話，日後補收錄時這條路自動生效。
 */
function deckHasInstantBurst(
  entries: Array<{ cardId: string }>, pool: Map<string, Card>,
): boolean {
  return entries.some(e => pool.get(e.cardId)?.abilities?.some(ab => ab.name === '瞬間爆發力'));
}

/** 一手牌的三態分類。 */
type OpeningHandKind = 'has-basic' | 'burst-only' | 'none';
function classifyOpeningHand(player: PlayerState, pool: Map<string, Card>): OpeningHandKind {
  if (player.hand.some(c => isBasicPokemon(c.cardId, pool))) return 'has-basic';
  if (player.hand.some(c => canBeInitialActive(c.cardId, pool))) return 'burst-only';
  return 'none';
}

/** 把手牌洗回牌庫並重抽 7 張（不做任何判定）。 */
function redrawOpeningHand(player: PlayerState): void {
  player.deck = shuffle([...player.deck, ...player.hand]);
  player.hand = [];
  for (let i = 0; i < 7; i++) {
    const top = player.deck.shift();
    if (top) player.hand.push(top);
  }
}

/**
 * 互動式開局：替某一側推進到「手牌定案」或「停在玩家要做選擇的點」。
 * 純資料操作（直接改傳入的 player 物件，與 dealOpeningHand 同風格），回傳新的累計狀態。
 *
 * @param alreadyDrawn true = 目前手上這 7 張還沒判定過（createGame 剛發完）；
 *                     false = 需要先重抽一手再判（玩家選了 MULLIGAN）
 */
function advanceOpeningHand(
  player: PlayerState,
  pool: Map<string, Card>,
  acc: { mulligans: number; revealedHands: string[][] },
  alreadyDrawn: boolean,
): { kind: 'done' | 'choice'; mulligans: number; revealedHands: string[][] } {
  // v5.378 的 fail-open 保留：牌組完全沒有可上場的卡（非法牌組）→ 再抽也沒用，直接放行避免無限迴圈
  const deckHasPlaceable = [...player.deck, ...player.hand]
    .some(c => canBeInitialActive(c.cardId, pool));
  let first = alreadyDrawn;
  for (let attempts = 0; attempts < 200; attempts++) {
    if (!first) redrawOpeningHand(player);
    first = false;
    const kind = classifyOpeningHand(player, pool);
    if (kind === 'has-basic') return { kind: 'done', ...acc };
    if (kind === 'burst-only') return { kind: 'choice', ...acc };
    // 完全沒有可上場的卡 → 展示手牌後重抽（＝現行自動 mulligan）
    acc.revealedHands.push(player.hand.map(c => c.cardId));
    acc.mulligans += 1;
    if (!deckHasPlaceable) return { kind: 'done', ...acc };
  }
  return { kind: 'done', ...acc };
}

/**
 * 雙方手牌都定案後，一次寫入現行的 mulligan 欄位 —— 寫完之後的世界與 v6.050 以前完全相同
 * （NET 抵銷、揭示、確認、補抽、tryAdvanceToPlaying 全部原封不動）。
 */
export function finalizeOpening(state: GameState): GameState {
  const [m1, m2] = state.mulliganCounts;
  const revealed = state.mulliganRevealedHands ?? { p1: [], p2: [] };
  return {
    ...state,
    openingChoicePending: [false, false],
    openingDone: [true, true],
    openingFinalized: true,
    pendingMulliganDraw: [Math.max(0, m2 - m1), Math.max(0, m1 - m2)],
    mulliganRevealConfirmed: [m2 === 0, m1 === 0],
    mulliganRevealedHands: revealed,
  };
}

/**
 * v6.053 批3：「該座位的開局已定案」的**唯一判準**（含版本 skew 逃生規則）。
 *
 * ⭐`openingDone[i] || setupDone[i]` —— 後半是逃生口，理由如下：
 *   漸進部署期間一定會出現「新 client × 舊 client」同房（PWA 的 Service Worker 會讓舊
 *   chunk 存活好幾天）。舊 client 的引擎沒有 opening gate，它的玩家可以照常
 *   PLACE_ACTIVE（閃焰王牌本來就過得了 `canBeInitialActiveCard`）＋ FINISH_SETUP，
 *   於是推回來的盤面是「setupDone[opp]=true 但 openingDone[opp] 永遠 false」。
 *   若不設逃生口，新端的 `isOpeningInProgress` 會恆為 true、把自己的擺場動作全部擋死，
 *   而 setup 階段**沒有** `_forceAdoptNext` 自癒（那段明文排除 setup）→ 永久卡局。
 *   語義上這也是正確的：對方既然把寶可夢放上戰鬥場並按了準備，就等於做了 KEEP
 *   （他的 mulliganCounts 沒有增加，與 KEEP 完全一致）。
 *
 * ⚠新×新的正常流程不會誤觸發：開局未定案時 FINISH_SETUP 被擋，setupDone 恆為 false。
 */
export function effectiveOpeningDone(state: GameState): [boolean, boolean] {
  const done = state.openingDone ?? [true, true];
  const sd = state.setupDone ?? [false, false];
  return [!!(done[0] || sd[0]), !!(done[1] || sd[1])];
}

/** 互動式開局是否還在進行中（尚未雙方定案）→ 期間擋住 PLACE_ACTIVE / FINISH_SETUP。 */
export function isOpeningInProgress(state: GameState): boolean {
  if (state.openingFlow !== 'interactive') return false;
  const done = effectiveOpeningDone(state);
  return !done[0] || !done[1];
}

/**
 * v6.053 批3：冪等的開局結算。線上是雙端各自 applyAction，可能發生
 * 「雙方同時各做一次選擇」→ 兩端本地都只看到單邊 done → **誰都不會結算**；
 * 合併後才湊齊雙 done，因此收端合併完必須再跑一次這個函式。
 * 冪等靠 `openingFinalized` 旗標保證（結算一次後永不重跑）。
 */
export function ensureOpeningFinalized(state: GameState): GameState {
  if (state.openingFlow !== 'interactive') return state;
  if (state.openingFinalized) return state;
  const done = effectiveOpeningDone(state);
  if (!done[0] || !done[1]) return state;
  return finalizeOpening(state);
}

// ── v2.187 化石機制 ────────────────────────────────────────────────────────
/**
 * 化石 Item 名稱（5 張，全部 supertype=Trainer / subtype=Item，但卡面寫
 * 「可作為 HP60【無】基礎寶可夢放置於場上」）。
 * 命中此 set 的卡，在手牌時可走 PLAY_FOSSIL 上場（變成 fossilOnField=true 的
 * CardInstance），上場後視為一般寶可夢但有專屬規則：
 *   - HP 永遠 60、屬性永遠【無】、subtype Basic
 *   - 不能進化、不能撤退、永不持有 status / secondaryStatus
 *   - 自己回合 main phase 可走 DISCARD_FOSSIL 自主丟棄（非昏厥）
 *   - 被打 KO 走正常昏厥流程（給對手 1 張獎賞）
 */
export const FOSSIL_ITEM_NAMES = new Set<string>([
  '陳舊的根狀化石',
  '陳舊的背蓋化石',
  '陳舊的羽毛化石',
  '陳舊的顎之化石',
  '陳舊的鰭之化石',
  // v4.895 / M5 — 陳舊的頭蓋/盾牌化石（透過 化石採掘場 Stadium 從牌庫放到備戰）
  //   v4.896：原譯「古老的」校正為「陳舊的」與既有 5 張化石（陳舊的根狀/背蓋/羽毛/
  //           顎之/鰭之化石）命名一致。
  '陳舊的頭蓋化石',
  '陳舊的盾甲化石',
]);

export function isFossilItemCard(card: Card | undefined): boolean {
  return !!card && card.supertype === 'Trainer' && card.subtype === 'Item'
    && FOSSIL_ITEM_NAMES.has(card.name);
}

// ⚠ v6.262 刪除 `isFinFossilSupporterImmune`（v2.191 起就寫著「預留 helper」）——
//   全 repo `git grep` 零呼叫端＝死碼，而且它的判準已經被
//   `effects/cards/v3080_deferred_wave_c.ts` 的 `isImmuneToOppSupporter` 完整取代
//   （v3.21 把化石整合進去，v6.262 再補上「從手牌使出」這個卡面前提）。
//   留著兩份平行判準，總有一天會有人接到沒有 source 概念的這一份。
//   ⇒ 陳舊的鰭之化石｜鰭之守護的免疫**只有一個入口**：isImmuneToOppSupporter。

// v2.35：進化同名比對（PTCG 規則：ex 和非 ex 同名卡是同一進化階級）
// helper 定義在 effects/_shared.ts；engine / effects 兩邊共用一份。
import { sameEvoName, canEvolveOnto, recordOppKO, isAbilityBlockedByOakEye, getAllAttachedTools, reconcileMultiToolRelay , cardLink, addPrivateLog, addToolDiscardLog, hasStatusInAnySlot, resolveInfiniteShadowKo, toBareCard, ATTACK_AFTER_KO, getAttackPost } from './effects/_shared'; // v5.842 跨三槽狀態讀取
import { migrateCardId } from '../decks/cardIdMigration'; // v5.336：對戰咽喉點再 migrate 舊 M5 jp id
import { addPendingPrize, noteBlindKoPrizeTaken, getPendingPrize, hasAnyPendingPrize, getAbilityFn, hasAbilityFn, discardIllegalRocketEnergy, updatePlayer } from './effects/_shared';
import { withAttackDamageTaken, withPending } from './effects/_shared';
// >>> v6684-energy-selection-import
import { runAttackPreWithEnergySelection } from './effects/_shared';
import { energySelectionValid, pickFewestEnergyCards } from './energy-selection';
// <<< v6684-energy-selection-import
import { isRocketTeamPokemonCard } from './effects/_shared';   // ⭐v6.534 火箭隊的寶可夢判準（與 tools.ts 共用） // ⭐v6.256「受到的招式的傷害」唯一中央寫入點 // v6.020：updatePlayer 修 flushDiverCatchQueue TS2304 runtime 炸彈
import { canApplyEffectToTarget, taikoBariBlocksAttackDamage, hasEffectiveAbilityByInst, isImmuneToOppAbilityEffect, oppAbilityEffectBlockReason, futureShieldProtects } from './defense';  // v6.196 中央述詞；v6.427 反擊豁免
// >>> v6410-festival-central-import
// ⭐⭐⭐v6.410：祭典樂舞／祭典會場的判準收斂成**一份**（IRON_RULES Rule 38）。
//   原本 engine 這裡有 hasFestivalDanceActive / 首擊判定 / hasFestivalVenue
//   三個 local 實作，而 effects.ts 另有一份逐字複製的本地版
//   （註解自承「effects.ts 不能 import engine」）⇒ 判準兩份＝安慰劑型態 11。
//   下沉到 leaf `./festival`（只 import types 與 defense，兩邊都能 import、無循環）。
// >>> v6689-double-attack-import
import { collectStateCardIds } from '$lib/cards/state-card-ids';
import {
  hasFestivalDanceActive, isFestivalDanceFirstAttack, doubleAttackSourceCandidate, pendingDoubleAttackSource,
  canSelectDoubleAttack, isRepeatAttackAbility, DOUBLE_ATTACK_ABILITY,
} from './festival';
// <<< v6689-double-attack-import
// <<< v6410-festival-central-import
// v6.059：M6 傳說競技場（兩張合一機制未實作）→ fail-closed 禁止打出。述詞放 _shared(leaf) 避免底層反向 import 卡檔。
import { isStadiumPendingImplementation, isTwoCardStadiumName, canPlayTwoCardStadium, assignTwoCardStadiumHalves, twoCardStadiumPartnerCardId, splitTwoCardStadiumDeckEntries } from './effects/_shared'; // v6.084 兩張合一競技場 / v6.090 左右身分 / v6.093 左右拆成兩張卡 / v6.094 建局入口 fail-safe
import { twoCardStadiumHalfIndex, twoCardStadiumSide } from './effects/_shared'; // v6.086 手牌裁半（左/右）／v6.095 依 cardId 判左右
// ⚠ v6.096：UI（`routes/game/+page.svelte`）是從這裡拿這幾個 helper 的 —— 新增 import 一定要同步加進這行 export，
//   否則 vite build 會直接紅（"X is not exported by engine.ts"），而**完整 npm test 抓不到**
//   （測試鏈只跑 .ts 與字串比對，不做 .svelte 的 named-import 解析）。v6.095 就是這樣掛掉的。
export { twoCardStadiumHalfIndex, twoCardStadiumSide, isTwoCardStadiumName };
import { legendPeakPrizeReduction } from './effects/_shared'; // v6.077 傳說的山頂
// v6.066：未實裝訓練家卡 fail-closed（判定需要 TRAINER_EFFECTS，故從 effects.ts 取）
import { isTrainerPendingImplementation } from './effects';
// >>> v6686-hand-evolution-engine-import
import { HAND_EVOLUTION_ORDER, finishHandEvolution, settleHandEvolutionPulse, validateOpponentEnergyReturn } from './effects';
// <<< v6686-hand-evolution-engine-import
// >>> v6355-ko-after-prize-import
// ⭐v6.355 耿鬼ex｜死亡宣告：「獎賞結算完才輪到的 on-KO 特性」中央家族
//   （入列 gate 與 effects.fireDefenderOnKO ④ 共用；出列只在 sanityKOSweep）。
import { firePassiveOnKoAfterPrize, drainOnKoAfterPrize } from './effects';
// <<< v6355-ko-after-prize-import
// >>> v6361-lift-import
// ⭐v6.361 站長裁定 D-10：把「已判出的終局」暫時收回，讓 on-KO 特性先結算完再重判（含平手）。
import { liftEndgameForOnKoV6361, requestEndgameVerdictV6361 } from './effects';
import { koTargetAfterAttackDamage, koAttackerAfterRetaliation } from './effects';
import { blindKoNoPrizeNote, markBlindKoNoPrize, arrangeKoEnergyOrder, blindKoHolderEffective, markAncientEnergyUsed, holdBlindKoPrize, holdBlindKoVerdict, settleBlindKoPrizes, koPrizeLogText, attackerKoBonusPrizes } from './effects';   // ⭐v6.672 九尾｜障眼法（任何原因昏厥都擋，唯一判準）
import { miracleKissOnActiveFaint } from './effects';   // ⭐v6.493 奇跡之吻唯一入口（任何原因的戰鬥寶可夢昏厥）   // ⭐v6.490 備戰昏厥共用（受害者被效果換到備戰區後才昏厥）
import { isManuallyActivatableAbilityText } from './ability-activation';   // ⭐v6.489 被動特性不給按鈕
// <<< v6361-lift-import
// >>> v6362-return-hand-import
// ⭐ v6.362 站長裁定 A-1：跨 take-prize-choose picker 之後補跑「將手牌全部放回牌庫並重洗」。
//   用的是全站唯一那支中央出口（賽富豪｜歡慶 的同步路徑也是它），不另寫一份洗牌邏輯。
import { returnHandToDeck } from './effects/_shared';
// >>> v6707-draw-log-import
import { drawSurferCards } from './effects';
// <<< v6707-draw-log-import
// <<< v6362-return-hand-import
export { sameEvoName, canEvolveOnto };
export { canDeckEvolveOnto } from './effects/_shared';   // ⭐v6.633 從牌庫直接進化的候選判準（畫面篩選用）

/**
 * ⭐⭐⭐ v6.203 中央述詞（**進化合法性只有這一份**）：
 * 「aIdx 玩家**從手牌**使出的進化卡 evoCard，能不能重疊到場上的 baseInst 身上完成進化」。
 *
 * 兩個消費點必須同時走這裡，缺一就會變成「黃框亮著但點了沒反應」或反過來：
 *   1) EVOLVE handler（實際執行）
 *   2) getEvolvableTargets（手牌黃框 / 場上標的 / AI 決策的唯一來源）
 *
 * 規則：逐字比對（canEvolveOnto，見 _shared.ts 的官方出處），**唯一例外**是
 * 伊布ex【虹色DNA】：
 *   「這隻寶可夢可從手牌使出從「伊布」進化而來的「寶可夢【ex】」，放置於這隻寶可夢身上完成進化。」
 * ⇒ 三個條件缺一不可：(a) 進化卡 evolvesFrom 逐字 = 「伊布」 (b) 進化卡是【ex】
 *   (c) **base 這一隻此刻真的擁有生效中的【虹色DNA】**。
 * ⚠ (c) 走 hasEffectiveAbilityByInst —— 伊布ex 是【無】屬性，
 *   【火箭隊的監視塔】/【暗夜羽擊】等消除來源打得到它，特性被消除時就不該還能進化。
 * ⚠ 牌庫來源的進化（細胞進化 / 惡之覺醒 / 壯偉碩木 / 賽吉）**不適用**本例外
 *   —— 卡面逐字寫的是「可從**手牌**使出」。
 */
export function canEvolveFromHandOnto(
  state: GameState,
  ownerIdx: 0 | 1,
  baseInst: CardInstance,
  baseCard: Card | undefined,
  evoCard: Card | undefined,
  pool: Map<string, Card>,
): boolean {
  if (!evoCard || !baseCard) return false;
  if (canEvolveOnto(evoCard.evolvesFrom, baseCard.name)) return true;
  // 虹色DNA 例外（伊布ex SV8a 126 / 12304 / 12305）
  if (evoCard.evolvesFrom !== '伊布') return false;
  if (!isPokemonExCard(evoCard)) return false;   // ⭐v6.403 收斂：卡面「寶可夢【ex】」
  return hasEffectiveAbilityByInst(state, ownerIdx, baseInst, pool, '虹色DNA');
}
// v3.01 Group 3 Wave 3 helpers — 對手不能使出 X / 對手特性消除 / 寶可夢檢查 / 撤退觸發 / 進化觸發
import {
  isOppStadiumPlayBlocked,
  isOppEvilEyeBlocking,
  isOppItemPlayBlocked,
  isAbilityNullifiedByPassive,
  isAbilityHolderEffective,
  hasAnyEffectiveAbility,
  isReturnToHandBlockedByCalmGround as _calmGroundBlocksReturn,
  hasEffectiveCalmGroundOnSide as _hasCalmGround,
  hasEffectiveKageHide,
  isInitializeNullified,
  hasRocketTyranitarSandstorm,
  getOppRetreatTriggers,
  hasRocketAmpharosDarkPulse,
  hasAbilityOnActive,  // v5.222 Plan A: 統一查「對手戰鬥位特性是否生效」
  // >>> v6354-heal-block-import
  isHealBlockedFor,    // ⭐v6.354 「禁止恢復HP」中央閘（伊裴爾塔爾｜生命制約）— 唯一消費點在 markHealsByDamageDecrease
  // <<< v6354-heal-block-import
  // >>> v6368-life-restraint-import
  hasEffectiveLifeRestraintOnSide as _hasLifeRestraint,  // ⭐v6.368 站長裁定 六-10：宣告當時快照要用的「當下盤面」述詞
  // <<< v6368-life-restraint-import
  // >>> v6373-collect-holders-import
  collectAsOfDeclarationHolders,  // ⭐v6.373 站長裁定 A-3：宣告當時的持有者 iid 收集器
  // <<< v6373-collect-holders-import
} from './effects/cards/v3001_g3_wave3';
// >>> v6686-hand-evolution-pulse-gate
export { hasRocketAmpharosDarkPulse };
// <<< v6686-hand-evolution-pulse-gate
// >>> v6376-max-hp-import
// ⭐v6.376：最大 HP 型的「宣告當時」判準入口（全站唯一一份，見 as-of-declaration.ts）。
import { asOfDeclarationHolderIids as _v6376HolderIids } from './as-of-declaration';
// <<< v6376-max-hp-import

// v3.05 Deferred Wave A — 自身寶可夢從戰鬥場回備戰時觸發類（ON_RETREAT_TO_BENCH）
//   ON_RETREAT_TO_BENCH_ABILITIES：白名單 Set，列出有此觸發機制的特性名（卡面文義「從戰鬥場回到備戰區時，可使用 1 次」）
//   askUseRetreatToBenchAbility：開 modal-choice 詢問玩家是否使用該特性（仿 askUsePlayAbility）
import { ON_RETREAT_TO_BENCH_ABILITIES, retreatToBenchAbilityReady, isBenchProtected, applyStatusToOppActive } from './effects';
import { askUseRetreatToBenchAbility } from './effects/cards/v3050_deferred_wave_a';
// v5.243：tryPromptPromoteActive 從 _shared.ts (leaf) 經 effects.ts re-export
import { tryPromptPromoteActive, isPromoteTriggerAbility, coinAbilityHeadsHasTarget } from './effects';

// v3.07 Deferred Wave D — 3 張需要手牌 UI 元件層 hook 的特性
//   ON_DISCARD_FROM_HAND_ABILITIES: trigger holder 卡名 → effect fn
//   ON_HAND_ACTIVATE_ABILITIES: 手牌寶可夢自身 trigger → effect fn
import {
  ON_DISCARD_FROM_HAND_ABILITIES,
  ON_HAND_ACTIVATE_ABILITIES,
} from './effects';
import {
  hasFieldPokemonByName,
  findFieldPokemonByName,
  oppHasStage2,
} from './effects/cards/v3070_deferred_wave_d';
// ⭐v6.213 2 階判定的 per-pool 索引（leaf，只 import type ⇒ 不可能循環）
import { isStage2ByEvoVariant } from './stage2-index';

/**
 * 判斷一張寶可夢卡是否為「2 階進化」。
 * 同樣不能只看 subtype === 'Stage2'（Stage2 ex 的 subtype 是 'ex'）。
 * 正確：`evolvesFrom` 指向的 Stage1 自己也有 `evolvesFrom`（即進化鏈深度 = 3）。
 */
export function isStage2PokemonCard(card: Card | undefined, pool: Map<string, Card>): boolean {
  // ⭐⭐⭐v6.213 純效能：原本每呼叫一次就對**整個卡池**（4935 張）線性掃描並逐張跑名稱正規化。
  //   改走 per-pool 索引（$lib/game/stage2-index，WeakMap 掛在 pool 物件上、以 pool.size 自癒）。
  //   ⚠ 判準逐字不變：索引收的就是「supertype==='Pokemon' 且有 evolvesFrom 且 name 非空」那批的
  //     `normalizeEvoVariantName(name)`，而 sameEvoName(a,b) ⇔ normalize(a)===normalize(b)。
  //     守衛 scripts/test-v6213-stage2-index-memo.mjs 對全卡池每一張做逐字差分。
  return isStage2ByEvoVariant(card, pool);
}

/** 從 pool 判斷是否為能量牌 */
function isEnergy(cardId: string, pool: Map<string, Card>): boolean {
  return pool.get(cardId)?.supertype === 'Energy';
}

/**
 * 化石卡作為寶可夢放置於場上時的**基礎** HP。卡面：「這張卡可作為 HP60 的【無】屬性的
 * 【基礎】寶可夢放置於場上。」—— 它是 base，不是最終值（見 getEffectiveHP）。
 */
export const FOSSIL_BASE_HP = 60;

// isBasicPokemonOnField（v6.112 的「場上【基礎】」中央述詞）：
//   v6.250 已下沉到 selection-filter.ts（純 leaf，effects/_shared.ts 與 cards/*.ts 都能直接取用），
//   本檔上方以 re-export 對外提供同一份實作。二分法紀律（手牌/牌庫/棄牌區用 isBasicPokemonCard、
//   場上 instance 用 isBasicPokemonOnField，含官方裁定 id）寫在 selection-filter.ts 的函式註解。

/**
 * 計算寶可夢的「有效 HP」— 基礎 HP + 附加道具的 HP 加成。
 * 被 KO 判定、UI 顯示血條都要用這個函式，而非直接讀 card.hp。
 */
export function getEffectiveHP(
  inst: CardInstance | null | undefined,
  pool: Map<string, Card>,
  state?: GameState
): number {
  if (!inst) return 0;
  const card = pool.get(inst.cardId);
  // ⭐ v6.206：特殊能量的「附於【X】寶可夢」gate 要問**有效**屬性（狠辣椒ex 在場上是【草】＋【火】）。
  //   ⇒ 先把場上脈絡算好，化石分支與一般分支共用同一份 ctx。
  //   state 缺席（少數 UI 路徑）⇒ ownerIdx undefined ⇒ 中央述詞回印刷屬性＝維持舊行為。
  // >>> v6402-hp-ctx-central
  // ⭐v6.402：owner 推導與 ctx 組裝原本在這裡 inline 各寫一份 ⇒ 收斂到中央
  //   fieldOwnerIdxOf／specialEnergyHolderCtx（全站唯一一份，Rule 38）。
  const _v6206OwnerIdx = fieldOwnerIdxOf(state, inst);
  const _v6206EnergyCtx = specialEnergyHolderCtx(state, _v6206OwnerIdx, inst, pool);
  // <<< v6402-hp-ctx-central
  // ⭐⭐ v6.112（玩家回報「英雄斗篷附在化石上沒作用」，Wilson 裁定：依現行卡面，加成生效）
  //   舊寫法是 `if (inst.fossilOnField) return 60;`（v2.187「化石不吃任何 Tool/能量/Stadium 加減」）。
  //   **那條限制我們自己加的，現行卡面與官方規則都沒有**：
  //   ・現行台灣官方卡面只有兩個限制 —— 「不會陷入特殊狀態」「無法撤退」。
  //   ・官方規則 1031 條 Q&A 全文查不到任何「化石不受寶可夢道具影響／HP 固定 60」的條文；
  //     反而 §17.39.I 明示「治癒襁褓**可以**恢復場上化石的 HP」、§17.38.B 化石可被效果KO、
  //     §17.37.C 化石可被進化 —— 在場上就是一隻普通的寶可夢。
  //   ・§128 寶可夢道具通則：「處於附加狀態時，寶可夢道具的效果**皆為有效狀態**。」
  //   ⚠ 舊寫法的來源已查出：`static/cards/M5_jp_legacy.json`（日文預覽版舊文本）曾寫
  //     「無法被附加能量，也不受弱點和抵抗力的影響」—— **現行卡面已刪除這兩句**，程式沒跟上。
  //   ⚠ 而且舊行為是最糟的組合：UI 讓你附、log 說附上了、只有 HP 加成被吞掉。
  //   修法＝**只換 base，不早退**，之後整條既有加成鏈（阻礙之塔 gate → 道具 → 特殊能量 →
  //   場地 → 被動特性）原封不動走完；屬性／卡名不符的（增強【草】能量、引力山岳）本來就不會命中。
  if (inst.fossilOnField) {
    // 化石在場上是 Trainer 卡，pool 查到的 card 沒有 hp/stage —— base 用卡面明寫的 60。
    let fhp = FOSSIL_BASE_HP;
    if (!(state ? isToolsJammed(state, pool) : false)) {
      for (const t of getAllAttachedTools(inst)) {
        const tool = pool.get(t.cardId);
        const bonusFn = tool ? TOOL_HP_BONUS.get(tool.name) : undefined;
        // ⚠ TOOL_HP_BONUS 的 fn 吃「持有者的 Card」做 gate（勇氣護符要 !evolvesFrom、
        //   豪華斗篷要 !isRulePokemon）。化石的 card 是 Trainer：evolvesFrom 為 undefined、
        //   不是規則寶可夢 —— 這兩個 gate 的答案本來就正確，直接把 card 傳進去即可。
        if (bonusFn && card) fhp += bonusFn(card);
      }
    }
    for (const e of inst.energyAttached) {
      const ec = pool.get(e.cardId);
      const fn = ec ? SPECIAL_ENERGY_HP_BONUS.get(ec.name) : undefined;
      if (fn && card) fhp += fn(card, _v6206EnergyCtx);
    }
    // 場地：只有「以【基礎】寶可夢為條件」的那條會命中（走中央述詞，不手刻）。
    const stName = state?.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
    if (stName === '激動競技場' && isBasicPokemonOnField(inst, card)) fhp += 30;
    return Math.max(0, fhp);
  }
  if (!card) return 0;
  let hp = card.hp ?? 0;
  // v5.999：被動「最大HP」特性(雜草魂/生機森巴/大師工藝/腎上腺力量/暴龍根性)被暗夜羽擊/初始化/黏著
  //   束縛壓制時不套用其最大HP加成。state 缺席(部分UI/可用性路徑)→無法判壓制,預設有效(維持現行,避免回歸)。
  const hpAbilityEffective = (i: CardInstance, c: Card, abName: string): boolean => {
    if (!state) return true;
    // >>> v6402-hp-ability-slot-central
    // ⭐v6.402：owner ＋ 位置的推導收斂到中央 fieldSlotOf（收斂前這裡是第三份 inline 迴圈）。
    //   找不到（不在任一方場上）⇒ 沿用舊行為 return true，一個字都沒放寬。
    const _slot = fieldSlotOf(state, i);
    if (!_slot) return true;
    return isAbilityHolderEffective(state, i, c, _slot.ownerIdx, abName, _slot.loc, pool);
    // <<< v6402-hp-ability-slot-central
  };
  // 阻礙之塔（Stadium）會讓道具 HP 加成失效；若未傳 state 則忽略此檢查
  const jammed = state ? isToolsJammed(state, pool) : false;
  if (!jammed) {
    // v3.20 多重轉接：iterate 所有道具（toolAttached + extraTools）
    for (const t of getAllAttachedTools(inst)) {
      const tool = pool.get(t.cardId);
      if (!tool) continue;
      const bonusFn = TOOL_HP_BONUS.get(tool.name);
      if (bonusFn) hp += bonusFn(card);
    }
  }
  // v2.175 特殊能量 HP bonus（增強【草】等）— iterate energyAttached
  for (const e of inst.energyAttached) {
    const ec = pool.get(e.cardId);
    if (!ec) continue;
    const fn = SPECIAL_ENERGY_HP_BONUS.get(ec.name);
    if (fn) hp += fn(card, _v6206EnergyCtx);
  }
  // v2.92：引力山岳（Stadium）— 雙方場上所有【2階進化】寶可夢最大 HP -30
  const stadiumNameHP = state?.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
  if (stadiumNameHP === '引力山岳' && card.stage === 'Stage2') {
    hp = Math.max(0, hp - 30);
  }
  // v2.265：激動競技場（Stadium）— 雙方場上所有【基礎】寶可夢最大 HP +30
  //   v6.112：判準改走中央述詞 isBasicPokemonOnField（化石在場上也是【基礎】寶可夢，
  //   但它的 card 是 Trainer、stage 恆 null，寫 card.stage==='Basic' 永遠不會命中）。
  if (stadiumNameHP === '激動競技場' && isBasicPokemonOnField(inst, card)) {
    hp += 30;
  }
  // v2.382：昂主花葉蒂（Stadium, M4）— 雙方場上所有「超級花葉蒂ex」最大 HP +150
  if (stadiumNameHP === '昂主花葉蒂' && card.name === '超級花葉蒂ex') {
    hp += 150;
  }
  // v2.268 wave 2：max HP 修正類被動特性 ─────────────────────────────────
  // 樂天河童｜生機森巴 (SV9 Stage2 140HP) — 「只要這隻寶可夢在場上，
  //   自己場上所有寶可夢的最大 HP 各「+40」。無論有多少隻⋯不重複。」
  //   只查持有者的所屬玩家是否場上有此特性 → 該玩家所有寶可夢 +40。
  //   要查「擁有者所屬玩家」，需要知道 inst 在哪一邊。直接掃 state.players[*]。
  if (state) {
    for (let _v6376k = 0 as 0 | 1; _v6376k <= 1; _v6376k = (_v6376k + 1) as 0 | 1) {   // ⭐v6376-samba-side-index
      // >>> v6376-max-hp-side
      // ⭐v6.376：中央述詞要的是「持有者在哪一側」⇒ for…of 換成帶 index 的迴圈。
      const p = state.players[_v6376k];
      if (!p) continue;
      // <<< v6376-max-hp-side
      const allP = [...(p.active ? [p.active] : []), ...p.bench];
      // >>> v6376-max-hp-live-iids
      // ⭐⭐v6.376 站長裁定 A-1／A-3：原本只問「**現在**場上有沒有有效的生機森巴」，
      //   所以持有者被同一招打死之後，同一次招式後續的昏厥判定就少了 +40（實測見
      //   as-of-declaration.ts 的名單註解）。這裡先收「現在仍然生效」的持有者 iid，
      //   下一行再交給全站唯一的判準補上「宣告當時生效、且不是被主動移出場」的那一半。
      const _v6376Live = allP.filter(c => {
        const cc = pool.get(c.cardId);
        if (!cc?.abilities?.some(a => a.name === '生機森巴')) return false;
        return hpAbilityEffective(c, cc, '生機森巴');
      }).map(c => c.iid);
      // <<< v6376-max-hp-live-iids
      const hasSamba = _v6376HolderIids(state, _v6376k, '生機森巴', _v6376Live).length > 0;   // ⭐v6376-samba-as-of
      if (!hasSamba) continue;
      // 確認 inst 是這位玩家的寶可夢
      if (allP.some(c => c.iid === inst.iid)) { hp += 40; break; }
    }
  }
  // 修建老匠｜大師工藝 (SV11B Stage2 140HP) — 「這隻寶可夢的最大 HP，
  //   依這隻寶可夢身上附加的【鬥】能量每 1 個『+40』。」
  //   依 host 自身 fighting energy 數量加 HP。
  if (card.name === '修建老匠' && hpAbilityEffective(inst, card, '大師工藝')) {
    // ⭐⭐v6.385b（Fable 5 複審 🟡7）：原本 inline 判「基本【鬥】或 pokemonType===Fighting」，
    //   漏掉 host-aware 的特殊能量 —— 硬岩【鬥】能量（Special，pokemonType 可能是 null）、
    //   古舊能量（視為提供所有屬性）、新衝天能量（附 2 階進化視為 2 個）。實測都算 0 個。
    //   ⇒ 走與「一長再長」「木之重壓」同一支中央述詞（Rule 38）。
    const fightingCount = countEnergyTypeHostAware(inst, 'Fighting', pool,
      { state: state ?? null, ownerIdx: _v6206OwnerIdx ?? null });
    hp += fightingCount * 40;
  }
  // 怖納噬草｜雜草魂 (SV8a Stage1 100HP) — 「這隻寶可夢的最大 HP，
  //   依對手已經獲得的獎賞卡每 1 張『+50』。」
  // v5.897：同名怖納噬草有兩種特性(雜草魂 HP加成 vs 恐慌牢籠 進化混亂,id 14359 M2)。
  //   原本用 card.name==='怖納噬草' 會把 HP 加成錯套到「恐慌牢籠版」→ 玩家回報進化時被加血。
  //   改判「這張卡實際有『雜草魂』特性」才加,恐慌牢籠版不受影響。
  if (state && (card.abilities?.some(a => a.name === '雜草魂') ?? false) && hpAbilityEffective(inst, card, '雜草魂')) {
    // 找出對手側 → 對手獎賞已被「攻擊方」取走，記錄在 state.players[opp].prizes 上
    //   原始獎賞 6 張，prizes.length 為「剩餘張數」，已取 = 6 - prizes.length。
    //   要找「持有者」對手；判斷 inst 屬於哪一邊：
    let ownerIdx: 0 | 1 | -1 = -1;
    for (let i = 0 as 0 | 1; i <= 1; i = (i + 1) as 0 | 1) {
      const p = state.players[i];
      if ((p.active && p.active.iid === inst.iid) || p.bench.some(c => c.iid === inst.iid)) {
        ownerIdx = i; break;
      }
    }
    if (ownerIdx >= 0) {
      const opp = state.players[(1 - ownerIdx) as 0 | 1];
      const oppPrizesTaken = 6 - (opp.prizes?.length ?? 6);
      hp += oppPrizesTaken * 50;
    }
  }
  // v2.122 夠讚狗｜腎上腺力量 — 身上附【惡】能量時最大 HP +100
  //   v2.120 只在 effects.ts 的 internal effectiveHPInline 加了這段，但 UI 的 hpTotal/
  //   hpRemaining 以及實際 KO 判定全走這裡的 getEffectiveHP，導致 HP+100 完全沒真的生效。
  //   搬到這裡 → UI 顯示與 KO 判定一致。
  //   稜鏡能量 on Basic → 視為全屬性能量（含 Darkness）也算數（Leon v2.120 要求）。
  if (card.name === '夠讚狗' && hpAbilityEffective(inst, card, '腎上腺力量')) {
    // ⭐v6.398 收斂（Rule 38）：原本這裡 inline 重寫了一份「身上附有【惡】能量卡」判準
    //   （基本【惡】/pokemonType/稜鏡 on Basic/古舊/夜光/火箭隊 六條），與中央 host-aware
    //   述詞 energyProvidesType 各一份 ⇒ 新特殊能量只會被加進其中一邊。改走中央單一出口。
    const hasDark = inst.energyAttached.some(e => energyProvidesType(inst, e, 'Darkness', pool));
    if (hasDark) hp += 100;
  }
  // v2.355 怪顎龍｜暴龍根性 — 身上附有特殊能量卡時最大 HP +150
  // 卡面：「若這隻寶可夢身上附有特殊能量卡，則最大 HP 值是「+150」。」
  // 判定：energyAttached 中有任意一張 supertype=Energy 且 subtype!=='Basic' 的卡
  if (card.name === '怪顎龍' && card.abilities?.some(a => a.name === '暴龍根性') && hpAbilityEffective(inst, card, '暴龍根性')) {
    const hasSpecial = inst.energyAttached.some(e => {
      const ec = pool.get(e.cardId);
      return ec?.supertype === 'Energy' && ec.subtype !== 'Basic';
    });
    if (hasSpecial) hp += 150;
  }
  // >>> v6347-exeggutor-bloom
  // ⭐v6.347 阿羅拉 椰蛋樹｜一長再長（M6a 002/103・104/103，J，Stage1 150HP【草】）
  // 卡面逐字：「若這隻寶可夢身上附有6個以上【草】能量，則這隻寶可夢的最大HP「+250」。」
  //   ⚠ 「6個以上【草】能量」＝**能量的個數**（不是能量卡的張數）⇒ 走中央 host-aware 述詞
  //     countEnergyTypeBloomAware（含 大竺葵｜繁茂「基本【草】各算 2 個」，以及古舊／稜鏡
  //     （Basic host）等視為【草】的特殊能量），不自己數 pokemonType。
  //   ⚠ 與同區其他最大 HP 特性一樣要過 hpAbilityEffective —— 特性被暗夜羽擊／初始化／
  //     黏著束縛／傳說的熔岩洞（本卡是 Stage1 進化）消除時，+250 不生效。
  if (state && _v6206OwnerIdx != null
      && (card.abilities?.some(a => a.name === '一長再長') ?? false)
      && hpAbilityEffective(inst, card, '一長再長')
      && countEnergyTypeBloomAware(inst, 'Grass', state, _v6206OwnerIdx, pool) >= 6) {
    hp += 250;
  }
  // <<< v6347-exeggutor-bloom
  return hp;
}

/** 台灣卡牌中文屬性名稱 → EnergyType（當 pokemonType 欄位遺漏時備用） */
// 備註：台灣卡面使用「鬥」（例：基本【鬥】能量），舊卡曾用「格」；兩者同對應 Fighting。
// ZH_ENERGY_TYPE: 已下沉 selection-filter.ts（本檔 import 使用）

/**
 * v2.108 共用 helpers — 判定「基本 X 屬性能量」
 * Scraper 對基本能量的 `pokemonType` 欄位通常留空（屬性從卡名【X】推），
 * 所以判斷「基本草能量」時一定要從 name parse，不能信 pokemonType。
 * v2.103 canAffordAttack 的繁茂 check 就是因為只檢查 pokemonType 才整個失效。
 */
// isBasicEnergyOfType: 已下沉 selection-filter.ts（engine re-export）

/**
 * v6.008：取「基本能量卡的屬性」。scraper 對基本能量的 pokemonType 幾乎都留空（現役 68 張基本能量
 *   全部 pokemonType=null）→ 屬性必須從卡名【X】推導。稜鏡充能 / 伊布｜鮮豔捕捉 等「各不同屬性的
 *   基本能量」picker 去重（DistinctTypes）用。回 null=非基本能量或無法判定屬性。
 *   ⚠禁直接讀 card.pokemonType 判基本能量屬性（恒 null → 全被濾掉，玩家「選不了基礎能量」）。
 */
// getBasicEnergyType: 已下沉 selection-filter.ts（engine re-export）

/**
 * v6.010 中央 sanitize 閘（Fable 規劃 P0-1）：RESOLVE_SELECTION 把 client 傳來的 selectedIids 交給
 *   resolver 前先消毒——去掉不在該 pending 對應 zone 的 iid、去重、套 params.validIids 交集、夾到
 *   pending.maxCount。防惡意 client 傳整副牌庫(疊牌)/重複(複製卡)/超量/他 zone 的 iid 作弊。
 *   ⚠語義=sanitize(濾非法項)非 reject(reject 會殘留 pending 造成線上軟鎖,v6.006 災難類)。
 *   ⚠type-aware:distribute(合法用重複編碼計數)/active-energy-discard(能量iid,另有單位邏輯)/
 *     modal-choice(payload 是選項字串非 iid)/reorder-deck-top(來源為 params.candidateIids)一律【原封放行】。
 *   filter 語義(如 BasicEnergy/限ex)本閘不驗,由 resolver 自驗(v6.009)或未來中央 filter evaluator(Stage 2)補。
 */
// >>> v6523-empty-payload-gate
/**
 * ⭐v6.523 這個 pending 宣告的候選（params.validIids）是否至少還有一個在盤面上（任一玩家的任何區域，含附在寶可夢身上的能量／道具）。
 *   只給「空選擇閘」用；牌庫搜尋與 payload 不是 iid 的型別一律回 false（不擋）。
 */
const EMPTY_GATE_SKIP_TYPES = new Set(['deck-search', 'damage-distribute', 'energy-distribute', 'modal-choice', 'reorder-deck-top']);
export function pendingHasLiveDeclaredCandidates(state: GameState, pending: PendingSelection): boolean {
  if (EMPTY_GATE_SKIP_TYPES.has(pending.type)) return false;
  const vi = pending.params?.validIids;
  if (!Array.isArray(vi) || vi.length === 0) return false;
  const want = new Set(vi as string[]);
  const seen = (c: CardInstance | null | undefined): boolean => {
    if (!c) return false;
    if (want.has(c.iid)) return true;
    if ((c.energyAttached ?? []).some(e => want.has(e.iid))) return true;
    if (c.toolAttached && want.has(c.toolAttached.iid)) return true;
    if ((c.extraTools ?? []).some(t => want.has(t.iid))) return true;
    return (c.evolvedFromStack ?? []).some(e => want.has(e.iid));
  };
  // 依型別只看該 picker 會列候選的區域（Fable 審查：候選跑去棄牌區／牌庫時就不是合法目標了，不可算存活）
  const t = pending.type;
  const fieldOnly = FIELD_TARGET_PICKER_TYPES.has(t) || (t === 'active-energy-discard' && pending.params?.fromDiscard !== true);
  const zonesOf = (p: PlayerState): CardInstance[][] =>
    (t === 'hand-discard' || t === 'hand-choose') ? [p.hand]
      : t === 'discard-search' || (t === 'active-energy-discard' && pending.params?.fromDiscard === true) ? [p.discard]
      : [p.hand, p.discard, p.deck, p.prizes, (p as { lostZone?: CardInstance[] }).lostZone ?? []];
  for (const p of state.players) {
    if (seen(p.active) || p.bench.some(seen)) return true;
    if (fieldOnly) continue;
    for (const z of zonesOf(p)) {
      if ((z ?? []).some(c => want.has(c.iid))) return true;
    }
  }
  return false;
}
// <<< v6523-empty-payload-gate
// >>> v6543-under-min-gate
/**
 * ⭐v6.543 少選閘的判準（唯一一份）：消毒後的張數／個數少於 minCount，而且畫面上確實有足夠的候選讓玩家選滿
 *   ⇒ 這不是「玩家選不滿」，是改過的 client／舊版／AI 後備送出來的 ⇒ RESOLVE_SELECTION 原地退回、pending 留著。
 *   ・hand-discard：候選（handDiscardCandidates，與 UI 同一份）≥ minCount 才擋 —— UI 的確定鈕要求選滿 minCount（selectionConfirmFloor）。
 *   ・damage-distribute：有任何可放置目標就擋 —— UI 的確定鈕要求 minCount ≤ 個數 ≤ maxCount（同一目標可放多個）。
 *   ⚠ 候選不足時放行（那是玩家唯一的出口，擋下去會鎖死畫面）；其他型別不碰。
 */
export function selectionUnderMinCount(state: GameState, pending: PendingSelection, clean: string[], pool?: Map<string, Card>): boolean {
  const min = pending.minCount ?? 0;
  if (min < 1 || clean.length >= min) return false;
  const p = state.players[((pending.sourcePlayerIdx ?? pending.actorIdx ?? 0) as 0 | 1)];
  if (!p) return false;
  if (pending.type === 'hand-discard') {
    return handDiscardCandidates(pending.filter, pending.params as Record<string, unknown> | undefined, p.hand, pool).length >= min;
  }
  if (pending.type === 'damage-distribute') {
    return damageDistributeCandidates(pending.params as Record<string, unknown> | undefined, p).length > 0;
  }
  return false;
}
// <<< v6543-under-min-gate
export function sanitizeSelectedIids(state: GameState, pending: PendingSelection, iids: string[], pool?: Map<string, Card>): string[] {
  if (!Array.isArray(iids) || iids.length === 0) return Array.isArray(iids) ? iids : [];
  const t = pending.type;
  const srcIdx = ((pending.sourcePlayerIdx ?? pending.actorIdx ?? 0) as 0 | 1);
  const p = state.players[srcIdx];
  // v6.010:保守只消毒 deck-search(暗碼迷疊牌/稜鏡去重的實際漏洞面;zone=deck 明確、無合法重複、
  //   無 resolver 讀非牌庫 iid)。hand/場上/heal-target 等通用型別 resolver 讀取語義多變(神奇糖果
  //   heal-target 進化目標走此型)→誤擋風險高,一律【原封放行】,由 resolver 自驗或 Stage 2 filter evaluator 補。
  // ⭐⭐⭐ v6.174：非 deck-search 型別不再「完全原封放行」——一律再套一層 `params.validIids` 交集。
  //   `validIids` 是「這個 picker 到底能勾什麼」的權威（UI 的 selectionItemsRaw 與 ai.ts 都只從它產候選），
  //   所以任何不在其中的 iid 必然是失效 / 版本 skew / 竄改的產物，沒有任何合法情境。
  //   過去原封放行 ⇒ 失效 iid 一路穿到 resolver，而站內大量 resolver 把「目標解析失敗」寫成
  //   *只把 log 的名字寫成 `?`*、破壞性副作用卻已經先做掉了（玩家回報：火焰雞ex｜沸騰鬥志
  //   把棄牌區的基本能量從遊戲中刪掉卻沒附到任何寶可夢身上）。這一刀讓 150+ 個場上目標型
  //   resolver 一次拿到「要嘛有效、要嘛空」的輸入。
  //   ⚠ 三類排除（語義上 validIids 不是 payload 白名單，或 payload 根本不是 iid）：
  //     ・damage-distribute / energy-distribute：合法用**重複** iid 編碼「分配幾個」，
  //       且 resolver 內已各自有 allowSet 檢查；這裡不濾也不去重。
  //     ・modal-choice：payload 是選項 id 字串（'keep' / 'retry' …），不是 iid。
  //     ・reorder-deck-top：候選來源是 params.candidateIids，且 payload 帶「順序」語義。
  const VALID_IIDS_GATE_EXEMPT = new Set(['damage-distribute', 'energy-distribute', 'modal-choice', 'reorder-deck-top']);
  let zone: { iid: string }[] | undefined;
  // >>> v6543-payload-count-central
  // ⭐v6.543（小問題批次：高級球丟 0／1 張照樣搜尋、吃飽先送 2 張附 2 張、奇異駭入送 9 個憑空多 90 傷害）：
  //   ・hand-discard：一律收斂到中央候選（來源手牌 ∩ validIids ∩ 已收錄 filter ＝ UI 顯示的同一份），去重、夾 maxCount。
  //     54 個 producer 實查：sourcePlayerIdx 一律是「被丟手牌的那一方」⇒ 以它的手牌為來源區不會誤殺。
  //   ・damage-distribute：payload 合法用重複 iid 編碼數量 ⇒ 不去重、不濾（resolver 各自驗目標），只把總數夾在 maxCount。
  //   少於 minCount 的情況交給 RESOLVE_SELECTION 的少選閘（selectionUnderMinCount）退回重選。
  if (t === 'hand-discard' && p && Array.isArray(p.hand)) {   // 沒有 hand 欄位的殘缺盤面 ⇒ fail-open（不 crash）
    const okSet = new Set(handDiscardCandidates(pending.filter, pending.params as Record<string, unknown> | undefined, p.hand, pool).map(c => c.iid));
    const seenH = new Set<string>();
    const outH: string[] = [];
    for (const iid of iids) {
      // >>> v6644-sanitize-cap-first
      // ⭐v6.644：先判上限再收（原本先 push 再比 ⇒ maxCount 0 的「只能檢視」照樣收 1 張）
      if (typeof pending.maxCount === 'number' && outH.length >= pending.maxCount && !isGroupsFilter(pending.filter)) break;   // ⭐v6.668 多組選擇先分組再夾總數（見下方）
      // <<< v6644-sanitize-cap-first
      if (seenH.has(iid) || !okSet.has(iid)) continue;
      seenH.add(iid); outH.push(iid);
    }
    // >>> v6668-selection-groups
    // ⭐v6.668 從手牌「最多各 1 張」（filter 'Groups'）：同一份每組上限（首見保留）
    if (pool && isGroupsFilter(pending.filter)) {
      const instsH = outH.map(iid => p.hand.find(c => c.iid === iid)).filter((c): c is CardInstance => !!c);
      //   先分組再夾總數：[火,火,鬥] 不可以先被夾成 [火,火] 再分組成只剩 [火]（鬥被誤丟）
      const grouped = sanitizeSelectionSet('hand-discard', pending.filter ?? '', instsH, pool, { params: pending.params as Record<string, unknown> | undefined });
      return typeof pending.maxCount === 'number' ? grouped.slice(0, Math.max(0, pending.maxCount)) : grouped;
    }
    // 沒傳 pool 的舊呼叫端：照樣夾總數（與牌庫分支對稱，審查 P3-2）
    if (isGroupsFilter(pending.filter) && typeof pending.maxCount === 'number') return outH.slice(0, Math.max(0, pending.maxCount));
    // <<< v6668-selection-groups
    return outH;
  }
  if (t === 'damage-distribute') {
    return typeof pending.maxCount === 'number' && iids.length > pending.maxCount ? iids.slice(0, Math.max(0, pending.maxCount)) : iids;
  }
  // <<< v6543-payload-count-central
  if (t === 'deck-search') zone = p?.deck;
  else {
    const viRaw = pending.params?.validIids;
    if (VALID_IIDS_GATE_EXEMPT.has(t)) return iids;
    if (!Array.isArray(viRaw)) {
      // ⭐⭐⭐ v6.176：**場上目標型 picker 的兜底**。
      //   v6.174 把「有宣告 validIids 的」納入中央閘，但站內仍有 80 個 minCount>=1 的
      //   場上目標型 pending **沒有**宣告 —— 它們完全不經消毒閘，舊版 client（不帶 pending
      //   蓋章）送任何 iid 都會原封進 resolver。沸騰鬥志「附給 ?」就是這樣來的
      //   （送進來的是**棄牌區能量**的 iid，根本不是場上寶可夢）。
      //   ⇒ 沒宣告時就用 UI 產候選的**同一份述詞**即時算出「該側場上」當白名單。
      //   ・即時算（不寫進 params）⇒ 永遠與當下盤面一致，不會有快照過期把玩家鎖住的問題。
      //   ・與 UI 的 selectionCandidates 同源 ⇒ 玩家看得到的一定勾得動（v6.109）。
      //   ⚠ 這是**兜底**不是卡面：卡面比「該側場上」窄的（只能選有能量的／非 ex／受傷的…）
      //     仍必須由呼叫端宣告 params.validIids —— 這一刀不會讓那些卡變正確，只是不再裸奔。
      if (!FIELD_TARGET_PICKER_TYPES.has(t) || !p) return iids;
      const baseSet = new Set(fieldPickerBaseIids(t, p, pending.params?.includeActive === true));
      return iids.filter((iid) => baseSet.has(iid));
    }
    const allowSet = new Set(viRaw as string[]);
    // >>> v6669-fishnet-groups
    // ⭐v6.669 棄牌區的多組選擇（豐收漁網）：validIids 交集後，再依組別每組最多 N 張（首見保留）、去重、夾總數
    if (t === 'discard-search' && pool && isGroupsFilter(pending.filter) && p && Array.isArray(p.discard)) {
      const seenD = new Set<string>();
      const instsD: CardInstance[] = [];
      for (const iid of iids) {
        if (seenD.has(iid) || !allowSet.has(iid)) continue;
        const inst = p.discard.find(c => c.iid === iid);
        if (!inst) continue;
        seenD.add(iid); instsD.push(inst);
      }
      const groupedD = sanitizeSelectionSet('discard-search', pending.filter ?? '', instsD, pool, { params: pending.params as Record<string, unknown> | undefined });
      return typeof pending.maxCount === 'number' ? groupedD.slice(0, Math.max(0, pending.maxCount)) : groupedD;
    }
    // <<< v6669-fishnet-groups
    // >>> v6672-sanitize-dedupe-cap
    // ⭐v6.672（審查 P2-3）：有宣告 validIids 的 picker 一律去重＋夾 maxCount（豁免型別已在上面原封放行）。
    //   原本只做交集 ⇒ 改過的 client 送同一個 iid 兩次、或送超過上限的張數，resolver 照單全收（潛入補給、沙漠之風）。
    const _seenV = new Set<string>();
    const _outV = iids.filter((iid) => { if (_seenV.has(iid) || !allowSet.has(iid)) return false; _seenV.add(iid); return true; });
    return typeof pending.maxCount === 'number' ? _outV.slice(0, Math.max(0, pending.maxCount)) : _outV;
    // <<< v6672-sanitize-dedupe-cap
  }
  const zoneSet = new Set((zone ?? []).map(c => c.iid));
  const vi = pending.params?.validIids as string[] | undefined;
  const validSet = Array.isArray(vi) ? new Set(vi) : null;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const iid of iids) {
    // >>> v6644-sanitize-cap-first
    // ⭐v6.644：先判上限再收（原本先 push 再比 ⇒ maxCount 0 的「只能檢視」牌庫搜尋照樣收 1 張，可從牌庫拿走 1 張卡）
    if (typeof pending.maxCount === 'number' && out.length >= pending.maxCount && !isGroupsFilter(pending.filter)) break;   // ⭐v6.668 多組選擇先分組再夾總數（見下方）
    // <<< v6644-sanitize-cap-first
    if (seen.has(iid) || !zoneSet.has(iid)) continue;
    if (validSet && !validSet.has(iid)) continue;
    seen.add(iid); out.push(iid);
  }
  // v6.018 批5 Stage2:對「已收錄 filter」做語義驗證——把不符卡面 filter 的 client iid 濾掉（稜鏡塞非能量卡等）。
  //   單項三態 fail-open：evaluateSelectionFilter 回 false 才濾，回 null（未收錄/查不到卡）一律保留，不誤殺；
  //   pool 缺席（舊呼叫者/測試未傳）時跳過。閘與 UI/AI 用同一 predicate → 玩家合法候選必過閘。
  const f = pending.filter;
  if (pool && f && isKnownSelectionFilter('deck-search', f)) {
    const bySemantic = out.filter((iid) => {
      const inst = (zone ?? []).find((c) => c.iid === iid) as CardInstance | undefined;
      const card = inst ? pool.get(inst.cardId) : undefined;
      // v6.129：必須傳 pending.params —— TOP 型 filter（'DarknessPokemon:TOP7' 等）的
      //   predicate 要拿 params.topNIids 才判得出「在不在牌庫頂 N 張內」。
      //   空 ctx 會讓 topN 集合為空 ⇒ 玩家**合法**選的卡也被濾掉（效果靜默失效）。
      return evaluateSelectionFilter('deck-search', f, { iid }, card,
        { params: pending.params as Record<string, unknown> | undefined }) !== false;
    });
    // set-level 去重（BasicEnergy:DistinctTypes 首見保留）；語義=sanitize 非 reject
    const insts = bySemantic
      .map((iid) => (zone ?? []).find((c) => c.iid === iid) as CardInstance | undefined)
      .filter((c): c is CardInstance => !!c);
    // >>> v6668-selection-groups
    // ⭐v6.668 多組選擇（params.groups）的「每組最多 N 張」也在這裡收（同一個 sanitizeSelectionSet）⇒ 要傳 params
    const _setClean = sanitizeSelectionSet('deck-search', f, insts, pool, { params: pending.params as Record<string, unknown> | undefined });
    //   多組選擇上面沒有先夾總數（先分組再夾），這裡補夾
    return isGroupsFilter(f) && typeof pending.maxCount === 'number' ? _setClean.slice(0, Math.max(0, pending.maxCount)) : _setClean;
    // <<< v6668-selection-groups
  }
  // ⭐v6.668 沒傳 pool 的舊呼叫端：多組選擇照樣夾總數（不分組也不可以超過上限）
  if (isGroupsFilter(f) && typeof pending.maxCount === 'number') return out.slice(0, Math.max(0, pending.maxCount));
  return out;
}

/**
 * v4.963：通用版 — 不限 Basic 能量 + name【X】 fallback。
 *   未來新代碼用此 helper 認「視為提供 X 屬性的能量卡」，避免 scraper pokemonType=null 誤判。
 *   涵蓋：基本【X】能量 + 特殊【X】能量（卡名含【X】如「泡沫【水】能量」）。
 *   不涵蓋：新衝天 / 稜鏡 / 古舊 / 夜光（卡名無【X】），caller 自加 special-case。
 */
export function isEnergyOfType(ec: Card | undefined, type: EnergyType): boolean {
  if (!ec || ec.supertype !== 'Energy') return false;
  if (ec.pokemonType === type) return true;
  const m = ec.name.match(/【(.+?)】/);
  if (!m) return false;
  return ZH_ENERGY_TYPE[m[1]] === type;
}

/**
 * v5.702：單一附加能量「依 host 視為提供某屬性幾個單位」host-aware 單一來源（移自 effects.ts，
 *   放 engine 底層讓 getUsableAbilities 可用性 gate 與 effects 發動 handler 共用同一函式，
 *   修「移動邏輯改 host-aware 但可用性 gate 沒一併改」型不一致）。
 *   稜鏡(Basic=全屬性/進化=僅Colorless)/新衝天(Stage2=全屬性)/燃火/古舊(全屬性)/火箭隊。
 */
export function energyTypeUnitsHostAware(host: { cardId: string }, e: { cardId: string }, type: EnergyType, pool: Map<string, Card>): number {
  // ⭐v6.401：整段改委派給中央 energyUnitsOnHost（收斂前這裡 inline 了六張特殊能量）。
  //   「視為提供幾個某屬性」＝ 單位清單裡有幾個單位的 types 含該屬性。
  let n = 0;
  for (const u of energyUnitsOnHost(e, host, pool)) if (u.types.includes(type)) n++;
  return n;
}

/** v5.702：「這張附加能量當下是否視為提供某屬性」host-aware 述詞（選/移/丟「【X】能量」一律走此，禁 isEnergyOfType）。 */
export function energyProvidesType(host: { cardId: string }, e: { cardId: string }, type: EnergyType, pool: Map<string, Card>): boolean {
  return energyTypeUnitsHostAware(host, e, type, pool) > 0;
}

/**
 * v2.108：場上是否有「大竺葵｜繁茂」在 ownerIdx 玩家側？
 * 繁茂：自己所有寶可夢身上的「基本【草】能量」視為各提供 2 個【草】能量
 * （這個特性的效果不會重複，多隻大竺葵也只算一次）。
 */
export function hasBloomAbilityOnField(
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  pool: Map<string, Card>,
): boolean {
  if (!state || ownerIdx == null) return false;
  // v5.601：繁茂 holder 被振翼髮暗夜羽擊/海兔獸黏著束縛/鐵荊棘ex初始化消除時不算 → 委派中央 hasBloomOnField。
  return hasBloomOnField(state, ownerIdx, pool);
}

/**
 * 取得一張能量卡提供的能量類型列表。
 * 基礎能量：1 個對應屬性；若 pokemonType 欄位未填，從卡名【X】推斷。
 * 特殊能量：M2 先一律視為 1 Colorless（M4 再完整實裝）。
 */
/**
 * 已知特殊能量 → 提供的能量屬性對應表。
 * 未列表的特殊能量依然依舊 fallback 為 1 個 Colorless。
 * 這裡只處理「屬性」——特殊能量的其他效果（例如硬岩的免疫效果）走 effects.ts / engine 層邏輯。
 */
/** ⭐v6.401：全屬性清單 —— 收斂前 countEnergy 與 canAffordAttack 各自有一份 local ALL_TYPES。 */
const ALL_ENERGY_TYPES: EnergyType[] = ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'];

const SPECIAL_ENERGY_TYPES: Record<string, EnergyType[]> = {
  '硬岩【鬥】能量': ['Fighting'],
  '富裕能量': ['Colorless'],     // ACE SPEC — 視為 1【無】能量（附加時抽 4 走 effects）
  '感應【超】能量': ['Psychic'], // 視為 1【超】能量（附加到【超】寶可夢時搜尋基礎【超】，走 effects）
  // v2.35：火箭隊能量 — 只可附於「火箭隊的寶可夢」身上，視為 2 個「2 種屬性」的能量【超】與【惡】。
  // 以 [Psychic, Darkness] 表示 1 超 + 1 惡 = 共 2 單位；非火箭隊寶可夢時由 SPECIAL_ENERGY_ATTACH hook 自棄。
  '火箭隊能量': ['Psychic', 'Darkness'],
  // v2.103 古舊能量（ACE SPEC）— 視為 1 個所有屬性的能量（1 unit 但 types 含全屬性，可付任何 cost slot）
  '古舊能量': ['Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Dragon', 'Colorless'],
  // v2.103 燃火能量 — 視為 1 個【無】能量；若附於進化寶可夢則視為 3 個【無】能量（由 canAffordAttack 內 inline 判定）
  '燃火能量': ['Colorless'],
  // v2.113 稜鏡能量 — 1 個【無】；若附於非【基礎】寶可夢則視為 1 個所有屬性（inline）
  '稜鏡能量': ['Colorless'],
  // v2.113 新衝天能量（ACE SPEC）— 1 個【無】；若附於【2 階進化】寶可夢則視為 2 個所有屬性（inline）
  '新衝天能量': ['Colorless'],
  // v2.133 薄霧能量 — 視為 1 個【無】能量。
  //   v2.138 起「附有的寶可夢不受對手招式效果影響」已在 hasEffectShield helper 實裝。
  '薄霧能量': ['Colorless'],
  // v2.195 燃料【火】能量 — 視為 1 個【火】能量。
  //   附加效果（招式效果丟棄時放回手牌）由 ATTACK pipeline 的 fuelFireSnapshotIids
  //   類比 boomerang revive 處理。
  '燃料【火】能量': ['Fire'],
  // v2.330 增強【草】能量 — 視為 1 個【草】能量；HP+20 由 SPECIAL_ENERGY_HP_BONUS hook 處理。
  '增強【草】能量': ['Grass'],
  // v2.330 泡沫【水】能量 — 視為 1 個【水】能量；免疫灼傷/中毒由 SPECIAL_ENERGY_STATUS_IMMUNE hook 處理。
  '泡沫【水】能量': ['Water'],
  // v2.330 磁鐵【鋼】能量 — 視為 1 個【鋼】能量；撤退為 0 由 SPECIAL_ENERGY_RETREAT_MOD hook 處理。
  '磁鐵【鋼】能量': ['Metal'],
  // v4.87 閃電能量（M5）— 視為 1 個【雷】能量；附加者使用招式對對手戰鬥寶可夢 +20 傷害
  //   (+20 buff 由 engine damage calc inline 套用，weakness 前)
  '伏特【雷】能量': ['Lightning'],
  // v5.065 暗影【惡】能量（M5）— 視為 1 個【惡】能量；附加者在備戰位免疫對手招式傷害
  //   (備戰位免疫由 defense.ts canApplyEffectToTarget 1c 處理；惡屬性限定)
  //   起源：v5.022 改名「暗影惡能量」→「暗影【惡】能量」但 SPECIAL_ENERGY_TYPES 表
  //   漏加 entry，導致對戰時 fallback 到 ['Colorless'] → 玩家附了也無法滿足
  //   惡屬性招式能量需求（玩家 v5.064 後回報）。
  '暗影【惡】能量': ['Darkness'],
};

export function getEnergyProvided(cardId: string, pool: Map<string, Card>): EnergyType[] {
  const c = pool.get(cardId);
  if (!c || c.supertype !== 'Energy') return [];
  if (c.subtype === 'Basic') {
    if (c.pokemonType) return [c.pokemonType];
    // 從卡名解析，例如「基本【惡】能量」→ 'Darkness'
    const m = c.name.match(/【(.+?)】/);
    if (m) {
      const t = ZH_ENERGY_TYPE[m[1]];
      if (t) return [t];
    }
  }
  // 特殊能量：先查表；未登記者先看卡名的【X】，最後才 fallback 為 Colorless
  // ⭐v6.400：補「卡名【X】」這一層 —— 站上**現有**的特殊能量全部都在表裡，所以這是
  //   **行為零變化**的改動（守衛 test-v6400 的 F1 逐張釘住）；它的意義是：日後新增一張
  //   「泡沫【水】能量」這種卡名自帶屬性的特殊能量時，就算忘了加進 SPECIAL_ENERGY_TYPES，
  //   也不會靜默退化成【無】（那會讓玩家付不出有色費用）。
  if (SPECIAL_ENERGY_TYPES[c.name]) return SPECIAL_ENERGY_TYPES[c.name];
  const sm = c.name.match(/【(.+?)】/);
  if (sm) {
    const st = ZH_ENERGY_TYPE[sm[1]];
    if (st) return [st];
  }
  return ['Colorless'];
}

/**
 * 計算一隻寶可夢附加的能量總量（按屬性分類）。
 * 回傳 Map<EnergyType, number>
 *
 * v2.120：host-aware — 某些特殊能量（稜鏡能量）根據 host 寶可夢階段提供不同屬性：
 *   稜鏡能量 on Basic → 視為所有屬性（Leon 要求修正 v2.113 反邏輯）
 *   稜鏡能量 on Evolution → 僅無色
 * 新衝天能量 on Stage2 → 視為所有屬性×2；其他 → 無色×1
 * 這些都要反映到 countEnergy，才能讓腎上腺力量等判定「身上有惡能量」正確生效。
 */
export function countEnergy(
  pokemon: CardInstance,
  pool: Map<string, Card>
): Map<EnergyType, number> {
  // ⭐v6.401：整段改委派給中央 energyUnitsOnHost（收斂前這裡 inline 了稜鏡／新衝天／燃火三張，
  //   其餘走 getEnergyProvided）。⚠ 火箭隊能量因此由「【超】【惡】各 1」變成「各 2」——
  //   卡面「視為提供2個【超】【惡】2種屬性的能量」，付費端與篩選端本來就算 2（站長 v6.401 裁示）。
  const map = new Map<EnergyType, number>();
  for (const e of pokemon.energyAttached) {
    for (const u of energyUnitsOnHost(e, pokemon, pool)) {
      for (const ty of u.types) map.set(ty, (map.get(ty) ?? 0) + 1);
    }
  }
  return map;
}

/**
 * 能量「單位」：描述單一個能量在成本檢查時可視為哪些屬性。
 * - 基本能量：1 個單位、types=[對應屬性]（純種）
 * - 硬岩【鬥】/ 感應【超】：1 個單位、types=[對應屬性]
 * - 富裕能量：1 個單位、types=['Colorless']（通吃 Colorless slot；遇到有色需求不可用）
 * - 火箭隊能量：2 個單位、types=['Psychic','Darkness']（任意當作超或惡）
 * - 其他未登記特殊能量 fallback：1 個單位、types=['Colorless']
 *
 * 成本檢查會以 unit 為單位做匹配（每個 unit 最多付 1 個 cost slot），
 * 所以 1 張火箭隊能量能付 2 超、或 2 惡、或 1 超 1 惡，而不是寫死 1 超 + 1 惡。
 */
export type EnergyUnit = { types: EnergyType[] };

/** ⭐⭐⭐ v6.401：一張能量卡「附在這個 host 身上視為提供哪些能量單位」的**唯一**來源。
 *
 * 【為什麼要有這一支】v6.400 的守衛把分歧列管之後，站長裁示「把付招式費用那條核心路徑
 * 也一起收斂」。在此之前，同一件事在 engine 裡**分散五處各寫一次**：
 *   ① countEnergy（稜鏡／新衝天／燃火 inline ＋ getEnergyProvided）
 *   ② getEnergyUnits（火箭隊／古舊 inline ＋ SPECIAL_ENERGY_TYPES 表）
 *   ③ totalEnergyUnits（燃火／新衝天／繁茂 inline）
 *   ④ energyTypeUnitsHostAware（六張 inline）
 *   ⑤ canAffordAttack（燃火／稜鏡／新衝天／繁茂 inline ＋ getEnergyUnits）
 * 五份彼此有真實分歧（火箭隊 ① 算 1 而 ④⑤ 算 2；「是不是進化」的判準 ⑤ 少了 evolvesFrom…）。
 * v6.401 起五處**全部委派給這一支**，Rule 38 的債一次清掉。
 *
 * ⚠ host 可以是 null（② getEnergyUnits 的簽名只有 cardId，拿不到 host）。
 *   這時稜鏡／新衝天／燃火一律走**保守分支**（等同收斂前 SPECIAL_ENERGY_TYPES 給的「1 個【無】」）
 *   —— 行為與收斂前逐格相同，**不要**改成「當作非進化」。
 * ⚠ 「host 是不是進化」統一用「stage/subtype 是 Stage1／Stage2 **或** 有 evolvesFrom」。
 *   ⑤ canAffordAttack 原本少了 evolvesFrom 那一項（①④ 都有）——
 *   live 卡池裡「有 evolvesFrom 但 stage 不是 Stage1/Stage2」的只有 4 張，全是 E／F 標與無標，
 *   **H/I/J 一張都沒有** ⇒ 統一判準對標準賽零影響（守衛 F2 釘住這個事實）。
 * ⚠ opts.bloom（大竺葵｜繁茂：自己場上的**基本【草】**能量各視為 2 個）是 state-dependent，
 *   由呼叫端算好再傳進來 —— 本函式只看「能量卡 ＋ host」。
 */
export function energyUnitsOnHost(
  e: { cardId: string },
  host: { cardId: string } | null | undefined,
  pool: Map<string, Card>,
  opts?: { bloom?: boolean },
): EnergyUnit[] {
  const c = pool.get(e.cardId);
  if (!c || c.supertype !== 'Energy') return [];
  const hostCard = host ? pool.get(host.cardId) : null;
  const hasHost = !!hostCard;
  const hostStage = hostCard?.stage ?? hostCard?.subtype;
  const hostIsEvolution = hostStage === 'Stage1' || hostStage === 'Stage2' || !!hostCard?.evolvesFrom;
  const hostIsStage2 = hostStage === 'Stage2';
  const ALL = (): EnergyUnit => ({ types: [...ALL_ENERGY_TYPES] });
  const C = (): EnergyUnit => ({ types: ['Colorless'] });

  // ⭐ 大竺葵｜繁茂：基本【草】能量視為 2 個【草】（bloom 是否成立由呼叫端判斷）
  if (opts?.bloom && isBasicEnergyOfType(c, 'Grass')) {
    return [{ types: ['Grass'] }, { types: ['Grass'] }];
  }
  // ── host-dependent 三張（卡面明寫「若附於…則…」）─────────────────────
  //   稜鏡能量：「若附於【基礎】寶可夢身上，則視為提供1個所有屬性的能量。」
  if (c.name === '稜鏡能量') return (hasHost && !hostIsEvolution) ? [ALL()] : [C()];
  //   新衝天能量：「若附於【2階進化】寶可夢身上，則視為提供2個所有屬性的能量。」
  if (c.name === '新衝天能量') return (hasHost && hostIsStage2) ? [ALL(), ALL()] : [C()];
  //   燃火能量：「若附於進化寶可夢身上，則視為提供3個【無】能量。」
  if (c.name === '燃火能量') return (hasHost && hostIsEvolution) ? [C(), C(), C()] : [C()];
  // ── 與 host 無關、但表達不進 SPECIAL_ENERGY_TYPES 的三張 ────────────────
  //   古舊能量（ACE SPEC）：「視為提供1個所有屬性的能量。」
  if (c.name === '古舊能量') return [ALL()];
  //   夜光能量（G 標）：「視為提供1個所有屬性的能量。」
  //   ⚠ 卡面第二段「若身上附有這張卡以外的特殊能量卡，則視為提供1個【無】能量」**未實作**
  //     （本函式只看單張能量＋host，看不到身上其他能量）。G 標不在標準賽範圍，先照第一段。
  if (c.name === '夜光能量') return [ALL()];
  //   火箭隊能量：「視為提供2個【超】【惡】2種屬性的能量。」＝ 2 個單位、每個可當超或惡
  if (c.name === '火箭隊能量') return [{ types: ['Psychic', 'Darkness'] }, { types: ['Psychic', 'Darkness'] }];
  // ── 其餘（基本能量 ＋ 一般特殊能量）：問成本端那一份表 ─────────────────
  return getEnergyProvided(e.cardId, pool).map((ty) => ({ types: [ty] }));
}

// >>> v6683-energy-choice-sig
/**
 * ⭐v6.683 「丟哪一張能量」要不要讓玩家選的唯一判準：signature 相同的兩張能量可以互換（自動丟），不同就要問。
 *   基本能量：B:＋提供的單位；特殊能量：S:＋卡名＋提供的單位（不同的特殊能量即使提供相同能量，效果也不同——
 *   玩家回報長耳兔附薄霧＋富裕撤退被自動丟掉富裕；v5.324 只分基本／特殊，v6.683 加卡名）。
 */
export function energyChoiceSignature(inst: { cardId: string }, pool: Map<string, Card>): string {
  const card = pool.get(inst.cardId);
  const subtypePrefix = card?.subtype === 'Special' ? 'S:' + (card?.name ?? '') + ':' : 'B:';
  const units = getEnergyUnits(inst.cardId, pool);
  if (units.length === 0) return subtypePrefix + (card?.name ?? 'unknown');
  // 多單位（如火箭隊能量）與單純基本能量視為不同 signature
  return subtypePrefix + units.map(u => [...u.types].sort().join(',')).sort().join('|');
}
/** 這組能量是否全部可以互換（signature 只有一種）⇒ 丟哪幾張都一樣，可以自動丟。 */
export function energiesInterchangeable(insts: { cardId: string }[], pool: Map<string, Card>): boolean {
  return new Set(insts.map(e => energyChoiceSignature(e, pool))).size <= 1;
}
/**
 * ⭐v6.683 要丟 need 個（單位）時，唯一合法的選法是不是「全部丟」：拿掉任何一張剩下的單位就不夠。
 *   （單位 host-aware：繁茂、燃火、新衝天…走 totalEnergyUnits。）
 */
export function energyDiscardForcedAll(insts: CardInstance[], need: number, pool: Map<string, Card>, state?: GameState, ownerIdx?: 0 | 1, host?: CardInstance): boolean {
  return need > 0 && energySelectionValid(insts.map(energyUnitCounter(pool, state, ownerIdx, host)), need, 'necessary');
}
// <<< v6683-energy-choice-sig

export function getEnergyUnits(cardId: string, pool: Map<string, Card>): EnergyUnit[] {
  // ⭐v6.401：整段改委派給中央 energyUnitsOnHost（host 傳 null ⇒ 稜鏡／新衝天／燃火
  //   走保守分支，與收斂前的 SPECIAL_ENERGY_TYPES 給的「1 個【無】」逐格相同）。
  return energyUnitsOnHost({ cardId }, null, pool);
}

/**
 * 計算一組附加能量的總「單位數」（用於撤退成本判定）。
 * 基本能量 / 一般特殊能量：1 張 = 1 unit
 * 火箭隊能量：1 張 = 2 units（等同 2 顆無屬性）
 * 未登記能量 fallback：1 張 = 1 unit（getEnergyUnits 回 [{Colorless}]）
 * 找不到卡的保底：1 unit（避免異常讓玩家卡死）。
 *
 * v2.108：加 state + ownerIdx 可選參數；若提供且場上有大竺葵｜繁茂，
 *   則基本【草】能量視為 2 units（撤退支付能量時生效）。
 */
export function totalEnergyUnits(
  attached: CardInstance[],
  pool: Map<string, Card>,
  state?: GameState,
  ownerIdx?: 0 | 1,
  hostInst?: CardInstance,
): number {
  const unitOf = energyUnitCounter(pool, state, ownerIdx, hostInst);
  return attached.reduce((total, e) => total + unitOf(e), 0);
}

// >>> v6684-energy-unit-counter
/** 單一盤面重複計數時，先讀一次繁茂是否有效。 */
export function energyUnitCounter(pool: Map<string, Card>, state?: GameState, ownerIdx?: 0 | 1, host?: CardInstance) {
  const options = { bloom: hasBloomAbilityOnField(state, ownerIdx, pool) };
  // 保留未知卡的原始保底；燃火／新衝天等倍率由實際附加對象決定。
  return (e: { cardId: string }) => Math.max(1, energyUnitsOnHost(e, host, pool, options).length);
}
// <<< v6684-energy-unit-counter

/**
 * 判斷招式能量需求是否滿足。
 * 以「能量單位」做匹配：每個 unit 最多付 1 個 cost slot。
 * - 'Colorless' cost 可由任何 unit 支付（包括 types=['Psychic'] 的純種單位）。
 * - 有色 cost 必須由 types 中有該色的 unit 支付。
 * 使用回溯確保如「火箭隊能量+基本超」這類混合能量組合能正確分配。
 */
/**
 * ⭐v6.530「這一招實際所需的能量」唯一一份（canAffordAttack 與「比使用這個招式所需的能量多 N 個」型招式共用）。
 *   官方 Q&A（PTCG_RULES，反擊增幅器 × 電擊魔獸ex｜高電壓壓制）：附反擊增幅器（所需能量 -1【無】）與 4 個【雷】能量時
 *   「可以」增加 100 點 ⇒ 「所需的能量」是**套用增減之後**的數量，不是印刷費用。
 *   shinyCrystal：璀璨結晶「減少的能量任何屬性皆可」⇒ 由 canAffordAttack 嘗試每一種扣法；算「所需數量」時固定 -1。
 */
export function effectiveAttackCost(
  pokemon: CardInstance,
  cost: EnergyType[],
  pool: Map<string, Card>,
  state?: GameState,
  attackerIdx?: 0 | 1,
  attackName?: string,
): { cost: EnergyType[]; shinyCrystal: boolean } {
  // v2.78 鼓擊 — 招式所需 +N【無】
  if (pokemon.attackCostIncreaseColorlessThisTurn && pokemon.attackCostIncreaseColorlessThisTurn > 0) {
    cost = [...cost, ...Array(pokemon.attackCostIncreaseColorlessThisTurn).fill('Colorless' as EnergyType)];
  }
  // v3.77 夜間礦山（Stadium）— 雙方場上所有「太晶」寶可夢使用招式所需的能量 +1【無】
  //   卡面：「雙方場上所有『太晶』寶可夢使用招式所需的能量，各增加 1 個【無】能量。」
  //   條件：state.activeStadium === '夜間礦山' + attacker.tags 含「太晶」
  if (state && state.activeStadium) {
    const stadiumCardForNightMine = pool.get(state.activeStadium.cardId);
    const atkCardForNightMine = pool.get(pokemon.cardId);
    if (stadiumCardForNightMine?.name === '夜間礦山' && atkCardForNightMine?.tags?.includes('太晶')) {
      cost = [...cost, 'Colorless' as EnergyType];
    }
  }
  // v2.127 酋雷姆｜反等離子 — 對手棄牌區若有「阿克羅瑪」相關卡，三重冰霜成本改為 1 顆【無】
  if (state && attackName) {
    const attackerCard = pool.get(pokemon.cardId);
    const attackerName = attackerCard?.name ?? '';
    // ⭐⭐v6.145 中央閘：以下每一個「**特性**改寫招式所需能量」的點，都必須先問
    //   「這個特性此刻還有效嗎」（初始化／監視塔／熔岩洞／暗夜羽擊／黏著束縛）。
    //   在此之前 7 個點全部沒問 → 特性被消除後減費照樣生效（行為端實測 7/7 皆中）。
    //   ⚠ 只 gate「特性」來源；招式自帶條件（觸手激怒／反撲剪）、場地（夜間礦山）、
    //     道具（反擊增幅器／赫普的講究頭帶）不是特性，不走這個閘。
    const abilityOn = (abilityName: string): boolean =>
      isCostModifierAbilityEffective(state, pokemon, attackerCard, attackerIdx, abilityName, pool);
    // 酋雷姆｜反等離子（特性）
    const overridden = abilityOn('反等離子')
      ? getKyuremElectroplasmaEffectiveCost(attackerName, attackName, state, pool, cost)
      : cost;
    if (overridden !== cost) cost = overridden;
    // v2.133 月月熊 赫月ex｜老練招式 — 「血月」所需【無】減少對手已獲得獎賞數
    // v5.723：老練招式是【無】寶可夢(月月熊赫月ex)的「特性」改寫 cost — 火箭隊的監視塔在場時【無】寶可夢
    //   特性全消除 → cost 不減。音波龍|調諧迴響(下方 overridden8)同屬【無】特性型 cost-modifier，一併 gate。
    //   其餘 cost-modifier 持有者皆非【無】(酋雷姆龍/八爪武師鬥/狙射樹梟草/瑪力露麗超/鐵螯惡水/熾焰咆哮虎火/
    //   好勝毛蟹水)或為招式自帶條件(觸手激怒/反撲剪)，不受監視塔影響。通則:新增【無】寶可夢特性型 cost-modifier
    //   都要走此 isColorlessAbilityBlocked gate。
    const colorlessAbilityNullified = isColorlessAbilityBlocked(state, attackerCard, pool);
    if (!colorlessAbilityNullified && abilityOn('老練招式')) {
      const overridden2 = getUrsalunaBloodMoonEffectiveCost(attackerName, attackName, state, pool, cost);
      if (overridden2 !== cost) cost = overridden2;
    }
    // v2.161 八爪武師｜觸手激怒 — 身上有傷害指示物則只需 1 個【鬥】
    const overridden3 = getOctopusTentacleEffectiveCost(pokemon, attackerName, attackName, cost);
    if (overridden3 !== cost) cost = overridden3;
    // v2.385 狙射樹梟ex｜狙擊手之眼 → v6.070 改為 ABILITY_COLORLESS_COST_ZERO 集合驅動
    //   （狙擊手之眼＋M6 化身團結×4）。化身團結要讀場上卡名 → 多傳 pool。
    // ⚠ v6.071：本項也必須過 isColorlessAbilityBlocked gate —— M6 龍捲雲｜化身團結 是
    //   **【無】屬性**寶可夢，火箭隊的監視塔在場時它的特性應被消除。
    //   （狙射樹梟ex 是【草】，gate 內先判 pokemonType==='Colorless'，故對它零影響。）
    if (attackerCard && !colorlessAbilityNullified) {
      const overridden4 = getDecidueyeSnipeEffectiveCost(attackerCard, state, cost, pool, abilityOn);
      if (overridden4 !== cost) cost = overridden4;
    }
    // v2.997 好勝毛蟹／輕身鱈｜事先準備 — 招式所需【無】減自方棄牌「海岱」張數
    const overridden5 = abilityOn('事先準備')
      ? getCorphishPreparationEffectiveCost(attackerName, attackName, state, pool, cost)
      : cost;
    if (overridden5 !== cost) cost = overridden5;
    // v2.997 熾焰咆哮虎ex｜喧鬧競技 — 招式所需【無】減對手備戰寶可夢數量
    const overridden6 = abilityOn('喧鬧競技')
      ? getSkeledirgeRowdyContestEffectiveCost(attackerName, attackName, state, pool, cost)
      : cost;
    if (overridden6 !== cost) cost = overridden6;
    // v2.997 瑪力露麗｜亮亮泡 — 自方場上有「太晶」寶可夢時，「捨身衝撞」cost 改為 1【超】
    const overridden7 = abilityOn('亮亮泡')
      ? getAzumarillSparkleSplashEffectiveCost(attackerName, attackName, state, pool, cost)
      : cost;
    if (overridden7 !== cost) cost = overridden7;
    // v2.997 音波龍｜調諧迴響 — 雙方手牌張數相同時，「恐慌嚎鳴」cost 全部消除
    if (!colorlessAbilityNullified && abilityOn('調諧迴響')) {  // v5.723：音波龍|調諧迴響是【無】寶可夢特性 → 監視塔在場消除
      const overridden8 = getSonidoTuningResonanceEffectiveCost(attackerName, attackName, state, pool, cost);
      if (overridden8 !== cost) cost = overridden8;
    }
    // v4.976 鐵螯龍蝦｜反撲剪 — 身上有傷害指示物則只需 1 個【惡】
    const overridden9 = getIronCrabCounterClipEffectiveCost(pokemon, attackerName, attackName, cost);
    if (overridden9 !== cost) cost = overridden9;
    // >>> v6672-cheer-cost
    // ⭐v6.672 M7 摔角鷹人｜振奮聲援：「只要這隻寶可夢在場上，自己的寶可夢使用招式『奮勇戰鬥』所需的能量，減少1個【無】能量。」
    //   ⚠ 持有者是**場上另一隻**（不是出招者）⇒ 逐隻問中央 hasEffectiveAbilityByInst（特性此刻有效）。
    //   ⚠ 卡面沒有「效果不會重複」⇒ 場上 N 隻有效的摔角鷹人就減 N 個【無】（【無】扣光為止，不扣有色）。
    if (attackName === '奮勇戰鬥' && attackerIdx !== undefined) {
      const _me = state.players[attackerIdx];
      const holders = [...(_me.active ? [_me.active] : []), ..._me.bench]
        .filter(x => hasEffectiveAbilityByInst(state, attackerIdx, x, pool, '振奮聲援')).length;
      for (let k = 0; k < holders; k++) {
        const ci = cost.lastIndexOf('Colorless' as EnergyType);
        if (ci < 0) break;
        cost = [...cost.slice(0, ci), ...cost.slice(ci + 1)];
      }
    }
    // <<< v6672-cheer-cost
  }
  // v2.149 璀璨結晶（Tool ACE SPEC）：附有此 Tool 的「太晶」寶可夢使用招式時，
  //   能量需求 -1 個。卡面：「（減少的能量任何屬性皆可。）」
  //   v3.9995 修：原 v2 固定「優先扣 Colorless 否則扣最後 1 個」是簡化實裝（違反 Iron Rule 7）。
  //   例：龍之頭擊 cost=[Fire, Psychic]：原版扣最後 → [Fire]，玩家只有 Psychic 時不能用，
  //     但卡面明寫「任意屬性皆可」應由玩家彈性選擇。
  //   正確邏輯：設旗標，主匹配時嘗試所有 N 種扣法（skipIdx 0..N-1），任一成功即可。
  //   阻礙之塔時道具失效。
  let hasShinyCrystalReduction = false;
  {
    const pokeCardForTool = pool.get(pokemon.cardId);
    const isTera = pokeCardForTool?.tags?.includes('太晶');
    const toolsJammed = state ? isToolsJammed(state, pool) : false;
    if (isTera && !toolsJammed && cost.length > 0) {
      // v3.20 多重轉接：iterate 所有道具
      for (const t of getAllAttachedTools(pokemon)) {
        const toolCard = pool.get(t.cardId);
        if (toolCard?.name === '璀璨結晶') {
          hasShinyCrystalReduction = true;
          break;
        }
      }
    }
  }
  // v2.176 反擊增幅器（PokemonTool）：若自己剩餘獎賞 > 對手，附有此 Tool 的寶可夢
  //   招式所需能量 -1 個【無】。需有 Colorless 才生效（不轉換為其他屬性）。
  //   阻礙之塔時道具失效。
  if (state && attackerIdx !== undefined) {
    const toolsJammed = isToolsJammed(state, pool);
    if (!toolsJammed) {
      const myPrizes = state.players[attackerIdx].prizes.length;
      const oppPrizes = state.players[(1 - attackerIdx) as 0 | 1].prizes.length;
      if (myPrizes > oppPrizes) {
        // v5.919 多重轉接：每張「反擊增幅器」各減 1 個【無】(原 break 只算 1 張,洛托姆等
        //   由「多重轉接」附 2 張時漏第 2 張效果 → 配件秀 CC 費應可減到 0 卻仍需 1 能量而打不出)。
        for (const t of getAllAttachedTools(pokemon)) {
          if (pool.get(t.cardId)?.name !== '反擊增幅器') continue;
          const colorlessIdx = cost.indexOf('Colorless');
          if (colorlessIdx >= 0) {
            cost = [...cost.slice(0, colorlessIdx), ...cost.slice(colorlessIdx + 1)];
          }
        }
      }
    }
  }
  // P2-2 赫普的講究頭帶（PokemonTool）：附有此 Tool 的「赫普的」寶可夢使用招式時，
  //   能量需求 -1 個【無】。需有 Colorless 才生效（不轉換為其他屬性）。
  //   阻礙之塔時道具失效。
  {
    const toolsJammed = state ? isToolsJammed(state, pool) : false;
    if (!toolsJammed) {
      // v3.20 多重轉接：iterate 所有道具
      for (const t of getAllAttachedTools(pokemon)) {
        const toolCard = pool.get(t.cardId);
        if (toolCard?.name !== '赫普的講究頭帶') continue;
        const pokeCardForHeadband = pool.get(pokemon.cardId);
        if (pokeCardForHeadband?.name?.startsWith('赫普的')) {
          const colorlessIdx = cost.indexOf('Colorless');
          if (colorlessIdx >= 0) {
            cost = [...cost.slice(0, colorlessIdx), ...cost.slice(colorlessIdx + 1)];
          }
        }
        break;
      }
    }
  }
  // v2.190 陳舊的根狀化石（戰鬥場）— 對手【基礎】寶可夢使用招式所需的能量增加 1 個【無】
  //   攻擊方寶可夢 stage=Basic（或 isBasicPokemonCard）+ 對手戰鬥場是 fossilOnField=陳舊的根狀化石
  //   → cost 加一個 'Colorless'
  if (state && attackerIdx !== undefined) {
    const dIdx = (1 - attackerIdx) as 0 | 1;
    const defActive = state.players[dIdx].active;
    if (defActive?.fossilOnField) {
      const defCard = pool.get(defActive.cardId);
      // ⭐v6.145：這是**對手化石的特性**「原始根」，特性被消除（初始化／暗夜羽擊等）就不該再加費。
      const rootAbilityOn = isCostModifierAbilityEffective(state, defActive, defCard, dIdx, '原始根', pool);
      if (defCard?.name === '陳舊的根狀化石' && rootAbilityOn) {
        const attackerCard = pool.get(pokemon.cardId);
        // v6.047：同 aura 裁定 —— 這是對手的**特性**加在我方寶可夢身上的費用增加，
        //   化隱／光之翼（卡面明寫不受對手特性效果影響）應擋下。薄霧能量只擋招式效果，不擋這裡。
        const _rootGuard = isBasicPokemonCard(attackerCard)
          ? canApplyEffectToTarget(state, dIdx, pokemon, attackerCard, 'ability-effect', pool, { isBench: false })
          : { blocked: false as const };
        if (isBasicPokemonCard(attackerCard) && !_rootGuard.blocked) {
          cost = [...cost, 'Colorless'];
        }
      }
    }
  }
  return { cost, shinyCrystal: hasShinyCrystalReduction };
}
export function canAffordAttack(
  pokemon: CardInstance,
  cost: EnergyType[],
  pool: Map<string, Card>,
  state?: GameState,
  attackerIdx?: 0 | 1,
  attackName?: string,
): boolean {
  // ⭐v6.530：費用增減整段搬到 effectiveAttackCost（唯一一份），這裡只取結果。
  const _ec = effectiveAttackCost(pokemon, cost, pool, state, attackerIdx, attackName);
  cost = _ec.cost;
  const hasShinyCrystalReduction = _ec.shinyCrystal;
  // v2.103 大竺葵｜繁茂：自己場上有大竺葵時，自己所有寶可夢身上的「基本【草】能量」視為 2 個【草】能量。
  //   「這個特性的效果不會重複」→ 多隻大竺葵也只算一次倍率。
  // v2.108 修：原 check 用 `pokemonType === 'Grass'`，但基本能量的 pokemonType 欄位通常空，
  //   屬性從卡名【草】推。改用 isBasicEnergyOfType 共用 helper。
  const hasBloom = hasBloomAbilityOnField(state, attackerIdx, pool);
  // ⭐v6.401：原本這裡有 pokeCard / pokeStage / isEvolution / ALL_TYPES / isStage2 五個 local，
  //   全部只服務下面那段「收集能量單位」的 inline 判斷。那段已改為委派中央 energyUnitsOnHost
  //   （它自己算 host 的階段），這五個就沒有人用了 ⇒ 整段刪除。

  // ⭐v6.401：整段改委派給中央 energyUnitsOnHost（收斂前這裡 inline 了燃火／稜鏡／新衝天／繁茂）。
  //   ⚠ 「是不是進化」的判準也因此統一（原本這裡少了 evolvesFrom 那一項）——
  //     live 卡池裡會受影響的只有 4 張 E／F 標與無標卡，H/I/J 一張都沒有。
  const units: EnergyUnit[] = [];
  for (const e of pokemon.energyAttached) {
    units.push(...energyUnitsOnHost(e, pokemon, pool, { bloom: hasBloom }));
  }

  // v3.9995：把主匹配包進 inner helper，讓璀璨結晶可外層 loop 嘗試 N 種扣法
  const tryAffordWithCost = (curCost: EnergyType[]): boolean => {
    const colorlessCost = curCost.filter((t) => t === 'Colorless').length;
    const typedCost = curCost.filter((t) => t !== 'Colorless');

    // 單位數量不夠直接失敗
    if (units.length < typedCost.length + colorlessCost) return false;

    // 回溯：依序把每個有色需求配給一個 types 包含該色的 unit；最後檢查剩餘 unit 數 ≥ colorless 需求
    const used = new Array(units.length).fill(false);
    const tryMatch = (i: number): boolean => {
      if (i >= typedCost.length) {
        // 最後檢查剩餘 unit 數量是否足以支付【無】費用。
        // PTCG 規則中【無】費用可由任意屬性的能量支付；
        // 有色需求已在前面的 typedCost 回溯中先行保留並匹配。
        let remaining = 0;
        for (let k = 0; k < units.length; k++) {
          if (!used[k]) remaining++;
        }
        return remaining >= colorlessCost;
      }
      const need = typedCost[i];
      for (let j = 0; j < units.length; j++) {
        if (used[j]) continue;
        if (!units[j].types.includes(need)) continue;
        used[j] = true;
        if (tryMatch(i + 1)) return true;
        used[j] = false;
      }
      return false;
    };
    return tryMatch(0);
  };

  // v3.9995 璀璨結晶：玩家可選擇扣任一 cost slot（任意屬性皆可）
  //   實作：嘗試所有 N 種扣法（skipIdx 0..N-1），任一成功即返 true
  //   例：cost=[Fire, Psychic]，玩家只有 1 Psychic：
  //     - skipIdx=0 → 扣 Fire，剩 [Psychic] vs 1 Psychic → 成功
  //     - skipIdx=1 → 扣 Psychic，剩 [Fire] vs 1 Psychic → 失敗
  //     至少有 1 種成功 → 返 true
  if (hasShinyCrystalReduction && cost.length > 0) {
    for (let skipIdx = 0; skipIdx < cost.length; skipIdx++) {
      const reduced = [...cost.slice(0, skipIdx), ...cost.slice(skipIdx + 1)];
      if (tryAffordWithCost(reduced)) return true;
    }
    return false;
  }
  return tryAffordWithCost(cost);
}

// >>> v6547-borrowed-printed-cost
/** ⭐v6.547：卡片資料裡這個招式名的「印刷費用」個數（全部印刷一致時才回傳；找不到或不一致 ⇒ null）。依 pool 快取。 */
const _printedCostCache = new WeakMap<Map<string, Card>, Map<string, number | null>>();
export function printedAttackCostCount(attackName: string, pool: Map<string, Card>): number | null {
  let m = _printedCostCache.get(pool);
  if (!m) { m = new Map(); _printedCostCache.set(pool, m); }
  if (m.has(attackName)) return m.get(attackName)!;
  let n: number | null | undefined;
  for (const c of pool.values()) {
    for (const at of c.attacks ?? []) {
      if (at.name !== attackName) continue;
      const k = (at.cost ?? []).length;
      if (n === undefined) n = k; else if (n !== k) n = null;
    }
  }
  const r = n === undefined ? null : n;
  m.set(attackName, r);
  return r;
}
// <<< v6547-borrowed-printed-cost
/**
 * ⭐v6.530「若身上附有的能量比使用這個招式所需的能量多 N 個」唯一判準（高電壓壓制、力量壓制、精神尖槍、肌力鞭打、極限鑽）。
 *   所需能量＝effectiveAttackCost（套用增減後，官方 Q&A 反擊增幅器 × 高電壓壓制）；身上能量＝host-aware totalEnergyUnits。
 *   台灣官方「技能操控 × 極限鑽」：所需能量取實際宣告的招式。借招時，ATTACK 的 attackIndex
 *   仍指向借招者宣告的招式，內層的招式選擇另由 copyAttackChoice 與 copyAttackChain 傳遞。
 *   沒有宣告的舊呼叫保留依招式名稱查找及印刷費用的備援。
 */
// >>> v6691-declared-attack-energy-surplus
export function attackEnergySurplus(
  state: GameState, aIdx: 0 | 1, attackName: string, pool: Map<string, Card>, fallbackCost: number,
  declaredAttackIndex?: number,
): { have: number; need: number } {
  const a = state.players[aIdx].active;
  if (!a) return { have: 0, need: printedAttackCostCount(attackName, pool) ?? fallbackCost };
  const attacks = getEffectiveAttacks(state, a, pool);
  const atk = (declaredAttackIndex === undefined
    ? attacks.find(x => x.atk.name === attackName)
    : attacks[declaredAttackIndex])?.atk;
  const have = totalEnergyUnits(a.energyAttached, pool, state, aIdx, a);
  if (!atk) return { have, need: printedAttackCostCount(attackName, pool) ?? fallbackCost };
  const ec = effectiveAttackCost(a, (atk.cost ?? []) as EnergyType[], pool, state, aIdx, atk.name);
  return { have, need: Math.max(0, ec.cost.length - (ec.shinyCrystal && ec.cost.length > 0 ? 1 : 0)) };
}
// <<< v6691-declared-attack-energy-surplus

/** 判斷一張 ex 卡（name 含 'ex' 後綴）對應獎賞卡數 */
export function prizesForKO(card: Card): number {
  const isEx = isPokemonExCard(card);   // ⭐v6.403 收斂（官方規則寫的是「寶可夢ex」）
  // 超級進化寶可夢ex（Mega ex）：中央述詞 isMegaExCard（subtype==='ex' 且卡名以「超級」開頭）→ 3 張獎賞
  // 例：超級噴火龍Xex / 超級妙蛙花ex / 超級拉帝亞斯ex
  if (isMegaExCard(card)) return 3;
  // 一般 ex / V-STAR 等擊倒獲得 2 張
  if (isEx) return 2;
  return 1;
}

/** 建立空玩家狀態 */
function emptyPlayer(name: string): PlayerState {
  return {
    name, hand: [], deck: [], active: null,
    bench: [], discard: [], prizes: [],
    energyAttachedThisTurn: false,
    supporterPlayedThisTurn: false,
    akyoSecretPlayedThisTurn: false,
    rocketSupporterPlayedThisTurn: false,
    ancientSupporterPlayedThisTurn: false,
    retreatedThisTurn: false,
  };
}

/** 清除 CardInstance 上的回合旗標（⭐v6.697 起：每個回合結束時雙方都清，見 v6697-clear-both-sides-turn-flags） */
function clearTurnFlags(c: CardInstance): CardInstance {
  if (!c.justPlaced && !c.evolvedThisTurn && !c.movedToActiveThisTurn && !c.playedFromHand && !c.healedThisTurn && !c.promoteAbilityAsked) return c;
  const n = { ...c };
  delete n.justPlaced;
  delete n.evolvedThisTurn;
  delete n.movedToActiveThisTurn;
  delete n.promoteAbilityAsked;   // ⭐v6.496 與 movedToActiveThisTurn 同生命週期
  delete n.playedFromHand;
  delete n.healedThisTurn;  // v4.43：擁有者 END_TURN 時清除「本回合回過血」旗標
  return n;
}

// >>> v6369-checkup-damage-up-helper
/**
 * ⭐v6.369 站長裁定 六-5（逐字：「要修」）。
 * 記下「本 action 內、寶可夢檢查的**中毒／灼傷**對這隻寶可夢加了多少 damage」。
 *   ⚠ 呼叫點只有 2 個，而且都在 END_TURN checkup 的**非致死**分支
 *     （致死分支 active 已變成 null，之後不可能再被恢復，記了也沒有消費者）。
 *   ⚠ 這個函式**只寫一個 top-level 欄位**，完全不碰 state.players ——
 *     checkup 那一段的「players」區域陣列是後寫回的，碰了就會被蓋掉。
 */
function noteCheckupDamageUpV6369(state: GameState, iid: string, amount: number): GameState {
  if (!iid || amount <= 0) return state;
  const prev = state._v6369CheckupDmgUp ?? {};
  return { ...state, _v6369CheckupDmgUp: { ...prev, [iid]: (prev[iid] ?? 0) + amount } };
}
// <<< v6369-checkup-damage-up-helper
/**
 * v4.43：偵測 prev → next 之間，任何 iid 相同的寶可夢 damage 是否減少。
 * 若是 → 標記 healedThisTurn=true（不清除既有 flag，只增加）。
 *
 * 設計：覆蓋所有回血路徑（招式 / trainer / item / 特性 / stadium 不需個別 instrument）。
 *   邊際：寶可夢進化、KO 重置、換場等情況下 iid 改變 → 不視為 heal（正確）。
 *   邊際：先傷後回最終 damage < prev → 視為 heal（正確）。
 *   邊際：先回後傷最終 damage >= prev → flag 已設過不清，下次擁有者 END_TURN reset（正確）。
 */
export function markHealsByDamageDecrease(
  prev: GameState,
  next: GameState,
  pool?: Map<string, Card>,   // v6.077：傳說的海溝需要查場上競技場卡名
  checkupStep = false, // v6.637：恢復當下的實際快照，不再疊加較早的中毒／灼傷。
): GameState {
  // v6.077 M6 傳說的海溝 —「雙方的所有寶可夢恢復HP時，恢復的HP改為2倍。」
  //   ⭐ 為何接在這裡：全站 heal 站點分散 18+ 處（healResolver／engine inline／各卡 effect），
  //     而本函式是 applyAction **唯一出口**的 heal 偵測中央點 —— 接一處即涵蓋全部。
  //   ⚠ 已有的 movedSet（_counterMoveSrcIids, v5.947）會排除「移動傷害指示物≠恢復」，直接沿用。
  //   ⚠ 已知邊界：同一個 action 內「先回血後受傷、net 沒有下降」偵測不到（極罕見，
  //     例如同招式先治療再自傷）。此為 diff 式偵測的固有限制，已寫進測試記錄。
  const legendTrench = !!pool && (() => {
    const st = next.activeStadium;
    return !!st && pool.get(st.cardId)?.name === '傳說的海溝';
  })();
  // 建 prev 的 iid → damage 對照表（含雙方 active + bench）
  const prevDamage = new Map<string, number>();
  for (const idx of [0, 1] as const) {
    const pp = prev.players[idx];
    if (pp.active) prevDamage.set(pp.active.iid, pp.active.damage ?? 0);
    for (const b of pp.bench) prevDamage.set(b.iid, b.damage ?? 0);
  }
  // 沒任何 prev 資料 → 跳過（早期初始化階段）
  if (prevDamage.size === 0) return next;
  // >>> v6369-heal-baseline
  // ⭐⭐v6.369 站長裁定 六-5：diff 的基準要是「**回血發生的前一刻**」，不是「這個 action 開始時」。
  //   同一個 END_TURN 裡引擎的順序是：中毒 → 灼傷 → 睡眠區（卡比獸｜好眠把 HP 全部恢復）。
  //   prev 端拿到的是中毒**之前**的 damage ⇒ 被【生命制約】擋下時回捲到 100 而不是 110，
  //   中毒那 10 點跟著被捲掉。
  //   ⇒ 這裡把本 action 內 checkup 確定發生的「傷害上升」疊回基準線，**只加不減**。
  //   ⚠⚠ 這**不是**把「中毒造成的 damage 上升」當成 heal：沒有恢復時 newDmg 正好等於
  //     疊完的基準 ⇒ healed === 0 ⇒ 下面 `healed <= 0` 照樣 return c。
  //   ⚠ 收斂理由：全站 heal 站點 18+ 處，本函式是 applyAction **唯一**的 heal 偵測出口；
  //     在出口把基準線修正一次 ＝ 一處涵蓋全部，不必在每個 heal 站點各補一次。
  //   ⚠ 只疊「這個 action 內」的量：_v6369CheckupDmgUp 由 applyActionImpl 每次 action 結束即清除。
  for (const [_iid369, _up369] of Object.entries(checkupStep ? {} : (next._v6369CheckupDmgUp ?? {}))) {
    const _b369 = prevDamage.get(_iid369);
    if (_b369 !== undefined && _up369 > 0) prevDamage.set(_iid369, _b369 + _up369);
  }
  // <<< v6369-heal-baseline
  // v5.947 本 action 因「移動傷害指示物」(非治療)而減傷的來源 iid → 不算 heal
  const movedSet = new Set<string>(next._counterMoveSrcIids ?? []);

  let changed = false;
  const trenchDoubled: string[] = [];   // v6.077 被海溝加倍的 iid（用於補 log）
  // >>> v6354-heal-block-decl
  const healBlocked: string[] = [];     // ⭐v6.354 被【生命制約】擋下恢復的寶可夢名（用於中央補 log）
  // <<< v6354-heal-block-decl
  const players = [...next.players] as [PlayerState, PlayerState];

  for (const idx of [0, 1] as const) {
    const np = { ...players[idx] };
    let pChanged = false;

    const checkOne = (c: CardInstance): CardInstance => {
      // >>> v6637-heal-once
      if (!checkupStep && next._checkupHealsHandled?.[c.iid] !== undefined) {
        if (next._checkupHealsHandled[c.iid] && !c.healedThisTurn) {
          pChanged = true;
          return { ...c, healedThisTurn: true };
        }
        return c;
      }
      // <<< v6637-heal-once
      const prevDmg = prevDamage.get(c.iid);
      if (prevDmg === undefined) return c;  // 新進場（換場/進化新 iid）→ 不算 heal
      const newDmg = c.damage ?? 0;
      const healed = prevDmg - newDmg;
      if (healed <= 0 || movedSet.has(c.iid)) return c;
      // >>> v6354-heal-block
      // ⭐v6.354 伊裴爾塔爾｜生命制約 —「只要這隻寶可夢在場上，對手的戰鬥寶可夢的HP無法恢復。」
      //   ⚠⚠ 必須排在【傳說的海溝】(恢復量×2) **之前**：沒有恢復，就沒有加倍可言。
      //   ⚠ 回捲只能寫成「damage 回到 prevDmg」＝這次恢復完全沒發生過；寫成 0 或任何
      //     再加減的形式，等於自己造了一個卡面沒有的新效果（已放置的指示物一律不變）。
      //   ⚠⚠ 被擋下時**不可以**標 healedThisTurn —— 否則對手打一張被擋下的回血卡就滿足
      //     「在這個回合中曾恢復過HP」的條件（活潑刀／活潑鮮花／活潑針會誤觸發）。
      //     上面 movedSet 那一條 `return c` 就是同一個道理（v5.947）。
      //   ⚠ 官方 §17.3.I（L818）：卡照樣能使用、費用照付、卡照樣進棄牌區，只是恢復量變 0
      //     ⇒ 這裡只回捲盤面，**絕不** gate「能不能使用」。
      //   ⚠ 「戰鬥寶可夢」的判準取 next 端（結算後誰在戰鬥場）—— 見 isHealBlockedFor。
      if (isHealBlockedFor(next, idx, c.iid, pool)) {
        healBlocked.push(pool?.get(c.cardId)?.name ?? '戰鬥寶可夢');
        pChanged = true;
        return { ...c, damage: prevDmg };
      }
      // <<< v6354-heal-block
      // v6.077 傳說的海溝：恢復量再扣一次（＝2 倍），下限 0。
      //   ⚠ 加倍要**每次恢復都判**（卡面「恢復HP時」），不能被 healedThisTurn 短路；
      //     但「只標記一次」的原行為必須保留 —— 否則已標記的實例每次都產生新物件，
      //     identity 改變會波及其他 diff 邏輯（recordTurnAction 等）。
      const dmgAfter = legendTrench ? Math.max(0, newDmg - healed) : newDmg;
      if (dmgAfter === newDmg && c.healedThisTurn) return c;   // 無變化且已標記 → 維持原物件
      pChanged = true;
      if (dmgAfter !== newDmg) trenchDoubled.push(c.iid);
      return { ...c, damage: dmgAfter, healedThisTurn: true };
    };

    if (np.active) {
      const newActive = checkOne(np.active);
      if (newActive !== np.active) { np.active = newActive; }
    }
    const newBench = np.bench.map(checkOne);
    if (newBench.some((b, i) => b !== np.bench[i])) {
      np.bench = newBench;
      pChanged = true;
    }
    if (pChanged) {
      players[idx] = np;
      changed = true;
    }
  }

  let _out = changed ? { ...next, players } : next;
  // v6.077：各 heal 站點自己寫的 log 是「原始恢復量」，與實際不符 → 中央補一行揭示
  if (trenchDoubled.length > 0) {
    _out = addLog(_out, `傳說的海溝：恢復的HP改為 2 倍（${trenchDoubled.length} 隻寶可夢）`, null);
  }
  // >>> v6354-heal-block-log
  // ⭐v6.354：各 heal 站點自己寫的 log 會說「恢復 30 HP」，實際上一點都沒恢復 ⇒ 中央補一行揭示
  //   （照抄上面【傳說的海溝】的同一個範式；不補就等於畫面對玩家說謊）。
  if (healBlocked.length > 0) {
    _out = addLog(_out, `生命制約：${healBlocked.join('、')} 的HP無法恢復`, null);
  }
  // <<< v6354-heal-block-log
  // v5.947 _counterMoveSrcIids 為 per-action 標記,消費後即清除(避免殘留誤跳過後續真回血)
  if (_out._counterMoveSrcIids !== undefined) { const _o = { ..._out }; delete _o._counterMoveSrcIids; return _o; }
  return _out;
}

/** 加一筆 log */
function addLog(
  state: GameState,
  message: string,
  playerIndex: 0 | 1 | null = null
): GameState {
  // v3.891：自動從 actor active 取 iid 當 sourceIid（log 卡名點擊精準追溯用）
  const sourceIid = playerIndex !== null ? state.players[playerIndex]?.active?.iid : undefined;
  return {
    ...state,
    log: [...state.log, {
      turn: state.turn,
      playerIndex,
      message,
      timestamp: gameClockNow(),  // v5.068：UI 計算 [mm:ss] 對戰相對時間
      ...(sourceIid && { sourceIid }),
    }]
  };
}

// >>> v6410-festival-central-removed
// ⭐⭐⭐v6.410：原本這裡的三個 local 定義（持有生效特性／首擊判定／場地判定）
//   已整段下沉到 `./festival`（見檔頭 import 哨兵）。
//   ⚠ 行為零改變：
//     ・持有生效特性：原本先 `card?.abilities?.some(...)` 再走中央述詞；
//       中央述詞 hasEffectiveAbilityByInst 自己**第一行**就做同一個比對 ⇒ 前置檢查是冗餘的。
//     ・首擊判定：原本 inline 比對「祭典會場」，現改呼叫 hasFestivalVenue
//       （同一個判準原本三份：engine 的 hasFestivalVenue、engine 的 inline、effects 的 inline）。
//     ・呼叫端名稱完全不變，只有首擊判定去掉底線前綴改叫 `isFestivalDanceFirstAttack`。
// <<< v6410-festival-central-removed

// >>> v6410-festival-dead-code-removed
// ⭐v6.410：原本這裡有 `canResumeFestivalDanceSecondAttack`（v5.211），
// 全檔只有定義、**0 個呼叫端**（獨立審查查證）⇒ 死碼。
// 它是這一族判準的一部分，本版正在收斂這一族 ⇒ 順手刪掉，
// 不讓它日後變成「看起來有人在用的第二份判準」。
// <<< v6410-festival-dead-code-removed
// >>> v6689-double-attack-window
function spendSecondAttack(state: GameState, idx: 0 | 1): GameState {
  if (state.festivalDancePendingSecondAttack?.idx !== idx) return state;
  const used: [boolean, boolean] = [...(state.festivalDanceSecondAttackUsed ?? [false, false])];
  used[idx] = true;
  return { ...state, festivalDanceSecondAttackUsed: used, festivalDancePendingSecondAttack: null };
}

function markFirstRepeatAttackUsed(state: GameState, idx: 0 | 1): GameState {
  if (state.festivalDanceUsedThisTurn?.[idx]) return state;
  const used: [boolean, boolean] = [...(state.festivalDanceUsedThisTurn ?? [false, false])];
  used[idx] = true;
  return { ...state, festivalDanceUsedThisTurn: used };
}

/** 第一招結算後保留第二招，取獎與補位等中介事件由同一個開窗入口處理。 */
function startFestivalDanceSecondAttackWindow(
  state: GameState, idx: 0 | 1, pool: Map<string, Card>, attackIndex: number, declaredBy: CardInstance,
): GameState {
  if (state.phase !== 'playing' || state.turnPhase !== 'end') return state;
  if (state.festivalDancePendingSecondAttack?.idx === idx) return spendSecondAttack(state, idx);
  if (state.festivalDanceUsedThisTurn?.[idx] || state.festivalDanceSecondAttackUsed?.[idx]) return state;
  const active = state.players[idx].active;
  if (!active || active.iid !== declaredBy.iid || active.cardId !== declaredBy.cardId) return state;
  // 首招可能還在等玩家選目標。先保留合格的來源，結算後才檢查振翼髮等特性封鎖。
  const source = doubleAttackSourceCandidate(state, idx, pool, attackIndex);
  if (!source) return state;
  const next: GameState = {
    ...state,
    festivalDancePendingSecondAttack: {
      idx, attackIndex, originalCardId: active.cardId, originalIid: active.iid, sourceName: source,
    },
  };
  // 曾生效的首招保留旗標（含等補位）。暫被封鎖的候選，等到真的能用第二招才標記。
  const firstUsed = pendingDoubleAttackSource(next, idx, pool) ? markFirstRepeatAttackUsed(next, idx) : next;
  return tryPromoteToMainForFestival(firstUsed, pool);
}

export function tryPromoteToMainForFestival(state: GameState, pool: Map<string, Card>): GameState {
  const pending = state.festivalDancePendingSecondAttack;
  if (!pending || state.phase !== 'playing' || state.pendingSelection || hasAnyPendingPrize(state)) return state;
  const oppIdx = (1 - pending.idx) as 0 | 1;
  if (!state.players[oppIdx].active) return state;

  // 房間重連時，卡片資料從靜態卡包補載。資料不齊時保留資格，不能當成沒有招式。
  if (collectStateCardIds(state, true).some(id => !pool.has(id))) return state;
  const active = state.players[pending.idx].active;
  const source = pendingDoubleAttackSource(state, pending.idx, pool);
  if (!active || !source) return abortFestivalSecondAttack(state, '攻擊者、招式來源、特性或場地已變更');
  if (active.cantAttackThisTurn) return abortFestivalSecondAttack(state, '本回合無法再次攻擊');
  if (active.status === 'asleep' || active.status === 'paralyzed') {
    return abortFestivalSecondAttack(state, active.status === 'asleep' ? '陷入睡眠' : '陷入麻痺');
  }

  const ready = state.turnPhase === 'main' ? state : { ...state, turnPhase: 'main' as const };
  if (getAvailableAttacks(ready, pool).length === 0) {
    return abortFestivalSecondAttack(state, '沒有可使用的招式');
  }
  if (ready === state) return state;
  const choices = source === DOUBLE_ATTACK_ABILITY ? '可選擇目前能使用的招式' : '可使用持有且目前能使用的招式';
  return addLog(markFirstRepeatAttackUsed(ready, pending.idx),
    `${source}：${choices}，或點結束回合跳過第 2 次招式`, pending.idx);
}

function abortFestivalSecondAttack(state: GameState, reason: string): GameState {
  const pending = state.festivalDancePendingSecondAttack;
  if (!pending) return state;
  return addLog({ ...spendSecondAttack(state, pending.idx), turnPhase: 'end' },
    `${pending.sourceName ?? '祭典樂舞'}：第 2 次招式中斷（${reason}）`, pending.idx);
}
function frozenFangsBlocksAttack(state: GameState, idx: 0 | 1, active: CardInstance, pool: Map<string, Card>): boolean {
  return !!state.lowEnergyCantAttackThisTurn?.[idx]
    && totalEnergyUnits(active.energyAttached, pool, state, idx, active) <= 2;
}
// <<< v6689-double-attack-window

// ── 遊戲建立 ────────────────────────────────────────────────────────────────

export interface DeckSpec {
  name: string;
  entries: { cardId: string; count: number }[];
}

/**
 * 建立一場新遊戲。
 * 洗牌 → 各抽 7 張 → 若無基礎寶可夢則自動補牌（mulligans）→ 進入 setup 階段（雙方同時）。
 */
/** v3.75：擲幣先後攻 — 贏家依其 lobby 偏好決定先攻或後攻；本機/AI 模式可用
 *  options.firstPlayerOverride 直接指定（跳過擲幣動畫）。
 */
export function createGame(
  spec1: DeckSpec,
  spec2: DeckSpec,
  pool: Map<string, Card>,
  options?: {
    /** 直接指定先手方（AI / 本機雙人模式：玩家偏好已可直接換算為先手 idx） */
    firstPlayerOverride?: 0 | 1;
    /** 線上模式雙方偏好；coinWinner 套用自己那邊的偏好決定先攻方 */
    firstChoicePreferences?: [
      'random' | 'first' | 'second' | 'opponent',
      'random' | 'first' | 'second' | 'opponent',
    ];
    /**
     * v6.051：強制走 v6.050 以前的同步開局（即使牌組含閃焰王牌）。
     * 本批只讓「本機／AI」走互動式；線上、再來一局、錦標賽的呼叫端都傳 true，
     * 等本機驗證穩定後再逐條打開（也是出事時的第一層逃生口）。
     */
    forceLegacyOpening?: boolean;
  }
): GameState {
  const p1 = emptyPlayer(spec1.name);
  const p2 = emptyPlayer(spec2.name);

  // v5.336：根因修 — M5 台版上線 (v5.300) 後卡 id 由日版 50xxx 改成台版 19xxx。牌組載入端
  //   (storage.ts/cloud.ts loadDecks) 已自動 migrateDeck，但仍有路徑讓舊 id 漏進對戰
  //   (早期存的本機牌組未 re-save / 匯入 / 其他來源)，使 createGame 以舊 id 建盤；該寶可夢
  //   在卡池解不出 → UI 顯示「？/HP 0/0」，且一旦行動 (攻擊/補場 getCard().name) 立即 throw
  //   「Card not found」→ 整局卡死。此處在本機/AI/Oracle 線上「所有對戰」共同咽喉點 createGame
  //   對雙方 entries 再做一次 migrateCardId，徹底杜絕舊 id 進入 game state。非 M5 id 原樣回傳，
  //   零副作用 (migrateCardId table 只含 M5 81 條 jp→tw)。
  const _e1 = splitTwoCardStadiumDeckEntries(spec1.entries.map(e => ({ ...e, cardId: migrateCardId(e.cardId) })));
  const _e2 = splitTwoCardStadiumDeckEntries(spec2.entries.map(e => ({ ...e, cardId: migrateCardId(e.cardId) })));

  // 洗牌 + 建牌組
  p1.deck = shuffle(deckToInstances(_e1, pool));
  p2.deck = shuffle(deckToInstances(_e2, pool));

  // v6.051：只有「雙方牌組任一含瞬間爆發力」且未被強制 legacy 時，才走互動式開局。
  //   其餘對局（全站絕大多數）完全走下面這段原本的同步發牌，行為 0 diff。
  const _interactiveOpening = INTERACTIVE_OPENING_ENABLED
    && !options?.forceLegacyOpening
    && (deckHasInstantBurst(_e1, pool) || deckHasInstantBurst(_e2, pool));

  // 各抽 7 張（記錄 mulligan 次數 + v3.74 揭示手牌）
  const opening1 = _interactiveOpening ? { mulligans: 0, revealedHands: [] as string[][] } : dealOpeningHand(p1, pool);
  const opening2 = _interactiveOpening ? { mulligans: 0, revealedHands: [] as string[][] } : dealOpeningHand(p2, pool);
  // 互動式：先各發一手，再推進到「定案」或「停在玩家選擇」
  const _openKind: ['done' | 'choice', 'done' | 'choice'] = ['done', 'done'];
  if (_interactiveOpening) {
    for (const [pl, acc, slot] of [[p1, opening1, 0], [p2, opening2, 1]] as const) {
      for (let i = 0; i < 7; i++) { const top = pl.deck.shift(); if (top) pl.hand.push(top); }
      const r = advanceOpeningHand(pl, pool, { mulligans: acc.mulligans, revealedHands: acc.revealedHands }, true);
      acc.mulligans = r.mulligans;
      acc.revealedHands = r.revealedHands;
      _openKind[slot] = r.kind;
    }
  }
  const m1 = opening1.mulligans;
  const m2 = opening2.mulligans;
  // v3.74：mulligan 揭示 — 每方記下每次失敗的 7 張 cardIds 給對方確認
  // v3.741：encode 成 { p1, p2 } object + 每手 '|' join — Firestore 禁止 nested array（同 v2.84）。
  const mulliganRevealedHands = {
    p1: opening1.revealedHands.map(h => h.join('|')),
    p2: opening2.revealedHands.map(h => h.join('|')),
  };
  // 對方沒 mulligan 則自動視為 confirmed（無需確認）
  const mulliganRevealConfirmed: [boolean, boolean] = [m2 === 0, m1 === 0];

  // Mulligan 補抽採「NET 抵銷」：只有次數多的一方的對手可以補抽差額。
  // 例：雙方各 1 次 → 互相抵銷，兩邊都 0；對方 2 次我方 1 次 → 我方補 1、對方 0。
  // pendingMulliganDraw[0] = P1 可補抽張數（= max(0, m2 - m1)）
  // pendingMulliganDraw[1] = P2 可補抽張數（= max(0, m1 - m2)）
  const extraForP1 = Math.max(0, m2 - m1);
  const extraForP2 = Math.max(0, m1 - m2);

  // v3.75：先手決定 — override 直給 / 偏好套用 / 純擲幣 三條路徑
  let firstPlayerIdx: 0 | 1;
  let coinWinnerIdx: 0 | 1 | null = null;
  let appliedPref: 'first' | 'second' | null = null;
  let randomPick = false;   // ⭐v6.751 先後攻真的由系統隨機決定（不是玩家選的）
  if (options?.firstPlayerOverride !== undefined) {
    // 本機 / AI：玩家偏好已換算
    firstPlayerIdx = options.firstPlayerOverride;
  } else {
    // 線上 / 預設：擲幣
    coinWinnerIdx = Math.random() < 0.5 ? 0 : 1;
    const winnerPref = options?.firstChoicePreferences?.[coinWinnerIdx] ?? 'random';
    if (winnerPref === 'second') {
      firstPlayerIdx = (1 - coinWinnerIdx) as 0 | 1;
      appliedPref = 'second';
    } else if (winnerPref === 'first') {
      firstPlayerIdx = coinWinnerIdx;
      appliedPref = 'first';
    } else if (winnerPref === 'opponent') {
      // v5.476 對手決定：贏擲幣方把先後攻決定權讓給對手(敗方)，用敗方的偏好換算。
      //   敗方也選「對手決定」或「隨機」→ 真的再抽一次（⭐v6.751，見下面「隨機」）。
      const loserIdx = (1 - coinWinnerIdx) as 0 | 1;
      const loserPref = options?.firstChoicePreferences?.[loserIdx] ?? 'random';
      if (loserPref === 'first') firstPlayerIdx = loserIdx;
      else if (loserPref === 'second') firstPlayerIdx = coinWinnerIdx;
      else { firstPlayerIdx = Math.random() < 0.5 ? 0 : 1; randomPick = true; }
      appliedPref = firstPlayerIdx === coinWinnerIdx ? 'first' : 'second';
    } else {
      // ⭐v6.751（站長 2026-12-22：「先後攻選「隨機」要改成真的隨機」）擲贏又選隨機 ⇒ 再抽一次。
      //   以前直接讓擲贏的人先攻：雙方都選隨機時看起來是 50/50，但對手選「後攻」時，選隨機的人會 100% 先攻。
      firstPlayerIdx = Math.random() < 0.5 ? 0 : 1;
      randomPick = true;
    }
  }

  // ⭐⭐⭐v6.214③ 建局時刻的伺服器時鐘。**沒同步過就整個欄位不寫**（不是寫 0、也不是寫 Date.now()）——
  //   「不知道」與「知道而且等於本機時鐘」必須分得出來，否則跨局比較會把兩種局混在一起比。
  const _createdAtSrv = serverNowOrNull();
  const state: GameState = {
    id: uid(),
    createdAt: Date.now(),
    ...(_createdAtSrv !== null ? { createdAtSrv: _createdAtSrv } : {}),
    phase: 'setup',
    turnPhase: 'main',
    activePlayerIndex: firstPlayerIdx,
    firstPlayerIdx,
    players: [p1, p2],
    turn: 1,
    isFirstTurn: true,
    setupDone: [false, false],
    mulliganCounts: [m1, m2],
    // v6.051：互動式開局在雙方定案前不先給補抽（finalizeOpening 才算 NET）
    pendingMulliganDraw: _interactiveOpening ? [0, 0] : [extraForP1, extraForP2],
    ...(_interactiveOpening ? {
      openingFlow: 'interactive' as const,
      openingChoicePending: [_openKind[0] === 'choice', _openKind[1] === 'choice'] as [boolean, boolean],
      openingDone: [_openKind[0] === 'done', _openKind[1] === 'done'] as [boolean, boolean],
    } : {}),
    mulliganRevealedHands,
    mulliganRevealConfirmed,
    log: [],
    pendingPrizes: [0, 0],
    oppPrizesAtMyLastTurnEnd: [6, 6],
    oppPrizesAtMyTurnStart: [6, 6],
    oppPrizesAtMainEnd: [6, 6], // v2.245 主回合結束 snapshot（不含 checkup）
    rocketInMyDiscardAtMainEnd: [0, 0], // v2.245 主回合結束 snapshot（火箭隊寶可夢數）
    // v2.246 完整 KO cause tracking
    oppAttackKOdMeThisTurn: [0, 0],
    oppAbilityKOdMeThisTurn: [0, 0],
    oppAttackKOdMyRocketThisTurn: [0, 0],
    oppAbilityKOdMyRocketThisTurn: [0, 0],
    // v5.274 赫普家族
    oppAttackKOdMyHopThisTurn: [0, 0],
    oppAbilityKOdMyHopThisTurn: [0, 0],
    // v6.191 玳蘿家族（Mega ex 被 KO）
    oppAttackKOdMyMegaExThisTurn: [0, 0],
    oppAbilityKOdMyMegaExThisTurn: [0, 0],
    oppDamageKOdMeThisTurn: [0, 0],
    oppDamageKOdMyHopThisTurn: [0, 0],
    oppDamageKOdMyAxiangThisTurn: [0, 0],
    oppAttackKOdMeInLastOppTurn: [0, 0],
    ancientAttackedIidsThisTurn: { p1: [], p2: [] },
    ancientAttackedIidsLastSelfTurn: { p1: [], p2: [] },
    oppAbilityKOdMeInLastOppTurn: [0, 0],
    oppAttackKOdMyRocketInLastOppTurn: [0, 0],
    oppAbilityKOdMyRocketInLastOppTurn: [0, 0],
    // v5.274 赫普家族 snapshot
    oppAttackKOdMyHopInLastOppTurn: [0, 0],
    oppAbilityKOdMyHopInLastOppTurn: [0, 0],
    // v6.191 玳蘿家族 snapshot
    oppAttackKOdMyMegaExInLastOppTurn: [0, 0],
    oppAbilityKOdMyMegaExInLastOppTurn: [0, 0],
    oppDamageKOdMeInLastOppTurn: [0, 0],
    oppDamageKOdMyHopInLastOppTurn: [0, 0],
    oppDamageKOdMyAxiangInLastOppTurn: [0, 0],
    stadiumPlayedThisTurn: [false, false],
    // v3.85: 本回合打過「稜鏡塔」flag（給昂主花葉蒂 gate 用）
    prismTowerPlayedThisTurn: [false, false],
    // v5.138: mulligan 補抽後加備戰 flag — 初始 [false, false]
    mulliganPostBenchOpen: [false, false],
  };

  // ⭐⭐⭐v6.309 根因 B：互動式開局但**雙方在建局當下就定案**（沒有人需要做 KEEP／MULLIGAN 的選擇，
  //   例如一方起手全能量被自動重抽到有基礎）⇒ 沒有任何 OPENING_* handler 會來 finalizeOpening
  //   ⇒ openingFinalized 恆 false、pendingMulliganDraw 恆 [0,0]，但下面的 log 照樣寫「可選擇多抽 N 張」。
  //   本機／AI／錦標賽伺服器都沒有收端 merge 來補跑 ensureOpeningFinalized ⇒ 補抽靜默消失（公平性）。
  //   修法：建局時就結算（與 OPENING_* handler 雙定案時的那一行完全相同；tryAdvanceToPlaying 另有 level-triggered 兜底）。
  const stateSettled: GameState = (_interactiveOpening && _openKind[0] === 'done' && _openKind[1] === 'done')
    ? finalizeOpening(state) : state;
  let st = addLog(stateSettled, `遊戲開始！${spec1.name} vs ${spec2.name}`, null);
  // v3.824：簡化 log — 直接呈現「贏家 + 結果」，不再揭示「偏好」中間步驟。
  //   - 直接指定（AI / 本機）：「🎯 XX 先手」（沒擲幣，本來就簡短）
  //   - 擲幣：無論贏家偏好是 random 還是 first/second，最終 firstPlayerIdx 都已決定，
  //     直接用「贏家 = firstPlayerIdx ? 選擇先攻 : 選擇後攻」呈現即可。
  //     random 場景由系統隨機決定 firstPlayerIdx，呈現上等同贏家「選擇」對應結果。
  if (coinWinnerIdx === null) {
    st = addLog(st, `🎯 ${state.players[firstPlayerIdx].name} 先手`, null);
  } else {
    const choseFirst = coinWinnerIdx === firstPlayerIdx;
    st = addLog(st, `🪙 擲硬幣：${state.players[coinWinnerIdx].name} 獲勝，${randomPick ? '隨機決定' : '選擇'}${choseFirst ? '先攻' : '後攻'}`, null);
  }
  // Mulligan log：依 NET 抵銷結果寫
  if (m1 > 0 && m2 > 0 && m1 === m2) {
    st = addLog(st, `雙方皆起手無基礎寶可夢（各重抽 ${m1} 次），重抽懲罰互相抵銷，雙方皆不可多抽牌`, null);
  } else if (m1 > 0 && m2 > 0) {
    // 兩邊都有但次數不同 → 差額歸次數少的那一方的對手（= 次數多的一方的對手）
    const winnerIdx = m1 > m2 ? 1 : 0;
    const net = Math.abs(m1 - m2);
    const winnerName = state.players[winnerIdx].name;
    st = addLog(st, `雙方皆起手無基礎寶可夢（${spec1.name} ${m1} 次 / ${spec2.name} ${m2} 次），抵銷後 ${winnerName} 可選擇多抽 ${net} 張`, null);
  } else if (m1 > 0) {
    st = addLog(st, `${spec1.name} 起手無基礎寶可夢，重抽懲罰 ${m1} 次 → ${spec2.name} 可選擇多抽 ${m1} 張`, 0);
  } else if (m2 > 0) {
    st = addLog(st, `${spec2.name} 起手無基礎寶可夢，重抽懲罰 ${m2} 次 → ${spec1.name} 可選擇多抽 ${m2} 張`, 1);
  }
  return st;
}

/**
 * 抽 7 張起始手牌。若無基礎寶可夢則重新洗牌並再抽（mulligan）。
 * 回傳 mulligan 次數（第一次未成功抽到基礎的重抽次數）。
 */
// v3.74 改回傳 {mulligans, revealedHands}：每次 mulligan 失敗前的 7 張 cardIds 給對手確認
function dealOpeningHand(
  player: PlayerState,
  pool: Map<string, Card>,
): { mulligans: number; revealedHands: string[][] } {
  // v5.378：牌組（含手牌）是否「存在」任何可起手上場的卡（基礎寶可夢 / 閃焰王牌瞬間爆發力）。
  //   原本上限 10 次：抽不到就放行 → 進 setup 卻沒有可放戰鬥場的寶可夢 → 直接卡死
  //   （化石牌組運氣差時重現）。改為：牌組確實有可上場卡 → 一直重抽到抽到為止（PTCG 正規
  //   mulligan 本就無上限）；牌組完全沒有可上場卡（理論上非法牌組）→ 抽一次就放行避免無限迴圈。
  const deckHasPlaceable = [...player.deck, ...player.hand]
    .some((c) => canBeInitialActive(c.cardId, pool));
  let attempts = 0;
  let mulligans = 0;
  const revealedHands: string[][] = [];
  do {
    // 把手牌放回牌組重洗
    player.deck = shuffle([...player.deck, ...player.hand]);
    player.hand = [];
    // 抽 7
    for (let i = 0; i < 7; i++) {
      const top = player.deck.shift();
      if (top) player.hand.push(top);
    }
    attempts++;
    // v2.42：閃焰王牌「瞬間爆發力」可作為起始戰鬥寶可夢 → 視同基礎，避免被誤判 mulligan
    if (player.hand.some((c) => canBeInitialActive(c.cardId, pool))) break;
    // v3.74：mulligan 失敗 — 把這 7 張 cardIds 記下來給對方看
    revealedHands.push(player.hand.map(c => c.cardId));
    mulligans++;
    // 牌組根本沒有可上場的卡（非法牌組）→ 再抽也不可能抽到，停止避免無限迴圈
    if (!deckHasPlaceable) break;
  } while (attempts < 200);  // v5.378：安全上限（合法牌組幾乎必在數次內抽到，200 純保險）
  return { mulligans, revealedHands };
}

// ── Setup 階段處理 ───────────────────────────────────────────────────────────

// v3.74：setup → playing 推進條件 helper
//   雙方都 setupDone + 雙方都 pendingMulliganDraw=0 + 雙方都 mulliganRevealConfirmed=true
//   滿足才能進 playing phase。在多個 handler 結尾呼叫（FINISH_SETUP / MULLIGAN_DRAW_DECISION /
//   CONFIRM_MULLIGAN_REVEAL）以避免重複條件 check 邏輯。
// v4.494：export 給 +page.svelte 在線上 setup merge 後重新評估（修兩端同時 finish 卡死 bug）
export function tryAdvanceToPlaying(input: GameState): GameState {
  if (input.phase !== 'setup') return input;
  // ⭐⭐⭐v6.309 level-triggered 結算：互動式開局若雙方都已定案卻還沒結算（建局當下就雙定案、
  //   或版本 skew 讓 setupDone 先湊齊），在這裡冪等地補跑一次 —— 不論是誰、從哪條路徑呼叫進來。
  //   ⚠ 沒推進時回傳的是**結算後**的盤面（不是原物件）：呼叫端一律 `next = tryAdvanceToPlaying(next)`，
  //     結算結果（補抽 NET／揭示確認）才留得住；判「有沒有推進」一律看 phase（v6.148 gate⑤b 的教訓）。
  const state = ensureOpeningFinalized(input);
  // v5.636：原本 setup 未完成時 console.warn(debug Bug 14)。但伺服器端引擎是「所有對局共用同一份模組」，
  //   去重旗標是模組層級全域 → 多局交錯時 reason 一直變、去重失效 → 大型錦標賽高流量下每個 setup 動作
  //   都狂寫 pm2 log，灌爆 error.log/吃 CPU/塞事件迴圈 → API 卡頓+crash-loop。改成 no-op(gate 行為不變,只是不印)。
  const auditFail = (_reason: string) => state;
  // v6.053 批3：互動式開局未定案 → 絕不推進（保險 gate）。
  //   正常流程走不到這裡（FINISH_SETUP 被擋 → setupDone 到不了雙 true），但版本 skew
  //   或未來新增路徑可能把 setupDone 湊齊，此時 pendingMulliganDraw / 揭示確認尚未結算，
  //   放行等於「該補抽的靜默消失、直接開打」＝公平性 bug（比卡死更難被發現）。
  //   ⚠判準必須與 isOpeningInProgress 同一個（effectiveOpeningDone），否則與逃生規則打架。
  if (isOpeningInProgress(state)) return auditFail('互動式開局尚未定案');
  // ⭐v6.309 硬 gate：互動式且未結算 → 絕不推進（上面已 level-triggered 結算，走到這裡＝定案判定與結算判定打架，寧可卡住也不吃補抽）。
  //   ⚠ v6.310 標註：**目前不可達（死碼）**—— 上一行 `isOpeningInProgress` 與 `ensureOpeningFinalized` 用的是同一個判準
  //   （effectiveOpeningDone），雙定案一通過，`ensureOpeningFinalized` 必已寫下 openingFinalized。留著純粹是防**未來**有人把
  //   兩邊的判準改成不同（或 finalizeOpening 不再寫旗標）：那時寧可卡住也不吃補抽。它現在**零保護力**，不要把它當成守備。
  if (state.openingFlow === 'interactive' && !state.openingFinalized) return auditFail('互動式開局尚未結算');
  if (!state.setupDone[0] || !state.setupDone[1]) return auditFail(`setup 未完成: P1=${state.setupDone[0]}, P2=${state.setupDone[1]}`);
  if (state.pendingMulliganDraw[0] !== 0 || state.pendingMulliganDraw[1] !== 0) return auditFail(`pendingMulliganDraw 未處理: [${state.pendingMulliganDraw[0]}, ${state.pendingMulliganDraw[1]}]`);
  if (!state.mulliganRevealConfirmed[0] || !state.mulliganRevealConfirmed[1]) return auditFail(`mulliganRevealConfirmed 未完成: [${state.mulliganRevealConfirmed[0]}, ${state.mulliganRevealConfirmed[1]}]`);
  // v5.138：任一方還在 post-bench 階段（補抽後加備戰中）→ 不進 playing
  if (state.mulliganPostBenchOpen?.[0] || state.mulliganPostBenchOpen?.[1]) return auditFail(`mulliganPostBenchOpen 未完成: [${state.mulliganPostBenchOpen?.[0]}, ${state.mulliganPostBenchOpen?.[1]}]`);
  // v4.24 對戰計時器 — setup→playing 時起算
  const timerStart = gameClockNow();   // ⭐v6.565 遊戲時鐘
  let next: GameState = {
    ...state,
    phase: 'playing',
    turnPhase: 'draw',
    activePlayerIndex: state.firstPlayerIdx,
    isFirstTurn: true,
    gameStartTime: timerStart,
    currentTurnStartTime: timerStart,
    playerTurnTimeMs: [0, 0],
  };
  next = addLog(next, `Setup 完成！${next.players[next.firstPlayerIdx].name} 先手行動中。`, null);
  next = applyAutoDraw(next);
  return next;
}

function handleSetup(
  state: GameState,
  action: GameAction,
  pool: Map<string, Card>
): GameState {
  // Setup 階段雙方同時行動，從 action.senderIdx 取操作方
  if (
    action.type !== 'PLACE_ACTIVE' &&
    action.type !== 'BENCH_POKEMON' &&
    action.type !== 'FINISH_SETUP' &&
    action.type !== 'MULLIGAN_DRAW_DECISION' &&
    action.type !== 'CONFIRM_MULLIGAN_REVEAL' &&
    action.type !== 'FINISH_MULLIGAN_POST_BENCH' &&  // v5.138
    action.type !== 'OPENING_KEEP' &&                 // v6.051 互動式開局
    action.type !== 'OPENING_MULLIGAN'
  ) {
    return state;
  }
  const pIdx = action.senderIdx;

  // Mulligan 補抽決定 — 可在 setup 任何時候進行（即使已 FINISH_SETUP 也允許，
  // 雙方都要決定才能真正進入 playing；此處允許 setupDone 的玩家繼續處理 mulligan 決定）
  if (action.type === 'MULLIGAN_DRAW_DECISION') {
    const cur = state.pendingMulliganDraw?.[pIdx] ?? 0;
    if (cur <= 0) return state; // 沒有待決定
    // v4.923：玩家可選擇補抽張數（0 ~ cur），不再是 boolean 全抽/不抽。
    //   防呆：Math.floor + Math.max/min clamp，舊客戶端送 undefined → 0（保守不抽）。
    const requested = Math.max(0, Math.min(cur, Math.floor(Number(action.count) || 0)));
    const players = [...state.players] as [PlayerState, PlayerState];
    const player = { ...players[pIdx] };
    if (requested > 0) {
      // 從牌庫頂補抽 requested 張
      const draws = player.deck.slice(0, requested);
      player.deck = player.deck.slice(requested);
      player.hand = [...player.hand, ...draws];
    }
    players[pIdx] = player;
    const newPending = [...state.pendingMulliganDraw] as [number, number];
    newPending[pIdx] = 0;
    // v4.923：細分三種 log 訊息（全抽 / 部分抽 / 不抽）
    let msg: string;
    if (requested === 0) {
      msg = `${player.name} 放棄 ${cur} 張重抽懲罰補抽`;
    } else if (requested === cur) {
      msg = `${player.name} 選擇補抽 ${cur} 張（對手重抽懲罰補償）`;
    } else {
      msg = `${player.name} 選擇補抽 ${requested} 張（可選 ${cur} 張，剩餘 ${cur - requested} 張放棄）`;
    }
    let next: GameState = {
      ...state, players, pendingMulliganDraw: newPending,
    };
    next = addLog(next, msg, pIdx);

    // v5.138：補抽 N>0 → 重新開放 BENCH placement 一次（玩家可加新基礎到備戰），
    //   按 FINISH_MULLIGAN_POST_BENCH 後才進 playing。
    //   補抽 0 張（requested=0）跳過此流程（直接 tryAdvanceToPlaying）。
    if (requested > 0) {
      const newPostBench = [
        ...(next.mulliganPostBenchOpen ?? [false, false]),
      ] as [boolean, boolean];
      newPostBench[pIdx] = true;
      next = { ...next, mulliganPostBenchOpen: newPostBench };
      next = addLog(next, `${player.name} 可選擇將補抽到的基礎寶可夢加入備戰`, pIdx);
    }

    // v3.74：抽 helper — 雙方都完成 setup + mulligan 補抽決定 + 揭示確認 → 進入 playing
    next = tryAdvanceToPlaying(next);
    return next;
  }

  // v5.138：mulligan 補抽後加備戰完成
  if (action.type === 'FINISH_MULLIGAN_POST_BENCH') {
    if (!state.mulliganPostBenchOpen?.[pIdx]) return state;
    const newPostBench = [
      ...(state.mulliganPostBenchOpen ?? [false, false]),
    ] as [boolean, boolean];
    newPostBench[pIdx] = false;
    let next: GameState = { ...state, mulliganPostBenchOpen: newPostBench };
    next = addLog(next, `${state.players[pIdx].name} 完成補抽後備戰設置`, pIdx);
    next = tryAdvanceToPlaying(next);
    return next;
  }

  // v3.74：玩家確認對方的 mulligan 揭示（看完 modal 按確認）
  if (action.type === 'CONFIRM_MULLIGAN_REVEAL') {
    const senderIdx = action.senderIdx;
    if (state.mulliganRevealConfirmed[senderIdx]) return state; // 已確認過，no-op
    const newConfirmed = [...state.mulliganRevealConfirmed] as [boolean, boolean];
    newConfirmed[senderIdx] = true;
    let next: GameState = { ...state, mulliganRevealConfirmed: newConfirmed };
    // >>> v6716-mulligan-log-zh：對戰紀錄不夾英文（站外審查 2026-12-11）：mulligan ⇒ 重抽（只改字，行為不變）
    next = addLog(next, `${state.players[senderIdx].name} 已確認對方重抽時公開的手牌`, senderIdx);
    // <<< v6716-mulligan-log-zh
    next = tryAdvanceToPlaying(next);
    return next;
  }

  // ── v6.051 互動式開局：兩個選擇 ────────────────────────────────────────
  if (action.type === 'OPENING_KEEP' || action.type === 'OPENING_MULLIGAN') {
    if (state.phase !== 'setup') return state;
    if (state.openingFlow !== 'interactive') return state;
    if (!state.openingChoicePending?.[pIdx]) return state;   // 沒輪到這一側做選擇
    const _players = [...state.players] as [PlayerState, PlayerState];
    const _p = { ..._players[pIdx], hand: [..._players[pIdx].hand], deck: [..._players[pIdx].deck] };
    const _counts = [...state.mulliganCounts] as [number, number];
    const _revealed = {
      p1: [...(state.mulliganRevealedHands?.p1 ?? [])],
      p2: [...(state.mulliganRevealedHands?.p2 ?? [])],
    };
    const _pending = [...(state.openingChoicePending ?? [false, false])] as [boolean, boolean];
    const _done = [...(state.openingDone ?? [false, false])] as [boolean, boolean];
    let _s = state;

    if (action.type === 'OPENING_KEEP') {
      // 用閃焰王牌開局 —— 這就是 v6.050 以前的唯一行為
      _pending[pIdx] = false; _done[pIdx] = true;
      _s = addLog(_s, `${_p.name} 選擇以「瞬間爆發力」的寶可夢開局`, pIdx);
    } else {
      // 視同沒有【基礎】寶可夢 → 官方規則：先向對手展示手牌，再洗回重抽
      const acc = { mulligans: _counts[pIdx], revealedHands: [] as string[][] };
      acc.revealedHands.push(_p.hand.map(c => c.cardId));
      acc.mulligans += 1;
      const r = advanceOpeningHand(_p, pool, acc, false);
      _counts[pIdx] = r.mulligans;
      const key = pIdx === 0 ? 'p1' : 'p2';
      for (const h of r.revealedHands) _revealed[key].push(h.join('|'));
      _pending[pIdx] = r.kind === 'choice';
      _done[pIdx] = r.kind === 'done';
      _s = addLog(_s,
        `${_p.name} 選擇視同沒有【基礎】寶可夢並重抽手牌（累計重抽 ${_counts[pIdx]} 次）`, pIdx);
    }

    _players[pIdx] = _p;
    let next: GameState = {
      ..._s, players: _players, mulliganCounts: _counts,
      mulliganRevealedHands: _revealed,
      openingChoicePending: _pending, openingDone: _done,
    };
    // 雙方都定案 → 一次寫回現行 mulligan 欄位，之後完全走原本的流程
    if (_done[0] && _done[1]) {
      next = finalizeOpening(next);
      const [f1, f2] = next.mulliganCounts;
      if (f1 > 0 || f2 > 0) {
        next = addLog(next,
          `開局重抽結果：${next.players[0].name} ${f1} 次 / ${next.players[1].name} ${f2} 次`
          + `（可多抽：${next.pendingMulliganDraw[0]} / ${next.pendingMulliganDraw[1]} 張）`, null);
      }
    }
    return next;
  }
  // 互動式開局尚未雙方定案 → 擋住所有 setup 擺場動作（避免搶跑造成盤面不一致）
  if (isOpeningInProgress(state)
      && (action.type === 'PLACE_ACTIVE' || action.type === 'BENCH_POKEMON'
          || action.type === 'FINISH_SETUP')) {
    return state;
  }

  // 已完成 setup 的玩家不能再操作（place/bench/finish）
  // v5.138 例外：mulliganPostBenchOpen=true 時允許 BENCH_POKEMON（其他仍擋）
  if (state.setupDone[pIdx]) {
    if (!(state.mulliganPostBenchOpen?.[pIdx] && action.type === 'BENCH_POKEMON')) {
      return state;
    }
  }
  const player = { ...state.players[pIdx] };
  const players = [...state.players] as [PlayerState, PlayerState];

  if (action.type === 'PLACE_ACTIVE') {
    // v5.134 / v5.135 / v5.148：依 PTCG 規則，mulligan 次數較多的一方需等
    //   對方先放好戰鬥場（按準備完成）。實體賽事規則：mulligan 較少方先擺
    //   戰鬥場 + 備戰 + 確認，較多方依對方手牌資訊判斷是否補抽，故必須等。
    //   v5.148：原 v5.134 gate 只擋 oppMul===0（單方 mulligan 場景），但雙方都
    //   mulligan 時也應比次數 — 較多方等較少方。改 myMul > oppMul 觸發擋。
    {
      const myMul = state.mulliganCounts?.[pIdx] ?? 0;
      const oppIdx = (1 - pIdx) as 0 | 1;
      const oppMul = state.mulliganCounts?.[oppIdx] ?? 0;
      if (myMul > oppMul && !state.setupDone[oppIdx]) {
        return addLog(state,
          `${state.players[pIdx].name} 重抽次數較多（${myMul} > ${oppMul}），需等對手按下準備完成才能設置`, pIdx);
      }
    }
    const iidx = player.hand.findIndex((c) => c.iid === action.iid);
    if (iidx < 0) return state;
    const card = player.hand[iidx];
    // v2.42：起手戰鬥場放置 — 基礎寶可夢，或 含「瞬間爆發力」特性（閃焰王牌）。
    if (!canBeInitialActive(card.cardId, pool)) return state;
    if (player.active) {
      // 把舊的放回手牌（清除 justPlaced 以免帶回手牌後殘留）
      const returning = { ...player.active };
      delete returning.justPlaced;
      delete returning.playedFromHand;
      player.hand = [...player.hand, returning];
    }
    player.hand = player.hand.filter((_, i) => i !== iidx);
    // Setup 放的寶可夢設 justPlaced — 直到該玩家第一次 END_TURN 才能進化
    // 同時重置 damage，防止棄牌區撈回的寶可夢帶舊傷害值上場
    player.active = { ...card, justPlaced: true, damage: 0 };
    players[pIdx] = player;
    return addLog({ ...state, players }, `${player.name} 選擇了出場寶可夢`, null);
  }

  if (action.type === 'BENCH_POKEMON') {
    if (!player.active) return state; // 必須先選出場
    // v2.136 零之大空洞：場上有太晶寶可夢時上限可達 8
    if (player.bench.length >= getBenchLimit(state, pIdx, pool)) return state;
    const iidx = player.hand.findIndex((c) => c.iid === action.iid);
    if (iidx < 0) return state;
    const card = player.hand[iidx];
    if (!isBasicPokemon(card.cardId, pool)) return state;
    player.hand = player.hand.filter((_, i) => i !== iidx);
    // 從手牌上場時一律重置 damage（防止從棄牌區撈回的寶可夢帶著舊傷害值上場，
    // 導致 sanityKOSweep 立即再度 KO — e.g. 夜間擔架撈回已被擊倒的寶可夢）
    player.bench = [...player.bench, { ...card, justPlaced: true, damage: 0 }];
    players[pIdx] = player;
    return { ...state, players };
  }

  if (action.type === 'FINISH_SETUP') {
    if (!player.active) return state; // 必須選出場才能完成
    // 設置獎賞卡（各 6 張）
    // ⭐v6.435 純函式修正：player 只是淺拷貝，舊寫法 `player.deck.shift()` 會連**傳進來的舊 state** 的牌庫陣列一起改
    //   （舊 state 的牌庫少 6 張、獎賞卡卻還是空的 ⇒ 6 張卡從舊 state 憑空消失；AI 試打、回放、樂觀更新回滾拿舊 state 都會讀到壞資料）。
    //   改用 slice 產生新陣列；取牌順序（從牌庫最上方依序取 6 張）與舊寫法完全相同。
    const prizes: CardInstance[] = player.deck.slice(0, 6);
    player.deck = player.deck.slice(prizes.length);
    player.prizes = prizes;
    const newDone = [...state.setupDone] as [boolean, boolean];
    newDone[pIdx] = true;
    players[pIdx] = player;

    let newState: GameState = { ...state, players, setupDone: newDone };
    newState = addLog(newState, `${player.name} 完成準備。`, null);

    // v3.74：改用 tryAdvanceToPlaying helper，會自動 check mulliganRevealConfirmed
    newState = tryAdvanceToPlaying(newState);
    return newState;
  }

  return state;
}

// ── 自動抽牌（每回合開始時呼叫，回傳 turnPhase='main' 的新 state）────────────

function applyAutoDraw(state: GameState): GameState {
  const aIdx = state.activePlayerIndex;
  const dIdx = (1 - aIdx) as 0 | 1;
  const player = state.players[aIdx];
  if (player.deck.length === 0) {
    return {
      ...state, phase: 'game-over',
      winner: dIdx,
      winReason: `${player.name} 牌組耗盡，無法抽牌`,
      log: [...state.log, { turn: state.turn, playerIndex: null,
        message: `${player.name} 無法抽牌，${state.players[dIdx].name} 獲勝！`, timestamp: gameClockNow() }],   // ⭐v6.565 遊戲時鐘
    };
  }
  const drawn = player.deck[0];
  const newPlayer = { ...player, deck: player.deck.slice(1), hand: [...player.hand, drawn] };
  const players = [...state.players] as [PlayerState, PlayerState];
  players[aIdx] = newPlayer;
  return addLog(
    { ...state, players, turnPhase: 'main' },
    `${player.name} 抽了 1 張牌（手牌 ${newPlayer.hand.length} 張）`,
    aIdx
  );
}

// v2.132：sanity sweep — 招式 / resolver 結算後，掃雙方 active+bench，找出 damage ≥ HP
//   卻仍留在場上的「zombie」寶可夢，強制移到棄牌、累計獎賞、清空位置。
//   觸發點：Leon 回報幻影奇襲後對手 70HP 土龍弟弟仍在場、damage 200。理論上引擎主流程
//   會 KO，但 postFn / 多目標 resolver / 反擊特性等可能漏掉某條 path。做防呆掃描。
//
//   為避免重複觸發 ON_KO 道具與獎賞動畫，sweep 使用簡化路徑：
//   - 寶可夢 + 附加能量/道具/進化堆 全部丟棄牌區
//   - 累計 prize 到 pendingPrizes（按 prizesForKO 算）
//   - 不觸發 TOOL_PREVENT_KO / TOOL_ON_KO（這些本應在主 KO 路徑處理）
//   - 寫一條 sanity log，方便日後 debug 知道是 fallback 觸發了
// v5.735：非場上區(棄牌/牌庫/手牌/獎賞)的卡不該帶 evolvedFromStack(那是「場上進化堆」專用)。
//   進化體被KO棄牌時,KO 路徑把頂層卡(仍帶 evolvedFromStack)加進棄牌、又把基底層 spread 成扁平棄牌卡
//   → 同一基底「巢狀(在頂層卡內)+扁平」兩份共用同一 iid。之後用夜間擔架/好友寶芬等取回扁平那份放上場,
//   就與棄牌堆裡巢狀那份 iid 碰撞 → 前端 each_key_duplicate 整頁卡死(兮雪 vs 喔拉 比賽回報,dump 證實
//   active 與 discard/stack 同 iid)。收斂:把非場上區每張卡的 evolvedFromStack 攤平回該區、清掉頂層的
//   stack 欄位,並依 iid 去重(扁平與巢狀同 iid 只留一份)。在 sanityKOSweep(各 KO 路徑收斂點)末尾呼叫。
function normalizeNonFieldStacks(state: GameState): GameState {
  let changed = false;
  const NON_FIELD_ZONES = ['hand', 'deck', 'discard', 'prizes'] as const;
  // ── pass A：攤平 evolvedFromStack（v5.735）+ **同區**頂層去重。
  //   ⚠ 頂層（扁平）去重刻意維持「同區」語意：跨區的兩張扁平同 iid 該留哪一份無從判斷，
  //     亂刪 = 掉卡。跨區在這裡只負責**記錄**（flatIids），刪除只發生在 pass C 的巢狀幻影。
  const fixZone = (zone: CardInstance[]): CardInstance[] => {
    const out: CardInstance[] = [];
    const seen = new Set<string>();
    for (const c of zone) {
      const stack = c.evolvedFromStack;
      const top = stack && stack.length > 0 ? { ...c, evolvedFromStack: undefined } : c;
      if (stack && stack.length > 0) changed = true;
      if (!seen.has(top.iid)) { seen.add(top.iid); out.push(top); } else { changed = true; }
      if (stack) for (const e of stack) {
        const be = e.evolvedFromStack ? { ...e, evolvedFromStack: undefined } : e;
        if (!seen.has(be.iid)) { seen.add(be.iid); out.push(be); } else { changed = true; }
      }
    }
    // ⭐⭐⭐ v6.175：v5.735 只攤平了 `evolvedFromStack`，**漏掉了同一種形狀的
    //   `energyAttached` / `toolAttached` / `extraTools`** —— KO 路徑把寶可夢連同身上的
    //   附加物整個丟進棄牌區、又另外把每張能量/道具攤平成獨立棄牌卡 ⇒ **同一張卡、同一個 iid
    //   在同一區出現兩份**（行為端 3 行即可重現；2026-08-12 錦標賽 dump 440 個玩家側裡有 239 個中招）。
    //   後果與 v5.735 完全同型：之後用能量回收／赤松／沸騰鬥志把「扁平那份」拿回場上，
    //   就與棄牌堆裡「巢狀那份」iid 碰撞（前端 each key、picker 去重、盤面守恆全部受害）。
    //   ⇒ 收斂範圍**只刪幻影、不搬卡**：巢狀附加物的 iid 若已經有一份扁平的，
    //     就把巢狀那一份拿掉（同一張卡不可以同時存在兩處）。
    // ⭐⭐⭐ v6.176：去重範圍從「同一個 zone」擴大到**同一位玩家的所有 zone（含場上）**。
    //   v6.175 的 seen 是 per-zone 的 ⇒ 抓不到「扁平在 A 區、巢狀在 B 區」這種跨區幻影。
    //   實例（行為端可重現，見 test-v6176）：獵斑魚｜潛者捕捉選「是」時，把暫存能量的
    //   **副本**加進**手牌**，但 KO 實例身上巢狀的那一份仍留在**棄牌區**
    //   ⇒ 同一個 iid 跨 zone 各有一份。（選「否」時兩份都落在棄牌區，才會被 v6.175 的
    //   同區去重蓋到 —— 所以 v6.175 只修掉一半。）
    //   ⚠⚠ **絕不**把「只有巢狀、沒有扁平」的那種攤平出來 —— 那是**有意義的暫存**：
    //     獵斑魚｜潛者捕捉把 KO 寶可夢身上的基本【水】能量「先不丟棄」暫掛在昏厥實例上，
    //     等玩家確認後才決定回手或進棄牌。攤平它會讓那些能量提早出現在棄牌區（守衛
    //     test-sakura-relicanth 會紅）。這裡的目標是「同 iid 兩份」，不是「幫忙歸位」。
    return out;
  };
  const players = state.players.map(pl => {
    // pass A：四個非場區各自攤平（同區頂層去重），再跨區收集所有「扁平」iid。
    const zones = {
      hand: fixZone(pl.hand ?? []),
      deck: fixZone(pl.deck ?? []),
      discard: fixZone(pl.discard ?? []),
      prizes: fixZone(pl.prizes ?? []),
    } as Record<(typeof NON_FIELD_ZONES)[number], CardInstance[]>;
    const flatIids = new Set<string>();
    for (const z of NON_FIELD_ZONES) for (const c of zones[z]) flatIids.add(c.iid);
    // pass B：場上（active + bench）的頂層與巢狀 iid —— 場上是**合法**的巢狀位置；
    //   同一個 iid 若又出現在某張非場區卡的巢狀清單裡，那一份必然是幻影。
    const onField = new Set<string>();
    const addField = (c: CardInstance | null | undefined) => {
      if (!c) return;
      onField.add(c.iid);
      for (const e of (c.energyAttached ?? [])) onField.add(e.iid);
      if (c.toolAttached) onField.add(c.toolAttached.iid);
      for (const e of (c.extraTools ?? [])) onField.add(e.iid);
      for (const e of (c.evolvedFromStack ?? [])) onField.add(e.iid);
    };
    addField(pl.active);
    for (const b of (pl.bench ?? [])) addField(b);
    // pass C：剝掉「同一個 iid 在這位玩家的別處已經有一份」的巢狀附加物。
    //   ⚠ 只有巢狀、別處都沒有的那種**不動**（＝潛者捕捉的暫存能量）。
    const nestedSeen = new Set<string>();
    const dupIid = (id: string) => flatIids.has(id) || onField.has(id) || nestedSeen.has(id);
    for (const z of NON_FIELD_ZONES) {
      const arr = zones[z];
      for (let i = 0; i < arr.length; i++) {
        const c = arr[i];
        const en = c.energyAttached ?? [];
        const ex = c.extraTools ?? [];
        const enKeep = en.filter(e => !dupIid(e.iid));
        const exKeep = ex.filter(e => !dupIid(e.iid));
        const toolDup = !!c.toolAttached && dupIid(c.toolAttached.iid);
        for (const e of enKeep) nestedSeen.add(e.iid);
        for (const e of exKeep) nestedSeen.add(e.iid);
        if (c.toolAttached && !toolDup) nestedSeen.add(c.toolAttached.iid);
        if (enKeep.length === en.length && exKeep.length === ex.length && !toolDup) continue;
        changed = true;
        arr[i] = {
          ...c,
          energyAttached: enKeep,
          ...(toolDup ? { toolAttached: undefined } : {}),
          ...(ex.length > 0 ? { extraTools: exKeep } : {}),
        };
      }
    }
    return { ...pl, hand: zones.hand, deck: zones.deck, discard: zones.discard, prizes: zones.prizes };
  }) as [PlayerState, PlayerState];
  return changed ? { ...state, players } : state;
}

// ════════════════════════════════════════════════════════════════════════════
// v5.918 獵斑魚｜潛者捕捉 — 中央 on-KO 能量搶救管線
//   卡面:「每次當自己的【水】寶可夢受到對手的寶可夢招式的傷害而【昏厥】時,可使用1次。
//         【昏厥】的寶可夢身上附加的『基本【水】能量』卡不丟棄,而是全部放回手牌。」
//   涵蓋:戰鬥場(主攻擊KO路徑 inline)+備戰(sanityKOSweep 狙擊/範圍傷害 zombie KO);
//   多隻同時KO→一組一組確認(pendingChainQueue);獵斑魚自身昏厥也觸發(KO當下仍在場偵測得到)。
//   排除:中毒/灼傷checkup、混亂自傷、自主丟棄化石 等「非對手招式傷害」路徑(不呼叫本helper)。

/** 某側一張被招式傷害KO的寶可夢:若該側有「潛者捕捉」且此卡為【水】→回傳身上要保留(不進棄牌)的基本水能量。 */
function diverCatchHeldEnergy(
  state: GameState, ownerIdx: 0 | 1, koInst: CardInstance,
  koCard: Card | null | undefined, pool: Map<string, Card>,
): CardInstance[] {
  if (!canRelicanthDiverCatchTrigger(state, ownerIdx, koCard, pool, koInst)) return [];
  return koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));
}

/** 把一張KO寶可夢保留的基本水能量排入待確認佇列(空則no-op)。 */
function enqueueDiverCatch(
  state: GameState, ownerIdx: 0 | 1, koName: string, held: CardInstance[],
): GameState {
  if (!held || held.length === 0) return state;
  return { ...state, _diverCatchQueue: [
    ...(state._diverCatchQueue ?? []), { ownerIdx, koName, heldEnergy: held },
  ] };
}

/** dispatcher 末端:把累積的潛者捕捉確認 flush 成 modal-choice(可選是否回手);多隻→鏈式排隊。 */
function flushDiverCatchQueue(state: GameState, pool: Map<string, Card>): GameState {
  const q0 = state._diverCatchQueue;
  if (!q0 || q0.length === 0) return state;
  // v5.985 美納斯｜平穩境地(官方Q&A明文「不行」)：被回手的是「昏厥寶可夢身上」＝自己場上的能量
  //   → 該側的對手有生效中平穩境地則不得回手。被擋項不開 modal，held 能量直接進該側棄牌堆。
  let state2 = state;
  const q: typeof q0 = [];
  for (const e of q0) {
    if (_calmGroundBlocksReturn(state2, e.ownerIdx, pool)) {
      state2 = updatePlayer(
        addLog(state2, `「潛者捕捉」：對手場上有【平穩境地】，${e.koName} 身上的「基本【水】能量」${e.heldEnergy.length} 張無法放回手牌 → 進棄牌區`, e.ownerIdx),
        e.ownerIdx, p => ({ ...p, discard: [...p.discard, ...e.heldEnergy] }),
      );
    } else {
      q.push(e);
    }
  }
  state = state2;
  if (q.length === 0) return { ...state, _diverCatchQueue: undefined };
  const modals: PendingSelection[] = q.map(e => ({
    type: 'modal-choice',
    actorIdx: e.ownerIdx,
    sourcePlayerIdx: e.ownerIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'diver-catch-confirm',
    params: {
      label: '潛者捕捉',
      heldEnergy: e.heldEnergy,
      koName: e.koName,
      options: [
        { id: 'yes', text: `是（${e.heldEnergy.length} 張「基本【水】能量」放回手牌）` },
        { id: 'no', text: '否（一併進棄牌區）' },
      ],
    },
  } as PendingSelection));
  const s = { ...state, _diverCatchQueue: undefined };
  if (s.pendingSelection) {
    // 已有其他 pending(如取獎picker)→潛者捕捉全部排到鏈尾,依序處理
    return { ...s, pendingChainQueue: [ ...(s.pendingChainQueue ?? []), ...modals ] };
  }
  const [first, ...rest] = modals;
  return {
    ...s, pendingSelection: first,
    pendingChainQueue: rest.length ? [ ...(s.pendingChainQueue ?? []), ...rest ] : s.pendingChainQueue,
  };
}

/**
 * v6.037 中央：sanityKOSweep 的擊倒 log 措辭。
 *
 * ⚠原本所有走 sweep 的擊倒一律寫「⚠️ 系統擊倒檢查」——那是**兜底機制的名字**。
 *   對「效果昏厥」型的卡（千面避役｜擊斃、咒詛炸彈、滲透寒氣、浸蝕污泥…）來說，
 *   sweep 就是它們**正常的**結算路徑，玩家卻會看到一行像系統異常的警告，
 *   完全看不出「這是我剛用的招式造成的」。（玩家實際回報「擊斃沒反應」的體感來源之一：
 *   打到自己方的低 HP 寶可夢時，畫面上只有這行看起來像 bug 的訊息。）
 * → 有 _faintReason 就用卡面來源寫；沒有才是真的兜底異常，維持原措辭。
 *   這讓「系統擊倒檢查」回歸它真正的意義，之後看到它就代表**真的有東西沒收斂**。
 */
function koSweepLogLine(
  inst: CardInstance, name: string, where: '戰鬥場' | '備戰位', hp: number, prizes: number, held = false,
): string {
  const who = `${cardLink(inst.iid, name)}`;
  if (inst._faintReason) {
    return `${inst._faintReason}：${who} 昏厥！（${where}）${held ? koPrizeLogText(0, true) : `對手獲得 ${prizes} 張獎賞卡`}`;
  }
  return `⚠️ 系統昏厥檢查：${who} 昏厥（${where}，傷害 ${inst.damage} ≥ HP ${hp}）${koPrizeLogText(prizes, held)}`;
}

// >>> v6490-ko-after-attack-effects
// ══════════════════════════════════════════════════════════════════════════════
// ⭐⭐⭐v6.490「招式的傷害＋效果全部結束後，才判定昏厥」中央管線（站長回報：狙射樹梟ex｜粉碎箭）
// ══════════════════════════════════════════════════════════════════════════════
// 官方（PTCG RULES/PTCG_RULES.md）：
//   L389「…將傷害指示物放置於對手的寶可夢身上。若招式中記載有效果，則…執行該內容。全部結束後…」
//   L2290「在招式的處理全部結束後，將捷克羅姆ex[昏厥]」
//   L1594-1595 吼叫尾ex｜咬碎丟掉「古舊能量」並打昏對手 ⇒ 獎賞卡「不會減少」
//   L608-609 咬能量：先丟能量，再處理學習裝置的昏厥效果
//   L889-892 戲法斗篷把禮品能量放回手牌後才昏厥 ⇒ 禮品能量不觸發
//   L1132-1133 激動森巴：受傷的寶可夢被效果換到備戰區，在備戰區[昏厥]
// 原本：ATTACK 管線在 ATTACK_POST（招式效果）之前就把對手戰鬥寶可夢打昏、算完獎賞
//   ⇒ 粉碎箭丟掉古舊能量也照樣 −1、效果寫「對手戰鬥寶可夢沒有能量」。
// 現在（Fable 5 設計審查建議的「殭屍」模式）：
//   ① 致死傷害照樣放上去，那隻寶可夢以 HP≤0 暫留戰鬥場（state._pendingAttackKo 記住是誰）；
//      防 KO（倖存鍛鍊器／勤奮之心…）與「受到傷害時」的反擊照舊在傷害當下同步處理。
//   ② 招式效果（ATTACK_POST，含它開出的整條選擇視窗鏈）照常執行。
//   ③ 全部結束後由 drainPendingAttackKo 讀「效果之後」的盤面結算昏厥：
//      還在戰鬥場 ⇒ resolveAttackActiveKo（原 ATTACK 管線的昏厥分支整段搬過來，獎賞修正讀當下實體）；
//      被效果換到備戰區 ⇒ effects 的中央 koTargetAfterAttackDamage（備戰昏厥）；
//      被放回手牌／牌庫、或已不再達到昏厥 ⇒ 不昏厥。
//   ④ 依「這個招式讓對手昏厥」判斷的效果（暗影側踢／要害斬／感激放大／神秘信號）改登記在 ATTACK_AFTER_KO，
//      在 ③ 之後才執行。
//   ⚠ 沒有招式效果的招式（ATTACK_POST／ATTACK_AFTER_KO 都沒有登記）照舊當場結算 —— 呼叫的是同一支函式。
export type AttackKoCtx = NonNullable<GameState['_pendingAttackKo']>;

/**
 * ⭐v6.490 這隻場上寶可夢是不是 _pendingAttackKo 記的那一隻（依 iid）。
 *   退化（退化光線…）走中央 buildDevolvedInstance，退化後的實體**沿用原本的 iid**（`_devo_` 前綴只給被移回手牌的進化卡）
 *   ⇒ 退化後才不夠 HP 的情形也認得出來（test-v6490 G12）。
 */
function isAttackKoVictim(inst: CardInstance | null | undefined, victimIid: string): boolean {
  return !!inst && inst.iid === victimIid;
}

/** 使用招式的寶可夢（依攻擊當下的 iid 找；可能已被自己的招式效果換到備戰區）。 */
function attackerOnField(s: GameState, aIdx: 0 | 1, iid: string | undefined): { where: 'active' | 'bench'; inst: CardInstance } | null {
  const p = s.players[aIdx];
  if (!iid) return p.active ? { where: 'active', inst: p.active } : null;
  if (p.active?.iid === iid) return { where: 'active', inst: p.active };
  const b = p.bench.find(x => x.iid === iid);
  return b ? { where: 'bench', inst: b } : null;
}

/**
 * 招式傷害讓「對手戰鬥場上那一隻」昏厥的完整結算（原 ATTACK 管線 resolveKnockouts 的昏厥分支，逐字搬移）。
 * @param cur     目前盤面（受害者必須在 dIdx 的戰鬥場、傷害已寫上）
 * @param legacy  **當場結算**（沒有招式效果的招式）才傳：preState＝攻擊前盤面（古舊能量／影藏等沿用原本讀的快照，
 *                行為與 v6.489 逐位元相同）、deferredToolFires＝v6.215 延後道具佇列、toolsJammed＝攻擊當下的值。
 *                延後結算時不傳 ⇒ 一律讀當下盤面（粉碎箭丟掉古舊能量 ⇒ 不再 −1）。
 */
function resolveAttackActiveKo(
  cur: GameState,
  ctx: AttackKoCtx,
  pool: Map<string, Card>,
  legacy?: { deferredToolFires: Array<{ name: string; run: (s: GameState) => GameState }>; toolsJammed: boolean },
): GameState {
  const { aIdx, dIdx } = ctx;
  // ⭐v6.490：一律讀當下盤面（含「當場結算」）。原本當場結算讀攻擊前快照 ⇒ 切割洛托姆｜割除衝刺
  //   「在造成傷害前」丟掉古舊能量再打昏，仍照快照 −1（審查時實測）。
  const state = cur;
  let newState: GameState = cur;
  const defPlayers = [...newState.players] as [PlayerState, PlayerState];
  const defenderState = { ...defPlayers[dIdx] };
  if (!defenderState.active || !isAttackKoVictim(defenderState.active, ctx.victimIid)) return cur;
  // ⚠ 下面的炸裂針 gate 讀 `defender.active`（被擊倒的那一隻）—— 必須是**還沒移出場**的盤面（cur），
  //   不可以用 defenderState（結算途中 active 會被設成 null ⇒ gate 永遠失敗、炸裂針永遠不觸發；免疫網 test-v6427 F2 抓到）。
  const defender = cur.players[dIdx];
  const defenderCard = pool.get(defenderState.active.cardId)!;
  const attackerCard = pool.get(ctx.attackerCardId)!;
  const attacker = newState.players[aIdx];
  const toolsJammed = legacy ? legacy.toolsJammed : isToolsJammed(newState, pool);
  const newDamage = defenderState.active.damage;
  const _v6471PeakTypeInst = ctx.peakTypeInst ?? undefined;
  const _attackerIidSnapshot = ctx.attackerIid;
  const _deferredToolFires = legacy ? legacy.deferredToolFires : null;
  void defender;
  const baseDamage = ctx.baseDamage;
  // ⭐v6.490（fable 審查）：「使用招式的寶可夢」依攻擊當下的 iid 認（延後結算時它可能已被自己的招式換到備戰區）；
  //   legacy（當場結算）時它必然還在戰鬥場 ⇒ 結果與原本讀戰鬥位相同。
  const _v6490AtkInst = (s: GameState): CardInstance | null => attackerOnField(s, aIdx, _attackerIidSnapshot)?.inst ?? null;
  // v2.385 耿鬼｜無限之影：受招式 KO 時，本體放回手牌（能量 / 道具 / 進化堆仍丟棄）
  //   仍算 KO（給對手獎賞），只改變 defender 本體去向。
  let infiniteShadowReturnsToHand = false;
  // v5.986 平穩境地：被回手的是「被KO方自己」場上的寶可夢 → 其對手側有平穩境地則擋(正常丟棄,獎賞照常)。
  //   (由官方 Q&A②潛者捕捉「不行」類推;無直接 Q&A,已記錄待 Wilson 知悉)
  const _isBlockedByCalmGround = _calmGroundBlocksReturn(newState, dIdx, pool);
  // ⭐ v6.196：耿鬼 stage=Stage2 進化 ⇒ 熔岩洞應消除無限之影（原本無 gate）。
  const _v6196InfShadow = hasEffectiveAbilityByInst(newState, dIdx, newState.players[dIdx].active, pool, '無限之影');
  if (_v6196InfShadow && _isBlockedByCalmGround) {
    newState = addLog(newState,
      `無限之影：對手場上有【平穩境地】，${defenderCard.name} 無法放回手牌 → 正常進棄牌區（獎賞照常）`,
      dIdx);
  }
  if (_v6196InfShadow && !_isBlockedByCalmGround) {
    infiniteShadowReturnsToHand = true;
    newState = addLog(newState,
      `無限之影：${defenderCard.name} 因招式傷害昏厥 → 整條進化鏈放回手牌（附加能量/道具仍丟棄），對手仍取得獎賞`,
      dIdx);
  }
  // >>> v6471-engine-prize-mods
  // ⭐⭐⭐v6.471 中央管線：道具（豪華斗篷 +1／莉莉艾的珍珠 −1）／古舊能量／傳說的山頂／影藏
  //   一次算完、各自帶正確的 log（原本影藏與傳說的山頂共用 prizeAdjust、log 一律寫「影藏」）。
  //   ⚠ 各項讀的盤面／實體與 v6.470 逐項相同：
  //     道具 ← 此刻的 defenderState.active；古舊能量 ← KO 前快照 state.players[dIdx].active＋state 的已用旗標；
  //     傳說的山頂 ← 造成傷害前的快照；影藏持有者 ← state（攻擊前盤面）。
  const _v6471Mods = defenderState.active ? koDefenderSidePrizeModifiers({
    boardState: state, koInst: defenderState.active, koCard: defenderCard,
    typeInst: _v6471PeakTypeInst,
    ancientInst: state.players[dIdx].active, ancientFlagsState: state,
    defenderIdx: dIdx, atkCard: attackerCard, takerName: attacker.name, toolsJammed, pool,
  }) : { mods: [], ancientJustUsed: false };
  const _v6471ModSum = _v6471Mods.mods.reduce((a, m) => a + m.delta, 0);
  // <<< v6471-engine-prize-mods

  // ⚠⚠ defenderState.active 的型別是 `CardInstance | null`。spread 一個可能是 null 的值，
  //   會讓 TS 把展開後的**每一個欄位**都變成 optional —— 這一行曾經是 10 條 tsc 錯誤的單一源頭。
  //   前提本來就成立：上面 6400 已經拿 defenderState.active 去跑 getAllAttachedTools。
  const updatedActive: CardInstance = { ...defenderState.active!, damage: newDamage };
  // v3.0 獵斑魚｜潛者捕捉 — 自方場上有此卡 + 被 KO 的是【水】寶可夢 → 身上「基本【水】能量」回手。
  //   注意：只攔基本水能量，特殊能量仍走棄牌堆。
  let waterEnergyToHand: CardInstance[] = [];
  let nonWaterEnergyAttached: CardInstance[] = updatedActive.energyAttached;
  if (canRelicanthDiverCatchTrigger(newState, dIdx, defenderCard, pool, defenderState.active)) {
    waterEnergyToHand = updatedActive.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));
    nonWaterEnergyAttached = updatedActive.energyAttached.filter(e => !isBasicWaterEnergy(e.cardId, pool));
  }
  const koDiscard: CardInstance[] = [
    updatedActive,
    ...nonWaterEnergyAttached,
    ...getAllAttachedTools(updatedActive),
    ...(updatedActive.evolvedFromStack ?? []),
  ];
  // 先記錄被 KO 的道具名以便觸發 ON_KO 後續效果
  // v3.20 多重轉接：所有道具都可能有 ON_KO
  const onKOToolNames = getAllAttachedTools(updatedActive).map(t => pool.get(t.cardId)).filter((c): c is import('$lib/cards/types').Card => !!c);

  if (infiniteShadowReturnsToHand) {
    // v5.934 中央收斂：無限之影 KO 去向改走 resolveInfiniteShadowKo（與備戰狙擊/擴散/延後傷害 KO 共用單一來源）。
    //   本體+進化來源實體卡(evolvedFromStack；神奇糖果情形只含實際疊著的卡→不生出場上沒有的中間進化)
    //   逐張清乾淨放回手牌；附加能量/道具丟棄。此處 defender 必為對手主傷害 KO，故 eligible=true。
    const _isk = resolveInfiniteShadowKo(updatedActive, pool, true, newState, dIdx, 'active');
    defenderState.discard = [...defenderState.discard, ..._isk.toDiscard];
    defenderState.hand = [...defenderState.hand, ..._isk.toHand];
  } else {
    defenderState.discard = [...defenderState.discard, ...koDiscard];
  }
  // v5.464 獵斑魚｜潛者捕捉 — 卡面「可使用」= 玩家確認是否回手。改開確認選單(modal-choice)。
  //   水能量已從 koDiscard 排除(見上 nonWaterEnergyAttached)，此處先 held 在 pending params，
  //   既不進手牌也不進棄牌；待防守方(dIdx)在確認選單選擇：是→回手 / 否→進棄牌。
  //   設於此處(active=null 前)，後續所有 {...newState} 展開都會保留 pendingSelection。
  if (waterEnergyToHand.length > 0) {
    newState = addLog(newState,
      `「潛者捕捉」可發動：${defenderCard?.name ?? '?'} 身上有「基本【水】能量」${waterEnergyToHand.length} 張`, dIdx);
    // v5.918 收斂:改排入中央佇列(與備戰狙擊KO共用),dispatcher 末端 flushDiverCatchQueue 統一開 modal
    newState = enqueueDiverCatch(newState, dIdx, defenderCard?.name ?? '?', waterEnergyToHand);
  }
  // v5.769：移除戰鬥位前，記錄其能量 iid（此刻已在 defenderState.discard）— 供「搬移對手戰鬥位能量」
  //   POST 效果(戲法舞步/反轉之風)在官方順序「效果先於昏厥」下從棄牌區取回。
  newState = { ...newState, _koDefenderSnapshot: { idx: dIdx, inst: updatedActive } };
  defenderState.active = null;
  // Wave 39：蝶結萌虻｜多餘花粉 — 跨回合獎賞加成
  const deferredBonus = (updatedActive.deferredPrizeBonusThisTurn && updatedActive.deferredPrizeBonusThisTurn > 0)
    ? updatedActive.deferredPrizeBonusThisTurn : 0;
  // ⭐v6.771（站長 2026-12-27 判定第 8／⑪ 題）：攻擊方側的「多獲得」（白蕾雅／巴貝娜與荷蓮娜／貪婪食客）走中央 attackerKoBonusPrizes，
  //   一律照宣告招式當下的攻擊方判斷（使用招式的寶可夢同時昏厥／離場也照算）；effects.koPrizesAdjusted 呼叫同一支。
  const _atkBonus = attackerKoBonusPrizes(newState, aIdx, _attackerIidSnapshot, attackerCard, updatedActive, defenderCard, true, pool);
  const _atkBonusSum = _atkBonus.reduce((a, m) => a + m.delta, 0);
  // v2.103 古舊能量（ACE SPEC）／v2.260 每場每方 1 次 —— ⭐v6.471 起在上方 koDefenderSidePrizeModifiers 計算
  //   （判準不變：KO 前快照的實體＋state 的已用旗標）；這裡只取「這次是否用掉」以便寫回旗標。
  const ancientEnergyJustUsed = _v6471Mods.ancientJustUsed;
  const koInst = state.players[dIdx].active;
  // v2.992 PASSIVE_PREVENT_PRIZE（脫殼忍者 脆弱蛻殼）— 若攻擊方符合 predicate 則獎賞改 0
  let preventPrizeAll = false;
  // >>> v6672-blind-ko-main
  // ⭐v6.771 障眼法：張數照算，獎賞等昏厥時的效果處理完再判（holdBlindKoPrize → 動作出口 settleBlindKoPrizes）
  const _blindHeld = blindKoHolderEffective(newState, koInst, defenderCard, dIdx, pool);
  // <<< v6672-blind-ko-main
  if (!preventPrizeAll && defenderCard.abilities) {
    for (const ab of defenderCard.abilities) {
      if (!isAbilityHolderEffective(newState, koInst, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.655 暗夜羽擊/初始化/黏著束縛/監視塔壓制→脆弱蛻殼等防守特性失效
      const fnPP = PASSIVE_PREVENT_PRIZE.get(ab.name);
      if (fnPP && fnPP(attackerCard)) {
        preventPrizeAll = true;
        newState = addLog(newState,
          `「${ab.name}」啟動：${defenderCard.name} 因 ${attackerCard.name} 的招式昏厥，但對手無法獲得獎賞卡`, null);
        break;
      }
    }
  }
  // v3.0 波克基斯｜奇跡之吻 — 攻擊方場上有此卡 → 擲幣 1 次正面 +1 獎賞（不重複）。
  //   只在「對手戰鬥位被 KO」時觸發；本路徑為招式 KO 對手 active，符合卡面條件。
  let togekissBonus = 0;
  if (canTogekissMiracleKissTrigger(newState, aIdx, pool)) {
    const flipResultMK = flipCoinsWithLog(newState, 1, '波克基斯｜奇跡之吻', aIdx);
    newState = flipResultMK.state;
    if (flipResultMK.heads === 1) {
      togekissBonus = 1;
      // ⭐v6.471：脆弱蛻殼等「對手無法獲得獎賞卡」時，擲幣照舊（亂數序不變），敘述改寫成實際結果
      newState = addLog(newState, preventPrizeAll
        ? `「奇跡之吻」啟動：硬幣正面，但這次對手無法獲得獎賞卡 → 不增加獎賞卡`
        : `「奇跡之吻」啟動：硬幣正面 → 多獲得 1 張獎賞卡`, aIdx);
    } else {
      newState = addLog(newState, `「奇跡之吻」啟動：硬幣反面 → 不增加獎賞卡`, aIdx);
    }
  }
  // ⭐⭐⭐ v6.259：被 KO 者自身特性的獎賞修正（願增猿ex｜鬆口氣）—— 跟 effects.ts
  //   `koPrizesAdjusted` 呼叫**同一支**中央述詞，兩條管線從此不可能分岔。
  //   ※ 這裡是「招式傷害 KO 對手戰鬥位」分支 ⇒ koByAttackDamage = true。
  //   ※ koInst = state.players[dIdx].active（KO 前快照）；newState 此刻防守方還在場上。
  const _v6259Victim = koVictimAbilityPrizeAdjust(newState, koInst, defenderCard, dIdx, pool, true);
  // 獎賞卡下限 0（影藏等特性可將獎賞減到 0 張；實務上對手 KO 一隻 1 獎賞的惡寶可夢時效果才會觸發歸零）
  const basePrizes = prizesForKO(defenderCard);
  const prizes = preventPrizeAll ? 0
    : Math.max(0, basePrizes + _v6471ModSum + deferredBonus + _atkBonusSum + togekissBonus + _v6259Victim.adjust);
  // ⭐v6.471：每一個防守方側修正各印一行（來源＝真正的卡名），再印一行標出處的算式。
  //   攻擊方側加成（多餘花粉／白蕾雅／巴貝娜與荷蓮娜／奇跡之吻）原本就各自有 log；貪婪食客原本沒有 → 補上。
  if (!preventPrizeAll) {
    for (const m of _v6471Mods.mods) newState = addLog(newState, m.log, dIdx);
    for (const _line of _v6259Victim.logs) newState = addLog(newState, _line, dIdx);
    if (deferredBonus > 0) {
      newState = addLog(newState, `${defenderCard.name} 因「多餘花粉」遺留效果，+${deferredBonus} 張獎賞卡`, null);
    }
    for (const m of _atkBonus) newState = addLog(newState, m.log, aIdx);
    const _formula = koPrizeFormulaLog(basePrizes, [
      ..._v6471Mods.mods,
      { label: _v6259Victim.names.join('、'), delta: _v6259Victim.adjust },
      { label: '多餘花粉', delta: deferredBonus },
      ..._atkBonus,
      { label: '奇跡之吻', delta: togekissBonus },
    ], prizes);
    if (_formula) newState = addLog(newState, _formula, null);
  }
  defPlayers[dIdx] = defenderState;
  // v2.260 Bug #4：若古舊能量這次有 -1，per-player flag 設為 true（之後不再 -1）
  // ⭐v6.771（站長 2026-12-27 判定第 ⑦ 題，推翻 v6.473 的 2026-10-04 裁定）：脆弱蛻殼／障眼法讓獎賞變 0 張時，古舊能量仍算用掉（與 effects.koPrizesAdjusted 同一支寫入）。
  newState = { ...newState, players: defPlayers, turnPhase: 'end', ancientEnergyMinusOneUsed: newState.ancientEnergyMinusOneUsed ?? [false, false] };
  if (ancientEnergyJustUsed) newState = markAncientEnergyUsed(newState, dIdx, preventPrizeAll ? defenderCard.name : undefined);
  newState = _blindHeld ? holdBlindKoPrize(newState, dIdx, prizes, true, defenderCard.name) : addPendingPrize(newState, aIdx, prizes, pool);
  // v2.246 KO cause tracking — 招式 KO 對手戰鬥位
  newState = recordOppKO(newState, dIdx, defenderCard, 'attack');
  // v2.992 PASSIVE_KO_RETALIATION（沙鈴仙人掌 炸裂針）— KO 時對攻擊者放 N 個指示物
  // v4.56：補光之翼 check — attackerCard 是當前 attacker
  // ⭐ v6.196：改走中央述詞 — 超級皮可西ex 是 Stage1 進化 + ex 規則寶可夢，
  //   【傳說的熔岩洞】／【鐵荊棘ex｜初始化】在場時光之翼應被消除（原只比對特性名）。
  // ⭐v6.427：改問中央 isImmuneToOppAbilityEffect（光之翼＋化隱…；原本寫死只認光之翼）
  const _v456KoMagicalShine = isImmuneToOppAbilityEffect(newState, dIdx, _v6490AtkInst(newState), pool, true);
  if (defenderCard.abilities && !_v456KoMagicalShine) {
    for (const ab of defenderCard.abilities) {
      if (!isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.471 初始化/暗夜羽擊/監視塔等消除 holder 特性
      const ret = PASSIVE_KO_RETALIATION.get(ab.name);
      if (!ret) continue;
      // ⭐v6.490：昏厥改在招式效果之後才結算 ⇒ 使用招式的寶可夢可能已被自己的招式效果換到備戰區
      //   （急速折返類）。卡面對象是「使用招式的寶可夢」⇒ 依 iid 找，不再假設它還在戰鬥場。
      const _v6490Atk = attackerOnField(newState, aIdx, _attackerIidSnapshot);
      if (_v6490Atk) {
        const dmg = ret.counters * 10;
        const _hit = { ..._v6490Atk.inst, damage: _v6490Atk.inst.damage + dmg };
        const refPlayers = [...newState.players] as [PlayerState, PlayerState];
        refPlayers[aIdx] = _v6490Atk.where === 'active'
          ? { ...refPlayers[aIdx], active: _hit }
          : { ...refPlayers[aIdx], bench: refPlayers[aIdx].bench.map(b => (b.iid === _hit.iid ? _hit : b)) };
        const attName2 = pool.get(_hit.cardId)?.name ?? '?';
        newState = addLog({ ...newState, players: refPlayers },
          `「${ab.name}」啟動：${attName2} 身上放置 ${ret.counters} 個傷害指示物（+${dmg}）`, dIdx);
      }
    }
  } else if (_v456KoMagicalShine && baseDamage > 0) {
    // ⭐v6.427：擋下時留一行（被擊倒反擊＋受傷反擊＋卡名型＋field-wide 一起列；名字與文字都走中央 helper）
    const _msgKo = blockedRetaliationLog(newState, dIdx, _v6490AtkInst(newState), pool,
      blockedRetaliationNames(state, dIdx, koInst, defenderCard, pool, 'all'));
    if (_msgKo) newState = addLog(newState, _msgKo, aIdx);
  }
  // v2.992 PASSIVE_ON_KO（桃歹郎 最後鎖鏈 / 願增猿ex 鬆口氣 / v4.893 密勒頓 光子纜線）
  // v4.893：傳 koInst (KO 前的 instance 快照) 給 fn — 部分特性需要讀取 KO 前
  //         的能量列表（如 光子纜線移基本能量到備戰）。
  //         koInst 在本作用域內已於 line 4468 (const koInst = state.players[dIdx].active) 取得。
  if (defenderCard.abilities) {
    for (const ab of defenderCard.abilities) {
      if (!isAbilityHolderEffective(newState, koInst, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.655 同上：被KO觸發特性(鬆口氣/最後鎖鏈等)被壓制時失效
      const fnKO = PASSIVE_ON_KO.get(ab.name);
      if (fnKO) newState = fnKO(newState, dIdx, aIdx, pool, defenderCard, koInst ?? undefined);
    }
  }
  // >>> v6355-ko-after-prize-enqueue
  // ⭐⭐⭐ v6.355：主 ATTACK 管線**不走** fireDefenderOnKO，所以「獎賞結算完才輪到的
  //   on-KO 特性」（耿鬼ex｜死亡宣告）要在這裡入列。gate 與 effects.fireDefenderOnKO ④
  //   共用同一支 firePassiveOnKoAfterPrize ⇒ 兩條管線的判準只有一份。
  //   本分支＝「招式**傷害** KO 對手**戰鬥位**」⇒ isActive=true、koByAttackDamage=true。
  //   實際觸發在 sanityKOSweep 的唯一 drain 點（必然在上方 addPendingPrize 之後）。
  if (koInst) {
    newState = firePassiveOnKoAfterPrize(newState, dIdx, aIdx, pool, koInst, true, true, _attackerIidSnapshot);   // ⭐v6.490 依 iid 認使用招式的寶可夢
  }
  // <<< v6355-ko-after-prize-enqueue
  // ⭐v6.471：多餘花粉／白蕾雅／巴貝娜與荷蓮娜 的「+N 張」log 搬到上方 !preventPrizeAll 區塊、算式之前
  //   （原本在這裡無條件印 ⇒ 脆弱蛻殼歸 0 時仍寫「+2 張獎賞卡」、接著又寫「無法取得任何獎賞卡」，敘述與實際不符；
  //    且算式先出現「+1（白蕾雅）」、來源說明在後）。
  if (_blindHeld) {
    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！${koPrizeLogText(prizes, true)}。`, null);
  } else if (prizes > 0) {
    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！${attacker.name} 取得 ${prizes} 張獎賞卡。`, null);
  } else {
    newState = addLog(newState, `${cardLink(koInst?.iid, defenderCard.name)} 昏厥！但 ${attacker.name} 無法取得任何獎賞卡。`, null);
  }

  // 道具：被 KO 時觸發（希望護身符 / 沉重接力棒）— 阻礙之塔時失效
  // v3.20 多重轉接：iterate 所有道具
  // v5.067：傳 updatedActive (koInst) 第 5 參數讓 callback 直接讀 KO 寶可夢的
  //   energyAttached snapshot，不依賴 discard 順序。
  if (!toolsJammed) {
    for (const c of onKOToolNames) {
      const fn = TOOL_ON_KO.get(c.name);
      if (!fn) continue;
      // ⭐v6.490：延後結算（非 legacy）時，「受到傷害時」的鏡射道具已在傷害當下由 TOOL_ON_DAMAGED 觸發過
      if (!legacy && TOOL_ON_KO_MIRRORED_FROM_DAMAGED.has(c.name)) continue;
      // v6.215：官方序名單內的道具延後到 ATTACK_POST 之後才跑（KO 分支同樣要處理）。
      if (_deferredToolFires && TOOL_FIRE_AFTER_ATTACK_EFFECT.has(c.name)) {
        _deferredToolFires.push({ name: c.name,
          run: (s) => fn(s, dIdx, aIdx, pool, updatedActive, _attackerIidSnapshot) });
        continue;
      }
      newState = fn(newState, dIdx, aIdx, pool, updatedActive, _attackerIidSnapshot);
    }
  }

  return newState;
}

// >>> v6533-settle-on-damaged
type PendingOnDamagedRec = NonNullable<GameState['_pendingOnDamaged']>[number];

/** 依 iid 在某一方場上找寶可夢：'active'、備戰位置（數字）、或 null（不在場上：回手牌／牌庫）。 */
function locateFieldIid(p: PlayerState, iid: string | null | undefined): 'active' | number | null {
  if (!iid) return null;
  if (p.active?.iid === iid) return 'active';
  const k = p.bench.findIndex(b => b.iid === iid);
  return k >= 0 ? k : null;
}

/**
 * 結算視角：把 iid 那一隻暫時放到該方戰鬥位（原本的戰鬥寶可夢暫放到它的備戰位置），fn 跑完再原樣換回。
 *   ⭐ 既有的受傷觸發函式（PASSIVE_RETALIATION／TOOL_ON_DAMAGED／扣殺能量…）都寫死「攻擊方＝players[aIdx].active」
 *     「持有者＝players[dIdx].active」；招式效果可能已把攻擊方換到備戰（控制輪：官方照放）、把持有者換到備戰（推倒：官方照樣觸發），
 *     不逐一改寫各卡函式（判準只留一份），由本視角統一處理。
 *   iid 不在場上（攻擊方被放回手牌／牌庫）⇒ 視角裡該方戰鬥位為空 ⇒ 對攻擊方的效果自然不發生（官方：彎曲／夾尾巴逃跑）。
 */
function swapIntoActiveView(p: PlayerState, iid: string | null): { view: PlayerState; undo: (q: PlayerState) => PlayerState } {
  const loc = locateFieldIid(p, iid);
  if (loc === 'active') return { view: p, undo: (q) => q };
  const orig = p.active;
  if (loc === null) {
    return { view: { ...p, active: null }, undo: (q) => ({ ...q, active: orig }) };
  }
  const k = loc;
  const target = p.bench[k];
  if (orig) {
    const bench = p.bench.slice(); bench[k] = orig;
    return { view: { ...p, active: target, bench },
      undo: (q) => { const b2 = q.bench.slice(); const back = b2[k]; b2[k] = q.active as CardInstance; return { ...q, active: back, bench: b2 }; } };
  }
  const bench = p.bench.filter((_, i) => i !== k);
  return { view: { ...p, active: target, bench },
    undo: (q) => { const b2 = q.bench.slice(); if (q.active) b2.splice(k, 0, q.active); return { ...q, active: null, bench: b2 }; } };
}

/** 一筆受傷紀錄的所有觸發（視角內：持有者＝dIdx 戰鬥位、攻擊方＝aIdx 戰鬥位或空）。順序與 effects.fireDefenderOnDamaged 相同。 */
// ⭐v6.533（審查 P3-3）：讓攻擊方陷入特殊狀態的受傷觸發。攻擊方已被自己的招式換到備戰 ⇒ 特殊狀態只存在於戰鬥寶可夢 ⇒ 直接說明不發生（不先印「陷入」再撤回）
const STATUS_ON_DAMAGED_SOURCES: ReadonlySet<string> = new Set(['毒刺', '灼熱之軀', '火箭隊的催眠裝置']);
// >>> v6771-on-damaged-steps
interface OnDamagedStep { id: string; name: string; kind: string; run: (v: GameState) => GameState }
/**
 * ⭐v6.771 一筆受傷紀錄要跑的觸發，拆成一步一步（原 fireOnDamagedInView 的 ①～⑧，內容與預設順序不變），
 *   好讓持有者可以指定先後（站長 2026-12-27 判定第 15 題；進階手冊 E-03：數張卡同時生效時由受到攻擊的寶可夢持有人決定順序）。
 *   每一步執行時都重讀盤面（持有者現在的卡、道具／能量還在不在、特性有沒有效）。
 */
function onDamagedSteps(v0: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench: boolean): OnDamagedStep[] {
  const { aIdx, dIdx, baseDamage } = rec;
  const holder0 = v0.players[dIdx].active;
  const card0 = holder0 ? pool.get(holder0.cardId) : undefined;
  if (!holder0 || !card0) return [];
  // 讓攻擊方陷入特殊狀態的觸發：攻擊方在備戰 ⇒ 不會發生，回傳寫好說明的盤面；null ⇒ 照常處理
  const statusSkipped = (v: GameState, name: string): GameState | null => {
    if (!attackerOnBench || !STATUS_ON_DAMAGED_SOURCES.has(name)) return null;
    // ⭐v6.534（v6.533 審查 P3-8）：火箭隊的催眠裝置只在持有者是「火箭隊的」寶可夢時才會發動（同 tools.ts 的判準）⇒ 不是的話不寫說明
    const h = v.players[dIdx].active;
    const silent = name === '火箭隊的催眠裝置' && !(h && isRocketTeamPokemonCard(pool.get(h.cardId)));   // 判準與 tools.ts 同一份
    return silent ? v : addLog(v, `${name}：使出招式的寶可夢在備戰區，不會陷入特殊狀態`, dIdx);
  };
  const shine = (v: GameState) => isImmuneToOppAbilityEffect(v, dIdx, v.players[aIdx].active, pool, true);
  const now = (v: GameState): { h: CardInstance; c: Card } | null => {
    const h = v.players[dIdx].active; const c = h ? pool.get(h.cardId) : undefined;
    return h && c ? { h, c } : null;
  };
  const abilityOn = (v: GameState, name: string) => {
    const n = now(v);
    return !!n?.c.abilities?.some(x => x.name === name) && isAbilityHolderEffective(v, n.h, n.c, dIdx, name, holderLoc, pool);
  };
  const out: OnDamagedStep[] = [];
  // ① 道具（「在戰鬥場受到傷害時」：受傷當下在戰鬥場已由紀錄保證）——結算時還附著才算（扣殺能量 Q&A 同理）
  for (const t of getAllAttachedTools(holder0)) {
    const tool = pool.get(t.cardId);
    const fn = tool ? TOOL_ON_DAMAGED.get(tool.name) : undefined;
    if (!fn || !tool) continue;
    out.push({ id: `tool:${t.iid}`, name: tool.name, kind: '寶可夢道具', run: v => {
      if (isToolsJammed(v, pool) || !getAllAttachedTools(v.players[dIdx].active).some(x => x.iid === t.iid)) return v;
      return statusSkipped(v, tool.name) ?? fn(v, dIdx, aIdx, baseDamage, pool, rec.attackerIid ?? undefined);
    } });
  }
  // ② 特殊能量（扣殺能量）：官方 Q&A 戲法舞步／戲法斗篷 ⇒ 招式效果移走了就不放
  for (const e of holder0.energyAttached) {
    const ec = pool.get(e.cardId);
    const fn = ec ? SPECIAL_ENERGY_ON_DAMAGED.get(ec.name) : undefined;
    if (fn && ec) out.push({ id: `energy:${e.iid}`, name: ec.name, kind: '特殊能量', run: v =>
      (v.players[dIdx].active?.energyAttached.some(x => x.iid === e.iid) ? fn(v, dIdx, aIdx, baseDamage, pool) : v) });
  }
  // ③ 受傷反擊特性（讀**現在的卡**：退化光線退化後的卡沒有該特性 ⇒ 不生效）
  for (const ab of card0.abilities ?? []) {
    const retal = PASSIVE_RETALIATION.get(ab.name);
    if (retal) out.push({ id: `ability:${ab.name}`, name: ab.name, kind: '特性', run: v =>
      (shine(v) || !abilityOn(v, ab.name) ? v : statusSkipped(v, ab.name) ?? retal(v, dIdx, pool, v.players[dIdx].active)) });
  }
  out.push({ id: 'blocked-log', name: '', kind: '', run: v => {
    const n = now(v);
    if (!n || !shine(v)) return v;
    const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,
      // >>> v6703-retaliation-at-hit
      blockedRetaliationNames(v, dIdx, n.h, n.c, pool, 'damaged', rec.fieldWideQualifiedAtHit));
      // <<< v6703-retaliation-at-hit
    return msg ? addLog(v, msg, aIdx) : v;
  } });
  // ④ 警備濁霧（只作用在持有者自己這一側 ⇒ 攻擊方豁免不擋）
  for (const ab of card0.abilities ?? []) {
    const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);
    if (fnOD) out.push({ id: `ability:${ab.name}`, name: ab.name, kind: '特性', run: v => (abilityOn(v, ab.name) ? fnOD(v, dIdx, aIdx, pool, now(v)!.c) : v) });
  }
  // ⑤ 卡面內建受傷反擊（陳舊的頭蓋化石）
  out.push({ id: 'inherent', name: '', kind: '', run: v => { const n = now(v); return n ? applyInherentRetaliation(v, dIdx, n.c, pool, n.h) : v; } });
  // ⑥ field-wide（怨恨旋渦／群聚反擊）：宣告當時的持有者快照由紀錄帶著
  out.push({ id: 'field-wide', name: '', kind: '', run: v => {
    if (shine(v) || !v.players[dIdx].active) return v;
    const prev = v._attackTimeFieldWideRetal;
    // >>> v6703-deferred-retaliation-at-hit
    v = fireFieldWideRetaliation({ ...v, _attackTimeFieldWideRetal: rec.fieldWide }, dIdx, pool, v.players[dIdx].active, rec.fieldWideQualifiedAtHit);
    // <<< v6703-deferred-retaliation-at-hit
    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; return c; }
    return { ...v, _attackTimeFieldWideRetal: prev };
  } });
  // ⑦ 招式旗標型（還擊斧／等待角擊／殼捲風旋轉／強大猛擊 'mirror'）
  out.push({ id: 'attack-flag', name: '', kind: '', run: v => {
    const flag = v.players[dIdx].active?.retaliateCountersOnNextHit;
    const n = flag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof flag === 'number' ? flag : 0);
    if (n <= 0) return v;
    const rp = [...v.players] as [PlayerState, PlayerState];
    if (rp[aIdx].active) rp[aIdx] = { ...rp[aIdx], active: { ...rp[aIdx].active!, damage: rp[aIdx].active!.damage + n * 10 } };
    const na = { ...rp[dIdx].active! }; delete na.retaliateCountersOnNextHit;
    rp[dIdx] = { ...rp[dIdx], active: na };
    return addLog({ ...v, players: rp }, `反擊：對攻擊方放 ${n} 個傷害指示物（${n * 10} 點傷害）`, dIdx);
  } });
  // ⑧ 龐克頭盔（唯一判準 punkHelmetReflectDamageFor）
  out.push({ id: 'punk-helmet', name: '', kind: '', run: v => {
    const amt = punkHelmetReflectDamageFor(v, dIdx, v.players[dIdx].active, pool, { toolsJammed: isToolsJammed(v, pool), damageDealt: baseDamage });
    const atk = v.players[aIdx].active;
    if (!(amt > 0 && atk)) return v;
    const rp = [...v.players] as [PlayerState, PlayerState];
    rp[aIdx] = { ...rp[aIdx], active: { ...atk, damage: atk.damage + amt } };
    return addLog({ ...v, players: rp }, `🔧 龐克頭盔：${pool.get(atk.cardId)?.name ?? '?'} 受到 ${amt} 傷害反擊！`, null);
  } });
  return out;
}
/** 一筆受傷紀錄的觸發（視角內：持有者＝dIdx 戰鬥位、攻擊方＝aIdx 戰鬥位或空）。only＝只跑持有者指定先處理的那一步。 */
function fireOnDamagedInView(v: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench = false, only?: string): GameState {
  // ⭐v6.534：在備戰受到傷害（狙擊）⇒ 只有不限戰鬥場的受傷反擊（ANYWHERE_RETALIATION：快掃拳返）
  const benchOnly = (st: OnDamagedStep) => st.id.startsWith('ability:') && ANYWHERE_RETALIATION.has(st.name);
  for (const st of onDamagedSteps(v, rec, holderLoc, pool, attackerOnBench)) {
    if (rec.done?.includes(st.id) || (only !== undefined && st.id !== only) || (rec.benchHit && !benchOnly(st))) continue;
    v = st.run(v);
  }
  return v;
}
/**
 * ⭐⭐v6.771 哪些觸發「先後會改變結果」（回傳要讓持有者選順序的那幾步；少於 2 步＝不必問）。
 *   依 effects.ON_DAMAGED_TOUCH 的分類，只看此刻真的會發生的步驟（試跑一次，盤面有變或開了視窗才算）：
 *   ・動攻擊方能量的步驟比攻擊方身上的能量還多（甲殼刺＋手持循環扇、只剩 1 個能量）
 *   ・自己抽牌＋自己從牌庫找卡（幸運頭盔／逆境保險＋警備濁霧）
 *   ・拿走某個能量會讓特殊狀態或特性效果變成有效／無效（泡沫【水】能量、祭典會場…）
 *   ・兩個特殊狀態互相蓋掉
 *   放傷害指示物的步驟不影響別的步驟（昏厥要等全部處理完才判）⇒ 不問。
 */
function onDamagedConflict(v0: GameState, rec: PendingOnDamagedRec, holderLoc: 'active' | 'bench', pool: Map<string, Card>, attackerOnBench: boolean): OnDamagedStep[] {
  if (rec.benchHit) return [];
  const { aIdx } = rec;
  const v: GameState = { ...v0, pendingSelection: undefined, pendingChainQueue: undefined };
  const steps = onDamagedSteps(v, rec, holderLoc, pool, attackerOnBench)
    .filter(x => !rec.done?.includes(x.id) && x.name !== '' && ON_DAMAGED_TOUCH[x.name] !== 'counters');
  if (steps.length < 2) return [];
  const touch = (x: OnDamagedStep) => ON_DAMAGED_TOUCH[x.name];
  const live = (x: OnDamagedStep, on: GameState = v) => { const r = x.run(on); return !!r.pendingSelection || r.players !== on.players; };
  const atk = v.players[aIdx].active;
  const statusKey = (st: GameState) => { const a = st.players[aIdx].active; return [a?.status, a?.secondaryStatus, a?.tertiaryStatus].map(x => x ?? '').sort().join('|'); };
  const energy = steps.filter(x => touch(x) === 'attackerEnergy' && live(x));
  const draw = steps.filter(x => touch(x) === 'ownDraw' && live(x));
  const search = steps.filter(x => touch(x) === 'ownDeckSearch' && live(x));
  const status = steps.filter(x => touch(x) === 'attackerStatus');
  const hit = new Set<OnDamagedStep>();
  if (atk && energy.length > atk.energyAttached.length) energy.forEach(x => hit.add(x));
  if (draw.length && search.length) [...draw, ...search].forEach(x => hit.add(x));
  if (atk && energy.length) for (const e of atk.energyAttached) {
    const ps = [...v.players] as [PlayerState, PlayerState];
    ps[aIdx] = { ...ps[aIdx], active: { ...atk, energyAttached: atk.energyAttached.filter(x => x.iid !== e.iid) } };
    const less: GameState = { ...v, players: ps };
    for (const x of steps) {
      const changes = touch(x) === 'attackerStatus' ? statusKey(x.run(v)) !== statusKey(x.run(less))
        : touch(x) !== 'attackerEnergy' && live(x) !== live(x, less);
      if (changes) { hit.add(x); energy.forEach(y => hit.add(y)); }
    }
  }
  for (const x of status) for (const y of status) if (x !== y && statusKey(y.run(x.run(v))) !== statusKey(x.run(y.run(v)))) { hit.add(x); hit.add(y); }
  return steps.filter(x => hit.has(x));
}
/** 盤面上這一筆受傷紀錄需不需要問順序。 */
export function onDamagedOrderMatters(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>): boolean {
  return onDamagedInFieldView(s, rec, (v, loc, onBench) => onDamagedConflict(v, rec, loc, pool, onBench).length >= 2);
}
/** 昏厥前一定要先把受傷時效果處理完（engine 主管線與 effects 狙擊路徑都用它決定要不要延後結算）：
 *  ・要問順序；或 ・備戰空、而受傷時會從牌庫放寶可夢（警備濁霧）⇒ 補得上位就不算輸。
 *  groupHit＝備戰也會一起受傷（群體傷害）⇒ 現在有備戰也可能同時倒光；lethal＝false 代表這一下打不倒，不必為補位延後。
 *  依據：進階手冊 A-01「使出招式的順序」步驟 6「受到傷害時才生效的效果」先於步驟 7「昏厥的確認」。 */
export function onDamagedBeforeKo(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>, opts: { groupHit?: boolean; lethal?: boolean } = {}): boolean {
  if (onDamagedOrderMatters(s, rec, pool)) return true;
  if (rec.benchHit || opts.lethal === false || (!opts.groupHit && s.players[rec.dIdx].bench.length > 0)) return false;
  return onDamagedInFieldView(s, rec, (v0, loc, onBench) => {
    const v: GameState = { ...v0, pendingSelection: undefined, pendingChainQueue: undefined };
    return onDamagedSteps(v, rec, loc, pool, onBench).some(x => ON_DAMAGED_TOUCH[x.name] === 'ownDeckSearch' && !!x.run(v).pendingSelection);
  });
}
function onDamagedInFieldView(s: GameState, rec: PendingOnDamagedRec, ask: (v: GameState, loc: 'active' | 'bench', attackerOnBench: boolean) => boolean): boolean {
  const hLoc = locateFieldIid(s.players[rec.dIdx], rec.holderIid);
  if (hLoc === null) return false;
  const aLoc = locateFieldIid(s.players[rec.aIdx], rec.attackerIid);
  const vp = [...s.players] as [PlayerState, PlayerState];
  vp[rec.dIdx] = swapIntoActiveView(s.players[rec.dIdx], rec.holderIid).view;
  vp[rec.aIdx] = swapIntoActiveView(s.players[rec.aIdx], rec.attackerIid).view;
  return ask({ ...s, players: vp }, hLoc === 'active' ? 'active' : 'bench', aLoc !== null && aLoc !== 'active');
}
const ON_DAMAGED_ORDER = 'v6771-on-damaged-order';
RESOLVERS.set(ON_DAMAGED_ORDER, (state, idx, iids, params) => {
  const q = [...(state._pendingOnDamaged ?? [])];
  const k = q.findIndex(r => r.dIdx === idx && r.holderIid === params?.holderIid);
  if (k < 0) return state;
  q[k] = { ...q[k], pick: iids[0] };
  const text = ((params?.options ?? []) as { id: string; text: string }[]).find(o => o.id === iids[0])?.text ?? '';
  return { ...addLog(state, `持有者選擇${text}`, idx), _pendingOnDamaged: q };
});
// <<< v6771-on-damaged-steps

// >>> v6547-pop-pending-chain
/**
 * ⭐v6.547 把排隊中的選擇視窗浮上檯面的**唯一一份**（RESOLVE_SELECTION 末端與 settleOneOnDamaged 視角後重算共用，Rule 38）。
 *   ⭐ v6.215：排隊中的 picker，其 params（候選清單）是**排隊當下**算好的。
 *   官方序把「受到傷害時」的道具排到招式效果之後，於是招式自己的 resolver 有機會
 *   在道具的 picker 浮上檯面之前動到同一批資源（例：土地雲｜螺旋關節把能量放回手牌
 *   × 手持循環扇）⇒ 取出時先重算一次。回傳 sel=null 代表已無對象 ⇒ 丟掉換下一筆。
 *   ⚠ 沒登記 refresher 的 effectKey 直接浮上，行為完全不變。
 *   ⚠ v6.419：終局之後不浮（佇列刻意保留給 v6419-settle-queued-prizes 結清）⇒ 這裡自帶 phase 閘。
 */
function popPendingChain(state: GameState, pool: Map<string, Card>): GameState {
  if (state.phase !== 'playing' || state.pendingSelection || !state.pendingChainQueue || state.pendingChainQueue.length === 0) return state;
  let newState = state;
  let _q = state.pendingChainQueue;
  let _picked: PendingSelection | null = null;
  while (_q.length > 0) {
    const [cand, ...rest] = _q;
    _q = rest;
    const _refresh = PENDING_REFRESH_ON_POP.get(cand.effectKey);
    if (!_refresh) { _picked = cand; break; }
    const _r = _refresh(newState, cand, pool);
    newState = _r.state;
    if (_r.sel) { _picked = _r.sel; break; }
  }
  return {
    ...newState,
    // ⚠ 全站 pendingSelection 的「清除」寫法是 undefined（序列化時 null 會被上傳、undefined 不會）
    pendingSelection: _picked ?? undefined,
    pendingChainQueue: _q.length > 0 ? _q : undefined,
  };
}
// <<< v6547-pop-pending-chain
/** again＝這一筆還沒跑完（等持有者選順序，或只跑了指定的那一步）；呼叫端放回佇列最前面。canAsk＝false 時照預設順序一次跑完。 */
function settleOneOnDamaged(s: GameState, rec: PendingOnDamagedRec, pool: Map<string, Card>, canAsk: boolean): { state: GameState; again?: PendingOnDamagedRec } {
  const { aIdx, dIdx } = rec;
  const hLoc = locateFieldIid(s.players[dIdx], rec.holderIid);
  if (hLoc === null) return { state: s };   // 持有者已不在場上（被招式效果放回手牌／牌庫）⇒ 不觸發（類推：攻擊方離場同型判例）
  const aLoc = locateFieldIid(s.players[aIdx], rec.attackerIid);
  // >>> v6771-on-damaged-order
  let only: string | undefined;
  if (canAsk && s.phase === 'playing') {
    if (rec.pick !== undefined) only = rec.pick;
    else if (onDamagedOrderMatters(s, rec, pool)) {
      if (s.pendingSelection) return { state: s, again: rec };   // 前一筆開的視窗先解完，再看還要不要問
      const vp0 = [...s.players] as [PlayerState, PlayerState];
      vp0[dIdx] = swapIntoActiveView(s.players[dIdx], rec.holderIid).view; vp0[aIdx] = swapIntoActiveView(s.players[aIdx], rec.attackerIid).view;
      const steps = onDamagedConflict({ ...s, players: vp0 }, rec, hLoc === 'active' ? 'active' : 'bench', pool, aLoc !== null && aLoc !== 'active');
      const name = pool.get(vp0[dIdx].active!.cardId)?.name ?? '?';
      return { again: rec, state: withPending(s, {
        type: 'modal-choice', actorIdx: dIdx, sourcePlayerIdx: dIdx, minCount: 1, maxCount: 1,
        effectKey: ON_DAMAGED_ORDER,
        params: { label: `${name}受到招式的傷害：先處理哪一項？`, holderIid: rec.holderIid,
          options: steps.map(x => ({ id: x.id, text: `先處理${x.kind}「${x.name}」` })) },
      }) };
    }
  }
  // <<< v6771-on-damaged-order
  if (aLoc === null && only === undefined) {
    // 官方：攻擊方被招式效果放回手牌／牌庫（彎曲、挖逃閃光、夾尾巴逃跑）⇒ 對牠的反擊不會發生；寫一行說明（不留懸空狀態）
    const h = hLoc === 'active' ? s.players[dIdx].active! : s.players[dIdx].bench[hLoc];
    const hc = pool.get(h.cardId);
    const hasRetal = getAllAttachedTools(h).some(t => TOOL_ON_DAMAGED.has(pool.get(t.cardId)?.name ?? ''))
      || h.energyAttached.some(e => SPECIAL_ENERGY_ON_DAMAGED.has(pool.get(e.cardId)?.name ?? ''))
      || (hc?.abilities ?? []).some(a => PASSIVE_RETALIATION.has(a.name) && isAbilityHolderEffective(s, h, hc!, dIdx, a.name, hLoc === 'active' ? 'active' : 'bench', pool))
      || !!h.retaliateCountersOnNextHit;
    if (hasRetal) s = addLog(s, `使用招式的寶可夢已不在場上 ⇒ ${hc?.name ?? '?'} 對牠的受傷反擊不會發生`, dIdx);
  }
  const atkBefore = aLoc === null ? null
    : (aLoc === 'active' ? s.players[aIdx].active! : s.players[aIdx].bench[aLoc]);
  const hv = swapIntoActiveView(s.players[dIdx], rec.holderIid);
  const av = swapIntoActiveView(s.players[aIdx], rec.attackerIid);
  const vp = [...s.players] as [PlayerState, PlayerState];
  vp[dIdx] = hv.view; vp[aIdx] = av.view;
  let v = fireOnDamagedInView({ ...s, players: vp }, rec, hLoc === 'active' ? 'active' : 'bench', pool, aLoc !== null && aLoc !== 'active', only);
  const bp = [...v.players] as [PlayerState, PlayerState];
  bp[dIdx] = hv.undo(bp[dIdx]); bp[aIdx] = av.undo(bp[aIdx]);
  v = { ...v, players: bp };
  // >>> v6547-view-picker-refresh
  // ⭐v6.547（第 12 項實作時抓到）：受傷觸發在「把攻擊方換回戰鬥位」的視角裡結算，視角裡開出的選擇視窗（手持循環扇 step1）
  //   是照視角盤面算的；還原成真實盤面後要再用同一個「佇列取出時重算」(PENDING_REFRESH_ON_POP) 驗一次 ⇒ 已無對象就不開。
  //   （例：瞬間移動攻擊把自己換到備戰、備戰只剩它 ⇒ 手持循環扇在視角裡看到的備戰其實是戰鬥寶可夢。）
  if (v.pendingSelection && v.pendingSelection !== s.pendingSelection) {
    const _rf = PENDING_REFRESH_ON_POP.get(v.pendingSelection.effectKey);
    if (_rf) {
      const _r = _rf(v, v.pendingSelection, pool);
      v = { ..._r.state, pendingSelection: _r.sel ?? undefined };
      // 取消後若後面還有排隊的選擇視窗 ⇒ 照佇列規則接著浮上來（中央 popPendingChain，含終局不浮的 v6.419 閘）
      v = popPendingChain(v, pool);
    }
  }
  // <<< v6547-view-picker-refresh
  // ⭐v6.771 先處理的只會是動能量／特殊狀態／牌庫的步驟；放指示物的步驟都在最後一輪 ⇒ 攻擊方昏厥也只在最後一輪判
  const again: PendingOnDamagedRec | undefined = only === undefined ? undefined : { ...rec, done: [...(rec.done ?? []), only] };
  if (again) delete again.pick;
  if (!atkBefore) return { state: v, again };
  // 攻擊方在備戰區：特殊狀態只存在於戰鬥寶可夢（規則）⇒ 視角內被加上的狀態撤回
  if (aLoc !== 'active') {
    const k = v.players[aIdx].bench.findIndex(b => b.iid === atkBefore.iid);
    if (k >= 0) {
      const b = v.players[aIdx].bench[k];
      if (b.status !== atkBefore.status || b.secondaryStatus !== atkBefore.secondaryStatus || b.tertiaryStatus !== atkBefore.tertiaryStatus) {
        const bench = v.players[aIdx].bench.slice();
        bench[k] = { ...b, status: atkBefore.status, secondaryStatus: atkBefore.secondaryStatus, tertiaryStatus: atkBefore.tertiaryStatus };
        const rp = [...v.players] as [PlayerState, PlayerState]; rp[aIdx] = { ...rp[aIdx], bench };
        v = addLog({ ...v, players: rp }, `${pool.get(b.cardId)?.name ?? '?'} 在備戰區，不會陷入特殊狀態`, null);
      }
    }
  }
  if (again) return { state: v, again };
  // 攻擊方被反擊打昏 ⇒ 中央 koAttackerAfterRetaliation（戰鬥位）／koTargetAfterAttackDamage（備戰區）
  if (v.phase !== 'playing') return { state: v };
  if (v.players[aIdx].active?.iid === atkBefore.iid) {
    return { state: koAttackerAfterRetaliation(v, aIdx, atkBefore.damage, pool) };
  }
  const nb = v.players[aIdx].bench.find(b => b.iid === atkBefore.iid);
  if (nb && nb.damage > atkBefore.damage) {
    const hp = getEffectiveHP(nb, pool, v);
    if (hp > 0 && nb.damage >= hp) v = koTargetAfterAttackDamage(v, dIdx, nb, pool, { kind: 'ability-effect', label: '反彈傷害', onDamagedFired: false });
  }
  return { state: v };
}

/**
 * ⭐⭐⭐v6.533「受到招式傷害時」效果的唯一結算出口（見 types.ts `_pendingOnDamaged`）。
 *   呼叫點與 drainPendingAttackKo 相同（且在它之前）：ATTACK 末端、RESOLVE_SELECTION 鏈結束、applyActionImpl 尾段保險。
 *   還有選擇視窗開著 ⇒ 不動。先清佇列再逐筆結算（結算中開的選擇視窗照常排隊）。
 *   ⭐v6.771：要持有者選順序的那一筆 ⇒ 放回佇列最前面、停在這裡，視窗解完再從這裡接著跑（canAsk＝false：AI 估算用，照預設順序不問）。
 */
export function settlePendingOnDamaged(state: GameState, pool: Map<string, Card>, canAsk = true): GameState {
  if (!state._pendingOnDamaged || state._pendingOnDamaged.length === 0 || state.pendingSelection) return state;
  const q = [...state._pendingOnDamaged];
  let s: GameState = { ...state };
  delete s._pendingOnDamaged;
  while (q.length > 0) {
    const r = settleOneOnDamaged(s, q.shift()!, pool, canAsk);
    s = r.state;
    if (!r.again) continue;
    q.unshift(r.again);
    if (s.pendingSelection) { s = { ...s, _pendingOnDamaged: [...q, ...(s._pendingOnDamaged ?? [])] }; break; }
  }
  // ⭐v6.533（審查 P2-1）：反擊把攻擊方打昏而寫了終局，但防守方這一下招式的昏厥還沒結算（_pendingAttackKo）
  //   ⇒ 暫時收回 'playing'，讓接著的 drainPendingAttackKo 完整結算（古舊能量等獎賞修正、on-KO 效果），終局交 v6.361 中央重判
  //   （與 v6421-koend-run-post 同型）。
  if (s.phase === 'game-over' && state.phase !== 'game-over' && s._pendingAttackKo) s = liftEndgameForOnKoV6361(s);
  return s;
}
/**
 * ⭐v6.535：只結算某一隻持有者的受傷紀錄（中央 KO koTargetAfterAttackDamage 在牠離場前呼叫；不看選擇視窗——昏厥當下就要觸發）。
 */
export function settlePendingOnDamagedFor(state: GameState, holderIid: string, pool: Map<string, Card>): GameState {
  const q = state._pendingOnDamaged;
  if (!q || q.length === 0) return state;
  const mine = q.filter(r => r.holderIid === holderIid);
  if (mine.length === 0) return state;
  const rest = q.filter(r => r.holderIid !== holderIid);
  let s: GameState = { ...state, _pendingOnDamaged: rest };
  if (rest.length === 0) delete s._pendingOnDamaged;
  for (const rec of mine) s = settleOneOnDamaged(s, rec, pool, false).state;
  return s;
}
// <<< v6533-settle-on-damaged

/**
 * ⭐⭐⭐v6.490 延後的招式昏厥：招式效果（含選擇視窗鏈）全部結束時結算。**全站唯一**消費 _pendingAttackKo 的地方。
 *   呼叫點：ATTACK 管線末端（效果同步結束）、RESOLVE_SELECTION 末端（選擇視窗鏈解完）、
 *   applyActionImpl 尾段（保險：任何 action 結束且沒有待選視窗時都不殘留）。
 *   還有選擇視窗開著 ⇒ 不動（等下一次）。
 */
// >>> v6549-drain-effect-ko
/**
 * ⭐v6.549 招式進行中被效果（侵蝕詛咒）放到 HP 0 的寶可夢：招式效果全部結束時才判昏厥（官方 PTCG_RULES L2198）。
 *   **全站唯一**消費 _pendingEffectKo 的地方；三個呼叫點都緊接在 drainPendingAttackKo 之後
 *   （先結算招式本身的昏厥，再結算這一類，對應「先處理漸強波的傷害，再處理櫻花魚的昏厥」）。
 *   重判：那一隻已離場（放回手牌等）⇒ 不昏厥；HP 已回復到大於 0（嫩葉之恩／吃飽先的回血）⇒ 不昏厥；仍為 0 ⇒ 走中央 koTargetAfterAttackDamage。
 */
export function drainPendingEffectKo(state: GameState, pool: Map<string, Card>, underEndgamePicker = false): GameState {
  const q = state._pendingEffectKo;
  // underEndgamePicker：終局之下檯面上的 picker 不會再有人解（v6549-drain-under-endgame-picker）⇒ 不等它。
  if (!q || (state.pendingSelection && !underEndgamePicker)) return state;
  let s: GameState = { ...state };
  delete s._pendingEffectKo;
  for (const e of q) {
    // ⭐v6.549（審查 P2-1）：招式本身的昏厥（或前一筆）已經取完最後一張而寫了終局 ⇒ 這一隻與它在同一個昏厥檢查點一起昏厥、
    //   一起取獎（官方 L2198「先處理傷害，再處理昏厥」）⇒ 收回終局照常結算，勝負交 applyActionImpl 末端 v6.361 中央重判（雙方同時取完 ⇒ 平手）。
    if (s.phase === 'game-over') s = liftEndgameForOnKoV6361(s);
    const d = s.players[(1 - e.actorIdx) as 0 | 1];
    const t = d.active?.iid === e.targetIid ? d.active : d.bench.find(c => c.iid === e.targetIid);
    if (!t) continue;
    if (!isZombieKO(t, pool, s)) {
      s = addLog(s, `${e.label}：${pool.get(t.cardId)?.name ?? '?'} 在招式處理完時 HP 已不為 0 ⇒ 不會昏厥`, e.actorIdx);
      continue;
    }
    s = koTargetAfterAttackDamage(s, e.actorIdx, t, pool, { kind: e.kind as NonNullable<Parameters<typeof koTargetAfterAttackDamage>[4]['kind']>, label: e.label, onDamagedFired: false });
  }
  return s;
}
// <<< v6549-drain-effect-ko

export function drainPendingAttackKo(state: GameState, pool: Map<string, Card>): GameState {
  const ctx = state._pendingAttackKo;
  if (!ctx || state.pendingSelection) return state;
  let s: GameState = { ...state, _pendingAttackKo: undefined };
  let koHappened = false;
  if (s.phase === 'playing') {
    const d = s.players[ctx.dIdx];
    if (d.active && isAttackKoVictim(d.active, ctx.victimIid)) {
      if (isZombieKO(d.active, pool, s)) {
        koHappened = true;
        // ⭐v6.520（v6520-survived-then-effect-ko）：傷害當下沒打倒、之後被招式效果弄到昏厥 ⇒ 效果昏厥（koByAttackDamage=false）：
        //   獎賞只算基本張數、「受到招式的傷害而昏厥」類的觸發（反擊、道具、復仇類計數）都不算。
        if (ctx.survivedDamage) s = koTargetAfterAttackDamage(s, ctx.aIdx, d.active, pool, { kind: 'attack-effect', label: '招式效果', onDamagedFired: true, attackerIid: ctx.attackerIid });
        else s = resolveAttackActiveKo(s, ctx, pool);
      }
    } else {
      // 被招式效果換到備戰區（推倒類）⇒ 在備戰區昏厥（官方 L1132-1133）；放回手牌／牌庫 ⇒ 找不到 ⇒ 不昏厥
      const vb = d.bench.find(b => isAttackKoVictim(b, ctx.victimIid));
      if (vb && isZombieKO(vb, pool, s) && ctx.survivedDamage) {
        koHappened = true;   // ⭐v6.520：傷害當下沒打倒、被換到備戰後才因效果昏厥 ⇒ 效果昏厥
        s = koTargetAfterAttackDamage(s, ctx.aIdx, vb, pool, { kind: 'attack-effect', label: '招式效果', onDamagedFired: true, attackerIid: ctx.attackerIid });
      } else if (vb && isZombieKO(vb, pool, s)) {
        koHappened = true;
        // ⭐v6.520（v6520-ko-damaged-while-active，官方 Q&A 深淵之瞳：密勒頓被推倒換到備戰區後昏厥 ⇒ 光子纜線照樣發動）：
        //   受到招式傷害時在戰鬥場 ⇒「在戰鬥場上受到…傷害而昏厥」的 on-KO 效果照常（同 PTCG_RULES 甲殼刺判例）。
        s = koTargetAfterAttackDamage(s, ctx.aIdx, vb, pool, { label: '招式', onDamagedFired: true, attackerIid: ctx.attackerIid, damagedWhileActive: true });
      }
    }
  }
  // 「這個招式讓對手昏厥了」才會發生的效果（暗影側踢／要害斬／感激放大／神秘信號）——只在真的昏厥時呼叫
  //   ⚠ 必須在下面的「沒有可上場的寶可夢」終局之前（v6.421 U1：對手最後一隻被打倒時「多獲得1張」也要照發）
  //   借招（欺詐借到感激放大…）⇒ 借來的那一層的 ATTACK_AFTER_KO 也要跑（copyAttackPostDispatch 只回放 ATTACK_POST）
  for (const k of ctx.afterKoKeys ?? [ctx.effectKey]) {
    const after = ATTACK_AFTER_KO.get(k);
    if (after && koHappened && s.phase === 'playing') s = after(s, ctx.aIdx, pool);
  }
  // 防守方戰鬥場與備戰區都空了 ⇒ 終局（交給 applyActionImpl 末端的 v6.361 中央重判，含平手）
  const ds = s.players[ctx.dIdx];
  //   ⚠ 與原本 ATTACK 管線昏厥分支相同：取完最後一張獎賞（已寫 game-over）時也照樣補這一行（v6.422 會統一改寫句尾）
  if (koHappened && !ds.active && ds.bench.length === 0) {
    s = {
      ...s, phase: 'game-over', winner: ctx.aIdx, winReason: `${ds.name} 沒有可上場的寶可夢`,
      log: [...s.log, { turn: s.turn, playerIndex: null as null, message: `${ds.name} 沒有可上場的寶可夢，${s.players[ctx.aIdx].name} 獲勝！` }],
    };
  }
  // ⭐v6.534（審查 P1-1）：先前有一輪中央重判為了等選擇視窗而暫停 ⇒ 這裡結算完要再請一次「含獎賞規則」的重判（v6.361）
  if (ctx.heldVerdict) s = s.phase === 'game-over' ? liftEndgameForOnKoV6361(s) : requestEndgameVerdictV6361(s);
  return s;
}
// <<< v6490-ko-after-attack-effects

// >>> v6421-zombie-ko-central
/**
 * ⭐⭐v6.421：「傷害已經達到 HP、卻還留在場上」（zombie）的**唯一**判準。
 *   sanityKOSweep 的戰鬥場／備戰兩處與下方 v6421 的終局延後判斷共用這一份（Rule 38）。
 */
function isZombieKO(inst: CardInstance, pool: Map<string, Card>, s: GameState): boolean {
  // >>> v6490-zombie-pending-exempt
  // ⭐v6.490：招式效果還沒結束的致死受害者（_pendingAttackKo）不是殭屍 —— 它的昏厥由 drainPendingAttackKo 完整結算，
  //   不可以被 sanityKOSweep 先用簡化版（沒有古舊能量等獎賞修正）掃掉。
  if (s._pendingAttackKo && isAttackKoVictim(inst, s._pendingAttackKo.victimIid)) return false;
  // <<< v6490-zombie-pending-exempt
  // >>> v6549-zombie-effect-exempt
  // ⭐v6.549（v6549-defer-effect-ko）：招式進行中被效果放到 HP 0、等招式結束才判的那一隻同理（由 drainPendingEffectKo 完整結算）
  if (s._pendingEffectKo?.some(e => e.targetIid === inst.iid)) return false;
  // <<< v6549-zombie-effect-exempt
  const hp = getEffectiveHP(inst, pool, s);
  return hp > 0 && inst.damage >= hp;
}
/** 場上（雙方的戰鬥場＋備戰）是否還有該昏厥卻還沒昏厥的寶可夢。 */
function hasUnresolvedKnockout(s: GameState, pool: Map<string, Card>): boolean {
  for (const p of s.players) {
    if (p.active && isZombieKO(p.active, pool, s)) return true;
    for (const b of p.bench) if (isZombieKO(b, pool, s)) return true;
  }
  return false;
}
/**
 * 盤面已寫成「某一方獲勝」，但中央判定（含獎賞規則）會判**平手** ⇒ 需要收回重判。
 *   只看「→ 平手」這一個方向：卡片效果直接宣告勝負、牌庫抽完等中央判定不認得的終局
 *   （judge 回 over:false 或同一個勝方）一律不動。
 */
function centralVerdictIsDrawV6421(s: GameState): boolean {
  if (s.isDraw === true || (s.winner !== 0 && s.winner !== 1)) return false;
  const v = judgeEndgameV6361(s, true);
  return v.over === true && v.winner === null;
}
// <<< v6421-zombie-ko-central
// >>> v6531-verdict-differs
/**
 * ⭐v6.531（Fable 審查 v6.530 P2-1）：盤面已寫成「某一方獲勝」，中央判定（含獎賞規則）卻判出**另一方**獲勝。
 *   情境：同一個動作內雙方都取完最後一張獎賞（例：咒詛炸彈把對手打昏、自己也昏厥），兩次 addPendingPrize
 *   各自寫 game-over、後寫的覆蓋前寫的 ⇒「後寫的那一方贏」。中央判定才是唯一勝負（Rule 38）⇒ 一樣收回重判。
 *   中央判定不認得的終局（判 over:false）一律不動。
 *   ⚠ 上方 centralVerdictIsDrawV6421 docblock 的「只看 → 平手這一個方向」是 v6.421 當時的說法；
 *     v6.531 起「→ 另一方獲勝」由本函式補上，兩者在延後條件裡並列（docblock 在 v6.421 還原器的逐字錨點內，故不改寫）。
 */
function centralVerdictDiffersV6531(s: GameState): boolean {
  if (s.isDraw === true || (s.winner !== 0 && s.winner !== 1)) return false;
  const v = judgeEndgameV6361(s, true);
  return v.over === true && v.winner !== null && v.winner !== s.winner;
}
// <<< v6531-verdict-differs
// >>> v6771-blind-verdict-open
/** ⭐v6.771 障眼法暫緩的獎賞「給」與「不給」會不會判出不同的勝負（中央判定問兩次）。 */
function blindKoVerdictOpen(s: GameState): boolean {
  const ps = [...s.players] as [PlayerState, PlayerState];
  for (const r of s._blindKoPrizes ?? []) ps[r.takerIdx] = { ...ps[r.takerIdx], prizes: ps[r.takerIdx].prizes.slice(r.prizes) };
  const a = judgeEndgameV6361(s, true), b = judgeEndgameV6361({ ...s, players: ps }, true);
  return a.over !== b.over || (a.over && b.over && a.winner !== b.winner);
}
// <<< v6771-blind-verdict-open
function sanityKOSweep(
  state: GameState,
  attackerIdx: 0 | 1,
  pool: Map<string, Card>,
): GameState {
  // >>> v6637-checkup-sweep-hold
  // 檢查中傷害可以暫達 HP；必須等固定狀態區及其他效果全部結束，不能由保險掃描提前移除。
  if (state.pokemonCheckup) return state;
  // <<< v6637-checkup-sweep-hold
  // >>> v6355-ko-after-prize-drain
  // ⭐⭐⭐ v6.355【耿鬼ex｜死亡宣告】的**唯一** drain 點。
  //   sanityKOSweep 是每一條 action 的 KO 收斂點（USE_ATTACK 末端／RESOLVE_SELECTION 末端／
  //   每個 dispatch 末端雙邊掃）⇒ 位置必然在本次 action 全部 addPendingPrize **之後**。
  //   兩條 KO 管線（engine 主 ATTACK／effects.ts fireDefenderOnKO 家族）都只在這裡出列，
  //   觸發時機由同一行決定 ⇒ 結構上不可能再像 v6.347 那樣分岔。
  //   ⚠ 這裡直接覆寫參數 state（而不是下面的 let s）：因為「if (!anyKO)」的 early return
  //     回傳的是 state 本身 —— 只改 s 會讓「沒有殭屍可掃」時 drain 的結果被整個丟掉。
  state = drainOnKoAfterPrize(state, pool);
  // <<< v6355-ko-after-prize-drain
  const dIdx = (1 - attackerIdx) as 0 | 1;
  // >>> v6545-void-discard-before-ko
  // ⭐v6.545（小問題批次第 1 項，類推 PTCG_RULES L552／L1725／L1850：零之大空洞超過 5 隻時「先丟棄備戰寶可夢使其降至 5 隻，再處理昏厥」）：
  //   這一側備戰超過上限（零之大空洞剛失效）⇒ 這次先不結算昏厥，交給 applyAction 出口的 enforceBenchLimit 先開丟棄視窗，
  //   丟完之後的出口再照常結算（被丟掉的那隻就不會昏厥、不送獎賞）。原本打出新場地時直接先掃昏厥 ⇒ 先送獎賞才丟備戰。
  if (state.phase === 'playing' && state.players[dIdx].bench.length > getBenchLimit(state, dIdx, pool)) return state;
  // <<< v6545-void-discard-before-ko
  let s = state;
  let prizesAcc = 0;
  let anyKO = false;
  let _v6493ActiveSwept = false;   // ⭐v6.493 戰鬥寶可夢在這裡被結算 ⇒ 奇跡之吻
  // 只掃對手 — 自己 KO（咒詛炸彈等）有專屬流程，不該被這個 fallback 干擾
  const player = { ...s.players[dIdx] };
  // active
  if (player.active) {
    const inst = player.active;
    const card = pool.get(inst.cardId);
    const hp = getEffectiveHP(inst, pool, s);
    if (isZombieKO(inst, pool, s)) {   // ⭐v6421-zombie-ko-central（判準只有一份）
      anyKO = true;
      const ko = inst;
      // v5.918 潛者捕捉:被招式KO的【水】寶可夢,若該側有獵斑魚→基本水能量不進棄牌,排隊確認回手
      const heldWaterA = diverCatchHeldEnergy(s, dIdx, ko, card, pool);
      const heldIdsA = new Set(heldWaterA.map(e => e.iid));
      const koDiscard: CardInstance[] = [
        ko, ...ko.energyAttached.filter(e => !heldIdsA.has(e.iid)),
        ...getAllAttachedTools(ko),
        ...(ko.evolvedFromStack ?? []),
      ];
      // ⭐v6.672 障眼法（昏厥前的盤面判：player 仍是本次掃描前的快照）
      const _bnA = blindKoHolderEffective(s, ko, card, dIdx, pool);
      player.discard = [...player.discard, ...koDiscard];
      player.active = null;
      if (card && !_bnA) prizesAcc += prizesForKO(card);
      s = addLog(s, koSweepLogLine(ko, card?.name ?? '?', '戰鬥場', hp, card ? prizesForKO(card) : 1, _bnA), null);
      if (_bnA && card) s = holdBlindKoPrize(s, dIdx, prizesForKO(card), true, card.name);
      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterA);
      // v2.246：sanity sweep 大多是招式效果產生的 zombie KO，記錄為 attack cause
      s = recordOppKO(s, dIdx, card, 'attack', !ko._faintByEffect);
      _v6493ActiveSwept = true;
    }
  }
  // bench
  const newBench: CardInstance[] = [];
  for (const b of player.bench) {
    const inst = b;
    const card = pool.get(inst.cardId);
    const hp = getEffectiveHP(inst, pool, s);
    if (isZombieKO(inst, pool, s)) {   // ⭐v6421-zombie-ko-central（判準只有一份）
      anyKO = true;
      // v5.918 潛者捕捉:備戰【水】寶可夢被招式KO也觸發(卡面涵蓋戰鬥場或備戰區)
      const heldWaterB = diverCatchHeldEnergy(s, dIdx, b, card, pool);
      const heldIdsB = new Set(heldWaterB.map(e => e.iid));
      const koDiscard: CardInstance[] = [
        b, ...b.energyAttached.filter(e => !heldIdsB.has(e.iid)),
        ...getAllAttachedTools(b),
        ...(b.evolvedFromStack ?? []),
      ];
      const _bnB = blindKoHolderEffective(s, b, card, dIdx, pool);   // ⭐v6.672 障眼法
      player.discard = [...player.discard, ...koDiscard];
      if (card && !_bnB) prizesAcc += prizesForKO(card);
      s = addLog(s, koSweepLogLine(b, card?.name ?? '?', '備戰位', hp, card ? prizesForKO(card) : 1, _bnB), null);
      if (_bnB && card) s = holdBlindKoPrize(s, dIdx, prizesForKO(card), false, card.name);
      s = enqueueDiverCatch(s, dIdx, card?.name ?? '?', heldWaterB);
      // v2.246：sanity sweep 大多是招式效果產生的 zombie KO，記錄為 attack cause
      s = recordOppKO(s, dIdx, card, 'attack', !b._faintByEffect);
    } else {
      newBench.push(b);
    }
  }
  player.bench = newBench;
  if (!anyKO) return normalizeNonFieldStacks(state);
  const players = [...s.players] as [PlayerState, PlayerState];
  players[dIdx] = player;
  s = addPendingPrize({ ...s, players }, attackerIdx, prizesAcc, pool);
  // >>> v6493-kiss-sweep
  // ⭐v6.493：殭屍昏厥（自傷反噬、markFaintByEffect、指示物溢出…）也是「戰鬥寶可夢昏厥」⇒ 擲奇跡之吻
  //   （站長裁定 2 的「自己把自己弄昏厥」大多在這裡結算）。
  if (_v6493ActiveSwept) s = miracleKissOnActiveFaint(s, dIdx, pool);
  // <<< v6493-kiss-sweep
  // 對手 active+bench 都空 → 直接終局
  if (player.active === null && player.bench.length === 0) {
    s = {
      ...s, phase: 'game-over',
      winner: attackerIdx,
      winReason: `${player.name} 沒有可上場的寶可夢`,
    };
  }
  return normalizeNonFieldStacks(s);
}

// ── 正式對戰動作處理 ─────────────────────────────────────────────────────────

// v5.678：回力鏢能量 / 燃料【火】能量 的「被自身招式效果丟棄後歸還」收斂單一來源。
//   回力鏢能量：被自身招式效果丟棄 → 重附回原 active（active iid 未變才回）。
//   燃料【火】能量：被【火】寶可夢招式效果丟棄 → 放回手牌（與寶可夢解綁）。
//   USE_ATTACK 同步流程末端呼叫一次；若招式以 picker 收尾（如銀伴戰獸｜空氣斬「選 1 個自身能量丟棄」），
//   丟棄發生在後續 RESOLVE_SELECTION → 同步 revive 抓不到，故把快照存進 state._pendingAttackEnergyRevive，
//   待 picker 鏈全部解完後在 RESOLVE_SELECTION 再呼叫一次（單一 helper，免兩份邏輯漂移）。
function reviveAttackDiscardedSpecialEnergy(
  state: GameState,
  aIdx: 0 | 1,
  boomIids: string[],
  boomActiveIid: string,
  fuelIids: string[],
  pool: Map<string, Card>,
): GameState {
  let newState = state;
  // 回力鏢能量 → 重附回原 active
  if (boomIids.length > 0) {
    const curAtk = newState.players[aIdx].active;
    const curDiscard = newState.players[aIdx].discard;
    if (curAtk && curAtk.iid === boomActiveIid) {
      const returnSet = new Set(boomIids);
      const toReturn = curDiscard.filter(e => returnSet.has(e.iid));
      if (toReturn.length > 0) {
        const newDiscard = curDiscard.filter(e => !returnSet.has(e.iid));
        const attachedIidSet = new Set(curAtk.energyAttached.map(e => e.iid));
        const actuallyReturn = toReturn.filter(e => !attachedIidSet.has(e.iid));
        if (actuallyReturn.length > 0) {
          const newActive: CardInstance = { ...curAtk, energyAttached: [...curAtk.energyAttached, ...actuallyReturn] };
          const refPlayers = [...newState.players] as [PlayerState, PlayerState];
          refPlayers[aIdx] = { ...refPlayers[aIdx], active: newActive, discard: newDiscard };
          const atkName = pool.get(newActive.cardId)?.name ?? '?';
          newState = addLog({ ...newState, players: refPlayers }, `回力鏢能量：${actuallyReturn.length} 張重新附於 ${atkName}`, aIdx);
        }
      }
    }
  }
  // 燃料【火】能量 → 放回手牌
  if (fuelIids.length > 0) {
    const aPlayer = newState.players[aIdx];
    const returnSet = new Set(fuelIids);
    const toReturn = aPlayer.discard.filter(e => returnSet.has(e.iid));
    if (toReturn.length > 0) {
      const newDiscard = aPlayer.discard.filter(e => !returnSet.has(e.iid));
      const refPlayers = [...newState.players] as [PlayerState, PlayerState];
      refPlayers[aIdx] = { ...refPlayers[aIdx], hand: [...refPlayers[aIdx].hand, ...toReturn], discard: newDiscard };
      newState = addLog({ ...newState, players: refPlayers }, `燃料【火】能量：${toReturn.length} 張因招式效果被丟棄，放回手牌`, aIdx);
    }
  }
  return newState;
}

// >>> v6360-stadium-legality
/**
 * ⭐v6.360【中央】競技場「能不能從手牌放置」的場地規則述詞 —— 站長裁定 E-14
 *   「要卡片真的有使出的時候才要擲硬幣」。
 *
 * 收的是 PTCG 的兩條**場地規則**（不是某張卡自己的效果，那些在 TRAINER_GUARDS／canPlayTrainer）：
 *   ① 每位玩家每回合只能放置 1 張『競技場』
 *      （v3.851 例外：昂主花葉蒂卡面明文「使出了『稜鏡塔』的回合也可放置於場上」）
 *   ② 場上已有**同名**競技場時不可重複放置（PTCG 規則：同名競技場不能覆蓋自己）
 *
 * ⭐ 呼叫點恰好 2 個，而且是「同一份判準」的兩個消費者（Rule 38）：
 *     ・engine.ts PLAY_TRAINER handler —— 排在 tremorPunchTrainerGate（擲幣）**之前**
 *     ・engine.ts getPlayableTrainers —— UI 黃框／AI 可打出清單
 *   v6.356 之前這兩條規則有**兩份**鏡射（一份在清單 filter、一份在 handler 的 Stadium 分支尾巴，
 *   而且後者排在擲幣閘的**後面**）⇒ 一個引擎最終會判定為非法、根本不會生效的打出，
 *   仍然會消耗撼盪拳的一次擲幣（反面時還會把那張卡丟進棄牌區）。本版一次收斂掉。
 *
 * ⚠ 回傳刻意分「blocked」與「log」兩欄，逐字保留 BASE 的行為差異：
 *   ①：HEAD 是靜默 `return state`（沒有 log）⇒ log:null
 *   ②：HEAD 會寫一行規則 log ⇒ log 帶原本那一行的逐字內容
 *   改動其中任何一邊都會讓「沒有撼盪拳時行為與 HEAD 逐字相同」的反對照翻紅。
 * ⚠⚠ **不可以**把這兩條判斷搬回擲幣閘的後面，也不可以改成「先擲幣、事後還原」——
 *   那會留下 log 與 Math.random 消耗，並破壞 v6.356「靠早退達成不算使用過」的結構。
 */
function stadiumPlacementBlock(
  state: GameState,
  aIdx: 0 | 1,
  card: Card,
  pool: Map<string, Card>,
): { blocked: boolean; log: string | null } {
  if (card.subtype !== 'Stadium') return { blocked: false, log: null };
  // ① 一回合只能打出一張競技場卡（不論目前場上有無 stadium）
  //   v3.851: 昂主花葉蒂卡面明文「使出了『稜鏡塔』的回合也可放置於場上」
  //   → 繞過「每回合 1 張 Stadium」通則的特例。當本回合已打過稜鏡塔（prismFlag=true）
  //   時，允許再打出昂主花葉蒂（同回合第 2 張 Stadium）。打完後 newPlayed[aIdx]=true 仍生效，
  //   所以玩家不會繼續打第 3 張。
  const played = state.stadiumPlayedThisTurn ?? [false, false];
  const prismFlag = state.prismTowerPlayedThisTurn ?? [false, false];
  const isAonzhuExempt = card.name === '昂主花葉蒂' && prismFlag[aIdx];
  if (played[aIdx] && !isAonzhuExempt) return { blocked: true, log: null };
  // ② v2.41：PTCG 規則 — 同名競技場不能覆蓋自己
  //   場上已有同名競技場（例：對戰圓形競技場）時，禁止再從手牌打出同名的競技場。
  const prevStadium = state.activeStadium;
  if (prevStadium) {
    const prevCard = pool.get(prevStadium.cardId);
    if (prevCard?.name === card.name) {
      return { blocked: true, log: `規則：場上已有相同名稱的競技場（${card.name}），無法重複打出` };
    }
  }
  return { blocked: false, log: null };
}
// <<< v6360-stadium-legality
// >>> v6356-tremor-punch-gate
/**
 * ⭐v6.356 蟾蜍王｜撼盪拳（M6a 19982）——「對手從手牌使出訓練家卡時，使用前擲 1 次硬幣」的
 * **唯一**中央閘。
 *
 * 卡面逐字（static/cards/M6a.json，台灣官方中文）：
 *   「在下個對手的回合，每次對手從手牌使出訓練家卡時，使用前擲1次硬幣。
 *     若為反面，則不算使用過那張卡，將其丟棄。」
 *
 * ⭐ 呼叫點只有 2 個，而且**兩個都是「從手牌使出訓練家卡」的 action handler**：
 *     ① PLAY_TRAINER —— 物品／寶可夢道具／支援者／競技場，訓練家卡 4 種全在這一個 handler
 *     ② PLAY_FOSSIL  —— 化石是「物品」卡，但站上走自己的 action type
 *   這與既有的「物品鎖」家族（isOppItemPlayBlocked / cantPlayItemThisTurn）**完全同形**：
 *   同一個述詞、同樣掛在這兩個 handler 上（engine.ts PLAY_FOSSIL ＋ PLAY_TRAINER）。
 *   規則依據：PTCG_RULES.md L117「訓練家卡：在自己的回合中可從手牌中使出的卡牌……
 *   『支援者』卡和『競技場』卡，……『物品』卡，……『寶可夢道具』卡等4種」；
 *   化石在手牌中視為「物品」卡（PTCG_RULES.md L2321／L2323／L2988），
 *   且 L2276 明載「從手牌將物品『陳舊的甲殼化石』放置於備戰區」就是從手牌使出物品卡。
 *   ⇒ 化石**涵蓋**在卡面的「訓練家卡」裡。
 *
 * ⚠ 擲幣時機：本閘位於 PLAY_TRAINER 所有合法性檢查之後、卡片離手之前
 *   ⇒ 「使用前擲1次硬幣」，且被引擎判為非法的打出不會白白消耗一次擲幣。
 * ⚠ 反面分支**自己**把卡移到棄牌區後回傳；**不可以** `return state`
 *   （v5.638 的無限重擲洞：卡還在手牌 ⇒ 玩家可以一直重打同一張卡重擲）。
 * ⚠ 反面分支**絕對不可以**設 supporterPlayedThisTurn／stadiumPlayedThisTurn ——
 *   卡面「不算使用過那張卡」⇒ 每回合 1 張的額度不得被吃掉。做法是「早退」：
 *   那兩個額度都在本閘的**下游**才設，早退天然不會設到（不是靠事後還原）。
 * ⚠ coinFlippedThisAttack／_machineGunLastFlips 是「重試徽章」專用的 per-ATTACK 副資料，
 *   flipCoinsWithLog 會在 aIdx === activePlayerIndex 時設起來。這裡擲幣的是**正在行動的
 *   那個玩家**（他自己在打訓練家卡）⇒ 必然命中那個條件 ⇒ 擲完要把兩個欄位還原成擲幣前的值，
 *   否則對手回合的訓練家擲幣會汙染重試徽章的判定資料（卡面只對「招式」擲幣生效）。
 * ⚠ 線上樂觀更新：本閘會呼叫 Math.random ⇒ optimistic.ts 的 gate ④（randomness）
 *   會直接判 `ok:false, reason:'randomness:N'`，強制走伺服器來回，玩家端不會猜錯結果。
 */
function tremorPunchTrainerGate(
  state: GameState,
  aIdx: 0 | 1,
  inst: CardInstance,
  cardName: string,
): { state: GameState; blocked: boolean } {
  if (!state.players[aIdx].trainerCoinFlipThisTurn) return { state, blocked: false };
  const prevCoinFlag = state.coinFlippedThisAttack;
  const prevFlips = state._machineGunLastFlips;
  const r = flipCoinsWithLog(state, 1, `撼盪拳（${cardName}）`, aIdx);
  const s: GameState = {
    ...r.state,
    coinFlippedThisAttack: prevCoinFlag,
    _machineGunLastFlips: prevFlips,
  };
  if (r.heads > 0) {
    return { state: addLog(s, `撼盪拳：正面 ⇒ ${cardName} 照常使用`, aIdx), blocked: false };
  }
  const players = [...s.players] as [PlayerState, PlayerState];
  players[aIdx] = {
    ...players[aIdx],
    hand: players[aIdx].hand.filter(c => c.iid !== inst.iid),
    discard: [...players[aIdx].discard, inst],
  };
  return {
    state: addLog({ ...s, players },
      `撼盪拳：反面 ⇒ 不算使用過 ${cardName}，將其丟棄（不消耗本回合的支援者／競技場額度）`, aIdx),
    blocked: true,
  };
}
// <<< v6356-tremor-punch-gate
// >>> v6637-checkup-pipeline
type CheckupStep = NonNullable<GameState['pokemonCheckup']>['remaining'][number];

/** 所有檢查效果完成前，寶可夢仍在場上；固定特殊狀態區不可插入其他效果（進階規則 F）。 */
function runPokemonCheckup(state: GameState, pool: Map<string, Card>, selected?: string): GameState {
  const endingIdx = state.pokemonCheckup?.endingIdx ?? state.activePlayerIndex;
  const chooser = (1 - endingIdx) as 0 | 1;
  const field = (s: GameState, owner: 0 | 1) => [
    ...(s.players[owner].active ? [{ inst: s.players[owner].active!, loc: 'active' as const }] : []),
    ...s.players[owner].bench.map(inst => ({ inst, loc: 'bench' as const })),
  ];
  const effective = (s: GameState, owner: 0 | 1, inst: CardInstance, loc: 'active' | 'bench', name: string) => {
    const card = pool.get(inst.cardId);
    return !!card?.abilities?.some(a => a.name === name)
      && isAbilityHolderEffective(s, inst, card, owner, name, loc, pool);
  };
  const initial: CheckupStep[] = [{ id: 'status', kind: 'status', ownerIdx: endingIdx }];
  if (!state.pokemonCheckup) {
    for (const ownerIdx of [0, 1] as const) {
      for (const { inst, loc } of field(state, ownerIdx)) {
        if (effective(state, ownerIdx, inst, loc, '冰冷之帳')) {
          initial.push({ id: `frost:${inst.iid}`, kind: 'frost', ownerIdx });
        }
      }
      if (hasRocketTyranitarSandstorm(state, ownerIdx, pool)) {
        initial.push({ id: `sand:${ownerIdx}`, kind: 'sand', ownerIdx });
      }
    }
    // 沒有任何檢查效果的常見盤面不建立續接／傷害／昏厥快照；照常交回原回合收尾。
    const statuses = ['poisoned', 'burned', 'asleep', 'paralyzed'];
    if (initial.length === 1 && state.players.every(p => !p.active
        || ![p.active.status, p.active.secondaryStatus, p.active.tertiaryStatus].some(s => s && statuses.includes(s)))) {
      return { ...state, endTurnSkipCheckup: true, endTurnCheckupAbilitiesDone: true };
    }
  }
  let remaining = [...(state.pokemonCheckup?.remaining ?? initial)];
  let causes = { ...(state.pokemonCheckup?.causes ?? {}) };
  state = { ...state, turnPhase: 'end', pokemonCheckup: { endingIdx, remaining, causes } };
  const damageFor = (step: CheckupStep, s: GameState, owner: 0 | 1, inst: CardInstance, loc: 'active' | 'bench'): number => {
    if (step.kind === 'status') return 0;
    const card = pool.get(inst.cardId);
    if (step.kind === 'sand' && (owner === step.ownerIdx || !isBasicPokemonOnField(inst, card))) return 0;
    if (step.kind === 'frost' && (card?.name.trim() === '雪妖女'
        || !hasAnyEffectiveAbility(s, inst, card, owner, loc, pool))) return 0;
    if (owner !== step.ownerIdx) {
      // 自家冰冷之帳照放；對手的指示物一律走中央免疫與備戰保護判準。
      if (oppAbilityEffectBlockReason(s, step.ownerIdx, inst, pool, true) !== null) return 0;
      if (loc === 'bench' && s.activeStadium && BENCH_PROTECTION_STADIUMS.has(pool.get(s.activeStadium.cardId)?.name ?? '')) return 0;
      if (step.kind === 'sand' && canApplyEffectToTarget(s, step.ownerIdx, inst, card, 'ability-effect', pool, { isBench: loc === 'bench' }).blocked) return 0;
    }
    return step.kind === 'frost' ? 10 : 20;
  };
  const putDamage = (owner: 0 | 1, iid: string, amount: number, cause: string) => {
    const ps = [...state.players] as [PlayerState, PlayerState];
    const pl = { ...ps[owner] };
    const apply = (c: CardInstance) => c.iid === iid ? { ...c, damage: c.damage + amount } : c;
    pl.active = pl.active ? apply(pl.active) : null;
    pl.bench = pl.bench.map(apply);
    ps[owner] = pl;
    causes = { ...causes, [iid]: cause };
    state = { ...state, players: ps };
  };
  const hasStatus = (c: CardInstance | null, status: string) => !!c && [c.status, c.secondaryStatus, c.tertiaryStatus].includes(status as CardInstance['status']);
  const clearStatus = (owner: 0 | 1, status: string) => {
    const ps = [...state.players] as [PlayerState, PlayerState];
    const inst = ps[owner].active;
    if (!inst) return;
    const c = { ...inst };
    for (const key of ['status', 'secondaryStatus', 'tertiaryStatus'] as const) {
      if (c[key] === status) delete c[key]; // status-slot-ok: 檢查階段按實際所在格解除指定狀態。
    }
    ps[owner] = { ...ps[owner], active: c };
    state = { ...state, players: ps };
  };
  while (remaining.length > 0) {
    // 不枚舉排列。現行 H/I/J 的檢查恢復效果只有好眠；僅有效恢復與可命中的傷害交錯時才詢問。
    const orderMatters = remaining.some(s => s.kind === 'status') && ([0, 1] as const).some(owner => {
      const inst = state.players[owner].active;
      return !!inst && hasStatus(inst, 'asleep') && effective(state, owner, inst, 'active', '好眠')
        && !isHealBlockedFor(state, owner, inst.iid, pool)
        && remaining.some(step => damageFor(step, state, owner, inst, 'active') > 0);
    });
    if (orderMatters && !selected) {
      // 相同效果／同一持有方的雪妖女可交換：選一隻先處理，保留其餘供選在狀態區前或後。
      const seen = new Set<string>();
      const options = remaining.filter(s => {
        const key = `${s.kind}:${s.ownerIdx}`;
        if (seen.has(key)) return false;
        seen.add(key); return true;
      }).map(s => ({ id: s.id, text: s.kind === 'status'
        ? '先處理特殊狀態（中毒 → 灼傷 → 睡眠 → 麻痺）'
        : `先處理${state.players[s.ownerIdx].name}的「${s.kind === 'frost' ? '冰冷之帳' : '揚沙'}」` }));
      return withPending(addLog({ ...state, pokemonCheckup: { endingIdx, remaining, causes } },
        '寶可夢檢查：效果先後可能影響恢復結果，由下一回合玩家選擇處理順序。', chooser), {
        type: 'modal-choice', actorIdx: chooser, sourcePlayerIdx: chooser, minCount: 1, maxCount: 1,
        effectKey: 'v6637-checkup-order', // effectkey-inline-ok: engine RESOLVE_SELECTION 專用續接。
        params: { label: '寶可夢檢查：先處理哪一項？', options },
      });
    }
    const step = selected ? remaining.find(s => s.id === selected) : remaining[0];
    if (!step) return state;
    selected = undefined;
    // 不需要選順序時，相同指示物效果合併計算／記錄；避免多隻雪妖女重掃所有目標與增加 log。
    const batch = step.kind !== 'status' && !orderMatters ? remaining.filter(s => s.kind === step.kind) : [step];
    const batchIds = new Set(batch.map(s => s.id));
    remaining = remaining.filter(s => !batchIds.has(s.id));
    if (step.kind === 'status') {
      // 同時中毒：先從同一盤面算出雙方放置量，再寫入；達到 HP 仍不能提前移除持有者。
      const poisonBoard = state;
      const poisonAmounts = ([0, 1] as const).map(tIdx => {
        const inst = poisonBoard.players[tIdx].active;
        if (!inst || !hasStatus(inst, 'poisoned')) return 0;
        const other = (1 - tIdx) as 0 | 1;
        const opp = poisonBoard.players[other].active;
        const jungle = poisonBoard.activeStadium && pool.get(poisonBoard.activeStadium.cardId)?.name === '危險密林'
          && !fieldPokemonHasType(poisonBoard, tIdx, inst, pool, 'Darkness') ? 20 : 0;   // ⭐v6.702 場上有效屬性
        return (inst.poisonDamagePerCheckup ?? 10) + jungle
          + (opp && effective(poisonBoard, other, opp, 'active', '劇毒支配') ? 50 : 0);
      });
      for (const tIdx of [endingIdx, chooser]) {
        const poisonPlayer = state.players[tIdx];
        const poisonTotalDmg = poisonAmounts[tIdx];
        if (!poisonPlayer.active || !poisonTotalDmg) continue;
        putDamage(tIdx, poisonPlayer.active.iid, poisonTotalDmg, '中毒傷害');
        // >>> v6369-checkup-damage-up-poison
        state = noteCheckupDamageUpV6369(state, poisonPlayer.active.iid, poisonTotalDmg);
        // <<< v6369-checkup-damage-up-poison
        state = addLog(state, `中毒：${pool.get(poisonPlayer.active.cardId)?.name ?? '?'} 受到 ${poisonTotalDmg} 傷害！`, null);
      }
      const burnBoard = state;
      const burnAmounts = ([0, 1] as const).map(i => hasStatus(burnBoard.players[i].active, 'burned')
        ? 20 + magmarFlowingBurnBonus(burnBoard, (1 - i) as 0 | 1, pool) : 0);
      for (const tIdx of [endingIdx, chooser]) {
        const burnedPlayer = state.players[tIdx];
        const burnTotalDmg = burnAmounts[tIdx];
        if (!burnedPlayer.active || !burnTotalDmg) continue;
        putDamage(tIdx, burnedPlayer.active.iid, burnTotalDmg, '灼傷傷害');
        // >>> v6369-checkup-damage-up-burn
        state = noteCheckupDamageUpV6369(state, burnedPlayer.active.iid, burnTotalDmg);
        // <<< v6369-checkup-damage-up-burn
        const flip = flipCoinsWithLog(state, 1, `灼傷判定（${pool.get(burnedPlayer.active.cardId)?.name ?? '?'}）`, tIdx);
        state = flip.state;
        if (flip.heads === 1) clearStatus(tIdx, 'burned');
        state = addLog(state, `灼傷：${pool.get(burnedPlayer.active.cardId)?.name ?? '?'} 受到 ${burnTotalDmg} 傷害 → ${flip.heads === 1 ? '正面：灼傷解除' : '反面：灼傷持續'}`, null);
      }
      const beforeHeal = state;
      const healedIids: string[] = [];
      for (const tIdx of [endingIdx, chooser]) {
        const inst = state.players[tIdx].active;
        if (!inst || !hasStatus(inst, 'asleep')) continue;
        const name = pool.get(inst.cardId)?.name ?? '?';
        const flip = flipCoinsWithLog(state, 1, `睡眠判定（${name}）`, tIdx);
        state = flip.state;
        if (flip.heads === 1) clearStatus(tIdx, 'asleep');
        state = addLog(state, `${name}：${flip.heads === 1 ? '正面 → 醒來了！' : '反面 → 仍在睡眠'}`, null);
        if (flip.heads === 0 && inst.damage > 0 && effective(state, tIdx, inst, 'active', '好眠')) {
          const ps = [...state.players] as [PlayerState, PlayerState];
          ps[tIdx] = { ...ps[tIdx], active: { ...inst, damage: 0 } };
          state = addLog({ ...state, players: ps }, `好眠：${name} 沒有從睡眠恢復 → HP 全部恢復`, null);
          healedIids.push(inst.iid);
        }
      }
      if (healedIids.length) {
        // 同一支中央治療函式，使用恢復前實際盤面；必須在 KO 前套禁止恢復，且出口不可重算。
        state = markHealsByDamageDecrease(beforeHeal, state, pool, true);
        const handled = { ...(state._checkupHealsHandled ?? {}) };
        for (const iid of healedIids) {
          handled[iid] = ([0, 1] as const).some(owner => {
            const before = beforeHeal.players[owner].active, after = state.players[owner].active;
            return before?.iid === iid && after?.iid === iid && after.damage < before.damage;
          });
        }
        state = { ...state, _checkupHealsHandled: handled };
      }
      if (hasStatus(state.players[endingIdx].active, 'paralyzed')) {
        clearStatus(endingIdx, 'paralyzed');
        state = addLog(state, `${pool.get(state.players[endingIdx].active!.cardId)?.name ?? '?'} 的麻痺解除了！`, null);
      }
    } else {
      const board = state;
      const names: string[] = [];
      const sources = ([0, 1] as const).flatMap(owner => {
        const sameOwner = batch.filter(s => s.ownerIdx === owner);
        return sameOwner.length ? [{ step: sameOwner[0], count: sameOwner.length }] : [];
      });
      for (const owner of [0, 1] as const) for (const { inst, loc } of field(board, owner)) {
        const amount = sources.reduce((n, source) => n + source.count * damageFor(source.step, board, owner, inst, loc), 0);
        if (!amount) continue;
        const label = step.kind === 'frost' ? '冰冷之帳' : '揚沙';
        putDamage(owner, inst.iid, amount, label);
        names.push(`${pool.get(inst.cardId)?.name ?? '?'}(-${amount})`);
      }
      if (names.length) state = addLog(state, `${step.kind === 'frost' ? '冰冷之帳' : '揚沙'}：${names.join('、')}`, null);
    }
    state = { ...state, pokemonCheckup: { endingIdx, remaining, causes } };
  }
  // 所有效果結束後，以同一盤面決定全部昏厥；HP／特性來源不受移除先後影響。
  const koBoard = state;
  const victims = ([0, 1] as const).flatMap(owner => field(koBoard, owner)
    .filter(({ inst }) => { if (inst.damage <= 0) return false; const hp = getEffectiveHP(inst, pool, koBoard); return hp > 0 && inst.damage >= hp; })
    .map(v => ({ ...v, owner })));
  // 昏厥生效的特性在丟棄前處理（進階規則 D／E-04）；維持無寶可夢可補時省略奇跡之吻的既有裁定。
  for (const v of victims) {
    const deadIds = new Set(victims.filter(x => x.owner === v.owner).map(x => x.inst.iid));
    if (v.loc === 'active' && field(koBoard, v.owner).some(x => !deadIds.has(x.inst.iid))) {
      // ⭐v6.672 障眼法：奇跡之吻在丟棄前處理 ⇒ 這裡直接傳「這隻不給獎賞」（盤面同 koBoard）
      const _bnK = !!blindKoNoPrizeNote(koBoard, v.inst, pool.get(v.inst.cardId), v.owner, pool);
      state = liftEndgameForOnKoV6361(miracleKissOnActiveFaint(state, v.owner, pool, _bnK));
    }
  }
  const ps = [...state.players] as [PlayerState, PlayerState];
  const owed: [number, number] = [0, 0];
  for (const v of victims) {
    const pl = { ...ps[v.owner] };
    pl.discard = [...pl.discard, v.inst, ...v.inst.energyAttached, ...getAllAttachedTools(v.inst), ...(v.inst.evolvedFromStack ?? [])];
    if (v.loc === 'active') pl.active = null;
    else pl.bench = pl.bench.filter(c => c.iid !== v.inst.iid);
    ps[v.owner] = pl;
    const card = pool.get(v.inst.cardId);
    // ⭐v6.672 障眼法（寶可夢檢查的昏厥也擋；用丟棄前的盤面 koBoard 判）
    const _bnC = blindKoNoPrizeNote(koBoard, v.inst, card, v.owner, pool);
    if (_bnC) state = markBlindKoNoPrize(state, _bnC, v.owner, v.loc === 'active');
    else owed[(1 - v.owner) as 0 | 1] += card ? prizesForKO(card) : 1;
    state = addLog(state, `${card?.name ?? '?'} 因${causes[v.inst.iid] ?? '寶可夢檢查'}昏厥！`, null);
  }
  state = { ...state, players: ps, pokemonCheckup: undefined, endTurnSkipCheckup: true,
    endTurnCheckupAbilitiesDone: true, endTurnCheckupResume: true };
  for (const owner of [0, 1] as const) if (owed[owner] > 0) {
    state = liftEndgameForOnKoV6361(addPendingPrize(state, owner, owed[owner], pool));
  }
  if (!state.players[0].active || !state.players[1].active) {
    state = { ...state, endTurnContinueAfterKO: endingIdx };
    if (state.players.some(p => !p.active && p.bench.length === 0)) state = requestEndgameVerdictV6361(state);
  }
  return state;
}
// <<< v6637-checkup-pipeline


// >>> v6684-record-attack-gate
function recordAttackGatePassed(state: GameState, idx: 0 | 1, attackIndex: number): GameState {
  return { ...state, attackGatePassed: { idx, attackIndex, turn: state.turn, at: state.log.length } };
}
// <<< v6684-record-attack-gate

function handlePlaying(
  state: GameState,
  action: GameAction,
  pool: Map<string, Card>
): GameState {
  const aIdx = state.activePlayerIndex;
  const dIdx = (1 - aIdx) as 0 | 1;
  const players = [...state.players] as [PlayerState, PlayerState];
  const attacker = { ...players[aIdx] };
  const defender = { ...players[dIdx] };

  // ── 若有待選擇，只允許 RESOLVE_SELECTION ────────────────────────────────
  if (state.pendingSelection && action.type !== 'RESOLVE_SELECTION') return state;

  // ── v2.981 若有任一方待領獎賞，只允許 TAKE_PRIZES / SEND_NEW_ACTIVE / RESOLVE_SELECTION ──
  // 防止 pending prize 期間玩家進行其他 main-phase 動作（攻擊、使用競技場、特性、撤退、附能量等）
  // 這個 gate 確保獎賞流程的順序性 — 獎賞必須先取完才能繼續其他動作
  if (
    hasAnyPendingPrize(state)
    && action.type !== 'TAKE_PRIZES'
    && action.type !== 'SEND_NEW_ACTIVE'
    && action.type !== 'RESOLVE_SELECTION'
  ) return state;

  // >>> v6515-promote-first
  // ⭐v6.515 戰鬥場空著時，必須先從備戰區派出新的戰鬥寶可夢，才能做其他事（玩家回報：
  //   「對方能將戰鬥場的土龍節節逃跑抽出後，先在備戰區下夢幻＆填能，然後才推怪」）。
  //   逃跑抽出、化石丟棄等「自己回合中戰鬥場的寶可夢離場」的效果，原本只靠 UI 彈出補位視窗，
  //   引擎沒有擋 ⇒ 補位之前還能打寶可夢、附能量、用訓練家、用特性。
  //   ⇒ 輪到行動的玩家自己的戰鬥場空著、而且備戰區有寶可夢可派時，只接受 SEND_NEW_ACTIVE
  //      （以及解完既有選擇視窗 RESOLVE_SELECTION、取獎賞 TAKE_PRIZES）；其他動作原封不動退回（no-op）。
  //   ・⭐v6.516（audit 擴大）：**雙方都看**。我方用特性在自己回合把對手的戰鬥寶可夢打倒（咒詛炸彈、必殺手裡劍
  //     放傷害指示物），取完獎賞後對手還沒補位，我方原本可以繼續下寶可夢、附能量，甚至直接攻擊（打在空的戰鬥場上）。
  //     對手補位本來就能在我方回合進行：伺服器 canSeatAct 收任何一方的 SEND_NEW_ACTIVE，對手畫面會跳補位視窗
  //     （modal-slots 的 promoteModalSeats B），我方畫面顯示「等待對手送出」（promoteAlerts waitOpp）——只是引擎沒有強制等。
  //   ・備戰區沒有寶可夢 ⇒ 不擋（勝負判定由終局管線處理）。
  const _v6515NeedsPromote = (i: 0 | 1) => players[i]?.active === null && (players[i]?.bench?.length ?? 0) > 0;
  if (
    state.phase === 'playing'
    && action.type !== 'SEND_NEW_ACTIVE'
    && action.type !== 'RESOLVE_SELECTION'
    && action.type !== 'TAKE_PRIZES'
    && (_v6515NeedsPromote(aIdx) || _v6515NeedsPromote(dIdx))
  ) return state;
  // <<< v6515-promote-first

  // ── v5.211 祭典樂舞第 2 次招式 pending — 只允許 ATTACK / END_TURN / mid-flow actions ──
  // 卡面語意：第 1 次後玩家只能宣告符合來源條件的招式，或結束回合。
  // pending 期間禁止：附能 / 進化 / 用支援者 / 場地 / 道具 / 放寶可夢 / 撤退 / 特性。
  // 例外：RESOLVE_SELECTION / TAKE_PRIZES / SEND_NEW_ACTIVE（mid-flow flush）+ DRAW_CARD（防呆）。
  if (
    state.festivalDancePendingSecondAttack
    && action.type !== 'ATTACK'
    && action.type !== 'END_TURN'
    && action.type !== 'RESOLVE_SELECTION'
    && action.type !== 'TAKE_PRIZES'
    && action.type !== 'SEND_NEW_ACTIVE'
    && action.type !== 'DRAW_CARD'
  ) {
    return addLog(state, `${state.festivalDancePendingSecondAttack.sourceName ?? '祭典樂舞'}：第 2 次招式期間，只能使用符合條件的招式或結束回合`, state.activePlayerIndex);   // ⭐v6.672 二連打共用
  }

  // ── 選擇解析 ──────────────────────────────────────────────────────────────
  if (action.type === 'RESOLVE_SELECTION') {
    if (!state.pendingSelection) return state;
    const { effectKey, actorIdx, params } = state.pendingSelection;
    const _resolvePreLogLen = state.log.length;
    // v5.431：resolver 內擲幣（選目標後才擲，如群起瞄準）也能觸發重試徽章 — 快照 pre-resolve 供 revert + 記擲幣前旗標
    const _preResolveStateForRetry = state;
    const _coinFlippedBeforeResolve = state.coinFlippedThisAttack === true;
    // Guard：若明確指定 senderIdx，必須等於 actorIdx — 防止對手搶先操作
    if (action.senderIdx != null && action.senderIdx !== actorIdx) return state;
    // ⭐⭐⭐ v6.175 真因修正①：**選擇必須對得上它當初回答的那一個 picker。**
    //   錦標賽「薪水小偷 R2」火焰雞ex｜沸騰鬥志對局卡住的真因不是「候選為空」——
    //   盤面上有 6 隻自己的寶可夢、validIids 也是 6 個，候選從來就沒空過。
    //   真因是：`RESOLVE_SELECTION` 原本**完全沒有**「這是在回答哪一個 picker」的資訊，
    //   而多段 picker（第 1 段選能量 → 第 2 段選附加目標）兩段的 payload 形狀一模一樣
    //   （都是 iid 陣列）⇒ 只要第 1 段的選擇被重按 / 排隊 / 重送而遲到，
    //   它就會被當成第 2 段的答案吃下去，engine 拿「能量的 iid」去場上找寶可夢 ⇒ 永遠找不到。
    //   （v6.172 起 in-flight 期間的第二個手勢由「靜默丟棄」改成「排隊送出」，
    //     等於把這條路徑從偶發變成常見。）
    //   ⇒ pending 誕生時蓋 token，client 現讀現帶；對不上就原封退回、pending 留在原地讓玩家重選。
    //   ⚠ 舊 client 不帶 pendingToken ⇒ fail-open（維持既有行為），由下面的消毒閘兜底。
    if (typeof action.pendingToken === 'number'
        && typeof state.pendingSelection.token === 'number'
        && action.pendingToken !== state.pendingSelection.token) {
      // ⚠ Fable 5 審查：這裡原本是完全靜默的 `return state` —— 「按了沒反應」將來完全查不出來。
      //   一定要留痕（次數受玩家點擊與佇列上限 3 拘束，不會洗版）。
      return addLog(state,
        '⚠ 剛才那一次選擇是回答上一個選擇視窗的（重複送出或畫面較舊），沒有生效 —— 請在目前的視窗重新選一次。',
        actorIdx);
    }
    const endTurnAfter = params?.endTurnAfter === true;
    const resolver = RESOLVERS.get(effectKey);
    // v6.010 中央 sanitize 閘:消毒 client selectedIids(去重/zone成員/validIids交集/夾maxCount)後才交 resolver。
    const _rawIids = Array.isArray(action.selectedIids) ? action.selectedIids : [];
    const _cleanIids = sanitizeSelectedIids(state, state.pendingSelection, action.selectedIids, pool);
    // ⭐⭐⭐ v6.175 真因修正②（保護**所有**client，含大量停在舊版的玩家）：
    //   client 送了東西、但**整批都被消毒掉**（沒有一個在 validIids／來源區裡），
    //   而卡面又要求至少選 1 ⇒ 這必然是錯位／版本落差／竄改，**絕不是「玩家選 0」**。
    //   v6.174 只做到「不留半套盤面」，但 pending 照樣關掉 ⇒ 玩家的每回合 1 次特性被白白吃掉。
    //   ⇒ 不執行、不關 pending、講清楚原因，讓玩家重選一次。
    //   ⚠ 必須有上限：本機 AI／舊 client 可能持續送不合法選擇，無條件保留 pending 會變死結。
    //     超過上限就退回舊行為（照常以空選擇解析）⇒ 任何情況下都不會軟鎖。
    // ⚠ Fable 5 審查：streak 必須綁在**這一個** pending 上，否則換 picker 時殘值會把保護額度吃掉。
    const _tokNow = state.pendingSelection.token;
    const _rejStreak = (state._rejectedResolveTok === _tokNow) ? (state._rejectedResolveStreak ?? 0) : 0;
    if (_rawIids.length > 0 && _cleanIids.length === 0
        && (state.pendingSelection.minCount ?? 0) >= 1
        && _rejStreak < RESOLVE_REJECT_STREAK_MAX) {
      return addLog(
        { ...state, _rejectedResolveStreak: _rejStreak + 1, _rejectedResolveTok: _tokNow },
        '⚠ 剛才那一次選擇對不上目前的選擇視窗（重複送出或畫面較舊），沒有生效 —— 請重新選一次。',
        actorIdx,
      );
    }
    // >>> v6523-empty-payload-gate
    // ⭐⭐v6.523（官方 Q&A 比對 R106：希嘉娜的信賴改附能量送空選擇＝「不移能量」被引擎接受）：
    //   **真正的空陣列**、卡面必選（minCount ≥ 1）、不是「取消整個動作」型、而且這個 pending 自己宣告的候選
    //   （params.validIids）至少還有一個在盤面上 ⇒ 這不是「玩家選 0」（UI 根本不給【不選】），
    //   是改過的 client／舊版／AI 後備送出來的 ⇒ 不執行、不關 pending，讓玩家重選。
    //   ⚠ 只管「有宣告 validIids」的已知資訊型 picker；牌庫搜尋（fail-to-find）、modal-choice（上一刀管）、
    //     分配型／排序型（payload 不是 iid 清單）一律不碰。
    //   ⚠ 候選全部不在了（validIids 過期）⇒ 放行：那時空選擇是玩家唯一的出口（UI 的「放棄」鈕）。
    //   ⚠ 同樣受 RESOLVE_REJECT_STREAK_MAX 上限保護 ⇒ 任何情況下都不會軟鎖。
    if (_rawIids.length === 0
        && (state.pendingSelection.minCount ?? 0) >= 1
        && !selectionAllowsCancel({ effectKey, allowCancel: params?.allowCancel === true })
        && pendingHasLiveDeclaredCandidates(state, state.pendingSelection)
        && _rejStreak < RESOLVE_REJECT_STREAK_MAX) {
      return addLog(
        { ...state, _rejectedResolveStreak: _rejStreak + 1, _rejectedResolveTok: _tokNow },
        '⚠ 這一步必須選擇，空的選擇沒有生效 —— 請在畫面上選一個。',
        actorIdx,
      );
    }
    // <<< v6523-empty-payload-gate
    // >>> v6543-under-min-gate
    // ⭐v6.543 少選閘（hand-discard／damage-distribute）：高級球只丟 0～1 張、奇異駭入只放回一部分指示物 ⇒ 不執行、不關 pending。
    //   「取消整個動作」型的空選擇照舊放行；同樣受 RESOLVE_REJECT_STREAK_MAX 上限保護 ⇒ 任何情況下都不會軟鎖。
    if (selectionUnderMinCount(state, state.pendingSelection, _cleanIids, pool)
        && !(_rawIids.length === 0 && selectionAllowsCancel({ effectKey, allowCancel: params?.allowCancel === true }))
        && _rejStreak < RESOLVE_REJECT_STREAK_MAX) {
      return addLog(
        { ...state, _rejectedResolveStreak: _rejStreak + 1, _rejectedResolveTok: _tokNow },
        `⚠ 這一步必須選滿 ${state.pendingSelection.minCount} 個，剛才的選擇數量不足，沒有生效 —— 請重新選擇。`,
        actorIdx,
      );
    }
    // <<< v6543-under-min-gate
    // >>> v6331-modal-choice-payload-gate
    // ⭐⭐⭐ v6.331 **modal-choice 的空／對不上任何選項的 payload，一律不執行、不關 pending。**
    //   玩家回報：「選擇為空（取消）時，卡片已經消耗掉了，盤面卻什麼都沒發生。」
    //   實跑重現（奇異時鐘 step2，胡地堆疊深度 2）：送空選擇 ⇒ pending 被關掉、
    //   胡地一層都沒退、奇異時鐘已經躺在棄牌區 —— 一張訓練家卡就這樣憑空蒸發。
    //   ⚠ 為什麼上面兩道閘都攔不到：modal-choice 在 `VALID_IIDS_GATE_EXEMPT` 名單裡
    //     （payload 是選項 id 不是 iid，必須原封放行），所以 `_cleanIids === _rawIids`；
    //     而 v6.175 的 reject 分支要求 `_rawIids.length > 0`，真正的空陣列直接穿過去。
    //   ⇒ 收斂到這一刀（判準在 selection-ui.ts 的純述詞，由 test-selection-ui 覆蓋）：
    //     只要這個 pending 還有選項可按，空／不合法的 payload 就原地退回、pending 留著讓玩家重選。
    //   ⚠ 沒有任何可選項時放行 —— 那時空 payload 是玩家唯一的出口（UI 的「放棄」鈕），
    //     擋下去會把「卡片白費」升級成「畫面鎖死」。
    //   ⚠ 同樣受 RESOLVE_REJECT_STREAK_MAX 上限保護 ⇒ 任何情況下都不會軟鎖。
    if (state.pendingSelection.type === 'modal-choice'
        && !modalChoicePayloadValid(state.pendingSelection.params, _rawIids)
        && _rejStreak < RESOLVE_REJECT_STREAK_MAX) {
      return addLog(
        { ...state, _rejectedResolveStreak: _rejStreak + 1, _rejectedResolveTok: _tokNow },
        '⚠ 剛才那一次選擇沒有對應到畫面上的任何選項，沒有生效 —— 請直接點選畫面上的選項。',
        actorIdx,
      );
    }
    // <<< v6331-modal-choice-payload-gate
    // >>> v6637-checkup-resolve
    // 順序必選且只能提交仍在選單中的單一效果；即使一般拒絕計數達上限也不吞步驟。
    if (effectKey === 'v6637-checkup-order') {
      const picked = _rawIids[0];
      const options = (params?.options ?? []) as { id: string }[];
      if (!state.pokemonCheckup || _rawIids.length !== 1
          || !options.some(o => o.id === picked)
          || !state.pokemonCheckup.remaining.some(s => s.id === picked)) return state;
      return runPokemonCheckup({ ...state, pendingSelection: undefined,
        _rejectedResolveStreak: undefined, _rejectedResolveTok: undefined }, pool, picked);
    }
    // <<< v6637-checkup-resolve
    // >>> v6684-energy-resolve-gate
    // 在清除視窗前驗證原始選擇。消毒不應把超過上限的選擇截成可付款的組合。
    if (effectKey === 'retreat-energy-discard' || effectKey === 'slither-flame-discard-pick') {
      const retreat = effectKey === 'retreat-energy-discard';
      const host = state.players[actorIdx].active;
      const chosen = host?.energyAttached.filter(e => _rawIids.includes(e.iid)) ?? [];
      const need = Number(retreat ? params?.retreatCost : params?.unitTarget);
      if (!host || _rawIids.length !== chosen.length || _cleanIids.length !== chosen.length || !energySelectionValid(
        chosen.map(energyUnitCounter(pool, state, actorIdx, host)), need, retreat ? 'necessary' : 'fixed',
      )) return state;
    }
    // <<< v6684-energy-resolve-gate
    // >>> v6686-hand-evolution-order-input
    if (effectKey === HAND_EVOLUTION_ORDER
      && (_rawIids.length !== 1 || !Array.isArray(params?.options)
        || !params.options.some(option => option?.id === _rawIids[0]))) return state;
    // <<< v6686-hand-evolution-order-input
    // >>> v6686-opponent-energy-resolve-gate
    if (params?.opponentEnergyReturn === true && !validateOpponentEnergyReturn(state, actorIdx, params, _rawIids, pool)) return state;
    // <<< v6686-opponent-energy-resolve-gate
    let newState: GameState = { ...state, pendingSelection: undefined, _rejectedResolveStreak: undefined, _rejectedResolveTok: undefined };
    if (resolver) {
      newState = resolver(newState, actorIdx, _cleanIids, params, pool);
    }
    // v4.898 重試徽章 — inline handler（無 regR 註冊；直接在此特判）
    // v5.165 重設計：modal popup 時 engine 已 rollback state（傷害未套）；玩家確認後
    //   才正式套用——符合 PTCG 「玩家先決定使否使用徽章再套傷害」精神。
    //   選 'keep'  → 用 stored coinFlips inject 給 regPre 重跑 ATTACK（產生相同 heads/damage）
    //   選 'retry' → 設 retryBadgeUsedThisTurn=true + 重跑 ATTACK（不 inject = 重新 random）
    //   兩條路徑都帶 _retryBadgeAlreadyAsked=true 避免末端再次 trigger modal（無限循環防護）。
    // >>> v6521-prevent-ko-order-resolve
    // ⭐v6.521 防止昏厥的處理順序：回到攻擊前、帶著選擇與剛才的擲幣結果重跑同一招（同重試徽章的 keep 路徑）。
    if (effectKey === 'v6521-prevent-ko-order') {
      const choice = action.selectedIids[0] === 'ability' ? 'ability' : 'tool';
      const preAttackState = params?.preAttackState as GameState | undefined;
      const originalAction = params?.originalAction as GameAction | undefined;
      const coinFlips = params?.coinFlips as string[] | undefined;
      if (preAttackState && originalAction && originalAction.type === 'ATTACK') {
        const reverted: GameState = {
          ...preAttackState,
          coinFlippedThisAttack: false,
          _machineGunLastFlips: undefined,
          _retryInjectedFlipsQueue: coinFlips && coinFlips.length ? [...coinFlips] : undefined,
        };
        const withLog = addLog(reverted, `🛡️ 持有者選擇：${choice === 'ability' ? '先處理特性' : '先處理道具'}`, actorIdx);
        return handlePlaying(withLog, { ...originalAction, _preventKoOrder: choice }, pool);
      }
    }
    // <<< v6521-prevent-ko-order-resolve
    if (effectKey === 'm5-retry-badge-decide') {
      const choice = action.selectedIids[0];
      const preAttackState = params?.preAttackState as GameState | undefined;
      const originalAction = params?.originalAction as Extract<GameAction, { type: 'ATTACK' | 'RESOLVE_SELECTION' }> | undefined;  // v5.326 ATTACK / v5.431 也收 RESOLVE_SELECTION（resolver 內擲幣重試）
      const coinFlips = params?.coinFlips as string[] | undefined;
      if (preAttackState && originalAction) {
        if (choice === 'keep') {
          // v5.262：把 inject 設到 state._retryInjectedFlipsQueue, flipCoinsWithLog 自己 consume.
          //   解決 v5.165/v5.257 「inline caller 沒 forward action._retryInjectedFlips 進 helper」的 bug.
          const injectedAction: GameAction = {
            ...originalAction,
            _retryInjectedFlips: coinFlips,  // legacy (v5.257 helper-based caller 仍 read)
            _retryBadgeAlreadyAsked: true,
          };
          const reverted: GameState = {
            ...preAttackState,
            coinFlippedThisAttack: false,
            _machineGunLastFlips: undefined,
            _retryInjectedFlipsQueue: coinFlips ? [...coinFlips] : undefined,  // v5.262 state queue
          };
          const flipsStr = (coinFlips ?? []).map((f, i) => `第${i + 1}次→${f}`).join('、');
          const withLog = addLog(reverted, `🎲 重試徽章：玩家選擇保留剛才擲硬幣結果（${flipsStr}），開始套用傷害`, actorIdx);
          return handlePlaying(withLog, injectedAction, pool);
        } else if (choice === 'retry') {
          // 消耗徽章 + 重新擲幣（不 inject = 走原 random path）+ 避免再次 trigger modal
          const revPlayers = [...preAttackState.players] as [PlayerState, PlayerState];
          revPlayers[actorIdx] = {
            ...revPlayers[actorIdx],
            retryBadgeUsedThisTurn: true,
          };
          const reverted: GameState = {
            ...preAttackState,
            players: revPlayers,
            coinFlippedThisAttack: false,
            _machineGunLastFlips: undefined,
          };
          const injectedAction: GameAction = {
            ...originalAction,
            _retryBadgeAlreadyAsked: true,
          };
          const withLog = addLog(reverted, '🎲 重試徽章：消除剛才擲硬幣結果，重新擲硬幣！', actorIdx);
          return handlePlaying(withLog, injectedAction, pool);
        }
      }
    }
    // v4.933：resolver 跑完後若 pendingSelection 為空但 chain queue 仍有東西
    //   → pop 一筆設為新 pendingSelection（continue 鏈式 resolve）。
    //   觸發 case：同一 ATTACK 內 TOOL_ON_DAMAGED + ATTACK_POST 各自開 pending，
    //   withPending 將後者排隊；玩家解完前者後接續處理後者。
    // >>> v6419-no-pop-after-gameover
    // ⭐v6.419（站長裁定）：終局之後**不再**把佇列裡的 picker 浮上檯面。
    //   先前終局後仍會浮出一個怎麼點都無效的 picker（applyActionImpl 開頭就
    //   `if (state.phase === 'game-over') return state`）⇒ 畫面上是一層點不掉的暗幕
    //   （被 .gameover-modal 的 z-index 9999 蓋住，只看得到暗幕）。
    //   ⚠ 佇列本身**刻意保留**：v6419-settle-queued-prizes 會在本次 action 末端
    //     讀它把未兌現的取獎賞結清，清空的動作由那裡負責。
    if (newState.phase === 'playing' && !newState.pendingSelection && newState.pendingChainQueue && newState.pendingChainQueue.length > 0) {
    // <<< v6419-no-pop-after-gameover
      newState = popPendingChain(newState, pool);   // ⭐v6.547 收斂成中央一份（審查 P3-1；settleOneOnDamaged 共用）
    }
    // v5.678：picker 收尾的招式自身丟能量 → 在 picker 鏈全部解完後補跑回力鏢/燃料火 revive（單一 helper）。
    if (!newState.pendingSelection && newState._pendingAttackEnergyRevive) {
      const _rv = newState._pendingAttackEnergyRevive;
      newState = reviveAttackDiscardedSpecialEnergy(newState, _rv.aIdx, _rv.boomIids, _rv.boomActiveIid, _rv.fuelIids, pool);
      newState = { ...newState, _pendingAttackEnergyRevive: undefined };
    }
    // >>> v6490-drain-resolve-end
    // ⭐⭐⭐v6.490：招式效果的選擇視窗鏈全部解完 ⇒ 結算延後的昏厥（必須在下面的 sanityKOSweep 之前）。
    newState = settlePendingOnDamaged(newState, pool);   // ⭐v6.533 受傷觸發先結算（反擊 → 攻擊方昏厥 → 防守方昏厥）
    newState = drainPendingAttackKo(newState, pool);
    newState = drainPendingEffectKo(newState, pool);   // ⭐v6.549 v6549-drain-effect-ko
    // <<< v6490-drain-resolve-end
    // >>> v6362-return-hand-after-prize
    // ⭐⭐ v6.362 站長裁定 A-1：賽富豪｜歡慶「獲得2張獎賞卡。**然後**，將自己的手牌全部放回
    //   牌庫並重洗。」取獎時若有正面朝上的獎賞卡，addPendingPrize 會開 take-prize-choose
    //   逐張 picker ⇒「洗手牌」要等整條 picker 鏈解完才做。
    //   ⚠ 位置與判準**逐字比照上面 v5.678 那一段**（同一個「!pendingSelection ⇒ 補跑待辦 ⇒
    //     清旗標」形狀），不另開第二種跨 picker 延後機制。
    //   ⚠ 若取獎當下就分出勝負（取完最後一張獎賞獲勝）則不洗牌 —— 與 m6a_wave5 同步路徑的
    //     `if (s.phase === 'game-over') return s;` 同一條判準；但旗標**照樣清掉**，不留殘留。
    if (!newState.pendingSelection && newState._pendingReturnHandToDeck) {
      const _rh = newState._pendingReturnHandToDeck;
      if (newState.phase !== 'game-over') {
        newState = addLog(newState, `${_rh.label}：將自己的手牌全部放回牌庫並重洗`, _rh.aIdx);
        newState = returnHandToDeck(newState, _rh.aIdx);
      }
      newState = { ...newState, _pendingReturnHandToDeck: undefined };
    }
    // <<< v6362-return-hand-after-prize
    // 若為招式觸發的互動效果，解決後進入回合結束（不再有連鎖 pendingSelection 時才設）
    if (endTurnAfter && !newState.pendingSelection) {
      newState = { ...newState, turnPhase: 'end' };
    }
    // v2.132：resolver 也可能 leave zombie（damage ≥ HP 卻沒移到棄牌）— sanity sweep 對手側
    newState = sanityKOSweep(newState, actorIdx, pool);
    newState = tryPromoteToMainForFestival(newState, pool);
    // v5.419 保險絲：保證每次 RESOLVE_SELECTION 讓 log.length 嚴格遞增。線上防舊快照守衛以
    //   log.length 為單調時鐘且只擋「嚴格較短」；多段 picker 若某步 resolver 只開下一個 pending
    //   而沒加 log（post 與 pre 等長），等長舊快照會溜過守衛覆蓋掉剛選好的狀態 → 玩家「按確定後
    //   沒選到」。補一筆 marker 確保時鐘前進，根除整類等長覆蓋（線上 picker 選取被吃掉）。
    if (newState.log.length === _resolvePreLogLen) {
      newState = addLog(newState, newState.pendingSelection ? '（繼續選擇下一步）' : '（選擇已套用）', actorIdx);
    }
    // v5.431：resolver 內擲幣的重試徽章 check（ATTACK 末端看不到 resolver 階段才設的 coinFlippedThisAttack）。
    //   只在「本次 resolve 才擲幣」(非 ATTACK 階段殘留) + 攻擊者無屬性 + 附重試徽章 + 未用過 + 無後續 pending 時觸發。
    //   revert 回 pre-resolve（含原 picker pending），開 m5-retry-badge-decide modal；decide handler 會重跑此 RESOLVE_SELECTION。
    if (
      newState.coinFlippedThisAttack === true
      && !_coinFlippedBeforeResolve
      && action._retryBadgeAlreadyAsked !== true
      && !newState.pendingSelection
      && !isToolsJammed(newState, pool)
    ) {
      const _rbInst = newState.players[actorIdx].active;
      const _rbCard = _rbInst ? pool.get(_rbInst.cardId) : undefined;
      const _rbHasBadge = !!_rbInst && getAllAttachedTools(_rbInst).some(t => pool.get(t.cardId)?.name === '重試徽章');
      if (_rbInst && _rbHasBadge && !newState.players[actorIdx].retryBadgeUsedThisTurn) {
        // >>> v6402-retry-badge-resolver
        // ⭐v6.402「附有這張卡的【無】寶可夢」＝場上**有效**屬性（中央述詞）。
        if (!fieldPokemonHasType(newState, actorIdx, _rbInst, pool, 'Colorless')) {
        // <<< v6402-retry-badge-resolver
          newState = addLog(newState, `🎒 重試徽章：附在 ${_rbCard?.name ?? '?'}（非【無】屬性）→ 本次效果不觸發 (卡面僅對【無】屬性寶可夢生效)`, actorIdx);
        } else {
          const _rbFlips = newState._machineGunLastFlips ?? [];
          let _rev: GameState = { ..._preResolveStateForRetry, coinFlippedThisAttack: false, _machineGunLastFlips: undefined };
          _rev = addLog(_rev, '🎲 重試徽章：本次擲硬幣可重擲，請選擇', actorIdx);
          newState = {
            ..._rev,
            pendingSelection: {
              type: 'modal-choice', actorIdx, sourcePlayerIdx: actorIdx,
              minCount: 1, maxCount: 1,
              effectKey: 'm5-retry-badge-decide',
              params: {
                label: '重試徽章',
                preAttackState: _preResolveStateForRetry,
                originalAction: action,
                coinFlips: _rbFlips,
                attackName: (typeof params?.attackName === 'string' ? params.attackName : '招式'),
                options: [
                  { id: 'keep', text: '✅ 不重擲（使用剛才擲硬幣結果，套用效果）' },
                  { id: 'retry', text: '🔄 重擲（消除剛才擲硬幣結果，重新擲硬幣）— 本回合 1 次' },
                ],
              },
            },
          };
        }
      }
    }
    return newState;
  }

  // ── 從手牌打出基礎寶可夢到備戰區 ─────────────────────────────────────────
  if (action.type === 'PLAY_BASIC') {
    if (state.turnPhase !== 'main') return state;
    // v2.136 零之大空洞：場上有太晶寶可夢時上限可達 8
    if (attacker.bench.length >= getBenchLimit(state, aIdx, pool)) return state;
    const hIdx = attacker.hand.findIndex(c => c.iid === action.iid);
    if (hIdx < 0) return state;
    const inst = attacker.hand[hIdx];
    const card = pool.get(inst.cardId);
    if (!isBasicPokemonCard(card)) return state;
    // v2.997 海豚俠ex｜全能靈魂 — 「這張卡只可依據海豚俠的特性『全能變身』放置於場上」
    //   block 從手牌正常 PLAY_BASIC（全能變身另路徑放上場時不會走此 handler）
    // v3.01 Wave 3 — 火箭隊的阿柏怪｜瞪眼效用：對手戰鬥場有 → 我方擁有特性的寶可夢
    //   （『火箭隊的』除外）不能從手牌放置於場上（PLAY_BASIC 路徑）
    // ⭐ v6.228 收斂：兩個 gate 走中央述詞 getHandPlacementBlockReason —— 與 EVOLVE／
    //   getHandActivatableAbilities／getPlayableBasics／getEvolvableTargets 同一份，
    //   禁各寫一份（USE_HAND_ABILITY 路徑漏接瞪眼效用就是各寫一份造成的漂移）。
    const _handPlaceBlock = getHandPlacementBlockReason(state, aIdx, card, pool);
    if (_handPlaceBlock === '全能靈魂') {
      return addLog(state,
        `${attacker.name} 的 ${cardLink(inst.iid, card.name)} 因「全能靈魂」效果，無法從手牌放上場（只能由「全能變身」放置）`,
        aIdx);
    }
    if (_handPlaceBlock === '瞪眼效用') {
      return addLog(state,
        `${attacker.name} 的 ${cardLink(inst.iid, card.name)} 因對手「瞪眼效用」效果，無法從手牌放置於場上`, aIdx);
    }

    // Bug fix (#17 擔架): 從手牌放出時清除任何殘留的戰鬥狀態
    // (正常流程不應有殘留，但若卡片曾透過擔架從棄牌取回，防禦性清除)
    // v5.993：改 toBareCard 白名單裸化 — 原黑名單漏 abilityUsedThisTurn/cantAttackThisTurn/
    //   healedThisTurn/各 immune* 旗標(擔架/回手類取回的卡帶 stale 旗標重打會外洩)。
    const placed = { ...toBareCard(inst), justPlaced: true, playedFromHand: true };
    attacker.hand = attacker.hand.filter((_, i) => i !== hIdx);
    attacker.bench = [...attacker.bench, placed];
    players[aIdx] = attacker;
    let afterPlace = addLog(
      { ...state, players },
      `${attacker.name} 將 ${cardLink(placed.iid, card.name)} 放到備戰區`,
      aIdx
    );
    // 觸發「放到備戰區」特性（例：喵喵ex｜殺手鐧捕捉）
    // 火箭隊的監視塔：【無】屬寶可夢的特性全部消除，跳過此觸發
    const placeFn = BENCH_PLACE_TRIGGERS.get(card.name);
    // v5.524：鐵荊棘ex 初始化也消除「放到備戰即觸發」型特性（規則寶可夢，未來除外）
    // v6.089：補接中央述詞 isAbilityHolderEffective —— 此處原本只手刻 監視塔／初始化 兩個來源，
    //   其他「特性被消除」來源（暗夜羽擊、黏著束縛、傳說的熔岩洞…）完全看不到，屬與 v6.088 同型的漏接。
    const _placeAbName = card.abilities?.[0]?.name;
    const _placeEff = !_placeAbName || isAbilityHolderEffective(afterPlace, placed, card, aIdx, _placeAbName, 'bench', pool);
    if (placeFn && _placeEff && !isColorlessAbilityBlocked(afterPlace, card, pool) && !isInitializeBlocking(afterPlace, placed, pool, aIdx, 'bench')) {
      afterPlace = placeFn(afterPlace, aIdx, pool);
    }
    // v5.866：險惡廢墟改走 applyAction 出口中央偵測(applyRuggedRuinsBenchPlace),此處不再呼叫
    // v2.320：自動提示「從手牌放置於備戰區時」的特性（如殺手鐧捕捉、狂挖等）
    // v3.76：火箭隊的監視塔在場時，【無】寶可夢的 on-play 特性也要被消除（喵喵ex 殺手鐧捕捉等）
    if (!isColorlessAbilityBlocked(afterPlace, card, pool)) {
      afterPlace = promptPlayAbilities(afterPlace, aIdx, card, placed, pool, false);
    }
    return afterPlace;
  }

  // ── v2.187 化石 Item 作為基礎寶可夢上場 ─────────────────────────────────
  // 規則：化石卡（FOSSIL_ITEM_NAMES）打到備戰區，視為 HP60【無】基礎寶可夢。
  // Leon 確認：險惡廢墟 / bench-place trigger 會觸發、可附 Tool/能量、被 KO 給 1 張獎賞。
  if (action.type === 'PLAY_FOSSIL') {
    if (state.turnPhase !== 'main') return state;
    if (attacker.bench.length >= getBenchLimit(state, aIdx, pool)) return state;
    const hIdx = attacker.hand.findIndex(c => c.iid === action.iid);
    if (hIdx < 0) return state;
    const inst = attacker.hand[hIdx];
    const card = pool.get(inst.cardId);
    if (!isFossilItemCard(card)) return state;
    // v4.936：化石卡是 Item — 必須通過所有 Item 鎖 check（與 PLAY_TRAINER Item 分支同條件）
    //   a. attacker.cantPlayItemThisTurn — 含羞苞癢癢花粉 / 吼叫尾ex 絕叫 / 電蜘蛛ex 雷擊石
    if (attacker.cantPlayItemThisTurn) {
      return addLog(state,
        `${attacker.name} 本回合無法從手牌使出物品卡（化石不可使出）`, aIdx);
    }
    //   b. 對手戰鬥場 威迫目光（班基拉斯特性）— 未被消除時擋 Item
    //   v5.222：改用 hasAbilityOnActive helper (cover 招式版+passive 暗夜羽擊，Rule 18)
    if (hasAbilityOnActive(state, (1 - aIdx) as 0 | 1, pool, '威迫目光')) {
      return addLog(state,
        `${attacker.name} 因對手「威迫目光」效果，無法從手牌使出化石（物品卡）`, aIdx);
    }
    //   c. v3.821：對手戰鬥場 海之詛咒（胖嘟嘟ex特性）— 鎖物品
    //      卡面：「對手無法從手牌使出『物品』卡」— 化石 Item 屬於物品卡
    if (isOppItemPlayBlocked(state, aIdx, pool)) {
      return addLog(state,
        `${attacker.name} 因對手「海之詛咒」效果，無法從手牌使出化石（物品卡）`, aIdx);
    }

    // >>> v6356-tremor-punch-play-fossil
    // ⭐v6.356 撼盪拳：化石在手牌中視為「物品」卡 ⇒ 也是「從手牌使出訓練家卡」。
    //   位置：所有物品鎖檢查（cantPlayItemThisTurn／威迫目光／海之詛咒）之後、卡片離手之前。
    {
      const _tp = tremorPunchTrainerGate(state, aIdx, inst, card!.name);
      if (_tp.blocked) return _tp.state;
      state = _tp.state;
    }
    // <<< v6356-tremor-punch-play-fossil
    // v5.993：化石上場也 toBareCard 白名單裸化(原完全未清 — 被回收重打會殘留 damage/旗標)。
    const placed: CardInstance = { ...toBareCard(inst), justPlaced: true, fossilOnField: true, playedFromHand: true };
    attacker.hand = attacker.hand.filter((_, i) => i !== hIdx);
    attacker.bench = [...attacker.bench, placed];
    players[aIdx] = attacker;
    let afterPlace = addLog(
      { ...state, players },
      `${attacker.name} 將 ${card!.name} 作為【基礎】寶可夢放到備戰區（HP60／【無】）`,
      aIdx
    );
    // 化石上場 = 寶可夢上場;v5.866 險惡廢墟改走 applyAction 出口中央偵測,此處不再呼叫
    return afterPlace;
  }

  // ── v2.187 化石自主丟棄（場上化石 → 棄牌區，非昏厥）────────────────────
  // 規則：自己回合 main phase 可走此 action 把場上化石丟掉。對手不抽獎賞。
  // 若被丟棄的是戰鬥場 → 必須從備戰補 1 隻（走 SEND_NEW_ACTIVE pending 流程）。
  if (action.type === 'DISCARD_FOSSIL') {
    if (state.turnPhase !== 'main') return state;
    // 戰鬥場
    if (attacker.active?.iid === action.iid && attacker.active.fossilOnField) {
      const card = pool.get(attacker.active.cardId);
      const fossilName = card?.name ?? '化石';
      // 把化石（含附加的能量、道具）整組丟棄
      const discardEntries: CardInstance[] = [
        { ...attacker.active, fossilOnField: undefined, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined,
          energyAttached: [], toolAttached: undefined, extraTools: [] },
        ...attacker.active.energyAttached,
        ...getAllAttachedTools(attacker.active),
      ];
      attacker.discard = [...attacker.discard, ...discardEntries];
      attacker.active = null;
      players[aIdx] = attacker;
      // active=null 時 UI 會自動偵測並彈備戰選擇器（同昏厥後補位流程，但無獎賞）
      return addLog({ ...state, players },
        `${attacker.name} 將戰鬥場的 ${fossilName} 丟棄到棄牌區（非昏厥）`, aIdx);
    }
    // 備戰
    const bIdx = attacker.bench.findIndex(b => b.iid === action.iid && b.fossilOnField);
    if (bIdx < 0) return state;
    const benchInst = attacker.bench[bIdx];
    const benchCard = pool.get(benchInst.cardId);
    const fossilName = benchCard?.name ?? '化石';
    const discardEntries: CardInstance[] = [
      { ...benchInst, fossilOnField: undefined, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined,
        energyAttached: [], toolAttached: undefined, extraTools: [] },
      ...benchInst.energyAttached,
      ...getAllAttachedTools(benchInst),
    ];
    attacker.discard = [...attacker.discard, ...discardEntries];
    attacker.bench = attacker.bench.filter((_, i) => i !== bIdx);
    players[aIdx] = attacker;
    return addLog({ ...state, players },
      `${attacker.name} 將備戰區的 ${fossilName} 丟棄到棄牌區（非昏厥）`, aIdx);
  }

  // ── 進化 ──────────────────────────────────────────────────────────────────
  if (action.type === 'EVOLVE') {
    if (state.turnPhase !== 'main') return state;
    // Wave 39：玩家級進化鎖（例：青銅鐘｜進化妨礙者）
    if (attacker.cantEvolveThisTurn) return state;

    // 在手牌找進化卡
    const evoHIdx = attacker.hand.findIndex(c => c.iid === action.toIid);
    if (evoHIdx < 0) return state;
    const evoInst = attacker.hand[evoHIdx];
    const evoCard = pool.get(evoInst.cardId);
    if (!evoCard || evoCard.supertype !== 'Pokemon' || !evoCard.evolvesFrom) return state;
    // v5.341 海豚俠ex｜全能靈魂 — 「這張卡只可依據海豚俠的特性『全能變身』放置於場上」。
    //   EVOLVE 路徑也要擋（原本只 PLAY_BASIC 擋；海豚俠ex evolvesFrom=波普海豚 → 會被當一般進化目標）。
    // v3.01 Wave 3 — 火箭隊的阿柏怪｜瞪眼效用：對手戰鬥場有 → 我方擁有特性的寶可夢
    //   （『火箭隊的』除外）不能從手牌進化放置於場上（EVOLVE 路徑）
    // ⭐ v6.228 收斂：與 PLAY_BASIC 同一份中央述詞。
    const _evoPlaceBlock = getHandPlacementBlockReason(state, aIdx, evoCard, pool);
    if (_evoPlaceBlock === '全能靈魂') {
      return addLog(state,
        `${attacker.name} 的 ${evoCard.name} 因「全能靈魂」效果，無法以一般進化放上場（只能由「全能變身」放置）`, aIdx);
    }

    if (_evoPlaceBlock === '瞪眼效用') {
      return addLog(state,
        `${attacker.name} 的 ${evoCard.name} 因對手「瞪眼效用」效果，無法從手牌放置於場上（進化）`, aIdx);
    }

    // 在場上（出場或備戰）找基底
    let basePoke: CardInstance | null = null;
    let isActive = false;
    if (attacker.active?.iid === action.fromIid) {
      basePoke = attacker.active; isActive = true;
    } else {
      basePoke = attacker.bench.find(c => c.iid === action.fromIid) ?? null;
    }
    if (!basePoke) return state;
    const baseCard = pool.get(basePoke.cardId);
    if (!baseCard) return state;
    // ⭐⭐⭐ v6.257 收斂：三種「特性型」進化時序豁免（提升進化 / 刺激進化 / 鬥志戰吼）
    //   全部由中央閘 getEvolveTimingBypass 產生，UI 端 getEvolvableTargets 用同一支。
    //   舊碼在這裡手刻 `baseCard.name === '勒克貓'` ⇒ 沒有特性的【MC 245/742】
    //   與【SV6 040/101】也拿到鬥志戰吼（站長回報的 bug）。
    const _oppActiveEarly = state.players[1 - aIdx as 0 | 1]?.active;
    const _oppActiveCardEarly = _oppActiveEarly ? pool.get(_oppActiveEarly.cardId) : undefined;
    const _oppIsExEarly = isPokemonExCard(_oppActiveCardEarly);   // ⭐v6.403 收斂
    const _evoBypass = getEvolveTimingBypass(state, aIdx, basePoke, baseCard, isActive, _oppIsExEarly, pool);
    const hasPushEvolveAbility = _evoBypass.push;
    const hasShellinkBypassFirst = _evoBypass.shellink;
    const hasFightingHowlEarly = _evoBypass.fightingHowl;
    if (state.isFirstTurn && !hasPushEvolveAbility && !hasShellinkBypassFirst && !hasFightingHowlEarly) return state; // 第一回合不能進化
    // v2.102 活力森林（Stadium）— 雙方的所有【草】寶可夢就算在剛使出的回合也可進化成【草】寶可夢。
    //   自己最初回合例外。
    // v2.110：bypass 不只 justPlaced，也 bypass evolvedThisTurn — 允許同回合連鎖進化
    //   整條草進化鏈（例：菊草葉→月桂葉→大竺葵 一回合打完）。只要草→草、活力森林在場。
    // v3.877：state.turn 只在後攻方 END_TURN 才 +1，所以 state.turn===1 同時涵蓋雙方第 1 動作回合。
    //   原本只依賴 state.isFirstTurn gate（只擋先攻方第 1 動作回合）— 後攻方第 1 動作回合 isFirstTurn=false，
    //   bypass 仍會啟動。改加 state.turn > 1 才正確實現「雙方各自最初回合除外」。
    const stadiumName = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
    // ⭐ v6.207：「雙方的所有【草】寶可夢…也可進化成【草】寶可夢」——
    //   base 是**場上**那隻 ⇒ 走中央有效屬性述詞（狠辣椒ex 在場上是【草】＋【火】）；
    //   evoCard 還在**手牌** ⇒ 維持印刷屬性（雙重屬性卡面寫「只要這隻寶可夢在場上」）。
    const vigorousForestException = stadiumName === '活力森林' &&
      hasEffectivePokemonType(state, aIdx, basePoke, baseCard, pool, 'Grass') && evoCard.pokemonType === 'Grass' &&
      state.turn > 1;
    const hasFightingHowl = hasFightingHowlEarly;
    // v2.997 小嘴蝸 / 蓋蓋蟲｜刺激進化 — 自方場上有 partner 時 bypass isFirstTurn + justPlaced + evolvedThisTurn
    // ⭐ v6.257：原本在這裡**第二次**呼叫 hasShellinkEvolveBypass（同 state 同參數、同值），
    //   收斂成重用上方 getEvolveTimingBypass 的結果 ⇒ 行為不變、每次 EVOLVE 少一次掃場。
    const hasShellinkBypass = hasShellinkBypassFirst;
    // v2.997 isFirstTurn gate 也補入 bypass（line 1658 上方已 return state，此處重新補放行）
    // — 改寫 line 1658 的 gate 較危險；採用「在 line 1674 的 justPlaced gate 加 bypass」
    //   並讓 line 1658 的 isFirstTurn gate 額外考量本特性。
    if ((basePoke.justPlaced || basePoke.evolvedThisTurn) && !vigorousForestException && !hasPushEvolveAbility && !hasFightingHowl && !hasShellinkBypass) return state;
    // ⭐⭐⭐ v6.203：進化來源比對收斂到中央述詞 canEvolveFromHandOnto。
    //   舊碼用 sameEvoName（會把「伊布ex」正規化成「伊布」）⇒ 任何伊布ex 都能直接進化成
    //   葉伊布/葉伊布ex，連沒有【虹色DNA】的伊布ex（M-P-J 172/M-P）也能 —— 站長裁定：
    //   有【虹色DNA】才可以，沒有就不行。虹色DNA 的例外現在真的生效（且會判特性是否被消除）。
    if (!canEvolveFromHandOnto(state, aIdx, basePoke, baseCard, evoCard, pool)) return state;

    // 進化：繼承傷害、能量、寶可夢道具；進化鏈堆疊保留被進化掉的 CardInstance（裸殼，附加物轉給頂層）
    // v2.260 Bug #2 修：PDF §I-A-05「進化後特殊狀態全部消除」 — 不再繼承 basePoke.status。
    //   spread `...evoInst` 後 status / secondaryStatus / 跨回合 flag（cantRetreatNextTurn /
    //   damageReduceNextHit / cantAttackThisTurn 等）皆從 evoInst（新進化卡）繼承 default
    //   undefined，等同於「特殊狀態與招式效果全部消除」。
    const prevStack = basePoke.evolvedFromStack ?? [];
    // v4.20：baseBare 是 evolvedFromStack 的歷史記錄項，**不應帶 transient turn flags**。
    //   原 `...basePoke` spread 會把 justPlaced / evolvedThisTurn / playedFromHand /
    //   movedToActiveThisTurn / cantAttackThisTurn / abilityUsedThisTurn / status 等
    //   帶到 chain entry → UI 點放大鏡看 chain link 時錯誤顯示「🆕 本回合才打出」等標籤。
    //   chain entry 只需基本識別欄位（iid / cardId / damage=0 / 清空附加）。
    const baseBare: CardInstance = {
      // evolvedFromStack 裡保存的是「下層卡片實體」，不能與場上的頂層寶可夢共用 iid。
      // 否則 KO/退化/回收後，手牌或牌庫會出現不同卡名但相同 iid，EVOLVE/USE_ABILITY 會錯抓。
      iid: `${basePoke.iid}_base_${basePoke.cardId}_${Math.random().toString(36).slice(2, 8)}`,
      cardId: basePoke.cardId,
      damage: 0,                              // 進化鏈 entry 不保留 damage（保留在頂層 evolved）
      energyAttached: [],
      toolAttached: undefined, extraTools: [],
      evolvedFromStack: undefined,            // 避免遞迴巢狀
      // 注意：所有 transient turn flags（justPlaced/evolvedThisTurn/playedFromHand/
      //   movedToActiveThisTurn/cantAttackThisTurn/abilityUsedThisTurn/status/...）皆不帶
    };
    // v3.77 暈眩山谷（Stadium）— 進化/退化時，【混亂】狀態不會恢復
    //   卡面：「雙方的【混亂】的寶可夢，就算進化・退化，【混亂】也不會恢復。」
    //   只保留 'confused'，其他狀態（睡眠/麻痺/中毒/灼傷）依 PTCG 規則進化即消除。
    const stadiumNameDaze = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
    const preserveConfusion = stadiumNameDaze === '暈眩山谷' && basePoke.status === 'confused';
    const evolved: CardInstance = {
      // v5.993：evoInst 先 toBareCard 白名單裸化 — 進化卡可能從「場上(用過特性/帶旗標)→棄牌→
      //   回牌庫→回手」而來，直接 spread 會繼承 stale abilityUsedThisTurn 等 transient 旗標
      //   (實例:第二隻黑夜魔靈進化當回合咒詛炸彈被擋)。與 _shared buildEvolvedInstance 同步修。
      ...toBareCard(evoInst),
      // 保留場上寶可夢的 iid 作為「這隻寶可夢」的穩定身份。
      // 若使用手牌進化卡的 iid，退化/回牌庫後再進化可能讓場上兩隻寶可夢共享 iid，
      // 造成 USE_ABILITY / 選擇目標等 action 錯抓到另一隻寶可夢。
      iid: basePoke.iid,
      damage: basePoke.damage,
      energyAttached: basePoke.energyAttached,
      toolAttached: basePoke.toolAttached,
      extraTools: basePoke.extraTools,
      // v2.260 Bug #2：不再寫 `status: basePoke.status` — 進化後特殊狀態必須消除（PDF §I-A-05）
      // v3.77：暈眩山谷例外 — 若 base 為【混亂】且場上有此 stadium，保留混亂狀態
      ...(preserveConfusion ? { status: 'confused' as const } : {}),
      evolvedFromIid: basePoke.iid,
      evolvedFromStack: [...prevStack, baseBare],
      evolvedThisTurn: true,
      justPlaced: false,
      // v3.998：清掉 fossilOnField 標籤 — 化石進化成 Stage1 寶可夢後（如陳舊的鰭之化石 → 冰雪龍），
      //   該 inst 已是真寶可夢，不再是化石。否則 UI 把進化後的寶可夢仍當化石處理，
      //   會影響進化判定（冰雪龍 → 冰雪巨龍 無法進化）+ 顯示「🦴 丟棄化石」按鈕（誤丟）。
      fossilOnField: false,
    };

    attacker.hand = attacker.hand.filter((_, i) => i !== evoHIdx);
    if (isActive) {
      attacker.active = evolved;
    } else {
      attacker.bench = attacker.bench.map(c => c.iid === action.fromIid ? evolved : c);
    }
    players[aIdx] = attacker;
    const afterEvolve = addLog(
      { ...state, players },
      `${attacker.name} 的 ${cardLink(evolved.iid, baseCard.name)} 進化為 ${cardLink(evolved.iid, evoCard.name)}！`,
      aIdx
    );
    // >>> v6686-normal-hand-evolution
    return finishHandEvolution(afterEvolve, aIdx, evoCard, evolved, pool, 'normal');
    // <<< v6686-normal-hand-evolution
  }

  // ── 撤退 ──────────────────────────────────────────────────────────────────
  if (action.type === 'RETREAT') {
    if (state.turnPhase !== 'main') return state;
    if (attacker.retreatedThisTurn) return state;
    if (!attacker.active) return state;
    // v2.187：化石卡卡面明確「無法撤退」
    if (attacker.active.fossilOnField) return state;
    // 睡眠和麻痺時無法撤退
    if (attacker.active.status === 'asleep' || attacker.active.status === 'paralyzed') return state;
    // 招式效果「下個對手回合無法撤退」— cantRetreatNextTurn flag（v1.62）
    if (attacker.active.cantRetreatNextTurn) return state;
    // v2.174 霍米加的演奏 — 對手玩家在我方下個回合的中毒寶可夢無法撤退
    // 套用點：actor 自己的 cantRetreatIfPoisonedThisTurn + active 中毒（含 secondaryStatus）→ 阻擋
    if (homikaPoisonRetreatLocked(state, aIdx as 0 | 1, pool)) return state;   // ⭐v6.532 中央判準（含緊張感等免疫）

    // v2.360 黏美龍｜黏滑失足 — 對手場上有此特性，撤退前擲幣，反面撤退失敗
    // 規則：「這個特性的效果不會重複」— 只要至少 1 隻黏美龍有此特性即觸發，不疊加。
    {
      // ⭐v6.145：同一輪 audit 的鄰居缺口 —— 這裡只查「卡上印了黏滑失足」，
      //   沒問特性此刻有沒有被消除（初始化／監視塔／熔岩洞／暗夜羽擊／黏著束縛）。
      //   黏美龍是 Stage2 進化寶可夢 → 傳說的熔岩洞在場時特性應消失，原本卻照樣擲幣擋撤退。
      const hasStickFoot = [
        ...(defender.active ? [{ inst: defender.active, loc: 'active' as const }] : []),
        ...defender.bench.map(b => ({ inst: b, loc: 'bench' as const })),
      ].some(({ inst, loc }) => {
        const cc = pool.get(inst.cardId);
        if (!cc?.abilities?.some(a => a.name === '黏滑失足')) return false;
        return isAbilityHolderEffective(state, inst, cc, dIdx, '黏滑失足', loc, pool);
      });
      if (hasStickFoot) {
        const r = flipCoinsWithLog(state, 1, '黏滑失足', aIdx);
        if (!r.heads) {
          // v5.638：反面撤退失敗，但仍消耗「本回合撤退」→ 不可重按再擲（修無限重擲 exploit：
          //   原本反面直接 return 未設 retreatedThisTurn，玩家可一直按撤退一直擲到正面）。
          const failSt = addLog(r.state, '黏滑失足：反面 → 撤退所需能量不丟棄，不進行互換', aIdx);
          const fp = [...failSt.players] as [PlayerState, PlayerState];
          fp[aIdx] = { ...fp[aIdx], retreatedThisTurn: true };
          return { ...failSt, players: fp };
        }
        state = r.state; // 正面：繼續正常撤退流程
      }
    }
    if (attacker.bench.length === 0) return state;

    const bIdx = attacker.bench.findIndex(c => c.iid === action.newActiveIid);
    if (bIdx < 0) return state;

    const activeCard = pool.get(attacker.active.cardId);
    // v5.473：撤退費收斂到中央 computeActiveRetreatCostFor（道具/特殊能量/重力之玉/天空徑線/
    //   競技場/ABILITY_RETREAT_MOD/鼓擊 全在中央一處算；改撤退費修正只改中央即可，免漏修）。
    const retreatCost = computeActiveRetreatCostFor(state, aIdx, pool);
    // v2.69：撤退成本用「能量單位」比對，不是卡片張數。火箭隊能量 1 張 = 2 units。
    // v2.108：傳 state+aIdx 讓大竺葵繁茂套上（基本【草】能量 = 2 units）。
    if (totalEnergyUnits(attacker.active.energyAttached, pool, state, aIdx, attacker.active) < retreatCost) return state;

    // v2.63：若撤退需丟 ≥1 個能量，且附加能量包含多種屬性（或不同單位結構的特殊能量），
    // 開 pendingSelection 讓玩家選要丟哪幾個能量；否則沿用自動丟棄。
    // 判定「多屬性」：以每張能量的 type signature（sort 後 join）做 set，size ≥ 2 才問。
    // v2.69：即使單一屬性，只要有多單位能量（火箭隊能量）混合單單位能量，仍需問玩家。
    if (retreatCost > 0 && attacker.active.energyAttached.length > 0) {
      // ⭐v6.683 判準收斂到中央 energyChoiceSignature（撤退與「選擇 N 個自身能量丟棄」的招式共用，Rule 38）
      const typeSig = (iid: string): string => {
        const inst = attacker.active!.energyAttached.find(e => e.iid === iid);
        return inst ? energyChoiceSignature(inst, pool) : '';
      };
      const sigs = new Set(attacker.active.energyAttached.map(e => typeSig(e.iid)));
      // >>> v6683-retreat-all-forced
      // ⭐v6.683（審查 P3-4）：唯一合法的選法就是「全部丟」（拿掉任何一張就付不起）⇒ 不用問，下面自動全丟
      const _forcedAll = energyDiscardForcedAll(attacker.active.energyAttached, retreatCost, pool, state, aIdx, attacker.active);
      // <<< v6683-retreat-all-forced
      if (sigs.size >= 2 && !_forcedAll) {
        return {
          ...state,
          pendingSelection: {
            type: 'active-energy-discard',
            actorIdx: aIdx,
            sourcePlayerIdx: aIdx,
            // v2.69：改為 units-aware — minCount/maxCount 僅控制卡片張數邊界，
            // 實際「總單位數 ≥ retreatCost」由 UI selectionValid 檢查 params.retreatCost。
            // v5.140：maxCount 改 min(attached.length, retreatCost) — Wilson 反應
            //   picker label「選 1~2 張」+「已選 2」誤導（呱呱泡蛙 retreatCost=1）。
            //   修法精確：最壞情況每張 1 unit，最多需 retreatCost 張，限 attached 上限。
            //   selectionValid (v3.823 essential check) 仍會嚴格擋多丟，但 label 不再誤導。
            minCount: 1,
            maxCount: Math.min(attacker.active.energyAttached.length, retreatCost),
            effectKey: 'retreat-energy-discard',
            params: { newActiveIid: action.newActiveIid, retreatCost },
          },
        };
      }
    }

    // >>> v6684-retreat-energy-auto
    // 自動支付與確認視窗採同一份單位計算。免費撤退不丟能量。
    const activeForRetreat = attacker.active;
    const paid = pickFewestEnergyCards(activeForRetreat.energyAttached, retreatCost,
      energyUnitCounter(pool, state, aIdx, activeForRetreat));
    const paidIds = new Set(paid.map(e => e.iid));
    const discardE = activeForRetreat.energyAttached.filter(e => paidIds.has(e.iid));
    const keepE = activeForRetreat.energyAttached.filter(e => !paidIds.has(e.iid));
    // <<< v6684-retreat-energy-auto
    // v2.08：撤退回備戰時清除狀態旗標（灼傷/中毒/睡眠/混亂/麻痺 以及
    // 「離開戰鬥場前不能再用」類招式鎖），符合 PTCG 官方規則。
    const retreatingPoke = clearActiveEffects({ ...attacker.active, energyAttached: keepE });
    // Session 34：設 movedToActiveThisTurn，供「在這個回合若從備戰區放到戰鬥場」條件用
    const newActive = { ...attacker.bench[bIdx], movedToActiveThisTurn: true };
    const newBench = attacker.bench.filter((_, i) => i !== bIdx);
    newBench.push(retreatingPoke);

    attacker.active = newActive;
    attacker.bench = newBench;
    attacker.discard = [...attacker.discard, ...discardE];
    attacker.retreatedThisTurn = true;
    players[aIdx] = attacker;

    const newActiveCard = pool.get(newActive.cardId);
    let retreatState: GameState = addLog(
      { ...state, players },
      `${attacker.name} 的 ${cardLink(retreatingPoke.iid, activeCard?.name ?? '?')} 撤退，${cardLink(newActive.iid, newActiveCard?.name ?? '?')} 上場！`,
      aIdx
    );

    // v5.852：撤退觸發(熔岩地域/漩渦言靈/凹洞)改由 applyActionImpl 中央偵測統一處理(涵蓋所有 self-swap)。

    // v3.05 Deferred Wave A — 自身寶可夢從戰鬥場回備戰時觸發類特性（ON_RETREAT_TO_BENCH）
    //   觸發點：retreatingPoke 已從戰鬥場回到 bench；此時詢問玩家是否使用對應特性。
    //   範圍：海豚俠｜全能變身、鋼炮臂蝦｜返回重載 等列在 ON_RETREAT_TO_BENCH_ABILITIES Set 中的特性。
    //   注意：retreatingPoke 在 bench 中（refresh from retreatState 取最新副本）；
    //         需檢查 abilityUsedThisTurn 旗標避免同回合再觸發。
    //   並發保證：modal-choice 期間 engine 鎖其他 action（pendingSelection 已設）→ 不會 race。
    {
      const cur = retreatState.players[aIdx];
      const benchInst = cur.bench.find(c => c.iid === retreatingPoke.iid);
      if (benchInst && !benchInst.abilityUsedThisTurn) {
        const benchCard = pool.get(benchInst.cardId);
        if (benchCard?.abilities) {
          for (let i = 0; i < benchCard.abilities.length; i++) {
            const ab = benchCard.abilities[i];
            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(ab.name)) continue;
            if (!retreatToBenchAbilityReady(retreatState, aIdx, ab.name, pool)) continue;   // ⭐v6.771
            const abilityKey = `${benchCard.name}|${i}`;
            // 確認 ABILITY_EFFECTS 有註冊（避免無對應 fn 也彈 modal）
            // v4.4995：用 helper（by-name 優先 fallback by-index）
            if (!hasAbilityFn(benchCard.name, ab.name, i)) continue;
            // v5.754：回備戰特性也受對手特性消除影響(bench 位→初始化/黏著束縛;暗夜羽擊只擋 active 不影響)
            //   — 同 v5.751/v5.753 的 isAbilityHolderEffective gate。
            if (!isAbilityHolderEffective(retreatState, benchInst, benchCard, aIdx, ab.name, 'bench', pool)) continue;
            // 詢問玩家使用 → 回傳含 pendingSelection 的 state，玩家選 yes 後走 resolver
            retreatState = askUseRetreatToBenchAbility(
              retreatState, aIdx, benchInst, ab.name, abilityKey, benchCard.name);
            // 一次只詢問 1 個（同一隻寶可夢通常只有 1 個觸發特性）
            break;
          }
        }
      }
    }
    // v5.243：自方換位 ON_PROMOTE_TO_ACTIVE prompt — 改用統一 helper
    retreatState = tryPromptPromoteActive(retreatState, aIdx, pool);
    return retreatState;
  }

  // ── 打出訓練家牌（含道具卡 Tool 和競技場 Stadium）──────────────────────────
  if (action.type === 'PLAY_TRAINER') {
    if (state.turnPhase !== 'main') return state;
    const hIdx = attacker.hand.findIndex(c => c.iid === action.iid);
    if (hIdx < 0) return state;
    const trainerInst = attacker.hand[hIdx];
    const trainerCard = pool.get(trainerInst.cardId);
    if (!trainerCard) return state;

    const isTool = trainerCard.supertype === 'Trainer' && trainerCard.subtype === 'PokemonTool';
    const isTrainer = trainerCard.supertype === 'Trainer';
    if (!isTool && !isTrainer) return state;

    // 支援者限制：每回合只能打 1 張
    if (trainerCard.subtype === 'Supporter' && attacker.supporterPlayedThisTurn) return state;
    // 先攻玩家第一回合不能使用支援者（PTCG 2020+ 規則）
    // 卡面「先攻玩家的最初回合也可使用」的支援者可 bypass（例：火箭隊的蘭斯、丹瑜）
    if (
      trainerCard.subtype === 'Supporter' &&
      state.isFirstTurn &&
      aIdx === state.firstPlayerIdx &&
      !canPlaySupporterOnFirstTurn(trainerCard)
    ) return state;
    // Wave 39：玩家級物品 / 支援者鎖（例：含羞苞｜癢癢花粉、吼叫尾ex｜絕叫、電蜘蛛ex｜雷擊石）
    if (trainerCard.subtype === 'Item' && attacker.cantPlayItemThisTurn) return state;
    if (trainerCard.subtype === 'Supporter' && attacker.cantPlaySupporterThisTurn) return state;
    // v2.362 班基拉斯｜威迫目光 — 對手戰鬥場有此特性（且未被消除）時，本方無法使出物品卡
    // v5.222：改用 hasAbilityOnActive helper (Rule 18)
    if (trainerCard.subtype === 'Item'
        && hasAbilityOnActive(state, (1 - aIdx) as 0 | 1, pool, '威迫目光')) {
      return state;
    }
    // v2.322：蓋諾賽克特｜ACE消弭 — 對手有附道具的蓋諾賽克特時，不能打 ACE SPEC
    if (trainerCard.tags?.includes('ACE SPEC') && isAceCancelActive(state, aIdx, pool)) return state;

    // 義務性前置檢查：夜間擔架棄牌為空、寶可夢交替備戰為空等情況禁止打出
    // v3.01 Wave 3 — 對手戰鬥場特性禁止本方打出 trainer
    // ① 大王銅象｜爆大身軀 — 對手戰鬥場有 → 我方無法使出『競技場』卡
    // v6.059：M6 傳說競技場 — 「兩張實體卡合一」機制尚未實作 → 先擋住不可打出（fail-closed）。
    //   寧可明確擋下並告知，也不要讓玩家放上場卻毫無效果（silent stub）。
    // v6.066：未實裝的 物品／支援者／寶可夢道具 → 擋住不可打出（fail-closed）。
    //   原本會照常打出、消耗支援者權、進棄牌區，只留一行 log ＝ 玩家白白損失一張卡＋支援者權。
    if (isTrainerPendingImplementation(trainerCard.name, trainerCard.subtype)) {
      return addLog(state, `${trainerCard.name}（${trainerCard.subtype}）效果尚未實裝，暫時無法使用`, aIdx);
    }
    if (trainerCard.subtype === 'Stadium' && isStadiumPendingImplementation(trainerCard.name)) {
      return addLog(state, `${trainerCard.name}：這張競技場的效果尚未實裝，暫時無法使用`, aIdx);
    }
    // v6.084「兩張合一」競技場：手牌要**同時有兩張**才能打出（Wilson 裁定）。
    //   ⚠ 這裡讀的是「還沒被移出手牌的原始 state」——本 handler 上方已把打出的那張 filter 掉並存進
    //     attacker.hand（尚未 commit），所以用 state.players[aIdx].hand 才看得到完整兩張。
    //   ⚠ 必須與 getPlayableTrainers 的同一個述詞同 commit（見 canPlayTwoCardStadium 註解）。
    if (trainerCard.subtype === 'Stadium' && isTwoCardStadiumName(trainerCard.name)
        && !canPlayTwoCardStadium(state.players[aIdx].hand, trainerInst.cardId)) {
      return addLog(state,
        `${trainerCard.name}：這是由左右兩半合成的場地，手牌必須同時有左半與右半各 1 張才能放置`, aIdx);   // v6.523：原本「兩張」在同一半拿兩張時講不清楚
    }
    if (trainerCard.subtype === 'Stadium' && state.players[aIdx].cantPlayStadiumThisTurn) {
      return addLog(state, `${trainerCard.name}：本回合被「燒灼大地」效果禁止使出競技場`, aIdx);
    }
    if (trainerCard.subtype === 'Stadium' && isOppStadiumPlayBlocked(state, aIdx, pool)) {
      return addLog(state,
        `${attacker.name} 因對手「爆大身軀」效果，無法從手牌使出競技場卡`, aIdx);
    }
    // ② 胖嘟嘟ex｜海之詛咒 — 對手戰鬥場有 → 我方無法使出『物品』卡也無法附『寶可夢道具』
    if ((trainerCard.subtype === 'Item' || trainerCard.subtype === 'PokemonTool')
        && isOppItemPlayBlocked(state, aIdx, pool)) {
      return addLog(state,
        `${attacker.name} 因對手「海之詛咒」效果，無法從手牌使出物品卡或附上寶可夢道具`, aIdx);
    }

    if (!canPlayTrainer(trainerCard.name, state, aIdx, pool)) return state;

    // >>> v6360-stadium-legality-before-flip
    // ⭐v6.360 站長裁定 E-14：競技場的兩條場地規則（每回合 1 張／同名不可覆蓋）原本寫在
    //   下方 Stadium 分支的尾巴 ＝ 擲幣閘的**後面** ⇒ 一個引擎最終會判定為非法的打出
    //   仍然會消耗撼盪拳的一次擲幣。這裡上移到閘之前，並與 getPlayableTrainers 共用
    //   同一份中央述詞 stadiumPlacementBlock（Rule 38：判準只有一份）。
    //   ⚠ 位置必須維持在 v6356-tremor-punch-play-trainer 之前；順序由 test-v6360 的靜態斷言釘住。
    {
      const _sb = stadiumPlacementBlock(state, aIdx, trainerCard, pool);
      if (_sb.blocked) return _sb.log ? addLog(state, _sb.log, aIdx) : state;
    }
    // <<< v6360-stadium-legality-before-flip
    // >>> v6356-tremor-punch-play-trainer
    // ⭐v6.356 撼盪拳：訓練家卡 4 種（物品／寶可夢道具／支援者／競技場）全部走這一個 handler
    //   ⇒ 這裡是 PLAY_TRAINER 側**唯一**的攔截點。放在所有合法性檢查之後、卡片離手之前
    //   （卡面「使用前擲1次硬幣」），反面時走中央閘自己的棄牌分支並早退
    //   ⇒ 下游的 supporterPlayedThisTurn／stadiumPlayedThisTurn 天然不會被設起來。
    {
      const _tp = tremorPunchTrainerGate(state, aIdx, trainerInst, trainerCard.name);
      if (_tp.blocked) return _tp.state;
      state = _tp.state;
    }
    // <<< v6356-tremor-punch-play-trainer
    // 移出手牌
    attacker.hand = attacker.hand.filter((_, i) => i !== hIdx);

    if (trainerCard.subtype === 'Stadium') {
      // ⭐v6360-stadium-legality-hoist：「每回合 1 張」與「同名不可覆蓋」兩條場地規則已上移到
      //   擲幣之前的中央述詞 stadiumPlacementBlock（站長裁定 E-14：卡片真的有使出時才擲硬幣）。
      //   ⚠ 這裡只留「下游還要用的宣告」；把判斷搬回這裡＝非法打出又會白白吃掉一次擲幣。
      const played = state.stadiumPlayedThisTurn ?? [false, false];   // ⭐v6360-stadium-legality-hoist
      const prevStadium = state.activeStadium;   // ⭐v6360-stadium-legality-hoist
      // v2.244 stadium 換新時，舊 stadium 應丟回原擁有者棄牌堆（不一定是 attacker）
      if (prevStadium) {
        const prevOwnerIdx = state.activeStadiumOwnerIdx ?? aIdx;
        // v6.084：被覆蓋的若是「兩張合一」競技場 → 兩張一起回原擁有者棄牌區
        const prevLeaving = [prevStadium,
          ...(state.activeStadiumPartner ? [state.activeStadiumPartner] : [])];
        if (prevOwnerIdx === aIdx) {
          attacker.discard = [...attacker.discard, ...prevLeaving];
        } else {
          players[prevOwnerIdx] = {
            ...players[prevOwnerIdx],
            discard: [...players[prevOwnerIdx].discard, ...prevLeaving],
          };
        }
      }
      players[aIdx] = attacker;
      const newPlayed: [boolean, boolean] = [played[0], played[1]];
      newPlayed[aIdx] = true;
      // v3.811 Bug fix：新競技場剛打出 → 重置「本回合競技場效果已使用」flag。
      //   PTCG 規則：競技場主動效果是「每回合 1 次」per stadium（非 per player）。
      //   舊邏輯只在 END_TURN reset，導致「先用舊競技場 → 覆蓋新競技場」時新場無法使用。
      //   範例（玩家回報）：先用壯偉碩木進化 → 打出衝浪海灘 → 無法用衝浪海灘交換水寶。
      //   只 reset aIdx 那側（打出競技場的玩家），對手側不變。
      const usedNow = state.stadiumUsedThisTurn ?? [false, false];
      const newUsedReset: [boolean, boolean] = [usedNow[0], usedNow[1]];
      newUsedReset[aIdx] = false;
      // v3.85: 打出稜鏡塔時 set flag，給昂主花葉蒂 gate 用（即使後續被覆蓋本回合仍生效）
      const prevPrismFlag = state.prismTowerPlayedThisTurn ?? [false, false];
      const newPrismFlag: [boolean, boolean] = [prevPrismFlag[0], prevPrismFlag[1]];
      if (trainerCard.name === '稜鏡塔') newPrismFlag[aIdx] = true;
      // v6.084「兩張合一」：從（已移除第一張的）手牌再抽出同 cardId 的第二張一起放上場。
      //   ⚠ 兩張都要離手，否則第二張留在手牌 ＝ 憑空多一張（複製卡）。
      let stadiumPartner: CardInstance | undefined;
      if (isTwoCardStadiumName(trainerCard.name)) {
        // ⭐ v6.093：左右是兩張不同的卡 → 直接找「另一半那張卡」的 cardId。
        //   v6.090 舊局（同 cardId + stadiumHalf）與更早的舊局各自 fallback。
        const _partnerCardId = twoCardStadiumPartnerCardId(trainerInst.cardId);
        const myHalf = trainerInst.stadiumHalf;
        // ⚠ 新模型找不到另一半時要退回舊模型（拆卡前建立、還在進行中的對局），否則那些對局會卡住。
        let partnerIdx = _partnerCardId
          ? attacker.hand.findIndex(c => c.cardId === _partnerCardId)
          : -1;
        if (partnerIdx < 0) {
          partnerIdx = (myHalf === 0 || myHalf === 1)
            ? attacker.hand.findIndex(c => c.cardId === trainerInst.cardId && c.stadiumHalf === (1 - myHalf))
            : attacker.hand.findIndex(c => c.cardId === trainerInst.cardId);
        }
        if (partnerIdx >= 0) {
          stadiumPartner = attacker.hand[partnerIdx];
          attacker.hand = attacker.hand.filter((_, i) => i !== partnerIdx);
          players[aIdx] = attacker;
        }
      }
      let newState: GameState = {
        ...state, players,
        activeStadium: trainerInst,
        ...(stadiumPartner ? { activeStadiumPartner: stadiumPartner } : { activeStadiumPartner: undefined }),
        activeStadiumOwnerIdx: aIdx, // v2.244 標記擁有者
        stadiumPlayedThisTurn: newPlayed,
        stadiumUsedThisTurn: newUsedReset,
        prismTowerPlayedThisTurn: newPrismFlag,
      };
      newState = addLog(newState, `${attacker.name} 打出競技場：${cardLink(trainerInst.iid, trainerCard.name)}！`, aIdx);
      newState = clearFestivalVenueProtectedStatuses(newState, pool);
      const effectFn = TRAINER_EFFECTS.get(trainerCard.name);
      if (effectFn) newState = effectFn(newState, aIdx, pool, trainerInst);
      // v4.497：Stadium 進場改變 getEffectiveHP（例：引力山岳 Stage 2 -30、阻礙之塔取消道具 HP 加成）
      //   PTCG 規則：場地卡進場立即生效，超 HP 寶可夢應同時昏厥。
      //   原本要等下一個 action（attack/ability）才 sanityKOSweep — 玩家回報引力山岳沒立刻 KO。
      //   雙邊各掃一次（stadium 影響雙方場上，prize 各自歸屬）：
      //   - 掃對手 (dIdx)，prize 歸我 aIdx
      //   - 掃我方 (aIdx)，prize 歸對手 1-aIdx（若我自己 Stage 2 也超 HP）
      newState = sanityKOSweep(newState, aIdx, pool);
      if (newState.phase !== 'game-over') {
        newState = sanityKOSweep(newState, (1 - aIdx) as 0 | 1, pool);
      }
      return newState;
    }

    if (isTool) {
      // 道具卡：不先棄置，效果 resolver 會將它附加到寶可夢
      players[aIdx] = attacker;
      let newState: GameState = { ...state, players };
      const effectFn = TRAINER_EFFECTS.get(trainerCard.name);
      if (effectFn) return effectFn(newState, aIdx, pool, trainerInst);
      // v3.04 hotfix: 道具卡 fallback — 沒註冊 effect 也至少把卡放回手牌（不要悶聲刪卡！）
      //   原本邏輯：log「未實裝」→ 卡片消失（attacker.hand 已先移除 trainerInst）。
      //   實際遇到的案例：璀璨結晶 / 反擊增幅器 等 inline-handled 道具，effect 寫在 engine.ts
      //   inline 而非 TRAINER_EFFECTS Map → fallback 觸發 → 卡片直接從手牌消失！
      //   現在的設計：即使沒效果註冊，也把卡放回手牌（玩家可重試或當試錯處理）。
      const restoredAttacker = { ...attacker, hand: [...attacker.hand, trainerInst] };
      const restored = [...newState.players] as [PlayerState, PlayerState];
      restored[aIdx] = restoredAttacker;
      return addLog(
        { ...newState, players: restored },
        `${trainerCard.name}（道具）：找不到 attach 效果註冊，已退回手牌（請通報開發者修補 ATTACH_TOOL_NAMES）`,
        aIdx,
      );
    }

    // 一般訓練家（物品 / 支援者）
    attacker.discard = [...attacker.discard, trainerInst];
    if (trainerCard.subtype === 'Supporter') {
      attacker.supporterPlayedThisTurn = true;
      // v2.57：名稱含「火箭隊」的支援者 → 同時記 rocketSupporterPlayedThisTurn，供「火箭隊的工廠」gate 使用。
      if (trainerCard.name.includes('火箭隊')) {
        attacker.rocketSupporterPlayedThisTurn = true;
      }
      // v2.160：tags 含「古代」的支援者 → 記 ancientSupporterPlayedThisTurn，供「地盤崩壞」條件用
      if ((trainerCard.tags ?? []).includes('古代')) {
        attacker.ancientSupporterPlayedThisTurn = true;
      }
    }
    // v2.78 莊嚴之劍 — 記錄支援者 tags 到 GameState.supporterTagsUsedThisTurn[aIdx]
    let v278SupTagsToAdd: string[] = [];
    if (trainerCard.subtype === 'Supporter' && (trainerCard.tags ?? []).length > 0) {
      v278SupTagsToAdd = trainerCard.tags!;
    }
    players[aIdx] = attacker;

    let newState: GameState = { ...state, players };
    if (v278SupTagsToAdd.length > 0) {
      const cur = newState.supporterTagsUsedThisTurn ?? { p1: [], p2: [] };
      const newSup = {
        p1: aIdx === 0 ? [...cur.p1, ...v278SupTagsToAdd] : cur.p1,
        p2: aIdx === 1 ? [...cur.p2, ...v278SupTagsToAdd] : cur.p2,
      };
      newState = { ...newState, supporterTagsUsedThisTurn: newSup };
    }

    const effectFn = TRAINER_EFFECTS.get(trainerCard.name);
    if (effectFn) {
      return effectFn(newState, aIdx, pool, trainerInst);
    }
    // 效果尚未實裝
    return addLog(
      newState,
      `${trainerCard.name}（${trainerCard.subtype}）效果尚未實裝，已棄置`,
      aIdx
    );
  }

  // ── 使用競技場效果 ────────────────────────────────────────────────────────
  if (action.type === 'USE_STADIUM') {
    if (state.phase !== 'playing' || state.turnPhase !== 'main') return state;
    if (!state.activeStadium) return state;
    const used = state.stadiumUsedThisTurn ?? [false, false];
    if (used[aIdx]) return state; // 已使用過
    if (state.pendingSelection) return state;

    const stadiumCard = pool.get(state.activeStadium.cardId);
    if (!stadiumCard) return state;
    // ⭐v6.771（站長 2026-12-27 判定第 ② 題）：牌庫 0 張 ⇒ 已知不會有任何變化 ⇒ 不能使用（usable-gates STADIUM_DECK_GATE，唯一一份）
    if (!stadiumDeckUsable(state, aIdx, stadiumCard.name)) {
      return addLog(state, `${stadiumCard.name}：牌庫沒有卡，無法使用`, aIdx);
    }

    // 標記已使用
    const newUsed: [boolean, boolean] = [used[0], used[1]];
    newUsed[aIdx] = true;
    let newState: GameState = { ...state, stadiumUsedThisTurn: newUsed };

    // 夜間學院 — 選 1 張手牌放回牌庫上方
    if (stadiumCard.name === '夜間學院') {
      if (newState.players[aIdx].hand.length === 0) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '夜間學院：手牌為空', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'hand-choose', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 1, maxCount: 1, filter: '',
          effectKey: 'night-academy-top', params: {},
        },
      };
    }

    // 月光丘陵 — 丟 1 張基本【超】能量 → 全體回 30 HP
    // v2.40 bug fix：原本 gate 用 name.includes('超') + filter: 'Energy' 會把
    // 感應【超】能量等 Special Energy 也列為可選。正確語義只限「基本【超】能量」：
    // supertype=Energy && subtype=Basic && name.includes('【超】')。
    if (stadiumCard.name === '月光丘陵') {
      const p = newState.players[aIdx];
      const energyInHand = p.hand.filter(inst => {
        const c = pool.get(inst.cardId);
        return isBasicEnergyOfType(c, 'Psychic');
      });
      if (energyInHand.length === 0) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '月光丘陵：手牌中沒有基本【超】能量', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 1, maxCount: 1, filter: 'BasicPsychicEnergy',
          effectKey: 'moonlight-hill-heal', params: {},
        },
      };
    }

    // >>> v6672-battle-stadium
    // ⭐v6.672 M7 戰鬥體育場「雙方玩家在每個自己的回合時，可使用1次，可將自己的所有寶可夢（「擁有規則的寶可夢」除外）各恢復「20」HP。」
    //   ⚠ 判準①：沒有任何一隻能恢復（全是擁有規則的寶可夢或都沒受傷）⇒ 不能使用（退回使用權）。
    //   ⚠ 恢復被擋（生命制約）、恢復量加倍（傳說的海溝）由 markHealsByDamageDecrease 中央處理。
    if (stadiumCard.name === '戰鬥體育場') {
      const p0 = newState.players[aIdx];
      const okHeal = (c: CardInstance) => c.damage > 0 && !isRulePokemon(pool.get(c.cardId));
      const all = [...(p0.active ? [p0.active] : []), ...p0.bench];
      if (!all.some(okHeal)) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '戰鬥體育場：沒有可以恢復HP的寶可夢（擁有規則的寶可夢除外）', aIdx);
      }
      const heal = (c: CardInstance) => okHeal(c) ? { ...c, damage: Math.max(0, c.damage - 20) } : c;
      const updated = [...newState.players] as [PlayerState, PlayerState];
      updated[aIdx] = { ...p0, active: p0.active ? heal(p0.active) : null, bench: p0.bench.map(heal) };
      return addLog({ ...newState, players: updated }, '戰鬥體育場：自己的寶可夢（擁有規則的寶可夢除外）各恢復 20 HP', aIdx);
    }
    // <<< v6672-battle-stadium
    // 居民會館 — 這回合打過支援者才能用，全體回 10 HP
    if (stadiumCard.name === '居民會館') {
      if (!newState.players[aIdx].supporterPlayedThisTurn) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '居民會館：本回合還沒出支援者', aIdx);
      }
      // v2.63 root-fix：此前誤用 `{ ...players }` 展開 → 變成 `{0:P,1:P}` 物件（非陣列），
      // 下一個 reducer 的 `[...state.players]` 會 throw / 被誤當空陣列 → 整個 game state 被清空。
      // 必須用 `[...players]` 陣列展開才能保持 tuple 形態。
      const updated = [...newState.players] as [PlayerState, PlayerState];
      const p = { ...updated[aIdx] };
      if (p.active) p.active = { ...p.active, damage: Math.max(0, p.active.damage - 10) };
      p.bench = p.bench.map(c => ({ ...c, damage: Math.max(0, c.damage - 10) }));
      updated[aIdx] = p;
      return addLog({ ...newState, players: updated }, '居民會館：自己寶可夢各回 10 HP', aIdx);
    }

    // v2.57 火箭隊的工廠 — 這回合打過名稱含「火箭隊」的支援者才能用，抽 2 張
    if (stadiumCard.name === '火箭隊的工廠') {
      if (!newState.players[aIdx].rocketSupporterPlayedThisTurn) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '火箭隊的工廠：本回合還沒打出「火箭隊」支援者', aIdx);
      }
      // v2.63 root-fix：`{ ...players }` 會把 tuple 變成 {0:P,1:P} 普通物件，
      // Svelte 5 reactivity 會把 players 重新包成 Proxy，下一輪 reducer 的
      // `[...state.players]` 會拿到空陣列（普通物件非 iterable），整個 UI 就停擺。
      // Leon 回報「按鈕按了沒抽卡」的真相：hand 實際有 +2（localState 有更新），
      // 但下一次任何 action 都回傳 `state`（未修改）→ 在 UI 看起來像什麼都沒發生。
      const updated = [...newState.players] as [PlayerState, PlayerState];
      const p = { ...updated[aIdx] };
      const drawCount = Math.min(2, p.deck.length);
      const drawn = p.deck.slice(0, drawCount);
      p.hand = [...p.hand, ...drawn];
      p.deck = p.deck.slice(drawCount);
      updated[aIdx] = p;
      return addLog({ ...newState, players: updated }, `火箭隊的工廠：從牌庫抽 ${drawCount} 張`, aIdx);
    }

    // v4.895 化石採掘場（M5）— 雙方每回合 1 次，從牌庫選 ≤2 張「陳舊的」物品卡放備戰，重洗
    // v4.896：filter 由 '古老的' 校正為 '陳舊的'（與既有 5 張化石命名一致 — 7 張全找）
    if (stadiumCard.name === '化石採掘場') {
      const p = newState.players[aIdx];
      const benchLimit = getBenchLimit(newState, aIdx, pool);
      const slots = benchLimit - p.bench.length;
      if (slots <= 0) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '化石採掘場：備戰區已滿', aIdx);
      }
      const maxN = Math.min(2, slots);
      // Rule 14：即使牌庫無「陳舊的」化石符合，仍開 picker（牌庫透露機制）
      // resolver 端處理實際的「Item + name 含『陳舊的』」filter，並轉換為 fossil bench inst
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search',
          actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: maxN,
          filter: 'NameContains:陳舊的',
          effectKey: 'm5-fossil-excavation',
          params: {},
        },
      };
    }

    if (stadiumCard.name === '神秘花園') {
      const player = newState.players[aIdx];
      const energyInHand = player.hand.filter(inst => {
        const c = pool.get(inst.cardId);
        return c?.supertype === 'Energy';
      });
      if (energyInHand.length === 0) {
        // 無能量可丟，重置旗標
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog(
          { ...state, stadiumUsedThisTurn: revert },
          '神秘花園：手牌中沒有能量牌可丟棄',
          aIdx
        );
      }
      // v5.767：§17.41.F 官方裁定 — 卡面「若丟棄1張能量卡，則可抽卡直到手牌張數＝場上【超】數」。
      //   只有「丟 1 張能量後會實際抽到 ≥1 張」時才可使用，否則白丟能量＝不可使用：
      //     - 丟 1 張後手牌變 (hand-1)，抽到 = 【超】數 → 抽張數 = psychicCount-(hand-1)；
      //       要 ≥1 即 psychicCount ≥ hand（hand 含待丟那張能量）。手牌已 ≥【超】數 → 抽 0 → 不可用(#2)。
      //     - 場上無【超】寶可夢 → psychicCount=0 < hand → 同式擋下(#3)。牌庫沒有卡 → 不可用(#4)。
      const allFieldMG = [...(player.active ? [player.active] : []), ...player.bench];
      // ⭐ v6.207：「自己場上【超】寶可夢的數量」＝場上有效屬性（小碎鑽）。與 stadiums.ts
      //   'miracle-garden-draw' resolver 同一份述詞——只改一端會讓 gate 與實際抽牌數分岔。
      const psychicCountMG = allFieldMG.filter(pk => hasEffectivePokemonType(state, aIdx, pk, pool.get(pk.cardId), pool, 'Psychic')).length;
      if (psychicCountMG < player.hand.length) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog(
          { ...state, stadiumUsedThisTurn: revert },
          '神秘花園：手牌張數已達場上【超】寶可夢數量，丟棄能量也抽不到卡，無法使用',
          aIdx
        );
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'hand-discard',
          actorIdx: aIdx,
          sourcePlayerIdx: aIdx,
          minCount: 1,
          maxCount: 1,
          filter: 'Energy',
          effectKey: 'miracle-garden-draw',
          params: {},
        },
      };
    }

    // v2.102 稜鏡塔 — 棄 2 張手牌 → 抽 1 張
    if (stadiumCard.name === '稜鏡塔') {
      if (newState.players[aIdx].hand.length < 2) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '稜鏡塔：手牌不足 2 張', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'hand-discard', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 2, maxCount: 2, filter: '',
          effectKey: 'prism-tower-draw1', params: {},
        },
      };
    }

    // v2.171 慶祝開場樂 — 雙方每回合 1 次：自己所有寶可夢各回 10 HP，使用後回合結束
    if (stadiumCard.name === '慶祝開場樂') {
      const updated = [...newState.players] as [PlayerState, PlayerState];
      const p = { ...updated[aIdx] };
      const all = [...(p.active ? [p.active] : []), ...p.bench];
      if (!all.some(c => c.damage > 0)) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '慶祝開場樂：沒有寶可夢需要回血', aIdx);
      }
      if (p.active) p.active = { ...p.active, damage: Math.max(0, p.active.damage - 10) };
      p.bench = p.bench.map(c => ({ ...c, damage: Math.max(0, c.damage - 10) }));
      updated[aIdx] = p;
      return addLog({ ...newState, players: updated, turnPhase: 'end' as const },
        '慶祝開場樂：自己所有寶可夢回 10 HP — 此回合結束', aIdx);
    }

    // v2.171 城鎮百貨公司 — 雙方每回合 1 次：從牌庫選 1 張寶可夢道具加手牌並重洗
    if (stadiumCard.name === '城鎮百貨公司') {
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: 1, filter: 'PokemonTool',
          effectKey: 'town-department-tool', params: {},
        },
      };
    }

    // v2.171 深缽鎮 — 雙方每回合 1 次：從牌庫選 1 張【基礎】寶可夢（非規則）放備戰並重洗
    // v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
    if (stadiumCard.name === '深缽鎮') {
      if (newState.players[aIdx].bench.length >= getBenchLimit(newState, aIdx, pool)) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '深缽鎮：備戰區已滿', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: 1, filter: 'BasicNonRule',
          effectKey: 'deepbasin-place', params: {},
        },
      };
    }

    // v2.211 壯偉碩木（H）— 雙方每回合 1 次：從牌庫選 1 張可進化的【1階】寶可夢
    //   放到對應的場上【基礎】身上完成進化；若進化了，可繼續選 1 張【2階】放上去
    //   完成第二段進化。並重洗牌庫。
    if (stadiumCard.name === '壯偉碩木') {
      // v3.877：state.turn===1 涵蓋雙方各自第 1 動作回合 — 都擋（與活力森林、風扇呼喚一致）
      //   雖然 setup 寶可夢都是 justPlaced 會被 filter 擋掉效果，仍顯式擋以求一致 + 阻止 stadiumUsedThisTurn 浪費。
      if (state.turn === 1) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '壯偉碩木：自己的最初回合無法進化', aIdx);
      }
      // 場上有效 base（非 justPlaced / evolvedThisTurn）
      const ap = newState.players[aIdx];
      const fieldPokemon: CardInstance[] = [
        ...(ap.active ? [ap.active] : []),
        ...ap.bench,
      ];
      const evoBaseNames = new Set<string>();
      const evoBaseIids: string[] = [];
      for (const fp of fieldPokemon) {
        if (fp.justPlaced || fp.evolvedThisTurn) continue;
        const fpCard = pool.get(fp.cardId);
        if (!fpCard) continue;
        evoBaseNames.add(fpCard.name);
        evoBaseIids.push(fp.iid);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: 1, filter: 'SturdyMightTree:Stage1',
          effectKey: 'sturdy-might-tree-step1',
          params: { baseNames: Array.from(evoBaseNames), baseIids: evoBaseIids },
        },
      };
    }

    // v2.172 釀光市（I）— 雙方每回合 1 次：棄牌搜 ≤2 基本【雷】能量加手牌
    if (stadiumCard.name === '釀光市') {
      const validIids = newState.players[aIdx].discard
        .filter(c => {
          const card = pool.get(c.cardId);
          return isBasicEnergyOfType(card, 'Lightning');
        })
        .map(c => c.iid);
      if (validIids.length === 0) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '釀光市：棄牌區沒有基本【雷】能量', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'discard-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: Math.min(2, validIids.length),
          filter: 'BasicEnergy',
          effectKey: 'lighting-city-pick',
          params: { validIids },
        },
      };
    }

    // v2.172 衝浪海灘（I）— 雙方每回合 1 次：戰鬥場【水】↔備戰【水】互換
    if (stadiumCard.name === '衝浪海灘') {
      const player = newState.players[aIdx];
      // ⭐v6.702 衝浪海灘：戰鬥場／備戰都是場上寶可夢 ⇒ 有效屬性（多重屬性特性）
      if (!player.active || !fieldPokemonHasType(newState, aIdx, player.active, pool, 'Water')) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '衝浪海灘：戰鬥場不是【水】寶可夢', aIdx);
      }
      const waterBenchIids = player.bench
        .filter(c => fieldPokemonHasType(newState, aIdx, c, pool, 'Water'))
        .map(c => c.iid);
      if (waterBenchIids.length === 0) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '衝浪海灘：備戰沒有【水】寶可夢', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'bench-choose', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 1, maxCount: 1,
          effectKey: 'surf-beach-swap',
          params: { validIids: waterBenchIids },
        },
      };
    }

    // v2.172 密阿雷市（J）— 雙方每回合 1 次：牌庫搜 1 基礎放備戰，使用後回合結束
    // v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
    if (stadiumCard.name === '密阿雷市') {
      if (newState.players[aIdx].bench.length >= getBenchLimit(newState, aIdx, pool)) {
        const revert: [boolean, boolean] = [used[0], used[1]];
        return addLog({ ...state, stadiumUsedThisTurn: revert }, '密阿雷市：備戰區已滿', aIdx);
      }
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search', actorIdx: aIdx, sourcePlayerIdx: aIdx,
          minCount: 0, maxCount: 1,
          filter: 'Basic',
          effectKey: 'miarey-city-place',
          params: {},
        },
      };
    }

    // 尖釘鎮道館 — 從牌庫選 1 張「瑪俐的」寶可夢加手牌並重洗
    // v2.70：即便牌庫沒有「瑪俐的」寶可夢也要開 UI（玩家可藉此查看牌庫內容），
    //       所以 minCount 設為 0 允許確認無選擇，候選數量不做 gate。
    if (stadiumCard.name === '尖釘鎮道館') {
      return {
        ...newState,
        pendingSelection: {
          type: 'deck-search',
          actorIdx: aIdx,
          sourcePlayerIdx: aIdx,
          minCount: 0,
          maxCount: 1,
          filter: 'MarniePokemon',
          effectKey: 'spikemuth-marnie-search',
          params: {},
        },
      };
    }

    return addLog(newState, `使用競技場效果：${stadiumCard.name}`, aIdx);
  }

  // ── 使用主動特性 ───────────────────────────────────────────────────────────
  if (action.type === 'USE_ABILITY') {
    if (state.turnPhase !== 'main') return state;
    if (state.pendingSelection) return state;

    // 找到目標寶可夢（出場或備戰）
    const allPokes: CardInstance[] = [
      ...(attacker.active ? [attacker.active] : []),
      ...attacker.bench,
    ];
    const targetPoke = allPokes.find(c => c.iid === action.iid);
    if (!targetPoke) return state;

    const pokeCard = pool.get(targetPoke.cardId);
    const ability = pokeCard?.abilities?.[action.abilityIndex];
    if (!ability) return state;

    // 檢查是否已用過特性（不限次數特性跳過）
    if (targetPoke.abilityUsedThisTurn && !UNLIMITED_USE_ABILITY_NAMES.has(ability.name)) return state;

    // 集客（米立龍）限制：只有在出場時才能使用
    if (ability.name === '集客' && attacker.active?.iid !== action.iid) return state;

    // 精神抽出（勇基拉 / 胡地）/ 龐克練肌（瑪俐的長毛巨魔ex）/ 搜尋寶石（貓頭夜鷹）：
    // 必須「本回合剛進化成此階段」才能使用（evolvedThisTurn）。
    // v5.706：「進化時可用1次」特性(ON_EVOLVE_FROM_HAND_ABILITIES 全 24 個)後端一律 gate evolvedThisTurn
    //   (原僅硬編 5 個，漏合金建造/大力捕捉器/增長繭/亂咬等 19 個→後端可在非剛進化發動)。
    if (ON_EVOLVE_FROM_HAND_ABILITIES.has(ability.name) && !targetPoke.evolvedThisTurn) {
      return state;
    }

    // 腎上腺腦力（願增猿）：身上必須附有至少 1 顆【惡】能量才能使用。
    if (ability.name === '腎上腺腦力' && (countEnergy(targetPoke, pool).get('Darkness') ?? 0) < 1) {
      return state;
    }

    // ⭐ v6.088：中央「持有者特性是否生效」述詞 —— **玩家主動使用特性**這條路徑原本完全沒接。
    //   下面那幾條（監視塔／初始化／濕氣）是逐張硬編的歷史寫法，中央述詞涵蓋的其他消除來源
    //   （M6 傳說的熔岩洞「雙方場上所有進化寶可夢的特性全部消除」、暗夜羽擊、黏著束縛、
    //   監視之眼…）在這裡全部漏掉 → Wilson 實測「熔岩洞在場，多龍奇仍能用偵查指令」。
    //   ⚠ 通則：新增「特性被消除」來源時只改 isAbilityHolderEffective；**消費點必須呼叫它**，
    //     不要再往這裡加 if（既有硬編保留是為了它們各自的 log 文案，不是判斷來源）。
    {
      const _abLoc: 'active' | 'bench' = attacker.active?.iid === targetPoke.iid ? 'active' : 'bench';
      if (pokeCard && !isAbilityHolderEffective(state, targetPoke, pokeCard, aIdx, ability.name, _abLoc, pool)) {
        return addLog(state, `${pokeCard.name} 的特性「${ability.name}」目前被消除，無法使用`, aIdx);
      }
    }

    // 火箭隊的監視塔：場上此 Stadium 時，【無】屬寶可夢的特性全部消除
    if (isColorlessAbilityBlocked(state, pokeCard, pool)) return state;

    // 初始化（鐵荊棘ex）：遮蔽 rule box 寶可夢的特性
    // ⭐v6.254：接上 holder 脈絡 —— 上面那條中央閘 isAbilityHolderEffective 已經放行光之翼持有者，
    //   這條歷史硬編若不同步就會在同一個 handler 裡給出相反答案。
    if (isInitializeBlocking(state, targetPoke, pool, aIdx,
        attacker.active?.iid === targetPoke.iid ? 'active' : 'bench')) {
      return addLog(state, `${pokeCard!.name} 的特性「${ability.name}」被初始化消除`, aIdx);
    }

    // 可達鴨｜濕氣：自身 KO 類特性被消除
    if (SELF_KO_ABILITY_NAMES.has(ability.name) && isSelfKOEffectBlocked(state, pool)) {
      return addLog(state, `${pokeCard!.name} 的特性「${ability.name}」被可達鴨的濕氣消除`, aIdx);
    }

    // v2.91 → v2.93 修正：同名特性一回合共享 1 次 — 只對白名單套用
    // 卡面含「在使用了其他的『XX』的回合，此特性無法使用」才屬此類（例：月光循環 / 使者衝刺）。
    // v2.91 原作為全局 gate，導致兩隻土龍節節同回合想用「逃跑抽出」時第二隻被誤擋 — v2.93 以白名單限定。
    if (
      SHARED_ONCE_PER_TURN_ABILITY_NAMES.has(ability.name)
      && attacker.abilityNamesUsedThisTurn?.includes(ability.name)
    ) {
      return state;
    }

    // v2.91 使者衝刺（超級袋獸ex）：戰鬥場限定
    if (ability.name === '使者衝刺' && attacker.active?.iid !== action.iid) {
      return state;
    }

    // v2.91 月光循環（月石）：場上需有「太陽岩」+ 手牌需有 1 張基本【鬥】能量
    if (ability.name === '月光循環') {
      const field = [...(attacker.active ? [attacker.active] : []), ...attacker.bench];
      const hasSunstone = field.some(c => pool.get(c.cardId)?.name === '太陽岩');
      if (!hasSunstone) return state;
      const hasFightEnergy = attacker.hand.some(c => {
        const cc = pool.get(c.cardId);
        return isBasicEnergyOfType(cc, 'Fighting');
      });
      if (!hasFightEnergy) return state;
    }

    // ⭐⭐⭐ v6.181 中央收斂：「這個特性現在能不能用」全站只有**一份**述詞 —— getUsableAbilities。
    //   桌機 (+page.svelte)、手機 (MobilePortraitBattle.svelte)、本機 AI (ai.ts) 的特性按鈕
    //   全部由它產生；引擎這裡改成「不在那份清單裡就完全不執行」⇒ 兩端不可能再漂移。
    //   前科（同一家族、每次都是同型）：v6.127 幸福切換、v6.131 日光轉移／過度放電／金屬製造者、
    //   v6.132 平靜之光／燒灼蒸汽 —— 都是「gate 與 regA 是兩份獨立條件，改了一邊忘了另一邊」。
    //   ⚠ 例外只有一種：「從手牌使出／進化時／回備戰時可使用1次」那三類**觸發型**特性。
    //     它們刻意被排除在手動清單之外（由 promptPlayAbilities / askUseRetreatToBenchAbility
    //     彈 modal 詢問），但確認後仍是走 USE_ABILITY 派發 ⇒ 不能拿手動清單來判它們。
    //     它們的 gate 留在本 handler 上方（evolvedThisTurn / playedFromHand 等）。
    // >>> v6494-use-ability-trigger-only-closed
    // ⭐⭐v6.494（稽核＋站長裁定 3「錯過就不能用」）：上面「例外」的說法已過時 —— 三類觸發型特性的「確認使用」
    //   全部走各自的 resolver（resolve-play-ability-prompt／resolve-retreat-to-bench-ability-prompt／
    //   resolve-promote-active-ability-prompt）直接呼叫特性函式，全站沒有任何程式為它們送 USE_ABILITY。
    //   原本的豁免反而讓「詢問時選了不使用」之後還能用 USE_ABILITY 補用（甚至用過再用一次）。
    //   ⇒ 不再豁免：USE_ABILITY 一律以手動清單為準，觸發型特性不在清單裡 ⇒ 一律拒絕。
    const _usableNow = getUsableAbilities(state, pool);
    if (!_usableNow.some(u => u.iid === action.iid && u.abilityIndex === action.abilityIndex)) {
      return state;   // 拒絕 = 完全 no-op（連 log 都不留，因為 UI 根本不該給這顆按鈕）
    }
    // <<< v6494-use-ability-trigger-only-closed

    // 查找 ABILITY_EFFECTS
    // v4.4995：先查 by-name (新)，fallback by-index (舊)
    const abilityFn = getAbilityFn(pokeCard!.name, ability.name, action.abilityIndex);
    if (!abilityFn) return state;

    // v2.362 振翼髮｜暗夜羽擊 — 若特性被消除，無法使用
    if (targetPoke?.abilityNullifiedThisTurn) {
      return addLog(state, `${pokeCard!.name} 的特性「${ability.name}」已被消除，無法使用`, aIdx);
    }
    // v3.01 Wave 3 — 振翼髮｜暗夜羽擊（passive）/ 海兔獸｜黏著束縛 — dispatch 時也擋
    if (targetPoke && pokeCard) {
      const ownerLoc: 'active' | 'bench' = state.players[aIdx].active?.iid === targetPoke.iid ? 'active' : 'bench';
      if (isAbilityNullifiedByPassive(state, aIdx, targetPoke, pokeCard, ability.name, ownerLoc, pool)) {
        return addLog(state, `${pokeCard.name} 的特性「${ability.name}」被對手特性消除，無法使用`, aIdx);
      }
    }

    // 標記已使用（不限次數特性跳過）
    const updatedPlayers = [...state.players] as [PlayerState, PlayerState];
    const updatedP = { ...updatedPlayers[aIdx] };
    // ⭐v6.437 使用特性的那一隻**一律換成新物件**（不限次數特性也一樣，只是不蓋「已使用」）：
    //   有 10 個特性函式寫著 `instInPlay.abilityUsedThisTurn = true`（就地改實體）——實體若沿用舊 state 的物件，
    //   就會連傳進來的舊 state 一起改（引擎是純函式；AI 試打、回放、錦標賽樂觀更新回滾都會讀到壞資料）。
    //   換成新物件後，特性函式從 state 找到的就是這個新物件，就地改只會落在新 state 上。
    //   並且把這個新物件（而不是舊 state 的 targetPoke）交給特性函式當 inst 參數。
    const _markUsed = !UNLIMITED_USE_ABILITY_NAMES.has(ability.name);
    let _actingInst: CardInstance = targetPoke;
    const markUsed = (c: CardInstance): CardInstance => {
      if (c.iid !== action.iid) return c;
      _actingInst = _markUsed ? { ...c, abilityUsedThisTurn: true } : { ...c };
      return _actingInst;
    };
    updatedP.active = updatedP.active ? markUsed(updatedP.active) : null;
    updatedP.bench = updatedP.bench.map(markUsed);
    // v2.91 → v2.93 修正：只有白名單特性（月光循環/使者衝刺）才記錄到
    // abilityNamesUsedThisTurn；一般特性的「每回合 1 次」由 per-instance
    // 的 abilityUsedThisTurn flag 負責。
    if (SHARED_ONCE_PER_TURN_ABILITY_NAMES.has(ability.name)) {
      updatedP.abilityNamesUsedThisTurn = [
        ...(updatedP.abilityNamesUsedThisTurn ?? []),
        ability.name,
      ];
    }
    updatedPlayers[aIdx] = updatedP;

    let newState: GameState = addLog(
      { ...state, players: updatedPlayers },
      `${attacker.name} 使用了 ${pokeCard!.name} 的特性「${ability.name}」！`,
      aIdx
    );
    // 傳入觸發此特性的 CardInstance（以 iid 辨識），避免 ability 實作用
    // name 掃場而在「同回合多隻同名寶可夢發動」時誤中第一隻。
    return abilityFn(newState, aIdx, pool, _actingInst);
  }

  // ── v3.07 Deferred Wave D — 從手牌棄 1 張卡觸發場上特性 ────────────────────
  //   - 超能妙喵｜誘導之尾：棄「悠哉尾草棒」→ 對手備戰 ↔ 戰鬥位互換
  //   - 火神蛾｜熱浪鱗粉：棄「基本【火】能量」→ 對手戰鬥位灼傷
  //   每回合限 1 次（用 abilityNamesUsedThisTurn 追蹤該特性名）。
  if (action.type === 'USE_HAND_DISCARD_ABILITY') {
    if (state.turnPhase !== 'main') return state;
    if (state.pendingSelection) return state;

    const triggerName = action.triggerCardName;
    const fn = ON_DISCARD_FROM_HAND_ABILITIES.get(triggerName);
    if (!fn) return state;

    // gate: 自方場上有 trigger holder
    if (!hasFieldPokemonByName(attacker, triggerName, pool)) return state;
    const triggerInst = findFieldPokemonByName(attacker, triggerName, pool);
    if (!triggerInst) return state;

    // 取對應的 ability name（取首個有 effect 的特性）
    const triggerCard = pool.get(triggerInst.cardId);
    const triggeredAbilityName = triggerCard?.abilities?.[0]?.name;
    if (!triggeredAbilityName) return state;

    // gate: 該 ability 名稱本回合已用過 → 拒絕
    const usedNames = attacker.abilityNamesUsedThisTurn ?? [];
    if (usedNames.includes(triggeredAbilityName)) return state;

    // v6.089：補接中央述詞 —— 超能妙喵／火神蛾都是 Stage1（進化寶可夢），
    //   傳說的熔岩洞在場時它們的特性應被消除；此路徑原本完全沒 gate（與 v6.088 同型漏接）。
    {
      const _hdLoc: 'active' | 'bench' = attacker.active?.iid === triggerInst.iid ? 'active' : 'bench';
      if (triggerCard && !isAbilityHolderEffective(state, triggerInst, triggerCard, aIdx, triggeredAbilityName, _hdLoc, pool)) {
        return addLog(state, `${triggerCard.name} 的特性「${triggeredAbilityName}」目前被消除，無法使用`, aIdx);
      }
    }

    // gate: discardIid 在手牌
    const handIdx = attacker.hand.findIndex(c => c.iid === action.discardIid);
    if (handIdx < 0) return state;
    const discardInst = attacker.hand[handIdx];
    const discardCard = pool.get(discardInst.cardId);
    if (!discardCard) return state;

    // gate: 各 trigger 名稱對應該卡需符合的條件
    if (triggerName === '超能妙喵') {
      if (discardCard.name !== '悠哉尾草棒') return state;
      if (!defender.active || defender.bench.length === 0) return state;
    } else if (triggerName === '火神蛾') {
      if (!isBasicEnergyOfType(discardCard, 'Fire')) return state;
      if (!defender.active) return state;
      if (hasStatusInAnySlot(defender.active, 'burned')) return state; // v5.842 跨三槽:已灼傷(任一槽)則不重複
    }

    // 執行：先把該手牌移入棄牌區 → 標記 → log → call fn
    const newHand = [...attacker.hand];
    newHand.splice(handIdx, 1);
    const newPlayers0: [PlayerState, PlayerState] = [...state.players] as [PlayerState, PlayerState];
    const updatedAttacker: PlayerState = {
      ...attacker,
      hand: newHand,
      discard: [...attacker.discard, discardInst],
      abilityNamesUsedThisTurn: [...usedNames, triggeredAbilityName],
    };
    newPlayers0[aIdx] = updatedAttacker;

    const triggerCardName = pool.get(triggerInst.cardId)?.name ?? triggerName;
    const sLog = addLog(
      { ...state, players: newPlayers0 },
      `${attacker.name} 將「${discardCard.name}」從手牌丟棄，發動 ${triggerCardName} 的特性「${triggeredAbilityName}」！`,
      aIdx
    );
    return fn(sLog, aIdx, pool, triggerInst);
  }

  // ── v3.07 Deferred Wave D — 手牌寶可夢自身為 trigger（USE_HAND_ABILITY） ─────
  //   - 齒輪怪｜緊急迴轉：手牌的這張卡為條件 + 對手場上有 Stage 2 → 放這張卡到備戰
  //   每回合限 1 次 —— v6.225 起以 **iid**（per-instance）追蹤：卡面「若手牌有
  //   這張卡…則可使用1次」主詞是「這張卡」，兩張同名各可用一次（v2.91→v2.93
  //   土龍節節同型教訓；本路徑當年漏修，害第 2 張烈箭鷹ex被誤擋）。
  //   只有 SHARED_ONCE_PER_TURN_ABILITY_NAMES（卡面明寫「使用了其他的『XX』的
  //   回合無法使用」）才共享特性名 —— 由中央 markHandAbilityUsed 分流。
  if (action.type === 'USE_HAND_ABILITY') {
    if (state.turnPhase !== 'main') return state;
    if (state.pendingSelection) return state;

    const handIdx = attacker.hand.findIndex(c => c.iid === action.cardIid);
    if (handIdx < 0) return state;
    const handInst = attacker.hand[handIdx];
    const handCard = pool.get(handInst.cardId);
    if (!handCard) return state;

    const fn = ON_HAND_ACTIVATE_ABILITIES.get(handCard.name);
    if (!fn) return state;

    const abilityName = handCard.abilities?.[action.abilityIndex]?.name;
    if (!abilityName) return state;

    // v6.080：gate 走中央 getHandActivatableAbilities（與兩套 UI 同一份判斷）。
    //   ⚠ 禁在這裡另寫卡名 if —— 三份漂移是既有事故來源（UI 硬編 bench<5 沒走 getBenchLimit）。
    const activatable = getHandActivatableAbilities(state, aIdx, pool);
    const hit = activatable.find(a => a.iid === handInst.iid && a.abilityIndex === action.abilityIndex);
    if (!hit) return state;

    // v6.225 標記已使用 —— per-instance（iid）／SHARED 白名單（特性名）由中央
    //   markHandAbilityUsed 分流（與 getHandActivatableAbilities 的
    //   isHandAbilityOncePerTurnUsed 同一份判斷，禁在這裡另寫一份）。
    const newPlayers1: [PlayerState, PlayerState] = [...state.players] as [PlayerState, PlayerState];
    newPlayers1[aIdx] = markHandAbilityUsed(attacker, abilityName, handInst.iid);
    const sLog = addLog(
      { ...state, players: newPlayers1 },
      `${attacker.name} 從手牌發動 ${handCard.name} 的特性「${abilityName}」！`,
      aIdx
    );
    return fn(sLog, aIdx, pool, handInst);
  }

  // ── 抽牌 ──────────────────────────────────────────────────────────────────
  if (action.type === 'DRAW_CARD') {
    if (state.turnPhase !== 'draw') return state;
    if (attacker.deck.length === 0) {
      // 牌組沒牌 → 對手勝
      return {
        ...state, phase: 'game-over',
        winner: dIdx,
        winReason: `${attacker.name} 牌組耗盡，無法抽牌`,
        log: [...state.log, { turn: state.turn, playerIndex: null, message: `${attacker.name} 無法抽牌，${defender.name} 獲勝！`, timestamp: gameClockNow() }]   // ⭐v6.565 遊戲時鐘
      };
    }
    const drawn = attacker.deck[0];
    attacker.deck = attacker.deck.slice(1);
    attacker.hand = [...attacker.hand, drawn];
    players[aIdx] = attacker;
    return addLog(
      { ...state, players, turnPhase: 'main' },
      `${attacker.name} 抽了 1 張牌（手牌 ${attacker.hand.length} 張）`,
      aIdx
    );
  }

  // ── 附加能量 ──────────────────────────────────────────────────────────────
  if (action.type === 'ATTACH_ENERGY') {
    if (state.turnPhase !== 'main') return state;
    if (attacker.energyAttachedThisTurn) return state; // 每回合限 1 張

    const eIdx = attacker.hand.findIndex((c) => c.iid === action.energyIid);
    if (eIdx < 0) return state;
    const energyCard = attacker.hand[eIdx];
    if (!isEnergy(energyCard.cardId, pool)) return state;
    // >>> v6672-special-energy-hand-lock
    // ⭐v6.672 血紅恐懼：本回合無法從手牌附上特殊能量卡（判準只有一份：isHandEnergyAttachLocked，UI 同用）
    if (isHandEnergyAttachLocked(attacker, pool.get(energyCard.cardId))) return state;
    // <<< v6672-special-energy-hand-lock

    // v5.079：蓋諾賽克特|ACE消弭 — 對手有附道具的蓋諾賽克特時，不能附 ACE SPEC 能量
    //   原 L2699 只擋 PLAY_TRAINER 路徑的 ACE SPEC trainer 卡，沒擋 ATTACH_ENERGY
    //   路徑的 ACE SPEC 能量（新衝天能量 / 古舊能量 / 富裕能量等），玩家回報。
    {
      const energyCardObj = pool.get(energyCard.cardId);
      if (energyCardObj?.tags?.includes('ACE SPEC') && isAceCancelActive(state, aIdx, pool)) {
        return addLog(state,
          `${attacker.name} 因對手「ACE消弭」效果，無法附加 ACE SPEC 能量「${energyCardObj.name}」`,
          aIdx);
      }
    }

    // 找目標寶可夢（出場或備戰）
    let target: CardInstance | null = null;
    if (attacker.active?.iid === action.targetIid) {
      target = attacker.active;
    } else {
      target = attacker.bench.find((c) => c.iid === action.targetIid) ?? null;
    }
    if (!target) return state;
    // Wave 39：卡片層級能量附加鎖（例：晶光花｜侵蝕碎塊）
    if (target.cantAttachEnergyThisTurn) return state;

    // 附加
    target = { ...target, energyAttached: [...target.energyAttached, energyCard] };
    attacker.hand = attacker.hand.filter((_, i) => i !== eIdx);
    attacker.energyAttachedThisTurn = true;

    // 更新 attacker state
    if (attacker.active?.iid === target.iid) attacker.active = target;
    else attacker.bench = attacker.bench.map((c) => (c.iid === target!.iid ? target! : c));

    const targetCard = getCard(target.cardId, pool);
    players[aIdx] = attacker;
    let afterAttach: GameState = addLog(
      { ...state, players },
      `${attacker.name} 將 ${cardLink(energyCard.iid, getCard(energyCard.cardId, pool).name)} 附加到 ${cardLink(target.iid, targetCard.name)}`,   // >>> v6334-attach-energy-log-name
      aIdx
    );
    // ⭐v6.771：特殊能量「從手牌附於…時」（富裕能量抽 4、感應【超】能量搜【超】基本）已收進下面的唯一出口 applyHandAttachReactions
    // v5.539：對手附能反應收斂到中央 fireOnHandEnergyAttached（侵蝕詛咒 OPP_ENERGY_ATTACH_PASSIVE
    //   + 麻痺門牙）。所有「從手牌附能」路徑（手動 ATTACH_ENERGY + 特性/招式填能）共用同一函式，
    //   避免特性填能漏觸發（玩家報耿鬼ex侵蝕詛咒對碧綠之舞等沒生效）。白日夢 END_TURN 留在下方。
    // ⭐v6.540：自動治癒（自方）與對手反應（侵蝕詛咒／麻痺門牙）改走唯一入口 applyHandAttachReactions；
    //   兩種順序結果不同時由持有人選（官方 Q&A L2036；手動附能＝Q&A 的情境 ⇒ ask）。原本固定「先詛咒、後治癒」，
    //   與約 20 個特性附能路徑的「先治癒」相反。白日夢 END_TURN 仍由 fireOnHandEnergyAttached 設旗標、出口處理。
    afterAttach = applyHandAttachReactions(afterAttach, aIdx as 0 | 1, target.iid, pool, 1, { ask: true });
    // v4.996: 先 sweep 自方場面清除「附泡沫【水】能量後身上既有特殊狀態」（卡面後半句）
    afterAttach = clearSpecialEnergyProtectedStatuses(afterAttach, aIdx, pool);
    return clearFestivalVenueProtectedStatuses(afterAttach, pool);
  }

  // ── 宣告招式 ──────────────────────────────────────────────────────────────
  if (action.type === 'ATTACK') {
    if (state.turnPhase !== 'main') return state;
    // v5.769：每次攻擊開頭清「被KO戰鬥位能量快照」（戲法舞步/反轉之風 KO 分支用）。
    // >>> v6517-attack-reject-identity
    // ⭐v6.517 只在真的有快照時才換新物件：原本無條件 { ...state } ⇒ 之後所有「不能攻擊」的退回
    //   （先攻第一回合、能量不足、已攻擊過…）回傳的都不是原物件 ⇒ recordTurnAction 以為攻擊成功，
    //   對手回合面板多一筆「攻擊 XX」（實際什麼都沒發生）。
    if (state._koDefenderSnapshot != null) state = { ...state, _koDefenderSnapshot: null };
    // <<< v6517-attack-reject-identity
    // >>> v6689-double-attack-declare
    if (!canSelectDoubleAttack(state, aIdx, pool, action.attackIndex)) return state;
    // <<< v6689-double-attack-declare
    // v3.0 美洛耶塔ex｜出道演出 — 此寶可夢可在先手第 1 回合使用招式（解除限制）
    const meloettaBypassFirstTurn = state.isFirstTurn && aIdx === state.firstPlayerIdx
      && hasMeloettaExDebut(state, aIdx, pool);
    // v5.214 Bug 3：招式自身標記「在先攻玩家的最初回合也可使用」（信使鳥|急速之禮 / 卡璞・鳴鳴|急速飛行）
    let attackBypassFirstTurn = false;
    if (state.isFirstTurn && aIdx === state.firstPlayerIdx && attacker.active) {
      const atks_ft = getEffectiveAttacks(state, attacker.active, pool);
      const atkName_ft = atks_ft[action.attackIndex]?.atk.name ?? '';
      if (FIRST_TURN_USABLE_ATTACKS.has(atkName_ft)) attackBypassFirstTurn = true;
    }
    if (state.isFirstTurn && aIdx === state.firstPlayerIdx && !meloettaBypassFirstTurn && !attackBypassFirstTurn) return state; // 先手第 1 回合不能攻擊
    if (!attacker.active) return state;
    if (!defender.active) return state;

    const atkNameForStatus = pool.get(attacker.active.cardId)?.name ?? '?';

    // 特殊狀態：睡眠 — 無法攻擊
    if (attacker.active.status === 'asleep') {
      return addLog({ ...state, players, turnPhase: 'end' },
        `${atkNameForStatus} 正在睡眠，無法使用招式！`, aIdx);
    }
    // 特殊狀態：麻痺 — 無法攻擊
    if (attacker.active.status === 'paralyzed') {
      return addLog({ ...state, players, turnPhase: 'end' },
        `${atkNameForStatus} 正在麻痺，無法使用招式！`, aIdx);
    }
    // ⭐v6.595：【混亂】的擲硬幣搬到下方 v6595-attack-gate（官方順序：宣告檢查 → 招式失敗擲幣 → 混亂）。

    // 檢查是否因上回合效果而無法攻擊（個卡）
    if (attacker.active.cantAttackThisTurn) {
      const atkName = pool.get(attacker.active.cardId)?.name ?? '?';
      players[aIdx] = { ...attacker, active: { ...attacker.active, cantAttackThisTurn: undefined } };
      return addLog(
        { ...state, players, turnPhase: 'end' },
        `${atkName} 因上回合效果，本回合無法使用招式！`,
        aIdx
      );
    }
    // v6.113：請假王ex｜懶怠個性已收進 selfAttackPreconditionBlock（見下方那個 gate）。
    //   ⚠ 舊寫法除了自己判一份（漏掉大部分特性消除來源），還會 `turnPhase:'end'`
    //     ——「無法使用招式」不該連回合都耗掉；同維度另兩張（力量抑制者／啟動限制）
    //     都只是拒絕並寫 log。三張統一成同一種行為。


    // v2.92：單招下回合禁用（例：超級勇氣）
    // 檢查當前招式名是否在 blockedAttackNamesThisTurn 中 → 禁用
    // v2.214：用 effective list（含工具招式）
    {
      const attackIdx = action.attackIndex;
      const eff = getEffectiveAttacks(state, attacker.active, pool);
      const attackDef = eff[attackIdx]?.atk;
      const attackName = attackDef?.name;
      const atkName = pool.get(attacker.active.cardId)?.name ?? '?';
      if (isAttackNameBlocked(attacker.active, attackName)) {   // ⭐v6.544 中央判準（含「離開戰鬥場前」）
        return addLog(state,
          attacker.active.blockedAttackNamesUntilExit?.includes(attackName!) ? `${atkName} 離開戰鬥場前無法使用「${attackName}」` : `${atkName} 因上回合效果，本回合無法使用「${attackName}」`,
          aIdx);
      }

      // v5.967 玩家層級招式冷卻(天仙石)：自己全場任一隻上個自己回合用過此招 → 禁用(卡面「自己的寶可夢」)。
      //   讀中央 attackUsedLastSelfTurn(招式結算自動蓋章、不隨撤退/換位/離場清除)，涵蓋撤退再回、第二張同名卡。
      //   ⭐v6.428 判準收斂到中央 isPlayerLevelAttackOnCooldown（getAvailableAttacks 共用同一份，Rule 38）
      if (isPlayerLevelAttackOnCooldown(state, aIdx, attackName)) {
        return addLog(state,
          `${atkName}：上個自己的回合已使用過「${attackName}」，本回合無法使用`,
          aIdx);
      }

      // v2.219 — 後攻方最初回合限定招式（吼叫尾ex｜絕叫、甜甜螢｜慢芬香）
      // 卡面：「這個招式只可在後攻玩家的最初回合使用。」
      // ⭐ v6.103 修死招：原本判 `state.isFirstTurn && isSecondPlayer`，這個組合**永遠不成立** ——
      //   `isFirstTurn` 的語意是「**先攻方**的第 1 個回合」，END_TURN finalize 無條件寫
      //   `isFirstTurn: false`，所以輪到後攻方時它早就是 false ⇒ 這兩張卡的招式在真實對局
      //   （UI 反白 + 引擎攔截）**完全打不出來**。
      //   正解用 turn：`newTurn` 只在**後攻方**結束回合時 +1（見 END_TURN 的 v?.? 註解），
      //   故「turn === 1 且行動者是後攻方」＝ 後攻玩家的最初回合。與 items_misc.ts v4.940
      //   幫忙鈴／悠哉尾草棒 的修法（改用 st.turn）同一慣例。
      // ⭐v6.438：判準搬進中央 ATTACK_USE_PRECONDITION（attack-use-precondition.ts 的 secondPlayerFirstTurnOnlyBlock），
      //   由下方的 per-attack 使用前提統一判（借招候選也問同一份）。
      // >>> v6350-attack-precondition
      // ⭐⭐v6.350 中央 per-attack 使用前提（`ATTACK_USE_PRECONDITION`）。
      //   key 的組法與下方 `effectKey` **完全相同**（招式來源卡名｜招式名），
      //   所以道具招式與借招都會正確命中。
      //   ⚠ 與 `getAvailableAttacks`（UI 反白）**共用同一份**述詞 —— 兩處各寫一份的下場
      //     見 v6.103／v6.131：「按鈕亮著卻送不出去」或「明明可以打卻反白」。
      //   ⚠ 這是 per-attack；「這隻寶可夢所有招式都不能用」走 selfAttackPreconditionBlock（下方）。
      if (attackName) {
        const _preKey = `${eff[attackIdx]?.sourceCardName ?? atkName}|${attackName}`;
        const _preFn = ATTACK_USE_PRECONDITION.get(_preKey);
        const _preWhy = _preFn ? _preFn(state, aIdx, pool) : null;
        if (_preWhy) return addLog(state, _preWhy, aIdx);
      }
      // <<< v6350-attack-precondition
    }

    // 玩家級「本回合所有寶可夢皆無法使用招式」（例：電擊魔獸｜雷電在地）
    if (attacker.noAttacksThisTurn) {
      const atkName = pool.get(attacker.active.cardId)?.name ?? '?';
      return addLog(
        // >>> v6689-double-attack-player-lock
        spendSecondAttack({ ...state, players, turnPhase: 'end' }, aIdx),
        // <<< v6689-double-attack-player-lock
        `${attacker.name} 因雷電在地類效果，本回合所有寶可夢無法使用招式（${atkName} 強制結束攻擊階段）！`,
        aIdx
      );
    }

    // v6.080：「只有在…時，這隻寶可夢才可使用招式」型**自身條件 gate** 中央收斂。
    //   原本只有 力量抑制者 一張，硬編在這裡與 getAvailableAttacks 兩處（易漂移）。
    //   ⚠ 兩處必須用同一個述詞，否則會出現「按鈕亮著但點了沒反應」/「明明可以打卻反白」。
    {
      const blockReason = selfAttackPreconditionBlock(state, aIdx, pool);
      if (blockReason) return addLog(state, blockReason, aIdx);
    }

    const attackerCard = getCard(attacker.active.cardId, pool);
    // v2.214：合併工具招式（招式學習器 螢石 / 核心記憶碟 等）
    //   - 招式 source 為 tool 時，effectKey 用 tool 名（非 attackerCard 名）
    //   - 阻礙之塔下 tool 失效 → getEffectiveAttacks 已過濾
    const eff = getEffectiveAttacks(state, attacker.active, pool);
    const effEntry = eff[action.attackIndex];
    if (!effEntry) return state;
    const attack = effEntry.atk;
    const sourceName = effEntry.sourceCardName;
    const isToolAttack = effEntry.isFromTool;

    // 確認能量足夠（v2.103 傳 state+aIdx 讓 canAffordAttack 能判定大竺葵繁茂 / 燃火能量倍率）
    // v2.127 多傳 attack.name 讓 canAffordAttack 能判定 酋雷姆｜反等離子 條件式減費
    // v2.78 凍結獠牙 — 全場低能量鎖招（player-level）
    // >>> v6689-double-attack-frozen-fangs
    if (frozenFangsBlocksAttack(state, aIdx, attacker.active, pool)) {
      // v5.250：必須設 turnPhase='end' 強制進入 end phase，否則 AI 反覆 retry attack 造成無限迴圈
      //   玩家回報：對手用含羞苞癢癢花粉後 AI 想攻擊但能量 ≤ 2 觸發凍結獠牙 lock → 卡住
      return addLog(spendSecondAttack({ ...state, turnPhase: 'end' }, aIdx),
        '[凍結獠牙]能量 ≤ 2 的寶可夢無法使用招式（自動進入結束階段）', aIdx);
    }
    // <<< v6689-double-attack-frozen-fangs
    if (!canAffordAttack(attacker.active, attack.cost, pool, state, aIdx, attack.name)) return state;
    // >>> v6595-attack-gate
    // ⭐v6.595 出招前的擲硬幣判定（站長 2026-10-23 核對官方後裁定修正；判準見 $lib/game/attack-gate.ts）。
    //   官方《進階玩家規則教學手冊》「使出招式的順序」：1 宣告（上面所有「能不能使用」的檢查；不能宣告就不擲任何硬幣）
    //   → 2a「招式失敗」類硬幣（潑沙／墨汁噴射）→ 2b【混亂】→ 3 招式效果。Q&A L604 潑油、L1121 潑膠：先擲那個效果的硬幣，正面才擲混亂。
    //   原本：混亂在所有宣告檢查之前、也在 2a 之前擲 ⇒ 不能宣告的招式也會擲混亂、反面吃 30；2a 會失敗的局面先吃混亂自傷。
    //   兩步出招：第二步（attackGatePassed 對得上）不重擲；`_gateOnly` 正面就記下 attackGatePassed 停下來等玩家選擇。
    const _gatePassedBefore = attackGateMatches(state, aIdx, action.attackIndex);
    // >>> v6684-energy-gate-snapshot
    const declaredAttackForRetry = _gatePassedBefore ? state : undefined;
    // <<< v6684-energy-gate-snapshot
    if (state.attackGatePassed) state = { ...state, attackGatePassed: null };
    if (!_gatePassedBefore) {
      // 潑沙 / 墨汁噴射類：下次使用招式時擲 N 次硬幣，只要有反面則招式失敗。
      if (attacker.active.attackFailureFlipCountThisTurn && attacker.active.attackFailureFlipCountThisTurn > 0) {
        const flipCount = attacker.active.attackFailureFlipCountThisTurn;
        let s = state;
        let hasTails = false;
        for (let i = 1; i <= flipCount; i++) {
          const heads = Math.random() < 0.5;
          if (!heads) hasTails = true;
          s = addLog(s, `干擾命中判定：第 ${i}/${flipCount} 次擲硬幣 — ${heads ? '正面' : '反面'}`, aIdx);
        }
        const nextActive = { ...attacker.active };
        delete nextActive.attackFailureFlipCountThisTurn;
        players[aIdx] = { ...attacker, active: nextActive };
        if (hasTails) {
          // >>> v6689-double-attack-interference
          return addLog(spendSecondAttack({ ...s, players, turnPhase: 'end' }, aIdx), '干擾命中判定：出現反面，招式失敗！', aIdx);
          // <<< v6689-double-attack-interference
        }
        state = addLog({ ...s, players }, '干擾命中判定：全部正面，招式繼續', aIdx);
      }
      // 特殊狀態：混亂 — 擲硬幣，反面自身受 30 傷害且攻擊失敗
      // v2.182：補上「自傷致 KO」流程 — 30 自傷可能讓寶可夢昏厥（HP ≤ 30 + 已有傷害指示物）
      if (attacker.active.status === 'confused') {
        // >>> v6520-retry-badge-confusion
        // ⭐v6.520（官方 Q&A 深淵之瞳：重試徽章只能重擲「因招式」擲的硬幣，混亂的擲幣不是）：
        //   重試徽章的重跑（_retryBadgeAlreadyAsked）一定是第一次混亂擲出正面、招式才有擲幣 ⇒ 沿用正面，不重擲、
        //   也不從「保留結果」佇列拿值（原本：選重擲連混亂一起重擲；選保留時混亂先吃掉第 1 枚，招式的硬幣整排錯位）。
        const _retryReplay = action._retryBadgeAlreadyAsked === true || action._preventKoOrder != null;   // ⭐v6.521 防昏厥順序重跑同理
        const flipResult = _retryReplay
          ? { state: addLog(state, '混亂：沿用剛才的擲硬幣結果（正面）〔重試徽章不重擲混亂的硬幣〕', aIdx), heads: 1 }
          : flipCoinsWithLog(state, 1, '混亂', aIdx);
        // <<< v6520-retry-badge-confusion
        state = flipResult.state;
        const coin = flipResult.heads === 1;
        if (!coin) {
          // >>> v6689-double-attack-failed
          state = spendSecondAttack(state, aIdx);
          // <<< v6689-double-attack-failed
          const selfDmg = (attacker.active.damage ?? 0) + (attacker.active.confusionSelfDamageCounters ?? 3) * 10; // v5.679 自傷指示物可被改寫(錯亂閃光=8)
          const atkHP = getEffectiveHP(attacker.active, pool, state);
          const atkCard = pool.get(attacker.active.cardId);
          if (atkHP > 0 && selfDmg >= atkHP) {
            // 混亂自傷致 KO → 對手取獎賞
            const koDiscard: CardInstance[] = [
              { ...attacker.active, damage: selfDmg },
              ...attacker.active.energyAttached,
              ...getAllAttachedTools(attacker.active),
              ...(attacker.active.evolvedFromStack ?? []),
            ];
            const newAttacker: PlayerState = {
              ...attacker,
              discard: [...attacker.discard, ...koDiscard],
              active: null,
            };
            players[aIdx] = newAttacker;
            // ⭐v6.672 障眼法（混亂自傷昏厥也擋；昏厥前的盤面 state 判）
            const _bnX = blindKoNoPrizeNote(state, state.players[aIdx].active, atkCard, aIdx, pool);
            const koPrizes = _bnX ? 0 : (atkCard ? prizesForKO(atkCard) : 1);
            // v5.882：取獎收斂到中央 addPendingPrize(與一般 KO 一致):有正面朝上獎賞開逐張 picker 讓
            //   取獎方選、私訊揭示取得的卡名(對手看張數)、取完獎賞勝負判定。原 direct-slice 繞過此三者。
            let s = addLog({ ...state, players, turnPhase: 'end' as const },
              `${atkNameForStatus} 陷入混亂，自身受到 30 傷害並昏厥！`, aIdx);
            if (_bnX) s = markBlindKoNoPrize(s, _bnX, aIdx, true);   // ⭐v6.672 障眼法（log＋奇跡之吻不擲）
            s = addPendingPrize(s, dIdx, koPrizes, pool);
            if (s.phase === 'game-over') return s;  // addPendingPrize 內部已判「取完所有獎賞獲勝」
            // >>> v6493-kiss-confusion
            // ⭐v6.493 站長裁定 2：對手的戰鬥寶可夢自己把自己弄昏厥（混亂自傷）⇒ 對手擲奇跡之吻
            s = miracleKissOnActiveFaint(s, aIdx, pool);
            if (s.phase === 'game-over') return s;
            // <<< v6493-kiss-confusion
            if (newAttacker.bench.length === 0) {
              return { ...s, phase: 'game-over', winner: dIdx, winReason: `${newAttacker.name} 沒有可上場的寶可夢` };
            }
            return s;  // active=null → UI 自動 popup SEND_NEW_ACTIVE(prize picker 未解時會被 gate 擋到取完)
          }
          // 沒 KO：扣 30 傷然後 turnPhase=end
          // ⭐v6.595 以目前的 players[aIdx] 為底（上面 2a 已清掉「招式失敗」旗標；用 attacker 會把它寫回去）
          players[aIdx] = { ...players[aIdx], active: { ...(players[aIdx].active ?? attacker.active), damage: selfDmg } };
          return addLog({ ...state, players, turnPhase: 'end' },
            `${atkNameForStatus} 陷入混亂，自身受到 30 傷害，攻擊失敗！`, aIdx);
        }
        // 正面：繼續正常攻擊
      }
    }
    if (action._gateOnly) {
      // >>> v6684-mark-declared-attack
      return addLog(recordAttackGatePassed(state, aIdx, action.attackIndex),
        `${atkNameForStatus}：出招前的擲硬幣判定通過，請選擇「${attack.name}」的內容`, aIdx);
      // <<< v6684-mark-declared-attack
    }
    // <<< v6595-attack-gate

    // v4.898 重試徽章：snapshot pre-ATTACK 狀態（用於玩家選「重擲」時 revert）
    // 並 clear coinFlippedThisAttack flag（flipCoinsWithLog 若被呼叫會設回 true）
    // v5.165：同時 clear _machineGunLastFlips（避免上一招式殘留誤觸 modal 顯示）
    const preAttackStateForRetry: GameState = state;
    // v5.262：ATTACK 開頭 clear coinFlippedThisAttack + _machineGunLastFlips
    //   _retryInjectedFlipsQueue 在「玩家選 keep 重跑」路徑由 keep handler 已設好, 此處 ATTACK 開頭
    //   只清 queue 若不是 retry-replay (action._retryBadgeAlreadyAsked !== true).
    const isRetryReplay = action._retryBadgeAlreadyAsked === true || action._preventKoOrder != null;   // ⭐v6.521 防昏厥順序重跑也沿用剛才的擲幣
    state = {
      ...state,
      coinFlippedThisAttack: false,
      _attackerActiveBonusDone: false,  // v5.517 每次攻擊重置攻擊方加成 guard
      // >>> v6413-attack-self-penalty-reset
      // ⭐v6.413：招致削傷的「本次攻擊快照」也要每次攻擊重置，
      //   否則上一招的 -N 會漏到這一招（旗標本身早就被消耗掉了）。
      _attackSelfPenalty: undefined,
      // <<< v6413-attack-self-penalty-reset
      _machineGunLastFlips: undefined,
      // 重跑時保留 queue; 一般攻擊清空殘留 queue (防呆)
      _retryInjectedFlipsQueue: isRetryReplay ? state._retryInjectedFlipsQueue : undefined,
    };
    players[aIdx] = state.players[aIdx];
    players[(1-aIdx) as 0|1] = state.players[(1-aIdx) as 0|1];

    // ── 招式前置效果（修改傷害 / 丟棄能量等）────────────────────────────────
    // v2.214：tool 招式用 tool 名做 key（例：'招式學習器 螢石|螢石'）
    const effectKey = `${sourceName}|${attack.name}`;
    const preFn = ATTACK_PRE.get(effectKey);
    let workingState: GameState = { ...state, players };
    // v3.9994/v3.9995：UX 補強 — 璀璨結晶 cost -1 效果觸發時明確 addLog
    //   v3.9995 措辭調整：說明「玩家可選任意屬性」配對成功
    {
      const attackerCardForLog = pool.get(attacker.active.cardId);
      const isTeraForLog = attackerCardForLog?.tags?.includes('太晶');
      const toolsJammedForLog = isToolsJammed(state, pool);
      if (isTeraForLog && !toolsJammedForLog && attack.cost.length > 0) {
        for (const t of getAllAttachedTools(attacker.active)) {
          const tc = pool.get(t.cardId);
          if (tc?.name === '璀璨結晶') {
            workingState = addLog(workingState, '璀璨結晶：本招式所需能量 -1 個（任意屬性皆可，可彈性選擇免除哪一顆）', aIdx);
            break;
          }
        }
      }
    }
    let baseDamage = parseInt(attack.damage ?? '0', 10) || 0;
    // v2.92：回力鏢能量 revive 快照 — 用於招式效果後把被丟棄的回力鏢能量重附回原本寶可夢。
    // 卡面：「若因附有這張卡的寶可夢使用的招式的效果使這張卡被丟棄，
    //         則在招式的傷害與效果的影響之後，重新附於原本的寶可夢身上。」
    // 實作：snapshot 開打時 attacker.active 上所有「回力鏢能量」的 iids，
    //       regPre/regPost 結束後檢查這些 iids 是否被搬到 attacker 的棄牌區，
    //       若有 & attacker.active iid 未變 → 撤回棄牌、回附到 active.energyAttached。
    const boomerangSnapshotIids: string[] = attacker.active.energyAttached
      .filter(e => pool.get(e.cardId)?.name === '回力鏢能量')
      .map(e => e.iid);
    const boomerangAttackerActiveIid: string = attacker.active.iid;
    // v2.195 燃料【火】能量 revive 快照（卡面：「若因附有這張卡的【火】寶可夢
    // 使用的招式的效果使這張卡被丟棄，則在招式的傷害與效果的影響之後，這張卡
    // 放回手牌。」）
    // 條件：attacker.active 是【火】寶可夢 + 身上有燃料【火】能量。
    // 實作：snapshot 開打前 attacker.active 上所有「燃料【火】能量」iids；
    //       attack 結束後若這些 iid 出現在 attacker.discard，撈回 attacker.hand。
    // >>> v6402-fuel-fire-holder
    // ⭐v6.402「附有這張卡的【火】寶可夢」＝場上**有效**屬性（中央述詞）。
    const fuelFireSnapshotIids: string[] = fieldPokemonHasType(state, aIdx, attacker.active, pool, 'Fire')
    // <<< v6402-fuel-fire-holder
      ? attacker.active.energyAttached
          .filter(e => pool.get(e.cardId)?.name === '燃料【火】能量')
          .map(e => e.iid)
      : [];
    // Session 33 引擎旗標：招式可聲明
    //   skipWeakRes    ：傷害不計算弱點 / 抵抗力（同時跳兩個 — 卡面「不計算弱點・抵抗力」）
    //   skipResistance ：(v4.495) 只跳抵抗力（卡面「不計算抵抗力」— 岩石投擲類）
    //   skipWeakness   ：(v4.495) 只跳弱點（卡面「不計算弱點」— 激怒咒詛類）
    //   skipDefEffects ：傷害不計算對手戰鬥寶可夢身上的「附加效果」
    //                    （含被動減傷特性、防禦道具、下次被攻擊 -N、條件式完全免疫）
    let skipWeakRes = false;
    let skipResistance = false;
    let skipWeakness = false;
    let skipDefEffects = false;
    // v2.992 PASSIVE_ATTACKER_BUFF（波盪水ex 藏青浪濤）— 攻擊者持有特性 → 自動 skipDefEffects
    if (attackerCard?.abilities) {
      for (const ab of attackerCard.abilities) {
        const buf = PASSIVE_ATTACKER_BUFF.get(ab.name);
        if (!buf?.skipDefEffects && !buf?.skipResistance) continue;
        // ⭐ v6.202：原本**完全沒有** gate。波盪水ex 是「擁有規則的寶可夢」⇒
        //   鐵荊棘ex｜初始化 會消除它；攻擊者依定義在戰鬥場 ⇒ 暗夜羽擊兩型亦然。
        if (!isAbilityHolderEffective(workingState, attacker.active, attackerCard, aIdx, ab.name, 'active', pool)) continue;
        if (buf.skipDefEffects) skipDefEffects = true;
        if (buf.skipResistance) skipResistance = true;   // ⭐v6.672 練過的手臂（只跳抵抗力，弱點照算）
      }
    }
    // v3.892：attack-time snapshot — 紀錄宣告當時對手場上是否有花之帷幔（謝米）。
    //   PTCG 規則「招式效果同時 resolve」— 即使謝米被招式 KO，攻擊宣告當時
    //   花之帷幔有效，備戰仍應免疫此招式傷害。POST 階段 defender.active 可能 KO=null，
    //   故需 snapshot 一個 transient flag 給 hitBenchPickPost / hitBenchAll 讀。
    const attackTimeOppFlowerVeil = hasFlowerVeil(state, dIdx, pool);
    workingState = { ...workingState, _attackTimeOppFlowerVeil: attackTimeOppFlowerVeil };
    // v5.987：美納斯|平穩境地 attack-time snapshot(比照花之帷幔)。宣告當時各玩家是否有生效平穩境地→
    //   即使美納斯被同一招式 KO，此招的回手效果(無限之影/潛者捕捉等)仍依宣告當時判定被擋。
    workingState = { ...workingState, _attackTimeCalmGround: [
      _hasCalmGround(state, 0, pool), _hasCalmGround(state, 1, pool),
    ] as [boolean, boolean] };
    // >>> v6357-field-wide-retal-snapshot-set
    // ⭐v6.357 站長裁定 C-7：field-wide 受傷反擊（怨恨旋渦／群聚反擊）的「宣告當時」快照。
    //   站長逐字：「備戰那一份傷害先結算 ⇒ 弱丁魚先昏厥離場，但還是要計算他當初留下的特性，
    //   因此還是要在使用招式的寶可夢身上放置3個傷害指示物」
    //   ⚠ 刻意沿用 _attackTimeCalmGround 的**同一個**設定點（Rule 38：不另開 ATTACK 起點 hook），
    //     且每次 ATTACK 都無條件重設 ⇒ 上一回合的殘留不可能跨回合誤觸發。
    //   ⚠ clear 只放在 applyAction wrapper（見該處註解），不可搬到下方那一疊 snapshot clear。
    //   ⚠⚠v6.359：形狀是 { p1, p2 } **不是** [a, b] —— Firestore 禁止巢狀陣列，tuple-of-array
    //     會讓整份盤面寫不進房間（v6.056 事故；守衛 scripts/test-firestore-nested-array.mjs）。
    workingState = { ...workingState, _attackTimeFieldWideRetal: {
      p1: snapshotFieldWideRetalHolders(state, 0, pool), p2: snapshotFieldWideRetalHolders(state, 1, pool),
    } };
    // <<< v6357-field-wide-retal-snapshot-set
    // >>> v6368-life-restraint-snapshot-set
    // ⭐⭐v6.368 站長裁定 六-10（逐字：「一起修」）：伊裴爾塔爾｜生命制約 是同一個句型家族
    //   （「只要這隻寶可夢在場上，對手的…無法…」）的一員，而它的**唯一**消費點
    //   markHealsByDamageDecrease 排在 applyActionImpl 的最尾端 ⇒ 持有者被同一招打死之後
    //   才被讀到 ⇒ 對手用「打死伊裴爾塔爾 ＋ 同一招吸血」就能繞過。依裁定改成**宣告當時**判定。
    //   ⚠ 刻意沿用 _attackTimeCalmGround 的**同一個**設定點（Rule 38：不另開 ATTACK 起點 hook），
    //     且每次 ATTACK 都無條件重設 ⇒ 上一回合的殘留不可能跨回合誤觸發。
    //   ⚠ clear 只放在 applyActionImpl 尾段（比照 v6.357）—— 消費點就在那之前一點點。
    //   ⚠⚠ 形狀是 { p1, p2 } **不是** [a, b]：Firestore 禁止巢狀陣列（v6.056 事故）。
    workingState = { ...workingState, _attackTimeLifeRestraint: {
      p1: _hasLifeRestraint(state, 0, pool), p2: _hasLifeRestraint(state, 1, pool),
    } };
    // <<< v6368-life-restraint-snapshot-set
    // v5.186：抵抗之幕 同 pattern — 玩家回報多龍巴魯托ex 幻影奇襲 對戰急凍鳥時
    //   急凍鳥被 KO 後 6 個指示物還能放到備戰；規則上同招式 resolve 視為同時，
    //   攻擊宣告當時抵抗之幕生效，備戰「火箭隊的」基礎寶可夢仍應免疫此招式效果。
    const attackTimeOppRocketVeil = hasRocketVeil(state, dIdx, pool);
    workingState = { ...workingState, _attackTimeOppRocketVeil: attackTimeOppRocketVeil };
    // v5.237：球形盾牌 同 pattern — 對手戰鬥位蟲甲聖被幻影奇襲類 AOE 招式 KO 後，
    //   state 已沒蟲甲聖 → hasBugAegislashShield 返 false → 備戰失去保護。
    //   snapshot 攻擊宣告當時是否有球形盾牌 holder，resolveBenchGuard 內 OR fallback 讀。
    const attackTimeOppBugShield = hasBugAegislashShield(state, dIdx, pool);
    workingState = { ...workingState, _attackTimeOppBugShield: attackTimeOppBugShield };
    // v5.325 太古防壁 attack-time 能量快照 — 卡面「能量為 N 個以下」依【發動攻擊宣告時】
    //   攻擊方能量單位數計，不計入招式自身條件丟棄（判例：三重冰霜類自丟能量招式仍以開打前計）。
    const attackTimeAttackerEnergyUnits = totalEnergyUnits(attacker.active.energyAttached, pool, state, aIdx, attacker.active);
    workingState = { ...workingState, _attackTimeAttackerEnergyUnits: attackTimeAttackerEnergyUnits };
    // >>> v6414-attack-time-attack-name-set
    // ⭐⭐⭐v6.414：本次攻擊宣告的招式名 —— 招式限定的下回合加傷／覆寫要靠它比對。
    //   ⚠ 刻意沿用**同一個**設定點（Rule 38：不另開 ATTACK 起點 hook），
    //     這樣延後結算／狙擊路徑讀到的也是同一份快照。
    workingState = { ...workingState, _attackTimeAttackName: attack.name };
    // <<< v6414-attack-time-attack-name-set
    workingState = { ...workingState, _attackTimeAttacker: { iid: attacker.active!.iid, cardId: attacker.active!.cardId } };   // ⭐v6.771 宣告招式的寶可夢
    // >>> v6689-double-attack-snapshot
    if (attackerCard.abilities?.some(ability => isRepeatAttackAbility(ability.name))) {
      workingState = { ...workingState, _attackTimeRepeatFirst: isFestivalDanceFirstAttack(state, aIdx, pool, action.attackIndex) };
    }
    // <<< v6689-double-attack-snapshot
    // >>> v6373-as-of-declaration-holders-set
    // ⭐⭐⭐v6.373 站長裁定 A-3（逐字：「凡是有這種類似的狀況，請你都比照 謝米［特性］花之帷幔
    //   的判定邏輯」）：上面那 5 份 boolean 快照只記「宣告當時生沒生效」，分不出持有者後來是
    //   **昏厥離場**（仍算數）還是**被主動移出場**（不算數 —— 仙子伊布ex｜天仙石 把對手備戰
    //   洗回牌庫）。⇒ 這裡補記**持有者 iid**，判準集中在 src/lib/game/as-of-declaration.ts。
    //   ⚠ 刻意沿用 _attackTimeCalmGround 的**同一個**設定點（Rule 38：不另開 ATTACK 起點 hook），
    //     且每次 ATTACK 都無條件重設 ⇒ 上一回合的殘留不可能跨回合誤觸發。
    //   ⚠ clear 只放在 applyActionImpl 尾段（比照 v6.357／v6.368）。
    //   ⚠⚠ 形狀是 { p1, p2 } 的物件 map **不是** [a, b]：Firestore 禁止巢狀陣列（v6.056 事故）。
    workingState = { ...workingState, _attackTimeHolders: {
      p1: collectAsOfDeclarationHolders(state, 0, pool), p2: collectAsOfDeclarationHolders(state, 1, pool),
    } };
    // <<< v6373-as-of-declaration-holders-set

    // v3.03：preFn 可額外回傳 breakdown，把內部多步加法（如赫月瘋狂啃咬 7×30+100）
    //        展開為多個 term，UI 顯示更易懂。
    let preBreakdown: { value: number; label: string }[] | undefined;
    if (preFn) {
      // >>> v6367-attacker-pre-baseline
      // ⭐⭐v6.367 站長裁定 六-9：攻擊方那一側的「在造成傷害前…」快照也要對齊
      //   （v6.351 只修了防守方那一半）。這裡先留下「PRE 跑之前」的攻擊方 PlayerState
      //   **參考**，下面才分得出「PRE 到底換掉了哪些欄位」。
      // ⚠ 只存參考、不深拷貝：本引擎一律以「整個換掉物件」的方式更新 PlayerState／
      //   CardInstance（沒有就地 mutate 的寫法），所以「參考相同」＝「PRE 沒動過這個欄位」。
      const _v6367AtkBeforePre = workingState.players[aIdx];
      // <<< v6367-attacker-pre-baseline
      // >>> v6684-attack-energy-validation
      // >>> v6703-attack-source
      const preResult = runAttackPreWithEnergySelection(effectKey, preFn, workingState, aIdx, pool, action, attack);
      // <<< v6703-attack-source
      if (preResult.invalidEnergySelection) {
        if (declaredAttackForRetry) return declaredAttackForRetry;
        // 單步 ATTACK 也可能已經擲出正面。重選時沿用判定，避免重擲或改做其他動作。
        return attackNeedsGateFlip(attacker.active)
          ? recordAttackGatePassed(preAttackStateForRetry, aIdx, action.attackIndex)
          : preAttackStateForRetry;
      }
      // <<< v6684-attack-energy-validation
      workingState = preResult.state;
      baseDamage = preResult.damage;
      if (preResult.skipWeakRes) skipWeakRes = true;
      if (preResult.skipResistance) skipResistance = true;  // v4.495
      if (preResult.skipWeakness) skipWeakness = true;      // v4.495
      if (preResult.skipDefEffects) skipDefEffects = true;
      if (preResult.breakdown && preResult.breakdown.length > 0) {
        preBreakdown = preResult.breakdown;
      }
      // >>> v6351-resync-defender-after-pre
      // ⭐⭐⭐v6.351 ATTACK_PRE 跑完之後，把 `defender` 這個**快照**重新對齊 workingState。
      //
      // ⚠⚠ `const defender = { ...players[dIdx] }` 是在 applyAction 最上面就抓走的快照，
      //   而整條傷害管線（弱點／抵抗力、減傷道具、有效 HP、免疫閘…）讀的全是這個快照
      //   ⇒ 凡是卡面寫「**在造成傷害前**…」的 PRE 效果，對**這一次**的傷害結算完全無效。
      //   v6.351 實測（`__m6a/probe_tooldiscard.mjs`）：藏瑪然特｜彈落 20 點、對手戴著霹霹果
      //   （「受到對手的【鋼】寶可夢招式的傷害時，那個傷害『-60』點，將這張卡丟棄」）⇒
      //   log 明明已經寫「彈落：丟棄 … 的道具「霹霹果」」，接著卻還是印「霹霹果：招式傷害 -20」，
      //   最終傷害 **0**（卡面應為 20）。受影響的是**全部 9 張**「造成傷害前丟道具」家族的卡。
      //
      // ⇒ 用 Object.assign 就地對齊（`defender` 是 const **物件**，屬性可寫），
      //   讓後面的傷害管線看到「PRE 之後」的盤面 —— 這就是卡面「在造成傷害前」的字面意思。
      // ⚠ 一律整個 PlayerState 對齊（不只 active）：PRE 可能同時動到 discard／bench，
      //   只同步 active 會讓後面把整個 `defender` 寫回 players 時吃掉那些改動。
      // ⚠ **只對齊 defender，不動 attacker**：attacker 側在 PRE 之前就已經被本函式其他地方
      //   （旗標蓋章之類）動過，整個覆蓋回去會把那些改動洗掉。 // ⭐v6373-c14-stale-comment
      //   （⭐v6.373 C-14：原文寫「費用支付、旗標蓋章」—— PTCG 招式費用**不支付**、能量留在身上，
      //     engine.ts 全檔也沒有任何攻擊費用扣除；v6.367 的平行註解早已只寫「旗標蓋章之類」。）
      //   攻擊方自身的
      //   「造成傷害前丟自己的能量」是否也該同步，另案處理（見 changelog 待裁示）。
      Object.assign(defender, workingState.players[dIdx]);
      // <<< v6351-resync-defender-after-pre
      // >>> v6367-resync-attacker-after-pre
      // ⭐⭐⭐v6.367 站長裁定 六-9：**攻擊方**那一份快照也要對齊（與上面 defender 那一格並列）。
      //
      // ⚠⚠ `const attacker = { ...players[aIdx] }` 和 defender 一樣，是在 handlePlaying
      //   最上面就抓走的快照，而整條傷害管線讀的都是它：
      //     damageBonusThisTurn／nextOwnAttackPenalty／gladionDuelBonusThisTurn／
      //     伏特【雷】能量張數／attacker 身上道具的 TOOL_ATTACK_BONUS／
      //     collectPassiveAttackBonuses／damageBoostFightingThisTurn／腎上腺力量的【惡】能量／
      //     karateKingBonusThisTurn／unrudaBonusThisTurn／
      //     getAttackerEffectiveTypes（弱點・抵抗力用的攻擊方屬性）…
      //   ⇒ 卡面寫「在造成傷害前，…（改變攻擊方自己的狀態）」的效果，對**這一次**的
      //     傷害結算會完全無效 —— 與 v6.351 修掉的防守方那一半是同一個洞。
      //
      // ⚠ 為什麼不能照抄 v6.351 的 `Object.assign(attacker, …)` 一行：那是**整份覆蓋**，
      //   只要本函式在 PRE 之前動過 `attacker`（旗標蓋章之類），覆蓋就會把那些變更洗掉。
      //   ⇒ 這裡改成「**只把 PRE 造成的差異疊上去**」：逐欄位比對 PRE 前／後的 PlayerState，
      //     只有 PRE 真的換掉的欄位才寫回快照；PRE 沒碰過的欄位一律保留快照原值
      //     ⇒ 結構上不可能蓋掉 PRE 之前發生的任何變更。
      // ⚠ 一律比整個 PlayerState（不只 active）：PRE 可能同時動到 discard／bench／hand，
      //   只同步 active 會在後面把 `attacker` 寫回 players 時吃掉那些改動（同 v6.351 的理由）。
      {
        const _after = workingState.players[aIdx] as unknown as Record<string, unknown>;
        const _before = _v6367AtkBeforePre as unknown as Record<string, unknown>;
        const _dst = attacker as unknown as Record<string, unknown>;
        const _keys = Object.keys(_after);
        for (const _k of Object.keys(_before)) if (!(_k in _after)) _keys.push(_k);
        for (const _k of _keys) if (_after[_k] !== _before[_k]) _dst[_k] = _after[_k];
      }
      // <<< v6367-resync-attacker-after-pre
    }

    // v3.02 傷害公式累積器 — 每個 modifier 點推一個 term，最後組合成可讀公式。
    //   sign: '=' 為基礎；'+' / '-' 為加減；'×' 為倍率（弱點 ×2 等）。
    //   value 為純數值（非倍率時）；倍率時 value 是倍數本身（×2 → value=2）。
    // v3.03：若 preFn 回傳 breakdown，第一項當 base，後續為 + term；否則沿用單一 base。
    type FormulaTerm = { sign: '=' | '+' | '-' | '×'; value: number; label: string };
    const formula: FormulaTerm[] = [];
    if (preBreakdown && preBreakdown.length > 0) {
      formula.push({ sign: '=', value: preBreakdown[0].value, label: preBreakdown[0].label });
      for (let i = 1; i < preBreakdown.length; i++) {
        formula.push({ sign: '+', value: preBreakdown[i].value, label: preBreakdown[i].label });
      }
    } else {
      formula.push({ sign: '=', value: baseDamage, label: '基礎' });
    }

    // >>> v6408-attacker-bonus-central
    // ⭐⭐⭐v6.408 收斂：攻擊方的 11 項傷害加成**只剩一份實作**（IRON_RULES Rule 38）。
    //   原本這裡有一整段 inline（回合加傷／招致削傷／格拉吉歐的決戰／伏特【雷】能量／
    //   攻擊道具／被動特性／力量蛋白飲／腎上腺力量／化朗鎮／空手道王的演練／烏栗），
    //   與 effects.ts 的 applyAttackerActiveDamageBonuses() **逐項重複**，靠
    //   `_attackerActiveBonusDone` 互斥 ⇒ 針對其中一份寫的守衛測不到另一份（安慰劑型態 11）。
    //   等價性由 v6.407a 的差分守衛 test-v6408-attacker-bonus-dual-criteria 逐項證明過。
    //
    // ⚠⚠ 順便修掉一個**真的 bug**（v6.408 查證，探針 __m6a/probe408b.mjs）：
    //   inline 版的「回合加傷」與「招致削傷」兩段各自 `const newAtk = { ...attacker.active }`
    //   （同一份**原始快照**）再整份寫回 ⇒ 兩個旗標同時存在時，第二段會把第一段刪掉的
    //   `damageBonusThisTurn` **又帶回來**，旗標沒被消耗 ⇒ 下次攻擊還會再 +N。
    //   實測：基礎 50 ＋ 回合加傷 50 ＋ 招致削傷 30 ⇒ 傷害 70（正確），但攻擊後
    //   `damageBonusThisTurn` 仍是 50（應為 undefined）。中央 helper 逐段從上一段的結果往下走，
    //   沒有這個問題 ⇒ 收斂即修正。
    //
    // ⚠ `attackerSnapshot: attacker`：整條管線讀的是 handlePlaying 開頭抓走的攻擊方**快照**
    //   （v6.351／v6.367 那一家族），不是 workingState.players[aIdx]。傳它是為了**逐字**保留
    //   讀取來源，不是因為目前有卡片會用到差異 —— 實測（v6.408 獨立審查）：v6.367 已把 PRE 的
    //   差異疊回快照，PRE 之前唯一會分岔的欄位是 attackFailureFlipCountThisTurn，而 11 項加成
    //   都不讀它 ⇒ 目前不傳也不會改變結果。**當防禦性契約留著**：日後只要有一項加成開始讀
    //   「PRE 之前就被改過的欄位」，沒有它就會無聲分岔。
    if (baseDamage > 0) {
      const _v6408 = applyAttackerActiveDamageBonuses(workingState, aIdx, baseDamage, pool,
        { attackerSnapshot: attacker });
      baseDamage = _v6408.damage;
      workingState = _v6408.state;
      // ⚠ 區域快照陣列同步（v6368 那一家族）。實測本 handler 從這裡到結尾已經不再引用區域
      //   `players`（整份寫回的是另外重抓的 defPlayers）⇒ 目前是防禦性的一行；留著是因為
      //   那個家族的洞就是「有人在後面用了沒同步的區域陣列」，少了它下一次新增就會再踩一次。
      players[aIdx] = workingState.players[aIdx];
      for (const _t of _v6408.formula) formula.push(_t as FormulaTerm);
      // ⚠ `_attackerActiveBonusDone` 由中央 helper 自己設（dmg > 0 時），這裡不必再設一次。
    }
    // <<< v6408-attacker-bonus-central

    // ── v2.97：攻擊方 +N bonus 全部在 weakness 前套用（PTCG 規則） ───────────
    // 先前實作順序錯誤（bonus 於 weakness 後加）導致 Leon 實戰計算不符：
    //   270 × 2 + 60 = 600（錯）；正確 (270 + 60) × 2 = 660
    // 修正：把以下三個 attacker-side bonus 都移到 weakness 前套用。
    //   - TOOL_ATTACK_BONUS（極限腰帶 / 鎖鏈糬 / 驅勁能量 未來）
    //   - PASSIVE_ATTACK_BONUS（羅絲雷朵 輝煌聲援 等）
    //   - damageBoostFightingThisTurn（力量蛋白飲）
    // （damageBonusThisTurn 下回合加傷原本就在 weakness 前，位置不動。）
    const defenderCard = getCard(defender.active.cardId, pool);
    const toolsJammed = isToolsJammed(state, pool);
    // 弱點（×2）— 只對有實際傷害的招式套用。skipWeakRes 旗標跳過此計算。
    // v2.57：莉莉艾的皮皮ex｜妖精領域 — 我方場上有皮皮ex 時，對手【龍】寶可夢的弱點改為【超】。
    // 卡面允許「本無弱點」的龍寶可夢被加上【超】弱點。
    // v2.101：鋁鋼橋龍ex｜金屬防禦強化 — 本回合弱點失效（weaknessDisabledThisTurn）
    // v5.562 收斂：弱點屬性 + 攻擊方有效屬性改走共用 helper(與中央 dealAttackDamageToTarget 同一套)
    const _wk = getEffectiveWeaknessType(workingState, aIdx, defender.active, defenderCard, pool);
    const effectiveWeaknessType = _wk.type;
    const weaknessDisabled = _wk.disabled;
    const attackerEffectiveTypes = getAttackerEffectiveTypes(workingState, aIdx, attacker.active, attackerCard, pool);
    // v4.495：弱點 gate 同時 check skipWeakRes (跳兩個) 與 skipWeakness (只跳弱點)
    if (!skipWeakRes && !skipWeakness && !weaknessDisabled && baseDamage > 0 && effectiveWeaknessType
        && attackerEffectiveTypes.includes(effectiveWeaknessType)) {
      const _wkMul = weaknessMultiplier(workingState, dIdx, pool, defenderCard);   // ⭐v6353-weakness-multiplier
      baseDamage *= _wkMul;   // ⭐v6353-weakness-multiplier
      formula.push({ sign: '×', value: _wkMul, label: '弱點' });   // ⭐v6353-weakness-multiplier
    }
    // v2.78 密勒頓｜防護代碼 — 若 defender 有 immuneToExAttackTagThisTurn，
    //   且 attacker 是 ex + 帶有對應 tag，傷害變 0
    // ⭐v6.403：卡面「寶可夢【ex】」⇒ isPokemonExCard（v3.67 曾一刀切成 isRulePokemon）。
    // v5.124：打爆類「不計算 defender 身上附加效果」應 bypass — 加 !skipDefEffects gate
    // v5.828：卡面「寶可夢【ex】招式」= 任意 ex（不限 tag）。舊實作誤要求 attacker.tags.includes('未來')
    //   → 對一般 ex（無「未來」tag）完全不擋，防護代碼幾乎失效。flag 只設在受保護的「未來」寶可夢身上，
    //   故此處只需判 attacker 是規則寶可夢(ex)。
    if (!skipDefEffects && baseDamage > 0 && (defender.active.immuneToExAttackTagThisTurn || futureShieldProtects(state, dIdx as 0 | 1, defender.active, pool)) && isPokemonExCard(attackerCard)) {   // ⭐v6.403 ／⭐v6.530 玩家層級
      workingState = addLog(workingState, `${defenderCard.name}：[防護代碼]免疫【ex】寶可夢招式傷害（${baseDamage} → 0）`, dIdx);
      baseDamage = 0;
    }
    // v2.260 Bug #1：抵抗力計算（PDF §I-A-01 步驟 4）
    //   若受擊方寶可夢卡面抵抗力屬性 === 攻擊方寶可夢屬性 → 套用 resistance.value（"-30" 等）。
    //   skipWeakRes 旗標同時跳過抵抗力計算（PDF §II-B-06「不計算弱點・抵抗力」）。
    //   弱點導致 baseDamage 翻倍後再扣抵抗力；若扣到 ≤0 則結束傷害計算（依 PDF）。
    //   未來若需「消除抵抗力」hook（如太陽岩 抵抗遮蔽），在此處加 effectiveResistance flag。
    const resistanceValue = defenderCard.resistance?.value;  // 形如 "-30"
    const resistanceType = defenderCard.resistance?.type;
    // v2.388 小碎鑽｜雙重屬性 — 抵抗力同步用 attackerEffectiveTypes
    // v4.495：抵抗力 gate 同時 check skipWeakRes (跳兩個) 與 skipResistance (只跳抵抗力)
    if (!skipWeakRes && !skipResistance && baseDamage > 0 && resistanceType && resistanceValue
        && attackerEffectiveTypes.includes(resistanceType)) {
      const resistDelta = parseInt(resistanceValue, 10);  // "-30" → -30
      if (!isNaN(resistDelta)) {
        baseDamage = Math.max(0, baseDamage + resistDelta);
        // v6.234：label 改用**卡面官方用語**「抵抗力」（PTCG_RULES.md L138、卡面「不計算弱點・抵抗力」）。
        //   ⚠ 只是顯示文字 —— 上一行的 baseDamage 算式一字未動，傷害數值完全不變。
        //   ⚠ 已歸檔的舊對戰紀錄仍留著改版前的舊用語，那是歷史文字、不改也不該改；
        //     全站沒有任何邏輯拿這個字串做判斷（只當顯示），新舊並存不影響回放。
        formula.push({ sign: '-', value: Math.abs(resistDelta), label: '抵抗力' });
      }
    }
    // v2.101：鋁鋼橋龍｜塗層攻擊 / 超級雷電獸ex｜閃光射線
    //   本回合此卡不受【基礎】寶可夢招式傷害
    // 攻擊方 stage=Basic 且 defender 有 immuneToBasicAttackThisTurn → 傷害歸零（招式仍觸發其他 post 效果）
    // v5.124：打爆類「不計算 defender 身上附加效果」應 bypass — 加 !skipDefEffects gate
    //   玩家回報：厄鬼椪礎石面具ex|打爆 vs 超級雷電獸ex|閃光射線 沒造成傷害
    if (!skipDefEffects && baseDamage > 0
        && defender.active.immuneToBasicAttackThisTurn
        && (attackerCard.stage ?? attackerCard.subtype) === 'Basic'
        // v5.338：皇冠蛋白石「【無】寶可夢除外」— companion 在時，【無】屬攻擊者不擋
        && !(defender.active.basicImmuneColorlessExcept && fieldPokemonHasType(workingState, aIdx, attacker.active, pool, 'Colorless'))) {   // ⭐v6.702
      workingState = addLog(workingState,
        `${defenderCard.name} 因塗層攻擊效果，不受【基礎】寶可夢招式傷害`, dIdx);
      baseDamage = 0;
    }
    // v5.885 鐵毒蛾|瘋狂拒絕 — defender 本回合不受「古代」寶可夢(attacker tags 含'古代')招式傷害。
    if (!skipDefEffects && baseDamage > 0
        && defender.active.immuneToAncientAttackThisTurn
        && (attackerCard.tags?.includes('古代'))) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因瘋狂拒絕效果，不受「古代」寶可夢招式傷害`, dIdx);
      baseDamage = 0;
    }

    // v2.174 阿塞蘿拉的惡作劇 — defender 在本回合「不受 ex 招式的傷害與效果」
    // 卡面同時涵蓋 PDF §C-16「不會受到招式的傷害」+ §C-17「不會受到招式的效果的影響」兩者。
    // 故下方同時把 baseDamage 清 0（C-16）並設 skipDefEffects（C-17）— 是故意的耦合，不是 bug。
    // 若未來新加只擋傷害不擋效果（純 C-16）或反之的卡，請拆成兩個獨立旗標。
    // ⭐v6.403：卡面「…不會受到對手的「寶可夢【ex】」招式的傷害與效果的影響。」
    const attackerIsEx = isPokemonExCard(attackerCard);
    // v5.124：加 !skipDefEffects gate（打爆類 bypass）
    if (!skipDefEffects && baseDamage > 0
        && defender.active.immuneToExAttackThisTurn
        && attackerIsEx) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因阿塞蘿拉的惡作劇效果，不受【ex】招式的傷害與效果`, dIdx);
      baseDamage = 0;        // C-16 部分（傷害變 0）
      skipDefEffects = true; // C-17 部分（跳過步驟 5 受擊方效果）
    }

    // v3.67 中立中心（Stadium）— 非規則 defender 不受對手 ex/V 招式傷害
    //   卡面：「雙方的所有寶可夢（『擁有規則的寶可夢』除外），
    //         不會受到對手的『寶可夢【ex】・【V】』招式的傷害。」
    //   active target 在此處檢查；bench target 在 resolveBenchGuard 內檢查。
    // v5.181: 加 !skipDefEffects gate — 玩家規則理解 中立中心場地視作「寶可夢身上的附加效果」
    //         skipDefEffects 招式 (不計算對方寶可夢身上的附加效果) 應繞過 immunity
    if (baseDamage > 0 && !skipDefEffects && wouldNeutralCenterBlock(workingState, pool, attackerCard, defenderCard)) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因中立中心競技場效果，不受規則寶可夢招式傷害`, dIdx);
      baseDamage = 0;
    }

    // v2.174 鐵之防禦強化 — 自己【鋼】寶可夢本回合受招式 -30
    // v2.360 代歐奇希斯｜精神防護 — 攻擊方擁有特性時，傷害歸零
    // 攻擊方 card 有 abilities（且陣列非空）+ defender 有 immuneToAbilityPokemonThisTurn → 傷害歸零
    // v5.124：加 !skipDefEffects gate
    if (!skipDefEffects && baseDamage > 0
        && defender.active.immuneToAbilityPokemonThisTurn
        // v6.049：攻擊方的特性若已被消除（例：監視塔在場的【無】寶可夢），
        //   它就不是「擁有特性的寶可夢」，精神防護不該擋。
        && hasAnyEffectiveAbility(state, attacker.active, attackerCard, aIdx, 'active', pool)) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因精神防護效果，不受擁有特性的寶可夢招式傷害`, dIdx);
      baseDamage = 0;
    }
    // v2.360 具甲武者｜要害斬 — 完全免疫（傷害歸零 + 跳過防守效果）
    // v5.124：加 !skipDefEffects gate
    if (!skipDefEffects && baseDamage > 0 && defender.active.immuneToAllAttackThisTurn) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因要害斬效果，不受招式的傷害與效果影響`, dIdx);
      baseDamage = 0;
      skipDefEffects = true;
    }
    // v5.441 鐵壁/棉花之翼類 — 只免傷害，招式效果照常（不設 skipDefEffects）。
    if (!skipDefEffects && baseDamage > 0 && defender.active.immuneToAttackDamageThisTurn) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因鐵壁/棉花之翼效果，不受招式傷害（效果照常）`, dIdx);
      baseDamage = 0;
    }

    // v4.87 雷電獸｜閃光屏障（M5）— defender 不受「進化寶可夢」招式傷害
    //   進化判定：stage Stage1/Stage2 或 evolvesFrom 有值
    // v5.124：加 !skipDefEffects gate
    if (!skipDefEffects && baseDamage > 0 && defender.active.immuneToEvolutionAttackThisTurn) {
      const atkStage = attackerCard.stage ?? attackerCard.subtype;
      const isEvolution = atkStage === 'Stage1' || atkStage === 'Stage2' || !!attackerCard.evolvesFrom;
      if (isEvolution) {
        workingState = addLog(workingState,
          `${defenderCard.name} 因閃光屏障效果，不受進化寶可夢招式傷害`, dIdx);
        baseDamage = 0;
      }
    }

    // v5.455 青銅鐘｜金屬障礙（M5）— defender 受「進化寶可夢」招式傷害 -N（非全免）
    if (!skipDefEffects && baseDamage > 0 && defender.active.evolutionDamageReduceThisTurn) {
      const atkStage2 = attackerCard.stage ?? attackerCard.subtype;
      const isEvolution2 = atkStage2 === 'Stage1' || atkStage2 === 'Stage2' || !!attackerCard.evolvesFrom;
      if (isEvolution2) {
        const red = defender.active.evolutionDamageReduceThisTurn;
        const _b = baseDamage;
        baseDamage = Math.max(0, baseDamage - red);
        workingState = addLog(workingState,
          `${defenderCard.name} 因金屬障礙效果，受進化寶可夢招式傷害 -${red}`, dIdx);
        if (_b > baseDamage) formula.push({ sign: '-', value: _b - baseDamage, label: '金屬障礙' }); // v5.899 補公式項
      }
    }

    // v4.87 席多藍恩｜熔岩牆（M5）— defender 不受【灼傷】狀態 attacker 招式傷害
    // v5.124：加 !skipDefEffects gate
    if (!skipDefEffects && baseDamage > 0 && defender.active.immuneToBurnedAttackerThisTurn) {
      const atkBurned = attacker.active.status === 'burned' || attacker.active.secondaryStatus === 'burned' || attacker.active.tertiaryStatus === 'burned';
      if (atkBurned) {
        workingState = addLog(workingState,
          `${defenderCard.name} 因熔岩牆效果，不受【灼傷】狀態寶可夢招式傷害`, dIdx);
        baseDamage = 0;
      }
    }

    // v4.891 護城龍｜太鼓防壁（M5）— defender 側備戰有 護城龍 + 攻擊方能量 ≤2 → 免疫招式傷害
    //   卡面：「只要這隻寶可夢在備戰區，自己場上所有寶可夢不會受到身上附加能量為
    //          2 個以下的對手寶可夢的招式傷害。」
    //   範圍：active target case（本處）+ bench-snipe target case（defense.ts 統一 helper 內）。
    //   v5.209 修法：active target case 同步 defense.ts v5.115 修法，改用 totalEnergyUnits 算
    //   能量「unit 數」而非張數。PTCG 規則「能量 N 個」= N units（大竺葵繁茂 1 張草 = 2 units，
    //   火箭隊能量 1 張 = 2 units，燃火能量於進化卡 = 3 units，新衝天於 2 階 = 2 units）。
    //   原 length 算法漏算所有 multi-unit 倍率能量，玩家用大竺葵繁茂 + 2 張草仍被誤擋。
    // v5.832：太古防壁 active 主管線 — 收斂到中央述詞（與 canApplyEffectToTarget/resolveBenchGuard/hitBenchAll 共用）。
    if (baseDamage > 0 && taikoBariBlocksAttackDamage(workingState, aIdx, pool)) {
      const atkUnits = workingState._attackTimeAttackerEnergyUnits ?? Infinity;
      workingState = addLog(workingState,
        `${defenderCard.name} 因 護城龍｜太鼓防壁 效果，不受附加能量 ${atkUnits} 個（≤2）的對手招式傷害`,
        dIdx);
      baseDamage = 0;
    }

    // v5.544：防守方減傷算術收斂到中央 applyDefenderReductionsBlockA（引擎 + 狙擊/延後型共用）。
    let defenseReduceToolToDiscard: CardInstance | null = null;
    {
      const _ra = applyDefenderReductionsBlockA(
        workingState, state, defender, attacker, defenderCard, attackerCard,
        baseDamage, skipDefEffects, toolsJammed, dIdx, aIdx, formula, pool);
      workingState = _ra.workingState;
      baseDamage = _ra.baseDamage;
      defenseReduceToolToDiscard = _ra.defenseReduceToolToDiscard;
    }
    // 被動特性：條件式完全免疫 — skipDefEffects 跳過
    // v2.250：ImmunityCheck 可回傳 boolean（既有 entry）或 { immune, newState }
    //   （順滑大衣 等需要寫 log 的特性）。後者會 chain 到 workingState。
    // v2.266：火箭隊的監視塔對 Colorless 防守方的 PASSIVE_IMMUNITY 也要擋
    //   （e.g. 奇諾栗鼠ex｜順滑大衣 Colorless 擲幣免疫）。
    if (!skipDefEffects && baseDamage > 0 && defenderCard.abilities
        && !isColorlessAbilityBlocked(state, defenderCard, pool)) {
      for (const ab of defenderCard.abilities) {
if (!isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.471 初始化/暗夜羽擊/監視塔等消除 holder 特性
        const immune = PASSIVE_IMMUNITY.get(ab.name);
        if (!immune) continue;
        const result = immune(attackerCard, baseDamage, workingState, aIdx, pool, defenderCard.name);
        const before = baseDamage;
        if (typeof result === 'boolean') {
          if (result) {
            baseDamage = 0;
            // v3.03：完全免疫（如 順滑大衣 擲幣正面 / 神秘石居 / 抵抗之幕）→ -before(免疫)
            if (before > 0) formula.push({ sign: '-', value: before, label: `${ab.name}（免疫）` });
            break;
          }
        } else {
          // { immune, newState } — 統合 newState（含 log）
          workingState = result.newState;
          if (result.immune) {
            baseDamage = 0;
            if (before > 0) formula.push({ sign: '-', value: before, label: `${ab.name}（免疫）` });
            break;
          }
        }
      }
    }

    // v2.992 被動擲幣免傷（變隱龍 躲藏高手 / 吉雉雞 腎上腺費洛蒙）
    if (!skipDefEffects && baseDamage > 0 && defenderCard.abilities
        && !isColorlessAbilityBlocked(state, defenderCard, pool)) {
      for (const ab of defenderCard.abilities) {
        if (!isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.471 初始化/暗夜羽擊/監視塔等消除 holder 特性
        const coinFn = PASSIVE_COIN_AVOID.get(ab.name);
        if (!coinFn || !defender.active) continue;
        if (!coinFn(defender.active, defenderCard, pool)) continue;
        const r = flipCoinsWithLog(workingState, 1, `${defenderCard.name}｜${ab.name}`, dIdx);
        workingState = addLog(r.state,
          `${defenderCard.name}｜${ab.name}：${r.heads ? '正面 → 免疫此招式傷害！' : '反面 → 受傷害'}`,
          dIdx);
        if (r.heads) {
          // v3.03：擲幣免傷（變隱龍 躲藏高手 / 吉雉雞 腎上腺費洛蒙）→ -before(擲幣避免)
          if (baseDamage > 0) formula.push({ sign: '-', value: baseDamage, label: `${ab.name}（擲硬幣避免）` });
          baseDamage = 0;
          break;
        }
      }
    }

    // 施加傷害
    const defPlayers = [...workingState.players] as [PlayerState, PlayerState];
    const defenderState = { ...defPlayers[dIdx] };
    if (!defenderState.active) return state;

    // 套用防禦道具丟棄（若有觸發）
    if (defenseReduceToolToDiscard) {
      const tool = defenseReduceToolToDiscard;
      // v3.20 多重轉接：只移除被觸發的那張，保留其他附在身上的道具
      const removeOne = (a: import('./types').CardInstance): import('./types').CardInstance => {
        if (a.toolAttached?.iid === tool.iid) {
          return { ...a, toolAttached: undefined };
        }
        if (a.extraTools && a.extraTools.length > 0) {
          return { ...a, extraTools: a.extraTools.filter(x => x.iid !== tool.iid) };
        }
        return a;
      };
      defenderState.active = removeOne(defenderState.active);
      defenderState.discard = [...defenderState.discard, tool];
      // v5.518：果實道具(福祿果/巧可果等 discardOnTrigger)觸發減傷後丟棄 → log 顯示丟棄道具名。
      //   workingState 為 running state(下方 L5030 newState 由它承接 → log 會保留)。
      workingState = addToolDiscardLog(workingState, [tool], pool, dIdx);
    }

    // 「下次被攻擊傷害 -N」— 套用後清除旗標（Session 31 新機制）
    // skipDefEffects 跳過，但旗標保持不消耗（視為對方的附加效果，未被觸發）。
    if (!skipDefEffects && baseDamage > 0 && defenderState.active.damageReduceNextHit) {
      const drBefore = baseDamage;
      baseDamage = Math.max(0, baseDamage - defenderState.active.damageReduceNextHit);
      formula.push({ sign: '-', value: drBefore - baseDamage, label: '下次被擊減傷' });
      // v5.226：祭典樂舞第一次攻擊不消耗 — 第二次攻擊也能套用「鐵羽毛」等減傷
      // >>> v6410-festival-central-call
      if (!isFestivalDanceFirstAttack(state, aIdx, pool, action.attackIndex)) {
      // <<< v6410-festival-central-call
        defenderState.active = { ...defenderState.active, damageReduceNextHit: undefined };
      }
    }
    // v5.886 石丸子/鐵甲蛹|變硬 —「不受 N 以下招式的傷害」:所有減傷算完後,最終傷害 ≤ N 則歸 0
    //   (持續整個對手回合,不消耗;非 -N 減傷)。原 damageReduceNextHit=N 對 >N 傷害誤減。
    if (!skipDefEffects && baseDamage > 0
        && defenderState.active.blockAttackDamageIfLTEThisTurn != null
        && baseDamage <= defenderState.active.blockAttackDamageIfLTEThisTurn) {
      workingState = addLog(workingState,
        `${defenderCard.name} 因變硬效果，不受「${defenderState.active.blockAttackDamageIfLTEThisTurn}」以下招式的傷害`, dIdx);
      formula.push({ sign: '-', value: baseDamage, label: `變硬(≤${defenderState.active.blockAttackDamageIfLTEThisTurn}免傷)` });
      baseDamage = 0;
    }
    // v2.385 BUG FIX：移除 v2.384 加的重複「陳舊的顎之化石 -30」hook
    //   （v2.190 line 2903 早已實裝過，v2.384 audit 失誤導致重複扣傷害 60）

    const newDamage = defenderState.active.damage + baseDamage;
    // 有效 HP = 基礎 HP + 道具加成（英雄斗篷/勇氣護符/豪華斗篷/驅勁能量古代）
    const defenderHP = getEffectiveHP(defenderState.active, pool, state);

    // ⭐v6.471：影藏／傳說的山頂的獎賞修正改由中央 koDefenderSidePrizeModifiers 計算（見下方 KO 分支）；
    //   這裡只留下「造成傷害前」的被攻擊實體快照 —— 傳說的山頂判【無】屬性沿用原本讀的這一份。
    const _v6471PeakTypeInst = defenderState.active;

    // v2.160：把實際造成傷害寫入 state.lastDealtDamage，供 POST 讀取
    //   （朽木妖｜終極吸取 heal=實際傷害量 等招式依賴此值）
    // v3.02：附傷害公式 — 至少 2 個 term（基礎 + 至少 1 個 modifier）才顯示，
    //        否則只是「100 點傷害」公式為「100(基礎)=100」沒意義
    // ⭐⭐⭐v6.239：公式字串的組裝抽成模組層級的 `composeAttackFormula`（見本檔下方），
    //   讓 effects.ts 的中央 `dealAttackDamageToTarget`（狙擊／延後結算的招式走那條）
    //   能用**同一份**產生器。原本它是這個 ATTACK handler 內的區域閉包，effects.ts 拿不到 ⇒
    //   那條路徑一個字的公式都沒寫過（波動突刺打出 420 卻只留「造成 420 傷害」）。
    //   ⚠ 兩邊各寫一份字串組裝必然漂移，所以是搬移、不是複製。
    const _formulaStr = composeAttackFormula(formula, baseDamage);
    let newState: GameState = addLog(
      // ⭐v6.238 attackDamageToDefActive 用**指派**：這一行每次 ATTACK 只會跑一次、
      //   且早於任何 regPost／resolver ⇒ 同時具備「歸零」與「記下主管線傷害」兩個作用。
      { ...workingState, lastDealtDamage: baseDamage, attackDamageToDefActive: baseDamage },
      `${attacker.name} 的 ${attackerCard.name} 使出「${attack.name}」` +
        (isToolAttack ? `（工具：${sourceName}）` : '') +
        (baseDamage > 0 ? `，造成 ${baseDamage} 點傷害！` : '！') +
        (baseDamage > 0 && _formulaStr ? `【${_formulaStr}】` : ''),
      aIdx
    );

    // >>> v6407-flush-attack-energy-payment
    // ⭐⭐⭐v6.407：自身能量的「付出」在這裡才真的執行。
    //   位置就是官方三段順序的第二段：
    //     ① 傷害計算與造成（上面那一行 addLog 已經做完）
    //     ② **招式效果（含丟自己的能量）** ← 這裡
    //     ③ 受傷時的特性／道具（龐克頭盔反擊、甲殼刺、手持循環扇…）
    //   早於龐克頭盔預算與 resolveKnockouts ⇒ 甲殼刺／手持循環扇看到的是「已付出」的盤面，
    //   它們「撲空」正是官方要的（§17.46.A 螺旋關節、§17.46.D 夾尾巴逃跑）。
    //   ⚠ 沒有登記時這一行是 no-op（連欄位都沒建）⇒ 不影響任何其他招式。
    newState = flushAttackEnergyPayment(newState, pool);
    // ⚠⚠ defPlayers 是上面抳走的快照，下方有四處把它**整份**寫回 newState.players；
    //   不同步的話，那四處會把攻擊方反寫回「還沒付出」的樣子（v6.368 那類 stale players 洞）。
    defPlayers[aIdx] = newState.players[aIdx];
    // <<< v6407-flush-attack-energy-payment

    // 龐克頭盔：防守方出場的【惡】寶可夢附有龐克頭盔時，攻擊者受到 40 傷害反擊。
    // 注意：僅計算反彈量，實際套用在下方「防守方狀態提交後」，避免被 defPlayers 覆蓋掉。
    // >>> v6402-punk-helmet-engine
    // ⭐v6.402：觸發判準收斂到中央 punkHelmetReflectDamageFor（與 effects 狙擊／多目標管線同一份）。
    let punkReflectDamage = punkHelmetReflectDamageFor(
      workingState, dIdx, defPlayers[dIdx].active, pool,
      { toolsJammed, damageDealt: baseDamage },
    );
    // <<< v6402-punk-helmet-engine

    // v5.775 Phase 2:把 KO+反擊結算包成 resolveKnockouts 閉包（呼叫點不變、行為等價；為日後「改順序」鋪路）。
    //   wouldBeKO/preventedKO 提到外層（下方 postFn 區仍引用），其餘區域變數由閉包捕捉，免逐一傳參。
    //   閉包回傳：GameState=終局（直接回傳該 state）/ null=未終局。
    let wouldBeKO = false;
    let preventedKO = false;

    // ⭐⭐⭐ v6.215 官方處理順序：**招式效果先於「受到傷害時」道具效果**。
    //   PTCG RULES §17.22.A L1530-1531 逐字：
    //     Q:「幸運頭盔」抽卡 與 招式「脅迫獠牙」丟手牌，何者先執行？
    //     A: 先因招式「脅迫獠牙」的效果將自己的手牌丟棄。／
    //        之後，因寶可夢道具卡「幸運頭盔」的效果從牌庫抽卡。
    //   （L2916 另證：「會在招式造成傷害後才執行寶可夢道具卡『幸運頭盔』的效果處理」。）
    //   本管線原本 TOOL_ON_DAMAGED / TOOL_ON_KO 一律先跑、ATTACK_POST 後跑 ⇒ 與官方相反。
    //   ⇒ TOOL_FIRE_AFTER_ATTACK_EFFECT 名單內的道具改成先排進 _deferredToolFires，
    //     在 ATTACK_POST（含免疫還原 sweep）跑完後才觸發。
    //   ⚠ 名單刻意只收「不對攻擊方造成傷害、不牽動昏厥判定」的道具，故此處延後
    //     不影響下方「反傷把攻擊方打死」的即時 KO 檢查。
    const _deferredToolFires: Array<{ name: string; run: (s: GameState) => GameState }> = [];
    //   使用招式的寶可夢在**攻擊當下**的 iid（自身互換型招式解完後 active 會換人）。
    const _attackerIidSnapshot = attacker.active?.iid;
    // ⭐v6.533：有招式效果（v6.490 延後模式）⇒「受到傷害時」的效果改排進 _pendingOnDamaged，招式效果全部結束才結算
    let _v6533DeferOnDamaged = false;

    const resolveKnockouts = (): GameState | null => {
    // 擊倒判定
    wouldBeKO = baseDamage > 0 && defenderHP > 0 && newDamage >= defenderHP;

    // 道具防 KO（倖存鍛鍊器）— 滿血被 KO 時保留少量 HP，道具丟棄（阻礙之塔時失效）
    preventedKO = false;
    // >>> v6521-prevent-ko-order
    // ⭐v6.521（官方 Q&A 綠寶石風暴：倖存鍛鍊器與不朽身軀同時可以防止昏厥時，持有者可以選擇處理順序；
    //   站長 2026-10-10 裁定做選擇視窗）：兩者都會生效 ⇒ 第一次先暫停、回到攻擊前，讓防守方選；
    //   選完帶著 _preventKoOrder 與剛才的擲幣結果重跑同一招（重試徽章同一套機制）。
    const _pkoOrder = (action as { _preventKoOrder?: 'ability' | 'tool' })._preventKoOrder;
    let _pkoDecision: 'ask' | 'ability' | 'tool' = 'tool';
    if (wouldBeKO && defenderState.active) {
      const _c = preventKoCandidates(newState, defenderState.active, defenderCard, dIdx, true, baseDamage, pool, toolsJammed);
      _pkoDecision = preventKoOrderDecision(_c, _pkoOrder, true);
      if (_pkoDecision === 'ask') {
        const _flips = [...(workingState._machineGunLastFlips ?? [])];
        const _paused: GameState = addLog(preAttackStateForRetry,
          `🛡️ ${defenderCard.name} 可以用「${_c.tool}」與「${_c.ability}」防止昏厥 ⇒ 由持有者選擇處理順序`, null);
        // ⭐ 走中央 withPending（test-v6211 凍結 engine 直接覆寫 pendingSelection 的處數）；_paused 是攻擊前盤面，本來就沒有 pending
        return withPending({
          ..._paused,
          coinFlippedThisAttack: false,
          _machineGunLastFlips: undefined,
        }, {
            type: 'modal-choice', actorIdx: dIdx, sourcePlayerIdx: dIdx, minCount: 1, maxCount: 1,
            effectKey: 'v6521-prevent-ko-order',   // effectkey-inline-ok: engine RESOLVE_SELECTION inline 特判（v6521-prevent-ko-order-resolve，同重試徽章）
            params: {
              label: `${defenderCard.name} 即將昏厥：先處理哪一個？`,
              preAttackState: preAttackStateForRetry, originalAction: action, coinFlips: _flips,
              options: [
                { id: 'ability', text: `先用特性「${_c.ability}」${COIN_PREVENT_KO_ABILITIES.has(_c.ability ?? "") ? '（擲硬幣；正面就保住、道具留著，反面再用道具）' : ''}` },
                { id: 'tool', text: `先用道具「${_c.tool}」（道具會丟棄，特性不處理）` },
              ],
            },
        });
      }
    }
    // <<< v6521-prevent-ko-order
    // >>> v6522-prevent-ko-central
    // ⭐v6.522（站長 2026-10-10：「把兩份防止昏厥的套用程式碼合成一份」）：道具／特性防昏厥的套用只走 effects 的 applyPreventKo
    //   （狙擊／多目標路徑同一支）。本管線的差別只在參數：
    //   - kind=null：「受到的招式的傷害」由下方存活分支用絕對值記一次（v6.255/256），這裡不可重記
    //   - hp=defenderHP、toolsJammed：沿用本管線攻擊開始時算的值（逐位元不變）
    //   - order：preventKoOrderDecision 的結果（'ask' 已在上面暫停回到攻擊前）
    //   盤面：以 defPlayers（防守方快照）為準組出 st0；成功時同步回 defenderState／defPlayers，並照舊進 turnPhase 'end'；
    //   失敗（擲幣反面）只帶回擲幣的 log／旗標，players 維持 newState 原樣（與 v6.521 前相同）。
    if (wouldBeKO && defenderState.active) {
      const _st0: GameState = { ...newState, players: defPlayers as GameState['players'] };
      const _pk = applyPreventKo(_st0, defenderState.active, defenderCard, dIdx, true, baseDamage, pool,
        { kind: null, order: _pkoDecision === 'ability' ? 'ability' : 'tool', hp: defenderHP, toolsJammed });
      if (_pk.prevented && _pk.inst) {
        defenderState.active = _pk.inst;
        // ⚠ 只把「這次新丟的」（倖存鍛鍊器）接在 defenderState.discard 後面，不可整份覆寫：
        //   defenderState 在 KO 判定前可能已經改過（果實減傷道具 discardOnTrigger 已丟進 defenderState.discard），
        //   而 _st0 用的 defPlayers[dIdx] 是更早的快照 ⇒ 整份覆寫會把果實弄丟（v6.522 Fable 審查抓到）。
        defenderState.discard = [...defenderState.discard, ..._pk.state.players[dIdx].discard.slice(_st0.players[dIdx].discard.length)];
        defPlayers[dIdx] = defenderState;
        newState = { ..._pk.state, players: defPlayers as GameState['players'], turnPhase: 'end' };
        preventedKO = true;
      } else {
        newState = { ..._pk.state, players: newState.players };
      }
    }
    // <<< v6522-prevent-ko-central

    // ⭐v6.490：耿鬼｜無限之影 的判斷搬進 resolveAttackActiveKo（在真正昏厥結算時才判）
    // ⭐⭐⭐ v6.253 中央述詞：這一擊之後防守方「仍留在場上」＝ PTCG 規則上的
    //   「受到了傷害，但沒有昏厥」。防 KO（岩殿居蟹｜結實／皮卡丘ex｜勤奮之心／
    //   超級摔角鷹人ex｜堅忍之軀／棄世猴｜不朽身軀／倖存鍛鍊器）成功時語意就是「沒有昏厥」——
    //   官方 `PTCG RULES/PTCG_RULES.md` L1899/L1901（勤奮之心）與 L2650（堅忍之軀）
    //   逐字寫「若…以剩餘HP為『10』的狀態留在場上，則〔昏厥時效果〕將不會生效」。
    //   ⚠ 但本管線原本寫成 `if (!preventedKO && wouldBeKO) {…} else if (!preventedKO) {…}`
    //     ⇒ preventedKO 時**兩個分支都不跑**，於是「受到傷害時」的道具
    //     （手持循環扇／幸運頭盔／凸凸頭盔／奢華炸彈／逆境保險／火箭隊的催眠裝置／豪邁炸彈）
    //     與特殊能量（扣殺能量）整批靜默漏掉（站長回報：結實擋下後手持循環扇沒發動）。
    //     被動型（PASSIVE_RETALIATION／PASSIVE_ON_DAMAGED）反而有跑（走下方共用尾段）
    //     ⇒ 同一次傷害，特性有反應、道具沒反應，本來就自相矛盾。
    const defenderSurvivedAttack = !wouldBeKO || preventedKO;
    // >>> v6490-attack-ko-ctx
    // ⭐v6.490：延後昏厥的資料（純資料、可序列化）。昏厥分支與存活分支共用：
    //   存活分支也要記 —— 招式效果之後才不夠 HP（退化光線退化、拆掉加 HP 的道具）時，
    //   這一下招式的傷害仍是「受到招式的傷害而昏厥」，要走完整結算（古舊能量等獎賞修正），不是 sanityKOSweep 的簡化版。
    const _v6490Ctx: AttackKoCtx = {
      aIdx, dIdx, victimIid: defenderState.active!.iid, attackerIid: _attackerIidSnapshot,
      attackerCardId: String(attackerCard.id), baseDamage,
      peakTypeInst: _v6471PeakTypeInst ?? null, effectKey,
      // 借招：PRE 已把借來的各層 key push 進 pendingCopyAttackKeys（POST 才逐層 shift）⇒ 此刻是完整的鏈
      afterKoKeys: [effectKey, ...(newState.pendingCopyAttackKeys ?? [])],
    };
    // ⭐v6.771：沒有招式效果、但「受到傷害時」的效果要先處理完（選順序／最後一隻靠警備濁霧補位）⇒ 也走延後結算
    const _v6490Defer = (_v6490Ctx.afterKoKeys ?? [effectKey]).some(k => ATTACK_POST.has(k) || ATTACK_AFTER_KO.has(k))
      || (baseDamage > 0 && onDamagedBeforeKo({ ...newState, players: ([0, 1] as const).map(i => (i === dIdx ? defenderState : newState.players[i])) as GameState['players'] },
        { aIdx, dIdx, holderIid: _v6490Ctx.victimIid, attackerIid: _attackerIidSnapshot ?? null, baseDamage }, pool, { lethal: wouldBeKO && !preventedKO }));
    _v6533DeferOnDamaged = _v6490Defer;
    // <<< v6490-attack-ko-ctx
    if (!preventedKO && wouldBeKO) {
      // ⭐v6.492 這一擊的反擊（含當場結算時 TOOL_ON_KO 鏡射的凸凸頭盔等）之前，攻擊方身上的傷害
      const _v6492AtkDmgBeforeKoHooks = newState.players[aIdx].active?.damage ?? 0;
      // >>> v6490-attack-ko-branch
      // ⭐⭐⭐v6.490：昏厥結算搬到模組層級的 resolveAttackActiveKo（見該函式註解）。
      //   有招式效果（ATTACK_POST／ATTACK_AFTER_KO）⇒ 先把致死傷害寫上去、記下 _pendingAttackKo，
      //   等效果（含選擇視窗鏈）全部結束再由 drainPendingAttackKo 結算；沒有效果 ⇒ 當場結算（行為不變）。
      const koInst = state.players[dIdx].active;
      const updatedActive: CardInstance = { ...defenderState.active!, damage: newDamage };
      const onKOToolNames = getAllAttachedTools(updatedActive).map(t => pool.get(t.cardId)).filter((c): c is import('$lib/cards/types').Card => !!c);
      if (_v6490Defer) {
        // 致死傷害寫上去（HP≤0 暫留戰鬥場）；sanityKOSweep 等收斂點由 isZombieKO 的 _pendingAttackKo 例外略過它
        defenderState.active = withAttackDamageTaken(defenderState.active!, newDamage - baseDamage, newDamage, 'attack-damage');
        defPlayers[dIdx] = defenderState;
        newState = { ...newState, players: defPlayers, turnPhase: 'end', _pendingAttackKo: _v6490Ctx };
        // ⭐v6.533：「在戰鬥場受到傷害時」的道具不再在傷害當下觸發 ⇒ 排進 _pendingOnDamaged（見下方 v6533-enqueue-on-damaged），
        //   招式效果全部結束後由 settlePendingOnDamaged 結算（官方：狙落先丟道具、戲法舞步先移走扣殺能量…）。
        //   昏厥結算時（resolveAttackActiveKo 延後模式）照舊跳過鏡射道具的 TOOL_ON_KO（已在結算出口觸發過），不會觸發兩次。
      } else {
        // 原 KO 分支的 updatedActive／棄牌堆實體都帶「含這一下」的傷害（fable 審查：抽出後曾讀成攻擊前的 damage）
        defPlayers[dIdx] = { ...defenderState, active: { ...defenderState.active!, damage: newDamage } };
        newState = resolveAttackActiveKo({ ...newState, players: defPlayers }, _v6490Ctx, pool,
          { deferredToolFires: _deferredToolFires, toolsJammed });
        // >>> v6534-legacy-ko-lift
        // ⭐v6.534（v6.533 審查 P2-2）：沒有招式效果時，攻擊方取完最後的獎賞當場寫了終局 ⇒ 下面的受傷反擊把攻擊方也打昏時，
        //   fireDefenderOnKO 在 game-over 直接 return ⇒ 對手拿不到獎賞、判先取完者勝（官方：雙方同時取完 ⇒ 依放置規則／平手）。
        //   ⇒ 暫時收回 'playing'，反擊與取獎照常進行，終局交 v6.361 中央重判（與 v6421-koend-run-post 同型）。
        if (newState.phase === 'game-over' && state.phase !== 'game-over') newState = liftEndgameForOnKoV6361(newState);
        // <<< v6534-legacy-ko-lift
      }
      const _v456KoMagicalShine = isImmuneToOppAbilityEffect(newState, dIdx, newState.players[aIdx].active, pool, true);
      // <<< v6490-attack-ko-branch

      // v5.505 豪邁炸彈（M5 PokemonTool，依賴真實 baseDamage 的受傷反擊）holder 被 KO 時補觸發。
      //   卡面：「附有這張卡的寶可夢（超級進化ex 除外），在戰鬥場受到對手超級進化ex 的招式造成 240 點
      //   以上傷害時，在使用招式的寶可夢身上放置 12 個傷害指示物。之後將這張卡丟棄。」依 PTCG 規則
      //   「受到傷害時」含 KO 情境（同龐克頭盔 v5.080 / 陳舊頭蓋化石 v5.494）。豪邁炸彈因需真實傷害值
      //   判 240，無法走 registerToolOnDamagedAndKO（KO 路徑 damage=0），故只註冊 TOOL_ON_DAMAGED →
      //   上方 TOOL_ON_KO 迴圈不含它 → holder 被 240+ 一擊 KO 時漏觸發（最常見情況）。
      //   holder 已 KO（道具隨 KO 寶可夢進棄牌），此處只需對攻擊方放 12 個指示物（+120）。
      //   gate 與 TOOL_ON_DAMAGED.豪邁炸彈 一致：baseDamage≥240 + 攻擊方為超級進化ex + holder 非超級進化ex。
      // >>> v6402-luxury-bomb-engine
      // ⭐v6.402：gate 收斂到中央 luxuryBombGateOk（與 TOOL_ON_DAMAGED.豪邁炸彈 同一份）。
      // <<< v6402-luxury-bomb-engine
      if (!_v6490Defer && !toolsJammed && onKOToolNames.some(c => c.name === '豪邁炸彈')) {   // ⭐v6.490 延後時上面的 TOOL_ON_DAMAGED 迴圈已觸發
        const lbAtk = newState.players[aIdx].active;
        const lbAtkCard = lbAtk ? pool.get(lbAtk.cardId) : null;
        if (lbAtk && luxuryBombGateOk(baseDamage, lbAtkCard ?? undefined, defenderCard ?? undefined)) {
          const lbPlayers = [...newState.players] as [PlayerState, PlayerState];
          const lbAtkP = { ...lbPlayers[aIdx] };
          if (lbAtkP.active) {
            lbAtkP.active = { ...lbAtkP.active, damage: lbAtkP.active.damage + 120 };
            lbPlayers[aIdx] = lbAtkP;
            newState = addLog({ ...newState, players: lbPlayers },
              `豪邁炸彈（持有者昏厥）：${lbAtkCard?.name ?? '?'} 受到 ${baseDamage} 點超級進化ex 招式傷害（≥240）→ 放 12 個傷害指示物（+120）！`, null);
          }
        }
      }

      // v5.080：龐克頭盔反擊 — 卡面「受到傷害時」依 PTCG 規則含 KO 情境，
      //   原 L5043 PUNK reflect 套用只在「沒 KO」分支跑（else if !preventedKO），
      //   holder 被 KO 時漏觸發。複製套用邏輯到 KO 分支（在 TOOL_ON_KO 之後）。
      //   注意：punkReflectDamage 已在 L4639 預先計算（不論 KO 與否都算 40）。
      //   雙 KO 邊緣案例（反彈把 attacker 也打死）：交給後續 sanityKOSweep 處理。
      // >>> v6533-ko-branch-hooks-legacy-only
      // ⭐v6.533：以下受傷觸發只給「沒有招式效果」的招式（當場結算，行為不變）；有招式效果 ⇒ 由 settlePendingOnDamaged 結算
      if (!_v6490Defer) {
      if (!toolsJammed && punkReflectDamage > 0) {
        const refPlayers = [...newState.players] as [PlayerState, PlayerState];
        const atkP = { ...refPlayers[aIdx] };
        if (atkP.active) {
          const atkNewDmg = atkP.active.damage + punkReflectDamage;
          atkP.active = { ...atkP.active, damage: atkNewDmg };
          refPlayers[aIdx] = atkP;
          newState = addLog(
            { ...newState, players: refPlayers },
            `🔧 龐克頭盔（持有者昏厥）：${attackerCard.name} 受到 ${punkReflectDamage} 傷害反擊！`,
            null,
          );
        }
        // 套用後 punkReflectDamage 置 0 避免 L5043 非 KO 分支重複套用（雖然 KO/非 KO 互斥但保險）
        punkReflectDamage = 0;
      }

      // v5.081：PASSIVE_RETALIATION + PASSIVE_ON_DAMAGED 補 KO 觸發
      //   卡面「受到對手寶可夢招式的傷害時」依 PTCG 規則含 KO 情境。
      //   原 L5230 / L5241 套用只在「沒 KO」分支跑，holder 被 KO 時漏觸發。
      //   涵蓋特性（PASSIVE_RETALIATION 10 個）：
      //     毒刺/灼熱之軀/反擊/尖刺盔甲/怨恨旋渦/甲殼刺/反擊雞冠/自動用武/反擊針/快掃拳返
      //   + PASSIVE_ON_DAMAGED（警備濁霧）
      //   光之翼擋（attacker 持有時免疫對手特性反擊）— 同非 KO 分支邏輯
      if (!_v456KoMagicalShine && baseDamage > 0 && defenderCard.abilities) {
        for (const ab of defenderCard.abilities) {
          if (!isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.471 初始化/暗夜羽擊/監視塔等消除 holder 特性
          const retal = PASSIVE_RETALIATION.get(ab.name);
          if (retal) newState = retal(newState, dIdx, pool, koInst);
        }
      }
      // ⭐v6.427：PASSIVE_ON_DAMAGED（警備濁霧）只作用在持有者自己這一側 ⇒ 攻擊方的豁免不擋（拆出反擊的 gate）
      if (baseDamage > 0 && defenderCard.abilities) {
        for (const ab of defenderCard.abilities) {
          const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);
          // v5.980：補 isAbilityHolderEffective gate(holder 特性被消除→不觸發,同上方 RETALIATION loop)。
          if (fnOD && isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) newState = fnOD(newState, dIdx, aIdx, pool, defenderCard);
        }
      }
      // v5.494：卡面內建受傷反擊（陳舊的頭蓋化石 — 無 abilities，按卡名）。
      //   「受到傷害時」含 KO 情境 → holder 被 KO 仍要對攻擊方放指示物（同龐克頭盔 v5.080）。
      //   傳 defenderCard（active 此時可能已移除）；反殺攻擊方交 sanityKOSweep/反彈檢查。
      if (baseDamage > 0) newState = applyInherentRetaliation(newState, dIdx, defenderCard, pool, koInst);   // ⭐v6.427 傳持有者快照（特性消除閘）
      // v5.980：招式旗標型受傷反擊(還擊斧/等待角擊/殼捲風旋轉/強大猛擊)holder 被一擊 KO 時仍觸發
      //   (受傷時含 KO,同龐克頭盔 v5.080/扣殺能量 v5.156/頭蓋化石 v5.494;旗標在 koInst 快照上,隨離場清)。
      if (baseDamage > 0 && koInst?.retaliateCountersOnNextHit && newState.players[aIdx].active) {
        const _flag = koInst.retaliateCountersOnNextHit;
        const _retalN = _flag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof _flag === 'number' ? _flag : 0);
        if (_retalN > 0) {
          const _rp = [...newState.players] as [PlayerState, PlayerState];
          _rp[aIdx] = { ..._rp[aIdx], active: { ..._rp[aIdx].active!, damage: _rp[aIdx].active!.damage + _retalN * 10 } };
          newState = addLog({ ...newState, players: _rp }, `反擊：對攻擊方放 ${_retalN} 個傷害指示物（${_retalN * 10} 點傷害）`, dIdx);
        }
      }
      // v5.156：SPECIAL_ENERGY_ON_DAMAGED 補 KO 觸發（鏡射 v5.080 / v5.081 模式）
      //   Wilson 截圖確認：扣殺能量 holder 被 KO 時漏觸發 — 卡面「受到對手寶可夢
      //   招式的傷害時」依 PTCG 規則含 KO 情境（卡面無「未昏厥」限制）。
      //   原 L5057 SPECIAL_ENERGY_ON_DAMAGED 只在 else (!preventedKO) 分支跑，
      //   holder 被 KO 時漏觸發。從 koInst.energyAttached 抓 KO 前 snapshot 觸發。
      if (baseDamage > 0 && koInst && koInst.energyAttached.length > 0) {
        for (const e of koInst.energyAttached) {
          const ec = pool.get(e.cardId);
          if (!ec) continue;
          const fn = SPECIAL_ENERGY_ON_DAMAGED.get(ec.name);
          if (fn) newState = fn(newState, dIdx, aIdx, baseDamage, pool);
        }
      }
      // v5.083：花岩怪|怨恨旋渦 field-wide — 「只要這隻寶可夢在場上」涵蓋備戰。
      //   既有 PASSIVE_RETALIATION 主 loop 只 scan defenderCard.abilities，
      //   花岩怪在備戰時觸發不到（玩家回報「完全沒觸發」）。
      //   gate：defender.active.pokemonType === 'Darkness'（自方戰鬥場必為【惡】）。
      //   避免雙重：active 花岩怪自己被打 → 已在 main loop 觸發過此 ability；
      //             這裡只 scan defender.bench 上的花岩怪（持有者在備戰 + active 是其他【惡】）。
      //   光之翼亦擋（同 PASSIVE_RETALIATION 既有準則）。
      if (!_v456KoMagicalShine && baseDamage > 0) {
        newState = fireFieldWideRetaliation(newState, dIdx, pool, koInst);   // ⭐v6352-field-wide-retal-ko
      }

      // >>> v6492-retal-ko-ko-branch
      // ⭐v6.492：上面這批反擊（豪邁炸彈／龐克頭盔／毒刺／頭蓋尖刺／扣殺能量／怨恨旋渦…）把攻擊方打昏
      //   ⇒ 中央 koAttackerAfterRetaliation（原本留給 sanityKOSweep 簡化處理：沒有奇跡之吻與算式紀錄）
      newState = koAttackerAfterRetaliation(newState, aIdx, _v6492AtkDmgBeforeKoHooks, pool);
      if (newState.phase === 'game-over') return newState;
      // <<< v6492-retal-ko-ko-branch
      }
      // <<< v6533-ko-branch-hooks-legacy-only
      // 無備戰寶可夢 → 直接終局，不需送出新寶可夢（⭐v6.490：延後結算時改由 drainPendingAttackKo 判斷）
      if (!_v6490Defer && !newState.players[dIdx].active && newState.players[dIdx].bench.length === 0) {
        const _ds = newState.players[dIdx];
        return {
          ...newState,
          phase: 'game-over',
          winner: aIdx,
          winReason: `${_ds.name} 沒有可上場的寶可夢`,
          log: [
            ...newState.log,
            { turn: newState.turn, playerIndex: null as null, message: `${_ds.name} 沒有可上場的寶可夢，${attacker.name} 獲勝！` },
          ],
        };
      }
    } else if (defenderSurvivedAttack) {
      // ⭐⭐⭐ v6.253：防 KO 生效時，上方已把 damage 寫成「剩餘 HP = leaveHP」
      //   （倖存鍛鍊器並已把自己丟進棄牌區）⇒ 這裡**絕不可**再蓋回致死值 newDamage，
      //   否則就等於把剛救回來的寶可夢再打死一次。
      const _survivedDamage = preventedKO ? defenderState.active!.damage : newDamage;
      // v2.69 重裝角擊追蹤 — 累計 defender 受到的招式傷害（在 defender 自己 END_TURN 時 reset）
      // ⭐⭐⭐ v6.255 站長裁定（2026-08-28，逐字：「改成實際扣到的」）：
      //   本欄位唯一的讀取點是 超級赫拉克羅斯ex｜重裝角擊（M2 14322 / 18578，I 標），
      //   卡面逐字：「增加與在上個對手的回合這隻寶可夢受到的招式的傷害相同數值的傷害。」
      //   官方 `PTCG RULES/PTCG_RULES.md` L1933-1934：激動競技場在場、請假王ex 對滿血
      //   皮卡丘ex 使出「偉大橫掃」，因「勤奮之心」以剩餘 HP 10 留在場上時，
      //   皮卡丘ex 身上放置的傷害指示物是「22 個」＝ 有效 HP−10，**不是招式的全額傷害**。
      //   ⇒ 防 KO 成功時「受到的傷害」＝ 實際扣到的（防 KO 後的 damage − 受招前的 damage），
      //     v6.253~v6.254 記全額 baseDamage 會讓重裝角擊多打一大截。
      //   ⚠ 非防 KO 的一般情況：_survivedDamage === newDamage === 受招前 damage + baseDamage
      //     ⇒ 本式必然等於 baseDamage，**行為與 BASE 逐位元相同**（有正對照守衛）。
      //   ⚠ Math.max(0, …)：防 KO 的 leaveHP 若高於受招前的剩餘 HP（等同被治療）不算「受到傷害」。
      //   ⭐⭐⭐ v6.256：這條算式已下沉到 `effects/_shared.ts` 的 withAttackDamageTaken
      //     —— 它是全站唯一寫 `damageTakenLastOppTurn` 的地方（v6.255 時 effects.ts 還有
      //     另外 6 條傷害管線各寫各的／根本沒寫）。行為與 v6.255 逐位元相同，唯一差別是
      //     「這一下實際扣到 0」時不再寫入 `damageTakenLastOppTurn: 0`（唯一讀取點用
      //     `?? 0` 取值 ⇒ 讀到的仍是 0，且 END_TURN 的清除本來就跳過 undefined）。
      const _damageBeforeThisAttack = newDamage - baseDamage;
      defenderState.active = withAttackDamageTaken(defenderState.active!, _damageBeforeThisAttack, _survivedDamage, 'attack-damage');
      defPlayers[dIdx] = defenderState;
      newState = { ...newState, players: defPlayers, turnPhase: 'end' };
      // ⭐v6.490：有招式效果時也記下這一隻；效果結束後若它已達昏厥，由 drainPendingAttackKo 完整結算（不是 sanityKOSweep 的簡化版）。
      // ⭐⭐v6.520（v6520-survived-then-effect-ko）：站長 2026-10-06 裁定「退化光線退化後昏厥 ⇒ 古舊能量照算」已由官方 Q&A 推翻
      //   （深淵之瞳：傳說的山頂在場、退化光線沒打倒、退化後才昏厥 ⇒ 獎賞卡不會減少——不是受到招式的傷害而昏厥）。
      //   站長 2026-10-10 裁定照官方 ⇒ 標記 survivedDamage，drain 時改走效果昏厥（只拿基本張數）。
      if (_v6490Defer && baseDamage > 0) newState = { ...newState, _pendingAttackKo: { ..._v6490Ctx, survivedDamage: true } };

      // >>> v6533-survive-hooks-legacy-only
      // ⭐v6.533：同上，有招式效果 ⇒ 改由 settlePendingOnDamaged 在招式效果之後結算
      if (!_v6490Defer) {
      // v3.751：抓取攻擊方在 ON_DAMAGED hooks 觸發前的傷害值 — 用於判斷反傷有實際生效
      const atkDamageBeforeRetaliation = newState.players[aIdx].active?.damage ?? 0;

      // 道具：被打到但未 KO 時觸發（幸運頭盔 / 奢華炸彈）— 阻礙之塔時失效
      if (!toolsJammed && baseDamage > 0 && defenderState.active) {
        // v3.20 多重轉接：iterate 所有道具
        for (const t of getAllAttachedTools(defenderState.active)) {
          const tool = pool.get(t.cardId);
          if (!tool) continue;
          const fn = TOOL_ON_DAMAGED.get(tool.name);
          if (!fn) continue;
          // v6.215：官方序名單內的道具延後到 ATTACK_POST 之後才跑（非 KO 分支）。
          if (TOOL_FIRE_AFTER_ATTACK_EFFECT.has(tool.name)) {
            _deferredToolFires.push({ name: tool.name,
              run: (s) => fn(s, dIdx, aIdx, baseDamage, pool, _attackerIidSnapshot) });
            continue;
          }
          newState = fn(newState, dIdx, aIdx, baseDamage, pool, _attackerIidSnapshot);
        }
      }
      // v2.175 特殊能量 ON_DAMAGED（扣殺能量等）— iterate energyAttached
      if (baseDamage > 0 && defenderState.active.energyAttached.length > 0) {
        for (const e of defenderState.active.energyAttached) {
          const ec = pool.get(e.cardId);
          if (!ec) continue;
          const fn = SPECIAL_ENERGY_ON_DAMAGED.get(ec.name);
          if (fn) newState = fn(newState, dIdx, aIdx, baseDamage, pool);
        }
      }

      // v2.301 Bug fix：TOOL_ON_DAMAGED（凸凸頭盔 +20、奢華炸彈 +120）或 SPECIAL_ENERGY
      // 可能把反傷加到攻擊方身上，若此時攻擊方 HP 歸零，sanityKOSweep 只掃 dIdx 不掃 aIdx，
      // 導致攻擊方留在場上「zombie」。在這裡立即偵測並處理攻擊方 KO。
      // v3.751 Bug fix：
      //   1. 改用 getEffectiveHP（夠讚狗｜腎上腺力量 等特性把 HP 推高，原本用 card.hp 會誤判）
      //   2. 加 gate：只在 ON_DAMAGED hooks 實際把傷害推到攻擊方身上時才觸發
      //      （否則之前的「攻擊方進攻時自己被 KO」會誤掛上「反彈傷害」標籤）
      // >>> v6492-retal-ko-survive
      // ⭐v6.492：攻擊方被反擊打昏 ⇒ 中央 koAttackerAfterRetaliation（補奇跡之吻與算式紀錄；終局照舊）
      newState = koAttackerAfterRetaliation(newState, aIdx, atkDamageBeforeRetaliation, pool);
      if (newState.phase === 'game-over') return newState;
      // <<< v6492-retal-ko-survive
      }
      // <<< v6533-survive-hooks-legacy-only
    }

    // ── 龐克頭盔反彈 40：在防守方狀態已提交後套用，避免被覆蓋 ──────────────────
    // ⭐v6.533：有招式效果時改由 settlePendingOnDamaged 結算
    if (!_v6490Defer && punkReflectDamage > 0) {
      const refPlayers = [...newState.players] as [PlayerState, PlayerState];
      const atkP = { ...refPlayers[aIdx] };
      if (atkP.active) {
        const atkNewDmg = atkP.active.damage + punkReflectDamage;
        const updatedAtk = { ...atkP.active, damage: atkNewDmg };
        atkP.active = updatedAtk;
        refPlayers[aIdx] = atkP;
        newState = addLog(
          { ...newState, players: refPlayers },
          `🔧 龐克頭盔：${attackerCard.name} 受到 ${punkReflectDamage} 傷害反擊！`,
          null,
        );
        // v2.300 Bug fix：反彈傷害打死攻擊方時，需立即 KO 處理（sanityKOSweep 只掃 dIdx，不掃 aIdx）
        // v3.751：改用 getEffectiveHP（同 line 4297 修法）
        // >>> v6492-retal-ko-punk
        // ⭐v6.492：被龐克頭盔打昏 ⇒ 中央 koAttackerAfterRetaliation（補奇跡之吻與算式紀錄；終局照舊）
        newState = koAttackerAfterRetaliation(newState, aIdx, atkNewDmg - punkReflectDamage, pool, '龐克頭盔');
        if (newState.phase === 'game-over') return newState;
        // <<< v6492-retal-ko-punk
      }
    }
      // >>> v6533-enqueue-on-damaged
      // ⭐⭐⭐v6.533：有招式效果 ⇒ 這一下「受到招式的傷害」只記一筆（持有者／攻擊方 iid、傷害值、宣告時 field-wide 快照），
      //   招式效果（含選擇視窗鏈）全部結束後由 settlePendingOnDamaged 依當時盤面逐項重判（官方 Q&A 682／681／904／905／975／L615 等）。
      if (_v6490Defer && baseDamage > 0) {
        newState = { ...newState, _pendingOnDamaged: [...(newState._pendingOnDamaged ?? []), {
          aIdx, dIdx, holderIid: _v6490Ctx.victimIid, attackerIid: _attackerIidSnapshot ?? null, baseDamage,
          ...(newState._attackTimeFieldWideRetal ? { fieldWide: newState._attackTimeFieldWideRetal } : {}),
        }] };
      }
      // <<< v6533-enqueue-on-damaged
      return null;
    };
    // 呼叫點不變：仍於傷害套用後、postFn 前同步結算 KO（Phase 3 才會移到 postFn 後）。
    const _koEnd = resolveKnockouts();
    // >>> v6421-koend-run-post
    // ⭐⭐⭐v6.421（站長裁定，逐字：自傷同時昏厥「也判平手」）：
    //   這裡原本 `if (_koEnd) return _koEnd;` —— 防守方最後一隻被打倒的當下**直接終局**，
    //   招式本身剩下的效果（`postFn`）整段被跳過。實測：密勒頓（HP120、已受 90）用「打雷」
    //   （卡面：這隻寶可夢也受到30點傷害。）打倒對手最後一隻 ⇒ 自傷那 30 點**根本沒套上**，
    //   密勒頓 90 傷留在場上 ⇒ 判攻擊方獲勝。
    //   官方順序是招式的效果全部結算完，才進行昏厥檢查與勝負判定（與 v6.361 D-10
    //   「應該先結算死亡宣告再判勝負」同一個原理）。
    //   ⇒ 用既有的 `liftEndgameForOnKoV6361` 把終局暫時收回 'playing'（留下 fail-safe 還原值），
    //     讓 postFn 照跑；自傷造成的昏厥由 applyActionImpl 末端的 sanityKOSweep 結算，
    //     最後由 v6.361 中央判定重判（取完獎賞但自己沒寶可夢 ⇒ v6.420 的平手分支）。
    //   ⚠ postFn 本來就要能處理「防守方戰鬥位是空的」：一般 KO（有備戰）時也是先清空戰鬥位、
    //     跑 postFn、最後才補位 ⇒ 防守方全滅只是「備戰也是空的」，不是新狀態。
    if (_koEnd) newState = liftEndgameForOnKoV6361(_koEnd);
    // <<< v6421-koend-run-post

    // ── 招式後置效果（回復、移動能量、觸發 pendingSelection 等）──────────────
    // v2.191 陳舊的背蓋化石（戰鬥場）— 不會受到對手寶可夢使用招式的「效果」影響
    //   傷害正常結算（已在 baseDamage 計算完成），這裡跳過 ATTACK_POST 階段——
    //   絕大多數 POST 是對 defender 的附加效果（中毒、扣能量、丟道具等），
    //   全跳過符合卡面語意。極少數 POST 包含 attacker self-effect（如自附能量）會被誤殺，
    //   屬於可接受的 trade-off（PTCG 常見的 self-effect 通常在 ATTACK_PRE / 招式主流程處理）。
    const defActiveAfterDmg = newState.players[dIdx].active;
    const defCardAfterDmg = defActiveAfterDmg ? pool.get(defActiveAfterDmg.cardId) : null;
    const shellFossilImmune = defActiveAfterDmg?.fossilOnField
      && defCardAfterDmg?.name === '陳舊的背蓋化石';
    if (shellFossilImmune) {
      newState = addLog(newState,
        `陳舊的背蓋化石：免疫招式效果（只擋指向它的效果；玩家層級效果如「物品/支援者鎖」照常生效）`, dIdx);
    }
    // v2.78 純樸（v6.538 起改為特性；下方 postNuetralImmune 只用於資訊性 log）
    // v5.238 擴展：
    //   - 飛翔（喇叭啄鳥/咕咕鴿）/ 要害斬（具甲武者）— 卡面「不受招式的傷害和效果」
    //     → immuneToAllAttackThisTurn 同時擋 POST。
    //     玩家回報：飛翔正面後，下回合受胡地手之力量攻擊，傷害指示物仍被放上。
    //   - 阿塞蘿拉的惡作劇 — 卡面「不受【ex】寶可夢的招式的傷害與效果」
    //     → immuneToExAttackThisTurn 在 attacker is ex 時擋 POST。
    //   - 中立中心/精神防護/閃光屏障/塗層攻擊 卡面只擋「傷害」不寫「效果」，POST 不擋。
    const defActiveForPost = newState.players[dIdx].active;
    // ⭐v6.538：純樸改為特性（只用於下方資訊性 log；實際擋下由 per-target guard 判，含特性消除）
    const postNuetralImmune = !!defActiveForPost && hasEffectiveAbilityByInst(newState, dIdx, defActiveForPost, pool, '純樸');
    const postAllImmune = defActiveForPost?.immuneToAllAttackThisTurn ?? false;
    const postExImmune = (defActiveForPost?.immuneToExAttackThisTurn ?? false)
                          && isPokemonExCard(attackerCard);   // ⭐v6.403 與主管線同一份
    // v5.333：per-turn 免疫旗標不再整段跳過 POST（會誤殺 self/備戰snipe/對手手牌牌庫/競技場 等
    //   「目標非我方戰鬥位」的效果）。改由 canApplyEffectToTarget per-target guard 精準擋「指向免疫
    //   active」的效果（defense.ts 1b-2 + 各 defender 效果 POST helper 走 guard）。
    //   （陳舊的背蓋化石 shellFossilImmune 暫維持 blanket，範圍窄、另由 canApplyAttackEffectToTarget 補。）
    // v5.930 陳舊的背蓋化石不再 blanket skip 整個 POST(原會誤擋玩家層級 lock 如海之影物品鎖,
    //   且會誤殺攻擊方 self-effect)。POST 照跑;指向此寶可夢的效果由 canApplyAttackEffectToTarget
    //   legacy guard(effects.ts fossil short-circuit)+ 下方 canApplyEffectToTarget 還原 sweep 擋
    //   (背蓋守護在該 guard 函式最前端,凡擋化隱/純樸者必擋此);玩家層級效果(不指向此寶可夢)照常生效。
    //   (defense.ts 605 僅文件登記,非行為碼。)比照 v5.333 純樸/飛翔/阿塞蘿拉 pattern。
    const postFn = getAttackPost(effectKey);   // ⭐v6.771 含「備戰滿 ⇒ 不看牌庫、不放置」
    // v5.333：以下僅資訊性提示「我方戰鬥寶可夢本回合免疫」；實際擋下由 per-target guard 精準處理
    //   （只擋指向此 active 的傷害/效果，目標非我方戰鬥位的效果照常執行）。
    if (postNuetralImmune) {
      newState = addLog(newState, `${defenderCard?.name ?? '?'} 免疫招式效果（只擋指向它的效果，其他照常）`, dIdx);
    } else if (postAllImmune) {
      newState = addLog(newState, `${defenderCard?.name ?? '?'} 免疫招式傷害與效果（只擋指向它的部分，其他照常）`, dIdx);
    } else if (postExImmune) {
      newState = addLog(newState, `${defenderCard?.name ?? '?'} 免疫【ex】招式傷害與效果（只擋指向它的部分，其他照常）`, dIdx);
    }
    if (postFn) {
      // v2.156：把 action 也傳給 POST，讓「PRE/POST 共享 chosenIids」的 option 招式
      // （如 激流水泵）能在 POST 階段判斷玩家是否棄了能量
      newState = postFn(newState, aIdx, pool, action);
      // >>> v6407-flush-after-post
      // ⭐⭐⭐v6.407：POST **也會**登記自身能量付出（超級麻麻鰻魚王ex｜災難衝擊
      //   就是在 ATTACK_POST 裡呼叫 resolveOptInPayment）。上面那一次 flush 早於 POST，
      //   所以這裡要**再跑一次**，否則 POST 登記的付出永遠不會執行（能量不見丟）。
      //   ⚠ flush 對「沒有登記」的 state 是 no-op ⇒ 對其他招式完全無影響。
      //   ⚠ POST 本身已經在傷害之後，所以這一次 flush 不會破壞官方的三段順序。
      newState = flushAttackEnergyPayment(newState, pool);
      // <<< v6407-flush-after-post
    }
    // v5.344（v5.343 一般化）：集中修「對招式效果免疫的防守 active（薄霧能量 / 硬岩【鬥】能量 /
    //   皇帝之勢 / 抵抗之幕 / 純樸 / 阿塞蘿拉 / 對戰圓形 / 球形盾牌 / 藏隱 / 化石 等，皆由 unified
    //   canApplyEffectToTarget('attack-effect') 認列）仍被招式『新加上』狀態/封退/封招」。
    //   背景：v5.333 只修中央 defCantRetreatNextPost；statusPost 與中央 defCantAttackNextPost 已 guard，
    //   但伊裴爾塔爾|緊抓(inline) / 各卡檔本地 helper / 毒陣・雙狀態類「inline 直接設 status/secondaryStatus」
    //   等仍會繞過。此處在 ATTACK_POST 後集中比對：若防守 active 對招式效果免疫，且『本次』新加了
    //   status / secondaryStatus / cantRetreatNextTurn / cantAttackPending(封招) → 一律還原（薄霧/硬岩卡面
    //   「不會受到對手寶可夢招式的『效果』的影響」；傷害不在此還原，照常結算）。已 guard 的 applier
    //   在免疫時本就不會新增這些欄位 → 此 sweep 對它們 no-op，無副作用。
    {
      const _b = defender.active;
      const _a = newState.players[dIdx].active;
      if (_a && _b && _a.iid === _b.iid) {
        const _gr = canApplyEffectToTarget(newState, aIdx, _a, pool.get(_a.cardId), 'attack-effect', pool);
        if (_gr.blocked) {
          const _da: any = { ..._a };
          const _bAny = _b as any;
          let _reverted = false;
          // 本次「新加」異常狀態 → 還原成攻擊前；只還原「新增/變更為非空狀態」，不還原被治癒清空的。
          // v6.046：補上第三狀態槽（原本只掃 status/secondaryStatus，三槽制下第三槽會漏）。
          for (const _sf of ['status', 'secondaryStatus', 'tertiaryStatus'] as const) {
            if (_da[_sf] && _da[_sf] !== _bAny[_sf]) { _da[_sf] = _bAny[_sf]; _reverted = true; }
          }
          // ⭐v6.046：其餘 debuff 旗標改由 instance-flags 的 OPP_ATTACK_DEBUFF_FLAGS 驅動。
          //   原本這裡**硬編**只還原 cantRetreatNextTurn + cantAttackPending 兩個，其餘 15 個
          //   跨回合 debuff 旗標整類不在名單內 → 玩家回報「附【薄霧能量】仍被強烈之吻丟棄」
          //   （strongKissDiscardPending）就是漏網的一員。改成清單驅動後，新增旗標只要歸類，
          //   這道兜底自動涵蓋（枚舉守衛 test-opp-debuff-immunity 會逼新欄位表態）。
          for (const _f of OPP_ATTACK_DEBUFF_FLAGS) {
            const _av = _da[_f as string];
            const _bv = _bAny[_f as string];
            if (_av !== undefined && _av !== _bv) {
              if (_bv === undefined) delete _da[_f as string]; else _da[_f as string] = _bv;
              _reverted = true;
            }
          }
          if (_reverted) {
            const _players = [...newState.players] as [PlayerState, PlayerState];
            _players[dIdx] = { ..._players[dIdx], active: _da };
            newState = addLog({ ...newState, players: _players },
              `招式效果：${_gr.reason}（${defenderCard?.name ?? '?'} 不受招式效果影響，傷害照常）`, aIdx);
          }
        }
      }
    }
    // ⭐⭐⭐ v6.215：延後型「受到傷害時」道具在此觸發 —— 官方序 招式效果 → 道具。
    //   位置：ATTACK_POST + 免疫還原 sweep 之後、turnPhase 收尾之前。
    //   ⚠ KO 與非 KO 兩個分支都會把名單內的道具排進 _deferredToolFires，這裡統一跑。
    //   ⚠ 若 ATTACK_POST 已經開了 pendingSelection，這裡的 withPending 會自動排到
    //     pendingChainQueue 隊尾 —— 正是官方序（招式效果的 picker 先解、道具的後解）。
    for (const _dt of _deferredToolFires) {
      newState = _dt.run(newState);
    }
    // >>> v6490-drain-attack-end
    // ⭐⭐⭐v6.490：招式效果同步結束（沒有開選擇視窗）⇒ 在這裡結算延後的昏厥；有視窗 ⇒ 留到 RESOLVE_SELECTION 鏈結束。
    newState = settlePendingOnDamaged(newState, pool);   // ⭐v6.533 受傷觸發先結算
    newState = drainPendingAttackKo(newState, pool);
    newState = drainPendingEffectKo(newState, pool);   // ⭐v6.549 v6549-drain-effect-ko
    // <<< v6490-drain-attack-end
    // v4.991: ATTACK 流程結尾統一 set turnPhase='end' — 修玩家 case 1 卡死。
    //   之前 KO 分支跳過 turnPhase 設定（line 4751 只有「沒 KO」分支 set），
    //   導致 END_TURN handler (line 1330 check turnPhase==='end') 拒絕處理，
    //   玩家取完獎賞 + 對手補位後點「結束」按鈕無效 → 卡死。
    //   game-over case 已在 line 4660 區 return 不會跑到這。
    if (newState.phase === 'playing') {
      newState = { ...newState, turnPhase: 'end' as const };
    }
    // ⭐v6368-attack-time-clear-moved 站長裁定 六-11（逐字：「看不懂，但依你的建議統一」）
    //   這裡原本有一疊 attack-time snapshot clear（花之帷幔／平穩境地／抵抗之幕／
    //   球形盾牌／太古防壁 共五個），位置在 ATTACK 流程尾段 —— 但它**排在後面
    //   好幾個消費點之前**（PASSIVE_RETALIATION、on-KO 特性、以及 applyActionImpl 尾段的
    //   applyOppActiveReturnedToBenchTriggers／markHealsByDamageDecrease…）
    //   ⇒ 那一疊之後的任何消費點永遠讀不到快照。
    //   v6.357 的 _attackTimeFieldWideRetal 已經示範了**正確位置只有一個**：
    //   applyActionImpl 尾段（整個 dispatch 的真正結尾，在它之後不可能再有消費點）。
    //   ⇒ 本版把這五個既有快照的 clear 統一移到那裡。⚠ 那裡本來就**各有一份完全相同的**
    //     clear（見「v4.47 P2：花之帷幔 attack-time snapshot 跨 deferred picker 後的最終清理」
    //     那一段）⇒ 這裡整疊刪除即可，尾段不需要新增任何一行，清除語意逐字不變。

    // v2.69 瘋狂炸彈追蹤 — 招式結算後寫入攻擊方 active.attackUsedThisTurn
    {
      const curAtk = newState.players[aIdx].active;
      if (curAtk) {
        const newPlayers = [...newState.players] as [PlayerState, PlayerState];
        newPlayers[aIdx] = { ...newPlayers[aIdx], active: { ...curAtk, attackUsedThisTurn: attack.name } };
        newState = { ...newState, players: newPlayers };
        // ⭐v6.428 玩家層級同步蓋章（天仙石／渾沌匍匐「自己的寶可夢使出了X」）：
        //   實體欄位會隨那一隻離場（昏厥、回手、放回牌庫、退化）一起消失 ⇒ 冷卻被繞過；
        //   另記在遊戲層級 {p1,p2}（Firestore 禁巢狀陣列，同 ancientAttackedIidsThisTurn），存活至離場後。
        {
          const _k = ancientKey(aIdx);
          const _prevUsed = newState.attackNamesUsedThisTurn ?? { p1: [], p2: [] };
          newState = { ...newState, attackNamesUsedThisTurn: { ..._prevUsed, [_k]: [...(_prevUsed[_k] ?? []), attack.name] } };
        }
        // v5.911 輪番狂攻:記錄「古代」寶可夢本回合使招的 iid(遊戲層級,存活至 KO 離場後)
        const _atkCard = pool.get(curAtk.cardId);
        if (_atkCard?.tags?.includes('古代')) {
          const _k = ancientKey(aIdx);
          const _prevAnc = newState.ancientAttackedIidsThisTurn ?? { p1: [], p2: [] };
          const _arr = [...(_prevAnc[_k] ?? [])];
          if (!_arr.includes(curAtk.iid)) _arr.push(curAtk.iid);
          newState = { ...newState, ancientAttackedIidsThisTurn: { ..._prevAnc, [_k]: _arr } };
        }
      }
    }

    // ── v2.92/v2.195：回力鏢能量 / 燃料【火】能量 revive（v5.678 收斂單一 helper）──
    newState = reviveAttackDiscardedSpecialEnergy(
      newState, aIdx, boomerangSnapshotIids, boomerangAttackerActiveIid, fuelFireSnapshotIids, pool);
    // v5.678：若招式以 picker 收尾（自身丟能量等），丟棄在後續 RESOLVE_SELECTION 才發生，
    //   此處同步 revive 抓不到 → 存快照，待 picker 鏈解完於 RESOLVE_SELECTION 再 revive 一次。
    if (newState.pendingSelection && (boomerangSnapshotIids.length > 0 || fuelFireSnapshotIids.length > 0)) {
      newState = { ...newState, _pendingAttackEnergyRevive: {
        aIdx, boomIids: boomerangSnapshotIids, boomActiveIid: boomerangAttackerActiveIid, fuelIids: fuelFireSnapshotIids } };
    }

    // ── 被動反擊特性（毒刺、灼熱之軀、反擊等）— 只對有實際傷害的招式觸發 ──
    // v2.387：超級皮可西ex｜光之翼 — 攻擊方持有此特性時，免疫對手特性反擊效果。
    // v5.113 KO 重複觸發修：v5.081 已在 KO branch (L4989) 補跑 PASSIVE_RETALIATION，
    //   共用版只在「沒走 KO branch」時跑（即 !wouldBeKO || preventedKO），
    //   否則甲殼刺/毒刺/灼熱之軀等會在 KO 時觸發 2 次（玩家回報）。
    // ⭐ v6.196：改走中央述詞（熔岩洞/初始化 等消除來源）— 原只比對特性名。
    // ⭐v6.427：改問中央 isImmuneToOppAbilityEffect（光之翼＋化隱…；原本寫死只認光之翼）
    const attackerHasMagicalShine = isImmuneToOppAbilityEffect(newState, dIdx, newState.players[aIdx].active, pool, true);
    // ⭐v6.533：有招式效果時下方共用尾段一律不跑（受傷觸發已排進 _pendingOnDamaged，招式效果結束才結算）
    const _v5113RanInKoBranch = (wouldBeKO && !preventedKO) || _v6533DeferOnDamaged;
    const _v6492AtkDmgBeforeTail = newState.players[aIdx].active?.damage ?? 0;   // ⭐v6.492 下方共用反擊之前
    // >>> v6532-retal-current-card
    // ⭐v6.532：官方 Q&A（念力土偶｜退化光線 × 布里卡隆｜尖刺盔甲）：「布里卡隆會先因招式『退化光線』的效果退化成胖胖哈力，
    //   因此特性『尖刺盔甲』的效果不會生效」。下方「沒有昏厥」這條路徑在招式效果之後才跑，
    //   原本讀的是受招當下的卡（defenderCard）⇒ 退化後的胖胖哈力照樣反擊。
    //   ⇒ 同一隻（同 iid）仍在戰鬥位、但卡已換掉（退化沿用 iid）時，改讀現在的卡。
    const _v6532Cur = newState.players[dIdx].active;
    const retalDefCard = (_v6532Cur && _v6532Cur.iid === defender.active.iid && _v6532Cur.cardId !== defender.active.cardId)
      ? (pool.get(_v6532Cur.cardId) ?? defenderCard) : defenderCard;
    // <<< v6532-retal-current-card
    if (!_v5113RanInKoBranch && baseDamage > 0 && retalDefCard.abilities && !attackerHasMagicalShine) {
      for (const ab of retalDefCard.abilities) {
        if (!isAbilityHolderEffective(newState, newState.players[dIdx].active, retalDefCard, dIdx, ab.name, 'active', pool)) continue; // v5.656 非KO分支反擊/受傷觸發 gate
        const retal = PASSIVE_RETALIATION.get(ab.name);
        if (retal) newState = retal(newState, dIdx, pool);
      }
    } else if (!_v5113RanInKoBranch && baseDamage > 0 && attackerHasMagicalShine) {
      // ⭐v6.427：只列「本來會觸發」的反擊（原本列出防守方全部特性 ⇒ 化隱打雪妖女會印「冰冷之帳 無效」）
      const _msgNk = blockedRetaliationLog(newState, dIdx, newState.players[aIdx].active, pool,
        blockedRetaliationNames(newState, dIdx, newState.players[dIdx].active, retalDefCard, pool, 'damaged'));
      if (_msgNk) newState = addLog(newState, _msgNk, aIdx);
    }
    // v5.494：卡面內建受傷反擊（陳舊的頭蓋化石 — 非 KO 分支；攻擊方反殺交 sanityKOSweep）。
    if (!_v5113RanInKoBranch && baseDamage > 0) newState = applyInherentRetaliation(newState, dIdx, retalDefCard, pool, newState.players[dIdx].active);   // ⭐v6.427 特性消除閘

    // v2.992 PASSIVE_ON_DAMAGED（火箭隊的瓦斯彈 警備濁霧）— 受傷觸發 deck search
    // v5.113 KO 重複觸發修：v5.081 KO branch L4994 已跑過，這裡共用版加 KO gate
    // ⭐v6.427：警備濁霧只作用在持有者自己這一側 ⇒ 攻擊方的「不受對手特性效果影響」不擋（原本誤跟著光之翼擋）
    if (!_v5113RanInKoBranch && baseDamage > 0 && retalDefCard.abilities) {
      for (const ab of retalDefCard.abilities) {
        if (!isAbilityHolderEffective(newState, newState.players[dIdx].active, retalDefCard, dIdx, ab.name, 'active', pool)) continue; // v5.656 非KO分支反擊/受傷觸發 gate
        const fnOD = PASSIVE_ON_DAMAGED.get(ab.name);
        if (fnOD) newState = fnOD(newState, dIdx, aIdx, pool, retalDefCard);
      }
    }

    // v5.083：花岩怪|怨恨旋渦 field-wide — 「只要這隻寶可夢在場上」涵蓋備戰。
    //   既有 PASSIVE_RETALIATION 主 loop 只 scan defenderCard.abilities，
    //   花岩怪在備戰時觸發不到（玩家回報「完全沒觸發」）。
    //   gate：defender.active.pokemonType === 'Darkness'（自方戰鬥場必為【惡】）。
    //   只 scan defender.bench 上的花岩怪（active 花岩怪已在主 loop 觸發過此 ability）。
    //   光之翼亦擋（同 PASSIVE_RETALIATION 既有準則）。
    // v5.113 KO 重複觸發修：v5.083 KO branch L5006 已跑過，這裡共用版加 KO gate
    if (!_v5113RanInKoBranch && baseDamage > 0 && !attackerHasMagicalShine) {
      newState = fireFieldWideRetaliation(newState, dIdx, pool);   // ⭐v6352-field-wide-retal-nonko
    }

    // v2.382：殼捲風旋轉 retaliation — defender 有 retaliateCountersOnNextHit flag
    //   → 對 attacker active 放 N 個指示物（= N×10 damage），消費後清除 flag。
    //   只對有實際傷害的招式觸發（與 PASSIVE_RETALIATION 同準則）。
    // ⭐v6.490：昏厥分支（含延後結算）已在傷害當下用 koInst 的旗標觸發過 ⇒ 這裡只給「沒有昏厥」的情形
    //   （原本昏厥時對手戰鬥位已空、這段自然不跑；延後結算時受害者還在場上，必須明確排除以免觸發兩次）。
    if (baseDamage > 0 && !_v5113RanInKoBranch) {
      const dPlayer = newState.players[dIdx];
      const _retalFlag = dPlayer.active?.retaliateCountersOnNextHit;
      // v5.979：'mirror'(藏瑪然特強大猛擊)=放與實際受傷(baseDamage)相同數值;數值型(還擊斧8/等待角擊6/殼捲風旋轉12)=固定 N。
      const retalN = _retalFlag === 'mirror' ? Math.floor(baseDamage / 10) : (typeof _retalFlag === 'number' ? _retalFlag : 0);
      if (retalN > 0) {
        const refPlayers = [...newState.players] as [PlayerState, PlayerState];
        // 套用 retaliation damage 到 attacker active
        if (refPlayers[aIdx].active) {
          refPlayers[aIdx] = {
            ...refPlayers[aIdx],
            active: { ...refPlayers[aIdx].active!, damage: refPlayers[aIdx].active!.damage + retalN * 10 },
          };
        }
        // 消費 flag
        if (refPlayers[dIdx].active) {
          const newAct = { ...refPlayers[dIdx].active! };
          delete newAct.retaliateCountersOnNextHit;
          refPlayers[dIdx] = { ...refPlayers[dIdx], active: newAct };
        }
        newState = addLog(
          { ...newState, players: refPlayers },
          `反擊：對攻擊方放 ${retalN} 個傷害指示物（${retalN * 10} 點傷害）`,
          dIdx,
        );
      }
    }

    // >>> v6492-retal-ko-tail
    // ⭐v6.492：上面的共用反擊（毒刺／灼熱之軀／頭蓋尖刺／警備濁霧以外的受傷反擊／反擊旗標）把攻擊方打昏
    //   ⇒ 中央 koAttackerAfterRetaliation（原本留給 sanityKOSweep 簡化處理）。終局時不再往下（與招式效果造成終局同型）。
    if (newState.phase === 'playing') newState = koAttackerAfterRetaliation(newState, aIdx, _v6492AtkDmgBeforeTail, pool);
    // <<< v6492-retal-ko-tail
    // v2.132：sanity sweep — 雙方 active/bench 任何 damage ≥ HP 卻仍在場上者，強制 KO。
    //   觸發點：Leon 用幻影奇襲 200 點打 70HP 土龍弟弟，土龍弟弟被觀察到「damage 200 仍在備戰」。
    //   理論上 KO 流程已在上方處理，但 postFn / 反擊 / 多目標 resolver 可能漏處理某條 path。
    //   做為防呆：每次招式結算後掃過全場，把 zombie 寶可夢移到棄牌（給對手獎賞）。
    newState = sanityKOSweep(newState, aIdx, pool);

    // v2.335：祭典樂舞完整 state-machine：第 1 次招式即使 KO 對手戰鬥位，也要先保留
    // 第 2 次招式權；待獎賞卡與對手新戰鬥寶可夢處理完成後，再回到 main 使用第 2 次招式。
    // >>> v6689-double-attack-after-effects
    newState = startFestivalDanceSecondAttackWindow(newState, aIdx, pool, action.attackIndex, attacker.active);
    // <<< v6689-double-attack-after-effects

    // v4.898/v4.899 重試徽章 — ATTACK 末端條件 check（位置已修為 ATTACK handler 內）
    // v5.165 重設計：modal popup 時 engine **rollback state 回 preAttackStateForRetry**，
    //   讓玩家看到 modal 時對手 HP 還未變——確認後 (keep / retry) 才透過 handlePlaying 重跑
    //   ATTACK 正式套傷害。符合 Wilson 反饋與 PTCG 「玩家確認後才結算」精神。
    //   觸發條件：
    //     - state.coinFlippedThisAttack === true（本次 ATTACK 有擲幣）
    //     - attacker active 還存在
    //     - attacker pokemonType === 'Colorless'（卡面「無屬性寶可夢」）
    //     - attacker 身上有 重試徽章 工具
    //     - 攻擊方未在本回合用過 重試徽章
    //     - 無其他 pending selection 占用
    //     - action._retryBadgeAlreadyAsked !== true（避免重跑時無限循環）
    if (
      newState.coinFlippedThisAttack === true
      && newState.players[aIdx].active
      && !newState.players[aIdx].retryBadgeUsedThisTurn
      && action._retryBadgeAlreadyAsked !== true
      && !isToolsJammed(newState, pool)  /* v5.304: 阻礙之塔下道具失效, 重試徽章不發動 */
      /* v5.306: 拿掉 !newState.pendingSelection 守門 — 招式 POST 開了 picker (例如親送挑戰 2 正面後選寶可夢)
         也必須先彈 retry modal 讓玩家決定; retry block 內已用 spread ...preAttackStateForRetry revert state
         + 覆蓋 pendingSelection 為 retry modal, 玩家選 keep 重 run 時 POST 會再次 set picker. */
    ) {
      const atkInst = newState.players[aIdx].active!;
      const atkCard = pool.get(atkInst.cardId);
      // >>> v6402-retry-badge-attack-end
      // ⭐v6.402「附有這張卡的【無】寶可夢」＝場上**有效**屬性（中央述詞）。
      const isColorless = fieldPokemonHasType(newState, aIdx, atkInst, pool, 'Colorless');
      // <<< v6402-retry-badge-attack-end
      const hasRetryBadge = getAllAttachedTools(atkInst).some(t => pool.get(t.cardId)?.name === '重試徽章');
      // v5.265：玩家提示 — 重試徽章可附在任何寶可夢身上, 但效果僅對【無】屬性寶可夢生效.
      //   若 holder 不是【無】, 寫 log 告知玩家此次未觸發 (避免誤以為附加無效).
      if (!isColorless && hasRetryBadge) {
        newState = addLog(newState,
          `🎒 重試徽章：附在 ${atkCard?.name ?? '?'}（非【無】屬性）→ 本次效果不觸發 (卡面僅對【無】屬性寶可夢生效)`,
          aIdx);
      }
      if (isColorless && hasRetryBadge) {
        // v5.165 rollback：擷取 coinFlips 副資料給 modal，把 state revert 回攻擊前
        const coinFlips = newState._machineGunLastFlips ?? [];
        newState = {
          ...preAttackStateForRetry,
          coinFlippedThisAttack: false,
          _machineGunLastFlips: undefined,
          pendingSelection: {
            type: 'modal-choice',
            actorIdx: aIdx, sourcePlayerIdx: aIdx,
            minCount: 1, maxCount: 1,
            effectKey: 'm5-retry-badge-decide',
            params: {
              label: '重試徽章',
              preAttackState: preAttackStateForRetry,
              originalAction: action,
              coinFlips,
              attackName: attack.name,  // v5.263: 動態 attackName 讓 modal 顯示對應招式
              options: [
                { id: 'keep', text: '✅ 不重擲（使用剛才擲硬幣結果，套用傷害）' },
                { id: 'retry', text: '🔄 重擲（消除剛才擲硬幣結果，重新擲硬幣）— 本回合 1 次' },
              ],
            },
          },
        };
      }
    }

    return newState;
  }

  // ── 取獎賞卡 ──────────────────────────────────────────────────────────────
  if (action.type === 'TAKE_PRIZES') {
    // v2.98：playerIdx 指明哪一側取獎；不再依賴 activePlayerIndex（對手回合也可取）
    const ownerIdx = action.playerIdx;
    const owed = getPendingPrize(state, ownerIdx);
    if (owed <= 0) return state;
    const taker = state.players[ownerIdx];
    const count = Math.min(action.count, taker.prizes.length, owed);
    if (count <= 0) return state;
    // v5.878：若存在「正面朝上」的獎賞卡（克雷色利亞｜弦月光芒翻開的），讓玩家選擇要不要取走
    //   那張已知的卡。無正面獎賞 → 維持原本「從前端取」（玩家分辨不出蓋著的獎賞，前端取＝隨機取，
    //   對玩家無差異，正常對局完全不受影響）。
    const faceUpPrize = taker.prizes.find(c => c.faceUp);
    if (faceUpPrize) {
      // v5.880：有正面朝上獎賞 → 逐張 picker 讓玩家指定（可取多張正面的），手機純文字友善。
      return openPrizeTakePicker(state, ownerIdx, count, pool);
    }
    // 無正面獎賞：維持原「從前端取」
    const frontIids = taker.prizes.slice(0, count).map(c => c.iid);
    return takeSpecificPrizes(state, ownerIdx, frontIids, pool);
  }

  // ── 對手送出新的出場寶可夢（被擊倒後） ──────────────────────────────────
  if (action.type === 'SEND_NEW_ACTIVE') {
    // senderIdx 明確指定時使用（線上模式），否則回落到 aIdx（本機模式）
    const sendingIdx: 0 | 1 = action.senderIdx ?? aIdx;
    const sendingPlayer = { ...players[sendingIdx] };

    if (sendingPlayer.active !== null) return state; // 還有出場寶可夢
    // >>> v6539-promote-order
    // ⭐v6.539 站長裁定（10-12 第 5 項）＋Q&A L410／L893／L1671：雙方戰鬥寶可夢同時昏厥 ⇒ 下一個回合的玩家先放，
    //   另一方等它放完才能放（唯一判準 modal-slots.ts 的 promoteWaitSeat）。等待方送來的 SEND_NEW_ACTIVE 原封不動退回。
    if (promoteWaitSeat({ phase: state.phase, players, activePlayerIndex: state.activePlayerIndex }) === sendingIdx) return state;
    // <<< v6539-promote-order

    const benchIdx = sendingPlayer.bench.findIndex((c) => c.iid === action.iid);
    if (benchIdx < 0) return state;
    // movedToActiveThisTurn 只在「自己的回合」補場時設置（用於疾風直撞等條件招式）。
    // 若是因對手回合 KO 後被迫補場（sendingIdx ≠ activePlayerIndex），則不設，
    // 避免下一自己回合疾風直撞 +170 誤觸發。
    const isOwnTurn = sendingIdx === state.activePlayerIndex;
    // v5.258 defensive: 從 bench → active 時用 clearActiveEffects 清 active-only flags
    //   理論上 bench inst 不該帶 cantAttackPending/cantAttackThisTurn 等 (應在退場時已清),
    //   但若某 swap/retreat resolver 漏走 clearActiveEffects, 新 active 會殘留導致不能攻擊.
    //   重複清不會造成任何 bug (clearActiveEffects 只動 active-only flags, 不動 energy/tool).
    //   保留 movedToActiveThisTurn (本回合補場 flag 是 SEND_NEW_ACTIVE 後才加的).
    // v5.527：bench→active 升場不清任何狀態（PTCG 規則：戰鬥場→備戰清、備戰→戰鬥場不清）。
    //   所有 active→bench 退場路徑均走中央 clearActiveEffects 完整清除（含 m5 換場 v5.527 收斂），
    //   備戰 instance 不會殘留 active-only 鎖 → 升場直接保留全部(含奔流之心 buff)，與撤退一致。
    const benchInst = sendingPlayer.bench[benchIdx];
    const newActive = { ...benchInst, ...(isOwnTurn ? { movedToActiveThisTurn: true } : {}) };
    sendingPlayer.bench = sendingPlayer.bench.filter((_, i) => i !== benchIdx);
    sendingPlayer.active = newActive;

    players[sendingIdx] = sendingPlayer;
    const newActiveCard = getCard(newActive.cardId, pool);

    let newState: GameState = addLog(
      { ...state, players },
      `${sendingPlayer.name} 送出了 ${newActiveCard.name}！`,
      sendingIdx
    );

    // v2.124：偵測 endTurnContinueAfterKO — 表示這是 self-KO 後補戰鬥位
    // → 補完後 re-dispatch END_TURN 並設 endTurnSkipCheckup（避免重跑 checkup 造成重複放傷害），
    // 直接進入 finalize（清旗標 + 切換玩家 + 抽牌）。
    // 錦標賽修正：用 != null（非 !== undefined）— 錦標賽 gameState 存 MongoDB，undefined 會被 round-trip 成 null，
    //   原 !== undefined 對 null 為真 → 誤入 self-KO continue 分支、把 activePlayerIndex 設成 null →
    //   重跑 END_TURN 時 players[null].active 崩潰「Cannot read properties of undefined (reading active)」。
    if (state.endTurnContinueAfterKO != null) {
      // >>> v6500-checkup-ko-defer-promote
      // ⭐v6.500：同一次寶可夢檢查可能雙方都有戰鬥寶可夢昏厥（例：對手中毒昏厥＋冰冷之帳打倒我方戰鬥寶可夢）
      //   ⇒ 另一方還有備戰、但戰鬥場還空著時，先等它也補完，才 re-dispatch 收尾（否則換回合時有一方沒有戰鬥寶可夢）。
      const _v6500Other = newState.players[(1 - sendingIdx) as 0 | 1];
      if (_v6500Other.active === null && _v6500Other.bench.length > 0) return newState;
      // <<< v6500-checkup-ko-defer-promote
      const continueIdx = state.endTurnContinueAfterKO;
      // ⭐v6.550（v6550-turn-end-before-checkup）：回合結束時效果造成的昏厥（寶可夢檢查**之前**）補位 ⇒ 重送後要照常做寶可夢檢查，不設 endTurnSkipCheckup。
      const _v6550PreCheckup = state.endTurnPreCheckupStop === true;
      let cleared: GameState = {
        ...newState,
        endTurnContinueAfterKO: undefined,
        endTurnPreCheckupStop: undefined,
        ...(_v6550PreCheckup ? {} : { endTurnSkipCheckup: true }),
      };
      // 確保 activePlayerIndex 正確，這樣 END_TURN 處理者是當初被 KO 的那方
      if (cleared.activePlayerIndex !== continueIdx) {
        cleared = { ...cleared, activePlayerIndex: continueIdx };
      }
      return applyAction(cleared, { type: 'END_TURN' }, pool);
    }

    // 勝利條件：對手無法送出寶可夢（在送出前就要先檢查，這裡是送出後）
    // >>> v6494-send-new-active-promote-prompt
    // ⭐v6.494：官方 L2113（振翅高飛）／L2464（潔淨支援）——自己的寶可夢在**自己的回合**昏厥後，從備戰區放上戰鬥場
    //   ⇒ 可以使用「放置於戰鬥場時」的特性。原本只靠手動按鈕（招式後 turnPhase 已是 end，按鈕根本不出現）。
    //   對手回合被打倒後的補場不設 movedToActiveThisTurn ⇒ tryPromptPromoteActive 自然不詢問。
    //   ⚠ 寶可夢檢查後補場（endTurnContinueAfterKO）不屬於任何回合，上面那個分支已先 return，走不到這裡。
    return tryPromptPromoteActive(tryPromoteToMainForFestival(newState, pool), sendingIdx, pool);
    // <<< v6494-send-new-active-promote-prompt
  }

  // ── 結束回合 ──────────────────────────────────────────────────────────────
  if (action.type === 'END_TURN') {
    if (hasAnyPendingPrize(state)) return state;  // 取獎賞前不能結束
    if (defender.active === null) return state; // 對手必須先送出寶可夢
    // >>> v6500-checkup-ko-defer-promote
    // ⭐v6.500（Fable 審查 A）：寶可夢檢查後正在等補位時，重送／殘留的 END_TURN 不可以再跑一次檢查
    //   （中毒會再扣一次、回合快照被歸零）。只在真的有一方戰鬥場還空著時擋，補位後的 re-dispatch 已先清掉旗標，不受影響。
    if (state.endTurnContinueAfterKO != null && (players[0].active === null || players[1].active === null)) return state;
    // <<< v6500-checkup-ko-defer-promote

    // 勝利條件：對手備戰區也空了（雙重保險）
    if (defender.bench.length === 0 && defender.active === null) {
      return {
        ...state, phase: 'game-over',
        winner: aIdx,
        winReason: `${defender.name} 沒有可上場的寶可夢`,
      };
    }

    // >>> v6550-turn-end-before-checkup
    // ⭐⭐v6.550（站長 2026-10-12 裁定第 9 項「要改」；官方 PTCG_RULES L219：「『自己的回合結束』指的是寶可夢檢查前。……
    //   寶可夢檢查是在包含『自己的回合結束時可做的事』在內的『自己的回合』結束後進行」）：
    //   卡面「（自己的／對手的）回合結束時」的效果（力之沙漏、招式學習器自棄、強烈之吻、滲透寒氣、浸蝕污泥、燃火能量、納莉）
    //   原本排在寶可夢檢查之後的收尾區 ⇒ 全部搬到寶可夢檢查之前，順序與原本相同。
    //   ・endTurnEffectsDone：本區跑完才設 ⇒ 力之沙漏暫停（選擇視窗）解完重送 END_TURN 時本區重跑一次（力之沙漏靠 lourisToolUsedThisTurn 不重問，
    //     其餘各項旗標／卡片已消耗 ⇒ 冪等）；跑完之後的重送（補位、寶可夢檢查後補位）不再跑。
    //   ・本區造成的昏厥（滲透寒氣／浸蝕污泥）與強烈之吻丟棄 ⇒ 在寶可夢檢查**之前**結算、補位（endTurnPreCheckupStop），補完再做寶可夢檢查。
    //   ・⭐（審查 P3-1）本區排在回合快照（thisTurn→InLastOppTurn、對手獎賞數…）**之前**：「回合結束時」屬於自己的回合（L219），
    //     本區造成的昏厥與取獎要算在這個回合裡；快照由 endTurnSnapshotDone 保證只跑一次（補位重送時才跑）。
    //   ・力之沙漏「回合結束當下的戰鬥寶可夢」（v6.502）改在本區之前記下（只記第一次）。
    if (state.endTurnActiveIidAtEnd == null && !state.endTurnSnapshotDone && !state.endTurnEffectsDone) {
      state = { ...state, endTurnActiveIidAtEnd: players[aIdx].active?.iid ?? null };   // v6502-checkup-simultaneous-verdict
    }
    if (!state.endTurnEffectsDone) {
      // ── v2.247 力之沙漏（PokemonTool）— 回合結束時，若戰鬥場寶可夢附有此 Tool，
      //   可以從棄牌區將 1 張基本能量附於該寶可夢。改為玩家選擇而非自動附能量。
      //   阻礙之塔時道具失效。
      {
        const aPlayer = players[aIdx];
        const active = aPlayer.active;
        const toolsJammedET = isToolsJammed(state, pool);
        // v3.20 多重轉接：力之沙漏可在 toolAttached 或 extraTools
        const _hasLouTool = active && !toolsJammedET
          && getAllAttachedTools(active).some(t => pool.get(t.cardId)?.name === '力之沙漏');
        // ⭐v6.502：寶可夢檢查後才補上場的寶可夢不是「回合結束時在戰鬥場」⇒ 不問（原本那隻在、或開始時本來就空著才照舊）
        const _v6502StartIid = state.endTurnActiveIidAtEnd;
        const _v6502SameActive = !_v6502StartIid || active?.iid === _v6502StartIid;
        if (_hasLouTool && !aPlayer.lourisToolUsedThisTurn && _v6502SameActive) {
          const hasPending = (state as any).pendingSelection;
          // >>> v6542-nanu-hourglass-order
          // ⭐v6.542 站長裁定（2026-10-12 第 6 項）＋官方 Q&A（PTCG_RULES L2013）：
          //   Q「在使用了支援者卡『納莉』的回合結束時，因自己的戰鬥寶可夢身上附加的寶可夢道具卡『力之沙漏』的效果，從棄牌區附加能量卡
          //     與因支援者卡『納莉』的效果將手牌全部丟棄，何者先執行？」 A「可由寶可夢道具『力之沙漏』的持有人選擇執行順序。」
          //   ⇒ 納莉這回合會丟牌（手牌 ≥5）而且手牌裡有基本能量卡（先丟就多出可以附的能量）⇒ 兩種順序結果不同 ⇒ 由持有人選。
          //   其他情況（手牌沒有基本能量、納莉不會丟）兩種順序選項完全相同 ⇒ 照舊先力之沙漏、不開視窗。
          const _hourglassEnergyCard = (c: CardInstance) => { const cd = pool.get(c.cardId); return cd?.supertype === 'Energy' && cd.subtype === 'Basic'; };
          if (!hasPending && aPlayer.nanuDiscardAtTurnEnd && aPlayer.hand.length >= 5 && aPlayer.hand.some(_hourglassEnergyCard)) {
            const newPlayers = [...players] as [PlayerState, PlayerState];
            newPlayers[aIdx] = { ...aPlayer, lourisToolUsedThisTurn: true };
            // ⭐v6.550：暫停時快照不重跑改由 endTurnSnapshotDone 保證（不再借用 endTurnSkipCheckup ⇒ 解完後寶可夢檢查照常進行）
            return withPending(addLog({ ...state, players: newPlayers },
              '回合結束：力之沙漏與納莉同時處理 ⇒ 由持有人選擇順序（官方 Q&A）', aIdx), {
              type: 'modal-choice', actorIdx: aIdx, sourcePlayerIdx: aIdx, minCount: 1, maxCount: 1,
              effectKey: 'nanu-hourglass-order',
              params: {
                label: '回合結束：選擇處理順序',
                endTurnAfter: true,
                options: [
                  { id: 'nanu-first', text: '先處理納莉（丟棄手牌），再用力之沙漏從棄牌區附 1 張基本能量' },
                  { id: 'hourglass-first', text: '先用力之沙漏從棄牌區附 1 張基本能量，再處理納莉（丟棄手牌）' },
                ],
              },
            });
          }
          // <<< v6542-nanu-hourglass-order
          if (!hasPending) {
            const hasBasic = aPlayer.discard.some(c => {
              const card = pool.get(c.cardId);
              return card?.supertype === 'Energy' && card.subtype === 'Basic';
            });
            if (hasBasic) {
              // v3.24 set per-turn flag 避免重複觸發
              const newPlayers = [...players] as [PlayerState, PlayerState];
              newPlayers[aIdx] = { ...aPlayer, lourisToolUsedThisTurn: true };
              state = {
                ...state,
                players: newPlayers,
                // v4.955：力之沙漏暫停 END_TURN 後 re-dispatch 不可重跑回合快照（否則 InLastOppTurn 被歸零）。
                //   ⭐v6.550：改由 endTurnSnapshotDone 保證（原本借用 endTurnSkipCheckup，會連寶可夢檢查一起跳過；
                //   力之沙漏搬到寶可夢檢查之前後，解完必須照常進行寶可夢檢查）。
                pendingSelection: {
                  type: 'discard-search',
                  actorIdx: aIdx,
                  sourcePlayerIdx: aIdx,
                  filter: 'BasicEnergy',
                  minCount: 0,
                  maxCount: 1,
                  effectKey: 'brailliant-attach',
                  params: { endTurnAfter: true },
                },
              };
              return state;
            }
          }
        }
      }

      // ── v2.214 TOOL_END_TURN_DISCARD（招式學習器 螢石 等）─────────────────
      //   卡面：「將附於寶可夢身上的這張卡，在自己的回合結束時丟棄」。
      //   掃自己場上所有附有 TOOL_END_TURN_DISCARD 道具的寶可夢，把該道具搬到棄牌區。
      //   阻礙之塔下道具失效，但「自棄」屬於 tool 自身的 self-clean 規則，仍然執行
      //   （PTCG 官方判例：tool 即便被 nullify 仍會在自己回合結束時離場 — 道具效果不
      //   觸發，但「離場」的時機是道具卡面寫死的固有行為。為一致性此處不加 jam guard）
      {
        const aPlayer = players[aIdx];
        const allMine: CardInstance[] = [
          ...(aPlayer.active ? [aPlayer.active] : []),
          ...aPlayer.bench,
        ];
        let touched = false;
        const newDiscards: CardInstance[] = [];
        const stripIfDiscard = (c: CardInstance): CardInstance => {
          // v3.20 多重轉接：處理 toolAttached 與 extraTools 兩種來源
          let updated: CardInstance = c;
          if (c.toolAttached) {
            const tCard = pool.get(c.toolAttached.cardId);
            if (tCard && TOOL_END_TURN_DISCARD.has(tCard.name)) {
              newDiscards.push(c.toolAttached);
              touched = true;
              updated = { ...updated, toolAttached: undefined };
            }
          }
          if (updated.extraTools && updated.extraTools.length > 0) {
            const keep: CardInstance[] = [];
            for (const t of updated.extraTools) {
              const tCard = pool.get(t.cardId);
              if (tCard && TOOL_END_TURN_DISCARD.has(tCard.name)) {
                newDiscards.push(t);
                touched = true;
              } else {
                keep.push(t);
              }
            }
            if (keep.length !== updated.extraTools.length) {
              updated = { ...updated, extraTools: keep };
            }
          }
          return updated;
        };
        if (touched || aPlayer.active) {
          // intentionally always run map; touched 由內部判斷
        }
        const newActive = aPlayer.active ? stripIfDiscard(aPlayer.active) : null;
        const newBench = aPlayer.bench.map(stripIfDiscard);
        void allMine; // suppressed — only used conceptually
        if (touched) {
          players[aIdx] = {
            ...aPlayer,
            active: newActive,
            bench: newBench,
            discard: [...aPlayer.discard, ...newDiscards],
          };
          // v5.518：收斂走中央 addToolDiscardLog(原 inline 逐張 log)。
          state = addToolDiscardLog({ ...state, players }, newDiscards, pool, aIdx, '自己回合結束');
        }
      }


      {
        const currentPlayer = { ...players[aIdx] };
        // v4.892 強烈之吻（M5 迷唇姐）— delayed discard at end of opp's next turn
        //   POST 在 attacker 端設了 defender.strongKissTargetIid = X
        //   此處 (defender's END_TURN) 觸發：若 active 仍為 X → 丟棄整套
        //   ★ 重要：丟棄 ≠ 昏厥。不給對手獎賞卡，不觸發 PASSIVE_ON_KO / PASSIVE_KO_RETALIATION。
        // v5.443：改用 instance 級 strongKissDiscardPending（退備戰由 clearActiveEffects 自動清，
        //   故「退備戰再回戰鬥場」不會誤丟棄）。只丟棄「仍在戰鬥場且仍帶旗標」的那隻。
        if (currentPlayer.active?.strongKissDiscardPending) {
          const koInst = currentPlayer.active;
          const cardName = pool.get(koInst.cardId)?.name ?? '?';
          const discards: CardInstance[] = [
            koInst,
            ...koInst.energyAttached,
            ...getAllAttachedTools(koInst),
            ...(koInst.evolvedFromStack ?? []),
          ];
          currentPlayer.active = null;
          currentPlayer.discard = [...currentPlayer.discard, ...discards];
          state = addLog(state,
            `${cardName} 與身上 ${discards.length - 1} 張附加卡因招式效果全部丟棄（非昏厥，對手不獲得獎賞卡）`,
            aIdx);
        }


        // v2.78 觸發滲透寒氣等延遲傷害（於擁有者 END_TURN 時應用）
        const applyDamageAtMyEnd = (c: CardInstance): CardInstance => {
          if (!c.damageAtMyNextEndOfTurn || c.damageAtMyNextEndOfTurn <= 0) return c;
          const _newDmgEnd = (c.damage ?? 0) + c.damageAtMyNextEndOfTurn;
          const n = { ...c, damage: _newDmgEnd };
          if (_newDmgEnd >= getEffectiveHP(c, pool, state)) { n._faintByEffect = true; n._faintReason = '滲透寒氣'; } // v5.926 滲透寒氣放指示物致死=效果昏厥（v6.037 帶來源）
          delete n.damageAtMyNextEndOfTurn;
          return n;
        };

        if (currentPlayer.active) currentPlayer.active = applyDamageAtMyEnd(currentPlayer.active);
        currentPlayer.bench = currentPlayer.bench.map(applyDamageAtMyEnd);
        // v2.69 浸蝕污泥：於 defender 自己 END_TURN 時，將 koAtMyNextEndOfTurn pokemon KO
        //   實作：把 damage 直接設為 HP（讓既有 KO 流程在下一輪招式或 sanityKOSweep 處理）
        //   清除 flag（消費完）
        const triggerSludgeKO = (c: CardInstance): CardInstance => {
          if (!c.koAtMyNextEndOfTurn) return c;
          const n = { ...c, damage: getEffectiveHP(c, pool, state), _faintByEffect: true, _faintReason: '浸蝕污泥' }; // v5.926 浸蝕污泥效果昏厥（v6.037 帶來源）
          delete n.koAtMyNextEndOfTurn;
          return n;
        };
        if (currentPlayer.active) currentPlayer.active = triggerSludgeKO(currentPlayer.active);
        currentPlayer.bench = currentPlayer.bench.map(triggerSludgeKO);
        // v2.103 燃火能量 — 「將附於寶可夢身上的這張卡，在自己的回合結束時丟棄。」
        //   在 aIdx（自己）的 active + bench 各寶可夢身上移除所有燃火能量 entry，追加到 discard。
        //   此處在 END_TURN 的 aIdx 方處理，符合卡面「自己的回合結束時」。
        {
          const extractBurnSoulEnergies = (c: CardInstance): { kept: CardInstance; removed: CardInstance[] } => {
            const burnSoul = c.energyAttached.filter(e => pool.get(e.cardId)?.name === '燃火能量');
            if (burnSoul.length === 0) return { kept: c, removed: [] };
            const kept = { ...c, energyAttached: c.energyAttached.filter(e => pool.get(e.cardId)?.name !== '燃火能量') };
            return { kept, removed: burnSoul };
          };
          let discardAdds: CardInstance[] = [];
          if (currentPlayer.active) {
            const { kept, removed } = extractBurnSoulEnergies(currentPlayer.active);
            currentPlayer.active = kept;
            discardAdds.push(...removed);
          }
          const newBench: CardInstance[] = [];
          for (const c of currentPlayer.bench) {
            const { kept, removed } = extractBurnSoulEnergies(c);
            newBench.push(kept);
            discardAdds.push(...removed);
          }
          currentPlayer.bench = newBench;
          if (discardAdds.length > 0) {
            currentPlayer.discard = [...currentPlayer.discard, ...discardAdds];
            // ⭐v6.554（v6554-discard-announce）：棄牌一律寫進對戰紀錄（站長規則）；在回合結束時當場寫，順序才會在寶可夢檢查之前
            state = addLog(state, `燃火能量：自己的回合結束時丟棄 ${discardAdds.map(e => cardLink(e.iid, pool.get(e.cardId)?.name ?? '?')).join('、')}`, aIdx);
          }
        }
        // v2.228 納莉：「在使用了這張卡的回合結束時，若自己的手牌有 5 張以上，
        //   則將自己的手牌全部丟棄」— END_TURN 時於 aIdx 方檢查並丟棄
        if (currentPlayer.nanuDiscardAtTurnEnd) {
          if (currentPlayer.hand.length >= 5) {
            const discarded = currentPlayer.hand;
            currentPlayer.discard = [...currentPlayer.discard, ...discarded];
            currentPlayer.hand = [];
            state = addLog(state,
              `納莉：回合結束時手牌 ${discarded.length} 張（≥5）→ 全部丟棄`,
              aIdx);
          }
          delete currentPlayer.nanuDiscardAtTurnEnd;
        }
        players[aIdx] = currentPlayer;
      }
      state = { ...state, players, endTurnEffectsDone: true };
    }
    {
      // 本區造成的昏厥在寶可夢檢查之前結算（被掃的是結束回合的一方 aIdx ⇒ 獎賞給對手）
      const _sw = sanityKOSweep({ ...state, players }, (1 - aIdx) as 0 | 1, pool);
      state = _sw; players[0] = _sw.players[0]; players[1] = _sw.players[1];
      if (state.phase === 'game-over') return state;
      const _me = players[aIdx];
      if (_me.active === null) {
        // 備戰也沒有 ⇒ 交中央重判（v6.502 同型）；有備戰 ⇒ 先補位，補完 SEND_NEW_ACTIVE 重送 END_TURN、照常做寶可夢檢查
        if (_me.bench.length === 0) return requestEndgameVerdictV6361({ ...state, players, turnPhase: 'end' });
        return { ...state, players, endTurnContinueAfterKO: aIdx, endTurnPreCheckupStop: true, turnPhase: 'end' };
      }
      // 取獎視窗（正面朝上獎賞）開著 ⇒ 解完再重送 END_TURN（同力之沙漏）
      if (state.pendingSelection) return { ...state, players, turnPhase: 'end' };
    }
    // <<< v6550-turn-end-before-checkup

    // v2.245：在 checkup *之前* 取「對手主回合結束時」snapshot。
    //   PTCG 規則：寶可夢檢查不屬於任何玩家的回合 → 中毒/灼傷/冰冷之帳等 checkup KO
    //   不算「上個對手的回合自己的寶可夢昏厥」。本 snapshot 用於精確區分主動 KO vs checkup KO。
    //   只在第一次 END_TURN（非 skipCheckup）時更新；re-dispatch 後保留原 snapshot。
    //   雙 snapshot：(a) opp prize 用於 prize-based gate（不公印章/扭轉乾坤/八朔）
    //               (b) 我方棄牌堆火箭隊寶可夢數 用於 rocket-based gate（阿波羅）
    if (!state.endTurnSkipCheckup && !state.endTurnSnapshotDone) {   // ⭐v6.550 endTurnSnapshotDone：回合快照只跑一次
      const oppIdx = (1 - aIdx) as 0 | 1;
      state = { ...state, endTurnSnapshotDone: true };
      // (a) opp prize snapshot
      const prevMainEnd = state.oppPrizesAtMainEnd ?? [6, 6] as [number, number];
      const newMainEnd: [number, number] = [prevMainEnd[0], prevMainEnd[1]];
      // 從「對手」視角看：剛結束回合的玩家 aIdx = 對手；對手獎賞 = players[aIdx].prizes.length
      newMainEnd[oppIdx] = players[aIdx].prizes.length;
      // ⭐v6.502（Opus 審查 3）：記下「回合結束當下」的戰鬥寶可夢（力之沙漏卡面：在自己的回合結束時、附在戰鬥場的寶可夢）
      // ⭐v6.550：endTurnActiveIidAtEnd 改在 v6550-turn-end-before-checkup 區塊之前記下（力之沙漏在快照之前詢問）
      // (b) rocket-poke-in-discard snapshot（從即將進入新回合的玩家視角看自己的棄牌堆）
      const countRocket = (pl: PlayerState): number =>
        pl.discard.filter(c => {
          const card = pool.get(c.cardId);
          return isRocketTeamPokemonCard(card);   // ⭐v6.546 中央判準
        }).length;
      const prevRocketMainEnd = state.rocketInMyDiscardAtMainEnd ?? [0, 0] as [number, number];
      const newRocketMainEnd: [number, number] = [prevRocketMainEnd[0], prevRocketMainEnd[1]];
      newRocketMainEnd[oppIdx] = countRocket(players[oppIdx]);
      state = {
        ...state,
        oppPrizesAtMainEnd: newMainEnd,
        rocketInMyDiscardAtMainEnd: newRocketMainEnd,
        // v2.246 KO cause tracking — snap thisTurn → InLastOppTurn 並 reset thisTurn
        // 從 oppIdx 視角：剛結束的 aIdx 回合是「上個對手回合」，KO 計數已在過程中累積到 thisTurn
        oppAttackKOdMeInLastOppTurn: state.oppAttackKOdMeThisTurn ?? [0, 0],
        // v5.911 輪番狂攻:promote 古代使招 iid ThisTurn→LastSelfTurn(結束方 aIdx),清 ThisTurn。
        //   保留另一方 LastSelfTurn(其上回合古代紀錄,供其下次故勒頓判定)。
        ancientAttackedIidsLastSelfTurn: (() => {
          const _prev = state.ancientAttackedIidsLastSelfTurn ?? { p1: [], p2: [] };
          const _cur = state.ancientAttackedIidsThisTurn ?? { p1: [], p2: [] };
          const _k = ancientKey(aIdx);
          return { ..._prev, [_k]: _cur[_k] ?? [] };
        })(),
        ancientAttackedIidsThisTurn: { p1: [], p2: [] },
        // ⭐v6.428 玩家層級招式紀錄：結束方的 ThisTurn → LastSelfTurn（保留另一方的 LastSelfTurn），清 ThisTurn
        attackNamesUsedLastSelfTurn: (() => {
          const _prev = state.attackNamesUsedLastSelfTurn ?? { p1: [], p2: [] };
          const _cur = state.attackNamesUsedThisTurn ?? { p1: [], p2: [] };
          const _k = ancientKey(aIdx);
          return { ..._prev, [_k]: _cur[_k] ?? [] };
        })(),
        attackNamesUsedThisTurn: { p1: [], p2: [] },
        oppAbilityKOdMeInLastOppTurn: state.oppAbilityKOdMeThisTurn ?? [0, 0],
        oppAttackKOdMyRocketInLastOppTurn: state.oppAttackKOdMyRocketThisTurn ?? [0, 0],
        oppAbilityKOdMyRocketInLastOppTurn: state.oppAbilityKOdMyRocketThisTurn ?? [0, 0],
        // v5.274 赫普家族 snapshot
        oppAttackKOdMyHopInLastOppTurn: state.oppAttackKOdMyHopThisTurn ?? [0, 0],
        oppAbilityKOdMyHopInLastOppTurn: state.oppAbilityKOdMyHopThisTurn ?? [0, 0],
        // v6.191 玳蘿家族 snapshot（Mega ex 被 KO）
        oppAttackKOdMyMegaExInLastOppTurn: state.oppAttackKOdMyMegaExThisTurn ?? [0, 0],
        oppAbilityKOdMyMegaExInLastOppTurn: state.oppAbilityKOdMyMegaExThisTurn ?? [0, 0],
        oppDamageKOdMeInLastOppTurn: state.oppDamageKOdMeThisTurn ?? [0, 0],
        oppDamageKOdMyHopInLastOppTurn: state.oppDamageKOdMyHopThisTurn ?? [0, 0],
        oppDamageKOdMyAxiangInLastOppTurn: state.oppDamageKOdMyAxiangThisTurn ?? [0, 0],
        oppAttackKOdMeThisTurn: [0, 0],
        oppAbilityKOdMeThisTurn: [0, 0],
        oppAttackKOdMyRocketThisTurn: [0, 0],
        oppAbilityKOdMyRocketThisTurn: [0, 0],
        oppAttackKOdMyHopThisTurn: [0, 0],
        oppAbilityKOdMyHopThisTurn: [0, 0],
        // v6.191 玳蘿家族 reset
        oppAttackKOdMyMegaExThisTurn: [0, 0],
        oppAbilityKOdMyMegaExThisTurn: [0, 0],
        oppDamageKOdMeThisTurn: [0, 0],
        oppDamageKOdMyHopThisTurn: [0, 0],
        oppDamageKOdMyAxiangThisTurn: [0, 0],
      };
    }


    // >>> v6637-checkup-dispatch
    // 通則 F：整次檢查完成才確認昏厥；尚未決定順序時不切換回合、不補位。
    if (!state.endTurnSkipCheckup) {
      state = runPokemonCheckup({ ...state, players }, pool);
      if (state.pokemonCheckup) return state;
      players[0] = state.players[0]; players[1] = state.players[1];
    }
    const _v6502NoMon = [0, 1].some((i) => players[i as 0 | 1].active === null && players[i as 0 | 1].bench.length === 0);
    if (players[0].active === null || players[1].active === null || state._v6361NeedsVerdict === true) {
      const _v6502Stop: GameState = { ...state, players, endTurnContinueAfterKO: aIdx, turnPhase: 'end' };
      return _v6502NoMon ? requestEndgameVerdictV6361(_v6502Stop) : _v6502Stop;
    }
    // 備戰昏厥也要領完獎賞才開始下一回合，否則下一位先抽空牌可能把勝負判反。
    if (state.pendingSelection || hasAnyPendingPrize(state)) return { ...state, players, turnPhase: 'end' };
    // <<< v6637-checkup-dispatch

    // 清除當前玩家的回合旗標（justPlaced / evolvedThisTurn / abilityUsedThisTurn）
    const currentPlayer = { ...players[aIdx] };

    currentPlayer.active = currentPlayer.active ? clearTurnFlags(currentPlayer.active) : null;
    currentPlayer.bench = currentPlayer.bench.map(clearTurnFlags);
    // >>> v6697-clear-both-sides-turn-flags
    // ⭐v6.697 站長回報＋官方判例（配樂之笛）：「在後攻玩家的最初回合使用配樂之笛…選擇其中的呱呱泡蛙放置於備戰區。
    //   下個回合，對手可以直接從手牌使出呱頭蛙…完成進化嗎？」A：可以（A-05：剛放置於場上的寶可夢「在該回合」無法進化；
    //   呱呱泡蛙是在上個回合就放置於場上）。PTCG_RULES.md L251／L255。
    //   舊碼只清「結束回合那一方」的回合旗標 ⇒ 對手在這個回合放到我方場上的寶可夢（配樂之笛、歡迎舞、引誘出來、舌引、
    //   瞄準獵物、邀請眨眼…）旗標一路留到我方回合結束，我方回合不能進化；在這個回合被換上戰鬥場的旗標也會帶進下一個回合。
    //   ⇒ 回合旗標是「這一個回合」的事：回合結束時雙方一起清（唯一一份：clearTurnFlags）。
    //   唯一例外：先攻方最初回合結束時，後攻方寶可夢的 justPlaced 保留——後攻方最初回合不能進化，
    //   靠的就是對戰準備時放置的 justPlaced（L251）；先攻方最初回合放到後攻方場上的也一樣在後攻方最初回合不能進化。
    const _oppTurnFlagIdx = (1 - aIdx) as 0 | 1;
    const _keepOppJustPlaced = state.turn === 1 && aIdx === state.firstPlayerIdx;
    {
      const _clearOpp = (c: CardInstance): CardInstance => {
        const n = clearTurnFlags(c);
        return _keepOppJustPlaced && c.justPlaced && !n.justPlaced ? { ...n, justPlaced: true } : n;
      };
      const _op = players[_oppTurnFlagIdx];
      players[_oppTurnFlagIdx] = { ..._op, active: _op.active ? _clearOpp(_op.active) : null, bench: _op.bench.map(_clearOpp) };
    }
    // <<< v6697-clear-both-sides-turn-flags
    // 清除特性使用旗標
    const clearAbilityFlag = (c: CardInstance): CardInstance => {
      if (!c.abilityUsedThisTurn) return c;
      const n = { ...c }; delete n.abilityUsedThisTurn; return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearAbilityFlag(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearAbilityFlag);
    // v2.91：清除同名特性使用紀錄（使者衝刺 / 月光循環 類）
    if (currentPlayer.abilityNamesUsedThisTurn) {
      delete currentPlayer.abilityNamesUsedThisTurn;
    }
    // v6.225：清除手牌特性 per-instance 使用紀錄（激動俯衝 / 緊急迴轉 類）
    if (currentPlayer.handAbilityUsedIidsThisTurn) {
      delete currentPlayer.handAbilityUsedIidsThisTurn;
    }
    // v2.149：清除祭典樂舞 second-attack flag（END_TURN 後重置該玩家側）
    // v2.381：同時清除 festivalDanceSecondAttackUsed（第 2 次招式 spent flag）
    if (state.festivalDanceUsedThisTurn?.[aIdx]) {
      const newFlag: [boolean, boolean] = [...state.festivalDanceUsedThisTurn] as [boolean, boolean];
      newFlag[aIdx] = false;
      state = { ...state, festivalDanceUsedThisTurn: newFlag };
    }
    if (state.festivalDanceSecondAttackUsed?.[aIdx]) {
      const newFlag2: [boolean, boolean] = [...state.festivalDanceSecondAttackUsed] as [boolean, boolean];
      newFlag2[aIdx] = false;
      state = { ...state, festivalDanceSecondAttackUsed: newFlag2 };
    }
    // v5.201：END_TURN 也清 pending field（理論上 tryPromoteToMainForFestival 已清，防呆）
    if (state.festivalDancePendingSecondAttack && state.festivalDancePendingSecondAttack.idx === aIdx) {
      state = { ...state, festivalDancePendingSecondAttack: null };
    }
    // 清除 cantAttackThisTurn：若當前玩家的 active 本回合被招式封鎖過，
    // 回合結束時把罰則消耗完（否則 UI 反白會永久卡住）
    const clearCantAttackThisTurn = (c: CardInstance): CardInstance => {
      if (!c.cantAttackThisTurn) return c;
      const n = { ...c }; delete n.cantAttackThisTurn; return n;
    };
    // v2.78 清除 currentPlayer 各 ThisTurn flag
    const clearV278ThisTurn = (c: CardInstance): CardInstance => {
      let n = c;
      if (c.attackCostIncreaseColorlessThisTurn) { n = { ...n }; delete n.attackCostIncreaseColorlessThisTurn; }
      if (c.retreatCostIncreaseThisTurn) { n = { ...n }; delete n.retreatCostIncreaseThisTurn; }
      if (c.endTurnOnOppAttachEnergyThisTurn) { n = { ...n }; delete n.endTurnOnOppAttachEnergyThisTurn; }
      if (c.immuneToExAttackTagThisTurn) { n = { ...n }; delete n.immuneToExAttackTagThisTurn; }
      if (c.weaknessOverrideTypeThisTurn) { n = { ...n }; delete n.weaknessOverrideTypeThisTurn; }
      return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearCantAttackThisTurn(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearCantAttackThisTurn);
    // v2.78 清除 ThisTurn flags（⭐v6.550：滲透寒氣的延遲傷害已搬到寶可夢檢查之前，見 v6550-turn-end-before-checkup）
    if (currentPlayer.active) currentPlayer.active = clearV278ThisTurn(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearV278ThisTurn);
    // v2.78 重置 currentPlayer supporterTagsUsedThisTurn
    {
      const cur = state.supporterTagsUsedThisTurn ?? { p1: [], p2: [] };
      const newSup = { p1: cur.p1, p2: cur.p2 };
      if (aIdx === 0) newSup.p1 = [];
      else newSup.p2 = [];
      state = { ...state, supporterTagsUsedThisTurn: newSup };
    }
    // v2.78 凍結獠牙 lowEnergyCantAttack — currentPlayer side this-turn flag clear；對手 next → this
    {
      const curN = state.lowEnergyCantAttackNextTurn ?? [false, false];
      const curT = state.lowEnergyCantAttackThisTurn ?? [false, false];
      const newN: [boolean, boolean] = [curN[0], curN[1]];
      const newT: [boolean, boolean] = [curT[0], curT[1]];
      const dIdxLocal = (1 - aIdx) as 0 | 1;
      // 對手側 next → this（即將進入對手回合，對手 = next player）
      if (newN[dIdxLocal]) { newT[dIdxLocal] = true; newN[dIdxLocal] = false; }
      // currentPlayer 側 this 已過完，清除
      newT[aIdx] = false;
      state = { ...state, lowEnergyCantAttackNextTurn: newN, lowEnergyCantAttackThisTurn: newT };
    }
    // 清除 cantRetreatNextTurn：flag 由上個對手回合設下，作用於本回合；本回合結束時清除
    const clearCantRetreat = (c: CardInstance): CardInstance => {
      if (!c.cantRetreatNextTurn) return c;
      const n = { ...c }; delete n.cantRetreatNextTurn; return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearCantRetreat(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearCantRetreat);

    // v5.998：清除 nextOwnAttackPenalty（受招削攻:魔法魅惑/大聲咆哮/叫聲等「受到此招的寶可夢下回合
    //   使用招式傷害-N」）——旗標由上個對手回合設在本方(擁有者)身上、作用於本回合;本回合未出招消耗
    //   則於本回合結束清除,避免殘留超出「在下個對手的回合」時限(v5.997 audit 指出唯一漏清 next-turn debuff)。
    const clearNextOwnAttackPenalty = (c: CardInstance): CardInstance => {
      if (c.nextOwnAttackPenalty === undefined) return c;
      const n = { ...c }; delete n.nextOwnAttackPenalty; return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearNextOwnAttackPenalty(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearNextOwnAttackPenalty);

    // v2.69 重裝角擊：清除本回合結束方（aIdx）pokemon 的 damageTakenLastOppTurn
    //   原則：「上個對手回合受到的傷害」於對手下回合（=本方下個回合）重置；
    //   實作：每位玩家自己 END_TURN 時清空自己 pokemon 的 lastOppTurn 累計（接下來
    //   對手回合會從 0 開始累積，下個自己回合即可讀取正確值）。
    const clearDmgTakenLastOppTurn = (c: CardInstance): CardInstance => {
      if (c.damageTakenLastOppTurn === undefined) return c;
      const n = { ...c }; delete n.damageTakenLastOppTurn; return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearDmgTakenLastOppTurn(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearDmgTakenLastOppTurn);

    // v2.69 瘋狂炸彈：promote attackUsedThisTurn → attackUsedLastSelfTurn（於擁有者 END_TURN）
    //   若本回合未攻擊（thisTurn = undefined），lastSelfTurn 也清為 undefined（避免長期殘留）
    const promoteAttackUsed = (c: CardInstance): CardInstance => {
      const n = { ...c };
      if (c.attackUsedThisTurn !== undefined) {
        n.attackUsedLastSelfTurn = c.attackUsedThisTurn;
        delete n.attackUsedThisTurn;
      } else if (c.attackUsedLastSelfTurn !== undefined) {
        delete n.attackUsedLastSelfTurn;
      }
      return n;
    };
    if (currentPlayer.active) currentPlayer.active = promoteAttackUsed(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(promoteAttackUsed);

    // v2.69 麻痺門牙：清除本回合結束方 pokemon 的 paralyzeFangPending
    //   設定時機：對手 ATTACK_POST 在我方 (defender) 上設下；於 defender 自己 END_TURN 時清除
    const clearParalyzeFang = (c: CardInstance): CardInstance => {
      if (!c.paralyzeFangPending) return c;
      const n = { ...c }; delete n.paralyzeFangPending; return n;
    };
    if (currentPlayer.active) currentPlayer.active = clearParalyzeFang(currentPlayer.active);
    currentPlayer.bench = currentPlayer.bench.map(clearParalyzeFang);

    players[aIdx] = currentPlayer;

    // Wave 36：於 aIdx（本回合結束方）自己的卡 promote takeExtraDamageNextTurn → ThisTurn
    // 機制：此旗標由對手（攻擊方）在上個對手回合 ATTACK_POST 設下，經過我方這一回合後,
    //      在對手下個回合開始前（現在）啟用。於對手 END_TURN 時清除。
    const promoteTakeExtra = (c: CardInstance): CardInstance => {
      if (!c.takeExtraDamageNextTurn || c.takeExtraDamageNextTurn <= 0) return c;
      const n: CardInstance = { ...c, takeExtraDamageThisTurn: (c.takeExtraDamageThisTurn ?? 0) + c.takeExtraDamageNextTurn };
      delete n.takeExtraDamageNextTurn;
      return n;
    };
    // >>> v6348-weakness-override-promote
    // ⭐v6.348 智揮猩｜掌握弱點（v2.78）／皮卡丘｜覆蓋伏特（M6a 034/103）
    //   卡面：「在下個**自己**的回合結束前，受到這個招式的寶可夢弱點改為【X】屬性。」
    //   ⚠ 旗標掛在**對手**的寶可夢身上，消費點卻在**施加者自己**的回合
    //     （傷害管線只在攻擊時讀 defenderActive.weaknessOverrideTypeThisTurn）
    //     ⇒ 與 takeExtraDamageNextTurn（刺耳聲家族）完全同型，必須共用同一套生命週期：
    //       **擁有者自己的 END_TURN** promote（本函式，與 promoteTakeExtra 並列）、
    //       **施加者的 END_TURN** 清除（promotePending，見下方 v6348-weakness-override-clear）。
    const promoteWeaknessOverride = (c: CardInstance): CardInstance => {
      if (!c.weaknessOverrideTypeNextTurn) return c;
      const n: CardInstance = { ...c, weaknessOverrideTypeThisTurn: c.weaknessOverrideTypeNextTurn };
      delete n.weaknessOverrideTypeNextTurn;
      return n;
    };
    // <<< v6348-weakness-override-promote
    // Wave 39：於 aIdx 方自己的卡 promote deferredPrizeBonusNextTurn → ThisTurn（同跨回合模型）
    const promoteDeferredPrize = (c: CardInstance): CardInstance => {
      if (!c.deferredPrizeBonusNextTurn || c.deferredPrizeBonusNextTurn <= 0) return c;
      const n: CardInstance = { ...c, deferredPrizeBonusThisTurn: (c.deferredPrizeBonusThisTurn ?? 0) + c.deferredPrizeBonusNextTurn };
      delete n.deferredPrizeBonusNextTurn;
      return n;
    };
    if (currentPlayer.active) currentPlayer.active = promoteWeaknessOverride(promoteDeferredPrize(promoteTakeExtra(currentPlayer.active)));   // ⭐v6348-weakness-override-callsite
    currentPlayer.bench = currentPlayer.bench.map(c => promoteWeaknessOverride(promoteDeferredPrize(promoteTakeExtra(c))));   // ⭐v6348-weakness-override-callsite
    players[aIdx] = currentPlayer;

    // 重置次方玩家的回合限制旗標 + promote cantAttackPending → cantAttackThisTurn
    // + promote damageBonusPending → damageBonusThisTurn
    const nextIdx = dIdx;
    const promotePending = (c: CardInstance): CardInstance => {
      let n = c;
      if (c.cantAttackPending) {
        n = { ...n, cantAttackThisTurn: true };
        delete n.cantAttackPending;
      }
      if (c.damageBonusPending && c.damageBonusPending > 0) {
        n = { ...n, damageBonusThisTurn: (n.damageBonusThisTurn ?? 0) + c.damageBonusPending };
        delete n.damageBonusPending;
        // >>> v6414-promote-attack-name
        // ⭐v6.414：招式限定旗標與數值**配對搬運**（少搬一邊＝限定失效或永久殘留）。
        if (c.damageBonusPendingAttackName) {
          n = { ...n, damageBonusThisTurnAttackName: c.damageBonusPendingAttackName };
          delete n.damageBonusPendingAttackName;
        }
        // <<< v6414-promote-attack-name
      }
      // >>> v6414-promote-override
      // ⭐v6.414：步哨鼠｜聚氣的「傷害**改為** N」覆寫（與加傷是不同語意，不可相加）。
      if (c.damageOverridePending && c.damageOverridePending > 0) {
        n = { ...n, damageOverrideThisTurn: c.damageOverridePending };
        delete n.damageOverridePending;
        if (c.damageOverridePendingAttackName) {
          n = { ...n, damageOverrideThisTurnAttackName: c.damageOverridePendingAttackName };
          delete n.damageOverridePendingAttackName;
        }
      }
      // <<< v6414-promote-override
      if (c.cantRetreatPendingSelf) {
        n = { ...n, cantRetreatNextTurn: true };
        delete n.cantRetreatPendingSelf;
      }
      if (c.attackFailureFlipCountPending && c.attackFailureFlipCountPending > 0) {
        n = { ...n, attackFailureFlipCountThisTurn: c.attackFailureFlipCountPending };
        delete n.attackFailureFlipCountPending;
      }
      // Wave 36：清除本回合已消耗完的 takeExtraDamageThisTurn（對手本回合結束 = 本方下回合開始）
      if (c.takeExtraDamageThisTurn) {
        n = { ...n };
        delete n.takeExtraDamageThisTurn;
      }
      // v2.101：清除本回合已消耗完的 weaknessDisabledThisTurn / immuneToBasicAttackThisTurn
      // （owner 是 nextP，攻擊方的 END_TURN = nextP 回合結束 — 即這些 self-buff 已走過完整一個對手回合）
      if (c.weaknessDisabledThisTurn) {
        n = { ...n };
        delete n.weaknessDisabledThisTurn;
      }
      if (c.immuneToBasicAttackThisTurn) {
        n = { ...n };
        delete n.immuneToBasicAttackThisTurn;
        delete n.basicImmuneColorlessExcept;  // v5.338：companion 隨主旗標一起清
      }
      if (c.immuneToAncientAttackThisTurn) {  // v5.885
        n = { ...n };
        delete n.immuneToAncientAttackThisTurn;
      }
      if (c.blockAttackDamageIfLTEThisTurn != null) {  // v5.886
        n = { ...n };
        delete n.blockAttackDamageIfLTEThisTurn;
      }
      // v2.174 阿塞蘿拉的惡作劇 — 同 immune* 系列：對手（攻擊方）END_TURN 時清 ThisTurn
      if (c.immuneToExAttackThisTurn) {
        n = { ...n };
        delete n.immuneToExAttackThisTurn;
      }
      // v2.360 代歐奇希斯｜精神防護 / 具甲武者｜要害斬 — 對手回合結束時清 ThisTurn 旗標
      if (c.immuneToAbilityPokemonThisTurn) {
        n = { ...n };
        delete n.immuneToAbilityPokemonThisTurn;
      }
      if (c.immuneToAllAttackThisTurn) {
        n = { ...n };
        delete n.immuneToAllAttackThisTurn;
      }
      if (c.immuneToAttackDamageThisTurn) {
        n = { ...n };
        delete n.immuneToAttackDamageThisTurn;
      }
      // v4.87 閃光屏障 / 熔岩牆 — clear ThisTurn at opponent's END_TURN (same pattern as immuneToBasicAttackThisTurn)
      if (c.immuneToEvolutionAttackThisTurn) {
        n = { ...n };
        delete n.immuneToEvolutionAttackThisTurn;
      }
      if (c.evolutionDamageReduceThisTurn != null) {
        n = { ...n };
        delete n.evolutionDamageReduceThisTurn;
      }
      if (c.immuneToBurnedAttackerThisTurn) {
        n = { ...n };
        delete n.immuneToBurnedAttackerThisTurn;
      }
      // v2.362 振翼髮｜暗夜羽擊 — 清除上回合已消耗的 abilityNullifiedThisTurn；promote NextTurn → ThisTurn
      if (c.abilityNullifiedThisTurn) {
        n = { ...n };
        delete n.abilityNullifiedThisTurn;
      }
      if (c.abilityNullifiedNextTurn) {
        n = { ...n, abilityNullifiedThisTurn: true };
        delete n.abilityNullifiedNextTurn;
      }
      // Wave 39：清除消耗完的 deferredPrizeBonusThisTurn（同跨回合模型）
      if (c.deferredPrizeBonusThisTurn) {
        n = { ...n };
        delete n.deferredPrizeBonusThisTurn;
      }
      // Wave 39：promote 卡片層級 cantAttachEnergyNextTurn → ThisTurn（於 nextIdx 方，即擁有者下個回合開始前）
      if (c.cantAttachEnergyNextTurn) {
        n = { ...n, cantAttachEnergyThisTurn: true };
        delete n.cantAttachEnergyNextTurn;
      }
      // v2.78 鼓擊 — 撤退費 / 招式 cost +N（next → this）
      if (c.attackCostIncreaseColorlessNextTurn && c.attackCostIncreaseColorlessNextTurn > 0) {
        n = { ...n, attackCostIncreaseColorlessThisTurn: c.attackCostIncreaseColorlessNextTurn };
        delete n.attackCostIncreaseColorlessNextTurn;
      }
      if (c.retreatCostIncreaseNextTurn && c.retreatCostIncreaseNextTurn > 0) {
        n = { ...n, retreatCostIncreaseThisTurn: c.retreatCostIncreaseNextTurn };
        delete n.retreatCostIncreaseNextTurn;
      }
      // v2.78 白日夢
      if (c.endTurnOnOppAttachEnergyNextTurn) {
        n = { ...n, endTurnOnOppAttachEnergyThisTurn: true };
        delete n.endTurnOnOppAttachEnergyNextTurn;
      }
      // v6348-weakness-override-clear：原 v2.78 的 promote 移到 promoteWeaknessOverride，
      //   這一格改成**清除**（與上方 Wave 36 的 takeExtraDamageThisTurn 同一格語意）——
      //   施加者的回合結束 ＝ 卡面「在下個自己的回合**結束前**」的終點。
      if (c.weaknessOverrideTypeThisTurn) {
        n = { ...n };
        delete n.weaknessOverrideTypeThisTurn;
      }
      // v2.92：promote blockedAttackNamesNextTurn → blockedAttackNamesThisTurn
      // （超級勇氣：在下個自己的回合，這隻寶可夢無法使用『超級勇氣』）
      if (c.blockedAttackNamesNextTurn && c.blockedAttackNamesNextTurn.length > 0) {
        n = {
          ...n,
          blockedAttackNamesThisTurn: [
            ...(n.blockedAttackNamesThisTurn ?? []),
            ...c.blockedAttackNamesNextTurn,
          ],
        };
        delete n.blockedAttackNamesNextTurn;
      }
      return n;
    };
    // 清除目前玩家 active/bench 上殘留的 damageBonusThisTurn（若攻擊未命中用掉）
    const clearDmgBonusThisTurn = (c: CardInstance): CardInstance => {
      // >>> v6414-clear-attack-scoped
      // ⭐v6.414：招式限定的招式名與「改為 N」覆寫也要一起清 —— 少清一邊會殘留到下一個回合。
      //   ⚠ 進入條件改成「四個欄位任一存在」：原本只看 damageBonusThisTurn，
      //     覆寫型（沒有 damageBonusThisTurn）會整個漏清。
      if (!c.damageBonusThisTurn && !c.damageBonusThisTurnAttackName
        && !c.damageOverrideThisTurn && !c.damageOverrideThisTurnAttackName) return c;
      const n = { ...c };
      delete n.damageBonusThisTurn;
      delete n.damageBonusThisTurnAttackName;
      delete n.damageOverrideThisTurn;
      delete n.damageOverrideThisTurnAttackName;
      return n;
      // <<< v6414-clear-attack-scoped
    };
    // v2.92：於 aIdx 方清除本回合已消耗完的 blockedAttackNamesThisTurn
    const clearBlockedAttackThisTurn = (c: CardInstance): CardInstance => {
      if (!c.blockedAttackNamesThisTurn || c.blockedAttackNamesThisTurn.length === 0) return c;
      const n = { ...c }; delete n.blockedAttackNamesThisTurn; return n;
    };
    // Wave 39：清除 aIdx（擁有者）本回合殘留的 cantAttachEnergyThisTurn
    const clearCantAttachEnergy = (c: CardInstance): CardInstance => {
      if (!c.cantAttachEnergyThisTurn) return c;
      const n = { ...c }; delete n.cantAttachEnergyThisTurn; return n;
    };
    // v2.101：自己 ATTACK_POST 對**自己**設的 NextTurn 旗標，於自己 END_TURN 時 promote 為 ThisTurn。
    //   owner 就是 currentPlayer（aIdx 方）— 不同於 takeExtraDamageNextTurn 之類的 defender-side debuff。
    //   卡面：鋁鋼橋龍ex 金屬防禦強化 / 鋁鋼橋龍 塗層攻擊
    const promoteSelfNextToThis = (c: CardInstance): CardInstance => {
      let n = c;
      if (c.pointySpinThisTurn) {
        n = { ...n };
        delete n.pointySpinThisTurn;
      }
      if (c.pointySpinNextTurn) {
        n = { ...n, pointySpinThisTurn: true };
        delete n.pointySpinNextTurn;
      }
      if (c.weaknessDisabledNextTurn) {
        n = { ...n, weaknessDisabledThisTurn: true };
        delete n.weaknessDisabledNextTurn;
      }
      if (c.immuneToBasicAttackNextTurn) {
        n = { ...n, immuneToBasicAttackThisTurn: true };
        delete n.immuneToBasicAttackNextTurn;
      }
      if (c.immuneToAncientAttackNextTurn) {  // v5.885
        n = { ...n, immuneToAncientAttackThisTurn: true };
        delete n.immuneToAncientAttackNextTurn;
      }
      if (c.blockAttackDamageIfLTENextTurn != null) {  // v5.886
        n = { ...n, blockAttackDamageIfLTEThisTurn: c.blockAttackDamageIfLTENextTurn };
        delete n.blockAttackDamageIfLTENextTurn;
      }
      // v2.174 阿塞蘿拉的惡作劇 — owner END_TURN 時 promote NextTurn → ThisTurn
      if (c.immuneToExAttackNextTurn) {
        n = { ...n, immuneToExAttackThisTurn: true };
        delete n.immuneToExAttackNextTurn;
      }
      // v2.360 代歐奇希斯｜精神防護 / 具甲武者｜要害斬 — owner END_TURN 時 promote NextTurn → ThisTurn
      if (c.immuneToAbilityPokemonNextTurn) {
        n = { ...n, immuneToAbilityPokemonThisTurn: true };
        delete n.immuneToAbilityPokemonNextTurn;
      }
      if (c.immuneToAllAttackNextTurn) {
        n = { ...n, immuneToAllAttackThisTurn: true };
        delete n.immuneToAllAttackNextTurn;
      }
      if (c.immuneToAttackDamageNextTurn) {
        n = { ...n, immuneToAttackDamageThisTurn: true };
        delete n.immuneToAttackDamageNextTurn;
      }
      // v4.87 閃光屏障 / 熔岩牆 — promote NextTurn → ThisTurn at owner's END_TURN
      if (c.immuneToEvolutionAttackNextTurn) {
        n = { ...n, immuneToEvolutionAttackThisTurn: true };
        delete n.immuneToEvolutionAttackNextTurn;
      }
      if (c.evolutionDamageReduceNextTurn != null) {
        n = { ...n, evolutionDamageReduceThisTurn: c.evolutionDamageReduceNextTurn };
        delete n.evolutionDamageReduceNextTurn;
      }
      if (c.immuneToBurnedAttackerNextTurn) {
        n = { ...n, immuneToBurnedAttackerThisTurn: true };
        delete n.immuneToBurnedAttackerNextTurn;
      }
      // v5.658：純樸(免疫對手招式效果)/防護代碼(免疫帶tag的ex招式傷害)— 自設「下個對手回合」防守旗標。
      //   原誤放在 nextP(promotePending)→ 對手回合沒生效、反而自己回合才 promote(空跑證實);移到 owner END_TURN promote。
      if (c.immuneToExAttackTagNextTurn) {
        n = { ...n, immuneToExAttackTagThisTurn: c.immuneToExAttackTagNextTurn };
        delete n.immuneToExAttackTagNextTurn;
      }
      return n;
    };
    if (currentPlayer.active) currentPlayer.active = promoteSelfNextToThis(clearBlockedAttackThisTurn(clearCantAttachEnergy(clearDmgBonusThisTurn(currentPlayer.active))));
    currentPlayer.bench = currentPlayer.bench.map(c => promoteSelfNextToThis(clearBlockedAttackThisTurn(clearCantAttachEnergy(clearDmgBonusThisTurn(c)))));
    // Wave 36/39：清除 aIdx（本回合結束方）的玩家級 ThisTurn 旗標（若本回合已消耗完）
    if (
      // >>> v6356-endturn-clear-cond
      currentPlayer.trainerCoinFlipThisTurn ||
      // <<< v6356-endturn-clear-cond
      currentPlayer.noAttacksThisTurn ||
      currentPlayer.cantPlayItemThisTurn ||
      currentPlayer.cantPlaySupporterThisTurn ||
      currentPlayer.cantEvolveThisTurn ||
      currentPlayer.damageBoostFightingThisTurn ||
      currentPlayer.teraKoBonusPrizeThisTurn ||
      currentPlayer.karateKingBonusThisTurn ||
      currentPlayer.unrudaBonusThisTurn ||
      currentPlayer.gladionDuelBonusThisTurn ||
      currentPlayer.retryBadgeUsedThisTurn ||
      currentPlayer.cantRetreatIfPoisonedThisTurn ||
      currentPlayer.bagonElenaThisTurn ||
      currentPlayer.cantPlayStadiumThisTurn ||
      // >>> v6672-endturn-clear-cond
      currentPlayer.cantAttachSpecialEnergyFromHandThisTurn ||
      currentPlayer.korrinaFullPowerThisTurn
      // <<< v6672-endturn-clear-cond
    ) {
      const cp = { ...currentPlayer };
      // >>> v6356-endturn-clear-delete
      delete cp.trainerCoinFlipThisTurn;
      // <<< v6356-endturn-clear-delete
      delete cp.noAttacksThisTurn;
      delete cp.cantPlayItemThisTurn;
      delete cp.cantPlaySupporterThisTurn;
      delete cp.cantEvolveThisTurn;
      delete cp.damageBoostFightingThisTurn;
      delete cp.teraKoBonusPrizeThisTurn;
      delete cp.karateKingBonusThisTurn;
      // >>> v6672-endturn-clear-delete
      delete cp.cantAttachSpecialEnergyFromHandThisTurn;   // ⭐v6.672 血紅恐懼
      delete cp.korrinaFullPowerThisTurn;                  // ⭐v6.672 可爾妮的全力
      // <<< v6672-endturn-clear-delete
      delete cp.unrudaBonusThisTurn;
      delete cp.gladionDuelBonusThisTurn;
      delete cp.retryBadgeUsedThisTurn;
      delete cp.cantRetreatIfPoisonedThisTurn;
      delete cp.bagonElenaThisTurn;
      delete cp.cantPlayStadiumThisTurn;  // v4.33 燒灼大地 flag 自己回合結束時清除
      players[aIdx] = cp;
    } else {
      players[aIdx] = currentPlayer;
    }
    const nextP = { ...players[nextIdx] };
    if (nextP.active) nextP.active = promotePending(nextP.active);
    nextP.bench = nextP.bench.map(promotePending);
    // ★ 以下 nextP(即將行動者) promote 區塊：限「自己下回合」型 player 旗標 —— 設於【對手(dIdx)】、
    //   在【對手自己回合】生效(noAttacks/cantPlayItem/Supporter/Evolve/Stadium/cantRetreatIfPoisoned)。
    //   ⚠ 禁放「對手回合」型旗標(由設旗標方保護/影響於對手回合，如 鐵之防禦 metalShield)→
    //   那類要在 ender promote、對手回合結束 clear(見下方 players[nextIdx] 賦值後的 metalShield 區塊)。
    //   v5.538 血淚：metalShield 誤放這裡 → 對手攻擊時 -30 從未生效。
    // Wave 36：promote nextIdx 的 noAttacksNextTurn → noAttacksThisTurn（例：雷電在地）
    if (nextP.noAttacksNextTurn) {
      nextP.noAttacksThisTurn = true;
      delete nextP.noAttacksNextTurn;
    }
    // Wave 39：promote nextIdx 的 cantPlayItem/Supporter/Evolve NextTurn → ThisTurn
    if (nextP.cantPlayItemNextTurn) {
      nextP.cantPlayItemThisTurn = true;
      delete nextP.cantPlayItemNextTurn;
    }
    if (nextP.cantPlaySupporterNextTurn) {
      nextP.cantPlaySupporterThisTurn = true;
      delete nextP.cantPlaySupporterNextTurn;
    }
    if (nextP.cantEvolveNextTurn) {
      nextP.cantEvolveThisTurn = true;
      delete nextP.cantEvolveNextTurn;
    }
    // v2.174 promote 霍米加的演奏 旗標（鐵之防禦強化 metalShield 改為「對手回合」型，見下方 players[nextIdx] 賦值之後）
    if (nextP.cantRetreatIfPoisonedNextTurn) {
      nextP.cantRetreatIfPoisonedThisTurn = nextP.cantRetreatIfPoisonedNextTurn;   // ⭐v6.532 保留使出方式（true／'as-attack-effect'）
      delete nextP.cantRetreatIfPoisonedNextTurn;
    }
    // v4.33：promote nextIdx 的 cantPlayStadiumNextTurn → ThisTurn（燒灼大地）
    if (nextP.cantPlayStadiumNextTurn) {
      nextP.cantPlayStadiumThisTurn = true;
      delete nextP.cantPlayStadiumNextTurn;
    }
    // >>> v6672-endturn-promote
    // ⭐v6.672 血紅恐懼：promote nextIdx 的「無法從手牌附上特殊能量卡」（與上面競技場鎖同型）
    if (nextP.cantAttachSpecialEnergyFromHandNextTurn) {
      nextP.cantAttachSpecialEnergyFromHandThisTurn = true;
      delete nextP.cantAttachSpecialEnergyFromHandNextTurn;
    }
    // <<< v6672-endturn-promote
    // >>> v6356-endturn-promote
    // ⭐v6.356：promote nextIdx 的 trainerCoinFlipNextTurn → ThisTurn（蟾蜍王｜撼盪拳）
    //   旗標是設在**對手**身上、在**對手自己的回合**生效 ⇒ 與 cantPlayItem/Supporter/Stadium
    //   完全同型，放在這個 nextP 區塊（不是下方 metalShield 那種「對手回合」型的位置）。
    //   布林 ⇒ 連兩回合使用撼盪拳也只擲 1 次（卡面「擲1次硬幣」）。
    if (nextP.trainerCoinFlipNextTurn) {
      nextP.trainerCoinFlipThisTurn = true;
      delete nextP.trainerCoinFlipNextTurn;
    }
    // <<< v6356-endturn-promote
    players[nextIdx] = {
      ...nextP,
      energyAttachedThisTurn: false,
      supporterPlayedThisTurn: false,
      akyoSecretPlayedThisTurn: false,
      rocketSupporterPlayedThisTurn: false,
      ancientSupporterPlayedThisTurn: false,
      carnelliPlayedThisTurn: false,
      magearnaPlayedThisTurn: false,
      kuceroskPlayedThisTurn: false, // v5.995 勾結觸手條件旗標重置
      talarongPlayedThisTurn: false,
      retreatedThisTurn: false,
      lourisToolUsedThisTurn: false, // v3.24 力之沙漏 per-turn flag reset
    };

    // v5.538 鐵之防禦強化 = 「對手回合」型減傷（保護設旗標方自己的【鋼】寶可夢於對手回合）。
    //   與「自己下回合」型旗標(noAttacks/cantPlay*)不同：由設旗標方在【對手回合】生效。
    //   ① 設旗標方(ender=aIdx)回合結束、對手回合開始 → promote metalShieldNextTurn→ThisTurn。
    //   ② 對手回合結束、設旗標方回合開始(此時 nextIdx=設旗標方) → 清除 metalShieldThisTurn。
    //   原誤放在 nextP「自己下回合」promote 區塊 → 在錯的回合生效，對手攻擊時 -30 沒套（玩家報 -60）。
    if (players[aIdx].metalShieldNextTurn) {
      const ep = { ...players[aIdx], metalShieldThisTurn: players[aIdx].metalShieldNextTurn }; // v5.766：帶 count
      delete ep.metalShieldNextTurn;
      players[aIdx] = ep;
    }
    if (players[nextIdx].metalShieldThisTurn) {
      const np = { ...players[nextIdx] };
      delete np.metalShieldThisTurn;
      players[nextIdx] = np;
    }
    // ⭐v6.530 密勒頓｜防護代碼（玩家層級「對手回合」型，promote/clear 時機同 metalShield）
    if (players[aIdx].futureShieldNextTurn) {
      const ep = { ...players[aIdx], futureShieldThisTurn: players[aIdx].futureShieldNextTurn };
      delete ep.futureShieldNextTurn;
      players[aIdx] = ep;
    }
    if (players[nextIdx].futureShieldThisTurn) {
      const np = { ...players[nextIdx] };
      delete np.futureShieldThisTurn;
      players[nextIdx] = np;
    }
    // v5.641 阿蜜的目光（玩家層級「對手回合」型減傷，promote/clear 時機同 metalShield）
    if (players[aIdx].flatDamageReduceNextTurn) {
      const ep = { ...players[aIdx], flatDamageReduceThisTurn: players[aIdx].flatDamageReduceNextTurn };
      delete ep.flatDamageReduceNextTurn;
      players[aIdx] = ep;
    }
    if (players[nextIdx].flatDamageReduceThisTurn) {
      const np2 = { ...players[nextIdx] };
      delete np2.flatDamageReduceThisTurn;
      players[nextIdx] = np2;
    }
    // v5.651 收斂「下個對手回合 -N」(damageReduceNextHit，單體消費型)的回合過期：
    //   此旗標由「擁有者」在自己回合設(防護充能/變硬/躲藏/coin免疫/各受招-N…)，卡面只護「下個對手的回合」。
    //   原本只在被打時消費、無回合過期 → 對手該回合沒攻擊它就殘留到日後某次被打才 -N
    //   （玩家報：蓋諾賽克特ex 上回合沒攻擊卻仍 -30）。nextIdx = 即將開始回合者 = 上個自己回合設旗標的人，
    //   其保護的對手回合(剛結束的 aIdx 回合)已過 → 清除。時機同上方 metalShield/flatDamageReduce 的 nextIdx clear。
    {
      // v5.657：retaliateCountersOnNextHit(殼捲風旋轉/強大猛擊/還擊斧/等待角擊「下個對手回合受招→反擊放指示物」)
      //   與 damageReduceNextHit 同為「擁有者回合設、消費型、卡面是下個對手回合」但無回合過期 → 同樣會殘留到
      //   日後某次被打才誤觸發。一併在此 nextIdx clear(同 v5.651 理由)。
      let _nhTouched = false;
      const _clrNextHit = (ci: CardInstance): CardInstance => {
        if (ci.damageReduceNextHit == null && ci.retaliateCountersOnNextHit == null) return ci;
        _nhTouched = true; const n = { ...ci };
        delete n.damageReduceNextHit;          // v5.651
        delete n.retaliateCountersOnNextHit;   // v5.657
        return n;
      };
      const _npx = players[nextIdx];
      const _na = _npx.active ? _clrNextHit(_npx.active) : _npx.active;
      const _nb = _npx.bench.map(_clrNextHit);
      if (_nhTouched) players[nextIdx] = { ..._npx, active: _na, bench: _nb };
    }

    // 重置競技場使用旗標（當前玩家的回合結束時清除其旗標）
    let stadiumUsedThisTurn = state.stadiumUsedThisTurn ?? [false, false] as [boolean, boolean];
    const newStadiumUsed: [boolean, boolean] = [stadiumUsedThisTurn[0], stadiumUsedThisTurn[1]];
    newStadiumUsed[aIdx] = false;

    // 重置「本回合是否打過競技場」旗標（即將開始回合的 nextIdx 清零）
    const stadiumPlayedThisTurn = state.stadiumPlayedThisTurn ?? [false, false] as [boolean, boolean];
    const newStadiumPlayed: [boolean, boolean] = [stadiumPlayedThisTurn[0], stadiumPlayedThisTurn[1]];
    newStadiumPlayed[nextIdx] = false;

    // v3.85: 重置「本回合打過稜鏡塔」flag（剛結束回合的 aIdx 清零，下次他回合從 0 開始）
    const prismPlayedPrev = state.prismTowerPlayedThisTurn ?? [false, false] as [boolean, boolean];
    const newPrismPlayed: [boolean, boolean] = [prismPlayedPrev[0], prismPlayedPrev[1]];
    newPrismPlayed[aIdx] = false;

    // 快照對手目前獎賞張數（作為「下次我開始回合時」的基準值）—
    // 下回合開始時用此快照 vs 屆時對手獎賞數差，判斷「對手在他們剛結束的回合是否取過獎賞」
    // 用於不公印章等 gate 條件。
    const prevOppSnap = state.oppPrizesAtMyLastTurnEnd ?? [6, 6] as [number, number];
    const newOppSnap: [number, number] = [prevOppSnap[0], prevOppSnap[1]];
    newOppSnap[aIdx] = players[1 - aIdx].prizes.length;

    // 同時快照「下一位 activePlayer 回合開始瞬間」的對手獎賞張數 —
    // 用來區分『對手在他們回合取獎賞』vs『我自己回合內自 KO』。
    // 不公印章 gate：需 oppPrizesAtMyTurnStart[myIdx] < oppPrizesAtMyLastTurnEnd[myIdx]
    // （對手上回合取了獎賞 → TurnStart 比 LastTurnEnd 小）
    const prevTurnStart = state.oppPrizesAtMyTurnStart ?? [6, 6] as [number, number];
    const newTurnStart: [number, number] = [prevTurnStart[0], prevTurnStart[1]];
    // nextIdx 的視角：「對手」= aIdx（剛結束回合的玩家）
    newTurnStart[nextIdx] = players[aIdx].prizes.length;

    // v2.70：快照雙方棄牌堆中「火箭隊的」寶可夢數量，用於火箭隊的阿波羅 gate。
    //   aIdx（剛結束回合方）→ 寫 LastTurnEnd[aIdx]
    //   nextIdx（即將開始回合方）→ 寫 TurnStart[nextIdx]
    // gate：turnStart[me] > lastEnd[me] 表示對手剛結束的回合間我方的火箭隊寶可夢被擊倒
    const countRocketPokeInDiscard = (pl: PlayerState): number =>
      pl.discard.filter(c => {
        const card = pool.get(c.cardId);
        return isRocketTeamPokemonCard(card);   // ⭐v6.546 中央判準
      }).length;
    const prevRocketLastEnd = state.rocketInMyDiscardAtMyLastTurnEnd ?? [0, 0] as [number, number];
    const newRocketLastEnd: [number, number] = [prevRocketLastEnd[0], prevRocketLastEnd[1]];
    newRocketLastEnd[aIdx] = countRocketPokeInDiscard(players[aIdx]);
    const prevRocketTurnStart = state.rocketInMyDiscardAtMyTurnStart ?? [0, 0] as [number, number];
    const newRocketTurnStart: [number, number] = [prevRocketTurnStart[0], prevRocketTurnStart[1]];
    newRocketTurnStart[nextIdx] = countRocketPokeInDiscard(players[nextIdx]);

    // v3.79 Bug fix：原本寫死 `aIdx === 1`，假設先攻方一定是 idx=0 → 後攻方（idx=1）
    //   結束時才增加 turn。但 v3.75 加了先後攻偏好後，先攻可能是 idx=1，
    //   會導致「Turn 1 只有先攻動作 / Turn 2 起包含後攻+先攻」的奇怪 turn 計數。
    //   正確邏輯：後攻方（= 非 firstPlayerIdx 那邊）結束回合時才增加 turn，
    //   讓「Turn N = 先攻 → 後攻」的對稱結構與先攻 idx 無關。
    const newTurn = aIdx !== state.firstPlayerIdx ? state.turn + 1 : state.turn;
    // v4.24 對戰計時器 — END_TURN 切換玩家前，累計剛結束回合的時間到 playerTurnTimeMs[aIdx]
    const _timerNowMs = gameClockNow();   // ⭐v6.565 遊戲時鐘
    const _timerPrevStart: number = state.currentTurnStartTime ?? _timerNowMs;
    const _timerElapsed = Math.max(0, _timerNowMs - _timerPrevStart);
    const _timerPrevTimes: [number, number] = state.playerTurnTimeMs ?? [0, 0];
    const _timerNewTimes: [number, number] = [_timerPrevTimes[0], _timerPrevTimes[1]];
    _timerNewTimes[aIdx] += _timerElapsed;
    const afterSwitch = addLog(
      {
        ...state,
        players,
        activePlayerIndex: nextIdx,
        turn: newTurn,
        isFirstTurn: false,
        turnPhase: 'draw',
        stadiumUsedThisTurn: newStadiumUsed,
        stadiumPlayedThisTurn: newStadiumPlayed,
        prismTowerPlayedThisTurn: newPrismPlayed,  // v3.85
        oppPrizesAtMyLastTurnEnd: newOppSnap,
        oppPrizesAtMyTurnStart: newTurnStart,
        rocketInMyDiscardAtMyLastTurnEnd: newRocketLastEnd,
        rocketInMyDiscardAtMyTurnStart: newRocketTurnStart,
        // v2.124：finalize 結束時清掉 endTurnSkipCheckup（避免下次 endTurn 也跳過 checkup）
        endTurnSkipCheckup: undefined,
        endTurnCheckupAbilitiesDone: undefined,  // v5.426 清除特性區旗標
        endTurnCheckupResume: undefined, pokemonCheckup: undefined, // v6.637 檢查續接只活到換回合
        endTurnSnapshotDone: undefined, endTurnEffectsDone: undefined, endTurnPreCheckupStop: undefined,  // ⭐v6.550
        endTurnActiveIidAtEnd: undefined,  // ⭐v6.502 清除「回合結束當下的戰鬥寶可夢」
        _pendingAttackEnergyRevive: undefined,  // v5.678 安全清除跨picker revive快照
        _pendingOnDamaged: undefined,  // ⭐v6.533 安全清除（正常情況招式結束時已結算完）
        _pendingEffectKo: undefined,  // ⭐v6.549（審查 P3-2）安全清除（正常情況招式結束時已由 drainPendingEffectKo 結算完）
        // >>> v6362-clear-return-hand
        _pendingReturnHandToDeck: undefined,  // ⭐v6.362 A-1 安全清除跨picker「手牌洗回牌庫」待辦
        // <<< v6362-clear-return-hand
        // v4.24 對戰計時器
        playerTurnTimeMs: _timerNewTimes,
        currentTurnStartTime: _timerNowMs,
      },
      `回合結束，換 ${players[nextIdx].name} 行動。`,
      null
    );
    // 自動抽牌（每回合開始規定，不需要玩家手動點擊）
    return applyAutoDraw(afterSwitch);
  }

  return state;
}

// ── 主要 applyAction ─────────────────────────────────────────────────────────

/**
 * 備戰區異常狀態守衛（v2.47）
 *
 * PTCG 規則：備戰區的寶可夢不會處於任何異常狀態（睡眠 / 麻痺 / 中毒 / 灼傷 / 混亂）。
 * 若因某處邏輯漏洞（例如某個換場 resolver 忘了呼叫 clearActiveEffects）導致
 * 備戰寶可夢身上殘留 status，這裡做最後一道防線 — 在 applyAction 入口與出口
 * 統一抹除備戰區所有寶可夢的 status 旗標。
 *
 * 此函式為純函式：回傳新 state（有變更時）或原 state（無變更）。
 */
// v5.349：一勞永逸 — 備戰寶可夢不該持有「攻擊/撤退鎖」類 active-only 旗標。
//   bench 寶可夢永遠不能攻擊也不能撤退，這些「下回合不能用某招 / 不能攻擊 / 不能撤退」
//   旗標在備戰區無意義；若某互換/gust/特性 resolver 漏走 clearActiveEffects，會殘留並在
//   該寶可夢回到戰鬥場時誤鎖（玩家回報：雷伊布ex 棕碧璽→烏栗→撤退後不能用招式）。
//   此處在 scrubBenchStatus 中央 sweep（每個 action 後跑、覆蓋所有 active→bench 路徑，
//   含特性/物品/支援者/競技場/gust/未來新增），對所有備戰寶可夢一律強制清除，符合 PTCG
//   規則「寶可夢退到備戰區清除所有狀態」。
//   ⚠ 刻意只清「攻擊/撤退」類鎖（bench 不可能攻擊/撤退）；不碰「受傷」類旗標
//     （takeExtraDamage*/damageReduceNextHit — 備戰仍可被招式打到，語義有效），
//     那類由離場 clearActiveEffects 處理，避免誤清。
// v5.531：BENCH_SCRUB_LOCK_FLAGS 收斂至 instance-flags.ts 單一來源(與 clearActiveEffects 共同維護、不漂移)。
function stripBenchActionLockFlags(b: CardInstance): CardInstance {
  let hit = false;
  for (const k of BENCH_SCRUB_LOCK_FLAGS) {
    if ((b as unknown as Record<string, unknown>)[k] !== undefined) { hit = true; break; }
  }
  if (!hit) return b;
  const nb = { ...b } as unknown as Record<string, unknown>;
  for (const k of BENCH_SCRUB_LOCK_FLAGS) delete (nb as Record<string, unknown>)[k as string];
  return nb as unknown as CardInstance;
}

// >>> v6544-future-shield-exit
/**
 * ⭐v6.544 密勒頓｜防護代碼（小問題批次第 6 項，真 bug）：卡面「若這隻寶可夢離開戰鬥場，則這個效果消除」。
 *   原本 futureShieldProtects 只看「此刻那隻密勒頓在不在戰鬥場」⇒ 被換下再換回（老大的指令＋頂尖捕捉器）效果會復活。
 *   ⇒ 每個動作結束時，旗標指向的那隻不在戰鬥場 ⇒ 旗標永久刪除（消除就是消除，換回來不再生效）。
 */
function dissipateFutureShieldOnExit(state: GameState): GameState {
  let changed = false;
  const players = state.players.map((p) => {
    const gone = (who?: string) => !!who && p.active?.iid !== who;
    if (!gone(p.futureShieldNextTurn) && !gone(p.futureShieldThisTurn)) return p;
    changed = true;
    const np = { ...p };
    if (gone(np.futureShieldNextTurn)) delete np.futureShieldNextTurn;
    if (gone(np.futureShieldThisTurn)) delete np.futureShieldThisTurn;
    return np;
  }) as [PlayerState, PlayerState];
  return changed ? { ...state, players } : state;
}
// <<< v6544-future-shield-exit

function scrubBenchStatus(state: GameState): GameState {
  let changed = false;
  const players = state.players.map((p) => {
    let benchChanged = false;
    const newBench = p.bench.map((b0) => {
      let b = b0;
      // v2.187 化石 / v2.47 一般：備戰區不應持有異常狀態
      // v5.855：補第三狀態槽 tertiaryStatus（三狀態制：睡眠+中毒+灼傷 同時）——此中央最後防線原漏清
      //   tertiary,某些換場 resolver(如 AZ的平和)不走 clearActiveEffects、靠此 sweep 兜底時第三槽會洩到備戰。
      if (b.status !== undefined || b.secondaryStatus !== undefined || b.tertiaryStatus !== undefined) {
        b = { ...b, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined };
      }
      // v5.349：備戰區不應持有「攻擊/撤退鎖」類 active-only 旗標
      b = stripBenchActionLockFlags(b);
      if (b !== b0) benchChanged = true;
      return b;
    });
    // v2.187：戰鬥場上的化石也不該持有狀態
    let activeChanged = false;
    let newActive = p.active;
    if (newActive?.fossilOnField && (newActive.status !== undefined || newActive.secondaryStatus !== undefined || newActive.tertiaryStatus !== undefined)) {
      newActive = { ...newActive, status: undefined, secondaryStatus: undefined, tertiaryStatus: undefined };
      activeChanged = true;
    }
    if (benchChanged || activeChanged) {
      changed = true;
      return { ...p, bench: newBench, active: newActive };
    }
    return p;
  }) as [PlayerState, PlayerState];
  return changed ? { ...state, players } : state;
}

/**
 * 主要引擎入口：接收現有 state + 動作 → 回傳新 state。
 * 所有遊戲邏輯都在這裡分派。
 */

export type FormulaTerm = { sign: '=' | '+' | '-' | '×'; value: number; label: string };

/**
 * ⭐⭐⭐v6.239 傷害公式字串的**唯一**產生器。
 *
 * 原本它是 `ATTACK` handler 內的區域閉包（`composeFormula`），只有引擎主管線用得到；
 * 走中央 `dealAttackDamageToTarget` 的招式（狙擊／「先跑效果、最後才造成傷害」的延後範本，
 * 例：超級路卡利歐ex｜波動突刺、克雷色利亞｜弦月光芒）因此**完全沒有公式**——
 * 對戰紀錄只寫「造成 420 傷害」，看不到弱點×2 或抵抗力 -30 是怎麼來的，
 * 而「預估傷害」的算式又是從這行 log 解析出來的 ⇒ 那些招式的預估也只有一個數字。
 *
 * ⚠ 這是**搬移**不是複製：兩邊各寫一份字串組裝必然漂移，玩家會看到兩種格式。
 * ⚠ 規則不變（逐字沿用原閉包）：
 *   ・只有基礎一項 ⇒ 回空字串（「100(基礎)=100」沒有資訊量）。
 *   ・最後一個 `×` 之前若有 ≥1 個加減項，用 `[...]` 包起來，明示 PTCG 的運算順序
 *     （(100+30)×2-30 = 200，不是 100+30×2-30）。
 */
/**
 * ⭐v6.239 `terms` 依序算下來是不是剛好等於 `finalValue`。
 *
 * 用途：`dealAttackDamageToTarget` 那條路徑上，有幾個減傷／免傷來源**沒有**把自己
 * 寫進 formula（例如擲幣免傷的特性名，helper 沒回傳）。少一項就會印出
 * 「[130(基礎)] ×2(弱點) = 0」這種自相矛盾的算式 —— 那比沒有算式更糟。
 * ⇒ 呼叫端一律先問這一句，對不起來就**不印公式**（退回 v6.238 的行為），
 *   絕不猜一個標籤把帳湊平。
 */
export function attackFormulaReconstructs(terms: FormulaTerm[], finalValue: number): boolean {
  if (terms.length === 0) return false;
  let v = terms[0].value;
  for (let i = 1; i < terms.length; i++) {
    const t = terms[i];
    if (t.sign === '+') v += t.value;
    else if (t.sign === '-') v -= t.value;
    else if (t.sign === '×') v *= t.value;
    else return false;   // '=' 只能出現在第一項
  }
  return v === finalValue;
}

export function composeAttackFormula(terms: FormulaTerm[], finalValue: number): string {
  if (terms.length <= 1) return '';  // 只有基礎，無公式可言

  // v3.03：在最後一個 × 之前的 base + 加法區用 [...] 包起，明示先算這段再 ×。
  //   原因：算術優先級會讓讀者誤以為「100+30×2-30=130」，但 PTCG 是
  //         (100+30)×2-30=230 — 加成先加，再 ×弱點，最後 -抵抗。
  //   有 ≥1 個 + term 在 × 之前才加括號（單一 base 的純 ×N 不必要包覆）。
  let lastMulIdx = -1;
  for (let i = 0; i < terms.length; i++) {
    if (terms[i].sign === '×') lastMulIdx = i;
  }
  const renderTerm = (t: FormulaTerm, isFirst: boolean): string => {
    if (isFirst) return `${t.value}(${t.label})`;
    if (t.sign === '×') return `×${t.value}(${t.label})`;
    if (t.sign === '+') return `+${t.value}(${t.label})`;
    if (t.sign === '-') return `-${t.value}(${t.label})`;
    return '';
  };
  // 沒有 × → 線性串接
  if (lastMulIdx < 0) {
    const parts = terms.map((t, i) => renderTerm(t, i === 0));
    return `${parts.join(' ')} = ${finalValue}`;
  }
  // 有 × → 把 0..lastMulIdx-1 包進 [...]，後面照接
  const beforeParts: string[] = [];
  for (let i = 0; i < lastMulIdx; i++) beforeParts.push(renderTerm(terms[i], i === 0));
  const afterParts: string[] = [];
  for (let i = lastMulIdx; i < terms.length; i++) afterParts.push(renderTerm(terms[i], false));
  // 若 × 之前只有 base 一項（純 100×2 弱點型），不必加括號
  if (beforeParts.length <= 1) {
    const parts = terms.map((t, i) => renderTerm(t, i === 0));
    return `${parts.join(' ')} = ${finalValue}`;
  }
  return `[${beforeParts.join(' ')}] ${afterParts.join(' ')} = ${finalValue}`;
}

// ════════════════════════════════════════════════════════════════════════════
// v5.544 中央收斂：防守方「減傷算術」block A（metalShield/化石/takeExtra/PASSIVE_DAMAGE_REDUCE×3/
//   岩石宮殿/守護之鐘/齒輪塗層/全金屬實驗室/石之洞窟/爆炸頭水牛捲牆/垃圾洩氣/凍原堡壘/同步脈衝/
//   防具道具減傷）。引擎主管線 + 中央 dealAttackDamageToTarget（狙擊/延後型打 active）共用同一段，
//   避免狙擊/延後招式漏套防守方減傷（玩家報：玩偶捕捉等走中央函式的招式沒套鐵之防禦/防護充能 -N）。
//   ★ 純算術 + log + 算出要丟棄的減傷道具(defenseReduceToolToDiscard)，不碰 defenderState/KO 邊界。
//   ★ 不含「條件式完全免疫(PASSIVE_IMMUNITY/COIN)」與「damageReduceNextHit 消耗」——前者各自管線已處理、
//     後者在呼叫端套（消耗語意）。skipDefEffects=true 時整段照引擎原樣 gate 跳過。
// ════════════════════════════════════════════════════════════════════════════
// >>> v6519-attacker-immune-reduce
/** 「對手的戰鬥寶可夢使用的招式的傷害 -N」這類特性：攻擊方不受對手特性效果影響（化隱／光之翼…）時不生效。
 *  判準只問 effects.ts 的 passiveReduceBlockedByAttackerImmunity（唯一一份），這裡只負責寫 log。 */
function attackerImmunePassiveReduceLog(st: GameState, holderIdx: 0 | 1, abilityName: string,
  attackerInst: CardInstance | null | undefined, pool: Map<string, Card>, setState: (s: GameState) => void): boolean {
  const why = passiveReduceBlockedByAttackerImmunity(st, holderIdx, abilityName, attackerInst, pool);
  if (!why) return false;
  setState(addLog(st, `「${abilityName}」的減傷對 ${pool.get(attackerInst!.cardId)?.name ?? '攻擊方'} 無效（${why}）`, holderIdx));
  return true;
}
// <<< v6519-attacker-immune-reduce
export function applyDefenderReductionsBlockA(
  workingState: GameState,
  state: GameState,
  defender: PlayerState,
  attacker: PlayerState,
  defenderCard: Card,
  attackerCard: Card,
  baseDamage: number,
  skipDefEffects: boolean,
  toolsJammed: boolean,
  dIdx: 0 | 1,
  aIdx: 0 | 1,
  formula: FormulaTerm[],
  pool: Map<string, Card>,
): { workingState: GameState; baseDamage: number; defenseReduceToolToDiscard: CardInstance | null } {
    // defender 是【鋼】 + 防守方有 metalShieldThisTurn → 傷害 -30
    if (baseDamage > 0
        && defender.metalShieldThisTurn
        && fieldPokemonHasType(state, dIdx, defender.active, pool, 'Metal')) {   // ⭐v6.702
      const mShieldCnt = defender.metalShieldThisTurn ?? 0; // v5.766：每張鐵之防禦強化 -30 累加
      const mShieldAmt = 30 * mShieldCnt;
      const reduced = Math.max(0, baseDamage - mShieldAmt);
      workingState = addLog(workingState,
        `${defenderCard.name} 因鐵之防禦強化效果，受到的傷害 -${mShieldAmt}（${baseDamage} → ${reduced}）`, dIdx);
      formula.push({ sign: '-', value: baseDamage - reduced, label: '鐵之防禦' });
      baseDamage = reduced;
    }

    // v5.641 阿蜜的目光：防守方有 flatDamageReduceThisTurn → 該玩家「所有」寶可夢(含新上場)受招式傷害 -N(無屬性限制)
    if (baseDamage > 0 && defender.flatDamageReduceThisTurn && defender.flatDamageReduceThisTurn > 0) {
      const amt = defender.flatDamageReduceThisTurn;
      const reduced = Math.max(0, baseDamage - amt);
      workingState = addLog(workingState,
        `${defenderCard.name} 因阿蜜的目光效果，受到的傷害 -${amt}（${baseDamage} → ${reduced}）`, dIdx);
      formula.push({ sign: '-', value: baseDamage - reduced, label: '阿蜜的目光' });
      baseDamage = reduced;
    }

    // v2.190 陳舊的顎之化石（戰鬥場）— 對手戰鬥寶可夢使用招式的傷害「-30」
    // defender.active 是 fossilOnField + cardId 對應 陳舊的顎之化石 → 傷害 -30
    // ⭐⭐⭐ v6.207 站長裁定：原本按卡名手刻、**沒有接特性消除閘** —— 化石在場上是
    //   【基礎】【無】（rulesText），火箭隊的監視塔（消【無】）應該消得掉「威嚇之顎」，
    //   招式版暗夜羽擊 / passive 振翼髮（location='active'）亦然；傳說的熔岩洞（消進化）、
    //   鐵荊棘ex｜初始化（消規則寶可夢）、海兔獸｜黏著束縛（消備戰2階）打不到。
    //   沿用中央 isAbilityHolderEffective（與隔壁 盾之守護 shieldFossilGuardReduce 同一份閘）。
    if (baseDamage > 0
        && defender.active!.fossilOnField
        && defenderCard.name === '陳舊的顎之化石'
        && defenderCard.abilities?.some(a => a.name === '威嚇之顎')
        // ⭐ v6.208：位置限制（卡面「只要這隻寶可夢在戰鬥場上」）走中央宣告 —— 與 火炎獅｜威嚇之牙
        //   共用同一份 `ACTIVE_ONLY_PASSIVE_REDUCE_ABILITIES`（兩張卡面逐字相同，禁各寫一份）。
        //   本段的防守方必為戰鬥位，故此處恆真；真正被它擋下的是 effects.ts 的備戰管線。
        && passiveReduceAppliesAtLocation('威嚇之顎', 'active')
        && isAbilityHolderEffective(workingState, defender.active, defenderCard, dIdx, '威嚇之顎', 'active', pool)
        // ⭐v6.519（v6519-attacker-immune-reduce）：減傷對象是「對手的戰鬥寶可夢」⇒ 攻擊方有化隱／光之翼時不生效
        && !attackerImmunePassiveReduceLog(workingState, dIdx, '威嚇之顎', attacker.active, pool, (s) => { workingState = s; })) {
      const reduced = Math.max(0, baseDamage - 30);
      workingState = addLog(workingState,
        `陳舊的顎之化石：受到的傷害 -30（${baseDamage} → ${reduced}）`, dIdx);
      formula.push({ sign: '-', value: baseDamage - reduced, label: '陳舊顎化石' });
      baseDamage = reduced;
    }

    // 跨回合「這隻本回合受招式傷害 +N」旗標（例：超音波幼蟲｜刺耳聲）
    // 由對手上個回合 ATTACK_POST 設於 takeExtraDamageNextTurn → 本回合開始前 promote 為 ThisTurn。
    // 不消耗旗標，本回合結束時在 END_TURN 統一清除。
    // 位置：weakness 後（語意上是 defender-side 的「本回合受傷 +N」debuff，不是 attacker's bonus）。
    // ⭐v6.519（官方 Q&A，深淵之瞳）：雷電獸｜音波刀鋒「不計算對手的戰鬥寶可夢身上的附加效果」
    //   ⇒ 撲身頭擊的「受傷 +100」也是附加在牠身上的效果，不算（110 不是 210）。skipDefEffects 時整段跳過（v6519-sonic-skip-extra）。
    if (!skipDefEffects && baseDamage > 0 && defender.active!.takeExtraDamageThisTurn) {
      const extra = defender.active!.takeExtraDamageThisTurn;
      baseDamage += extra;
      workingState = addLog(workingState, `${defenderCard.name} 受到 +${extra} 傷害（上回合招式遺留效果）`, dIdx);
      formula.push({ sign: '+', value: extra, label: '上回合遺留' });
    }

    // 被動特性：受傷減 N（Passive damage reduction）— skipDefEffects 跳過
    // v2.266：火箭隊的監視塔對 Colorless 防守方的 PASSIVE_DAMAGE_REDUCE 也要擋
    //   （e.g. 毛毛角羊｜柔軟羊毛 Colorless -30）。
    if (!skipDefEffects && baseDamage > 0 && defenderCard.abilities
        && !isColorlessAbilityBlocked(state, defenderCard, pool)) {
      for (const ab of defenderCard.abilities) {
        if (!isAbilityHolderEffective(state, defender.active, defenderCard, dIdx, ab.name, 'active', pool)) continue; // v5.471 初始化/暗夜羽擊/監視塔等消除 holder 特性
        // ⭐ v6.208：與 effects.ts 備戰管線共用同一份位置宣告（本段防守方必為戰鬥位 ⇒ 恆真，
        //   寫出來是為了「位置規則只有一份」，日後有人把這段拿去給備戰用時不會漏）。
        if (!passiveReduceAppliesAtLocation(ab.name, 'active')) continue;
        // ⭐v6.519（官方 Q&A，深淵之瞳：化隱的詛咒娃娃打火炎獅不會 -30）：減傷對象是攻擊方的那一類，
        //   攻擊方不受對手特性效果影響時不生效（v6519-attacker-immune-reduce）。
        // ⭐v6.527（Fable 審查 P2-1）：只替「本迴圈真的會減傷」的特性問攻擊方免疫並寫 log；
        //   垃圾洩氣（field-wide，下方另一段）、威嚇之顎（上方化石手刻段）各自在自己那段問，
        //   不在這裡多寫一行（否則沒附道具也寫「無效」、有道具寫兩次）。
        // ⭐v6.702（審查追查發現）：v6.527 這一行漏了 PASSIVE_DAMAGE_REDUCE_BY_ATTACKER ⇒ 戰鬥場的白海獅｜厚脂肪
        //   從 v6.527 起完全不減傷（備戰管線 effects.ts 沒有這個 continue，所以備戰正常）。
        if (!PASSIVE_DAMAGE_REDUCE.has(ab.name) && !PASSIVE_DAMAGE_REDUCE_COND.has(ab.name)
            && !PASSIVE_DAMAGE_REDUCE_BY_ATTACKER.has(ab.name)) continue;
        if (attackerImmunePassiveReduceLog(workingState, dIdx, ab.name, attacker.active, pool, (s) => { workingState = s; })) continue;
        const reduce = PASSIVE_DAMAGE_REDUCE.get(ab.name);
        if (reduce) {
          const before = baseDamage;
          baseDamage = Math.max(0, baseDamage - reduce);
          if (before > baseDamage) formula.push({ sign: '-', value: before - baseDamage, label: ab.name });
        }
        // v2.992 條件式減免（雷吉洛克 岩石盔甲 等）
        const condFn = PASSIVE_DAMAGE_REDUCE_COND.get(ab.name);
        if (condFn && defender.active) {
          const reduceN = condFn(defender.active, defenderCard);
          if (reduceN > 0) {
            const before = baseDamage;
            baseDamage = Math.max(0, baseDamage - reduceN);
            if (before > baseDamage) formula.push({ sign: '-', value: before - baseDamage, label: ab.name });
          }
        }
        // v5.294 依攻擊者屬性條件減傷 (白海獅 厚脂肪 等)
        const atkFn = PASSIVE_DAMAGE_REDUCE_BY_ATTACKER.get(ab.name);
        if (atkFn && defender.active) {
          const reduceN = atkFn(defender.active, defenderCard, attackerCard,
            getAttackerEffectiveTypes(state, aIdx, attacker.active, attackerCard, pool));   // ⭐v6.702 攻擊方場上有效屬性
          if (reduceN > 0) {
            const before = baseDamage;
            baseDamage = Math.max(0, baseDamage - reduceN);
            if (before > baseDamage) formula.push({ sign: '-', value: before - baseDamage, label: ab.name });
          }
        }
      }
    }

    // v2.999 Group 3 Wave 1 ：團體 -N 受傷減免（大吾的小碎鑽 / 青銅鐘 / 齒輪怪）
    //   skipDefEffects 跳過；baseDamage>0 才算。
    //   ⚠ v6.209 更正：原註解寫「大吾的小碎鑽是【闘】」是**錯的**（那是另一張卡「小碎鑽」，
    //     Fighting/J 標）；大吾的小碎鑽（SVOD 12583）是【超】Psychic。結論（都非【無】→
    //     監視塔對其無效）碰巧不變，但理由寫錯過。
    //   ⚠ v6.209 起這三支 helper **各自在內部**過中央閘 isAbilityHolderEffective
    //     （監視塔／熔岩洞／初始化／暗夜羽擊／黏著束縛 全含），呼叫端不需要、也不應該再自己判。
    if (!skipDefEffects && baseDamage > 0) {
      // 大吾的小碎鑽｜岩石宮殿 — 備戰區時，自方「大吾的」寶可夢受招式傷害 -30
      //   （卡面明文多隻不重複。特性消除閘在 steelixPalaceReduce 內部，見該函式上方定論註解。）
      const palaceReduce = steelixPalaceReduce(workingState, dIdx, defenderCard, pool);
      if (palaceReduce > 0) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - palaceReduce);
        workingState = addLog(workingState,
          `「岩石宮殿」：${defenderCard.name} 受傷害 -${palaceReduce}（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '岩石宮殿' });
      }
      // 青銅鐘｜守護之鐘 — 自方寶可夢受傷害 -10
      const bronzongReduce = bronzongShelterReduce(workingState, dIdx, pool);
      if (bronzongReduce > 0) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - bronzongReduce);
        workingState = addLog(workingState,
          `「守護之鐘」：${defenderCard.name} 受傷害 -${bronzongReduce}（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '守護之鐘' });
      }
      // ⭐ v6.206 陳舊的盾甲化石｜盾之守護 — 自己**戰鬥場**有這張化石時，自方所有寶可夢受傷害 -10
      //   卡面：「只要這隻寶可夢在戰鬥場上，自己的所有寶可夢受到對手的寶可夢招式的傷害「-10」點。」
      //   （條件是「在戰鬥場上」，與守護之鐘的「在場上」不同 ⇒ helper 內只認 active。）
      const shieldFossilReduce = shieldFossilGuardReduce(workingState, dIdx, pool);
      if (shieldFossilReduce > 0) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - shieldFossilReduce);
        workingState = addLog(workingState,
          `「盾之守護」：${defenderCard.name} 受傷害 -${shieldFossilReduce}（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '盾之守護' });
      }
      // 齒輪怪｜齒輪塗層 — 自方附【鋼】能量寶可夢受傷害 -20
      const gearReduce = gearCoatingReduce(workingState, dIdx, defender.active, pool);
      if (gearReduce > 0) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - gearReduce);
        workingState = addLog(workingState,
          `「齒輪塗層」：${defenderCard.name} 受傷害 -${gearReduce}（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '齒輪塗層' });
      }
      // v3.77 全金屬實驗室（Stadium）— 雙方【鋼】寶可夢，受到對手寶可夢招式的傷害 -30
      //   卡面：「雙方的【鋼】寶可夢，受到對手的寶可夢招式的傷害「-30」點。」
      //   條件：場上 stadium === '全金屬實驗室' + defender 的 pokemonType === 'Metal'
      const stadiumNameMetal = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
      if (stadiumNameMetal === '全金屬實驗室' && fieldPokemonHasType(state, dIdx, defender.active, pool, 'Metal')) {   // ⭐v6.702
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - 30);
        workingState = addLog(workingState,
          `「全金屬實驗室」：${defenderCard.name}（鋼）受傷害 -30（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '全金屬實驗室' });
      }
      // v3.77 石之洞窟（Stadium）— 雙方「大吾的」寶可夢，受到對手寶可夢招式的傷害 -30
      //   卡面：「雙方的所有『大吾的寶可夢』受到對手的寶可夢招式的傷害「-30」點。」
      const stadiumNameSteven = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
      if (stadiumNameSteven === '石之洞窟' && defenderCard.name.startsWith('大吾的')) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - 30);
        workingState = addLog(workingState,
          `「石之洞窟」：${defenderCard.name}（大吾的）受傷害 -30（${before} → ${baseDamage}）`, dIdx);
        formula.push({ sign: '-', value: before - baseDamage, label: '石之洞窟' });
      }
    }


    // v5.614 爆炸頭水牛｜捲牆 — 收斂到共用 curlWallReduce（依卡名計數≥2，與 effects 備戰版同源；
    //   修「含 SV8 無捲牆版時計數不足、戰鬥位漏減傷」。監視塔消除已內含於 helper）。
    if (!skipDefEffects && baseDamage > 0) {
      const _cw = curlWallReduce(workingState, dIdx, defenderCard, pool, defender.active);
      if (_cw > 0) {
        const before = baseDamage;
        baseDamage = Math.max(0, baseDamage - _cw);
        if (before > baseDamage) {
          formula.push({ sign: '-', value: before - baseDamage, label: '爆炸頭水牛 捲牆' });
        }
      }
    }

    // v2.217 灰塵山（J）｜垃圾洩氣 — 場上有灰塵山 + 攻擊者戰鬥場附有 PokemonTool → -20
    // 卡面：「只要這隻寶可夢在場上，對手身上附有「寶可夢道具」卡的戰鬥寶可夢使用的招式的傷害「-20」點。」
    // 多隻不疊加（卡面通常如此；保險用 has 而非 count）
    if (!skipDefEffects && baseDamage > 0) {
      const defAll: CardInstance[] = [
        ...(defender.active ? [defender.active] : []),
        ...defender.bench,
      ];
      // ⭐ v6.196：灰塵山 Stage1 進化 ⇒ 熔岩洞應消除垃圾洩氣（原本無 gate）。
      const hasGarbageMountain = defAll.some(c =>
        pool.get(c.cardId)?.name === '灰塵山' && hasEffectiveAbilityByInst(state, dIdx, c, pool, '垃圾洩氣'));
      if (hasGarbageMountain && attacker.active && getAllAttachedTools(attacker.active).length > 0) {
        // v3.20 多重轉接：只要附了任一張寶可夢道具就觸發
        const allTools = getAllAttachedTools(attacker.active);
        const toolCard = pool.get(allTools[0].cardId);
        // ⭐v6.527：攻擊方不受對手特性效果影響（化隱／光之翼）⇒ 垃圾洩氣不減、寫一行 log（中央述詞；站長裁定）
        if (toolCard?.subtype === 'PokemonTool'
            && !attackerImmunePassiveReduceLog(workingState, dIdx as 0 | 1, '垃圾洩氣', attacker.active, pool, (s) => { workingState = s; })) {
          const before = baseDamage;
          baseDamage = Math.max(0, baseDamage - 20);
          workingState = addLog(workingState,
            `垃圾洩氣：${attackerCard.name} 附有寶可夢道具 → 招式傷害 -20`, dIdx);
          formula.push({ sign: '-', value: before - baseDamage, label: '垃圾洩氣' });
        }
      }
    }

    // v2.355 冰雪巨龍｜凍原堡壘 — 防守方場上有冰雪巨龍(凍原堡壘)且防守 active 附有【水】能量 → -50
    // 卡面：「只要這隻寶可夢在場上，對手的招式對自己的戰鬥寶可夢造成的傷害，
    //        若戰鬥寶可夢身上附有【水】能量，則傷害「-50」點。」
    // gate：skipDefEffects 跳過、baseDamage>0 才算
    if (!skipDefEffects && baseDamage > 0) {
      const defAll2: CardInstance[] = [
        ...(defender.active ? [defender.active] : []),
        ...defender.bench,
      ];
      // ⭐ v6.196：冰雪巨龍 Stage2 進化 ⇒ 熔岩洞應消除凍原堡壘（原本無 gate）。
      const hasFrozenFortress = defAll2.some(c =>
        pool.get(c.cardId)?.name === '冰雪巨龍' && hasEffectiveAbilityByInst(state, dIdx, c, pool, '凍原堡壘'));
      if (hasFrozenFortress && defender.active) {
        // ⭐v6.398 收斂（Rule 38）：原本 inline 一份「附有【水】能量卡」判準（漏新衝天 on Stage2、
        //   漏稜鏡 on 基礎），且 effects.ts 的備戰路徑另有一份 ⇒ 兩份都改走中央 energyProvidesType。
        const hasWater = defender.active.energyAttached.some(e => energyProvidesType(defender.active!, e, 'Water', pool));
        if (hasWater) {
          baseDamage = Math.max(0, baseDamage - 50);
          workingState = addLog(workingState,
            `凍原堡壘：${pool.get(defender.active.cardId)?.name ?? '?'} 附有【水】能量 → 招式傷害 -50`, dIdx);
          formula.push({ sign: '-', value: 50, label: '凍原堡壘' });
        }
      }
    }

    // v2.217 電龍（J）｜同步脈衝 — 自己手牌與對手手牌張數相同 → 招式傷害 +80
    // 卡面：「若自己的手牌與對手的手牌張數相同，則這隻寶可夢使用的招式，對對手的戰鬥寶可夢造成的傷害「+80」點。」
    // gate：only triggers when attacker is 電龍 自己（attacker.active.cardName === 電龍）
    // ⭐ v6.202：原本只比對特性名。電龍 stage='Stage2' ⇒【傳說的熔岩洞】
    //   「雙方場上所有進化寶可夢的特性全部消除」打得到它（攻擊者必在戰鬥場 ⇒ 暗夜羽擊亦然）。
    if (baseDamage > 0 && attackerCard.name === '電龍'
        && hasEffectiveAbilityByInst(workingState, aIdx, attacker.active, pool, '同步脈衝')) {
      const myHand = attacker.hand.length;
      const oppHand = defender.hand.length;
      if (myHand === oppHand) {
        baseDamage += 80;
        workingState = addLog(workingState,
          `同步脈衝：雙方手牌均 ${myHand} 張 → ${attackerCard.name} 招式傷害 +80`, aIdx);
        formula.push({ sign: '+', value: 80, label: '同步脈衝' });
      }
    }

    // 道具：特定屬性防禦（福祿果 / 巧可果 / 千香果 / 刺耳果 / 霹霹果 / 莓榴果 / 渾厚鱗片）
    // 只要觸發就 -N，部分卡會丟棄；不受是否已被其他機制削到 0 影響（規則上 tool 仍消耗）
    // skipDefEffects 跳過，但不觸發道具也不丟棄。阻礙之塔時整個道具效果失效。
    // v2.176：新增 holderTypes filter（渾厚鱗片需 holder 為【龍】）
    //          + TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY（神聖護符）
    let defenseReduceToolToDiscard: CardInstance | null = null;
    if (!toolsJammed && !skipDefEffects) {
      const defenderCardForTool = pool.get(defender.active!.cardId);
      // v3.20 多重轉接：iterate 所有道具（toolAttached + extraTools）
      for (const t of getAllAttachedTools(defender.active)) {
        const defTool = pool.get(t.cardId);
        if (!defTool) continue;
        const defense = TOOL_DEFENSE_REDUCE_BY_TYPE.get(defTool.name);
        // >>> v6402-tool-defense-by-type-engine
        // ⭐v6.402：觸發判準（攻擊方屬性 ＋ holder 屬性）收斂到中央 toolDefenseByTypeApplies，
        //   與 effects.ts 備戰／狙擊管線共用**同一份**（v6.207 時是兩份逐字重複 ⇒ Rule 38）。
        // <<< v6402-tool-defense-by-type-engine
        if (defense && baseDamage > 0
            && toolDefenseByTypeApplies(workingState, defense, aIdx, attacker.active, attackerCard,
                                        dIdx, defender.active, defenderCardForTool, pool)) {
          {
            // v5.899：補 addLog + formula.push,揭示屬性防禦道具(渾厚鱗片/福祿果等)的減傷,
            //   否則傷害公式漏此項 → 玩家看到「100(基礎)+30(猛攻手鐲)=80」誤以為數學錯(缺 -50)。
            //   比照下方 TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY(神聖護符 v5.252)。
            const _before = baseDamage;
            baseDamage = Math.max(0, baseDamage - defense.amount);
            const _actual = _before - baseDamage;
            if (_actual > 0) {
              workingState = addLog(workingState,
                `${defTool.name}：招式傷害 -${_actual}`, dIdx);
              formula.push({ sign: '-', value: _actual, label: defTool.name });
            }
            if (defense.discardOnTrigger) defenseReduceToolToDiscard = t;
          }
        }
        // v6.072：依攻擊方**卡片**的減傷（訂製背心）— 無「攻擊方須有特性」前置。
        //   ⚠ 與 effects.ts 狙擊/備戰管線是兩份獨立實作，兩邊都要接（v6.049 教訓）。
        const cardFn = TOOL_DEFENSE_REDUCE_BY_ATTACKER_CARD.get(defTool.name);
        if (cardFn && baseDamage > 0) {
          const reduce = cardFn(attackerCard, defenderCardForTool);
          if (reduce > 0) {
            const _b = baseDamage;
            baseDamage = Math.max(0, baseDamage - reduce);
            const _a = _b - baseDamage;
            if (_a > 0) {
              workingState = addLog(workingState, `${defTool.name}：招式傷害 -${_a}`, dIdx);
              formula.push({ sign: '-', value: _a, label: defTool.name });
            }
          }
        }
        const abilFn = TOOL_DEFENSE_REDUCE_BY_ATTACKER_ABILITY.get(defTool.name);
        // v6.049：卡面「受到對手的**擁有特性的**寶可夢招式的傷害-30」→ 特性被消除就不該減。
        //   gate 放在呼叫端而不是改 map 的 callback 簽名（那支 map 有兩個 caller，改簽名風險較高）。
        const _attackerHasAbility = hasAnyEffectiveAbility(
          workingState, attacker.active, attackerCard, aIdx, 'active', pool);
        if (abilFn && baseDamage > 0 && _attackerHasAbility) {
          const reduce = abilFn(attackerCard);
          if (reduce > 0) {
            baseDamage = Math.max(0, baseDamage - reduce);
            // v5.252：補 addLog + formula 揭示觸發 (例如神聖護符 -30)
            workingState = addLog(workingState,
              `${defTool.name}：${attackerCard.name}（擁有特性）招式傷害 -${reduce}`, dIdx);
            formula.push({ sign: '-', value: reduce, label: defTool.name });
          }
        }
      }
    }
  return { workingState, baseDamage, defenseReduceToolToDiscard };
}

// v5.736：normalize 提升到 applyAction 邊界(每個 action 必經、含 END_TURN 等遞迴 re-dispatch)。
//   v5.735 只掛在 sanityKOSweep,但主攻擊 KO 到 sanityKOSweep 之間有 early return(revive/雙KO/反彈
//   等特殊子路徑)可能繞過 → 仍可能殘留巢狀+扁平重複 iid。改在 applyAction 出口統一 normalize 一次,
//   保證任何路徑產生的非場上區重複 iid / 殘留 evolvedFromStack 在 action 回傳前都被清掉(changed
//   旗標無變動回原 state,不擾渲染/不增 log)。sanityKOSweep 內的呼叫保留為中途冗餘(無害)。
// v5.831：對手戰鬥寶可夢回備戰(撤退/招式自我互換等)→ 觸發類特性統一入口
//   （熔岩地域 灼傷新上場 / 漩渦言靈 混亂新上場 / 凹洞 對回去那隻放指示物）。
//   moverIdx = 執行「戰鬥→備戰」動作者（其 active 剛回備戰）；只在 moverIdx 自己的回合觸發
//   （卡面「在對手的回合」＝ 從特性持有者=1-moverIdx 視角是對手回合）。原僅 engine RETREAT 呼叫，
//   漏對手用招式自我互換（do-switch/self-swap-active-bench/sakaki-self-swap）→ 收斂到本 helper。
export function applyOppActiveReturnedToBenchTriggers(
  state: GameState, moverIdx: 0 | 1,
  retreatingPoke: CardInstance, newActive: CardInstance,
  pool: Map<string, Card>,
): GameState {
  // v5.852：guard 移除——本 helper 現只由 applyActionImpl 中央偵測呼叫，該處已保證 moverIdx=動作前回合方
  //   且其 active 剛回到自己備戰區；招式 self-swap 後回合已翻，不能再用 activePlayerIndex 判。
  const aIdx = moverIdx;
  let retreatState = state;
  const trig = getOppRetreatTriggers(retreatState, aIdx, retreatingPoke, newActive, pool);
  if (trig.burnNewActive || trig.confuseNewActive || trig.countersOnRetreater > 0) {
    const ownerIdx = (1 - aIdx) as 0 | 1;
    if (trig.burnNewActive) {
      retreatState = applyStatusToOppActive(retreatState, ownerIdx, 'burned', pool, { kind: 'ability-effect', label: '熔岩地域' });
    }
    if (trig.confuseNewActive) {
      retreatState = applyStatusToOppActive(retreatState, ownerIdx, 'confused', pool, { kind: 'ability-effect', label: '漩渦言靈' });
    }
    if (trig.countersOnRetreater > 0) {
      const _pitTgtCard = pool.get(retreatingPoke.cardId);
      const _pitGuard = canApplyEffectToTarget(retreatState, ownerIdx, retreatingPoke, _pitTgtCard, 'ability-effect', pool, { isBench: true });
      if (_pitGuard.blocked) {
        retreatState = addLog(retreatState, `凹洞：${_pitTgtCard?.name ?? '?'} ${_pitGuard.reason}（不放指示物）`, ownerIdx);
      } else {
        const upd = retreatState.players[aIdx];
        const benchUpd = upd.bench.map(b => b.iid === retreatingPoke.iid
          ? { ...b, damage: (b.damage ?? 0) + trig.countersOnRetreater * 10 } : b);  // v5.951 凹洞:N個指示物=N×10傷害(原漏×10只扣N滴)
        const newPlayers4: [PlayerState, PlayerState] = [...retreatState.players] as [PlayerState, PlayerState];
        newPlayers4[aIdx] = { ...upd, bench: benchUpd };
        retreatState = addLog({ ...retreatState, players: newPlayers4 },
          `凹洞：${_pitTgtCard?.name ?? '?'} 身上放置 ${trig.countersOnRetreater} 個傷害指示物`, ownerIdx);
      }
    }
  }
  return retreatState;
}

// v5.866 險惡廢墟中央偵測：任何動作後,本回合方新放到自己備戰的寶可夢(iid 不在動作前
//   自己場上=新放置,排除互換/進化保留 iid)統一觸發險惡廢墟(2 指示物)。收斂原散在 6 處
//   (PLAY_BASIC/PLAY_FOSSIL/各搜牌庫放備戰 resolver,多處漏呼叫)的 applyBenchPlaceSideEffects。
//   helper 內部已 no-op(非險惡廢墟在場)+ 判【基礎】(v6.250 中央述詞) + 濾惡屬性,故僅在該場地生效。
//
// ⚠⚠ 現況鎖（站長 v6.250 裁定，維持既有行為，翻案前必須先改守衛）：
//   卡面「雙方玩家每次在**自己的回合**將【基礎】寶可夢…放置於**備戰區**時」——
//   本站採用的解讀是「**自己的回合、自己的備戰區**」，所以只掃 before.activePlayerIndex
//   那一側；把【基礎】放到**對手**備戰區的 5 張卡（勾魂眼／莉莉艾的蝶結萌虻／禿鷹娜／
//   大舌頭／配樂之笛）**不觸發**險惡廢墟。
//   守衛：scripts/test-v6250-basic-on-field-central.mjs 的「現況鎖」三條（行為＋靜態＋枚舉）。
function applyRuggedRuinsBenchPlace(before: GameState, after: GameState, pool: Map<string, Card>): GameState {
  const idx = before.activePlayerIndex;
  if (idx !== 0 && idx !== 1) return after;
  const bp = before.players[idx];
  if (!bp) return after;
  const beforeField = new Set<string>([
    ...(bp.active ? [bp.active.iid] : []),
    ...bp.bench.map(c => c.iid),
  ]);
  const newIids = after.players[idx].bench.filter(c => !beforeField.has(c.iid)).map(c => c.iid);
  if (newIids.length === 0) return after;
  return applyBenchPlaceSideEffects(after, idx, newIids, pool);
}

/**
 * ⭐v6.175 同一個 pending 內，連續幾次「完全不合法的選擇」之後就放棄保護、退回舊行為。
 * ⚠ 這個上限是死結防線，不是調校參數：沒有它，任何持續送出不合法選擇的 client／AI
 *   都會把自己鎖在同一個 picker 上（自我重呼叫必須有上限）。
 */
const RESOLVE_REJECT_STREAK_MAX = 3;

/**
 * ⭐⭐⭐ v6.175 pending 蓋章（applyAction 單一出口，全站唯一發號處）。
 *
 * 規則只有一條：**pendingSelection 只要不是動作前那一個物件，就是一個新的 picker ⇒ 換新號。**
 * 引擎與效果層全是 immutable 更新，所以「內容有任何改變」必然產生新物件 ⇒ 換號；
 * 沒被動到就沿用同一個物件 ⇒ 號碼不變、client 手上的 token 仍然有效。
 * ⚠ 不可以改成「內容 hash」：同一段 picker 分批進行（分配傷害指示物）時內容會變、
 *   但那確實是**新的一批**，本來就該讓上一批的答案失效。
 * ⚠ 舊盤面（DB 裡沒有 token 的對局）第一次經過這裡會補蓋一次號，之後恆定。
 */
function stampPendingToken(before: GameState, after: GameState): GameState {
  const ps = after.pendingSelection;
  const q = after.pendingChainQueue;
  const needPs = !!ps && (ps !== before.pendingSelection || typeof ps.token !== 'number');
  const needQ = !!q && q.some(x => typeof x.token !== 'number');
  if (!needPs && !needQ) return after;
  // ⚠ Fable 5 審查：重試徽章等「整包還原成攻擊前快照」的路徑會讓 `_pendingSeq` 倒退 ⇒ 重號 ⇒
  //   排隊中的舊答案能對上一個**不同的** picker。發號機只能前進，取 max。
  let seq = Math.max(after._pendingSeq ?? 0, before._pendingSeq ?? 0);
  const out: GameState = { ...after };
  if (needPs && ps) { seq += 1; out.pendingSelection = { ...ps, token: seq }; }
  if (needQ && q) {
    out.pendingChainQueue = q.map(x => {
      if (typeof x.token === 'number') return x;
      seq += 1;
      return { ...x, token: seq };
    });
  }
  out._pendingSeq = seq;
  return out;
}

// >>> v6554-discard-announce
/**
 * ⭐⭐v6.554 站長規則（2026-10-12）：「丟棄牌到棄牌區時，都應該要顯示在對戰log（例如使用高級球）」。
 *   玩家回報探險家的嚮導丟了哪幾張沒寫；動態 audit（37 副預組兩兩對戰）另抓到丹瑜、青木的手法、濺射咆哮、完全體攪拌器、
 *   競技場被換掉、撤退費、招式費用丟能量、燃火能量回合結束丟棄……散在幾十個效果裡各自漏寫。
 *   ⇒ 收斂成**一個出口**：applyAction 每一次「整串動作結束」（沒有待選視窗）時，比對雙方棄牌區新增的卡，
 *     這一串動作的 log 裡沒有說到的，補一行「🗑 棄牌區：誰 的 A、B 放入棄牌區」。
 *   判準（全部在這一支，Rule 38）：
 *   ・整串比對：有選擇視窗時把起點（_discardWatch）記下來，解完才比 ⇒ 能量鏈「暫放棄牌區再附上」不會誤報。
 *   ・寶可夢離場（昏厥、被丟棄）時連同身上的能量／道具／進化來源一起進棄牌區 ⇒ 由昏厥／丟棄的 log 交代，不重複列。
 *   ・已經說到的不重複：log 裡有那一張的卡名連結（iid）⇒ 已說明；否則以卡名出現次數（含「×N」）逐張抵扣。只看公開訊息（message）。
 *   棄牌區本來就是公開資訊 ⇒ 不洩漏隱藏區。
 */
const _longerNamesCacheV6554 = new WeakMap<Map<string, Card>, Map<string, string[]>>();
/** 卡池裡「包含 name、但比它長」的卡名（卡名邊界判斷用；每個卡池物件快取一份）。⚠ 卡池加卡必須換新的 Map 物件（現行前端載入新卡包即建新 Map），原地加卡不會進快取。 */
function longerNamesV6554(name: string, pool: Map<string, Card>): string[] {
  let m = _longerNamesCacheV6554.get(pool);
  if (!m) { m = new Map(); _longerNamesCacheV6554.set(pool, m); }
  const hit = m.get(name);
  if (hit) return hit;
  const set = new Set<string>();
  for (const c of pool.values()) if (c.name && c.name !== name && c.name.includes(name)) set.add(c.name);
  const arr = [...set];
  m.set(name, arr);
  return arr;
}
function fieldHostMapV6554(st: GameState, idx: 0 | 1): Record<string, string> {
  const m: Record<string, string> = {};
  const p = st.players[idx];
  for (const mon of [p.active, ...p.bench]) {
    if (!mon) continue;
    m[mon.iid] = mon.iid;
    for (const e of mon.energyAttached ?? []) m[e.iid] = mon.iid;
    for (const t of getAllAttachedTools(mon)) m[t.iid] = mon.iid;
    for (const s of mon.evolvedFromStack ?? []) m[s.iid] = mon.iid;
  }
  return m;
}
function discardBaseIids(st: GameState): NonNullable<GameState['_discardWatch']> {
  return { p1: st.players[0].discard.map(c => c.iid), p2: st.players[1].discard.map(c => c.iid), logLen: st.log.length,
    h1: fieldHostMapV6554(st, 0), h2: fieldHostMapV6554(st, 1) };
}
export function announceDiscardsV6554(before: GameState, after: GameState, pool: Map<string, Card>, playedIid?: string): GameState {
  if (after === before) return after;
  if (after.pendingSelection) {
    // 整串還沒結束 ⇒ 只記起點（第一次；起點＝這一串第一個動作「之前」的盤面，開視窗那一步就丟的牌也算得到）
    const w = after._discardWatch ?? before._discardWatch ?? discardBaseIids(before);
    // 這一串裡打出的訓練家本身（打出那一步就開了視窗）也要記下來排除
    const px = playedIid && !(w.px ?? []).includes(playedIid) ? [...(w.px ?? []), playedIid] : w.px;
    return after._discardWatch === w && px === w.px ? after : { ...after, _discardWatch: px ? { ...w, px } : w };
  }
  // 快速路徑（審查 P3）：沒有進行中的一串、雙方棄牌區陣列與動作前同一個物件 ⇒ 沒有新增
  if (!after._discardWatch && !before._discardWatch
      && after.players[0].discard === before.players[0].discard && after.players[1].discard === before.players[1].discard) return after;
  const base = after._discardWatch ?? before._discardWatch ?? discardBaseIids(before);
  let out: GameState = after;
  if (out._discardWatch) { out = { ...out }; delete out._discardWatch; }
  const chainLines = out.log.slice(base.logLen).map(l => (typeof l === 'string' ? l : (l.message ?? '')));
  const chainLog = chainLines.join('\n');
  // ⭐（審查 P2-1）卡名抵扣只看「講棄牌」的那幾行（含「丟」或「棄」）——翻開／揭示那一行出現卡名不算說明了丟棄。
  //   卡名後面緊接英數（例：「皮卡丘」對「皮卡丘ex」）不算同一張。
  //   （複審 P3-2）「從棄牌區…取回」這種取回的行不算（除非同一行也有「丟」）。
  const discardText = chainLines.filter(m => /[丟棄]/.test(m) && !m.startsWith('🗑') && (/丟/.test(m) || !/從[^。，、]{0,8}棄牌區/.test(m))).join('\n');
  //   （複審 P3-2）卡名邊界：該位置其實是另一張「更長的卡名」（雷丘 vs 阿羅拉雷丘、皮卡丘 vs 皮卡丘ex）⇒ 不算
  const isNameAt = (txt: string, i: number, name: string) => {
    if (/[A-Za-z0-9]/.test(txt.charAt(i + name.length))) return false;
    for (const L of longerNamesV6554(name, pool)) {
      const k = L.indexOf(name);
      if (i - k >= 0 && txt.startsWith(L, i - k)) return false;
    }
    return true;
  };
  const hostOfIdx = (idx: 0 | 1) => new Map<string, string>(Object.entries({ ...(idx === 0 ? base.h1 : base.h2), ...fieldHostMapV6554(before, idx) }));
  for (const idx of [0, 1] as const) {
    const baseSet = new Set(idx === 0 ? base.p1 : base.p2);
    const played = new Set([...(base.px ?? []), ...(playedIid ? [playedIid] : [])]);
    const added = out.players[idx].discard.filter(c => !baseSet.has(c.iid) && !played.has(c.iid));   // 這一串打出的訓練家本身由「使用了」那一行交代
    if (added.length === 0) continue;
    const addedSet = new Set(added.map(c => c.iid));
    const host = hostOfIdx(idx);
    // 卡名出現次數（「卡名×N」算 N 次）；雙方各自一份
    const nameBudget = new Map<string, number>();
    const budgetOf = (name: string): number => {
      if (nameBudget.has(name)) return nameBudget.get(name)!;
      let n = 0, i = discardText.indexOf(name);
      while (i >= 0) {
        if (isNameAt(discardText, i, name)) {
          const m = /^\s*[×xX]\s*(\d+)/.exec(discardText.slice(i + name.length, i + name.length + 6));
          n += m ? Math.max(1, Number(m[1])) : 1;
        }
        i = discardText.indexOf(name, i + name.length);
      }
      nameBudget.set(name, n);
      return n;
    };
    const unannounced: CardInstance[] = [];
    for (const c of added) {
      const h = host.get(c.iid);
      if (h && h !== c.iid && addedSet.has(h)) continue;   // 隨寶可夢一起離場（昏厥／整隻丟棄）
      if (h === c.iid) continue;                            // 寶可夢本體離場：昏厥／丟棄的 log 交代
      const name = pool.get(c.cardId)?.name ?? '?';
      if (chainLog.includes(`\uE100${c.iid}\uE101`)) {   // 已用卡名連結說到這一張（同名次數也扣掉一次，免得吞掉另一張）
        const b0 = budgetOf(name); if (b0 > 0) nameBudget.set(name, b0 - 1);
        continue;
      }
      const b = budgetOf(name);
      if (b > 0) { nameBudget.set(name, b - 1); continue; }
      unannounced.push(c);
    }
    if (unannounced.length === 0) continue;
    const links = unannounced.map(c => cardLink(c.iid, pool.get(c.cardId)?.name ?? '?')).join('、');
    out = addLog(out, `🗑 棄牌區：${out.players[idx].name} 的 ${links} 放入棄牌區`, idx);
  }
  return out;
}
// <<< v6554-discard-announce

export function applyAction(
  state: GameState,
  action: GameAction,
  pool: Map<string, Card>
): GameState {
  // >>> v6595-attack-gate-lock
  // ⭐v6.595 已通過出招前的擲幣、正在等玩家選擇 ⇒ 宣告了就要出招：只接受同一招的 ATTACK（其他動作原樣不動）
  if (!attackGateAllows(state, action)) return state;
  // <<< v6595-attack-gate-lock
  let raw = applyActionImpl(state, action, pool);
  // >>> v6672-blind-ko-transient
  // ⭐v6.672 障眼法的 per-action 記號（_blindKoNoPrize）：只活在這一個動作裡。
  //   ⚠ 必須在**最外層**清：applyActionImpl 尾段還有 drain／sanityKOSweep 等 KO 出口（複審 P2-1）。
  //   進來時的殘留由 applyActionImpl 開頭清（見同名哨兵）。
  if (raw._blindKoNoPrize !== undefined) { const _c1 = { ...raw }; delete _c1._blindKoNoPrize; raw = _c1; }
  // ⭐v6.771 這一輪昏厥處理完（沒有選擇視窗）才清掉「已拿獎賞張數」
  if (raw._blindKoTaken !== undefined && !raw.pendingSelection && !raw._blindKoPrizes) { const _c1 = { ...raw }; delete _c1._blindKoTaken; raw = _c1; }
  // <<< v6672-blind-ko-transient
  // ⭐⭐⭐ v6.181 單一「拒絕出口」——「動作被拒絕」與「動作做了一半」從此不可能混淆。
  //   效果層只要回 `rejectAbilityUse(st, 原因, idx)`，這裡就**原樣回傳動作前的 state**，
  //   只補那一行原因 log ⇒ 拒絕 = 完全 no-op（不消耗「本回合已使用特性」、不留旗標/代價）。
  //   玩家回報：戰槌龍ex 在備戰按了特性 → 跳「必須在戰鬥場」，但特性權已被吃掉，整回合不能再用。
  const rejMsg = raw._abilityUseRejected;
  if (typeof rejMsg === 'string') {
    const rejIdx = (raw._abilityUseRejectedIdx ?? state.activePlayerIndex) as 0 | 1 | null;
    if (!state.pendingSelection) {
      return addLog(state, rejMsg, rejIdx);
    }
    // ⚠ 這個 action 是在「解析既有 pending」——整包回捲會把 pending 一起還原，
    //   玩家會被鎖在同一個永遠答不完的 picker 裡。這種情況只清旗標，不回捲
    //   （原因 log 由 rejectAbilityUse 當場就寫進去了，這裡不重複補）。
    const cleaned: GameState = { ...raw };
    delete cleaned._abilityUseRejected;
    delete cleaned._abilityUseRejectedIdx;
    raw = cleaned;
  }
  // ⭐v6.554 v6554-discard-announce：整串動作結束時補寫沒有說明的棄牌。整包回捲的拒絕在上面原樣回傳、不經這裡；
  //   「回答視窗被拒但不回捲」的那一條也經過這裡 ⇒ 視窗已關時 watch 一定被清掉（審查 P3）。
  raw = announceDiscardsV6554(state, raw, pool, action.type === 'PLAY_TRAINER' ? (action as { iid?: string }).iid : undefined);
  // ⭐v6.530 引夢貘人｜白日夢：效果處理完（沒有待選視窗）才結束那位玩家的回合；欄位一律在出口刪掉（不寫進資料庫）。
  if (raw.daydreamEndTurnPending != null) {
    const who = raw.daydreamEndTurnPending;
    const c: GameState = { ...raw };
    delete c.daydreamEndTurnPending;
    raw = c;
    // ⚠ 附能者的戰鬥寶可夢被當場放到昏厥（例：侵蝕詛咒）、還要補位 ⇒ END_TURN 會被引擎退回；比照選擇視窗暫留，
    //   等補位那個動作的出口再結束（Fable 複審 v6.530）。
    const _needPromote = raw.phase === 'playing' && !raw.players[who]?.active;
    if (!raw.pendingSelection && !_needPromote && raw.phase === 'playing' && raw.activePlayerIndex === who) {
      raw = applyAction(addLog(raw, '[白日夢] 對手的回合結束', who), { type: 'END_TURN' }, pool);
      return raw;
    } else if ((raw.pendingSelection || _needPromote) && raw.phase === 'playing' && raw.activePlayerIndex === who) {
      raw = { ...raw, daydreamEndTurnPending: who };   // 還有選擇視窗／要補位 ⇒ 等解完的那個動作再結束
    }
  }
  return stampPendingToken(state,
    applyRuggedRuinsBenchPlace(state, normalizeNonFieldStacks(raw), pool)); // v5.866 險惡廢墟中央 / v6.175 pending 蓋章
}
// >>> v6361-central-endgame
/**
 * ⭐⭐⭐ v6.361 站長裁定 D-10／D-11（逐字）：
 *   「應該先結算死亡宣告再判勝負，有可能雙方一起昏厥(剛好都是場上最後一隻寶可夢)，
 *     就判定為平手請另開一版處理」
 *
 * 官方規則（PTCG RULES/PTCG_RULES.md，逐字；行號為該檔行號）：
 *   L455「勝敗判定規則如下：1.拿完所有獎賞卡的玩家獲勝2.無法放置寶可夢至戰鬥場時，
 *        則沒有寶可夢的玩家敗北 ／ 3.在自己的回合的最開始無法從牌庫抽卡時，無法抽卡的玩家敗北」
 *   L622／L728／L894／L1668（四處一致）：
 *        「可以從備戰區放置寶可夢至戰鬥場上的玩家獲勝。若雙方皆可以放置，或雙方皆不可放置，則為平手。」
 *   L431「戰鬥場與備戰區都沒有寶可夢的情況下，沒有寶可夢的玩家視為敗北，對戰結束。」
 *   L1459-1460「雙方皆為1隻備戰寶可夢都沒有時，若使用了操陷蛛的招式「捲入陷阱」，
 *        對戰的勝敗將如何判定？ ／ A: 為平手。」
 *   L2403-2404「雙方的獎賞卡剩餘張數都為1張時…雙方玩家各自獲得1張獎賞卡…A: 為平手。」
 *
 * 判定順序＝官方 §14 的**編號順序**（獎賞在前、場上在後）：
 *   ① 只有一方取完所有獎賞卡 ⇒ 該方獲勝（＝ addPendingPrize 的既有行為，逐字不變）
 *   ② 雙方**同時**取完 ⇒ 依 L622 改由「能不能從備戰區放上戰鬥場」決勝；雙方皆可／皆不可 ⇒ 平手
 *   ③ 沒有人取完 ⇒ 沒有可上場寶可夢的玩家敗北；雙方皆無 ⇒ 平手（L1460）
 *
 * ⚠ `withPrizeRule` 只有在「本次 action 已經被判過終局、正在重判」時才為 true。
 *   一般 dispatch 末端只跑 ③（＝ v2.135 防禦層的判準）＋平手 —— 刻意**不**新增
 *   「獎賞剩 0 就終局」的新路徑，避免動到既有取獎流程與既有守衛的盤面假設。
 */
export type EndgameVerdictV6361 =
  | { over: false }
  | { over: true; winner: 0 | 1 | null; reason: string };

export function judgeEndgameV6361(state: GameState, withPrizeRule: boolean): EndgameVerdictV6361 {
  const ps = state.players;
  const noMon: [boolean, boolean] = [
    ps[0].active === null && ps[0].bench.length === 0,
    ps[1].active === null && ps[1].bench.length === 0,
  ];
  const byPlacement = (): EndgameVerdictV6361 => {
    if (noMon[0] && noMon[1]) return { over: true, winner: null, reason: '雙方皆沒有可上場的寶可夢' };
    if (noMon[0]) return { over: true, winner: 1, reason: `${ps[0].name} 沒有可上場的寶可夢` };
    if (noMon[1]) return { over: true, winner: 0, reason: `${ps[1].name} 沒有可上場的寶可夢` };
    return { over: false };
  };
  if (withPrizeRule) {
    const out: [boolean, boolean] = [ps[0].prizes.length <= 0, ps[1].prizes.length <= 0];
    if (out[0] && out[1]) {
      const v = byPlacement();
      if (v.over) return v;
      return { over: true, winner: null, reason: '雙方同時取得所有獎賞卡，且雙方皆可放置戰鬥寶可夢' };
    }
    // >>> v6420-prize-and-no-mon-draw
    // ⭐⭐⭐v6.420（站長裁定，逐字）：「單方取完6張獎賞、而同一瞬間該方自己也沒有寶可夢可上場，
    //   如果攻擊方因此沒有能上場的寶可夢，應該判定為雙方平手（一方拿完獎賞卡，但自己卻沒有寶可夢可以上場）」。
    //   ⇒ 取完獎賞的那一方（w）若自己 `noMon[w]`，則**雙方各自滿足一個勝利條件**
    //     （w 取完獎賞、對手依放置規則獲勝）⇒ 同時達成 ⇒ 平手。
    //   ⚠ 對手沒有寶可夢（`noMon[1 - w]`）的情形**不變**：兩個條件都指向 w 勝。
    //   ⚠ 這一段只在 `withPrizeRule`（重判）時走得到，與「雙方都取完」那一格互斥（上面已 return）。
    if (out[0] || out[1]) {
      const w: 0 | 1 = out[0] ? 0 : 1;
      // ⭐v6.771（站長 2026-12-27 判定第 1 題；進階手冊 I-E 勝負表）：對手也放不出寶可夢 ⇒ 拿完獎賞的一方勝；只有自己放不出才平手。
      if (noMon[w] && !noMon[1 - w]) {
        return { over: true, winner: null,
          reason: `${ps[w].name} 取得所有獎賞卡，但同時沒有可上場的寶可夢` };
      }
      return { over: true, winner: w, reason: `${ps[w].name} 取得所有獎賞卡` };
    }
    // <<< v6420-prize-and-no-mon-draw
  }
  return byPlacement();
}

/**
 * v6.361：把中央判定的結果寫進盤面。
 *   ・平手 ⇒ **刪掉** winner 這個 key（不是寫 undefined —— Firestore 會對 undefined 值丟例外）
 *     ＋ isDraw:true ＋ 一行平手 log。
 *   ・有勝方 ⇒ winner/winReason 照寫。`quiet` 代表「這次終局在別處已經寫過 log 了」
 *     （延後重判的情境）⇒ 不再補一行，避免重複。
 */
function applyEndgameVerdictV6361(
  state: GameState,
  v: { over: true; winner: 0 | 1 | null; reason: string },
  quiet: boolean,
): GameState {
  if (v.winner === null) {
    const dr: GameState = {
      ...state,
      phase: 'game-over',
      winReason: v.reason,
      isDraw: true,
      pendingSelection: undefined,
      log: [...state.log, { turn: state.turn, playerIndex: null as null,
        message: `⚖️ ${v.reason} ⇒ 本局平手！` }],
    };
    delete (dr as { winner?: 0 | 1 }).winner;
    return dr;
  }
  const w = v.winner;
  const out: GameState = {
    ...state, phase: 'game-over', winner: w, winReason: v.reason, pendingSelection: undefined,
  };
  delete (out as { isDraw?: boolean }).isDraw;
  if (quiet) return out;
  return { ...out, log: [...state.log, { turn: state.turn, playerIndex: null as null,
    message: `${state.players[(1 - w) as 0 | 1].name} 沒有可上場的寶可夢，${state.players[w].name} 獲勝！` }] };
}
// <<< v6361-central-endgame
// >>> v6422-endgame-finalize-helper
/**
 * ⭐⭐v6.422：終局收尾（只在「本次 action 才判出終局」時呼叫一次，見 applyActionImpl 末端）。
 *
 * ① **清掉終局盤面上殘留的選擇視窗**（pendingSelection／pendingChainQueue）。
 *    審查者全卡實測：108 個招式在「取完最後一張獎賞」後，postFn 仍開出一般 picker，
 *    盤面寫著 game-over 卻留著 pendingSelection —— applyActionImpl 開頭對 game-over 早退，
 *    那個視窗永遠解不掉，只是剛好被勝負結算畫面蓋住。v4.73／v6.361 各自在自己的分支清，
 *    這裡把「任何一條路徑判出的終局」一次收齊。
 *
 * ② **改寫本 action 內「提早寫下的勝利宣告」**。
 *    v6.361 起，終局可能被收回（liftEndgameForOnKoV6361）、效果結算完之後再由中央重判。
 *    收回之前 addPendingPrize／resolveKnockouts 已經寫了「A 取得所有獎賞卡，獲勝！」
 *    ⇒ 玩家在紀錄裡先看到「A 獲勝」，接著才看到「⚖️ … 平手」。
 *    ⇒ 只改寫**與最終結果不一致**的那幾行：句尾「獲勝！」換成「（勝負待效果結算完畢後判定）」，
 *      前半句（取得所有獎賞卡／沒有可上場的寶可夢）照留，事實陳述不變。
 *    ⚠ 只動**本 action 新增**的紀錄（index ≥ 前一個盤面的 log 長度）：之前的紀錄已經推上伺服器，
 *      oracle-client 的 delta PUT 只送追加的部分（logAppend），改寫舊行會讓兩端不一致。
 *    ⚠ 雙方同名時宣告的名字必然等於勝方名字 ⇒ 有勝方時自然不改寫（分不出是誰就不動），
 *      只有「最終平手」會改寫（平手時任何勝利宣告都不成立）。
 */
const V6422_PENDING_NOTE = '（勝負待效果結算完畢後判定）';
/**
 * 一行紀錄若是某位玩家的勝利宣告，回傳 [勝方座位, 去掉「獲勝」後綴的前半句]；否則 null。
 *   ⚠ 用**兩位玩家的實際名字**做後綴比對，不用 regex 猜名字 —— 玩家名稱可以含全形逗號
 *     （伺服器只做長度截斷），「，([^，]+) 獲勝！」會把名字切斷（審查者實測：「小明，大王」）。
 *   句型（全站 grep「獲勝！」逐一核對）：
 *     「{名} 取得所有獎賞卡，獲勝！」／「…，{名} 獲勝！」（沒有可上場的寶可夢、無法抽牌）
 */
function parseWinClaimV6422(msg: string, names: [string, string]): [0 | 1, string] | null {
  let best: [0 | 1, string] | null = null;
  let bestLen = -1;
  for (const w of [0, 1] as const) {
    // ⚠ 兩個名字都對得上時取**較長**的那個（例：「大王」與「小明，大王」—— 後者的宣告也以「，大王 獲勝！」結尾）
    if (names[w].length <= bestLen) continue;
    if (msg === `${names[w]} 取得所有獎賞卡，獲勝！`) { best = [w, `${names[w]} 取得所有獎賞卡`]; bestLen = names[w].length; continue; }
    const tail = `，${names[w]} 獲勝！`;
    if (msg.endsWith(tail) && msg.length > tail.length) { best = [w, msg.slice(0, -tail.length)]; bestLen = names[w].length; }
  }
  return best;
}
export function finalizeEndgameV6422(prev: GameState, next: GameState): GameState {
  let out: GameState = next;
  // ① 殘留的選擇視窗
  //   ⚠ 用 delete、不寫 undefined（v6.417 同一個理由：留著 key 的 undefined 會讓 buildRoomPatch
  //     走 set 而不是 del，一旦被 JSON.stringify 丟掉，伺服器端的舊值就永遠刪不掉）。
  //   ⚠ 值為 undefined 但 key 還在的也一併 delete（applyEndgameVerdictV6361／v4.73 兜底寫的是
  //     `pendingSelection: undefined`；審查者提醒：與 v6.417 同一顆地雷）。null 不動（Firestore 可存）。
  if (out.pendingSelection || (out.pendingChainQueue?.length ?? 0) > 0
      || ('pendingSelection' in out && out.pendingSelection === undefined)
      || ('pendingChainQueue' in out && out.pendingChainQueue === undefined)) {
    const c: GameState = { ...out };
    delete (c as { pendingSelection?: unknown }).pendingSelection;
    delete (c as { pendingChainQueue?: unknown }).pendingChainQueue;
    out = c;
  }
  // ② 與最終結果不一致的提早勝利宣告
  const base = prev.log?.length ?? 0;
  const log = out.log ?? [];
  if (log.length > base) {
    const draw = out.isDraw === true;
    const w = (out.winner === 0 || out.winner === 1) ? out.winner : null;
    const names: [string, string] = [String(out.players[0]?.name ?? ''), String(out.players[1]?.name ?? '')];
    // 雙方同名時宣告的是誰無從分辨 ⇒ 只在平手時改寫（平手時任何勝利宣告都不成立）
    const sameNames = names[0] === names[1];
    let changed = false;
    const nl = log.map((e, i) => {
      if (i < base || typeof e?.message !== 'string') return e;
      const c = parseWinClaimV6422(e.message, names);
      if (c === null) return e;
      const wrong = draw || (!sameNames && w !== null && c[0] !== w);
      if (!wrong) return e;
      changed = true;
      return { ...e, message: c[1] + V6422_PENDING_NOTE };
    });
    if (changed) out = { ...out, log: nl };
  }
  return out;
}
// <<< v6422-endgame-finalize-helper
function applyActionImpl(
  state: GameState,
  action: GameAction,
  pool: Map<string, Card>
): GameState {
  // >>> v6672-blind-ko-transient-in
  // ⭐v6.672 進來時清掉障眼法記號殘留（舊存檔／外部帶進來的不可影響這個動作）
  if (state._blindKoNoPrize !== undefined) { const _c0 = { ...state }; delete _c0._blindKoNoPrize; state = _c0; }
  // <<< v6672-blind-ko-transient-in
  if (state.phase === 'game-over') return state;

  let next: GameState;
  if (state.phase === 'setup') {
    next = handleSetup(state, action, pool);
  } else if (state.phase === 'playing') {
    next = handlePlaying(state, action, pool);
  } else {
    next = state;
  }

  // >>> v6637-checkup-resume-finalize
  // 選完順序／正面獎賞，雙方均可繼續時才換回合；補位入口也沿用同一套 END_TURN。
  if (next.endTurnCheckupResume && !next.pokemonCheckup && !next.pendingSelection
      && !hasAnyPendingPrize(next) && next.phase === 'playing'
      && next.players[0].active && next.players[1].active) {
    next = handlePlaying({ ...next, endTurnCheckupResume: undefined, endTurnContinueAfterKO: undefined }, { type: 'END_TURN' }, pool);
  }
  // <<< v6637-checkup-resume-finalize

  // v5.852 中央：偵測「當前回合玩家的戰鬥寶可夢自我換到自己備戰區(撤退/寶可夢交替/急進開關/招式互換
  //   /坂木/衝浪海灘 等所有路徑)」，統一觸發對手『戰鬥寶可夢回備戰』類(熔岩地域灼傷/漩渦言靈混亂/凹洞
  //   放指示物)。取代原散落 4 處 inline 呼叫→涵蓋所有 self-swap 站點、杜絕漏網與重複觸發。
  //   判據：active iid 換掉、且舊 active 現在在同一玩家備戰區(=回備戰,非被 KO 進棄牌)。
  //   用 state.activePlayerIndex(動作前回合方)——招式 self-swap 後回合已翻,不可用 next 的。
  {
    const _swAi = state.activePlayerIndex;
    if (_swAi === 0 || _swAi === 1) {
      const _swOld = state.players && state.players[_swAi] && state.players[_swAi].active;
      const _swNew = next.players && next.players[_swAi] && next.players[_swAi].active;
      if (_swOld && _swNew && _swOld.iid !== _swNew.iid
          && (next.players[_swAi].bench || []).some(b => b.iid === _swOld.iid)) {
        next = applyOppActiveReturnedToBenchTriggers(next, _swAi, _swOld, _swNew, pool);
      }
    }
  }

  // v4.43：偵測寶可夢 damage 減少 → 標記 healedThisTurn（用於活潑鮮花 / 活潑針等條件）
  next = markHealsByDamageDecrease(state, next, pool);
  // >>> v6369-checkup-damage-up-clear
  // ⭐v6.369：_v6369CheckupDmgUp 是 per-action 的暫存基準線，唯一消費點就是上面那一行
  //   ⇒ 消費完立刻 delete（比照 v5.947 的 _counterMoveSrcIids、v6.361 的三個暫存旗標）。
  //   ⚠ 留下去會被推上 Firestore／Mongo，並在下一個 action 誤把舊的中毒量當成基準。
  if (next._v6369CheckupDmgUp !== undefined || next._checkupHealsHandled !== undefined) {
    const _c369 = { ...next };
    delete _c369._v6369CheckupDmgUp;
    delete _c369._checkupHealsHandled;
    next = _c369;
  }
  // <<< v6369-checkup-damage-up-clear

  // v5.055：對手回合動作 panel — 比對 before/after 後 push 對應 ActionRecord
  next = recordTurnAction(state, next, action, pool);
  // v5.055：回合切換時把 currentTurnActions 搬到 turnActionsLog（歷史紀錄保留 5 回合）
  next = maybePushTurnLog(state, next);

  // v4.47 P2：花之帷幔 attack-time snapshot 跨 deferred picker 後的最終清理
  //   若 RESOLVE_SELECTION 完成且 pending 已消，但 snapshot 仍殘留（attack 結束邏輯沒進）→ wrapper 統一清
  if (next._attackTimeOppFlowerVeil !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeOppFlowerVeil;
    next = cleared;
  }
  if (next._attackTimeCalmGround !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeCalmGround;
    next = cleared;
  }
  // >>> v6357-field-wide-retal-snapshot-clear-wrapper
  // ⭐⭐v6.357：本快照的 clear **只有這一處**（applyAction wrapper），刻意**不**放進上方
  //   ATTACK 流程裡那一疊 snapshot clear —— 那一疊位在「非 KO 分支的 field-wide 反擊」
  //   （⭐v6352-field-wide-retal-nonko）**之前**，放那裡會在消費前就把快照刪掉（實測：
  //   急凍鳥｜冰雹 打弱丁魚ex＋備戰弱丁魚 仍然 0 點）。wrapper 是整個 dispatch 的真正結尾，
  //   在它之後不可能再有消費點；pendingSelection 還在時照樣保留給 resolver（比照花之帷幔）。
  if (next._attackTimeFieldWideRetal !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeFieldWideRetal;
    next = cleared;
  }
  // <<< v6357-field-wide-retal-snapshot-clear-wrapper
  // >>> v6368-life-restraint-snapshot-clear
  // ⭐v6.368：生命制約快照的 clear **只有這一處**（applyActionImpl 尾段，比照 v6.357）。
  //   ⚠ 一定要排在上面 markHealsByDamageDecrease **之後** —— 那是它唯一的消費點。
  //   pendingSelection 還在時保留給 resolver（比照花之帷幔／平穩境地）。
  if (next._attackTimeLifeRestraint !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeLifeRestraint;
    next = cleared;
  }
  // <<< v6368-life-restraint-snapshot-clear
  // v5.186：抵抗之幕 snapshot 同步清除（跨 deferred picker 後最終清理）
  if (next._attackTimeOppRocketVeil !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeOppRocketVeil;
    next = cleared;
  }
  // v5.237：球形盾牌 snapshot 同步清除（跨 deferred picker 後最終清理）
  if (next._attackTimeOppBugShield !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeOppBugShield;
    next = cleared;
  }
  // v5.325：太古防壁能量快照 同步清除（跨 deferred picker 後最終清理）
  if (next._attackTimeAttackerEnergyUnits !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeAttackerEnergyUnits;
    next = cleared;
  }
  // >>> v6414-attack-time-attack-name-clear
  // ⭐v6.414：本次攻擊的招式名快照 同步清除（與上面同一個時機）。
  if (next._attackTimeAttackName !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeAttackName;
    next = cleared;
  }
  // <<< v6414-attack-time-attack-name-clear
  // >>> v6689-double-attack-snapshot-clear
  if (next._attackTimeRepeatFirst !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeRepeatFirst;
    next = cleared;
  }
  // <<< v6689-double-attack-snapshot-clear

  // v5.335：集中偵測「自方戰鬥寶可夢於自己回合回到自己備戰區」→ 觸發 ON_RETREAT_TO_BENCH 類特性
  //   （海豚俠｜全能變身 / 鋼炮臂蝦｜返回重載）。原本只有 RETREAT handler inline 觸發；衝浪手 /
  //   寶可夢交替 / 急進開關 / 頂尖捕捉器 / 烏栗 等互換 supporter/item/招式 走 swap helper 沒觸發
  //   （玩家回報衝浪手退海豚俠時全能變身不觸發）。此處集中以 before/after 比對覆蓋所有 active→bench
  //   路徑（含未來新增）。gate：playing + 同一玩家回合（END_TURN 換手不算）+ 無 pending
  //   （RETREAT inline 或 swap-site promote prompt 已開 pending 時自動跳過，不重複、不搶 pending）。
  // >>> v6541-retreat-watch
  // ⭐v6.541：前後比對只看「同一個動作」⇒ 換位之後還開選擇視窗的卡（急進開關、希嘉娜的信賴：換位後選能量）
  //   在視窗解完的那一個動作，前後的戰鬥寶可夢都已經是新的，原本**永遠不詢問**全能變身／返回重載。
  //   改成：動作結束時還有視窗 ⇒ 記下這一連串動作**最早**的戰鬥寶可夢（_retreatWatch）；沒有視窗的出口用它當「之前」。
  //   換回合或遊戲結束就清掉。
  if (next._retreatWatch && (next.phase !== 'playing' || state.activePlayerIndex !== next.activePlayerIndex || next._retreatWatch.p !== next.activePlayerIndex)) {
    const _c = { ...next }; delete _c._retreatWatch; next = _c;
  }
  //   ⚠ 已經開出「回備戰特性要不要用」的詢問（撤退的 inline 詢問）就不記：否則玩家選「不使用」後會再被問一次。
  const _retreatAskOpen = (x: GameState) => x.pendingSelection?.effectKey === 'resolve-retreat-to-bench-ability-prompt'
    || (x.pendingChainQueue ?? []).some((q) => q?.effectKey === 'resolve-retreat-to-bench-ability-prompt');
  if (next.phase === 'playing' && next.pendingSelection && state.activePlayerIndex === next.activePlayerIndex && !next._retreatWatch
      && !_retreatAskOpen(next)) {
    const _pa = state.players[next.activePlayerIndex]?.active;
    if (_pa) next = { ...next, _retreatWatch: { p: next.activePlayerIndex, iid: _pa.iid } };
  }
  // ⭐v6.541：衝浪手「先使用全能變身」延後的抽牌——視窗都解完才補抽到手牌 5 張（L1844 由持有者選順序）
  if (next._surferDeferredDraw !== undefined && !next.pendingSelection && next.phase === 'playing') {
    const _di = next._surferDeferredDraw;
    const _c = { ...next }; delete _c._surferDeferredDraw; next = _c;
    // >>> v6707-draw-log
    next = drawSurferCards(next, _di);
    // <<< v6707-draw-log
  }
  // <<< v6541-retreat-watch
  if (next.phase === 'playing' && !next.pendingSelection
      && state.activePlayerIndex === next.activePlayerIndex) {
    const rIdx = next.activePlayerIndex;
    // ⭐v6.541：有跨動作記錄就用它當「之前」的戰鬥寶可夢（記錄用完即清）
    const _watch = next._retreatWatch && next._retreatWatch.p === rIdx ? next._retreatWatch : null;
    if (next._retreatWatch) { const _c = { ...next }; delete _c._retreatWatch; next = _c; }
    const prevActiveR = _watch
      ? ({ iid: _watch.iid } as CardInstance)
      : (state.players[rIdx]?.active ?? null);
    if (prevActiveR) {
      const stillActiveR = next.players[rIdx].active?.iid === prevActiveR.iid;
      const onBenchR = next.players[rIdx].bench.find(b => b.iid === prevActiveR.iid);
      if (!stillActiveR && onBenchR && !onBenchR.abilityUsedThisTurn) {
        const benchCardR = pool.get(onBenchR.cardId);
        if (benchCardR?.abilities) {
          for (let i = 0; i < benchCardR.abilities.length; i++) {
            const abR = benchCardR.abilities[i];
            if (!ON_RETREAT_TO_BENCH_ABILITIES.has(abR.name)) continue;
            if (!retreatToBenchAbilityReady(next, rIdx, abR.name, pool)) continue;   // ⭐v6.771
            if (!hasAbilityFn(benchCardR.name, abR.name, i)) continue;
            // v5.754：回備戰特性消除 gate(bench 位,同 site1)。
            if (!isAbilityHolderEffective(next, onBenchR, benchCardR, rIdx, abR.name, 'bench', pool)) continue;
            next = askUseRetreatToBenchAbility(
              next, rIdx, onBenchR, abR.name, `${benchCardR.name}|${i}`, benchCardR.name);
            break;
          }
        }
      }
    }
  }

  // v2.47 防禦層：備戰寶可夢不應持有異常狀態
  next = scrubBenchStatus(next);
  next = dissipateFutureShieldOnExit(next);   // ⭐v6.544 防護代碼離開戰鬥場即消除

  // v2.136 零之大空洞：每次 dispatch 完，重新計算備戰上限。若場地離場/失去太晶 → 自動丟備戰至 5
  // ⭐v6.545 記下「零之大空洞」的持有人（這次動作開始時還在場 ⇒ 用那時的持有人；被換掉之後 enforceBenchLimit 仍要讓持有人先丟）
  for (const _vs of [state, next]) {
    if (_vs.activeStadium && pool.get(_vs.activeStadium.cardId)?.name === '零之大空洞' && _vs.activeStadiumOwnerIdx !== undefined
        && next._voidHolderIdx !== _vs.activeStadiumOwnerIdx) next = { ...next, _voidHolderIdx: _vs.activeStadiumOwnerIdx };
  }
  next = enforceBenchLimit(next, pool);

  // v3.20 多重轉接 reconcile：若某方場上沒有「洛托姆ex 多重轉接」啟用，
  //   該方所有寶可夢的 extraTools 全部丟到棄牌堆（卡面「特性消除時，將身上多附的道具丟棄」）。
  next = reconcileMultiToolRelay(next, pool);
  // >>> v6686-hand-evolution-drain
  // 自方先處理特性時，等全部選擇結束，再補黑暗脈衝並由下方中央昏厥流程結算。
  if (next._afterHandEvolutionPulse) next = settleHandEvolutionPulse(next, pool);
  // <<< v6686-hand-evolution-drain

  // v4.498：activeStadium 變化 → 雙邊 sanityKOSweep
  //   涵蓋所有 path：PLAY_TRAINER Stadium、ability/招式 discardActiveStadium（敲壞 / 大地斷裂等）。
  // v4.4992：擴大為「每個 action 結束無條件雙邊 sweep」— 涵蓋 tool 移除 / 特性消除等
  //   也會改 effective HP 的 path（v4.498 只 detect stadium iid 不夠廣）。
  //   - sanityKOSweep 內 `if (!anyKO) return state` early return → 沒 zombie 就 no-op
  //   - 雙邊 sweep idempotent — 第二次掃同個 zombie 看到 active=null no-op
  //   - v4.497 PLAY_TRAINER 內 explicit call 保留作為前線；wrapper 是後備
  //   - 不影響 normal attack KO（sanityKOSweep 只處理「damage ≥ effHP 但 active 仍在」zombie）
  //   性能：每個 dispatch 多 2 次 sweep（各 ~6 個寶可夢 HP 比較），可忽略
  // >>> v6490-drain-dispatch-tail
  // ⭐v6.490 保險：任何 action 結束、沒有待選視窗時，延後的招式昏厥一律不殘留（正常情況 ATTACK／RESOLVE_SELECTION 末端已結算完）；
  //   放在 v6.361 終局延後判斷之前 ⇒ 這裡結算出的終局照樣走中央重判。。
  if (next._pendingOnDamaged && !next.pendingSelection) next = settlePendingOnDamaged(next, pool);   // ⭐v6.533
  if (next._pendingAttackKo && !next.pendingSelection) next = drainPendingAttackKo(next, pool);
  if (next._pendingEffectKo && !next.pendingSelection) next = drainPendingEffectKo(next, pool);   // ⭐v6.549
  // <<< v6490-drain-dispatch-tail
  // >>> v6361-defer-endgame
  // ⭐⭐⭐ v6.361 站長裁定 D-10：「應該先結算死亡宣告再判勝負」。
  //   本次 action 已被判終局、但 PASSIVE_ON_KO_AFTER_PRIZE 佇列還沒結算 ⇒ 把終局
  //   暫時收回 'playing'，讓下方**既有唯一**的 drain 點（sanityKOSweep 開頭的
  //   drainOnKoAfterPrize；v6.355 的「全站只有一個 drain 呼叫點」架構一個字都沒動）
  //   把 on-KO 特性跑完，最後由 v6361-central-endgame-apply 重新判一次勝負（含平手）。
  //   ⚠ 還有 pendingSelection 時**不**延後：sanityKOSweep 本來就被 gate 住 ⇒ drain 跑不到，
  //     延後只會把終局吊在半空 ⇒ 維持 HEAD 行為（已知限制）。
  //   ⚠ 只在 state.phase === 'playing'（本次 action 才剛判出終局）時延後；既有終局盤面
  //     在 applyActionImpl 開頭就 return 了，走不到這裡。
  // >>> v6421-defer-endgame-zombie
  // ⭐⭐v6.421：除了 on-KO 佇列，**場上還有該昏厥卻還沒昏厥的寶可夢**時也要延後。
  //   情境：攻擊方取完最後的獎賞（addPendingPrize／takeSpecificPrizes 當場寫 game-over），
  //   但招式的自傷已經讓攻擊方自己達到昏厥 ⇒ 不延後的話下面的 sanityKOSweep 被 gate 掉，
  //   攻擊方帶著足以昏厥的傷害留在場上，判攻擊方獲勝（實測：密勒頓 120 傷仍在場）。
  //   另外，**中央判定會判平手、盤面上卻寫著某一方獲勝**時也要延後重判（v6.420 裁定：
  //   取完獎賞的一方自己也沒有寶可夢可上場 ⇒ 平手）。實測：喵喵ex｜夾尾巴逃跑 把自己放回手牌、
  //   同時取完最後一張獎賞、自己沒有備戰 ⇒ addPendingPrize 當場寫「A 取得所有獎賞卡」，
  //   沒有任何重判點 ⇒ 判 A 勝（審查者全卡掃描抓到 9 招）。判準直接呼叫中央
  //   judgeEndgameV6361（Rule 38：不另寫一份 noMon）。
  if (next.phase === 'game-over' && state.phase === 'playing'
      && !next.pendingSelection
      && ((next._onKoAfterPrize?.length ?? 0) > 0 || hasUnresolvedKnockout(next, pool)
          || centralVerdictIsDrawV6421(next) || centralVerdictDiffersV6531(next))) {
  // <<< v6421-defer-endgame-zombie
    next = liftEndgameForOnKoV6361(next);
  }
  // <<< v6361-defer-endgame
  // >>> v6369-onko-drain-under-picker
  // ⭐⭐⭐v6.369 站長裁定 六-12（v6.361 刻意留下的 fail-safe 缺口；逐字：「依你的建議就好」）。
  //   缺口：這次 action 已判出終局、on-KO 佇列（耿鬼ex｜死亡宣告）還沒結算，而且同時開著一個
  //   pendingSelection（獎賞裡有「正面朝上」的卡 ⇒ addPendingPrize 開了逐張 take-prize-choose
  //   picker）。上面 v6361-defer-endgame 的 `!next.pendingSelection` 讓這一種組合整個跳過，
  //   下面那一格的 sweep gate 又被 pendingSelection 擋住 ⇒ 唯一 drain 點永遠跑不到。
  //   ⚠⚠ 為什麼「留到下一個 action 再 drain」在**這一種**情形救不了：終局一旦寫進盤面，
  //     applyActionImpl 開頭 `if (state.phase === 'game-over') return state;` 就早退
  //     ⇒ 那個 picker 永遠解不掉、sanityKOSweep 永遠不會再跑 ⇒ 死亡宣告**整支消失**。
  //     （phase 仍是 'playing' 的一般 picker 沒有這個問題：玩家解完 picker 的那個
  //      RESOLVE_SELECTION 走到下面那一格就會 drain —— 本版刻意**不動**那條路徑，
  //      也就完全不必碰 sanityKOSweep 的 pendingSelection gate 本身。）
  //   ⭐ 做法刻意**不新增 drain 呼叫點**，也**不新增收回終局的呼叫點**
  //     （v6.355「全站唯一出列點」＝ sanityKOSweep 開頭那一行，由 test-v6355 G2／G3 與
  //      test-v6361 H3 釘住；liftEndgameForOnKoV6361 的 engine 呼叫點由 test-v6361 H9 釘住）：
  //     這裡只讓下面那一格的 gate 對「這一種、而且只有這一種」情形放行一次，
  //     終局的收回由 drainOnKoAfterPrize **內部既有的** liftEndgameForOnKoV6361 完成
  //     （佇列非空 ⇒ 迴圈第一件事就是收回 ⇒ 進到 sweep 本體時 phase 已經是 'playing'），
  //     最後仍由 v6361-central-endgame-apply 重新判一次勝負（含平手）；重判不成立時
  //     走 v6361 既有的 fail-safe 還原 ⇒ 結構上不可能把一局吊在半空。
  const _v6369NeedDrain = next.phase === 'game-over' && state.phase === 'playing'
    && !!next.pendingSelection && (next._onKoAfterPrize?.length ?? 0) > 0;
  // <<< v6369-onko-drain-under-picker
  if (_v6369NeedDrain || (next.phase === 'playing' && !next.pendingSelection)) {   // ⭐v6369-sweep-gate-under-picker
    const aIdxForKO = next.activePlayerIndex;
    next = sanityKOSweep(next, aIdxForKO, pool);
    if (next.phase !== 'game-over') {
      next = sanityKOSweep(next, (1 - aIdxForKO) as 0 | 1, pool);
    }
  }
  // >>> v6549-drain-under-endgame-picker
  // ⭐v6.549（審查 P2-2）：這一次 action 已判出終局（或正在重判）而檯面上還有 picker（例：正面朝上獎賞的 take-prize-choose）⇒
  //   那個 picker 不會再有人解，上方的 drain 永遠等不到 ⇒ 招式中被延後昏厥的那一隻會以 HP 0 留在終局盤面。
  //   ⇒ 比照下方 v6421：不等 picker，先結算延後昏厥（drain 內部會收回終局），再交給 v6421 掃殭屍與中央重判。
  if ((next.phase === 'game-over' || next._v6361NeedsVerdict === true)
      && !!next.pendingSelection && (next._pendingEffectKo?.length ?? 0) > 0) {
    next = drainPendingEffectKo(next, pool, true);
  }
  // <<< v6549-drain-under-endgame-picker
  // >>> v6421-sweep-zombie-under-picker
  // ⭐⭐v6.421（fable 審查抓到、我自行重現屬實）：攻擊方最後一張獎賞是「正面朝上」時，
  //   addPendingPrize 開了 take-prize-choose picker ⇒ 上面的延後與 sweep 都被 pendingSelection
  //   擋住 ⇒ 密勒頓｜打雷 自傷到 120 的 zombie 沒人掃，下面 v6419 結清獎賞、中央重判看到
  //   密勒頓還在場 ⇒ 判 A 勝（應為平手），終局盤面還留著 zombie。
  //   ⇒ 這一次 action 已經判出終局（或正在重判）時，檯面上的 picker 不會再有人解
  //     （終局 ⇒ applyEndgameVerdictV6361 會清掉）⇒ 不必等它，直接收回終局、把 zombie 掃掉；
  //     sweep 裡新增的取獎賞會排進佇列，由下面 v6419 一併結清，最後照樣交給中央重判。
  //   ⚠ 位置刻意在 v6.376 的持有者快照 clear **之前**（clear 必須在本 action 最後一次
  //     sanityKOSweep 之後，否則 樂天河童｜生機森巴 這類最大 HP 型會被重算殺掉 —— test-v6376 D4）。
  if ((next.phase === 'game-over' || next._v6361NeedsVerdict === true)
      && !!next.pendingSelection && hasUnresolvedKnockout(next, pool)) {
    next = liftEndgameForOnKoV6361(next);
    const _aIdx421 = next.activePlayerIndex;
    next = sanityKOSweep(next, _aIdx421, pool);
    if (next.phase !== 'game-over') next = sanityKOSweep(next, (1 - _aIdx421) as 0 | 1, pool);
  }
  // <<< v6421-sweep-zombie-under-picker
  // >>> v6376-as-of-declaration-holders-clear
  // ⭐⭐⭐v6.376：持有者 iid 快照的 clear **只有這一處**（v6.373 原本放在上方那一排
  //   attack-time 快照清除的旁邊 ＝ sanityKOSweep **之前**）。
  //   ⚠⚠ 為什麼一定要搬到 sanityKOSweep 之後（v6.376 插樁實測 __m6a/probe376l.mjs）：
  //     v6.373~v6.375 這一家族的消費點全都是「傷害量」，算完就寫進 damage、不會再被重算；
  //     v6.376 接進來的 樂天河童｜生機森巴 是**最大 HP** 型 —— 而 sanityKOSweep 是本 action
  //     最後一個 KO 判定點，它會**重新**呼叫 getEffectiveHP。clear 排在它前面時：
  //       備戰那一段算出 HP 170、蒼響 150 傷害存活（快照讀得到），
  //       緊接著 sanityKOSweep 用「沒有快照」的 state 重算成 HP 130 ⇒ 150 ≥ 130 ⇒ 又被殺掉。
  //   ⇒ 快照的語意是「這一個 action 內有效」，clear 必須排在本 action 的**最後一個** KO
  //     判定之後。搬到這裡對 v6.373／v6.374／v6.375 的六個特性**零行為變更**
  //     （它們的消費點全都排在 sanityKOSweep 之前，讀到的快照內容一模一樣）。
  //   ⚠ 仍然維持「pendingSelection 還在時保留給 resolver」（比照花之帷幔／平穩境地），
  //     也仍然只有這一處 clear ⇒ 不可能跨 action 殘留（下一次 ATTACK 宣告點無條件重設）。
  if (next._attackTimeHolders !== undefined && !next.pendingSelection) {
    const cleared = { ...next };
    delete cleared._attackTimeHolders;
    next = cleared;
  }
  // <<< v6376-as-of-declaration-holders-clear
  if (next._attackTimeAttacker !== undefined && !next.pendingSelection) {   // ⭐v6.771 與持有者快照同壽命
    const cleared = { ...next };
    delete cleared._attackTimeAttacker;
    next = cleared;
  }

  // v5.918 潛者捕捉:把本次 dispatch 累積的「基本水能量放回手牌」確認 flush 成 modal 鏈(多隻一組組問)
  if (next.phase === 'playing') {
    next = flushDiverCatchQueue(next, pool);
    next = arrangeKoEnergyOrder(next);   // ⭐v6.771 沉重接力棒 × 潛者捕捉搶同一批能量 ⇒ 持有人先選順序
  }

  // >>> v6771-settle-blind-ko
  // ⭐⭐v6.771（站長 2026-12-27 判定第 2 題）障眼法暫緩的獎賞：受傷／昏厥時的效果與選擇視窗都處理完才判手牌（唯一出列點）。
  //   已判出終局而視窗沒人會再解 ⇒ 當場結算；只有「勝負取決於這筆獎賞給不給」時才讓視窗先解完再判（v6771-blind-verdict-hold）。
  const _v6771Over = next.phase === 'game-over' || next._v6361NeedsVerdict === true;
  const _v6771HoldVerdict = !!next._blindKoPrizes && !!next.pendingSelection && _v6771Over && blindKoVerdictOpen(next);
  if (_v6771HoldVerdict) {
    const _c = holdBlindKoVerdict(next);
    // 勝負還沒定 ⇒ 這個動作先寫下的「獲勝！」改成「待判定」（與 v6.422 同一份改寫）
    const _nm: [string, string] = [_c.players[0].name, _c.players[1].name];
    _c.log = _c.log.map((e, i) => {
      const w = i < state.log.length || typeof e?.message !== 'string' ? null : parseWinClaimV6422(e.message, _nm);
      return w ? { ...e, message: w[1] + V6422_PENDING_NOTE } : e;
    });
    next = _c;
  } else if (next._blindKoPrizes && (!next.pendingSelection || _v6771Over)) {
    next = settleBlindKoPrizes(next, pool);
  }
  // 視窗還沒解完、上一個動作已經決定要等 ⇒ 這個動作也先不判
  const _v6771Wait = !!next.pendingSelection && next.phase === 'playing' && !!next._blindKoPrizes?.some(r => r.heldVerdict);
  // <<< v6771-settle-blind-ko

  // >>> v6419-settle-queued-prizes
  // ⭐⭐⭐v6.419（站長裁定：「統一成平手」）。
  //
  // 【修的是什麼】「雙方**同時**取完最後一張獎賞卡」時，勝負會因為「有沒有開 picker」而不同：
  //   ・雙方都沒有正面朝上的獎賞（不開 picker，兩邊同步自動取）
  //       ⇒ 走下面的中央判定 ⇒ **平手**（v6.361 站長裁定 D-10／D-11）。✅
  //   ・雙方都有正面朝上的獎賞（開 picker）
  //       ⇒ `takeSpecificPrizes` 取光時自己就寫死 `winner: ownerIdx`、繞過中央判定，
  //         而對手排在 `pendingChainQueue` 裡的那一筆**永遠不會被兌現**
  //       ⇒ 變成「先取完的那一方獲勝」。❌（v6.418 之前也錯，只是錯在另一邊）
  //
  // 【修法】終局判出來時，若佇列裡還有沒兌現的 `take-prize-choose`：
  //   ① 用既有的 `liftEndgameForOnKoV6361` 把終局暫時收回 'playing'（並留下 fail-safe 還原值）
  //   ② 把那幾筆取獎賞結清（勝負已定，指定哪一張不再有任何資訊價值 ⇒ 取最前面的 N 張，
  //      與 `PENDING_REFRESH_ON_POP` 的「已經沒有正面朝上的了」分支同一套語意）
  //   ③ 交給下面的中央判定重判 ⇒ 雙方獎賞都歸 0 ⇒ **平手**
  // ⚠ 只在「已經判出終局」時才會走到 ⇒ 對局進行中的排隊行為（v6.418）完全不受影響。
  // ⚠ 平手時 `applyEndgameVerdictV6361` 會刪掉 winner、寫 isDraw ⇒ ②裡 takeSpecificPrizes
  //   順手寫的 winner 會被覆蓋掉，不需要在這裡處理。
  // ⚠⚠ 要看的是**兩個地方**（審查者實測抓到的洞，我自行查證屬實）：
  //   ・`pendingChainQueue`：雙方都有正面朝上的獎賞時，第二位的 picker 排在這裡。
  //   ・`pendingSelection`：**只有一方**有正面朝上的獎賞時，那一方的 picker 在檯面上
  //     而對手是自動取 ⇒ 沒有排隊、只有檯面上這一筆沒兌現。
  //     實測（bench 1/1、獎賞 2 vs 1）：只補佇列的話，四種組合會得到三種結果
  //     FF=平手／TF=GEN 勝／FT=ATK 勝／TT=平手 —— 同一個盤面只差「誰的獎賞翻正面」。
  // ⚠ 還要涵蓋 `_v6361NeedsVerdict === true`：drain 內的 lift 已經把 phase 收回 'playing'
  //   （終局判過、正在重判）⇒ 只看 phase 會整條路徑跳過。
  const _v6419Top = next.pendingSelection;
  const _v6419Owed = [
    ...(_v6419Top?.effectKey === 'take-prize-choose' ? [_v6419Top] : []),
    ...(next.pendingChainQueue ?? []).filter(q => q.effectKey === 'take-prize-choose'),
  ];
  if ((next.phase === 'game-over' || next._v6361NeedsVerdict === true) && next.isDraw !== true
      && _v6419Owed.length > 0) {
    const _owed = _v6419Owed;
    let _s = liftEndgameForOnKoV6361(next);
    const _restQ = (next.pendingChainQueue ?? []).filter(q => q.effectKey !== 'take-prize-choose');
    _s = {
      ..._s,
      pendingChainQueue: _restQ.length > 0 ? _restQ : undefined,
      // 檯面上那一筆若是取獎賞，已經在下面結清 ⇒ 收掉（否則終局盤面會留一個點不動的視窗）
      pendingSelection: _v6419Top?.effectKey === 'take-prize-choose' ? undefined : _v6419Top,
    };
    for (const _sel of _owed) {
      const _idx = _sel.actorIdx as 0 | 1;
      const _pz = _s.players[_idx]?.prizes ?? [];
      if (_pz.length === 0) continue;
      const _want = Math.min(Math.max(1, (_sel.params?.remaining as number) ?? 1), _pz.length);
      _s = takeSpecificPrizes(_s, _idx, _pz.slice(0, _want).map(c => c.iid), pool);
    }
    next = _s;
  }
  // <<< v6419-settle-queued-prizes
  // >>> v6361-central-endgame-apply
  // ⭐⭐⭐ v6.361 中央終局判定點（站長裁定 D-10／D-11）。位置在 sanityKOSweep
  //   （＝ v6.355 的唯一 drain 點）**之後** ⇒ on-KO 特性一定已經結算完才判勝負。
  //   ⚠ 下方 v2.135 防禦層**逐字保留**，但在本區塊之後實務上不可達（本區塊的 byPlacement
  //     判準與它完全相同，只是多了「雙方皆無 ⇒ 平手」）—— 刻意不動它的任何一個字，
  //     好讓 test-v6265 F4 對 BASE 的逐字比對只需要剝哨兵。
  // >>> v6534-hold-verdict-pending-ko
  // ⭐v6.534（v6.533 審查 P3-7）：防守方這一下招式的昏厥還在等（_pendingAttackKo）、而且有選擇視窗開著
  //   （例：受傷觸發的甲殼刺視窗）⇒ 先不判勝負，等視窗解完、drainPendingAttackKo 結算之後再判（否則防守方昏厥永遠不結算）。
  const _v6534HoldVerdict = !!next._pendingAttackKo && !!next.pendingSelection && next.phase === 'playing';
  if (_v6534HoldVerdict && (next._v6361NeedsVerdict !== undefined || next._v6361LiftedWinner !== undefined || next._v6361LiftedReason !== undefined)) {
    // ⭐v6.534（審查 P1-1）：暫存旗標只活在單一 action ⇒ 改記在 _pendingAttackKo.heldVerdict，drain 結算完再請一次重判（含獎賞規則）
    const _cl: GameState = { ...next, _pendingAttackKo: { ...next._pendingAttackKo!, heldVerdict: true } };
    delete (_cl as { _v6361NeedsVerdict?: boolean })._v6361NeedsVerdict;
    delete (_cl as { _v6361LiftedWinner?: 0 | 1 })._v6361LiftedWinner;
    delete (_cl as { _v6361LiftedReason?: string })._v6361LiftedReason;
    next = _cl;
  }
  // <<< v6534-hold-verdict-pending-ko
  if (!_v6534HoldVerdict && !_v6771Wait && (next.phase === 'playing' || next._v6361NeedsVerdict === true)) {
    const _v6361Need = next._v6361NeedsVerdict === true;
    const _v6361V = judgeEndgameV6361(next, _v6361Need);
    if (_v6361V.over) {
      next = applyEndgameVerdictV6361(next, _v6361V, _v6361Need);
    } else if (_v6361Need) {
      // 重判之後不成立（理論上不該發生）⇒ fail-safe：還原本來已經判出的終局，絕不把局吊在半空
      const _rb: GameState = { ...next, phase: 'game-over' };
      if (next._v6361LiftedReason !== undefined) _rb.winReason = next._v6361LiftedReason;
      if (next._v6361LiftedWinner === 0 || next._v6361LiftedWinner === 1) _rb.winner = next._v6361LiftedWinner;
      next = _rb;
    }
    // ⚠⚠ 三個暫存旗標**一定**要在這裡清掉：它們只在單一 applyActionImpl 內有意義，
    //   留下去就會被推上 Firestore／Mongo 並跨 action 汙染判定。
    if (next._v6361NeedsVerdict !== undefined
        || next._v6361LiftedWinner !== undefined || next._v6361LiftedReason !== undefined) {
      const _cl: GameState = { ...next };
      delete (_cl as { _v6361NeedsVerdict?: boolean })._v6361NeedsVerdict;
      delete (_cl as { _v6361LiftedWinner?: 0 | 1 })._v6361LiftedWinner;
      delete (_cl as { _v6361LiftedReason?: string })._v6361LiftedReason;
      next = _cl;
    }
  }
  // <<< v6361-central-endgame-apply
  // v2.135 防禦層：若任一玩家在 'playing' 階段沒 active 也沒 bench → game-over
  // 漏網的 KO 路徑（self-return-to-hand / self-KO ability / 中毒/灼傷邊緣案例 等）若忘了
  // trigger game-over，sim 會 stuck loop。這裡做最後一道保險。
  // v4.73：移除 !pendingSelection gate — 玩家回報「AI 對方戰鬥場唯一寶可夢昏厥後沒有結束比賽」。
  //   原因：若某條 KO 路徑在 KO 時殘留 pendingSelection（picker 還沒解），此 fallback 被
  //   gate 鎖死、game-over 永遠 fire 不了，遊戲卡住。
  //   修正：active=null + bench=0 是無可挽回的 game-over 狀態，無論 pendingSelection 是否存在
  //   都該強制終局；觸發時順手清 pendingSelection 確保 UI modal 不被擋住。
  // ⭐v6.534：_pendingAttackKo 還在等選擇視窗（見上方 v6534-hold-verdict-pending-ko）⇒ 這一輪不判；視窗一解完 drain 就會結算，不會卡住。
  if (next.phase === 'playing' && !_v6534HoldVerdict && !_v6771Wait) {
    for (const idx of [0, 1] as const) {
      const p = next.players[idx];
      if (p.active === null && p.bench.length === 0) {
        const winner = (1 - idx) as 0 | 1;
        next = {
          ...next,
          phase: 'game-over',
          winner,
          winReason: `${p.name} 沒有可上場的寶可夢`,
          // v4.73 清掉殘留 pending 避免 UI 卡 picker
          pendingSelection: undefined,
          log: [
            ...next.log,
            { turn: next.turn, playerIndex: null as null,
              message: `${p.name} 沒有可上場的寶可夢，${next.players[winner].name} 獲勝！` },
          ],
        };
        break;
      }
    }
  }

  // v5.013：祭典會場 sweep — 任何 path 套到「附能量寶可夢」的 status 都會被清掉
  //   20+ 個卡片檔直接寫 status: 'xxx' 繞過 statusPost helper 的 isFestivalVenueStatusProtected
  //   check（玩家回報）。在中央 dispatcher 末端 sweep 一次解決所有路徑（含未來新卡）。
  //   clearFestivalVenueProtectedStatuses 是 idempotent — 無祭典會場時 return state unchanged。
  if (next.phase === 'playing') {
    next = clearFestivalVenueProtectedStatuses(next, pool);
  }

  // v5.017：SPECIAL_ENERGY_STATUS_IMMUNE 雙邊 sweep（泡沫【水】能量 等）
  //   玩家回報：吼鯨王ex（水）附 泡沫【水】能量 用「摔落」自身睡眠，仍睡了。
  //   主修在 selfStatusPost 補 check，但同樣有 20+ 路徑直接 `status: 'xxx'` 繞過
  //   checkSpecialEnergyStatusImmune（與 v5.013 祭典會場同類問題）。
  //   中央 sweep 在 dispatcher 末端雙邊 sweep — 兜底清掉任何漏網 status。
  //   clearSpecialEnergyProtectedStatuses 是 idempotent — 無命中時 return state unchanged。
  if (next.phase === 'playing') {
    next = clearSpecialEnergyProtectedStatuses(next, 0, pool);
    next = clearSpecialEnergyProtectedStatuses(next, 1, pool);
  }

  // v5.919 火箭隊能量:附於非「火箭隊的寶可夢」→丟棄(中央 sweep 涵蓋所有能量移動路徑,非只手動附加)
  if (next.phase === 'playing') {
    next = discardIllegalRocketEnergy(next, 0, pool);
    next = discardIllegalRocketEnergy(next, 1, pool);
  }

  // >>> v6422-endgame-finalize
  // ⭐⭐v6.422：本次 action 判出終局時的**最後一道收尾**（全站只有這一處）。
  //   （開頭對 state.phase === 'game-over' 早退 ⇒ 走到這裡的一定是「本次才判出終局」。）
  if (next.phase === 'game-over') {
    next = finalizeEndgameV6422(state, next);
  }
  // <<< v6422-endgame-finalize
  return next;
}

// ── 輔助查詢 ─────────────────────────────────────────────────────────────────

/**
 * v2.214：列出寶可夢實際可施放的招式（自己 + 工具上寫的）。
 *
 * 招式注入機制（招式學習器 螢石 / 核心記憶碟 等）：
 *   - PokemonTool 卡上若有 attacks 欄位（v2.213 scraper 修），表示
 *     「附有此 tool 的寶可夢可施放此招式」。
 *   - 招式列表 = 自己卡的 attacks + 已附加 tool 的 attacks（合併）。
 *   - attackIndex 0~ownCount-1 = 自己的招式；
 *     attackIndex >= ownCount = tool 上的招式（effectKey 用 tool 名）。
 *
 * 阻礙之塔：tool 全部失效 → 工具招式不可用（同 TOOL_*）。
 *
 * 用途：getAvailableAttacks、ATTACK handler、UI、AI 都共用這個合併邏輯，
 *   確保 attackIndex 在所有地方對應到相同招式（防 desync）。
 */
export function getEffectiveAttacks(
  state: GameState,
  inst: CardInstance,
  pool: Map<string, Card>
): { atk: Attack; sourceCardName: string; isFromTool: boolean }[] {
  const card = pool.get(inst.cardId);
  if (!card) return [];
  const result: { atk: Attack; sourceCardName: string; isFromTool: boolean }[] = [];
  for (const atk of card.attacks ?? []) {
    result.push({ atk, sourceCardName: card.name, isFromTool: false });
  }
  // tool 招式 — 阻礙之塔失效時不算
  const toolsJammed = isToolsJammed(state, pool);
  if (!toolsJammed) {
    // v3.20 多重轉接：iterate 所有道具
    for (const t of getAllAttachedTools(inst)) {
      const toolCard = pool.get(t.cardId);
      // ⭐v6.530：道具招式限定持有者（核心記憶碟只有超級基格爾德ex 能用；附加本身不設限，PTCG_RULES L2801）
      if (toolCard?.subtype === 'PokemonTool' && toolCard.attacks?.length && toolAttackUsableBy(toolCard.name, card.name)) {
        for (const atk of toolCard.attacks) {
          result.push({ atk, sourceCardName: toolCard.name, isFromTool: true });
        }
      }
    }
  }
  // v3.08 古空棘魚｜潛入記憶 — 自方場上有古空棘魚 + inst 是進化卡 → 加進化前所有招式
  //   卡面：「自己的所有進化寶可夢，可使用進化前持有的所有招式。需要有足夠使用招式的能量。」
  //   - 識別自方：透過 inst 屬於 active 或 bench 來判斷 ownerIdx；用 active.iid / bench.iid 比對。
  //   - cost 沿用各自卡面定義；canAffordAttack 對 base.attacks 也成立（傳入此 inst.energyAttached）。
  //   - 重名招式不去重（卡面允許「使用進化前持有的所有招式」）。
  // >>> v6402-dive-memory-owner-central
  // ⭐v6.402：這是 engine 裡「inst 在誰的場上」的**第三份** inline 推導
  //   （另兩份在 getEffectiveHP，已收）。語義與中央 fieldOwnerIdxOf 完全相同
  //   （每一方先 active 後 bench、player0 優先、找不到回 undefined）⇒ 一併收斂（Rule 38）。
  const ownerIdx = fieldOwnerIdxOf(state, inst);
  // <<< v6402-dive-memory-owner-central
  if (ownerIdx != null) {
    if (hasArchaeoglobinDiveMemory(state, ownerIdx, pool)) {
      const lowerAttacks = getAttacksFromEvolvedFromStack(inst, pool);
      for (const { atk, sourceCardName } of lowerAttacks) {
        result.push({ atk, sourceCardName, isFromTool: false });
      }
    }
    // >>> v6347-mew-memory-spiral
    // ⭐v6.347 夢幻ex｜記憶螺旋（M6a 057/103・135/103，J，Basic【超】160HP）
    // 卡面逐字：「這隻寶可夢可使用自己的備戰寶可夢持有的所有招式。[需要有足夠使用招式的能量。]」
    //   ⚠ 這是「可使用**他人持有的**招式」家族（古空棘魚｜潛入記憶 同型），**不是**
    //     copy-attack.ts 那一支「某個招式去複製另一個招式」的借招家族 —— 借招家族的成員是
    //     **招式**，本卡是**特性**，而且是把招式加進自己的招式清單（cost 用該招卡面的，
    //     由既有 canAffordAttack 判，正好對應卡面括號「需要有足夠使用招式的能量」）。
    //   ⚠⚠ 官方 PTCG RULES L2059~2060：「因訓練家卡或特性等效果可以使用的招式，
    //     **不屬於這隻寶可夢持有的招式**」⇒ 這裡只能讀備戰寶可夢的**卡面** card.attacks，
    //     絕不可以遞迴呼叫 getEffectiveAttacks（否則道具招式／潛入記憶招式會被一起借走）。
    //   ⚠ sourceCardName 用「招式原本持有者的卡名」⇒ effectKey 就是那張卡的「卡名|招式名」，
    //     所以借到的招式若本身是借招招式（例：皮可西｜揮指），+page.svelte 第 1 層的
    //     isCopyAttackKey(sourceCardName + '|' + atk.name) 也會自動生效（v6.339 已泛用化）。
    //   ⚠ 特性被消除（暗夜羽擊／初始化／監視塔／熔岩洞…）時不生效 → 走中央 isAbilityHolderEffective。
    if (card.abilities?.some(a => a.name === '記憶螺旋') ?? false) {
      const _v6347Loc: 'active' | 'bench' =
        state.players[ownerIdx].active?.iid === inst.iid ? 'active' : 'bench';
      if (isAbilityHolderEffective(state, inst, card, ownerIdx, '記憶螺旋', _v6347Loc, pool)) {
        for (const b of state.players[ownerIdx].bench) {
          if (b.iid === inst.iid) continue;   // 持有者自己在備戰時不重複列自己的招式
          const bc = pool.get(b.cardId);
          if (!bc?.name || !bc.attacks?.length) continue;
          for (const atk of bc.attacks) {
            if (!atk?.name) continue;
            result.push({ atk, sourceCardName: bc.name, isFromTool: false });
          }
        }
      }
    }
    // <<< v6347-mew-memory-spiral
  }
  return result;
}

// v5.739 收斂:後攻方最初回合限定招式(吼叫尾ex｜絕叫、甜甜螢｜慢芬香)。
//   原本在 ATTACK handler 與 getAvailableAttacks 各 inline 一份相同 Set → 漂移風險
//   (同 canRetreat/getRetreatBlockReason 各寫一份的反模式)。提升為模組級單一來源,
//   引擎拒絕(ATTACK)與 UI 反白(getAvailableAttacks)永遠引用同一份,不會分歧。
// ⭐v6.438：集合移除 —— 改在卡片檔登記 regAttackPrecondition（判準 secondPlayerFirstTurnOnlyBlock，leaf 模組
//   attack-use-precondition.ts），ATTACK handler／getAvailableAttacks／借招候選三處共用同一份。
// ⭐v6.435 玩家層級招式冷卻（天仙石／渾沌匍匐）的集合與中央述詞搬到 leaf 模組 player-attack-cooldown.ts：
//   借招家族的中央候選枚舉（copy-attack.ts）也要問同一個判準（站長裁定：借不到冷卻中的天仙石），
//   而 copy-attack.ts 不可 import engine.ts（成環）。ATTACK handler 與 getAvailableAttacks 照舊呼叫同一個述詞。
export { isPlayerLevelAttackOnCooldown };

/** 列出目前行動玩家可使用的招式（已滿足能量需求 + 未被狀態/效果封鎖的） */
// ══════════════════════════════════════════════════════════════════════════════
/**
 * ⭐ v6.228 中央述詞：「從自己的手牌把寶可夢放置到自己場上」的共通 gate。
 *
 * 回傳阻擋原因（null＝放行）：
 *   - '全能靈魂'：海豚俠ex —— 卡面「這張卡只可依據『海豚俠』的特性『全能變身』的效果
 *     放置於場上」。（全能變身是與**牌庫**互換上場、不經手牌 ⇒ 不走本述詞，
 *     也不在瞪眼效用「從手牌」的射程內。）
 *   - '瞪眼效用'：火箭隊的阿柏怪（SV10 057/098）—— 卡面「只要這隻寶可夢在戰鬥場上，
 *     對手不可從手牌將擁有特性的寶可夢（「火箭隊的寶可夢」除外）放置於場上」。
 *     特性被消除時（isOppEvilEyeBlocking → hasAbilityOnActive → isAbilityHolderEffective：
 *     監視塔／初始化／暗夜羽擊兩型／黏著束縛／傳說的熔岩洞…）自動放行。
 *
 * 消費點（缺一即漂移）：PLAY_BASIC／EVOLVE／getHandActivatableAbilities（engine
 * USE_HAND_ABILITY handler 與兩套 UI 都走它）／getPlayableBasics／getEvolvableTargets。
 * 神奇糖果在 effects.ts（import 方向限制不可反向拉 engine），直接用同一個
 * isOppEvilEyeBlocking 述詞（list ＋ resolver 兩端，v5.887）。
 * ⚠ 新增「從手牌放置到場上」的新路徑必須接本述詞；新增同型阻擋效果只改這裡。
 * ⚠ 化石（PLAY_FOSSIL）無 abilities ⇒ isOppEvilEyeBlocking 恆 false，毋須接。
 */
export function getHandPlacementBlockReason(
  state: GameState,
  aIdx: 0 | 1,
  card: Card | null | undefined,
  pool: Map<string, Card>,
): '全能靈魂' | '瞪眼效用' | null {
  if (!card) return null;
  if (isAllPowerSoulBlocked(card)) return '全能靈魂';
  if (isOppEvilEyeBlocking(state, aIdx, card, pool)) return '瞪眼效用';
  return null;
}

// v6.080 手牌特性（USE_HAND_ABILITY）中央 gate — 引擎與兩套 UI 單一來源
//
// 收錄（卡面逐字）：
//   ・齒輪怪｜緊急迴轉（SV7）：若手牌有這張卡，且**對手**場上有【2階進化】寶可夢
//   ・烈箭鷹ex｜激動俯衝（M6）：若手牌有這張卡，且**自己**場上有【無】屬性的
//     「超級進化寶可夢【ex】」
// 共同條件：自己的回合 main 階段、無 pending、該特性名本回合未用過、備戰未滿。
//
// ⚠ 原本這份判斷在**三個地方各寫一份**（engine USE_HAND_ABILITY handler、
//   桌機 +page.svelte handActivateAbilities、手機 MobilePortraitBattle
//   handAbilityActivatableIids），三份已經漂移：兩套 UI 硬編 `bench.length < 5`，
//   沒走 getBenchLimit（零之大空洞下上限是 8）→ 卡片不會亮但引擎其實放行。
//   本版收斂成這一份，UI 兩端改為呼叫 getHandActivatableAbilities。
// ⚠ 新增同型卡只改 HAND_ACTIVATE_GATES；禁再往任何一端塞 if。
const HAND_ACTIVATE_GATES: Record<string, (s: GameState, idx: 0 | 1, pool: Map<string, Card>, handCard: Card) => boolean> = {
  緊急迴轉: (s, idx, pool, handCard) => {
    // v5.898 同名多特性：只有真的帶「緊急迴轉」的那版齒輪怪（非齒輪塗層 Stage2）才放行
    if (!(handCard.abilities?.some(a => a.name === '緊急迴轉') ?? false)) return false;
    const opp = s.players[(1 - idx) as 0 | 1];
    const all = [...(opp.active ? [opp.active] : []), ...opp.bench];
    return all.some(inst => {
      const c = pool.get(inst.cardId);
      if (!c || c.supertype !== 'Pokemon') return false;
      const sub = String(c.subtype ?? '');
      if (c.stage === 'Stage2' || sub.includes('Stage2') || sub.includes('Stage 2')
          || sub.includes('2 階') || sub.includes('二階') || sub === '2階進化') return true;
      // fallback：前一階本身也是進化 → 這張是 2 階
      if (c.evolvesFrom) {
        for (const v of pool.values()) if (v.name === c.evolvesFrom && v.evolvesFrom) return true;
      }
      return false;
    });
  },
  激動俯衝: (s, idx, pool, handCard) => {
    if (!(handCard.abilities?.some(a => a.name === '激動俯衝') ?? false)) return false;
    // 卡面：自己的場上有【無】屬性的「超級進化寶可夢【ex】」
    //   超級進化 ex 的判準與 engine 既有的獎賞計算（3 張）一致：卡名以「超級」開頭且以「ex」結尾。
    const me = s.players[idx];
    const field = [...(me.active ? [me.active] : []), ...me.bench];
    return field.some(inst => isMegaExCard(pool.get(inst.cardId)) && fieldPokemonHasType(s, idx, inst, pool, 'Colorless'));   // ⭐v6.702
  },
  // >>> v6672-hand-ability-shiver
  // ⭐v6.672 M7 超音波幼蟲｜震顫翅：「若手牌有這張卡，則在自己的回合時可使用1次，若使用，則將這張卡丟棄。
  //   查看自己的牌庫上方1張卡，回復原樣。」⇒ 牌庫 0 張時效果完全無法執行 ⇒ 不能使用（判準①）。
  //   ⚠ 這一型**不放到場上** ⇒ 不受「備戰已滿」與「從手牌放置到場上」閘限制（見 HAND_ACTIVATE_NO_PLACEMENT）。
  震顫翅: (s, idx, _pool, handCard) => {
    if (!(handCard.abilities?.some(a => a.name === '震顫翅') ?? false)) return false;
    return abilityDeckUsable(s, idx, '震顫翅');   // ⭐v6.771 唯一一份（usable-gates）
  },
  // <<< v6672-hand-ability-shiver
};
/** ⭐v6.672：手牌特性裡「不把這張卡放到場上」的（震顫翅）——不套備戰上限／放置閘，畫面標籤也不寫「放備戰」。 */
export const HAND_ACTIVATE_NO_PLACEMENT: ReadonlySet<string> = new Set(['震顫翅']);

/**
 * ⭐ v6.225 手牌特性「每回合限 1 次」的追蹤鍵 —— 中央單一判斷（判定端＋標記端成對）。
 *
 * 卡面「在自己的回合，若手牌有**這張卡**…則可使用1次」主詞是「這張卡」
 * ＝ **per-instance**（以 iid 為鍵；兩張同名各可用一次）。
 * 只有 SHARED_ONCE_PER_TURN_ABILITY_NAMES（卡面明寫「在使用了其他的『XX』的
 * 回合，這個特性無法使用」）才以特性名在玩家側共享 1 次。
 * 原實作誤用 abilityNamesUsedThisTurn（name-based）——與場上特性 v2.91→v2.93
 * 的土龍節節事故同型：第 2 張烈箭鷹ex｜激動俯衝／齒輪怪｜緊急迴轉被誤擋。
 *
 * ⚠ 引擎 USE_HAND_ABILITY handler 與 getHandActivatableAbilities 都必須走
 *   這一對函式，禁各寫一份（三份漂移是 v6.080 之前的事故來源）。
 */
export function isHandAbilityOncePerTurnUsed(
  player: PlayerState,
  abilityName: string,
  iid: string,
): boolean {
  if (SHARED_ONCE_PER_TURN_ABILITY_NAMES.has(abilityName)) {
    return (player.abilityNamesUsedThisTurn ?? []).includes(abilityName);
  }
  return (player.handAbilityUsedIidsThisTurn ?? []).includes(iid);
}

/** v6.225：與 isHandAbilityOncePerTurnUsed 成對的標記端（回傳新 PlayerState）。 */
export function markHandAbilityUsed(
  player: PlayerState,
  abilityName: string,
  iid: string,
): PlayerState {
  if (SHARED_ONCE_PER_TURN_ABILITY_NAMES.has(abilityName)) {
    return {
      ...player,
      abilityNamesUsedThisTurn: [...(player.abilityNamesUsedThisTurn ?? []), abilityName],
    };
  }
  return {
    ...player,
    handAbilityUsedIidsThisTurn: [...(player.handAbilityUsedIidsThisTurn ?? []), iid],
  };
}

/**
 * v6.080：列出「現在可以從手牌發動」的特性（USE_HAND_ABILITY 用）。
 * 兩套 UI 與引擎 handler 共用；回傳空陣列＝目前不能發動。
 */
// >>> v6672-special-energy-hand-lock-pred
/**
 * ⭐v6.672「這張手牌能量此刻能不能從手牌附上」的玩家層級封鎖（唯一一份；engine ATTACH_ENERGY 與 hand-card-ops 共用）。
 *   目前只有 超級阿勃梭魯Zex｜血紅恐懼 的「無法從手牌附上**特殊**能量卡」。基本能量不受影響。
 */
export function isHandEnergyAttachLocked(player: PlayerState, energyCard: Card | undefined): boolean {
  return !!player.cantAttachSpecialEnergyFromHandThisTurn
    && energyCard?.supertype === 'Energy' && energyCard.subtype === 'Special';
}
// <<< v6672-special-energy-hand-lock-pred

export function getHandActivatableAbilities(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): Array<{ iid: string; abilityIndex: number; abilityName: string; cardName: string; placesToBench: boolean }> {
  const out: Array<{ iid: string; abilityIndex: number; abilityName: string; cardName: string; placesToBench: boolean }> = [];
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return out;
  if (state.pendingSelection) return out;
  const me = state.players[idx];
  if (!me) return out;
  // ⭐v6.672：「放備戰」型才看備戰上限與放置閘（震顫翅不放到場上）
  const benchFull = me.bench.length >= getBenchLimit(state, idx, pool);
  for (const inst of me.hand) {
    const card = pool.get(inst.cardId);
    if (!card?.abilities?.length) continue;
    if (!ON_HAND_ACTIVATE_ABILITIES.has(card.name)) continue;
    // ⭐ v6.228：這批特性全是「將這張卡從手牌放置於備戰區」型 ⇒ 必須過與 PLAY_BASIC／
    //   EVOLVE 同一份「從手牌放置到場上」中央 gate（瞪眼效用＋全能靈魂）。
    //   站長回報：對手戰鬥場有 火箭隊的阿柏怪｜瞪眼效用 時，烈箭鷹ex｜激動俯衝 仍能
    //   放上場 —— v6.080 本路徑新增時漏接。此處擋下＝兩套 UI 不亮按鈕，且 engine
    //   USE_HAND_ABILITY handler 走同一份本函式 ⇒ 單點修、不會再漂移。
    const placementBlocked = !!getHandPlacementBlockReason(state, idx, card, pool);
    card.abilities.forEach((ab, i) => {
      const gate = HAND_ACTIVATE_GATES[ab.name];
      if (!gate) return;
      const places = !HAND_ACTIVATE_NO_PLACEMENT.has(ab.name);
      if (places && (benchFull || placementBlocked)) return;   // 「放備戰」型的兩道閘（原本在迴圈外，對全部生效）
      if (isHandAbilityOncePerTurnUsed(me, ab.name, inst.iid)) return;
      if (!gate(state, idx, pool, card)) return;
      out.push({ iid: inst.iid, abilityIndex: i, abilityName: ab.name, cardName: card.name, placesToBench: places });
    });
  }
  return out;
}

// ══════════════════════════════════════════════════════════════════════════════
// v6.080 「只有在…時，這隻寶可夢才可使用招式」— 持有者自身條件 gate（中央述詞）
//
// 收錄（卡面逐字）：
//   ・火箭隊的超夢ex｜力量抑制者：只有在自己的場上的「火箭隊的寶可夢」數量為 4 隻以上時
//   ・超級泥偶巨人ex｜啟動限制（M6）：只有在自己的手牌為 10 張以上時
//   ・請假王ex｜懶怠個性：若對手的場上沒有「寶可夢【ex】・【V】」，則這隻寶可夢無法使用招式
//     （v6.113 收進來；原本自己一份 isLazyTraitBlockingAttack，只 gate 了火箭隊的監視塔，
//      **漏掉招式版暗夜羽擊／振翼髮 passive／傳說的熔岩洞／鐵荊棘ex 初始化**——
//      這四種都會消除它的特性，特性沒了限制就該消失。已用 harness 逐一重現過。）
// ⚠ 這是**持有者自己的特性** → 必須過 isAbilityHolderEffective（被監視塔／初始化／
//   暗夜羽擊等消除特性時，這個限制也跟著消失）。v2.57 的原實作漏了這個 gate。
// ⚠ 回傳「阻擋原因字串」而非 boolean —— ATTACK handler 要把原因寫進 log，
//   getAvailableAttacks 只看有沒有值。兩處共用同一份判斷，禁各寫一份。
// ⚠ 新增同型卡時只改這裡；不要再往兩個呼叫點塞 if。
function selfAttackPreconditionBlock(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): string | null {
  const player = state.players[idx];
  const act = player?.active;
  if (!act) return null;
  const card = pool.get(act.cardId);
  if (!card?.abilities?.length) return null;

  for (const ab of card.abilities) {
    if (ab.name === '力量抑制者') {
      if (!isAbilityHolderEffective(state, act, card, idx, ab.name, 'active', pool)) continue;
      const rocketCount = [act, ...player.bench]
        .filter(c => isRocketTeamPokemonCard(pool.get(c.cardId))).length;   // ⭐v6.546 中央判準
      if (rocketCount < 4) {
        return `${card.name} 力量抑制者：自己場上「火箭隊的」寶可夢只有 ${rocketCount} 隻（未達 4 隻），無法使用招式`;
      }
    }
    if (ab.name === '啟動限制') {
      if (!isAbilityHolderEffective(state, act, card, idx, ab.name, 'active', pool)) continue;
      const handSize = player.hand.length;
      if (handSize < 10) {
        return `${card.name} 啟動限制：自己的手牌只有 ${handSize} 張（未達 10 張），無法使用招式`;
      }
    }
    if (ab.name === '懶怠個性') {
      if (!isAbilityHolderEffective(state, act, card, idx, ab.name, 'active', pool)) continue;
      // isLazyTraitBlockingAttack 只判**卡面條件**（對手場上有沒有 ex/V）；
      // 特性有沒有被消除一律由上面這行的中央述詞負責，不要在那支函式裡再判一次。
      if (isLazyTraitBlockingAttack(act, state, pool)) {
        return `${card.name} 因「懶怠個性」效果，對手場上沒有寶可夢【ex】・【V】，無法使用招式`;
      }
    }
  }
  return null;
}

export function getAvailableAttacks(
  state: GameState,
  pool: Map<string, Card>
): number[] {
  if (state.turnPhase !== 'main') return [];
  // v3.0 美洛耶塔ex｜出道演出 — 此寶可夢可在先手第 1 回合使用招式（解除 UI 限制）
  // v5.214 Bug 3：招式名稱白名單（信使鳥|急速之禮 / 卡璞・鳴鳴|急速飛行）也能用
  // >>> v6689-double-attack-first-turn
  const secondAttack = state.festivalDancePendingSecondAttack?.idx === state.activePlayerIndex;
  const firstTurnLimited = state.isFirstTurn && state.activePlayerIndex === state.firstPlayerIdx
    && !hasMeloettaExDebut(state, state.activePlayerIndex, pool);
  // <<< v6689-double-attack-first-turn
  if (firstTurnLimited && !secondAttack) {
    const player0 = state.players[state.activePlayerIndex];
    if (!player0.active) return [];
    return getEffectiveAttacks(state, player0.active, pool)
      .map((e, i) => FIRST_TURN_USABLE_ATTACKS.has(e.atk.name) ? i : -1)
      .filter(i => i >= 0);
  }
  const player = state.players[state.activePlayerIndex];
  if (!player.active) return [];
  // 狀態/效果封鎖：睡眠、麻痺、上回合招式設下的「本回合無法使用招式」
  // （混亂只在攻擊時擲幣判定，這裡仍允許點擊；中毒/燒傷不影響攻擊）
  if (player.active.status === 'asleep') return [];
  if (player.active.status === 'paralyzed') return [];
  if (player.active.cantAttackThisTurn) return [];
  // Wave 36：玩家級封鎖（電擊魔獸｜雷電在地類）
  if (player.noAttacksThisTurn) return [];
  // >>> v6689-double-attack-lock-options
  if (frozenFangsBlocksAttack(state, state.activePlayerIndex, player.active, pool)) return [];
  // <<< v6689-double-attack-lock-options
  const card = pool.get(player.active.cardId);
  if (!card) return [];
  // v6.080：自身條件 gate（力量抑制者 / 啟動限制）走同一個中央述詞（見 selfAttackPreconditionBlock）
  if (selfAttackPreconditionBlock(state, state.activePlayerIndex as 0 | 1, pool)) return [];
  // v2.214：合併工具招式（招式學習器 螢石 / 核心記憶碟 等）
  const effective = getEffectiveAttacks(state, player.active, pool);
  if (effective.length === 0) return [];
  return effective
    .map(({ atk }, i) => {
      // >>> v6689-double-attack-options
      if (firstTurnLimited && !FIRST_TURN_USABLE_ATTACKS.has(atk.name)) return -1;
      if (!canSelectDoubleAttack(state, state.activePlayerIndex, pool, i)) return -1;
      // <<< v6689-double-attack-options
      // >>> v6350-attack-precondition-ui
      // ⭐v6.350 與 ATTACK handler 共用**同一份** per-attack 使用前提述詞。
      {
        const _preFn = ATTACK_USE_PRECONDITION.get(`${effective[i].sourceCardName}|${atk.name}`);
        if (_preFn && _preFn(state, state.activePlayerIndex as 0 | 1, pool)) return -1;
      }
      // <<< v6350-attack-precondition-ui
      // v2.92：單招下回合禁用（例：超級勇氣）— UI 層反白禁按
      if (isAttackNameBlocked(player.active, atk.name)) return -1;   // ⭐v6.544 與 ATTACK handler 同一個述詞
      // ⭐v6.428 玩家層級冷卻（仙子伊布ex｜天仙石、騎拉帝納｜渾沌匍匐）— 與 ATTACK handler 同一個述詞
      if (isPlayerLevelAttackOnCooldown(state, state.activePlayerIndex as 0 | 1, atk.name)) return -1;
      // v2.219：後攻方最初回合限定招式（吼叫尾ex｜絕叫、甜甜螢｜慢芬香）— UI 層反白
      // ⭐ v6.103：判準與引擎端一起從 isFirstTurn 改為 turn === 1（原寫法永遠 false，見上方詳解）。
      //   兩端**必須同步改**，否則會出現「按鈕亮著但送出被擋」或反之。
      //   ⭐v6.438：判準搬進中央 ATTACK_USE_PRECONDITION（上方 v6350 區塊已判，借招候選也問同一份）。
      // ⭐v6.771（站長 2026-12-27 判定第 19 題）：備戰滿時「放置於備戰區」的招式可以宣告（不看牌庫、不放置）⇒ 這裡不再禁用。
      // v2.103：大竺葵繁茂 / 燃火能量倍率（傳 state+activePlayerIndex）
      // v2.127：傳 atk.name 讓 canAffordAttack 能套用 酋雷姆｜反等離子 條件式減費
      return canAffordAttack(player.active!, atk.cost, pool, state, state.activePlayerIndex, atk.name) ? i : -1;
    })
    .filter((i) => i >= 0);
}

// >>> v6689-double-attack-end-wait
/** 自動結束須等第二招重判；玩家可自行跳過。取獎、補位和招式選擇仍須完成。 */
export function hasPendingActions(state: GameState, includeSecondAttack = false): boolean {
  return hasAnyPendingPrize(state) ||
    !!state.pendingSelection ||
    (includeSecondAttack && state.turnPhase === 'end' && !!state.festivalDancePendingSecondAttack) ||
    // 雙方都必須有 active 才能結束回合（防守方被擊倒後必須先送新 active）
    state.players[0].active === null ||
    state.players[1].active === null;
}
// <<< v6689-double-attack-end-wait

/**
 * 列出目前行動玩家場上每隻寶可夢可接受哪些進化。
 * 回傳 { fromIid: 場上寶可夢 iid, toIids: 手牌中可進化的卡片 iid[] }[]
 */
export function getEvolvableTargets(
  state: GameState,
  pool: Map<string, Card>
): Array<{ fromIid: string; toIids: string[] }> {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return [];
  // v5.212：祭典樂舞第 2 次招式 pending 期間禁止進化
  if (state.festivalDancePendingSecondAttack
      && state.festivalDancePendingSecondAttack.idx === state.activePlayerIndex) return [];
  const player = state.players[state.activePlayerIndex];

  // v2.264：UI/AI 鏡射 engine 的 cantEvolveThisTurn gate（line 1314）。
  //   缺這層會讓 AI 無限重發 EVOLVE → engine 預設返回原 state → stuck_loop。
  //   sim 抓到的 7 場「青銅鐘多龍 EVOLVE 卡死」根因（青銅鐘｜進化妨礙者 對對手鎖進化）。
  if (player.cantEvolveThisTurn) return [];

  // 手牌中的進化牌（有 evolvesFrom 且非基礎）
  const handEvos = player.hand.filter(inst => {
    const c = pool.get(inst.cardId);
    // v5.342 海豚俠ex｜全能靈魂 — 只能由「全能變身」放上場，不可一般進化 → 手牌不顯示黃框/不可拖曳進化。
    return c?.supertype === 'Pokemon' && c.evolvesFrom && !isAllPowerSoulBlocked(c);
  });
  if (handEvos.length === 0) return [];

  const fieldPokemon: CardInstance[] = [
    ...(player.active ? [player.active] : []),
    ...player.bench,
  ];

  // v2.109/v2.110：活力森林（Stadium）— 雙方的所有【草】寶可夢就算在剛使出的回合也可進化成【草】寶可夢。
  //   v2.110：bypass 不只 justPlaced 也 bypass evolvedThisTurn，允許同回合連鎖進化整條草鏈
  //   （菊草葉→月桂葉→大竺葵 一回合打完）。只要 base/evo 都是草，活力森林 exception 放行。
  // v3.878：UI 端鏡射 EVOLVE handler 的 state.turn > 1 條件，避免第 1 動作回合 UI 黃框誤導玩家。
  //   原 v3.877 只改 engine handler 不夠 — getEvolvableTargets 是手牌黃框 + 場上「進化」標的 UI 來源。
  const stadiumName = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
  const isForest = stadiumName === '活力森林' && state.turn > 1;

  const result: Array<{ fromIid: string; toIids: string[] }> = [];
  // 鬥志戰吼 UI 鏡射（同 EVOLVE handler 邏輯）：base 是勒克貓 + 對手戰鬥場是 ex → bypass
  const oppActiveUI = state.players[1 - state.activePlayerIndex as 0 | 1]?.active;
  const oppActiveCardUI = oppActiveUI ? pool.get(oppActiveUI.cardId) : undefined;
  const oppIsExUI = isPokemonExCard(oppActiveCardUI);   // ⭐v6.403 收斂（與 EVOLVE handler 同一份）
  for (const fp of fieldPokemon) {
    const fpCard = pool.get(fp.cardId);
    if (!fpCard) continue;
    const isFpActive = player.active?.iid === fp.iid;
    // ⭐⭐⭐ v6.257：與 EVOLVE handler **同一支** producer getEvolveTimingBypass
    //   （提升進化 / 刺激進化 / 鬥志戰吼三項）—— 兩端只改一端會變成
    //   「黃框亮著但點了沒反應」或反過來（v6.088 教訓），改成單一 producer 後不可能分岔。
    const _uiBypass = getEvolveTimingBypass(
      state, state.activePlayerIndex as 0 | 1, fp, fpCard, isFpActive, oppIsExUI, pool);
    const hasPushEvolveAbility = _uiBypass.push;
    const hasShellinkBypassUI = _uiBypass.shellink;
    const hasFightingHowlBypass = _uiBypass.fightingHowl;
    // isFirstTurn gate（除了提升進化 / 刺激進化 / 鬥志戰吼 bypass）
    if (state.isFirstTurn && !hasPushEvolveAbility && !hasShellinkBypassUI && !hasFightingHowlBypass) continue;
    // 活力森林 bypass 對 base 的要求：base 是草寶可夢
    // ⭐ v6.207：與 EVOLVE handler 的 vigorousForestException 同一份述詞（兩端必須同 commit）。
    const forestBypassBase = isForest && hasEffectivePokemonType(state, state.activePlayerIndex as 0 | 1, fp, fpCard, pool, 'Grass');
    // 原本的 gate：justPlaced OR evolvedThisTurn 擋。活力森林 / 提升進化 / 刺激進化 / 鬥志戰吼 exception 四者都能豁免
    const baseBlocked = fp.justPlaced || fp.evolvedThisTurn;
    if (baseBlocked && !forestBypassBase && !hasPushEvolveAbility && !hasShellinkBypassUI && !hasFightingHowlBypass) continue;
    const validEvos = handEvos.filter(evo => {
      const ec = pool.get(evo.cardId);
      if (!ec) return false;
      // ⭐⭐⭐ v6.203：與 EVOLVE handler 共用同一份述詞（含虹色DNA 例外）。
      //   兩端必須同 commit，只改一端 = 黃框與實際行為分岔（v6.088 教訓）。
      if (!canEvolveFromHandOnto(state, state.activePlayerIndex as 0 | 1, fp, fpCard, ec, pool)) return false;
      // 若 base 被擋但進到這裡 → 代表 forest / 提升進化 / 刺激進化 / 鬥志戰吼 bypass 成立
      // v3.56：補 !hasFightingHowlBypass — 之前外層 5802 有鬥志戰吼 bypass，但內層 filter
      //        重新檢查 baseBlocked 時漏掉這個例外，導致勒克貓（evolvedThisTurn=true）外層
      //        通過、內層卻把倫琴貓 evo 全濾掉，UI 不顯示進化選項。
      if (baseBlocked && !hasPushEvolveAbility && !hasShellinkBypassUI && !hasFightingHowlBypass && !(forestBypassBase && ec.pokemonType === 'Grass')) return false;
      // v3.821：對手戰鬥場有瞪眼效用 → 有特性且非「火箭隊的」的進化卡不可放置
      //   與 engine EVOLVE handler 同條件 — 不擋 filter 會導致 AI 死迴圈
      // ⭐ v6.228 收斂：改走中央述詞（含全能靈魂，與 handEvos 外層 filter 一致）
      if (getHandPlacementBlockReason(state, state.activePlayerIndex, ec, pool)) return false;
      return true;
    });
    if (validEvos.length > 0) {
      result.push({ fromIid: fp.iid, toIids: validEvos.map(e => e.iid) });
    }
  }
  return result;
}

/**
 * ⭐⭐⭐ v6.257 中央閘：「這隻**場上實體**此刻能不能豁免『進化時序 gate』？」
 *
 * 為什麼需要它：站長回報「勒克貓【MC 245/742】也能在剛使出的回合馬上進化」。
 * 查證（static/cards 台灣官方卡面）：
 *   ・勒克貓 id=18003【M3 026/080・J】abilities=[{ name:'鬥志戰吼', … }]  ← 只有這張印著特性
 *   ・勒克貓 id=16716【MC 245/742・H】abilities=null，只有招式「咬緊」
 *   ・勒克貓 id=10454【SV6 040/101・H】abilities=null，只有招式「咬緊」
 * 舊碼兩處都寫 `card.name === '勒克貓'`（engine.ts EVOLVE handler + getEvolvableTargets），
 * **完全沒有問這張印刷有沒有那個特性** ⇒ 三張同名卡全部拿到鬥志戰吼。
 *
 * 收斂設計（不是「在勒克貓那裡加個 if」）：
 *   1) 三種「特性型」進化時序豁免（提升進化 / 刺激進化 / 鬥志戰吼）全部走這一支，
 *      呼叫端只拿結果、不再各自手刻條件 —— 註解已經三次寫「兩端必須同 commit」
 *      （v6.088 / v6.202 / v6.207 教訓），改成單一 producer 才是真的治本。
 *   2) 每一項都必須經過 v6.196 的中央閘 `hasEffectiveAbilityByInst`，它會
 *      (a) 驗這張**卡**真的印著該特性、(b) 問此刻特性有沒有被消除
 *      （勒克貓 stage=Stage1 ⇒【傳說的熔岩洞】等消除來源打得到它）。
 *
 * ⚠ 效能（Rule 32）：`oppActiveIsEx` 由呼叫端預先算好並放在 `&&` 左邊短路；
 *   `hasEffectiveAbilityByInst` 本身第一件事就是 `card.abilities?.some(...)`，
 *   對「沒有特性的卡」直接 return false、0 配置。EVOLVE handler 原本呼叫
 *   `hasShellinkEvolveBypass` **兩次**（isFirstTurn gate 一次、justPlaced gate 一次），
 *   收斂後只算一次 ⇒ 淨變化為負。量測腳本：scripts/test-v6257-perf.mjs。
 *
 * ⚠ 零行為差異保證（除了勒克貓那一項）：push / shellink 兩項逐字沿用原本兩端的條件。
 */
export function getEvolveTimingBypass(
  state: GameState,
  ownerIdx: 0 | 1,
  inst: CardInstance,
  card: Card,
  isActive: boolean,
  oppActiveIsEx: boolean,
  pool: Map<string, Card>,
): { push: boolean; shellink: boolean; fightingHowl: boolean } {
  // v2.149 提升進化（伊布 SV8a 125）：只有 base 在**戰鬥場**時才 bypass。
  const push = isActive && hasEffectiveAbilityByInst(state, ownerIdx, inst, pool, '提升進化');
  // v2.997 小嘴蝸 / 蓋蓋蟲｜刺激進化（helper 內部 v6.204 已走中央閘）。
  const shellink = hasShellinkEvolveBypass(card, inst, state, ownerIdx, pool);
  // ⭐ v6.257 勒克貓｜鬥志戰吼：卡面「若對手的戰鬥寶可夢為『寶可夢【ex】』，則這隻寶可夢
  //   就算在自己的最初回合或者剛使出的回合，也可進化。」（卡面無位置限制 ⇒ 備戰也算）
  const fightingHowl = oppActiveIsEx
    && hasEffectiveAbilityByInst(state, ownerIdx, inst, pool, '鬥志戰吼');
  return { push, shellink, fightingHowl };
}

/**
 * v2.277 Wave 3：套用「撤退成本修正類特性」（ABILITY_RETREAT_MOD）。
 *
 * 掃描雙方所有場上寶可夢的 abilities，對每個有登錄到 ABILITY_RETREAT_MOD
 * 的特性呼叫 callback，匯總 zero / reduceBy / addBy，按以下順序套用：
 *   1) 任一 zero 來源 → cost 直接歸零
 *   2) cost = max(0, cost - sum(reduceBy))
 *   3) cost += sum(addBy)
 *
 * 套用點：canRetreat（UI 鏡射）+ RETREAT handler（實際扣除），兩處同步呼叫
 * 確保 UI/engine 一致。
 *
 * 注意：本 helper 不檢查 ROCKET_WATCHTOWER（【無】特性無效）/ 可達鴨濕氣
 * （自 KO 特性無效）— 目前登錄到 ABILITY_RETREAT_MOD 的 5 個特性都不屬這兩類。
 * 若未來新增【無】屬寶可夢的撤退特性，需在此 gate。
 */
function applyAbilityRetreatMod(
  state: GameState,
  retreatingInst: CardInstance,
  retreatingCard: Card | undefined,
  retreatingOwnerIdx: 0 | 1,
  pool: Map<string, Card>,
): { zero: boolean; reduce: number; add: number } {
  if (!retreatingCard) return { zero: false, reduce: 0, add: 0 };
  if (ABILITY_RETREAT_MOD.size === 0) return { zero: false, reduce: 0, add: 0 };

  let zero = false;
  let totalReduce = 0;
  let totalAdd = 0;

  const countEnergyHelper = (inst: CardInstance) => {
    // countEnergy 回傳 Map<EnergyType, number>；ABILITY_RETREAT_MOD callback
    // 簽名為 Map<string, number>，TS 上相容（EnergyType 是 string literal union）
    return countEnergy(inst, pool) as unknown as Map<string, number>;
  };

  for (const ownerIdx of [0, 1] as const) {
    const player = state.players[ownerIdx];
    const allInstances: Array<{ inst: CardInstance; position: 'active' | 'bench' }> = [];
    if (player.active) allInstances.push({ inst: player.active, position: 'active' });
    for (const b of player.bench) allInstances.push({ inst: b, position: 'bench' });

    for (const { inst, position } of allInstances) {
      const card = pool.get(inst.cardId);
      if (!card?.abilities) continue;
      // 火箭隊監視塔：【無】寶可夢特性無效
      if (isColorlessAbilityBlocked(state, card, pool)) continue;
      for (const ab of card.abilities) {
        const fn = ABILITY_RETREAT_MOD.get(ab.name);
        if (!fn) continue;
        // v5.648：特性消除收斂——holder 特性被「初始化 / 招式版暗夜羽擊(abilityNullifiedThisTurn) /
        //   passive 振翼髮｜暗夜羽擊 / 黏著束縛」壓制時，撤退費修正失效。原本只擋火箭隊監視塔【無】特性，
        //   漏了 holder-effective → 對手振翼髮暗夜羽擊在戰鬥場時，我方小火龍「一身輕」仍錯誤免撤退（Wilson 回報）。
        if (!isAbilityHolderEffective(state, inst, card, ownerIdx, ab.name, position, pool)) continue;
        // ⭐v6.047：跨方 aura（阿利多斯｜大網、超級水晶燈火靈ex｜咒縛火焰＝對手撤退費 +1）
        //   要過「不受對手特性效果影響」的 gate。Wilson 裁定：化隱卡面逐字寫「不會受到對手的
        //   招式**與特性**的效果的影響」，aura 也是特性的效果。
        //   ⚠kind 必須是 'ability-effect'：【薄霧能量】卡面只寫「招式的效果」，不擋特性 aura
        //     （官方判例佐證同一方向：附薄霧能量仍會被帝牙海獅｜凍結獠牙鎖住招式）。
        //   ⚠只擋跨方；自己場上的特性給自己減撤退費不受此 gate 影響。
        if (ownerIdx !== retreatingOwnerIdx) {
          const _auraGuard = canApplyEffectToTarget(
            state, ownerIdx, retreatingInst, retreatingCard, 'ability-effect', pool, { isBench: false },
          );
          if (_auraGuard.blocked) continue;
        }
        const r = fn({
          holderInst: inst,
          holderCard: card,
          holderPosition: position,
          holderOwnerIdx: ownerIdx,
          retreatingInst,
          retreatingCard,
          retreatingOwnerIdx,
          state,
          pool,
          countEnergy: countEnergyHelper,
        });
        if (r.zero) zero = true;
        if (r.reduceBy) totalReduce += r.reduceBy;
        if (r.addBy) totalAdd += r.addBy;
      }
    }
  }

  // v5.696：回傳原始 {zero,reduce,add} 分量，由 computeActiveRetreatCostFor 統一把 zero 當「免撤退最後覆蓋」處理
  //   （與天空徑線/N的城堡/磁鐵能量/浮遊石一致：撤退歸 0 蓋過咒縛火焰/大網/鼓擊等 +撤退）。
  return { zero, reduce: totalReduce, add: totalAdd };
}

/**
 * v5.082：計算指定玩家戰鬥場寶可夢的「有效撤退費」（不檢查狀態鎖、能量是否足夠）。
 *
 * 與 getRetreatCost 差異：
 *   - getRetreatCost 只看 state.activePlayerIndex（行動玩家）+ 會檢查狀態鎖（睡眠 / 麻痺 / cantRetreat）
 *     並回 null 表示「不能撤退」。
 *   - computeActiveRetreatCostFor 接受任一 playerIdx + 永遠回數字（即使該玩家 active 沒撤退費也回 0）。
 *
 * 用途：傷害計算需要「對手撤退所需能量」(超級水晶燈火靈ex|幻影迷宮)。
 *
 * 套用所有撤退費修正（與 getRetreatCost 完全鏡射）：
 *   1. base retreatCost.length
 *   2. TOOL_RETREAT_MOD（氣球 / 緊急滑板 等；阻礙之塔失效）
 *   3. TOOL_BOTH_SIDES_RETREAT_PLUS（重力之玉）— 雙方 active 任一帶就 +1
 *   4. 天空徑線（拉帝亞斯ex）— 自己場上基礎寶可夢免費撤退
 *   5. N的城堡 / 樂園度假地 競技場
 *   6. SPECIAL_ENERGY_RETREAT_MOD（磁鐵【鋼】能量）
 *   7. ABILITY_RETREAT_MOD（咒縛之炎 / 一身輕 / 溶化流動 / 鋼之橋 / 森林秘道 / 大網）
 *
 * 改動本函式時務必同步 getRetreatCost（L7081）— 兩處邏輯必須一致。
 */
/**
 * v6.136 對「剛被擊倒、已離開戰鬥場」的那隻寶可夢，計算它**昏厥當下**的有效撤退費。
 *
 * 用途：沉重接力棒卡面「附有這張卡的**【撤退】所需的能量為4個**的寶可夢，在戰鬥場上
 *   受到對手的寶可夢招式的傷害而【昏厥】時…」——判定條件需要那一瞬間的撤退費。
 *
 * ⚠ 為什麼不能直接呼叫 computeActiveRetreatCostFor：
 *   `fireDefenderOnKO` 被呼叫時，防守方的 `active` **已經被設成 null**
 *   （effects.ts 的中央 KO 結算是「先 newDefender.active = null，再 fireDefenderOnKO」），
 *   直接呼叫會命中 `if (!player.active) return 0` → 恆回 0 → 條件永遠不成立。
 *
 * 做法：把 koInst 暫時放回 active，再走**同一支**中央函式 —— 不複製任何修正邏輯，
 *   氣球／緊急滑板／重力之玉／天空徑線／N的城堡／樂園度假地／磁鐵【鋼】能量／
 *   特性類（咒縛火焰・大網・一身輕…）／鼓擊 全部自動一致。
 *
 * 官方裁定（PTCG RULES）：附有 **3 張「重力之玉」**（撤退費各 +1）與「沉重接力棒」的
 *   普隆隆姆ex 受對手招式傷害昏厥時 → **可以**發動沉重接力棒。
 *   ⇒ 判定基準是「**當下的有效撤退費**（含所有增減修正）」，不是卡面印刷值。
 */
export function computeRetreatCostForKOedActive(
  state: GameState,
  playerIdx: 0 | 1,
  koInst: CardInstance,
  pool: Map<string, Card>,
): number {
  const players = [...state.players] as [PlayerState, PlayerState];
  players[playerIdx] = { ...players[playerIdx], active: koInst };
  return computeActiveRetreatCostFor({ ...state, players }, playerIdx, pool);
}

export function computeActiveRetreatCostFor(
  state: GameState,
  playerIdx: 0 | 1,
  pool: Map<string, Card>,
): number {
  const player = state.players[playerIdx];
  if (!player.active) return 0;
  const card = pool.get(player.active.cardId);
  const baseCost = card?.retreatCost?.length ?? 0;
  // v5.696 收斂：所有「撤退歸 0 / 免撤退」效果(道具/能量/特性zero、天空徑線、N的城堡)統一收成
  //   freeRetreat 旗標，於最後硬覆蓋——蓋過咒縛火焰/大網/重力之玉/鼓擊等 +撤退(Wilson 裁定:撤退0為最後覆蓋)。
  //   reduce/add 分別累加，最後 cost = max(0, base + add - reduce)(單一 floor)；freeRetreat → 0。
  let freeRetreat = false;
  let reduce = 0;
  let add = 0;
  const toolsJammedCanR = isToolsJammed(state, pool);
  // TOOL_RETREAT_MOD（多重轉接 iterate 所有道具）
  if (!toolsJammedCanR && card) {
    for (const t of getAllAttachedTools(player.active)) {
      const tool = pool.get(t.cardId);
      if (!tool) continue;
      const mod = TOOL_RETREAT_MOD.get(tool.name);
      if (!mod) continue;
      const r = mod(card, player.active, getEffectiveHP(player.active, pool, state));
      if (r.zero) freeRetreat = true;
      else if (r.reduceBy) reduce += r.reduceBy;
    }
  }
  // 重力之玉：每張獨立貢獻 +1（卡面「附有這張卡的寶可夢…」每張卡獨立計算）
  // v5.086：原 `boolean || boolean → +1` 違反卡面 — 雙方各 1 張應 +2。改 per-instance count 累加。
  const opp = state.players[(1 - playerIdx) as 0 | 1];
  let gravityCountC = 0;
  if (!toolsJammedCanR) {
    if (player.active) {
      for (const t of getAllAttachedTools(player.active)) {
        if (TOOL_BOTH_SIDES_RETREAT_PLUS.has(pool.get(t.cardId)?.name ?? '')) gravityCountC++;
      }
    }
    if (opp.active) {
      for (const t of getAllAttachedTools(opp.active)) {
        if (TOOL_BOTH_SIDES_RETREAT_PLUS.has(pool.get(t.cardId)?.name ?? '')) gravityCountC++;
      }
    }
  }
  add += gravityCountC;
  // 天空徑線 / 棉花搬運（v5.472：holder 須特性有效，被初始化等消除則失效）
  //   v6.070：改由 FREE_RETREAT_BASIC_ABILITY_NAMES 集合驅動（原本硬編單一字串 '天空徑線'，
  //   M6 七夕青鳥｜棉花搬運 卡面逐字相同）。新增同措辭卡只要進集合即可，不必改本函式。
  const skyIdxC = playerIdx as 0 | 1;
  const hasSkyPath = [
    ...(player.active ? [{ c: player.active, loc: 'active' as const }] : []),
    ...player.bench.map(c => ({ c, loc: 'bench' as const })),
  ].some(({ c, loc }) => {
    const cc = pool.get(c.cardId);
    const abName = cc?.abilities?.find(a => FREE_RETREAT_BASIC_ABILITY_NAMES.has(a.name))?.name;
    if (!abName) return false;
    return isAbilityHolderEffective(state, c, cc, skyIdxC, abName, loc, pool);
  });
  if (hasSkyPath && isBasicPokemonCard(card)) freeRetreat = true;
  // 競技場
  const stadiumNameCR = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
  // 注意：N的城堡「撤退所需能量全部消除」改為最後硬覆蓋(見函式結尾)，蓋過 +撤退效果，故不在此設 0。
  if (stadiumNameCR === '樂園度假地' && card?.name === '可達鴨') reduce += 1;
  // SPECIAL_ENERGY_RETREAT_MOD（磁鐵【鋼】能量）
  if (card) {
    // >>> v6402-retreat-mod-ctx
    // ⭐v6.402：磁鐵【鋼】能量的 holder gate 改問場上有效屬性（中央 ctx）。
    //   ⚠ ctx 在**迴圈外**算一次 —— 它與「是哪一張能量」無關，放進迴圈會讓每張能量
    //     重跑一次全場特性掃描（審查 Y5）。
    const _v6402RetreatCtx = specialEnergyHolderCtx(state, playerIdx, player.active, pool);
    // <<< v6402-retreat-mod-ctx
    for (const e of player.active.energyAttached) {
      const ec = pool.get(e.cardId);
      if (!ec) continue;
      const fn = SPECIAL_ENERGY_RETREAT_MOD.get(ec.name);
      if (!fn) continue;
      const r = fn(card, player.active, _v6402RetreatCtx);
      if (r.zero) freeRetreat = true;
      else if (r.reduceBy) reduce += r.reduceBy;
    }
  }
  // ABILITY_RETREAT_MOD（咒縛之炎、一身輕、溶化流動、鋼之橋、森林秘道、大網）
  if (player.active) {
    const am = applyAbilityRetreatMod(state, player.active, card, playerIdx, pool);
    if (am.zero) freeRetreat = true;
    reduce += am.reduce;
    add += am.add;
  }
  // v5.473：鼓擊 — 撤退費 +N（retreatCostIncreaseThisTurn）。原只在 RETREAT handler，本中央函式
  //   與 getRetreatCost 漏 → UI 顯示 + 幻影迷宮傷害漏算鼓擊（重複實作的既存分歧）。收斂進中央。
  if (player.active.retreatCostIncreaseThisTurn && player.active.retreatCostIncreaseThisTurn > 0) {
    add += player.active.retreatCostIncreaseThisTurn;
  }
  // v5.371/v5.537：「撤退所需能量全部消除」型 — 最後硬覆蓋，蓋過咒縛火焰/鼓擊/重力之玉/災禍荒野等 +撤退效果
  //   （Wilson 裁定 + 官方判例）。天空徑線(自己場上基礎寶可夢) / N的城堡(N的寶可夢) 同類，都在這裡硬歸 0。
  if (stadiumNameCR === 'N的城堡' && card?.name?.startsWith('N的')) freeRetreat = true;
  // v5.871 修：官方規則撤退費「增減效果全部套用後，結果<0 才歸 0」＝單一 floor，
  //   不是「先 reduce floor 再 add」。原 max(0, base-reduce)+add 在 reduce>base 時把超出的
  //   減免浪費掉(玩家回報:九尾 retreat1 + 氣球-2 + 對手2隻咒縛火焰+2,原算 max(0,1-2)+2=2,
  //   正解 max(0,1+2-2)=1)。freeRetreat(撤退歸0)仍為最後硬覆蓋。
  let cost = Math.max(0, baseCost + add - reduce);
  if (freeRetreat) cost = 0;
  return cost;
}

/**
 * 目前行動玩家是否可以撤退出場寶可夢。
 */
export function getRetreatCost(state: GameState, pool: Map<string, Card>): number | null {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return null;
  const player = state.players[state.activePlayerIndex];
  if (player.retreatedThisTurn || !player.active || player.bench.length === 0) return null;
  // 睡眠和麻痺時無法撤退（PTCG 規則）
  // v5.075 防禦註解：根據官方規則 https://asia.pokemon-card.com/tw/rules/howtoplay/basic_rules07/
  //   只有【睡眠】跟【麻痺】禁止撤退。【混亂】【中毒】【灼傷】皆可撤退。
  //   若玩家回報「混亂無法撤退」幾乎都是搞混以下兩種：
  //     (a)「強勁磁場」(自爆磁怪) 等招式同時加混亂 + cantRetreatNextTurn → 真正擋鎖在 cantRetreatNextTurn
  //     (b) 能量不足以付撤退費 → getRetreatBlockReason 會顯示「能量不足」
  if (player.active.status === 'asleep' || player.active.status === 'paralyzed') return null;
  // v3.37：「下個對手回合無法撤退」(cantRetreatNextTurn) — 鏡射 RETREAT handler L1870 的擋鎖。
  // 設此旗標的招式（懶人獺 悠哉、束縛纏繞、鬼盜衝撞 等）會讓擁有者下回合開始時無法撤退；
  // 之前只在 RETREAT handler 擋，UI 仍顯示按鈕但點下去無反應，造成玩家以為 bug。
  if (player.active.cantRetreatNextTurn) return null;
  // v2.174 霍米加的演奏：自己的中毒寶可夢本回合無法撤退
  if (homikaPoisonRetreatLocked(state, state.activePlayerIndex as 0 | 1, pool)) return null;   // ⭐v6.532 中央判準（含緊張感等免疫）
  // v5.473：撤退費收斂——狀態鎖 guard 留在本函式，數值計算全委派中央 computeActiveRetreatCostFor。
  return computeActiveRetreatCostFor(state, state.activePlayerIndex, pool);
}

export function canRetreat(state: GameState, pool: Map<string, Card>): boolean {
  // v5.738：收斂為「getRetreatBlockReason 回 null 才可撤退」——單一真實來源,徹底消除前端
  //   撤退鈕(canRetreat)與規則描述/引擎 RETREAT handler 不一致。
  //   原 canRetreat 漏查【麻痺/睡眠】【cantRetreatNextTurn】【中毒禁撤退(霍米加)】【已撤退】等
  //   (只查 fossil/祭典/能量)→ 玩家回報「龍王蠍 危害之尾 麻痺對手後對手撤退鈕仍可按」(引擎其實會
  //   擋,但 UI 仍顯示鈕=誤導)。getRetreatBlockReason 已涵蓋全部規則,直接鏡射避免日後再漂移。
  return getRetreatBlockReason(state, pool) === null;
}

/**
 * v3.37：診斷用 — 回傳「為何當前無法撤退」的中文短描述。
 * 回 null 表示可撤退。UI 在 disabled 撤退按鈕的 title 顯示，幫玩家看出 bug 還是規則限制。
 *
 * 規則優先順序與 getRetreatCost / canRetreat 完全鏡射，
 * 改動其中一個務必同步調整這個函式（否則 UI tooltip 與實際行為不一致）。
 */
export function getRetreatBlockReason(state: GameState, pool: Map<string, Card>): string | null {
  if (state.phase !== 'playing') return '對戰未進行中';
  if (state.turnPhase !== 'main') return '當前不在主階段（無法撤退）';
  // >>> v6689-double-attack-retreat
  if (state.festivalDancePendingSecondAttack) return '第 2 次招式期間無法撤退';
  // <<< v6689-double-attack-retreat
  const player = state.players[state.activePlayerIndex];
  if (!player.active) return '尚未派出戰鬥場寶可夢';
  if (player.active.fossilOnField) return '化石無法撤退（化石不是寶可夢）';
  if (player.bench.length === 0) return '備戰區無寶可夢可換上';
  if (player.retreatedThisTurn) return '本回合已撤退過（PTCG 規則：每回合僅一次撤退）';
  if (player.active.status === 'asleep') return '戰鬥場寶可夢睡眠中（PTCG 規則：無法撤退）';
  if (player.active.status === 'paralyzed') return '戰鬥場寶可夢麻痺中（PTCG 規則：無法撤退）';
  if (player.active.cantRetreatNextTurn) return '對手招式效果鎖定撤退（懶人獺 悠哉 / 束縛 / 鬼盜衝撞 等）';
  if (homikaPoisonRetreatLocked(state, state.activePlayerIndex as 0 | 1, pool)) {   // ⭐v6.532 中央判準（含緊張感等免疫）
    return '霍米加的演奏：本回合中毒的戰鬥場寶可夢無法撤退';
  }
  // 計算能量是否足夠（重用 getRetreatCost 的 cost 與 canRetreat 的能量比對）
  const cost = getRetreatCost(state, pool);
  if (cost === null) return '無法計算撤退費（未知原因 — 請回報）';
  const have = totalEnergyUnits(player.active.energyAttached, pool, state, state.activePlayerIndex, player.active);
  if (have < cost) return `能量不足（撤退需 ${cost} 顆，現有 ${have} 顆）`;
  return null;
}

/**
 * 列出手牌中可打出的訓練家牌 iid（考慮支援者限制）。
 */
export function getPlayableTrainers(state: GameState, pool: Map<string, Card>): string[] {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return [];
  if (state.pendingSelection) return [];
  // v5.212：祭典樂舞第 2 次招式 pending 期間禁止使用 trainer 卡（支援者/物品/道具/場地）
  if (state.festivalDancePendingSecondAttack
      && state.festivalDancePendingSecondAttack.idx === state.activePlayerIndex) return [];
  const player = state.players[state.activePlayerIndex];
  return player.hand
    .filter(inst => {
      const c = pool.get(inst.cardId);
      if (!c) return false;
      const isTool = c.supertype === 'Trainer' && c.subtype === 'PokemonTool';
      const isTrainer = c.supertype === 'Trainer';
      if (!isTool && !isTrainer) return false;
      if (c.subtype === 'Supporter' && player.supporterPlayedThisTurn) return false;
      // 先攻玩家第一回合禁用支援者（卡面「先攻最初回合也可使用」bypass）
      if (
        c.subtype === 'Supporter' &&
        state.isFirstTurn &&
        state.activePlayerIndex === state.firstPlayerIdx &&
        !canPlaySupporterOnFirstTurn(c)
      ) return false;
      // ⭐v6360-stadium-legality-hoist：「每回合 1 張」與「同名不可覆蓋」改問中央述詞 ——
      //   與 PLAY_TRAINER handler **同一份**判準（Rule 38），而 handler 端排在擲幣之前。
      //   （原本這裡與 handler 各留一份鏡射，handler 那份還排在擲幣閘的後面。）
      if (stadiumPlacementBlock(state, state.activePlayerIndex, c, pool).blocked) return false;   // ⭐v6360-stadium-legality-hoist
      // Wave 43 fix：玩家級物品/支援者鎖也要在可用清單裡濾掉（否則 AI 會挑到被鎖的卡、engine 靜默 no-op → AI 當機）
      if (c.subtype === 'Item' && player.cantPlayItemThisTurn) return false;
      if (c.subtype === 'Supporter' && player.cantPlaySupporterThisTurn) return false;
      // v3.82 fix：對手戰鬥場特性鎖也要在 filter 階段擋下（同樣 AI 死迴圈問題）
      //   - 胖嘟嘟ex｜海之詛咒：對手物品 + 寶可夢道具 鎖
      //   - 大王銅象｜爆大身軀：對手競技場鎖
      //   原本只有 engine.ts PLAY_TRAINER handler 在 line 2292-2301 擋 → 不夠
      //   AI 看不到濾過的清單會反覆挑到被鎖的卡 → engine 退回 → 死迴圈
      if ((c.subtype === 'Item' || c.subtype === 'PokemonTool')
          && isOppItemPlayBlocked(state, state.activePlayerIndex, pool)) return false;
      // v6.059：傳說競技場未實裝 → filter 端同步擋掉（否則手牌會亮框、AI 會反覆挑到被 engine 退回的卡）
      // v6.066：未實裝的訓練家卡在手牌就不亮框（也避免 AI 反覆挑到被 engine 退回的卡）
      if (isTrainerPendingImplementation(c.name, c.subtype)) return false;
      if (c.subtype === 'Stadium' && isStadiumPendingImplementation(c.name)) return false;
      // v6.084「兩張合一」競技場：手牌沒湊到兩張就不亮框（與 PLAY_TRAINER handler 同一述詞）
      if (c.subtype === 'Stadium' && isTwoCardStadiumName(c.name)
          && !canPlayTwoCardStadium(state.players[state.activePlayerIndex].hand, inst.cardId)) return false;
      if (c.subtype === 'Stadium' && state.players[state.activePlayerIndex].cantPlayStadiumThisTurn) return false;
      if (c.subtype === 'Stadium' && isOppStadiumPlayBlocked(state, state.activePlayerIndex, pool)) return false;
      // v2.362 班基拉斯｜威迫目光 — 對手戰鬥場有此特性時，物品卡不可打出
      // v5.222：改用 hasAbilityOnActive helper (Rule 18)
      if (c.subtype === 'Item'
          && hasAbilityOnActive(state, (1 - state.activePlayerIndex) as 0 | 1, pool, '威迫目光')) {
        return false;
      }
      // v2.322：蓋諾賽克特｜ACE消弭 — 對手有附道具的蓋諾賽克特時，不能打 ACE SPEC
      if (c.tags?.includes('ACE SPEC') && isAceCancelActive(state, state.activePlayerIndex, pool)) return false;
      // 義務性檢查：缺合法目標的卡不可打出
      if (!canPlayTrainer(c.name, state, state.activePlayerIndex, pool)) return false;
      return true;
    })
    .map(inst => inst.iid);
}

/**
 * 列出手牌中可打出到備戰區的基礎寶可夢 iid。
 */
export function getPlayableBasics(state: GameState, pool: Map<string, Card>): string[] {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return [];
  if (state.pendingSelection) return [];
  // v5.212：祭典樂舞第 2 次招式 pending 期間禁止放基礎寶可夢到備戰
  if (state.festivalDancePendingSecondAttack
      && state.festivalDancePendingSecondAttack.idx === state.activePlayerIndex) return [];
  const player = state.players[state.activePlayerIndex];
  // v2.136 零之大空洞：場上有太晶寶可夢時上限可達 8
  if (player.bench.length >= getBenchLimit(state, state.activePlayerIndex, pool)) return [];
  return player.hand
    .filter(inst => {
      const c = pool.get(inst.cardId);
      if (!isBasicPokemonCard(c)) return false;
      // v3.821：對手戰鬥場有瞪眼效用 → 有特性且非「火箭隊的」的基礎不可放置
      //   與 engine PLAY_BASIC handler 同條件 — 不擋 filter 會導致 AI 死迴圈
      // ⭐ v6.228 收斂：改走中央述詞（含全能靈魂，對基礎卡屬防呆）
      if (getHandPlacementBlockReason(state, state.activePlayerIndex, c, pool)) return false;
      return true;
    })
    .map(inst => inst.iid);
}

/**
 * v2.189：列出手牌中可作為基礎寶可夢上場的「化石 Item」。
 * 走 PLAY_FOSSIL action（不走 PLAY_TRAINER），UI 拖曳到備戰格時觸發。
 */
export function getPlayableFossils(state: GameState, pool: Map<string, Card>): string[] {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return [];
  // v5.212：祭典樂舞第 2 次招式 pending 期間禁止放化石
  if (state.festivalDancePendingSecondAttack
      && state.festivalDancePendingSecondAttack.idx === state.activePlayerIndex) return [];
  if (state.pendingSelection) return [];
  const aIdx = state.activePlayerIndex;
  const player = state.players[aIdx];
  if (player.bench.length >= getBenchLimit(state, aIdx, pool)) return [];
  // v4.936：化石卡是 Item — UI/AI filter 必須與 PLAY_FOSSIL handler 同 gate
  //   （否則 AI 一直選化石被退回 → 死迴圈；UI 也會顯示無效拖拽提示）
  //   a. attacker.cantPlayItemThisTurn — 含羞苞癢癢花粉 / 吼叫尾ex / 電蜘蛛ex 等鎖
  if (player.cantPlayItemThisTurn) return [];
  //   b. 對手戰鬥場 威迫目光（班基拉斯特性）— 未被消除時擋 Item
  //   v5.222：改用 hasAbilityOnActive helper (Rule 18)
  if (hasAbilityOnActive(state, (1 - aIdx) as 0 | 1, pool, '威迫目光')) return [];
  //   c. v3.821：對手戰鬥場 海之詛咒（胖嘟嘟ex特性）— 鎖物品
  if (isOppItemPlayBlocked(state, aIdx, pool)) return [];
  return player.hand
    .filter(inst => isFossilItemCard(pool.get(inst.cardId)))
    .map(inst => inst.iid);
}

/**
 * 列出目前行動玩家場上可使用的主動特性。
 * 回傳 { iid, abilityIndex, pokemonName, abilityName }[]
 */
export function getUsableAbilities(
  state: GameState,
  pool: Map<string, Card>
): Array<{ iid: string; abilityIndex: number; pokemonName: string; abilityName: string }> {
  if (state.phase !== 'playing' || state.turnPhase !== 'main') return [];
  if (state.pendingSelection) return [];
  // v5.212：祭典樂舞第 2 次招式 pending 期間禁止使用特性
  if (state.festivalDancePendingSecondAttack
      && state.festivalDancePendingSecondAttack.idx === state.activePlayerIndex) return [];
  const player = state.players[state.activePlayerIndex];
  const allPokes: CardInstance[] = [
    ...(player.active ? [player.active] : []),
    ...player.bench,
  ];
  const result: Array<{ iid: string; abilityIndex: number; pokemonName: string; abilityName: string }> = [];
  for (const pk of allPokes) {
    // 不限次數特性（如烈火亂舞）即使 abilityUsedThisTurn 也繼續顯示
    if (pk.abilityUsedThisTurn) {
      const card = pool.get(pk.cardId);
      const hasUnlimited = card?.abilities?.some((ab, i) =>
        UNLIMITED_USE_ABILITY_NAMES.has(ab.name) && hasAbilityFn(card.name, ab.name, i)
      );
      if (!hasUnlimited) continue;
    }
    const card = pool.get(pk.cardId);
    if (!card?.abilities) continue;
    // v2.362 振翼髮｜暗夜羽擊：特性被消除的寶可夢不列入可用清單
    if (pk.abilityNullifiedThisTurn) continue;
    // 火箭隊的監視塔：【無】屬寶可夢的特性全部消除
    if (isColorlessAbilityBlocked(state, card, pool)) continue;
    // v3.01 Wave 3 — 振翼髮｜暗夜羽擊（passive）/ 海兔獸｜黏著束縛 location 標識
    const pkLocation: 'active' | 'bench' = state.players[state.activePlayerIndex].active?.iid === pk.iid ? 'active' : 'bench';
    card.abilities.forEach((ab, abIdx) => {
      // v3.01 Wave 3 — 暗夜羽擊（passive）/ 黏著束縛 特性消除：被消除的特性不列入清單
      if (isAbilityNullifiedByPassive(state, state.activePlayerIndex, pk, card, ab.name, pkLocation, pool)) return;
      // ⭐ v6.088：與 USE_ABILITY handler 同一個中央述詞（涵蓋傳說的熔岩洞等所有消除來源）。
      //   兩端必須同 commit —— 只改一端會變成「按鈕亮著但點了沒反應」或反過來。
      if (!isAbilityHolderEffective(state, pk, card, state.activePlayerIndex as 0 | 1, ab.name, pkLocation, pool)) return;
      // 只列出在 ABILITY_EFFECTS 中有登錄的主動特性
      // v4.4995：用 helper（by-name 優先 fallback by-index）
      if (!hasAbilityFn(card.name, ab.name, abIdx)) return;
      // >>> v6489-passive-ability-no-button
      // ⭐v6.489（站長回報：狙擊手之眼是被動，不該有發動按鈕）：卡面沒有「可使用」字樣 ⇒ 被動特性 ⇒ 不給按鈕。
      //   有註冊 regA 不代表能按（早年為了稽核命中替被動特性註冊過 noop regA）。
      //   USE_ABILITY 以本清單為準（v6.181），所以這一行同時擋住按鈕與後端。
      if (!isManuallyActivatableAbilityText(ab.effect)) return;
      // <<< v6489-passive-ability-no-button
      // ⭐v6.771（站長 2026-12-27 判定第 6 題）：牌庫 0 張／抽不到牌 ⇒ 不能使用。所有特性只問這一份（usable-gates ABILITY_DECK_GATE）
      if (!abilityDeckUsable(state, state.activePlayerIndex as 0 | 1, ab.name)) return;
      // v2.320：已改為自動提示的特性，不在手動清單中顯示
      if (ON_PLAY_FROM_HAND_ABILITIES.has(ab.name) || ON_EVOLVE_FROM_HAND_ABILITIES.has(ab.name)) return;
      // v4.498：ON_RETREAT_TO_BENCH 類特性（海豚俠 全能變身 / 鋼炮臂蝦 返回重載）
      //   卡面：「從戰鬥場回到備戰區時，可使用 1 次」— 只能透過撤退觸發 modal（v3.05 ask… hook）
      //   不該出現在手動「使用特性」清單中，避免玩家在 active 位誤點。
      if (ON_RETREAT_TO_BENCH_ABILITIES.has(ab.name)) return;
      // >>> v6494-promote-no-button
      // ⭐v6.494 站長裁定 3：「從備戰區放置於戰鬥場時，可使用1次」（振翅高飛／金屬之路／潔淨支援…）
      //   只在放置的當下詢問（tryPromptPromoteActive），錯過就不能用 ⇒ 不給手動按鈕；
      //   USE_ABILITY 以本清單為準，所以後端同時擋下。原本的 movedToActiveThisTurn＋資源 gate
      //   搬到 effects.promoteAbilityReady（詢問端）。
      if (isPromoteTriggerAbility(ab.name)) return;
      // <<< v6494-promote-no-button
      // v4.4995：怨影使者已實裝（regAByName）+ 用 by-name dispatch — 不再撞 key
      // v4.76 修正（Rule 15 違反）：卡面「在這個回合，若從手牌使出了『阿杏的秘招』，則在自己的回合時可使用 1 次」
      //   **沒寫戰鬥場限制**。原 v4.4995 腦補加了 active gate，導致叉字蝠在備戰位時按鈕消失。
      //   PTCG 規則：特性可在 active 或 bench 使用，除非卡面明確限定。
      //   gate: 牌庫不空 + akyoSecretPlayedThisTurn flag = true（不限位置）
      if (ab.name === '怨影使者') {
        if (!player.akyoSecretPlayedThisTurn) return;  // 本回合需打過阿杏的秘招
      }
      // v5.519 土龍節節｜逃跑抽出 — 官方 Q&A：牌庫為 0 時不能使用（需先抽 3 張）→ 不列入可用清單。
      // >>> v6519-deep-sea-draw-gate
      // ⭐v6.519 胖嘟嘟｜深海抽出 — 官方 Q&A（深淵之瞳）：牌庫為 0 張時不可以使用 ⇒ 不列入可用清單
      //   （特性函式裡才擋的話，USE_ABILITY 會先蓋「本回合已用」再執行，次數照樣被吃掉）。
      // <<< v6519-deep-sea-draw-gate
      // >>> v6347-ability-gates
      // ⭐v6.347 M6a 三神鳥（火焰鳥｜燃燒羽擊／急凍鳥｜嚴寒羽擊／閃電鳥｜濺射羽擊）
      //   卡面前提：「若自己的場上有『X』『Y』」＋「從自己的手牌選擇1張『基本【Z】能量』卡」。
      //   ⚠ 與卡檔的 regAByName 問**同一支**中央述詞（effects.m6aWingAbilityReady），
      //     不在這裡另寫一份條件（v6.131：兩份條件遲早分岔 → 按鈕亮著卻沒反應／能用卻按不下去）。
      if (isM6aWingAbility(ab.name)
          && !m6aWingAbilityReady(state, state.activePlayerIndex as 0 | 1, ab.name, pool).ok) return;
      // ⭐v6.347 彩粉蝶｜指引之舞 — 牌庫為空時整個效果無事可做（同 頸傘發電／惡棍衝天 v6.132 裁定；
      //   只判**張數**這個公開資訊，不掃牌庫內容）。
      // （v6.494：指引之舞 的牌庫 gate 收斂到下方中央 coinAbilityHeadsHasTarget）
      // ⭐v6.347 索爾迦雷歐｜日出 — 卡面「若這隻寶可夢**在備戰區**，則…可使用1次」＋牌庫非空。
      if (ab.name === '日出') {
        if (player.active?.iid === pk.iid) return;   // 在戰鬥場不可使用
      }
      // <<< v6347-ability-gates
      // >>> v6672-ability-gates
      // ⭐v6.672 M7 主動特性的使用條件（判準①：條件不成立／效果完全無法執行 ⇒ 不給按鈕；USE_ABILITY 以本清單為準）
      // 大食花｜酸液陷阱「若場上有自己的競技場卡，則在自己的回合時可使用1次。將對手的戰鬥寶可夢【中毒】與【灼傷】。」
      //   ⚠「自己的競技場卡」＝自己打出的那張（activeStadiumOwnerIdx）；對手已經同時中毒＋灼傷 ⇒ 無事可做（站長 v6.132 裁定同型）。
      if (ab.name === '酸液陷阱') {
        if (!state.activeStadium || state.activeStadiumOwnerIdx !== state.activePlayerIndex) return;
        const oppA = state.players[(1 - state.activePlayerIndex) as 0 | 1].active;
        if (!oppA) return;
        if (hasStatusInAnySlot(oppA, 'poisoned') && hasStatusInAnySlot(oppA, 'burned')) return;
      }
      // 列陣兵｜團結之陣「若這隻寶可夢在戰鬥場上…從牌庫附給自己的所有名稱中有『列陣兵』的備戰寶可夢各1張『基本【鬥】能量』卡。」
      //   ⚠ 牌庫內容是隱藏資訊 ⇒ 只看張數；備戰沒有名稱含「列陣兵」的寶可夢 ⇒ 沒有對象。
      if (ab.name === '團結之陣') {
        if (player.active?.iid !== pk.iid) return;
        if (!player.bench.some(b => (pool.get(b.cardId)?.name ?? '').includes('列陣兵'))) return;
      }
      // 超級路卡利歐Zex｜波導探求者「若這隻寶可夢在戰鬥場上，則在自己的回合時可使用1次。從自己的牌庫選擇1張支援者卡…」
      if (ab.name === '波導探求者') {
        if (player.active?.iid !== pk.iid) return;
      }
      // 貓老大｜招財進寶「若自己的場上有2隻以上持有招式『聚寶功』的寶可夢，則在自己的回合時可使用1次。從自己的牌庫抽出2張卡。」
      //   ⚠「持有招式」＝卡面印刷的招式（同 古空棘魚 的官方定義：道具／特性給的招式不算持有）。
      if (ab.name === '招財進寶') {
        const holders = allPokes.filter(c => pool.get(c.cardId)?.attacks?.some(a => a.name === '聚寶功')).length;
        if (holders < 2) return;
      }
      // <<< v6672-ability-gates
      // v4.4996：4 組撞 key 卡的另一個 ability — 都是 passive HP 修飾或未實裝，不該顯示「使用特性」按鈕
      //   - 生機森巴 (樂天河童 SV9/MC) — passive +40 HP，自動套用 getEffectiveHP
      //   - 雜草魂 (怖納噬草 SV8a) — passive 對手獎賞×50 HP，自動套用
      //   - 厚脂肪 (白海獅 M2) — v5.294 已實裝 (PASSIVE_DAMAGE_REDUCE_BY_ATTACKER)
      //   - 飢餓衝刺 (莫魯貝可 SV8a) — v5.297 已實裝 (ABILITY_RETREAT_MOD)
      //   regAByName 用 ability name 分流後，這些 ability 走 by-name 沒命中也不會 fallback 跑錯邏輯
      //   （另一個 ability name 的 regA 已遷移到 regAByName，by-index fallback 已不再有衝突 fn）
      // v5.294/v5.297 拿掉 '厚脂肪'/'飢餓衝刺' (兩者都已實裝為 passive, 不需特性按鈕)
      if (ab.name === '生機森巴' || ab.name === '雜草魂') return;
      // v4.4997：audit 補 11 個缺 gate 的特性 — 條件不符時不顯示「使用特性」按鈕（玩家規則）
      // ──────────────────────────────────────────────────────────────────────
      // P0：白海獅 | 沖刷 — 戰鬥場 + 備戰有【水】能量
      // v4.962：name 含【水】fallback — 基本【水】能量的 pokemonType 為 null
      //   (scraper 留空，type 從卡名推斷)，strict pokemonType==='Water' 會誤判。
      if (ab.name === '沖刷') {
        if (!player.active) return;
        // v5.702：host-aware energyProvidesType（與發動 handler 一致）→ 古舊/稜鏡(Basic)等視為水的特殊能量也算
        const hasWaterOnBench = player.bench.some(b =>
          b.energyAttached.some(e => energyProvidesType(b, e, 'Water', pool)));
        if (!hasWaterOnBench) return;
      }
      // P0：瑪力露麗ex | 收集泡泡 — v4.4998 修正：卡面沒要求 active 是瑪力露麗ex
      //   持有者不限位置（active 或 bench），場上其他寶可夢身上有能量即可
      if (ab.name === '收集泡泡') {
        const others = [
          ...(player.active && player.active.iid !== pk.iid ? [player.active] : []),
          ...player.bench.filter(b => b.iid !== pk.iid),
        ];
        if (!others.some(c => c.energyAttached.length > 0)) return;
      }
      // P0：青木的樹枕尾熊 | 無力充能 — 持有者在備戰 + 戰鬥場是「青木的」+ 手牌有能量
      if (ab.name === '無力充能') {
        if (player.active?.iid === pk.iid) return;  // 必須在備戰
        if (!player.active) return;
        const activeName = pool.get(player.active.cardId)?.name ?? '';
        if (!activeName.startsWith('青木的')) return;
        if (!player.hand.some(c => pool.get(c.cardId)?.supertype === 'Energy')) return;
      }
      // （v6.494：金屬之路的按鈕 gate 已移除 —— 上場時特性不給按鈕，資源 gate 在 effects.promoteAbilityReady）
      // P0：麻麻鰻 | 電氣發電機 — 棄牌區有基本【雷】+ 備戰非空
      if (ab.name === '電氣發電機') {
        const hasBasicLight = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Lightning');
        });
        if (!hasBasicLight) return;
        if (player.bench.length === 0) return;
      }
      // P0：阿響的鳳王ex | 金色火焰 — 手牌有基本【火】+ 備戰有「阿響的」
      if (ab.name === '金色火焰') {
        const hasFireE = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && isBasicEnergyOfType(cc, 'Fire');
        });
        if (!hasFireE) return;
        const hasAyanoBench = player.bench.some(c => (pool.get(c.cardId)?.name ?? '').startsWith('阿響的'));
        if (!hasAyanoBench) return;
      }
      // P1：妖火紅狐 | 閃焰魔法 — 手牌有基本【火】
      if (ab.name === '閃焰魔法') {
        const hasFireE = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Fire');
        });
        if (!hasFireE) return;
      }
      // P1：光電傘蜥 | 頸傘發電 — carnelliPlayedThisTurn
      if (ab.name === '頸傘發電') {
        if (!player.carnelliPlayedThisTurn) return;
        // v6.132 站長裁定：牌庫 0 時不能使用。卡面「從自己的牌庫選擇最多2張『基本【雷】能量』卡…
        //   並且重洗牌庫」→ 牌庫空時整個效果無事可做，而這是每回合 1 次（白按會吃掉特性權）。
        //   ⚠ 只判**張數**（公開資訊，官方 L821 電氣發生器同判準）；不得掃牌庫**內容**
        //   （帶條件搜尋可宣告找不到，見 v6.131）。
      }
      // P1：小木靈 | 怨恨進化 — 手牌有對應進化卡 + v5.192 加「無法在自己的最初回合使用」gate
      if (ab.name === '怨恨進化') {
        // v5.192：state.turn === 1 涵蓋雙方最初回合（先攻 turn 1 / 後攻 turn 1，
        //   因為 turn 只在後攻 END_TURN 才 +1；turn ≥ 2 表示雙方都不再是最初回合）
        if (state.turn === 1) return;
        const thisCard = pool.get(pk.cardId);
        if (!thisCard) return;
        const hasEvo = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          // v6.203：與 v2360 的 regA resolver 同一份述詞（兩端分岔＝按鈕亮著卻沒得選）
          return cc?.supertype === 'Pokemon' && canEvolveOnto(cc.evolvesFrom, thisCard.name);
        });
        if (!hasEvo) return;
      }
      // P1：狂歡浪舞鴨 | 快節奏 — 手牌非空
      // ⭐v6.528 官方 Q&A（PTCG_RULES L1891）：「自己的手牌有6張以上時，可以使用…快節奏嗎？」「不可以。」
      //   ⇒ 判準只有一份：quickRhythmUsable（src/lib/game/usable-gates.ts）。
      if (ab.name === '快節奏') {
        if (!quickRhythmUsable(player.hand.length)) return;
      }
      // P1：奇樹的大電海燕 | 閃光抽出 — 自身有基本【雷】能量
      if (ab.name === '閃光抽出') {
        const hasLightOnSelf = pk.energyAttached.some(e => {
          const ec = pool.get(e.cardId);
          return isBasicEnergyOfType(ec, 'Lightning');
        });
        if (!hasLightOnSelf) return;
      }
      // ──────────────────────────────────────────────────────────────────────
      // 集客：只有出場才能用 + 牌庫不空（v2.229 補資源 gate）
      if (ab.name === '集客') {
        if (player.active?.iid !== pk.iid) return;
      }
      // 精神抽出 / 龐克練肌 / 合金建造（v2.102）：只有本回合剛進化才能用
      // v5.706：進化觸發特性可用性一律用 ON_EVOLVE_FROM_HAND_ABILITIES 單一來源(與 USE_ABILITY 後端 gate 一致)
      if (ON_EVOLVE_FROM_HAND_ABILITIES.has(ab.name) && !pk.evolvedThisTurn) return;
      // v2.229 精神抽出（魔靈多龍系）：除 evolvedThisTurn 外還需牌庫不空（要看 top 5）
      // v2.323：龐克練肌 移除牌庫惡能量 gate（隱藏資訊規則）
      // v2.229 合金建造（鋁鋼橋龍ex）：除 evolvedThisTurn 外還需棄牌區基本【鋼】能量 + 場上【鋼】寶可夢
      //   — Leon v2.228 抓到沒 gate；卡面：「從棄牌區選最多 2 張基本鋼能量附給自己的鋼寶可夢」
      if (ab.name === '合金建造') {
        const hasMetalEInDiscard = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && (cc.pokemonType === 'Metal' || /【鋼】/.test(cc.name));
        });
        if (!hasMetalEInDiscard) return;
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasMetalPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Metal'));   // ⭐v6.702
        if (!hasMetalPoke) return;
      }
      // v2.126 螺釘地鼠｜狂挖 — 只有「從手牌將這張卡放置於備戰區的那個回合」可用
      //   pk.justPlaced 由 PLAY_BASIC 設、END_TURN 清，所以「下一回合不能用」自然成立
      //   v2.323：移除牌庫鬥能量 gate（隱藏資訊規則）
      if (ab.name === '狂挖') {
        if (!pk.playedFromHand) return;
      }
      // v2.127 月月熊 赫月｜經驗法則 — 同 狂挖 pattern，只有剛從手牌放置於備戰區的回合可用
      //   v2.229 補：手牌需有基本【鬥】能量（Leon v2.228 抓到）
      //   卡面：「從手牌選最多 2 張基本鬥能量附於這隻寶可夢」
      if (ab.name === '經驗法則') {
        if (!pk.playedFromHand) return;
        const hasFightEInHand = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic' && /【鬥】/.test(cc.name);
        });
        if (!hasFightEInHand) return;
      }
      // v2.133 古劍豹｜沉雪、鐵斑葉ex｜迅速游標、喵喵ex｜殺手鐧捕捉 — 同 playedFromHand gate
      if ((ab.name === '沉雪' || ab.name === '迅速游標' || ab.name === '殺手鐧捕捉') && !pk.playedFromHand) return;
      // （v6.494：潔淨支援的按鈕 gate 已移除 —— 同上）
      // ─── v2.96 補 5 個既實裝但缺 gate 的特性（按下才跳「無法使用」是壞 UX） ─────
      // （v6.494：振翅高飛的按鈕 gate 已移除 —— 同上）
      // 夜間工作（叉字蝠）：在戰鬥場 + 牌庫不空
      if (ab.name === '夜間工作') {
        if (player.active?.iid !== pk.iid) return;
      }
      // 蒐證（貓鼬探長）：手牌 ≥ 1 + 牌庫 ≥ 1（要互換 1 張手牌與牌庫頂）
      if (ab.name === '蒐證') {
        if (player.hand.length === 0) return;
      }
      // 搜尋點心（莫魯貝可，v2.95 實裝）：牌庫不空（要看牌庫頂 1 張）
      // 增長繭（甲殼繭）：本回合進化 + 備戰未滿（要從牌庫搜進化形態放備戰）
      // v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
      if (ab.name === '增長繭') {
        if (!pk.evolvedThisTurn) return;
        if (player.bench.length >= getBenchLimit(state, state.activePlayerIndex, pool)) return;
      }
      // v2.133 沉雪 額外 gate：場上沒有競技場卡時無意義
      if (ab.name === '沉雪' && !state.activeStadium) return;
      // v2.133 迅速游標 gate：必須從備戰發動（pk 不是 active）
      if (ab.name === '迅速游標' && player.active?.iid === pk.iid) return;
      // 腎上腺腦力（願增猿）：身上 ≥1 顆【惡】能量 && 自己場上 ≥1 隻受傷（damage≥10）
      //   && 對手場上 ≥1 隻寶可夢。v2.123 補後兩個 gate（Leon 反饋：不符條件就不顯按鈕）。
      // v2.371→v2.372：再加「探探鼠｜監視之眼」檢查；改為通用標籤
      //   isAbilityBlockedByOakEye（MOVE_DAMAGE_COUNTER_ABILITIES set），新增同類特性
      //   時只要把名字加進 set 即可自動受 gate 保護。
      if (ab.name === '腎上腺腦力') {
        if ((countEnergy(pk, pool).get('Darkness') ?? 0) < 1) return;
        const selfField = [...(player.active ? [player.active] : []), ...player.bench];
        if (!selfField.some(c => c.damage >= 10)) return;
        const oppIdx = (1 - state.activePlayerIndex) as 0 | 1;
        const opp = state.players[oppIdx];
        if (!opp.active && opp.bench.length === 0) return;
      }
      // ⭐v6.531 探探鼠｜監視之眼：特性按鈕**不能按**（取代 v6.049「可以按、效果被擋下」）。
      //   官方 Q&A（PTCG_RULES L3004）：「當對手的場上有擁有特性『監視之眼』的探探鼠時，可以使用自己的願增猿的特性
      //   『腎上腺腦力』…改放於對手的寶可夢身上嗎？」「不可以。…會繼續放置在自己的寶可夢身上。」站長 2026-10-11 同意改成不能按。
      //   ⚠ 站長同時提醒：特性**沒有被消除**——願增猿仍是「擁有特性的寶可夢」（冰冷之帳等照樣放指示物）⇒
      //     這裡只擋「發動」，不碰 hasEffectiveAbilityByInst／isAbilityHolderEffective（test-has-effective-ability 在守）。
      //   火箭腦力同屬 MOVE_DAMAGE_COUNTER_ABILITIES（**類推**：同一句「改放傷害指示物」的特性）。
      if (isAbilityBlockedByOakEye(state, ab.name, pool)) return;
      // v2.53 碧綠之舞：手牌必須至少有 1 張基本草能量（否則按了只會輸出警告 log，
      // Leon 反饋希望 UI 直接隱藏按鈕，而不是誤按後才提示）。
      // v5.510 熱浪鱗粉（火神蛾）：手牌需有基本【火】能量 + 對手 active 非已灼傷（碧綠之舞 pattern 隱藏按鈕）
      if (ab.name === '熱浪鱗粉') {
        const hasFire = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Fire');
        });
        const oppA = state.players[(1 - state.activePlayerIndex) as 0 | 1].active;
        if (!hasFire || !oppA || hasStatusInAnySlot(oppA, 'burned')) return; // v5.842 跨三槽:對手已灼傷(任一槽)則隱藏
      }
      // v5.510 誘導之尾（超能妙喵）：手牌需有「悠哉尾草棒」 + 對手 active + 對手備戰≥1
      if (ab.name === '誘導之尾') {
        const hasSlow = player.hand.some(c => pool.get(c.cardId)?.name === '悠哉尾草棒');
        const oppP = state.players[(1 - state.activePlayerIndex) as 0 | 1];
        if (!hasSlow || !oppP.active || oppP.bench.length === 0) return;
      }
      if (ab.name === '碧綠之舞') {
        const hasGrassEnergy = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Grass');
        });
        if (!hasGrassEnergy) return;
      }
      // v2.59 充能（火箭隊的操陷蛛）：棄牌區必須至少有 1 張基本能量。
      // 與碧綠之舞同模式 — 條件未滿足時直接不顯示按鈕，不要讓玩家按了才收到 log。
      if (ab.name === '充能') {
        const hasBasicEnergyInDiscard = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic';
        });
        if (!hasBasicEnergyInDiscard) return;
      }
      // v2.117 沸騰鬥志（火焰雞ex）：棄牌區必須有基本能量，否則隱藏按鈕。
      //   與充能同 pattern，避免玩家按下才跳 log（無法取消的壞體驗）。
      if (ab.name === '沸騰鬥志') {
        const hasBasicEnergyInDiscard = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic';
        });
        if (!hasBasicEnergyInDiscard) return;
      }
      // v2.117 岩石武裝（龜足巨鎧）：手牌需有基本【鬥】能量 && 場上需有【鬥】寶可夢。
      if (ab.name === '岩石武裝') {
        const hasFightEInHand = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic' && /【鬥】/.test(cc.name);
        });
        if (!hasFightEInHand) return;
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasFightPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Fighting'));   // ⭐v6.702
        if (!hasFightPoke) return;
      }
      // v2.117 惡棍衝天（顫弦蠑螈）：備戰需有【惡】寶可夢。
      //   v2.324：移除牌庫惡能量 gate（隱藏資訊規則）
      if (ab.name === '惡棍衝天') {
        const hasDarkBench = player.bench.some(b => fieldPokemonHasType(state, undefined, b, pool, 'Darkness'));   // ⭐v6.702
        if (!hasDarkBench) return;
        // v6.132 站長裁定：牌庫 0 時不能使用（同頸傘發電；只判張數不看內容）。
      }
      // v2.117 必殺手裡劍（超級甲賀忍蛙ex）：須在戰鬥場 && 手牌有基本【水】能量。
      if (ab.name === '必殺手裡劍') {
        if (player.active?.iid !== pk.iid) return;
        const hasWaterInHand = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic' &&
            (cc.pokemonType === 'Water' || /【水】/.test(cc.name));
        });
        if (!hasWaterInHand) return;
      }
      // v2.131 交易（N的索羅亞克ex）：手牌需 ≥1（要棄 1 張）且 牌庫需 ≥1（要抽 2 但卡面用詞是「抽出 2 張卡」— 至少要能抽 1 張）。
      //   卡面只需棄 1 張就能用。我們不卡 deck≥2，因為 PTCG 規則一般是「抽到沒抽為止」。
      if (ab.name === '交易') {
        if (player.hand.length === 0) return;
      }
      // v2.340 哈克龍｜進化指引：持有者身上需有能量，牌庫需有進化寶可夢。
      if (ab.name === '進化指引') {
        if (pk.energyAttached.length === 0) return;   // 卡面「若這隻寶可夢身上附有能量卡」（已知資訊，可 gate）
        // v6.131 ⚠ 原本還掃「牌庫裡有沒有進化寶可夢」→ 兩層錯：
        //   ① 牌庫是隱藏資訊，**帶條件的牌庫搜尋可以宣告「找不到」**（官方 fail-to-find，PTCG_RULES L832）
        //      ⇒ 牌庫沒有目標時玩家仍可使用（查看→找不到→重洗）。同函式 v2.324 對「金屬信號」「王者呼聲」
        //      已明寫 `no gate needed — deck content is hidden info`，這條是漏網。
        //   ② regA 端本來就寫著「v3.853: 即使 cand=0 也仍開 picker — 讓玩家查看牌庫剩餘卡（Iron Rule 14）」
        //      ⇒ gate 比 regA 嚴，玩家牌庫剛好沒進化寶可夢時整個特性按不下去。
        //   牌庫**張數**是公開資訊 ⇒ 只 gate 到「牌庫是不是空的」（官方 L821 電氣發生器同判準）。
      }
      // v2.340 超級快龍ex｜天空搬運：需有備戰可互換。
      if (ab.name === '天空搬運' && player.bench.length === 0) return;
      // v2.340 花舞鳥ex｜激動渦輪：場上有【火】超級進化ex + 手牌火能 + 備戰火寶可夢。
      if (ab.name === '激動渦輪') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasFireMegaEx = field.some(c => isMegaExCard(pool.get(c.cardId)) && fieldPokemonHasType(state, undefined, c, pool, 'Fire'));   // ⭐v6.702
        if (!hasFireMegaEx) return;
        const hasFireEnergy = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Fire');
        });
        if (!hasFireEnergy) return;
        const hasFireBench = player.bench.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Fire'));   // ⭐v6.702
        if (!hasFireBench) return;
      }
      // 可達鴨｜濕氣：自身 KO 類特性被消除（不列入可用清單）
      if (SELF_KO_ABILITY_NAMES.has(ab.name) && isSelfKOEffectBlocked(state, pool)) return;

      // v2.91 → v2.93 修正：同名特性共享 1 次 — 只對白名單（月光循環 / 使者衝刺）
      if (
        SHARED_ONCE_PER_TURN_ABILITY_NAMES.has(ab.name)
        && player.abilityNamesUsedThisTurn?.includes(ab.name)
      ) return;

      // v2.91 使者衝刺（超級袋獸ex）：「若這隻寶可夢在戰鬥場上，...」→ 備戰時不顯示
      if (ab.name === '使者衝刺' && player.active?.iid !== pk.iid) return;

      // v2.91 月光循環（月石）：場上需有「太陽岩」+ 手牌需有 1 張基本【鬥】能量
      if (ab.name === '月光循環') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasSunstone = field.some(c => pool.get(c.cardId)?.name === '太陽岩');
        if (!hasSunstone) return;
        const hasFightEnergy = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return isBasicEnergyOfType(cc, 'Fighting');
        });
        if (!hasFightEnergy) return;
      }
      // v2.224 / v3.874 風扇呼喚（旋轉洛托姆）：「只有在自己的最初回合可使用 1 次」
      //   v3.874：state.turn 在「後攻方 END_TURN」才 +1（engine.ts:5737），所以
      //   state.turn=1 涵蓋雙方第 1 個動作回合（雙方最初回合）
      //   state.turn=2 涵蓋雙方第 2 個動作回合（已不是最初回合）
      //   原 v2.224 gate 寫 turn > 2 是基於誤解（以為 turn 1=先攻第1回合 turn 2=後攻第1回合），
      //   實際每 turn 整數涵蓋雙方各一次，必須改 turn > 1。
      //   v2.229 補：牌庫不空（搜空 deck 沒意義）
      if (ab.name === '風扇呼喚') {
        if (state.turn > 1) return;
      }
      // ─── v2.229 大批主動特性 gate 補完（之前 audit 漏掉，按下才跳 log 的災難） ─────
      // v2.363 桃歹郎ex｜支配鎖鏈：備戰特性，不限戰鬥場；備戰有【惡】寶可夢（非桃歹郎ex）才可用
      // （v2.229 錯誤加入「必須在戰鬥場」gate，已移除）
      if (ab.name === '支配鎖鏈') {
        const validBench = player.bench.filter(c => {
          const cc = pool.get(c.cardId);
          return fieldPokemonHasType(state, undefined, c, pool, 'Darkness') && cc?.name !== '桃歹郎ex';   // ⭐v6.702
        });
        if (validBench.length === 0) return;
      }
      // v2.229 普隆隆姆｜轟鳴引擎：手牌需有能量
      if (ab.name === '轟鳴引擎') {
        const hasEnergy = player.hand.some(c => pool.get(c.cardId)?.supertype === 'Energy');
        if (!hasEnergy) return;
      }
      // v2.229 三合一磁怪｜過度放電：棄牌區有基本【雷】能量 + 場上有【雷】寶可夢
      //   （此特性自 KO，所以不檢查可達鴨濕氣 — 已在 SELF_KO 區塊處理）
      if (ab.name === '過度放電') {
        // v6.131 玩家回報「棄牌區有能量、備戰有【雷】寶可夢卻不能用」。
        //   卡面：「…從自己的棄牌區選擇最多3張**基本能量卡**，以任意方式附於自己的【雷】寶可夢身上。」
        //   ⚠ 舊 gate 多要求「棄牌區有基本**【雷】**能量」—— 卡面只寫「基本能量卡」，屬性限制
        //     **只在附加目標**（【雷】寶可夢），不在來源能量。regA 端 v5.500 早就改對了
        //     （註解明寫「卡面『基本能量卡』任意屬性(雷限制只對附加目標)」），engine 的 gate 沒跟著改
        //     ⇒ gate 比實作嚴，玩家棄牌區只有非雷的基本能量時整個特性按不下去。
        const hasBasicE = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic';
        });
        if (!hasBasicE) return;
        // ⚠⚠ 附加目標**含這隻磁怪自己** —— 官方 Q&A（PTCG RULES/PTCG_RULES.md:1959-1960 §17.29.F）：
        //   「使用三合一磁怪的特性『過度放電』時，可以將基本能量卡附加給使用了特性的三合一磁怪自己嗎？→ **可以**。」
        //   （這隻磁怪本身就是【雷】，所以只要它在場上，這個條件實質恒真。）
        //   ⚠ 我一度想在這裡排除「即將昏厥的自己」來對齊 regA，那會與上面這條官方裁定相反 —— 不可以那樣做。
        //   ⭐v6.771（站長 2026-12-27 判定第 13 題；Q[1407]）：regA 改成先附能、磁怪最後才昏厥 ⇒ 與這個 gate 一致。
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        if (!field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Lightning'))) return;   // ⭐v6.702
      }
      // ⭐ v6.127 幸福蛋ex｜幸福切換：場上要有「附了基本能量的寶可夢」+「另一隻可接收的寶可夢」。
      //   卡面：「在自己的回合時可使用1次。選擇1個自己的場上寶可夢身上附加的基本能量，
      //          改附於自己的**其他**寶可夢身上。」
      //   ⚠ 這條原本**完全沒有 gate** —— 而 USE_ABILITY 是「先標記本回合已用特性、再執行特性函式」，
      //     所以條件不符時按下去 = 只 log 一行、**特性權已經被吃掉**（玩家白白損失）。
      //   官方同型鐵證：L1957 三合一磁怪｜過度放電（棄牌區無基本能量）「不可以使用」，
      //   而過度放電站內**有** gate（見上方）—— 這是一致性缺口，不是新規則。
      if (ab.name === '幸福切換') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        if (field.length < 2) return;   // 需要「其他寶可夢」當接收方
        const hasBasicE = field.some(c => c.energyAttached.some(e => {
          const ec = pool.get(e.cardId);
          return ec?.supertype === 'Energy' && ec.subtype === 'Basic';
        }));
        if (!hasBasicE) return;
      }
      // v6.132 站長裁定 + 卡面「若這隻寶可夢在戰鬥場上」──────────────────────
      //   燈罩夜菇｜平靜之光「若這隻寶可夢在戰鬥場上，則在自己的回合時可使用1次。將對手的戰鬥寶可夢【睡眠】。」
      //   波爾凱尼恩ex｜燒灼蒸汽「若這隻寶可夢在戰鬥場上，…將對手的戰鬥寶可夢【灼傷】。」
      //   ⚠ 卡面的「若這隻寶可夢在戰鬥場上」**已經**由上方那條複合 gate
      //     （`ab.name === '瞬間移動者' || '平靜之光' || '燒灼蒸汽' || '勸誘羽'`）負責，這裡不重複判。
      //   ⚠ 站長裁定（2026-08-08）：對手戰鬥寶可夢**已經是該狀態**時不能使用 —— 這兩張都是每回合 1 次，
      //     而 USE_ABILITY 先標記已用再執行 ⇒ 白按一次就把特性權吃掉。
      //     判定必須跨三槽 → hasStatusInAnySlot（與熱浪鱗粉 v5.842 同一判準；直接讀 .status 會漏 2/3 槽）。
      //   ⚠ **免疫不算進 gate** —— 沿用 v6.127 站長對暗黑鈴的裁定：免疫是防禦方的能力，
      //     不該讓攻擊方連按都不能按。這裡只判「狀態已經存在」。
      if (ab.name === '平靜之光' || ab.name === '燒灼蒸汽') {
        const oppA = state.players[(1 - state.activePlayerIndex) as 0 | 1].active;
        if (!oppA) return;                                     // 對手戰鬥場沒有寶可夢 → 效果無對象
        const cond = ab.name === '平靜之光' ? 'asleep' : 'burned';
        if (hasStatusInAnySlot(oppA, cond)) return;            // 已經是該狀態 → 站長裁定：不能使用
      }
      // v2.229 蜜集大蛇ex｜熟成充能：手牌有基本【草】能量 + 場上有寶可夢
      if (ab.name === '熟成充能') {
        const hasGrassE = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && (cc.pokemonType === 'Grass' || /【草】/.test(cc.name));
        });
        if (!hasGrassE) return;
      }
      // v2.229 啪咚猴｜衝衝鼓：戰鬥位是「祭典樂舞」寶可夢 + 牌庫不空
      if (ab.name === '衝衝鼓') {
        // >>> v6410-festival-central-chongchong
        // ⭐⭐⭐v6.410：這裡原本是「前置 some(特性名) ＋ 中央述詞」——與本版刪掉的
        //   engine local 「持有生效祭典樂舞」述詞**逐字同型**（Rule 38 的同一筆債）。
        //   改呼叫中央述詞；行為零改變（前置 some 是冗餘的，理由見 festival.ts 檔頭）。
        //   ⚠ 這裡讀的是**戰鬥位另一隻**的特性（啡咚猴在備戰），上游 getUsableAbilities 那道
        //     isAbilityHolderEffective 只驗「啡咚猴自己的衝衝鼓」，蓋不到這一條 ⇒ 必須自己問。
        if (!player.active) return;
        if (!hasFestivalDanceActive(state, state.activePlayerIndex as 0 | 1, pool)) return;
        // <<< v6410-festival-central-chongchong
      }
      // v2.229 貓頭夜鷹｜搜尋寶石：evolvedThisTurn + 場上太晶寶可夢 + 牌庫不空
      if (ab.name === '搜尋寶石') {
        if (!pk.evolvedThisTurn) return;
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasTera = field.some(c => pool.get(c.cardId)?.tags?.includes('太晶'));
        if (!hasTera) return;
      }
      // v2.229 蓋諾賽克特ex｜金屬信號
      //   v2.324：移除牌庫鋼進化寶可夢 gate（隱藏資訊規則）— 讓玩家可搜尋牌庫
      // (no gate needed — deck content is hidden info)
      // v2.229 大吾的巨金怪ex｜X啟動：場上有【超】或【鋼】寶可夢
      //   v2.324：移除牌庫超/鋼能量 gate（隱藏資訊規則）
      if (ab.name === 'X啟動') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        const hasPsyOrMetalPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Psychic')
          || fieldPokemonHasType(state, undefined, c, pool, 'Metal'));   // ⭐v6.702
        if (!hasPsyOrMetalPoke) return;
      }
      // v2.229 多龍奇｜偵查指令：牌庫不空
      // v2.229 超級妙蛙花ex｜日光轉移：場上有寶可夢身上有基本【草】能量
      if (ab.name === '日光轉移') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        // v6.131 卡面「改附於自己的**其他**寶可夢身上」→ 需要接收方；regA 端本來就有
        //   `if (all.length < 2) return addLog(...)`，gate 卻沒有 ⇒ 場上只有 1 隻時按下去只 log 一行。
        //   （與 v6.127 幸福切換同型：gate 與 regA 是兩份條件，改一邊忘另一邊。）
        if (field.length < 2) return;
        const hasGrassEnergyOnField = field.some(p =>
          p.energyAttached.some(e => {
            const cc = pool.get(e.cardId);
            return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
              && (cc.pokemonType === 'Grass' || /【草】/.test(cc.name));
          }));
        if (!hasGrassEnergyOnField) return;
      }
      // v2.229 金屬怪｜金屬製造者：牌庫不空 + 場上有【鋼】寶可夢
      if (ab.name === '金屬製造者') {
        // v6.131 同型（與過度放電一起修）：卡面「…以任意方式附於自己的**寶可夢**身上」**沒有屬性限制**。
        //   舊 gate 多要求「場上有【鋼】寶可夢」。regA 端 v4.29 就已經移除這個誤限制
        //   （註解明寫「卡面沒屬性限制，玩家可附給任何自己場上的寶可夢(含【無】等)」），
        //   engine 的 gate 卻沒跟著改 ⇒ 又是「修了 resolver、忘了同步 gate」。
        //   active 一定存在 ⇒ 場上必有可附加目標，只需 deck > 0。
      }
      // v2.229 竹蘭的尖牙陸鯊｜王者呼聲
      //   v2.324：移除牌庫竹蘭寶可夢 gate（隱藏資訊規則）— 讓玩家可搜尋牌庫
      // (no gate needed — deck content is hidden info)
      // v2.229 阿響的火岩鼠｜旅途牽絆：牌庫不空
      // v2.290 烈焰馬｜快走：牌庫不空（要抽 1 張）
      // v2.295 烈火亂舞（炎武王）：手牌需有基本【火】能量（且場上有寶可夢可附）
      if (ab.name === '烈火亂舞') {
        const hasFireEInHand = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && (cc.pokemonType === 'Fire' || /【火】/.test(cc.name));
        });
        if (!hasFireEInHand) return;
      }
      // ──────────────────────────────────────────────────────────────────────
      // 扭轉乾坤：上個『對手的回合』自己寶可夢昏厥了才可用（同不公印章邏輯）。
      // v2.246 修：精確 KO cause tracking
      //   合法觸發：對手主回合中的「招式 KO」+「主動特性 KO」（咒詛炸彈等）
      //   排除：checkup KO（中毒/灼傷/冰冷之帳）+ 自 KO（自己 main phase 自爆）
      if (ab.name === '扭轉乾坤') {
        const myIdx = state.activePlayerIndex;
        const attackKO = state.oppAttackKOdMeInLastOppTurn?.[myIdx] ?? 0;
        const abilityKO = state.oppAbilityKOdMeInLastOppTurn?.[myIdx] ?? 0;
        if (attackKO + abilityKO === 0) return;
      }
      // ─── v2.995 Group 4 Wave 1 button gates ─────────────────────
      // 凱西｜瞬間移動者 / 燈罩夜菇｜平靜之光 / 波爾凱尼恩ex｜燒灼蒸汽 / 雪絨蛾｜勸誘羽：必須在戰鬥場上
      if (ab.name === '瞬間移動者' || ab.name === '平靜之光' || ab.name === '燒灼蒸汽' || ab.name === '勸誘羽') {
        if (player.active?.iid !== pk.iid) return;
      }
      // 凱西｜瞬間移動者：需備戰至少 1 隻（移除後要能上備戰）
      if (ab.name === '瞬間移動者' && player.bench.length === 0) return;
      // 魔幻假面喵｜表演時間：必須在備戰區 + 戰鬥場有寶可夢
      if (ab.name === '表演時間') {
        if (player.active?.iid === pk.iid) return; // 在戰鬥場不顯示
        if (!player.active) return;
      }
      // 直衝熊｜激動衝刺：備戰區 + 戰鬥場有寶可夢 + 自方場有超級進化ex
      if (ab.name === '激動衝刺') {
        if (player.active?.iid === pk.iid) return;
        if (!player.active) return;
        const allFs = [player.active, ...player.bench];
        const hasMegaEx = allFs.some(c => {
          const cc = pool.get(c.cardId);
          return isMegaExCard(cc);
        });
        if (!hasMegaEx) return;
      }
      // 壺壺｜發酵果汁：身上需有【草】能量
      if (ab.name === '發酵果汁') {
        // v5.702 host-aware：卡面「【草】能量卡」(不限基本)→ 古舊(全屬性)/稜鏡(在 Basic 壺壺上=全屬性)也算
        const hasGrass = pk.energyAttached.some(e => energyProvidesType(pk, e, 'Grass', pool));
        if (!hasGrass) return;
      }
      // 樂天河童｜激動治癒：自方場上需有【草】超級進化ex
      if (ab.name === '激動治癒') {
        const allFs = [...(player.active ? [player.active] : []), ...player.bench];
        const hasGrassMega = allFs.some(c => isMegaExCard(pool.get(c.cardId)) && fieldPokemonHasType(state, undefined, c, pool, 'Grass'));   // ⭐v6.702
        if (!hasGrassMega) return;
      }
      // 大劍鬼｜激流旋渦：自方備戰需有 1 隻可互換（對手互換部分不增設 gate）
      if (ab.name === '激流旋渦') {
        if (!player.active) return;
        if (player.bench.length === 0) return;
      }
      // 寶包繭｜飛葉治癒：戰鬥場有者且受傷（避免按了沒效果）
      if (ab.name === '飛葉治癒') {
        if (!player.active) return;
        if (player.active.damage === 0) return;
      }
      // >>> v6348-share-joy-gate-note
      // ⭐v6.348 尼多娜｜分享歡樂（M6a 074/103）與 甜點之禮 **卡面逐字相同**，卻漏了這道 gate
      //   ⇒ 全員滿血時按鈕仍亮、按下去開一個沒意義的 picker 並吃掉本回合特性權（Rule 38）。
      // <<< v6348-share-joy-gate-note
      // 霜奶仙ex｜甜點之禮 / 壺壺｜發酵果汁 / 樂天河童｜激動治癒：需場上有受傷的寶可夢（沒受傷按了也沒效果）
      if (ab.name === '甜點之禮' || ab.name === '發酵果汁' || ab.name === '激動治癒' || ab.name === '分享歡樂') {   // ⭐v6348-share-joy-gate
        const allFs = [...(player.active ? [player.active] : []), ...player.bench];
        if (!allFs.some(c => c.damage > 0)) return;
      }
      // ─── v2.996 Group 4 Wave 2 button gates ─────────────────────
      // 豆豆鴿｜緊急進化：剩餘 HP ≤ 30 + 牌庫不空（無對應卡時走「僅重洗」分支）
      if (ab.name === '緊急進化') {
        if (!card.hp) return;
        const currentHP = card.hp - pk.damage;
        if (currentHP > 30) return;
      }
      // 保母曼波｜溫柔鰭：戰鬥場 + 備戰未滿 + 棄牌區有 HP≤70 基礎寶可夢
      // v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
      if (ab.name === '溫柔鰭') {
        if (player.active?.iid !== pk.iid) return;
        if (player.bench.length >= getBenchLimit(state, state.activePlayerIndex, pool)) return;
        const hasCand = player.discard.some(c => {
          const cc = pool.get(c.cardId);
          if (!cc || cc.supertype !== 'Pokemon') return false;
          const isBasic = cc.subtype === 'Basic' || cc.stage === 'Basic';
          return isBasic && typeof cc.hp === 'number' && cc.hp <= 70;
        });
        if (!hasCand) return;
      }
      // 始祖大鳥｜原始之翼：戰鬥場 + 對手場上至少 1 隻進化寶可夢
      if (ab.name === '原始之翼') {
        if (player.active?.iid !== pk.iid) return;
        const oppIdx = (1 - state.activePlayerIndex) as 0 | 1;
        const opp = state.players[oppIdx];
        const allOpp = [...(opp.active ? [opp.active] : []), ...opp.bench];
        const hasEvo = allOpp.some(c => (c.evolvedFromStack?.length ?? 0) >= 1);
        if (!hasEvo) return;
      }
      // >>> v6537-calm-ground-ability-gate
      // ⭐v6.537：「把對手的卡放回對手手牌」型特性（始祖大鳥｜原始之翼、毒粉蛾｜微風吹拂），
      //   自己的美納斯｜平穩境地生效中 ⇒ 效果完全無法執行 ⇒ 不能按（判準①：官方 L1957 過度放電「不可以」的特性同型）。
      //   官方 Q&A L2682（微風吹拂 × 自己的平穩境地）「不可以」放回；能不能按是判準①的類推。
      //   原本 regA 只寫一行 log ⇒ 按下去吃掉「每回合 1 次」。
      if ((ab.name === '原始之翼' || ab.name === '微風吹拂')
          && _calmGroundBlocksReturn(state, (1 - state.activePlayerIndex) as 0 | 1, pool)) return;
      // <<< v6537-calm-ground-ability-gate
      // 烈焰猴｜火焰蹈舞：手牌至少有【火】或【鬥】基本能量
      if (ab.name === '火焰蹈舞') {
        const hasFireOrFight = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          if (!cc || cc.supertype !== 'Energy' || cc.subtype !== 'Basic') return false;
          if (cc.pokemonType === 'Fire' || /【火】/.test(cc.name)) return true;
          if (cc.pokemonType === 'Fighting' || /【鬥】/.test(cc.name)) return true;
          return false;
        });
        if (!hasFireOrFight) return;
        // >>> v6668-hand-chain-no-target
        // ⭐v6.668（審查 P2-1）：自己場上至少要有一隻可以從手牌附能的寶可夢（全被詛咒根鎖住 ⇒ 效果完全無法執行 ⇒ 不能按，判準①）
        if (![player.active, ...player.bench].some(c => !!c && !c.cantAttachEnergyThisTurn)) return;
        // <<< v6668-hand-chain-no-target
      }
      // 火箭隊的多邊獸Ｚ｜再構築：手牌 ≥ 2（要丟 2 張）+ 牌庫 ≥ 1（要抽 1 張）
      if (ab.name === '再構築') {
        if (player.hand.length < 2) return;
      }
      // 小霞的可達鴨｜重步跳躍：在備戰區（不在戰鬥場）
      if (ab.name === '重步跳躍') {
        if (player.active?.iid === pk.iid) return;
      }
      // 哥德小姐｜曲扭未來：戰鬥場
      if (ab.name === '曲扭未來') {
        if (player.active?.iid !== pk.iid) return;
      }
      // 禿鷹娜｜瞄準獵物：對手手牌有 HP≤70 基礎寶可夢 + 對手備戰未滿
      if (ab.name === '瞄準獵物') {
        const oppIdx = (1 - state.activePlayerIndex) as 0 | 1;
        const opp = state.players[oppIdx];
        // v5.040：bench >= 5 改 getBenchLimit 支援零之大空洞 + 太晶 (5→8)
        if (opp.bench.length >= getBenchLimit(state, oppIdx, pool)) return;
        // v6.131 ⚠ 這裡原本會掃「對手手牌**內容**」（有沒有 HP≤70 的基礎寶可夢）來決定按鈕亮暗
        //   ⇒ 兩個問題：①按鈕的亮/暗直接把對手手牌的組成洩漏給使用者（隱藏區資訊洩漏）；
        //   ②對手手牌對使用者是隱藏資訊，依站內既定作法不得拿來 gate
        //     （同函式內先例：v2.324「金屬信號」與「王者呼聲」的 `no gate needed — deck content is hidden info`）。
        //   ⚠ 官方 Rule 26「效果無法執行就不能使用」的判例（L805/L819/L1957）全都是**已知區**
        //     （自己的備戰／棄牌區）；L821 電氣發生器「牌庫 0 張不可以」之所以能 gate，是因為
        //     **牌庫張數是公開資訊**（內容才是隱藏的）。同理：對手手牌**張數**公開、**內容**隱藏
        //     ⇒ 只能 gate「手牌是不是 0 張」，不能 gate「裡面有沒有符合的卡」。
        if (opp.hand.length === 0) return;
      }
      // 奇樹的電肚蛙ex｜電氣流：手牌有【雷】基本能量 + 場上有「奇樹的」寶可夢
      if (ab.name === '電氣流') {
        const hasLightningE = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && (cc.pokemonType === 'Lightning' || /【雷】/.test(cc.name));
        });
        if (!hasLightningE) return;
        const allFs = [...(player.active ? [player.active] : []), ...player.bench];
        const hasKitree = allFs.some(c => pool.get(c.cardId)?.name?.startsWith('奇樹的') ?? false);
        if (!hasKitree) return;
      }
      // ─── ⭐ v6.181 位置限制／已知區資源 gate 補完（玩家回報 戰槌龍ex 為起點的跨卡 audit）──
      //   通則：這些條件 regA 端**本來就有**（不符就 early-return 一行 log），
      //   但 getUsableAbilities 沒有同一份 ⇒ 按鈕照亮、按下去只吃掉特性權。
      //   逐張都只用「卡面逐字寫的限制」或「公開／已知資訊」，沒有新增任何卡面沒有的限制。
      // 戰槌龍ex｜破壞頭錘 — 卡面「**若這隻寶可夢在戰鬥場上**，則在自己的回合時可使用1次。
      //   擲1次硬幣若為正面，則選擇1個對手的戰鬥寶可夢身上附加的能量，將其丟棄。」
      //   ⚠ 第二個條件（對手戰鬥位要有能量）不是新裁定：毒粉蛾｜微風吹拂卡面與這張
      //     **逐字同構**（同樣是「擲1次硬幣若為正面，則選擇1個對手的戰鬥寶可夢身上附加的
      //     能量，…」，只差丟棄／放回手牌），站內既有 gate 就是這樣寫的（見本函式下方）。
      //     這裡採同一判準以免同句型兩種行為；⚠ 已列進回報請站長複核（若要改成
      //     「擲幣是無條件的第一步、不 gate」，破壞頭錘／微風吹拂／母親的誘引／媚惑引誘
      //     四張要一起改，不可只改一張）。
      if (ab.name === '破壞頭錘') {
        if (player.active?.iid !== pk.iid) return;
        // 對手戰鬥位要有能量 ⇒ v6.494 起由下方中央 coinAbilityHeadsHasTarget 判（站長裁定 4，四張一起）
      }
      // 弱丁魚ex｜大洋增輝 — 卡面「若這隻寶可夢**在戰鬥場上**，…將這隻寶可夢恢復「50」HP。」
      //   damage === 0 時完全無事可做 → 同站內既定的治癒類 gate（飛葉治癒／甜點之禮／激動治癒）。
      if (ab.name === '大洋增輝') {
        if (player.active?.iid !== pk.iid) return;
        if (pk.damage === 0) return;
      }
      // 尼多后｜母親的誘引 / 花潔夫人｜媚惑引誘 — 卡面「擲1次硬幣若為正面，則選擇1隻
      //   **對手的備戰寶可夢**，與戰鬥寶可夢互換。」對手備戰是公開資訊；沒有備戰寶可夢時
      //   正面也無事可做（同 毒粉蛾｜微風吹拂 的既有 gate，那張同樣是「擲幣→對手戰鬥位」型）。
      // （v6.494：母親的誘引／媚惑引誘 的 gate 收斂到下方中央 coinAbilityHeadsHasTarget）
      // 鴨嘴炎獸｜拍檔提升 — 卡面「從自己的手牌選擇『基本【火】能量』卡與『基本【雷】能量』卡
      //   最多各1張，以任意方式附於自己的『電擊魔獸』或者『鴨嘴炎獸』身上。」（手牌／自場＝已知區）
      if (ab.name === '拍檔提升') {
        const hasFireOrLtng = player.hand.some(c => {
          const cc = pool.get(c.cardId);
          return cc?.supertype === 'Energy' && cc.subtype === 'Basic'
            && (/【火】/.test(cc.name) || /【雷】/.test(cc.name));
        });
        if (!hasFireOrLtng) return;
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        if (!field.some(c => {
          const n = pool.get(c.cardId)?.name ?? '';
          return n === '電擊魔獸' || n === '鴨嘴炎獸';
        })) return;
      }
      // 杖尾鱗甲龍｜鱗片律動 — 卡面「查看自己的牌庫上方6張卡，…附於自己的【龍】寶可夢身上。」
      //   牌庫**張數**是公開資訊（官方 L821 電氣發生器同判準）；自己場上有沒有【龍】是已知區。
      if (ab.name === '鱗片律動') {
        const field = [...(player.active ? [player.active] : []), ...player.bench];
        if (!field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Dragon'))) return;   // ⭐v6.702
      }
      // 銀伴戰獸｜拍檔呼喚 — 卡面「若自己的手牌為0張，則在自己的回合時可使用1次。
      //   從自己的牌庫選擇1張支援者…」（手牌張數＝自己已知；牌庫張數＝公開）
      if (ab.name === '拍檔呼喚') {
        if (player.hand.length !== 0) return;
      }
      // 彩粉蝶｜大飛翅 — 卡面「對手將對手自己的手牌全部…放回牌庫下方。然後，對手從牌庫抽出4張卡。」
      //   對手手牌／牌庫的**張數**都是公開資訊（內容才是隱藏的，不得拿內容 gate，見 v6.131 瞄準獵物）。
      const _oppForBigWing = state.players[(1 - state.activePlayerIndex) as 0 | 1];
      // ⭐v6.528 官方 Q&A（PTCG_RULES L2816）：「對手的手牌為0張卡時，可以使用…大飛翅嗎？」「不可以。」
      //   （L2814：對手牌庫 0 張、手牌 ≥1 ⇒ 可以。）判準只有一份：bigWingUsable。
      if (ab.name === '大飛翅' && !bigWingUsable(_oppForBigWing.hand.length)) return;
      // 「牌庫 0 張 ⇒ 整個效果無事可做」型（v6.132 站長裁定，只判張數不看內容）：
      //   竹蘭的尖牙陸鯊｜王者呼聲、蓋諾賽克特ex｜金屬信號、銃嘴大鳥｜天空抽出。
      //   ⚠ 這三張原本的註解寫「no gate needed — deck content is hidden info」——
      //     那是對的（不能看**內容**），但**張數**是公開資訊，regA 端也早就寫了「牌庫為空」的拒絕。
      // >>> v6494-coin-ability-gate
      // ⭐⭐v6.494 站長裁定 4：「擲硬幣若為正面，則…」型特性，正面也沒事可做 ⇒ 不能按（唯一判準在 effects）
      //   （微風吹拂／破壞頭錘／母親的誘引／媚惑引誘／指引之舞 原本各自的 gate 已收斂進來，新增 穹天狩獵／任選黏液）
      if (coinAbilityHeadsHasTarget(state, state.activePlayerIndex as 0 | 1, pk, ab.name, pool) === false) return;
      // <<< v6494-coin-ability-gate
      result.push({ iid: pk.iid, abilityIndex: abIdx, pokemonName: card.name, abilityName: ab.name });
    });
  }
  return result;
}

// ── v2.63 撤退能量選擇 resolver ────────────────────────────────────────────────
// 當戰鬥寶可夢附加多種屬性能量時，RETREAT action 會開 pendingSelection 改走這裡；
// selectedIids = 玩家挑要丟棄的 N 張能量 iid（N = retreatCost）。
// 把撤退的主流程複製一份但改用「手選」的能量集，再完成上場切換。
RESOLVERS.set('retreat-energy-discard', (state, actorIdx, selectedIids, params, pool) => {
  const newActiveIid = params?.newActiveIid as string | undefined;
  if (!newActiveIid) return state;

  const players = [...state.players] as [PlayerState, PlayerState];
  const attacker = { ...players[actorIdx] };
  if (!attacker.active) return state;

  // >>> v6684-retreat-energy-validation
  // 送入 resolver 前已驗證原始選擇與實際能量單位。
  const picked = new Set(selectedIids);
  // <<< v6684-retreat-energy-validation

  const bIdx = attacker.bench.findIndex(c => c.iid === newActiveIid);
  if (bIdx < 0) return state;

  const activeCard = pool.get(attacker.active.cardId);

  const discardE = attacker.active.energyAttached.filter(e => picked.has(e.iid));
  const keepE = attacker.active.energyAttached.filter(e => !picked.has(e.iid));

  const retreatingPoke = clearActiveEffects({ ...attacker.active, energyAttached: keepE });
  const newActive = { ...attacker.bench[bIdx], movedToActiveThisTurn: true };
  const newBench = attacker.bench.filter((_, i) => i !== bIdx);
  newBench.push(retreatingPoke);

  attacker.active = newActive;
  attacker.bench = newBench;
  attacker.discard = [...attacker.discard, ...discardE];
  attacker.retreatedThisTurn = true;
  players[actorIdx] = attacker;

  const newActiveCard = pool.get(newActive.cardId);
  const prefix = `${attacker.name} 的 ${activeCard?.name ?? '?'} 撤退`;
  const discardNames = discardE.map(e => pool.get(e.cardId)?.name ?? '?').join('、');
  const msg = discardE.length > 0
    ? `${prefix}（丟棄：${discardNames}），${newActiveCard?.name ?? '?'} 上場！`
    : `${prefix}，${newActiveCard?.name ?? '?'} 上場！`;

  const afterState: GameState = {
    ...state,
    players,
    log: [...state.log, { turn: state.turn, playerIndex: actorIdx, message: msg, timestamp: gameClockNow() }],   // ⭐v6.565 遊戲時鐘
  };
  // v5.243：撤退能量 picker 版同樣加 ON_PROMOTE_TO_ACTIVE prompt
  return tryPromptPromoteActive(afterState, actorIdx, pool);
});
