<script lang="ts">
  // ⭐v6.715 對戰頁的確認／提示視窗（取代原生 alert／confirm）。佇列與判準在 $lib/game/battle-dialog（唯一一份）。
  //   外觀：與 v6.714 的決定型視窗同一套（色票 --bt-*，跟著牌桌版面；S 480 寬；次要在左、主要在右）。
  import { battleDialogCurrent, settleBattleDialog } from '$lib/game/battle-dialog';

  // 原生 modal：背景不可操作；showModal 預設焦點落在第一顆按鈕（confirm＝「取消」⇒ 誤按 Enter 不會執行危險動作）
  function openDialog(dialog: HTMLDialogElement) {
    if (!dialog.open) dialog.showModal();
    return { destroy: () => { if (dialog.open) dialog.close(); } };
  }
  const cur = $derived($battleDialogCurrent);
</script>

{#if cur}
  {#key cur.id}
  <dialog class="bd" use:openDialog
    oncancel={(e) => { e.preventDefault(); settleBattleDialog(cur.id, false); }}
    onkeydown={(event) => event.stopPropagation()}
    aria-labelledby="bd-title" aria-describedby="bd-msg">
    <h2 id="bd-title">{cur.title}</h2>
    <p id="bd-msg" class="msg">{cur.message}</p>
    <div class="actions">
      {#if cur.kind === 'confirm'}
        <button type="button" class="sec" onclick={() => settleBattleDialog(cur.id, false)}>{cur.cancelText}</button>
        <button type="button" class="pri" class:danger={cur.danger} onclick={() => settleBattleDialog(cur.id, true)}>{cur.okText}</button>
      {:else}
        <button type="button" class="pri" onclick={() => settleBattleDialog(cur.id, true)}>{cur.okText}</button>
      {/if}
    </div>
  </dialog>
  {/key}
{/if}

<style>
  /* 色票 --bt-*（唯一來源在 game/+page.svelte 的 v6714-battle-tokens）；後備值＝墨綠版面 */
  dialog {
    box-sizing: border-box;
    width: min(480px, calc(100% - 32px - var(--safe-left, 0px) - var(--safe-right, 0px)));
    max-height: calc(100dvh - 32px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
    margin: auto;
    padding: 20px 22px;
    border: var(--bt-border-w, 1px) solid var(--bt-border, #4a8a4a);
    border-radius: var(--bt-radius, 12px);
    color: var(--bt-text, #f0f0f0);
    background: var(--bt-surface, #1a2a1a);
    box-shadow: var(--bt-shadow, 0 8px 32px rgba(0,0,0,.6));
    overflow: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(0 0 0 / 65%); }
  h2 { margin: 0 0 10px; font-size: 18px; color: var(--bt-title, #fff); }
  /* 訊息可能有換行（\n）與條列 ⇒ 保留換行 */
  .msg { margin: 0 0 18px; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.55; color: var(--bt-text, #f0f0f0); }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; }
  button {
    flex: 1 1 120px;
    min-height: 44px;
    padding: 6px 10px;
    border: 1px solid var(--bt-secondary-border, #4a5a8a);
    border-radius: var(--bt-btn-radius, 6px);
    color: var(--bt-secondary-text, #ccddff);
    background: var(--bt-secondary, #2a3a5a);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: var(--bt-secondary-hover, #34487a); }
  .pri { color: var(--bt-primary-text, #fff); background: var(--bt-primary, #2a7a2a); border-color: var(--bt-primary-border, #2a7a2a); }
  .pri:hover { background: var(--bt-primary-hover, #3a9a3a); }
  .pri.danger { color: var(--bt-danger-text, #fff); background: var(--bt-danger, #c62828); border-color: var(--bt-danger, #c62828); }
  .pri.danger:hover { background: var(--bt-danger-hover, #dc3a3a); }
  button:focus-visible { outline: 2px solid var(--bt-focus, #9fe09f); outline-offset: 2px; }
</style>
