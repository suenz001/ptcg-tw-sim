<script lang="ts">
  /**
   * ⭐v6.726 被邀請方的確認視窗；⭐v6.774 分對戰與觀戰、顯示剩餘時間；一律是上方小視窗，不擋後面的畫面。
   *   一定顯示邀請人、房名、房主（讓玩家看得到是哪一間房再決定）。本元件不發請求。
   */
  import type { RoomInvitePick } from './room-invite';

  let {
    pick, now, busy = false, askEnd = '', onjoin, ondismiss,
  }: {
    pick: RoomInvitePick;
    now: number;
    busy?: boolean;
    /** 非空 ⇒ 接受前先問要不要結束目前這一局（例：「AI 對戰」）。 */
    askEnd?: string;
    onjoin: () => void;
    ondismiss: () => void;
  } = $props();
  let asking = $state(false);
  const inviteId = $derived(pick.invite.id);   // pick 每秒都是新物件 ⇒ 只看 ID，否則確認畫面會每秒被收掉
  $effect(() => { void inviteId; asking = false; });
  const left = $derived.by(() => { const s = Math.max(0, Math.ceil((pick.invite.expAt - now) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); });
  const watch = $derived(pick.invite.kind === 'watch');
</script>

<div class="rip-backdrop" role="presentation">
  <div class="rip-card" role="dialog" aria-labelledby="rip-title">
    <div class="rip-title" id="rip-title" role="alert">{asking ? `結束目前的${askEnd}？` : `${watch ? '👁' : '⚔️'} ${pick.invite.from} 邀請你${watch ? '觀戰' : '對戰'}`}</div>
    <p class="rip-room"><span>🏠 {pick.roomName}<span class="rip-host">（房主：{pick.hostName}）</span></span><span class="rip-left">剩 {left}</span></p>
    <div class="rip-actions">
      {#if asking}
        <button class="rip-btn rip-no" type="button" disabled={busy} onclick={() => { asking = false; }}>繼續{askEnd}</button>
        <button class="rip-btn rip-yes" type="button" disabled={busy} onclick={onjoin}>{busy ? '進房中…' : '結束並進房'}</button>
      {:else}
        <button class="rip-btn rip-no" type="button" disabled={busy} onclick={ondismiss}>先不要</button>
        <button class="rip-btn rip-yes" type="button" disabled={busy} onclick={() => { if (askEnd) asking = true; else onjoin(); }}>{busy ? '進房中…' : '接受'}</button>
      {/if}
    </div>
  </div>
</div>

<style>
  /* 站長 2026-12-29：不管在大廳還是牌桌，一律放上方、不擋後面的畫面 */
  .rip-backdrop { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: flex-start; justify-content: center; padding: calc(8px + var(--safe-top, 0px)) 10px 10px; pointer-events: none; }
  .rip-card {
    font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif;
    width: min(420px, 100%); box-sizing: border-box; padding: 12px 14px; border-radius: 14px;
    background: #16261c; border: 2px solid #4ca06e; color: #e4efe7;
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.45); pointer-events: auto;
  }
  .rip-title { font-size: 1rem; font-weight: 800; overflow-wrap: anywhere; }
  .rip-room { display: flex; gap: 10px; justify-content: space-between; margin: 4px 0 8px; font-size: .92rem; overflow-wrap: anywhere; }
  .rip-host { font-size: .8rem; opacity: .8; }
  .rip-left { flex: none; font-weight: 700; }
  .rip-actions { display: flex; gap: 10px; }
  .rip-btn { flex: 1; min-height: 44px; padding: 6px 12px; border-radius: 10px; font-size: 1rem; font-weight: 700; cursor: pointer; }
  .rip-no { background: transparent; color: #cfe8d6; border: 1px solid #5f8a6d; }
  .rip-yes { background: #2f7d4c; color: #fff; border: 1px solid #4ca06e; }
  .rip-btn:disabled { opacity: .5; cursor: not-allowed; }
  :global(html[data-theme='light']:not([data-battle-view])) .rip-card { background: #fff; color: #1d2b22; border-color: #2f7d4c; }
  :global(html[data-theme='light']:not([data-battle-view])) .rip-no { color: #1f4a30; border-color: #8cc4a0; }
</style>
