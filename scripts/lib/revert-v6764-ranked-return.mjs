// v6.764 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.763）。
//   歷史守衛的還原鏈由新到舊：revert-v6763 先呼叫本檔，把 v6.764 的改動退回 v6.763。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6765IfPresent } from './revert-v6765-ranked-decay.mjs';

export const V6764_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.764';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.764';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.763';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    }\n    /**\n     * ⭐v2.32（v6.764，站長 2026-12-25：打到一半換裝置，要像錦標賽一樣回得去）這位玩家還沒打完的那一場的房號；沒有 ⇒ ''。\n     *   先看記憶體名單（沒有進行中的配對 ⇒ 零 DB），有才用主鍵讀一次房間確認：同一間、正在對戰、座位還是他、還有人在線。\n     *   ⚠ 只回報、不結算也不作廢（那是排隊與回報的事）；任何錯誤都當成沒有，不影響狀態頁。\n     */\n    async function _rkUnfinishedRoom(email, nowMs) {\n      try {\n        if (!(await _rkRoomsEnsure())) return '';\n        let code = '', hit = null;\n        for (const [k, v] of _rkRooms) for (let e = v; e; e = e.prev) if (!e.doneAt && (e.a === email || e.b === email) && _rkEntryLive(e, nowMs) && (!hit || e.createdAt > hit.createdAt)) { hit = e; code = k; }\n        if (!hit) return '';\n        const room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1 } });\n        if (!room || room.status !== 'playing' || (hit.roomCreatedAt != null && room.createdAt !== hit.roomCreatedAt)) return '';\n        if (nowMs - (Number(room.updatedAt) || hit.createdAt) > (hit.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)) return '';   // 按「開始配對」就會作廢的那種（與 _rkSettlePairing 同一組上限）\n        return (Array.isArray(room.seats) ? room.seats : []).slice(0, 2).some((x) => x && x.uid && _rkEmail(x.email) === email) ? code : '';\n      } catch (e) { console.warn('[ranked] unfinished failed:', e && e.message); return ''; }\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n",
  "pairs": [
   [
    "\n    }\n    /**\n     * ⭐v2.32（v6.764，站長 2026-12-25：打到一半換裝置，要像錦標賽一樣回得去）這位玩家還沒打完的那一場的房號；沒有 ⇒ ''。\n     *   先看記憶體名單（沒有進行中的配對 ⇒ 零 DB），有才用主鍵讀一次房間確認：同一間、正在對戰、座位還是他、還有人在線。\n     *   ⚠ 只回報、不結算也不作廢（那是排隊與回報的事）；任何錯誤都當成沒有，不影響狀態頁。\n     */\n    async function _rkUnfinishedRoom(email, nowMs) {\n      try {\n        if (!(await _rkRoomsEnsure())) return '';\n        let code = '', hit = null;\n        for (const [k, v] of _rkRooms) for (let e = v; e; e = e.prev) if (!e.doneAt && (e.a === email || e.b === email) && _rkEntryLive(e, nowMs) && (!hit || e.createdAt > hit.createdAt)) { hit = e; code = k; }\n        if (!hit) return '';\n        const room = await db.collection('rooms').findOne({ _id: code }, { projection: { status: 1, createdAt: 1, updatedAt: 1, 'seats.uid': 1, 'seats.email': 1 } });\n        if (!room || room.status !== 'playing' || (hit.roomCreatedAt != null && room.createdAt !== hit.roomCreatedAt)) return '';\n        if (nowMs - (Number(room.updatedAt) || hit.createdAt) > (hit.gameId ? RK_IDLE_GIVEUP_MS : RK_SETUP_GIVEUP_MS)) return '';   // 按「開始配對」就會作廢的那種（與 _rkSettlePairing 同一組上限）\n        return (Array.isArray(room.seats) ? room.seats : []).slice(0, 2).some((x) => x && x.uid && _rkEmail(x.email) === email) ? code : '';\n      } catch (e) { console.warn('[ranked] unfinished failed:', e && e.message); return ''; }\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n",
    "\n    }\n    // ⭐v1.93 /api/match-result 在另一個函式作用域 ⇒ 經 app.locals 共用（只是掛函式參考，零 DB）\n"
   ],
   [
    "\n        if (email && req.query && req.query.frame === '1') myFrame = await _rkMyFrameView(email, season ? frames : null, ruleSame);   // 兩季之間（沒有賽季）不重驗\n        const unfinished = email && !(req.query && req.query.frame === '1') ? await _rkUnfinishedRoom(email, now) : '';   // ⭐v2.32\n        res.json({\n          rankedApi: 1, visible: true, enabled: cfg.enabled, open: win.open, nextOpenAt: win.nextOpenAt,\n          ...(unfinished ? { unfinished } : {}),\n          windows: cfg.windows,\n",
    "\n        if (email && req.query && req.query.frame === '1') myFrame = await _rkMyFrameView(email, season ? frames : null, ruleSame);   // 兩季之間（沒有賽季）不重驗\n        res.json({\n          rankedApi: 1, visible: true, enabled: cfg.enabled, open: win.open, nextOpenAt: win.nextOpenAt,\n          windows: cfg.windows,\n"
   ]
  ]
 },
 "src/lib/game/casual-reclaim.ts": {
  "marker": "\n\n/** ⭐v6.764 伺服器明確說「回不去了」的原因（房間結束、不見了、座位不是我的）；其他（斷線、忙碌、登入失效）都可能再試就成功。 */\nconst SEAT_GONE_CODES = ['casual-room-closed', 'casual-room-not-found', 'casual-not-your-room'];\n/** 伺服器：把我 email 的座位綁回現在的 Oracle uid。gone＝確定回不去。 */\nexport async function reclaimCasualSeat(roomCode: string, uid: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: true; seatIdx: number } | { ok: false; error: string; gone?: boolean }> {\n  const base = apiBase();\n",
  "pairs": [
   [
    "\n\n/** ⭐v6.764 伺服器明確說「回不去了」的原因（房間結束、不見了、座位不是我的）；其他（斷線、忙碌、登入失效）都可能再試就成功。 */\nconst SEAT_GONE_CODES = ['casual-room-closed', 'casual-room-not-found', 'casual-not-your-room'];\n/** 伺服器：把我 email 的座位綁回現在的 Oracle uid。gone＝確定回不去。 */\nexport async function reclaimCasualSeat(roomCode: string, uid: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: true; seatIdx: number } | { ok: false; error: string; gone?: boolean }> {\n  const base = apiBase();\n",
    "\n\n/** 伺服器：把我 email 的座位綁回現在的 Oracle uid。 */\nexport async function reclaimCasualSeat(roomCode: string, uid: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: true; seatIdx: number } | { ok: false; error: string }> {\n  const base = apiBase();\n"
   ],
   [
    "\n    });\n    let j: { ok?: boolean; seatIdx?: number; error?: string; code?: string } | null = null;\n    try { j = await res.json(); } catch { j = null; }\n    if (res.ok && j && j.ok) return { ok: true, seatIdx: Number(j.seatIdx) || 0 };\n    return { ok: false, error: (j && typeof j.error === 'string' && j.error) || ('認回座位失敗（' + res.status + '）'), gone: SEAT_GONE_CODES.includes(String(j?.code)) };\n  } catch {\n",
    "\n    });\n    let j: { ok?: boolean; seatIdx?: number; error?: string } | null = null;\n    try { j = await res.json(); } catch { j = null; }\n    if (res.ok && j && j.ok) return { ok: true, seatIdx: Number(j.seatIdx) || 0 };\n    return { ok: false, error: (j && typeof j.error === 'string' && j.error) || ('認回座位失敗（' + res.status + '）') };\n  } catch {\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { takeRankedNotice, RANKED_ROOM_RE, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755\n",
  "pairs": [
   [
    "\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { takeRankedNotice, RANKED_ROOM_RE, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755\n",
    "\n  import { showMatchInline } from '$lib/casual-match/match-dock-signal';\n  import { takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';\n  import FirstPrefPicker, { FIRST_PREF_BATTLE } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755\n"
   ],
   [
    "\n  let { status, uid, onrecheck }: { status: RankedStatus; uid: string; onrecheck: () => Promise<void> } = $props();\n  const back = $derived(uid && RANKED_ROOM_RE.test(status.unfinished ?? '') ? status.unfinished! : '');   // ⭐v6.764（站長 2026-12-25）正在對戰中 ⇒ 不顯示配對表單，直接給「回到對戰」（換裝置、過了開放時段都一樣）\n  const usable = $derived(!!uid && !!status.season && status.open === true);\n",
    "\n  let { status, uid, onrecheck }: { status: RankedStatus; uid: string; onrecheck: () => Promise<void> } = $props();\n  const usable = $derived(!!uid && !!status.season && status.open === true);\n"
   ],
   [
    "\n    <button type=\"button\" class=\"go\" onclick={() => accountMenuRequest.update((n) => n + 1)}>登入</button>\n  {:else if back}\n    {#if m.notice}<p class=\"hint left\">{m.notice}</p>{/if}\n    <a class=\"go back\" href=\"{base}/game?mode=online&rkback={back}\">⚔️ 回到對戰</a>\n  {:else if !status.season}\n",
    "\n    <button type=\"button\" class=\"go\" onclick={() => accountMenuRequest.update((n) => n + 1)}>登入</button>\n  {:else if !status.season}\n"
   ],
   [
    "\n  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }\n  .go.back { margin-top: 4px; box-sizing: border-box; text-align: center; text-decoration: none; }\n  .cx { min-height: 44px; margin-top: 12px; padding: 8px 26px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }\n",
    "\n  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }\n  .cx { min-height: 44px; margin-top: 12px; padding: 8px 26px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n  seasonError?: boolean;\n  /** ⭐v6.764 自己還沒打完的那一場的房號（正在對戰、座位還在才有；舊伺服器沒有這個欄位） */\n  unfinished?: string;\n  /** ⭐v6.743 名片編輯器讀狀態時帶 frame:true 才有：自己選戴的積分賽外框、管理員外框是否生效 */\n",
  "pairs": [
   [
    "\n  seasonError?: boolean;\n  /** ⭐v6.764 自己還沒打完的那一場的房號（正在對戰、座位還在才有；舊伺服器沒有這個欄位） */\n  unfinished?: string;\n  /** ⭐v6.743 名片編輯器讀狀態時帶 frame:true 才有：自己選戴的積分賽外框、管理員外框是否生效 */\n",
    "\n  seasonError?: boolean;\n  /** ⭐v6.743 名片編輯器讀狀態時帶 frame:true 才有：自己選戴的積分賽外框、管理員外框是否生效 */\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.764';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.764';\n",
    "\n */\nexport const VERSION = '6.763';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n      if (u) authInitializing = false;\n      void rkReturnToUnfinished(!u || u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n",
  "pairs": [
   [
    "\n      if (u) authInitializing = false;\n      void rkReturnToUnfinished(!u || u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n",
    "\n      if (u) authInitializing = false;\n      if (u) void rkReturnToUnfinished(u.isAnonymous);   // ⭐v6.751 從積分賽頁按「回到那一場對戰」\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n"
   ],
   [
    "\n  /** 「回到房間」：email 來源要先請伺服器把座位綁回現在的身分，再走一般的加入流程（joinRoom 會認得我的座位）。 */\n  let oldRoomGone = false;   // ⭐v6.764 上一次認回座位時，伺服器明確說回不去了（結束、不見、不是我的座位）；斷線、忙碌不算\n  async function handleReturnToOldRoom(r: MyOldRoom, still?: () => boolean) {\n    oldRoomGone = false;\n    if (onlineLoading) return;\n",
    "\n  /** 「回到房間」：email 來源要先請伺服器把座位綁回現在的身分，再走一般的加入流程（joinRoom 會認得我的座位）。 */\n  async function handleReturnToOldRoom(r: MyOldRoom) {\n    if (onlineLoading) return;\n"
   ],
   [
    "\n        const rc = await reclaimCasualSeat(r.roomId, uid);\n        if (!rc.ok) { onlineError = rc.error; oldRoomGone = rc.gone === true; myEmailOldRoom = null; return; }\n      } catch (e: any) { onlineError = e?.message ?? '回到房間失敗'; return; }\n",
    "\n        const rc = await reclaimCasualSeat(r.roomId, uid);\n        if (!rc.ok) { onlineError = rc.error; myEmailOldRoom = null; return; }\n      } catch (e: any) { onlineError = e?.message ?? '回到房間失敗'; return; }\n"
   ],
   [
    "\n    }\n    if (still && !still()) return;   // ⭐v6.764 等待期間玩家已經去做別的 ⇒ 不拉回來\n    joinInput = r.roomId;\n",
    "\n    }\n    joinInput = r.roomId;\n"
   ],
   [
    "\n    if (!rkLeaving || rkWent) return;\n    rkSetLive('');   // ⭐v6.764 自己離開（投降或打完）⇒ 不再自動接回\n    rkWent = true;   // 遮罩留到換頁完成（積分賽頁還在載入時，大廳不會閃出來）\n",
    "\n    if (!rkLeaving || rkWent) return;\n    rkWent = true;   // 遮罩留到換頁完成（積分賽頁還在載入時，大廳不會閃出來）\n"
   ],
   [
    "\n    rkResultText = '🏆 積分賽：結算中…';\n    const _rpRec = _replayRec?.gameId === String(g.id ?? '') ? _replayRec : null, _rpPart = _replayResumedId === g.id || !(mySeatIdx === 0 || mySeatIdx === 1);   // ⭐v6.764 中途換到另一台裝置 ⇒ 這一台只有前半場\n      // ⭐v6.762 先記住這一局的（等結果時可能已經換局）\n    void (async () => {\n      for (let i = 0; i < 5; i++) {\n        const _rpKind = rankedReplayKind(_rpRec, String(g.id ?? ''), _rpPart);   // ⭐v6.762 這台裝置有沒有整場紀錄\n        const r = await rankedReport(code, String(g.id ?? ''), _rpKind);   // ⭐v6.700 附上這一局的對局 id（同房號新舊兩場時伺服器找得回原配對）\n",
    "\n    rkResultText = '🏆 積分賽：結算中…';\n    const _rpRec = _replayRec?.gameId === String(g.id ?? '') ? _replayRec : null;   // ⭐v6.762 先記住這一局的（等結果時可能已經換局）\n    void (async () => {\n      for (let i = 0; i < 5; i++) {\n        const _rpKind = rankedReplayKind(_rpRec, String(g.id ?? ''), _replayResumedId === g.id);   // ⭐v6.762 這台裝置有沒有整場紀錄\n        const r = await rankedReport(code, String(g.id ?? ''), _rpKind);   // ⭐v6.700 附上這一局的對局 id（同房號新舊兩場時伺服器找得回原配對）\n"
   ],
   [
    "\n   */\n  // ⭐v6.764 這個分頁正在打的積分賽（sessionStorage）：對戰中重新整理 ⇒ 自動接回，跟錦標賽一樣。打完、投降離開就清掉；接不回去（其實已經結束）⇒ 安靜地回到原本的畫面。\n  const RK_LIVE_KEY = 'ptcg-ranked-live';\n  function rkSetLive(code: string) { try { if (code) sessionStorage.setItem(RK_LIVE_KEY, code); else sessionStorage.removeItem(RK_LIVE_KEY); } catch { /* 記不住 ⇒ 用積分賽頁的「回到對戰」 */ } }\n  let rkBackAuto = false, rkBackDead = false;\n  let rkBackCode = (() => {\n    if (typeof location === 'undefined') return '';\n    const q = new URLSearchParams(location.search), c = (q.get('rkback') ?? '').toUpperCase();\n    if (RANKED_ROOM_RE.test(c)) return c;\n    let live = ''; try { live = sessionStorage.getItem(RK_LIVE_KEY) || ''; } catch { /* 私密模式等 */ }\n    if (isTournament || rkHandoffWait || !RANKED_ROOM_RE.test(live) || q.has('spectate') || q.has('treplay') || q.has('card') || dpReplayIdOfSearch(location.search) || rankedReplayIdOf(location.search)) return '';   // 網址是要看別的東西 ⇒ 不接回\n    rkBackAuto = true;\n    return live;\n  })();\n  const rkBackMode = typeof location !== 'undefined' && new URLSearchParams(location.search).get('mode') === 'online' ? 'online' as const : null;\n  if (rkBackAuto) mode = 'online';\n  let rkReturning = $state(!!rkBackCode);   // 接回之前先蓋住大廳\n  const rkReturnTimer = rkBackCode ? setTimeout(() => { if (rkReturning) rkGiveUpAuto(); }, 12000) : undefined;   // 登入狀態一直沒來 ⇒ 不再蓋著\n  function rkGiveUpAuto() { rkReturning = false; if (!rkBackAuto) return; rkBackAuto = false; rkBackCode = ''; mode = rkBackMode; }\n  function rkClearBackUrl() { try { const u = new URL(location.href); u.searchParams.delete('rkback'); history.replaceState(history.state, '', u); } catch { /* 網址沒清掉不影響 */ } }\n  async function rkReturnToUnfinished(anon: boolean) {\n    const code = rkBackCode, auto = rkBackAuto;\n    if (!code) return;\n    if (anon) { rkGiveUpAuto(); return; }\n    rkBackCode = ''; rkBackAuto = false;\n    mode = 'online';\n",
    "\n   */\n  let rkBackCode = (() => { const c = (typeof location !== 'undefined' ? new URLSearchParams(location.search).get('rkback') ?? '' : '').toUpperCase(); return RANKED_ROOM_RE.test(c) ? c : ''; })();\n  function rkClearBackUrl() { try { const u = new URL(location.href); u.searchParams.delete('rkback'); history.replaceState(history.state, '', u); } catch { /* 網址沒清掉不影響 */ } }\n  async function rkReturnToUnfinished(anon: boolean) {\n    const code = rkBackCode;\n    if (!code || anon) return;\n    rkBackCode = '';\n    mode = 'online';\n"
   ],
   [
    "\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    const still = () => !rkBackDead && mode === 'online' && !game && (!roomCode || roomCode === code);\n    try {\n      for (let i = 0; ; i++) {   // 重新整理時網路常常正好不穩 ⇒ 不是「確定回不去」就再試兩次\n        await handleReturnToOldRoom({ roomId: code, roomName: code, status: 'playing', seatIdx: null, via: 'email', lastSeenAt: null }, still);\n        if (roomCode === code || casualVerModalKey || oldRoomGone || i >= 2 || !still()) break;\n        await new Promise((res) => setTimeout(res, 1500));\n        if (!still()) break;\n      }\n    } finally { rkReturning = false; clearTimeout(rkReturnTimer); }\n    if (roomCode !== code && !still()) return;   // 玩家已經去做別的（遮罩 12 秒後會收起來）⇒ 不動他的畫面；房號還記著\n    if (casualVerModalKey) return;   // 版本提示開著 ⇒ 等玩家選：先不更新 ⇒ 接著進房；更新並重新載入 ⇒ 網址還留著房號，載入後再進一次\n",
    "\n    rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    await handleReturnToOldRoom({ roomId: code, roomName: code, status: 'playing', seatIdx: null, via: 'email', lastSeenAt: null });\n    if (casualVerModalKey) return;   // 版本提示開著 ⇒ 等玩家選：先不更新 ⇒ 接著進房；更新並重新載入 ⇒ 網址還留著房號，載入後再進一次\n"
   ],
   [
    "\n    rkRoomCode = '';\n    if (auto && oldRoomGone) { rkSetLive(''); onlineError = ''; mode = rkBackMode; return; }   // 其實已經結束 ⇒ 安靜地回到原本的畫面；斷線之類 ⇒ 到積分賽頁說明，那裡有「回到對戰」\n    saveRankedNotice('回不到那一場對戰：' + (onlineError || '房間可能已經結束') + (oldRoomGone ? '。請再按一次「開始配對」。' : '。'));\n    void goto(base + '/ranked', { replaceState: true });\n",
    "\n    rkRoomCode = '';\n    saveRankedNotice('回不到那一場對戰：' + (onlineError || '房間可能已經結束') + '。請再按一次「開始配對」。');\n    void goto(base + '/ranked', { replaceState: true });\n"
   ],
   [
    "\n  // <<< v6751-ranked-return\n  onDestroy(() => { rkBackDead = true; rkLeaving = false; clearTimeout(rkHandoffTimer); clearTimeout(rkReturnTimer); });   // ⭐v6.747 自己先去了別頁 ⇒ 不再導回積分賽頁\n  // >>> v6675-automatch-overlay-stage\n",
    "\n  // <<< v6751-ranked-return\n  onDestroy(() => { rkLeaving = false; clearTimeout(rkHandoffTimer); });   // ⭐v6.747 自己先去了別頁 ⇒ 不再導回積分賽頁\n  // >>> v6675-automatch-overlay-stage\n"
   ],
   [
    "\n    || ((roomData as { autoMatch?: boolean } | null)?.autoMatch === true && String(roomData?.roomName ?? '').startsWith('🏆 積分賽：'))));\n  // ⭐v6.764 從大廳「之前的房間還在」、手輸房號或另一台裝置回到積分賽房 ⇒ 補認房號（個人計時、結果與積分、離開後回積分賽頁都看它）\n  $effect(() => { if (rkGame && (mySeatIdx === 0 || mySeatIdx === 1) && rkRoomCode !== roomCode) { rkRoomCode = roomCode; rkResultText = ''; rkResultGameId = ''; } });\n  // 座位被自己的另一台裝置接走（認不出座位）⇒ 也清掉：這一台之後重新整理不可以把座位搶回來\n  const rkLive = $derived(rkGame && game && mySeatIdx < 2 ? (game.phase === 'game-over' || mySeatIdx < 0 ? '' : roomCode) : null);\n  $effect(() => { if (rkLive !== null) rkSetLive(rkLive); });\n  let rkIdleFor = $state<{ room: string; min: number }>({ room: '', min: 0 });\n",
    "\n    || ((roomData as { autoMatch?: boolean } | null)?.autoMatch === true && String(roomData?.roomName ?? '').startsWith('🏆 積分賽：'))));\n  let rkIdleFor = $state<{ room: string; min: number }>({ room: '', min: 0 });\n"
   ],
   [
    "\n  function reloadCasualSeat() {\n    if (rkGame) { rkSetLive(''); window.location.replace(base + '/ranked'); return; }   // ⭐v6.764 積分賽：多半是另一台裝置接手了 ⇒ 去積分賽頁，要不要接回來由玩家按\n    const url = new URL(window.location.href);\n",
    "\n  function reloadCasualSeat() {\n    const url = new URL(window.location.href);\n"
   ],
   [
    "\n    <!-- ⭐v6.646 自動配對：配對成功後直接顯示「正在進入對戰」，蓋住房間畫面直到開局 -->\n    {#if (rkHandoffWait || rkLeaving || rkReturning) && !cmRoomOverlay}\n      <div class=\"cm-enter-backdrop cm-found-backdrop\" role=\"status\"><div class=\"cm-found\"><h3>{rkLeaving ? '正在回到積分賽…' : rkReturning ? '正在回到對戰…' : '⚔️ 配對成功！'}</h3>{#if !rkLeaving && !rkReturning}<p class=\"cm-left\">正在進入對戰…</p>{/if}</div></div>\n    {/if}\n",
    "\n    <!-- ⭐v6.646 自動配對：配對成功後直接顯示「正在進入對戰」，蓋住房間畫面直到開局 -->\n    {#if (rkHandoffWait || rkLeaving) && !cmRoomOverlay}\n      <div class=\"cm-enter-backdrop cm-found-backdrop\" role=\"status\"><div class=\"cm-found\"><h3>{rkLeaving ? '正在回到積分賽…' : '⚔️ 配對成功！'}</h3>{#if !rkLeaving}<p class=\"cm-left\">正在進入對戰…</p>{/if}</div></div>\n    {/if}\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n    mq.addEventListener('change', onMq);\n    // ⭐v6.764 分頁放在背景超過 1 分鐘再回來（例如電腦打到一半改用手機）⇒ 重讀一次狀態，才看得到「回到對戰」\n    let hidAt = 0;\n    const onVis = () => { if (document.visibilityState !== 'visible') { hidAt = Date.now(); return; } if (loggedIn && !loading && hidAt && Date.now() - hidAt > 60000) void recheck(); hidAt = 0; };\n    document.addEventListener('visibilitychange', onVis);\n    let lastUid: string | null = null;\n",
  "pairs": [
   [
    "\n    mq.addEventListener('change', onMq);\n    // ⭐v6.764 分頁放在背景超過 1 分鐘再回來（例如電腦打到一半改用手機）⇒ 重讀一次狀態，才看得到「回到對戰」\n    let hidAt = 0;\n    const onVis = () => { if (document.visibilityState !== 'visible') { hidAt = Date.now(); return; } if (loggedIn && !loading && hidAt && Date.now() - hidAt > 60000) void recheck(); hidAt = 0; };\n    document.addEventListener('visibilitychange', onVis);\n    let lastUid: string | null = null;\n",
    "\n    mq.addEventListener('change', onMq);\n    let lastUid: string | null = null;\n"
   ],
   [
    "\n    });\n    return () => { if (back) clearTimeout(back); unsub(); mq.removeEventListener('change', onMq); document.removeEventListener('visibilitychange', onVis); loadSeq++; };\n  });\n",
    "\n    });\n    return () => { if (back) clearTimeout(back); unsub(); mq.removeEventListener('change', onMq); loadSeq++; };\n  });\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n        <div class=\"log-body\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n        <div class=\"log-body\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.718</span> <b>強制更新的說明文字更清楚</b><br>首頁「強制更新」的確認視窗改寫說明：清除的只是本網站暫存的版本、對戰程式與圖檔，不會動到瀏覽器其他內容。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.748\"><ul><li>新賽季開始後調整外框規則，會依最新規則檢查，不會誤收仍可使用的外框。</li><li>啟用個人計時的對局：雙方同時需要操作時，其中一方卡住不會影響另一方自動收尾。</li><li>伺服器忙碌時，積分賽頁面恢復得更平穩。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.720\"><ul><li>🔒 只是提示：同名玩家或配對剛更新時，按下去由伺服器判斷，能看的就直接開啟。</li><li>本輪已棄賽的玩家不受回放上鎖限制。</li><li>對局結束時下載復盤若遇到上鎖或需要登入，會顯示對應的說明。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.719\"><ul><li>賽程表上，本輪對手打過的場次回放鈕會顯示「🔒回放」。雙方這一輪打完、或自己已淘汰，就會解鎖。</li><li>自己的場次、和本輪對手無關的場次照常可以看。</li><li>賽事進行中看錦標賽回放需要用 email 帳號登入；賽事結束後的回放維持免登入。</li><li>觀戰不受影響，正在進行的對戰都可以觀戰。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n        <div class=\"log-body\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.764</span> <b>積分賽打到一半，可以直接回到對戰</b><br></summary>\n        <div class=\"log-body\">還有積分賽在進行時，打開積分賽頁會直接顯示「回到對戰」按鈕，換手機、換電腦或過了開放時段都可以回去繼續打。對戰中重新整理頁面，也會自動回到原本的對戰。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.761</span> <b>積分賽按接受後直接進入對戰，要離開只能投降</b><br>積分賽雙方都接受後不能再離開，要走就是投降。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.749\">\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n        <div class=\"log-body\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.719\">\n        <summary><span class=\"ver-badge\">v6.719</span> <b>錦標賽進行中，本輪對手打過的場次暫時不能看回放</b><br>下一輪對手公布後，對手之前打過的場次回放會先上鎖，雙方這一輪打完就開放；賽事進行中看回放需要登入。觀戰照常。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.764\n",
  "pairs": [
   [
    "6.764\n",
    "6.763\n"
   ]
  ]
 }
};

export function revertV6764IfPresent(path, source) {
  const edit = V6764_EDITS[path];
  let text = revertV6765IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6763 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
