<script lang="ts" module>
  // ⭐v6.755 全站唯一的「贏得擲硬幣時」選法（站長 2026-12-23：各頁寫法不同，統一成積分賽那種等寬按鈕）。
  //   積分賽、自動配對、本機對戰、對戰房座位、錦標賽報名、發起社群賽、牌組編輯器都用這一個。
  export type FirstPref = '' | 'random' | 'first' | 'second' | 'opponent';
  export const FIRST_PREF_TEXT: Record<FirstPref, string> = { '': '不設定', random: '🎲 隨機', first: '⚡ 先攻', second: '🛡️ 後攻', opponent: '🤝 對手決定' };
  export const FIRST_PREF_BATTLE: readonly FirstPref[] = ['random', 'first', 'second', 'opponent'];   // 一般對戰、積分賽
  export const FIRST_PREF_TOURN: readonly FirstPref[] = ['random', 'first', 'second'];                 // 錦標賽（輸的話由對手決定，沒有第四個選項）
  export const FIRST_PREF_DECK: readonly FirstPref[] = ['', 'random', 'first', 'second'];              // 牌組
</script>

<script lang="ts">
  // ⚠ props 不給預設值（Svelte 執行期會為預設值多拆一個 chunk）；narrow：放在窄欄位（對戰房座位）⇒ 一律兩欄
  let { options, value, onpick, disabled, narrow, label }: { options: readonly FirstPref[]; value: string; onpick: (v: FirstPref) => void; disabled?: boolean; narrow?: boolean; label?: string } = $props();
</script>

<div class="fpp">
  <div class="fpp-l">{label ?? '🪙 贏得擲硬幣時'}</div>
  <div class="fp" class:four={options.length === 4} class:narrow={!!narrow} role="group" aria-label={label ?? '贏得擲硬幣時'}>
    {#each options as v (v)}<button type="button" class:on={value === v} aria-pressed={value === v} disabled={!!disabled} onclick={() => onpick(v)}>{FIRST_PREF_TEXT[v]}</button>{/each}
  </div>
</div>

<style>
  .fpp { margin: 10px 0; min-width: 0; container-type: inline-size; }
  .fpp-l { margin: 0 0 5px; font-size: 13px; font-weight: 600; color: var(--ui-text-muted); }
  .fp { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .fp.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .fp.four.narrow { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  /* 欄位窄（手機、窄卡片）⇒ 四個選項排成兩排 */
  @container (max-width: 379px) { .fp.four { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .fp button { min-height: 44px; min-width: 0; margin: 0; padding: 4px 2px; border-radius: 10px; border: 1px solid var(--ui-border); background: var(--ui-input-bg); color: var(--ui-text); font: inherit; font-size: 13px; font-weight: 600; white-space: nowrap; cursor: pointer; }
  .fp button.on { border-color: var(--ui-accent); box-shadow: inset 0 0 0 1px var(--ui-accent); background: var(--ui-accent-soft); color: var(--ui-link); font-weight: 700; }
  .fp button:disabled { opacity: 0.55; cursor: not-allowed; }
  .fp button:focus-visible { outline: 2px solid var(--ui-accent); outline-offset: 2px; }
</style>
