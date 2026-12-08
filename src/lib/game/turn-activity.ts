import type { GameState } from './types';

/** 使用已有的對戰狀態，回合開始自動抽牌不算玩家操作。 */
export function hasTakenTurnAction(game: GameState): boolean {
  const seat = game.activePlayerIndex;
  const player = game.players[seat];
  // 面板可能也記錄只有拒絕訊息的招式、撤退與特性。只有確定離開手牌的牌可直接採信。
  if (player.currentTurnActions?.some(({ type }) => type === 'play_hand')
    || player.energyAttachedThisTurn || player.supporterPlayedThisTurn || player.retreatedThisTurn
    || player.abilityNamesUsedThisTurn?.length || player.handAbilityUsedIidsThisTurn?.length
    || player.active?.attackUsedThisTurn || game.festivalDancePendingSecondAttack?.idx === seat
    || game.stadiumUsedThisTurn?.[seat] || game.stadiumPlayedThisTurn?.[seat]) return true;

  // 只辨識本回合所屬席位成功使用場上特性、操作化石或補位的既有訊息。
  // 雙方的回合編號可能相同，遇到引擎的換手訊息就停止。
  for (let i = game.log.length - 1; i >= 0; i--) {
    const entry = game.log[i];
    if (entry.turn !== game.turn || (entry.playerIndex === null && entry.message.startsWith('回合結束，換 '))) break;
    if (entry.playerIndex !== seat) continue;
    const action = entry.message.slice(player.name.length);
    if (entry.message.startsWith(player.name)
      && (/^ 使用了 .+ 的特性「.+」！$/.test(action)
        || /^ 送出了 .+！$/.test(action)
        || /^ 將 .+ 作為【基礎】寶可夢放到備戰區（HP60／【無】）$/.test(action)
        || /^ 將(?:戰鬥場|備戰區)的 .+ 丟棄到棄牌區（非昏厥）$/.test(action))) return true;
  }
  return false;
}
