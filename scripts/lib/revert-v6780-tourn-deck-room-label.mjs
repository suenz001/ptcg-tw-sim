// v6.780 還原表：按 v6.779 的 Git blob 逐段比對，還原後逐字驗證。
import assert from 'node:assert/strict';
import { revertV6781IfPresent } from './revert-v6781-local-pack-covers.mjs';
import { normEol } from './eol-agnostic.mjs';

export const V6780_EDITS = {
 "src/routes/decks/+page.svelte": {
  "marker": "const signOutUid = auth.currentUser?.uid;",
  "pairs": [
   [
    "  /** 登出（回到匿名狀態） */\n  async function handleSignOut() {\n    const signOutUid = auth.currentUser?.uid;\n    if ($googleAuthBusy) return;\n    const msg = dirtyDeckIds.size > 0\n",
    "  /** 登出（回到匿名狀態） */\n  async function handleSignOut() {\n    if ($googleAuthBusy) return;\n    const msg = dirtyDeckIds.size > 0\n"
   ],
   [
    "    if (!(await uiConfirm(msg, { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.717 視窗開著時已經在登入／登出中\n    // ⭐v6.780 確認視窗開啟期間另一分頁可能已換帳號，不能清掉新帳號的牌組。\n    if (!signOutUid || auth.currentUser?.uid !== signOutUid) return;\n    _authSessionEpoch++;\n    authGeneration.invalidate();\n",
    "    if (!(await uiConfirm(msg, { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.717 視窗開著時已經在登入／登出中\n    _authSessionEpoch++;\n    authGeneration.invalidate();\n"
   ]
  ]
 },
 "src/lib/account/AccountPanelHost.svelte": {
  "marker": "takeAccountSignOut",
  "pairs": [
   [
    "  import { isChunkLoadError } from '$lib/sw-policy';\n  import {\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent, takeAccountSignOut,\n    accountCache, acctView, acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n",
    "  import { isChunkLoadError } from '$lib/sw-policy';\n  import {\n    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent,\n    accountCache, acctView, acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,\n  } from './account-store';\n"
   ],
   [
    "  //     之後站內換頁 ⇒ 丟掉還沒執行的 intent（不可以帶到下一頁才執行，例如在錯的頁面跳出登出確認），也收起帳號面板。\n  let pending = $state<AcctIntent | null>(null);\n  let signOutUid: string | null = null;\n  afterNavigate((nav) => {\n    signOutUid = takeAccountSignOut();\n    if (nav.type !== 'enter') { pending = null; accountPanel.set(null); return; }\n    if (!parseAcctIntent(location.search)) return;\n",
    "  //     之後站內換頁 ⇒ 丟掉還沒執行的 intent（不可以帶到下一頁才執行，例如在錯的頁面跳出登出確認），也收起帳號面板。\n  let pending = $state<AcctIntent | null>(null);\n  afterNavigate((nav) => {\n    if (nav.type !== 'enter') { pending = null; accountPanel.set(null); return; }\n    if (!parseAcctIntent(location.search)) return;\n"
   ],
   [
    "    pending = null;\n    if (a.kind === 'panel') accountPanel.set(a.panel);\n    // 只有站內點擊且仍是同一個帳號才交給頁面原本的確認流程。\n    else if (a.kind === 'menu') {\n      if (signOutUid && signOutUid === reg?.uid && reg.onSignOut) untrack(() => reg.onSignOut?.());\n      else accountMenuRequest.update((n) => n + 1);\n    }\n    // 頁面的流程函式讀到的狀態不可以變成這個 effect 的依賴\n    else if (a.kind === 'call') untrack(() => a.fn());\n",
    "    pending = null;\n    if (a.kind === 'panel') accountPanel.set(a.panel);\n    // 登出：只打開帳號選單，讓玩家自己按「登出」（絕不由網址直接登出）\n    else if (a.kind === 'menu') accountMenuRequest.update((n) => n + 1);\n    // 頁面的流程函式讀到的狀態不可以變成這個 effect 的依賴\n    else if (a.kind === 'call') untrack(() => a.fn());\n"
   ]
  ]
 },
 "src/lib/account/SiteAccount.svelte": {
  "marker": "googleAttempt",
  "pairs": [
   [
    "  import {\n    accountPage, accountPanel, accountCache, accountInitial,\n    acctMenuAction, acctView, accountMenuRequest, markAccountSignOut, type AcctIntent,\n  } from './account-store';\n  import { runHardRefresh, type UiTheme } from '$lib/site-theme';\n",
    "  import {\n    accountPage, accountPanel, accountCache, accountInitial,\n    acctMenuAction, acctView, accountMenuRequest, type AcctIntent,\n  } from './account-store';\n  import { runHardRefresh, type UiTheme } from '$lib/site-theme';\n"
   ],
   [
    "  let Avatar = $state<any>(null);\n  let GoogleBtn = $state<any>(null);\n  let fallbackUser = $state.raw<import('firebase/auth').User | null>(null);\n  let googleFailed = $state(false);\n  let googleAttempt = $state(0);\n  const googleAllowed = $derived(loggedIn && (!reg || !!reg.onGoogleComplete));\n  const googleUser = $derived(reg ? reg.googleUser : fallbackUser);\n\n  // ⭐v6.780 選單開著時也能等到登入還原。已註冊的頁面只採用頁面自己的資料。\n  $effect(() => {\n    const uid = reg ? reg.uid : $accountCache?.uid;\n    const registered = !!reg;\n    const ready = !reg || (reg.ready && !!reg.googleUser);\n    if (!open || !googleAllowed || !ready || !uid) return;\n    void googleAttempt;\n    let cancelled = false;\n    googleFailed = false;\n    fallbackUser = null;\n    async function loadGoogle() {\n      if (!registered) {\n        const { auth } = await import('$lib/firebase');\n        await auth.authStateReady();\n        if (cancelled) return;\n        const user = auth.currentUser;\n        if (!user || user.isAnonymous || user.uid !== uid) throw new Error('登入狀態已變更');\n        fallbackUser = user;\n      }\n      if (!GoogleBtn) {\n        const module = await import('$lib/auth/GoogleAuthButton.svelte');\n        if (!cancelled) GoogleBtn = module.default;\n      }\n    }\n    void loadGoogle().catch(() => { if (!cancelled) googleFailed = true; });\n    return () => { cancelled = true; fallbackUser = null; googleFailed = false; };\n  });\n  $effect(() => {\n    if (!loggedIn || !avatar || Avatar) return;\n",
    "  let Avatar = $state<any>(null);\n  let GoogleBtn = $state<any>(null);\n  $effect(() => {\n    if (!loggedIn || !avatar || Avatar) return;\n"
   ],
   [
    "      // ⭐（審查 P2-3）手機上帳號面板開著時按帳號分頁：先收起面板，選單才不會被面板蓋住\n      accountPanel.set(null);\n    }\n  }\n",
    "      // ⭐（審查 P2-3）手機上帳號面板開著時按帳號分頁：先收起面板，選單才不會被面板蓋住\n      accountPanel.set(null);\n      if (reg?.googleUser && reg?.onGoogleComplete && !GoogleBtn) {\n        import('$lib/auth/GoogleAuthButton.svelte').then((m) => { GoogleBtn = m.default; }).catch(() => {});\n      }\n    }\n  }\n"
   ],
   [
    "      const noSlash = (x: string) => x.replace(/\\/+$/, '') || '/';   // （複審 P3-B）結尾斜線不影響同頁判斷\n      if (noSlash(target.split('?')[0]) === noSlash(location.pathname) && !a.href.includes('?')) return;\n      if (intent === 'signout') markAccountSignOut($accountCache?.uid ?? '');\n      try { location.assign(target); }\n      catch (e) {\n        if (intent === 'signout') markAccountSignOut('');\n        throw e;\n      }\n    }\n  }\n",
    "      const noSlash = (x: string) => x.replace(/\\/+$/, '') || '/';   // （複審 P3-B）結尾斜線不影響同頁判斷\n      if (noSlash(target.split('?')[0]) === noSlash(location.pathname) && !a.href.includes('?')) return;\n      location.assign(target);\n    }\n  }\n"
   ],
   [
    "  {#if loggedIn}\n    {#if v.showPassword}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('password')} disabled={busy}>🔑 更改密碼</button>{/if}\n    {#if googleAllowed}\n      <div class=\"sa-google\">\n        {#if googleFailed}\n          <button type=\"button\" class=\"sa-item\" onclick={() => { googleAttempt++; }}>Google 讀取失敗，重試</button>\n        {:else if GoogleBtn && googleUser && (!reg || reg.ready)}\n          <GoogleBtn user={googleUser} linkOnly disabled={busy} oncomplete={reg?.onGoogleComplete} />\n        {:else}\n          <span role=\"status\">Google 讀取中…</span>\n        {/if}\n      </div>\n    {/if}\n    {#if v.showSignOut}<button class=\"sa-item sa-out\" role=\"menuitem\" type=\"button\" onclick={() => run('signout')} disabled={busy}>🚪 登出</button>{/if}\n",
    "  {#if loggedIn}\n    {#if v.showPassword}<button class=\"sa-item\" role=\"menuitem\" type=\"button\" onclick={() => run('password')} disabled={busy}>🔑 更改密碼</button>{/if}\n    {#if GoogleBtn && reg?.googleUser && reg?.onGoogleComplete}\n      <div class=\"sa-google\"><GoogleBtn user={reg.googleUser} linkOnly disabled={busy} oncomplete={reg.onGoogleComplete} /></div>\n    {/if}\n    {#if v.showSignOut}<button class=\"sa-item sa-out\" role=\"menuitem\" type=\"button\" onclick={() => run('signout')} disabled={busy}>🚪 登出</button>{/if}\n"
   ],
   [
    "  .sa-primary { color: var(--ui-accent, #22684a); font-weight: 700; }\n  .sa-out { color: var(--ui-danger, #b3261e); }\n  .sa-google { box-sizing: border-box; height: 80px; padding: 4px 8px; display: grid; align-items: center; overflow-y: auto; }\n  .sa-google > span { font-size: 14px; color: var(--ui-text-muted); }\n  .sa-sw { margin-left: auto; width: 34px; height: 20px; border-radius: 10px; background: #c3cbc6; position: relative; flex: none; }\n  .sa-sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; }\n",
    "  .sa-primary { color: var(--ui-accent, #22684a); font-weight: 700; }\n  .sa-out { color: var(--ui-danger, #b3261e); }\n  .sa-google { padding: 4px 8px; }\n  .sa-sw { margin-left: auto; width: 34px; height: 20px; border-radius: 10px; background: #c3cbc6; position: relative; flex: none; }\n  .sa-sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; }\n"
   ]
  ]
 },
 "src/lib/account/account-store.ts": {
  "marker": "markAccountSignOut",
  "pairs": [
   [
    "}\n\n// ⭐v6.780 只在本站按下登出且需要跨頁時留下記號。每次換頁都取走，\n// 網址單獨不能觸發登出，過期、換帳號、無法使用 sessionStorage 都回到手動選單。\nconst SIGNOUT_KEY = 'ptcg:account-signout';\nexport function markAccountSignOut(uid: string, now = Date.now()): void {\n  try {\n    if (uid) sessionStorage.setItem(SIGNOUT_KEY, JSON.stringify({ uid, at: now }));\n    else sessionStorage.removeItem(SIGNOUT_KEY);\n  } catch { /* 無法儲存時由目的頁打開選單 */ }\n}\nexport function takeAccountSignOut(now = Date.now()): string | null {\n  try {\n    const raw = sessionStorage.getItem(SIGNOUT_KEY);\n    sessionStorage.removeItem(SIGNOUT_KEY);\n    if (!raw) return null;\n    const mark = JSON.parse(raw);\n    return typeof mark.uid === 'string' && mark.uid && Number.isFinite(mark.at)\n      && now >= mark.at && now - mark.at < 60000 ? mark.uid : null;\n  } catch { return null; }\n}\n\nexport type AcctAction =\n  | { kind: 'panel'; panel: AcctPanel }\n",
    "}\n\nexport type AcctAction =\n  | { kind: 'panel'; panel: AcctPanel }\n"
   ],
   [
    "  // ⭐（複審 P3-A）頁面有註冊、但登入狀態還沒還原：面板與 navBlocked 都還沒算出來 ⇒ 先什麼都不做（不可以導頁把人帶走）\n  if (reg && !reg.ready) return { kind: 'none' };\n  if (intent === 'signout' && reg && (reg.navBlocked || reg.anonymous || !reg.uid)) return { kind: 'none' };\n  if (isPanel(intent)) {\n    if (reg?.panels?.[intent]) return { kind: 'panel', panel: intent };\n",
    "  // ⭐（複審 P3-A）頁面有註冊、但登入狀態還沒還原：面板與 navBlocked 都還沒算出來 ⇒ 先什麼都不做（不可以導頁把人帶走）\n  if (reg && !reg.ready) return { kind: 'none' };\n  if (isPanel(intent)) {\n    if (reg?.panels?.[intent]) return { kind: 'panel', panel: intent };\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "SITE_VERSION_HINT = '6.780'",
  "pairs": [
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.780';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.779';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "6.780",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.780';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.779';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.780",
  "pairs": [
   [
    "6.780\n",
    "6.779\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "v6.780",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.780</span> <b>錦標賽報名簡化、房間牌組標示與帳號選單改善</b><br>報名時直接使用上方選定的牌組。</summary>\n        <div class=\"log-body\"><p>報名表顯示已選牌組，對戰中的房間列表以底色標示牌組原型，自動配對和積分賽僅顯示類型與房號。各頁帳號選單可查看 Google 綁定狀態，按一次登出即可進入確認流程。</p></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.779</span> <b>對戰分頁位置統一，積分賽避開上一場對手</b><br>切換分頁時，牌組和按鈕位置保持一致。</summary>\n        <div class=\"log-body\"><p>手機與電腦的對戰、積分賽、錦標賽分頁和牌組列對齊。積分賽下一場會避開上一位對手，排隊人數少時可能需要多等一會。</p></div>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.779</span> <b>對戰分頁位置統一，積分賽避開上一場對手</b><br>切換分頁時，牌組和按鈕位置保持一致。</summary>\n        <div class=\"log-body\"><p>手機與電腦的對戰、積分賽、錦標賽分頁和牌組列對齊。積分賽下一場會避開上一位對手，排隊人數少時可能需要多等一會。</p></div>\n"
   ],
   [
    "        <div class=\"log-body\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n      </details>\n      <details data-ver=\"v6.767\">\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n      </details>\n      <details data-ver=\"v6.766\">\n",
    "        <div class=\"log-body\">手機直式對戰的手牌、備戰區和戰鬥場，卡圖一段時間還沒出來，會另外向備援來源抓圖，先好的先用；圖檔載回來卻顯示不出來時，也會換來源。點開詳情看過的卡，盤面上的那一格會直接用同一張圖。對戰開始後會先把自己牌組的小圖抓好。圖還沒出來時，格子裡會先顯示卡名。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.767</span> <b>積分賽開局有準備時間上限、社群賽回放不公開手牌和牌庫</b><br></summary>\n        <div class=\"log-body\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n      </details>\n      <details data-ver=\"v6.766\">\n"
   ],
   [
    "        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n",
    "        <summary><span class=\"ver-badge\">v6.742</span> <b>積分賽（天梯）正式開放入口</b><br>線上對戰大廳新增「🏆 積分賽」入口，登入後在開放時段即可排隊，與分數相近的玩家對戰。</summary>\n      </details>\n      <details data-ver=\"v6.740\">\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n        📚 這裡顯示<b>最近的更新內容</b>。更早的紀錄完整保留在 →\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n",
  "pairs": [
   [
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.740</span> <b>電腦對手強化（超級路卡利歐Z、多龍巴魯托火焰雞）、切換頁面不再抖動、開局音效修正</b><br>電腦使用超級路卡利歐Z與多龍巴魯托火焰雞兩副牌時打得更好；切換頁面時畫面不再跳動；開局的「遊戲開始」音效不再被擲硬幣聲蓋掉。</summary>\n        <div class=\"log-body\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n",
    "  <p class=\"sub\">首頁只顯示最近的更新；這裡列出每一版的更新重點（依版本由新到舊）。</p>\n<details>\n        <summary><span class=\"ver-badge\">v6.739</span> <b>手機帳號鈕連點可以關閉選單、牌組文字匯入對錯卡修正、新預組排在最上面</b><br>iPhone 連點帳號鈕不再關不掉；文字匯入不會把樂園度假地對成勝利之證；新上架的預組排在最上面。</summary>\n        <div class=\"log-body\"><ul><li>📱 iPhone 上重複點右下角的帳號鈕，選單會正常打開、關閉，不會關不掉。</li><li>🧾 牌組編輯器的文字匯入會比對卡名：「樂園度假地 M-P-J M-P」不再被對成同卡號的「勝利之證」；同一張卡有多個編號時，固定選同一個。</li><li>🆕 新上架的預設牌組排在清單最上面，預組清單的順序也可以由管理員調整。</li></ul></div>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.767\">積分賽開局時，輪到自己準備的玩家共有 3 分鐘，時間到還沒準備好就判負，換出場寶可夢不會重新計時。雙方都沒準備好超過 5 分鐘，這一場取消、不計分。開局時畫面上方會顯示剩餘時間。社群賽的回放改成只看得到公開的牌，手牌、牌庫和蓋著的獎賞卡不會顯示；參賽者看自己的比賽，仍看得到自己這一側的牌。</div>\n<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.766\">完成定級後，每場加減分改用同一個標準，不會再因為打的場數多而越加越少。贏同分的對手加 30 分，輸了扣 30 分。分差的影響也降低了，高分玩家贏低分玩家不會再只加幾分。定級賽維持原本的大幅加減。只影響之後的對局，已經打完的不重算。</div>\n<div class=\"log-body\" data-ver=\"v6.765\">這項規則由管理員決定何時開始，開始後會顯示在積分賽頁的「我的積分」。高分的玩家連續幾天沒打計分的對局，之後每天會扣分，最多扣到門檻；打完一場就不再扣。已經拿到的階級外框不受影響。太久沒打也可能暫時不列入排行榜，打完一場就會回到榜上。</div>\n"
   ],
   [
    "<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n",
    "<div class=\"log-body\" data-ver=\"v6.743\"><ul><li>網頁版頂端列與手機底部選單新增「積分賽」分頁。</li><li>我的積分：本季分數、階級、離下一階還差幾分、勝敗與最近 20 場紀錄；定級中會顯示定級進度。</li><li>排行榜：本季前 100 名（只列入已完成定級的玩家），每分鐘更新。</li><li>階級外框：依本季最高階級解鎖，可在名片設定裡選戴；管理員發給的外框仍優先顯示。</li><li>線上對戰大廳的積分賽卡片下方新增「我的積分・排行榜」連結。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.742\"><ul><li>🏆 積分賽入口移到線上對戰大廳（「自動配對」下方），登入後即可看到，不必再用特殊網址。</li><li>⏰ 只在開放時段可以排隊，其他時間會顯示下次開放的時間。</li><li>📊 每場結束會顯示分數變化；個人積分頁、排行榜與階級外框之後陸續推出。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.740\"><ul><li>🤖 電腦對手使用「超級路卡利歐Z／巨金怪」與「多龍巴魯托／火焰雞」時：能量只附到招式需要的數量、多的留給接力的寶可夢；進化、道具、支援者與換位的選擇更有計畫。其他牌組的電腦行為不變。</li><li>📄 切換到牌組編輯器、對戰、錦標賽等頁面時，不再在頁首短暫出現「正在更新預設牌組」而讓畫面跳一下；更新失敗時的提示改成浮在畫面下方。</li><li>🔊 開局時「遊戲開始」音效與擲硬幣音效可以同時聽到，不會再被蓋掉。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n     這個檔案不是給人直接開啟的片段：首頁只有在玩家展開較舊的條目時才 fetch 它，\n"
   ]
  ]
 },
 "src/routes/game/+page.svelte": {
  "marker": "function playingRoomLabel",
  "pairs": [
   [
    "  const lobbyRooms = $derived(openRooms.filter(r => r.status === 'lobby'));\n  const playingRooms = $derived(openRooms.filter(r => r.status === 'playing'));\n  // ⭐v6.780 只縮短配對房的列表標題，手動命名的房間保留原名。\n  function playingRoomLabel(room: Room): string {\n    if (room.autoMatch) {\n      if (room.roomName?.startsWith('🏆 積分賽：')) return '🏆 積分賽：' + room.roomId;\n      if (room.roomName?.startsWith('⚡ 自動配對：')) return '⚡ 自動配對：' + room.roomId;\n    }\n    return (room.roomName ?? room.hostName) + ' · ' + room.roomId;\n  }\n  /**\n   * v6.115 大廳「對戰中房間」的牌組原型名稱：roomId → { p1, p2 }。\n",
    "  const lobbyRooms = $derived(openRooms.filter(r => r.status === 'lobby'));\n  const playingRooms = $derived(openRooms.filter(r => r.status === 'playing'));\n  /**\n   * v6.115 大廳「對戰中房間」的牌組原型名稱：roomId → { p1, p2 }。\n"
   ],
   [
    "  /** 登出（回到匿名狀態） */\n  async function handleSignOut() {\n    const signOutUid = auth.currentUser?.uid;\n    if ($googleAuthBusy) return;\n    if (!(await uiConfirm('確定登出？登出後將以匿名模式繼續使用。', { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.715 視窗開著時可能已經在登入／登出中\n    // ⭐v6.780 確認視窗開啟期間另一分頁可能已換帳號，不能清掉新帳號的牌組。\n    if (!signOutUid || auth.currentUser?.uid !== signOutUid) return;\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { void uiAlert(iso.save.error); return; }\n",
    "  /** 登出（回到匿名狀態） */\n  async function handleSignOut() {\n    if ($googleAuthBusy) return;\n    if (!(await uiConfirm('確定登出？登出後將以匿名模式繼續使用。', { okText: '登出' }))) return;\n    if ($googleAuthBusy) return;   // ⭐v6.715 視窗開著時可能已經在登入／登出中\n    const iso = isolateCrossAccountLocalStorage(null);\n    if (!iso.save.ok) { void uiAlert(iso.save.error); return; }\n"
   ],
   [
    "              </select>\n            </label>\n            <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n              <button class=\"btn-primary tourn-join\" onclick={tPropose} disabled={tBusy || !tDeckObj || !tNickname.trim() || !tProposeName.trim()}>{tBusy ? '發起中…' : '📣 確認發起（你會自動報名）'}</button>\n              <button class=\"btn-secondary small\" onclick={() => { tProposeOpen = false; tError = ''; }} disabled={tBusy}>取消</button>\n            </div>\n",
    "              </select>\n            </label>\n            <label class=\"tourn-field\">你的牌組（需 60 張）\n              <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => pickMyDeck((e.target as HTMLSelectElement).value)} disabled={tBusy}>\n                <option value=\"\" disabled>— 請選擇牌組 —</option>\n                {#if decks.length > 0}<optgroup label=\"📁 我的牌組\">{#each decks as d}<option value={d.id}>{d.name}</option>{/each}</optgroup>{/if}\n                {#if PRESET_DECKS.length > 0}<optgroup label=\"🎴 內建預組\">{#each PRESET_DECKS as d}<option value={d.id}>{d.name}</option>{/each}</optgroup>{/if}\n              </select>\n            </label>\n            {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n            <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n            <div style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n              <button class=\"btn-primary tourn-join\" onclick={tPropose} disabled={tBusy || !tDeckId || !tNickname.trim() || !tProposeName.trim()}>{tBusy ? '發起中…' : '📣 確認發起（你會自動報名）'}</button>\n              <button class=\"btn-secondary small\" onclick={() => { tProposeOpen = false; tError = ''; }} disabled={tBusy}>取消</button>\n            </div>\n"
   ],
   [
    "              <div class=\"tourn-reg-form\">\n                <p class=\"tourn-field\">報名名稱：<b>{tNickname}</b></p>\n                <p class=\"tourn-field\">報名牌組：<b>{tDeckObj?.name ?? '尚未選擇牌組'}</b></p>\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n                  <button class=\"btn-primary tourn-join\" onclick={() => (lateJoin ? tLateJoin(ev._id) : tournEnroll(ev._id))} disabled={tBusy || !tDeckObj || !tNickname.trim()}>{tBusy ? (lateJoin ? '補報名中…' : '報名中…') : (lateJoin ? '✅ 確認補報名並直接報到' : '✅ 確認報名（鎖定名稱與牌組）')}</button>\n                  <button class=\"btn-secondary small\" onclick={() => { tRegFormEventId = ''; tError = ''; }} disabled={tBusy}>取消</button>\n                </div>\n",
    "              <div class=\"tourn-reg-form\">\n                <p class=\"tourn-field\">報名名稱：<b>{tNickname}</b></p>\n                <label class=\"tourn-field\">選擇牌組（需 60 張）\n                  <select class=\"deck-select\" bind:value={tDeckId} onchange={(e) => pickMyDeck((e.target as HTMLSelectElement).value)} disabled={tBusy}>\n                    <option value=\"\" disabled>— 請選擇牌組 —</option>\n                    {#if decks.length > 0}\n                      <optgroup label=\"📁 我的牌組\">{#each decks as d}<option value={d.id}>{d.name}</option>{/each}</optgroup>\n                    {/if}\n                    {#if PRESET_DECKS.length > 0}\n                      <optgroup label=\"🎴 內建預組\">{#each PRESET_DECKS as d}<option value={d.id}>{d.name}</option>{/each}</optgroup>\n                    {/if}\n                  </select>\n                </label>\n                {#if (tDeckIssues?.length ?? 0) > 0}<ul class=\"deck-issue-list\">{#each tDeckIssues ?? [] as iss}<li>{iss}</li>{/each}</ul>{/if}\n                <FirstPrefPicker options={FIRST_PREF_TOURN} value={tCoinPref} disabled={tBusy} onpick={(v) => { tCoinPref = v; }} />\n              <p class=\"tourn-coin-hint\">擲硬幣贏的話依此自動安排；輸的話由對手決定。</p>\n                <div class=\"tourn-reg-actions\" style=\"display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;\">\n                  <button class=\"btn-primary tourn-join\" onclick={() => (lateJoin ? tLateJoin(ev._id) : tournEnroll(ev._id))} disabled={tBusy || !tDeckId || !tNickname.trim()}>{tBusy ? (lateJoin ? '補報名中…' : '報名中…') : (lateJoin ? '✅ 確認補報名並直接報到' : '✅ 確認報名（鎖定名稱與牌組）')}</button>\n                  <button class=\"btn-secondary small\" onclick={() => { tRegFormEventId = ''; tError = ''; }} disabled={tBusy}>取消</button>\n                </div>\n"
   ],
   [
    "                         ⚠ 只有「對戰中」的房間有，且伺服器在開局放置階段不回（那時對手還看不到你的場面）。 -->\n                    {#if _arch?.p1 || _arch?.p2}<span class=\"be-r-s be-arch\">{_arch?.p1 || '？'} vs {_arch?.p2 || '？'}</span>{/if}\n                    <span class=\"be-r-s\">{playingRoomLabel(r)}{#if r.allowUndo}<span title=\"此房為練習模式\">{' · '}🎯 練習</span>{/if}</span>\n                  </div>\n                  <button class=\"btn-secondary\" onclick={() => joinFromHub(r.roomId)} disabled={hubLocked || !myName.trim()}>觀戰</button>\n",
    "                         ⚠ 只有「對戰中」的房間有，且伺服器在開局放置階段不回（那時對手還看不到你的場面）。 -->\n                    {#if _arch?.p1 || _arch?.p2}<span class=\"be-r-s be-arch\">{_arch?.p1 || '？'} vs {_arch?.p2 || '？'}</span>{/if}\n                    <span class=\"be-r-s\">{r.roomName ?? r.hostName} · {r.roomId}{#if r.allowUndo}<span title=\"此房為練習模式\">{' · '}🎯 練習</span>{/if}</span>\n                  </div>\n                  <button class=\"btn-secondary\" onclick={() => joinFromHub(r.roomId)} disabled={hubLocked || !myName.trim()}>觀戰</button>\n"
   ]
  ]
 },
 "src/lib/battle-entry/BattleHubCss.svelte": {
  "marker": "max-width: 100%; box-sizing: border-box;\n    padding: 2px 8px;",
  "pairs": [
   [
    "  :global(html:not([data-battle-view]) .be-r-t b) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; color: var(--ui-text); }\n  :global(html:not([data-battle-view]) .be-r-s) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--ui-text-muted); }\n  :global(html:not([data-battle-view]) .be-r-s.be-arch) {\n    align-self: flex-start; max-width: 100%; box-sizing: border-box;\n    padding: 2px 8px; border-radius: 6px; font-weight: 600;\n    background: var(--ui-accent-soft); color: var(--ui-text);\n  }\n  :global(html:not([data-battle-view]) body .lobby .be-rooms .or-prof-link) { color: inherit; font-weight: inherit; }\n  :global(html:not([data-battle-view]) body .be-hub .be-rooms > li > button) { flex: none; min-width: 60px; min-height: 44px; margin: 0; padding: 6px 14px; font-size: 15px; font-weight: 700; }\n",
    "  :global(html:not([data-battle-view]) .be-r-t b) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; color: var(--ui-text); }\n  :global(html:not([data-battle-view]) .be-r-s) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: var(--ui-text-muted); }\n  :global(html:not([data-battle-view]) .be-r-s.be-arch) { color: var(--ui-text); }\n  :global(html:not([data-battle-view]) body .lobby .be-rooms .or-prof-link) { color: inherit; font-weight: inherit; }\n  :global(html:not([data-battle-view]) body .be-hub .be-rooms > li > button) { flex: none; min-width: 60px; min-height: 44px; margin: 0; padding: 6px 14px; font-size: 15px; font-weight: 700; }\n"
   ]
  ]
 }
};

export function revertV6780IfPresent(path, source) {
  const edit = V6780_EDITS[path];
  let text = revertV6781IfPresent(path, normEol(source));
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6780 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
