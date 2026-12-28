<script lang="ts">
  // ⭐v6.485 牌組編輯器「🎲 測抽」視窗（站長同意的建議 #3）。邏輯全在 $lib/decks/opening-hand.ts（純函式）。
  // ・獨立元件、自己的樣式：牌組編輯器的桌機 CSS 有逐字指紋守衛（test-v6213），放在這裡不影響它。
  // ・點背景關閉用透明按鈕（與「牌組戰績」視窗同一個做法：不會多出 a11y 警告）；手機開著時背景不捲（pageScrollLock）。
  import type { Card } from '$lib/cards/types';
  import { pageScrollLock } from '$lib/page-scroll-lock';
  import { retryImg } from '$lib/img-retry';
  import { cardThumb } from '$lib/cards/thumb';
  import { expandDeck, dealOpening, drawOne, classifyOpening, basicInOpeningProb, isBasicOf, cardOdds, type SimState } from '$lib/decks/opening-hand';

  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）
  let { entries, onclose } = $props<{ entries: { card: Card; count: number }[]; onclose: () => void }>();

  const deck = $derived(expandDeck(entries));
  const basicCount = $derived(deck.filter((d) => isBasicOf(d.card)).length);
  const prob = $derived(basicInOpeningProb(deck.length, basicCount));
  let st = $state<SimState>({ hand: [], prizes: [], deck: [] });
  let showPrizes = $state(false);
  let rounds = $state(0);   // 這次開視窗後重抽了幾次（顯示用）

  function deal() { st = dealOpening(deck); showPrizes = false; rounds += 1; }
  function draw() { st = drawOne(st); }
  deal();

  let showOdds = $state(false);
  const odds = $derived(showOdds ? cardOdds(deck) : []);
  const kind = $derived(classifyOpening(st.hand.slice(0, 7)));
  const pct = (x: number) => (x * 100).toFixed(1) + '%';
</script>

<div use:pageScrollLock class="ohs-overlay">
  <button class="ohs-backdrop" data-scroll-outside onclick={onclose} aria-label="關閉測抽視窗"></button>
  <div class="ohs-inner" role="dialog" aria-modal="true" aria-label="測抽">
    <button class="ohs-close" onclick={onclose} aria-label="關閉">×</button>
    <h3 class="ohs-title">🎲 測抽</h3>
    <p class="ohs-meta">
      牌組 {deck.length} 張・基礎寶可夢 {basicCount} 張・起手有基礎寶可夢的機率 <strong>{pct(prob)}</strong>
      {#if rounds > 1}<span class="ohs-round">（第 {rounds} 次）</span>{/if}
    </p>
    <!-- ⭐v6.501 手機：標題列與按鈕列固定，只有中間這一段（手牌＋獎賞卡）可以捲 ⇒ 按鈕永遠在同一個位置 -->
    <div class="ohs-body">
    {#if kind === 'none'}
      <p class="ohs-warn">⚠ 起手沒有基礎寶可夢：實戰要把手牌洗回去重抽（對手可以多抽 1 張）。</p>
    {:else if kind === 'burst-only'}
      <p class="ohs-note">起手沒有基礎寶可夢，但有可以用【瞬間爆發力】放到戰鬥場的寶可夢。</p>
    {/if}

    <h4 class="ohs-h">手牌（{st.hand.length} 張）</h4>
    <div class="ohs-grid">
      {#each st.hand as h, i (h.key)}
        <figure class="ohs-card" class:basic={isBasicOf(h.card)} class:drawn={i >= 7} title={h.card.name}>
          <img use:retryImg={h.card.imageUrl} src={cardThumb(h.card.imageUrl)} alt={h.card.name} loading="lazy" />
          <figcaption>{h.card.name}</figcaption>
        </figure>
      {/each}
    </div>

    <h4 class="ohs-h">
      獎賞卡（{st.prizes.length} 張）
      <button class="ohs-link" onclick={() => (showPrizes = !showPrizes)}>{showPrizes ? '蓋回去' : '翻開看看'}</button>
    </h4>
    <div class="ohs-grid ohs-prizes">
      {#each st.prizes as p (p.key)}
        <figure class="ohs-card" title={showPrizes ? p.card.name : '獎賞卡'}>
          {#if showPrizes}
            <img use:retryImg={p.card.imageUrl} src={cardThumb(p.card.imageUrl)} alt={p.card.name} loading="lazy" />
            <figcaption>{p.card.name}</figcaption>
          {:else}
            <div class="ohs-back" aria-label="蓋著的獎賞卡"></div>
          {/if}
        </figure>
      {/each}
    </div>

    <h4 class="ohs-h">每張卡的機率 <button class="ohs-link" aria-expanded={showOdds} onclick={() => (showOdds = !showOdds)}>{showOdds ? '收起' : '打開'}</button></h4>
    {#if showOdds}
      <table class="ohs-odds">
        <thead><tr><th>卡名</th><th>張數</th><th>起手有</th><th>獎賞卡有</th></tr></thead>
        <tbody>{#each odds as o (o.name)}<tr><td>{o.name}</td><td>{o.count}</td><td>{pct(o.hand)}</td><td>{pct(o.prize)}</td></tr>{/each}</tbody>
      </table>
    {/if}

    </div>

    <div class="ohs-actions">
      <button class="ohs-btn primary" onclick={deal}>🔄 重新洗牌<span class="ohs-long">再抽</span></button>
      <button class="ohs-btn" onclick={draw} disabled={st.deck.length === 0}>➕ 再抽 1 張<span class="ohs-sub">（牌庫剩 {st.deck.length}）</span></button>
      <button class="ohs-btn" onclick={onclose}>關閉</button>
    </div>
  </div>
</div>

<style>
  .ohs-overlay { position: fixed; inset: 0; z-index: 100; display: flex; align-items: flex-start; justify-content: center; padding: calc(var(--safe-top, 0px) + 1.5rem) 0.75rem calc(var(--safe-bottom, 0px) + 1.5rem); overflow-y: auto; }   /* ⭐v6.598 底部讓開 iPhone 底部橫條 */
  .ohs-backdrop { position: fixed; inset: 0; border: 0; padding: 0; margin: 0; background: rgba(0, 0, 0, 0.72); cursor: pointer; }
  .ohs-inner {
    position: relative; overscroll-behavior: contain; width: 100%; max-width: 860px; box-sizing: border-box;
    background: var(--ui-bg-elev, #fff); color: var(--ui-text, #222); border: 1px solid var(--ui-border, #ddd);
    border-radius: 12px; padding: 1.1rem 1.2rem 1.2rem; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.35);
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', 'Noto Sans TC', sans-serif;
  }
  .ohs-close { position: absolute; top: 0.8rem; right: 0.8rem; width: 2.4rem; height: 2.4rem; border-radius: 50%; border: 1px solid var(--ui-border, #ddd); background: var(--ui-bg-sunken, #f4f4f4); color: inherit; font-size: 1.3rem; line-height: 1; cursor: pointer; }
  .ohs-title { margin: 0 0 0.4rem; font-size: 1.15rem; }
  .ohs-meta { margin: 0 3rem 0.6rem 0; font-size: 0.9rem; color: var(--ui-text-muted, #555); line-height: 1.5; }
  .ohs-meta strong { color: var(--ui-text, #222); }
  .ohs-round { margin-left: 0.3rem; }
  .ohs-warn { margin: 0 0 0.6rem; padding: 0.5rem 0.75rem; border-radius: 8px; background: rgba(220, 60, 40, 0.12); color: #b42318; font-weight: 700; font-size: 0.92rem; }
  .ohs-note { margin: 0 0 0.6rem; padding: 0.5rem 0.75rem; border-radius: 8px; background: rgba(61, 187, 122, 0.14); font-size: 0.9rem; }
  .ohs-h { display: flex; align-items: center; gap: 0.6rem; margin: 0.6rem 0 0.4rem; font-size: 0.95rem; }
  .ohs-link { border: 0; background: none; padding: 0; color: var(--ui-link, #2563eb); font: inherit; font-size: 0.85rem; cursor: pointer; text-decoration: underline; }
  .ohs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
  .ohs-card { margin: 0; display: flex; flex-direction: column; gap: 3px; min-width: 0; }
  .ohs-card img, .ohs-back { width: 100%; aspect-ratio: 63 / 88; border-radius: 6px; object-fit: cover; background: var(--ui-bg-sunken, #eee); display: block; }
  .ohs-back { background: #06477e url('../assets/pokemon-card-back.jpg') center / cover no-repeat; border: 2px solid #1e3a8a; box-sizing: border-box; }
  .ohs-card.basic img { outline: 3px solid #3dbb7a; outline-offset: -1px; }
  .ohs-card.drawn img { outline: 3px dashed #f59e0b; outline-offset: -1px; }
  .ohs-card figcaption { font-size: 0.72rem; line-height: 1.25; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ohs-odds { width: 100%; border-collapse: collapse; font-size: .88rem; font-variant-numeric: tabular-nums; }
  .ohs-odds th, .ohs-odds td { padding: .35rem .4rem; text-align: right; border-bottom: 1px solid var(--ui-border, #ddd); white-space: nowrap; }
  .ohs-odds th:first-child, .ohs-odds td:first-child { text-align: left; white-space: normal; overflow-wrap: anywhere; }
  .ohs-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 1rem; }
  .ohs-btn { padding: 0.55rem 1rem; border-radius: 8px; border: 1px solid var(--ui-border, #ccc); background: var(--ui-bg-sunken, #f4f4f4); color: inherit; font: inherit; font-size: 0.92rem; cursor: pointer; }
  .ohs-btn.primary { background: #3dbb7a; border-color: #3dbb7a; color: #fff; font-weight: 700; }
  .ohs-btn:disabled { opacity: 0.5; cursor: default; }
  /* ⭐v6.501 手機（玩家回報）：視窗高度原本跟著內容變，抽到第 8 張、出現提示時按鈕位置就跳，要捲動才按得到。
     ⇒ 視窗固定佔滿整個手機畫面（高度不隨內容變），標題列與按鈕列固定，只有中間的手牌／獎賞卡區可以捲；
       三顆按鈕排成一列、固定高度，可以一直連按；卡圖與提示字縮小。 */
  @media (max-width: 600px) {
    .ohs-overlay { padding: 0; align-items: stretch; overflow: hidden; }
    .ohs-inner {
      height: 100vh; height: 100dvh; max-width: none; border-radius: 0; border: 0;
      display: flex; flex-direction: column;
      padding: calc(var(--safe-top, 0px) + 0.6rem) 0.75rem calc(var(--safe-bottom, 0px) + 0.6rem);
    }
    .ohs-close { top: calc(var(--safe-top, 0px) + 0.45rem); right: 0.6rem; width: 2.2rem; height: 2.2rem; }
    .ohs-title { font-size: 1rem; margin-bottom: 0.25rem; }
    .ohs-meta { font-size: 0.78rem; margin-bottom: 0.35rem; line-height: 1.4; }
    .ohs-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
    .ohs-warn, .ohs-note { font-size: 0.78rem; padding: 0.35rem 0.6rem; margin-bottom: 0.4rem; }
    .ohs-h { font-size: 0.85rem; margin: 0.4rem 0 0.3rem; }
    .ohs-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 5px; }
    .ohs-card figcaption { font-size: 0.62rem; }
    .ohs-prizes { grid-template-columns: repeat(6, minmax(0, 1fr)); }   /* 6 張獎賞排成一列 */
    .ohs-actions { flex: 0 0 auto; flex-wrap: nowrap; gap: 0.4rem; margin-top: 0.5rem; }
    .ohs-btn { flex: 1 1 0; min-width: 0; height: 52px; padding: 0 0.3rem; font-size: 14px; line-height: 1.2;
      display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .ohs-btn.primary { flex-grow: 1.2; }
    .ohs-long { display: none; }
    .ohs-sub { font-size: 11px; font-weight: 400; opacity: 0.85; }
  }
</style>
