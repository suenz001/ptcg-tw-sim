/**
 * ⭐v6.527「特性：選擇 1 隻對手的備戰寶可夢，與戰鬥寶可夢互換」的中央判準（唯一一份）。
 *
 * 官方 Q&A（深淵之瞳，大力捕捉器）：可以選擇不受特性效果影響（化隱／光之翼）的備戰寶可夢，但不會互換。
 * 站長 2026-10-11 裁定：挑戰角擊／媚惑引誘「改成跟大力捕捉器一樣」；垃圾洩氣也不影響化隱／光之翼的攻擊方
 *   （「化隱 光之翼不會受到對手特性影響」）。
 * 同一原理、卡面同型的母親的誘引（與大力捕捉器逐字相同、只多擲幣）與繁星花紋（多一個剩餘 HP 條件）一起收斂。
 *
 * 用法：
 *   ① 發動端：oppBenchSwapTargets ⇒ { validIids（全部合乎卡面條件的備戰）, immuneIids（其中不受特性效果影響的） }
 *      ⇒ 放進 pending 的 params（UI 會標「🛡 不受影響」、AI 有其他目標時不選它們）。
 *   ② resolver：immuneSwapPick ⇒ 選到不受影響的那隻 ⇒ 回傳「據實 log、不互換」後的盤面；否則回 null 照常互換。
 * ⚠ 互換位置不是放置傷害指示物 ⇒ counterPlacement:false（對戰圓形競技場不擋，v6.028）。
 */
import type { GameState, CardInstance } from '../types';
import type { Card } from '$lib/cards/types';
import { canApplyEffectToTarget } from '../defense';
import { addLog } from './_shared';
import { isImmuneToOppTrainer } from './cards/v3060_deferred_wave_b';
import { isImmuneToOppSupporter } from './cards/v3080_deferred_wave_c';
import { TRAINER_TARGETS, type OppTargets, type OppTrainerKind, type SupporterEffectSource } from '../trainer-target-registry';

/** 這隻對手備戰寶可夢不受 actorIdx 一側的特性效果影響嗎？ */
export function benchImmuneToOppAbility(st: GameState, actorIdx: number, b: CardInstance, pool: Map<string, Card>): boolean {
  return canApplyEffectToTarget(st, actorIdx as 0 | 1, b, pool.get(b.cardId), 'ability-effect', pool, { isBench: true, counterPlacement: false }).blocked;
}

/**
 * 發動端：對手備戰中「合乎卡面條件」的全部可選（extra 為卡面額外條件，例如剩餘 HP ≤ 90），以及其中不受影響的。
 */
export function oppBenchSwapTargets(
  st: GameState, actorIdx: number, pool: Map<string, Card>, extra?: (b: CardInstance) => boolean,
): { validIids: string[]; immuneIids: string[] } {
  const opp = st.players[1 - actorIdx];
  const cands = opp.bench.filter(b => (extra ? extra(b) : true));
  return {
    validIids: cands.map(b => b.iid),
    immuneIids: cands.filter(b => benchImmuneToOppAbility(st, actorIdx, b, pool)).map(b => b.iid),
  };
}

/**
 * resolver：選到 params.immuneIids 裡的那隻 ⇒ 不互換（據實 log）；否則回 null（呼叫端照常互換）。
 *   沒帶 immuneIids 的呼叫端 ⇒ 一律回 null，行為不變。
 */
export function immuneSwapPick(
  st: GameState, actorIdx: number, iids: readonly string[], params: unknown, pool: Map<string, Card>, label?: string,
): GameState | null {
  return immuneTargetPick(st, actorIdx, iids, params, pool, label ?? '', '不會互換');
}

// >>> v6771-trainer-targets
/**
 * ⭐v6.771（站長 2026-12-27 判定第 9、⑩、33 題）物品／支援者「選擇對手的寶可夢（或牠身上的東西）」的**唯一一份**目標判準。
 *   ・不受對手物品／支援者效果影響的寶可夢（緊張感／融合為雪；支援者另有鰭之守護／廣域堡壘）**可以選**，選了沒有效果；
 *     對手只剩這種目標時卡片照樣可以使用（手冊 E-29、Q&A 葉隱披風 × 老大的指令「可以」、化隱 × 大力捕捉器「可以選、不能互換」）。
 *   ・完全沒有目標 ⇒ 不能使用（Q&A 頂尖捕捉器：對手沒有備戰寶可夢「不可以」）。
 *   用法：卡檔 regTrainerTargets(卡名, 規格)（trainer-target-registry.ts）；regG 問 `.validIids.length > 0`、reg 把 trainerTargetParams 放進 pending（畫面標「🛡 不受影響」、
 *   AI 有其他目標時不選）、resolver 先問 immuneTargetPick；AI 要不要打出問 trainerTargetsWasted。
 *   新卡只要登記規格，黃框／候選／標示／AI 全部自動一致。
 */

/** 對手這隻寶可夢不受「從手牌使出的物品／支援者卡」效果影響嗎？ */
export function immuneToOppTrainerKind(
  st: GameState, actorIdx: 0 | 1, pk: CardInstance, pool: Map<string, Card>, kind: OppTrainerKind, src?: SupporterEffectSource,
): boolean {
  const dIdx = (1 - actorIdx) as 0 | 1;
  return kind === 'item' ? isImmuneToOppTrainer(st, dIdx, pk, pool) : isImmuneToOppSupporter(st, dIdx, pk, pool, src);
}
export function trainerTargets(
  name: string, st: GameState, idx: 0 | 1, pool: Map<string, Card>, src?: SupporterEffectSource,
): OppTargets {
  const spec = TRAINER_TARGETS.get(name);
  if (!spec) return { validIids: [], immuneIids: [] };
  if ('options' in spec) return spec.options(st, idx, pool);
  const opp = st.players[(1 - idx) as 0 | 1];
  const all = (spec.scope === 'field' && opp.active ? [opp.active, ...opp.bench] : opp.bench).filter(pk => spec.want(pk, pool));
  return {
    validIids: all.map(pk => pk.iid),
    immuneIids: all.filter(pk => immuneToOppTrainerKind(st, idx, pk, pool, spec.kind, src)).map(pk => pk.iid),
  };
}
/** pending.params 要帶的欄位 */
export function trainerTargetParams(name: string, t: OppTargets): { validIids: string[]; immuneIids: string[]; immuneBy: string } {
  return { ...t, immuneBy: TRAINER_TARGETS.get(name)?.kind === 'supporter' ? '支援者卡' : '物品卡' };
}
/** AI：有登記目標、但沒有任何一個真的會受影響 ⇒ 打了等於白打。沒登記的卡一律 false。 */
export function trainerTargetsWasted(name: string, st: GameState, idx: 0 | 1, pool: Map<string, Card>): boolean {
  if (!TRAINER_TARGETS.has(name)) return false;
  const t = trainerTargets(name, st, idx, pool);
  return t.validIids.every(i => t.immuneIids.includes(i));
}
/** resolver：選到 params.immuneIids 裡的寶可夢 ⇒ 據實 log、什麼都不做；否則回 null（呼叫端照常處理）。 */
export function immuneTargetPick(
  st: GameState, actorIdx: number, iids: readonly string[], params: unknown, pool: Map<string, Card>, label: string, tail: string,
): GameState | null {
  const { immuneIids: immune, immuneBy } = (params ?? {}) as { immuneIids?: unknown; immuneBy?: string };
  const pick = iids[0];
  if (!Array.isArray(immune) || pick == null || !immune.includes(pick)) return null;
  const opp = st.players[1 - actorIdx];
  const b = opp.active?.iid === pick ? opp.active : opp.bench.find(x => x.iid === pick);
  const name = b ? (pool.get(b.cardId)?.name ?? '該寶可夢') : '該寶可夢';
  return addLog(st, `${label ? label + '：' : ''}${name} 不受對手${immuneBy ?? '特性'}的效果影響，${tail}`, actorIdx as 0 | 1);
}
// <<< v6771-trainer-targets
