/**
 * v2.340 — M2/M2a Dragonite + Charizard/Camerupt focused batch
 *
 * Cards covered:
 * - 超級快龍ex｜天空搬運 / 龍之滑翔
 * - 哈克龍｜進化指引
 * - 花舞鳥ex｜激動渦輪
 * - 超級噴火龍Xex｜烈獄狂火X
 * - 超級噴火駝ex｜炙燒
 * - 火恐龍 SVQL｜大字爆炎（user explicitly requested this G-reg card）
 */
import { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）
import { tryPromptPromoteActive } from '../_shared';
import { applyHandAttachReactions } from './v3000_g3_wave2';
import { fireOnHandEnergyAttached } from '../_shared'; // v5.662 從手牌附能→對手反應(侵蝕詛咒/麻痺門牙)
import type { Card } from '$lib/cards/types';
import type { CardInstance, GameState, PlayerState } from '../../types';
import {
  ATTACK_PRE_DISCARD_CHOICE,
  addLog,
  clearActiveEffects,
  regA,
  regPre,
  regPost,
  regR,
  updatePlayer,
  withPending, rejectAbilityUse } from '../_shared';
import { isMegaExCard } from '../../selection-filter'; // v6.210：Mega ex 判定收斂中央述詞（leaf，Check O 安全）
import { hostEnergyCardsOfType, queueAttackEnergyPayment } from '../../effects'; // ⭐v6.398「身上附加的【X】能量卡」中央 host-aware 述詞；⭐v6.407 自身能量付出登記

function cardName(pool: Map<string, Card>, inst: CardInstance | null | undefined): string {
  return inst ? (pool.get(inst.cardId)?.name ?? '?') : '?';
}

function isBasicEnergyOf(card: Card | undefined, type: string, label: string): boolean {
  return !!card && card.supertype === 'Energy' && card.subtype === 'Basic'
    && (card.pokemonType === type || card.name.includes(label));
}

function isEvolutionPokemon(card: Card | undefined): boolean {
  if (!card || card.supertype !== 'Pokemon') return false;
  return card.stage === 'Stage1' || card.stage === 'Stage2'
    || card.subtype === 'Stage1' || card.subtype === 'Stage2'
    || card.subtype === 'ex' && ((card.stage as string) === 'Stage1' || (card.stage as string) === 'Stage2');
}

function selfField(p: PlayerState): CardInstance[] {
  return [...(p.active ? [p.active] : []), ...p.bench];
}

function hasOwnFireMegaEx(st: GameState, idx: 0 | 1, pool: Map<string, Card>): boolean {
  return selfField(st.players[idx]).some(inst => {
    const c = pool.get(inst.cardId);
    return isMegaExCard(c) && fieldPokemonHasType(st, idx, inst, pool, 'Fire');   // ⭐v6.702
  });
}

// ── 超級快龍ex｜天空搬運 ─────────────────────────────────────────────────────
// 在自己的回合時可使用1次。將自己的戰鬥寶可夢與備戰寶可夢互換。
regA('超級快龍ex', 0, (st, idx, pool) => {
  const p = st.players[idx];
  if (!p.active) return st;
  if (p.bench.length === 0) return rejectAbilityUse(st, '天空搬運：沒有備戰寶可夢可互換', idx);
  return withPending(addLog(st, '天空搬運：選擇 1 隻備戰寶可夢與戰鬥寶可夢互換', idx), {
    type: 'bench-choose', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'sky-carry-switch',
    params: { validIids: p.bench.map(b => b.iid) },
  });
});

regR('sky-carry-switch', (st, idx, iids, _params, pool) => {
  const targetIid = iids[0];
  const p = st.players[idx];
  if (!p.active || !targetIid) return st;
  const bIdx = p.bench.findIndex(b => b.iid === targetIid);
  if (bIdx < 0) return st;
  const oldActive = clearActiveEffects(p.active);
  // v5.018：補 movedToActiveThisTurn — 之前漏設 → 疾風直撞 / 暴衝閃光 / 進擊破壞 等
  //   依「本回合從備戰區放置於戰鬥場 +N 傷害」條件招式無法觸發 bonus（玩家回報：
  //   超級長耳兔ex 連續換場後 疾風直撞 只 60 點，應為 230）。其他換場 path（撤退 /
  //   交替之風 / 急進開關 / 各種招式互換）都已正確設 flag，唯獨此 resolver 漏改。
  const newActive = { ...p.bench[bIdx], movedToActiveThisTurn: true };
  const newBench = [...p.bench];
  newBench[bIdx] = oldActive;
  const s = addLog(st, `天空搬運：${cardName(pool, newActive)} 與 ${cardName(pool, oldActive)} 互換`, idx);
  // v5.244：自方換位 ON_PROMOTE_TO_ACTIVE prompt（超級快龍ex|天空搬運是特性）
  return tryPromptPromoteActive(
    updatePlayer(s, idx, pl => ({ ...pl, active: newActive, bench: newBench })),
    idx, pool,
  );
});

// ── 超級快龍ex｜龍之滑翔 ─────────────────────────────────────────────────────
// 330；選擇2個這隻寶可夢身上附加的能量，將其丟棄。
// v4.13：卡面「選擇 2 個...能量」用「個」字眼 → 套 units mode（同分身連打），
//   讓 1 張新衝天能量(Stage2=2 units) / 1 張燃火能量(Evo=3 units) 等特殊能量可滿足。
//   UI 自動套用 v4.11/v4.12 邏輯（最小組合 gate + maxOk=true）。
ATTACK_PRE_DISCARD_CHOICE.set('超級快龍ex|龍之滑翔', {
  min: 2, max: 2, scope: 'attacker', baseDamage: 330, damagePerEnergy: 0,
  countMode: 'units',
});
regPre('超級快龍ex|龍之滑翔', (state, aIdx, _pool, action) => {
  let s = state;
  const p = state.players[aIdx];
  const all = p.active?.energyAttached ?? [];
  const selected = action?.discardedEnergyIids && action.discardedEnergyIids.length > 0
    ? action.discardedEnergyIids.slice(0, 2)
    : all.slice(-2).map(e => e.iid); // AI/headless fallback：丟最後 2 個自身能量
  if (selected.length > 0) {
    const chosenSet = new Set(selected);
    // ⭐⭐⭐v6.407：只登記，engine 在傷害造成後才真的丟（見 effects.ts queueAttackEnergyPayment 檔頭）。
    const discarded = (p.active?.energyAttached ?? []).filter(e => chosenSet.has(e.iid));
    s = queueAttackEnergyPayment(state, aIdx, discarded, 'discard', '龍之滑翔');
    s = addLog(s, `龍之滑翔：選了 ${Math.min(2, selected.length)} 個自身能量`, aIdx);
  }
  return { state: s, damage: 330 };
});

// ── 哈克龍｜進化指引 ─────────────────────────────────────────────────────────
// 若這隻寶可夢身上附有能量卡，1/回合，牌庫搜 1 張進化寶可夢加手。
regA('哈克龍', 0, (st, idx, pool, cardInst) => {
  const p = st.players[idx];
  const src = cardInst ? selfField(p).find(c => c.iid === cardInst.iid) : p.active;
  if (!src) return st;
  if (src.energyAttached.length === 0) return rejectAbilityUse(st, '進化指引：這隻哈克龍身上沒有附加能量', idx);
  const cand = p.deck.filter(c => isEvolutionPokemon(pool.get(c.cardId)));
  // v3.853: 即使 cand=0 也仍開 picker — 讓玩家查看牌庫剩餘卡（Iron Rule 14）
  return withPending(addLog(st, '進化指引：從牌庫選擇 1 張進化寶可夢加入手牌', idx), {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'EvolutionPokemon', minCount: 0, maxCount: 1,
    effectKey: 'search-generic-to-hand', // v5.859 收斂公開揭示卡名(給對手看過);原自訂resolver漏卡名
    params: { validIids: cand.map(c => c.iid) },
  });
});

// ── 花舞鳥ex｜激動渦輪 ───────────────────────────────────────────────────────
// 若自己場上有【火】超級進化ex，可不限次數：手牌 1 張基本火能量附於備戰【火】寶可夢。
regA('花舞鳥ex', 0, (st, idx, pool) => {
  const p = st.players[idx];
  if (!hasOwnFireMegaEx(st, idx, pool)) return rejectAbilityUse(st, '激動渦輪：場上沒有【火】屬性的超級進化寶可夢ex', idx);
  const energies = p.hand.filter(c => isBasicEnergyOf(pool.get(c.cardId), 'Fire', '【火】'));
  if (energies.length === 0) return rejectAbilityUse(st, '激動渦輪：手牌沒有基本【火】能量', idx);
  // ⭐v6.702 判例 §17.44.F：備戰的狠辣椒ex（雙重屬性）可以接受 ⇒ 場上有效屬性
  const targets = p.bench.filter(b => fieldPokemonHasType(st, idx, b, pool, 'Fire'));
  if (targets.length === 0) return rejectAbilityUse(st, '激動渦輪：備戰區沒有【火】寶可夢', idx);
  return withPending(addLog(st, '激動渦輪：選 1 張手牌基本【火】能量', idx), {
    type: 'hand-discard', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy:Fire', minCount: 1, maxCount: 1,
    effectKey: 'exciting-turbo-pick-target',
    // v3.62 titleOverride：picker 預設 title 是「選擇手牌」中性語，
    //   這裡改成講清楚動詞「選 1 張手牌基本【火】能量（接著選備戰目標附於該位）」。
    params: {
      validIids: energies.map(e => e.iid),
      validTargetIids: targets.map(t => t.iid),
      titleOverride: '激動渦輪：選 1 張手牌基本【火】能量（接著選備戰目標附於該位）',
    },
  });
});

regR('exciting-turbo-pick-target', (st, idx, iids, params, _pool) => {
  const energyIid = iids[0];
  const validTargetIids = (params?.validTargetIids as string[]) ?? [];
  if (!energyIid) return st;
  return withPending(st, {
    type: 'bench-choose', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'exciting-turbo-commit',
    params: { energyIid, validIids: validTargetIids },
  });
});

regR('exciting-turbo-commit', (st, idx, iids, params, pool) => {
  const energyIid = params?.energyIid as string | undefined;
  const targetIid = iids[0];
  if (!energyIid || !targetIid) return st;
  const p = st.players[idx];
  const energy = p.hand.find(c => c.iid === energyIid);
  const target = p.bench.find(b => b.iid === targetIid);
  if (!energy || !target) return st;
  const eCard = pool.get(energy.cardId);
  const tCard = pool.get(target.cardId);
  if (!isBasicEnergyOf(eCard, 'Fire', '【火】') || !tCard || !fieldPokemonHasType(st, idx, target, pool, 'Fire')) return st;   // ⭐v6.702
  const s = addLog(st, `激動渦輪：將基本【火】能量附於 ${tCard.name}`, idx);
  const attached = updatePlayer(s, idx, pl => ({
    ...pl,
    hand: pl.hand.filter(c => c.iid !== energyIid),
    bench: pl.bench.map(b => b.iid === targetIid ? { ...b, energyAttached: [...b.energyAttached, energy] } : b),
  }));
  // v5.662：從手牌附能 → 自方治癒 + 對手附能反應(侵蝕詛咒/麻痺門牙),原漏 fireOnHandEnergyAttached
  // ⭐v6.540：自動治癒＋對手反應改走唯一入口（順序依官方 Q&A L2036 規則）
  return applyHandAttachReactions(attached, idx, targetIid, pool);
});

// ── 超級噴火駝ex｜炙燒 ─────────────────────────────────────────────────────
// 80+；若對手戰鬥寶可夢【灼傷】，+160。
// v5.069：補 secondaryStatus check — 雙狀態時主 status 槽是其他狀態（如混亂），
//         burned 落到 secondaryStatus 沒被讀到。修法同 defStatusBonus helper。
regPre('超級噴火駝ex|炙燒', (state, aIdx) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const act = state.players[dIdx].active;
  const burned = act?.status === 'burned' || act?.secondaryStatus === 'burned' || act?.tertiaryStatus === 'burned';
  return { state, damage: burned ? 240 : 80 };
});

// ── 超級噴火龍Xex｜烈獄狂火X ────────────────────────────────────────────────
// 丟棄自己場上任意數量的【火】能量卡，造成張數 ×90。
ATTACK_PRE_DISCARD_CHOICE.set('超級噴火龍Xex|烈獄狂火X', {
  min: 0, max: null, scope: 'any-own', baseDamage: 0, damagePerEnergy: 90,
  energyTypeFilter: 'Fire',  // v4.17：picker 只顯示視為【火】的能量
});
regPre('超級噴火龍Xex|烈獄狂火X', (state, aIdx, pool, action) => {
  const p = state.players[aIdx];
  const chosen = action?.discardedEnergyIids;
  // ⭐⭐v6.398（站長回報）：原本用本檔 local 的 providesFireEnergy（pokemonType==='Fire' 或
  //   卡名含【火】）⇒ **新衝天能量丟不掉**。卡面「將自己的場上寶可夢身上附加的任意數量的
  //   【火】能量卡丟棄，造成其張數×90點傷害」——新衝天能量附於【2階進化】（超級噴火龍Xex
  //   本身就是 Stage2）視為提供 2 個**所有屬性**的能量 ⇒ 它就是一張【火】能量卡，必須能丟。
  //   ⚠ 但傷害的單位是「**卡**」（其**張數**×90），不是能量的個數 ⇒ 新衝天只算 **1 張**、+90
  //     （同型：火箭隊的超夢ex｜擦除球「將…能量卡丟棄，增加其張數×60」）。
  //     下方 discardedCount 取的正是 discard.length（張），維持不變。
  //   ⚠ 必須 host-aware：同一張新衝天附在備戰的【基礎】寶可夢身上只視為【無】⇒ 不算【火】，
  //     所以述詞要逐一寶可夢傳入它自己的 host（不可用出招者當 host）。
  const eligibleIds = new Set<string>();
  for (const pk of selfField(p)) {
    for (const e of hostEnergyCardsOfType(pk, 'Fire', pool)) eligibleIds.add(e.iid);
  }
  const toDiscardIds = new Set(
    chosen && chosen.length > 0
      ? chosen.filter(id => eligibleIds.has(id))
      : Array.from(eligibleIds) // AI/headless fallback: discard all eligible Fire energies
  );
  // v4.70: 燃料【火】能量回手由 engine.ts line 3497-3501 (snapshot) + 4765-4779
  // (rebound) 的通用 v2.195 機制處理，attacker 是火屬性且能量附在 active 身上時
  // 自動撈回 hand。烈獄狂火X 不需自行處理。v4.69 的 inline 修法已 revert。
  let discardedCount = 0;
  let s = updatePlayer(state, aIdx, pl => {
    const discard: CardInstance[] = [];
    const strip = (pk: CardInstance): CardInstance => {
      const gone = pk.energyAttached.filter(e => toDiscardIds.has(e.iid));
      discard.push(...gone);
      return { ...pk, energyAttached: pk.energyAttached.filter(e => !toDiscardIds.has(e.iid)) };
    };
    const active = pl.active ? strip(pl.active) : null;
    const bench = pl.bench.map(strip);
    discardedCount = discard.length;
    return {
      ...pl,
      active,
      bench,
      discard: [...pl.discard, ...discard],
    };
  });
  const damage = discardedCount * 90;
  s = addLog(s, `烈獄狂火X：丟棄 ${discardedCount} 張【火】能量 → ${damage} 傷害`, aIdx);
  return { state: s, damage };
});

// ── 火恐龍 SVQL｜大字爆炎 ───────────────────────────────────────────────────
// G-reg normally outside project scope, but this exact card was explicitly requested.
// v5.499：火恐龍|大字爆炎 移至 effects.ts SELF_DISCARD_UNITS_BATCH（picker 選 1 個能量丟）。
