<script lang="ts">
  import { moveFxEnabled, setMoveFxEnabled } from './play';
  let { onchange }: { onchange: (on: boolean) => void } = $props();
  let on = $state(moveFxEnabled());
</script>

<label class="fx-set"><input type="checkbox" checked={on} onchange={(e) => { on = e.currentTarget.checked; setMoveFxEnabled(on); onchange(on); }} /><span>🎬 播放招式動畫</span></label>

<style>
  .fx-set { display: flex; align-items: center; gap: .6rem; margin-bottom: 1.5rem; background: rgba(0, 0, 0, .2); padding: 1rem; border-radius: 8px; border: 1px solid #2a4a2a; color: #f0f0f0; font-weight: 700; cursor: pointer; }
</style>
