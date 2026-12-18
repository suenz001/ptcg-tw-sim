// v6.733 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.732）。
//   歷史守衛的還原鏈由新到舊：revert-v6732 先呼叫本檔，把 v6.733 的改動退回 v6.732。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6734IfPresent } from './revert-v6734-site-account.mjs';   // ⭐v6.734：還原鏈由新到舊，先退回 v6.733

export const V6733_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.733';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.733';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.732';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/LobbyUnify.svelte": {
  "marker": "\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .online-form.lobby-unified .open-room-list) { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; max-height: none; overflow: visible; }\n  /* 等待室：兩個座位左右並排 */\n",
  "pairs": [
   [
    "\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .online-form.lobby-unified .open-room-list) { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; max-height: none; overflow: visible; }\n  /* 等待室：兩個座位左右並排 */\n",
    "\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby .online-form.lobby-unified .open-room-list) { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 8px; max-height: none; overflow: visible; }\n  :global(html:not([data-battle-view])[data-ui-wide] body .lobby :is(.lobby-tabs, .lobby-tab-panel)) { max-width: none; }\n  /* 等待室：兩個座位左右並排 */\n"
   ]
  ]
 },
 "src/lib/SiteBottomNav.svelte": {
  "marker": "\n  import { activeNavHref, stripBase, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 最右邊改成帳號分頁（深色開關收進帳號面板）\n\n",
  "pairs": [
   [
    "\n  import { activeNavHref, stripBase, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 最右邊改成帳號分頁（深色開關收進帳號面板）\n\n",
    "\n  import { activeNavHref, stripBase, type UiTheme } from '$lib/site-theme';\n\n"
   ],
   [
    "\n  <a class=\"sbn-link\" class:active={active === '/tournament'} href=\"{base}/tournament\" aria-current={active === '/tournament' ? 'page' : undefined}><span class=\"sbn-ico\" aria-hidden=\"true\">🏆</span><span class=\"sbn-lb\">錦標賽</span></a>\n  <SiteAccount variant=\"bottom\" {base} {theme} {ontoggle} />\n</nav>\n",
    "\n  <a class=\"sbn-link\" class:active={active === '/tournament'} href=\"{base}/tournament\" aria-current={active === '/tournament' ? 'page' : undefined}><span class=\"sbn-ico\" aria-hidden=\"true\">🏆</span><span class=\"sbn-lb\">錦標賽</span></a>\n  <button class=\"sbn-link sbn-theme\" type=\"button\" onclick={ontoggle}\n    aria-label={theme === 'dark' ? '切換成淺色主題' : '切換成深色主題'}><span class=\"sbn-ico\" aria-hidden=\"true\">{theme === 'dark' ? '☀️' : '🌙'}</span><span class=\"sbn-lb\">{theme === 'dark' ? '淺色' : '深色'}</span></button>\n</nav>\n"
   ],
   [
    "\n    :global(html[data-theme='dark']) .sbn .sbn-link.active { color: #7ee2a8; }\n  }\n",
    "\n    :global(html[data-theme='dark']) .sbn .sbn-link.active { color: #7ee2a8; }\n    .sbn-theme { background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer; }\n    .sbn-link.sbn-theme { flex: 0.8 1 0; }\n  }\n"
   ]
  ]
 },
 "src/lib/SiteTopBar.svelte": {
  "marker": "\n  import { activeNavHref, focusMainContent, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 全站帳號區塊（最右邊）\n\n",
  "pairs": [
   [
    "\n  import { activeNavHref, focusMainContent, type UiTheme } from '$lib/site-theme';\n  import SiteAccount from '$lib/account/SiteAccount.svelte';   // ⭐v6.733 全站帳號區塊（最右邊）\n\n",
    "\n  import { activeNavHref, focusMainContent, type UiTheme } from '$lib/site-theme';\n\n"
   ],
   [
    "\n        title={theme === 'dark' ? '切換成淺色主題' : '切換成深色主題'}>{theme === 'dark' ? '☀️' : '🌙'}</button>\n      <SiteAccount variant=\"top\" {base} />\n    </div>\n",
    "\n        title={theme === 'dark' ? '切換成淺色主題' : '切換成深色主題'}>{theme === 'dark' ? '☀️' : '🌙'}</button>\n    </div>\n"
   ]
  ]
 },
 "src/lib/friends/FriendsPanel.svelte": {
  "marker": "\n    <p class=\"notice\">\n      好友功能需要以 <b>email 帳號</b>登入才能使用。請先從帳號選單（網頁版右上角、手機版底部選單最右邊）建立帳號或登入，再回到這裡。\n    </p>\n",
  "pairs": [
   [
    "\n    <p class=\"notice\">\n      好友功能需要以 <b>email 帳號</b>登入才能使用。請先從帳號選單（網頁版右上角、手機版底部選單最右邊）建立帳號或登入，再回到這裡。\n    </p>\n",
    "\n    <p class=\"notice\">\n      好友功能需要以 <b>email 帳號</b>登入才能使用。請先到線上對戰大廳右上角建立帳號或登入，再回到這裡。\n    </p>\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.733';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.733';\n",
    "\n */\nexport const VERSION = '6.732';\n"
   ]
  ]
 },
 "src/routes/+layout.svelte": {
  "marker": "\n  import SiteTopBar from '$lib/SiteTopBar.svelte';          // ⭐v6.474 網頁版（≥1024px）全站頂端列\n  import SiteBottomNav from '$lib/SiteBottomNav.svelte';\n  import AccountPanelHost from '$lib/account/AccountPanelHost.svelte';   // ⭐v6.733 帳號面板（名片／好友／通知）    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { VERSION } from '$lib/version';\n",
  "pairs": [
   [
    "\n  import SiteTopBar from '$lib/SiteTopBar.svelte';          // ⭐v6.474 網頁版（≥1024px）全站頂端列\n  import SiteBottomNav from '$lib/SiteBottomNav.svelte';\n  import AccountPanelHost from '$lib/account/AccountPanelHost.svelte';   // ⭐v6.733 帳號面板（名片／好友／通知）    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { VERSION } from '$lib/version';\n",
    "\n  import SiteTopBar from '$lib/SiteTopBar.svelte';          // ⭐v6.474 網頁版（≥1024px）全站頂端列\n  import SiteBottomNav from '$lib/SiteBottomNav.svelte';    // ⭐v6.497 手機／平板（<1024px）全站底部導覽列\n  import { VERSION } from '$lib/version';\n"
   ],
   [
    "\n  <SiteBottomNav pathname={curPath} {base} theme={uiTheme} ontoggle={toggleUiTheme} />\n  <AccountPanelHost {base} />\n{/if}\n",
    "\n  <SiteBottomNav pathname={curPath} {base} theme={uiTheme} ontoggle={toggleUiTheme} />\n{/if}\n"
   ]
  ]
 },
 "src/routes/decks/+page.svelte": {
  "marker": "\n  import AccountBar from '$lib/ui/AccountBar.svelte';\n  import { registerAccountPage } from '$lib/account/account-store';\n  import { MOBILE_FILTER_QUERY, countActiveFilters, filterToggleLabel } from '$lib/mobile-filters';   // ⭐v6.497 手機篩選收合\n",
  "pairs": [
   [
    "\n  import AccountBar from '$lib/ui/AccountBar.svelte';\n  import { registerAccountPage } from '$lib/account/account-store';\n  import { MOBILE_FILTER_QUERY, countActiveFilters, filterToggleLabel } from '$lib/mobile-filters';   // ⭐v6.497 手機篩選收合\n",
    "\n  import AccountBar from '$lib/ui/AccountBar.svelte';\n  import { MOBILE_FILTER_QUERY, countActiveFilters, filterToggleLabel } from '$lib/mobile-filters';   // ⭐v6.497 手機篩選收合\n"
   ],
   [
    "\n  const isAnonymous = $derived(accountAuthState.isAnonymous);\n  // ⭐v6.733 帳號列搬到全站帳號區塊：原本傳給 AccountBar 的資料與按鈕原封註冊過去（流程仍是這頁的函式）\n  $effect(() => registerAccountPage({\n    uid: firebaseUser?.uid ?? null,\n    ready: !authInitializing,\n    email: accountAuthState.email,\n    anonymous: !firebaseUser || isAnonymous,\n    syncStatus,\n    syncError,\n    unsaved: dirtyDeckIds.size,\n    busy: authInitializing || authLoading || cpLoading || $googleAuthBusy,\n    hasPassword: !!firebaseUser && !isAnonymous && !!accountAuthState.password,\n    googleUser: firebaseUser,\n    onGoogleComplete: (user) => { void triggerMemberSyncAfterAuth(user); },\n    onCreateAccount: firebaseUser ? openAuthModal : undefined,\n    onChangePassword: firebaseUser && accountAuthState.password ? openChangePasswordModal : undefined,\n    onSignOut: firebaseUser ? handleSignOut : undefined,\n  }));\n\n",
    "\n  const isAnonymous = $derived(accountAuthState.isAnonymous);\n\n"
   ],
   [
    "\n    {/snippet}\n  </PageHeader>\n  <!-- ⭐v6.733 帳號列搬到全站帳號區塊（網頁版頂端列最右邊／手機底部選單最右邊，見 registerAccountPage）。\n       這頁只留「未存檔／離線」的提醒（不提醒的話玩家可能沒存就離開）；平常同步正常時不佔版面。 -->\n  {#if dirtyDeckIds.size > 0 || syncStatus === 'error'}\n    <div class=\"deck-sync-hint\"><AccountBar {syncStatus} {syncError} unsaved={dirtyDeckIds.size} /></div>\n  {/if}\n\n",
    "\n    {/snippet}\n    {#snippet account()}\n      {#if firebaseUser}\n        <AccountBar email={accountAuthState.email} anonymous={isAnonymous} {syncStatus} {syncError} unsaved={dirtyDeckIds.size} busy={authInitializing || authLoading || cpLoading || $googleAuthBusy} googleUser={firebaseUser} onGoogleComplete={(user) => { void triggerMemberSyncAfterAuth(user); }}\n          onCreateAccount={openAuthModal} onChangePassword={accountAuthState.password ? openChangePasswordModal : undefined} onSignOut={handleSignOut} />\n      {:else}\n        <AccountBar {syncStatus} {syncError} unsaved={dirtyDeckIds.size} />\n      {/if}\n    {/snippet}\n  </PageHeader>\n\n"
   ],
   [
    "\n  }\n  /* ⭐v6.733 只在未存檔／離線時出現的同步提醒（帳號列已搬到全站帳號區塊） */\n  .deck-sync-hint { margin: -4px 0 10px; }\n  .page-head {\n",
    "\n  }\n  .page-head {\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache } from '$lib/account/account-store';   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
  "pairs": [
   [
    "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import { registerAccountPage, accountPanel, writeAccountCache } from '$lib/account/account-store';   // ⭐v6.733 帳號列搬到全站帳號區塊\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n",
    "\n  import PageHeader from '$lib/ui/PageHeader.svelte';   // ⭐v6.507 全站頁首統一\n  import AccountBar from '$lib/ui/AccountBar.svelte';\n  import { goto } from '$app/navigation';   // v6.284 修：initNotifyNav 的回呼一直呼叫 goto 卻沒 import（ReferenceError 被 try/catch 吞掉 ⇒ 通知點擊導頁靜默失效）\n"
   ],
   [
    "\n  const friendsEntryOn = $derived(friendsEntryVisible(firebaseUser?.uid ?? null, isAnonymous));   // v6.283 非匿名＋沒有負向快取才顯示\n  // ══ ⭐v6.733 帳號列搬到全站帳號區塊（網頁版頂端列最右邊／手機底部選單最右邊）══════════════\n  //   原本傳給兩個 AccountBar（錦標賽 tournAccount、大廳 lobbyAccount）的資料與按鈕原封註冊過去；流程仍是這頁的函式。\n  //   ・錦標賽「等待進場」時原本不顯示帳號列 ⇒ 這時不提供更改密碼／登出（與原本相同，避免等進場時誤登出）。\n  //   ・錦標賽的匿名玩家：登入表單本來就在頁面上（tourn-gate）⇒「登入」只捲過去並聚焦信箱欄。\n  //   ・牌桌畫面（錦標賽 playing／休閒有盤面）不提供面板（acctPanelsOn），導覽列與面板也都收起。\n  //   ・名片：原本錦標賽「個人」分頁的名片編輯器不受 friendsEntryOn 控制 ⇒ 已登入就提供；好友仍要 friendsEntryOn（與原本分頁相同）。\n  const acctInBattle = $derived(isTournament ? tStep === 'playing' : !!game);\n  const acctPanelsOn = $derived(!acctInBattle && !!firebaseUser && !isAnonymous);\n  const acctRoomsOn = $derived(!isTournament && !game && mode === 'online' && onlineStep !== 'room');\n  function focusTournLogin() {\n    const el = document.querySelector<HTMLInputElement>('.tourn-lobby input[type=\"email\"]');\n    if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); }\n  }\n  $effect(() => {\n    const anon = !firebaseUser || isAnonymous;\n    const tWaiting = isTournament && tStep === 'waiting';\n    return registerAccountPage({\n      uid: firebaseUser?.uid ?? null,\n      ready: !authInitializing && (!isTournament || tAuthResolved),\n      email: accountAuthState.email,\n      anonymous: anon,\n      syncStatus: isTournament ? null : syncStatus,\n      syncError,\n      busy: authInitializing || (isTournament ? tBusy : authLoading) || cpLoading || $googleAuthBusy,\n      hasPassword: !anon && !!accountAuthState.password,\n      // 牌桌畫面、休閒房間等待室、錦標賽等待進場 ⇒ 選單不可以把人導到別頁（要離開房間請走頁面自己的離開按鈕）\n      navBlocked: acctInBattle || tWaiting || (!isTournament && mode === 'online' && onlineStep === 'room'),\n      googleUser: firebaseUser,\n      onGoogleComplete: (user: User) => { firebaseUser = user; },\n      onCreateAccount: !anon ? undefined : (isTournament ? focusTournLogin : openAuthModal),\n      onChangePassword: !anon && !tWaiting && accountAuthState.password ? openChangePasswordModal : undefined,\n      onSignOut: anon || tWaiting ? undefined : (isTournament ? tournLogout : handleSignOut),\n      panels: acctPanelsOn\n        ? { profile: acctProfilePanel, ...(friendsEntryOn ? { friends: acctFriendsPanel } : {}), notify: acctNotifyPanel }\n        : undefined,\n    });\n  });\n  // ⭐v6.733 v6.296 的大廳分頁（對戰／好友／個人）拿掉：好友與名片搬到全站帳號面板，大廳只剩一個畫面。\n  let profileModalTarget = $state<ProfileLookupTarget | null>(null);\n",
    "\n  const friendsEntryOn = $derived(friendsEntryVisible(firebaseUser?.uid ?? null, isAnonymous));   // v6.283 非匿名＋沒有負向快取才顯示\n  // ⭐⭐ v6.296 線上大廳的**真分頁**（站長交辦：把「線上連線對戰」與「好友名單」做成兩個分頁；作法比照錦標賽的 tTab）。\n  //   ⚠⚠ 匿名玩家不顯示分頁列（站長已裁定）⇒ lobbyTab 用 $derived **強制鎖回 'online'**：\n  //     就算 lobbyTabRaw 被別的路徑改成 'friends'，只要 friendsEntryOn 是 false 就一定渲染既有的大廳版面\n  //     ⇒ 匿名玩家看到的大廳與上一版**逐字相同**（守衛 test-v6296 把條件求值後剪枝，再與 BASE 逐字比對）。\n  //   ⚠ 切分頁**完全不動 onlineStep**（房間列表訂閱／輪詢照常跑，在好友分頁時房間更新不會停）。\n  let lobbyTabRaw = $state<'online' | 'friends' | 'profile'>('online');\n  const lobbyTab = $derived(friendsEntryOn ? lobbyTabRaw : 'online');\n  function lobbySwitchTab(tab: 'online' | 'friends' | 'profile') { lobbyTabRaw = tab; }\n  let profileModalTarget = $state<ProfileLookupTarget | null>(null);\n"
   ],
   [
    "\n    profileSelf = p;\n    // ⭐v6.733 帳號圖示用的名片頭像／暱稱：只寫本機存檔（全站帳號區塊讀它，零新請求）\n    if (firebaseUser && !firebaseUser.isAnonymous) {\n      writeAccountCache({ uid: firebaseUser.uid, anon: false, nick: p.nick || p.defaultNick || '', avatar: p.avatar ?? null, frame: p.avatarFrame ?? null });\n    }\n    const nextNick = p.nick || p.defaultNick || '';\n",
    "\n    profileSelf = p;\n    const nextNick = p.nick || p.defaultNick || '';\n"
   ],
   [
    "\n   */\n  // ⭐v6.733 好友名單搬到全站帳號面板 ⇒ 判準改成「帳號面板開在好友」＋這頁有註冊好友面板（acctPanelsOn）。\n  const friendsPaneOpen = $derived(acctPanelsOn && friendsEntryOn && $accountPanel === 'friends');\n  $effect(() => { if (!friendsPaneOpen) closeDm(); });\n  // ⭐v6.733（審查 P2-4）通知卡搬到帳號面板：打開「🔔 通知」就刷新診斷（原本是進錦標賽「個人」分頁時刷新，\n  //   少了這行 notifyDiag 是 null ⇒ 'server-missing' 偵測不到，徽章會顯示「運作中」的假綠燈）。\n  $effect(() => { if ($accountPanel === 'notify') untrack(() => { void refreshNotifyDiag(); }); });\n  // ⚠⚠ 離開整個頁面（導到別頁／關分頁）⇒ 輪詢也必須停。\n",
    "\n   */\n  const friendsPaneOpen = $derived(\n    isTournament\n      ? (tStep !== 'playing' && !isAnonymous && friendsEntryOn && tTab === 'friends')\n      : (!game && mode === 'online' && onlineStep !== 'room' && friendsEntryOn && lobbyTab === 'friends'),\n  );\n  $effect(() => { if (!friendsPaneOpen) closeDm(); });\n  // ⚠⚠ 離開整個頁面（導到別頁／關分頁）⇒ 輪詢也必須停。\n"
   ],
   [
    "\n  }\n  // ══ v6.032 通知設定（v6.733 起在全站帳號面板「🔔 通知」；原本在錦標賽大廳「個人」分頁）══════════\n  // 把六個 boolean 收斂成單一「玩家看得懂」的整體狀態。順序有意義：\n",
    "\n  }\n  // ══ v6.032 通知設定搬到錦標賽大廳「🪪 個人資料」分頁 ═══════════════════════\n  // 把六個 boolean 收斂成單一「玩家看得懂」的整體狀態。順序有意義：\n"
   ],
   [
    "\n\n<!-- ══ ⭐v6.733 全站帳號面板（名片／好友／通知）的內容 ══════════════════════════════\n     由 registerAccountPage 交給 layout 的 AccountPanelHost 顯示（網頁版右側面板／手機整頁），\n     狀態與請求仍在這一頁 ⇒ 打開面板不換頁，在等待室裡打開也不會離開房間。\n     原本分別在：大廳「🪪 個人」「👥 好友」分頁、錦標賽「🪪 個人」分頁（通知卡＋名片）與「👥 好友」分頁。 -->\n{#snippet acctProfilePanel()}\n  {#key firebaseUser?.uid}\n  <PlayerProfileEditor getAuthCtx={friendsCtxFromAuth} onloaded={syncMyProfileNick} onsaved={syncMyProfileNick} />\n  {/key}\n{/snippet}\n{#snippet acctFriendsPanel()}\n  <!-- 與 /friends 頁共用同一份 FriendsPanel；只有面板打開時才掛載 ⇒ 打開之前對好友端點零請求。\n       「加入房間／觀戰」只在休閒線上大廳（還沒進房）傳 rooms：沿用大廳本來就在跑的房間列表，零新請求（v6.301）。 -->\n  <div class=\"acct-fr\">\n    <FriendsPanel embedded ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={dmAfterAct} foot={dmFoot}\n      onprofile={(r) => openProfileModal({ fid: r.fid, fallbackNick: r.alias || r.nick })}\n      rooms={acctRoomsOn ? openRooms : undefined}\n      onjoinroom={acctRoomsOn ? (rc) => { accountPanel.set(null); void handleJoinFromList(rc); } : undefined}\n      joinBlockedMsg={myName.trim() ? '' : '請先關閉這個面板，在大廳填寫玩家名稱，才能加入或觀戰好友的房間。'} />\n  </div>\n{/snippet}\n{#snippet acctNotifyPanel()}\n  <!-- ══ v6.032 🔔 賽事通知（自設定視窗搬來）══════════════════════════════\n       ⚠必須放在 tProfileLoading / tProfile 的判斷**之外**：tProfile 為 null 的新玩家\n         （還沒有已結束的賽事紀錄）整個分頁只會顯示一行「尚未開放」，\n         通知設定若被關在裡面，新玩家就永遠設定不到通知。 -->\n  <div class=\"tourn-nt\">\n    <div class=\"tourn-nt-head\">\n      <span class=\"tourn-nt-title\">🔔 賽事通知</span>\n      <span class=\"tourn-nt-badge nt-{notifyOverall}\">{NOTIFY_BADGE[notifyOverall]}</span>\n    </div>\n    <label class=\"tourn-nt-toggle\">\n      <input type=\"checkbox\" checked={notifyEnabled && notifyPerm === 'granted'}\n        disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n        onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />   <!-- v6.676 審查 P3-2：權限被拒時把勾選框拉回實際狀態 -->\n      <span>報到開始、輪到你可以進場、對戰中輪到你行動時提醒我</span>\n    </label>\n    <!-- v6.035 社群賽開辦通知：從屬於總開關（總開關關掉就收不到任何推播，故一併 disabled） -->\n    <label class=\"tourn-nt-toggle tourn-nt-sub\">\n      <input type=\"checkbox\" checked={notifyCommunity}\n        disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n        onchange={(e) => { notifyCommunity = e.currentTarget.checked; void saveNotifyCommunity(notifyCommunity, tApi); }} />\n      <span>有玩家發起<b>社群賽</b>時也通知我（會顯示賽事名稱、賽制與開賽門檻、募集剩餘時間）</span>\n    </label>\n    {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n      <p class=\"tourn-nt-note nt-warn\">{NOTIFY_HELP[notifyOverall]}</p>\n    {:else if notifyOverall === 'on'}\n      <p class=\"tourn-nt-note nt-ok\">✅ 通知運作中：即使切到其他分頁或手機鎖屏，也會提醒你。</p>\n    {/if}\n    {#if notifyOverall !== 'ios' && notifyOverall !== 'unsupported'}\n      <div class=\"tourn-nt-btns\">\n        {#if notifyOverall === 'server-missing'}\n          <button class=\"btn-primary\" onclick={() => runPushSelfTest()} disabled={pushSelfTestBusy}>{pushSelfTestBusy ? '連線中…' : '🔄 重新連線'}</button>\n        {/if}\n        <button class=\"btn-secondary\" onclick={() => runNotifyTest()}>發送測試通知</button>\n      </div>\n    {/if}\n    {#if notifyTestMsg}\n      <p class=\"tourn-nt-msg\" class:ok={notifyTestMsg.ok}>{notifyTestMsg.ok ? '✅ ' : '⚠️ '}{notifyTestMsg.hint}{#if !notifyTestMsg.ok}<button class=\"tourn-nt-x\" title=\"關閉這則訊息\" onclick={() => (notifyTestMsg = null)}>✕</button>{/if}</p>\n    {/if}\n    {#if pushSelfTestMsg}\n      <p class=\"tourn-nt-msg\" class:ok={pushSelfTestMsg.ok}>{pushSelfTestMsg.ok ? '✅ ' : '⚠️ '}{pushSelfTestMsg.text}{#if !pushSelfTestMsg.ok}<button class=\"tourn-nt-x\" title=\"關閉這則訊息\" onclick={() => (pushSelfTestMsg = null)}>✕</button>{/if}</p>\n    {/if}\n    <details class=\"tourn-nt-adv\" ontoggle={(e) => { if (e.currentTarget.open) void refreshNotifyDiag(); }}>\n      <summary>進階診斷（收不到通知時，請展開後截圖給管理員）</summary>\n      <div class=\"tourn-nt-btns\">\n        <button class=\"btn-secondary\" onclick={() => runPushSelfTest()} disabled={pushSelfTestBusy}>{pushSelfTestBusy ? '測試中…' : '測試伺服器推播'}</button>\n        <button class=\"btn-secondary\" onclick={() => refreshNotifyDiag()}>重新檢查</button>\n      </div>\n      {#if notifyDiag}\n        <p class=\"tourn-nt-diag\">本機：瀏覽器支援 {notifyDiag.supported ? '✅' : '❌'}｜權限 {notifyDiag.permission === 'granted' ? '✅ 已允許' : (notifyDiag.permission === 'denied' ? '❌ 已封鎖' : '⏳ 尚未詢問')}｜開關 {notifyDiag.enabled ? '✅' : '❌'}｜背景服務 {notifyDiag.swRegistered ? '✅' : '❌'}</p>\n        <p class=\"tourn-nt-diag\">推播：本機訂閱 {notifyDiag.pushSubscribed ? '✅' : '❌'}｜伺服器登記 {notifyDiag.serverRegistered ? '✅' : '❌'}（{describePushStage(notifyDiag.serverStage)}）{notifyDiag.pushHost ? '｜通道 ' + notifyDiag.pushHost : ''}</p>\n      {:else}\n        <p class=\"tourn-nt-diag\">（按「重新檢查」取得目前狀態）</p>\n      {/if}\n    </details>\n  </div>\n{/snippet}\n\n{#if isTournament && tStep !== 'playing'}\n",
    "\n\n{#if isTournament && tStep !== 'playing'}\n"
   ],
   [
    "\n         「已登入：email 登出」改成卡片底部的帳號列（等待進場、未登入時不顯示，與原本一樣） -->\n    <PageHeader title=\"🏆 錦標賽對戰\" sub=\"賽事報名與對戰、排行榜、個人戰績\" />\n    {#if tStep === 'waiting'}\n",
    "\n         「已登入：email 登出」改成卡片底部的帳號列（等待進場、未登入時不顯示，與原本一樣） -->\n    <PageHeader title=\"🏆 錦標賽對戰\" sub=\"賽事報名與對戰、排行榜、個人戰績\"\n      account={tStep !== 'waiting' && !isAnonymous && firebaseUser ? tournAccount : undefined} />\n    {#snippet tournAccount()}\n      <AccountBar email={accountAuthState.email} busy={authInitializing || tBusy || cpLoading || $googleAuthBusy} googleUser={firebaseUser} onGoogleComplete={(user) => { firebaseUser = user; }} onChangePassword={accountAuthState.password ? openChangePasswordModal : undefined} onSignOut={tournLogout} />\n    {/snippet}\n    {#if tStep === 'waiting'}\n"
   ],
   [
    "\n        <button class=\"tourn-tab\" class:active={tTab === 'leaderboard'} role=\"tab\" aria-selected={tTab === 'leaderboard'} onclick={() => tSwitchTab('leaderboard')}>📊 排行</button>\n        <button class=\"tourn-tab\" class:active={tTab === 'profile'} role=\"tab\" aria-selected={tTab === 'profile'} onclick={() => tSwitchTab('profile')}>📈 戰績</button>\n        <!-- ⭐v6.733 好友分頁搬到全站帳號面板（acctFriendsPanel）；「個人」只剩生涯戰績 ⇒ 改名「戰績」。\n             ── 以下為 v6.297／v6.303 當時的說明（保留歷史）：好友名單。\n             ⚠ 匿名玩家根本看不到這整列（整列在 isAnonymous 的 else 分支裡，錦標賽本來就強制 email 登入），\n",
    "\n        <button class=\"tourn-tab\" class:active={tTab === 'leaderboard'} role=\"tab\" aria-selected={tTab === 'leaderboard'} onclick={() => tSwitchTab('leaderboard')}>📊 排行</button>\n        <button class=\"tourn-tab\" class:active={tTab === 'profile'} role=\"tab\" aria-selected={tTab === 'profile'} onclick={() => tSwitchTab('profile')}>🪪 個人</button>\n        <!-- ⭐⭐⭐ v6.297 第 4 顆：好友名單。\n             ⚠ 匿名玩家根本看不到這整列（整列在 isAnonymous 的 else 分支裡，錦標賽本來就強制 email 登入），\n"
   ],
   [
    "\n               ⚠ .tourn-tabs／.tourn-tab／:hover／.active 四條 CSS 一樣**一個字都沒改**。 -->\n      </div>\n",
    "\n               ⚠ .tourn-tabs／.tourn-tab／:hover／.active 四條 CSS 一樣**一個字都沒改**。 -->\n        {#if friendsEntryOn}\n          <button class=\"tourn-tab\" class:active={tTab === 'friends'} role=\"tab\" aria-selected={tTab === 'friends'} onclick={() => tSwitchTab('friends')}>👥 好友</button>\n        {/if}\n      </div>\n"
   ],
   [
    "\n          <p class=\"muted small\">個人戰績為生涯累計，不受賽季切換影響。</p>\n          <!-- ⭐v6.733「🔔 賽事通知」與「名片編輯」搬到全站帳號面板（acctNotifyPanel／acctProfilePanel），這個分頁只留生涯戰績 -->\n          {#if tProfileLoading && !tProfile}\n",
    "\n          <p class=\"muted small\">個人戰績為生涯累計，不受賽季切換影響。</p>\n          <!-- ══ v6.032 🔔 賽事通知（自設定視窗搬來）══════════════════════════════\n               ⚠必須放在 tProfileLoading / tProfile 的判斷**之外**：tProfile 為 null 的新玩家\n                 （還沒有已結束的賽事紀錄）整個分頁只會顯示一行「尚未開放」，\n                 通知設定若被關在裡面，新玩家就永遠設定不到通知。 -->\n          <div class=\"tourn-nt\">\n            <div class=\"tourn-nt-head\">\n              <span class=\"tourn-nt-title\">🔔 賽事通知</span>\n              <span class=\"tourn-nt-badge nt-{notifyOverall}\">{NOTIFY_BADGE[notifyOverall]}</span>\n            </div>\n            <label class=\"tourn-nt-toggle\">\n              <input type=\"checkbox\" checked={notifyEnabled && notifyPerm === 'granted'}\n                disabled={notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n                onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />   <!-- v6.676 審查 P3-2：權限被拒時把勾選框拉回實際狀態 -->\n              <span>報到開始、輪到你可以進場、對戰中輪到你行動時提醒我</span>\n            </label>\n            <!-- v6.035 社群賽開辦通知：從屬於總開關（總開關關掉就收不到任何推播，故一併 disabled） -->\n            <label class=\"tourn-nt-toggle tourn-nt-sub\">\n              <input type=\"checkbox\" checked={notifyCommunity}\n                disabled={!notifyEnabled || notifyOverall === 'ios' || notifyOverall === 'unsupported'}\n                onchange={(e) => { notifyCommunity = e.currentTarget.checked; void saveNotifyCommunity(notifyCommunity, tApi); }} />\n              <span>有玩家發起<b>社群賽</b>時也通知我（會顯示賽事名稱、賽制與開賽門檻、募集剩餘時間）</span>\n            </label>\n            {#if notifyOverall !== 'on' && notifyOverall !== 'off'}\n              <p class=\"tourn-nt-note nt-warn\">{NOTIFY_HELP[notifyOverall]}</p>\n            {:else if notifyOverall === 'on'}\n              <p class=\"tourn-nt-note nt-ok\">✅ 通知運作中：即使切到其他分頁或手機鎖屏，也會提醒你。</p>\n            {/if}\n            {#if notifyOverall !== 'ios' && notifyOverall !== 'unsupported'}\n              <div class=\"tourn-nt-btns\">\n                {#if notifyOverall === 'server-missing'}\n                  <button class=\"btn-primary\" onclick={() => runPushSelfTest()} disabled={pushSelfTestBusy}>{pushSelfTestBusy ? '連線中…' : '🔄 重新連線'}</button>\n                {/if}\n                <button class=\"btn-secondary\" onclick={() => runNotifyTest()}>發送測試通知</button>\n              </div>\n            {/if}\n            {#if notifyTestMsg}\n              <p class=\"tourn-nt-msg\" class:ok={notifyTestMsg.ok}>{notifyTestMsg.ok ? '✅ ' : '⚠️ '}{notifyTestMsg.hint}{#if !notifyTestMsg.ok}<button class=\"tourn-nt-x\" title=\"關閉這則訊息\" onclick={() => (notifyTestMsg = null)}>✕</button>{/if}</p>\n            {/if}\n            {#if pushSelfTestMsg}\n              <p class=\"tourn-nt-msg\" class:ok={pushSelfTestMsg.ok}>{pushSelfTestMsg.ok ? '✅ ' : '⚠️ '}{pushSelfTestMsg.text}{#if !pushSelfTestMsg.ok}<button class=\"tourn-nt-x\" title=\"關閉這則訊息\" onclick={() => (pushSelfTestMsg = null)}>✕</button>{/if}</p>\n            {/if}\n            <details class=\"tourn-nt-adv\" ontoggle={(e) => { if (e.currentTarget.open) void refreshNotifyDiag(); }}>\n              <summary>進階診斷（收不到通知時，請展開後截圖給管理員）</summary>\n              <div class=\"tourn-nt-btns\">\n                <button class=\"btn-secondary\" onclick={() => runPushSelfTest()} disabled={pushSelfTestBusy}>{pushSelfTestBusy ? '測試中…' : '測試伺服器推播'}</button>\n                <button class=\"btn-secondary\" onclick={() => refreshNotifyDiag()}>重新檢查</button>\n              </div>\n              {#if notifyDiag}\n                <p class=\"tourn-nt-diag\">本機：瀏覽器支援 {notifyDiag.supported ? '✅' : '❌'}｜權限 {notifyDiag.permission === 'granted' ? '✅ 已允許' : (notifyDiag.permission === 'denied' ? '❌ 已封鎖' : '⏳ 尚未詢問')}｜開關 {notifyDiag.enabled ? '✅' : '❌'}｜背景服務 {notifyDiag.swRegistered ? '✅' : '❌'}</p>\n                <p class=\"tourn-nt-diag\">推播：本機訂閱 {notifyDiag.pushSubscribed ? '✅' : '❌'}｜伺服器登記 {notifyDiag.serverRegistered ? '✅' : '❌'}（{describePushStage(notifyDiag.serverStage)}）{notifyDiag.pushHost ? '｜通道 ' + notifyDiag.pushHost : ''}</p>\n              {:else}\n                <p class=\"tourn-nt-diag\">（按「重新檢查」取得目前狀態）</p>\n              {/if}\n            </details>\n          </div>\n          <div style=\"margin-bottom:14px;\">\n            {#key firebaseUser?.uid}\n            <PlayerProfileEditor\n              getAuthCtx={friendsCtxFromAuth}\n              collapsible={true}\n              storageKey=\"ptcg-tw-sim:tournProfCollapsed:v1\"\n              onloaded={syncMyProfileNick}\n              onsaved={syncMyProfileNick}\n            />\n            {/key}\n          </div>\n          {#if tProfileLoading && !tProfile}\n"
   ],
   [
    "\n            </div>\n          {/if}\n        </div>\n      {/if}\n",
    "\n            </div>\n          {/if}\n        </div>\n      {:else if tTab === 'friends'}\n        <!-- ⭐⭐⭐ v6.297 錦標賽第 4 個分頁的內容：好友名單。\n             與大廳分頁、`/friends` 頁**共用同一份** $lib/friends/FriendsPanel.svelte。\n             ⚠ 只有切到這個分頁時才掛載 ⇒ 切之前對好友端點一發請求都沒有；切走就卸載。\n             ⚠ 私聊面板走 foot snippet 渲染在 .fr-panel **裡面** ⇒ 才吃得到 --fr-* 色票（繼承）。 -->\n        <div class=\"tourn-tab-panel\">\n          <FriendsPanel embedded ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={dmAfterAct} foot={dmFoot}\n            onprofile={(r) => openProfileModal({ fid: r.fid, fallbackNick: r.alias || r.nick })} />\n        </div>\n      {/if}\n"
   ],
   [
    "\n\n  {#if mode === null}\n",
    "\n\n  <!-- ⭐v6.507 大廳帳號列（模式選擇／本機／線上三個畫面共用一份） -->\n  {#snippet lobbyAccount()}\n    <AccountBar email={accountAuthState.email} anonymous={isAnonymous} {syncStatus} {syncError} busy={authInitializing || authLoading || cpLoading || $googleAuthBusy} googleUser={firebaseUser} onGoogleComplete={(user) => { firebaseUser = user; }}\n      onCreateAccount={openAuthModal} onChangePassword={accountAuthState.password ? openChangePasswordModal : undefined} onSignOut={handleSignOut} />\n  {/snippet}\n  {#if mode === null}\n"
   ],
   [
    "\n  <main class=\"lobby\">\n    <!-- ⭐v6.507 全站頁首統一：標題 → 副標（v6.733 帳號列搬到全站帳號區塊） -->\n    <PageHeader title=\"⚔️ 開始對戰\" sub=\"選擇對戰方式\" />\n    {#if !poolReady}<p class=\"muted\">載入卡池中…</p>{/if}\n",
    "\n  <main class=\"lobby\">\n    <!-- ⭐v6.507 全站頁首統一：標題 → 副標 → 帳號列（PageHeader／AccountBar 共用元件；帳號列見下方 lobbyAccount） -->\n    <PageHeader title=\"⚔️ 開始對戰\" sub=\"選擇對戰方式\" account={firebaseUser ? lobbyAccount : undefined} />\n    {#if !poolReady}<p class=\"muted\">載入卡池中…</p>{/if}\n"
   ],
   [
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑 -->\n    <PageHeader title=\"🖥️ 本機雙人對戰\" sub=\"遊戲開始時會擲硬幣決定先後手\">\n      {#snippet actions()}<button class=\"back-btn\" onclick={() => mode=null}>← 返回</button>{/snippet}\n",
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑 -->\n    <PageHeader title=\"🖥️ 本機雙人對戰\" sub=\"遊戲開始時會擲硬幣決定先後手\" account={firebaseUser ? lobbyAccount : undefined}>\n      {#snippet actions()}<button class=\"back-btn\" onclick={() => mode=null}>← 返回</button>{/snippet}\n"
   ],
   [
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑（在房間裡不顯示，理由同上） -->\n    <PageHeader title=\"🌐 線上連線對戰\" sub=\"建立或加入房間，與其他玩家即時對戰\">\n      {#snippet actions()}\n",
    "\n    <!-- ⭐v6.507 全站頁首統一：「← 返回」放右上捷徑（在房間裡不顯示，理由同上） -->\n    <PageHeader title=\"🌐 線上連線對戰\" sub=\"建立或加入房間，與其他玩家即時對戰\" account={firebaseUser ? lobbyAccount : undefined}>\n      {#snippet actions()}\n"
   ],
   [
    "\n    </PageHeader>\n    <!-- ⭐v6.733 大廳分頁列拿掉：「👥 好友」「🪪 個人」搬到全站帳號面板，只剩一個分頁就不需要分頁列 -->\n\n",
    "\n    </PageHeader>\n    <!-- ⭐⭐ v6.296 大廳分頁列（外觀沿用錦標賽的 .tourn-tabs／.tourn-tab）。\n         ⚠ 只在 onlineStep !== 'room' 時顯示：進了等待室就不該再有分頁列。\n         ⚠⚠ friendsEntryOn 為 false（匿名／伺服器不支援／尚未開放）時整條不渲染，\n            而且 lobbyTab 會被 $derived 鎖回 'online' ⇒ 大廳與上一版逐字相同。 -->\n    {#if friendsEntryOn && onlineStep !== 'room'}\n      <div class=\"lobby-tabs\" role=\"tablist\" aria-label=\"線上對戰、好友與個人\">\n        <button class=\"lobby-tab\" class:active={lobbyTab === 'online'} role=\"tab\" aria-selected={lobbyTab === 'online'} onclick={() => lobbySwitchTab('online')}>🌐 對戰</button>\n        <button class=\"lobby-tab\" class:active={lobbyTab === 'friends'} role=\"tab\" aria-selected={lobbyTab === 'friends'} onclick={() => lobbySwitchTab('friends')}>👥 好友</button>\n        <button class=\"lobby-tab\" class:active={lobbyTab === 'profile'} role=\"tab\" aria-selected={lobbyTab === 'profile'} onclick={() => lobbySwitchTab('profile')}>🪪 個人</button>\n      </div>\n    {/if}\n\n"
   ],
   [
    "\n    {#if onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create'}\n      <!-- ⭐v6.733 原本包在「🌐 對戰」分頁條件裡；分頁列拿掉後大廳一律顯示（內容逐字不動） -->\n      <!-- v5.008：統一大廳頁面 — 建立 / 加入 / 房間列表 合併單頁顯示 -->\n",
    "\n    {#if onlineStep === 'join' || onlineStep === 'choose' || onlineStep === 'create'}\n      {#if lobbyTab === 'online'}\n      <!-- v5.008：統一大廳頁面 — 建立 / 加入 / 房間列表 合併單頁顯示 -->\n"
   ],
   [
    "\n        {#if onlineError && !showCreateForm}<p class=\"warn\">{onlineError}</p>{/if}\n      </div>\n\n      {#if roomInvitePick}\n",
    "\n        {#if onlineError && !showCreateForm}<p class=\"warn\">{onlineError}</p>{/if}\n      </div>\n      {/if}\n      <!-- ⭐⭐ v6.296 第二個分頁的內容：好友名單。與 /friends 頁**共用同一份** $lib/friends/FriendsPanel.svelte。\n           ⚠ 只有切到這個分頁時才掛載 ⇒ 切之前對好友端點一發請求都沒有。\n           ⚠ 這一段的註解刻意不寫「斜線 api 斜線 friends 斜線 星號」那個字面 —— 它會被\n             守衛的區塊註解剝除器（test-v6146 等）當成 /＊ 的開頭，把後面幾百行一起吃掉。\n           ⭐⭐⭐ v6.297 私聊改成**就地開面板**（不再開新分頁）：面板與狀態機走動態 import()，\n             切走分頁／進等待室／離開頁面一律關掉⇒零請求（見上方 friendsPaneOpen）。\n           ⚠ v6.283／v6.284 的兩個舊入口（右上那顆與手機直式尾端那個連結）本版已由分頁列取代。 -->\n      {#if lobbyTab === 'friends'}\n        <div class=\"lobby-tab-panel\">\n          <!-- ⭐⭐⭐ v6.301 只有**大廳**這個掛載點傳 rooms／onjoinroom ⇒ 好友列才會有「加入房間／觀戰」。\n               ⚠⚠ 錦標賽頁的好友分頁與 `/friends` 獨立頁**一律不傳**：它們沒有 openRooms，\n                 而且絕不可以為了這個功能新增輪詢（v6.118 效能事故）。\n               ⚠ openRooms 是大廳本來就在跑的訂閱（每 2 秒），這裡只是把同一份資料再用一次 ⇒ 零新請求。\n               ⚠ 加入／觀戰走的是既有的 handleJoinFromList（與房間列表上的按鈕同一條路）。 -->\n          <FriendsPanel embedded ondm={openDm} dmMsg={dmNegMsg} dmActiveFid={dmState?.fid ?? ''} onafteract={dmAfterAct} foot={dmFoot}\n            onprofile={(r) => openProfileModal({ fid: r.fid, fallbackNick: r.alias || r.nick })}\n            rooms={openRooms} onjoinroom={(rc) => { void handleJoinFromList(rc); }}\n            joinBlockedMsg={myName.trim() ? '' : '請先切回「🌐 對戰」分頁填寫玩家名稱，才能加入或觀戰好友的房間。'} />\n        </div>\n      {/if}\n      {#if lobbyTab === 'profile'}\n        <div class=\"lobby-tab-panel\">\n          {#key firebaseUser?.uid}\n          <PlayerProfileEditor getAuthCtx={friendsCtxFromAuth} onloaded={syncMyProfileNick} onsaved={syncMyProfileNick} />\n          {/key}\n        </div>\n      {/if}\n\n      {#if roomInvitePick}\n"
   ],
   [
    "\n          {/if}\n          <!-- v6.032 通知的完整設定／測試／診斷：v6.733 起在全站帳號選單 ›「🔔 通知設定」（原本在錦標賽大廳「個人」分頁）。\n               這裡只留一個開關，供對戰進行中（大廳畫面不存在時）臨時想關掉推播使用。\n",
    "\n          {/if}\n          <!-- v6.032 通知的完整設定／測試／診斷已搬到 🏆 錦標賽大廳 ›「🪪 個人資料」分頁。\n               這裡只留一個開關，供對戰進行中（大廳畫面不存在時）臨時想關掉推播使用。\n"
   ],
   [
    "\n              onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />\n            <span class=\"small\" style=\"color:#9aa3b0\">（測試與診斷請到帳號選單的「🔔 通知設定」）</span>\n          </div>\n",
    "\n              onchange={(e) => { const el = e.currentTarget; void onNotifyToggle(el.checked).finally(() => { el.checked = notifyEnabled && notifyPerm === 'granted'; }); }} />\n            <span class=\"small\" style=\"color:#9aa3b0\">（測試與診斷請到錦標賽大廳的「🪪 個人」）</span>\n          </div>\n"
   ],
   [
    "\n     **不碰任何既有選擇器**（.tourn-tabs／.tourn-tab 逐字未動，守衛 test-v6297 釘住）。 */\n  .tourn-tab { flex: 1; padding: 9px 6px; border: 1px solid #3a5a3a; border-radius: 9px; background: #102010; color: #9fdca0; font-size: .9rem; font-weight: 600; cursor: pointer; transition: .15s; }\n",
    "\n     **不碰任何既有選擇器**（.tourn-tabs／.tourn-tab 逐字未動，守衛 test-v6297 釘住）。 */\n  .tourn-tab-panel { text-align: left; max-width: 100%; }\n  .tourn-tab { flex: 1; padding: 9px 6px; border: 1px solid #3a5a3a; border-radius: 9px; background: #102010; color: #9fdca0; font-size: .9rem; font-weight: 600; cursor: pointer; transition: .15s; }\n"
   ],
   [
    "\n  .online-form.lobby-unified{ max-width:560px; }\n  /* ⭐v6.733 v6.296／v6.298 的大廳分頁列樣式拿掉（分頁列已移除，好友與名片搬到全站帳號面板） */\n  .prof-link{ cursor:pointer; text-decoration:underline dotted rgba(160,225,180,.55); text-underline-offset:2px; }\n",
    "\n  .online-form.lobby-unified{ max-width:560px; }\n  /* ⭐⭐ v6.296 大廳分頁列：外觀逐條沿用錦標賽的 .tourn-tabs／.tourn-tab（含 active 的 inset 光暈），\n     只多了 min-width:0 / white-space:nowrap / text-overflow —— 375px 兩顆也不折行（DOM 量測在守）。\n     ⚠ class 名一律 lobby- 前綴：既有守衛在斷言「樣式區不得出現好友功能的英文關鍵字」（避免版面規則散進對戰版面）。 */\n  /* ⭐⭐⭐ v6.298 對齊修正：本列與下方分頁內容一律**靠左**、且外框寬＝ .online-form.lobby-unified 的外框寬。\n     v6.296 原本寫 max-width:560px + margin:6px auto 12px（置中、而且只算內容寬），但 .online-form.lobby-unified\n     是 content-box：560px 是它的**內容**寬，外框還要加 padding 1.25rem×2 ＋ border 1px×2 ＝ 602px，\n     而且它沒有 margin:auto（靠左）。兩邊一置中一靠左 ⇒ 桌機下分頁列比大廳內容右移 70px、右緣多出 28px。\n     ⚠ 既有大廳版面（靠左、602px）是不可動的紅線 ⇒ 修的是**新元素**：改成靠左並補足外框寬。\n     ⚠ 手機窄幅時 602px 上限不生效（三者都是滿版）⇒ 那裡本來就對齊，這一版零位移。\n     守衛：scripts/test-v6298-lobby-tab-align.mjs（盒模型求解器＋內建正對照）。 */\n  .lobby-tabs{ display:flex; gap:6px; max-width:calc(560px + 2.5rem + 2px); margin:6px 0 12px; }\n  .lobby-tab{ flex:1; min-width:0; padding:9px 6px; border:1px solid #3a5a3a; border-radius:9px; background:#102010; color:#9fdca0; font-size:.9rem; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; cursor:pointer; transition:.15s; }\n  .lobby-tab:hover{ background:#18301a; }\n  .lobby-tab.active{ background:linear-gradient(180deg,#2a5a3a,#1d4029); color:#eaffea; border-color:#6ab87a; box-shadow:0 0 0 1px #6ab87a inset; }\n  .lobby-tab-panel{ max-width:calc(560px + 2.5rem + 2px); margin:0; width:100%; text-align:left; }\n  .prof-link{ cursor:pointer; text-decoration:underline dotted rgba(160,225,180,.55); text-underline-offset:2px; }\n"
   ],
   [
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .manual-code summary { color: #333333; }\n    :global(html[data-theme='light']:not([data-battle-view])) .or-prof-link { color: #175928; }\n",
    "\n    :global(html[data-theme='light']:not([data-battle-view])) .manual-code summary { color: #333333; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby-tab { border: 1px solid #a4c6a4; background: #f7f9f7; color: #216223; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby-tab:hover { background: #f2f6f3; }\n    :global(html[data-theme='light']:not([data-battle-view])) .lobby .lobby-tab.active { background: linear-gradient(180deg,#e8efea,#eef4f0); color: #001500; border-color: #90cc9c; }\n    :global(html[data-theme='light']:not([data-battle-view])) .or-prof-link { color: #175928; }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n        <div class=\"log-body\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n        <div class=\"log-body\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.678</span> <b>本機雙人對戰結束時也可以下載復盤檔</b><br>本機雙人對戰結束後，結算視窗多了「下載復盤檔」，可以把這場留存下來。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.716\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.715\"><ul><li>視窗開著時畫面不會凍結；按下確定時若局面已經變了（換局、對方先提議、局已結束）就不會送出。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.680\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.680\">・對戰中出現「這個動作發生錯誤，已略過」，或對手的卡顯示空白、HP 0/0 時，訊息下方會多一行「診斷碼」（缺哪張卡、卡片資料的載入狀態、網站版本）。遇到時請連同診斷碼一起截圖回報。<br>・修正：對手剛換上新卡時如果卡片資料下載失敗，原本要等對手下一個動作才會再下載，輪到自己出招時那張卡會一直空白、按招式出錯；現在會自己再下載一次。<br>・診斷碼只顯示在自己的畫面上，不會傳到伺服器。</div>\n<div class=\"log-body\" data-ver=\"v6.679\">・對手用了新卡包、而自己開著的網頁還是舊版時，對手的卡會顯示「?」、HP 0/0，也可能按招式出現「這個動作發生錯誤」而不能攻擊。現在會在畫面上方提示「🔄 更新網站」，按下去更新後，連線對戰與錦標賽會接回原本的對局。<br>・這種情況下按招式，訊息也會改成請更新網站，不再只說「已略過」。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n        <div class=\"log-body\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.733</span> <b>帳號移到網頁版最上方、手機版最下方，名片、好友、通知集中在帳號選單</b><br>網頁版頂端列最右邊、手機底部選單最右邊顯示名片頭像；點開就能管理名片、好友、通知與登入。</summary>\n        <div class=\"log-body\"><ul><li>👤 帳號固定在網頁版頂端列最右邊、手機底部選單最右邊，圖示是自己名片的頭像。</li><li>🪪 名片、👥 好友、🔔 通知設定都收進帳號選單，在原頁面打開，在房間等待室裡打開也不會離開房間。</li><li>⚔️ 對戰、🏆 錦標賽、🧩 牌組編輯器頁面上方的帳號列拿掉，畫面更清爽；牌組未存檔或離線時仍會提醒。</li><li>🏆 錦標賽分頁改為「賽事／排行／戰績」；線上大廳不再有分頁列。</li><li>🌙 手機的深色主題開關移到帳號選單裡。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.729</span> <b>錦標賽聊天室新增頭像與更早訊息按鈕</b><br>大廳和對戰聊天室顯示小頭像，僅看玩家發言時也能載入歷史。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.716\">\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.716</span> <b>擲硬幣結果等動畫播完才出現在對戰紀錄</b><br>擲硬幣的「正面／反面」與之後的傷害，會等硬幣動畫播完才出現在對戰紀錄，不再先被看到結果。</summary>\n        <div class=\"log-body\"><ul><li>開始對戰頁的「本機雙人對戰」註明也可以和 AI 練習。</li><li>勝負視窗改成中文（勝利！／落敗／平手），對戰紀錄的 mulligan 改成「重抽」。</li><li>可以一張都不選的選擇視窗，會提示要按哪一顆。</li><li>首頁、牌組構築、對戰、錦標賽切換時，瀏覽器分頁標題會跟著變；卡片頁的大圖更快出現。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.679\">\n        <summary><span class=\"ver-badge\">v6.679</span> <b>對手用了網頁還不認得的新卡時，提示更新網站</b><br>對戰中如果對手的卡顯示空白、HP 0/0（網頁的卡片資料比對手舊），畫面上方會出現「🔄 更新網站」提示。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.733\n",
  "pairs": [
   [
    "6.733\n",
    "6.732\n"
   ]
  ]
 }
};

export function revertV6733IfPresent(path, source) {
  const edit = V6733_EDITS[path];
  let text = revertV6734IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6733 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
