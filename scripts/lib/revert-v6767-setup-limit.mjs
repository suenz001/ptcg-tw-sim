// v6.767 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.766）。
//   歷史守衛的還原鏈由新到舊：revert-v6766 先呼叫本檔，把 v6.767 的改動退回 v6.766。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6768IfPresent } from './revert-v6768-win-lose-gain.mjs';

export const V6767_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.06</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.06</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.05</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.06</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.05</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n  ['setupMinutes','開局準備：輪到自己準備時總共幾分鐘，超過自動判負（換寶可夢不會重新算；只影響之後配對的對局）',1,10,1], ['setupBothMinutes','開局準備：雙方都沒準備好，幾分鐘後取消這一場、不計分（只影響之後配對的對局）',2,9,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n",
    "\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n"
   ],
   [
    "\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n  ['時間', ['clockEnabled','clockMinutes','idleMinutes','setupMinutes','setupBothMinutes']],\n  ['錦標賽獎勵', ['tournRewardEnabled','rewardSiteChampion','rewardSiteRunnerUp','rewardSiteTop4','rewardCommChampion','rewardCommRunnerUp','rewardCommTop4','rewardMinPlayersSite','rewardMinPlayersComm','rewardSeasonCap']],\n",
    "\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n  ['時間', ['clockEnabled','clockMinutes','idleMinutes']],\n  ['錦標賽獎勵', ['tournRewardEnabled','rewardSiteChampion','rewardSiteRunnerUp','rewardSiteTop4','rewardCommChampion','rewardCommRunnerUp','rewardCommTop4','rewardMinPlayersSite','rewardMinPlayersComm','rewardSeasonCap']],\n"
   ],
   [
    "\n};\nconst RK_VOID_REASONS = { cancelled:'配對取消', 'room-gone':'房間已不存在', 'never-started':'沒有開打', 'setup-timeout':'開局雙方都沒準備好', stale:'長時間無人在線', unverifiable:'結果無法驗證',\n  'game-changed':'對局與配對不符', 'admin-voided':'管理員作廢', 'admin-reverted':'管理員撤銷', 'admin-released':'管理員解除保留' };\n",
    "\n};\nconst RK_VOID_REASONS = { cancelled:'配對取消', 'room-gone':'房間已不存在', 'never-started':'沒有開打', stale:'長時間無人在線', unverifiable:'結果無法驗證',\n  'game-changed':'對局與配對不符', 'admin-voided':'管理員作廢', 'admin-reverted':'管理員撤銷', 'admin-released':'管理員解除保留' };\n"
   ],
   [
    "\n    })(),\n    // ⭐v6.767 積分賽回放（同一份文件；沒設過 ⇒ 跟一般對戰一樣）、錦標賽回放（伺服器設定）\n    (async function () {\n      if (!_need('settings')) return null;\n      try { const d = (await _policy()).data() || {}; return typeof d.replayRevealOppRanked === 'boolean' ? d.replayRevealOppRanked : d.replayRevealOpp === true; }\n      catch (e) { return null; }\n    })(),\n    _need('settings') ? api('/api/replay/admin/open') : _skip,\n  ]);\n",
    "\n    })(),\n  ]);\n"
   ],
   [
    "\n  const thumbSrc = _r[8];\n  const replayReveal = _r[9], replayRanked = _r[10], rpo = _ok(_r[11]);\n  const pc = _ok(_need('tourn') ? await api('/api/tourn-player-clock') : _skip);\n",
    "\n  const thumbSrc = _r[8];\n  const replayReveal = _r[9];\n  const pc = _ok(_need('tourn') ? await api('/api/tourn-player-clock') : _skip);\n"
   ],
   [
    "\n  html += '<div id=\"mon-replay-reveal\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">一般對戰回放看得到對手的牌　'\n    + (replayReveal === 'on' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#8a6d00;\">看得到（全部攤開）</span>'\n",
    "\n  html += '<div id=\"mon-replay-reveal\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">回放看得到對手手牌　'\n    + (replayReveal === 'on' ? '<span id=\"mon-replay-reveal-state\" style=\"color:#8a6d00;\">看得到（全部攤開）</span>'\n"
   ],
   [
    "\n    + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">只影響一般線上對戰結束後自動存下的復盤：關閉時，對手手牌、雙方蓋著的獎賞卡與牌庫在復盤檔裡就是卡背（不會寫進檔案）。'\n    + '本機雙人／vs AI 一律攤開；積分賽、社群賽、網站賽在下面各自設定。<br>⚠ 在存檔當下套用：改開關只影響之後打完的對局；玩家端有 10 分鐘快取。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"monSetReplayReveal(false, this)\">看不到（預設）</button> '\n",
    "\n    + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">只影響「休閒線上對戰」結束後自動存下的復盤：關閉時，對手手牌、雙方蓋著的獎賞卡與牌庫在復盤檔裡就是卡背（不會寫進檔案）。'\n    + '本機雙人／vs AI 一律攤開；錦標賽回放不受影響。<br>⚠ 在存檔當下套用：改開關只影響之後打完的對局；玩家端有 10 分鐘快取。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"monSetReplayReveal(false, this)\">看不到（預設）</button> '\n"
   ],
   [
    "\n    + '</div>';\n  // ⭐v6.767（站長 2026-12-26）回放要不要攤開雙方的牌：積分賽、網站賽、社群賽各一個開關\n  const replayRow = (id, title, st, help, fn) => '<div id=\"' + id + '\" data-av=\"settings\" class=\"mon-row\">'\n    + '<div style=\"font-weight:700;margin-bottom:4px;\">' + title + '　'\n    + (st === null ? '<span style=\"color:#c62828;\">讀不到</span>' : st ? '<span style=\"color:#8a6d00;\">看得到（全部攤開）</span>' : '<span style=\"color:#2e7d32;\">看不到</span>') + '</div>'\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">' + help + '</p>'\n    + '<button style=\"' + btnS + '\" onclick=\"' + fn + '(false, this)\">看不到</button> <button style=\"' + btnW + '\" onclick=\"' + fn + '(true, this)\">看得到</button></div>';\n  html += replayRow('mon-replay-ranked', '積分賽回放看得到對手的牌', replayRanked, '只影響之後打完的對局（存檔當下決定）；玩家端有 10 分鐘快取。沒設定過就跟上面「一般對戰」一樣。', 'monSetReplayRanked');\n  const _rpHelp = '看不到：手牌、牌庫、蓋著的獎賞卡伺服器都不送出；參賽者本人仍看得到自己那一側，管理員看得到全部。改了立刻生效，以前的場次也一起。';\n  html += replayRow('mon-replay-comm', '社群賽回放看得到雙方的牌', rpo && rpo.replayOpenApi === 1 ? rpo.comm : null, _rpHelp, 'monSetReplayComm');\n  html += replayRow('mon-replay-site', '網站賽回放看得到雙方的牌', rpo && rpo.replayOpenApi === 1 ? rpo.site : null, _rpHelp, 'monSetReplaySite');\n  html += '</div>';\n",
    "\n    + '</div>';\n  html += '</div>';\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.767';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.766';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ],
   [
    "\n};\n// ⭐v6.767 積分賽／社群賽／網站賽的回放開關\nasync function monSetReplayX(btn, save) {\n  const _t0 = btn ? btn.textContent : '';\n  if (btn) { btn.disabled = true; btn.textContent = '處理中…'; }\n  try { await save(); } catch (e) { alert('設定失敗：' + ((e && e.message) || e)); if (btn) { btn.disabled = false; btn.textContent = _t0; } return; }\n  await loadMonitor();\n}\nwindow.monSetReplayRanked = (on, btn) => (on && !confirm('確定要讓積分賽的回放看得到對手的手牌、獎賞卡與牌庫？（只影響之後打完的對局）')) ? undefined\n  : monSetReplayX(btn, () => setDoc(doc(dbF, 'config', 'cardPolicy'), { replayRevealOppRanked: !!on }, { merge: true }));\nconst monSetReplayTourn = (key, name) => (on, btn) => (on && !confirm('確定要讓' + name + '的回放看得到雙方全部的牌？（以前的場次也一起）')) ? undefined\n  : monSetReplayX(btn, async () => { const r = await api('/api/replay/admin/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [key]: !!on }) }); if (!r || r.error) throw new Error((r && r.error) || '?'); });\nwindow.monSetReplayComm = monSetReplayTourn('comm', '社群賽');\nwindow.monSetReplaySite = monSetReplayTourn('site', '網站賽');\nwindow.monSetFriendsDm = async function (enabled, btn) {\n",
    "\n};\nwindow.monSetFriendsDm = async function (enabled, btn) {\n"
   ],
   [
    "\n  if (/投降|認輸/.test(s)) return '🏳️ 對手投降';\n  if (/超時|逾時|逾過|閒置逾|準備逾/.test(s)) return '⏰ 對手超時';\n  // v1.25: 離開類再依回合細分 — 第一回合(含開局設置)離開多為開房者掛機；其他回合離開多為中途認輸放棄\n",
    "\n  if (/投降|認輸/.test(s)) return '🏳️ 對手投降';\n  if (/超時|逾時|逾過/.test(s)) return '⏰ 對手超時';\n  // v1.25: 離開類再依回合細分 — 第一回合(含開局設置)離開多為開房者掛機；其他回合離開多為中途認輸放棄\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n  }\n  try { app.locals = app.locals || {}; app.locals._readonlyStatsAllowed = readonlyStatsAllowed; } catch (e) { /* 同 _adminScanYield：錦標賽回放遮蔽在另一個 IIFE，執行時才取 */ }   // ⭐v2.35\n  // <<< v207-readonly-stats-token\n",
  "pairs": [
   [
    "\n  }\n  try { app.locals = app.locals || {}; app.locals._readonlyStatsAllowed = readonlyStatsAllowed; } catch (e) { /* 同 _adminScanYield：錦標賽回放遮蔽在另一個 IIFE，執行時才取 */ }   // ⭐v2.35\n  // <<< v207-readonly-stats-token\n",
    "\n  }\n  // <<< v207-readonly-stats-token\n"
   ],
   [
    "\n  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;\n  const CASUAL_NOSHOW_RE = /無回應|閒置逾|準備逾/;   // ⭐v2.30 伺服器自動判負寫的是「閒置逾 N 分鐘無動作」（v147 區塊）⇒ 一起認。v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）\n  // >>> v160-noshow-all\n",
    "\n  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;\n  const CASUAL_NOSHOW_RE = /無回應|閒置逾/;   // ⭐v2.30 伺服器自動判負寫的是「閒置逾 N 分鐘無動作」（v147 區塊）⇒ 一起認。v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）\n  // >>> v160-noshow-all\n"
   ],
   [
    "\n      if (err) return res.status(400).json({ error: err });\n\n      // ⭐v2.35 積分賽開局就取消的一場不算對戰紀錄（舊網頁不認得取消的標記，會當成平手送上來）\n      if (body.winner == null && /^雙方開局準備逾/.test(String(body.winReason || ''))) return res.json({ ok: true, skipped: 'setup-void' });\n\n",
    "\n      if (err) return res.status(400).json({ error: err });\n\n"
   ],
   [
    "\n    }\n    // ⭐v2.35（v6.767，站長 2026-12-26：「有人故意拖不放置寶可夢，那麼我投降離開又會扣我的積分」）積分賽的開局準備有總時間上限。\n    //   上面的閒置時鐘每動一下就重新算，而出場寶可夢可以換來換去 ⇒ 一直換就永遠不會被判。這裡只看「該誰動作」（currentActorSeat）：\n    //   ・一直輪到同一個人（他沒準備好，另一個人只能等）⇒ 從輪到他的那一刻起算，換寶可夢、自己的其他步驟都不會重新算；逾時判他輸。\n    //     對方每完成一個步驟（準備好、確認、補抽）就重新起算：掃描 30 秒一次，座位在兩次掃描之間換過去又換回來時看得出來，不會把前一段時間也算進去。\n    //   ・雙方都還有事要做（-1）⇒ 分不出是誰在拖；逾時取消這一場，不計分。\n    //   只用這個掃描本來就會讀的資料。cur：{ gs, seat, updatedAt }；不是準備階段 ⇒ null。\n    function setupWaitKey(gs, seat) {\n      // 只看做了就回不去的步驟（步數有限 ⇒ 不會變成新的拖延方法）；與前端 ranked-idle.ts rankedSetupKey 同一套\n      const step = (i) => ['setupDone', 'openingDone', 'mulliganCounts', 'pendingMulliganDraw', 'mulliganRevealConfirmed', 'mulliganPostBenchOpen'].map((k) => String(Array.isArray(gs[k]) ? gs[k][i] : '')).join(',');\n      return String(gs.id || '') + '|' + seat + '|' + (seat === -1 ? step(0) + '|' + step(1) : step(1 - seat));\n    }\n    function setupWaitTrack(prev, cur, now) {\n      const gs = cur.gs;\n      if (!gs || gs.phase !== 'setup' || (cur.seat !== 0 && cur.seat !== 1 && cur.seat !== -1)) return null;\n      const key = setupWaitKey(gs, cur.seat);\n      return prev && prev.key === key ? prev : { key, seat: cur.seat, since: (typeof cur.updatedAt === 'number' && isFinite(cur.updatedAt)) ? cur.updatedAt : now };\n    }\n    // lim：[輪到同一個人幾秒, 雙方都沒準備好幾秒]，0＝沒有這條規則。回 'one'（判負）｜'both'（取消）｜''。\n    function setupWaitDue(w, lim, now, graceMs) {\n      if (!w || !Array.isArray(lim)) return '';\n      const sec = Number(w.seat === -1 ? lim[1] : lim[0]) || 0;\n      return sec > 0 && now > w.since + sec * 1000 + graceMs ? (w.seat === -1 ? 'both' : 'one') : '';\n    }\n    (function startCasualIdleForfeit() {\n",
    "\n    }\n    (function startCasualIdleForfeit() {\n"
   ],
   [
    "\n      const idleSecOf = (r) => { try { const f = app.locals && app.locals.ptcgRankedIdleSec; return (typeof f === 'function' && f(r._id, r.createdAt)) || r.idleTimeoutSec; } catch (_e) { return r.idleTimeoutSec; } };\n      // ⭐v2.35 開局準備的時間上限：只有積分賽房（配對當下記下的），其他房間 ⇒ null\n      const setupSecOf = (r) => { try { const f = app.locals && app.locals.ptcgRankedSetupSec; return (typeof f === 'function' && f(r._id, r.createdAt)) || null; } catch (_e) { return null; } };\n      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;\n",
    "\n      const idleSecOf = (r) => { try { const f = app.locals && app.locals.ptcgRankedIdleSec; return (typeof f === 'function' && f(r._id, r.createdAt)) || r.idleTimeoutSec; } catch (_e) { return r.idleTimeoutSec; } };\n      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;\n"
   ],
   [
    "\n            for (const d of docs) {\n              const prev = track.get(d._id);\n              const ent = casualIdleTrack(prev, {\n                ver: d._version, fp: casualIdleFingerprint(d.gameState), updatedAt: d.updatedAt,\n              }, Date.now());\n              if (d.gameState && d.gameState.phase === 'setup') ent.setup = setupWaitTrack(prev && prev.setup, { gs: d.gameState, seat: currentActorSeat(d.gameState), updatedAt: d.updatedAt }, Date.now());   // ⭐v2.35\n              track.set(d._id, ent);\n            }\n",
    "\n            for (const d of docs) {\n              track.set(d._id, casualIdleTrack(track.get(d._id), {\n                ver: d._version, fp: casualIdleFingerprint(d.gameState), updatedAt: d.updatedAt,\n              }, Date.now()));\n            }\n"
   ],
   [
    "\n            if (!ent || ent.ver !== r._version) continue;              // 這一輪中途又被寫了 ⇒ 下一輪再說\n            const idleDue = casualIdleDue(ent, idleSecOf(r), now, GRACE_MS), setupDue = ent.setup ? setupWaitDue(ent.setup, setupSecOf(r), now, GRACE_MS) : '';\n            if (!idleDue && !setupDue) continue;\n            due++;\n",
    "\n            if (!ent || ent.ver !== r._version) continue;              // 這一輪中途又被寫了 ⇒ 下一輪再說\n            if (!casualIdleDue(ent, idleSecOf(r), now, GRACE_MS)) continue;\n            due++;\n"
   ],
   [
    "\n            const actor = currentActorSeat(gs);\n            // -1（雙方都欠動作）/ null（判不出）→ 不判任何一方（⭐v2.35 積分賽開局準備逾時 ⇒ 取消這一場）\n            const cancel = actor === -1 && setupDue === 'both';\n            if (actor !== 0 && actor !== 1 && !cancel) continue;\n            const sec = Math.min(300, Math.max(60, Number(idleSecOf(room)) || 180));\n            const winSeat = cancel ? null : (1 - actor);\n            const nameOf = (i) => (gs.players && gs.players[i] && gs.players[i].name) || ('P' + (i + 1));\n",
    "\n            const actor = currentActorSeat(gs);\n            // -1（雙方都欠動作）/ null（判不出）→ 不判任何一方\n            if (actor !== 0 && actor !== 1) continue;\n            const sec = Math.min(300, Math.max(60, Number(idleSecOf(room)) || 180));\n            const winSeat = (1 - actor);\n            const nameOf = (i) => (gs.players && gs.players[i] && gs.players[i].name) || ('P' + (i + 1));\n"
   ],
   [
    "\n            const mins = Math.round(sec / 60 * 10) / 10;\n            const setupMins = setupDue ? Math.round(setupSecOf(r)[cancel ? 1 : 0] / 60) : 0;\n            const reason = cancel ? '雙方開局準備逾 ' + setupMins + ' 分鐘，本場取消'\n              : setupDue && !idleDue ? loserName + ' 開局準備逾 ' + setupMins + ' 分鐘，' + winnerName + ' 獲勝'\n              : loserName + ' 閒置逾 ' + mins + ' 分鐘無動作，' + winnerName + ' 獲勝';\n            const og = JSON.parse(JSON.stringify(gs));\n            og.phase = 'game-over';\n            if (cancel) { delete og.winner; og.setupVoid = true; } else og.winner = winSeat;   // 沒有勝方 ⇒ winner 這個欄位不存在（全站慣例）\n            og.winReason = reason;\n",
    "\n            const mins = Math.round(sec / 60 * 10) / 10;\n            const reason = loserName + ' 閒置逾 ' + mins + ' 分鐘無動作，' + winnerName + ' 獲勝';\n            const og = JSON.parse(JSON.stringify(gs));\n            og.phase = 'game-over';\n            og.winner = winSeat;\n            og.winReason = reason;\n"
   ],
   [
    "\n    const RL_NOT_READY_GRACE_MS = 60000, RL_WARN_EVERY_MS = 5 * 60000;\n    const _rlDone = { ids: new Set(), live: null, ready: false, busy: false, startedAt: Date.now(), fails: 0, warnedAt: 0 };\n    function _rlNotReadyStrict() { return !_rlDone.ready && Date.now() - _rlDone.startedAt < RL_NOT_READY_GRACE_MS; }\n",
    "\n    const RL_NOT_READY_GRACE_MS = 60000, RL_WARN_EVERY_MS = 5 * 60000;\n    const _rlDone = { ids: new Set(), ready: false, busy: false, startedAt: Date.now(), fails: 0, warnedAt: 0 };\n    function _rlNotReadyStrict() { return !_rlDone.ready && Date.now() - _rlDone.startedAt < RL_NOT_READY_GRACE_MS; }\n"
   ],
   [
    "\n        _rlDone.ids = next;\n        _rlDone.live = new Set(evs.map((e) => String(e._id)));   // ⭐v2.35 進行中的賽事（回放遮蔽：不在裡面的賽事，房間盤面一律當成已結束）\n        _rlDone.ready = true;\n",
    "\n        _rlDone.ids = next;\n        _rlDone.ready = true;\n"
   ],
   [
    "\n        //   否則名單停在舊內容，站長在這段期間把其中一場改回 playing（重賽）時，那一場對戰中的每一發都會去驗身分、查資料庫。\n        if (_rlDone.fails >= 6) _rlDone.live = null;\n        if (_rlDone.fails >= 6 && _rlDone.ids.size) _rlDone.ids = new Set();\n",
    "\n        //   否則名單停在舊內容，站長在這段期間把其中一場改回 playing（重賽）時，那一場對戰中的每一發都會去驗身分、查資料庫。\n        if (_rlDone.fails >= 6 && _rlDone.ids.size) _rlDone.ids = new Set();\n"
   ],
   [
    "\n    // <<< v202-replay-opp-lock\n    // >>> v235-tourn-replay-mask\n    // ⭐server v2.35（v6.767，站長 2026-12-26）錦標賽回放要不要攤開雙方的牌，網站賽、社群賽各一個開關（預設：網站賽攤開、社群賽遮住）。\n    //   玩家回報：「積分和社群賽回放可以看到對手和自己的牌組資訊…獎賞卡和牌組資訊如果回放重播，也不要公開」。\n    //   ・遮住時：手牌、牌庫、蓋著的獎賞卡、只給本人看的紀錄都不送出（換成卡背，連編號都換掉）；場上、棄牌區、放逐區、翻開的獎賞卡照給。\n    //     參賽者本人仍看得到自己那一側的全部；系統管理員與小秘書唯讀權杖看得到全部。規則與一般對戰的回放相同（replay-record.ts redactStateForSeat）。\n    //   ・掛法：同路徑、先註冊的前置 handler，只包 res.json（原端點、對手鎖一個字都不動）。盤面閘的兩支也包：已結束的房間會回不遮的盤面。\n    //   ・負擔：只有按回放、或對局結束後那一次完整回應才會跑。兩個開關都攤開 ⇒ 只看記憶體。對戰中的輪詢只多一個布林判斷。\n    const TRM_DEFAULT = { site: true, comm: false };\n    const TRM_PATH = '/api/replay/admin/open';\n    let _trmCfg = null, _trmCfgAt = 0;\n    async function tournReplayOpenConfig() {\n      const now = Date.now();\n      if (_trmCfg && now - _trmCfgAt < 10000) return _trmCfg;\n      try {\n        const doc = await db.collection('tournamentConfig').findOne({ _id: 'replayOpen' });\n        _trmCfg = { site: doc && typeof doc.site === 'boolean' ? doc.site : TRM_DEFAULT.site, comm: doc && typeof doc.comm === 'boolean' ? doc.comm : TRM_DEFAULT.comm };\n      } catch (e) { _trmCfg = _trmCfg || { ...TRM_DEFAULT }; }   // 讀不到 ⇒ 沿用上一份\n      _trmCfgAt = now;\n      return _trmCfg;\n    }\n    /** 是不是玩家自辦的社群賽；查不到賽事 ⇒ 當成社群賽（寧可遮住）。 */\n    const _trmIsComm = (eventId) => _rlCached('k|' + eventId, 60000, async () => {\n      const a = await _rlArchives.findOne({ _id: 'arch_' + eventId }, { projection: { communityEvent: 1 } });\n      if (a && typeof a.communityEvent === 'boolean') return a.communityEvent;\n      const ev = await _rlEvents.findOne({ _id: eventId }, { projection: { createdByPlayer: 1 } });\n      return ev ? !!ev.createdByPlayer : true;\n    });\n    /** 這個人看這一場：null＝全部攤開；0／1＝只看得到自己那一側；-1＝兩側都遮。 */\n    async function tournReplayMaskSeat(matchId, req) {\n      const cfg = await tournReplayOpenConfig();\n      if (cfg.site && cfg.comm) return null;\n      const m = await _rlMatch(matchId), eventId = (m && m.eventId) || _rlEventIdOf(matchId);\n      if (cfg.site !== cfg.comm && eventId && ((await _trmIsComm(eventId)) ? cfg.comm : cfg.site)) return null;\n      const roOk = (app.locals || {})._readonlyStatsAllowed;   // 宣告在另一個 IIFE ⇒ 執行時才取\n      if (typeof roOk === 'function' && roOk(req, new Set([String(req.path || '')]))) return null;\n      if (!(req.headers && (req.headers.authorization || req.headers.Authorization))) return -1;   // 沒登入 ⇒ 不必驗身分\n      const id = await tournIdentity(req);\n      if (!id || id.error || !id.uid || id.verified !== true) return -1;\n      if (isTournAdmin(id)) return null;\n      return m && m.p1uid === id.uid ? 0 : m && m.p2uid === id.uid ? 1 : -1;   // 房間座位 0＝p1uid\n    }\n    function _trmState(gs, seat) {\n      if (!gs || !Array.isArray(gs.players)) return gs;\n      const hide = (side, zone) => (_c, j) => ({ iid: 'h' + side + zone + j, cardId: '__HIDDEN__' });\n      const st = Object.assign({}, gs, { pendingSelection: null, players: gs.players.map((p, idx) => {\n        if (idx === seat || !p) return p;\n        const hp = hide(idx, 'p');\n        return Object.assign({}, p, { hand: (p.hand || []).map(hide(idx, 'h')), prizes: (p.prizes || []).map((c, j) => (c && c.faceUp ? c : hp(c, j))), deck: (p.deck || []).map(hide(idx, 'd')) });\n      }) });\n      delete st.pendingChainQueue; delete st.deckTopKnown; delete st._discardWatch;\n      if (Array.isArray(st.log)) st.log = _trmLog(st.log, seat);\n      return st;\n    }\n    const _trmLog = (log, seat) => (log || []).map((e) => { if (!e || e.privateMessage == null || (seat !== -1 && e.playerIndex === seat)) return e; const o = Object.assign({}, e); delete o.privateMessage; return o; });\n    const _trmReplay = (b, seat) => Object.assign({}, b, {\n      meta: Object.assign({}, b.meta, { revealed: false, viewerSeat: seat === -1 ? null : seat }),\n      finalLog: _trmLog(b.finalLog, seat), finalState: _trmState(b.finalState, seat),\n      snapshots: (b.snapshots || []).map((x) => Object.assign({}, x, { state: _trmState(x.state, seat) })) });\n    // 逐動作的資料是壓縮好的 ⇒ 要解開、遮住、再壓回去。同一場同一個視角 60 秒內共用（剛打完的決賽會有很多人一起看）；解不開的那一包就不給。\n    const _trmSteps = new Map();   // matchId|視角|包數 → { at, p }\n    function _trmStepBatches(matchId, seat, batches) {\n      const now = Date.now(), key = matchId + '|' + seat + '|' + batches.length, c = _trmSteps.get(key);\n      if (c && now - c.at < 60000) return c.p;\n      const p = (async () => {\n        const out = [];\n        for (const b of batches) {\n          try {\n            const raw = await new Promise((ok, no) => _rsZlib.gunzip(Buffer.from(String(b), 'base64'), (err, x) => (err ? no(err) : ok(x))));\n            const arr = JSON.parse(raw.toString('utf8'));\n            out.push((await _rsGzip(JSON.stringify(arr.map((x) => Object.assign({}, x, { state: _trmState(x.state, seat) }))))).toString('base64'));\n          } catch (_e) { /* 這一包不給，前端退回半回合格 */ }\n        }\n        return out;\n      })();\n      for (const [k, v] of _trmSteps) if (now - v.at >= 60000) _trmSteps.delete(k);\n      if (_trmSteps.size >= 20) _trmSteps.clear();\n      _trmSteps.set(key, { at: now, p });\n      return p;\n    }\n    /** 包住 res.json：need(body)＝這個回應帶著可能要遮的盤面；mask(body, seat)＝遮好的回應。判斷或遮蔽失敗 ⇒ 不給，絕不退回沒遮的。 */\n    function _trmWrap(matchIdOf, need, mask) {\n      return (req, res, next) => {\n        const matchId = matchIdOf(req);\n        if (!matchId) return next();\n        const _json = res.json.bind(res);\n        res.json = (body) => {\n          if (!body || !need(body, matchId)) return _json(body);\n          (async () => { const seat = await tournReplayMaskSeat(matchId, req); return seat === null ? body : mask(body, seat, matchId); })()\n            .then((b) => _rlSend(req, res, _json, 200, b), () => _rlSend(req, res, _json, RL_TEXT.fail.status, RL_TEXT.fail.body));\n          return res;\n        };\n        return next();\n      };\n    }\n    const _trmQ = (req) => String((req.query && req.query.matchId) || '').slice(0, 200);\n    app.get(TOURN_REPLAY_GATED_PATHS[0], _trmWrap(_trmQ, (b) => Array.isArray(b.snapshots) || !!b.finalState, (b, seat) => _trmReplay(b, seat)));\n    app.get(TOURN_REPLAY_GATED_PATHS[1], _trmWrap(_trmQ, (b) => Array.isArray(b.batches) && b.batches.length > 0, async (b, seat, mid) => Object.assign({}, b, { batches: await _trmStepBatches(mid, seat, b.batches) })));\n    // 已結束的房間：參賽者本人那一次終局回應照舊（同一個請求的身分只驗一次），其他人只給公開的部分\n    for (const _p of TOURN_FINISHED_ROOM_PATHS) app.get(_p, _trmWrap((req) => { const r = String((req.query && req.query.room) || ''); return r.startsWith('mr_') ? r.slice(3, 203) : ''; },\n      (b, mid) => !!b.gameState && (b.gameState.phase === 'game-over' || _rlDone.ids.has(mid) || (!!_rlDone.live && !_rlDone.live.has(String(_rlEventIdOf(mid))))), async (b, seat, mid) => {\n        if (seat !== -1) return b;\n        // 名單 10 秒更新一次 ⇒ 盤面還在對戰中的，再確認一次賽事真的不在進行中（剛開賽、名單沒更新到的不可以遮）\n        if (b.gameState.phase !== 'game-over' && !_rlDone.ids.has(mid)) { const ev = await _rlEvent(_rlEventIdOf(mid)); if (ev && ev.status === 'running') return b; }\n        return Object.assign({}, b, { gameState: _trmState(b.gameState, -1) });\n      }));\n    app.get(TRM_PATH, async (req, res) => {\n      try {\n        if (!isTournAdmin(await tournIdentity(req))) return res.status(403).json({ error: '只有管理員可操作' });\n        _trmCfgAt = 0; res.json({ replayOpenApi: 1, ...(await tournReplayOpenConfig()) });\n      } catch (e) { res.status(500).json({ error: '讀取回放設定失敗' }); }\n    });\n    app.post(TRM_PATH, async (req, res) => {\n      try {\n        if (!isTournAdmin(await tournIdentity(req))) return res.status(403).json({ error: '只有管理員可操作' });\n        const b = req.body || {}, set = {};\n        for (const k of ['site', 'comm']) if (typeof b[k] === 'boolean') set[k] = b[k];\n        if (!Object.keys(set).length) return res.status(400).json({ error: '需要 site 或 comm（true/false）' });\n        await db.collection('tournamentConfig').updateOne({ _id: 'replayOpen' }, { $set: { ...set, updatedAt: Date.now() } }, { upsert: true });\n        _trmCfgAt = 0; res.json({ ok: true, replayOpenApi: 1, ...(await tournReplayOpenConfig()) });\n      } catch (e) { res.status(500).json({ error: '儲存回放設定失敗' }); }\n    });\n    // <<< v235-tourn-replay-mask\n    // >>> v204-champions-archetype\n",
    "\n    // <<< v202-replay-opp-lock\n    // >>> v204-champions-archetype\n"
   ],
   [
    "\n      idleMinutes: 3,                 // ⭐v2.27（站長 2026-12-23）輪到自己時最多可以不動幾分鐘，超過就判負；全站統一（以前用房主自己的設定，每場不同）；配對當下記在配對上\n      setupMinutes: 3,                // ⭐v2.35（站長 2026-12-26）開局準備：輪到自己準備時總共幾分鐘，超過就判負（換出場寶可夢不會重新算）；配對當下記在配對上\n      setupBothMinutes: 5,            // ⭐v2.35 開局準備：雙方都沒準備好，幾分鐘後取消這一場、不計分\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n",
    "\n      idleMinutes: 3,                 // ⭐v2.27（站長 2026-12-23）輪到自己時最多可以不動幾分鐘，超過就判負；全站統一（以前用房主自己的設定，每場不同）；配對當下記在配對上\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n"
   ],
   [
    "\n      out.openSince = Number.isFinite(r.openSince) ? r.openSince : 0;   // 總開關上一次打開的時刻（伺服器寫；關著的日子不算太久沒打）\n      // ⭐v2.35 總開關最近 20 段開放時間 [打開, 關掉]（0＝還開著；伺服器寫；只有季末結算用，見 _rkSeasonEndView）\n      out.openLog = Array.isArray(r.openLog) ? r.openLog.filter((x) => Array.isArray(x) && x.length === 2 && x.every((n) => Number.isFinite(n) && n >= 0)).slice(-20) : [];\n      out.boardIdleDays = _rkClampInt(r.boardIdleDays, 0, 365, D.boardIdleDays);\n",
    "\n      out.openSince = Number.isFinite(r.openSince) ? r.openSince : 0;   // 總開關上一次打開的時刻（伺服器寫；關著的日子不算太久沒打）\n      out.boardIdleDays = _rkClampInt(r.boardIdleDays, 0, 365, D.boardIdleDays);\n"
   ],
   [
    "\n      out.idleMinutes = _rkClampInt(r.idleMinutes, 1, 5, D.idleMinutes);   // ⭐v2.27\n      out.setupMinutes = _rkClampInt(r.setupMinutes, 1, 10, D.setupMinutes);   // ⭐v2.35\n      out.setupBothMinutes = _rkClampInt(r.setupBothMinutes, 2, 9, D.setupBothMinutes);   // 要比 RK_SETUP_GIVEUP_MS（10 分鐘）短\n      return out;\n",
    "\n      out.idleMinutes = _rkClampInt(r.idleMinutes, 1, 5, D.idleMinutes);   // ⭐v2.27\n      return out;\n"
   ],
   [
    "\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id }, ...(m.conflictAt ? { $max: { idleFrom: Number(m.resolvedAt) || nowMs } } : {}) });   // ⭐v2.33 保留中不能打 ⇒ 太久沒打從解除那一刻起算；⭐v2.35 只有真的保留過才算（單純作廢一場不算）、只往後不往前\n      }\n",
    "\n        // 曾經衝突過（處置過）的比賽 ⇒ 確保雙方的保留已解除（處置中途中斷、或與回報補標交錯時）\n        if (m.resolveAction || m.conflictAt) for (const pid of _rkMatchPids(m)) await db.collection(RK_PLAYER_COLL).updateOne({ _id: pid }, { $pull: { holds: m._id }, $set: { idleFrom: Number(m.resolvedAt) || nowMs } });   // ⭐v2.33 保留中不能打 ⇒ 太久沒打從解除那一刻起算\n      }\n"
   ],
   [
    "\n      const st = room.gameState;\n      if (st && st.phase === 'game-over' && st.winner == null && st.setupVoid === true) return { error: '雙方都沒有準備好', code: 'setup-timeout' };   // ⭐v2.35\n      if (!st || st.phase !== 'game-over' || (st.winner !== 0 && st.winner !== 1)) return { error: '對局還沒結束' };\n",
    "\n      const st = room.gameState;\n      if (!st || st.phase !== 'game-over' || (st.winner !== 0 && st.winner !== 1)) return { error: '對局還沒結束' };\n"
   ],
   [
    "\n      // ⭐v2.30（站長 2026-12-25 授權調整）開打之後離開一律算輸：以前準備階段投降、或第 2 回合前不動，整場都不計分 ⇒ 看到起手牌不好就離開不用付代價，留下來的人白等。\n      //   準備階段（還沒鎖定首局、回合數 1）只認三種：對方投降離開；伺服器自動判負（「閒置逾 N 分鐘」、⭐v2.35「開局準備逾 N 分鐘」，該誰動作由 currentActorSeat 判定，\n      //   起手重抽較多的人本來就要等、或雙方都按了準備卻停在確認重抽手牌，都算得對）；玩家宣告棄權而且自己準備好、對方沒有。其他照舊不計分。\n",
    "\n      // ⭐v2.30（站長 2026-12-25 授權調整）開打之後離開一律算輸：以前準備階段投降、或第 2 回合前不動，整場都不計分 ⇒ 看到起手牌不好就離開不用付代價，留下來的人白等。\n      //   準備階段（還沒鎖定首局、回合數 1）只認三種：對方投降離開；伺服器自動判負（「閒置逾 N 分鐘」，該誰動作由 currentActorSeat 判定，\n      //   起手重抽較多的人本來就要等、或雙方都按了準備卻停在確認重抽手牌，都算得對）；玩家宣告棄權而且自己準備好、對方沒有。其他照舊不計分。\n"
   ],
   [
    "\n      const leftInSetup = !!sd && !pairing.gameId && finalTurn === 1\n        && (/先行離開|閒置逾|準備逾/.test(winReason) || (/無回應/.test(winReason) && sd[st.winner] === true && sd[1 - st.winner] !== true));\n      let blockReason = '';\n",
    "\n      const leftInSetup = !!sd && !pairing.gameId && finalTurn === 1\n        && (/先行離開|閒置逾/.test(winReason) || (/無回應/.test(winReason) && sd[st.winner] === true && sd[1 - st.winner] !== true));\n      let blockReason = '';\n"
   ],
   [
    "\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.ready': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1, 'gameState.setupVoid': 1 };\n    const RK_LOBBY_GIVEUP_MS = 3 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢（⭐v2.22：10 → 3 分鐘；自動配對進房後幾秒就開局，停這麼久就是有人沒進來，不要讓雙方被卡住）\n",
    "\n    const RK_ROOM_PROJ = { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1, 'seats.ready': 1, 'gameState.id': 1, 'gameState.phase': 1,\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n    const RK_LOBBY_GIVEUP_MS = 3 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢（⭐v2.22：10 → 3 分鐘；自動配對進房後幾秒就開局，停這麼久就是有人沒進來，不要讓雙方被卡住）\n"
   ],
   [
    "\n          const j = _rkJudgeRoom(p, room);\n          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' || j.code === 'setup-timeout' ? j.code : 'unverifiable', nowMs, room);\n          else if (!p.gameId && le && ((le.lockP && le.lockP !== waited) || (le.pend && le.pend.length))) continue;   // ⭐v1.96 判定途中有新的鎖定或開局證據 ⇒ 先回去處理\n",
    "\n          const j = _rkJudgeRoom(p, room);\n          if (j.error) voided = await _rkVoidPairing(p, j.code === 'game-changed' ? 'game-changed' : 'unverifiable', nowMs, room);\n          else if (!p.gameId && le && ((le.lockP && le.lockP !== waited) || (le.pend && le.pend.length))) continue;   // ⭐v1.96 判定途中有新的鎖定或開局證據 ⇒ 先回去處理\n"
   ],
   [
    "\n    const _rkEntryLive = (e, t) => !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);\n    /** ⭐v2.35 配對當下記下的開局準備時間 [自己, 雙方]（分鐘）；舊的配對沒有記 ⇒ [0, 0]（沒有這條規則）。 */\n    const _rkSetupMin = (p) => Array.isArray(p.setupMin) && p.setupMin.length === 2 && p.setupMin.every((n) => Number.isInteger(n) && n > 0) ? p.setupMin : [0, 0];\n    function _rkRoomsPut(p) {\n",
    "\n    const _rkEntryLive = (e, t) => !!e && (e.doneAt ? t - e.doneAt < RK_ROOM_KEEP_MS : t - e.createdAt < RK_ROOM_LIVE_MAX_MS);\n    function _rkRoomsPut(p) {\n"
   ],
   [
    "\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, idleMin: Number.isInteger(p.idleMin) ? p.idleMin : 0, setupMin: _rkSetupMin(p), gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null,\n        // ⭐v1.97 結算或作廢時實際讀到的那一局（晚到的回報用它找回原配對；載入時取已寫入的依據或作廢紀錄）\n",
    "\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, idleMin: Number.isInteger(p.idleMin) ? p.idleMin : 0, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null,\n        // ⭐v1.97 結算或作廢時實際讀到的那一局（晚到的回報用它找回原配對；載入時取已寫入的依據或作廢紀錄）\n"
   ],
   [
    "\n    }\n    /** ⭐v2.35 這一間積分賽房的開局準備時間 [自己, 雙方]（秒；只看記憶體，條件同上）；不是積分賽房 ⇒ null。 */\n    function _rkSetupSecOf(code, createdAt) {\n      if (!_rkRooms.size || createdAt == null) return null;\n      const t = Date.now();\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (_rkEntryLive(e, t) && e.roomCreatedAt === createdAt) return e.setupMin.map((m) => m * 60);\n      return null;\n    }\n    /** ⭐v2.35 狀態頁：畫面倒數用的開局準備時間（分鐘）。正在打的那一場用配對記下的，否則用現在的設定。只看記憶體。 */\n    function _rkSetupView(cfg, email, t) {\n      let hit = null;\n      if (email) for (const v of _rkRooms.values()) for (let e = v; e; e = e.prev) if (!e.doneAt && (e.a === email || e.b === email) && _rkEntryLive(e, t) && (!hit || e.createdAt > hit.createdAt)) hit = e;\n      return hit ? hit.setupMin : [cfg.setupMinutes, cfg.setupBothMinutes];\n    }\n    /**\n",
    "\n    }\n    /**\n"
   ],
   [
    "\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; app.locals.ptcgRankedIdleSec = _rkIdleSecOf; app.locals.ptcgRankedSetupSec = _rkSetupSecOf; }\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n",
    "\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; app.locals.ptcgRankedIdleSec = _rkIdleSecOf; }\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n"
   ],
   [
    "\n          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1, 'verdict.meta.gameId': 1, recGameId: 1, idleMin: 1, setupMin: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n",
    "\n          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1, 'verdict.meta.gameId': 1, recGameId: 1, idleMin: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n"
   ],
   [
    "\n          clockMin: cfg.clockEnabled ? cfg.clockMinutes : 0,   // ⭐v2.17 配對前的說明文字用\n          setupMin: _rkSetupView(cfg, email, now),   // ⭐v2.35 開局準備的倒數\n          ...(cfg.tournRewardEnabled ? { reward: { site: [cfg.rewardSiteChampion, cfg.rewardSiteRunnerUp, cfg.rewardSiteTop4], comm: [cfg.rewardCommChampion, cfg.rewardCommRunnerUp, cfg.rewardCommTop4],\n",
    "\n          clockMin: cfg.clockEnabled ? cfg.clockMinutes : 0,   // ⭐v2.17 配對前的說明文字用\n          ...(cfg.tournRewardEnabled ? { reward: { site: [cfg.rewardSiteChampion, cfg.rewardSiteRunnerUp, cfg.rewardSiteTop4], comm: [cfg.rewardCommChampion, cfg.rewardCommRunnerUp, cfg.rewardCommTop4],\n"
   ],
   [
    "\n    }\n    /**\n     * ⭐v2.35 季末結算用的設定與時刻：以「賽季結束、或總開關關掉」較早的那一刻為準。\n     *   以前看的是按下結算那一刻的開關：先關總開關再結算 ⇒ 該扣的沒扣；賽季結束後關掉又打開（不管幾次）⇒ 當成剛開放，該扣、該隱藏的都沒算。\n     */\n    function _rkSeasonEndView(cfg, season, now) {\n      const end = Math.min(now, Number(season.endAt) || now), span = [...cfg.openLog].reverse().find((x) => x[0] <= end);   // 賽季結束前最後一段開放時間\n      return span ? { cfg: { ...cfg, enabled: true, openSince: span[0] }, at: span[1] ? Math.min(end, span[1]) : end } : { cfg, at: end };   // 沒有紀錄（v2.35 以後還沒切換過）⇒ 看現在的設定\n    }\n    /** 掃一次。給 season＝季末結算：算到賽季結束那一刻，沒做完就丟錯（名次會永久保存）。只由 _rkRewardSweep 叫（同時只有一個）。 */\n    async function _rkDecaySweep(cfg, season) {\n      const real = Date.now(), view = season ? _rkSeasonEndView(cfg, season, real) : null;\n      if (view) cfg = view.cfg;\n      if (!_rkDecayOn(cfg)) return 0;\n      const se = season || await _rkSeasonCached(real);\n      if (!se) return 0;\n      const now = view ? view.at : Math.min(real, Number(se.endAt) || real), cut = now - cfg.decayGraceDays * RK_DAY_MS;\n      if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;   // 開啟（或總開關重新打開）還沒滿寬限天數 ⇒ 不可能有人要扣\n",
    "\n    }\n    /** 掃一次。給 season＝季末結算：算到賽季結束那一刻，沒做完就丟錯（名次會永久保存）。只由 _rkRewardSweep 叫（同時只有一個）。 */\n    async function _rkDecaySweep(cfg, season) {\n      if (!_rkDecayOn(cfg)) return 0;\n      const real = Date.now(), se = season || await _rkSeasonCached(real);\n      if (!se) return 0;\n      const now = Math.min(real, Number(se.endAt) || real), cut = now - cfg.decayGraceDays * RK_DAY_MS;\n      if (!(cfg.decaySince > 0) || cfg.decaySince > cut || cfg.openSince > cut) return 0;   // 開啟（或總開關重新打開）還沒滿寬限天數 ⇒ 不可能有人要扣\n"
   ],
   [
    "\n      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'\n        : p.voidReason === 'game-changed' || p.voidReason === 'setup-timeout' ? p.voidReason : (p.voidReason === 'admin-reverted' || p.voidReason === 'admin-released') ? 'admin-reverted' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n",
    "\n      const br = p.voidReason === 'unverifiable' ? 'unverifiable' : p.voidReason === 'never-started' ? 'not-started'\n        : p.voidReason === 'game-changed' ? 'game-changed' : (p.voidReason === 'admin-reverted' || p.voidReason === 'admin-released') ? 'admin-reverted' : 'abandoned';\n      return { scored: false, voided: false, blockReason: br, won: false,\n"
   ],
   [
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince, openLog: cur.openLog, decaySince: cur.decaySince, openSince: cur.openSince });\n        if (cfg.enabled !== cur.enabled) {   // ⭐v2.35 記下這一段開放時間\n          const log = cur.openLog.length || !cur.enabled ? cur.openLog : [[cur.openSince, 0]], now = Date.now();\n          cfg.openLog = (cfg.enabled ? [...log, [now, 0]] : log.map((x, i) => (i === log.length - 1 ? [x[0], now] : x))).slice(-20);\n        }\n        if (cfg.enabled && !cur.enabled) cfg.openSince = Date.now();   // ⭐v2.33 總開關關→開：關著的日子不算太久沒打\n",
    "\n        const patch = req.body && req.body.config && typeof req.body.config === 'object' ? req.body.config : {};\n        const cfg = _rkSanitizeConfig({ ...cur, ...patch, rewardSince: cur.rewardSince, decaySince: cur.decaySince, openSince: cur.openSince });\n        if (cfg.enabled && !cur.enabled) cfg.openSince = Date.now();   // ⭐v2.33 總開關關→開：關著的日子不算太久沒打\n"
   ],
   [
    "\n      }\n      const size = cfg.leaderboardSize, view = _rkSeasonEndView(cfg, s, nowMs);   // ⭐v2.35\n      // ⭐v2.15 排名名單改由共用函式產生（玩家端排行榜也用同一份；判準只有一份，Rule 38）\n      const standings = (await _rkStandingsRows(view.cfg, s._id, size, Infinity, 50, view.at)).map(({ nick, ...row }) => row);   // ⭐v2.16 結算不設批數上限、每批之間停 50ms（複審 P2-A／P3-5）\n      const r = await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id, settled: { $ne: true } },\n",
    "\n      }\n      const size = cfg.leaderboardSize;\n      // ⭐v2.15 排名名單改由共用函式產生（玩家端排行榜也用同一份；判準只有一份，Rule 38）\n      const standings = (await _rkStandingsRows(cfg, s._id, size, Infinity, 50, Math.min(nowMs, Number(s.endAt) || nowMs))).map(({ nick, ...row }) => row);   // ⭐v2.16 結算不設批數上限、每批之間停 50ms（複審 P2-A／P3-5）\n      const r = await db.collection(RK_SEASON_COLL).updateOne({ _id: s._id, settled: { $ne: true } },\n"
   ],
   [
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0, clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0, idleMin: cfgR.idleMinutes, setupMin: [cfgR.setupMinutes, cfgR.setupBothMinutes],   // ⭐v2.27 idleMin：這一場最多可以不動幾分鐘；⭐v2.17 clockMin：這一場的個人總時數（分鐘；0＝不計時）\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n",
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0, clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0, idleMin: cfgR.idleMinutes,   // ⭐v2.27 idleMin：這一場最多可以不動幾分鐘；⭐v2.17 clockMin：這一場的個人總時數（分鐘；0＝不計時）\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n"
   ]
  ]
 },
 "src/lib/cards/policy-loader.ts": {
  "marker": "\n */\nimport { setReplayRevealOppPref, setReplayRevealRankedPref } from '$lib/game/replay-policy';   // ⭐v6.560 復盤遮蔽開關（同一份 config/cardPolicy）\nimport { setCardPolicy, DEFAULT_CARD_POLICY, type CardPolicy } from './regulation';\n",
  "pairs": [
   [
    "\n */\nimport { setReplayRevealOppPref, setReplayRevealRankedPref } from '$lib/game/replay-policy';   // ⭐v6.560 復盤遮蔽開關（同一份 config/cardPolicy）\nimport { setCardPolicy, DEFAULT_CARD_POLICY, type CardPolicy } from './regulation';\n",
    "\n */\nimport { setReplayRevealOppPref } from '$lib/game/replay-policy';   // ⭐v6.560 復盤遮蔽開關（同一份 config/cardPolicy）\nimport { setCardPolicy, DEFAULT_CARD_POLICY, type CardPolicy } from './regulation';\n"
   ],
   [
    "\n      const snap = await getDoc(doc(db, 'config', 'cardPolicy'));\n      if (!snap.exists()) setReplayRevealRankedPref(undefined);   // ⭐v6.767\n      if (!snap.exists()) setReplayRevealOppPref(undefined);   // ⭐v6.560 文件不存在 ⇒ 復盤遮蔽開關回預設（關）\n",
    "\n      const snap = await getDoc(doc(db, 'config', 'cardPolicy'));\n      if (!snap.exists()) setReplayRevealOppPref(undefined);   // ⭐v6.560 文件不存在 ⇒ 復盤遮蔽開關回預設（關）\n"
   ],
   [
    "\n      setReplayRevealOppPref((data as { replayRevealOpp?: unknown } | undefined)?.replayRevealOpp);\n      setReplayRevealRankedPref((data as { replayRevealOppRanked?: unknown } | undefined)?.replayRevealOppRanked);   // ⭐v6.767 積分賽另外設\n      const policy: CardPolicy = {\n",
    "\n      setReplayRevealOppPref((data as { replayRevealOpp?: unknown } | undefined)?.replayRevealOpp);\n      const policy: CardPolicy = {\n"
   ]
  ]
 },
 "src/lib/game/replay-policy.ts": {
  "marker": "\n\n// ⭐v6.767 積分賽另外一個開關（站長 2026-12-26）：同一份設定文件的 `replayRevealOppRanked`；沒設過 ⇒ 跟一般對戰的開關一樣。\nexport const REPLAY_REVEAL_RANKED_KEY = 'ptcg_replay_reveal_opp_ranked_v1';\nlet _ranked: boolean | null = (() => {\n  try { const v = typeof localStorage !== 'undefined' ? localStorage.getItem(REPLAY_REVEAL_RANKED_KEY) : null; return v === '1' ? true : v === '0' ? false : null; } catch { return null; }\n})();\nexport function setReplayRevealRankedPref(v: unknown): void {\n  _ranked = typeof v === 'boolean' ? v : null;\n  try { if (typeof localStorage !== 'undefined') { if (_ranked === null) localStorage.removeItem(REPLAY_REVEAL_RANKED_KEY); else localStorage.setItem(REPLAY_REVEAL_RANKED_KEY, _ranked ? '1' : '0'); } } catch { /* */ }\n}\n\n/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。ranked：這一場是積分賽。 */\nexport function replayRevealsOpponent(ranked = false): boolean { return ranked && _ranked !== null ? _ranked : _reveal; }\n",
  "pairs": [
   [
    "\n\n// ⭐v6.767 積分賽另外一個開關（站長 2026-12-26）：同一份設定文件的 `replayRevealOppRanked`；沒設過 ⇒ 跟一般對戰的開關一樣。\nexport const REPLAY_REVEAL_RANKED_KEY = 'ptcg_replay_reveal_opp_ranked_v1';\nlet _ranked: boolean | null = (() => {\n  try { const v = typeof localStorage !== 'undefined' ? localStorage.getItem(REPLAY_REVEAL_RANKED_KEY) : null; return v === '1' ? true : v === '0' ? false : null; } catch { return null; }\n})();\nexport function setReplayRevealRankedPref(v: unknown): void {\n  _ranked = typeof v === 'boolean' ? v : null;\n  try { if (typeof localStorage !== 'undefined') { if (_ranked === null) localStorage.removeItem(REPLAY_REVEAL_RANKED_KEY); else localStorage.setItem(REPLAY_REVEAL_RANKED_KEY, _ranked ? '1' : '0'); } } catch { /* */ }\n}\n\n/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。ranked：這一場是積分賽。 */\nexport function replayRevealsOpponent(ranked = false): boolean { return ranked && _ranked !== null ? _ranked : _reveal; }\n",
    "\n\n/** 線上對戰的復盤要不要保留對手的手牌與獎賞卡。 */\nexport function replayRevealsOpponent(): boolean { return _reveal; }\n"
   ]
  ]
 },
 "src/lib/game/replay-tourn.ts": {
  "marker": "\n *   之後一樣可以在「開始對戰 → 🎞️ 復盤」匯入觀看。\n *   ・遮不遮由伺服器決定（⭐v6.767 網站賽、社群賽各一個後台開關）；這裡照伺服器給的內容存，不會多洩漏任何東西。\n *   ・meta.kind＝'tournament'；viewerSeat＝下載的人坐哪一側（看不出來 ⇒ null，播放時視角自動跟出牌方）。\n",
  "pairs": [
   [
    "\n *   之後一樣可以在「開始對戰 → 🎞️ 復盤」匯入觀看。\n *   ・遮不遮由伺服器決定（⭐v6.767 網站賽、社群賽各一個後台開關）；這裡照伺服器給的內容存，不會多洩漏任何東西。\n *   ・meta.kind＝'tournament'；viewerSeat＝下載的人坐哪一側（看不出來 ⇒ null，播放時視角自動跟出牌方）。\n",
    "\n *   之後一樣可以在「開始對戰 → 🎞️ 復盤」匯入觀看。\n *   ・錦標賽回放本來就是公開、雙方都看得到（?treplay= 分享連結）⇒ revealed=true，不另外遮蔽，也沒有多洩漏任何東西。\n *   ・meta.kind＝'tournament'；viewerSeat＝下載的人坐哪一側（看不出來 ⇒ null，播放時視角自動跟出牌方）。\n"
   ],
   [
    "\n  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);\n  // ⭐v6.767 伺服器遮過的（社群賽預設）⇒ 檔案照樣標成沒攤開；自己是哪一側以伺服器給的為準\n  const masked = m.revealed === false, own = m.viewerSeat === 0 || m.viewerSeat === 1 ? m.viewerSeat : null;\n  const snaps = (Array.isArray(server.snapshots) ? server.snapshots : []) as TournSnap[];\n",
    "\n  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);\n  const snaps = (Array.isArray(server.snapshots) ? server.snapshots : []) as TournSnap[];\n"
   ],
   [
    "\n      appVersion: opts.appVersion,\n      viewerSeat: masked ? own : opts.viewerSeat,\n      revealed: !masked,\n      // ⭐v6.600 勝敗＋自己的牌組名稱（報名時鎖定的那副）；對手牌組伺服器沒有給 ⇒ 不寫（顯示「未知」、檔名用對手暱稱）\n",
    "\n      appVersion: opts.appVersion,\n      viewerSeat: opts.viewerSeat,\n      revealed: true,\n      // ⭐v6.600 勝敗＋自己的牌組名稱（報名時鎖定的那副）；對手牌組伺服器沒有給 ⇒ 不寫（顯示「未知」、檔名用對手暱稱）\n"
   ]
  ]
 },
 "src/lib/game/types.ts": {
  "marker": "\n  isDraw?: boolean;\n  /** ⭐v6.767 積分賽開局雙方都沒準備好，伺服器取消這一場（沒有勝方、不計分，也不是平手）。 */\n  setupVoid?: boolean;\n  /**\n",
  "pairs": [
   [
    "\n  isDraw?: boolean;\n  /** ⭐v6.767 積分賽開局雙方都沒準備好，伺服器取消這一場（沒有勝方、不計分，也不是平手）。 */\n  setupVoid?: boolean;\n  /**\n",
    "\n  isDraw?: boolean;\n  /**\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n  clockMin?: number;\n  /** ⭐v6.767 開局準備的時間上限（分鐘）[輪到自己, 雙方都沒準備好]；舊伺服器沒有這個欄位 */\n  setupMin?: number[];\n  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */\n",
  "pairs": [
   [
    "\n  clockMin?: number;\n  /** ⭐v6.767 開局準備的時間上限（分鐘）[輪到自己, 雙方都沒準備好]；舊伺服器沒有這個欄位 */\n  setupMin?: number[];\n  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */\n",
    "\n  clockMin?: number;\n  /** ⭐v6.744 伺服器讀不到賽季（資料庫暫時異常）；不是「沒有賽季」。 */\n"
   ],
   [
    "\n  'game-changed': '不是配對時的那一局',\n  'setup-timeout': '雙方都沒有準備好',   // ⭐v6.767\n  'conflict': '結算異常，已交由管理員處理',\n",
    "\n  'game-changed': '不是配對時的那一局',\n  'conflict': '結算異常，已交由管理員處理',\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-idle.ts": {
  "marker": "\n}\n/**\n * ⭐v6.767 開局準備的總時間（站長 2026-12-26：有人故意拖著不放寶可夢）。判負與取消都由伺服器做，這裡只算畫面上的倒數。\n *   一直輪到同一個座位 ⇒ 從輪到他的那一刻起算，換出場寶可夢不會重新算；-1（雙方都還沒準備好）⇒ 用另一個上限，到了取消這一場。\n */\nexport interface RankedSetupWait { key: string; at: number }\n/** 「還在等同一個人」的識別：座位＋對方已完成的步驟（-1 ⇒ 雙方的）。只看做了就回不去的步驟；和伺服器 setupWaitKey 同一套。 */\nexport function rankedSetupKey(g: GameState, seat: 0 | 1 | -1): string {\n  const o = g as unknown as Record<string, unknown>;\n  const step = (i: number) => ['setupDone', 'openingDone', 'mulliganCounts', 'pendingMulliganDraw', 'mulliganRevealConfirmed', 'mulliganPostBenchOpen'].map((k) => String(Array.isArray(o[k]) ? (o[k] as unknown[])[i] : '')).join(',');\n  return String(g.id || '') + '|' + seat + '|' + (seat === -1 ? step(0) + '|' + step(1) : step(1 - seat));\n}\n/**\n * 還在等同一個人 ⇒ 沿用原本的起點；變了 ⇒ 從剛才那一筆紀錄起算。\n *   第一次看到（重新整理、換裝置）⇒ 用紀錄推算：輪到某個座位，是因為對方完成了一個步驟（自己的步驟、換出場寶可夢都不算）。算不出來 ⇒ null。\n */\nexport function rankedSetupWait(prev: RankedSetupWait | null, g: GameState | null | undefined, seat: 0 | 1 | -1): RankedSetupWait | null {\n  if (!g || g.phase !== 'setup') return null;\n  const key = rankedSetupKey(g, seat);\n  if (prev?.key === key) return prev;\n  const live = !!prev && prev.key.startsWith(String(g.id || '') + '|'), me = seat === -1 ? undefined : g.players?.[seat]?.name;\n  const step = (l: GameState['log'][number]) => (Number(l.timestamp) || 0) > 0 && !/選擇了出場寶可夢|需等對手按下/.test(l.message);\n  const mine = (l: GameState['log'][number]) => seat !== -1 && (l.playerIndex === seat || (l.playerIndex == null && l.message === `${me} 完成準備。`));\n  const last = [...(g.log ?? [])].reverse().find((l) => step(l) && (live || !mine(l)));\n  return last ? { key, at: Number(last.timestamp) } : null;\n}\n/** 還剩幾秒。limit：伺服器給的 [輪到自己, 雙方] 分鐘數（舊伺服器沒有 ⇒ null，不顯示）。 */\nexport function rankedSetupLeftSec(w: RankedSetupWait | null, seat: 0 | 1 | -1, limit: number[] | undefined, gameNow: number): number | null {\n  const min = Number(limit?.[seat === -1 ? 1 : 0]) || 0;\n  return w && min > 0 ? Math.max(0, Math.min(min * 60, Math.ceil((w.at + min * 60_000 - gameNow) / 1000))) : null;\n}\n",
  "pairs": [
   [
    "\n}\n/**\n * ⭐v6.767 開局準備的總時間（站長 2026-12-26：有人故意拖著不放寶可夢）。判負與取消都由伺服器做，這裡只算畫面上的倒數。\n *   一直輪到同一個座位 ⇒ 從輪到他的那一刻起算，換出場寶可夢不會重新算；-1（雙方都還沒準備好）⇒ 用另一個上限，到了取消這一場。\n */\nexport interface RankedSetupWait { key: string; at: number }\n/** 「還在等同一個人」的識別：座位＋對方已完成的步驟（-1 ⇒ 雙方的）。只看做了就回不去的步驟；和伺服器 setupWaitKey 同一套。 */\nexport function rankedSetupKey(g: GameState, seat: 0 | 1 | -1): string {\n  const o = g as unknown as Record<string, unknown>;\n  const step = (i: number) => ['setupDone', 'openingDone', 'mulliganCounts', 'pendingMulliganDraw', 'mulliganRevealConfirmed', 'mulliganPostBenchOpen'].map((k) => String(Array.isArray(o[k]) ? (o[k] as unknown[])[i] : '')).join(',');\n  return String(g.id || '') + '|' + seat + '|' + (seat === -1 ? step(0) + '|' + step(1) : step(1 - seat));\n}\n/**\n * 還在等同一個人 ⇒ 沿用原本的起點；變了 ⇒ 從剛才那一筆紀錄起算。\n *   第一次看到（重新整理、換裝置）⇒ 用紀錄推算：輪到某個座位，是因為對方完成了一個步驟（自己的步驟、換出場寶可夢都不算）。算不出來 ⇒ null。\n */\nexport function rankedSetupWait(prev: RankedSetupWait | null, g: GameState | null | undefined, seat: 0 | 1 | -1): RankedSetupWait | null {\n  if (!g || g.phase !== 'setup') return null;\n  const key = rankedSetupKey(g, seat);\n  if (prev?.key === key) return prev;\n  const live = !!prev && prev.key.startsWith(String(g.id || '') + '|'), me = seat === -1 ? undefined : g.players?.[seat]?.name;\n  const step = (l: GameState['log'][number]) => (Number(l.timestamp) || 0) > 0 && !/選擇了出場寶可夢|需等對手按下/.test(l.message);\n  const mine = (l: GameState['log'][number]) => seat !== -1 && (l.playerIndex === seat || (l.playerIndex == null && l.message === `${me} 完成準備。`));\n  const last = [...(g.log ?? [])].reverse().find((l) => step(l) && (live || !mine(l)));\n  return last ? { key, at: Number(last.timestamp) } : null;\n}\n/** 還剩幾秒。limit：伺服器給的 [輪到自己, 雙方] 分鐘數（舊伺服器沒有 ⇒ null，不顯示）。 */\nexport function rankedSetupLeftSec(w: RankedSetupWait | null, seat: 0 | 1 | -1, limit: number[] | undefined, gameNow: number): number | null {\n  const min = Number(limit?.[seat === -1 ? 1 : 0]) || 0;\n  return w && min > 0 ? Math.max(0, Math.min(min * 60, Math.ceil((w.at + min * 60_000 - gameNow) / 1000))) : null;\n}\n",
    "\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.767';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.767';\n",
    "\n */\nexport const VERSION = '6.766';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedIdleMinutes, rankedIdleLeftSec, rankedIdleSeat, rankedSetupWait, rankedSetupLeftSec, RANKED_IDLE_WARN_SEC, type RankedSetupWait } from '$lib/ranked/ranked-idle';   // ⭐v6.756 積分賽不動判負\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedReplayWant, rankedReplaySend, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';\n",
  "pairs": [
   [
    "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedIdleMinutes, rankedIdleLeftSec, rankedIdleSeat, rankedSetupWait, rankedSetupLeftSec, RANKED_IDLE_WARN_SEC, type RankedSetupWait } from '$lib/ranked/ranked-idle';   // ⭐v6.756 積分賽不動判負\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedReplayWant, rankedReplaySend, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';\n",
    "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedIdleMinutes, rankedIdleLeftSec, rankedIdleSeat, RANKED_IDLE_WARN_SEC } from '$lib/ranked/ranked-idle';   // ⭐v6.756 積分賽不動判負\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedReplayWant, rankedReplaySend, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';\n"
   ],
   [
    "\n  //   自己那一側的獎賞卡攤開（資料檔 v6.564 起保留自己的獎賞卡；更早存的檔案裡本來就是卡背，照樣顯示卡背）。\n  const replayHasSeat = $derived(tReplay?.meta?.viewerSeat === 0 || tReplay?.meta?.viewerSeat === 1);   // ⭐v6.767 遮住的錦標賽回放，不是參賽者看 ⇒ 沒有「自己那一側」\n  const replayShowsOwnPrizes = $derived(isTReplay && !replayRevealAll && replayHasSeat);\n  const replayShowsMyPrizes = $derived(replayShowsHidden || replayShowsOwnPrizes);   // 下方（自己）那一側的獎賞卡要不要翻正面\n",
    "\n  //   自己那一側的獎賞卡攤開（資料檔 v6.564 起保留自己的獎賞卡；更早存的檔案裡本來就是卡背，照樣顯示卡背）。\n  const replayShowsOwnPrizes = $derived(isTReplay && !replayRevealAll);\n  const replayShowsMyPrizes = $derived(replayShowsHidden || replayShowsOwnPrizes);   // 下方（自己）那一側的獎賞卡要不要翻正面\n"
   ],
   [
    "\n    if (isAdminMode) return;                  // admin spy 不寫\n    if (game.setupVoid) return;               // ⭐v6.767 開局就取消的一場不算對戰紀錄\n    // v5.409：線上 P1 或 P2 皆 fire（觀戰者 mySeatIdx=-1 跳過）；server $setOnInsert 防重複\n",
    "\n    if (isAdminMode) return;                  // admin spy 不寫\n    // v5.409：線上 P1 或 P2 皆 fire（觀戰者 mySeatIdx=-1 跳過）；server $setOnInsert 防重複\n"
   ],
   [
    "\n    // 一般對戰的復盤：檔案說沒攤開（線上對戰、admin 開關關閉）⇒ 獎賞卡維持蓋著、視角固定在記錄者那一側\n    replayRevealAll = data?.meta?.revealed !== false;   // ⭐v6.767 錦標賽也看伺服器給的標記（社群賽預設遮住）；沒有標記＝全部攤開\n    tReplay = data;\n",
    "\n    // 一般對戰的復盤：檔案說沒攤開（線上對戰、admin 開關關閉）⇒ 獎賞卡維持蓋著、視角固定在記錄者那一側\n    replayRevealAll = kind === 'tournament' || data?.meta?.revealed !== false;\n    tReplay = data;\n"
   ],
   [
    "\n        // 線上對戰、遮蔽開關關閉 ⇒ 進行中那份也先遮再存（中離時它會留在瀏覽器裡）\n        const toSave = stepsForStorage(rec.steps, { online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null, revealOpp: replayRevealsOpponent(rkGame) });\n        if (toSave) void saveInProgress(rec.gameId, toSave);\n",
    "\n        // 線上對戰、遮蔽開關關閉 ⇒ 進行中那份也先遮再存（中離時它會留在瀏覽器裡）\n        const toSave = stepsForStorage(rec.steps, { online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null, revealOpp: replayRevealsOpponent() });\n        if (toSave) void saveInProgress(rec.gameId, toSave);\n"
   ],
   [
    "\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n        ai: aiPlayerIndex !== null, revealOpp: replayRevealsOpponent(rkGame), appVersion: VERSION, now: gameClockNow(),\n        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n",
    "\n      const data = finalizeReplay({ rec, finalState: g, online: mode === 'online', seat: (myPlayerIndex === 0 || myPlayerIndex === 1) ? myPlayerIndex : null,\n        ai: aiPlayerIndex !== null, revealOpp: replayRevealsOpponent(), appVersion: VERSION, now: gameClockNow(),\n        decks: !_store ? undefined : _replayDecks.gameId === g.id ? { my: _replayDecks.my ?? replayMyDeckName(), opp: _replayDecks.opp } : { my: replayMyDeckName() } });   // ⭐v6.600 勝敗＋雙方牌組   // ⭐v6.565 savedAt＝回放終局格的備用結束時刻，跟盤面同一個時鐘\n"
   ],
   [
    "\n  // <<< v6756-ranked-idle\n  // >>> v6767-ranked-setup\n  // ⭐v6.767 積分賽開局準備的倒數（站長 2026-12-26）。判負、取消都由伺服器做；上限跟著積分賽狀態一起回來，不多發請求。\n  let rkSetupAt: RankedSetupWait | null = null;\n  const rkSetupLeft = $derived.by<{ who: 'me' | 'opp' | 'both'; sec: number } | null>(() => {\n    if (!rkIdleOn || !game || game.phase !== 'setup' || !(timerNow > 0) || getServerClockOffsetMs() === null) return null;\n    const seat = setupActorSeat(game);\n    rkSetupAt = rankedSetupWait(rkSetupAt, game, seat);\n    const sec = rankedSetupLeftSec(rkSetupAt, seat, rkStatus?.setupMin, gameClockNow());\n    return sec === null ? null : { who: seat === -1 ? 'both' : seat === mySeatIdx ? 'me' : 'opp', sec };\n  });\n  /** 開局準備的時間快到、而且比「不動」的時間先到 ⇒ 顯示這一個。 */\n  const rkSetupFirst = $derived(!!rkSetupLeft && rkSetupLeft.sec <= (rkIdleLeft?.sec ?? RANKED_IDLE_WARN_SEC));\n  // <<< v6767-ranked-setup\n\n",
    "\n  // <<< v6756-ranked-idle\n\n"
   ],
   [
    "\n<!-- ⭐v6.756 積分賽不動判負的倒數：對手在倒數、自己在倒數（放在所有版面分支之外；樣式與錦標賽同一套） -->\n<!-- ⭐v6.767 開局準備的倒數；快到時換成警告。先到的是「不動」的時間 ⇒ 照舊顯示那一個 -->\n{#if rkSetupLeft}<div class=\"tourn-idle-warn rk-setup-left\" class:urgent={rkSetupLeft.sec <= RANKED_IDLE_WARN_SEC}>⏱ {rkSetupLeft.who === 'opp' ? '對手準備' : '準備時間'} {Math.floor(rkSetupLeft.sec / 60)}:{String(rkSetupLeft.sec % 60).padStart(2, '0')}</div>{/if}\n{#if rkSetupFirst && rkSetupLeft?.who === 'me'}<div class=\"tourn-still-here\" role=\"alert\"><div class=\"tsh-title\">⏰ 還沒準備好</div><div class=\"tsh-body\">{#if rkSetupLeft.sec > 0}剩 <strong>{rkSetupLeft.sec}</strong> 秒沒有準備好就會被判負。{:else}即將判負，請立刻完成準備。{/if}</div></div>{/if}\n{#if !rkSetupFirst}{#if rkIdleLeft?.who === 'opp'}<div class=\"tourn-idle-warn\">⏳ 對手閒置中：{rkIdleLeft.sec > 0 ? `剩 ${rkIdleLeft.sec} 秒未行動將自動判負` : '即將判負'}</div>\n{:else if rkIdleLeft}<div class=\"tourn-still-here\" role=\"alert\"><div class=\"tsh-title\">⏰ 太久沒有操作</div><div class=\"tsh-body\">{#if rkIdleLeft.sec > 0}剩 <strong>{rkIdleLeft.sec}</strong> 秒沒有操作就會被判負。{:else}即將判負，請立刻操作。{/if}</div></div>{/if}{/if}\n{#if isTournament && !isTournSpectator && tMyIdleSec != null && tMyIdleSec <= 60}<div class=\"tourn-still-here\" role=\"alertdialog\" aria-live=\"assertive\"><div class=\"tsh-title\">⏰ 系統已開始計時</div><div class=\"tsh-body\">剩 <strong>{tMyIdleSec}</strong> 秒未行動就會被判負。如果你還在，按一下確認。</div><button class=\"tsh-btn\" disabled={tStillHereBusy} onclick={tStillHere}>{tStillHereBusy ? '確認中…' : '我還在'}</button>{#if tStillHereNote}<div class=\"tsh-note\">{tStillHereNote}</div>{/if}</div>{/if}\n",
    "\n<!-- ⭐v6.756 積分賽不動判負的倒數：對手在倒數、自己在倒數（放在所有版面分支之外；樣式與錦標賽同一套） -->\n{#if rkIdleLeft?.who === 'opp'}<div class=\"tourn-idle-warn\">⏳ 對手閒置中：{rkIdleLeft.sec > 0 ? `剩 ${rkIdleLeft.sec} 秒未行動將自動判負` : '即將判負'}</div>\n{:else if rkIdleLeft}<div class=\"tourn-still-here\" role=\"alert\"><div class=\"tsh-title\">⏰ 太久沒有操作</div><div class=\"tsh-body\">{#if rkIdleLeft.sec > 0}剩 <strong>{rkIdleLeft.sec}</strong> 秒沒有操作就會被判負。{:else}即將判負，請立刻操作。{/if}</div></div>{/if}\n{#if isTournament && !isTournSpectator && tMyIdleSec != null && tMyIdleSec <= 60}<div class=\"tourn-still-here\" role=\"alertdialog\" aria-live=\"assertive\"><div class=\"tsh-title\">⏰ 系統已開始計時</div><div class=\"tsh-body\">剩 <strong>{tMyIdleSec}</strong> 秒未行動就會被判負。如果你還在，按一下確認。</div><button class=\"tsh-btn\" disabled={tStillHereBusy} onclick={tStillHere}>{tStillHereBusy ? '確認中…' : '我還在'}</button>{#if tStillHereNote}<div class=\"tsh-note\">{tStillHereNote}</div>{/if}</div>{/if}\n"
   ],
   [
    "\n        <!-- ⭐v6.560 遮蔽的復盤（線上對戰、只含記錄者看得到的資訊）固定記錄者視角，不給切 -->\n        {#if replayRevealAll || (isTReplay && !replayHasSeat)}\n        <span class=\"spec-toolbar\">\n",
    "\n        <!-- ⭐v6.560 遮蔽的復盤（線上對戰、只含記錄者看得到的資訊）固定記錄者視角，不給切 -->\n        {#if replayRevealAll}\n        <span class=\"spec-toolbar\">\n"
   ],
   [
    "\n      <div class=\"gameover-modal-body\">\n        {#if game.setupVoid}\n        <div class=\"gameover-icon\">⏱</div>\n        <h1 class=\"gameover-title\" style=\"color:#e8d9a0;\">本場取消</h1>\n        {:else}\n        <div class=\"gameover-icon\">🤝</div>\n",
    "\n      <div class=\"gameover-modal-body\">\n        <div class=\"gameover-icon\">🤝</div>\n"
   ],
   [
    "\n        <p class=\"winner-text\">本局平手！</p>\n        {/if}\n        <p class=\"muted\">{game.winReason}</p>\n",
    "\n        <p class=\"winner-text\">本局平手！</p>\n        <p class=\"muted\">{game.winReason}</p>\n"
   ],
   [
    "\n  .tourn-idle-warn { position: fixed; top: calc(8px + var(--safe-top, 0px)); left: 50%; transform: translateX(-50%); z-index: 200; background: rgba(40,30,10,0.95); color: #ffd35a; border: 1px solid #a80; border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 700; box-shadow: 0 2px 10px rgba(0,0,0,0.5); }\n  /* ⭐v6.767 開局準備的倒數：要看得到（重抽等待視窗也在上面），但不擋操作 */\n  .tourn-idle-warn.rk-setup-left { z-index: 9997; pointer-events: none; padding: 3px 12px; font-variant-numeric: tabular-nums; }\n  .tourn-idle-warn.rk-setup-left.urgent { color: #ff9a9a; border-color: #e05a5a; }\n  /* v6.156「我還在」確認框：置中偏下，避開頂部的 tourn-idle-warn 與底部手牌列 */\n",
    "\n  .tourn-idle-warn { position: fixed; top: calc(8px + var(--safe-top, 0px)); left: 50%; transform: translateX(-50%); z-index: 200; background: rgba(40,30,10,0.95); color: #ffd35a; border: 1px solid #a80; border-radius: 8px; padding: 6px 14px; font-size: 13px; font-weight: 700; box-shadow: 0 2px 10px rgba(0,0,0,0.5); }\n  /* v6.156「我還在」確認框：置中偏下，避開頂部的 tourn-idle-warn 與底部手牌列 */\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-idle-warn { background: rgba(250,248,245,0.95); color: #775700; border: 1px solid #ffdd55; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-idle-warn.rk-setup-left.urgent { color: #650000; border-color: #e55f5f; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-still-here { background: rgba(248,245,245,0.97); color: #1f0000; border: 2px solid #e55f5f; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-idle-warn { background: rgba(250,248,245,0.95); color: #775700; border: 1px solid #ffdd55; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-still-here { background: rgba(248,245,245,0.97); color: #1f0000; border: 2px solid #e55f5f; }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n        <div class=\"log-body\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n        <div class=\"log-body\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.722</span> <b>修正手機對戰卡圖長時間未顯示</b><br>卡圖請求卡住時會自動切換備援來源。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.752\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.751\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.752\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.751\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.751\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.724\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.724\">名片設定可切換是否顯示投稿互動，下載圖片也會套用同一設定。「我的投稿」支援載入更多；一般帳號維持每日投稿額度。</div>\n<div class=\"log-body\" data-ver=\"v6.723\">名片未設定暱稱時，會依序採用可公開的賽事報名暱稱、帳號顯示名稱，或顯示為「玩家」。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n        <div class=\"log-body\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n        <div class=\"log-body\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.752\">\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.752</span> <b>積分賽配對：接受前不顯示對手階級，切換分頁與換帳號更穩定</b><br>積分賽在雙方接受前不顯示對手的名稱與階級，雙方接受後才會看到。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱和階級；進入對戰的畫面會顯示對手階級。</li><li>配對中反覆切換分頁或把手機放到背景再回來，配對狀態更新更穩定。</li><li>配對中登出或更換帳號，會正確取消原本帳號的配對，不影響新登入的帳號。</li><li>按下開始配對後馬上離開頁面，不會再留在配對名單裡。</li><li>修正積分賽階級外框在少數情況下被誤卸下的問題。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.723\">\n        <summary><span class=\"ver-badge\">v6.723</span> <b>牌組投稿預設使用玩家名片暱稱</b><br>在牌組公布欄發表一般牌組時，優先使用玩家名片上的暱稱。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.767\n",
  "pairs": [
   [
    "6.767\n",
    "6.766\n"
   ]
  ]
 }
};

export function revertV6767IfPresent(path, source) {
  const edit = V6767_EDITS[path];
  let text = revertV6768IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6767 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
