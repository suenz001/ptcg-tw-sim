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
    border: 1px solid var(--ui-border, #75817d);
    border-radius: 12px;
    color: var(--ui-text, #202622);
    background: var(--ui-bg-elev, #fff);
    overflow: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(0 0 0 / 65%); }
  h2 { margin: 0; font-size: 1.125rem; }
  p { margin: 8px 0 18px; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  button {
    flex: 1 1 108px;
    min-height: 44px;
    padding: 6px 8px;
    border: 1px solid var(--ui-border, #75817d);
    border-radius: 8px;
    color: var(--ui-text, #202622);
    background: var(--ui-bg, #fff);
    font: inherit;
    cursor: pointer;
  }
  .confirm { color: var(--ui-accent-contrast, #fff); background: var(--ui-accent, #1a6046); }
  button:focus-visible { outline: 2px solid var(--ui-accent, #1a6046); outline-offset: 2px; }
  button:disabled { opacity: .55; cursor: default; }
</style>
