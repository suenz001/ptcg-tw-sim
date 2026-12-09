<script lang="ts">
  import { cardThumb } from '$lib/cards/thumb';
  import { retryImg } from '$lib/img-retry';
  import { deckImageLayout, type DeckImageCard } from '$lib/decks/deck-image';

  let { cards, onZoom }: {
    cards: readonly (DeckImageCard & { key: string })[];
    onZoom: (key: string) => void;
  } = $props();

  const columns = $derived(deckImageLayout(cards.length).columns);
</script>

<ul class="deck-image-grid" aria-label="牌組卡圖" style:--columns={columns}>
  {#each cards as card (card.key)}
    <li>
      {#if card.imageUrl}
        <button type="button" onclick={() => onZoom(card.key)} aria-label={card.name + '，' + card.count + ' 張，看大圖'}>
          <img src={cardThumb(card.imageUrl)} use:retryImg={card.imageUrl} alt={card.name} loading="lazy" decoding="async" width="245" height="342" />
          <span class="count" aria-hidden="true">{card.count}</span>
        </button>
      {:else}
        <div class="missing">
          <span class="name">{card.name}</span>
          <span class="count" aria-label={card.count + ' 張'}>{card.count}</span>
        </div>
      {/if}
    </li>
  {/each}
</ul>

<style>
  .deck-image-grid {
    --gap: clamp(3px, 0.65vw, 6px);
    box-sizing: border-box;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(max(52px, calc((100% + var(--gap)) / var(--columns) - var(--gap))), 1fr));
    gap: var(--gap);
    width: 100%;
    margin: 0;
    padding: var(--gap);
    list-style: none;
    background: #e8e8e8;
    border-radius: 6px;
  }
  li { min-width: 0; }
  button, .missing {
    box-sizing: border-box;
    position: relative;
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: 5px;
    aspect-ratio: 63 / 88;
    background: #3c4240;
    color: #fff;
  }
  button { cursor: pointer; }
  button:focus-visible { outline: 2px solid #236447; outline-offset: 1px; z-index: 1; }
  img { display: block; width: 100%; height: 100%; object-fit: contain; border-radius: inherit; }
  .count {
    position: absolute;
    right: 3.3%;
    bottom: 2.4%;
    display: grid;
    place-items: center;
    min-width: 1.2em;
    min-height: 1.2em;
    width: 23%;
    aspect-ratio: 1;
    border-radius: 4px;
    background: rgba(0, 0, 0, .85);
    font-size: clamp(.68rem, 2.9vw, 1.15rem);
    line-height: 1;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .missing { display: grid; place-items: center; }
  .name { max-width: 95%; padding: .2em; text-align: center; font-size: .7rem; overflow-wrap: anywhere; }
</style>
