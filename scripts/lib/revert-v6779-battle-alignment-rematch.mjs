// v6.779 還原表：按 v6.778 的 Git blob 逐段比對，還原後逐字驗證。
import assert from 'node:assert/strict';
import { revertV6780IfPresent } from './revert-v6780-tourn-deck-room-label.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6779_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "PTCG 後台 v2.10",
  "pairs": [
   [
    "<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.10</title>\n<!-- v2.09 內容安全規則（第一步）：只准連本站、Firebase、Google 登入與卡圖來源；行內程式照舊允許（後台大量使用 onclick）。\n     新增外部來源時要在這裡加，否則會被瀏覽器擋掉。 -->\n",
    "<meta charset=\"UTF-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n<title>PTCG 後台 v2.09</title>\n<!-- v2.09 內容安全規則（第一步）：只准連本站、Firebase、Google 登入與卡圖來源；行內程式照舊允許（後台大量使用 onclick）。\n     新增外部來源時要在這裡加，否則會被瀏覽器擋掉。 -->\n"
   ],
   [
    "<div id=\"app-section\" style=\"display:none;\">\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.10</span></h1>\n    <div class=\"header-actions\">\n      <span class=\"my-email\" id=\"my-email\"></span>\n",
    "<div id=\"app-section\" style=\"display:none;\">\n  <header>\n    <h1>PTCG 後台 <span class=\"small\">v2.09</span></h1>\n    <div class=\"header-actions\">\n      <span class=\"my-email\" id=\"my-email\"></span>\n"
   ],
   [
    "  ['baseGain','定級後：贏同分的對手加幾分（跟打過幾場無關）',5,100,1], ['loseGain','定級後：輸同分的對手扣幾分（比上面少 ⇒ 整體分數會慢慢變高；只影響之後結束的對局）',5,100,1], ['gapWeight','定級後：分差的影響（%；100＝高分打低分贏很少輸很多，0＝完全不看分差）',0,100,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['repeatMinutes','同一對手：限制分鐘數（0 只避開上一場）',0,60,1],\n  ['repeatLimit','同一對手：期間最多交手場數（上一場對手一律避開）',1,10,1],\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n",
    "  ['baseGain','定級後：贏同分的對手加幾分（跟打過幾場無關）',5,100,1], ['loseGain','定級後：輸同分的對手扣幾分（比上面少 ⇒ 整體分數會慢慢變高；只影響之後結束的對局）',5,100,1], ['gapWeight','定級後：分差的影響（%；100＝高分打低分贏很少輸很多，0＝完全不看分差）',0,100,1], ['matchRange','配對：初始分數差',10,2000,1], ['matchRangeStep','配對：每 15 秒放寬',0,1000,1],\n  ['matchRangeMax','配對：最大分數差',10,5000,1],\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n"
   ],
   [
    "  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','baseGain','loseGain','gapWeight','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','repeatMinutes','repeatLimit','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n  ['時間', ['clockEnabled','clockMinutes','idleMinutes','setupMinutes','setupBothMinutes']],\n  ['錦標賽獎勵', ['tournRewardEnabled','rewardSiteChampion','rewardSiteRunnerUp','rewardSiteTop4','rewardCommChampion','rewardCommRunnerUp','rewardCommTop4','rewardMinPlayersSite','rewardMinPlayersComm','rewardSeasonCap']],\n",
    "  ['計分', ['placementGames','dailyScoredCap','pairDailyScoredCap','dayResetHour','baseGain','loseGain','gapWeight','seasonResetRatio','leaderboardSize','boardMinGames','keepPrevSeasonFrames']],\n  ['太久沒打', ['decayEnabled','decayFloor','decayGraceDays','decayPerDay','boardIdleDays']],\n  ['配對', ['matchRange','matchRangeStep','matchRangeMax','blockSameIp','showOppTier','showOppRating','fleeCooldownSec']],\n  ['時間', ['clockEnabled','clockMinutes','idleMinutes','setupMinutes','setupBothMinutes']],\n  ['錦標賽獎勵', ['tournRewardEnabled','rewardSiteChampion','rewardSiteRunnerUp','rewardSiteTop4','rewardCommChampion','rewardCommRunnerUp','rewardCommTop4','rewardMinPlayersSite','rewardMinPlayersComm','rewardSeasonCap']],\n"
   ],
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.779';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.778';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "v243-ranked-repeat",
  "pairs": [
   [
    "      matchRangeStep: 50,             // 每等 15 秒放寬\n      matchRangeMax: 400,\n      // >>> v243-ranked-repeat\n      repeatMinutes: 0,              // 滾動時間窗，0 只避開上一場對手\n      repeatLimit: 1,                 // 時間窗內同一組最多交手幾場\n      // <<< v243-ranked-repeat\n      blockSameIp: true,              // 同 IP 不配對\n      reportButton: false,            // 「回報問題」按鈕（預設關）\n",
    "      matchRangeStep: 50,             // 每等 15 秒放寬\n      matchRangeMax: 400,\n      blockSameIp: true,              // 同 IP 不配對\n      reportButton: false,            // 「回報問題」按鈕（預設關）\n"
   ],
   [
    "      out.blockSameIp = r.blockSameIp === undefined ? D.blockSameIp : r.blockSameIp === true;\n      out.reportButton = r.reportButton === true;\n      out.repeatMinutes = _rkClampInt(r.repeatMinutes, 0, 60, D.repeatMinutes);\n      out.repeatLimit = _rkClampInt(r.repeatLimit, 1, 10, D.repeatLimit);\n      out.fleeCooldownSec = _rkClampInt(r.fleeCooldownSec, 0, 3600, D.fleeCooldownSec);\n      out.saveReplays = r.saveReplays !== false;\n",
    "      out.blockSameIp = r.blockSameIp === undefined ? D.blockSameIp : r.blockSameIp === true;\n      out.reportButton = r.reportButton === true;\n      out.fleeCooldownSec = _rkClampInt(r.fleeCooldownSec, 0, 3600, D.fleeCooldownSec);\n      out.saveReplays = r.saveReplays !== false;\n"
   ],
   [
    "    const _rkDayEnd = (ms, resetHour) => { const off = (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000; return (Math.floor((ms + off) / 86400000) + 1) * 86400000 - off; };\n    const _rkDayKey = (ms, resetHour) => new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000).toISOString().slice(0, 10);\n    // >>> v243-ranked-repeat\n    // 只在既有的玩家 CAS 寫入追加本場，永久的結算計畫不複製交手歷史。\n    // 版本不符或已套用的重試不會再追加。只留最後 120 場，時間窗在配對當下判定。\n    function _rkPlayerUpdate(m, i, set) {\n      const opponent = i === 0 ? m.b : m.a;\n      if (!opponent || set.lastMatch !== m._id) return { $set: set };\n      return { $set: set, $push: { recentOpponents: { $each: [[opponent, set.lastPlayedAt]], $slice: -120 } } };\n    }\n    // <<< v243-ranked-repeat\n    function _rkNewPlayer(season, email, nowMs, seed) {\n      const doc = { _id: _rkPlayerId(season._id, email), seasonId: season._id, email, rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol,\n",
    "    const _rkDayEnd = (ms, resetHour) => { const off = (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000; return (Math.floor((ms + off) / 86400000) + 1) * 86400000 - off; };\n    const _rkDayKey = (ms, resetHour) => new Date(ms + (RK_TZ_OFFSET_MIN - (resetHour || 0) * 60) * 60000).toISOString().slice(0, 10);\n    function _rkNewPlayer(season, email, nowMs, seed) {\n      const doc = { _id: _rkPlayerId(season._id, email), seasonId: season._id, email, rating: RK_INIT.rating, rd: RK_INIT.rd, vol: RK_INIT.vol,\n"
   ],
   [
    "        const pl = m.plan[i];\n        _rkPeakMark(pl.pid, pl.set);   // ⭐v2.23\n        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, _rkPlayerUpdate(m, i, pl.set));\n        if (!r || !r.matchedCount) {\n          const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid }, { projection: { lastMatch: 1, ver: 1 } });\n",
    "        const pl = m.plan[i];\n        _rkPeakMark(pl.pid, pl.set);   // ⭐v2.23\n        const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: pl.fromVer }, { $set: pl.set });\n        if (!r || !r.matchedCount) {\n          const cur = await db.collection(RK_PLAYER_COLL).findOne({ _id: pl.pid }, { projection: { lastMatch: 1, ver: 1 } });\n"
   ],
   [
    "        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {\n          _rkPeakMark(pl.pid, pl.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, _rkPlayerUpdate(m, i, { ...pl.set, ..._rkMarkSet(cur, mark) }));\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        } else if (!done) {\n",
    "        if (!done && want && Array.isArray(m.plan) && pl.set && curVer === (pl.fromVer == null ? null : pl.fromVer)) {\n          _rkPeakMark(pl.pid, pl.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: curVer }, { $set: { ...pl.set, ..._rkMarkSet(cur, mark) } });\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        } else if (!done) {\n"
   ],
   [
    "          if (dx.inexact) inexact[i === 0 ? 'a' : 'b'] = dx.inexact;\n          _rkPeakMark(pl.pid, dx.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, _rkPlayerUpdate(m, i, dx.set));\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        }\n",
    "          if (dx.inexact) inexact[i === 0 ? 'a' : 'b'] = dx.inexact;\n          _rkPeakMark(pl.pid, dx.set);\n          const r = await db.collection(RK_PLAYER_COLL).updateOne({ _id: pl.pid, ver: Number.isInteger(cur.ver) ? cur.ver : null }, { $set: dx.set });\n          if (!r || !r.matchedCount) return { ok: false, error: '玩家資料在處置期間有變動，請重試' };\n        }\n"
   ],
   [
    "      return Math.min(cfg.matchRangeMax, cfg.matchRange + steps * cfg.matchRangeStep);\n    }\n    // >>> v243-ranked-repeat\n    // 預設只比較上一人。管理員開啟時間窗時，才把排隊快照整理成查表，\n    // 即使等候中改設定也不重讀資料。陣列以結算順序存，從最新一場往前找。\n    function _rqRepeatBlocked(cfg, entry, opponent, now) {\n      const rows = entry.recentOpponents;\n      if (!rows?.length) return false;\n      if (rows[rows.length - 1]?.[0] === opponent) return true;\n      if (!cfg.repeatMinutes) return false;\n      if (!entry.repeatTimes) {\n        const times = new Map();\n        for (let i = rows.length - 1; i >= 0; i--) {\n          const row = rows[i];\n          if (!Array.isArray(row) || typeof row[0] !== 'string' || !Number.isFinite(row[1])) continue;\n          if (!times.has(row[0])) times.set(row[0], []);\n          times.get(row[0]).push(row[1]);\n        }\n        entry.repeatTimes = times;\n      }\n      const at = entry.repeatTimes.get(opponent)?.[cfg.repeatLimit - 1];\n      return at > now - cfg.repeatMinutes * 60000;\n    }\n    // <<< v243-ranked-repeat\n    /** 這兩個人可不可以配：分數差在任一方目前的範圍內、不同 email、同 IP 擋（設定開啟時）、同一賽季。 */\n    function _rqCanPair(cfg, x, y, now) {\n",
    "      return Math.min(cfg.matchRangeMax, cfg.matchRange + steps * cfg.matchRangeStep);\n    }\n    /** 這兩個人可不可以配：分數差在任一方目前的範圍內、不同 email、同 IP 擋（設定開啟時）、同一賽季。 */\n    function _rqCanPair(cfg, x, y, now) {\n"
   ],
   [
    "      if (diff > Math.max(_rqRange(cfg, x, now), _rqRange(cfg, y, now))) return false;\n      // ⭐v2.30 同一組對手今天的計分場數已經打滿 ⇒ 不再配在一起（配了也不計分）\n      if (_rqRepeatBlocked(cfg, x, y.email, now) || _rqRepeatBlocked(cfg, y, x.email, now)) return false;\n      const full = (e) => !!e.full && e.full.keys.length > 0 && e.full.until > now;\n      if (!full(x) && !full(y)) return true;\n",
    "      if (diff > Math.max(_rqRange(cfg, x, now), _rqRange(cfg, y, now))) return false;\n      // ⭐v2.30 同一組對手今天的計分場數已經打滿 ⇒ 不再配在一起（配了也不計分）\n      const full = (e) => !!e.full && e.full.keys.length > 0 && e.full.until > now;\n      if (!full(x) && !full(y)) return true;\n"
   ],
   [
    "        // 結算完才讀分數與場數（補算後的最新值）\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1, holds: 1, daily: 1, recentOpponents: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        // ⭐v2.30 今天的計分場數已經打滿 ⇒ 不能再排（以前照樣配對，結果連對手那一場都不計分）\n",
    "        // 結算完才讀分數與場數（補算後的最新值）\n        const p = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) },\n          { projection: { rating: 1, games: 1, banned: 1, holds: 1, daily: 1 } });\n        if (p && p.banned === true) return _rqErr(res, 403, 'ranked-banned', '這個帳號目前不能參加積分賽');\n        // ⭐v2.30 今天的計分場數已經打滿 ⇒ 不能再排（以前照樣配對，結果連對手那一場都不計分）\n"
   ],
   [
    "        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid: f.cid, fn: f.n,\n          recentOpponents: p && Array.isArray(p.recentOpponents) ? p.recentOpponents : null,\n          full: _daily ? { until: _rkDayEnd(now2, cfg.dayResetHour), keys: Object.keys(_daily.pairs || {}).filter((k) => _daily.pairs[k] >= cfg.pairDailyScoredCap) } : null };   // ⭐v2.30 今天已經打滿計分場數的對手\n        _rqQueue.set(me.uid, ent);\n",
    "        const rating = p && Number.isFinite(p.rating) ? p.rating : _seedRating;\n        const ent = { uid: me.uid, email: me.email, nick: _cmNick(body.name), joinedAt: now2, lastSeen: now2, rating, games: (p && p.games) || 0, ip: _rqIp(req), seasonId: season._id, deck: _rqDeckSig(entries), cid: f.cid, fn: f.n,\n          full: _daily ? { until: _rkDayEnd(now2, cfg.dayResetHour), keys: Object.keys(_daily.pairs || {}).filter((k) => _daily.pairs[k] >= cfg.pairDailyScoredCap) } : null };   // ⭐v2.30 今天已經打滿計分場數的對手\n        _rqQueue.set(me.uid, ent);\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "⭐v6.779 賽事、排行、戰績",
  "pairs": [
   [
    "\n{#if isTournament && tStep !== 'playing'}\n  <main class=\"lobby tourn-lobby\" class:be-hub={tStep !== 'waiting'}>\n    <!-- ⭐v6.507 全站頁首統一：「← 回到首頁」拿掉（手機底部導覽列／網頁版頂端列都有首頁）；\n         「已登入：email 登出」改成卡片底部的帳號列（等待進場、未登入時不顯示，與原本一樣） -->\n",
    "\n{#if isTournament && tStep !== 'playing'}\n  <main class=\"lobby tourn-lobby\">\n    <!-- ⭐v6.507 全站頁首統一：「← 回到首頁」拿掉（手機底部導覽列／網頁版頂端列都有首頁）；\n         「已登入：email 登出」改成卡片底部的帳號列（等待進場、未登入時不顯示，與原本一樣） -->\n"
   ],
   [
    "      </div>\n    {:else}\n      <!-- ⭐v6.779 賽事、排行、戰績共用同一列，換分頁時保留選擇與位置。 -->\n      <DeckBar deck={tDeckObj ?? null} {decks} presets={PRESET_DECKS} loading={authInitializing} random={false} issues={tDeckIssues} options={FIRST_PREF_TOURN} pref={tCoinPref} disabled={tBusy} onpick={pickMyDeck} onpref={(v) => { tCoinPref = v; }} />\n      <div class=\"tourn-tabs\" role=\"tablist\">\n        <button class=\"tourn-tab\" class:active={tTab === 'events'} role=\"tab\" aria-selected={tTab === 'events'} onclick={() => tSwitchTab('events')}>🏆 賽事</button>\n",
    "      </div>\n    {:else}\n      <!-- ⭐v6.778 我的牌組：電腦在最上面，手機在聊天室與進行中的賽事後面（同一個元件，由 CSS 只顯示其中一個） -->\n      {#if tTab === 'events'}<div class=\"be-w\"><DeckBar deck={tDeckObj ?? null} {decks} presets={PRESET_DECKS} loading={authInitializing} random={false} issues={tDeckIssues} options={FIRST_PREF_TOURN} pref={tCoinPref} disabled={tBusy} onpick={pickMyDeck} onpref={(v) => { tCoinPref = v; }} /></div>{/if}\n      <div class=\"tourn-tabs\" role=\"tablist\">\n        <button class=\"tourn-tab\" class:active={tTab === 'events'} role=\"tab\" aria-selected={tTab === 'events'} onclick={() => tSwitchTab('events')}>🏆 賽事</button>\n"
   ],
   [
    "      {/if}\n      <!-- v5.620：報名中／籌備中的賽事（下一場、下下場…）排在進行中賽事與觀戰之下 -->\n      {#each tUpcomingEvents as ev (ev._id)}{@render eventCard(ev)}{/each}\n      <!-- v5.652 名人堂分兩段下拉：網站賽（在前、預設展開「直接呈現」）與社群自辦賽（在後、預設收摺「點選才看」）。\n",
    "      {/if}\n      <!-- v5.620：報名中／籌備中的賽事（下一場、下下場…）排在進行中賽事與觀戰之下 -->\n      <div class=\"be-n\"><DeckBar deck={tDeckObj ?? null} {decks} presets={PRESET_DECKS} loading={authInitializing} random={false} issues={tDeckIssues} options={FIRST_PREF_TOURN} pref={tCoinPref} disabled={tBusy} onpick={pickMyDeck} onpref={(v) => { tCoinPref = v; }} /></div>\n      {#each tUpcomingEvents as ev (ev._id)}{@render eventCard(ev)}{/each}\n      <!-- v5.652 名人堂分兩段下拉：網站賽（在前、預設展開「直接呈現」）與社群自辦賽（在後、預設收摺「點選才看」）。\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "{#snippet seasonChips()}",
  "pairs": [
   [
    "</svelte:head>\n\n<main class=\"rk-page be-hub\" class:wide>\n  <BattleTabs active=\"ranked\" />\n  {#snippet seasonChips()}\n    <div class=\"chips\">\n      {#if status?.season || board?.season}<span class=\"chip\">{(status?.season ?? board?.season)?.name}</span>{/if}\n      {#if status}\n",
    "</svelte:head>\n\n<main class=\"rk-page\" class:wide>\n  <BattleTabs active=\"ranked\" />\n  <div class=\"chips\">\n      {#if status?.season || board?.season}<span class=\"chip\">{(status?.season ?? board?.season)?.name}</span>{/if}\n      {#if status}\n"
   ],
   [
    "        {:else}<span class=\"chip\">休息中（開放時段 {rankedWindowText(status.windows)}）</span>{/if}\n      {/if}\n    </div>\n  {/snippet}\n  {#if loading || offline || !visible || !casualMatchAvailable() || !status?.visible}\n    {@render seasonChips()}\n  {/if}\n\n  {#if loading}\n",
    "        {:else}<span class=\"chip\">休息中（開放時段 {rankedWindowText(status.windows)}）</span>{/if}\n      {/if}\n  </div>\n\n  {#if loading}\n"
   ],
   [
    "      {#if casualMatchAvailable()}\n        <div class=\"c-match\">\n          {#if status?.visible}<RankedMatchPanel {status} {uid} onrecheck={recheck} {seasonChips} />\n          {:else if !status}<section class=\"card\"><p class=\"rk-muted\">暫時讀不到積分賽的狀態。</p><button type=\"button\" class=\"rk-retry\" onclick={() => { void recheck(); }}>重新讀取</button></section>{/if}\n        </div>\n",
    "      {#if casualMatchAvailable()}\n        <div class=\"c-match\">\n          {#if status?.visible}<RankedMatchPanel {status} {uid} onrecheck={recheck} />\n          {:else if !status}<section class=\"card\"><p class=\"rk-muted\">暫時讀不到積分賽的狀態。</p><button type=\"button\" class=\"rk-retry\" onclick={() => { void recheck(); }}>重新讀取</button></section>{/if}\n        </div>\n"
   ],
   [
    "\n<style>\n  .rk-page { color: var(--ui-text); }\n  .rk-muted { color: var(--ui-text-muted); margin: 4px 0; }\n  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; margin-right: 6px; border-radius: 999px; border: 1px solid var(--ui-border); background: var(--ui-bg-elev); font-size: 13px; color: var(--ui-text-muted); max-width: 100%; overflow-wrap: anywhere; }\n  .chip.open { color: var(--ui-accent); border-color: var(--ui-accent); font-weight: 600; }\n  .chips { display: flex; flex-wrap: wrap; gap: 6px 8px; margin: 0 0 12px; }\n  .chips:empty { display: none; }\n  .chips .chip { margin: 0; min-height: 32px; box-sizing: border-box; }\n  .grid.wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; align-items: start; }\n",
    "\n<style>\n  .rk-page { max-width: 1200px; margin: 0 auto; padding: calc(16px + var(--safe-top, 0px)) 12px 24px; color: var(--ui-text); }\n  .rk-page.wide { padding: 24px 24px 40px; }\n  .rk-muted { color: var(--ui-text-muted); margin: 4px 0; }\n  .chip { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; margin-right: 6px; border-radius: 999px; border: 1px solid var(--ui-border); background: var(--ui-bg-elev); font-size: 13px; color: var(--ui-text-muted); max-width: 100%; overflow-wrap: anywhere; }\n  .chip.open { color: var(--ui-accent); border-color: var(--ui-accent); font-weight: 600; }\n  .chips { display: flex; flex-wrap: wrap; gap: 6px 8px; margin: 0 0 12px; }\n  .chips .chip { margin: 0; min-height: 32px; box-sizing: border-box; }\n  .grid.wide { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0 16px; align-items: start; }\n"
   ]
  ]
 },
 "src/lib/battle-entry/BattleHubCss.svelte": {
  "marker": "  :global(html:not([data-battle-view]) body .be-hub .replay-actions button) { min-height: 40px; }\n\n  /* 錦標賽頁的卡片、分頁、聊天室：跟另外兩個分頁同一套顏色與圓角 */\n  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby :is(.tourn-event, .tourn-chat, .tourn-bracket, .tourn-hof)) { background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; }\n",
  "pairs": [
   [
    "  :global(html:not([data-battle-view]) body .be-hub .replay-actions button) { min-height: 40px; }\n\n  /* 錦標賽頁的卡片、分頁、聊天室：跟另外兩個分頁同一套顏色與圓角 */\n  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby :is(.tourn-event, .tourn-chat, .tourn-bracket, .tourn-hof)) { background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; }\n",
    "  :global(html:not([data-battle-view]) body .be-hub .replay-actions button) { min-height: 40px; }\n\n  /* 錦標賽頁：牌組列電腦放最上面、手機放在可報名的賽事前面 */\n  :global(html:not([data-ui-wide]) .tourn-lobby .be-w), :global(html[data-ui-wide] .tourn-lobby .be-n) { display: none; }\n\n  /* 錦標賽頁的卡片、分頁、聊天室：跟另外兩個分頁同一套顏色與圓角 */\n  :global(html:not([data-battle-view]) body main.lobby.tourn-lobby.tourn-lobby.tourn-lobby :is(.tourn-event, .tourn-chat, .tourn-bracket, .tourn-hof)) { background: var(--ui-bg-elev); border: 1px solid var(--ui-border); border-radius: 14px; }\n"
   ]
  ]
 },
 "src/lib/battle-entry/BattleTabs.svelte": {
  "marker": "⭐v6.779 由分頁列",
  "pairs": [
   [
    "\n<style>\n  /* ⭐v6.779 由分頁列統一大廳外框，保留桌面捲軸空間，避免短頁和長頁切換時橫移。 */\n  :global(html:not([data-battle-view]):has(main > .bt)) { scrollbar-gutter: stable; }\n  :global(html:not([data-battle-view]) body main.be-hub) {\n    box-sizing: border-box;\n    max-width: 1248px !important; /* 蓋過 LobbyUnify 的 1200px，扣除兩側內距後內容仍有 1200px。 */\n    margin: 0 auto !important;\n    padding: 24px 24px 40px;\n  }\n  :global(html:not([data-battle-view]):not([data-ui-wide]) body main.be-hub) {\n    padding: calc(12px + var(--safe-top, 0px)) 12px 24px !important;\n  }\n  .bt { margin: 0 0 16px; font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }\n  .bt-top { display: none; }\n",
    "\n<style>\n  .bt { margin: 0 0 16px; font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }\n  .bt-top { display: none; }\n"
   ]
  ]
 },
 "src/lib/battle-entry/DeckBar.svelte": {
  "marker": "grid-template-columns: 184px 108px",
  "pairs": [
   [
    "  .db-st { flex: none; color: var(--ui-link); font-size: 14px; font-weight: 700; }\n  .db-st.bad { color: var(--ui-danger); }\n  .db-act { display: grid; grid-template-columns: 184px 108px; gap: 12px; }\n  .db-pop { position: relative; min-width: 0; }\n  .db-b { width: 100%; min-height: 44px; padding: 8px 14px; border: 1px solid var(--ui-border); border-radius: 11px; background: var(--ui-bg); color: var(--ui-text); font: inherit; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; }\n",
    "  .db-st { flex: none; color: var(--ui-link); font-size: 14px; font-weight: 700; }\n  .db-st.bad { color: var(--ui-danger); }\n  .db-act { display: flex; gap: 12px; }\n  .db-pop { position: relative; min-width: 0; }\n  .db-b { width: 100%; min-height: 44px; padding: 8px 14px; border: 1px solid var(--ui-border); border-radius: 11px; background: var(--ui-bg); color: var(--ui-text); font: inherit; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; }\n"
   ],
   [
    "  .db-iss { flex-basis: 100%; margin: 0; padding-left: 1.3em; color: var(--ui-danger); font-size: 13px; }\n  :global(html:not([data-ui-wide])) .db { margin-bottom: 10px; padding: 10px 12px; }\n  @media (max-width: 699px) {\n    .db-deck { flex-basis: 100%; display: grid; grid-template-columns: 46px minmax(0, 1fr); grid-template-rows: 42px 18px; gap: 4px 12px; }\n    .db-deck > :global(.dt) { grid-row: 1 / 3; }\n    .db-st { grid-column: 2; }\n    .db-t { flex: 1; }\n    .db-t b { font-size: 17px; }\n    .db-st { font-size: 13px; }\n    .db-act { flex: 1 1 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }\n    .db-b { padding-inline: 4px; }\n    .db-act > :last-child { order: -1; }\n    .db-w { display: none; } .db-n { display: inline; }\n    .db-pref { width: min(440px, calc(100vw - 56px)); }\n  }\n</style>\n",
    "  .db-iss { flex-basis: 100%; margin: 0; padding-left: 1.3em; color: var(--ui-danger); font-size: 13px; }\n  :global(html:not([data-ui-wide])) .db { margin-bottom: 10px; padding: 10px 12px; }\n  @media (max-width: 599px) {\n    .db-deck { flex-basis: 100%; flex-wrap: wrap; gap: 4px 12px; }\n    .db-t { flex: 1; }\n    .db-t b { font-size: 17px; }\n    .db-st { flex-basis: 100%; font-size: 13px; }\n    .db-act { flex: 1 1 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }\n    .db-act > :last-child { order: -1; }\n    .db-w { display: none; } .db-n { display: inline; }\n    .db-pref { width: calc(100vw - 48px); }\n  }\n</style>\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "seasonChips:",
  "pairs": [
   [
    "\n  // uid：登入的帳號（沒登入／匿名 ⇒ 空字串）；onrecheck：只重讀狀態（開放時間到了）\n  let { status, uid, onrecheck, seasonChips }: {\n    status: RankedStatus; uid: string; onrecheck: () => Promise<void>; seasonChips: import('svelte').Snippet;\n  } = $props();\n  const back = $derived(uid && RANKED_ROOM_RE.test(status.unfinished ?? '') ? status.unfinished! : '');   // ⭐v6.764（站長 2026-12-25）正在對戰中 ⇒ 不顯示配對表單，直接給「回到對戰」（換裝置、過了開放時段都一樣）\n  const usable = $derived(!!uid && !!status.season && status.open === true);\n",
    "\n  // uid：登入的帳號（沒登入／匿名 ⇒ 空字串）；onrecheck：只重讀狀態（開放時間到了）\n  let { status, uid, onrecheck }: { status: RankedStatus; uid: string; onrecheck: () => Promise<void> } = $props();\n  const back = $derived(uid && RANKED_ROOM_RE.test(status.unfinished ?? '') ? status.unfinished! : '');   // ⭐v6.764（站長 2026-12-25）正在對戰中 ⇒ 不顯示配對表單，直接給「回到對戰」（換裝置、過了開放時段都一樣）\n  const usable = $derived(!!uid && !!status.season && status.open === true);\n"
   ],
   [
    "{/if}\n\n<section class=\"mt\" class:idle={usable && !back && !m.view && !m.entered} aria-label=\"積分賽配對\" onfocusin={(e) => { if (decks && !(e.target as Element).closest('.mt-season')) void pullDecks(); }} onpointerdown={(e) => { if (decks && !(e.target as Element).closest('.mt-season')) void pullDecks(); }}>\n  <h2><span aria-hidden=\"true\">🎖️</span> 積分賽配對 <small>標準賽{#if status.clockMin}・每人每場 {status.clockMin} 分鐘{/if}</small></h2>\n  <div class=\"mt-season\">{@render seasonChips()}</div>\n  {#if m.entered}\n    <div class=\"srch\" role=\"status\"><div class=\"ring\" aria-hidden=\"true\"></div><b>雙方都接受了</b><p class=\"hint\">正在進入對戰…</p></div>\n",
    "{/if}\n\n<section class=\"mt\" class:idle={usable && !back && !m.view && !m.entered} aria-label=\"積分賽配對\" onfocusin={() => { if (decks) void pullDecks(); }} onpointerdown={() => { if (decks) void pullDecks(); }}>\n  <h2><span aria-hidden=\"true\">🎖️</span> 積分賽配對 <small>標準賽{#if status.clockMin}・每人每場 {status.clockMin} 分鐘{/if}</small></h2>\n  {#if m.entered}\n    <div class=\"srch\" role=\"status\"><div class=\"ring\" aria-hidden=\"true\"></div><b>雙方都接受了</b><p class=\"hint\">正在進入對戰…</p></div>\n"
   ],
   [
    "  .mt.idle { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 16px 20px; background: var(--ui-accent-soft); }\n  .mt.idle h2 { flex: 1 1 auto; margin: 0; font-size: 19px; }\n  .mt-season { min-width: 0; max-width: 100%; }\n  .mt.idle .mt-season :global(.chips) { margin: 0; }\n  @media (max-width: 599px) { .mt-season { flex-basis: 100%; } }\n  .mt.idle > .go { flex: 0 1 240px; width: auto; margin: 0; }\n  .mt.idle > :is(.hint, .err, .uf, .two) { flex-basis: 100%; margin-top: 0; }\n",
    "  .mt.idle { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 16px 20px; background: var(--ui-accent-soft); }\n  .mt.idle h2 { flex: 1 1 auto; margin: 0; font-size: 19px; }\n  .mt.idle > .go { flex: 0 1 240px; width: auto; margin: 0; }\n  .mt.idle > :is(.hint, .err, .uf, .two) { flex-basis: 100%; margin-top: 0; }\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "6.779",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.779';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.778';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.779",
  "pairs": [
   [
    "6.779\n",
    "6.778\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "v6.779",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.779</span> <b>對戰分頁位置統一，積分賽避開上一場對手</b><br>切換分頁時，牌組和按鈕位置保持一致。</summary>\n        <div class=\"log-body\"><p>手機與電腦的對戰、積分賽、錦標賽分頁和牌組列對齊。積分賽下一場會避開上一位對手，排隊人數少時可能需要多等一會。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.778</span> <b>對戰、積分賽、錦標賽合成一個入口</b><br></summary>\n        <div class=\"log-body\">選單只剩一個「對戰」，進去後用上方的分頁切換積分賽和錦標賽。牌組選一次，三個分頁共用，下次也會記得。名稱統一用玩家檔案設定的名稱。</div>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.778</span> <b>對戰、積分賽、錦標賽合成一個入口</b><br></summary>\n        <div class=\"log-body\">選單只剩一個「對戰」，進去後用上方的分頁切換積分賽和錦標賽。牌組選一次，三個分頁共用，下次也會記得。名稱統一用玩家檔案設定的名稱。</div>\n"
   ],
   [
    "        <div class=\"log-body\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n      </details>\n      <details data-ver=\"v6.766\">\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n      </details>\n      <details data-ver=\"v6.765\">\n",
    "        <div class=\"log-body\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.766</span> <b>積分賽加減分調整：打再多場，每場的加減都一樣</b><br></summary>\n        <div class=\"log-body\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n      </details>\n      <details data-ver=\"v6.765\">\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
    "        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n      </details>\n      <details data-ver=\"v6.739\">\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n",
  "pairs": [
   [
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n",
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.737</span> <b>修正牌組公佈欄明細的說明有長網址時，視窗可以左右滑</b><br>牌組公佈欄明細視窗裡的長網址會自動換行。</summary>\n        <div class=\"log-body\"><ul><li>🔗 牌組說明裡有很長的網址時會自動換行，明細視窗不會再被撐寬、也不會左右滑動。</li></ul></div>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n<div class=\"log-body\" data-ver=\"v6.764\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n<div class=\"log-body\" data-ver=\"v6.764\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n<div class=\"log-body\" data-ver=\"v6.764\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
    "<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.739\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
   ]
  ]
 }
};

export function revertV6779IfPresent(path, source) {
  const edit = V6779_EDITS[path];
  let text = revertV6780IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6779 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
