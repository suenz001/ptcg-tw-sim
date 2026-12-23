// v6.751 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.750）。
//   歷史守衛的還原鏈由新到舊：revert-v6750 先呼叫本檔，把 v6.751 的改動退回 v6.750。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6752IfPresent } from './revert-v6752-sol-review.mjs';   // ⭐v6.752：還原鏈由新到舊，先退回 v6.751

export const V6751_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n    <div class=\"tab\" data-tab=\"ranked\" onclick=\"switchTab('ranked')\">🎖️ 積分賽</div>\n    <div class=\"tab\" data-tab=\"ranked-stats\" onclick=\"switchTab('ranked-stats')\">📊 積分賽統計</div>\n    <div class=\"tab\" data-tab=\"monitor\" onclick=\"switchTab('monitor')\">📡 監控</div>\n",
  "pairs": [
   [
    "\n    <div class=\"tab\" data-tab=\"ranked\" onclick=\"switchTab('ranked')\">🎖️ 積分賽</div>\n    <div class=\"tab\" data-tab=\"ranked-stats\" onclick=\"switchTab('ranked-stats')\">📊 積分賽統計</div>\n    <div class=\"tab\" data-tab=\"monitor\" onclick=\"switchTab('monitor')\">📡 監控</div>\n",
    "\n    <div class=\"tab\" data-tab=\"ranked\" onclick=\"switchTab('ranked')\">🎖️ 積分賽</div>\n    <div class=\"tab\" data-tab=\"monitor\" onclick=\"switchTab('monitor')\">📡 監控</div>\n"
   ],
   [
    "\n    <div id=\"tab-ranked\" class=\"tab-content\" style=\"display:none;\"></div>\n    <div id=\"tab-ranked-stats\" class=\"tab-content\" style=\"display:none;\"></div>\n    <div id=\"tab-preset-decks\" class=\"tab-content\" style=\"display:none;\"></div>\n",
    "\n    <div id=\"tab-ranked\" class=\"tab-content\" style=\"display:none;\"></div>\n    <div id=\"tab-preset-decks\" class=\"tab-content\" style=\"display:none;\"></div>\n"
   ],
   [
    "\n// <<< v199-ranked-admin-ui\n\n// >>> v202-ranked-stats-ui\n// ⭐v2.02（v6.751，server v2.22；站長 2026-12-22：「積分賽也要製作自己的統計分頁，讓我可以查詢玩家戰績、常用牌組、積分、email等等資訊」）\n//   只讀。整季統計伺服器快取 5 分鐘（按「重新整理」最快 30 秒重算一次）；玩家的每一場在點開時才讀。\nconst rks = { seasons: [], sel: '', st: null, seq: 0, player: null };\nconst RKS_STATE = { scored: '計分', unscored: '不計分', voided: '作廢', pending: '處理中' };\nconst RKS_BLOCK = { 'not-started': '開局前就結束', 'early-idle': '第 2 回合前無回應', 'daily-cap': '當天計分場數已達上限', 'pair-cap': '同一對手當天已達上限', unbound: '開局沒有完成登記', 'seat-changed': '座位與登記不符', unverifiable: '無法判定勝負', abandoned: '沒有正常結束', 'game-changed': '不是配對的那一局', conflict: '衝突待處置', 'admin-reverted': '管理員撤銷' };\nconst rksPct = (w, n) => (n > 0 ? Math.round(w / n * 1000) / 10 + '%' : '—');\nconst rksWL = a => (a && a[0] + a[1] > 0 ? rksPct(a[0], a[0] + a[1]) + '（' + a[0] + '／' + a[1] + '）' : '—');\nconst rksDeck = n => (n === null || n === undefined ? '（牌型未知）' : n);\nconst rksTier = i => { const t = rks.st && rks.st.tiers[i]; return t ? t.name : '—'; };\n/** 橫條清單（分布圖共用）：[[標籤, 數值]] */\nfunction rksBars(rows) {\n  const max = Math.max(1, ...rows.map(r => r[1]));\n  return '<div style=\"display:grid;grid-template-columns:auto 1fr auto;gap:4px 10px;align-items:center;\">' + rows.map(r =>\n    '<span class=\"small\">' + escapeHtml(r[0]) + '</span><span style=\"background:#eef1f5;border-radius:4px;height:12px;overflow:hidden;\"><span style=\"display:block;height:100%;width:' + (r[1] / max * 100).toFixed(1) + '%;background:#7c6bd6;\"></span></span><span class=\"small\"><b>' + r[1] + '</b></span>').join('') + '</div>';\n}\n/** 分數分布：每 100 分一格（中間沒有人的格子也列出來）。 */\nfunction rksHistogram(players) {\n  const xs = players.map(p => p.rating).filter(Number.isFinite).map(r => Math.floor(r / 100) * 100);\n  if (!xs.length) return [];\n  const out = [];\n  for (let v = Math.max(...xs), lo = Math.min(...xs); v >= lo; v -= 100) out.push([v + '～' + (v + 99), xs.filter(x => x === v).length]);\n  return out;\n}\n/** 從玩家的每一場算出各牌組、先後攻、常遇對手（作廢與還沒結算完的不算）。 */\nfunction rksPlayerAgg(ms) {\n  const decks = new Map(), vs = new Map(), opp = new Map(), first = [0, 0], second = [0, 0];\n  const add = (map, k, won, extra) => { const d = map.get(k) || Object.assign({ n: 0, w: 0 }, extra); d.n++; if (won) d.w++; map.set(k, d); };\n  for (const m of ms) {\n    if (m.won === null || (m.state !== 'scored' && m.state !== 'unscored')) continue;\n    add(decks, rksDeck(m.deck), m.won); add(vs, rksDeck(m.oppDeck), m.won); add(opp, m.opp, m.won, { nick: m.oppNick });\n    if (m.first !== null) (m.first ? first : second)[m.won ? 0 : 1]++;\n  }\n  const list = map => [...map.entries()].map(([k, d]) => Object.assign({ k }, d)).sort((a, b) => b.n - a.n);\n  return { decks: list(decks), vs: list(vs), opp: list(opp), first, second };\n}\n/** 分數走勢（舊到新，只取計分場）。 */\nfunction rksSpark(ms) {\n  const xs = ms.filter(m => m.state === 'scored' && Number.isFinite(m.after)).map(m => m.after).reverse();\n  if (xs.length < 2) return '';\n  const lo = Math.min(...xs), hi = Math.max(...xs), W = 600, H = 90, pts = xs.map((v, i) => (i / (xs.length - 1) * W).toFixed(1) + ',' + (H - 6 - (hi > lo ? (v - lo) / (hi - lo) : 0.5) * (H - 12)).toFixed(1)).join(' ');\n  return '<div class=\"small muted\">分數走勢（最高 ' + hi + '、最低 ' + lo + '、最近 ' + xs[xs.length - 1] + '）</div><svg viewBox=\"0 0 ' + W + ' ' + H + '\" preserveAspectRatio=\"none\" style=\"width:100%;height:90px;background:#f8fafc;border:1px solid #e3e8ef;border-radius:6px;\"><polyline points=\"' + pts + '\" fill=\"none\" stroke=\"#7c6bd6\" stroke-width=\"2\" vector-effect=\"non-scaling-stroke\"/></svg>';\n}\nwindow.loadRankedStats = async function(fresh) {\n  const panel = document.getElementById('tab-ranked-stats'), seq = ++rks.seq;\n  if (!panel) return;\n  if (!rks.st) panel.innerHTML = '<div class=\"empty\">統計中…（第一次會久一點）</div>';\n  else { const m = document.getElementById('rks-msg'); if (m) m.textContent = '更新中…'; }\n  try {\n    const d = rkCheck(await api('/api/admin/ranked/stats?season=' + encodeURIComponent(rks.sel) + (fresh ? '&fresh=1' : '')));\n    if (seq !== rks.seq) return;\n    if (d.rankedStats !== 1) throw new Error('伺服器尚未提供積分賽統計，請先執行 update-tournament.bat 更新伺服器。');\n    rks.seasons = d.seasons || []; rks.st = d.stats; if (d.stats) rks.sel = d.stats.season.id;\n    rksRender();\n  } catch (e) {\n    if (seq !== rks.seq) return;\n    const m = document.getElementById('rks-msg');\n    if (rks.st && m) m.textContent = '讀取失敗：' + e.message;\n    else panel.innerHTML = '<div class=\"empty\">讀取失敗：' + escapeHtml(e.message) + '　<button onclick=\"loadRankedStats()\">重試</button></div>';\n  }\n};\nwindow.rksSeason = function(id) { rks.sel = id; rks.st = null; rks.player = null; return window.loadRankedStats(); };\nfunction rksRender() {\n  const panel = document.getElementById('tab-ranked-stats'), s = rks.st;\n  if (!s) { panel.innerHTML = '<div class=\"empty\">還沒有任何賽季。請先到「🎖️ 積分賽」建立賽季。</div>'; return; }\n  const u = s.summary, ps = s.players, active = ps.filter(p => p.last && s.at - p.last < 7 * 86400000).length, turn = u.first[0] + u.first[1];\n  const card = (label, value, note) => '<div class=\"stat-card\"><div class=\"stat-label\">' + label + '</div><div class=\"stat-value\">' + value + '</div>' + (note ? '<div class=\"small muted\">' + note + '</div>' : '') + '</div>';\n  const voids = Object.values(u.voidPairs).reduce((a, b) => a + b, 0);\n  const tiers = s.tiers.map((t, i) => [t.name, ps.filter(p => !p.placement && p.tier === i).length]).reverse();\n  if (s.placementGames > 0) tiers.push(['定級中', ps.filter(p => p.placement).length]);\n  const deckN = s.decks.reduce((a, d) => a + d.n, 0);\n  const reasons = (o, names) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => escapeHtml(names[k] || k) + ' ' + n).join('、');\n  panel.innerHTML = '<div class=\"card\"><h2>📊 積分賽統計</h2><div style=\"display:flex;gap:8px;align-items:center;flex-wrap:wrap;\">'\n    + '<label class=\"small\" style=\"margin:0;\">賽季：</label><select id=\"rks-season\" onchange=\"rksSeason(this.value)\">' + rks.seasons.map(x => '<option value=\"' + escapeHtml(x.id) + '\"' + (x.id === s.season.id ? ' selected' : '') + '>' + escapeHtml(x.name) + '</option>').join('') + '</select>'\n    + '<button onclick=\"loadRankedStats(true)\">🔄 重新整理</button><button onclick=\"rksCsv()\">⬇️ 下載玩家清單（CSV）</button><button class=\"ghost\" onclick=\"switchTab(\\'ranked\\')\">🎖️ 到積分賽管理</button>'\n    + '<span class=\"small muted\" id=\"rks-msg\">資料時間 ' + escapeHtml(rkTime(s.at)) + '</span></div></div>'\n    + '<div class=\"stats-grid\" style=\"margin:12px 0;\">'\n    + card('參賽玩家', ps.length, '近 7 天有打 ' + active + ' 人') + card('對戰場數', u.matches, '計分 ' + u.scored + '／不計分 ' + u.unscored + '／作廢 ' + u.voided + (u.pending ? '／處理中 ' + u.pending : ''))\n    + card('沒打成的配對', voids, reasons(u.voidPairs, RK_VOID_REASONS)) + card('平均回合', u.turnN ? (u.turns / u.turnN).toFixed(1) : '—', u.durN ? '平均時間 ' + _tsFmtDuration(u.dur / u.durN) : '')\n    + card('先攻勝率', rksPct(u.first[0], turn), '知道誰先攻的 ' + turn + ' 場') + card('平均每人場數', ps.length ? (2 * u.matches / ps.length).toFixed(1) : '—', '') + '</div>'\n    + (u.unscored ? '<p class=\"small muted\">不計分的原因：' + reasons(u.blocked, RKS_BLOCK) + '</p>' : '')\n    + '<div class=\"card\"><h2>👤 玩家</h2><p class=\"small muted\">可以用暱稱、Email 或牌組名稱搜尋；點「明細」看這位玩家的每一場、各牌組勝率、先後攻與常遇對手。點欄位標題可排序。</p><div id=\"rks-player\"></div>'\n    + tvSearchBoxSafe('rksPlayers', '暱稱、Email、牌組') + '<div id=\"tv-mount-rksPlayers\" class=\"table-wrap\" style=\"overflow-x:auto;\"></div></div>'\n    + '<div class=\"card\" style=\"margin-top:20px;\"><h2>🎴 本季牌組</h2><p class=\"small muted\">每一場雙方各算一副（作廢的不算）。跨賽季、可選時間範圍的統計在「🎴 牌組原型」。</p><div id=\"tv-mount-rksDecks\" class=\"table-wrap\" style=\"overflow-x:auto;\"></div></div>'\n    + '<div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-top:20px;\"><div class=\"card\"><h2>階級分布</h2>' + rksBars(tiers) + '</div><div class=\"card\"><h2>分數分布</h2>' + rksBars(rksHistogram(ps)) + '</div>'\n    + '<div class=\"card\"><h2>每日場數（最近 30 天）</h2>' + rksBars(s.daily.slice(-30).reverse().map(x => [x.day, x.n])) + '</div></div>';\n  rksTables(s, deckN);\n  if (rks.player) rksPlayerRender();\n}\nfunction tvSearchBoxSafe(id, ph) { if (!tableViews[id]) rksDefine(); return tvSearchBox(id, ph); }\nfunction rksDefine() {\n  const n = x => x || 0;\n  tvDefine({\n    id: 'rksPlayers',\n    columns: { rating: { get: r => r.rating }, nick: { get: r => r.nick || null, str: true }, email: { get: r => r.email, str: true }, games: { get: r => n(r.games) }, rate: { get: r => (r.games ? r.wins / r.games : null) },\n      deck: { get: r => (r.decks[0] ? r.decks[0].name : null), str: true }, last: { get: r => r.last } },\n    defaultSort: ['rating', 'desc'],\n    searchText: r => (r.nick + ' ' + r.email + ' ' + r.decks.map(d => d.name).join(' ')).toLowerCase(),\n    mount: () => document.getElementById('tv-mount-rksPlayers'),\n    render: v => !v.total ? '<div class=\"empty\">沒有符合的玩家。</div>' : '<table class=\"data-table\"><thead><tr>' + tvTh('rksPlayers', 'rating', '積分') + '<th>階級</th>' + tvTh('rksPlayers', 'nick', '暱稱') + tvTh('rksPlayers', 'email', 'Email')\n      + tvTh('rksPlayers', 'games', '計分場數') + '<th>勝／敗</th>' + tvTh('rksPlayers', 'rate', '勝率') + tvTh('rksPlayers', 'deck', '常用牌組') + '<th>先攻／後攻勝率</th>' + tvTh('rksPlayers', 'last', '最近對戰') + '<th></th></tr></thead><tbody>'\n      + v.pageRows.map(r => '<tr><td><b>' + (r.rating === null ? '—' : r.rating) + '</b><br><span class=\"small muted\">最高 ' + (r.peakRating === null ? '—' : r.peakRating) + '</span></td><td>' + (r.placement ? '定級中' : escapeHtml(rksTier(r.tier))) + '</td><td>' + escapeHtml(r.nick || '（沒有暱稱）')\n        + (r.banned ? ' <b style=\"color:#c62828\">禁賽中</b>' : '') + (r.hold ? ' <b style=\"color:#b45309\">保留中</b>' : '') + '</td><td>' + playerLink(r.email) + '</td><td>' + r.games + (r.unscored ? '<br><span class=\"small muted\">另不計分 ' + r.unscored + '</span>' : '') + '</td><td>' + r.wins + '／' + r.losses + '</td><td>' + rksPct(r.wins, r.games) + '</td>'\n        + '<td>' + (r.decks.slice(0, 3).map(d => escapeHtml(d.name) + ' <span class=\"small muted\">' + d.n + ' 場 ' + rksPct(d.w, d.n) + '</span>').join('<br>') || '—') + '</td><td class=\"small\">' + rksWL(r.first) + '<br>' + rksWL(r.second) + '</td><td class=\"small\">' + escapeHtml(rkTime(r.last)) + '</td>'\n        + '<td><button onclick=\"rksPlayer(' + jsArgAttr(r.email) + ')\">明細</button></td></tr>').join('') + '</tbody></table>',\n  });\n  tvDefine({\n    id: 'rksDecks',\n    columns: { name: { get: r => r.name, str: true }, n: { get: r => r.n }, rate: { get: r => (r.n ? r.w / r.n : null) } },\n    defaultSort: ['n', 'desc'],\n    mount: () => document.getElementById('tv-mount-rksDecks'),\n    render: (v, tv) => !v.total ? '<div class=\"empty\">還沒有資料。</div>' : '<table class=\"data-table\"><thead><tr><th>#</th>' + tvTh('rksDecks', 'name', '牌組原型') + tvTh('rksDecks', 'n', '使用次數') + '<th>使用率</th>' + tvTh('rksDecks', 'rate', '勝率') + '<th>先攻勝率</th><th>後攻勝率</th></tr></thead><tbody>'\n      + v.pageRows.map((r, i) => '<tr><td>' + (v.startIndex + i + 1) + '</td><td>' + escapeHtml(r.name) + '</td><td>' + r.n + '</td><td>' + rksPct(r.n, tv.totalN) + '</td><td' + (r.n < 10 ? ' class=\"small muted\" title=\"樣本少於 10 副，僅供參考\"' : '') + '>' + rksPct(r.w, r.n) + '</td><td class=\"small\">' + rksWL(r.first) + '</td><td class=\"small\">' + rksWL(r.second) + '</td></tr>').join('') + '</tbody></table>',\n  });\n}\nfunction rksTables(s, deckN) { rksDefine(); tableViews.rksDecks.totalN = deckN; tvSetRows('rksPlayers', s.players); tvSetRows('rksDecks', s.decks); }\nwindow.rksPlayer = async function(email) {\n  const box = document.getElementById('rks-player'), sid = rks.st && rks.st.season.id; if (!box || !sid) return;\n  rks.player = null; const seq = rks.pseq = (rks.pseq || 0) + 1;\n  box.innerHTML = '<div class=\"empty\">讀取 ' + escapeHtml(email) + ' 的每一場…</div>'; box.scrollIntoView?.({ block: 'nearest' });\n  try {\n    const d = rkCheck(await api('/api/admin/ranked/player-stats?email=' + encodeURIComponent(email) + '&season=' + encodeURIComponent(sid)));\n    if (seq !== rks.pseq || !rks.st || rks.st.season.id !== sid) return;\n    rks.player = d; rksPlayerRender();\n  } catch (e) { if (seq === rks.pseq) { const b = document.getElementById('rks-player'); if (b) b.innerHTML = '<div class=\"empty\">讀取失敗：' + escapeHtml(e.message) + '</div>'; } }\n};\nwindow.rksPlayerClose = function() { rks.player = null; rks.pseq = (rks.pseq || 0) + 1; const b = document.getElementById('rks-player'); if (b) b.innerHTML = ''; };\nwindow.rksManage = async function(email) { await switchTab('ranked'); await window.rkPlayerLookup(email); };\nfunction rksPlayerRender() {\n  const box = document.getElementById('rks-player'), d = rks.player; if (!box || !d) return;\n  const p = (rks.st.players || []).find(x => x.email === d.email), a = rksPlayerAgg(d.matches);\n  const tbl = (title, rows, label) => '<div><h3>' + title + '</h3>' + (rows.length ? '<table class=\"data-table\"><tbody>' + rows.slice(0, 10).map(r => '<tr><td>' + label(r) + '</td><td>' + r.n + ' 場</td><td>' + rksPct(r.w, r.n) + '</td></tr>').join('') + '</tbody></table>' : '<p class=\"small muted\">沒有資料</p>') + '</div>';\n  const res = m => m.state === 'voided' ? '作廢' : m.won === null ? RKS_STATE[m.state] : (m.won ? '<b style=\"color:#2e7d32\">勝</b>' : '<b style=\"color:#c62828\">敗</b>') + (m.state === 'scored' ? (m.before !== null && m.after !== null ? '　' + m.before + ' → ' + m.after + '（' + (m.after >= m.before ? '+' : '') + (m.after - m.before) + '）' : '') : '　<span class=\"small muted\">' + RKS_STATE[m.state] + (m.blockReason ? '：' + escapeHtml(RKS_BLOCK[m.blockReason] || m.blockReason) : '') + '</span>');\n  box.innerHTML = '<div style=\"border:1px solid #cfc6f5;border-radius:8px;padding:12px;margin:10px 0;background:#fbfaff;\"><div style=\"display:flex;gap:8px;align-items:center;flex-wrap:wrap;\"><h3 style=\"margin:0;\">' + escapeHtml((p && p.nick) || d.nick || '（沒有暱稱）') + '</h3>' + playerLink(d.email)\n    + '<button onclick=\"rksManage(' + jsArgAttr(d.email) + ')\">🎖️ 調分／禁賽／作廢</button><button class=\"ghost\" onclick=\"rksPlayerClose()\">關閉</button></div>'\n    + (p ? '<p>積分 <b>' + p.rating + '</b>（RD ' + p.rd + '，最高 ' + (p.peakRating === null ? '—' : p.peakRating) + '）｜' + (p.placement ? '定級中' : escapeHtml(rksTier(p.tier))) + '｜計分 ' + p.games + ' 場 ' + p.wins + ' 勝 ' + p.losses + ' 敗（' + rksPct(p.wins, p.games) + '）｜先攻 ' + rksWL(a.first) + '｜後攻 ' + rksWL(a.second) + '</p>' : '')\n    + (d.truncated ? '<p class=\"small muted\">只列最近 ' + d.matches.length + ' 場。</p>' : '') + rksSpark(d.matches)\n    + '<div style=\"display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;\">' + tbl('使用的牌組', a.decks, r => escapeHtml(r.k)) + tbl('對上的牌組', a.vs, r => escapeHtml(r.k)) + tbl('常遇對手', a.opp, r => escapeHtml(r.nick || '（沒有暱稱）') + '<br>' + '<span class=\"small muted\">' + escapeHtml(r.k) + '</span>') + '</div>'\n    + '<h3>每一場</h3><div class=\"table-wrap\" style=\"max-height:420px;overflow:auto;\"><table class=\"data-table\"><thead><tr><th>時間</th><th>結果</th><th>使用牌組</th><th>對手</th><th>對手牌組</th><th>先後攻</th><th>回合</th><th>結束原因</th></tr></thead><tbody>'\n    + (d.matches.map(m => '<tr><td class=\"small\">' + escapeHtml(rkTime(m.at)) + '<br><span class=\"muted\">' + escapeHtml(m.roomCode || '') + '</span></td><td>' + res(m) + '</td><td>' + escapeHtml(rksDeck(m.deck)) + '</td><td>' + escapeHtml(m.oppNick || '（沒有暱稱）') + (m.oppRating === null ? '' : '（' + m.oppRating + '）') + '<br><span class=\"small muted\">' + escapeHtml(m.opp) + '</span></td><td>' + escapeHtml(rksDeck(m.oppDeck)) + '</td><td>' + (m.first === null ? '—' : m.first ? '先攻' : '後攻') + '</td><td>' + (m.turn || '—') + (m.dur ? '<br><span class=\"small muted\">' + _tsFmtDuration(m.dur) + '</span>' : '') + '</td><td class=\"small\">' + escapeHtml(m.reason) + '</td></tr>').join('') || '<tr><td colspan=\"8\">沒有對局</td></tr>') + '</tbody></table></div></div>';\n}\n/** CSV 一格：= + - @ 開頭的文字前面加 '，避免試算表當成公式執行（暱稱是玩家自己填的）。 */\nfunction rksCsvCell(v) { let t = v === null || v === undefined ? '' : String(v); if (typeof v === 'string' && /^\\s*[=+\\-@]/.test(t)) t = \"'\" + t; return '\"' + t.replace(/\"/g, '\"\"') + '\"'; }\nfunction rksCsvText(s) {\n  const iso = ms => (ms ? new Date(ms + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ') : '');\n  const rows = [['名次（依積分）', '積分', '最高積分', '階級', '暱稱', 'Email', '計分場數', '勝', '敗', '勝率', '不計分場數', '常用牌組', '常用牌組場數', '先攻勝', '先攻敗', '後攻勝', '後攻敗', '最近對戰（台灣時間）', '狀態']];\n  s.players.forEach((p, i) => rows.push([i + 1, p.rating, p.peakRating, p.placement ? '定級中' : (s.tiers[p.tier] || {}).name, p.nick, p.email, p.games, p.wins, p.losses, p.games ? (p.wins / p.games).toFixed(3) : '', p.unscored, p.decks[0] ? p.decks[0].name : '', p.decks[0] ? p.decks[0].n : '',\n    p.first[0], p.first[1], p.second[0], p.second[1], iso(p.last), [p.banned ? '禁賽中' : '', p.hold ? '保留中' : ''].filter(Boolean).join('、')]));\n  return '\\uFEFF' + rows.map(r => r.map(rksCsvCell).join(',')).join('\\r\\n');\n}\nwindow.rksCsv = function() {\n  if (!rks.st) return;\n  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rksCsvText(rks.st)], { type: 'text/csv;charset=utf-8' }));\n  a.download = '積分賽玩家-' + String(rks.st.season.name).replace(/[\\\\/:*?\"<>|]/g, '_') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);\n};\n// <<< v202-ranked-stats-ui\n\n",
    "\n// <<< v199-ranked-admin-ui\n\n"
   ],
   [
    "\n  else if (currentTab === 'ranked') p = loadRankedAdmin();  // ⭐v1.94 積分賽管理\n  else if (currentTab === 'ranked-stats') p = loadRankedStats(forceRefresh);  // ⭐v2.02 積分賽統計\n  document.getElementById('last-update').textContent = 'Updated: ' + new Date().toLocaleTimeString('zh-TW');\n",
    "\n  else if (currentTab === 'ranked') p = loadRankedAdmin();  // ⭐v1.94 積分賽管理\n  document.getElementById('last-update').textContent = 'Updated: ' + new Date().toLocaleTimeString('zh-TW');\n"
   ],
   [
    "\n        <option value=\"casual\">一般對戰</option>\n        <option value=\"ranked\">積分賽</option>\n        <option value=\"tourn\">錦標賽</option>\n        <option value=\"all\">全部（三種合計）</option>\n      </select>\n",
    "\n        <option value=\"casual\">一般對戰</option>\n        <option value=\"tourn\">錦標賽</option>\n        <option value=\"all\">一般對戰＋錦標賽</option>\n      </select>\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.751';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.750';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ],
   [
    "\n    casual: { label: '一般對戰', a1: '#3ED6C0', a2: '#57B8F0' },\n    ranked: { label: '積分賽', a1: '#B79CFF', a2: '#8F7BF0' },   // ⭐v2.02 積分賽從一般對戰分出來\n    tourn: { label: '錦標賽', a1: '#F5C044', a2: '#F09A3E' },\n",
    "\n    casual: { label: '一般對戰', a1: '#3ED6C0', a2: '#57B8F0' },\n    tourn: { label: '錦標賽', a1: '#F5C044', a2: '#F09A3E' },\n"
   ],
   [
    "\n//     那個上限，整張報告圖的趨勢就會自動停用。守衛用突變測試證明它還按得動（Rule 33 正對照）。\nconst MI_SCAN_CAP = { casual: ['casualMatches', Infinity], ranked: ['rankedMatches', Infinity], tourn: ['tournEvents', Infinity] };\n\n",
    "\n//     那個上限，整張報告圖的趨勢就會自動停用。守衛用突變測試證明它還按得動（Rule 33 正對照）。\nconst MI_SCAN_CAP = { casual: ['casualMatches', Infinity], tourn: ['tournEvents', Infinity] };\n\n"
   ],
   [
    "\n/** 該資料源在 scanned 裡的副數欄位名。（miTrend 與 miComputeRows 共用，避免兩份字面量。） */\nfunction miDeckKey(srcKey) { return srcKey === 'casual' ? 'casualDecks' : srcKey === 'ranked' ? 'rankedDecks' : 'tournDecks'; }\n\n",
    "\n/** 該資料源在 scanned 裡的副數欄位名。（miTrend 與 miComputeRows 共用，避免兩份字面量。） */\nfunction miDeckKey(srcKey) { return srcKey === 'casual' ? 'casualDecks' : 'tournDecks'; }\n\n"
   ],
   [
    "\n * 環境報告完整版的頁面計畫。**不截斷任何一筆**（單頁版是 slice(0, MI.TOPN)）。\n * 一般對戰的所有頁 → 積分賽的所有頁 → 錦標賽的所有頁；名次在各資料源內跨頁連續。\n */\n",
    "\n * 環境報告完整版的頁面計畫。**不截斷任何一筆**（單頁版是 slice(0, MI.TOPN)）。\n * 一般對戰的所有頁 → 錦標賽的所有頁；名次在各資料源內跨頁連續。\n */\n"
   ],
   [
    "\n  const pages = [];\n  ['casual', 'ranked', 'tourn'].forEach(function (srcKey) {\n    const st = miComputeRows(srcKey, cur);\n",
    "\n  const pages = [];\n  ['casual', 'tourn'].forEach(function (srcKey) {\n    const st = miComputeRows(srcKey, cur);\n"
   ],
   [
    "\nlet _miBusy = false;\nlet _miOut = { casual: null, ranked: null, tourn: null, stamp: '' };\n\n",
    "\nlet _miBusy = false;\nlet _miOut = { casual: null, tourn: null, stamp: '' };\n\n"
   ],
   [
    "\n      casual: await miDraw('casual', cur, miTrend(days, cur, wide, 'casual'), days),\n      ranked: await miDraw('ranked', cur, miTrend(days, cur, wide, 'ranked'), days),\n      tourn: await miDraw('tourn', cur, miTrend(days, cur, wide, 'tourn'), days),\n",
    "\n      casual: await miDraw('casual', cur, miTrend(days, cur, wide, 'casual'), days),\n      tourn: await miDraw('tourn', cur, miTrend(days, cur, wide, 'tourn'), days),\n"
   ],
   [
    "\n    };\n    const first = ['casual', 'ranked', 'tourn'].find((k) => _miOut[k]);\n    if (!first) { alert('目前沒有任何命中的牌組原型，無法產圖。'); return; }\n    renderMetaImageModal(first);\n  } catch (e) {\n",
    "\n    };\n    if (!_miOut.casual && !_miOut.tourn) { alert('目前沒有任何命中的牌組原型，無法產圖。'); return; }\n    renderMetaImageModal(_miOut.casual ? 'casual' : 'tourn');\n  } catch (e) {\n"
   ],
   [
    "\n    + '<div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;\">'\n    + tab('casual', '🎮 一般對戰') + tab('ranked', '🎖️ 積分賽') + tab('tourn', '🏆 錦標賽') + '</div>'\n    + (cv\n",
    "\n    + '<div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;\">'\n    + tab('casual', '🎮 一般對戰') + tab('tourn', '🏆 錦標賽') + '</div>'\n    + (cv\n"
   ],
   [
    "\n    if (!pages.length) { alert('目前沒有任何命中的牌組原型，無法產圖。'); return; }\n    const trends = { casual: miTrend(days, cur, wide, 'casual'), ranked: miTrend(days, cur, wide, 'ranked'), tourn: miTrend(days, cur, wide, 'tourn') };\n    for (const p of pages) {\n",
    "\n    if (!pages.length) { alert('目前沒有任何命中的牌組原型，無法產圖。'); return; }\n    const trends = { casual: miTrend(days, cur, wide, 'casual'), tourn: miTrend(days, cur, wide, 'tourn') };\n    for (const p of pages) {\n"
   ],
   [
    "\n\n/** 該資料源的計數。srcKey：'casual'｜'ranked'｜'tourn'｜'all'（合併；舊伺服器沒有 ranked ⇒ 只合併另外兩個）。回 null＝沒有資料。 */\nfunction mxBucket(data, srcKey) {\n  if (!data) return null;\n  if (srcKey === 'all') {\n    if (!data.casual && !data.ranked && !data.tourn) return null;\n    return mxMergeBuckets(data.ranked ? mxMergeBuckets(data.casual, data.ranked) : data.casual, data.tourn);\n  }\n  return data[srcKey] || null;\n",
    "\n\n/** 該資料源的計數。srcKey：'casual'｜'tourn'｜'all'（合併）。回 null＝沒有資料。 */\nfunction mxBucket(data, srcKey) {\n  if (!data) return null;\n  if (srcKey === 'all') return (data.casual || data.tourn) ? mxMergeBuckets(data.casual, data.tourn) : null;\n  return data[srcKey] || null;\n"
   ],
   [
    "\nfunction mxKnownTurn(sc, src) {\n  const c = (sc && sc.casualTurnKnown) || 0, r = (sc && sc.rankedTurnKnown) || 0, t = (sc && sc.tournTurnKnown) || 0;\n  return src === 'casual' ? c : src === 'ranked' ? r : src === 'tourn' ? t : c + r + t;\n}\n",
    "\nfunction mxKnownTurn(sc, src) {\n  const c = (sc && sc.casualTurnKnown) || 0, t = (sc && sc.tournTurnKnown) || 0;\n  return src === 'casual' ? c : src === 'tourn' ? t : c + t;\n}\n"
   ],
   [
    "\nconst MX_PAL_IMG = { neg: '#B91C1C', mid: '#2A3B5C', pos: '#15803D', na: '#1E2D47' };\nconst MX_SRC_LABEL = { casual: '一般對戰', ranked: '積分賽', tourn: '錦標賽', all: '一般對戰＋積分賽＋錦標賽' };\n\n",
    "\nconst MX_PAL_IMG = { neg: '#B91C1C', mid: '#2A3B5C', pos: '#15803D', na: '#1E2D47' };\nconst MX_SRC_LABEL = { casual: '一般對戰', tourn: '錦標賽', all: '一般對戰＋錦標賽' };\n\n"
   ],
   [
    "\n    // v1.84：舊伺服器（沒有 turnOrder）不啟用「匯出先後攻圖」（原本要按了才跳提示；Fable 審查 P3-4）\n    { const tb = document.getElementById('mx-turn-img-btn'); if (tb && !(res.casual && res.casual.turnOrder) && !(res.ranked && res.ranked.turnOrder) && !(res.tourn && res.tourn.turnOrder)) tb.disabled = true; }\n    renderArchMatchups();\n",
    "\n    // v1.84：舊伺服器（沒有 turnOrder）不啟用「匯出先後攻圖」（原本要按了才跳提示；Fable 審查 P3-4）\n    { const tb = document.getElementById('mx-turn-img-btn'); if (tb && !(res.casual && res.casual.turnOrder) && !(res.tourn && res.tourn.turnOrder)) tb.disabled = true; }\n    renderArchMatchups();\n"
   ],
   [
    "\n  const sc = _mxData.scanned || {};\n  const pairs = op.src === 'all' ? (sc.casualPairs || 0) + (sc.rankedPairs || 0) + (sc.tournPairs || 0) : sc[op.src + 'Pairs'];\n  const cellHtml = (c, isMirror) => {\n",
    "\n  const sc = _mxData.scanned || {};\n  const pairs = op.src === 'casual' ? sc.casualPairs : op.src === 'tourn' ? sc.tournPairs : (sc.casualPairs || 0) + (sc.tournPairs || 0);\n  const cellHtml = (c, isMirror) => {\n"
   ],
   [
    "\n    + '｜知道誰先攻的對戰 ' + known.toLocaleString('zh-TW') + ' 場'\n    + '<br>一般對戰與積分賽從 v6.524 起才記錄誰先攻（之前的對戰不知道，不算進來）；錦標賽從每場賽事的對局紀錄讀出，'\n    + '未進場、閒置判負、管理員判定、多局制的場次不知道誰先攻，不算進來。'\n",
    "\n    + '｜知道誰先攻的對戰 ' + known.toLocaleString('zh-TW') + ' 場'\n    + '<br>一般對戰從 v6.524 起才記錄誰先攻（之前的對戰不知道，不算進來）；錦標賽從每場賽事的對局紀錄讀出，'\n    + '未進場、閒置判負、管理員判定、多局制的場次不知道誰先攻，不算進來。'\n"
   ],
   [
    "\n        <div class=\"small muted\" style=\"margin-bottom:10px;\">\n          資料來源：<b>${MX_SRC_LABEL[d.source] || '一般對戰'}</b>\n          ${d.since ? '｜' + new Date(d.since).toLocaleDateString('zh-TW') + ' 起' : '｜全部時間'}\n",
    "\n        <div class=\"small muted\" style=\"margin-bottom:10px;\">\n          資料來源：<b>${d.source === 'tourn' ? '錦標賽' : '一般對戰'}</b>\n          ${d.since ? '｜' + new Date(d.since).toLocaleDateString('zh-TW') + ' 起' : '｜全部時間'}\n"
   ],
   [
    "\n  };\n  const tbl = (srcKey, title, blk, scannedText) => {\n    if (!blk) return '';\n",
    "\n  };\n  const tbl = (title, blk, scannedText) => {\n    if (!blk) return '';\n"
   ],
   [
    "\n    // v1.56：牌組名可點 → 開該原型的牌組明細（代表 60 張／勝場版／遺珠之憾）\n    const rows = sorted.map((r, i) =>\n",
    "\n    // v1.56：牌組名可點 → 開該原型的牌組明細（代表 60 張／勝場版／遺珠之憾）\n    const srcKey = (title.indexOf('錦標賽') >= 0) ? 'tourn' : 'casual';\n    const rows = sorted.map((r, i) =>\n"
   ],
   [
    "\n      + escapeHtml(r.name) + '</b></a>'\n      + (srcKey !== 'tourn' ? archRoomsLink(r.name) : '') + '</td>'\n      + '<td>' + r.usage + '</td>'\n",
    "\n      + escapeHtml(r.name) + '</b></a>'\n      + (srcKey === 'casual' ? archRoomsLink(r.name) : '') + '</td>'\n      + '<td>' + r.usage + '</td>'\n"
   ],
   [
    "\n      + '<div style=\"margin-top:8px;padding-top:8px;border-top:1px dashed #dfe4ea;\">'\n      + '<b>未分類</b>' + (srcKey !== 'tourn' ? archRoomsLink('未分類') : '') + '：' + (u.usage || 0) + ' 副（勝 ' + (u.wins || 0) + ' / 負 ' + (u.losses || 0) + '，勝率 ' + pct(u.winRate) + '）'\n      + (uTop\n",
    "\n      + '<div style=\"margin-top:8px;padding-top:8px;border-top:1px dashed #dfe4ea;\">'\n      + '<b>未分類</b>' + (srcKey === 'casual' ? archRoomsLink('未分類') : '') + '：' + (u.usage || 0) + ' 副（勝 ' + (u.wins || 0) + ' / 負 ' + (u.losses || 0) + '，勝率 ' + pct(u.winRate) + '）'\n      + (uTop\n"
   ],
   [
    "\n  box.innerHTML =\n    tbl('casual', '🎮 一般對戰（休閒）', d.casual,\n        '掃描 ' + (d.scanned?.casualMatches || 0) + ' 場對戰、' + (d.scanned?.casualDecks || 0) + ' 副牌組'\n        + '（' + (d.ranked ? '不含積分賽；' : '') + '已排除 AI／本機對戰；「中途離開」致勝的場次只在雙方各打不到 2 個完整回合時排除，'\n        + '打到第 3 回合以後才離開的仍計入）')\n  + tbl('ranked', '🎖️ 積分賽', d.ranked,\n        '掃描 ' + (d.scanned?.rankedMatches || 0) + ' 場對戰、' + (d.scanned?.rankedDecks || 0) + ' 副牌組'\n        + '（排除規則與一般對戰相同；計分與不計分的場次都算。單一賽季與個別玩家請看「📊 積分賽統計」）')\n  + tbl('tourn', '🏆 錦標賽', d.tourn,\n        '掃描 ' + (d.scanned?.tournEvents || 0) + ' 場已結束賽事、' + (d.scanned?.tournDecks || 0) + ' 副次牌組'\n",
    "\n  box.innerHTML =\n    tbl('🎮 一般對戰（休閒）', d.casual,\n        '掃描 ' + (d.scanned?.casualMatches || 0) + ' 場對戰、' + (d.scanned?.casualDecks || 0) + ' 副牌組'\n        + '（已排除 AI／本機對戰；「中途離開」致勝的場次只在雙方各打不到 2 個完整回合時排除，'\n        + '打到第 3 回合以後才離開的仍計入）')\n  + tbl('🏆 錦標賽', d.tourn,\n        '掃描 ' + (d.scanned?.tournEvents || 0) + ' 場已結束賽事、' + (d.scanned?.tournDecks || 0) + ' 副次牌組'\n"
   ],
   [
    "\n  + '<br>目前統計範圍：<b>' + (d.since ? new Date(d.since).toLocaleDateString('zh-TW') + ' 起' : '全部時間')\n  + '</b>（掃描 ' + (d.scanned?.casualMatches || 0) + ' 場休閒 + ' + (d.ranked ? (d.scanned?.rankedMatches || 0) + ' 場積分賽 + ' : '') + (d.scanned?.tournEvents || 0)\n  + ' 場賽事）。若切換時間範圍後數字不變，代表<b>現有資料都落在該範圍內</b>——可比對這裡的掃描場數確認。'\n",
    "\n  + '<br>目前統計範圍：<b>' + (d.since ? new Date(d.since).toLocaleDateString('zh-TW') + ' 起' : '全部時間')\n  + '</b>（掃描 ' + (d.scanned?.casualMatches || 0) + ' 場休閒 + ' + (d.scanned?.tournEvents || 0)\n  + ' 場賽事）。若切換時間範圍後數字不變，代表<b>現有資料都落在該範圍內</b>——可比對這裡的掃描場數確認。'\n"
   ],
   [
    "\n    ['賽事與牌組', ['tournament','ranked','preset-decks','deck-rules','card-policy']],\n    ['統計與紀錄', ['ranked-stats','tournament-stats','stats','matches','changelog']],\n    ['系統設定', ['monitor','broadcast']],\n  ];\n  const aliases = { overview:'首頁 帳號總數', 'oracle-rooms':'房間 玩家 搜尋 觀戰 診斷', 'firebase-rooms':'房間 訊息', users:'帳號 email 查詢', moderation:'禁言 停權 ban 限制參賽', feedback:'回饋 回覆', tournament:'報名 賽季 開賽 裁定', 'preset-decks':'預組 匯入 下架', 'deck-rules':'原型 規則 環境圖', 'card-policy':'卡包 允許標', ranked:'積分賽 天梯 賽季 結算 禁賽 調分 作廢 測試名單 總開關', 'ranked-stats':'積分賽 天梯 玩家 戰績 email 分數 常用牌組 勝率 查詢', 'tournament-stats':'冠軍 排名 歷屆賽事', stats:'對戰 勝率 報表', matches:'對戰 歷史 回放', changelog:'版本 更新紀錄', monitor:'時間限制 限時 計時 開關 設定 連線', broadcast:'公告 廣播' };\n  const tabs = Array.from(sidebar.querySelectorAll('.tab[data-tab]'));\n",
    "\n    ['賽事與牌組', ['tournament','ranked','preset-decks','deck-rules','card-policy']],\n    ['統計與紀錄', ['tournament-stats','stats','matches','changelog']],\n    ['系統設定', ['monitor','broadcast']],\n  ];\n  const aliases = { overview:'首頁 帳號總數', 'oracle-rooms':'房間 玩家 搜尋 觀戰 診斷', 'firebase-rooms':'房間 訊息', users:'帳號 email 查詢', moderation:'禁言 停權 ban 限制參賽', feedback:'回饋 回覆', tournament:'報名 賽季 開賽 裁定', 'preset-decks':'預組 匯入 下架', 'deck-rules':'原型 規則 環境圖', 'card-policy':'卡包 允許標', ranked:'積分賽 天梯 賽季 結算 禁賽 調分 作廢 測試名單 總開關', 'tournament-stats':'冠軍 排名 歷屆賽事', stats:'對戰 勝率 報表', matches:'對戰 歷史 回放', changelog:'版本 更新紀錄', monitor:'時間限制 限時 計時 開關 設定 連線', broadcast:'公告 廣播' };\n  const tabs = Array.from(sidebar.querySelectorAll('.tab[data-tab]'));\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    if (o.winnerOnly) q.winner = { $in: [0, 1] };\n    // ⭐v2.22（站長 2026-12-22：原型統計「把積分賽和一般對戰分開」）積分賽對局的紀錄帶 ranked:true（v1.93 起由結算標記）。沒帶 ranked 的呼叫端輸出不變。\n    if (o.ranked === 'only') q.ranked = true;\n    else if (o.ranked === 'exclude') q.ranked = { $ne: true };\n    q.$or = [\n",
  "pairs": [
   [
    "\n    if (o.winnerOnly) q.winner = { $in: [0, 1] };\n    // ⭐v2.22（站長 2026-12-22：原型統計「把積分賽和一般對戰分開」）積分賽對局的紀錄帶 ranked:true（v1.93 起由結算標記）。沒帶 ranked 的呼叫端輸出不變。\n    if (o.ranked === 'only') q.ranked = true;\n    else if (o.ranked === 'exclude') q.ranked = { $ne: true };\n    q.$or = [\n",
    "\n    if (o.winnerOnly) q.winner = { $in: [0, 1] };\n    q.$or = [\n"
   ],
   [
    "\n  }\n  // >>> v222-arch-sources\n  /** ⭐v2.22 牌組原型統計的資料來源（統計、明細、對戰矩陣共用這一份）：一般對戰／積分賽／錦標賽；'all'＝三個都算（一般與積分賽只掃一次，逐筆分桶）。 */\n  const ARCH_SOURCES = ['casual', 'ranked', 'tourn'];\n  function archSourceOf(v) { const s = String(v); return ARCH_SOURCES.includes(s) ? s : 'all'; }\n  /** 這次要不要掃對戰紀錄；要的話回查詢條件（淨化規則仍只有 buildCasualCleanFilter 一份）。 */\n  function archRecordFilter(source, opts) {\n    if (source === 'tourn') return null;\n    return buildCasualCleanFilter({ ...opts, archNoShow: true, ...(source === 'ranked' ? { ranked: 'only' } : source === 'casual' ? { ranked: 'exclude' } : {}) });\n  }\n  const archRecordBucket = (m) => (m && m.ranked === true ? 'ranked' : 'casual');\n  // <<< v222-arch-sources\n  // >>> v6626-clean-filter-bridge\n",
    "\n  }\n  // >>> v6626-clean-filter-bridge\n"
   ],
   [
    "\n      if (!ruleId) return res.status(400).json({ error: '需要 ruleId' });\n      const source = ['tourn', 'ranked'].includes(String(req.query.source)) ? String(req.query.source) : 'casual';\n      const since = req.query.since ? parseInt(req.query.since) : 0;\n",
    "\n      if (!ruleId) return res.status(400).json({ error: '需要 ruleId' });\n      const source = String(req.query.source) === 'tourn' ? 'tourn' : 'casual';\n      const since = req.query.since ? parseInt(req.query.since) : 0;\n"
   ],
   [
    "\n\n        if (source !== 'tourn') {\n          const q = archRecordFilter(source, { excludeAI, since });   // v159-arch-noshow；⭐v2.22 一般對戰與積分賽分開\n          // v6.242：**移除 limit(20000)** —— 與 v6.241 對錦標賽側的處理同一個理由：\n",
    "\n\n        if (source === 'casual') {\n          const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow\n          // v6.242：**移除 limit(20000)** —— 與 v6.241 對錦標賽側的處理同一個理由：\n"
   ],
   [
    "\n      }\n    };\n    // ⭐v2.22 積分賽統計用：回一支「牌表物件 {卡號: 張數} ⇒ 原型名稱」的函式（同一份中央分類；規則沒載入 ⇒ 一律 null）。\n    app.locals._archetypeClassifier = async () => {\n      const nameMap = await getCardNameMap();\n      const rules = nameMap.size ? await getEnabledRulesCached() : [];\n      return (cc) => archetypeNameOf(_mrEntries(cc), nameMap, rules);\n    };\n",
    "\n      }\n    };\n"
   ],
   [
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const source = archSourceOf(req.query.source);\n      const since = req.query.since ? parseInt(req.query.since) : 0;\n",
    "\n      if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n      const source = ['casual', 'tourn', 'all'].includes(String(req.query.source)) ? String(req.query.source) : 'all';\n      const since = req.query.since ? parseInt(req.query.since) : 0;\n"
   ],
   [
    "\n        const mk = () => ({ usage: 0, wins: 0, losses: 0, draws: 0 });\n        const stat = { casual: new Map(), ranked: new Map(), tourn: new Map() };\n        const mkU = () => ({ usage: 0, wins: 0, losses: 0, draws: 0, cardFreq: new Map() });\n        const unclassified = { casual: mkU(), ranked: mkU(), tourn: mkU() };\n        const scanned = { casualMatches: 0, casualDecks: 0, rankedMatches: 0, rankedDecks: 0, tournEvents: 0, tournDecks: 0 };\n        // v0.93：有幾副牌同時命中 >=2 條規則。為 0 就代表規則彼此互斥、完全不需要優先序。\n",
    "\n        const mk = () => ({ usage: 0, wins: 0, losses: 0, draws: 0 });\n        const stat = { casual: new Map(), tourn: new Map() };\n        const unclassified = { casual: { usage: 0, wins: 0, losses: 0, draws: 0, cardFreq: new Map() },\n                               tourn: { usage: 0, wins: 0, losses: 0, draws: 0, cardFreq: new Map() } };\n        const scanned = { casualMatches: 0, casualDecks: 0, tournEvents: 0, tournDecks: 0 };\n        // v0.93：有幾副牌同時命中 >=2 條規則。為 0 就代表規則彼此互斥、完全不需要優先序。\n"
   ],
   [
    "\n        // ── 休閒（matchRecords）──沿用既有淨化規則（v0.98 只算有房號＝排 AI 與本機；v0.27/0.39 排中途離開）\n        // ⭐v2.22 積分賽（ranked:true）另記一桶；兩桶都要時只掃一次\n        if (source !== 'tourn') {\n          // v0.91：改用中央 buildCasualCleanFilter（單一來源，含離開場 finalTurn 門檻）\n          const q = archRecordFilter(source, { excludeAI, since });   // v159-arch-noshow\n          // v6.242：**移除 limit(20000)** —— 同明細端點：這是「每個原型的使用次數／勝負／\n",
    "\n        // ── 休閒（matchRecords）──沿用既有淨化規則（v0.98 只算有房號＝排 AI 與本機；v0.27/0.39 排中途離開）\n        if (source === 'casual' || source === 'all') {\n          // v0.91：改用中央 buildCasualCleanFilter（單一來源，含離開場 finalTurn 門檻）\n          const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow\n          // v6.242：**移除 limit(20000)** —— 同明細端點：這是「每個原型的使用次數／勝負／\n"
   ],
   [
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, ranked: 1 } })\n            .sort({ endedAt: -1 });\n          for await (const m of _cursor) {\n            const bk = archRecordBucket(m);\n            scanned[bk + 'Matches']++;\n            const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) await _y;\n            for (const side of ['p1', 'p2']) {\n",
    "\n          const _cursor = db.collection('matchRecords')\n            .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1 } })\n            .sort({ endedAt: -1 });\n          for await (const m of _cursor) {\n            scanned.casualMatches++;\n            const _y = adminScanYield(scanned.casualMatches); if (_y) await _y;\n            for (const side of ['p1', 'p2']) {\n"
   ],
   [
    "\n              if (!cc || !Object.keys(cc).length) continue;\n              scanned[bk + 'Decks']++;\n              tally(bk, cc, casualSideResult(m.winner, side === 'p1'));\n            }\n",
    "\n              if (!cc || !Object.keys(cc).length) continue;\n              scanned.casualDecks++;\n              tally('casual', cc, casualSideResult(m.winner, side === 'p1'));\n            }\n"
   ],
   [
    "\n        const data = { source, since, excludeAI, ruleCount: rules.length, scanned, multiHit,\n                       ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? pack(k) : null])) };\n        _archStatsCache.set(ck, { at: now, data });\n",
    "\n        const data = { source, since, excludeAI, ruleCount: rules.length, scanned, multiHit,\n                       casual: (source === 'tourn') ? null : pack('casual'),\n                       tourn: (source === 'casual') ? null : pack('tourn') };\n        _archStatsCache.set(ck, { at: now, data });\n"
   ],
   [
    "\n    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n    const source = archSourceOf(req.query.source);\n    const since = req.query.since ? (parseInt(req.query.since) || 0) : 0;\n",
    "\n    if (typeof db === 'undefined' || !db) return res.status(503).json({ error: 'db not ready' });\n    const source = ['casual', 'tourn', 'all'].includes(String(req.query.source)) ? String(req.query.source) : 'all';\n    const since = req.query.since ? (parseInt(req.query.since) || 0) : 0;\n"
   ],
   [
    "\n      const mkBucket = () => ({ usage: {}, pairs: {}, turnOrder: {} });   // v159：turnOrder[原型] = { first:[勝,負,和], second:[勝,負,和] }\n      const out = { casual: mkBucket(), ranked: mkBucket(), tourn: mkBucket() };\n      const scanned = { casualMatches: 0, casualDecks: 0, casualPairs: 0, tournEvents: 0, tournDecks: 0, tournPairs: 0,\n                        rankedMatches: 0, rankedDecks: 0, rankedPairs: 0,\n                        casualTurnKnown: 0, rankedTurnKnown: 0, tournTurnKnown: 0 };   // v159：知道誰先攻的對戰場數\n      const keyOf = (deckRef) => {\n",
    "\n      const mkBucket = () => ({ usage: {}, pairs: {}, turnOrder: {} });   // v159：turnOrder[原型] = { first:[勝,負,和], second:[勝,負,和] }\n      const out = { casual: mkBucket(), tourn: mkBucket() };\n      const scanned = { casualMatches: 0, casualDecks: 0, casualPairs: 0, tournEvents: 0, tournDecks: 0, tournPairs: 0,\n                        casualTurnKnown: 0, tournTurnKnown: 0 };   // v159：知道誰先攻的對戰場數\n      const keyOf = (deckRef) => {\n"
   ],
   [
    "\n      // ── 休閒：與 deck-archetype-stats 同一支 buildCasualCleanFilter、同樣只取牌表與勝方 ──\n      if (source !== 'tourn') {\n        const q = archRecordFilter(source, { excludeAI, since });   // v159-arch-noshow；⭐v2.22 積分賽另記一桶（只掃一次）\n        const cur = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, firstSeat: 1, ranked: 1 } })\n          .sort({ endedAt: -1 });\n        for await (const m of cur) {\n          const bk = archRecordBucket(m);\n          scanned[bk + 'Matches']++;\n          const _y = adminScanYield(scanned.casualMatches + scanned.rankedMatches); if (_y) await _y;\n          const sides = ['p1', 'p2'].map((side) => {\n",
    "\n      // ── 休閒：與 deck-archetype-stats 同一支 buildCasualCleanFilter、同樣只取牌表與勝方 ──\n      if (source === 'casual' || source === 'all') {\n        const q = buildCasualCleanFilter({ excludeAI, since, archNoShow: true });   // v159-arch-noshow\n        const cur = db.collection('matchRecords')\n          .find(q, { projection: { 'p1.cardCounts': 1, 'p2.cardCounts': 1, winner: 1, firstSeat: 1 } })\n          .sort({ endedAt: -1 });\n        for await (const m of cur) {\n          scanned.casualMatches++;\n          const _y = adminScanYield(scanned.casualMatches); if (_y) await _y;\n          const sides = ['p1', 'p2'].map((side) => {\n"
   ],
   [
    "\n          });\n          tallyMatch(bk, sides, bk, (m.firstSeat === 0 || m.firstSeat === 1) ? m.firstSeat : null);\n        }\n",
    "\n          });\n          tallyMatch('casual', sides, 'casual', (m.firstSeat === 0 || m.firstSeat === 1) ? m.firstSeat : null);\n        }\n"
   ],
   [
    "\n      const seen = new Set();\n      for (const bk of ARCH_SOURCES) for (const k of Object.keys(out[bk].usage)) seen.add(k);\n      const names = {};\n",
    "\n      const seen = new Set();\n      for (const bk of ['casual', 'tourn']) for (const k of Object.keys(out[bk].usage)) seen.add(k);\n      const names = {};\n"
   ],
   [
    "\n                     unclassifiedKey: ARCH_MU_UNCLASSIFIED,\n                     ...Object.fromEntries(ARCH_SOURCES.map((k) => [k, source === 'all' || source === k ? out[k] : null])), at: now };\n      _archMatchupCache.set(ck, { at: now, data });\n",
    "\n                     unclassifiedKey: ARCH_MU_UNCLASSIFIED,\n                     casual: (source === 'tourn') ? null : out.casual,\n                     tourn: (source === 'casual') ? null : out.tourn, at: now };\n      _archMatchupCache.set(ck, { at: now, data });\n"
   ],
   [
    "\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n    const RK_LOBBY_GIVEUP_MS = 3 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢（⭐v2.22：10 → 3 分鐘；自動配對進房後幾秒就開局，停這麼久就是有人沒進來，不要讓雙方被卡住）\n    const RK_JUST_PAIRED_MS = 15 * 1000;\n    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n",
    "\n      'gameState.winner': 1, 'gameState.turn': 1, 'gameState.winReason': 1, 'gameState.setupDone': 1 };\n    const RK_LOBBY_GIVEUP_MS = 10 * 60 * 1000;     // 配對後房間停在等待中超過這麼久 ⇒ 沒開打，作廢\n    const RK_IDLE_GIVEUP_MS = 30 * 60 * 1000;      // 對戰中的房間 30 分鐘沒有任何更新（含心跳）⇒ 已無人在線，作廢\n"
   ],
   [
    "\n     */\n    async function _rkSettlePairing(p, cfg, nowMs, reportedBy, asker) {\n      let waited = null;\n",
    "\n     */\n    async function _rkSettlePairing(p, cfg, nowMs, reportedBy) {\n      let waited = null;\n"
   ],
   [
    "\n        } else if (!sameRoom) voided = await _rkVoidPairing(p, 'room-gone', nowMs);\n        // ⭐v2.22 兩條「沒開打」都只動還沒鎖定首局的配對，寫入時再核對一次（讀房間與寫入之間剛好開局 ⇒ 不作廢）\n        else if (room.status === 'lobby' && !p.gameId && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) voided = await _rkVoidPairing(p, 'never-started', nowMs, room, { gameId: null });\n        // ⭐v2.22（玩家回報、紀錄證實）配對成功、房開好了但沒開打，玩家已經離開（座位上沒有他）又要排下一場 ⇒ 立刻作廢；\n        //   原本要等房間停滿 10 分鐘，這段時間一直被「還有一場積分賽對局沒有結束」擋住。asker＝正在排隊的本人；他還坐在裡面（別的分頁）⇒ 照舊擋。\n        // 登記過開局、房間卻退回等待中（積分賽畫面本來就擋「返回房間」，極少見）⇒ 照舊 10 分鐘上限，不可永遠卡住\n        else if (room.status === 'lobby' && p.gameId && nowMs - (p.createdAt || 0) > 10 * 60 * 1000) voided = await _rkVoidPairing(p, 'game-changed', nowMs, room, { gameId: p.gameId });\n        else if (asker && room.status === 'lobby' && !p.gameId && !(Array.isArray(room.seats) ? room.seats : []).slice(0, 2).some((x) => x && x.uid && _rkEmail(x.email) === asker)) {\n          // 剛成立 15 秒內：客人可能正在另一個分頁進房 ⇒ 先不作廢（否則那一場打完也不計分），請他稍等\n          if (nowMs - (p.createdAt || 0) < RK_JUST_PAIRED_MS) return { state: 'playing', fresh: true };\n          voided = await _rkVoidPairing(p, 'never-started', nowMs, room, { gameId: null });\n        }\n        else {\n",
    "\n        } else if (!sameRoom) voided = await _rkVoidPairing(p, 'room-gone', nowMs);\n        else if (room.status === 'lobby' && nowMs - (p.createdAt || 0) > RK_LOBBY_GIVEUP_MS) voided = await _rkVoidPairing(p, 'never-started', nowMs, room);\n        else {\n"
   ],
   [
    "\n    });\n    // >>> v222-ranked-stats\n    // ⭐v2.22（站長 2026-12-22：「積分賽也要製作自己的統計分頁，讓我可以查詢玩家戰績、常用牌組、積分、email等等資訊」）管理員專用、只讀。\n    //   ⚠ Rule 92：\n    //     ・整季統計只在管理員打開分頁（或按重新整理）時算；結果快取 5 分鐘、同時的請求合併成一次；失敗 30 秒內不重試。\n    //     ・分批讀（每批 200 場、主鍵 $in）、批與批之間停 20 毫秒，逐筆分類也讓路 ⇒ 不會卡住玩家的請求。\n    //     ・不新增索引、不寫任何資料。單一玩家走既有索引 {a|b, seasonId, createdAt}，最多 300 場。\n    //     ・以賽季找整季比賽沒有專用索引（會掃過所有賽季的比賽結果）：只在管理員打開時、最多 5 分鐘一次，目前量很小；累積到數萬場時再評估加 {seasonId} 索引（要先問站長）。\n    //   資料來源：比賽結果 rankedMatches（勝敗、分數）＋配對 rankedPairings（雙方牌表、暱稱）＋對戰紀錄 matchRecords（先攻、時長；沒有就略過）。\n    const RK_STATS_TTL_MS = 5 * 60 * 1000, RK_STATS_FAIL_MS = 30 * 1000, RK_STATS_BATCH = 200, RK_STATS_PLAYER_MAX = 300;\n    const _rkStatsCache = new Map();   // 賽季 id → { at, data } 或 { failAt }\n    const _rkStatsIn = new Map();      // 賽季 id → Promise\n    const _rkStatsPause = (ms) => new Promise((r) => setTimeout(r, ms));\n    const _rkStatsMatchProj = { a: 1, b: 1, seasonId: 1, roomCode: 1, gameId: 1, createdAt: 1, winner: 1, winReason: 1, finalTurn: 1, scored: 1, blockReason: 1, status: 1, voided: 1, 'before.rating': 1, 'after.rating': 1 };\n    /** 牌表字串（_rqDeckSig：卡號:張數,…）⇒ 物件。 */\n    function _rkDeckCounts(sig) {\n      const out = {};\n      if (typeof sig !== 'string') return out;\n      for (const x of sig.split(',')) { const i = x.lastIndexOf(':'); const n = Number(x.slice(i + 1)); if (i > 0 && n > 0) out[x.slice(0, i)] = n; }\n      return out;\n    }\n    /** 牌表 ⇒ 原型名稱（同一副牌只分類一次；null＝沒牌表或規則還沒載入）。 */\n    async function _rkStatsNamer() {\n      const mk = app.locals && app.locals._archetypeClassifier;\n      const f = typeof mk === 'function' ? await mk() : () => null;\n      const memo = new Map();\n      return (sig) => { if (!sig) return null; if (!memo.has(sig)) memo.set(sig, f(_rkDeckCounts(sig))); return memo.get(sig); };\n    }\n    /** 補上每場雙方的牌組、暱稱、先攻方、時長。先攻 first：0＝a 先攻、1＝b 先攻、null＝不知道。 */\n    async function _rkStatsEnrich(ms, nameOf) {\n      const ids = ms.map((m) => m._id), gids = ms.map((m) => m.gameId).filter((x) => typeof x === 'string' && x);\n      const [pairs, recs] = await Promise.all([\n        db.collection(RK_PAIR_COLL).find({ _id: { $in: ids } }, { projection: { 'a.deck': 1, 'b.deck': 1, 'a.nick': 1, 'b.nick': 1 } }).toArray(),\n        gids.length ? db.collection('matchRecords').find({ _id: { $in: gids } }, { projection: { firstSeat: 1, durationMs: 1, 'p1.email': 1, 'p2.email': 1 } }).toArray() : [],\n      ]);\n      const pm = new Map(pairs.map((x) => [x._id, x])), rm = new Map(recs.map((x) => [x._id, x]));\n      return ms.map((m) => {\n        const p = pm.get(m._id) || {}, r = rm.get(m.gameId) || null;\n        const e1 = r && r.p1 ? _rkEmail(r.p1.email) : null, e2 = r && r.p2 ? _rkEmail(r.p2.email) : null;\n        const seatA = e1 && e1 === m.a ? 0 : e2 && e2 === m.a ? 1 : e1 && e1 === m.b ? 1 : e2 && e2 === m.b ? 0 : null;   // a 坐在哪一席\n        const first = r && (r.firstSeat === 0 || r.firstSeat === 1) && seatA !== null ? (r.firstSeat === seatA ? 0 : 1) : null;\n        return { m, state: _rkHistState(m), decks: [nameOf(p.a && p.a.deck), nameOf(p.b && p.b.deck)], nicks: [_rkPairNick(p.a), _rkPairNick(p.b)],\n          first, dur: r && Number.isFinite(r.durationMs) && r.durationMs > 0 ? r.durationMs : null };\n      });\n    }\n    /** 名片暱稱 → 積分賽記下的 → 最近報名錦標賽的（與排行榜同一套順序）。分批查，回傳 (email) => 暱稱（查無＝''）。 */\n    async function _rkStatsNicks(emails, own) {\n      const all = [...new Set(emails)], prof = new Map();\n      for (let i = 0; i < all.length; i += 500) { for (const [k, v] of await _rkProfilesOf(all.slice(i, i + 500))) prof.set(k, v); if (all.length > 500) await _rkStatsPause(20); }\n      const nk = (e) => (prof.get(e) || {}).nick || own(e) || '';\n      const rest = all.filter((e) => !nk(e)); let reg = () => '';\n      for (let i = 0; i < rest.length; i += 500) { reg = await _rkRegNicks(rest.slice(i, i + 500)); if (rest.length > 500) await _rkStatsPause(20); }\n      return (e) => nk(e) || reg(e) || '';\n    }\n    const _rkWinnerOk = (m) => m.winner === 0 || m.winner === 1;\n    async function _rkStatsBuild(season, cfg) {\n      const y = app.locals && app.locals._adminScanYield, yieldAt = typeof y === 'function' ? y : (n) => (n % 200 ? null : new Promise((r) => setImmediate(r)));\n      const nameOf = await _rkStatsNamer();\n      const sum = { matches: 0, scored: 0, unscored: 0, voided: 0, pending: 0, turns: 0, turnN: 0, dur: 0, durN: 0, first: [0, 0], blocked: {}, voidPairs: {} };\n      const daily = new Map(), decks = new Map(), per = new Map();\n      const P = (e) => { let p = per.get(e); if (!p) { p = { decks: new Map(), opp: new Map(), first: [0, 0], second: [0, 0], nick: '', last: 0, un: 0 }; per.set(e, p); } return p; };\n      const D = (map, k) => { let d = map.get(k); if (!d) { d = { n: 0, w: 0, first: [0, 0], second: [0, 0] }; map.set(k, d); } return d; };\n      const handle = (x) => {\n        const m = x.m; sum.matches++; sum[x.state]++;\n        const day = _rkDayKey(m.createdAt || 0, 0); daily.set(day, (daily.get(day) || 0) + 1);\n        for (const i of [0, 1]) { const p = P(i ? m.b : m.a); if ((m.createdAt || 0) >= p.last) { p.last = m.createdAt || 0; if (x.nicks[i]) p.nick = x.nicks[i]; } }\n        if (x.state === 'voided' || !_rkWinnerOk(m)) return;   // 作廢的場次只算場數，不進勝敗與牌組\n        if (x.state === 'unscored') { const k = m.blockReason || 'other'; sum.blocked[k] = (sum.blocked[k] || 0) + 1; }\n        if (Number.isFinite(m.finalTurn) && m.finalTurn > 0) { sum.turns += m.finalTurn; sum.turnN++; }\n        if (x.dur !== null && x.dur < 4 * 3600000) { sum.dur += x.dur; sum.durN++; }\n        if (x.first !== null) sum.first[m.winner === x.first ? 0 : 1]++;\n        for (const i of [0, 1]) {\n          const won = m.winner === i, p = P(i ? m.b : m.a), o = i ? m.a : m.b, slot = x.first === null ? null : x.first === i ? 'first' : 'second';\n          if (x.state === 'unscored') p.un++;\n          p.opp.set(o, (p.opp.get(o) || 0) + 1);\n          if (slot) p[slot][won ? 0 : 1]++;\n          if (x.decks[i] === null) continue;\n          for (const map of [decks, p.decks]) { const d = D(map, x.decks[i]); d.n++; if (won) d.w++; if (slot) d[slot][won ? 0 : 1]++; }\n        }\n      };\n      let batch = [], seen = 0;\n      const flush = async () => { if (!batch.length) return; let k = 0; for (const x of await _rkStatsEnrich(batch, nameOf)) { handle(x); const w = yieldAt(++k); if (w) await w; } batch = []; await _rkStatsPause(20); };\n      const cur = db.collection(RK_MATCH_COLL).find({ seasonId: season._id }, { projection: _rkStatsMatchProj });\n      for await (const m of cur) {\n        const w = yieldAt(++seen); if (w) await w;\n        if (!m || !m.a || !m.b || m.a === m.b) continue;\n        batch.push(m); if (batch.length >= RK_STATS_BATCH) await flush();\n      }\n      await flush();\n      for await (const p of db.collection(RK_PAIR_COLL).find({ status: 'void', seasonId: season._id }, { projection: { voidReason: 1 } })) { const w = yieldAt(++seen); if (w) await w; const k = p.voidReason || 'other'; sum.voidPairs[k] = (sum.voidPairs[k] || 0) + 1; }\n      const docs = [];\n      for await (const p of db.collection(RK_PLAYER_COLL).find({ seasonId: season._id }, { projection: { email: 1, rating: 1, rd: 1, games: 1, wins: 1, losses: 1, peakTier: 1, peakRating: 1, holds: 1, nick: 1, lastPlayedAt: 1 } })) { const w = yieldAt(++seen); if (w) await w; if (p && p.email) docs.push(p); }\n      const banned = new Set((await db.collection(RK_BAN_COLL).find({ active: true }, { projection: { _id: 1 } }).limit(5000).toArray()).map((b) => b._id));\n      const own = new Map(docs.map((p) => [p.email, _rkPairNick(p) || (per.get(p.email) || {}).nick || '']));\n      const nick = await _rkStatsNicks(docs.map((p) => p.email), (e) => own.get(e) || '');\n      const deckRow = ([name, d]) => ({ name, n: d.n, w: d.w, first: d.first, second: d.second });\n      const byN = (a, b) => b.n - a.n || (a.name < b.name ? -1 : 1);\n      const players = docs.map((p) => {\n        const s = per.get(p.email), top = s ? [...s.opp.entries()].sort((a, b) => b[1] - a[1])[0] : null;\n        return { email: p.email, nick: nick(p.email), rating: Number.isFinite(p.rating) ? Math.round(p.rating) : null, rd: Number.isFinite(p.rd) ? Math.round(p.rd) : null,\n          games: p.games || 0, wins: p.wins || 0, losses: p.losses || 0, unscored: s ? s.un : 0, tier: _rkTierIndex(cfg, p.rating), placement: _rkIsPlacement(cfg, p.games),\n          peakTier: Number.isInteger(p.peakTier) ? p.peakTier : -1, peakRating: Number.isFinite(p.peakRating) ? Math.round(p.peakRating) : null, last: p.lastPlayedAt || null,\n          hold: _rkOnHold(p), banned: banned.has(p.email), decks: s ? [...s.decks.entries()].map(deckRow).sort(byN).slice(0, 5).map((d) => ({ name: d.name, n: d.n, w: d.w })) : [],\n          deckKinds: s ? s.decks.size : 0, first: s ? s.first : [0, 0], second: s ? s.second : [0, 0], opponents: s ? s.opp.size : 0, topOpp: top ? { email: top[0], n: top[1] } : null };\n      }).sort((a, b) => (b.rating || 0) - (a.rating || 0));\n      return { season: { id: season._id, name: season.name, startAt: season.startAt, endAt: season.endAt, settled: season.settled === true, endedEarly: season.endedEarly === true }, at: Date.now(),\n        tiers: cfg.tiers.map((t) => ({ name: t.name, min: t.min })), placementGames: cfg.placementGames, summary: sum,\n        daily: [...daily.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([day, n]) => ({ day, n })), decks: [...decks.entries()].map(deckRow).sort(byN), players };\n    }\n    /** 重新整理失敗 ⇒ 原本那份還留著給一般讀取用。 */\n    function _rkStatsFor(season, cfg, fresh) {\n      const id = season._id, c = _rkStatsCache.get(id), now = Date.now();\n      if (c && c.data && now - c.at < (fresh ? 30 * 1000 : RK_STATS_TTL_MS)) return Promise.resolve(c.data);   // 按「重新整理」也至少隔 30 秒才重算\n      if (_rkStatsIn.has(id)) return _rkStatsIn.get(id);\n      if (c && c.failAt && now - c.failAt < RK_STATS_FAIL_MS) return Promise.reject(new Error('stats backoff'));\n      const p = _rkStatsBuild(season, cfg).then((data) => { if (_rkStatsCache.size > 8) _rkStatsCache.clear(); _rkStatsCache.set(id, { at: Date.now(), data }); return data; },\n        (e) => { const o = _rkStatsCache.get(id); _rkStatsCache.set(id, { ...(o && o.data ? { at: o.at, data: o.data } : {}), failAt: Date.now() }); throw e; }).finally(() => { _rkStatsIn.delete(id); });\n      _rkStatsIn.set(id, p);\n      return p;\n    }\n    // GET /api/admin/ranked/stats?season=：整季統計＋玩家清單（不給 season ⇒ 目前這一季；沒有就最近一季）\n    app.get('/api/admin/ranked/stats', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;\n        res.set && res.set('Cache-Control', 'private, no-store');\n        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });\n        const now = Date.now(), seasons = await _rkSeasonsLite(), want = String((req.query && req.query.season) || '');\n        const lite = seasons.map((s) => ({ id: s._id, name: s.name, startAt: s.startAt, endAt: s.endAt, settled: s.settled === true }));\n        const season = want ? seasons.find((s) => s._id === want) : (seasons.find((s) => _rkSeasonLive(s, now)) || seasons.find((s) => s.startAt <= now) || null);\n        if (!season) return want ? res.status(404).json({ rankedApi: 1, error: '找不到賽季' }) : res.json({ rankedApi: 1, ok: true, rankedStats: 1, seasons: lite, stats: null });\n        const cfg = await _rkGetConfig();\n        res.json({ rankedApi: 1, ok: true, rankedStats: 1, seasons: lite, stats: await _rkStatsFor(season, cfg, String((req.query && req.query.fresh) || '') === '1') });\n      } catch (e) { console.warn('[ranked] stats failed:', e && e.message); res.status(503).json({ rankedApi: 1, error: '積分賽統計暫時算不出來，請 30 秒後再試' }); }\n    });\n    // GET /api/admin/ranked/player-stats?email=&season=：一位玩家在這一季的每一場（最多 300 場，新到舊）\n    app.get('/api/admin/ranked/player-stats', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;\n        res.set && res.set('Cache-Control', 'private, no-store');\n        const email = _rkEmail(req.query && req.query.email), sid = String((req.query && req.query.season) || '');\n        if (!email || !sid) return res.status(400).json({ rankedApi: 1, error: '請指定玩家與賽季' });\n        if (!(await _rkHistEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });\n        const [ma, mb] = await Promise.all(['a', 'b'].map((k) => db.collection(RK_MATCH_COLL).find({ [k]: email, seasonId: sid }, { projection: _rkStatsMatchProj }).sort({ createdAt: -1 }).limit(RK_STATS_PLAYER_MAX).toArray()));\n        const all = [...ma, ...mb].filter((m) => m.a !== m.b).sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0)), ms = all.slice(0, RK_STATS_PLAYER_MAX);\n        const xs = ms.length ? await _rkStatsEnrich(ms, await _rkStatsNamer()) : [];\n        const oppOf = (m) => (m.a === email ? m.b : m.a), pairN = new Map();\n        for (const x of xs) for (const [e, n] of [[x.m.a, x.nicks[0]], [x.m.b, x.nicks[1]]]) if (n && !pairN.has(e)) pairN.set(e, n);   // 新到舊 ⇒ 留最近一次用的\n        const nick = await _rkStatsNicks([email, ...ms.map(oppOf)], (e) => pairN.get(e) || '');\n        const rt = (arr, i) => (Array.isArray(arr) && arr[i] && Number.isFinite(arr[i].rating) ? Math.round(arr[i].rating) : null);\n        res.json({ rankedApi: 1, ok: true, email, nick: nick(email), season: sid, truncated: all.length > ms.length || ma.length >= RK_STATS_PLAYER_MAX || mb.length >= RK_STATS_PLAYER_MAX,\n          matches: xs.map((x) => { const m = x.m, i = m.a === email ? 0 : 1;\n            return { id: m._id, at: m.createdAt || null, roomCode: m.roomCode || null, state: x.state, blockReason: m.blockReason || null, won: _rkWinnerOk(m) ? m.winner === i : null, reason: m.winReason || '', turn: m.finalTurn || null,\n              dur: x.dur, before: rt(m.before, i), after: m.scored ? rt(m.after, i) : null, deck: x.decks[i], opp: oppOf(m), oppNick: nick(oppOf(m)), oppDeck: x.decks[1 - i], oppRating: rt(m.before, 1 - i), first: x.first === null ? null : x.first === i }; }) });\n      } catch (e) { console.warn('[ranked] player stats failed:', e && e.message); res.status(500).json({ rankedApi: 1, error: '讀取玩家積分賽紀錄失敗' }); }\n    });\n    // <<< v222-ranked-stats\n    // POST /api/admin/ranked/manage：{ action: 'adjust' | 'void' | 'ban' | 'unban' | 'settle', ... }\n",
    "\n    });\n    // POST /api/admin/ranked/manage：{ action: 'adjust' | 'void' | 'ban' | 'unban' | 'settle', ... }\n"
   ],
   [
    "\n        const isHost = m.hostUid === uid;\n        // ⭐v2.22（站長 2026-12-22）按「接受」之前不給對手名稱（避免看到強的玩家就故意不接受）；分數對照排行榜就知道是誰 ⇒ 一樣不給。雙方都接受後（建房起）才給。\n        const hideOpp = m.phase === 'accept';\n        const oppInfo = hideOpp ? {} : { opponentNick: opp.nick };\n        const oppPlacement = _rkIsPlacement(cfg, opp.games);\n        if (cfg && cfg.showOppTier) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating && !hideOpp) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n",
    "\n        const isHost = m.hostUid === uid;\n        const oppInfo = { opponentNick: opp.nick };\n        const oppPlacement = _rkIsPlacement(cfg, opp.games);\n        if (cfg && cfg.showOppTier) oppInfo.opponentTier = oppPlacement ? null : _rkTierIndex(cfg, opp.rating);\n        if (cfg && cfg.showOppRating) oppInfo.opponentRating = oppPlacement ? null : Math.round(opp.rating);\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n"
   ],
   [
    "\n        //   只在這個人自己的排隊請求裡做，不在輪詢或一般對戰入口順手掃描，也沒有全站計時器。\n        let _busyCode = null, _failed = false, _fresh = false;\n        for (const ap of act) {\n",
    "\n        //   只在這個人自己的排隊請求裡做，不在輪詢或一般對戰入口順手掃描，也沒有全站計時器。\n        let _busyCode = null, _failed = false;\n        for (const ap of act) {\n"
   ],
   [
    "\n          let st;\n          try { st = await _rkSettlePairing(ap, cfg, now, 'auto', me.email); }\n          catch (e) {\n",
    "\n          let st;\n          try { st = await _rkSettlePairing(ap, cfg, now, 'auto'); }\n          catch (e) {\n"
   ],
   [
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.state === 'playing' && st.fresh) _fresh = true;\n          else if (st.state === 'playing' && !_busyCode) _busyCode = ap.roomCode;\n        }\n        if (_busyCode) return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + _busyCode + '）', { roomCode: _busyCode });   // ⭐v2.22 附房號 ⇒ 積分賽頁給「回到對戰」按鈕\n        if (_fresh) return _rqErr(res, 409, 'ranked-just-paired', '剛剛的配對才成立，請等 15 秒再重新配對');\n        if (_failed) return _rqErr(res, 503, 'ranked-not-ready', '上一場積分賽還在結算，請稍後再試');\n",
    "\n          _rqSettleBackoff.delete(ap._id);\n          if (st.state === 'playing' && !_busyCode) _busyCode = ap.roomCode;\n        }\n        if (_busyCode) return _rqErr(res, 409, 'ranked-busy', '還有一場積分賽對局沒有結束（房號 ' + _busyCode + '）');\n        if (_failed) return _rqErr(res, 503, 'ranked-not-ready', '上一場積分賽還在結算，請稍後再試');\n"
   ]
  ]
 },
 "src/lib/SiteTopBar.svelte": {
  "marker": "\n  //   ⚠ 不加 backdrop-filter／blur（低階筆電捲動會掉幀）；陰影只畫一次。\n  import { activeNavHref, focusMainContent, runHardRefresh, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 全站帳號區塊（最右邊）\n",
  "pairs": [
   [
    "\n  //   ⚠ 不加 backdrop-filter／blur（低階筆電捲動會掉幀）；陰影只畫一次。\n  import { activeNavHref, focusMainContent, runHardRefresh, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 全站帳號區塊（最右邊）\n",
    "\n  //   ⚠ 不加 backdrop-filter／blur（低階筆電捲動會掉幀）；陰影只畫一次。\n  import { activeNavHref, focusMainContent, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 全站帳號區塊（最右邊）\n"
   ],
   [
    "\n    <div class=\"stb-tools\">\n      {#if version}<button class=\"stb-ver\" type=\"button\" onclick={() => runHardRefresh()} title=\"更新到最新版本（清快取並重新載入這一頁）\" aria-label=\"目前版本 {version}，按下更新到最新版本\">v{version} <span aria-hidden=\"true\">🔄</span><b>更新</b></button>{/if}\n      <button class=\"stb-theme\" type=\"button\" onclick={ontoggle}\n",
    "\n    <div class=\"stb-tools\">\n      {#if version}<span class=\"stb-ver\">v{version}</span>{/if}\n      <button class=\"stb-theme\" type=\"button\" onclick={ontoggle}\n"
   ],
   [
    "\n    }\n    .stb-link:focus-visible, .stb-brand:focus-visible, .stb-theme:focus-visible, .stb-ver:focus-visible {\n      outline: 2px solid var(--ui-accent);\n",
    "\n    }\n    .stb-link:focus-visible, .stb-brand:focus-visible, .stb-theme:focus-visible {\n      outline: 2px solid var(--ui-accent);\n"
   ],
   [
    "\n      border-radius: 999px;\n      padding: 4px 9px;\n      background: transparent;\n      white-space: nowrap;\n      cursor: pointer;\n    }\n    .stb-ver b { margin-left: 2px; font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; color: var(--ui-topbar-text); }\n    .stb-ver:hover { background: var(--ui-topbar-hover); color: var(--ui-topbar-text); }\n    .stb-theme {\n",
    "\n      border-radius: 999px;\n      padding: 2px 8px;\n    }\n    .stb-theme {\n"
   ],
   [
    "\n    .stb-link { padding: 6px 8px; font-size: 13px; }\n    .stb-ver b { display: none; }   /* 窄的時候只留 🔄，免得帳號名稱被擠掉 */\n    .stb-link.active::after { left: 8px; right: 8px; }\n",
    "\n    .stb-link { padding: 6px 8px; font-size: 13px; }\n    .stb-link.active::after { left: 8px; right: 8px; }\n"
   ]
  ]
 },
 "src/lib/account/SiteAccount.svelte": {
  "marker": "\n  } from './account-store';\n  import { runHardRefresh, type UiTheme } from '$lib/site-theme';\n  import { VERSION } from '$lib/version';\n  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）\n",
  "pairs": [
   [
    "\n  } from './account-store';\n  import { runHardRefresh, type UiTheme } from '$lib/site-theme';\n  import { VERSION } from '$lib/version';\n  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）\n",
    "\n  } from './account-store';\n  import type { UiTheme } from '$lib/site-theme';\n  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）\n"
   ],
   [
    "\n  function closeMenu() { open = false; }\n  // ⭐v6.751（玩家建議）手機沒有頂端列 ⇒ 更新版本放在每一頁都有的帳號選單\n  function refresh() { open = false; runHardRefresh(); }\n  $effect(() => {\n",
    "\n  function closeMenu() { open = false; }\n  $effect(() => {\n"
   ],
   [
    "\n  {/if}\n  {#if variant === 'bottom'}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={refresh}>🔄 更新到最新版本<small class=\"sa-ver\">目前 v{VERSION}</small></button>{/if}\n  {#if loggedIn}\n",
    "\n  {/if}\n  {#if loggedIn}\n"
   ],
   [
    "\n  .sa-item:disabled { opacity: .55; cursor: default; }\n  .sa-ver { margin-left: auto; color: var(--ui-text-muted, #5b6472); font-size: 12px; }\n  .sa-primary { color: var(--ui-accent, #22684a); font-weight: 700; }\n",
    "\n  .sa-item:disabled { opacity: .55; cursor: default; }\n  .sa-primary { color: var(--ui-accent, #22684a); font-weight: 700; }\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\n  | { ok: true; view: CasualMatchView }\n  | { ok: false; message: string; code: string; status: number; /** ⭐v6.751 ranked-busy：還沒結束的那一場的房號 */ roomCode?: string };\n\n",
  "pairs": [
   [
    "\n  | { ok: true; view: CasualMatchView }\n  | { ok: false; message: string; code: string; status: number; /** ⭐v6.751 ranked-busy：還沒結束的那一場的房號 */ roomCode?: string };\n\n",
    "\n  | { ok: true; view: CasualMatchView }\n  | { ok: false; message: string; code: string; status: number };\n\n"
   ],
   [
    "\n  }\n  if (!res.ok) return { ok: false, message: String(j.error || '自動配對失敗'), code: String(j.code || 'error'), status: res.status, roomCode: typeof j.roomCode === 'string' ? j.roomCode : undefined };\n  return { ok: true, view: j as unknown as CasualMatchView };\n",
    "\n  }\n  if (!res.ok) return { ok: false, message: String(j.error || '自動配對失敗'), code: String(j.code || 'error'), status: res.status };\n  return { ok: true, view: j as unknown as CasualMatchView };\n"
   ]
  ]
 },
 "src/lib/game/engine.ts": {
  "marker": "\n  let appliedPref: 'first' | 'second' | null = null;\n  let randomPick = false;   // ⭐v6.751 先後攻真的由系統隨機決定（不是玩家選的）\n  if (options?.firstPlayerOverride !== undefined) {\n",
  "pairs": [
   [
    "\n  let appliedPref: 'first' | 'second' | null = null;\n  let randomPick = false;   // ⭐v6.751 先後攻真的由系統隨機決定（不是玩家選的）\n  if (options?.firstPlayerOverride !== undefined) {\n",
    "\n  let appliedPref: 'first' | 'second' | null = null;\n  if (options?.firstPlayerOverride !== undefined) {\n"
   ],
   [
    "\n      // v5.476 對手決定：贏擲幣方把先後攻決定權讓給對手(敗方)，用敗方的偏好換算。\n      //   敗方也選「對手決定」或「隨機」→ 真的再抽一次（⭐v6.751，見下面「隨機」）。\n      const loserIdx = (1 - coinWinnerIdx) as 0 | 1;\n",
    "\n      // v5.476 對手決定：贏擲幣方把先後攻決定權讓給對手(敗方)，用敗方的偏好換算。\n      //   敗方也選「對手決定」或「隨機」→ 隨機（勝方先攻；coinWinnerIdx 本就隨機，等同隨機結果）。\n      const loserIdx = (1 - coinWinnerIdx) as 0 | 1;\n"
   ],
   [
    "\n      else if (loserPref === 'second') firstPlayerIdx = coinWinnerIdx;\n      else { firstPlayerIdx = Math.random() < 0.5 ? 0 : 1; randomPick = true; }\n      appliedPref = firstPlayerIdx === coinWinnerIdx ? 'first' : 'second';\n    } else {\n      // ⭐v6.751（站長 2026-12-22：「先後攻選「隨機」要改成真的隨機」）擲贏又選隨機 ⇒ 再抽一次。\n      //   以前直接讓擲贏的人先攻：雙方都選隨機時看起來是 50/50，但對手選「後攻」時，選隨機的人會 100% 先攻。\n      firstPlayerIdx = Math.random() < 0.5 ? 0 : 1;\n      randomPick = true;\n    }\n",
    "\n      else if (loserPref === 'second') firstPlayerIdx = coinWinnerIdx;\n      else firstPlayerIdx = coinWinnerIdx;\n      appliedPref = firstPlayerIdx === coinWinnerIdx ? 'first' : 'second';\n    } else {\n      firstPlayerIdx = coinWinnerIdx;\n    }\n"
   ],
   [
    "\n    const choseFirst = coinWinnerIdx === firstPlayerIdx;\n    st = addLog(st, `🪙 擲硬幣：${state.players[coinWinnerIdx].name} 獲勝，${randomPick ? '隨機決定' : '選擇'}${choseFirst ? '先攻' : '後攻'}`, null);\n  }\n",
    "\n    const choseFirst = coinWinnerIdx === firstPlayerIdx;\n    st = addLog(st, `🪙 擲硬幣：${state.players[coinWinnerIdx].name} 獲勝，選擇${choseFirst ? '先攻' : '後攻'}`, null);\n  }\n"
   ]
  ]
 },
 "src/lib/game/room-oracle.ts": {
  "marker": "\n\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {\n  const uid = oracleCurrentUid();\n",
  "pairs": [
   [
    "\n\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {\n  const uid = oracleCurrentUid();\n",
    "\n\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1): Promise<boolean> {\n  const uid = oracleCurrentUid();\n"
   ],
   [
    "\n      if (!_waitingOnOpp(myGs as any, mySeatIdx)) throw new Error('OPP_ACTED');\n      if (stillOk && !stillOk(myGs as GameState)) throw new Error('OPP_ACTED');   // ⭐v6.751 積分賽「連續 3 回合沒操作」：對手剛回來動過 ⇒ 不判\n      const oppIdx = (1 - mySeatIdx) as 0 | 1;\n",
    "\n      if (!_waitingOnOpp(myGs as any, mySeatIdx)) throw new Error('OPP_ACTED');\n      const oppIdx = (1 - mySeatIdx) as 0 | 1;\n"
   ]
  ]
 },
 "src/lib/game/room.ts": {
  "marker": "\n}\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {\n  const uid = auth.currentUser?.uid;\n",
  "pairs": [
   [
    "\n}\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1, stillOk?: (cur: GameState) => boolean): Promise<boolean> {\n  const uid = auth.currentUser?.uid;\n",
    "\n}\nexport async function claimOpponentForfeit(roomCode: string, mySeatIdx: 0 | 1): Promise<boolean> {\n  const uid = auth.currentUser?.uid;\n"
   ],
   [
    "\n  if (!_waitingOnOpp(myGs as any, mySeatIdx)) return false;\n  if (stillOk && !stillOk(myGs as GameState)) return false;   // ⭐v6.751\n  const oppIdx = (1 - mySeatIdx) as 0 | 1;\n",
    "\n  if (!_waitingOnOpp(myGs as any, mySeatIdx)) return false;\n  const oppIdx = (1 - mySeatIdx) as 0 | 1;\n"
   ]
  ]
 },
 "src/lib/game/types.ts": {
  "marker": "\n  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */\n  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number; idle?: { run: [number, number]; key: [string, string] } };   // auto：自動收尾的次數（auto-step.ts）；idle：各座位連續幾個自己的回合都由電腦收尾（ranked-clock.ts）\n  /** 由 createGame 擲硬幣決定的先手方 */\n",
  "pairs": [
   [
    "\n  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */\n  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number; idle?: { run: [number, number]; key: [string, string] } };   // auto：自動收尾的次數（auto-step.ts）；idle：各座位連續幾個自己的回合都由電腦收尾（ranked-clock.ts）\n  /** 由 createGame 擲硬幣決定的先手方 */\n",
    "\n  /** ⭐v6.745 積分賽個人總時數計時（只有積分賽、且配對時有開才有；見 lib/ranked/ranked-clock.ts）。引擎不讀它。 */\n  rankedClock?: import('../tournament/player-clock').PlayerClockState & { auto?: number };   // auto：自動收尾的次數（auto-step.ts）\n  /** 由 createGame 擲硬幣決定的先手方 */\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n\n  let m = $state<RankedMatcherState>({ view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' });\n  let viewAt = $state(0), now = $state(0);   // 收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）\n",
  "pairs": [
   [
    "\n\n  let m = $state<RankedMatcherState>({ view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' });\n  let viewAt = $state(0), now = $state(0);   // 收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）\n",
    "\n\n  let m = $state<RankedMatcherState>({ view: null, busy: false, answering: false, entered: false, error: '', notice: '' });\n  let viewAt = $state(0), now = $state(0);   // 收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）\n"
   ],
   [
    "\n    {#if m.error}<p class=\"err\">{m.error}</p>{/if}\n    {#if m.unfinished}\n      <div class=\"uf\" role=\"alert\"><p>上一場積分賽（房號 {m.unfinished}）還沒有結束，結束後才能開始下一場。</p>\n        <a class=\"go\" href=\"{base}/game?mode=online&rkback={encodeURIComponent(m.unfinished)}\">⚔️ 回到那一場對戰</a>\n        <p class=\"s2\">可以繼續打完，或在對戰中按「投降」結束這一場（算輸）；還沒開打的話，離開房間就可以重新配對。</p></div>\n    {/if}\n    {#if verAsk}\n",
    "\n    {#if m.error}<p class=\"err\">{m.error}</p>{/if}\n    {#if verAsk}\n"
   ],
   [
    "\n      <h3>⚔️ 找到對手！</h3>\n      <p class=\"s\">雙方都接受後，才會顯示對手的名稱。</p>\n      <p class=\"s\">{#if found.opponentTier !== undefined}<span class=\"tier-pill {rankedTierClass(found.opponentTier)}\">{found.opponentTier === null ? '定級中' : tierName(found.opponentTier)}</span>{/if}</p>\n      <p class=\"s\">剩下 {left} 秒</p>\n",
    "\n      <h3>⚔️ 找到對手！</h3>\n      <div class=\"o\">{found.opponentNick}</div>\n      <p class=\"s\">{#if found.opponentTier !== undefined}<span class=\"tier-pill {rankedTierClass(found.opponentTier)}\">{found.opponentTier === null ? '定級中' : tierName(found.opponentTier)}</span>{/if}{#if found.opponentRating != null}<span class=\"pt\">{found.opponentRating} 分</span>{/if}</p>\n      <p class=\"s\">剩下 {left} 秒</p>\n"
   ],
   [
    "\n  .dlg h3 { margin: 0 0 10px; font-size: 19px; }\n  .uf { margin: 0 0 4px; padding: 12px; border-radius: 12px; border: 1px solid var(--ui-accent); background: var(--ui-bg-sunken); }\n  .uf p { margin: 0; font-size: 14px; }\n  .uf .s2 { margin-top: 8px; font-size: 13px; color: var(--ui-text-muted); }\n  .uf .go { margin-top: 10px; box-sizing: border-box; text-align: center; text-decoration: none; }\n  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }\n  .tier-pill { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; border: 1px solid currentColor; }\n",
    "\n  .dlg h3 { margin: 0 0 10px; font-size: 19px; }\n  .o { font-size: 20px; font-weight: 800; overflow-wrap: anywhere; }\n  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }\n  .pt { margin-left: 8px; }\n  .tier-pill { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; border: 1px solid currentColor; }\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-clock.ts": {
  "marker": "\n\n/** ⭐v6.751 對手連續這麼多個自己的回合都由電腦收尾 ⇒ 當作已經離開，對手的瀏覽器可以宣告棄權獲勝（站長 2026-12-22 同意）。 */\nexport const RANKED_AWAY_TURNS = 3;\n/** 已經當作離開時，這個回合再等這麼久沒動靜就出現宣告鈕（剛好回來的人還有時間操作一手）。 */\nexport const RANKED_AWAY_WAIT_MS = 15_000;\ntype RankedClock = NonNullable<GameState['rankedClock']>;\nfunction idleOf(c: GameState['rankedClock']): NonNullable<RankedClock['idle']> {\n  const i = c?.idle;\n  return i && pair(i.run, num) && pair(i.key, (x) => typeof x === 'string') ? { run: [...i.run], key: [...i.key] } : { run: [0, 0], key: ['', ''] };\n}\n/** 這個座位的回合鍵裡的回合數（自己的回合數每輪 +1）；不是這種鍵 ⇒ -1。 */\nconst turnOfKey = (key: string): number => { const n = Number(key.split(':')[1]); return key && Number.isInteger(n) ? n : -1; };\n/**\n * 這個座位到目前為止「連續」幾個自己的回合都由電腦收尾（自己只要操作過一手就歸零）。\n *   最後一次收尾必須就是他最近的那個回合：中間有任何一個回合是自己結束的（對手是不會歸零的舊版網頁也一樣）⇒ 不算連續。\n */\nexport function rankedIdleRun(g: GameState | null | undefined, seat: Seat): number {\n  if (!g) return 0;\n  const i = idleOf(g.rankedClock), last = turnOfKey(i.key[seat]);\n  return last >= 0 && last >= g.turn - 1 ? i.run[seat] : 0;\n}\nexport function rankedSeatAway(g: GameState | null | undefined, seat: Seat): boolean { return !!g && g.phase === 'playing' && rankedIdleRun(g, seat) >= RANKED_AWAY_TURNS; }\n\n/** 套用一手之後，把計時結算到現在並寫進新盤面。沒有計時、或對局已結束 ⇒ 原樣回傳。by：這一手是哪個座位的玩家自己操作的（連續代收尾次數歸零）。 */\nexport function stampRankedClock(prev: GameState, next: GameState, minutes: number, now: number, by?: Seat): GameState {\n  if (next.phase !== 'playing') return next;\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.751 對手連續這麼多個自己的回合都由電腦收尾 ⇒ 當作已經離開，對手的瀏覽器可以宣告棄權獲勝（站長 2026-12-22 同意）。 */\nexport const RANKED_AWAY_TURNS = 3;\n/** 已經當作離開時，這個回合再等這麼久沒動靜就出現宣告鈕（剛好回來的人還有時間操作一手）。 */\nexport const RANKED_AWAY_WAIT_MS = 15_000;\ntype RankedClock = NonNullable<GameState['rankedClock']>;\nfunction idleOf(c: GameState['rankedClock']): NonNullable<RankedClock['idle']> {\n  const i = c?.idle;\n  return i && pair(i.run, num) && pair(i.key, (x) => typeof x === 'string') ? { run: [...i.run], key: [...i.key] } : { run: [0, 0], key: ['', ''] };\n}\n/** 這個座位的回合鍵裡的回合數（自己的回合數每輪 +1）；不是這種鍵 ⇒ -1。 */\nconst turnOfKey = (key: string): number => { const n = Number(key.split(':')[1]); return key && Number.isInteger(n) ? n : -1; };\n/**\n * 這個座位到目前為止「連續」幾個自己的回合都由電腦收尾（自己只要操作過一手就歸零）。\n *   最後一次收尾必須就是他最近的那個回合：中間有任何一個回合是自己結束的（對手是不會歸零的舊版網頁也一樣）⇒ 不算連續。\n */\nexport function rankedIdleRun(g: GameState | null | undefined, seat: Seat): number {\n  if (!g) return 0;\n  const i = idleOf(g.rankedClock), last = turnOfKey(i.key[seat]);\n  return last >= 0 && last >= g.turn - 1 ? i.run[seat] : 0;\n}\nexport function rankedSeatAway(g: GameState | null | undefined, seat: Seat): boolean { return !!g && g.phase === 'playing' && rankedIdleRun(g, seat) >= RANKED_AWAY_TURNS; }\n\n/** 套用一手之後，把計時結算到現在並寫進新盤面。沒有計時、或對局已結束 ⇒ 原樣回傳。by：這一手是哪個座位的玩家自己操作的（連續代收尾次數歸零）。 */\nexport function stampRankedClock(prev: GameState, next: GameState, minutes: number, now: number, by?: Seat): GameState {\n  if (next.phase !== 'playing') return next;\n",
    "\n\n/** 套用一手之後，把計時結算到現在並寫進新盤面。沒有計時、或對局已結束 ⇒ 原樣回傳。 */\nexport function stampRankedClock(prev: GameState, next: GameState, minutes: number, now: number): GameState {\n  if (next.phase !== 'playing') return next;\n"
   ],
   [
    "\n  const clock = advancePlayerClock(base, next, policyOf(min), Math.max(now, base?.at ?? now));\n  if (!clock) return next;\n  const out: RankedClock = clock;\n  if ((by === 0 || by === 1) && out.idle) { const idle = idleOf(out); idle.run[by] = 0; idle.key[by] = ''; out.idle = idle; }\n  return { ...next, rankedClock: out };\n}\n\n/** 自動收尾寫進房間的盤面：加一行紀錄、結算計時、收尾次數＋1（舊盤面從此蓋不掉它，見 auto-step.ts）。\n *  seat：替誰收尾。只有在他自己的回合才算進連續次數，同一個半回合分好幾步收尾只算一次。 */\nexport function sealRankedAuto(base: GameState, step: GameState, minutes: number, now: number, seat?: Seat): GameState {\n  const next = stampRankedClock(base, { ...step, log: [...step.log, { turn: step.turn, playerIndex: null, timestamp: now, message: RANKED_AUTO_LOG }] }, minutes, now);\n  const clock = next.rankedClock ?? rankedClockBase(base, minutes, now);\n  if (!clock) return next;\n  const idle = idleOf(base.rankedClock), key = actionTurnKey(base);\n  if (seat !== undefined && base.activePlayerIndex === seat && idle.key[seat] !== key) { idle.run[seat] = turnOfKey(idle.key[seat]) === base.turn - 1 ? idle.run[seat] + 1 : 1; idle.key[seat] = key; }\n  return { ...next, rankedClock: { ...clock, auto: autoStepCount(base) + 1, idle } };\n}\n",
    "\n  const clock = advancePlayerClock(base, next, policyOf(min), Math.max(now, base?.at ?? now));\n  return clock ? { ...next, rankedClock: clock } : next;\n}\n\n/** 自動收尾寫進房間的盤面：加一行紀錄、結算計時、收尾次數＋1（舊盤面從此蓋不掉它，見 auto-step.ts）。 */\nexport function sealRankedAuto(base: GameState, step: GameState, minutes: number, now: number): GameState {\n  const next = stampRankedClock(base, { ...step, log: [...step.log, { turn: step.turn, playerIndex: null, timestamp: now, message: RANKED_AUTO_LOG }] }, minutes, now);\n  const clock = next.rankedClock ?? rankedClockBase(base, minutes, now);\n  return clock ? { ...next, rankedClock: { ...clock, auto: autoStepCount(base) + 1 } } : next;\n}\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-match-client.ts": {
  "marker": "\n}\nexport interface RankedMatcherState { view: CasualMatchView | null; busy: boolean; answering: boolean; entered: boolean; error: string; notice: string;\n  /** ⭐v6.751 按開始配對時，伺服器說上一場還沒結束 ⇒ 那一場的房號（畫面給「回到對戰」）；沒有 ⇒ 空字串 */\n  unfinished: string }\n\n/** 「還有一場沒結束」的房號：新伺服器直接給；舊伺服器只寫在訊息裡。 */\nexport function rankedUnfinishedRoom(r: CasualMatchResult): string {\n  if (r.ok || r.code !== 'ranked-busy') return '';\n  const c = (r.roomCode || (/房號 ([A-Za-z0-9]+)/.exec(r.message) ?? [])[1] || '').toUpperCase();\n  return RANKED_ROOM_RE.test(c) ? c : '';\n}\nexport const RANKED_ROOM_RE = /^[A-Z0-9]{4,12}$/;\n\nexport function createRankedMatcher(d: RankedMatcherDeps) {\n  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };\n  let gen = 0, seq = 0, applied = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的\n",
  "pairs": [
   [
    "\n}\nexport interface RankedMatcherState { view: CasualMatchView | null; busy: boolean; answering: boolean; entered: boolean; error: string; notice: string;\n  /** ⭐v6.751 按開始配對時，伺服器說上一場還沒結束 ⇒ 那一場的房號（畫面給「回到對戰」）；沒有 ⇒ 空字串 */\n  unfinished: string }\n\n/** 「還有一場沒結束」的房號：新伺服器直接給；舊伺服器只寫在訊息裡。 */\nexport function rankedUnfinishedRoom(r: CasualMatchResult): string {\n  if (r.ok || r.code !== 'ranked-busy') return '';\n  const c = (r.roomCode || (/房號 ([A-Za-z0-9]+)/.exec(r.message) ?? [])[1] || '').toUpperCase();\n  return RANKED_ROOM_RE.test(c) ? c : '';\n}\nexport const RANKED_ROOM_RE = /^[A-Z0-9]{4,12}$/;\n\nexport function createRankedMatcher(d: RankedMatcherDeps) {\n  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };\n  let gen = 0, seq = 0, applied = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的\n",
    "\n}\nexport interface RankedMatcherState { view: CasualMatchView | null; busy: boolean; answering: boolean; entered: boolean; error: string; notice: string }\n\nexport function createRankedMatcher(d: RankedMatcherDeps) {\n  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '' };\n  let gen = 0, seq = 0, applied = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的\n"
   ],
   [
    "\n      const g = ++gen, n = ++seq;\n      s.busy = true; s.error = ''; s.notice = ''; s.unfinished = ''; emit();\n      const r = await d.join();\n",
    "\n      const g = ++gen, n = ++seq;\n      s.busy = true; s.error = ''; s.notice = ''; emit();\n      const r = await d.join();\n"
   ],
   [
    "\n      if (g !== gen) { emit(); if (r.ok) d.leave(false); return; }   // 等待期間取消或離開 ⇒ 伺服器那邊可能已排進去，要退掉\n      if (!r.ok) { s.unfinished = rankedUnfinishedRoom(r); s.error = s.unfinished ? '' : r.message; s.view = null; emit(); return; }\n      apply(r.view, g, n);\n",
    "\n      if (g !== gen) { emit(); if (r.ok) d.leave(false); return; }   // 等待期間取消或離開 ⇒ 伺服器那邊可能已排進去，要退掉\n      if (!r.ok) { s.error = r.message; s.view = null; emit(); return; }\n      apply(r.view, g, n);\n"
   ]
  ]
 },
 "src/lib/site-theme.ts": {
  "marker": "\n\n/**\n * ⭐v6.751 每一頁都能按的「更新版本」（頂端列版本號、手機帳號選單）。放在這裡是因為 layout 本來就載入本檔 ⇒ 不多一個預載檔。\n *   詢問視窗與清快取動態載入；載不到（網站剛更新、舊檔已下架）⇒ 先卸載 Service Worker 再重新載入，否則可能又拿到它快取的舊頁。\n */\nexport function runHardRefresh(): void {\n  import('$lib/hard-refresh-ask').then((m) => m.askHardRefresh(), async () => {\n    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister(); } catch { /* 沒有也照樣重新載入 */ }\n    location.reload();\n  });\n}\n",
  "pairs": [
   [
    "\n\n/**\n * ⭐v6.751 每一頁都能按的「更新版本」（頂端列版本號、手機帳號選單）。放在這裡是因為 layout 本來就載入本檔 ⇒ 不多一個預載檔。\n *   詢問視窗與清快取動態載入；載不到（網站剛更新、舊檔已下架）⇒ 先卸載 Service Worker 再重新載入，否則可能又拿到它快取的舊頁。\n */\nexport function runHardRefresh(): void {\n  import('$lib/hard-refresh-ask').then((m) => m.askHardRefresh(), async () => {\n    try { for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister(); } catch { /* 沒有也照樣重新載入 */ }\n    location.reload();\n  });\n}\n",
    "\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.751';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.751';\n",
    "\n */\nexport const VERSION = '6.750';\n"
   ]
  ]
 },
 "src/routes/+page.svelte": {
  "marker": "<script lang=\"ts\">\n  import { askHardRefresh } from '$lib/hard-refresh-ask';   // ⭐v6.751 全站共用（實際動作仍是 $lib/hard-refresh 的 hardRefreshNow()）\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n",
  "pairs": [
   [
    "<script lang=\"ts\">\n  import { askHardRefresh } from '$lib/hard-refresh-ask';   // ⭐v6.751 全站共用（實際動作仍是 $lib/hard-refresh 的 hardRefreshNow()）\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n",
    "<script lang=\"ts\">\n  import { uiConfirm } from '$lib/game/battle-dialog';   // ⭐v6.717 原生 confirm 換成頁內視窗（畫面由 +layout 掛）\n  import { pageScrollLock } from '$lib/page-scroll-lock'; // ⭐v6.457 彈出視窗開著時手機不捲到背景（中央）\n"
   ],
   [
    "\n  const STD_MARKS_LABEL = DEFAULT_CARD_POLICY.allowedMarks.join(' / ');\n  // v6.264 較舊 changelog 條目的補充說明「展開才取得」（純函式抽在 lib，守衛可直接執行）\n",
    "\n  const STD_MARKS_LABEL = DEFAULT_CARD_POLICY.allowedMarks.join(' / ');\n  import { hardRefreshNow } from '$lib/hard-refresh';   // v6.160 清快取唯一實作（與錦標賽報到共用）\n  // v6.264 較舊 changelog 條目的補充說明「展開才取得」（純函式抽在 lib，守衛可直接執行）\n"
   ],
   [
    "\n    if (hardRefreshing) return;\n    hardRefreshing = true;\n    try { await askHardRefresh(); } finally { hardRefreshing = false; }   // ⭐v6.751 詢問視窗與動作改用全站共用的一支（每一頁都能更新）\n  }\n",
    "\n    if (hardRefreshing) return;\n    const ok = await uiConfirm('將清除本網站的快取並重新載入網頁，取得最新版本。\\n\\n✅ 您的牌組與帳號資料會保留\\n❌ 本網站暫存的版本 / 對戰程式 / 圖檔會清除並且更新\\n\\n確定要強制更新嗎？', { title: '強制更新', okText: '清除並重新載入' });\n    if (!ok || hardRefreshing) return;   // ⭐v6.717 頁內視窗不凍結頁面 ⇒ 確定時再檢查一次\n    hardRefreshing = true;\n    await hardRefreshNow();\n  }\n"
   ],
   [
    "\n       決定**只保留新版**並移除切換機制（少一套版面就少一份日後的維護與漂移）。\n       ⚠更新鈕放在 hero 標題的版本號旁邊—— 它是 iOS PWA 卡在舊版時\n         玩家唯一的自救管道，必須一進站在最上面就看得到，不能藏在頁尾。 -->\n",
    "\n       決定**只保留新版**並移除切換機制（少一套版面就少一份日後的維護與漂移）。\n       ⚠強制更新鈕改放 hero 右上（原切換鈕的位置）—— 它是 iOS PWA 卡在舊版時\n         玩家唯一的自救管道，必須一進站在最上面就看得到，不能藏在頁尾。 -->\n"
   ],
   [
    "\n    <div class=\"hm-hero-text\">\n      <div class=\"hm-title-row\">\n        <h1>PTCG 實體賽事演練</h1>\n        <!-- ⭐v6.751（玩家建議）版本號旁邊就是更新；其他頁：網頁版按頂端列的版本號、手機在帳號選單 -->\n        <button class=\"hard-refresh-btn hm-refresh-top\" onclick={hardRefresh} disabled={hardRefreshing}\n          title=\"清快取並重新載入網頁（iOS PWA 加入主畫面後若卡舊版，點此可強制更新）\">\n          <span class=\"version\">v{VERSION}</span>{hardRefreshing ? '⏳ 更新中…' : '🔄更新'}\n        </button>\n      </div>\n      <p class=\"subtitle\">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>\n",
    "\n    <div class=\"hm-hero-text\">\n      <h1>PTCG 實體賽事演練 <span class=\"version\">v{VERSION}</span></h1>\n      <p class=\"subtitle\">免費線上・寶可夢集換式卡牌對戰模擬器 ｜ Pokémon TCG Simulator</p>\n"
   ],
   [
    "\n    </div>\n  </div>\n",
    "\n    </div>\n    <button class=\"hard-refresh-btn hm-refresh-top\" onclick={hardRefresh} disabled={hardRefreshing}\n      title=\"清快取並重新載入網頁（iOS PWA 加入主畫面後若卡舊版，點此可強制更新）\">\n      {hardRefreshing ? '⏳ 更新中…' : '🔄 強制更新版本（清快取）'}\n    </button>\n  </div>\n"
   ],
   [
    "\n        <span class=\"hm-title\">卡牌資料庫</span>\n        <span class=\"hm-desc\">標準賽 {STD_MARKS_LABEL} 標</span>\n      </span>\n",
    "\n        <span class=\"hm-title\">卡牌資料庫</span>\n        <span class=\"hm-desc\">標準賽 {STD_MARKS_LABEL} 標，繁體中文</span>\n      </span>\n"
   ],
   [
    "\n        <span class=\"hm-title\">牌組編輯器</span>\n        <span class=\"hm-desc\">登入後跨裝置同步</span>\n      </span>\n",
    "\n        <span class=\"hm-title\">牌組編輯器</span>\n        <span class=\"hm-desc\">支援 Email 帳號跨裝置同步</span>\n      </span>\n"
   ],
   [
    "\n    </a>\n    <a class=\"hm-card hm-card-ranked\" href=\"{base}/ranked\">\n      <span class=\"hm-icon\" aria-hidden=\"true\">🎖️</span>\n      <span class=\"hm-body\">\n        <span class=\"hm-title\">積分賽</span>\n        <span class=\"hm-desc\">自動配對，累積積分</span>\n      </span>\n      <span class=\"hm-arrow\" aria-hidden=\"true\">→</span>\n    </a>\n    <a class=\"hm-card hm-card-tourn\" href=\"{base}/tournament\">\n",
    "\n    </a>\n    <a class=\"hm-card hm-card-tourn\" href=\"{base}/tournament\">\n"
   ],
   [
    "\n        <span class=\"hm-title\">錦標賽</span>\n        <span class=\"hm-desc\">瑞士制／淘汰制</span>\n      </span>\n",
    "\n        <span class=\"hm-title\">錦標賽</span>\n        <span class=\"hm-desc\">瑞士制／淘汰制・線上即時對戰</span>\n      </span>\n"
   ],
   [
    "\n\n  /* 更新鈕在版本號旁邊（放不下就換到下一行）：玩家一進站在最上面就按得到 */\n  .hm-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: .3rem .5rem; margin-bottom: .4rem; }\n  .hm-title-row h1 { margin-bottom: 0; }\n  .hm-refresh-top { flex-shrink: 0; white-space: nowrap; display: inline-flex; align-items: center; }\n  /* 版本號與更新是同一顆按鈕：裡面的版本號不再另畫底色，手機才放得進標題同一行 */\n  .hm-title-row .hm-refresh-top { padding: .25rem .5rem; font-size: .78rem; gap: .3rem; }\n  @media (max-width: 1023px) { .hm-title-row .hm-refresh-top { min-height: 40px; } }\n  .hm-title-row .hm-refresh-top .version { margin: 0; padding: 0; border: 0; background: none; font-size: .74rem; }\n\n",
    "\n\n  /* 強制更新鈕放在 hero 右上：玩家一進站在最上面就按得到（原本在頁尾太深） */\n  .hm-refresh-top { flex-shrink: 0; white-space: nowrap; }\n\n"
   ],
   [
    "\n  .hm-card-game  .hm-icon { background: #fdeeec; }\n  .hm-card-ranked .hm-icon { background: #f1ecfd; }\n  .hm-card-tourn .hm-icon { background: #fdf4e3; }\n",
    "\n  .hm-card-game  .hm-icon { background: #fdeeec; }\n  .hm-card-tourn .hm-icon { background: #fdf4e3; }\n"
   ],
   [
    "\n    .hm-hero-text h1 { font-size: 1.35rem; }\n    .hm-grid { grid-template-columns: 1fr; gap: .7rem; }\n",
    "\n    .hm-hero-text h1 { font-size: 1.35rem; }\n    .hm-refresh-top { align-self: flex-start; }\n    .hm-grid { grid-template-columns: 1fr; gap: .7rem; }\n"
   ],
   [
    "\n    .hm-hero-text { flex: 1; }\n    .hm-refresh-top { display: none; }   /* ⭐v6.751（站長）網頁版的更新鈕在最上方標題列的版本號旁邊（每一頁都有）⇒ 首頁不重複放；手機沒有標題列，照舊在這裡 */\n    .hm-hero-text h1 { font-size: 1.9rem; color: var(--ui-text); letter-spacing: 0.5px; }\n",
    "\n    .hm-hero-text { flex: 1; }\n    .hm-hero-text h1 { font-size: 1.9rem; color: var(--ui-text); letter-spacing: 0.5px; }\n"
   ],
   [
    "\n\n    /* ── 功能入口：上排三格（卡牌／牌組／公布欄）、下排三格主要動作（對戰／積分賽／錦標賽；⭐v6.751 加上積分賽，六格同寬） ── */\n    .hm-grid {\n      margin: 0;\n      grid-template-columns: repeat(3, minmax(0, 1fr));\n      grid-auto-rows: 1fr;\n",
    "\n\n    /* ── 功能入口：上排三格（卡牌／牌組／公布欄）、下排兩格主要動作（對戰／錦標賽） ── */\n    .hm-grid {\n      margin: 0;\n      grid-template-columns: repeat(6, minmax(0, 1fr));\n      grid-auto-rows: 1fr;\n"
   ],
   [
    "\n    }\n    /* 直式（圖示在上、箭頭在右上）：欄寬只有約 250px，橫排會把說明擠成三行 */\n    .hm-card {\n      position: relative;\n",
    "\n    }\n    .hm-card { grid-column: span 2; }\n    .hm-card-game, .hm-card-tourn { grid-column: span 3; }\n    /* 上排三格改直式（圖示在上、箭頭在右上）：欄寬只有約 250px，橫排會把說明擠成三行 */\n    .hm-card-cards, .hm-card-decks {\n      position: relative;\n"
   ],
   [
    "\n    }\n    .hm-arrow { position: absolute; top: 18px; right: 18px; margin: 0; }\n    .hm-card {\n",
    "\n    }\n    .hm-card-cards .hm-arrow, .hm-card-decks .hm-arrow { position: absolute; top: 18px; right: 18px; margin: 0; }\n    .hm-card {\n"
   ],
   [
    "\n    .hm-card-cards .hm-icon, .hm-card-decks .hm-icon { background: var(--ui-accent-soft); }\n    /* 對戰／積分賽／錦標賽＝主要動作：淡綠（淺色主題）／深綠（深色主題）的漸層卡＋綠框，比上排三格醒目。\n       ⭐v6.475（站長：「對戰演練和錦標賽在淺色主題還是深綠色的」）⇒ 顏色全部讀 --ui-cta-*，跟著主題變。 */\n    .hm-card-game, .hm-card-ranked, .hm-card-tourn {\n      background: var(--ui-cta-bg);\n",
    "\n    .hm-card-cards .hm-icon, .hm-card-decks .hm-icon { background: var(--ui-accent-soft); }\n    /* 對戰／錦標賽＝主要動作：淡綠（淺色主題）／深綠（深色主題）的漸層卡＋綠框，比上排三格醒目。\n       ⭐v6.475（站長：「對戰演練和錦標賽在淺色主題還是深綠色的」）⇒ 顏色全部讀 --ui-cta-*，跟著主題變。 */\n    .hm-card-game, .hm-card-tourn {\n      background: var(--ui-cta-bg);\n"
   ],
   [
    "\n    }\n    .hm-card-game .hm-title, .hm-card-ranked .hm-title, .hm-card-tourn .hm-title { color: var(--ui-cta-text); font-size: 1.15rem; }\n    .hm-card-game .hm-desc, .hm-card-ranked .hm-desc, .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }\n    .hm-card-game .hm-arrow, .hm-card-ranked .hm-arrow, .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }\n    .hm-card-game:hover .hm-arrow, .hm-card-ranked:hover .hm-arrow, .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }\n    .hm-card-game .hm-icon, .hm-card-ranked .hm-icon, .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }\n    .hm-card-game:hover, .hm-card-ranked:hover, .hm-card-tourn:hover { border-color: var(--ui-accent); }\n    .hm-card:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }\n",
    "\n    }\n    .hm-card-game .hm-title, .hm-card-tourn .hm-title { color: var(--ui-cta-text); font-size: 1.15rem; }\n    .hm-card-game .hm-desc, .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }\n    .hm-card-game .hm-arrow, .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }\n    .hm-card-game:hover .hm-arrow, .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }\n    .hm-card-game .hm-icon, .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }\n    .hm-card-game:hover, .hm-card-tourn:hover { border-color: var(--ui-accent); }\n    .hm-card:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }\n"
   ],
   [
    "\n  :global(html:not([data-ui-wide])) .hm-card-game,\n  :global(html:not([data-ui-wide])) .hm-card-ranked,\n  :global(html:not([data-ui-wide])) .hm-card-tourn { background: var(--ui-cta-bg); border-color: var(--ui-cta-border); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-title,\n  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-title,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-title { color: var(--ui-cta-text); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-desc,\n  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-desc,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }\n  :global(html:not([data-ui-wide])) .hm-card-game:hover .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-ranked:hover .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-icon,\n  :global(html:not([data-ui-wide])) .hm-card-ranked .hm-icon,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }\n  :global(html:not([data-ui-wide])) .hm-card-game:hover,\n  :global(html:not([data-ui-wide])) .hm-card-ranked:hover,\n  :global(html:not([data-ui-wide])) .hm-card-tourn:hover { border-color: var(--ui-accent); }\n",
    "\n  :global(html:not([data-ui-wide])) .hm-card-game,\n  :global(html:not([data-ui-wide])) .hm-card-tourn { background: var(--ui-cta-bg); border-color: var(--ui-cta-border); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-title,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-title { color: var(--ui-cta-text); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-desc,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-desc { color: var(--ui-cta-desc); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-arrow { color: var(--ui-cta-desc); }\n  :global(html:not([data-ui-wide])) .hm-card-game:hover .hm-arrow,\n  :global(html:not([data-ui-wide])) .hm-card-tourn:hover .hm-arrow { color: var(--ui-accent); }\n  :global(html:not([data-ui-wide])) .hm-card-game .hm-icon,\n  :global(html:not([data-ui-wide])) .hm-card-tourn .hm-icon { background: var(--ui-cta-icon-bg); }\n  :global(html:not([data-ui-wide])) .hm-card-game:hover,\n  :global(html:not([data-ui-wide])) .hm-card-tourn:hover { border-color: var(--ui-accent); }\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n  import { timeoutStep } from '$lib/game/timeout-step';\n",
  "pairs": [
   [
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, rankedSeatAway, RANKED_AWAY_TURNS, RANKED_AWAY_WAIT_MS, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n  import { timeoutStep } from '$lib/game/timeout-step';\n",
    "\n  import { casualMatchAvailable, casualMatchPollMs, casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchReportRoom, casualMatchLeave, casualMatchRoomName, type CasualMatchView, type MatchKind } from '$lib/casual-match/match-api';   // ⭐v6.645 自動配對\n  import { rankedAutoPushOk, rankedAutoSeat, rankedClockMinutes, rankedClockView, sealRankedAuto, stampRankedClock } from '$lib/ranked/ranked-clock';   // ⭐v6.745 積分賽個人計時\n  import { timeoutStep } from '$lib/game/timeout-step';\n"
   ],
   [
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf, RANKED_ROOM_RE, rankedUnfinishedRoom } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n      if (u) authInitializing = false;\n      if (u) void rkReturnToUnfinished(u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n",
    "\n      if (u) authInitializing = false;\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n"
   ],
   [
    "\n    // ⭐v6.745 積分賽個人計時：這一手結算到現在，寫進盤面跟著推送（沒有計時的對局原樣不動）\n    if (rkClockOn && newState !== prevState && getServerClockOffsetMs() !== null) newState = stampRankedClock(prevState, newState, rkClockMin, gameClockNow(), mySeatIdx as 0 | 1);\n    game = newState;\n",
    "\n    // ⭐v6.745 積分賽個人計時：這一手結算到現在，寫進盤面跟著推送（沒有計時的對局原樣不動）\n    if (rkClockOn && newState !== prevState && getServerClockOffsetMs() !== null) newState = stampRankedClock(prevState, newState, rkClockMin, gameClockNow());\n    game = newState;\n"
   ],
   [
    "\n  let cmError = $state('');\n  let cmUnfinished = $state('');            // ⭐v6.751 積分賽還沒結束的那一場的房號 ⇒ 給「回到那一場對戰」\n  let cmNotice = $state('');\n",
    "\n  let cmError = $state('');\n  let cmNotice = $state('');\n"
   ],
   [
    "\n    cmKind = kind;\n    cmError = ''; cmNotice = ''; cmUnfinished = '';\n    if (isAnonymous) { cmError = '自動配對限定登入的玩家使用，請先登入'; return; }\n",
    "\n    cmKind = kind;\n    cmError = ''; cmNotice = '';\n    if (isAnonymous) { cmError = '自動配對限定登入的玩家使用，請先登入'; return; }\n"
   ],
   [
    "\n      if (gen !== cmGen) return;\n      if (!r.ok) { cmError = r.message; cmView = null; cmUnfinished = cmKind === 'ranked' ? rankedUnfinishedRoom(r) : ''; return; }\n      cmApply(r.view, gen, seq);\n",
    "\n      if (gen !== cmGen) return;\n      if (!r.ok) { cmError = r.message; cmView = null; return; }\n      cmApply(r.view, gen, seq);\n"
   ],
   [
    "\n  // <<< v6645-casual-automatch\n  // >>> v6751-ranked-return\n  /**\n   * ⭐v6.751（玩家回報：要打下一場時出現「還有一場積分賽對局沒有結束」卻不知道怎麼辦）積分賽頁的「回到那一場對戰」：\n   *   /game?mode=online&rkback=房號 ⇒ 認回座位（同一個帳號，換瀏覽器也可以）再進房；進不去 ⇒ 回積分賽頁說明原因。只做一次。\n   */\n  let rkBackCode = (() => { const c = (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('rkback') ?? '' : '').toUpperCase(); return RANKED_ROOM_RE.test(c) ? c : ''; })();\n  function rkClearBackUrl() { try { const u = new URL(location.href); u.searchParams.delete('rkback'); history.replaceState(history.state, '', u); } catch { /* 網址沒清掉不影響 */ } }\n  async function rkReturnToUnfinished(anon: boolean) {\n    const code = rkBackCode;\n    if (!code || anon) return;\n    rkBackCode = '';\n    mode = 'online';\n    if (!myName.trim()) myName = '玩家';\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    await handleReturnToOldRoom({ roomId: code, roomName: code, status: 'playing', seatIdx: null, via: 'email', lastSeenAt: null });\n    if (casualVerModalKey) return;   // 版本提示開著 ⇒ 等玩家選：先不更新 ⇒ 接著進房；更新並重新載入 ⇒ 網址還留著房號，載入後再進一次\n    rkClearBackUrl();\n    if (roomCode === code) return;\n    rkRoomCode = '';\n    saveRankedNotice('回不到那一場對戰：' + (onlineError || '房間可能已經結束') + '。請再按一次「開始配對」。');\n    void goto(base + '/ranked', { replaceState: true });\n  }\n  // <<< v6751-ranked-return\n  onDestroy(() => { rkLeaving = false; clearTimeout(rkHandoffTimer); });   // ⭐v6.747 自己先去了別頁 ⇒ 不再導回積分賽頁\n",
    "\n  // <<< v6645-casual-automatch\n  onDestroy(() => { rkLeaving = false; clearTimeout(rkHandoffTimer); });   // ⭐v6.747 自己先去了別頁 ⇒ 不再導回積分賽頁\n"
   ],
   [
    "\n    showForfeitConfirm = false;\n    // ⭐v6.751 依「連續 3 回合沒操作」宣告（不是閒置 3 分鐘）⇒ 寫入當下對伺服器的盤面再確認一次：對手剛回來動過就不判\n    const _opp = (1 - mySeatIdx) as 0 | 1, _stillOk = !oppInactivityWarn && typeof rkOppAway !== 'undefined' && rkOppAway ? (cur: GameState) => rankedSeatAway(cur, _opp) : undefined;\n    oppInactivityWarn = false;\n",
    "\n    showForfeitConfirm = false;\n    oppInactivityWarn = false;\n"
   ],
   [
    "\n      //   (我方畫面 stale)→ 不判，強制重新同步盤面 + 提示「輪到你了」，避免畫面沒同步而誤判勝負。\n      const granted = await claimOpponentForfeit(roomCode, mySeatIdx as 0 | 1, _stillOk);\n      // ⭐⭐⭐v6.261 「對手誤拿棄權勝」在此之前**完全量不到頻率**（休閒側零指紋）。\n",
    "\n      //   (我方畫面 stale)→ 不判，強制重新同步盤面 + 提示「輪到你了」，避免畫面沒同步而誤判勝負。\n      const granted = await claimOpponentForfeit(roomCode, mySeatIdx as 0 | 1);\n      // ⭐⭐⭐v6.261 「對手誤拿棄權勝」在此之前**完全量不到頻率**（休閒側零指紋）。\n"
   ],
   [
    "\n        try { unsubRoom?.(); unsubRoom = subscribeRoom(roomCode, handleRoomUpdate, () => myPlayerIndex === null, casualWaitingSelfInput); } catch { /* ignore */ }\n        void uiAlert('對手剛剛已經行動了，這次不判棄權。畫面已重新同步。');\n      }\n",
    "\n        try { unsubRoom?.(); unsubRoom = subscribeRoom(roomCode, handleRoomUpdate, () => myPlayerIndex === null, casualWaitingSelfInput); } catch { /* ignore */ }\n        void uiAlert('對手其實已經行動了，現在輪到你！畫面已為你重新同步。');\n      }\n"
   ],
   [
    "\n  });\n  /** ⭐v6.751 計時中，對手連續 RANKED_AWAY_TURNS 個自己的回合都由電腦收尾 ⇒ 當作已經離開，可以宣告棄權獲勝。 */\n  const rkOppAway = $derived(rkClockOn && rankedSeatAway(game, (1 - (mySeatIdx as number)) as 0 | 1));\n  //   每次收尾都會重置休閒那套「3 分鐘無回應」倒數，那個提示永遠不會出現 ⇒ 另外判斷（休閒那套一個字都沒動）。timerNow 每秒跳一次帶動重算。\n  const rkAwayWarn = $derived(rkOppAway && timerNow > 0 && isWaitingOnOpponent(game, mySeatIdx) && Date.now() - _lastActionAt >= RANKED_AWAY_WAIT_MS);\n  $effect(() => { if (showForfeitConfirm && !oppInactivityWarn && !rkAwayWarn) showForfeitConfirm = false; });   // 確認視窗開著時對手動了 ⇒ 自動關掉\n  async function rkClockTick() {\n",
    "\n  });\n  async function rkClockTick() {\n"
   ],
   [
    "\n      if (!step) { const st = rkStalledSeats(g); rkClockStalled = { key: rkBoardKey(g), seats: [st[0] || seat === 0, st[1] || seat === 1] }; return; }   // 下一秒換另一個座位試\n      const next = sealRankedAuto(g, step, rkClockMin, gameClockNow(), seat);\n      if (!(await pushGameStateIf(room, next, (cur) => rankedAutoPushOk(cur, g, seat === me)))) {\n",
    "\n      if (!step) { const st = rkStalledSeats(g); rkClockStalled = { key: rkBoardKey(g), seats: [st[0] || seat === 0, st[1] || seat === 1] }; return; }   // 下一秒換另一個座位試\n      const next = sealRankedAuto(g, step, rkClockMin, gameClockNow());\n      if (!(await pushGameStateIf(room, next, (cur) => rankedAutoPushOk(cur, g, seat === me)))) {\n"
   ],
   [
    "\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n          {#if cmKind === 'ranked'}<p class=\"cm-text\">雙方都接受後，才會顯示對手的名稱。</p>{:else}<p class=\"cm-opp\">{cmView.opponentNick}</p>{/if}\n          <p class=\"cm-left\">剩下 {Math.ceil((cmView.msLeft ?? 0) / 1000)} 秒</p>\n",
    "\n          <h3 class=\"modal-drag-handle\">⚡ 找到對手！</h3>\n          <p class=\"cm-opp\">{cmView.opponentNick}</p>\n          <p class=\"cm-left\">剩下 {Math.ceil((cmView.msLeft ?? 0) / 1000)} 秒</p>\n"
   ],
   [
    "\n                {:else if cmView?.state === 'found'}\n                  <span class=\"cm-text\">{cmKind === 'ranked' ? '🏆 積分賽　' : ''}找到對手{#if cmKind !== 'ranked'}：<b>{cmView.opponentNick}</b>{/if}{#if cmKind === 'ranked' && cmView.opponentTier !== undefined}（{cmView.opponentTier === null ? '定級中' : rkTierName(cmView.opponentTier)}）{/if}{cmView.accepted ? '，等待對手接受…' : ''}</span>\n                {:else}\n",
    "\n                {:else if cmView?.state === 'found'}\n                  <span class=\"cm-text\">{cmKind === 'ranked' ? '🏆 積分賽　' : ''}找到對手：<b>{cmView.opponentNick}</b>{#if cmKind === 'ranked' && cmView.opponentRating != null}（{cmView.opponentRating}）{/if}{#if cmKind === 'ranked' && cmView.opponentTier !== undefined}（{cmView.opponentTier === null ? '定級中' : rkTierName(cmView.opponentTier)}）{/if}{cmView.accepted ? '，等待對手接受…' : ''}</span>\n                {:else}\n"
   ],
   [
    "\n            {#if cmError}<p class=\"warn\">{cmError}</p>{/if}\n            {#if cmUnfinished}<button class=\"btn-primary\" onclick={() => { rkBackCode = cmUnfinished; cmUnfinished = ''; void rkReturnToUnfinished(false); }}>⚔️ 回到那一場對戰</button>{/if}\n            {#if cmNotice && !cmError}<p class=\"cm-notice\">{cmNotice}</p>{/if}\n",
    "\n            {#if cmError}<p class=\"warn\">{cmError}</p>{/if}\n            {#if cmNotice && !cmError}<p class=\"cm-notice\">{cmNotice}</p>{/if}\n"
   ],
   [
    "\n       ⚠ 這個堆疊在版面分支之外 ⇒ 手機直式與桌機共用同一份（v6.107／v6.596 的教訓：不可搬回任何一個版面分支）。 -->\n  {#if (oppInactivityWarn || rkAwayWarn) && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n    <div class=\"opp-inactive-banner\" role=\"alert\">\n",
    "\n       ⚠ 這個堆疊在版面分支之外 ⇒ 手機直式與桌機共用同一份（v6.107／v6.596 的教訓：不可搬回任何一個版面分支）。 -->\n  {#if oppInactivityWarn && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n    <div class=\"opp-inactive-banner\" role=\"alert\">\n"
   ],
   [
    "\n      <h3 class=\"forfeit-title modal-drag-handle\">確定宣告對手棄權？</h3>\n      <p class=\"forfeit-desc\">{#if rkOppAway}對手連續 {RANKED_AWAY_TURNS} 個回合都沒有操作，由系統代為結束。{:else}對手已超過 {fmtMMSS(Math.min(300, Math.max(60, roomData?.idleTimeoutSec ?? 180)))} 無回應。{/if}確認後系統會立刻判定你獲勝，無法撤回。</p>\n      <div class=\"forfeit-actions\">\n",
    "\n      <h3 class=\"forfeit-title modal-drag-handle\">確定宣告對手棄權？</h3>\n      <p class=\"forfeit-desc\">對手已超過 {fmtMMSS(Math.min(300, Math.max(60, roomData?.idleTimeoutSec ?? 180)))} 無回應。確認後系統會立刻判定你獲勝，無法撤回。</p>\n      <div class=\"forfeit-actions\">\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n        <div class=\"log-body\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n        <div class=\"log-body\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.737\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.706\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.706\">修正平板等觸控裝置點按桌墊版場上卡牌時，詳細資料開啟前短暫閃出放大圖的問題。滑鼠和觸控板仍可懸停預覽。</div>\n<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.751</span> <b>積分賽配對改進，先後攻「隨機」改為真正隨機</b><br>積分賽在雙方接受前不顯示對手名稱；上一場還沒結束時可以直接回到對戰。</summary>\n        <div class=\"log-body\"><ul><li>積分賽找到對手時，雙方都接受後才會顯示對手的名稱。</li><li>開始配對時若上一場積分賽還沒結束，會出現「回到那一場對戰」按鈕，可以繼續打完或投降結束。</li><li>贏得擲硬幣時選「隨機」，改為重新隨機決定先攻或後攻（以前固定為先攻）。一般對戰、積分賽、錦標賽都相同。</li><li>積分賽開啟計時時，對手連續 3 個回合都沒有操作、由系統代為結束，會出現宣告對手棄權獲勝的按鈕。</li><li>配對成功但沒有開打就離開房間時，很快就可以重新配對，不必再等很久。</li><li>首頁加上積分賽入口；更新版本每一頁都能按：網頁版在最上方標題列的版本號旁邊，手機在右下角的帳號選單。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.737\">\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.705\">\n        <summary><span class=\"ver-badge\">v6.705</span> <b>線上對戰空過回合新增確認</b><br>回合尚未行動時，手動結束前會先確認。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.751\n",
  "pairs": [
   [
    "6.751\n",
    "6.750\n"
   ]
  ]
 }
};

export function revertV6751IfPresent(path, source) {
  const edit = V6751_EDITS[path];
  let text = revertV6752IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6751 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
