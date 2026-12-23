<script lang="ts">
  // ⭐v6.755 對戰中的錦標賽報到視窗（玩家建議，站長 2026-12-23）。放在畫面上方、不蓋住整個畫面：牌局照常進行，不必離開對戰就能報到。
  //   資料與請求都由對戰頁傳進來（沿用原本每 60 秒一次的進場提醒查詢，不增加請求）。
  import { base } from '$app/paths';
  let { name, leftMs, busy, error, done, oncheckin, onlater }: { name: string; leftMs: number; busy: boolean; error: string; done: boolean; oncheckin: () => void; onlater: () => void } = $props();
  const left = $derived(Math.max(0, Math.ceil(leftMs / 1000)));
</script>

<div class="cip" role="alertdialog" aria-label="錦標賽報到">
  {#if done}
    <h3>✅ 報到完成</h3>
    <p>「{name}」輪到進場時，這裡會再提醒。逾時沒有進場會判負，請留意時間。</p>
    <div class="cip-b"><button type="button" class="go" onclick={onlater}>知道了</button></div>
  {:else}
    <h3>🏆 錦標賽開放報到</h3>
    <p>「{name}」<b class="cip-t">剩 {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</b><br />逾時沒有報到就不能參賽。按下報到不會離開目前的對戰。</p>
    {#if error}<p class="cip-e">{error}　<a href="{base}/tournament">到錦標賽頁報到</a></p>{/if}
    <div class="cip-b"><button type="button" class="go" disabled={busy} onclick={oncheckin}>{busy ? '報到中…' : '立即報到'}</button><button type="button" disabled={busy} onclick={onlater}>稍後</button></div>
  {/if}
</div>

<style>
  .cip { position: fixed; top: calc(12px + var(--safe-top, 0px)); left: 50%; transform: translateX(-50%); z-index: 99991; width: min(360px, calc(100vw - 24px)); box-sizing: border-box; padding: 14px 16px; border-radius: 14px; border: 2px solid var(--ui-accent, #236447); background: var(--ui-bg-elev, #fff); color: var(--ui-text, #111); box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45); font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }
  h3 { margin: 0 0 6px; font-size: 16px; }
  p { margin: 0; font-size: 14px; line-height: 1.6; overflow-wrap: anywhere; }
  .cip-t { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .cip-e { margin-top: 6px; font-weight: 600; }
  .cip-e a { color: var(--ui-link, #1c5a3e); }
  .cip-b { display: flex; gap: 8px; margin-top: 10px; }
  .cip-b button { flex: 1; min-height: 44px; margin: 0; border-radius: 10px; border: 1px solid var(--ui-border, #bbb); background: var(--ui-bg-sunken, #eee); color: inherit; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
  .cip-b .go { border-color: transparent; background: var(--ui-chip-active-bg, #236447); color: var(--ui-chip-active-text, #fff); }
  .cip-b button:disabled { opacity: 0.6; cursor: default; }
  .cip-b button:focus-visible { outline: 2px solid var(--ui-accent, #236447); outline-offset: 2px; }
</style>
