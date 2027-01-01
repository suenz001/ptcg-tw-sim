<script lang="ts">
  /** ⭐v6.786 招式動畫的畫面：run() 播完（或被略過、分頁切走、圖還沒載好）就 resolve，呼叫端才結算。自己的寶可夢固定在左邊。 */
  import { onDestroy } from 'svelte';
  import { retryImg } from '$lib/img-retry';
  import { cardThumb } from '$lib/cards/thumb';
  import { frameAt, fxSheet, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';
  import type { FxItem } from './manifest';

  let { mySeat, imageOf }: { mySeat: 0 | 1; imageOf: (cardId: string) => string } = $props();
  let plan = $state.raw<MoveFxPlan | null>(null), t = $state(0);
  let attC = $state<HTMLCanvasElement | null>(null), defC = $state<HTMLCanvasElement | null>(null);
  let done: (() => void) | null = null, raf = 0, deadline: ReturnType<typeof setTimeout> | null = null, shownAt = 0;

  const att = $derived(plan && fxSheet(plan.attacker.item, 'attack')), def = $derived(plan?.defender ? fxSheet(plan.defender.item, 'hurt') : null);
  const tm = $derived(att ? moveFxTiming(att.act, plan?.hit ? def?.act ?? null : null) : null);
  const struck = $derived(!!plan?.hit && !!tm && t >= tm.hitMs), gone = $derived(!!plan?.faint && !!tm && t >= tm.hitMs + tm.hurtMs * 0.7);

  /** 回傳 true＝已經播到打中的那一刻（音效在 onhit 播過了） */
  export function run(p: MoveFxPlan, onhit: () => void): Promise<boolean> {
    const s = fxSheet(p.attacker.item, 'attack');
    if (done || !s || document.hidden) return Promise.resolve(false);
    return new Promise((resolve) => {
      let hit = false; const start = performance.now(), time = moveFxTiming(s.act, p.hit ? fxSheet(p.defender?.item, 'hurt')?.act ?? null : null);
      plan = p; t = 0; shownAt = start;
      done = () => { done = null; cancelAnimationFrame(raf); if (deadline !== null) clearTimeout(deadline); deadline = null; plan = null; resolve(hit); };
      const tick = (now: number) => {
        t = Math.max(0, now - start);
        if (!hit && t >= time.hitMs) { hit = true; try { onhit(); } catch { /* 音效不影響對戰 */ } }
        if (t >= time.totalMs + 150) done?.(); else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      deadline = setTimeout(() => done?.(), time.totalMs + 1500);   // 畫面更新停住（省電、卡頓）也一定會結算
    });
  }
  export function finish(): void { done?.(); }
  function skip() { if (performance.now() - shownAt >= 300) done?.(); }   // 連點招式鈕的第二下不算略過
  onDestroy(() => done?.());

  function draw(c: HTMLCanvasElement | null, s: ReturnType<typeof fxSheet>, side: MoveFxSide | null | undefined, frame: number, left: boolean) {
    const it = side?.item, g = c?.getContext('2d'); if (!g || !s || !it) return;
    g.clearRect(0, 0, it.w, it.h); g.save();
    if ((it.facing === 'right') !== left) { g.translate(it.w, 0); g.scale(-1, 1); }
    g.drawImage(s.img, (frame % s.act.cols) * it.w, Math.floor(frame / s.act.cols) * it.h, it.w, it.h, 0, 0, it.w, it.h); g.restore();
  }
  /** 腳底對齊同一條地面線，再以腳底為中心照身高縮放 */
  const place = (me: FxItem, other: FxItem | null | undefined) => `transform-origin:50% ${(me.anchor[1] / me.h) * 100}%;transform:translateY(${(1 - me.anchor[1] / me.h) * 100}%) scale(${moveFxScale(me, other).toFixed(3)})`;
  const attLeft = $derived(plan?.seat === mySeat);
  const attF = $derived(att && tm ? frameAt(t, tm.attackMs, att.act.frames) : 0), defF = $derived(def && tm && struck ? frameAt(t - tm.hitMs, tm.hurtMs, def.act.frames) : 0);   // 換幀才重畫
  $effect(() => { if (att) draw(attC, att, plan?.attacker, attF, attLeft); });
  $effect(() => { if (def) draw(defC, def, plan?.defender, defF, !attLeft); });
</script>

<svelte:document onvisibilitychange={() => { if (document.hidden) done?.(); }} />
{#if plan}
  <button type="button" class="move-fx" aria-label="略過招式動畫" onclick={skip} {@attach (el) => el.focus({ preventScroll: true })}>
    <span class="name">{plan.move}</span>
    <span class="stage" class:rev={!attLeft}>
      <span class="side"><canvas bind:this={attC} width={plan.attacker.item.w} height={plan.attacker.item.h} style={place(plan.attacker.item, def && plan.defender?.item)}></canvas></span>
      <span class="side" class:struck={struck && !def} class:gone>
        {#if def && plan.defender?.item}<canvas bind:this={defC} width={plan.defender.item.w} height={plan.defender.item.h} style={place(plan.defender.item, plan.attacker.item)}></canvas>
        {:else if plan.defender}<img src={cardThumb(imageOf(plan.defender.cardId))} use:retryImg={imageOf(plan.defender.cardId)} alt="" />{/if}
      </span>
    </span>
  </button>
{/if}

<style>
  .move-fx { position: fixed; inset: 0; overflow: hidden; z-index: 9700; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.2rem; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: radial-gradient(circle at 50% 50%, rgba(0, 0, 0, .55), rgba(0, 0, 0, .88)); -webkit-tap-highlight-color: transparent; }
  .move-fx:focus { outline: none; }
  .name { font-size: 1.5rem; font-weight: 700; text-shadow: 0 2px 8px #000; padding: 0 1rem; }
  .stage { display: flex; align-items: flex-end; justify-content: center; }
  .stage.rev { flex-direction: row-reverse; }
  .side { display: flex; align-items: flex-end; justify-content: center; width: min(48vw, 60vh, 420px); height: min(48vw, 60vh, 420px); transition: opacity .25s; }
  .side canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
  .side img { max-width: 62%; max-height: 90%; border-radius: 4%; display: block; }
  .struck img { animation: fx-shake .4s linear; }
  .gone { opacity: 0; }
  @keyframes fx-shake { 0%, 100% { transform: none; filter: none; } 20% { transform: translateX(-10px); filter: brightness(1.8); } 40% { transform: translateX(9px); } 60% { transform: translateX(-6px); } 80% { transform: translateX(4px); } }
</style>
