<script lang="ts">
  import { cardThumb } from '$lib/cards/thumb';
  import { retryImg } from '$lib/img-retry';
  import { cardImageUrlFromId } from '$lib/profile/profile-api';
  import { coverRev, deckCoverId, type CoverDeck } from './deck-cover';
  let { deck, w }: { deck: CoverDeck | null; w: number } = $props();
  const raw = $derived((void $coverRev, cardImageUrlFromId(deckCoverId(deck))));
</script>

<span class="dt" style:width="{w}px" style:height="{Math.round(w * 1.396)}px" aria-hidden="true">{#if raw}{#key raw}<img src={cardThumb(raw)} use:retryImg={raw} alt="" loading="lazy" decoding="async" width={w} height={Math.round(w * 1.396)} />{/key}{/if}</span>

<style>
  .dt { flex: none; display: block; overflow: hidden; border-radius: 5px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); box-sizing: border-box; }
  .dt img { display: block; width: 100%; height: 100%; object-fit: cover; }
</style>
