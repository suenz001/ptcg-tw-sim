/**
 * ⭐v6.752（Sol 6.2 複審 v6.751 P2-3）配對輪詢的「單一席位」：同一個流程同一時間最多一個輪詢請求在路上。
 *
 * 以前分頁每次回到前景就直接多發一個輪詢，不管上一個回來了沒有（連切 8 次 ⇒ 8 個同時在路上，各自回來又各自排下一次）。
 * 現在：
 *   ・同一個流程已經有一個在路上 ⇒ 不再發（那一個回來時照常排下一次）。
 *   ・回到前景（wake）而那一個已經等了超過 3 秒（手機背景把連線凍住）⇒ 中止它、改發新的 ⇒ 仍然立刻更新，而且還是只有一個。
 *   ・換了流程（重新開始配對）⇒ 舊的中止、回應作廢，不影響新的。
 * run 回 null ＝ 這一次不算數（沒發、或已經被取代）：呼叫端什麼都不用做，也不可以排下一次。
 */
export const POLL_STALE_MS = 3000;

export function createPollSlot(now: () => number = () => Date.now()) {
  let cur: { key: unknown; at: number; ctl: AbortController | null } | null = null;
  return {
    async run<T>(key: unknown, send: (signal?: AbortSignal) => Promise<T>, wake = false): Promise<T | null> {
      if (cur && cur.key === key && !(wake && now() - cur.at > POLL_STALE_MS)) return null;
      cur?.ctl?.abort();
      const me = (cur = { key, at: now(), ctl: typeof AbortController !== 'undefined' ? new AbortController() : null });
      try {
        const r = await send(me.ctl?.signal);
        return cur === me ? r : null;
      } finally { if (cur === me) cur = null; }
    },
    /** 流程結束 ⇒ 中止在路上的那一個。 */
    drop() { cur?.ctl?.abort(); cur = null; },
  };
}
