// v6701 歷史守衛的精確還原，逐區塊回到 v6700（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6702IfPresent } from './revert-v6702-multitype-field.mjs';   // ⭐v6.702（Rule 40）：鏈頭先還原 v6.702（多重屬性場上屬性收斂）

export const V6701_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.701';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.700';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);\n    // >>> v198-ranked-delivery-guards\n    /** 座位順序是終局判定的一部分。重新連線可換 uid，但不會換座位上的帳號。 */\n    const _rkSameSeats = (a, b) => Array.isArray(a) && a[0] === b[0] && a[1] === b[1];\n    // <<< v198-ranked-delivery-guards\n    /**\n",
   "    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);\n    /**\n"
  ],
  [
   "      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };\n      const seatEmails = [s0, s1];\n      if (Array.isArray(pairing.seatEmails) && !_rkSameSeats(pairing.seatEmails, seatEmails)) return { error: '房間座位與配對不符', code: 'seat-changed' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n",
   "      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };\n      if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return { error: '房間座位與配對不符', code: 'seat-changed' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n"
  ],
  [
   "      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason,\n        ...(blockReason === 'unbound' ? { seatEmails } : {}) };   // v1.98：晚到的開局證據只能補認同一組座位。\n    }\n",
   "      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n    }\n"
  ],
  [
   "      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {\n        // v1.98：終局已核對過座位才可補認；舊版沒有記座位的結算依據維持不計分。\n        const blockReason = !Array.isArray(vm.seatEmails) ? 'unbound'\n          : !_rkSameSeats(vm.seatEmails, ev.seatEmails) ? 'seat-changed' : _rkBoundBlockReason(vm);\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n",
   "      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n"
  ],
  [
   "        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': blockReason } });\n        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n",
   "        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': _rkBoundBlockReason(vm) } });\n        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n"
  ],
  [
   "    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;\n    // v1.98：已開始驗證的原房可在既有寬限內重送，即使前次請求暫時失敗，退回了 create。\n    //   （審查 P3）房間確定不對（找不到、資料不完整）的 409 會清掉 confirmCode ⇒ 回到首次建房的 25 秒，房客不必多等寬限。\n    const _rqCreateBy = (m) => m.confirmCode ? _rqConfirmBy(m) : m.deadline;\n    /** 寫入可能已完成。停用或移出測試名單時只取消尚未交付的配對，由呼叫端收尾該筆資料。 */\n    function _rqCheckDelivery(m, cfg, now) {\n      if (m.phase !== 'verifying') return;\n      if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return; }\n      if (!_rkVisibleFor(cfg, m.a.email) || !_rkVisibleFor(cfg, m.b.email)) {\n        _rqCancel(m, now);\n        for (const player of [m.a, m.b]) _rqDropUser(player.uid, '積分賽目前沒有開放', now);\n      }\n    }\n    /** ⭐v1.97 已交付的成功回放期限（主名單與備援快取共用同一個）：交付後 RQ_ROOM_DONE_KEEP_MS。 */\n",
   "    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;\n    /** ⭐v1.97 已交付的成功回放期限（主名單與備援快取共用同一個）：交付後 RQ_ROOM_DONE_KEEP_MS。 */\n"
  ],
  [
   "          _rqCancel(m, now);\n        } else if (m.phase === 'create' && now > _rqCreateBy(m)) {\n          _rqCreateTimeout(m, now);\n",
   "          _rqCancel(m, now);\n        } else if (m.phase === 'create' && now > m.deadline) {\n          _rqCreateTimeout(m, now);\n"
  ],
  [
   "        }\n        if (now > _rqCreateBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n        // （審查 P3-1）過了首次建房期限又換了房號（重新整理、換裝置）⇒ 原本的建房流程已不在，直接判建房逾時（房客回佇列，不再空等到 55 秒）\n        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n",
   "        }\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n"
  ],
  [
   "        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n        m.confirmCode = code;\n        m.phase = 'verifying';\n",
   "        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n        m.phase = 'verifying';\n"
  ],
  [
   "        // 同 v185：確認房間是房主自己剛開的（座位 0 是他的 email、還在等待中）\n        let _room;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); }\n        catch (e) { /* v1.98：undefined 為讀取失敗，null 才確認查無房間。 */ }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n",
   "        // 同 v185：確認房間是房主自己剛開的（座位 0 是他的 email、還在等待中）\n        let _room = null;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n"
  ],
  [
   "        }\n        if (_room === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中，請稍候', code: 'ranked-pending' }); }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n",
   "        }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n"
  ],
  [
   "        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n",
   "        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }\n        // 正式配對寫入 DB（結果回報只認這一筆）；同 IP 只記一個布林，IP 本身不存\n"
  ],
  [
   "        // ⭐v1.97 寫入期間跨過絕對期限 ⇒ 建房逾時（與掃除同一個判準），不交付\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, Date.now());\n        if (m.phase !== 'verifying') {\n",
   "        // ⭐v1.97 寫入期間跨過絕對期限 ⇒ 建房逾時（與掃除同一個判準），不交付\n        if (m.phase === 'verifying' && Date.now() > _rqConfirmBy(m)) _rqCreateTimeout(m, Date.now());\n        if (m.phase !== 'verifying') {\n"
  ],
  [
   "        }\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n        if (m.phase !== 'verifying') {\n",
   "        }\n        if (m.phase === 'verifying' && now > _rqConfirmBy(m)) _rqCreateTimeout(m, now);\n        if (m.phase !== 'verifying') {\n"
  ]
 ],
 "src/lib/ranked/ranked-api.ts": [
  [
   "  'admin-reverted': '管理員已撤銷這場結果',   // ⭐v6.695\n  'seat-changed': '座位與開局時不同',   // ⭐v6.701\n};\n",
   "  'admin-reverted': '管理員已撤銷這場結果',   // ⭐v6.695\n};\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.701';\n",
   " */\nexport const VERSION = '6.700';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.701\n",
   "6.700\n"
  ]
 ]
};

export function revertV6701IfPresent(path, source) {
  let text = revertV6702IfPresent(path, normEol(String(source)));
  const pairs = V6701_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6701 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
