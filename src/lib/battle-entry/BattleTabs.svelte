<script lang="ts">
  // ⭐v6.778 對戰、積分賽、錦標賽三頁最上面共用的分頁列（站長 2026-12-30 確認的版面）。三個網址都保留，分頁就是連結。
  //   手機沒有頂端列 ⇒ 分頁列上面多一行站名＋版本更新按鈕（電腦在頂端列已經有）。
  import { base } from '$app/paths';
  import { VERSION } from '$lib/version';
  import { runHardRefresh } from '$lib/site-theme';
  let { active }: { active: 'game' | 'ranked' | 'tournament' } = $props();
</script>

<div class="bt">
  <div class="bt-top">
    <span class="bt-name">PTCG 實體賽事演練</span>
    <button type="button" class="bt-ver" onclick={() => runHardRefresh()} aria-label="目前版本 {VERSION}，按下更新到最新版本">v{VERSION} <span aria-hidden="true">🔄</span></button>
  </div>
  <h1 class="bt-h1">{active === 'game' ? '對戰' : active === 'ranked' ? '積分賽' : '錦標賽・社群賽'}</h1>
  <nav class="bt-tabs" aria-label="對戰分頁">
    <a href="{base}/game" class:on={active === 'game'} aria-current={active === 'game' ? 'page' : undefined}>⚔️ 對戰</a>
    <a href="{base}/ranked" class:on={active === 'ranked'} aria-current={active === 'ranked' ? 'page' : undefined}>🎖️ 積分賽</a>
    <a href="{base}/tournament" class:on={active === 'tournament'} aria-current={active === 'tournament' ? 'page' : undefined}>🏆 錦標賽<span class="bt-more">・社群賽</span></a>
  </nav>
</div>

<style>
  /* ⭐v6.779 由分頁列統一大廳外框，保留桌面捲軸空間，避免短頁和長頁切換時橫移。 */
  :global(html:not([data-battle-view]):has(main > .bt)) { scrollbar-gutter: stable; }
  :global(html:not([data-battle-view]) body main.be-hub) {
    box-sizing: border-box;
    max-width: 1248px !important; /* 蓋過 LobbyUnify 的 1200px，扣除兩側內距後內容仍有 1200px。 */
    margin: 0 auto !important;
    padding: 24px 24px 40px;
  }
  :global(html:not([data-battle-view]):not([data-ui-wide]) body main.be-hub) {
    padding: calc(12px + var(--safe-top, 0px)) 12px 24px !important;
  }
  .bt { margin: 0 0 16px; font-family: system-ui, -apple-system, 'Noto Sans TC', 'Microsoft JhengHei', sans-serif; }
  .bt-top { display: none; }
  .bt-h1 { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  .bt-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 6px; border-radius: 16px; background: var(--ui-bg-sunken); border: 1px solid var(--ui-border); }
  .bt-tabs a { display: flex; align-items: center; justify-content: center; min-height: 48px; min-width: 0; border-radius: 12px; color: var(--ui-text-muted); font-size: 17px; font-weight: 700; text-decoration: none; white-space: nowrap; -webkit-tap-highlight-color: transparent; }
  .bt-tabs a:hover { background: var(--ui-accent-soft); color: var(--ui-text); }
  .bt-tabs a.on { background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  .bt-tabs a:focus-visible, .bt-ver:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
  :global(html:not([data-ui-wide])) .bt { margin-bottom: 10px; }
  :global(html:not([data-ui-wide])) .bt-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
  .bt-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ui-text); font-size: 15px; font-weight: 700; }
  .bt-ver { flex: none; min-height: 44px; padding: 4px 14px; border: 1px solid var(--ui-border); border-radius: 12px; background: var(--ui-bg-elev); color: var(--ui-text); font: inherit; font-size: 14px; font-weight: 700; white-space: nowrap; cursor: pointer; }
  :global(html:not([data-ui-wide])) .bt-tabs { padding: 4px; border-radius: 14px; }
  :global(html:not([data-ui-wide])) .bt-tabs a { min-height: 44px; font-size: 15px; border-radius: 10px; }
  @media (max-width: 599px) { .bt-more { display: none; } }
  @media (max-width: 359px) { .bt-tabs a { font-size: 13px; } }
</style>
