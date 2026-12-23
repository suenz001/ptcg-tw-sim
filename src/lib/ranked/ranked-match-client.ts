/**
 * ⭐v6.747 積分賽頁直接配對（站長 2026-12-22：「配對的畫面直接在積分賽的分頁顯示，這樣分頁才不會切來切去」）。
 *
 * 分工：
 *   ・本檔（/ranked）：排隊 → 搜尋中 → 找到對手（雙方 15 秒內接受）。伺服器與請求沿用 $lib/casual-match/match-api.ts（kind='ranked'），輪詢節奏也同一份（casualMatchPollMs）。
 *   ・對戰頁（/game）：雙方都接受之後的建房／進房／帶牌組／準備（v6645～v6700 那一整套，一個字都沒動）。
 *   雙方都接受（伺服器回 host／wait-host／join）⇒ 把牌組、先後攻、名稱與那份狀態寫進 sessionStorage，換到對戰頁接手。
 *   伺服器的配對認帳號不認頁面 ⇒ 換頁後繼續查同一筆配對；建房時限 25 秒，換頁只要一兩秒（開始配對時就先載好對戰頁的程式）。
 *
 * 純邏輯、不碰 DOM：請求、計時器、通知都由呼叫端傳進來（守衛直接實跑）。
 */
import type { Deck } from '$lib/decks/types';
import type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow, MatchKind } from '$lib/casual-match/match-api';
import { createPollSlot } from '../casual-match/poll-slot';

/** 雙方都接受之後的狀態：要換到對戰頁了。（hosting＝房間已經開好：只會是同一個帳號在別的分頁接手了，這裡不可以再接）*/
export const RANKED_ENTER_STATES: readonly CasualMatchState[] = ['host', 'wait-host', 'join'];

export const RANKED_DECLINED = '已拒絕這次配對';

export interface RankedMatcherDeps {
  /** ⭐v6.752 每次開始配對叫一次：綁定當下的帳號與流程代號；這一輪的每個請求（含之後的取消）都用它 */
  begin?: () => MatchFlow;
  join: (f?: MatchFlow) => Promise<CasualMatchResult>;
  poll: (f?: MatchFlow, signal?: AbortSignal) => Promise<CasualMatchResult>;
  accept: (matchId: string, ok: boolean, f?: MatchFlow) => Promise<CasualMatchResult>;
  /** auto：自動清理（只取消這一輪加入的）；false＝玩家自己按取消 */
  leave: (keepalive: boolean, f?: MatchFlow, auto?: boolean) => void;
  pollMs: (s: CasualMatchState) => number;
  setTimer: (f: () => void, ms: number) => unknown;
  clearTimer: (t: unknown) => void;
  /** 任何狀態改變都會叫一次 */
  onChange: (s: RankedMatcherState) => void;
  /** 雙方都接受 ⇒ 換到對戰頁（只叫一次） */
  onEnter: (v: CasualMatchView, f?: MatchFlow) => void;
  /** 剛找到對手（播提示音、改分頁標題） */
  onFound?: (v: CasualMatchView) => void;
}
export interface RankedMatcherState { view: CasualMatchView | null; busy: boolean; answering: boolean; entered: boolean; error: string; notice: string;
  /** ⭐v6.751 按開始配對時，伺服器說上一場還沒結束 ⇒ 那一場的房號（畫面給「回到對戰」）；沒有 ⇒ 空字串 */
  unfinished: string }

/** 「還有一場沒結束」的房號：新伺服器直接給；舊伺服器只寫在訊息裡。 */
export function rankedUnfinishedRoom(r: CasualMatchResult): string {
  if (r.ok || r.code !== 'ranked-busy') return '';
  const c = (r.roomCode || (/房號 ([A-Za-z0-9]+)/.exec(r.message) ?? [])[1] || '').toUpperCase();
  return RANKED_ROOM_RE.test(c) ? c : '';
}
export const RANKED_ROOM_RE = /^[A-Z0-9]{4,12}$/;

export function createRankedMatcher(d: RankedMatcherDeps) {
  const s: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };
  let gen = 0, seq = 0, applied = 0, polling = 0;      // gen：停止／重新開始 +1，舊的回應與計時器作廢；seq：回應可能亂序，只採用比已採用的更晚送出的
  let timer: unknown = null, disposed = false;
  let flow: MatchFlow | undefined;        // 目前這一輪的帳號與代號
  const slot = createPollSlot();
  const emit = () => d.onChange({ ...s });
  const clear = () => { if (timer !== null) { d.clearTimer(timer); timer = null; } };
  const active = () => !!s.view && s.view.state !== 'idle';
  function schedule(g: number) {
    clear();
    const ms = d.pollMs(s.view?.state ?? 'idle');
    if (ms) timer = d.setTimer(() => { timer = null; void pollNow(g); }, ms);
  }
  async function pollNow(g: number, wake = false) {
    if (g !== gen) return;
    const n = ++seq, f = flow; polling++;
    const r = await slot.run(g, (signal) => d.poll(f, signal), wake).finally(() => { polling--; });
    if (!r || g !== gen) return;   // null＝已經有一個在路上（它回來會排下一次），或這一個被取代了
    if (!r.ok && r.code === 'account-changed') { halt(false, true); s.notice = r.message; emit(); return; }
    if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }   // 網路抖一下 ⇒ 下一輪再試
    apply(r.view, g, n);
  }
  function apply(v: CasualMatchView, g: number, n: number) {
    if (g !== gen) return;
    if (v.notice) s.notice = v.notice;
    // ⭐v6.752 丟掉過舊的回應也要接著排：它在路上時，計時器那一次會被席位擋掉（不排的話就再也沒有下一次）
    if (n < applied) { emit(); if (timer === null) schedule(g); return; }
    applied = n;
    s.error = '';
    const prev = s.view?.state;
    s.view = v;
    if (RANKED_ENTER_STATES.includes(v.state)) { gen++; clear(); s.entered = true; emit(); d.onEnter(v, flow); return; }
    if (v.state === 'hosting') { gen++; clear(); s.view = null; s.notice = '這場對戰已經在另一個分頁開啟'; emit(); return; }
    if (v.state === 'idle') { gen++; clear(); s.view = null; if (prev && prev !== 'idle' && !v.notice) s.notice = '配對已中斷，請重新開始'; emit(); return; }
    if (v.state === 'found' && prev !== 'found') d.onFound?.(v);
    emit(); schedule(g);
  }
  function halt(keepalive: boolean, auto: boolean) {
    if (s.entered) return;
    const was = active() || s.busy, f = flow;
    gen++; clear(); slot.drop(); s.view = null; s.error = ''; s.busy = false; s.answering = false; emit();
    if (was) d.leave(keepalive, f, auto);
  }
  return {
    isActive: active,
    state: () => s.view?.state ?? 'idle',
    /**
     * ⭐v6.755 同時排兩種配對時，另一種查詢順便把這一種也查了：先拿票（這一種自己的下一次查詢先停掉），結果回來再交進來。
     *   null＝這一種自己已經有查詢在路上，或正在回答接受／拒絕 ⇒ 不必順便查。feed(null)＝沒拿到 ⇒ 照原本的節奏自己查。
     */
    ticket(): { flow: MatchFlow | undefined; feed: (r: CasualMatchResult | null) => void } | null {
      if (!active() || polling || s.answering || s.entered) return null;
      const g = gen, n = ++seq; clear();
      return { flow, feed: (r) => { if (g !== gen || s.entered) return; if (r && r.ok) apply(r.view, g, n); else if (timer === null) schedule(g); } };
    },
    async start() {
      if (disposed || s.busy || active() || s.entered) return;
      const g = ++gen, n = ++seq, f = (flow = d.begin?.());
      s.busy = true; s.error = ''; s.notice = ''; s.unfinished = ''; emit();
      const r = await d.join(f);
      if (g !== gen) { if (r.ok) d.leave(false, f, true); return; }   // 等待期間取消或離開 ⇒ 伺服器那邊可能已排進去，要退掉（只退這一輪、用這一輪的帳號；畫面已經是新的一輪，不動）
      s.busy = false;
      if (!r.ok) { s.unfinished = rankedUnfinishedRoom(r); s.error = s.unfinished ? '' : r.message; s.view = null; emit(); return; }
      apply(r.view, g, n);
    },
    /** ⭐v6.755 接續一輪已經在佇列裡的配對（不重新加入）。 */
    adopt(view: CasualMatchView, f?: MatchFlow) { if (disposed || active() || s.busy || s.entered) return; flow = f; const g = ++gen, n = ++seq; apply(view, g, n); },
    async answer(ok: boolean) {
      const v = s.view;
      if (!v || v.state !== 'found' || !v.matchId || s.answering) return;
      const g = gen, n = ++seq;
      s.answering = true; emit();
      const r = await d.accept(v.matchId, ok, flow);
      if (g !== gen) return;
      s.answering = false;
      if (!ok) { gen++; clear(); s.view = null; s.notice = RANKED_DECLINED; emit(); return; }
      if (!r.ok) { s.error = r.message; emit(); schedule(g); return; }
      apply(r.view, g, n);
    },
    /** 取消配對／離開頁面。已經要換到對戰頁 ⇒ 什麼都不做（不可以把剛成立的配對退掉）。auto＝不是玩家按的（關頁、換帳號）。 */
    stop(keepalive = false, auto = keepalive) { halt(keepalive, auto); },
    /** 元件銷毀：退出佇列，而且從此不能再開始（按了開始、還在等版本檢查時就離開頁面 ⇒ 不可在背景排隊）。 */
    dispose() { this.stop(true); disposed = true; },
    /** 分頁回到前景 ⇒ 立刻查一次（背景分頁的計時器會被瀏覽器節流）。 */
    wake() { if (active() && !s.entered) { clear(); void pollNow(gen, true); } },
    setMessage(error: string, notice = '') { s.error = error; s.notice = notice; emit(); },
  };
}

// ── 換頁交接（sessionStorage：只在這個分頁、讀一次就刪）────────────────────────
export const RANKED_HANDOFF_KEY = 'ptcg-ranked-handoff';
export const RANKED_NOTICE_KEY = 'ptcg-ranked-notice';
/** 建房時限 25 秒 ⇒ 超過就不接手（配對早就失效了）。 */
export const RANKED_HANDOFF_MAX_MS = 25000;
export type RankedFirstPref = 'random' | 'first' | 'second' | 'opponent';
export interface RankedHandoff { uid: string; deckId: string; firstPref: RankedFirstPref; name: string; view: CasualMatchView; at: number;
  /** ⭐v6.755 哪一種配對（沒寫＝積分賽） */
  kind?: MatchKind;
  /** 整副牌組一起帶過去：對戰頁不必等雲端牌組同步完才能進房（建房時限只有 25 秒） */
  deck: Deck;
  /** ⭐v6.753 這一輪的流程代號：對戰頁接著用同一個 ⇒ 之後的清理只動這一輪 */
  cid?: string }
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const box = (): Box | null => { try { return typeof sessionStorage !== 'undefined' ? sessionStorage : null; } catch { return null; } };

export function saveRankedHandoff(h: RankedHandoff, st: Box | null = box()): boolean {
  try { if (!st) return false; st.setItem(RANKED_HANDOFF_KEY, JSON.stringify(h)); return true; } catch { return false; }
}
/** 只看有沒有新鮮的交接資料（不刪；對戰頁一打開就要先蓋上「正在進入對戰」）。 */
export function hasRankedHandoff(now: number, st: Box | null = box()): boolean {
  try { const h = JSON.parse(st?.getItem(RANKED_HANDOFF_KEY) || 'null') as RankedHandoff | null; return !!h && typeof h.at === 'number' && now >= h.at && now - h.at <= RANKED_HANDOFF_MAX_MS; } catch { return false; }
}
/** ⭐v6.753 只看這一輪的流程代號（登入狀態太慢、放棄接手時用來取消這一輪）。 */
export function rankedHandoffCid(st: Box | null = box()): string {
  try { const h = JSON.parse(st?.getItem(RANKED_HANDOFF_KEY) || 'null') as RankedHandoff | null; return h && typeof h.cid === 'string' ? h.cid : ''; } catch { return ''; }
}
/** 取出並刪掉；不是這個帳號的、過期的、內容不完整的 ⇒ null。 */
export function takeRankedHandoff(uid: string, now: number, st: Box | null = box()): RankedHandoff | null {
  let raw: string | null = null;
  try { raw = st ? st.getItem(RANKED_HANDOFF_KEY) : null; st?.removeItem(RANKED_HANDOFF_KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const h = JSON.parse(raw) as RankedHandoff;
    if (!h || !uid || h.uid !== uid || typeof h.at !== 'number' || now < h.at || now - h.at > RANKED_HANDOFF_MAX_MS) return null;
    if (!h.deckId || h.deck?.id !== h.deckId || !Array.isArray(h.deck.entries) || !h.name || !h.view || !RANKED_ENTER_STATES.includes(h.view.state)) return null;
    if (!['random', 'first', 'second', 'opponent'].includes(h.firstPref)) return null;
    return h;
  } catch { return null; }
}
/** 對戰頁 → 積分賽頁的一句說明（例如「對手沒有進房」）。 */
export function saveRankedNotice(text: string, st: Box | null = box()): void { try { st?.setItem(RANKED_NOTICE_KEY, text); } catch { /* 沒有也不影響 */ } }
export function takeRankedNotice(st: Box | null = box()): string {
  try { const v = st?.getItem(RANKED_NOTICE_KEY) || ''; st?.removeItem(RANKED_NOTICE_KEY); return v.slice(0, 120); } catch { return ''; }
}

/** 剛從一場積分賽回來 ⇒ 積分賽頁稍後安靜地補讀一次（對手那邊回報、結算要幾秒；最近 20 場有 15 秒快取）。 */
const RANKED_RETURN_KEY = 'ptcg-ranked-return';
export const RANKED_RETURN_REFRESH_MS = 17000;
export function markRankedReturn(st: Box | null = box()): void { try { st?.setItem(RANKED_RETURN_KEY, '1'); } catch { /* 沒有也不影響 */ } }
export function takeRankedReturn(st: Box | null = box()): boolean { try { const v = st?.getItem(RANKED_RETURN_KEY) === '1'; st?.removeItem(RANKED_RETURN_KEY); return v; } catch { return false; } }

// ── 本機回放 ────────────────────────────────────────────────────────────
/** 這台瀏覽器存的回放：對局 id → 回放 id（同一局有多份取最新的；清單本來就新到舊）。 */
export function rankedReplayMap(list: readonly { id: string; meta: { gameId?: unknown } }[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of list) { const g = r.meta && typeof r.meta.gameId === 'string' ? r.meta.gameId : ''; if (g && !m.has(g)) m.set(g, r.id); }
  return m;
}
/** 對戰頁網址帶的本機回放 id（?rkreplay=）。 */
export function rankedReplayIdOf(search: string): string | null {
  try { const v = new URLSearchParams(search).get('rkreplay'); return v && v.length <= 80 && /^r_\d+_/.test(v) ? v : null; } catch { return null; }
}
