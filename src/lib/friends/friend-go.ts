/**
 * ⭐v6.774 好友名單的「加入／觀戰／邀請對戰」與「接受邀請」：不管在哪一頁按，都走這一支。
 *   ・對戰頁（或錦標賽大廳）開著而且接得了 ⇒ 原地處理；否則把目的記在這個分頁（只用一次、60 秒內、同一個帳號），換到對戰頁再做。
 *   ・目的放 sessionStorage，網址只帶 fgo=1 ⇒ 重新整理、上一頁、分享網址都不會再做一次。
 *   ・本檔不發請求、沒有計時器。
 */
import { get } from 'svelte/store';
import { base } from '$app/paths';
import { goto } from '$app/navigation';
import { auth } from '$lib/firebase';
import { accountPage, accountPanel } from '$lib/account/account-store';
import { matchView } from '$lib/casual-match/match-hub-live';
import { HUB_KINDS, type HubView } from '$lib/casual-match/match-hub';

export type FriendGoAct = 'join' | 'watch' | 'twatch' | 'duel';
export interface FriendGo {
  act: FriendGoAct;
  /** join／watch／twatch 用 */
  room?: string;
  /** duel 用 */
  fid?: string;
  nick?: string;
  /** ⭐v6.775 進房那一刻要核對的房間建立時間（好友名單給的）。 */
  made?: number;
  /** ⭐v6.776 換頁之前已經坐下的座位（哪個房間身分、哪一間）⇒ 換過去只接手，不再進房一次。 */
  own?: { uid: string; made: number; at?: number };
  /** 那個座位是這一次才坐下的 ⇒ 到了那一頁不能進時要還回去（原本就坐著的不動）。 */
  fresh?: boolean;
  /** ⭐v6.777 玩家已經同意「先不去打」的那一場錦標賽 ⇒ 換過去不再因為它擋下。 */
  due?: string;
  /** 版本檢查已經做過（接受邀請前就檢查了）。 */
  gated?: boolean;
  /** 從哪一頁來的（邀請沒有人接受時回去） */
  from?: string;
}
const KEY = 'ptcg-friend-go';
const TTL_MS = 60000;
export const NO_STORE_MSG = '瀏覽器不允許儲存資料，無法換到對戰頁。請關閉無痕模式或開放網站資料後再試。';

let host: ((g: FriendGo) => boolean) | null = null, hostBlock: (() => string) | null = null;
/** 對戰頁登記「可以原地處理」；回 false ⇒ 這一頁做不了，改用換頁。block：這一頁現在能不能離開（進場中、配對中、對戰中）⇒ 換頁前也要問。 */
export function setFriendGoHost(f: ((g: FriendGo) => boolean) | null, block: (() => string) | null = null): void { host = f; hostBlock = f ? block : null; }

/** 還原存起來的目的（純函式，守衛直接實跑）：格式不對、過期、不是同一個帳號 ⇒ null。 */
export function parseFriendGo(raw: string | null, uid: string, now: number): FriendGo | null {
  try {
    const o = JSON.parse(raw || 'null');
    if (!o || o.uid !== uid || !uid || typeof o.at !== 'number' || now < o.at - 5000 || now - o.at > TTL_MS) return null;
    const g = o.g as FriendGo;
    if (!g || !['join', 'watch', 'twatch', 'duel'].includes(g.act)) return null;
    if (g.act === 'duel' ? !/^[0-9a-f]{8,32}$/.test(String(g.fid)) : !/^[A-Za-z0-9_-]{3,80}$/.test(String(g.room))) return null;
    if (g.own && (typeof g.own.uid !== 'string' || typeof g.own.made !== 'number')) return null;
    if (g.due !== undefined && typeof g.due !== 'string') return null;
    return g;
  } catch { return null; }
}
/** 換頁過來後取出目的（取出就刪掉）。 */
export function takeFriendGo(uid: string): FriendGo | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return parseFriendGo(raw, uid, Date.now());
  } catch { return null; }
}

/** 這個瀏覽器能不能記住要去哪裡（無痕模式、關掉網站資料時不能）。 */
export function friendGoCanStore(): boolean {
  try { sessionStorage.setItem(KEY + '-try', '1'); sessionStorage.removeItem(KEY + '-try'); return true; } catch { return false; }
}
/** 換到能處理的那一頁（錦標賽觀戰 ⇒ 錦標賽頁；其餘 ⇒ 對戰大廳）。已經在同一個網址 ⇒ 整頁載入，舊對局的計時器才會全部停掉。 */
export function friendGoNavigate(g: FriendGo): boolean {
  const uid = auth.currentUser?.uid ?? '';
  try { sessionStorage.setItem(KEY, JSON.stringify({ g, uid, at: Date.now() })); } catch { return false; }   // 瀏覽器不給存 ⇒ 由呼叫端說明
  const url = g.act === 'twatch' ? base + '/tournament?fgo=1' : base + '/game?mode=online&fgo=1';
  const path = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  if (path === base + '/game' || path === base + '/tournament') { location.href = url; return true; }
  goto(url).catch(() => { location.href = url; });
  return true;
}

/** 配對中、剛按下開始（還沒有畫面）、已經成立正在進場 ⇒ 都算忙。全站共用這一份。 */
export function hubBusy(v: HubView): boolean { return HUB_KINDS.some((k) => { const s = v[k]?.state; return !!s && (s.busy || s.answering || s.entered || (!!s.view && s.view.state !== 'idle')); }); }

/** 現在能不能去：回空字串＝可以；否則是要顯示的原因。不會自動取消配對，也不會離開房間或比賽。 */
export function friendGoBlock(): string {
  const v = get(matchView);
  if (hubBusy(v)) return '正在配對中，請先取消配對。';
  if (get(accountPage)?.navBlocked) return '你正在房間或對戰中，請先離開。';
  const why = hostBlock?.();
  if (why) return why;
  return '';
}

/** 好友名單按下按鈕。回空字串＝已經開始處理。 */
export function friendGo(g: FriendGo): string {
  const why = friendGoBlock();
  if (why) return why;
  const at = { ...g, from: g.from ?? location.pathname + location.search };
  accountPanel.set(null);
  if (!host?.(at) && !friendGoNavigate(at)) return NO_STORE_MSG;
  return '';
}
