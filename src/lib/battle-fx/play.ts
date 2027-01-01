/**
 * ⭐v6.786 招式動畫播放（IRON_RULES Rule 109；先只有 AI 對戰）：要不要播、播哪一隻、播多久，唯一一份。
 *   ・盤面在出招當下就算好，動畫只是讓畫面晚一點更新；沒有素材、圖還沒載好、分頁在背景 ⇒ 不播，立刻結算。
 *   ・只讀素材倉庫的 approved.json（站長按過「通過」的那些，由該倉庫的排程產生）；玩家端不讀 Firestore、不碰主機。
 */
import type { GameAction, GameState } from '$lib/game/types';
import type { Card } from '$lib/cards/types';
import { liveAttackGate } from '$lib/game/attack-gate';
import { isPokemonExCard } from '$lib/game/selection-filter';
import { detectFaintedIids } from '$lib/audio/sfx-events';
import { fxKind, isShot, isSlash, type FxKind } from './vfx';
import { FX_BASE, fxSheetError, parseFxEffects, parseFxIndex, pickFxEffect, type FxAction, type FxEffect, type FxItem, type FxLayer } from './manifest';

/** 素材資料寫錯（例：60 幀、每秒 1 幀）也不會讓玩家等太久 */
export const MOVE_FX_MAX_MS = 3000;
const KEY = 'ptcg_move_fx_ai';

/** AI 對戰預設開；系統設定「減少動態效果」的人預設關 */
export function moveFxEnabled(): boolean {
  try { const v = localStorage.getItem(KEY); if (v === '1' || v === '0') return v === '1'; } catch { /* 讀不到就照預設 */ }
  try { return !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}
export function setMoveFxEnabled(on: boolean): void { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 存不了就只在這次有效 */ } }

/** ⭐v6.788 站長 2027-01-02「演出時間有點太短」：素材的每一格放慢 1.5 倍播（整段約 2.7 秒，點一下可略過） */
export const MOVE_FX_PACE = 1.5;
/** 一格一格的時間表（毫秒）。超過上限就整段等比例加快 */
export function moveFxTiming(attack: Pick<FxAction, 'frames' | 'fps' | 'hit'>, hurt: Pick<FxAction, 'frames' | 'fps'> | null): { attackMs: number; hitMs: number; hurtMs: number; totalMs: number } {
  const f = 1000 * MOVE_FX_PACE, a = (attack.frames / attack.fps) * f, hit = attack.hit ? ((attack.hit - 1) / attack.fps) * f : a * 0.6, h = hurt ? (hurt.frames / hurt.fps) * f : 600;
  const total = Math.max(a, hit + h), k = total > MOVE_FX_MAX_MS ? MOVE_FX_MAX_MS / total : 1;
  return { attackMs: a * k, hitMs: hit * k, hurtMs: h * k, totalMs: total * k };
}
/** ⭐v6.788 打中那一瞬間整個畫面停住的時間（打擊感的主要來源）；沒打中就不停 */
export const hitStop = (p: Pick<MoveFxPlan, 'hit' | 'big' | 'effect'>): number => (!p.hit ? 0 : p.effect?.style.stop ?? (p.big ? 460 : 300));
/** 播到幾毫秒 → 動作播到幾毫秒（定格期間停在打中那一刻） */
export const moveClock = (ms: number, hitMs: number, stop: number): number => (ms <= hitMs ? ms : Math.max(hitMs, ms - stop));
export const frameAt = (ms: number, totalMs: number, frames: number): number => Math.max(0, Math.min(frames - 1, Math.floor((ms / totalMs) * frames)));

/**
 * 這一手有沒有真的使出招式。混亂反面、干擾反面、只做出招前擲幣 ⇒ 沒有。
 *   引擎結算後會蓋章（attackNamesUsedThisTurn）；停在選擇視窗、或招式讓自己離場時沒有章，另外判。
 */
export function moveWasUsed(prev: GameState, next: GameState, action: GameAction): boolean {
  if (action.type !== 'ATTACK' || action._gateOnly || prev === next || liveAttackGate(next)) return false;
  const i = prev.activePlayerIndex as 0 | 1, k = i === 0 ? 'p1' : 'p2', me = prev.players[i].active; if (!me) return false;
  if ((next.attackNamesUsedThisTurn?.[k]?.length ?? 0) > (prev.attackNamesUsedThisTurn?.[k]?.length ?? 0)) return true;
  if (next.log.slice(prev.log.length).some((e) => /陷入混亂，自身受到|^干擾命中判定：.*招式失敗/.test(e.message))) return false;
  if (next.pendingSelection && next.pendingSelection !== prev.pendingSelection) return true;
  return next.players[i].active?.iid !== me.iid;
}

/**
 * ⭐v6.787 大小照官方身高（站長 2027-01-01）：兩隻照實際身高比例，大的那隻身體約佔一格的 72%。
 *   差太多時小的至少有大的 35%（來悲粗茶 0.2m 對超級烈空坐 10.8m，照實際倍率會看不見）。對手用卡圖時，跟 1.7m 比。
 */
export const FX_BODY = 0.72, FX_MIN_RATIO = 0.35, FX_CARD_HEIGHT = 1.7, FX_MAX_SCALE = 1.7;
export function moveFxScale(me: Pick<FxItem, 'height' | 'body' | 'h'>, other: Pick<FxItem, 'height'> | null | undefined): number {
  if (!me.height || !me.body) return 1;
  const ratio = Math.max(FX_MIN_RATIO, Math.min(1, me.height / (other?.height ?? FX_CARD_HEIGHT)));
  return Math.min(FX_MAX_SCALE, (FX_BODY * me.h * ratio) / me.body);
}

/** ⭐v6.789 一格最大幾 px：素材放大超過 FX_MAX_ZOOM 倍就會糊（站長 2027-01-02：不要為了放大犧牲畫質）。素材畫得越大張，這裡自動跟著變大。 */
export const FX_MAX_ZOOM = 1.15, FX_MIN_BOX = 320;
export function moveFxBox(me: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, other: Pick<FxItem, 'height' | 'body' | 'w' | 'h'> | null | undefined): number {
  const fit = (x: Pick<FxItem, 'height' | 'body' | 'w' | 'h'>, y: Pick<FxItem, 'height'> | null | undefined) => (Math.max(x.w, x.h) * FX_MAX_ZOOM) / moveFxScale(x, y);
  return Math.round(Math.max(FX_MIN_BOX, Math.min(fit(me, other), other ? fit(other, me) : Infinity)));
}

export interface MoveFxSide { cardId: string; item: FxItem | null }
export interface MoveFxPlan { seat: 0 | 1; move: string; attacker: MoveFxSide & { item: FxItem }; defender: MoveFxSide | null; hit: boolean; faint: boolean;
  /** ⭐v6.788 特效：屬性、射出去還是衝上去、爪斬類、這一下造成的傷害（算不出來＝0）、要不要加重、ex 才有特寫 */ kind: FxKind; shot: boolean; slash: boolean; dmg: number; big: boolean; cutin: boolean; /** 素材倉庫的特效；沒有就用程式內建的 */ effect?: FxEffect | null }

/** 選特效只看卡面印的名字、屬性、招式（純畫面，不影響規則） */
export type FxCard = Pick<Card, 'name' | 'pokemonType'> & Partial<Pick<Card, 'attacks'>>;
/** 這一招長什麼樣：先看素材倉庫有沒有指定，沒有就看招式名字與屬性（對戰與後台試播共用） */
export function moveFxLook(card: FxCard | undefined, move: string, effects: readonly FxEffect[]): Pick<MoveFxPlan, 'kind' | 'shot' | 'slash' | 'effect'> {
  const kind = fxKind(card?.pokemonType), effect = pickFxEffect(effects, card?.name ?? '', move, kind), s = effect?.style;
  return { kind, effect, shot: s?.mode ? s.mode === 'shot' : isShot(move), slash: s?.slash ?? isSlash(move) };
}
/** 攻擊方有通過的素材才播；對手沒有素材就用卡圖 */
export function planMoveFx(prev: GameState, next: GameState, action: GameAction, pool: Map<string, Card>, approved: ReadonlyMap<string, FxItem>, move: string, effects: readonly FxEffect[] = effectsNow): MoveFxPlan | null {
  if (!moveWasUsed(prev, next, action)) return null;
  const seat = prev.activePlayerIndex as 0 | 1, other = (1 - seat) as 0 | 1, a = prev.players[seat].active, d = prev.players[other].active; if (!a) return null;
  const side = (cardId: string): MoveFxSide => ({ cardId, item: approved.get(pool.get(cardId)?.name ?? '') ?? null }), att = side(a.cardId); if (!att.item) return null;
  const dCard = d && pool.get(d.cardId), card = pool.get(a.cardId), added = next.log.slice(prev.log.length).map((e) => e.message);
  // 昏厥後回手牌的（無限之影）不在棄牌區，看這一手的對戰紀錄
  const toHand = !!d && !!dCard && next.players[other].hand.some((c) => c.iid === d.iid) && added.some((m) => m.startsWith('無限之影：' + dCard.name) && m.includes('昏厥'));
  const faint = toHand || (!!d && detectFaintedIids(prev, next, pool).includes(d.iid));
  // 先選擇、確定後才算傷害的招式（引擎會在對戰紀錄寫明）：照打中演，數字還不知道就不顯示
  const later = !!d && !!next.pendingSelection && next.pendingSelection !== prev.pendingSelection && added.some((m) => m.includes('確定後造成傷害'));
  const now = d ? [next.players[other].active, ...next.players[other].bench].find((c) => c?.iid === d.iid) : null;
  const end = d && (now ?? (faint ? next.players[other].discard.find((c) => c.iid === d.iid) : null)), dmg = Math.max(0, (end?.damage ?? 0) - (d?.damage ?? 0)) || (toHand ? Number(added.map((m) => m.match(/造成 (\d+) 點傷害/)?.[1]).filter(Boolean).at(-1) ?? 0) : 0), hit = faint || later || (!!d && !!now && (now.damage ?? 0) > (d.damage ?? 0));
  return { seat, move, attacker: { cardId: a.cardId, item: att.item }, defender: d ? side(d.cardId) : null, hit, faint,
    ...moveFxLook(card, move, effects), dmg, big: faint || dmg >= 150, cutin: isPokemonExCard(card) };
}

// ── 素材載入（每個頁面只抓一次目錄；圖片在寶可夢上場時先載，出招時沒載好就不播） ──
let approvedP: Promise<Map<string, FxItem>> | null = null, approvedNow: ReadonlyMap<string, FxItem> = new Map(), effectsNow: readonly FxEffect[] = [];
export const approvedFx = (): ReadonlyMap<string, FxItem> => approvedNow;
export function loadApprovedFx(get: typeof fetch = fetch): Promise<Map<string, FxItem>> {
  return approvedP ??= (async () => {
    const m = new Map<string, FxItem>(), c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
    try {
      const r = await get(`${FX_BASE}approved.json`, { signal: c.signal });
      if (!r.ok) approvedP = null;
      else { const raw = await r.json(); for (const it of parseFxIndex(raw).items) if (!it.errors.length) for (const n of it.cards) m.set(n, it); effectsNow = parseFxEffects(raw).filter((e) => !e.errors.length); }
    } catch { approvedP = null; /* 下一局再試 */ } finally { clearTimeout(t); }
    approvedNow = m; return m;
  })();
}
export const fxAction = (it: FxItem | null | undefined, name: string): FxAction | null => it?.actions.find((a) => a.name === name) ?? null;
const sheets = new Map<string, { img: HTMLImageElement; ok: boolean }>(), fails = new Map<string, number>();
/** 後台按「重新讀取」：之前讀壞的圖可以再抓一次 */
export function forgetBrokenFx(): void { fails.clear(); }
export function preloadFx(it: FxItem, card?: FxCard, effects: readonly FxEffect[] = effectsNow): void {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;   // 開了省流量就不下載
  const own = new Set((card?.attacks ?? []).flatMap((a) => moveFxLook(card, a.name, effects).effect?.layers ?? []));
  for (const [a, size] of [...['attack', 'hurt'].map((n) => [fxAction(it, n), it] as const), ...[...own].map((l) => [l, l] as const)]) {
    if (!a || sheets.has(a.url) || (fails.get(a.url) ?? 0) >= 2) continue;
    const s = { img: new Image(), ok: false }; sheets.set(a.url, s);
    s.img.onload = () => { if (!fxSheetError(size, a, s.img.naturalWidth, s.img.naturalHeight)) void s.img.decode().catch(() => undefined).then(() => { s.ok = true; }); };   // 先解碼，播的時候才不會頓一下
    s.img.onerror = () => { sheets.delete(a.url); fails.set(a.url, (fails.get(a.url) ?? 0) + 1); };
    s.img.src = a.url;
  }
}
/** 特效圖層裡已經載好的；還沒載好的那一層就不畫，不等 */
export const fxLayers = (e: FxEffect | null | undefined): { l: FxLayer; img: HTMLImageElement }[] => (e?.layers ?? []).flatMap((l) => { const s = sheets.get(l.url); return s?.ok ? [{ l, img: s.img }] : []; });
export function fxSheet(it: FxItem | null | undefined, name: string): { img: HTMLImageElement; act: FxAction } | null {
  const act = fxAction(it, name), s = act && sheets.get(act.url); return act && s?.ok ? { img: s.img, act } : null;
}
