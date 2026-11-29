// v6.674 的精確歷史還原（推播登記提醒，+page.svelte），供舊版守衛使用。表由 difflib（行層級）產生、當場驗證逐位元回 0c78243e（v6.673）。
// 鏈：v6.675 起由 revert-v6675 接在本檔前面；revert-v6672 的 revertV6672IfPresent 會先呼叫本檔（再往前由各版自己的還原接手）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6675IfPresent } from './revert-v6675-automatch-overlay.mjs';   // v6.675 由新到舊

export const V6674_PAIRS = {
 "src/routes/game/+page.svelte": [
  [
   "  .tourn-nt-note.nt-warn { color: #e0a050; }\n  .tourn-nt-alert { margin: 4px 0 10px; padding: 10px 12px; }   /* v6.674 大廳的推播提醒（沿用通知卡外觀） */\n  .tourn-nt-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }\n",
   "  .tourn-nt-note.nt-warn { color: #e0a050; }\n  .tourn-nt-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }\n"
  ],
  [
   "            </label>\n            {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n              <p class=\"tourn-nt-note nt-warn\">{NOTIFY_HELP[notifyOverall]}</p>\n            {:else if notifyOverall === 'on'}\n",
   "            </label>\n            {#if notifyOverall === 'ios'}\n              <p class=\"tourn-nt-note nt-warn\">📱 iPhone / iPad 要先安裝才能收通知：Safari 分享鈕 →「加入主畫面」，之後從主畫面圖示開啟本站（需 iOS 16.4 以上）。</p>\n            {:else if notifyOverall === 'unsupported'}\n              <p class=\"tourn-nt-note nt-warn\">⚠️ 這個瀏覽器不支援通知功能，本站無法提醒你（建議改用 Chrome / Edge / Firefox）。</p>\n            {:else if notifyOverall === 'blocked'}\n              <p class=\"tourn-nt-note nt-warn\">⚠️ 通知已被瀏覽器封鎖。請點網址列的鎖頭圖示 → 通知 → 允許，再回來勾選開啟。</p>\n            {:else if notifyOverall === 'server-missing'}\n              <p class=\"tourn-nt-note nt-warn\">⚠️ 通知已開啟，但與伺服器的連線沒有建立成功——關掉這個分頁或 App 之後，會收不到報到與進場提醒。請按下方「重新連線」。</p>\n            {:else if notifyOverall === 'on'}\n"
  ],
  [
   "      </div>\n      <!-- >>> v6674-push-readiness：已報名、但這台裝置收不到報到／進場推播 ⇒ 在賽事清單上方提醒（說明與個人資料分頁共用 NOTIFY_HELP） -->\n      {#if tNotifyAlertOn}\n        <div class=\"tourn-nt tourn-nt-alert\" role=\"status\">\n          <p class=\"tourn-nt-note nt-warn\" style=\"margin:0;\">{NOTIFY_HELP[notifyOverall] ?? '⚠️ 推播測試沒有成功：'}<button class=\"tourn-nt-x\" title=\"先收起來\" onclick={() => (tNotifyAlertHidden = true)}>✕</button></p>\n          {#if notifyOverall === 'off'}\n            <div class=\"tourn-nt-btns\"><button class=\"btn-primary\" onclick={() => onNotifyToggle(true)}>🔔 開啟通知</button></div>\n          {:else if notifyOverall === 'server-missing' || (notifyOverall === 'on' && pushSelfTestMsg && !pushSelfTestMsg.ok)}\n            <div class=\"tourn-nt-btns\"><button class=\"btn-primary\" onclick={() => { _pushSubTried = true; runPushSelfTest(); }} disabled={pushSelfTestBusy}>{pushSelfTestBusy ? '連線中…' : '🔄 重新連線'}</button></div>\n          {/if}\n          {#if pushSelfTestMsg && !pushSelfTestMsg.ok}<p class=\"tourn-nt-msg\">⚠️ {pushSelfTestMsg.text}</p>{/if}\n        </div>\n      {/if}\n      <!-- <<< v6674-push-readiness -->\n      {#if tEvents.length === 0}\n",
   "      </div>\n      {#if tEvents.length === 0}\n"
  ],
  [
   "    // v6.026：立即試一次；若此刻登入尚未就緒而失敗，上面依賴 firebaseUser 的 $effect 會補做。\n    if (notifyEnabled) void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a） */\n  }\n",
   "    // v6.026：立即試一次；若此刻登入尚未就緒而失敗，上面依賴 firebaseUser 的 $effect 會補做。\n    if (notifyEnabled) void (async () => { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ })();\n  }\n"
  ],
  [
   "    if (!getNotifyEnabled() || getNotifyPermission() !== 'granted') return;\n    void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ } finally { await refreshNotifyDiag(); _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-b）先重讀再標記：不閃、也不被舊的成功紀錄蓋掉 */\n  });\n",
   "    if (!getNotifyEnabled() || getNotifyPermission() !== 'granted') return;\n    void (async () => { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ })();\n  });\n"
  ],
  [
   "  let _pushSubDone = $state(false);\n  let _pushSubTried = $state(false);   // ⭐v6.674（審查 P2-1）本頁自動登記已跑完（成敗皆同）⇒ 才顯示 server-missing 提醒，避免剛進頁閃一下把報到鈕推上推下\n  $effect(() => {\n",
   "  let _pushSubDone = $state(false);\n  $effect(() => {\n"
  ],
  [
   "      const rs = r?.results ?? [];\n      if (r?.throttled) pushSelfTestMsg = { ok: false, neutral: true, text: '剛剛才測試過，請 1 分鐘後再試。' };   // ⭐v6.674（審查 P3-1）伺服器每人 60 秒節流，不是找不到訂閱\n      else if (!rs.length) pushSelfTestMsg = { ok: false, text: '伺服器上找不到你的推播訂閱（請確認已登入同一組帳號）。' };\n      else pushSelfTestMsg = { ok: rs.some((x) => x.code >= 200 && x.code < 300),\n",
   "      const rs = r?.results ?? [];\n      if (!rs.length) pushSelfTestMsg = { ok: false, text: '伺服器上找不到你的推播訂閱（請確認已登入同一組帳號）。' };\n      else pushSelfTestMsg = { ok: rs.some((x) => x.code >= 200 && x.code < 300),\n"
  ],
  [
   "      }\n      const r = await tApi('/push/selftest', { ping: 1 }) as { ok?: boolean; throttled?: boolean; sent?: number; results?: { host: string; code: number; err?: string }[] };\n      const rs = r?.results ?? [];\n",
   "      }\n      const r = await tApi('/push/selftest', { ping: 1 }) as { ok?: boolean; sent?: number; results?: { host: string; code: number; err?: string }[] };\n      const rs = r?.results ?? [];\n"
  ],
  [
   "    notifyPerm = getNotifyPermission();\n    if (notifyEnabled) void (async () => { try { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ await refreshNotifyDiag(); } finally { _pushSubTried = true; } })();   /* ⭐v6.674（複審 P2-a）玩家自己開啟後登記失敗 ⇒ 提醒要留著 */\n    else { _pushSubDone = false; void unsubscribePush(tApi); void refreshNotifyDiag(); }\n",
   "    notifyPerm = getNotifyPermission();\n    if (notifyEnabled) void (async () => { const r = await subscribePush(tApi); if (r.ok) { _pushSubDone = true; notifyCommunity = getNotifyCommunity(); }   /* ⭐v6.566 登記後勾選框跟伺服器同步 */ await refreshNotifyDiag(); })();\n    else { _pushSubDone = false; void unsubscribePush(tApi); void refreshNotifyDiag(); }\n"
  ],
  [
   "  });\n  // >>> v6674-push-readiness\n  // 每種狀態給玩家看的說明（個人資料分頁的通知卡與大廳的提醒共用這一份，不會兩邊講法不同）\n  const NOTIFY_HELP: Record<string, string> = {\n    ios: '📱 iPhone / iPad 要先安裝才能收通知：Safari 分享鈕 →「加入主畫面」，之後從主畫面圖示開啟本站（需 iOS 16.4 以上）。',\n    unsupported: '⚠️ 這個瀏覽器不支援通知功能，本站無法提醒你（建議改用 Chrome / Edge / Firefox）。',\n    blocked: '⚠️ 通知已被瀏覽器封鎖。請點網址列的鎖頭圖示 → 通知 → 允許，再回來勾選開啟。',\n    off: '🔕 這台裝置還沒開啟賽事通知：報到開始、輪到你進場時，這台裝置不會提醒你。',\n    'server-missing': '⚠️ 通知已開啟，但與伺服器的連線沒有建立成功——關掉這個分頁或 App 之後，會收不到報到與進場提醒。請按「重新連線」。',\n  };\n  // 大廳提醒：已報名（且還沒結束／沒棄賽）的賽事存在，而且這台裝置收不到推播 ⇒ 在賽事清單上方提醒。\n  //   ⚠ 只讀本機狀態（瀏覽器權限、本機記下的登記結果），不多打任何伺服器請求。\n  //   ⭐（審查 P3-3）已經開賽但自己沒報到 ⇒ 推播對他已經沒用，不算。\n  const tHasLiveReg = $derived(tEvents.some((e: any) => e && e.registered && !e.dropped && e.status !== 'finished' && !(e.status === 'running' && !e.checkedIn)));\n  let tNotifyAlertHidden = $state(false);   // 玩家按 ✕ 只收起這次（重新整理後若還沒修好會再出現）\n  // 要不要在大廳提醒（只有這一份判準）：\n  //   ・server-missing 要等本頁自動登記跑完（_pushSubTried）或玩家自己按過重新連線，避免剛進頁閃一下（審查 P2-1）\n  //   ・伺服器本身沒開推播（server-disabled）⇒ 玩家按什麼都修不好，不提醒（審查 P3-2）\n  //   ・玩家按了重新連線、結果失敗 ⇒ 提醒留著顯示失敗原因（審查 P3-1）\n  const tNotifyAlertOn = $derived(!tNotifyAlertHidden && tHasLiveReg && (\n    (!!pushSelfTestMsg && !pushSelfTestMsg.ok && !pushSelfTestMsg.neutral && notifyDiag?.serverStage !== 'server-disabled')\n    || (notifyOverall !== 'on' && !(notifyOverall === 'server-missing' && (!_pushSubTried || notifyDiag?.serverStage === 'server-disabled')))));\n  // 報名後、以及推播登記完成（_pushSubDone 變 true）後重新檢查（純本機檢查，不打伺服器）\n  $effect(() => { const _done = _pushSubDone; void _done; if (tHasLiveReg) void refreshNotifyDiag(); });\n  // <<< v6674-push-readiness\n  const NOTIFY_BADGE: Record<string, string> = {\n",
   "  });\n  const NOTIFY_BADGE: Record<string, string> = {\n"
  ],
  [
   "    if (!notifyEnabled) return 'off';\n    // >>> v6674-push-readiness\n    // ⭐（複審 P3-a）本機開關記著「開」，但權限被撤銷／重設回「尚未詢問」⇒ 這台其實收不到，當成 off（按「開啟通知」會重新要權限）\n    if (notifyPerm !== 'granted') return 'off';\n    // ⭐v6.674（站長回報「有開通知卻收不到」：正式站實查 11/27～28 四場網站賽，報名者只有約四成在伺服器有推播登記）\n    //   舊判準只在「瀏覽器有訂閱、伺服器沒登記」才示警 ⇒ 瀏覽器端訂閱就失敗（沒有訂閱）的人會被顯示成「運作中」。\n    //   改成：開關開著、權限也允許，但最近一次登記結果不是成功 ⇒ 一律 server-missing。\n    if (notifyDiag && !notifyDiag.serverRegistered) return 'server-missing';\n    // <<< v6674-push-readiness\n    return 'on';\n",
   "    if (!notifyEnabled) return 'off';\n    if (notifyDiag && notifyDiag.pushSubscribed && !notifyDiag.serverRegistered) return 'server-missing';\n    return 'on';\n"
  ],
  [
   "  // v6.026：伺服器端推播自測結果（由伺服器真的推一則回來，能分清「訂閱沒登記」與「推播送不出」）\n  let pushSelfTestMsg = $state<{ ok: boolean; text: string; neutral?: boolean } | null>(null);   // ⭐v6.674 neutral＝不是故障（例：伺服器節流），大廳不因它提醒\n  // v6.035 社群賽開辦通知偏好（真正生效處在伺服器，這裡只是 UI 狀態）\n",
   "  // v6.026：伺服器端推播自測結果（由伺服器真的推一則回來，能分清「訂閱沒登記」與「推播送不出」）\n  let pushSelfTestMsg = $state<{ ok: boolean; text: string } | null>(null);\n  // v6.035 社群賽開辦通知偏好（真正生效處在伺服器，這裡只是 UI 狀態）\n"
  ]
 ]
};
// 僅以本版獨有的錨點識別版本（含 v6674 哨兵、NOTIFY_HELP 或 _pushSubTried 的條目）。
const V6674_MARKERS = {"src/routes/game/+page.svelte": [1, 2, 3, 4, 5, 8, 9, 10]};

export function revertV6674IfPresent(path, source) {
  let text = revertV6675IfPresent(path, normEol(String(source)));   // ⭐v6.675 由新到舊：先退回 v6.675
  const pairs = V6674_PAIRS[path];
  if (!pairs || V6674_MARKERS[path].every((index) => !text.includes(pairs[index][0]))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6674 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
