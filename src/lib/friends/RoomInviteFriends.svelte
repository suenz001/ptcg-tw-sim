<script lang="ts">
  /**
   * ⭐ v6.726 等待室的「👥 邀請好友」（站長 2026-12-14）。
   *
   * ⚠ 效能：只有玩家**按下**「邀請好友」才抓一次好友名單（一發 GET /api/friends/list），
   *   每按一次「邀請」才送一發 POST /api/friends/room-invite。**沒有任何計時器、沒有輪詢**。
   * ⚠ 對方要在「線上對戰大廳」才會收到（被邀請方是靠大廳本來就在跑的房間列表輪詢收件，見 room-invite.ts）。
   */
  import { friendsCtxFromAuth } from './auth-ctx';
  import { fetchFriendsList, sendRoomInvite, type FriendRow } from './friends-api';

  let {
    roomId,
    /** 非空 ⇒ 不能邀請（例如房間已滿、已開打），按鈕停用並顯示這句話。 */
    blockedMsg = '',
  }: { roomId: string; blockedMsg?: string } = $props();

  let open = $state(false);
  let loading = $state(false);
  let loadErr = $state('');
  let friends = $state<FriendRow[]>([]);
  /** fid → 狀態文字（已邀請／失敗原因）。 */
  let sent = $state<Record<string, { ok: boolean; text: string }>>({});
  let busyFid = $state('');
  let seq = 0;

  async function toggle() {
    if (open) { open = false; return; }
    open = true;
    await load();
  }

  async function load() {
    const my = ++seq;
    loading = true; loadErr = '';
    try {
      const ctx = await friendsCtxFromAuth();
      if (my !== seq) return;
      if (!ctx) { loadErr = '請先以 email 帳號登入，才能邀請好友。'; friends = []; return; }
      const r = await fetchFriendsList(ctx);
      if (my !== seq) return;
      if (!r.ok) { loadErr = r.message; friends = []; return; }
      friends = r.data.friends.filter((f) => f.status === 'accepted');
      if (friends.length === 0) loadErr = '你還沒有好友，可以先到「👥 好友名單」加好友。';
    } finally {
      if (my === seq) loading = false;
    }
  }

  async function invite(f: FriendRow) {
    if (busyFid || blockedMsg) return;
    busyFid = f.fid;
    try {
      const ctx = await friendsCtxFromAuth();
      if (!ctx) { sent = { ...sent, [f.fid]: { ok: false, text: '登入狀態已失效' } }; return; }
      const r = await sendRoomInvite(ctx, f.fid, roomId);
      sent = { ...sent, [f.fid]: r.ok ? { ok: true, text: '已邀請 ✓' } : { ok: false, text: r.message } };
    } finally {
      busyFid = '';
    }
  }

  function label(f: FriendRow): string { return (f.alias || f.nick || '好友').trim(); }
</script>

<div class="rif">
  <button class="rif-toggle" type="button" onclick={toggle} aria-expanded={open}>
    👥 邀請好友進房{open ? ' ▴' : ' ▾'}
  </button>
  {#if open}
    <div class="rif-panel">
      <p class="rif-tip">好友要在「線上對戰」大廳才會收到邀請（他的畫面會跳出確認按鈕）；邀請 60 秒內有效。</p>
      {#if blockedMsg}<p class="rif-warn">{blockedMsg}</p>{/if}
      {#if loading}
        <p class="rif-muted">載入好友名單中…</p>
      {:else if loadErr}
        <p class="rif-warn">{loadErr}</p>
      {:else}
        <ul class="rif-list">
          {#each friends as f (f.fid)}
            <li class="rif-row">
              <span class="rif-name" title={label(f)}>{label(f)}</span>
              {#if sent[f.fid]}<span class="rif-state" class:bad={!sent[f.fid].ok}>{sent[f.fid].text}</span>{/if}
              <button class="rif-btn" type="button"
                disabled={!!blockedMsg || !!busyFid || f.inTournament === true}
                title={f.inTournament === true ? '這位好友正在錦標賽對戰中' : '邀請這位好友進入本房間'}
                onclick={() => invite(f)}>
                {f.inTournament === true ? '🏆 比賽中' : busyFid === f.fid ? '送出中…' : (sent[f.fid]?.ok ? '再邀一次' : '邀請')}
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}
</div>

<style>
  .rif { margin: .6rem 0; }
  .rif-toggle {
    width: 100%; text-align: left; padding: .5rem .8rem; border-radius: 6px; cursor: pointer;
    font-size: .9rem; font-weight: 700; color: #cfe8d6;
    background: rgba(76, 160, 110, 0.12); border: 1px solid rgba(76, 160, 110, 0.4);
  }
  .rif-toggle:hover { background: rgba(76, 160, 110, 0.2); }
  .rif-panel {
    margin-top: .4rem; padding: .5rem .7rem; border-radius: 6px;
    background: rgba(0, 0, 0, 0.18); border: 1px solid rgba(76, 160, 110, 0.25);
  }
  .rif-tip { margin: 0 0 .4rem; font-size: .78rem; color: #9fb8a8; }
  .rif-muted { margin: .2rem 0; font-size: .85rem; color: #9fb8a8; }
  .rif-warn { margin: .2rem 0; font-size: .85rem; color: #ffcf7a; }
  .rif-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-height: 240px; overflow-y: auto; }
  .rif-row { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .rif-name { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: .88rem; color: #e4efe7; }
  .rif-state { flex-shrink: 0; font-size: .76rem; color: #8fe0a8; }
  .rif-state.bad { color: #ff9a8a; max-width: 50%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rif-btn {
    flex-shrink: 0; min-height: 30px; padding: 3px 12px; border-radius: 6px; cursor: pointer;
    font-size: .82rem; font-weight: 700; color: #fff; background: #2f7d4c; border: 1px solid #4ca06e;
  }
  .rif-btn:disabled { opacity: .5; cursor: not-allowed; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-toggle { color: #1f4a30; background: #e6f4ea; border-color: #8cc4a0; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-panel { background: #f6fbf7; border-color: #b8dcc4; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-tip,
  :global(html[data-theme='light']:not([data-battle-view])) .rif-muted { color: #4f6b5a; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-name { color: #1d2b22; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-warn { color: #9a5b00; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-state { color: #1d7a3f; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-state.bad { color: #b3261e; }
</style>
