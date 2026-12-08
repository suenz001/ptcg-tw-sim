// 由 v6.702 Git blob 產生並確認完整還原，供歷史守衛使用。
// 對外 changelog 三檔由 test-v6264 依 BASE_SHA 獨立還原。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';

export const V6703_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.703';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n",
   "// v6.160 現行部署版本（純顯示用的對照值，出新版時順手更新即可）。\n//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.702';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n//   回傳 a <= b；任一邊格式不對回 true（＝不警告，寧可少叫也不要亂叫）。\n"
  ]
 ],
 "src/lib/game/effects.ts": [
  [
   "  defenderIdx: 0 | 1,\n  pool: Map<string, Card>,\n  koByAttackDamage: boolean = true,  // v5.506：是否「受到招式傷害」昏厥（效果KO=false）\n  damageGroupBoard?: GameState,\n): { prizes: number; state: GameState; preventPrizeAll?: boolean } {\n  let s = state;\n  if (!koCard) return { prizes: 1, state: s };\n",
   "  defenderIdx: 0 | 1,\n  pool: Map<string, Card>,\n  koByAttackDamage: boolean = true,  // v5.506：是否「受到招式傷害」昏厥（效果KO=false）\n): { prizes: number; state: GameState; preventPrizeAll?: boolean } {\n  let s = state;\n  if (!koCard) return { prizes: 1, state: s };\n"
  ],
  [
   "    // ⭐v6.471：道具／古舊能量／傳說的山頂／影藏 收斂到中央 koDefenderSidePrizeModifiers（張數與 log 同一份資料）。\n    //   順序與 v6.470 相同：道具 → 古舊能量 → 傳說的山頂 → 鬆口氣（被 KO 者自身特性）→ 影藏。\n    const _mods = koDefenderSidePrizeModifiers({\n      boardState: damageGroupBoard ?? s, ancientFlagsState: s, koInst, koCard, defenderIdx, atkCard,\n      takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool,\n    });\n    if (_mods.ancientJustUsed) {\n",
   "    // ⭐v6.471：道具／古舊能量／傳說的山頂／影藏 收斂到中央 koDefenderSidePrizeModifiers（張數與 log 同一份資料）。\n    //   順序與 v6.470 相同：道具 → 古舊能量 → 傳說的山頂 → 鬆口氣（被 KO 者自身特性）→ 影藏。\n    const _mods = koDefenderSidePrizeModifiers({\n      boardState: s, koInst, koCard, defenderIdx, atkCard,\n      takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool,\n    });\n    if (_mods.ancientJustUsed) {\n"
  ],
  [
   "  return out;\n}\n\nfunction fieldWideRetaliationAtHit(state: GameState, dIdx: 0 | 1, inst: CardInstance, card: Card, pool: Map<string, Card>): string[] {\n  return FIELD_WIDE_RETALIATION.filter(spec => spec.activeQualifies(card, { state, ownerIdx: dIdx, inst, pool })).map(spec => spec.ability);\n}\n\n/**\n * ⭐ field-wide 受傷反擊的**唯一**消費出口 —— engine 的 KO／非 KO 兩分支\n * 與 effects.fireDefenderOnDamaged 共 3 處呼叫它。\n",
   "  return out;\n}\n\n/**\n * ⭐ field-wide 受傷反擊的**唯一**消費出口 —— engine 的 KO／非 KO 兩分支\n * 與 effects.fireDefenderOnDamaged 共 3 處呼叫它。\n"
  ],
  [
   " *   以持有者 iid 去重（同一隻同時出現在兩邊只算一次）。理由（站長逐字）：\n *   「備戰那一份傷害先結算 ⇒ 弱丁魚先昏厥離場，但還是要計算他當初留下的特性，\n *     因此還是要在使用招式的寶可夢身上放置3個傷害指示物」\n * 多目標同時受傷由 qualifiedAtHit 帶入同一批傷害的受傷對象條件；其他路徑沿用當下的戰鬥位判定。\n *\n * @param defSnapshot KO 分支專用：此時 state.players[dIdx].active 已被設成 null，\n *                    要用受傷前的快照來判「自己戰鬥場那一隻」符不符合卡面主詞。\n",
   " *   以持有者 iid 去重（同一隻同時出現在兩邊只算一次）。理由（站長逐字）：\n *   「備戰那一份傷害先結算 ⇒ 弱丁魚先昏厥離場，但還是要計算他當初留下的特性，\n *     因此還是要在使用招式的寶可夢身上放置3個傷害指示物」\n * ⚠ 「自己**戰鬥場**的〈X〉受到傷害」那一維**不動** —— 仍看當下（KO 分支則看 defSnapshot）\n *   的戰鬥位符不符合卡面主詞。本版只改「持有者在不在場上」一維。\n *\n * @param defSnapshot KO 分支專用：此時 state.players[dIdx].active 已被設成 null，\n *                    要用受傷前的快照來判「自己戰鬥場那一隻」符不符合卡面主詞。\n"
  ],
  [
   "  dIdx: 0 | 1,\n  pool: Map<string, Card>,\n  defSnapshot?: CardInstance | null,\n  qualifiedAtHit?: readonly string[],\n): GameState {\n  const da = defSnapshot ?? state.players[dIdx].active;\n  if (!da) return state;\n",
   "  dIdx: 0 | 1,\n  pool: Map<string, Card>,\n  defSnapshot?: CardInstance | null,\n): GameState {\n  const da = defSnapshot ?? state.players[dIdx].active;\n  if (!da) return state;\n"
  ],
  [
   "    .filter((h) => declarationHolderStillCounts(state, dIdx, [h.iid]));\n  let s = state;\n  for (const spec of FIELD_WIDE_RETALIATION) {\n    const qualifies = qualifiedAtHit?.includes(spec.ability) ?? spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool });\n    if (!qualifies) continue;\n    const holderIids = new Set<string>();\n    for (const benchInst of s.players[dIdx].bench) {\n      const bc = pool.get(benchInst.cardId);\n",
   "    .filter((h) => declarationHolderStillCounts(state, dIdx, [h.iid]));\n  let s = state;\n  for (const spec of FIELD_WIDE_RETALIATION) {\n    if (!spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool })) continue;\n    const holderIids = new Set<string>();\n    for (const benchInst of s.players[dIdx].bench) {\n      const bc = pool.get(benchInst.cardId);\n"
  ],
  [
   "export function blockedRetaliationNames(\n  state: GameState, dIdx: 0 | 1, defInst: CardInstance | null | undefined, defCard: Card | null | undefined,\n  pool: Map<string, Card>, mode: 'damaged' | 'ko' | 'all',\n  qualifiedAtHit?: readonly string[],\n): string[] {\n  if (!defInst || !defCard) return [];\n  const out: string[] = [];\n",
   "export function blockedRetaliationNames(\n  state: GameState, dIdx: 0 | 1, defInst: CardInstance | null | undefined, defCard: Card | null | undefined,\n  pool: Map<string, Card>, mode: 'damaged' | 'ko' | 'all',\n): string[] {\n  if (!defInst || !defCard) return [];\n  const out: string[] = [];\n"
  ],
  [
   "  }\n  if (mode !== 'ko') {\n    for (const sp of FIELD_WIDE_RETALIATION) {\n      const qualifies = qualifiedAtHit?.includes(sp.ability) ?? sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool });\n      if (!qualifies) continue;\n      if (state.players[dIdx].bench.some((b) => {\n        const bc = pool.get(b.cardId);\n        return !!bc?.abilities?.some((ab) => ab.name === sp.ability)\n",
   "  }\n  if (mode !== 'ko') {\n    for (const sp of FIELD_WIDE_RETALIATION) {\n      if (!sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool })) continue;\n      if (state.players[dIdx].bench.some((b) => {\n        const bc = pool.get(b.cardId);\n        return !!bc?.abilities?.some((ab) => ab.name === sp.ability)\n"
  ],
  [
   "  return { state, damage: 90 };\n});\n\n// M5 與 SV5K 同名招式，卡面分別要求對手為【鋼】或【超】。借招也以選中的版本為準。\nregPre('銅鏡怪|鏡面攻擊', (state, aIdx, pool, _action, sourceAttack) => {\n  const dIdx = (1 - aIdx) as 0 | 1;\n  const def = state.players[dIdx].active;\n  const required = /若對手的戰鬥寶可夢為【(鋼|超)】寶可夢/.exec(sourceAttack?.effect ?? '')?.[1];\n  const type = required === '鋼' ? 'Metal' : required === '超' ? 'Psychic' : null;\n  if (type && fieldPokemonHasType(state, dIdx, def, pool, type)) {\n    return { state: addLog(state, `鏡面攻擊：對手的戰鬥寶可夢為【${required}】 → +30`, aIdx), damage: 40 };\n  }\n  return { state, damage: 10 };\n});\n",
   "  return { state, damage: 90 };\n});\n\n// v5.685：對手戰鬥寶可夢與本身(銅鏡怪)同屬性 → +30。\n//   「銅鏡怪|鏡面攻擊」有兩張不同 LIVE 卡：M5(鋼系,卡面判對手【鋼】)/SV5K(超系,判對手【超】)；\n//   單一 key 無法區分，但兩版判定屬性恰 = 該版銅鏡怪【自身】屬性(鏡面映照) → 用「對手===自身屬性」\n//   統一涵蓋。原寫死【超】→ M5 鋼版誤用【超】判定全錯(打鋼不加、打超反加)。\nregPre('銅鏡怪|鏡面攻擊', (state, aIdx, pool) => {\n  const dIdx = (1 - aIdx) as 0 | 1;\n  const def = state.players[dIdx].active;\n  const defCard = def ? pool.get(def.cardId) : undefined;\n  const selfActive = state.players[aIdx].active;\n  // ⚠ selfType 是「這一版銅鏡怪卡面寫的那個屬性」的代理（M5=【鋼】/ SV5K=【超】），\n  //   銅鏡怪自己沒有屬性變更特性 ⇒ 這一側維持印刷屬性才對。\n  // ⭐ v6.207：卡面「若**對手的戰鬥寶可夢**為【X】寶可夢」＝場上有效屬性（小碎鑽等雙屬性）。\n  const selfType = selfActive ? pool.get(selfActive.cardId)?.pokemonType : undefined;\n  if (selfType && hasEffectivePokemonType(state, dIdx, def, defCard, pool, selfType)) {\n    return { state: addLog(state, '鏡面攻擊：對手與本身同屬性 → +30', aIdx), damage: 40 };\n  }\n  return { state, damage: 10 };\n});\n"
  ],
  [
   "// ─────────────────────────────────────────────────────────────────────────────\nexport function fireDefenderOnDamaged(\n  st: GameState, dIdx: 0 | 1, aIdx: 0 | 1, baseDamage: number, pool: Map<string, Card>,\n  qualifiedAtHit?: readonly string[],\n): GameState {\n  if (baseDamage <= 0) return st;\n  const defActive0 = st.players[dIdx].active;\n",
   "// ─────────────────────────────────────────────────────────────────────────────\nexport function fireDefenderOnDamaged(\n  st: GameState, dIdx: 0 | 1, aIdx: 0 | 1, baseDamage: number, pool: Map<string, Card>,\n): GameState {\n  if (baseDamage <= 0) return st;\n  const defActive0 = st.players[dIdx].active;\n"
  ],
  [
   "  // ⭐v6.427：擋下時留一行紀錄（原本這條路徑完全無聲，玩家看不出反擊為什麼沒發生）\n  if (attackerHasMagicalShine && baseDamage > 0) {\n    const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,\n      blockedRetaliationNames(s, dIdx, defActive0, defCard, pool, 'damaged', qualifiedAtHit));\n    if (_msg) s = addLog(s, _msg, aIdx);\n  }\n  // 4. PASSIVE_ON_DAMAGED（警備濁霧：受傷後從**自己的**牌庫找寶可夢放備戰）\n",
   "  // ⭐v6.427：擋下時留一行紀錄（原本這條路徑完全無聲，玩家看不出反擊為什麼沒發生）\n  if (attackerHasMagicalShine && baseDamage > 0) {\n    const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,\n      blockedRetaliationNames(s, dIdx, defActive0, defCard, pool, 'damaged'));\n    if (_msg) s = addLog(s, _msg, aIdx);\n  }\n  // 4. PASSIVE_ON_DAMAGED（警備濁霧：受傷後從**自己的**牌庫找寶可夢放備戰）\n"
  ],
  [
   "  // 3b. ⭐v6.352 field-wide 受傷反擊（怨恨旋渦／群聚反擊）—— 持有者在**備戰**的那一份。\n  //   光之翼的豁免**留在這裡**（理由見 FIELD_WIDE_RETALIATION 上方註解）。\n  if (!attackerHasMagicalShine) {\n    s = fireFieldWideRetaliation(s, dIdx, pool, undefined, qualifiedAtHit);\n  }\n  // 5. retaliateCountersOnNextHit（還擊斧/等待角擊/殼捲風旋轉）\n  {\n",
   "  // 3b. ⭐v6.352 field-wide 受傷反擊（怨恨旋渦／群聚反擊）—— 持有者在**備戰**的那一份。\n  //   光之翼的豁免**留在這裡**（理由見 FIELD_WIDE_RETALIATION 上方註解）。\n  if (!attackerHasMagicalShine) {\n    s = fireFieldWideRetaliation(s, dIdx, pool);\n  }\n  // 5. retaliateCountersOnNextHit（還擊斧/等待角擊/殼捲風旋轉）\n  {\n"
  ],
  [
   "  // ⭐v6.490：使用招式的寶可夢（攻擊當下的 iid）。昏厥改在招式效果之後結算時，攻擊方可能已被自己的招式換到備戰區\n  //   （急速折返類）⇒ 不可以再用「此刻的戰鬥位」認人。沒給時維持原行為（此刻的戰鬥位）。\n  attackerIid?: string,\n  damageBoard: GameState = state,\n): GameState {\n  // v5.573：收斂「戰鬥位被招式 KO」時的防守方 on-KO 機制——原本只有引擎主管線觸發，\n  //   走中央 helper dealAttackDamageToTarget / inline 傷害 resolver 的招式 KO 戰鬥位時會漏。\n",
   "  // ⭐v6.490：使用招式的寶可夢（攻擊當下的 iid）。昏厥改在招式效果之後結算時，攻擊方可能已被自己的招式換到備戰區\n  //   （急速折返類）⇒ 不可以再用「此刻的戰鬥位」認人。沒給時維持原行為（此刻的戰鬥位）。\n  attackerIid?: string,\n): GameState {\n  // v5.573：收斂「戰鬥位被招式 KO」時的防守方 on-KO 機制——原本只有引擎主管線觸發，\n  //   走中央 helper dealAttackDamageToTarget / inline 傷害 resolver 的招式 KO 戰鬥位時會漏。\n"
  ],
  [
   "    //   自推 location，改用 fireDefenderOnKO 已知的 isActive。\n    //   （另一條 canRelicanthDiverCatchTrigger＝場上還有別隻獵斑魚，早就走 hasAbilityOnSide 有閘。）\n    const _dcSelfDiver = (_dcCard?.abilities?.some(a => a.name === '潛者捕捉') ?? false)\n      && isAbilityHolderEffective(damageBoard, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    // 同時受到招式傷害的寶可夢依傷害發生時的場面認定屬性與特性，回手佇列仍寫入目前狀態。\n    if (getEffectivePokemonTypes(damageBoard, dIdx, koInst, _dcCard, pool).includes('Water')\n        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(damageBoard, dIdx, _dcCard, pool, koInst))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n      if (_dcIds.size > 0) {\n        const _owner = s0.players[dIdx];\n",
   "    //   自推 location，改用 fireDefenderOnKO 已知的 isActive。\n    //   （另一條 canRelicanthDiverCatchTrigger＝場上還有別隻獵斑魚，早就走 hasAbilityOnSide 有閘。）\n    const _dcSelfDiver = (_dcCard?.abilities?.some(a => a.name === '潛者捕捉') ?? false)\n      && isAbilityHolderEffective(s0, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    // ⭐v6.702【水】寶可夢＝中央有效屬性。此時已離場：中央特性判定不檢查實體在不在場上（找不到位置視為備戰），\n    //   所以仍以昏厥當下的有效屬性判定（審查 P3-3 實測；同步之軀讀的是自己備戰區，離場不影響）。\n    if (getEffectivePokemonTypes(s0, dIdx, koInst, _dcCard, pool).includes('Water')\n        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(s0, dIdx, _dcCard, pool, koInst))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n      if (_dcIds.size > 0) {\n        const _owner = s0.players[dIdx];\n"
  ],
  [
   "): GameState {\n  let s = state;\n  if (s.phase === 'game-over') return s;\n  // 同一招同時造成的傷害共用場面。逐隻結算時，先昏厥者仍是這批傷害的屬性來源。\n  const damageGroupBoard = iids.length > 1 && (opts?.kind ?? 'attack-damage') === 'attack-damage' ? state : undefined;\n  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, amount, pool, { kind: 'attack-damage', ...opts, label, damageGroupBoard });\n    // >>> v6536-multi-target-lift\n    if (s.phase === 'game-over') s = liftEndgameForOnKoV6361(s);\n    // <<< v6536-multi-target-lift\n",
   "): GameState {\n  let s = state;\n  if (s.phase === 'game-over') return s;\n  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, amount, pool, { kind: 'attack-damage', ...opts, label });\n    // >>> v6536-multi-target-lift\n    if (s.phase === 'game-over') s = liftEndgameForOnKoV6361(s);\n    // <<< v6536-multi-target-lift\n"
  ],
  [
   "    /** ⭐v6.520：受到這一下傷害時在戰鬥場（之後才被招式效果換到備戰區，例：頭蓋龍｜推倒）。\n     *  卡面「在戰鬥場上受到…傷害而昏厥」的 on-KO 效果看的是受傷當下的位置（官方 Q&A：密勒頓被推倒換到備戰區後昏厥 ⇒ 光子纜線照樣發動）；\n     *  移出場、奇跡之吻等與實際昏厥位置有關的處理仍以此刻位置為準。 */\n    damagedWhileActive?: boolean; damageGroupBoard?: GameState },\n): GameState {\n  const kind = opts.kind ?? 'attack-damage';\n  const label = opts.label;\n",
   "    /** ⭐v6.520：受到這一下傷害時在戰鬥場（之後才被招式效果換到備戰區，例：頭蓋龍｜推倒）。\n     *  卡面「在戰鬥場上受到…傷害而昏厥」的 on-KO 效果看的是受傷當下的位置（官方 Q&A：密勒頓被推倒換到備戰區後昏厥 ⇒ 光子纜線照樣發動）；\n     *  移出場、奇跡之吻等與實際昏厥位置有關的處理仍以此刻位置為準。 */\n    damagedWhileActive?: boolean },\n): GameState {\n  const kind = opts.kind ?? 'attack-damage';\n  const label = opts.label;\n"
  ],
  [
   "  // v5.934 無限之影中央收斂：受【對手】招式【傷害】KO(kind==='attack-damage' && dIdx!==actorIdx) → 本體+進化鏈回手;放指示物(attack-effect)/自傷不觸發\n  const _isk = resolveInfiniteShadowKo(targetNow, pool, kind === 'attack-damage' && dIdx !== actorIdx && !_calmGroundBlocks(st, dIdx, pool), st, dIdx, isActive ? 'active' : 'bench');\n  const ko: CardInstance[] = _isk.toDiscard;\n  const damageBoard = opts.damageGroupBoard ?? st;\n  const _ko = koPrizesAdjusted(st, targetNow, targetCard, actorIdx, dIdx, pool, kind === 'attack-damage', opts.damageGroupBoard);\n  st = _ko.state;\n  const p = _ko.prizes;\n  const players = [...st.players] as [PlayerState, PlayerState];\n",
   "  // v5.934 無限之影中央收斂：受【對手】招式【傷害】KO(kind==='attack-damage' && dIdx!==actorIdx) → 本體+進化鏈回手;放指示物(attack-effect)/自傷不觸發\n  const _isk = resolveInfiniteShadowKo(targetNow, pool, kind === 'attack-damage' && dIdx !== actorIdx && !_calmGroundBlocks(st, dIdx, pool), st, dIdx, isActive ? 'active' : 'bench');\n  const ko: CardInstance[] = _isk.toDiscard;\n  const _ko = koPrizesAdjusted(st, targetNow, targetCard, actorIdx, dIdx, pool, kind === 'attack-damage');\n  st = _ko.state;\n  const p = _ko.prizes;\n  const players = [...st.players] as [PlayerState, PlayerState];\n"
  ],
  [
   "  s = recordOppKO(s, dIdx, targetCard, 'attack', kind === 'attack-damage');\n  // v5.495：被 KO 觸發附加道具 TOOL_ON_KO（沉重接力棒移能量 / 希望護身符抽牌）——\n  //   中央 helper 原漏呼叫，導致狙擊/分配招式 KO 帶接力棒的寶可夢時能量直接消失。\n  s = fireDefenderOnKO(s, dIdx, actorIdx, pool, targetNow, isActive || opts.damagedWhileActive === true, kind === 'attack-damage', _onDamagedFired, opts.attackerIid, damageBoard);   // ⭐v6.520 v6520-ko-damaged-while-active\n  // ⭐v6.535（審查 P1-1 第二段）：on-KO 效果（炸裂針等）寫了終局 ⇒ 原本直接 return、這一下的取獎被吃掉 ⇒ 收回後照常取獎，終局交中央重判\n  if (s.phase === 'game-over' && st.phase !== 'game-over') s = liftEndgameForOnKoV6361(s);\n  if (s.phase === 'game-over') return s;\n",
   "  s = recordOppKO(s, dIdx, targetCard, 'attack', kind === 'attack-damage');\n  // v5.495：被 KO 觸發附加道具 TOOL_ON_KO（沉重接力棒移能量 / 希望護身符抽牌）——\n  //   中央 helper 原漏呼叫，導致狙擊/分配招式 KO 帶接力棒的寶可夢時能量直接消失。\n  s = fireDefenderOnKO(s, dIdx, actorIdx, pool, targetNow, isActive || opts.damagedWhileActive === true, kind === 'attack-damage', _onDamagedFired, opts.attackerIid);   // ⭐v6.520 v6520-ko-damaged-while-active\n  // ⭐v6.535（審查 P1-1 第二段）：on-KO 效果（炸裂針等）寫了終局 ⇒ 原本直接 return、這一下的取獎被吃掉 ⇒ 收回後照常取獎，終局交中央重判\n  if (s.phase === 'game-over' && st.phase !== 'game-over') s = liftEndgameForOnKoV6361(s);\n  if (s.phase === 'game-over') return s;\n"
  ],
  [
   "  //   ⚠ 與 `noWeakness` 是兩件事：弱點・抵抗力不是「身上的附加效果」，engine 也分開兩個旗標。\n  opts?: { kind?: DamageKind; label?: string; noWeakness?: boolean; skipDefEffects?: boolean;\n    /** ⭐v6.549：招式進行中把目標打到 HP 0 時不當場昏厥，招式結束後才判（官方 L2198；目前只有侵蝕詛咒傳）。見 v6549-defer-effect-ko。 */\n    deferKoDuringAttack?: boolean; damageGroupBoard?: GameState },\n  // <<< v6412-skip-def-effects-opt\n): GameState {\n  const kind = opts?.kind ?? 'attack-damage';\n",
   "  //   ⚠ 與 `noWeakness` 是兩件事：弱點・抵抗力不是「身上的附加效果」，engine 也分開兩個旗標。\n  opts?: { kind?: DamageKind; label?: string; noWeakness?: boolean; skipDefEffects?: boolean;\n    /** ⭐v6.549：招式進行中把目標打到 HP 0 時不當場昏厥，招式結束後才判（官方 L2198；目前只有侵蝕詛咒傳）。見 v6549-defer-effect-ko。 */\n    deferKoDuringAttack?: boolean },\n  // <<< v6412-skip-def-effects-opt\n): GameState {\n  const kind = opts?.kind ?? 'attack-damage';\n"
  ],
  [
   "  // <<< v6672-bench-damage-bonus\n  if (isActive && kind === 'attack-damage' && !opts?.noWeakness) {\n    // v5.673：弱點+抵抗力統一走中央 applyWeakRes(原抵抗力仍用 raw pokemonType→漏小碎鑽雙屬性,收斂)。\n    effDmg = applyWeakRes(opts?.damageGroupBoard ?? st, actorIdx, target, targetCard, effDmg, pool, _formula);\n  }\n  // v5.544：戰鬥位招式【傷害】套防守方減傷（中央 applyDefenderReductionsBlockA，與引擎主管線共用單一段）。\n  //   修「狙擊/延後型招式(走中央函式)漏套鐵之防禦/全金屬實驗室/防護充能/果實道具等防守方減傷」。\n",
   "  // <<< v6672-bench-damage-bonus\n  if (isActive && kind === 'attack-damage' && !opts?.noWeakness) {\n    // v5.673：弱點+抵抗力統一走中央 applyWeakRes(原抵抗力仍用 raw pokemonType→漏小碎鑽雙屬性,收斂)。\n    effDmg = applyWeakRes(st, actorIdx, target, targetCard, effDmg, pool, _formula);\n  }\n  // v5.544：戰鬥位招式【傷害】套防守方減傷（中央 applyDefenderReductionsBlockA，與引擎主管線共用單一段）。\n  //   修「狙擊/延後型招式(走中央函式)漏套鐵之防禦/全金屬實驗室/防護充能/果實道具等防守方減傷」。\n"
  ],
  [
   "      //   （鐵之防禦／守護之鐘／福祿果…）其實都在裡面。現在併進 `_formula`。\n      const _fm: FormulaTerm[] = [];\n      const _rr = applyDefenderReductionsBlockA(\n        st, opts?.damageGroupBoard ?? st, _defP, _atkP, targetCard, _atkCardR, effDmg, _skipDef,   // ⭐v6.412 第 8 參數就是 skipDefEffects\n        isToolsJammed(st, pool), dIdx, actorIdx, _fm, pool);\n      st = _rr.workingState;\n      effDmg = _rr.baseDamage;\n",
   "      //   （鐵之防禦／守護之鐘／福祿果…）其實都在裡面。現在併進 `_formula`。\n      const _fm: FormulaTerm[] = [];\n      const _rr = applyDefenderReductionsBlockA(\n        st, st, _defP, _atkP, targetCard, _atkCardR, effDmg, _skipDef,   // ⭐v6.412 第 8 參數就是 skipDefEffects\n        isToolsJammed(st, pool), dIdx, actorIdx, _fm, pool);\n      st = _rr.workingState;\n      effDmg = _rr.baseDamage;\n"
  ],
  [
   "  //   自身 PASSIVE_DAMAGE_REDUCE 等）。active 已於上方 applyDefenderReductionsBlockA 處理，故只補 bench。\n  //   收斂：與 hitBenchAll/hitBenchPickPost/snipe-multi 同一條 _applyBenchAbilityReduce。\n  if (!_skipDef && !isActive && kind === 'attack-damage' && effDmg > 0 && targetCard) {   // ⭐v6.412\n    const _rb = _applyBenchAbilityReduce(opts?.damageGroupBoard ?? st, target, targetCard, dIdx, actorIdx, pool, effDmg);\n    if (_rb.amount !== effDmg && _rb.logs.length > 0) st = addLog(st, `${targetCard.name}：${_rb.logs.join('、')}`, null);\n    effDmg = _rb.amount;\n    if (_rb.toolToDiscard) { // v5.818：防具道具果實觸發 → 從備戰目標丟棄(KO 時已不再附著,不重複)\n",
   "  //   自身 PASSIVE_DAMAGE_REDUCE 等）。active 已於上方 applyDefenderReductionsBlockA 處理，故只補 bench。\n  //   收斂：與 hitBenchAll/hitBenchPickPost/snipe-multi 同一條 _applyBenchAbilityReduce。\n  if (!_skipDef && !isActive && kind === 'attack-damage' && effDmg > 0 && targetCard) {   // ⭐v6.412\n    const _rb = _applyBenchAbilityReduce(st, target, targetCard, dIdx, actorIdx, pool, effDmg);\n    if (_rb.amount !== effDmg && _rb.logs.length > 0) st = addLog(st, `${targetCard.name}：${_rb.logs.join('、')}`, null);\n    effDmg = _rb.amount;\n    if (_rb.toolToDiscard) { // v5.818：防具道具果實觸發 → 從備戰目標丟棄(KO 時已不再附著,不重複)\n"
  ],
  [
   "  const _v6534Defer = kind === 'attack-damage' && effDmg > 0 && actorIdx === st.activePlayerIndex && (() => {\n    const t0 = isActive ? st.players[dIdx].active : st.players[dIdx].bench.find(c => c.iid === targetIid);\n    if (!t0) return false;\n    const hp0 = effectiveHPInline(t0, pool, opts?.damageGroupBoard ?? st);\n    return !(hp0 > 0 && t0.damage + effDmg >= hp0);\n  })();\n  const qualifiedAtHit = opts?.damageGroupBoard && isActive && kind === 'attack-damage' && effDmg > 0 && targetCard\n    ? fieldWideRetaliationAtHit(opts.damageGroupBoard, dIdx, target, targetCard, pool) : undefined;\n  if (_v6534Defer) {\n    st = { ...st, _pendingOnDamaged: [...(st._pendingOnDamaged ?? []), {\n      aIdx: actorIdx, dIdx, holderIid: targetIid, attackerIid: st.players[actorIdx].active?.iid ?? null, baseDamage: effDmg,\n      ...(isActive ? {} : { benchHit: true }),\n      ...(qualifiedAtHit ? { fieldWideQualifiedAtHit: qualifiedAtHit } : {}),\n      ...(st._attackTimeFieldWideRetal ? { fieldWide: st._attackTimeFieldWideRetal } : {}),\n    }] };\n  }\n  // <<< v6534-defer-effects-on-damaged\n  if (_onDamagedFired && !_v6534Defer) {\n    const _ph0 = st.phase;\n    st = fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool, qualifiedAtHit);\n    // >>> v6535-lift-after-ondamaged\n    // ⭐v6.535（審查 P1-1）：受傷反擊把攻擊方打昏而寫了終局 ⇒ 原本這裡直接 return ⇒ 防守方這一下的傷害與昏厥整個遺失、勝負判錯。\n    //   ⇒ 收回 'playing'，讓這一下照常結算，終局交 applyActionImpl 末端 v6.361 中央重判（與 v6534-legacy-ko-lift 同型）。\n",
   "  const _v6534Defer = kind === 'attack-damage' && effDmg > 0 && actorIdx === st.activePlayerIndex && (() => {\n    const t0 = isActive ? st.players[dIdx].active : st.players[dIdx].bench.find(c => c.iid === targetIid);\n    if (!t0) return false;\n    const hp0 = effectiveHPInline(t0, pool, st);\n    return !(hp0 > 0 && t0.damage + effDmg >= hp0);\n  })();\n  if (_v6534Defer) {\n    st = { ...st, _pendingOnDamaged: [...(st._pendingOnDamaged ?? []), {\n      aIdx: actorIdx, dIdx, holderIid: targetIid, attackerIid: st.players[actorIdx].active?.iid ?? null, baseDamage: effDmg,\n      ...(isActive ? {} : { benchHit: true }),\n      ...(st._attackTimeFieldWideRetal ? { fieldWide: st._attackTimeFieldWideRetal } : {}),\n    }] };\n  }\n  // <<< v6534-defer-effects-on-damaged\n  if (_onDamagedFired && !_v6534Defer) {\n    const _ph0 = st.phase;\n    st = fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool);\n    // >>> v6535-lift-after-ondamaged\n    // ⭐v6.535（審查 P1-1）：受傷反擊把攻擊方打昏而寫了終局 ⇒ 原本這裡直接 return ⇒ 防守方這一下的傷害與昏厥整個遺失、勝負判錯。\n    //   ⇒ 收回 'playing'，讓這一下照常結算，終局交 applyActionImpl 末端 v6.361 中央重判（與 v6534-legacy-ko-lift 同型）。\n"
  ],
  [
   "  const targetNow = isActive ? defenderNow.active : defenderNow.bench.find(c => c.iid === targetIid);\n  if (!targetNow) return st;\n  const newDmg = targetNow.damage + effDmg;\n  const hp = effectiveHPInline(targetNow, pool, opts?.damageGroupBoard ?? st);\n  // >>> v6549-defer-effect-ko\n  // ⭐v6.549（站長裁定第 10 項；官方 PTCG_RULES L2198：漸強波附 5 張水能量 → 侵蝕詛咒讓櫻花魚 HP 變 0 ⇒\n  //   「應先處理招式『漸強波』造成的傷害，再處理櫻花魚的[昏厥]」）：\n",
   "  const targetNow = isActive ? defenderNow.active : defenderNow.bench.find(c => c.iid === targetIid);\n  if (!targetNow) return st;\n  const newDmg = targetNow.damage + effDmg;\n  const hp = effectiveHPInline(targetNow, pool, st);\n  // >>> v6549-defer-effect-ko\n  // ⭐v6.549（站長裁定第 10 項；官方 PTCG_RULES L2198：漸強波附 5 張水能量 → 侵蝕詛咒讓櫻花魚 HP 變 0 ⇒\n  //   「應先處理招式『漸強波』造成的傷害，再處理櫻花魚的[昏厥]」）：\n"
  ],
  [
   "    }\n    // ⭐v6.490：昏厥結算段抽成 koTargetAfterAttackDamage（引擎延後結算「被效果換到備戰區的受害者」共用同一支）\n    return koTargetAfterAttackDamage(st, actorIdx, { ...targetNow, damage: newDmg }, pool,\n      { kind, label, suffix: _fSuffix, onDamagedFired: _onDamagedFired, damageGroupBoard: opts?.damageGroupBoard });\n  }\n  const players = [...st.players] as [PlayerState, PlayerState];\n  const newDefender = { ...defenderNow };\n",
   "    }\n    // ⭐v6.490：昏厥結算段抽成 koTargetAfterAttackDamage（引擎延後結算「被效果換到備戰區的受害者」共用同一支）\n    return koTargetAfterAttackDamage(st, actorIdx, { ...targetNow, damage: newDmg }, pool,\n      { kind, label, suffix: _fSuffix, onDamagedFired: _onDamagedFired });\n  }\n  const players = [...st.players] as [PlayerState, PlayerState];\n  const newDefender = { ...defenderNow };\n"
  ],
  [
   "  const batchTally = new Map<string, number>();\n  for (const iid of selectedIids) batchTally.set(iid, (batchTally.get(iid) ?? 0) + 1);\n\n  // 逐隻寫入指示物與昏厥。同一批指示物的免疫與 HP 都以放置前的場面判定。\n  // v2.89：每個 target 都要單獨檢查招式效果免疫（薄霧/硬岩/皇帝之勢/抵抗之幕）\n  const blockedTargets = new Set<string>();\n  // v3.91：追蹤每隻 target 的溢出 counter 數（已 KO 後玩家本批次仍宣告要放的 counter）\n",
   "  const batchTally = new Map<string, number>();\n  for (const iid of selectedIids) batchTally.set(iid, (batchTally.get(iid) ?? 0) + 1);\n\n  // 依序施加，每放 1 個 counter 即檢查 KO（因為 KO 後不能再放到已離場的寶可夢）\n  // v2.89：每個 target 都要單獨檢查招式效果免疫（薄霧/硬岩/皇帝之勢/抵抗之幕）\n  const blockedTargets = new Set<string>();\n  // v3.91：追蹤每隻 target 的溢出 counter 數（已 KO 後玩家本批次仍宣告要放的 counter）\n"
  ],
  [
   "    //   玩家回報 M5「化隱」（斯魔茶 / 來悲粗茶 / 怨影娃娃 / 詛咒娃娃）幻影奇襲 / 飛來橫禍 仍生效\n    //   — root cause: dragapult-snipe 還在用舊散裝 helper，沒走 unified 入口（漏 1b 化隱分支）。\n    //   target 永遠是 bench（dragapult-snipe 限制 sourcePlayerIdx 對手備戰）→ isBench: true。\n    const _snipeGuard = canApplyEffectToTarget(st, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });\n    if (_snipeGuard.blocked) {\n      if (!blockedTargets.has(iid)) {\n        blockedTargets.add(iid);\n",
   "    //   玩家回報 M5「化隱」（斯魔茶 / 來悲粗茶 / 怨影娃娃 / 詛咒娃娃）幻影奇襲 / 飛來橫禍 仍生效\n    //   — root cause: dragapult-snipe 還在用舊散裝 helper，沒走 unified 入口（漏 1b 化隱分支）。\n    //   target 永遠是 bench（dragapult-snipe 限制 sourcePlayerIdx 對手備戰）→ isBench: true。\n    const _snipeGuard = canApplyEffectToTarget(s, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });\n    if (_snipeGuard.blocked) {\n      if (!blockedTargets.has(iid)) {\n        blockedTargets.add(iid);\n"
  ],
  [
   "      continue;\n    }\n\n    const tHp = effectiveHPInline(target, pool, st);\n    const newDmg = target.damage + counterDamage;\n    placedThisBatch++;\n\n",
   "      continue;\n    }\n\n    const tHp = effectiveHPInline(target, pool, s);\n    const newDmg = target.damage + counterDamage;\n    placedThisBatch++;\n\n"
  ],
  [
   "      return isPokemonExCard(card);\n    }).map(c => c.iid);\n    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無 ex 寶可夢`, aIdx);\n    const s = addLog(state, `${label}：對手 ${targetIids.length} 隻 ex 寶可夢各 ${dmg} 傷害`, aIdx);\n    return dealAttackDamageToOppTargets(s, aIdx, targetIids, dmg, pool, label, { noWeakness });\n  };\n}\n\n",
   "      return isPokemonExCard(card);\n    }).map(c => c.iid);\n    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無 ex 寶可夢`, aIdx);\n    let s = addLog(state, `${label}：對手 ${targetIids.length} 隻 ex 寶可夢各 ${dmg} 傷害`, aIdx);\n    // v5.434：改走中央 dealAttackDamageToTarget（補免疫 guard：太晶/神秘石居/中立中心/對戰圓形等）。\n    //   noWeakness=true：卡面「這個招式的傷害不計算弱點・抵抗力」→ 整招 flat（含 active ex）。\n    for (const iid of targetIids) {\n      // ⚠ dealAttackDamageToTarget 只在 isActive 才套弱抗／攻擊方加成 ⇒ **備戰恆為 flat**，\n      //   noWeakness 這個旗標實際上只影響對手**戰鬥位**那一隻。\n      s = dealAttackDamageToTarget(s, aIdx, iid, dmg, pool, { kind: 'attack-damage', noWeakness, label });\n      if (s.phase === 'game-over') return s;\n    }\n    return s;\n  };\n}\n\n"
  ],
  [
   "    `扮晶晶酒：扮演 ${_pick.candidate.ownerName} 的「${_pick.candidate.attackName}」（${_pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  // ⭐ v6.338：弱抗旗標的繼承改由中央出口一律處理（站長裁示：招式自己寫的「不計算弱點・\n  //   抵抗力」屬於招式本身，借過來要跟著生效）⇒ 這裡不再需要第 8 參。\n  return dispatchCopiedAttack(s, aIdx, pool, _pick.candidate, action, _pick.restChain);\n});\n\n// POST 轉接：engine 走完傷害施加後，查本招式的 POST → 這邊將 state.pendingCopyAttackKey\n",
   "    `扮晶晶酒：扮演 ${_pick.candidate.ownerName} 的「${_pick.candidate.attackName}」（${_pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  // ⭐ v6.338：弱抗旗標的繼承改由中央出口一律處理（站長裁示：招式自己寫的「不計算弱點・\n  //   抵抗力」屬於招式本身，借過來要跟著生效）⇒ 這裡不再需要第 8 參。\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, _pick.candidate.damage, action, _pick.restChain);\n});\n\n// POST 轉接：engine 走完傷害施加後，查本招式的 POST → 這邊將 state.pendingCopyAttackKey\n"
  ]
 ],
 "src/lib/game/effects/_shared.ts": [
  [
   "import { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';\nimport { isAllPowerSoulBlocked } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）\nimport { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\nimport type { Attack, Card } from '$lib/cards/types';\nimport { CLEAR_ON_EXIT_FLAGS, PERSIST_ON_EXIT_FLAGS } from '../instance-flags';\n// v6.191 玳蘿：「超級進化寶可夢【ex】」中央述詞（selection-filter 只 import types，無循環）\n// v6.250 險惡廢墟：「場上【基礎】寶可夢」中央述詞同樣來自 selection-filter（同一個 leaf）\n",
   "import { energySelectionValid, pickFewestEnergyCards } from '../energy-selection';\nimport { isAllPowerSoulBlocked } from '../usable-gates';   // ⭐v6.633 leaf 模組（不 import 任何東西，不會循環）\nimport { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\nimport type { Card } from '$lib/cards/types';\nimport { CLEAR_ON_EXIT_FLAGS, PERSIST_ON_EXIT_FLAGS } from '../instance-flags';\n// v6.191 玳蘿：「超級進化寶可夢【ex】」中央述詞（selection-filter 只 import types，無循環）\n// v6.250 險惡廢墟：「場上【基礎】寶可夢」中央述詞同樣來自 selection-filter（同一個 leaf）\n"
  ],
  [
   "// ⭐v6.213 sameEvoName 的名稱正規化唯一來源（stage2-index 是 leaf，只 import type，無循環）\nimport { normalizeEvoVariantName } from '../stage2-index';\n// ⭐v6.337 借招（複製他人招式）中央管線；copy-attack 只 import ../types，無循環\nimport { withCopyAttackChain, type CopyCandidate } from '../copy-attack';\n// ⭐v6.565 對戰紀錄時間戳用遊戲時鐘（server-clock 是 leaf，零 import，無循環）\nimport { gameClockNow } from '../server-clock';\nimport type {\n",
   "// ⭐v6.213 sameEvoName 的名稱正規化唯一來源（stage2-index 是 leaf，只 import type，無循環）\nimport { normalizeEvoVariantName } from '../stage2-index';\n// ⭐v6.337 借招（複製他人招式）中央管線；copy-attack 只 import ../types，無循環\nimport { withCopyAttackChain } from '../copy-attack';\n// ⭐v6.565 對戰紀錄時間戳用遊戲時鐘（server-clock 是 leaf，零 import，無循環）\nimport { gameClockNow } from '../server-clock';\nimport type {\n"
  ],
  [
   "  state: GameState,\n  aIdx: 0 | 1,\n  pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>,\n  sourceAttack?: Attack\n) => {\n  state: GameState;\n  damage: number;\n",
   "  state: GameState,\n  aIdx: 0 | 1,\n  pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>\n) => {\n  state: GameState;\n  damage: number;\n"
  ],
  [
   " */\nexport function dispatchCopiedAttack(\n  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,\n  candidate: CopyCandidate,\n  action: Extract<GameAction, { type: 'ATTACK' }> | undefined,\n  restChain: { pokeIid: string; attackIndex: number }[],\n): CopiedAttackResult {\n  const copiedKey = `${candidate.ownerName}|${candidate.attackName}`;\n  const s: GameState = {\n    ...state,\n    pendingCopyAttackKeys: [...(state.pendingCopyAttackKeys ?? []), copiedKey],\n",
   " */\nexport function dispatchCopiedAttack(\n  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,\n  copiedKey: string, fallbackDamage: number,\n  action: Extract<GameAction, { type: 'ATTACK' }> | undefined,\n  restChain: { pokeIid: string; attackIndex: number }[],\n): CopiedAttackResult {\n  const s: GameState = {\n    ...state,\n    pendingCopyAttackKeys: [...(state.pendingCopyAttackKeys ?? []), copiedKey],\n"
  ],
  [
   "  if (copiedPre) {\n    // ⭐ v6.338：**整包原樣回傳**。用展開而不是逐欄位列舉 —— 以後 AttackPreFn 新增欄位時\n    //   不會再靜默漏掉（v6.337 就是這樣把 skipWeakness / skipResistance / breakdown 吃掉的）。\n    // 招式卡面條件由選中的版本決定。弱點與抵抗力仍由引擎依實際出招者計算。\n    const sourceAttack = pool.get(candidate.ownerCardId)?.attacks?.[candidate.attackIndex];\n    return { ...runAttackPreWithEnergySelection(copiedKey, copiedPre, s, aIdx, pool, next, sourceAttack) };\n  }\n  // 被借招式沒有註冊 PRE ⇒ 用印刷傷害（沒有招式文字可繼承 ⇒ 旗標一個都不設）\n  return { state: s, damage: candidate.damage };\n}\n\nexport function regPre(key: string, fn: AttackPreFn)   { ATTACK_PRE.set(key, fn); }\n",
   "  if (copiedPre) {\n    // ⭐ v6.338：**整包原樣回傳**。用展開而不是逐欄位列舉 —— 以後 AttackPreFn 新增欄位時\n    //   不會再靜默漏掉（v6.337 就是這樣把 skipWeakness / skipResistance / breakdown 吃掉的）。\n    return { ...runAttackPreWithEnergySelection(copiedKey, copiedPre, s, aIdx, pool, next) };\n  }\n  // 被借招式沒有註冊 PRE ⇒ 用印刷傷害（沒有招式文字可繼承 ⇒ 旗標一個都不設）\n  return { state: s, damage: fallbackDamage };\n}\n\nexport function regPre(key: string, fn: AttackPreFn)   { ATTACK_PRE.set(key, fn); }\n"
  ],
  [
   "export function runAttackPreWithEnergySelection(\n  key: string, pre: AttackPreFn, state: GameState, idx: 0 | 1, pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>,\n  sourceAttack?: Attack,\n): ReturnType<AttackPreFn> {\n  const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);\n  const host = state.players[idx].active;\n  if (!fixedAttackEnergyDiscard(spec) || !host || !action) return pre(state, idx, pool, action, sourceAttack);\n  const rules = fixedDiscardRules;\n  if (!rules) return { state, damage: 0, invalidEnergySelection: true };\n  const available = spec.basicEnergyOnly || spec.energyTypeFilter\n",
   "export function runAttackPreWithEnergySelection(\n  key: string, pre: AttackPreFn, state: GameState, idx: 0 | 1, pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>,\n): ReturnType<AttackPreFn> {\n  const spec = ATTACK_PRE_DISCARD_CHOICE.get(key);\n  const host = state.players[idx].active;\n  if (!fixedAttackEnergyDiscard(spec) || !host || !action) return pre(state, idx, pool, action);\n  const rules = fixedDiscardRules;\n  if (!rules) return { state, damage: 0, invalidEnergySelection: true };\n  const available = spec.basicEnergyOnly || spec.energyTypeFilter\n"
  ],
  [
   "  if ((iids !== undefined && iids.length !== picked.length) || !energySelectionValid(picked.map(unitOf), need, 'fixed')) {\n    return { state, damage: 0, invalidEnergySelection: true };\n  }\n  return pre(state, idx, pool, { ...action, discardedEnergyIids: picked.map(e => e.iid) }, sourceAttack);\n}\n\n/**\n",
   "  if ((iids !== undefined && iids.length !== picked.length) || !energySelectionValid(picked.map(unitOf), need, 'fixed')) {\n    return { state, damage: 0, invalidEnergySelection: true };\n  }\n  return pre(state, idx, pool, { ...action, discardedEnergyIids: picked.map(e => e.iid) });\n}\n\n/**\n"
  ]
 ],
 "src/lib/game/effects/cards/m5_preview.ts": [
  [
   "      damage: 0,\n    };\n  }\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高傷害';\n  const s = addLog(state,\n    `技能大盜：選擇對手「${pick.candidate.ownerName}」的「${pick.candidate.attackName}」作為此招式使用（${pickMode}）`,\n",
   "      damage: 0,\n    };\n  }\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高傷害';\n  const s = addLog(state,\n    `技能大盜：選擇對手「${pick.candidate.ownerName}」的「${pick.candidate.attackName}」作為此招式使用（${pickMode}）`,\n"
  ],
  [
   "  {\n    // ⭐ v6.338 站長裁示：弱抗仍依**借招者**（狐大盜＝惡屬性）計算，但被借招式自己寫的\n    //   「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n  }\n});\n\n",
   "  {\n    // ⭐ v6.338 站長裁示：弱抗仍依**借招者**（狐大盜＝惡屬性）計算，但被借招式自己寫的\n    //   「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n  }\n});\n\n"
  ]
 ],
 "src/lib/game/effects/cards/m7_wave2.ts": [
  [
   "  { const note = copyAttackCooldownNote(SKILL_CONTROL_KEY, state, aIdx, pool); if (note) state = addLog(state, note, aIdx); }\n  const pick = pickCopiedAttack(cands, action);\n  if (!pick.candidate) return { state: addLog(state, `技能操控：${oppCard?.name ?? '?'} 沒有可以使用的招式`, aIdx), damage: 0 };\n  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n});\nregPost(SKILL_CONTROL_KEY, copyAttackPostDispatch);\n",
   "  { const note = copyAttackCooldownNote(SKILL_CONTROL_KEY, state, aIdx, pool); if (note) state = addLog(state, note, aIdx); }\n  const pick = pickCopiedAttack(cands, action);\n  if (!pick.candidate) return { state: addLog(state, `技能操控：${oppCard?.name ?? '?'} 沒有可以使用的招式`, aIdx), damage: 0 };\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\nregPost(SKILL_CONTROL_KEY, copyAttackPostDispatch);\n"
  ]
 ],
 "src/lib/game/effects/cards/six_decks.ts": [
  [
   "  if (!pick.candidate) {\n    return { state: addLog(state, '暗黑底牌：備戰區沒有「N的」寶可夢', aIdx), damage: 0 };\n  }\n  const s = addLog(state, `暗黑底牌：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」`, aIdx);\n  {\n    // ⭐ v6.338 站長裁示：弱抗仍依**借招者**（N的索羅亞克ex＝惡屬性）計算，但被借招式自己\n    //   寫的「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n  }\n});\nregPost('N的索羅亞克ex|暗黑底牌', copyAttackPostDispatch);\n",
   "  if (!pick.candidate) {\n    return { state: addLog(state, '暗黑底牌：備戰區沒有「N的」寶可夢', aIdx), damage: 0 };\n  }\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const s = addLog(state, `暗黑底牌：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」`, aIdx);\n  {\n    // ⭐ v6.338 站長裁示：弱抗仍依**借招者**（N的索羅亞克ex＝惡屬性）計算，但被借招式自己\n    //   寫的「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n  }\n});\nregPost('N的索羅亞克ex|暗黑底牌', copyAttackPostDispatch);\n"
  ]
 ],
 "src/lib/game/effects/cards/slowking_lucario_deck.ts": [
  [
   "    // ⭐ v6.338 站長裁示：弱點／抵抗力仍然用**借招者**（呆呆王＝超屬性）的屬性計算，\n    //   但被借招式卡面自己寫的「不計算弱點・抵抗力」屬於**招式本身**，借過來要跟著生效\n    //   ⇒ 旗標整包交給中央出口原樣轉發，不再在這裡寫死 skipWeakRes: false。\n    return dispatchCopiedAttack(s, aIdx, pool, _pick.candidate, dispatchAction, _pick.restChain);\n  }\n  // v6.337：被借招式沒有註冊 PRE 時的印刷傷害 fallback 已經收斂進 dispatchCopiedAttack，\n  //   上面的區塊一定 return ⇒ 這裡原本的程式碼是不可達碼，已移除。\n",
   "    // ⭐ v6.338 站長裁示：弱點／抵抗力仍然用**借招者**（呆呆王＝超屬性）的屬性計算，\n    //   但被借招式卡面自己寫的「不計算弱點・抵抗力」屬於**招式本身**，借過來要跟著生效\n    //   ⇒ 旗標整包交給中央出口原樣轉發，不再在這裡寫死 skipWeakRes: false。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, _pick.candidate.damage, dispatchAction, _pick.restChain);\n  }\n  // v6.337：被借招式沒有註冊 PRE 時的印刷傷害 fallback 已經收斂進 dispatchCopiedAttack，\n  //   上面的區塊一定 return ⇒ 這裡原本的程式碼是不可達碼，已移除。\n"
  ]
 ],
 "src/lib/game/effects/cards/v2349_j_mark_batch.ts": [
  [
   "    // v5.470：改走中央 dealAttackDamageToTarget（免疫+弱抗+道具+擊倒一次到位）。\n    //   卡面「各受到150點傷害，[在備戰區不計算弱點・抵抗力]」→ 戰鬥場(active)計弱點×2/抵抗、備戰 noWeakness。\n    //   原 damageOneNoKo 為 raw（不算弱抗、不 KO）→ 戰鬥場漏弱點（玩家回報虛無歸零沒算對手戰鬥場弱點）。\n    // 官方 §17.46.B：擲出正面的目標同時受傷，共用起始場面；仍逐隻顯示原本的擲幣紀錄。\n    if (pool) {\n      const _coinIsBench = t.iid !== s.players[dIdx].active?.iid;\n      s = dealAttackDamageToTarget(s, aIdx, t.iid, amount, pool, { kind: 'attack-damage', label, noWeakness: _coinIsBench, damageGroupBoard: state });\n    } else {\n      s = damageOneNoKo(s, dIdx, t.iid, amount);\n    }\n",
   "    // v5.470：改走中央 dealAttackDamageToTarget（免疫+弱抗+道具+擊倒一次到位）。\n    //   卡面「各受到150點傷害，[在備戰區不計算弱點・抵抗力]」→ 戰鬥場(active)計弱點×2/抵抗、備戰 noWeakness。\n    //   原 damageOneNoKo 為 raw（不算弱抗、不 KO）→ 戰鬥場漏弱點（玩家回報虛無歸零沒算對手戰鬥場弱點）。\n    //   免疫(薄霧/硬岩只擋 effect、太晶/神秘石居/球形盾牌/花之帷幔/對戰圓形等)由 helper kind='attack-damage' 內部 canApplyEffectToTarget 統一處理。\n    if (pool) {\n      const _coinIsBench = t.iid !== s.players[dIdx].active?.iid;\n      s = dealAttackDamageToTarget(s, aIdx, t.iid, amount, pool, { kind: 'attack-damage', label, noWeakness: _coinIsBench });\n    } else {\n      s = damageOneNoKo(s, dIdx, t.iid, amount);\n    }\n"
  ]
 ],
 "src/lib/game/effects/cards/v2650_i_wave15_misc8.ts": [
  [
   "import type { AttackPostFn, AttackPreFn } from '../_shared';\nimport type { GameState, CardInstance } from '../../types';\nimport type { Card } from '$lib/cards/types';\nimport { coinStatusPost, flipCoinsWithLog, statusPost, selfHitPost, snipeOneOppBenchPost, dealAttackDamageToTarget, dealAttackDamageToOppTargets, koTargetByAttackEffect, countEnergyTypeHostAware, resolveOptInPayment } from '../../effects'; // v5.992 若希望 opt-in 中央管線\nimport { setSelfDamageOverridePendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\nimport { registerDirectEvolveAwaken } from '../../effects'; // v6.078 「覺醒」型直接進化中央 helper\nimport { defHasCountersBonusPre } from '../../effects'; // ⭐v6.388a 收斂：對手身上有指示物則加傷（中央）\n",
   "import type { AttackPostFn, AttackPreFn } from '../_shared';\nimport type { GameState, CardInstance } from '../../types';\nimport type { Card } from '$lib/cards/types';\nimport { coinStatusPost, flipCoinsWithLog, statusPost, selfHitPost, snipeOneOppBenchPost, dealAttackDamageToTarget, koTargetByAttackEffect, countEnergyTypeHostAware, resolveOptInPayment } from '../../effects'; // v5.992 若希望 opt-in 中央管線\nimport { setSelfDamageOverridePendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\nimport { registerDirectEvolveAwaken } from '../../effects'; // v6.078 「覺醒」型直接進化中央 helper\nimport { defHasCountersBonusPre } from '../../effects'; // ⭐v6.388a 收斂：對手身上有指示物則加傷（中央）\n"
  ],
  [
   "  const oppPrizesTaken = 6 - state.players[dIdx].prizes.length;\n  const amount = oppPrizesTaken * 10;\n  if (amount === 0) return addLog(state, '雪爆發：對手未取獎賞，備戰無傷害', aIdx);\n  const s = addLog(state, `雪爆發：對手備戰各受 ${amount} 點傷害（對手已取獎賞 ${oppPrizesTaken} 張）`, aIdx);\n  return dealAttackDamageToOppTargets(s, aIdx, s.players[dIdx].bench.map(b => b.iid), amount, pool, '雪爆發');\n});\n\n// 巨炭山｜瀝青加農炮 — 棄牌區 ≥10 張基本鬥能量否則失敗 + 對手 1 隻寶可夢 140\n",
   "  const oppPrizesTaken = 6 - state.players[dIdx].prizes.length;\n  const amount = oppPrizesTaken * 10;\n  if (amount === 0) return addLog(state, '雪爆發：對手未取獎賞，備戰無傷害', aIdx);\n  // v5.462：改逐隻走中央 dealAttackDamageToTarget 補太晶/化隱等備戰免疫 guard（原 inline 漏）。\n  let s = addLog(state, `雪爆發：對手備戰各受 ${amount} 點傷害（對手已取獎賞 ${oppPrizesTaken} 張）`, aIdx);\n  for (const b of [...s.players[dIdx].bench]) {\n    s = dealAttackDamageToTarget(s, aIdx, b.iid, amount, pool, { kind: 'attack-damage', label: '雪爆發' });\n    if (s.phase === 'game-over') return s;\n  }\n  return s;\n});\n\n// 巨炭山｜瀝青加農炮 — 棄牌區 ≥10 張基本鬥能量否則失敗 + 對手 1 隻寶可夢 140\n"
  ]
 ],
 "src/lib/game/effects/cards/v2680_i_wave18_copy_attacks.ts": [
  [
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const sLog = addLog(state, `欺詐：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, pick.candidate, action, pick.restChain);\n});\nregPost('索羅亞克|欺詐', copyAttackPost);\n\n",
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const sLog = addLog(state, `欺詐：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\nregPost('索羅亞克|欺詐', copyAttackPost);\n\n"
  ],
  [
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const sLog = addLog(rs, `試著模仿：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, pick.candidate, action, pick.restChain);\n});\nregPost('阿響的樹才怪|試著模仿', copyAttackPost);\n\n",
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const sLog = addLog(rs, `試著模仿：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\nregPost('阿響的樹才怪|試著模仿', copyAttackPost);\n\n"
  ],
  [
   "  const sShuffled = addLog(\n    updatePlayer(s, dIdx, p => ({ ...p, deck: shuffle(p.deck) })),\n    '高傲指令：對手牌庫重洗', aIdx);\n  return dispatchCopiedAttack(sShuffled, aIdx, pool, pick.candidate, dispatchAction, pick.restChain);\n});\nregPost('火箭隊的貓老大ex|高傲指令', (state, aIdx, pool, action) => {\n  // v5.063：若希望 binary-yes-no guard\n",
   "  const sShuffled = addLog(\n    updatePlayer(s, dIdx, p => ({ ...p, deck: shuffle(p.deck) })),\n    '高傲指令：對手牌庫重洗', aIdx);\n  return dispatchCopiedAttack(sShuffled, aIdx, pool, copiedKey, picked.damage, dispatchAction, pick.restChain);\n});\nregPost('火箭隊的貓老大ex|高傲指令', (state, aIdx, pool, action) => {\n  // v5.063：若希望 binary-yes-no guard\n"
  ]
 ],
 "src/lib/game/effects/cards/v2760_h_wave3_complex.ts": [
  [
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const s = addLog(state, `揮指：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n});\nregPost('皮可西|揮指', copyAttackPostDispatch);\n\n",
   "  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高';\n  const s = addLog(state, `揮指：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\nregPost('皮可西|揮指', copyAttackPostDispatch);\n\n"
  ]
 ],
 "src/lib/game/engine.ts": [
  [
   "      }\n    } else if (nowHolder && nowCard && shine) {\n      const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n        // >>> v6703-retaliation-at-hit\n        blockedRetaliationNames(v, dIdx, nowHolder, nowCard, pool, 'damaged', rec.fieldWideQualifiedAtHit));\n        // <<< v6703-retaliation-at-hit\n      if (msg) v = addLog(v, msg, aIdx);\n    }\n    // ④ 警備濁霧（只作用在持有者自己這一側 ⇒ 攻擊方豁免不擋）\n",
   "      }\n    } else if (nowHolder && nowCard && shine) {\n      const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n        blockedRetaliationNames(v, dIdx, nowHolder, nowCard, pool, 'damaged'));\n      if (msg) v = addLog(v, msg, aIdx);\n    }\n    // ④ 警備濁霧（只作用在持有者自己這一側 ⇒ 攻擊方豁免不擋）\n"
  ],
  [
   "  // ⑥ field-wide（怨恨旋渦／群聚反擊）：宣告當時的持有者快照由紀錄帶著\n  if (!shine && v.players[dIdx].active) {\n    const prev = v._attackTimeFieldWideRetal;\n    // >>> v6703-deferred-retaliation-at-hit\n    v = fireFieldWideRetaliation({ ...v, _attackTimeFieldWideRetal: rec.fieldWide }, dIdx, pool, v.players[dIdx].active, rec.fieldWideQualifiedAtHit);\n    // <<< v6703-deferred-retaliation-at-hit\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; v = c; }\n    else v = { ...v, _attackTimeFieldWideRetal: prev };\n  }\n",
   "  // ⑥ field-wide（怨恨旋渦／群聚反擊）：宣告當時的持有者快照由紀錄帶著\n  if (!shine && v.players[dIdx].active) {\n    const prev = v._attackTimeFieldWideRetal;\n    v = fireFieldWideRetaliation({ ...v, _attackTimeFieldWideRetal: rec.fieldWide }, dIdx, pool, v.players[dIdx].active);\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; v = c; }\n    else v = { ...v, _attackTimeFieldWideRetal: prev };\n  }\n"
  ],
  [
   "      const _v6367AtkBeforePre = workingState.players[aIdx];\n      // <<< v6367-attacker-pre-baseline\n      // >>> v6684-attack-energy-validation\n      // >>> v6703-attack-source\n      const preResult = runAttackPreWithEnergySelection(effectKey, preFn, workingState, aIdx, pool, action, attack);\n      // <<< v6703-attack-source\n      if (preResult.invalidEnergySelection) {\n        if (declaredAttackForRetry) return declaredAttackForRetry;\n        // 單步 ATTACK 也可能已經擲出正面。重選時沿用判定，避免重擲或改做其他動作。\n",
   "      const _v6367AtkBeforePre = workingState.players[aIdx];\n      // <<< v6367-attacker-pre-baseline\n      // >>> v6684-attack-energy-validation\n      const preResult = runAttackPreWithEnergySelection(effectKey, preFn, workingState, aIdx, pool, action);\n      if (preResult.invalidEnergySelection) {\n        if (declaredAttackForRetry) return declaredAttackForRetry;\n        // 單步 ATTACK 也可能已經擲出正面。重選時沿用判定，避免重擲或改做其他動作。\n"
  ]
 ],
 "src/lib/game/types.ts": [
  [
   "    benchHit?: boolean;\n    /** 宣告當時的 field-wide 反擊持有者快照（_attackTimeFieldWideRetal 在 action 結束時就清掉，跨選擇視窗要自己帶著） */\n    fieldWide?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };\n    /** 多目標同時受傷時，這隻戰鬥寶可夢符合的反擊對象條件。 */\n    fieldWideQualifiedAtHit?: string[];\n  }>;\n  /**\n   * ⭐v6.368 站長裁定 六-10（逐字：「一起修」）：伊裴爾塔爾（那張卡唯一的特性）的 attack-time snapshot\n",
   "    benchHit?: boolean;\n    /** 宣告當時的 field-wide 反擊持有者快照（_attackTimeFieldWideRetal 在 action 結束時就清掉，跨選擇視窗要自己帶著） */\n    fieldWide?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };\n  }>;\n  /**\n   * ⭐v6.368 站長裁定 六-10（逐字：「一起修」）：伊裴爾塔爾（那張卡唯一的特性）的 attack-time snapshot\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.703';\n",
   " * 每次 push 新版本前更新此字串，UI 會顯示在頁首，\n * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.702';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.703\n",
   "6.702\n"
  ]
 ]
};

export function revertV6703IfPresent(path, source) {
  let text = normEol(String(source));
  const pairs = V6703_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6703 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
