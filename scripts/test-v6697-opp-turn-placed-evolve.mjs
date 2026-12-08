#!/usr/bin/env node
/**
 * v6.697 守衛：在對手回合被放上場的寶可夢，到自己的回合就可以進化（回合旗標在「那一個回合」結束時清除）
 *
 * 官方判例（站長提供，2026-12-07）：
 *   Q：在後攻玩家的最初回合使用物品「配樂之笛」，將對手的牌庫上方5張卡翻至正面，選擇其中的「呱呱泡蛙」放置於備戰區。
 *      下個回合，對手可以直接從手牌使出「呱頭蛙」放置於「呱呱泡蛙」身上完成進化嗎？
 *   A：可以。根據進階規則「A-05 進化」：雙方玩家在自己的最初回合中無法將寶可夢進化。此外剛剛放置於場上的【基礎】寶可夢
 *      或剛剛進化的寶可夢，在該回合也無法進化。呱呱泡蛙是在上個回合就放置於場上，且這個回合也並非玩家的最初回合，故答案為可以。
 *   規則書：PTCG_RULES.md L251（對戰準備放置的寶可夢＝剛放置，雙方最初回合不能進化）、L255（剛放置的寶可夢在同一回合不能進化，下一個自己的回合可以）。
 *
 * 根因：END_TURN 只清「結束回合那一方」寶可夢身上的回合旗標（justPlaced／evolvedThisTurn／movedToActiveThisTurn／
 *   playedFromHand／healedThisTurn／promoteAbilityAsked）。對手的效果在我方回合外放上來的寶可夢，旗標一路留到我方回合結束
 *   ⇒ 我方回合不能進化（配樂之笛、歡迎舞、引誘出來、舌引、瞄準獵物、邀請眨眼）；被換上戰鬥場的旗標也會被帶進下一個回合。
 * 修法（中央）：END_TURN 清「雙方」場上寶可夢的回合旗標（endTurnClearInstanceTurnFlags）；唯一例外是先攻方最初回合結束時，
 *   後攻方寶可夢的 justPlaced 保留（後攻方最初回合不能進化，靠的就是對戰準備時的 justPlaced）。
 *
 *  A 判例本身：後攻方最初回合用配樂之笛把呱呱泡蛙放到先攻方備戰區 ⇒ 先攻方下個回合可以進化（applyAction 全流程）
 *  B 招式：花舞鳥｜歡迎舞從對手手牌放到對手備戰區 ⇒ 對手下個回合可以進化
 *  C 正對照：①後攻方最初回合，對戰準備的寶可夢仍不能進化；②先攻方最初回合用配樂之笛放到後攻方備戰區 ⇒ 後攻方最初回合不能進化、
 *    第二個回合可以；③自己剛放的寶可夢同一回合仍不能進化；④先攻方第二個回合可以進化對戰準備的寶可夢
 *  D 換上戰鬥場的旗標：對手回合被換上戰鬥場（movedToActiveThisTurn）不帶進下一個回合
 *  M 突變：還原成「只清結束回合那一方」、拿掉先攻最初回合的例外 ⇒ 預期那一條要紅
 *  HEAD-FAIL：--src-base 對 v6.696（053a9eea）的引擎跑，A、B、D 紅、C 綠。
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, unlinkSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HEAD_FAIL = process.argv.includes('--src-base');
const BASE_SHA = '053a9eea';   // v6.696
const MUT = process.env.V6697_MUT || '';

// 引擎來源：HEAD-FAIL 用 BASE 的 src（git archive 解到暫存目錄）；突變用本版 src 改一個字串的副本
let SRC_ROOT = ROOT, TMP = null;
function cloneSrc(sha) {
  TMP = mkdtempSync(join(tmpdir(), 'v6697-'));
  // Rule 40（v6.703）：同一份歷史 blob 及真突變，避免 Windows 管線二次解讀 Git 引號。
  const archive = execFileSync('git', ['-C', ROOT, 'archive', sha, 'src'], { maxBuffer: 32 * 1024 ** 2 });
  execFileSync('tar', ['-x', '-f', '-', '-C', TMP], { input: archive });
  SRC_ROOT = TMP;
}
if (HEAD_FAIL) cloneSrc(BASE_SHA);
else if (MUT) {
  cloneSrc('HEAD');
  const p = join(TMP, 'src/lib/game/engine.ts');
  const cur = readFileSync(join(ROOT, 'src/lib/game/engine.ts'), 'utf8').replace(/\r\n/g, '\n');   // 以工作樹為準
  const MUTS = {
    onlySelf: ['    const _oppTurnFlagIdx = (1 - aIdx) as 0 | 1;\n', '    const _oppTurnFlagIdx = aIdx as 0 | 1;\n'],
    noSetupKeep: ['    const _keepOppJustPlaced = state.turn === 1 && aIdx === state.firstPlayerIdx;\n', '    const _keepOppJustPlaced = false;\n'],
  };
  const [from, to] = MUTS[MUT];
  assert.equal(cur.split(from).length, 2, '突變錨點不唯一或沒命中：' + MUT);
  writeFileSync(p, cur.replace(from, to));
}
const S = join(ROOT, '.stub-v6697.js'), E = join(ROOT, '.ent-v6697.ts'), O = join(ROOT, '.ent-v6697.mjs');
process.on('exit', () => { for (const p of [S, E, O]) { try { unlinkSync(p); } catch {} } if (TMP) { try { rmSync(TMP, { recursive: true, force: true }); } catch {} } });
writeFileSync(S, 'export const base="";export const assets="";');
const LIB = join(SRC_ROOT, 'src/lib').replace(/\\/g, '/');
writeFileSync(E, `export { applyAction, createGame, getEvolvableTargets } from '${LIB}/game/engine';\nexport { getAIAction } from '${LIB}/game/ai';\nimport '${LIB}/game/effects';\n`);
await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', alias: { '$lib': join(SRC_ROOT, 'src/lib'), '$app/paths': S }, logLevel: 'error' });
const { applyAction, createGame, getEvolvableTargets, getAIAction } = await import(pathToFileURL(O).href + '?' + Date.now());

const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map();
for (const f of readdirSync(dir)) { if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue; for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) pool.set(String(c.id), c); }
const FROAKIE = '16677', FROGADIER = '16678', FLUTE = '10505', ORICORIO = '20149', SWITCH = '10114';
const YANMEGA = '14663', LOPUNNY = '14390', KOFFING = '12819', WEEZING = '12820', MANDIBUZZ = '13750', CUTIEFLY = '16809', RIBOMBEE = '16810', LICKITUNG = '9894', SNEASEL = '19596', BUG_SPRAY_NAME = '除蟲噴霧';
const E_ID = { W: '19376', G: '12246', P: '12250', D: '12252', C: '19376' };
for (const id of [FROAKIE, FROGADIER, FLUTE, ORICORIO, SWITCH]) assert.ok(pool.get(id), '卡庫缺 ' + id);
assert.equal(pool.get(FROGADIER).evolvesFrom, '呱呱泡蛙');
assert.equal(pool.get(FLUTE).name, '配樂之笛');
assert.ok((pool.get(ORICORIO).attacks || []).some((a) => a.name === '歡迎舞'));

let nn = 0;
const inst = (cid, extra = {}) => ({ iid: 'i' + (++nn), cardId: String(cid), damage: 0, energyAttached: [], ...extra });
const energy = (n) => Array.from({ length: n }, () => ({ iid: 'e' + (++nn), cardId: '__E' }));
// 盤面：雙方都已有戰鬥寶可夢；turn／firstPlayerIdx／isFirstTurn 由情境決定
function mkState({ turn, active, isFirst, p0 = {}, p1 = {} }) {
  const fill = () => Array.from({ length: 20 }, () => inst(FROAKIE));
  return {
    phase: 'playing', turnPhase: 'main', activePlayerIndex: active, firstPlayerIdx: 0, turn, isFirstTurn: !!isFirst,
    log: [], pendingSelection: null,
    players: [
      { name: 'P1', active: inst(FROAKIE), bench: [], hand: [], deck: fill(), discard: [], prizes: fill().slice(0, 6), energyAttachedThisTurn: false, supporterPlayedThisTurn: false, retreatedThisTurn: false, ...p0 },
      { name: 'P2', active: inst(FROAKIE), bench: [], hand: [], deck: fill(), discard: [], prizes: fill().slice(0, 6), energyAttachedThisTurn: false, supporterPlayedThisTurn: false, retreatedThisTurn: false, ...p1 },
    ],
  };
}
/** 把 END_TURN 走完到下一位玩家的主要階段（含抽牌）。 */
function endTurn(st) {
  let s = applyAction(st, { type: 'END_TURN' }, pool);
  for (let k = 0; k < 6 && s.pendingSelection; k++) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [], senderIdx: s.pendingSelection.actorIdx }, pool);
  if (s.turnPhase === 'draw') s = applyAction(s, { type: 'DRAW_CARD' }, pool);
  return s;
}
const evolve = (st, idx, baseIid) => {
  const evo = inst(FROGADIER);
  const s0 = { ...st, players: st.players.map((p, i) => (i === idx ? { ...p, hand: [...p.hand, evo] } : p)) };
  const s1 = applyAction(s0, { type: 'EVOLVE', fromIid: baseIid, toIid: evo.iid }, pool);
  const p = s1.players[idx];
  const all = [p.active, ...p.bench].filter(Boolean);
  return all.some((c) => c.cardId === FROGADIER && (c.iid === baseIid || c.iid === evo.iid));
};

let pass = 0, fail = 0; const FAILED = [], CRASH = [];
const T = (name, fn) => {
  try { fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    fail++; FAILED.push(name.split(' ')[0]); console.log('  FAIL ' + name + ' :: ' + (e && e.message));
    if (!(e instanceof assert.AssertionError)) { CRASH.push(name.split(' ')[0]); if (!HEAD_FAIL && !MUT) throw e; }
  }
};

/** 後攻方（idx 1）用指定招式出招（附好費用的基本能量）；victimExtra 是先攻方（idx 0）的額外欄位。 */
function attackPlace(attackerId, attackName, costTypes, victimExtra = {}) {
  const atk = inst(attackerId, { energyAttached: costTypes.map((t) => inst(E_ID[t])) });
  let s = mkState({ turn: 3, active: 1, p0: victimExtra, p1: { active: atk } });
  const ai = (pool.get(attackerId).attacks || []).findIndex((a) => a.name === attackName);
  assert.ok(ai >= 0, '前提：' + attackName);
  return applyAction(s, { type: 'ATTACK', attackIndex: ai }, pool);
}
/** 這個盤面的 UI／AI 可進化清單是否包含這隻 */
const uiCanEvolve = (st, iid) => getEvolvableTargets(st, pool).some((t) => t.fromIid === iid && t.toIids.length > 0);
/** 用配樂之笛（applyAction 全流程）讓 user 把 victim 牌庫頂的呱呱泡蛙放到 victim 備戰區；回傳 [state, 被放上來的 iid]。 */
function playFlute(st, user) {
  const victim = 1 - user;
  const flute = inst(FLUTE);
  const target = inst(FROAKIE);
  let s = { ...st, players: st.players.map((p, i) => (i === user ? { ...p, hand: [...p.hand, flute] } : i === victim ? { ...p, deck: [target, ...p.deck] } : p)) };
  s = applyAction(s, { type: 'PLAY_TRAINER', iid: flute.iid }, pool);
  assert.ok(s.pendingSelection, '前提：配樂之笛要開選擇視窗');
  s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [target.iid], senderIdx: user }, pool);
  assert.ok(s.players[victim].bench.some((c) => c.iid === target.iid), '前提：呱呱泡蛙要放到對手備戰區');
  return [s, target.iid];
}

console.log('\n【v6.697】對手回合放上場的寶可夢，下一個自己的回合可以進化' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.696）' : MUT ? '（突變 ' + MUT + '）' : ''));

T('A1 判例：後攻方最初回合用配樂之笛放到先攻方備戰區 ⇒ 先攻方下個回合可以進化', () => {
  // turn 1、輪到後攻方（idx 1）＝後攻方的最初回合
  let s = mkState({ turn: 1, active: 1, isFirst: false });
  let iid; [s, iid] = playFlute(s, 1);
  s = endTurn(s);
  assert.equal(s.activePlayerIndex, 0, '前提：輪到先攻方');
  assert.equal(s.turn, 2, '前提：先攻方的第二個回合（不是最初回合）');
  assert.ok(evolve(s, 0, iid), '上個回合就在場上的呱呱泡蛙要能進化（官方判例：可以）');
});
T('A2 一般回合：對手的配樂之笛放上來 ⇒ 自己下個回合可以進化', () => {
  let s = mkState({ turn: 3, active: 1 });
  let iid; [s, iid] = playFlute(s, 1);
  s = endTurn(s);
  assert.ok(evolve(s, 0, iid));
});
T('B1 招式：花舞鳥｜歡迎舞從對手手牌放到對手備戰區 ⇒ 對手下個回合可以進化', () => {
  const target = inst(FROAKIE);
  let s = attackPlace(ORICORIO, '歡迎舞', ['C'], { hand: [target] });
  if (s.pendingSelection) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [target.iid], senderIdx: 1 }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === target.iid), '前提：歡迎舞要把呱呱泡蛙放到對手備戰區');
  s = endTurn(s);
  assert.equal(s.activePlayerIndex, 0, '前提：輪到對手');
  assert.ok(evolve(s, 0, target.iid), '對手下個回合要能進化');
});
T('B2 招式：大舌頭｜舌引 ⇒ 對手下個回合可以進化（UI 可進化清單一致）', () => {
  const target = inst(FROAKIE);
  let s = attackPlace(LICKITUNG, '舌引', ['C'], { hand: [target] });
  if (s.pendingSelection) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [target.iid], senderIdx: 1 }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === target.iid), '前提：放到對手備戰區');
  s = endTurn(s);
  const t = { ...s, players: s.players.map((p, i) => (i === 0 ? { ...p, hand: [...p.hand, inst(FROGADIER)] } : p)) };
  assert.ok(uiCanEvolve(t, target.iid), 'UI／AI 可進化清單要包含它');
  assert.ok(evolve(s, 0, target.iid));
});
T('B3 招式：勾魂眼｜引誘出來（對手牌庫頂 5 張）⇒ 對手下個回合可以進化', () => {
  const target = inst(FROAKIE);
  let s = attackPlace(SNEASEL, '引誘出來', ['D'], { deck: [target, ...Array.from({ length: 10 }, () => inst(FROAKIE))] });
  if (s.pendingSelection) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [target.iid], senderIdx: 1 }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === target.iid), '前提：放到對手備戰區');
  s = endTurn(s);
  assert.ok(evolve(s, 0, target.iid));
});
T('B4 特性：禿鷹娜｜瞄準獵物（在自己的回合使用）⇒ 對手下個回合可以進化', () => {
  const target = inst(FROAKIE);
  const mb = inst(MANDIBUZZ);
  let s = mkState({ turn: 3, active: 1, p0: { hand: [target] }, p1: { bench: [mb] } });
  const ai = (pool.get(MANDIBUZZ).abilities || []).findIndex((a) => a.name === '瞄準獵物');
  s = applyAction(s, { type: 'USE_ABILITY', iid: mb.iid, abilityIndex: ai }, pool);
  if (s.pendingSelection) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: [target.iid], senderIdx: 1 }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === target.iid), '前提：放到對手備戰區');
  s = endTurn(s);
  assert.ok(evolve(s, 0, target.iid));
});
T('B5 特性：莉莉艾的蝶結萌虻｜邀請眨眼（從手牌進化時）⇒ 對手下個回合可以進化', () => {
  const target = inst(FROAKIE);
  const base = inst(CUTIEFLY), evo = inst(RIBOMBEE);
  let s = mkState({ turn: 3, active: 1, p0: { hand: [target] }, p1: { bench: [base], hand: [evo] } });
  s = applyAction(s, { type: 'EVOLVE', fromIid: base.iid, toIid: evo.iid }, pool);
  for (let k = 0; k < 4 && s.pendingSelection; k++) {
    const ps = s.pendingSelection;
    const yes = (ps.params?.options || []).find((o) => /使用|是|yes/i.test(String(o.label || o.id)));
    const pick = ps.type === 'modal-choice' ? [yes ? yes.id : (ps.params?.options?.[0]?.id ?? 'yes')] : [target.iid];
    s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: pick, senderIdx: ps.actorIdx }, pool);
  }
  assert.ok(s.players[0].bench.some((c) => c.iid === target.iid), '前提：放到對手備戰區');
  s = endTurn(s);
  assert.ok(evolve(s, 0, target.iid));
});
T('B6 自己的反應特性：火箭隊的瓦斯彈｜警備濁霧在對手回合從牌庫放到自己備戰區 ⇒ 自己下個回合可以進化', () => {
  const koff = inst(KOFFING);
  const fromDeck = inst(KOFFING);
  const atk = inst(FROAKIE, { energyAttached: [inst(E_ID.W), inst(E_ID.W)] });
  let s = mkState({ turn: 3, active: 1, p0: { active: koff, deck: [fromDeck, ...Array.from({ length: 10 }, () => inst(FROAKIE))] }, p1: { active: atk } });
  const ai = (pool.get(FROAKIE).attacks || []).findIndex((a) => a.name === '潑水');
  s = applyAction(s, { type: 'ATTACK', attackIndex: ai }, pool);
  for (let k = 0; k < 4 && s.pendingSelection; k++) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: s.pendingSelection.actorIdx === 0 ? [fromDeck.iid] : [], senderIdx: s.pendingSelection.actorIdx }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === fromDeck.iid), '前提：警備濁霧要從牌庫放瓦斯彈到自己備戰區');
  s = endTurn(s);
  const evo = inst(WEEZING);
  const t = { ...s, players: s.players.map((p, i) => (i === 0 ? { ...p, hand: [...p.hand, evo] } : p)) };
  const r = applyAction(t, { type: 'EVOLVE', fromIid: fromDeck.iid, toIid: evo.iid }, pool);
  assert.ok([r.players[0].active, ...r.players[0].bench].some((c) => c && c.cardId === WEEZING), '自己下個回合要能進化成雙彈瓦斯');
});
T('C0 正對照（真實開局流程）：createGame＋對戰準備 ⇒ 後攻方最初回合不能進化、第二個回合可以', () => {
  const deck = { name: 'X', entries: [{ cardId: FROAKIE, count: 30 }, { cardId: FROGADIER, count: 20 }, { cardId: E_ID.W, count: 10 }] };
  let g = createGame(deck, { ...deck }, pool, { firstPlayerOverride: 0 });
  for (let k = 0; k < 300 && !(g.phase === 'playing' && g.turnPhase === 'main' && g.activePlayerIndex === 0 && !g.pendingSelection); k++) {
    const who = g.pendingSelection ? g.pendingSelection.actorIdx : g.activePlayerIndex;
    let a = null;
    for (const idx of [who, 0, 1]) { a = getAIAction(g, pool, idx); if (a) break; }
    if (!a) break;
    if (g.phase === 'playing' && g.turnPhase === 'draw') a = { type: 'DRAW_CARD' };
    const n = applyAction(g, a, pool);
    if (n === g) break;
    g = n;
  }
  assert.ok(g.phase === 'playing' && g.activePlayerIndex === 0 && g.isFirstTurn, '前提：進入先攻方最初回合');
  g = endTurn(g);
  assert.equal(g.activePlayerIndex, 1, '前提：後攻方最初回合');
  const p1Mons = [g.players[1].active, ...g.players[1].bench].filter(Boolean);
  assert.ok(p1Mons.length > 0);
  assert.equal(evolve(g, 1, p1Mons[0].iid), false, '後攻方最初回合不能進化對戰準備的寶可夢');
  g = endTurn(g); g = endTurn(g);
  assert.equal(g.activePlayerIndex, 1);
  assert.ok(evolve(g, 1, p1Mons[0].iid), '後攻方第二個回合可以進化');
});
T('C1 正對照：後攻方最初回合，對戰準備的寶可夢不能進化（先攻方回合結束後仍保留 justPlaced）', () => {
  const setupMon = inst(FROAKIE, { justPlaced: true });
  let s = mkState({ turn: 1, active: 0, isFirst: true, p1: { bench: [setupMon], active: inst(FROAKIE, { justPlaced: true }) } });
  s.players[0].active = { ...s.players[0].active, justPlaced: true };
  s = endTurn(s);
  assert.equal(s.activePlayerIndex, 1, '前提：輪到後攻方最初回合');
  assert.equal(evolve(s, 1, setupMon.iid), false, '後攻方最初回合不能進化');
});
T('C2 正對照：先攻方最初回合用配樂之笛放到後攻方備戰區 ⇒ 後攻方最初回合不能進化、第二個回合可以', () => {
  let s = mkState({ turn: 1, active: 0, isFirst: true, p1: { active: inst(FROAKIE, { justPlaced: true }) } });
  let iid; [s, iid] = playFlute(s, 0);
  s = endTurn(s);
  assert.equal(evolve(s, 1, iid), false, '後攻方最初回合不能進化');
  s = endTurn(s);   // 後攻方結束 ⇒ 先攻方
  s = endTurn(s);   // 先攻方結束 ⇒ 後攻方第二個回合
  assert.equal(s.activePlayerIndex, 1);
  assert.ok(evolve(s, 1, iid), '後攻方第二個回合可以進化');
});
T('C3 正對照：自己這個回合剛從手牌放到備戰區的寶可夢，同一回合仍不能進化', () => {
  const b = inst(FROAKIE);
  let s = mkState({ turn: 3, active: 0, p0: { hand: [b] } });
  s = applyAction(s, { type: 'PLAY_BASIC', iid: b.iid }, pool);
  assert.ok(s.players[0].bench.some((c) => c.iid === b.iid), '前提：放到備戰區');
  assert.equal(evolve(s, 0, b.iid), false, '同一回合不能進化');
});
T('C4 正對照：先攻方第二個回合可以進化對戰準備的寶可夢', () => {
  let s = mkState({ turn: 1, active: 0, isFirst: true });
  s.players[0].active = { ...s.players[0].active, justPlaced: true };
  const mon = s.players[0].active.iid;
  s = endTurn(s); s = endTurn(s);
  assert.equal(s.activePlayerIndex, 0);
  assert.ok(evolve(s, 0, mon));
});
T('D1 對手回合被換上戰鬥場的旗標（movedToActiveThisTurn）不帶進自己的回合；自己回合被換上的照常有', () => {
  let s = mkState({ turn: 3, active: 1 });
  s.players[0].active = { ...s.players[0].active, movedToActiveThisTurn: true, promoteAbilityAsked: true };
  const iid = s.players[0].active.iid;
  s = endTurn(s);
  const a = s.players[0].active;
  assert.equal(a.iid, iid);
  assert.ok(!a.movedToActiveThisTurn && !a.promoteAbilityAsked, '對手回合留下的「這個回合換上場」旗標要在那個回合結束時清掉');
  // 正對照：自己回合用寶可夢交替換上場 ⇒ 這個回合有旗標
  const sw = inst(SWITCH); const bn = inst(FROAKIE);
  let t = mkState({ turn: 3, active: 0, p0: { hand: [sw], bench: [bn] } });
  t = applyAction(t, { type: 'PLAY_TRAINER', iid: sw.iid }, pool);
  if (t.pendingSelection) t = applyAction(t, { type: 'RESOLVE_SELECTION', selectedIids: [bn.iid], senderIdx: 0 }, pool);
  assert.equal(t.players[0].active.iid, bn.iid, '前提：換上場');
  assert.ok(t.players[0].active.movedToActiveThisTurn, '自己回合換上場要有旗標');
});

T('D2 行為：對手用除蟲噴霧把我方超級長耳兔ex 換上戰鬥場 ⇒ 我方回合「疾風直撞」不加傷害（卡面：在這個回合從備戰區放置於戰鬥場才加）', () => {
  const spray = [...pool.values()].find((c) => c.name === BUG_SPRAY_NAME && ['H', 'I', 'J'].includes(c.regulationMark));
  assert.ok(spray, '前提：卡庫有除蟲噴霧');
  const lop = inst(LOPUNNY, { energyAttached: [inst(E_ID.W)] });
  const sp = inst(spray.id);
  const tank = inst(YANMEGA);
  let s = mkState({ turn: 3, active: 1, p0: { bench: [lop] }, p1: { hand: [sp], active: tank } });
  s = applyAction(s, { type: 'PLAY_TRAINER', iid: sp.iid }, pool);
  for (let k = 0; k < 4 && s.pendingSelection; k++) s = applyAction(s, { type: 'RESOLVE_SELECTION', selectedIids: s.pendingSelection.actorIdx === 0 && s.pendingSelection.type === 'bench-choose' ? [lop.iid] : [], senderIdx: s.pendingSelection.actorIdx }, pool);
  assert.equal(s.players[0].active.iid, lop.iid, '前提：超級長耳兔ex 被換上戰鬥場');
  s = endTurn(s);
  assert.equal(s.activePlayerIndex, 0);
  const ai = (pool.get(LOPUNNY).attacks || []).findIndex((a) => a.name === '疾風直撞');
  const before = s.players[1].active.damage || 0;
  const r = applyAction(s, { type: 'ATTACK', attackIndex: ai }, pool);
  const dealt = (r.players[1].active ? r.players[1].active.damage : 999) - before;
  assert.equal(dealt, 60, '上個（對手）回合被換上場，這個回合不算「從備戰區放置於戰鬥場」⇒ 只有 60：實際 ' + dealt);
});


console.log(`\n${HEAD_FAIL ? '[HEAD-FAIL] ' : MUT ? '[MUT ' + MUT + '] ' : ''}${pass} PASS / ${fail} FAIL`);
if (HEAD_FAIL || MUT) console.log('紅的項目：' + FAILED.join('、'));
if (HEAD_FAIL) {
  // ⭐ HEAD-FAIL 要紅在預期那幾條、而且都是斷言失敗（不是 BASE 程式崩潰）
  const want = ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'D1', 'D2'];
  const same = want.length === FAILED.length && want.every((x) => FAILED.includes(x));
  console.log(same && CRASH.length === 0 ? '[HEAD-FAIL] 紅的集合與預期相同，且都是斷言失敗' : '[HEAD-FAIL] ❌ 紅的集合或原因不符：預期 ' + want.join('、') + '；程式崩潰 ' + CRASH.join('、'));
  // 紅的集合符合預期 ⇒ exit 1（如預期變紅）；不符 ⇒ exit 0（讓只看退出碼的流程也會發現 HEAD-FAIL 失真）
  process.exit(same && CRASH.length === 0 ? 1 : 0);
}
// 突變自檢：不帶參數時，自己把兩個突變各跑一次，確認紅在預期那一條
if (!HEAD_FAIL && !MUT) {
  const expect = { onlySelf: ['A1', 'A2', 'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'D1', 'D2'], noSetupKeep: ['C0', 'C1', 'C2'] };
  for (const [m, ids] of Object.entries(expect)) {
    let out = '';
    try { out = execFileSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, V6697_MUT: m }, encoding: 'utf8' }); }
    catch (e) { out = String(e.stdout || ''); }
    const red = (out.match(/紅的項目：(.*)/) || [])[1] || '';
    const ok = ids.every((id) => red.split('、').includes(id));
    if (ok) { pass++; console.log('  PASS M ' + m + ' ⇒ 紅：' + red); } else { fail++; console.log('  FAIL M ' + m + ' 預期紅 ' + ids.join('、') + '，實際紅：' + red); }
  }
  console.log(`\n${pass} PASS / ${fail} FAIL`);
}
process.exit(fail ? 1 : 0);
