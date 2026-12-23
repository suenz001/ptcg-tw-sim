<script lang="ts">
  // ⭐v6.755 跨頁配對的全站介面（站長 2026-12-23）：配對中的小列、「找到對手」視窗、「正在進入對戰」。由 +layout 在有配對時才載入。
  //   資料與動作都在 match-hub-live.ts；這裡不發任何請求。
  import { base } from '$app/paths';
  import { matchHub, matchView, matchEnterUrl, matchNote, setMatchNote } from './match-hub-live';
  import { matchInline } from './match-dock-signal';
  import { HUB_KINDS } from './match-hub';
  import type { MatchKind } from './match-api';

  let { pathname }: { pathname: string } = $props();
  const LABEL: Record<MatchKind, string> = { ranked: '積分賽', casual: '一般對戰' };
  const HREF: Record<MatchKind, string> = { ranked: '/ranked', casual: '/game?mode=online' };

  let now = $state(Date.now()), answering = $state(false);
  $effect(() => { const iv = setInterval(() => { now = Date.now(); }, 1000); return () => clearInterval(iv); });

  const foundKind = $derived(HUB_KINDS.find((k) => $matchView[k]?.state.view?.state === 'found') ?? null);
  const found = $derived(foundKind ? $matchView[foundKind] : null);
  const entering = $derived(HUB_KINDS.some((k) => $matchView[k]?.state.entered));
  const rows = $derived(HUB_KINDS.filter((k) => $matchView[k]?.state.view?.state === 'searching'));
  const barRows = $derived(rows.every((k) => $matchInline[k] > 0) ? [] : rows);   // 畫面上已經有完整卡片 ⇒ 不重複
  const barN = $derived(entering ? 0 : barRows.length + ($matchNote ? 1 : 0)), barOn = $derived(barN > 0);
  const left = $derived(found ? Math.max(0, Math.ceil(((found.state.view?.msLeft ?? 0) - Math.max(0, now - found.at)) / 1000)) : 0);
  function waited(k: MatchKind): string {
    const e = $matchView[k], s = Math.floor(((e?.state.view?.waitedMs ?? 0) + Math.max(0, now - (e?.at ?? now))) / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  async function answer(ok: boolean) { if (!foundKind || answering) return; answering = true; try { await matchHub.answer(foundKind, ok); } finally { answering = false; } }

  // 換頁太久沒反應 ⇒ 給一顆按鈕整頁載入
  let slow = $state(false);
  $effect(() => { if (!entering) { slow = false; return; } const t = setTimeout(() => { slow = true; }, 8000); return () => clearTimeout(t); });
  // 小列會蓋到頁面最下面 ⇒ 顯示時把頁面底部墊高
  $effect(() => { if (!barOn) return; const el = document.documentElement; el.setAttribute('data-match-dock', String(Math.min(barN, 2))); return () => el.removeAttribute('data-match-dock'); });
  /** 視窗一出現就把焦點放到「接受」（鍵盤與報讀使用者只有 15 秒）；正在別的欄位打字 ⇒ 只放到視窗本身，免得剛好按到空白或 Enter 就誤觸。 */
  function focusFirst(node: HTMLElement) {
    const el = document.activeElement;
    if (el instanceof HTMLElement && el.matches('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable="true"]')) { node.tabIndex = -1; node.style.outline = 'none'; node.focus(); }
    else node.querySelector<HTMLElement>('button')?.focus();
  }
</script>

{#if barOn}
  <div class="md-bar" role="region" aria-label="配對中">
    {#if $matchNote}<div class="md-row" role="status"><span class="md-t md-note">{$matchNote}</span><button type="button" class="md-b" onclick={() => setMatchNote('')}>知道了</button></div>{/if}
    {#each barRows as k (k)}
      <div class="md-row">
        <span class="md-dot" aria-hidden="true"></span>
        <span class="md-t"><b>{LABEL[k]}配對中</b> <span class="md-n">{waited(k)}</span></span>
        {#if !pathname.endsWith(HREF[k].split('?')[0])}<a class="md-b" href="{base}{HREF[k]}">查看</a>{/if}
        <button type="button" class="md-b" onclick={() => matchHub.stop(k)} aria-label="取消{LABEL[k]}配對">取消</button>
      </div>
    {/each}
  </div>
{/if}

{#if entering}
  <div class="bk" role="status"><div class="dlg"><div class="md-ring" aria-hidden="true"></div><h3>雙方都接受了</h3><p class="md-s">正在進入對戰…</p>
    {#if slow}<button type="button" class="cx" onclick={() => { window.location.href = $matchEnterUrl; }}>太久沒反應？按這裡進入</button>{/if}</div></div>
{:else if foundKind && found}
  <div class="bk" role="dialog" aria-modal="true" aria-label="找到對手">
    <div class="dlg" use:focusFirst>
      <h3>⚔️ {LABEL[foundKind]}找到對手！</h3>
      {#if foundKind === 'casual'}<p class="md-opp">{found.state.view?.opponentNick ?? ''}</p>{:else}<p class="md-s">雙方都接受後，才會顯示對手的名稱和階級。</p>{/if}
      <p class="md-s">剩下 {left} 秒</p>
      <div class="md-prog" aria-hidden="true"><i style:width={Math.min(100, (left / 15) * 100) + '%'}></i></div>
      {#if rows.length}<p class="md-s">{LABEL[rows[0]]}的配對先暫停：這場成立就取消，沒成立會繼續排。</p>{/if}
      {#if found.state.error}<p class="md-err">{found.state.error}</p>{/if}
      {#if found.state.view?.accepted}
        <p class="md-wait">已接受，等待對手接受…</p>
      {:else}
        <div class="two"><button type="button" class="go" disabled={answering} onclick={() => { void answer(true); }}>接受</button><button type="button" class="cx" disabled={answering} onclick={() => { void answer(false); }}>拒絕</button></div>
      {/if}
    </div>
  </div>
{/if}

<style>
  /* 高於手機底部導覽（40），低於各頁的彈出視窗（≥70） */
  .md-bar { position: fixed; left: 50%; bottom: calc(16px + var(--safe-bottom, 0px)); transform: translateX(-50%); z-index: 45; width: min(440px, calc(100vw - 24px)); box-sizing: border-box; padding: 4px 12px; border-radius: 14px; border: 2px solid var(--ui-accent); background: var(--ui-bg-elev); color: var(--ui-text); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.28); font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }
  .md-row { display: flex; align-items: center; gap: 8px; min-height: 48px; }
  .md-row + .md-row { border-top: 1px solid var(--ui-border); }
  .md-dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--ui-accent); animation: md-pulse 1.4s ease-in-out infinite; }
  .md-t { flex: 1; min-width: 0; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .md-t.md-note { white-space: normal; padding: 6px 0; }
  .md-n { font-variant-numeric: tabular-nums; }
  .md-b { flex: none; display: inline-flex; align-items: center; justify-content: center; min-height: 40px; min-width: 56px; box-sizing: border-box; padding: 4px 12px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); font: inherit; font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer; }
  @media (max-width: 1023px) { .md-bar { bottom: calc(64px + var(--safe-bottom, 0px)); } }
  :global(html[data-match-dock]:not([data-battle-view]) body) { padding-bottom: 84px; }
  :global(html[data-match-dock='2']:not([data-battle-view]) body) { padding-bottom: 134px; }
  @media (max-width: 1023px) {
    :global(html[data-match-dock]:not([data-battle-view]) body) { padding-bottom: calc(132px + var(--safe-bottom, 0px)); }
    :global(html[data-match-dock='2']:not([data-battle-view]) body) { padding-bottom: calc(182px + var(--safe-bottom, 0px)); }
  }
  /* 牌桌畫面（觀戰）不擋操作；找到對手的視窗照樣跳出 */
  :global(html[data-battle-view]) .md-bar { display: none; }
  .bk { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0, 0, 0, 0.55); font-family: system-ui, -apple-system, 'Microsoft JhengHei', sans-serif; }
  .dlg { width: 100%; max-width: 340px; max-height: 100%; overflow: auto; box-sizing: border-box; padding: 20px; border-radius: 16px; border: 2px solid var(--ui-accent); background: var(--ui-bg-elev); color: var(--ui-text); text-align: center; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.4); }
  .dlg h3 { margin: 0 0 10px; font-size: 19px; }
  .md-opp { margin: 0; font-size: 17px; font-weight: 700; overflow-wrap: anywhere; }
  .md-s { margin: 8px 0; font-size: 13px; color: var(--ui-text-muted); }
  .md-err { margin: 10px 0 0; font-size: 13px; font-weight: 600; color: var(--ui-danger); overflow-wrap: anywhere; }
  .md-prog { height: 8px; border-radius: 999px; background: var(--ui-bg-sunken); overflow: hidden; }
  .md-prog i { display: block; height: 100%; background: var(--ui-accent); transition: width 1s linear; }
  .md-wait { margin: 16px 0 0; font-weight: 700; }
  .two { display: grid; grid-template-columns: 2fr 1fr; gap: 10px; margin-top: 16px; }
  .go, .cx { min-height: 48px; padding: 10px 6px; border-radius: 12px; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
  .go { border: 0; background: var(--ui-chip-active-bg); color: var(--ui-chip-active-text); }
  .cx { border: 1px solid var(--ui-border); background: var(--ui-bg-sunken); color: var(--ui-text); }
  .go:disabled, .cx:disabled { opacity: 0.55; cursor: default; }
  .md-ring { width: 42px; height: 42px; margin: 2px auto 10px; box-sizing: border-box; border-radius: 50%; border: 4px solid var(--ui-border); border-top-color: var(--ui-accent); animation: md-spin 1.1s linear infinite; }
  @keyframes md-spin { to { transform: rotate(360deg); } }
  @keyframes md-pulse { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .md-ring, .md-dot { animation: none; } }
</style>
