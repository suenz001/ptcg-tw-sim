// v6.676 的精確歷史還原（審查遺留項目收尾：+page.svelte、ai.ts、notify.ts、match-api.ts），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 3ae0a953（v6.675）。
// 鏈：v6.677 起由 revert-v6677 接在本檔前面；revert-v6675 的 revertV6675IfPresent 會先呼叫本檔。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6677IfPresent } from './revert-v6677-pool-cipher.mjs';   // v6.677 由新到舊

export const V6676_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "  .cm-found .cm-err{ font-size:.75rem; color:#ff9a9a; margin:0 0 .6rem; word-break:break-all; }\n  /* v6.676 對戰畫面錯誤保護（svelte:boundary 的 failed 畫面） */\n  .battle-crash{ max-width:520px; margin:12vh auto 0; padding:1.2rem 1.4rem; border-radius:12px; background:#1a2233; color:#e8ecf2; border:1px solid #c0392b; text-align:center; }\n  .battle-crash h3{ margin:0 0 .6rem; color:#ff9a9a; }\n  .battle-crash-msg{ font-family:ui-monospace,monospace; font-size:.8rem; word-break:break-all; background:#0c1424; padding:.5rem; border-radius:6px; margin:0 0 .6rem; }\n  .battle-crash .form-btns{ display:flex; gap:.6rem; justify-content:center; flex-wrap:wrap; margin-top:.6rem; }\n  /* 展開狀態：完整 inline 表單 */\n",
   "  .cm-found .cm-err{ font-size:.75rem; color:#ff9a9a; margin:0 0 .6rem; word-break:break-all; }\n  /* 展開狀態：完整 inline 表單 */\n"
  ],
  [
   "</div>\n<!-- >>> v6676-battle-boundary -->\n{#snippet failed(err, reset)}\n  <div class=\"battle-crash\" role=\"alert\">\n    <h3>⚠ 對戰畫面發生錯誤</h3>\n    <p class=\"battle-crash-msg\">{battleCrashText(err)}</p>\n    <p class=\"muted small\">可以先按「再試一次」；還是不行就按「重新整理頁面」（連線對戰與錦標賽會接回原本的對局）。方便的話，請把這個畫面截圖回報給站長。</p>\n    <div class=\"form-btns\">\n      <!-- v6.676 審查 P2-2：一次性的錯誤可以按「再試一次」重畫對戰畫面（不必重新整理、本機對戰也不會整局不見） -->\n      <button class=\"btn-primary\" onclick={() => reset()}>↻ 再試一次</button>\n      <button class=\"btn-secondary\" onclick={() => location.reload()}>🔄 重新整理頁面</button>\n      {#if mode === 'online' && onlineStep === 'room' && !isTournament}<button class=\"btn-secondary\" onclick={() => { leaveOnlineGame().catch(() => { /* noop */ }); }}>離開對戰</button>{/if}\n      {#if mode !== 'online' && !isTournament}<button class=\"btn-secondary\" onclick={() => { game = null; mode = null; }}>回到選單</button>{/if}\n      {#if isTReplay}<button class=\"btn-secondary\" onclick={() => tExitReplay()}>離開回放</button>{/if}\n    </div>\n  </div>\n{/snippet}\n</svelte:boundary>\n<!-- <<< v6676-battle-boundary -->\n{/if}\n",
   "</div>\n{/if}\n"
  ],
  [
   "            <label for=\"notify-enabled\">🔔 錦標賽背景通知：</label>\n            <input id=\"notify-enabled\" type=\"checkbox\" checked={notifyEnabled && notifyPerm === 'granted'}\n              onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />\n            <span class=\"small\" style=\"color:#9aa3b0\">（測試與診斷請到錦標賽大廳的「🪪 個人」）</span>\n",
   "            <label for=\"notify-enabled\">🔔 錦標賽背景通知：</label>\n            <input id=\"notify-enabled\" type=\"checkbox\" checked={notifyEnabled}\n              onchange={(e) => onNotifyToggle(e.currentTarget.checked)} />\n            <span class=\"small\" style=\"color:#9aa3b0\">（測試與診斷請到錦標賽大廳的「🪪 個人」）</span>\n"
  ],
  [
   "{:else}\n<!-- >>> v6676-battle-boundary：對戰畫面任何一處在算畫面或跑效果時出錯 ⇒ 改顯示錯誤訊息與「重新整理／離開對戰」，\n     不再讓大廳＋配對遮罩卡在畫面上、整頁停止更新（v6.675 審查：Svelte 5 先建新分支後拆舊分支，建對戰畫面時出錯，舊畫面會留著）。 -->\n<svelte:boundary onerror={onBattleRenderError}>\n<!-- <<< v6676-battle-boundary -->\n<div class=\"battle-root\" class:tablet-layout={isTabletLayout && !isFableGeom} class:zoomed={gameZoom !== 1} style=\"--game-zoom: {gameZoom};\">\n",
   "{:else}\n<div class=\"battle-root\" class:tablet-layout={isTabletLayout && !isFableGeom} class:zoomed={gameZoom !== 1} style=\"--game-zoom: {gameZoom};\">\n"
  ],
  [
   "                disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n                onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />   <!-- v6.676 審查 P3-2：權限被拒時把勾選框拉回實際狀態 -->\n              <span>報到開始、輪到你可以進場、對戰中輪到你行動時提醒我</span>\n",
   "                disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n                onchange={(e) => onNotifyToggle(e.currentTarget.checked)} />\n              <span>報到開始、輪到你可以進場、對戰中輪到你行動時提醒我</span>\n"
  ],
  [
   "            <label class=\"tourn-nt-toggle\">\n              <input type=\"checkbox\" checked={notifyEnabled && notifyPerm === 'granted'}\n                disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n",
   "            <label class=\"tourn-nt-toggle\">\n              <input type=\"checkbox\" checked={notifyEnabled}\n                disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n"
  ],
  [
   "  // <<< v6675-automatch-overlay-stage\n  // >>> v6676-battle-boundary\n  // ⭐v6.676 對戰畫面的錯誤保護（svelte:boundary）：記下錯誤（主控台＋本分頁的 sessionStorage，方便事後查），畫面改顯示錯誤與重新整理鈕。\n  //   不打任何請求。\n  function battleCrashText(err: unknown): string {\n    // ⚠ 這段在 failed 畫面裡執行：自己絕不能再丟錯（外面沒有第二層保護，會變白屏）\n    try {\n      const e = err as { message?: unknown; stack?: unknown } | null;\n      const m = String(e?.message ?? err ?? '未知錯誤');\n      const at = String(e?.stack ?? '').split('\\n').find((l) => /\\.(js|ts|svelte)/.test(l))?.trim().split('/').pop() ?? '';\n      return (m + (at ? ' @' + at : '')).slice(0, 240);\n    } catch { return '未知錯誤'; }\n  }\n  function onBattleRenderError(err: unknown) {\n    try { console.error('[battle-boundary]', err); } catch { /* noop */ }\n    try { sessionStorage.setItem('ptcg.battleCrash', JSON.stringify({ at: Date.now(), v: VERSION, msg: battleCrashText(err) })); } catch { /* noop */ }\n  }\n  // ⭐v6.676（審查 P3-3）玩家到瀏覽器設定改了通知權限再回來 ⇒ 回前景時重讀一次（只讀本機，不打請求）\n  $effect(() => {\n    if (typeof document === 'undefined') return;\n    const onVis = () => { if (document.visibilityState === 'visible') notifyPerm = getNotifyPermission(); };\n    document.addEventListener('visibilitychange', onVis);\n    return () => document.removeEventListener('visibilitychange', onVis);\n  });\n  // <<< v6676-battle-boundary\n\n",
   "  // <<< v6675-automatch-overlay-stage\n\n"
  ],
  [
   "          cmError = _myIdx === 0 ? '對手已離開房間，請重新開始自動配對' : '對戰位置被別人佔走了，請重新開始自動配對';\n          cmStop(false, true);   // ⭐v6.676（v6.675 複審）join 狀態也通知伺服器取消（與其他失敗路徑一致）\n          return;\n",
   "          cmError = _myIdx === 0 ? '對手已離開房間，請重新開始自動配對' : '對戰位置被別人佔走了，請重新開始自動配對';\n          cmStop();\n          return;\n"
  ],
  [
   "    if (!_fpOk) { cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    await setSeatReady(roomCode, true).catch((e: any) => { if (_stale()) return; cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });   // ⭐v6.676 已離開 ⇒ 不寫過時的錯誤\n  }\n",
   "    if (!_fpOk) { cmHideRoomOverlay(); onlineError = '先後攻設定失敗，請在房間裡確認後按準備'; return; }\n    await setSeatReady(roomCode, true).catch((e: any) => { cmHideRoomOverlay(); onlineError = e?.message ?? '自動準備失敗，請手動按準備'; });\n  }\n"
  ],
  [
   "    const ok = await handleSetDeck();\n    if (_stale()) { if (!ok) onlineError = ''; return; }   // ⭐v6.676（v6.675 複審 P3-a）已經離開 ⇒ 套牌失敗的訊息跟現況無關，不留在大廳\n    if (!ok) { cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n",
   "    const ok = await handleSetDeck();\n    if (_stale()) return;\n    if (!ok) { cmHideRoomOverlay(); return; }   // 牌組沒套上 ⇒ 露出房間畫面讓玩家處理（handleSetDeck 會寫錯誤訊息）\n"
  ],
  [
   "    (!!pushSelfTestMsg && !pushSelfTestMsg.ok && !pushSelfTestMsg.neutral && notifyDiag?.serverStage !== 'server-disabled')\n    // ⭐v6.676（v6.674 複審 P3-2）封鎖／不支援／登記失敗要等診斷讀回來才判斷（不支援的瀏覽器剛進頁時權限會先讀成 denied ⇒ 閃一下「被封鎖」）\n    || (notifyOverall !== 'on' && (!!notifyDiag || notifyOverall === 'off' || notifyOverall === 'ios') && !(notifyOverall === 'server-missing' && (!_pushSubTried || notifyDiag?.serverStage === 'server-disabled')))));\n  // 報名後、以及推播登記完成（_pushSubDone 變 true）後重新檢查（純本機檢查，不打伺服器）\n",
   "    (!!pushSelfTestMsg && !pushSelfTestMsg.ok && !pushSelfTestMsg.neutral && notifyDiag?.serverStage !== 'server-disabled')\n    || (notifyOverall !== 'on' && !(notifyOverall === 'server-missing' && (!_pushSubTried || notifyDiag?.serverStage === 'server-disabled')))));\n  // 報名後、以及推播登記完成（_pushSubDone 變 true）後重新檢查（純本機檢查，不打伺服器）\n"
  ]
 ],
 "src/lib/game/ai.ts": [
  [
   "  //   又用「能量轉移」把戰鬥位的能量搬走、用交替類物品把打得動的戰鬥位換下場）。中央判定 actionWeakensAttackThisTurn。\n  // >>> v6676-ai-hot-blood\n  // ⭐v6.676（v6.673 審查 P3-3）吉憲的熱血唯一能選的是自己的戰鬥寶可夢 ⇒ 不打（白白把戰鬥寶可夢連能量送回牌庫）。\n  trainerIids = trainerIids.filter(iid => !aiHotBloodOnlyActive(state, myIdx, iid, pool));\n  // <<< v6676-ai-hot-blood\n  trainerIids = trainerIids.filter(iid => !actionWeakensAttackThisTurn(state, myIdx, { type: 'PLAY_TRAINER', iid }, pool));\n",
   "  //   又用「能量轉移」把戰鬥位的能量搬走、用交替類物品把打得動的戰鬥位換下場）。中央判定 actionWeakensAttackThisTurn。\n  trainerIids = trainerIids.filter(iid => !actionWeakensAttackThisTurn(state, myIdx, { type: 'PLAY_TRAINER', iid }, pool));\n"
  ],
  [
   "// ── 主要入口 ──────────────────────────────────────────────────────────────────\n\n// >>> v6676-ai-hot-blood\n// （單獨一行 import，不動既有 import 區塊：舊版守衛的還原錨點綁在那裡）\nimport { applyAction } from './engine';   // ⭐v6.676 吉憲的熱血：讀引擎開出來的候選（不另寫一份判準）\nimport { cloneState as _v6676Clone, withIsolatedRandom as _v6676Iso } from './ai-eval';   // 試打一律複製盤面＋隔離亂數（與 ai-eval 模擬同規矩）\n/**\n * ⭐v6.676 吉憲的熱血打出去之後，能選的寶可夢是不是只有自己的戰鬥寶可夢？\n *   候選直接讀引擎打出這張卡開出來的選擇視窗（與玩家畫面同一份候選，不另寫屬性判準）；只有這張卡才試打。\n */\nexport function aiHotBloodOnlyActive(state: GameState, me: 0 | 1, iid: string, pool: Map<string, Card>): boolean {\n  const inst = state.players[me].hand.find((c) => c.iid === iid);\n  if (!inst || pool.get(inst.cardId)?.name !== '吉憲的熱血') return false;\n  try {\n    const r = _v6676Iso(() => applyAction(_v6676Clone(state), { type: 'PLAY_TRAINER', iid }, pool)) as GameState | { state: GameState };\n    const after = (r && 'state' in r ? r.state : r) as GameState;\n    const ps = after?.pendingSelection;\n    if (ps?.effectKey !== 'm7-hot-blood-return') return false;\n    const v = (ps.params?.validIids ?? []) as string[];\n    const act = state.players[me].active?.iid;\n    return v.length > 0 && !!act && v.every((x) => x === act);\n  } catch { return false; }\n}\n// <<< v6676-ai-hot-blood\n\n",
   "// ── 主要入口 ──────────────────────────────────────────────────────────────────\n\n"
  ]
 ],
 "src/lib/notify.ts": [
  [
   "  }\n}\n\n/** ⭐v6.676 推播服務呼叫的上限（毫秒）。 */\nexport const PUSH_STEP_TIMEOUT_MS = 15000;\n/** ⭐v6.676 給瀏覽器推播服務的呼叫加上限：逾時就丟出「<步驟> timeout」（由 subscribePush 記成登記失敗）。 */\nexport function withPushTimeout<T>(p: Promise<T>, step: string, ms = PUSH_STEP_TIMEOUT_MS): Promise<T> {\n  let t: ReturnType<typeof setTimeout> | undefined;\n  const to = new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(step + ' timeout')), ms); });\n  return Promise.race([p, to]).finally(() => { if (t) clearTimeout(t); });\n}\n",
   "  }\n}\n"
  ],
  [
   "    //   （理論上可能是 SharedArrayBuffer）。urlBase64ToUint8Array 產出的一定是一般 ArrayBuffer。\n    if (!sub) sub = await withPushTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource }), 'subscribe');\n    stage = 'server-reject';\n",
   "    //   （理論上可能是 SharedArrayBuffer）。urlBase64ToUint8Array 產出的一定是一般 ArrayBuffer。\n    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource });\n    stage = 'server-reject';\n"
  ],
  [
   "    if (sub && !sameApplicationServerKey((sub.options as { applicationServerKey?: ArrayBuffer } | undefined)?.applicationServerKey, key)) {\n      try { await withPushTimeout(sub.unsubscribe(), 'unsubscribe'); } catch { /* 退訂失敗仍嘗試重訂 */ }\n      sub = null;\n",
   "    if (sub && !sameApplicationServerKey((sub.options as { applicationServerKey?: ArrayBuffer } | undefined)?.applicationServerKey, key)) {\n      try { await sub.unsubscribe(); } catch { /* 退訂失敗仍嘗試重訂 */ }\n      sub = null;\n"
  ],
  [
   "    stage = 'subscribe-failed';\n    // ⭐v6.676（v6.674 複審 P3-b）瀏覽器的推播服務呼叫（getSubscription／unsubscribe／subscribe）原本沒有上限：\n    //   沒有推播服務的裝置可能永遠不回 ⇒ 登記永遠沒結束、大廳提醒也永遠等不到。各給 15 秒，逾時就記為登記失敗（timeout）。\n    let sub = await withPushTimeout(reg.pushManager.getSubscription(), 'getSubscription');\n    // v6.026：既有訂閱若綁的是**舊** VAPID 公鑰（伺服器重產過金鑰），推播會被推播服務以 403\n",
   "    stage = 'subscribe-failed';\n    let sub = await reg.pushManager.getSubscription();\n    // v6.026：既有訂閱若綁的是**舊** VAPID 公鑰（伺服器重產過金鑰），推播會被推播服務以 403\n"
  ],
  [
   "    if (reg?.pushManager) {\n      // ⭐v6.676（複審 P3-A）診斷也要有上限：推播服務不回時，大廳提醒要等診斷讀回來才顯示（逾時 ⇒ 落到 catch，記成沒訂閱）\n      const sub = await withPushTimeout(reg.pushManager.getSubscription(), 'getSubscription', 5000);\n      out.pushSubscribed = !!sub;\n",
   "    if (reg?.pushManager) {\n      const sub = await reg.pushManager.getSubscription();\n      out.pushSubscribed = !!sub;\n"
  ]
 ],
 "src/lib/casual-match/match-api.ts": [
  [
   "  try {\n    try {\n      res = await fetch(base + '/api/casual-match/' + path, {\n        method: 'POST',\n        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },\n        body: JSON.stringify(body),\n        keepalive: opts.keepalive === true,\n        ...(ctl ? { signal: ctl.signal } : {}),\n      });\n    } catch {\n      return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n    }\n    try { j = (await res.json()) as Record<string, unknown>; } catch { j = null; }\n    // ⭐v6.676（審查 P3-1）讀回應讀到一半逾時被中止 ⇒ 是連線問題，不是「伺服器不支援」\n    if (!j && ctl?.signal.aborted) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  } finally { if (timer) clearTimeout(timer); }\n  if (!j || j.casualMatchApi !== 1) {\n",
   "  try {\n    res = await fetch(base + '/api/casual-match/' + path, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },\n      body: JSON.stringify(body),\n      keepalive: opts.keepalive === true,\n    });\n  } catch {\n    return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  }\n  let j: Record<string, unknown> | null = null;\n  try { j = (await res.json()) as Record<string, unknown>; } catch { j = null; }\n  if (!j || j.casualMatchApi !== 1) {\n"
  ],
  [
   "  let res: Response;\n  // ⭐v6.676（v6.675 審查 P3-4）請求原本沒有上限：手機從背景回來時連線可能吊很久，\n  //   「開始配對」會一直停在「準備中…」不能按。給 CASUAL_MATCH_FETCH_TIMEOUT_MS，逾時當成網路不穩。\n  //   （keepalive 的離開通知不加：頁面關掉時本來就不等它回來）\n  const ctl = !opts.keepalive && typeof AbortController !== 'undefined' ? new AbortController() : null;\n  const timer = ctl ? setTimeout(() => ctl.abort(), CASUAL_MATCH_FETCH_TIMEOUT_MS) : null;\n  let j: Record<string, unknown> | null = null;\n  try {\n",
   "  let res: Response;\n  try {\n"
  ],
  [
   "  let token = '';\n  // ⭐v6.676（審查 P2-1）取登入憑證也要有上限：手機從背景回來憑證剛好過期時，換新憑證的請求可能一直不回（tApi v6.167 同一個坑）\n  //   逾時多半只是網路慢 ⇒ 回 network（複審 P3-C）；憑證真的拿不到（丟錯／空值）才回「請重新登入」\n  const TOKEN_TIMEOUT = '__token_timeout__';\n  try {\n    let t: ReturnType<typeof setTimeout> | undefined;\n    token = await Promise.race([u.getIdToken(), new Promise<string>((res) => { t = setTimeout(() => res(TOKEN_TIMEOUT), CASUAL_MATCH_TOKEN_TIMEOUT_MS); })]).finally(() => { if (t) clearTimeout(t); });\n  } catch { token = ''; }\n  if (token === TOKEN_TIMEOUT) return { ok: false, message: '網路連線不穩，請稍後再試', code: 'network', status: 0 };\n  if (!token) return { ok: false, message: '登入狀態失效，請重新登入', code: 'casual-match-auth', status: 0 };\n",
   "  let token = '';\n  try { token = await u.getIdToken(); } catch { token = ''; }\n  if (!token) return { ok: false, message: '登入狀態失效，請重新登入', code: 'casual-match-auth', status: 0 };\n"
  ],
  [
   "\n/** ⭐v6.676 自動配對請求的上限（毫秒）。 */\nexport const CASUAL_MATCH_FETCH_TIMEOUT_MS = 15000;\n/** ⭐v6.676 取登入憑證的上限（毫秒；與 tApi 的 6 秒相同）。 */\nexport const CASUAL_MATCH_TOKEN_TIMEOUT_MS = 6000;\n\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean } = {}): Promise<CasualMatchResult> {\n",
   "\nasync function post(path: string, body: Record<string, unknown>, opts: { keepalive?: boolean } = {}): Promise<CasualMatchResult> {\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本。
const V6676_MARKERS = {"src/routes/game/+page.svelte": [0, 1, 3], "src/lib/game/ai.ts": [0, 1], "src/lib/notify.ts": [0, 3, 4], "src/lib/casual-match/match-api.ts": [0, 1, 2]};

export function revertV6676IfPresent(path, source) {
  let text = revertV6677IfPresent(path, normEol(String(source)));   // ⭐v6.677 由新到舊：先退回 v6.677
  const pairs = V6676_PAIRS[path];
  if (!pairs || V6676_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6676 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
