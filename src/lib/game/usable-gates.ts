/**
 * ⭐v6.528「效果完全無法執行 ⇒ 不能使用」的張數型判準（leaf 模組，只放純函式，不 import 任何東西 ⇒ 不會循環）。
 *   engine getUsableAbilities（按鈕亮不亮）與卡片檔（真的發動時的拒絕）共用同一份，避免兩端分岔。
 *   依據一律是官方 Q&A（PTCG_RULES.md 行號附在各函式）。
 */
import type { Card } from '$lib/cards/types';
import type { GameState } from './types';

/** 狂歡浪舞鴨｜快節奏：手牌 0 張付不出代價；官方 Q&A（PTCG_RULES L1891）「自己的手牌有6張以上時…」「不可以。」 */
export function quickRhythmUsable(handCount: number): boolean {
  return handCount >= 1 && handCount <= 5;
}

/** 彩粉蝶｜大飛翅：官方 Q&A（PTCG_RULES L2814／L2816）對手牌庫 0、手牌 ≥1 ⇒ 可以；對手手牌 0 ⇒ 不可以。 */
export function bigWingUsable(oppHandCount: number): boolean {
  return oppHandCount > 0;
}

/**
 * 海豚俠ex｜全能靈魂（rule marker，v2.997 起；v6.528 搬到這個 leaf，讓 engine／effects／ai／畫面共用同一份）。
 *   卡面：「這張卡只可依據『海豚俠』的特性『全能變身』的效果放置於場上。」
 *   官方 Q&A（PTCG_RULES L1745）：「因競技場卡『壯偉碩木』的效果，可以將波普海豚進化為擁有特性『全能靈魂』的海豚俠ex嗎？」「不可以。」
 *   ⇒ 從手牌打出、從牌庫進化（壯偉碩木等）一律不可以。
 */
export function isAllPowerSoulBlocked(card: Card | undefined): boolean {
  if (!card) return false;
  if (card.name !== '海豚俠ex') return false;
  return card.abilities?.some(a => a.name === '全能靈魂') ?? false;
}

/**
 * ⭐v6.530 寶可夢道具卡上寫的招式：誰可以使用（附加不設限，只限制「使用招式」）。
 *   官方 Q&A（PTCG_RULES L2801）：「寶可夢道具卡『核心記憶碟』可以附加在超級基格爾德ex以外的寶可夢身上嗎？」
 *   「可以。但是，若附加在超級基格爾德ex以外的寶可夢身上，則不能使用這張卡上寫的招式。」
 *   沒列在表上的道具招式（招式學習器等）＝任何寶可夢都能用。
 */
const TOOL_ATTACK_HOLDER: Readonly<Record<string, readonly string[]>> = {
  '核心記憶碟': ['超級基格爾德ex'],   // 卡面：「附有這張卡的『超級基格爾德ex』可使用這張卡上寫的招式。」
};
export function toolAttackUsableBy(toolName: string, holderName: string | undefined): boolean {
  const allow = TOOL_ATTACK_HOLDER[toolName];
  return !allow || (holderName != null && allow.includes(holderName));
}

// >>> v6771-deck-gate
/**
 * ⭐v6.771（站長 2026-12-27 判定）「牌庫（與手牌）張數已知 ⇒ 用了也不會有任何變化 ⇒ 不能使用」——特性、訓練家卡、競技場共用的**唯一一份**判準。
 *   依據：進階手冊 A-02（特性）、B-01／B-03／B-04（訓練家卡）；官方 Q&A：交易、重步跳躍、妮莫、能量輸送、桌台市、神秘花園「不可以」。
 *   ・只看**張數**（公開資訊），不看內容（帶條件的搜尋可以宣告找不到）。
 *   ・站長 2026-12-28 的標準（鐵律 Rule 26a）：寫「必須丟手牌才可使用」＝代價，只看後面那段；丟牌直接寫在效果裡＝效果。
 *   ・為了使用而付出的代價（高級球丟 2 張、艾莉絲的鬥志丟 1 張、閃焰魔法丟能量）**不算**有變化（Q&A 艾莉絲的鬥志手牌 8 張不可以）。
 *   ・丟棄／放回是「效果」的不在表上（調換票＝放回獎賞卡，站長 2026-12-28 判定牌庫 0 張可以用；沐淨、海岱、凰檗、夜間學院、狂歡浪舞鴨｜快節奏：牌庫 0 張仍可以使用）。
 *   新卡：卡面整個效果都要動到牌庫 ⇒ 在對應的表加一行（test-v6771-c 會用卡面掃描檢查漏列）。
 */
export type DeckGateNeed =
  | 'own-deck'            // 自己的牌庫至少 1 張
  | 'opp-deck'            // 對手的牌庫至少 1 張
  | 'any-deck'            // 任一方的牌庫至少 1 張（雙方各抽 1 張）
  | 'own-hand-or-deck'    // 自己的手牌洗回牌庫再抽（Q&A 莉莉艾的決意）
  | 'opp-hand-or-deck'    // 對手的手牌洗回牌庫再抽（Q&A 曲扭未來：對手手牌 0 張可以）
  | 'any-hand-or-deck'    // 雙方都洗回再抽（Q&A 裁判、滑稽演員：任一方手牌或牌庫有 1 張以上就可以）
  | { fillTo: number; handCost: 0 | 1 };   // 抽到手牌滿 N 張（先付 handCost 張手牌後還要抽得到）

/** hand／oppHand 都不含「正在使用的這張卡」 */
export interface DeckGateCounts { deck: number; oppDeck: number; hand: number; oppHand: number }

export function deckGateMet(need: DeckGateNeed, c: DeckGateCounts): boolean {
  switch (need) {
    case 'own-deck': return c.deck > 0;
    case 'opp-deck': return c.oppDeck > 0;
    case 'any-deck': return c.deck + c.oppDeck > 0;
    case 'own-hand-or-deck': return c.hand + c.deck > 0;
    case 'opp-hand-or-deck': return c.oppHand + c.oppDeck > 0;
    case 'any-hand-or-deck': return c.hand + c.deck + c.oppHand + c.oppDeck > 0;
    default: return c.deck > 0 && c.hand - need.handCost < need.fillTo;
  }
}

const deckGateRows = (rows: ReadonlyArray<readonly [DeckGateNeed, readonly string[]]>): ReadonlyMap<string, DeckGateNeed> =>
  new Map(rows.flatMap(([need, names]) => names.map((n) => [n, need] as const)));

/** 特性（鍵＝特性名）。按鈕、手牌特性、放置／進化／上場／回備戰的詢問都問這一份。 */
export const ABILITY_DECK_GATE = deckGateRows([
  ['own-deck', [
    // 抽牌
    '逃跑抽出', '深海抽出', '天空抽出', '快走', '交易', '月光循環', '使者衝刺', '招財進寶', '再構築', '精神抽出', '扭轉乾坤',
    // 查看牌庫／從牌庫選擇
    '夜間工作', '波導探求者', '偵查指令', '集客', '搜尋點心', '震顫翅', '蒐證', '王者呼聲', '金屬信號', '進化指引', '風扇呼喚',
    '收集香氣', '百花齊放', '毛象搬運', '四季變換', '旅途牽絆', '拍檔呼喚', '衝衝鼓', '殺手鐧捕捉', '搜尋寶石', '狂挖', '全能變身',
    // 從牌庫附能／附道具／進化／放置
    '惡棍衝天', '頸傘發電', 'X啟動', '鱗片律動', '金屬製造者', '日出', '團結之陣', '能量舞步', '霸者咆哮', '龐克練肌', '振翅高飛',
    '臨場背負', '緊急進化', '脫殼', '增長繭',
    '重步跳躍',   // 「將自己的牌庫下方1張卡丟棄。然後…」前半做不到 ⇒ 後半也不做（Q&A 不可以）
  ]],
  ['opp-deck', ['突然削退', '沙之羽擊']],
  ['any-deck', ['勸誘羽', '勸誘亮光']],
  ['opp-hand-or-deck', ['曲扭未來']],
  [{ fillTo: 7, handCost: 1 }, ['閃焰魔法']],
  [{ fillTo: 6, handCost: 0 }, ['閃光抽出']],
  [{ fillTo: 8, handCost: 0 }, ['怨影使者']],
]);

/** 先丟光手牌、再從牌庫拿的卡。牌庫 0 張時可以用但只會丟手牌 ⇒ AI 不打（ai.ts）。 */
export const DISCARD_HAND_EFFECT: readonly string[] = ['丹瑜', '青木的手法'];

/** 物品／支援者（鍵＝卡名）。手牌黃框、PLAY_TRAINER、AI、借用支援者效果的招式都經過 canPlayTrainer ⇒ 問這一份。 */
export const TRAINER_DECK_GATE = deckGateRows([
  ['own-deck', [
    // 物品
    '開洞之鏟', '勝利之證', '超級信號', '寶可平板', '戰鬥鑼', '好友寶芬', '太晶珠', '赫普的包包', '捕蟲組合', '火箭隊的接收器', '冒險提燈',
    '能量硬幣', '能量輸送', '能量輸送PRO', '覺醒戰鼓', '推理組合', '高級香氛', '貴重手推車', '寶可裝置3.0', '精靈球', '火箭隊的超級球',
    '洛拍棒', '招式學習器機', '訂購盒', '甜蜜球', '秘密箱', '黑暗球', '珍寶配件', '完全體攪拌器', '大師球', '幫忙鈴', '高級球',
    // 支援者
    '小光', '鬥子', '蓋伊', '越橘的一步棋', '吹火人', '卡娜莉', '阿響的冒險', '火箭隊的雅典娜', '火箭隊的拉姆達', '火箭隊的蘭斯', '琵魯',
    '小霞的朝氣', '主持人的帶動', '基利', '赤松', '暗碼迷的解讀', '女服務生', '杜若', '探險家的嚮導', '小剛的發掘',
    '黑連', '野餐女孩', '毅萬與馥好', '阿克羅瑪的執著', '席藍', '納莉', '帕底亞的夥伴', '玳蘿', '阿杏的秘招', '賽吉',
    '小楓與小南的修行', '松葉的信心', '捷朵', '八朔', '仙后',
  ]],
  ['opp-deck', ['配樂之笛']],
  ['own-hand-or-deck', ['莉莉艾的決意', '紫竽', '朵拉塞娜',
    // 「將自己的手牌全部丟棄，從牌庫…」：丟手牌是效果 ⇒ 牌庫 0 張也會讓現狀有變動、可以用（站長 2026-12-28 改判；同句型 Q&A 沐淨「可以」）
    ...DISCARD_HAND_EFFECT]],
  ['any-hand-or-deck', ['裁判', '滑稽演員', '悟松', '不公印章', '火箭隊的阿波羅']],
  [{ fillTo: 6, handCost: 1 }, ['艾莉絲的鬥志']],
]);

/** 競技場「可使用1次」的效果（鍵＝卡名）；放置競技場本身不受影響。夜間學院是把手牌放上牌庫 ⇒ 不在表上（Q&A 可以）。 */
export const STADIUM_DECK_GATE = deckGateRows([
  ['own-deck', ['密阿雷市', '尖釘鎮道館', '壯偉碩木', '化石採掘場', '稜鏡塔', '火箭隊的工廠', '神秘花園']],
]);

function deckGateOf(
  table: ReadonlyMap<string, DeckGateNeed>, name: string | undefined, state: GameState, idx: 0 | 1, usedFromHand: 0 | 1,
): boolean {
  const need = name === undefined ? undefined : table.get(name);
  if (!need) return true;
  const me = state.players[idx], opp = state.players[(1 - idx) as 0 | 1];
  return deckGateMet(need, {
    deck: me.deck.length, oppDeck: opp.deck.length, hand: me.hand.length - usedFromHand, oppHand: opp.hand.length,
  });
}
export const abilityDeckUsable = (state: GameState, idx: 0 | 1, abilityName: string): boolean =>
  deckGateOf(ABILITY_DECK_GATE, abilityName, state, idx, 0);
export const trainerDeckUsable = (state: GameState, idx: 0 | 1, cardName: string): boolean =>
  deckGateOf(TRAINER_DECK_GATE, cardName, state, idx, 1);
export const stadiumDeckUsable = (state: GameState, idx: 0 | 1, stadiumName: string | undefined): boolean =>
  deckGateOf(STADIUM_DECK_GATE, stadiumName, state, idx, 0);
// <<< v6771-deck-gate
