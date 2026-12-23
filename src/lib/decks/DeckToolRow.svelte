<script lang="ts">
  // ⭐v6.755 牌組編輯器的功能按鈕（站長 2026-12-23：很雜亂且寬度不一）⇒ 分成「匯入／匯出／管理」三排，每一顆等寬。
  //   只負責排版；按鈕本身（動作、停用條件）仍寫在牌組頁。獨立元件、自己的樣式：牌組頁桌機 CSS 有逐字指紋守衛（test-v6213）。
  import type { Snippet } from 'svelte';
  let { label, children }: { label: string; children: Snippet } = $props();
</script>

<div class="dtr" role="group" aria-label={label}>
  <span class="dtr-l" aria-hidden="true">{label}</span>
  <div class="dtr-g">{@render children()}</div>
</div>

<style>
  .dtr { flex: 1 1 100%; grid-column: 1 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; min-width: 0; }
  .dtr-l { font-size: 13px; font-weight: 600; color: var(--ui-text-muted); white-space: nowrap; }
  .dtr-g { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; min-width: 0; }
  .dtr-g > :global(button), .dtr-g > :global(label.file) { display: flex; align-items: center; justify-content: center; width: 100%; min-width: 0; min-height: 40px; margin: 0; box-sizing: border-box; padding: 4px 2px; border-radius: 10px; font-size: 14px; font-weight: 600; white-space: nowrap; text-align: center; }
  .dtr-g > :global([hidden]) { display: none; }
  @media (max-width: 600px) {
    .dtr { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    .dtr-g { gap: 6px; }
    .dtr-g > :global(button), .dtr-g > :global(label.file) { min-height: 44px; font-size: 13px; }
  }
</style>
