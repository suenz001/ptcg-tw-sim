// v6.683 的精確歷史還原（卡包重抓收尾：data-url.ts、pool.ts），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 788a5714（v6.682）。
// 鏈：本版是目前最新一節；revert-v6682 的 revertV6682IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { revertV6684IfPresent } from './revert-v6684-energy-discard.mjs';

export const V6683_PAIRS = {
 "src/lib/cards/data-url.ts": [
  [
   "  }\n  // ⭐v6.683（v6.682 未修 P3）：重抓時剛好離線、SW 退回舊資料 ⇒ 也算沒上到網路，60 秒後就可以再試（不鎖滿 10 分鐘）\n  if (!gotReply) _lastBust.set(url, Date.now() - CARD_DATA_BUST_MIN_INTERVAL_MS + CARD_DATA_BUST_RETRY_AFTER_NET_FAIL_MS);\n  return _rebuild(buf, res, why === 'net' ? { 'X-PTCG-Stale': '1' } : { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': why });\n}\n",
   "  }\n  return _rebuild(buf, res, why === 'bad' ? { 'X-PTCG-Stale': '1', 'X-PTCG-Verify': 'bad' } : { 'X-PTCG-Stale': '1' });\n}\n"
  ],
  [
   "      if ((await cardDataSha1Hex10(buf2)) === want) return _rebuild(buf2, res2);\n      if (!offline) why = 'bad';   // 原點回來的內容還是不符\n    }\n",
   "      if ((await cardDataSha1Hex10(buf2)) === want) return _rebuild(buf2, res2);\n      if (res2.headers?.get?.('X-PTCG-Stale') !== '1') why = 'bad';   // 原點回來的內容還是不符\n    }\n"
  ],
  [
   "    const res2 = await fetchFn(`${url}&${CARD_DATA_BUST_PARAM}=${Date.now()}`, { ...(init ?? {}), cache: 'no-store' });\n    const offline = res2.headers?.get?.('X-PTCG-Stale') === '1';   // SW 離線時退回的舊資料 ⇒ 等於沒上到網路\n    gotReply = !offline;\n    if (!res2.ok) why = 'VH' + res2.status;   // ⭐v6.683 原點回錯誤碼 ⇒ 診斷碼記 VH＋狀態碼（V＝第一份內容不符、H＝重抓回錯誤碼；v6.682 未修 P3）\n    else if (typeof res2.arrayBuffer === 'function') {\n      const buf2 = await res2.arrayBuffer();\n",
   "    const res2 = await fetchFn(`${url}&${CARD_DATA_BUST_PARAM}=${Date.now()}`, { ...(init ?? {}), cache: 'no-store' });\n    if (res2.ok && typeof res2.arrayBuffer === 'function') {\n      const buf2 = await res2.arrayBuffer();\n"
  ],
  [
   "  let why = 'net';   // 重抓本身失敗（網路）⇒ 只標舊資料，診斷碼不寫成「內容不符」（審查 P3-3）\n  let gotReply = false;   // ⭐v6.683 重抓有沒有真的從網路拿到回應（SW 離線退回的舊資料不算）\n  try {\n",
   "  let why = 'net';   // 重抓本身失敗（網路）⇒ 只標舊資料，診斷碼不寫成「內容不符」（審查 P3-3）\n  try {\n"
  ],
  [
   " *   - 重抓還是不符（或 10 分鐘內已重抓過）⇒ 回第一份內容，標頭加 X-PTCG-Stale: 1、X-PTCG-Verify: bad（呼叫端當舊資料：照用、不快取、稍後重抓）；\n *     重抓本身網路失敗（含離線時 SW 退回舊資料）⇒ 只標 X-PTCG-Stale、60 秒後可再試； 原點回錯誤碼 ⇒ X-PTCG-Verify: VH＋狀態碼\n */\n",
   " *   - 重抓還是不符（或 10 分鐘內已重抓過）⇒ 回第一份內容，標頭加 X-PTCG-Stale: 1、X-PTCG-Verify: bad（呼叫端當舊資料：照用、不快取、稍後重抓）；\n *     重抓本身網路失敗 ⇒ 只標 X-PTCG-Stale\n */\n"
  ]
 ],
 "src/lib/cards/pool.ts": [
  [
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  // ⭐v6.682 V＝內容與雜湊不符；⭐v6.683 重抓時原點回錯誤碼 ⇒ VH＋狀態碼\n  if (stale) { const vf = res.headers?.get?.('X-PTCG-Verify') ?? ''; _noteFail(key, vf === 'bad' ? 'V' : /^VH\\d+$/.test(vf) ? vf : 'S'); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n",
   "  const stale = res.headers?.get?.('X-PTCG-Stale') === '1';\n  if (stale) { _noteFail(key, res.headers?.get?.('X-PTCG-Verify') === 'bad' ? 'V' : 'S'); _stale.set(key, data); return { data, fresh: false }; }\n  _fail.delete(key); _stale.delete(key);\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6683_MARKERS = {"src/lib/cards/data-url.ts": [0, 1, 2], "src/lib/cards/pool.ts": [0]};

export function revertV6683IfPresent(path, source) {
  let text = revertV6684IfPresent(path, source);
  const pairs = V6683_PAIRS[path];
  if (!pairs || V6683_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6683 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
