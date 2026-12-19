// v6.734 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.733）。
//   歷史守衛的還原鏈由新到舊：revert-v6733 先呼叫本檔，把 v6.734 的改動退回 v6.733。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6735IfPresent } from './revert-v6735-gameover.mjs';   // ⭐v6.735：還原鏈由新到舊，先退回 v6.734

export const V6734_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.734';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.734';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.733';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/account/AccountPanelHost.svelte": {
  "marker": "\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n",
  "pairs": [
   [
    "\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n",
    "\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    acctMenuAction, acctIntentAction, type AcctPanel, type AcctIntent,\n  } from './account-store';\n"
   ],
   [
    "\n    if (nav.type !== 'enter') { pending = null; accountPanel.set(null); return; }\n    if (!parseAcctIntent(location.search)) return;\n    // ⭐v6.734（sol 審查 P1）不管有沒有效都先從網址拿掉；只在自己的目的頁才收下（/tournament?acct=signout 之類一律忽略）\n    pending = acctIntentFromLocation(location.search, location.pathname, base);\n    // 先從網址拿掉（重新整理不會再觸發一次）。⚠ 用 SvelteKit 的 replaceState（直接呼叫 history.replaceState 會跟路由打架）\n",
    "\n    if (nav.type !== 'enter') { pending = null; accountPanel.set(null); return; }\n    const it = parseAcctIntent(location.search);\n    if (!it) return;\n    pending = it;\n    // 先從網址拿掉（重新整理不會再觸發一次）。⚠ 用 SvelteKit 的 replaceState（直接呼叫 history.replaceState 會跟路由打架）\n"
   ],
   [
    "\n    if (a.kind === 'panel') accountPanel.set(a.panel);\n    // 登出：只打開帳號選單，讓玩家自己按「登出」（絕不由網址直接登出）\n    else if (a.kind === 'menu') accountMenuRequest.update((n) => n + 1);\n    // 頁面的流程函式讀到的狀態不可以變成這個 effect 的依賴\n",
    "\n    if (a.kind === 'panel') accountPanel.set(a.panel);\n    // 頁面的流程函式讀到的狀態不可以變成這個 effect 的依賴\n"
   ]
  ]
 },
 "src/lib/account/SiteAccount.svelte": {
  "marker": "\n  import { onMount } from 'svelte';\n  import { afterNavigate } from '$app/navigation';\n  import {\n    accountPage, accountPanel, accountCache, accountInitial,\n    acctMenuAction, acctView, accountMenuRequest, type AcctIntent,\n  } from './account-store';\n",
  "pairs": [
   [
    "\n  import { onMount } from 'svelte';\n  import { afterNavigate } from '$app/navigation';\n  import {\n    accountPage, accountPanel, accountCache, accountInitial,\n    acctMenuAction, acctView, accountMenuRequest, type AcctIntent,\n  } from './account-store';\n",
    "\n  import { onMount } from 'svelte';\n  import {\n    accountPage, accountPanel, accountCache, accountInitial,\n    acctMenuAction, acctView, type AcctIntent,\n  } from './account-store';\n"
   ],
   [
    "\n      : syncStatus === 'error' ? '⚠️ 離線'\n      // ⭐v6.734（sol 審查 P3-3）與舊 AccountBar 相同：有同步狀態的頁面（牌組、休閒對戰）沒登入雲端時顯示「⬜ 本機」；\n      //   錦標賽與沒註冊的頁面 syncStatus 是 null ⇒ 不顯示\n      : syncStatus != null ? '⬜ 本機'\n      : ''\n",
    "\n      : syncStatus === 'error' ? '⚠️ 離線'\n      : ''\n"
   ],
   [
    "\n  let menuEl = $state<HTMLElement | null>(null);\n  /** 這一份（網頁版頂端列／手機底部選單）目前是不是看得到的那一份：斷點與 layout 的 1024px 一致 */\n  function isMyBreakpoint(): boolean {\n    try { return window.matchMedia('(min-width: 1024px)').matches === (variant === 'top'); } catch { return variant === 'top'; }\n  }\n  // ⭐v6.734 ?acct=signout：只打開選單（看得到的那一份），讓玩家自己按「登出」\n  let _menuReqSeen = -1;\n  $effect(() => {\n    const n = $accountMenuRequest;\n    if (_menuReqSeen < 0) { _menuReqSeen = n; return; }   // 掛載當下的值不算請求\n    if (n === _menuReqSeen) return;\n    _menuReqSeen = n;\n    if (isMyBreakpoint() && !document.documentElement.hasAttribute('data-battle-view')) { accountPanel.set(null); open = true; }\n  });\n  // ⭐v6.734（sol 審查 P2-1）選單的生命週期：換頁、進牌桌畫面、網頁版／手機版互換 ⇒ 一律收起\n  //   （手機選單在 body 底下且鎖背景捲動，收起＝元件卸載＝遮罩移除、捲動鎖解除）\n  afterNavigate(() => { open = false; });\n  $effect(() => {\n    if (!open) return;\n    const html = document.documentElement;\n    const check = () => { if (html.hasAttribute('data-battle-view') || !isMyBreakpoint()) open = false; };\n    check();\n    const mo = new MutationObserver(check);\n    mo.observe(html, { attributes: true, attributeFilter: ['data-battle-view'] });\n    let mq: MediaQueryList | null = null;\n    try { mq = window.matchMedia('(min-width: 1024px)'); mq.addEventListener('change', check); } catch { /* 舊瀏覽器 */ }\n    window.addEventListener('resize', check);\n    return () => { mo.disconnect(); mq?.removeEventListener('change', check); window.removeEventListener('resize', check); };\n  });\n  function toggleMenu() {\n",
    "\n  let menuEl = $state<HTMLElement | null>(null);\n  function toggleMenu() {\n"
   ],
   [
    "\n  {#if loggedIn}\n    {#if v.showProfile}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('profile')}>🪪 我的名片</button>{/if}\n    {#if v.showFriends}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('friends')}>👥 好友</button>{/if}\n    {#if v.showNotify}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('notify')}>🔔 通知設定</button>{/if}\n  {:else if v.showLogin}\n",
    "\n  {#if loggedIn}\n    <button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('profile')}>🪪 我的名片</button>\n    <button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('friends')}>👥 好友</button>\n    <button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('notify')}>🔔 通知設定</button>\n  {:else if v.showLogin}\n"
   ]
  ]
 },
 "src/lib/account/account-store.ts": {
  "marker": "\nimport { writable, get } from 'svelte/store';\n// ⚠ 用相對路徑：守衛用 esbuild 直接打包本檔，CI 全新 checkout 沒有 .svelte-kit ⇒ $lib 別名解析不到（v6.734 複審 P1）\nimport { authUiState } from '../auth/google-flow';   // 信箱／密碼判準與對戰頁、牌組頁同一份（本身不 import 任何東西）\nimport type { Snippet } from 'svelte';\n",
  "pairs": [
   [
    "\nimport { writable, get } from 'svelte/store';\n// ⚠ 用相對路徑：守衛用 esbuild 直接打包本檔，CI 全新 checkout 沒有 .svelte-kit ⇒ $lib 別名解析不到（v6.734 複審 P1）\nimport { authUiState } from '../auth/google-flow';   // 信箱／密碼判準與對戰頁、牌組頁同一份（本身不 import 任何東西）\nimport type { Snippet } from 'svelte';\n",
    "\nimport { writable, get } from 'svelte/store';\nimport type { Snippet } from 'svelte';\n"
   ],
   [
    "\nexport const accountPanel = writable<AcctPanel | null>(null);\n/**\n * ⭐v6.734 要求「打開帳號選單」（只遞增）。目前用在 ?acct=signout：不直接登出，只把選單打開讓玩家自己按「登出」\n *   （sol 審查 P1：外部分享連結不可以替玩家登出）。SiteAccount 只讓目前看得到的那一份（網頁版／手機）打開。\n */\nexport const accountMenuRequest = writable(0);\n\n",
    "\nexport const accountPanel = writable<AcctPanel | null>(null);\n\n"
   ],
   [
    "\n */\nexport function writeAccountCache(patch: Omit<Partial<AccountCache>, 'uid'> & { uid: string | null | undefined }): void {\n  const uid = patch.uid ? String(patch.uid) : '';\n",
    "\n */\nexport function writeAccountCache(patch: Partial<AccountCache> & { uid: string | null | undefined }): void {\n  const uid = patch.uid ? String(patch.uid) : '';\n"
   ],
   [
    "\n\n/**\n * ⭐v6.734（sol 審查 P1）每一種 ?acct= 只在它自己的目的頁有效（就是 ACCT_FALLBACK 導過去的那一頁）；\n *   其他頁（例：/tournament?acct=signout）一律忽略。好友沒有 URL 參數（目的頁 /friends 本身就是好友頁）。\n */\nexport const ACCT_INTENT_PAGE: Readonly<Record<AcctIntent, string | null>> = {\n  profile: '/game',\n  friends: null,\n  notify: '/tournament',\n  login: '/decks',\n  password: '/decks',\n  signout: '/decks',\n};\n/** path：已去掉 base 的路徑（例：'/decks'、'/decks/'） */\nexport function acctIntentAllowedOn(intent: AcctIntent, path: string): boolean {\n  const want = ACCT_INTENT_PAGE[intent];\n  const norm = (x: string) => (x.replace(/\\/+$/, '') || '/');\n  return !!want && norm(String(path ?? '')) === want;\n}\n\n/**\n * ⭐（v6.734 複審）進頁時的 ?acct= 判讀，唯一一份（AccountPanelHost 只呼叫這支）：\n *   去掉 base 後的路徑必須是這個參數的目的頁才收下，否則 null。參數不論收不收都由呼叫端從網址拿掉。\n */\nexport function acctIntentFromLocation(search: string, pathname: string, base: string): AcctIntent | null {\n  const it = parseAcctIntent(search);\n  if (!it) return null;\n  const path = base && pathname.startsWith(base) ? pathname.slice(base.length) : pathname;\n  return acctIntentAllowedOn(it, path) ? it : null;\n}\n\nexport type AcctAction =\n  | { kind: 'panel'; panel: AcctPanel }\n  | { kind: 'menu' }\n  | { kind: 'call'; fn: () => void }\n",
    "\n\nexport type AcctAction =\n  | { kind: 'panel'; panel: AcctPanel }\n  | { kind: 'call'; fn: () => void }\n"
   ],
   [
    "\n  if (!reg || !reg.ready || reg.busy) return { kind: 'wait' };\n  // 牌桌、房間等待室、錦標賽等待進場：網址參數一律不動作（不可以影響對戰與等待進場）\n  if (reg.navBlocked) return { kind: 'none' };\n  const anon = reg.anonymous || !reg.uid;\n",
    "\n  if (!reg || !reg.ready || reg.busy) return { kind: 'wait' };\n  const anon = reg.anonymous || !reg.uid;\n"
   ],
   [
    "\n  if (anon) return { kind: 'none' };\n  // ⭐v6.734（sol 審查 P1）登出絕不由網址直接執行：只打開帳號選單，讓玩家自己按「登出」（各頁的登出流程照舊）\n  if (intent === 'signout') return reg.onSignOut ? { kind: 'menu' } : { kind: 'none' };\n  const fn = regFn(reg, intent);\n",
    "\n  if (anon) return { kind: 'none' };\n  const fn = regFn(reg, intent);\n"
   ],
   [
    "\n  showLogin: boolean;\n  /** ⭐v6.734（sol 審查 P3-1）按了會有作用才顯示（例：好友功能不可用且這頁不准導頁 ⇒ 不顯示好友） */\n  showProfile: boolean;\n  showFriends: boolean;\n  showNotify: boolean;\n}\n",
    "\n  showLogin: boolean;\n}\n"
   ],
   [
    "\n    showLogin: !loggedIn && acctMenuAction(reg, 'login').kind !== 'none',\n    showProfile: loggedIn && (live ? acctMenuAction(live, 'profile').kind !== 'none' : true),\n    showFriends: loggedIn && (live ? acctMenuAction(live, 'friends').kind !== 'none' : true),\n    showNotify: loggedIn && (live ? acctMenuAction(live, 'notify').kind !== 'none' : true),\n  };\n",
    "\n    showLogin: !loggedIn && acctMenuAction(reg, 'login').kind !== 'none',\n  };\n"
   ],
   [
    "\n\n/**\n * ⭐v6.734（sol 審查 P2-2）全站共用的 Firebase 登入回呼 → 本機存檔（唯一入口）。\n *   由 tracking.ts 既有的 onAuthStateChanged 呼叫（每一頁都已經在跑、不新增任何查詢或請求）：\n *   老會員第一次進新版就算沒逛過對戰頁，首頁、卡牌、好友頁也認得出已登入。\n *   ・user 為 null ＝ 沒有任何帳號（已登出）⇒ 清掉存檔\n *   ・換帳號（uid 不同）⇒ writeAccountCache 會丟掉上一個帳號的暱稱與頭像\n *   ・暱稱與頭像只由對戰頁讀名片時寫入（這裡不碰）\n */\nexport interface AuthUserLike {\n  uid: string;\n  isAnonymous: boolean;\n  email?: string | null;\n  providerData?: ReadonlyArray<{ providerId: string; uid?: string; email?: string | null }> | null;\n}\nexport function accountCacheFromAuth(user: AuthUserLike | null | undefined): void {\n  if (!user || !user.uid) { writeAccountCache({ uid: null }); return; }\n  const anon = !!user.isAnonymous;\n  // ⭐（v6.734 複審 P3）信箱與「有沒有密碼」一律走 authUiState（密碼信箱優先），與對戰頁、牌組頁註冊寫進來的完全一致，\n  //   否則密碼信箱與 Google 信箱不同的帳號，存檔會隨哪一支回呼最後寫而來回變\n  const ui = authUiState({ uid: user.uid, isAnonymous: anon, email: user.email ?? null, providerData: user.providerData ?? [] });\n  writeAccountCache({\n    uid: user.uid,\n    anon,\n    email: anon ? '' : maskEmail(ui.email ?? ''),\n    pw: !anon && ui.password,\n  });\n}\n",
    "\n"
   ]
  ]
 },
 "src/lib/tracking.ts": {
  "marker": "\n//   讓 firebase chunk 離開 layout(全站每頁)的靜態模組圖 → 不再阻擋 hydrate,改 mount 後才載。\n\nimport { accountCacheFromAuth } from './account/account-store';\n\n",
  "pairs": [
   [
    "\n//   讓 firebase chunk 離開 layout(全站每頁)的靜態模組圖 → 不再阻擋 hydrate,改 mount 後才載。\n\nimport { accountCacheFromAuth } from './account/account-store';\n\n",
    "\n//   讓 firebase chunk 離開 layout(全站每頁)的靜態模組圖 → 不再阻擋 hydrate,改 mount 後才載。\n\n"
   ],
   [
    "\n    onAuthStateChanged(auth, async (user) => {\n    // ⭐v6.734 全站帳號區塊的本機存檔：借這個每一頁都已經在跑的登入回呼同步（零新增請求；sol 審查 P2-2）\n    try { accountCacheFromAuth(user); } catch { /* 存檔失敗不影響追蹤 */ }\n    if (user) {\n",
    "\n    onAuthStateChanged(auth, async (user) => {\n    if (user) {\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.734';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.734';\n",
    "\n */\nexport const VERSION = '6.733';\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache } from '$lib/account/account-store';\n  import { createDmOpener } from '$lib/friends/dm-opener';   // ⭐v6.734 私聊動態載入競態   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
  "pairs": [
   [
    "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache } from '$lib/account/account-store';\n  import { createDmOpener } from '$lib/friends/dm-opener';   // ⭐v6.734 私聊動態載入競態   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
    "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache } from '$lib/account/account-store';   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n"
   ],
   [
    "\n      navBlocked: acctInBattle || tWaiting || (!isTournament && mode === 'online' && onlineStep === 'room'),\n      // ⭐v6.734（sol 審查 P3-2）錦標賽等待進場時與登出、改密碼一樣，不提供 Google 綁定／解除綁定\n      googleUser: tWaiting ? undefined : firebaseUser,\n      onGoogleComplete: tWaiting ? undefined : (user: User) => { firebaseUser = user; },\n      onCreateAccount: !anon ? undefined : (isTournament ? focusTournLogin : openAuthModal),\n",
    "\n      navBlocked: acctInBattle || tWaiting || (!isTournament && mode === 'online' && onlineStep === 'room'),\n      googleUser: firebaseUser,\n      onGoogleComplete: (user: User) => { firebaseUser = user; },\n      onCreateAccount: !anon ? undefined : (isTournament ? focusTournLogin : openAuthModal),\n"
   ],
   [
    "\n  let DmPanelComp = $state<any>(null);\n  // ⭐v6.734（sol 審查 P2-3）第一次打開要動態載入：載入期間關面板／離頁／進牌桌／換帳號 ⇒ 不可以在背景開始輪詢。\n  //   競態判準收斂到 $lib/friends/dm-opener.ts（代次＋面板仍開著＋uid 未變，await 回來後重驗）。\n  const _dmOpener = createDmOpener<DmSession>({\n    load: async () => {\n      const [sess, poll, panel] = await Promise.all([\n",
    "\n  let DmPanelComp = $state<any>(null);\n  let _dm: DmSession | null = null;\n  let _dmLoading = false;\n\n  /** 開私聊：第一次才動態載入模組；之後只是換一個 fid（dm-session 內部會 close 再 open）。 */\n  async function openDm(r: FriendRow): Promise<void> {\n    const nick = r.alias || r.nick;\n    if (_dm) { _dm.open(r.fid, nick); return; }\n    if (_dmLoading) return;\n    _dmLoading = true;\n    try {\n      const [sess, poll, panel] = await Promise.all([\n"
   ],
   [
    "\n      DmPanelComp = panel.default;\n      return sess.createDmSession({\n        getCtx: friendsCtxFromAuth,\n",
    "\n      DmPanelComp = panel.default;\n      _dm = sess.createDmSession({\n        getCtx: friendsCtxFromAuth,\n"
   ],
   [
    "\n      });\n    },\n    gate: () => ({ open: friendsPaneOpen && !_dmDestroyed, uid: firebaseUser && !firebaseUser.isAnonymous ? firebaseUser.uid : null }),\n  });\n  let _dmDestroyed = false;\n  const _dmSess = () => _dmOpener.session;\n\n  /** 開私聊：第一次才動態載入模組；之後只是換一個 fid（dm-session 內部會 close 再 open）。 */\n  async function openDm(r: FriendRow): Promise<void> {\n    await _dmOpener.open(r.fid, r.alias || r.nick);\n  }\n  /** 關私聊：poller.stop() ⇒ 之後零請求（面板也跟著不渲染，因為 dmState 會被清成 null）；也讓載入中的那一次作廢。 */\n  function closeDm(): void { _dmOpener.close(); }\n  /** 面板正開著這一位時，對方被解除／封鎖／拒絕 ⇒ 關掉（對話已刪或已無權讀）。 */\n",
    "\n      });\n      _dm.open(r.fid, nick);\n    } finally { _dmLoading = false; }\n  }\n  /** 關私聊：poller.stop() ⇒ 之後零請求（面板也跟著不渲染，因為 dmState 會被清成 null）。 */\n  function closeDm(): void { _dm?.close(); }\n  /** 面板正開著這一位時，對方被解除／封鎖／拒絕 ⇒ 關掉（對話已刪或已無權讀）。 */\n"
   ],
   [
    "\n  // ⚠⚠ 離開整個頁面（導到別頁／關分頁）⇒ 輪詢也必須停。\n  onDestroy(() => { _dmDestroyed = true; closeDm(); });\n  // ── v6.284 賽後「將對手加為好友」（賽後結算 modal）；v6.285 設定 modal 尾端的「👥 好友」section 接同一組狀態 ──────\n",
    "\n  // ⚠⚠ 離開整個頁面（導到別頁／關分頁）⇒ 輪詢也必須停。\n  onDestroy(() => { closeDm(); });\n  // ── v6.284 賽後「將對手加為好友」（賽後結算 modal）；v6.285 設定 modal 尾端的「👥 好友」section 接同一組狀態 ──────\n"
   ],
   [
    "\n      if (document.visibilityState !== 'visible') return;\n      _dmSess()?.poke();   // ⭐ v6.297 回前景 ⇒ 私聊立刻補一發（背景時排程是 15 秒，不補會等很久）。沒開面板時是 no-op。\n      // ⭐⭐⭐v6.161 回前景 ⇒ 大廳輪詢**立刻**恢復正常頻率並馬上再抓一次。\n",
    "\n      if (document.visibilityState !== 'visible') return;\n      _dm?.poke();   // ⭐ v6.297 回前景 ⇒ 私聊立刻補一發（背景時排程是 15 秒，不補會等很久）。沒開面板時是 no-op。\n      // ⭐⭐⭐v6.161 回前景 ⇒ 大廳輪詢**立刻**恢復正常頻率並馬上再抓一次。\n"
   ],
   [
    "\n  {#if dmState && DmPanelComp}\n    <DmPanelComp sess={dmState} mobile={isPortraitMobile} onclose={closeDm} onsend={(t: string) => { void _dmSess()?.send(t); }} onmore={() => { void _dmSess()?.loadMore(); }} onretry={() => _dmSess()?.retry()} />\n  {/if}\n",
    "\n  {#if dmState && DmPanelComp}\n    <DmPanelComp sess={dmState} mobile={isPortraitMobile} onclose={closeDm} onsend={(t: string) => { void _dm?.send(t); }} onmore={() => { void _dm?.loadMore(); }} onretry={() => _dm?.retry()} />\n  {/if}\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n        <div class=\"log-body\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n        <div class=\"log-body\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.717\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.681\">・網路不穩時，瀏覽器可能先拿舊的卡片資料頂著；舊資料裡沒有對手的新卡時，現在會等一下自動重抓，不再白白多下載其他卡包。<br>・線上對戰結束時，復盤要真的存進這台裝置才會顯示「已自動存」；沒存成（例如瀏覽器儲存空間不足）會照實提示，請按「下載復盤檔」留存。<br>・匯入復盤檔加上大小上限，太大的檔案會直接擋下，不會讓畫面卡住。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.681\">・網路不穩時，瀏覽器可能先拿舊的卡片資料頂著；舊資料裡沒有對手的新卡時，現在會等一下自動重抓，不再白白多下載其他卡包。<br>・線上對戰結束時，復盤要真的存進這台裝置才會顯示「已自動存」；沒存成（例如瀏覽器儲存空間不足）會照實提示，請按「下載復盤檔」留存。<br>・匯入復盤檔加上大小上限，太大的檔案會直接擋下，不會讓畫面卡住。</div>\n<div class=\"log-body\" data-ver=\"v6.680\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n        <div class=\"log-body\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.734</span> <b>帳號選單修正：手機選單會自動收起、老會員正確顯示登入狀態</b><br>修正上一版帳號選單的幾個問題。</summary>\n        <div class=\"log-body\"><ul><li>📱 手機的帳號選單開著時，進入對戰畫面或切換成電腦版畫面會自動收起，不再殘留遮罩、畫面也能正常捲動。</li><li>👤 還沒進過對戰頁的會員，在首頁、卡牌等頁面也會正確顯示已登入，不再出現「登入／建立帳號」。</li><li>💬 私訊在載入途中關掉好友面板，不會再在背景繼續讀取。</li><li>☁️ 牌組編輯器與對戰頁的帳號區塊恢復顯示「⬜ 本機」同步狀態；用不到的選單項目不再顯示。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.717\">\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.717</span> <b>牌組頁的提示與確認也改用網站自己的視窗</b><br>牌組構築、牌組公布欄與首頁「強制更新」的瀏覽器灰色小框（刪除牌組、匯入錯誤、貼官網代碼等），換成跟網站主題同色的視窗。</summary>\n        <div class=\"log-body\"><ul><li>匯入牌組時找不到的卡、格式錯誤，會清楚列在視窗裡。</li><li>按下確定時若牌組已經換了或已登出，不會動到別副牌組。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.680\">\n        <summary><span class=\"ver-badge\">v6.680</span> <b>對戰動作出錯時顯示診斷碼</b><br>對戰中出現「這個動作發生錯誤」時，訊息下方會多一行診斷碼，截圖回報就能看出原因。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.734\n",
  "pairs": [
   [
    "6.734\n",
    "6.733\n"
   ]
  ]
 }
};

export function revertV6734IfPresent(path, source) {
  const edit = V6734_EDITS[path];
  let text = revertV6735IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6734 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
