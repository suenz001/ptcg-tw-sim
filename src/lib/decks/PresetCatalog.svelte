<script lang="ts">
  import { onMount } from 'svelte';
  import type { Deck } from './types';
  import { PRESET_DECKS } from './presets';
  import { parsePresetCatalog } from './preset-catalog-shape';
  let { onupdate }: { onupdate: (decks: Deck[]) => void } = $props();
  let message = $state('');
  let busy = $state(false);
  let hasSnapshot = $state(false);
  let currentIds: string[] = [];
  let removed = $state(false);
  function adopt(items: Deck[]) {
    const ids = items.map(d => d.id);
    if (currentIds.some(id => !ids.includes(id))) removed = true;
    currentIds = ids; onupdate(items);
  }
  const apiRoot = (import.meta.env.VITE_ORACLE_API_URL || '').replace(/\/$/, '');
  const key = 'ptcg:managed-presets:v1:' + apiRoot;
  let lastAt = 0;
  async function refresh() {
    if (!apiRoot || busy) return;
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const r = await fetch(apiRoot + '/api/preset-decks', { signal: controller.signal });
      if (!r.ok) throw new Error('讀取失敗');
      const data = parsePresetCatalog(await r.json());
      if (!data) throw new Error('目錄格式錯誤');
      adopt(data.decks); message = ''; hasSnapshot = true;
      try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* 儲存空間不足仍可使用 */ }
    } catch { message = hasSnapshot ? '預設牌組更新失敗，正顯示可能過期的清單。' : '無法載入預設牌組，請重新載入。'; }
    finally { clearTimeout(timeout); busy = false; lastAt = Date.now(); }
  }
  onMount(() => {
    if (!apiRoot) { onupdate(PRESET_DECKS); return; }
    try {
      const data = parsePresetCatalog(JSON.parse(localStorage.getItem(key) || 'null'));
      // ⭐v6.740（站長 2026-12-20「我不想看到抖動」）：有上次的清單就直接用，背景靜默更新，不再顯示「正在更新」
      //   （原本每次進頁面都在頁首插一行提示、更新完又拿掉 ⇒ 整頁往下推再彈回）。只有失敗才提示。
      if (data) { adopt(data.decks); hasSnapshot = true; }
    } catch { /* 沒有快照，等待伺服器 */ }
    if (!hasSnapshot) message = '正在載入預設牌組…';
    void refresh();
    const wake = () => { if (document.visibilityState === 'visible' && Date.now() - lastAt > 60000) void refresh(); };
    document.addEventListener('visibilitychange', wake);
    return () => document.removeEventListener('visibilitychange', wake);
  });
</script>
<!-- ⭐v6.740：提示改成浮在畫面下方（position:fixed），出現或消失都不推動頁面版面 -->
{#if removed || message}
  <div class="preset-catalog-toast">
    {#if removed}<p role="status">預設牌組清單已更新；若已選牌組被下架，請重新選擇。進行中的對戰與已報名牌表仍保留。 <button onclick={() => { removed = false; }}>知道了</button></p>{/if}
    {#if message}<p role="status">{message} <button onclick={refresh} disabled={busy}>重新載入預組</button>{#if hasSnapshot}<button onclick={() => { message = ''; }}>知道了</button>{/if}</p>{/if}
  </div>
{/if}

<style>
  .preset-catalog-toast {
    position: fixed;
    left: 50%;
    transform: translateX(-50%);
    /* 手機底部有帳號導覽列 ⇒ 抬高；再加 iPhone 底部安全區 */
    bottom: calc(var(--safe-bottom, 0px) + 76px);
    z-index: 40;
    width: max-content;
    max-width: min(92vw, 560px);
    display: flex;
    flex-direction: column;
    gap: 6px;
    pointer-events: none;
  }
  .preset-catalog-toast p {
    pointer-events: auto;
    margin: 0;
    padding: 8px 12px;
    border-radius: 10px;
    background: var(--ui-bg-elev, #fff);
    color: var(--ui-text, #222);
    border: 1px solid var(--ui-border, rgba(0, 0, 0, 0.15));
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18);
    font-size: 0.9rem;
    line-height: 1.45;
  }
  .preset-catalog-toast button { margin-left: 6px; }
  /* ⭐v6.740（審查 P2）對戰畫面不顯示：浮動提示會蓋到手牌與行動按鈕（對戰中有上次的清單就夠用） */
  :global(html[data-battle-view]) .preset-catalog-toast { display: none; }
</style>
