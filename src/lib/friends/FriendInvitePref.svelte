<script lang="ts">
  /** ⭐v6.774 通知設定的「好友邀請對戰」（帳號層級，存在伺服器）。⭐v6.775 不另外讀：登記推播時本來就會讀一次偏好，值存在本機。 */
  import { onMount } from 'svelte';
  import { FRIEND_INVITE_EVENT, getNotifyFriendInvite, saveNotifyFriendInvite } from '$lib/notify';
  let { uid = '', disabled = false, api }: { uid?: string; disabled?: boolean; api: (path: string, body?: unknown) => Promise<unknown> } = $props();
  let on = $state(true), busy = $state(false), err = $state('');
  $effect(() => { on = getNotifyFriendInvite(uid); err = ''; });   // ⭐v6.776 每個帳號各記各的
  onMount(() => { const f = () => { if (!busy) on = getNotifyFriendInvite(uid); }; window.addEventListener(FRIEND_INVITE_EVENT, f); return () => window.removeEventListener(FRIEND_INVITE_EVENT, f); });
  async function set(v: boolean) {
    const u = uid;
    on = v; busy = true; err = '';
    const ok = await saveNotifyFriendInvite(v, api, u);
    if (u === uid && !ok) { on = !v; err = '沒有存成功，請再試一次'; }
    busy = false;
  }
</script>

<label class="fip"><input type="checkbox" checked={on} disabled={disabled || busy} onchange={(e) => void set(e.currentTarget.checked)} /><span>好友邀請對戰</span></label>
{#if err}<p class="fip-err">{err}</p>{/if}

<style>
  .fip { display: flex; gap: 8px; align-items: center; min-height: 40px; cursor: pointer; }
  .fip-err { margin: 0; font-size: .85rem; color: var(--ui-danger, #c0392b); }
</style>
