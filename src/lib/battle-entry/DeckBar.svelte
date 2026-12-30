<script lang="ts">
  // ⭐v6.778 「我的牌組」列：對戰、積分賽、錦標賽共用（站長 2026-12-30 確認的版面）。換牌組、選先後攻都在這裡。
  import type { Deck } from '$lib/decks/types';
  import FirstPrefPicker, { FIRST_PREF_TEXT, type FirstPref } from '$lib/ui/FirstPrefPicker.svelte';
  import DeckPicker from './DeckPicker.svelte';
  import DeckThumb from './DeckThumb.svelte';
  let { deck, decks, presets, loading, random, issues, options, pref, disabled, onpick, onpref, onopen }: {
    deck: Deck | null; decks: Deck[]; presets: Deck[]; loading: boolean; random: boolean;
    /** 不合法的原因；空陣列＝合法；null＝還沒檢查（只看張數） */
    issues: string[] | null;
    options: readonly FirstPref[]; pref: string; disabled: boolean;
    onpick: (id: string) => void; onpref: (v: FirstPref) => void; onopen?: () => void;
  } = $props();
  let open = $state<'' | 'deck' | 'pref'>('');
  let prefBox: HTMLElement | undefined = $state();
  const n = $derived(deck ? deck.entries.reduce((s, e) => s + (e.count ?? 0), 0) : 0);
  const bad = $derived(!!deck && (n !== 60 || !!issues?.length));
  const list = $derived((issues ?? []).filter((x) => !/^牌組需要恰好 60 張/.test(x)));
</script>

<svelte:window onpointerdown={(e) => { if (open === 'pref' && !prefBox?.contains(e.target as Node)) open = ''; }} onkeydown={(e) => { if (e.key === 'Escape' && open === 'pref') open = ''; }} />
<section class="db" aria-label="我的牌組">
  <div class="db-deck">
    <DeckThumb {deck} w={46} />
    <div class="db-t"><small>我的牌組</small><b>{deck?.name ?? '還沒選牌組'}</b></div>
    {#if deck}<span class="db-st" class:bad>{bad ? (n !== 60 ? `⚠ ${n} 張，要剛好 60 張` : '⚠ 不能使用') : issues ? '60 張・標準賽 ✓' : '60 張'}</span>{/if}
  </div>
  <div class="db-act">
    <div class="db-pop" bind:this={prefBox}>
      <button type="button" class="db-b" aria-expanded={open === 'pref'} {disabled} onclick={() => { open = open === 'pref' ? '' : 'pref'; }}><span class="db-w">🪙 先後攻：</span><span class="db-n">🪙&nbsp;</span>{(FIRST_PREF_TEXT[pref as FirstPref] ?? '').replace(/^\S+ /, '')} ▾</button>
      {#if open === 'pref'}<div class="db-pref"><FirstPrefPicker {options} value={pref} onpick={(v) => { onpref(v); open = ''; }} /></div>{/if}
    </div>
    <div class="db-pop">
      <button type="button" class="db-b main" aria-expanded={open === 'deck'} {disabled} onclick={() => { if (open === 'deck') { open = ''; return; } onopen?.(); open = 'deck'; }}>{deck ? '更換牌組' : '選擇牌組'} ▾</button>
      {#if open === 'deck'}<DeckPicker title="更換我的牌組" {decks} {presets} value={deck?.id ?? ''} {random} {loading} align="right" {onpick} onclose={() => { open = ''; }} />{/if}
    </div>
  </div>
  {#if list.length}<ul class="db-iss">{#each list as x (x)}<li>{x}</li>{/each}</ul>{/if}
</section>

<style>
  .db { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; margin: 0 0 16px; padding: 12px 16px; border: 1px solid var(--ui-border); border-radius: 14px; background: var(--ui-bg-elev); color: var(--ui-text); box-shadow: var(--ui-shadow); text-align: left; font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }
  .db-deck { flex: 1 1 300px; min-width: 0; display: flex; align-items: center; gap: 14px; }
  .db-t { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .db-t small { color: var(--ui-text-muted); font-size: 13px; }
  .db-t b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 19px; }
  .db-st { flex: none; color: var(--ui-link); font-size: 14px; font-weight: 700; }
  .db-st.bad { color: var(--ui-danger); }
  .db-act { display: grid; grid-template-columns: 184px 108px; gap: 12px; }
  .db-pop { position: relative; min-width: 0; }
  .db-b { width: 100%; min-height: 44px; padding: 8px 14px; border: 1px solid var(--ui-border); border-radius: 11px; background: var(--ui-bg); color: var(--ui-text); font: inherit; font-size: 15px; font-weight: 700; white-space: nowrap; cursor: pointer; }
  .db-b.main { border-color: var(--ui-accent); color: var(--ui-link); }
  .db-b:hover:not(:disabled) { background: var(--ui-accent-soft); }
  .db-b:disabled { opacity: 0.55; cursor: default; }
  .db-b:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
  .db-n { display: none; }
  .db-pref { position: absolute; z-index: 45; right: 0; top: calc(100% + 6px); width: min(440px, 90vw); box-sizing: border-box; padding: 6px 14px; border: 2px solid var(--ui-accent); border-radius: 14px; background: var(--ui-bg-elev); box-shadow: 0 14px 40px rgba(0, 0, 0, 0.32); }
  .db-iss { flex-basis: 100%; margin: 0; padding-left: 1.3em; color: var(--ui-danger); font-size: 13px; }
  :global(html:not([data-ui-wide])) .db { margin-bottom: 10px; padding: 10px 12px; }
  @media (max-width: 699px) {
    .db-deck { flex-basis: 100%; display: grid; grid-template-columns: 46px minmax(0, 1fr); grid-template-rows: 42px 18px; gap: 4px 12px; }
    .db-deck > :global(.dt) { grid-row: 1 / 3; }
    .db-st { grid-column: 2; }
    .db-t { flex: 1; }
    .db-t b { font-size: 17px; }
    .db-st { font-size: 13px; }
    .db-act { flex: 1 1 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .db-b { padding-inline: 4px; }
    .db-act > :last-child { order: -1; }
    .db-w { display: none; } .db-n { display: inline; }
    .db-pref { width: min(440px, calc(100vw - 56px)); }
  }
</style>
