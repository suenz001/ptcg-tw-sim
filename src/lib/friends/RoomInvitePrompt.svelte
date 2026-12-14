<script lang="ts">
  /**
   * ⭐ v6.726 被邀請方的確認視窗（站長 2026-12-14：「對方視窗會出現確認按鈕」）。
   * 顯示邀請人、房名、房主（同 friend-rooms.ts 的安全規定：一定讓玩家看得到是哪一間房再決定）。
   * 本元件不發請求：「加入」走大廳既有的 handleJoinFromList（與房間列表上的加入鈕同一條路）。
   */
  import type { RoomInvitePick } from './room-invite';

  let {
    pick,
    blockedMsg = '',
    onjoin,
    ondismiss,
  }: {
    pick: RoomInvitePick;
    /** 非空 ⇒ 不能加入（例如還沒填玩家名稱），顯示原因並停用「加入」。 */
    blockedMsg?: string;
    onjoin: () => void;
    ondismiss: () => void;
  } = $props();
</script>

<div class="rip-backdrop" role="presentation">
  <div class="rip-card" role="dialog" aria-modal="true" aria-labelledby="rip-title">
    <div class="rip-title" id="rip-title">👥 好友邀請你一起對戰</div>
    <p class="rip-line"><b>{pick.invite.from}</b> 邀請你加入一般對戰房間</p>
    <p class="rip-room">🏠 {pick.roomName}<span class="rip-host">（房主：{pick.hostName}・房號 {pick.invite.roomId}）</span></p>
    {#if blockedMsg}<p class="rip-warn">{blockedMsg}</p>{/if}
    <div class="rip-actions">
      <button class="rip-btn rip-no" type="button" onclick={ondismiss}>不用了</button>
      <button class="rip-btn rip-yes" type="button" disabled={!!blockedMsg} onclick={onjoin}>✅ 加入房間</button>
    </div>
  </div>
</div>

<style>
  .rip-backdrop {
    position: fixed; inset: 0; z-index: 9000;
    display: flex; align-items: center; justify-content: center;
    padding: 16px; background: rgba(0, 0, 0, 0.55);
  }
  .rip-card {
    width: min(420px, 100%); padding: 18px 18px 14px; border-radius: 12px;
    background: #16261c; border: 1px solid #4ca06e; color: #e4efe7;
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.45);
  }
  .rip-title { font-size: 1.05rem; font-weight: 800; margin-bottom: 8px; }
  .rip-line { margin: 4px 0; font-size: .95rem; }
  .rip-room { margin: 6px 0 10px; font-size: .92rem; word-break: break-word; }
  .rip-host { font-size: .8rem; opacity: .8; }
  .rip-warn { margin: 4px 0 8px; font-size: .85rem; color: #ffcf7a; }
  .rip-actions { display: flex; gap: 10px; justify-content: flex-end; }
  .rip-btn { min-height: 40px; padding: 6px 16px; border-radius: 8px; font-size: .92rem; font-weight: 700; cursor: pointer; }
  .rip-no { background: transparent; color: #cfe8d6; border: 1px solid #5f8a6d; }
  .rip-yes { background: #2f7d4c; color: #fff; border: 1px solid #4ca06e; }
  .rip-yes:disabled { opacity: .5; cursor: not-allowed; }
  :global(html[data-theme='light']:not([data-battle-view])) .rip-card { background: #fff; color: #1d2b22; border-color: #8cc4a0; }
  :global(html[data-theme='light']:not([data-battle-view])) .rip-no { color: #1f4a30; border-color: #8cc4a0; }
  :global(html[data-theme='light']:not([data-battle-view])) .rip-warn { color: #9a5b00; }
</style>
