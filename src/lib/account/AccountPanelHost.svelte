<script lang="ts">
  /**
   * ⭐v6.733 帳號面板（名片／好友／通知）的顯示位置：網頁版從右側滑出，手機整頁蓋上、左上 ← 回原頁面。
   *   （⭐v6.750 名片例外：頁面沒註冊時用共用的 MyProfilePanel，任何一頁都就地打開）
   *   面板內容是頁面註冊進來的 snippet（狀態、請求都還在頁面裡）⇒ 打開面板不換頁，在等待室裡打開也不會離開房間。
   * 另外兩件全站只需要做一次的事也放這裡（layout 只掛一份）：
   *   ① 頁面登入狀態 → 寫本機存檔（帳號圖示用，零伺服器請求）
   *   ② 從別頁導過來的 ?acct=…：等這頁註冊好之後打開對應的面板或流程，然後把參數從網址拿掉
   */
  import { untrack } from 'svelte';
  import { afterNavigate, replaceState } from '$app/navigation';
  // ⭐v6.736 用 body:false 模式（不鎖 body，iOS Safari 才不會整頁往上跳）；開著時底部選單（.sbn）與頂端列（.stb，iPad 橫向會露出來）上的拖曳也擋
  import { pageScrollLock } from '$lib/page-scroll-lock';
  import { isChunkLoadError } from '$lib/sw-policy';
  import {
    accountPage, accountPanel, writeAccountCache, maskEmail, parseAcctIntent, takeAccountSignOut,
    accountCache, acctView, acctMenuAction, acctIntentAction, acctIntentFromLocation, accountMenuRequest, type AcctPanel, type AcctIntent,
  } from './account-store';

  let { base }: { base: string } = $props();

  const reg = $derived($accountPage);
  const panel = $derived($accountPanel);
  // ⭐v6.750 這一頁沒有自己的名片面板（首頁、卡牌、牌組、積分賽…）⇒ 用共用的 MyProfilePanel（動態載入，按了才下載）。
  //   在「打開的那一刻」決定並維持到關閉：頁面稍後才註冊面板時不換元件，填到一半的內容不會不見。
  let shared = $state(false);
  let MyProfile = $state<any>(null);
  let myProfileErr = $state<'' | 'net' | 'stale'>('');
  function loadMyProfile() {
    myProfileErr = '';
    import('$lib/profile/MyProfilePanel.svelte').then((m) => { MyProfile = m.default; })
      // 網站剛更新過、這個分頁還是舊版 ⇒ 程式檔已經不在，重試也沒用，要整頁重新整理
      .catch((e) => { myProfileErr = navigator.onLine && isChunkLoadError(String(e?.message ?? e)) ? 'stale' : 'net'; });
  }
  $effect(() => {
    const p = panel;
    untrack(() => { shared = p === 'profile' && !reg?.panels?.profile; if (shared && !MyProfile) loadMyProfile(); });
  });
  const sharedOn = $derived(panel === 'profile' && shared && !reg?.navBlocked && acctView(reg, $accountCache).loggedIn);
  const content = $derived(panel && !shared && reg?.panels?.[panel] ? reg.panels[panel] : null);
  const TITLES: Record<AcctPanel, string> = { profile: '🪪 名片', friends: '👥 好友', notify: '🔔 通知' };

  // 面板開著、但這頁已經不提供它（例：進了牌桌、登出）⇒ 收起
  $effect(() => { if (panel && !content && !sharedOn) accountPanel.set(null); });

  // ① 登入狀態 → 本機存檔（還在初始化時不寫，避免把頭像清掉又寫回來）
  $effect(() => {
    const r = reg;
    if (!r || !r.ready) return;
    writeAccountCache({ uid: r.uid, anon: r.anonymous, email: r.anonymous ? '' : maskEmail(r.email), pw: !r.anonymous && r.hasPassword === true });
  });

  function close() { accountPanel.set(null); }
  function switchTo(p: AcctPanel) {
    const a = acctMenuAction(reg, p);
    if (a.kind === 'panel') accountPanel.set(a.panel);
    else if (a.kind === 'nav' && typeof location !== 'undefined') location.assign(base + a.href);
  }
  $effect(() => {
    if (!panel) return;
    // 面板上面另外開著站內視窗（確認視窗、名片視窗…）時，Esc 只關那個視窗，不連面板一起關
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (document.querySelector('.ui-dialog, [role="alertdialog"], [aria-modal="true"]')) return;
      close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // ② ?acct=…（白名單見 parseAcctIntent）
  //   ⭐（審查 P3-1／P3-2）用 afterNavigate：第一次進頁（type 'enter'）才讀參數，這時路由已經就緒，可以安全地 replaceState；
  //     之後站內換頁 ⇒ 丟掉還沒執行的 intent（不可以帶到下一頁才執行，例如在錯的頁面跳出登出確認），也收起帳號面板。
  let pending = $state<AcctIntent | null>(null);
  let signOutUid: string | null = null;
  afterNavigate((nav) => {
    signOutUid = takeAccountSignOut();
    if (nav.type !== 'enter') { pending = null; accountPanel.set(null); return; }
    if (!parseAcctIntent(location.search)) return;
    // ⭐v6.734（sol 審查 P1）不管有沒有效都先從網址拿掉；只在自己的目的頁才收下（/tournament?acct=signout 之類一律忽略）
    pending = acctIntentFromLocation(location.search, location.pathname, base);
    // 先從網址拿掉（重新整理不會再觸發一次）。⚠ 用 SvelteKit 的 replaceState（直接呼叫 history.replaceState 會跟路由打架）
    try { const u = new URL(location.href); u.searchParams.delete('acct'); replaceState(u.pathname + u.search + u.hash, {}); } catch { /* ignore */ }
  });
  $effect(() => {
    const it = pending;
    if (!it) return;
    const a = acctIntentAction(reg, it);   // 判準唯一一份在 account-store
    if (a.kind === 'wait') return;
    pending = null;
    if (a.kind === 'panel') accountPanel.set(a.panel);
    // 只有站內點擊且仍是同一個帳號才交給頁面原本的確認流程。
    else if (a.kind === 'menu') {
      if (signOutUid && signOutUid === reg?.uid && reg.onSignOut) untrack(() => reg.onSignOut?.());
      else accountMenuRequest.update((n) => n + 1);
    }
    // 頁面的流程函式讀到的狀態不可以變成這個 effect 的依賴
    else if (a.kind === 'call') untrack(() => a.fn());
  });
  // 等太久就放棄（例：這頁的名片入口一直沒開放）
  $effect(() => {
    if (!pending) return;
    const t = setTimeout(() => { pending = null; }, 20000);
    return () => clearTimeout(t);
  });
</script>

{#if panel && (content || sharedOn)}
  <div class="aph-wrap" use:pageScrollLock={{ body: false, alsoBlock: '.sbn, .stb' }}>
  <button class="aph-dim" data-scroll-outside type="button" tabindex="-1" aria-label="關閉帳號面板" onclick={close}></button>
  <section class="aph" class:aph-top={sharedOn} role="dialog" aria-modal="false" aria-label={TITLES[panel]}>
    <header class="aph-head">
      <button class="aph-back" type="button" onclick={close} aria-label="回到原頁面">←</button>
      <b class="aph-title">{TITLES[panel]}</b>
      <nav class="aph-tabs" aria-label="帳號面板">
        <!-- ⚠ 逐顆寫出、不用 each 區塊：本元件在 layout（每一頁的第一批載入），理由同 SiteTopBar 的註解 -->
        <button type="button" class="aph-tab" class:on={panel === 'profile'} aria-current={panel === 'profile' ? 'page' : undefined} onclick={() => switchTo('profile')}>{TITLES.profile}</button>
        <button type="button" class="aph-tab" class:on={panel === 'friends'} aria-current={panel === 'friends' ? 'page' : undefined} onclick={() => switchTo('friends')}>{TITLES.friends}</button>
        <button type="button" class="aph-tab" class:on={panel === 'notify'} aria-current={panel === 'notify' ? 'page' : undefined} onclick={() => switchTo('notify')}>{TITLES.notify}</button>
      </nav>
      <button class="aph-x" type="button" onclick={close} aria-label="關閉">✕</button>
    </header>
    <div class="aph-body">
      {#if content}{@render content()}
      {:else if MyProfile}<MyProfile />
      {:else if myProfileErr}<p class="aph-note">{myProfileErr === 'stale' ? '網站可能剛更新，重新整理頁面後就能打開名片。' : '名片暫時打不開，請檢查網路後再試一次。'}</p>
        <button class="aph-retry" type="button" onclick={() => { if (myProfileErr === 'stale') location.reload(); else loadMyProfile(); }}>{myProfileErr === 'stale' ? '重新整理' : '再試一次'}</button>
      {:else}<p class="aph-note">讀取中…</p>{/if}
    </div>
  </section>
  </div>
{/if}

<style>
  .aph-dim { position: fixed; inset: 0; z-index: 44; background: rgba(0, 0, 0, .28); border: 0; padding: 0; margin: 0; cursor: default; touch-action: none; }
  .aph { position: fixed; z-index: 45; display: flex; flex-direction: column; background: var(--ui-bg, #f3f6f4); color: var(--ui-text, #1d2b22);
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }
  /* ⭐v6.736 遮罩與頁首都捲不動：touch-action:none 兜底（iOS 快速起手時 JS 擋板可能來不及） */
  .aph-head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid var(--ui-border, #d5ddd8);
    background: var(--ui-bg-elev, #fff); flex: none; touch-action: none; }
  .aph-title { font-size: 16px; }
  .aph-back, .aph-x { border: 0; background: none; color: inherit; font: inherit; font-size: 20px; cursor: pointer; padding: 4px 8px; border-radius: 8px; }
  .aph-back:hover, .aph-x:hover { background: var(--ui-bg-sunken, #eef1ee); }
  .aph-tabs { display: flex; gap: 2px; }
  .aph-tab { border: 0; background: none; color: inherit; font: inherit; font-size: 14px; padding: 8px 12px; cursor: pointer; border-bottom: 3px solid transparent; }
  .aph-tab.on { border-bottom-color: var(--ui-accent, #22684a); color: var(--ui-accent, #22684a); font-weight: 700; }
  .aph-body { flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; padding: 12px 14px 20px; }
  /* ⭐v6.750 共用名片面板會開在任何一頁 ⇒ 要高過各頁自己的浮動元素（單卡頁 ✕ 50、私訊 60、牌組公布欄 60～70、牌組與卡牌頁 100～200），否則按到的是頁面的鈕。
     仍低於找到對手 9000、站內確認視窗。頁面自己的面板維持 45（對戰頁的私訊視窗要能疊在好友面板上）。 */
  .aph.aph-top { z-index: 1001; }
  .aph-note { margin: 16px 4px; font-size: 14px; color: var(--ui-text-muted, #5b6b62); }
  .aph-retry { min-height: 40px; padding: 8px 16px; border-radius: 8px; border: 1px solid var(--ui-border, #d5ddd8); background: var(--ui-bg-elev, #fff); color: inherit; font: inherit; cursor: pointer; }
  /* 網頁版：右側面板（頂端列下方），有分頁、✕ 關閉 */
  @media (min-width: 1024px) {
    .aph { top: calc(var(--safe-top, 0px) + 58px); right: 0; bottom: 0; width: min(460px, 100vw); box-shadow: -10px 0 30px rgba(0, 0, 0, .18);
      border-left: 1px solid var(--ui-border, #d5ddd8); }
    .aph-back, .aph-title { display: none; }
    .aph-x { margin-left: auto; }
  }
  /* 手機／平板：整頁蓋上（保留底部選單），左上 ← 回原頁面 */
  @media (max-width: 1023px) {
    .aph-dim { display: none; }
    .aph { left: 0; right: 0; top: 0; bottom: calc(56px + var(--safe-bottom, 0px)); padding-top: var(--safe-top, 0px); }
    .aph-tabs, .aph-x { display: none; }
  }
  /* 牌桌畫面一律不顯示（頁面也會在進牌桌時收起面板） */
  :global(html[data-battle-view]) .aph, :global(html[data-battle-view]) .aph-dim { display: none; }
</style>
