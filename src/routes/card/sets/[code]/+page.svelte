<script lang="ts">
  import { base } from '$app/paths';
  import type { PageData } from './$types';
  import SetDirectory from '$lib/components/SetDirectory.svelte';
  let { data }: { data: PageData } = $props();
</script>

<SetDirectory
  title={`${data.set.name}（${data.set.code}）`}
  path={`/card/sets/${data.set.code}/`}
  description={`寶可夢集換式卡牌（PTCG）「${data.set.name}」（${data.set.code}）繁體中文卡牌列表，共 ${data.cards.length} 張，可查看每張卡的招式、特性與卡圖。`}
  crumbs={[{ href: `${base}/cards`, text: '卡牌資料庫' }, { href: `${base}/card/sets/`, text: '卡包目錄' }]}
  items={data.cards.map((c) => ({ href: `${base}/card/${c.id}/`, text: c.name, sub: c.no }))}
/>
