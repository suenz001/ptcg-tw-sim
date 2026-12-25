// v6.760 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.759）。
//   歷史守衛的還原鏈由新到舊：revert-v6759 先呼叫本檔，把 v6.760 的改動退回 v6.759。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6761IfPresent } from './revert-v6761-ranked-no-leave.mjs';

export const V6760_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.01</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.01</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.00</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.01</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.00</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n  ['dayResetHour','每日上限換日時刻（台灣，時）',0,23,1], ['seasonResetRatio','新賽季往 1500 拉回的比例（0～1，0.5＝一半）',0,1,0.05],\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['boardMinGames','打滿幾場才上排行榜',1,100,1],\n  ['stableGain','打很多場的兩個同分玩家，每場約加減幾分（0＝不設下限）',0,60,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n",
    "\n  ['dayResetHour','每日上限換日時刻（台灣，時）',0,23,1], ['seasonResetRatio','新賽季往 1500 拉回的比例（0～1，0.5＝一半）',0,1,0.05],\n  ['leaderboardSize','排行榜／季末排名人數',10,500,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n"
   ],
   [
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','stableGain','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n",
    "\nconst RK_GROUPS = [\n  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','seasonResetRatio','leaderboardSize','keepPrevSeasonFrames']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n"
   ],
   [
    "\nwindow.rksManage = async function(email) { await switchTab('ranked/cases'); await window.rkPlayerLookup(email); };\n/** 一位玩家的每一場（結果、分數變化、對手、牌組、結束原因）。⭐v6.760 積分賽統計的明細與玩家頁共用。 */\nfunction rksMatchesHtml(d) {\n  const res = m => m.state === 'voided' ? '作廢' : m.won === null ? RKS_STATE[m.state] : (m.won ? '<b style=\"color:#2e7d32\">勝</b>' : '<b style=\"color:#c62828\">敗</b>') + (m.state === 'scored' ? (m.before !== null && m.after !== null ? '　' + m.before + ' → ' + m.after + '（' + (m.after >= m.before ? '+' : '') + (m.after - m.before) + '）' : '') : '　<span class=\"small muted\">' + RKS_STATE[m.state] + (m.blockReason ? '：' + escapeHtml(RKS_BLOCK[m.blockReason] || m.blockReason) : '') + '</span>');\n  return '<div class=\"table-wrap\" style=\"max-height:420px;overflow:auto;\"><table class=\"data-table\"><thead><tr><th>時間</th><th>結果</th><th>使用牌組</th><th>對手</th><th>對手牌組</th><th>先後攻</th><th>回合</th><th>結束原因</th></tr></thead><tbody>'\n    + (d.matches.map(m => '<tr><td class=\"small\">' + escapeHtml(rkTime(m.at)) + '<br><span class=\"muted\">' + escapeHtml(m.roomCode || '') + '</span></td><td>' + res(m) + '</td><td>' + escapeHtml(rksDeck(m.deck)) + '</td><td>' + escapeHtml(m.oppNick || '（沒有暱稱）') + (m.oppRating === null ? '' : '（' + m.oppRating + '）') + '<br><span class=\"small muted\">' + escapeHtml(m.opp) + '</span></td><td>' + escapeHtml(rksDeck(m.oppDeck)) + '</td><td>' + (m.first === null ? '—' : m.first ? '先攻' : '後攻') + '</td><td>' + (m.turn || '—') + (m.dur ? '<br><span class=\"small muted\">' + _tsFmtDuration(m.dur) + '</span>' : '') + '</td><td class=\"small\">' + escapeHtml(m.reason) + '</td></tr>').join('') || '<tr><td colspan=\"8\">沒有對局</td></tr>') + '</tbody></table></div>';\n}\nfunction rksPlayerRender() {\n",
    "\nwindow.rksManage = async function(email) { await switchTab('ranked/cases'); await window.rkPlayerLookup(email); };\nfunction rksPlayerRender() {\n"
   ],
   [
    "\n  const tbl = (title, rows, label) => '<div><h3>' + title + '</h3>' + (rows.length ? '<table class=\"data-table\"><tbody>' + rows.slice(0, 10).map(r => '<tr><td>' + label(r) + '</td><td>' + r.n + ' 場</td><td>' + rksPct(r.w, r.n) + '</td></tr>').join('') + '</tbody></table>' : '<p class=\"small muted\">沒有資料</p>') + '</div>';\n  box.innerHTML = '<div style=\"border:1px solid #cfc6f5;border-radius:8px;padding:12px;margin:10px 0;background:#fbfaff;\"><div style=\"display:flex;gap:8px;align-items:center;flex-wrap:wrap;\"><h3 style=\"margin:0;\">' + escapeHtml((p && p.nick) || d.nick || '（沒有暱稱）') + '</h3>' + playerLink(d.email)\n",
    "\n  const tbl = (title, rows, label) => '<div><h3>' + title + '</h3>' + (rows.length ? '<table class=\"data-table\"><tbody>' + rows.slice(0, 10).map(r => '<tr><td>' + label(r) + '</td><td>' + r.n + ' 場</td><td>' + rksPct(r.w, r.n) + '</td></tr>').join('') + '</tbody></table>' : '<p class=\"small muted\">沒有資料</p>') + '</div>';\n  const res = m => m.state === 'voided' ? '作廢' : m.won === null ? RKS_STATE[m.state] : (m.won ? '<b style=\"color:#2e7d32\">勝</b>' : '<b style=\"color:#c62828\">敗</b>') + (m.state === 'scored' ? (m.before !== null && m.after !== null ? '　' + m.before + ' → ' + m.after + '（' + (m.after >= m.before ? '+' : '') + (m.after - m.before) + '）' : '') : '　<span class=\"small muted\">' + RKS_STATE[m.state] + (m.blockReason ? '：' + escapeHtml(RKS_BLOCK[m.blockReason] || m.blockReason) : '') + '</span>');\n  box.innerHTML = '<div style=\"border:1px solid #cfc6f5;border-radius:8px;padding:12px;margin:10px 0;background:#fbfaff;\"><div style=\"display:flex;gap:8px;align-items:center;flex-wrap:wrap;\"><h3 style=\"margin:0;\">' + escapeHtml((p && p.nick) || d.nick || '（沒有暱稱）') + '</h3>' + playerLink(d.email)\n"
   ],
   [
    "\n    + '<div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;\">' + tbl('使用的牌組', a.decks, r => escapeHtml(r.k)) + tbl('對上的牌組', a.vs, r => escapeHtml(r.k)) + tbl('常遇對手', a.opp, r => escapeHtml(r.nick || '（沒有暱稱）') + '<br>' + '<span class=\"small muted\">' + escapeHtml(r.k) + '</span>') + '</div>'\n    + '<h3>每一場</h3>' + rksMatchesHtml(d) + '</div>';\n}\n",
    "\n    + '<div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;\">' + tbl('使用的牌組', a.decks, r => escapeHtml(r.k)) + tbl('對上的牌組', a.vs, r => escapeHtml(r.k)) + tbl('常遇對手', a.opp, r => escapeHtml(r.nick || '（沒有暱稱）') + '<br>' + '<span class=\"small muted\">' + escapeHtml(r.k) + '</span>') + '</div>'\n    + '<h3>每一場</h3><div class=\"table-wrap\" style=\"max-height:420px;overflow:auto;\"><table class=\"data-table\"><thead><tr><th>時間</th><th>結果</th><th>使用牌組</th><th>對手</th><th>對手牌組</th><th>先後攻</th><th>回合</th><th>結束原因</th></tr></thead><tbody>'\n    + (d.matches.map(m => '<tr><td class=\"small\">' + escapeHtml(rkTime(m.at)) + '<br><span class=\"muted\">' + escapeHtml(m.roomCode || '') + '</span></td><td>' + res(m) + '</td><td>' + escapeHtml(rksDeck(m.deck)) + '</td><td>' + escapeHtml(m.oppNick || '（沒有暱稱）') + (m.oppRating === null ? '' : '（' + m.oppRating + '）') + '<br><span class=\"small muted\">' + escapeHtml(m.opp) + '</span></td><td>' + escapeHtml(rksDeck(m.oppDeck)) + '</td><td>' + (m.first === null ? '—' : m.first ? '先攻' : '後攻') + '</td><td>' + (m.turn || '—') + (m.dur ? '<br><span class=\"small muted\">' + _tsFmtDuration(m.dur) + '</span>' : '') + '</td><td class=\"small\">' + escapeHtml(m.reason) + '</td></tr>').join('') || '<tr><td colspan=\"8\">沒有對局</td></tr>') + '</tbody></table></div></div>';\n}\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.760';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.759';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ],
   [
    "\n  b.innerHTML = (d.ban && d.ban.active ? '<p><b style=\"color:#b42a23;\">積分賽禁賽中</b>，原因：' + escapeHtml(d.ban.reason || '') + '</p>' : '')\n    + (d.players.length ? '<table><thead><tr><th>賽季</th><th>分數</th><th>階級</th><th>勝敗</th><th>最近對戰</th></tr></thead><tbody>' + d.players.map(p => '<tr><td><button class=\"ghost\" onclick=\"loadPlayerRankedList(' + jsArgAttr(email) + ',' + jsArgAttr(p.seasonId) + ')\">' + escapeHtml(name(p.seasonId)) + '</button></td><td>' + Math.round(p.rating) + '</td><td>' + (p.placement ? '定級中' : escapeHtml(d.tiers[p.tier] || '—')) + '</td><td>' + p.wins + ' 勝 ' + p.losses + ' 敗</td><td>' + (p.lastPlayedAt ? escapeHtml(rkTime(p.lastPlayedAt)) : '—') + '</td></tr>').join('') + '</tbody></table>' : '<div class=\"empty\">還沒有積分賽紀錄。</div>')\n    + '<p><button class=\"ghost\" onclick=\"rksManage(' + jsArgAttr(email) + ')\">調分／作廢／禁賽</button></p><div id=\"player-ranked-list\"></div>';\n  // ⭐v6.760（站長 2026-12-25「讓 admin 看到他的對戰紀錄和逐場增減分」）：先列最近有打的那一季，其他季按了才讀\n  const last = d.seasons.find(x => d.players.some(p => p.seasonId === x._id));\n  if (last) loadPlayerRankedList(email, last._id);\n}\nlet _plRankedSeq = 0;\nwindow.loadPlayerRankedList = async function(email, sid) {\n  const box = document.getElementById('player-ranked-list'); if (!box) return;\n  const seq = ++_plRankedSeq; box.innerHTML = '<div class=\"empty\">載入中…</div>';\n  const d = await api('/api/admin/ranked/player-stats?email=' + encodeURIComponent(email) + '&season=' + encodeURIComponent(sid));\n  if (seq !== _plRankedSeq || !box.isConnected) return;\n  box.innerHTML = !d || d.error || !Array.isArray(d.matches) ? '<div class=\"empty\">讀取失敗：' + escapeHtml((d && d.error) || '?') + '</div>'\n    : '<h4>每一場的加減分' + (d.truncated ? '（最近 ' + d.matches.length + ' 場）' : '') + '</h4>' + rksMatchesHtml(d);\n};\nasync function loadPlayerCases(email) {\n",
    "\n  b.innerHTML = (d.ban && d.ban.active ? '<p><b style=\"color:#b42a23;\">積分賽禁賽中</b>，原因：' + escapeHtml(d.ban.reason || '') + '</p>' : '')\n    + (d.players.length ? '<table><thead><tr><th>賽季</th><th>分數</th><th>階級</th><th>勝敗</th><th>最近對戰</th></tr></thead><tbody>' + d.players.map(p => '<tr><td>' + escapeHtml(name(p.seasonId)) + '</td><td>' + Math.round(p.rating) + '</td><td>' + (p.placement ? '定級中' : escapeHtml(d.tiers[p.tier] || '—')) + '</td><td>' + p.wins + ' 勝 ' + p.losses + ' 敗</td><td>' + (p.lastPlayedAt ? escapeHtml(rkTime(p.lastPlayedAt)) : '—') + '</td></tr>').join('') + '</tbody></table>' : '<div class=\"empty\">還沒有積分賽紀錄。</div>')\n    + '<p><button class=\"ghost\" onclick=\"rksManage(' + jsArgAttr(email) + ')\">調分／作廢／禁賽</button></p>';\n}\nasync function loadPlayerCases(email) {\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;\n  const CASUAL_NOSHOW_RE = /無回應|閒置逾/;   // ⭐v2.30 伺服器自動判負寫的是「閒置逾 N 分鐘無動作」（v147 區塊）⇒ 一起認。v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）\n  // >>> v160-noshow-all\n",
  "pairs": [
   [
    "\n  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;\n  const CASUAL_NOSHOW_RE = /無回應|閒置逾/;   // ⭐v2.30 伺服器自動判負寫的是「閒置逾 N 分鐘無動作」（v147 區塊）⇒ 一起認。v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）\n  // >>> v160-noshow-all\n",
    "\n  const CASUAL_LEAVE_RE = /中途離開|離開房間|斷線|斷開|退出|不在場|disconnect|技不如人|先行離開/i;\n  const CASUAL_NOSHOW_RE = /無回應/;   // v159-arch-noshow：休閒無回應判負（見 buildCasualCleanFilter 的 archNoShow）\n  // >>> v160-noshow-all\n"
   ],
   [
    "\n      leaderboardSize: 100,\n      boardMinGames: 10,              // ⭐v2.30 打滿幾場才上排行榜（與季末排名）；定級場數比它多時以定級場數為準\n      stableGain: 20,                 // ⭐v2.30 打很多場之後，和同分的對手打一場至少加減幾分（0＝不設下限，會一路縮到約 10 分）\n      showOppTier: true,              // 對戰中顯示對手階級\n",
    "\n      leaderboardSize: 100,\n      showOppTier: true,              // 對戰中顯示對手階級\n"
   ],
   [
    "\n      out.leaderboardSize = _rkClampInt(r.leaderboardSize, 10, 500, D.leaderboardSize);\n      out.boardMinGames = _rkClampInt(r.boardMinGames, 1, 100, D.boardMinGames);\n      out.stableGain = _rkClampInt(r.stableGain, 0, 60, D.stableGain);\n      out.showOppTier = r.showOppTier === undefined ? D.showOppTier : r.showOppTier === true;\n",
    "\n      out.leaderboardSize = _rkClampInt(r.leaderboardSize, 10, 500, D.leaderboardSize);\n      out.showOppTier = r.showOppTier === undefined ? D.showOppTier : r.showOppTier === true;\n"
   ],
   [
    "\n    }\n    // >>> v230-stable-gain\n    /** ⭐v2.30（站長 2026-12-25）Glicko-2 打越多場加減越小（約 100 場後同分只剩 ±10，一階要 150 分）⇒ 給一個下限：\n     *   「同分、同樣穩定的兩個人打一場加減 gain 分」反推 RD，計分時 RD 低於它就當作它。只影響之後的對局；資料庫裡存的仍是算出來的真值。 */\n    let _rkFloorMemo = { gain: -1, rd: 0 };\n    function _rkFloorRd(gain) {\n      if (!(gain > 0)) return 0;\n      if (_rkFloorMemo.gain === gain) return _rkFloorMemo.rd;\n      let lo = 30, hi = RK_INIT.rd;\n      for (let i = 0; i < 40; i++) { const rd = (lo + hi) / 2, p = { rating: 1500, rd, vol: RK_INIT.vol }; if (_rkGlicko2(p, p, 1).rating - 1500 < gain) lo = rd; else hi = rd; }\n      _rkFloorMemo = { gain, rd: hi };\n      return hi;\n    }\n    // <<< v230-stable-gain\n    /**\n",
    "\n    }\n    /**\n"
   ],
   [
    "\n    /** 台北日期字串 YYYY-MM-DD（每日上限用；resetHour 點之前算前一天）。 */\n    /** 這一個計分日到什麼時候結束（與 _rkDayKey 同一個換日時刻）。 */\n    const _rkDayEnd = (ms, resetHour) => { const off = (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000; return (Math.floor((ms + off) / 86400000) + 1) * 86400000 - off; };\n    const _rkDayKey = (ms, resetHour) => new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000).toISOString().slice(0, 10);\n",
    "\n    /** 台北日期字串 YYYY-MM-DD（每日上限用；resetHour 點之前算前一天）。 */\n    const _rkDayKey = (ms, resetHour) => new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000).toISOString().slice(0, 10);\n"
   ],
   [
    "\n      if (scored) {\n        const floor = _rkFloorRd(cfg.stableGain), eff = players.map((p) => ({ rating: p.rating, rd: Math.max(p.rd, floor), vol: p.vol }));   // ⭐v2.30\n        after = [\n          _rkGlicko2(eff[0], eff[1], winnerIdx === 0 ? 1 : 0),\n          _rkGlicko2(eff[1], eff[0], winnerIdx === 1 ? 1 : 0),\n        ].map((x) => ({ ...x, tier: _rkTierIndex(cfg, x.rating) }));\n",
    "\n      if (scored) {\n        after = [\n          _rkGlicko2(players[0], players[1], winnerIdx === 0 ? 1 : 0),\n          _rkGlicko2(players[1], players[0], winnerIdx === 1 ? 1 : 0),\n        ].map((x) => ({ ...x, tier: _rkTierIndex(cfg, x.rating) }));\n"
   ],
   [
    "\n      // ⭐v1.92「有沒有真的開局」看引擎的 setupDone（雙方都完成開局準備）；準備階段的回合數本來就是 1，不能用 turn 判斷。\n      // ⭐v2.30（站長 2026-12-25 授權調整）開打之後離開一律算輸：以前準備階段投降、或第 2 回合前不動，整場都不計分 ⇒ 看到起手牌不好就離開不用付代價，留下來的人白等。\n      //   準備階段（還沒鎖定首局、回合數 1）只認三種：對方投降離開；伺服器自動判負（「閒置逾 N 分鐘」，該誰動作由 currentActorSeat 判定，\n      //   起手重抽較多的人本來就要等、或雙方都按了準備卻停在確認重抽手牌，都算得對）；玩家宣告棄權而且自己準備好、對方沒有。其他照舊不計分。\n      const sd = Array.isArray(st.setupDone) ? st.setupDone : null;\n      const started = !!sd && sd[0] === true && sd[1] === true;\n      const leftInSetup = !!sd && !pairing.gameId && finalTurn === 1\n        && (/先行離開|閒置逾/.test(winReason) || (/無回應/.test(winReason) && sd[st.winner] === true && sd[1 - st.winner] !== true));\n      let blockReason = '';\n      if (leftInSetup) blockReason = '';\n      else if (!started) blockReason = 'not-started';\n      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分\n      else if (!pairing.gameId) blockReason = 'unbound';\n      else blockReason = _rkBoundBlockReason({ winReason, finalTurn });\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason,\n",
    "\n      // ⭐v1.92「有沒有真的開局」看引擎的 setupDone（雙方都完成開局準備）；準備階段的回合數本來就是 1，不能用 turn 判斷。\n      //   第 2 回合以前的「無回應」判負不計分（沿用 verifyProfileMatchWinner）。\n      const started = Array.isArray(st.setupDone) && st.setupDone[0] === true && st.setupDone[1] === true;\n      let blockReason = '';\n      if (!started) blockReason = 'not-started';\n      // 沒有完成開局登記（雙方都沒在「對戰中」送出 /api/ranked/bind）⇒ 伺服器無法確認計的是第一局 ⇒ 不計分\n      else if (!pairing.gameId) blockReason = 'unbound';\n      else if (/無回應/.test(winReason) && (finalTurn == null || finalTurn < 2)) blockReason = 'early-idle';\n      return { winnerIdx, winReason, finalTurn, gameId: typeof st.id === 'string' ? st.id.slice(0, 80) : null, blockReason,\n"
   ],
   [
    "\n    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    const RK_SETUP_GIVEUP_MS = 10 * 60 * 1000;     // ⭐v2.30 準備階段雙方都超過 10 分鐘沒有操作（伺服器判不出該怪誰）⇒ 作廢，不要把兩個人卡 30 分鐘不能排\n    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */\n",
    "\n    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n    /** 作廢（只有還在 playing 的配對可以作廢）。⭐v1.95 條件沒成立（配對已進入記帳或已結束）⇒ 回 null，呼叫端重讀配對照最新狀態走。 */\n"
   ],
   [
    "\n          const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n          if (room.status !== 'lobby' && nowMs - lastActive > (p.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)) voided = await _rkVoidPairing(p, 'stale', nowMs, room);\n          else return { state: 'playing' };\n",
    "\n          const lastActive = Number(room.updatedAt) || Number(p.createdAt) || 0;\n          if (room.status !== 'lobby' && nowMs - lastActive > RK_IDLE_GIVEUP_MS) voided = await _rkVoidPairing(p, 'stale', nowMs, room);\n          else return { state: 'playing' };\n"
   ],
   [
    "\n    }\n    /** ⭐v1.96 已鎖定首局時的不計分原因（_rkJudgeRoom 後段共用）。⭐v2.30 第 1 回合無回應也算輸；只剩「連回合數都沒有」的不計分。 */\n    const _rkBoundBlockReason = (meta) => (/無回應/.test(String(meta.winReason || '')) && meta.finalTurn == null ? 'early-idle' : '');\n    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */\n",
    "\n    }\n    /** ⭐v1.96 已鎖定首局時的不計分原因（同 _rkJudgeRoom 的後段：第 2 回合以前的無回應判負不計分）。 */\n    const _rkBoundBlockReason = (meta) => (/無回應/.test(String(meta.winReason || '')) && (meta.finalTurn == null || meta.finalTurn < 2) ? 'early-idle' : '');\n    /** 鎖定首局：gameId 仍是 null 才寫（只寫一次；之後重開、再來一局、晚到的登記都不能取代）。⇒ 已鎖定的 gameId 或 null。 */\n"
   ],
   [
    "\n    /** 上榜門檻（玩家端排行榜與季末結算共用，判準只有一份）：打滿定級場數，而且至少有 1 場計分。 */\n    const _rkPlacedMin = (cfg) => Math.max(1, cfg.placementGames);   // 完成定級（PR 用）\n    const _rkBoardMinGames = (cfg) => Math.max(_rkPlacedMin(cfg), cfg.boardMinGames);   // ⭐v2.30 上榜門檻另外設（只打幾場就全勝的不會排在打很多場的前面）\n    /**\n",
    "\n    /** 上榜門檻（玩家端排行榜與季末結算共用，判準只有一份）：打滿定級場數，而且至少有 1 場計分。 */\n    const _rkBoardMinGames = (cfg) => Math.max(1, cfg.placementGames);\n    /**\n"
   ],
   [
    "\n          const banned = new Set(bans.map((b) => b._id)), by = new Map();\n          const rows = await db.collection(RK_PLAYER_COLL).find({ seasonId, games: { $gte: _rkPlacedMin(cfg) } }, { projection: { email: 1, rating: 1, holds: 1 }, maxTimeMS: 10000 }).limit(50000).toArray();\n          for (const x of rows) if (x.email && !banned.has(x.email) && !_rkOnHold(x) && Number.isFinite(x.rating)) by.set(x.email, Math.round(x.rating));\n",
    "\n          const banned = new Set(bans.map((b) => b._id)), by = new Map();\n          const rows = await db.collection(RK_PLAYER_COLL).find({ seasonId, games: { $gte: _rkBoardMinGames(cfg) } }, { projection: { email: 1, rating: 1, holds: 1 }, maxTimeMS: 10000 }).limit(50000).toArray();\n          for (const x of rows) if (x.email && !banned.has(x.email) && !_rkOnHold(x) && Number.isFinite(x.rating)) by.set(x.email, Math.round(x.rating));\n"
   ],
   [
    "\n    async function _rkPercentileOf(cfg, seasonId, email) {\n      const key = seasonId + '|' + _rkPlacedMin(cfg), now = Date.now();\n      let c = _rkPct && _rkPct.key === key ? _rkPct : null;\n",
    "\n    async function _rkPercentileOf(cfg, seasonId, email) {\n      const key = seasonId + '|' + _rkBoardMinGames(cfg), now = Date.now();\n      let c = _rkPct && _rkPct.key === key ? _rkPct : null;\n"
   ],
   [
    "\n      const diff = Math.abs(x.rating - y.rating);\n      if (diff > Math.max(_rqRange(cfg, x, now), _rqRange(cfg, y, now))) return false;\n      // ⭐v2.30 同一組對手今天的計分場數已經打滿 ⇒ 不再配在一起（配了也不計分）\n      const full = (e) => !!e.full && e.full.keys.length > 0 && e.full.until > now;\n      if (!full(x) && !full(y)) return true;\n      const k = _rkPairKey([x.email, y.email]);\n      return !((full(x) && x.full.keys.includes(k)) || (full(y) && y.full.keys.includes(k)));\n    }\n",
    "\n      const diff = Math.abs(x.rating - y.rating);\n      return diff <= Math.max(_rqRange(cfg, x, now), _rqRange(cfg, y, now));\n    }\n"
   ],
   [
    "\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1, holds: 1, daily: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        // ⭐v2.30 今天的計分場數已經打滿 ⇒ 不能再排（以前照樣配對，結果連對手那一場都不計分）\n        const _day = _rkDayKey(Date.now(), cfg.dayResetHour), _daily = p && p.daily && p.daily.day === _day ? p.daily : null;\n        if (_daily && _daily.n >= cfg.dailyScoredCap) return _rqErr(res, 403, 'ranked-daily-cap', '今天的 ' + cfg.dailyScoredCap + ' 場計分已經打滿，' + String(cfg.dayResetHour).padStart(2, '0') + ':00 之後再來');\n        // ⭐v1.99 管理員禁賽（跨賽季，以 Email 為主鍵，直到解除）\n",
    "\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1, holds: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        // ⭐v1.99 管理員禁賽（跨賽季，以 Email 為主鍵，直到解除）\n"
   ],
   [
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid: f.cid, fn: f.n,\n          full: _daily ? { until: _rkDayEnd(now2, cfg.dayResetHour), keys: Object.keys(_daily.pairs || {}).filter((k) => _daily.pairs[k] >= cfg.pairDailyScoredCap) } : null };   // ⭐v2.30 今天已經打滿計分場數的對手\n        _rqQueue.set(me.uid, ent);\n",
    "\n        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid: f.cid, fn: f.n };\n        _rqQueue.set(me.uid, ent);\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.760';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.760';\n",
    "\n */\nexport const VERSION = '6.759';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n    const gid = game?.id;\n    if (!(await uiConfirm(rkGame ? '現在離開算輸，會扣積分。確定要投降嗎？' : '中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n",
  "pairs": [
   [
    "\n    const gid = game?.id;\n    if (!(await uiConfirm(rkGame ? '現在離開算輸，會扣積分。確定要投降嗎？' : '中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n",
    "\n    const gid = game?.id;\n    if (!(await uiConfirm('中離是不好的行為，訓練家應盡力完成對戰，確定要投降/離開嗎？？？', { okText: '投降離開', cancelText: '繼續對戰', danger: true }))) return;\n    // ⭐v6.715 等待期間這一局可能已經結束或換掉：已經離開對戰就不再動作；局已結束（不能操作）⇒ 照一般離開\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  const placementGames = $derived(status?.placementGames ?? 0);\n  const toBoard = $derived(me ? Math.max(0, (board?.minGames ?? 0) - me.games) : 0);   // ⭐v6.760 上榜門檻與定級分開（伺服器 minGames）\n\n",
  "pairs": [
   [
    "\n  const placementGames = $derived(status?.placementGames ?? 0);\n  const toBoard = $derived(me ? Math.max(0, (board?.minGames ?? 0) - me.games) : 0);   // ⭐v6.760 上榜門檻與定級分開（伺服器 minGames）\n\n",
    "\n  const placementGames = $derived(status?.placementGames ?? 0);\n\n"
   ],
   [
    "\n                <div class=\"dots\" aria-hidden=\"true\">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>\n                <p class=\"note\">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級與 PR。</p>\n              {:else if prog}\n",
    "\n                <div class=\"dots\" aria-hidden=\"true\">{#each Array.from({ length: placementGames }) as _, i (i)}<i class:on={i < me.games}></i>{/each}</div>\n                <p class=\"note\">再打 {Math.max(0, placementGames - me.games)} 場完成定級，之後才會顯示積分、階級、PR 與排行榜名次。</p>\n              {:else if prog}\n"
   ],
   [
    "\n                <span>我的名次</span>\n                <b>{board?.myRank ? '#' + board.myRank : me.placement ? '定級中' : toBoard > 0 ? '再打 ' + toBoard + ' 場上榜' : '未進前 ' + (board?.size ?? 100) + ' 名'}</b>\n                {#if !me.placement}<span class=\"mine-rt\">{me.rating} 分</span>{/if}\n",
    "\n                <span>我的名次</span>\n                <b>{board?.myRank ? '#' + board.myRank : me.placement ? '定級中' : '未進前 ' + (board?.size ?? 100) + ' 名'}</b>\n                {#if !me.placement}<span class=\"mine-rt\">{me.rating} 分</span>{/if}\n"
   ],
   [
    "\n            {:else if !board.rows.length}\n              <p class=\"rk-muted\">本季還沒有玩家上榜。</p>\n            {:else}\n",
    "\n            {:else if !board.rows.length}\n              <p class=\"rk-muted\">本季還沒有玩家完成定級。</p>\n            {:else}\n"
   ],
   [
    "\n              </table>\n              <p class=\"lb-foot\">打滿 {board.minGames} 場才會上榜（禁賽、保留中不列入）</p>\n            {/if}\n",
    "\n              </table>\n              <p class=\"lb-foot\">只列入已完成定級的玩家（定級中、禁賽、保留中不列入）</p>\n            {/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n        <div class=\"log-body\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n        <div class=\"log-body\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.747\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.746\"><ul><li>啟用後，網站賽的冠軍、亞軍、四強，以及社群賽冠軍，賽事結束後陸續自動加分。</li><li>積分賽頁新增「錦標賽獎勵積分」：各名次的分數、最少上場人數、每季上限，以及自己本季的獎勵紀錄。</li><li>還在定級的玩家先保留獎勵，完成定級後入帳。</li><li>積分賽排行榜：名片沒有填暱稱的玩家，改顯示最近一次報名錦標賽的暱稱。</li><li>積分賽配對統一從「積分賽」分頁進入，線上連線對戰的大廳不再顯示。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.718\"><ul><li>原本寫「清除瀏覽器快取」，容易讓人以為整個瀏覽器的資料都被清掉；實際上只清除本網站暫存的版本、對戰程式與圖檔，牌組與帳號資料都會保留。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n        <div class=\"log-body\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.758</span> <b>對戰紀錄改成時間軸排版、統一用官方卡牌用詞</b><br>對戰紀錄重新排版，用詞統一成官方卡牌的寫法。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.760</span> <b>積分賽計分調整：打得多的人升階不再那麼慢，開打後離開一律算輸</b><br>調整積分賽的加減分、上榜條件與中途離開的判定。</summary>\n        <div class=\"log-body\"><ul><li>打的場數多了以後，每場的加減分不再一路變小：和同分、同樣打很多場的對手打一場，約加減 20 分（以前會縮到約 10 分）。只影響之後的對局。</li><li>對戰開始後離開一律算輸，留下來的人照樣加分。以前在準備階段投降或關掉網頁，整場都不計分。</li><li>打滿 10 場才會上排行榜。積分、階級與 PR 照舊，完成 5 場定級賽就看得到。</li><li>當天的計分場數打滿後不能再排隊；同一組對手當天的計分場數打滿後，也不會再配在一起，避免打完才發現不計分。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.758</span> <b>對戰紀錄改成時間軸排版、統一用官方卡牌用詞</b><br>對戰紀錄重新排版，用詞統一成官方卡牌的寫法。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.758</span> <b>對戰紀錄改成時間軸排版、統一用官方卡牌用詞</b><br>對戰紀錄重新排版，用詞統一成官方卡牌的寫法。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.747\">\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n        <div class=\"log-body\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.717\">\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.760\n",
  "pairs": [
   [
    "6.760\n",
    "6.759\n"
   ]
  ]
 }
};

export function revertV6760IfPresent(path, source) {
  const edit = V6760_EDITS[path];
  let text = revertV6761IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6760Tail 退回
    assert.equal(text.split(from).length, 2, 'v6760 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
