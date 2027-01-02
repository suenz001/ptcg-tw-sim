// v6.789 還原表（工具產生：比對 BASE blob 與本版，逐 hunk 取最小唯一上下文，當場驗證依序套用後逐位元等於 v6.788）。
//   歷史守衛的還原鏈由新到舊：revert-v6788 先呼叫本檔，把 v6.789 的改動退回 v6.788。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6790IfPresent } from './revert-v6790-fx-review-page.mjs';

export const V6789_EDITS = {
 "oracle-admin/admin.html": {
  "marker": "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.789';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
  "pairs": [
   [
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.789';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
    "\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.788';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
   ]
  ]
 },
 "src/lib/battle-fx/MoveFx.svelte": {
  "marker": "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxLayers, fxSheet, hitStop, moveClock, moveFxBox, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n  import { drawVfx, FX_COLORS } from './vfx';\n",
  "pairs": [
   [
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxLayers, fxSheet, hitStop, moveClock, moveFxBox, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n  import { drawVfx, FX_COLORS } from './vfx';\n",
    "\n  import { cardThumb } from '$lib/cards/thumb';\n  import { frameAt, fxLayers, fxSheet, hitStop, moveClock, moveFxScale, moveFxTiming, type MoveFxPlan, type MoveFxSide } from './play';\n  import { drawVfx, FX_COLORS } from './vfx';\n"
   ],
   [
    "\n  let plan = $state.raw<MoveFxPlan | null>(null), ms = $state(0);\n  let attC = $state<HTMLCanvasElement | null>(null), defC = $state<HTMLCanvasElement | null>(null), fxC = $state<HTMLCanvasElement | null>(null), stageEl = $state<HTMLElement | null>(null), viewEl = $state<HTMLElement | null>(null), spread = $state(0);\n  let done: (() => void) | null = null, raf = 0, deadline: ReturnType<typeof setTimeout> | null = null, shownAt = 0, calm = false;\n",
    "\n  let plan = $state.raw<MoveFxPlan | null>(null), ms = $state(0);\n  let attC = $state<HTMLCanvasElement | null>(null), defC = $state<HTMLCanvasElement | null>(null), fxC = $state<HTMLCanvasElement | null>(null), stageEl = $state<HTMLElement | null>(null);\n  let done: (() => void) | null = null, raf = 0, deadline: ReturnType<typeof setTimeout> | null = null, shownAt = 0, calm = false;\n"
   ],
   [
    "\n  const pre = $derived(tm ? clamp(ms / tm.hitMs) : 0), after = $derived(tm && struck ? t - tm.hitMs : 0);\n  const reach = $derived(plan?.shot || !plan?.hit || plan.effect?.style.mode === 'still' ? 8 : 46 + spread * 100);\n  const attX = $derived(post < 0 || !plan?.hit ? (pre < 0.3 ? 0 : pre < 0.66 ? -9 * ease((pre - 0.3) / 0.36) : -9 + (reach + 9) * clamp((pre - 0.66) / 0.34) ** 2) * (post < 0 ? 1 : 1 - ease(post / 320)) : reach * (1 - ease(after / 380)));\n",
    "\n  const pre = $derived(tm ? clamp(ms / tm.hitMs) : 0), after = $derived(tm && struck ? t - tm.hitMs : 0);\n  const reach = $derived(plan?.shot || !plan?.hit || plan.effect?.style.mode === 'still' ? 8 : 46);\n  const attX = $derived(post < 0 || !plan?.hit ? (pre < 0.3 ? 0 : pre < 0.66 ? -9 * ease((pre - 0.3) / 0.36) : -9 + (reach + 9) * clamp((pre - 0.66) / 0.34) ** 2) * (post < 0 ? 1 : 1 - ease(post / 320)) : reach * (1 - ease(after / 380)));\n"
   ],
   [
    "\n  const own = $derived(plan ? fxLayers(plan.effect) : []);\n  /** 特效畫布蓋滿中間那條寬銀幕；位置在一開始量一次（那時還沒有位移）；播放中寬度變了（轉向）就直接結算；只有高度變是手機網址列收合，照播 */\n  let geo = { iw: 0, w: 0, h: 0, a: { x: 0, y: 0 }, d: { x: 0, y: 0 }, ground: 0, box: 0 };\n  $effect(() => {\n    void plan; const c = fxC, st = stageEl, view = viewEl?.getBoundingClientRect(); if (!c || !st || !view || !plan) return;\n    const k = Math.min(1.5, devicePixelRatio || 1), sides = st.querySelectorAll<HTMLElement>('.side'), w = view.width, h = view.height; c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d')?.setTransform(k, 0, 0, k, 0, 0);\n    const mid = (el: HTMLElement | undefined, it: FxItem | null | undefined, other: FxItem | null | undefined) => { const r = el?.getBoundingClientRect(); if (!r) return { x: w / 2, y: h / 2, b: h / 2, s: 1 }; const body = it?.body ? (moveFxScale(it, other) * it.body / it.h) * r.height : r.height * 0.6; const b = r.bottom - view.top; return { x: r.left - view.left + r.width / 2, y: b - body * 0.52, b, s: r.width }; };\n    const di = def ? plan.defender?.item : null, a = mid(sides[0], plan.attacker.item, di), d = mid(sides[1], di, plan.attacker.item); geo = { iw: innerWidth, w, h, a, d, ground: a.b, box: a.s }; spread = Math.max(0, Math.abs(d.x - a.x) / a.s - 1);   // 兩邊拉開多少，衝刺就多跑多少\n  });\n",
    "\n  const own = $derived(plan ? fxLayers(plan.effect) : []);\n  /** 特效畫布蓋滿整個畫面；位置在一開始量一次（那時還沒有位移）；播放中寬度變了（轉向）就直接結算；只有高度變是手機網址列收合，照播 */\n  let geo = { w: 0, h: 0, a: { x: 0, y: 0 }, d: { x: 0, y: 0 }, ground: 0, box: 0 };\n  $effect(() => {\n    void plan; const c = fxC, st = stageEl; if (!c || !st || !plan) return;\n    const k = Math.min(1.5, devicePixelRatio || 1), sides = st.querySelectorAll<HTMLElement>('.side'), w = innerWidth, h = innerHeight; c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext('2d')?.setTransform(k, 0, 0, k, 0, 0);\n    const mid = (el: HTMLElement | undefined, it: FxItem | null | undefined, other: FxItem | null | undefined) => { const r = el?.getBoundingClientRect(); if (!r) return { x: w / 2, y: h / 2, b: h / 2, s: 1 }; const body = it?.body ? (moveFxScale(it, other) * it.body / it.h) * r.height : r.height * 0.6; return { x: r.left + r.width / 2, y: r.bottom - body * 0.52, b: r.bottom, s: r.width }; };\n    const di = def ? plan.defender?.item : null, a = mid(sides[0], plan.attacker.item, di), d = mid(sides[1], di, plan.attacker.item); geo = { w, h, a, d, ground: a.b, box: a.s };\n  });\n"
   ],
   [
    "\n\n<svelte:window onresize={() => { if (innerWidth !== geo.iw) done?.(); }} />\n<svelte:document onvisibilitychange={() => { if (document.hidden) done?.(); }} />\n{#if plan && color}\n  <button type=\"button\" class=\"move-fx\" aria-label=\"略過招式動畫\" onclick={skip} style=\"--q:{moveFxBox(plan.attacker.item, def && plan.defender?.item)}px;--c:{color[0]};--l:{color[1]};--k:{color[2]};--k2:{color[2]}e0;--c2:{color[0]}75\" {@attach (el) => el.focus({ preventScroll: true })}>\n    <span class=\"view\" bind:this={viewEl} style={calm || ms >= 140 ? '' : `clip-path:inset(${(50 * (1 - ease(ms / 140))).toFixed(1)}% 0)`}><span class=\"cam\" style=\"transform:translate({sx.toFixed(1)}px,{sy.toFixed(1)}px) scale({cam.toFixed(3)})\">\n      <span class=\"stage\" class:rev={!attLeft} bind:this={stageEl}>\n",
    "\n\n<svelte:window onresize={() => { if (innerWidth !== geo.w) done?.(); }} />\n<svelte:document onvisibilitychange={() => { if (document.hidden) done?.(); }} />\n{#if plan && color}\n  <button type=\"button\" class=\"move-fx\" aria-label=\"略過招式動畫\" onclick={skip} style=\"--c:{color[0]};--l:{color[1]};--k:{color[2]};--k2:{color[2]}e0;--c2:{color[0]}75\" {@attach (el) => el.focus({ preventScroll: true })}>\n    <span class=\"cam\" style=\"transform:translate({sx.toFixed(1)}px,{sy.toFixed(1)}px) scale({cam.toFixed(3)})\">\n      <span class=\"stage\" class:rev={!attLeft} bind:this={stageEl}>\n"
   ],
   [
    "\n    {#if band > 0.01}<span class=\"band\" class:art={plan.cutin} class:flip={!attLeft} style=\"opacity:{band.toFixed(2)};transform:translateX({bandX.toFixed(1)}%) skewY({-1.5 * dir}deg)\">\n      {#if plan.cutin}<img src={cardThumb(imageOf(plan.attacker.cardId))} use:retryImg={imageOf(plan.attacker.cardId)} alt=\"\" />{/if}<span class=\"name\">{plan.move}</span></span>{/if}</span>\n  </button>\n",
    "\n    {#if band > 0.01}<span class=\"band\" class:art={plan.cutin} class:flip={!attLeft} style=\"opacity:{band.toFixed(2)};transform:translateX({bandX.toFixed(1)}%) skewY({-1.5 * dir}deg)\">\n      {#if plan.cutin}<img src={cardThumb(imageOf(plan.attacker.cardId))} use:retryImg={imageOf(plan.attacker.cardId)} alt=\"\" />{/if}<span class=\"name\">{plan.move}</span></span>{/if}\n  </button>\n"
   ],
   [
    "\n<style>\n  .move-fx { --s: min(48vw, 66vh, 540px, var(--q)); position: fixed; inset: 0; overflow: hidden; z-index: 9700; display: block; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: rgba(2, 3, 7, .86); -webkit-tap-highlight-color: transparent; }\n  .move-fx:focus { outline: none; }\n  /* ⭐v6.789 寬銀幕（站長 2027-01-02：像電影、機器人大戰，只留中間的部分）：上下壓黑，演出都在中間這一條，不用把角色放大 */\n  .view { position: absolute; left: 0; right: 0; top: 50%; height: min(100vh, calc(var(--s) * 1.34)); transform: translateY(-50%); overflow: hidden; background: radial-gradient(ellipse 62% 90% at 50% 74%, var(--k2), rgba(4, 5, 10, .97) 78%); box-shadow: 0 -2px 0 var(--c), 0 2px 0 var(--c), 0 0 34px var(--c2); }\n  .cam { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transform-origin: 50% 60%; will-change: transform; }\n  .stage { position: relative; display: flex; align-items: flex-end; justify-content: center; margin-top: calc(var(--s) * .05); gap: clamp(0px, calc((100vw - var(--s) * 2.4) / 2), calc(var(--s) * .6)); }\n  .stage.rev { flex-direction: row-reverse; }\n",
    "\n<style>\n  .move-fx { --s: min(48vw, 66vh, 540px); position: fixed; inset: 0; overflow: hidden; z-index: 9700; display: block; padding: 0; border: 0; cursor: pointer; color: #fff; font: inherit; background: radial-gradient(ellipse at 50% 62%, var(--k2), rgba(4, 5, 10, .95) 72%); -webkit-tap-highlight-color: transparent; }\n  .move-fx:focus { outline: none; }\n  .cam { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; transform-origin: 50% 60%; will-change: transform; }\n  .stage { position: relative; display: flex; align-items: flex-end; justify-content: center; margin-top: 9vh; }\n  .stage.rev { flex-direction: row-reverse; }\n"
   ],
   [
    "\n  /* 直式手機：兩邊的格子重疊一點，角色才夠大 */\n  @media (max-aspect-ratio: 3/4) { .move-fx { --s: min(60vw, 46vh, var(--q)); } .stage:not(.rev) .side + .side { margin-left: calc(var(--s) * -.37); } .stage.rev .side + .side { margin-right: calc(var(--s) * -.37); } }\n  .side { position: relative; display: flex; align-items: flex-end; justify-content: center; width: var(--s); height: var(--s); transition: opacity .25s; }\n",
    "\n  /* 直式手機：兩邊的格子重疊一點，角色才夠大 */\n  @media (max-aspect-ratio: 3/4) { .move-fx { --s: min(60vw, 46vh); } .stage:not(.rev) .side + .side { margin-left: -22vw; } .stage.rev .side + .side { margin-right: -22vw; } }\n  .side { position: relative; display: flex; align-items: flex-end; justify-content: center; width: var(--s); height: var(--s); transition: opacity .25s; }\n"
   ],
   [
    "\n  .flash { position: absolute; inset: 0; background: var(--l); pointer-events: none; }\n  .dmg { position: absolute; left: 0; right: 0; bottom: 78%; z-index: 3; display: flex; flex-direction: column; align-items: center; font-size: clamp(30px, min(9vmin, calc(var(--s) * .13)), 64px); line-height: 1; font-weight: 900; font-style: normal; color: #fff3d6; -webkit-text-stroke: 1px #5c1a08; text-shadow: 0 3px 0 #5c1a08, 0 0 18px var(--c); }\n  .dmg.big { font-size: clamp(34px, min(12vmin, calc(var(--s) * .16)), 88px); color: #ffd75e; }\n  .dmg i { font-style: normal; font-size: .55em; color: #fff; margin-top: .12em; padding: .08em .5em .12em; border-radius: .3em; background: #b3261e; -webkit-text-stroke: 0; text-shadow: none; }\n  .band { position: absolute; left: -4%; right: -4%; top: 5%; z-index: 4; display: flex; align-items: center; justify-content: center; height: clamp(50px, calc(var(--s) * .18), 84px); overflow: hidden; pointer-events: none; background: linear-gradient(90deg, rgba(6, 6, 12, .96), var(--k) 50%, rgba(6, 6, 12, .96)); border-block: 3px solid var(--c); box-shadow: 0 0 26px var(--c); }\n  .band.art { height: clamp(74px, calc(var(--s) * .3), 130px); justify-content: flex-end; }\n  .band.art.flip { justify-content: flex-start; }\n",
    "\n  .flash { position: absolute; inset: 0; background: var(--l); pointer-events: none; }\n  .dmg { position: absolute; left: 0; right: 0; bottom: 78%; z-index: 3; display: flex; flex-direction: column; align-items: center; font-size: clamp(34px, 9vmin, 64px); line-height: 1; font-weight: 900; font-style: normal; color: #fff3d6; -webkit-text-stroke: 1px #5c1a08; text-shadow: 0 3px 0 #5c1a08, 0 0 18px var(--c); }\n  .dmg.big { font-size: clamp(44px, 12vmin, 88px); color: #ffd75e; }\n  .dmg i { font-style: normal; font-size: .55em; color: #fff; margin-top: .12em; padding: .08em .5em .12em; border-radius: .3em; background: #b3261e; -webkit-text-stroke: 0; text-shadow: none; }\n  .band { position: absolute; left: -4%; right: -4%; top: 11%; z-index: 4; display: flex; align-items: center; justify-content: center; height: clamp(58px, 11vh, 84px); overflow: hidden; pointer-events: none; background: linear-gradient(90deg, rgba(6, 6, 12, .96), var(--k) 50%, rgba(6, 6, 12, .96)); border-block: 3px solid var(--c); box-shadow: 0 0 26px var(--c); }\n  .band.art { height: clamp(92px, 19vh, 150px); justify-content: flex-end; }\n  .band.art.flip { justify-content: flex-start; }\n"
   ]
  ]
 },
 "src/lib/battle-fx/play.ts": {
  "marker": "\n  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);\n}\n\n/** ⭐v6.789 一格最大幾 px：素材放大超過 FX_MAX_ZOOM 倍就會糊（站長 2027-01-02：不要為了放大犧牲畫質）。素材畫得越大張，這裡自動跟著變大。 */\nexport const FX_MAX_ZOOM = 1.15, FX_MIN_BOX = 320;\nexport function moveFxBox(me: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, other: Pick<FxItem, 'height' | 'body' | 'w' | 'h'> | null | undefined): number {\n  const fit = (x: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, y: Pick<FxItem, 'height'> | null | undefined) => (Math.max(x.w, x.h) * FX_MAX_ZOOM) / moveFxScale(x, y);\n  return Math.round(Math.max(FX_MIN_BOX, Math.min(fit(me, other), other ? fit(other, me) : Infinity)));\n}\n",
  "pairs": [
   [
    "\n  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);\n}\n\n/** ⭐v6.789 一格最大幾 px：素材放大超過 FX_MAX_ZOOM 倍就會糊（站長 2027-01-02：不要為了放大犧牲畫質）。素材畫得越大張，這裡自動跟著變大。 */\nexport const FX_MAX_ZOOM = 1.15, FX_MIN_BOX = 320;\nexport function moveFxBox(me: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, other: Pick<FxItem, 'height' | 'body' | 'w' | 'h'> | null | undefined): number {\n  const fit = (x: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, y: Pick<FxItem, 'height'> | null | undefined) => (Math.max(x.w, x.h) * FX_MAX_ZOOM) / moveFxScale(x, y);\n  return Math.round(Math.max(FX_MIN_BOX, Math.min(fit(me, other), other ? fit(other, me) : Infinity)));\n}\n",
    "\n  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);\n}\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "\n */\nexport const VERSION = '6.789';\n",
  "pairs": [
   [
    "\n */\nexport const VERSION = '6.789';\n",
    "\n */\nexport const VERSION = '6.788';\n"
   ]
  ]
 },
 "static/changelog-archive.html": {
  "marker": "\n<details>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n        <div class=\"log-body\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n",
  "pairs": [
   [
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n        <div class=\"log-body\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n",
    "\n<details>\n        <summary><span class=\"ver-badge\">v6.748</span> <b>積分賽穩定性修正</b><br>積分賽外框、個人計時與連線異常時的處理修正。</summary>\n"
   ]
  ]
 },
 "static/changelog-bodies.html": {
  "marker": "<div class=\"log-body\" data-ver=\"v6.776\">接受好友邀請時剛好斷線，邀請會留著，再按一次就能接著進房。頁面載入失敗時只會重抓壞掉的檔案。</div>\n<div class=\"log-body\" data-ver=\"v6.775\">接受好友邀請時，會先確認坐得進去才離開原本那一局；比賽開始、配對成功時不會被邀請帶走。手機上頁面載入失敗時會自動重新抓一次，並顯示錯誤代碼。</div>\n",
  "pairs": [
   [
    "<div class=\"log-body\" data-ver=\"v6.776\">接受好友邀請時剛好斷線，邀請會留著，再按一次就能接著進房。頁面載入失敗時只會重抓壞掉的檔案。</div>\n<div class=\"log-body\" data-ver=\"v6.775\">接受好友邀請時，會先確認坐得進去才離開原本那一局；比賽開始、配對成功時不會被邀請帶走。手機上頁面載入失敗時會自動重新抓一次，並顯示錯誤代碼。</div>\n",
    "<div class=\"log-body\" data-ver=\"v6.775\">接受好友邀請時，會先確認坐得進去才離開原本那一局；比賽開始、配對成功時不會被邀請帶走。手機上頁面載入失敗時會自動重新抓一次，並顯示錯誤代碼。</div>\n"
   ],
   [
    "\n<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n",
    "\n<div class=\"log-body\" data-ver=\"v6.750\"><ul><li>用信箱註冊、再綁定 Google 的帳號（兩邊信箱不同也可以），現在能參加積分賽。</li><li>編輯牌組、看卡牌或積分賽時都能直接改名片，關閉後留在原本的頁面。</li><li>積分賽頁的「我的積分」改為顯示自己的名片頭像。</li><li>積分賽排行榜不再顯示勝敗場數，保留名次、玩家、階級與積分；自己的勝敗場數仍可在「我的積分」查看。</li></ul></div>\n<div class=\"log-body\" data-ver=\"v6.749\"><ul><li>先前發起後一律顯示「隨機」，但比賽實際採用的一直是發起時選的設定，已進行的比賽不受影響。</li><li>在其他裝置報名的賽事，查不到設定時不再顯示「隨機」。</li></ul></div>\n<!-- v6.264 首頁「版本更新記錄」較舊條目的補充說明。\n"
   ]
  ]
 },
 "static/changelog.html": {
  "marker": "<details open>\n        <summary><span class=\"ver-badge\">v6.789</span> <b>招式動畫改成寬銀幕，畫質更清楚</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，招式動畫改成中間一條寬銀幕，角色不再過度放大，畫面更清楚。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.788</span> <b>招式動畫加強打擊感與屬性特效</b><br></summary>\n",
  "pairs": [
   [
    "<details open>\n        <summary><span class=\"ver-badge\">v6.789</span> <b>招式動畫改成寬銀幕，畫質更清楚</b><br></summary>\n        <div class=\"log-body\">和 AI 對戰時，招式動畫改成中間一條寬銀幕，角色不再過度放大，畫面更清楚。</div>\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.788</span> <b>招式動畫加強打擊感與屬性特效</b><br></summary>\n",
    "<details open>\n        <summary><span class=\"ver-badge\">v6.788</span> <b>招式動畫加強打擊感與屬性特效</b><br></summary>\n"
   ],
   [
    "\n      </details>\n      <details data-ver=\"v6.776\">\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n      </details>\n",
    "\n      </details>\n      <details>\n        <summary><span class=\"ver-badge\">v6.776</span> <b>好友邀請斷線可以接著進房；頁面修復更穩</b><br></summary>\n        <div class=\"log-body\">接受好友邀請時剛好斷線，邀請會留著，再按一次就能接著進房。頁面載入失敗時只會重抓壞掉的檔案。</div>\n      </details>\n"
   ],
   [
    "\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n",
    "\n      </details>\n      <details data-ver=\"v6.749\">\n        <summary><span class=\"ver-badge\">v6.749</span> <b>社群賽先後攻顯示修正</b><br>發起社群賽後，報名資訊會正確顯示發起時選的先後攻。</summary>\n      </details>\n      <p class=\"changelog-archive-link\" style=\"margin:0.9rem 0 0.2rem;padding:0.7rem 0.9rem;border:1px dashed #c8d8f0;border-radius:6px;background:#f7fbff;font-size:0.92rem;line-height:1.6;color:#334;\">\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.789\n",
  "pairs": [
   [
    "6.789\n",
    "6.788\n"
   ]
  ]
 }
};

export function revertV6789IfPresent(path, source) {
  const edit = V6789_EDITS[path];
  let text = revertV6790IfPresent(path, source);
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6789 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
