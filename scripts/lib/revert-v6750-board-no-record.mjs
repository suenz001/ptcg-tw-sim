// v6.750 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.749）。
//   歷史守衛的還原鏈由新到舊：revert-v6749 先呼叫本檔，把 v6.750 的改動退回 v6.749。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6751IfPresent } from './revert-v6751-ranked-stats-queue.mjs';   // ⭐v6.751：還原鏈由新到舊，先退回 v6.750

export const V6750_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.750';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.750';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.749';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "oracle-admin/server_admin_patch.js": {
  "marker": "\n          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');\n          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true, emailVerified: dec.email_verified === true, ...(dec.firebase && dec.firebase.identities && dec.firebase.identities['google.com'] ? { googleLinked: true } : {}) };   // ⭐v2.21 googleLinked：已綁定 Google（看憑證裡的 identities，不另外查 Firebase）；不併進 emailVerified（官方發布、預設牌組編輯仍只認信箱驗證）\n        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }\n",
  "pairs": [
   [
    "\n          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');\n          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true, emailVerified: dec.email_verified === true, ...(dec.firebase && dec.firebase.identities && dec.firebase.identities['google.com'] ? { googleLinked: true } : {}) };   // ⭐v2.21 googleLinked：已綁定 Google（看憑證裡的 identities，不另外查 Firebase）；不併進 emailVerified（官方發布、預設牌組編輯仍只認信箱驗證）\n        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }\n",
    "\n          const nm = dec.name || (dec.email ? String(dec.email).split('@')[0] : '玩家');\n          return { uid: dec.uid, email: dec.email || null, name: String(nm).slice(0, 24), verified: true, emailVerified: dec.email_verified === true };\n        } catch (e) { return { error: '登入憑證無效或過期，請重新登入', code: 401 }; }\n"
   ],
   [
    "\n      // ⭐v1.95 id.verified 只表示登入憑證驗證成功；積分賽另外要求同一顆憑證的 email_verified（tournIdentity 解出的 emailVerified，不另外查 Firebase）\n      // ⭐v2.21 綁定 Google 也算（玩家回報）：信箱密碼註冊後再綁 Google，兩邊信箱不同時 Firebase 的 email_verified 一直是 false，而本站沒有寄驗證信的功能 ⇒ 原本永遠排不了。\n      //   一個 Google 同一時間只能綁一個玩家帳號（Firebase 保證）；但可以解除後改綁別的帳號 ⇒ 擋小號比信箱驗證弱一點（審查 P3，是否再加 Google 識別碼比對由站長決定）。\n      if (id.emailVerified !== true && id.googleLinked !== true) { _rqErr(res, 403, 'ranked-email', '積分賽需要綁定 Google 帳號：請到「牌組編輯器」打開帳號選單，按「綁定 Google」，完成後再回來配對'); return null; }\n      return { uid: String(id.uid), email: _rkEmail(id.email) };\n",
    "\n      // ⭐v1.95 id.verified 只表示登入憑證驗證成功；積分賽另外要求同一顆憑證的 email_verified（tournIdentity 解出的 emailVerified，不另外查 Firebase）\n      if (id.emailVerified !== true) { _rqErr(res, 403, 'ranked-email', '積分賽限定已完成 Email 驗證的帳號參加'); return null; }\n      return { uid: String(id.uid), email: _rkEmail(id.email) };\n"
   ]
  ]
 },
 "src/lib/sw-policy.ts": {
  "marker": "\n    m.includes('chunkloaderror') ||\n    m.includes('unable to preload css') ||   // ⭐v6.750 Vite 載不到舊版 CSS 檔\n    (m.includes('module script') && m.includes('failed'))\n",
  "pairs": [
   [
    "\n    m.includes('chunkloaderror') ||\n    m.includes('unable to preload css') ||   // ⭐v6.750 Vite 載不到舊版 CSS 檔\n    (m.includes('module script') && m.includes('failed'))\n",
    "\n    m.includes('chunkloaderror') ||\n    (m.includes('module script') && m.includes('failed'))\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.750';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.750';\n",
    "\n */\nexport const VERSION = '6.749';\n"
   ]
  ]
 },
 "src/lib/account/AccountPanelHost.svelte": {
  "marker": "\n   * ⭐v6.733 帳號面板（名片／好友／通知）的顯示位置：網頁版從右側滑出，手機整頁蓋上、左上 ← 回原頁面。\n   *   （⭐v6.750 名片例外：頁面沒註冊時用共用的 MyProfilePanel，任何一頁都就地打開）\n   *   面板內容是頁面註冊進來的 snippet（狀態、請求都還在頁面裡）⇒ 打開面板不換頁，在等待室裡打開也不會離開房間。\n",
  "pairs": [
   [
    "\n   * ⭐v6.733 帳號面板（名片／好友／通知）的顯示位置：網頁版從右側滑出，手機整頁蓋上、左上 ← 回原頁面。\n   *   （⭐v6.750 名片例外：頁面沒註冊時用共用的 MyProfilePanel，任何一頁都就地打開）\n   *   面板內容是頁面註冊進來的 snippet（狀態、請求都還在頁面裡）⇒ 打開面板不換頁，在等待室裡打開也不會離開房間。\n",
    "\n   * ⭐v6.733 帳號面板（名片／好友／通知）的顯示位置：網頁版從右側滑出，手機整頁蓋上、左上 ← 回原頁面。\n   *   面板內容是頁面註冊進來的 snippet（狀態、請求都還在頁面裡）⇒ 打開面板不換頁，在等待室裡打開也不會離開房間。\n"
   ],
   [
    "\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n  import { isChunkLoadError } from '$lib/sw-policy';\n  import {\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    accountCache, acctView, acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n",
    "\n  import { pageScrollLock } from '$lib/page-scroll-lock';\n  import {\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n"
   ],
   [
    "\n  const panel = $derived($accountPanel);\n  // ⭐v6.750 這一頁沒有自己的名片面板（首頁、卡牌、牌組、積分賽…）⇒ 用共用的 MyProfilePanel（動態載入，按了才下載）。\n  //   在「打開的那一刻」決定並維持到關閉：頁面稍後才註冊面板時不換元件，填到一半的內容不會不見。\n  let shared = $state(false);\n  let MyProfile = $state<any>(null);\n  let myProfileErr = $state<'' | 'net' | 'stale'>('');\n  function loadMyProfile() {\n    myProfileErr = '';\n    import('$lib/profile/MyProfilePanel.svelte').then((m) => { MyProfile = m.default; })\n      // 網站剛更新過、這個分頁還是舊版 ⇒ 程式檔已經不在，重試也沒用，要整頁重新整理\n      .catch((e) => { myProfileErr = navigator.onLine && isChunkLoadError(String(e?.message ?? e)) ? 'stale' : 'net'; });\n  }\n  $effect(() => {\n    const p = panel;\n    untrack(() => { shared = p === 'profile' && !reg?.panels?.profile; if (shared && !MyProfile) loadMyProfile(); });\n  });\n  const sharedOn = $derived(panel === 'profile' && shared && !reg?.navBlocked && acctView(reg, $accountCache).loggedIn);\n  const content = $derived(panel && !shared && reg?.panels?.[panel] ? reg.panels[panel] : null);\n  const TITLES: Record<AcctPanel, string> = { profile: '🪪 名片', friends: '👥 好友', notify: '🔔 通知' };\n",
    "\n  const panel = $derived($accountPanel);\n  const content = $derived(panel && reg?.panels?.[panel] ? reg.panels[panel] : null);\n  const TITLES: Record<AcctPanel, string> = { profile: '🪪 名片', friends: '👥 好友', notify: '🔔 通知' };\n"
   ],
   [
    "\n  // 面板開著、但這頁已經不提供它（例：進了牌桌、登出）⇒ 收起\n  $effect(() => { if (panel && !content && !sharedOn) accountPanel.set(null); });\n\n",
    "\n  // 面板開著、但這頁已經不提供它（例：進了牌桌、登出）⇒ 收起\n  $effect(() => { if (panel && !content) accountPanel.set(null); });\n\n"
   ],
   [
    "\n\n{#if panel && (content || sharedOn)}\n  <div class=\"aph-wrap\" use:pageScrollLock={{ body: false, alsoBlock: '.sbn, .stb' }}>\n  <button class=\"aph-dim\" data-scroll-outside type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號面板\" onclick={close}></button>\n  <section class=\"aph\" class:aph-top={sharedOn} role=\"dialog\" aria-modal=\"false\" aria-label={TITLES[panel]}>\n    <header class=\"aph-head\">\n",
    "\n\n{#if panel && content}\n  <div class=\"aph-wrap\" use:pageScrollLock={{ body: false, alsoBlock: '.sbn, .stb' }}>\n  <button class=\"aph-dim\" data-scroll-outside type=\"button\" tabindex=\"-1\" aria-label=\"關閉帳號面板\" onclick={close}></button>\n  <section class=\"aph\" role=\"dialog\" aria-modal=\"false\" aria-label={TITLES[panel]}>\n    <header class=\"aph-head\">\n"
   ],
   [
    "\n    <div class=\"aph-body\">\n      {#if content}{@render content()}\n      {:else if MyProfile}<MyProfile />\n      {:else if myProfileErr}<p class=\"aph-note\">{myProfileErr === 'stale' ? '網站可能剛更新，重新整理頁面後就能打開名片。' : '名片暫時打不開，請檢查網路後再試一次。'}</p>\n        <button class=\"aph-retry\" type=\"button\" onclick={() => { if (myProfileErr === 'stale') location.reload(); else loadMyProfile(); }}>{myProfileErr === 'stale' ? '重新整理' : '再試一次'}</button>\n      {:else}<p class=\"aph-note\">讀取中…</p>{/if}\n    </div>\n",
    "\n    <div class=\"aph-body\">\n      {@render content()}\n    </div>\n"
   ],
   [
    "\n  .aph-body { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 12px 14px 20px; }\n  /* ⭐v6.750 共用名片面板會開在任何一頁 ⇒ 要高過各頁自己的浮動元素（單卡頁 ✕ 50、私訊 60、牌組公布欄 60～70、牌組與卡牌頁 100～200），否則按到的是頁面的鈕。\n     仍低於找到對手 9000、站內確認視窗。頁面自己的面板維持 45（對戰頁的私訊視窗要能疊在好友面板上）。 */\n  .aph.aph-top { z-index: 1001; }\n  .aph-note { margin: 16px 4px; font-size: 14px; color: var(--ui-text-muted, #5b6b62); }\n  .aph-retry { min-height: 40px; padding: 8px 16px; border-radius: 8px; border: 1px solid var(--ui-border, #d5ddd8); background: var(--ui-bg-elev, #fff); color: inherit; font: inherit; cursor: pointer; }\n  /* 網頁版：右側面板（頂端列下方），有分頁、✕ 關閉 */\n",
    "\n  .aph-body { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 12px 14px 20px; }\n  /* 網頁版：右側面板（頂端列下方），有分頁、✕ 關閉 */\n"
   ]
  ]
 },
 "src/lib/account/account-store.ts": {
  "marker": "\n\n/** 對戰用的玩家名稱：對戰頁、積分賽頁、自動配對共用的本機鍵（⭐v6.750；⚠ 與 game/+page.svelte 寫的是同一個鍵） */\nexport const LS_BATTLE_NAME = 'ptcg-tw-sim:lastMyName';\n/** 剛在共用面板存好的暱稱（遞增 n，同名再存一次也收得到）。 */\nexport const savedNick = writable<{ n: number; nick: string }>({ n: 0, nick: '' });\n/** 儲存名片後暱稱同步成對戰用的名稱（與對戰頁的 syncMyProfileNick 相同）；只在玩家按「儲存」時做，讀名片時不動。 */\nexport function setBattleNick(nick: string): void {\n  if (!nick) return;\n  try { localStorage.setItem(LS_BATTLE_NAME, nick); } catch { /* 記不住不影響名片 */ }\n  savedNick.update((s) => ({ n: s.n + 1, nick }));\n}\n\n/** 名稱首字（頭像還沒設定或圖片載入前顯示） */\n",
  "pairs": [
   [
    "\n\n/** 對戰用的玩家名稱：對戰頁、積分賽頁、自動配對共用的本機鍵（⭐v6.750；⚠ 與 game/+page.svelte 寫的是同一個鍵） */\nexport const LS_BATTLE_NAME = 'ptcg-tw-sim:lastMyName';\n/** 剛在共用面板存好的暱稱（遞增 n，同名再存一次也收得到）。 */\nexport const savedNick = writable<{ n: number; nick: string }>({ n: 0, nick: '' });\n/** 儲存名片後暱稱同步成對戰用的名稱（與對戰頁的 syncMyProfileNick 相同）；只在玩家按「儲存」時做，讀名片時不動。 */\nexport function setBattleNick(nick: string): void {\n  if (!nick) return;\n  try { localStorage.setItem(LS_BATTLE_NAME, nick); } catch { /* 記不住不影響名片 */ }\n  savedNick.update((s) => ({ n: s.n + 1, nick }));\n}\n\n/** 名稱首字（頭像還沒設定或圖片載入前顯示） */\n",
    "\n\n/** 名稱首字（頭像還沒設定或圖片載入前顯示） */\n"
   ],
   [
    "\n *   ・這頁有註冊、但刻意不提供（例：錦標賽等待進場時不給登出）⇒ 什麼都不做（選單上本來也不會出現）\n *   ・名片：每一頁都就地打開（⭐v6.750；頁面有自己的就用自己的，沒有就用共用的）\n *   ・好友、通知可以導過去（例：牌組頁沒有好友面板 ⇒ 開 /friends）；但頁面宣告 navBlocked（牌桌、房間等待室、\n *     錦標賽等待進場）時不導頁（不可以把人從對戰或房間裡帶走，離開房間要走頁面自己的離開流程）\n",
    "\n *   ・這頁有註冊、但刻意不提供（例：錦標賽等待進場時不給登出）⇒ 什麼都不做（選單上本來也不會出現）\n *   ・面板一律可以導過去（例：牌組頁沒有好友面板 ⇒ 開 /friends）；但頁面宣告 navBlocked（牌桌、房間等待室、\n *     錦標賽等待進場）時不導頁（不可以把人從對戰或房間裡帶走，離開房間要走頁面自己的離開流程）\n"
   ],
   [
    "\n    if (reg?.panels?.[intent]) return { kind: 'panel', panel: intent };\n    if (reg?.navBlocked) return { kind: 'none' };\n    // ⭐v6.750 名片：頁面沒有自己的面板 ⇒ AccountPanelHost 用共用的 MyProfilePanel 就地打開，不再跳到對戰頁\n    return intent === 'profile' ? { kind: 'panel', panel: intent } : { kind: 'nav', href: ACCT_FALLBACK[intent] };\n  }\n",
    "\n    if (reg?.panels?.[intent]) return { kind: 'panel', panel: intent };\n    return reg?.navBlocked ? { kind: 'none' } : { kind: 'nav', href: ACCT_FALLBACK[intent] };\n  }\n"
   ]
  ]
 },
 "src/lib/ranked/RankedMatchPanel.svelte": {
  "marker": "\n  import { onMount, onDestroy, untrack } from 'svelte';\n  import { get } from 'svelte/store';\n  import { base } from '$app/paths';\n",
  "pairs": [
   [
    "\n  import { onMount, onDestroy, untrack } from 'svelte';\n  import { get } from 'svelte/store';\n  import { base } from '$app/paths';\n",
    "\n  import { onMount, onDestroy, untrack } from 'svelte';\n  import { base } from '$app/paths';\n"
   ],
   [
    "\n  import { loadAudioPrefs } from '$lib/audio/settings';\n  import { LS_BATTLE_NAME, savedNick } from '$lib/account/account-store';\n\n",
    "\n  import { loadAudioPrefs } from '$lib/audio/settings';\n\n"
   ],
   [
    "\n  // 名稱、先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵（兩邊互通）；牌組是本頁自己記\n  const LS_NAME = LS_BATTLE_NAME, LS_PREF = 'ptcg-tw-sim:lastFirstPref', LS_DECK = 'ptcg-tw-sim:rankedLastDeck';\n  const lsGet = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };\n",
    "\n  // 名稱、先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵（兩邊互通）；牌組是本頁自己記\n  const LS_NAME = 'ptcg-tw-sim:lastMyName', LS_PREF = 'ptcg-tw-sim:lastFirstPref', LS_DECK = 'ptcg-tw-sim:rankedLastDeck';\n  const lsGet = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };\n"
   ],
   [
    "\n  let name = $state(lsGet(LS_NAME));\n  // ⭐v6.750 在本頁打開名片改了暱稱並儲存 ⇒ 配對用的名稱跟著換\n  let nickSeen = get(savedNick).n;\n  $effect(() => { const s = $savedNick; if (s.n === nickSeen) return; nickSeen = s.n; name = s.nick; });\n  let pref = $state<RankedFirstPref>((() => { const v = lsGet(LS_PREF); return isPref(v) ? v : 'random'; })());\n",
    "\n  let name = $state(lsGet(LS_NAME));\n  let pref = $state<RankedFirstPref>((() => { const v = lsGet(LS_PREF); return isPref(v) ? v : 'random'; })());\n"
   ],
   [
    "\n\n  let lastView: unknown = null, startedDeck: Deck | null = null, startedName = '';   // 排隊時用的牌組與名稱（交接到對戰頁要同一份；排隊中改了名片，下一場才用新名稱）\n  let enterUrl = '', slowEnter = $state(false);\n  const mt = createRankedMatcher({\n    join: () => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked') : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n    poll: () => casualMatchPoll('ranked'),\n",
    "\n\n  let lastView: unknown = null, startedDeck: Deck | null = null;   // startedDeck：排隊時用的那一副（交接到對戰頁要同一副）\n  let enterUrl = '', slowEnter = $state(false);\n  const mt = createRankedMatcher({\n    join: () => { const d = startedDeck = deckOf(deckId); return d ? casualMatchJoin(d.entries, d.name, name.trim(), 'ranked') : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },\n    poll: () => casualMatchPoll('ranked'),\n"
   ],
   [
    "\n      const url = base + '/game?mode=online&ranked=1';\n      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: startedName, view, at: Date.now(), deck: $state.snapshot(startedDeck) as Deck });\n      enterUrl = url;\n",
    "\n      const url = base + '/game?mode=online&ranked=1';\n      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: name.trim(), view, at: Date.now(), deck: $state.snapshot(startedDeck) as Deck });\n      enterUrl = url;\n"
   ],
   [
    "\n  /** 視窗一出現就把焦點放到「接受」（鍵盤與報讀使用者只有 15 秒）。 */\n  function focusFirst(node: HTMLElement) {\n    // ⭐v6.750 正在別的欄位打字（例如邊排隊邊改名片）⇒ 焦點只放到視窗本身，免得剛好按到空白或 Enter 就誤觸「接受」；再按 Tab 就到按鈕\n    const el = document.activeElement;\n    if (el instanceof HTMLElement && el.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable=\"true\"]')) { node.tabIndex = -1; node.style.outline = 'none'; node.focus(); }\n    else node.querySelector<HTMLElement>('button')?.focus();\n  }\n</script>\n",
    "\n  /** 視窗一出現就把焦點放到「接受」（鍵盤與報讀使用者只有 15 秒）。 */\n  function focusFirst(node: HTMLElement) { node.querySelector<HTMLElement>('button')?.focus(); }\n</script>\n"
   ]
  ]
 },
 "src/routes/ranked/+page.svelte": {
  "marker": "\n  import type { ProfileLookupTarget } from '$lib/profile/profile-api';\n  import { ensureMyProfileCached } from '$lib/profile/my-profile-cache';\n  import { accountCache, accountDisplayName } from '$lib/account/account-store';\n  import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';\n",
  "pairs": [
   [
    "\n  import type { ProfileLookupTarget } from '$lib/profile/profile-api';\n  import { ensureMyProfileCached } from '$lib/profile/my-profile-cache';\n  import { accountCache, accountDisplayName } from '$lib/account/account-store';\n  import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';\n",
    "\n  import type { ProfileLookupTarget } from '$lib/profile/profile-api';\n  import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';\n"
   ],
   [
    "\n  const myFrame = $derived(me && !me.placement && me.tier != null && tiers[me.tier] ? tiers[me.tier].frame : null);\n  // ⭐v6.750 自己的名片頭像與暱稱：讀本機存檔（帳號圖示同一份，在面板改了名片會立刻跟著變）；存檔是別的帳號 ⇒ 不用\n  const mine = $derived($accountCache && $accountCache.uid === uid ? $accountCache : null);\n  const myAvatar = $derived(mine?.avatar ?? null);\n  const myNick = $derived(accountDisplayName(mine) || '玩家');\n  // 這台瀏覽器從沒讀過名片 ⇒ 補讀一次（只有真的要顯示「我的積分」時）\n  $effect(() => { if (uid && me) void ensureMyProfileCached(uid); });\n  const unlocked = $derived(new Set(status?.frames ?? []));\n",
    "\n  const myFrame = $derived(me && !me.placement && me.tier != null && tiers[me.tier] ? tiers[me.tier].frame : null);\n  const unlocked = $derived(new Set(status?.frames ?? []));\n"
   ],
   [
    "\n              <div class=\"me\">\n                <AvatarCircle avatar={myAvatar} frame={myFrame} name={myNick} size={72} />\n                <div class=\"me-info\">\n",
    "\n              <div class=\"me\">\n                <AvatarCircle frame={myFrame} name=\"我\" size={72} />\n                <div class=\"me-info\">\n"
   ],
   [
    "\n              <div class=\"mine-bar\">\n                <AvatarCircle avatar={myAvatar} frame={myFrame} name={myNick} size={26} />\n                <span>我的名次</span>\n",
    "\n              <div class=\"mine-bar\">\n                <AvatarCircle frame={myFrame} name=\"我\" size={26} />\n                <span>我的名次</span>\n"
   ],
   [
    "\n              <table class=\"lb\">\n                <thead><tr><th class=\"rk\">名次</th><th>玩家</th><th class=\"tr\">階級</th><th class=\"num\">積分</th></tr></thead>\n                <tbody>\n",
    "\n              <table class=\"lb\">\n                <thead><tr><th class=\"rk\">名次</th><th>玩家</th><th class=\"tr\">階級</th>{#if wide}<th class=\"num wl\">戰績</th>{/if}<th class=\"num\">積分</th></tr></thead>\n                <tbody>\n"
   ],
   [
    "\n                      <td class=\"tr\"><span class=\"tier-pill {rankedTierClass(r.tier)}\" title={tierName(r.tier)}>{tierName(r.tier)}</span></td>\n                      <td class=\"num rt\">{r.rating}</td>\n",
    "\n                      <td class=\"tr\"><span class=\"tier-pill {rankedTierClass(r.tier)}\" title={tierName(r.tier)}>{tierName(r.tier)}</span></td>\n                      {#if wide}<td class=\"num\">{r.wins} 勝 {r.losses} 敗</td>{/if}\n                      <td class=\"num rt\">{r.rating}</td>\n"
   ],
   [
    "\n  .lb th.num { width: 44px; }\n  .lb td.tr .tier-pill { padding: 1px 6px; }\n",
    "\n  .lb th.num { width: 44px; }\n  .lb th.wl { width: 116px; }\n  .lb td.tr .tier-pill { padding: 1px 6px; }\n"
   ],
   [
    "\n  .rk-page.wide .lb th.tr { width: 84px; }\n  .rk-page.wide .lb th.num { width: 72px; }\n  .lb td.tr .tier-pill { max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; box-sizing: border-box; }\n",
    "\n  .rk-page.wide .lb th.tr { width: 84px; }\n  .rk-page.wide .lb th.num { width: 60px; }\n  .lb td.tr .tier-pill { max-width: 100%; overflow: hidden; text-overflow: ellipsis; vertical-align: middle; box-sizing: border-box; }\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n        <div class=\"log-body\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n        <div class=\"log-body\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.702</span> <b>修正：擁有多種屬性的寶可夢在場上，所有「【X】寶可夢」的效果都會正確認定</b><br>變隱龍｜同步之軀、托戈德瑪爾ex／狠辣椒ex／小碎鑽｜雙重屬性等在場上時，依特性改變後的屬性判定（例：惡棍衝天、支配鎖鏈、阿杏的秘招、衝浪海灘、激動渦輪、希特隆的機智）。手牌、牌庫、棄牌區的卡仍依卡面印刷的屬性。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.736\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n",
    "<div class=\"log-body\" data-ver=\"v6.735\"><ul><li>🔁 再來一局、離開房間、返回賽事大廳等主要按鈕排在同一排。</li><li>🎞️ 下載復盤檔、👥 加為好友、🏠 回首頁收成下方一排小按鈕；復盤的保存狀態只顯示一行。</li><li>📄 拿掉「匯出 log（.txt／.json）」：完整的對戰過程都在復盤檔裡，可到「開始對戰 → 🎞️ 復盤」逐步回看。</li></ul></div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.705\">線上玩家對戰中，回合尚未採取行動時，按結束回合或跳過攻擊會先詢問。一般操作後可直接結束回合，本機對戰維持原操作方式。</div>\n<div class=\"log-body\" data-ver=\"v6.703\">・借用銅鏡怪的「鏡面攻擊」時，依選中的那張卡面判定加傷。<br>・借用招式時（例：皮可西｜揮指借皮卡丘ex的「打雷」「十萬伏特」），傷害與效果依被借的那張卡面；同名招式在不同卡面上的數字或效果不同時，不會再讀錯。<br>・同一招式同時命中多隻寶可夢時（含一次放置多個傷害指示物），屬性、減傷、HP 與不受影響的判定都以出招當下的場面同時判定，不受結算先後影響。</div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n        <div class=\"log-body\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.750</span> <b>綁定 Google 可參加積分賽、我的名片就地打開</b><br>修正已綁定 Google 的帳號仍無法參加積分賽；從帳號選單點「我的名片」，會直接在目前的頁面打開，不再跳到對戰演練。</summary>\n        <div class=\"log-body\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.736\">\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.736</span> <b>修正手機打開帳號選單時，畫面與選單有時會往上跳</b><br>手機打開帳號選單或帳號面板時，頁面位置不再跳動。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 等手機打開帳號選單、名片／好友／通知面板時，頁面內容與底部選單不會再往上跳，也不會在底部留下一條空白。</li><li>👆 選單開著時拖曳背景不會捲動頁面；面板裡的內容照常可以捲。</li></ul></div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.703\">\n        <summary><span class=\"ver-badge\">v6.703</span> <b>修正借招與多目標傷害判定</b><br>修正借用銅鏡怪的「鏡面攻擊」及同一招式命中多隻寶可夢時的屬性判定。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.750\n",
  "pairs": [
   [
    "6.750\n",
    "6.749\n"
   ]
  ]
 }
};

export function revertV6750IfPresent(path, source) {
  const edit = V6750_EDITS[path];
  let text = revertV6751IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6750 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
