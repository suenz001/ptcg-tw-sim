<script lang="ts">
  // ⭐v6.715 對戰頁的確認／提示視窗（取代原生 alert／confirm）。佇列與判準在 $lib/game/battle-dialog（唯一一份）。
  //   外觀：與 v6.714 的決定型視窗同一套（色票 --bt-*，跟著牌桌版面；S 480 寬；次要在左、主要在右）。
  import { onMount } from 'svelte';
  import { battleDialogCurrent, settleBattleDialog, registerBattleDialogView } from '$lib/game/battle-dialog';
  // ⭐v6.717 登記「有畫面可以顯示」；沒有任何一份掛著時，佇列會退回原生視窗（不會永遠等不到答案）
  onMount(() => registerBattleDialogView());

  // 原生 modal：背景不可操作；showModal 預設焦點落在第一顆按鈕（confirm＝「取消」⇒ 誤按 Enter 不會執行危險動作）
  function openDialog(dialog: HTMLDialogElement) {
    // ⭐v6.717 舊瀏覽器（iOS Safari 15.3 以前）沒有 showModal ⇒ 用 open 屬性顯示（少了背景遮罩，但按得到）
    if (!dialog.open) { if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', ''); }
    return { destroy: () => { if (dialog.open) dialog.close(); } };
  }
  const cur = $derived($battleDialogCurrent);
  // ⭐v6.717 prompt 的輸入內容：換到新的一則時重設成它的預設值
  let promptValue = $state('');
  $effect(() => { promptValue = cur?.kind === 'prompt' ? cur.defaultValue : ''; });
</script>

{#if cur}
  {#key cur.id}
  <dialog class="bd" use:openDialog
    oncancel={(e) => { e.preventDefault(); settleBattleDialog(cur.id, false); }}
    onkeydown={(event) => event.stopPropagation()}
    aria-labelledby="bd-title" aria-describedby="bd-msg">
    <h2 id="bd-title">{cur.title}</h2>
    <p id="bd-msg" class="msg">{cur.message}</p>
    {#if cur.kind === 'prompt'}
      <!-- ⭐v6.717 取代 window.prompt：Enter＝確定 -->
      <input class="inp" type="text" bind:value={promptValue} placeholder={cur.placeholder} aria-label={cur.title}
        onkeydown={(e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); settleBattleDialog(cur.id, true, promptValue); } }} />
    {/if}
    <div class="actions">
      {#if cur.kind === 'confirm' || cur.kind === 'prompt'}
        <button type="button" class="sec" onclick={() => settleBattleDialog(cur.id, false)}>{cur.cancelText}</button>
        <button type="button" class="pri" class:danger={cur.danger} onclick={() => settleBattleDialog(cur.id, true, promptValue)}>{cur.okText}</button>
      {:else}
        <button type="button" class="pri" onclick={() => settleBattleDialog(cur.id, true)}>{cur.okText}</button>
      {/if}
    </div>
  </dialog>
  {/key}
{/if}

<style>
  /* 色票 --bt-*（唯一來源在 game/+page.svelte 的 v6714-battle-tokens）。
     ⭐v6.717 全站共用：其他頁沒有載入對戰頁色票時，改用網站主題色票 --ui-*（淺色／深色跟著網站）；兩者都沒有才用墨綠。 */
  dialog {
    box-sizing: border-box;
    width: min(480px, calc(100% - 32px - var(--safe-left, 0px) - var(--safe-right, 0px)));
    max-height: calc(100dvh - 32px - var(--safe-top, 0px) - var(--safe-bottom, 0px));
    margin: auto;
    padding: 20px 22px;
    border: var(--bt-border-w, 1px) solid var(--bt-border, var(--ui-border, #4a8a4a));
    border-radius: var(--bt-radius, 12px);
    color: var(--bt-text, var(--ui-text, #f0f0f0));
    background: var(--bt-surface, var(--ui-bg-elev, #1a2a1a));
    box-shadow: var(--bt-shadow, var(--ui-shadow, 0 8px 32px rgba(0,0,0,.6)));
    overflow: auto;
    overscroll-behavior: contain;
  }
  dialog::backdrop { background: rgb(0 0 0 / 65%); }
  /* ⭐v6.717 不在牌桌畫面（大廳、牌組頁、首頁…）⇒ 一律跟網站主題：對戰頁的 --bt-* 掛在 html 上，進過對戰頁後會殘留（審查 P3） */
  :global(html:not([data-battle-view])) dialog.bd {
    --bt-surface: var(--ui-bg-elev, #1a2a1a); --bt-surface-2: var(--ui-bg-sunken, #223a22); --bt-border: var(--ui-border, #4a8a4a); --bt-border-w: 1px;
    --bt-text: var(--ui-text, #f0f0f0); --bt-title: var(--ui-text, #fff); --bt-muted: var(--ui-text-muted, #aebfae);
    --bt-primary: var(--ui-accent, #2a7a2a); --bt-primary-hover: var(--ui-accent, #3a9a3a); --bt-primary-border: var(--ui-accent, #2a7a2a); --bt-primary-text: var(--ui-accent-contrast, #fff);
    --bt-secondary: var(--ui-bg, #2a3a5a); --bt-secondary-hover: var(--ui-bg-sunken, #34487a); --bt-secondary-border: var(--ui-border, #4a5a8a); --bt-secondary-text: var(--ui-text, #ccddff);
    --bt-danger: var(--ui-danger, #c62828); --bt-danger-hover: var(--ui-danger, #dc3a3a); --bt-focus: var(--ui-accent, #9fe09f);
    --bt-radius: 12px; --bt-btn-radius: 8px; --bt-shadow: var(--ui-shadow, 0 8px 32px rgba(0,0,0,.6));
  }
  h2 { margin: 0 0 10px; font-size: 18px; color: var(--bt-title, var(--ui-text, #fff)); }
  /* 訊息可能有換行（\n）與條列 ⇒ 保留換行 */
  .msg { margin: 0 0 18px; white-space: pre-line; overflow-wrap: anywhere; line-height: 1.55; color: var(--bt-text, var(--ui-text, #f0f0f0)); }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; }
  .inp { box-sizing: border-box; width: 100%; margin: 0 0 16px; padding: 10px 12px; font: inherit; font-size: 16px; color: var(--bt-text, var(--ui-text, #f0f0f0));
    background: var(--bt-surface-2, var(--ui-bg-sunken, #223a22)); border: 1px solid var(--bt-border, var(--ui-border, #4a8a4a)); border-radius: 8px; }
  .inp:focus-visible { outline: 2px solid var(--bt-focus, var(--ui-accent, #9fe09f)); outline-offset: 1px; }
  button {
    flex: 1 1 120px;
    min-height: 44px;
    padding: 6px 10px;
    border: 1px solid var(--bt-secondary-border, var(--ui-border, #4a5a8a));
    border-radius: var(--bt-btn-radius, 6px);
    color: var(--bt-secondary-text, var(--ui-text, #ccddff));
    background: var(--bt-secondary, var(--ui-bg, #2a3a5a));
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: var(--bt-secondary-hover, var(--ui-bg-sunken, #34487a)); }
  .pri { color: var(--bt-primary-text, var(--ui-accent-contrast, #fff)); background: var(--bt-primary, var(--ui-accent, #2a7a2a)); border-color: var(--bt-primary-border, var(--ui-accent, #2a7a2a)); }
  .pri:hover { background: var(--bt-primary-hover, var(--ui-accent, #3a9a3a)); }
  .pri.danger { color: var(--bt-danger-text, #fff); background: var(--bt-danger, var(--ui-danger, #c62828)); border-color: var(--bt-danger, var(--ui-danger, #c62828)); }
  .pri.danger:hover { background: var(--bt-danger-hover, var(--ui-danger, #dc3a3a)); }
  button:focus-visible { outline: 2px solid var(--bt-focus, var(--ui-accent, #9fe09f)); outline-offset: 2px; }
</style>
