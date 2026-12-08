// 由 v6.702 Git blob 產生並確認完整還原，供歷史守衛使用。
// 對外 changelog 三檔由 test-v6264 依 BASE_SHA 獨立還原。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6704IfPresent } from './revert-v6704-favorite-writes.mjs';

export const V6703_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.703';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.702';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "src/lib/game/effects.ts": [
  [
   "  koByAttackDamage: boolean = true,  // v5.506：是否「受到招式傷害」昏厥（效果KO=false）\n  damageGroupBoard?: GameState,\n): { prizes: number; state: GameState; preventPrizeAll?: boolean } {\n",
   "  koByAttackDamage: boolean = true,  // v5.506：是否「受到招式傷害」昏厥（效果KO=false）\n): { prizes: number; state: GameState; preventPrizeAll?: boolean } {\n"
  ],
  [
   "    const _mods = koDefenderSidePrizeModifiers({\n      boardState: damageGroupBoard ?? s, ancientFlagsState: s, koInst, koCard, defenderIdx, atkCard,\n      takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool,\n",
   "    const _mods = koDefenderSidePrizeModifiers({\n      boardState: s, koInst, koCard, defenderIdx, atkCard,\n      takerName: s.players[attackerIdx].name, toolsJammed: isToolsJammed(s, pool), pool,\n"
  ],
  [
   "    counterPlacement?: boolean;\n    /**\n     * ⭐v6.703（站長裁定 2026-12-08：同一招同時打多隻／同時放多個指示物 ⇒ 屬性、HP、免疫都看出招當下）：\n     *   第 1～3 層（中立中心／條件式免疫／中央閘）改用這份「同批起始場面」判定；\n     *   第 4 層擲幣會消耗亂數 ⇒ 仍在當下狀態 `state` 上擲。沒給時與原本相同。\n     */\n    evalBoard?: GameState;\n  },\n",
   "    counterPlacement?: boolean;\n  },\n"
  ],
  [
   "  let s = state;\n  const ev = opts.evalBoard ?? state;\n  const kind: DamageKind = opts.kind ?? 'attack-damage';\n",
   "  let s = state;\n  const kind: DamageKind = opts.kind ?? 'attack-damage';\n"
  ],
  [
   "    // 1. 中立中心競技場\n    if (wouldNeutralCenterBlock(ev, pool, attackerCard, targetCard)) {\n      return { state: s, blocked: true, reason: '中立中心競技場 效果' };\n",
   "    // 1. 中立中心競技場\n    if (wouldNeutralCenterBlock(s, pool, attackerCard, targetCard)) {\n      return { state: s, blocked: true, reason: '中立中心競技場 效果' };\n"
  ],
  [
   "    //      厄鬼椪 礎石面具ex，而它的特性「礎石之勢」寫明不受擁有特性的寶可夢招式傷害）。\n    const pi = passiveImmunityDamageBlock(ev, actorIdx, target, targetCard, pool);\n    if (pi.blocked) return { state: s, blocked: true, reason: pi.reason };\n",
   "    //      厄鬼椪 礎石面具ex，而它的特性「礎石之勢」寫明不受擁有特性的寶可夢招式傷害）。\n    const pi = passiveImmunityDamageBlock(s, actorIdx, target, targetCard, pool);\n    if (pi.blocked) return { state: s, blocked: true, reason: pi.reason };\n"
  ],
  [
   "  // 3. 中央閘：備戰守衛 ＋ active 的 per-turn 免疫旗標（閃光屏障就在這一層）\n  const gate = canApplyEffectToTarget(ev, actorIdx, target, targetCard, kind, pool, {\n    isBench: opts.isBench,\n",
   "  // 3. 中央閘：備戰守衛 ＋ active 的 per-turn 免疫旗標（閃光屏障就在這一層）\n  const gate = canApplyEffectToTarget(s, actorIdx, target, targetCard, kind, pool, {\n    isBench: opts.isBench,\n"
  ],
  [
   "\nfunction fieldWideRetaliationAtHit(state: GameState, dIdx: 0 | 1, inst: CardInstance, card: Card, pool: Map<string, Card>): string[] {\n  return FIELD_WIDE_RETALIATION.filter(spec => spec.activeQualifies(card, { state, ownerIdx: dIdx, inst, pool })).map(spec => spec.ability);\n}\n\n/**\n",
   "\n/**\n"
  ],
  [
   " *     因此還是要在使用招式的寶可夢身上放置3個傷害指示物」\n * 多目標同時受傷由 qualifiedAtHit 帶入同一批傷害的受傷對象條件；其他路徑沿用當下的戰鬥位判定。\n *\n",
   " *     因此還是要在使用招式的寶可夢身上放置3個傷害指示物」\n * ⚠ 「自己**戰鬥場**的〈X〉受到傷害」那一維**不動** —— 仍看當下（KO 分支則看 defSnapshot）\n *   的戰鬥位符不符合卡面主詞。本版只改「持有者在不在場上」一維。\n *\n"
  ],
  [
   "  defSnapshot?: CardInstance | null,\n  qualifiedAtHit?: readonly string[],\n): GameState {\n",
   "  defSnapshot?: CardInstance | null,\n): GameState {\n"
  ],
  [
   "  for (const spec of FIELD_WIDE_RETALIATION) {\n    const qualifies = qualifiedAtHit?.includes(spec.ability) ?? spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool });\n    if (!qualifies) continue;\n    const holderIids = new Set<string>();\n",
   "  for (const spec of FIELD_WIDE_RETALIATION) {\n    if (!spec.activeQualifies(daCard, { state, ownerIdx: dIdx, inst: da, pool })) continue;\n    const holderIids = new Set<string>();\n"
  ],
  [
   "  pool: Map<string, Card>, mode: 'damaged' | 'ko' | 'all',\n  qualifiedAtHit?: readonly string[],\n): string[] {\n",
   "  pool: Map<string, Card>, mode: 'damaged' | 'ko' | 'all',\n): string[] {\n"
  ],
  [
   "    for (const sp of FIELD_WIDE_RETALIATION) {\n      const qualifies = qualifiedAtHit?.includes(sp.ability) ?? sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool });\n      if (!qualifies) continue;\n      if (state.players[dIdx].bench.some((b) => {\n",
   "    for (const sp of FIELD_WIDE_RETALIATION) {\n      if (!sp.activeQualifies(defCard, { state, ownerIdx: dIdx, inst: defInst, pool })) continue;\n      if (state.players[dIdx].bench.some((b) => {\n"
  ],
  [
   "\n// M5 與 SV5K 同名招式，卡面分別要求對手為【鋼】或【超】。借招也以選中的版本為準。\nregPre('銅鏡怪|鏡面攻擊', (state, aIdx, pool, _action, sourceAttack) => {\n  const dIdx = (1 - aIdx) as 0 | 1;\n",
   "\n// v5.685：對手戰鬥寶可夢與本身(銅鏡怪)同屬性 → +30。\n//   「銅鏡怪|鏡面攻擊」有兩張不同 LIVE 卡：M5(鋼系,卡面判對手【鋼】)/SV5K(超系,判對手【超】)；\n//   單一 key 無法區分，但兩版判定屬性恰 = 該版銅鏡怪【自身】屬性(鏡面映照) → 用「對手===自身屬性」\n//   統一涵蓋。原寫死【超】→ M5 鋼版誤用【超】判定全錯(打鋼不加、打超反加)。\nregPre('銅鏡怪|鏡面攻擊', (state, aIdx, pool) => {\n  const dIdx = (1 - aIdx) as 0 | 1;\n"
  ],
  [
   "  const def = state.players[dIdx].active;\n  const required = /若對手的戰鬥寶可夢為【(鋼|超)】寶可夢/.exec(sourceAttack?.effect ?? '')?.[1];\n  const type = required === '鋼' ? 'Metal' : required === '超' ? 'Psychic' : null;\n  if (type && fieldPokemonHasType(state, dIdx, def, pool, type)) {\n    return { state: addLog(state, `鏡面攻擊：對手的戰鬥寶可夢為【${required}】 → +30`, aIdx), damage: 40 };\n  }\n",
   "  const def = state.players[dIdx].active;\n  const defCard = def ? pool.get(def.cardId) : undefined;\n  const selfActive = state.players[aIdx].active;\n  // ⚠ selfType 是「這一版銅鏡怪卡面寫的那個屬性」的代理（M5=【鋼】/ SV5K=【超】），\n  //   銅鏡怪自己沒有屬性變更特性 ⇒ 這一側維持印刷屬性才對。\n  // ⭐ v6.207：卡面「若**對手的戰鬥寶可夢**為【X】寶可夢」＝場上有效屬性（小碎鑽等雙屬性）。\n  const selfType = selfActive ? pool.get(selfActive.cardId)?.pokemonType : undefined;\n  if (selfType && hasEffectivePokemonType(state, dIdx, def, defCard, pool, selfType)) {\n    return { state: addLog(state, '鏡面攻擊：對手與本身同屬性 → +30', aIdx), damage: 40 };\n  }\n"
  ],
  [
   "  st: GameState, dIdx: 0 | 1, aIdx: 0 | 1, baseDamage: number, pool: Map<string, Card>,\n  qualifiedAtHit?: readonly string[],\n): GameState {\n",
   "  st: GameState, dIdx: 0 | 1, aIdx: 0 | 1, baseDamage: number, pool: Map<string, Card>,\n): GameState {\n"
  ],
  [
   "    const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,\n      blockedRetaliationNames(s, dIdx, defActive0, defCard, pool, 'damaged', qualifiedAtHit));\n    if (_msg) s = addLog(s, _msg, aIdx);\n",
   "    const _msg = blockedRetaliationLog(s, dIdx, s.players[aIdx].active, pool,\n      blockedRetaliationNames(s, dIdx, defActive0, defCard, pool, 'damaged'));\n    if (_msg) s = addLog(s, _msg, aIdx);\n"
  ],
  [
   "  if (!attackerHasMagicalShine) {\n    s = fireFieldWideRetaliation(s, dIdx, pool, undefined, qualifiedAtHit);\n  }\n",
   "  if (!attackerHasMagicalShine) {\n    s = fireFieldWideRetaliation(s, dIdx, pool);\n  }\n"
  ],
  [
   "  attackerIid?: string,\n  damageBoard: GameState = state,\n): GameState {\n",
   "  attackerIid?: string,\n): GameState {\n"
  ],
  [
   "    const _dcSelfDiver = (_dcCard?.abilities?.some(a => a.name === '潛者捕捉') ?? false)\n      && isAbilityHolderEffective(damageBoard, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    // 同時受到招式傷害的寶可夢依傷害發生時的場面認定屬性與特性，回手佇列仍寫入目前狀態。\n    if (getEffectivePokemonTypes(damageBoard, dIdx, koInst, _dcCard, pool).includes('Water')\n        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(damageBoard, dIdx, _dcCard, pool, koInst))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n",
   "    const _dcSelfDiver = (_dcCard?.abilities?.some(a => a.name === '潛者捕捉') ?? false)\n      && isAbilityHolderEffective(s0, koInst, _dcCard, dIdx, '潛者捕捉', isActive ? 'active' : 'bench', pool);\n    // ⭐v6.702【水】寶可夢＝中央有效屬性。此時已離場：中央特性判定不檢查實體在不在場上（找不到位置視為備戰），\n    //   所以仍以昏厥當下的有效屬性判定（審查 P3-3 實測；同步之軀讀的是自己備戰區，離場不影響）。\n    if (getEffectivePokemonTypes(s0, dIdx, koInst, _dcCard, pool).includes('Water')\n        && (_dcSelfDiver || canRelicanthDiverCatchTrigger(s0, dIdx, _dcCard, pool, koInst))) {\n      const _dcIds = new Set(koInst.energyAttached.filter(e => isBasicWaterEnergy(e.cardId, pool)).map(e => e.iid));\n"
  ],
  [
   "  if (s.phase === 'game-over') return s;\n  // 同一招同時造成的傷害共用場面。逐隻結算時，先昏厥者仍是這批傷害的屬性來源。\n  // ⭐v6.703（Claude 複審 P3）：放指示物（attack-effect）也比照同時判定（站長裁定③）\n  const damageGroupBoard = iids.length > 1 ? state : undefined;\n  for (const iid of iids) {\n",
   "  if (s.phase === 'game-over') return s;\n  for (const iid of iids) {\n"
  ],
  [
   "  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, amount, pool, { kind: 'attack-damage', ...opts, label, damageGroupBoard });\n    // >>> v6536-multi-target-lift\n",
   "  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, amount, pool, { kind: 'attack-damage', ...opts, label });\n    // >>> v6536-multi-target-lift\n"
  ],
  [
   "     *  移出場、奇跡之吻等與實際昏厥位置有關的處理仍以此刻位置為準。 */\n    damagedWhileActive?: boolean; damageGroupBoard?: GameState },\n): GameState {\n",
   "     *  移出場、奇跡之吻等與實際昏厥位置有關的處理仍以此刻位置為準。 */\n    damagedWhileActive?: boolean },\n): GameState {\n"
  ],
  [
   "  const ko: CardInstance[] = _isk.toDiscard;\n  // v6.703（Claude 審查 P3-6）：沒有同批快照時用 st（本隻 KO 移除前、已套傷害的盤面）；舊版用的是出招前的 s0。\n  // 單一目標時兩者在屬性／特性判定上等價（同一隻、其餘場面未變）；多目標一律由呼叫端傳 damageGroupBoard（站長裁定：同時判定）。\n  const damageBoard = opts.damageGroupBoard ?? st;\n  const _ko = koPrizesAdjusted(st, targetNow, targetCard, actorIdx, dIdx, pool, kind === 'attack-damage', opts.damageGroupBoard);\n  st = _ko.state;\n",
   "  const ko: CardInstance[] = _isk.toDiscard;\n  const _ko = koPrizesAdjusted(st, targetNow, targetCard, actorIdx, dIdx, pool, kind === 'attack-damage');\n  st = _ko.state;\n"
  ],
  [
   "  //   中央 helper 原漏呼叫，導致狙擊/分配招式 KO 帶接力棒的寶可夢時能量直接消失。\n  s = fireDefenderOnKO(s, dIdx, actorIdx, pool, targetNow, isActive || opts.damagedWhileActive === true, kind === 'attack-damage', _onDamagedFired, opts.attackerIid, damageBoard);   // ⭐v6.520 v6520-ko-damaged-while-active\n  // ⭐v6.535（審查 P1-1 第二段）：on-KO 效果（炸裂針等）寫了終局 ⇒ 原本直接 return、這一下的取獎被吃掉 ⇒ 收回後照常取獎，終局交中央重判\n",
   "  //   中央 helper 原漏呼叫，導致狙擊/分配招式 KO 帶接力棒的寶可夢時能量直接消失。\n  s = fireDefenderOnKO(s, dIdx, actorIdx, pool, targetNow, isActive || opts.damagedWhileActive === true, kind === 'attack-damage', _onDamagedFired, opts.attackerIid);   // ⭐v6.520 v6520-ko-damaged-while-active\n  // ⭐v6.535（審查 P1-1 第二段）：on-KO 效果（炸裂針等）寫了終局 ⇒ 原本直接 return、這一下的取獎被吃掉 ⇒ 收回後照常取獎，終局交中央重判\n"
  ],
  [
   "    /** ⭐v6.549：招式進行中把目標打到 HP 0 時不當場昏厥，招式結束後才判（官方 L2198；目前只有侵蝕詛咒傳）。見 v6549-defer-effect-ko。 */\n    deferKoDuringAttack?: boolean; damageGroupBoard?: GameState },\n  // <<< v6412-skip-def-effects-opt\n",
   "    /** ⭐v6.549：招式進行中把目標打到 HP 0 時不當場昏厥，招式結束後才判（官方 L2198；目前只有侵蝕詛咒傳）。見 v6549-defer-effect-ko。 */\n    deferKoDuringAttack?: boolean },\n  // <<< v6412-skip-def-effects-opt\n"
  ],
  [
   "      isBench: !isActive, counterPlacement: true, kind,\n      evalBoard: opts?.damageGroupBoard,   // ⭐v6.703 同批傷害／同批指示物：免疫看出招當下的場面\n    });\n",
   "      isBench: !isActive, counterPlacement: true, kind,\n    });\n"
  ],
  [
   "    // v5.673：弱點+抵抗力統一走中央 applyWeakRes(原抵抗力仍用 raw pokemonType→漏小碎鑽雙屬性,收斂)。\n    effDmg = applyWeakRes(opts?.damageGroupBoard ?? st, actorIdx, target, targetCard, effDmg, pool, _formula);\n  }\n",
   "    // v5.673：弱點+抵抗力統一走中央 applyWeakRes(原抵抗力仍用 raw pokemonType→漏小碎鑽雙屬性,收斂)。\n    effDmg = applyWeakRes(st, actorIdx, target, targetCard, effDmg, pool, _formula);\n  }\n"
  ],
  [
   "      const _rr = applyDefenderReductionsBlockA(\n        st, opts?.damageGroupBoard ?? st, _defP, _atkP, targetCard, _atkCardR, effDmg, _skipDef,   // ⭐v6.412 第 8 參數就是 skipDefEffects\n        isToolsJammed(st, pool), dIdx, actorIdx, _fm, pool);\n",
   "      const _rr = applyDefenderReductionsBlockA(\n        st, st, _defP, _atkP, targetCard, _atkCardR, effDmg, _skipDef,   // ⭐v6.412 第 8 參數就是 skipDefEffects\n        isToolsJammed(st, pool), dIdx, actorIdx, _fm, pool);\n"
  ],
  [
   "  if (!_skipDef && !isActive && kind === 'attack-damage' && effDmg > 0 && targetCard) {   // ⭐v6.412\n    const _rb = _applyBenchAbilityReduce(opts?.damageGroupBoard ?? st, target, targetCard, dIdx, actorIdx, pool, effDmg);\n    if (_rb.amount !== effDmg && _rb.logs.length > 0) st = addLog(st, `${targetCard.name}：${_rb.logs.join('、')}`, null);\n",
   "  if (!_skipDef && !isActive && kind === 'attack-damage' && effDmg > 0 && targetCard) {   // ⭐v6.412\n    const _rb = _applyBenchAbilityReduce(st, target, targetCard, dIdx, actorIdx, pool, effDmg);\n    if (_rb.amount !== effDmg && _rb.logs.length > 0) st = addLog(st, `${targetCard.name}：${_rb.logs.join('、')}`, null);\n"
  ],
  [
   "    if (!t0) return false;\n    const hp0 = effectiveHPInline(t0, pool, opts?.damageGroupBoard ?? st);\n    return !(hp0 > 0 && t0.damage + effDmg >= hp0);\n",
   "    if (!t0) return false;\n    const hp0 = effectiveHPInline(t0, pool, st);\n    return !(hp0 > 0 && t0.damage + effDmg >= hp0);\n"
  ],
  [
   "  })();\n  const qualifiedAtHit = opts?.damageGroupBoard && isActive && kind === 'attack-damage' && effDmg > 0 && targetCard\n    ? fieldWideRetaliationAtHit(opts.damageGroupBoard, dIdx, target, targetCard, pool) : undefined;\n  if (_v6534Defer) {\n",
   "  })();\n  if (_v6534Defer) {\n"
  ],
  [
   "      ...(isActive ? {} : { benchHit: true }),\n      ...(qualifiedAtHit ? { fieldWideQualifiedAtHit: qualifiedAtHit } : {}),\n      ...(st._attackTimeFieldWideRetal ? { fieldWide: st._attackTimeFieldWideRetal } : {}),\n",
   "      ...(isActive ? {} : { benchHit: true }),\n      ...(st._attackTimeFieldWideRetal ? { fieldWide: st._attackTimeFieldWideRetal } : {}),\n"
  ],
  [
   "    const _ph0 = st.phase;\n    st = fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool, qualifiedAtHit);\n    // >>> v6535-lift-after-ondamaged\n",
   "    const _ph0 = st.phase;\n    st = fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool);\n    // >>> v6535-lift-after-ondamaged\n"
  ],
  [
   "  const newDmg = targetNow.damage + effDmg;\n  const hp = effectiveHPInline(targetNow, pool, opts?.damageGroupBoard ?? st);\n  // >>> v6549-defer-effect-ko\n",
   "  const newDmg = targetNow.damage + effDmg;\n  const hp = effectiveHPInline(targetNow, pool, st);\n  // >>> v6549-defer-effect-ko\n"
  ],
  [
   "    return koTargetAfterAttackDamage(st, actorIdx, { ...targetNow, damage: newDmg }, pool,\n      { kind, label, suffix: _fSuffix, onDamagedFired: _onDamagedFired, damageGroupBoard: opts?.damageGroupBoard });\n  }\n",
   "    return koTargetAfterAttackDamage(st, actorIdx, { ...targetNow, damage: newDmg }, pool,\n      { kind, label, suffix: _fSuffix, onDamagedFired: _onDamagedFired });\n  }\n"
  ],
  [
   "  }\n  regPre(key, (state, aIdx, pool, action, sourceAttack) => {   // ⭐v6.703 sourceAttack：借招讀被借的卡面\n    const player = state.players[aIdx];\n",
   "  }\n  regPre(key, (state, aIdx, pool, action) => {\n    const player = state.players[aIdx];\n"
  ],
  [
   "    //   ⚠ 只有「純數字」卡面會覆蓋 ⇒ per>0 的倍率型招式（baseDamage=0）完全不受影響。\n    const faceBase = faceAttackDamage(state, aIdx, pool, label, baseDamage, sourceAttack);\n    if (!player.active) return { state, damage: baseDamage };\n",
   "    //   ⚠ 只有「純數字」卡面會覆蓋 ⇒ per>0 的倍率型招式（baseDamage=0）完全不受影響。\n    const faceBase = faceAttackDamage(state, aIdx, pool, label, baseDamage);\n    if (!player.active) return { state, damage: baseDamage };\n"
  ],
  [
   "\n  // 逐隻寫入指示物與昏厥。同一批指示物的免疫與 HP 都以放置前的場面判定。\n  // v2.89：每個 target 都要單獨檢查招式效果免疫（薄霧/硬岩/皇帝之勢/抵抗之幕）\n",
   "\n  // 依序施加，每放 1 個 counter 即檢查 KO（因為 KO 後不能再放到已離場的寶可夢）\n  // v2.89：每個 target 都要單獨檢查招式效果免疫（薄霧/硬岩/皇帝之勢/抵抗之幕）\n"
  ],
  [
   "    //   target 永遠是 bench（dragapult-snipe 限制 sourcePlayerIdx 對手備戰）→ isBench: true。\n    const _snipeGuard = canApplyEffectToTarget(st, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });\n    if (_snipeGuard.blocked) {\n",
   "    //   target 永遠是 bench（dragapult-snipe 限制 sourcePlayerIdx 對手備戰）→ isBench: true。\n    const _snipeGuard = canApplyEffectToTarget(s, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });\n    if (_snipeGuard.blocked) {\n"
  ],
  [
   "\n    const tHp = effectiveHPInline(target, pool, st);\n    const newDmg = target.damage + counterDamage;\n",
   "\n    const tHp = effectiveHPInline(target, pool, s);\n    const newDmg = target.damage + counterDamage;\n"
  ],
  [
   "    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無 ex 寶可夢`, aIdx);\n    const s = addLog(state, `${label}：對手 ${targetIids.length} 隻 ex 寶可夢各 ${dmg} 傷害`, aIdx);\n    return dealAttackDamageToOppTargets(s, aIdx, targetIids, dmg, pool, label, { noWeakness });\n  };\n",
   "    if (targetIids.length === 0) return addLog(state, `${label}：對手場上無 ex 寶可夢`, aIdx);\n    let s = addLog(state, `${label}：對手 ${targetIids.length} 隻 ex 寶可夢各 ${dmg} 傷害`, aIdx);\n    // v5.434：改走中央 dealAttackDamageToTarget（補免疫 guard：太晶/神秘石居/中立中心/對戰圓形等）。\n    //   noWeakness=true：卡面「這個招式的傷害不計算弱點・抵抗力」→ 整招 flat（含 active ex）。\n    for (const iid of targetIids) {\n      // ⚠ dealAttackDamageToTarget 只在 isActive 才套弱抗／攻擊方加成 ⇒ **備戰恆為 flat**，\n      //   noWeakness 這個旗標實際上只影響對手**戰鬥位**那一隻。\n      s = dealAttackDamageToTarget(s, aIdx, iid, dmg, pool, { kind: 'attack-damage', noWeakness, label });\n      if (s.phase === 'game-over') return s;\n    }\n    return s;\n  };\n"
  ],
  [
   "  //   抵抗力」屬於招式本身，借過來要跟著生效）⇒ 這裡不再需要第 8 參。\n  return dispatchCopiedAttack(s, aIdx, pool, _pick.candidate, action, _pick.restChain);\n});\n",
   "  //   抵抗力」屬於招式本身，借過來要跟著生效）⇒ 這裡不再需要第 8 參。\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, _pick.candidate.damage, action, _pick.restChain);\n});\n"
  ]
 ],
 "src/lib/game/effects/_shared.ts": [
  [
   "import { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\nimport type { Attack, Card } from '$lib/cards/types';\nimport { CLEAR_ON_EXIT_FLAGS, PERSIST_ON_EXIT_FLAGS } from '../instance-flags';\n",
   "import { runAsCopiedSupporterEffect } from '../supporter-effect-source';   // ⭐v6.530 複製支援者的使用條件判定\nimport type { Card } from '$lib/cards/types';\nimport { CLEAR_ON_EXIT_FLAGS, PERSIST_ON_EXIT_FLAGS } from '../instance-flags';\n"
  ],
  [
   "// ⭐v6.337 借招（複製他人招式）中央管線；copy-attack 只 import ../types，無循環\nimport { withCopyAttackChain, type CopyCandidate } from '../copy-attack';\n// ⭐v6.565 對戰紀錄時間戳用遊戲時鐘（server-clock 是 leaf，零 import，無循環）\n",
   "// ⭐v6.337 借招（複製他人招式）中央管線；copy-attack 只 import ../types，無循環\nimport { withCopyAttackChain } from '../copy-attack';\n// ⭐v6.565 對戰紀錄時間戳用遊戲時鐘（server-clock 是 leaf，零 import，無循環）\n"
  ],
  [
   "  pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>,\n  sourceAttack?: Attack\n) => {\n",
   "  pool: Map<string, Card>,\n  action?: Extract<GameAction, { type: 'ATTACK' }>\n) => {\n"
  ],
  [
   "  const keys = state.pendingCopyAttackKeys ?? [];\n  if (keys.length === 0) return { ...state, pendingCopyAttackKeys: undefined, pendingCopyAttackSources: undefined };\n  const [key, ...rest] = keys;\n",
   "  const keys = state.pendingCopyAttackKeys ?? [];\n  if (keys.length === 0) return { ...state, pendingCopyAttackKeys: undefined };\n  const [key, ...rest] = keys;\n"
  ],
  [
   "  const [key, ...rest] = keys;\n  // ⭐v6.703（審查 P2-2）：來源與 key 一一對齊，一起 shift\n  const [src, ...restSrc] = state.pendingCopyAttackSources ?? [];\n  const copiedPost = ATTACK_POST.get(key);\n",
   "  const [key, ...rest] = keys;\n  const copiedPost = ATTACK_POST.get(key);\n"
  ],
  [
   "  // 這一層沒有註冊 POST ⇒ 鏈就到此為止（剩下的層級沒有回放路徑，整條清掉）\n  if (!copiedPost) return { ...state, pendingCopyAttackKeys: undefined, pendingCopyAttackSources: undefined };\n  const s: GameState = {\n    ...state,\n    pendingCopyAttackKeys: rest.length > 0 ? rest : undefined,\n    pendingCopyAttackSources: restSrc.length > 0 ? restSrc : undefined,\n    _activeCopySource: src,\n  };\n  const out = copiedPost(s, aIdx, pool, action);\n  // 執行完這一層就還原成進來之前的標記（巢狀借招：內層結束後外層仍讀得到自己的來源；最外層還原成 undefined）\n  // ⚠ 借來的 POST 若開了選擇視窗，之後的 resolver 讀不到這個標記（目前 faceAttackEffect 唯一的呼叫端十萬伏特沒有選擇視窗）\n  return out._activeCopySource === state._activeCopySource ? out : { ...out, _activeCopySource: state._activeCopySource };\n}\n",
   "  // 這一層沒有註冊 POST ⇒ 鏈就到此為止（剩下的層級沒有回放路徑，整條清掉）\n  if (!copiedPost) return { ...state, pendingCopyAttackKeys: undefined };\n  const s: GameState = { ...state, pendingCopyAttackKeys: rest.length > 0 ? rest : undefined };\n  return copiedPost(s, aIdx, pool, action);\n}\n"
  ],
  [
   "  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,\n  candidate: CopyCandidate,\n  action: Extract<GameAction, { type: 'ATTACK' }> | undefined,\n",
   "  state: GameState, aIdx: 0 | 1, pool: Map<string, Card>,\n  copiedKey: string, fallbackDamage: number,\n  action: Extract<GameAction, { type: 'ATTACK' }> | undefined,\n"
  ],
  [
   "): CopiedAttackResult {\n  const copiedKey = `${candidate.ownerName}|${candidate.attackName}`;\n  const s: GameState = {\n",
   "): CopiedAttackResult {\n  const s: GameState = {\n"
  ],
  [
   "    pendingCopyAttackKeys: [...(state.pendingCopyAttackKeys ?? []), copiedKey],\n    // ⭐v6.703（審查 P2-2）：記下被借的是哪一張印刷的哪一招，POST 轉接時用\n    pendingCopyAttackSources: [...(state.pendingCopyAttackSources ?? []), { cardId: String(candidate.ownerCardId), attackIndex: candidate.attackIndex }],\n  };\n",
   "    pendingCopyAttackKeys: [...(state.pendingCopyAttackKeys ?? []), copiedKey],\n  };\n"
  ],
  [
   "    //   不會再靜默漏掉（v6.337 就是這樣把 skipWeakness / skipResistance / breakdown 吃掉的）。\n    // 招式卡面條件由選中的版本決定。弱點與抵抗力仍由引擎依實際出招者計算。\n    const sourceAttack = pool.get(candidate.ownerCardId)?.attacks?.[candidate.attackIndex];\n    return { ...runAttackPreWithEnergySelection(copiedKey, copiedPre, s, aIdx, pool, next, sourceAttack) };\n  }\n",
   "    //   不會再靜默漏掉（v6.337 就是這樣把 skipWeakness / skipResistance / breakdown 吃掉的）。\n    return { ...runAttackPreWithEnergySelection(copiedKey, copiedPre, s, aIdx, pool, next) };\n  }\n"
  ],
  [
   "  // 被借招式沒有註冊 PRE ⇒ 用印刷傷害（沒有招式文字可繼承 ⇒ 旗標一個都不設）\n  return { state: s, damage: candidate.damage };\n}\n",
   "  // 被借招式沒有註冊 PRE ⇒ 用印刷傷害（沒有招式文字可繼承 ⇒ 旗標一個都不設）\n  return { state: s, damage: fallbackDamage };\n}\n"
  ],
  [
   "  action?: Extract<GameAction, { type: 'ATTACK' }>,\n  sourceAttack?: Attack,\n): ReturnType<AttackPreFn> {\n",
   "  action?: Extract<GameAction, { type: 'ATTACK' }>,\n): ReturnType<AttackPreFn> {\n"
  ],
  [
   "  const host = state.players[idx].active;\n  if (!fixedAttackEnergyDiscard(spec) || !host || !action) return pre(state, idx, pool, action, sourceAttack);\n  const rules = fixedDiscardRules;\n",
   "  const host = state.players[idx].active;\n  if (!fixedAttackEnergyDiscard(spec) || !host || !action) return pre(state, idx, pool, action);\n  const rules = fixedDiscardRules;\n"
  ],
  [
   "  }\n  return pre(state, idx, pool, { ...action, discardedEnergyIids: picked.map(e => e.iid) }, sourceAttack);\n}\n",
   "  }\n  return pre(state, idx, pool, { ...action, discardedEnergyIids: picked.map(e => e.iid) });\n}\n"
  ],
  [
   "  fallback: number,\n  /** ⭐v6.703（審查 P2-2）：PRE 的第 5 參數（這一次實際使用的招式卡面；借招時是被借的那一張）。名稱相符就優先用它。 */\n  sourceAttack?: Attack,\n): number {\n",
   "  fallback: number,\n): number {\n"
  ],
  [
   "  const inst = state.players[aIdx]?.active;\n  const card = inst ? pool.get(String(inst.cardId)) : undefined;\n  const atk = sourceAttack?.name === attackName ? sourceAttack : card?.attacks?.find((a) => a?.name === attackName);\n  const raw = String(atk?.damage ?? '').trim();\n",
   "  const inst = state.players[aIdx]?.active;\n  if (!inst) return fallback;\n  const card = pool.get(String(inst.cardId));\n  const atk = card?.attacks?.find((a) => a?.name === attackName);\n  const raw = String(atk?.damage ?? '').trim();\n"
  ],
  [
   "): string | null {\n  // ⭐v6.703（審查 P2-2）：借來的 POST 執行中 ⇒ 讀被借的那一張印刷（copyAttackPostDispatch 設的 _activeCopySource）\n  const src = state._activeCopySource;\n  if (src) {\n    const srcAtk = pool.get(String(src.cardId))?.attacks?.[src.attackIndex];\n    if (srcAtk?.name === attackName) return String(srcAtk.effect ?? '');\n  }\n  const inst = state.players[aIdx]?.active;\n",
   "): string | null {\n  const inst = state.players[aIdx]?.active;\n"
  ]
 ],
 "src/lib/game/effects/cards/m5_preview.ts": [
  [
   "  }\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高傷害';\n",
   "  }\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const pickMode = pick.byPlayer ? '玩家選擇' : '自動挑印刷最高傷害';\n"
  ],
  [
   "    //   「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n  }\n",
   "    //   「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n  }\n"
  ]
 ],
 "src/lib/game/effects/cards/m7_wave2.ts": [
  [
   "  if (!pick.candidate) return { state: addLog(state, `技能操控：${oppCard?.name ?? '?'} 沒有可以使用的招式`, aIdx), damage: 0 };\n  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n",
   "  if (!pick.candidate) return { state: addLog(state, `技能操控：${oppCard?.name ?? '?'} 沒有可以使用的招式`, aIdx), damage: 0 };\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n"
  ],
  [
   "  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n});\n",
   "  const s = addLog(state, `技能操控：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」（${pick.byPlayer ? '玩家選擇' : '自動挑印刷最高'}）`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\n"
  ]
 ],
 "src/lib/game/effects/cards/mega_decks.ts": [
  [
   "  //   （與舊版「per-target 一次套用加成」的語意相同）。\n  // ⭐v6.703（Claude 複審 P2-A，站長裁定②）：同一批分配的傷害以出招當下的場面同時判定，不受結算先後影響\n  const damageGroupBoard = s;\n  for (const [iid, count] of counts) {\n",
   "  //   （與舊版「per-target 一次套用加成」的語意相同）。\n  for (const [iid, count] of counts) {\n"
  ],
  [
   "    s = dealAttackDamageToTarget(s, actorIdx, iid, counterDamage * count, pool,\n      { kind: 'attack-damage', label, noWeakness: true, damageGroupBoard });\n    if (s.phase === 'game-over') return s;\n",
   "    s = dealAttackDamageToTarget(s, actorIdx, iid, counterDamage * count, pool,\n      { kind: 'attack-damage', label, noWeakness: true });\n    if (s.phase === 'game-over') return s;\n"
  ]
 ],
 "src/lib/game/effects/cards/six_decks.ts": [
  [
   "  }\n  const s = addLog(state, `暗黑底牌：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」`, aIdx);\n",
   "  }\n  const copiedKey = `${pick.candidate.ownerName}|${pick.candidate.attackName}`;\n  const s = addLog(state, `暗黑底牌：使用 ${pick.candidate.ownerName} 的「${pick.candidate.attackName}」`, aIdx);\n"
  ],
  [
   "    //   寫的「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n  }\n",
   "    //   寫的「不計算弱點・抵抗力」屬於招式本身 ⇒ 旗標整包交給中央出口原樣轉發。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n  }\n"
  ]
 ],
 "src/lib/game/effects/cards/slowking_lucario_deck.ts": [
  [
   "    //   ⇒ 旗標整包交給中央出口原樣轉發，不再在這裡寫死 skipWeakRes: false。\n    return dispatchCopiedAttack(s, aIdx, pool, _pick.candidate, dispatchAction, _pick.restChain);\n  }\n",
   "    //   ⇒ 旗標整包交給中央出口原樣轉發，不再在這裡寫死 skipWeakRes: false。\n    return dispatchCopiedAttack(s, aIdx, pool, copiedKey, _pick.candidate.damage, dispatchAction, _pick.restChain);\n  }\n"
  ]
 ],
 "src/lib/game/effects/cards/v2349_j_mark_batch.ts": [
  [
   "    //   原 damageOneNoKo 為 raw（不算弱抗、不 KO）→ 戰鬥場漏弱點（玩家回報虛無歸零沒算對手戰鬥場弱點）。\n    // 官方 §17.46.B：擲出正面的目標同時受傷，共用起始場面；仍逐隻顯示原本的擲幣紀錄。\n    if (pool) {\n",
   "    //   原 damageOneNoKo 為 raw（不算弱抗、不 KO）→ 戰鬥場漏弱點（玩家回報虛無歸零沒算對手戰鬥場弱點）。\n    //   免疫(薄霧/硬岩只擋 effect、太晶/神秘石居/球形盾牌/花之帷幔/對戰圓形等)由 helper kind='attack-damage' 內部 canApplyEffectToTarget 統一處理。\n    if (pool) {\n"
  ],
  [
   "      const _coinIsBench = t.iid !== s.players[dIdx].active?.iid;\n      s = dealAttackDamageToTarget(s, aIdx, t.iid, amount, pool, { kind: 'attack-damage', label, noWeakness: _coinIsBench, damageGroupBoard: state });\n    } else {\n",
   "      const _coinIsBench = t.iid !== s.players[dIdx].active?.iid;\n      s = dealAttackDamageToTarget(s, aIdx, t.iid, amount, pool, { kind: 'attack-damage', label, noWeakness: _coinIsBench });\n    } else {\n"
  ]
 ],
 "src/lib/game/effects/cards/v2650_i_wave15_misc8.ts": [
  [
   "import type { Card } from '$lib/cards/types';\nimport { coinStatusPost, flipCoinsWithLog, statusPost, selfHitPost, snipeOneOppBenchPost, dealAttackDamageToTarget, dealAttackDamageToOppTargets, koTargetByAttackEffect, countEnergyTypeHostAware, resolveOptInPayment } from '../../effects'; // v5.992 若希望 opt-in 中央管線\nimport { setSelfDamageOverridePendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\n",
   "import type { Card } from '$lib/cards/types';\nimport { coinStatusPost, flipCoinsWithLog, statusPost, selfHitPost, snipeOneOppBenchPost, dealAttackDamageToTarget, koTargetByAttackEffect, countEnergyTypeHostAware, resolveOptInPayment } from '../../effects'; // v5.992 若希望 opt-in 中央管線\nimport { setSelfDamageOverridePendingPost } from '../../effects';   // ⭐v6.414 下回合加傷／覆寫的唯一寫入點\n"
  ],
  [
   "  if (amount === 0) return addLog(state, '雪爆發：對手未取獎賞，備戰無傷害', aIdx);\n  const s = addLog(state, `雪爆發：對手備戰各受 ${amount} 點傷害（對手已取獎賞 ${oppPrizesTaken} 張）`, aIdx);\n  return dealAttackDamageToOppTargets(s, aIdx, s.players[dIdx].bench.map(b => b.iid), amount, pool, '雪爆發');\n});\n",
   "  if (amount === 0) return addLog(state, '雪爆發：對手未取獎賞，備戰無傷害', aIdx);\n  // v5.462：改逐隻走中央 dealAttackDamageToTarget 補太晶/化隱等備戰免疫 guard（原 inline 漏）。\n  let s = addLog(state, `雪爆發：對手備戰各受 ${amount} 點傷害（對手已取獎賞 ${oppPrizesTaken} 張）`, aIdx);\n  for (const b of [...s.players[dIdx].bench]) {\n    s = dealAttackDamageToTarget(s, aIdx, b.iid, amount, pool, { kind: 'attack-damage', label: '雪爆發' });\n    if (s.phase === 'game-over') return s;\n  }\n  return s;\n});\n"
  ]
 ],
 "src/lib/game/effects/cards/v2680_i_wave18_copy_attacks.ts": [
  [
   "  const sLog = addLog(state, `欺詐：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, pick.candidate, action, pick.restChain);\n});\n",
   "  const sLog = addLog(state, `欺詐：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\n"
  ],
  [
   "  const sLog = addLog(rs, `試著模仿：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, pick.candidate, action, pick.restChain);\n});\n",
   "  const sLog = addLog(rs, `試著模仿：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(sLog, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\n"
  ],
  [
   "    '高傲指令：對手牌庫重洗', aIdx);\n  return dispatchCopiedAttack(sShuffled, aIdx, pool, pick.candidate, dispatchAction, pick.restChain);\n});\n",
   "    '高傲指令：對手牌庫重洗', aIdx);\n  return dispatchCopiedAttack(sShuffled, aIdx, pool, copiedKey, picked.damage, dispatchAction, pick.restChain);\n});\n"
  ]
 ],
 "src/lib/game/effects/cards/v2750_h_wave2_full.ts": [
  [
   "  const atkName = key.split('|')[1];\n  regPre(key, (s, aIdx, pool, _action, sourceAttack) => ({ state: s, damage: faceAttackDamage(s, aIdx, pool, atkName, dmg, sourceAttack) }));   // ⭐v6.703 借招讀被借的卡面\n  regPost(key, selfHitPost(selfDmg, atkName));\n",
   "  const atkName = key.split('|')[1];\n  regPre(key, (s, aIdx, pool) => ({ state: s, damage: faceAttackDamage(s, aIdx, pool, atkName, dmg) }));\n  regPost(key, selfHitPost(selfDmg, atkName));\n"
  ],
  [
   "  const _oppIids = new Set([state.players[(1 - aIdx) as 0 | 1].active?.iid, ...state.players[(1 - aIdx) as 0 | 1].bench.map(b => b.iid)].filter(Boolean) as string[]);\n  // ⭐v6.703（站長裁定：同時放多個指示物 ⇒ 免疫與 HP 都看放置前的場面，比照幻影奇襲）\n  const damageGroupBoard = state;\n  for (const iid of iids.filter(i => _oppIids.has(i)).slice(0, totalCounters)) {\n",
   "  const _oppIids = new Set([state.players[(1 - aIdx) as 0 | 1].active?.iid, ...state.players[(1 - aIdx) as 0 | 1].bench.map(b => b.iid)].filter(Boolean) as string[]);\n  for (const iid of iids.filter(i => _oppIids.has(i)).slice(0, totalCounters)) {\n"
  ],
  [
   "  for (const iid of iids.filter(i => _oppIids.has(i)).slice(0, totalCounters)) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, 10, pool, { kind: 'attack-effect', label, damageGroupBoard });\n    if (s.phase === 'game-over') return s;\n",
   "  for (const iid of iids.filter(i => _oppIids.has(i)).slice(0, totalCounters)) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, 10, pool, { kind: 'attack-effect', label });\n    if (s.phase === 'game-over') return s;\n"
  ],
  [
   "  let s = state;\n  // ⭐v6.703（站長裁定：同時放多個指示物 ⇒ 免疫與 HP 都看放置前的場面，比照幻影奇襲）\n  const damageGroupBoard = state;\n  for (const iid of iids) {\n",
   "  let s = state;\n  for (const iid of iids) {\n"
  ],
  [
   "  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, 30, pool, { kind: 'attack-effect', label: '惡作劇之手', damageGroupBoard });\n    if (s.phase === 'game-over') return s;\n",
   "  for (const iid of iids) {\n    s = dealAttackDamageToTarget(s, aIdx, iid, 30, pool, { kind: 'attack-effect', label: '惡作劇之手' });\n    if (s.phase === 'game-over') return s;\n"
  ]
 ],
 "src/lib/game/effects/cards/v2760_h_wave3_complex.ts": [
  [
   "  const s = addLog(state, `揮指：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, pick.candidate, action, pick.restChain);\n});\n",
   "  const s = addLog(state, `揮指：${pickMode}「${copiedKey}」`, aIdx);\n  return dispatchCopiedAttack(s, aIdx, pool, copiedKey, pick.candidate.damage, action, pick.restChain);\n});\n"
  ]
 ],
 "src/lib/game/effects/cards/v3700_audit_orphans.ts": [
  [
   "  const atkName = key.split('|')[1];\n  regPre(key, (s, aIdx, pool, _action, sourceAttack) => ({ state: s, damage: faceAttackDamage(s, aIdx, pool, atkName, dmg, sourceAttack) }));   // ⭐v6.703 借招讀被借的卡面\n  regPost(key, selfHitPost(selfDmg));\n",
   "  const atkName = key.split('|')[1];\n  regPre(key, (s, aIdx, pool) => ({ state: s, damage: faceAttackDamage(s, aIdx, pool, atkName, dmg) }));\n  regPost(key, selfHitPost(selfDmg));\n"
  ]
 ],
 "src/lib/game/engine.ts": [
  [
   "      const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n        // >>> v6703-retaliation-at-hit\n        blockedRetaliationNames(v, dIdx, nowHolder, nowCard, pool, 'damaged', rec.fieldWideQualifiedAtHit));\n        // <<< v6703-retaliation-at-hit\n      if (msg) v = addLog(v, msg, aIdx);\n",
   "      const msg = blockedRetaliationLog(v, dIdx, v.players[aIdx].active, pool,\n        blockedRetaliationNames(v, dIdx, nowHolder, nowCard, pool, 'damaged'));\n      if (msg) v = addLog(v, msg, aIdx);\n"
  ],
  [
   "    const prev = v._attackTimeFieldWideRetal;\n    // >>> v6703-deferred-retaliation-at-hit\n    v = fireFieldWideRetaliation({ ...v, _attackTimeFieldWideRetal: rec.fieldWide }, dIdx, pool, v.players[dIdx].active, rec.fieldWideQualifiedAtHit);\n    // <<< v6703-deferred-retaliation-at-hit\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; v = c; }\n",
   "    const prev = v._attackTimeFieldWideRetal;\n    v = fireFieldWideRetaliation({ ...v, _attackTimeFieldWideRetal: rec.fieldWide }, dIdx, pool, v.players[dIdx].active);\n    if (prev === undefined) { const c = { ...v }; delete c._attackTimeFieldWideRetal; v = c; }\n"
  ],
  [
   "      // >>> v6684-attack-energy-validation\n      // >>> v6703-attack-source\n      const preResult = runAttackPreWithEnergySelection(effectKey, preFn, workingState, aIdx, pool, action, attack);\n      // <<< v6703-attack-source\n      if (preResult.invalidEnergySelection) {\n",
   "      // >>> v6684-attack-energy-validation\n      const preResult = runAttackPreWithEnergySelection(effectKey, preFn, workingState, aIdx, pool, action);\n      if (preResult.invalidEnergySelection) {\n"
  ]
 ],
 "src/lib/game/types.ts": [
  [
   "  /**\n   * ⭐v6.703（審查 P2-2）：與 pendingCopyAttackKeys 一一對齊的「被借招式的原卡號＋招式索引」。\n   *   同名同招、不同印刷卡面不同（皮卡丘ex｜十萬伏特 M6a 要丟光能量、MC 不用）⇒ 借來的 POST 要讀被借的那一張。\n   *   ⚠ 單次 applyAction 內的暫時欄位（PRE push、POST shift），陣列裡是物件（Firestore 允許）。\n   */\n  pendingCopyAttackSources?: { cardId: string; attackIndex: number }[];\n  /** ⭐v6.703：POST 轉接呼叫被借招式的 POST 期間，標記「此刻在執行哪一張印刷的哪一招」（faceAttackEffect 讀它）。呼叫結束即清除。 */\n  _activeCopySource?: { cardId: string; attackIndex: number };\n  /**\n   * v2.124：END_TURN 中途若有 self-KO（中毒/灼傷/雪妖女冰冷之帳），剩餘 checkup\n",
   "  /**\n   * v2.124：END_TURN 中途若有 self-KO（中毒/灼傷/雪妖女冰冷之帳），剩餘 checkup\n"
  ],
  [
   "    fieldWide?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };\n    /** 多目標同時受傷時，這隻戰鬥寶可夢符合的反擊對象條件。 */\n    fieldWideQualifiedAtHit?: string[];\n  }>;\n",
   "    fieldWide?: { p1: FieldWideRetalHolderSnapshot[]; p2: FieldWideRetalHolderSnapshot[] };\n  }>;\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.703';\n",
   " */\nexport const VERSION = '6.702';\n"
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
  let text = revertV6704IfPresent(path, normEol(String(source)));
  const pairs = V6703_PAIRS[path];
  if (!pairs || !pairs.some(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6703 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
