/**
 * ⭐v6.771（站長 2026-12-27 判定第 9、⑩、33 題）物品／支援者「選擇對手的寶可夢（或牠身上的東西）」的登記表。
 * ⚠ 葉子模組（只有 type import）：卡檔在模組載入時就會登記，表放在有相依的檔案會因循環 import 觸發 TDZ（v6.078 教訓）。
 *   判斷本身在 effects/swap-immune.ts 的 trainerTargets。
 */
import type { Card } from '$lib/cards/types';
import type { CardInstance, GameState } from './types';
import type { SupporterEffectSource } from './supporter-effect-source';

export type OppTrainerKind = 'item' | 'supporter';
/** validIids＝卡面上可以選的全部；immuneIids＝其中選了也沒有效果的（不受對手物品／支援者影響） */
export interface OppTargets { validIids: string[]; immuneIids: string[] }
export type TrainerTargetOptionFn = (st: GameState, idx: 0 | 1, pool: Map<string, Card>) => OppTargets;
export type TrainerTargetSpec =
  | { kind: OppTrainerKind; scope: 'bench' | 'field'; want: (pk: CardInstance, pool: Map<string, Card>) => boolean }
  | { kind: OppTrainerKind; options: TrainerTargetOptionFn };
export type { SupporterEffectSource };

export const TRAINER_TARGETS = new Map<string, TrainerTargetSpec>();

/** 「選 1 隻對手寶可夢」的卡：scope＝只看備戰或整個場上；want＝卡面條件（例：身上有能量） */
export function regTrainerTargets(
  name: string, kind: OppTrainerKind, scope: 'bench' | 'field',
  want: (pk: CardInstance, pool: Map<string, Card>) => boolean = () => true,
): void {
  TRAINER_TARGETS.set(name, { kind, scope, want });
}
/** 選的是「場上的某張卡」（高溫燃燒器、道具拆除器…）：iid 換成選項 id，由卡檔自己列 */
export function regTrainerTargetOptions(name: string, kind: OppTrainerKind, options: TrainerTargetOptionFn): void {
  TRAINER_TARGETS.set(name, { kind, options });
}
