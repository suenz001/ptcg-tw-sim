/**
 * ⭐v6.677「從牌庫選幾張、依點選順序放回牌庫上方」的順序判準（唯一一份；引擎 resolver 與選擇視窗共用）。
 *
 * 背景（站長 2026-11-30，玩家回報）：暗碼迷的解讀「每次都搞錯順序」。
 *   引擎規則（v2.96 Leon 指示，v6.006 起單步選 2 張）是「先點的放上方第 2 張、後點的放最上面」。
 *   站長裁定：順序不變，只在選擇視窗的卡上標「放回後的位置」：1＝最上面那張、2＝下面那張。
 *
 * 本檔零 import（葉子模組），畫面與引擎都可以安全引用。
 */

/** 'last-is-top'：最後點的那張放最上面（暗碼迷的解讀）。 */
export type DeckTopOrderMode = 'last-is-top';

/** 依點選順序算出放回後「由上而下」的順序。 */
export function deckTopOrderFromPicks<T>(picksInClickOrder: readonly T[], mode: DeckTopOrderMode): T[] {
  if (mode === 'last-is-top') return [...picksInClickOrder].reverse();
  return [...picksInClickOrder];
}

/**
 * 每張已點選的卡放回後在牌庫由上數第幾張（1＝最上面）。給選擇視窗標數字用。
 *   total＝要選幾張（pending 的 maxCount）：第 k 張點的（k 從 0 起）放在第 total−k 位
 *   ⇒ 一點下去數字就固定，不會「先標 1、點第二張又變 2」（審查 P3-3）。選滿時與 deckTopOrderFromPicks 完全一致。
 */
export function deckTopPositions(pickedIidsInClickOrder: readonly string[], mode: DeckTopOrderMode | null | undefined, total: number): Map<string, number> {
  const m = new Map<string, number>();
  if (mode !== 'last-is-top') return m;
  const n = Math.max(total, pickedIidsInClickOrder.length);
  pickedIidsInClickOrder.forEach((iid, k) => m.set(iid, n - k));
  return m;
}
