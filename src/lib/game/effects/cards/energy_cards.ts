/**
 * 特殊能量卡（Special Energy）模組 — 模組化 v2.66
 *
 * 從 effects.ts 抽出所有 SPECIAL_ENERGY_ATTACH hook 到此檔：
 *   - 富裕能量（ACE SPEC）：附加時抽 4 張
 *   - 感應【超】能量：附加到【超】寶可夢時搜牌庫放基礎【超】到備戰（至多 2 隻）
 *   - 火箭隊能量：附加到非「火箭隊的」寶可夢時自動丟棄（gate）
 *
 * SPECIAL_ENERGY_ATTACH map 已移至 _shared.ts；engine.ts 透過 effects.ts re-export 取用。
 */

import type { CardInstance, SpecialCondition } from '../../types';
import { getOwnBenchLimit } from '../_shared';
import { openDeckViewReshuffle } from '../_shared';
import {
  SPECIAL_ENERGY_ATTACH,
  SPECIAL_ENERGY_HP_BONUS,
  SPECIAL_ENERGY_RETREAT_MOD,
  SPECIAL_ENERGY_STATUS_IMMUNE,
  SPECIAL_ENERGY_ON_DAMAGED,
  addLog, drawCards, updatePlayer, withPending,
  discardIllegalRocketEnergy,
} from '../_shared';
import { hasEffectivePokemonType } from '../../effects';  // v6.207 中央「場上有效屬性」述詞

// ── 富裕能量（ACE SPEC Special Energy） ─────────────────────────────────────
// 卡面：提供 1 個【無】能量。從手牌附加到你的任 1 隻寶可夢時，抽 4 張卡。
// Hook：SPECIAL_ENERGY_ATTACH，engine ATTACH_ENERGY 附加後呼叫。
SPECIAL_ENERGY_ATTACH.set('富裕能量', (st, idx) => {
  const s = addLog(st, '富裕能量：從牌庫抽 4 張', idx);
  return drawCards(s, idx, 4);
});

// ── 感應【超】能量（Special Energy） ────────────────────────────────────────
// 卡面：提供 1 個【超】能量。從手牌附加到你的【超】寶可夢時，
//      可從牌庫搜尋至多 2 張基礎【超】寶可夢放備戰並重洗牌庫。
// Hook：SPECIAL_ENERGY_ATTACH；先驗證 target 是【超】才進 pending。
SPECIAL_ENERGY_ATTACH.set('感應【超】能量', (st, idx, targetIid, pool) => {
  const p = st.players[idx];
  const target = p.active?.iid === targetIid
    ? p.active
    : p.bench.find(c => c.iid === targetIid) ?? null;
  if (!target) return st;
  const targetCard = pool.get(target.cardId);
  // ⭐ v6.207：「從手牌將這張卡附於【超】寶可夢身上時」＝場上有效屬性（小碎鑽）。
  //   ⚠ 下面 deck 端的「【超】屬性的【基礎】寶可夢卡」仍是**牌庫裡的卡**⇒維持印刷屬性。
  if (!hasEffectivePokemonType(st, idx, target, targetCard, pool, 'Psychic')) {
    // 附加到非【超】寶可夢時不觸發搜索效果
    return st;
  }
  // 備戰空位
  // v5.041：bench limit 改 getBenchLimit (5→8) 支援零之大空洞 + 太晶
  const benchSlots = getOwnBenchLimit(st, idx, pool) - p.bench.length;
  if (benchSlots <= 0) {
    return addLog(st, '感應【超】能量：備戰區已滿，略過搜尋', idx);
  }
  // 牌庫要有卡
  if (p.deck.length === 0) {
    return addLog(st, '感應【超】能量：牌庫已空', idx);
  }
  // v5.496：牌庫無基礎【超】寶可夢 → 仍開檢視 picker 讓玩家看過牌庫 + 重洗（可【不選】）。
  const psyCand = p.deck.filter(c => {
    const cc = pool.get(c.cardId);
    return cc?.supertype === 'Pokemon' && !cc.evolvesFrom && cc.pokemonType === 'Psychic';
  });
  if (psyCand.length === 0) {
    return openDeckViewReshuffle(st, idx, '感應【超】能量');
  }
  const takeMax = Math.min(2, benchSlots);
  const s = addLog(st, `感應【超】能量：從牌庫選至多 ${takeMax} 隻基礎【超】寶可夢到備戰區`, idx);
  return withPending(s, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'PsychicBasic',
    minCount: 0, maxCount: takeMax,
    effectKey: 'bench-basic-from-deck',
  });
});

// ── 火箭隊能量（Special Energy） ─────────────────────────────────────────────
// 卡面文字：這張卡只可附於「火箭隊的寶可夢」身上，若附於「火箭隊的寶可夢」以外的
//   寶可夢身上，則將其丟棄。只要這張卡附於寶可夢身上，視為提供 2 個【超】【惡】2 種
//   屬性的能量。
// 實裝：
//   - 屬性：engine.ts SPECIAL_ENERGY_TYPES 已加 ['Psychic','Darkness'] = 2 單位。
//   - Gate：若 target 名稱不含「火箭隊的」→ 把已附加的火箭隊能量從 target 移到棄牌區。
// v5.919 收斂:改用中央 discardIllegalRocketEnergy(_shared),與 dispatcher 末端 sweep 同一述詞
//   → 手動附加 + 效果移動(手持循環扇/能量轉移/小灰怪招式移能量…)一致丟棄非法附著。
SPECIAL_ENERGY_ATTACH.set('火箭隊能量', (st, idx, _targetIid, pool) => discardIllegalRocketEnergy(st, idx, pool));

// ── 增強【草】能量（Special Energy） ──────────────────────────────────────────
// 卡面：提供 1 個【草】能量。附於【草】寶可夢時，HP 上限 +20。
// Hook：SPECIAL_ENERGY_HP_BONUS（engine getEffectiveHP 與 effects.ts effectiveHPInline）。
// ⭐ v6.206：「附有這張卡的【草】寶可夢」＝**有效**屬性。原本讀 holder.pokemonType（印刷屬性），
//   狠辣椒ex（卡面「只要這隻寶可夢在場上，改為【草】與【火】2種屬性。」）拿不到這 +20。
//   ctx.effectiveTypes 由 engine getEffectiveHP 用中央 getEffectivePokemonTypes 算好傳進來
//   （含特性消除閘：熔岩洞／初始化／暗夜羽擊 生效時會退回印刷的【火】⇒ 不再 +20）。
SPECIAL_ENERGY_HP_BONUS.set('增強【草】能量', (_holder, ctx) => {
  return ctx.effectiveTypes.includes('Grass') ? 20 : 0;
});

// ── 磁鐵【鋼】能量（Special Energy） ──────────────────────────────────────────
// 卡面：提供 1 個【鋼】能量。附於【鋼】寶可夢時，撤退所需能量為 0。
// Hook：SPECIAL_ENERGY_RETREAT_MOD（engine RETREAT 計費前覆蓋）。
// >>> v6402-magnet-metal-holder
// ⭐v6.402「附有這張卡的【鋼】寶可夢」＝場上**有效**屬性（ctx.effectiveTypes 由中央
//   getEffectivePokemonTypes 算好傳進來，含雙重屬性／二重核心與特性消除閘）。
SPECIAL_ENERGY_RETREAT_MOD.set('磁鐵【鋼】能量', (_holder, _inst, ctx) => {
  if (ctx.effectiveTypes.includes('Metal')) return { zero: true };
  return {};
});
// <<< v6402-magnet-metal-holder

// ── 扣殺能量（Special Energy） ────────────────────────────────────────────────
// 卡面：提供 1 個【無】能量。只要這張卡附於戰鬥場的寶可夢身上，
//   每當受到攻擊方招式造成的傷害（即使 HP 減為 0），對攻擊方戰鬥寶可夢
//   放置 2 個傷害指示物（共 20 點）。
// 實裝採取「holder 在 dIdx 的戰鬥場時，反彈 20 給 aIdx 戰鬥寶可夢」。
SPECIAL_ENERGY_ON_DAMAGED.set('扣殺能量', (state, dIdx, aIdx, _damage, _pool) => {
  // engine 已限定只在「holder 是戰鬥場 + 受傷 > 0」時呼叫此 hook
  if (!state.players[aIdx].active) return state;   // ⭐v6.771 使用招式的寶可夢已不在場上 ⇒ 不放、也不寫「放置」
  const s = addLog(state, '扣殺能量：對攻擊方戰鬥寶可夢放置 2 個傷害指示物（+20）', dIdx);
  return updatePlayer(s, aIdx, p => {
    if (!p.active) return p;
    return { ...p, active: { ...p.active, damage: p.active.damage + 20 } };
  });
});

// ── 泡沫【水】能量（Special Energy） ──────────────────────────────────────────
// 卡面（M4.json + 官網 https://asia.pokemon-card.com/tw/card-search/detail/18502/）：
//   「附有這張卡的【水】寶可夢不會陷入特殊狀態，並將受到的特殊狀態全部恢復。」
// Hook：SPECIAL_ENERGY_STATUS_IMMUNE（engine 在施加狀態時若 holder 命中則略過）。
// v4.995 修：之前只回 {poisoned, burned} 兩種，違背卡面（應全 5 種特殊狀態都免疫）。
//   玩家回報「附泡沫後仍被睡眠 / 混亂 / 麻痺」是這個 bug 的直接結果。
// 註：卡面後半「將受到的特殊狀態全部恢復」(on-attach 全清) 仍待實裝，
//   要在 ATTACH_ENERGY handler 後加 clearSpecialEnergyProtectedStatuses helper（v4.996+）。
// >>> v6402-bubble-water-holder
// ⭐v6.402「附有這張卡的【水】寶可夢」＝場上**有效**屬性（同上）。
SPECIAL_ENERGY_STATUS_IMMUNE.set('泡沫【水】能量', (_holder, ctx) => {
  if (!ctx.effectiveTypes.includes('Water')) return new Set<SpecialCondition>();
  return new Set<SpecialCondition>(['poisoned', 'burned', 'asleep', 'confused', 'paralyzed']);
});
// <<< v6402-bubble-water-holder

