/**
 * ⭐v6.733 全站帳號區塊（網頁版頂端列最右邊／手機底部選單最右邊）的共用狀態。
 *
 * 設計重點（站長 2026-12-18 定案）：
 *   ・登入、登出、建立帳號、更改密碼的「真正流程」仍由各頁自己處理（牌組頁登出前要隔離本機快取、
 *     錦標賽登出要清賽事狀態……各頁原本就不一樣）⇒ 頁面把原本傳給 AccountBar 的那組資料與按鈕
 *     **原封不動**註冊到 accountPage，全站帳號區塊只是換個地方顯示、按下去呼叫同一支函式。
 *   ・名片、好友、通知三個面板也由頁面以 snippet 註冊（狀態與請求都留在頁面裡，跟原本分頁一樣）；
 *     頁面沒有註冊的面板 ⇒ 帳號區塊改成導到有那個功能的頁面（見 SiteAccount 的 ACCT_FALLBACK）。
 *   ⚠ 這個模組會被 layout 靜態載入（每一頁都會先載）⇒ 只能放輕量的東西：不可 import firebase、profile-api。
 *   ⚠ 不新增任何伺服器請求：頭像與暱稱只讀本機存檔（ACCT_CACHE_KEY），由對戰頁原本就會發的
 *     「讀自己的名片」與名片存檔後的回呼寫入。
 */
import { writable, get } from 'svelte/store';
import type { Snippet } from 'svelte';

/** 帳號面板裡的三個分頁 */
export type AcctPanel = 'profile' | 'friends' | 'notify';
export const ACCT_PANELS: readonly AcctPanel[] = ['profile', 'friends', 'notify'];

/** 頁面註冊給全站帳號區塊的資料（欄位與舊 AccountBar 的 props 一一對應） */
export interface AccountPageReg {
  /** 目前登入的 uid（沒有任何帳號＝null）；ready 為 true 時才會寫進本機存檔 */
  uid: string | null;
  /** 登入狀態已還原完成（還在初始化時不寫存檔，避免頭像閃掉） */
  ready: boolean;
  email: string | null;
  anonymous: boolean;
  /** 'idle' | 'syncing' | 'synced' | 'error'；null ＝ 這頁不顯示同步狀態 */
  syncStatus: string | null;
  syncError?: string | null;
  /** 牌組編輯器：未存檔的牌組數 */
  unsaved?: number;
  busy?: boolean;
  /** 這個帳號有密碼登入方式（沒有就不給「更改密碼」）；寫進本機存檔給沒註冊的頁面用 */
  hasPassword?: boolean;
  /** 現在不可以把玩家導到別頁（牌桌畫面、房間等待室、錦標賽等待進場）：頁面沒有的面板就什麼都不做 */
  navBlocked?: boolean;
  onCreateAccount?: () => void;
  onChangePassword?: () => void;
  onSignOut?: () => void;
  /** Google 連結按鈕用（與舊 AccountBar 相同）；型別寫 unknown 以免本模組 import firebase */
  googleUser?: unknown;
  onGoogleComplete?: (user: any) => void;
  /** 這一頁提供的面板內容（沒提供的面板會導到別頁） */
  panels?: Partial<Record<AcctPanel, Snippet>>;
}

export const accountPage = writable<AccountPageReg | null>(null);
/** 目前打開的帳號面板（null ＝ 沒開）。頁面用它判斷「好友面板是不是真的在畫面上」（私訊輪詢的唯一判準）。 */
export const accountPanel = writable<AcctPanel | null>(null);

/** 頁面註冊（放在 $effect 裡，回傳值就是 cleanup）。只清掉「自己註冊的那一份」，不會誤清下一頁的。 */
export function registerAccountPage(reg: AccountPageReg): () => void {
  accountPage.set(reg);
  return () => {
    // ⚠（審查 P2-2）只清註冊、不清面板：頁面的 $effect 每次依賴一變都會先 cleanup 再重新註冊，
    //   在這裡關面板 ⇒ 錦標賽 tBusy 一動、Google 連結完成，打開的面板（連同私訊）就會被關掉。
    //   真的換頁或面板不再提供時，由 AccountPanelHost 的「面板內容不在就收起」與換頁時收起處理。
    if (get(accountPage) === reg) accountPage.set(null);
  };
}

// ══ 本機存檔：帳號圖示要用的名片頭像、暱稱（零伺服器請求）══════════════════
export const ACCT_CACHE_KEY = 'ptcg_acct_v1';

export interface AccountCache {
  uid: string;
  anon: boolean;
  /** 只存遮罩後的信箱（例：wil…@gmail.com），不存完整信箱 */
  email: string;
  nick: string;
  /** 名片頭像（AvatarCrop：cardId／x／y／zoom），未設定為 null */
  avatar: { cardId: string; x: number; y: number; zoom: number } | null;
  frame: string | null;
  /** 有密碼登入方式（沒註冊的頁面靠它決定要不要顯示「更改密碼」） */
  pw: boolean;
}

/** 信箱遮罩：wilson@gmail.com → wil…@gmail.com（@ 前 3 個字以內原樣） */
export function maskEmail(email: string | null | undefined): string {
  const s = String(email ?? '').trim();
  const at = s.indexOf('@');
  if (at <= 0) return '';
  const name = s.slice(0, at);
  return (name.length <= 3 ? name : name.slice(0, 3) + '…') + s.slice(at);
}

function isAvatar(v: unknown): v is AccountCache['avatar'] {
  const a = v as Record<string, unknown> | null;
  return !!a && typeof a === 'object' && typeof a.cardId === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(a.cardId)
    && [a.x, a.y, a.zoom].every((n) => typeof n === 'number' && Number.isFinite(n));
}

/** 讀存檔；格式不對一律當沒有（不信任 localStorage 的內容） */
export function readAccountCache(): AccountCache | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ACCT_CACHE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (!o || typeof o.uid !== 'string' || !o.uid) return null;
    return {
      uid: o.uid,
      anon: o.anon === true,
      email: typeof o.email === 'string' ? o.email.slice(0, 80) : '',
      nick: typeof o.nick === 'string' ? o.nick.slice(0, 40) : '',
      avatar: isAvatar(o.avatar) ? o.avatar : null,
      frame: typeof o.frame === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(o.frame) ? o.frame : null,
      pw: o.pw === true,
    };
  } catch { return null; }
}

export const accountCache = writable<AccountCache | null>(readAccountCache());

/**
 * 寫存檔。換了帳號（uid 不同）⇒ 先丟掉上一個帳號的暱稱與頭像，不會把別人的頭像掛在新帳號上。
 * uid 為空 ＝ 已登出、沒有任何帳號 ⇒ 清掉。
 */
export function writeAccountCache(patch: Partial<AccountCache> & { uid: string | null | undefined }): void {
  const uid = patch.uid ? String(patch.uid) : '';
  let next: AccountCache | null = null;
  if (uid) {
    const prev = get(accountCache);
    const base: AccountCache = prev && prev.uid === uid ? prev : { uid, anon: false, email: '', nick: '', avatar: null, frame: null, pw: false };
    next = {
      uid,
      anon: patch.anon ?? base.anon,
      email: patch.email !== undefined ? patch.email : base.email,
      nick: patch.nick !== undefined ? String(patch.nick ?? '').slice(0, 40) : base.nick,
      avatar: patch.avatar !== undefined ? (isAvatar(patch.avatar) ? patch.avatar : null) : base.avatar,
      frame: patch.frame !== undefined ? (patch.frame ?? null) : base.frame,
      pw: patch.pw !== undefined ? patch.pw === true : base.pw,
    };
    // 匿名帳號沒有名片
    if (next.anon) { next.nick = ''; next.avatar = null; next.frame = null; next.email = ''; next.pw = false; }
    const prevNow = get(accountCache);
    if (prevNow && JSON.stringify(prevNow) === JSON.stringify(next)) return;
  }
  accountCache.set(next);
  try {
    if (typeof localStorage === 'undefined') return;
    if (next) localStorage.setItem(ACCT_CACHE_KEY, JSON.stringify(next));
    else localStorage.removeItem(ACCT_CACHE_KEY);
  } catch { /* 存不進去就只留在記憶體 */ }
}

// ⭐（審查 P3-6）別的分頁登入／登出／換帳號 ⇒ 這個分頁的帳號圖示跟著更新（只讀本機，不發請求）
if (typeof window !== 'undefined') {
  try {
    window.addEventListener('storage', (e) => { if (e.key === ACCT_CACHE_KEY || e.key === null) accountCache.set(readAccountCache()); });
  } catch { /* ignore */ }
}

/** 名稱首字（頭像還沒設定或圖片載入前顯示） */
export function accountInitial(nick: string, email: string): string {
  const s = (nick || email || '').trim();
  return s ? Array.from(s)[0].toUpperCase() : '👤';
}

/** 帳號區塊要顯示的名字：暱稱 → 信箱 @ 前面 → 「玩家」 */
export function accountDisplayName(c: Pick<AccountCache, 'nick' | 'email'> | null): string {
  if (!c) return '';
  if (c.nick) return c.nick;
  const at = c.email.indexOf('@');
  return at > 0 ? c.email.slice(0, at).replace(/…$/, '') : '玩家';
}

/** 頁面 query 參數 acct=…（從沒有該功能的頁面導過來時，打開對應的面板或流程）。白名單外一律忽略。 */
export type AcctIntent = AcctPanel | 'login' | 'password' | 'signout';
export function parseAcctIntent(search: string): AcctIntent | null {
  try {
    const v = new URLSearchParams(search).get('acct');
    return v === 'profile' || v === 'friends' || v === 'notify' || v === 'login' || v === 'password' || v === 'signout' ? v : null;
  } catch { return null; }
}

// ══ 選單動作與 ?acct= 的唯一判準（SiteAccount／AccountPanelHost 都只呼叫這兩支，不各寫一份）══
/** 頁面沒有提供該功能時要導去的頁面（目的地再用 ?acct= 打開對應的面板或流程） */
export const ACCT_FALLBACK: Readonly<Record<AcctIntent, string>> = {
  profile: '/game?acct=profile',
  friends: '/friends',
  notify: '/tournament?acct=notify',
  login: '/decks?acct=login',
  password: '/decks?acct=password',
  signout: '/decks?acct=signout',
};

export type AcctAction =
  | { kind: 'panel'; panel: AcctPanel }
  | { kind: 'call'; fn: () => void }
  | { kind: 'nav'; href: string }
  | { kind: 'none' }
  | { kind: 'wait' };

function isPanel(i: AcctIntent): i is AcctPanel { return i === 'profile' || i === 'friends' || i === 'notify'; }
function regFn(reg: AccountPageReg, i: AcctIntent): (() => void) | undefined {
  return i === 'login' ? reg.onCreateAccount : i === 'password' ? reg.onChangePassword : i === 'signout' ? reg.onSignOut : undefined;
}

/**
 * 玩家在帳號選單按了某一項。
 *   ・這頁有那個面板 ⇒ 就地打開；有那支流程 ⇒ 直接呼叫（與舊 AccountBar 按鈕同一支函式）
 *   ・這頁根本沒有註冊（首頁、卡牌…）⇒ 導到有那個功能的頁面
 *   ・這頁有註冊、但刻意不提供（例：錦標賽等待進場時不給登出）⇒ 什麼都不做（選單上本來也不會出現）
 *   ・面板一律可以導過去（例：牌組頁沒有好友面板 ⇒ 開 /friends）；但頁面宣告 navBlocked（牌桌、房間等待室、
 *     錦標賽等待進場）時不導頁（不可以把人從對戰或房間裡帶走，離開房間要走頁面自己的離開流程）
 */
export function acctMenuAction(reg: AccountPageReg | null, intent: AcctIntent): AcctAction {
  // ⭐（複審 P3-A）頁面有註冊、但登入狀態還沒還原：面板與 navBlocked 都還沒算出來 ⇒ 先什麼都不做（不可以導頁把人帶走）
  if (reg && !reg.ready) return { kind: 'none' };
  if (isPanel(intent)) {
    if (reg?.panels?.[intent]) return { kind: 'panel', panel: intent };
    return reg?.navBlocked ? { kind: 'none' } : { kind: 'nav', href: ACCT_FALLBACK[intent] };
  }
  if (!reg) return { kind: 'nav', href: ACCT_FALLBACK[intent] };
  const fn = regFn(reg, intent);
  return fn ? { kind: 'call', fn } : { kind: 'none' };
}

/**
 * 從別頁導過來的 ?acct=…（只執行一次）：
 *   ・頁面還沒註冊／登入狀態還沒還原／忙碌中 ⇒ 'wait'
 *   ・面板：需已登入；面板還沒註冊（例：名片入口要等伺服器回應）⇒ 'wait'（呼叫端有 20 秒上限）
 *   ・登入只給匿名／未登入；更改密碼、登出只給已登入 ⇒ 不符合就 'none'（不做任何事）
 */
export function acctIntentAction(reg: AccountPageReg | null, intent: AcctIntent): AcctAction {
  if (!reg || !reg.ready || reg.busy) return { kind: 'wait' };
  const anon = reg.anonymous || !reg.uid;
  if (isPanel(intent)) {
    if (anon) return { kind: 'none' };
    return reg.panels?.[intent] ? { kind: 'panel', panel: intent } : { kind: 'wait' };
  }
  if (intent === 'login') return anon && reg.onCreateAccount ? { kind: 'call', fn: reg.onCreateAccount } : { kind: 'none' };
  if (anon) return { kind: 'none' };
  const fn = regFn(reg, intent);
  return fn ? { kind: 'call', fn } : { kind: 'none' };
}

/**
 * ⭐（審查 P2-1）帳號區塊要顯示什麼：唯一一份判準（SiteAccount 只呼叫這支）。
 *   ・頁面有註冊、而且登入狀態已還原（ready）⇒ 以頁面為準
 *   ・沒註冊的頁面，或頁面還在還原登入狀態 ⇒ 用本機存檔（不會一進頁面就閃成「登入」）
 *   ・存檔是別的帳號（uid 不同）⇒ 不拿它的暱稱、頭像、信箱
 */
export interface AcctView {
  loggedIn: boolean;
  /** 頁面確定是匿名帳號（有 uid）；false 且沒登入 ＝ 完全沒有帳號 */
  anonAccount: boolean;
  name: string;
  email: string;
  avatar: AccountCache['avatar'];
  frame: string | null;
  showPassword: boolean;
  showSignOut: boolean;
  showLogin: boolean;
}
export function acctView(reg: AccountPageReg | null, cache: AccountCache | null): AcctView {
  const live = reg && reg.ready ? reg : null;
  const loggedIn = live ? !live.anonymous && !!live.uid : !!cache && !cache.anon;
  const own = cache && (!live || cache.uid === live.uid) ? cache : null;
  const name = !loggedIn ? '' : (accountDisplayName(own) || accountDisplayName({ nick: '', email: maskEmail(live?.email) }) || '玩家');
  return {
    loggedIn,
    anonAccount: live ? (!!live.uid && live.anonymous) : !!cache && cache.anon,
    name,
    email: loggedIn ? (own?.email || (live ? maskEmail(live.email) : '')) : '',
    avatar: loggedIn ? own?.avatar ?? null : null,
    frame: loggedIn ? own?.frame ?? null : null,
    // 有註冊的頁面：按鈕要不要出現完全照頁面給的（與舊 AccountBar 一樣）；沒註冊：照存檔（沒有密碼的帳號不給改密碼）
    showPassword: loggedIn && (live ? acctMenuAction(live, 'password').kind === 'call' : !!own?.pw),
    showSignOut: loggedIn && (live ? acctMenuAction(live, 'signout').kind === 'call' : true),
    showLogin: !loggedIn && acctMenuAction(reg, 'login').kind !== 'none',
  };
}
