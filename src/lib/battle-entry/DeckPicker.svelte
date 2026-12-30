<script lang="ts">
  // ⭐v6.778 選牌組的面板：電腦是按鈕下方的面板，手機是從底部出來的面板（站長 2026-12-30 確認的版面）。
  //   只列出呼叫端給的清單，自己不讀雲端。放在一個 position:relative 的容器裡、開的時候才掛上。
  import { onMount } from 'svelte';
  import type { Deck } from '$lib/decks/types';
  import { pageScrollLock } from '$lib/page-scroll-lock';
  import DeckThumb from './DeckThumb.svelte';
  import { deckMatches } from './selection';
  let { title, decks, presets, value, random, loading, align, onpick, onclose }: {
    title: string; decks: Deck[]; presets: Deck[]; value: string;
    /** 要不要列出「隨機」（回傳 __random__，由呼叫端當場抽一副） */
    random: boolean;
    loading: boolean; align: 'left' | 'right';
    onpick: (id: string) => void; onclose: () => void;
  } = $props();
  const inPresets = presets.some((d) => d.id === value);
  let tab = $state<'mine' | 'preset'>(inPresets || (!loading && !decks.length) ? 'preset' : 'mine');
  let q = $state('');
  const sheet = !document.documentElement.hasAttribute('data-ui-wide');   // 手機、平板直向：底部面板（只有這種要鎖住後面的整頁）
  let box: HTMLElement | undefined = $state();
  const count = (d: Deck) => d.entries.reduce((n, e) => n + (e.count ?? 0), 0);
  const list = $derived((tab === 'mine' ? decks : presets).filter((d) => deckMatches(d.name, q)));
  function pick(id: string) { onpick(id); onclose(); }
  onMount(() => {
    const back = document.activeElement as HTMLElement | null;
    // 電腦：面板不要伸到畫面外面
    if (!sheet && box) box.style.maxHeight = Math.max(320, Math.min(540, window.innerHeight - box.getBoundingClientRect().top - 12)) + 'px';
    box?.focus({ preventScroll: true });
    box?.querySelector('.dp-it.on')?.scrollIntoView({ block: 'nearest' });
    // 點面板外面就收起（開面板的那顆按鈕也算在容器裡 ⇒ 由它自己切換）
    const out = (e: PointerEvent) => { if (box && !box.parentElement?.contains(e.target as Node)) onclose(); };
    document.addEventListener('pointerdown', out, true);
    return () => { document.removeEventListener('pointerdown', out, true); if (box?.contains(document.activeElement) || document.activeElement === document.body) back?.focus?.({ preventScroll: true }); };
  });
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onclose(); } }} />
{#if sheet}<button type="button" class="dp-back" tabindex="-1" aria-label="關閉" onclick={onclose} use:pageScrollLock></button>{/if}
<div class="dp" class:right={align === 'right'} role="dialog" aria-modal={sheet} aria-label={title} tabindex="-1" bind:this={box}>
  <div class="dp-head"><b>{title}</b><button type="button" class="dp-x" aria-label="關閉" onclick={onclose}>✕</button></div>
  <div class="dp-seg" role="tablist" aria-label="牌組來源">
    <button type="button" role="tab" aria-selected={tab === 'mine'} class:on={tab === 'mine'} onclick={() => { tab = 'mine'; }}>📁 我的牌組</button>
    <button type="button" role="tab" aria-selected={tab === 'preset'} class:on={tab === 'preset'} onclick={() => { tab = 'preset'; }}>🎴 內建預組</button>
  </div>
  <input class="dp-q" type="search" placeholder="🔍 搜尋牌組" aria-label="搜尋牌組" bind:value={q} />
  <div class="dp-list">
    {#if random && !q}<button type="button" class="dp-it dp-rand" disabled={!decks.length} onclick={() => pick('__random__')}>🎲 隨機（從我的牌組抽選）</button>{/if}
    {#each list as d (d.id)}
      <button type="button" class="dp-it" class:on={d.id === value} aria-current={d.id === value ? 'true' : undefined} onclick={() => pick(d.id)}>
        <DeckThumb deck={d} w={34} />
        <span class="dp-t"><b>{d.name}</b><small class:bad={count(d) !== 60}>{count(d) !== 60 ? `${count(d)} 張，不能使用` : tab === 'preset' ? '內建預組' : '60 張'}</small></span>
        {#if d.id === value}<span class="dp-ok" aria-hidden="true">✓</span>{/if}
      </button>
    {:else}
      <p class="dp-none">{q ? '找不到這個名稱的牌組' : tab === 'mine' ? (loading ? '讀取中…' : '還沒有牌組') : '讀取中…'}</p>
    {/each}
  </div>
</div>

<style>
  .dp-back { display: none; }
  .dp { position: absolute; z-index: 45; top: calc(100% + 6px); left: 0; width: min(460px, 92vw); max-height: min(64vh, 540px); display: flex; flex-direction: column; gap: 8px; box-sizing: border-box; padding: 14px; border: 2px solid var(--ui-accent); border-radius: 16px; background: var(--ui-bg-elev); color: var(--ui-text); box-shadow: 0 14px 40px rgba(0, 0, 0, 0.32); text-align: left; outline: none; }
  .dp.right { left: auto; right: 0; }
  .dp-head { display: flex; align-items: center; justify-content: space-between; font-size: 16px; }
  .dp-x { display: none; width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--ui-border); background: var(--ui-bg-elev); color: var(--ui-text); font: inherit; font-size: 17px; cursor: pointer; }
  .dp-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 12px; background: var(--ui-bg-sunken); }
  .dp-seg button { min-height: 44px; border: 0; border-radius: 10px; background: transparent; color: var(--ui-text-muted); font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
  .dp-seg button.on { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  .dp-q { box-sizing: border-box; width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid var(--ui-border); border-radius: 10px; background: var(--ui-input-bg); color: var(--ui-text); font: inherit; font-size: 16px; }
  .dp-list { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 6px; padding: 2px; }
  .dp-it { flex: none; display: flex; align-items: center; gap: 12px; min-height: 60px; box-sizing: border-box; width: 100%; padding: 5px 12px; border: 1px solid var(--ui-border); border-radius: 12px; background: var(--ui-bg); color: var(--ui-text); font: inherit; text-align: left; cursor: pointer; }
  .dp-it:hover:not(:disabled) { border-color: var(--ui-accent); }
  .dp-it.on { border-color: var(--ui-accent); box-shadow: inset 0 0 0 1px var(--ui-accent); background: var(--ui-accent-soft); }
  .dp-it:disabled { opacity: 0.55; cursor: default; }
  .dp-rand { min-height: 48px; font-weight: 700; }
  .dp-t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .dp-t b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15px; }
  .dp-t small { color: var(--ui-text-muted); font-size: 13px; }
  .dp-t small.bad { color: var(--ui-danger); }
  .dp-ok { color: var(--ui-accent); font-weight: 800; }
  .dp-none { margin: 14px 4px; color: var(--ui-text-muted); }
  .dp button:focus-visible, .dp-q:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 1px; }
  /* 手機、平板直向：底部面板 */
  :global(html:not([data-ui-wide])) .dp-back { display: block; position: fixed; inset: 0; z-index: 190; border: 0; background: rgba(0, 0, 0, 0.5); }
  :global(html:not([data-ui-wide])) .dp { position: fixed; z-index: 200; top: auto; left: 0; right: 0; bottom: 0; width: auto; max-width: 640px; margin: 0 auto; height: 76vh; height: 76dvh; max-height: none; border: 0; border-radius: 20px 20px 0 0; padding: 14px 14px calc(14px + var(--safe-bottom, 0px)); gap: 10px; }
  :global(html:not([data-ui-wide])) .dp-x { display: block; }
  :global(html:not([data-ui-wide])) .dp-head { font-size: 18px; }
</style>
