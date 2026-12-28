/**
 * v3.0 Group 3 Wave 2 — 10 張對手互動 / 特殊機制 passive 特性
 *
 * 來源：ABILITY_AUDIT_V2_98.md Group 3 Wave 2（持續性 passive）
 *
 * 實裝分布：
 *   A. 受傷免疫類（3 張）
 *      1. 蟲甲聖｜球形盾牌    — 場上有此卡 → 自方備戰寶可夢免疫對手招式的傷害與效果（本波實裝）
 *      2. 超甲狂犀｜廣域堡壘  — 戰鬥場上 → 對手支援者效果不影響自方寶可夢
 *         [DEFERRED]：需逐張支援者 resolver 內部加「對自方寶可夢的 effect」精細 gate；
 *           直接禁出整張會違反卡面（卡面允許出，只是不影響自方寶可夢）。
 *      3. 美納斯｜平穩境地    — 場上有此卡 → 對手場上寶可夢與附加卡無法放回手牌
 *         [DEFERRED]：影響面廣（越橘的一步棋 / 親送無人機 / 各種搜尋回手卡），
 *           需在「目標=對手寶可夢/其附加卡 → 放回手牌」的所有 hook 全面加 gate。
 *
 *   B. 狀態強化（1 張）
 *      4. 鴨嘴炎獸｜熔岩波動  — 場上有此卡 → 對手【灼傷】因灼傷放置的指示物 +3 個（本波實裝）
 *         注意：是「對手身上『鴨嘴炎獸』在場時，對手的灼傷寶可夢受到的灼傷傷害 +3 指示物」
 *         即：鴨嘴炎獸（攻擊方）→ 增加對手（被灼傷方）的灼傷傷害。
 *         hook：engine.ts 的灼傷 newBurnDmg 計算處（line 4131），
 *           當 oIdx（=對手，即灼傷加害方）場上有鴨嘴炎獸時，dmg = 50 而非 20。
 *
 *   C. KO 後觸發（2 張）
 *      5. 獵斑魚｜潛者捕捉    — 自方場上有此卡 + 自方【水】寶可夢被招式 KO →
 *         該寶可夢身上「基本【水】能量」放回手牌而非棄牌（本波實裝）
 *         hook：engine.ts 的招式 KO 路徑，在 koDiscard 組裝後過濾出基本水並 push 到 hand。
 *      6. 波克基斯｜奇跡之吻  — 自方場上有此卡 + 對手戰鬥位被 KO →
 *         擲幣 1 次，正面 +1 獎賞（本波實裝；卡面明文「不重複」）
 *         hook：engine.ts 的招式 KO 路徑，於計算 prizes 處加 hook bonus。
 *
 *   D. 規則 / 機制（4 張）
 *      7. 美洛耶塔ex｜出道演出 — 該寶可夢（attacker active）為美洛耶塔ex 時，
 *         先攻最初回合也可使用招式（本波實裝）
 *         hook：engine.ts ATTACK handler + getAvailableAttacks 的「先攻最初回合不能攻擊」
 *           gate，加 helper bypass。
 *      8. 古空棘魚｜潛入記憶  — 場上有此卡 → 自方進化寶可夢可使用「進化前持有的所有招式」
 *         [DEFERRED]：需 getEffectiveAttacks / canAffordAttack / UI 路徑全面合併
 *           evolvedFromStack 之卡片招式集合；招式名顯示與選擇 UI 都要改。
 *      9. 洛托姆ex｜多重轉接  — 場上有此卡 → 自方「洛托姆」可附 2 張道具
 *         [DEFERRED]：CardInstance.toolAttached 為單一物件，要改 array；
 *           整個 ATTACH_TOOL / TOOL_ON_DAMAGED / TOOL_PRIZE_BONUS 等所有 tool hook
 *           都要 loop 處理。資料結構大改動，獨立 wave 處理。
 *     10. 瑪機雅娜｜自動治癒  — 戰鬥場上有此卡 + 從手牌附能量到任何寶可夢 → 被附目標 +90 HP
 *         （本波實裝；hook 在 engine.ts 的 ATTACH_ENERGY 後）
 *
 * 設計：
 *   - 本檔集中提供 helper（hasBugAegislashShield / hasMagmarFlowing 等）讓
 *     engine.ts 引用，避免邏輯散落在多處。
 *   - 「球形盾牌」走 effects.ts resolveBenchGuard 路徑（已有對戰圓形 / 花之帷幔
 *     pattern）以 inline helper 實作。
 *   - 「奇跡之吻」走 PASSIVE_ON_KO 不適用（PASSIVE_ON_KO 是 defenderCard 的 ability，
 *     而波克基斯是 KO 同陣營非 defender），故 inline 在 engine.ts KO loop 中走自方場上掃描。
 *   - 「潛者捕捉」同上，inline 在 engine.ts KO 路徑掃自方場上獵斑魚。
 *   - Iron Rule 12：所有對 effects.ts 內 Map 的 .set() 必須包進 register() function，
 *     由 effects.ts 自己 body 末端呼叫。
 */

import type { CardInstance, GameState } from '../../types';
import type { Card } from '$lib/cards/types';
import { regR, updatePlayer, addLog, withPending, fireOnHandEnergyAttached, fireSpecialEnergyOnHandAttach } from '../_shared';  // v5.464：潛者捕捉確認選單 resolver；⭐v6.540 從手牌附能的反應順序
// ⭐ v6.196：特性生效性中央述詞（取代本檔原本的 local hasAbilityOnSide/hasAbilityOnActive）
import {
  hasAbilityOnSide,
  hasAbilityOnActive,
  countEffectiveAbilityOnSide,
} from './v3001_g3_wave3';
import { isBasicEnergyOfType } from '../../selection-filter'; // v6.210：基本能量屬性判定收斂中央述詞（leaf，Check O 安全）
import { effectivePokemonTypesShared } from '../_shared'; // ⭐v6.702 場上有效屬性

// 導出 sentinel 防止 unused import warnings（與 v2999 同模式）
export type _v3000G3W2Sentinel = GameState | Card | CardInstance;

// ════════════════════════════════════════════════════════════════════════════
// 共用 helper：場上 ability holder 偵測
// ════════════════════════════════════════════════════════════════════════════

/**
 * ⭐ v6.196【中央收斂】原本本檔各自持有一份 local `hasAbilityOnSide` / `hasAbilityOnActive`，
 *   **只比對特性名、完全沒問特性此刻有沒有被消除** —— 於是【傳說的熔岩洞】
 *   「雙方場上所有進化寶可夢的特性全部消除。」在場時，本檔的
 *   球形盾牌(蟲甲聖 Stage1)／潛者捕捉(獵斑魚 Stage1)／奇跡之吻(波克基斯 Stage2)／
 *   熔岩波動(鴨嘴炎獸 Stage1) 仍照常生效（同 v6.145「中央述詞寫好≠消費點有接」那一族）。
 *   local 版整份刪除，改 re-bind 到 v3001_g3_wave3 的中央帶 gate 版本，
 *   杜絕 local helper 遮蔽中央版。
 */

// ════════════════════════════════════════════════════════════════════════════
// A1. 蟲甲聖｜球形盾牌
//
// 卡面：「只要這隻寶可夢在場上，自己的所有備戰寶可夢不會受到對手的寶可夢招式
//        的傷害與效果的影響。」
//
// 範圍：
//   - 持有者：場上（active 或 bench）有任一蟲甲聖。
//   - 受惠：自方所有「備戰」寶可夢（active 不在保護範圍）。
//   - 擋下類型：對手【招式】的【傷害】+【效果】(放指示物 / 異常狀態 / 拔能量 / 等)。
//   - 不擋：特性效果（如咒詛炸彈）— 卡面明文限制「招式」。
//
// hook：engine.ts 的 resolveBenchGuard 加分支（kind='attack-damage' 或 'attack-effect'
//   時皆檢查），在 defenderIdx 場上有球形盾牌 → blocked。
// ════════════════════════════════════════════════════════════════════════════
export function hasBugAegislashShield(
  state: GameState | undefined,
  defenderIdx: 0 | 1 | undefined,
  pool: Map<string, Card> | undefined,
): boolean {
  return hasAbilityOnSide(state, defenderIdx, pool, '球形盾牌');
}

// ════════════════════════════════════════════════════════════════════════════
// B4. 鴨嘴炎獸｜熔岩波動
//
// 卡面：「只要這隻寶可夢在場上，對手的【灼傷】的寶可夢因【灼傷】而放置的傷害
//        指示物的數量增加 3 個。」
//
// 範圍：
//   - 持有者：擁有此特性的玩家場上（=灼傷加害方視角）有任一鴨嘴炎獸。
//   - 受影響：對手身上正在進行灼傷寶可夢檢查時。
//   - 額外：+3 個指示物 = +30 傷害（基礎 20 → 50）。
//
// hook：engine.ts 的「灼傷 newBurnDmg = damage + 20」計算處；
//   當 oIdx（=對手 / 灼傷加害方）場上有鴨嘴炎獸時，回傳 +30 額外傷害。
//
// 疊加：v5.188 玩家回報應該疊加 — 卡面「只要『這隻』寶可夢在場上...指示物的數量增加 3 個」
//   「這隻」表示每隻獨立計算，2 隻 = +6 指示物 = +60 傷害，與灰塵山「不重複」明文無關。
//   修法：count 場上鴨嘴炎獸數量 × 30 (= 3 個指示物)
// ════════════════════════════════════════════════════════════════════════════
export function magmarFlowingBurnBonus(
  state: GameState | undefined,
  oppIdx: 0 | 1 | undefined,  // 灼傷加害方（鴨嘴炎獸的擁有者）
  pool: Map<string, Card> | undefined,
): number {
  // ⭐ v6.196：原本自己跑 inline 計數迴圈、沒經過 hasAbilityOnSide，也就沒問特性是否被消除
  //   （鴨嘴炎獸 stage=Stage1 進化 ⇒【傳說的熔岩洞】應消除熔岩波動）。改走中央計數述詞。
  return countEffectiveAbilityOnSide(state, oppIdx, pool, '熔岩波動') * 30;
}

// ════════════════════════════════════════════════════════════════════════════
// C5. 獵斑魚｜潛者捕捉
//
// 卡面：「每次當自己的【水】寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，
//        可使用 1 次。【昏厥】的寶可夢身上附加的『基本【水】能量』卡不丟棄，
//        而是全部放回手牌。」
//
// 範圍：
//   - 持有者：自方場上（含 active 或 bench）有任一獵斑魚。
//   - 受惠：被招式 KO 的自方寶可夢，且該寶可夢屬性為【水】。
//   - 動作：身上「基本【水】能量」(基本能量 + pokemonType=Water + name 含『水』)
//          從 koDiscard 移到 hand。
//
// hook：engine.ts KO 路徑，在 koDiscard 組裝後攔截過濾基本水。
//
// 疊加：卡面「每次當…可使用 1 次」— 是觸發頻率限制，不是「場上多隻只 1 次」。
//   每次招式 KO 都觸發（每次都把全部基本水回手）；此 helper 不需 NO_STACK。
// ════════════════════════════════════════════════════════════════════════════

/** 篩選：cardId 對應的卡是否為「基本【水】能量」。 */
export function isBasicWaterEnergy(cardId: string, pool: Map<string, Card>): boolean {
  const c = pool.get(cardId);
  if (!c) return false;
  // ⭐ v6.210：本函式原本是中央 isBasicEnergyOfType 的逐字複本（v5.464 註解已自承「對齊
  //   isBasicEnergyOfType 慣例」）⇒ 直接呼叫中央述詞，只保留「用 cardId 查 pool」這層外殼。
  return isBasicEnergyOfType(c, 'Water');
}

// v5.464：潛者捕捉確認選單 resolver — 由 engine KO 路徑設 modal-choice(effectKey='diver-catch-confirm')。
//   是(yes)→ held 基本水能量放回手牌 / 否(no)→ 進棄牌堆。held 能量存於 pending params.heldEnergy。
regR('diver-catch-confirm', (state, idx, iids, params) => {
  const choice = (iids ?? [])[0];
  const koName = (params?.koName as string | undefined) ?? '?';
  // >>> v6771-diver-from-discard
  // ⭐v6.771 與沉重接力棒排過順序的那一種：能量已在棄牌區，只記 iid（剩下的才放回手牌）
  if (Array.isArray(params?.heldIids)) {
    const ids = params.heldIids as string[];
    const back = state.players[idx].discard.filter(c => ids.includes(c.iid));
    if (choice !== 'yes' || back.length === 0) {
      return addLog(state, `「潛者捕捉」：選擇不回手 → ${back.length} 張「基本【水】能量」留在棄牌區`, idx);
    }
    return updatePlayer(addLog(state, `「潛者捕捉」：將 ${koName} 身上的「基本【水】能量」${back.length} 張放回手牌`, idx),
      idx, p => ({ ...p, hand: [...p.hand, ...back], discard: p.discard.filter(c => !ids.includes(c.iid)) }));
  }
  // <<< v6771-diver-from-discard
  const held = (params?.heldEnergy as CardInstance[] | undefined) ?? [];
  if (held.length === 0) return state;
  if (choice === 'yes') {
    return updatePlayer(
      addLog(state, `「潛者捕捉」：將 ${koName} 身上的「基本【水】能量」${held.length} 張放回手牌`, idx),
      idx, p => ({ ...p, hand: [...p.hand, ...held] }),
    );
  }
  return updatePlayer(
    addLog(state, `「潛者捕捉」：選擇不回手 → ${held.length} 張「基本【水】能量」進棄牌區`, idx),
    idx, p => ({ ...p, discard: [...p.discard, ...held] }),
  );
});

/** 自方場上是否有「獵斑魚｜潛者捕捉」可觸發 — defender 屬性必須是【水】。 */
export function canRelicanthDiverCatchTrigger(
  state: GameState | undefined,
  defenderIdx: 0 | 1 | undefined,
  defenderCard: Card | null | undefined,
  pool: Map<string, Card> | undefined,
  /** ⭐v6.702 昏厥那隻的實體：「【水】寶可夢」走場上有效屬性。
   *   已離場時：中央 hasEffectiveAbilityByInst 不檢查實體是否還在場上（找不到位置視為備戰），
   *   所以照樣以「昏厥當下最後的有效屬性」判定（審查 v6.702 P3-3 實測）。 */
  koInst?: CardInstance | null,
): boolean {
  if (!state || defenderIdx == null || !defenderCard || !pool) return false;
  // defender 必須是【水】寶可夢
  if (!effectivePokemonTypesShared(state, defenderIdx, koInst, defenderCard, pool).includes('Water')) return false;
  return hasAbilityOnSide(state, defenderIdx, pool, '潛者捕捉');
}

// ════════════════════════════════════════════════════════════════════════════
// C6. 波克基斯｜奇跡之吻
//
// 卡面：「只要這隻寶可夢在場上，每次當對手的戰鬥寶可夢【昏厥】時，自己擲 1 次硬幣。
//        若為正面，則多獲得 1 張獎賞卡。無論有多少隻擁有這個特性的寶可夢，
//        這個效果也不會重複。」
//
// 範圍：
//   - 持有者：自方場上（含 active 或 bench）有任一波克基斯。
//   - 觸發：對手「戰鬥位」寶可夢被任何方式 KO（招式 / 灼傷 / 中毒 等都算）。
//     注意：嚴格按卡面「對手的戰鬥寶可夢昏厥」— 對手備戰被 KO（罕見）不觸發。
//   - 效果：擲幣，正面 +1 獎賞。
//   - 卡面明文「不重複」→ 場上多隻仍擲 1 次。
//
// 本 helper 只判斷「是否觸發 + 持有者陣營 idx」；engine 自行擲幣 + 加獎賞。
//
// hook：engine.ts 招式 KO 路徑（也可在灼傷 / 毒 KO 路徑加，但本波先做招式 KO；
//   其他 KO 路徑由後續 wave 補）。
// ════════════════════════════════════════════════════════════════════════════
export function canTogekissMiracleKissTrigger(
  state: GameState | undefined,
  attackerIdx: 0 | 1 | undefined,  // 攻擊方（波克基斯的擁有者；KO 對手戰鬥位的人）
  pool: Map<string, Card> | undefined,
): boolean {
  return hasAbilityOnSide(state, attackerIdx, pool, '奇跡之吻');
}

// ════════════════════════════════════════════════════════════════════════════
// D7. 美洛耶塔ex｜出道演出
//
// 卡面：「這隻寶可夢在先攻玩家的最初回合也可使用招式。」
//
// 範圍：
//   - 持有者：「這隻寶可夢」=美洛耶塔ex 自己（即攻擊發動者必須是美洛耶塔ex）。
//   - 解除：先攻第一回合不能攻擊的引擎限制（state.isFirstTurn && aIdx === firstPlayerIdx）。
//
// hook：engine.ts ATTACK handler 與 getAvailableAttacks 的 first-turn gate，
//   增加 bypass：attacker.active 是美洛耶塔ex 且擁有「出道演出」特性 → 解除限制。
// ════════════════════════════════════════════════════════════════════════════
// v5.214 Bug 3：招式名稱白名單 — 卡面標記「這個招式在先攻玩家的最初回合也可使用」
//   audit 全卡池共 2 招：信使鳥|急速之禮 + 卡璞・鳴鳴|急速飛行。
//   engine.ts ATTACK + getAvailableAttacks 雙路徑檢查此白名單，bypass first-turn gate。
export const FIRST_TURN_USABLE_ATTACKS = new Set<string>([
  '急速之禮',    // 信使鳥
  '急速飛行',    // 卡璞・鳴鳴
  '早熟進化',    // 蛋蛋（v5.460 audit 補；卡面「這個招式可在先攻玩家的最初回合使用」）
  '急速信號',    // 電螢蟲（v5.460 audit 補；同上標記，亦在 BENCH_FILL_ATTACK_NAMES）
  '雷霆纏身',    // 雷公ex（v6.069 M6；卡面「這個招式在先攻玩家的最初回合也可使用」）
]);

export function hasMeloettaExDebut(
  /** ⭐ v6.204：改吃 state/ownerIdx —— 出道演出是 passive 特性，會被消除。 */
  state: GameState | undefined,
  ownerIdx: 0 | 1 | undefined,
  pool: Map<string, Card> | undefined,
): boolean {
  // ⭐ v6.204：美洛耶塔ex = Basic /【超】/ **ex** ⇒【鐵荊棘ex｜初始化】（規則寶可夢特性全消）
  //   打得到它；持有者必在戰鬥場才用得到招式 ⇒ 招式版暗夜羽擊與 passive 振翼髮｜暗夜羽擊亦然。
  //   兩個呼叫端傳的都是「該玩家的戰鬥位」⇒ 直接走中央 hasAbilityOnActive（已含全部消除來源）。
  return hasAbilityOnActive(state, ownerIdx, pool, '出道演出');
}

// ════════════════════════════════════════════════════════════════════════════
// D10. 瑪機雅娜｜自動治癒
//
// 卡面：「只要這隻寶可夢在戰鬥場上，每次從自己的手牌將能量卡附於寶可夢身上時，
//        將那隻寶可夢恢復『90』HP。」
//
// 範圍：
//   - 持有者：自方戰鬥場上有瑪機雅娜（自動治癒）。注意：戰鬥場 only，不是全場。
//   - 觸發：自己（持有者陣營）從手牌附能量到任何寶可夢（含瑪機雅娜本人 / active / bench）
//   - 效果：被附能量的寶可夢恢復 90 HP（damage 減 90，但不低於 0）。
//
// 注意：卡面「從自己的手牌」→ 不是「從棄牌堆 / 牌庫」附加。能量輸送 / 能量回收 等
//   把能量從別處附加的招式不算（但本 helper 已由 ATTACH_ENERGY action 觸發點限定）。
//
// hook：engine.ts ATTACH_ENERGY handler 末端，附完能量後呼叫此 helper 算回血量。
// ════════════════════════════════════════════════════════════════════════════
export function magearnaAutoHealAmount(
  state: GameState | undefined,
  attacherIdx: 0 | 1 | undefined,  // 從手牌附能量的玩家
  pool: Map<string, Card> | undefined,
): number {
  // 戰鬥場上必須是瑪機雅娜（自動治癒）才生效
  return hasAbilityOnActive(state, attacherIdx, pool, '自動治癒') ? 90 : 0;
}

// ════════════════════════════════════════════════════════════════════════════
// v5.484：瑪機雅娜｜自動治癒中央套用 helper
//   卡面「每次從自己的手牌將能量卡附於寶可夢身上時，將那隻寶可夢恢復 90 HP」。
//   除了 engine ATTACH_ENERGY（手動附能）外，凡「特性/卡片從手牌附能量到自己寶可夢」
//   的 resolver（激動渦輪/金色火焰/火焰蹈舞/電氣流/烈火亂舞…）附完能量後都該呼叫它，
//   傳入「本次被附能量的目標 iid」。attacherIdx 戰鬥場有自動治癒才生效。
//   ⚠ 攻擊型「從手牌附能」(滿載心田/吃飽先等)的攻擊者本身佔住 active≠瑪機雅娜，
//     不可能與自動治癒共存，故不需接（只接特性/卡片路徑）。
export function applyMagearnaHandAttachHeal(
  state: GameState,
  attacherIdx: 0 | 1,
  targetIids: string[],
  pool: Map<string, Card>,
  /**
   * ⭐ v6.164：本次附到**該目標**的能量卡張數。卡面「**每次**從自己的手牌將能量卡附於
   * 寶可夢身上時，將那隻寶可夢恢復『90』HP」——與耿鬼ex｜侵蝕詛咒（官方 §17.21.F：
   * 一次附 2 張 → 4 個指示物）同一個「每次＝每張」判準，一次附 N 張要恢復 90×N。
   * 呼叫端一次只附 1 張時可省略。
   */
  energyCardCount: number = 1,
): GameState {
  const perCard = magearnaAutoHealAmount(state, attacherIdx, pool);
  const healAmt = perCard * Math.max(1, Math.floor(energyCardCount));
  if (healAmt <= 0 || targetIids.length === 0) return state;
  const ids = new Set(targetIids);
  const healedNames: string[] = [];
  const heal = (inst: CardInstance): CardInstance => {
    if (!ids.has(inst.iid) || (inst.damage ?? 0) <= 0) return inst;
    healedNames.push(pool.get(inst.cardId)?.name ?? '?');
    return { ...inst, damage: Math.max(0, (inst.damage ?? 0) - healAmt) };
  };
  let s = updatePlayer(state, attacherIdx, p => ({
    ...p,
    active: p.active ? heal(p.active) : p.active,
    bench: p.bench.map(heal),
  }));
  if (healedNames.length > 0) {
    s = addLog(s, `「自動治癒」啟動：${healedNames.join('、')} 恢復 ${healAmt} HP`, attacherIdx);
  }
  return s;
}

// ════════════════════════════════════════════════════════════════════════════
// v3.0 register pattern（Iron Rule 12）
//
// 本檔目前的 helpers 都是 inline 用法（engine.ts 內 import 後呼叫），
// 沒有對 effects.ts 內 Map 做 .set() — 因此實際上不需要 register 函式，
// 但仍提供一個空的 register 函式以保持 wave 模板一致；effects.ts 仍呼叫此函式
// 即可（本波無 .set() 需要做，函式體為空）。
//
// 未來若要加 PASSIVE_ATTACK_BONUS / PASSIVE_DAMAGE_REDUCE_COND 等的 .set()，
// 可在此函式內加；不會踩 v2.999 的 ESM TDZ 坑。
// ════════════════════════════════════════════════════════════════════════════

let _v3000G3W2Registered = false;

export function registerV3000G3W2Passives(): void {
  if (_v3000G3W2Registered) return; // idempotent
  _v3000G3W2Registered = true;
  // 本波無對 effects.ts 內 Map 的 .set() 需要做；helpers 全部走 engine.ts inline import。
}

// >>> v6540-hand-attach-order
// ════════════════════════════════════════════════════════════════════════════
// ⭐⭐⭐v6.540「從手牌附能量」的兩組反應（自己的瑪機雅娜｜自動治癒 ↔ 對手的侵蝕詛咒／麻痺門牙）的**唯一入口**。
//
// 站長裁定（2026-10-12 第 6 項「請都依照官方 QA 處理」）＋官方 Q&A（PTCG_RULES L2036）：
//   Q「自己的戰鬥場上有特性『自動治癒』處於有效狀態的瑪機雅娜，對手的場上有特性『侵蝕詛咒』處於有效狀態的耿鬼ex。
//     此時，若從手牌將能量卡附加給瑪機雅娜，因特性『自動治癒』的效果恢復HP，與因耿鬼ex的特性『侵蝕詛咒』的效果
//     放置傷害指示物，何者先執行？」 A「可由瑪機雅娜的持有人選擇處理順序。」
//   麻痺門牙（對手招式留下的效果）同一個時點（「每次對手從手牌將能量卡附於…時」）⇒ 類推，一併由持有人選。
//
// 原本：手動附能固定「先詛咒、後治癒」；約 20 個特性／卡片附能路徑固定「先治癒、後詛咒」—— 兩條相反、都沒得選。
// 現在：所有路徑都呼叫本函式。
//   ・沒有自動治癒（或沒有任何反應）⇒ 照舊只跑 fireOnHandEnergyAttached（零差異）。
//   ・兩種順序的結果**完全相同**（盤面、選擇視窗，不看對戰紀錄）⇒ 直接先治癒（原本特性路徑的順序），不開視窗。
//   ・結果不同：
//       ・`ask: true`（手動附能，官方 Q&A 的情境）⇒ 開 modal-choice 由持有人選（AI 偏好的排第一）；
//       ・其他路徑（特性／卡片在效果中途附能，後面可能還接著選擇視窗或連續附能）⇒ 自動採持有人有利的順序
//         （這隻寶可夢不會因此昏厥優先，其次傷害較少）——**設計決定，沒有判例**，列入回報請站長確認。
//   ・任一種順序會開出選擇視窗（反應本身要選）⇒ 不比較、維持先治癒（原本行為）。
// ════════════════════════════════════════════════════════════════════════════
export type HandAttachOrder = 'heal-first' | 'react-first';
function _handAttachRun(state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>, n: number, order: HandAttachOrder): GameState {
  return order === 'heal-first'
    ? fireOnHandEnergyAttached(applyMagearnaHandAttachHeal(state, attacherIdx, [targetIid], pool, n), attacherIdx, targetIid, pool, n)
    : applyMagearnaHandAttachHeal(fireOnHandEnergyAttached(state, attacherIdx, targetIid, pool, n), attacherIdx, [targetIid], pool, n);
}
/** 比較兩種順序（純函式、試算不落地）。沒有自動治癒時回 null（只有一種效果，沒有順序可言）。 */
export function handAttachOrderOutcomes(
  state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>, n: number = 1,
): { differ: boolean; best: HandAttachOrder; comparable: boolean } | null {
  if (magearnaAutoHealAmount(state, attacherIdx, pool) <= 0) return null;
  const a = _handAttachRun(state, attacherIdx, targetIid, pool, n, 'heal-first');
  const b = _handAttachRun(state, attacherIdx, targetIid, pool, n, 'react-first');
  if (a.pendingSelection || b.pendingSelection) return { differ: false, best: 'heal-first', comparable: false };
  const sig = (x: GameState) => JSON.stringify([x.players, x.phase, x.winner ?? null, x.pendingPrizes ?? null, x.daydreamEndTurnPending ?? null]);
  const differ = sig(a) !== sig(b);
  const tgt = (x: GameState) => { const p = x.players[attacherIdx]; return p.active?.iid === targetIid ? p.active : p.bench.find(c => c.iid === targetIid) ?? null; };
  const ta = tgt(a), tb = tgt(b);
  // 持有人有利：這隻寶可夢還在場上（沒有因此昏厥）優先，其次傷害較少；平手先治癒（原本特性路徑的順序）
  let best: HandAttachOrder = 'heal-first';
  if (!ta && tb) best = 'react-first';
  else if (ta && tb && (tb.damage ?? 0) < (ta.damage ?? 0)) best = 'react-first';
  return { differ, best, comparable: true };
}
/** ⭐唯一入口：從手牌附能量後的自方自動治癒＋對手反應（侵蝕詛咒／麻痺門牙），依上面的規則決定順序。 */
export function applyHandAttachReactions(
  state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>, n: number = 1,
  opts?: { ask?: boolean },
): GameState {
  state = fireSpecialEnergyOnHandAttach(state, attacherIdx, targetIid, pool, n);   // ⭐v6.771 特殊能量「從手牌附於…時」（第 3 題）
  const cmp = handAttachOrderOutcomes(state, attacherIdx, targetIid, pool, n);
  if (!cmp) return fireOnHandEnergyAttached(state, attacherIdx, targetIid, pool, n);
  if (!cmp.differ) return _handAttachRun(state, attacherIdx, targetIid, pool, n, 'heal-first');
  if (!opts?.ask) return _handAttachRun(state, attacherIdx, targetIid, pool, n, cmp.best);
  const other: HandAttachOrder = cmp.best === 'heal-first' ? 'react-first' : 'heal-first';
  const text = (o: HandAttachOrder) => o === 'heal-first'
    ? '先「自動治癒」恢復 HP，再處理對手的效果（侵蝕詛咒／麻痺門牙）'
    : '先處理對手的效果（侵蝕詛咒／麻痺門牙），再「自動治癒」恢復 HP';
  return withPending(addLog(state, '從手牌附加能量：「自動治癒」與對手的效果同時觸發 ⇒ 由持有人選擇處理順序（官方 Q&A）', attacherIdx), {
    type: 'modal-choice', actorIdx: attacherIdx, sourcePlayerIdx: attacherIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'hand-attach-order',
    params: { label: '選擇處理順序', targetIid, n, options: [cmp.best, other].map((o) => ({ id: o, text: text(o) })) },
  });
}
regR('hand-attach-order', (st, idx, iids, params, pool) => {
  const targetIid = String(params?.targetIid ?? '');
  const n = Math.max(1, Math.floor(Number(params?.n ?? 1)));
  const pick = iids[0] === 'react-first' ? 'react-first' : 'heal-first';
  return _handAttachRun(st, idx, targetIid, pool, n, pick);
});
// <<< v6540-hand-attach-order
