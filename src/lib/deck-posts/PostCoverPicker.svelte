<script module lang="ts">
  import { base } from '$app/paths';
  import { VERSION } from '$lib/version';
  import { withPostDeadline } from './request-deadline';
  type CardChoice = { id: string; name: string; setCode: string; collectorNumber: string; imageUrl: string };
  type CoverIndex = Record<string, [string, string, string, string]>;
  // 所有選擇器共用一份靜態小索引。只在點開選卡時載入，不拉整包卡表。
  let coverIndexRequest: Promise<CoverIndex> | undefined;
  function loadCoverIndex() {
    coverIndexRequest ??= withPostDeadline(async (signal) => {
      const response = await fetch(base + '/deck-post-cover-index.json?v=' + VERSION, { signal });
      if (!response.ok) throw new Error('代表卡索引載入失敗');
      return await response.json() as CoverIndex;
    }, 15_000).catch(error => {
      coverIndexRequest = undefined;
      throw error;
    });
    return coverIndexRequest;
  }

</script>

<script lang="ts">
  import { twoCardStadiumSide } from '$lib/decks/validation';
  import { cardThumb } from '$lib/cards/thumb';
  import { retryImg } from '$lib/img-retry';

  let { cardIds, value = $bindable(''), disabled = false }: {
    cardIds: string[];
    value?: string;
    disabled?: boolean;
  } = $props();

  let cards = $state<CardChoice[]>([]);
  let state = $state<'idle' | 'loading' | 'ready' | 'partial'>('idle');
  const selected = $derived(cards.find(card => String(card.id) === value));

  async function loadChoices() {
    if (state === 'loading' || disabled) return;
    state = 'loading';
    try {
      const ids = [...new Set(cardIds)];
      const index = await loadCoverIndex();
      cards = ids.flatMap(id => {
        const card = Object.hasOwn(index, id) ? index[id] : undefined;
        if (!Array.isArray(card)) return [];
        const [name, setCode, collectorNumber, imageUrl] = card;
        return [{ id, name, setCode, collectorNumber, imageUrl }];
      });
      state = cards.length === ids.length ? 'ready' : 'partial';
    } catch {
      state = 'partial';
    }
  }
</script>

<div class="cover-picker">
  <label>
    <span>代表卡（選填）</span>
    {#if state === 'idle'}
      <button type="button" onclick={loadChoices} {disabled}>選擇代表卡</button>
    {:else}
      <select bind:value disabled={disabled || state === 'loading'}>
        <option value="">由系統挑選</option>
        {#each cards as card (card.id)}
          <option value={String(card.id)}>{card.name}（{card.setCode} {card.collectorNumber}）</option>
        {/each}
      </select>
    {/if}
  </label>
  {#if state === 'loading'}<p role="status">載入牌組卡牌…</p>{/if}
  {#if state === 'partial'}
    <p role="status">部分卡牌未能載入，仍可使用系統挑選。</p>
    <button type="button" onclick={loadChoices} {disabled}>重新載入卡牌</button>
  {/if}
  {#if selected}
    <img src={cardThumb(selected.imageUrl)} use:retryImg={selected.imageUrl}
         alt={selected.name} loading="lazy" decoding="async" width="48" height="67"
         data-stadium-side={twoCardStadiumSide(selected.id) ?? undefined} />
  {/if}
</div>

<style>
  .cover-picker { display: grid; justify-items: start; gap: 6px; margin: 10px 0; min-width: 0; }
  label { display: grid; justify-items: start; gap: 5px; width: 100%; font-size: .875rem; }
  select, button { max-width: 100%; min-height: 40px; padding: 5px 9px; border-radius: 8px; border: 1px solid var(--ui-border); background: var(--ui-input-bg); color: inherit; font: inherit; }
  select { width: 100%; }
  p { margin: 0; opacity: .8; font-size: .8rem; }
  img { border-radius: 4px; object-fit: contain; }
  img[data-stadium-side] { object-fit: cover; }
  img[data-stadium-side="0"] { object-position: left center; }
  img[data-stadium-side="1"] { object-position: right center; }
</style>
