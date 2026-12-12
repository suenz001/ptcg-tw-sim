// ⭐v6.719 錦標賽回放：本輪對手的場次上鎖（站長 2026-12-12）。
//   玩家反應：下一輪開始前回看前一輪的回放，就能把下一輪對手的牌組看光。
//   站長裁定：
//     ① 賽事進行中看回放一律要登入（email 帳號）；賽事歸檔後維持免登入公開。
//     ② 下一輪對手公布後，不讓玩家看「本輪對手」打過的場次（只鎖那些場次），兩人這一輪打完就自動解開。
//     ③ 觀戰不受影響。
//   ⚠ 真正的鎖在伺服器（server v2.02，哨兵 v202-replay-opp-lock）。這裡只做兩件事：
//     ・看回放時帶登入憑證（等 Firebase 決定登入狀態、取 token 都有 6 秒上限，逾時就不帶，交給伺服器回看得懂的錯誤）。
//     ・賽程表上提前標出鎖住的場次（用伺服器已經給的 oppName 比對名字，不新增任何請求）。
//       名字相同的兩位玩家可能標錯 ⇒ 只是提示，點下去仍以伺服器的判定為準。

export const REPLAY_LOGIN_CODE = 'replay-login-required';
export const REPLAY_OPP_LOCK_CODE = 'replay-opponent-locked';
export const REPLAY_OPP_LOCK_TEXT = '這是你本輪對手打過的場次，你們這一輪打完後就可以看回放';
// ⭐v6.720（sol 審查）伺服器 v2.03 另外兩種代碼：房間查不到可信的場次、判定時資料庫失敗
export const REPLAY_MISSING_CODE = 'replay-match-missing';
export const REPLAY_CHECK_FAILED_CODE = 'replay-check-failed';
export const REPLAY_CHECK_FAILED_TEXT = '伺服器忙碌，請稍後再試一次';

/** 取 token 的最小介面（Firebase Auth 的子集，方便守衛替換） */
export interface ReplayAuthLike {
  authStateReady?: () => Promise<void>;
  currentUser: { isAnonymous: boolean; getIdToken: () => Promise<string> } | null;
}

const _timeout = <T>(ms: number, v: T) => new Promise<T>((r) => setTimeout(() => r(v), ms));

/** 看錦標賽回放用的標頭：email 帳號 ⇒ 帶 Bearer token；匿名、沒登入、逾時 ⇒ 不帶。 */
export async function tournReplayHeaders(auth: ReplayAuthLike | null, waitMs = 6000): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    if (!auth) return headers;
    // 直接打開分享連結（?treplay=）時 Firebase 可能還沒還原登入狀態 ⇒ 先等它（最多 waitMs）
    if (typeof auth.authStateReady === 'function') await Promise.race([auth.authStateReady().catch(() => undefined), _timeout(waitMs, undefined)]);
    const u = auth.currentUser;
    if (!u || u.isAnonymous) return headers;
    const tok = await Promise.race([u.getIdToken().catch(() => null), _timeout<string | null>(waitMs, null)]);
    if (tok) headers['Authorization'] = 'Bearer ' + tok;
  } catch { /* 取不到就不帶，伺服器會回看得懂的錯誤 */ }
  return headers;
}

/** 帶登入憑證的 fetch（錦標賽 /replay 與逐動作 /api/replay/tourn-steps 共用）。 */
export function makeTournReplayFetch(getAuth: () => ReplayAuthLike | null, fetchImpl: typeof fetch = fetch): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const extra = await tournReplayHeaders(getAuth());
    const headers = { ...((init && (init.headers as Record<string, string>)) || {}), ...extra };
    return fetchImpl(input, { ...(init || {}), headers });
  }) as typeof fetch;
}

/** 回放載入失敗時給玩家看的文字：伺服器的鎖／要登入 ⇒ 直接用伺服器的說明；其他維持原本的「回放載入失敗（狀態碼）」。 */
export function tournReplayFailText(status: number, body: unknown): string {
  const b = body as { code?: unknown; error?: unknown } | null;
  if (b && (b.code === REPLAY_OPP_LOCK_CODE || b.code === REPLAY_LOGIN_CODE || b.code === REPLAY_MISSING_CODE) && typeof b.error === 'string' && b.error) return b.error;
  if (b && b.code === REPLAY_CHECK_FAILED_CODE) return REPLAY_CHECK_FAILED_TEXT;
  return '回放載入失敗（' + status + '）';
}

/**
 * ⭐v6.720（sol 審查）對局結束時「下載復盤」失敗的說明：依回應代碼區分對手鎖、要登入、紀錄尚未就緒。
 *   沒有代碼的 403 ＝ 原端點的「此對戰尚未結束」（伺服器還在寫結束紀錄）⇒ 維持原本「請幾秒後再按一次」。
 */
export function tournReplayDownloadFailText(status: number, body: unknown): string {
  const b = body as { code?: unknown; error?: unknown } | null;
  if (b && (b.code === REPLAY_OPP_LOCK_CODE || b.code === REPLAY_LOGIN_CODE || b.code === REPLAY_MISSING_CODE) && typeof b.error === 'string' && b.error) return b.error;
  if (b && b.code === REPLAY_CHECK_FAILED_CODE) return REPLAY_CHECK_FAILED_TEXT;
  if (status === 403) return '伺服器還在整理這場的紀錄，請幾秒後再按一次';
  return '下載失敗：' + ((b && typeof b.error === 'string' && b.error) || ('HTTP ' + status));
}

/**
 * 賽程表上這一場的回放要不要標成上鎖（只是提示）。
 *   ⭐v6.720（sol 審查）鎖頭按鈕照樣送出請求，由伺服器判定（同名玩家、參賽中的管理員、配對畫面還沒更新時，提示可能不準）。
 *   myMatch：/event 回的「我本輪可進行的對戰」{ eventId, round, oppName }；沒有 ⇒ 不鎖（已淘汰、輪空、這輪打完）。
 *   myRoundDone：賽程表已經顯示我這一輪打完了（myMatch 可能還是上一次輪詢的舊值）⇒ 不鎖。
 */
export function tournReplayOppLocked(
  m: { status?: unknown; bye?: unknown; mine?: unknown; p1name?: unknown; p2name?: unknown } | null,
  eventId: unknown,
  myMatch: { eventId?: unknown; oppName?: unknown } | null,
  myRoundDone: boolean,
): boolean {
  if (!m || !myMatch || myRoundDone) return false;
  if (m.status !== 'done' || m.bye || m.mine === true) return false;
  if (!eventId || myMatch.eventId !== eventId) return false;
  const opp = myMatch.oppName;
  if (typeof opp !== 'string' || !opp) return false;
  return m.p1name === opp || m.p2name === opp;
}

export const REPLAY_LOGIN_TEXT = '賽事進行中，看回放要先用 email 帳號登入';
/**
 * ⭐v6.719（複審 P3-1）觀戰輪詢被伺服器的已結束房間閘擋下（tApi 丟出的錯誤：status＋「狀態碼: 回應前 160 字」）⇒ 回給玩家看的說明；不是這兩種 ⇒ null。
 *   觀戰輪詢的單次失敗本來就忽略；但被鎖住會永遠拿不到新版本（每 2 秒全量重打、畫面停在終局前一格），所以要離開觀戰並說明。
 */
export function tournRoomLockText(e: unknown): string | null {
  const o = e as { status?: unknown; message?: unknown } | null;
  if (!o || (o.status !== 401 && o.status !== 403 && o.status !== 404)) return null;
  const msg = typeof o.message === 'string' ? o.message : '';
  if (o.status === 403 && msg.includes(REPLAY_OPP_LOCK_CODE)) return REPLAY_OPP_LOCK_TEXT;
  if (o.status === 401 && msg.includes(REPLAY_LOGIN_CODE)) return REPLAY_LOGIN_TEXT;
  if (o.status === 404 && msg.includes(REPLAY_MISSING_CODE)) return '找不到這場對戰';   // ⭐v6.720 房間查不到可信的場次
  return null;
}
