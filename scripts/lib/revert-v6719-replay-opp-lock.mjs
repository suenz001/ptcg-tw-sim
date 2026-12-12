// v6719 歷史守衛的精確還原，逐區塊回到 v6718（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6720IfPresent } from './revert-v6720-replay-lock-hardening.mjs';

export const V6719_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.719';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.718';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "    // ── v6.170 CONNECTION RESILIENCE BLOCK END ──\n    // >>> v202-replay-opp-lock\n    // ⭐server v2.02（v6.719，站長 2026-12-12）：玩家反應「下一輪開始前回看前一輪的回放，就把對手牌組看光了」。\n    //   站長裁定：① 賽事進行中（尚未歸檔）看錦標賽回放一律要登入（email 帳號）；賽事歸檔後維持免登入公開。\n    //           ② 下一輪對手公布後，不讓玩家看「本輪對手」打過的場次（只鎖那些場次）；兩人這一輪打完就自動解開。\n    //           ③ 觀戰不受影響（單淘汰「贏家會是我下一場對手」的那場正在打，照樣可以觀戰）。\n    //   判準（唯一一份，回放與逐動作兩支端點共用）：\n    //     ・本輪對手＝我在同一場賽事裡「還沒結束、雙方都已排定」的那一場的另一方（與進場端點 /match/enter 同一個條件）。\n    //     ・要看的這場有本輪對手、而我不在這場 ⇒ 403。我自己的場次、已淘汰／已退賽（沒有未結束的場）、輪空 ⇒ 不受限。\n    //     ・系統管理員不受限（裁判需要看）。\n    //   ⚠ 刻意做成「同路徑、先註冊」的前置 handler，放在 /api/replay/tourn-steps 與錦標賽區塊（TAIL_ANCHOR）之前\n    //     ⇒ 原本兩支端點一個字都不動（28 把鎖不必重釘）。Express 依註冊順序執行：放行就呼叫 next() 交給原端點。\n    //   ⚠ 伺服器負擔：只有玩家按「回放」時才跑（不是輪詢）；已歸檔的賽事多兩次主鍵查詢，進行中的賽事再多一次身分驗證\n    //     ＋一次查詢（eventId 有索引，projection 只取兩個 uid）。不新增任何輪詢、計時器或索引。\n    //   ⚠ 查不到這場（matchId 不存在）⇒ next() 交給原端點回 404；資料庫例外 ⇒ 回 500（鎖不可以因為出錯就放行）。\n    //   ⚠ 擋不住的（已向站長說明）：鎖之前就看過的、用其他帳號看的。已結束房間的盤面（/state、/spectate/state）見下方 tournFinishedRoomGate。\n    const _rlMatches = db.collection('tournamentMatches');    // ＝錦標賽區塊的 TMATCH（那裡的 const 在註冊當下還在 TDZ）\n    const _rlArchives = db.collection('tournamentArchives');  // ＝錦標賽區塊的 TARCHIVE\n    /**\n     * 看錦標賽回放的權限判定（不碰 res）。getId：取身分的函式，只有「賽事進行中」才會呼叫（歸檔的賽事免驗身分）。\n     * 回傳 'open'（放行）／'login'（要先登入）／'opp-locked'（本輪對手的場次）／'missing'（沒有這場，交給原端點）。\n     */\n    async function tournReplayAccess(matchId, getId) {\n      const m = await _rlMatches.findOne({ _id: matchId }, { projection: { eventId: 1, p1uid: 1, p2uid: 1 } });\n      if (!m) return 'missing';\n      const arch = await _rlArchives.findOne({ _id: 'arch_' + m.eventId }, { projection: { _id: 1 } });\n      if (arch) return 'open';\n      const id = await getId();\n      if (!id || id.error || !id.uid || id.verified !== true) return 'login';\n      if (isTournAdmin(id)) return 'open';\n      const uid = id.uid;\n      if (m.p1uid === uid || m.p2uid === uid) return 'open';\n      const cur = await _rlMatches.findOne(\n        { eventId: m.eventId, status: { $ne: 'done' }, p1uid: { $ne: null }, p2uid: { $ne: null }, $or: [{ p1uid: uid }, { p2uid: uid }] },\n        { projection: { p1uid: 1, p2uid: 1 } });\n      if (!cur) return 'open';\n      const opp = cur.p1uid === uid ? cur.p2uid : cur.p1uid;\n      if (opp && (m.p1uid === opp || m.p2uid === opp)) return 'opp-locked';\n      return 'open';\n    }\n    async function tournReplayGate(req, res, next) {\n      try {\n        const matchId = String((req.query && req.query.matchId) || '').slice(0, 200);\n        if (!matchId) return next();\n        const st = await tournReplayAccess(matchId, () => tournIdentity(req));\n        if (st === 'login') return res.status(401).json({ error: '賽事進行中，看回放要先用 email 帳號登入', code: 'replay-login-required' });\n        if (st === 'opp-locked') return res.status(403).json({ error: '這是你本輪對手打過的場次，你們這一輪打完後就可以看回放', code: 'replay-opponent-locked' });\n        return next();\n      } catch (e) { return res.status(500).json({ error: 'unavailable' }); }\n    }\n    // ⚠ 路徑寫在陣列裡、不寫成「註冊 GET＋錦標賽路徑」的字面：錦標賽區塊的起點（TAIL_ANCHOR）就是那段字面的第一次出現，\n    //   寫在這裡會把起點往前拉、28 把鎖全部失效。\n    const TOURN_REPLAY_GATED_PATHS = ['/api/tournament/replay', '/api/replay/tourn-steps'];\n    for (const _p of TOURN_REPLAY_GATED_PATHS) app.get(_p, tournReplayGate);\n    // ⭐審查 P1-1／P2-1（同版補上）：已結束的錦標賽房間，盤面也拿得到 ——\n    //   /api/tournament/state 在遮蔽關閉（預設）時不驗身分、回不遮的完整盤面；/api/tournament/spectate/state 會給場上、棄牌與 log。\n    //   房號是 'mr_' + matchId（可由公開的賽程表拼出）⇒ 不擋的話，回放的鎖用開發者工具就能繞過。\n    //   做法：同路徑先註冊的前置 handler，只把 res.json 包一層；**只有**「完整回應裡的盤面已經是 game-over、而且是 mr_ 房」\n    //   才跑同一份判準 tournReplayAccess（matchId＝房號去掉 'mr_'）。\n    //   ⚠ 對戰中的負擔：零查詢。版本相符的精簡回應沒有 gameState、進行中的完整回應 phase 不是 game-over ⇒ 原樣送出（同步，不多 await）。\n    //     只有對局結束後的那一次完整回應會多一次身分驗證＋最多三次查詢（每位玩家每場約一次）。\n    //   ⚠ 當事人自己（座位上的兩位）一律放行；觀戰輪詢被擋只會停在上一格（前端單次失敗本來就忽略），不影響觀戰正在打的對局（裁定③）。\n    //   ⚠ 擋不住：強制結束（_forceGameOver／forceRoomGameOverV183，盡力而為）重試全失敗、房間停在非 game-over 的少見情況，以及進行中對局本身（遮蔽關閉是站長 v6.153 的既有裁定）。\n    function tournFinishedRoomGate(req, res, next) {\n      const room = String((req.query && req.query.room) || '');\n      if (!room.startsWith('mr_')) return next();\n      const _json = res.json.bind(res);\n      res.json = (body) => {\n        const gs = body && body.gameState;\n        if (!gs || gs.phase !== 'game-over') return _json(body);   // 精簡回應、進行中、錯誤回應都沒有 game-over 盤面 ⇒ 原樣送出\n        tournReplayAccess(room.slice(3, 203), () => tournIdentity(req)).then((st) => {\n          if (st === 'login') { res.status(401); return _json({ error: '賽事進行中，看已結束的對局要先用 email 帳號登入', code: 'replay-login-required' }); }\n          if (st === 'opp-locked') { res.status(403); return _json({ error: '這是你本輪對手打過的場次，你們這一輪打完後就可以看', code: 'replay-opponent-locked' }); }\n          return _json(body);\n        }, () => { res.status(500); return _json({ error: 'unavailable' }); });\n        return res;\n      };\n      return next();\n    }\n    const TOURN_FINISHED_ROOM_PATHS = ['/api/tournament/state', '/api/tournament/spectate/state'];\n    for (const _p of TOURN_FINISHED_ROOM_PATHS) app.get(_p, tournFinishedRoomGate);\n    // <<< v202-replay-opp-lock\n    // >>> v164-replay-steps\n",
   "    // ── v6.170 CONNECTION RESILIENCE BLOCK END ──\n    // >>> v164-replay-steps\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.719';\n",
   " */\nexport const VERSION = '6.718';\n"
  ]
 ],
 "src/routes/game/+page.svelte": [
  [
   "  import { withTournPerActionSteps, tournReplayToData, matchIdOfTournRoom } from '$lib/game/replay-tourn';   // v6.561 錦標賽回放逐動作\n  import { makeTournReplayFetch, tournReplayFailText, tournReplayOppLocked, tournRoomLockText, REPLAY_OPP_LOCK_TEXT } from '$lib/tournament/replay-lock';   // v6.719 本輪對手的回放上鎖＋看回放帶登入憑證\n  import { computeTimerView } from '$lib/game/game-timer';   // ⭐v6.565 計時器四個數字的唯一一份\n",
   "  import { withTournPerActionSteps, tournReplayToData, matchIdOfTournRoom } from '$lib/game/replay-tourn';   // v6.561 錦標賽回放逐動作\n  import { computeTimerView } from '$lib/game/game-timer';   // ⭐v6.565 計時器四個數字的唯一一份\n"
  ],
  [
   "  // <<< v6649-replay-index-keys\n  // ⭐v6.719（審查 P2-2／複審 P3-3）回放失敗的唯一出口：tError 只在錦標賽大廳顯示；\n  //   從分享連結／牌組公布欄打開（不在錦標賽畫面、也不是開始對戰頁的清單）⇒ 另外用頁內視窗告知\n  function tReplayFail(msg: string) {\n    tError = msg;\n    if (!isTournament && !replayFromCasualLobby) void uiAlert(msg);\n  }\n  async function tStartReplay(matchId: string) {\n",
   "  // <<< v6649-replay-index-keys\n  async function tStartReplay(matchId: string) {\n"
  ],
  [
   "      const res = await fetchTournReplay(matchId);\n      if (!res.ok) {\n        const _eb = await res.json().catch(() => null);\n        tReplayFail(tournReplayFailText(res.status, _eb));   // ⭐v6.719 鎖住／要登入 ⇒ 顯示伺服器的說明\n        return;\n      }\n      const data = await res.json();\n      if (data.error) { tReplayFail(data.error); return; }\n      if ((!data.snapshots || data.snapshots.length === 0) && !data.finalState) { tReplayFail('這場沒有可回放的資料（可能是部署回放功能之前的舊對戰）'); return; }\n      // ⭐v6.561 每個動作一格：伺服器 v1.64 起另存逐動作資料；拿得到就取代對應的半回合格，拿不到（舊對局／舊伺服器）照用半回合格\n      data.snapshots = await withTournPerActionSteps(matchId, data.snapshots || [], tournReplayFetch);   // ⭐v6.719 逐動作端點同一道鎖，也要帶憑證\n      await openReplayData(data, 'tournament');\n    } catch (e: any) { tReplayFail('回放載入失敗：' + (e?.message ?? e)); }\n  }\n",
   "      const res = await fetchTournReplay(matchId);\n      if (!res.ok) { tError = '回放載入失敗（' + res.status + '）'; return; }\n      const data = await res.json();\n      if (data.error) { tError = data.error; return; }\n      if ((!data.snapshots || data.snapshots.length === 0) && !data.finalState) { tError = '這場沒有可回放的資料（可能是部署回放功能之前的舊對戰）'; return; }\n      // ⭐v6.561 每個動作一格：伺服器 v1.64 起另存逐動作資料；拿得到就取代對應的半回合格，拿不到（舊對局／舊伺服器）照用半回合格\n      data.snapshots = await withTournPerActionSteps(matchId, data.snapshots || []);\n      await openReplayData(data, 'tournament');\n    } catch (e: any) { tError = '回放載入失敗：' + (e?.message ?? e); }\n  }\n"
  ],
  [
   "      }\n      j.snapshots = await withTournPerActionSteps(mid, j.snapshots || [], tournReplayFetch);\n      const seat = (mySeatIdx === 0 || mySeatIdx === 1) ? mySeatIdx : null;\n",
   "      }\n      j.snapshots = await withTournPerActionSteps(mid, j.snapshots || []);\n      const seat = (mySeatIdx === 0 || mySeatIdx === 1) ? mySeatIdx : null;\n"
  ],
  [
   "  // 錦標賽 /replay 的唯一取用點（回放與結束時下載共用；不多一個網路呼叫點）\n  // ⭐v6.719 賽事進行中看回放要登入（伺服器 v2.02）⇒ 一律帶 Firebase 憑證（email 帳號才帶；等登入狀態、取 token 各有 6 秒上限）\n  const tournReplayFetch = makeTournReplayFetch(() => auth);\n  function fetchTournReplay(matchId: string): Promise<Response> {\n    return tournReplayFetch(T_API + '/replay?matchId=' + encodeURIComponent(matchId));\n  }\n",
   "  // 錦標賽 /replay 的唯一取用點（回放與結束時下載共用；不多一個網路呼叫點）\n  function fetchTournReplay(matchId: string): Promise<Response> {\n    return fetch(T_API + '/replay?matchId=' + encodeURIComponent(matchId));\n  }\n"
  ],
  [
   "      startSpectatePoll();\n    } catch (e: any) { tError = tournRoomLockText(e) ?? ('觀戰失敗：' + (e?.message ?? e)); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { tBusy = false; }\n",
   "      startSpectatePoll();\n    } catch (e: any) { tError = '觀戰失敗：' + (e?.message ?? e); isTournSpectator = false; isTReplay = false; tReplay = null; tReplayStep = 0; tStep = 'lobby'; }\n    finally { tBusy = false; }\n"
  ],
  [
   "        if (r && typeof r.version === 'number' && r.version !== tVersion && r.gameState) tAdopt(r.gameState, r.version, { expectV: reqV, reason: 'spectate' });\n      } catch (e: any) {\n        // ⭐v6.719（複審 P3-1）被已結束房間閘擋下（本輪對手的場次／要登入）⇒ 永遠拿不到新版本 ⇒ 離開觀戰並說明；其他單次失敗照舊忽略\n        const _lk = gen === tPollGen ? tournRoomLockText(e) : null;\n        if (_lk) { tLeaveSpectate(); void uiAlert(_lk); }\n      }\n      finally { _spBusy = false; }\n",
   "        if (r && typeof r.version === 'number' && r.version !== tVersion && r.gameState) tAdopt(r.gameState, r.version, { expectV: reqV, reason: 'spectate' });\n      } catch { /* 忽略單次失敗 */ }\n      finally { _spBusy = false; }\n"
  ],
  [
   "                      <span class=\"tm-vs\" title=\"目前 {m.viewers} 人觀戰中\">VS 👁{m.viewers}</span>\n                    {:else if m.status === 'done' && !m.bye && tournReplayOppLocked(m, brk.event._id, tMyMatch, tMatchAlreadyDone(brk, tMyMatch))}\n                      <!-- ⭐v6.719 本輪對手打過的場次：只是提示（真正的鎖在伺服器），點了說明原因、不送請求 -->\n                      <button class=\"tm-vs tm-vs-replay tm-vs-locked\" title={REPLAY_OPP_LOCK_TEXT} onclick={() => void uiAlert(REPLAY_OPP_LOCK_TEXT)}>🔒回放</button>\n                    {:else if m.status === 'done' && !m.bye}\n",
   "                      <span class=\"tm-vs\" title=\"目前 {m.viewers} 人觀戰中\">VS 👁{m.viewers}</span>\n                    {:else if m.status === 'done' && !m.bye}\n"
  ],
  [
   "  .tourn-match .tm-vs-replay:hover { background: #4a3a1a; color: #ffe0a0; }\n  /* ⭐v6.719 本輪對手的場次：回放上鎖（灰色） */\n  .tourn-match .tm-vs-replay.tm-vs-locked, .tourn-match .tm-vs-replay.tm-vs-locked:hover { color: #9a9a9a; background: #2a2a2a; border-color: #555; }\n  /* ⭐v6.576 回放控制列改成浮動、可拖曳的小視窗（不佔版面 ⇒ 進回放時盤面不會被往下推）：外層固定在頁首正上方置中、不攔滑鼠；\n",
   "  .tourn-match .tm-vs-replay:hover { background: #4a3a1a; color: #ffe0a0; }\n  /* ⭐v6.576 回放控制列改成浮動、可拖曳的小視窗（不佔版面 ⇒ 進回放時盤面不會被往下推）：外層固定在頁首正上方置中、不攔滑鼠；\n"
  ],
  [
   "    :global(html[data-theme='light']:not([data-battle-view])) .tourn-match .tm-vs-replay:hover { background: #f4f1ec; color: #5f4000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .tourn-match .tm-vs-replay.tm-vs-locked, :global(html[data-theme='light']:not([data-battle-view])) .tourn-match .tm-vs-replay.tm-vs-locked:hover { color: #5b5b5b; background: #f2f2f2; border-color: #aaaaaa; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby { color: #0f0f0f; }\n",
   "    :global(html[data-theme='light']:not([data-battle-view])) .tourn-match .tm-vs-replay:hover { background: #f4f1ec; color: #5f4000; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby { color: #0f0f0f; }\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.719\n",
   "6.718\n"
  ]
 ]
};

export function revertV6719IfPresent(path, source) {
  let text = revertV6720IfPresent(path, normEol(String(source)));   // ⭐v6.720 由新到舊：先還原 v6.720
  const pairs = V6719_PAIRS[path];
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6719 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
