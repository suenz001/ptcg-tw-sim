<script lang="ts">
  // v6.773 卡包目錄頁（/card/sets/ 與 /card/sets/[code]/ 共用）：純文字連結清單，不載卡圖。顏色讀 layout 的 --ui-* 色票。
  import { base } from '$app/paths';
  interface Item { href: string; text: string; sub: string }
  let { title, path, description, crumbs, items }: { title: string; path: string; description: string; crumbs: { href: string; text: string }[]; items: Item[] } = $props();
  const fullTitle = $derived(`${title}｜PTCG 卡牌資料庫`);
  const pageUrl = $derived(`https://www.ptcg-tw-sim.com${path}`);
</script>

<svelte:head>
  <title>{fullTitle}</title>
  <meta name="description" content={description} />
  <link rel="canonical" href={pageUrl} />
  <meta name="robots" content="index,follow" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content={fullTitle} />
  <meta property="og:description" content={description} />
  <meta property="og:image" content="https://www.ptcg-tw-sim.com/og-image.png" />
</svelte:head>

<main class="dir">
  <nav class="crumb"><a href="{base}/">首頁</a>{#each crumbs as c} ／ <a href={c.href}>{c.text}</a>{/each} ／ <span>{title}</span></nav>
  <h1>{title}</h1>
  <ul>
    {#each items as i}<li><a href={i.href}><span class="t">{i.text}</span><span class="s">{i.sub}</span></a></li>{/each}
  </ul>
</main>

<style>
  .dir { max-width: 1080px; margin: 0 auto; padding: calc(16px + var(--safe-top, 0px)) 18px 48px; color: var(--ui-text, #1d1d1f); }
  .crumb { font-size: 13px; color: var(--ui-text-muted, #666); }
  .crumb a { display: inline-block; padding: 10px 8px; color: var(--ui-link, #c0392b); text-decoration: none; }
  .crumb a:first-child { margin-left: -8px; }
  h1 { font-size: 22px; margin: 8px 0 16px; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 8px; }
  li a { display: flex; flex-direction: column; justify-content: center; min-height: 44px; padding: 8px 12px; border: 1px solid var(--ui-border, #e3e3e6); border-radius: 10px; background: var(--ui-bg-elev, #fff); color: inherit; text-decoration: none; }
  li a:hover { border-color: var(--ui-link, #c0392b); }
  .t { font-weight: 600; }
  .s { font-size: 12px; color: var(--ui-text-muted, #666); }
</style>
