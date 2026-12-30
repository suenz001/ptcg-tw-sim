<script lang="ts">
  // ⭐v6.747 積分賽頁的配對卡片（站長 2026-12-22 確認版面）：選牌組 → 搜尋中 → 找到對手，都在積分賽頁；雙方都接受才換到對戰頁。
  //   流程與交接說明在 ranked-match-client.ts。配對請求只有按下「開始配對」之後才有（搜尋中 3 秒一次、找到對手後 1 秒一次，與大廳自動配對同一份節奏）；
  //   內建預組清單只在可以配對時才讀；自己的牌組見下面 pullDecks。
  import { onMount, onDestroy, untrack } from 'svelte';
  import { base } from '$app/paths';
  import type { Deck } from '$lib/decks/types';
  import PresetCatalog from '$lib/decks/PresetCatalog.svelte';
  import { normalizeDeckCoinPref } from '$lib/decks/coin-pref';
  import { readMemberDecks, readMemberDecksLocal } from '$lib/decks/member-deck-read';
  import { matchHub, matchView, startMatch } from '$lib/casual-match/match-hub-live';   // ⭐v6.755 配對由全站共用的管理員管：離開這一頁照樣排隊
  import { showMatchInline } from '$lib/casual-match/match-dock-signal';
  import { takeRankedNotice, RANKED_ROOM_RE, type RankedFirstPref, type RankedMatcherState } from './ranked-match-client';
  import { FIRST_PREF_BATTLE } from '$lib/ui/FirstPrefPicker.svelte';
  import DeckBar from '$lib/battle-entry/DeckBar.svelte';   // ⭐v6.778 三個分頁共用的牌組列
  import { readPick, savePick } from '$lib/battle-entry/selection';
  import { rankedTimeText } from './ranked-view';
  import type { RankedStatus } from './ranked-api';
  import { accountMenuRequest } from '$lib/account/account-store';
  import { evaluateVersionGate, readMinVersionPayload } from '$lib/version-gate';
  import { hardRefreshNow } from '$lib/hard-refresh';
  import { VERSION } from '$lib/version';
  import { accountCache, playerNameOf } from '$lib/account/account-store';
  import { ensureMyProfileCached } from '$lib/profile/my-profile-cache';

  // uid：登入的帳號（沒登入／匿名 ⇒ 空字串）；onrecheck：只重讀狀態（開放時間到了）
  let { status, uid, onrecheck, seasonChips }: {
    status: RankedStatus; uid: string; onrecheck: () => Promise<void>; seasonChips: import('svelte').Snippet;
  } = $props();
  const back = $derived(uid && RANKED_ROOM_RE.test(status.unfinished ?? '') ? status.unfinished! : '');   // ⭐v6.764（站長 2026-12-25）正在對戰中 ⇒ 不顯示配對表單，直接給「回到對戰」（換裝置、過了開放時段都一樣）
  const usable = $derived(!!uid && !!status.season && status.open === true);

  // 名稱：玩家檔案的名稱（⭐v6.778 沒有欄位可以改）；先後攻、上次用的牌組：與對戰頁同一組 localStorage 鍵
  const name = $derived((void $accountCache, playerNameOf(uid)));
  const LS_PREF = 'ptcg-tw-sim:lastFirstPref';
  const lsGet = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* 記不住不影響配對 */ } };
  const isPref = (v: string): v is RankedFirstPref => (FIRST_PREF_BATTLE as readonly string[]).includes(v);

  let pref = $state<RankedFirstPref>((() => { const v = lsGet(LS_PREF); return isPref(v) ? v : 'random'; })());
  let deckId = $state('');
  let decks = $state<Deck[] | null>(null);   // null＝還在讀
  let presets = $state<Deck[]>([]);
  const deckOf = (id: string) => [...(decks ?? []), ...presets].find((d) => d.id === id) ?? null;
  const deck = $derived(deckOf(deckId));
  const count = (d: Deck) => d.entries.reduce((n, e) => n + (e.count ?? 0), 0);

  const NONE: RankedMatcherState = { view: null, busy: false, answering: false, entered: false, error: '', notice: '', unfinished: '' };
  const entry = $derived($matchView.ranked);
  const m = $derived(entry?.state ?? NONE);
  let now = $state(Date.now());   // 等待秒數用本機時間往前推，不必每秒問伺服器
  let verAsk = $state(false), verBusy = $state(false);   // 舊版網頁 ⇒ 先提示更新（同大廳建房／加入／自動配對）
  let verPrompted = false, minVer: string | null = null;
  const searching = $derived(m.view?.state === 'searching');
  const found = $derived(m.view?.state === 'found');
  const waited = $derived(Math.floor(((m.view?.waitedMs ?? 0) + Math.max(0, now - (entry?.at ?? now))) / 1000));

  $effect(() => {
    if (!searching) return;
    now = Date.now();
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
    untrack(() => { deckSeq++; pull = null; pulling = false; decks = u ? readMemberDecksLocal(u) : []; deckId = u ? readPick(u, 'my') : ''; prefDue = deckId; });
  });
  // 帶入上次用的那副（清單後到 ⇒ 到的時候才套它的先後攻設定）
  let prefDue = '';
  $effect(() => { const d = deck; untrack(() => { if (d && d.id === prefDue) { prefDue = ''; applyPref(d); } }); });
  function applyPref(d: Deck | null) { const p = normalizeDeckCoinPref(d?.coinPref); if (p && isPref(p)) pref = p; }   // 牌組有設定先後攻 ⇒ 帶入（同大廳；不寫進「上次選的」）

  function pickDeck(id: string) {
    deckId = id; prefDue = ''; savePick(uid, 'my', id); applyPref(deckOf(id));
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
    if (!deckOf(deckId)) { matchHub.message('ranked', '請先選擇牌組'); return; }
    starting = true;
    const u = uid;
    try {
      savePick(u, 'my', deckId);
      await Promise.race([ensureMyProfileCached(u), new Promise((r) => setTimeout(r, 2000))]);   // 名片還沒讀過 ⇒ 先讀，免得用到暫時的名稱
      if (!(await versionOk())) return;
      if (decks?.some((x) => x.id === deckId)) await Promise.race([pullDecks(), new Promise((r) => setTimeout(r, 2000))]);   // 在別台裝置改過這副牌 ⇒ 用新的
      if (!alive || u !== uid) return;   // 等待期間離開了頁面或換了帳號
      const d = deckOf(deckId);
      if (!d) { matchHub.message('ranked', '這副牌組已經不在了，請重新選擇'); deckId = ''; return; }
      if (count(d) !== 60) { matchHub.message('ranked', '牌組必須剛好 60 張'); return; }
      await startMatch('ranked', { uid: u, deck: $state.snapshot(d) as Deck, name: name.trim(), firstPref: pref });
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
    const n = takeRankedNotice(); if (n) matchHub.message('ranked', '', n);
    return showMatchInline('ranked');
  });
  onDestroy(() => { alive = false; deckSeq++; });
</script>

{#if usable}<PresetCatalog onupdate={(items) => { presets = items; }} />{/if}

<!-- ⭐v6.778 可以配對時才顯示牌組列；打開選單才讀自己的雲端牌組 -->
{#if usable && !back && !m.view && !m.entered}
  <DeckBar {deck} decks={decks ?? []} {presets} loading={!decks} random={false} issues={null} options={FIRST_PREF_BATTLE} {pref} disabled={starting || m.busy} onpick={pickDeck} onpref={(v) => pickPref(v as RankedFirstPref)} onopen={() => { void pullDecks(); }} />
{/if}

<section class="mt" class:idle={usable && !back && !m.view && !m.entered} aria-label="積分賽配對" onfocusin={(e) => { if (decks && !(e.target as Element).closest('.mt-season')) void pullDecks(); }} onpointerdown={(e) => { if (decks && !(e.target as Element).closest('.mt-season')) void pullDecks(); }}>
  <h2><span aria-hidden="true">🎖️</span> 積分賽配對 <small>標準賽{#if status.clockMin}・每人每場 {status.clockMin} 分鐘{/if}</small></h2>
  <div class="mt-season">{@render seasonChips()}</div>
  {#if m.entered}
    <div class="srch" role="status"><div class="ring" aria-hidden="true"></div><b>雙方都接受了</b><p class="hint">正在進入對戰…</p></div>
  {:else if m.view}
    <div class="srch">
      <div class="ring" aria-hidden="true"></div>
      <b role="status">{found ? '找到對手！' : '搜尋對手中…'}</b>
      {#if searching}
        <div class="t">{Math.floor(waited / 60)}:{String(waited % 60).padStart(2, '0')}</div>
        <p class="hint">{#if (m.view.waitingCount ?? 0) > 1}目前 {m.view.waitingCount} 人在配對｜{/if}使用「{entry?.deckName ?? ''}」<br />換頁也會繼續配對，<a href="{base}/game?mode=online">同時排一般對戰 →</a></p>
      {/if}
      {#if m.notice}<p class="hint">{m.notice}</p>{/if}
      {#if m.error}<p class="err">{m.error}</p>{/if}
      <button type="button" class="cx" onclick={() => matchHub.stop('ranked')}>取消配對</button>
    </div>
  {:else if !uid}
    <p class="hint left">登入帳號後就能排積分賽。</p>
    <button type="button" class="go" onclick={() => accountMenuRequest.update((n) => n + 1)}>登入</button>
  {:else if back}
    {#if m.notice}<p class="hint left">{m.notice}</p>{/if}
    <a class="go back" href="{base}/game?mode=online&rkback={back}">⚔️ 回到對戰</a>
  {:else if !status.season}
    <p class="hint left">目前沒有進行中的賽季。</p>
  {:else if !status.open}
    <p class="hint left">目前不是開放時段{status.nextOpenAt ? '，下次開放：' + rankedTimeText(status.nextOpenAt) : ''}。</p>
    {#if m.notice}<p class="hint left">{m.notice}</p>{/if}
    <button type="button" class="cx" disabled={rechecking} onclick={recheck}>{rechecking ? '確認中…' : '重新檢查'}</button>
  {:else}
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
      <button type="button" class="go" disabled={starting || m.busy || !deck} onclick={start}>{starting || m.busy ? '準備中…' : '開始配對'}</button>
    {/if}
  {/if}
</section>

<style>
  .mt { background: var(--ui-bg-elev); border: 1px solid var(--ui-accent); border-radius: 14px; box-shadow: var(--ui-shadow); padding: 14px; margin-bottom: 12px; color: var(--ui-text); }
  h2 { margin: 0 0 12px; font-size: 16px; display: flex; align-items: baseline; gap: 8px; }
  h2 small { margin-left: 4px; font-weight: 400; color: var(--ui-text-muted); font-size: 12px; }
  .go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 10px; border: 0; border-radius: 12px; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); font: inherit; font-size: 16px; font-weight: 800; cursor: pointer; }
  .go.back { margin-top: 4px; box-sizing: border-box; text-align: center; text-decoration: none; }
  .cx { min-height: 44px; margin-top: 12px; padding: 8px 26px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-weight: 600; cursor: pointer; }
  .go:disabled, .cx:disabled { opacity: 0.55; cursor: default; }
  .mt.idle { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 16px 20px; background: var(--ui-accent-soft); }
  .mt.idle h2 { flex: 1 1 auto; margin: 0; font-size: 19px; }
  .mt-season { min-width: 0; max-width: 100%; }
  .mt.idle .mt-season :global(.chips) { margin: 0; }
  @media (max-width: 599px) { .mt-season { flex-basis: 100%; } }
  .mt.idle > .go { flex: 0 1 240px; width: auto; margin: 0; }
  .mt.idle > :is(.hint, .err, .uf, .two) { flex-basis: 100%; margin-top: 0; }
  @media (max-width: 599px) { .mt.idle { padding: 14px; } .mt.idle > .go { flex: 1 1 130px; } .mt.idle h2 { flex-wrap: wrap; gap: 2px 8px; } .mt.idle h2 small { flex-basis: 100%; margin: 0; } }
  .hint { font-size: 13px; color: var(--ui-text-muted); margin: 6px 0 0; overflow-wrap: anywhere; }
  .hint.left { margin: 10px 0 0; }
  .err { font-size: 13px; font-weight: 600; color: var(--ui-danger); margin: 10px 0 0; overflow-wrap: anywhere; }
  .srch { text-align: center; padding: 6px 0 2px; }
  .srch b { display: block; font-size: 17px; }
  .srch .t { font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; margin: 4px 0; }
  .ring { width: 46px; height: 46px; margin: 2px auto 10px; box-sizing: border-box; border-radius: 50%; border: 4px solid var(--ui-border); border-top-color: var(--ui-accent); animation: rk-spin 1.1s linear infinite; }
  @keyframes rk-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
  .uf { margin: 0 0 4px; padding: 12px; border-radius: 12px; border: 1px solid var(--ui-accent); background: var(--ui-bg-sunken); }
  .uf p { margin: 0; font-size: 14px; }
  .uf .s2 { margin-top: 8px; font-size: 13px; color: var(--ui-text-muted); }
  .uf .go { margin-top: 10px; box-sizing: border-box; text-align: center; text-decoration: none; }
  .two { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 16px; }
  .two .go, .two .cx { margin: 0; padding: 10px 6px; min-height: 48px; }
</style>
