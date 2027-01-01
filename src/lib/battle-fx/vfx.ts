/**
 * ⭐v6.788 招式動畫的特效（站長 2027-01-02：要有張力、打擊感、特效，參考他自己的《江湖再戰》）。
 *   全部用程式畫在一張畫布上：不下載圖、不留狀態，同一個時間點畫出來一定一樣（粒子位置只由時間和編號決定）。
 *   發光用預先畫好的圓點疊加，不用 shadowBlur（手機會頓）。
 */
export type FxKind = 'Fire' | 'Water' | 'Lightning' | 'Grass' | 'Psychic' | 'Fighting' | 'Darkness' | 'Metal' | 'Dragon' | 'Colorless';
import type { FxLayer } from './manifest';
/** 主色、亮色、深色（橫幅與背景也用這一份） */
export const FX_COLORS: Record<FxKind, [string, string, string]> = {
  Fire: ['#ff6a1f', '#ffd76a', '#7a1a05'], Water: ['#2f9bff', '#c9f1ff', '#06305f'], Lightning: ['#ffd21f', '#fffbd0', '#5f4300'], Grass: ['#4fc04a', '#dcffb0', '#0f4217'], Psychic: ['#c04dff', '#ffd0ff', '#40105c'],
  Fighting: ['#e0692f', '#ffdfb0', '#5a2410'], Darkness: ['#7b3fd0', '#e0b8ff', '#160a2b'], Metal: ['#9fb3c8', '#ffffff', '#26323f'], Dragon: ['#c9a227', '#9ffff0', '#1d3a4a'], Colorless: ['#d8d2c4', '#ffffff', '#3a3833'],
};
export const fxKind = (t: string | null | undefined): FxKind => (t && t in FX_COLORS ? (t as FxKind) : 'Colorless');
/** 招式看名字分兩類：打得遠的射出去，其餘衝上去打。爪、斬類再多畫刀光 */
export const isShot = (move: string): boolean => /射擊|射線|光線|光束|光炮|加農|大砲|大炮|砲|炮|槍|子彈|噴射|吐息|波動|水流|水泵|閃電|電擊|雷|伏特|火焰|烈焰|爆炎|噴火|念力|強念|幻象|暗影|流星|手裏劍|手裡劍|飛彈|飛葉|陣雨|交響|風暴|暴風|能量球|狂火|水滴|旋濺|傾瀉|駭入|詛咒|爆發/.test(move) && !/爪|拳|踢|撞|咬|斬|頭擊|突刺|合擊/.test(move);
export const isSlash = (move: string): boolean => /爪|斬|切|撕|裂|刀|刃|劍|剪|鐮|尾|翼|翅|葉片/.test(move);

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const out3 = (x: number) => 1 - (1 - clamp(x)) ** 3;
/** 固定的亂數：同一個編號永遠一樣 */
const rnd = (i: number, k = 0): number => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };

const dots = new Map<string, HTMLCanvasElement>();
function dot(color: string): HTMLCanvasElement {
  let c = dots.get(color); if (c) return c;
  c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(0.25, color); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); dots.set(color, c); return c;
}
type G = CanvasRenderingContext2D;
const glow = (g: G, x: number, y: number, r: number, color: string, a = 1) => { if (a <= 0 || r <= 0) return; g.globalAlpha = clamp(a); g.drawImage(dot(color), x - r, y - r, r * 2, r * 2); };
/** 兩頭尖的光條 */
function streak(g: G, x: number, y: number, ang: number, from: number, to: number, w: number, color: string, a: number) {
  if (a <= 0 || to <= from) return; g.save(); g.translate(x, y); g.rotate(ang); g.globalAlpha = clamp(a); g.fillStyle = color; g.beginPath(); g.moveTo(from, 0); g.lineTo((from + to) / 2, -w / 2); g.lineTo(to, 0); g.lineTo((from + to) / 2, w / 2); g.closePath(); g.fill(); g.restore();
}
function ring(g: G, x: number, y: number, r: number, w: number, color: string, a: number, flat = 1) { if (a <= 0 || r <= 0) return; g.globalAlpha = clamp(a); g.strokeStyle = color; g.lineWidth = Math.max(0.5, w); g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, Math.PI * 2); g.stroke(); }
function bolt(g: G, x0: number, y0: number, x1: number, y1: number, seed: number, w: number, color: string, a: number) {
  const n = 9, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; g.beginPath(); g.moveTo(x0, y0);
  for (let i = 1; i < n; i++) { const k = i / n, o = (rnd(i, seed) - 0.5) * L * 0.22; g.lineTo(x0 + dx * k - (dy / L) * o, y0 + dy * k + (dx / L) * o); }
  g.lineTo(x1, y1); g.lineJoin = 'round'; for (const [lw, c, al] of [[w * 3, color, 0.35], [w, '#fff', 1]] as const) { g.globalAlpha = clamp(a * al); g.strokeStyle = c; g.lineWidth = lw; g.stroke(); }
}
/** 新月形刀光 */
function slash(g: G, x: number, y: number, r: number, ang: number, p: number, color: string) {
  const a = p < 0.35 ? 1 : 1 - (p - 0.35) / 0.65, s = 0.6 + out3(p * 2.2) * 0.6, e = out3(p * 3); if (a <= 0) return;
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.globalAlpha = clamp(a);
  const t0 = -1.15, t1 = -1.15 + 2.3 * e, R = r * 1.5; g.beginPath(); g.arc(-R * 0.75, 0, R, t0, t1); g.arc(-R * 0.98, 0, R * 1.02, t1, t0, true); g.closePath(); g.fillStyle = color; g.fill();
  g.lineWidth = r * 0.05; g.strokeStyle = '#fff'; g.beginPath(); g.arc(-R * 0.75, 0, R, t0, t1); g.stroke(); g.restore();
}

export interface VfxFrame {
  kind: FxKind; shot: boolean; slash: boolean; big: boolean; /** 有沒有打中、往哪邊打（1＝往右） */ hit: boolean; dir: 1 | -1;
  /** 兩隻的身體中心、腳底線、身體大小（px） */ a: { x: number; y: number }; d: { x: number; y: number }; ground: number; u: number;
  /** 出招到打中的進度 0～1；打中之後過了幾毫秒（還沒打中＝-1） */ pre: number; post: number;
  /** 特效素材（沒有就不填）：改顏色、不要內建的打擊特效、要疊的圖層（已載好的才傳進來）、從開始到打中幾毫秒 */
  colors?: [string, string, string] | null; builtin?: boolean; layers?: { l: FxLayer; img: CanvasImageSource }[]; hitMs?: number;
}
/** 疊上素材倉庫的特效圖（一格一格播）。蓄力的播到打中為止，飛行的跟著彈道走，打中的從打中那一刻開始 */
function layers(g: G, W: number, H: number, f: VfxFrame): void {
  const hitMs = f.hitMs ?? 1125;
  for (const { l, img } of f.layers ?? []) {
    if (l.at !== 'charge' && !f.hit) continue;
    const fly = clamp((f.pre - 0.66) / 0.34), t = (l.at === 'hit' ? f.post : l.at === 'charge' ? f.pre * hitMs : (f.pre - 0.66) * hitMs) - l.delay; if (t < 0 || (l.at === 'hit' ? f.post < 0 : f.post >= 0)) continue;
    let n = Math.floor((t / 1000) * l.fps); if (n >= l.frames) { if (l.loop || l.at === 'shot') n %= l.frames; else continue; }
    const p = l.at === 'shot' ? { x: f.a.x + (f.d.x - f.a.x) * fly, y: f.a.y + (f.d.y - f.a.y) * fly } : l.on === 'screen' ? { x: W / 2, y: H / 2 } : l.on === 'ground' ? { x: f.d.x, y: f.ground } : l.on === 'attacker' ? f.a : f.d;
    const w = (l.on === 'screen' && l.at !== 'shot' ? Math.max(W, (H * l.w) / l.h) : f.u * 2.4) * l.scale, h = (w * l.h) / l.w;
    g.globalCompositeOperation = l.add ? 'lighter' : 'source-over'; g.globalAlpha = 1; g.save(); g.translate(p.x + l.dx * f.u * f.dir, p.y + l.dy * f.u); g.scale(f.dir, 1);
    g.drawImage(img, (n % l.cols) * l.w, Math.floor(n / l.cols) * l.h, l.w, l.h, -w / 2, l.on === 'ground' ? -h : -h / 2, w, h); g.restore();
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
export function drawVfx(g: G, W: number, H: number, f: VfxFrame): void {
  const [main, lite] = f.colors ?? FX_COLORS[f.kind], own = (at: FxLayer['at']) => !!f.layers?.some((x) => x.l.at === at), u = f.u * (f.big && f.post >= 0 ? 1.25 : 1), { a, d, pre, dir } = f, post = f.post * 0.8;   // 特效散開放慢一點
  g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
  if (post < 0) {
    // ① 蓄力：光點往身體集中、光環收縮
    const c = clamp((pre - 0.12) / 0.5), ca = pre < 0.62 ? Math.min(1, c * 3) : 1 - (pre - 0.62) / 0.15;
    if (c > 0 && ca > 0 && !own('charge')) {
      glow(g, a.x, a.y, u * (0.5 + 0.35 * c), main, 0.5 * ca);
      for (let i = 0; i < 22; i++) { const k = (pre * 2.6 + rnd(i)) % 1, an = rnd(i, 1) * 6.283, r = u * 1.25 * (1 - k); glow(g, a.x + Math.cos(an) * r, a.y + Math.sin(an) * r * 0.9, u * (0.03 + 0.05 * k), main, ca * k); }
      ring(g, a.x, f.ground, u * (1.1 - 0.5 * c), 3, lite, 0.7 * ca, 0.28); ring(g, a.x, a.y, u * (1.2 - 0.75 * c), 2.5, main, 0.6 * ca);
    }
    if (f.shot && f.hit && !own('shot')) {
      // ② 射出去的：光球拖尾
      const p = clamp((pre - 0.66) / 0.34); if (p > 0) for (let i = 9; i >= 0; i--) {
        const k = clamp(p * p * 0.5 + p * 0.5 - i * 0.045), x = a.x + dir * u * 0.45 + (d.x - a.x - dir * u * 0.45) * k, y = a.y + (d.y - a.y) * k - Math.sin(k * 3.14) * u * 0.14;
        glow(g, x, y, u * (0.42 - i * 0.03), main, 0.85 - i * 0.08); if (!i) { glow(g, x, y, u * 0.22, lite, 1); if (f.kind === 'Lightning') for (let j = 0; j < 3; j++) bolt(g, x, y, x + (rnd(j, Math.floor(pre * 60)) - 0.5) * u * 1.1, y + (rnd(j + 5, Math.floor(pre * 60)) - 0.5) * u * 1.1, j + Math.floor(pre * 60), 2, main, 0.9); }
      }
    } else if (!f.shot && f.hit) {
      // ② 衝刺的速度線
      const p = clamp((pre - 0.68) / 0.25) * (1 - clamp((pre - 0.96) / 0.04)); if (p > 0) for (let i = 0; i < 16; i++) { const y = f.ground - rnd(i, 2) * u * 1.7, L = u * (0.6 + rnd(i, 3) * 1.3), x = ((rnd(i, 4) + pre * 3.2) % 1) * W; streak(g, dir > 0 ? x : W - x, y, 0, -L / 2, L / 2, 2 + rnd(i, 5) * 3, lite, 0.5 * p); }
    }
    layers(g, W, H, f); return;
  }
  if (f.hit && f.builtin === false && own('hit')) { layers(g, W, H, f); return; }
  if (!f.hit) { g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; return; }
  const q = (ms: number, from = 0) => clamp((post - from) / ms), x = d.x - dir * u * 0.1, y = d.y;
  // ③ 打中：白熱核心、放射光芒、衝擊環、火花
  glow(g, x, y, u * (0.7 + 0.9 * q(140)), main, 1 - q(330)); glow(g, x, y, u * (0.35 + 0.5 * q(90)), '#ffffff', 1 - q(210));
  for (let i = 0; i < 13; i++) { const an = (i / 13) * 6.283 + rnd(i) * 0.35, L = u * (0.9 + rnd(i, 1) * 0.9) * (f.big ? 1.15 : 1), e = out3(post / 200); streak(g, x, y, an, L * 0.15 + L * 0.5 * q(320), L * (0.3 + 0.9 * e), u * 0.09 * (1 - q(330)), i % 3 ? lite : '#ffffff', 1 - q(330)); }
  ring(g, x, y, u * 1.55 * out3(post / 380), u * 0.13 * (1 - q(380)), lite, 1 - q(380)); ring(g, x, f.ground, u * 2 * out3(post / 480), u * 0.08 * (1 - q(480)), main, 0.9 * (1 - q(480)), 0.25); if (f.big) ring(g, x, y, u * 2.3 * out3((post - 90) / 480), u * 0.09 * (1 - q(480, 90)), main, post > 90 ? 1 - q(480, 90) : 0);
  for (let i = 0; i < (f.big ? 26 : 17); i++) { const an = rnd(i, 7) * 6.283, v = u * (0.9 + rnd(i, 8) * 1.3) * out3(post / 520), px = x + Math.cos(an) * v, py = y + Math.sin(an) * v + u * 0.9 * (post / 700) ** 2; streak(g, px, py, an, -u * 0.13 * (1 - q(560)), u * 0.05, u * 0.045, i % 2 ? lite : main, 1 - q(560)); }
  if (f.slash) for (let i = 0; i < 3; i++) slash(g, x + (i - 1) * u * 0.22, y + (i - 1) * u * 0.12, u * 0.72, dir > 0 ? 0.55 : 2.6, clamp((post - i * 45) / 430), i === 1 ? '#ffffff' : lite);
  // ④ 各屬性自己的效果
  const life = (n: number, ms: number, draw: (i: number, k: number) => void) => { for (let i = 0; i < n; i++) { const k = (post - rnd(i, 20) * 150) / (ms * (0.65 + 0.35 * rnd(i, 21))); if (k > 0 && k < 1) draw(i, k); } };
  const fan = (i: number, k: number, sp: number, up: number, grav: number): [number, number] => { const an = rnd(i, 9) * 6.283, v = u * sp * (0.4 + rnd(i, 10)); return [x + Math.cos(an) * v * out3(k), y + Math.sin(an) * v * 0.7 * out3(k) - u * up * k + u * grav * k * k]; };
  switch (f.kind) {
    case 'Fire': life(34, 720, (i, k) => { const [px, py] = fan(i, k, 0.95, 1.1, 0); glow(g, px + Math.sin(k * 9 + i) * u * 0.06, py, u * (0.34 - 0.24 * k), k < 0.35 ? '#ffd76a' : k < 0.7 ? '#ff6a1f' : '#b02a08', 1 - k); }); break;
    case 'Water': life(40, 760, (i, k) => { const [px, py] = fan(i, k, 1.25, 0.9, 1.9); glow(g, px, py, u * 0.1 * (1 - k * 0.5), '#8fd8ff', 1 - k * 0.8); }); for (const s of [0, 110]) ring(g, x, y, u * 1.35 * out3((post - s) / 420), u * 0.16 * (1 - q(420, s)), '#5fc0ff', post > s ? 0.8 * (1 - q(420, s)) : 0, 0.75); break;
    case 'Lightning': { const s = Math.floor(post / 55), al = 1 - q(480); for (let i = 0; i < 3; i++) bolt(g, x + (rnd(i, s) - 0.5) * u * 2, y - u * 2.4, x + (rnd(i, s + 9) - 0.5) * u * 0.4, f.ground, s * 7 + i, u * 0.045, main, al); for (let i = 0; i < 6; i++) { const an = rnd(i, s + 3) * 6.283; bolt(g, x, y, x + Math.cos(an) * u * 1.1, y + Math.sin(an) * u * 0.95, s * 13 + i, u * 0.022, lite, al); } break; }
    case 'Grass': g.globalCompositeOperation = 'source-over'; life(30, 900, (i, k) => { const an = rnd(i, 9) * 6.283 + k * 3.2, r = u * (0.25 + 1.25 * out3(k)) * (0.6 + rnd(i, 10) * 0.6); g.save(); g.translate(x + Math.cos(an) * r, y + Math.sin(an) * r * 0.75); g.rotate(an * 2 + i); g.globalAlpha = 1 - k * k; g.fillStyle = i % 3 ? main : lite; g.beginPath(); g.ellipse(0, 0, u * 0.12, u * 0.045, 0, 0, 6.283); g.fill(); g.restore(); }); g.globalCompositeOperation = 'lighter'; break;
    case 'Psychic': for (let i = 0; i < 4; i++) { const s = i * 75; ring(g, x, y, u * (1.5 - 0.25 * i) * out3((post - s) / 460), u * 0.06, i % 2 ? lite : main, post > s ? 1 - q(460, s) : 0, 0.45 + 0.18 * i); } life(22, 820, (i, k) => { const an = rnd(i, 9) * 6.283 + k * 5, r = u * (0.35 + 1.05 * k); glow(g, x + Math.cos(an) * r, y + Math.sin(an) * r * 0.6, u * 0.1 * (1 - k * 0.6), i % 2 ? '#ff7de0' : main, 1 - k); }); break;
    case 'Darkness': g.globalCompositeOperation = 'source-over'; glow(g, x, y, u * (1.1 - 0.5 * q(260)), '#1a0730', 0.75 * (1 - q(420))); life(24, 820, (i, k) => { const [px, py] = fan(i, k, 1.05, 0.7, 0); glow(g, px, py, u * (0.3 - 0.16 * k), i % 2 ? '#3a1466' : '#7b3fd0', 0.85 * (1 - k)); }); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 2; i++) slash(g, x, y, u * 0.8, (dir > 0 ? 0.2 : 2.9) + i * 1.5, clamp((post - 60 - i * 70) / 420), main); break;
    case 'Metal': life(46, 640, (i, k) => { const an = rnd(i, 9) * 6.283, v = u * (0.7 + rnd(i, 10) * 1.6) * out3(k); streak(g, x + Math.cos(an) * v, y + Math.sin(an) * v * 0.8 + u * 1.3 * k * k, an + k * 0.5, -u * 0.12, u * 0.05, u * 0.03, i % 3 ? '#ffc76a' : '#ffffff', 1 - k); }); for (const an of [0.785, 2.356]) streak(g, x, y, an, -u * 1.7 * out3(post / 160), u * 1.7 * out3(post / 160), u * 0.1 * (1 - q(300)), '#ffffff', 1 - q(300)); break;
    case 'Fighting': g.globalCompositeOperation = 'source-over'; life(22, 820, (i, k) => { const an = -Math.PI * rnd(i, 9), v = u * (0.5 + rnd(i, 10) * 1.3) * out3(k), s = u * (0.05 + 0.07 * rnd(i, 11)); g.save(); g.translate(x + Math.cos(an) * v, f.ground - u * 0.1 + Math.sin(an) * v + u * 1.5 * k * k); g.rotate(i + k * 7); g.globalAlpha = 1 - k * k; g.fillStyle = i % 2 ? '#8a6446' : '#c79a6a'; g.fillRect(-s, -s * 0.7, s * 2, s * 1.4); g.restore(); }); g.globalCompositeOperation = 'lighter'; ring(g, x, y, u * 1.9 * out3(post / 300), u * 0.24 * (1 - q(300)), main, 1 - q(300)); break;
    case 'Dragon': for (let s = 0; s < 2; s++) for (let i = 0; i < 16; i++) { const k = clamp(post / 620 - i * 0.018), an = k * 8 + s * Math.PI, r = u * (1.35 - 0.95 * k); if (k > 0 && k < 1) glow(g, x + Math.cos(an) * r, f.ground - u * 2.1 * k + Math.sin(an) * r * 0.25, u * 0.17 * (1 - i / 18), s ? '#9ffff0' : '#ffcf4a', (1 - k) * (1 - i / 16)); } break;
    default: life(18, 700, (i, k) => { const [px, py] = fan(i, k, 1.3, 0.3, 0.3), s = u * 0.17 * (1 - k); for (const an of [0, 1.571]) streak(g, px, py, an + k * 2, -s, s, s * 0.35, i % 2 ? '#fff3c0' : '#ffffff', 1 - k); });
  }
  // ⑤ 腳下揚塵
  g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 10; i++) { const k = q(620), sx = i % 2 ? 1 : -1; glow(g, x + sx * u * (0.2 + (0.5 + rnd(i, 12)) * out3(k)), f.ground - u * 0.16 * k * rnd(i, 13), u * (0.16 + 0.2 * k), '#a59a86', 0.35 * (1 - k)); }
  layers(g, W, H, f);
}
