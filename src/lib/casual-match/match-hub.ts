/**
 * ⭐v6.755 跨頁配對（站長 2026-12-23：「切換分頁也照樣能排隊配對」「還能到一般對戰那邊去按配對，看看哪種先配到」）。
 *
 * 以前配對由各頁自己管 ⇒ 離開那一頁就取消。現在由這一份全站共用的管理員管「按下開始 → 搜尋中 → 找到對手 → 雙方都接受」：
 *   ・一般對戰與積分賽各一格，可以同時排。輪詢節奏、流程代號、接受與取消都沿用 ranked-match-client.ts 的那一套（一格一個）。
 *   ・同時排兩種時一次查完兩邊（matchPollBoth），請求數與只排一種時一樣。
 *   ・先成立的那一種進對戰，另一種在伺服器端同時退出（這裡也收掉）。
 *   ・雙方都接受之後的建房、進房、帶牌組仍由對戰頁做（交接資料見 ranked-match-client.ts 的 RankedHandoff）。
 * 純邏輯、不碰 DOM：請求、計時器、換頁都由呼叫端傳進來（正式的接線在 match-hub-live.ts）。
 */
import type { Deck } from '$lib/decks/types';
import type { CasualMatchResult, CasualMatchState, CasualMatchView, MatchFlow, MatchKind } from './match-api';
import { createRankedMatcher, RANKED_DECLINED, type RankedFirstPref, type RankedHandoff, type RankedMatcherState } from '../ranked/ranked-match-client';

export interface HubMeta { uid: string; deck: Deck; name: string; firstPref: RankedFirstPref }
/** at：收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）。 */
export interface HubEntry { state: RankedMatcherState; at: number; deckName: string }
export type HubView = Record<MatchKind, HubEntry | null>;
export interface HubDeps {
  begin: () => MatchFlow;
  join: (kind: MatchKind, m: HubMeta, f?: MatchFlow) => Promise<CasualMatchResult>;
  poll: (kind: MatchKind, f?: MatchFlow, signal?: AbortSignal) => Promise<CasualMatchResult>;
  pollBoth: (flows: Record<MatchKind, MatchFlow | undefined>, signal?: AbortSignal) => Promise<{ both: boolean; casual: CasualMatchResult; ranked: CasualMatchResult }>;
  accept: (kind: MatchKind, matchId: string, ok: boolean, f?: MatchFlow) => Promise<CasualMatchResult>;
  leave: (kind: MatchKind, keepalive: boolean, f?: MatchFlow, auto?: boolean) => void;
  pollMs: (s: CasualMatchState) => number;
  setTimer: (f: () => void, ms: number) => unknown;
  clearTimer: (t: unknown) => void;
  now: () => number;
  onChange: (v: HubView) => void;
  onFound: (kind: MatchKind) => void;
  onEnter: (h: RankedHandoff) => void;
  /** 排隊中的那一種結束了，而且不是玩家自己按的（中斷、時段結束、換帳號、進了別的對戰）⇒ 人在別的頁面也要看得到原因 */
  onEnd?: (kind: MatchKind, why: string) => void;
}
export const HUB_KINDS: readonly MatchKind[] = ['ranked', 'casual'];
const IDLE: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };

export function createMatchHub(d: HubDeps) {
  type Slot = { mt: ReturnType<typeof createRankedMatcher>; meta: HubMeta };
  const slots: Record<MatchKind, Slot | null> = { casual: null, ranked: null };
  const out: HubView = { casual: null, ranked: null };
  let quiet = false;   // 正在由這裡收掉（玩家按的，或等一下會自己說明原因）
  const end = (k: MatchKind, why: string) => { if (why && why !== RANKED_DECLINED) d.onEnd?.(k, why); };
  const halt = (k: MatchKind, keepalive: boolean, auto: boolean) => { quiet = true; try { slots[k]?.mt.stop(keepalive, auto); } finally { quiet = false; } };
  let split = false;   // 伺服器還沒有「兩邊一起查」⇒ 各查各的
  const other = (k: MatchKind): MatchKind => (k === 'ranked' ? 'casual' : 'ranked');
  const emit = () => d.onChange({ ...out });
  const live = (k: MatchKind) => { const s = out[k]?.state; return !!s && (s.busy || s.entered || (!!s.view && s.view.state !== 'idle')); };
  function set(k: MatchKind, state: RankedMatcherState) {
    const p = out[k], was = live(k) && !!p!.state.view;
    out[k] = { state, at: p && p.state.view === state.view ? p.at : d.now(), deckName: slots[k]?.meta.deck.name ?? '' };
    emit();
    if (was && !quiet && !live(k)) end(k, state.error || state.notice);
  }
  async function poll(k: MatchKind, f?: MatchFlow, signal?: AbortSignal): Promise<CasualMatchResult> {
    const o = other(k), t = split ? null : slots[o]?.mt.ticket() ?? null;
    if (!t) return d.poll(k, f, signal);
    let r: Awaited<ReturnType<HubDeps['pollBoth']>> | null = null;
    try { r = await d.pollBoth({ casual: k === 'casual' ? f : t.flow, ranked: k === 'ranked' ? f : t.flow }, signal); } finally { t.feed(r && r.both ? r[o] : null); }
    if (!r.both) { split = true; return d.poll(k, f, signal); }
    return r[k];
  }
  function make(k: MatchKind, meta: HubMeta): Slot {
    // 這一格換了新的一輪 ⇒ 舊的那一份晚到的狀態不可以蓋過來
    let me: Slot | null = null;
    const mt = createRankedMatcher({
      begin: d.begin, join: (f) => d.join(k, meta, f), poll: (f, signal) => poll(k, f, signal), accept: (id, ok, f) => d.accept(k, id, ok, f),
      leave: (keepalive, f, auto) => d.leave(k, keepalive, f, auto), pollMs: d.pollMs, setTimer: d.setTimer, clearTimer: d.clearTimer,
      onChange: (s) => { if (slots[k] === me) set(k, s); },
      onFound: () => d.onFound(k),
      onEnter: (view, flow) => {
        const o = other(k); halt(o, false, true); slots[o] = null; out[o] = null; emit();   // 另一種到此結束（伺服器也已經讓他退出）
        d.onEnter({ uid: meta.uid, deckId: meta.deck.id, firstPref: meta.firstPref, name: meta.name, view, at: d.now(), kind: k, cid: flow?.cid, deck: meta.deck });
      },
    });
    return (me = { mt, meta });
  }
  const hub = {
    active: live,
    any: () => HUB_KINDS.some(live),
    async start(k: MatchKind, meta: HubMeta) {
      if (live(k) || live(other(k)) && out[other(k)]!.state.entered) return;
      const s = (slots[k] = make(k, meta));
      await s.mt.start();
    },
    /** 雙方都接受後對手沒開成房，伺服器讓我回到佇列 ⇒ 對戰頁把那一輪交回來，繼續排（不重新加入、等待時間不變）。 */
    adopt(k: MatchKind, meta: HubMeta, view: CasualMatchView, flow?: MatchFlow) { const s = (slots[k] = make(k, meta)); s.mt.adopt(view, flow); },
    answer(k: MatchKind, ok: boolean) { return slots[k]?.mt.answer(ok) ?? Promise.resolve(); },
    /** 玩家自己按取消。 */
    stop(k: MatchKind) { halt(k, false, false); },
    /** 自動收掉（進了別的對戰、換帳號、關頁）。why：要告訴玩家的原因。 */
    stopAll(why = '', keepalive = false) {
      for (const k of HUB_KINDS) if (live(k) && !out[k]!.state.entered) { halt(k, keepalive, true); if (why) { slots[k]!.mt.setMessage('', why); end(k, why); } }
    },
    /** 登入的帳號變了 ⇒ 用原本的帳號取消。 */
    account(uid: string) { for (const k of HUB_KINDS) if (live(k) && slots[k]!.meta.uid !== uid && !out[k]!.state.entered) { const why = '登入的帳號已經變更，請重新開始配對'; halt(k, false, true); slots[k]!.mt.setMessage(why); end(k, why); } },
    /** 回到前景 ⇒ 立刻查一次；兩種都在排 ⇒ 查一種就會順便查另一種。 */
    wake() { const k = HUB_KINDS.find((x) => out[x]?.state.view?.state === 'found') ?? HUB_KINDS.find((x) => !!out[x]?.state.view && live(x)); if (k) slots[k]!.mt.wake(); },
    /** 還沒開始就要說的話（沒選牌組、版本太舊…）。 */
    message(k: MatchKind, error: string, notice = '') { if (live(k)) return; slots[k] = null; out[k] = { state: { ...IDLE, error, notice }, at: d.now(), deckName: '' }; emit(); },
    /** 對戰頁已經接手 ⇒ 清掉「正在進入對戰」。 */
    entered() { for (const k of HUB_KINDS) if (out[k]?.state.entered) { slots[k] = null; out[k] = null; } emit(); },
  };
  return hub;
}
export type MatchHub = ReturnType<typeof createMatchHub>;
