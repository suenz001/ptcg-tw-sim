<script lang="ts">
  /**
   * ⭐v6.733 全站帳號區塊（站長 2026-12-18 定案的版面）。
   *   variant='top'    ：網頁版頂端列最右邊的「頭像＋名字」按鈕，點開是下拉選單。
   *   variant='bottom' ：手機底部選單最右邊的分頁（取代原本的「深色」），點開由下往上滑出帳號面板；
   *                      深色主題開關收進這個面板。
   * 按下去呼叫的流程一律是頁面註冊進來的那一支（見 account-store.ts 的說明）；頁面沒有提供的功能 ⇒ 導到有那個功能的頁面。
   * ⚠ 本元件由 layout 靜態載入：頭像元件、Google 按鈕都用動態 import（不讓 profile-api／firebase 進到每一頁的第一批載入）。
   */
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import {
    accountPage, accountPanel, accountCache, accountInitial,
    acctMenuAction, acctView, accountMenuRequest, markAccountSignOut, type AcctIntent,
  } from './account-store';
  import { runHardRefresh, type UiTheme } from '$lib/site-theme';
  import { VERSION } from '$lib/version';
  // ⭐v6.736 手機選單開著時背景不捲動：用 body:false 模式（不把 body 改成 position:fixed，否則 iOS Safari 整頁連同選單往上跳）
  import { pageScrollLock } from '$lib/page-scroll-lock';

  let { variant, base, theme = 'light', ontoggle = undefined }: {
    variant: 'top' | 'bottom';
    base: string;
    theme?: UiTheme;
    ontoggle?: () => void;
  } = $props();

  const reg = $derived($accountPage);
  // 顯示什麼：唯一判準在 account-store 的 acctView（含「登入狀態還沒還原時先用本機存檔」，不會閃成「登入」）
  const v = $derived(acctView(reg, $accountCache));
  const loggedIn = $derived(v.loggedIn);
  const name = $derived(v.name);
  const email = $derived(v.email);
  const avatar = $derived(v.avatar);
  const frame = $derived(v.frame);

  // 同步狀態（文字與舊 AccountBar 相同）
  const unsaved = $derived(reg?.unsaved ?? 0);
  const syncStatus = $derived(reg?.syncStatus ?? null);
  const syncLabel = $derived(
    unsaved > 0 ? `📝 未存檔 (${unsaved})`
      : syncStatus === 'syncing' ? '⏳ 同步中'
      : syncStatus === 'synced' ? '☁️ 已同步'
      : syncStatus === 'error' ? '⚠️ 離線'
      // ⭐v6.734（sol 審查 P3-3）與舊 AccountBar 相同：有同步狀態的頁面（牌組、休閒對戰）沒登入雲端時顯示「⬜ 本機」；
      //   錦標賽與沒註冊的頁面 syncStatus 是 null ⇒ 不顯示
      : syncStatus != null ? '⬜ 本機'
      : ''
  );
  const syncTitle = $derived(syncStatus === 'error' ? (reg?.syncError ?? '雲端連線失敗') : (unsaved > 0 ? `有 ${unsaved} 個牌組未存檔（按 💾 存檔 推到雲端）` : ''));

  // ⭐（審查 P2-1）預先產生的 HTML 不知道登入狀態 ⇒ 掛載前只佔位、不畫「登入」
  let mounted = $state(false);
  onMount(() => { mounted = true; });

  // ── 頭像元件（動態載入；⭐審查 P3-7 只有「已登入且有名片頭像」才載，匿名訪客不多下載）──
  let Avatar = $state<any>(null);
  let GoogleBtn = $state<any>(null);
  let fallbackUser = $state.raw<import('firebase/auth').User | null>(null);
  let googleFailed = $state(false);
  let googleAttempt = $state(0);
  const googleAllowed = $derived(loggedIn && (!reg || !!reg.onGoogleComplete));
  const googleUser = $derived(reg ? reg.googleUser : fallbackUser);

  // ⭐v6.780 選單開著時也能等到登入還原。已註冊的頁面只採用頁面自己的資料。
  $effect(() => {
    const uid = reg ? reg.uid : $accountCache?.uid;
    const registered = !!reg;
    const ready = !reg || (reg.ready && !!reg.googleUser);
    if (!open || !googleAllowed || !ready || !uid) return;
    void googleAttempt;
    let cancelled = false;
    googleFailed = false;
    fallbackUser = null;
    async function loadGoogle() {
      if (!registered) {
        const { auth } = await import('$lib/firebase');
        await auth.authStateReady();
        if (cancelled) return;
        const user = auth.currentUser;
        if (!user || user.isAnonymous || user.uid !== uid) throw new Error('登入狀態已變更');
        fallbackUser = user;
      }
      if (!GoogleBtn) {
        const module = await import('$lib/auth/GoogleAuthButton.svelte');
        if (!cancelled) GoogleBtn = module.default;
      }
    }
    void loadGoogle().catch(() => { if (!cancelled) googleFailed = true; });
    return () => { cancelled = true; fallbackUser = null; googleFailed = false; };
  });
  $effect(() => {
    if (!loggedIn || !avatar || Avatar) return;
    let cancelled = false;
    const load = () => { if (!cancelled) import('$lib/profile/AvatarCircle.svelte').then((m) => { Avatar = m.default; }).catch(() => {}); };
    const ric = (globalThis as any).requestIdleCallback as ((cb: () => void, o?: object) => number) | undefined;
    if (ric) ric(load, { timeout: 3000 }); else setTimeout(load, 800);
    return () => { cancelled = true; };
  });

  // ── 選單開關 ──
  let open = $state(false);
  let rootEl = $state<HTMLElement | null>(null);
  let menuEl = $state<HTMLElement | null>(null);
  /** 這一份（網頁版頂端列／手機底部選單）目前是不是看得到的那一份：斷點與 layout 的 1024px 一致 */
  function isMyBreakpoint(): boolean {
    try { return window.matchMedia('(min-width: 1024px)').matches === (variant === 'top'); } catch { return variant === 'top'; }
  }
  // ⭐v6.734 ?acct=signout：只打開選單（看得到的那一份），讓玩家自己按「登出」
  let _menuReqSeen = -1;
  $effect(() => {
    const n = $accountMenuRequest;
    if (_menuReqSeen < 0) { _menuReqSeen = n; return; }   // 掛載當下的值不算請求
    if (n === _menuReqSeen) return;
    _menuReqSeen = n;
    if (isMyBreakpoint() && !document.documentElement.hasAttribute('data-battle-view')) { accountPanel.set(null); open = true; }
  });
  // ⭐v6.734（sol 審查 P2-1）選單的生命週期：換頁、進牌桌畫面、網頁版／手機版互換 ⇒ 一律收起
  //   （手機選單在 body 底下且鎖背景捲動，收起＝元件卸載＝遮罩移除、捲動鎖解除）
  afterNavigate(() => { open = false; });
  $effect(() => {
    if (!open) return;
    const html = document.documentElement;
    const check = () => { if (html.hasAttribute('data-battle-view') || !isMyBreakpoint()) open = false; };
    check();
    const mo = new MutationObserver(check);
    mo.observe(html, { attributes: true, attributeFilter: ['data-battle-view'] });
    let mq: MediaQueryList | null = null;
    try { mq = window.matchMedia('(min-width: 1024px)'); mq.addEventListener('change', check); } catch { /* 舊瀏覽器 */ }
    window.addEventListener('resize', check);
    return () => { mo.disconnect(); mq?.removeEventListener('change', check); window.removeEventListener('resize', check); };
  });
  function toggleMenu() {
    open = !open;
    if (open) {
      // ⭐（審查 P2-3）手機上帳號面板開著時按帳號分頁：先收起面板，選單才不會被面板蓋住
      accountPanel.set(null);
    }
  }
  function closeMenu() { open = false; }
  // ⭐v6.751（玩家建議）手機沒有頂端列 ⇒ 更新版本放在每一頁都有的帳號選單
  function refresh() { open = false; runHardRefresh(); }
  $effect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node | null;
      if (t && ((rootEl && rootEl.contains(t)) || (menuEl && menuEl.contains(t)))) return;
      // ⭐v6.739（站長 iPhone 回報：重複按帳號鈕關不掉）：手機選單的遮罩蓋住整個畫面（含底部帳號鈕），
      //   以前在 pointerdown 就收起 ⇒ 遮罩當場消失，iOS Safari 接著送出的 click 落到遮罩底下的帳號鈕 ⇒ 又打開了。
      //   遮罩改由它自己的 click（onclick={closeMenu}）收起：click 發生時遮罩還在，點擊不會穿透到帳號鈕。
      if (t instanceof Element && t.closest('.sa-dim')) return;
      // Google 連結的確認視窗、站內確認視窗（位於選單外）裡的點擊不收起選單
      if (t instanceof Element && t.closest('[role="dialog"], [role="alertdialog"], .ui-dialog')) return;
      open = false;
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') open = false; };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown, true); document.removeEventListener('keydown', onKey); };
  });

  /** ⭐（審查 P2-3）手機的選單與遮罩搬到 body 底下：不被底部選單（z40）的疊層困住，也不會被頁面上的浮動元素蓋住 */
  function toBody(node: HTMLElement) {
    if (typeof document === 'undefined') return {};
    document.body.appendChild(node);
    return { destroy() { node.remove(); } };
  }

  // ── 按下選單項目：判準唯一一份在 account-store 的 acctMenuAction（這裡只負責執行）──
  function run(intent: AcctIntent) {
    const a = acctMenuAction(reg, intent);
    open = false;
    if (a.kind === 'panel') accountPanel.set(a.panel);
    else if (a.kind === 'call') a.fn();
    else if (a.kind === 'nav' && typeof location !== 'undefined') {
      const target = base + a.href;
      // 已經在目的頁（例：在 /friends 按「好友」）⇒ 不重新載入
      const noSlash = (x: string) => x.replace(/\/+$/, '') || '/';   // （複審 P3-B）結尾斜線不影響同頁判斷
      if (noSlash(target.split('?')[0]) === noSlash(location.pathname) && !a.href.includes('?')) return;
      if (intent === 'signout') markAccountSignOut($accountCache?.uid ?? '');
      try { location.assign(target); }
      catch (e) {
        if (intent === 'signout') markAccountSignOut('');
        throw e;
      }
    }
  }
  const busy = $derived(!!reg?.busy);
</script>

{#snippet menuBody()}
  {#if variant === 'bottom'}<div class="sa-grab" aria-hidden="true"></div>{/if}
  <div class="sa-head">
    {#if loggedIn}
      <span class="sa-av sa-av-l" aria-hidden="true">
        {#if Avatar && avatar}<Avatar {avatar} {frame} name={name} size={44} />{:else}<span class="sa-init sa-init-l">{accountInitial(name, email)}</span>{/if}
      </span>
      <div class="sa-head-t">
        <b>{name}</b>
        {#if email}<small class="sa-mut">{email}</small>{/if}
        {#if syncLabel}<small class="sa-sync sync-{unsaved > 0 ? 'unsaved' : syncStatus}" title={syncTitle}>{syncLabel}</small>{/if}
      </div>
    {:else}
      <div class="sa-head-t">
        <b>👤 {v.anonAccount ? '匿名' : '尚未登入'}</b>
        <small class="sa-mut">目前資料只存在這個瀏覽器；登入或建立帳號後可跨裝置同步。</small>
      </div>
    {/if}
  </div>
  {#if loggedIn}
    {#if v.showProfile}<button class="sa-item" role="menuitem" type="button" onclick={() => run('profile')}>🪪 我的名片</button>{/if}
    {#if v.showFriends}<button class="sa-item" role="menuitem" type="button" onclick={() => run('friends')}>👥 好友</button>{/if}
    {#if v.showNotify}<button class="sa-item" role="menuitem" type="button" onclick={() => run('notify')}>🔔 通知設定</button>{/if}
  {:else if v.showLogin}
    <button class="sa-item sa-primary" role="menuitem" type="button" onclick={() => run('login')} disabled={busy}>🔐 登入／建立帳號</button>
  {/if}
  {#if variant === 'bottom' && ontoggle}
    <button class="sa-item" role="menuitemcheckbox" aria-checked={theme === 'dark'} type="button" onclick={ontoggle}>
      {theme === 'dark' ? '☀️ 淺色主題' : '🌙 深色主題'}<span class="sa-sw" class:on={theme === 'dark'} aria-hidden="true"></span>
    </button>
  {/if}
  {#if variant === 'bottom'}<button class="sa-item" role="menuitem" type="button" onclick={refresh}>🔄 更新到最新版本<small class="sa-ver">目前 v{VERSION}</small></button>{/if}
  {#if loggedIn}
    {#if v.showPassword}<button class="sa-item" role="menuitem" type="button" onclick={() => run('password')} disabled={busy}>🔑 更改密碼</button>{/if}
    {#if googleAllowed}
      <div class="sa-google">
        {#if googleFailed}
          <button type="button" class="sa-item" onclick={() => { googleAttempt++; }}>Google 讀取失敗，重試</button>
        {:else if GoogleBtn && googleUser && (!reg || reg.ready)}
          <GoogleBtn user={googleUser} linkOnly disabled={busy} oncomplete={reg?.onGoogleComplete} />
        {:else}
          <span role="status">Google 讀取中…</span>
        {/if}
      </div>
    {/if}
    {#if v.showSignOut}<button class="sa-item sa-out" role="menuitem" type="button" onclick={() => run('signout')} disabled={busy}>🚪 登出</button>{/if}
  {/if}
{/snippet}

<div class="sa sa-{variant}" bind:this={rootEl}>
  {#if variant === 'top'}
    <button class="sa-chip" class:sa-pending={!mounted} type="button" onclick={toggleMenu} aria-haspopup="menu" aria-expanded={open}
      title={loggedIn ? '帳號選單' : '登入或建立帳號'}>
      {#if !mounted}
        <span class="sa-init" aria-hidden="true"></span>
      {:else if loggedIn}
        <span class="sa-av" aria-hidden="true">
          {#if Avatar && avatar}<Avatar {avatar} {frame} name={name} size={30} />{:else}<span class="sa-init">{accountInitial(name, email)}</span>{/if}
        </span>
        <span class="sa-who"><b class="sa-name">{name}</b>{#if syncLabel}<small class="sa-sync sync-{unsaved > 0 ? 'unsaved' : syncStatus}" title={syncTitle}>{syncLabel}</small>{/if}</span>
        <span class="sa-caret" aria-hidden="true">▾</span>
      {:else}
        <span class="sa-login">👤 登入／建立帳號</span>
      {/if}
    </button>
    {#if open}
      <div class="sa-menu" role="menu" aria-label="帳號" bind:this={menuEl}>{@render menuBody()}</div>
    {/if}
  {:else}
    <button class="sbn-link sa-tab" class:active={open} type="button" onclick={toggleMenu} aria-haspopup="menu" aria-expanded={open}
      aria-label={loggedIn ? '帳號' : '登入'}>
      <span class="sbn-ico sa-tab-ico" aria-hidden="true">
        {#if !mounted}<span class="sa-init sa-init-s sa-pending"></span>
        {:else if loggedIn}
          {#if Avatar && avatar}<Avatar {avatar} {frame} name={name} size={24} />{:else}<span class="sa-init sa-init-s">{accountInitial(name, email)}</span>{/if}
        {:else}👤{/if}
      </span>
      <span class="sbn-lb sa-tab-lb">{!mounted ? '帳號' : loggedIn ? name : '登入'}</span>
    </button>
    {#if open}
      <div class="sa-portal" use:toBody use:pageScrollLock={{ body: false }}>
        <button class="sa-dim" data-scroll-outside type="button" tabindex="-1" aria-label="關閉帳號選單" onclick={closeMenu}></button>
        <div class="sa-menu sa-sheet" role="menu" aria-label="帳號" bind:this={menuEl}>{@render menuBody()}</div>
      </div>
    {/if}
  {/if}
</div>

<style>
  .sa { position: relative; display: flex; align-items: center; }
  .sa-bottom { flex: 1 1 0; min-width: 0; align-self: stretch; }
  /* ── 網頁版按鈕 ── */
  .sa-chip { display: flex; align-items: center; gap: 8px; max-width: 220px; padding: 3px 10px 3px 4px; border-radius: 22px;
    border: 1px solid var(--ui-topbar-border, #c9d3cc); background: var(--ui-bg-elev, #fff); color: var(--ui-topbar-text, #1d2b22);
    font: inherit; font-size: 13px; cursor: pointer; line-height: 1.2; }
  .sa-chip:hover { background: var(--ui-topbar-hover, #eef1ee); }
  .sa-who { display: flex; flex-direction: column; min-width: 0; text-align: left; }
  .sa-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px; }
  .sa-caret { font-size: 10px; opacity: .7; }
  .sa-login { padding: 4px 6px; font-weight: 700; color: var(--ui-accent, #22684a); white-space: nowrap; }
  .sa-av { display: inline-flex; flex: none; }
  .sa-init { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: var(--ui-accent, #22684a);
    color: var(--ui-accent-contrast, #fff); font-weight: 700; font-size: 14px; }
  .sa-init-s { width: 24px; height: 24px; font-size: 12px; }
  .sa-init-l { width: 44px; height: 44px; font-size: 18px; }
  .sa-pending { visibility: hidden; }
  .sa-sync { font-size: 11px; font-weight: 600; white-space: nowrap; }
  .sa-sync.sync-synced { color: #1d7a3f; }
  .sa-sync.sync-syncing { color: var(--ui-text-muted, #5b6472); }
  .sa-sync.sync-error, .sa-sync.sync-unsaved { color: #b45309; }
  /* ── 選單（網頁版：下拉；手機：由下往上的面板）── */
  .sa-menu { position: absolute; right: 0; top: calc(100% + 8px); width: 280px; z-index: 60; padding: 10px;
    background: var(--ui-bg-elev, #fff); color: var(--ui-text, #1d2b22); border: 1px solid var(--ui-border, #c9d3cc);
    border-radius: 14px; box-shadow: 0 12px 32px rgba(0, 0, 0, .22); font-size: 14px; text-align: left;
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; line-height: 1.35; }
  .sa-head { display: flex; gap: 10px; align-items: center; padding: 4px 4px 10px; margin-bottom: 4px; border-bottom: 1px solid var(--ui-border, #e3e8e4); }
  .sa-head-t { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
  .sa-head-t b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sa-mut { color: var(--ui-text-muted, #5b6472); font-size: 12px; overflow-wrap: anywhere; }
  .sa-item { display: flex; align-items: center; width: 100%; padding: 10px 8px; border: 0; border-radius: 8px; background: none;
    color: inherit; font: inherit; font-size: 14px; text-align: left; cursor: pointer; }
  .sa-item:hover:not(:disabled) { background: var(--ui-bg-sunken, #f2f4f2); }
  .sa-item:disabled { opacity: .55; cursor: default; }
  .sa-ver { margin-left: auto; color: var(--ui-text-muted, #5b6472); font-size: 12px; }
  .sa-primary { color: var(--ui-accent, #22684a); font-weight: 700; }
  .sa-out { color: var(--ui-danger, #b3261e); }
  .sa-google { box-sizing: border-box; height: 80px; padding: 4px 8px; display: grid; align-items: center; overflow-y: auto; }
  .sa-google > span { font-size: 14px; color: var(--ui-text-muted); }
  .sa-sw { margin-left: auto; width: 34px; height: 20px; border-radius: 10px; background: #c3cbc6; position: relative; flex: none; }
  .sa-sw::after { content: ''; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; }
  .sa-sw.on { background: var(--ui-accent, #22684a); }
  .sa-sw.on::after { left: 16px; }
  .sa-grab { width: 40px; height: 4px; border-radius: 2px; background: var(--ui-border, #ccd); margin: 0 auto 10px; }
  /* ── 手機分頁（外觀沿用 SiteBottomNav 的 .sbn-link）── */
  .sa-tab { width: 100%; height: 100%; background: none; border: 0; padding: 0; font-family: inherit; cursor: pointer;
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    color: #5b6472; font-size: 11px; line-height: 1.2; -webkit-tap-highlight-color: transparent; }
  :global(html[data-theme='dark']) .sa-tab { color: #a9bdb0; }
  .sa-tab.active { color: #1d4ed8; font-weight: 700; }
  :global(html[data-theme='dark']) .sa-tab.active { color: #7ee2a8; }
  .sa-tab-ico { display: inline-flex; height: 24px; align-items: center; font-size: 20px; line-height: 1; }
  .sa-tab-lb { max-width: 100%; padding: 0 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  /* 手機選單在 body 底下（toBody）：高於帳號面板（45）、低於各頁彈出視窗（≥100） */
  .sa-dim { position: fixed; inset: 0; z-index: 61; background: rgba(0, 0, 0, .35); border: 0; padding: 0; margin: 0; cursor: default; touch-action: none; }
  .sa-sheet { position: fixed; left: 0; right: 0; top: auto; width: auto; z-index: 62; overscroll-behavior: contain;
    bottom: calc(56px + var(--safe-bottom, 0px)); border-radius: 18px 18px 0 0; padding: 10px 16px 8px;
    max-height: calc(100dvh - 56px - var(--safe-bottom, 0px) - var(--safe-top, 0px) - 12px); overflow-y: auto; }
</style>
