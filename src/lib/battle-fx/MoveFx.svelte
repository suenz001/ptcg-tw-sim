<script lang="ts">
  /**
   * ⭐v6.786 招式動畫的畫面：run() 播完（或被略過、分頁切走、圖還沒載好）就 resolve，呼叫端才結算。自己的寶可夢固定在左邊。
   * ⭐v6.788 演出（站長 2027-01-02：要有張力、打擊感、特效）：招式橫幅與 ex 特寫 → 蓄力 → 衝刺或射出 → 打中定格、閃光、震動、鏡頭推進、屬性特效、擊退、傷害數字。
   *   位移、震動都由同一個時間算出來，不另外排動畫；略過時沒有任何東西會留在畫面上。
   */
  import { onDestroy } from 'svelte';
  import { retryImg } from '$lib/img-retry';
  import { cardThumb } from '$lib/cards/thumb';
  import { frameAt, fxLayers, fxSheet, hitStop, moveClock, moveFxBox, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';
  import { drawVfx, FX_COLORS } from './vfx';
  import type { FxItem } from './manifest';

  let { mySeat, imageOf }: { mySeat: 0 | 1; imageOf: (cardId: string) => string } = $props();
  let plan = $state.raw<MoveFxPlan | null>(null), ms = $state(0);
  let attC = $state<HTMLCanvasElement | null>(null), defC = $state<HTMLCanvasElement | null>(null), fxC = $state<HTMLCanvasElement | null>(null), stageEl = $state<HTMLElement | null>(null), viewEl = $state<HTMLElement | null>(null), spread = $state(0);
  let done: (() => void) | null = null, raf = 0, deadline: ReturnType<typeof setTimeout> | null = null, shownAt = 0, calm = false;

  const att = $derived(plan && fxSheet(plan.attacker.item, 'attack')), def = $derived(plan?.defender ? fxSheet(plan.defender.item, 'hurt') : null);
  const tm = $derived(att ? moveFxTiming(att.act, plan?.hit ? def?.act ?? null : null) : null), stop = $derived(plan ? hitStop(plan) : 0);
  const t = $derived(tm ? moveClock(ms, tm.hitMs, stop) : 0), post = $derived(tm ? ms - tm.hitMs : -1);
  const struck = $derived(!!plan?.hit && post >= 0), gone = $derived(!!plan?.faint && !!tm && t >= tm.hitMs + tm.hurtMs * 0.55);

  /** 回傳 true＝已經播到打中的那一刻（音效在 onhit 播過了） */
  export function run(p: MoveFxPlan, onhit: () => void): Promise<boolean> {
    const s = fxSheet(p.attacker.item, 'attack');
    if (done || !s || document.hidden) return Promise.resolve(false);
    return new Promise((resolve) => {
      let hit = false; const start = performance.now(), time = moveFxTiming(s.act, p.hit ? fxSheet(p.defender?.item, 'hurt')?.act ?? null : null), total = time.totalMs + hitStop(p) + (p.hit ? 420 : 200);
      try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { calm = false; }
      plan = p; ms = 0; shownAt = start;
      done = () => { done = null; cancelAnimationFrame(raf); if (deadline !== null) clearTimeout(deadline); deadline = null; plan = null; resolve(hit); };
      const tick = (now: number) => {
        ms = Math.max(0, now - start);
        if (!hit && ms >= time.hitMs) { hit = true; try { onhit(); } catch { /* 音效不影響對戰 */ } }
        if (ms >= total) done?.(); else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      deadline = setTimeout(() => done?.(), total + 1500);   // 畫面更新停住（省電、卡頓）也一定會結算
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
  const attLeft = $derived(plan?.seat === mySeat), dir = $derived<1 | -1>(attLeft ? 1 : -1);
  // 定格時直接停在被打到的姿勢（受擊第 1 幀是站姿）
  const attF = $derived(att && tm ? frameAt(t, tm.attackMs, att.act.frames) : 0), defF = $derived(def && tm && struck ? Math.max(1, frameAt(t - tm.hitMs, tm.hurtMs, def.act.frames)) : 0);   // 換幀才重畫
  $effect(() => { if (att) draw(attC, att, plan?.attacker, attF, attLeft); });
  $effect(() => { if (def) draw(defC, def, plan?.defender, defF, !attLeft); });

  // ── 演出的位移：單位是「一格」的寬（%），正＝往對手方向 ──
  const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
  const pre = $derived(tm ? clamp(ms / tm.hitMs) : 0), after = $derived(tm && struck ? t - tm.hitMs : 0);
  const reach = $derived(plan?.shot || !plan?.hit || plan.effect?.style.mode === 'still' ? 8 : 46 + spread * 100);
  const attX = $derived(post < 0 || !plan?.hit ? (pre < 0.3 ? 0 : pre < 0.66 ? -9 * ease((pre - 0.3) / 0.36) : -9 + (reach + 9) * clamp((pre - 0.66) / 0.34) ** 2) * (post < 0 ? 1 : 1 - ease(post / 320)) : reach * (1 - ease(after / 380)));
  const punch = $derived(plan?.big ? 1.35 : 1), defX = $derived(struck ? (ease(post / 110) * 17 * punch) * (plan?.faint ? 1 : 1 - ease((after - 130) / 330)) : 0);
  const defRot = $derived(struck ? 9 * punch * (1 - ease(after / 330)) : 0), white = $derived(struck && !calm ? 1 + 1.9 * (1 - clamp(post / 120)) : 1);
  const shake = $derived(struck && !calm ? (plan?.effect?.style.shake ?? (plan?.big ? 15 : 9)) * (1 - clamp(post / 430)) : 0);
  const sx = $derived(Math.sin(ms * 0.155) * shake), sy = $derived(Math.cos(ms * 0.213) * shake * 0.6);
  const cam = $derived(calm ? 1 : post < 0 ? 1 + 0.05 * clamp((pre - 0.3) / 0.7) : plan?.hit ? 1.05 + 0.07 * punch * (1 - ease((post - stop) / 420)) * (post < 70 ? 0.4 + 0.6 * clamp(post / 70) : 1) : 1.05);
  const color = $derived(plan ? plan.effect?.style.colors ?? FX_COLORS[plan.kind] : null);
  const band = $derived(clamp(ms / 110) * (1 - clamp((pre - 0.56) / 0.14))), bandX = $derived((1 - ease(ms / 130)) * -60 * dir + clamp((pre - 0.56) / 0.14) ** 2 * 70 * dir);

  const own = $derived(plan ? fxLayers(plan.effect) : []);
  /** 特效畫布蓋滿中間那條寬銀幕；位置在一開始量一次（那時還沒有位移）；播放中寬度變了（轉向）就直接結算；只有高度變是手機網址列收合，照播 */
  let geo = { iw: 0, w: 0, h: 0, a: { x: 0, y: 0 }, d: { x: 0, y: 0 }, ground: 0, box: 0 };
  $effect(() => {
    void plan; const c = fxC, st = stageEl, view = viewEl?.getBoundingClientRect(); if (!c || !st || !view || !plan) return;
    const k = Math.min(1.5, devicePixelRatio || 1), sides = st.querySelectorAll<HTMLElement>('.side'), w = view.width, h = view.height; c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d')?.setTransform(k, 0, 0, k, 0, 0);
    const mid = (el: HTMLElement | undefined, it: FxItem | null | undefined, other: FxItem | null | undefined) => { const r = el?.getBoundingClientRect(); if (!r) return { x: w / 2, y: h / 2, b: h / 2, s: 1 }; const body = it?.body ? (moveFxScale(it, other) * it.body / it.h) * r.height : r.height * 0.6; const b = r.bottom - view.top; return { x: r.left - view.left + r.width / 2, y: b - body * 0.52, b, s: r.width }; };
    const di = def ? plan.defender?.item : null, a = mid(sides[0], plan.attacker.item, di), d = mid(sides[1], di, plan.attacker.item); geo = { iw: innerWidth, w, h, a, d, ground: a.b, box: a.s }; spread = Math.max(0, Math.abs(d.x - a.x) / a.s - 1);   // 兩邊拉開多少，衝刺就多跑多少
  });
  $effect(() => {
    const g = fxC?.getContext('2d'); if (!g || !plan || !geo.w) return; const q = geo;
    drawVfx(g, q.w, q.h, { kind: plan.kind, shot: plan.shot, slash: plan.slash && !plan.shot, big: plan.big, hit: plan.hit, dir, a: { x: q.a.x + (attX / 100) * q.box * dir, y: q.a.y }, d: q.d, ground: q.ground, u: q.box * 0.36, pre, post, colors: plan.effect?.style.colors, builtin: plan.effect?.style.builtin, layers: own, hitMs: tm?.hitMs });
  });
</script>

<svelte:window onresize={() => { if (innerWidth !== geo.iw) done?.(); }} />
<svelte:document onvisibilitychange={() => { if (document.hidden) done?.(); }} />
{#if plan && color}
  <button type="button" class="move-fx" aria-label="略過招式動畫" onclick={skip} style="--q:{moveFxBox(plan.attacker.item, def && plan.defender?.item)}px;--c:{color[0]};--l:{color[1]};--k:{color[2]};--k2:{color[2]}e0;--c2:{color[0]}75" {@attach (el) => el.focus({ preventScroll: true })}>
    <span class="view" bind:this={viewEl} style={calm || ms >= 140 ? '' : `clip-path:inset(${(50 * (1 - ease(ms / 140))).toFixed(1)}% 0)`}><span class="cam" style="transform:translate({sx.toFixed(1)}px,{sy.toFixed(1)}px) scale({cam.toFixed(3)})">
      <span class="stage" class:rev={!attLeft} bind:this={stageEl}>
        <span class="floor"></span>
        <span class="side" class:front={post < 0 || post > 500}><span class="body" style="transform:translateX({(attX * dir).toFixed(2)}%)"><canvas bind:this={attC} width={plan.attacker.item.w} height={plan.attacker.item.h} style={place(plan.attacker.item, def && plan.defender?.item)}></canvas></span></span>
        <span class="side" class:gone><span class="body" style="transform:translateX({(defX * dir).toFixed(2)}%) rotate({(defRot * dir).toFixed(2)}deg);{white > 1.01 ? `filter:brightness(${white.toFixed(2)})` : ''}">
          {#if def && plan.defender?.item}<canvas bind:this={defC} width={plan.defender.item.w} height={plan.defender.item.h} style={place(plan.defender.item, plan.attacker.item)}></canvas>
          {:else if plan.defender}<img src={cardThumb(imageOf(plan.defender.cardId))} use:retryImg={imageOf(plan.defender.cardId)} alt="" />{/if}
        </span>{#if struck && (plan.dmg || plan.faint)}<b class="dmg" class:big={plan.big} style="transform:scale({(post < 90 ? 0.5 + 0.75 * clamp(post / 90) : 1 + 0.25 * (1 - ease((post - 90) / 160))).toFixed(2)})">{plan.dmg ? `-${plan.dmg}` : ''}{#if plan.faint}<i>昏厥</i>{/if}</b>{/if}</span>
      </span>
      <canvas class="vfx" bind:this={fxC}></canvas>
    </span>
    {#if struck && !calm && post < 170}<span class="flash" style="opacity:{((plan.big ? 0.42 : 0.28) * (1 - post / 170)).toFixed(2)}"></span>{/if}
    {#if band > 0.01}<span class="band" class:art={plan.cutin} class:flip={!attLeft} style="opacity:{band.toFixed(2)};transform:translateX({bandX.toFixed(1)}%) skewY({-1.5 * dir}deg)">
      {#if plan.cutin}<img src={cardThumb(imageOf(plan.attacker.cardId))} use:retryImg={imageOf(plan.attacker.cardId)} alt="" />{/if}<span class="name">{plan.move}</span></span>{/if}</span>
  </button>
{/if}

<style>
  .move-fx { --s: min(48vw, 66vh, 540px, var(--q)); position: fixed; inset: 0; overflow: hidden; z-index: 9700; display: block; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: rgba(2, 3, 7, .86); -webkit-tap-highlight-color: transparent; }
  .move-fx:focus { outline: none; }
  /* ⭐v6.789 寬銀幕（站長 2027-01-02：像電影、機器人大戰，只留中間的部分）：上下壓黑，演出都在中間這一條，不用把角色放大 */
  .view { position: absolute; left: 0; right: 0; top: 50%; height: min(100vh, calc(var(--s) * 1.34)); transform: translateY(-50%); overflow: hidden; background: radial-gradient(ellipse 62% 90% at 50% 74%, var(--k2), rgba(4, 5, 10, .97) 78%); box-shadow: 0 -2px 0 var(--c), 0 2px 0 var(--c), 0 0 34px var(--c2); }
  .cam { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transform-origin: 50% 60%; will-change: transform; }
  .stage { position: relative; display: flex; align-items: flex-end; justify-content: center; margin-top: calc(var(--s) * .05); gap: clamp(0px, calc((100vw - var(--s) * 2.4) / 2), calc(var(--s) * .6)); }
  .stage.rev { flex-direction: row-reverse; }
  .floor { position: absolute; left: -12%; right: -12%; bottom: calc(var(--s) * -.17); height: calc(var(--s) * .34); background: radial-gradient(ellipse 50% 50% at 50% 50%, var(--c2), transparent 74%); }
  /* 直式手機：兩邊的格子重疊一點，角色才夠大 */
  @media (max-aspect-ratio: 3/4) { .move-fx { --s: min(60vw, 46vh, var(--q)); } .stage:not(.rev) .side + .side { margin-left: calc(var(--s) * -.37); } .stage.rev .side + .side { margin-right: calc(var(--s) * -.37); } }
  .side { position: relative; display: flex; align-items: flex-end; justify-content: center; width: var(--s); height: var(--s); transition: opacity .25s; }
  .side.front { z-index: 1; }
  .body { width: 100%; height: 100%; display: flex; align-items: flex-end; justify-content: center; transform-origin: 50% 90%; }
  .side canvas { width: 100%; height: 100%; object-fit: contain; display: block; }
  .side img { max-width: 62%; max-height: 90%; border-radius: 4%; display: block; }
  .vfx { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .gone .body { opacity: 0; transition: opacity .25s; }
  .flash { position: absolute; inset: 0; background: var(--l); pointer-events: none; }
  .dmg { position: absolute; left: 0; right: 0; bottom: 78%; z-index: 3; display: flex; flex-direction: column; align-items: center; font-size: clamp(30px, min(9vmin, calc(var(--s) * .13)), 64px); line-height: 1; font-weight: 900; font-style: normal; color: #fff3d6; -webkit-text-stroke: 1px #5c1a08; text-shadow: 0 3px 0 #5c1a08, 0 0 18px var(--c); }
  .dmg.big { font-size: clamp(34px, min(12vmin, calc(var(--s) * .16)), 88px); color: #ffd75e; }
  .dmg i { font-style: normal; font-size: .55em; color: #fff; margin-top: .12em; padding: .08em .5em .12em; border-radius: .3em; background: #b3261e; -webkit-text-stroke: 0; text-shadow: none; }
  .band { position: absolute; left: -4%; right: -4%; top: 5%; z-index: 4; display: flex; align-items: center; justify-content: center; height: clamp(50px, calc(var(--s) * .18), 84px); overflow: hidden; pointer-events: none; background: linear-gradient(90deg, rgba(6, 6, 12, .96), var(--k) 50%, rgba(6, 6, 12, .96)); border-block: 3px solid var(--c); box-shadow: 0 0 26px var(--c); }
  .band.art { height: clamp(74px, calc(var(--s) * .3), 130px); justify-content: flex-end; }
  .band.art.flip { justify-content: flex-start; }
  .band img { position: absolute; left: 3%; top: 0; width: min(62%, 560px); height: 100%; object-fit: cover; object-position: 50% 22%; -webkit-mask-image: linear-gradient(90deg, transparent, #000 12% 62%, transparent); mask-image: linear-gradient(90deg, transparent, #000 12% 62%, transparent); }
  .band.flip img { left: auto; right: 3%; }
  .name { position: relative; padding: 0 8%; font-size: clamp(24px, 6.4vmin, 46px); font-weight: 900; letter-spacing: .06em; color: #fff; text-shadow: 0 2px 0 #000, 0 0 16px var(--c); }
</style>
