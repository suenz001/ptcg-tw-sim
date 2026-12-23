/**
 * ⭐v6.755 跨頁配對的正式接線（邏輯在 match-hub.ts）：真的請求、計時器、換頁、提示音。整個網站只有這一份，換頁不會消失。
 *   第一次按「開始配對」才掛上監聽（登入狀態、回到前景、關頁）；沒在配對時不發任何請求。
 */
import { get, writable } from 'svelte/store';
import { onAuthStateChanged } from 'firebase/auth';
import { base } from '$app/paths';
import { goto, preloadCode } from '$app/navigation';
import { auth } from '$lib/firebase';
import { playSfx } from '$lib/audio/sfx';
import { loadAudioPrefs } from '$lib/audio/settings';
import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs, matchPollBoth, newMatchFlow, type MatchKind } from './match-api';
import { createMatchHub, HUB_KINDS, type HubMeta, type HubView } from './match-hub';
import { matchDockOn, matchInline } from './match-dock-signal';
import { saveRankedHandoff, type RankedHandoff } from '../ranked/ranked-match-client';

/** 兩格的狀態（null＝沒有）。頁面與配對小列都讀這一份。 */
export const matchView = writable<HubView>({ casual: null, ranked: null });
/** 要換到對戰頁的網址（「太久沒反應？」按鈕用）。 */
export const matchEnterUrl = writable('');

/** 在別的頁面時排隊被結束 ⇒ 小列顯示一次原因（8 秒，或按「知道了」）。 */
export const matchNote = writable('');
let noteTimer: ReturnType<typeof setTimeout> | undefined;
export function setMatchNote(text: string): void {
  clearTimeout(noteTimer);
  matchNote.set(text);
  if (text) noteTimer = setTimeout(() => setMatchNote(''), 8000);
  matchDockOn.set(matchHub.any() || !!text);
}

/** 對戰頁開著、而且現在接得了 ⇒ 直接在原地接手（回 true）；否則換頁。 */
let host: ((h: RankedHandoff) => boolean) | null = null;
export function setMatchHost(f: ((h: RankedHandoff) => boolean) | null): void { host = f; }

let title: string | null = null;
const restoreTitle = () => { if (title !== null) { try { document.title = title; } catch { /* noop */ } title = null; } };

export const matchHub = createMatchHub({
  begin: () => newMatchFlow(),
  join: (k, m, f) => casualMatchJoin(m.deck.entries, m.deck.name, m.name, k, f),
  poll: (k, f, signal) => casualMatchPoll(k, f, signal),
  pollBoth: matchPollBoth,
  accept: (k, id, ok, f) => casualMatchAccept(id, ok, k, f),
  leave: (k, keepalive, flow, auto) => { void casualMatchLeave({ keepalive, flow, auto }, k); },
  pollMs: casualMatchPollMs,
  setTimer: (f, ms) => setTimeout(f, ms),
  clearTimer: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
  onChange: (v) => {
    if (!HUB_KINDS.some((k) => v[k]?.state.view?.state === 'found')) restoreTitle();
    matchView.set(v);
    matchDockOn.set(matchHub.any() || !!get(matchNote));
  },
  onEnd: (k, why) => { if (!get(matchInline)[k]) setMatchNote((k === 'ranked' ? '積分賽：' : '一般對戰：') + why); },
  onFound: () => {
    try { if (title === null) title = document.title; document.title = '⚔️ 找到對手！'; } catch { /* noop */ }
    try { playSfx('match-found'); } catch { /* 音效不影響配對 */ }
  },
  onEnter: (h) => {
    restoreTitle();
    if (host?.(h)) { matchHub.entered(); return; }
    saveRankedHandoff(h);
    const url = base + '/game?mode=online&' + (h.kind === 'casual' ? 'match=1' : 'ranked=1');
    matchEnterUrl.set(url);
    // 已經在對戰頁、但接不了（例如正在看回放）⇒ 整頁重新載入；其他頁面照常換頁，程式檔載不到（網站剛更新過）才整頁載入
    if (/\/game(\.html)?\/?$/.test(location.pathname)) { window.location.href = url; return; }
    goto(url).catch(() => { window.location.href = url; });
  },
});

let wired = false;
function wire(): void {
  if (wired || typeof document === 'undefined') return;
  wired = true;
  loadAudioPrefs();   // 靜音與音量設定（不讀的話，設過靜音的人仍會聽到提示音）
  onAuthStateChanged(auth, (u) => matchHub.account(u && !u.isAnonymous ? u.uid : ''));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') matchHub.wake(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) matchHub.entered(); });   // 整頁換去對戰之後按「上一頁」回來 ⇒ 不可以還停在「正在進入對戰」
  window.addEventListener('pagehide', () => matchHub.stopAll('', true));   // 關分頁／重新整理 ⇒ 不在佇列裡留幽靈（已經要進對戰時不做事）
}
/** 開始配對（版本、名稱、牌組張數由呼叫的頁面先檢查好；still：等程式載入之後再問一次還要不要排）。 */
export async function startMatch(kind: MatchKind, meta: HubMeta, still: () => boolean = () => true): Promise<void> {
  wire();
  // 小列與「找到對手」視窗都在這支程式裡；網站剛更新過、舊的程式檔已經不在 ⇒ 不可以排進去（找到對手會按不到接受）
  try { await import('./MatchDock.svelte'); } catch { matchHub.message(kind, '網站剛更新過，請重新整理頁面，再開始配對'); return; }
  if ((auth.currentUser?.uid ?? '') !== meta.uid || !still()) return;   // 等待期間換了帳號、去開房或加入房間
  setMatchNote('');
  void Promise.resolve(preloadCode(base + '/game')).catch(() => { /* 先載不到 ⇒ 換頁時再載 */ });
  await matchHub.start(kind, meta);
}
