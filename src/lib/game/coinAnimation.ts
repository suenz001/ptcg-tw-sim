export type CoinFlipAnimationEvent = { result: 'heads' | 'tails'; label: string };

/**
 * Parse battle-log messages into coin-flip animation events.
 *
 * Important: summary lines such as
 *   「機關槍合擊：3 次正面 → 基礎 200 + 3×50 = 350 傷害」
 * are NOT coin flips and must not enqueue an extra heads animation after the
 * final tails flip. Only explicit flip logs with 「— 正面」/「— 反面」 format
 * (the em-dash, NOT the arrow →) should animate.
 */
export function parseCoinFlipAnimationEvents(msg: string): CoinFlipAnimationEvent[] {
  // 匹配「— 正面」或「— 反面（停止）」等明確的單次擲幣結果。
  // 關鍵：summary 行用 "→"（箭頭），不用 "—"（破折號），所以此 regex 不會誤觸。
  const single = msg.match(/—\s*(正面|反面)/u);
  if (single) {
    return [{ result: single[1] === '正面' ? 'heads' : 'tails', label: `擲硬幣：${single[1]}` }];
  }

  return [];
}

// >>> v6784-coin-pace
// ⭐v6.784（站長 2027-01-01：連擲到正面的招式，結算早就好了動畫還沒播完）：一批擲幣的播放節奏，唯一一份。
//   只擲 1 枚 0.9 秒；連擲時第一枚 0.9 秒、最後一枚 0.6 秒，中間平均分、越多枚越快，整批最多 3 秒。
export const COIN_FIRST_MS = 900, COIN_LAST_MS = 600, COIN_MID_MS = 450, COIN_BATCH_MAX_MS = 3000;
export function coinFlipDurations(n: number): number[] {
  if (!(n >= 1)) return [];
  if (n === 1) return [COIN_FIRST_MS];
  const mid = n === 2 ? 0 : Math.min(COIN_MID_MS, Math.floor((COIN_BATCH_MAX_MS - COIN_FIRST_MS - COIN_LAST_MS) / (n - 2)));
  return [COIN_FIRST_MS, ...Array<number>(n - 2).fill(mid), COIN_LAST_MS];
}
/** 這一枚是誰的擲幣：紀錄「機關槍合擊：第 3 次擲硬幣 — 正面」取冒號前的名稱。 */
export function coinFlipSource(msg: string): string { const i = msg.indexOf('：'); return i > 0 ? msg.slice(0, i).trim() : ''; }
/** 一批擲幣排成播放清單：每一枚播多久、播到這一枚時累計幾正幾反。時間照整批算；累計只算同一個來源（混亂判定跟招式的擲幣不可以加在一起），來源只有一枚就不顯示累計。 */
export function coinFlipBatch<T extends { result: 'heads' | 'tails'; source: string }>(flips: readonly T[]): Array<T & { ms: number; tally: string; first: boolean }> {
  const ms = coinFlipDurations(flips.length); let h = 0, n = 0;
  return flips.map((f, i) => {
    if (i === 0 || flips[i - 1].source !== f.source) { h = 0; n = 0; }
    const first = n === 0;
    n++; if (f.result === 'heads') h++;
    const many = n > 1 || flips[i + 1]?.source === f.source;
    return { ...f, ms: ms[i], first, tally: many ? `正面 ×${h}　反面 ×${n - h}` : '' };
  });
}
// <<< v6784-coin-pace

// >>> v6716-coin-log-hold
// ⭐v6.716 擲硬幣的結果不先出現在對戰紀錄（站長回報：引擎在動畫前就擲完，「— 正面」那一行比動畫先出現）。
//   哪一行要先藏起來，用「時間戳＋訊息＋同時間同訊息的第幾行」認（同一動作裡連擲多次時，時間戳與訊息可能完全相同）；
//   不用索引：伺服器的 log 會截尾，索引會位移。

/** 某一枚擲幣對應的那一行對戰紀錄。 */
export type CoinLogHoldKey = { ts: number; msg: string; nth: number };
type LogLike = { timestamp?: number; message?: string };

/** 由 log 陣列中的那一行（同一個物件）算出它的 hold key；找不到 ⇒ null（不延後任何東西）。 */
export function coinLogHoldKeyFor(log: readonly LogLike[], entry: LogLike): CoinLogHoldKey | null {
  const idx = log.indexOf(entry);
  if (idx < 0) return null;
  const ts = entry.timestamp ?? 0, msg = entry.message ?? '';
  let nth = 0;
  for (let i = 0; i < idx; i++) if ((log[i].timestamp ?? 0) === ts && (log[i].message ?? '') === msg) nth++;
  return { ts, msg, nth };
}

/** 對戰紀錄要從第幾行開始先藏起來（那一行與之後全部）；沒有要藏的 ⇒ -1。 */
export function coinLogHoldIndex(log: readonly LogLike[], hold: CoinLogHoldKey | null): number {
  if (!hold) return -1;
  let n = 0;
  for (let i = 0; i < log.length; i++) {
    if ((log[i].timestamp ?? 0) === hold.ts && (log[i].message ?? '') === hold.msg) { if (n === hold.nth) return i; n++; }
  }
  return -1;   // 那一行已經不在（例如 log 被截尾）⇒ 不藏，寧可提早顯示也不可以卡住
}
// <<< v6716-coin-log-hold
