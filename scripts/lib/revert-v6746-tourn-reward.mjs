// v6.746 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.745）。
//   歷史守衛的還原鏈由新到舊：revert-v6745 先呼叫本檔，把 v6.746 的改動退回 v6.745。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6747IfPresent } from './revert-v6747-ranked-page-match.mjs';   // ⭐v6.747：還原鏈由新到舊，先退回 v6.746

export const V6746_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n  ['rewardSiteChampion','錦標賽獎勵：網站賽冠軍加分',0,500,1], ['rewardSiteRunnerUp','錦標賽獎勵：網站賽亞軍加分',0,500,1], ['rewardSiteTop4','錦標賽獎勵：網站賽四強（3、4 名）加分',0,500,1],\n  ['rewardCommChampion','錦標賽獎勵：社群賽冠軍加分',0,500,1], ['rewardCommRunnerUp','錦標賽獎勵：社群賽亞軍加分',0,500,1], ['rewardCommTop4','錦標賽獎勵：社群賽四強（3、4 名）加分',0,500,1],\n  ['rewardMinPlayersSite','錦標賽獎勵：網站賽最少上場人數',2,256,1], ['rewardMinPlayersComm','錦標賽獎勵：社群賽最少上場人數',2,256,1], ['rewardSeasonCap','錦標賽獎勵：每人每季上限（手動調低分數不會退還額度）',0,5000,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）'],\n  ['tournRewardEnabled','啟用錦標賽名次獎勵積分（從開啟的那一刻起結束的賽事才發）']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n",
  "pairs": [
   [
    "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n  ['rewardSiteChampion','錦標賽獎勵：網站賽冠軍加分',0,500,1], ['rewardSiteRunnerUp','錦標賽獎勵：網站賽亞軍加分',0,500,1], ['rewardSiteTop4','錦標賽獎勵：網站賽四強（3、4 名）加分',0,500,1],\n  ['rewardCommChampion','錦標賽獎勵：社群賽冠軍加分',0,500,1], ['rewardCommRunnerUp','錦標賽獎勵：社群賽亞軍加分',0,500,1], ['rewardCommTop4','錦標賽獎勵：社群賽四強（3、4 名）加分',0,500,1],\n  ['rewardMinPlayersSite','錦標賽獎勵：網站賽最少上場人數',2,256,1], ['rewardMinPlayersComm','錦標賽獎勵：社群賽最少上場人數',2,256,1], ['rewardSeasonCap','錦標賽獎勵：每人每季上限（手動調低分數不會退還額度）',0,5000,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）'],\n  ['tournRewardEnabled','啟用錦標賽名次獎勵積分（從開啟的那一刻起結束的賽事才發）']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n",
    "\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1]];\nconst RK_BOOL_FIELDS = [['blockSameIp','同 IP 不配對'],['showOppTier','對戰中顯示對手階級'],['showOppRating','對戰中顯示對手分數'],\n  ['reportButton','「回報問題」按鈕'],['keepPrevSeasonFrames','新賽季保留上一季最高階級外框'],\n  ['clockEnabled','啟用個人計時（額度用完後每半回合 30 秒，到時電腦自動收尾）']];\nfunction rkWindowsText(ws) { return (ws || []).map(w => w.days.join('') + ' ' + w.start + '-' + w.end).join('\\n'); }\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.746';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.745';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      clockEnabled: false,            // ⭐v2.17 個人總時數計時（預設關）：額度用完後每半回合 30 秒，到時自動收尾\n      // ⭐v2.18 錦標賽名次獎勵積分（見 v218-tourn-reward；預設關）\n      tournRewardEnabled: false,\n      rewardSiteChampion: 60, rewardSiteRunnerUp: 40, rewardSiteTop4: 20,   // 網站賽：冠軍／亞軍／四強\n      rewardCommChampion: 20, rewardCommRunnerUp: 0, rewardCommTop4: 0,     // 社群賽\n      rewardMinPlayersSite: 8, rewardMinPlayersComm: 8,                     // 最少「真的有上場」人數\n      rewardSeasonCap: 200,           // 每人每季獎勵上限\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n",
  "pairs": [
   [
    "\n      clockEnabled: false,            // ⭐v2.17 個人總時數計時（預設關）：額度用完後每半回合 30 秒，到時自動收尾\n      // ⭐v2.18 錦標賽名次獎勵積分（見 v218-tourn-reward；預設關）\n      tournRewardEnabled: false,\n      rewardSiteChampion: 60, rewardSiteRunnerUp: 40, rewardSiteTop4: 20,   // 網站賽：冠軍／亞軍／四強\n      rewardCommChampion: 20, rewardCommRunnerUp: 0, rewardCommTop4: 0,     // 社群賽\n      rewardMinPlayersSite: 8, rewardMinPlayersComm: 8,                     // 最少「真的有上場」人數\n      rewardSeasonCap: 200,           // 每人每季獎勵上限\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n",
    "\n      clockEnabled: false,            // ⭐v2.17 個人總時數計時（預設關）：額度用完後每半回合 30 秒，到時自動收尾\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n"
   ],
   [
    "\n      out.clockEnabled = r.clockEnabled === true;\n      out.tournRewardEnabled = r.tournRewardEnabled === true;\n      for (const k of ['rewardSiteChampion', 'rewardSiteRunnerUp', 'rewardSiteTop4', 'rewardCommChampion', 'rewardCommRunnerUp', 'rewardCommTop4']) out[k] = _rkClampInt(r[k], 0, 500, D[k]);\n      out.rewardMinPlayersSite = _rkClampInt(r.rewardMinPlayersSite, 2, 256, D.rewardMinPlayersSite);\n      out.rewardMinPlayersComm = _rkClampInt(r.rewardMinPlayersComm, 2, 256, D.rewardMinPlayersComm);\n      out.rewardSeasonCap = _rkClampInt(r.rewardSeasonCap, 0, 5000, D.rewardSeasonCap);\n      out.rewardSince = Number.isFinite(r.rewardSince) ? r.rewardSince : 0;   // 開啟的時刻（伺服器寫；之前結束的賽事不補發）\n      out.clockMinutes = _rkClampInt(r.clockMinutes, 1, 120, D.clockMinutes);\n",
    "\n      out.clockEnabled = r.clockEnabled === true;\n      out.clockMinutes = _rkClampInt(r.clockMinutes, 1, 120, D.clockMinutes);\n"
   ],
   [
    "\n          if (!v || (v.winnerIdx !== 0 && v.winnerIdx !== 1)) throw new Error('結算依據不完整');\n          const r = await _rkWithPlayers([p.a.email, p.b.email], () => _rkApplyResult(p, v.winnerIdx, v.meta && typeof v.meta === 'object' ? v.meta : {}, cfg, Number(v.at) || nowMs));   // ⭐v2.18 與錦標賽獎勵入帳互斥\n          if (!r.ok) throw new Error(r.error || '結算失敗');\n",
    "\n          if (!v || (v.winnerIdx !== 0 && v.winnerIdx !== 1)) throw new Error('結算依據不完整');\n          const r = await _rkApplyResult(p, v.winnerIdx, v.meta && typeof v.meta === 'object' ? v.meta : {}, cfg, Number(v.at) || nowMs);\n          if (!r.ok) throw new Error(r.error || '結算失敗');\n"
   ],
   [
    "\n        const win = _rkWindowState(cfg, now);\n        _rkRewardKick(cfg);   // ⭐v2.18\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n",
    "\n        const win = _rkWindowState(cfg, now);\n        // ⭐v1.95 依賴查詢（賽季排序、玩家資料）在索引建好之後才執行；索引只在看得到積分賽的人第一次進來時建一次\n"
   ],
   [
    "\n          clockMin: cfg.clockEnabled ? cfg.clockMinutes : 0,   // ⭐v2.17 配對前的說明文字用\n          ...(cfg.tournRewardEnabled ? { reward: { site: [cfg.rewardSiteChampion, cfg.rewardSiteRunnerUp, cfg.rewardSiteTop4], comm: [cfg.rewardCommChampion, cfg.rewardCommRunnerUp, cfg.rewardCommTop4],\n            minSite: cfg.rewardMinPlayersSite, minComm: cfg.rewardMinPlayersComm, cap: cfg.rewardSeasonCap } } : {}),   // ⭐v2.18 積分賽頁說明用\n          me, frames,\n",
    "\n          clockMin: cfg.clockEnabled ? cfg.clockMinutes : 0,   // ⭐v2.17 配對前的說明文字用\n          me, frames,\n"
   ],
   [
    "\n\n    // >>> v218-tourn-reward\n    // ⭐v2.18（v6.746）錦標賽名次獎勵積分（站長 2026-12-22：「避免玩家都只玩積分賽不玩錦標賽」）：網站賽四強、社群賽冠軍加積分賽積分，全部 admin 可調。\n    //   ・不動錦標賽任何程式：最多每 5 分鐘讀一次「最近 3 天開打」的歸檔（重啟後第一次、超過 1 天沒掃過、季末結算看 14 天；startedAt 既有索引、只取 id 與結束時間），有新結束的才讀那一筆。沒開 ⇒ 零 DB。\n    //   ・兩段式：先寫獎勵單（rankedRewards，一場賽事一人一張，_id＝賽事＋email ⇒ 不會重複發），再入帳到 rankedPlayers。\n    //     還沒完成定級、有結果待複核、正在結算 ⇒ 先不入帳，之後的掃描再試（定級中加分會被定級賽的大幅調整吃掉）。\n    //   ・入帳與結算互斥（_rkWithPlayers，只看同一位玩家）：結算用 ver 比對，中間插進一筆加分會被判成衝突。\n    const RK_REWARD_COLL = 'rankedRewards';\n    const RK_RW_LOOKBACK_MS = 3 * 86400000, RK_RW_LOOKBACK_LONG_MS = 14 * 86400000;   // 平常往回看 3 天；超過 1 天沒成功掃過（含重啟後第一次、沒人開頁）與季末結算看 14 天\n    const RK_RW_PLACES = { champion: '冠軍', runnerUp: '亞軍', top4: '四強' };\n    const _rkBusyN = new Map();   // email → 正在結算的場數\n    let _rkRwNow = null;          // 正在入帳的那一筆 { email, p }\n    const _rkRwHold = new Set();  // 結算中途出錯的玩家（計畫可能已寫入、還沒套用完）：下一次讀過未續完名單之前不入帳\n    async function _rkWithPlayers(emails, fn) {\n      while (_rkRwNow && emails.includes(_rkRwNow.email)) await _rkRwNow.p;\n      for (const e of emails) _rkBusyN.set(e, (_rkBusyN.get(e) || 0) + 1);\n      try { return await fn(); } catch (err) { for (const e of emails) _rkRwHold.add(e); throw err; } finally { for (const e of emails) { const n = _rkBusyN.get(e) - 1; if (n > 0) _rkBusyN.set(e, n); else _rkBusyN.delete(e); } }\n    }\n    const _rkRewardPoints = (cfg, kind, place) => cfg['reward' + (kind === 'comm' ? 'Comm' : 'Site') + place[0].toUpperCase() + place.slice(1)] || 0;\n    /**\n     * 一場歸檔的名次：[{ uid, place }]。冠軍取歸檔的明確欄位；亞軍、四強用中央的名次推導（app.locals._detectCutPlacements），\n     *   亞軍：決賽恰好 2 人且包含冠軍。四強：準決賽恰好 4 人（瑞士制邊角會把整輪的人誤判成四強）；單淘汰每輪動態配對，\n     *   9～12 人這類人數的準決賽是「一場＋一個輪空」⇒ 3 人也算。推不出來的名次不發。\n     */\n    function _rkTournPlaces(a) {\n      const out = [], champ = a.championUid || null;\n      if (champ) out.push({ uid: champ, place: 'champion' });\n      const detect = app.locals && app.locals._detectCutPlacements;\n      let cut = null;\n      try { cut = typeof detect === 'function' ? detect(a.matches || []) : null; } catch (e) { cut = null; }\n      if (!champ || !cut || cut.finals.size !== 2 || !cut.finals.has(champ)) return out;\n      for (const uid of cut.finals) if (uid !== champ) out.push({ uid, place: 'runnerUp' });\n      if (cut.top4.size !== 4 && !(cut.top4.size === 3 && a.format === 'single-elim')) return out;\n      for (const uid of cut.top4) if (!cut.finals.has(uid)) out.push({ uid, place: 'top4' });\n      return out;\n    }\n    /** 真的有上場的人數（輪空、未進場判負、還沒開打就棄賽的場次不算；同 dprMatchPlayable）：最少參賽人數的判準，防止報名灌水。 */\n    function _rkTournPlayed(a) {\n      const s = new Set();\n      for (const m of a.matches || []) if (m && !m.bye && !m.noShow && !m.doubleNoShow && m.status === 'done' && Number(m.gameStartedAt) > 0) { if (m.p1uid) s.add(m.p1uid); if (m.p2uid) s.add(m.p2uid); }\n      return s.size;\n    }\n    let _rkRwIdx = null;\n    function _rkRewardIndexes() {\n      if (!_rkRwIdx) _rkRwIdx = Promise.all([\n        db.collection(RK_REWARD_COLL).createIndex({ status: 1, seasonId: 1 }),\n        db.collection(RK_REWARD_COLL).createIndex({ email: 1, seasonId: 1 }),\n      ]).then(() => true, (e) => { console.warn('[ranked] reward index failed:', e && e.message); _rkRwIdx = null; return false; });\n      return _rkRwIdx;\n    }\n    const _rkRwSeen = new Set();   // 這個行程已經處理完的賽事\n    /** 找出本季新結束的賽事，開獎勵單。功能開啟之前、本季開始之前（或結束之後）結束的賽事不發。 */\n    async function _rkRewardScan(cfg, season, now, back) {\n      const from = Math.max(Number(cfg.rewardSince) || now, season.startAt), to = Math.min(now, season.endAt);\n      const lite = await db.collection('tournamentArchives').find({ startedAt: { $gte: to - back } }, { projection: { finishedAt: 1 } }).limit(1000).toArray();\n      const fresh = lite.filter((a) => a.finishedAt >= from && a.finishedAt <= to && !_rkRwSeen.has(a._id));\n      if (!fresh.length) return 0;\n      const done = new Set((await db.collection(RK_REWARD_COLL).find({ _id: { $in: fresh.map((a) => 'ev|' + a._id) } }, { projection: { _id: 1 } }).toArray()).map((d) => d._id));\n      let made = 0;\n      for (const l of fresh) {\n        if (!done.has('ev|' + l._id)) {\n          const a = await db.collection('tournamentArchives').findOne({ _id: l._id }, { projection: { eventId: 1, eventName: 1, finishedAt: 1, championUid: 1, communityEvent: 1, format: 1, 'players.uid': 1, 'players.email': 1, matches: 1 } });\n          if (!a) continue;\n          const kind = a.communityEvent === true ? 'comm' : 'site';\n          const played = _rkTournPlayed(a), enough = played >= (kind === 'comm' ? cfg.rewardMinPlayersComm : cfg.rewardMinPlayersSite);\n          const mail = new Map((a.players || []).map((p) => [p.uid, _rkEmail(p.email)]));\n          for (const { uid, place } of enough ? _rkTournPlaces(a) : []) {\n            const email = mail.get(uid), points = _rkRewardPoints(cfg, kind, place);\n            if (!email || points <= 0) continue;\n            await db.collection(RK_REWARD_COLL).updateOne({ _id: a._id + '|' + email }, { $setOnInsert: { seasonId: season._id, email, eventId: a.eventId || null,\n              eventName: String(a.eventName || '錦標賽').slice(0, 60), kind, place, points, status: 'pending', finishedAt: a.finishedAt, createdAt: now } }, { upsert: true });\n            made++;\n          }\n          // 整場處理完才記「這場做過了」：之後 admin 改分數、重啟，都不會回頭補發或重算\n          await db.collection(RK_REWARD_COLL).updateOne({ _id: 'ev|' + a._id }, { $setOnInsert: { status: 'event', seasonId: season._id, kind, played, enough, createdAt: now } }, { upsert: true });\n        }\n        if (_rkRwSeen.size > 5000) _rkRwSeen.clear();\n        _rkRwSeen.add(l._id);\n      }\n      return made;\n    }\n    /** 這位玩家現在能不能入帳（定級完成、沒有結果待複核）。 */\n    const _rkRewardReady = (cfg, p) => !!p && !_rkIsPlacement(cfg, p.games) && !_rkOnHold(p) && Number.isFinite(p.rating);\n    /** 一張獎勵單入帳。回傳 'applied'｜'skipped'｜'wait'（之後再試）。 */\n    async function _rkRewardOne(rw, cfg, now, banned) {\n      const mark = (set) => db.collection(RK_REWARD_COLL).updateOne({ _id: rw._id, status: 'pending' }, { $set: set });\n      if (banned) { await mark({ status: 'skipped', skip: 'banned', appliedAt: now }); return 'skipped'; }\n      const pid = _rkPlayerId(rw.seasonId, rw.email);\n      const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pid });\n      if (!_rkRewardReady(cfg, cur)) return 'wait';\n      const ids = Array.isArray(cur.rewardIds) ? cur.rewardIds : [];\n      const had = ids.find((x) => x.id === rw._id);\n      if (had) { await mark({ status: 'applied', applied: had.pts, appliedAt: now }); return 'applied'; }   // 上次加完分、還沒改單子就中斷\n      const total = Number(cur.rewardTotal) || 0, pts = Math.min(rw.points, cfg.rewardSeasonCap - total);\n      if (pts <= 0) { await mark({ status: 'skipped', skip: 'cap', appliedAt: now }); return 'skipped'; }\n      const curVer = Number.isInteger(cur.ver) ? cur.ver : null, to = Math.round((cur.rating + pts) * 100) / 100, t = _rkTierIndex(cfg, to);\n      const set = { rating: to, ver: (curVer || 0) + 1, rewardTotal: total + pts, rewardIds: [...ids, { id: rw._id, pts }].slice(-200),\n        adjustments: [...(Array.isArray(cur.adjustments) ? cur.adjustments : []), { at: now, by: '系統', from: cur.rating, to, reason: '錦標賽獎勵：' + rw.eventName + ' ' + RK_RW_PLACES[rw.place] }].slice(-50) };\n      if (!Number.isInteger(cur.peakTier) || t > cur.peakTier) set.peakTier = t;\n      if (cur.peakRating == null || to > cur.peakRating) set.peakRating = to;\n      const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid, ver: curVer }, { $set: set });\n      if (!r || !r.matchedCount) return 'wait';\n      for (const e of _rqQueue.values()) if (e.email === rw.email && e.seasonId === rw.seasonId) e.rating = to;\n      await mark({ status: 'applied', applied: pts, before: cur.rating, after: to, appliedAt: now });\n      return 'applied';\n    }\n    /**\n     * 入帳：先用一次小查詢挑出「可以入帳的人」，只處理那些（只打錦標賽、還沒定級的人會一直等到季末，不可每 5 分鐘逐張重查，也不可擋住後面的人）。\n     * strict（季末結算）：可以入帳卻沒寫成 ⇒ 丟錯，讓結算擋下重試。\n     */\n    async function _rkRewardApply(cfg, season, now, strict) {\n      const all = await db.collection(RK_REWARD_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { seasonId: 1, email: 1, eventName: 1, place: 1, points: 1, finishedAt: 1 } }).limit(5000).toArray();\n      if (!all.length) return 0;\n      const mails = [...new Set(all.map((x) => x.email))], can = new Set();\n      for (let i = 0; i < mails.length; i += 500) {\n        const ps = await db.collection(RK_PLAYER_COLL).find({ _id: { $in: mails.slice(i, i + 500).map((e) => _rkPlayerId(season._id, e)) } }, { projection: { email: 1, games: 1, holds: 1, rating: 1 } }).toArray();\n        for (const p of ps) if (_rkRewardReady(cfg, p)) can.add(p.email);\n      }\n      const list = all.filter((x) => can.has(x.email)).sort((x, y) => (x.finishedAt || 0) - (y.finishedAt || 0));\n      if (!list.length) return 0;\n      // 還沒續完的結算（計畫已算好、還沒套用完：重啟或中途出錯）⇒ 那兩位先不入帳。先清記憶體名單再讀，讀的期間才出錯的會重新進名單\n      _rkRwHold.clear();\n      const mid = await db.collection(RK_MATCH_COLL).find({ status: 'pending', seasonId: season._id }, { projection: { a: 1, b: 1 } }).limit(500).toArray();\n      const hold = new Set(mid.flatMap((m) => [m.a, m.b]));\n      const bans = new Set((await db.collection(RK_BAN_COLL).find({ _id: { $in: [...can] }, active: true }, { projection: { _id: 1 } }).toArray()).map((b) => b._id));\n      let n = 0;\n      for (const rw of list) {\n        let r = 'wait';\n        if (!hold.has(rw.email) && !_rkRwHold.has(rw.email) && !_rkBusyN.has(rw.email)) {\n          const p = _rkRewardOne(rw, cfg, now, bans.has(rw.email));\n          _rkRwNow = { email: rw.email, p: p.then(() => {}, () => {}) };\n          try { r = await p; } finally { _rkRwNow = null; }\n        }\n        if (r === 'applied') n++;\n        else if (r === 'wait' && strict) {\n          const stuck = mid.filter((m) => m.a === rw.email || m.b === rw.email).map((m) => m._id);\n          throw Object.assign(new Error('ranked reward left pending'), { rkMsg: stuck.length ? '得獎者有還沒結算完成的比賽（' + stuck.slice(0, 5).join('、') + '）' : '還有獎勵沒有入帳' });\n        }\n      }\n      return n;\n    }\n    let _rkRwRun = null, _rkRwOkAt = 0;   // _rkRwOkAt：上次成功掃描的時刻\n    /** 掃描＋入帳（同時只跑一個）。給 season ＝季末結算：已開出的獎勵單不看開關一律入帳，任何一步失敗都丟錯。 */\n    function _rkRewardSweep(cfg, season) {\n      if (_rkRwRun) return season ? _rkRwRun.catch(() => {}).then(() => _rkRewardSweep(cfg, season)) : _rkRwRun;\n      _rkRwRun = (async () => {\n        const on = cfg.tournRewardEnabled && !_rkDisabled(cfg);\n        if (!on && !season) return 0;\n        const now = Date.now(), se = season || await _rkSeasonCached(now);\n        if (!se) return 0;\n        if (on) {\n          if (!(await _rkRewardIndexes())) { if (season) throw Object.assign(new Error('ranked reward index not ready'), { rkMsg: '獎勵索引尚未就緒' }); return 0; }\n          await _rkRewardScan(cfg, se, now, season || now - _rkRwOkAt > 86400000 ? RK_RW_LOOKBACK_LONG_MS : RK_RW_LOOKBACK_MS);\n          if (!season) _rkRwOkAt = now;\n        }\n        const n = await _rkRewardApply(cfg, se, now, !!season);\n        if (n) console.log('[ranked] 錦標賽獎勵入帳', n);\n        return n;\n      })().finally(() => { _rkRwRun = null; });\n      return _rkRwRun;\n    }\n    /**\n     * 功能開著時，最多每 5 分鐘在背景掃一次：由狀態頁、排行榜的讀取順便觸發（不等它、不影響那次回應），不另開全站計時器。\n     *   沒有人讀 ⇒ 先不掃；隔很久才有人讀時會往回看 14 天，季末結算也會自己掃一次。沒開 ⇒ 只是一個布林判斷。\n     */\n    let _rkRwAt = 0;\n    function _rkRewardKick(cfg) {\n      const now = Date.now();\n      if (!cfg.tournRewardEnabled || now - _rkRwAt < 5 * 60 * 1000) return;\n      _rkRwAt = now;\n      _rkRewardSweep(cfg).catch((e) => console.warn('[ranked] reward sweep failed:', e && e.message));\n    }\n    /** 積分賽頁：本人本季的獎勵（最多 20 筆，新到舊）。讀不到 ⇒ 空的，不影響最近對戰紀錄。 */\n    async function _rkMyRewards(cfg, email, season) {\n      if (!cfg.tournRewardEnabled || !(await _rkRewardIndexes())) return [];\n      const l = await db.collection(RK_REWARD_COLL).find({ email, seasonId: season._id }, { projection: { eventName: 1, place: 1, points: 1, applied: 1, status: 1, skip: 1, finishedAt: 1 } }).limit(200).toArray();\n      return l.sort((x, y) => (y.finishedAt || 0) - (x.finishedAt || 0)).slice(0, 20).map((r) => ({ at: r.finishedAt || null, event: r.eventName, place: r.place,\n        points: r.status === 'applied' && Number.isFinite(r.applied) ? r.applied : r.points, status: r.status, skip: r.skip || null }));\n    }\n    // <<< v218-tourn-reward\n    // >>> v215-ranked-player-pages\n",
    "\n\n    // >>> v215-ranked-player-pages\n"
   ],
   [
    "\n    /**\n     * ⭐v2.18（站長 2026-12-22：排行榜一堆人顯示「玩家」）名片沒填暱稱、也還沒有積分賽暱稱（v6.743 起配對才會記）的人：\n     *   補上「最後一次報名錦標賽時填的暱稱」（與好友名單同一支 _frLatestNicks：一發批次、走索引、不會是 email 前綴）。\n     *   每人 1 小時最多查一次（查無也記）；索引沒好或查詢失敗 ⇒ 這次不補、不記，頁面照常。\n     */\n    const _rkRegNick = new Map();   // email → { nick, at }\n    async function _rkRegNicks(emails) {\n      const now = Date.now(), need = [...new Set(emails)].filter((e) => { const c = _rkRegNick.get(e); return !c || now - c.at >= 3600000; });\n      if (need.length && typeof _frLatestNicks === 'function') {\n        try {\n          if (await _frRegIndexReady()) {\n            const y = app.locals && app.locals._adminScanYield, m = await _frLatestNicks(need, typeof y === 'function' ? y : () => null);\n            if (_rkRegNick.size > 5000) _rkRegNick.clear();\n            for (const e of need) _rkRegNick.set(e, { nick: m.get(e) || '', at: now });\n          }\n        } catch (e) { console.warn('[ranked] reg nicks failed:', e && e.message); }\n      }\n      return (e) => (_rkRegNick.get(e) || { nick: '' }).nick;\n    }\n    /**\n     * ⭐v2.16（複審 P3-D）積分賽頁用的賽季讀取：讀取失敗（undefined）要回 503，不可說成「沒有賽季」；\n",
    "\n    /**\n     * ⭐v2.16（複審 P3-D）積分賽頁用的賽季讀取：讀取失敗（undefined）要回 503，不可說成「沒有賽季」；\n"
   ],
   [
    "\n          const prof = await _rkProfilesOf(rows.map((r) => r.email));\n          const reg = await _rkRegNicks(rows.filter((r) => !r.nick && !(prof.get(r.email) || {}).nick).map((r) => r.email));   // ⭐v2.18\n          const full = rows.map((r) => {\n",
    "\n          const prof = await _rkProfilesOf(rows.map((r) => r.email));\n          const full = rows.map((r) => {\n"
   ],
   [
    "\n            return { rank: r.rank, email: r.email, rating: r.rating, wins: r.wins, losses: r.losses, games: r.games, tier: r.tier,\n              nick: (pf && pf.nick) || r.nick || reg(r.email) || '玩家', avatar: pf ? pf.avatar : null, avatarFrame: pf ? pf.avatarFrame : null,\n              profileKey: pf ? pf.profileKey : '' };\n",
    "\n            return { rank: r.rank, email: r.email, rating: r.rating, wins: r.wins, losses: r.losses, games: r.games, tier: r.tier,\n              nick: (pf && pf.nick) || r.nick || '玩家', avatar: pf ? pf.avatar : null, avatarFrame: pf ? pf.avatarFrame : null,\n              profileKey: pf ? pf.profileKey : '' };\n"
   ],
   [
    "\n        if (season === undefined) return res.status(503).json({ rankedApi: 1, error: '排行榜暫時讀不到，請稍後再試' });\n        _rkRewardKick(cfg);   // ⭐v2.18\n        _rkMaybeRevalidateFrames(cfg, season);   // ⭐v2.15 每季一次（只掛在積分賽頁的排行榜；記憶體判斷，做完前每個行程最多每 5 分鐘一次條件寫入；大廳狀態頁不動）\n",
    "\n        if (season === undefined) return res.status(503).json({ rankedApi: 1, error: '排行榜暫時讀不到，請稍後再試' });\n        _rkMaybeRevalidateFrames(cfg, season);   // ⭐v2.15 每季一次（只掛在積分賽頁的排行榜；記憶體判斷，做完前每個行程最多每 5 分鐘一次條件寫入；大廳狀態頁不動）\n"
   ],
   [
    "\n      const prof = await _rkProfilesOf(oppEmails);\n      const pairNick = (m) => { const x = pm.get(m._id); return _rkPairNick(x ? (m.a === email ? x.b : x.a) : null); };\n      const reg = await _rkRegNicks(oppEmails.filter((e, i) => !(prof.get(e) || {}).nick && !pairNick(played[i])));   // ⭐v2.18\n      return played.map((m, i) => {\n",
    "\n      const prof = await _rkProfilesOf(oppEmails);\n      return played.map((m, i) => {\n"
   ],
   [
    "\n          before: scored ? rt(m.before, side) : null, after: scored ? rt(m.after, side) : null,\n          oppNick: (pf && pf.nick) || _rkPairNick(opp) || reg(oppEmails[i]) || '玩家',\n          // 對手階級：沿用配對畫面的規則（admin 關掉「顯示對手階級」或對手當時定級中 ⇒ 不給）\n",
    "\n          before: scored ? rt(m.before, side) : null, after: scored ? rt(m.after, side) : null,\n          oppNick: (pf && pf.nick) || _rkPairNick(opp) || '玩家',\n          // 對手階級：沿用配對畫面的規則（admin 關掉「顯示對手階級」或對手當時定級中 ⇒ 不給）\n"
   ],
   [
    "\n        const rows = await _rkHistoryCached(email, season, cfg, gen, now);\n        const rewards = await _rkMyRewards(cfg, email, season).catch(() => []);   // ⭐v2.18\n        res.json({ rankedApi: 1, visible: true, rows, ...(rewards.length ? { rewards } : {}) });\n      } catch (e) {\n",
    "\n        const rows = await _rkHistoryCached(email, season, cfg, gen, now);\n        res.json({ rankedApi: 1, visible: true, rows });\n      } catch (e) {\n"
   ],
   [
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince });\n        if (cfg.tournRewardEnabled && !cur.tournRewardEnabled) cfg.rewardSince = Date.now();   // ⭐v2.18 關→開：從這一刻起結束的賽事才發\n        await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' },\n",
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch });\n        await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' },\n"
   ],
   [
    "\n        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;\n        _rkRewardKick(cfg);   // ⭐v2.18\n        res.json({ rankedApi: 1, ok: true, config: cfg });\n",
    "\n        _rkCfgGen++; _rkCfgCache = cfg; _rkCfgAt = Date.now(); _rkCfgOk = true;\n        res.json({ rankedApi: 1, ok: true, config: cfg });\n"
   ],
   [
    "\n            counts.pairings = (await db.collection(RK_PAIR_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n            await db.collection('rankedRewards').deleteMany({ seasonId: s._id });   // ⭐v2.18 錦標賽獎勵單一併清\n            await db.collection(RK_SEASON_COLL).deleteOne({ _id: s._id });\n",
    "\n            counts.pairings = (await db.collection(RK_PAIR_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n            await db.collection(RK_SEASON_COLL).deleteOne({ _id: s._id });\n"
   ],
   [
    "\n      }\n      // ⭐v2.18 結算前先把本季的錦標賽獎勵入帳（失敗就擋下：名次會永久保存）\n      try { await _rkRewardSweep(cfg, s); } catch (e) {\n        console.warn('[ranked] 結算前獎勵入帳失敗:', e && e.message);\n        return { ok: false, code: 503, error: '錦標賽獎勵入帳失敗，請稍後再結算：' + ((e && e.rkMsg) || '資料庫錯誤') };   // 資料庫的原始訊息可能帶 email（單子的 _id）⇒ 只進 log\n      }\n      const size = cfg.leaderboardSize;\n",
    "\n      }\n      const size = cfg.leaderboardSize;\n"
   ],
   [
    "\n      if (!r || !r.matchedCount) return { ok: false, code: 409, error: '這個賽季已經結算過了' };\n      // ⭐v2.18 本季沒完成定級的人，獎勵單就此結束（不跨季）；清不掉不影響結算\n      try { await db.collection('rankedRewards').updateMany({ status: 'pending', seasonId: s._id }, { $set: { status: 'skipped', skip: 'season-ended', appliedAt: nowMs } }); } catch (e) { /* best-effort */ }\n      return { ok: true, count: standings.length };\n",
    "\n      if (!r || !r.matchedCount) return { ok: false, code: 409, error: '這個賽季已經結算過了' };\n      return { ok: true, count: standings.length };\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *   ⭐v6.742 起（站長 2026-12-21 正式開放）：總開關打開後所有登入玩家可用。\n *   ⭐v6.746 起：對戰頁只有從積分賽頁進來（?ranked=1）或人在積分賽房裡才讀一次狀態，不輪詢；一般線上大廳一個請求都不發。\n *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。\n",
  "pairs": [
   [
    "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *   ⭐v6.742 起（站長 2026-12-21 正式開放）：總開關打開後所有登入玩家可用。\n *   ⭐v6.746 起：對戰頁只有從積分賽頁進來（?ranked=1）或人在積分賽房裡才讀一次狀態，不輪詢；一般線上大廳一個請求都不發。\n *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。\n",
    "\n *   一般玩家打開網站時，這裡一個請求都不發。\n *   ⭐v6.742 起（站長 2026-12-21 正式開放）：已登入玩家進線上對戰大廳（或人在積分賽房裡）時讀一次狀態，不輪詢；\n *     總開關關閉且測試名單空時，伺服器零 DB 直接回不可見。\n"
   ],
   [
    "\n  frames?: string[];\n  /** ⭐v6.746 錦標賽名次獎勵積分（沒開 ⇒ 沒有這個欄位）：[冠軍, 亞軍, 四強]、最少上場人數、每季上限 */\n  reward?: { site: number[]; comm: number[]; minSite: number; minComm: number; cap: number };\n  /** ⭐v6.745 個人計時：每人每場總額度（分鐘；0＝沒開） */\n",
    "\n  frames?: string[];\n  /** ⭐v6.745 個人計時：每人每場總額度（分鐘；0＝沒開） */\n"
   ],
   [
    "\n\n/** ⭐v6.746 錦標賽獎勵的一筆 */\nexport interface RankedRewardRow { at: number | null; event: string; place: 'champion' | 'runnerUp' | 'top4'; points: number; status: 'pending' | 'applied' | 'skipped'; skip: string | null }\n/** ⭐v6.743 本人本季最近 20 場（要登入）。打開積分賽頁時讀一次，不輪詢。 */\nexport async function rankedHistory(): Promise<{ visible: boolean; rows: RankedHistoryRow[]; rewards: RankedRewardRow[] } | null> {\n  const r = await call('GET', '/api/ranked/history');\n  if (!r.ok || !r.data) return null;\n  return { visible: r.data.visible === true, rows: Array.isArray(r.data.rows) ? r.data.rows : [], rewards: Array.isArray(r.data.rewards) ? r.data.rewards : [] };\n}\n",
    "\n\n/** ⭐v6.743 本人本季最近 20 場（要登入）。打開積分賽頁時讀一次，不輪詢。 */\nexport async function rankedHistory(): Promise<{ visible: boolean; rows: RankedHistoryRow[] } | null> {\n  const r = await call('GET', '/api/ranked/history');\n  if (!r.ok || !r.data) return null;\n  return { visible: r.data.visible === true, rows: Array.isArray(r.data.rows) ? r.data.rows : [] };\n}\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-view.ts": {
  "marker": "\n\n/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */\nexport function rankedRewardRule(points: readonly number[] | null | undefined, minPlayers: number): string {\n  const names = ['冠軍', '亞軍', '四強'];\n  const parts = (points ?? []).slice(0, 3).map((p, i) => (p > 0 ? names[i] + ' +' + p : '')).filter(Boolean);\n  return parts.length ? parts.join('、') + '（至少 ' + minPlayers + ' 人上場）' : '';\n}\n/** ⭐v6.746 一筆獎勵的狀態文字（placing：本人還在定級）。 */\nexport function rankedRewardNote(r: { status: string; skip?: string | null }, placing: boolean): string {\n  if (r.status === 'applied') return '已入帳';\n  if (r.status === 'skipped') return r.skip === 'cap' ? '已達本季上限' : '未發放';\n  return placing ? '完成定級後入帳' : '等待入帳';\n}\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.746 錦標賽獎勵說明：一種賽事一行（全部是 0 ⇒ 空字串，不顯示）。 */\nexport function rankedRewardRule(points: readonly number[] | null | undefined, minPlayers: number): string {\n  const names = ['冠軍', '亞軍', '四強'];\n  const parts = (points ?? []).slice(0, 3).map((p, i) => (p > 0 ? names[i] + ' +' + p : '')).filter(Boolean);\n  return parts.length ? parts.join('、') + '（至少 ' + minPlayers + ' 人上場）' : '';\n}\n/** ⭐v6.746 一筆獎勵的狀態文字（placing：本人還在定級）。 */\nexport function rankedRewardNote(r: { status: string; skip?: string | null }, placing: boolean): string {\n  if (r.status === 'applied') return '已入帳';\n  if (r.status === 'skipped') return r.skip === 'cap' ? '已達本季上限' : '未發放';\n  return placing ? '完成定級後入帳' : '等待入帳';\n}\n",
    "\n"
   ]
  ]
 },
 "src/lib/profile/PlayerProfileModal.svelte": {
  "marker": "\n        loadedTarget = t;\n        // ⭐v6.746 名片沒有名字時，用點進來的那一列顯示的名字（排行榜與名片不可一個有名字、一個是「玩家」）\n        card = res.data.nick === '玩家' && t.fallbackNick ? { ...res.data, nick: t.fallbackNick } : res.data;\n      } else {\n",
  "pairs": [
   [
    "\n        loadedTarget = t;\n        // ⭐v6.746 名片沒有名字時，用點進來的那一列顯示的名字（排行榜與名片不可一個有名字、一個是「玩家」）\n        card = res.data.nick === '玩家' && t.fallbackNick ? { ...res.data, nick: t.fallbackNick } : res.data;\n      } else {\n",
    "\n        loadedTarget = t;\n        card = res.data;\n      } else {\n"
   ]
  ]
 },
 "src/routes/friends/+page.svelte": {
  "marker": "\n  function afterAct(fid: string) { if (dmState && dmState.fid === fid) closeDm(); }\n  function openFriendProfile(r: FriendRow) { profileTarget = { fid: r.fid, fallbackNick: r.nick }; }\n</script>\n",
  "pairs": [
   [
    "\n  function afterAct(fid: string) { if (dmState && dmState.fid === fid) closeDm(); }\n  function openFriendProfile(r: FriendRow) { profileTarget = { fid: r.fid, fallbackNick: r.nick }; }\n</script>\n",
    "\n  function afterAct(fid: string) { if (dmState && dmState.fid === fid) closeDm(); }\n  function openFriendProfile(r: FriendRow) { profileTarget = { fid: r.fid, fallbackNick: r.alias || r.nick }; }\n</script>\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  }\n  // ⭐v6.746（站長 2026-12-22：「線上連線對戰裡面的積分賽配對也可以拿掉了」）：平常的線上大廳不再顯示積分賽，也不讀它的狀態；\n  //   入口條件：從積分賽頁「開始積分賽配對」進來（/game?mode=online&ranked=1；配對流程與選牌組仍在這一頁），\n  //   或「人在積分賽房裡」（對戰中重新整理後也要讀到階級名稱，結算文字才完整；審查 P3）。\n",
  "pairs": [
   [
    "\n  }\n  // ⭐v6.746（站長 2026-12-22：「線上連線對戰裡面的積分賽配對也可以拿掉了」）：平常的線上大廳不再顯示積分賽，也不讀它的狀態；\n  //   入口條件：從積分賽頁「開始積分賽配對」進來（/game?mode=online&ranked=1；配對流程與選牌組仍在這一頁），\n  //   或「人在積分賽房裡」（對戰中重新整理後也要讀到階級名稱，結算文字才完整；審查 P3）。\n",
    "\n  }\n  // ⭐v6.742（站長 2026-12-21：「先直接把測試的入口改成正式入口，讓玩家們能先玩」）\n  //   入口條件：隱藏網址 ?ranked=1（舊測試方式，保留），或「已登入、在線上對戰的大廳（加入／選擇／建立房間）」，\n  //   或「人在積分賽房裡」（對戰中重新整理後也要讀到階級名稱，結算文字才完整；審查 P3）。\n"
   ],
   [
    "\n  //   本機對戰、錦標賽、一般房間內都不發。按鈕仍要伺服器回「看得到」（總開關開或在測試名單）才出現。\n  //   ⚠ 初始化當下讀 location.search：站內導覽是先換網址再建元件，所以讀得到；若日後開啟 SvelteKit 的 forkPreloads 要改讀 page.url。\n  const rkEntryUrl = rankedEntryRequested(typeof location !== 'undefined' ? location.search : '');\n  const rkEntry = $derived(rkEntryUrl || (!!rkRoomCode && roomCode === rkRoomCode));\n  let rkStatus = $state<RankedStatus | null>(null);\n  let rkStatusLoaded = false;\n  let rkStatusFailed = $state(false);   // ⭐v6.746 讀取失敗（從積分賽頁進來時要說明並可重試）\n  // 這一間是積分賽房（對局結束時要回報）。存在本分頁的 sessionStorage：重新整理後仍認得（不發請求）\n",
    "\n  //   本機對戰、錦標賽、一般房間內都不發。按鈕仍要伺服器回「看得到」（總開關開或在測試名單）才出現。\n  const rkEntryUrl = rankedEntryRequested(typeof location !== 'undefined' ? location.search : '');\n  const rkEntry = $derived(rkEntryUrl || (!isTournament && mode === 'online' && (onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create')) || (!!rkRoomCode && roomCode === rkRoomCode));\n  let rkStatus = $state<RankedStatus | null>(null);\n  let rkStatusLoaded = false;\n  // 這一間是積分賽房（對局結束時要回報）。存在本分頁的 sessionStorage：重新整理後仍認得（不發請求）\n"
   ],
   [
    "\n  // 換帳號後才回來的舊請求不可蓋掉新帳號的狀態（複審 P3）：回應時帳號還是同一個才採用\n  function rkAdoptStatusFor(uid: string) { return (st: RankedStatus | null) => { if ((firebaseUser?.uid ?? '') === uid) { rkStatus = st; rkStatusFailed = !st; } }; }\n  let rkStatusNonce = $state(0);   // 打完一場結算成功後 +1 ⇒ 重讀一次（大廳按鈕上的本季分數／勝敗才會更新）\n",
    "\n  // 換帳號後才回來的舊請求不可蓋掉新帳號的狀態（複審 P3）：回應時帳號還是同一個才採用\n  function rkAdoptStatusFor(uid: string) { return (st: RankedStatus | null) => { if ((firebaseUser?.uid ?? '') === uid) rkStatus = st; }; }\n  let rkStatusNonce = $state(0);   // 打完一場結算成功後 +1 ⇒ 重讀一次（大廳按鈕上的本季分數／勝敗才會更新）\n"
   ],
   [
    "\n    void rankedStatus().then(rkAdoptStatusFor(firebaseUser.uid));\n  });\n  // ⭐v6.746 從積分賽頁進來 ⇒ 直接展開積分賽的選牌組表單（只做一次；之後照玩家自己收合）。\n  //   沒登入 ⇒ 也展開（表單裡就是登入按鈕）；沒有賽季／不在開放時段 ⇒ 不展開，卡片上會寫原因。\n  let rkAutoOpened = false;\n  $effect(() => {\n    if (!rkEntryUrl || rkAutoOpened || mode !== 'online' || authInitializing) return;\n    if (!isAnonymous && !rkStatus) return;\n    rkAutoOpened = true;\n    if (!isAnonymous && !(rkStatus?.visible && rkStatus.season && rkStatus.open)) return;\n    untrack(() => { if (cmActive || cmOpen) return; cmFormKind = 'ranked'; cmOpen = true; cmError = ''; if (!cmDeckId) cmFirstPref = _readLastFirstPref(); });\n  });\n",
    "\n    void rankedStatus().then(rkAdoptStatusFor(firebaseUser.uid));\n  });\n"
   ],
   [
    "\n    <FriendsPanel embedded ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={dmAfterAct} foot={dmFoot}\n      onprofile={(r) => openProfileModal({ fid: r.fid, fallbackNick: r.nick })}\n      rooms={acctRoomsOn ? openRooms : undefined}\n",
    "\n    <FriendsPanel embedded ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={dmAfterAct} foot={dmFoot}\n      onprofile={(r) => openProfileModal({ fid: r.fid, fallbackNick: r.alias || r.nick })}\n      rooms={acctRoomsOn ? openRooms : undefined}\n"
   ],
   [
    "\n              </button>\n              <!-- ⭐v6.693 積分賽；⭐v6.746 起只有從積分賽頁進來（?ranked=1）才出現，而且伺服器要回「看得到」（總開關開或在測試名單） -->\n              {#if rkEntry && rkStatus?.visible}\n",
    "\n              </button>\n              <!-- ⭐v6.693 積分賽；⭐v6.741 起線上大廳就是正式入口：伺服器回「看得到」（總開關開或在測試名單）才出現 -->\n              {#if rkEntry && rkStatus?.visible}\n"
   ],
   [
    "\n                <a class=\"btn-link rk-board-link\" href=\"{base}/ranked\">📊 我的積分・排行榜 →</a>\n              {:else if rkEntryUrl && rkStatusFailed}\n                <p class=\"warn\">暫時讀不到積分賽，上面的「自動配對」不是積分賽。<button class=\"btn-link\" onclick={() => { rkStatusLoaded = false; rkStatusFailed = false; rkStatusNonce++; }}>重試</button></p>\n              {/if}\n",
    "\n                <a class=\"btn-link rk-board-link\" href=\"{base}/ranked\">📊 我的積分・排行榜 →</a>\n              {/if}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.746';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.746';\n",
    "\n */\nexport const VERSION = '6.745';\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n    rankedStatus, rankedLeaderboard, rankedHistory, rankedBlockText,\n    type RankedStatus, type RankedBoard, type RankedHistoryRow, type RankedRewardRow,\n  } from '$lib/ranked/ranked-api';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n\n",
  "pairs": [
   [
    "\n    rankedStatus, rankedLeaderboard, rankedHistory, rankedBlockText,\n    type RankedStatus, type RankedBoard, type RankedHistoryRow, type RankedRewardRow,\n  } from '$lib/ranked/ranked-api';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n\n",
    "\n    rankedStatus, rankedLeaderboard, rankedHistory, rankedBlockText,\n    type RankedStatus, type RankedBoard, type RankedHistoryRow,\n  } from '$lib/ranked/ranked-api';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText } from '$lib/ranked/ranked-view';\n\n"
   ],
   [
    "\n  let hist = $state<RankedHistoryRow[] | null>(null);\n  let rewards = $state<RankedRewardRow[]>([]);   // ⭐v6.746 錦標賽獎勵\n  let uid = $state('');\n",
    "\n  let hist = $state<RankedHistoryRow[] | null>(null);\n  let uid = $state('');\n"
   ],
   [
    "\n    if (seq !== loadSeq) return;   // 讀取期間換了帳號 ⇒ 舊結果不採用\n    status = st; board = lb; hist = hs ? hs.rows : null; rewards = hs ? hs.rewards : [];\n    loading = false;\n",
    "\n    if (seq !== loadSeq) return;   // 讀取期間換了帳號 ⇒ 舊結果不採用\n    status = st; board = lb; hist = hs ? hs.rows : null;\n    loading = false;\n"
   ],
   [
    "\n    {#snippet actions()}\n      {#if status?.visible && status.season}<a href=\"{base}/game?mode=online&ranked=1\">⚔️ 開始積分賽配對</a>{/if}\n    {/snippet}\n",
    "\n    {#snippet actions()}\n      {#if status?.visible && status.season}<a href=\"{base}/game?mode=online\">⚔️ 開始積分賽配對</a>{/if}\n    {/snippet}\n"
   ],
   [
    "\n          </section>\n\n          {#if status?.reward && (rankedRewardRule(status.reward.site, status.reward.minSite) || rankedRewardRule(status.reward.comm, status.reward.minComm))}\n            <!-- ⭐v6.746 錦標賽名次獎勵積分 -->\n            <section class=\"card\" aria-label=\"錦標賽獎勵積分\">\n              <h2>🏆 錦標賽獎勵積分 <small><a class=\"rw-link\" href=\"{base}/tournament\">前往錦標賽 →</a></small></h2>\n              <dl class=\"rw-rule\">\n                {#if rankedRewardRule(status.reward.site, status.reward.minSite)}<dt>網站賽</dt><dd>{rankedRewardRule(status.reward.site, status.reward.minSite)}</dd>{/if}\n                {#if rankedRewardRule(status.reward.comm, status.reward.minComm)}<dt>社群賽</dt><dd>{rankedRewardRule(status.reward.comm, status.reward.minComm)}</dd>{/if}\n              </dl>\n              <p class=\"note\">賽事結束後陸續入帳；定級中的玩家會在完成定級後入帳。每人每季最多 {status.reward.cap} 分。</p>\n              {#if rewards.length}\n                <ul class=\"rw-list\">\n                  {#each rewards as r, i (i)}\n                    <li><span class=\"rw-ev\">{r.event}</span><span class=\"rw-pl\">{r.place === 'champion' ? '冠軍' : r.place === 'runnerUp' ? '亞軍' : '四強'}</span><b class:off={r.status !== 'applied'}>+{r.points}</b><span class=\"rw-st\">{rankedRewardNote(r, me?.placement ?? true)}</span></li>\n                  {/each}\n                </ul>\n              {/if}\n            </section>\n          {/if}\n\n",
    "\n          </section>\n\n"
   ],
   [
    "\n  .pl > .pl-nick { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .rw-link { color: var(--ui-accent); font-weight: 600; }\n  .rw-rule { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 0; font-size: 14px; }\n  .rw-rule dt { font-weight: 700; } .rw-rule dd { margin: 0; }\n  .rw-list { list-style: none; margin: 10px 0 0; padding: 0; }\n  .rw-list li { display: flex; align-items: baseline; gap: 8px; padding: 7px 2px; border-top: 1px solid var(--ui-border); font-size: 14px; }\n  .rw-ev { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .rw-pl, .rw-st { flex: none; font-size: 12px; color: var(--ui-text-muted); }\n  .rw-list b { flex: none; color: var(--ui-accent); font-variant-numeric: tabular-nums; } .rw-list b.off { color: var(--ui-text-muted); }\n  .rk-retry { margin-top: 8px; padding: 8px 16px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }\n",
    "\n  .pl > .pl-nick { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }\n  .rk-retry { margin-top: 8px; padding: 8px 16px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n        <div class=\"log-body\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n        <div class=\"log-body\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.689</span> <b>修正二連打與祭典樂舞的招式選擇</b><br>二連打可以在第二次換用當下能使用的招式。祭典樂舞的兩次皆限持有的招式。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.728\">手機盤面與手牌的小圖遇到問題時，會優先嘗試另一個縮圖來源，減少改抓大圖造成的等待。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.691\">小霞的暴鯉龍、蟲蟲恐慌等招式在結算後才顯示確切傷害。烏賊王附有燃火能量，使用技能操控借用極限鑽時，依官方判例造成 330 點傷害。其他同類招式的增傷與追加傷害亦已校正。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.691\">小霞的暴鯉龍、蟲蟲恐慌等招式在結算後才顯示確切傷害。烏賊王附有燃火能量，使用技能操控借用極限鑽時，依官方判例造成 330 點傷害。其他同類招式的增傷與追加傷害亦已校正。</div>\n<div class=\"log-body\" data-ver=\"v6.690\">修正超級烈空坐帽子、招式學習器 螢石、核心記憶碟的手牌提示，並避免受撼盪拳影響時誤擲硬幣或丟棄道具。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n        <div class=\"log-body\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n        <div class=\"log-body\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.745</span> <b>積分賽新增個人總時間</b><br>積分賽可啟用每人每場的總時間：額度用完後每半回合 30 秒，時間到由電腦自動結束回合（規則與錦標賽相同）。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.729\">\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n        <div class=\"log-body\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.690\">\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.746\n",
  "pairs": [
   [
    "6.746\n",
    "6.745\n"
   ]
  ]
 }
};

export function revertV6746IfPresent(path, source) {
  const edit = V6746_EDITS[path];
  let text = revertV6747IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6746 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
