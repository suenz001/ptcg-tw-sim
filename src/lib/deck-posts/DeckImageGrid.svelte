<script lang="ts">
  import { cardThumb } from '$lib/cards/thumb';
  import { retryImg } from '$lib/img-retry';
  import { DECK_IMAGE_COLUMNS, type DeckImageCard } from '$lib/decks/deck-image';

  let { cards, onZoom }: {
    cards: readonly (DeckImageCard & { key: string })[];
    onZoom: (key: string) => void;
  } = $props();
</script>

<ul class="deck-image-grid" aria-label="牌組卡圖" style:--columns={DECK_IMAGE_COLUMNS}>
  {#each cards as card (card.key)}
    <li>
      {#if card.imageUrl}
        <button type="button" onclick={() => onZoom(card.key)} aria-label={card.name + '，' + card.count + ' 張，看大圖'}>
          <img src={cardThumb(card.imageUrl)} use:retryImg={card.imageUrl} alt={card.name} loading="lazy" decoding="async" width="245" height="342" data-stadium-side={card.stadiumSide} />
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
    /* ⭐v6.708 固定一排 7 張（站長裁定），窄螢幕也不改欄數；minmax(0, 1fr) 讓卡片跟著縮、不撐出橫向捲動 */
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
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
  img[data-stadium-side] { object-fit: cover; }
  img[data-stadium-side="0"] { object-position: left center; }
  img[data-stadium-side="1"] { object-position: right center; }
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
  /* ⭐v6.708 固定 7 欄後手機每格只有約 33～43px：查不到的卡的卡名最多 3 行、字級跟著寬度縮，不撐高格子（審查 P3-1） */
  .missing { display: grid; place-items: center; overflow: hidden; }
  .name {
    max-width: 95%; padding: .2em; text-align: center; font-size: clamp(.5rem, 1.9vw, .7rem); line-height: 1.15; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden;
  }
</style>
