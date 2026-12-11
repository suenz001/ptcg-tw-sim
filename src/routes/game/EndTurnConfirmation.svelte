<script lang="ts">
  let { busy, onCancel, onConfirm }: {
    busy: boolean;
    onCancel: () => void;
    onConfirm: () => void;
  } = $props();

  function openDialog(dialog: HTMLDialogElement) {
    // 原生 modal 會將背景設為不可操作，預設焦點留在第一個按鈕。
    dialog.showModal();
    return { destroy: () => { if (dialog.open) dialog.close(); } };
  }
</script>

<dialog use:openDialog oncancel={onCancel} onkeydown={(event) => event.stopPropagation()}
  aria-labelledby="end-turn-confirm-title" aria-describedby="end-turn-confirm-description">
  <h2 id="end-turn-confirm-title">確定結束回合？</h2>
  <p id="end-turn-confirm-description">本回合還未採取任何行動。</p>
  <div class="actions">
    <button type="button" onclick={onCancel}>繼續回合</button>
    <button type="button" class="confirm" disabled={busy} onclick={onConfirm}>確認結束回合</button>
  </div>
</dialog>

<style>
  dialog {
    box-sizing: border-box;
    width: min(380px, calc(100% - 32px - var(--safe-left, 0px) - var(--safe-right, 0px)));
    max-height: calc(100dvh - 32px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
    margin: auto;
    padding: 20px;
    border: var(--bt-border-w, 1px) solid var(--bt-border, #4a8a4a);
    border-radius: var(--bt-radius, 12px);
    color: var(--bt-text, #f0f0f0);
    background: var(--bt-surface, #1a2a1a);
    box-shadow: var(--bt-shadow, 0 8px 32px rgba(0,0,0,.6));
    overflow: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(0 0 0 / 65%); }
  /* ⭐v6.714 對戰頁色票（--bt-*，唯一來源在 game/+page.svelte 的 v6714-battle-tokens）：跟著牌桌版面，不跟網站主題 */
  h2 { margin: 0; font-size: 18px; color: var(--bt-title, #fff); }
  p { margin: 8px 0 18px; color: var(--bt-muted, #aebfae); }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  button {
    flex: 1 1 108px;
    min-height: 44px;
    padding: 6px 8px;
    border: 1px solid var(--bt-secondary-border, #4a5a8a);
    border-radius: var(--bt-btn-radius, 6px);
    color: var(--bt-secondary-text, #ccddff);
    background: var(--bt-secondary, #2a3a5a);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover:not(:disabled) { background: var(--bt-secondary-hover, #34487a); }
  .confirm { color: var(--bt-primary-text, #fff); background: var(--bt-primary, #2a7a2a); border-color: var(--bt-primary-border, #2a7a2a); }
  .confirm:hover:not(:disabled) { background: var(--bt-primary-hover, #3a9a3a); }
  button:focus-visible { outline: 2px solid var(--bt-focus, #9fe09f); outline-offset: 2px; }
  button:disabled { opacity: .55; cursor: default; }
</style>
