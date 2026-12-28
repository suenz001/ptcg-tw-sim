<script lang="ts">
  import { base } from '$app/paths';
  import type { PageData } from './$types';
  import SetDirectory from '$lib/components/SetDirectory.svelte';
  let { data }: { data: PageData } = $props();
</script>

<SetDirectory
  title="卡包目錄"
  path="/card/sets/"
  description="寶可夢集換式卡牌（PTCG）繁體中文版標準賽 H / I / J 標卡包目錄，依發售日排列，可查看每個卡包收錄的全部卡牌。"
  crumbs={[{ href: `${base}/cards`, text: '卡牌資料庫' }]}
  items={data.sets.map((s) => ({ href: `${base}/card/sets/${s.code}/`, text: s.name, sub: [s.code, s.releaseDate, `${s.n} 張`].filter(Boolean).join('・') }))}
/>
