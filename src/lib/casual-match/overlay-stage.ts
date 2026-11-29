/**
 * ⭐v6.675 自動配對「正在進入對戰」遮罩上顯示的進度（唯一一份判準；對戰頁與守衛共用）。
 *
 * 背景（站長 2026-11-29，玩家截圖）：手機配對成功後停在「⚡ 配對成功！正在進入對戰…」，
 *   玩家說無法配對、也按不了離開。遮罩是不透明的、上面又沒有任何狀態 ⇒ 截圖看不出卡在哪一步。
 *   ⇒ 遮罩上顯示「現在在等什麼」＋已等幾秒；等太久提示可以按離開。
 *
 * 只讀玩家端已經有的資料（配對狀態、房間座位、卡牌資料是否載好），不打任何請求。
 */

export type CmOverlayStageInput = {
  /** 伺服器回的配對狀態（found／host／wait-host／hosting／join…），沒有就是 null */
  cmState: string | null;
  /** 是否已經進了房 */
  inRoom: boolean;
  /** 房間狀態（lobby／playing／finished…），還沒進房或沒資料就是 null */
  roomStatus: string | null;
  /** 房間兩個對戰座位（只看 uid／deckEntries／ready） */
  seats: ({ uid?: string | null; deckEntries?: unknown; ready?: boolean } | null | undefined)[] | null;
  /** 自己坐在哪個座位（0／1；不知道 ⇒ -1） */
  mySeat: number;
  /** 對戰要用的卡牌資料載好了沒 */
  poolReady: boolean;
};

/** 現在在等什麼（給玩家看的一句話）。 */
export function cmOverlayStageText(i: CmOverlayStageInput): string {
  if (!i.inRoom) {
    switch (i.cmState) {
      case 'host': return '正在建立對戰房間…';
      case 'wait-host': return '等待對手建立房間…';
      case 'join': return '正在進入對手的房間…';
      case 'hosting': return '正在進入房間…';
      default: return '正在進入對戰…';
    }
  }
  if (i.roomStatus && i.roomStatus !== 'lobby') return '正在載入對戰畫面…';
  const seats = i.seats ?? [];
  const me = i.mySeat === 0 || i.mySeat === 1 ? seats[i.mySeat] : null;
  const opp = i.mySeat === 0 || i.mySeat === 1 ? seats[1 - i.mySeat] : null;
  if (!opp?.uid) return '等待對手進房…';
  if (!me?.deckEntries || !me?.ready) return '正在套用牌組並準備…';
  if (!opp.deckEntries || !opp.ready) return '等待對手準備…';
  if (!i.poolReady) return '正在載入卡牌資料…';
  return '雙方都準備好了，正在開局…';
}

/** 等超過這麼久就提示「可以按離開重新配對」。 */
export const CM_OVERLAY_LEAVE_HINT_MS = 20000;
