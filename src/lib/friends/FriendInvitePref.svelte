<script lang="ts">
  /** ⭐v6.774 通知設定的「好友邀請對戰」：打開通知面板時讀一次，切換時寫一次（帳號層級，存在伺服器）。 */
  import { onMount } from 'svelte';
  import { friendsCtxFromAuth } from './auth-ctx';
  import { fetchInvitePref, saveInvitePref } from './friends-api';
  let { disabled = false }: { disabled?: boolean } = $props();
  let on = $state(true), ready = $state(false), err = $state('');
  onMount(async () => {
    const c = await friendsCtxFromAuth();
    const v = c ? await fetchInvitePref(c) : null;
    if (v !== null) { on = v; ready = true; }
  });
  async function set(v: boolean) {
    on = v; ready = false; err = '';
    const c = await friendsCtxFromAuth();
    if (!c || !(await saveInvitePref(c, v))) { on = !v; err = '沒有存成功，請再試一次'; }
    ready = true;
  }
</script>

<label class="fip"><input type="checkbox" checked={on} disabled={disabled || !ready} onchange={(e) => void set(e.currentTarget.checked)} /><span>好友邀請對戰</span></label>
{#if err}<p class="fip-err">{err}</p>{/if}

<style>
  .fip { display: flex; gap: 8px; align-items: center; min-height: 40px; cursor: pointer; }
  .fip-err { margin: 0; font-size: .85rem; color: var(--ui-danger, #c0392b); }
</style>
