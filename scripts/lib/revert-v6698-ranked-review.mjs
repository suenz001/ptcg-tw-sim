// v6698 歷史守衛的精確還原，逐區塊回到 v6697（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6699IfPresent } from './revert-v6699-ranked-review2.mjs';   // ⭐v6.699：還原鏈由新到舊，先退回 v6.698

export const V6698_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.698';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.697';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "        //   配對上也記著對局 id（gameId／recGameId）。一般對局的紀錄一個欄位都不多。\n        //   ⭐v1.95 房號在名單上只是「候選」：要等下面戰報本來就做的那一次房間讀取，由 v190 區塊的 _rkRecordIsRanked 核對房間實例與對局 id\n        //   （舊積分賽房結束後同房號開的一般房不會被誤標；晚到的正確積分戰報以鎖定的首局 id 認回）。不多讀 DB。\n        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n",
   "        //   配對上也記著對局 id（gameId／recGameId）。一般對局的紀錄一個欄位都不多。\n        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n"
  ],
  [
   "        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n        const _rkCand = doc.mode === 'online' && !!doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode);\n        let _rkRoomSeen = null;\n        // <<< v193-ranked-record-mark\n",
   "        const _rkIsR = app.locals && app.locals.ptcgRankedRoom;\n        if (doc.mode === 'online' && doc.roomCode && typeof _rkIsR === 'function' && _rkIsR(doc.roomCode)) doc.ranked = true;\n        // <<< v193-ranked-record-mark\n"
  ],
  [
   "              { _id: doc.roomCode },\n              { projection: { 'seats.uid': 1, 'seats.email': 1, 'seats.deckId': 1, status: 1, ...((typeof _rkCand !== 'undefined' && _rkCand) ? { createdAt: 1 } : {}),\n                'gameState.id': 1, 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1 } },\n",
   "              { _id: doc.roomCode },\n              { projection: { 'seats.uid': 1, 'seats.email': 1, 'seats.deckId': 1, status: 1,\n                'gameState.id': 1, 'gameState.phase': 1, 'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1 } },\n"
  ],
  [
   "            );\n            if (typeof _rkCand !== 'undefined' && _rkCand) _rkRoomSeen = _rm || null;   // ⭐v1.95 積分賽候選：留下這次讀到的房間給下面核對\n            const _st = _rm && Array.isArray(_rm.seats) ? _rm.seats : [];\n",
   "            );\n            const _st = _rm && Array.isArray(_rm.seats) ? _rm.seats : [];\n"
  ],
  [
   "        // ⭐v1.93 紀錄可能已由對手先寫入（$setOnInsert 不會再寫）⇒ ranked 走 $set（同一欄位不可同時出現在兩邊）\n        //   ⭐v1.95 判準只有一份（v190 區塊的 _rkRecordIsRanked）：用上面戰報那一次讀到的房間核對房間實例與對局 id\n        const _rkRec = app.locals && app.locals.ptcgRankedRecord;\n        if (_rkCand && typeof _rkRec === 'function' && _rkRec(doc.roomCode, _rkRoomSeen, body.matchId)) write.$set = { ...(write.$set || {}), ranked: true };\n        // <<< v193-ranked-record-mark-write\n",
   "        // ⭐v1.93 紀錄可能已由對手先寫入（$setOnInsert 不會再寫）⇒ ranked 走 $set（同一欄位不可同時出現在兩邊）\n        if (doc.ranked === true) { delete doc.ranked; write.$set = { ...(write.$set || {}), ranked: true }; }\n        // <<< v193-ranked-record-mark-write\n"
  ],
  [
   "          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');\n          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true, emailVerified: dec.email_verified === true };\n        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }\n",
   "          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');\n          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true };\n        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }\n"
  ],
  [
   "    }\n    let _rkCfgCache = null, _rkCfgAt = 0, _rkCfgInFlight = null, _rkCfgGen = 0, _rkCfgOk = false;\n    /** 設定（同時到期的請求合併成一次讀取；讀不到 ⇒ 預設＝關閉，30 秒後再試）。\n     *  ⭐v1.95 成功讀到一次之後就以行程內的值為準、不再定期重讀：設定只能經 admin 端點改，而那支端點在同一個行程裡\n     *  同步更新這份快取（pm2 單一行程）⇒ 停用狀態下每個行程最多只讀一次 rankedConfig。直接改資料庫的設定要重啟才生效。 */\n    async function _rkGetConfig(force) {\n",
   "    }\n    let _rkCfgCache = null, _rkCfgAt = 0, _rkCfgInFlight = null, _rkCfgGen = 0;\n    /** 設定（30 秒快取＋同時到期的請求合併成一次讀取；讀不到 ⇒ 預設＝關閉）。 */\n    async function _rkGetConfig(force) {\n"
  ],
  [
   "      const now = Date.now();\n      if (!force && _rkCfgCache && (_rkCfgOk || now - _rkCfgAt < 30000)) return _rkCfgCache;\n      if (!force && _rkCfgInFlight) return _rkCfgInFlight;\n",
   "      const now = Date.now();\n      if (!force && _rkCfgCache && now - _rkCfgAt < 30000) return _rkCfgCache;\n      if (!force && _rkCfgInFlight) return _rkCfgInFlight;\n"
  ],
  [
   "      const p = (async () => {\n        let fresh, ok = false;\n        try {\n",
   "      const p = (async () => {\n        let fresh;\n        try {\n"
  ],
  [
   "          const doc = await db.collection(RK_CFG_COLL).findOne({ _id: 'main' });\n          fresh = _rkSanitizeConfig(doc && doc.config); ok = true;\n        } catch (e) { fresh = _rkCfgCache || _rkSanitizeConfig(null); }\n",
   "          const doc = await db.collection(RK_CFG_COLL).findOne({ _id: 'main' });\n          fresh = _rkSanitizeConfig(doc && doc.config);\n        } catch (e) { fresh = _rkCfgCache || _rkSanitizeConfig(null); }\n"
  ],
  [
   "        if (gen !== _rkCfgGen) return _rkCfgCache || fresh;\n        _rkCfgCache = fresh; _rkCfgAt = Date.now(); _rkCfgOk = ok || _rkCfgOk;\n        return fresh;\n",
   "        if (gen !== _rkCfgGen) return _rkCfgCache || fresh;\n        _rkCfgCache = fresh; _rkCfgAt = Date.now();\n        return fresh;\n"
  ],
  [
   "    }\n    /**\n     * ⭐v1.95 等待之後的設定＋賽季（排隊、輪詢、接受、建房共用同一個判準）：等待期間 admin 改了設定或賽季（代次變了，含提早結束、改名）\n     *   ⇒ 重讀；回傳時兩者都對應「回傳當下」的代次，呼叫端從拿到結果到入列／寫入之間不可再有等待。\n     *   se 是等待前讀到的賽季（undefined＝讀取失敗），sg／cg 是讀它們時的代次。仍在變動 ⇒ null（呼叫端回 503 請重試）。\n     */\n    async function _rkCtxAfterWait(cfg, cg, se, sg) {\n      for (let k = 0; k < 3; k++) {\n        if (cg === _rkCfgGen && sg === _rkSeasonGen) return { cfg, season: se ? _rkSeasonLive(se, Date.now()) : se };\n        cg = _rkCfgGen; sg = _rkSeasonGen;\n        cfg = await _rkGetConfig();\n        se = await _rkSeasonCached();\n      }\n      return null;\n    }\n    /** ⭐v1.92 定級判準只有這一份（狀態頁、排隊、結算共用）：本季計分場數 < 定級場數。 */\n",
   "    }\n    /** ⭐v1.92 定級判準只有這一份（狀態頁、排隊、結算共用）：本季計分場數 < 定級場數。 */\n"
  ],
  [
   "    const RK_MATCH_FINAL = ['scored', 'unscored', 'conflict', 'reverted', 'released'];\n    /** ⭐v1.95 還沒結束的配對：playing（對戰中）、settling（已接受終局依據、記帳中，不能再作廢）。 */\n    const RK_PAIR_LIVE = ['playing', 'settling'];\n    /** 這場兩位玩家的 rankedPlayers _id（新格式取計畫；舊格式由賽季＋email 推）。 */\n",
   "    const RK_MATCH_FINAL = ['scored', 'unscored', 'conflict', 'reverted', 'released'];\n    /** 這場兩位玩家的 rankedPlayers _id（新格式取計畫；舊格式由賽季＋email 推）。 */\n"
  ],
  [
   "        if (now && now.status !== 'conflict') { Object.assign(m, now); return _rkSealMatch(m, nowMs); }\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: RK_PAIR_LIVE } }, { $set: { status: 'conflict', doneAt: nowMs } });\n      } else {\n",
   "        if (now && now.status !== 'conflict') { Object.assign(m, now); return _rkSealMatch(m, nowMs); }\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: 'playing' }, { $set: { status: 'conflict', doneAt: nowMs } });\n      } else {\n"
  ],
  [
   "          : { status: 'done', doneAt: nowMs };\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { $set: fin });\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n",
   "          : { status: 'done', doneAt: nowMs };\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m._id, status: { $in: ['playing', 'conflict'] } }, { $set: fin });\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n"
  ],
  [
   "    }\n    /** ⭐v1.95 比賽在這個請求等待期間已被別的請求（另一次回報、admin 處置）寫成終態 ⇒ 重讀，照最新的終態補齊收尾。 */\n    async function _rkReloadFinal(m, nowMs) {\n      const fresh = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id });\n      if (!fresh) throw new Error('找不到比賽紀錄');\n      for (const k of Object.keys(m)) if (!(k in fresh)) delete m[k];\n      Object.assign(m, fresh);\n      if (!RK_MATCH_FINAL.includes(m.status)) throw new Error('比賽狀態更新失敗');\n      await _rkSealMatch(m, nowMs);\n    }\n    /**\n     * 衝突：⭐v1.95 先以條件更新寫比賽終態（只有還沒到終態才寫；admin 已處置、或別的請求已寫成終態 ⇒ 不覆寫，改照最新狀態收尾），\n     *   再由收尾補雙方「保留」與配對（中途失敗時，重試會從終態分支補齊；補保留後會重讀，已處置就撤回）。\n     */\n    async function _rkMarkConflict(m, side, nowMs) {\n",
   "    }\n    /** 衝突：先在雙方資料標「保留」，再寫比賽終態，最後補配對（中途失敗時，重試會從終態分支補齊）。 */\n    async function _rkMarkConflict(m, side, nowMs) {\n"
  ],
  [
   "    async function _rkMarkConflict(m, side, nowMs) {\n      const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });\n      if (!r || !r.matchedCount) return _rkReloadFinal(m, nowMs);\n      m.status = 'conflict'; m.conflictAt = nowMs; m.conflictSide = side;\n      console.warn('[ranked] settle conflict:', m._id, side);\n",
   "    async function _rkMarkConflict(m, side, nowMs) {\n      m.status = 'conflict';\n      for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $addToSet: { holds: m._id } });\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });\n      console.warn('[ranked] settle conflict:', m._id, side);\n"
  ],
  [
   "        if (m.applied === true) {\n          const st = m.scored ? 'scored' : 'unscored';\n          const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: st } });\n          if (!r || !r.matchedCount) await _rkReloadFinal(m, nowMs);\n          else { m.status = st; await _rkSealMatch(m, nowMs); }\n        } else await _rkMarkConflict(m, -1, nowMs);\n",
   "        if (m.applied === true) {\n          m.status = m.scored ? 'scored' : 'unscored';\n          await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: m.status } });\n          await _rkSealMatch(m, nowMs);\n        } else await _rkMarkConflict(m, -1, nowMs);\n"
  ],
  [
   "        }\n        // ⭐v1.95 條件更新：比賽已被寫成終態（例如 admin 已處置）⇒ 不再動旗標，照最新終態收尾\n        const fr = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { [flag]: true } });\n        if (!fr || !fr.matchedCount) { await _rkReloadFinal(m, nowMs); return out(); }\n        m[flag] = true;\n",
   "        }\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: true } });\n        m[flag] = true;\n"
  ],
  [
   "      const finalStatus = m.scored ? 'scored' : 'unscored';\n      const fs = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: finalStatus, settledAt: nowMs } });\n      if (!fs || !fs.matchedCount) { await _rkReloadFinal(m, nowMs); return out(); }\n      m.status = finalStatus;\n",
   "      const finalStatus = m.scored ? 'scored' : 'unscored';\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: finalStatus, settledAt: nowMs } });\n      m.status = finalStatus;\n"
  ],
  [
   "      if (m.status !== 'conflict') {\n        if (m.resolveAction === action) { await _rkSealMatch(m, nowMs); return { ok: true, status: m.status, ...(m.resolveInexact && Object.keys(m.resolveInexact).length ? { inexact: m.resolveInexact } : {}) }; }\n        return { ok: false, error: '這場不是待處置的衝突' };\n",
   "      if (m.status !== 'conflict') {\n        if (m.resolveAction === action) { await _rkSealMatch(m, nowMs); return { ok: true, status: m.status }; }\n        return { ok: false, error: '這場不是待處置的衝突' };\n"
  ],
  [
   "      const want = action === 'finish';\n      const inexact = {};   // ⭐v1.95 用增量套用、沒辦法用計畫精確值的欄位（玩家在這場之後有別場結果）\n      for (let i = 0; i < 2; i++) {\n",
   "      const want = action === 'finish';\n      for (let i = 0; i < 2; i++) {\n"
  ],
  [
   "        const done = cur.resolveMark === mark || (want && cur.lastMatch === m._id && cur.resolveMark !== m._id + '|' + i + '|revert');\n        // ⭐v1.95 補上時玩家資料自這場的快照之後完全沒變（ver 與計畫的起點相同）⇒ 直接套用整份計畫（分數、RD、波動率、勝敗、每日計數、最高階級都是精確值）\n        const curVer = Number.isInteger(cur.ver) ? cur.ver : null;\n        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, { $set: { ...pl.set, resolveMark: mark } });\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        } else if (!done) {\n          const sg = want ? 1 : -1;\n",
   "        const done = cur.resolveMark === mark || (want && cur.lastMatch === m._id && cur.resolveMark !== m._id + '|' + i + '|revert');\n        if (!done) {\n          const sg = want ? 1 : -1;\n"
  ],
  [
   "            if (exactRevert) { set.rd = prev.rd; set.vol = prev.vol; set.peakTier = prev.peakTier; set.peakRating = prev.peakRating; }\n            else inexact[i === 0 ? 'a' : 'b'] = ['rd', 'vol', 'peakTier', 'peakRating'];   // 增量套用：分數、場數、勝敗、每日計數是精確的；這幾欄只能近似\n            if (want && !_rkIsPlacement(cfg, set.games)) {\n",
   "            if (exactRevert) { set.rd = prev.rd; set.vol = prev.vol; set.peakTier = prev.peakTier; set.peakRating = prev.peakRating; }\n            if (want && !_rkIsPlacement(cfg, set.games)) {\n"
  ],
  [
   "        }\n        // 非精確欄位跟著這一方的旗標一起寫進比賽（中途中斷重來時，已套用的那一方不會再算一次，紀錄仍留著）\n        const side = i === 0 ? 'a' : 'b';\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: want, ...(inexact[side] ? { ['resolveInexact.' + side]: inexact[side] } : {}) } });\n        m[flag] = want;\n",
   "        }\n        await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: want } });\n        m[flag] = want;\n"
  ],
  [
   "        m[flag] = want;\n        if (inexact[side]) m.resolveInexact = { ...(m.resolveInexact || {}), [side]: inexact[side] };\n      }\n",
   "        m[flag] = want;\n      }\n"
  ],
  [
   "      const status = want ? (m.scored ? 'scored' : 'unscored') : 'reverted';\n      const allInexact = m.resolveInexact && typeof m.resolveInexact === 'object' ? m.resolveInexact : {};\n      const hasInexact = Object.keys(allInexact).length > 0;\n      const fw = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status, resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action, ...(want ? {} : { voided: true }) } });\n      if (!fw || !fw.matchedCount) { const now2 = await db.collection(RK_MATCH_COLL).findOne({ _id: m._id }); if (!now2 || now2.resolveAction !== action) return { ok: false, error: '這場已被另一個處置完成' }; Object.assign(m, now2); }\n      else { m.status = status; m.resolveAction = action; }\n      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）\n",
   "      const status = want ? (m.scored ? 'scored' : 'unscored') : 'reverted';\n      await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: 'conflict' }, { $set: { status, resolvedAt: nowMs, resolvedBy: by || null, resolveAction: action, ...(want ? {} : { voided: true }) } });\n      m.status = status; m.resolveAction = action;\n      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）\n"
  ],
  [
   "      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）\n      return { ok: true, status: m.status, ...(hasInexact ? { inexact: allInexact } : {}) };\n    }\n",
   "      await _rkSealMatch(m, nowMs);   // 配對終態＋解除雙方保留（中途中斷 ⇒ 同一動作重跑會從這裡補齊）\n      return { ok: true, status };\n    }\n"
  ],
  [
   "    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */\n    async function _rkVoidPairing(p, reason, nowMs, room) {\n",
   "    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    async function _rkVoidPairing(p, reason, nowMs, room) {\n"
  ],
  [
   "      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;\n      const r = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (!r || !r.matchedCount) return null;\n      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }\n",
   "      const gid = room && room.gameState && typeof room.gameState.id === 'string' ? room.gameState.id.slice(0, 80) : null;\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'void', voidReason: reason, doneAt: nowMs, ...(gid ? { recGameId: gid } : {}) } });\n      if (gid) { try { await _rkMarkRecord(gid); } catch (e) { /* 標記失敗不影響作廢（配對上另記有 recGameId） */ } }\n"
  ],
  [
   "     *   DB 失敗會丟出（呼叫端回 5xx，下次從斷點續做）。\n     *   ⭐v1.95 結算與作廢只有一個有效結果：讀到終局後，先以條件更新把配對從 playing 改成 settling 並寫入「已接受的終局依據」\n     *   （勝方、對局 id、結束原因…）；作廢只認 playing ⇒ 兩者互斥。之後的回報、排隊補算、重試、重啟都照這份依據續做。\n     */\n",
   "     *   DB 失敗會丟出（呼叫端回 5xx，下次從斷點續做）。\n     */\n"
  ],
  [
   "    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      for (let k = 0; k < 4; k++) {\n        if (!p) return { state: 'void', reason: 'missing' };\n        // ⭐v1.93 衝突的配對也走續做（終態分支會補齊雙方的保留標記）；⭐v1.95 作廢的配對也先查（admin 撤銷／解除保留後的收尾）\n        const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n        if (existing) {\n          const r = await _rkResumeMatch(existing, nowMs, true);\n          if (!r.ok) throw new Error(r.error || '續做結算失敗');\n          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n        }\n        if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };\n        if (p.status === 'settling') {\n          const v = p.verdict;\n          if (!v || (v.winnerIdx !== 0 && v.winnerIdx !== 1)) throw new Error('結算依據不完整');\n          const r = await _rkApplyResult(p, v.winnerIdx, v.meta && typeof v.meta === 'object' ? v.meta : {}, cfg, Number(v.at) || nowMs);\n          if (!r.ok) throw new Error(r.error || '結算失敗');\n          _rkRoomsDone(p.roomCode, nowMs);\n          return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n        }\n        if (p.status !== 'playing') return { state: 'final', match: null };\n        const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n        const sameRoom = !!room && (p.roomCreatedAt == null || room.createdAt === p.roomCreatedAt);\n        let voided;\n        if (sameRoom && room.status === 'ended') {\n          const j = _rkJudgeRoom(p, room);\n          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else {\n            const verdict = { winnerIdx: j.winnerIdx, meta: { ...j, reportedBy: reportedBy || 'auto' }, at: nowMs };\n            const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'settling', verdict } });\n            if (c && c.matchedCount) { p = { ...p, status: 'settling', verdict }; continue; }\n            voided = null;   // 別的請求先作廢或先接受了終局 ⇒ 重讀\n          }\n        } else if (!sameRoom) voided = await _rkVoidPairing(p, 'room-gone', nowMs);\n        else if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) voided = await _rkVoidPairing(p, 'never-started', nowMs, room);\n        else {\n          const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n          if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) voided = await _rkVoidPairing(p, 'stale', nowMs, room);\n          else return { state: 'playing' };\n        }\n        if (voided) return voided;\n        p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n      }\n",
   "    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      if (!p) return { state: 'void', reason: 'missing' };\n      if (p.status === 'void') return { state: 'void', reason: p.voidReason || 'void' };\n      // ⭐v1.93 衝突的配對也走下面的續做（終態分支會補齊雙方的保留標記；v6.694 留下的衝突沒有這個標記）\n      const existing = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n      if (existing) {\n        const r = await _rkResumeMatch(existing, nowMs, true);\n        if (!r.ok) throw new Error(r.error || '續做結算失敗');\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      }\n"
  ],
  [
   "      }\n      throw new Error('結算狀態持續變動，請稍後再試');\n    }\n",
   "      }\n      if (p.status !== 'playing') return { state: 'final', match: null };\n      const room = await db.collection('rooms').findOne({ _id: p.roomCode }, { projection: RK_ROOM_PROJ });\n      const sameRoom = !!room && (p.roomCreatedAt == null || room.createdAt === p.roomCreatedAt);\n      if (sameRoom && room.status === 'ended') {\n        const j = _rkJudgeRoom(p, room);\n        if (j.error) return _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n        const r = await _rkApplyResult(p, j.winnerIdx, { ...j, reportedBy: reportedBy || 'auto' }, cfg, nowMs);\n        if (!r.ok) throw new Error(r.error || '結算失敗');\n        _rkRoomsDone(p.roomCode, nowMs);\n        return { state: 'final', match: await db.collection(RK_MATCH_COLL).findOne({ _id: p._id }) };\n      }\n      if (!sameRoom) return _rkVoidPairing(p, 'room-gone', nowMs);\n      if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) return _rkVoidPairing(p, 'never-started', nowMs, room);\n      const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n      if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) return _rkVoidPairing(p, 'stale', nowMs, room);\n      return { state: 'playing' };\n    }\n"
  ],
  [
   "      if (!p || !p.roomCode) return;\n      // ⭐v1.95 另記配對雙方 email 與已鎖定的首局 id：房間寫入掛勾用寫入內容直接鎖定首局（不再讀配對）、戰報分辨晚到的正確積分戰報\n      _rkRooms.set(p.roomCode, { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(),\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null });\n      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n",
   "      if (!p || !p.roomCode) return;\n      _rkRooms.set(p.roomCode, { pid: p._id, roomCreatedAt: p.roomCreatedAt == null ? null : p.roomCreatedAt, createdAt: Number(p.createdAt) || Date.now(), doneAt: p.status === 'playing' ? 0 : (Number(p.doneAt) || Date.now()) });\n      if (p.status === 'playing' && !p.gameId) _rkBindWatch.add(p.roomCode); else _rkBindWatch.delete(p.roomCode);\n"
  ],
  [
   "    }\n    /**\n     * ⭐v1.95 這筆對局紀錄是不是積分賽房的對局（/api/match-result 唯一判準）。只用戰報本來就做的那一次房間讀取（room），不另讀 DB：\n     *   ・房號在名單上，且戰報讀到的房間就是配對記下的那一間（建立時間相同）⇒ 是；\n     *   ・房號已被重用（建立時間不同）或房間已清掉 ⇒ 只有對局 id 等於配對鎖定的首局才算（晚到的正確積分戰報）；\n     *   ・不採信玩家端旗標。\n     */\n    function _rkRecordIsRanked(code, room, gameId) {\n      if (!_rkIsRankedRoom(code)) return false;\n      const e = _rkRooms.get(code);\n      if (e.gameId && typeof gameId === 'string' && gameId === e.gameId) return true;\n      return !!room && room.createdAt != null && e.roomCreatedAt != null && room.createdAt === e.roomCreatedAt;\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; }\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n",
   "    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛一個函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') app.locals.ptcgRankedRoom = _rkIsRankedRoom;\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n"
  ],
  [
   "          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n",
   "          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: 'playing' }, proj).limit(2000).toArray();\n          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n"
  ],
  [
   "          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n          for (const p of [...recent, ...live]) if (!_rkRooms.has(p.roomCode) || RK_PAIR_LIVE.includes(p.status)) _rkRoomsPut(p);\n          _rkRoomsReady = true;\n",
   "          const recent = await db.collection(RK_PAIR_COLL).find({ status: { $in: ['done', 'void', 'conflict'] }, doneAt: { $gt: cut } }, proj).limit(2000).toArray();\n          for (const p of [...recent, ...live]) if (!_rkRooms.has(p.roomCode) || p.status === 'playing') _rkRoomsPut(p);\n          _rkRoomsReady = true;\n"
  ],
  [
   "    /**\n     * ⭐v1.95 首局鎖定的開局證據（唯一判準：房間寫入掛勾用「寫入成功的內容」、/api/ranked/bind 用讀到的房間，兩邊共用）。\n     *   座位是配對雙方（email 不同、連線 uid 都在且不同）、雙方完成開局準備、已離開換手牌等準備階段（對戰中或已分出勝負）、有對局 id。\n     *   ⇒ { gameId, seatEmails } 或 { error }。房間實例（建立時間）由呼叫端各自比對。\n     */\n    function _rkStartEvidence(emails, room) {\n      const st = (room && room.gameState) || {};\n      const seats = room && Array.isArray(room.seats) ? room.seats : [];\n      const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);\n      const okSeats = s0 && s1 && s0 !== s1 && [s0, s1].every((e) => e === emails[0] || e === emails[1])\n        && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;\n      if (!okSeats) return { error: '房間座位與配對不符' };\n      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && (st.phase === 'playing' || st.phase === 'game-over');\n      if (!started || typeof st.id !== 'string' || !st.id) return { error: '對局還沒正式開始' };\n      return { gameId: st.id.slice(0, 80), seatEmails: [s0, s1] };\n    }\n    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */\n    async function _rkLockFirstGame(pid, roomCreatedAt, ev, nowMs, by) {\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'playing', gameId: null, roomCreatedAt },\n        { $set: { gameId: ev.gameId, seatEmails: ev.seatEmails, boundAt: nowMs, boundBy: by || 'server' } });\n      const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: pid }, { projection: { gameId: 1, status: 1, roomCode: 1 } });\n      if (cur && (cur.gameId || cur.status !== 'playing')) {\n        _rkBindWatch.delete(cur.roomCode);\n        const e = cur.roomCode ? _rkRooms.get(cur.roomCode) : null;\n        if (e && e.pid === pid && cur.gameId) e.gameId = cur.gameId;\n      }\n      return cur && cur.gameId ? cur.gameId : null;\n    }\n    /**\n     * ⭐v1.93 首局鎖定（/api/ranked/bind 備援；重啟後掛勾名單還沒載入時靠它）。\n     *   同一間房（建立時間相同；配對沒記建立時間 ⇒ 安全拒絕）＋開局證據（_rkStartEvidence）⇒ 鎖定。\n     *   ⇒ { ok:true, gameId } 或 { ok:false, status, error }。\n",
   "    /**\n     * ⭐v1.93 首局鎖定（唯一判準：房間 PUT 之後的伺服器掛勾與 /api/ranked/bind 共用）。\n     *   同一間房（建立時間相同；配對沒記建立時間 ⇒ 安全拒絕）、座位是配對雙方、雙方完成開局且已進入對戰 ⇒\n     *   鎖定對局 id 與依座位順序的 email（gameId 仍是 null 才寫，只寫一次；之後重開、再來一局、晚到的登記都不能取代）。\n     *   ⇒ { ok:true, gameId } 或 { ok:false, status, error }。\n"
  ],
  [
   "      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkBindWatch.delete(p.roomCode); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }\n      const ev = _rkStartEvidence([p.a.email, p.b.email], room);\n      if (ev.error) return { ok: false, status: 409, error: ev.error };\n      const gid = await _rkLockFirstGame(p._id, p.roomCreatedAt, ev, nowMs, by);\n      return gid ? { ok: true, gameId: gid } : { ok: false, status: 409, error: '開局登記失敗' };\n    }\n",
   "      if (!room || room.createdAt !== p.roomCreatedAt) { if (room) _rkBindWatch.delete(p.roomCode); return { ok: false, status: 409, error: '房間已不是這場配對的房間' }; }\n      const st = room.gameState || {};\n      const seats = Array.isArray(room.seats) ? room.seats : [];\n      const s0 = _rkEmail(seats[0] && seats[0].email), s1 = _rkEmail(seats[1] && seats[1].email);\n      const okSeats = s0 && s1 && s0 !== s1 && [s0, s1].every((e) => e === p.a.email || e === p.b.email)\n        && seats[0].uid && seats[1].uid && seats[0].uid !== seats[1].uid;\n      if (!okSeats) return { ok: false, status: 409, error: '房間座位與配對不符' };\n      // 雙方完成開局準備、而且已經進入對戰（換手牌揭示等準備階段結束）才登記\n      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true && st.phase === 'playing';\n      if (!started || typeof st.id !== 'string' || !st.id) return { ok: false, status: 409, error: '對局還沒正式開始' };\n      await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: null },\n        { $set: { gameId: st.id.slice(0, 80), seatEmails: [s0, s1], boundAt: nowMs, boundBy: by || 'server' } });\n      const cur = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }, { projection: { gameId: 1 } });\n      if (cur && cur.gameId) _rkBindWatch.delete(p.roomCode);\n      return cur && cur.gameId ? { ok: true, gameId: cur.gameId } : { ok: false, status: 409, error: '開局登記失敗' };\n    }\n"
  ],
  [
   "    }\n    /**\n     * 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一房號同時只跑一個；寫入內容還沒開局就不讀 DB）。\n     *   ⭐v1.95 開局證據直接取「這一次寫入成功的內容」（全量 PUT 的 data；差分 PUT 由差分中介層重組成同形的 data），\n     *   不再事後重讀房間（重讀時可能已經打完，造成沒鎖到首局）。房間實例用寫入內容的建立時間比對；\n     *   內容沒帶建立時間才讀一次房間的建立時間（只取這一欄）。配對雙方 email 在記憶體名單上，不讀配對。\n     */\n    async function _rkAfterRoomPut(code, body) {\n",
   "    }\n    /** 房間 PUT 寫入成功後：還沒鎖定首局的積分賽房 ⇒ 鎖定（同一房號同時只跑一個；寫入內容還沒開局就不讀 DB）。 */\n    async function _rkAfterRoomPut(code, body) {\n"
  ],
  [
   "      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）\n      const d = body && body.data;\n      const g = d && d.gameState;\n      if (!g || typeof g !== 'object') return;\n",
   "      // 寫入內容還沒開局（含大廳 gameState 為 null、或看不到內容）⇒ 不讀 DB（看不到內容時由 /api/ranked/bind 備援）\n      const g = body && body.data && body.data.gameState;\n      if (!g || typeof g !== 'object') return;\n"
  ],
  [
   "      const sd = g.setupDone;\n      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || (g.phase !== 'playing' && g.phase !== 'game-over')) return;\n      const e = _rkRooms.get(code);\n",
   "      const sd = g.setupDone;\n      if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return;\n      const e = _rkRooms.get(code);\n"
  ],
  [
   "      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return; }\n      if (e.doneAt || e.roomCreatedAt == null || !e.a || !e.b) { _rkBindWatch.delete(code); return; }\n      const ev = _rkStartEvidence([e.a, e.b], d);\n      if (ev.error) return;   // 座位還不對（換人、重連中）⇒ 等下一次寫入\n      _rkBindBusy.add(code);\n",
   "      if (!e.doneAt && Date.now() - e.createdAt > RK_ROOM_LIVE_MAX_MS) { _rkBindWatch.delete(code); return; }\n      _rkBindBusy.add(code);\n"
  ],
  [
   "      try {\n        let ca = typeof d.createdAt === 'number' ? d.createdAt : undefined;\n        if (ca === undefined) {\n          const r = await db.collection('rooms').findOne({ _id: code }, { projection: { createdAt: 1 } });\n          ca = r ? r.createdAt : null;\n        }\n        // 房號已被重用（不是配對記下的那一間）⇒ 不再看這個房號\n        if (ca !== e.roomCreatedAt) { if (ca != null) _rkBindWatch.delete(code); return; }\n        await _rkLockFirstGame(e.pid, e.roomCreatedAt, ev, Date.now(), 'server');\n      } catch (err) { console.warn('[ranked] server bind failed:', err && err.message); }\n",
   "      try {\n        const p = await db.collection(RK_PAIR_COLL).findOne({ _id: e.pid });\n        if (!p || p.status !== 'playing') { _rkBindWatch.delete(code); return; }\n        await _rkBindFirstGame(p, Date.now(), 'server');\n      } catch (err) { console.warn('[ranked] server bind failed:', err && err.message); }\n"
  ],
  [
   "        const win = _rkWindowState(cfg, now);\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonCached(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB\n",
   "        const win = _rkWindowState(cfg, now);\n        const season = await _rkSeasonCached(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB\n"
  ],
  [
   "        // ⭐v1.93 先查記憶體名單：不是積分賽房 ⇒ 不讀 DB；停用且這個行程從沒載入過名單 ⇒ 連名單都不載入（零配對查詢）\n        //   ⭐v1.95 名單已載入時先查名單（不在名單 ⇒ 連設定都不讀）；依賴查詢在索引建好之後才執行\n        if (_rkRoomsReady && !_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        const cfg = await _rkGetConfig();\n",
   "        // ⭐v1.93 先查記憶體名單：不是積分賽房 ⇒ 不讀 DB；停用且這個行程從沒載入過名單 ⇒ 連名單都不載入（零配對查詢）\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        if (_rkDisabled(cfg) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        if (!(await _rqEnsureIndexes()) || !(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n",
   "        if (_rkDisabled(cfg) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        if (!(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n"
  ],
  [
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: [...RK_PAIR_LIVE, 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n",
   "        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n        const pairing = await db.collection(RK_PAIR_COLL).findOne({ roomCode: code, status: { $in: ['playing', 'done', 'void', 'conflict'] } }, { sort: { createdAt: -1 } });\n        if (!pairing) return res.status(404).json({ rankedApi: 1, error: '這不是積分賽的房間' });\n"
  ],
  [
   "        const m = st.match;\n        // 雙方尚未都套用完成（不該發生：失敗會丟出）⇒ 不顯示已計分，請稍後重試。⭐v1.95 admin 撤銷／解除保留的終態也照常回結果（不計分）\n        if (!m || !RK_MATCH_FINAL.includes(m.status)) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkResultView(m, email) });\n",
   "        const m = st.match;\n        // 雙方尚未都套用完成（不該發生：失敗會丟出）⇒ 不顯示已計分，請稍後重試\n        if (!m || (m.status !== 'scored' && m.status !== 'unscored' && m.status !== 'conflict')) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });\n        res.json({ rankedApi: 1, ok: true, already: pairing.status !== 'playing', result: _rkResultView(m, email) });\n"
  ],
  [
   "        //   停用且這個行程從沒載入過名單 ⇒ 不載入（零配對查詢）\n        if (_rkRoomsReady && !_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        if (!_rkRoomsReady && _rkDisabled(await _rkGetConfig())) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        if (!(await _rqEnsureIndexes()) || !(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '積分賽開局登記暫時無法使用' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n",
   "        //   停用且這個行程從沒載入過名單 ⇒ 不載入（零配對查詢）\n        if (_rkDisabled(await _rkGetConfig()) && !_rkRoomsReady) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n        if (!(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '積分賽開局登記暫時無法使用' });\n        if (!_rkRooms.has(code)) return res.status(404).json({ rankedApi: 1, error: '這不是進行中的積分賽房間' });\n"
  ],
  [
   "          { $set: { config: cfg, updatedAt: Date.now(), updatedBy: adm.email } }, { upsert: true });\n        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;\n        res.json({ rankedApi: 1, ok: true, config: cfg });\n",
   "          { $set: { config: cfg, updatedAt: Date.now(), updatedBy: adm.email } }, { upsert: true });\n        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now();\n        res.json({ rankedApi: 1, ok: true, config: cfg });\n"
  ],
  [
   "        if (!r.ok) return res.status(409).json({ rankedApi: 1, error: r.error });\n        res.json({ rankedApi: 1, ok: true, status: r.status, ...(r.inexact ? { inexact: r.inexact } : {}) });\n      } catch (e) {\n",
   "        if (!r.ok) return res.status(409).json({ rankedApi: 1, error: r.error });\n        res.json({ rankedApi: 1, ok: true, status: r.status });\n      } catch (e) {\n"
  ],
  [
   "    const _rqLeaveEpoch = new Map();\n    // ⭐v1.95 已寫入正式配對的建房回報（matchId -> { hostUid, roomCode, at }）：配對從記憶體清掉之後，房主重送同一個房號仍回成功（回應遺失時）\n    const _rqRoomDone = new Map();\n    const RQ_ROOM_DONE_KEEP_MS = 10 * 60 * 1000;\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n",
   "    const _rqLeaveEpoch = new Map();\n    let _rqSeq = 0, _rqPairDirty = false, _rqPairAt = 0;\n"
  ],
  [
   "      for (const [k, v] of _rqNotice) if (now - v.at > RQ_DONE_KEEP_MS) _rqNotice.delete(k);\n      for (const [k, v] of _rqRoomDone) if (now - v.at > RQ_ROOM_DONE_KEEP_MS) _rqRoomDone.delete(k);\n    }\n",
   "      for (const [k, v] of _rqNotice) if (now - v.at > RQ_DONE_KEEP_MS) _rqNotice.delete(k);\n    }\n"
  ],
  [
   "    }\n    /** ⭐v1.95 回應用的設定：這個人在配對中才需要（對手階級等）；沒有任何配對狀態 ⇒ 不讀設定（停用時直接呼叫也零 DB）。 */\n    async function _rqViewAuto(uid, now) {\n      const mid = _rqByUid.get(uid);\n      return _rqView(uid, mid && _rqMatches.has(mid) ? await _rkGetConfig() : null, now);\n    }\n    /** 牌組送檢資料（卡號:張數，排序後串起來；C 版用來核對本局實際使用的牌組）。 */\n",
   "    }\n    /** 牌組送檢資料（卡號:張數，排序後串起來；C 版用來核對本局實際使用的牌組）。 */\n"
  ],
  [
   "      if (!id || id.error || !id.verified || !id.email) { _rqErr(res, (id && id.code === 403) ? 403 : 401, 'ranked-auth', '積分賽限定登入的玩家參加'); return null; }\n      // ⭐v1.95 id.verified 只表示登入憑證驗證成功；積分賽另外要求同一顆憑證的 email_verified（tournIdentity 解出的 emailVerified，不另外查 Firebase）\n      if (id.emailVerified !== true) { _rqErr(res, 403, 'ranked-email', '積分賽限定已完成 Email 驗證的帳號參加'); return null; }\n      return { uid: String(id.uid), email: _rkEmail(id.email) };\n",
   "      if (!id || id.error || !id.verified || !id.email) { _rqErr(res, (id && id.code === 403) ? 403 : 401, 'ranked-auth', '積分賽限定登入的玩家參加'); return null; }\n      return { uid: String(id.uid), email: _rkEmail(id.email) };\n"
  ],
  [
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        const _sg = _rkSeasonGen, _cg = _rkCfgGen;   // ⭐v1.95 讀賽季時的代次（之後的等待中 admin 結束賽季 ⇒ 入列前重讀）\n        const season = await _rkSeasonCached(now);\n",
   "        if (!_rkRate('rqjoin:' + me.email, 10, 60000)) return _rqErr(res, 429, 'ranked-rate', '操作太頻繁，請稍後再試');\n        const season = await _rkSeasonCached(now);\n"
  ],
  [
   "        // ⭐v1.93 conflict 的配對也走一次結算（終態分支補標雙方保留；v6.694 留下的衝突沒有保留標記）\n        // ⭐v1.95 記帳中（settling）的配對也要補算（照已接受的終局依據續做），否則中斷後沒人回報就永遠停在半途\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }, { 'b.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }] }).limit(5).toArray();\n        for (const ap of act) {\n",
   "        // ⭐v1.93 conflict 的配對也走一次結算（終態分支補標雙方保留；v6.694 留下的衝突沒有保留標記）\n        const act = await db.collection(RK_PAIR_COLL).find({ $or: [{ 'a.email': me.email, status: { $in: ['playing', 'conflict'] } }, { 'b.email': me.email, status: { $in: ['playing', 'conflict'] } }] }).limit(5).toArray();\n        for (const ap of act) {\n"
  ],
  [
   "        // ⭐v1.93 有一場結果待管理員處置（衝突）⇒ 處置完成前不能排下一場（避免帶著半套用的分數繼續比）\n        //   ⭐v1.95 保留標記逐一按比賽 id 核對：那場已處置完（終態不是衝突，只是收尾中斷）⇒ 補齊收尾（只解除那一場的保留，不動其他場）\n        let holds = p && Array.isArray(p.holds) ? p.holds : [];\n        if (holds.length) {\n          for (const hid of holds.slice(0, 5)) {\n            const hm = await db.collection(RK_MATCH_COLL).findOne({ _id: hid });\n            if (hm && RK_MATCH_FINAL.includes(hm.status) && hm.status !== 'conflict') await _rkSealMatch(hm, Date.now());\n          }\n          const p2 = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) }, { projection: { holds: 1 } });\n          holds = p2 && Array.isArray(p2.holds) ? p2.holds : [];\n        }\n        if (holds.length) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');\n        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：\n",
   "        // ⭐v1.93 有一場結果待管理員處置（衝突）⇒ 處置完成前不能排下一場（避免帶著半套用的分數繼續比）\n        if (_rkOnHold(p)) return _rqErr(res, 403, 'ranked-hold', '有一場積分賽結果正在等管理員確認，確認後才能繼續排隊');\n        // 非同步工作結束後重驗目前狀態（從這裡到入列之間不可再有 await）：\n"
  ],
  [
   "        //   途中按了取消、另一個分頁已經排進去或配到、一般自動配對中、時段或設定已變\n        //   ⭐v1.95 等待期間 admin 改了設定或賽季 ⇒ 重讀，確認仍是同一個賽季而且有效\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, season, _sg);\n        if (!_ctx || _ctx.season === undefined) return _rqErr(res, 503, 'ranked-not-ready', '積分賽設定剛更新，請再試一次');\n        const cfg2 = _ctx.cfg;\n        const now2 = Date.now();\n",
   "        //   途中按了取消、另一個分頁已經排進去或配到、一般自動配對中、時段或設定已變\n        const cfg2 = await _rkGetConfig();\n        const now2 = Date.now();\n"
  ],
  [
   "        const _entry = { email: me.email, seasonId: season._id };\n        if (!_rqStillEligible(cfg2, _ctx.season ? _rkSeasonLive(_ctx.season, now2) : null, _entry, now2)) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n",
   "        const _entry = { email: me.email, seasonId: season._id };\n        if (!_rqStillEligible(cfg2, _rkSeasonLive(season, now2), _entry, now2)) return _rqErr(res, 403, 'ranked-closed', '積分賽目前沒有開放');\n        if (_rqQueue.size >= RQ_QUEUE_MAX) return _rqErr(res, 503, 'ranked-full', '目前排隊的人太多，請稍後再試');\n"
  ],
  [
   "        const now = Date.now();\n        // ⭐v1.95 這個人不在排隊、也沒有配對 ⇒ 輪詢沒有事可做：不讀設定、不讀賽季（停用時直接呼叫也零 DB）\n        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return res.json(_rqView(me.uid, null, now));\n        const _cg = _rkCfgGen;\n        const cfg = await _rkGetConfig();\n",
   "        const now = Date.now();\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        }\n        const _sg = _rkSeasonGen;\n        const _se = await _rkSeasonCached(now);\n        // ⭐v1.95 等待之後同一判準：設定或賽季在等待中改過 ⇒ 重讀\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_ctx) return res.json(_rqView(me.uid, cfg, Date.now()));\n        const season = _ctx.season;\n        const now2 = Date.now();   // ⭐v1.93 等待之後一律用新的時間\n",
   "        }\n        const season = await _rkSeasonCached(now);\n        const now2 = Date.now();   // ⭐v1.93 等待之後一律用新的時間\n"
  ],
  [
   "        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看\n        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(_ctx.cfg, season, e, now2)) {\n          _rqDropUser(me.uid, !_rkWindowState(_ctx.cfg, now2).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now2);\n        }\n",
   "        if (season === undefined) return res.json(_rqView(me.uid, cfg, now2));   // 讀賽季暫時失敗 ⇒ 不移出、不配對，下次再看\n        if (e && _rqQueue.get(me.uid) === e && !_rqByUid.has(me.uid) && !_rqStillEligible(cfg, season, e, now2)) {\n          _rqDropUser(me.uid, !_rkWindowState(cfg, now2).open ? '積分賽開放時段已結束' : '積分賽目前沒有開放', now2);\n        }\n"
  ],
  [
   "        }\n        _rqTryPair(_ctx.cfg, now2, false, season);\n        res.json(_rqView(me.uid, _ctx.cfg, now2));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n",
   "        }\n        _rqTryPair(cfg, now2, false, season);\n        res.json(_rqView(me.uid, cfg, now2));\n      } catch (e) { _rqErr(res, 500, 'ranked-error', '讀取配對狀態失敗'); }\n"
  ],
  [
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const body = req.body || {};\n",
   "        const me = await _rqAuth(req, res); if (!me) return;\n        const cfg0 = await _rkGetConfig();\n        const body = req.body || {};\n"
  ],
  [
   "        const mid0 = String(body.matchId || '');\n        const _m0 = _rqMatches.get(mid0);\n        // ⭐v1.95 不是自己的配對（或已不存在）⇒ 沒有事可做：不讀設定（停用時直接呼叫也零 DB）\n        if (!_m0 || _rqByUid.get(me.uid) !== _m0.id) return res.json(await _rqViewAuto(me.uid, Date.now()));\n        const _cg = _rkCfgGen;\n        const cfg0 = await _rkGetConfig();\n        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）\n",
   "        const mid0 = String(body.matchId || '');\n        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）\n"
  ],
  [
   "        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）\n        const _sg = _rkSeasonGen;\n        const _se0 = (!_rkDisabled(cfg0) && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;\n        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n",
   "        // ⭐v1.93 等待（讀賽季）放在最前面；停用或看不到 ⇒ 不讀賽季（下面的資格檢查會直接取消）\n        const _m0 = _rqMatches.get(mid0);\n        const _se0 = (!_rkDisabled(cfg0) && _m0 && _m0.phase === 'accept' && _rkVisibleFor(cfg0, me.email)) ? await _rkSeasonCached() : null;\n        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n"
  ],
  [
   "        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n        // ⭐v1.95 等待之後同一判準（設定或賽季改過 ⇒ 重讀）\n        const _ctx = await _rkCtxAfterWait(cfg0, _cg, _se0, _sg);\n        if (!_ctx || _ctx.season === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '積分賽設定剛更新，請再按一次' });\n        const _se = _ctx.season;\n        const cfg = _ctx.cfg;\n        const now = Date.now();   // 等待之後的時間\n",
   "        if (_se0 === undefined) return res.status(503).json({ ..._rqView(me.uid, cfg0, Date.now()), error: '讀取賽季失敗，請再按一次' });\n        const _se = _se0;\n        const cfg = (_se0 ? await _rkGetConfig() : cfg0);   // ⭐ 等待之後重讀設定（快取）\n        const now = Date.now();   // 等待之後的時間\n"
  ],
  [
   "    });\n    /** ⭐v1.95 建房回報的「已寫入」判斷：資料庫裡同一個配對 id 的那一筆，房號、房間建立時間、雙方都跟這次回報相同。 */\n    const _rqSamePairing = (got, want) => !!got && got.roomCode === want.roomCode && got.roomCreatedAt === want.roomCreatedAt\n      && !!got.a && !!got.b && got.a.email === want.a.email && got.b.email === want.b.email;\n    /** ⭐v1.95 配對已取消（逾時、對手取消、房主取消）但寫入結果不明 ⇒ 資料庫若真的有這一筆，作廢它（不讓雙方被「還有一場沒結束」擋住）。 */\n    async function _rqVoidIfCommitted(m, now) {\n      if (!m.commitUnknown) return;\n      const got = await db.collection(RK_PAIR_COLL).findOne({ _id: m.id }, { projection: { status: 1, roomCode: 1 } });\n      if (got && got.status === 'playing') {\n        await db.collection(RK_PAIR_COLL).updateOne({ _id: m.id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n        _rkRoomsDone(got.roomCode, now);\n      }\n      m.commitUnknown = false;\n    }\n    /** ⭐v1.95 回報成功的回應（配對已從記憶體清掉時用；同 _rqView 的 hosting 形狀）。 */\n    const _rqHostingView = (mid, code) => ({ casualMatchApi: 1, rankedApi: 1, waitingCount: [..._rqQueue.keys()].filter((u) => !_rqByUid.has(u)).length,\n      state: 'hosting', matchId: mid, roomCode: code, notice: null });\n    app.post('/api/ranked-match/room', async (req, res) => {\n",
   "    });\n    app.post('/api/ranked-match/room', async (req, res) => {\n"
  ],
  [
   "        let now = Date.now();\n        const body = req.body || {};\n        const code = String(body.roomCode || '').toUpperCase();\n        const mid = String(body.matchId || '');\n        const m = _rqMatches.get(mid);\n        // ⭐v1.95 重送（上一次已寫入正式配對、只是回應遺失）：同一個房號 ⇒ 直接回成功，不重寫、不取消\n        if (m && m.phase === 'done' && m.hostUid === me.uid && m.roomCode === code) return res.json(_rqView(me.uid, await _rkGetConfig(), now));\n        if (!m) {\n          const d = _rqRoomDone.get(mid);\n          if (d && d.hostUid === me.uid && d.roomCode === code) return res.json(_rqHostingView(mid, code));\n          // 不在記憶體 ⇒ 不讀設定、不查資料庫（停用時直接呼叫也零 DB）\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        // 上一次回報還在處理中（例如前端等太久先逾時重送）⇒ 結果還不確定，請前端稍後再送同一個房號（不可當成失敗收掉房間）\n        if (m.hostUid === me.uid && m.phase === 'verifying') return res.status(503).json({ ...(await _rqViewAuto(me.uid, now)), error: '房間確認中，請稍候', code: 'ranked-pending' });\n        if (m.hostUid !== me.uid || m.phase !== 'create') {\n          if (m.hostUid === me.uid && m.phase === 'cancelled') await _rqVoidIfCommitted(m, now);\n          return res.status(409).json({ ...(await _rqViewAuto(me.uid, now)), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        const cfg = await _rkGetConfig();\n",
   "        let now = Date.now();\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "        _rqSweep(now);\n        if (m.phase !== 'create') {\n          if (m.phase === 'cancelled') await _rqVoidIfCommitted(m, now);\n          return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        }\n        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n",
   "        _rqSweep(now);\n        const body = req.body || {};\n        const code = String(body.roomCode || '').toUpperCase();\n        const m = _rqMatches.get(String(body.matchId || ''));\n        if (!m || m.hostUid !== me.uid || m.phase !== 'create') return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '這場配對已經失效', code: 'casual-match-stale' });\n        if (!RQ_ROOM_RE.test(code)) return _rqErr(res, 400, 'casual-match-room', '房號格式不正確');\n"
  ],
  [
   "        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase。停用或看不到 ⇒ 不讀（下面直接取消）\n        const _cg = _rkCfgGen, _sg = _rkSeasonGen;\n        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;\n",
   "        // 賽季先讀好（在標記 verifying 之前）：標記之後的每一個 await 後面都要重驗 phase。停用或看不到 ⇒ 不讀（下面直接取消）\n        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;\n"
  ],
  [
   "        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;\n        now = Date.now();\n",
   "        const _se = (!_rkDisabled(cfg) && _rkVisibleFor(cfg, me.email)) ? await _rkSeasonCached(now) : null;\n        const _sg = _rkSeasonGen;\n        now = Date.now();\n"
  ],
  [
   "        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        // ⭐v1.93 等待之後：重讀設定；⭐v1.95 改用同一個判準（設定或賽季在等待中改過，含改名、結束 ⇒ 重讀）；取新的時間重驗\n        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        now = Date.now();\n",
   "        const _s0 = _room && Array.isArray(_room.seats) && _room.seats[0] ? _rkEmail(_room.seats[0].email) : '';\n        // ⭐v1.93 等待之後：重讀設定（快取）；admin 在等待期間改過賽季（含改名、結束）⇒ 重讀一次賽季；取新的時間重驗\n        const cfgR = await _rkGetConfig();\n        const _seR = _sg === _rkSeasonGen ? _se : await _rkSeasonCached();\n        now = Date.now();\n"
  ],
  [
   "        now = Date.now();\n        const cfgR = _ctx ? _ctx.cfg : cfg;\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n",
   "        now = Date.now();\n        if (m.phase !== 'verifying') return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' });   // 讀房間期間被取消\n"
  ],
  [
   "        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n        if (!_ctx || _ctx.season === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }\n        {\n",
   "        // ⭐v1.93 讀賽季暫時失敗（建房前或重讀時）⇒ 不取消配對，還原後回 503 讓房主重送\n        if (_seR === undefined) { m.phase = 'create'; return res.status(503).json({ ..._rqView(me.uid, cfgR, now), error: '讀取賽季失敗，請稍後再試', code: 'ranked-not-ready' }); }\n        {\n"
  ],
  [
   "          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（從這裡到寫入之間沒有 await）\n          const _seNow = _ctx.season ? _rkSeasonLive(_ctx.season, now) : null;\n          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {\n",
   "          // ⭐v1.92 停用、時段結束或換季 ⇒ 不寫入新的正式配對（從這裡到寫入之間沒有 await）\n          const _seNow = _seR ? _rkSeasonLive(_seR, now) : null;\n          if (!_rqStillEligible(cfgR, _seNow, m.a, now) || !_rqStillEligible(cfgR, _seNow, m.b, now)) {\n"
  ],
  [
   "        const sameIp = !!(m.a.ip && m.a.ip !== 'unknown' && m.a.ip === m.b.ip);\n        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n",
   "        const sameIp = !!(m.a.ip && m.a.ip !== 'unknown' && m.a.ip === m.b.ip);\n        // ⭐v1.92 房間實例＝房號＋建立時間（房號可能被重用）；首局 id 與座位 email 在雙方完成開局時由 /api/ranked/bind 鎖定\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n"
  ],
  [
   "        _rkRoomsPut(pairing);   // ⭐v1.93 先放進積分賽房名單（寫入成功但這裡收到失敗時，回報與掛勾仍認得這間房）\n        // ⭐v1.95 寫入結果不明（寫入後才失敗、重送撞到同一個 id）⇒ 用配對 id 讀回來確認：同一筆 ⇒ 視為成功續做交付；\n        //   確定沒有 ⇒ 照原本當失敗；讀不到 ⇒ 標記「結果不明」交給重送（取消時若真的寫進去了會作廢）\n        m.commitUnknown = true;\n        try { await db.collection(RK_PAIR_COLL).insertOne(pairing); }\n        catch (e) {\n          let got;\n          try { got = await db.collection(RK_PAIR_COLL).findOne({ _id: pairing._id }); } catch (e2) { throw e; }\n          if (!got) { m.commitUnknown = false; throw e; }\n          if (!_rqSamePairing(got, pairing)) {\n            // 資料庫裡是另一間房的寫入（舊版前端換房重送）⇒ 這場配對不再交付：作廢那一筆、取消配對\n            m.phase = 'cancelled'; m.doneAt = Date.now();\n            _rkRoomsDone(code, m.doneAt);   // 這次回報的房號不是正式配對的房間 ⇒ 移出積分賽房名單\n            const host = m.a.uid === m.hostUid ? m.a : m.b, guest = host === m.a ? m.b : m.a;\n            _rqRequeue(guest, '對手開房失敗，繼續配對', m.doneAt); _rqDropUser(host.uid, '開房失敗，已退出配對', m.doneAt);\n            try { await _rqVoidIfCommitted(m, m.doneAt); } catch (e2) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }\n            return res.status(409).json({ ..._rqView(me.uid, cfg, m.doneAt), error: '這場配對已經失效', code: 'casual-match-stale' });\n          }\n        }\n        if (m.phase !== 'verifying') {\n",
   "        _rkRoomsPut(pairing);   // ⭐v1.93 先放進積分賽房名單（寫入成功但這裡收到失敗時，回報與掛勾仍認得這間房）\n        await db.collection(RK_PAIR_COLL).insertOne(pairing);\n        if (m.phase !== 'verifying') {\n"
  ],
  [
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          m.commitUnknown = false;\n          _rkRoomsDone(code, now);\n",
   "          await db.collection(RK_PAIR_COLL).updateOne({ _id: pairing._id, status: 'playing' }, { $set: { status: 'void', voidReason: 'cancelled', doneAt: now } });\n          _rkRoomsDone(code, now);\n"
  ],
  [
   "        }\n        m.commitUnknown = false;\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n",
   "        }\n        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n"
  ],
  [
   "        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n        _rqRoomDone.set(m.id, { hostUid: m.hostUid, roomCode: code, at: now });\n        if (_rqRoomDone.size > 2000) { const _k = _rqRoomDone.keys().next().value; _rqRoomDone.delete(_k); }\n        } finally { if (m.phase === 'verifying') m.phase = 'create'; }\n",
   "        m.roomCode = code; m.phase = 'done'; m.doneAt = now;\n        } finally { if (m.phase === 'verifying') m.phase = 'create'; }\n"
  ],
  [
   "        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n        // ⭐v1.95 不在排隊、也沒有配對 ⇒ 沒有東西可取消：不讀設定（停用時直接呼叫也零 DB）\n        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return res.json(_rqView(me.uid, null, Date.now()));\n        const cfg = await _rkGetConfig();\n",
   "        if (_rqLeaveEpoch.size > 5000) _rqLeaveEpoch.clear();\n        const cfg = await _rkGetConfig();\n"
  ],
  [
   "          _rqRequeue(opp, '對手取消了配對，繼續配對', now);\n          _rqDropUser(me.uid, null, now);   // ⭐v1.95 先移出再等待（等待中同一人新的加入不會被這次取消移出）\n          // ⭐v1.95 寫入結果不明的配對被取消 ⇒ 資料庫若真的有那一筆就作廢（不復活、不卡位）\n          try { await _rqVoidIfCommitted(m, now); } catch (e) { /* 作廢失敗：之後的結算會因房間不在而作廢 */ }\n          return res.json(_rqView(me.uid, cfg, Date.now()));\n        }\n",
   "          _rqRequeue(opp, '對手取消了配對，繼續配對', now);\n        }\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.698';\n",
   " */\nexport const VERSION = '6.697';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  }\n  // >>> v6698-ranked-room-pending\n  /** ⭐v6.698 建房回報的結果是否「不確定」（伺服器可能已經寫入）：網路問題、伺服器 5xx、伺服器回「確認中」。4xx 的明確拒絕不算。 */\n  function cmReportUncertain(r: { ok: false; code: string; status: number }): boolean {\n    return r.code === 'network' || r.code === 'ranked-pending' || r.status >= 500;\n  }\n  // <<< v6698-ranked-room-pending\n  async function cmHostCreate(v: CasualMatchView, gen: number) {\n",
   "  }\n  async function cmHostCreate(v: CasualMatchView, gen: number) {\n"
  ],
  [
   "      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n      let seq = ++cmReqSeq;\n      let r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n      // >>> v6698-ranked-room-pending\n      // ⭐v6.698 積分賽：回報結果「不確定」（網路斷、逾時、伺服器 5xx／確認中）時，伺服器可能其實已經寫入正式配對\n      //   ⇒ 不可以先收掉房間；保留這間房、用同一個房號重送，直到伺服器給出確定的答案（成功或明確失敗）才決定。\n      //   重送有上限（約 36 秒，超過伺服器的建房期限）；仍不確定才當成失敗收房（伺服器端那筆配對會因房間不在而作廢）。\n      for (let _k = 0; cmKind === 'ranked' && !r.ok && cmReportUncertain(r) && _k < 12; _k++) {\n        if (gen !== cmGen) break;\n        await new Promise((res) => setTimeout(res, 3000));\n        if (gen !== cmGen) break;\n        seq = ++cmReqSeq;\n        r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n      }\n      // <<< v6698-ranked-room-pending\n      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }   // 這段時間離開了頁面／大廳 ⇒ 收掉房間\n",
   "      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }\n      const seq = ++cmReqSeq;\n      const r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind);\n      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }   // 這段時間離開了頁面／大廳 ⇒ 收掉房間\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.698\n",
   "6.697\n"
  ]
 ]
};

export function revertV6698IfPresent(path, source) {
  let text = revertV6699IfPresent(path, normEol(String(source)));
  const pairs = V6698_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6698 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
