<script lang="ts">
  /**
   * ⭐v6.750 帳號面板「🪪 名片」的共用內容：給沒有自己註冊名片面板的頁面用（首頁、卡牌、牌組、積分賽、好友…）。
   *   只由 AccountPanelHost 動態載入（會帶進 firebase 與 profile-api，不可以靜態 import 進 layout）。
   *   請求與對戰頁的名片面板相同：打開時讀一次自己的名片，不輪詢。
   */
  import { onMount } from 'svelte';
  import { onAuthStateChanged } from 'firebase/auth';
  import { auth } from '$lib/firebase';
  import { friendsCtxFromAuth } from '$lib/friends/auth-ctx';
  import { setBattleNick } from '$lib/account/account-store';
  import { cacheMyProfile } from './my-profile-cache';
  import PlayerProfileEditor from './PlayerProfileEditor.svelte';
  import type { PlayerProfileSelf } from './profile-api';

  // 剛開頁面就按 ⇒ 等登入狀態還原完再讀（最多 8 秒），不會誤報「請先登入」；換了帳號 ⇒ 重新讀那個帳號的名片
  let uid = $state<string | null>(null);
  onMount(() => {
    const tm = setTimeout(() => { uid ??= ''; }, 8000);
    const unsub = onAuthStateChanged(auth, (u) => { uid = u && !u.isAnonymous ? u.uid : ''; });
    return () => { clearTimeout(tm); unsub(); };
  });
  function loaded(p: PlayerProfileSelf) { if (uid) cacheMyProfile(uid, p); }
  function saved(p: PlayerProfileSelf) { if (uid) { cacheMyProfile(uid, p); setBattleNick(p.nick || p.defaultNick || ''); } }
</script>

{#if uid === null}
  <p style="margin: 16px 4px; font-size: 14px;">讀取中…</p>
{:else}
  {#key uid}<PlayerProfileEditor getAuthCtx={friendsCtxFromAuth} onloaded={loaded} onsaved={saved} />{/key}
{/if}
