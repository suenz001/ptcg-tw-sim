// v6.712 歷史守衛的精確還原，逐區塊回到 v6.711（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6713IfPresent } from './revert-v6713-deck-stadium-halves.mjs';

export const V6712_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.96</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n",
   "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG Oracle Admin v1.95</title>\n<!-- PWA / iOS Add to Home Screen — v5.002 大師球風格 icon + cache-busting query -->\n"
  ],
  [
   "  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.96</span></h1>\n    <div class=\"header-actions\">\n",
   "  <header>\n    <h1>🛠️ PTCG Oracle Admin <span class=\"small\">v1.95</span></h1>\n    <div class=\"header-actions\">\n"
  ],
  [
   "      </div>\n      <!-- v196-ranked-season-manual：不指定時間，按了立刻開始，按「結束賽季」才結束（server v2.01） -->\n      <div class=\"toolbar\" style=\"flex-wrap:wrap;gap:6px;margin-top:6px\">\n        <button onclick=\"rkSeasonStartNow()\">▶ 立即開始（不設時間，手動結束）</button>\n        <span class=\"small\">只用上面的賽季名稱，開始與結束時間不必填。</span>\n      </div>\n      <div id=\"rk-standings\"></div>\n",
   "      </div>\n      <div id=\"rk-standings\"></div>\n"
  ],
  [
   "    const btns = [`<button data-id=\"${id}\" onclick=\"rkSeasonRename(this.dataset.id)\">改名</button>`];\n    // ⭐v1.96 手動結束的賽季按鈕叫「結束賽季」（同一個 end 動作）\n    if (!ended && s.startAt <= now) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonEnd(this.dataset.id)\">${s.openEnded ? '■ 結束賽季' : '提早結束'}</button>`);\n    if (ended && !s.settled) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonSettle(this.dataset.id)\">結算本季…</button>`);\n",
   "    const btns = [`<button data-id=\"${id}\" onclick=\"rkSeasonRename(this.dataset.id)\">改名</button>`];\n    if (!ended && s.startAt <= now) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonEnd(this.dataset.id)\">提早結束</button>`);\n    if (ended && !s.settled) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonSettle(this.dataset.id)\">結算本季…</button>`);\n"
  ],
  [
   "    if (s.settled) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonStandings(this.dataset.id)\">最終排名</button>`);\n    // ⭐v1.96 刪除：進行中的不顯示（要先結束）；伺服器還會再檢查一次\n    if (ended || s.startAt > now) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonDelete(this.dataset.id)\" style=\"color:#b91c1c\">刪除…</button>`);\n    const endTxt = s.openEnded && !ended ? '手動結束' : rkTime(s.endAt);\n    return `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(rkTime(s.startAt))}<br>～ ${escapeHtml(endTxt)}</td><td>${escapeHtml(st)}${s.settled ? '<br><span class=\"small\">' + escapeHtml(rkTime(s.settledAt)) + '</span>' : ''}</td><td>${btns.join(' ')}</td></tr>`;\n  }).join('');\n",
   "    if (s.settled) btns.push(`<button data-id=\"${id}\" onclick=\"rkSeasonStandings(this.dataset.id)\">最終排名</button>`);\n    return `<tr><td>${escapeHtml(s.name)}</td><td>${escapeHtml(rkTime(s.startAt))}<br>～ ${escapeHtml(rkTime(s.endAt))}</td><td>${escapeHtml(st)}${s.settled ? '<br><span class=\"small\">' + escapeHtml(rkTime(s.settledAt)) + '</span>' : ''}</td><td>${btns.join(' ')}</td></tr>`;\n  }).join('');\n"
  ],
  [
   "};\n// >>> v196-ranked-season-manual\nwindow.rkSeasonStartNow = async function() {\n  if (rkAdm.busy) return;\n  const name = rkEl('new-name').value.trim();\n  if (!name) { rkMsg('season-msg', '請填賽季名稱'); return; }\n  if (!confirm('立即開始賽季「' + name + '」？\\n・現在就開始，沒有預定的結束時間\\n・要結束時按這一季的「■ 結束賽季」，之後再「結算本季」')) return;\n  await rkSeasonPost({ action:'create', name, openEnded: true }, '已開始賽季「' + name + '」。');\n};\nwindow.rkSeasonDelete = async function(id) {\n  if (rkAdm.busy) return;\n  const s = rkAdm.seasons.find(x => x._id === id); if (!s) return;\n  const typed = prompt('⚠ 刪除賽季「' + s.name + '」\\n會一起刪掉本季所有配對、對局、玩家積分（含調分紀錄、最終排名），無法復原。\\n禁賽名單不受影響。後面已經有賽季時不能刪（要先刪後面那季）。\\n\\n確定要刪除的話，請輸入賽季名稱：');\n  if (typed === null) return;\n  if (typed !== s.name) { rkMsg('season-msg', '輸入的名稱不符，沒有刪除。'); return; }\n  rkBusy(true); rkMsg('season-msg', '刪除中…');\n  try {\n    const d = rkCheck(await api('/api/admin/ranked/seasons', { method:'POST', body: JSON.stringify({ action:'delete', id, confirmName: typed }) }));\n    const c = d.counts || {};\n    rkMsg('season-msg', '已刪除賽季「' + s.name + '」：玩家 ' + (c.players || 0) + '、對局 ' + (c.matches || 0) + '、配對 ' + (c.pairings || 0) + ' 筆。');\n  } catch (e) { rkMsg('season-msg', '刪除失敗：' + e.message); }\n  finally { rkBusy(false); }\n  await window.rkLoadSeasons();\n};\n// <<< v196-ranked-season-manual\nwindow.rkSeasonRename = async function(id) {\n",
   "};\nwindow.rkSeasonRename = async function(id) {\n"
  ],
  [
   "  const s = rkAdm.seasons.find(x => x._id === id); if (!s) return;\n  if (!confirm('確定要現在' + (s.openEnded ? '結束' : '提早結束') + '賽季「' + s.name + '」？\\n結束後玩家不能再排隊；已開打的對局照常結算。之後可以按「結算本季」。')) return;\n  await rkSeasonPost({ action:'end', id }, '已結束賽季。');\n",
   "  const s = rkAdm.seasons.find(x => x._id === id); if (!s) return;\n  if (!confirm('確定要現在提早結束賽季「' + s.name + '」？\\n結束後玩家不能再排隊；已開打的對局照常結算。之後可以按「結算本季」。')) return;\n  await rkSeasonPost({ action:'end', id }, '已結束賽季。');\n"
  ],
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.712';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.711';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "    const RK_PAIR_COLL = 'rankedPairings';\n    const RK_OPEN_END = Date.UTC(9999, 11, 31);   // ⭐v2.01 手動結束的賽季先放這個結束時間（遠到不會到）\n    const RK_PAIR_OPEN = ['playing', 'settling', 'conflict'];   // ⭐v2.01 還沒結束的配對（資料庫裡另外只有 done／void）；刪除賽季時檢查，走 status 索引\n    const RK_BAN_COLL = 'rankedBans';   // ⭐v1.99 禁賽（跨賽季，以 Email 為 _id，直到管理員解除）\n",
   "    const RK_PAIR_COLL = 'rankedPairings';\n    const RK_BAN_COLL = 'rankedBans';   // ⭐v1.99 禁賽（跨賽季，以 Email 為 _id，直到管理員解除）\n"
  ],
  [
   "    app.post('/api/admin/ranked/seasons', async (req, res) => {\n      const adm = await _rkAdmin(req, res); if (!adm) return;   // ⭐v2.01 記下是誰（刪除紀錄用）\n      if (_rkSeasonBusy) return res.status(409).json({ rankedApi: 1, error: '另一個賽季操作正在進行，請稍後再試' });\n",
   "    app.post('/api/admin/ranked/seasons', async (req, res) => {\n      if (!(await _rkAdmin(req, res))) return;\n      if (_rkSeasonBusy) return res.status(409).json({ rankedApi: 1, error: '另一個賽季操作正在進行，請稍後再試' });\n"
  ],
  [
   "          const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '';\n          // >>> v201-ranked-season-manual\n          // ⭐v2.01（v6.712）站長要求（2026-12-10）：「不指定開始和結束時間」的賽季——按一下立刻開始，按「結束賽季」才結束。\n          //   開始＝現在；結束先放 RK_OPEN_END（遠到不會到），由既有的 end 動作改成結束當下（endedEarly）。\n          //   其餘檢查（重疊、更早的賽季都要已結算）與一般建立完全相同。玩家端不顯示結束時間，不受影響。\n          const openEnded = b.openEnded === true;\n          const startAt = openEnded ? now : Number(b.startAt), endAt = openEnded ? RK_OPEN_END : Number(b.endAt);\n          // <<< v201-ranked-season-manual\n          if (!name) return res.status(400).json({ rankedApi: 1, error: '請填賽季名稱' });\n",
   "          const name = typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 40) : '';\n          const startAt = Number(b.startAt), endAt = Number(b.endAt);\n          if (!name) return res.status(400).json({ rankedApi: 1, error: '請填賽季名稱' });\n"
  ],
  [
   "          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }\n          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false, ...(openEnded ? { openEnded: true } : {}) });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n",
   "          try { await db.collection(RK_SEASON_COLL).createIndex({ startAt: -1 }); } catch (e) { console.warn('[ranked] season index failed:', e && e.message); }\n          await db.collection(RK_SEASON_COLL).insertOne({ _id: sid, name, startAt, endAt, createdAt: now, endedEarly: false, settled: false });\n          _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null;\n"
  ],
  [
   "        }\n        // >>> v201-ranked-season-delete\n        // ⭐v2.01（v6.712）站長裁定（2026-12-10）：賽季可以刪除，打過的也可以（連同本季所有配對、對局、玩家積分一起刪，無法復原）。\n        //   ・管理員必須輸入完全相同的賽季名稱（confirmName）才會刪；進行中的賽季要先「結束賽季」。\n        //   ・後面已經有賽季 ⇒ 拒絕，要先刪後面那季（站長裁定 2026-12-10：新賽季的起始分與保留外框承接「上一季」，\n        //     刪掉中間那季會讓同一季出現兩種起點）。\n        //   ・本季還有沒結束的配對（對戰中 playing、結算中 settling、衝突待處置 conflict）⇒ 拒絕：那些流程之後還會寫回本季資料。\n        //     配對在資料庫裡只有 playing／settling／done／void／conflict 五種；排隊確認中只在記憶體，不會進資料庫。\n        //     例外：配對停在 conflict、但對應的比賽其實已經處置完（封存中途中斷）⇒ 先補封存再重查，免得卡死。\n        //   ・從一進來就占用 _rkManageBusy（作廢／調分／禁賽等不能同時進行）；與結算共用 _rkSeasonBusy。\n        //   ・刪除順序：玩家 → 對局 → 配對 → 賽季本身（最後才刪賽季；中途失敗重按會把剩下的刪完）；\n        //     不論成功失敗，開始刪之後都清掉目前賽季與上一季快取。\n        //   ・禁賽名單跨賽季，不動；刪除紀錄留在 rankedConfig.deletedSeasons（最多 50 筆）。\n        //   ⚠ 負擔：沒結束配對的檢查走 status 索引；rankedPlayers 走 seasonId 索引；對局與配對沒有 seasonId 索引 ⇒\n        //     這兩次 deleteMany 會掃整個集合。只有管理員手動刪除時才走到。\n        if (b.action === 'delete') {\n          // ⭐ 一進來就同步取得管理鎖（檢查與設定之間不可有 await，否則會蓋掉、提前釋放別人的鎖；複審 P2）；\n          //   查詢、補封存、刪除都在鎖內，只釋放自己拿到的鎖。\n          if (_rkManageBusy) return res.status(409).json({ rankedApi: 1, error: '另一個管理操作正在進行，請稍後再試' });\n          _rkManageBusy = true;\n          let started = false;\n          const counts = {};\n          let s;\n          try {\n            s = await db.collection(RK_SEASON_COLL).findOne({ _id: String(b.id || '') });\n            if (!s) return res.status(404).json({ rankedApi: 1, error: '找不到賽季' });\n            if (typeof b.confirmName !== 'string' || b.confirmName !== s.name) return res.status(400).json({ rankedApi: 1, error: '確認用的賽季名稱不符，未刪除' });\n            if (s.startAt <= now && s.endAt > now && s.endedEarly !== true) return res.status(409).json({ rankedApi: 1, error: '賽季還在進行中，請先按「結束賽季」再刪除' });\n            const later = await db.collection(RK_SEASON_COLL).find({ startAt: { $gt: s.startAt } }, { projection: { name: 1 } }).sort({ startAt: 1 }).limit(1).toArray();\n            if (later.length) return res.status(409).json({ rankedApi: 1, error: '後面已經有賽季「' + later[0].name + '」（它的起始分承接這一季），請先刪除後面的賽季' });\n            const liveOf = () => db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_OPEN }, seasonId: s._id }, { projection: { _id: 1, roomCode: 1, status: 1 } }).limit(100).toArray();\n            let live = await liveOf();\n            // 配對停在 conflict、比賽其實已經處置完（終態且不是 conflict；與排隊補結算同一判準）⇒ 補封存再重查。\n            //   補封存只改配對狀態、解除保留，不動分數；即使之後因為別的配對而拒絕刪除，補封存也會留著（本來就該修好）。\n            let sealed = 0;\n            for (const p of live.filter((x) => x.status === 'conflict')) {\n              const m = await db.collection(RK_MATCH_COLL).findOne({ _id: p._id });\n              if (m && RK_MATCH_FINAL.includes(m.status) && m.status !== 'conflict') { await _rkSealMatch(m, now); sealed++; }\n            }\n            if (sealed) live = await liveOf();\n            if (live.length) {\n              const conf = live.filter((x) => x.status === 'conflict'), act = live.filter((x) => x.status !== 'conflict');\n              const n = (L) => (L.length >= 100 ? '100 場以上' : L.length + ' 場') + '（' + L.slice(0, 20).map((p) => p.roomCode || p._id).join('、') + (L.length > 20 ? '…' : '') + '）';\n              const msg = [act.length ? '還有 ' + n(act) + '在對戰或結算中，請等它們結束或先結算本季' : '', conf.length ? '有 ' + n(conf) + '是衝突待處置，請先到「⚖️ 衝突待處置」處理' : ''].filter(Boolean).join('；');\n              return res.status(409).json({ rankedApi: 1, error: msg });\n            }\n            started = true;\n            counts.players = (await db.collection(RK_PLAYER_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n            counts.matches = (await db.collection(RK_MATCH_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n            counts.pairings = (await db.collection(RK_PAIR_COLL).deleteMany({ seasonId: s._id })).deletedCount || 0;\n            await db.collection(RK_SEASON_COLL).deleteOne({ _id: s._id });\n          } finally {\n            _rkManageBusy = false;\n            if (started) { _rkSeasonCache.at = 0; _rkSeasonGen++; _rkSeasonInFlight = null; }   // 刪到一半失敗也清（上一季快取不可指向已刪的賽季）\n          }\n          try {\n            await db.collection(RK_CFG_COLL).updateOne({ _id: 'main' }, { $push: { deletedSeasons: { $each: [{ id: s._id, name: s.name, startAt: s.startAt, endAt: s.endAt,\n              settled: s.settled === true, at: now, by: adm.email || null, counts }], $slice: -50 } } }, { upsert: true });\n          } catch (e) { console.warn('[ranked] 刪除紀錄寫入失敗（賽季已刪除）:', e && e.message); }\n          return res.json({ rankedApi: 1, ok: true, counts });\n        }\n        // <<< v201-ranked-season-delete\n        if (b.action === 'rename') {\n",
   "        }\n        if (b.action === 'rename') {\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.712';\n",
   " */\nexport const VERSION = '6.711';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.712\n",
   "6.711\n"
  ]
 ]
};

export function revertV6712IfPresent(path, source) {
  let text = revertV6713IfPresent(path, normEol(String(source)));
  const pairs = V6712_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6712 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
