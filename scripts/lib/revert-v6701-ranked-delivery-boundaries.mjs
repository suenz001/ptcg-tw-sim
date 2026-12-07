// 由 v6.700 Git blob 產生並確認完整還原，供歷史守衛使用。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';

export const V6701_PAIRS = {
 "oracle-admin/server_admin_patch.js": [
  [
   "    }\n    /** ⭐v1.93 玩家是否因衝突被保留（不能排隊；C 版公開榜單也必須濾掉）。判準只有這一份。 */\n    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);\n    // >>> v198-ranked-delivery-guards\n    /** 座位順序是終局判定的一部分。重新連線可換 uid，但不會換座位上的帳號。 */\n    const _rkSameSeats = (a, b) => Array.isArray(a) && a[0] === b[0] && a[1] === b[1];\n    // <<< v198-ranked-delivery-guards\n    /**\n     * 驗證房間終局並決定勝方（不信任 client 的勝負欄位，只讀房間）。\n     *   ⇒ { winnerIdx(相對 pairing.a/b), winReason, finalTurn, gameId, blockReason } 或 { error }\n",
   "    }\n    /** ⭐v1.93 玩家是否因衝突被保留（不能排隊；C 版公開榜單也必須濾掉）。判準只有這一份。 */\n    const _rkOnHold = (p) => !!(p && Array.isArray(p.holds) && p.holds.length);\n    /**\n     * 驗證房間終局並決定勝方（不信任 client 的勝負欄位，只讀房間）。\n     *   ⇒ { winnerIdx(相對 pairing.a/b), winReason, finalTurn, gameId, blockReason } 或 { error }\n"
  ],
  [
   "      //   座位只比 email（Firebase 驗證過）：對戰中認回座位（/api/my-room/reclaim-seat）會換成新的連線 uid，不能拿 uid 比。\n      //   email 存成陣列，不當 Mongo 欄位名（含「.」）。\n      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };\n      const seatEmails = [s0, s1];\n      if (Array.isArray(pairing.seatEmails) && !_rkSameSeats(pairing.seatEmails, seatEmails)) return { error: '房間座位與配對不符', code: 'seat-changed' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n      const winnerIdx = winnerEmail === pairing.a.email ? 0 : 1;\n      const winReason = typeof st.winReason === 'string' ? st.winReason.slice(0, 200) : '';\n",
   "      //   座位只比 email（Firebase 驗證過）：對戰中認回座位（/api/my-room/reclaim-seat）會換成新的連線 uid，不能拿 uid 比。\n      //   email 存成陣列，不當 Mongo 欄位名（含「.」）。\n      if (pairing.gameId && st.id !== pairing.gameId) return { error: '房間對局與配對不符', code: 'game-changed' };\n      if (Array.isArray(pairing.seatEmails) && (pairing.seatEmails[0] !== s0 || pairing.seatEmails[1] !== s1)) return { error: '房間座位與配對不符', code: 'seat-changed' };\n      const winnerEmail = st.winner === 0 ? s0 : s1;\n      const winnerIdx = winnerEmail === pairing.a.email ? 0 : 1;\n      const winReason = typeof st.winReason === 'string' ? st.winReason.slice(0, 200) : '';\n"
  ],
  [
   "      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分\n      else if (!pairing.gameId) blockReason = 'unbound';\n      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason,\n        ...(blockReason === 'unbound' ? { seatEmails } : {}) };   // v1.98：晚到的開局證據只能補認同一組座位。\n    }\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n",
   "      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分\n      else if (!pairing.gameId) blockReason = 'unbound';\n      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason };\n    }\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n"
  ],
  [
   "      //   只要還沒開始記帳（applying）、而且依據裡的對局就是這一局 ⇒ 補上首局並改寫依據的 blockReason（條件寫入，與記帳互斥）\n      const vm = cur && cur.verdict && cur.verdict.meta;\n      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {\n        // v1.98：終局已核對過座位才可補認；舊版沒有記座位的結算依據維持不計分。\n        const blockReason = !Array.isArray(vm.seatEmails) ? 'unbound'\n          : !_rkSameSeats(vm.seatEmails, ev.seatEmails) ? 'seat-changed' : _rkBoundBlockReason(vm);\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': blockReason } });\n        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n      }\n      if (cur && (cur.gameId || cur.status !== 'playing')) {\n",
   "      //   只要還沒開始記帳（applying）、而且依據裡的對局就是這一局 ⇒ 補上首局並改寫依據的 blockReason（條件寫入，與記帳互斥）\n      const vm = cur && cur.verdict && cur.verdict.meta;\n      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': _rkBoundBlockReason(vm) } });\n        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n      }\n      if (cur && (cur.gameId || cur.status !== 'playing')) {\n"
  ],
  [
   "    }\n    /** ⭐v1.97 建房流程的絕對期限（建房、驗證中的重送、等待後提交共用同一個）：配對進入建房時的期限＋驗證寬限。 */\n    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;\n    // v1.98：已開始驗證的原房可在既有寬限內重送，即使前次請求暫時失敗，退回了 create。\n    const _rqCreateBy = (m) => m.confirmCode ? _rqConfirmBy(m) : m.deadline;\n    /** 寫入可能已完成。停用或移出測試名單時只取消尚未交付的配對，由呼叫端收尾該筆資料。 */\n    function _rqCheckDelivery(m, cfg, now) {\n      if (m.phase !== 'verifying') return;\n      if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return; }\n      if (!_rkVisibleFor(cfg, m.a.email) || !_rkVisibleFor(cfg, m.b.email)) {\n        _rqCancel(m, now);\n        for (const player of [m.a, m.b]) _rqDropUser(player.uid, '積分賽目前沒有開放', now);\n      }\n    }\n    /** ⭐v1.97 已交付的成功回放期限（主名單與備援快取共用同一個）：交付後 RQ_ROOM_DONE_KEEP_MS。 */\n    const _rqReplayLive = (doneAt, now) => now - doneAt <= RQ_ROOM_DONE_KEEP_MS;\n    /** ⭐v1.97 建房逾時（唯一一份：掃除、驗證中的重送、等待後提交都走這裡）⇒ 房客回到佇列、房主退出、取消配對。 */\n",
   "    }\n    /** ⭐v1.97 建房流程的絕對期限（建房、驗證中的重送、等待後提交共用同一個）：配對進入建房時的期限＋驗證寬限。 */\n    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;\n    /** ⭐v1.97 已交付的成功回放期限（主名單與備援快取共用同一個）：交付後 RQ_ROOM_DONE_KEEP_MS。 */\n    const _rqReplayLive = (doneAt, now) => now - doneAt <= RQ_ROOM_DONE_KEEP_MS;\n    /** ⭐v1.97 建房逾時（唯一一份：掃除、驗證中的重送、等待後提交都走這裡）⇒ 房客回到佇列、房主退出、取消配對。 */\n"
  ],
  [
   "            else _rqDropUser(p.uid, '沒有在時限內接受，已退出配對', now);\n          }\n          _rqCancel(m, now);\n        } else if (m.phase === 'create' && now > _rqCreateBy(m)) {\n          _rqCreateTimeout(m, now);\n        }\n        if ((m.phase === 'done' || m.phase === 'cancelled') && now - (m.doneAt || now) > RQ_DONE_KEEP_MS) {\n",
   "            else _rqDropUser(p.uid, '沒有在時限內接受，已退出配對', now);\n          }\n          _rqCancel(m, now);\n        } else if (m.phase === 'create' && now > m.deadline) {\n          _rqCreateTimeout(m, now);\n        }\n        if ((m.phase === 'done' || m.phase === 'cancelled') && now - (m.doneAt || now) > RQ_DONE_KEEP_MS) {\n"
  ],
  [
   "          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n        }\n        if (now > _rqCreateBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n        if (now > m.deadline && m.confirmCode !== code) return _stale(now);\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n        m.confirmCode = code;\n        m.phase = 'verifying';\n        try {\n        // 同 v185：確認房間是房主自己剛開的（座位 0 是他的 email、還在等待中）\n        let _room;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); }\n        catch (e) { /* v1.98：undefined 為讀取失敗，null 才確認查無房間。 */ }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        // ⭐v1.93 等待之後：重讀設定；⭐v1.95 改用同一個判準（設定或賽季在等待中改過，含改名、結束 ⇒ 重讀）；取新的時間重驗\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n",
   "          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n        }\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n        m.phase = 'verifying';\n        try {\n        // 同 v185：確認房間是房主自己剛開的（座位 0 是他的 email、還在等待中）\n        let _room = null;\n        try { _room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, 'seats.email': 1 } }); } catch (e) { _room = null; }\n        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        // ⭐v1.93 等待之後：重讀設定；⭐v1.95 改用同一個判準（設定或賽季在等待中改過，含改名、結束 ⇒ 重讀）；取新的時間重驗\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n"
  ],
  [
   "            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n          }\n        }\n        if (_room === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '房間確認中，請稍候', code: 'ranked-pending' }); }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }\n",
   "            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n          }\n        }\n        if (!_room || _room.status !== 'lobby' || _s0 !== me.email) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間', code: 'casual-match-room-check' }); }\n        // ⭐v1.93 房間實例資料不足（沒有建立時間）⇒ 安全拒絕：之後無法分辨房號重用，不能當成積分賽房\n        if (_room.createdAt == null) { if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整，請重新建房', code: 'casual-match-room-check' }); }\n"
  ],
  [
   "          }\n        }\n        // ⭐v1.97 寫入期間跨過絕對期限 ⇒ 建房逾時（與掃除同一個判準），不交付\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, Date.now());\n        if (m.phase !== 'verifying') {\n          // 寫入期間被取消 ⇒ 剛寫的配對立刻作廢（只作廢未交付的 dlv:0），不要讓雙方被「還有一場沒結束」擋住\n          now = Date.now();\n",
   "          }\n        }\n        // ⭐v1.97 寫入期間跨過絕對期限 ⇒ 建房逾時（與掃除同一個判準），不交付\n        if (m.phase === 'verifying' && Date.now() > _rqConfirmBy(m)) _rqCreateTimeout(m, Date.now());\n        if (m.phase !== 'verifying') {\n          // 寫入期間被取消 ⇒ 剛寫的配對立刻作廢（只作廢未交付的 dlv:0），不要讓雙方被「還有一場沒結束」擋住\n          now = Date.now();\n"
  ],
  [
   "          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n        if (m.phase !== 'verifying') {\n          // 標記期間被取消或逾時 ⇒ 還沒有任何人拿到房號 ⇒ 作廢這一筆（它雖已標成 dlv:1，但從沒交付給任何人）\n          const vr = await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing', dlv: 1 }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n",
   "          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        if (m.phase === 'verifying' && now > _rqConfirmBy(m)) _rqCreateTimeout(m, now);\n        if (m.phase !== 'verifying') {\n          // 標記期間被取消或逾時 ⇒ 還沒有任何人拿到房號 ⇒ 作廢這一筆（它雖已標成 dlv:1，但從沒交付給任何人）\n          const vr = await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing', dlv: 1 }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n"
  ]
 ],
 "oracle-admin/admin.html": [
  [
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.701';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.700';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.701';\n",
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.700';\n"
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
  let text = normEol(String(source));
  const pairs = V6701_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6701 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
