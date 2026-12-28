/**
 * effects 模組共用基礎設施
 *
 * 這個檔案不含任何具體卡牌實裝，只提供：
 *   - EffectFn / ResolveFn / TrainerGuardFn 型別
 *   - TRAINER_EFFECTS / RESOLVERS / TRAINER_GUARDS 登錄表（Map 實例）
 *   - reg / regR / regG 登錄函式
 *   - 純粹的 state 工具函式（shuffle / updatePlayer / addLog …）
 *   - canPlayTrainer 閘門檢查
 *
 * effects.ts 與 effects/cards/*.ts 都從這裡 import，保證所有 reg() 寫到同一個
 * Map 實例。engine.ts 透過 effects.ts 的 re-export 取用同一個 Map 實例。
 *
 * v2.05 (Session 38b2)：從 effects.ts 抽離，作為模組化第一步骨架。
 */

import { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';
import { isAllPowerSoulBlocked, trainerDeckUsable } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）
import { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定
import type { Attack, Card } from '$lib/cards/types';
import { CLEAR_ON_EXIT_FLAGS, PERSIST_ON_EXIT_FLAGS } from '../instance-flags';
// v6.191 玳蘿：「超級進化寶可夢【ex】」中央述詞（selection-filter 只 import types，無循環）
// v6.250 險惡廢墟：「場上【基礎】寶可夢」中央述詞同樣來自 selection-filter（同一個 leaf）
import { isMegaExCard, isBasicPokemonOnField, isRocketTeamPokemonCard, readSelectionGroups, sanitizeSelectionSet, groupsTotalMax, selectionGroupIndex, type SelectionGroup } from '../selection-filter';
export { isRocketTeamPokemonCard };   // ⭐v6.551 定義搬到 selection-filter（leaf），原名 re-export
// ⭐v6.213 sameEvoName 的名稱正規化唯一來源（stage2-index 是 leaf，只 import type，無循環）
import { normalizeEvoVariantName } from '../stage2-index';
// ⭐v6.337 借招（複製他人招式）中央管線；copy-attack 只 import ../types，無循環
import { withCopyAttackChain, type CopyCandidate } from '../copy-attack';
// ⭐v6.565 對戰紀錄時間戳用遊戲時鐘（server-clock 是 leaf，零 import，無循環）
import { gameClockNow } from '../server-clock';
import type {
  GameState, PlayerState, CardInstance, PendingSelection, GameAction,
  SpecialCondition,
} from '../types';

// ══════════════════════════════════════════════════════════════════════════════
// 型別
// ══════════════════════════════════════════════════════════════════════════════

/** 即時或觸發 pendingSelection 的效果函式 */
export type EffectFn = (
  state: GameState,
  actorIdx: 0 | 1,
  pool: Map<string, Card>,
  cardInst?: CardInstance
) => GameState;

/** 玩家做完選擇後的繼續處理 */
export type ResolveFn = (
  state: GameState,
  actorIdx: 0 | 1,
  selectedIids: string[],
  params: Record<string, unknown> | undefined,
  pool: Map<string, Card>
) => GameState;

/** cardName → 可否打出此訓練家卡的前置檢查 */
export type TrainerGuardFn = (
  state: GameState,
  actorIdx: 0 | 1,
  pool: Map<string, Card>
) => boolean;

// ══════════════════════════════════════════════════════════════════════════════
// 登錄表（Map 實例；所有效果檔共享同一個實例）
// ══════════════════════════════════════════════════════════════════════════════

/** cardName（完全符合）→ 效果函式 */
export const TRAINER_EFFECTS = new Map<string, EffectFn>();

/** effectKey → resolver 函式 */
export const RESOLVERS = new Map<string, ResolveFn>();

/**
 * cardName → 可否打出此訓練家卡的前置檢查。
 * 返回 true 表示可打；false 表示缺少合法目標（例如夜間擔架棄牌區為空）。
 * 未註冊 guard 的卡片預設為可打出（保持向後相容）。
 */
export const TRAINER_GUARDS = new Map<string, TrainerGuardFn>();

// ══════════════════════════════════════════════════════════════════════════════
// 登錄函式
// ══════════════════════════════════════════════════════════════════════════════

export function reg(name: string, fn: EffectFn) {
  TRAINER_EFFECTS.set(name, fn);
}

export function regR(key: string, fn: ResolveFn) {
  RESOLVERS.set(key, fn);
}

export function regG(name: string, fn: TrainerGuardFn) {
  TRAINER_GUARDS.set(name, fn);
}

// ══════════════════════════════════════════════════════════════════════════════
// 攻擊 / 特性 型別 + 登錄表 + helper（v2.64 從 effects.ts 搬到這裡）
//
// 搬遷動機：子模組（effects/cards/*.ts）需要能註冊攻擊 PRE / POST 與特性。
// 過去 regPre / regPost / regA 是 effects.ts 內部 function，無法 import，
// 導致 Wave/ 預組專屬卡無法抽到子模組。搬到 _shared 後 ATTACK_PRE / POST /
// ABILITY_EFFECTS 變成「唯一 Map 實例」，effects.ts 仍然 re-export 維持
// engine.ts / +page.svelte 既有 import 路徑不變。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * ATTACK_PRE：招式宣告後、傷害計算前的效果。
 * 接收現在 state 與攻擊方索引，回傳 { state, damage }（damage 為本次招式實際傷害）。
 *
 * ATTACK_POST：傷害施加（含擊倒判定）後的效果。
 * 可觸發 pendingSelection 讓玩家做額外選擇；回傳新 state。
 */
export type AttackPreFn = (
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  action?: Extract<GameAction, { type: 'ATTACK' }>,
  sourceAttack?: Attack
) => {
  state: GameState;
  damage: number;
  invalidEnergySelection?: true;
  /** 招式傷害不計算弱點・抵抗力（Session 33）。 */
  skipWeakRes?: boolean;
  /**
   * v4.495：招式傷害不計算「抵抗力」（不影響弱點計算）。
   * 卡面寫「這個招式的傷害不計算抵抗力。」（岩石投擲 / 巨岩墜落 / 粗暴橫掃 / 衝天粉碎 等）。
   * 與 skipWeakRes 不同 — skipWeakRes 同時跳弱點和抵抗力。
   */
  skipResistance?: boolean;
  /**
   * v4.495：招式傷害不計算「弱點」（不影響抵抗力計算）。
   * 卡面寫「這個招式的傷害不計算弱點。」（竹蘭的花岩怪 激怒咒詛 等）。
   */
  skipWeakness?: boolean;
  /**
   * 招式傷害不計算對手戰鬥寶可夢身上的「附加效果」（Session 33）。
   * 包含被動減傷特性、防禦道具（福祿果等）、下次被攻擊 -N、條件式完全免疫。
   */
  skipDefEffects?: boolean;
  /**
   * v3.03 傷害公式拆解 — 若招式內部做了多步加法（如赫月 ex 瘋狂啃咬
   * 7×30 + 100），可回傳 breakdown 讓 ATTACK handler 把 base 拆成多個 + term，
   * UI 顯示「[210(指示物 ×30) +100(基礎) +30(腰帶)] ×2(弱點) = 680」更直覺。
   *
   * 規則：breakdown 各項 value 加總應等於 damage（否則以 damage 為主）；
   *       第一項當基礎 = term，其餘為 + term。空陣列 / undefined 維持舊行為。
   */
  breakdown?: { value: number; label: string }[];
};

/**
 * v2.156：第 4 個參數 action 為可選（保持向後相容）— 讓 POST 也能讀 ATTACK action 上
 * 玩家做的選擇（如 discardedEnergyIids），用於「PRE/POST 共享 chosenIids」的招式。
 *
 * 使用範例：激流水泵（option 招式）— 玩家在 PRE 階段挑選棄能量，POST 階段需要根據
 * 玩家是否棄了 ≥3 個能量決定要不要觸發「對手備戰受 120」picker。
 */
export type AttackPostFn = (
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  action?: Extract<GameAction, { type: 'ATTACK' }>
) => GameState;

export const ATTACK_PRE  = new Map<string, AttackPreFn>();
export const ATTACK_POST = new Map<string, AttackPostFn>();

/**
 * v5.722：copy-attack regPost 統一轉接被借招式的 ATTACK_POST，**傳 action**讓 borrowed 招式的
 *   regPost option 效果（「若希望」洗回/丟棄，如跳躍衝天回牌庫 / 金屬之錘丟鋼）能正確判 yes/no。
 *   原各 copy-attack(耀閃挑戰/揮指/技能大盜/暗黑底牌/欺詐/試著模仿/高傲指令)的 regPost 多漏傳 action
 *   → borrowed regPost 收 action=undefined → 預設 yes → 玩家選否仍被強制執行 option 效果(玩家回報)。
 *   (扮晶晶酒 v3.873 早已傳，現一併收斂到此中央 helper。)
 */
export function copyAttackPostDispatch(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,
  // ⚠ 收窄成 ATTACK：它要往下傳給 AttackPostFn，而那個型別的第 4 參數本來就是
  //   `Extract<GameAction, { type: 'ATTACK' }>`。兩個呼叫點都在 AttackPostFn 內部，本來就拿著 ATTACK。
  action?: Extract<GameAction, { type: 'ATTACK' }>,
): GameState {
  // ⭐ v6.337：改成**逐層回放**（原本是單一 pendingCopyAttackKey）。
  //   借招鏈時 PRE 由外而內 push，POST 這裡 shift 一層、呼叫那一層的 POST；
  //   若那一層自己也是借招卡，它的 POST 就是本函式 ⇒ 再 shift 一層，自然遞迴。
  //   ⚠ 舊寫法（單一欄位）在鏈式時會直接跳到**最深那一層**，把中間層的 POST 整個吃掉——
  //     例如「皮可西｜揮指」借到「火箭隊的貓老大ex｜高傲指令」時，
  //     卡面要求的「將翻到正面的卡放回牌庫並重洗」永遠不會執行。
  const keys = state.pendingCopyAttackKeys ?? [];
  if (keys.length === 0) return { ...state, pendingCopyAttackKeys: undefined, pendingCopyAttackSources: undefined };
  const [key, ...rest] = keys;
  // ⭐v6.703（審查 P2-2）：來源與 key 一一對齊，一起 shift
  const [src, ...restSrc] = state.pendingCopyAttackSources ?? [];
  const copiedPost = getAttackPost(key);
  // 這一層沒有註冊 POST ⇒ 鏈就到此為止（剩下的層級沒有回放路徑，整條清掉）
  if (!copiedPost) return { ...state, pendingCopyAttackKeys: undefined, pendingCopyAttackSources: undefined };
  const s: GameState = {
    ...state,
    pendingCopyAttackKeys: rest.length > 0 ? rest : undefined,
    pendingCopyAttackSources: restSrc.length > 0 ? restSrc : undefined,
    _activeCopySource: src,
  };
  const out = copiedPost(s, aIdx, pool, action);
  // 執行完這一層就還原成進來之前的標記（巢狀借招：內層結束後外層仍讀得到自己的來源；最外層還原成 undefined）
  // ⚠ 借來的 POST 若開了選擇視窗，之後的 resolver 讀不到這個標記（目前 faceAttackEffect 唯一的呼叫端十萬伏特沒有選擇視窗）
  return out._activeCopySource === state._activeCopySource ? out : { ...out, _activeCopySource: state._activeCopySource };
}

/**
 * ⭐ v6.338：借招轉接的回傳型別 —— 直接綁在 `AttackPreFn` 的回傳上。
 * 這樣「借來的招式能帶回哪些旗標」永遠等於「招式本來能回傳哪些旗標」，
 * 不會再出現「AttackPreFn 加了新欄位、借招路徑卻靜默少一欄」的漏轉發。
 */
export type CopiedAttackResult = ReturnType<AttackPreFn>;

/**
 * ⭐⭐⭐ v6.337：借招家族「轉接到被借招式」的**唯一出口**（PRE 階段）。
 *
 * 它做三件事，缺一不可：
 *   1. 把 `copiedKey` **push 進借招堆疊**，供 `copyAttackPostDispatch` 逐層回放 POST。
 *   2. 把**剩餘的借招鏈**（`restChain`）重新裝回 action 再往下傳。
 *      ⚠ 舊寫法是把**同一個 action 原封往下傳** —— 那正是玩家回報的 bug：
 *        上一層的 `{謎擬Ｑ.iid, 0}` 被下一層拿去索引多龍巴魯托ex 的招式陣列。
 *   3. ⭐ v6.338 站長裁示：弱點／抵抗力**一律以使用者（借招者）的屬性計算**，
 *      但被借招式卡面若自己寫著「不計算弱點・抵抗力」（或只寫其中一半），
 *      那個限制**屬於招式本身**，借過來的時候要跟著生效
 *      ⇒ `skipWeakRes` / `skipWeakness` / `skipResistance` / `breakdown` 一律**原樣轉發**。
 *      ⚠ v6.337 以前只有「火箭隊的謎擬Ｑ｜扮晶晶酒」是轉發的，其餘 7 張寫死 false
 *        ⇒ 借到「不計算弱點・抵抗力」的招式時仍然會算弱點（傷害被 ×2 灌水）。
 *      ⚠ 而 `skipWeakness` / `skipResistance`（v4.495 的半套旗標）在 v6.337 是**8 張全被吃掉**，
 *        因為中央出口只逐欄位列舉了 skipWeakRes 與 skipDefEffects —— 同一個 bug 的另一半。
 */
export function dispatchCopiedAttack(
  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,
  candidate: CopyCandidate,
  action: Extract<GameAction, { type: 'ATTACK' }> | undefined,
  restChain: { pokeIid: string; attackIndex: number }[],
): CopiedAttackResult {
  const copiedKey = `${candidate.ownerName}|${candidate.attackName}`;
  const s: GameState = {
    ...state,
    pendingCopyAttackKeys: [...(state.pendingCopyAttackKeys ?? []), copiedKey],
    // ⭐v6.703（審查 P2-2）：記下被借的是哪一張印刷的哪一招，POST 轉接時用
    pendingCopyAttackSources: [...(state.pendingCopyAttackSources ?? []), { cardId: String(candidate.ownerCardId), attackIndex: candidate.attackIndex }],
  };
  const next = withCopyAttackChain(action, restChain);
  const copiedPre = ATTACK_PRE.get(copiedKey);
  if (copiedPre) {
    // ⭐ v6.338：**整包原樣回傳**。用展開而不是逐欄位列舉 —— 以後 AttackPreFn 新增欄位時
    //   不會再靜默漏掉（v6.337 就是這樣把 skipWeakness / skipResistance / breakdown 吃掉的）。
    // 招式卡面條件由選中的版本決定。弱點與抵抗力仍由引擎依實際出招者計算。
    const sourceAttack = pool.get(candidate.ownerCardId)?.attacks?.[candidate.attackIndex];
    return { ...runAttackPreWithEnergySelection(copiedKey, copiedPre, s, aIdx, pool, next, sourceAttack) };
  }
  // 被借招式沒有註冊 PRE ⇒ 用印刷傷害（沒有招式文字可繼承 ⇒ 旗標一個都不設）
  return { state: s, damage: candidate.damage };
}

export function regPre(key: string, fn: AttackPreFn)   { ATTACK_PRE.set(key, fn); }
export function regPost(key: string, fn: AttackPostFn) { ATTACK_POST.set(key, fn); }
// >>> v6771-bench-full-attack
/**
 * v5.010：bench-fill 招式名清單（⭐v6.771 從 engine.ts 搬來）。
 *   ⭐v6.771（站長 2026-12-27 判定第 19 題；Q[556]、Q[324]、Q[938]、手冊 C-11）：備戰滿時**可以宣告**，但不看牌庫、不放置，招式就結束。
 *   含「呼朋引伴」(31+ 張卡共用同名招式 — 毒電嬰/大嘴娃/火狐狸/伊布/花舞鳥/巨翅飛魚/
 *   電飛鼠/小山豬/N的迷你冰/波波/袋獸/呆火駝/燭光靈/向尾喵/粉蝶蟲/謎擬Q/大顎蟻 等)
 *
 * v5.061：玩家回報 螺釘地鼠|呼喚同伴 在備戰滿時 UI 沒變暗（按鈕仍可點，
 *   點下去才看到「備戰區已滿」log）。Audit 全 JSON 後找出 17 個 bench-fill
 *   類同模式招式（牌庫搜尋/牌庫上方查看 → 把基礎/特定寶可夢放備戰），
 *   regPost 內部 helper 雖有 cap check (v5.041 修過)，但 UI 層只認「呼朋引伴」
 *   一個招式名 → 其他 17 個按鈕都沒變暗 + engine.ts:3592 dispatch 攔截也漏。
 *   v5.061 一次補進 set 解決雙層問題（UI 灰 + dispatch 擋）。
 *
 *   17 個新加：呼喚同伴(螺釘地鼠 M5)、呼喚夥伴(同卡日文版翻譯)、
 *     並排(蟲電寶 SV7)、傳喚之門(人造細胞卵 SV5K)、召集標誌(大吾的天秤偶 SVOD)、
 *     亮光增長(燈火幽靈 M5)、大地之門(哲爾尼亞斯 M1S)、家族行軍(一家鼠 SV8)、
 *     急速信號(電螢蟲 SV6)、戲法傳送門(超級妖火紅狐ex M-P-J)、
 *     招花(莉莉艾的花療環環 MC)、洛托呼喚(洛托姆 M2a)、無伴奏合唱(聒噪鳥 MC)、
 *     硃砂誘餌(米立龍ex SV8)、組成陣形(列陣兵 SV7)、群聚(呱呱泡蛙/強顎雞母蟲)、
 *     邀請之吻(迷唇姐 SV6)、香味(狗仔包 MC)
 *
 *   未來其他「強制把寶可夢放備戰」類招式可加進來。
 */
export const BENCH_FILL_ATTACK_NAMES = new Set<string>([
  '呼朋引伴',
  '呼喚同伴',
  '呼喚夥伴',
  '並排',
  '傳喚之門',
  '召集標誌',
  '亮光增長',
  '親送挑戰',
  '大地之門',
  '家族行軍',
  '急速信號',
  '戲法傳送門',
  '招花',
  '洛托呼喚',
  '無伴奏合唱',
  '硃砂誘餌',
  '組成陣形',
  '群聚',
  '邀請之吻',
  '香味',
  // ⭐v6.771 補齊（卡面整句只有「放置於備戰區」的招式；掃描守衛在 test-v6771-b-attacks 的 19-0）
  '增長', '皮卡皮卡大遊行', '歡迎曲', '前往渡魂', '復生火焰', '轟鳴呼聲', '王之號召',
]);
/** ⭐v6.771 取招式的 POST（engine 與借招鏈共用）：備戰沒有空位的「放置於備戰區」招式 ⇒ 不執行、只留一行紀錄。 */
export function getAttackPost(key: string): AttackPostFn | undefined {
  const fn = ATTACK_POST.get(key);
  const name = key.slice(key.indexOf('|') + 1);
  if (!fn || !BENCH_FILL_ATTACK_NAMES.has(name)) return fn;
  return (state, aIdx, pool, action) => state.players[aIdx].bench.length >= getOwnBenchLimit(state, aIdx, pool)
    ? addLog(state, `${name}：備戰區沒有空位，不放置寶可夢`, aIdx)
    : fn(state, aIdx, pool, action);
}
// <<< v6771-bench-full-attack
/**
 * ⭐v6.490「這個招式讓對手昏厥了」才會發生的效果（瑪夏多｜暗影側踢、具甲武者｜要害斬、
 *   鐵臂膀ex｜感激放大、未知圖騰｜神秘信號）。昏厥改在招式效果全部結束後才結算 ⇒ 這類效果
 *   不能再放在 ATTACK_POST（那時對手還沒昏厥），改由 engine 在昏厥結算之後呼叫。
 *   招式沒有讓對手昏厥時也會呼叫 ⇒ 函式自己判斷（讀 oppDamageKOdMeThisTurn 或對手戰鬥場）。
 */
export const ATTACK_AFTER_KO = new Map<string, AttackPostFn>();
export function regAfterKO(key: string, fn: AttackPostFn) { ATTACK_AFTER_KO.set(key, fn); }

/**
 * ⭐⭐ v6.350 中央：**per-attack** 的「這一招現在能不能使用」述詞。
 *
 * key ＝ `招式來源卡名|招式名` —— 與 engine 組 `effectKey` 的方式**完全相同**
 * （道具招式用道具名、借招用來源卡名），所以這三條路徑都會正確命中。
 * 回傳阻擋原因字串（會寫進對戰紀錄）；`null` ＝ 可以使用。
 *
 * ⚠⚠ 全站只有這一份：engine 的 ATTACK handler（拒絕並寫 log）與
 *   `getAvailableAttacks`（UI 反白）**共用同一支**。兩處各寫一份的下場見 v6.103／v6.131：
 *   「按鈕亮著卻送不出去」或「明明可以打卻反白」。
 * ⚠ 這是 **per-attack**。「這隻寶可夢的**所有**招式都不能用」那一型
 *   （力量抑制者／啟動限制／懶怠個性）走 engine 的 `selfAttackPreconditionBlock`，兩者不要混。
 */
// ⭐v6.438：登記表搬到 leaf 模組 attack-use-precondition.ts（借招候選 copy-attack.ts 也要問同一份，
//   而 copy-attack.ts 不可 import 本檔 ⇒ 會成環）。這裡原樣 re-export，既有 import 路徑不變。
export { ATTACK_USE_PRECONDITION, regAttackPrecondition } from '../attack-use-precondition';
export type { AttackUsePreconditionFn } from '../attack-use-precondition';

/**
 * 招式宣告時需要玩家選擇丟棄能量的宣告表。見 effects.ts 原註解說明。
 */
export interface PreDiscardSpec {
  min: number;
  max: number | null; // null = 不限上限（全部）
  /**
   * v2.143：scope 擴展支援手牌棄牌
   * - 'attacker' / 'any-own' / 'own-bench'：丟自身能量（原有）
   * - 'hand-rocket-supporter'：丟手牌中的「火箭隊」支援者（火箭羽毛）
   * - 'hand-tool'（v2.254）：丟手牌中的「寶可夢道具」（灰塵山|丟棄）
   * - 'binary-yes-no'（v2.255）：純 yes/no 選擇（蚊香泳士|跳躍衝天 等「若希望」招式）
   *   UI 顯示 yes/no 兩按鈕 overlay 而非能量列表；regPre 看 action.discardedEnergyIids 長度判斷：
   *   length=0 → no；length>=1 → yes（sentinel iid，不真的丟東西）
   * - 'self-counter-stepper'（v2.256）：玩家用 +/- 按鈕選 0~max 整數值（波盪水|蜿蜒割裂）
   *   UI 顯示 stepper overlay；regPre 看 action.discardedEnergyIids.length = 玩家選的 N。
   *   spec.min / spec.max 作為下/上限。spec.damagePerEnergy = 每個 counter 加的傷害。
   */
  scope: 'attacker' | 'any-own' | 'own-bench' | 'hand-rocket-supporter' | 'hand-tool' | 'hand-energy' | 'binary-yes-no' | 'self-counter-stepper' | 'hand-reveal';
  /**
   * v2.255：scope='binary-yes-no' / 'self-counter-stepper' 時的提示文字。
   *   choicePrompt：modal 主問句（例：「是否將自身回牌庫，增加 80 點傷害？」）
   *   choiceYesLabel / choiceNoLabel：yes/no 按鈕文字（預設「是」/「否」）。
   */
  choicePrompt?: string;
  choiceYesLabel?: string;
  choiceNoLabel?: string;
  /**
   * v2.256：scope='self-counter-stepper' 專用 — 每個 counter 對自身造成多少自傷（PRE 階段套用）。
   * 例：蜿蜒割裂 = 10（每個指示物 = 10 自傷）。
   */
  selfDamagePerCounter?: number;
  baseDamage: number;
  damagePerEnergy: number; // 對 hand-rocket-supporter 而言視為 damagePerCard
  /**
   * v2.129：min/max 的計數方式。
   * 'cards'（預設）：依玩家挑選的張數計算（過去行為）。
   * 'units'：依「能量單位數」累加 — 1 張燃火能量（附於進化）= 3 個無能量；
   *           1 張火箭隊能量 = 2 個。用於卡面寫「丟 N 個能量」的招式（如 分身連打）。
   * UI 比對 picked 累計 unit 數對 min/max；engine pre fn 透過 action.discardedEnergyIids
   * 仍照「卡張數」傳，需要 unit 倍率時自行解讀。
   */
  countMode?: 'cards' | 'units';
  /**
   * ⭐v6.456：「若希望，選擇 N 個這隻寶可夢身上附加的能量，放回／丟棄。**這個情況下**，〔追加效果〕」型——
   *   全有或全無的 opt-in 門檻 N（能量單位）。玩家要嘛不付（0，不發動追加效果），要嘛付到門檻才發動。
   *   ⚠⚠ 官方 Q&A（PTCG 搜判）：**身上不足 N 個時，把身上全部放回也算「這個情況下」**，追加效果照發動：
   *     ・厄鬼椪 水井面具ex 附 2 能量＋璀璨結晶，放回 2 個 ⇒ 可以對備戰造成 120（PTCG_RULES §17.25.F）
   *     ・狐大盜附 2 個惡能量用「技能大盜」借「激流水泵」⇒ 放回 2 個，備戰 120 照打（站長 2026-09-30 提供的搜判）
   *   ⚠⚠ 站長裁定（2026-09-30）：身上 **0 個**能量時門檻＝0 ⇒ 不用放回任何能量也照打追加效果（備戰 120），維持這樣。
   *     判例＝呆呆王「耀閃挑戰」借巨金怪「金屬之錘」的官方 QA：付出與追加效果是獨立事件，身上 0 個鋼能量也 +150
   *     （effects.ts 金屬之錘段落、v5.992 optInPay）。守衛 test-v6456 B4 釘住。
   *   ⇒ 實際門檻一律由 `preDiscardOptInThreshold(spec, 可付單位)` = min(N, 可付單位) 算出，
   *     **引擎、畫面、AI 三端共用這一支**（v6.455 以前三端各寫一份，畫面那份寫死「3，除非太晶＋璀璨結晶才 2」
   *     ⇒ 借招的狐大盜只有 2 能量時「確認」永遠按不下去——玩家回報的 bug）。
   */
  optInThreshold?: number;
  /**
   * v3.48：picker UI 顯示用動詞。預設 'discard'（保留多數招式的「丟棄」語意）。
   * 對少數「放回手牌 / 放回牌庫」類招式（忍者飛旋 / 叢林鞭打 / 時間爆炸 / 激流水泵）
   * 設為對應 verb，UI 標題與按鈕會顯示「放回手牌」/「放回牌庫」而非誤導的「丟棄」。
   */
  verb?: 'discard' | 'return-to-hand' | 'return-to-deck' | 'reveal'; // v6.078 'reveal'=給對手看（不移動卡）
  /**
   * v4.16：picker UI 限定的能量屬性（如忍者飛旋限【水】）。
   * 設此值後，picker 只顯示「視為該屬性」的能量：
   *   - 基本該屬性能量（pokemonType 或名稱含屬性）
   *   - 特殊該屬性能量（含名稱屬性）
   *   - 新衝天能量 (Stage2 host = 視為所有屬性)
   *   - 稜鏡能量 (Basic host = 視為所有屬性；Evolution host 不視為)
   * 不符的能量在 picker 內隱藏，避免玩家點選後被 regPre 退回。
   */
  // ⭐v6.349 補上 'Fairy'：原本少了【妖】，registerSelfDiscardMultiply 只好把 Fairy 當成
  //   「不設 picker 過濾」（picker 全放行）而 regPre 仍然過濾 ⇒ 兩端不一致的第二個洞。
  energyTypeFilter?: 'Grass' | 'Fire' | 'Water' | 'Lightning' | 'Psychic' | 'Fighting' | 'Darkness' | 'Metal' | 'Dragon' | 'Colorless' | 'Fairy';
  /**
   * v6.078：picker 只顯示「**基本**能量卡」（subtype === 'Basic'）。
   *   用於卡面寫「將…身上附加的任意數量的**基本能量卡**丟棄」的招式（電擊魔獸｜電壓錘）。
   *   ⚠ 與 energyTypeFilter 正交：energyTypeFilter 篩「視為某屬性」（含特殊/古舊/稜鏡），
   *     basicEnergyOnly 篩「卡片本身是基本能量」。同時設定 = 兩者都要滿足。
   *   ⚠ 沒有這個欄位時 regPre 仍會過濾掉特殊能量，但 picker 會**顯示**它們 →
   *     玩家勾了 3 張只丟得掉 2 張、傷害對不上（UI 與引擎不一致）。
   */
  basicEnergyOnly?: boolean;

  /**
   * v6.078：scope='hand-reveal' 專用 —— 「從自己的手牌將**任意數量**的○○**給對手看過後**，
   *   造成…傷害」型招式（雙劍鞘｜劍武備、變隱龍｜鮮豔鞭打）。
   *   ⚠ 這類招式**不移動任何卡**（只揭示），regPre 不可動 hand。
   *   ⚠ 卡面寫「任意數量」→ 必須由玩家挑，**禁自動全展示**：少展示是有意義的選擇
   *     （手牌內容是隱藏資訊，玩家可能不想讓對手知道自己握著幾張）。
   *   ⚠ 揭示 = 公開資訊 → regPre 要用公開 addLog 列出被展示的卡名。
   *   handRevealNames：限定卡名（劍武備）；handRevealSupertype：限定大類（鮮豔鞭打＝寶可夢卡）。
   *   兩者都設時取交集；都不設 = 手牌全部可選。
   */
  handRevealNames?: string[];
  handRevealSupertype?: 'Pokemon' | 'Trainer' | 'Energy';
  /** picker 標題/說明用的中文描述（例：「寶可夢卡」） */
  handRevealLabel?: string;
  /**
   * v5.992：「若希望，付出（丟棄/放回）N 個能量 → 加傷/施加狀態」E-10 語義中央機制。
   * Wilson 官方裁定（金屬之錘 QA 一般化）：
   *   1. opt-in 一律可選（即使能量不足/為 0）；付得出多少付多少 = min(available, N)；
   *      固定加傷/施加狀態「照給全額」（付出與效果為獨立事件）。
   *   2. 設此欄位的招式 scope 必為 'binary-yes-no'：UI 第一段 yes/no；
   *      第二段由 UI 一般化處理（0 可付 → OPTIN_NO_PAYMENT sentinel；
   *      可付 ≤ N（或 N=null 全部）→ 自動全付；可付 > N → picker 強制選恰 N）。
   *   3. 引擎端 regPre/regPost 一律走 effects.ts resolveOptInPayment()，
   *      內含「opt-in 未足額自動補足」公平性防護（禁逐卡手刻 sentinel 分支）。
   */
  optInPay?: OptInPaySpec;
  /** ⭐v6.771：這個條件成立時才需要問玩家（花切舞：手牌夠丟才問「丟棄／不丟」）；沒有寫＝一律問。畫面一律經 preAttackChoiceSpec 取。 */
  askWhen?: (state: GameState, aIdx: 0 | 1, pool: Map<string, Card>) => boolean;
  /** 僅退標的舊招保留原本的單位選擇方式。 */
  legacyFixedDiscard?: boolean;
}

/** v5.992 見 PreDiscardSpec.optInPay */
export interface OptInPaySpec {
  /** 卡面「N 個」；null = 全部（時間爆炸/叢林鞭打/狂暴噴射） */
  payMax: number | null;
  /** 付出來源（目前僅支援攻擊方自身能量；擴充其他 scope 時同步 resolveOptInPayment） */
  scope: 'attacker';
  /** 付出動作；預設 'discard'。'return-to-deck' 會重洗牌庫 */
  verb?: 'discard' | 'return-to-hand' | 'return-to-deck';
  /** 只計「視為該屬性」的能量（host-aware energyProvidesType） */
  energyTypeFilter?: PreDiscardSpec['energyTypeFilter'];
  /** 'units'：卡面「N 個」以能量單位計（火箭隊=2 等）；預設 'cards' */
  countMode?: 'cards' | 'units';
}

/** v5.992 opt-in 但無可付能量時 UI 送出的 sentinel */
export const OPTIN_NO_PAYMENT = '__optin_no_payment__';
/** opt-in sentinel 集合（含舊版相容：金屬之錘 v4.46 / 耀閃挑戰借招 / binary yes-token） */
export const OPTIN_SENTINELS = new Set<string>([OPTIN_NO_PAYMENT, '__metal_hammer_no_metal__', '__yaoshan_borrowed_yes__', 'yes-token']);

export const ATTACK_PRE_DISCARD_CHOICE = new Map<string, PreDiscardSpec>();
/** ⭐v6.771 這一招現在出招前要不要開選擇視窗（要的話回傳宣告；askWhen 不成立 ⇒ undefined）。 */
export function preAttackChoiceSpec(key: string, state: GameState, aIdx: 0 | 1, pool: Map<string, Card>): PreDiscardSpec | undefined {
  const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);
  return spec && spec.askWhen && !spec.askWhen(state, aIdx, pool) ? undefined : spec;
}

// 只有 G 標的舊招式，維持原本的選擇方式；若有標準賽再版，須依新卡面重新審核。
export const LEGACY_FIXED_ENERGY_DISCARDS = [
  '尖牙陸鯊|力量爆破', '古劍豹|氣忿利刃', '噴火龍ex|爆焰旋渦', '火恐龍|大字爆炎',
] as const;

// 固定丟棄接到引擎的能量計數與屬性判斷；_shared 不反向匯入引擎。
type FixedDiscardRules = {
  eligible: typeof import('../effects').preDiscardEnergyEligible;
  unitCounter: typeof import('../engine').energyUnitCounter;
};
let fixedDiscardRules: FixedDiscardRules | undefined;
export function setFixedDiscardRules(rules: FixedDiscardRules): void {
  fixedDiscardRules = rules;
}

/** 固定 N 個自身能量丟棄；放回、張數倍率與其他選擇維持各自的規則。 */
export function fixedAttackEnergyDiscard(spec: PreDiscardSpec | undefined): spec is PreDiscardSpec & { scope: 'attacker'; countMode: 'units'; max: number } {
  return !!spec && !spec.legacyFixedDiscard && spec.scope === 'attacker' && spec.countMode === 'units'
    && (spec.verb ?? 'discard') === 'discard' && spec.min > 0 && spec.min === spec.max;
}

/**
 * 站長裁定 2026-12-02 依台灣官方「雷電尾」類推：指定丟 2 個，可以選雙重渦輪加基本雷。
 * 先驗實際出招者身上的卡；借招由 dispatchCopiedAttack 走同一個入口。缺額照可丟單位處理。
 */
export function runAttackPreWithEnergySelection(
  key: string, pre: AttackPreFn, state: GameState, idx: 0 | 1, pool: Map<string, Card>,
  action?: Extract<GameAction, { type: 'ATTACK' }>,
  sourceAttack?: Attack,
): ReturnType<AttackPreFn> {
  const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);
  const host = state.players[idx].active;
  if (!fixedAttackEnergyDiscard(spec) || !host || !action) return pre(state, idx, pool, action, sourceAttack);
  const rules = fixedDiscardRules;
  if (!rules) return { state, damage: 0, invalidEnergySelection: true };
  const available = spec.basicEnergyOnly || spec.energyTypeFilter
    ? host.energyAttached.filter(e => rules.eligible(host, e, pool, { basicOnly: spec.basicEnergyOnly, type: spec.energyTypeFilter }))
    : host.energyAttached;
  const unitOf = rules.unitCounter(pool, state, idx, host);
  const need = effectivePreDiscardMin(spec, available.reduce((sum, e) => sum + unitOf(e), 0));
  const iids = action.discardedEnergyIids;
  if (iids !== undefined && !Array.isArray(iids)) return { state, damage: 0, invalidEnergySelection: true };
  const picked = iids === undefined ? pickFewestEnergyCards(available, need, unitOf)
    : available.filter(e => iids.includes(e.iid));
  if ((iids !== undefined && iids.length !== picked.length) || !energySelectionValid(picked.map(unitOf), need, 'fixed')) {
    return { state, damage: 0, invalidEnergySelection: true };
  }
  return pre(state, idx, pool, { ...action, discardedEnergyIids: picked.map(e => e.iid) }, sourceAttack);
}

/**
 * v2.129：計算「丟棄這張能量卡」算幾個能量單位。
 * 鏡射 engine.ts canAffordAttack 內的特殊能量 unit 規則（但限縮為「discard 視角」）：
 * - 燃火能量 附於進化寶可夢（Stage1/Stage2）：3 個無能量；否則 1 個。
 * - 火箭隊能量：2 個（=2 顆無能量）。
 * - 稜鏡能量：1 個（卡面寫「視為 1 個所有屬性能量」— 屬性彈性，但只算 1 個）。
 * - 古舊能量 / 新衝天能量 / 其他特殊能量：1 個。
 * - 基本能量：1 個。
 * - 找不到卡：fallback 1 個。
 *
 * 用於 PreDiscardSpec.countMode='units' 的招式（如 分身連打）— UI 把玩家挑中的能量
 * 累加 unit 數對 spec.min/max 比對；不影響 engine 內 cost 匹配（後者已自有完整邏輯）。
 */
// v5.601：繁茂是否「有效」(holder 未被暗夜羽擊/黏著束縛/初始化消除) 的判定注入點。
//   _shared 為底層不能 import effects/v3001（循環依賴）→ effects.ts 載入時 setBloomEffectiveFn 注入
//   nullification-aware 的 hasBloomOnField；未注入時 fallback raw name 偵測（向後相容）。
let _bloomEffectiveFn: ((state: GameState, ownerIdx: 0 | 1, pool: Map<string, Card>) => boolean) | null = null;
export function setBloomEffectiveFn(fn: (state: GameState, ownerIdx: 0 | 1, pool: Map<string, Card>) => boolean): void {
  _bloomEffectiveFn = fn;
}

// v5.753：on-promote-to-active 特性(金屬之路 等)需查對手特性消除(暗夜羽擊/初始化/黏著束縛)。
//   _shared 為底層不能 import v3001(循環)→ effects.ts 載入時注入「active 位特性是否有效」判定。
//   未注入時 fallback：視為有效(向後相容)。回傳 true=可發動。
let _abilityHolderEffectiveFn: ((state: GameState, inst: CardInstance, card: Card, ownerIdx: 0 | 1, abilityName: string, pool: Map<string, Card>) => boolean) | null = null;
export function setAbilityHolderEffectiveFn(fn: (state: GameState, inst: CardInstance, card: Card, ownerIdx: 0 | 1, abilityName: string, pool: Map<string, Card>) => boolean): void {
  _abilityHolderEffectiveFn = fn;
}
/**
 * ⭐ v6.204：**指定 location** 版的注入點。上面那支會自己從 state 推 location，
 * 但「被 KO 當下」的實體可能已經被呼叫端移出場（resolveInfiniteShadowKo / fireDefenderOnKO），
 * 那時自推會一律得到 'bench' ⇒ 黏著束縛/暗夜羽擊的判定會錯。這支由呼叫端給 location。
 * 兩支都轉接到同一個中央述詞 isAbilityHolderEffective（不是第五份實作）。
 */
let _abilityHolderEffectiveFnLoc: ((state: GameState, inst: CardInstance, card: Card, ownerIdx: 0 | 1, abilityName: string, location: 'active' | 'bench', pool: Map<string, Card>) => boolean) | null = null;
// >>> v6494-promote-ability-ready-inject
/**
 * ⭐v6.494：「上場時可使用1次」特性此刻有沒有事可做（資源 gate）。判準只有 effects.ts 的
 *   promoteAbilityReady 一份，載入時注入（_shared 是 leaf，不能 import engine 的 energyProvidesType）。
 *   未注入時視為可用（向後相容）。
 */
let _promoteAbilityReadyFn: ((state: GameState, ownerIdx: 0 | 1, holder: CardInstance, abilityName: string, pool: Map<string, Card>) => boolean) | null = null;
export function setPromoteAbilityReadyFn(fn: (state: GameState, ownerIdx: 0 | 1, holder: CardInstance, abilityName: string, pool: Map<string, Card>) => boolean): void {
  _promoteAbilityReadyFn = fn;
}
// <<< v6494-promote-ability-ready-inject
export function setAbilityHolderEffectiveAtFn(fn: (state: GameState, inst: CardInstance, card: Card, ownerIdx: 0 | 1, abilityName: string, location: 'active' | 'bench', pool: Map<string, Card>) => boolean): void {
  _abilityHolderEffectiveFnLoc = fn;
}

/**
 * ⭐⭐⭐ v6.208 中央「場上有效屬性」述詞（`effects.ts getEffectivePokemonTypes`）的注入點。
 * `_shared.ts` 是底層、**不能** import `effects.ts`（循環相依，Check O）⇒ 沿用本檔既有的注入
 * 模式（同 `setBloomEffectiveFn` / `setAbilityHolderEffectiveAtFn`），轉接到**同一支**述詞，
 * **不是第二份實作**。
 * ⚠ 沒接上時 fallback 成印刷屬性＝維持舊行為（fail-open）；守衛 `2i` 會實跑釘住它一定接得上
 *   （v6.204 的 G2 教訓：注入點沒接上，所有測試照樣全綠）。
 */
let _effectiveTypesFn: ((state: GameState, ownerIdx: 0 | 1, inst: CardInstance | null | undefined, card: Card | undefined, pool: Map<string, Card>) => string[]) | null = null;
export function setEffectivePokemonTypesFn(fn: (state: GameState, ownerIdx: 0 | 1, inst: CardInstance | null | undefined, card: Card | undefined, pool: Map<string, Card>) => string[]): void {
  _effectiveTypesFn = fn;
}
/** 給 `_shared.ts` 內部用的「場上有效屬性」讀取口（轉接注入的中央述詞）。 */
export function effectivePokemonTypesShared(
  state: GameState | undefined, ownerIdx: 0 | 1 | undefined,
  inst: CardInstance | null | undefined, card: Card | undefined,
  pool: Map<string, Card> | undefined,
): string[] {
  if (_effectiveTypesFn && state && ownerIdx != null && pool) return _effectiveTypesFn(state, ownerIdx, inst, card, pool);
  return card?.pokemonType ? [card.pokemonType] : [];
}

/**
 * v5.998：「選擇N個能量丟棄」型招式(registerSelfDiscardMultiply/ATTACK_PRE_DISCARD_CHOICE)在可丟能量
 *   單位數 availableUnits < spec.min 時的有效最小丟棄數 = min(spec.min, availableUnits)。依官方 Q&A
 *   (黃玉伏特:附璀璨結晶減費/被扮晶晶酒複製,身上不足N能量→丟光現有、無條件傷害照給),丟棄是「招式效果」
 *   非「使用成本」,不足額不阻擋招式。UI 的 confirm/minOk gate 用此避免湊不滿N被卡住。
 */
export function effectivePreDiscardMin(spec: PreDiscardSpec, availableUnits: number): number {
  return Math.min(spec.min, Math.max(0, availableUnits));
}

/**
 * ⭐v6.456 中央述詞：「若希望，選擇 N 個能量…。這個情況下…」的實際 opt-in 門檻（能量單位）。
 *   = min(spec.optInThreshold, 可付單位)；spec 沒宣告門檻 ⇒ undefined（不是這一型）。
 *   官方：身上不足 N 個時放回全部也算「這個情況下」（見 PreDiscardSpec.optInThreshold 的註解）。
 *   ⚠ availableUnits 要算「這一次實際出招的寶可夢」身上的能量（借招時＝借用者，不是原招式的持有者）。
 *   ⚠ 引擎（regPre／regPost）、畫面（確認鈕門檻）、AI（自動付款）三端必須都呼叫這一支，禁就地再寫一次判準。
 */
export function preDiscardOptInThreshold(spec: PreDiscardSpec | undefined, availableUnits: number): number | undefined {
  if (!spec || spec.optInThreshold === undefined) return undefined;
  return Math.min(spec.optInThreshold, Math.max(0, availableUnits));
}

export function getEnergyDiscardUnits(
  energyCardId: string,
  hostInst: CardInstance | null,
  pool: Map<string, Card>,
  state?: GameState,
  ownerIdx?: 0 | 1,
): number {
  const ec = pool.get(energyCardId);
  if (!ec) return 1;
  if (ec.name === '燃火能量') {
    if (!hostInst) return 1;
    const hc = pool.get(hostInst.cardId);
    const stage = hc?.stage ?? hc?.subtype;
    return (stage === 'Stage1' || stage === 'Stage2') ? 3 : 1;
  }
  if (ec.name === '火箭隊能量') return 2;
  // v4.07：新衝天能量 — 卡面「若附於 2 階進化寶可夢身上，視為提供 2 個能量」
  //   玩家回報甲賀忍蛙ex（Stage2）分身連打需丟 2 能量時無法用 1 張新衝天能量。
  //   依卡面「個」= units 解讀，Stage2 host → 2 units，否則 1 unit。
  if (ec.name === '新衝天能量') {
    if (!hostInst) return 1;
    const hc = pool.get(hostInst.cardId);
    const stage = hc?.stage ?? hc?.subtype;
    return stage === 'Stage2' ? 2 : 1;
  }
  // v5.449：大竺葵｜繁茂 — ownerIdx 側場上有繁茂時，自己寶可夢身上附加的「基本【草】能量」
  //   視為 2 個（與撤退費 totalEnergyUnits / 攻擊費 canAffordAttack 的繁茂處理一致）。
  //   玩家報：繁茂在場時激流水泵等「選 N 個能量」picker，草能量沒被當 2 個。
  if (state != null && ownerIdx != null && ec.subtype === 'Basic' && energyMatchesType(ec, 'Grass')) {
    const owner = state.players[ownerIdx];
    const bloomActive = _bloomEffectiveFn
      ? _bloomEffectiveFn(state, ownerIdx, pool)
      : [...(owner.active ? [owner.active] : []), ...owner.bench].some(c => pool.get(c.cardId)?.abilities?.some(a => a.name === '繁茂'));
    if (bloomActive) return 2;
  }
  return 1;
}

/**
 * v4.959：計「能量數」(units)，host-aware。
 *
 * 規則：
 *   - 一般能量卡：1 個
 *   - 新衝天能量 on Stage2 host：2 個（卡面「視為提供 2 個所有屬性的能量」）
 *   - 新衝天能量 on 非 Stage2 host：1 個
 *
 * 使用場合：招式 / 特性的「依能量數計傷害 / 擲幣次數 / 倍率效果」場合
 *   （中文卡面寫「能量」/「個」/「顆」按 unit 計）。
 *
 * 不適用：card-count 場合（如丟棄 N 張能量、撤退費用、條件 'energyAttached.length > 0'）。
 *
 * v5.541：改為委派 getEnergyDiscardUnits → 火箭隊能量=2、燃火能量(附進化)=3、新衝天(Stage2)=2、
 * 繁茂草(傳 state+ownerIdx 時)=2；其餘=1。host-aware 單一來源。
 */
// v5.834：對手/自身特殊狀態「跨三槽」讀取中央 helper（狀態自 v5.295 起 status/secondaryStatus/
//   tertiaryStatus 三槽，傷害狀態[中毒/灼傷]可能落在任一槽）。所有「若[狀態]則增傷/失敗」與
//   「特殊狀態數量×N」的招式一律走此 helper，杜絕只讀 1~2 槽的漏判。
export function hasStatusInAnySlot(
  inst: CardInstance | null | undefined,
  condition: SpecialCondition | readonly SpecialCondition[],
): boolean {
  if (!inst) return false;
  const conds = Array.isArray(condition) ? condition : [condition];
  return conds.includes(inst.status as SpecialCondition)
    || conds.includes(inst.secondaryStatus as SpecialCondition)
    || conds.includes(inst.tertiaryStatus as SpecialCondition);
}
/** 特殊狀態「個數」（三槽中非空的數量，0~3）。用於「特殊狀態的數量×N」型招式。 */
export function countSpecialConditions(inst: CardInstance | null | undefined): number {
  if (!inst) return 0;
  return (inst.status ? 1 : 0) + (inst.secondaryStatus ? 1 : 0) + (inst.tertiaryStatus ? 1 : 0);
}

/**
 * ⚠⚠⚠ v6.385：`state` / `ownerIdx` 從 optional 改成**必填**（拿不到場上脈絡就明確傳 `null`）。
 *   它們決定「大竺葵｜繁茂」要不要把基本【草】算 2 個。optional 的時候「忘了傳」是**靜默**的：
 *   v6.069 修過 8 個呼叫點，後來新加的卡又漏回去 —— v6.385 的行為端 audit 實測抓到 6 張
 *   （代歐奇希斯／超能妙喵／蟲甲聖ex｜精神強念、巨鍛匠｜大橫掃、妖火紅狐｜能量風暴、
 *    班基拉斯ex｜壓碎）在繁茂在場時數字完全沒動。
 *   ⇒ 改必填之後，漏傳會是**編譯錯誤**，不可能再靜默少算。
 * ⚠ `ownerIdx` 必須是**能量持有者那一方**（繁茂卡面：「自己的所有寶可夢」）——
 *   數對手身上的能量時要傳 dIdx。
 */
export function countAttachedEnergyAsUnits(
  host: CardInstance,
  pool: Map<string, Card>,
  state: GameState | null,
  ownerIdx: 0 | 1 | null,
): number {
  // v5.541：收斂為「逐能量呼叫 getEnergyDiscardUnits（host-aware 單一來源）」。
  //   原本只算「新衝天能量 on Stage2 = 2」，漏算 燃火能量（附進化=3）/ 火箭隊能量（=2）。
  //   玩家報：青木的土龍節節ex|職務猛攻（擲與附加能量數相同次數）沒把燃火能量算 3 個。
  //   getEnergyDiscardUnits 統一處理：燃火(進化3/否則1)、火箭隊(2)、新衝天(Stage2=2)、
  //   稜鏡/古舊/基本(1)，並在傳入 state+ownerIdx 時套用「大竺葵|繁茂」基本草×2。
  let count = 0;
  for (const e of host.energyAttached) {
    const ec = pool.get(e.cardId);
    if (!ec || ec.supertype !== 'Energy') continue;
    count += getEnergyDiscardUnits(e.cardId, host, pool, state ?? undefined, ownerIdx ?? undefined);
  }
  return count;
}

/** pokémonName|abilityIndex → 效果函式 */
export const ABILITY_EFFECTS = new Map<string, EffectFn>();
/**
 * v4.4995：ABILITY_EFFECTS_BY_NAME — 新註冊 map (key = `${cardName}|${abilityName}`)
 *   解決同名卡同 abilityIndex 但不同 abilityName 撞 key 的問題（叉字蝠 SV6a 怨影使者 vs M4 夜間工作 等 9 組）。
 *   現有 125 個 regA 註冊仍使用舊 ABILITY_EFFECTS (cardName|abIdx)，dispatch 點先查 by-name 再 fallback by-index。
 */
export const ABILITY_EFFECTS_BY_NAME = new Map<string, EffectFn>();

export function regA(pokemonName: string, abilityIndex: number, fn: EffectFn) {
  ABILITY_EFFECTS.set(`${pokemonName}|${abilityIndex}`, fn);
}

/**
 * v4.4995：依「卡名 + ability 名字」註冊特性實作（避免同名卡撞 key）。
 *   推薦新註冊都用此 helper；舊 regA 漸進遷移。
 */
export function regAByName(pokemonName: string, abilityName: string, fn: EffectFn) {
  ABILITY_EFFECTS_BY_NAME.set(`${pokemonName}|${abilityName}`, fn);
}

/**
 * v4.4995 統一查詢：先 by-name (新)，找不到 fallback by-index (舊)。
 *   - cardName / abilityName / abIdx 都要傳，by-name 失敗時 fallback by-index
 */
export function getAbilityFn(cardName: string, abilityName: string, abIdx: number): EffectFn | undefined {
  return ABILITY_EFFECTS_BY_NAME.get(`${cardName}|${abilityName}`)
      ?? ABILITY_EFFECTS.get(`${cardName}|${abIdx}`);
}

export function hasAbilityFn(cardName: string, abilityName: string, abIdx: number): boolean {
  return ABILITY_EFFECTS_BY_NAME.has(`${cardName}|${abilityName}`)
      || ABILITY_EFFECTS.has(`${cardName}|${abIdx}`);
}

// v5.991：runtime 特性註冊自檢網 — 對戰頁載入後抽測數個「核心主動特性」是否已註冊。
//   任一 miss = effects 註冊不完整(SW 供舊 chunk / chunk 載入失敗 / module-init 循環相依 TDZ),
//   會造成「場上寶可夢的特性按鈕靜默消失」(玩家回報:神奇糖果進化黑夜魔靈當回合咒詛炸彈按鈕沒出現)。
//   sentinel 皆為 effects.ts 核心自身昏厥特性,任一 miss 幾乎代表整個 effects 核心註冊未完成。
const ABILITY_REGISTRY_SENTINELS: Array<[string, string, number]> = [
  ['黑夜魔靈', '咒詛炸彈', 0],
  ['彷徨夜靈', '咒詛炸彈', 0],
  ['三合一磁怪', '過度放電', 0],
];
export function selfCheckAbilityRegistry(): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  for (const [cn, an, idx] of ABILITY_REGISTRY_SENTINELS) {
    if (!hasAbilityFn(cn, an, idx)) missing.push(`${cn}｜${an}`);
  }
  return { ok: missing.length === 0, missing };
}

/**
 * 寶可夢「上備戰時」觸發表（cardName → EffectFn）。
 * engine.ts 會在 PLAY_BASIC 成功後查此 map，有則觸發（pendingSelection 或即時）。
 *
 * v2.65：從 effects.ts 搬到 _shared，讓子模組（例如 maroon_dragon_deck）能直接
 * `import { BENCH_PLACE_TRIGGERS } from '../_shared'`，維持單一 Map 實例。
 */
export const BENCH_PLACE_TRIGGERS = new Map<string, EffectFn>();

/**
 * 特殊能量「附加後」hook — engine.ts 的 ATTACH_ENERGY handler 在能量實際附加後，
 * 會查此 map：key = 特殊能量卡名，fn(state, actorIdx, targetIid, pool) => newState。
 * 若目標寶可夢不符條件（例：感應【超】只對【超】寶可夢生效），fn 內部自行判斷並可略過。
 *
 * v2.66：從 effects.ts 搬到 _shared，讓子模組能直接 `.set(...)` 註冊。
 */
export type AttachEnergyHookFn = (
  state: GameState,
  actorIdx: 0 | 1,
  targetIid: string,
  pool: Map<string, Card>,
) => GameState;
export const SPECIAL_ENERGY_ATTACH = new Map<string, AttachEnergyHookFn>();

/**
 * v5.919 火箭隊能量 附著限制中央 sweep — 卡面「這張卡只可附於『火箭隊的寶可夢』身上,
 *   若附於『火箭隊的寶可夢』以外的寶可夢身上,則將其丟棄」。
 *   原僅手動附加(SPECIAL_ENERGY_ATTACH hook)檢查;效果移動(手持循環扇/能量轉移/小灰怪招式/
 *   進化改名等)漏 → 中央 sweep:對玩家 idx 的 active+bench,host 名稱不含「火箭隊的」→
 *   其身上所有「火箭隊能量」移到棄牌區。idempotent(無違規回原 state);dispatcher 末端雙邊呼叫。
 *   注意:富裕能量/感應【超】能量 的 attach hook 是「福利」(抽4/搜尋)非限制,不可在此重觸發,
 *   故本 sweep 只針對「火箭隊能量」這種『附非法對象即丟棄』的限制型特殊能量。
 */
export function discardIllegalRocketEnergy(
  state: GameState, idx: 0 | 1, pool: Map<string, Card>,
): GameState {
  const p = state.players[idx];
  const removed: CardInstance[] = [];
  const isRocketEnergy = (e: CardInstance): boolean => pool.get(e.cardId)?.name === '火箭隊能量';
  const scrub = (inst: CardInstance | null): CardInstance | null => {
    if (!inst) return inst;
    if (isRocketTeamPokemonCard(pool.get(inst.cardId))) return inst; // 合法 host,保留（⭐v6.551 中央判準）
    const illegal = inst.energyAttached.filter(isRocketEnergy);
    if (illegal.length === 0) return inst;
    removed.push(...illegal);
    return { ...inst, energyAttached: inst.energyAttached.filter(e => !isRocketEnergy(e)) };
  };
  const active = scrub(p.active);
  const bench = p.bench.map(b => scrub(b) as CardInstance);
  if (removed.length === 0) return state;
  let s = updatePlayer(state, idx, pl => ({ ...pl, active, bench, discard: [...pl.discard, ...removed] }));
  s = addLog(s, `火箭隊能量：附於非「火箭隊的寶可夢」身上 → 丟棄 ${removed.length} 張`, idx);
  return s;
}

/**
 * v2.175：特殊能量被動效果 maps（同 TOOL_* 模式）。
 *
 * 觸發點：
 *   1. SPECIAL_ENERGY_HP_BONUS — holder 有效 HP +N（影響 KO 判定 + UI 顯示）。
 *      fn(holderCard, ctx) => N。
 *      ⭐ v6.206：ctx 是**必填**的 —— 「附於【X】寶可夢」這種 gate 一律問 ctx.effectiveTypes
 *        （＝中央 getEffectivePokemonTypes 的結果，含雙重屬性／二重核心與特性消除閘），
 *        **禁止**再讀 holderCard.pokemonType（那是印刷屬性，狠辣椒ex 在場上是【草】＋【火】）。
 *        必填 ⇒ TS 會逼新的呼叫端回去讀卡面，不會靜默 fail-open。
 *   2. SPECIAL_ENERGY_RETREAT_MOD — holder 撤退成本修正（同 TOOL_RETREAT_MOD shape）。
 *      fn(holderCard, holderInst, ctx) => { reduceBy?, zero? }。
 *      ⭐ v6402-special-energy-ctx：ctx **必填**，理由同 1. —— 「附有這張卡的【X】寶可夢」
 *        一律問 ctx.effectiveTypes，禁止再讀 holderCard.pokemonType。
 *   3. SPECIAL_ENERGY_STATUS_IMMUNE — holder 對哪些特殊狀態免疫（被施加時忽略）。
 *      fn(holderCard, ctx) => Set<SpecialCondition>。空 Set 即不免疫。
 *      ⭐ v6.402：ctx **必填**，理由同上。
 *   4. SPECIAL_ENERGY_ON_DAMAGED — holder 在戰鬥場受到招式傷害時觸發（state mutate）。
 *      同 TOOL_ON_DAMAGED shape：fn(state, dIdx, aIdx, damage, pool) => state。
 *
 * Engine 檢索方式：iterate energyAttached，pool.get(name) 比對 map key。
 * （不像 TOOL_* 一張寶可夢只附 1 個道具，能量可附多張，所以要 iterate）
 */
/** v6.206：特殊能量 holder gate 的場上脈絡（effectiveTypes ＝中央有效屬性述詞的結果）。 */
export type SpecialEnergyHolderCtx = {
  state: GameState | undefined;
  ownerIdx: 0 | 1 | undefined;
  inst: CardInstance;
  pool: Map<string, Card>;
  /** ⭐ 中央 getEffectivePokemonTypes(state, ownerIdx, inst, holderCard, pool) 的結果。 */
  effectiveTypes: string[];
};
export const SPECIAL_ENERGY_HP_BONUS = new Map<string, (holder: Card, ctx: SpecialEnergyHolderCtx) => number>();
export const SPECIAL_ENERGY_RETREAT_MOD = new Map<string, (
  holder: Card, inst: CardInstance, ctx: SpecialEnergyHolderCtx,
) => { reduceBy?: number; zero?: boolean }>();
export const SPECIAL_ENERGY_STATUS_IMMUNE = new Map<string, (
  holder: Card, ctx: SpecialEnergyHolderCtx,
) => Set<SpecialCondition>>();
export const SPECIAL_ENERGY_ON_DAMAGED = new Map<string, (
  state: GameState, dIdx: 0 | 1, aIdx: 0 | 1, damage: number, pool: Map<string, Card>,
) => GameState>();

// ══════════════════════════════════════════════════════════════════════════════
// v2.372 — 探探鼠｜監視之眼支援：通用「移放傷害指示物」特性 set + helper
// ──────────────────────────────────────────────────────────────────────────────
// 探探鼠｜監視之眼（M4 068/083）卡面：「雙方的所有寶可夢身上放置的傷害指示物，
//   無法改放於其他寶可夢身上。」
// 這個 hook 統一在「特性可用性 gate」與「特性 callback 入口」兩處檢查；以後新增
// 任何「移放傷害指示物」類特性，只要把特性名稱加到 MOVE_DAMAGE_COUNTER_ABILITIES
// 即可自動受到監視之眼禁用，無需散落式 inline check。
//
// 命中清單來源：scripts 全資料庫掃描 abilities.effect 含「改放/移放/搬到/轉移到」
//   等動作詞 + 必含「傷害指示物」（v2.372 命中 2 條，覆蓋所有再印 set）。
//
// ⚠️ 維護鐵律：新增「將某寶可夢身上的傷害指示物搬到另一隻」類特性時：
//   1) 把特性名加進 MOVE_DAMAGE_COUNTER_ABILITIES
//   2) 在該特性的 regA callback 入口呼叫 isAbilityBlockedByOakEye()
//   3) engine.ts getUsableAbilities 已統一呼叫 isAbilityBlockedByOakEye ⇒ 特性按鈕不能按（不必另加）。
//      ⭐v6.531 站長改裁定（官方 Q&A PTCG_RULES L3004，取代 v6.049 的「可以按、按了才失效」）：
//      監視之眼有效時腎上腺腦力「不可以」改放 ⇒ 按鈕不能按。但特性本身**沒有被消除** ——
//      持有者仍然是「擁有特性的寶可夢」（例如仍會被雪妖女｜冰冷之帳打到，test-v6531 OE_snow 守）；
//      ⚠ 因此**不可以**用「特性消除」的機制實作（isAbilityHolderEffective 必須仍回 true）。
// ══════════════════════════════════════════════════════════════════════════════

/**
 * 「移放傷害指示物」類特性名稱集合 — 監視之眼 gate 的標籤源。
 * 增刪此 set 即同步影響 engine.ts ability gate 與各特性 regA 的 hasOakEye 判定。
 */
export const MOVE_DAMAGE_COUNTER_ABILITIES: ReadonlySet<string> = new Set([
  '腎上腺腦力',  // 願增猿（SV6/SV8a/M2a/MC/M-P-H 共 6 印）— 從己方搬最多 30 傷害給對手
  '火箭腦力',    // 火箭隊的以歐路普（SV10）— 火箭隊寶可夢身上指示物搬到自己其他寶可夢
]);

/**
 * v5.947 標記「本 action 中因『移動/改放傷害指示物』(非治療)而減少傷害的來源寶可夢 iid」。
 * markHealsByDamageDecrease(engine) 會跳過這些 iid,不誤標 healedThisTurn(活潑刀/活潑鮮花/活潑針
 * 的「本回合恢復HP」條件)。⚠通則:任何「移放/改放傷害指示物」效果(特性/招式/物品)在減少來源
 * damage 時一律呼叫此 helper — 移動指示物 ≠ 恢復HP(卡面權威)。
 */
export function markDamageCounterMovedFrom(state: GameState, ...iids: string[]): GameState {
  const prev = state._counterMoveSrcIids ?? [];
  const add = iids.filter(i => !!i && !prev.includes(i));
  if (add.length === 0) return state;
  return { ...state, _counterMoveSrcIids: [...prev, ...add] };
}

/**
 * 場上是否有「探探鼠」（任一方任一場上位置）— 通用 hook，給所有「移放傷害指示物」
 * 類特性的 gate / callback 入口共用。
 */
export function hasOakEye(state: GameState, pool: Map<string, Card>): boolean {
  // v4.921 火箭隊的監視塔 gate：探探鼠 pokemonType='Colorless'，
  // 場上有此 stadium 時雙方所有 Colorless 寶可夢的特性（含被動的「監視之眼」）
  // 全部消除 — 須在 helper 內檢查，否則 isAbilityBlockedByOakEye / regA 入口
  // 全部都會誤判監視之眼仍生效。
  // 用字面值 '火箭隊的監視塔' 比對避免從 effects/cards/stadiums.ts import
  // 造成循環依賴（stadiums.ts 已 import 自 _shared.ts）。
  const stadiumCard = state.activeStadium ? pool.get(state.activeStadium.cardId) : undefined;
  const rocketWatchtower = stadiumCard?.name === '火箭隊的監視塔';
  for (const ownerIdx of [0, 1] as const) {
    const p = state.players[ownerIdx];
    const all: CardInstance[] = [...(p.active ? [p.active] : []), ...p.bench];
    for (const pk of all) {
      const card = pool.get(pk.cardId);
      if (!card?.abilities?.some(a => a.name === '監視之眼')) continue;
      // 火箭隊的監視塔：Colorless 寶可夢特性失效，跳過此持有者
      if (rocketWatchtower && card.pokemonType === 'Colorless') continue;
      // ⭐ v6.202：上面那行只擋掉「監視塔」**一種**消除來源 —— 招式版暗夜羽擊
      //   （abilityNullifiedThisTurn）與 passive 振翼髮｜暗夜羽擊 都漏掉。
      //   _shared.ts 是底層模組、不能 import v3001／defense（anti-pattern-lint Check O）
      //   ⇒ 走既有注入點 _abilityHolderEffectiveFn（effects.ts 載入時注入
      //   hasEffectiveAbilityByInst，見 v6.202 的注入處），不另建第四份述詞。
      if (_abilityHolderEffectiveFn && !_abilityHolderEffectiveFn(state, pk, card, ownerIdx, '監視之眼', pool)) continue;
      return true;
    }
  }
  return false;
}

/**
 * ══ M6 傳說競技場（一張卡由兩張實體卡拼成）中央述詞 ══════════════════════
 *
 * ⚠ 依 hasOakEye(上方) 的既有慣例：**用字面值比對卡名**，不要從
 *   `effects/cards/stadiums.ts` import —— 那個檔已經 import 自本檔，會循環相依。
 *
 * 三張競技場（卡面逐字取自 static/cards/M6.json 的 rulesText）：
 *   ・傳說的海溝  ：雙方的所有寶可夢恢復HP時，恢復的HP改為2倍。
 *   ・傳說的山頂  ：雙方的【無】寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，被獲得的獎賞卡減少1張。
 *   ・傳說的熔岩洞：雙方場上所有進化寶可夢的特性全部消除。
 */
export const LEGEND_STADIUM_NAMES = new Set<string>([
  '傳說的海溝', '傳說的山頂', '傳說的熔岩洞',
]);

/** 目前場上競技場的卡名（沒有競技場則 undefined）。 */
export function getActiveStadiumName(
  state: GameState | undefined, pool: Map<string, Card> | undefined,
): string | undefined {
  if (!state || !pool) return undefined;
  const st = state.activeStadium;
  if (!st) return undefined;
  return pool.get(st.cardId)?.name;
}

/** 場上是否為指定名稱的競技場。 */
export function isStadiumActive(
  state: GameState | undefined, pool: Map<string, Card> | undefined, name: string,
): boolean {
  return getActiveStadiumName(state, pool) === name;
}

/**
 * 卡面「若場上有名稱中有『傳說』的競技場卡」（蓋歐卡｜狂暴漩渦、固拉多｜狂暴大地、
 * 小楓與小南的修行 共用）。
 * ⚠ 逐字對齊卡面用 `includes('傳說')`，**不要**改成枚舉 LEGEND_STADIUM_NAMES ——
 *   卡面判準就是「名稱中有『傳說』」，日後新卡自動涵蓋。
 */
export function hasLegendStadiumInPlay(
  state: GameState | undefined, pool: Map<string, Card> | undefined,
): boolean {
  return (getActiveStadiumName(state, pool) ?? '').includes('傳說');
}

/**
 * 傳說的山頂：被 KO 者是【無】寶可夢且**因對手的寶可夢招式傷害**昏厥 → 獎賞 −1。
 * 回傳要疊加到 prizeAdjust 的值（0 或 -1）。
 *
 * ⚠ 卡面「受到對手的寶可夢招式的**傷害**而【昏厥】」→ 只有招式傷害 KO 算：
 *   ・受傷反擊造成的 KO **不算**（反擊非招式，v5.981 Wilson 裁定）
 *   ・中毒／灼傷 checkup KO、放傷害指示物等效果 KO **都不算**（koByAttackDamage=false）
 * ⚠ 卡面寫「**雙方的**【無】寶可夢」→ 兩邊被 KO 都適用，不分持有者。
 */
export function legendPeakPrizeReduction(
  state: GameState | undefined,
  /** ⭐ v6.208：被 KO 的**場上實體**（必填）—— 化石在場上是【無】，只有實體上的 fossilOnField 看得出來。 */
  koInst: CardInstance | null | undefined,
  koCard: Card | null | undefined,
  /** ⭐ v6.208：被 KO 者的擁有者（必填）—— 中央有效屬性述詞要問「這個特性此刻還在不在」。 */
  koOwnerIdx: 0 | 1 | undefined,
  pool: Map<string, Card> | undefined,
  koByAttackDamage: boolean,
): number {
  if (!koByAttackDamage) return 0;
  // ⭐⭐⭐ v6.208 站長裁定：化石在場上是「HP60 的【無】屬性的【基礎】寶可夢」（rulesText 逐字）。
  //   原本這裡讀印刷 `koCard.pokemonType`，而化石卡是 Trainer/Item、pokemonType 為 null
  //   ⇒ 化石被招式 KO 時山頂**不減獎賞**（實測 1 張，卡面應為 0 張）。改走中央有效屬性述詞。
  if (!effectivePokemonTypesShared(state, koOwnerIdx, koInst, koCard ?? undefined, pool).includes('Colorless')) return 0;
  return isStadiumActive(state, pool, '傳說的山頂') ? -1 : 0;
}

/**
 * 此特性是否被「探探鼠｜監視之眼」禁用？= 屬於 MOVE_DAMAGE_COUNTER_ABILITIES
 *   且場上有探探鼠。caller 在 ability gate / callback 入口呼叫一次即可 short-circuit。
 */
export function isAbilityBlockedByOakEye(
  state: GameState, abilityName: string, pool: Map<string, Card>,
): boolean {
  if (!MOVE_DAMAGE_COUNTER_ABILITIES.has(abilityName)) return false;
  return hasOakEye(state, pool);
}

/**
 * ⭐⭐⭐ v6.257 中央述詞：「這張**卡（印刷）** 真的印著這個特性嗎？」
 *
 * 為什麼需要它（站長 2026-08-28 回報 → 全站 audit 出的第二個同型 bug）：
 * 同一個卡名在不同卡包會有**內容完全不同**的印刷，實作用卡名當 key 就全混在一起：
 *   ・堅果啞鈴【M4 061/083・J】abilities=[{ name:'整人擊落', … }]
 *   ・堅果啞鈴【SV11W 064/086・I】abilities=null（只有招式「強力鞭打」「金屬爪」）
 *   ・堅果啞鈴【SV11W 145/086・I】abilities=null
 * `triggerOakeyeMillIfApplicable` 舊碼只問 `card.name === '堅果啞鈴'` ⇒ 後兩張從牌庫
 * 被丟棄時也會把對手牌庫頂 8 張丟掉。
 *
 * ⚠ 為什麼不能一律用 `hasEffectiveAbilityByInst`（v6.196 的場上版中央閘）：
 *   那一支需要 owner + **場上** location 才問得出「特性此刻有沒有被消除」。
 *   整人擊落的卡面寫的是「這張卡因…效果而**從牌庫**被丟棄時」——
 *   卡此刻在牌庫／棄牌區，不在場上，場上版問不到。
 *   ⇒ 兩支分工：**場上**用 `hasEffectiveAbilityByInst`（含消除判定），
 *     **非場上**（牌庫／棄牌區／手牌）用本述詞（純卡面，不談消除）。
 *
 * ⚠ 效能（Rule 32）：無配置、無 regex、無 closure；`abilities` 為 null/空時第一行就退。
 *   與 `hasEffectiveAbilityByInst` 內部的比對規則**逐字相同**（嚴格 ===），
 *   零寬字元由卡庫守衛 test-card-db-integrity 負責（v6.117 教訓）。
 */
export function cardPrintsAbility(card: Card | null | undefined, abilityName: string): boolean {
  const abs = card?.abilities;
  if (!abs || abs.length === 0 || !abilityName) return false;
  for (const a of abs) if (a?.name === abilityName) return true;
  return false;
}

/**
 * v2.388 — 堅果啞鈴｜整人擊落 trigger 檢查
 * ─────────────────────────────────────────────────────────────────────────────
 * 卡面（M4 18481）：「在對手的回合，這張卡因對手的招式・特性・物品卡・支援者卡的
 *   效果而從牌庫被丟棄時，將對手的牌庫上方 8 張卡丟棄。」
 *
 * 在每個「對手讓我方牌庫被丟棄」的 resolver 結束時呼叫此 helper：
 *   triggerOakeyeMillIfApplicable(state, victimIdx, milledCards, pool)
 *
 * - victimIdx: 被 mill 的玩家（堅果啞鈴擁有者）
 * - milledCards: 從 victim 牌庫被丟到棄牌的卡清單
 *
 * 動作：若 milled 含「堅果啞鈴」+ 是對手的回合 → 對 oppIdx 牌庫頂 8 張丟棄。
 *
 * 已套用 trigger 的路徑（v2.388）：
 *   - effects.ts millOppDeckTopPost helper（涵蓋 巨炭山｜山崩、雄偉牙｜地盤崩壞、
 *     花岩怪｜崩山 10、鐵螯龍蝦｜喀嚓喀嚓 等所有「對手牌庫頂 N 張丟」招式）
 *   - effects/cards/v2360_j_mark_batch.ts 河馬獸｜龍捲風噴射（塔拉剛效果）
 *
 * 未套用 trigger 的路徑（已知但 follow-up）：
 *   - 紫竽（看對手牌庫頂 N 張選 1 張丟）— 對手主動讓己方牌庫丟，目前不在路徑
 *   - 「特殊紅牌」/「庫瑟洛斯奇的企圖」等對手手牌洗回牌庫類 — 不算「牌庫被丟棄」
 *   - 對手特性主動 mill 我方牌庫 — 目前 J 標 set 中無此類卡
 */
export function triggerOakeyeMillIfApplicable(
  state: GameState,
  victimIdx: 0 | 1,
  milledCards: CardInstance[],
  pool: Map<string, Card>,
): GameState {
  // 條件 1：milled 含**印著「整人擊落」的**堅果啞鈴
  // ⭐⭐⭐ v6.257：原本只比對卡名 `name === '堅果啞鈴'` ⇒ 同名但**沒有這個特性**的
  //   【SV11W 064/086・I】/【SV11W 145/086・I】（abilities=null，只有招式）從牌庫被
  //   丟棄時也會誤觸發「丟對手牌庫頂 8 張」。改走中央述詞 cardPrintsAbility。
  //   ⚠ 卡此刻在牌庫→棄牌區（非場上）⇒ 用卡面版述詞，不是場上版 hasEffectiveAbilityByInst。
  const hasOakNail = milledCards.some(c => cardPrintsAbility(pool.get(c.cardId), '整人擊落'));
  if (!hasOakNail) return state;
  // 條件 2：是「對手的回合」（victim 不是當前 active 玩家）
  const oppIdx = (1 - victimIdx) as 0 | 1;
  if (state.activePlayerIndex !== oppIdx) return state;
  // 動作：對手牌庫頂 8 張丟棄
  const oppPlayer = state.players[oppIdx];
  if (oppPlayer.deck.length === 0) {
    return addLog(state,
      '整人擊落：堅果啞鈴從牌庫被丟棄，但對手牌庫為空，無效果',
      victimIdx);
  }
  const milled = oppPlayer.deck.slice(0, 8);
  return updatePlayer(
    addLog(state,
      `整人擊落：堅果啞鈴從牌庫被丟棄 → 對手牌庫上方 ${milled.length} 張丟入棄牌區`,
      victimIdx),
    oppIdx,
    pl => ({ ...pl, deck: pl.deck.slice(milled.length), discard: [...pl.discard, ...milled] }),
  );
}


/**
 * v2.341：被動特性——對手附能時自動觸發。
 *
 * 鍵：寶可夢卡名；值：fn(state, gIdx, oppIdx, targetIid, pool)
 *   - gIdx    ：擁有此特性的寶可夢所屬玩家 index（發動方）
 *   - oppIdx  ：執行附能的對手玩家 index
 *   - targetIid：被附能的寶可夢 instance iid（發動方的寶可夢）
 *   回傳：更新後的 GameState
 *
 * 觸發點：engine.ts ATTACH_ENERGY handler，能量附著完成後。
 */
export const OPP_ENERGY_ATTACH_PASSIVE = new Map<string, (
  state: GameState,
  gIdx: 0 | 1,
  oppIdx: 0 | 1,
  targetIid: string,
  pool: Map<string, Card>,
) => GameState>();

// >>> v6771-hand-attach-energy-hook
/**
 * ⭐v6.771（站長 2026-12-27 判定第 3 題）：特殊能量卡面「**從手牌將這張卡附於**…身上時」（富裕能量、感應【超】能量…）
 *   不分「玩家手動附」或「招式／特性的效果附」（手冊 E-07，舉的例子就是富裕能量；Q&A 能量躍遷 × 感應【超】能量「會生效」）。
 *   原本只有 engine ATTACH_ENERGY 會觸發 ⇒ 收進「從手牌附能」的唯一出口 applyHandAttachReactions。
 *   剛附上的 n 張一律在目標 energyAttached 的最後面（全部呼叫端都是接在尾端）。後續視窗由 attacherIdx（附能的一方）回答。
 */
export function fireSpecialEnergyOnHandAttach(
  state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>, n: number = 1,
): GameState {
  const host = findOwnFieldPokemon(state, attacherIdx, targetIid)?.inst;
  if (!host) return state;
  let s = state;
  for (const e of host.energyAttached.slice(-Math.max(1, Math.floor(n)))) {
    const hook = SPECIAL_ENERGY_ATTACH.get(pool.get(e.cardId)?.name ?? '');
    if (hook) s = hook(s, attacherIdx, targetIid, pool);
  }
  return s;
}
// <<< v6771-hand-attach-energy-hook

/**
 * v5.539 中央收斂：「從手牌將能量附於寶可夢」後，觸發對手的被動反應（一勞永逸）。
 * 所有「從手牌附能」路徑——手動 ATTACH_ENERGY、以及各種以特性/招式從手牌填能
 * （碧綠之舞 / 固拉多|充溢之力 / 卡比獸|吃飽先 / 葉伊布|嫩葉之恩 / 熟成充能 / 岩石武裝 …）
 * ——在附完能量後都應呼叫此函式，避免漏觸發對手反應（玩家報：耿鬼ex|侵蝕詛咒 對特性填能沒生效）：
 *   ① OPP_ENERGY_ATTACH_PASSIVE（對手場上被動特性，如 耿鬼ex|侵蝕詛咒：在那隻寶可夢放 2 個傷害指示物）
 *   ② 帕奇利茲|麻痺門牙（target 有 paralyzeFangPending → 放 8 個傷害指示物 = +80 點）
 * 註：白日夢 endTurnOnOppAttachEnergy 需呼叫 END_TURN（engine 專屬，_shared 不能 import engine 避免循環），
 *     留在引擎手動 ATTACH_ENERGY 路徑；特性填能觸發白日夢屬罕見組合，暫不在此處理。
 * @param attacherIdx 附能方（其寶可夢得到能量）；對手 = 1 - attacherIdx
 * @param targetIid   得到能量的寶可夢 iid（在 attacherIdx 場上）
 */
export function fireOnHandEnergyAttached(
  state: GameState, attacherIdx: 0 | 1, targetIid: string, pool: Map<string, Card>,
  energyCardCount: number = 1,
): GameState {
  let s = state;
  // ⭐ v6.164【官方裁定】卡面措辭是「**每次**……將能量卡附於寶可夢身上時」——
  //   一次效果同時附 N 張能量卡 = 觸發 N 次，不是 1 次。
  //   官方 Q&A（PTCG RULES/PTCG_RULES.md）：
  //     §17.21.F L1511 「菜種的活力」為 1 隻備戰附 2 張【草】能量 → 侵蝕詛咒放置 **4 個**指示物。
  //     §17.37.A L2196 櫻花魚｜漸強波 造成傷害前從手牌附 **5 張**【水】能量 → **10 個**指示物。
  //   帕奇利茲｜麻痺門牙（M1S/MC，I 標）卡面同樣是「每次對手從手牌將能量卡附於……時，
  //   放置 8 個傷害指示物」，措辭平行 ⇒ 一併 per-energy-card。
  //   ⚠ 呼叫端一次只附 1 張時傳預設 1；一次附多張（金色火焰/漸強波/滿載心田/幸福禮物…）
  //     **必須**傳入實際張數，否則就是靜默的 under-count。
  // ⭐v6.530（審查 P3-3）：白日夢旗標在處理對手反應**之前**先讀——侵蝕詛咒可能當場把目標放到昏厥，之後就讀不到了。
  const _daydreamHit = (() => { const me0 = state.players[attacherIdx];
    const t0 = me0.active?.iid === targetIid ? me0.active : me0.bench.find(c => c.iid === targetIid);
    return t0?.endTurnOnOppAttachEnergyThisTurn === true; })();
  const reps = Math.max(1, Math.floor(energyCardCount));
  for (let _rep = 0; _rep < reps; _rep++) {
  // ① 對手場上被動特性（侵蝕詛咒 等）
  //   ⚠ 每一次 rep 都重讀場面：前一次的指示物可能已讓目標昏厥／場面變動。
  const opp = s.players[(1 - attacherIdx) as 0 | 1];
  const oppField: CardInstance[] = [...(opp.active ? [opp.active] : []), ...opp.bench];
  // v5.725：同名被動特性「疊加」——卡面「只要這隻寶可夢在場上…」是針對每一個持有者
  //   各自獨立觸發（同雪妖女｜冰冷之帳：場上 N 張 → 效果 ×N）。原以「特性名」全域 Set
  //   去重 → 場上 2 張耿鬼ex 的侵蝕詛咒只觸發 1 次（只放 20 應 40），玩家回報的 bug。
  //   改為「每個持有者實體」各觸發一次；僅在「同一張卡重複列同名特性」時於該卡內去重，
  //   避免單卡重複（卡資料正常不會重列，純防呆）。比照 PASSIVE_ATTACK_BONUS 的疊加原則
  //   （預設疊加，唯明文「不重複」者才 dedup）。OPP_ENERGY_ATTACH_PASSIVE 目前僅侵蝕詛咒，
  //   屬「每張各自生效」型，無「不重複」白名單需求。
  for (const inst of oppField) {
    const card = pool.get(inst.cardId);
    if (!card?.abilities) continue;
    const firedOnThisInst = new Set<string>();  // 僅卡內去重（防單卡重列同名）
    for (const ab of card.abilities) {
      if (firedOnThisInst.has(ab.name)) continue;
      const fn = OPP_ENERGY_ATTACH_PASSIVE.get(ab.name);
      if (!fn) continue;
      // ⭐ v6.202：原本**完全沒有** gate。耿鬼ex stage='Stage2' 且是規則寶可夢 ⇒
      //   【傳說的熔岩洞】與 鐵荊棘ex｜初始化 都打得到；在戰鬥場時暗夜羽擊兩型亦然，
      //   在備戰時黏著束縛（備戰 Stage2）也打得到。_shared 不能 import v3001/defense
      //   （Check O）⇒ 走既有注入點 _abilityHolderEffectiveFn（location 由它自己推）。
      if (_abilityHolderEffectiveFn
          && !_abilityHolderEffectiveFn(s, inst, card, (1 - attacherIdx) as 0 | 1, ab.name, pool)) continue;
      firedOnThisInst.add(ab.name);
      s = fn(s, (1 - attacherIdx) as 0 | 1, attacherIdx, targetIid, pool);
    }
  }
  // ② 帕奇利茲|麻痺門牙（target 有 paralyzeFangPending → +80）
  const me = s.players[attacherIdx];
  const tgt = me.active?.iid === targetIid ? me.active : me.bench.find((c) => c.iid === targetIid);
  if (tgt?.paralyzeFangPending) {
    const tName = pool.get(tgt.cardId)?.name ?? '?';
    const upd = (c: CardInstance): CardInstance =>
      c.iid === targetIid ? { ...c, damage: (c.damage ?? 0) + 80 } : c;
    s = updatePlayer(s, attacherIdx, (pl) => ({
      ...pl, active: pl.active ? upd(pl.active) : pl.active, bench: pl.bench.map(upd),
    }));
    s = addLog(s, `麻痺門牙：${tName} 因附加能量被放 8 個傷害指示物（+80 點）`, attacherIdx);
  }
  }  // end for _rep（v6.164 per-energy-card）
  // ⭐v6.530 引夢貘人｜白日夢（卡面：在下個對手的回合，若對手從手牌將能量附於受到這個招式的寶可夢身上，則對手的回合結束）。
  //   原本只寫在 engine ATTACH_ENERGY（手動附能）⇒ 碧綠之舞等特性／招式從手牌附能不會結束回合（官方 Q&A 不符）。
  //   收斂到「所有從手牌附能」的中央出口：清掉旗標、記下要結束誰的回合；**效果處理完**才由 applyAction 出口結束回合
  //   （PTCG_RULES，鬼之假面 × 白日夢：碧綠之舞附能後「可以」照樣抽 1 張）。
  {
    const me = s.players[attacherIdx];
    const tgt = me.active?.iid === targetIid ? me.active : me.bench.find(c => c.iid === targetIid);
    if (_daydreamHit) {
      const strip = (c: CardInstance): CardInstance => {
        if (c.iid !== targetIid) return c;
        const n = { ...c }; delete n.endTurnOnOppAttachEnergyThisTurn; return n;
      };
      const players = [...s.players] as [PlayerState, PlayerState];
      players[attacherIdx] = { ...me, active: me.active ? strip(me.active) : me.active, bench: me.bench.map(strip) };
      s = addLog({ ...s, players, daydreamEndTurnPending: attacherIdx }, '[白日夢]從手牌將能量附於受招式者 → 效果處理完後回合結束', attacherIdx);
    }
  }
  return s;
}

/**
 * ⭐v6.530「將那個（支援者的）效果作為這個招式的效果使用」型招式（九尾｜靈怪變化、魔牆人偶｜相仿秀）：
 *   支援者卡的**使用條件**（「這張卡只有在…才可使用」等，即 regG）不滿足 ⇒ 不能使用那個效果。
 *   官方 Q&A（PTCG_RULES L2403）：「…若從牌庫上方丟棄的1張卡為支援者卡『梅洛可』，那麼可以將棄牌區中的基本【火】能量卡
 *   附加給自己的寶可夢嗎？」「不可以。使用招式『靈怪變化』的玩家若無法滿足丟棄的『支援者』卡的使用條件，則無法使用這個效果。」
 *   （魔牆人偶｜相仿秀：卡面同一句「將那個效果作為這個招式的效果使用」⇒ **類推**，同一支判準。）
 *   判法：把那張支援者當成「在使用者手牌裡」再問一次 canPlayTrainer（regG 有些判準把手牌張數含這張卡算進去）。
 */
export function copiedSupporterConditionMet(
  state: GameState, actorIdx: 0 | 1, supporterInst: CardInstance, pool: Map<string, Card>,
): boolean {
  const name = pool.get(supporterInst.cardId)?.name;
  if (!name) return false;
  const players = [...state.players] as [PlayerState, PlayerState];
  players[actorIdx] = { ...players[actorIdx], hand: [...players[actorIdx].hand, { ...supporterInst, iid: supporterInst.iid + '__copycheck' }] };
  // ⚠ 用「作為招式效果」的來源判使用條件：regG 裡的「有沒有合法目標」會問支援者免疫（鰭之守護／緊張感…），
  //   那些免疫的前提是「從手牌使出」，複製時不適用（v6.262）⇒ 必須在 runAsCopiedSupporterEffect 裡問，否則化石會被誤判成沒有目標。
  return runAsCopiedSupporterEffect(() => canPlayTrainer(name, { ...state, players }, actorIdx, pool));
}

export function canPlayTrainer(
  cardName: string,
  state: GameState,
  actorIdx: 0 | 1,
  pool: Map<string, Card>
): boolean {
  // ⭐⭐⭐v6.201：v2.113 的蓋諾賽克特｜ACE消弭 判定**已從這裡移除**。
  //   它是這個述詞的第三份鏡射，而且是三份裡最糟的一份：只比對卡名 + `p.toolAttached`
  //   （沒查特性名、漏 extraTools、也沒問特性有沒有被消除）。
  //   canPlayTrainer 的兩個呼叫端**都已經先問過** engine 的 isAceCancelActive：
  //     ・engine.ts PLAY_TRAINER handler（`trainerCard.tags?.includes('ACE SPEC') && isAceCancelActive(...)`）
  //     ・engine.ts getPlayableTrainers（同一行條件）
  //   留著這一份只會讓 v6.201 對 isAceCancelActive 的「特性被消除就失效」修正在
  //   PLAY_TRAINER 這條路上**被它擋回去**。⚠ 不要再加回來。
  if (!trainerDeckUsable(state, actorIdx, cardName)) return false;   // ⭐v6.771 牌庫 0 張等「已知不會有任何變化」（唯一一份：usable-gates）
  const guard = TRAINER_GUARDS.get(cardName);
  return guard ? guard(state, actorIdx, pool) : true;
}

// ══════════════════════════════════════════════════════════════════════════════
// 純函式工具
// ══════════════════════════════════════════════════════════════════════════════

/**
 * v2.35：進化 name 同名判定（PTCG 規則：ex 和非 ex 同名卡是同一進化階級）。
 *
 * 例：`伊布` / `伊布ex` 都是 Basic，兩個都可進化為 `火伊布ex`。
 * 卡池裡 `evolvesFrom='伊布'` 的 `火伊布ex`，場上若擺 `伊布ex` 也應能當底。
 *
 * 因此所有 `evolvesFrom` vs `name` 的字串比對都要走這個 helper，
 * 忽略兩邊尾端的 `ex` 後綴後比對。
 *
 * 注意：這不是「容錯」而是「正確的進化規則」。scraper 資料若爬錯仍要修；
 * helper 只處理真正的 ex/非 ex 互通情境。
 */
/**
 * v3.78：取得 idx 玩家的 own bench 上限。
 * 預設 5；場上有「零之大空洞」 + 自己場上有「太晶」寶可夢時 → 8。
 * 內聯實作，不依賴 engine.ts（避免 effects → engine 循環 import）。
 * 與 engine.ts:getBenchLimit 保持邏輯同步。
 */
// v5.608 中央：「自己的最初回合」判定。
//   ⚠ state.turn 只在「後攻方 END_TURN」才 +1 → turn===1 涵蓋『雙方各自的第 1 個動作回合』
//   (先攻第1 + 後攻第1)。卡面「無法在自己的最初回合使用」要擋雙方第1回合 → 用 turn===1。
//   ❌ 不可用 state.isFirstTurn(那只涵蓋『先攻方第1動作回合』,後攻方第1回合已是 false → 會漏)。
export function isOwnFirstTurn(state: GameState): boolean {
  return state.turn === 1;
}

/**
 * ⭐ v6.305【中央】卡面寫死目標隻數的 picker 張數。
 *
 * 卡面「對手的N隻寶可夢各受到…」「在對手的N隻寶可夢身上各放置…」「選擇N隻…」
 * ——沒有「最多／若希望／任意」——就是**強制選滿**：可選目標 ≥ N 時必須剛好選 N 隻；
 * 不足 N 時必須把可選的全部選滿。玩家不得少選（站長 2026-09-04 裁定，酋雷姆｜三重冰霜）。
 *
 * 回 `{ minCount, maxCount }`（兩者恆相等），呼叫端直接展開進 withPending。
 * ⚠ 卡面有「最多N隻」的可選型（玻璃喇叭／惡之覺醒／阿杏的秘招）**不可**用本述詞，
 *   那類 minCount 由呼叫端依卡面另定。
 * ⚠ 過去四支同型 helper 各自重刻「Math.min(N, avail)」，其中一支寫成 minCount:1 而漏了
 *   ——本述詞就是要讓「算張數」只有一個出口。
 */
export function mandatoryTargetCount(cardCount: number, availableCount: number): { minCount: number; maxCount: number } {
  const n = Math.max(0, Math.min(cardCount, availableCount));
  return { minCount: n, maxCount: n };
}

export function getOwnBenchLimit(
  state: GameState,
  idx: 0 | 1,
  pool: Map<string, Card>,
): number {
  const s = state.activeStadium;
  if (!s) return 5;
  const stadiumCard = pool.get(s.cardId);
  if (stadiumCard?.name !== '零之大空洞') return 5;
  const player = state.players[idx];
  const all = [player.active, ...player.bench].filter((c): c is CardInstance => !!c);
  const hasTera = all.some(c => pool.get(c.cardId)?.tags?.includes('太晶'));
  return hasTera ? 8 : 5;
}

export function sameEvoName(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  // v5.307: PTCG TW 規則 — 「超級XXXex」(Mega Evolution ex) 與對應「XXXex」/「XXX」 屬同一進化階變體,
  //   進化判定 + 同名比對應視為同名. 例: 「超級龍頭地鼠ex / 龍頭地鼠ex / 龍頭地鼠」都同 Stage1.
  //   strip 順序: 先 strip 'ex' suffix, 再 strip '超級' prefix.
  // ⭐v6.213 那支 local normalize 搬到 `$lib/game/stage2-index`（leaf，零 import）成為唯一來源 ——
  //   2 階索引要用**逐字相同**的正規化才敢說「行為零變更」，兩份各寫一次就是漂移風險。
  //   ⚠ 判定結果一字未變：normalize 本身就是冪等且對稱的，`a === b` 那條捷徑仍留著。
  return normalizeEvoVariantName(a) === normalizeEvoVariantName(b);
}

/**
 * ⭐⭐⭐ v6.203 中央述詞：「手牌／牌庫的這張進化卡，能不能重疊到場上的那隻寶可夢身上」。
 *
 * 官方規則（`PTCG RULES/PTCG_RULES.md` §6）：
 *   L305「將進化卡重合至與左上方記載的進化前寶可夢**相同名稱**的寶可夢身上完成進化後，即可放置於場上。」
 *   L307/L315「自己的場上有名為『●●』的寶可夢，手牌中有記載了『從●●進化』的…」
 * ⇒ 進化來源比對必須**逐字相同**。
 * 官方另有明文（§17.45.I）：「『達摩狒狒』和『N的達摩狒狒』視為兩種不同名稱的寶可夢」
 * ⇒ 卡名前後綴不同就是不同名稱；「伊布」與「伊布ex」同理是兩張不同名稱的卡。
 *
 * ⚠⚠ **絕不可**改用 `sameEvoName()`。那支 helper 做的是「同進化階變體的同名判定」
 *   （超級XXXex / XXXex / XXX 視為同一階，v5.307 站長規則），用途是 **stage 分類**
 *   （isStage2PokemonCard / 神奇糖果的 Stage2→Stage1→Basic 鏈結推導），**不是進化合法性**。
 *   v2.35 當初把它同時當成進化 gate（註解寫「ex 和非 ex 同名卡是同一進化階級」——
 *   那句是錯的），造成「伊布ex 可以直接進化成葉伊布」等 5 組違規進化（v6.203 修）。
 *
 * ⚠ 唯一例外是**卡面自己開的洞**：伊布ex【虹色DNA】。它必須寫在 engine 的
 *   `canEvolveFromHandOnto()` 裡（因為要判「該特性此刻有沒有被消除」），
 *   **不可**回頭放寬本述詞 —— 沒有【虹色DNA】的伊布ex（例：M-P-J 172/M-P）不能進化。
 */
export function canEvolveOnto(
  evolvesFromName: string | undefined | null,
  baseCardName: string | undefined | null,
): boolean {
  if (!evolvesFromName || !baseCardName) return false;
  return evolvesFromName === baseCardName;
}

// >>> v6633-deck-evolve-all-power-soul
/**
 * ⭐v6.633「從牌庫選進化卡、直接放到場上的寶可夢身上完成進化」的唯一候選判準。
 *   ＝ 寶可夢卡 ＋ 進化來源逐字對得上（canEvolveOnto）＋ **不是「只可依據某特性放置於場上」的卡**。
 *   海豚俠ex｜全能靈魂：「這張卡只可依據『海豚俠』的特性『全能變身』的效果放置於場上」
 *   ⇒ 雙卵細胞球｜細胞進化、人造細胞卵｜細胞覺醒、彩粉蝶｜進化粉、火箭隊的尼多娜｜惡之覺醒 都不可以把它進化上去
 *   （v6.632 審查列出；同一句卡面的整人變身已於 v6.632 依官方 Q&A 排除，官方答案「不可以」）。
 *   畫面（+page.svelte 的 EvilAwakening:EvolveFrom 篩選）、AI、resolver 三處都呼叫這一份（filter 必須 === 能勾的）。
 */
export function canDeckEvolveOnto(evoCard: Card | undefined | null, baseCardName: string | undefined | null): boolean {
  if (!evoCard || evoCard.supertype !== 'Pokemon' || !evoCard.evolvesFrom) return false;
  if (isAllPowerSoulBlocked(evoCard)) return false;
  return canEvolveOnto(evoCard.evolvesFrom, baseCardName);
}
// <<< v6633-deck-evolve-all-power-soul

// >>> v6634-effect-bench-all-power-soul
/**
 * ⭐v6.634「效果把寶可夢卡直接放置於備戰區」的唯一可放判準（不含『基礎／屬性／名稱』等卡面條件，那些由各招自己再加）。
 *   ＝ 寶可夢卡 ＋ **不是「只可依據某特性放置於場上」的卡**（海豚俠ex｜全能靈魂）。
 *   卡面不限基礎的放備戰效果：米立龍ex｜硃砂誘餌、人造細胞卵｜傳喚之門、超級妖火紅狐ex｜戲法傳送門、
 *   下石鳥｜親送挑戰、刺龍王ex｜王之號召（【水】）—— 都不可以把海豚俠ex 放上備戰區（v6.633 審查列出）。
 *   候選（validIids）與 resolver 兩端都呼叫這一份（filter 必須 === 能勾的）。
 */
export function canEffectPlaceOnBench(card: Card | undefined | null): boolean {
  return !!card && card.supertype === 'Pokemon' && !isAllPowerSoulBlocked(card);
}
// <<< v6634-effect-bench-all-power-soul

/**
 * v2.246 完整 KO cause tracking — 統一 KO 記錄入口。
 *
 * 在每個 KO 發生點呼叫此 helper，會更新對應的 thisTurn counter
 * （oppAttackKOdMeThisTurn / oppAbilityKOdMeThisTurn 等）。
 *
 * 規則：
 * 1. 自 KO（victimIdx === activePlayerIndex）不計入 — 因為「對手主動 KO 我方」要求 attacker ≠ victim
 * 2. 寶可夢檢查階段 KO（中毒/灼傷/冰冷之帳 等）— **不要呼叫此 helper**，這是 checkup phase
 * 3. cause 'attack' = 招式造成傷害 KO；cause 'ability' = 主動特性 KO
 *
 * 用法範例：
 *   s = recordOppKO(s, dIdx, defenderCard, 'attack', pool);  // 招式 KO 對手
 *   s = recordOppKO(s, dIdx, targetCard, 'ability', pool);   // 咒詛炸彈 KO 對手
 */
export function recordOppKO(
  state: GameState,
  victimIdx: 0 | 1,
  victimCard: Card | undefined,
  cause: 'attack' | 'ability',
  byDamage: boolean = true, // v5.926 是否「因招式的傷害」昏厥（效果KO=false）→ 復仇家族只算 true
): GameState {
  // 自 KO：攻擊方 KO 自己的寶可夢（咒詛炸彈自爆等） — 不算入「對手主動 KO 我方」
  if (state.activePlayerIndex === victimIdx) return state;
  const isRocket = isRocketTeamPokemonCard(victimCard);   // ⭐v6.546 中央判準
  // v5.274 赫普家族 — 給「赫普的朽木妖|恐怖復仇」用 (卡面只計「赫普的」KO)
  const isHop = victimCard?.supertype === 'Pokemon'
    && (victimCard.name?.startsWith('赫普的') ?? false);
  // v5.928 阿響家族 — 給「阿響的凱羅斯|一力反攻」用(卡面只計「阿響的」KO)
  const isAxiang = victimCard?.supertype === 'Pokemon'
    && (victimCard.name?.startsWith('阿響的') ?? false);
  // v6.191 玳蘿 — 卡面只計自己的「超級進化寶可夢【ex】」昏厥。
  //   ⚠ 一律走中央述詞 isMegaExCard（selection-filter.ts），禁在這裡重寫
  //   「卡名以超級開頭 + subtype==='ex'」那條判準（全站共 4 個消費點）。
  const isMegaEx = isMegaExCard(victimCard);
  const fieldKey: keyof GameState = cause === 'attack'
    ? 'oppAttackKOdMeThisTurn'
    : 'oppAbilityKOdMeThisTurn';
  const rocketKey: keyof GameState = cause === 'attack'
    ? 'oppAttackKOdMyRocketThisTurn'
    : 'oppAbilityKOdMyRocketThisTurn';
  const hopKey: keyof GameState = cause === 'attack'
    ? 'oppAttackKOdMyHopThisTurn'
    : 'oppAbilityKOdMyHopThisTurn';
  const megaExKey: keyof GameState = cause === 'attack'
    ? 'oppAttackKOdMyMegaExThisTurn'
    : 'oppAbilityKOdMyMegaExThisTurn';
  const cur = ((state[fieldKey] as [number, number] | undefined) ?? [0, 0]);
  const next: [number, number] = [cur[0], cur[1]];
  next[victimIdx]++;
  let s: GameState = { ...state, [fieldKey]: next };
  if (isRocket) {
    const curR = ((s[rocketKey] as [number, number] | undefined) ?? [0, 0]);
    const nextR: [number, number] = [curR[0], curR[1]];
    nextR[victimIdx]++;
    s = { ...s, [rocketKey]: nextR };
  }
  if (isHop) {
    const curH = ((s[hopKey] as [number, number] | undefined) ?? [0, 0]);
    const nextH: [number, number] = [curH[0], curH[1]];
    nextH[victimIdx]++;
    s = { ...s, [hopKey]: nextH };
  }
  if (isMegaEx) {
    const curM = ((s[megaExKey] as [number, number] | undefined) ?? [0, 0]);
    const nextM: [number, number] = [curM[0], curM[1]];
    nextM[victimIdx]++;
    s = { ...s, [megaExKey]: nextM };
  }
  // v5.926 傷害KO專屬計數（復仇刀鋒等「因招式的傷害而昏厥」用）— 只在 cause=attack 且 byDamage 時 ++
  if (cause === 'attack' && byDamage) {
    const curD = s.oppDamageKOdMeThisTurn ?? [0, 0];
    const nextD: [number, number] = [curD[0], curD[1]];
    nextD[victimIdx]++;
    s = { ...s, oppDamageKOdMeThisTurn: nextD };
    if (isHop) {
      const curDH = s.oppDamageKOdMyHopThisTurn ?? [0, 0];
      const nextDH: [number, number] = [curDH[0], curDH[1]];
      nextDH[victimIdx]++;
      s = { ...s, oppDamageKOdMyHopThisTurn: nextDH };
    }
    if (isAxiang) {
      const curDA = s.oppDamageKOdMyAxiangThisTurn ?? [0, 0];
      const nextDA: [number, number] = [curDA[0], curDA[1]];
      nextDA[victimIdx]++;
      s = { ...s, oppDamageKOdMyAxiangThisTurn: nextDA };
    }
  }
  return s;
}

/**
 * v2.244 通用 helper：清掉 activeStadium 並丟回擁有者棄牌堆。
 * 一律用 state.activeStadiumOwnerIdx；若該欄位缺失則 fallback 到 fallbackIdx（觸發方）。
 * 同時清掉 stadiumUsedThisTurn / activeStadiumOwnerIdx，符合 PTCG「stadium 離場」規則。
 */
export function discardActiveStadium(
  state: GameState,
  fallbackIdx: 0 | 1,
): GameState {
  const stadium = state.activeStadium;
  if (!stadium) return state;
  const ownerIdx = state.activeStadiumOwnerIdx ?? fallbackIdx;
  const players = [...state.players] as [PlayerState, PlayerState];
  // v6.084：「兩張合一」競技場離場時**兩張一起**進棄牌區。
  //   ⚠ 這是全站唯一的競技場離場中央出口（v6.084 把 v2500 的手刻 inline 也收斂進來），
  //     漏處理 partner ＝ 第二張卡憑空蒸發（卡片守恆破損）。
  //     守衛：test-legend-stadium-two-card.mjs 的 totalCards ＋ v6.085 起 test-iid-integrity-conservation
  //     的全域去重也涵蓋 activeStadium/activeStadiumPartner。
  const leaving = [stadium, ...(state.activeStadiumPartner ? [state.activeStadiumPartner] : [])];
  players[ownerIdx] = {
    ...players[ownerIdx],
    discard: [...players[ownerIdx].discard, ...leaving],
  };
  return {
    ...state,
    players,
    activeStadium: undefined,
    activeStadiumPartner: undefined,
    activeStadiumOwnerIdx: undefined,
    stadiumUsedThisTurn: undefined,
  };
}

/**
 * v6.084「兩張合一」競技場（M6 傳說的海溝／山頂／熔岩洞）。
 *
 * Wilson 裁定：牌組中兩張實體卡各算 1 張；**手牌要同時有兩張**才能打出；
 * 場上顯示兩張合併後的背景圖。
 *
 * ⚠ 判準用「卡名含『傳說』」而非硬編三張：卡面的分類依據就是名稱，未來新卡自動涵蓋。
 *   與 `LEGEND_STADIUM_NAMES` / 牌組層 `TWO_CARD_STADIUM_NAMES` 由
 *   `scripts/test-two-card-stadium.mjs` 守衛三份一致。
 */
/**
 * v6.093「傳說」競技場：**左右各是一張獨立的卡片**（Wilson 2026-08-01 裁定）
 *   「傳說的山頂(左) 當作編號073那張、傳說的山頂(右) 當作編號074那張，
 *     等於完全就當成是2張牌來處理」
 *
 * 官方 collectorNumber（`static/cards/M6.json`，唯一權威）本來就標成兩個編號：
 *   傳說的海溝 071/076 + 072/076 ／ 傳說的山頂 073/076 + 074/076 ／ 傳說的熔岩洞 075/076 + 076/076
 *
 * ⭐ **卡名刻意維持相同**（兩筆都叫「傳說的山頂」）——
 *   這讓三個場地效果 hook、reg key、官方「同名卡最多 4 張」規則全部自動保持正確，
 *   左右改由 **cardId** 區分。左半沿用原本的 id，右半是新增的 id
 *   （舊牌組存的正是左半 id → 遷移時只要把一半換成右半即可）。
 */
/**
 * ⚠⚠ v6.328 右半 id 換號：舊的右半 id（19624/19625/19626）**其實是官方 M-P 209~211 的 id**
 *   （膽小蟲／超級米立龍ex／麻麻小魚）—— v6.093 造右半 id 時佔用了官方 id 空間。
 *   新格式是「左半 id ＋ `-1`」：官方 id 一律純數字，所以**結構上不可能**再被官方佔用。
 * ⚠ 這裡**刻意不收舊的右半 id** —— 舊 id 已在 `$lib/cards/visibility` 登記為停用卡，
 *   舊牌組載入時由 `migrateCardId` 換號；配對邏輯只認新 id，避免兩套判準並存。
 *   守衛：scripts/test-v6328-two-card-stadium-id-renumber.mjs
 */
export const TWO_CARD_STADIUM_PAIR_IDS: Readonly<Record<string, string>> = {
  '19621': '19621-1', '19621-1': '19621',   // 傳說的海溝   071/076 ↔ 072/076
  '19622': '19622-1', '19622-1': '19622',   // 傳說的山頂   073/076 ↔ 074/076
  '19623': '19623-1', '19623-1': '19623',   // 傳說的熔岩洞 075/076 ↔ 076/076
};
/** 左半的 cardId（＝編號較小的那張、也是舊牌組存的那個 id） */
export const TWO_CARD_STADIUM_LEFT_IDS: ReadonlySet<string> = new Set(['19621', '19622', '19623']);

/** 這張卡的另一半是哪個 cardId；不是兩張合一競技場則回 null */
export function twoCardStadiumPartnerCardId(cardId: string | undefined | null): string | null {
  if (!cardId) return null;
  return TWO_CARD_STADIUM_PAIR_IDS[cardId] ?? null;
}
/** 這張卡是左半(0)還是右半(1)；不是兩張合一競技場則回 null */
export function twoCardStadiumSide(cardId: string | undefined | null): 0 | 1 | null {
  if (!cardId || !(cardId in TWO_CARD_STADIUM_PAIR_IDS)) return null;
  return TWO_CARD_STADIUM_LEFT_IDS.has(cardId) ? 0 : 1;
}

/**
 * v6.094 建局入口的 fail-safe：把「舊格式的傳說競技場 entry」（只有左半 id、N 張）
 * 攤成左 ⌈N/2⌉ ＋ 右 ⌊N/2⌋。
 *
 * ⚠ 為什麼引擎端也要有一份：`migrateDeck`（牌組層）只掛在玩家「載入自己的牌組」那條路徑上，
 *   但**錦標賽報名時存下來的 deckEntries 快照**與**線上房間 seats[].deckEntries**都是繞過它的
 *   —— v6.093 上線前報名、上線後開打的賽事會拿舊格式建局，那副牌組就永遠打不出傳說競技場。
 *   在 createGame 這個雙方共同咽喉點再攤一次（冪等）即可 fail-safe。
 */
export function splitTwoCardStadiumDeckEntries<T extends { cardId: string; count: number }>(entries: T[]): T[] {
  const out: T[] = [];
  for (const e of entries) {
    const partnerId = TWO_CARD_STADIUM_LEFT_IDS.has(e.cardId) ? TWO_CARD_STADIUM_PAIR_IDS[e.cardId] : null;
    // 已經有右半（＝已攤過）／本身就是右半／張數異常 → 原樣保留，保持冪等
    if (!partnerId || entries.some(x => x.cardId === partnerId) || e.count <= 0) { out.push(e); continue; }
    const left = Math.ceil(e.count / 2);
    out.push({ ...e, count: left });
    if (e.count - left > 0) out.push({ ...e, cardId: partnerId, count: e.count - left });
  }
  return out;
}

export function isTwoCardStadiumName(name: string | undefined | null): boolean {
  return !!name && LEGEND_STADIUM_NAMES.has(name);
}

/**
 * v6.084：手牌是否湊得出一套「兩張合一」競技場（同 cardId ≥ 2 張）。
 * ⚠ engine 的兩個消費點（PLAY_TRAINER handler、getPlayableTrainers）**必須同 commit** 都改，
 *   本專案多次事故：只改一端 → 卡片列得出來但點了無效／或反過來。
 */
/**
 * v6.086「兩張合一」競技場的**手牌顯示**用：這張 instance 該畫左半還是右半的卡圖。
 *
 * 官方三張傳說競技場只提供**一張合併橫圖**（767×536 ≈ 兩張直卡並排，Wilson 已確認三張皆同）。
 * Wilson 裁定：**手牌裡就跟其他卡一樣是兩張直立的卡**，合併橫圖只是「放到場地區之後」的樣子。
 * → 手牌用 CSS 把同一張橫圖裁左半／右半，兩張各顯示一半 = 零新圖片資源。
 *
 * 回傳 0（左半）/ 1（右半）/ null（不是兩張合一卡 → 照原樣整張顯示）。
 * ⚠ 依「同 cardId 在該區的出現序」決定左右，不寫進 CardInstance —— 純顯示邏輯，
 *   不動資料層就不會經過序列化／回放／toBareCard 等泛用路徑（v6.000 教訓）。
 * ⚠ 桌機／手機／回放三處手牌渲染共用這一份，避免三端各寫一套又漂移。
 */
export function twoCardStadiumHalfIndex(
  zone: { iid: string; cardId: string }[] | undefined,
  iid: string,
  pool: Map<string, Card> | undefined,
): 0 | 1 | null {
  if (!zone || !pool) return null;
  const target = zone.find(c => c.iid === iid);
  if (!target) return null;
  if (!isTwoCardStadiumName(pool.get(target.cardId)?.name)) return null;
  // ⭐ v6.093：左右已經是兩張不同的卡（不同 cardId）→ 直接由 cardId 判定，最權威。
  const sideById = twoCardStadiumSide(target.cardId);
  if (sideById !== null) return sideById;
  // v6.090 舊局：實體卡上的持久 stadiumHalf（拆卡之前建立的對局）。
  const half = (target as { stadiumHalf?: 0 | 1 }).stadiumHalf;
  if (half === 0 || half === 1) return half;
  const pos = zone.filter(c => c.cardId === target.cardId).findIndex(c => c.iid === iid);
  return pos < 0 ? null : ((pos % 2) as 0 | 1);
}

/**
 * v6.090 依「牌組內出現序」給每張兩張合一競技場指派左右身分（左=0、右=1 交錯）。
 * ⭐ 只在 createGame 建牌組時呼叫一次（洗牌**之前或之後都可以**，身分寫在實體卡上）。
 *   Wilson 對牌組編輯器的指示也是同一條規則：「依據編號分為左邊那張與右邊那張」。
 * ⚠ 冪等：已經有 stadiumHalf 的不覆蓋。
 */
export function assignTwoCardStadiumHalves(
  insts: CardInstance[],
  pool: Map<string, Card> | undefined,
): CardInstance[] {
  if (!pool) return insts;
  const seen = new Map<string, number>();
  return insts.map(inst => {
    if (!isTwoCardStadiumName(pool.get(inst.cardId)?.name)) return inst;
    // ⭐⭐ v6.094（Fable 5 審 v6.093 抓到的真 bug）：卡片已經拆成左右兩張之後，這裡**絕對不能再指派**。
    //   否則「手上兩張都是左半(19621)」會被標成 stadiumHalf 0 和 1 → findTwoCardStadiumPair 的
    //   legacy 分支命中 → 兩張左半被當成一套打出去，正是這一版最想擋的東西。
    //   ⇒ `stadiumHalf` 從此只代表「拆卡之前建立的舊局」，legacy 分支只服務那些對局。
    if (twoCardStadiumPartnerCardId(inst.cardId)) return inst;
    if (inst.stadiumHalf === 0 || inst.stadiumHalf === 1) return inst;
    const n = seen.get(inst.cardId) ?? 0;
    seen.set(inst.cardId, n + 1);
    return { ...inst, stadiumHalf: (n % 2) as 0 | 1 };
  });
}

/**
 * v6.090 從手牌裡找出「一左一右」的配對；找不到回 null（＝不可打出）。
 * ⭐ Wilson 裁定：要**同時一左一右**才能放到場上。手上兩張都是左半 → 不可打出。
 * ⚠ 舊存檔／版本 skew（沒有 stadiumHalf）→ fail-open 回退舊判準「同 cardId 有 2 張以上」，
 *   否則舊 client 建的局會突然打不出來。
 */
export function findTwoCardStadiumPair<T extends { iid: string; cardId: string; stadiumHalf?: 0 | 1 }>(
  hand: T[], cardId: string,
): { left: T; right: T } | null {
  // ⭐ v6.093：左右是兩張不同的卡 → 找手上有沒有「另一半那張卡」。
  const partnerId = twoCardStadiumPartnerCardId(cardId);
  if (partnerId) {
    const self = hand.find(c => c.cardId === cardId);
    const partner = hand.find(c => c.cardId === partnerId);
    if (self && partner) {
      return twoCardStadiumSide(cardId) === 0 ? { left: self, right: partner } : { left: partner, right: self };
    }
    // ⚠ 找不到另一半時**不要**直接 return null —— v6.093 拆卡之前建立、還在進行中的對局
    //   手上是「同一個 cardId 兩張 ＋ stadiumHalf」，直接 return 會讓那些對局突然打不出來。
    //   往下走 legacy 分支。
  }
  // v6.090 舊局（拆卡之前建立的對局）：同一個 cardId ＋ 實體卡上的 stadiumHalf。
  const same = hand.filter(c => c.cardId === cardId);
  if (same.length < 2) return null;
  const left = same.find(c => c.stadiumHalf === 0);
  const right = same.find(c => c.stadiumHalf === 1);
  if (left && right) return { left, right };
  // ⚠ 「同一個 cardId 兩張、且都沒有 stadiumHalf」只有在**這張卡不在 v6.093 的左右對照表裡**時
  //   才 fail-open —— 否則新模型下「手上兩張都是左半(071)」會被誤判成可以打出。
  if (!twoCardStadiumPartnerCardId(cardId) && same.every(c => c.stadiumHalf !== 0 && c.stadiumHalf !== 1)) {
    return { left: same[0], right: same[1] };
  }
  return null;
}

export function canPlayTwoCardStadium(
  hand: { iid: string; cardId: string; stadiumHalf?: 0 | 1 }[],
  cardId: string,
): boolean {
  // v6.090：改判「手上有一左一右」（Wilson 裁定）。舊局無身分時 findTwoCardStadiumPair 會 fail-open。
  return findTwoCardStadiumPair(hand, cardId) !== null;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * v6.124：卡面「（將那些卡翻回反面並重洗，）放回牌庫下方」的**唯一**管線。
 *
 * ⚠ 這條規則的關鍵在**重洗的範圍**。卡面重洗的主詞是「那些卡」（剛剛查看過的那幾張、
 *   剛剛收回的那幾張手牌），所以只有 `toBottom` 這幾張要被打亂，
 *   **牌庫其餘部分（`rest`）的順序必須原封不動**。
 *
 *   寫成 `shuffle([...rest, ...toBottom])` 是把**整副牌庫**洗掉 —— 那是另一條規則
 *   （「放回牌庫並重洗」，例如從牌庫搜尋之後的重洗），兩者不可混用。差別是玩家看得見的：
 *   玩家可能已經藉由其他效果（查看牌庫頂、重排牌庫）知道牌庫下層的順序，多洗一次
 *   等於把那個已知資訊憑空銷毀，也讓「先看牌庫頂、再把不要的放到下方」這類卡失去意義。
 *
 * `mode` 刻意設成必填，強迫呼叫端回去讀卡面再決定：
 *   ・`'shuffled'`   卡面有「重洗／洗亂」字樣（推理組合、越橘的一步棋、霸者咆哮、
 *                    金屬製造者、悟松、妨害信函、彩粉蝶、特殊紅牌、調換票…）
 *   ・`'keep-order'` 卡面只說「放回牌庫下方」，沒有重洗（多龍奇｜偵查指令、海岱、
 *                    胖嘟嘟｜深海抽出、狂歡浪舞鴨｜快節奏）
 *
 * 事故背景：v6.123 修掉推理組合的 `shuffle(rest)`（洗錯邊）後，同維度 audit 又抓到
 *   越橘的一步棋（3 處）與悟松（1 處）把整副牌庫洗掉。收斂成單一 helper 以絕後患。
 */
export function deckWithCardsToBottom<T>(
  rest: readonly T[],
  toBottom: readonly T[],
  mode: 'shuffled' | 'keep-order',
): T[] {
  return [...rest, ...(mode === 'shuffled' ? shuffle([...toBottom]) : [...toBottom])];
}

export function updatePlayer(
  state: GameState,
  idx: 0 | 1,
  fn: (p: PlayerState) => PlayerState
): GameState {
  const players = [...state.players] as [PlayerState, PlayerState];
  players[idx] = fn(players[idx]);
  return { ...state, players };
}

/**
 * ⭐ v6.165【中央收斂】依 iid 在「自己場上」（戰鬥位 ＋ 備戰區）找一隻寶可夢。
 *
 * **為什麼需要**：卡面寫「**這隻寶可夢**」＝使用招式／特性的那一隻本體。可是有一整類
 * 卡面是「先互換／換位，**然後**……附於這隻寶可夢身上」——互換之後本體已經不在戰鬥位了。
 * 用 `players[idx].active` 定位本體就會打到「剛換上來的那一隻」（v6.165 玩家可見 bug：
 * 大電海燕ex｜迴旋充能 的 2 張基本【雷】能量附錯對象）。
 *
 * ⇒ **凡是「跨越一個 pendingSelection 之後才結算」的自體目標，一律用 iid 追蹤，禁用位置。**
 * （`withPending` 有 `pendingChainQueue`：同一個 ATTACK_POST 內開的第二個 picker 會排隊，
 *   等第一個 resolve 完才輪到 —— 這中間盤面已經變了。）
 */
export function findOwnFieldPokemon(
  state: GameState,
  idx: 0 | 1,
  iid: string | undefined | null,
): { inst: CardInstance; zone: 'active' | 'bench' } | null {
  if (!iid) return null;
  const p = state.players[idx];
  if (p.active?.iid === iid) return { inst: p.active, zone: 'active' };
  const b = p.bench.find(c => c.iid === iid);
  return b ? { inst: b, zone: 'bench' } : null;
}

/**
 * ⭐ v6.165【中央收斂】把能量卡實體附到「自己場上指定 iid」的那一隻寶可夢身上
 * （戰鬥位或備戰區都可以）。找不到該 iid（已被擊倒／已離場）時原封不動回傳。
 *
 * ⚠ 本 helper **只做附加**；「從手牌附能」的對手／自方反應（侵蝕詛咒／麻痺門牙／
 * 瑪機雅娜｜自動治癒）仍由呼叫端各自以 `fireOnHandEnergyAttached` /
 * `applyMagearnaHandAttachHeal` 觸發（它們要的是 per-energy-card 次數）。
 */
export function attachEnergyToOwnPokemonByIid(
  state: GameState,
  idx: 0 | 1,
  hostIid: string | undefined | null,
  energies: CardInstance[],
): GameState {
  if (!hostIid || energies.length === 0) return state;
  if (!findOwnFieldPokemon(state, idx, hostIid)) return state;
  return updatePlayer(state, idx, p => ({
    ...p,
    active: p.active && p.active.iid === hostIid
      ? { ...p.active, energyAttached: [...p.active.energyAttached, ...energies] }
      : p.active,
    bench: p.bench.map(b => b.iid === hostIid
      ? { ...b, energyAttached: [...b.energyAttached, ...energies] }
      : b),
  }));
}

/**
 * v4.934：產生「卡名連結」marker 字串，用於 addLog 訊息內嵌精確 iid。
 *   `${cardLink(inst.iid, card.name)} 被擊倒！` → 玩家點該卡名 button → 直接定位該 inst。
 * 解決原本只用 string-match + sourceIid hint 在「同名多隻」場景對應錯誤的問題。
 *
 * 格式：\uE100<iid>\uE101<displayName>\uE102（PUA 字元，肉眼看不到）
 * 由 log_format.ts MARKER_RE 解析。
 *
 * Edge cases：iid 或 displayName 缺則退回顯示 displayName（不產生 marker），確保
 *   never break。
 */
/**
 * v5.452：把一組卡（CardInstance[]）格式化成 log 用的卡名字串「A」「B」「C」。
 * 用於「丟棄牌庫/手牌」類效果在對戰 log 顯示實際丟了哪幾張（玩家回報怪顎龍|亂暴沒顯示）。
 * 用 cardLink 讓卡名可點擊查看（丟到棄牌堆後仍可由 iid 解析）。
 */
export function joinCardNames(cards: CardInstance[], pool: Map<string, Card>): string {
  if (!cards || cards.length === 0) return '';
  return cards.map(c => cardLink(c.iid, pool.get(c.cardId)?.name ?? '?')).join('、');
}

/**
 * v5.518 中央：道具因「效果觸發」被丟棄到棄牌區時，統一在對戰 log 顯示丟棄的道具名
 *   （參考 v5.515 從手牌丟棄顯示卡名的邏輯，避免玩家不知道道具被丟棄）。
 *   收斂點：倖存鍛鍊器(TOOL_PREVENT_KO)、果實道具(discardOnTrigger 防禦減傷)、
 *           回合結束丟棄道具(TOOL_END_TURN_DISCARD) 等都走它。reason 可選（如「自己回合結束」）。
 */
export function addToolDiscardLog(
  state: GameState, toolInsts: CardInstance[], pool: Map<string, Card>,
  ownerIdx: 0 | 1 | null = null, reason?: string,
): GameState {
  if (!toolInsts || toolInsts.length === 0) return state;
  const names = joinCardNames(toolInsts, pool);
  return addLog(state, reason ? `🔧 ${names} 已丟棄到棄牌區（${reason}）` : `🔧 ${names} 已丟棄到棄牌區`, ownerIdx);
}

export function cardLink(iid: string | undefined | null, displayName: string | undefined | null): string {
  const name = displayName ?? '';
  if (!iid || !name) return name;
  return `\uE100${iid}\uE101${name}\uE102`;
}

/**
 * v5.719：「翻到正面 / 查看牌庫上方 N 張」公開揭示翻開的卡名（雙方可見）。
 *   卡面寫「翻到正面」= 公開資訊，雙方都該看到翻了哪些卡（含沒被選 / 沒翻到的）。
 *   配樂之笛 / 火箭隊的貓老大ex / 鐵荊棘未來迴路 等共用，避免各自只 log 結果不列卡名。
 */
export function revealTopCardsLog(
  state: GameState,
  actorIdx: 0 | 1,
  topCards: CardInstance[],
  pool: Map<string, Card>,
  label: string,
): GameState {
  if (topCards.length === 0) return state;
  const names = topCards.map((c) => pool.get(c.cardId)?.name ?? '?').join('、');
  return addLog(state, `${label}：翻到正面的 ${topCards.length} 張 — ${names}`, actorIdx);
}

export function addLog(
  state: GameState,
  msg: string,
  playerIdx: 0 | 1 | null = null
): GameState {
  // v3.891：自動從 actor active 取 iid 當 sourceIid（log 卡名點擊精準追溯用）
  const sourceIid = playerIdx !== null ? state.players[playerIdx]?.active?.iid : undefined;
  return {
    ...state,
    log: [...state.log, {
      turn: state.turn,
      playerIndex: playerIdx,
      message: msg,
      timestamp: gameClockNow(),  // v5.068：UI 計算 [mm:ss] 對戰相對時間
      ...(sourceIid && { sourceIid }),
    }],
  };
}

/**
 * ⭐⭐⭐ v6.181 中央「拒絕出口」—— 動作條件不符時**唯一**該用的回傳方式。
 *
 * 背景（玩家回報 v6.181）：`USE_ABILITY` 是「先標記本回合已使用特性、再執行特性函式」，
 * 所以特性函式內部 early-return 一行 log 時，特性權**已經被吃掉**了 —— 玩家整個回合
 * 都不能再用那個特性。同型前科：v6.127 幸福切換、v6.131 日光轉移、v6.132 平靜之光。
 *
 * 用法：把原本的 `return addLog(st, '某某：條件不符', idx)` 改成
 *       `return rejectAbilityUse(st, '某某：條件不符', idx)`。
 * `applyAction` 的單一出口會偵測旗標，**原樣回傳動作前的 state**＋只補這一行原因，
 * 所以呼叫端不需要自己小心「有沒有留下副作用」。
 *
 * ⚠ 只能用在「效果根本沒開始執行」的分支。
 *   已經擲過硬幣／已經付過代價（棄能量、棄手牌）／已經揭示過隱藏區資訊之後，
 *   那次特性**確實已經發動**，只是沒有結果 —— 那種分支要維持 `addLog`。
 */
export function rejectAbilityUse(
  state: GameState,
  msg: string,
  playerIdx: 0 | 1 | null = null
): GameState {
  // ⚠ 原因 log 在這裡就寫好（很多既有測試／直接呼叫 regA 的路徑靠它看得到理由）。
  //   applyAction 的出口在「整包回捲」時是從**動作前**的 state 重新補這一行，不會重複。
  return { ...addLog(state, msg, playerIdx), _abilityUseRejected: msg, _abilityUseRejectedIdx: playerIdx };
}

/**
 * v2.130：寫一筆「私有/公開分流」log。
 * - 玩家 playerIdx 看 privateMsg（含具體卡名等敏感資訊）
 * - 對手 / 系統看 publicMsg（脫敏版，例：「搜到 一張卡片」）
 *
 * 用途：自牌庫搜尋（忍之利刃 / 招集之術…）、查看牌庫頂等不應對對手揭露具體卡的場景。
 */
export function addPrivateLog(
  state: GameState,
  privateMsg: string,
  publicMsg: string,
  playerIdx: 0 | 1
): GameState {
  return {
    ...state,
    log: [...state.log, {
      turn: state.turn,
      playerIndex: playerIdx,
      message: publicMsg,
      privateMessage: privateMsg,
      timestamp: gameClockNow(),  // v5.068：UI 計算 [mm:ss] 對戰相對時間
    }],
  };
}

/** 需要回報結果的效果從同一次抽牌取得實際張數。抽到的卡名留在手牌資料。 */
export function drawCards(
  state: GameState, idx: 0 | 1, count: number,
  formatLog?: (drawn: number) => string | null,
): GameState {
  const next = updatePlayer(state, idx, (p) => {
    const n = Math.min(count, p.deck.length);
    if (n <= 0) return p;
    const drawn = p.deck.slice(0, n);
    return { ...p, deck: p.deck.slice(n), hand: [...p.hand, ...drawn] };
  });
  if (!formatLog) return next;
  const message = formatLog(next.players[idx].hand.length - state.players[idx].hand.length);
  return message === null ? next : addLog(next, message, idx);
}

export function discardHand(state: GameState, idx: 0 | 1): GameState {
  return updatePlayer(state, idx, (p) => ({
    ...p,
    discard: [...p.discard, ...p.hand],
    hand: [],
  }));
}

export function returnHandToDeck(state: GameState, idx: 0 | 1): GameState {
  return updatePlayer(state, idx, (p) => {
    // v5.514：手牌洗回牌庫時，給這些卡換上全新 iid。
    //   原因：UI 抽牌動畫以「手牌 iid 是否為新」偵測新抽到的卡（src/routes/game/+page.svelte
    //   prevHandIids diff）。若洗回的卡又被抽回手牌且保留原 iid，diff 會誤判「這張卡沒離開過手牌」
    //   → 重抽動畫不顯示（玩家報：莉莉艾的決意/裁判/不公印章 重抽後抽到與原手牌相同的卡時，
    //   看起來像手牌一直在手上、沒有重抽）。re-id 後不論抽到什麼都是新 iid → 必跑抽牌動畫。
    //   手牌卡是裸 instance（能量/道具只在場上寶可夢身上，pending 此刻不引用手牌），換 iid 安全；
    //   線上模式只有出招方計算後整包推送覆蓋對手，故 Math.random iid 不會造成不同步。
    const reidHand = p.hand.map((c) => ({
      ...c,
      iid: `${c.iid}~r${Math.random().toString(36).slice(2, 8)}`,
    }));
    return {
      ...p,
      deck: shuffle([...p.deck, ...reidHand]),
      hand: [],
    };
  });
}

/**
 * ⭐⭐⭐ 站內唯一開 picker 的入口。**禁止**在任何 hook 裡寫 `pendingSelection: {…}` 物件字面量
 *   —— 那會把「同一個 engine action 內，別人已經開好的 picker」直接蓋掉：對方的 log 已經印出去、
 *   picker 卻消失、效果從未發生（＝假 log）。v6.211 就是這樣壞掉的：
 *   君主蛇ex｜青草命令 與 snipeOneBenchPost（5 張狙擊招式）在 ATTACK_POST 直接覆寫，
 *   把防守方【手持循環扇】在傷害結算當下開好的 picker 蓋掉。
 *   守衛：`scripts/test-v6211-pending-clobber-and-printing-gap.mjs`（C 段靜態掃描）。
 *
 * ⭐⭐⭐ **v6.215 已修正一半（站長 2026-08-22 裁定）**：
 *   `PTCG RULES/PTCG_RULES.md` L1530-1531 §17.22.A 逐字：
 *     Q:「幸運頭盔」抽卡 與 招式「脅迫獠牙」丟手牌，何者先執行？
 *     A: 先因招式「脅迫獠牙」的效果將自己的手牌丟棄。／之後，因寶可夢道具卡「幸運頭盔」的效果從牌庫抽卡。
 *   （L2916 另證：「會在招式造成傷害後才執行寶可夢道具卡『幸運頭盔』的效果處理」。）
 *   ⇒ 正確順序是 **招式效果 → 道具「受到傷害時」效果**。
 *   v4.933 ~ v6.214 的 engine ATTACK 流程是 TOOL_ON_DAMAGED 先、ATTACK_POST 後，排隊順序**剛好相反**。
 *   v6.215 起，`TOOL_FIRE_AFTER_ATTACK_EFFECT`（幸運頭盔／逆境保險／手持循環扇）名單內的道具
 *   由 engine 延後到 ATTACK_POST 之後才觸發 ⇒ 這三張的排隊順序已與官方一致。
 *   ⚠ **反傷型道具（凸凸頭盔／奢華炸彈／豪邁炸彈／龐克頭盔）與 火箭隊的催眠裝置 仍是舊順序**
 *   —— 它們會牽動昏厥判定／獎賞卡／補位／雙 KO，站長裁定暫緩。
 *   ⚠ 修法是**搬移觸發點**，不是把 ATTACK_POST 的 pending 插到隊首 —— 後者會讓「有 picker 的效果」
 *   與「沒 picker 的效果」走兩種順序，比原狀更難推理。
 */
export function withPending(state: GameState, sel: PendingSelection): GameState {
  // v4.933：若已有 pending 待解（同一 engine action 內 TOOL_ON_DAMAGED + ATTACK_POST
  //   都會 withPending 的 case，例：手持循環扇 + 幻影奇襲），新的 pending push 到
  //   pendingChainQueue 排隊，避免直接覆蓋掉前者。
  //   RESOLVE_SELECTION resolver 跑完後（engine.ts）若 pendingSelection 為空會自動
  //   pop queue 設為新 pending，玩家依序解每一筆。
  if (state.pendingSelection) {
    return {
      ...state,
      pendingChainQueue: [...(state.pendingChainQueue ?? []), sel],
    };
  }
  return { ...state, pendingSelection: sel };
}

/** ⭐v6.771 昏厥寶可夢身上能量的候選（params.validIids）裡，此刻還在自己棄牌區的那些。 */
export function koEnergyStillInDiscard(state: GameState, sel: PendingSelection): string[] {
  const here = new Set(state.players[sel.actorIdx].discard.map(c => c.iid));
  return ((sel.params?.validIids as string[] | undefined) ?? []).filter(i => here.has(i));
}

/**
 * ⭐⭐⭐ v6.215：**從 `pendingChainQueue` 取出時重算 picker 的 params**。
 *
 * 背景：`withPending` 在已經有 pending 時把新的一筆排到隊尾，但那一筆的 `params`
 * （候選清單 / options / validIids）是**排隊當下**就算好的。只要排在它前面的
 * picker 其 resolver 動到了同一批資源，後面這一筆浮上來時就是**過時的清單**
 * ——玩家會看到已經不存在的選項，選下去只會得到「選擇無效」。
 *
 * v6.214 以前不會遇到：那時「受到傷害時」的道具永遠**第一個**開 picker。
 * v6.215 把三張道具延後到 ATTACK_POST 之後，於是招式自己的 picker 反而排在前面
 * （官方序），這個時間差才第一次出現。實例：
 *   土地雲｜螺旋關節「選擇1個這隻寶可夢身上附加的能量，放回手牌。」
 *   × 手持循環扇 —— 被放回手牌的那顆仍列在扇子的候選裡。
 *
 * 用法：key = `effectKey`；回傳 `sel: null` 代表「現在已經沒有可選對象」⇒ 整筆丟掉、
 * 換下一筆（可順便在 `state` 上補一行 log 說明為什麼取消）。
 * ⚠ 沒登記的 effectKey 完全不受影響（engine 端有 `if (!refresh)` 短路）。
 * ⚠ refresher **只准改 `params` 裡的候選欄位**；`type` / `effectKey` / `minCount` / `maxCount` /
 *   `actorIdx` / `sourcePlayerIdx` 一律照抄 —— 那些是「這是哪一個 picker」的身分。
 *   （token 不必自己維護：`stampPendingToken` 在每次 pop 時本來就會重新蓋章。）
 */
export type PendingRefreshOnPopFn = (
  state: GameState, sel: PendingSelection, pool: Map<string, Card>,
) => { state: GameState; sel: PendingSelection | null };
export const PENDING_REFRESH_ON_POP = new Map<string, PendingRefreshOnPopFn>();

// v5.496：牌庫搜尋型「無符合卡」的統一處理 — 仍開 deck-search 檢視 picker 讓玩家看過整副牌庫 + 重洗。
//   依 v5.424 規則：牌庫=未知資訊→可【不選】；只要牌庫非空就開 picker，不直接略過（符合「搜尋牌庫」
//   公開規則：對手知道你搜尋過、你重洗）。v6.644 起選擇區留空（validIids: []）、整副牌庫在下方「查看牌庫剩餘全部」、maxCount:0 僅檢視、
//   search-to-hand-reshuffle 確認/不選後重洗（0 picks 不加手牌）。牌庫全空才略過（無可看）。
// >>> v6644-deck-view-empty
// ⭐v6.644（玩家回報：牌庫沒有基礎【超】寶可夢時，感應【超】能量的選擇視窗列出整副剩餘牌庫）：
//   「牌庫無符合卡」時，選擇區必須是**空的**（沒有任何可選的卡）；整副牌庫只放在下方「📖 查看牌庫剩餘全部」（候選為 0 時自動展開）。
//   ⇒ 這裡宣告 params.validIids: []（＝這個 picker 一張都不能勾），UI 的 deck-search 候選一律與 validIids 取交集（同引擎消毒閘），
//     所以選擇區是空的；resolver（search-to-hand-reshuffle）照舊只重洗。站內所有「牌庫無符合卡 → 檢視後重洗」都走這一支（opts.log 保留各卡原本的紀錄字樣）。
export function openDeckViewReshuffle(state: GameState, idx: 0 | 1, label: string, opts?: { log?: string }): GameState {
  if (state.players[idx].deck.length === 0) return addLog(state, `${label}：牌庫已空`, idx);
  const s = addLog(state, opts?.log ?? `${label}：牌庫無符合卡，檢視牌庫後重洗`, idx);
  return withPending(s, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'any', minCount: 0, maxCount: 0,
    effectKey: 'search-to-hand-reshuffle',
    params: { label: `${label}（檢視牌庫）`, validIids: [], viewOnly: true },   // viewOnly 是純標記（給日後的 log／診斷看）；UI 與引擎只看 validIids
  });
}
// <<< v6644-deck-view-empty

/**
 * v5.680：「查看自己牌庫上方 N 張，回復原樣；若希望，將(選定的)那些卡丟棄」型招式的中央入口。
 *   開 deck-search picker（validIids=牌庫頂 N、filter any、min0/maxN）→ 玩家【看見牌面】後選 0~N 張丟棄；
 *   未選的維持原順序留在牌庫頂（符合卡面「回復原樣」，不重洗）。resolver = 'deck-top-reveal-discard'。
 *   取代舊「binary-yes-no 盲選（看不到牌庫頂）」實裝（岩狗狗挖回 / 燭光靈光照燃燒）。
 */
export function openDeckTopRevealOptionalDiscard(state: GameState, idx: 0 | 1, count: number, label: string): GameState {
  const p = state.players[idx];
  if (p.deck.length === 0) return addLog(state, `${label}：牌庫已空`, idx);
  const n = Math.min(count, p.deck.length);
  const topIids = p.deck.slice(0, n).map(c => c.iid);
  return withPending(
    addLog(state, `${label}：查看牌庫上方 ${n} 張`, idx),
    {
      type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
      // ⭐v6.644（Opus 審查 P2-1）：filter 改中央 TOP_N（讀 params.topIids）⇒「查看牌庫剩餘全部」不再攤開整副牌庫（卡面只准看上方 N 張）
      filter: 'TOP_N', minCount: 0, maxCount: n,
      effectKey: 'deck-top-reveal-discard',
      params: { validIids: topIids, topIids, label, titleOverride: `${label}：查看牌庫上方 ${n} 張，選擇要丟棄的（可不選＝回復原樣）` },
    },
  );
}

/**
 * 當寶可夢離開戰鬥場（撤退 / 被切換 / 被換出）時要清掉的旗標與狀態。
 *
 * PTCG 官方規則：寶可夢離開戰鬥場、或離開場地時，所有施於它身上的
 *   - 特殊狀態（灼傷、中毒、睡眠、混亂、麻痺）
 *   - 招式效果（如「下回合不能使用 X 招式」、「下回合不能撤退」、跨回合受傷 +N、
 *     跨回合傷害 +N 等）
 * 通通解除；但以下必須保留：
 *   - damage（傷害指示物）
 *   - energyAttached（附加的能量）
 *   - toolAttached（附加的道具）
 *   - evolvedFromStack / evolvedFromIid（進化鏈）
 *   - justPlaced / evolvedThisTurn / abilityUsedThisTurn（玩家行為計數，於 END_TURN 清）
 *
 * 用於 engine.ts 的 RETREAT、以及 effects.ts 所有 active ↔ bench swap 的點
 * （寶可夢交替 / 急進開關 / 頂尖捕捉器 / 衝浪手 / 支配鎖鏈 / 老匠系強制互換 等）。
 * 設計為純函式：回傳新 CardInstance，不 mutate 輸入。
 *
 * v2.08：原本撤退 / 換場都只搬 active/bench 不清狀態旗標，導致：
 *   - 灼傷/中毒/睡眠/混亂/麻痺 跟著到備戰區
 *   - 烈火爆進等「此寶可夢離開戰鬥場前無法使用該招式」的 cantAttackPending/ThisTurn
 *     即使撤退換回來也還在
 * v5.033：補清 blockedAttackNamesNextTurn / blockedAttackNamesThisTurn —
 *   蒼響ex 無畏斬 / 烈火爆進 / 天仙石 / 超級勇氣 / 7 張 recharge 等所有「鎖招名」型
 *   effect，退到備戰區後仍鎖（玩家回報）。卡面 PTCG 規則一致：退場清狀態。
 * 統一用這個 helper 處理。
 */
export function clearActiveEffects(poke: CardInstance): CardInstance {
  // v5.531：清除欄位收斂至 instance-flags.ts 的 CLEAR_ON_EXIT_FLAGS 單一來源（原 63 個硬編欄位）。
  //   官方規則：寶可夢從戰鬥場退到備戰區，移除所有特殊狀態與招式效果(含延遲/跨回合)。
  const n = { ...poke } as unknown as Record<string, unknown>;
  for (const k of CLEAR_ON_EXIT_FLAGS) delete n[k as string];
  return n as unknown as CardInstance;
}

/**
 * ⭐⭐ v6.174 中央：把 picker 送來的「場上目標 iid」解析成 CardInstance（active + bench 全掃）。
 *   找不到一律回 null —— 呼叫端必須先判 null 再動盤面。
 *
 * ⚠ 為什麼要中央化：站內 150+ 個「選場上寶可夢當目標」的 resolver 各自 inline
 *   `p.active?.iid === iid ? … : p.bench.map(…)`，其中一部分把「找不到目標」寫成
 *   *靜默略過*，而**破壞性副作用已經先做掉了**（來源卡已從棄牌區/手牌移除）。
 *   結果就是玩家回報的「log 印出『附給 ?』然後卡片消失」。
 */
export function findFieldInstance(p: PlayerState, iid: string | null | undefined): CardInstance | null {
  if (!iid) return null;
  if (p.active?.iid === iid) return p.active;
  return p.bench.find(c => c.iid === iid) ?? null;
}

/** v6.174：附能來源區（由**卡面**決定，中央 helper 必填參數 → 強迫呼叫端回去讀卡面，禁用預設值猜）。 */
export type EnergyAttachSourceZone = 'discard' | 'hand' | 'deck';

/**
 * ⭐⭐⭐ v6.174 中央：「從自己的某個區取 1 張能量卡 → 附到自己場上 1 隻寶可夢」原子化管線。
 *
 * ⚠ 真因（玩家回報：v6.173 錦標賽「薪水小偷 R2」火焰雞ex｜沸騰鬥志）：
 *   原實作是「**先**把能量從棄牌區 filter 掉 → **後**用 selectedIids[0] 找目標」，
 *   目標解析失敗時只把 log 的名字寫成 `?` 就結束 —— 能量已經離開棄牌區、卻沒有附到
 *   任何寶可夢身上 ⇒ **那張卡從遊戲中永久消失**（牌張不守恆）。同型寫法站內成群
 *   （沸騰鬥志 / 岩石武裝 / 惡棍衝天 / N的ＰＰ提升劑 …）。
 *
 * 這裡改成 **先解析、全部成功才動盤面**：能量不在指定區、或目標不在自己場上（或不在
 * 卡面允許的目標集合內），一律 **完全 no-op** 並寫一行明確的 log，絕不留半套。
 *
 * @param opts.allowedTargetIids 卡面對目標的額外限制（例：只能備戰、只能【鬥】、只能「N的」）。
 *   ⚠ 這是 resolver 端自驗（v6.009）：picker 的 validIids 是 client 可竄改的顯示層。
 * @param opts.extraDamage 卡面附帶的傷害指示物（惡棍衝天「放 2 個傷害指示物」= 20）。
 * @returns `{ state, ok, energy, target }` — ok=false 代表**沒有任何盤面變更**。
 */
export function attachEnergyFromZoneToOwnPokemon(
  state: GameState,
  ownerIdx: 0 | 1,
  zone: EnergyAttachSourceZone,
  energyIid: string | null | undefined,
  targetIid: string | null | undefined,
  pool: Map<string, Card>,
  label: string,
  opts?: { allowedTargetIids?: string[]; extraDamage?: number },
): { state: GameState; ok: boolean; energy: CardInstance | null; target: CardInstance | null } {
  const p = state.players[ownerIdx];
  const zoneName = zone === 'discard' ? '棄牌區' : zone === 'hand' ? '手牌' : '牌庫';
  const energy = energyIid ? (p[zone].find(c => c.iid === energyIid) ?? null) : null;
  if (!energy) {
    return { state: addLog(state, `${label}：指定的能量卡已不在${zoneName}，效果未執行`, ownerIdx), ok: false, energy: null, target: null };
  }
  let target = findFieldInstance(p, targetIid);
  if (target && opts?.allowedTargetIids && !opts.allowedTargetIids.includes(target.iid)) target = null;
  if (!target) {
    return {
      state: addLog(state, `${label}：沒有選到符合條件的自方寶可夢，效果未執行（能量留在${zoneName}）`, ownerIdx),
      ok: false, energy: null, target: null,
    };
  }
  const ename = pool.get(energy.cardId)?.name ?? '能量卡';
  const tname = pool.get(target.cardId)?.name ?? '寶可夢';
  const extra = opts?.extraDamage ?? 0;
  const tIid = target.iid;
  const next = updatePlayer(state, ownerIdx, (pl) => {
    const attachTo = (c: CardInstance): CardInstance =>
      c.iid === tIid
        ? { ...c, energyAttached: [...c.energyAttached, energy], damage: c.damage + extra }
        : c;
    return {
      ...pl,
      [zone]: pl[zone].filter(c => c.iid !== energy.iid),
      active: pl.active ? attachTo(pl.active) : pl.active,
      bench: pl.bench.map(attachTo),
    } as PlayerState;
  });
  const st = addLog(next, `${label}：將 ${ename} 附給 ${tname}`, ownerIdx);
  return { state: st, ok: true, energy, target };
}

/**
 * ⭐⭐ v6.174 中央：「把對手備戰區的某隻換到對手戰鬥場」（老大的指令 / 頂尖捕捉器 / 大力捕捉器…）。
 *
 * ⚠ 原本各卡都是「**先** addLog 宣告『已經把 X 換到戰鬥場』→ **後**才 findIndex，
 *   找不到就 `return p` 靜默不換」。目標解析失敗時 log 會騙玩家說換過了
 *   （實戰已出現：`將對手戰鬥場的 願增猿 換到備戰區，呼叫 ? 到對手戰鬥場`），
 *   而且後續步驟（頂尖捕捉器還要再開自方換場 picker）仍然照跑 ⇒ 半套盤面。
 *   收斂後：解析失敗 = 完全 no-op + 據實 log，呼叫端用 ok 決定要不要往下走。
 */
export function promoteOppBenchToActive(
  state: GameState,
  oppIdx: 0 | 1,
  targetIid: string | null | undefined,
  pool: Map<string, Card>,
  label: string,
  actorIdx: 0 | 1,
): { state: GameState; ok: boolean } {
  const oppPlayer = state.players[oppIdx];
  const bIdx = targetIid ? oppPlayer.bench.findIndex(c => c.iid === targetIid) : -1;
  if (!oppPlayer.active || bIdx < 0) {
    return {
      // ⚠ label 已由呼叫端帶好前綴（含冒號）→ 這裡不再自加冒號，否則會出現「頂尖捕捉器：：」
      state: addLog(state, `${label}沒有選到對手備戰區的寶可夢，效果未執行`, actorIdx),
      ok: false,
    };
  }
  const newName = pool.get(oppPlayer.bench[bIdx].cardId)?.name ?? '寶可夢';
  const oldName = pool.get(oppPlayer.active.cardId)?.name ?? '寶可夢';
  let st = addLog(state, `${label}將對手戰鬥場的 ${oldName} 換到備戰區，呼叫 ${newName} 到對手戰鬥場`, actorIdx);
  st = updatePlayer(st, oppIdx, (p) => {
    if (!p.active) return p;
    const i = p.bench.findIndex(c => c.iid === targetIid);
    if (i < 0) return p;
    const newBench = [...p.bench];
    // v2.08：離開戰鬥場清狀態旗標
    newBench[i] = clearActiveEffects(p.active);
    // v3.812：preserve justPlaced + playedFromHand（位置交換不該清除剛打出 flag）
    return { ...p, active: { ...p.bench[i] }, bench: newBench };
  });
  return { state: st, ok: true };
}

/**
 * 通用回復 resolver（heal-target pending 的共用處理）。
 *
 * v2.24：從 effects.ts 抽到 _shared.ts，統一給 heal-30 / heal-60-discard-1 /
 * heal-120 / heal-150 / heal-full 五個 effectKey 共用，避免分散在多個模組時出現
 * 重複實作或跨檔 import 循環。
 *
 * params:
 *   - healAmount   : number       回復量（heal-full 可傳 9999）
 *   - discardEnergy: number       選擇目標後丟棄 N 個能量（好傷藥 = 1）
 *
 * 行為：
 *   1. pre-log「→ {name} 回復 X HP（丟棄 N 個能量）」
 *      實際 log 的 HP 量使用 Math.min(damage, healAmount)，避免寫出「回復 120」
 *      但目標只有 30 傷害的奇怪 log。
 *   2. 目標寶可夢的 damage -= healAmount（下限 0），energyAttached 從尾端移除 N 個
 *      進棄牌。
 *   3. 回 updatePlayer(state, idx, p => ...)，純函式不 mutate。
 */
/**
 * v2.119：統一處理「把寶可夢放進備戰區」的共同副作用。
 *
 * 目前處理：
 *   - 險惡廢墟（Stadium）— 雙方玩家將【基礎】寶可夢（【惡】寶可夢除外）放到備戰區時，
 *     該寶可夢放置 2 個傷害指示物（20 傷）。
 *     ⭐⭐ v6.250：原本**只濾【惡】、完全沒判【基礎】** ⇒ 玩家把烈箭鷹ex（2 階進化）用特性
 *        「激動俯衝」放到備戰時被誤扣 20 點。改走場上視角中央述詞 isBasicPokemonOnField
 *        （化石在場上是【基礎】寶可夢，官方 PTCG_RULES.json id 783/787 ⇒ 化石照樣吃 2 個指示物；
 *        用 isBasicPokemonCard 會把化石一起關掉，那是錯的）。
 *
 * 不處理（刻意保留獨立）：
 *   - BENCH_PLACE_TRIGGERS（如喵喵ex｜殺手鐧捕捉）— 這個觸發目前只走 PLAY_BASIC 路徑；
 *     從牌庫/棄牌搜寶可夢到備戰是否該觸發，PTCG 規則細節需個案判斷（本項 Leon 尚未反饋），
 *     先保留現狀，避免 regression。
 *
 * 呼叫時機：任何 resolver 在「把寶可夢塞進 bench」後應呼叫此 helper，傳入新放入的 iid 清單。
 * engine.ts 的 PLAY_BASIC 也已統一改用此 helper。
 */
export function applyBenchPlaceSideEffects(
  state: GameState,
  idx: 0 | 1,
  placedIids: string[],
  pool: Map<string, Card>,
): GameState {
  if (placedIids.length === 0) return state;
  const stadium = state.activeStadium ? pool.get(state.activeStadium.cardId) : null;
  if (stadium?.name !== '險惡廢墟') return state;

  const p = state.players[idx];
  const affected: string[] = [];
  const newBench = p.bench.map(c => {
    if (!placedIids.includes(c.iid)) return c;
    const card = pool.get(c.cardId);
    if (!card) return c;
    // ⭐⭐⭐ v6.250 卡面逐字：「將【基礎】寶可夢（【惡】寶可夢除外）放置於備戰區時」
    //   —— 兩個條件缺一不可。【基礎】走場上視角中央述詞（含化石）。
    //   ⭐v6.702【惡】也改走場上有效屬性（放置當下已在備戰區：同步之軀等多重屬性特性要算進去）。
    if (!isBasicPokemonOnField(c, card)) return c;
    if (effectivePokemonTypesShared(state, idx, c, card, pool).includes('Darkness')) return c;
    affected.push(card.name);
    return { ...c, damage: c.damage + 20 };
  });
  if (affected.length === 0) return state;
  state = updatePlayer(state, idx, pl => ({ ...pl, bench: newBench }));
  for (const name of affected) {
    state = addLog(state, `險惡廢墟：${name} 受到 2 個傷害指示物`, idx);
  }
  return state;
}

/**
 * ⭐v6.348 「將自己的 1 隻寶可夢恢復 N HP」的**唯一**中央出口。
 *
 * 站上有四張卡面**逐字同構**（只差數字與前提）：
 *   霜奶仙ex｜甜點之禮 30 ／ 壺壺｜發酵果汁 30 ／ 樂天河童｜激動治癒 60 ／ 尼多娜｜分享歡樂 30
 * 原本四份各自手寫同一段 withPending（Rule 38 違反），而且**四份都沒有宣告 validIids**
 * ⇒ 完全不經 engine 的中央消毒閘（test-v6175 F 段棘輪點名的樣式）。
 *
 * ⚠ log／reject 字串刻意維持與收斂前**逐字相同**（四張卡的既有守衛都是字串比對）。
 * ⚠ 卡面是「自己的 1 隻寶可夢」＝ 戰鬥場 ＋ 備戰，**沒受傷的也可以選**（官方允許無效果的選擇）
 *   ⇒ validIids 是「自己場上全部」，不是「damage > 0 的」。
 *   「場上完全沒有受傷的寶可夢時按鈕不亮」是 engine.getUsableAbilities 的**另一份**判準
 *   （按了也沒效果就不該浪費特性權），與這裡的合法目標集合是兩件事。
 */
export function healOneOwnPokemonPending(
  state: GameState,
  idx: 0 | 1,
  amount: number,
  effectKey: string,
  label: string,
): GameState {
  const p = state.players[idx];
  const ownIids = [...(p.active ? [p.active.iid] : []), ...p.bench.map((b) => b.iid)];
  if (ownIids.length === 0) return rejectAbilityUse(state, `${label}：場上沒有寶可夢可恢復`, idx);
  const s = addLog(state, `${label}：選擇 1 隻自己的寶可夢恢復 ${amount} HP`, idx);
  return withPending(s, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey,
    // ⚠⚠ validIids **必須寫在 params 裡**：engine 的中央消毒閘讀的是 `pending.params?.validIids`，
    //   寫在 pending 頂層那一行從來不會被讀到（v6.396 修）。
    params: { healAmount: amount, validIids: ownIids },
  });
}

export function healResolver(
  st: GameState,
  idx: 0 | 1,
  iids: string[],
  params: Record<string, unknown> | undefined,
  pool: Map<string, Card>
): GameState {
  const healAmount = (params?.healAmount as number) ?? 30;
  const discardCount = (params?.discardEnergy as number) ?? 0;
  // v2.199 寶可夢中心的姐姐：除了回血也清掉特殊狀態（含 secondaryStatus，例 危險光線雙狀態）。
  // 卡面寫「特殊狀態也全部恢復」— 只對戰鬥位有特殊狀態，但備戰位可能因 v2.163 secondaryStatus
  // 仍殘留旗標，一併清空保險。
  const clearStatus = params?.clearStatus === true;
  const iid = iids[0];
  // 附加 log：記錄實際回復的目標與數值（pre-log 僅提示「選擇…寶可夢」，未標明目標）
  const prevPlayer = st.players[idx];
  const prevTarget = prevPlayer.active?.iid === iid
    ? prevPlayer.active
    : prevPlayer.bench.find(c => c.iid === iid);
  if (prevTarget) {
    const name = pool.get(prevTarget.cardId)?.name ?? '?';
    const actualHeal = Math.min(prevTarget.damage, healAmount);
    const parts = [`${name} 恢復 ${actualHeal} HP`];
    if (discardCount > 0) parts.push(`丟棄 ${discardCount} 個能量`);
    if (clearStatus && (prevTarget.status || prevTarget.secondaryStatus || prevTarget.tertiaryStatus)) {
      parts.push('解除特殊狀態');
    }
    st = addLog(st, `→ ${parts.join('，')}`, idx);
  }
  // v5.422：先回血（不在這裡丟能量）— 卡面「選擇1個身上能量丟棄」應由玩家選，原本 slice(-N)
  //   自動丟尾端是簡易安裝。
  st = updatePlayer(st, idx, (p) => {
    const isActive = p.active?.iid === iid;
    const target = isActive ? p.active! : p.bench.find(c => c.iid === iid);
    if (!target) return p;
    const newDamage = Math.max(0, target.damage - healAmount);
    const healed: CardInstance = { ...target, damage: newDamage };
    if (clearStatus) {
      delete healed.status;
      delete healed.secondaryStatus;
      delete healed.tertiaryStatus;  // v5.728：三重狀態(睡+毒+燒)第三格也要清,卡面「特殊狀態也全部恢復」(與撤退/化石清狀態一致清全三階層)
      delete healed.poisonDamagePerCheckup;
    }
    return {
      ...p,
      active: isActive ? healed : p.active,
      bench: isActive ? p.bench : p.bench.map(c => c.iid === iid ? healed : c),
    };
  });
  if (discardCount <= 0) return st;
  // 丟能量：玩家選哪個（能量數 <= 要丟數 → 沒得選，自動全丟）
  const hp = st.players[idx];
  const healedInst = hp.active?.iid === iid ? hp.active : hp.bench.find(c => c.iid === iid);
  const energyIids = healedInst?.energyAttached.map(e => e.iid) ?? [];
  if (energyIids.length === 0) return st;
  if (energyIids.length <= discardCount) {
    const removed = healedInst?.energyAttached ?? [];
    return updatePlayer(st, idx, p => {
      const strip = (pk: CardInstance | null): CardInstance | null =>
        pk && pk.iid === iid ? { ...pk, energyAttached: [] } : pk;
      return { ...p, active: strip(p.active), bench: p.bench.map(c => c.iid === iid ? { ...c, energyAttached: [] } : c), discard: [...p.discard, ...removed] };
    });
  }
  return withPending(st, {
    type: 'active-energy-discard',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: discardCount, maxCount: discardCount,
    effectKey: 'heal-discard-energy-pick',
    params: { scope: 'all-own', validIids: energyIids, ownerIid: iid, titleOverride: `選擇要丟棄的 ${discardCount} 個能量` },
  });
}


// ── pendingPrizes helpers (v2.98) ────────────────────────────────────────────
// 統一管理 [P1, P2] tuple 的累計與查詢。所有「+N pendingPrizes」必須走這裡，
// 不再允許 prizes.slice() + hand: [...] 直接派發到手牌（除引擎 TAKE_PRIZES handler）。

/** 對 ownerIdx 側累計 n 張待領獎賞。owner = 應該取走獎賞的玩家。 */
/**
 * v5.625：「場上寶可夢互換成棄牌區寶可夢」(變化之書/鬼之假面)時，換上的新寶可夢 abilityUsedThisTurn 取值。
 * 官方 QA(變化之書)：特性「已使用」狀態以「特性名稱」保留——
 *  - 舊寶可夢本回合沒用過特性 → 新的可用(回 undefined)。
 *  - 舊用過 + 新寶可夢有「同名」特性 → 沿用已使用(回 true，擋；Q3)。
 *  - 舊用過 + 新寶可夢特性「不同名」或無特性 → 新特性尚未使用，可用(回 undefined；Q2)。
 * 原本整包 {...fieldInst} 一律帶 abilityUsedThisTurn=true → 換上的不同特性寶可夢被誤擋。
 */
export function abilityUsedAfterSwap(
  oldInst: { abilityUsedThisTurn?: boolean },
  oldCard: Card | undefined,
  newCard: Card | undefined,
): boolean | undefined {
  if (!oldInst.abilityUsedThisTurn) return undefined;
  const oldNames = new Set((oldCard?.abilities ?? []).map((a) => a.name));
  return (newCard?.abilities ?? []).some((a) => oldNames.has(a.name)) ? true : undefined;
}

// >>> v6771-blind-ko-taken
/** ⭐v6.771 障眼法要數的是「拿獎賞之前」的手牌 ⇒ 持有方在同一輪昏厥處理中拿進手牌的獎賞另外記數（沒有障眼法 ⇒ 原樣回傳）。 */
export function noteBlindKoPrizeTaken(state: GameState, ownerIdx: 0 | 1, n: number, pool: Map<string, Card>): GameState {
  const p = state.players[ownerIdx];
  const relevant = (state._blindKoPrizes ?? []).some(r => r.ownerIdx === ownerIdx)
    || [p.active, ...p.bench].some(c => !!c && !!pool.get(c.cardId)?.abilities?.some(a => a.name === '障眼法'));
  if (!relevant || n <= 0) return state;
  const k = ownerIdx === 0 ? 'p1' : 'p2';
  return { ...state, _blindKoTaken: { ...(state._blindKoTaken ?? {}), [k]: (state._blindKoTaken?.[k] ?? 0) + n } };
}
// <<< v6771-blind-ko-taken
export function addPendingPrize(state: GameState, ownerIdx: 0 | 1, n: number, pool: Map<string, Card>): GameState {
  // v5.466 自動給獎賞：取代「累加 pendingPrizes + 手動【取得】鈕」。KO 當下立即把獎賞卡移入手牌，
  //   消除「攻擊方取獎賞 push 與防守方補位 push 重疊」的線上 desync（幻影奇襲多重KO 等）。
  //   ★ 私密 log（v5.452）：本人看到取得哪幾張卡(可點 cardLink)、對手只看張數 — 所有取得獎賞狀況
  //     一律產生此 log（沒有【取得】鈕後，玩家只能靠 log 確認拿到哪張）。pendingPrizes 不再累加(恆 0)。
  if (n <= 0) return state;
  const takerPeek = state.players[ownerIdx];
  const count0 = Math.min(n, takerPeek.prizes.length);
  if (count0 <= 0) return state;  // 無獎賞卡可取（理論上已勝）
  // v5.880：若有「正面朝上」的獎賞卡（克雷色利亞｜弦月光芒 / 火箭隊的妨礙機器人 翻開的），
  //   改開逐張 picker 讓玩家指定要取哪張（卡面用意：知道獎賞內容後可選要不要拿那張已知卡）。
  //   無 faceUp → 維持 v5.466 KO 當下自動取（front），正常對局完全不變、無線上 desync。
  //   實際取獎由 engine 的 take-prize-choose resolver 依 params.remaining 逐張結算。
  // >>> v6418-prize-picker-queue
  // ⭐⭐⭐v6.418（站長裁示）：原本是 `&& !state.pendingSelection`（v5.889：已有 pending
  //   就自動取、不開第二個 picker）。那會**剝奪玩家指定獎賞的權利**：
  //   實測情境 —— 雙方獎賞區都有正面朝上的卡，攻擊方打死耿鬼ex ⇒ 攻擊方的
  //   take-prize-choose picker 開著；接著「死亡宣告」讓攻擊方昏厥 ⇒ 耿鬼方也要取獎賞，
  //   但此時已有 pending ⇒ 耿鬼方被**自動取**，看得到卻選不了自己那張翻正面的。
  //   ⇒ 改成走中央 `withPending`：已有 pending 時**排進 `pendingChainQueue`**
  //     （v4.933 起就是全站 picker 排隊的唯一機制），兩個 picker 依序解，誰都不被吃掉。
  //   ⚠ 排隊期間獎賞區可能已經變了 ⇒ 取出時由 `PENDING_REFRESH_ON_POP`
  //     重算候選與 remaining（登記在 engine.ts，見 v6418-prize-picker-refresh）。
  //   ⚠ 時序**沒有改**：死亡宣告仍然在「獎賞排隊但還沒發」時結算
  //     （官方規則 §12 對這個先後沒有明文 ⇒ 站長裁示維持現況，只修被剝奪的權利）。
  if (takerPeek.prizes.some(c => c.faceUp)) {
  // <<< v6418-prize-picker-queue
    // v5.890：蓋著的獎賞彼此對玩家無差異 → 不逐張列 #1/#2/#3,只讓玩家決定要不要取「翻正面」的那幾張,
    //   其餘用單一「隨機取一張蓋著的」選項交給系統代抽(sentinel 與 engine take-prize-choose resolver 一致)。
    const options: { id: string; text: string }[] = [];
    for (const pr of takerPeek.prizes) {
      if (pr.faceUp) options.push({ id: pr.iid, text: `🔆 正面朝上：${pool.get(pr.cardId)?.name ?? '?'}` });
    }
    if (takerPeek.prizes.some(pr => !pr.faceUp)) {
      options.push({ id: '__prize_random_facedown__', text: `🂠 隨機取一張蓋著的獎賞` });
    }
    return withPending(state, {
      type: 'modal-choice', actorIdx: ownerIdx, sourcePlayerIdx: ownerIdx,
      minCount: 1, maxCount: 1, effectKey: 'take-prize-choose',
      params: { remaining: count0, titleOverride: `取獎賞：還需取 ${count0} 張。可指定翻正面的獎賞,或選「隨機取一張蓋著的」由系統代抽`, options },
    });
  }
  const taker = { ...state.players[ownerIdx] };
  const count = Math.min(n, taker.prizes.length);
  const taken = taker.prizes.slice(0, count);
  taker.prizes = taker.prizes.slice(count);
  taker.hand = [...taker.hand, ...taken];
  const players = [...state.players] as [PlayerState, PlayerState];
  players[ownerIdx] = taker;
  const takenNames = taken.map(cc => cardLink(cc.iid, pool.get(cc.cardId)?.name ?? '?')).join('、');
  let s: GameState = addPrivateLog(
    { ...state, players },
    `${taker.name} 取得了 ${count} 張獎賞卡：${takenNames}（剩餘 ${taker.prizes.length} 張）`,
    `${taker.name} 取得了 ${count} 張獎賞卡（剩餘 ${taker.prizes.length} 張）`,
    ownerIdx,
  );
  s = noteBlindKoPrizeTaken(s, ownerIdx, count, pool);   // ⭐v6.771
  if (taker.prizes.length <= 0) {
    s = {
      ...s, phase: 'game-over', winner: ownerIdx,
      winReason: `${taker.name} 取得所有獎賞卡`,
      log: [...s.log, { turn: s.turn, playerIndex: null, message: `${taker.name} 取得所有獎賞卡，獲勝！`, timestamp: gameClockNow() }],
    };
  }
  return s;
}

/** 查詢 ownerIdx 側待領獎賞數量。 */
export function getPendingPrize(state: GameState, ownerIdx: 0 | 1): number {
  return state.pendingPrizes?.[ownerIdx] ?? 0;
}

/** 雙方任一側 > 0 → 阻擋 END_TURN / festival second attack 等 gate。 */
export function hasAnyPendingPrize(state: GameState): boolean {
  const pp = state.pendingPrizes ?? [0, 0];
  return pp[0] > 0 || pp[1] > 0;
}


// ── v3.20: 寶可夢道具多附支援（洛托姆ex｜多重轉接） ──────────────────────────
//
// 卡面：「只要這隻寶可夢在場上，名稱中有『洛托姆』的自己的所有寶可夢，
//   各自身上最多可附有 2 張『寶可夢道具』卡。
//   （這個特性消除時，將身上多附的『寶可夢道具』卡丟棄。）」
//
// 設計：
//   - CardInstance.toolAttached（單一）保留 — 既有 200+ 引用點不必改
//   - 新欄位 CardInstance.extraTools: CardInstance[] — 第 2 張及以上的道具
//   - getAllAttachedTools(inst) 統一回傳 [toolAttached, ...extraTools].filter(Boolean)
//     供 KO discard / TOOL hook iterate / UI 顯示使用
//
// 影響範圍：
//   1. attach-tool resolver（tools.ts）— 已附第 1 張且 holder 是「洛托姆」家族
//      且場上有「多重轉接」啟用時，溢出進 extraTools（最多 +1）
//   2. KO / 退化 / 換手 等所有「道具一起進棄牌」處 — 改用 getAllAttachedTools
//   3. TOOL_xxx hook（HP_BONUS / ATTACK_BONUS / DEFENSE 等）— iterate 全部道具
//   4. 特性消除（場上沒有洛托姆ex 多重轉接）— reconcile 所有 extraTools 進棄牌
//
/**
 * v5.705：把寶可夢/卡片實體「裸化」成乾淨卡牌（回手牌/牌庫用）。白名單只保留 iid + cardId，
 * 丟棄傷害/能量/道具/進化棧/狀態/所有離場旗標。取代各處手動列舉旗標的黑名單（會漂移漏清，
 * 且 PLAY_BASIC 重打用 {...inst} 只覆寫少數欄位、會保留殘留旗標 → 殘留旗標隨重打回到場上）。
 * 附加卡（能量/道具/進化棧的卡）進手牌/牌庫前也應各自 toBareCard。
 */
export function toBareCard(inst: CardInstance): CardInstance {
  // ⚠ v6.090：stadiumHalf 屬「持久性定義屬性」而非回合旗標，必須保留 —
  //   否則傳說場地卡被洗回牌庫／進棄牌區再回到手上就失去左右身分（顯示與可打出判定都會壞）。
  // ⚠⚠ v6.208 更正：本註解原本寫「stadiumHalf 與 fossilOnField 同屬…必須保留」，
  //   但白名單裡**從來沒有** fossilOnField —— 回手牌/牌庫的化石會被清掉旗標（這是對的，
  //   它已經不在場上了）。⚠ 但「被 KO 進棄牌區」不走本函式 ⇒ 棄牌區的化石**仍帶著**
  //   fossilOnField；傳說的山頂正是靠這一點才判得出「被 KO 的那隻是【無】」。
  return {
    iid: inst.iid, cardId: inst.cardId, damage: 0, energyAttached: [],
    ...(inst.stadiumHalf === 0 || inst.stadiumHalf === 1 ? { stadiumHalf: inst.stadiumHalf } : {}),
  };
}

/**
 * v5.745：放置寶可夢到備戰的單一收斂 — 從牌庫/手牌/棄牌放上場一律裸化 + 設 justPlaced:true
 *   (本回合剛上場,同回合不可進化;engine EVOLVE gate basePoke.justPlaced)。過往各 bench-fill
 *   resolver 手刻 {...c, justPlaced:true},部分(呼朋引伴/亮光增長/親送挑戰)漏設 → 放的基礎同回合
 *   可違規進化。非場上區來源本就乾淨,baring 為防呆冪等。
 */
export function placedBenchInstance(card: CardInstance): CardInstance {
  // v5.993：改 toBareCard 白名單裸化(取代黑名單逐欄清) — 原黑名單漏 abilityUsedThisTurn /
  //   cantAttackThisTurn / healedThisTurn / 各 immune*/…ThisTurn/NextTurn 旗標；從棄牌區復活
  //   (KO 進棄牌帶著整組場上旗標)再放備戰時會外洩(特性被誤擋 / 免疫殘留)。白名單不漂移：
  //   新增旗標自動被清。原清除項(damage/energy/tool/extraTools/stack/三槽狀態/_faintByEffect)全涵蓋。
  // v6.000：⚠fossilOnField 是「持久性定義屬性」(化石上場永遠 HP60)非回合旗標,必須保留 — 否則
  //   化石採掘場等走 placedBenchInstance 的化石放置路徑會被 toBareCard 剝掉 → getEffectiveHP=0
  //   (`if(fossilOnField)return 60` 落空)→ 化石顯示 0/0 且 `hp>0` 判 KO 落空致「打不死」(玩家實測)。
  //   (PLAY_FOSSIL 是先 toBareCard 再加 fossilOnField,順序對故未中招;此收斂讓所有 bench 化石路徑一致。)
  return { ...toBareCard(card), justPlaced: true, ...(card.fossilOnField ? { fossilOnField: true } : {}) };
}

/**
 * v5.741：進化後特殊狀態 — 單一來源。PDF §I-A-05「進化後特殊狀態全部消除」,
 *   唯「暈眩山谷」在場且 base 為【混亂】時保留混亂(該卡例外)。回傳可 spread 進
 *   進化體的物件({} = 清除 / {status:'confused'} = 保留)。取代各進化路徑手寫
 *   `status: base.status`(反覆造成進化不解除異常狀態 bug,且漏暈眩山谷例外)。
 */
export function evolvedStatusAfter(
  base: CardInstance,
  state: GameState,
  pool: Map<string, Card>,
): { status?: 'confused' } {
  const stadium = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;
  return (stadium === '暈眩山谷' && base.status === 'confused') ? { status: 'confused' } : {};
}

/**
 * v5.984：中央退化建構 — 所有退化效果(奧密之眼/退化光線/阿賽斯特萊石/原始之翼/奇異時鐘)
 *   的單一來源，鏡射 buildEvolvedInstance。官方契約：
 *   ① 保留場上 iid / damage / 能量 / 道具(含 extraTools) — PDF §II-C-13、§6
 *   ② 特殊狀態與附加效果全清(clearActiveEffects,~50旗標)，**唯暈眩山谷例外**：卡面
 *      「雙方的【混亂】的寶可夢，就算進化・退化，【混亂】也不會恢復」→ 複用進化側單一
 *      來源 evolvedStatusAfter(進化/退化兩路徑共享，未來只修一處)
 *   ③ 移除的進化卡各配**全新唯一 iid**(同鏈多次退化不撞 iid，撞了會讓 EVOLVE 以 toIid 找錯卡)
 *   ④ evolvedThisTurn 由 caller 決定：只有卡面明文「退化的寶可夢那個回合無法進化」的自方
 *      退化(奇異時鐘)傳 true；對手退化一律不傳(此 flag 只在當前玩家 END_TURN 清，設在對手
 *      身上會殘留到對手回合誤擋其進化 — v3.9998/v5.497)
 *   不碰 hand/deck、不寫 log、不做免疫 gate(caller 依來源 attack-effect/ability-effect 先 gate)、
 *   不做 KO(退化後超 HP 由 applyAction 末端雙邊 sanityKOSweep 兜底)。
 * @returns null = evolvedFromStack 深度不足 layers(caller 取消並 log，不得部分執行)
 */
export interface DevolveResult {
  devolved: CardInstance;
  removedCards: CardInstance[];
}

/**
 * ⭐⭐⭐ v6.330：這隻寶可夢**實際**能退化幾層 ＝ 進化堆疊深度。
 *
 * ⚠⚠ **不可以用卡面印的 stage 推論**。玩家回報：
 *   「凱西 →（神奇糖果）→ 胡地」中間沒有勇基拉，卡面是【2階進化】但堆疊深度只有 1，
 *   舊版奇異時鐘照卡面給了「退 1 層／退 2 層」兩個選項，玩家選 2 層撞「堆疊深度不足」取消，
 *   而奇異時鐘**已經打出去了** ⇒ 卡片白白浪費。
 *
 * ⚠ 另一個同型情境（站內真的打得到，不是理論）：**進化寶可夢被直接放置於場上**時堆疊是空的
 *   ⇒ 深度 0、根本不能退化。真實例子（已逐張查證屬性／階級）：
 *     ・**燈火幽靈｜亮光增長**（J 標、【超】、1 階）：「從牌庫選擇最多3張…放置於備戰區」
 *       —— 屬性正好是【超】，**就是奇異時鐘會選到的目標**。
 *     ・`deckTopPeekPokemonToBenchPost` 家族（人造細胞卵｜傳喚之門、超級妖火紅狐ex｜戲法傳送門）
 *       卡面寫「寶可夢卡」未限制階段 ⇒ 進化寶可夢也放得下去。
 *   官方 Q&A 亦有「因索羅亞克的特性『幻影變化』直接放置於場上的[1階進化]寶可夢」這個類別。
 *
 * ⇒ 任何「可以退幾層／能不能退化」的判斷一律走這支，不要各自讀 stage。
 */
export function devolvableLayers(inst: CardInstance | null | undefined): number {
  return inst?.evolvedFromStack?.length ?? 0;
}
export function buildDevolvedInstance(
  target: CardInstance,
  layers: number,
  state: GameState,
  pool: Map<string, Card>,
  opts?: { evolvedThisTurn?: true },
): DevolveResult | null {
  const stack = target.evolvedFromStack ?? [];
  if (layers < 1 || stack.length < layers) return null;
  // 移除卡 = 頂層(當前 cardId) + stack 倒數 layers-1 張
  const removedCardIds: string[] = [target.cardId];
  for (let i = 1; i < layers; i++) removedCardIds.push(stack[stack.length - i].cardId);
  const removedCards: CardInstance[] = removedCardIds.map(cid => ({
    iid: `${target.iid}_devo_${cid}_${Math.random().toString(36).slice(2, 8)}`,
    cardId: cid,
    damage: 0,
    energyAttached: [],
  }));
  const newBase = stack[stack.length - layers];
  const newStack = stack.slice(0, stack.length - layers);
  // ⭐v6.530 官方 Q&A（PTCG_RULES L2493）：被退化 ⇒ 阿塞蘿拉的惡作劇等支援者效果「會消除」（離場則保留，見 PERSIST_ON_EXIT_FLAGS）
  const _cleared = clearActiveEffects({ ...target, cardId: newBase.cardId }) as unknown as Record<string, unknown>;
  for (const k of PERSIST_ON_EXIT_FLAGS) delete _cleared[k as string];
  const devolved: CardInstance = {
    ...(_cleared as unknown as CardInstance),
    ...evolvedStatusAfter(target, state, pool),
    evolvedFromStack: newStack.length > 0 ? newStack : undefined,
    evolvedFromIid: newStack.length > 0 ? newStack[newStack.length - 1].iid : undefined,
    evolvedThisTurn: opts?.evolvedThisTurn,
  };
  return { devolved, removedCards };
}

/**
 * v5.742：中央進化體建構 — 所有「直接進化」效果(覺醒/緊急進化/壯偉碩木/早熟進化/
 *   細胞覺醒等)的單一來源,鏡射 engine 正規 EVOLVE。過往各路徑手刻 `const evolved = {...}`
 *   反覆漏:extraTools(進化丟多餘道具=丟卡)、iid:base.iid(身份分歧→退化/取回 dup-iid)、
 *   fossilOnField:false(化石進化殘留)、baseBare 帶 transient flags(v4.20 UI 標籤錯)。
 *   保證:繼承 base 的 iid/damage/能量/道具/extraTools;狀態走 evolvedStatusAfter(暈眩山谷
 *   例外);evolvedFromStack 加入唯一 iid 的裸殼 chain entry;清 transient flags + fossilOnField。
 *   opts.extraDamage:卡面「進化時放 N 傷害指示物」(如夜盜火蟲|怨念進化 +20)。
 */
export function buildEvolvedInstance(
  base: CardInstance,
  evoInst: CardInstance,
  state: GameState,
  pool: Map<string, Card>,
  opts?: { extraDamage?: number },
): CardInstance {
  const prevStack = base.evolvedFromStack ?? [];
  const baseBare: CardInstance = {
    iid: `${base.iid}_base_${base.cardId}_${Math.random().toString(36).slice(2, 8)}`,
    cardId: base.cardId,
    damage: 0,
    energyAttached: [],
    toolAttached: undefined,
    extraTools: [],
    evolvedFromStack: undefined,
  };
  return {
    // v5.993：evoInst 一律先 toBareCard 白名單裸化 — 手牌進化卡可能是「場上用過特性(abilityUsedThisTurn)
    //   /帶 transient 旗標的卡被 KO→棄牌→聖灰等回牌庫→搜回手」而來，spread `...evoInst` 會把
    //   stale 旗標帶進進化體（實例:第二隻黑夜魔靈糖果進化後咒詛炸彈當回合被 abilityUsedThisTurn gate 擋）。
    ...toBareCard(evoInst),
    iid: base.iid,
    damage: base.damage + (opts?.extraDamage ?? 0),
    energyAttached: base.energyAttached,
    toolAttached: base.toolAttached,
    extraTools: base.extraTools,
    ...evolvedStatusAfter(base, state, pool),
    evolvedFromIid: base.iid,
    evolvedFromStack: [...prevStack, baseBare],
    evolvedThisTurn: true,
    justPlaced: false,
    playedFromHand: false,
    fossilOnField: false,
  };
}

/**
 * ⭐⭐⭐ 寶可夢身上「傷害指示物的個數」= damage / 10 —— **全站唯一一份**（Rule 38）。
 *
 * v5.785 建立；⭐v6.399 起是**唯一**出口：在那之前全站有 **16 份**同一個判準
 * （effects.ts 的 local counterCount、v2346 的 local damageCounters，加上 13 處
 * 就地寫的 Math.floor((x.damage ?? 0) / 10)）——同一件事散 16 份，改其中一份就靜默分歧。
 * 守衛 test-v6399 的 C3 會掃全站，再出現第二份就翻紅。
 *
 * ⚠ 卡面「傷害指示物**為** N 個／放置**有** N 個」是**精確**個數判定，務必 === N（非 >= N×10）；
 *   「N 個**以上**」型仍用 >= 比較（各自 helper）。
 */
export function damageCounterCount(inst: CardInstance | null | undefined): number {
  return Math.floor((inst?.damage ?? 0) / 10);
}

export function getAllAttachedTools(inst: CardInstance | null | undefined): CardInstance[] {
  if (!inst) return [];
  const out: CardInstance[] = [];
  if (inst.toolAttached) out.push(inst.toolAttached);
  if (inst.extraTools && inst.extraTools.length > 0) out.push(...inst.extraTools);
  return out;
}

/**
 * v5.934 「無限之影」型 KO 去向判定（中央收斂，所有招式傷害 KO 路徑共用：戰鬥位主傷害 +
 *   備戰狙擊/擴散/延後傷害）。耿鬼｜無限之影：這隻寶可夢受【對手】招式的【傷害】而【昏厥】時，
 *   不丟棄本體，而是連同其「進化來源的實體卡」(evolvedFromStack) 一起放回手牌（各清乾淨＝視同全新卡）；
 *   寶可夢以外的卡（附加能量/道具）全部丟棄。神奇糖果情形 evolvedFromStack 只含實際疊在場上的卡，
 *   故不會生出場上沒有的中間進化（鬼斯→耿鬼跳過鬼斯通 → 只回耿鬼+鬼斯）。
 * @param eligible 是否符合觸發條件（＝受【對手】招式【傷害】KO；自傷/放指示物等非傷害 → false）。
 *   false 或非無限之影 → toHand=[]、toDiscard=本體+能量+道具+進化鏈（與原丟棄行為逐字一致）。
 */
export function resolveInfiniteShadowKo(
  koInst: CardInstance,
  pool: Map<string, Card>,
  eligible: boolean,
  /** ⭐ v6.204：KO 當下的盤面 ＋ 被 KO 方 idx ＋ 被 KO 者位置（判「無限之影是否已被消除」）。 */
  state: GameState,
  ownerIdx: 0 | 1,
  location: 'active' | 'bench',
): { toHand: CardInstance[]; toDiscard: CardInstance[] } {
  const card = pool.get(koInst.cardId);
  const tools = getAllAttachedTools(koInst);
  const stack = koInst.evolvedFromStack ?? [];
  // ⭐ v6.204：耿鬼｜無限之影 = **Stage2**/【惡】/J ⇒【傳說的熔岩洞】（進化寶可夢特性全消）與
  //   **海兔獸｜黏著束縛**（備戰區【2階進化】特性全消）都打得到；在戰鬥場時另有暗夜羽擊兩型。
  //   三者都是**持續性**場上效果 —— 在這一擊命中之前特性就已經被消除，所以「KO 當下持有者
  //   還算不算在場上」不影響判定。engine.ts 主傷害管線（5884 行）v6.196 起就已經先問過中央閘，
  //   但備戰狙擊／hitBenchAll／dealAttackDamageToTarget 三條路徑沒問 ⇒ 本版收斂到這裡。
  //   _shared.ts 不能 import v3001／defense（Check O）⇒ 走既有注入點 _abilityHolderEffectiveFn，
  //   ⚠ 它自己會從 state 推 location，而 KO 當下實體可能已被呼叫端移出場 ⇒ 這裡改用
  //   caller 給的 location（正確且不依賴 state 是否還留著那隻）。
  const _infShadowEffective = !!card
    && (!_abilityHolderEffectiveFnLoc
        || _abilityHolderEffectiveFnLoc(state, koInst, card, ownerIdx, '無限之影', location, pool));
  if (eligible && _infShadowEffective && card?.abilities?.some((a) => a.name === '無限之影')) {
    // v6.097：改走中央 splitPokemonReturnToHand（與火箭隊的叉字蝠ex｜刺殺迴旋 同一來源）。
    //   原本此處手刻黑名單 clean（`...cc` 保留其餘欄位）→ 會外洩 abilityUsedThisTurn /
    //   immune*ThisTurn 等回合旗標；改用 toBareCard 白名單（見 v5.993 通則）後一併收乾淨。
    return splitPokemonReturnToHand(koInst);
  }
  return { toHand: [], toDiscard: [koInst, ...koInst.energyAttached, ...tools, ...stack] };
}

/**
 * v5.781：寶可夢實體「連同附加卡放回牌庫/手牌」時，產出所有應一起移動的乾淨卡牌。
 *   主體 + 能量 + 全部道具（toolAttached + extraTools，走 getAllAttachedTools）+ 進化棧，全部 toBareCard。
 *   收斂「bounce to 牌庫」各處手刻字面（過去只取 toolAttached → 漏 extraTools 丟卡、殘留旗標）。
 *   自身 bounce 與對手 bounce 共用單一來源（禁手刻字面）。
 */
export function bareCardsForReturn(inst: CardInstance): CardInstance[] {
  return [
    toBareCard(inst),
    ...inst.energyAttached.map(toBareCard),
    ...getAllAttachedTools(inst).map(toBareCard),
    ...(inst.evolvedFromStack ?? []).map(toBareCard),
  ];
}

/**
 * v6.097：「寶可夢本體（含進化來源實體卡）放回手牌／牌庫，寶可夢以外的卡全部丟棄」的**單一來源**。
 *   卡面措辭範例（static/cards 台灣官方中文）：
 *     ・火箭隊的叉字蝠ex｜刺殺迴旋「若希望，將這隻寶可夢放回手牌。（寶可夢以外的卡全部丟棄。）」
 *     ・耿鬼｜無限之影（受對手招式傷害昏厥時，本體不進棄牌區而回手牌）
 *   ⚠ **必須含 `evolvedFromStack`** —— 進化體回手時底下疊著的實體卡（例：火箭隊的超音蝠／大嘴蝠）
 *   也是「寶可夢卡」，卡面沒有任何讓它們消失的措辭。過去刺殺迴旋只搬最上層 →
 *   進化來源既沒進手牌也沒進棄牌區，**直接從對局消失**（破壞卡片守恆）。
 *   `normalizeNonFieldStacks` 救不了：它只攤平「還掛著 stack 的非場區卡」，
 *   而 stack 在建 mainCard 當下就被丟了。
 *   與 [bareCardsForReturn] 是同一卡集合的兩種去向：toHand ∪ toDiscard === bareCardsForReturn(inst)。
 *   一律走 `toBareCard` 白名單裸化（v5.993 通則：離場進非場區必須清乾淨，避免旗標外洩）。
 */
/**
 * v6.097：「搜尋／挑選出來的卡」的**揭示 log 單一來源**。
 *   站規（v5.859）：卡面寫「在給對手看過後加入手牌」→ **必須公開 addLog 卡名**，
 *   只寫張數（甚至只寫「（已給對手看過）」）都是假揭示；反之卡面**沒有**該句
 *   （例：頭巾混混｜偷竊、賽富豪｜抓到飽 —— 官方卡面只寫「加入手牌」）→
 *   **不可**公開卡名，走 addPrivateLog（自己看得到名稱、對手只看到張數）。
 *   ⚠ `publicReveal` 一律由呼叫端**依卡面逐字判定**後明示傳入，不設預設值 —— 兩個方向
 *   各自都會出錯（該公開的沒公開＝對手資訊短缺；不該公開的公開＝資訊洩漏）。
 * @param label 招式／卡名（顯示在 log 前綴）
 * @param tail  接在後面的敘述，例："加入手牌（牌庫已重洗）"
 */
export function logPickedCards(
  st: GameState,
  idx: 0 | 1,
  picked: CardInstance[],
  pool: Map<string, Card>,
  label: string,
  tail: string,
  opts: { publicReveal: boolean },
): GameState {
  if (picked.length === 0) return addLog(st, `${label}：未選擇任何卡（${tail}）`, idx);
  const names = picked.map((c) => pool.get(c.cardId)?.name ?? '?').join('、');
  if (opts.publicReveal) {
    return addLog(st, `${label}：${names} ${tail}`, idx);
  }
  return addPrivateLog(st, `${label}：${names} ${tail}`, `${label}：${picked.length} 張卡 ${tail}`, idx);
}

export function splitPokemonReturnToHand(
  inst: CardInstance,
): { toHand: CardInstance[]; toDiscard: CardInstance[] } {
  return {
    toHand: [toBareCard(inst), ...(inst.evolvedFromStack ?? []).map(toBareCard)],
    toDiscard: [
      ...inst.energyAttached.map(toBareCard),
      ...getAllAttachedTools(inst).map(toBareCard),
    ],
  };
}

/**
 * 自方場上是否有「洛托姆ex」（基本的洛托姆ex，14347）並擁有「多重轉接」特性活躍。
 * 用途：
 *   - attach-tool resolver gate（決定第 2 張道具能否附到「洛托姆」家族）
 *   - reconcile（每次 applyAction 末尾檢查「特性消除」狀態）
 *
 * 特性活躍判定：暫只看「自方場上有洛托姆ex（含 active 與 bench）」。
 * 「特性消除」走 PASSIVE 是否被阻擋的邏輯由 caller（reconcile）處理。
 */
export function hasMultiToolRelay(
  state: GameState,
  ownerIdx: 0 | 1,
  pool: Map<string, Card>,
): boolean {
  const player = state.players[ownerIdx];
  if (!player) return false;
  const all: CardInstance[] = [
    ...(player.active ? [player.active] : []),
    ...player.bench,
  ];
  for (const inst of all) {
    const c = pool.get(inst.cardId);
    if (!c) continue;
    if (c.name !== '洛托姆ex') continue;
    if (!c.abilities?.some(a => a.name === '多重轉接')) continue;
    // ⭐ v6.202：原本**完全沒有** gate。洛托姆ex 是「擁有規則的寶可夢」⇒
    //   鐵荊棘ex｜初始化 會消除它；在戰鬥場時暗夜羽擊兩型亦然。
    //   卡面自己就寫「（這個特性消除時，將身上多附的『寶可夢道具』卡丟棄。）」
    //   ⇒ 消除後 reconcileMultiToolRelay 必須真的把多附的道具丟掉。
    //   同 hasOakEye：_shared 不能 import v3001／defense（Check O）⇒ 走注入點。
    if (_abilityHolderEffectiveFn && !_abilityHolderEffectiveFn(state, inst, c, ownerIdx, '多重轉接', pool)) continue;
    return true;
  }
  return false;
}

/**
 * 是否為「洛托姆」家族卡（名字含「洛托姆」），可使用多重轉接的雙道具特權。
 */
export function isLotomFamily(card: Card | undefined): boolean {
  if (!card) return false;
  return (card.name ?? '').includes('洛托姆');
}

/**
 * Reconcile：場上若無「洛托姆ex 多重轉接」啟用，自方所有寶可夢的 extraTools
 * 全部丟進棄牌堆，並清空 extraTools。
 *
 * 呼叫時機：每次 applyAction 末尾（與 enforceBenchLimit 同層）
 * — 確保任何時候「沒有特性活躍」時，多附的道具會被即時清掉。
 */
export function reconcileMultiToolRelay(
  state: GameState,
  pool: Map<string, Card>,
): GameState {
  if (state.phase !== 'playing') return state;
  let changed = false;
  const players = state.players.map((p, i) => {
    const ownerIdx = i as 0 | 1;
    if (hasMultiToolRelay(state, ownerIdx, pool)) return p;
    // 此玩家的所有寶可夢 extraTools 全棄
    const drained: CardInstance[] = [];
    const drain = (pk: CardInstance | null): CardInstance | null => {
      if (!pk) return pk;
      if (!pk.extraTools || pk.extraTools.length === 0) return pk;
      drained.push(...pk.extraTools);
      changed = true;
      return { ...pk, extraTools: [] };
    };
    const newActive = drain(p.active);
    const newBench = p.bench.map(b => drain(b) as CardInstance);
    if (drained.length === 0) return p;
    return { ...p, active: newActive, bench: newBench, discard: [...p.discard, ...drained] };
  }) as typeof state.players;
  if (!changed) return state;
  // 加 log 給玩家看
  let s: GameState = { ...state, players };
  for (const ownerIdx of [0, 1] as const) {
    if (hasMultiToolRelay(state, ownerIdx, pool)) continue;
    const before = state.players[ownerIdx];
    const had = (before.active?.extraTools?.length ?? 0)
      + before.bench.reduce((sum, b) => sum + (b.extraTools?.length ?? 0), 0);
    if (had > 0) {
      s = addLog(s, `多重轉接消除：丟棄多附的寶可夢道具 ${had} 張`, ownerIdx);
    }
  }
  return s;
}


// ════════════════════════════════════════════════════════════════════════════
// v5.243 — 「從備戰區放置於戰鬥場時」可發動 1 次的特性 — 統一 helper
//
// 卡面字面：「在自己的回合，從備戰區將這隻寶可夢放置於戰鬥場時，可使用 1 次。」
//
// 觸發路徑（自己回合內、自方換位）：
//   - 撤退 (RETREAT) + 撤退能量 picker (retreat-energy-discard)
//   - 寶可夢交替 / 急進開關 / 衝浪海灘 等 trainer 道具
//   - 自方招式的「自身互換」效果 (雀躍 / 介秒迴轉 / 瞬間移動者 / 天空搬運 / h-wave2 等)
//   - 鐵斑葉ex 迅速游標 self-promote (特性自身換位)
//
// 排除：
//   - KO 後補位 (SEND_NEW_ACTIVE) — 不算換位行為
//   - 對手強制我方換場 / 我方招式強制對手換場 — 卡面要求「自己的回合」，跨回合不觸發
//
// 放在 _shared.ts 因為這檔是 leaf module（只 import types），所有需要 import
// 此 helper 的 caller（effects.ts / engine.ts / cards/*.ts）都不會造成 circular import。
// ════════════════════════════════════════════════════════════════════════════

/** 「從備戰區放置於戰鬥場時」可發動 1 次的特性名稱 */
export const ON_PROMOTE_TO_ACTIVE_ABILITIES = new Set([
  '振翅高飛',     // 遠古巨蜓ex — 從牌庫選最多 3 張基本【草】能量附身
  '金屬之路',     // 勾帕路翁ex — 場上【鋼】能量改附給自身（holder = 上場那隻）
  '超光速位元',   // 鐵武者ex — 對手 1 隻寶可夢放 2 個傷害指示物（待實作）
  '熱流反應者',   // 鐵毒蛾 — 場上【火】能量改附給自身（待實作）
]);

// v5.908：備戰持有者「當『特定寶可夢』從備戰上場時」觸發型 auto-prompt(holder 在【備戰】,非上場那隻)。
//   拉帝歐斯｜潔淨支援：超級拉帝亞斯ex 上場時觸發,持有者拉帝歐斯留在備戰。Map: 備戰特性名 → 需上場的卡名。
//   ⚠ v6.494 更正：官方 L2464「落雷獸自己昏厥後，從備戰區將超級拉帝亞斯ex放置於戰鬥場 ⇒ 可以使用潔淨支援」、
//     L2113（振翅高飛同型）⇒ **自己的回合**內的補場也算；SEND_NEW_ACTIVE（自己回合）現在也會呼叫本 helper。
//     對手回合被打倒後的補場、寶可夢檢查（不屬於任何回合）後的補場不算。
export const ON_ACTIVE_PROMOTE_BENCH_WATCHER = new Map<string, string>([
  ['潔淨支援', '超級拉帝亞斯ex'],
]);
/** ⭐v6.494 這個特性是不是「（某隻）從備戰區放置於戰鬥場時，可使用1次」的觸發型（只會在放置當下詢問，沒有手動按鈕）。 */
export function isPromoteTriggerAbility(name: string): boolean {
  return ON_PROMOTE_TO_ACTIVE_ABILITIES.has(name) || ON_ACTIVE_PROMOTE_BENCH_WATCHER.has(name);
}

/**
 * 詢問玩家是否使用「從備戰區放置於戰鬥場時」的特性。
 * 仿 askUsePlayAbility / askUseRetreatToBenchAbility pattern。
 */
export function askUsePromoteActiveAbility(
  state: GameState,
  idx: 0 | 1,
  inst: CardInstance,
  abilityName: string,
  abilityKey: string,
  cardName: string,
): GameState {
  return withPending(state, {
    type: 'modal-choice',
    actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'resolve-promote-active-ability-prompt',
    params: {
      label: `${cardName} 上場：是否使用「${abilityName}」特性？`,
      options: [
        { id: 'yes', text: '✅ 使用特性' },
        { id: 'no', text: '❌ 不使用' },
      ],
      abilityKey,
      abilityName,        // v5.873：讓 resolver 走 getAbilityFn(by-name),涵蓋 regAByName 特性
      cardName,           // v5.873
      targetIid: inst.iid,
    },
  });
}

// resolve-promote-active-ability-prompt resolver — 玩家選 yes 後執行對應 ABILITY_EFFECTS
regR('resolve-promote-active-ability-prompt', (state, actorIdx, selectedIids, params, pool) => {
  const choice = selectedIids[0] ?? 'no';
  if (choice !== 'yes') return state;
  const abilityKey = params?.abilityKey as string;
  const targetIid = params?.targetIid as string;
  if (!abilityKey || !targetIid) return state;

  // v5.873：改用中央 getAbilityFn(by-name 優先,fallback by-index),涵蓋 regAByName 的 on-promote 特性
  //   (與 resolve-play-ability-prompt v5.872 同款修正)。原只 ABILITY_EFFECTS.get(index) 對 regAByName 拿不到 fn。
  const abilityName = params?.abilityName as string | undefined;
  const cardName = (params?.cardName as string | undefined) ?? abilityKey.slice(0, abilityKey.lastIndexOf('|'));
  const abIdx = parseInt(abilityKey.slice(abilityKey.lastIndexOf('|') + 1), 10) || 0;
  const fn = getAbilityFn(cardName, abilityName ?? '', abIdx) ?? ABILITY_EFFECTS.get(abilityKey);
  if (!fn) return state;

  const player = state.players[actorIdx];
  // 寶可夢已在 active；fallback 找 bench 防 edge case
  const inst = player.active?.iid === targetIid
    ? player.active
    : player.bench.find(c => c.iid === targetIid);
  if (!inst) return state;

  // 標記「本回合特性已用」— 卡面「可使用 1 次」限制
  const markedState = updatePlayer(state, actorIdx, pl => ({
    ...pl,
    active: pl.active?.iid === targetIid
      ? { ...pl.active, abilityUsedThisTurn: true }
      : pl.active,
    bench: pl.bench.map(c => c.iid === targetIid
      ? { ...c, abilityUsedThisTurn: true } : c),
  }));

  return fn(markedState, actorIdx, pool, inst);
});

/**
 * 統一 helper：所有「自方換位」(promote bench → active in own turn) 路徑用此 auto-prompt。
 *
 * pIdx = 寶可夢擁有方（換場目標方）。
 * Gate：
 *   - pendingSelection 已存在 → 跳過（避免覆蓋既有 picker）
 *   - active.abilityUsedThisTurn → 跳過（本回合已用過）
 *   - active card 的 abilities 內無 ON_PROMOTE_TO_ACTIVE_ABILITIES 成員 → 跳過
 *   - ABILITY_EFFECTS 未註冊對應 fn → 跳過（特性還沒實裝）
 *
 * 同一寶可夢通常只有 1 個觸發特性，遇到第一個就 return。
 *
 * Caller 必須在 active 已 set 完 + movedToActiveThisTurn=true 後呼叫。
 */
/** ⭐v6.496 在 pIdx 的戰鬥位實體記下「這一次放置已詢問」（新物件，不改傳入的 state）。 */
function markPromoteAsked(state: GameState, pIdx: 0 | 1): GameState {
  const act = state.players[pIdx].active;
  if (!act) return state;
  const players = [...state.players] as [PlayerState, PlayerState];
  players[pIdx] = { ...players[pIdx], active: { ...act, promoteAbilityAsked: true } };
  return { ...state, players };
}
export function tryPromptPromoteActive(
  state: GameState,
  pIdx: 0 | 1,
  pool: Map<string, Card>,
): GameState {
  if (state.pendingSelection) return state;
  const actInst = state.players[pIdx].active;
  // >>> v6494-promote-retrigger
  // ⭐v6.494 站長裁定 3（2026-10-06，逐字）：「上場時可使用 1 次」錯過時機「錯過就不能用」，
  //   「但如果遠古巨蜓ex上場後，玩家又用寶可夢交替將其換下場，然後又再用寶可夢交替將遠古巨蜓ex換上戰鬥場，
  //    則又會再觸發一次特性，因此應該再詢問一次要不要使用」
  //   ⇒ 每一次「從備戰區放置於戰鬥場」都是一次新的觸發；本 helper 只在放置的當下被呼叫（各換位路徑各呼叫一次），
  //     所以**不再**用 abilityUsedThisTurn 擋（那是上一次放置用掉的）。手動按鈕已移除（getUsableAbilities）。
  if (!actInst) return state;
  // <<< v6494-promote-retrigger
  // >>> v6496-promote-asked-once
  // ⭐v6.496（Fable 審查發現 1）：v6.494 只拿掉 abilityUsedThisTurn，但 movedToActiveThisTurn 是「整回合」旗標 ——
  //   自方戰鬥位沒換、只換對手（老大的指令／寶可夢捕捉器等共用 gust-opp）也會呼叫本 helper ⇒ 同一回合再問、再用。
  //   ⇒ 改以「這一次放置」為單位：詢問時在戰鬥位實體記 promoteAbilityAsked，離場／回合結束清除。
  //     同一次放置只問一次（含選「不使用」＝錯過就不能用）；換下再換上（新的一次放置）會再問。
  if (actInst.promoteAbilityAsked) return state;
  // <<< v6496-promote-asked-once
  // v5.244：嚴格遵守卡面「從備戰區將這隻寶可夢放置於戰鬥場時」— 必須剛上場才觸發
  if (!actInst.movedToActiveThisTurn) return state;
  const actCard = pool.get(actInst.cardId);
  if (!actCard) return state;
  // v5.908：active 無特性也要往下跑 bench-watcher(潔淨支援 holder 在備戰、上場的超級拉帝亞斯ex 本身無特性)。
  // ⚠ 迴圈上限已經用 `abilities?.length ?? 0` 防過 undefined，取值處要跟著走同一份判準。
  const _abs = actCard.abilities ?? [];
  for (let i = 0; i < _abs.length; i++) {
    const ab = _abs[i];
    if (!ON_PROMOTE_TO_ACTIVE_ABILITIES.has(ab.name)) continue;
    const abilityKey = `${actCard.name}|${i}`;
    if (!hasAbilityFn(actCard.name, ab.name, i)) continue;
    // v5.753：對手戰鬥場有振翼髮｜暗夜羽擊(或初始化/黏著束縛)消除我方戰鬥位特性時，
    //   上場時特性(金屬之路 等)也不可發動 — 同 v5.751 on-evolve/on-play 的 isAbilityHolderEffective gate。
    if (_abilityHolderEffectiveFn && !_abilityHolderEffectiveFn(state, actInst, actCard, pIdx, ab.name, pool)) continue;
    // ⭐v6.494：沒有事可做（牌庫 0、場上沒有可改附的能量…）⇒ 不詢問（站長裁定 4 的同一原則）
    if (_promoteAbilityReadyFn && !_promoteAbilityReadyFn(state, pIdx, actInst, ab.name, pool)) continue;
    return askUsePromoteActiveAbility(markPromoteAsked(state, pIdx), pIdx, actInst, ab.name, abilityKey, actCard.name);
  }
  // v5.908：備戰持有者觸發型(潔淨支援：超級拉帝亞斯ex 上場時,holder 拉帝歐斯在備戰)。
  for (const [benchAbName, requiredActive] of ON_ACTIVE_PROMOTE_BENCH_WATCHER) {
    if (actCard.name !== requiredActive) continue;
    for (const b of state.players[pIdx].bench) {
      // ⭐v6.494 站長裁定 3：每次超級拉帝亞斯ex 被放上戰鬥場都是新的觸發 ⇒ 不用 abilityUsedThisTurn 擋
      const bCard = pool.get(b.cardId);
      const bi = bCard?.abilities?.findIndex(a => a.name === benchAbName) ?? -1;
      if (!bCard || bi < 0) continue;
      if (!hasAbilityFn(bCard.name, benchAbName, bi)) continue;
      if (_abilityHolderEffectiveFn && !_abilityHolderEffectiveFn(state, b, bCard, pIdx, benchAbName, pool)) continue;
      if (_promoteAbilityReadyFn && !_promoteAbilityReadyFn(state, pIdx, b, benchAbName, pool)) continue;
      // 觸發的是「超級拉帝亞斯ex 這一次放上戰鬥場」⇒ 記在上場的那一隻（戰鬥位）身上
      return askUsePromoteActiveAbility(markPromoteAsked(state, pIdx), pIdx, b, benchAbName, `${bCard.name}|${bi}`, bCard.name);
    }
  }
  return state;
}

// >>> v6771-promote-after-then
/**
 * ⭐v6.771（站長 2026-12-27 判定第 7 題）：同一張卡「將…互換。**然後**，…」——能不能使用上場時特性以**上場當下**判斷，
 *   詢問排在「然後」做完之後（Q[338]、Q[578]：之後對手換上消除特性的寶可夢，仍可以使用）。
 *   呼叫時機：自己的寶可夢剛換上場、「然後」的選擇視窗已經開好或排隊時。沒有「然後」要做 ⇒ 立刻詢問。
 */
export function promptPromoteAfterThen(state: GameState, pIdx: 0 | 1, pool: Map<string, Card>): GameState {
  const { pendingSelection, pendingChainQueue, ...rest } = state;
  const queued = [...(pendingSelection ? [pendingSelection] : []), ...(pendingChainQueue ?? [])];
  if (queued.length === 0) return tryPromptPromoteActive(state, pIdx, pool);
  const asked = tryPromptPromoteActive(rest, pIdx, pool);
  // 當下不能用 ⇒ 也記為已判斷過，後面的換位不可以再問一次
  const { pendingSelection: prompt, ...base } = asked.pendingSelection ? asked : markPromoteAsked(asked, pIdx);
  if (prompt) queued.push(prompt);
  if (!pendingSelection) return { ...base, pendingChainQueue: queued };
  return { ...base, pendingSelection, ...(queued.length > 1 ? { pendingChainQueue: queued.slice(1) } : {}) };
}
// <<< v6771-promote-after-then

/**
 * v5.334：判斷一張能量卡是否「提供指定屬性」。
 *   基本能量卡 JSON 無 pokemonType 欄位（null），故須以卡名【X】判定；特殊能量看 pokemonType。
 *   修正多個「場上/身上的【X】能量 ≥N 則 +傷害」條件招式把基本能量數成 0（pokemonType null）
 *   導致 +N 永不觸發的 bug（雷公|電氣墜落、水君|水晶墜落 等）。
 */
export function energyMatchesType(ec: Card | undefined, type: string): boolean {
  if (!ec || ec.supertype !== 'Energy') return false;
  if (ec.pokemonType === type) return true;
  const m = (ec.name || '').match(/【(.+?)】/);
  if (!m) return false;
  const zh: Record<string, string> = { '草': 'Grass', '火': 'Fire', '水': 'Water', '雷': 'Lightning', '超': 'Psychic', '鬥': 'Fighting', '惡': 'Darkness', '鋼': 'Metal', '妖': 'Fairy', '龍': 'Dragon', '無': 'Colorless' };
  return zh[m[1]] === type;
}


// ── v5.774 KO 對手戰鬥位「pre-KO 完整實體快照」中央存取器 ──────────────────────
// 官方順序「招式效果先於昏厥結算」：picker 型 POST 效果(戲法舞步/反轉之風…)非同步,真正效果在
//   後續 RESOLVE_SELECTION 才發生,屆時對手戰鬥位早已被主 KO 移除。engine 在移除前把 pre-KO 的對手
//   戰鬥位『完整實體』存進 state._koDefenderSnapshot,這裡提供中央存取,讓這類卡免逐張客製化讀取。
export function getKODefenderSnapshot(state: GameState, dIdx: 0 | 1): CardInstance | null {
  const snap = state._koDefenderSnapshot;
  return snap && snap.idx === dIdx ? snap.inst : null;
}
// 取「被本次招式傷害 KO 的對手戰鬥位」當下仍在該方棄牌區的能量(供搬移/回手 picker 的候選 iid)。
export function getKODefenderEnergyInDiscard(state: GameState, dIdx: 0 | 1): CardInstance[] {
  const snap = getKODefenderSnapshot(state, dIdx);
  if (!snap) return [];
  const discard = state.players[dIdx].discard;
  return (snap.energyAttached ?? []).filter(e => discard.some(c => c.iid === e.iid));
}

// v5.776：從對手 active 或棄牌區取出指定能量(回傳更新後 player + 該能量)，讓搬移對手戰鬥位能量的
//   pick/attach/回手 resolver source-agnostic（對手未KO=從 active 取；已KO=從棄牌區取，配合 _koDefenderSnapshot）。
export function pluckOppEnergyActiveOrDiscard(
  player: PlayerState, iid: string,
): { player: PlayerState; energy: CardInstance | null } {
  const fromActive = player.active?.energyAttached.find(e => e.iid === iid);
  if (fromActive) {
    return { player: { ...player, active: { ...player.active!, energyAttached: player.active!.energyAttached.filter(e => e.iid !== iid) } }, energy: fromActive };
  }
  const fromDiscard = player.discard.find(e => e.iid === iid);
  if (fromDiscard) {
    return { player: { ...player, discard: player.discard.filter(e => e.iid !== iid) }, energy: fromDiscard };
  }
  return { player, energy: null };
}

// ══════════════════════════════════════════════════════════════════════════════
// v6.059 — M6「綠寶石風暴」傳說競技場：效果尚未實裝 → fail-closed（不可打出）
// ══════════════════════════════════════════════════════════════════════════════
// 這三張是官方新機制「傳說競技場」：**一張卡由兩張實體卡拼成**（collectorNumber 各帶兩個
// 編號，如「071/076,072/076」），牌組中算 2 張、手牌需同時持有 2 張才能使出（Wilson 裁定）。
// 該機制（牌組張數計算／手牌雙持檢查／場上兩張合併圖）尚未實作，因此本版**先擋住不可打出**，
// 而不是掛半套 hook 讓玩家放上場卻無效果 —— 後者是「名字在 set 卻是 silent stub」，
// 正是 test-stadium-coverage 守衛要根絕的東西。
//
// 官方卡面（static/cards M6.json rulesText，台灣官方中文）：
//   傳說的海溝  ：雙方的所有寶可夢恢復HP時，恢復的HP改為2倍。
//   傳說的山頂  ：雙方的【無】寶可夢受到對手的寶可夢招式的傷害而【昏厥】時，被獲得的獎賞卡減少1張。
//   傳說的熔岩洞：雙方場上所有進化寶可夢的特性全部消除。
// ⚠ 另有「小楓與小南的修行」(Supporter) 依賴「場上有名稱中有『傳說』的競技場卡」→ 同批實作。
export const PENDING_STADIUMS = new Set<string>([
  // v6.084：M6 三張「傳說」競技場已完成實裝（場地效果 v6.077、牌組層 v6.082、
  //   兩張合一出牌機制 v6.084）→ 從 fail-closed 名單移除。
  //   這個 Set 保留給下一批「已進 DB 但效果還沒做」的競技場用。
]);

/** 該競技場是否為「尚未實裝 → 禁止打出」。engine 打出路徑與可打出清單 filter 兩端共用此述詞。 */
export function isStadiumPendingImplementation(name: string | undefined | null): boolean {
  return !!name && PENDING_STADIUMS.has(name);
}


// ══════════════════════════════════════════════════════════════════════════════
// ⭐⭐⭐ v6.256【中央收斂】「這隻寶可夢受到的招式的傷害」的**唯一寫入點**
// ══════════════════════════════════════════════════════════════════════════════
/**
 * 把「受到招式傷害」寫進 CardInstance —— 回傳同時帶好 `damage` 與（必要時）
 * `damageTakenLastOppTurn` 的新實例。**全站唯一允許寫 `damageTakenLastOppTurn` 的地方**
 * （lint 守衛 `scripts/test-v6256-damage-taken-central.mjs` 會擋掉其他檔案的直接寫入）。
 *
 * 讀取點只有一個：超級赫拉克羅斯ex｜重裝角擊（M2 `14322` / `18578`，I 標），卡面逐字
 * 「增加與在上個對手的回合這隻寶可夢受到的招式的傷害相同數值的傷害。」
 *
 * ⚠ 記法沿用 v6.255 站長裁定（2026-08-28 逐字：「改成實際扣到的」）＋官方
 *   `PTCG RULES/PTCG_RULES.md` L1933-1934（勤奮之心防 KO ⇒ 身上指示物是「22 個」
 *   ＝ 有效 HP−10，不是招式的全額傷害）：本函式一律取 `newDamage − prevDamage`
 *   ⇒ **防 KO 時自然就是「實際扣到的」，一般情況自然就是全額**，呼叫端不必再判防 KO。
 *
 * ⚠ v6.256 之前這件事分散在 engine 主管線與 effects.ts 的 6 條傷害管線上，其中
 *   **5 條從來沒寫**、dealAttackDamageToTarget 的防 KO 分支則提早 return 而漏記
 *   ⇒ 玩家被狙擊／多目標招式打到後，下回合重裝角擊少算。收斂成這一支後，
 *   新增傷害管線時只要沒經過這裡，lint 守衛會紅。
 *
 * @param prevDamage 受這一下**之前**的傷害指示物。⚠ 必須由呼叫端給，不可用 `inst.damage`
 *                   代替 —— engine 主管線的防 KO 分支在呼叫前就已經把 `inst.damage`
 *                   改成「剩餘 HP = leaveHP」的值了。
 * @param newDamage  這一下之後的傷害指示物（防 KO 時＝防 KO 後的值）。
 * @param kind 只有 `'attack-damage'` 才是「受到的招式的傷害」；放置傷害指示物
 *             （`'attack-effect'`）與特性效果（`'ability-effect'`）**不是傷害**，不計。
 */
/**
 * ⭐⭐⭐ v6.333 讀「**這一次出招的那一張印刷**自己的卡面傷害」。
 *
 * ⚠⚠ 為什麼需要這個（M6a「30th CELEBRATION」帶出來的真 bug）：
 *   引擎用 `卡名|招式名` 當 handler 的 key，但**同名不同印刷的卡面數字可以不一樣**。
 *   實例：`皮卡丘ex|打雷` 在 SVM 038/175 是 **220**，在 M6a 048/103 是 **200**；
 *   `regPre` 硬寫 `damage: 220` ⇒ M6a 那張打出去會變成 220，多打 20 點。
 *   30 週年紀念包大量重印經典寶可夢名，這種碰撞只會越來越多。
 *
 * ⇒ 凡是「純數字傷害」的 regPre，一律改成讀出招者自己的卡面，不要寫死數字。
 *   （`scripts/test-fixed-damage-base.mjs` 會擋住新寫死的；這個 helper 是修法那一半。）
 *
 * @param fallback 讀不到卡面時用的值。**故意保留**：複製招式（出招者卡面上沒有這一招）
 *   或資料缺漏時，行為與改動前完全一致，不會因為這次收斂而產生新的回歸。
 */
export function faceAttackDamage(
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  attackName: string,
  fallback: number,
  /** ⭐v6.703（審查 P2-2）：PRE 的第 5 參數（這一次實際使用的招式卡面；借招時是被借的那一張）。名稱相符就優先用它。 */
  sourceAttack?: Attack,
): number {
  const inst = state.players[aIdx]?.active;
  const card = inst ? pool.get(String(inst.cardId)) : undefined;
  const atk = sourceAttack?.name === attackName ? sourceAttack : card?.attacks?.find((a) => a?.name === attackName);
  const raw = String(atk?.damage ?? '').trim();
  // 只接受「純數字」——「120+」「30×」「20-」這類條件式傷害本來就該由各自的 regPre 算。
  if (!/^\d+$/.test(raw)) return fallback;
  return parseInt(raw, 10);
}

/**
 * ⭐⭐ v6.350 讀「**這一次出招的那一張印刷**自己的卡面 effect 文字」。
 *
 * 與 v6.333 的 `faceAttackDamage` 同一個家族、同一個理由：`ATTACK_PRE`/`ATTACK_POST` 的 key 是
 * 「卡名|招式名」，**沒有印刷維度**，但同名同招的不同印刷連**效果欄**都可以不一樣。
 *
 * 實例：`皮卡丘ex|十萬伏特` 在 M6a 047/103（J）是 200 ＋「將這隻寶可夢身上附加的能量卡全部丟棄。」，
 * 在 MC 227/764 與 MJ 008（**H 標、可對戰**）是 120、**效果欄全空**。
 * 把新效果無條件掛在這個鍵上，會把那三張可對戰的印刷一起改壞。
 *
 * @returns 卡面 effect 文字（可能是空字串＝這張印刷沒有效果）；
 *   `null` ＝ **出招者自己的卡面上沒有這一招**（借招／資料缺漏）
 *   ⇒ 呼叫端必須自己決定 fail-open 還是 fail-closed（多數情況應 **fail-closed**）。
 */
export function faceAttackEffect(
  state: GameState,
  aIdx: 0 | 1,
  pool: Map<string, Card>,
  attackName: string,
): string | null {
  // ⭐v6.703（審查 P2-2）：借來的 POST 執行中 ⇒ 讀被借的那一張印刷（copyAttackPostDispatch 設的 _activeCopySource）
  const src = state._activeCopySource;
  if (src) {
    const srcAtk = pool.get(String(src.cardId))?.attacks?.[src.attackIndex];
    if (srcAtk?.name === attackName) return String(srcAtk.effect ?? '');
  }
  const inst = state.players[aIdx]?.active;
  if (!inst) return null;
  const card = pool.get(String(inst.cardId));
  const atk = card?.attacks?.find((a) => a?.name === attackName);
  if (!atk) return null;
  return String(atk.effect ?? '');
}

export function withAttackDamageTaken(
  inst: CardInstance,
  prevDamage: number,
  newDamage: number,
  kind: 'attack-damage' | 'attack-effect' | 'ability-effect',
): CardInstance {
  // Math.max(0, …)：防 KO 的 leaveHP 若高於受招前的剩餘 HP（等同被治療）不算「受到傷害」。
  const actual = Math.max(0, newDamage - prevDamage);
  if (kind !== 'attack-damage' || actual <= 0) return { ...inst, damage: newDamage };
  return { ...inst, damage: newDamage, damageTakenLastOppTurn: (inst.damageTakenLastOppTurn ?? 0) + actual };
}

// >>> v6534-rocket-holder
/**
 * ⭐v6.534：「火箭隊的寶可夢」判準（卡名以「火箭隊的」開頭）。火箭隊的催眠裝置（tools.ts）與 engine 受傷結算的說明 log 共用這一份（Rule 38）。
 * ⭐v6.546：站內其他 9 處同字面的寫法全部收斂到這裡（anti-pattern-lint Check Z 擋新的散寫），並補上「是寶可夢卡」：
 *   H/I/J 以「火箭隊的」開頭的非寶可夢卡共 12 張、全是訓練家（支援者／物品／道具），場上不會出現；
 *   牌庫／棄牌區的呼叫點原本就各自加了 supertype 檢查 ⇒ 判準收進來後零行為變更。
 */
//   ⭐v6.551：定義搬到 selection-filter.ts（v6551-rocket-pred-leaf），本檔 re-export。
// <<< v6534-rocket-holder


// >>> v6668-selection-groups
/**
 * ⭐v6.668「從牌庫選擇 A 卡與 B 卡各 1 張，在給對手看過後加入手牌。並且重洗牌庫。」的中央管線
 *   （小光、鬥子、青木的手法、秘密箱、阿克羅瑪的執著、冒險提燈、杜若）。
 *   玩家建議：原本是一段一段依序選、選過的段落不能改 ⇒ 改成同一個視窗自由選，每組選滿後同組其他卡變暗。
 *   ・組別判準唯一一份：selection-filter 的 selectionGroupIndex／sanitizeSelectionSet（UI 變暗、AI 選卡、engine 消毒閘、這個 resolver 全用它）。
 *   ・每組下限 0：帶條件的搜尋可以宣告找不到（PTCG_RULES L832）。
 *   ・代價（秘密箱丟 3 張、青木丟光手牌）由呼叫端先付，這裡只負責搜尋。
 *   ・topIids：只能從牌庫上方這幾張裡選（杜若「查看牌庫上方7張」）；剩下的卡跟整副牌庫一起重洗（卡面「放回牌庫並重洗」）。
 *   ⚠ 舊的逐段 effectKey（koharu-phase1… 等）保留註冊，部署當下還停在舊 pending 的對局照樣能走完。
 */
export const GROUPED_SEARCH_TO_HAND = 'grouped-search-to-hand';
export function openGroupedDeckSearch(
  st: GameState,
  idx: 0 | 1,
  opts: { label: string; groups: SelectionGroup[]; topIids?: string[] },
): GameState {
  const top = Array.isArray(opts.topIids);
  const title = top ? `${opts.label}：從牌庫上方 ${opts.topIids!.length} 張選擇` : `${opts.label}：從牌庫選擇`;
  const s = addLog(st, `${opts.label}：從牌庫選擇${opts.groups.map(g => g.label).join('、')}各 1 張`, idx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: top ? 'Groups:TOP_N' : 'Groups',
    minCount: 0, maxCount: groupsTotalMax(opts.groups),
    effectKey: GROUPED_SEARCH_TO_HAND,
    params: { label: opts.label, groups: opts.groups, titleOverride: title, ...(top ? { topIids: [...opts.topIids!] } : {}) },
  });
}
regR(GROUPED_SEARCH_TO_HAND, (st, idx, iids, params, pool) => {
  const label = typeof params?.label === 'string' ? params.label : '搜尋';
  const groups = readSelectionGroups(params as Record<string, unknown> | undefined);
  const topRaw = params?.topIids;
  const topSet = Array.isArray(topRaw) ? new Set(topRaw as string[]) : null;
  const deck = st.players[idx].deck;
  // 自驗（不信任 payload）：只收牌庫裡的、（杜若）牌庫上方那幾張裡的、每組最多 N 張（首見保留）
  const seen = new Set<string>();
  const ordered: CardInstance[] = [];
  for (const id of Array.isArray(iids) ? iids : []) {
    if (seen.has(id) || (topSet && !topSet.has(id))) continue;
    const inst = deck.find(c => c.iid === id);
    if (!inst) continue;
    seen.add(id); ordered.push(inst);
  }
  const keep = new Set(sanitizeSelectionSet('deck-search', topSet ? 'Groups:TOP_N' : 'Groups', ordered, pool, { params: params as Record<string, unknown> | undefined }));
  const chosen = ordered.filter(c => keep.has(c.iid));
  let s = st;
  if (chosen.length > 0) {
    // 卡面「在給對手看過後加入手牌」⇒ 公開卡名（附上組別）
    const names = chosen.map(c => {
      const card = pool.get(c.cardId);
      const gi = selectionGroupIndex(groups, c, card);
      return `${gi >= 0 ? groups[gi].label : ''}${card?.name ?? '?'}`;
    }).join('、');
    s = addLog(s, `${label}：給對手看過後加入手牌 ${names}`, idx);
  } else {
    s = addLog(s, `${label}：未選擇任何卡`, idx);
  }
  const chosenSet = new Set(chosen.map(c => c.iid));
  return updatePlayer(s, idx, p => ({
    ...p,
    hand: [...p.hand, ...chosen],
    deck: shuffle(p.deck.filter(c => !chosenSet.has(c.iid))),   // 卡面「並且重洗牌庫」：只在最後洗一次
  }));
});
/**
 * ⭐v6.668 附能型「最多各 1 張」（大吾的巨金怪ex｜X啟動、烈焰猴｜火焰蹈舞、鴨嘴炎獸｜拍檔提升）共用：
 *   把 payload 依組別拆開（每組最多 N 張、首見保留、只收 zone 裡真的有的卡）。回傳 byGroup[i]＝第 i 組選到的 iid。
 */
export function splitGroupedPick(
  iids: string[],
  zone: ReadonlyArray<CardInstance>,
  params: Record<string, unknown> | undefined,
  pool: Map<string, Card>,
  zoneKind: 'deck-search' | 'hand-discard' | 'discard-search',   // ⭐v6.669 棄牌區（豐收漁網）
): { picked: string[]; byGroup: string[][] } {
  const groups = readSelectionGroups(params);
  const seen = new Set<string>();
  const ordered: CardInstance[] = [];
  for (const id of Array.isArray(iids) ? iids : []) {
    if (seen.has(id)) continue;
    const inst = zone.find(c => c.iid === id);
    if (!inst) continue;
    seen.add(id); ordered.push(inst);
  }
  const picked = sanitizeSelectionSet(zoneKind, 'Groups', ordered, pool, { params });
  const byGroup: string[][] = groups.map(() => []);
  for (const id of picked) {
    const inst = ordered.find(c => c.iid === id)!;
    const gi = selectionGroupIndex(groups, inst, pool.get(inst.cardId));
    if (gi >= 0) byGroup[gi].push(id);
  }
  return { picked, byGroup };
}
// <<< v6668-selection-groups
