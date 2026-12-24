<!--
  ⭐v6.758 對戰紀錄的一列（時間軸版）。桌機、手機直式、錦標賽戰報共用，資料來自 log_view.ts。
    compact＝手機直式：同一個動作的結果接在同一行。lead＝列首的附加按鈕（回放的 ↗）。
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { LogViewRow } from './log_view';
  import { tokenizeLogMessage } from './log_format';
  let { row, me = null, cards, players, time = '', compact = false, lead, onCard }: {
    row: LogViewRow; me?: 0 | 1 | null; cards: string[]; players: readonly (string | null | undefined)[];
    time?: string; compact?: boolean; lead?: Snippet; onCard?: (name: string, iid?: string) => void;
  } = $props();
  const side = $derived(row.side === null ? 'none' : row.side === (me ?? 0) ? 'mine' : 'opp');
  /** 真的昏厥／拿到獎賞卡的那一句整句上色（「不會昏厥」「避免昏厥」這類不算） */
  const tone = (t: string) => /昏厥(?:$|，|（)/.test(t.replace(/(?:避免|不會|防止|不算|沒有寶可夢|未|不|已|而)昏厥/g, '')) ? 'ko' : /^(?:多)?獲得.*獎賞卡/.test(t) ? 'prize' : '';
</script>

{#snippet words(t: string)}{#each tokenizeLogMessage(t, cards, players) as k}{#if k.cls === 'log-card-link'}<button type="button" class="lr-card" onclick={() => onCard?.(k.text, k.iid)}>{k.text}</button>{:else}<span class={k.cls}>{k.text}</span>{/if}{/each}{/snippet}

{#if row.kind === 'turn'}
  <div class="lr lr-turn {side}" class:compact>{@render lead?.()}<b>第 {row.turn} 回合</b><span class="lr-name">{row.who}</span>{#if time}<small>{time}</small>{/if}</div>
{:else if row.kind === 'row'}
  <div class="lr lr-act {side} {row.tone}" class:check={row.check} class:compact class:has-head={!!row.head}>
    {#if row.head}<div class="lr-head {tone(row.head)}">{@render lead?.()}{#if row.priv}<span class="lr-priv" title="只有自己看得到">🔒</span>{/if}{#if row.who}<span class="lr-who">{row.who}</span>{/if}{@render words(row.head)}</div>{/if}
    {#each row.res as t, i}<div class="lr-res {tone(t)}">{#if !row.head && i === 0}{@render lead?.()}{#if row.priv}<span class="lr-priv" title="只有自己看得到">🔒</span>{/if}{#if row.who}<span class="lr-who">{row.who}</span>{/if}{/if}{@render words(t)}</div>{/each}
  </div>
{/if}

<style>
  .lr { --lr-side: #7f8fb3; --lr-bg: rgba(127,143,179,.14); min-width: 0; overflow-wrap: anywhere; word-break: normal; }
  .lr.mine { --lr-side: #5aa9ff; --lr-bg: rgba(90,169,255,.16); }
  .lr.opp { --lr-side: #ff9a6b; --lr-bg: rgba(255,154,107,.15); }
  .lr-turn { display: flex; align-items: baseline; gap: .5rem; padding: .35rem .5rem; margin-top: .3rem; background: var(--lr-bg); color: var(--lr-side); border-radius: 5px 5px 0 0; font-size: 1em; }
  .lr-turn b { flex: 0 0 auto; }
  .lr-name { color: #fff; font-weight: 700; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lr-turn small { margin-left: auto; flex: 0 0 auto; color: #8fa3c8; font-size: .82em; font-variant-numeric: tabular-nums; }
  .lr-act { margin-left: .45rem; padding: 0 .3rem .1rem .55rem; border-left: 2px solid var(--lr-side); color: #c9d5ee; }
  .lr-act.has-head { padding-top: .35rem; }
  .lr-act.check { border-left-style: dotted; border-left-color: #7f8fb3; }
  .lr-res { position: relative; padding-left: .8rem; color: #a3b2d2; font-size: .96em; }
  .lr-res::before { content: ''; position: absolute; left: .1rem; top: .68em; width: .4rem; border-top: 1px solid #5c73a3; }
  .lr-who { color: var(--lr-side); font-weight: 700; margin-right: .35em; }
  .lr-priv { margin-right: .2rem; opacity: .8; font-size: .85em; }
  .lr-card { display: inline; background: transparent; border: 0; padding: 0; margin: 0; font: inherit; font-weight: 600; color: #fff; cursor: pointer; line-height: inherit; text-align: left; min-height: 0; }
  .lr-res .lr-card { color: #d5dff5; }
  .lr-card:hover { text-decoration: underline; }
  .lr-card:focus-visible { outline: 1px dotted #a0d0ff; outline-offset: 2px; }
  .lr-act :global(.log-damage) { color: #ffab7a; font-weight: 700; }
  .lr-act :global(.log-status) { color: #d9a6f0; font-weight: 600; }
  .lr-act :global(.log-heal) { color: #8fdca0; font-weight: 600; }
  .ko, .ko .lr-card, .ko :global(span) { color: #ff8b8b; font-weight: 700; }
  .prize, .prize .lr-card, .prize :global(span) { color: #ffd35c; font-weight: 700; }
  .lr-act.win { margin: .35rem 0; padding: .4rem .5rem; border: 1px solid rgba(255,211,92,.55); border-radius: 5px; background: rgba(255,211,92,.12); }
  .lr-act.win .lr-head, .lr-act.win .lr-card { color: #ffd35c; font-weight: 700; }
  .lr-act.warn { border-left-color: #ffcf70; color: #ffcf70; }
  /* 手機直式：一個動作接成一行，結果之間用 › 隔開 */
  .lr-turn.compact { padding: .1rem .5rem; margin-top: 0; border-radius: 0; }
  .lr-act.compact { padding: .08rem .3rem .08rem .5rem; }
  .compact .lr-head, .compact .lr-res { display: inline; padding: 0; font-size: 1em; }
  .compact .lr-res::before { content: '›'; position: static; border: 0; width: auto; margin: 0 .35em; color: #5c73a3; font-weight: 400; }
  .lr-act.compact:not(.has-head) .lr-res:first-child::before { margin-left: 0; }
  /* 錦標賽戰報視窗在大廳裡，淺色主題要換深色字 */
  :global(html[data-theme='light']:not([data-battle-view])) .lr { --lr-side: #5b6b7d; --lr-bg: #eef1f4; }
  :global(html[data-theme='light']:not([data-battle-view])) .lr.mine { --lr-side: #1c5fa8; --lr-bg: #e3eefa; }
  :global(html[data-theme='light']:not([data-battle-view])) .lr.opp { --lr-side: #a8481a; --lr-bg: #fbeae1; }
  :global(html[data-theme='light']:not([data-battle-view])) :is(.lr-act, .lr-name, .lr-card, .lr-res .lr-card) { color: #1f2d27; }
  :global(html[data-theme='light']:not([data-battle-view])) :is(.lr-res, .lr-turn small) { color: #4d5c55; }
  :global(html[data-theme='light']:not([data-battle-view])) .lr-act :global(.log-damage) { color: #a8481a; }
  :global(html[data-theme='light']:not([data-battle-view])) .lr-act :global(.log-status) { color: #7a3a9a; }
  :global(html[data-theme='light']:not([data-battle-view])) .lr-act :global(.log-heal) { color: #1f7a3a; }
  :global(html[data-theme='light']:not([data-battle-view])) :is(.ko, .ko .lr-card, .ko :global(span)) { color: #b3261e; }
  :global(html[data-theme='light']:not([data-battle-view])) :is(.prize, .prize .lr-card, .prize :global(span), .win .lr-head, .win .lr-card) { color: #7a5600; }
</style>
