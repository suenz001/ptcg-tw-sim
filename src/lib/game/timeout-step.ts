import type { Card } from '$lib/cards/types';
import type { GameState } from './types';
import type { Seat } from './modal-slots';
import { applyAction } from './engine';
import { timeoutAction } from './timeout-action';

/**
 * ⭐v6.745 逾時收尾「走一步」：取一個必要動作（timeoutAction）並套用；無法推進回 null（呼叫端保留盤面讓真人操作）。
 *   原本寫在錦標賽的 player-clock-runtime；積分賽（玩家瀏覽器執行）也要用 ⇒ 抽成同一份（Rule 38）。
 *   不消耗引擎「連續拒絕三次就放行」保護，避免 AI 藉空選擇跳過卡牌效果。
 */
export function timeoutStep(state: GameState, pool: Map<string, Card>, seat: Seat): GameState | null {
  try {
    const action = timeoutAction(state, pool, seat);
    if (!action) return null;
    const source = action.type === 'RESOLVE_SELECTION'
      ? { ...state, _rejectedResolveStreak: 0, _rejectedResolveTok: state.pendingSelection?.token }
      : state;
    const result = applyAction(source, action, pool);
    const rejected = action.type === 'RESOLVE_SELECTION' && (result._rejectedResolveStreak ?? 0) > 0;
    const sameSelection = action.type === 'RESOLVE_SELECTION' && !!result.pendingSelection
      && result.pendingSelection.token === source.pendingSelection?.token
      && result.pendingSelection.effectKey === source.pendingSelection?.effectKey;
    return result !== source && !rejected && !sameSelection ? result : null;
  } catch { return null; }
}
