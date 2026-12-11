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
