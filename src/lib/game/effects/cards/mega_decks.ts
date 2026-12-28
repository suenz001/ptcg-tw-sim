/**
 * 三組超級進化預組卡效果（v2.100+ 起陸續實裝）：
 *   - 奧利瓦ex（草系 Stage2 Mega）
 *   - 鋁鋼橋龍ex（鋼系 Stage1 Mega）
 *   - 超級寶石海星ex / 超級雪妖女ex（水系 Mega 混合）
 *
 * 每張卡嚴格按 static/cards/*.json 的 rulesText 實裝；遇到卡面描述需要
 * 新 engine infra 時會在註解寫明、先 deferred（不再簡化，per feedback_effect_implementation_sop）。
 */

import { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）
import type { CardInstance, PlayerState, GameState } from '../../types';
import type { Card } from '$lib/cards/types';
import {
  reg, regR, regG, regA, regPre, regPost,
  addLog, addPrivateLog, updatePlayer, withPending, shuffle, discardHand,
  healResolver, getAllAttachedTools, joinCardNames, rejectAbilityUse, openGroupedDeckSearch } from '../_shared';
import {
  hitBenchPickPost,
  TOOL_ATTACK_BONUS, PASSIVE_ATTACK_BONUS, PASSIVE_ATTACK_NO_STACK,
  // v5.190：中立中心對非規則寶可夢免疫招式傷害（玩家回報奧利瓦ex 油之機關槍）
  prizesTakenMultiplyPre,          // v6.342「自己已取獎賞張數×N」中央 helper
  selfClearAllStatusPost,          // ⭐v6.346「將這隻寶可夢的特殊狀態全部恢復」中央出口（三槽全清）
} from '../../effects';
// >>> v6413-olive-oil-central-import
// ⭐⭐⭐v6.413：油之機關槍收斂到中央傷害管線（與 v6.412 的兩條多目標 resolver 同一個範本）。
import { dealAttackDamageToTarget } from '../../effects';
// <<< v6413-olive-oil-central-import
import { isBasicEnergyOfType } from '../../engine';  // v5.091
import { dispatchEnergyDistributePending } from './v158_energy_chain';
// v6.202：「這隻場上寶可夢的這個特性此刻是否生效」中央述詞（v6.196／v5.224）。
//   本檔的 PASSIVE_ATTACK_BONUS 迴圈是 effects.ts:8149 那份的第二份實作，必須接同一個閘。
import { isAbilityHolderEffective } from './v3001_g3_wave3';
import { isReturnToHandBlockedByCalmGround as _calmGroundBlocks } from './v3080_deferred_wave_c'; // ⭐v6.537 平穩境地（傳被回手卡的持有者）
import { isMegaExCard } from '../../selection-filter'; // v6.210：Mega ex 判定收斂中央述詞（leaf，Check O 安全）

// ══════════════════════════════════════════════════════════════════════════════
// 奧利瓦ex ｜ 芳香射擊（160 + 自身清特殊狀態）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「將這隻寶可夢的特殊狀態全部恢復。」（基礎 160）
regPre('奧利瓦ex|芳香射擊', (s) => ({ state: s, damage: 160 }));
// ⭐v6.346 中央收斂（Rule 38）：與 M6a 040/103 皮卡丘｜吹吹風
//   「將這隻寶可夢的特殊狀態全部恢復。」卡面逐字相同 ⇒ 共用中央 selfClearAllStatusPost。
//   ⚠ 原本的本地實作**只清 status 主格**，雙／三重狀態（灼傷＋混亂、睡＋毒＋燒）會殘留在
//     secondaryStatus／tertiaryStatus ——「全部恢復」三槽都要清，本版一併修正。
//   ⚠ 公開 log 文字不變（`芳香射擊：<卡名> 的特殊狀態全部恢復`）。
regPost('奧利瓦ex|芳香射擊', selfClearAllStatusPost('芳香射擊'));

// ══════════════════════════════════════════════════════════════════════════════
// 超級雪妖女ex ｜ 怨言（傷害 = 對手手牌張數 × 50）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「造成對手的手牌的張數×50點傷害。」
regPre('超級雪妖女ex|怨言', (state, aIdx) => {
  const oppHandCount = state.players[(1 - aIdx) as 0 | 1].hand.length;
  const dmg = oppHandCount * 50;
  const s = addLog(state,
    `怨言：對手手牌 ${oppHandCount} 張 → 造成 ${dmg} 點傷害`, aIdx);
  return { state: s, damage: dmg };
});

// ══════════════════════════════════════════════════════════════════════════════
// 超級寶石海星ex ｜ 星雲光束（210，不計算弱點/抵抗力/附加效果）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「這個招式的傷害不計算弱點・抵抗力與對手的戰鬥寶可夢身上的附加效果。」
regPre('超級寶石海星ex|星雲光束', (state) => ({
  state,
  damage: 210,
  skipWeakRes: true,
  skipDefEffects: true,
}));

// ══════════════════════════════════════════════════════════════════════════════
// 超級寶石海星ex ｜ 噴射打擊（120 + 選 1 隻對手備戰寶可夢 50 傷）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「對手的1隻備戰寶可夢也受到50點傷害。[在備戰區不計算弱點・抵抗力。]」
regPre('超級寶石海星ex|噴射打擊', (state) => ({ state, damage: 120 }));
regPost('超級寶石海星ex|噴射打擊', (state, aIdx) =>
  hitBenchPickPost(state, aIdx, 'opp', 1, 50, '噴射打擊'));

// ══════════════════════════════════════════════════════════════════════════════
// 超級大嘴娃ex ｜ 貪心（傷害 = 自己已取獎賞數 × 80）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「造成自己已經獲得的獎賞卡的張數×80點傷害。」
// 「已取獎賞」= 6 - 自己剩餘獎賞數。初始 6 張 → 已取 0；取到最後 1 張 → 已取 5。
// v6.342：收斂到中央 prizesTakenMultiplyPre（log 與傷害逐字相同）。
regPre('超級大嘴娃ex|貪心', prizesTakenMultiplyPre(80, '貪心'));

// ══════════════════════════════════════════════════════════════════════════════
// 超級大嘴娃ex ｜ 大啃咬（基礎 260；若對手戰鬥位有傷害指示物 → 改為 30）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「若對手的戰鬥寶可夢身上放置有傷害指示物，則這個招式的傷害改為『30』點。」
// 反直覺設計：對手越肉、HP 越受創時，大啃咬反而變弱。
regPre('超級大嘴娃ex|大啃咬', (state, aIdx, pool) => {
  const defActive = state.players[(1 - aIdx) as 0 | 1].active;
  const hasDamage = defActive && defActive.damage > 0;
  const dmg = hasDamage ? 30 : 260;
  const defName = defActive ? (pool.get(defActive.cardId)?.name ?? '?') : '?';
  const s = addLog(state,
    hasDamage
      ? `大啃咬：對手 ${defName} 身上有傷害指示物 → 傷害改為 30`
      : `大啃咬：對手 ${defName} 無傷害指示物 → 260 傷害`,
    aIdx);
  return { state: s, damage: dmg };
});

// ══════════════════════════════════════════════════════════════════════════════
// 旋轉洛托姆 ｜ 突擊著地（70，若場上沒有競技場卡則招式失敗）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「若場上沒有競技場卡，則這個招式失敗。」
regPre('旋轉洛托姆|突擊著地', (state, aIdx) => {
  if (!state.activeStadium) {
    const s = addLog(state, '突擊著地：場上無競技場卡，招式失敗', aIdx);
    return { state: s, damage: 0 };
  }
  return { state, damage: 70 };
});

// ══════════════════════════════════════════════════════════════════════════════
// 奧利紐 ｜ 營養素（0 傷，選 1 隻自己寶可夢恢復 40 HP）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「將自己的1隻寶可夢恢復「40」HP。」
regPre('奧利紐|營養素', (s) => ({ state: s, damage: 0 }));
regPost('奧利紐|營養素', (state, aIdx) => {
  const p = state.players[aIdx];
  // 可選目標：active + 有傷害的 bench（heal-target pending）
  const candidates = [p.active, ...p.bench].filter((c): c is CardInstance => !!c);
  if (candidates.length === 0) return state;
  // 若全隊無人受傷則 skip（卡面沒要求必須選，但選了沒差）— 還是開讓玩家確認
  const s = addLog(state, '營養素：選擇 1 隻自己的寶可夢恢復 40 HP', aIdx);
  return withPending(s, {
    type: 'heal-target',
    actorIdx: aIdx, sourcePlayerIdx: aIdx,
    minCount: 1, maxCount: 1,
    effectKey: 'nutrient-heal-40',
    params: { healAmount: 40 },
  });
});
// resolver 沿用 _shared 的 healResolver（讀 params.healAmount）
regR('nutrient-heal-40', healResolver);

// ══════════════════════════════════════════════════════════════════════════════
// 鋁鋼橋龍ex ｜ 金屬防禦強化（220 + 下個對手回合自身弱點消除）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「在下個對手的回合，這隻寶可夢的弱點全部消除。」（基礎 220）
regPre('鋁鋼橋龍ex|金屬防禦強化', (s) => ({ state: s, damage: 220 }));
regPost('鋁鋼橋龍ex|金屬防禦強化', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (!p.active) return state;
  const name = pool.get(p.active.cardId)?.name ?? '?';
  const players = [...state.players] as [PlayerState, PlayerState];
  players[aIdx] = {
    ...p,
    active: { ...p.active, weaknessDisabledNextTurn: true },
  };
  return addLog({ ...state, players },
    `金屬防禦強化：${name} 在下個對手回合弱點消除`, aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// 鋁鋼橋龍 ｜ 塗層攻擊（120 + 下個對手回合不受【基礎】寶可夢招式傷害）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「在下個對手的回合，這隻寶可夢不會受到【基礎】寶可夢招式的傷害。」（120）
regPre('鋁鋼橋龍|塗層攻擊', (s) => ({ state: s, damage: 120 }));
regPost('鋁鋼橋龍|塗層攻擊', (state, aIdx, pool) => {
  const p = state.players[aIdx];
  if (!p.active) return state;
  const name = pool.get(p.active.cardId)?.name ?? '?';
  const players = [...state.players] as [PlayerState, PlayerState];
  players[aIdx] = {
    ...p,
    active: { ...p.active, immuneToBasicAttackNextTurn: true },
  };
  return addLog({ ...state, players },
    `塗層攻擊：${name} 在下個對手回合不受【基礎】寶可夢招式傷害`, aIdx);
});

// ══════════════════════════════════════════════════════════════════════════════
// 吉普索（Supporter）— 從棄牌選 ≤2 張基本【鋼】能量附於自己 1 隻【鋼】寶可夢
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「從自己的棄牌區選擇最多 2 張『基本【鋼】能量』卡，附於自己的 1 隻【鋼】寶可夢身上。」
// 實裝：chained pending：discard-search 'Energy:Metal' 0-2 → heal-target 選【鋼】寶可夢附加。
// 參考過度放電 pattern（effects.ts: overvolt-attach-pick-target / overvolt-attach-commit）。
regG('吉普索', (st, idx, pool) => {
  // 棄牌區有基本鋼能量 + 場上有鋼寶可夢
  const hasMetalEnergy = st.players[idx].discard.some(c => {
    const card = pool.get(c.cardId);
    return isBasicEnergyOfType(card, 'Metal');
  });
  const hasMetalPoke = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .some(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702
  return hasMetalEnergy && hasMetalPoke;
});
reg('吉普索', (st, idx, pool) => {
  const cand = st.players[idx].discard.filter(c => {
    const card = pool.get(c.cardId);
    return isBasicEnergyOfType(card, 'Metal');
  });
  const maxPick = Math.min(2, cand.length);
  const s = addLog(st, `吉普索：從棄牌區選 0-${maxPick} 張基本【鋼】能量`, idx);
  return withPending(s, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy:Metal', minCount: 0, maxCount: maxPick,
    effectKey: 'gypso-pick-energies',
  });
});
regR('gypso-pick-energies', (st, idx, energyIids, _params, pool) => {
  if (energyIids.length === 0) {
    return addLog(st, '吉普索：未選擇能量', idx);
  }
  // 找自己場上所有鋼寶可夢
  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702
  if (metalPokes.length === 0) {
    return addLog(st, '吉普索：場上無【鋼】寶可夢，能量留在棄牌區', idx);
  }
  if (metalPokes.length === 1) {
    // 只有 1 隻 → 直接附加
    const target = metalPokes[0];
    const tName = pool.get(target.cardId)?.name ?? '?';
    const energies = st.players[idx].discard.filter(c => energyIids.includes(c.iid));
    const s = addLog(st, `吉普索：將 ${energies.length} 張基本【鋼】能量附於 ${tName}`, idx);
    return updatePlayer(s, idx, pl => {
      const rest = pl.discard.filter(c => !energyIids.includes(c.iid));
      if (pl.active && pl.active.iid === target.iid) {
        return { ...pl, discard: rest, active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...energies] } };
      }
      return { ...pl, discard: rest,
        bench: pl.bench.map(c => c.iid === target.iid ? { ...c, energyAttached: [...c.energyAttached, ...energies] } : c) };
    });
  }
  // 多隻鋼寶可夢 → chained heal-target 選附加目標（複用 pending UI）
  const validIids = metalPokes.map(c => c.iid);
  return withPending(st, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'gypso-attach-commit',
    params: { energyIids, validIids },
  });
});
regR('gypso-attach-commit', (st, idx, iids, params, pool) => {
  const energyIids = (params?.energyIids as string[]) ?? [];
  const targetIid = iids[0];
  const p = st.players[idx];
  const target = p.active?.iid === targetIid ? p.active : p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const tCard = pool.get(target.cardId);
  if (!tCard || !fieldPokemonHasType(st, idx, target, pool, 'Metal')) {   // ⭐v6.702
    return addLog(st, '吉普索：目標非【鋼】寶可夢，取消附加', idx);
  }
  const energies = p.discard.filter(c => energyIids.includes(c.iid));
  if (energies.length === 0) return st;
  const s = addLog(st, `吉普索：將 ${energies.length} 張基本【鋼】能量附於 ${tCard.name}`, idx);
  return updatePlayer(s, idx, pl => {
    const rest = pl.discard.filter(c => !energyIids.includes(c.iid));
    if (pl.active && pl.active.iid === targetIid) {
      return { ...pl, discard: rest, active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...energies] } };
    }
    return { ...pl, discard: rest,
      bench: pl.bench.map(c => c.iid === targetIid ? { ...c, energyAttached: [...c.energyAttached, ...energies] } : c) };
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 滿充的體貼（Supporter）— 1 隻超級進化ex HP 全恢復 + 能量放回手牌
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「將自己的 1 隻『超級進化寶可夢【ex】』的 HP 全部恢復。然後，將恢復的寶可夢身上附加的能量卡全部放回手牌。」
// 實裝：heal-target pending + validIids 限定超級 ex（名稱以「超級」開頭 + subtype=ex）
regG('滿充的體貼', (st, idx, pool) => {
  // v5.426：比照好傷藥 — 第一段「HP 全恢復」需有受傷 ex；gate 改要求「有超級進化ex 且 該ex受傷」。
  //   第二段「能量放回手牌」可略過（無能量不影響），故不要求能量。
  return [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .some(c => {
      const card = pool.get(c.cardId);
      return isMegaExCard(card) && c.damage > 0;
    });
});
reg('滿充的體貼', (st, idx, pool) => {
  const megaExs = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .filter(c => {
      const card = pool.get(c.cardId);
      return isMegaExCard(card) && c.damage > 0;  // v5.426：只列受傷 ex
    });
  if (megaExs.length === 0) return addLog(st, '滿充的體貼：場上無超級進化寶可夢ex', idx);
  const validIids = megaExs.map(c => c.iid);
  const s = addLog(st, '滿充的體貼：選 1 隻超級進化ex（HP 全恢復 + 能量回手牌）', idx);
  return withPending(s, {
    type: 'heal-target', actorIdx: idx, sourcePlayerIdx: idx,
    minCount: 1, maxCount: 1,
    effectKey: 'max-affection',
    params: { validIids },
  });
});
regR('max-affection', (st, idx, iids, _params, pool) => {
  const targetIid = iids[0];
  const p = st.players[idx];
  const target = p.active?.iid === targetIid ? p.active : p.bench.find(c => c.iid === targetIid);
  if (!target) return st;
  const tName = pool.get(target.cardId)?.name ?? '?';
  const energyCount = target.energyAttached.length;
  // >>> v6537-max-affection-calm-ground
  // ⭐v6.537 站長裁定（2026-10-12，選項 A）＋官方 Q&A（PTCG_RULES L2491，滿充的體貼 × 美納斯｜平穩境地）：
  //   Q「對手的場上有擁有特性『平穩境地』的美納斯時，對…自己的『超級進化寶可夢ex』使出了支援者卡『滿充的體貼』。
  //     這個情況下，可以將能量卡放回手牌，那麼可以將『超級進化寶可夢ex』的HP全部恢復嗎？」 A「可以。」
  //   （問句「可以將能量卡放回手牌」與平穩境地卡面矛盾，站長裁定依卡面：能量不回手。）
  //   ⇒ HP 全恢復照常；能量放回手牌被平穩境地擋下、留在寶可夢身上。
  if (_calmGroundBlocks(st, idx, pool)) {
    const s0 = addLog(st, `滿充的體貼：${tName} HP 全恢復；對手場上有【平穩境地】，能量無法放回手牌（留在寶可夢身上）`, idx);
    return updatePlayer(s0, idx, pl => ({
      ...pl,
      active: pl.active?.iid === targetIid ? { ...pl.active, damage: 0 } : pl.active,
      bench: pl.bench.map(c => c.iid === targetIid ? { ...c, damage: 0 } : c),
    }));
  }
  // <<< v6537-max-affection-calm-ground
  const s = addLog(st,
    `滿充的體貼：${tName} HP 全恢復，${energyCount} 張能量放回手牌`, idx);
  return updatePlayer(s, idx, pl => {
    const isActive = pl.active?.iid === targetIid;
    const cleansed: CardInstance = {
      ...(isActive ? pl.active! : pl.bench.find(c => c.iid === targetIid)!),
      damage: 0,
      energyAttached: [],
    };
    const energies = target.energyAttached;
    return {
      ...pl,
      active: isActive ? cleansed : pl.active,
      bench: isActive ? pl.bench : pl.bench.map(c => c.iid === targetIid ? cleansed : c),
      hand: [...pl.hand, ...energies],
    };
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// 青木的手法（Supporter）— 棄手牌 → 搜寶/支/基能各 1 加手牌 + 洗牌
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「將自己的手牌全部丟棄，從自己的牌庫選擇『寶可夢』卡『支援者』卡『基本能量』卡各 1 張，
//        在給對手看過後加入手牌。並且重洗牌庫。」
// 實裝：3 階段 chained deck-search（Pokemon / Supporter / BasicEnergy），每段 0-1（牌庫找不到可 Skip），
// 最後洗牌。參考小光（v2.22）的 3 階段 pattern。
reg('青木的手法', (st, idx) => {
  // Step 0：手牌全棄
  let s = discardHand(st, idx);
  s = addLog(s, '青木的手法：丟棄所有手牌', idx);
  if (s.players[idx].deck.length === 0) return addLog(s, '青木的手法：牌庫沒有卡，只丟棄手牌', idx);   // ⭐v6.771 牌庫 0 張可以用（站長 2026-12-28）⇒ 不開空的視窗
  // >>> v6668-selection-groups
  // ⭐v6.668：三組同一個視窗自由選（aoki-phase1～3 保留給舊 pending）
  return openGroupedDeckSearch(s, idx, {
    label: '青木的手法',
    groups: [
      { label: '【寶可夢】', filter: 'PokemonCard' },
      { label: '【支援者】', filter: 'Supporter' },
      { label: '【基本能量】', filter: 'BasicEnergy' },
    ],
  });
  // <<< v6668-selection-groups
});
regR('aoki-phase1', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `青木的手法（寶可夢）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '青木的手法（寶可夢）：未選擇', idx);
  }
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Supporter',
    minCount: 0, maxCount: 1,
    effectKey: 'aoki-phase2',
  });
});
regR('aoki-phase2', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `青木的手法（支援者）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '青木的手法（支援者）：未選擇', idx);
  }
  return withPending(st, {
    type: 'deck-search',
    actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'BasicEnergy',
    minCount: 0, maxCount: 1,
    effectKey: 'aoki-phase3',
  });
});
regR('aoki-phase3', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    st = addLog(st, `青木的手法（基本能量）：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '青木的手法（基本能量）：未選擇', idx);
  }
  // 洗牌
  return updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) }));
});

// ══════════════════════════════════════════════════════════════════════════════
// 稜鏡塔（Stadium）resolver — 棄 2 張手牌後抽 1 張
// （USE_STADIUM handler 在 engine.ts 設 pending，effectKey='prism-tower-draw1'）
// ══════════════════════════════════════════════════════════════════════════════
regR('prism-tower-draw1', (st, idx, iids, _params, pool) => {
  // 丟棄前先擷取被丟的 2 張手牌(供公開 log 用)
  const toDiscard = st.players[idx].hand.filter(c => iids.includes(c.iid));
  let s = updatePlayer(st, idx, p => {
    const newHand = p.hand.filter(c => !iids.includes(c.iid));
    const drawn = p.deck.slice(0, 1);
    return {
      ...p,
      hand: [...newHand, ...drawn],
      deck: p.deck.slice(1),
      discard: [...p.discard, ...toDiscard],
    };
  });
  // v5.891：棄牌區屬公開資訊 → 公開 log 丟棄的手牌卡名(玩家回報看不到對手用稜鏡塔丟了什麼)。
  //   抽到的卡本身維持私密(對手不該看到抽了什麼),故只揭示丟棄的兩張。
  const names = joinCardNames(toDiscard, pool);
  if (names) s = addLog(s, `稜鏡塔：${st.players[idx].name} 丟棄手牌 ${names}，並從牌庫抽 1 張卡。`, idx);
  return s;
});

// ══════════════════════════════════════════════════════════════════════════════
// 鋁鋼橋龍ex ｜ 合金建造（進化時 ability：棄牌搜最多 2 張基本鋼能量附鋼寶）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「在自己的回合，從手牌使出這張卡並完成進化時，可使用 1 次。從自己的棄牌區選擇
//   最多 2 張『基本【鋼】能量』卡，以任意方式附於自己的【鋼】寶可夢身上。」
// Gate：只能在剛進化的當回合使用（由 engine getUsableAbilities 的 evolvedThisTurn 白名單處理）。
// 流程同吉普索（共用 alloy-forge-pick → alloy-forge-commit chain）。
regA('鋁鋼橋龍ex', 0, (st, idx, pool, cardInst) => {
  if (!cardInst?.evolvedThisTurn) {
    return addLog(st, '合金建造：只能在從手牌使出並進化的當回合使用', idx);
  }
  // v2.218 Bug fix：基本能量卡 JSON 通常 pokemonType=undefined，必須加 name fallback
  // （與 v2.121 filter 修法同 root cause — 老版基本能量 scraper 沒抓 pokemonType）
  const cand = st.players[idx].discard.filter(c => {
    const card = pool.get(c.cardId);
    return isBasicEnergyOfType(card, 'Metal');
  });
  if (cand.length === 0) return addLog(st, '合金建造：棄牌區無基本【鋼】能量', idx);
  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702
  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢', idx);
  const maxPick = Math.min(2, cand.length);
  const s = addLog(st, `合金建造：從棄牌選 0-${maxPick} 張基本【鋼】能量`, idx);
  return withPending(s, {
    type: 'discard-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'Energy:Metal', minCount: 0, maxCount: maxPick,
    effectKey: 'alloy-forge-pick',
  });
});
regR('alloy-forge-pick', (st, idx, energyIids, _params, pool) => {
  if (energyIids.length === 0) return addLog(st, '合金建造：未選擇能量', idx);
  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]
    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702
  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢，能量留在棄牌區', idx);
  if (metalPokes.length === 1) {
    // 只有 1 隻鋼寶可夢 → 全部附加（無分配選擇可言）
    const target = metalPokes[0];
    const tName = pool.get(target.cardId)?.name ?? '?';
    const energies = st.players[idx].discard.filter(c => energyIids.includes(c.iid));
    const s = addLog(st, `合金建造：將 ${energies.length} 張基本【鋼】能量附於 ${tName}`, idx);
    return updatePlayer(s, idx, pl => {
      const rest = pl.discard.filter(c => !energyIids.includes(c.iid));
      if (pl.active && pl.active.iid === target.iid) {
        return { ...pl, discard: rest, active: { ...pl.active, energyAttached: [...pl.active.energyAttached, ...energies] } };
      }
      return { ...pl, discard: rest,
        bench: pl.bench.map(c => c.iid === target.iid ? { ...c, energyAttached: [...c.energyAttached, ...energies] } : c) };
    });
  }
  // v2.87 多隻鋼寶可夢 + 全部能量同屬性（基本【鋼】）→ 改用 +/- 計數器 UI。
  return dispatchEnergyDistributePending(
    addLog(st, `合金建造：請以「+/-」分配 ${energyIids.length} 張【鋼】能量到 ${metalPokes.length} 隻【鋼】寶可夢`, idx),
    idx, energyIids, metalPokes.map(c => c.iid), { label: '合金建造', energyType: 'Metal' });
});
// v2.87：alloy-forge-commit 已被 v87-energy-distribute-flat 取代。
regR('alloy-forge-commit', (st, _idx, _iids, _params, _pool) => st);

// ══════════════════════════════════════════════════════════════════════════════
// 旋轉洛托姆 ｜ 風扇呼喚（首回合限定特性）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「只有在自己的最初回合可使用 1 次。從自己的牌庫選擇最多 3 張 HP 為『100』以下的
//   【無】寶可夢卡，在給對手看過後加入手牌。並且重洗牌庫。」
// v3.874：state.turn 在「後攻方 END_TURN」才 +1（engine.ts:5737），所以
//   state.turn=1 涵蓋雙方第 1 個動作回合（先攻 1st + 後攻 1st）
//   state.turn=2 涵蓋雙方第 2 個動作回合（先攻 2nd + 後攻 2nd）
//   原 gate `turn > 2` 誤把第 2 動作回合放行 → 改 `turn > 1` 才正確限「最初回合」。
regA('旋轉洛托姆', 0, (st, idx) => {
  if (st.turn > 1) {
    return addLog(st, '風扇呼喚：只能在自己的最初回合使用', idx);
  }
  if (st.players[idx].deck.length === 0) {
    return rejectAbilityUse(st, '風扇呼喚：牌庫已空', idx);
  }
  const s = addLog(st, '風扇呼喚：從牌庫選 0-3 張 HP≤100 的【無】寶可夢加手牌', idx);
  return withPending(s, {
    type: 'deck-search', actorIdx: idx, sourcePlayerIdx: idx,
    filter: 'ColorlessPokeHP100', minCount: 0, maxCount: 3,
    effectKey: 'fan-call-hand',
  });
});
regR('fan-call-hand', (st, idx, iids, _params, pool) => {
  if (iids.length > 0) {
    const chosen = st.players[idx].deck.filter(c => iids.includes(c.iid));
    const names = chosen.map(c => pool.get(c.cardId)?.name ?? '?').join('、');
    // v2.96：卡面「給對手看過」→ 公開卡名給對手 log（PTCG 防作弊驗證）
    st = addLog(st, `風扇呼喚：${names} 加入手牌`, idx);
    st = updatePlayer(st, idx, p => ({
      ...p,
      hand: [...p.hand, ...p.deck.filter(c => iids.includes(c.iid))],
      deck: p.deck.filter(c => !iids.includes(c.iid)),
    }));
  } else {
    st = addLog(st, '風扇呼喚：未選擇寶可夢', idx);
  }
  return updatePlayer(st, idx, p => ({ ...p, deck: shuffle(p.deck) }));
});

// ══════════════════════════════════════════════════════════════════════════════
// 奧利瓦ex ｜ 油之機關槍（選 6 次目標 × 20 傷，可選同一隻多次，不計弱抵）
// ══════════════════════════════════════════════════════════════════════════════
// 卡面：「選擇 6 次對手的寶可夢，對所選的所有寶可夢不計算弱點・抵抗力，
//   造成其選擇次數×20 點傷害。（1 隻可選擇 2 次以上。）」
// 實裝：damage-distribute pending with includeActive=true（可選對手任意寶可夢 含戰鬥場），
//   totalCounters=6, counterDamage=20。傷害以指示物形式放置（不經 weakness pipeline）。
// ⚠ v6.141：拿掉原本的 `skipDefEffects: true`。卡面逐字只有「不計算**弱點・抵抗力**」，
//   **沒有**「不計算對手的戰鬥寶可夢身上的附加效果」那一句 —— 而 skipDefEffects 的語意正是後者
//   （會 bypass 掉全部 defender 免疫與減傷）。玩家回報雷電獸｜閃光屏障擋不住這招即與此有關。
//   判準：卡面有沒有那句話，不是實作方便。
regPre('奧利瓦ex|油之機關槍', (s) => ({ state: s, damage: 0, skipWeakRes: true }));
regPost('奧利瓦ex|油之機關槍', (state, aIdx) => {
  const dIdx = (1 - aIdx) as 0 | 1;
  const dp = state.players[dIdx];
  if (!dp.active && dp.bench.length === 0) return state;
  const s = addLog(state, '油之機關槍：將 6 次 20 傷自由分配到對手任意寶可夢', aIdx);
  return withPending(s, {
    type: 'damage-distribute',
    actorIdx: aIdx, sourcePlayerIdx: dIdx,
    minCount: 1, maxCount: 6,
    effectKey: 'olive-oil-distribute',
    params: {
      totalCounters: 6, placedCounters: 0, counterDamage: 20,
      label: '油之機關槍', includeActive: true,
    },
  });
});
// v3.994 計算 attacker 對某 target 的傷害加成（道具 + 場上 passive 特性）
//   嚴格只套已 audit 確認的 buff（7 個 TOOL_ATTACK_BONUS + 4 個 PASSIVE_ATTACK_BONUS）。
//   阻礙之塔 gate（道具失效）、監視塔【無】寶可夢特性擋、PASSIVE_ATTACK_NO_STACK dedup
//   都比照 engine.ts ATTACK pipeline 同邏輯（line 3447~3500）。
// >>> v6413-olive-oil-buff-removed
// ⭐v6.413：原本這裡有 `computeOliveOilBuff`（油之機關槍專用的加成計算）。
// 它只做 TOOL_ATTACK_BONUS ＋ PASSIVE_ATTACK_BONUS 兩類（其餘 9 項加成全漏），
// 而且對**備戰目標也套**（那些卡面逐字是「對對手的**戰鬥**寶可夢」）。
// 收斂到中央 `dealAttackDamageToTarget` 之後它沒有呼叫端了 ⇒ 刪除，不留第二份判準。
// <<< v6413-olive-oil-buff-removed

regR('olive-oil-distribute', (st, actorIdx, selectedIids, params, pool) => {
  const totalCounters = (params?.totalCounters as number) ?? 6;
  const placedBefore = (params?.placedCounters as number) ?? 0;
  const counterDamage = (params?.counterDamage as number) ?? 20;
  const label = (params?.label as string) ?? '油之機關槍';
  const dIdx = (1 - actorIdx) as 0 | 1;
  if (selectedIids.length === 0) return st;

  // aggregate 每個 iid 被選擇的次數（一隻可多次選 — 卡面允許）
  const counts = new Map<string, number>();
  for (const iid of selectedIids) counts.set(iid, (counts.get(iid) ?? 0) + 1);
  const placedThisBatch = selectedIids.length;  // 全部 counter 計入消耗（含被擋的，比照 dragapult 溢出邏輯）

  let s: GameState = st;

  // >>> v6413-olive-oil-central-loop
  // ⭐⭐⭐v6.413 收斂：整段 inline 傷害管線刪掉，改成逐目標呼叫中央 `dealAttackDamageToTarget`
  //   （與 v6.412 收掉的 clone-strike-multi-hit／snipe-multi 同一個範本）。
  //
  // 【為什麼】這是站內**第五份**自跑的傷害管線，缺的東西與那兩條幾乎一樣：
  //   ・攻擊方加成只做了 TOOL_ATTACK_BONUS ＋ PASSIVE_ATTACK_BONUS（`computeOliveOilBuff`），
  //     其餘 9 項（力量蛋白飲／伏特【雷】能量／回合加傷／招致削傷／格拉吉歐的決戰／
  //     化朗鎮／空手道王演練／烏栗／腎上腺力量）全漏。
  //   ・防守方 Block A（威嚇之顎／同步脈衝／鐵之防禦…）、下次被擊減傷、變硬 都沒有。
  //   ・擲幣免傷（躲藏高手／腎上腺費洛蒙）沒有。
  //   ・`withAttackDamageTaken`（「受到的招式的傷害」中央寫入點）沒有 ⇒ 反擊類讀不到。
  //   ⚠⚠ 還有一個**方向相反**的 bug：`computeOliveOilBuff` 對**備戰目標也套**道具與被動加成，
  //     但那些卡面逐字都是「對對手的**戰鬥**寶可夢／**戰鬥場**的『寶可夢【ex】』」
  //     ⇒ 對備戰本來就不該加。中央 helper 的 `isActive` 閘一併修掉。
  //
  // ⚠ 卡面：「對所選的所有寶可夢**不計算弱點・抵抗力**，造成其選擇次數×20點傷害」
  //   ⇒ 只有 `noWeakness`；卡面**沒有**「不計算受傷寶可夢身上附加的效果」⇒ 不傳 skipDefEffects。
  // ⚠ 「一隻可選擇 2 次以上」⇒ 同一隻的次數先 aggregate（上方 counts），一次算完再打
  //   （與舊版「per-target 一次套用加成」的語意相同）。
  // ⭐v6.703（Claude 複審 P2-A，站長裁定②）：同一批分配的傷害以出招當下的場面同時判定，不受結算先後影響
  const damageGroupBoard = s;
  for (const [iid, count] of counts) {
    s = dealAttackDamageToTarget(s, actorIdx, iid, counterDamage * count, pool,
      { kind: 'attack-damage', label, noWeakness: true, damageGroupBoard });
    if (s.phase === 'game-over') return s;
  }
  // <<< v6413-olive-oil-central-loop

  // ⭐v6.413：KO／獎賞卡／on-KO 已由中央 helper 逐目標處理，這裡不再自己累計。

  const placedAfter = placedBefore + placedThisBatch;
  const remaining = Math.max(0, totalCounters - placedAfter);
  const defAfter = s.players[dIdx];
  const stillHasTarget = !!defAfter.active || defAfter.bench.length > 0;
  if (remaining > 0 && stillHasTarget) {
    return withPending(s, {
      type: 'damage-distribute',
      actorIdx: actorIdx, sourcePlayerIdx: dIdx,
      minCount: 1, maxCount: remaining,
      effectKey: 'olive-oil-distribute',
      params: { totalCounters, placedCounters: placedAfter, counterDamage, label, includeActive: true },
    });
  }
  return addLog(s, `${label}：總計放置 ${placedAfter} 個 ${counterDamage} 傷`, actorIdx);
});
