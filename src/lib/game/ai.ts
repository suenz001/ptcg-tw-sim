/**
 * PTCG 規則型 AI
 *
 * getAIAction(state, pool) → 下一個應執行的 GameAction，或 null（代表無事可做）
 *
 * 策略優先序：
 *  1. 取獎賞卡
 *  2. 解析待選擇（自動選最佳）
 *  3. 送出新出場（被擊倒後）
 *  4. 主階段：進化 → 打基礎備戰 → 附能量 → 打訓練家 → 使用特性 → 攻擊 → 結束
 */

import { promoteWaitSeat } from './modal-slots';   // ⭐v6.539 雙方同時補位的順序
import type { Card, EnergyType } from '$lib/cards/types';
import type { GameState, GameAction, CardInstance, PendingSelection, PlayerState } from './types';
import {
  getAvailableAttacks, getEffectiveAttacks, getEvolvableTargets,
  getPlayableTrainers, getPlayableBasics,
  getUsableAbilities, canRetreat, isBasicPokemonCard,
  canBeInitialActiveCard, isRulePokemon,
  getEffectiveHP, canAffordAttack, isBasicEnergyOfType, getBasicEnergyType,
  totalEnergyUnits, energyUnitCounter, computeActiveRetreatCostFor, canEvolveOnto, canDeckEvolveOnto,   // ⭐v6.633
} from './engine';
// v4.949 Phase 2a：能量分配 role-aware
import { findMainAttackers } from './ai-roles';
import { pickFewestEnergyCards } from './energy-selection';
// >>> v6686-opponent-energy-ai-import
import { chooseOpponentEnergyReturn, hostEnergyCardsOfType } from './effects';
// <<< v6686-opponent-energy-ai-import
import { ATTACK_PRE_DISCARD_CHOICE, getEnergyDiscardUnits, preDiscardOptInThreshold, damageCounterCount, cardPrintsAbility } from './effects/_shared';   // ⭐v6.456 若希望全有或全無門檻（與引擎／畫面同一支）
// v6.202：「這隻場上寶可夢的這個特性此刻是否生效」中央述詞（v6.196 建立於 defense.ts）。
//   ai.ts 已經 import engine（engine 也 import defense）⇒ 不是新的相依方向、無循環風險。
import { hasEffectiveAbilityByInst } from './defense';
import { isAllPowerSoulBlocked, DISCARD_HAND_EFFECT } from './usable-gates';   // ⭐v6.528 全能靈魂（壯偉碩木候選）
import { activeEnergyDiscardCandidates, damageDistributeCandidates } from './selection-candidates';   // ⭐v6.523 能量 picker 候選與 UI 同一支；⭐v6.543 分配候選
import { evaluateSelectionFilter, isKnownSelectionFilter, isMegaExCard, isPokemonExCard, isGroupsFilter, sanitizeSelectionSet } from './selection-filter'; // v6.013/6.016 P1-1:deck-search/hand-discard/discard-search filter 中央求值器
// v6.038 批次4b：AI 打法表（離線由高勝率對局整理出的策略表）。載入與適用判定都在 ai-playbook.ts，
//   這裡只做**同步查詢**——getAIAction 是同步的，不能在決策路徑做 fetch。
//   ⚠沒有表時所有查詢一律回 0/false，決策與接線前**完全等價**（有守衛以自對局逐步比對證明）。
import { getPlaybook, benchScoreOf } from './ai-playbook';
// v6.039 批次4c：場面評估（引擎試打）。方向嚴格單向 ai.ts → ai-eval.ts → engine，
//   ai-eval 不得反向 import ai.ts（會造成 module-init 循環，見 v5.985 TDZ 事故）。
import { copyAttackCandidates } from './copy-attack';   // ⭐v6.553 借招候選唯一來源（leaf，不會成環）
import { actionLosesGameNow, actionWeakensAttackThisTurn, bestNowOutcome, estimateIfPromoted, evaluateAttack, isInSimResolve, isPointlessAttack, LOSE_SCORE, PRIZE_SCORE_UNIT, setSimSelectionResolver, type AttackEval } from './ai-eval';
// ⭐v6.429 呆呆王「牌庫頂借招」打法（站長說明）；只對場上／手上有會耀閃挑戰寶可夢的一方生效
import {
  isTopCopyPlayer, topCopyUser, bestKnownTopCopy, valueAsTop, pickCipherArrange,
  pickNightAcademyCard, shouldUseNightAcademy, hasValuableKnownTop, wouldDisturbKnownTop, drawingAbilitiesNow,
  canPayTopCopy, pickTopCopyEnergy, topCopyLineNeed, TOP_COPY_ATTACK_NAME,
} from './ai-slowking';
import { knownDeckTopIids } from './deck-top-known';
import { pickActiveEnergyUnlock, pickBenchEnergyAttach, aiAttachableHandEnergies } from './ai-energy';   // ⭐v6.432 戰鬥位有招可用時也附能量（給備戰）
// ⭐v6.429 試打時「自己的選擇視窗」交給同一個選擇器解完（批次 B1：選對手 1 隻打的招不再被估成 0 分）。
//   ai-eval 不能 import ai.ts（模組循環相依），所以由這裡註冊；autoResolveSelection 是 function 宣告（提升），此時已可呼叫。
setSimSelectionResolver((st, pl) => (st.pendingSelection ? autoResolveSelection(st, pl) : null));
// v6.191：Gust 系支援者卡名的單一來源（葉子模組，零 import ⇒ 不觸發 effects 註冊、無循環風險）。
import { GUST_SUPPORTER_NAMES } from './gust-supporters';
import { trainerTargetsWasted } from './effects/swap-immune';   // ⭐v6.771
import { planGust, isGustSupporter, gustTargetOutcomes, bestGustOutcome, plannedGustTarget } from './ai-gust';   // ⭐v6.436 老大的指令：打不打、拉誰（唯一判準）

// ── 主要入口 ──────────────────────────────────────────────────────────────────

// >>> v6676-ai-hot-blood
// （單獨一行 import，不動既有 import 區塊：舊版守衛的還原錨點綁在那裡）
import { applyAction } from './engine';   // ⭐v6.676 吉憲的熱血：讀引擎開出來的候選（不另寫一份判準）
import { cloneState as _v6676Clone, withIsolatedRandom as _v6676Iso } from './ai-eval';   // 試打一律複製盤面＋隔離亂數（與 ai-eval 模擬同規矩）
/**
 * ⭐v6.676 吉憲的熱血打出去之後，能選的寶可夢是不是只有自己的戰鬥寶可夢？
 *   候選直接讀引擎打出這張卡開出來的選擇視窗（與玩家畫面同一份候選，不另寫屬性判準）；只有這張卡才試打。
 */
export function aiHotBloodOnlyActive(state: GameState, me: 0 | 1, iid: string, pool: Map<string, Card>): boolean {
  const inst = state.players[me].hand.find((c) => c.iid === iid);
  if (!inst || pool.get(inst.cardId)?.name !== '吉憲的熱血') return false;
  try {
    const r = _v6676Iso(() => applyAction(_v6676Clone(state), { type: 'PLAY_TRAINER', iid }, pool)) as GameState | { state: GameState };
    const after = (r && 'state' in r ? r.state : r) as GameState;
    const ps = after?.pendingSelection;
    if (ps?.effectKey !== 'm7-hot-blood-return') return false;
    const v = (ps.params?.validIids ?? []) as string[];
    const act = state.players[me].active?.iid;
    return v.length > 0 && !!act && v.every((x) => x === act);
  } catch { return false; }
}
// <<< v6676-ai-hot-blood

// >>> v6689-ai-attack-picker
function pickBattleAttack(
  state: GameState, pool: Map<string, Card>, myIdx: 0 | 1, _tc: boolean, _tcProtect: boolean,
): GameAction | undefined {
  const player = state.players[myIdx];
  // 攻擊（選傷害最高的）
  const atkIdxs = getAvailableAttacks(state, pool);
  if (atkIdxs.length > 0 && player.active) {
    const card = pool.get(player.active.cardId);
    // v2.214：用 effective list（含工具上寫的招式），attackIndex 對應到合併後 list
    const eff = getEffectiveAttacks(state, player.active, pool);
    // v2.141 評估招式潛在傷害 — 處理「暗黑底牌」這類複製招式
    //   原本只看 attacks[i].damage，但暗黑底牌 damage='' 會被低估為 0。
    //   改為：暗黑底牌時，跨備戰所有 N寶可夢的招式找最強 damage 作為估值。
    const estimateDamage = (atkIdx: number): number => {
      const atk = eff[atkIdx]?.atk;
      if (!atk) return 0;
      const printedDmg = parseInt(atk.damage ?? '0') || 0;
      if (printedDmg > 0) return printedDmg;
      // 暗黑底牌（N的索羅亞克ex）— 估算備戰最強招式
      if (card?.name === 'N的索羅亞克ex' && atk.name === '暗黑底牌') {
        // ⭐v6.553（審查 P3-3）：改走借招候選唯一來源（排除冷卻、使用條件；v6.558 起借用方的名稱鎖不影響借招），不再手寫一份枚舉（Rule 38）
        return copyAttackCandidates('N的索羅亞克ex|暗黑底牌', state, myIdx, pool).reduce((m, c) => Math.max(m, c.damage), 0);
      }
      return 0;
    };
    // ── v6.040 批次4d：選招改用「引擎試打後的盤面差」評分 ────────────────
    // 舊版只比 `estimateDamage`（印刷傷害），完全看不到弱點×2、減傷、免疫，
    // 也看不到「這一擊拿幾張獎賞」與「我付出什麼代價」。
    // 新版的收益／代價全部讀自引擎試打的盤面差，AI 不解讀卡面文字：
    //   收益＝新增的待取獎賞（自動涵蓋 ex=2／Mega ex=3／一擊多殺）＋對手全場傷害增量
    //   代價＝丟掉的能量、自身反衝傷害、下回合不能攻擊
    const _oppIdx = (1 - myIdx) as 0 | 1;
    const _oppActive = state.players[_oppIdx].active;
    const _oppRem = _oppActive ? _remHP(_oppActive, pool, state) : 0;
    // ⭐v6.429 牌庫頂已知（自己擺的）時，耀閃挑戰逐招試打「借哪一招」，選中的記下來放進 ATTACK 動作
    const _copyChoice = new Map<number, { pokeIid: string; attackIndex: number }>();
    // ⭐v6.430（批次 C）每一招最近一次的試打結果（「打不動」判定用；借招那條路徑記 null＝不當成打不動）
    const _evOf = new Map<number, AttackEval | null>();
    const _scoreOf = new Map<number, number>();   // 每一招最近一次的評分（批次 C 換招用）
    const _scoreRaw = (atkIdx: number): number => {
      if (_tc && eff[atkIdx]?.atk?.name === TOP_COPY_ATTACK_NAME) {
        const kt = bestKnownTopCopy(state, myIdx, atkIdx, pool);
        if (kt && kt.ok && !kt.unresolved) { _copyChoice.set(atkIdx, kt.choice); _evOf.set(atkIdx, null); return kt.score; }   // null＝不當成打不動
      }
      const ev = evaluateAttack(state, myIdx, atkIdx, pool);
      _evOf.set(atkIdx, ev);
      // ⚠會開選擇視窗的招（暗黑底牌等）在試打當下傷害還沒結算 → 試打值會嚴重低估。
      //   這類招退回舊的 estimateDamage 估值，並換算成同一個評分尺度：
      //   估計傷害打得死對手戰鬥位就補上一張獎賞的份量，否則只算傷害。
      //   不換算尺度的話，「能擊倒」的招（分數上千）會永遠輾過暗黑底牌（分數幾百）。
      if (!ev.ok || ev.unresolved) {
        const est = estimateDamage(atkIdx);
        // ⚠fallback 判定「打得死」時只補**一張**獎賞的份量，不再加上 est ——
        //   否則會超過真正試打出來的擊倒分數（打 ex 明明值 2 張獎賞），
        //   AI 反而會選開選擇視窗的那一招而放掉真的能擊倒的招。
        //   fallback 只有印刷傷害可用，不知道對手值幾張獎賞，保守給 1 張。
        // >>> v6552-ai-fallback-cost
        // ⭐v6.552（審查 P2-1）：試打停在對手的選擇視窗（推倒等）時傷害端改用印刷估值，但**代價端**（自己被反擊打倒送出的獎賞、
        //   受傷反擊的傷害）試打已經算得出來（v6.551 afterForSelf）⇒ 扣回去；會直接輸 ⇒ 排到最後（與試打評分同一個常數）。
        if (ev.ok && ev.gameLost) return LOSE_SCORE;
        const _fb = (_oppRem > 0 && est >= _oppRem) ? PRIZE_SCORE_UNIT : est;
        return ev.ok ? _fb - ev.costScore : _fb;
        // <<< v6552-ai-fallback-cost
      }
      return ev.score;
    };
    const scoreOfAttack = (atkIdx: number): number => { const v = _scoreRaw(atkIdx); _scoreOf.set(atkIdx, v); return v; };
    let best = atkIdxs.reduce((prev, cur) => {
      return scoreOfAttack(cur) > scoreOfAttack(prev) ? cur : prev;
    });
    // 只有一招可用時 reduce 不會呼叫 scoreOfAttack ⇒ 借招選擇沒有算到；補算一次（只在牌庫頂借招打法時）
    if (_tc && eff[best]?.atk?.name === TOP_COPY_ATTACK_NAME && !_copyChoice.has(best)) scoreOfAttack(best);
    // ⭐v6.430（批次 C）「打不動」偵測：**每一招**都是引擎接受、沒擊倒、沒拿獎賞、對手零傷害、盤面沒有任何其他變化、
    //   也沒用到亂數（isPointlessAttack，中央判定在 ai-eval）⇒ 不出招，落到下面的撤退換人；撤退也不成立才結束回合。
    //   舊版一定 return ATTACK（reduce 永遠選得出一招），對手完全免疫時會一直空打、永遠走不到換人。
    //   只有一招可用時 reduce 沒有試打過 ⇒ 補試打一次。
    if (!_evOf.has(best)) scoreOfAttack(best);
    const _pointless = atkIdxs.every(i => _evOf.has(i) && isPointlessAttack(_evOf.get(i)));
    // ⭐v6.430（fable 審查 A①）選中的那招打不動、但另有一招「有其他效果、評分不是負的」（例：溶食獸 對 本回合不受傷害的對手，
    //   口水 0 分打不動、毒之氣息 0 分但會讓對手中毒；reduce 平手取第一招 ⇒ 舊版會空打口水）⇒ 改出那一招。
    //   負分的招（代價大於量得到的收益）不換過去，維持原選擇。
    if (!_pointless && isPointlessAttack(_evOf.get(best))) {
      const alt = atkIdxs
        .filter(i => i !== best && !isPointlessAttack(_evOf.get(i)) && (_scoreOf.get(i) ?? -Infinity) >= 0)
        .sort((a, b) => (_scoreOf.get(b) ?? 0) - (_scoreOf.get(a) ?? 0))[0];
      if (alt !== undefined) best = alt;
    }
    // ⭐v6.429 牌庫頂借招：戰鬥位不是會耀閃挑戰的寶可夢（例：超級袋獸ex 剛用完使者衝刺），而牌庫頂已擺好目標、
    //   可以免費撤退（拉帝亞斯ex｜天空徑線）、換上去打得比現在好 ⇒ 先撤退換呆呆王（站長說明的打法）
    if (_tcProtect && player.active && !pool.get(player.active.cardId)?.attacks?.some(a => a.name === TOP_COPY_ATTACK_NAME)
        && canRetreat(state, pool) && computeActiveRetreatCostFor(state, myIdx, pool) === 0) {
      const user = topCopyUser(state, myIdx, pool);
      const topIid = knownDeckTopIids(state, myIdx)[0];
      if (user && topIid && user.iid !== player.active.iid) {
        const v = valueAsTop(state, myIdx, topIid, pool);
        if (canPayTopCopy(state, myIdx, user, pool) && v > scoreOfAttack(best)) {
          return { type: 'RETREAT', newActiveIid: user.iid };
        }
      }
    }
    // v3.883：AI 對 PRE_DISCARD_CHOICE 招式自動填 discardedEnergyIids
    //   目前只處理「若希望，選擇 N 個能量…。這個情況下…」的全有或全無型（spec.optInThreshold，例：激流水泵）——
    //   對手有備戰時自動啟用（多一段備戰傷害很值得）。
    //   ⭐v6.456：門檻改呼叫中央 preDiscardOptInThreshold（與引擎、畫面同一支）＝ min(N, 身上可付單位)；
    //     原本這裡寫死「太晶＋璀璨結晶 2、否則 3」且用張數比，借招／特殊能量時與引擎不一致。
    //     付款挑法：依序累加能量單位直到達門檻（單位 host-aware，與引擎 getEnergyDiscardUnits 同源）。
    let aiDiscardedEnergyIids: string[] | undefined;
    const bestAtk = eff[best]?.atk;
    if (bestAtk && player.active && !_copyChoice.get(best)) {
      // ⭐v6.456（審查應修 2）：key 用 getEffectiveAttacks 給的 sourceCardName（工具招式時是工具名），與畫面同源
      const _srcName = eff[best]?.sourceCardName ?? '';
      const _spec = ATTACK_PRE_DISCARD_CHOICE.get(`${_srcName}|${bestAtk.name}`);
      const oppBench = state.players[(1 - myIdx) as 0 | 1].bench.length;
      if (_spec?.optInThreshold !== undefined && oppBench > 0) {
        const act = player.active;
        const unitsOf = (e: CardInstance) => getEnergyDiscardUnits(e.cardId, act, pool, state, myIdx);
        const avail = act.energyAttached.reduce((n, e) => n + unitsOf(e), 0);
        const need = preDiscardOptInThreshold(_spec, avail) ?? 0;
        if (need > 0) {
          // ⭐v6.456（審查建議 6）：最小組合——由大到小累加到門檻，再拿掉「拿掉後仍達標」的多餘張（與畫面的最小組合規則一致）
          const sorted = [...act.energyAttached].sort((x, y) => unitsOf(y) - unitsOf(x));
          const picked: CardInstance[] = []; let got = 0;
          for (const e of sorted) { if (got >= need) break; picked.push(e); got += unitsOf(e); }
          for (let k = picked.length - 1; k >= 0; k--) { const u = unitsOf(picked[k]); if (got - u >= need) { got -= u; picked.splice(k, 1); } }
          if (got >= need) aiDiscardedEnergyIids = picked.map((e) => e.iid);
        }
      }
    }
    // ⭐v6.430（批次 C）每一招都打不動 ⇒ 不出招（判定在上面，這裡只是出口）
    // ⭐v6.552（v6552-ai-fallback-cost）：每一招都會讓自己直接輸（分數壓底 -1e12）⇒ 也不出招（落到撤退換人／結束回合）
    const _allLose = atkIdxs.every(i => (_scoreOf.get(i) ?? 0) <= LOSE_SCORE / 10);
    if (!_pointless && !_allLose) {
      const _cc = _copyChoice.get(best);
      if (_cc) return { type: 'ATTACK', attackIndex: best, copyAttackChoice: _cc };
      return aiDiscardedEnergyIids
        ? { type: 'ATTACK', attackIndex: best, discardedEnergyIids: aiDiscardedEnergyIids }
        : { type: 'ATTACK', attackIndex: best };
    }
  }
}
// <<< v6689-ai-attack-picker

export function getAIAction(
  state: GameState,
  pool: Map<string, Card>,
  myIdx: 0 | 1 = state.activePlayerIndex
): GameAction | null {
  if (state.phase === 'game-over') return null;

  // ── Setup 階段：使用 AI 自己的 index（雙方同時操作） ─────────────────────
  if (state.phase === 'setup') {
    return handleSetupAI(state, pool, myIdx);
  }
  if (state.phase !== 'playing') return null;

  // ── 以下動作無論是否輪到我，只要「是我要做的」就要處理 ───────────────
  // 1a. 待選擇必須優先解析：engine 在 pendingSelection 存在時只接受 RESOLVE_SELECTION。
  // v2.335：若 active 同時為 null（例如招式效果/反彈傷害造成自 KO，但招式還有搜牌 pending），
  //   也必須先完成 pendingSelection，再送新戰鬥寶可夢；否則 AI 會重送 SEND_NEW_ACTIVE 被 engine 拒絕。
  if (state.pendingSelection) {
    if (state.pendingSelection.actorIdx === myIdx) return autoResolveSelection(state, pool);
    return null;
  }

  // 1b. 我作為防守方，active 被擊倒 → 送新出場
  //   ⭐v6.539：雙方同時要補位、我是等待方（下一個回合的玩家先放）⇒ 先不送（engine 也會退回）
  if (state.players[myIdx].active === null && state.players[myIdx].bench.length > 0
      && promoteWaitSeat({ phase: state.phase, players: state.players, activePlayerIndex: state.activePlayerIndex }) !== myIdx) {
    return {
      type: 'SEND_NEW_ACTIVE',
      iid: pickBestActive(state.players[myIdx].bench, pool, state).iid,
      senderIdx: myIdx,
    };
  }

  // 2. 取獎賞卡（v2.98：移到 activePlayerIndex gate 之前 — owner 在對手回合也可取）
  const aiPending = state.pendingPrizes?.[myIdx] ?? 0;
  if (aiPending > 0) {
    return { type: 'TAKE_PRIZES', count: aiPending, playerIdx: myIdx };
  }

  // ── 以下只在輪到我時處理 ─────────────────────────────────────────────
  if (state.activePlayerIndex !== myIdx) return null;

  const player = state.players[myIdx];

  // 4. END 階段 → 結束回合
  if (state.turnPhase === 'end') {
    // Bug fix (#21): 席多藍恩打死喵喵ex後 — 若對手 active 為空（尚未送出新寶可夢），
    // 不能 END_TURN，否則 engine 會拒絕並讓 AI 陷入無限迴圈。
    const dIdx = (1 - myIdx) as 0 | 1;
    if (state.players[dIdx].active === null) return null;
    return { type: 'END_TURN' };
  }

  if (state.turnPhase !== 'main') return null;

  // ⭐v6.516 對手的戰鬥場空著（例：我方特性在自己回合打倒了對手的戰鬥寶可夢）⇒ 等對手補位，不出任何動作。
  //   引擎在補位前會退回所有其他動作（v6515-promote-first），不等的話 AI 會一直送被退回的動作。
  {
    const _dIdx = (1 - myIdx) as 0 | 1;
    if (state.players[_dIdx].active === null && state.players[_dIdx].bench.length > 0) return null;
  }

  // ── 主階段決策 ───────────────────────────────────────────────────────────

  // ⭐v6.429「牌庫頂借招」打法的狀態（其他牌組 _tc=false，下面每一處改動都不生效）
  const _tc = isTopCopyPlayer(state, myIdx, pool);
  // >>> v6689-ai-second-attack
  const _tcProtect = _tc && hasValuableKnownTop(state, myIdx, pool);
  // 第一次招式後跳過一般主階段。選招仍走既有評分，沒有合適招式可直接結束。
  if (state.festivalDancePendingSecondAttack?.idx === myIdx) {
    return pickBattleAttack(state, pool, myIdx, _tc, _tcProtect) ?? { type: 'END_TURN' };
  }
  // <<< v6689-ai-second-attack
  // 牌組裡有會耀閃挑戰的寶可夢（場上還沒有也算）：暗碼迷的解讀要留給擺牌庫頂用，不要當一般支援者打掉
  //   （牌庫＋獎賞卡一起看＝牌組清單扣掉看得到的，玩家本來就知道；不單看牌庫）
  const _tcDeck = _tc || [...player.hand, ...player.deck, ...player.prizes].some(c => pool.get(c.cardId)?.attacks?.some(a => a.name === TOP_COPY_ATTACK_NAME));

  // ⭐v6.740 小秘書 AI 強化（實驗 2～14）只在小秘書量測過的兩副牌生效（超級路卡利歐Z／巨金怪、多龍巴魯托／火焰雞）。
  //   其他牌組維持原本行為：它們沒有量測過，不能讓沒驗證過的改動影響（評估只能否決不能認可）。
  const _museAxis = isLucarioZMetagross(player, pool) || isBlazikenDragapult(player, pool);
  // 進化
  const evoTargets = getEvolvableTargets(state, pool).filter(t => {
    if (!_museAxis) return true;   // ⭐v6.740：限兩副量測過的牌
    // 實驗3b（2026-12-20 Chang）：金屬怪是填能引擎（金屬製造者），不急著進化巨金怪。
    //   保留金屬怪，只在：場上還有另一隻金屬怪接續製造／該金屬怪鋼≥3（金屬之錘將成）／
    //   它在戰鬥場／我方獎勵剩≤2（終局集中）時才進化。
    const from = [player.active, ...player.bench].find(c => c?.iid === t.fromIid);
    // ⭐v6.740：只認印有「金屬製造者」的金屬怪（同名其他印刷沒有這個特性；test-v6257 E2）
    if (!from || pool.get(from.cardId)?.name !== '金屬怪' || !cardPrintsAbility(pool.get(from.cardId), '金屬製造者')) return true;
    const toName = pool.get(player.hand.find(c => c.iid === t.toIids[0])?.cardId ?? '')?.name;
    if (toName !== '巨金怪') return true;
    const otherMetang = player.bench.some(c => c.iid !== from.iid && cardPrintsAbility(pool.get(c.cardId), '金屬製造者') && pool.get(c.cardId)?.name === '金屬怪');
    const steel = hostEnergyCardsOfType(from, 'Metal', pool).length;   // ⭐v6.740：走中央 host-aware 述詞（基本鋼能量結果相同）
    return otherMetang || steel >= 3 || player.active?.iid === from.iid || player.prizes.length <= 2;
  });
  if (evoTargets.length > 0) {
    // 實驗9（2026-12-21）：進化優先序——原本取第一個目標無判準。主攻線二階/最終型優先
    //   （多龍巴魯托ex/火焰雞ex/超級路卡利歐Zex/巨金怪）> 主攻線一階（多龍奇/力壯雞/金屬怪）
    //   > 其他；同級戰鬥場優先、已附能量多者優先（接力線先成型）。
    const evoScore = (t: typeof evoTargets[number]): number => {
      const toName = pool.get(player.hand.find(c => c.iid === t.toIids[0])?.cardId ?? '')?.name ?? '';
      const from = [player.active, ...player.bench].find(c => c?.iid === t.fromIid);
      let s = 0;
      if (['多龍巴魯托ex', '火焰雞ex', '超級路卡利歐Zex', '巨金怪'].includes(toName)) s += 300;
      else if (['多龍奇', '力壯雞', '金屬怪'].includes(toName)) s += 200;
      else if (toName.endsWith('ex')) s += 100;
      if (player.active?.iid === t.fromIid) s += 10;
      s += (from?.energyAttached.length ?? 0);
      return s;
    };
    const t = _museAxis ? [...evoTargets].sort((a, b) => evoScore(b) - evoScore(a))[0] : evoTargets[0];   // ⭐v6.740：其他牌組維持取第一個
    return { type: 'EVOLVE', fromIid: t.fromIid, toIid: t.toIids[0] };
  }

  // 打基礎寶可夢到備戰
  // v2.142：原本 < 4 — 對「需要備戰多樣性」的牌組（N索羅亞克 / 火箭隊烏鴉頭頭 等）
  //   太保守。改為 < 5 放滿備戰，但**特別偏好「能進化」或「N/火箭隊冠名」的基礎**，
  //   讓 N 索羅亞克 暗黑底牌 / 火箭羽毛 / R指令 等「依賴備戰多寶可夢」招式更強。
  if (player.bench.length < 5) {
    // 實驗5（2026-12-20 小秘書）dominated-action mask：謝米（花之帷幔防特性傷害）只在對手場上
    //   有特性傷害威脅（願增猿/黑夜魔靈/彷徨夜靈）時才下備戰；無威脅下備戰＝白送獎勵靶＋占位。
    //   ⚠ v6.740 查卡面（static/cards 14672）：花之帷幔是「自己的備戰寶可夢（擁有規則的除外）不會受到對手**招式**的傷害」，
    //     不是防特性；上面三隻的特性（移動／放置傷害指示物）它擋不到。這條是小秘書量測有效的行為，先原樣保留（只限兩副牌），
    //     判準的理由待小秘書重新確認。
    const _oppField = [state.players[(1 - myIdx) as 0 | 1].active, ...state.players[(1 - myIdx) as 0 | 1].bench];
    const _abilityDmgThreat = _oppField.some(c => c && ['願增猿', '黑夜魔靈', '彷徨夜靈'].includes(pool.get(c.cardId)?.name ?? ''));
    const basics = getPlayableBasics(state, pool).filter(iid => {
      const inst = player.hand.find(c => c.iid === iid);
      if (_museAxis && inst && cardPrintsAbility(pool.get(inst.cardId), '花之帷幔') && pool.get(inst.cardId)?.name === '謝米' && !_abilityDmgThreat) return false;   // ⭐v6.740：限兩副量測過的牌
      return true;
    });
    if (basics.length > 0) {
      // 排序：能進化的優先 → 冠名前綴（N的/火箭隊的/竹蘭的等）優先 → HP 高優先
      const handEvolutionTargets = new Set<string>();
      for (const inst of player.hand) {
        const c = pool.get(inst.cardId);
        if (c?.supertype === 'Pokemon' && c.evolvesFrom) handEvolutionTargets.add(c.evolvesFrom);
      }
      // v6.038：打法表的備戰優先序（若這副牌有適用的表）。
      //   ⚠原本的排序只看「能不能進化」「卡名有沒有冠名前綴」「HP 高不高」——
      //     完全不知道「備戰放什麼決定了主攻手能打出什麼」。以 N的索羅亞克ex 為例：
      //     暗黑底牌是複製**備戰區「N的寶可夢」**的招式，備戰有沒有 N的捷克羅姆
      //     決定了它能不能用 2 顆惡能量打出 250（那招原本要 4 顆異色）——
      //     而捷克羅姆 HP130 在舊排序裡贏不過任何一隻高 HP 的基礎。
      const pbForBench = getPlaybook();
      const score = (iid: string): number => {
        const inst = player.hand.find(c => c.iid === iid);
        if (!inst) return 0;
        const card = pool.get(inst.cardId);
        if (!card) return 0;
        let s = card.hp ?? 0;
        if (handEvolutionTargets.has(card.name)) s += 1000; // 大幅優先能進化的
        if (/^(N的|火箭隊的|竹蘭的|阿響的|莉莉艾的|火箭隊)/.test(card.name)) s += 500; // 冠名次優先
        // 打法表分數放在最高位（×10000 蓋過上面所有項），表內未列到的卡加 0 →
        //   **沒有表時整條加法為 +0，排序與接線前逐位相同**。表只負責「拉高它在乎的卡」，
        //   其餘順序仍由原本的通用規則決定（表不需要窮舉整副牌）。
        s += benchScoreOf(pbForBench, card.name) * 10000;
        return s;
      };
      const sorted = [...basics].sort((a, b) => score(b) - score(a));
      return { type: 'PLAY_BASIC', iid: sorted[0] };
    }
  }

  // 附加能量（附到出场宝可梦，若无则附备战）
  // v2.357 修复：
  //   1. 只有在「当前没有任何招式可发」时才附能量，避免招式已够能时继续乱填。
  //   2. 选择能量时优先选「与宝可梦属性匹配」的能量，减少填错属性的问题。
  // v3.43 魔靈多龍：火/超 → 多龍系（滿 1F+1P 為止），惡 → 願增猿（1 顆），其他不填。
  // ⭐v6.429 牌庫頂借招：能量先給會耀閃挑戰的寶可夢（戰鬥位優先），附到付得起為止
  if (_tc && !player.energyAttachedThisTurn && player.active) {
    const users = [player.active, ...player.bench].filter((c): c is CardInstance => !!c
      && !!pool.get(c.cardId)?.attacks?.some(a => a.name === TOP_COPY_ATTACK_NAME) && !c.cantAttachEnergyThisTurn);
    // 付不付得起一律問中央 canAffordAttack（host-aware），挑哪張能量交給 pickTopCopyEnergy（屬性走中央 energyProvidesType）
    const needy = users.filter(c => !canPayTopCopy(state, myIdx, c, pool));
    const tgt = needy.find(c => c.iid === player.active?.iid) ?? needy.sort((a, b) => b.energyAttached.length - a.energyAttached.length)[0];
    if (tgt) {
      const en = pickTopCopyEnergy(state, myIdx, tgt, pool, _tcProtect, autoResolveSelection);
      if (en) return { type: 'ATTACH_ENERGY', energyIid: en.iid, targetIid: tgt.iid };
    }
  }
  if (!player.energyAttachedThisTurn && player.active) {
    if (isMarruneDragapult(player, pool) || isBlazikenDragapult(player, pool)) {
      const dragapultAct = dragapultEnergyAction(state, player, pool, myIdx);
      if (dragapultAct) return dragapultAct;
    } else if (isLucarioZMetagross(player, pool)
      // ⭐v6.740（審查 P3）手上沒有基本【鋼】能量時（玩家自組的同軸牌組帶別種能量）回到通用附能邏輯，不整回合不附
      && aiAttachableHandEnergies(state, myIdx, pool).some(e => getBasicEnergyType(pool.get(e.cardId)) === 'Metal')) {
      const lucAct = lucarioZEnergyAction(state, player, pool, myIdx);
      if (lucAct) return lucAct;
      // 沒目標 → 跳過附能量（不亂填、不超填）
    } else {
    const availableAttacks = getAvailableAttacks(state, pool);
    // 若已有招式可发，不附能量（能量应留给真正需要的宝可梦）
    if (availableAttacks.length > 0) {
      // ⭐v6.432 戰鬥位有招可用時，舊版整回合不附能量（備戰永遠等不到能量；全預組 16% 的回合收尾因此少附一次）。
      //   現在改附給**備戰**裡還有招付不起的寶可夢（主打手優先；中央判定見 ai-energy.ts）；戰鬥位的行為不變。
      // ⭐v6.433 但如果再附 1 個能量就能讓戰鬥位多出一招更好的（試打分數更高），這回合的能量先給戰鬥位
      const _ap = pickActiveEnergyUnlock(state, myIdx, pool);
      if (_ap) return { type: 'ATTACH_ENERGY', energyIid: _ap, targetIid: player.active.iid };
      const _bp = pickBenchEnergyAttach(state, myIdx, pool);
      if (_bp) return { type: 'ATTACH_ENERGY', energyIid: _bp.energyIid, targetIid: _bp.targetIid };
    } else {
      // v4.949 Phase 2a: role-aware 能量分配（保守版）
      //   舊版：在 active 沒招可發時，把能量附給 active。
      //   新版：在 active 沒招可發時，優先找 bench 上有 main-attacker（heuristic
      //         分類為「主打手」的寶可夢，HP≥210 + dmg≥150 + rule-box）→ 附給它；
      //         沒主打手或主打手能量已滿（≥ maxAttackCost）→ 附 active（同舊版）。
      //
      //   效果：bench 上養主打手時不再被忽略；典型情境是 utility active（如 N 的
      //   索羅亞克ex 抽牌位）+ bench 主打手（多龍巴魯托ex），讓能量正確流向打手。
      //
      //   保守設計：findMainAttackers 找不到時 100% fallback 舊行為（附 active）。
      //   heuristic 沒覆蓋的牌組行為完全一致，避免退化風險。
      const allMyPokemon: CardInstance[] = [
        ...(player.active ? [player.active] : []),
        ...player.bench,
      ];
      const mainAttackers = findMainAttackers(allMyPokemon, null, pool);
      // 過濾「能量已滿」的主打手（避免無謂堆能量）
      const needyMains = mainAttackers.filter(inst => {
        // v5.151：朽木妖|詛咒根等鎖能量招式設 cantAttachEnergyThisTurn → 過濾，避免 AI 無限 retry
        if (inst.cantAttachEnergyThisTurn) return false;
        const card = pool.get(inst.cardId);
        if (!card?.attacks?.length) return false;
        const maxCost = Math.max(...card.attacks.map(a => a.cost?.length ?? 0));
        return inst.energyAttached.length < maxCost;
      });
      // 目標：能量最少的主打手 / fallback active
      // v5.151：fallback active 若被鎖能量，視為無 needy target，跳過 attach
      const fallbackActive = player.active && !player.active.cantAttachEnergyThisTurn ? player.active : null;
      const target: CardInstance | null = needyMains.length > 0
        ? needyMains.reduce((min, c) =>
            c.energyAttached.length < min.energyAttached.length ? c : min)
        : fallbackActive;
      if (!target) {
        // v5.151：找不到合法 attach target（active 被鎖+無 needy bench）→ 跳出 attach 邏輯進 trainer
      } else {
      const targetCard = pool.get(target.cardId);
      const targetType = targetCard?.pokemonType;
      // 从手牌中找能量：有匹配属性优先，否则随便拿一张
      const energyCandidates = aiAttachableHandEnergies(state, myIdx, pool);   // ⭐v6.672 扣掉被鎖住的特殊能量（血紅恐懼）
      const energyInHand = energyCandidates.find(c => {
        const ec = pool.get(c.cardId);
        if (!ec) return false;
        // 优先选属性匹配的（target 屬性）
        return ec.pokemonType === targetType ||
          ec.name.includes(`【${targetType}】`);
      }) ?? energyCandidates[0]; // 没有匹配的就用第一张
      // v5.214 Bug 4：target 有 cantAttachEnergyThisTurn (詛咒根等) → 跳過避免 AI 死循環
      //   v5.151 已修 fire/psy/dark/dragapult fallback 3 處，這個主路徑漏修。
      if (energyInHand && !target.cantAttachEnergyThisTurn) {
        return { type: 'ATTACH_ENERGY', energyIid: energyInHand.iid, targetIid: target.iid };
      }
      } // v5.151: close target null check else block
    }
    } // close non-dragapult else
  }

  // 打訓練家（支援者先，再物品）
  let trainerIids = getPlayableTrainers(state, pool);
  // ⭐v6.771 牌庫 0 張時丹瑜／青木的手法只會丟光自己的手牌 ⇒ 不打
  if (state.players[myIdx].deck.length === 0) trainerIids = trainerIids.filter(iid => !DISCARD_HAND_EFFECT.includes(pool.get(state.players[myIdx].hand.find(c => c.iid === iid)?.cardId ?? '')?.name ?? ''));
  // ⭐v6.771 對手只剩不受影響的目標（引擎允許打出、但沒有效果）⇒ 不白打（唯一判準 trainerTargetsWasted）
  trainerIids = trainerIids.filter(iid => !trainerTargetsWasted(
    pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name ?? '', state, myIdx, pool));
  // ⭐v6.429 牌庫頂借招：已擺好的借招目標不可以被抽走／洗掉 ⇒ 會弄掉它的訓練家先不打
  if (_tcProtect) {
    trainerIids = trainerIids.filter(iid => !wouldDisturbKnownTop(state, myIdx, { type: 'PLAY_TRAINER', iid }, pool, autoResolveSelection));
  }
  // ⭐v6.429 牌庫頂借招：會耀閃挑戰的寶可夢付得起、牌庫頂還沒擺好 ⇒ 暗碼迷的解讀優先（把目標擺到牌庫頂）
  const _tcUser = _tc ? topCopyUser(state, myIdx, pool) : null;
  const _tcReady = !!_tcUser && !_tcProtect && (() => {
    if (!canPayTopCopy(state, myIdx, _tcUser!, pool) || _tcUser!.cantAttackThisTurn) return false;
    // 牠不在戰鬥位 ⇒ 這回合必須能免費換上去（否則擺好的牌庫頂會在下回合開頭被抽走，白擺）
    if (player.active?.iid !== _tcUser!.iid) return canRetreat(state, pool) && computeActiveRetreatCostFor(state, myIdx, pool) === 0;
    return true;
  })();
  const _cipherIid = _tcReady ? trainerIids.find(iid => pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name === '暗碼迷的解讀') : undefined;
  // 還沒準備好（會耀閃挑戰的寶可夢不在場、能量不夠、或換不上去）⇒ 暗碼迷的解讀先留在手上，不要白擺。
  //   例外：場上有進化前、手上沒有能進化的呆呆王、又沒有別的支援者可打 ⇒ 用它把呆呆王擺到牌庫頂（下回合抽到）
  // ⭐v6.434（站長打法 1）：「暗碼迷的解讀 搭配 使者衝刺 可以快速找到呆呆王」——
  //   場上還沒有會耀閃挑戰的寶可夢、手上也沒有呆呆王時，先用暗碼迷的解讀把呆呆王（場上沒有呆呆獸時連呆呆獸）擺到牌庫頂，
  //   再用抽牌特性（超級袋獸ex｜使者衝刺，抽 2 張）當回合抽上來。
  //   ① 擺好之後（牌庫頂已知、裡面有會耀閃挑戰的寶可夢或牠的進化前）⇒ 馬上用抽牌特性，免得接著打的物品（寶可平板等）把牌庫洗掉。
  const _line = _tcDeck ? topCopyLineNeed(state, myIdx, pool) : null;
  const _tcSetupNeed = !!_line && (_line.needEvo || _line.needBasic);
  if (_tcSetupNeed) {
    // 缺什麼：呆呆王（needEvo）／呆呆獸（needBasic）。已知牌庫頂最上面 2 張（使者衝刺抽得到的）裡有缺的那張 ⇒ 馬上抽
    const _topNow = knownDeckTopIids(state, myIdx);
    const _topHasLine = _topNow.slice(0, 2).some(iid => {
      const n = pool.get(player.deck.find(d => d.iid === iid)?.cardId ?? '')?.name;
      return (_line!.needEvo && n === _line!.evoName) || (_line!.needBasic && n === _line!.basicName);
    });
    if (_topHasLine) {
      const draws = drawingAbilitiesNow(state, myIdx, pool);
      if (draws.length) return { type: 'USE_ABILITY', iid: draws[0].iid, abilityIndex: draws[0].abilityIndex };
    }
    // ② 還沒擺：手上有暗碼迷的解讀、這回合還能打支援者、而且有抽牌特性可以接著抽 ⇒ 先打暗碼迷的解讀（比其他支援者優先）
    if (!player.supporterPlayedThisTurn && player.deck.length > 2) {
      const _cipherSetup = trainerIids.find(iid => pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name === '暗碼迷的解讀');
      if (_cipherSetup && drawingAbilitiesNow(state, myIdx, pool).length) return { type: 'PLAY_TRAINER', iid: _cipherSetup };
    }
  }
  if (_tcDeck && !_tcReady) {
    const nameOf = (iid: string) => pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name;
    const cipher = trainerIids.filter(iid => nameOf(iid) === '暗碼迷的解讀');
    if (cipher.length) {
      const otherSupporter = trainerIids.some(iid => nameOf(iid) !== '暗碼迷的解讀'
        && pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.subtype === 'Supporter');
      const evoInHand = player.hand.some(h => pool.get(h.cardId)?.attacks?.some(a => a.name === TOP_COPY_ATTACK_NAME));
      const setupUseful = !otherSupporter && !evoInHand && !topCopyUser(state, myIdx, pool);
      if (!setupUseful) trainerIids = trainerIids.filter(iid => nameOf(iid) !== '暗碼迷的解讀');
    }
  }
  if (_cipherIid) {
    // 站長的打法：先用抽牌特性（超級袋獸ex｜使者衝刺）抽完，再擺牌庫頂 ⇒ 擺好之後才不會被抽走
    if (player.hand.length < 8 && player.deck.length > 5) {
      const draws = drawingAbilitiesNow(state, myIdx, pool);
      if (draws.length) return { type: 'USE_ABILITY', iid: draws[0].iid, abilityIndex: draws[0].abilityIndex };
    }
    return { type: 'PLAY_TRAINER', iid: _cipherIid };
  }
  // ⭐v6.436 老大的指令（Gust 系支援者）的保留邏輯 —— 打不打一律問中央 planGust（ai-gust.ts）：
  //   拉上來能多拿獎賞、或原本打不動而拉上來打得動 ⇒ 這回合先打它（比其他支援者優先，免得支援者額度先被別張用掉）；
  //   否則**保留**（這回合不打它，支援者額度留給其他支援者）。
  //   ⚠ 魔靈多龍預組有自己調過的用法（配合咒詛炸彈把 ex 壓到 200 線，dragapultGustPick），不走這裡。
  if (!isMarruneDragapult(player, pool)) {
    const _gustIids = trainerIids.filter(iid => isGustSupporter(state, myIdx, iid, pool));
    if (_gustIids.length) {
      if (planGust(state, myIdx, pool, _gustIids[0])) return { type: 'PLAY_TRAINER', iid: _gustIids[0] };
      trainerIids = trainerIids.filter(iid => !_gustIids.includes(iid));
    }
  }
  // ⭐v6.437 會讓這回合的攻擊明顯變差的訓練家先不打（例：打出老大的指令拉上打得倒的寶可夢之後，
  //   又用「能量轉移」把戰鬥位的能量搬走、用交替類物品把打得動的戰鬥位換下場）。中央判定 actionWeakensAttackThisTurn。
  // >>> v6676-ai-hot-blood
  // ⭐v6.676（v6.673 審查 P3-3）吉憲的熱血唯一能選的是自己的戰鬥寶可夢 ⇒ 不打（白白把戰鬥寶可夢連能量送回牌庫）。
  trainerIids = trainerIids.filter(iid => !aiHotBloodOnlyActive(state, myIdx, iid, pool));
  // <<< v6676-ai-hot-blood
  trainerIids = trainerIids.filter(iid => !actionWeakensAttackThisTurn(state, myIdx, { type: 'PLAY_TRAINER', iid }, pool));
  if (trainerIids.length > 0) {
    // 實驗7（2026-12-20 小秘書）支援者優先序：依盤面選支援者，無用時保留不用
    //   赤松：棄牌有基本能量且備戰有缺能攻擊手才打，否則保留；滿充：戰鬥場受傷才打，否則保留；
    //   莉莉艾手牌≤4 優先、手牌多降優先；裁判手牌≤3 優先；搜尋系（小剛/拉姆達/空手道王）前期優先。
    //   老大的指令已由 planGust 中央判定（能收獎優先、否則保留），不在此列。
    const _nameOf = (iid: string) => pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '')?.name ?? '';
    const _discardBasicEnergy = player.discard.filter(c => { const cc = pool.get(c.cardId); return cc?.supertype === 'Energy' && cc?.subtype === 'Basic'; }).length;
    const _benchNeedsEnergy = player.bench.some(b => {
      const bc = pool.get(b.cardId);
      return !!bc?.attacks?.length && Math.max(...bc.attacks.map(a => a.cost?.length ?? 0)) > b.energyAttached.length;
    });
    // 實驗7b：多龍 -2.33pp 觸擋（赤松保留/莉莉艾降優先有害），路卡Z +0.38pp；
    //   赤松保留與莉莉艾/裁判分級只在路卡Z軸生效，多龍維持原行為。
    const _lucZ = isLucarioZMetagross(player, pool);
    // 實驗12（2026-12-21）物品保留/順序：原本物品一律 5 分排支援者後、無保留判準。
    //   夜間擔架棄牌無主攻線/基本能量先保留；神奇糖果只給主攻二階；寶芬備戰滿保留；
    //   搜尋物品（寶芬/平板/高級球）排在抽牌支援者前先展開，糖果最高。
    const _drag = isBlazikenDragapult(player, pool);
    const _mainLine = _drag
      ? ['多龍梅西亞', '多龍奇', '多龍巴魯托ex', '火稚雞', '力壯雞', '火焰雞ex', '願增猿', '含羞苞']
      : ['利歐路', '超級路卡利歐Zex', '鐵啞鈴', '金屬怪', '巨金怪'];
    const _fieldNames = [player.active, ...player.bench].filter(Boolean).map(c => pool.get(c!.cardId)?.name ?? '');
    const _handNames = player.hand.map(h => pool.get(h.cardId)?.name ?? '');
    trainerIids = trainerIids.filter(iid => {
      const n = _nameOf(iid);
      if (!_drag && !_lucZ) return true;
      if (n === '夜間擔架') {
        return player.discard.some(c => _mainLine.includes(pool.get(c.cardId)?.name ?? ''))
          || _discardBasicEnergy >= 1;
      }
      if (n === '神奇糖果') {
        return (_handNames.includes('多龍巴魯托ex') && _fieldNames.includes('多龍梅西亞'))
          || (_handNames.includes('火焰雞ex') && _fieldNames.includes('火稚雞'));
      }
      if (n === '好友寶芬') return player.bench.length < 5;
      return true;
    });
    trainerIids = trainerIids.filter(iid => {
      const n = _nameOf(iid);
      if (n === '赤松' && _lucZ) return _discardBasicEnergy >= 1 && _benchNeedsEnergy;
      if (n === '滿充的體貼' && (_drag || _lucZ)) return (player.active?.damage ?? 0) > 0 && player.bench.length > 0;   // ⭐v6.740：限兩副量測過的牌
      return true;
    });
    const sorted = [...trainerIids].sort((a, b) => {
      const scoreOf = (iid: string) => {
        const c = pool.get(player.hand.find(h => h.iid === iid)?.cardId ?? '');
        if (c?.subtype === 'Supporter' && !(_drag || _lucZ)) return 10;   // ⭐v6.740：其他牌組維持原本「支援者一律 10」
        if (c?.subtype === 'Supporter') {
          const hand = player.hand.length;
          switch (c.name) {
            case '赤松': return _lucZ ? 30 : 10;
            case '滿充的體貼': return (player.active?.damage ?? 0) >= 60 ? 25 : 8;
            case '莉莉艾的決意': return _lucZ ? (hand <= 4 ? 25 : hand <= 6 ? 12 : 4) : 10;
            case '裁判': return _lucZ ? (hand <= 3 ? 20 : 6) : 10;
            case '小剛的發掘': case '火箭隊的拉姆達': case '空手道王的演練':
              return player.prizes.length >= 5 ? 18 : 10;
            default: return 10;
          }
        }
        if (c?.supertype === 'Energy') return 0;
        // 實驗12：物品依缺口排序（搜尋展開先於抽牌支援者，糖果進化最高）
        if (_drag || _lucZ) {
          switch (c?.name) {
            case '神奇糖果': return 28;
            case '好友寶芬': return player.bench.length <= 3 ? 26 : 14;
            case '寶可平板': return 24;
            case '高級球': return player.hand.length >= 5 ? 22 : 12;
            case '夜間擔架': return 16;
            case '能量回收器': return _discardBasicEnergy >= 3 ? 15 : 4;
            // 實驗14：競技場早打（壓對手競技場/先建立場地），不排在所有物品後
            case '阻礙之塔': case '火箭隊的監視塔': case '引力山岳':
              return state.activeStadium ? 15 : 18;
            default: return 5;
          }
        }
        return 5;
      };
      return scoreOf(b) - scoreOf(a);
    });
    // >>> v6673-ai-no-self-loss
    // ⭐v6.673 打出後自己當場輸掉（例：吉憲的熱血把唯一的寶可夢放回牌庫）的訓練家一律不打（中央 actionLosesGameNow）。
    //   （審查 P2-2）依排序順序找第一張不會輸的，不對整手訓練家逐張試跑 ⇒ 通常只多試跑 1 次。
    const firstSafe = sorted.find(iid => !actionLosesGameNow(state, myIdx, { type: 'PLAY_TRAINER', iid }, pool));
    if (firstSafe) return { type: 'PLAY_TRAINER', iid: firstSafe };
    // <<< v6673-ai-no-self-loss
  }

  // 使用主動特性（帶代價評估）
  // v2.358：AI 不能無腦用所有可用特性，必須評估「使用是否划算」。
  //   交易（N的索羅亞克ex）= 弃1抽2，淨賺1。
  //   但若：手牌已滿（>=8）或牌庫過淺（<5），使用會造成淨損失或遊戲後期風險，應跳過。
  //   其他抽牌特性同理：手牌 >= 8 或 牌庫即將見底 時應節制。
  const abilities = getUsableAbilities(state, pool);
  if (abilities.length > 0) {
    // 對每個可用特性評分；分數 <= 0 代表不該用
    const scored = abilities.map(ab => {
      const inst = [...(player.active ? [player.active] : []), ...player.bench].find(p => p.iid === ab.iid);
      const card = pool.get(ab.iid);
      let score = 10; // 預設：值得用

      // === 交易（N的索羅亞克ex）====================
      if (ab.abilityName === '交易') {
        // 手牌已滿（>= 8）：抽到也沒空間放，浪費一張
        if (player.hand.length >= 8) score = 0;
        // 牌庫 < 5：後期抽一張少一張，風險太高
        else if (player.deck.length < 5) score = 0;
      }

      // === v3.43 咒詛炸彈（魔靈多龍）— 黑夜魔靈 13 / 彷徨夜靈 5 counter ====
      if (ab.abilityName === '咒詛炸彈') {
        if (!shouldUseCursedBomb(state, myIdx, ab.abilityName, ab.pokemonName, pool)) {
          score = 0; // 沒 KO 目標也沒斷頭目標 → 不亂自爆
        }
      }

      // === v3.99 日光轉移（超級妙蛙花ex）— 妙蛙花優先策略，徹底修無限循環 ===
      // 玩家回報 v3.732 修法不夠：AI 還是會在「active（非草系）⇄ bench 厄鬼椪」之間
      // 來回搬草。根因：heal-target picker 選 damage 最多 = 0 damage 都一樣 = 第一個
      // = active → AI 把草搬到 active，下輪又從 active 搬回 bench。
      //
      // 修法：找超級妙蛙花ex inst，計算其有效草能（× 繁茂倍率），≥ 4 就停。
      // 因為妙蛙花ex 是目標（target），AI 不會把它身上的能量搬走（picker 改為優先
      // 選妙蛙花ex 當 target、避開它當 source），所以「妙蛙花ex grass ≥ 4」是穩定條件。
      if (ab.abilityName === '日光轉移') {
        const isBasicGrass = (eInst: { cardId: string }) => {
          const ec = pool.get(eInst.cardId);
          if (!ec || ec.supertype !== 'Energy' || ec.subtype !== 'Basic') return false;
          return ec.pokemonType === 'Grass' || /【草】/.test(ec.name);
        };
        const countGrass = (p: { energyAttached: { cardId: string }[] } | null) =>
          p ? p.energyAttached.filter(isBasicGrass).length : 0;
        const allMy = [player.active, ...player.bench].filter((c): c is CardInstance => !!c);
        const meAttacker = allMy.find(c => pool.get(c.cardId)?.name === '超級妙蛙花ex');
        const hasBloom = allMy.some(c =>
          pool.get(c.cardId)?.abilities?.some((a: { name: string }) => a.name === '繁茂')
        );
        const multiplier = hasBloom ? 2 : 1;
        const REQUIRED_GRASS = 4;  // 叢林拋擲 cost: GGGG (4 基本草)
        if (meAttacker) {
          const meGrass = countGrass(meAttacker) * multiplier;
          if (meGrass >= REQUIRED_GRASS) {
            // 妙蛙花ex 已滿足招式需求 → 停（picker 邏輯保證草能會搬到妙蛙花ex 而非 active）
            score = 0;
          } else {
            // 還沒滿足 — 檢查其他寶可夢（非妙蛙花）身上有沒有可搬的草能
            const otherGrass = allMy
              .filter(c => c.iid !== meAttacker.iid)
              .reduce((sum, c) => sum + countGrass(c), 0);
            if (otherGrass === 0) score = 0;  // 沒草可搬，再用也只是內耗
          }
        } else {
          // 場上沒妙蛙花ex（罕見場景 — 妙蛙花ex 在場才有此 ability）→ 走 v3.732 原邏輯
          const activeGrass = countGrass(player.active);
          const benchGrass = player.bench.reduce((sum, b) => sum + countGrass(b), 0);
          if (activeGrass >= REQUIRED_GRASS) score = 0;
          else if (benchGrass === 0) score = 0;
        }
      }

      // ⭐v6.437 會讓這回合的攻擊明顯變差的特性先不用（例：支配鎖鏈把打得動的戰鬥位換掉）——與訓練家同一個中央判定
      if (score > 0 && actionWeakensAttackThisTurn(state, myIdx, { type: 'USE_ABILITY', iid: ab.iid, abilityIndex: ab.abilityIndex }, pool)) {
        score = 0;
      }

      // ⭐v6.429 牌庫頂借招：已擺好的借招目標不可以被抽走（使者衝刺等抽牌特性這時候不用）
      if (_tcProtect && score > 0
          && wouldDisturbKnownTop(state, myIdx, { type: 'USE_ABILITY', iid: ab.iid, abilityIndex: ab.abilityIndex }, pool, autoResolveSelection)) {
        score = 0;
      }

      return { ab, score };
    });

    // 選分數最高的可用特性（分數相同則用第一個）
    // >>> v6673-ai-no-self-loss
    // ⭐v6.673 用了自己當場輸掉的特性不用（中央 actionLosesGameNow）。（審查 P2-2）分數由高到低找第一個不會輸的，
    //   不對每個特性逐一試跑；同分時保持原本 reduce 取「最前面那個」的順序（stable sort）。
    const best = [...scored].sort((a, b) => b.score - a.score)
      .find(x => x.score > 0 && !actionLosesGameNow(state, myIdx, { type: 'USE_ABILITY', iid: x.ab.iid, abilityIndex: x.ab.abilityIndex }, pool))
      ?? { ab: scored[0].ab, score: 0 };
    // <<< v6673-ai-no-self-loss
    if (best.score > 0) {
      return { type: 'USE_ABILITY', iid: best.ab.iid, abilityIndex: best.ab.abilityIndex };
    }
  }

  // >>> v6672-ai-battle-stadium
  // ⭐v6.672 M7 戰鬥體育場：自己有受傷的非規則寶可夢就使用（純恢復、沒有代價；引擎無對象時會退回）
  if (state.activeStadium && pool.get(state.activeStadium.cardId)?.name === '戰鬥體育場'
      && !(state.stadiumUsedThisTurn ?? [false, false])[myIdx] && !state.pendingSelection && !state.festivalDancePendingSecondAttack
      && [...(player.active ? [player.active] : []), ...player.bench].some(c => c.damage > 0 && !isRulePokemon(pool.get(c.cardId)))) {
    return { type: 'USE_STADIUM' };
  }
  // <<< v6672-ai-battle-stadium
  // ⭐v6.429 牌庫頂借招：手牌有比牌庫頂更好的借招目標 ⇒ 用夜間學院把它放到牌庫頂
  if (_tc && shouldUseNightAcademy(state, myIdx, pool)) {
    return { type: 'USE_STADIUM' };
  }

  // 實驗8（2026-12-20 小秘書）撤退保獎勵（多龍 -0.22pp、路卡Z +0.18pp，限路卡Z軸）：戰鬥場規則寶可夢殘血（remHP≤140）下回合大概率被收、
  //   本回合攻擊拿不到獎賞、備戰有已填能接力、撤退費≤1 ⇒ 先撤退保獎勵，不站著送。
  if (isLucarioZMetagross(player, pool) && player.active && player.bench.length > 0 && canRetreat(state, pool)
      && computeActiveRetreatCostFor(state, myIdx, pool) <= 1
      && isRulePokemon(pool.get(player.active.cardId))
      && _remHP(player.active, pool, state) <= 140
      && player.active.damage > 0) {
    const _ready = player.bench.find(b => {
      const bc = pool.get(b.cardId);
      return !!bc?.attacks?.length && b.energyAttached.length >= Math.min(...bc.attacks.map(a => a.cost?.length ?? 99));
    });
    if (_ready) {
      let _canKo = false;
      try { _canKo = bestNowOutcome(state, myIdx, pool).prizes >= 0.99; } catch { _canKo = false; }
      if (!_canKo) return { type: 'RETREAT', newActiveIid: _ready.iid };
    }
  }
  // >>> v6689-ai-attack-select
  const attackAction = pickBattleAttack(state, pool, myIdx, _tc, _tcProtect);
  if (attackAction) return attackAction;
  // <<< v6689-ai-attack-select

  // ── v6.039 撤退換人 ────────────────────────────────────────────────────────
  // ⭐**位置本身就是條件**：攻擊分支在上面，有招可發早就 return 了。能走到這裡
  //   代表「這回合戰鬥位打不出任何招」—— 站在原地什麼都不做是純損失，這正是
  //   人類玩家會換人的場面，也是舊 AI 唯一的選擇（END_TURN）。
  //   放在這裡的另一個好處：行為變更範圍被限制在「原本會結束回合」的那些回合，
  //   其餘決策一律不受影響。
  //
  // ⚠canRetreat 是引擎的單一真實來源（getRetreatBlockReason 的鏡射），已涵蓋
  //   睡眠／麻痺／束縛／中毒禁撤／化石／備戰空／本回合已撤退／**能量是否付得起**。
  //   用它當閘門，AI 就不會發出必定被引擎拒絕的動作（那會造成無限重試）。
  if (canRetreat(state, pool) && player.active && player.bench.length > 0) {
    // 撤退費太高時不換 —— 為了換人丟掉一大堆能量通常得不償失。
    // ⚠這個上限是啟發式（非卡面規則），先取保守值 2。
    const _retreatCost = computeActiveRetreatCostFor(state, myIdx, pool);
    if (_retreatCost <= 2) {
      // ⭐**收益門檻要隨撤退費上升**：撤退費不是零成本，丟掉的能量等於前幾回合的
      //   附能全部作廢。自對局實測顯示「只要換上去打得動就撤」的版本勝率僅 49%
      //   （與不撤退無異）—— 微小的傷害收益剛好被丟掉的能量抵銷。
      //   免費撤退（費用 0）時任何正傷害都值得；要付費時就得換到夠份量的收益。
      //   ⚠60 是啟發式門檻（約當一回合的常見傷害量級），不是卡面規則。
      const _minGain = _retreatCost === 0 ? 1 : 60;
      let _bestSwap: { iid: string; score: number } | null = null;
      for (const b of player.bench) {
        // 用引擎試打估「換上去打得出什麼」——弱點／減傷／免疫都由引擎算，AI 不重算公式
        // ⭐v6.434（站長打法 2）：「人類玩家通常會使用借招打法，不會直接拼運氣」——牌庫頂沒有自己擺好的借招目標時，
        //   不把「盲翻耀閃挑戰」算成換上去的收益（牠的其他招照算）
        const o = estimateIfPromoted(state, myIdx, b, pool,
          _tc && !hasValuableKnownTop(state, myIdx, pool) ? [TOP_COPY_ATTACK_NAME] : undefined);
        if (!o.ok) continue;
        // 能擊倒一定值得（直接換獎賞卡）；否則要跨過與撤退費相稱的收益門檻
        // ⚠ v6.431 起 o 來自 evaluateAttack 的 3 次平均：ko＝過半數試打會擊倒；dealt＝對手**全場**傷害平均
        //   （含打到備戰的傷害；3 次裡有擊倒時，被擊倒那隻的剩餘 HP 也混進平均）。門檻 60 當初是以「戰鬥位傷害」校準的啟發式，
        //   新語意下略為偏寬（fable 審查 v6.431 A），要重新校準另案處理。
        const score = o.ko ? Number.MAX_SAFE_INTEGER : o.dealt;
        if (!o.ko && score < _minGain) continue;
        if (!_bestSwap || score > _bestSwap.score) _bestSwap = { iid: b.iid, score };
      }
      if (_bestSwap) return { type: 'RETREAT', newActiveIid: _bestSwap.iid };
    }
  }

  // 結束回合
  return { type: 'END_TURN' };
}

// ── Setup 階段 AI ─────────────────────────────────────────────────────────────

function handleSetupAI(state: GameState, pool: Map<string, Card>, pIdx: 0 | 1): GameAction | null {
  // v6.051 批2：互動式開局（閃焰王牌｜瞬間爆發力）的二選一。
  //   AI 一律選 KEEP —— 這正是 v6.050 以前引擎替所有人做的決定，因此 AI 的行為 0 diff。
  //   （放上去開局 vs 重抽 何者較優需要牌組層級的評估，本批不做；日後要改是純策略改動。）
  //   ⚠必須排在 setupDone 分支之前：開局未定案時 setupDone 恆為 false，
  //     而 PLACE_ACTIVE 會被引擎擋下 → 不先處理選擇，AI 會空轉到無進展防呆。
  if (state.openingChoicePending?.[pIdx]) {
    return { type: 'OPENING_KEEP', senderIdx: pIdx };
  }
  // v5.158：順序重整 — PTCG 規則：先 setup placement (PLACE_ACTIVE/BENCH/FINISH_SETUP)
  //   才看對手 mulligan reveal + 補抽決定 + mulliganPostBenchOpen flow。
  //   v5.133 修了 UI modal popup gate 但 ai.ts 沒同步，造成 AI 一進 setup 就先
  //   confirm reveal + draw + 設 mulliganPostBenchOpen=true，卻還沒 PLACE_ACTIVE。
  //   Wilson 截圖 AI 卡在 mulligan flow 之後沒進 PLACE_ACTIVE — 順序錯。
  //
  // 修法（STEP 1 → STEP 2）：
  //   STEP 1（setupDone[pIdx]=false）：placement (PLACE_ACTIVE/BENCH/FINISH_SETUP)
  //   STEP 2（setupDone[pIdx]=true） ：mulligan reveal/draw/post-bench flow
  //
  // ──── STEP 2 邏輯（setupDone[pIdx]=true 才執行） ────
  if (state.setupDone[pIdx]) {
    // v3.74：AI 自動確認對方的 mulligan 揭示（無需互動）
    if (!state.mulliganRevealConfirmed[pIdx]) {
      return { type: 'CONFIRM_MULLIGAN_REVEAL', senderIdx: pIdx };
    }
    // Mulligan 補抽決定（v4.923）：AI 一律拿滿（補抽零風險，有的拿沒理由不拿）
    const aiPendingMulli = state.pendingMulliganDraw?.[pIdx] ?? 0;
    if (aiPendingMulli > 0) {
      return { type: 'MULLIGAN_DRAW_DECISION', count: aiPendingMulli, senderIdx: pIdx };
    }
    // v5.138：mulligan 補抽後加備戰 — AI 簡化策略，直接 FINISH（不再加備戰，
    //   因 setup 階段 AI 已盡量放 3 隻備戰，補抽後新基礎策略價值低）。
    if (state.mulliganPostBenchOpen?.[pIdx]) {
      return { type: 'FINISH_MULLIGAN_POST_BENCH', senderIdx: pIdx };
    }
    return null;
  }
  // ──── STEP 1 邏輯（setupDone[pIdx]=false → placement） ────
  const player = state.players[pIdx];

  // 先選出場（選 HP 最高的基礎；含 ex 基礎）
  if (!player.active) {
    // v5.135 / v5.148：mulligan 較多方需等對手先按準備完成 — AI 自己檢查 gate，
    //   blocked 時 return null，避免 engine reject + AI scheduler 不停 retry → log spam。
    //   v5.148：原 v5.135 gate 只擋 oppMul===0；改 myMul > oppMul 涵蓋雙方都 mulligan
    //   時較多方也要等的場景（Wilson 報告 玩家 2 / AI 3 時 AI 仍先放的 bug）。
    {
      const myMul = state.mulliganCounts?.[pIdx] ?? 0;
      const oppIdx = (1 - pIdx) as 0 | 1;
      const oppMul = state.mulliganCounts?.[oppIdx] ?? 0;
      if (myMul > oppMul && !state.setupDone[oppIdx]) {
        return null;
      }
    }
    const basics = player.hand.filter(c => isBasicPokemonCard(pool.get(c.cardId)));
    // v3.43 魔靈多龍：含羞苞優先擺戰鬥場（用癢癢花粉爭取多龍進化時間）
    if (basics.length > 0 && isMarruneDragapult(player, pool)) {
      const sweetVeil = basics.find(c => pool.get(c.cardId)?.name === '含羞苞');
      if (sweetVeil) return { type: 'PLACE_ACTIVE', iid: sweetVeil.iid, senderIdx: pIdx };
    }
    if (basics.length > 0) {
      const best = basics.reduce((a, b) =>
        (pool.get(a.cardId)?.hp ?? 0) >= (pool.get(b.cardId)?.hp ?? 0) ? a : b
      );
      return { type: 'PLACE_ACTIVE', iid: best.iid, senderIdx: pIdx };
    }
    // v3.59：沒有基礎寶可夢時，fallback 用「可作為起始戰鬥寶可夢」的卡（閃焰王牌瞬間爆發力）
    //   官方 QA：「最初抽出的 7 張手牌中沒有【基礎】寶可夢，僅有閃焰王牌，可以因特性
    //   『瞬間爆發力』的效果，將閃焰王牌放置於戰鬥場上並開始對戰」。
    //   之前 AI 卡在這裡 — basics 空 → return null → AI setup 進不下去。
    const initialActives = player.hand.filter(c => canBeInitialActiveCard(pool.get(c.cardId)));
    if (initialActives.length > 0) {
      const best = initialActives.reduce((a, b) =>
        (pool.get(a.cardId)?.hp ?? 0) >= (pool.get(b.cardId)?.hp ?? 0) ? a : b
      );
      return { type: 'PLACE_ACTIVE', iid: best.iid, senderIdx: pIdx };
    }
    // 真的沒有任何能上戰鬥場的卡 — 放棄此回合 setup（理論上 mulligan 階段已 reshuffle 排除此 case）
    return null;
  }

  // 再放備戰 — Setup 放滿手牌中的基礎寶可夢（最多 3 隻），避免 active 被秒殺就輸
  if (player.bench.length < 3) {
    const basics = player.hand.filter(c => isBasicPokemonCard(pool.get(c.cardId)));
    if (basics.length > 0) {
      return { type: 'BENCH_POKEMON', iid: basics[0].iid, senderIdx: pIdx };
    }
  }

  // 完成 setup
  return { type: 'FINISH_SETUP', senderIdx: pIdx };
}

// ── 自動解析選擇 ──────────────────────────────────────────────────────────────

function autoResolveSelection(state: GameState, pool: Map<string, Card>): GameAction {
  const sel = state.pendingSelection!;
  const actorPlayer = state.players[sel.actorIdx];
  const srcPlayer   = state.players[sel.sourcePlayerIdx];

  switch (sel.type) {
    // 牌庫搜尋
    case 'deck-search': {
      // ⭐v6.429 暗碼迷的解讀：牌庫頂借招打法時，最好的借招目標放最上方、次好的放第 2 張
      if (sel.effectKey === 'cipher-geek-arrange-top') {
        const pick = pickCipherArrange(state, sel.actorIdx, pool);
        if (pick) return { type: 'RESOLVE_SELECTION', selectedIids: pick };
      }
      const f = sel.filter ?? '';
      // v6.083：AI 一律再套 params.validIids 交集 —— 很多卡的「可勾範圍」是用 validIids 表達
      //   （filter 只負責顯示哪幾張）。AI 只看 filter 會選到 validIids 外的卡，接著被 engine 的
      //   sanitizeSelectedIids 清成空 → 效果靜默不發生。fail-open：沒有 validIids 就不縮限。
      const _validIids = sel.params?.validIids as string[] | undefined;
      const _validSet = Array.isArray(_validIids) ? new Set(_validIids) : null;
      let candidates = srcPlayer.deck.filter(c => {
        if (_validSet && !_validSet.has(c.iid)) return false;
        const card = pool.get(c.cardId);
        if (!card) return false;
        // v6.013 P1-1批2：中央 selection-filter 求值器優先(已收錄回 boolean;未收錄回 null→走下方 inline
        //   fallback,批次遷移)。這修掉 AI 對 ex/Item/Supporter/Stage1 等原本落 `return true` 全牌庫的漂移。
        const _central = evaluateSelectionFilter('deck-search', f, c, card, { params: sel.params });
        if (_central !== null) return _central;
        // v2.211 壯偉碩木 step 1：1 階寶可夢，evolvesFrom 必須符合場上某基底
        if (f === 'SturdyMightTree:Stage1') {
          if (card.supertype !== 'Pokemon') return false;
          if (isAllPowerSoulBlocked(card)) return false;   // ⭐v6.528 PTCG_RULES L1745
          if ((card.stage ?? card.subtype) !== 'Stage1') return false;
          if (!card.evolvesFrom) return false;
          const baseNames = (sel.params?.baseNames as string[] | undefined) ?? [];
          return baseNames.some(n => card.evolvesFrom === n || card.evolvesFrom!.replace(/<|>/g, '') === n);
        }
        // v2.211 壯偉碩木 step 2：2 階寶可夢，evolvesFrom = step1 進化後的卡名
        if (f === 'SturdyMightTree:Stage2') {
          if (card.supertype !== 'Pokemon') return false;
          if ((card.stage ?? card.subtype) !== 'Stage2') return false;
          if (!card.evolvesFrom) return false;
          const fromName = (sel.params?.stage1Name as string | undefined) ?? '';
          return card.evolvesFrom === fromName || card.evolvesFrom.replace(/<|>/g, '') === fromName;
        }
        // v4.38 火箭隊的尼多娜｜惡之覺醒：evolvesFrom 對得上所選 base
        if (f === 'EvilAwakening:EvolveFrom') {
          const baseName = (sel.params?.baseName as string | undefined) ?? '';
          // v6.203：與 resolver 端對齊；⭐v6.633 改走中央 canDeckEvolveOnto（排除海豚俠ex｜全能靈魂）
          return canDeckEvolveOnto(card, baseName);
        }
        // v4.45 小箭雀｜鳥笛：抵抗力為【鬥】屬性的寶可夢
        if (f === 'Resistance:Fighting') {
          return card.supertype === 'Pokemon' && card.resistance?.type === 'Fighting';
        }
        if (f === 'Basic')           return isBasicPokemonCard(card);
        if (f === 'Basic:HP70')      return isBasicPokemonCard(card) && (card.hp ?? 0) <= 70;
        // v5.254：BasicPokemon (毒電嬰/大嘴娃/火狐狸 呼朋引伴等同義 filter, UI 端為 +page.svelte:2674)
        if (f === 'BasicPokemon')    return isBasicPokemonCard(card);
        // v2.132：用 stage 欄位（含 ex 進化），不靠 subtype — ex 寶可夢 subtype='ex' 會被排除
        if (f === 'Stage1')          return card.supertype === 'Pokemon' && (card.stage ?? card.subtype) === 'Stage1';
        if (f === 'Stage2')          return card.supertype === 'Pokemon' && (card.stage ?? card.subtype) === 'Stage2';
        if (f === 'Evolution')       return card.supertype === 'Pokemon' && !!card.evolvesFrom;
        if (f === 'Pokemon')         return card.supertype === 'Pokemon';
        if (f === 'Energy')          return card.supertype === 'Energy';
        if (f === 'BasicEnergy')     return card.supertype === 'Energy' && card.subtype === 'Basic';
        if (f === 'ex')              return isPokemonExCard(card);   // ⭐v6.403 與中央 FILTERS 同一份判準
        if (f === 'MegaEx')          return isMegaExCard(card);
        if (f === 'TeraPokemon')     return card.supertype === 'Pokemon' && !!card.tags?.includes('太晶');
        if (f === 'Item')            return card.supertype === 'Trainer' && card.subtype === 'Item';
        if (f === 'Supporter')       return card.supertype === 'Trainer' && card.subtype === 'Supporter';
        if (f === 'Stadium')         return card.supertype === 'Trainer' && card.subtype === 'Stadium';
        if (f === 'Tool')            return card.supertype === 'Trainer' && card.subtype === 'PokemonTool';
        if (f === 'Trainer')         return card.supertype === 'Trainer';
        // Wave 42 新增 filter
        if (f === 'CynthiaPokemon') {
          return card.supertype === 'Pokemon' && card.name.includes('竹蘭的');
        }
        // v5.249：莉佳的蔓藤怪|百花齊放
        if (f === 'ErikaPokemon') {
          return card.supertype === 'Pokemon' && card.name.startsWith('莉佳的');
        }
        if (f === 'FightingBasicOrFightingEnergy') {
          if (card.supertype === 'Pokemon' && !card.evolvesFrom && card.pokemonType === 'Fighting') return true;
          if (isBasicEnergyOfType(card, 'Fighting')) return true;
          return false;
        }
        if (f === 'PokemonNonRule') {
          // v3.66：改用 isRulePokemon helper
          return card.supertype === 'Pokemon' && !isRulePokemon(card);
        }
        // v2.35：火箭隊新增 filter
        if (f === 'RocketSupporter') {
          return card.supertype === 'Trainer' && card.subtype === 'Supporter' && card.name.includes('火箭隊');
        }
        // ⭐v6.551：'RocketBasic' 已收錄於中央 selection-filter（上方 evaluateSelectionFilter 先回 boolean）⇒ 這裡的 inline 後備是死碼，已刪除。
        if (f === 'AnyTrainer') {
          return card.supertype === 'Trainer';
        }
        if (f === 'GrassBasicOrGrassEnergy') {
          if (card.supertype === 'Pokemon' && !card.evolvesFrom && card.pokemonType === 'Grass') return true;
          if (isBasicEnergyOfType(card, 'Grass')) return true;
          return false;
        }
        // v2.135：阿響牌組
        if (f === 'RakiPokemonOrFireEnergy') {
          if (card.supertype === 'Pokemon' && card.name.startsWith('阿響的')) return true;
          if (isBasicEnergyOfType(card, 'Fire')) return true;
          return false;
        }
        // v2.135：固定卡名搜尋（旅途牽絆 用 'Card:阿響的冒險'）
        if (f.startsWith('Card:')) {
          const want = f.slice(5);
          return card.name === want;
        }
        // v2.321：通用 prefix filters（與 UI +page.svelte 對齊）
        if (f.startsWith('Trainer:')) {
          const sub = f.slice(8); // e.g. 'Supporter', 'Item', 'Stadium', 'PokemonTool'
          return card.supertype === 'Trainer' && card.subtype === sub;
        }
        if (f.startsWith('Pokemon:')) {
          const t = f.slice(8);
          return card.supertype === 'Pokemon' && card.pokemonType === t;
        }
        // ⭐⭐ v6.210【真 bug 修正，非純收斂】原本這裡是 `card.name.includes(\`【${t}】\`)`，
        //   但 t 是**英文** EnergyType（'Fire'/'Psychic'…）⇒ 拼出來的是「【Fire】」，
        //   台灣官方卡名是「基本【火】能量」⇒ 永遠 false；而基本能量的 pokemonType 恒 null
        //   （v6.008）⇒ 前半也永遠 false。結果：**AI 對所有 `Energy:<T>` 牌庫搜尋一律選 0 張**
        //   （行為端實測：牌庫有 2 張基本【火】能量，AI 仍回 selectedIids: []）。
        //   deck-search 這一區的 `Energy:` prefix **沒有**被中央 evaluator 收錄（回 null 走 inline），
        //   所以這條是活的、不是死碼；UI(+page.svelte) 早就用 isBasicEnergyOfType ⇒ 這是 UI/AI 漂移。
        if (f.startsWith('Energy:')) {
          return isBasicEnergyOfType(card, f.slice(7) as EnergyType);
        }
        if (f.startsWith('Basic:NamePrefix=')) {
          const prefix = f.slice('Basic:NamePrefix='.length);
          return isBasicPokemonCard(card) && card.name.startsWith(prefix);
        }
        if (f.startsWith('Pokemon:NamePrefix=')) {
          const prefix = f.slice('Pokemon:NamePrefix='.length);
          return card.supertype === 'Pokemon' && card.name.startsWith(prefix);
        }
        if (f.startsWith('Pokemon:NameContains=')) {
          const sub = f.slice('Pokemon:NameContains='.length);
          return card.supertype === 'Pokemon' && card.name.includes(sub);
        }
        if (f === 'MarniePokemon') return card.supertype === 'Pokemon' && card.name.startsWith('瑪俐的');
        if (f === 'BasicNonRule') {
          // v3.66：改用 isRulePokemon helper
          return isBasicPokemonCard(card) && !isRulePokemon(card);
        }
        if (f === 'ColorlessPokeHP100') {
          return card.supertype === 'Pokemon' && card.pokemonType === 'Colorless' && (card.hp ?? 999) <= 100;
        }
        // v5.867：基本能量 + 屬性 filter — 與人類端 +page.svelte 對齊,收斂到中央 isBasicEnergyOfType。
        //   先前 AI 缺這些分支 → 'BasicEnergy:Water' 等落到下方 return true(全牌庫候選) → usefulness
        //   排序把基礎寶可夢排最前 → AI 用小霞的朝氣/樂呵呵之吻等從牌庫附能時誤選寶可夢(Wilson 回報)。
        if (f === 'BasicEnergy:DistinctTypes') {
          // 各不同屬性基本能量(伊布|鮮豔捕捉):候選=任意基本能量,實際去重在下方 slice 前。
          return card.supertype === 'Energy' && card.subtype === 'Basic';
        }
        if (f === 'BasicEnergy:Grass+Lightning') {
          return isBasicEnergyOfType(card, 'Grass' as EnergyType) || isBasicEnergyOfType(card, 'Lightning' as EnergyType);
        }
        if (f.startsWith('BasicEnergy:')) {
          const t = f.slice('BasicEnergy:'.length) as EnergyType;
          return isBasicEnergyOfType(card, t);
        }
        return true;
      });
      // v5.617：抓寶可夢優先「現在用得到的」——基礎(可放備戰) > 進化鏈上一階已在場上/手牌(可進化) > 抓了也用不到的高階。
      //   修玩家報：莉佳的蔓藤怪|百花齊放 場上沒喇叭芽/口呆花卻一直抓 Stage2 大食花。非寶可夢候選中性、退回 HP 排序。
      const _fieldHandNames = new Set([
        actorPlayer.active ? pool.get(actorPlayer.active.cardId)?.name : null,
        ...actorPlayer.bench.map(c => pool.get(c.cardId)?.name),
        ...actorPlayer.hand.map(c => pool.get(c.cardId)?.name),
      ].filter((n): n is string => !!n));
      // ⭐v6.434 呆呆王牌組：進化線缺呆呆獸／呆呆王時，搜尋牌庫優先拿缺的那張（站長：要快速找到呆呆王）
      const _lineNeed = sel.actorIdx === 0 || sel.actorIdx === 1 ? topCopyLineNeed(state, sel.actorIdx, pool) : null;
      const _usefulness = (inst: CardInstance): number => {
        const card = pool.get(inst.cardId);
        if (!card || card.supertype !== 'Pokemon') return 1;  // 非寶可夢中性
        // 實驗10（2026-12-21）：搜尋目標依缺口選（多龍/路卡Z軸）——
        //   缺主攻基礎 > 缺主攻進化（上一階在場）> 缺封鎖手含羞苞 > 其他基礎 > 針對卡。
        //   原本只有基礎3/可進化2/無用0＋HP排序，寶芬常抓高HP副手而非缺的主攻基礎。
        if (isBlazikenDragapult(actorPlayer, pool) || isLucarioZMetagross(actorPlayer, pool)) {
          const mainBasics = ['多龍梅西亞', '火稚雞', '利歐路', '鐵啞鈴'];
          const mainEvos = ['多龍奇', '多龍巴魯托ex', '力壯雞', '火焰雞ex', '金屬怪', '超級路卡利歐Zex', '巨金怪'];
          const fieldNames = new Set([
            actorPlayer.active ? pool.get(actorPlayer.active.cardId)?.name : null,
            ...actorPlayer.bench.map(c => pool.get(c.cardId)?.name),
          ].filter((n): n is string => !!n));
          if (mainBasics.includes(card.name)) return _fieldHandNames.has(card.name) ? 20 : 50;
          if (mainEvos.includes(card.name)) {
            if (card.evolvesFrom && fieldNames.has(card.evolvesFrom)) return 40;
            if (card.evolvesFrom && _fieldHandNames.has(card.evolvesFrom)) return 25;
            return 8;
          }
          if (card.name === '含羞苞') return _fieldHandNames.has('含羞苞') ? 5 : 35;
          if (cardPrintsAbility(card, '花之帷幔') && card.name === '謝米') return 5;   // ⭐v6.740：只認有花之帷幔的印刷
          if (Boolean(isBasicPokemonCard(card))) return 15;
          if (card.evolvesFrom && _fieldHandNames.has(card.evolvesFrom)) return 10;
          return 0;
        }
        if (_lineNeed && ((_lineNeed.needBasic && card.name === _lineNeed.basicName) || (_lineNeed.needEvo && card.name === _lineNeed.evoName))) return 5;
        // ⚠ isBasicPokemonCard 是型別述詞（card is Card）。card 在上一行已排除 undefined，
        //   直接寫 if 會讓 else 分支被窄成 never，下一行的 card.evolvesFrom 就編不過。
        //   Boolean() 把述詞降級成單純的 boolean，切斷窄化；回傳值完全相同。
        if (Boolean(isBasicPokemonCard(card))) return 3;       // 基礎一定放得了
        if (card.evolvesFrom && _fieldHandNames.has(card.evolvesFrom)) return 2;  // 上一階在場/手 → 可進化
        return 0;                                             // 無上一階 → 抓了也用不到
      };
      candidates.sort((a, b) => {
        const su = _usefulness(b) - _usefulness(a);
        if (su !== 0) return su;
        return (pool.get(b.cardId)?.hp ?? 0) - (pool.get(a.cardId)?.hp ?? 0);
      });
      // v5.867：各不同屬性基本能量 — 依 pokemonType 去重(每屬性只留 1 張),確保選到的屬性互異。
      if (f === 'BasicEnergy:DistinctTypes') {
        // v6.008：基本能量 pokemonType 恒 null → 用 getBasicEnergyType（卡名【X】推）判屬性去重，
        //   否則 AI 端也全被濾掉、稜鏡充能等一張都選不到。
        const seenTypes = new Set<string>();
        candidates = candidates.filter(inst => {
          const t = getBasicEnergyType(pool.get(inst.cardId));
          if (!t || seenTypes.has(t)) return false;
          seenTypes.add(t); return true;
        });
      }
      // >>> v6668-selection-groups
      // ⭐v6.668 多組選擇（小光／鬥子／秘密箱…）：照上面的有用度排序，每組各取最前面的 N 張（同一份 sanitizeSelectionSet）
      if (isGroupsFilter(f)) {
        const keep = new Set(sanitizeSelectionSet('deck-search', f, candidates, pool, { params: sel.params }));
        candidates = candidates.filter(c => keep.has(c.iid));
      }
      // <<< v6668-selection-groups
      const count = Math.min(sel.maxCount, candidates.length);
      return { type: 'RESOLVE_SELECTION', selectedIids: candidates.slice(0, count).map(c => c.iid) };
    }

    // 備戰選擇（自己）
    case 'bench-choose': {
      // ⭐ v6.191：補上 `params.includeActive`（UI 的 fieldPickerBaseCandidates 與 engine 的
      //   sanitizeSelectedIids 早就都吃這個旗標，只有 AI 這端沒有 —— opp-bench-choose
      //   v5.874 已修過同一條，自己這側漏了）。後果：卡面允許選戰鬥位（能量硬幣／
      //   能量貼紙／女服務生 等 15 個 picker）時，AI 備戰區空就送 [] 回去 ⇒ 卡白打。
      const validIids = sel.params?.validIids as string[] | undefined;
      // ⭐v6.771 候選看 sourcePlayerIdx（與畫面同一份）：戲法舞步第二步等選的是「對手的」備戰 ⇒ 原本看自己的備戰、永遠答不出來，時間到也不會自動收尾
      const baseBench = (sel.params?.includeActive === true && srcPlayer.active)
        ? [srcPlayer.active, ...srcPlayer.bench]
        : srcPlayer.bench;
      let bench = validIids
        ? baseBench.filter(c => validIids.includes(c.iid))
        : baseBench;
      if (bench.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      // 選的是對手的備戰（把對手的能量搬過去）⇒ 給 HP 上限最低的那隻，不要走下面「幫自己充能」的評分
      if (sel.sourcePlayerIdx !== sel.actorIdx) {
        const hp = (c: CardInstance) => Number(pool.get(c.cardId)?.hp ?? 0);
        return { type: 'RESOLVE_SELECTION', selectedIids: [...bench].sort((a, b) => hp(a) - hp(b)).slice(0, Math.max(1, sel.minCount ?? 1)).map(c => c.iid) };
      }
      // v2.147 — 多選時（如零之大空洞失效棄置）：依照「價值低」排序選 minCount 隻丟棄
      //   價值低 = 受傷越多 + HP 上限越低 + 不是 ex/超級進化
      const need = Math.max(1, sel.minCount ?? 1);
      if (need > 1) {
        const sorted = [...bench].sort((a, b) => {
          const ca = pool.get(a.cardId);
          const cb = pool.get(b.cardId);
          const remA = (ca?.hp ?? 0) - a.damage;
          const remB = (cb?.hp ?? 0) - b.damage;
          // 越受傷越先丟
          if (remA !== remB) return remA - remB;
          // 等價值再比 HP（HP 低先丟）
          return (ca?.hp ?? 0) - (cb?.hp ?? 0);
        });
        return { type: 'RESOLVE_SELECTION', selectedIids: sorted.slice(0, need).map(c => c.iid) };
      }
      // v3.732 波動突刺 bench picker：
      //   優先順序：① 超級進化 ex (Mega ex) ② ex 寶可夢 ③ 「主攻擊招式 cost 還缺鬥能量」
      if (sel.effectKey === 'pulse-thrust-attach-one') {
        const scoreFightTarget = (inst: import('./types').CardInstance): number => {
          const card = pool.get(inst.cardId);
          if (!card) return 0;
          let s = 0;
          // 超級進化 ex (Mega ex) — 卡名通常含「超級」開頭 + 'ex' 結尾
          const isMegaEx = isMegaExCard(card);
          if (isMegaEx) s += 1000;
          else if (/ex|ＥＸ/i.test(card.name ?? '')) s += 500; // 一般 ex
          // 「主攻擊招式 cost 還缺鬥能量」— 算現有鬥能量 vs 招式 cost 內鬥需求
          const fightCount = inst.energyAttached.filter(e => {
            const ec = pool.get(e.cardId);
            if (!ec || ec.supertype !== 'Energy') return false;
            return ec.pokemonType === 'Fighting' || /【鬥】/.test(ec.name ?? '');
          }).length;
          // 印刷傷害最高的招式
          let maxFightNeed = 0;
          for (const atk of card.attacks ?? []) {
            const fightInCost = (atk.cost ?? []).filter(c => c === 'Fighting').length;
            if (fightInCost > maxFightNeed) maxFightNeed = fightInCost;
          }
          const fightShort = Math.max(0, maxFightNeed - fightCount);
          if (fightShort > 0) s += 100 * fightShort; // 越缺越優先
          return s;
        };
        const sortedByNeed = [...bench].sort((a, b) => scoreFightTarget(b) - scoreFightTarget(a));
        const pick = sortedByNeed[0];
        return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };
      }
      // >>> v6673-ai-no-self-loss
      // ⭐v6.673 吉憲的熱血（把選到的寶可夢連同附加的卡放回牌庫）：有備戰候選就不選戰鬥寶可夢
      //   （放回戰鬥寶可夢＝白白丟掉身上的能量；備戰區空著時放回還會直接判敗）。
      if (sel.effectKey === 'm7-hot-blood-return' && actorPlayer.active) {
        const benchOnly = bench.filter(c => c.iid !== actorPlayer.active!.iid);
        if (benchOnly.length) return { type: 'RESOLVE_SELECTION', selectedIids: [benchOnly[0].iid] };
      }
      // <<< v6673-ai-no-self-loss
      // ⭐v6.740（審查 P2）小秘書 patch 的「實驗11 道具附著目標」已移除：附道具的選擇視窗類型是 heal-target（effects/cards/tools.ts），
      //   不是 bench-choose ⇒ 那段永遠不會執行，量測數字也不含它。要做道具目標請改在 heal-target 分支、重新量測。
      // 實驗13：附能類 bench 選擇依預想表選主攻缺能者，不取第一隻
      //   ⚠ v6.740 查證：實際走到這裡的是 bench-choose 型的附能（能量硬幣、能量貼紙、女服務生等）；
      //     沸騰鬥志（blaziken-boiling-attach）是 heal-target、金屬製造者是 deck-search，都不經過這段。
      if ((sel.effectKey ?? '').includes('attach')
        && isBlazikenDragapult(actorPlayer, pool)) { // 實驗13b 限多龍軸
        const attachScore = (c: CardInstance): number => {
          const card = pool.get(c.cardId);
          const name = card?.name ?? '';
          let s = 0;
          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) s += 100;
          else if (['火焰雞ex', '巨金怪'].includes(name)) s += 80;
          else if (['多龍奇', '力壯雞', '金屬怪'].includes(name)) s += 50;
          else if (['含羞苞', '謝米', '願增猿'].includes(name)) s -= 100;
          const maxCost = Math.max(0, ...(card?.attacks ?? []).map(a => a.cost?.length ?? 0));
          if (c.energyAttached.length >= maxCost) s -= 200; // 已湊滿不超填
          if (actorPlayer.active?.iid === c.iid) s += 20;
          return s;
        };
        const pick = [...bench].sort((a, b) => attachScore(b) - attachScore(a))[0];
        return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };
      }
      // 實驗14：換位上場選已填能主攻手，不取第一隻（工具怪殿後）
      if ((sel.effectKey ?? '').includes('switch')
        && (isBlazikenDragapult(actorPlayer, pool) || isLucarioZMetagross(actorPlayer, pool))) {
        const switchScore = (c: CardInstance): number => {
          const name = pool.get(c.cardId)?.name ?? '';
          let s = c.energyAttached.length * 30 - c.damage / 10;
          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) s += 100;
          else if (['火焰雞ex', '巨金怪'].includes(name)) s += 80;
          else if (['含羞苞', '謝米', '願增猿', '金屬怪'].includes(name)) s -= 80;
          return s;
        };
        const pick = [...bench].sort((a, b) => switchScore(b) - switchScore(a))[0];
        return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };
      }
      // 單選：選 HP 剩最少（最危險的）給支援
      const pick = bench[0];
      return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };
    }

    // 對手備戰選擇
    case 'opp-bench-choose': {
      // v5.874：尊重 params.validIids + includeActive(對齊 UI +page.svelte:3169 與 opp-poke-choose)。
      //   原直接用 srcPlayer.bench 忽略 validIids → snipe-60-ex(只限ex)/gust-opp(排除化隱)/lucia-show/
      //   wave3a-snipe/頂級球 等設 validIids 的卡,AI 會選到非法目標(打非ex/化隱保護的備戰)。
      const includeActiveOB = sel.params?.includeActive === true;
      const validIidsOB = sel.params?.validIids as string[] | undefined;
      const baseOB = includeActiveOB && srcPlayer.active ? [srcPlayer.active, ...srcPlayer.bench] : srcPlayer.bench;
      const benchAll = validIidsOB ? baseOB.filter(c => validIidsOB.includes(c.iid)) : baseOB;
      if (benchAll.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      // ⭐v6.526（Fable 補審 v6.519 F3）：pending 宣告「選得到但不受效果影響」的目標（大力捕捉器 × 化隱／光之翼備戰）
      //   ⇒ 選了也不互換、白白浪費 ⇒ 有其他目標時一律不選它們（全部都不受影響時才照舊，至少選一個）。
      const immuneOB = Array.isArray(sel.params?.immuneIids) ? (sel.params!.immuneIids as string[]) : [];
      const effOB = immuneOB.length ? benchAll.filter(c => !immuneOB.includes(c.iid)) : benchAll;
      const bench = effOB.length ? effOB : benchAll;
      // v3.43 魔靈多龍 老大指令：抓 ex 且 remainingHP ≤ 200（讓多龍幻影奇襲 KO 取 2 獎賞）
      // 60 內備戰不抓（保留給幻影奇襲分配 KO，省一張老大指令）
      if (sel.effectKey === 'gust-opp') {
        const me = state.players[sel.actorIdx];
        if (isMarruneDragapult(me, pool)) {
          const pick = dragapultGustPick(bench, pool, state);
          if (pick) return { type: 'RESOLVE_SELECTION', selectedIids: [pick.iid] };
        } else if (!isInSimResolve()) {
          // ⭐v6.436 拉誰上來：與「打不打」同一把尺（ai-gust.ts gustTargetOutcomes：逐一試拉、試打自己的招式，
          //   先比拿到的獎賞、再比傷害）。都拿不到獎賞也打不出傷害（例：招式造成的換位、這回合已經不能出招）
          //   ⇒ 退回下面的舊判準（剩餘 HP 最少）。試打中的巢狀選擇不做這麼貴的試算（isInSimResolve）。
          // ⭐（fable 審查 v6.436 建議 2）planGust 剛判定值得打的那張 ⇒ 直接沿用它預計拉的目標（同一次試算，不重抽）
          const _planned = plannedGustTarget(state, sel.actorIdx);
          if (_planned && bench.some(b => b.iid === _planned)) return { type: 'RESOLVE_SELECTION', selectedIids: [_planned] };
          const best = bestGustOutcome(gustTargetOutcomes(state, sel.actorIdx, pool));
          if (best && (best.prizes > 0 || best.oppDamage > 0) && bench.some(b => b.iid === best.targetIid)) {
            return { type: 'RESOLVE_SELECTION', selectedIids: [best.targetIid] };
          }
        }
      }
      // 選剩餘 HP 最少的（最容易擊倒）
      const best = bench.reduce((a, b) => {
        const aRem = (pool.get(a.cardId)?.hp ?? 0) - a.damage;
        const bRem = (pool.get(b.cardId)?.hp ?? 0) - b.damage;
        return aRem <= bRem ? a : b;
      });
      return { type: 'RESOLVE_SELECTION', selectedIids: [best.iid] };
    }

    // 對手任意寶可夢選擇（狙擊羽毛、願增猿腎上腺腦力等）
    case 'opp-poke-choose': {
      const allOpp: CardInstance[] = [
        ...(srcPlayer.active ? [srcPlayer.active] : []),
        ...srcPlayer.bench,
      ];
      const validIidsOP = sel.params?.validIids as string[] | undefined;
      const oppPoolAll = validIidsOP ? allOpp.filter(c => validIidsOP.includes(c.iid)) : allOpp;
      if (oppPoolAll.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      // ⭐v6.771 選得到但不受影響的（改造之錘等）⇒ 有其他目標時不選（同 opp-bench-choose）
      const immuneOP = Array.isArray(sel.params?.immuneIids) ? (sel.params!.immuneIids as string[]) : [];
      const effOP = oppPoolAll.filter(c => !immuneOP.includes(c.iid));
      const oppPool = effOP.length ? effOP : oppPoolAll;
      // v3.43 魔靈多龍 願增猿腎上腺腦力 — 優先壓 KO 線
      if (sel.effectKey === 'adrenal-brain-target') {
        const me = state.players[sel.actorIdx];
        // 實驗13：火焰雞軸願增猿搬傷也走 KO 線判準（原本只認魔靈軸，其餘選殘血最少）
        if (isMarruneDragapult(me, pool) || isBlazikenDragapult(me, pool)) {
          const amount = (sel.params?.amount as number) ?? 30;
          const tgt = dragapultAdrenalTarget(amount, srcPlayer.active, srcPlayer.bench, pool, state);
          if (tgt && oppPool.some(p => p.iid === tgt.iid)) {
            return { type: 'RESOLVE_SELECTION', selectedIids: [tgt.iid] };
          }
        }
      }
      const best = oppPool.reduce((a, b) => {
        const aRem = (pool.get(a.cardId)?.hp ?? 0) - a.damage;
        const bRem = (pool.get(b.cardId)?.hp ?? 0) - b.damage;
        return aRem <= bRem ? a : b;
      });
      return { type: 'RESOLVE_SELECTION', selectedIids: [best.iid] };
    }

    // 手牌丟棄
    // v2.38：sourcePlayerIdx 可以 ≠ actorIdx（例：枇琶 — AI 用枇琶丟玩家手牌物品卡）
    // 所以改用 srcPlayer 的 hand 作為來源，並支援 validIids 過濾。
    case 'hand-discard': {
      const f = sel.filter ?? '';
      const validIidsHD = sel.params?.validIids as string[] | undefined;
      let hand = srcPlayer.hand;
      if (validIidsHD) hand = hand.filter(c => validIidsHD.includes(c.iid));
      // v6.016 批4:中央 selection filter 求值器（修 AI 缺 BasicEnergy:<T>/Energy:<T> 漂移，如妖火紅狐|閃焰魔法丟錯能量）；known 才走中央，否則落原 inline chain
      if (isKnownSelectionFilter('hand-discard', f)) {
        hand = hand.filter(c => evaluateSelectionFilter('hand-discard', f, c, pool.get(c.cardId), { params: sel.params }) === true);   // ⭐v6.668 傳 params（'Groups'）
      } else if (f === 'Energy') hand = hand.filter(c => pool.get(c.cardId)?.supertype === 'Energy');
      else if (f === 'BasicEnergy') hand = hand.filter(c => {
        const card = pool.get(c.cardId);
        return card?.supertype === 'Energy' && card.subtype === 'Basic';
      });
      // v2.40 月光丘陵：只基本【超】能量
      else if (f === 'BasicPsychicEnergy') hand = hand.filter(c => isBasicEnergyOfType(pool.get(c.cardId), 'Psychic'));
      // v2.89 波動突刺：只基本【鬥】能量
      else if (f === 'BasicFightingEnergy') hand = hand.filter(c => isBasicEnergyOfType(pool.get(c.cardId), 'Fighting'));
      else if (f === 'Item') hand = hand.filter(c => {
        const card = pool.get(c.cardId);
        return card?.supertype === 'Trainer' && card.subtype === 'Item';
      });
      // 對自己手牌丟棄：優先丟能量，再丟訓練家，最後寶可夢
      // 對對手手牌丟棄（枇琶）：丟高價值物品優先（球 / 研究之類 > 其他）
      const isOppHand = sel.sourcePlayerIdx !== sel.actorIdx;
      hand = [...hand].sort((a, b) => {
        const scoreOf = (c: CardInstance) => {
          const card = pool.get(c.cardId);
          if (isOppHand) {
            // 丟對手物品：優先丟訓練家（預期值較高）；若名字含「球」更優先
            if (card?.supertype === 'Trainer') {
              return card.name.includes('球') ? 4 : 3;
            }
            return 1;
          }
          // 丟自己：能量 > 訓練家 > 寶可夢（留場上資源）
          if (card?.supertype === 'Energy') return 3;
          if (card?.supertype === 'Trainer') return 2;
          return 1;
        };
        return scoreOf(b) - scoreOf(a);
      });
      // >>> v6668-selection-groups
      // ⭐v6.668 從手牌「最多各 1 張」（烈焰猴／鴨嘴炎獸）：每組各取 1 張
      if (isGroupsFilter(f)) {
        const keepH = new Set(sanitizeSelectionSet('hand-discard', f, hand, pool, { params: sel.params }));
        hand = hand.filter(c => keepH.has(c.iid));
      }
      // <<< v6668-selection-groups
      const count = Math.min(sel.maxCount, hand.length);
      return { type: 'RESOLVE_SELECTION', selectedIids: hand.slice(0, count).map(c => c.iid) };
    }

    // 手牌選擇（不丟棄，如神奇糖果）
    case 'hand-choose': {
      // ⭐v6.429 夜間學院：牌庫頂借招打法時，放手牌裡最好的借招目標
      if (sel.effectKey === 'night-academy-top') {
        const iid = pickNightAcademyCard(state, sel.actorIdx, pool);
        if (iid) return { type: 'RESOLVE_SELECTION', selectedIids: [iid] };
      }
      const validIids = sel.params?.validIids as string[] | undefined;
      const hand = validIids
        ? actorPlayer.hand.filter(c => validIids.includes(c.iid))
        : actorPlayer.hand;
      if (hand.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      return { type: 'RESOLVE_SELECTION', selectedIids: [hand[0].iid] };
    }

    // 回復目標
    case 'heal-target': {
      const validIids = sel.params?.validIids as string[] | undefined;
      const allPokes: CardInstance[] = [
        ...(actorPlayer.active ? [actorPlayer.active] : []),
        ...actorPlayer.bench,
      ];
      let targets = validIids ? allPokes.filter(c => validIids.includes(c.iid)) : allPokes;
      if (targets.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      // v3.99 日光轉移特例 — 妙蛙花優先策略避免無限循環
      if (sel.effectKey === 'sunlight-transfer-source' || sel.effectKey === 'sunlight-transfer-target') {
        const isBasicGrass2 = (eInst: { cardId: string }) => {
          const ec = pool.get(eInst.cardId);
          if (!ec || ec.supertype !== 'Energy' || ec.subtype !== 'Basic') return false;
          return ec.pokemonType === 'Grass' || /【草】/.test(ec.name);
        };
        const meAttacker = targets.find(c => pool.get(c.cardId)?.name === '超級妙蛙花ex');
        if (sel.effectKey === 'sunlight-transfer-source') {
          // source 端：避免從妙蛙花ex 抽走能量，選非妙蛙花且有最多草能的（一次抽最多）
          const nonMe = targets.filter(c => !meAttacker || c.iid !== meAttacker.iid);
          if (nonMe.length > 0) {
            const best = nonMe.reduce((a, b) => {
              const aGrass = a.energyAttached.filter(isBasicGrass2).length;
              const bGrass = b.energyAttached.filter(isBasicGrass2).length;
              return aGrass >= bGrass ? a : b;
            });
            return { type: 'RESOLVE_SELECTION', selectedIids: [best.iid] };
          }
          // fallback：只剩妙蛙花ex 有草能（罕見）→ 走原邏輯
        } else {
          // target 端：優先選妙蛙花ex 當接收方（草能集中到主力）
          if (meAttacker) {
            return { type: 'RESOLVE_SELECTION', selectedIids: [meAttacker.iid] };
          }
          // 場上沒妙蛙花ex 但 picker 仍開（理論上不會 — USE_ABILITY 在 ability owner 不在場時無法觸發）
        }
      }
      // 預設：選傷害最多的（最需要治療的）
      const best = targets.reduce((a, b) => a.damage >= b.damage ? a : b);
      return { type: 'RESOLVE_SELECTION', selectedIids: [best.iid] };
    }

    // 棄牌區搜尋
    case 'discard-search': {
      const f = sel.filter ?? '';
      // v6.016 批4:三重結構修復——F2 讀 sourcePlayerIdx（原誤硬讀 actorPlayer.discard→惡作劇作畫等
      //   「從對手棄牌區選卡」招式 AI 送錯 iid 靜默失效）；F1 params.validIids 前置交集（原完全不讀）；
      //   中央求值器補齊缺失 filter（豐收漁網/塔拉剛/電氣發電機等原落 fallthrough 亂撿不符卡面的卡）。
      const validIidsDS = sel.params?.validIids as string[] | undefined;
      let discardBase = srcPlayer.discard;
      if (validIidsDS) discardBase = discardBase.filter(c => validIidsDS.includes(c.iid));
      let discard = discardBase.filter(c => {
        const card = pool.get(c.cardId);
        if (!card) return false;
        if (isKnownSelectionFilter('discard-search', f)) return evaluateSelectionFilter('discard-search', f, c, card, { params: sel.params }) === true;   // ⭐v6.669 傳 params（'Groups'）
        if (f === 'PokemonOrEnergy') return (card.supertype === 'Pokemon') || card.supertype === 'Energy';
        if (f === 'PokemonOrBasicEnergy') {
          // v2.43：夜間擔架用 — 寶可夢或基本能量（排除 Special Energy / Pokemon 道具）
          if (card.supertype === 'Pokemon') return true;
          if (card.supertype === 'Energy' && card.subtype === 'Basic') return true;
          return false;
        }
        if (f === 'PokemonNonExOrBasicEnergy') {
          // ⭐v6.404：水蓮的照顧的卡面是「擁有規則的寶可夢」除外（不是「ex」除外）。
          //   這一段在 isKnownSelectionFilter 之後已經是死碼，但留著舊判準＝同一件事三份
          //   （中央＋這裡＋UI），Rule 38 不允許。
          if (card.supertype === 'Pokemon' && !isRulePokemon(card)) return true;
          if (card.supertype === 'Energy' && card.subtype === 'Basic') return true;
          return false;
        }
        // v3.829 fix：變化之書 / 寶寶球 用 filter='Basic'，原本 fallback return true 讓 AI 抓到莉莉艾的決意。
        if (f === 'Basic')           return card.supertype === 'Pokemon' && !card.evolvesFrom
                                            && card.subtype !== 'Stage1' && card.subtype !== 'Stage2';
        // v2.40 修正：原本 supertype === 'Energy' 是 bug（= 所有能量，會選到 Special Energy）
        if (f === 'BasicEnergy')     return card.supertype === 'Energy' && card.subtype === 'Basic';
        if (f === 'BasicPsychicEnergy') {
          return isBasicEnergyOfType(card, 'Psychic');
        }
        // v2.89 波動突刺：只基本【鬥】能量
        if (f === 'BasicFightingEnergy') {
          return isBasicEnergyOfType(card, 'Fighting');
        }
        // v2.135：聖灰
        if (f === 'Pokemon') return card.supertype === 'Pokemon';
        return true;
      });
      // >>> v6669-fishnet-groups
      // ⭐v6.669 棄牌區的多組選擇（豐收漁網）：每組各取前 N 張（同一份 sanitizeSelectionSet）
      if (isGroupsFilter(f)) {
        const keepD = new Set(sanitizeSelectionSet('discard-search', f, discard, pool, { params: sel.params }));
        discard = discard.filter(c => keepD.has(c.iid));
      }
      // <<< v6669-fishnet-groups
      const count = Math.min(sel.maxCount, discard.length);
      return { type: 'RESOLVE_SELECTION', selectedIids: discard.slice(0, count).map(c => c.iid) };
    }

    // v2.139 modal-choice：兩/多選一文字選單（烏栗等）
    // v2.201 擴展：偵測 params.stepper（泰姆猜 HP 等）— AI 直接送 init 值
    // v2.257 擴展：effectKey 專屬 heuristic（高溫燃燒器：價值排序丟棄目標）
    case 'modal-choice': {
      const stepper = sel.params?.stepper as { min: number; max: number; step: number; init: number } | undefined;
      if (stepper) {
        // AI 簡化：直接送出 init（卡牌設計 init 通常為「中位數合理猜測」）
        // 泰姆 case 為避免 AI 直接答對，effect 側已將 init 設為「常見 HP 中位數 100」而非實際 HP
        return { type: 'RESOLVE_SELECTION', selectedIids: [String(stepper.init)] };
      }
      const optsAll = (sel.params?.options as Array<{ id: string; text: string; disabled?: boolean }>) ?? [];
      // ⭐v6.771 選項裡不受影響的（高溫燃燒器／道具拆除器）⇒ 有其他選項時不選
      const immuneOpt = Array.isArray(sel.params?.immuneIids) ? (sel.params!.immuneIids as string[]) : [];
      const optsEff = optsAll.filter(o => !immuneOpt.includes(o.id));
      const opts = immuneOpt.length && optsEff.length ? optsEff : optsAll;

      // v2.257 高溫燃燒器專屬：按價值排序選擇丟棄目標
      //   id 格式：'tool:<iid>' / 'energy:<iid>:<eid>' / 'stadium'
      //   優先順序：對手戰鬥位特殊能量 > 備戰位特殊能量 > 場地卡 > 戰鬥位 Tool > 備戰位 Tool
      //   理由：特殊能量通常是攻擊核心（如稜鏡/火箭隊/太晶能量），戰鬥位的直接削弱當下回合對手攻擊力。
      if (sel.effectKey === 'heat-burner-pick') {
        const dIdx = (1 - sel.sourcePlayerIdx) as 0 | 1;
        const oppActiveIid = state.players[dIdx].active?.iid;
        type Opt = { id: string; text: string; disabled?: boolean };
        const energyActive: Opt[] = [];
        const energyBench: Opt[] = [];
        const stadiums: Opt[] = [];
        const toolActive: Opt[] = [];
        const toolBench: Opt[] = [];
        for (const o of opts) {
          if (o.disabled) continue;
          if (o.id === 'stadium') stadiums.push(o);
          else if (o.id.startsWith('energy:')) {
            const targetIid = o.id.split(':')[1];
            (targetIid === oppActiveIid ? energyActive : energyBench).push(o);
          } else if (o.id.startsWith('tool:')) {
            const targetIid = o.id.split(':')[1];
            (targetIid === oppActiveIid ? toolActive : toolBench).push(o);
          }
        }
        const ordered = [...energyActive, ...energyBench, ...stadiums, ...toolActive, ...toolBench];
        const pick = ordered[0] ?? opts.find(o => !o.disabled) ?? opts[0];
        return { type: 'RESOLVE_SELECTION', selectedIids: pick ? [pick.id] : [] };
      }

      // v3.711 hotfix: 腎上腺腦力 modal-choice picker 被砍 (見 maroon_dragon_deck.ts)，
      //   原 v3.71 在這裡的 dragapultAdrenalCount handler 已 dead code 移除。
      //   若舊存檔仍有 pending → fallback 走下方「第一個非 disabled」自然解決。

      // 預設：選第一個非 disabled 選項
      const first = opts.find(o => !o.disabled) ?? opts[0];
      return { type: 'RESOLVE_SELECTION', selectedIids: first ? [first.id] : [] };
    }

    // v2.164 reorder-deck-top：排序牌庫頂 N 張（推理組合 / 蕾荷）
    case 'reorder-deck-top': {
      const candIids = (sel.params?.candidateIids as string[] | undefined) ?? [];
      // AI 簡化：保留所有候選並維持原順序（即使 allowDiscard 也不丟棄）
      // ⚠ v6.123：推理組合改成「看完再決定」後會帶 params.altAction（重洗放回牌庫下方）。
      //   AI **刻意不採用** altAction，維持既有的「保留原順序」簡化 ——
      //   這與 v6.123 之前 AI 走 modal-choice 一律選第一個選項（＝排序）的行為**逐 bit 相同**，
      //   所以本次改動對 AI 對局零回歸。日後 audit 看到這裡不必當成缺口。
      return { type: 'RESOLVE_SELECTION', selectedIids: [...candIids] };
    }

    // v5.188 AI 處理 energy-distribute (龐克練肌 / 烈火亂舞 / 充溢之力 / 熱帶狂燒 / 滿載心田 等)
    //   原本 AI 沒此 case → 走 default → selectedIids: [] → resolver 早 return → 能量不附
    //   修：round-robin 平均分配能量到 validIids（簡化策略，不挑最佳目標）
    //   selectedIids 長度 = totalCount，每個元素 = 該張能量要附給哪一隻 validIid
    case 'energy-distribute': {
      const _allValid = (sel.params?.validIids as string[] | undefined) ?? [];
      // ⭐v6.771 過度放電：分配完就會昏厥的磁怪（params.selfKoAfter）不附，除非沒有別隻
      const _alive = _allValid.filter(iid => iid !== sel.params?.selfKoAfter);
      const validIids = _alive.length > 0 ? _alive : _allValid;
      const totalCount = (sel.params?.totalCount as number | undefined) ?? sel.maxCount;
      if (validIids.length === 0 || totalCount <= 0) {
        return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      }
      // 實驗13：多龍/路卡Z軸依預想表分配（主攻缺能優先、湊滿招式費用就停），不平均散
      if (isBlazikenDragapult(actorPlayer, pool)) { // 實驗13b：路卡Z -3.20pp 觸擋，限多龍軸
        const field = [actorPlayer.active, ...actorPlayer.bench].filter(Boolean) as CardInstance[];
        const targets = validIids
          .map(iid => field.find(c => c.iid === iid))
          .filter(Boolean) as CardInstance[];
        const prio = (c: CardInstance) => {
          const name = pool.get(c.cardId)?.name ?? '';
          if (['多龍巴魯托ex', '超級路卡利歐Zex'].includes(name)) return 100;
          if (['火焰雞ex', '巨金怪'].includes(name)) return 80;
          if (['多龍奇', '力壯雞', '金屬怪'].includes(name)) return 50;
          if (['含羞苞', '謝米', '願增猿'].includes(name)) return -100;
          return 10;
        };
        const needOf = (c: CardInstance) => {
          const card = pool.get(c.cardId);
          const maxCost = Math.max(0, ...(card?.attacks ?? []).map(a => a.cost?.length ?? 0));
          return Math.max(0, maxCost - c.energyAttached.length);
        };
        const sorted = [...targets].sort((a, b) => prio(b) - prio(a));
        const out: string[] = [];
        for (const t of sorted) {
          const give = Math.min(needOf(t), totalCount - out.length);
          for (let i = 0; i < give; i++) out.push(t.iid);
          if (out.length >= totalCount) break;
        }
        let i = 0;
        while (out.length < totalCount && sorted.length) { out.push(sorted[i % sorted.length].iid); i++; }
        if (out.length) return { type: 'RESOLVE_SELECTION', selectedIids: out };
      }
      // round-robin：把 totalCount 個 counter 平均散在 validIids 上
      // （AI 簡化：不挑「最該附能的主打手」— 先求能跑完 chain，後續優化見 TODO）
      const out: string[] = [];
      for (let i = 0; i < totalCount; i++) {
        out.push(validIids[i % validIids.length]);
      }
      return { type: 'RESOLVE_SELECTION', selectedIids: out };
    }

    // v3.43 魔靈多龍 幻影奇襲 (200 + 6 個傷害指示物自由分配對手備戰)
    case 'damage-distribute': {
      const totalCounters = (sel.params?.totalCounters as number) ?? 6;
      const placedBefore = (sel.params?.placedCounters as number) ?? 0;
      const counterDamage = (sel.params?.counterDamage as number) ?? 10;
      const remaining = totalCounters - placedBefore;
      // ⭐v6.529（Fable 審查 P2-1）：「抽走」模式（abraRemove：傷害集結、奇異駭入）——不是放置，
      //   每隻上限＝身上的指示物數、只能選 validIids。原本誤用「放置」演算法 ⇒ 挑到無傷的寶可夢、被夾成 0。
      //   ⚠ 只限 gatherToActive（傷害集結：確認後全部改放到對手戰鬥寶可夢）。奇異駭入的第二段「分配」AI 只會放備戰，
      //     套這支會把對手戰鬥位的指示物抽走後丟掉＝替對手治療（v6.529 複審抓到）⇒ 奇異駭入維持舊行為。
      if (sel.params?.abraRemove === true && sel.params?.gatherToActive === true) {
        const _v = sel.params?.validIids as string[] | undefined;
        const _base = sel.params?.includeActive === true && srcPlayer.active ? [srcPlayer.active, ...srcPlayer.bench] : srcPlayer.bench;
        const _cands = _base.filter((c) => !_v || _v.includes(c.iid));
        const _out: string[] = [];
        for (const c of _cands) {
          const k = damageCounterCount(c);
          for (let i = 0; i < k && _out.length < sel.maxCount; i++) _out.push(c.iid);
        }
        return { type: 'RESOLVE_SELECTION', selectedIids: _out };
      }
      // ⭐v6.543（審查 P3-1）：候選走中央 damageDistributeCandidates 並尊重 validIids（排除免疫目標）；
      //   ⚠ 刻意維持只放備戰（includeActive:false）——v6.529 複審：奇異駭入讓 AI 動戰鬥位會變成替對手治療。
      const benchPool = damageDistributeCandidates({ ...(sel.params as Record<string, unknown> | undefined), includeActive: false }, srcPlayer);
      if (benchPool.length === 0 || remaining <= 0) {
        return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      }
      const ids = dragapultDistribute6Counters(benchPool, remaining, counterDamage, pool, state, (sel.minCount ?? 0) >= remaining);
      return { type: 'RESOLVE_SELECTION', selectedIids: ids };
    }

    case 'active-energy-discard': {
      // >>> v6686-opponent-energy-ai
      if (sel.params?.opponentEnergyReturn === true) {
        return { type: 'RESOLVE_SELECTION', selectedIids: chooseOpponentEnergyReturn(state, sel.actorIdx, sel.params, pool) };
      }
      // <<< v6686-opponent-energy-ai
      // v5.800：丟/移對手能量或回手(sourcePlayerIdx≠actor)=對 AI 有利→取滿 maxCount；
      //   丟自己能量(成本，sourcePlayerIdx=actor)→只取 minCount。
      const _srcAct = srcPlayer.active;
      // ⭐v6.523：候選改走與 UI 同一支中央述詞（targetIid／scope／fromDiscard／validIids 都在裡面）。
      //   原本只讀戰鬥寶可夢的能量 ⇒ 希嘉娜的信賴（能量在剛換到備戰的那隻身上，params.targetIid）AI 永遠選不到，
      //   只能送空選擇（v6.523 Fable 審查抓到）。
      const _cand = activeEnergyDiscardCandidates(sel.params as Record<string, unknown> | undefined, srcPlayer).map(e => e.iid);
      if (_cand.length === 0) return { type: 'RESOLVE_SELECTION', selectedIids: [] };
      // ⭐v6.039 撤退費 picker（effectKey='retreat-energy-discard'）是**單位數**而非張數判定。
      //   resolver 驗的是 `totalEnergyUnits(選中) >= retreatCost`；原本自方能量一律只取
      //   minCount(=1) 張，撤退費 2 而選中那張只有 1 unit 時 resolver 直接 return state
      //   （動作被拒）→ AI 對同一動作無限重試而卡死。
      //   ⚠這是**潛伏 bug**：AI 在 v6.039 之前從不撤退，所以永遠碰不到；一旦 AI 學會撤退
      //     就會踩到。所以撤退決策接線前必須先補這裡。
      //   累加方向與引擎自動丟棄一致（從後往前），避免同一場面 AI 與引擎丟出不同能量。
      const _retreatCost = sel.params?.retreatCost as number | undefined;
      if (_retreatCost != null && _srcAct) {
        const _eligible = _srcAct.energyAttached.filter(e => _cand.includes(e.iid));
        const _picked = pickFewestEnergyCards(_eligible, _retreatCost, energyUnitCounter(pool, state, sel.actorIdx, _srcAct));
        return { type: 'RESOLVE_SELECTION', selectedIids: _picked.map(e => e.iid) };
      }
      const _isOpp = sel.sourcePlayerIdx !== sel.actorIdx;
      // v5.949 unitTarget 模式(如噴射旋風):選 maxCount 張(k≤N,guard 已保證單位≥N→合法);否則原邏輯。
      const _uT = sel.params?.unitTarget as number | undefined;
      // ⭐v6.683（複審 P3-1）自己的能量、unitTarget 模式：和撤退同一個方向——從最後附上的往前逐張累加單位，夠了就停
      //   （原本一律取最前面 maxCount 張 ⇒ 滑燒火焰會丟掉最先附上的薄霧、火箭隊能量時會多丟）。
      if (_uT != null && !_isOpp && _srcAct) {
        const _ownerU = (sel.params?.unitOwnerIdx as 0 | 1 | undefined) ?? (sel.actorIdx as 0 | 1);
        if (sel.effectKey === 'slither-flame-discard-pick') {
          const eligible = _srcAct.energyAttached.filter(e => _cand.includes(e.iid));
          const picked = pickFewestEnergyCards(eligible, _uT, energyUnitCounter(pool, state, _ownerU, _srcAct));
          return { type: 'RESOLVE_SELECTION', selectedIids: picked.map(e => e.iid) };
        }
        const _capU = Math.min(sel.maxCount ?? _cand.length, _cand.length);
        const _pickedU: string[] = [];
        for (let i = _cand.length - 1; i >= 0 && _pickedU.length < _capU; i--) {
          _pickedU.unshift(_cand[i]);
          const _insts = _srcAct.energyAttached.filter(e => _pickedU.includes(e.iid));
          if (totalEnergyUnits(_insts, pool, state, _ownerU, _srcAct) >= _uT) break;
        }
        return { type: 'RESOLVE_SELECTION', selectedIids: _pickedU };
      }
      const _want = (_uT != null) ? (sel.maxCount ?? 1) : (_isOpp ? (sel.maxCount ?? 1) : (sel.minCount ?? 0));
      return { type: 'RESOLVE_SELECTION', selectedIids: _cand.slice(0, Math.min(_want, _cand.length)) };
    }
    default:
      return { type: 'RESOLVE_SELECTION', selectedIids: [] };
  }
}

// ── 輔助 ──────────────────────────────────────────────────────────────────────

/**
 * 從備戰區選最佳的送出。
 * v2.357 修正：
 * - Zoroark ex 應該**優先**送上場（暗黑底牌需要它在 active 才能複製備戰招式）
 * - 那些高能量需求的（N's 萊希拉姆 / 達摩狒狒）不該輕易上 active，因為它們
 *   沒能量就打不了招式，且 HP 高並不構成選擇它們的理由
 * - 優先順序：Zoroark ex > 能發招式的 > HP 最高的普通寶可夢
 */
function pickBestActive(bench: CardInstance[], pool: Map<string, Card>, state?: GameState): CardInstance {
  if (!bench.length) return bench[0]; // fallback

  // 輔助：檢查某只寶可夢是否「當前就能發招式」
  const canAttackNow = (inst: CardInstance): boolean => {
    const card = pool.get(inst.cardId);
    if (!card?.attacks?.length) return false;
    for (const atk of card.attacks) {
      if (canAffordAttack(inst, atk.cost, pool, state, state?.activePlayerIndex, atk.name)) {
        return true;
      }
    }
    return false;
  };

  // Zoroark ex：暗黑底牌需要它在 active，應該優先送上場
  const zoroarkEx = bench.find(b => pool.get(b.cardId)?.name === 'N的索羅亞克ex');
  if (zoroarkEx) return zoroarkEx;

  // 能發招式的，選 HP 最高的
  const canAtk = bench.filter(b => canAttackNow(b));
  if (canAtk.length > 0) {
    return canAtk.reduce((a, b) =>
      getEffectiveHP(a, pool, state) >= getEffectiveHP(b, pool, state) ? a : b
    );
  }

  // 都不能發招式：選 HP 最高的普通寶可夢
  return bench.reduce((a, b) =>
    getEffectiveHP(a, pool, state) >= getEffectiveHP(b, pool, state) ? a : b
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// v3.43 魔靈多龍 preset 牌組策略特製
//
// 戰術核心：「斷頭線」— 把對手主威脅推進「我方下次攻擊一發 KO」的距離。
// 三條 KO 線：
//   - 多龍巴魯托ex|幻影奇襲：戰鬥場 200 傷害；備戰 6 顆指示物（最多 60 傷害任意分配）
//   - 黑夜魔靈|咒詛炸彈：對手任意 1 隻 +130 傷害（自爆換 KO 或斷頭線）
//   - 彷徨夜靈|咒詛炸彈：對手任意 1 隻 +50 傷害（同上 縮小版）
// 配合卡：
//   - 老大指令：抓對手備戰已壓到 200 線內的 ex 到戰鬥場（讓多龍 KO 取 2 獎賞）
//   - 願增猿|腎上腺腦力：把己方多龍承受的傷害挪到對手身上（壓 KO 線）
//   - 含羞苞|癢癢花粉：前期戰鬥場用，封對手物品卡爭取進化時間
// ══════════════════════════════════════════════════════════════════════════════

/** 偵測玩家是否使用「魔靈多龍」preset 牌組。
 *  指紋：同時擁有「多龍巴魯托ex」+「黑夜魔靈」+「含羞苞」。
 *  火焰雞多龍 preset 沒有黑夜魔靈與含羞苞 → 不會誤判。 */
function isMarruneDragapult(player: PlayerState, pool: Map<string, Card>): boolean {
  const all = [
    ...(player.active ? [player.active] : []),
    ...player.bench, ...player.hand, ...player.deck, ...player.discard, ...player.prizes,
  ];
  let hasDragapult = false, hasNightmare = false, hasSweetVeil = false;
  for (const c of all) {
    const n = pool.get(c.cardId)?.name;
    if (!n) continue;
    if (n === '多龍巴魯托ex') hasDragapult = true;
    else if (n === '黑夜魔靈') hasNightmare = true;
    else if (n === '含羞苞') hasSweetVeil = true;
    if (hasDragapult && hasNightmare && hasSweetVeil) return true;
  }
  return false;
}

// 實驗2（2026-12-20 小秘書）：火焰雞軸多龍也走能量預想表特化（原本只有魔靈軸）。
//   判準：牌組含多龍巴魯托ex＋火焰雞ex＋含羞苞。
function isBlazikenDragapult(player: PlayerState, pool: Map<string, Card>): boolean {
  const all = [
    ...(player.active ? [player.active] : []),
    ...player.bench, ...player.hand, ...player.deck, ...player.discard, ...player.prizes,
  ];
  let hasDragapult = false, hasBlaziken = false, hasBudew = false;
  for (const c of all) {
    const n = pool.get(c.cardId)?.name;
    if (!n) continue;
    if (n === '多龍巴魯托ex') hasDragapult = true;
    else if (n === '火焰雞ex') hasBlaziken = true;
    else if (n === '含羞苞') hasBudew = true;
    if (hasDragapult && hasBlaziken && hasBudew) return true;
  }
  return false;
}

// v3.71：用 getEffectiveHP 含 Tool/Stadium/passive 加成
//   原本只取 card.hp - damage 會在對手裝英雄斗篷(+100)/激動競技場(+30)等場景算錯 KO 線。
//   減傷類效果（莓榴果 -60 對龍、damageReduceNextHit -N 等）不在 HP 計算內。
function _remHP(inst: CardInstance, pool: Map<string, Card>, state?: GameState): number {
  return Math.max(0, getEffectiveHP(inst, pool, state) - inst.damage);
}

function _isEx(inst: CardInstance, pool: Map<string, Card>): boolean {
  const n = pool.get(inst.cardId)?.name ?? '';
  return /ex|ＥＸ/i.test(n);
}

// v3.71：對手側「不會被放置傷害指示物」的免疫檢查
//   對戰圓形競技場 (Stadium, M2 I) - bench-only immunity
//   探探鼠｜監視之眼 (ability, M4 J) - 全場 immunity
function _hasOppCounterImmunity(
  state: GameState, myIdx: 0 | 1, pool: Map<string, Card>,
  scope: 'bench' | 'active' | 'all',
): boolean {
  if (scope !== 'active') {
    const stName = state.activeStadium ? pool.get(state.activeStadium.cardId)?.name : undefined;
    if (stName === '對戰圓形競技場') return true;
  }
  const dIdx = (1 - myIdx) as 0 | 1;
  const opp = state.players[dIdx];
  const allOpp = [...(opp.active ? [opp.active] : []), ...opp.bench];
  for (const c of allOpp) {
    // ⭐ v6.202：原本只 inline 擋「火箭隊的監視塔」一種消除來源（招式版暗夜羽擊／
    //   passive 振翼髮｜暗夜羽擊 全漏），而且是 _shared.hasOakEye 之外的**第二份**判定。
    //   改走 v6.196 中央述詞：AI 與引擎對「監視之眼還在不在」的看法從此不會分岔。
    if (hasEffectiveAbilityByInst(state, dIdx, c, pool, '監視之眼')) return true;
  }
  return false;
}

// v3.71：多龍巴魯托ex 是否在場且能量 1F+1P 滿足幻影奇襲 200
function _canDragapultPhantomStrike(state: GameState, myIdx: 0 | 1, pool: Map<string, Card>): boolean {
  const me = state.players[myIdx];
  const allMine = [...(me.active ? [me.active] : []), ...me.bench];
  return allMine.some(c => {
    if (pool.get(c.cardId)?.name !== '多龍巴魯托ex') return false;
    let fire = 0, psy = 0;
    for (const e of c.energyAttached) {
      const ec = pool.get(e.cardId);
      if (!ec) continue;
      if (ec.pokemonType === 'Fire' || ec.name.includes('【火】')) fire++;
      if (ec.pokemonType === 'Psychic' || ec.name.includes('【超】')) psy++;
    }
    return fire >= 1 && psy >= 1;
  });
}

// v3.71：手上是否有 Gust 系支援者
// v6.191：卡名清單收斂到 src/lib/game/gust-supporters.ts 的 GUST_SUPPORTER_NAMES ——
//   寫死單一卡名會讓 AI 對「卡面相同、卡名多了冠名」的新印刷視而不見。
function _hasGustInHand(player: PlayerState, pool: Map<string, Card>): boolean {
  return player.hand.some(c => {
    const n = pool.get(c.cardId)?.name;
    return !!n && GUST_SUPPORTER_NAMES.includes(n);
  });
}

/** 魔靈多龍 — 能量分配特化：
 *  火/超能量只填多龍奇 / 多龍巴魯托ex（滿 1 火 + 1 超 後不再填）
 *  惡能量只填願增猿（已有 ≥1 顆惡能量則不再填）
 *  其他寶可夢一律不填能量
 *  回傳要 attach 的 action，沒目標 → null（不附能量）
 */
function dragapultEnergyAction(
  state: GameState, player: PlayerState, pool: Map<string, Card>, me: 0 | 1,
): GameAction | null {
  const energies = aiAttachableHandEnergies(state, me, pool);   // ⭐v6.672
  if (energies.length === 0) return null;
  const allMine = [...(player.active ? [player.active] : []), ...player.bench];

  const countOn = (inst: CardInstance, kind: 'Fire'|'Psychic'|'Darkness'): number => {
    let n = 0;
    for (const e of inst.energyAttached) {
      const ec = pool.get(e.cardId);
      if (!ec) continue;
      if (kind === 'Fire' && (ec.pokemonType === 'Fire' || ec.name.includes('【火】'))) n++;
      else if (kind === 'Psychic' && (ec.pokemonType === 'Psychic' || ec.name.includes('【超】'))) n++;
      else if (kind === 'Darkness' && (ec.pokemonType === 'Darkness' || ec.name.includes('【惡】'))) n++;
    }
    return n;
  };

  for (const eInst of energies) {
    const eCard = pool.get(eInst.cardId);
    if (!eCard) continue;
    const isFire = eCard.pokemonType === 'Fire' || eCard.name.includes('【火】');
    const isPsy  = eCard.pokemonType === 'Psychic' || eCard.name.includes('【超】');
    const isDark = eCard.pokemonType === 'Darkness' || eCard.name.includes('【惡】');

    if (isFire || isPsy) {
      // 火/超 → 多龍系（多龍奇 / 多龍巴魯托ex），1 火 + 1 超 為止
      // 優先填戰鬥場上的多龍系（即將攻擊），次之備戰
      const dragons = [
        ...allMine.filter(p => pool.get(p.cardId)?.name === '多龍巴魯托ex'),
        ...allMine.filter(p => pool.get(p.cardId)?.name === '多龍奇'),
      ];
      for (const t of dragons) {
        if (t.cantAttachEnergyThisTurn) continue;  // v5.151 詛咒根等鎖能量
        const f = countOn(t, 'Fire'), p = countOn(t, 'Psychic');
        if (f >= 1 && p >= 1) continue; // 已滿 1F+1P
        if (isFire && f < 1) return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };
        if (isPsy  && p < 1) return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };
      }
    } else if (isDark) {
      // 惡 → 願增猿（1 顆即可，腎上腺腦力觸發條件）；絕不預埋多龍奇/巴魯托（能量預想表）
      for (const t of allMine) {
        if (pool.get(t.cardId)?.name !== '願增猿') continue;
        if (t.cantAttachEnergyThisTurn) continue;  // v5.151 詛咒根等鎖能量
        if (countOn(t, 'Darkness') >= 1) continue;
        return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };
      }
    }
    // 實驗2（2026-12-20）：火能量在多龍線已滿（1火+1超）時改給火焰雞ex（燃燒旋踢火+無），
    //   含羞苞零費招式/撤退永遠不填（此函式本就不填含羞苞）。
    if (isFire) {
      for (const t of allMine) {
        if (pool.get(t.cardId)?.name !== '火焰雞ex') continue;
        if (t.cantAttachEnergyThisTurn) continue;
        if (countOn(t, 'Fire') >= 1) continue;
        return { type: 'ATTACH_ENERGY', energyIid: eInst.iid, targetIid: t.iid };
      }
    }
  }

  // v3.71 P2b fallback：多龍巴魯托ex 在 active 且能量 0 → 附任意能量打噴射頭擊 (1C, 70)
  //   情境：剛上場 active；手上只有 C 能量。不附 = 空在 active；附 1 顆 = 至少 70 點輸出。
  //   v5.151：active 被鎖能量（詛咒根等）→ skip 防無限 retry
  if (player.active && pool.get(player.active.cardId)?.name === '多龍巴魯托ex'
      && player.active.energyAttached.length === 0
      && !player.active.cantAttachEnergyThisTurn
      && energies.length > 0) {
    return { type: 'ATTACH_ENERGY', energyIid: energies[0].iid, targetIid: player.active.iid };
  }
  return null;
}

// 實驗3（2026-12-20 小秘書）：超級路卡利歐Z／巨金怪能量預想表特化（原本無特化，走通用邏輯）。
//   三池：主攻池舞力拳鋼鋼2顆湊滿就停；接力池第二路卡Z 2／巨金怪線預埋至金屬之錘4顆湊滿就停；
//   副攻池（蓋諾/盔甲鳥/大嘴娃）只填戰鬥場當回合收獎手至招式費用上限；
//   利歐路（鬥費招）/謝米不填鋼。原則（Chang）：能量不超過招式所需，多的留接力線。
function isLucarioZMetagross(player: PlayerState, pool: Map<string, Card>): boolean {
  const all = [
    ...(player.active ? [player.active] : []),
    ...player.bench, ...player.hand, ...player.deck, ...player.discard, ...player.prizes,
  ];
  let hasLucario = false, hasMetagrossLine = false;
  for (const c of all) {
    const n = pool.get(c.cardId)?.name;
    if (n === '超級路卡利歐Zex') hasLucario = true;
    else if (n === '巨金怪' || n === '金屬怪') hasMetagrossLine = true;
    if (hasLucario && hasMetagrossLine) return true;
  }
  return false;
}

function lucarioZEnergyAction(
  state: GameState, player: PlayerState, pool: Map<string, Card>, me: 0 | 1,
): GameAction | null {
  const energies = aiAttachableHandEnergies(state, me, pool);
  const steel = energies.find(e => getBasicEnergyType(pool.get(e.cardId)) === 'Metal');   // ⭐v6.740：手牌的基本【鋼】能量（中央判準）
  if (!steel) return null;
  const allMine = [...(player.active ? [player.active] : []), ...player.bench];
  const nameOf = (t: CardInstance) => pool.get(t.cardId)?.name;
  const steelOn = (t: CardInstance) => hostEnergyCardsOfType(t, 'Metal', pool).length;   // ⭐v6.740：中央 host-aware 述詞
  // [名稱, 上限] 依優先序：戰鬥場路卡Z → 備戰路卡Z → 巨金怪 → 金屬怪（預埋）→ 戰鬥場副攻
  const pools: Array<[string, number, boolean]> = [
    ['超級路卡利歐Zex', 2, true],
    ['超級路卡利歐Zex', 2, false],
    ['巨金怪', 4, false],
    ['金屬怪', 4, false],
    ['蓋諾賽克特ex', 3, true],
    ['超級盔甲鳥ex', 3, true],
    ['超級大嘴娃ex', 3, true],
  ];
  for (const [name, cap, activeOnly] of pools) {
    for (const t of allMine) {
      if (nameOf(t) !== name) continue;
      const isActive = player.active?.iid === t.iid;
      if (activeOnly !== isActive && name === '超級路卡利歐Zex') continue;
      if (activeOnly && !isActive) continue;
      if (t.cantAttachEnergyThisTurn) continue;
      if (steelOn(t) >= cap) continue; // 湊滿招式費用就停，不超填
      return { type: 'ATTACH_ENERGY', energyIid: steel.iid, targetIid: t.iid };
    }
  }
  return null;
}

// v3.71 強化：咒詛炸彈 gate
//   1. 直接 KO（對手任意 effectiveHP-damage <= 自身 dmg）
//   2. 壓 KO 線（炸完後要能被「下一個動作」KO）：
//      - 黑夜魔靈 13: 炸完 <=200 + 必須有可發幻影奇襲的多龍 + (active 或 bench+老大指令在手)
//      - 彷徨夜靈 5:  炸完 <=60  + 必須有可發幻影奇襲的多龍 + bench 不被 immune
//   P1a 阻擋：對手 active immune (監視之眼) → 整個失效
//   P1b 阻擋：bench immune (對戰圓形) → 炸 bench 目標全部 skip
function shouldUseCursedBomb(
  state: GameState, myIdx: 0 | 1, _abilityName: string, pokemonName: string,
  pool: Map<string, Card>,
): boolean {
  const counters = pokemonName === '黑夜魔靈' ? 13 : 5;
  const dmg = counters * 10;
  const oppIdx = (1 - myIdx) as 0 | 1;
  const opp = state.players[oppIdx];
  const oppActive = opp.active;
  const allOpp = [...(oppActive ? [oppActive] : []), ...opp.bench];

  if (_hasOppCounterImmunity(state, myIdx, pool, 'active')) return false;
  const benchImmune = _hasOppCounterImmunity(state, myIdx, pool, 'bench');

  // 1. 直接 KO
  for (const t of allOpp) {
    const rem = _remHP(t, pool, state);
    if (rem <= 0) continue;
    const isActiveTgt = oppActive && t.iid === oppActive.iid;
    if (benchImmune && !isActiveTgt) continue;
    if (rem <= dmg) return true;
  }

  // 2. 壓 KO 線：先 check 多龍可攻擊
  if (!_canDragapultPhantomStrike(state, myIdx, pool)) return false;
  const me = state.players[myIdx];
  const hasGust = _hasGustInHand(me, pool);

  for (const t of allOpp) {
    const rem = _remHP(t, pool, state);
    if (rem <= 0) continue;
    const isActiveTgt = oppActive && t.iid === oppActive.iid;
    if (benchImmune && !isActiveTgt) continue;
    const newRem = rem - dmg;
    if (newRem <= 0) continue;

    // 黑夜魔靈 13 → 壓到 200 線
    if (counters === 13 && newRem <= 200) {
      if (isActiveTgt) return true;
      if (hasGust) return true;
    }
    // 彷徨夜靈 5 → 壓到 60 線（只在 bench）
    if (counters === 5 && newRem <= 60 && !isActiveTgt) return true;
  }
  return false;
}

/** 魔靈多龍 — 6 顆指示物分配演算法（damage-distribute auto-resolve）。
 *  對手備戰每隻按「能用最少 counter KO」優先送 KO；剩餘 counter 砸 ex 壓到 200；
 *  最後殘餘平均砸最大威脅。
 *  回傳 selectedIids 陣列（同 iid 出現 N 次 = 該寶可夢吃 N 個 counter）。
 */
function dragapultDistribute6Counters(
  bench: CardInstance[], totalCounters: number, counterDamage: number,
  pool: Map<string, Card>, state?: GameState, mustPlaceAll = false,
): string[] {
  const tracker = bench.map(b => ({
    iid: b.iid,
    rem: _remHP(b, pool, state),
    isEx: _isEx(b, pool),
    hp: getEffectiveHP(b, pool, state),
  }));
  const result: string[] = [];
  let counters = totalCounters;

  // 第 1 階：能用最少 counter KO 的優先（KO 線最近）
  while (counters > 0) {
    const cands = tracker.filter(t => t.rem > 0 && t.rem <= counters * counterDamage);
    if (cands.length === 0) break;
    const target = cands.reduce((a, b) => a.rem <= b.rem ? a : b);
    const need = Math.ceil(target.rem / counterDamage);
    for (let i = 0; i < need && counters > 0; i++) { result.push(target.iid); counters--; }
    target.rem = 0;
  }

  // 第 2 階：剩餘 counter 找 ex 壓到 200（為老大指令鋪路）
  while (counters > 0) {
    const exCands = tracker.filter(t => t.rem > 200 && t.isEx);
    if (exCands.length === 0) break;
    const target = exCands.reduce((a, b) => a.rem >= b.rem ? a : b);
    const need = Math.ceil((target.rem - 200) / counterDamage);
    const use = Math.min(need, counters);
    for (let i = 0; i < use; i++) { result.push(target.iid); counters--; }
    target.rem -= use * counterDamage;
  }

  // 第 3 階：殘餘 counter 砸 HP 最高的（最大威脅）
  while (counters > 0) {
    const cands = tracker.filter(t => t.rem > 0);
    if (cands.length === 0) break;
    const target = cands.reduce((a, b) => a.hp >= b.hp ? a : b);
    result.push(target.iid);
    target.rem = Math.max(0, target.rem - counterDamage);
    counters--;
  }
  // ⭐v6.543（審查 P3-1）：卡面要放滿 N 個（minCount＝maxCount），目標都已經會被打倒時，剩下的照樣放
  //   （放在 HP 最高的那隻上）；否則引擎的少選閘會退回 3 次才放行（無效 dispatch＋log 噪音）。
  if (mustPlaceAll && counters > 0 && tracker.length > 0) {
    const pad = tracker.reduce((a, b) => a.hp >= b.hp ? a : b);
    while (counters > 0) { result.push(pad.iid); counters--; }
  }
  return result;
}

// v3.71：老大指令 picker — 用 effectiveHP（含對手 ex 戴英雄斗篷等）
function dragapultGustPick(
  bench: CardInstance[], pool: Map<string, Card>, state?: GameState,
): CardInstance | null {
  const exTargets = bench.filter(b => {
    const rem = _remHP(b, pool, state);
    return rem > 0 && rem <= 200 && _isEx(b, pool);
  });
  if (exTargets.length === 0) return null;
  return exTargets.reduce((a, b) => _remHP(a, pool, state) <= _remHP(b, pool, state) ? a : b);
}

// v3.71：腎上腺腦力選對手目標（amount 由 adrenal-brain-count picker 預先決定）
function dragapultAdrenalTarget(
  amount: number, oppActive: CardInstance | null, oppBench: CardInstance[],
  pool: Map<string, Card>, state?: GameState,
): CardInstance | null {
  const allOpp = [...(oppActive ? [oppActive] : []), ...oppBench];
  if (allOpp.length === 0) return null;

  const koTargets = allOpp.filter(p => _remHP(p, pool, state) > 0 && _remHP(p, pool, state) <= amount);
  if (koTargets.length > 0) {
    return koTargets.reduce((a, b) => _remHP(a, pool, state) >= _remHP(b, pool, state) ? a : b);
  }

  for (const p of allOpp) {
    const rem = _remHP(p, pool, state);
    if (rem <= 0) continue;
    const isActiveTgt = oppActive && p.iid === oppActive.iid;
    const newRem = rem - amount;
    if (isActiveTgt && newRem <= 200 && newRem > 0) return p;
    if (!isActiveTgt && newRem <= 60 && newRem > 0) return p;
  }

  return allOpp.reduce((a, b) => {
    const ah = getEffectiveHP(a, pool, state);
    const bh = getEffectiveHP(b, pool, state);
    return ah >= bh ? a : b;
  });
}

// v3.711 hotfix：腎上腺腦力卡面「最多3個」是上限不是玩家選擇 — 全搬機制無 picker。
//   v3.71 加的 dragapultAdrenalCount 已 dead code 刪除。

