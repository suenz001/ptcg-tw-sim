<script module lang="ts">
  import type { FriendRow } from './friends-api';
  /** 我送出的一筆邀請（auto：這間房是為了這筆邀請開的，值是原本那一頁）。 */
  export interface SentInvite { id: string; fid: string; nick: string; kind: 'duel' | 'watch'; room: string; expAt: number; auto?: string; hidden?: boolean; own?: { uid: string; made: number; at?: number }; made?: number }
  /** ⭐v6.775 同一個帳號 30 秒內再展開 ⇒ 用上一次讀到的名單，不重讀（按「重新整理」一定重讀）。 */
  let kept: { uid: string; at: number; friends: FriendRow[] } | null = null;
</script>

<script lang="ts">
  /**
   * ⭐v6.726 房間裡「👥 邀請好友」；⭐v6.774 每位好友兩顆：⚔️ 邀請對戰、👁 邀請觀戰；對戰中從設定視窗打開時只有邀請觀戰。
   * ⚠ 效能：打開時才抓一次好友名單，每按一次邀請才送一發。沒有計時器、沒有輪詢（倒數用外面傳進來的 now）。
   */
  import { onMount, untrack } from 'svelte';
  import { friendsCtxFromAuth } from './auth-ctx';
  import { fetchFriendsList } from './friends-api';

  let {
    uid = '', battle = false, sent, now, duelBlocked = false, watchBlocked = false, onsend,
  }: {
    /** ⭐v6.776 目前登入的帳號：換了 ⇒ 名單清掉。 */
    uid?: string;
    /** 對戰中（設定視窗裡）：直接展開，只有邀請觀戰。 */
    battle?: boolean;
    sent: ReadonlyArray<SentInvite>;
    now: number;
    duelBlocked?: boolean;
    watchBlocked?: boolean;
    /** 送出邀請；回空字串＝成功，否則是要顯示的原因。 */
    onsend: (fid: string, nick: string, kind: 'duel' | 'watch') => Promise<string>;
  } = $props();

  let open = $state(false);
  let loading = $state(false);
  let loadErr = $state('');
  let friends = $state<FriendRow[]>([]);
  let errs = $state<Record<string, string>>({});
  let busy = $state('');
  let seq = 0;
  let shown = '';
  $effect(() => { const u = uid; untrack(() => { if (shown && shown !== u) { seq++; loading = false; friends = []; errs = {}; busy = ''; loadErr = ''; if (open && u) void load(true); } shown = u; }); });
  onMount(() => { if (battle) { open = true; void load(true); } return () => { seq++; }; });

  function toggle() { open = !open; if (open) void load(true); else seq++; }
  async function load(reuse = false) {
    const my = ++seq;
    loading = true; loadErr = '';
    try {
      const ctx = await friendsCtxFromAuth();
      if (my !== seq) return;
      if (!ctx) { loadErr = '請先登入'; friends = []; return; }
      if (reuse && kept && kept.uid === ctx.uid && Date.now() - kept.at < 30000) { friends = kept.friends; return; }
      const r = await fetchFriendsList(ctx);
      if (my !== seq) return;
      if (!r.ok) { loadErr = r.message; friends = []; return; }
      friends = r.data.friends.filter((f) => f.status === 'accepted');
      kept = { uid: ctx.uid, at: Date.now(), friends };
      if (friends.length === 0) loadErr = '還沒有好友';
    } finally {
      if (my === seq) loading = false;
    }
  }
  async function send(f: FriendRow, kind: 'duel' | 'watch') {
    if (busy) return;
    const u = uid;
    busy = f.fid + kind;
    errs = { ...errs, [f.fid]: '' };
    let e = '';
    try { e = await onsend(f.fid, label(f), kind); } finally { if (u === uid) { busy = ''; errs = { ...errs, [f.fid]: e }; } }   // ⭐v6.777 等待期間換了帳號 ⇒ 不寫到新帳號的畫面
  }
  const label = (f: FriendRow) => (f.alias || f.nick || '好友').trim();
  const mine = (fid: string, kind: 'duel' | 'watch') => sent.find((s) => s.fid === fid && s.kind === kind && !s.hidden && s.expAt > now);
  const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  /** 不能邀的只有已經在這間房的。⭐v6.777 站長：對戰中（含積分賽、錦標賽）也可以邀，要不要過來由對方決定，名單只標示狀態。 */
  const away = (f: FriendRow) => (f.play?.mine ? '已在房間' : '');
  function status(f: FriendRow): string {
    if (errs[f.fid]) return errs[f.fid];
    const s = mine(f.fid, 'duel') ?? mine(f.fid, 'watch');
    if (s) return `${s.kind === 'watch' ? '已邀請觀戰' : '已邀請'} ${mmss(s.expAt - now)}`;
    return away(f) || (f.play?.k === 'twatch' || f.inTournament ? '🏆 錦標賽對戰中' : f.play?.k === 'watch' || (f.play?.k === 'busy' && !battle) ? '對戰中' : '');
  }
</script>

{#snippet btn(f: FriendRow, kind: 'duel' | 'watch', blocked: boolean)}
  {@const done = !!mine(f.fid, kind)}
  <button class="rif-btn" class:main={kind === 'duel' || battle} type="button" disabled={blocked || (kind === 'watch' && !f.play) || !!busy || done || !!away(f)} onclick={() => send(f, kind)}>
    {busy === f.fid + kind ? '送出中…' : done ? '✓ 已邀請' : kind === 'duel' ? '⚔️ 邀請對戰' : '👁 邀請觀戰'}
  </button>
{/snippet}

<div class="rif" class:battle>
  {#if !battle}<button class="rif-toggle" type="button" onclick={toggle} aria-expanded={open}><span>👥 邀請好友</span><span>{open ? '▴' : '▾'}</span></button>{/if}
  {#if open}
    {#if loading && !friends.length}<p class="rif-muted">載入中…</p>
    {:else if loadErr}<p class="rif-muted">{loadErr} <button class="rif-btn" type="button" onclick={() => void load()}>重新整理</button></p>
    {:else}
      <ul class="rif-list">
        {#each friends as f (f.fid)}
          <li class="rif-row">
            <span class="rif-who"><span class="rif-name">{label(f)}</span><span class="rif-state" class:bad={!!errs[f.fid]}>{status(f)}</span></span>
            <span class="rif-acts">{#if !battle}{@render btn(f, 'duel', duelBlocked)}{/if}{@render btn(f, 'watch', watchBlocked)}</span>
          </li>
        {/each}
        <li class="rif-more"><button class="rif-btn" type="button" disabled={loading} onclick={() => void load()}>重新整理</button></li>
      </ul>
    {/if}
  {/if}
</div>

<style>
  .rif { margin: .6rem 0; border-radius: 10px; background: rgba(76, 160, 110, 0.1); border: 1px solid rgba(76, 160, 110, 0.35); color: #dfeee4; }
  .rif-toggle { display: flex; justify-content: space-between; width: 100%; min-height: 48px; align-items: center; padding: 0 .9rem; border: 0; background: none; font: inherit; font-weight: 700; color: inherit; cursor: pointer; }
  .rif-muted { margin: 0; padding: .6rem .9rem; font-size: .9rem; }
  .rif-list { list-style: none; margin: 0; padding: .5rem; display: flex; flex-direction: column; gap: 6px; max-height: 45vh; overflow-y: auto; overscroll-behavior: contain; }
  /* 設定視窗裡：不要自己再捲一層（滑到名單底會卡住），由整個設定視窗一起捲 */
  .rif.battle { margin: 0; border: 0; background: none; }
  .battle .rif-list { max-height: none; overflow: visible; padding: 0; }
  .rif-row { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; padding: .5rem .6rem; border-radius: 8px; background: rgba(0, 0, 0, 0.18); }
  .rif-who { flex: 1 1 130px; min-width: 0; display: flex; flex-wrap: wrap; gap: 0 10px; justify-content: space-between; align-items: baseline; }
  .rif-name { font-weight: 700; overflow-wrap: anywhere; }
  .rif-state { font-size: .8rem; opacity: .85; }
  .rif-state.bad { color: #ffb4a8; opacity: 1; }
  .rif-acts { flex: 1 1 260px; display: flex; gap: 8px; }
  .battle .rif-acts { flex: 0 0 auto; }
  .battle .rif-btn { min-width: 124px; }
  .rif-btn { flex: 1; min-height: 44px; border-radius: 8px; border: 1px solid #4ca06e; background: transparent; color: inherit; font: inherit; font-size: .9rem; font-weight: 700; cursor: pointer; }
  .rif-btn.main { background: #2f7d4c; color: #fff; }
  .rif-btn:disabled { opacity: .45; cursor: default; }
  .rif-more { display: flex; }
  .rif-muted .rif-btn { flex: none; min-height: 36px; padding: 0 12px; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif { background: var(--ui-bg-elev); border-color: var(--ui-border); color: #1d2b22; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-row { background: var(--ui-bg-sunken); }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-state.bad { color: #b3261e; }
  :global(html[data-theme='light']:not([data-battle-view])) .rif-btn.main { color: #fff; }
</style>
