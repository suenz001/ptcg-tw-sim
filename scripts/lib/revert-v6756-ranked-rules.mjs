// v6.756 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.755）。
//   歷史守衛的還原鏈由新到舊：revert-v6754 先呼叫本檔，把 v6.756 的改動退回 v6.755。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6757IfPresent } from './revert-v6757-replay-deckstats.mjs';

export const V6756_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n",
  "pairs": [
   [
    "\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['idleMinutes','輪到自己時最多可以不動幾分鐘，超過自動判負（只影響之後配對的對局）',1,5,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n",
    "\n  ['fleeCooldownSec','雙方都接受後沒開打就離開 ⇒ 幾秒後才能再排（0＝不罰；要開請先把最低版本設成 6.752 以上）',0,3600,1],\n  ['clockMinutes','個人計時：每人每場總額度（分鐘；只影響之後配對的對局）',1,120,1],\n"
   ],
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.756';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.755';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n      const STAT_EVERY = 20;              // 每幾輪印一次統計（30 秒 × 20 ＝ 10 分鐘）\n      // ⭐v2.27 積分賽房用配對當下記下的統一時間（房主拉的、舊版網頁寫的都不算）；不是積分賽房、或重啟後名單還沒載入 ⇒ 照舊用房間的設定\n      const idleSecOf = (r) => { try { const f = app.locals && app.locals.ptcgRankedIdleSec; return (typeof f === 'function' && f(r._id, r.createdAt)) || r.idleTimeoutSec; } catch (_e) { return r.idleTimeoutSec; } };\n      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;\n",
  "pairs": [
   [
    "\n      const STAT_EVERY = 20;              // 每幾輪印一次統計（30 秒 × 20 ＝ 10 分鐘）\n      // ⭐v2.27 積分賽房用配對當下記下的統一時間（房主拉的、舊版網頁寫的都不算）；不是積分賽房、或重啟後名單還沒載入 ⇒ 照舊用房間的設定\n      const idleSecOf = (r) => { try { const f = app.locals && app.locals.ptcgRankedIdleSec; return (typeof f === 'function' && f(r._id, r.createdAt)) || r.idleTimeoutSec; } catch (_e) { return r.idleTimeoutSec; } };\n      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;\n",
    "\n      const STAT_EVERY = 20;              // 每幾輪印一次統計（30 秒 × 20 ＝ 10 分鐘）\n      let tickNo = 0, statLockSkip = 0, statJudged = 0, statCasMiss = 0;\n"
   ],
   [
    "\n            { status: 'playing' },\n            { projection: { _id: 1, _version: 1, updatedAt: 1, idleTimeoutSec: 1, createdAt: 1 } }\n          ).limit(SCAN_CAP).toArray();\n",
    "\n            { status: 'playing' },\n            { projection: { _id: 1, _version: 1, updatedAt: 1, idleTimeoutSec: 1 } }\n          ).limit(SCAN_CAP).toArray();\n"
   ],
   [
    "\n            if (!ent || ent.ver !== r._version) continue;              // 這一輪中途又被寫了 ⇒ 下一輪再說\n            if (!casualIdleDue(ent, idleSecOf(r), now, GRACE_MS)) continue;\n            due++;\n",
    "\n            if (!ent || ent.ver !== r._version) continue;              // 這一輪中途又被寫了 ⇒ 下一輪再說\n            if (!casualIdleDue(ent, r.idleTimeoutSec, now, GRACE_MS)) continue;\n            due++;\n"
   ],
   [
    "\n              { _id: r._id },\n              { projection: { _id: 1, gameState: 1, _version: 1, status: 1, idleTimeoutSec: 1, createdAt: 1 } }\n            );\n",
    "\n              { _id: r._id },\n              { projection: { _id: 1, gameState: 1, _version: 1, status: 1, idleTimeoutSec: 1 } }\n            );\n"
   ],
   [
    "\n            if (actor !== 0 && actor !== 1) continue;\n            const sec = Math.min(300, Math.max(60, Number(idleSecOf(room)) || 180));\n            const winSeat = (1 - actor);\n",
    "\n            if (actor !== 0 && actor !== 1) continue;\n            const sec = Math.min(300, Math.max(60, Number(room.idleTimeoutSec) || 180));\n            const winSeat = (1 - actor);\n"
   ],
   [
    "\n      rewardSeasonCap: 200,           // 每人每季獎勵上限\n      idleMinutes: 3,                 // ⭐v2.27（站長 2026-12-23）輪到自己時最多可以不動幾分鐘，超過就判負；全站統一（以前用房主自己的設定，每場不同）；配對當下記在配對上\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n",
    "\n      rewardSeasonCap: 200,           // 每人每季獎勵上限\n      clockMinutes: 15,               // ⭐v2.17 每人每場的總額度（分鐘）；配對當下記在配對上，之後改設定不影響進行中的對局\n"
   ],
   [
    "\n      out.clockMinutes = _rkClampInt(r.clockMinutes, 1, 120, D.clockMinutes);\n      out.idleMinutes = _rkClampInt(r.idleMinutes, 1, 5, D.idleMinutes);   // ⭐v2.27\n      return out;\n",
    "\n      out.clockMinutes = _rkClampInt(r.clockMinutes, 1, 120, D.clockMinutes);\n      return out;\n"
   ],
   [
    "\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, idleMin: Number.isInteger(p.idleMin) ? p.idleMin : 0, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null,\n        // ⭐v1.97 結算或作廢時實際讀到的那一局（晚到的回報用它找回原配對；載入時取已寫入的依據或作廢紀錄）\n",
    "\n        doneAt: RK_PAIR_LIVE.includes(p.status) ? 0 : (Number(p.doneAt) || Date.now()),\n        a: p.a && p.a.email ? p.a.email : null, b: p.b && p.b.email ? p.b.email : null, gameId: typeof p.gameId === 'string' && p.gameId ? p.gameId : null,\n        // ⭐v1.97 結算或作廢時實際讀到的那一局（晚到的回報用它找回原配對；載入時取已寫入的依據或作廢紀錄）\n"
   ],
   [
    "\n    }\n    /** ⭐v2.27 這一間積分賽房最多可以不動幾秒（只看記憶體；房號與建立時間都要對得上）；不是積分賽房 ⇒ 0。 */\n    function _rkIdleSecOf(code, createdAt) {\n      if (!_rkRooms.size || createdAt == null) return 0;\n      const t = Date.now();\n      for (let e = _rkRooms.get(code); e; e = e.prev) if (_rkEntryLive(e, t) && e.roomCreatedAt === createdAt) return (e.idleMin || 0) * 60;\n      return 0;\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; app.locals.ptcgRankedIdleSec = _rkIdleSecOf; }\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n",
    "\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n    if (app.locals && typeof app.locals === 'object') { app.locals.ptcgRankedRoom = _rkIsRankedRoom; app.locals.ptcgRankedRecord = _rkRecordIsRanked; }\n    /** 重啟後載入一次（進行中＋最近結束的配對；兩個查詢都走 { status, doneAt } 索引、有上限）。失敗 ⇒ 下次再試。 */\n"
   ],
   [
    "\n          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1, 'verdict.meta.gameId': 1, recGameId: 1, idleMin: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n",
    "\n          const cut = Date.now() - RK_ROOM_KEEP_MS;\n          const proj = { projection: { roomCode: 1, roomCreatedAt: 1, status: 1, gameId: 1, doneAt: 1, createdAt: 1, 'a.email': 1, 'b.email': 1, 'verdict.meta.gameId': 1, recGameId: 1 } };\n          const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj).limit(2000).toArray();\n"
   ],
   [
    "\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId, clockMin: Number.isInteger(p.clockMin) ? p.clockMin : 0, ...(Number.isInteger(p.idleMin) ? { idleMin: p.idleMin } : {}) });   // ⭐v2.17 clockMin 取自配對（不讀現在的設定）\n        } finally { if (_release) _release(); }\n",
    "\n        if (!b.ok) return res.status(b.status || 409).json({ rankedApi: 1, error: b.error });\n        res.json({ rankedApi: 1, ok: true, bound: true, gameId: b.gameId, clockMin: Number.isInteger(p.clockMin) ? p.clockMin : 0 });   // ⭐v2.17 clockMin 取自配對（不讀現在的設定）\n        } finally { if (_release) _release(); }\n"
   ],
   [
    "\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n        if (m.phase === 'create' || m.phase === 'verifying') return { ...base, state: isHost ? 'host' : 'wait-host', matchId: m.id, ...oppInfo, ...(isHost && cfg ? { idleMin: cfg.idleMinutes } : {}), msLeft: Math.max(0, m.deadline - now), notice };\n        if (m.phase === 'done') return { ...base, state: isHost ? 'hosting' : 'join', matchId: m.id, ...oppInfo, roomCode: m.roomCode, notice };\n",
    "\n        if (m.phase === 'accept') return { ...base, state: 'found', matchId: m.id, ...oppInfo, accepted: m.acc[uid] === true, msLeft: Math.max(0, m.deadline - now), notice };\n        if (m.phase === 'create' || m.phase === 'verifying') return { ...base, state: isHost ? 'host' : 'wait-host', matchId: m.id, ...oppInfo, msLeft: Math.max(0, m.deadline - now), notice };\n        if (m.phase === 'done') return { ...base, state: isHost ? 'hosting' : 'join', matchId: m.id, ...oppInfo, roomCode: m.roomCode, notice };\n"
   ],
   [
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0, clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0, idleMin: cfgR.idleMinutes,   // ⭐v2.27 idleMin：這一場最多可以不動幾分鐘；⭐v2.17 clockMin：這一場的個人總時數（分鐘；0＝不計時）\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n",
    "\n        const pairing = { _id: m.id, seasonId: m.a.seasonId, roomCode: code, roomCreatedAt: _room.createdAt,\n          status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0, clockMin: cfgR.clockEnabled ? cfgR.clockMinutes : 0,   // ⭐v2.17 clockMin：這一場的個人總時數（分鐘；0＝不計時）\n          a: { email: m.a.email, rating: m.a.rating, deck: m.a.deck || null, nick: m.a.nick || null }, b: { email: m.b.email, rating: m.b.rating, deck: m.b.deck || null, nick: m.b.nick || null }, sameIp };   // ⭐v2.15 nick：排行榜／最近 20 場的備用暱稱\n"
   ]
  ]
 },
 "src/lib/casual-match/match-api.ts": {
  "marker": "\n  nextOpenAt?: number | null;\n  /** ⭐v6.756 積分賽房主：這一場輪到自己時最多可以不動幾分鐘 */\n  idleMin?: number;\n}\n",
  "pairs": [
   [
    "\n  nextOpenAt?: number | null;\n  /** ⭐v6.756 積分賽房主：這一場輪到自己時最多可以不動幾分鐘 */\n  idleMin?: number;\n}\n",
    "\n  nextOpenAt?: number | null;\n}\n"
   ]
  ]
 },
 "src/lib/decks/DeckCoinPref.svelte": {
  "marker": "\n  <FirstPrefPicker options={FIRST_PREF_DECK} value={cur} onpick={(v) => onchange(v)} />\n</div>\n",
  "pairs": [
   [
    "\n  <FirstPrefPicker options={FIRST_PREF_DECK} value={cur} onpick={(v) => onchange(v)} />\n</div>\n",
    "\n  <FirstPrefPicker options={FIRST_PREF_DECK} value={cur} onpick={(v) => onchange(v)} />\n  <p class=\"dcp-hint\">選這副牌組對戰或報名錦標賽時自動帶入；「不設定」＝每次自己選</p>\n</div>\n"
   ],
   [
    "\n  .dcp { margin: 0.35rem 0 0.5rem; }\n</style>\n",
    "\n  .dcp { margin: 0.35rem 0 0.5rem; }\n  .dcp-hint { margin: -4px 0 0; font-size: 0.78rem; color: var(--ui-text-muted); overflow-wrap: anywhere; }\n</style>\n"
   ]
  ]
 },
 "src/lib/friends/FriendsPanel.svelte": {
  "marker": "\n      <h2>用 email 加好友</h2>\n      <p class=\"hint\">對方確認後才會成為好友</p>\n      <form class=\"add-form\" onsubmit={submitAdd}>\n",
  "pairs": [
   [
    "\n      <h2>用 email 加好友</h2>\n      <p class=\"hint\">對方確認後才會成為好友</p>\n      <form class=\"add-form\" onsubmit={submitAdd}>\n",
    "\n      <h2>用 email 加好友</h2>\n      <p class=\"hint\">輸入對方登入本站用的 email，對方確認後就會成為好友。對方不會看到這裡輸入的 email，名單上只顯示暱稱。</p>\n      <form class=\"add-form\" onsubmit={submitAdd}>\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n        <div class=\"t\">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>\n        <p class=\"hint\">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{entry?.deckName ?? ''}」<br />換頁也會繼續配對，<a href=\"{base}/game?mode=online\">同時排一般對戰 →</a></p>\n      {/if}\n",
  "pairs": [
   [
    "\n        <div class=\"t\">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>\n        <p class=\"hint\">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{entry?.deckName ?? ''}」<br />換頁也會繼續配對，<a href=\"{base}/game?mode=online\">同時排一般對戰 →</a></p>\n      {/if}\n",
    "\n        <div class=\"t\">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>\n        <p class=\"hint\">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{entry?.deckName ?? ''}」<br />可以切換到網站其他頁面，照樣繼續配對；也可以同時排<a href=\"{base}/game?mode=online\">一般對戰</a>，先配到哪個就打哪個。</p>\n      {/if}\n"
   ],
   [
    "\n    <FirstPrefPicker options={FIRST_PREF_BATTLE} value={pref} onpick={(v) => pickPref(v as RankedFirstPref)} />\n    {#if status.clockMin}<p class=\"hint left\">⏱ 每人每場 {status.clockMin} 分鐘</p>{/if}\n    {#if m.notice}<p class=\"hint left\">{m.notice}</p>{/if}\n",
    "\n    <FirstPrefPicker options={FIRST_PREF_BATTLE} value={pref} onpick={(v) => pickPref(v as RankedFirstPref)} />\n    {#if status.clockMin}<p class=\"hint left\">⏱ 每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n    {#if m.notice}<p class=\"hint left\">{m.notice}</p>{/if}\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\nimport { parseRankedClockMinutes } from './ranked-clock';\nimport { parseRankedIdleMinutes } from './ranked-idle';\n\n",
  "pairs": [
   [
    "\nimport { parseRankedClockMinutes } from './ranked-clock';\nimport { parseRankedIdleMinutes } from './ranked-idle';\n\n",
    "\nimport { parseRankedClockMinutes } from './ranked-clock';\n\n"
   ],
   [
    "\n/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */\nexport async function rankedBind(roomCode: string): Promise<{ ok: boolean; clockMin: number; idleMin: number; gameId: string }> {\n  const r = await call('POST', '/api/ranked/bind', { roomCode });\n  // ⭐v6.745 clockMin：這一場的個人總時數（分鐘；0＝不計時；舊伺服器沒有這個欄位 ⇒ 0）\n  return { ok: r.ok && !!(r.data && r.data.bound), clockMin: parseRankedClockMinutes(r.data && r.data.clockMin), idleMin: parseRankedIdleMinutes(r.data && r.data.idleMin), gameId: String((r.data && r.data.gameId) || '') };\n}\n",
    "\n/** ⭐v6.694 積分賽對局「雙方完成開局」時登記一次（伺服器鎖定第一次正式開局的對局 id）。失敗不影響對戰。 */\nexport async function rankedBind(roomCode: string): Promise<{ ok: boolean; clockMin: number; gameId: string }> {\n  const r = await call('POST', '/api/ranked/bind', { roomCode });\n  // ⭐v6.745 clockMin：這一場的個人總時數（分鐘；0＝不計時；舊伺服器沒有這個欄位 ⇒ 0）\n  return { ok: r.ok && !!(r.data && r.data.bound), clockMin: parseRankedClockMinutes(r.data && r.data.clockMin), gameId: String((r.data && r.data.gameId) || '') };\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.756';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.756';\n",
    "\n */\nexport const VERSION = '6.755';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedIdleMinutes, rankedIdleLeftSec, rankedIdleSeat, RANKED_IDLE_WARN_SEC } from '$lib/ranked/ranked-idle';   // ⭐v6.756 積分賽不動判負\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n",
  "pairs": [
   [
    "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedIdleMinutes, rankedIdleLeftSec, rankedIdleSeat, RANKED_IDLE_WARN_SEC } from '$lib/ranked/ranked-idle';   // ⭐v6.756 積分賽不動判負\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n",
    "\n  import { actionTurnKey } from '$lib/game/action-responsibility';\n  import { rankedEntryRequested, rankedStatus, rankedReport, rankedBind, rankedResultText, type RankedStatus } from '$lib/ranked/ranked-api';   // ⭐v6.693 積分賽（⭐v6.742 起：線上大廳／積分賽房才發狀態請求）\n"
   ],
   [
    "\n  const damageEstimates = $derived.by<DamageEstimate[] | null>(() => {\n    if (isTournament || rkGame) return null;                       // 站長裁定：錦標賽不做；⭐v6.756 積分賽比照\n    if (isSpectator || isTournSpectator || isTReplay) return null; // 觀戰/回放沒有「要不要出這招」的決策\n",
    "\n  const damageEstimates = $derived.by<DamageEstimate[] | null>(() => {\n    if (isTournament) return null;                                 // 站長裁定：錦標賽不做\n    if (isSpectator || isTournSpectator || isTReplay) return null; // 觀戰/回放沒有「要不要出這招」的決策\n"
   ],
   [
    "\n      const undoModeOn = (mode !== 'online' && aiPlayerIndex !== null)\n        || (mode === 'online' && roomUndoOk && mySeatIdx >= 0 && mySeatIdx <= 1);\n      if (undoModeOn) {\n",
    "\n      const undoModeOn = (mode !== 'online' && aiPlayerIndex !== null)\n        || (mode === 'online' && roomData?.allowUndo === true && mySeatIdx >= 0 && mySeatIdx <= 1);\n      if (undoModeOn) {\n"
   ],
   [
    "\n        const b = await rankedBind(code);\n        if (b.ok) { rkIdleFor = { room: code, min: b.idleMin }; rkClockFor = { room: code, game: b.gameId, min: b.clockMin }; return; }   // ⭐v6.745 這一場的個人總時數由配對決定\n        if (rkRoomCode !== code || (game as any)?.phase === 'game-over') return;\n",
    "\n        const b = await rankedBind(code);\n        if (b.ok) { rkClockFor = { room: code, game: b.gameId, min: b.clockMin }; return; }   // ⭐v6.745 這一場的個人總時數由配對決定\n        if (rkRoomCode !== code || (game as any)?.phase === 'game-over') return;\n"
   ],
   [
    "\n      startRoomSubscription();\n      setIdleTimeout(roomCode, cmKind === 'ranked' ? rankedIdleMinutes(v.idleMin ?? 0, 0) * 60 : _readLastIdle()).catch(() => { /* best-effort */ });   // ⭐v6.756 積分賽全站統一，不用房主自己的設定\n      await cmSeatReady();\n",
    "\n      startRoomSubscription();\n      setIdleTimeout(roomCode, _readLastIdle()).catch(() => { /* best-effort */ });\n      await cmSeatReady();\n"
   ],
   [
    "\n    // ⭐v6.751 依「連續 3 回合沒操作」宣告（不是閒置 3 分鐘）⇒ 寫入當下對伺服器的盤面再確認一次：對手剛回來動過就不判\n    const _opp = (1 - mySeatIdx) as 0 | 1, _stillOk = (!oppInactivityWarn || rkGame) && typeof rkOppAway !== 'undefined' && rkOppAway ? (cur: GameState) => rankedSeatAway(cur, _opp) : undefined;\n    oppInactivityWarn = false;\n",
    "\n    // ⭐v6.751 依「連續 3 回合沒操作」宣告（不是閒置 3 分鐘）⇒ 寫入當下對伺服器的盤面再確認一次：對手剛回來動過就不判\n    const _opp = (1 - mySeatIdx) as 0 | 1, _stillOk = !oppInactivityWarn && typeof rkOppAway !== 'undefined' && rkOppAway ? (cur: GameState) => rankedSeatAway(cur, _opp) : undefined;\n    oppInactivityWarn = false;\n"
   ],
   [
    "\n  const rkAwayWarn = $derived(rkOppAway && timerNow > 0 && isWaitingOnOpponent(game, mySeatIdx) && Date.now() - _lastActionAt >= RANKED_AWAY_WAIT_MS);\n  $effect(() => { if (showForfeitConfirm && (!oppInactivityWarn || rkGame) && !rkAwayWarn) showForfeitConfirm = false; });   // 確認視窗開著時對手動了 ⇒ 自動關掉\n  async function rkClockTick() {\n",
    "\n  const rkAwayWarn = $derived(rkOppAway && timerNow > 0 && isWaitingOnOpponent(game, mySeatIdx) && Date.now() - _lastActionAt >= RANKED_AWAY_WAIT_MS);\n  $effect(() => { if (showForfeitConfirm && !oppInactivityWarn && !rkAwayWarn) showForfeitConfirm = false; });   // 確認視窗開著時對手動了 ⇒ 自動關掉\n  async function rkClockTick() {\n"
   ],
   [
    "\n  // <<< v6745-ranked-clock\n  // >>> v6756-ranked-idle\n  // ⭐v6.756 積分賽「不動的時間」：全站統一（後台可調），到時由伺服器判負（見 lib/ranked/ranked-idle.ts）；這裡只有倒數提醒，不發請求。\n  /** ⭐v6.756 現在這間是積分賽房：悔棋、試算傷害、不動判負都看這一個（換分頁回來時沒有 rkRoomCode ⇒ 看房名，自動配對開的房名是系統給的）。 */\n  const rkGame = $derived(mode === 'online' && !isTournament && !isTReplay && !!roomCode && (rkRoomCode === roomCode\n    || ((roomData as { autoMatch?: boolean } | null)?.autoMatch === true && String(roomData?.roomName ?? '').startsWith('🏆 積分賽：'))));\n  let rkIdleFor = $state<{ room: string; min: number }>({ room: '', min: 0 });\n  const rkIdleMin = $derived(rankedIdleMinutes(rkIdleFor.room === roomCode ? rkIdleFor.min : 0, roomData?.idleTimeoutSec));\n  const rkIdleOn = $derived(rkGame && !!game && (game.phase === 'playing' || game.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1));\n  // 盤面最後一次變化的時刻（開局擺寶可夢不寫紀錄 ⇒ 不能只看紀錄）\n  let rkBoardSeen: unknown = null, rkBoardAt = Date.now();\n  $effect(() => { if (game !== rkBoardSeen) { rkBoardSeen = game; rkBoardAt = Date.now(); } });\n  /** 剩不到 60 秒才有值。判負由伺服器做，這裡只提醒。timerNow 每秒跳一次帶動重算。 */\n  const rkIdleLeft = $derived.by<{ who: 'me' | 'opp'; sec: number } | null>(() => {\n    if (!rkIdleOn || !game || !(timerNow > 0)) return null;\n    const seat = rankedIdleSeat(game, setupActorSeat);\n    if (seat === null) return null;\n    const sec = rankedIdleLeftSec(game, rkIdleMin, getServerClockOffsetMs() === null ? null : gameClockNow(), game === rkBoardSeen ? Date.now() - rkBoardAt : 0);   // 盤面剛換、時刻還沒更新 ⇒ 當作剛剛才動過\n    return sec <= RANKED_IDLE_WARN_SEC ? { who: seat === mySeatIdx ? 'me' : 'opp', sec } : null;\n  });\n  // <<< v6756-ranked-idle\n\n",
    "\n  // <<< v6745-ranked-clock\n\n"
   ],
   [
    "\n  //   再加上 v6.321 的「快照屬於本局」。\n  //   ⭐v6.756 自動配對開的房（一般、積分賽）一律不能悔棋：房號會重用，舊練習房的「可以悔棋」可能留在新房間上。\n  const roomUndoOk = $derived(roomData?.allowUndo === true && (roomData as { autoMatch?: boolean }).autoMatch !== true && !rkGame);\n  const undoBtnVisible = $derived(\n",
    "\n  //   再加上 v6.321 的「快照屬於本局」。\n  const undoBtnVisible = $derived(\n"
   ],
   [
    "\n    && (mode === 'online'\n      ? (roomUndoOk && mySeatIdx >= 0 && mySeatIdx <= 1 && isMyTurn())\n      : aiPlayerIndex !== null));\n",
    "\n    && (mode === 'online'\n      ? (roomData?.allowUndo === true && mySeatIdx >= 0 && mySeatIdx <= 1 && isMyTurn())\n      : aiPlayerIndex !== null));\n"
   ],
   [
    "\n      if (!roomCode || mySeatIdx < 0 || mySeatIdx > 1) return;\n      if (!roomUndoOk) return;\n      undoAwaitingResponse = true;\n",
    "\n      if (!roomCode || mySeatIdx < 0 || mySeatIdx > 1) return;\n      if (!roomData?.allowUndo) return;\n      undoAwaitingResponse = true;\n"
   ],
   [
    "\n                <div class=\"muted small\" style=\"margin-top:4px;\">逾時未報到將不列入賽程</div>\n                {#if tCheckinErrId === ev._id && tError}<p class=\"warn small\" style=\"margin-top:4px;\">{tError}</p>{/if}\n",
    "\n                <div class=\"muted small\" style=\"margin-top:4px;\">逾時未報到將不列入賽程</div>\n                <div class=\"muted small\" style=\"margin-top:2px;\">按了沒反應請再按一次；如仍無法報到，請至首頁更新版本。</div>\n                {#if tCheckinErrId === ev._id && tError}<p class=\"warn small\" style=\"margin-top:4px;\">{tError}</p>{/if}\n"
   ],
   [
    "\n              {@render lbBoard('📣 社群賽主辦榜', tLeaderboard.communityHost, '場')}\n            </div>\n          {/if}\n        </div>\n",
    "\n              {@render lbBoard('📣 社群賽主辦榜', tLeaderboard.communityHost, '場')}\n            </div>\n            <p class=\"muted small\" style=\"text-align:center;margin-top:8px;\">※ 依帳號統計，顯示玩家最後一場賽事所用暱稱。</p>\n          {/if}\n        </div>\n"
   ],
   [
    "\n        <div class=\"tourn-profile\">\n          <!-- ⭐v6.733「🔔 賽事通知」與「名片編輯」搬到全站帳號面板（acctNotifyPanel／acctProfilePanel），這個分頁只留生涯戰績 -->\n",
    "\n        <div class=\"tourn-profile\">\n          <p class=\"muted small\">個人戰績為生涯累計，不受賽季切換影響。</p>\n          <!-- ⭐v6.733「🔔 賽事通知」與「名片編輯」搬到全站帳號面板（acctNotifyPanel／acctProfilePanel），這個分頁只留生涯戰績 -->\n"
   ],
   [
    "\n     ⚠ 手機在背景／鎖屏時看不到任何畫面 ⇒ 仍要靠 v6.151 的 60 秒推播叫醒。彈窗是補強不是取代。 -->\n<!-- ⭐v6.756 積分賽不動判負的倒數：對手在倒數、自己在倒數（放在所有版面分支之外；樣式與錦標賽同一套） -->\n{#if rkIdleLeft?.who === 'opp'}<div class=\"tourn-idle-warn\">⏳ 對手閒置中：{rkIdleLeft.sec > 0 ? `剩 ${rkIdleLeft.sec} 秒未行動將自動判負` : '即將判負'}</div>\n{:else if rkIdleLeft}<div class=\"tourn-still-here\" role=\"alert\"><div class=\"tsh-title\">⏰ 太久沒有操作</div><div class=\"tsh-body\">{#if rkIdleLeft.sec > 0}剩 <strong>{rkIdleLeft.sec}</strong> 秒沒有操作就會被判負。{:else}即將判負，請立刻操作。{/if}</div></div>{/if}\n{#if isTournament && !isTournSpectator && tMyIdleSec != null && tMyIdleSec <= 60}<div class=\"tourn-still-here\" role=\"alertdialog\" aria-live=\"assertive\"><div class=\"tsh-title\">⏰ 系統已開始計時</div><div class=\"tsh-body\">剩 <strong>{tMyIdleSec}</strong> 秒未行動就會被判負。如果你還在，按一下確認。</div><button class=\"tsh-btn\" disabled={tStillHereBusy} onclick={tStillHere}>{tStillHereBusy ? '確認中…' : '我還在'}</button>{#if tStillHereNote}<div class=\"tsh-note\">{tStillHereNote}</div>{/if}</div>{/if}\n",
    "\n     ⚠ 手機在背景／鎖屏時看不到任何畫面 ⇒ 仍要靠 v6.151 的 60 秒推播叫醒。彈窗是補強不是取代。 -->\n{#if isTournament && !isTournSpectator && tMyIdleSec != null && tMyIdleSec <= 60}<div class=\"tourn-still-here\" role=\"alertdialog\" aria-live=\"assertive\"><div class=\"tsh-title\">⏰ 系統已開始計時</div><div class=\"tsh-body\">剩 <strong>{tMyIdleSec}</strong> 秒未行動就會被判負。如果你還在，按一下確認。</div><button class=\"tsh-btn\" disabled={tStillHereBusy} onclick={tStillHere}>{tStillHereBusy ? '確認中…' : '我還在'}</button>{#if tStillHereNote}<div class=\"tsh-note\">{tStillHereNote}</div>{/if}</div>{/if}\n"
   ],
   [
    "\n              </div>\n              <p class=\"cm-notice\">換頁也會繼續配對{#if cmQKind === 'casual'}，<a href=\"{base}/ranked\">同時排積分賽 →</a>{/if}</p>\n            {:else if !cmOpen}\n",
    "\n              </div>\n              <p class=\"cm-notice\">可以切換到網站其他頁面，照樣繼續配對{#if cmQKind === 'casual'}；也可以同時排<a href=\"{base}/ranked\">積分賽</a>，先配到哪個就打哪個{/if}。</p>\n            {:else if !cmOpen}\n"
   ],
   [
    "\n                  <FirstPrefPicker options={FIRST_PREF_BATTLE} value={cmFirstPref} onpick={(v) => { cmFirstPref = v as typeof cmFirstPref; _saveFirstPref(cmFirstPref); }} />\n                  {#if cmFormKind === 'ranked' && rkStatus?.clockMin}<p class=\"cm-notice\">⏱ 每人每場 {rkStatus.clockMin} 分鐘</p>{/if}\n                  <div class=\"form-btns\">\n",
    "\n                  <FirstPrefPicker options={FIRST_PREF_BATTLE} value={cmFirstPref} onpick={(v) => { cmFirstPref = v as typeof cmFirstPref; _saveFirstPref(cmFirstPref); }} />\n                  {#if cmFormKind === 'ranked' && rkStatus?.clockMin}<p class=\"cm-notice\">⏱ 每人每場總時間 {rkStatus.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}\n                  <div class=\"form-btns\">\n"
   ],
   [
    "\n          {#if lobbyRooms.length === 0 && !openRoomsErr}\n            <p class=\"muted small\">目前沒有等待中的房間</p>\n          {:else if lobbyRooms.length > 0}\n",
    "\n          {#if lobbyRooms.length === 0 && !openRoomsErr}\n            <p class=\"muted small\">目前無等待中的房間 — 可請對方建立後再刷新，或自己點上方「🏠 建立新房間」開房。</p>\n          {:else if lobbyRooms.length > 0}\n"
   ],
   [
    "\n        <!-- v5.329 對手閒置判定獲勝時間（只有房主 P1 可拉；P2 唯讀顯示）-->\n        {#if rkGame}\n          <div class=\"spectator-toggle-row\"><span class=\"muted small\">⏱️ 積分賽：超過 {rkIdleMin} 分鐘沒有操作就判負</span></div>\n        {:else if mySeatIdx === 0}\n          <div class=\"spectator-toggle-row idle-timeout-row\">\n",
    "\n        <!-- v5.329 對手閒置判定獲勝時間（只有房主 P1 可拉；P2 唯讀顯示）-->\n        {#if mySeatIdx === 0}\n          <div class=\"spectator-toggle-row idle-timeout-row\">\n"
   ],
   [
    "\n            />\n          </div>\n",
    "\n            />\n            <span class=\"muted small\">對手輪到動作卻超過此時間沒反應 → 你可宣告獲勝（範圍 1:00 ~ 5:00，預設 3:00）</span>\n          </div>\n"
   ],
   [
    "\n       ⚠ 這個堆疊在版面分支之外 ⇒ 手機直式與桌機共用同一份（v6.107／v6.596 的教訓：不可搬回任何一個版面分支）。 -->\n  {#if ((oppInactivityWarn && !rkGame) || rkAwayWarn) && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n    <div class=\"opp-inactive-banner\" role=\"alert\">\n",
    "\n       ⚠ 這個堆疊在版面分支之外 ⇒ 手機直式與桌機共用同一份（v6.107／v6.596 的教訓：不可搬回任何一個版面分支）。 -->\n  {#if (oppInactivityWarn || rkAwayWarn) && (game?.phase === 'playing' || game?.phase === 'setup') && (mySeatIdx === 0 || mySeatIdx === 1)}\n    <div class=\"opp-inactive-banner\" role=\"alert\">\n"
   ],
   [
    "\n       （setup 階段一律不顯示；不把舊 client 在 playing 階段的正常悔棋擋死） -->\n  {#if mode === 'online' && game && roomUndoOk && roomData?.undoRequest && roomData.undoRequest.status === 'pending' && mySeatIdx >= 0 && mySeatIdx <= 1 && roomData.undoRequest.fromSeatIdx !== mySeatIdx\n      && undoRequestForThisGame(roomData.undoRequest, game)}\n",
    "\n       （setup 階段一律不顯示；不把舊 client 在 playing 階段的正常悔棋擋死） -->\n  {#if mode === 'online' && game && roomData?.undoRequest && roomData.undoRequest.status === 'pending' && mySeatIdx >= 0 && mySeatIdx <= 1 && roomData.undoRequest.fromSeatIdx !== mySeatIdx\n      && undoRequestForThisGame(roomData.undoRequest, game)}\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n",
  "pairs": [
   [
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n",
    "\n                {#if winRate != null}勝率 {winRate}%。{/if}{#if status?.dailyScoredCap}今天已計分 {me.todayScored ?? 0} ／ {status.dailyScoredCap} 場。{/if}\n                {#if status?.clockMin}<br />每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。{/if}\n                {#if me.hold}<br />有一場結果正在等管理員確認，確認前不能排積分賽。{/if}\n"
   ],
   [
    "\n              </dl>\n              <p class=\"note\">每季最多 {status.reward.cap} 分</p>\n              {#if rewards.length}\n",
    "\n              </dl>\n              <p class=\"note\">賽事結束後陸續入帳；定級中的玩家會在完成定級後入帳。每人每季最多 {status.reward.cap} 分。</p>\n              {#if rewards.length}\n"
   ],
   [
    "\n                    </li>\n                  {/each}\n                </ul>\n              {/if}\n            </section>\n          {/if}\n",
    "\n                    </li>\n                  {/each}\n                </ul>\n                {#if hist.some((r) => r.gameId && replays.has(r.gameId))}<p class=\"note\">有「▶ 回放」的是存在這台裝置瀏覽器裡的對戰（線上對戰保留最近 10 場）。</p>{/if}\n              {/if}\n            </section>\n          {/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n        <div class=\"log-body\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n        <div class=\"log-body\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.713</span> <b>修正牌組公布欄的傳說競技場卡圖</b><br>三組傳說競技場依卡號分開顯示左右半張。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.744\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.714\"><ul><li>網站選淺色主題時，結束回合確認不會再在牌桌上跳出灰白色視窗。</li><li>手機擲硬幣決定先後的框不再超出畫面。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n        <div class=\"log-body\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.756</span> <b>積分賽比照錦標賽：不能悔棋、沒有試算傷害，不動的時間統一</b><br>積分賽的規則和錦標賽一致，每一場都一樣。</summary>\n        <div class=\"log-body\"><ul><li>積分賽不能悔棋，也不顯示試算傷害。自動配對開的房間一律不能悔棋。</li><li>積分賽輪到自己時，最多可以不動的時間全站統一（目前 3 分鐘），超過就判負；剩 60 秒時會跳出倒數提醒。以前是用房主自己的設定，每一場不一樣。</li><li>各頁面的說明文字精簡。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.755</span> <b>配對中可以切換到其他頁面，積分賽和一般對戰可以同時排隊</b><br>配對時可以離開對戰頁去做別的事，找到對手會在任何頁面跳出通知；也可以同時排積分賽和一般對戰。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.744\">\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.744</span> <b>積分賽頁面修正：排行榜、最近 20 場與手機版面</b><br>修正排行榜在部分情況下漏列玩家、最近 20 場被未開打的配對擠掉，以及手機上長暱稱把排行榜撐寬的問題。</summary>\n        <div class=\"log-body\"><ul><li>排行榜：分數較高的玩家有結果待確認時，後面符合資格的玩家也會正確列入。</li><li>最近 20 場：配對後沒有開打就取消的場次，不再佔用紀錄名額。</li><li>手機排行榜：很長的暱稱與階級名稱會自動截斷，頁面不再左右捲動。</li><li>名片設定：儲存外框時若又改選其他外框，再按一次儲存就會套用。</li><li>連不上伺服器時，積分賽頁會顯示「暫時連不上」並提供重新讀取，不再誤顯示「還沒有開放」。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.714\">\n        <summary><span class=\"ver-badge\">v6.714</span> <b>對戰中的確認視窗改成跟牌桌同一套配色</b><br>宣告棄權、重新開局／返回房間、悔棋、賽事通知、結束回合確認、勝負與個人計時視窗，改成跟牌桌版面同色（新版桌墊深藍、其他版面墨綠）；按鈕一律「拒絕／取消在左、同意在右」。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.756\n",
  "pairs": [
   [
    "6.756\n",
    "6.755\n"
   ]
  ]
 }
};

export function revertV6756IfPresent(path, source) {
  const edit = V6756_EDITS[path];
  let text = revertV6757IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    if (!text.includes(from) && text.split(to).length === 2) continue;   // 錦標賽區塊那一段可能已經先被 revertV6756Tail 退回
    assert.equal(text.split(from).length, 2, 'v6756 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
