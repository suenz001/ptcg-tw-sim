<script lang="ts">
  // ⭐v6.599 牌組「先後攻偏好」選單（玩家建議，站長 2026-10-24 裁定）。
  //   ・選這副牌組對戰（本機／AI、線上房間）或報名錦標賽時自動帶入，玩家仍可在那裡手動改。
  //   ・「不設定」＝牌組不帶任何值 ⇒ 入口維持原本的選擇（舊牌組行為完全不變）。
  //   ・判準與選項只在 coin-pref.ts（唯一來源）。
  //   ・獨立元件、自己的樣式：牌組編輯器桌機 CSS 有逐字指紋守衛（test-v6213），放在這裡不影響它（比照 DeckNotes）。
  import FirstPrefPicker, { FIRST_PREF_DECK } from '$lib/ui/FirstPrefPicker.svelte';   // ⭐v6.755 全站同一種選法
  import { normalizeDeckCoinPref } from './coin-pref';
  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）
  let { value, onchange } = $props<{ value: unknown; onchange: (v: string) => void }>();
  const cur = $derived(normalizeDeckCoinPref(value) ?? '');
</script>

<div class="dcp">
  <FirstPrefPicker options={FIRST_PREF_DECK} value={cur} onpick={(v) => onchange(v)} />
  <p class="dcp-hint">選這副牌組對戰或報名錦標賽時自動帶入；「不設定」＝每次自己選</p>
</div>

<style>
  .dcp { margin: 0.35rem 0 0.5rem; }
  .dcp-hint { margin: -4px 0 0; font-size: 0.78rem; color: var(--ui-text-muted); overflow-wrap: anywhere; }
</style>
