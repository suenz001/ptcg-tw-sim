// v6.702 歷史守衛的精確還原，逐區塊回到 v6.701（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
// 對外 changelog 三個 html 不列入：首頁 changelog 的輪替／還原由 test-v6264 自己的 BASE_SHA 機制處理，
// 列進來會在 v6610 的鏈中與較早版本的 changelog 還原交錯（實測紅）。
import assert from 'node:assert/strict';
import { revertV6703IfPresent } from './revert-v6703-typed-attack-source.mjs';

export const V6702_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.702';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.701';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/game/defense.ts": [
  [
   "        const _stagePT = _atkCardPT.stage ?? _atkCardPT.subtype;\n        const _clessPT = target.basicImmuneColorlessExcept && fieldPokemonHasType(state, actorIdx, _atkInstPT, pool, 'Colorless');   // ⭐v6.702 攻擊方場上有效屬性\n        if (_stagePT === 'Basic' && !_clessPT) {\n",
   "        const _stagePT = _atkCardPT.stage ?? _atkCardPT.subtype;\n        const _clessPT = target.basicImmuneColorlessExcept && _atkCardPT.pokemonType === 'Colorless';\n        if (_stagePT === 'Basic' && !_clessPT) {\n"
  ],
  [
   "    // v5.338：皇冠蛋白石「【無】寶可夢除外」— companion 在時，【無】屬攻擊者放行\n    const colorlessExcept = defender.basicImmuneColorlessExcept\n      && fieldPokemonHasType(state, actorIdx, state.players[actorIdx].active, pool, 'Colorless');   // ⭐v6.702 攻擊方場上有效屬性\n    if (stage === 'Basic' && !colorlessExcept) {\n",
   "    // v5.338：皇冠蛋白石「【無】寶可夢除外」— companion 在時，【無】屬攻擊者放行\n    const colorlessExcept = defender.basicImmuneColorlessExcept && attackerCard.pokemonType === 'Colorless';\n    if (stage === 'Basic' && !colorlessExcept) {\n"
  ]
 ],
 "src/lib/game/effects.ts": [
  [
   "  let t = defenderCard?.weakness?.type;\n  if (hasEffectivePokemonType(state, (1 - actorIdx) as 0 | 1, defenderActive, defenderCard, pool, 'Dragon')   // ⭐v6.702\n      && hasFairyZoneField(state, actorIdx, pool)) t = 'Psychic';\n  // ⚠ types.ts 把這個欄位宣告成 string（來源是 weaknessOverrideTypeNextTurn，engine 8203 搬過來的）。\n",
   "  let t = defenderCard?.weakness?.type;\n  if (defenderCard?.pokemonType === 'Dragon' && hasFairyZoneField(state, actorIdx, pool)) t = 'Psychic';\n  // ⚠ types.ts 把這個欄位宣告成 string（來源是 weaknessOverrideTypeNextTurn，engine 8203 搬過來的）。\n"
  ],
  [
   " * v6.206：「這隻場上寶可夢此刻**是不是**【type】屬性」。\n * ⭐v6.702：全站「場上寶可夢屬性」判定已收斂到這組中央述詞（fieldPokemonHasType／getEffectivePokemonTypes），\n *   每一處 `.pokemonType` 讀取的用途登記在 scripts/test-v6702-multitype-field-consumers.mjs 的分類表；\n *   新增場上屬性判定一律呼叫中央述詞，直讀印刷屬性會讓該守衛的 S 組翻紅。\n *   （v6.206 原註解列的待辦已在 v6.207～v6.702 處理完。）\n */\n",
   " * v6.206：「這隻場上寶可夢此刻**是不是**【type】屬性」。\n * ⚠ **本版只接了三個消費點**（土台龜ex｜森林行進、增強【草】能量、逆境保險）——\n *   全站還有約 70 處「場上寶可夢屬性比對」仍直讀 `pokemonType`，清單在\n *   docs/changelog-internal.md 的 v6.206 ⑦ 段。**別以為這個維度已經掃完了。**\n *   目前就有行為差異的（比對到三張雙屬性卡會多出來的那幾種屬性）：\n *   【超】v168_supporters.ts / items_misc.ts / engine.ts 神秘花園；\n *   【草】engine.ts forestBypassBase；\n *   【鬥】six_decks.ts 岩石武裝 / effects.ts 力之鹽・硬岩【鬥】能量 / engine.ts damageBoostFighting；\n *   以及屬性條件型防禦道具（effects.ts / engine.ts 的 defense.types / holderTypes）。\n */\n"
  ],
  [
   "  // ④ 影藏（超級耿鬼ex 的特性）—【惡】寶可夢被寶可夢【ex】的招式傷害 KO；持有者須處於有效狀態（§17.42.B）\n  // ⭐v6.702 被 KO 者是不是【惡】＝場上有效屬性，輸入與傳說的山頂同一組（typeInst／boardState）\n  if (isPokemonExCard(atkCard ?? undefined)\n      && getEffectivePokemonTypes(boardState, defenderIdx, args.typeInst === undefined ? koInst : args.typeInst, koCard, pool).includes('Darkness')) {\n    // 是否生效一律問中央 hasEffectiveKageHide（§17.42.B 持有者有效狀態）；持有者卡名只用於敘述\n",
   "  // ④ 影藏（超級耿鬼ex 的特性）—【惡】寶可夢被寶可夢【ex】的招式傷害 KO；持有者須處於有效狀態（§17.42.B）\n  if (isPokemonExCard(atkCard ?? undefined) && koCard.pokemonType === 'Darkness') {\n    // 是否生效一律問中央 hasEffectiveKageHide（§17.42.B 持有者有效狀態）；持有者卡名只用於敘述\n"
  ],
  [
   "    const _defP = state.players[defenderIdx];\n    if (dmg > 0 && _defP.metalShieldThisTurn && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702\n      const _amt = 30 * (_defP.metalShieldThisTurn ?? 0);\n",
   "    const _defP = state.players[defenderIdx];\n    if (dmg > 0 && _defP.metalShieldThisTurn && victimCard.pokemonType === 'Metal') {\n      const _amt = 30 * (_defP.metalShieldThisTurn ?? 0);\n"
  ],
  [
   "      if (atkFn) {\n        const r = atkFn(victim, victimCard, attackerCard,\n          getAttackerEffectiveTypes(state, attackerIdx, attackerActive, attackerCard, pool));   // ⭐v6.702 攻擊方場上有效屬性\n        if (r > 0) {\n",
   "      if (atkFn) {\n        const r = atkFn(victim, victimCard, attackerCard);\n        if (r > 0) {\n"
  ],
  [
   "  if (dmg > 0) {\n    const _cw = curlWallReduce(state, defenderIdx, victimCard, pool, victim);\n    if (_cw > 0) {\n",
   "  if (dmg > 0) {\n    const _cw = curlWallReduce(state, defenderIdx, victimCard, pool);\n    if (_cw > 0) {\n"
  ],
  [
   "    const sd = state.activeStadium ? pool.get(state.activeStadium.cardId) : null;\n    if (sd?.name === '全金屬實驗室' && hasEffectivePokemonType(state, defenderIdx, victim, victimCard, pool, 'Metal')) {   // ⭐v6.702\n      const before = dmg;\n",
   "    const sd = state.activeStadium ? pool.get(state.activeStadium.cardId) : null;\n    if (sd?.name === '全金屬實驗室' && victimCard.pokemonType === 'Metal') {\n      const before = dmg;\n"
  ],
  [
   "    const card = pool.get(c.cardId);\n    if (!card || !fieldPokemonHasType(state, aIdx, c, pool, 'Darkness')) return false;   // ⭐v6.702 場上有效屬性\n    // Stage 2 判斷：evolvesFrom 存在且該 Stage1 也有 evolvesFrom（含 ex 類型的 Stage2）\n",
   "    const card = pool.get(c.cardId);\n    if (card?.pokemonType !== 'Darkness') return false;\n    // Stage 2 判斷：evolvesFrom 存在且該 Stage1 也有 evolvesFrom（含 ex 類型的 Stage2）\n"
  ],
  [
   "    const card = pool.get(c.cardId);\n    return fieldPokemonHasType(st, idx, c, pool, 'Darkness') && card?.name !== '桃歹郎ex';   // ⭐v6.702\n  });\n",
   "    const card = pool.get(c.cardId);\n    return card?.pokemonType === 'Darkness' && card?.name !== '桃歹郎ex';\n  });\n"
  ],
  [
   "  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n  return all.some(c => fieldPokemonHasType(st, idx, c, pool, 'Lightning') && c.damage > 0);   // ⭐v6.702\n});\n",
   "  const all = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n  return all.some(c => pool.get(c.cardId)?.pokemonType === 'Lightning' && c.damage > 0);\n});\n"
  ],
  [
   "reg('希特隆的機智', (st, idx, pool) => {\n  // ⭐v6.702 用恢復前的 st 判屬性（同一批實體、同一位置）\n  const isLightning = (c: CardInstance) => fieldPokemonHasType(st, idx, c, pool, 'Lightning');\n  return updatePlayer(addLog(st, '希特隆的機智：全體【雷】寶可夢各恢復 60 HP', idx), idx, p => ({\n",
   "reg('希特隆的機智', (st, idx, pool) => {\n  const isLightning = (c: CardInstance) => pool.get(c.cardId)?.pokemonType === 'Lightning';\n  return updatePlayer(addLog(st, '希特隆的機智：全體【雷】寶可夢各恢復 60 HP', idx), idx, p => ({\n"
  ],
  [
   "  const dIdx = (1 - aIdx) as 0 | 1;\n  if (!fieldPokemonHasType(state, dIdx, state.players[dIdx].active, pool, 'Dragon')) return state;   // ⭐v6.702\n  return statusPost('paralyzed')(state, aIdx, pool);\n",
   "  const dIdx = (1 - aIdx) as 0 | 1;\n  const defCard = state.players[dIdx].active ? pool.get(state.players[dIdx].active!.cardId) : null;\n  if (defCard?.pokemonType !== 'Dragon') return state;\n  return statusPost('paralyzed')(state, aIdx, pool);\n"
  ],
  [
   "  holderInst?: CardInstance,\n  // ⭐v6.702：攻擊方此刻的場上有效屬性（多重屬性特性），由 collectPassiveAttackBonuses 一律傳入。\n  //   卡面「自己的【X】寶可夢使用的招式」型條目一律讀它，不可讀 attackerCard.pokemonType。\n  attackerTypes?: string[],\n) => number>([\n",
   "  holderInst?: CardInstance,\n) => number>([\n"
  ],
  [
   "  //   對對手的戰鬥寶可夢造成的傷害『+30』點。」(MC Stage2 180HP)\n  //   ⭐v6.702「自己的【鬥】寶可夢」＝攻擊方場上有效屬性（第 7 參數由中央 collectPassiveAttackBonuses 傳入）\n  ['力之鹽', (att, _d, _s, _a, _p, _h, atkTypes) => (atkTypes ?? (att.pokemonType ? [att.pokemonType] : [])).includes('Fighting') ? 30 : 0],\n  // 君主蛇ex｜皇家聲援 — 「只要這隻寶可夢在場上，自己的寶可夢使用的招式，\n",
   "  //   對對手的戰鬥寶可夢造成的傷害『+30』點。」(MC Stage2 180HP)\n  ['力之鹽', (att) => att.pokemonType === 'Fighting' ? 30 : 0],\n  // 君主蛇ex｜皇家聲援 — 「只要這隻寶可夢在場上，自己的寶可夢使用的招式，\n"
  ],
  [
   "      if (!c) continue;\n      if (isMegaExCard(c) && fieldPokemonHasType(state, aIdx, inst, pool, 'Darkness')) {   // ⭐v6.702\n        return 120;\n",
   "      if (!c) continue;\n      if (isMegaExCard(c) && c.pokemonType === 'Darkness') {\n        return 120;\n"
  ],
  [
   "  const processedNoStack = new Set<string>();\n  // ⭐v6.702 攻擊方場上有效屬性只算一次，傳給每個條目\n  const attackerTypes = getAttackerEffectiveTypes(state, aIdx, attackerInst, attackerCard, pool);\n  for (const inst of attAll) {\n",
   "  const processedNoStack = new Set<string>();\n  for (const inst of attAll) {\n"
  ],
  [
   "      if (PASSIVE_ATTACK_NO_STACK.has(ab.name) && processedNoStack.has(ab.name)) continue;\n      const bonus = fn(attackerCard, defenderCard, state, aIdx, pool, inst, attackerTypes);\n      if (bonus > 0) {\n",
   "      if (PASSIVE_ATTACK_NO_STACK.has(ab.name) && processedNoStack.has(ab.name)) continue;\n      const bonus = fn(attackerCard, defenderCard, state, aIdx, pool, inst);\n      if (bonus > 0) {\n"
  ],
  [
   "  /** 卡面的「〈X〉」：自己**戰鬥場**那一隻要符合什麼條件才觸發。 */\n  activeQualifies: (activeCard: Card, ctx: { state: GameState; ownerIdx: 0 | 1; inst: CardInstance; pool: Map<string, Card> }) => boolean;\n  /** 卡面逐字（守衛 scripts/test-v6352-field-wide-retaliation.mjs C2 會拿它跟 static/cards 對拍）。 */\n",
   "  /** 卡面的「〈X〉」：自己**戰鬥場**那一隻要符合什麼條件才觸發。 */\n  activeQualifies: (activeCard: Card) => boolean;\n  /** 卡面逐字（守衛 scripts/test-v6352-field-wide-retaliation.mjs C2 會拿它跟 static/cards 對拍）。 */\n"
  ],
  [
   "    counters: 1,\n    // ⭐v6.702「自己戰鬥場的【惡】寶可夢」＝場上有效屬性\n    activeQualifies: (c, x) => hasEffectivePokemonType(x.state, x.ownerIdx, x.inst, c, x.pool, 'Darkness'),\n    face: '只要這隻寶可夢在場上，自己戰鬥場的【惡】寶可夢受到對手的寶可夢招式的傷害時，在使用招式的寶可夢身上放置1個傷害指示物。',\n",
   "    counters: 1,\n    activeQualifies: (c) => c.pokemonType === 'Darkness',\n    face: '只要這隻寶可夢在場上，自己戰鬥場的【惡】寶可夢受到對手的寶可夢招式的傷害時，在使用招式的寶可夢身上放置1個傷害指示物。',\n"
  ],
  [
   "    const defCard = pool.get(def.cardId);\n    if (!defCard || !spec.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: def, pool })) return state;\n    return placeFieldWideRetaliationCounters(state, dIdx, pool, spec);\n",
   "    const defCard = pool.get(def.cardId);\n    if (!defCard || !spec.activeQualifies(defCard)) return state;\n    return placeFieldWideRetaliationCounters(state, dIdx, pool, spec);\n"
  ],
  [
   "  for (const spec of FIELD_WIDE_RETALIATION) {\n    if (!spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool })) continue;\n    const holderIids = new Set<string>();\n",
   "  for (const spec of FIELD_WIDE_RETALIATION) {\n    if (!spec.activeQualifies(daCard)) continue;\n    const holderIids = new Set<string>();\n"
  ],
  [
   "    for (const sp of FIELD_WIDE_RETALIATION) {\n      if (!sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool })) continue;\n      if (state.players[dIdx].bench.some((b) => {\n",
   "    for (const sp of FIELD_WIDE_RETALIATION) {\n      if (!sp.activeQualifies(defCard)) continue;\n      if (state.players[dIdx].bench.some((b) => {\n"
  ],
  [
   "  return (state, aIdx, pool) => {\n    const has = state.players[aIdx].bench.some(b => fieldPokemonHasType(state, aIdx, b, pool, ptype));   // ⭐v6.702\n    if (has) {\n",
   "  return (state, aIdx, pool) => {\n    const has = state.players[aIdx].bench.some(b => pool.get(b.cardId)?.pokemonType === ptype);\n    if (has) {\n"
  ],
  [
   "  const d = state.players[dIdx];\n  const has = [d.active, ...d.bench].some(c => c && fieldPokemonHasType(state, dIdx, c, pool, 'Water'));   // ⭐v6.702\n  if (has) {\n",
   "  const d = state.players[dIdx];\n  const has = [d.active, ...d.bench].some(c => c && pool.get(c.cardId)?.pokemonType === 'Water');\n  if (has) {\n"
  ],
  [
   "      && isAbilityHolderEffective(s0, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    // ⭐v6.702【水】寶可夢＝中央有效屬性。此時已離場：中央特性判定不檢查實體在不在場上（找不到位置視為備戰），\n    //   所以仍以昏厥當下的有效屬性判定（審查 P3-3 實測；同步之軀讀的是自己備戰區，離場不影響）。\n    if (getEffectivePokemonTypes(s0, dIdx, koInst, _dcCard, pool).includes('Water')\n        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(s0, dIdx, _dcCard, pool, koInst))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n",
   "      && isAbilityHolderEffective(s0, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    if (_dcCard?.pokemonType === 'Water' && (_dcSelfDiver || canRelicanthDiverCatchTrigger(s0, dIdx, _dcCard, pool))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n"
  ],
  [
   "  // ── 力量蛋白飲（本回合自己【鬥】寶可夢對對手戰鬥位 +30，累加）─────────────\n  if (attacker.damageBoostFightingThisTurn && fieldPokemonHasType(state, aIdx, attacker.active, pool, 'Fighting')) {   // ⭐v6.702\n    const b = attacker.damageBoostFightingThisTurn; d += b;\n",
   "  // ── 力量蛋白飲（本回合自己【鬥】寶可夢對對手戰鬥位 +30，累加）─────────────\n  if (aCard.pokemonType === 'Fighting' && attacker.damageBoostFightingThisTurn) {\n    const b = attacker.damageBoostFightingThisTurn; d += b;\n"
  ],
  [
   "// 共同 helper：攻擊後自己切換（備戰選 1 → 與出場互換）\nexport function selfSwapPost(label: string, benchType?: EnergyType): AttackPostFn {\n  // ⭐v6.702（審查 P2-1）：卡面「與備戰區的【X】寶可夢互換」（鍬農炮蟲｜伏特替換）⇒ benchType 限定候選；\n  //   屬性一律走場上有效屬性（fieldPokemonHasType）。候選以 params.validIids 宣告：UI（fieldPickerBaseCandidates）、\n  //   AI 與引擎的中央消毒閘 sanitizeSelectedIids 都以它為準 ⇒ 送不在清單內的 iid 會被濾掉。\n  return (state, aIdx, pool) => {\n    const player = state.players[aIdx];\n",
   "// 共同 helper：攻擊後自己切換（備戰選 1 → 與出場互換）\nexport function selfSwapPost(label: string): AttackPostFn {\n  return (state, aIdx, _pool) => {\n    const player = state.players[aIdx];\n"
  ],
  [
   "      return addLog(state, `${label}：備戰區沒有寶可夢，無法切換`, aIdx);\n    }\n    const validIids = benchType\n      ? player.bench.filter(b => fieldPokemonHasType(state, aIdx, b, pool, benchType)).map(b => b.iid)\n      : undefined;\n    if (validIids && validIids.length === 0) {\n      return addLog(state, `${label}：備戰區沒有【${ENERGY_LABEL[benchType!]}】寶可夢，無法互換`, aIdx);\n    }\n",
   "      return addLog(state, `${label}：備戰區沒有寶可夢，無法切換`, aIdx);\n    }\n"
  ],
  [
   "      effectKey: 'do-switch',\n      ...(validIids ? { params: { validIids } } : {}),\n    });\n",
   "      effectKey: 'do-switch',\n    });\n"
  ],
  [
   "regPre('鍬農炮蟲|伏特替換', (state, _aIdx, _pool) => ({ state, damage: 90 }));\nregPost('鍬農炮蟲|伏特替換', selfSwapPost('伏特替換', 'Lightning'));   // ⭐v6.702 卡面「與備戰區的【雷】寶可夢互換」\n\n",
   "regPre('鍬農炮蟲|伏特替換', (state, _aIdx, _pool) => ({ state, damage: 90 }));\nregPost('鍬農炮蟲|伏特替換', selfSwapPost('伏特替換'));\n\n"
  ],
  [
   "    // (3) 場上是否還有雷寶可夢\n    const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => !!c && fieldPokemonHasType(s, aIdx, c, pool, 'Lightning'));   // ⭐v6.702\n    if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n",
   "    // (3) 場上是否還有雷寶可夢\n    const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => {\n      if (!c) return false;\n      return pool.get(c.cardId)?.pokemonType === 'Lightning';\n    });\n    if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n"
  ],
  [
   "  // (3) 場上是否還有雷寶可夢（self KO 後）\n  const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => !!c && fieldPokemonHasType(s, aIdx, c, pool, 'Lightning'));   // ⭐v6.702\n  if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n",
   "  // (3) 場上是否還有雷寶可夢（self KO 後）\n  const hasLightning = [s.players[aIdx].active, ...s.players[aIdx].bench].some(c => {\n    if (!c) return false;\n    return pool.get(c.cardId)?.pokemonType === 'Lightning';\n  });\n  if (!hasLightning) return addLog(s, `${label}：場上無【雷】寶可夢，無法附加`, aIdx);\n"
  ],
  [
   "  inst: CardInstance, card: Card, attackerCard: Card | undefined,\n  /** ⭐v6.702 攻擊方此刻的場上有效屬性（呼叫端用 getAttackerEffectiveTypes 算好傳入）。 */\n  attackerTypes: string[],\n) => number>([\n",
   "  inst: CardInstance, card: Card, attackerCard: Card | undefined,\n) => number>([\n"
  ],
  [
   "  // JSON: 「這隻寶可夢受到對手的【火】或者【水】寶可夢招式的傷害『-30』點。」\n  //   ⭐v6.702「【火】或者【水】寶可夢」＝攻擊方場上有效屬性；多屬性也只算一次（-30 不疊）\n  ['厚脂肪', (_inst, _card, atk, atkTypes) => {\n    if (!atk || atk.supertype !== 'Pokemon') return 0;\n",
   "  // JSON: 「這隻寶可夢受到對手的【火】或者【水】寶可夢招式的傷害『-30』點。」\n  ['厚脂肪', (_inst, _card, atk) => {\n    if (!atk || atk.supertype !== 'Pokemon') return 0;\n"
  ],
  [
   "    if (!atk || atk.supertype !== 'Pokemon') return 0;\n    return (atkTypes.includes('Fire') || atkTypes.includes('Water')) ? 30 : 0;\n  }],\n",
   "    if (!atk || atk.supertype !== 'Pokemon') return 0;\n    const t = atk.pokemonType;\n    return (t === 'Fire' || t === 'Water') ? 30 : 0;\n  }],\n"
  ],
  [
   "// 自己火屬性進化寶可夢使用招式對對手戰鬥場 +10。透過 PASSIVE_ATTACK_BONUS。\nPASSIVE_ATTACK_BONUS.set('勝利聲援', (att, _d, _s, _a, _p, _h, atkTypes) => {\n  if (!(atkTypes ?? (att.pokemonType ? [att.pokemonType] : [])).includes('Fire')) return 0;   // ⭐v6.702\n  if (!att.evolvesFrom) return 0; // 進化寶可夢必有 evolvesFrom\n",
   "// 自己火屬性進化寶可夢使用招式對對手戰鬥場 +10。透過 PASSIVE_ATTACK_BONUS。\nPASSIVE_ATTACK_BONUS.set('勝利聲援', (att) => {\n  if (att.pokemonType !== 'Fire') return 0;\n  if (!att.evolvesFrom) return 0; // 進化寶可夢必有 evolvesFrom\n"
  ],
  [
   "        const field = [...(state.players[aIdx].active ? [state.players[aIdx].active] : []), ...state.players[aIdx].bench];\n        const hasMetalPoke = field.some(c => fieldPokemonHasType(state, aIdx, c, pool, 'Metal'));   // ⭐v6.702\n        if (!hasMetalPoke) continue;\n",
   "        const field = [...(state.players[aIdx].active ? [state.players[aIdx].active] : []), ...state.players[aIdx].bench];\n        const hasMetalPoke = field.some(c => pool.get(c!.cardId)?.pokemonType === 'Metal');\n        if (!hasMetalPoke) continue;\n"
  ]
 ],
 "src/lib/game/effects/_shared.ts": [
  [
   "    // ⭐⭐⭐ v6.250 卡面逐字：「將【基礎】寶可夢（【惡】寶可夢除外）放置於備戰區時」\n    //   —— 兩個條件缺一不可。【基礎】走場上視角中央述詞（含化石）。\n    //   ⭐v6.702【惡】也改走場上有效屬性（放置當下已在備戰區：同步之軀等多重屬性特性要算進去）。\n    if (!isBasicPokemonOnField(c, card)) return c;\n",
   "    // ⭐⭐⭐ v6.250 卡面逐字：「將【基礎】寶可夢（【惡】寶可夢除外）放置於備戰區時」\n    //   —— 兩個條件缺一不可。【基礎】走場上視角中央述詞（含化石），【惡】看印刷屬性。\n    if (!isBasicPokemonOnField(c, card)) return c;\n"
  ],
  [
   "    if (!isBasicPokemonOnField(c, card)) return c;\n    if (effectivePokemonTypesShared(state, idx, c, card, pool).includes('Darkness')) return c;\n    affected.push(card.name);\n",
   "    if (!isBasicPokemonOnField(c, card)) return c;\n    if (card.pokemonType === 'Darkness') return c;\n    affected.push(card.name);\n"
  ]
 ],
 "src/lib/game/effects/cards/items_misc.ts": [
  [
   "  // 只能對戰鬥場的【龍】寶可夢使用，且必須有傷害（PDF §II-C-06）\n  return a.damage > 0 && hasEffectivePokemonType(st, idx, a, pool.get(a.cardId), pool, 'Dragon');   // ⭐v6.702\n});\n",
   "  // 只能對戰鬥場的【龍】寶可夢使用，且必須有傷害（PDF §II-C-06）\n  return a.damage > 0 && pool.get(a.cardId)?.pokemonType === 'Dragon';\n});\n"
  ],
  [
   "  const target = player.active?.iid === iid ? player.active : player.bench.find(c => c.iid === iid);\n  if (!target || !hasEffectivePokemonType(st, idx, target, pool.get(target.cardId), pool, 'Dragon')) {   // ⭐v6.702\n    return addLog(st, '龍之秘藥：選擇的不是【龍】寶可夢，效果失敗', idx);\n",
   "  const target = player.active?.iid === iid ? player.active : player.bench.find(c => c.iid === iid);\n  if (!target || pool.get(target.cardId)?.pokemonType !== 'Dragon') {\n    return addLog(st, '龍之秘藥：選擇的不是【龍】寶可夢，效果失敗', idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/m2_dragon_charizard_batch.ts": [
  [
   " */\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { tryPromptPromoteActive } from '../_shared';\n",
   " */\nimport { tryPromptPromoteActive } from '../_shared';\n"
  ],
  [
   "    const c = pool.get(inst.cardId);\n    return isMegaExCard(c) && fieldPokemonHasType(st, idx, inst, pool, 'Fire');   // ⭐v6.702\n  });\n",
   "    const c = pool.get(inst.cardId);\n    return isMegaExCard(c) && c?.pokemonType === 'Fire';\n  });\n"
  ],
  [
   "  if (energies.length === 0) return rejectAbilityUse(st, '激動渦輪：手牌沒有基本【火】能量', idx);\n  // ⭐v6.702 判例 §17.44.F：備戰的狠辣椒ex（雙重屬性）可以接受 ⇒ 場上有效屬性\n  const targets = p.bench.filter(b => fieldPokemonHasType(st, idx, b, pool, 'Fire'));\n  if (targets.length === 0) return rejectAbilityUse(st, '激動渦輪：備戰區沒有【火】寶可夢', idx);\n",
   "  if (energies.length === 0) return rejectAbilityUse(st, '激動渦輪：手牌沒有基本【火】能量', idx);\n  const targets = p.bench.filter(b => pool.get(b.cardId)?.pokemonType === 'Fire');\n  if (targets.length === 0) return rejectAbilityUse(st, '激動渦輪：備戰區沒有【火】寶可夢', idx);\n"
  ],
  [
   "  const tCard = pool.get(target.cardId);\n  if (!isBasicEnergyOf(eCard, 'Fire', '【火】') || !tCard || !fieldPokemonHasType(st, idx, target, pool, 'Fire')) return st;   // ⭐v6.702\n  const s = addLog(st, `激動渦輪：將基本【火】能量附於 ${tCard.name}`, idx);\n",
   "  const tCard = pool.get(target.cardId);\n  if (!isBasicEnergyOf(eCard, 'Fire', '【火】') || tCard?.pokemonType !== 'Fire') return st;\n  const s = addLog(st, `激動渦輪：將基本【火】能量附於 ${tCard.name}`, idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/m5_preview.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { attackEnergySurplus } from '../../engine';   // ⭐v6.530「比所需能量多 N 個」唯一判準\n",
   "\nimport { attackEnergySurplus } from '../../engine';   // ⭐v6.530「比所需能量多 N 個」唯一判準\n"
  ],
  [
   "    if (!act) continue;\n    if (fieldPokemonHasType(st, side, act, pool, 'Darkness')) continue;   // 卡面排除【惡】（⭐v6.702 場上有效屬性）\n    if (act.status === 'confused' || act.secondaryStatus === 'confused'\n",
   "    if (!act) continue;\n    if (pool.get(act.cardId)?.pokemonType === 'Darkness') continue;   // 卡面排除【惡】\n    if (act.status === 'confused' || act.secondaryStatus === 'confused'\n"
  ],
  [
   "    // 卡面排除條件：惡屬性寶可夢\n    if (fieldPokemonHasType(s, side, player.active, pool, 'Darkness')) {   // ⭐v6.702\n      s = addLog(s, `暗黑鈴：${name} 是【惡】屬性寶可夢，免疫【混亂】效果`, idx);\n",
   "    // 卡面排除條件：惡屬性寶可夢\n    if (card?.pokemonType === 'Darkness') {\n      s = addLog(s, `暗黑鈴：${name} 是【惡】屬性寶可夢，免疫【混亂】效果`, idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/m6_wave14.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { regAByName, regR, addLog, updatePlayer, withPending, deckWithCardsToBottom, rejectAbilityUse, splitGroupedPick } from '../_shared';\n",
   "\nimport { regAByName, regR, addLog, updatePlayer, withPending, deckWithCardsToBottom, rejectAbilityUse, splitGroupedPick } from '../_shared';\n"
  ],
  [
   "  const dragons = [...(p.active ? [p.active] : []), ...p.bench]\n    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Dragon'));   // ⭐v6.702\n  if (dragons.length === 0) return rejectAbilityUse(st, '鱗片律動：場上沒有【龍】寶可夢', idx);\n",
   "  const dragons = [...(p.active ? [p.active] : []), ...p.bench]\n    .filter(c => pool.get(c.cardId)?.pokemonType === 'Dragon');\n  if (dragons.length === 0) return rejectAbilityUse(st, '鱗片律動：場上沒有【龍】寶可夢', idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/mega_decks.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport type { CardInstance, PlayerState, GameState } from '../../types';\n",
   "\nimport type { CardInstance, PlayerState, GameState } from '../../types';\n"
  ],
  [
   "  const hasMetalPoke = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .some(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702\n  return hasMetalEnergy && hasMetalPoke;\n",
   "  const hasMetalPoke = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .some(c => pool.get(c.cardId)?.pokemonType === 'Metal');\n  return hasMetalEnergy && hasMetalPoke;\n"
  ],
  [
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702\n  if (metalPokes.length === 0) {\n",
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => pool.get(c.cardId)?.pokemonType === 'Metal');\n  if (metalPokes.length === 0) {\n"
  ],
  [
   "  const tCard = pool.get(target.cardId);\n  if (!tCard || !fieldPokemonHasType(st, idx, target, pool, 'Metal')) {   // ⭐v6.702\n    return addLog(st, '吉普索：目標非【鋼】寶可夢，取消附加', idx);\n",
   "  const tCard = pool.get(target.cardId);\n  if (tCard?.pokemonType !== 'Metal') {\n    return addLog(st, '吉普索：目標非【鋼】寶可夢，取消附加', idx);\n"
  ],
  [
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702\n  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢', idx);\n",
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => pool.get(c.cardId)?.pokemonType === 'Metal');\n  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢', idx);\n"
  ],
  [
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => fieldPokemonHasType(st, idx, c, pool, 'Metal'));   // ⭐v6.702\n  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢，能量留在棄牌區', idx);\n",
   "  const metalPokes = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench]\n    .filter(c => pool.get(c.cardId)?.pokemonType === 'Metal');\n  if (metalPokes.length === 0) return addLog(st, '合金建造：場上無【鋼】寶可夢，能量留在棄牌區', idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/six_decks.ts": [
  [
   " */\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { applyStatusToActive } from '../../effects';   // ⭐v6.529 中毒寫入走中央（三槽／變體）\n",
   " */\nimport { applyStatusToActive } from '../../effects';   // ⭐v6.529 中毒寫入走中央（三槽／變體）\n"
  ],
  [
   "  // v5.184：詛咒根擋手牌附能 — filter 受詛咒根影響的【鬥】寶可夢\n  const fightPokes = allMy.filter(c => fieldPokemonHasType(st, idx, c, pool, 'Fighting') && !c.cantAttachEnergyThisTurn);   // ⭐v6.702\n  if (fightPokes.length === 0) return rejectAbilityUse(st, '岩石武裝：場上無可附能的【鬥】寶可夢', idx);\n",
   "  // v5.184：詛咒根擋手牌附能 — filter 受詛咒根影響的【鬥】寶可夢\n  const fightPokes = allMy.filter(c => pool.get(c.cardId)?.pokemonType === 'Fighting' && !c.cantAttachEnergyThisTurn);\n  if (fightPokes.length === 0) return rejectAbilityUse(st, '岩石武裝：場上無可附能的【鬥】寶可夢', idx);\n"
  ],
  [
   "  const allowed = allMy\n    .filter(c => fieldPokemonHasType(state, aIdx, c, pool, 'Fighting') && !c.cantAttachEnergyThisTurn)   // ⭐v6.702\n    .map(c => c.iid);\n",
   "  const allowed = allMy\n    .filter(c => pool.get(c.cardId)?.pokemonType === 'Fighting' && !c.cantAttachEnergyThisTurn)\n    .map(c => c.iid);\n"
  ],
  [
   "  const hasDarkBench = st.players[idx].bench.some(b => {\n    return fieldPokemonHasType(st, idx, b, pool, 'Darkness');   // ⭐v6.702\n  });\n",
   "  const hasDarkBench = st.players[idx].bench.some(b => {\n    const card = pool.get(b.cardId);\n    return card?.pokemonType === 'Darkness';\n  });\n"
  ],
  [
   "  }\n  const darkBenchIids = p.bench.filter(b => fieldPokemonHasType(state, aIdx, b, pool, 'Darkness')).map(b => b.iid);   // ⭐v6.702\n  return withPending(state, {\n",
   "  }\n  const darkBenchIids = p.bench.filter(b => pool.get(b.cardId)?.pokemonType === 'Darkness').map(b => b.iid);\n  return withPending(state, {\n"
  ],
  [
   "  const p = state.players[aIdx];\n  const allowed = p.bench.filter(b => fieldPokemonHasType(state, aIdx, b, pool, 'Darkness')).map(b => b.iid);   // ⭐v6.702\n  const r = attachEnergyFromZoneToOwnPokemon(\n",
   "  const p = state.players[aIdx];\n  const allowed = p.bench.filter(b => pool.get(b.cardId)?.pokemonType === 'Darkness').map(b => b.iid);\n  const r = attachEnergyFromZoneToOwnPokemon(\n"
  ],
  [
   "  const allMy = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n  return allMy.some(pk => fieldPokemonHasType(st, idx, pk, pool, 'Darkness'));   // ⭐v6.702\n});\n",
   "  const allMy = [...(st.players[idx].active ? [st.players[idx].active!] : []), ...st.players[idx].bench];\n  return allMy.some(pk => pool.get(pk.cardId)?.pokemonType === 'Darkness');\n});\n"
  ],
  [
   "  const allMy = [...(p.active ? [p.active] : []), ...p.bench];\n  const darkPokeIids = allMy.filter(c => fieldPokemonHasType(st, idx, c, pool, 'Darkness')).map(c => c.iid);   // ⭐v6.702\n  const maxPoke = Math.min(2, darkPokeIids.length);\n",
   "  const allMy = [...(p.active ? [p.active] : []), ...p.bench];\n  const darkPokeIids = allMy.filter(c => pool.get(c.cardId)?.pokemonType === 'Darkness').map(c => c.iid);\n  const maxPoke = Math.min(2, darkPokeIids.length);\n"
  ]
 ],
 "src/lib/game/effects/cards/v2354_j_mark_batch.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { bigWingUsable } from '../../usable-gates'; // ⭐v6.528\n",
   "\nimport { bigWingUsable } from '../../usable-gates'; // ⭐v6.528\n"
  ],
  [
   "    ...p.bench,\n  ].filter(inst => fieldPokemonHasType(state, aIdx, inst, pool, 'Lightning'));   // ⭐v6.702\n\n",
   "    ...p.bench,\n  ].filter(inst => pool.get(inst.cardId)?.pokemonType === 'Lightning');\n\n"
  ]
 ],
 "src/lib/game/effects/cards/v2590_i_wave9_misc3.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\n",
   "\nimport { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\n"
  ],
  [
   "import { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\nimport type { CardInstance, GameState, PlayerState } from '../../types';\nimport type { Card } from '$lib/cards/types';\n",
   "import { applyHandAttachReactions } from './v3000_g3_wave2';   // ⭐v6.540 從手牌附能反應的唯一入口\nimport type { CardInstance, PlayerState } from '../../types';\nimport type { Card } from '$lib/cards/types';\n"
  ],
  [
   "  base: number, bonus: number,\n  predicate: (defCard: { name: string; subtype?: string; stage?: string; pokemonType?: string } | undefined,\n    ctx: { state: GameState; dIdx: 0 | 1; def: CardInstance | null; pool: Map<string, Card> }) => boolean,\n  conditionDesc: string, label: string,\n",
   "  base: number, bonus: number,\n  predicate: (defCard: { name: string; subtype?: string; stage?: string; pokemonType?: string } | undefined) => boolean,\n  conditionDesc: string, label: string,\n"
  ],
  [
   "    const defCard = def ? pool.get(def.cardId) : undefined;\n    const cond = predicate(defCard, { state, dIdx, def, pool });\n    const dmg = cond ? base + bonus : base;\n",
   "    const defCard = def ? pool.get(def.cardId) : undefined;\n    const cond = predicate(defCard);\n    const dmg = cond ? base + bonus : base;\n"
  ],
  [
   "regPre('風速狗|懲治獠牙', defConditionPre(100, 100,\n  // ⭐v6.702「若對手的戰鬥寶可夢為【惡】寶可夢」＝場上有效屬性（進階手冊 D-07 舉例即此招）\n  (_c, x) => fieldPokemonHasType(x.state, x.dIdx, x.def, x.pool, 'Darkness'),\n  '【惡】寶可夢', '懲治獠牙',\n",
   "regPre('風速狗|懲治獠牙', defConditionPre(100, 100,\n  (c) => c?.pokemonType === 'Darkness',\n  '【惡】寶可夢', '懲治獠牙',\n"
  ]
 ],
 "src/lib/game/effects/cards/v2630_i_wave13_misc6.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\n",
   "\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\n"
  ],
  [
   "  for (const b of player.bench) {\n    if (fieldPokemonHasType(state, aIdx, b, pool, 'Fighting')) {   // ⭐v6.702\n      counters += damageCounterCount(b);\n",
   "  for (const b of player.bench) {\n    const card = pool.get(b.cardId);\n    if (card?.pokemonType === 'Fighting') {\n      counters += damageCounterCount(b);\n"
  ],
  [
   "  for (const pk of all) {\n    if (fieldPokemonHasType(state, aIdx, pk, pool, 'Darkness')) darkCount++;   // ⭐v6.702\n  }\n",
   "  for (const pk of all) {\n    if (pool.get(pk.cardId)?.pokemonType === 'Darkness') darkCount++;\n  }\n"
  ]
 ],
 "src/lib/game/effects/cards/v2650_i_wave15_misc8.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { isRocketTeamPokemonCard } from '../_shared';   // ⭐v6.546「火箭隊的寶可夢」唯一判準\n",
   "\nimport { isRocketTeamPokemonCard } from '../_shared';   // ⭐v6.546「火箭隊的寶可夢」唯一判準\n"
  ],
  [
   "      if (c.iid === prevBaseIid) return false;\n      return fieldPokemonHasType(s, aIdx, c, pool, 'Darkness');   // ⭐v6.702\n    })\n",
   "      if (c.iid === prevBaseIid) return false;\n      const card = pool.get(c.cardId);\n      return card?.pokemonType === 'Darkness';\n    })\n"
  ]
 ],
 "src/lib/game/effects/cards/v2660_i_wave16_misc9.ts": [
  [
   "\nimport { fieldPokemonHasType } from '../../effects';  // ⭐v6.702 場上寶可夢屬性一律走中央有效屬性（多重屬性特性）\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\n",
   "\nimport { dealAttackDamageToOppTargets } from '../../effects'; // ⭐v6.536 多目標對手側中央迴圈\n"
  ],
  [
   "  // v5.848：卡面「附於自己的【龍】寶可夢」→ 多隻龍時玩家選(原簡化只附戰鬥場)。基本火能量互換,取第一張(合法)。\n  const dragons = [...(p.active ? [p.active] : []), ...p.bench].filter(c => fieldPokemonHasType(state, aIdx, c, pool, 'Dragon'));   // ⭐v6.702\n  if (dragons.length === 0) return addLog(state, '龍之猛暴：場上無【龍】寶可夢，能量不附加', aIdx);\n",
   "  // v5.848：卡面「附於自己的【龍】寶可夢」→ 多隻龍時玩家選(原簡化只附戰鬥場)。基本火能量互換,取第一張(合法)。\n  const dragons = [...(p.active ? [p.active] : []), ...p.bench].filter(c => pool.get(c.cardId)?.pokemonType === 'Dragon');\n  if (dragons.length === 0) return addLog(state, '龍之猛暴：場上無【龍】寶可夢，能量不附加', aIdx);\n"
  ]
 ],
 "src/lib/game/effects/cards/v2995_g4_wave1.ts": [
  [
   "  healOneOwnPokemonPending } from '../_shared';   // ⭐v6.348 治癒類中央出口\nimport { flipCoinsWithLog, applyStatusToOppActive, energyProvidesType, fieldPokemonHasType } from '../../effects'; // v5.702 host-aware 草能量述詞\nimport type { Card } from '$lib/cards/types';\n",
   "  healOneOwnPokemonPending } from '../_shared';   // ⭐v6.348 治癒類中央出口\nimport { flipCoinsWithLog, applyStatusToOppActive, energyProvidesType } from '../../effects'; // v5.702 host-aware 草能量述詞\nimport type { Card } from '$lib/cards/types';\n"
  ],
  [
   "function hasMegaExOfType(\n  state: GameState, idx: 0 | 1,\n  pool: Map<string, Card>,\n",
   "function hasMegaExOfType(\n  player: PlayerState,\n  pool: Map<string, Card>,\n"
  ],
  [
   "): boolean {\n  const player = state.players[idx];\n  const all: CardInstance[] = [...(player.active ? [player.active] : []), ...player.bench];\n",
   "): boolean {\n  const all: CardInstance[] = [...(player.active ? [player.active] : []), ...player.bench];\n"
  ],
  [
   "    if (!card) return false;\n    return isMegaExCard(card) && fieldPokemonHasType(state, idx, c, pool, type);   // ⭐v6.702 場上有效屬性\n  });\n",
   "    if (!card) return false;\n    return isMegaExCard(card) && card.pokemonType === type;\n  });\n"
  ],
  [
   "  const p = st.players[idx];\n  if (!hasMegaExOfType(st, idx, pool, 'Grass')) {\n    return rejectAbilityUse(st, '激動治癒：場上沒有【草】屬性的超級進化【ex】', idx);\n",
   "  const p = st.players[idx];\n  if (!hasMegaExOfType(p, pool, 'Grass')) {\n    return rejectAbilityUse(st, '激動治癒：場上沒有【草】屬性的超級進化【ex】', idx);\n"
  ]
 ],
 "src/lib/game/effects/cards/v2999_g3_wave1.ts": [
  [
   "import { damageCounterCount } from '../_shared'; // ⭐v6.399 指示物個數：全站唯一一份判準\nimport { effectivePokemonTypesShared } from '../_shared'; // ⭐v6.702 場上有效屬性（注入中央述詞）\nimport { isAbilityHolderEffective } from './v3001_g3_wave3';\n",
   "import { damageCounterCount } from '../_shared'; // ⭐v6.399 指示物個數：全站唯一一份判準\nimport { isAbilityHolderEffective } from './v3001_g3_wave3';\n"
  ],
  [
   "  pool: Map<string, Card> | undefined,\n  /** ⭐v6.702 受傷者的場上實體：「【無】屬性」走場上有效屬性（化石／同步之軀）。缺席時退回印刷屬性。 */\n  victimInst?: CardInstance | null,\n): number {\n",
   "  pool: Map<string, Card> | undefined,\n): number {\n"
  ],
  [
   "  // 受惠 gate：受傷者必須是【無】基礎寶可夢\n  const isColorless = effectivePokemonTypesShared(state, defenderIdx, victimInst, victimCard, pool).includes('Colorless');\n  const isBasic = !victimCard.evolvesFrom && victimCard.stage !== 'Stage1' && victimCard.stage !== 'Stage2';\n",
   "  // 受惠 gate：受傷者必須是【無】基礎寶可夢\n  const isColorless = victimCard.pokemonType === 'Colorless';\n  const isBasic = !victimCard.evolvesFrom && victimCard.stage !== 'Stage1' && victimCard.stage !== 'Stage2';\n"
  ],
  [
   "  // 裙兒小姐｜大晴天 — 自方【草】/【火】寶可夢 +20\n  //   ⭐v6.702「自方【草】/【火】寶可夢」＝攻擊方場上有效屬性；多屬性也只 +20 一次\n  PASSIVE_ATTACK_BONUS.set('大晴天', (att, _d, _s, _a, _p, _h, atkTypes) => {\n    const t = atkTypes ?? (att.pokemonType ? [att.pokemonType] : []);\n    return (t.includes('Grass') || t.includes('Fire')) ? 20 : 0;\n  });\n",
   "  // 裙兒小姐｜大晴天 — 自方【草】/【火】寶可夢 +20\n  PASSIVE_ATTACK_BONUS.set('大晴天', (att) => {\n    return (att.pokemonType === 'Grass' || att.pokemonType === 'Fire') ? 20 : 0;\n  });\n"
  ]
 ],
 "src/lib/game/effects/cards/v3000_g3_wave2.ts": [
  [
   "import { isBasicEnergyOfType } from '../../selection-filter'; // v6.210：基本能量屬性判定收斂中央述詞（leaf，Check O 安全）\nimport { effectivePokemonTypesShared } from '../_shared'; // ⭐v6.702 場上有效屬性\n\n",
   "import { isBasicEnergyOfType } from '../../selection-filter'; // v6.210：基本能量屬性判定收斂中央述詞（leaf，Check O 安全）\n\n"
  ],
  [
   "  pool: Map<string, Card> | undefined,\n  /** ⭐v6.702 昏厥那隻的實體：「【水】寶可夢」走場上有效屬性。\n   *   已離場時：中央 hasEffectiveAbilityByInst 不檢查實體是否還在場上（找不到位置視為備戰），\n   *   所以照樣以「昏厥當下最後的有效屬性」判定（審查 v6.702 P3-3 實測）。 */\n  koInst?: CardInstance | null,\n): boolean {\n",
   "  pool: Map<string, Card> | undefined,\n): boolean {\n"
  ],
  [
   "  // defender 必須是【水】寶可夢\n  if (!effectivePokemonTypesShared(state, defenderIdx, koInst, defenderCard, pool).includes('Water')) return false;\n  return hasAbilityOnSide(state, defenderIdx, pool, '潛者捕捉');\n",
   "  // defender 必須是【水】寶可夢\n  if (defenderCard.pokemonType !== 'Water') return false;\n  return hasAbilityOnSide(state, defenderIdx, pool, '潛者捕捉');\n"
  ]
 ],
 "src/lib/game/engine.ts": [
  [
   "): CardInstance[] {\n  if (!canRelicanthDiverCatchTrigger(state, ownerIdx, koCard, pool, koInst)) return [];\n  return koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));\n",
   "): CardInstance[] {\n  if (!canRelicanthDiverCatchTrigger(state, ownerIdx, koCard, pool)) return [];\n  return koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));\n"
  ],
  [
   "  let nonWaterEnergyAttached: CardInstance[] = updatedActive.energyAttached;\n  if (canRelicanthDiverCatchTrigger(newState, dIdx, defenderCard, pool, defenderState.active)) {\n    waterEnergyToHand = updatedActive.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));\n",
   "  let nonWaterEnergyAttached: CardInstance[] = updatedActive.energyAttached;\n  if (canRelicanthDiverCatchTrigger(newState, dIdx, defenderCard, pool)) {\n    waterEnergyToHand = updatedActive.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool));\n"
  ],
  [
   "        const jungle = poisonBoard.activeStadium && pool.get(poisonBoard.activeStadium.cardId)?.name === '危險密林'\n          && !fieldPokemonHasType(poisonBoard, tIdx, inst, pool, 'Darkness') ? 20 : 0;   // ⭐v6.702 場上有效屬性\n        return (inst.poisonDamagePerCheckup ?? 10) + jungle\n",
   "        const jungle = poisonBoard.activeStadium && pool.get(poisonBoard.activeStadium.cardId)?.name === '危險密林'\n          && pool.get(inst.cardId)?.pokemonType !== 'Darkness' ? 20 : 0;\n        return (inst.poisonDamagePerCheckup ?? 10) + jungle\n"
  ],
  [
   "      const player = newState.players[aIdx];\n      // ⭐v6.702 衝浪海灘：戰鬥場／備戰都是場上寶可夢 ⇒ 有效屬性（多重屬性特性）\n      if (!player.active || !fieldPokemonHasType(newState, aIdx, player.active, pool, 'Water')) {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n",
   "      const player = newState.players[aIdx];\n      const activeCard = player.active ? pool.get(player.active.cardId) : null;\n      if (!player.active || activeCard?.pokemonType !== 'Water') {\n        const revert: [boolean, boolean] = [used[0], used[1]];\n"
  ],
  [
   "      const waterBenchIids = player.bench\n        .filter(c => fieldPokemonHasType(newState, aIdx, c, pool, 'Water'))\n        .map(c => c.iid);\n",
   "      const waterBenchIids = player.bench\n        .filter(c => pool.get(c.cardId)?.pokemonType === 'Water')\n        .map(c => c.iid);\n"
  ],
  [
   "        // v5.338：皇冠蛋白石「【無】寶可夢除外」— companion 在時，【無】屬攻擊者不擋\n        && !(defender.active.basicImmuneColorlessExcept && fieldPokemonHasType(workingState, aIdx, attacker.active, pool, 'Colorless'))) {   // ⭐v6.702\n      workingState = addLog(workingState,\n",
   "        // v5.338：皇冠蛋白石「【無】寶可夢除外」— companion 在時，【無】屬攻擊者不擋\n        && !(defender.active.basicImmuneColorlessExcept && attackerCard.pokemonType === 'Colorless')) {\n      workingState = addLog(workingState,\n"
  ],
  [
   "        && defender.metalShieldThisTurn\n        && fieldPokemonHasType(state, dIdx, defender.active, pool, 'Metal')) {   // ⭐v6.702\n      const mShieldCnt = defender.metalShieldThisTurn ?? 0; // v5.766：每張鐵之防禦強化 -30 累加\n",
   "        && defender.metalShieldThisTurn\n        && defenderCard.pokemonType === 'Metal') {\n      const mShieldCnt = defender.metalShieldThisTurn ?? 0; // v5.766：每張鐵之防禦強化 -30 累加\n"
  ],
  [
   "        //   不在這裡多寫一行（否則沒附道具也寫「無效」、有道具寫兩次）。\n        // ⭐v6.702（審查追查發現）：v6.527 這一行漏了 PASSIVE_DAMAGE_REDUCE_BY_ATTACKER ⇒ 戰鬥場的白海獅｜厚脂肪\n        //   從 v6.527 起完全不減傷（備戰管線 effects.ts 沒有這個 continue，所以備戰正常）。\n        if (!PASSIVE_DAMAGE_REDUCE.has(ab.name) && !PASSIVE_DAMAGE_REDUCE_COND.has(ab.name)\n            && !PASSIVE_DAMAGE_REDUCE_BY_ATTACKER.has(ab.name)) continue;\n        if (attackerImmunePassiveReduceLog(workingState, dIdx, ab.name, attacker.active, pool, (s) => { workingState = s; })) continue;\n",
   "        //   不在這裡多寫一行（否則沒附道具也寫「無效」、有道具寫兩次）。\n        if (!PASSIVE_DAMAGE_REDUCE.has(ab.name) && !PASSIVE_DAMAGE_REDUCE_COND.has(ab.name)) continue;\n        if (attackerImmunePassiveReduceLog(workingState, dIdx, ab.name, attacker.active, pool, (s) => { workingState = s; })) continue;\n"
  ],
  [
   "        if (atkFn && defender.active) {\n          const reduceN = atkFn(defender.active, defenderCard, attackerCard,\n            getAttackerEffectiveTypes(state, aIdx, attacker.active, attackerCard, pool));   // ⭐v6.702 攻擊方場上有效屬性\n          if (reduceN > 0) {\n",
   "        if (atkFn && defender.active) {\n          const reduceN = atkFn(defender.active, defenderCard, attackerCard);\n          if (reduceN > 0) {\n"
  ],
  [
   "      const stadiumNameMetal = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;\n      if (stadiumNameMetal === '全金屬實驗室' && fieldPokemonHasType(state, dIdx, defender.active, pool, 'Metal')) {   // ⭐v6.702\n        const before = baseDamage;\n",
   "      const stadiumNameMetal = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : null;\n      if (stadiumNameMetal === '全金屬實驗室' && defenderCard.pokemonType === 'Metal') {\n        const before = baseDamage;\n"
  ],
  [
   "    if (!skipDefEffects && baseDamage > 0) {\n      const _cw = curlWallReduce(workingState, dIdx, defenderCard, pool, defender.active);\n      if (_cw > 0) {\n",
   "    if (!skipDefEffects && baseDamage > 0) {\n      const _cw = curlWallReduce(workingState, dIdx, defenderCard, pool);\n      if (_cw > 0) {\n"
  ],
  [
   "    const field = [...(me.active ? [me.active] : []), ...me.bench];\n    return field.some(inst => isMegaExCard(pool.get(inst.cardId)) && fieldPokemonHasType(s, idx, inst, pool, 'Colorless'));   // ⭐v6.702\n  },\n",
   "    const field = [...(me.active ? [me.active] : []), ...me.bench];\n    return field.some(inst => {\n      const c = pool.get(inst.cardId);\n      return isMegaExCard(c) && c?.pokemonType === 'Colorless';\n    });\n  },\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasMetalPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Metal'));   // ⭐v6.702\n        if (!hasMetalPoke) return;\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasMetalPoke = field.some(c => pool.get(c.cardId)?.pokemonType === 'Metal');\n        if (!hasMetalPoke) return;\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasFightPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Fighting'));   // ⭐v6.702\n        if (!hasFightPoke) return;\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasFightPoke = field.some(c => pool.get(c.cardId)?.pokemonType === 'Fighting');\n        if (!hasFightPoke) return;\n"
  ],
  [
   "      if (ab.name === '惡棍衝天') {\n        const hasDarkBench = player.bench.some(b => fieldPokemonHasType(state, undefined, b, pool, 'Darkness'));   // ⭐v6.702\n        if (!hasDarkBench) return;\n",
   "      if (ab.name === '惡棍衝天') {\n        const hasDarkBench = player.bench.some(b => pool.get(b.cardId)?.pokemonType === 'Darkness');\n        if (!hasDarkBench) return;\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasFireMegaEx = field.some(c => isMegaExCard(pool.get(c.cardId)) && fieldPokemonHasType(state, undefined, c, pool, 'Fire'));   // ⭐v6.702\n        if (!hasFireMegaEx) return;\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasFireMegaEx = field.some(c => {\n          const cc = pool.get(c.cardId);\n          return isMegaExCard(cc) && cc?.pokemonType === 'Fire';\n        });\n        if (!hasFireMegaEx) return;\n"
  ],
  [
   "        if (!hasFireEnergy) return;\n        const hasFireBench = player.bench.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Fire'));   // ⭐v6.702\n        if (!hasFireBench) return;\n",
   "        if (!hasFireEnergy) return;\n        const hasFireBench = player.bench.some(c => pool.get(c.cardId)?.pokemonType === 'Fire');\n        if (!hasFireBench) return;\n"
  ],
  [
   "          const cc = pool.get(c.cardId);\n          return fieldPokemonHasType(state, undefined, c, pool, 'Darkness') && cc?.name !== '桃歹郎ex';   // ⭐v6.702\n        });\n",
   "          const cc = pool.get(c.cardId);\n          return cc?.pokemonType === 'Darkness' && cc?.name !== '桃歹郎ex';\n        });\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        if (!field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Lightning'))) return;   // ⭐v6.702\n      }\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        if (!field.some(c => pool.get(c.cardId)?.pokemonType === 'Lightning')) return;\n      }\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasPsyOrMetalPoke = field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Psychic')\n          || fieldPokemonHasType(state, undefined, c, pool, 'Metal'));   // ⭐v6.702\n        if (!hasPsyOrMetalPoke) return;\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasPsyOrMetalPoke = field.some(c => {\n          const t = pool.get(c.cardId)?.pokemonType;\n          return t === 'Psychic' || t === 'Metal';\n        });\n        if (!hasPsyOrMetalPoke) return;\n"
  ],
  [
   "        const allFs = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasGrassMega = allFs.some(c => isMegaExCard(pool.get(c.cardId)) && fieldPokemonHasType(state, undefined, c, pool, 'Grass'));   // ⭐v6.702\n        if (!hasGrassMega) return;\n",
   "        const allFs = [...(player.active ? [player.active] : []), ...player.bench];\n        const hasGrassMega = allFs.some(c => {\n          const cc = pool.get(c.cardId);\n          return isMegaExCard(cc) && cc?.pokemonType === 'Grass';\n        });\n        if (!hasGrassMega) return;\n"
  ],
  [
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        if (!field.some(c => fieldPokemonHasType(state, undefined, c, pool, 'Dragon'))) return;   // ⭐v6.702\n      }\n",
   "        const field = [...(player.active ? [player.active] : []), ...player.bench];\n        if (!field.some(c => pool.get(c.cardId)?.pokemonType === 'Dragon')) return;\n      }\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.702';\n",
   " */\nexport const VERSION = '6.701';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.702\n",
   "6.701\n"
  ]
 ]
};

export function revertV6702IfPresent(path, source) {
  let text = revertV6703IfPresent(path, source);
  const pairs = V6702_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6702 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
