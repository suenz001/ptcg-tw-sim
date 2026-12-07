// v6699 歷史守衛的精確還原，逐區塊回到 v6698（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6700IfPresent } from './revert-v6700-ranked-review3.mjs';

export const V6699_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.699';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.698';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }\n      _rkRoomsDone(p.roomCode, nowMs, p._id);\n      _rkVoidPending.delete(p._id);\n      return { state: 'void', reason };\n",
   "      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }\n      _rkRoomsDone(p.roomCode, nowMs);\n      return { state: 'void', reason };\n"
  ],
  [
   "    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      let waited = null;\n      for (let k = 0; k < 8; k++) {\n        if (!p) return { state: 'void', reason: 'missing' };\n",
   "    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      for (let k = 0; k < 4; k++) {\n        if (!p) return { state: 'void', reason: 'missing' };\n"
  ],
  [
   "        if (p.status === 'settling') {\n          // ⭐v1.96 記帳前先標 applying（之後首局鎖定不能再改寫依據），再讀最新的依據（鎖定可能剛把 unbound 改成有首局）\n          if (p.applying !== true) {\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });\n            p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n            continue;\n          }\n          const v = p.verdict;\n",
   "        if (p.status === 'settling') {\n          const v = p.verdict;\n"
  ],
  [
   "          if (!r.ok) throw new Error(r.error || '結算失敗');\n          _rkRoomsDone(p.roomCode, nowMs, p._id);\n          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n",
   "          if (!r.ok) throw new Error(r.error || '結算失敗');\n          _rkRoomsDone(p.roomCode, nowMs);\n          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n"
  ],
  [
   "        if (p.status !== 'playing') return { state: 'final', match: null };\n        // ⭐v1.96 結果不明而被取消的配對（建房寫入後回應與確認都失敗，接著逾時／停用／取消）：從沒交付給對手 ⇒ 作廢（不會作廢已交付開打的局）\n        if (_rkVoidPending.has(p._id)) {\n          const v = await _rkVoidPairing(p, 'cancelled', nowMs);\n          if (v) return v;\n          p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n          continue;\n        }\n        // ⭐v1.96 這場配對還沒鎖定首局：①鎖定正在進行（房間寫入掛勾或前端登記）⇒ 先等它（每個鎖定只等一次）；\n        //   ②掛勾看到了開局證據但鎖定寫入失敗 ⇒ 用它留下的證據自己再鎖一次（失敗就丟出，回 5xx 讓回報重試；不判 unbound）\n        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;\n        if (le && le.lockP && le.lockP !== waited) { waited = le.lockP; await le.lockP; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }\n        if (le && le.lockFail) {\n          const ev = le.lockFail;\n          await _rkLockFirstGame(p._id, p.roomCreatedAt, ev, nowMs, 'server-retry');\n          if (le.lockFail === ev) le.lockFail = null;\n          p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n          continue;\n        }\n        const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n",
   "        if (p.status !== 'playing') return { state: 'final', match: null };\n        const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n"
  ],
  [
   "          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else if (!p.gameId && le && le.lockP && le.lockP !== waited) continue;   // ⭐v1.96 判定途中有新的鎖定開始 ⇒ 先回去等它\n          else {\n",
   "          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else {\n"
  ],
  [
   "            const verdict = { winnerIdx: j.winnerIdx, meta: { ...j, reportedBy: reportedBy || 'auto' }, at: nowMs };\n            // ⭐v1.96 條件也核對首局 id：判定時拿的是舊快照（期間首局剛鎖定）⇒ 條件不成立、重讀後用最新的首局重新判定（不會寫入錯的 unbound）\n            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });\n            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n",
   "            const verdict = { winnerIdx: j.winnerIdx, meta: { ...j, reportedBy: reportedBy || 'auto' }, at: nowMs };\n            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'settling', verdict } });\n            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n"
  ],
  [
   "            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n            voided = null;   // 別的請求先作廢、先接受了終局，或首局剛鎖定 ⇒ 重讀\n          }\n",
   "            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n            voided = null;   // 別的請求先作廢或先接受了終局 ⇒ 重讀\n          }\n"
  ],
  [
   "    const _rkDisabled = (cfg) => !cfg || (!cfg.enabled && !(cfg.testers && cfg.testers.length));\n    // ⭐v1.96 名單以「配對」為單位：同一個房號被重用時，新配對成為目前那一筆，舊配對掛在 prev（最多保留 3 筆）。\n    //   收尾、移除待鎖定、在途回呼一律核對配對 id（房號相同也只動自己那一筆）；戰報分類逐筆比對（舊局晚到的戰報、新一般房都分得出來）。\n    const _rkRooms = new Map();\n",
   "    const _rkDisabled = (cfg) => !cfg || (!cfg.enabled && !(cfg.testers && cfg.testers.length));\n    const _rkRooms = new Map();\n"
  ],
  [
   "    const _rkBindWatch = new Set();\n    // ⭐v1.96 結果不明（寫入後才失敗、確認也失敗）而被取消的配對 id：之後任何一次積分賽請求（結算、建房、取消）都會再試著作廢它，直到成功\n    const _rkVoidPending = new Set();\n    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）\n",
   "    const _rkBindWatch = new Set();\n    const _rkBindBusy = new Set();\n    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）\n"
  ],
  [
   "    let _rkRoomsLoad = null, _rkRoomsReady = false;\n    /** 這個房號底下屬於配對 pid 的那一筆（目前或較舊的）。 */\n    function _rkRoomEntry(code, pid) {\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.pid === pid) return e;\n      return null;\n    }\n    /** 這一筆是否仍在保留期內（進行中最多 3 小時；結束後 30 分鐘）。 */\n    const _rkEntryLive = (e, t) => !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);\n    function _rkRoomsPut(p) {\n",
   "    let _rkRoomsLoad = null, _rkRoomsReady = false;\n    function _rkRoomsPut(p) {\n"
  ],
  [
   "      if (!p || !p.roomCode) return;\n      const cur = _rkRooms.get(p.roomCode);\n      const same = _rkRoomEntry(p.roomCode, p._id);\n      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報\n",
   "      if (!p || !p.roomCode) return;\n      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報\n"
  ],
  [
   "      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報\n      const fields = { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(),\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n",
   "      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報\n      _rkRooms.set(p.roomCode, { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(),\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n"
  ],
  [
   "        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null };\n      if (same) { Object.assign(same, fields); if (same !== cur) return; }   // 已有這一筆 ⇒ 原地更新；較舊的那一筆不影響目前的待鎖定\n      else if (cur && cur.createdAt > fields.createdAt) {\n        // 較舊的配對（載入順序晚到）⇒ 插在目前那一筆後面\n        let tail = cur; while (tail.prev && tail.prev.createdAt > fields.createdAt) tail = tail.prev;\n        tail.prev = { ...fields, prev: tail.prev || null };\n        let n = 0; for (let x = cur; x; x = x.prev) if (++n >= 3) { x.prev = null; break; }\n        return;\n      } else {\n        const e = { ...fields, prev: cur || null };\n        let n = 0; for (let x = e; x; x = x.prev) if (++n >= 3) { x.prev = null; break; }\n        _rkRooms.set(p.roomCode, e);\n      }\n      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n",
   "        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null });\n      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n"
  ],
  [
   "      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n      if (_rkRooms.size > 2000) {\n        const t = Date.now();\n        for (const [k, v] of _rkRooms) { let live = false; for (let x = v; x; x = x.prev) if (!x.doneAt || _rkEntryLive(x, t)) { live = true; break; } if (!live) _rkRooms.delete(k); }\n      }\n    }\n",
   "      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n      if (_rkRooms.size > 2000) { const cut = Date.now() - RK_ROOM_KEEP_MS; for (const [k, v] of _rkRooms) if (v.doneAt && v.doneAt < cut) _rkRooms.delete(k); }\n    }\n"
  ],
  [
   "    }\n    /** ⭐v1.96 這個房號底下、這個玩家參加的那一場配對（目前或較舊的；最新的優先）。 */\n    function _rkRoomFor(code, email) {\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.a === email || e.b === email) return e;\n      return null;\n    }\n    /** 配對 pid 結束：只標它自己那一筆；它是目前那一筆才移出待鎖定（舊配對收尾不會動到同房號的新配對）。 */\n    function _rkRoomsDone(code, nowMs, pid) {\n      const cur = _rkRooms.get(code);\n      const e = _rkRoomEntry(code, pid);\n      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();\n",
   "    }\n    function _rkRoomsDone(code, nowMs) {\n      const e = _rkRooms.get(code);\n      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();\n"
  ],
  [
   "      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();\n      if (e && e === cur) _rkBindWatch.delete(code);\n    }\n",
   "      if (e && !e.doneAt) e.doneAt = nowMs || Date.now();\n      _rkBindWatch.delete(code);\n    }\n"
  ],
  [
   "    }\n    /** 移出待鎖定：只有 pid 是這個房號目前那一筆時才動。 */\n    function _rkWatchDrop(code, pid) {\n      const cur = _rkRooms.get(code);\n      if (cur && cur.pid === pid) _rkBindWatch.delete(code);\n    }\n    /** 這個房號是不是（仍在保留期內的）積分賽房（任何一筆）。 */\n    function _rkIsRankedRoom(code) {\n",
   "    }\n    /** 這個房號是不是（仍在保留期內的）積分賽房。 */\n    function _rkIsRankedRoom(code) {\n"
  ],
  [
   "      if (!_rkRooms.size || typeof code !== 'string') return false;\n      const t = Date.now();\n",
   "      if (!_rkRooms.size || typeof code !== 'string') return false;\n      const e = _rkRooms.get(code);\n      const t = Date.now();\n"
  ],
  [
   "      const t = Date.now();\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (_rkEntryLive(e, t)) return true;\n      return false;\n    }\n",
   "      const t = Date.now();\n      return !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);\n    }\n"
  ],
  [
   "     * ⭐v1.95 這筆對局紀錄是不是積分賽房的對局（/api/match-result 唯一判準）。只用戰報本來就做的那一次房間讀取（room），不另讀 DB：\n     *   ・房號在名單上，且戰報讀到的房間就是某一筆配對記下的那一間（建立時間相同）⇒ 是；\n     *   ・房號已被重用（建立時間不同）或房間已清掉 ⇒ 只有對局 id 等於那一筆配對鎖定的首局才算（晚到的正確積分戰報）；\n     *   ・⭐v1.96 同房號有新舊兩筆配對時逐筆比對；不採信玩家端旗標。\n     */\n",
   "     * ⭐v1.95 這筆對局紀錄是不是積分賽房的對局（/api/match-result 唯一判準）。只用戰報本來就做的那一次房間讀取（room），不另讀 DB：\n     *   ・房號在名單上，且戰報讀到的房間就是配對記下的那一間（建立時間相同）⇒ 是；\n     *   ・房號已被重用（建立時間不同）或房間已清掉 ⇒ 只有對局 id 等於配對鎖定的首局才算（晚到的正確積分戰報）；\n     *   ・不採信玩家端旗標。\n     */\n"
  ],
  [
   "      if (!_rkIsRankedRoom(code)) return false;\n      const t = Date.now();\n      for (let e = _rkRooms.get(code); e; e = e.prev) {\n        if (!_rkEntryLive(e, t)) continue;\n        if (e.gameId && typeof gameId === 'string' && gameId === e.gameId) return true;\n        if (room && room.createdAt != null && e.roomCreatedAt != null && room.createdAt === e.roomCreatedAt) return true;\n      }\n      return false;\n    }\n",
   "      if (!_rkIsRankedRoom(code)) return false;\n      const e = _rkRooms.get(code);\n      if (e.gameId && typeof gameId === 'string' && gameId === e.gameId) return true;\n      return !!room && room.createdAt != null && e.roomCreatedAt != null && room.createdAt === e.roomCreatedAt;\n    }\n"
  ],
  [
   "          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n          for (const p of [...recent, ...live].sort((x, y) => (Number(x.createdAt) || 0) - (Number(y.createdAt) || 0))) _rkRoomsPut(p);\n          _rkRoomsReady = true;\n",
   "          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n          for (const p of [...recent, ...live]) if (!_rkRooms.has(p.roomCode) || RK_PAIR_LIVE.includes(p.status)) _rkRoomsPut(p);\n          _rkRoomsReady = true;\n"
  ],
  [
   "    }\n    /** ⭐v1.96 已鎖定首局時的不計分原因（同 _rkJudgeRoom 的後段：第 2 回合以前的無回應判負不計分）。 */\n    const _rkBoundBlockReason = (meta) => (/無回應/.test(String(meta.winReason || '')) && (meta.finalTurn == null || meta.finalTurn < 2) ? 'early-idle' : '');\n    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */\n",
   "    }\n    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */\n"
  ],
  [
   "        { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server' } });\n      let cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1, applying: 1, verdict: 1 } });\n      // ⭐v1.96 同一時間另一個請求已經接受了終局、但判成 unbound（它判定時首局還沒鎖上）：\n      //   只要還沒開始記帳（applying）、而且依據裡的對局就是這一局 ⇒ 補上首局並改寫依據的 blockReason（條件寫入，與記帳互斥）\n      const vm = cur && cur.verdict && cur.verdict.meta;\n      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, 'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },\n          { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server', 'verdict.meta.blockReason': _rkBoundBlockReason(vm) } });\n        cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n      }\n      if (cur && (cur.gameId || cur.status !== 'playing')) {\n",
   "        { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server' } });\n      const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n      if (cur && (cur.gameId || cur.status !== 'playing')) {\n"
  ],
  [
   "      if (cur && (cur.gameId || cur.status !== 'playing')) {\n        // ⭐v1.96 只動這場配對自己那一筆（同房號的新配對照常待鎖定）\n        _rkWatchDrop(cur.roomCode, pid);\n        const e = cur.roomCode ? _rkRoomEntry(cur.roomCode, pid) : null;\n        if (e && cur.gameId) e.gameId = cur.gameId;\n      }\n",
   "      if (cur && (cur.gameId || cur.status !== 'playing')) {\n        _rkBindWatch.delete(cur.roomCode);\n        const e = cur.roomCode ? _rkRooms.get(cur.roomCode) : null;\n        if (e && e.pid === pid && cur.gameId) e.gameId = cur.gameId;\n      }\n"
  ],
  [
   "    async function _rkBindFirstGame(p, nowMs, by) {\n      if (p.gameId) { _rkWatchDrop(p.roomCode, p._id); return { ok: true, gameId: p.gameId }; }\n      if (p.roomCreatedAt == null) return { ok: false, status: 409, error: '房間實例資料不足' };\n",
   "    async function _rkBindFirstGame(p, nowMs, by) {\n      if (p.gameId) { _rkBindWatch.delete(p.roomCode); return { ok: true, gameId: p.gameId }; }\n      if (p.roomCreatedAt == null) return { ok: false, status: 409, error: '房間實例資料不足' };\n"
  ],
  [
   "      // 房號已被重用（建立時間不同）⇒ 這間房不會再是這場配對 ⇒ 移出待鎖定（之後同房號的 PUT 不再讀 DB）\n      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkWatchDrop(p.roomCode, p._id); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }\n      const ev = _rkStartEvidence([p.a.email, p.b.email], room);\n",
   "      // 房號已被重用（建立時間不同）⇒ 這間房不會再是這場配對 ⇒ 移出待鎖定（之後同房號的 PUT 不再讀 DB）\n      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkBindWatch.delete(p.roomCode); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }\n      const ev = _rkStartEvidence([p.a.email, p.b.email], room);\n"
  ],
  [
   "    /**\n     * 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一配對同時只跑一個；寫入內容還沒開局就不讀 DB）。\n     *   ⭐v1.95 開局證據直接取「這一次寫入成功的內容」（全量 PUT 的 data；差分 PUT 由差分中介層重組成同形的 data），\n",
   "    /**\n     * 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一房號同時只跑一個；寫入內容還沒開局就不讀 DB）。\n     *   ⭐v1.95 開局證據直接取「這一次寫入成功的內容」（全量 PUT 的 data；差分 PUT 由差分中介層重組成同形的 data），\n"
  ],
  [
   "     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。\n     *   ⭐v1.96 看到開局證據的當下（任何等待之前）就把鎖定掛在那一筆配對上（e.lockP）：結算讀到還沒鎖定的配對時先等它，\n     *   不會在鎖定途中把正常對局判成 unbound。在途回呼收尾時一律核對配對 id。\n     */\n",
   "     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。\n     */\n"
  ],
  [
   "     */\n    function _rkAfterRoomPut(code, body) {\n      if (!_rkBindWatch.has(code)) return Promise.resolve();\n      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）\n",
   "     */\n    async function _rkAfterRoomPut(code, body) {\n      if (!_rkBindWatch.has(code) || _rkBindBusy.has(code)) return;\n      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）\n"
  ],
  [
   "      const g = d && d.gameState;\n      if (!g || typeof g !== 'object') return Promise.resolve();\n      const sd = g.setupDone;\n",
   "      const g = d && d.gameState;\n      if (!g || typeof g !== 'object') return;\n      const sd = g.setupDone;\n"
  ],
  [
   "      const sd = g.setupDone;\n      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || (g.phase !== 'playing' && g.phase !== 'game-over')) return Promise.resolve();\n      const e = _rkRooms.get(code);\n",
   "      const sd = g.setupDone;\n      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || (g.phase !== 'playing' && g.phase !== 'game-over')) return;\n      const e = _rkRooms.get(code);\n"
  ],
  [
   "      const e = _rkRooms.get(code);\n      if (!e) { _rkBindWatch.delete(code); return Promise.resolve(); }\n      if (e.lockP) return Promise.resolve();   // 這一筆配對已有鎖定在途\n      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n",
   "      const e = _rkRooms.get(code);\n      if (!e) { _rkBindWatch.delete(code); return; }\n      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n"
  ],
  [
   "      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return Promise.resolve(); }\n      if (e.doneAt || e.roomCreatedAt == null || !e.a || !e.b) { _rkBindWatch.delete(code); return Promise.resolve(); }\n      const ev = _rkStartEvidence([e.a, e.b], d);\n",
   "      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return; }\n      if (e.doneAt || e.roomCreatedAt == null || !e.a || !e.b) { _rkBindWatch.delete(code); return; }\n      const ev = _rkStartEvidence([e.a, e.b], d);\n"
  ],
  [
   "      const ev = _rkStartEvidence([e.a, e.b], d);\n      if (ev.error) return Promise.resolve();   // 座位還不對（換人、重連中）⇒ 等下一次寫入\n      const job = (async () => {\n        let ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;\n",
   "      const ev = _rkStartEvidence([e.a, e.b], d);\n      if (ev.error) return;   // 座位還不對（換人、重連中）⇒ 等下一次寫入\n      _rkBindBusy.add(code);\n      try {\n        let ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;\n"
  ],
  [
   "        }\n        // 房號已被重用（不是這場配對記下的那一間）⇒ 這場配對不再看這個房號\n        if (ca !== e.roomCreatedAt) { if (ca != null) _rkWatchDrop(code, e.pid); return; }\n        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n",
   "        }\n        // 房號已被重用（不是配對記下的那一間）⇒ 不再看這個房號\n        if (ca !== e.roomCreatedAt) { if (ca != null) _rkBindWatch.delete(code); return; }\n        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n"
  ],
  [
   "        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n        if (e.lockFail) e.lockFail = null;\n      })().catch((err) => { e.lockFail = ev; console.warn('[ranked] server bind failed:', err && err.message); });   // ⭐v1.96 留下證據給結算重鎖\n      e.lockP = job;\n      return job.then(() => { if (e.lockP === job) e.lockP = null; });\n    }\n",
   "        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n      } catch (err) { console.warn('[ranked] server bind failed:', err && err.message); }\n      finally { _rkBindBusy.delete(code); }\n    }\n"
  ],
  [
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        // ⭐v1.96 名單上同房號的配對裡有這個人 ⇒ 直接用配對 id 查（主鍵，不排序；同房號被重用時也查得到自己那一場）\n        const _re = _rkRoomFor(code, email);\n        const pairing = _re ? await db.collection(RK_PAIR_COLL).findOne({ _id: _re.pid })\n          : await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: [...RK_PAIR_LIVE, 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n",
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: [...RK_PAIR_LIVE, 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n"
  ],
  [
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        // ⭐v1.96 名單上有這個人的配對 ⇒ 用配對 id 查（主鍵）並核對仍在進行、房號相同；查不到才退回依房號查\n        const _be = _rkRoomFor(code, email);\n        // ⭐v1.96 前端登記也是鎖定：任何等待之前就掛上 lockP（結算讀到還沒鎖定的配對時會等它；同一份開局證據判準）\n        let _release = null;\n        if (_be && !_be.lockP) { const _gp = new Promise((r) => { _release = r; }); _be.lockP = _gp; _gp.then(() => { if (_be.lockP === _gp) _be.lockP = null; }); }\n        try {\n        let p = _be ? await db.collection(RK_PAIR_COLL).findOne({ _id: _be.pid }) : null;\n        if (p && (p.status !== 'playing' || p.roomCode !== code)) p = null;\n        if (!p && !_be) p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });\n        if (!p) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n",
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        const p = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: 'playing' }, { sort: { createdAt: -1 } });\n        if (!p) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n"
  ],
  [
   "        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId });\n        } finally { if (_release) _release(); }\n      } catch (e) {\n",
   "        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId });\n      } catch (e) {\n"
  ],
  [
   "        if (!(await _rkAdmin(req, res))) return;\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96\n        const list = await db.collection(RK_SEASON_COLL).find({}).sort({ startAt: -1 }).limit(50).toArray();\n",
   "        if (!(await _rkAdmin(req, res))) return;\n        const list = await db.collection(RK_SEASON_COLL).find({}).sort({ startAt: -1 }).limit(50).toArray();\n"
  ],
  [
   "      try {\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96 重疊檢查走 startAt 索引\n        const b = req.body && typeof req.body === 'object' ? req.body : {};\n",
   "      try {\n        const b = req.body && typeof req.body === 'object' ? req.body : {};\n"
  ],
  [
   "        if (!(await _rkAdmin(req, res))) return;\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96 走 rankedMatches.status 索引\n        const list = await db.collection(RK_MATCH_COLL).find({ status: 'conflict' }, { projection: { plan: 0 } }).limit(100).toArray();\n",
   "        if (!(await _rkAdmin(req, res))) return;\n        const list = await db.collection(RK_MATCH_COLL).find({ status: 'conflict' }, { projection: { plan: 0 } }).limit(100).toArray();\n"
  ],
  [
   "    }\n    /** ⭐v1.96 取消一場配對（唯一入口：逾時、停用、跨季、對手取消、房主取消都走這裡）。\n     *  建房寫入結果不明（commitUnknown）⇒ 記進作廢待辦（_rkVoidPending），之後任何一次積分賽請求都會再試著作廢資料庫那一筆，直到成功。 */\n    function _rqCancel(m, now) {\n      m.phase = 'cancelled'; m.doneAt = now;\n      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }\n    }\n    /** ⭐v1.96 處理作廢待辦：那一筆還是 playing（從沒交付給對手）⇒ 作廢；不存在或已經不是 playing ⇒ 移出待辦。失敗留著下次再試，不丟錯。 */\n    //   同一時間只跑一份（共用在途的 Promise，DB 慢的時候不會因為多次輪詢而重複查詢）。\n    //   ⭐v1.96 已有一份在跑 ⇒ 等它跑完；它開跑之後才加進來的 id 還在待辦 ⇒ 再跑一輪（呼叫端剛加的 id 不會被延後到下一次請求）。\n    let _rqFlushP = null;\n    async function _rqFlushVoids(now) {\n      if (_rqFlushP) { await _rqFlushP; if (!_rkVoidPending.size) return; if (_rqFlushP) return _rqFlushP; }\n      return _rqFlushRun(now);\n    }\n    function _rqFlushRun(now) {\n      if (_rqFlushP) return _rqFlushP;\n      _rqFlushP = (async () => {\n        for (const id of [..._rkVoidPending].slice(0, 5)) {\n          try {\n            const got = await db.collection(RK_PAIR_COLL).findOne({ _id: id }, { projection: { status: 1, roomCode: 1 } });\n            if (got && got.status === 'playing') {\n              const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n              if (r && r.matchedCount) _rkRoomsDone(got.roomCode, now, id);\n            } else if (!got) {\n              // 讀不到：這場的寫入還在途（建房處理器之後會自己收尾）⇒ 留著；不在途 ⇒ 確定沒有寫進去\n              const mm = _rqMatches.get(id);\n              if (mm && mm.inserting) continue;\n            }\n            _rkVoidPending.delete(id);\n          } catch (e) { /* 留在待辦，下一次積分賽請求再試 */ }\n        }\n      })().finally(() => { _rqFlushP = null; });\n      return _rqFlushP;\n    }\n    function _rqRequeue(entry, msg, now) {\n",
   "    }\n    function _rqRequeue(entry, msg, now) {\n"
  ],
  [
   "          }\n          _rqCancel(m, now);\n        } else if (m.phase === 'create' && now > m.deadline) {\n",
   "          }\n          m.phase = 'cancelled'; m.doneAt = now;\n        } else if (m.phase === 'create' && now > m.deadline) {\n"
  ],
  [
   "          _rqDropUser(host.uid, '開房逾時，已退出配對', now);\n          _rqCancel(m, now);\n        }\n",
   "          _rqDropUser(host.uid, '開房逾時，已退出配對', now);\n          m.phase = 'cancelled'; m.doneAt = now;\n        }\n"
  ],
  [
   "        const now = Date.now();\n        const _cg0 = _rkCfgGen;   // ⭐v1.96 讀設定時的代次（之後還有等待索引、賽季 ⇒ 入列前以它判斷設定有沒有改過）\n        const cfg = await _rkGetConfig();\n",
   "        const now = Date.now();\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        // ⭐v1.96 依賴查詢（賽季排序、進行中配對、玩家資料）一律在索引建好之後才發\n        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        const _sg = _rkSeasonGen, _cg = _cg0;   // ⭐v1.95 讀賽季時的代次（之後的等待中 admin 結束賽季 ⇒ 入列前重讀）\n        const season = await _rkSeasonCached(now);\n",
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        const _sg = _rkSeasonGen, _cg = _rkCfgGen;   // ⭐v1.95 讀賽季時的代次（之後的等待中 admin 結束賽季 ⇒ 入列前重讀）\n        const season = await _rkSeasonCached(now);\n"
  ],
  [
   "        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n        if (!(await _rkRoomsEnsure())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n",
   "        if (!season) return _rqErr(res, 403, 'ranked-no-season', '目前沒有進行中的積分賽賽季');\n        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        if (!(await _rkRoomsEnsure())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.96 有待作廢的結果不明配對 ⇒ 順手再試一次（只有積分賽玩家的輪詢會走到；待辦是空的就零成本）\n        if (_rkVoidPending.size) await _rqFlushVoids(Date.now());\n        const now = Date.now();\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const now = Date.now();\n"
  ],
  [
   "        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n          _rqCancel(m, now);\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n",
   "        if (!_rqStillEligible(cfg, _se, m.a, now) || !_rqStillEligible(cfg, _se, m.b, now)) {\n          m.phase = 'cancelled'; m.doneAt = now;\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n"
  ],
  [
   "          const opp = m.a.uid === me.uid ? m.b : m.a;\n          _rqCancel(m, now);\n          _rqDropUser(me.uid, null, now);\n",
   "          const opp = m.a.uid === me.uid ? m.b : m.a;\n          m.phase = 'cancelled'; m.doneAt = now;\n          _rqDropUser(me.uid, null, now);\n"
  ],
  [
   "      && !!got.a && !!got.b && got.a.email === want.a.email && got.b.email === want.b.email;\n    /** ⭐v1.95 配對已取消（逾時、停用、跨季、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。\n     *  ⭐v1.96 走作廢待辦：這次作廢失敗也不會遺失，之後的積分賽請求（結算、建房、取消）會再試。 */\n    async function _rqVoidIfCommitted(m, now) {\n",
   "      && !!got.a && !!got.b && got.a.email === want.a.email && got.b.email === want.b.email;\n    /** ⭐v1.95 配對已取消（逾時、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。 */\n    async function _rqVoidIfCommitted(m, now) {\n"
  ],
  [
   "    async function _rqVoidIfCommitted(m, now) {\n      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }\n      if (_rkVoidPending.size) await _rqFlushVoids(now);\n    }\n",
   "    async function _rqVoidIfCommitted(m, now) {\n      if (!m.commitUnknown) return;\n      const got = await db.collection(RK_PAIR_COLL).findOne({ _id: m.id }, { projection: { status: 1, roomCode: 1 } });\n      if (got && got.status === 'playing') {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m.id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n        _rkRoomsDone(got.roomCode, now);\n      }\n      m.commitUnknown = false;\n    }\n"
  ],
  [
   "        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n        //   ⭐v1.96 回應依「原配對＋房號」產生（玩家之後又開始排隊、_rqByUid 已換成別的配對時，仍回這場的確認結果）\n        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) return res.json(_rqHostingView(mid, code));\n        if (!m) {\n",
   "        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) return res.json(_rqView(me.uid, await _rkGetConfig(), now));\n        if (!m) {\n"
  ],
  [
   "          const d = _rqRoomDone.get(mid);\n          // ⭐v1.96 讀取時就驗有效期限（不等掃除）：過期一律安全拒絕\n          if (d && now - d.at > RQ_ROOM_DONE_KEEP_MS) _rqRoomDone.delete(mid);\n          else if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));\n          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）\n",
   "          const d = _rqRoomDone.get(mid);\n          if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));\n          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）\n"
  ],
  [
   "        if (m.hostUid !== me.uid || m.phase !== 'create') {\n          if (m.hostUid === me.uid && m.phase === 'cancelled' && _rkVoidPending.size) await _rqFlushVoids(now);\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "        if (m.hostUid !== me.uid || m.phase !== 'create') {\n          if (m.hostUid === me.uid && m.phase === 'cancelled') await _rqVoidIfCommitted(m, now);\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {\n            _rqCancel(m, now);\n            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n",
   "          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {\n            m.phase = 'cancelled'; m.doneAt = now;\n            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n"
  ],
  [
   "            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            if (_rkVoidPending.size) await _rqFlushVoids(now);   // ⭐v1.96 上一次寫入結果不明 ⇒ 停用／跨季的取消也把那一筆作廢\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n",
   "            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n"
  ],
  [
   "        m.commitUnknown = true;\n        m.inserting = true;   // ⭐v1.96 寫入在途（作廢待辦讀不到這一筆時不可以移出待辦）\n        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }\n",
   "        m.commitUnknown = true;\n        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }\n"
  ],
  [
   "            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆、取消配對\n            _rqCancel(m, Date.now());\n            _rkRoomsDone(code, m.doneAt, pairing._id);   // 這次回報的房號不是正式配對的房間 ⇒ 移出積分賽房名單\n            const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;\n",
   "            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆、取消配對\n            m.phase = 'cancelled'; m.doneAt = Date.now();\n            _rkRoomsDone(code, m.doneAt);   // 這次回報的房號不是正式配對的房間 ⇒ 移出積分賽房名單\n            const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;\n"
  ],
  [
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          m.commitUnknown = false; m.inserting = false;\n          _rkVoidPending.delete(pairing._id);\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          m.commitUnknown = false;\n          _rkRoomsDone(code, now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "        m.commitUnknown = false;\n        m.inserting = false;\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n",
   "        m.commitUnknown = false;\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n"
  ],
  [
   "        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { m.inserting = false; if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n",
   "        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n"
  ],
  [
   "          const opp = m.a.uid === me.uid ? m.b : m.a;\n          _rqCancel(m, now);\n          _rqRequeue(opp, '對手取消了配對，繼續配對', now);\n",
   "          const opp = m.a.uid === me.uid ? m.b : m.a;\n          m.phase = 'cancelled'; m.doneAt = now;\n          _rqRequeue(opp, '對手取消了配對，繼續配對', now);\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.699';\n",
   " */\nexport const VERSION = '6.698';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  }\n  /** ⭐v6.699 結果不確定時的重送次數上限（前 10 次每 3 秒、之後每 10 秒 ⇒ 約 9 分鐘，比伺服器記得已完成建房的 10 分鐘短）。 */\n  const CM_RANKED_REPORT_TRIES = 61;\n  const CM_RANKED_CONFIRMING = '網路不穩，正在確認配對房間…';\n  // <<< v6698-ranked-room-pending\n",
   "  }\n  // <<< v6698-ranked-room-pending\n"
  ],
  [
   "      //   ⇒ 不可以先收掉房間；保留這間房、用同一個房號重送，直到伺服器給出確定的答案（成功或明確失敗）才決定。\n      //   ⭐v6.699 伺服器在建房期限過後一定會給確定答案（成功、或配對已失效），所以重送到拿到確定答案為止：\n      //   前 10 次每 3 秒、之後每 10 秒，最多約 9 分鐘（伺服器記得已完成建房 10 分鐘）。玩家按離開（世代號變了）就停。\n      for (let _k = 0; cmKind === 'ranked' && !r.ok && cmReportUncertain(r) && _k < CM_RANKED_REPORT_TRIES; _k++) {\n        if (gen !== cmGen) break;\n",
   "      //   ⇒ 不可以先收掉房間；保留這間房、用同一個房號重送，直到伺服器給出確定的答案（成功或明確失敗）才決定。\n      //   重送有上限（約 36 秒，超過伺服器的建房期限）；仍不確定才當成失敗收房（伺服器端那筆配對會因房間不在而作廢）。\n      for (let _k = 0; cmKind === 'ranked' && !r.ok && cmReportUncertain(r) && _k < 12; _k++) {\n        if (gen !== cmGen) break;\n"
  ],
  [
   "        if (gen !== cmGen) break;\n        if (_k === 0) cmError = CM_RANKED_CONFIRMING;\n        await new Promise((res) => setTimeout(res, _k < 10 ? 3000 : 10000));\n        if (gen !== cmGen) break;\n",
   "        if (gen !== cmGen) break;\n        await new Promise((res) => setTimeout(res, 3000));\n        if (gen !== cmGen) break;\n"
  ],
  [
   "      }\n      if (cmError === CM_RANKED_CONFIRMING && (r.ok || gen !== cmGen)) cmError = '';   // ⭐v6.699 確認成功或玩家已離開 ⇒ 拿掉「正在確認」的提示\n      // <<< v6698-ranked-room-pending\n",
   "      }\n      // <<< v6698-ranked-room-pending\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.699\n",
   "6.698\n"
  ]
 ]
};

export function revertV6699IfPresent(path, source) {
  let text = revertV6700IfPresent(path, normEol(String(source)));
  const pairs = V6699_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6699 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
