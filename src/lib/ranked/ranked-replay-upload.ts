/**
 * ⭐v6.762（站長 2026-12-25）積分賽結算後，把這一局的整場紀錄上傳一次，供研究、改進電腦對手（伺服器 v2.31，/api/ranked/replay）。
 *   ・只有伺服器在結算結果裡說「需要」才傳；對戰中不多任何請求。失敗、瀏覽器不支援壓縮、檔案太大 ⇒ 直接放棄，不提示玩家。
 *   ・內容看得到雙方手牌；玩家自己裝置上的回放照舊遮住對手手牌（replay-record.ts 的 finalizeReplay），兩者互不影響。
 */
import { buildReplayData, type ReplayRecorder } from '../game/replay-record';
import { gzipText, isGzipBytes } from '../game/replay-store';
import type { GameState } from '../game/types';

export const RANKED_REPLAY_MAX_BYTES = 512 * 1024;
/** 原文太大（異常長的對局）⇒ 不壓縮、不傳，免得手機卡住。 */
export const RANKED_REPLAY_MAX_CHARS = 24 * 1024 * 1024;
/** 結算畫面出來之後先等一下再整理資料，不跟動畫搶。 */
export const RANKED_REPLAY_DELAY_MS = 3000;
/** 第二位玩家等這麼久再問還缺不缺（對方多半已經傳完）。 */
export const RANKED_REPLAY_SECOND_MS = 20000;

export interface RankedReplayDeps {
  wait: (ms: number) => Promise<void>;
  want: (room: string, game: string) => Promise<boolean>;
  send: (room: string, game: string, partial: boolean, bytes: Uint8Array) => Promise<void>;
}
/** 這台裝置能不能傳：沒有壓縮功能、沒記到這一局 ⇒ ''；中途重新整理過（前半場對手手牌已遮住）⇒ 'part'；整場都有 ⇒ 'full'。 */
export function rankedReplayKind(rec: ReplayRecorder | null, gameId: string, resumed: boolean): '' | 'full' | 'part' {
  if (typeof CompressionStream === 'undefined' || !rec || !gameId || rec.gameId !== gameId || !rec.steps.length) return '';
  return resumed || (rec.steps[0].turn ?? 1) > 1 ? 'part' : 'full';
}
export async function packRankedReplay(rec: ReplayRecorder, final: GameState, o: { appVersion: string; now: number }): Promise<Uint8Array | null> {
  const text = JSON.stringify(buildReplayData(rec, final, { kind: 'online', savedAt: o.now, appVersion: o.appVersion, viewerSeat: null, revealed: true }));
  if (text.length > RANKED_REPLAY_MAX_CHARS) return null;
  const gz = await gzipText(text);
  return isGzipBytes(gz) && gz.length <= RANKED_REPLAY_MAX_BYTES ? gz : null;
}
/** ask：伺服器的回答（1＝現在傳、2＝晚一點再問；其他＝不用）。永遠不丟錯。回 true＝有送出。 */
export async function uploadRankedReplay(d: RankedReplayDeps, ask: number, room: string, game: string, partial: boolean, pack: () => Promise<Uint8Array | null>): Promise<boolean> {
  try {
    if (ask !== 1 && ask !== 2) return false;
    await d.wait(ask === 1 ? RANKED_REPLAY_DELAY_MS : RANKED_REPLAY_SECOND_MS);
    if (ask === 2 && !(await d.want(room, game))) return false;
    const gz = await pack();
    if (!gz) return false;
    await d.send(room, game, partial, gz);
    return true;
  } catch { return false; }
}
