/**
 * v6.022 錦標賽通知 — 瀏覽器 glue 層（薄）。
 *
 * 所有「該不該發」的判斷都在 notify-core.ts（純函式、可單元測試）；本檔只負責：
 *   權限查詢／偏好與 seen 的 localStorage 持久化／取得 Service Worker registration 發通知。
 *
 * ⚠Android Chrome 不允許頁面層 `new Notification()`（會 throw Illegal constructor），
 *   一律優先走 `registration.showNotification()`；無 registration（開發模式沒註冊 SW）時
 *   才在桌機 fallback，且用 try/catch 包住讓 Android 靜默略過。
 * ⚠偏好鍵沿用專案既有 pattern（比照 ptcg.audio.*）。
 */
import {
  decideNotify, scanTournamentAlerts, pruneSeen, decideActNotify,
  TURN_MIN_INTERVAL_MS, SEEN_TTL_MS, ACT_RING_BURST_MAX, ACT_RING_BURST_WINDOW_MS,
  type NotifyIntent, type AlertEventLite, type AlertMatchLite, type ActNeed,
} from './notify-core';

const KEY_ENABLED = 'ptcg.notify.enabled';
const KEY_PROMPT_DISMISSED = 'ptcg.notify.promptDismissed';
const KEY_PROMPTED = 'ptcg.notify.prompted';
const KEY_SEEN = 'ptcg.notify.seen';
/** v6.026：Web Push 訂閱「有沒有成功登記到伺服器」的最後結果（診斷用；瀏覽器端訂閱成功≠伺服器收到）。 */
const KEY_PUSH_SERVER = 'ptcg.notify.pushServer';
// v0.98 社群賽開辦通知的偏好。⚠localStorage 只是 UI 快取 ——
//   推播是**伺服器主動發**的，真正決定收不收的是伺服器上訂閱文件的 notifyCommunity 欄位。
const KEY_COMMUNITY = 'ptcg.notify.community';
/** ⭐v6.566：玩家親手切換過、但還沒確定送到伺服器（'1'）。只有這種情況才拿本機值去改伺服器。 */
const KEY_COMMUNITY_DIRTY = 'ptcg.notify.community.dirty';

let _seen: Record<string, number> = {};
let _loaded = false;
/** 「換你行動」節流：roomId → 上次發送時間（僅記憶體，重整即清，去重仍由 seen 保障）。 */
const _turnLastShown = new Map<string, number>();

function hasWindow(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}
function supported(): boolean {
  return hasWindow() && typeof Notification !== 'undefined';
}

/** 目前權限（不支援通知的環境回 'denied'，讓上層一律走「不發」路徑）。 */
export function getPermission(): 'granted' | 'denied' | 'default' {
  if (!supported()) return 'denied';
  try { return Notification.permission as 'granted' | 'denied' | 'default'; } catch { return 'denied'; }
}

export function getNotifyEnabled(): boolean {
  if (!hasWindow()) return false;
  try { return localStorage.getItem(KEY_ENABLED) === '1'; } catch { return false; }
}
/** 是否接收「有人發起社群賽」的通知。預設 true（與伺服器端「欄位缺席視為開啟」一致）。 */
export function getNotifyCommunity(): boolean {
  if (!hasWindow()) return true;
  try { return localStorage.getItem(KEY_COMMUNITY) !== '0'; } catch { return true; }
}
/**
 * 存社群賽通知偏好：**同時寫 localStorage（UI 用）與伺服器（推播實際依據）**。
 * 只寫本機是沒有用的 —— 伺服器不會知道你關掉了，照樣推給你。
 */
export async function saveNotifyCommunity(on: boolean, api?: (path: string, body?: unknown) => Promise<unknown>): Promise<void> {
  if (hasWindow()) { try { localStorage.setItem(KEY_COMMUNITY, on ? '1' : '0'); localStorage.setItem(KEY_COMMUNITY_DIRTY, '1'); } catch { /* 忽略 */ } }
  if (!api) return;
  try { await api('/push/prefs', { notifyCommunity: on, src: 'user' }); clearCommunityDirty(); }
  catch (e) { console.warn('[notify] 社群賽通知偏好送伺服器失敗（本機已記錄，下次進頁會補送）', e); }
}
/** ⭐v6.775「好友邀請對戰」推播開關：以伺服器為準，值跟著 syncNotifyCommunity 那一次讀取帶回來（沒讀過 ⇒ 開）。 */
const KEY_FRIEND_INVITE = 'ptcg_notify_friend_invite';
/** 偏好剛從伺服器同步回來（面板可能已經開著）。 */
export const FRIEND_INVITE_EVENT = 'ptcg-friend-invite-pref';
let notifyUid = '';
/** ⭐v6.776 目前登入的帳號（對戰頁設定）：好友邀請開關每個帳號各存一份，換帳號不會看到上一個人的設定。 */
export function setNotifyUid(uid: string): void { notifyUid = uid; }
export function getNotifyFriendInvite(uid = notifyUid): boolean { return readKey(KEY_FRIEND_INVITE + ':' + uid) !== '0'; }
function keepFriendInvite(on: boolean, uid: string): void { if (uid && hasWindow()) { try { localStorage.setItem(KEY_FRIEND_INVITE + ':' + uid, on ? '1' : '0'); window.dispatchEvent(new Event(FRIEND_INVITE_EVENT)); } catch { /* 忽略 */ } } }
export async function saveNotifyFriendInvite(on: boolean, api: (path: string, body?: unknown) => Promise<unknown>, uid = notifyUid): Promise<boolean> {
  try {
    const r = (await api('/push/prefs', { friendInvite: on })) as { prefs?: { friendInvite?: boolean } } | null;
    if (r?.prefs?.friendInvite !== on) return false;   // 舊伺服器不認得這個欄位
    keepFriendInvite(on, uid); return true;
  } catch { return false; }
}
function clearCommunityDirty(): void {
  if (hasWindow()) { try { localStorage.removeItem(KEY_COMMUNITY_DIRTY); } catch { /* 忽略 */ } }
}
function readKey(k: string): string | null {
  if (!hasWindow()) return null;
  try { return localStorage.getItem(k); } catch { return null; }
}

/**
 * ⭐v6.566 社群賽通知偏好：**以伺服器為準**同步（站長 2026-10-14：手機關掉了，偶爾還是收到）。
 *   真因：原本每台裝置登記推播後都把「自己那台」的值送上去（從沒動過勾選＝預設開），
 *   伺服器又是整個帳號一起改 ⇒ 另一台裝置一登記就把手機也改回「開」。
 *   現在：
 *   ① 本機有「親手切換、還沒送到」的紀錄（dirty）⇒ 補送本機值（src:'user'，這是玩家的意思）。
 *   ② 否則讀伺服器：讀不到（逾時／錯誤／舊伺服器）⇒ **什麼都不送**（Opus 審查 P1-1：讀失敗時拿本機值去寫，會重演原本的覆蓋）。
 *   ③ 伺服器有帳號層級紀錄 ⇒ 採用它（寫回本機，勾選框跟著變）。
 *   ④ 伺服器沒有紀錄（舊資料，新版還沒切換過）⇒ 只有本機明確設成「關」才補送一次（「開」是伺服器缺席時的預設，不必送；
 *      也避免先同步的那台用「開」搶先寫成帳號層級 —— Opus 審查 P2-3）。
 * @returns 同步後應該顯示的值；同步不了回 null（呼叫端維持原狀）。
 */
export async function syncNotifyCommunity(api: (path: string, body?: unknown) => Promise<unknown>): Promise<boolean | null> {
  const local = readKey(KEY_COMMUNITY), who = notifyUid;   // 送出時是誰就記在誰的名下
  try {
    if (readKey(KEY_COMMUNITY_DIRTY) === '1') {
      const on = local !== '0';
      await api('/push/prefs', { notifyCommunity: on, src: 'user' });
      clearCommunityDirty();
      if (who && readKey(KEY_FRIEND_INVITE + ':' + who) === null) { const p = (await api('/push/prefs')) as { friendInvite?: boolean } | null; if (typeof p?.friendInvite === 'boolean') keepFriendInvite(p.friendInvite, who); }   // ⭐v6.777 只有「上次沒存成、而且這個帳號在這台還沒讀過」才多讀這一次
      return on;
    }
    type SrvPrefs = { prefsApi?: number; known?: boolean; notifyCommunity?: boolean; friendInvite?: boolean };
    const srv = (await api('/push/prefs')) as SrvPrefs | null;
    if (!srv || srv.prefsApi !== 1) return null;
    if (typeof srv.friendInvite === 'boolean') keepFriendInvite(srv.friendInvite, who);
    if (srv.known === true && typeof srv.notifyCommunity === 'boolean') {
      if (hasWindow()) { try { localStorage.setItem(KEY_COMMUNITY, srv.notifyCommunity ? '1' : '0'); } catch { /* 忽略 */ } }
      return srv.notifyCommunity;
    }
    if (local === '0') {
      await api('/push/prefs', { notifyCommunity: false, src: 'sync' });
      return false;
    }
    return null;
  } catch {
    return null;   // 非關鍵：下次進頁再同步（讀或寫失敗都不拿本機值硬寫）
  }
}

export function saveNotifyEnabled(on: boolean): void {
  if (!hasWindow()) return;
  try { localStorage.setItem(KEY_ENABLED, on ? '1' : '0'); } catch { /* quota/隱私模式 → 忽略 */ }
}

/** 首次詢問只做一次：問過（不論答應與否）就不再自動彈。 */
export function hasPrompted(): boolean {
  if (!hasWindow()) return true;
  try { return localStorage.getItem(KEY_PROMPTED) === '1' || localStorage.getItem(KEY_PROMPT_DISMISSED) === '1'; } catch { return true; }
}
export function markPrompted(dismissed = false): void {
  if (!hasWindow()) return;
  try {
    localStorage.setItem(KEY_PROMPTED, '1');
    if (dismissed) localStorage.setItem(KEY_PROMPT_DISMISSED, '1');
  } catch { /* 忽略 */ }
}

/** 是否該在「首次進錦標賽大廳」自動彈出說明視窗。 */
export function shouldPromptOnLobby(): boolean {
  if (!supported()) return false;
  if (getPermission() !== 'default') return false;  // 已允許或已封鎖 → 不彈
  return !hasPrompted();
}

/**
 * 向瀏覽器要權限。**必須在使用者點擊事件中呼叫**（保留 user gesture，
 * 否則 Chrome 會降權成靜默拒絕、且之後很難再問）。
 */
export async function requestNotifyPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (!supported()) return 'denied';
  markPrompted(false);
  try {
    const p = await Notification.requestPermission();
    if (p === 'granted') saveNotifyEnabled(true);
    return p as 'granted' | 'denied' | 'default';
  } catch { return 'denied'; }
}

/** iOS 必須「加入主畫面」成 PWA 才有通知能力（Apple 限制，Safari 分頁直開永遠不支援）。 */
export function isIOSNeedsInstall(): boolean {
  if (!hasWindow()) return false;
  try {
    const ua = navigator.userAgent || '';
    const isIOS = /iP(hone|ad|od)/.test(ua)
      || (navigator.platform === 'MacIntel' && (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints as number > 1);
    if (!isIOS) return false;
    const standalone = window.matchMedia?.('(display-mode: standalone)')?.matches
      || (navigator as unknown as { standalone?: boolean }).standalone === true;
    return !standalone;
  } catch { return false; }
}

function loadSeen(): void {
  if (_loaded || !hasWindow()) return;
  _loaded = true;
  try {
    const raw = localStorage.getItem(KEY_SEEN);
    _seen = raw ? pruneSeen(JSON.parse(raw) as Record<string, number>, Date.now(), SEEN_TTL_MS) : {};
  } catch { _seen = {}; }
}
function saveSeen(): void {
  if (!hasWindow()) return;
  try { localStorage.setItem(KEY_SEEN, JSON.stringify(_seen)); } catch { /* 忽略 */ }
}

/**
 * 取得**有 active worker** 的 Service Worker registration。
 *
 * ⚠為什麼需要這個（真實事故，Windows 桌機回報）：
 *   `navigator.serviceWorker.getRegistration()` 只要註冊記錄存在就會回傳物件，
 *   但那個 registration 可能還停在 installing / waiting、**`.active` 是 null**。
 *   此時呼叫 `reg.showNotification()` 會直接拋：
 *     "Failed to execute 'showNotification' on 'ServiceWorkerRegistration':
 *      No active registration available on the ServiceWorkerRegistration."
 *   最容易踩到的時機：①首次載入本站（SW 還在安裝）②剛清過快取／反註冊後重新註冊
 *   ③版本更新後新 SW 尚未接手。
 *
 * 解法：`navigator.serviceWorker.ready` 會等到「有 active worker」才 resolve。
 * ⚠但它在**從未註冊過 SW** 的環境（開發模式、SW 註冊失敗）會**永遠 pending**，
 *   所以一定要加逾時，否則整個通知流程會卡死。
 *
 * @returns 有 active worker 的 registration；取不到則 null（呼叫端應退回頁面層通知）
 */
async function getActiveRegistration(timeoutMs = 3000): Promise<ServiceWorkerRegistration | null> {
  if (!hasWindow() || !('serviceWorker' in navigator)) return null;
  try {
    // 快路徑：已經 active 就不必等
    const cur = await navigator.serviceWorker.getRegistration();
    if (cur?.active) return cur;
    // 慢路徑：等它 activate（附逾時，避免從未註冊時永久 pending）
    const ready = navigator.serviceWorker.ready;
    const timed = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
    const reg = await Promise.race([ready, timed]);
    return reg?.active ? reg : null;
  } catch {
    return null;
  }
}

async function showIntent(intent: NotifyIntent): Promise<void> {
  const opts: NotificationOptions & { renotify?: boolean; silent?: boolean } = {
    body: intent.body,
    tag: intent.tag,
    requireInteraction: intent.requireInteraction,
    renotify: intent.renotify,
    // ⭐v6.185 連鎖需求（補位→馬上輪到我）只更新內容不再出聲
    silent: intent.silent,
  };
  try {
    const reg = await getActiveRegistration();   // v6.033：必須有 active worker，否則 showNotification 會拋
    if (reg) {
      const icon = new URL('icons/icon-192.png', reg.scope.endsWith('/') ? reg.scope : reg.scope + '/').href;
      await reg.showNotification(intent.title, { ...opts, icon, data: { kind: intent.kind } });
      return;
    }
  } catch { /* 無 SW（開發模式）或 SW 發送失敗 → 往下 fallback */ }
  // fallback：桌機可用；Android 會 throw，靜默略過
  try { new Notification(intent.title, opts); } catch { /* 忽略 */ }
}

/** 單則通知的完整流程：決策 → 顯示 → 記錄。回傳是否真的發出。 */
export async function emitIntent(intent: NotifyIntent, hidden: boolean): Promise<boolean> {
  loadSeen();
  const now = Date.now();
  const isTurn = intent.kind === 'turn';
  const roomKey = isTurn ? intent.tag : '';
  const d = decideNotify({
    enabled: getNotifyEnabled(),
    permission: getPermission(),
    hidden,
    key: intent.key,
    seen: _seen,
    now,
    lastShownAt: isTurn ? _turnLastShown.get(roomKey) : undefined,
    minIntervalMs: isTurn ? TURN_MIN_INTERVAL_MS : 0,
  });
  if (!d.show) return false;
  _seen[intent.key] = now;
  if (isTurn) _turnLastShown.set(roomKey, now);
  saveSeen();
  await showIntent(intent);
  return true;
}

/** 報到／可進場：由既有輪詢與 1 秒 tick 呼叫（掃描條件成立者逐一決策）。 */
export function notifyScan(events: AlertEventLite[] | null | undefined, myMatch: AlertMatchLite | null | undefined, now: number): void {
  if (!supported() || !getNotifyEnabled()) return;
  const hidden = typeof document !== 'undefined' && document.hidden === true;
  if (!hidden) return;   // 前景不干擾，省掉後續運算
  for (const intent of scanTournamentAlerts(events, myMatch, now)) void emitIntent(intent, hidden);
}

// ─────────────────────────────────────────────────────────────────────────────
// ⭐⭐⭐ v6.185 「輪到我需要操作」通知（取代 v6.022 的 notifyTurn）。
//
// v6.022 的 notifyTurn 掛在對戰頁「回合換手 edge」上，所以**只有** activePlayerIndex 改變
// 才會發 —— 昏厥補位、對手效果要我做選擇、開局、取獎賞卡通通不會改 activePlayerIndex，
// 全部沒有通知。現在改成：對戰頁**每次盤面落地**都算一次「我現在需不需要操作」，
// 由 decideActNotify 依「不需要 → 需要」這個唯一述詞決定要不要響。
//
// ⚠ 這裡的鏈式狀態**刻意只放記憶體、不寫 localStorage**：
//   持久化的 seen 一旦兩個不同需求撞 key 就是**永久漏發**（比重複發嚴重得多）；
//   只放記憶體的話最壞是重整後多響一次，而重整必然在前景、前景本來就不發。
// ─────────────────────────────────────────────────────────────────────────────
/** roomId → 上一次觀察到的需求 key（null = 當時不需要操作）。 */
const _actPrev = new Map<string, string | null>();
/** roomId → 這一串需求已經「響過」的 key（null = 這一串還沒響過）。 */
const _actRung = new Map<string, string | null>();
/** roomId → 最近幾次真的出聲的時間戳（爆量上限用；⚠只降級成靜默，絕不 drop）。 */
const _actRingAts = new Map<string, number[]>();

/**
 * 對戰頁每次盤面落地呼叫一次（need 為 null 也**必須**呼叫 —— 「需求消失」正是
 * 讓下一個需求能重新響的關鍵訊號；漏掉它就會把兩段本來該分開響的需求併成一串）。
 */
export function notifyAct(roomId: string, need: ActNeed | null): boolean {
  if (!roomId) return false;
  const prevKey = _actPrev.has(roomId) ? (_actPrev.get(roomId) ?? null) : undefined;
  _actPrev.set(roomId, need ? need.key : null);
  const hidden = typeof document !== 'undefined' && document.hidden === true;
  const now = Date.now();
  const d = decideActNotify({
    enabled: getNotifyEnabled(),
    permission: getPermission(),
    hidden,
    need,
    prevKey,
    rungKey: _actRung.has(roomId) ? (_actRung.get(roomId) ?? null) : undefined,
    now,
    recentRingAts: (_actRingAts.get(roomId) ?? []).filter((t) => now - t < ACT_RING_BURST_WINDOW_MS),
    burstWindowMs: ACT_RING_BURST_WINDOW_MS,
    burstMax: ACT_RING_BURST_MAX,
  });
  _actRung.set(roomId, d.nextRungKey);
  if (d.action === 'skip' || !need) return false;
  if (!supported()) return false;
  if (d.action === 'ring') {
    _actRingAts.set(roomId, [...(_actRingAts.get(roomId) ?? []).filter((t) => now - t < ACT_RING_BURST_WINDOW_MS), now]);
  }
  void showIntent({
    kind: 'turn', key: need.key, title: need.title, body: need.body,
    // 同一個房間的對戰內通知共用一個 tag ⇒ 系統上互相覆蓋、通知中心永遠只有最新那一則
    tag: `ptcg-t-turn-${roomId}`,
    renotify: d.action === 'ring',
    silent: d.action !== 'ring',
  });
  return true;
}

/** 離開對戰／回大廳時清掉鏈式狀態（下一場是全新的一串）。 */
export function resetActNotify(roomId?: string): void {
  if (roomId) { _actPrev.delete(roomId); _actRung.delete(roomId); _actRingAts.delete(roomId); return; }
  _actPrev.clear(); _actRung.clear(); _actRingAts.clear();
}

/**
 * 設定頁「發送測試通知」：略過背景判斷（玩家正在看設定頁，必須看得到結果）。
 * v6.024：回傳詳細結果供 UI 顯示——原本無論成功失敗都靜默，玩家按了沒反應完全無從判斷。
 *   ⚠特別是 Windows：系統層級關閉通知或開啟「勿擾/專注輔助」時，瀏覽器**認為自己發送成功**、
 *   不會 throw，但畫面上什麼都沒有。所以「送出成功」也要提示玩家去檢查系統設定。
 */
export async function sendTestNotification(): Promise<{ ok: boolean; via: string; hint: string }> {
  if (!supported()) {
    return { ok: false, via: 'unsupported', hint: isIOSNeedsInstall()
      ? '此裝置需先「加入主畫面」並從主畫面開啟本站才支援通知。'
      : '這個瀏覽器不支援通知功能。' };
  }
  if (getPermission() !== 'granted') {
    return { ok: false, via: 'no-permission', hint: getPermission() === 'denied'
      ? '通知已被瀏覽器封鎖，請點網址列鎖頭圖示 → 通知 → 允許。'
      : '尚未取得通知權限，請先勾選上方的通知開關。' };
  }
  const intent: NotifyIntent = {
    kind: 'checkin', key: 'test', tag: 'ptcg-t-test',
    title: '🔔 通知測試',
    body: '通知已正常運作。賽事報到、可進場、輪到你行動時就會像這樣提醒你。',
  };
  // 先試 Service Worker（Android 必須；桌機也支援），失敗才退回頁面層 Notification
  // ⚠v6.033：這裡原本有兩個 bug —— ①沒確認 registration 有 active worker（會拋
  //   "No active registration available"）②catch 直接 return 失敗，**根本不會落到下面的
  //   頁面層 fallback**。Windows 桌機明明完全支援頁面層 new Notification()，卻因此
  //   在 SW 尚未 activate 時整個收不到通知。現在改成：SW 這條路不通就往下走，不提早 return。
  let swErr = '';
  try {
    const reg = await getActiveRegistration();
    if (reg) {
      const icon = new URL('icons/icon-192.png', reg.scope.endsWith('/') ? reg.scope : reg.scope + '/').href;
      await reg.showNotification(intent.title, { body: intent.body, tag: intent.tag, icon, data: { kind: 'test' } });
      return { ok: true, via: 'sw', hint: '已送出。若沒看到，請檢查 Windows 設定 → 系統 → 通知（總開關與 Edge／Chrome 皆需開啟），並關閉「勿讓我分心／專注輔助」；也可按 Win+N 查看通知中心。' };
    }
    swErr = '背景服務尚未啟用';
  } catch (e) {
    swErr = (e as Error)?.message ?? '未知錯誤';
  }
  try {
    new Notification(intent.title, { body: intent.body, tag: intent.tag });
    return { ok: true, via: 'page', hint: '已送出（改用一般通知，未經背景服務'
      + (swErr ? '：' + swErr : '') + '）。若沒看到，請檢查系統通知設定與勿擾模式；重新整理頁面後背景服務通常就會就緒。' };
  } catch (e) {
    return { ok: false, via: 'page-error', hint: '發送失敗：' + ((e as Error)?.message ?? '未知錯誤') };
  }
}

/** 設定頁診斷資訊：讓玩家（和維護者）一眼看出通知目前卡在哪一關，不必開開發者工具。 */
export async function getNotifyDiagnostics(): Promise<{
  supported: boolean; permission: string; enabled: boolean;
  swRegistered: boolean; pushSubscribed: boolean; iosNeedsInstall: boolean;
  serverRegistered: boolean; serverStage: string; serverDetail: string; pushHost: string;
}> {
  const out = {
    supported: supported(), permission: getPermission(), enabled: getNotifyEnabled(),
    swRegistered: false, pushSubscribed: false, iosNeedsInstall: isIOSNeedsInstall(),
    // v6.026：拆開「瀏覽器已訂閱」與「伺服器已登記」——兩者不同步正是報到推播收不到的真根因，
    //   舊版只顯示前者會出現假綠燈（本機看起來一切正常，伺服器其實一筆訂閱都沒有）。
    serverRegistered: false, serverStage: '', serverDetail: '', pushHost: '',
  };
  try {
    // v6.033：原本 `!!reg` 只要有註冊記錄就顯示 ✅ —— 但 registration 可能還沒 active，
    //   那個狀態下 showNotification 會直接拋錯。判 active 才是「真的能發通知」。
    const reg = await getActiveRegistration();
    out.swRegistered = !!reg?.active;
    if (reg?.pushManager) {
      // ⭐v6.676（複審 P3-A）診斷也要有上限：推播服務不回時，大廳提醒要等診斷讀回來才顯示（逾時 ⇒ 落到 catch，記成沒訂閱）
      const sub = await withPushTimeout(reg.pushManager.getSubscription(), 'getSubscription', 5000);
      out.pushSubscribed = !!sub;
      if (sub) { try { out.pushHost = new URL(sub.endpoint).hostname; } catch { /* 忽略 */ } }
    }
  } catch { /* 保持 false */ }
  const ss = getPushServerState();
  if (ss) { out.serverRegistered = !!ss.ok; out.serverStage = ss.stage || ''; out.serverDetail = ss.detail || ''; }
  return out;
}

/** 各關卡的中文說明（診斷面板顯示，讓玩家自己看得懂卡在哪）。 */
export function describePushStage(stage: string): string {
  switch (stage) {
    case 'ok': return '已登記到伺服器';
    case 'no-permission': return '尚未取得通知權限';
    case 'no-sw': return '背景服務尚未就緒（請完全關閉再重開本 App）';
    case 'server-disabled': return '伺服器目前未啟用推播';
    case 'subscribe-failed': return '瀏覽器建立推播訂閱失敗';
    case 'server-reject': return '登記到伺服器被拒（多半是登入狀態尚未就緒）';
    case 'unsubscribed': return '已取消訂閱';
    case '': return '尚未嘗試登記';
    default: return stage;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// v6.023 階段2 Web Push：訂閱管理
//   分頁關閉／iOS 被凍結時，改由伺服器推播（只推「報到開始」「可進場」兩個低頻事件；
//   「換你行動」維持本地通知不推，避免對戰熱路徑壓垮主機）。
//   ⚠訂閱與取消都要 best-effort：失敗只影響「關掉分頁後收不到」，絕不能擋住本地通知或對戰。
// ─────────────────────────────────────────────────────────────────────────────

/** base64url VAPID 公鑰 → Uint8Array（PushManager.subscribe 要求）。 */
function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/**
 * 向瀏覽器訂閱推播並把訂閱資料送到伺服器。
 * @param api 呼叫錦標賽 API 的函式（沿用對戰頁既有 tApi，含 Firebase 身分驗證）
 */
export type PushSubStage =
  | 'ok' | 'no-window' | 'no-permission' | 'no-sw' | 'server-disabled' | 'subscribe-failed' | 'server-reject';
export type PushSubResult = { ok: boolean; stage: PushSubStage; detail?: string; host?: string };

/** 寫入／讀取「伺服器登記結果」——診斷面板據此分辨假綠燈（瀏覽器有訂閱、伺服器沒收到）。 */
function savePushServerState(s: { ok: boolean; stage: string; detail?: string; host?: string }): void {
  if (!hasWindow()) return;
  try { localStorage.setItem(KEY_PUSH_SERVER, JSON.stringify({ ...s, ts: Date.now() })); } catch { /* 忽略 */ }
}
export function getPushServerState(): { ok: boolean; ts: number; stage: string; detail?: string; host?: string } | null {
  if (!hasWindow()) return null;
  try { const raw = localStorage.getItem(KEY_PUSH_SERVER); return raw ? JSON.parse(raw) : null; } catch { return null; }
}

/** 比對既有訂閱綁的 VAPID 公鑰是否等於伺服器現行公鑰。 */
function sameApplicationServerKey(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const av = new Uint8Array(a);
  if (av.length !== b.length) return false;
  for (let i = 0; i < av.length; i++) if (av[i] !== b[i]) return false;
  return true;
}

export async function subscribePush(api: (path: string, body?: unknown) => Promise<unknown>): Promise<PushSubResult> {
  if (!hasWindow()) return { ok: false, stage: 'no-window' };
  if (getPermission() !== 'granted') return { ok: false, stage: 'no-permission' };
  // v6.026：逐段標記進度，失敗時記錄「卡在哪一關」。原本整段吞錯只回 false，
  //   最致命的情形（瀏覽器訂閱成功、但送伺服器那步 401 被吞）完全看不出來。
  let stage: PushSubStage = 'no-sw';
  try {
    const reg = await getActiveRegistration();   // v6.033 需有 active worker
    if (!reg || !reg.pushManager) { savePushServerState({ ok: false, stage: 'no-sw' }); return { ok: false, stage: 'no-sw' }; }
    stage = 'server-disabled';
    const info = await api('/push/pubkey') as { enabled?: boolean; publicKey?: string | null };
    if (!info?.enabled || !info.publicKey) { savePushServerState({ ok: false, stage: 'server-disabled' }); return { ok: false, stage: 'server-disabled' }; }
    const key = urlBase64ToUint8Array(info.publicKey);
    stage = 'subscribe-failed';
    // ⭐v6.676（v6.674 複審 P3-b）瀏覽器的推播服務呼叫（getSubscription／unsubscribe／subscribe）原本沒有上限：
    //   沒有推播服務的裝置可能永遠不回 ⇒ 登記永遠沒結束、大廳提醒也永遠等不到。各給 15 秒，逾時就記為登記失敗（timeout）。
    let sub = await withPushTimeout(reg.pushManager.getSubscription(), 'getSubscription');
    // v6.026：既有訂閱若綁的是**舊** VAPID 公鑰（伺服器重產過金鑰），推播會被推播服務以 403
    //   VapidPkHashMismatch 擋掉；而伺服器端只清 404/410，這種死訂閱會永久殘留、永遠靜默失敗。
    //   → 公鑰不符就先退訂再重訂，讓它自癒。
    if (sub && !sameApplicationServerKey((sub.options as { applicationServerKey?: ArrayBuffer } | undefined)?.applicationServerKey, key)) {
      try { await withPushTimeout(sub.unsubscribe(), 'unsubscribe'); } catch { /* 退訂失敗仍嘗試重訂 */ }
      sub = null;
    }
    // ⚠ TS 5.7 起 Uint8Array 帶了 ArrayBufferLike 泛型，與 DOM 的 BufferSource 不再自動相容
    //   （理論上可能是 SharedArrayBuffer）。urlBase64ToUint8Array 產出的一定是一般 ArrayBuffer。
    if (!sub) sub = await withPushTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key as BufferSource }), 'subscribe');
    stage = 'server-reject';
    await api('/push/subscribe', { subscription: sub.toJSON() });
    let host = '';
    try { host = new URL(sub.endpoint).hostname; } catch { /* 忽略 */ }
    savePushServerState({ ok: true, stage: 'ok', host });
    // v0.98：訂閱成功後同步一次偏好。⭐v6.566：改成以伺服器為準（syncNotifyCommunity）——
    //   原本無條件送本機值，沒動過勾選的裝置會用預設「開」把同帳號其他裝置的「關」蓋掉。
    await syncNotifyCommunity(api);
    return { ok: true, stage: 'ok', host };
  } catch (e) {
    const detail = String((e as Error)?.message ?? '').slice(0, 140);
    savePushServerState({ ok: false, stage, detail });
    return { ok: false, stage, detail };   // 只失去「關分頁也收得到」，本地通知與對戰不受影響
  }
}

/** ⭐v6.676 推播服務呼叫的上限（毫秒）。 */
export const PUSH_STEP_TIMEOUT_MS = 15000;
/** ⭐v6.676 給瀏覽器推播服務的呼叫加上限：逾時就丟出「<步驟> timeout」（由 subscribePush 記成登記失敗）。 */
export function withPushTimeout<T>(p: Promise<T>, step: string, ms = PUSH_STEP_TIMEOUT_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const to = new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(step + ' timeout')), ms); });
  return Promise.race([p, to]).finally(() => { if (t) clearTimeout(t); });
}

/** 取消推播訂閱（玩家在設定關閉通知時呼叫）。 */
export async function unsubscribePush(api: (path: string, body?: unknown) => Promise<unknown>): Promise<void> {
  if (!hasWindow()) return;
  try {
    const reg = await getActiveRegistration();   // v6.033 需有 active worker
    const sub = await reg?.pushManager?.getSubscription?.();
    if (sub) {
      try { await api('/push/unsubscribe', { endpoint: sub.endpoint }); } catch { /* 伺服器端清不掉也無妨，推播失效會自動清 */ }
      await sub.unsubscribe();
    }
    savePushServerState({ ok: false, stage: 'unsubscribed' });
  } catch { /* 忽略 */ }
}

/**
 * 掛 Service Worker 訊息監聽：使用者點擊通知後 SW 會 postMessage 過來，由前端用 SPA 導頁
 * （不整頁 reload，避免重載整個 app 資源）。
 */
export function initNotifyNav(onNavigate: (url: string) => void): () => void {
  if (!hasWindow() || !navigator.serviceWorker) return () => {};
  loadSeen();
  // ⭐v6.467 回傳移除函式：對戰頁每次掛載都會呼叫一次，不移除就會一直疊（點一次通知導頁好幾次）。
  const handler = (ev: MessageEvent) => {
    const d = ev.data as { type?: string; url?: string } | null;
    if (d && (d.type === 'ptcg-notify-nav' || d.type === 'ptcg-friend-invite') && d.url) onNavigate(d.url);
  };
  try {
    navigator.serviceWorker.addEventListener('message', handler);
  } catch { return () => {}; }
  return () => { try { navigator.serviceWorker.removeEventListener('message', handler); } catch { /* 忽略 */ } };
}
