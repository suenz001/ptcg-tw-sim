// v6700 歷史守衛的精確還原，逐區塊回到 v6699（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6701IfPresent } from './revert-v6701-ranked-delivery-boundaries.mjs';

export const V6700_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.700';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.699';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */\n    async function _rkVoidPairing(p, reason, nowMs, room, extraCond) {\n      // ⭐v1.93 記下作廢當下房間裡的對局 id（recGameId）：沒綁定、作廢的積分賽房對局也不算一般對戰\n",
   "    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */\n    async function _rkVoidPairing(p, reason, nowMs, room) {\n      // ⭐v1.93 記下作廢當下房間裡的對局 id（recGameId）：沒綁定、作廢的積分賽房對局也不算一般對戰\n"
  ],
  [
   "      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;\n      // ⭐v1.97 extraCond：額外條件（未交付的作廢一律帶 { dlv: 0 }，與交付寫入互斥）\n      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', ...(extraCond || {}) }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (!r || !r.matchedCount) return null;\n",
   "      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;\n      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (!r || !r.matchedCount) return null;\n"
  ],
  [
   "      _rkRoomsDone(p.roomCode, nowMs, p._id);\n      { const _ve = _rkRoomEntry(p.roomCode, p._id); if (_ve && gid) _ve.endGameId = gid; }\n      return { state: 'void', reason };\n",
   "      _rkRoomsDone(p.roomCode, nowMs, p._id);\n      _rkVoidPending.delete(p._id);\n      return { state: 'void', reason };\n"
  ],
  [
   "          if (p.applying !== true) {\n            // ⭐v1.97 首局證據與 applying 同一份判準（_rkFirstGameGate）：還沒鎖定首局、而這場配對手上已有成功寫入的開局證據\n            //   ⇒ 先用它鎖定（依據還沒進記帳 ⇒ 會補上首局並改寫 unbound）；鎖定請求在途 ⇒ 先等它。之後才標 applying。\n            const _g = await _rkFirstGameGate(p, waited);\n            if (_g) { waited = _g.waited; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });\n",
   "          if (p.applying !== true) {\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });\n"
  ],
  [
   "        if (p.status !== 'playing') return { state: 'final', match: null };\n        // ⭐v1.97 建房寫入了、但從沒交付給雙方（dlv:0）而這個行程已沒有任何建房流程會交付它（配對被取消、從記憶體清掉、或伺服器重啟過）\n        //   ⇒ 作廢。條件寫入同時核對 dlv:0：交付的那一筆寫入（dlv:1）與作廢互斥，已交付開打的局絕不會被這條作廢。\n        //   舊版寫入的配對沒有 dlv 欄位 ⇒ 一律視為已交付（不受影響）。\n        //   ⭐v1.97（審查 N1）dlv:1 但這個行程確定從沒交付（記憶體裡的配對已取消、從沒到過 done：交付寫入成功但回應遺失後被取消）⇒ 一樣以 { dlv: 1 } 條件作廢\n        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {\n          const v = await _rkVoidPairing(p, 'cancelled', nowMs, null, { dlv: p.dlv });\n          if (v) return v;\n",
   "        if (p.status !== 'playing') return { state: 'final', match: null };\n        // ⭐v1.96 結果不明而被取消的配對（建房寫入後回應與確認都失敗，接著逾時／停用／取消）：從沒交付給對手 ⇒ 作廢（不會作廢已交付開打的局）\n        if (_rkVoidPending.has(p._id)) {\n          const v = await _rkVoidPairing(p, 'cancelled', nowMs);\n          if (v) return v;\n"
  ],
  [
   "        }\n        // ⭐v1.96 這場配對還沒鎖定首局：鎖定正在進行（前端登記）⇒ 先等它；⭐v1.97 已有成功寫入的開局證據 ⇒ 直接用它鎖定（不等在途工作；失敗就丟出，回 5xx 讓回報重試）\n        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;\n",
   "        }\n        // ⭐v1.96 這場配對還沒鎖定首局：①鎖定正在進行（房間寫入掛勾或前端登記）⇒ 先等它（每個鎖定只等一次）；\n        //   ②掛勾看到了開局證據但鎖定寫入失敗 ⇒ 用它留下的證據自己再鎖一次（失敗就丟出，回 5xx 讓回報重試；不判 unbound）\n        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;\n"
  ],
  [
   "        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;\n        {\n          const _g = await _rkFirstGameGate(p, waited);\n          if (_g) { waited = _g.waited; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }\n        }\n",
   "        const le = !p.gameId ? _rkRoomEntry(p.roomCode, p._id) : null;\n        if (le && le.lockP && le.lockP !== waited) { waited = le.lockP; await le.lockP; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }\n        if (le && le.lockFail) {\n          const ev = le.lockFail;\n          await _rkLockFirstGame(p._id, p.roomCreatedAt, ev, nowMs, 'server-retry');\n          if (le.lockFail === ev) le.lockFail = null;\n          p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n          continue;\n        }\n"
  ],
  [
   "          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else if (!p.gameId && le && ((le.lockP && le.lockP !== waited) || (le.pend && le.pend.length))) continue;   // ⭐v1.96 判定途中有新的鎖定或開局證據 ⇒ 先回去處理\n          else {\n",
   "          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else if (!p.gameId && le && le.lockP && le.lockP !== waited) continue;   // ⭐v1.96 判定途中有新的鎖定開始 ⇒ 先回去等它\n          else {\n"
  ],
  [
   "            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });\n            if (c && c.matchedCount) {\n              // ⭐v1.97 記下這場結算的是哪一局（同房號新舊兩場時，晚到的回報靠它找回原配對）\n              const _ee = _rkRoomEntry(p.roomCode, p._id); if (_ee && j.gameId) _ee.endGameId = j.gameId;\n              p = { ...p, status: 'settling', verdict }; continue;\n            }\n            voided = null;   // 別的請求先作廢、先接受了終局，或首局剛鎖定 ⇒ 重讀\n",
   "            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });\n            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n            voided = null;   // 別的請求先作廢、先接受了終局，或首局剛鎖定 ⇒ 重讀\n"
  ],
  [
   "    const _rkBindWatch = new Set();\n    // ⭐v1.97 原本 v1.96 的記憶體「作廢待辦」（_rkVoidPending）已移除：重啟或清掃後會遺失。\n    //   改成持久化在配對本身：建房寫入帶 dlv:0（未交付），交付前以條件寫入改成 dlv:1；\n    //   沒交付而這個行程已沒有建房流程能交付它 ⇒ 結算（玩家自己的排隊／回報）以 { dlv: 0 } 條件作廢（_rkSettlePairing）。\n    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）\n",
   "    const _rkBindWatch = new Set();\n    // ⭐v1.96 結果不明（寫入後才失敗、確認也失敗）而被取消的配對 id：之後任何一次積分賽請求（結算、建房、取消）都會再試著作廢它，直到成功\n    const _rkVoidPending = new Set();\n    const RK_ROOM_KEEP_MS = 30 * 60 * 1000;      // 配對結束後保留 30 分鐘（給晚到的對局紀錄與回報）\n"
  ],
  [
   "        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null,\n        // ⭐v1.97 結算或作廢時實際讀到的那一局（晚到的回報用它找回原配對；載入時取已寫入的依據或作廢紀錄）\n        endGameId: (p.verdict && p.verdict.meta && typeof p.verdict.meta.gameId === 'string' && p.verdict.meta.gameId) || (typeof p.recGameId === 'string' && p.recGameId) || null };\n      if (same && !fields.endGameId && same.endGameId) fields.endGameId = same.endGameId;\n      if (same) { Object.assign(same, fields); if (same !== cur) return; }   // 已有這一筆 ⇒ 原地更新；較舊的那一筆不影響目前的待鎖定\n",
   "        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null };\n      if (same) { Object.assign(same, fields); if (same !== cur) return; }   // 已有這一筆 ⇒ 原地更新；較舊的那一筆不影響目前的待鎖定\n"
  ],
  [
   "    }\n    /** ⭐v1.96 這個房號底下、這個玩家參加的那一場配對（目前或較舊的；最新的優先）。\n     *  ⭐v1.97 帶了對局 id（新版前端回報時附上自己這一局的 id）⇒ 先找這個玩家參加、而且鎖定的首局或結算／作廢時讀到的那一局就是它的配對\n     *  （同一個玩家連續配到同一個房號、舊局的回報晚到時，不會選到還在打的新局）；找不到才退回最新的那一場（舊版前端照舊）。 */\n    function _rkRoomFor(code, email, gameId) {\n      if (typeof gameId === 'string' && gameId) {\n        for (let e = _rkRooms.get(code); e; e = e.prev) if ((e.a === email || e.b === email) && (e.gameId === gameId || e.endGameId === gameId)) return e;\n      }\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.a === email || e.b === email) return e;\n",
   "    }\n    /** ⭐v1.96 這個房號底下、這個玩家參加的那一場配對（目前或較舊的；最新的優先）。 */\n    function _rkRoomFor(code, email) {\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.a === email || e.b === email) return e;\n"
  ],
  [
   "          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1, 'verdict.meta.gameId': 1, recGameId: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n",
   "          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n"
  ],
  [
   "        if (e && cur.gameId) e.gameId = cur.gameId;\n        if (e && e.pend) e.pend.length = 0;   // ⭐v1.97 已鎖定（或配對已不在進行中）⇒ 其餘開局證據都用不到了\n      }\n",
   "        if (e && cur.gameId) e.gameId = cur.gameId;\n      }\n"
  ],
  [
   "      return cur && cur.gameId ? cur.gameId : null;\n    }\n    /**\n     * ⭐v1.97 用這場配對手上「成功寫入的開局證據」鎖定首局（房間寫入掛勾、結算、前端登記三處共用，唯一一份）。\n     *   證據依收到的順序處理（最早的那一局就是首局）：房間實例（建立時間）不符的證據丟掉；鎖定寫入失敗 ⇒ 證據留著、丟出錯誤（下次再用）。\n     *   ⇒ 鎖定到的首局 id 或 null（沒有可用證據、或配對已不能鎖定）。\n     */\n    async function _rkUsePend(e, by) {\n      while (e.pend && e.pend.length) {\n        const it = e.pend[0];\n        if (it.ca === undefined) {\n          // 寫入內容沒帶建立時間 ⇒ 讀一次房間的建立時間（只取這一欄）\n          const r = await db.collection('rooms').findOne({ _id: it.code }, { projection: { createdAt: 1 } });\n          if (it.ca === undefined) it.ca = r ? r.createdAt : null;\n        }\n        if (it.ca !== e.roomCreatedAt) {\n          // 房號已被重用（不是這場配對記下的那一間）⇒ 這份證據不算；房間已換成別的實例 ⇒ 這場配對不再看這個房號\n          if (e.pend[0] === it) e.pend.shift();\n          if (it.ca != null) _rkWatchDrop(it.code, e.pid);\n          continue;\n        }\n        const gid = await _rkLockFirstGame(e.pid, e.roomCreatedAt, it.ev, Date.now(), by || it.by);\n        if (!gid && e.pend && e.pend[0] === it) e.pend.shift();   // 這份證據已不能鎖定（配對不存在等）⇒ 不再重試它\n        return gid;\n      }\n      return null;\n    }\n    /**\n     * ⭐v1.97 首局證據與結算的同一份判準：配對還沒鎖定首局時，\n     *   ①手上已有成功寫入的開局證據 ⇒ 用它鎖定（_rkUsePend；在途的鎖定不必等，條件寫入互斥）；\n     *   ②前端登記的鎖定還在途（只等一次）⇒ 等它。\n     *   有做事 ⇒ 回 { waited }（呼叫端重讀配對後重來）；沒有 ⇒ null（可以往下判定／記帳）。\n     */\n    async function _rkFirstGameGate(p, waited) {\n      if (!p || p.gameId) return null;\n      const e = _rkRoomEntry(p.roomCode, p._id);\n      if (!e) return null;\n      if (e.pend && e.pend.length) { await _rkUsePend(e, 'server-retry'); return { waited }; }\n      if (e.lockP && e.lockP !== waited) { const w = e.lockP; await w; return { waited: w }; }\n      return null;\n    }\n",
   "      return cur && cur.gameId ? cur.gameId : null;\n    }\n"
  ],
  [
   "     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。\n     *   ⭐v1.96 看到開局證據的當下（任何等待之前）就記在那一筆配對上，不會在鎖定途中把正常對局判成 unbound。在途回呼收尾時一律核對配對 id。\n     *   ⭐v1.97 證據記在 e.pend（不再因為前端登記的鎖定在途而丟掉）；結算與前端登記直接用它鎖定（_rkUsePend），不必等這裡的在途工作。\n     */\n",
   "     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。\n     *   ⭐v1.96 看到開局證據的當下（任何等待之前）就把鎖定掛在那一筆配對上（e.lockP）：結算讀到還沒鎖定的配對時先等它，\n     *   不會在鎖定途中把正常對局判成 unbound。在途回呼收尾時一律核對配對 id。\n     */\n"
  ],
  [
   "      if (!e) { _rkBindWatch.delete(code); return Promise.resolve(); }\n      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n",
   "      if (!e) { _rkBindWatch.delete(code); return Promise.resolve(); }\n      if (e.lockP) return Promise.resolve();   // 這一筆配對已有鎖定在途\n      // 被放棄太久的配對 ⇒ 不再為它讀 DB\n"
  ],
  [
   "      if (ev.error) return Promise.resolve();   // 座位還不對（換人、重連中）⇒ 等下一次寫入\n      // ⭐v1.97 證據在「寫入成功」的當下（任何等待之前）就記在這場配對上，不因為有別的鎖定在途（例如前端登記）而丟掉：\n      //   結算與前端登記都會用它（_rkUsePend）；同一局只記一份，最多 4 份（最早的那一局就是首局）。\n      if (!e.pend) e.pend = [];\n      const ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;\n      if (e.pend.length < 4 && !e.pend.some((x) => x.ev.gameId === ev.gameId && x.ca === ca)) e.pend.push({ ev, ca, code, by: 'server' });\n      if (e.drainP) return e.drainP;   // 已有一份在跑（它會處理到剛記下的證據）\n      const job = _rkUsePend(e, 'server').catch((err) => { console.warn('[ranked] server bind failed:', err && err.message); });   // 失敗 ⇒ 證據留著給結算／登記再用\n      e.drainP = job;\n      return job.then(() => { if (e.drainP === job) e.drainP = null; });\n    }\n",
   "      if (ev.error) return Promise.resolve();   // 座位還不對（換人、重連中）⇒ 等下一次寫入\n      const job = (async () => {\n        let ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;\n        if (ca === undefined) {\n          const r = await db.collection('rooms').findOne({ _id: code }, { projection: { createdAt: 1 } });\n          ca = r ? r.createdAt : null;\n        }\n        // 房號已被重用（不是這場配對記下的那一間）⇒ 這場配對不再看這個房號\n        if (ca !== e.roomCreatedAt) { if (ca != null) _rkWatchDrop(code, e.pid); return; }\n        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n        if (e.lockFail) e.lockFail = null;\n      })().catch((err) => { e.lockFail = ev; console.warn('[ranked] server bind failed:', err && err.message); });   // ⭐v1.96 留下證據給結算重鎖\n      e.lockP = job;\n      return job.then(() => { if (e.lockP === job) e.lockP = null; });\n    }\n"
  ],
  [
   "        // ⭐v1.96 名單上同房號的配對裡有這個人 ⇒ 直接用配對 id 查（主鍵，不排序；同房號被重用時也查得到自己那一場）\n        //   ⭐v1.97 新版前端附上自己這一局的對局 id ⇒ 先找這一局的那場配對（舊局的回報晚到時不會選到同房號還在打的新局）\n        const _rgid = typeof (req.body && req.body.gameId) === 'string' ? req.body.gameId.slice(0, 80) : '';\n        const _re = _rkRoomFor(code, email, _rgid);\n        const pairing = _re ? await db.collection(RK_PAIR_COLL).findOne({ _id: _re.pid })\n",
   "        // ⭐v1.96 名單上同房號的配對裡有這個人 ⇒ 直接用配對 id 查（主鍵，不排序；同房號被重用時也查得到自己那一場）\n        const _re = _rkRoomFor(code, email);\n        const pairing = _re ? await db.collection(RK_PAIR_COLL).findOne({ _id: _re.pid })\n"
  ],
  [
   "        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        let b = await _rkBindFirstGame(p, Date.now(), 'client');\n        if (!b.ok && _be) {\n          // ⭐v1.97 這次讀到的房間不能當證據（例如還在準備階段的舊快照），但等待期間伺服器可能已收到成功寫入的開局證據\n          //   ⇒ 用同一份證據判準鎖定（_rkUsePend），再以資料庫的首局為準回覆（不吞掉後到的有效證據）\n          if (_be.pend && _be.pend.length) await _rkUsePend(_be, 'server-retry');\n          const p2 = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }, { projection: { gameId: 1 } });\n          if (p2 && p2.gameId) b = { ok: true, gameId: p2.gameId };\n        }\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n",
   "        if (p.a.email !== email && p.b.email !== email) return res.status(403).json({ rankedApi: 1, error: '這個帳號不是這場積分賽的玩家' });\n        const b = await _rkBindFirstGame(p, Date.now(), 'client');\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n"
  ],
  [
   "    const RQ_ROOM_DONE_KEEP_MS = 10 * 60 * 1000;\n    // ⭐v1.97 結算失敗的配對退避（配對 id -> { n, until }）：排隊時那一筆先跳過，其他筆照常處理；成功就移除，最多 2000 筆\n    const _rqSettleBackoff = new Map();\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n",
   "    const RQ_ROOM_DONE_KEEP_MS = 10 * 60 * 1000;\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n"
  ],
  [
   "    /** ⭐v1.96 取消一場配對（唯一入口：逾時、停用、跨季、對手取消、房主取消都走這裡）。\n     *  ⭐v1.97 只改記憶體、不做任何 DB 工作（可能是在別人的輪詢裡被掃到）。建房寫入結果不明的那一筆（dlv:0）\n     *  留在資料庫，由雙方自己的下一次排隊／回報結算時作廢（_rkSettlePairing；重啟、清掃後也照樣成立）。 */\n    function _rqCancel(m, now) {\n",
   "    /** ⭐v1.96 取消一場配對（唯一入口：逾時、停用、跨季、對手取消、房主取消都走這裡）。\n     *  建房寫入結果不明（commitUnknown）⇒ 記進作廢待辦（_rkVoidPending），之後任何一次積分賽請求都會再試著作廢資料庫那一筆，直到成功。 */\n    function _rqCancel(m, now) {\n"
  ],
  [
   "      m.phase = 'cancelled'; m.doneAt = now;\n    }\n",
   "      m.phase = 'cancelled'; m.doneAt = now;\n      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }\n    }\n"
  ],
  [
   "    }\n    /** ⭐v1.97 這個行程裡還有沒有建房流程可能交付這場配對（配對還在記憶體，而且是建房中、驗證中或已交付）。 */\n    function _rqDeliveryAlive(id) {\n      const m = _rqMatches.get(id);\n      return !!m && (m.phase === 'create' || m.phase === 'verifying' || m.phase === 'done');\n    }\n",
   "    }\n    /** ⭐v1.96 處理作廢待辦：那一筆還是 playing（從沒交付給對手）⇒ 作廢；不存在或已經不是 playing ⇒ 移出待辦。失敗留著下次再試，不丟錯。 */\n    //   同一時間只跑一份（共用在途的 Promise，DB 慢的時候不會因為多次輪詢而重複查詢）。\n    //   ⭐v1.96 已有一份在跑 ⇒ 等它跑完；它開跑之後才加進來的 id 還在待辦 ⇒ 再跑一輪（呼叫端剛加的 id 不會被延後到下一次請求）。\n    let _rqFlushP = null;\n    async function _rqFlushVoids(now) {\n      if (_rqFlushP) { await _rqFlushP; if (!_rkVoidPending.size) return; if (_rqFlushP) return _rqFlushP; }\n      return _rqFlushRun(now);\n    }\n"
  ],
  [
   "    }\n    /** ⭐v1.97（審查 N1）這場配對確定從沒交付：還在記憶體、已取消、而且從沒到過 done（done 不會再變回取消）。 */\n    function _rqNeverDelivered(id) {\n      const m = _rqMatches.get(id);\n      return !!m && m.phase === 'cancelled' && m.everDone !== true;\n    }\n    /** ⭐v1.97 建房流程的絕對期限（建房、驗證中的重送、等待後提交共用同一個）：配對進入建房時的期限＋驗證寬限。 */\n    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;\n    /** ⭐v1.97 已交付的成功回放期限（主名單與備援快取共用同一個）：交付後 RQ_ROOM_DONE_KEEP_MS。 */\n    const _rqReplayLive = (doneAt, now) => now - doneAt <= RQ_ROOM_DONE_KEEP_MS;\n    /** ⭐v1.97 建房逾時（唯一一份：掃除、驗證中的重送、等待後提交都走這裡）⇒ 房客回到佇列、房主退出、取消配對。 */\n    function _rqCreateTimeout(m, now) {\n      const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;\n      _rqRequeue(guest, '對手開房失敗，繼續配對', now);\n      _rqDropUser(host.uid, '開房逾時，已退出配對', now);\n      _rqCancel(m, now);\n    }\n",
   "    }\n    function _rqFlushRun(now) {\n      if (_rqFlushP) return _rqFlushP;\n      _rqFlushP = (async () => {\n        for (const id of [..._rkVoidPending].slice(0, 5)) {\n          try {\n            const got = await db.collection(RK_PAIR_COLL).findOne({ _id: id }, { projection: { status: 1, roomCode: 1 } });\n            if (got && got.status === 'playing') {\n              const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n              if (r && r.matchedCount) _rkRoomsDone(got.roomCode, now, id);\n            } else if (!got) {\n              // 讀不到：這場的寫入還在途（建房處理器之後會自己收尾）⇒ 留著；不在途 ⇒ 確定沒有寫進去\n              const mm = _rqMatches.get(id);\n              if (mm && mm.inserting) continue;\n            }\n            _rkVoidPending.delete(id);\n          } catch (e) { /* 留在待辦，下一次積分賽請求再試 */ }\n        }\n      })().finally(() => { _rqFlushP = null; });\n      return _rqFlushP;\n    }\n"
  ],
  [
   "      for (const [mid, m] of _rqMatches) {\n        if (m.phase === 'verifying' && now > _rqConfirmBy(m)) _rqCreateTimeout(m, now);   // 驗證卡住超過絕對期限 ⇒ 建房逾時\n        if (m.phase === 'accept' && now > m.deadline) {\n",
   "      for (const [mid, m] of _rqMatches) {\n        if (m.phase === 'verifying' && now > m.deadline + RQ_VERIFY_GRACE_MS) m.phase = 'create';   // 驗證卡住 ⇒ 交給下面的建房逾時\n        if (m.phase === 'accept' && now > m.deadline) {\n"
  ],
  [
   "        } else if (m.phase === 'create' && now > m.deadline) {\n          _rqCreateTimeout(m, now);\n        }\n",
   "        } else if (m.phase === 'create' && now > m.deadline) {\n          const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;\n          _rqRequeue(guest, '對手開房失敗，繼續配對', now);\n          _rqDropUser(host.uid, '開房逾時，已退出配對', now);\n          _rqCancel(m, now);\n        }\n"
  ],
  [
   "        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { 'b.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }] }).limit(5).toArray();\n        // ⭐v1.97 這個人自己的配對逐筆處理（有界：最多 5 筆）：一筆失敗不擋其他筆（公平續跑），失敗的那筆退避一段時間才再試；\n        //   只在這個人自己的排隊請求裡做，不在輪詢或一般對戰入口順手掃描，也沒有全站計時器。\n        let _busyCode = null, _failed = false;\n        for (const ap of act) {\n",
   "        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { 'b.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }] }).limit(5).toArray();\n        for (const ap of act) {\n"
  ],
  [
   "        for (const ap of act) {\n          const bo = _rqSettleBackoff.get(ap._id);\n          if (bo && now < bo.until) { _failed = true; continue; }\n          let st;\n          try { st = await _rkSettlePairing(ap, cfg, now, 'auto'); }\n          catch (e) {\n            const n = Math.min(6, ((bo && bo.n) || 0) + 1);\n            _rqSettleBackoff.set(ap._id, { n, until: Date.now() + Math.min(60000, 2000 * Math.pow(2, n - 1)) });\n            if (_rqSettleBackoff.size > 2000) _rqSettleBackoff.delete(_rqSettleBackoff.keys().next().value);\n            _failed = true; continue;\n          }\n          _rqSettleBackoff.delete(ap._id);\n          if (st.state === 'playing' && !_busyCode) _busyCode = ap.roomCode;\n        }\n",
   "        for (const ap of act) {\n          const st = await _rkSettlePairing(ap, cfg, now, 'auto');\n          if (st.state === 'playing') return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + ap.roomCode + '）');\n        }\n"
  ],
  [
   "        }\n        if (_busyCode) return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + _busyCode + '）');\n        if (_failed) return _rqErr(res, 503, 'ranked-not-ready', '上一場積分賽還在結算，請稍後再試');\n        // 結算完才讀分數與場數（補算後的最新值）\n",
   "        }\n        // 結算完才讀分數與場數（補算後的最新值）\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n        const now = Date.now();\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        // ⭐v1.96 有待作廢的結果不明配對 ⇒ 順手再試一次（只有積分賽玩家的輪詢會走到；待辦是空的就零成本）\n        if (_rkVoidPending.size) await _rqFlushVoids(Date.now());\n        const now = Date.now();\n"
  ],
  [
   "    /** ⭐v1.95 配對已取消（逾時、停用、跨季、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。\n     *  ⭐v1.97 只在這場配對的玩家自己的請求裡、積分賽沒有停用時試一次（條件 { status:'playing', dlv:0 }，不會作廢已交付的局）；\n     *  沒成功（寫入還在途、DB 失敗、停用中）也不必記待辦：資料庫那一筆是 dlv:0，雙方下一次排隊或回報結算時會作廢它。 */\n    async function _rqVoidIfCommitted(m, now, cfg) {\n      if (!m.commitUnknown || _rkDisabled(cfg) || m.everDone === true) return;\n      // ⭐v1.97（審查 N1）從沒到過 done ⇒ 交付標記寫入成功但回應遺失的 dlv:1 也從沒交給任何人 ⇒ 一起作廢\n      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: m.id, status: 'playing', dlv: { $in: [0, 1] } }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n      if (r && r.matchedCount) { m.commitUnknown = false; if (m.roomCode || m.pendingCode) _rkRoomsDone(m.roomCode || m.pendingCode, now, m.id); }\n    }\n    /** ⭐v1.97 交付前把配對標成已交付（dlv:0 → 1；條件寫入，與未交付的作廢互斥）。重送時已是 1 也算成功。 */\n    async function _rqMarkDelivered(id, now) {\n      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: id, status: 'playing', dlv: 0 }, { $set: { dlv: 1, dlvAt: now } });\n      if (r && r.matchedCount) return true;\n      const got = await db.collection(RK_PAIR_COLL).findOne({ _id: id }, { projection: { status: 1, dlv: 1 } });\n      return !!got && got.status === 'playing' && got.dlv === 1;\n    }\n",
   "    /** ⭐v1.95 配對已取消（逾時、停用、跨季、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。\n     *  ⭐v1.96 走作廢待辦：這次作廢失敗也不會遺失，之後的積分賽請求（結算、建房、取消）會再試。 */\n    async function _rqVoidIfCommitted(m, now) {\n      if (m.commitUnknown) { _rkVoidPending.add(m.id); m.commitUnknown = false; }\n      if (_rkVoidPending.size) await _rqFlushVoids(now);\n    }\n"
  ],
  [
   "        const m = _rqMatches.get(mid);\n        const _stale = async (t) => res.status(409).json({ ...(await _rqViewAuto(me.uid, t)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n",
   "        const m = _rqMatches.get(mid);\n        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n"
  ],
  [
   "        //   ⭐v1.96 回應依「原配對＋房號」產生（玩家之後又開始排隊、_rqByUid 已換成別的配對時，仍回這場的確認結果）\n        //   ⭐v1.97 主名單與備援快取用同一個絕對期限（交付後 RQ_ROOM_DONE_KEEP_MS，_rqReplayLive）：讀取時就驗，過期一律安全拒絕（不等掃除）\n        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) {\n          if (_rqReplayLive(m.doneAt, now)) return res.json(_rqHostingView(mid, code));\n          return _stale(now);\n        }\n        if (!m) {\n",
   "        //   ⭐v1.96 回應依「原配對＋房號」產生（玩家之後又開始排隊、_rqByUid 已換成別的配對時，仍回這場的確認結果）\n        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) return res.json(_rqHostingView(mid, code));\n        if (!m) {\n"
  ],
  [
   "          const d = _rqRoomDone.get(mid);\n          if (d && !_rqReplayLive(d.at, now)) _rqRoomDone.delete(mid);\n          else if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));\n",
   "          const d = _rqRoomDone.get(mid);\n          // ⭐v1.96 讀取時就驗有效期限（不等掃除）：過期一律安全拒絕\n          if (d && now - d.at > RQ_ROOM_DONE_KEEP_MS) _rqRoomDone.delete(mid);\n          else if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));\n"
  ],
  [
   "          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）\n          return _stale(now);\n        }\n",
   "          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n"
  ],
  [
   "        // 上一次回報還在處理中（例如前端等太久先逾時重送）⇒ 結果還不確定，請前端稍後再送同一個房號（不可當成失敗收掉房間）\n        //   ⭐v1.97 已超過建房的絕對期限（_rqConfirmBy）⇒ 直接判建房逾時並安全拒絕（不等別人的輪詢掃除；在途的那次之後也不會交付）\n        if (m.hostUid === me.uid && m.phase === 'verifying') {\n          if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n          return res.status(503).json({ ...(await _rqViewAuto(me.uid, now)), error: '房間確認中，請稍候', code: 'ranked-pending' });\n        }\n        if (m.hostUid !== me.uid || m.phase !== 'create') {\n",
   "        // 上一次回報還在處理中（例如前端等太久先逾時重送）⇒ 結果還不確定，請前端稍後再送同一個房號（不可當成失敗收掉房間）\n        if (m.hostUid === me.uid && m.phase === 'verifying') return res.status(503).json({ ...(await _rqViewAuto(me.uid, now)), error: '房間確認中，請稍候', code: 'ranked-pending' });\n        if (m.hostUid !== me.uid || m.phase !== 'create') {\n"
  ],
  [
   "        if (m.hostUid !== me.uid || m.phase !== 'create') {\n          // ⭐v1.97 自己的配對已取消、而上一次寫入結果不明 ⇒ 試著作廢資料庫那一筆（只作廢未交付的 dlv:0；停用中不做）\n          if (m.hostUid === me.uid && m.phase === 'cancelled' && m.commitUnknown) { try { await _rqVoidIfCommitted(m, now, await _rkGetConfig()); } catch (e) { /* 雙方下次排隊結算時會作廢 */ } }\n          return _stale(now);\n        }\n",
   "        if (m.hostUid !== me.uid || m.phase !== 'create') {\n          if (m.hostUid === me.uid && m.phase === 'cancelled' && _rkVoidPending.size) await _rqFlushVoids(now);\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n"
  ],
  [
   "        if (m.phase !== 'create') {\n          if (m.phase === 'cancelled') { try { await _rqVoidIfCommitted(m, now, cfg); } catch (e) { /* 雙方下次排隊結算時會作廢 */ } }\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "        if (m.phase !== 'create') {\n          if (m.phase === 'cancelled') await _rqVoidIfCommitted(m, now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // ⭐v1.97 停用或這個人看不到積分賽 ⇒ 在任何 DB 工作（讀房間）之前就取消（停用時建房端點零 DB；上一次寫入結果不明的那一筆是未交付，之後雙方排隊結算時作廢）\n        if (_rkDisabled(cfg) || !_rkVisibleFor(cfg, me.email)) {\n          _rqCancel(m, now);\n          _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n        }\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n",
   "        if (m.phase !== 'create' || _rqMatches.get(m.id) !== m) return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        // 同一場只處理一次回報（同帳號兩個分頁同時送）：先標記，失敗再還原\n"
  ],
  [
   "        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        // ⭐v1.97 等待期間跨過建房的絕對期限 ⇒ 建房逾時（不寫入）\n        if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' }); }\n        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n",
   "        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n"
  ],
  [
   "            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            // ⭐v1.97 上一次寫入結果不明 ⇒ 試著作廢那一筆（停用中不做 DB；未交付的 dlv:0 之後由雙方的排隊結算作廢）\n            try { await _rqVoidIfCommitted(m, now, cfgR); } catch (e) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n",
   "            _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqDropUser(m.b.uid, '積分賽目前沒有開放', now);\n            if (_rkVoidPending.size) await _rqFlushVoids(now);   // ⭐v1.96 上一次寫入結果不明 ⇒ 停用／跨季的取消也把那一筆作廢\n            return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '積分賽目前沒有開放', code: 'casual-match-stale' });\n"
  ],
  [
   "        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時鎖定\n        // ⭐v1.97 dlv:0 ＝ 已寫入、還沒交付給雙方（交付前以條件寫入改成 1；沒交付的這一筆在任何時候都可以被安全作廢）\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n",
   "        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n"
  ],
  [
   "        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0,\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null }, sameIp };\n",
   "        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null,\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null }, sameIp };\n"
  ],
  [
   "        m.commitUnknown = true;\n        m.pendingCode = code;\n        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }\n",
   "        m.commitUnknown = true;\n        m.inserting = true;   // ⭐v1.96 寫入在途（作廢待辦讀不到這一筆時不可以移出待辦）\n        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }\n"
  ],
  [
   "          if (!_rqSamePairing(got, pairing)) {\n            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆（未交付的 dlv:0）、取消配對\n            _rqCancel(m, Date.now());\n",
   "          if (!_rqSamePairing(got, pairing)) {\n            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆、取消配對\n            _rqCancel(m, Date.now());\n"
  ],
  [
   "            _rqRequeue(guest, '對手開房失敗，繼續配對', m.doneAt); _rqDropUser(host.uid, '開房失敗，已退出配對', m.doneAt);\n            m.pendingCode = got.roomCode;\n            try { await _rqVoidIfCommitted(m, m.doneAt, cfg); } catch (e2) { /* 雙方下次排隊結算時會作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });\n",
   "            _rqRequeue(guest, '對手開房失敗，繼續配對', m.doneAt); _rqDropUser(host.uid, '開房失敗，已退出配對', m.doneAt);\n            try { await _rqVoidIfCommitted(m, m.doneAt); } catch (e2) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });\n"
  ],
  [
   "        }\n        // ⭐v1.97 寫入期間跨過絕對期限 ⇒ 建房逾時（與掃除同一個判準），不交付\n        if (m.phase === 'verifying' && Date.now() > _rqConfirmBy(m)) _rqCreateTimeout(m, Date.now());\n        if (m.phase !== 'verifying') {\n",
   "        }\n        if (m.phase !== 'verifying') {\n"
  ],
  [
   "        if (m.phase !== 'verifying') {\n          // 寫入期間被取消 ⇒ 剛寫的配對立刻作廢（只作廢未交付的 dlv:0），不要讓雙方被「還有一場沒結束」擋住\n          now = Date.now();\n          const vr = await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing', dlv: 0 }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        // ⭐v1.97 交付：先以條件寫入把資料庫那一筆標成已交付（dlv:0 → 1；與未交付的作廢互斥），成功才把房號交給雙方\n        const delivered = await _rqMarkDelivered(pairing._id, Date.now());\n        now = Date.now();\n        if (!delivered) {\n          // 這段期間那一筆已被作廢（配對被取消後、雙方的結算把未交付的它作廢了）⇒ 不交付\n          if (m.phase === 'verifying') _rqCreateTimeout(m, now);\n          m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        if (m.phase === 'verifying' && now > _rqConfirmBy(m)) _rqCreateTimeout(m, now);\n        if (m.phase !== 'verifying') {\n          // 標記期間被取消或逾時 ⇒ 還沒有任何人拿到房號 ⇒ 作廢這一筆（它雖已標成 dlv:1，但從沒交付給任何人）\n          const vr = await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing', dlv: 1 }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          if (vr && vr.matchedCount) m.commitUnknown = false;\n          _rkRoomsDone(code, now, pairing._id);\n",
   "        if (m.phase !== 'verifying') {\n          // 寫入期間被取消 ⇒ 剛寫的配對立刻作廢，不要讓雙方被「還有一場沒結束」擋住\n          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          m.commitUnknown = false; m.inserting = false;\n          _rkVoidPending.delete(pairing._id);\n          _rkRoomsDone(code, now, pairing._id);\n"
  ],
  [
   "        m.commitUnknown = false;\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now; m.everDone = true;\n        _rqRoomDone.set(m.id, { hostUid: m.hostUid, roomCode: code, at: now });\n",
   "        m.commitUnknown = false;\n        m.inserting = false;\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n        _rqRoomDone.set(m.id, { hostUid: m.hostUid, roomCode: code, at: now });\n"
  ],
  [
   "        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n",
   "        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { m.inserting = false; if (m.phase === 'verifying') m.phase = 'create'; }\n        _rqQueue.delete(m.a.uid); _rqQueue.delete(m.b.uid);\n"
  ],
  [
   "          _rqDropUser(me.uid, null, now);   // ⭐v1.95 先移出再等待（等待中同一人新的加入不會被這次取消移出）\n          // ⭐v1.95 寫入結果不明的配對被取消 ⇒ 資料庫若真的有那一筆就作廢（不復活、不卡位）；⭐v1.97 只作廢未交付的 dlv:0，停用中不做 DB\n          try { await _rqVoidIfCommitted(m, now, cfg); } catch (e) { /* 雙方下次排隊結算時會作廢 */ }\n          return res.json(_rqView(me.uid, cfg, Date.now()));\n",
   "          _rqDropUser(me.uid, null, now);   // ⭐v1.95 先移出再等待（等待中同一人新的加入不會被這次取消移出）\n          // ⭐v1.95 寫入結果不明的配對被取消 ⇒ 資料庫若真的有那一筆就作廢（不復活、不卡位）\n          try { await _rqVoidIfCommitted(m, now); } catch (e) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }\n          return res.json(_rqView(me.uid, cfg, Date.now()));\n"
  ]
 ],
 "src/lib/casual-match/match-api.ts": [
  [
   "\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean; timeoutMs?: number } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  // ⭐v6.700 呼叫端可以給更短的上限（積分賽建房確認：請求不可超過剩下的確認期限）；沒給 ⇒ 與原本相同\n  const _t0 = Date.now();\n  const _lim = (ms: number) => (typeof opts.timeoutMs === 'number' && opts.timeoutMs > 0 ? Math.max(1, Math.min(ms, opts.timeoutMs - (Date.now() - _t0))) : ms);\n  const base = apiBase();\n",
   "\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean } = {}, kind: MatchKind = 'casual'): Promise<CasualMatchResult> {\n  const base = apiBase();\n"
  ],
  [
   "    let t: ReturnType<typeof setTimeout> | undefined;\n    token = await Promise.race([u.getIdToken(), new Promise<string>((res) => { t = setTimeout(() => res(TOKEN_TIMEOUT), _lim(CASUAL_MATCH_TOKEN_TIMEOUT_MS)); })]).finally(() => { if (t) clearTimeout(t); });\n  } catch { token = ''; }\n",
   "    let t: ReturnType<typeof setTimeout> | undefined;\n    token = await Promise.race([u.getIdToken(), new Promise<string>((res) => { t = setTimeout(() => res(TOKEN_TIMEOUT), CASUAL_MATCH_TOKEN_TIMEOUT_MS); })]).finally(() => { if (t) clearTimeout(t); });\n  } catch { token = ''; }\n"
  ],
  [
   "  const ctl = !opts.keepalive && typeof AbortController !== 'undefined' ? new AbortController() : null;\n  const timer = ctl ? setTimeout(() => ctl.abort(), _lim(CASUAL_MATCH_FETCH_TIMEOUT_MS)) : null;   // ⭐v6.700 扣掉取憑證已花的時間\n  let j: Record<string, unknown> | null = null;\n",
   "  const ctl = !opts.keepalive && typeof AbortController !== 'undefined' ? new AbortController() : null;\n  const timer = ctl ? setTimeout(() => ctl.abort(), CASUAL_MATCH_FETCH_TIMEOUT_MS) : null;\n  let j: Record<string, unknown> | null = null;\n"
  ],
  [
   "export function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('accept', { matchId, accept }, {}, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs?: number): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, timeoutMs ? { timeoutMs } : {}, kind); }\n/** keepalive：關頁面時也送得出去。 */\n",
   "export function casualMatchAccept(matchId: string, accept: boolean, kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('accept', { matchId, accept }, {}, kind); }\nexport function casualMatchReportRoom(matchId: string, roomCode: string, kind: MatchKind = 'casual'): Promise<CasualMatchResult> { return post('room', { matchId, roomCode }, {}, kind); }\n/** keepalive：關頁面時也送得出去。 */\n"
  ]
 ],
 "src/lib/ranked/ranked-api.ts": [
  [
   "/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */\nexport async function rankedReport(roomCode: string, gameId = ''): Promise<{ ok: boolean; status: number; result: RankedResultView | null; error: string }> {\n  // ⭐v6.700 附上這一局的對局 id：同一個玩家連續配到同一個房號、舊局的回報晚到時，伺服器用它找回原配對（舊伺服器會忽略這個欄位）\n  const r = await call('POST', '/api/ranked/report', gameId ? { roomCode, gameId } : { roomCode });\n  return { ok: r.ok, status: r.status, result: (r.data && r.data.result) || null, error: (r.data && r.data.error) || '' };\n",
   "/** 積分賽對局結束時回報（同一場伺服器只計一次）。409「對局還沒結束」時由呼叫端稍後重試。 */\nexport async function rankedReport(roomCode: string): Promise<{ ok: boolean; status: number; result: RankedResultView | null; error: string }> {\n  const r = await call('POST', '/api/ranked/report', { roomCode });\n  return { ok: r.ok, status: r.status, result: (r.data && r.data.result) || null, error: (r.data && r.data.error) || '' };\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.700';\n",
   " */\nexport const VERSION = '6.699';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "    // 60 秒還沒開局（例如對方自動準備失敗）⇒ 拿掉遮罩、露出房間畫面讓玩家自己處理\n    cmOverlayTimer = setTimeout(cmOverlayFire, 60000);   // 審查 P2-1：已有錯誤訊息就不覆寫（保留真正的原因）\n  }\n  function cmOverlayFire() {\n    cmOverlayTimer = null;\n    if (!cmRoomOverlay) return;\n    // >>> v6698-ranked-room-pending\n    // ⭐v6.700 積分賽建房還在確認期限內（同一個世代）⇒ 保留原房與遮罩，延到確認期限再判斷；一般配對照舊 60 秒\n    const _hold = cmRankedConfirm && cmRankedConfirm.gen === cmGen ? cmRankedConfirm.by - Date.now() : 0;\n    if (_hold > 0) { cmOverlayTimer = setTimeout(cmOverlayFire, _hold); return; }\n    // <<< v6698-ranked-room-pending\n    cmRoomOverlay = null; cmOverlayTimeout();\n  }\n",
   "    // 60 秒還沒開局（例如對方自動準備失敗）⇒ 拿掉遮罩、露出房間畫面讓玩家自己處理\n    cmOverlayTimer = setTimeout(() => { cmOverlayTimer = null; if (cmRoomOverlay) { cmRoomOverlay = null; cmOverlayTimeout(); } }, 60000);   // 審查 P2-1：已有錯誤訊息就不覆寫（保留真正的原因）\n  }\n"
  ],
  [
   "      for (let i = 0; i < 5; i++) {\n        const r = await rankedReport(code, String(g.id ?? ''));   // ⭐v6.700 附上這一局的對局 id（同房號新舊兩場時伺服器找得回原配對）\n        if (rkRoomCode !== code) return;\n",
   "      for (let i = 0; i < 5; i++) {\n        const r = await rankedReport(code);\n        if (rkRoomCode !== code) return;\n"
  ],
  [
   "  }\n  /** ⭐v6.700 結果不確定時的確認期限：從第一次送出起算的「絕對時間」9 分鐘（比伺服器記得已完成建房的 10 分鐘短）。\n   *  遮罩、每一次請求（含請求本身的耗時）、重送間隔都以同一個期限為準；v6.699 只算重送間隔，請求很慢時會超過伺服器的記憶。 */\n  const CM_RANKED_CONFIRM_MS = 9 * 60 * 1000;\n  const CM_RANKED_CONFIRMING = '網路不穩，正在確認配對房間…';\n",
   "  }\n  /** ⭐v6.699 結果不確定時的重送次數上限（前 10 次每 3 秒、之後每 10 秒 ⇒ 約 9 分鐘，比伺服器記得已完成建房的 10 分鐘短）。 */\n  const CM_RANKED_REPORT_TRIES = 61;\n  const CM_RANKED_CONFIRMING = '網路不穩，正在確認配對房間…';\n"
  ],
  [
   "  const CM_RANKED_CONFIRMING = '網路不穩，正在確認配對房間…';\n  /** ⭐v6.700 目前這一輪積分賽建房確認（世代號＋絕對期限）：遮罩 60 秒到了但還在期限內 ⇒ 保留原房與遮罩。離開／換流程（世代號變了）就不算。 */\n  let cmRankedConfirm: { gen: number; by: number } | null = null;\n  // <<< v6698-ranked-room-pending\n",
   "  const CM_RANKED_CONFIRMING = '網路不穩，正在確認配對房間…';\n  // <<< v6698-ranked-room-pending\n"
  ],
  [
   "      let seq = ++cmReqSeq;\n      // >>> v6698-ranked-room-pending\n      const _sentAt = Date.now();   // ⭐v6.700 確認期限從第一次送出起算（含這一次請求的耗時）\n      // <<< v6698-ranked-room-pending\n      let r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n",
   "      let seq = ++cmReqSeq;\n      let r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n"
  ],
  [
   "      //   ⇒ 不可以先收掉房間；保留這間房、用同一個房號重送，直到伺服器給出確定的答案（成功或明確失敗）才決定。\n      //   ⭐v6.700 以同一個絕對期限為準（CM_RANKED_CONFIRM_MS，從第一次送出起算）：重送間隔與每一次請求的上限都不超過剩下的時間；\n      //   期限內遮罩不因 60 秒保險絲收房。玩家按離開、離頁或換流程（世代號變了）⇒ 不再送舊請求，晚到的回應也不碰新房。\n      if (cmKind === 'ranked' && !r.ok && cmReportUncertain(r) && gen === cmGen) {\n        const _by = _sentAt + CM_RANKED_CONFIRM_MS;\n        cmRankedConfirm = { gen, by: _by };\n        cmError = CM_RANKED_CONFIRMING;\n        for (let _k = 0; !r.ok && cmReportUncertain(r); _k++) {\n          if (gen !== cmGen || Date.now() >= _by) break;\n          await new Promise((res) => setTimeout(res, Math.max(0, Math.min(_k < 10 ? 3000 : 10000, _by - Date.now()))));\n          if (gen !== cmGen || Date.now() >= _by) break;   // 等待期間離開或到期 ⇒ 不再送\n          seq = ++cmReqSeq;\n          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, _by - Date.now());\n        }\n        if (cmRankedConfirm && cmRankedConfirm.gen === gen) cmRankedConfirm = null;\n        if (gen === cmGen && !r.ok && cmReportUncertain(r)) {\n          // 到期仍無法確認 ⇒ 結束這次配對（收掉原房；伺服器那一筆若沒交付，之後排隊結算時會作廢）\n          leaveRoom(code).catch(() => { /* noop */ });\n          cmEntering = false;\n          cmStop(false, true);\n          cmError = '無法確認配對房間，請重新開始積分賽配對';\n          return;\n        }\n      }\n",
   "      //   ⇒ 不可以先收掉房間；保留這間房、用同一個房號重送，直到伺服器給出確定的答案（成功或明確失敗）才決定。\n      //   ⭐v6.699 伺服器在建房期限過後一定會給確定答案（成功、或配對已失效），所以重送到拿到確定答案為止：\n      //   前 10 次每 3 秒、之後每 10 秒，最多約 9 分鐘（伺服器記得已完成建房 10 分鐘）。玩家按離開（世代號變了）就停。\n      for (let _k = 0; cmKind === 'ranked' && !r.ok && cmReportUncertain(r) && _k < CM_RANKED_REPORT_TRIES; _k++) {\n        if (gen !== cmGen) break;\n        if (_k === 0) cmError = CM_RANKED_CONFIRMING;\n        await new Promise((res) => setTimeout(res, _k < 10 ? 3000 : 10000));\n        if (gen !== cmGen) break;\n        seq = ++cmReqSeq;\n        r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n      }\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.700\n",
   "6.699\n"
  ]
 ]
};

export function revertV6700IfPresent(path, source) {
  let text = revertV6701IfPresent(path, normEol(String(source)));
  const pairs = V6700_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6700 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
