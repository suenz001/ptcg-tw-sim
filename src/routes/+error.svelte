<script lang="ts">
  /** ⭐v6.775 錯誤畫面：頁面程式載入失敗 ⇒ 自動逐檔重抓一次；真的修好才重新整理；救不回來 ⇒ 留按鈕與代碼，什麼都不清。 */
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { base } from '$app/paths';
  import { lastLoadError, markRescued, mayAutoRescue, repairAssets } from '$lib/load-rescue';
  import { hardRefreshNow } from '$lib/hard-refresh';

  const gone = $derived(page.status === 404);
  let busy = $state(false), code = $state('');
  async function rescue(auto = false) {
    if (busy) return;
    busy = true;
    if (!markRescued() && auto) { busy = false; return; }   // 記不住已經修過 ⇒ 不自動修，免得一直重來
    const r = await repairAssets(new URL(base + '/', location.href).href).catch(() => 'failed' as const);
    if (r === 'failed' && auto) { busy = false; return; }   // 沒修好 ⇒ 不自動重新整理
    if (r === 'newer') await hardRefreshNow(); else location.reload();
    setTimeout(() => { busy = false; }, 6000);   // 沒有換頁成功 ⇒ 按鈕要能再按
  }
  onMount(() => { code = lastLoadError(); if (!gone && mayAutoRescue()) void rescue(true); });
</script>

<main class="lerr">
  <h1>{gone ? '找不到這個頁面' : busy ? '重新載入中…' : '頁面沒有載入成功'}</h1>
  {#if gone}<a class="lerr-btn" href="{base}/">回首頁</a>
  {:else}
    <button class="lerr-btn" type="button" disabled={busy} onclick={() => void rescue()}>重新載入</button>
    {#if code}<p class="lerr-code">{code}</p>{/if}
  {/if}
</main>

<style>
  .lerr { min-height: 60vh; display: grid; place-content: center; justify-items: center; gap: 16px; padding: 24px; text-align: center; color: var(--ui-text, #202824); font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }
  .lerr h1 { margin: 0; font-size: 1.3rem; }
  .lerr-btn { display: inline-grid; place-items: center; min-width: 160px; min-height: 48px; padding: 0 20px; border: 0; border-radius: 10px; background: #2f7d4c; color: #fff; font: inherit; font-weight: 700; text-decoration: none; cursor: pointer; }
  .lerr-btn:disabled { opacity: .6; cursor: default; }
  .lerr-code { margin: 0; max-width: 90vw; font-size: .8rem; opacity: .75; overflow-wrap: anywhere; }
</style>
