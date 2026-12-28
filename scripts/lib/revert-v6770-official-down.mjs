// v6.770 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.769）。
//   歷史守衛的還原鏈由新到舊：revert-v6769 先呼叫本檔，把 v6.770 的改動退回 v6.769。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6771IfPresent } from './revert-v6771-rules-overhaul.mjs';

export const V6770_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.08</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
  "pairs": [
   [
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.08</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
    "\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.07</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
   ],
   [
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.08</span></h1>\n    <div class=\"header-actions\">\n",
    "\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.07</span></h1>\n    <div class=\"header-actions\">\n"
   ],
   [
    "\n        html += '<div style=\"margin:6px 0;\">第 ' + t.round + ' 輪：<b>' + escapeHtml(t.p1name || '') + '</b> vs <b>' + escapeHtml(t.p2name || '') + '</b> &nbsp;'\n          + '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(' + jsArgAttr(t.matchId) + ',0,this)\">判 ' + escapeHtml(t.p1name || 'P1') + ' 勝</button> '\n          + '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(' + jsArgAttr(t.matchId) + ',1,this)\">判 ' + escapeHtml(t.p2name || 'P2') + ' 勝</button></div>';\n      });\n",
    "\n        html += '<div style=\"margin:6px 0;\">第 ' + t.round + ' 輪：<b>' + escapeHtml(t.p1name || '') + '</b> vs <b>' + escapeHtml(t.p2name || '') + '</b> &nbsp;'\n          + '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(\\'' + t.matchId + '\\',0,this)\">判 ' + escapeHtml(t.p1name || 'P1') + ' 勝</button> '\n          + '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(\\'' + t.matchId + '\\',1,this)\">判 ' + escapeHtml(t.p2name || 'P2') + ' 勝</button></div>';\n      });\n"
   ],
   [
    "\n        html += '<div style=\"margin:8px 0;color:#1a2332;\">第 ' + t.round + ' 輪（' + (t.status === 'playing' ? '對戰中' : t.status === 'ready' || t.status === 'pending' ? '等待進場' : t.status) + '）：<b>' + escapeHtml(t.p1name || '（空）') + '</b> vs <b>' + escapeHtml(t.p2name || '（空）') + '</b> &nbsp;'\n          + (t.hasP1 ? '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(' + jsArgAttr(t.matchId) + ',0,this)\">判 ' + escapeHtml(t.p1name || 'P1') + ' 勝</button> ' : '')\n          + (t.hasP2 ? '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(' + jsArgAttr(t.matchId) + ',1,this)\">判 ' + escapeHtml(t.p2name || 'P2') + ' 勝</button> ' : '')\n          + ((t.hasP1 && t.hasP2) ? '<button style=\"' + btnW + '\" onclick=\"tevRestartMatch(' + jsArgAttr(t.matchId) + ',this)\">🔄 重賽（從擲幣開始）</button>' : '')\n          + '</div>';\n",
    "\n        html += '<div style=\"margin:8px 0;color:#1a2332;\">第 ' + t.round + ' 輪（' + (t.status === 'playing' ? '對戰中' : t.status === 'ready' || t.status === 'pending' ? '等待進場' : t.status) + '）：<b>' + escapeHtml(t.p1name || '（空）') + '</b> vs <b>' + escapeHtml(t.p2name || '（空）') + '</b> &nbsp;'\n          + (t.hasP1 ? '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(\\'' + t.matchId + '\\',0,this)\">判 ' + escapeHtml(t.p1name || 'P1') + ' 勝</button> ' : '')\n          + (t.hasP2 ? '<button style=\"' + btnS + '\" onclick=\"tevResolveTie(\\'' + t.matchId + '\\',1,this)\">判 ' + escapeHtml(t.p2name || 'P2') + ' 勝</button> ' : '')\n          + ((t.hasP1 && t.hasP2) ? '<button style=\"' + btnW + '\" onclick=\"tevRestartMatch(\\'' + t.matchId + '\\',this)\">🔄 重賽（從擲幣開始）</button>' : '')\n          + '</div>';\n"
   ],
   [
    "\n        + '牌組 <input id=\"cf-deck-' + i + '\" value=\"' + escapeHtml(c.deckName || '') + '\" style=\"' + ipS + 'width:150px;\"> '\n        + '<button style=\"' + btnS + '\" onclick=\"tevChampUpdate(' + jsArgAttr(c.id) + ',' + i + ',this)\">儲存</button> '\n        + '<button style=\"' + btnD + '\" onclick=\"tevChampDelete(' + jsArgAttr(c.id) + ',this)\">刪除</button>'\n        + '</div>';\n",
    "\n        + '牌組 <input id=\"cf-deck-' + i + '\" value=\"' + escapeHtml(c.deckName || '') + '\" style=\"' + ipS + 'width:150px;\"> '\n        + '<button style=\"' + btnS + '\" onclick=\"tevChampUpdate(\\'' + c.id + '\\',' + i + ',this)\">儲存</button> '\n        + '<button style=\"' + btnD + '\" onclick=\"tevChampDelete(\\'' + c.id + '\\',this)\">刪除</button>'\n        + '</div>';\n"
   ],
   [
    "\n  const p2MainBadge = _seatDeckBadge(p2);\n  // v6.770 房號、回合數、訊息數來自房間文件（玩家端寫得到）⇒ 一律跳脫；放進 onclick 用 jsArgAttr\n  const turn = (gs?.turn != null) ? escapeHtml(String(gs.turn)) : '<span class=\"small\">-</span>';\n  const ridText = escapeHtml(r._id), ridArg = jsArgAttr(r._id);\n  // v0.90: Firebase rooms 也可刪\n",
    "\n  const p2MainBadge = _seatDeckBadge(p2);\n  const turn = (gs?.turn != null) ? gs.turn : '<span class=\"small\">-</span>';\n  // v0.90: Firebase rooms 也可刪\n"
   ],
   [
    "\n  // 訊息按鈕 + 計數 badge\n  const msgCount = r.messageCount === undefined ? undefined : Number(r.messageCount) || 0;\n  let msgBtn;\n  if (msgCount === undefined) {\n    msgBtn = `<button class=\"btn-msg\" onclick=\"showMessagesModal(${ridArg}, '${source}')\">訊息</button>`;\n  } else if (msgCount === 0) {\n    msgBtn = `<button class=\"btn-msg empty\" onclick=\"showMessagesModal(${ridArg}, '${source}')\">訊息 0</button>`;\n  } else {\n    msgBtn = `<button class=\"btn-msg has-msg\" onclick=\"showMessagesModal(${ridArg}, '${source}')\">訊息 ${msgCount}</button>`;\n  }\n",
    "\n  // 訊息按鈕 + 計數 badge\n  const msgCount = r.messageCount;\n  let msgBtn;\n  if (msgCount === undefined) {\n    msgBtn = `<button class=\"btn-msg\" onclick=\"showMessagesModal('${r._id}', '${source}')\">訊息</button>`;\n  } else if (msgCount === 0) {\n    msgBtn = `<button class=\"btn-msg empty\" onclick=\"showMessagesModal('${r._id}', '${source}')\">訊息 0</button>`;\n  } else {\n    msgBtn = `<button class=\"btn-msg has-msg\" onclick=\"showMessagesModal('${r._id}', '${source}')\">訊息 ${msgCount}</button>`;\n  }\n"
   ],
   [
    "\n    <tr>\n      <td title=\"${escapeHtml(roomNameFull)}\"><b class=\"mono\">${ridText}</b><div class=\"small\"><span class=\"trunc-inner\">${escapeHtml(roomNameFull)}</span></div></td>\n      <td class=\"${p1Class}\" title=\"${escapeHtml(p1FullName)}\"><div class=\"trunc-inner\">${p1Name}</div>${p1MainBadge}</td>\n",
    "\n    <tr>\n      <td title=\"${escapeHtml(roomNameFull)}\"><b class=\"mono\">${r._id}</b><div class=\"small\"><span class=\"trunc-inner\">${escapeHtml(roomNameFull)}</span></div></td>\n      <td class=\"${p1Class}\" title=\"${escapeHtml(p1FullName)}\"><div class=\"trunc-inner\">${p1Name}</div>${p1MainBadge}</td>\n"
   ],
   [
    "\n      <td title=\"${updatedStr}\">${ageMin === null ? '-' : ageMin < 1 ? '剛剛' : ageMin < 60 ? ageMin + ' 分鐘前' : ageMin < 1440 ? Math.floor(ageMin / 60) + ' 小時前' : updatedStr}</td>\n      <td class=\"row-acts\">${r.status === 'playing' ? `<button class=\"btn-deck\" onclick=\"openSpyWindow(${ridArg}, '${source}')\" title=\"隱身觀戰（玩家看不到）\">觀戰</button>` : ''}\n        <button class=\"btn-deck\" onclick=\"showDeckModal(${ridArg}, '${source}')\">牌組</button> ${msgBtn}\n        <details class=\"admin-more\"><summary>更多</summary><button class=\"btn-deck\" onclick=\"showRoomDiag(${ridArg}, '${source}')\">卡死診斷</button>${showDelete ? ` <button class=\"tiny danger\" onclick=\"deleteRoomBySource(${ridArg}, '${source}')\" title=\"${source === 'firebase' ? '刪除測試站房間（含聊天訊息）' : '刪除正式站房間'}\">刪除房間</button>` : ''}</details></td>\n    </tr>\n",
    "\n      <td title=\"${updatedStr}\">${ageMin === null ? '-' : ageMin < 1 ? '剛剛' : ageMin < 60 ? ageMin + ' 分鐘前' : ageMin < 1440 ? Math.floor(ageMin / 60) + ' 小時前' : updatedStr}</td>\n      <td class=\"row-acts\">${r.status === 'playing' ? `<button class=\"btn-deck\" onclick=\"openSpyWindow('${r._id}', '${source}')\" title=\"隱身觀戰（玩家看不到）\">觀戰</button>` : ''}\n        <button class=\"btn-deck\" onclick=\"showDeckModal('${r._id}', '${source}')\">牌組</button> ${msgBtn}\n        <details class=\"admin-more\"><summary>更多</summary><button class=\"btn-deck\" onclick=\"showRoomDiag('${r._id}', '${source}')\">卡死診斷</button>${showDelete ? ` <button class=\"tiny danger\" onclick=\"deleteRoomBySource('${r._id}', '${source}')\" title=\"${source === 'firebase' ? '刪除測試站房間（含聊天訊息）' : '刪除正式站房間'}\">刪除房間</button>` : ''}</details></td>\n    </tr>\n"
   ],
   [
    "\nfunction escapeHtml(s) {\n  return String(s || '').replace(/[<>&\"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','\"':'&quot;',\"'\":'&#39;'}[c]));\n}\n",
    "\nfunction escapeHtml(s) {\n  return String(s || '').replace(/[<>&\"]/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','\"':'&quot;'}[c]));\n}\n"
   ],
   [
    "\n    html = '<div class=\"small\" style=\"line-height:1.8\">'\n      + '<b>狀態</b>：' + escapeHtml(room.status + ' | phase=' + g.phase + ' | turnPhase=' + g.turnPhase + ' | turn=' + g.turn + ' | activePlayerIndex=' + g.activePlayerIndex) + '<br>'\n      + '<b>P1</b> ' + escapeHtml(seats[0] && seats[0].name || '?') + '：' + escapeHtml(nm(a0 && a0.cardId)) + (a0 ? escapeHtml(' (扣' + (a0.damage || 0) + (a0.status ? (' ' + a0.status) : '') + (a0.cantRetreatNextTurn ? ' 禁退' : '') + ')') : '') + '<br>'\n      + '<b>P2</b> ' + escapeHtml(seats[1] && seats[1].name || '?') + '：' + escapeHtml(nm(a1 && a1.cardId)) + (a1 ? escapeHtml(' (扣' + (a1.damage || 0) + (a1.status ? (' ' + a1.status) : '') + (a1.cantRetreatNextTurn ? ' 禁退' : '') + ')') : '') + '<br>'\n      + 'pendingSelection=' + (g.pendingSelection ? escapeHtml((g.pendingSelection.effectKey || g.pendingSelection.type) + ' actor=' + g.pendingSelection.actorIdx) : '-') + ' | pendingPrizes=' + escapeHtml(JSON.stringify(g.pendingPrizes || [])) + '<br>'\n      + escapeHtml('setupDone=' + JSON.stringify(g.setupDone || []) + ' mulliReveal=' + JSON.stringify(g.mulliganRevealConfirmed || []) + ' pendingMulli=' + JSON.stringify(g.pendingMulliganDraw || []) + ' postBench=' + JSON.stringify(g.mulliganPostBenchOpen || [])) + '<br>'\n      + '最後更新：' + (ageMin !== null ? (ageMin + ' 分鐘前') : '?')\n",
    "\n    html = '<div class=\"small\" style=\"line-height:1.8\">'\n      + '<b>狀態</b>：' + room.status + ' | phase=' + g.phase + ' | turnPhase=' + g.turnPhase + ' | turn=' + g.turn + ' | activePlayerIndex=' + g.activePlayerIndex + '<br>'\n      + '<b>P1</b> ' + escapeHtml(seats[0] && seats[0].name || '?') + '：' + escapeHtml(nm(a0 && a0.cardId)) + (a0 ? (' (扣' + (a0.damage || 0) + (a0.status ? (' ' + a0.status) : '') + (a0.cantRetreatNextTurn ? ' 禁退' : '') + ')') : '') + '<br>'\n      + '<b>P2</b> ' + escapeHtml(seats[1] && seats[1].name || '?') + '：' + escapeHtml(nm(a1 && a1.cardId)) + (a1 ? (' (扣' + (a1.damage || 0) + (a1.status ? (' ' + a1.status) : '') + (a1.cantRetreatNextTurn ? ' 禁退' : '') + ')') : '') + '<br>'\n      + 'pendingSelection=' + (g.pendingSelection ? escapeHtml((g.pendingSelection.effectKey || g.pendingSelection.type) + ' actor=' + g.pendingSelection.actorIdx) : '-') + ' | pendingPrizes=' + JSON.stringify(g.pendingPrizes || []) + '<br>'\n      + 'setupDone=' + JSON.stringify(g.setupDone || []) + ' mulliReveal=' + JSON.stringify(g.mulliganRevealConfirmed || []) + ' pendingMulli=' + JSON.stringify(g.pendingMulliganDraw || []) + ' postBench=' + JSON.stringify(g.mulliganPostBenchOpen || []) + '<br>'\n      + '最後更新：' + (ageMin !== null ? (ageMin + ' 分鐘前') : '?')\n"
   ],
   [
    "\n    <div class=\"modal-bg\" onclick=\"if(event.target===this)closeModal()\">\n      <div class=\"modal\"><h3>🃏 房間 ${escapeHtml(code)} 的牌組</h3><div class=\"empty\">Loading…</div></div>\n    </div>\n",
    "\n    <div class=\"modal-bg\" onclick=\"if(event.target===this)closeModal()\">\n      <div class=\"modal\"><h3>🃏 房間 ${code} 的牌組</h3><div class=\"empty\">Loading…</div></div>\n    </div>\n"
   ],
   [
    "\n  const [room] = await Promise.all([\n    api('/api/admin/' + source + '/rooms/' + encodeURIComponent(code)).then(d => d?.room),\n    ensureCardIndex(),\n",
    "\n  const [room] = await Promise.all([\n    api('/api/admin/' + source + '/rooms/' + code).then(d => d?.room),\n    ensureCardIndex(),\n"
   ],
   [
    "\n    if (!entries.length) return '<div class=\"empty\">尚未選牌組</div>';\n    const total = entries.reduce((sum, e) => sum + (Number(e.count) || 0), 0);\n    return `\n",
    "\n    if (!entries.length) return '<div class=\"empty\">尚未選牌組</div>';\n    const total = entries.reduce((sum, e) => sum + (e.count || 0), 0);\n    return `\n"
   ],
   [
    "\n      <div class=\"modal\">\n        <h3>房間 ${escapeHtml(code)} 的牌組</h3>\n        <div class=\"deck-grid\">\n",
    "\n      <div class=\"modal\">\n        <h3>房間 ${code} 的牌組</h3>\n        <div class=\"deck-grid\">\n"
   ],
   [
    "\n  const entries = sortDeckEntries(validatedCopy.error ? [] : deck.entries);\n  const totalCards = entries.reduce((s, e) => s + (Number(e.count) || 0), 0);\n  const copyData = validatedCopy.error ? validatedCopy : playerDeckImportText(deck.name, entries);\n",
    "\n  const entries = sortDeckEntries(validatedCopy.error ? [] : deck.entries);\n  const totalCards = entries.reduce((s, e) => s + (e.count || 0), 0);\n  const copyData = validatedCopy.error ? validatedCopy : playerDeckImportText(deck.name, entries);\n"
   ],
   [
    "\n  else if (!rs || typeof rs !== 'object') connTxt = '<span style=\"color:#aab;\">不支援</span>';\n  else if (typeof rs.n !== 'number' || rs.n === 0) connTxt = '<span style=\"color:#c50;\">無權限(' + (Number(rs.bad) || 0) + ')</span>';\n  else {\n",
    "\n  else if (!rs || typeof rs !== 'object') connTxt = '<span style=\"color:#aab;\">不支援</span>';\n  else if (typeof rs.n !== 'number' || rs.n === 0) connTxt = '<span style=\"color:#c50;\">無權限(' + (rs.bad || 0) + ')</span>';\n  else {\n"
   ],
   [
    "\n  else if (!sg.swN) swTxt = '<span style=\"color:#aab;\">未經 SW</span>';\n  else swTxt = monMs(monStat(sg.sw, 'p95')) + '<span style=\"color:#89a;\"> (' + (Number(sg.swN) || 0) + ')</span>';\n  // ⭐⭐⭐v6.213【③】伺服器自報的 per-request 處理時間（回應標頭 X-Srv-Ms）。\n",
    "\n  else if (!sg.swN) swTxt = '<span style=\"color:#aab;\">未經 SW</span>';\n  else swTxt = monMs(monStat(sg.sw, 'p95')) + '<span style=\"color:#89a;\"> (' + sg.swN + ')</span>';\n  // ⭐⭐⭐v6.213【③】伺服器自報的 per-request 處理時間（回應標頭 X-Srv-Ms）。\n"
   ],
   [
    "\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">盤面、手牌、牌組、卡牌資料庫的小卡圖要從哪裡載入。'\n    + '「縮圖站」＝ suenz001.github.io 的 450px WebP（每張約 53KB）；「官方原圖」＝ asia.pokemon-card.com 的 PNG（每張約 427KB）。放大檢視一律是官方原圖，不受影響。選官方原圖時，官網抓不到的圖會自動改用縮圖站。'\n    + '<br>⚠ 玩家端有 10 分鐘快取：切換後最慢 10 分鐘＋重新整理頁面才生效。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n",
    "\n    + '<p class=\"small muted\" style=\"margin:2px 0 8px;\">盤面、手牌、牌組、卡牌資料庫的小卡圖要從哪裡載入。'\n    + '「縮圖站」＝ suenz001.github.io 的 450px WebP（每張約 53KB）；「官方原圖」＝ asia.pokemon-card.com 的 PNG（每張約 427KB）。放大檢視一律是官方原圖，不受影響。'\n    + '<br>⚠ 玩家端有 10 分鐘快取：切換後最慢 10 分鐘＋重新整理頁面才生效。設定存在卡牌政策同一份文件（不會多一次讀取）。</p>'\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.770';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.769';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ],
   [
    "\n      + '<td style=\"padding:4px 6px;\">' + escapeHtml(_dmFmtTs(c.last)) + '</td>'\n      + '<td style=\"padding:4px 6px;\"><button style=\"padding:3px 10px;border:1px solid #c5cae9;background:#e8eaf6;color:#283593;border-radius:6px;cursor:pointer;\" onclick=\"monLoadDmThread(' + jsArgAttr(c.fid) + ', 0)\">展開</button></td></tr>';\n  }\n",
    "\n      + '<td style=\"padding:4px 6px;\">' + escapeHtml(_dmFmtTs(c.last)) + '</td>'\n      + '<td style=\"padding:4px 6px;\"><button style=\"padding:3px 10px;border:1px solid #c5cae9;background:#e8eaf6;color:#283593;border-radius:6px;cursor:pointer;\" onclick=\"monLoadDmThread(\\'' + escapeHtml(String(c.fid || '')) + '\\', 0)\">展開</button></td></tr>';\n  }\n"
   ],
   [
    "\n    + '　<span class=\"small muted\">fid ' + escapeHtml(String(fid)) + '</span></div>';\n  if (r.hasMore && msgs.length) h += '<button style=\"padding:3px 10px;border:1px solid #d6dbe3;background:#fff;border-radius:6px;cursor:pointer;margin-bottom:6px;\" onclick=\"monLoadDmThread(' + jsArgAttr(fid) + ', ' + Number(msgs[0].ts) + ')\">載入更早的訊息…</button>';\n  if (!msgs.length) h += '<div style=\"color:#5a6878;\">（沒有訊息）</div>';\n",
    "\n    + '　<span class=\"small muted\">fid ' + escapeHtml(String(fid)) + '</span></div>';\n  if (r.hasMore && msgs.length) h += '<button style=\"padding:3px 10px;border:1px solid #d6dbe3;background:#fff;border-radius:6px;cursor:pointer;margin-bottom:6px;\" onclick=\"monLoadDmThread(\\'' + escapeHtml(String(fid)) + '\\', ' + Number(msgs[0].ts) + ')\">載入更早的訊息…</button>';\n  if (!msgs.length) h += '<div style=\"color:#5a6878;\">（沒有訊息）</div>';\n"
   ],
   [
    "\n    <div class=\"modal-bg\" onclick=\"if(event.target===this)closeModal()\">\n      <div class=\"modal\"><h3>💬 房間 ${escapeHtml(code)} 的聊天紀錄</h3><div class=\"empty\">Loading…</div></div>\n    </div>\n",
    "\n    <div class=\"modal-bg\" onclick=\"if(event.target===this)closeModal()\">\n      <div class=\"modal\"><h3>💬 房間 ${code} 的聊天紀錄</h3><div class=\"empty\">Loading…</div></div>\n    </div>\n"
   ],
   [
    "\n  const [msgsData, roomData] = await Promise.all([\n    api('/api/admin/' + source + '/messages/' + encodeURIComponent(code)),\n    api('/api/admin/' + source + '/rooms/' + encodeURIComponent(code)),\n  ]);\n",
    "\n  const [msgsData, roomData] = await Promise.all([\n    api('/api/admin/' + source + '/messages/' + code),\n    api('/api/admin/' + source + '/rooms/' + code),\n  ]);\n"
   ],
   [
    "\n      <div class=\"modal\" style=\"min-width:520px;max-width:700px;\">\n        <h3>💬 房間 ${escapeHtml(code)} 的聊天紀錄（${messages.length}）</h3>\n        ${body}\n",
    "\n      <div class=\"modal\" style=\"min-width:520px;max-width:700px;\">\n        <h3>💬 房間 ${code} 的聊天紀錄（${messages.length}）</h3>\n        ${body}\n"
   ],
   [
    "\n      <div class=\"deck-card\">\n        <div><b>${escapeHtml(d.name || '(無名稱)')}</b> <span class=\"small\">(${Number(d.entryCount) || 0} 張)</span></div>\n        <div class=\"small\">更新：${d.updatedAt ? new Date(d.updatedAt).toLocaleString('zh-TW') : '-'}</div>\n",
    "\n      <div class=\"deck-card\">\n        <div><b>${escapeHtml(d.name || '(無名稱)')}</b> <span class=\"small\">(${d.entryCount} 張)</span></div>\n        <div class=\"small\">更新：${d.updatedAt ? new Date(d.updatedAt).toLocaleString('zh-TW') : '-'}</div>\n"
   ],
   [
    "\n  const replied = f.repliedAt ? new Date(f.repliedAt).toLocaleString('zh-TW') : null;\n  // v6.770 編號、uid、裝置碼由玩家端寫入 ⇒ 一律跳脫；放進 onclick 用 jsArgAttr\n  const uidShort = escapeHtml(String(f.uid || f.deviceId || 'unknown').slice(0, 16));\n  const deviceShort = escapeHtml(String(f.deviceId || '').slice(0, 8));\n  const fid = escapeHtml(f.id), fidArg = jsArgAttr(f.id);\n  const hasReply = !!f.reply;\n",
    "\n  const replied = f.repliedAt ? new Date(f.repliedAt).toLocaleString('zh-TW') : null;\n  const uidShort = (f.uid || f.deviceId || 'unknown').slice(0, 16);\n  const deviceShort = (f.deviceId || '').slice(0, 8);\n  const hasReply = !!f.reply;\n"
   ],
   [
    "\n  return `\n    <div class=\"feedback-item\" data-fbid=\"${fid}\">\n      <div class=\"feedback-meta\">\n",
    "\n  return `\n    <div class=\"feedback-item\" data-fbid=\"${f.id}\">\n      <div class=\"feedback-meta\">\n"
   ],
   [
    "\n\n      <textarea class=\"reply-input\" id=\"reply-${fid}\" placeholder=\"${hasReply ? '編輯回覆內容…' : '輸入回覆內容…'}\" rows=\"3\">${hasReply ? escapeHtml(f.reply) : ''}</textarea>\n\n      <div class=\"feedback-actions\">\n        ${hasReply ? `<button class=\"btn-edit-reply\" onclick=\"loadReplyDraft(${fidArg}, ${jsArgAttr(f.reply)})\">📝 編輯既有回覆</button>` : ''}\n        <button class=\"btn-submit-reply\" id=\"btn-reply-${fid}\" onclick=\"submitReply(${fidArg})\">${hasReply ? '更新回覆' : '送出回覆'}</button>\n        <button class=\"btn-delete-fb\" onclick=\"deleteFeedback(${fidArg})\">🗑️ 刪除</button>\n      </div>\n",
    "\n\n      <textarea class=\"reply-input\" id=\"reply-${f.id}\" placeholder=\"${hasReply ? '編輯回覆內容…' : '輸入回覆內容…'}\" rows=\"3\">${hasReply ? escapeHtml(f.reply) : ''}</textarea>\n\n      <div class=\"feedback-actions\">\n        ${hasReply ? `<button class=\"btn-edit-reply\" onclick=\"loadReplyDraft('${f.id}', ${JSON.stringify(f.reply || '').replace(/\"/g, '&quot;')})\">📝 編輯既有回覆</button>` : ''}\n        <button class=\"btn-submit-reply\" id=\"btn-reply-${f.id}\" onclick=\"submitReply('${f.id}')\">${hasReply ? '更新回覆' : '送出回覆'}</button>\n        <button class=\"btn-delete-fb\" onclick=\"deleteFeedback('${f.id}')\">🗑️ 刪除</button>\n      </div>\n"
   ],
   [
    "\n  const p2Email = r.p2?.email ? playerLink(r.p2.email) : '<span style=\"color:#bbb;\">匿名</span>';\n  const mid = jsArgAttr(r._id);\n  const isOnline = !!r.roomCode;\n",
    "\n  const p2Email = r.p2?.email ? playerLink(r.p2.email) : '<span style=\"color:#bbb;\">匿名</span>';\n  const mid = escapeHtml(r._id || '');\n  const isOnline = !!r.roomCode;\n"
   ],
   [
    "\n    <td class=\"${p1Cls}\">\n      <span class=\"player-name\" onclick=\"showMatchDeck(${mid})\">${escapeHtml(r.p1?.name || '玩家 1')}</span> ${mrSeatTag(r, 0)}\n      <span class=\"player-email\">${p1Email}</span>${p1MainBadge}\n",
    "\n    <td class=\"${p1Cls}\">\n      <span class=\"player-name\" onclick=\"showMatchDeck('${mid}')\">${escapeHtml(r.p1?.name || '玩家 1')}</span> ${mrSeatTag(r, 0)}\n      <span class=\"player-email\">${p1Email}</span>${p1MainBadge}\n"
   ],
   [
    "\n    <td class=\"${p2Cls}\">\n      <span class=\"player-name\" onclick=\"showMatchDeck(${mid})\">${escapeHtml(r.p2?.name || '玩家 2')}</span> ${mrSeatTag(r, 1)}\n      <span class=\"player-email\">${p2Email}</span>${p2MainBadge}\n",
    "\n    <td class=\"${p2Cls}\">\n      <span class=\"player-name\" onclick=\"showMatchDeck('${mid}')\">${escapeHtml(r.p2?.name || '玩家 2')}</span> ${mrSeatTag(r, 1)}\n      <span class=\"player-email\">${p2Email}</span>${p2MainBadge}\n"
   ],
   [
    "\n    <td>${escapeHtml(r.winReason || '-')}</td>\n    <td>${escapeHtml(String(r.finalTurn ?? '-'))}</td>\n    <td>${fmtMatchDuration(r.durationMs)}</td>\n    <td class=\"row-acts\"><button class=\"btn-deck\" onclick=\"showMatchDeck(${mid})\">看牌組</button> <details class=\"admin-more\"><summary>更多</summary><button class=\"tiny danger\" onclick=\"deleteMatchRecord(${mid})\" title=\"刪除此筆紀錄（測試資料清理用）\">刪除紀錄</button></details></td>\n  </tr>`;\n",
    "\n    <td>${escapeHtml(r.winReason || '-')}</td>\n    <td>${r.finalTurn ?? '-'}</td>\n    <td>${fmtMatchDuration(r.durationMs)}</td>\n    <td class=\"row-acts\"><button class=\"btn-deck\" onclick=\"showMatchDeck('${mid}')\">看牌組</button> <details class=\"admin-more\"><summary>更多</summary><button class=\"tiny danger\" onclick=\"deleteMatchRecord('${mid}')\" title=\"刪除此筆紀錄（測試資料清理用）\">刪除紀錄</button></details></td>\n  </tr>`;\n"
   ],
   [
    "\n  const verBadge = g.variants > 1 ? ` <span class=\"ver-multi\" title=\"${g.cardIds.length} 種版本合併計算\">${g.variants} 版本</span>` : '';\n  const tagBtn = `<button class=\"tag-btn ${isSupport ? 'tagged' : ''}\" onclick=\"toggleSupportTag(${jsArgAttr(g.repCardId)})\" title=\"${isSupport ? '取消支援型' : '標為支援型'}\">${isSupport ? '⭐ 支援型' : '☆ 標支援型'}</button>`;\n  return `<tr><td>${i + 1}</td><td>${escapeHtml(info.displayName || info.name)}${verBadge} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}${info.regulationMark ? '·' + info.regulationMark : ''}</span></td><td><span class=\"small muted\">${info.subtype || ''}</span></td><td>${g.totalCount}</td><td>${g.deckCount}</td><td>${tagBtn}</td></tr>`;\n",
    "\n  const verBadge = g.variants > 1 ? ` <span class=\"ver-multi\" title=\"${g.cardIds.length} 種版本合併計算\">${g.variants} 版本</span>` : '';\n  const tagBtn = `<button class=\"tag-btn ${isSupport ? 'tagged' : ''}\" onclick=\"toggleSupportTag('${escapeHtml(g.repCardId)}')\" title=\"${isSupport ? '取消支援型' : '標為支援型'}\">${isSupport ? '⭐ 支援型' : '☆ 標支援型'}</button>`;\n  return `<tr><td>${i + 1}</td><td>${escapeHtml(info.displayName || info.name)}${verBadge} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}${info.regulationMark ? '·' + info.regulationMark : ''}</span></td><td><span class=\"small muted\">${info.subtype || ''}</span></td><td>${g.totalCount}</td><td>${g.deckCount}</td><td>${tagBtn}</td></tr>`;\n"
   ],
   [
    "\n      <td>${roomCell}</td>\n      <td>${escapeHtml(String(m.finalTurn ?? '-'))}</td>\n      <td>${matchIdSafe ? `<button class=\"btn-deck\" onclick=\"showMatchDeck(${matchIdSafe})\">看牌組</button>` : ''}</td>\n",
    "\n      <td>${roomCell}</td>\n      <td>${m.finalTurn ?? '-'}</td>\n      <td>${matchIdSafe ? `<button class=\"btn-deck\" onclick=\"showMatchDeck(${matchIdSafe})\">看牌組</button>` : ''}</td>\n"
   ],
   [
    "\n    const info = cardInfoMap[card.cardId];\n    const name = info ? `${escapeHtml(info.displayName || info.name)} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}</span>` : `<code>#${escapeHtml(card.cardId)}</code>`;\n    return `<tr><td>${i + 1}</td><td>${name}</td><td>${Number(card.totalCount) || 0}</td><td>${Number(card.deckCount) || 0}</td></tr>`;\n  }).join('');\n",
    "\n    const info = cardInfoMap[card.cardId];\n    const name = info ? `${escapeHtml(info.displayName || info.name)} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}</span>` : `<code>#${card.cardId}</code>`;\n    return `<tr><td>${i + 1}</td><td>${name}</td><td>${card.totalCount}</td><td>${card.deckCount}</td></tr>`;\n  }).join('');\n"
   ],
   [
    "\n        const rows = dRes.decks.map((d, i) => {\n          const totalCards = (d.entries || []).reduce((sum, e) => sum + (Number(e.count) || 0), 0);\n          const deckId = String(d.id || ('idx' + i));\n",
    "\n        const rows = dRes.decks.map((d, i) => {\n          const totalCards = (d.entries || []).reduce((sum, e) => sum + (e.count || 0), 0);\n          const deckId = String(d.id || ('idx' + i));\n"
   ],
   [
    "\n  const isSupport = g.cardIds.some(id => (cardTagsCache[id] || []).includes('support'));\n  const tagBtn = `<button class=\"tag-btn ${isSupport ? 'tagged' : ''}\" onclick=\"event.stopPropagation(); toggleSupportTag(${jsArgAttr(g.repCardId)})\" title=\"${isSupport ? '取消支援型' : '標為支援型'}\">${isSupport ? '⭐ 支援型' : '☆ 標支援型'}</button>`;\n  const verBadge = g.variants > 1 ? ` <span class=\"ver-multi\" title=\"${g.cardIds.length} 種版本\">${g.variants} 版本</span>` : '';\n",
    "\n  const isSupport = g.cardIds.some(id => (cardTagsCache[id] || []).includes('support'));\n  const tagBtn = `<button class=\"tag-btn ${isSupport ? 'tagged' : ''}\" onclick=\"event.stopPropagation(); toggleSupportTag('${escapeHtml(g.repCardId)}')\" title=\"${isSupport ? '取消支援型' : '標為支援型'}\">${isSupport ? '⭐ 支援型' : '☆ 標支援型'}</button>`;\n  const verBadge = g.variants > 1 ? ` <span class=\"ver-multi\" title=\"${g.cardIds.length} 種版本\">${g.variants} 版本</span>` : '';\n"
   ],
   [
    "\n    <td>${i + 1}</td>\n    <td><span style=\"color:#1565c0; cursor:pointer; text-decoration:underline dotted;\" title=\"看含此卡的代表牌組\" onclick=\"showCardArchetype(${jsArgAttr(ids)})\">${escapeHtml(info.displayName || info.name)}</span>${verBadge} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}</span> ${tagBtn}</td>\n    <td><span class=\"small muted\">${info.supertype || ''}</span></td>\n",
    "\n    <td>${i + 1}</td>\n    <td><span style=\"color:#1565c0; cursor:pointer; text-decoration:underline dotted;\" title=\"看含此卡的代表牌組\" onclick=\"showCardArchetype('${ids}')\">${escapeHtml(info.displayName || info.name)}</span>${verBadge} <span class=\"small muted\">${info.setCode}·${info.collectorNumber}</span> ${tagBtn}</td>\n    <td><span class=\"small muted\">${info.supertype || ''}</span></td>\n"
   ]
  ]
 },
 "src/lib/auth/GoogleAuthButton.svelte": {
  "marker": "\n  import { googleAuthError } from './google-flow';\n  import { inAppBrowser, lineExternalUrl } from './in-app-browser';\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n",
  "pairs": [
   [
    "\n  import { googleAuthError } from './google-flow';\n  import { inAppBrowser, lineExternalUrl } from './in-app-browser';\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n",
    "\n  import { googleAuthError } from './google-flow';\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n"
   ],
   [
    "\n  const account = $derived(authUiState(user, $googleAuthRevision));\n  // >>> v6770-in-app-browser\n  let outside = $state(false), copyText = $state('複製網址');\n  /** App 內建瀏覽器登不了 Google ⇒ 不開空白視窗，改開手機瀏覽器或請玩家換。回傳 true＝已處理。 */\n  function leaveInApp(): boolean {\n    const app = inAppBrowser(navigator.userAgent);\n    if (!app || outside) return false;                              // 看過提示還是再按 ⇒ 照原本的方式試（有些 App 其實登得進去）\n    const url = app === 'line' ? lineExternalUrl(location.href) : '';\n    if (url) location.href = url; else outside = true;\n    return true;\n  }\n  async function copyUrl() {\n    try { await navigator.clipboard.writeText(location.href); copyText = '已複製'; }\n    catch { copyText = '複製失敗，請用右上角選單'; }\n  }\n  // <<< v6770-in-app-browser\n  async function run(expectedUid?: string) {\n",
    "\n  const account = $derived(authUiState(user, $googleAuthRevision));\n  async function run(expectedUid?: string) {\n"
   ],
   [
    "\n  {#if !linkOnly || !account.google}\n    <button type=\"button\" class=\"google-signin\" onclick={() => { if (!leaveInApp()) { if (linkOnly) showDialog('link'); else void run(); } }} disabled={disabled || $googleAuthBusy}>\n      <svg aria-hidden=\"true\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\"><path fill=\"#4285F4\" d=\"M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.797 2.717v2.258h2.909c1.702-1.567 2.684-3.875 2.684-6.616Z\"/><path fill=\"#34A853\" d=\"M9 18c2.43 0 4.468-.806 5.957-2.18l-2.91-2.257c-.805.54-1.835.86-3.047.86-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z\"/><path fill=\"#FBBC05\" d=\"M3.964 10.713A5.4 5.4 0 0 1 3.682 9c0-.594.102-1.172.282-1.713V4.955H.957A9 9 0 0 0 0 9c0 1.452.347 2.827.957 4.045l3.007-2.332Z\"/><path fill=\"#EA4335\" d=\"M9 3.58c1.321 0 2.507.455 3.44 1.346l2.58-2.58C13.464.892 11.426 0 9 0A9 9 0 0 0 .957 4.955l3.007 2.332C4.672 5.16 6.656 3.58 9 3.58Z\"/></svg>\n",
    "\n  {#if !linkOnly || !account.google}\n    <button type=\"button\" class=\"google-signin\" onclick={() => linkOnly ? showDialog('link') : run()} disabled={disabled || $googleAuthBusy}>\n      <svg aria-hidden=\"true\" width=\"18\" height=\"18\" viewBox=\"0 0 18 18\"><path fill=\"#4285F4\" d=\"M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.482h4.844a4.14 4.14 0 0 1-1.797 2.717v2.258h2.909c1.702-1.567 2.684-3.875 2.684-6.616Z\"/><path fill=\"#34A853\" d=\"M9 18c2.43 0 4.468-.806 5.957-2.18l-2.91-2.257c-.805.54-1.835.86-3.047.86-2.344 0-4.328-1.583-5.036-3.71H.957v2.332A9 9 0 0 0 9 18Z\"/><path fill=\"#FBBC05\" d=\"M3.964 10.713A5.4 5.4 0 0 1 3.682 9c0-.594.102-1.172.282-1.713V4.955H.957A9 9 0 0 0 0 9c0 1.452.347 2.827.957 4.045l3.007-2.332Z\"/><path fill=\"#EA4335\" d=\"M9 3.58c1.321 0 2.507.455 3.44 1.346l2.58-2.58C13.464.892 11.426 0 9 0A9 9 0 0 0 .957 4.955l3.007 2.332C4.672 5.16 6.656 3.58 9 3.58Z\"/></svg>\n"
   ],
   [
    "\n  {/if}\n  {#if outside}<p class=\"google-message\" role=\"alert\">請改用 Safari 或 Chrome 開啟本站再登入 <button type=\"button\" class=\"google-unlink\" onclick={copyUrl}>{copyText}</button></p>{/if}\n  {#if error}<p class=\"google-message\" role=\"alert\">{error}</p>{/if}\n",
    "\n  {/if}\n  {#if error}<p class=\"google-message\" role=\"alert\">{error}</p>{/if}\n"
   ]
  ]
 },
 "src/lib/cards/thumb.ts": {
  "marker": "\n\n// >>> v6770-official-down\n/** 官網圖片現在抓不到（img-retry 判定）⇒ 這個分頁 10 分鐘內改用本站縮圖，重新整理也記得；時間到了再試官網。後台設定不動。 */\nconst OFFICIAL_DOWN_KEY = 'ptcg_official_img_down_until';\nlet _officialDown = (() => {\n  try { return typeof sessionStorage !== 'undefined' && Number(sessionStorage.getItem(OFFICIAL_DOWN_KEY)) > Date.now(); } catch { return false; }\n})();\nexport function officialImagesDown(): boolean { return _officialDown; }\nexport function markOfficialImagesDown(): void {\n  _officialDown = true;\n  try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(OFFICIAL_DOWN_KEY, String(Date.now() + 600_000)); } catch { /* 寫不進去就只記在這一頁 */ }\n}\n// <<< v6770-official-down\n\n/** 官方卡圖網址 → 縮圖網址；不適用的網址原樣回傳（null/undefined 回空字串以外的原值）。\n",
  "pairs": [
   [
    "\n\n// >>> v6770-official-down\n/** 官網圖片現在抓不到（img-retry 判定）⇒ 這個分頁 10 分鐘內改用本站縮圖，重新整理也記得；時間到了再試官網。後台設定不動。 */\nconst OFFICIAL_DOWN_KEY = 'ptcg_official_img_down_until';\nlet _officialDown = (() => {\n  try { return typeof sessionStorage !== 'undefined' && Number(sessionStorage.getItem(OFFICIAL_DOWN_KEY)) > Date.now(); } catch { return false; }\n})();\nexport function officialImagesDown(): boolean { return _officialDown; }\nexport function markOfficialImagesDown(): void {\n  _officialDown = true;\n  try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(OFFICIAL_DOWN_KEY, String(Date.now() + 600_000)); } catch { /* 寫不進去就只記在這一頁 */ }\n}\n// <<< v6770-official-down\n\n/** 官方卡圖網址 → 縮圖網址；不適用的網址原樣回傳（null/undefined 回空字串以外的原值）。\n",
    "\n\n/** 官方卡圖網址 → 縮圖網址；不適用的網址原樣回傳（null/undefined 回空字串以外的原值）。\n"
   ],
   [
    "\nexport function cardThumb<T extends string | null | undefined>(url: T): T | string {\n  return !url || (_useOfficial && !_officialDown) ? url : thumbOf(url) || url;\n}\n\n/** v6.770 這張卡在本站圖庫的縮圖網址（不管後台選哪個來源）；沒有對應縮圖回空字串。官網圖抓不到時的退路。 */\nexport function thumbOf(url: string): string {\n  const m = THUMB_RE.exec(url);\n  return m ? THUMB_BASE + m[2] + '.webp' : '';\n}\n",
    "\nexport function cardThumb<T extends string | null | undefined>(url: T): T | string {\n  if (!url || _useOfficial) return url;\n  const m = THUMB_RE.exec(url);\n  return m ? THUMB_BASE + m[2] + '.webp' : url;\n}\n"
   ]
  ]
 },
 "src/lib/decks/deck-image.ts": {
  "marker": "import { officialImagesDown, thumbOf } from '$lib/cards/thumb';\n\nexport interface DeckImageCard {\n",
  "pairs": [
   [
    "import { officialImagesDown, thumbOf } from '$lib/cards/thumb';\n\nexport interface DeckImageCard {\n",
    "export interface DeckImageCard {\n"
   ],
   [
    "\n\n/** v6.770 圖片代理也是去官網抓；官網停機時改用本站圖庫的縮圖（450px，畫到 245px 的格子夠清楚）。 */\nasync function loadExportImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {\n  const thumb = thumbOf(url), proxy = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\\/\\//, ''));\n  if (thumb && officialImagesDown()) return loadCorsImage(thumb, signal);\n  try {\n    return await loadCorsImage(proxy, signal, thumb ? 8000 : 30000);\n  } catch (error) {\n    if (!thumb || signal?.aborted) throw error;\n    return loadCorsImage(thumb, signal);\n  }\n}\nfunction loadCorsImage(src: string, signal?: AbortSignal, waitMs = 30000): Promise<HTMLImageElement> {\n  return new Promise((resolve, reject) => {\n    const img = new Image();\n    const timer = setTimeout(() => failed(), waitMs);\n    const clear = () => {\n",
    "\n\nfunction loadExportImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {\n  return new Promise((resolve, reject) => {\n    const img = new Image();\n    const timer = setTimeout(() => failed(), 30000);\n    const clear = () => {\n"
   ],
   [
    "\n    img.onerror = failed;\n    img.src = src;\n  });\n",
    "\n    img.onerror = failed;\n    img.src = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\\/\\//, ''));\n  });\n"
   ]
  ]
 },
 "src/lib/img-retry.ts": {
  "marker": "\n *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。\n * v6.770（官網 12/27～1/4 停機）：後台卡圖來源選「官方原圖」時，以前官網抓不到只會改走圖片代理，而代理也是去官網抓 ⇒ 全部空白。\n *   現在官網或代理抓不到 ⇒ 馬上改用本站圖庫的縮圖（每張卡一輪試一次）；放大檢視等 5 秒還沒好 ⇒ 先顯示縮圖，原圖好了再換上。\n *   官網「卡住不回」也要處理（審查 P2-1：延遲載入的圖沒有看門狗會永遠空白、桌機 25 張要 55 秒）⇒ 看得到的官網圖等了 6 秒、\n *   期間官網一張都沒成功（或連續 3 張失敗）⇒ 判定官網掛了，整頁還沒出來的一次換成縮圖，之後新畫的也直接用縮圖。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n",
  "pairs": [
   [
    "\n *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。\n * v6.770（官網 12/27～1/4 停機）：後台卡圖來源選「官方原圖」時，以前官網抓不到只會改走圖片代理，而代理也是去官網抓 ⇒ 全部空白。\n *   現在官網或代理抓不到 ⇒ 馬上改用本站圖庫的縮圖（每張卡一輪試一次）；放大檢視等 5 秒還沒好 ⇒ 先顯示縮圖，原圖好了再換上。\n *   官網「卡住不回」也要處理（審查 P2-1：延遲載入的圖沒有看門狗會永遠空白、桌機 25 張要 55 秒）⇒ 看得到的官網圖等了 6 秒、\n *   期間官網一張都沒成功（或連續 3 張失敗）⇒ 判定官網掛了，整頁還沒出來的一次換成縮圖，之後新畫的也直接用縮圖。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n",
    "\n *   換了之後還是只有一條路、而且看不出圖到底有沒有畫出來。盤面／手牌（battleArt）改成「同時有備援」，見 v6769-battle-art-race。\n * v6.722：單張圖等滿 45 秒後不再被同主機其他圖片的進度延後；測試站同源的指定縮圖也有退路。\n"
   ],
   [
    "\n\nimport { cardThumb, isCardThumb, isUsingOfficialCardImages, markOfficialImagesDown, officialImagesDown, thumbOf } from './cards/thumb';\n\n",
    "\n\nimport { cardThumb, isCardThumb } from './cards/thumb';\n\n"
   ],
   [
    "\nconst RACE_MAX = 2;\n/** v6.770 放大檢視等官方原圖多久，還沒好就先顯示縮圖。 */\nexport const BIG_WAIT_MS = 5000;\nconst READY_MAX = 80;\n",
    "\nconst RACE_MAX = 2;\nconst READY_MAX = 80;\n"
   ],
   [
    "\n  if (racing.size >= RACE_MAX) return false;\n  // v6.770 選官方原圖時，本站縮圖排最前面（代理也是去官網抓，官網停了兩條都不通）\n  const list = [...new Set([isUsingOfficialCardImages() ? thumbOf(url) : '', proxied(url, width), url])].filter(Boolean), runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n",
    "\n  if (racing.size >= RACE_MAX) return false;\n  const list = [...new Set([proxied(url, width), url])], runs: ReturnType<typeof loadOne>[] = [];\n  let left = list.length, over = false;\n"
   ],
   [
    "\n// <<< v6769-battle-art-race\n\n// >>> v6770-official-hang\n/** 看得到的官網圖等多久、期間一張都沒成功 ⇒ 判定官網掛了。 */\nexport const OFFICIAL_DOWN_MS = 6000;\nconst OFFICIAL_ERRORS = 3;\n/** 還沒出來的官網圖（不含放大檢視）：節點 → 換成縮圖；officialWait＝其中正在畫面上等的（延遲載入的圖進到畫面才算）。 */\nconst officialPending = new Map<Element, () => void>();\nconst officialWait = new Set<Element>();\nlet officialFrom = 0, officialErrors = 0, officialTimer: ReturnType<typeof setTimeout> | null = null;\nlet officialSeen: IntersectionObserver | null = null;\nconst isOfficialImage = (url: string) => !!url && thumbOf(url) !== '';\nfunction armOfficial() {\n  if (officialTimer !== null || officialWait.size === 0 || officialImagesDown()) return;\n  officialTimer = setTimeout(() => {\n    officialTimer = null;\n    if (document.visibilityState === 'hidden' || globalThis.navigator?.onLine === false) officialFrom = Date.now();                             // 背景、斷線的時間不算\n    if (officialWait.size > 0 && Date.now() - officialFrom >= OFFICIAL_DOWN_MS) officialGone();\n    else armOfficial();\n  }, Math.max(200, officialFrom + OFFICIAL_DOWN_MS - Date.now()));\n  (officialTimer as unknown as { unref?: () => void })?.unref?.();\n}\nfunction officialGone() {\n  markOfficialImagesDown();\n  const all = [...officialPending.values()];\n  officialPending.clear(); officialWait.clear();\n  officialSeen?.disconnect(); officialSeen = null;\n  all.forEach((useIt) => useIt());\n}\nfunction waitOfficial(node: Element) {\n  if (officialWait.has(node)) return;\n  if (officialWait.size === 0) officialFrom = Date.now();\n  officialWait.add(node);\n  armOfficial();\n}\nfunction trackOfficial(node: HTMLImageElement, useIt: () => void) {\n  if (typeof document === 'undefined') return;\n  officialPending.set(node, useIt);\n  if (node.getAttribute('loading') !== 'lazy') { waitOfficial(node); return; }\n  if (typeof IntersectionObserver === 'undefined') return;\n  officialSeen ??= new IntersectionObserver((list) => list.forEach((x) => {\n    if (x.isIntersecting && officialPending.has(x.target)) waitOfficial(x.target); else officialWait.delete(x.target);\n  }));\n  officialSeen.observe(node);\n}\n/** 這一格不用再等官網了：載好、失敗、換卡或卸載。 */\nfunction settleOfficial(node: Element, result?: 'ok' | 'error') {\n  if (result === 'ok') { officialFrom = Date.now(); officialErrors = 0; }\n  if (officialPending.delete(node)) officialSeen?.unobserve(node);\n  officialWait.delete(node);\n  if (result === 'error' && ++officialErrors >= OFFICIAL_ERRORS && !officialImagesDown() && globalThis.navigator?.onLine !== false) officialGone();\n}\n// <<< v6770-official-hang\n\n",
    "\n// <<< v6769-battle-art-race\n\n"
   ],
   [
    "\n    battleArt && tries === 2 && requestedUrl().startsWith('https://images.weserv.nl/');\n  // >>> v6770-official-down\n  /** thumbUsed＝這張卡這一輪已經用過縮圖（本來就是縮圖也算）；thumbBackup＝縮圖是官網抓不到才換上的。 */\n  let thumbUsed = false, thumbBackup = false, bigTimer: ReturnType<typeof setTimeout> | null = null, stopBig: (() => void) | null = null;\n  const forgetThumb = () => { thumbUsed = false; thumbBackup = false; };\n  const useThumb = (): boolean => {\n    const thumb = thumbOf(original);\n    if (isCardThumb(requestedUrl())) thumbUsed = true;\n    if (thumbUsed || !thumb) return false;\n    thumbUsed = thumbBackup = true;\n    node.src = thumb;\n    startWatch();\n    return true;\n  };\n  const clearBig = () => { if (bigTimer !== null) { clearTimeout(bigTimer); bigTimer = null; } stopBig?.(); stopBig = null; };\n  /** 放大檢視：原圖等太久 ⇒ 先顯示縮圖，原圖在背景繼續載，好了再換上。 */\n  const watchBig = () => {\n    clearBig();\n    if (disposed || width <= DEFAULT_PROXY_WIDTH || !canLoadImages() || node.complete || node.getAttribute('loading') === 'lazy' || !thumbOf(original)) return;\n    bigTimer = setTimeout(() => {\n      bigTimer = null;\n      if (disposed || node.complete || requestedUrl() !== original) return;\n      const url = original, big = loadOne(url);                    // 先接手原本那個請求，再換掉畫面上的\n      if (!useThumb()) { big.stop(); return; }\n      stopBig = big.stop;\n      void big.done.then((im) => { if (stopBig === big.stop) stopBig = null; if (im && !disposed && original === url) node.src = url; });\n    }, officialImagesDown() ? 0 : BIG_WAIT_MS);\n  };\n  // <<< v6770-official-down\n  const check = (now: number, hidden: boolean): boolean => {\n",
    "\n    battleArt && tries === 2 && requestedUrl().startsWith('https://images.weserv.nl/');\n  const check = (now: number, hidden: boolean): boolean => {\n"
   ],
   [
    "\n    const cur = requestedUrl();\n    if (isCardThumb(cur)) thumbUsed = true;\n    settleOfficial(node);\n    if (!disposed && !thumbUsed && width <= DEFAULT_PROXY_WIDTH && isOfficialImage(cur) && !shown()) {\n      if (officialImagesDown() && useThumb()) return;                // 已經知道官網掛了 ⇒ 不用再等\n      trackOfficial(node, () => { if (!disposed && !shown()) useThumb(); });\n    }\n    if (battleArt) race();\n",
    "\n    const cur = requestedUrl();\n    if (battleArt) race();\n"
   ],
   [
    "\n    if (noted) noteProgress(node.currentSrc || node.src);\n    const failed = requestedUrl();\n    loading = false;\n",
    "\n    if (noted) noteProgress(node.currentSrc || node.src);\n    loading = false;\n"
   ],
   [
    "\n    clear();\n    settleOfficial(node, noted && isOfficialImage(failed) ? 'error' : undefined);\n    if (useThumb()) return;                                         // v6.770 官網／代理抓不到 ⇒ 馬上改用本站縮圖\n    // v6.464：失敗的是本站縮圖（新卡還沒產生縮圖／GitHub Pages 掛掉）⇒ **立刻**改官方原圖，不等退避；\n",
    "\n    clear();\n    // v6.464：失敗的是本站縮圖（新卡還沒產生縮圖／GitHub Pages 掛掉）⇒ **立刻**改官方原圖，不等退避；\n"
   ],
   [
    "\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = noted && !thumbBackup && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    if (noted && prioritiseThumbnail()) {\n",
    "\n    //   ⚠ 只在縮圖失敗時 0 延遲：官方原圖本身失敗照舊走退避（不可對官方 CDN 連發）。\n    const failedThumb = noted && isCardThumb(node.currentSrc || node.src) && !isCardThumb(original);\n    if (noted && prioritiseThumbnail()) {\n"
   ],
   [
    "\n    const src = requestedUrl(), url = original;\n    settleOfficial(node, isOfficialImage(src) ? 'ok' : undefined);\n    if (!battleArt) {\n",
    "\n    const src = requestedUrl(), url = original;\n    if (!battleArt) {\n"
   ],
   [
    "\n    //   審查 P2-2：每張圖 60 秒內最多一次、最多 REGRANT_MAX 輪（反覆切 App 不會無限重抓）\n    if (resetTries) { tries = 0; forgetThumb(); }\n    else if (tries >= MAX_RETRY) {\n",
    "\n    //   審查 P2-2：每張圖 60 秒內最多一次、最多 REGRANT_MAX 輪（反覆切 App 不會無限重抓）\n    if (resetTries) tries = 0;\n    else if (tries >= MAX_RETRY) {\n"
   ],
   [
    "\n      if (regrants >= REGRANT_MAX || t - lastRegrantAt < REGRANT_COOLDOWN_MS) return;\n      regrants++; lastRegrantAt = t; tries = 0; forgetThumb();\n    }\n",
    "\n      if (regrants >= REGRANT_MAX || t - lastRegrantAt < REGRANT_COOLDOWN_MS) return;\n      regrants++; lastRegrantAt = t; tries = 0;\n    }\n"
   ],
   [
    "\n  if (node.complete && node.naturalWidth === 0 && (node.currentSrc || node.src)) onError();\n  else { startWatch(); watchBig(); }                              // v6.631：還在載入中 ⇒ 交給卡住看門狗\n\n",
    "\n  if (node.complete && node.naturalWidth === 0 && (node.currentSrc || node.src)) onError();\n  else startWatch();                                              // v6.631：還在載入中 ⇒ 交給卡住看門狗\n\n"
   ],
   [
    "\n      loading = false;\n      forgetThumb(); clearBig();\n      queueMicrotask(() => { startWatch(); watchBig(); });\n    },\n",
    "\n      loading = false;\n      queueMicrotask(startWatch);\n    },\n"
   ],
   [
    "\n      disposed = true;\n      clearBig(); settleOfficial(node);\n      listen('');\n",
    "\n      disposed = true;\n      listen('');\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.770';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.770';\n",
    "\n */\nexport const VERSION = '6.769';\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n        {:else if !exportingImage}\n          <p class=\"muted small-note\">📸 匯出圖片：純卡牌 grid（4:3 比例，方便手機分享）。</p>\n        {/if}\n",
  "pairs": [
   [
    "\n        {:else if !exportingImage}\n          <p class=\"muted small-note\">📸 匯出圖片：純卡牌 grid（4:3 比例，方便手機分享）。</p>\n        {/if}\n",
    "\n        {:else if !exportingImage}\n          <p class=\"muted small-note\">📸 匯出圖片：純卡牌 grid（4:3 比例，方便手機分享）。卡圖透過 images.weserv.nl 代理載入。</p>\n        {/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n        <div class=\"log-body\"><ul><li>👥 在一般對戰的房間等待室按「邀請好友進房」，選好友按「邀請」；好友在線上對戰大廳時會跳出確認視窗，按「加入房間」就能直接進來（邀請 60 秒內有效）。</li><li>🪪 名片的「投稿互動」改成預設顯示；互動數是 0 的玩家維持不顯示，自己在名片設定裡切換過的照玩家自己的選擇。</li><li>📱 手機查看名片時，代表榮譽的冠軍／亞軍／4強一定看得到，空間不夠時會省略開賽時段（例如 21:00）。</li><li>🔔 自動配對找到對手時、開局擲硬幣時，都會播放音效。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n        <div class=\"log-body\"><ul><li>👥 在一般對戰的房間等待室按「邀請好友進房」，選好友按「邀請」；好友在線上對戰大廳時會跳出確認視窗，按「加入房間」就能直接進來（邀請 60 秒內有效）。</li><li>🪪 名片的「投稿互動」改成預設顯示；互動數是 0 的玩家維持不顯示，自己在名片設定裡切換過的照玩家自己的選擇。</li><li>📱 手機查看名片時，代表榮譽的冠軍／亞軍／4強一定看得到，空間不夠時會省略開賽時段（例如 21:00）。</li><li>🔔 自動配對找到對手時、開局擲硬幣時，都會播放音效。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.724</span> <b>名片新增投稿互動，取消牌組投稿總量上限</b><br>名片可顯示公開牌組的按讚與下載合計，牌組公布欄取消總篇數上限。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.754\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.753\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.754\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.753\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.753\"><ul><li>同一個帳號開了多個分頁時，關掉舊分頁不會取消另一個分頁正在進行的配對（一般自動配對和積分賽都適用）。</li><li>按取消後馬上重新配對，新的配對不會再被前一次的取消影響。</li><li>錦標賽獎勵積分改為依賽事結束的先後入帳。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.727\">投稿列表會顯示代表卡縮圖。未指定時由系統根據牌型挑選，有合適卡片才顯示。</div>\n<div class=\"log-body\" data-ver=\"v6.726\"><ul><li>👥 在一般對戰的房間等待室按「邀請好友進房」，選好友按「邀請」；好友在線上對戰大廳時會跳出確認視窗，按「加入房間」就能直接進來（邀請 60 秒內有效）。</li><li>🪪 名片的「投稿互動」改成預設顯示；互動數是 0 的玩家維持不顯示，自己在名片設定裡切換過的照玩家自己的選擇。</li><li>📱 手機查看名片時，代表榮譽的冠軍／亞軍／4強一定看得到，空間不夠時會省略開賽時段（例如 21:00）。</li><li>🔔 自動配對找到對手時、開局擲硬幣時，都會播放音效。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n        <div class=\"log-body\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.770</span> <b>官網的卡圖抓不到時改用備用圖；LINE 裡按 Google 登入會改開瀏覽器</b><br></summary>\n        <div class=\"log-body\">官網停機或沒有回應時，對戰、牌組、公布欄和卡片詳情的卡圖會自動改用本站的備用圖，下載牌組圖也一樣。放大看卡片時，原圖等 5 秒還沒好會先顯示備用圖。在 LINE 裡按 Google 登入，會改用手機的瀏覽器開啟同一頁；Facebook、Instagram 會提示改用 Safari 或 Chrome。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.769</span> <b>手機對戰的卡圖載不出來時會自動換來源</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.754\">\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.754</span> <b>牌組公布欄新增「網站官方」篩選</b><br>牌組公布欄可以只看網站官方（網站小秘書）投稿的牌組。</summary>\n        <div class=\"log-body\"><ul><li>牌組公布欄新增「網站官方」按鈕，只顯示網站小秘書投稿的牌組，可以和排序、搜尋一起使用。</li><li>排序按鈕的用詞改短：最多收藏、最多對戰。</li><li>自動配對：分頁關掉或取消配對之後，網路延遲才送到的舊動作，不會再影響正在進行的配對（一般自動配對和積分賽都適用）。</li><li>修正：進入新房間（包含積分賽和自動配對）時，偶爾會看到以前其他對戰留下的聊天訊息。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.726\">\n        <summary><span class=\"ver-badge\">v6.726</span> <b>邀請好友進房、名片顯示調整、配對與擲硬幣音效</b><br>房主可以直接把好友邀進開好的房間；名片投稿互動預設顯示；手機名片名次不再被擠掉；配對成功與開局擲硬幣有音效。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.770\n",
  "pairs": [
   [
    "6.770\n",
    "6.769\n"
   ]
  ]
 }
};

export function revertV6770IfPresent(path, source) {
  const edit = V6770_EDITS[path];
  let text = revertV6771IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6770 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
