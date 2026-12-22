// v6.747 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.746）。
//   歷史守衛的還原鏈由新到舊：revert-v6746 先呼叫本檔，把 v6.747 的改動退回 v6.746。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6748IfPresent } from './revert-v6748-sol-review-fixes.mjs';   // ⭐v6.748：還原鏈由新到舊，先退回 v6.747

export const V6747_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.747';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.747';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.746';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n    async function _rkHistoryFor(email, season, cfg) {\n      const mp = { a: 1, b: 1, createdAt: 1, winner: 1, scored: 1, blockReason: 1, status: 1, voided: 1, before: 1, after: 1, gameId: 1, 'plan.prev.games': 1 };   // ⭐v2.19 gameId：玩家端對自己瀏覽器存的回放用\n      const [ma, mb] = await Promise.all([\n",
  "pairs": [
   [
    "\n    async function _rkHistoryFor(email, season, cfg) {\n      const mp = { a: 1, b: 1, createdAt: 1, winner: 1, scored: 1, blockReason: 1, status: 1, voided: 1, before: 1, after: 1, gameId: 1, 'plan.prev.games': 1 };   // ⭐v2.19 gameId：玩家端對自己瀏覽器存的回放用\n      const [ma, mb] = await Promise.all([\n",
    "\n    async function _rkHistoryFor(email, season, cfg) {\n      const mp = { a: 1, b: 1, createdAt: 1, winner: 1, scored: 1, blockReason: 1, status: 1, voided: 1, before: 1, after: 1, 'plan.prev.games': 1 };\n      const [ma, mb] = await Promise.all([\n"
   ],
   [
    "\n          before: scored ? rt(m.before, side) : null, after: scored ? rt(m.after, side) : null,\n          gameId: typeof m.gameId === 'string' && m.gameId ? m.gameId : null,   // ⭐v2.19（v6.747）\n          oppNick: (pf && pf.nick) || _rkPairNick(opp) || reg(oppEmails[i]) || '玩家',\n",
    "\n          before: scored ? rt(m.before, side) : null, after: scored ? rt(m.after, side) : null,\n          oppNick: (pf && pf.nick) || _rkPairNick(opp) || reg(oppEmails[i]) || '玩家',\n"
   ]
  ]
 },
 "src/lib/ranked/ranked-api.ts": {
  "marker": "\n  oppNick: string; oppTier: number | null;\n  /** ⭐v6.747 計分的是哪一局（對得到這台瀏覽器存的回放才顯示回放鈕；舊伺服器沒有這個欄位） */\n  gameId?: string | null;\n}\n",
  "pairs": [
   [
    "\n  oppNick: string; oppTier: number | null;\n  /** ⭐v6.747 計分的是哪一局（對得到這台瀏覽器存的回放才顯示回放鈕；舊伺服器沒有這個欄位） */\n  gameId?: string | null;\n}\n",
    "\n  oppNick: string; oppTier: number | null;\n}\n"
   ],
   [
    "\n\n/** 網址是不是帶了隱藏參數 ?ranked=1（⭐v6.747 起：積分賽頁配對成功後換到對戰頁時帶上；見 game 頁 rkEntry）。純函式，不發請求。 */\nexport function rankedEntryRequested(search: string | null | undefined): boolean {\n",
    "\n\n/** 網址是不是帶了隱藏參數 ?ranked=1（舊測試入口；⭐v6.742 起線上大廳本身就是正式入口，見 game 頁 rkEntry）。純函式，不發請求。 */\nexport function rankedEntryRequested(search: string | null | undefined): boolean {\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.747';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.747';\n",
    "\n */\nexport const VERSION = '6.746';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
  "pairs": [
   [
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { takeRankedHandoff, hasRankedHandoff, saveRankedNotice, markRankedReturn, rankedReplayIdOf } from '$lib/ranked/ranked-match-client';   // ⭐v6.747\n  import { VERSION } from '$lib/version';\n",
    "\n  import { shareStateIdentity } from '$lib/game/state-share';\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n      if (_dpr) void openDeckPostReplay(_dpr);\n      const _rkr = rankedReplayIdOf(window.location.search);   // ⭐v6.747 從積分賽頁「▶ 回放」進來：這台瀏覽器存的回放，看完回積分賽頁\n      if (_rkr) void playSavedReplay(_rkr, true);\n    } catch { /* ignore */ }\n",
    "\n      if (_dpr) void openDeckPostReplay(_dpr);\n    } catch { /* ignore */ }\n"
   ],
   [
    "\n      if (u) authInitializing = false;\n      if (u) rkResumeHandoff(u.isAnonymous ? '' : u.uid);   // ⭐v6.747 積分賽頁配對成功 ⇒ 接手建房／進房（牌組由交接資料帶來，不等下面的雲端同步）\n      tAuthResolved = true;   // ⭐v6.509 第一次收到登入狀態（含「沒登入」）⇒ 錦標賽才決定要不要顯示登入表單\n",
    "\n      if (u) authInitializing = false;\n      tAuthResolved = true;   // ⭐v6.509 第一次收到登入狀態（含「沒登入」）⇒ 錦標賽才決定要不要顯示登入表單\n"
   ],
   [
    "\n    if (dpReturnIfAny()) return;   // ⭐v6.583 從牌組公布欄來的 ⇒ 回到那一篇投稿\n    if (rkReplayBack) { rkReplayBack = false; void goto(base + '/ranked'); return; }   // ⭐v6.747\n    // ⭐v6.560 一般對戰的復盤：回到「開始對戰 → 🎞️ 復盤」清單（不碰錦標賽的大廳狀態）\n",
    "\n    if (dpReturnIfAny()) return;   // ⭐v6.583 從牌組公布欄來的 ⇒ 回到那一篇投稿\n    // ⭐v6.560 一般對戰的復盤：回到「開始對戰 → 🎞️ 復盤」清單（不碰錦標賽的大廳狀態）\n"
   ],
   [
    "\n  }\n  // ⭐v6.747 積分賽房離開後回積分賽頁（只走一次；取代這一筆瀏覽紀錄 ⇒ 按返回不會又回到空的對戰頁）\n  let rkLeaving = $state(false), rkWent = false;\n  function rkGoBack() {\n    if (!rkLeaving || rkWent) return;\n    rkWent = true;   // 遮罩留到換頁完成（積分賽頁還在載入時，大廳不會閃出來）\n    markRankedReturn();\n    setTimeout(() => { if (rkLeaving) window.location.replace(base + '/ranked'); }, 8000);   // 換頁一直沒完成（程式檔載不下來）⇒ 改用整頁載入，不會停在沒有按鈕的畫面\n    void Promise.resolve(goto(base + '/ranked', { replaceState: true })).catch(() => {}).finally(() => { rkLeaving = false; });\n  }\n  let rkReplayBack = false;   // ⭐v6.747 這份回放是從積分賽頁打開的 ⇒ 離開時回積分賽頁\n  async function playSavedReplay(id: string, fromRanked = false) {\n    if (replayLoading) return;\n    dpReturnPost = null;   // ⭐v6.583（審查 P3-6）\n    rkReplayBack = false;\n    replayLobbyMsg = '';\n    const data = await loadReplay(id);\n    if (!data && fromRanked) { saveRankedNotice('讀不到這份回放（可能已被較新的對戰取代，或瀏覽器資料被清除）'); void goto(base + '/ranked', { replaceState: true }); return; }\n    if (!data) { replayLobbyMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n    rkReplayBack = fromRanked;\n    replayLobbyOpen = false;\n",
    "\n  }\n  async function playSavedReplay(id: string) {\n    if (replayLoading) return;\n    dpReturnPost = null;   // ⭐v6.583（審查 P3-6）\n    replayLobbyMsg = '';\n    const data = await loadReplay(id);\n    if (!data) { replayLobbyMsg = '讀不到這份復盤（可能已被刪除或瀏覽器資料被清除）'; return; }\n    replayLobbyOpen = false;\n"
   ],
   [
    "\n  });\n  /**\n   * ⭐v6.747 積分賽頁（/ranked）配對成功、雙方都接受後換到這裡：接手同一筆配對，後面的建房／進房／帶牌組／準備都走原本那一套（cmApply）。\n   *   過期、不是這個帳號 ⇒ 說明原因，畫面是帶積分賽卡片的大廳，可以在這裡重新配對。\n   */\n  let rkHandoffWait = $state(rkEntryUrl && casualMatchAvailable() && hasRankedHandoff(Date.now()));   // 一打開就蓋住畫面，等登入狀態回來（約一秒內）\n  let rkHandoffTimer: ReturnType<typeof setTimeout> | undefined, rkLateCancel = false;\n  /** 積分賽頁排隊用的那一副（已核對過雲端版本）。本機那份可能是舊的、之後的雲端同步也會整份換掉 decks ⇒ 這一輪配對套牌只認這一副。 */\n  let rkHandoffDeck: { gen: number; deck: Deck } | null = null;\n  if (rkHandoffWait) {\n    mode = 'online';\n    // 12 秒還沒有登入狀態 ⇒ 不再蓋著、說明原因；取消要有登入身分才送得出去 ⇒ 記下來，登入狀態一回來就送（送不出去時伺服器 25 秒後自己取消）\n    rkHandoffTimer = setTimeout(() => { if (!rkHandoffWait) return; rkHandoffWait = false; rkLateCancel = true; takeRankedHandoff('', Date.now()); cmError = '進入對戰逾時，請重新配對'; }, 12000);\n  }\n  function rkResumeHandoff(uid: string) {\n    if (rkLateCancel) { rkLateCancel = false; if (uid) void casualMatchLeave({}, 'ranked'); return; }\n    if (!rkHandoffWait) return;\n    rkHandoffWait = false;\n    clearTimeout(rkHandoffTimer);\n    const h = takeRankedHandoff(uid, Date.now());\n    mode = 'online';\n    if (!h) { cmError = '配對已失效，請重新配對'; return; }\n    rkAutoOpened = true;\n    myName = h.name; cmDeckId = h.deckId; cmFirstPref = h.firstPref; cmKind = 'ranked'; cmFormKind = 'ranked';\n    cmError = ''; cmNotice = '';\n    const gen = ++cmGen;\n    rkHandoffDeck = { gen, deck: h.deck };\n    cmApply(h.view, gen, ++cmReqSeq);\n  }\n  // ⭐v6.694 積分賽房的對局「雙方都完成開局」⇒ 登記一次（伺服器鎖定第一次正式開局的對局，之後換局不計分）\n",
    "\n  });\n  // ⭐v6.694 積分賽房的對局「雙方都完成開局」⇒ 登記一次（伺服器鎖定第一次正式開局的對局，之後換局不計分）\n"
   ],
   [
    "\n    myDeckId = cmDeckId;\n    const _hd = typeof rkHandoffDeck !== 'undefined' && rkHandoffDeck?.gen === _g ? rkHandoffDeck.deck : undefined;   // ⭐v6.747 積分賽頁帶過來的那一副\n    const ok = await handleSetDeck(_hd);\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n",
    "\n    myDeckId = cmDeckId;\n    const ok = await handleSetDeck();\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n"
   ],
   [
    "\n        if (roomCode !== _code || roomData?.status !== 'lobby' || roomData?.seats?.[1]?.uid) return;\n        if (cmKind === 'ranked') saveRankedNotice('對手沒有進房，已取消這次配對，可以重新開始。');   // ⭐v6.747 離開積分賽房會回積分賽頁，說明在那裡顯示\n        leaveOnlineGame().catch(() => { /* noop */ });\n",
    "\n        if (roomCode !== _code || roomData?.status !== 'lobby' || roomData?.seats?.[1]?.uid) return;\n        leaveOnlineGame().catch(() => { /* noop */ });\n"
   ],
   [
    "\n  // <<< v6645-casual-automatch\n  onDestroy(() => { rkLeaving = false; clearTimeout(rkHandoffTimer); });   // ⭐v6.747 自己先去了別頁 ⇒ 不再導回積分賽頁\n  // >>> v6675-automatch-overlay-stage\n",
    "\n  // <<< v6645-casual-automatch\n  // >>> v6675-automatch-overlay-stage\n"
   ],
   [
    "\n  /** ⭐v6.599（審查 P3-1）回傳「牌組有沒有真的套上座位」——沒套上就不帶入先後攻偏好。 */\n  async function handleSetDeck(given?: Deck): Promise<boolean> {\n    if (!roomCode || !myDeckId) { return false; }\n    const deck = given?.id === myDeckId ? given : allDecks.find(d => d.id === myDeckId);\n    if (!deck) return false;\n",
    "\n  /** ⭐v6.599（審查 P3-1）回傳「牌組有沒有真的套上座位」——沒套上就不帶入先後攻偏好。 */\n  async function handleSetDeck(): Promise<boolean> {\n    if (!roomCode || !myDeckId) { return false; }\n    const deck = allDecks.find(d => d.id === myDeckId);\n    if (!deck) return false;\n"
   ],
   [
    "\n    const _leavingRoomCode = roomCode;\n    // ⭐v6.747 積分賽房 ⇒ 離開後回積分賽頁：等離房（棄賽）寫完再換頁，最多等 2 秒（整頁載入時換太早會把請求切斷）\n    const _rkBack = (typeof rkRoomCode !== 'undefined') && !!rkRoomCode && rkRoomCode === roomCode;\n    if (_rkBack) { rkLeaving = true; rkWent = false; setTimeout(rkGoBack, 2000); }\n    // ⭐v6.582（審查 P2-1）：我有一個還在等回應的重新開局提議（例如剛「認輸並提議重新開局」）⇒ 離開前撤回，\n",
    "\n    const _leavingRoomCode = roomCode;\n    // ⭐v6.582（審查 P2-1）：我有一個還在等回應的重新開局提議（例如剛「認輸並提議重新開局」）⇒ 離開前撤回，\n"
   ],
   [
    "\n    }\n    if (_rkBack) rkGoBack();   // ⭐v6.747 離房寫完了\n    // v5.321: 不清空 roomNameInput, 從 localStorage 讀回上次值\n",
    "\n    }\n    // v5.321: 不清空 roomNameInput, 從 localStorage 讀回上次值\n"
   ],
   [
    "\n    <!-- ⭐v6.646 自動配對：配對成功後直接顯示「正在進入對戰」，蓋住房間畫面直到開局 -->\n    {#if (rkHandoffWait || rkLeaving) && !cmRoomOverlay}\n      <div class=\"cm-enter-backdrop cm-found-backdrop\" role=\"status\"><div class=\"cm-found\"><h3>{rkLeaving ? '正在回到積分賽…' : '⚔️ 配對成功！'}</h3>{#if !rkLeaving}<p class=\"cm-left\">正在進入對戰…</p>{/if}</div></div>\n    {/if}\n    {#if cmRoomOverlay}\n",
    "\n    <!-- ⭐v6.646 自動配對：配對成功後直接顯示「正在進入對戰」，蓋住房間畫面直到開局 -->\n    {#if cmRoomOverlay}\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  } from '$lib/ranked/ranked-api';\n  import RankedMatchPanel from '$lib/ranked/RankedMatchPanel.svelte';\n  import { rankedReplayMap, takeRankedReturn, RANKED_RETURN_REFRESH_MS } from '$lib/ranked/ranked-match-client';\n  import { casualMatchAvailable } from '$lib/casual-match/match-api';\n  import { listReplays } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n",
  "pairs": [
   [
    "\n  } from '$lib/ranked/ranked-api';\n  import RankedMatchPanel from '$lib/ranked/RankedMatchPanel.svelte';\n  import { rankedReplayMap, takeRankedReturn, RANKED_RETURN_REFRESH_MS } from '$lib/ranked/ranked-match-client';\n  import { casualMatchAvailable } from '$lib/casual-match/match-api';\n  import { listReplays } from '$lib/game/replay-store';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n",
    "\n  } from '$lib/ranked/ranked-api';\n  import { rankedWindowText, rankedProgress, rankedTierClass, rankedTimeText, rankedRewardRule, rankedRewardNote } from '$lib/ranked/ranked-view';\n"
   ],
   [
    "\n  let rewards = $state<RankedRewardRow[]>([]);   // ⭐v6.746 錦標賽獎勵\n  let replays = $state<Map<string, string>>(new Map());   // ⭐v6.747 這台瀏覽器存的回放：對局 id → 回放 id\n  let uid = $state('');\n",
    "\n  let rewards = $state<RankedRewardRow[]>([]);   // ⭐v6.746 錦標賽獎勵\n  let uid = $state('');\n"
   ],
   [
    "\n\n  const readStatus = () => rankedStatus();   // 沒登入也讀（階級名稱、開放時段要用；伺服器沒有 token 時不讀個人資料）\n  const readAll = (isLogged: boolean) => Promise.all([readStatus(), rankedLeaderboard(), isLogged ? rankedHistory() : Promise.resolve(null)]);\n  async function load(isLogged: boolean) {\n",
    "\n\n  async function load(isLogged: boolean) {\n"
   ],
   [
    "\n    loading = true;\n    const [st, lb, hs] = await readAll(isLogged);\n    if (seq !== loadSeq) return;   // 讀取期間換了帳號 ⇒ 舊結果不採用\n",
    "\n    loading = true;\n    const [st, lb, hs] = await Promise.all([\n      rankedStatus(),   // 沒登入也讀（階級名稱、開放時段要用；伺服器沒有 token 時不讀個人資料）\n      rankedLeaderboard(),\n      isLogged ? rankedHistory() : Promise.resolve(null),\n    ]);\n    if (seq !== loadSeq) return;   // 讀取期間換了帳號 ⇒ 舊結果不採用\n"
   ],
   [
    "\n    loading = false;\n    await readReplays(seq);\n  }\n  /** 這台瀏覽器存的回放（只讀瀏覽器自己的資料，不發請求）。 */\n  async function readReplays(seq: number) { if (!hist?.length) return; const l = await listReplays().catch(() => []); if (seq === loadSeq) replays = rankedReplayMap(l); }\n\n  /** ⭐v6.747 只重讀狀態（開放時間到了、或剛才讀失敗）。⚠ 不可用 load()：它會把整頁換成「讀取中」⇒ 配對卡片重建、進行中的配對被取消。 */\n  async function recheck() { const seq = loadSeq, st = await readStatus(); if (seq === loadSeq && st) status = st; }\n  /** ⭐v6.747 剛打完一場回來：結算要等對手那邊回報 ⇒ 稍後安靜地補讀一次（只有這一次）。 */\n  async function refreshQuiet() {\n    const seq = loadSeq, [st, lb, hs] = await readAll(loggedIn);\n    if (seq !== loadSeq) return;\n    if (st) status = st;\n    if (lb) board = lb;\n    if (hs) { hist = hs.rows; rewards = hs.rewards; await readReplays(seq); }   // 剛打完的那一場也要有回放鈕\n  }\n",
    "\n    loading = false;\n  }\n"
   ],
   [
    "\n  onMount(() => {\n    const back = takeRankedReturn() ? setTimeout(() => { void refreshQuiet(); }, RANKED_RETURN_REFRESH_MS) : null;\n    const mq = matchMedia(WIDE_QUERY);\n",
    "\n  onMount(() => {\n    const mq = matchMedia(WIDE_QUERY);\n"
   ],
   [
    "\n    });\n    return () => { if (back) clearTimeout(back); unsub(); mq.removeEventListener('change', onMq); loadSeq++; };\n  });\n",
    "\n    });\n    return () => { unsub(); mq.removeEventListener('change', onMq); loadSeq++; };\n  });\n"
   ],
   [
    "\n    {/snippet}\n  </PageHeader>\n",
    "\n    {/snippet}\n    {#snippet actions()}\n      {#if status?.visible && status.season}<a href=\"{base}/game?mode=online&ranked=1\">⚔️ 開始積分賽配對</a>{/if}\n    {/snippet}\n  </PageHeader>\n"
   ],
   [
    "\n  {:else}\n    <div class=\"grid\" class:wide>\n      <!-- ⭐v6.747 配對直接在本頁。⚠ 寬窄版都在同一個位置、只由格線決定擺哪裡：放進 {#if wide} 裡的話，手機旋轉或縮放視窗會重建卡片 ⇒ 配對被取消 -->\n      <!--   測試站沒有連線伺服器 ⇒ 不顯示 -->\n      {#if casualMatchAvailable()}\n        <div class=\"c-match\">\n          {#if status?.visible}<RankedMatchPanel {status} {uid} onrecheck={recheck} />\n          {:else if !status}<section class=\"card\"><p class=\"rk-muted\">暫時讀不到積分賽的狀態。</p><button type=\"button\" class=\"rk-retry\" onclick={() => { void recheck(); }}>重新讀取</button></section>{/if}\n        </div>\n      {/if}\n      {#if !wide}\n        <div class=\"seg\" role=\"tablist\" aria-label=\"積分賽\">\n          <button type=\"button\" role=\"tab\" aria-selected={tab === 'me'} class:on={tab === 'me'} onclick={() => { tab = 'me'; }}>我的積分</button>\n          <button type=\"button\" role=\"tab\" aria-selected={tab === 'board'} class:on={tab === 'board'} onclick={() => { tab = 'board'; }}>排行榜</button>\n        </div>\n      {/if}\n      {#if wide || tab === 'me'}\n",
    "\n  {:else}\n    {#if !wide}\n      <div class=\"seg\" role=\"tablist\" aria-label=\"積分賽\">\n        <button type=\"button\" role=\"tab\" aria-selected={tab === 'me'} class:on={tab === 'me'} onclick={() => { tab = 'me'; }}>我的積分</button>\n        <button type=\"button\" role=\"tab\" aria-selected={tab === 'board'} class:on={tab === 'board'} onclick={() => { tab = 'board'; }}>排行榜</button>\n      </div>\n    {/if}\n    <div class=\"grid\" class:wide>\n      {#if wide || tab === 'me'}\n"
   ],
   [
    "\n                      </div>\n                      {#if r.gameId && replays.has(r.gameId)}<a class=\"rp\" href=\"{base}/game?rkreplay={encodeURIComponent(replays.get(r.gameId) ?? '')}\" aria-label={'看回放：對 ' + r.oppNick}>▶<span class=\"rp-t\">&nbsp;回放</span></a>{/if}\n                      <div class=\"h-delta\">\n",
    "\n                      </div>\n                      <div class=\"h-delta\">\n"
   ],
   [
    "\n                </ul>\n                {#if hist.some((r) => r.gameId && replays.has(r.gameId))}<p class=\"note\">有「▶ 回放」的是存在這台裝置瀏覽器裡的對戰（線上對戰保留最近 10 場）。</p>{/if}\n              {/if}\n",
    "\n                </ul>\n              {/if}\n"
   ],
   [
    "\n      {#if wide || tab === 'board'}\n        <div class=\"col c-board\">\n          <section class=\"card\" aria-label=\"排行榜\">\n",
    "\n      {#if wide || tab === 'board'}\n        <div class=\"col\">\n          <section class=\"card\" aria-label=\"排行榜\">\n"
   ],
   [
    "\n  .seg button.on { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  .grid.wide { display: grid; grid-template-columns: 400px minmax(0, 1fr); grid-template-rows: auto 1fr; gap: 0 20px; align-items: start; }\n  .grid.wide > .col { grid-column: 1; }\n  .grid.wide > .c-board { grid-column: 2; grid-row: 1 / span 2; }\n  .col { min-width: 0; }\n",
    "\n  .seg button.on { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }\n  .grid.wide { display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 20px; align-items: start; }\n  .col { min-width: 0; }\n"
   ],
   [
    "\n  .h-sub { font-size: 12px; color: var(--ui-text-muted); }\n  .rp { flex: none; display: inline-flex; align-items: center; min-height: 32px; box-sizing: border-box; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--ui-accent); color: var(--ui-accent); font-size: 12px; font-weight: 700; text-decoration: none; white-space: nowrap; }\n  @media (max-width: 379px) { .rp { min-width: 36px; justify-content: center; } .rp-t { display: none; } }\n  .h-delta { flex: none; min-width: 74px; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }\n  .h-delta b { display: block; font-size: 14px; color: var(--ui-text-muted); }\n",
    "\n  .h-sub { font-size: 12px; color: var(--ui-text-muted); }\n  .h-delta { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }\n  .h-delta b { display: block; font-size: 14px; color: var(--ui-text-muted); }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n        <div class=\"log-body\">小霞的暴鯉龍、蟲蟲恐慌等招式在結算後才顯示確切傷害。烏賊王附有燃火能量，使用技能操控借用極限鑽時，依官方判例造成 330 點傷害。其他同類招式的增傷與追加傷害亦已校正。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n        <div class=\"log-body\">小霞的暴鯉龍、蟲蟲恐慌等招式在結算後才顯示確切傷害。烏賊王附有燃火能量，使用技能操控借用極限鑽時，依官方判例造成 330 點傷害。其他同類招式的增傷與追加傷害亦已校正。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.690</span> <b>修正寶可夢道具無法附加時仍亮黃框</b><br>場上沒有合法附加對象時，相關道具不會顯示可使用。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.733\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.729\">・大廳與對戰聊天室顯示玩家頭像，系統訊息保留獨立顏色。<br>・還有歷史訊息時可點選「載入更早的訊息」。<br>・每帳號 10 秒最多 4 則、60 秒最多 8 則，單則最多 100 字。達限時保留草稿並顯示等待時間。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.697\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.697\"><ul><li>對手用配樂之笛、歡迎舞等效果放到自己場上的【基礎】寶可夢，下一個自己的回合就可以進化（原本要再多等一回合）。</li><li>「這個回合從備戰區換到戰鬥場」等只算當回合的狀態，也改成在那個回合結束時清除，不會被帶進下一個回合。</li><li>雙方最初的回合仍然不能進化，規則不變。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.691\">小霞的暴鯉龍、蟲蟲恐慌等招式在結算後才顯示確切傷害。烏賊王附有燃火能量，使用技能操控借用極限鑽時，依官方判例造成 330 點傷害。其他同類招式的增傷與追加傷害亦已校正。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n        <div class=\"log-body\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.747</span> <b>積分賽頁直接配對、最近對戰可看回放</b><br>積分賽分頁直接選牌組、開始配對，雙方都接受後才進入對戰畫面。</summary>\n        <div class=\"log-body\"><ul><li>配對、搜尋中、接受或拒絕對手都在積分賽分頁完成，等待時可以繼續看排行榜；離開積分賽對戰後回到積分賽分頁。</li><li>最近 20 場：這台裝置瀏覽器有存回放的場次，會出現「▶ 回放」按鈕。</li><li>手機版配對卡片與按鈕依小螢幕重新排列。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.746</span> <b>錦標賽名次可獲得積分賽積分</b><br>網站賽打進四強、社群賽奪冠，可獲得積分賽積分（實際分數以積分賽頁公布為準）。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.733\">\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n        <div class=\"log-body\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.691\">\n        <summary><span class=\"ver-badge\">v6.691</span> <b>修正隱藏牌傷害預估與借用招式的增傷判定</b><br>嘩啦嘩啦恐慌等招式在翻牌前顯示傷害未定。烏賊王的技能操控依原招式費用判定增傷。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.747\n",
  "pairs": [
   [
    "6.747\n",
    "6.746\n"
   ]
  ]
 }
};

export function revertV6747IfPresent(path, source) {
  const edit = V6747_EDITS[path];
  let text = revertV6748IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6747 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
