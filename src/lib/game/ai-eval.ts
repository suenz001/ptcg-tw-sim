/**
 * AI 場面評估 —— 以「引擎試打」為唯一權威（v6.039）。
 *
 * 【為什麼不讓 AI 自己算傷害】
 * 一次攻擊的實際傷害牽涉：弱點×2、抵抗力、道具減傷（渾厚鱗片等）、被動特性、
 * 完全免疫、太晶、擲幣免傷、放置指示物 vs 造成傷害的區別……這些散落在 engine.ts
 * 與數百張卡效果裡。AI 若自己重算一份公式，就變成「同一條規則有兩份實作」——
 * 那正是本專案反覆踩過的坑（改了一邊忘了另一邊，且不會有任何錯誤訊息）。
 * 直接把盤面複製一份、用引擎真的打一次，看到的就是玩家會看到的結果。
 *
 * 【⚠隨機序列必須隔離】
 * applyAction 內部可能擲幣（Math.random）。若不隔離，AI 每「思考」一次就偷走一段
 * 真實對局的隨機序列 —— 表面上看不出來，但會讓固定種子的測試無法重現，也讓
 * 「AI 想得多寡」影響到牌堆與擲幣結果。模擬期間換上獨立 PRNG，結束**一定**還原。
 *
 * 【這不是上帝視角】
 * 只用公開資訊：雙方場上的寶可夢、附加的能量與道具、傷害指示物、競技場。
 * **不讀**任何一方的手牌與牌庫內容 —— 那是 v5.963／v6.021 一路守下來的界線，
 * 把它固化進 AI 等於植入作弊知識。
 */
import type { Card } from '$lib/cards/types';
import type { GameState, CardInstance, GameAction } from './types';
import { knownDeckTopIids, recordKnownDeckTop } from './deck-top-known';   // ⭐v6.429
import { applyAction, getAvailableAttacks, getEffectiveAttacks, getEffectiveHP, settlePendingOnDamaged } from './engine';

/** 一次試打的結果。dealt 只在「沒擊倒」時有意義（擊倒時傷害多寡不重要）。 */
export interface AttackOutcome {
  /** 引擎有沒有接受這個動作（被拒代表這招當下不能用） */
  ok: boolean;
  /** 對手戰鬥位是否被擊倒 */
  ko: boolean;
  /** 對對手戰鬥位造成的傷害增量 */
  dealt: number;
  /** 打完後是否還停在待選擇（估值可信度較低） */
  unresolved: boolean;
}

const DEAD: AttackOutcome = { ok: false, ko: false, dealt: 0, unresolved: false };

/**
 * 模擬期間隔離 Math.random。
 * ⚠務必用 try/finally 還原 —— 中途 throw 而沒還原的話，整場對局的隨機來源就被
 *   換成這裡的固定 PRNG，症狀是「洗牌怪怪的」而幾乎不可能被聯想到 AI 評估。
 */
let _simSeed = 0x9e3779b9;
export function withIsolatedRandom<T>(fn: () => T): T {
  const orig = Math.random;
  let a = (_simSeed = (_simSeed + 0x6d2b79f5) >>> 0);
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = orig;
  }
}

/** 深拷貝盤面。引擎多數 handler 是 immutable，但有就地改 shallow copy 的路徑，一律拷貝才安全。 */
export function cloneState(state: GameState): GameState {
  try {
    return typeof structuredClone === 'function'
      ? structuredClone(state)
      : (JSON.parse(JSON.stringify(state)) as GameState);
  } catch {
    return JSON.parse(JSON.stringify(state)) as GameState;
  }
}

/**
 * ⭐⭐**資訊紅線的中央防線**：模擬前把雙方牌庫洗亂。
 *
 * 現役有 111 個招式會抽牌或查看牌庫（「從自己的牌庫抽出N張」「查看自己的牌庫上方9張」…）。
 * 試打時引擎會**真的翻牌庫**，所以只要估值讀到任何受此影響的結果，AI 就等於偷看了
 * 自己牌庫的順序 —— 這是本站一路守下來的紅線（v5.963／v6.021），而且**不可見**：
 * 不會有錯誤訊息，只會讓 AI 在某些卡上莫名地強。
 *
 * 洗亂之後，模擬在資訊論上等價於一次合法的隨機採樣（牌庫順序本來就不可知），
 * 即使估值端日後寫錯、讀了依賴牌庫的欄位，也讀不到真實順序。
 * ⚠這是**中央**防線：所有模擬入口都必須經過它，不要在個別估值函式裡各自防。
 * ⚠洗亂只在複本上做，絕不碰真實對局的 state。
 */
export function shuffleHiddenZonesForSim(st: GameState, keepKnownFor?: 0 | 1): GameState {
  // ⭐v6.429 行動方**自己擺到牌庫頂、合法知道**的那幾張（暗碼迷的解讀／夜間學院）保留在原位，
  //   只打亂它們以下的部分；對手的牌庫一律整副打亂（AI 不可以知道對手擺了什麼）。
  //   驗證與「牌庫一被動過就作廢」都在 deck-top-known.ts。
  // ⭐v6.430（fable 審查 D）看不到的區域**合在一起**重新發牌，而不是只洗牌庫：
  //   - 對手的手牌：行動方看不到內容，只知道張數。舊版試打盤面裡對手手牌是真的 ⇒ 依對手手牌內容而定的招
  //     （粉碎脈衝、叼去藏、能量吸管…）試打結果等於偷看了對手手牌；批次 C 把「效果有沒有發生」納入出招決策後更明顯。
  //   - 蓋著的獎賞卡（雙方）：連自己都不知道是哪幾張。
  //   ⇒ 每一方「牌庫（已知牌庫頂以下）＋蓋著的獎賞卡＋（非行動方的）手牌」合成一疊洗亂，再依原張數發回原位置；
  //     正面朝上的獎賞卡與行動方自己的手牌不動。這在資訊上等價於一次合法的隨機採樣。
  //   ⚠ keepKnownFor 沒給（不知道行動方）時，雙方手牌都當成看不到。
  const keep = keepKnownFor === 0 || keepKnownFor === 1 ? knownDeckTopIids(st, keepKnownFor) : [];
  st.players.forEach((p, pi) => {
    const k = pi === keepKnownFor ? keep.length : 0;
    type Slot = { zone: 'deck' | 'hand' | 'prizes'; i: number };
    const slots: Slot[] = [];
    for (let i = k; i < p.deck.length; i++) slots.push({ zone: 'deck', i });
    p.prizes.forEach((c, i) => { if (!(c as { faceUp?: boolean }).faceUp) slots.push({ zone: 'prizes', i }); });
    if (pi !== keepKnownFor) p.hand.forEach((_c, i) => slots.push({ zone: 'hand', i }));
    const cards = slots.map((sl) => p[sl.zone][sl.i]);
    // Fisher-Yates；此處的 Math.random 已被 withIsolatedRandom 換成隔離 PRNG
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    // 正面朝上的獎賞卡不在 slots 裡，所以發來發去的都是蓋著的卡，不必處理 faceUp
    slots.forEach((sl, n) => { p[sl.zone][sl.i] = cards[n]; });
  });
  // 假想盤面的牌庫下半段已經打亂 ⇒ 重新記一次，巢狀試算（換人估值 → 試打）才看得到同一份已知牌庫頂
  return keep.length && (keepKnownFor === 0 || keepKnownFor === 1) ? recordKnownDeckTop(st, keepKnownFor, keep) : st;
}

// ── ⭐v6.429 試打時把「自己的選擇視窗」接著解完（批次 B1）────────────────────────
// 舊版：試打的招式一開選擇視窗（選對手 1 隻打、選要借的招…）就停在那裡 ⇒ unresolved ⇒ 退回印刷傷害估值，
//   傷害欄是空字串的招（吉雉雞ex｜殘酷箭、呆呆王｜耀閃挑戰借來的三重冰霜…）一律被估成 0 分。
// 新版：行動方自己的選擇視窗交給 AI 平常用的同一個選擇器（autoResolveSelection）解完，再讀盤面差。
//   ⚠ 選擇器由 ai.ts 在載入時註冊（這裡不能 import ai.ts：模組循環相依，見 estimateIfPromoted 的說明）。
//   ⚠ 只解行動方自己的視窗；對手要做的選擇一律不代答（維持 unresolved）。巢狀呼叫不再往下解（防遞迴）。
type SimSelectionResolver = (state: GameState, pool: Map<string, Card>) => GameAction | null;
let _simResolver: SimSelectionResolver | null = null;
let _simResolveDepth = 0;
/** ⭐v6.429 試打時附在 ATTACK 動作上的額外欄位（目前只有借招的選擇：呆呆王｜耀閃挑戰借哪一招）。 */
export type AttackActionExtra = { copyAttackChoice?: { pokeIid: string; attackIndex: number } };
export function setSimSelectionResolver(fn: SimSelectionResolver | null): void { _simResolver = fn; }
/** ⭐v6.436 目前是否正在「試打時代答自己的選擇視窗」裡（巢狀試算中）。
 *   給選擇器用：昂貴的逐目標試打（例：老大的指令拉誰）在巢狀裡不做，退回便宜的舊判準（防遞迴、控制耗時）。 */
export function isInSimResolve(): boolean { return _simResolveDepth > 0; }
function resolveOwnPendingsInSim(st0: GameState, actorIdx: 0 | 1, pool: Map<string, Card>): GameState {
  if (!_simResolver || _simResolveDepth > 0) return st0;
  _simResolveDepth++;
  try {
    let st = st0;
    for (let i = 0; i < 8 && st.pendingSelection && st.pendingSelection.actorIdx === actorIdx && st.phase !== 'game-over'; i++) {
      const act = _simResolver(st, pool);
      if (!act || act.type !== 'RESOLVE_SELECTION') break;
      const nx = applyAction(st, act, pool);
      if (!nx || nx === st) break;
      st = nx;
    }
    return st;
  } catch {
    return st0;
  } finally {
    _simResolveDepth--;
  }
}

/**
 * 試打一招，回傳結果。**永不 throw**（估值失敗一律當作「不能用」，讓 AI 走原路徑）。
 */
export function simulateAttack(
  state: GameState,
  actorIdx: 0 | 1,
  attackIndex: number,
  pool: Map<string, Card>,
): AttackOutcome {
  try {
    const oppIdx = (1 - actorIdx) as 0 | 1;
    const before = state.players[oppIdx].active;
    if (!before) return DEAD;
    return withIsolatedRandom(() => {
      // ⚠⚠ 引擎的行動方一律讀 `state.activePlayerIndex`（handlePlaying 的第一行），
      //   action 物件裡**沒有**任何欄位可以指定 —— 所以呼叫端傳進來的 actorIdx
      //   必須落到假想盤面上，這個參數才名副其實（estimateIfPromoted 早就這樣做了）。
      //   目前兩個呼叫點傳的都等於盤面上的 activePlayerIndex，這一行是等價的；
      //   但少了它，日後有人想模擬「對手下回合能對我做什麼」就會靜默模擬錯人。
      const sim = shuffleHiddenZonesForSim(cloneState(state), actorIdx);
      sim.activePlayerIndex = actorIdx;
      const after0 = applyAction(sim, { type: 'ATTACK', attackIndex }, pool);
      if (!after0 || after0 === state) return DEAD;
      const after = resolveOwnPendingsInSim(after0, actorIdx, pool);
      const now = after.players[oppIdx].active;
      // 擊倒判定用 iid：被擊倒後戰鬥位會變空或換上別隻，兩種都算擊倒
      // ⭐v6.490：昏厥在招式效果全部結束後才結算 ⇒ 試打停在「對手要做的選擇」時，受害者以 HP≤0 暫留戰鬥場
      //   （after._pendingAttackKo）—— 那一下已經是致死傷害，照樣算擊倒（否則必殺會被當成重傷）。
      const ko = !now || now.iid !== before.iid || after._pendingAttackKo?.victimIid === now.iid;
      return {
        ok: true,
        ko,
        dealt: ko ? Infinity : Math.max(0, (now.damage ?? 0) - (before.damage ?? 0)),
        unresolved: !!after.pendingSelection,
      };
    });
  } catch {
    return DEAD;   // fail-open：評估掛掉不可以影響對戰
  }
}

/**
 * 這方目前所有可用招式裡，試打結果最好的一個。沒有可用招式回 null。
 *
 * ⭐v6.431（AI 對戰強化：撤退估值）改用 evaluateAttack（試打 3 次取平均）當量尺，與選招同一把尺：
 *   舊版用 simulateAttack **只試打一次**，擲幣招（雙重衝擊、偷襲…）的結果被單一次擲幣釘死——
 *   剛好反面就當成 0、剛好正面就當成全中，撤退換人的判斷跟著擲幣走。
 *   現在：ko ＝ 過半數試打會擊倒；dealt ＝ 對手全場傷害的平均（oppDamage，擊倒時為 Infinity）。
 *   ⚠ 取最佳的規則不變（先比擊倒、再比傷害），只換量尺。
 */
export function bestAttackOutcome(
  state: GameState,
  actorIdx: 0 | 1,
  pool: Map<string, Card>,
  excludeAttackNames?: readonly string[],
): { attackIndex: number; outcome: AttackOutcome } | null {
  let best: { attackIndex: number; outcome: AttackOutcome } | null = null;
  try {
    // ⭐v6.434 excludeAttackNames：不列入估值的招式（例：牌庫頂未知時的呆呆王｜耀閃挑戰——那是碰運氣，不是收益）
    const act = state.players[actorIdx].active;
    const eff = excludeAttackNames?.length && act ? getEffectiveAttacks(state, act, pool) : null;
    for (const idx of getAvailableAttacks(state, pool)) {
      if (eff && excludeAttackNames!.includes(eff[idx]?.atk?.name ?? '')) continue;
      const ev = evaluateAttack(state, actorIdx, idx, pool);
      // ⭐v6.552（審查 P3-1）：會讓自己直接輸的招不列入「換上去能打什麼」（撤退換人分支不會為了它付撤退費）
      if (!ev.ok || ev.gameLost) continue;
      const o: AttackOutcome = { ok: true, ko: ev.ko, dealt: ev.ko ? Infinity : ev.oppDamage, unresolved: ev.unresolved };
      if (!best || (o.ko && !best.outcome.ko) || (o.ko === best.outcome.ko && o.dealt > best.outcome.dealt)) {
        best = { attackIndex: idx, outcome: o };
      }
    }
  } catch {
    return null;
  }
  return best;
}

/**
 * 估「把備戰的這隻換到戰鬥位的話，它能打出什麼」。
 *
 * ⚠這是**估計**不是精確模擬：這裡直接把假想盤面的 active 換成候選，並沒有真的走一次
 *   RETREAT（真的走會丟掉撤退費能量、清狀態、設 movedToActiveThisTurn，而且多屬性能量
 *   還會開 picker —— 在這裡解 picker 需要回頭呼叫 ai.ts，會造成模組循環相依，
 *   那是 v5.985 module-init TDZ 事故的成因）。
 *   丟掉的是**原 active** 身上的能量，不影響候選自己的能量，所以用於「換誰上場比較好」
 *   的排序足夠準；不要拿它當「撤退後的精確盤面」用。
 */
export function estimateIfPromoted(
  state: GameState,
  myIdx: 0 | 1,
  candidate: CardInstance,
  pool: Map<string, Card>,
  excludeAttackNames?: readonly string[],
): AttackOutcome {
  try {
    const hypo = withIsolatedRandom(() => shuffleHiddenZonesForSim(cloneState(state), myIdx));
    const me = hypo.players[myIdx];
    const bIdx = me.bench.findIndex((b) => b.iid === candidate.iid);
    if (bIdx < 0) return DEAD;
    const old = me.active;
    me.active = me.bench[bIdx];
    me.bench = me.bench.filter((_, i) => i !== bIdx);
    if (old) me.bench.push(old);
    hypo.activePlayerIndex = myIdx;
    const best = bestAttackOutcome(hypo, myIdx, pool, excludeAttackNames);
    return best ? best.outcome : DEAD;
  } catch {
    return DEAD;
  }
}


// ══════════════════════════════════════════════════════════════════════════════
// ⭐v6.437 「這回合的攻擊」比較用的中央小工具（老大的指令 ai-gust.ts 與 actionWeakensAttackThisTurn 共用，Rule 38）
// ══════════════════════════════════════════════════════════════════════════════
/** ⭐v6.436（v6.437 從 ai-gust.ts 搬來）比大小：先比獎賞張數，再比對手受到的傷害 */
export function betterOutcome(a: { prizes: number; oppDamage: number }, b: { prizes: number; oppDamage: number }): boolean {
  if (a.prizes !== b.prizes) return a.prizes > b.prizes + 1e-9;
  return a.oppDamage > b.oppDamage;
}

/** ⭐v6.436（v6.437 從 ai-gust.ts 搬來）目前盤面，戰鬥位能打出的最好結果（沒有招可用 ⇒ 0／0） */
export function bestNowOutcome(state: GameState, me: 0 | 1, pool: Map<string, Card>): { prizes: number; oppDamage: number; ko: boolean } {
  let best = { prizes: 0, oppDamage: 0, ko: false };
  try {
    if (state.activePlayerIndex !== me) return best;
    for (const idx of getAvailableAttacks(state, pool)) {
      // ⭐（fable 審查 v6.436 建議 4）先試打 1 次；過程沒用到亂數（純傷害招）⇒ 結果是確定的，不必再試 2 次；
      //   用到亂數（擲硬幣、洗牌）才補成 3 次平均（與選招同一個取樣數）。
      const once = evaluateAttack(state, me, idx, pool, 1);
      const ev = once.ok && once.usedRandom ? evaluateAttack(state, me, idx, pool) : once;
      if (!ev.ok || ev.unresolved) continue;   // 試打停在選擇視窗 ⇒ 分數不可信，不拿來當依據
      const o = { prizes: ev.prizes, oppDamage: ev.oppDamage, ko: ev.ko };
      if (betterOutcome(o, best)) best = o;
    }
  } catch { /* fail-safe：評估失敗當成打不出東西 */ }
  return best;
}

/**
 * cand 是否**明顯**優於 base（純函式）：
 *   ① 多拿獎賞**至少半張**（擲幣招是 3 次試打平均：0.33 張＝3 次裡只有 1 次，不算）；或
 *   ② base 完全打不動（0 獎賞、0 傷害），cand 打得出傷害。
 * v6.436 老大的指令「值不值得打」用這一把尺（v6.437 的 actionWeakensAttackThisTurn 另外只看「少拿獎賞」，見該函式說明）。
 */
export function clearlyBetterOutcome(base: { prizes: number; oppDamage: number }, cand: { prizes: number; oppDamage: number }): boolean {
  if (cand.prizes - base.prizes >= 0.5) return true;
  if (base.prizes <= 1e-9 && base.oppDamage <= 0 && cand.oppDamage > 0) return true;
  return false;
}

/** ⭐v6.437 同一個盤面物件的 bestNowOutcome 只算一次（AI 同一步裡會對每一張候選訓練家／特性各問一次「做之前」）。 */
//   ⭐（fable 複審 v6.437）同時記下當時試打用的亂數起點 seed：「做之後」用**同一個起點**試打（配對取樣）——
//   擲幣招兩邊各自 3 次平均時，運氣差就會出現「治療道具讓獎賞變少」這種假結論；配對之後兩邊擲到同樣的硬幣序列。
//   副鍵 turn＋log 長度：萬一同一個物件被就地改過內容，不會讀到舊值。
const _nowOutcomeCache = new WeakMap<GameState, { me: 0 | 1; key: string; seed: number; out: { prizes: number; oppDamage: number; ko: boolean } }>();
function bestNowOutcomeOf(state: GameState, me: 0 | 1, pool: Map<string, Card>): { out: { prizes: number; oppDamage: number; ko: boolean }; seed: number } {
  const key = `${state.turn}|${state.log?.length ?? 0}`;
  const c = _nowOutcomeCache.get(state);
  if (c && c.me === me && c.key === key) return { out: c.out, seed: c.seed };
  const seed = _simSeed;
  const out = bestNowOutcome(state, me, pool);
  _nowOutcomeCache.set(state, { me, key, seed, out });
  return { out, seed };
}

// >>> v6673-ai-no-self-loss
/**
 * ⭐v6.673 在洗過看不到區域的複本上真的做一次這個動作（打出訓練家／使用特性），
 *   自己的選擇視窗交給 AI 平常的選擇器解完，回傳做完之後的盤面（例外回 null）。
 *   actionWeakensAttackThisTurn 與 actionLosesGameNow 共用這一份（Rule 38：試跑的寫法只有一份）。
 *   ⚠ 同一個盤面＋同一個動作只試跑一次（AI 同一步會先問「會不會輸」、再問「會不會變差」）。
 */
const _ownActionSimCache = new WeakMap<GameState, Map<string, GameState | null>>();
function simulateOwnAction(state: GameState, me: 0 | 1, action: GameAction, pool: Map<string, Card>): GameState | null {
  const key = `${me}|${state.turn}|${state.log?.length ?? 0}|${JSON.stringify(action)}`;
  let m = _ownActionSimCache.get(state);
  if (m?.has(key)) return m.get(key)!;
  const after = withIsolatedRandom(() => {
    _simResolveDepth++;
    try {
      let st = applyAction(shuffleHiddenZonesForSim(cloneState(state), me), action, pool);
      for (let i = 0; i < 8 && st.pendingSelection && st.pendingSelection.actorIdx === me && _simResolver; i++) {
        const a = _simResolver(st, pool);
        if (!a) break;
        const nx = applyAction(st, a, pool);
        if (nx === st) break;
        st = nx;
      }
      return st;
    } finally {
      _simResolveDepth--;
    }
  });
  if (!m) { m = new Map(); _ownActionSimCache.set(state, m); }
  m.set(key, after ?? null);
  return after ?? null;
}

/**
 * ⭐v6.673 這個動作會不會讓自己**當場輸掉（或平手）**？
 *   背景：站長裁定吉憲的熱血在備戰區沒有寶可夢時也可以把戰鬥寶可夢放回牌庫（之後判敗）——玩家可以這樣做，
 *   但電腦對手不可以拿這個自殺。判準只看引擎試跑的結果（對局結束、而且勝方不是自己），不認卡名。
 *   ⚠ 任何例外、試跑停在選擇視窗 ⇒ false（不擋；等同舊行為）。
 */
export function actionLosesGameNow(
  state: GameState, me: 0 | 1, action: GameAction, pool: Map<string, Card>,
): boolean {
  try {
    if (state.activePlayerIndex !== me || state.phase !== 'playing') return false;
    const after = simulateOwnAction(state, me, action, pool);
    return !!after && after.phase === 'game-over' && after.winner !== me;
  } catch {
    return false;
  }
}
// <<< v6673-ai-no-self-loss

/**
 * ⭐v6.437 這個動作（打出訓練家／使用特性）會不會讓**這回合**戰鬥位的攻擊明顯變差？
 *
 * 背景（scripts/diag-ai-gust.mjs）：電腦對手打出老大的指令、把打得倒的寶可夢拉上來之後，
 *   又用「能量轉移」把戰鬥位的能量搬走、用「支配鎖鏈」把戰鬥位換掉 ⇒ 這回合打不出招，老大的指令白費。
 *   根因是訓練家／特性的評分完全不看「用完之後，戰鬥位這回合還打不打得出原本的結果」。
 * 判準（結構上對戰無關：只看自己招式的結算結果，與選招同一把尺）：
 *   - 在洗過看不到區域的複本上真的做一次這個動作，自己的選擇視窗交給 AI 平常的選擇器解完；
 *   - 雙方戰鬥位（含身上能量、傷害、狀態；不含「本回合已用特性」這個簿記旗標）都沒變 ⇒ 不影響這回合的攻擊（快速路徑，不試打）；
 *   - 否則比較做之前／做之後戰鬥位最好的攻擊結果（bestNowOutcome）：之後**少拿至少半張獎賞** ⇒ true（這回合先不做）。
 *   - 動作讓回合直接結束 ⇒ 之後的結果當成 0。
 *   - 動作本身打倒對手戰鬥位或拿到獎賞 ⇒ false；之前本來就拿不到獎賞 ⇒ 永遠 false（進化、換人、加速能量等佈局不受影響）。
 * ⚠ 試跑期間的選擇視窗一律走便宜判準（_simResolveDepth，例：老大的指令不做逐目標試打），防遞迴、控制耗時。
 * ⚠ 任何例外、試跑停在對手的選擇 ⇒ false（不擋；等同舊行為）。
 */
export function actionWeakensAttackThisTurn(
  state: GameState, me: 0 | 1, action: GameAction, pool: Map<string, Card>,
): boolean {
  try {
    if (state.activePlayerIndex !== me || state.phase !== 'playing' || !state.players[me].active) return false;
    if (getAvailableAttacks(state, pool).length === 0) return false;
    const after = simulateOwnAction(state, me, action, pool);   // ⭐v6.673 抽成共用（Rule 38，與 actionLosesGameNow 同一份試跑）
    if (!after || after.pendingSelection || after.phase === 'game-over') return false;
    const opp = (1 - me) as 0 | 1;
    // ⭐（fable 審查 v6.437 必須修 1）動作**本身**就打倒了對手的戰鬥寶可夢或拿到獎賞（例：黑夜魔靈｜咒詛炸彈、
    //   讓對手戰鬥位達到擊倒線的競技場）⇒ 不擋。否則「對手戰鬥位空了 ⇒ 之後打不出東西」會被誤判成變差。
    //   ⚠ 這一層與下面的「動作本身取獎」目前互為備援（全卡池沒有「不擊倒就把對手戰鬥寶可夢移出場」的訓練家／特性，
    //     擊倒又一定伴隨取獎）⇒ 單獨拿掉任一層的突變會存活（X6c／N5），這是預期，不是安慰劑；兩層都拿掉 ⇒ V9 紅。
    if (!after.players[opp].active) return false;
    if ((after.pendingPrizes?.[me] ?? 0) > (state.pendingPrizes?.[me] ?? 0)
        || after.players[me].prizes.length < state.players[me].prizes.length) return false;
    const turnOver = after.activePlayerIndex !== me;
    // ⭐（審查必須修 3）快速路徑只比「影響出招的內容」：「本回合已用特性」是簿記旗標，戰鬥位用了純抽牌特性（使者衝刺）
    //   不會改變這回合的攻擊 —— 若把它算成「變了」，就會進入兩邊各自試打的比較，擲幣招的平均會亂跳（實測同盤面 10 次結論不一）。
    const proj = (c: CardInstance | null | undefined) => {
      if (!c) return null;
      const { abilityUsedThisTurn: _u, ...rest } = c as CardInstance & { abilityUsedThisTurn?: boolean };
      return rest;
    };
    const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (!turnOver && same(proj(state.players[me].active), proj(after.players[me].active))
        && same(proj(state.players[opp].active), proj(after.players[opp].active))) return false;
    const { out: before, seed } = bestNowOutcomeOf(state, me, pool);
    let aft: { prizes: number; oppDamage: number } = { prizes: 0, oppDamage: 0 };
    if (!turnOver) {
      const resume = _simSeed;
      _simSeed = seed;                 // 配對取樣：與「做之前」同一個亂數起點
      try { aft = bestNowOutcome(after, me, pool); } finally { _simSeed = resume; }
    }
    // ⭐（審查必須修 2）只擋「這回合**少拿獎賞**（至少半張）」——原本的「打得出傷害 → 打不出」反向套用會把
    //   神奇糖果進化（進化後這回合能量不夠出招，但原本也只能打 10～20 點）誤擋掉。沒有擊倒的零星傷害不值得犧牲佈局。
    return before.prizes - aft.prizes >= 0.5;
  } catch {
    return false;
  }
}

// ── 選招評估（批次 4d）─────────────────────────────────────────────────────
/**
 * 一次攻擊的完整評估。所有欄位都是**引擎試打後的盤面差**，不是我解讀卡面得來的：
 * 這一擊讓我拿到幾張獎賞、對手全場多受多少傷、我自己付出什麼代價。
 * 好處是不需要判斷「這張是不是 ex」（獎賞數 ex=2／Mega ex=3／一擊多殺全自動涵蓋），
 * 也不需要讀懂招式敘述裡的副作用文字。
 */
export interface AttackEval extends AttackOutcome {
  /** 這一擊讓我方新增幾張待取獎賞（pendingPrizes 差） */
  prizes: number;
  /** 對手全場（戰鬥位＋備戰）傷害增量 */
  oppDamage: number;
  /** 我方戰鬥位少了幾個能量（丟能量型招式的代價） */
  selfEnergyLost: number;
  /** 我方戰鬥位自身增加的傷害（反衝傷害） */
  selfDamage: number;
  /** ⭐v6.552 這一擊讓**對手**拿到幾張獎賞（自己的寶可夢因自傷、受傷反擊等昏厥） */
  prizesGiven: number;
  /** ⭐v6.552 這一擊會讓自己直接輸掉（任一次試打） */
  gameLost: boolean;
  /** ⭐v6.552（審查 P2-1）代價端分數（prizesGiven×PRIZE＋selfDamage×SELF_DAMAGE），ai.ts 對 unresolved 的招用印刷傷害估值時扣回去 */
  costScore: number;
  /** 這一擊是否直接贏得對局 */
  gameWon: boolean;
  /** 綜合分數（越大越好） */
  score: number;
  /**
   * ⭐v6.430（批次 C）傷害與獎賞以外，盤面有變化的欄位（各次試打取聯集）。
   *   例：對手戰鬥寶可夢被附加狀態、下回合受傷減少、雙方手牌／牌庫／棄牌區變動、能量移動…
   *   空陣列＝這一擊除了傷害之外什麼都沒改變。判準見 attackBoardChangeKeys。
   */
  sideEffectKeys: string[];
  /** ⭐v6.430 試打過程有沒有用到亂數（擲硬幣、洗牌）。有的話 3 次試打的平均不能代表「一定打不動」。 */
  usedRandom: boolean;
}

const DEAD_EVAL: AttackEval = {
  ...DEAD, prizes: 0, oppDamage: 0, selfEnergyLost: 0, selfDamage: 0, prizesGiven: 0, gameLost: false, costScore: 0, gameWon: false, score: -Infinity,
  sideEffectKeys: [], usedRandom: false,
};

// ── ⭐v6.430（AI 對戰強化 批次 C）「打不動」判定 ─────────────────────────────────
/**
 * 每次攻擊都一定會變、本身不代表任何效果的欄位（引擎的招式簿記）。
 * ⚠ 每一條都要說得出「為什麼一定會變、為什麼不是效果」；判錯的後果是把有效果的招當成「打不動」而不出招。
 *   反方向（漏排除簿記欄位）的後果只是「照舊出招」＝ v6.429 的行為，所以有疑慮一律**不要**加進來。
 */
const BOARD_SKIP_TOP = new Set([
  'players',                   // 逐玩家／逐隻另外比
  'log',                       // 對戰紀錄
  'turnPhase',                 // 攻擊後一律進入回合結束階段
  'pendingSelection',          // 另由 unresolved 判斷
  'pendingPrizes',             // 另由 prizes 判斷
  'lastDealtDamage',           // 本次招式傷害的簿記（傷害另由 oppDamage 判斷）
  'attackDamageToDefActive',   // 同上
  'attackNamesUsedThisTurn',   // v6.428 遊戲層級招式紀錄（每次攻擊都寫）
  'coinFlippedThisAttack',     // 擲幣簿記（擲幣另由 usedRandom 判斷）
  '_koDefenderSnapshot',       // 擊倒結算用的暫存
  '_attackerActiveBonusDone',  // 攻擊方加成是否已結算的暫存
  '_pendingSeq',               // 選擇視窗的發號機（v6.175；開過視窗就會前進，視窗本身的效果另由其他欄位判斷）
  // ⚠ 刻意**不**排除 ancientAttackedIidsThisTurn：古代寶可夢「使出了招式」這件事下回合會被其他卡讀到（輪番狂攻），
  //   零傷害也可能有價值；attackNamesUsedThisTurn 則只會造成自己的冷卻（不出招只會更好），所以排除。
]);
/** 玩家物件：場上寶可夢逐隻另外比；currentTurnActions 是「對手回合面板」的顯示紀錄。 */
const BOARD_SKIP_PLAYER = new Set(['active', 'bench', 'currentTurnActions']);
/** 寶可夢實體：攻擊蓋章（每次攻擊都寫）。damage 不排除（對手的另由 oppDamage、自己的反衝也算一種盤面變化）。 */
const BOARD_SKIP_INST = new Set(['attackUsedThisTurn']);

/** 盤面指紋（只取判定需要的部分；key → 字串）。 */
function boardFingerprint(st: GameState): Map<string, string> {
  const m = new Map<string, string>();
  const put = (k: string, v: unknown) => m.set(k, JSON.stringify(v ?? null));
  for (const k of Object.keys(st)) if (!BOARD_SKIP_TOP.has(k)) put('state.' + k, (st as unknown as Record<string, unknown>)[k]);
  st.players.forEach((p, pi) => {
    const pr = p as unknown as Record<string, unknown>;
    for (const k of Object.keys(pr)) {
      if (BOARD_SKIP_PLAYER.has(k)) continue;
      const v = pr[k];
      // 區域（手牌／牌庫／棄牌區／獎賞卡…）只比 iid 序列：張數或順序變了都算
      if (Array.isArray(v)) put(`p${pi}.${k}`, v.map((c) => (c && typeof c === 'object' && 'iid' in c ? (c as { iid: string }).iid : c)));
      else put(`p${pi}.${k}`, v);
    }
    put(`p${pi}.activeIid`, p.active?.iid ?? null);
    put(`p${pi}.benchIids`, p.bench.map((c) => c.iid));
    for (const c of [p.active, ...p.bench]) {
      if (!c) continue;
      const cr = c as unknown as Record<string, unknown>;
      for (const k of Object.keys(cr)) if (!BOARD_SKIP_INST.has(k)) put(`p${pi}.${c.iid}.${k}`, cr[k]);
    }
  });
  return m;
}

/**
 * ⭐v6.430 試打前後，盤面在「傷害與獎賞」以外有變化的欄位（排序過的 key 清單）。
 *   實體欄位的 key 會把 iid 換成「戰鬥位／備戰」，方便統計與閱讀。
 */
export function attackBoardChangeKeys(before: GameState, after: GameState): string[] {
  const a = boardFingerprint(before), b = boardFingerprint(after);
  const out = new Set<string>();
  const label = (k: string, st: GameState) => {
    const m = /^p([01])\.([^.]+)\.(.+)$/.exec(k);
    if (!m) return k;
    const p = st.players[Number(m[1])];
    if (p.active?.iid === m[2]) return `p${m[1]}.戰鬥位.${m[3]}`;
    if (p.bench.some((c) => c.iid === m[2])) return `p${m[1]}.備戰.${m[3]}`;
    return k;
  };
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    // 欄位不存在與值為 undefined／null 視為相同（引擎在每次攻擊開頭會把暫存欄位重設成 undefined）
    if ((a.get(k) ?? 'null') !== (b.get(k) ?? 'null')) out.add(label(k, a.has(k) ? before : after));
  }
  return [...out].sort();
}

/**
 * ⭐v6.430（批次 C）這一招是不是「打不動」：引擎接受、沒有待選擇、沒擊倒、沒拿獎賞、對手全場零傷害、
 *   盤面沒有任何其他變化、試打過程也沒用到亂數。**全部**可用招式都是這樣時，AI 不出招（改走撤退換人／結束回合）。
 *   ⚠ 用平均值 oppDamage，不用 dealt（dealt 是最後一次試打的值）。
 *   ⚠ 用到亂數（擲幣／洗牌）一律不算打不動：3 次試打剛好全擲反面時平均也是 0，那不代表打不動。
 */
export function isPointlessAttack(ev: AttackEval | null | undefined): boolean {
  return !!ev && ev.ok && !ev.unresolved && !ev.ko && !ev.gameWon
    && ev.prizes === 0 && ev.oppDamage === 0
    && ev.sideEffectKeys.length === 0 && !ev.usedRandom;
}

/**
 * 這一擊對某方造成的**有效傷害**。
 *
 * ⚠不能只比「場上傷害指示物總和」的前後差 —— 被擊倒的那隻會直接離場，
 *   牠身上的傷害跟著消失，差值反而會塌陷成 0（甚至負數）。第一版就是這樣寫的，
 *   結果「真的擊倒對手」算出來的傷害是 0，分數輸給只是打了 130 但沒擊倒的招，
 *   AI 因此**放棄能擊倒的招**（探針量到漏 KO 20%）。
 *   正確作法：逐隻比對 iid —— 還在場上的算傷害增量，已離場的算牠被打前的剩餘 HP。
 */
function oppEffectiveDamage(
  beforeSt: GameState, afterSt: GameState, oppIdx: 0 | 1, pool: Map<string, Card>,
): number {
  const listOf = (st: GameState) => {
    const p = st.players[oppIdx];
    return [...(p.active ? [p.active] : []), ...p.bench];
  };
  const after = new Map(listOf(afterSt).map((c) => [c.iid, c]));
  let total = 0;
  for (const b of listOf(beforeSt)) {
    const a = after.get(b.iid);
    if (a) total += Math.max(0, (a.damage ?? 0) - (b.damage ?? 0));
    else total += Math.max(0, getEffectiveHP(b, pool, beforeSt) - (b.damage ?? 0));   // 被擊倒＝打掉牠的剩餘 HP
  }
  return total;
}

/**
 * ⚠權重全部是**啟發式**（不是卡面規則）。設計原則只有兩條：
 *   ① 獎賞是勝利條件 → 權重必須壓過任何傷害數字。
 *   ② 其餘各項一律取自引擎事實，我只決定它們的相對份量。
 * 特別注意 overkill：不寫死「印刷傷害小的優先」，而是讓「對備戰的額外傷害」與
 * 「丟掉的能量」自己去比 —— 大招若真的有額外收益（例如順便打備戰）就該選它，
 * 若只是白白多丟能量，小招自然勝出。這比我猜哪個好可靠得多。
 */
const W = { PRIZE: 1000, SELF_ENERGY: 30, SELF_DAMAGE: 0.5, CANT_ATTACK_NEXT: 150 };
/** 一張獎賞卡在評分尺度上的份量。呼叫端做 fallback 估值時要用同一個尺度，否則
 *  「能擊倒」與「傷害高」兩種估值混在一起比會得到亂七八糟的排序。 */
export const PRIZE_SCORE_UNIT = W.PRIZE;
/** ⭐v6.552 這一擊會讓自己直接輸的分數（有限值，排在所有能打的招之後）；ai.ts 判「每一招都必輸」用 LOSE_SCORE / 10 當門檻（審查 P3-2：常數只有一份）。 */
export const LOSE_SCORE = -1e12;

/** 單次試打並回傳完整評估（不平均；平均版見 evaluateAttack）。 */
function evaluateAttackOnce(
  state: GameState,
  actorIdx: 0 | 1,
  attackIndex: number,
  pool: Map<string, Card>,
  actionExtra?: AttackActionExtra,
): AttackEval {
  try {
    const oppIdx = (1 - actorIdx) as 0 | 1;
    const beforeOppActive = state.players[oppIdx].active;
    if (!beforeOppActive) return DEAD_EVAL;
    // ⚠獎賞有**兩條路徑**：沒有正面朝上的獎賞卡時是直接取走（自己的 prizes 堆變短），
    //   只有需要玩家挑的時候才留在 pendingPrizes。第一版只讀 pendingPrizes，實測
    //   「明明擊倒了對手卻算出 prizes=0」，分數因此輸給沒擊倒的招 —— 兩條都要算。
    const beforePending = state.pendingPrizes?.[actorIdx] ?? 0;
    const beforePrizeStack = state.players[actorIdx].prizes.length;
    const beforeSelf = state.players[actorIdx].active;
    const beforeSelfEnergy = beforeSelf?.energyAttached.length ?? 0;
    const beforeSelfDmg = beforeSelf?.damage ?? 0;

    return withIsolatedRandom(() => {
      // ⚠⚠ 引擎的行動方一律讀 `state.activePlayerIndex`（handlePlaying 的第一行），
      //   action 物件裡**沒有**任何欄位可以指定 —— 所以呼叫端傳進來的 actorIdx
      //   必須落到假想盤面上，這個參數才名副其實（estimateIfPromoted 早就這樣做了）。
      //   目前兩個呼叫點傳的都等於盤面上的 activePlayerIndex，這一行是等價的；
      //   但少了它，日後有人想模擬「對手下回合能對我做什麼」就會靜默模擬錯人。
      const sim = shuffleHiddenZonesForSim(cloneState(state), actorIdx);
      sim.activePlayerIndex = actorIdx;
      // ⭐v6.430 試打前的盤面指紋要在 applyAction 之前取（引擎若就地改動 sim，事後就比不出來）
      const simBefore = cloneState(sim);
      // ⭐v6.430 記下試打過程有沒有用到亂數（擲幣／洗牌）：此處的 Math.random 是隔離 PRNG，只包一層計數
      const _rnd = Math.random;
      let _rndCalls = 0;
      Math.random = () => { _rndCalls++; return _rnd(); };
      let after0: GameState;
      let after: GameState;
      let afterForSelf: GameState;
      try {
        after0 = applyAction(sim, { type: 'ATTACK', attackIndex, ...(actionExtra ?? {}) } as GameAction, pool);
        // ⚠（fable 審查 v6.430 C）這裡比的是外層 state 而不是 sim，所以引擎「原樣退回」的拒絕抓不到、會當成 ok 且盤面零變化。
        //   在批次 C 之下那等於「打不動」⇒ 不送一個一定被拒的 ATTACK，方向是安全的；改成 === sim 反而會讓 AI 送出被拒的動作。
        //   故意保留，改動前請先想清楚這一層。
        if (!after0 || after0 === state) return DEAD_EVAL;
        after = resolveOwnPendingsInSim(after0, actorIdx, pool);
        // >>> v6551-ai-self-damage-retaliation
        // ⭐v6.551（v6.533 審查 P3-4）：試打停在**對手**要解的選擇視窗時，「受到招式傷害時」的反擊（_pendingOnDamaged）
        //   要等視窗解完才結算 ⇒ 原本 selfDamage 讀不到反擊（低估）。只為了估自己受的傷：用拿掉視窗的副本結算一次。
        //   （審查 P3-2）自己要解的視窗已由上面 resolveOwnPendingsInSim 解完、引擎照常結算 ⇒ 只需補「對手的視窗」這一種。
        afterForSelf = after;
        if ((after._pendingOnDamaged?.length ?? 0) > 0 && after.pendingSelection && after.pendingSelection.actorIdx !== actorIdx) {
          try { afterForSelf = settlePendingOnDamaged({ ...cloneState(after), pendingSelection: undefined }, pool, false); }
          catch { afterForSelf = after; }
        }
        // <<< v6551-ai-self-damage-retaliation
      } finally {
        Math.random = _rnd;
      }

      const gameWon = after.phase === 'game-over' && after.winner === actorIdx;
      const oppNow = after.players[oppIdx].active;
      const ko = !oppNow || oppNow.iid !== beforeOppActive.iid || after._pendingAttackKo?.victimIid === oppNow.iid;   // ⭐v6.490 同上
      const prizes = Math.max(0, (after.pendingPrizes?.[actorIdx] ?? 0) - beforePending)
        + Math.max(0, beforePrizeStack - after.players[actorIdx].prizes.length);
      const oppDamage = oppEffectiveDamage(state, after, oppIdx, pool);

      const selfNow = after.players[actorIdx].active;
      const selfNowDmg = afterForSelf.players[actorIdx].active?.iid === selfNow?.iid ? (afterForSelf.players[actorIdx].active?.damage ?? 0) : (selfNow?.damage ?? 0);   // ⭐v6.551
      // 自己被擊倒／換位時能量差沒有意義，記 0 避免誤判成「丟了很多能量」
      const sameSelf = selfNow && beforeSelf && selfNow.iid === beforeSelf.iid;
      const selfEnergyLost = sameSelf
        ? Math.max(0, beforeSelfEnergy - selfNow.energyAttached.length) : 0;
      const selfDamage = sameSelf ? Math.max(0, selfNowDmg - beforeSelfDmg) : 0;
      // ⚠欄位名一定要查證：正確的是 `cantAttackPending`（攻擊當下設，擁有者下個回合開始時
      //   才 promote 成 cantAttackThisTurn）。我第一版寫成 cantAttackNextTurn／
      //   mustRechargeNextTurn —— 兩個都不存在，TypeScript 不會報錯、值恆為 undefined，
      //   結果是「下回合不能攻擊」這個代價**完全不被計入**而毫無徵兆。守衛已釘死此欄位。
      const cantAttackNext = !!(sameSelf && selfNow.cantAttackPending);

      // >>> v6552-ai-self-ko-penalty
      // ⭐v6.552（v6.551 審查 P3-1）：自己的寶可夢被這一擊連帶打倒（自傷、受傷反擊…）時原本沒有任何扣分
      //   （sameSelf 為 false ⇒ selfDamage／selfEnergyLost 都記 0）⇒ 送獎賞給對手的招反而分數更高。
      //   改成讀對手拿到的獎賞（含受傷反擊結算後的 afterForSelf），與自己拿到的獎賞用同一個尺度相減；
      //   這一擊讓對手直接獲勝 ⇒ 排到所有「能打」的招之後（仍是有限值，不等於「不能用」）。
      const beforeOppPending = state.pendingPrizes?.[oppIdx] ?? 0;
      const prizesGiven = Math.max(0, (afterForSelf.pendingPrizes?.[oppIdx] ?? 0) - beforeOppPending)
        + Math.max(0, state.players[oppIdx].prizes.length - afterForSelf.players[oppIdx].prizes.length);
      //   ⚠ afterForSelf 可能是「拿掉視窗後手動結算」的副本：終局被收回待重判（_v6361NeedsVerdict）、中央重判還沒跑
      //     ⇒ 另外直接看盤面：自己沒有寶可夢（對手還有）、或對手取完獎賞（自己還沒）⇒ 也算輸。
      const _me = afterForSelf.players[actorIdx], _op = afterForSelf.players[oppIdx];
      const _meNoMon = !_me.active && _me.bench.length === 0, _opNoMon = !_op.active && _op.bench.length === 0;
      const gameLost = afterForSelf.phase === 'game-over'
        ? afterForSelf.winner === oppIdx
        : ((_meNoMon && !_opNoMon) || (_op.prizes.length === 0 && _me.prizes.length > 0));
      let score = prizes * W.PRIZE + oppDamage
        - prizesGiven * W.PRIZE
        - selfEnergyLost * W.SELF_ENERGY
        - selfDamage * W.SELF_DAMAGE
        - (cantAttackNext ? W.CANT_ATTACK_NEXT : 0);
      if (gameWon) score = Number.MAX_SAFE_INTEGER;
      else if (gameLost) score = LOSE_SCORE;
      // <<< v6552-ai-self-ko-penalty

      return {
        ok: true, ko, dealt: ko ? Infinity : oppDamage, unresolved: !!after.pendingSelection,
        prizes, oppDamage, selfEnergyLost, selfDamage, prizesGiven, gameLost, costScore: prizesGiven * W.PRIZE + selfDamage * W.SELF_DAMAGE, gameWon, score,
        sideEffectKeys: attackBoardChangeKeys(simBefore, after), usedRandom: _rndCalls > 0,
      };
    });
  } catch {
    return DEAD_EVAL;   // fail-open
  }
}

/**
 * 評估一招，**試打多次取平均**。
 * ⚠為什麼要多次：擲幣類招式單試一次的結果是隨機的，只打一次會把「正面 200／反面 0」
 *   當成確定值 —— 剛好擲到反面就會永遠低估那一招。取平均才是期望值。
 *   次數少（預設 3）是為了瀏覽器效能；這是估計不是精算，註明於此免得日後誤解。
 */
export function evaluateAttack(
  state: GameState,
  actorIdx: 0 | 1,
  attackIndex: number,
  pool: Map<string, Card>,
  samples = 3,
  actionExtra?: AttackActionExtra,
): AttackEval {
  let acc: AttackEval | null = null;
  let okCount = 0, koCount = 0;
  for (let i = 0; i < samples; i++) {
    const r = evaluateAttackOnce(state, actorIdx, attackIndex, pool, actionExtra);
    if (!r.ok) continue;
    okCount++;
    if (r.ko) koCount++;
    acc = acc
      ? { ...r,
          prizes: acc.prizes + r.prizes, oppDamage: acc.oppDamage + r.oppDamage,
          selfEnergyLost: acc.selfEnergyLost + r.selfEnergyLost, selfDamage: acc.selfDamage + r.selfDamage,
          prizesGiven: acc.prizesGiven + r.prizesGiven, costScore: acc.costScore + r.costScore, gameLost: acc.gameLost || r.gameLost,
          gameWon: acc.gameWon || r.gameWon,
          score: acc.score === Number.MAX_SAFE_INTEGER || r.score === Number.MAX_SAFE_INTEGER
            ? Number.MAX_SAFE_INTEGER : acc.score + r.score,
          unresolved: acc.unresolved || r.unresolved,
          sideEffectKeys: [...new Set([...acc.sideEffectKeys, ...r.sideEffectKeys])].sort(),
          usedRandom: acc.usedRandom || r.usedRandom }
      : { ...r };
  }
  if (!acc || okCount === 0) return DEAD_EVAL;
  const avg = (n: number) => n / okCount;
  return {
    ...acc,
    ko: koCount * 2 > okCount,          // 過半數會擊倒才算「能擊倒」
    prizes: avg(acc.prizes), oppDamage: avg(acc.oppDamage),
    selfEnergyLost: avg(acc.selfEnergyLost), selfDamage: avg(acc.selfDamage), prizesGiven: avg(acc.prizesGiven), costScore: avg(acc.costScore),
    score: acc.score === Number.MAX_SAFE_INTEGER ? acc.score : avg(acc.score),
  };
}
