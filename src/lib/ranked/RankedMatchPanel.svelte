<script lang="ts">
  // ⭐v6.747 積分賽頁的配對卡片（站長 2026-12-22 確認版面）：選牌組 → 搜尋中 → 找到對手，都在積分賽頁；雙方都接受才換到對戰頁。
  //   流程與交接說明在 ranked-match-client.ts。配對請求只有按下「開始配對」之後才有（搜尋中 3 秒一次、找到對手後 1 秒一次，與大廳自動配對同一份節奏）；
  //   內建預組清單只在可以配對時才讀；自己的牌組見下面 pullDecks。
  import { onMount, onDestroy, untrack } from 'svelte';
  import { get } from 'svelte/store';
  import { base } from '$app/paths';
  import { goto, preloadCode } from '$app/navigation';
  import type { Deck } from '$lib/decks/types';
  import PresetCatalog from '$lib/decks/PresetCatalog.svelte';
  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';
  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';
  import { casualMatchJoin, casualMatchPoll, casualMatchAccept, casualMatchLeave, casualMatchPollMs } from '$lib/casual-match/match-api';
  import { createRankedMatcher, saveRankedHandoff, takeRankedNotice, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';
  import { rankedTierClass, rankedTimeText } from './ranked-view';
  import type { RankedStatus } from './ranked-api';
  import { accountMenuRequest } from '$lib/account/account-store';
  import { evaluateVersionGate, readMinVersionPayload } from '$lib/version-gate';
  import { hardRefreshNow } from '$lib/hard-refresh';
  import { VERSION } from '$lib/version';
  import { playSfx } from '$lib/audio/sfx';
  import { loadAudioPrefs } from '$lib/audio/settings';
  import { LS_BATTLE_NAME, savedNick } from '$lib/account/account-store';

  // uid：登入的帳號（沒登入／匿名 ⇒ 空字串）；onrecheck：只重讀狀態（開放時間到了）
  let { status, uid, onrecheck }: { status: RankedStatus; uid: string; onrecheck: () => Promise<void> } = $props();
  const usable = $derived(!!uid && !!status.season && status.open === true);

  const PREFS: { v: RankedFirstPref; t: string }[] = [{ v: 'random', t: '🎲 隨機' }, { v: 'first', t: '⚡ 先攻' }, { v: 'second', t: '🛡️ 後攻' }, { v: 'opponent', t: '🤝 對手決定' }];
  // 名稱、先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵（兩邊互通）；牌組是本頁自己記
  const LS_NAME = LS_BATTLE_NAME, LS_PREF = 'ptcg-tw-sim:lastFirstPref', LS_DECK = 'ptcg-tw-sim:rankedLastDeck';
  const lsGet = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 記不住不影響配對 */ } };
  const isPref = (v: string): v is RankedFirstPref => PREFS.some((p) => p.v === v);

  let name = $state(lsGet(LS_NAME));
  // ⭐v6.750 在本頁打開名片改了暱稱並儲存 ⇒ 配對用的名稱跟著換
  let nickSeen = get(savedNick).n;
  $effect(() => { const s = $savedNick; if (s.n === nickSeen) return; nickSeen = s.n; name = s.nick; });
  let pref = $state<RankedFirstPref>((() => { const v = lsGet(LS_PREF); return isPref(v) ? v : 'random'; })());
  let deckId = $state('');
  let decks = $state<Deck[] | null>(null);   // null＝還在讀
  let presets = $state<Deck[]>([]);
  const deckOf = (id: string) => [...(decks ?? []), ...presets].find((d) => d.id === id) ?? null;
  const count = (d: Deck) => d.entries.reduce((n, e) => n + (e.count ?? 0), 0);

  let m = $state<RankedMatcherState>({ view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' });
  let viewAt = $state(0), now = $state(0);   // 收到這份狀態的時刻（等待秒數、倒數用本機時間往前推，不必每秒問伺服器）
  let verAsk = $state(false), verBusy = $state(false);   // 舊版網頁 ⇒ 先提示更新（同大廳建房／加入／自動配對）
  let verPrompted = false, minVer: string | null = null;
  let title: string | null = null;
  const restoreTitle = () => { if (title !== null) { try { document.title = title; } catch { /* noop */ } title = null; } };

  let lastView: unknown = null, startedDeck: Deck | null = null, startedName = '';   // 排隊時用的牌組與名稱（交接到對戰頁要同一份；排隊中改了名片，下一場才用新名稱）
  let enterUrl = '', slowEnter = $state(false);
  const mt = createRankedMatcher({
    join: () => { const d = startedDeck = deckOf(deckId); startedName = name.trim(); return d ? casualMatchJoin(d.entries, d.name, startedName, 'ranked') : Promise.resolve({ ok: false as const, message: '請先選擇牌組', code: 'no-deck', status: 0 }); },
    poll: () => casualMatchPoll('ranked'),
    accept: (id, ok) => casualMatchAccept(id, ok, 'ranked'),
    leave: (keepalive) => { void casualMatchLeave({ keepalive }, 'ranked'); },
    pollMs: casualMatchPollMs,
    setTimer: (f, ms) => setTimeout(f, ms),
    clearTimer: (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
    onChange: (s) => { if (s.view !== lastView) { lastView = s.view; viewAt = now = Date.now(); } if (s.view?.state !== 'found') restoreTitle(); m = s; },
    onFound: () => { try { title = document.title; document.title = '⚔️ 找到對手！'; } catch { /* noop */ } try { playSfx('match-found'); } catch { /* 音效不影響配對 */ } },
    onEnter: (view) => {
      restoreTitle();
      const url = base + '/game?mode=online&ranked=1';
      if (startedDeck) saveRankedHandoff({ uid, deckId: startedDeck.id, firstPref: pref, name: startedName, view, at: Date.now(), deck: $state.snapshot(startedDeck) as Deck });
      enterUrl = url;
      setTimeout(() => { slowEnter = true; }, 8000);
      goto(url).catch(() => { window.location.href = url; });   // 網站剛更新過、程式檔載不到 ⇒ 整頁載入（交接資料還在 sessionStorage）
    },
  });
  const searching = $derived(m.view?.state === 'searching');
  const found = $derived(m.view?.state === 'found' ? m.view : null);
  const waited = $derived(Math.floor(((m.view?.waitedMs ?? 0) + Math.max(0, now - viewAt)) / 1000));
  const left = $derived(Math.max(0, Math.ceil(((found?.msLeft ?? 0) - Math.max(0, now - viewAt)) / 1000)));
  const tierName = (i: number | null | undefined) => (i != null && status.tiers?.[i] ? status.tiers[i].name : '');

  $effect(() => {
    if (!searching && !found) return;
    const iv = setInterval(() => { now = Date.now(); }, 1000);
    return () => clearInterval(iv);
  });

  // 牌組（讀雲端要計次數，能不讀就不讀）：
  //   本機那份就是這個帳號的 ⇒ 立刻列出（零讀取），玩家碰到這張卡片時才跟雲端核對一次（1 讀）。
  //   不是（新裝置、換過帳號）⇒ 顯示「讀取我的牌組」，按了才讀整批；只是來看積分的人不會讀到。
  let deckSeq = 0, pull: Promise<void> | null = null;
  let pulling = $state(false);
  function pullDecks(): Promise<void> {
    if (!uid || !usable) return Promise.resolve();
    if (!pull) {
      const n = deckSeq;
      pulling = true;
      pull = readMemberDecks(uid).then((list) => { if (n === deckSeq) decks = list; }, () => { if (n === deckSeq && !decks) decks = []; }).finally(() => { if (n === deckSeq) pulling = false; });
    }
    return pull;
  }
  $effect(() => {
    const u = uid;
    // ⚠ 只依賴 uid：這裡面讀寫的其他狀態不可以讓它重跑（重跑會取消進行中的配對、重讀雲端牌組）
    untrack(() => { deckSeq++; pull = null; pulling = false; mt.stop(); decks = u ? readMemberDecksLocal(u) : []; });
  });
  // 上次用的牌組還在 ⇒ 預先選好（只在還沒選的時候）
  $effect(() => { if (deckId || (!decks && !presets.length)) return; const id = lsGet(LS_DECK); if (id && deckOf(id)) deckId = id; });

  function pickDeck(id: string) {
    deckId = id; lsSet(LS_DECK, id);
    const p = normalizeDeckCoinPref(deckOf(id)?.coinPref);
    if (p && isPref(p)) pref = p;   // 牌組有設定先後攻 ⇒ 帶入（同大廳；不寫進「上次選的」）
  }
  function pickPref(v: RankedFirstPref) { pref = v; lsSet(LS_PREF, v); }

  async function versionOk(): Promise<boolean> {
    if (minVer === null) {
      const get = fetch('/api/client-min-version', { headers: { Accept: 'application/json' } }).then(async (r) => { minVer = r.ok ? readMinVersionPayload(await r.json()) : ''; }).catch(() => { minVer = ''; });
      await Promise.race([get, new Promise((r) => setTimeout(r, 1500))]);   // 問不到就不擋
    }
    if (!evaluateVersionGate({ cur: VERSION, min: minVer ?? '', href: window.location.href, now: Date.now(), alreadyPrompted: verPrompted }).block) return true;
    verPrompted = true; verAsk = true;
    return false;
  }
  let starting = $state(false), alive = true;
  async function start() {
    if (starting || m.busy) return;
    verAsk = false;
    if (!name.trim()) { mt.setMessage('請輸入玩家名稱'); return; }
    if (!deckOf(deckId)) { mt.setMessage('請先選擇牌組'); return; }
    starting = true;
    const u = uid;
    try {
      lsSet(LS_NAME, name.trim()); lsSet(LS_DECK, deckId);
      if (!(await versionOk())) return;
      if (decks?.some((x) => x.id === deckId)) await Promise.race([pullDecks(), new Promise((r) => setTimeout(r, 2000))]);   // 在別台裝置改過這副牌 ⇒ 用新的
      if (!alive || u !== uid) return;   // 等待期間離開了頁面或換了帳號
      const d = deckOf(deckId);
      if (!d) { mt.setMessage('這副牌組已經不在了，請重新選擇'); deckId = ''; return; }
      if (count(d) !== 60) { mt.setMessage('牌組必須剛好 60 張'); return; }
      void Promise.resolve(preloadCode(base + '/game')).catch(() => { /* 先載不到 ⇒ 換頁時再載 */ });
      await mt.start();
    } finally { starting = false; }
  }
  async function refresh() { verBusy = true; try { await hardRefreshNow(); } catch { verBusy = false; } }

  // 還沒開放 ⇒ 到開放時間自動重讀一次狀態（加 2～12 秒隨機，免得大家同一秒一起問）；也可以自己按
  //   本機時鐘偏快 ⇒ 問了還沒開：同一個開放時間最多自動問 3 次，每次多等 20 秒
  let rechecking = $state(false);
  async function recheck() { if (rechecking) return; rechecking = true; try { await onrecheck(); } finally { rechecking = false; } }
  let autoFor = 0, autoN = 0;
  $effect(() => {
    const at = status.open ? 0 : (status.nextOpenAt ?? 0), wait = at - Date.now();
    if (at !== autoFor) { autoFor = at; autoN = 0; }
    if (!at || wait > 12 * 3600000 || autoN >= 3) return;
    const tm = setTimeout(() => { autoN++; void recheck(); }, Math.max(0, wait) + autoN * 20000 + 2000 + Math.random() * 10000);
    return () => clearTimeout(tm);
  });

  onMount(() => {
    loadAudioPrefs();   // 靜音與音量設定（不讀的話，設過靜音的人在這一頁仍會聽到提示音）
    const n = takeRankedNotice(); if (n) mt.setMessage('', n);
    const onVis = () => { if (document.visibilityState === 'visible') mt.wake(); };
    const onHide = () => mt.stop(true);   // 關分頁／重新整理 ⇒ 不在佇列裡留 75 秒的幽靈（已經要進對戰時 stop 不做事）
    document.addEventListener('visibilitychange', onVis); window.addEventListener('pagehide', onHide);
    return () => { document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', onHide); };
  });
  onDestroy(() => { alive = false; deckSeq++; restoreTitle(); mt.dispose(); });
  /** 視窗一出現就把焦點放到「接受」（鍵盤與報讀使用者只有 15 秒）。 */
  function focusFirst(node: HTMLElement) {
    // ⭐v6.750 正在別的欄位打字（例如邊排隊邊改名片）⇒ 焦點只放到視窗本身，免得剛好按到空白或 Enter 就誤觸「接受」；再按 Tab 就到按鈕
    const el = document.activeElement;
    if (el instanceof HTMLElement && el.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable="true"]')) { node.tabIndex = -1; node.style.outline = 'none'; node.focus(); }
    else node.querySelector<HTMLElement>('button')?.focus();
  }
</script>

{#if usable}<PresetCatalog onupdate={(items) => { presets = items; }} />{/if}

<section class="mt" aria-label="積分賽配對" onfocusin={() => { if (decks) void pullDecks(); }} onpointerdown={() => { if (decks) void pullDecks(); }}>
  <h2>⚔️ 積分賽配對 <small>標準賽</small></h2>
  {#if m.entered}
    <div class="srch" role="status"><div class="ring" aria-hidden="true"></div><b>雙方都接受了</b><p class="hint">正在進入對戰…</p>{#if slowEnter}<button type="button" class="cx" onclick={() => { window.location.href = enterUrl; }}>太久沒反應？按這裡進入</button>{/if}</div>
  {:else if m.view}
    <div class="srch">
      <div class="ring" aria-hidden="true"></div>
      <b role="status">{found ? '找到對手！' : '搜尋對手中…'}</b>
      {#if searching}
        <div class="t">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>
        <p class="hint">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{deckOf(deckId)?.name ?? ''}」<br />等待時可以繼續看本頁，離開本頁會取消配對</p>
      {/if}
      {#if m.notice}<p class="hint">{m.notice}</p>{/if}
      {#if m.error}<p class="err">{m.error}</p>{/if}
      <button type="button" class="cx" onclick={() => mt.stop()}>取消配對</button>
    </div>
  {:else if !uid}
    <p class="hint left">登入帳號後就能排積分賽。</p>
    <button type="button" class="go" onclick={() => accountMenuRequest.update((n) => n + 1)}>登入</button>
  {:else if !status.season}
    <p class="hint left">目前沒有進行中的賽季。</p>
  {:else if !status.open}
    <p class="hint left">目前不是開放時段{status.nextOpenAt ? '，下次開放：' + rankedTimeText(status.nextOpenAt) : ''}。</p>
    {#if m.notice}<p class="hint left">{m.notice}</p>{/if}
    <button type="button" class="cx" disabled={rechecking} onclick={recheck}>{rechecking ? '確認中…' : '重新檢查'}</button>
  {:else}
    <label class="f">玩家名稱<input type="text" maxlength="24" placeholder="輸入名稱" bind:value={name} /></label>
    <label class="f">使用牌組
      <select value={deckId} onchange={(e) => pickDeck((e.currentTarget as HTMLSelectElement).value)}>
        <option value="">— 選擇牌組 —</option>
        {#if decks?.length}<optgroup label="📁 我的牌組">{#each decks as d (d.id)}<option value={d.id}>{d.name}</option>{/each}</optgroup>{/if}
        {#if presets.length}<optgroup label="🎴 內建預組">{#each presets as d (d.id)}<option value={d.id}>{d.name}</option>{/each}</optgroup>{/if}
      </select>
    </label>
    {#if !decks}<button type="button" class="cx pull" disabled={pulling} onclick={() => { void pullDecks(); }}>{pulling ? '讀取中…' : '📁 讀取我的牌組'}</button>{/if}
    <div class="f" id="rk-fp">贏得擲硬幣時</div>
    <div class="fp" role="group" aria-labelledby="rk-fp">
      {#each PREFS as p (p.v)}<button type="button" aria-pressed={pref === p.v} class:on={pref === p.v} onclick={() => pickPref(p.v)}>{p.t}</button>{/each}
    </div>
    {#if status.clockMin}<p class="hint left">⏱ 每人每場總時間 {status.clockMin} 分鐘，用完後每半回合 30 秒，時間到由電腦自動結束回合。</p>{/if}
    {#if m.notice}<p class="hint left">{m.notice}</p>{/if}
    {#if m.error}<p class="err">{m.error}</p>{/if}
    {#if m.unfinished}
      <div class="uf" role="alert"><p>上一場積分賽（房號 {m.unfinished}）還沒有結束，結束後才能開始下一場。</p>
        <a class="go" href="{base}/game?mode=online&rkback={encodeURIComponent(m.unfinished)}">⚔️ 回到那一場對戰</a>
        <p class="s2">可以繼續打完，或在對戰中按「投降」結束這一場（算輸）；還沒開打的話，離開房間就可以重新配對。</p></div>
    {/if}
    {#if verAsk}
      <p class="err">網站有新版本，建議先更新再配對，避免和對手的版本不同。</p>
      <div class="two"><button type="button" class="go" disabled={verBusy} onclick={refresh}>🔄 更新並重新載入</button><button type="button" class="cx" onclick={start}>先不更新</button></div>
    {:else}
      <button type="button" class="go" disabled={starting || m.busy || !deckId} onclick={start}>{starting || m.busy ? '準備中…' : '開始配對'}</button>
    {/if}
  {/if}
</section>

{#if found}
  <div class="bk" role="dialog" aria-modal="true" aria-label="找到對手">
    <div class="dlg" use:focusFirst>
      <h3>⚔️ 找到對手！</h3>
      <p class="s">雙方都接受後，才會顯示對手的名稱。</p>
      <p class="s">{#if found.opponentTier !== undefined}<span class="tier-pill {rankedTierClass(found.opponentTier)}">{found.opponentTier === null ? '定級中' : tierName(found.opponentTier)}</span>{/if}</p>
      <p class="s">剩下 {left} 秒</p>
      <div class="bar" aria-hidden="true"><i style:width={Math.min(100, (left / 15) * 100) + '%'}></i></div>
      {#if m.error}<p class="err">{m.error}</p>{/if}
      {#if found.accepted}
        <p class="wait">已接受，等待對手接受…</p>
      {:else}
        <div class="two"><button type="button" class="go" disabled={m.answering} onclick={() => { void mt.answer(true); }}>接受</button><button type="button" class="cx" disabled={m.answering} onclick={() => { void mt.answer(false); }}>拒絕</button></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .mt { background: var(--ui-bg-elev); border: 1px solid var(--ui-accent); border-radius: 14px; box-shadow: var(--ui-shadow); padding: 14px; margin-bottom: 12px; color: var(--ui-text); }
  h2 { margin: 0 0 12px; font-size: 16px; display: flex; align-items: baseline; gap: 8px; }
  h2 small { margin-left: auto; font-weight: 400; color: var(--ui-text-muted); font-size: 12px; }
  .f { display: block; font-size: 13px; font-weight: 600; color: var(--ui-text-muted); margin: 0 0 10px; }
  #rk-fp { margin-bottom: 4px; }
  /* 16px：iPhone 上字小於 16px 的輸入框點下去會自動放大整頁 */
  .f input, .f select { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin-top: 4px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 16px; font-weight: 500; text-overflow: ellipsis; }
  .fp { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .fp button { min-height: 44px; padding: 4px 2px; border-radius: 9px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer; }
  .fp button.on { border-color: var(--ui-accent); background: var(--ui-accent-soft); color: var(--ui-accent); }
  @media (max-width: 379px) { .fp { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }
  .cx { min-height: 44px; margin-top: 12px; padding: 8px 26px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }
  .cx.pull { display: block; width: 100%; margin: 0 0 12px; }
  .go:disabled, .cx:disabled { opacity: 0.55; cursor: default; }
  .hint { font-size: 13px; color: var(--ui-text-muted); margin: 6px 0 0; overflow-wrap: anywhere; }
  .hint.left { margin: 10px 0 0; }
  .err { font-size: 13px; font-weight: 600; color: var(--ui-danger); margin: 10px 0 0; overflow-wrap: anywhere; }
  .srch { text-align: center; padding: 6px 0 2px; }
  .srch b { display: block; font-size: 17px; }
  .srch .t { font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; margin: 4px 0; }
  .ring { width: 46px; height: 46px; margin: 2px auto 10px; box-sizing: border-box; border-radius: 50%; border: 4px solid var(--ui-border); border-top-color: var(--ui-accent); animation: rk-spin 1.1s linear infinite; }
  @keyframes rk-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
  /* 蓋過頂端列與手機底部導覽 */
  .bk { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.55); }
  .dlg { width: 100%; max-width: 340px; max-height: 100%; overflow: auto; box-sizing: border-box; padding: 20px; border-radius: 16px; border: 2px solid var(--ui-accent); background: var(--ui-bg-elev); color: var(--ui-text); text-align: center; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4); }
  .dlg h3 { margin: 0 0 10px; font-size: 19px; }
  .uf { margin: 0 0 4px; padding: 12px; border-radius: 12px; border: 1px solid var(--ui-accent); background: var(--ui-bg-sunken); }
  .uf p { margin: 0; font-size: 14px; }
  .uf .s2 { margin-top: 8px; font-size: 13px; color: var(--ui-text-muted); }
  .uf .go { margin-top: 10px; box-sizing: border-box; text-align: center; text-decoration: none; }
  .s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }
  .tier-pill { display: inline-block; font-weight: 700; padding: 1px 10px; border-radius: 999px; border: 1px solid currentColor; }
  .bar { height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--ui-accent); transition: width 1s linear; }
  .wait { margin: 16px 0 0; font-weight: 700; }
  .two { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 16px; }
  .two .go, .two .cx { margin: 0; padding: 10px 6px; min-height: 48px; }
</style>
