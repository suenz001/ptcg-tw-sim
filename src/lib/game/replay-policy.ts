// 後台總開關沿用卡牌政策快取。玩家的公開選擇只在本機保存，準備時隨座位送出。
export const REPLAY_REVEAL_KEY = 'ptcg_replay_reveal_opp_v1';

let _reveal = (() => {
  try { return typeof localStorage !== 'undefined' && localStorage.getItem(REPLAY_REVEAL_KEY) !== '0'; } catch { return false; }
})();

/** 未設定時允許玩家自行決定，明確關閉或格式錯誤則遮蔽。 */
export function setReplayRevealOppPref(v: unknown): void {
  _reveal = v === undefined || v === true;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(REPLAY_REVEAL_KEY, _reveal ? '1' : '0'); } catch { /* */ }
}

// ⭐v6.767 積分賽另外一個開關（站長 2026-12-26）：同一份設定文件的 `replayRevealOppRanked`；沒設過 ⇒ 跟一般對戰的開關一樣。
export const REPLAY_REVEAL_RANKED_KEY = 'ptcg_replay_reveal_opp_ranked_v1';
let _ranked: boolean | null = (() => {
  try { const v = typeof localStorage !== 'undefined' ? localStorage.getItem(REPLAY_REVEAL_RANKED_KEY) : null; return v === '1' ? true : v === '0' ? false : null; } catch { return null; }
})();
export function setReplayRevealRankedPref(v: unknown): void {
  _ranked = v === undefined ? null : v === true;
  try { if (typeof localStorage !== 'undefined') { if (_ranked === null) localStorage.removeItem(REPLAY_REVEAL_RANKED_KEY); else localStorage.setItem(REPLAY_REVEAL_RANKED_KEY, _ranked ? '1' : '0'); } } catch { /* */ }
}

/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。ranked：這一場是積分賽。 */
export function replayRevealsOpponent(ranked = false): boolean { return ranked && _ranked !== null ? _ranked : _reveal; }

const SHARE_PREFIX = 'ptcg_replay_share_v1:';

/** 每個帳號在這台裝置上的選擇。讀不到設定時保守遮蔽。 */
export function readReplayShare(uid: string | undefined): boolean {
  if (!uid) return false;
  try {
    const value = localStorage.getItem(SHARE_PREFIX + uid);
    return value === null || value === '1';
  } catch { return false; }
}

export function writeReplayShare(uid: string, allow: boolean): boolean {
  if (!uid) return false;
  try {
    localStorage.setItem(SHARE_PREFIX + uid, allow ? '1' : '0');
    return true;
  } catch { return false; }
}

/** 雙方在準備時都同意才互相公開，缺欄位或格式錯誤一律遮蔽。 */
export function agreedReplayShare(seats: readonly { replayShare?: boolean }[] | undefined): boolean {
  return seats?.[0]?.replayShare === true && seats?.[1]?.replayShare === true;
}

export function maySeeOpponentReplay(ranked: boolean, agreed: unknown): boolean {
  return agreed === true && replayRevealsOpponent(ranked);
}
