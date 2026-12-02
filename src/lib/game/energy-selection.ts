/** 固定數量的能量選擇。每張卡要整張移動，單位數由呼叫端依盤面計算。 */
export type EnergySelectionRule = 'necessary' | 'fixed';

export function energySelectionValid(units: readonly number[], need: number, rule: EnergySelectionRule): boolean {
  if (!Number.isInteger(need) || need < 0) return false;
  if (need === 0) return units.length === 0;
  if (units.length === 0 || units.length > need || units.some(n => !Number.isInteger(n) || n < 1)) return false;
  const total = units.reduce((sum, n) => sum + n, 0);
  return total >= need && (rule === 'fixed' || units.every(n => total - n < need));
}

/** 自動選擇使用最少張數。同單位數時保留從最後附加的卡開始的順序。 */
export function pickFewestEnergyCards<T>(cards: readonly T[], need: number, unitOf: (card: T) => number): T[] {
  if (need <= 0) return [];
  const candidates = cards.map((card, index) => ({ card, index, units: unitOf(card) }));
  candidates.sort((a, b) => b.units - a.units || b.index - a.index);
  const picked: T[] = [];
  let total = 0;
  for (const candidate of candidates) {
    if (candidate.units < 1) continue;
    picked.push(candidate.card);
    total += candidate.units;
    if (total >= need) break;
  }
  return picked;
}
