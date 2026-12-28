#!/usr/bin/env node
/**
 * v6.771（C 組）守衛：訓練家卡、特性使用條件、從手牌附能（站長 2026-12-27 逐題判定）
 *
 *  1 從手牌附能的唯一出口（applyHandAttachReactions）：能量躍遷＝對手從手牌附上（Q&A 能量躍遷 × 感應【超】能量「會生效」、
 *    × 侵蝕詛咒「可以放 2 個」；手冊 E-07 舉的例子就是富裕能量）；吃飽先、無力充能 × 富裕能量；幸福禮物 × 侵蝕詛咒。
 *  2 牌庫 0 張（或抽不到牌）的特性不能使用（手冊 A-02；Q&A 重步跳躍、交易、勸誘羽…「不可以」）。快節奏會先放回手牌 ⇒ 可以。
 *  3 牌庫 0 張的訓練家卡／競技場不能使用（手冊 B-01／B-03／B-04；Q&A 妮莫、能量輸送、桌台市「不可以」；艾莉絲的鬥志手牌 8 張「不可以」）。
 *    沐淨、海岱、夜間學院、記者、裁判、莉莉艾的決意照 Q&A 維持可以。
 *  4 換對手備戰：只剩免疫的可以用、不換、「然後」不做（手冊 E-29；Q&A 葉隱披風 × 老大的指令「可以」）；混合時免疫的可以選（Q&A 大力捕捉器）。
 *  5 改造之錘型：免疫的可以選、丟不掉；只剩免疫的也可以用（站長第 33 題）。
 *  6 火箭隊的坂木：對手沒有備戰仍可只換自己的（手冊 E-20）。
 *  7 從手牌選「最多 N 張」的特性可以選 0（手冊 E-33）；沙儷至少 1 張、手牌沒有寶可夢卡不能打出（站長第 16 題）。
 *
 *  每一條標 new（BASE 必須紅）或 ctrl（BASE 也要綠）；M＝突變。掃描型條目用卡面句子列出整批卡，新卡會自動被檢查到。
 */
import { build } from 'esbuild';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '912cc945416e63a6c72eaca97dd2f4fb6b356a52';   // v6.769
const TMP = mkdtempSync(join(tmpdir(), 'v6771c-'));
process.on('exit', () => { try { rmSync(TMP, { recursive: true, force: true }); } catch {} });

// ── 引擎打包（root＝哪一份 src；mut＝{file, from, to} 只改記憶體裡的內容）────────────────────
let buildNo = 0;
async function loadEngine(root, mut = null) {
  const n = ++buildNo, S = join(TMP, `stub${n}.js`), E = join(TMP, `ent${n}.ts`), O = join(TMP, `out${n}.mjs`);
  const LIB = join(root, 'src/lib').replace(/\\/g, '/');
  writeFileSync(S, 'export const base="";export const assets="";');
  writeFileSync(E, `export { applyAction, createGame, getPlayableTrainers, getUsableAbilities, getHandActivatableAbilities } from '${LIB}/game/engine';
export { getHandCardOps } from '${LIB}/game/hand-card-ops';
export { getAIAction } from '${LIB}/game/ai';
export { selectionAllowsSkip } from '${LIB}/game/selection-ui';
export { TRAINER_EFFECTS, hasAbilityFn } from '${LIB}/game/effects/_shared';
import '${LIB}/game/effects';\n`);
  let hit = 0;
  const plugins = mut ? [{ name: 'mut', setup(b) { b.onLoad({ filter: /\.ts$/ }, a => {
    if (!a.path.replace(/\\/g, '/').endsWith(mut.file)) return null;
    const src = readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n');
    assert.equal(src.split(mut.from).length, 2, `突變錨點不唯一或沒命中：${mut.name}`); hit++;
    return { contents: src.replace(mut.from, mut.to), loader: 'ts' };
  }); } }] : [];
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
    alias: { '$lib': join(root, 'src/lib'), '$app/paths': S }, nodePaths: [join(ROOT, 'node_modules')], plugins, logLevel: 'error' });
  if (mut) assert.equal(hit, 1, '突變沒有套用：' + mut.name);
  return import(pathToFileURL(O).href);
}

// ── 卡池與盤面 ───────────────────────────────────────────────────────────────
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map(e => e.code));
const pool = new Map();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) pool.set(String(c.id), c);
}
const STD = [...pool.values()].filter(c => ['H', 'I', 'J'].includes(c.regulationMark));
const T = s => String(s ?? '').replace(/[\s\u200b-\u200d\ufeff]+/g, '');
const byName = (name, sub) => {
  const c = STD.find(x => x.name === name && (!sub || [...(x.attacks ?? []), ...(x.abilities ?? [])].some(a => a.name === sub)));
  assert.ok(c, `卡庫缺 ${name} ${sub ?? ''}`); return c;
};
const plainBasic = (type) => STD.find(c => c.supertype === 'Pokemon' && c.stage === 'Basic' && c.pokemonType === type
  && !(c.abilities ?? []).length && !/ex$/.test(c.name) && !(c.tags ?? []).length && !c.name.includes('的'));
const PSY = plainBasic('Psychic'), DARK = plainBasic('Darkness'), WATER = plainBasic('Water');
const ZH = { G: '草', F: '火', W: '水', L: '雷', P: '超', K: '鬥', D: '惡', M: '鋼' };
const EID = Object.fromEntries(Object.entries(ZH).map(([k, z]) => [k, [...pool.values()].find(c => c.supertype === 'Energy' && c.name === `基本【${z}】能量`).id]));
let nn = 0;
const inst = (card, x = {}) => ({ iid: 'i' + (++nn), cardId: String(typeof card === 'object' ? card.id : card), damage: 0, energyAttached: [], ...x });
const en = k => inst(EID[k]);
const inst2 = (name, sub, x) => inst(byName(name, sub), x);
const deckOf = n => Array.from({ length: n }, () => inst(WATER));
let M;   // 目前受測的引擎
function board(p0 = {}, p1 = {}, x = {}) {
  const s = M.createGame({ name: 'P1', entries: [{ cardId: String(WATER.id), count: 1 }] }, { name: 'P2', entries: [{ cardId: String(WATER.id), count: 1 }] }, pool);
  const base = () => ({ hand: [], deck: deckOf(8), discard: [], prizes: deckOf(6), bench: [inst(WATER)], active: inst(WATER) });
  return { ...s, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5, isFirstTurn: false, setupDone: [true, true],
    pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null, activeStadium: null, log: [],
    players: [{ ...s.players[0], ...base(), ...p0 }, { ...s.players[1], ...base(), ...p1 }], ...x };
}
const act = (st, a) => { const o = M.applyAction(st, a, pool); return o?.state ?? o; };
const res = (st, ids) => act(st, { type: 'RESOLVE_SELECTION', selectedIids: ids, pendingToken: st.pendingSelection?.token });
const logs = st => st.log.map(l => l.message ?? '').join('\n').replace(/[\uE100][^\uE101]*\uE101|\uE102/g, '');
const field = (st, i) => [st.players[i].active, ...st.players[i].bench].filter(Boolean);
const find = (st, iid) => st.players.flatMap((_, i) => field(st, i)).find(c => c.iid === iid);
const canPlay = (st, card) => M.getPlayableTrainers(st, pool).includes(card.iid);
const glow = (st, card) => (M.getHandCardOps(st, 0, pool, { isMyTurn: true }).get(card.iid)?.size ?? 0) > 0;   // 黃框
const canUse = (st, pk, name) => M.getUsableAbilities(st, pool).some(u => u.iid === pk.iid && u.abilityName === name);
const withRandom = (seq, fn) => { const o = Math.random; let i = 0; Math.random = () => seq[Math.min(i++, seq.length - 1)]; try { return fn(); } finally { Math.random = o; } };
const useAbility = (st, pk, name) => act(st, { type: 'USE_ABILITY', iid: pk.iid, abilityIndex: pool.get(pk.cardId).abilities.findIndex(a => a.name === name) });
const play = (st, card, extra = {}) => act(st, { type: 'PLAY_TRAINER', iid: card.iid, ...extra });
const wail = (x = {}) => inst2('浩大鯨ex', '融合為雪', x);       // 物品與支援者都不受影響
const spE = (name = '富裕能量') => inst2(name);
const checks = [];
const T_NEW = (id, name, run) => checks.push({ id, name, kind: 'new', run });
const T_CTRL = (id, name, run) => checks.push({ id, name, kind: 'ctrl', run });

// ═════════════════════════════ 1 從手牌附能 ═════════════════════════════
const NATU = byName('天然鳥', '能量躍遷');
const NATU_PRE = STD.find(c => c.name === NATU.evolvesFrom);
const GENGAR = () => inst2('耿鬼ex', '侵蝕詛咒');
function leap(energy, oppX = {}, myBench = []) {
  const h = inst(NATU), b = inst(NATU_PRE);
  let st = board({ hand: [h], bench: [b, ...myBench] }, { hand: [energy, inst(WATER)], ...oppX });
  st = act(st, { type: 'EVOLVE', fromIid: b.iid, toIid: h.iid });
  assert.equal(st.pendingSelection?.effectKey, 'resolve-play-ability-prompt', '進化後要詢問能量躍遷');
  st = res(res(st, ['yes']), [energy.iid]);
  return st;   // 停在選對手的寶可夢
}
T_NEW('1a', '能量躍遷 × 感應【超】能量：由對手找 2 張【超】基礎寶可夢', () => {
  const e = spE('感應【超】能量'), tgt = inst(PSY), deck = Array.from({ length: 6 }, () => inst(PSY));
  let st = leap(e, { active: tgt, deck, bench: [inst(WATER)] });
  st = res(st, [tgt.iid]);
  assert.equal(st.pendingSelection?.type, 'deck-search'); assert.equal(st.pendingSelection.actorIdx, 1, '後續視窗由對手回答');
  const pick = deck.slice(0, 2).map(c => c.iid);
  st = res(st, pick);
  assert.equal(st.players[1].bench.length, 3); assert.equal(st.pendingSelection ?? null, null); assert.equal(st.activePlayerIndex, 0);
});
T_NEW('1a-ai', '同上，AI 也會回答這個視窗', () => {
  const e = spE('感應【超】能量'), tgt = inst(PSY);
  let st = leap(e, { active: tgt, deck: Array.from({ length: 6 }, () => inst(PSY)) });
  st = res(st, [tgt.iid]);
  const a = M.getAIAction(st, pool, 1);
  assert.equal(a?.type, 'RESOLVE_SELECTION', JSON.stringify(a)); assert.equal(act(st, { ...a, pendingToken: st.pendingSelection.token }).pendingSelection ?? null, null);
});
T_NEW('1b', '能量躍遷 × 富裕能量：對手抽 4 張', () => {
  const e = spE(), tgt = inst(WATER); let st = leap(e, { active: tgt });
  const before = st.players[1].hand.length; st = res(st, [tgt.iid]);
  assert.equal(st.players[1].hand.length, before - 1 + 4); assert.equal(st.players[0].deck.length, 8);
});
T_NEW('1c', '能量躍遷 × 侵蝕詛咒：放 2 個指示物', () => {
  const e = en('W'), tgt = inst(WATER); const st = res(leap(e, { active: tgt }, [GENGAR()]), [tgt.iid]);
  assert.equal(find(st, tgt.iid).damage, 20);
});
T_NEW('1d', '能量躍遷 × 對手的自動治癒：恢復 90', () => {
  const e = en('W'), tgt = inst(WATER, { damage: 40 }); const st = res(leap(e, { active: inst2('瑪機雅娜', '自動治癒'), bench: [tgt] }), [tgt.iid]);
  assert.equal(find(st, tgt.iid).damage, 0);
});
T_CTRL('1e', '能量躍遷附基本能量、沒有任何反應：只附上', () => {
  const e = en('W'), tgt = inst(WATER); const st = res(leap(e, { active: tgt }), [tgt.iid]);
  assert.equal(find(st, tgt.iid).energyAttached.length, 1); assert.equal(find(st, tgt.iid).damage, 0); assert.equal(st.pendingSelection ?? null, null);
});
const costOf = (card, name) => card.attacks.find(a => a.name === name).cost ?? [];
const attack = (card, name, st, extra = {}) => act(st, { type: 'ATTACK', attackIndex: card.attacks.findIndex(a => a.name === name), ...extra });
T_NEW('1f', '吃飽先 × 富裕能量：抽 4 張', () => {
  const c = byName('卡比獸', '吃飽先'), e = spE(), me = inst(c, { damage: 80, energyAttached: costOf(c, '吃飽先').map(() => en('W')) });
  let st = attack(c, '吃飽先', board({ active: me, hand: [e] })); st = res(st, [e.iid]);
  assert.equal(st.players[0].hand.length, 4); assert.equal(find(st, me.iid).damage, 20);
});
T_NEW('1g', '無力充能 × 富裕能量：抽 4 張', () => {
  const k = inst2('青木的樹枕尾熊', '無力充能'), a = inst2('青木的樹枕尾熊'), e = spE();
  let st = useAbility(board({ active: a, bench: [k], hand: [e] }), k, '無力充能'); st = res(st, [e.iid]);
  assert.equal(st.players[0].hand.length, 4); assert.equal(find(st, a.iid).energyAttached.length, 1);
});
const gift = (oppBench) => {
  const c = byName('信使鳥', '幸福禮物'), e = [en('W'), en('W')], tgt = inst(WATER);
  let st = attack(c, '幸福禮物', board({ active: inst(c, { energyAttached: costOf(c, '幸福禮物').map(() => en('W')) }), bench: [GENGAR()] },
    { active: tgt, bench: oppBench, hand: e }), { choiceIds: ['yes'], optionalChoice: 'yes' });
  for (let i = 0; i < 8 && st.pendingSelection; i++) {
    const p = st.pendingSelection;
    st = res(st, p.type === 'modal-choice' ? ['yes'] : p.type === 'heal-target' ? [tgt.iid] : p.actorIdx === 1 ? e.map(x => x.iid) : []);
  }
  return [find(st, tgt.iid), st];
};
T_NEW('1h', '幸福禮物（對手備戰 0 隻）× 侵蝕詛咒：附 2 張放 4 個', () => { const [t] = gift([]); assert.equal(t.energyAttached.length, 2); assert.equal(t.damage, 40); });
T_CTRL('1i', '幸福禮物（對手備戰 1 隻）× 侵蝕詛咒：附 2 張放 4 個', () => { const [t] = gift([inst(WATER)]); assert.equal(t.energyAttached.length, 2); assert.equal(t.damage, 40); });
T_CTRL('1j', '手動附富裕能量只抽一次 4 張；感應【超】能量照樣開視窗', () => {
  const e = spE(), a = inst(PSY); let st = act(board({ active: a, hand: [e] }), { type: 'ATTACH_ENERGY', energyIid: e.iid, targetIid: a.iid });
  assert.equal(st.players[0].hand.length, 4);
  const e2 = spE('感應【超】能量'), a2 = inst(PSY); st = act(board({ active: a2, hand: [e2] }), { type: 'ATTACH_ENERGY', energyIid: e2.iid, targetIid: a2.iid });
  assert.equal(st.pendingSelection?.actorIdx, 0); assert.equal(st.pendingSelection.type, 'deck-search');
});
T_CTRL('1k', '卡面掃描：「從手牌…能量…附於」的招式／特性／訓練家全部在已核對清單（新卡要先確認走 applyHandAttachReactions）', () => {
  const RE = /從(?:自己的)?手牌選擇[^。]*能量[^。]*附(?:於|給)|各自從自己的手牌選擇[^。]*能量[^。]*附於|查看對手的手牌，從其中選擇1張能量卡，附於/;
  const KNOWN = new Set(['激動渦輪', '岩石武裝', '拍檔提升', '劈哩劈哩夜狂歡', '燃燒羽擊', '嚴寒羽擊', '濺射羽擊', '返回重載', '碧綠之舞', '金色火焰',
    '烈火亂舞', '電氣流', '幸福禮物', '能量躍遷', '嫩葉之恩', '熟成充能', '火焰蹈舞', '滿載心田', '經驗法則', '熱帶狂燒', '幸運貼附', '吃飽先',
    '玉樹臨風', '無力充能', '迴旋充能', '漸強波']);
  const got = new Set();
  for (const c of STD) {
    for (const a of [...(c.attacks ?? []), ...(c.abilities ?? [])]) if (RE.test(T(a.effect))) got.add(a.name);
    if (c.supertype === 'Trainer' && RE.test(T(c.rulesText))) got.add(c.name);
  }
  assert.deepEqual([...got].filter(n => !KNOWN.has(n)), [], '新卡沒有核對'); assert.deepEqual([...KNOWN].filter(n => !got.has(n)), [], '掃描器漏掉');
});

// ═════════════════════════════ 2 牌庫 0 張的特性 ═════════════════════════════
const FIRE_FOX = () => inst2('妖火紅狐', '閃焰魔法');
/** 每張特性「其他條件都成立」的盤面；回傳 [state, 使用者] */
const ABILITY_BOARDS = {
  重步跳躍: d => { const k = inst2('小霞的可達鴨', '重步跳躍'); return [board({ deck: deckOf(d), bench: [k] }), k]; },
  閃焰魔法: d => { const k = FIRE_FOX(); return [board({ deck: deckOf(d), active: k, hand: [en('F')] }), k]; },
  閃光抽出: d => { const k = inst2('奇樹的大電海燕', '閃光抽出', { energyAttached: [en('L')] }); return [board({ deck: deckOf(d), active: k }), k]; },
  使者衝刺: d => { const k = inst2('超級袋獸ex', '使者衝刺'); return [board({ deck: deckOf(d), active: k }), k]; },
  收集香氣: d => { const k = inst2('芳香精', '收集香氣'); return [board({ deck: deckOf(d), active: k }), k]; },
  百花齊放: d => { const k = inst2('莉佳的蔓藤怪', '百花齊放'); return [board({ deck: deckOf(d), active: k }), k]; },
  毛象搬運: d => { const k = inst2('象牙豬ex', '毛象搬運'); return [board({ deck: deckOf(d), active: k }), k]; },
  四季變換: d => { const k = inst2('萌芽鹿', '四季變換'); return [board({ deck: deckOf(d), active: k }), k]; },
  X啟動: d => { const k = inst2('大吾的巨金怪ex', 'X啟動'); return [board({ deck: deckOf(d), active: k }), k]; },
  月光循環: d => { const k = inst2('月石', '月光循環'); return [board({ deck: deckOf(d), active: k, bench: [inst2('太陽岩')], hand: [en('K')] }), k]; },
  扭轉乾坤: d => { const k = inst2('吉雉雞ex', '扭轉乾坤'); return [board({ deck: deckOf(d), active: k }, {}, { oppAttackKOdMeInLastOppTurn: [1, 0] }), k]; },
};
for (const [name, mk] of Object.entries(ABILITY_BOARDS)) {
  T_NEW(`2-${name}`, `${name}：自己的牌庫 0 張 ⇒ 沒有按鈕、USE_ABILITY 完全沒有作用`, () => {
    const [st, k] = mk(0); assert.equal(canUse(st, k, name), false); assert.equal(useAbility(st, k, name), st);
  });
  T_CTRL(`2-${name}+`, `${name}：牌庫 1 張 ⇒ 照常可以使用`, () => { const [st, k] = mk(1); assert.equal(canUse(st, k, name), true); });
}
T_NEW('2-滿手牌', '付完代價手牌已滿 ⇒ 不能使用（閃焰魔法 8 張、閃光抽出 6 張、怨影使者 8 張）', () => {
  const k = FIRE_FOX(); assert.equal(canUse(board({ active: k, hand: [en('F'), ...deckOf(7)] }), k, '閃焰魔法'), false);
  const b = inst2('奇樹的大電海燕', '閃光抽出', { energyAttached: [en('L')] }); assert.equal(canUse(board({ active: b, hand: deckOf(6) }), b, '閃光抽出'), false);
  const c = inst2('叉字蝠', '怨影使者'); assert.equal(canUse(board({ active: c, hand: deckOf(8), akyoSecretPlayedThisTurn: true }), c, '怨影使者'), false);
});
T_CTRL('2-滿手牌-', '差 1 張就能抽 ⇒ 可以使用', () => {
  const k = FIRE_FOX(); assert.equal(canUse(board({ active: k, hand: [en('F'), ...deckOf(6)] }), k, '閃焰魔法'), true);
  const b = inst2('奇樹的大電海燕', '閃光抽出', { energyAttached: [en('L')] }); assert.equal(canUse(board({ active: b, hand: deckOf(5) }), b, '閃光抽出'), true);
});
T_NEW('2-勸誘亮光', '勸誘亮光：雙方牌庫都 0 張 ⇒ 不能使用', () => {
  const k = inst2('水晶燈火靈', '勸誘亮光'); assert.equal(canUse(board({ active: k, deck: [] }, { deck: [] }), k, '勸誘亮光'), false);
});
T_CTRL('2-勸誘亮光-', '勸誘亮光：任一方有牌 ⇒ 可以使用', () => {
  const k = inst2('水晶燈火靈', '勸誘亮光');
  assert.equal(canUse(board({ active: k, deck: [] }), k, '勸誘亮光'), true); assert.equal(canUse(board({ active: k }, { deck: [] }), k, '勸誘亮光'), true);
});
T_CTRL('2-快節奏', '快節奏：牌庫 0 張仍可以使用（先把手牌放回）', () => {
  const k = inst2('狂歡浪舞鴨', '快節奏'); assert.equal(canUse(board({ active: k, deck: [], hand: [en('W')] }), k, '快節奏'), true);
});
T_NEW('2-詢問', '進化／放置／回備戰的詢問同一份判準：牌庫 0 張不詢問', () => {
  const evo = STD.find(c => c.name === '胡地' && c.abilities?.some(a => a.name === '精神抽出')), pre = STD.find(c => c.name === evo.evolvesFrom);
  const mk = d => { const h = inst(evo), b = inst(pre); return act(board({ hand: [h], bench: [b], deck: deckOf(d) }), { type: 'EVOLVE', fromIid: b.iid, toIid: h.iid }); };
  assert.equal(mk(3).pendingSelection?.params?.abilityName, '精神抽出'); assert.equal(mk(0).pendingSelection ?? null, null);
});
T_CTRL('2-掃描', '卡面掃描：動到牌庫、玩家可以按的特性，牌庫 0 張時全部沒有按鈕（例外逐一列出理由）', () => {
  const EXEMPT = new Map([['快節奏', '先把手牌放回牌庫'], ['瞬間移動者', '把自己放回牌庫'], ['大飛翅', '看對手手牌'], ['曲扭未來', '看對手手牌與牌庫'],
    ['勸誘羽', '雙方各抽，見 2-勸誘亮光'], ['勸誘亮光', '同左'], ['碧綠之舞', '先從手牌附能量']]);
  const seen = new Set(), bad = [];
  for (const c of STD) for (const a of c.abilities ?? []) {
    const t = T(a.effect), k = `${c.name}|${a.name}`;
    if (seen.has(k) || c.supertype !== 'Pokemon') continue; seen.add(k);
    if (!/自己的牌庫|從牌庫(?:抽|附)/.test(t) || !/可(?:不限次數)?使用/.test(t) || EXEMPT.has(a.name)) continue;
    if (!M.hasAbilityFn(c.name, a.name, c.abilities.indexOf(a))) continue;
    for (const spot of ['active', 'bench']) {   // 盡量讓其他條件都成立，再把牌庫清空
      const k0 = inst(c, { energyAttached: Object.keys(ZH).map(en), damage: Math.max(0, (Number(c.hp) || 30) - 10), evolvedThisTurn: true, playedFromHand: true, movedToActiveThisTurn: true });
      const others = [inst2('太陽岩'), inst(DARK), inst2('列陣兵'), inst2('超級袋獸ex')];
      const st = board({ active: spot === 'active' ? k0 : inst2('裹蜜蟲'), bench: spot === 'bench' ? [k0, ...others] : others, deck: [],
        hand: a.name === '拍檔呼喚' ? [] : Object.keys(ZH).slice(0, 4).map(en), akyoSecretPlayedThisTurn: true, carnelliPlayedThisTurn: true },
      {}, { oppAttackKOdMeInLastOppTurn: [1, 1], turn: a.name === '風扇呼喚' ? 1 : 5 });
      if (canUse(st, k0, a.name)) bad.push(k);
    }
  }
  if (M === engines.head) assert.deepEqual([...new Set(bad)], []); else assert.ok(bad.length > 0, 'BASE 上掃描器必須抓得到（反安慰劑）');
});

// ═════════════════════════════ 3 牌庫 0 張的訓練家卡 ═════════════════════════════
const trainer = (name, d, hand = 3, p1 = {}, x = {}) => { const k = inst2(name); return [board({ hand: [k, ...deckOf(hand)], deck: deckOf(d), bench: [inst(DARK)] }, p1, x), k]; };
const MEGA = () => inst2('超級袋獸ex');
for (const [name, hand, p1, x] of [['高級球', 3], ['小楓與小南的修行', 3], ['艾莉絲的鬥志', 3], ['松葉的信心', 3], ['仙后', 0],
  ['捷朵', 3, { bench: [MEGA()] }], ['八朔', 3, {}, { oppAttackKOdMeInLastOppTurn: [1, 0] }]]) {
  T_NEW(`3-${name}`, `${name}：牌庫 0 張 ⇒ 不亮黃框、打出沒有作用`, () => {
    const [st, k] = trainer(name, 0, hand, p1, x); assert.equal(canPlay(st, k), false); assert.equal(glow(st, k), false); assert.equal(play(st, k), st);
  });
  T_CTRL(`3-${name}+`, `${name}：牌庫 1 張 ⇒ 可以使用`, () => { const [st, k] = trainer(name, 1, hand, p1, x); assert.equal(canPlay(st, k) && glow(st, k), true); });
}
T_NEW('3-莉莉艾', '莉莉艾的決意：手牌只有這張、牌庫 0 張 ⇒ 不能使用（Q&A）', () => { const [st, k] = trainer('莉莉艾的決意', 0, 0); assert.equal(canPlay(st, k), false); });
T_NEW('3-裁判', '裁判、滑稽演員：雙方手牌與牌庫都 0 張 ⇒ 不能使用（Q&A）', () => {
  for (const n of ['裁判', '滑稽演員']) { const [st, k] = trainer(n, 0, 0, { hand: [], deck: [] }); assert.equal(canPlay(st, k), false, n); }
});
T_NEW('3-松葉0', '松葉的信心：對手備戰 0 隻（抽 0 張）⇒ 不能使用', () => { const [st, k] = trainer('松葉的信心', 5, 3, { bench: [] }); assert.equal(canPlay(st, k), false); });
T_CTRL('3-可以', '牌庫 0 張仍可以使用（Q&A）：莉莉艾的決意、裁判、滑稽演員、海岱、沐淨、記者', () => {
  for (const n of ['莉莉艾的決意', '裁判', '滑稽演員', '海岱', '沐淨', '記者']) { const [st, k] = trainer(n, 0, 3); assert.equal(canPlay(st, k) && glow(st, k), true, n); }
});
for (const n of ['丹瑜', '青木的手法']) T_NEW(`3-${n}`, `${n}：牌庫 0 張、還有其他手牌 ⇒ 可以用，只丟手牌（站長 2026-12-28 改判：丟手牌是效果，現狀有變動）；沒有其他手牌 ⇒ 不能用；AI 不打`, () => {
  const [st, k] = trainer(n, 0, 3); assert.equal(canPlay(st, k) && glow(st, k), true); const r = play(st, k);
  assert.deepEqual([r.players[0].hand.length, r.players[0].discard.length, r.pendingSelection ?? null, r.phase], [0, st.players[0].discard.length + 4, null, 'playing']);
  assert.notEqual(M.getAIAction(st, pool)?.iid, k.iid);
  const [s0, k0] = trainer(n, 0, 0); assert.equal(canPlay(s0, k0), false);
});
T_NEW('3-調換票', '調換票：牌庫 0 張、還有獎賞卡 ⇒ 可以用，獎賞卡張數與內容不變（站長 2026-12-28）；沒有獎賞卡 ⇒ 不能用', () => {
  const [st, k] = trainer('調換票', 0, 3); const n = st.players[0].prizes.length; assert.ok(n > 0);
  assert.equal(canPlay(st, k) && glow(st, k), true); const r = play(st, k).players[0], ids = (a) => a.map(c => c.iid).sort();
  assert.deepEqual([ids(r.prizes), r.deck.length, r.discard.at(-1)?.iid], [ids(st.players[0].prizes), 0, k.iid]);
  const s0 = { ...st, players: [{ ...st.players[0], prizes: [] }, st.players[1]] }; assert.equal(canPlay(s0, k), false);
});
T_CTRL('3-調換票+', '調換票：牌庫有牌照常換', () => { const [st, k] = trainer('調換票', 8, 3), n = st.players[0].prizes.length, r = play(st, k).players[0]; assert.deepEqual([r.prizes.length, r.deck.length], [n, 8]); assert.ok(r.prizes.every(c => !st.players[0].prizes.some(p => p.iid === c.iid))); });
T_CTRL('3-丹瑜+', '丹瑜、青木的手法：牌庫有牌照常使用', () => { for (const n of ['丹瑜', '青木的手法']) { const [st, k] = trainer(n, 6, 3); assert.equal(canPlay(st, k) && glow(st, k), true, n); } });
const stadium = (name, d) => board({ deck: deckOf(d), hand: [en('W')], bench: [inst(DARK)] }, {}, { activeStadium: inst2(name), activeStadiumOwnerIdx: 0 });
for (const name of ['密阿雷市', '尖釘鎮道館', '壯偉碩木']) {
  T_NEW(`3-${name}`, `${name}：牌庫 0 張 ⇒ 不能使用、使用權還在`, () => {
    const st = act(stadium(name, 0), { type: 'USE_STADIUM' }); assert.equal(st.pendingSelection ?? null, null); assert.ok(!(st.stadiumUsedThisTurn ?? [])[0]);
  });
  T_CTRL(`3-${name}+`, `${name}：牌庫有牌 ⇒ 開視窗`, () => assert.equal(act(stadium(name, 3), { type: 'USE_STADIUM' }).pendingSelection?.type, 'deck-search'));
}
T_CTRL('3-夜間學院', '夜間學院：牌庫 0 張仍可以使用（Q&A）', () => assert.equal(act(stadium('夜間學院', 0), { type: 'USE_STADIUM' }).pendingSelection?.effectKey, 'night-academy-top'));
T_CTRL('3-掃描', '卡面掃描：H・I・J 會動到牌庫的物品／支援者，牌庫 0 張仍可打出的只有逐一列出理由的那些', () => {
  const OK = new Map(Object.entries({ 莉莉艾的決意: '放回手牌', 紫竽: '放回手牌', 朵拉塞娜: '放回手牌', 裁判: '放回手牌', 悟松: '放回手牌', 滑稽演員: '放回手牌',
    不公印章: '放回手牌', 火箭隊的阿波羅: '放回手牌', 海岱: '放回 2 張手牌', 沙儷: '放回手牌', 沐淨: '丟棄是效果', 調換票: '放回獎賞卡是效果（站長 2026-12-28）', 丹瑜: '丟棄是效果（站長 2026-12-28）', 青木的手法: '丟棄是效果（站長 2026-12-28）', 能量回收器: '放回牌庫', 聖灰: '放回牌庫', 豐收漁網: '放回牌庫',
    吉憲的熱血: '放回牌庫', 特殊紅牌: '對手的手牌', 妨害信函: '對手的手牌', 能量撢子: '查看對手的手牌', 瑪琪艾兒: '查看對手的手牌', 記者: '查看對手的手牌與牌庫', 馬志士的交易: '可能獲得獎賞卡',
    泰姆: '對手可能抽牌', 衝浪手: '先互換', 配樂之笛: '看對手的牌庫', 寶可生機劑A: '恢復 HP，只有規則文字提到牌庫', 管理員: '居民會館在場時放回牌庫' }));
  const seen = new Set(), bad = [];
  const rocket = STD.find(c => c.supertype === 'Pokemon' && c.name.startsWith('火箭隊的') && c.stage === 'Basic' && !(c.abilities ?? []).length);
  for (const c of STD) {
    if (c.supertype !== 'Trainer' || !['Item', 'Supporter'].includes(c.subtype) || seen.has(c.name) || !/牌庫/.test(c.rulesText)) continue; seen.add(c.name);
    if (OK.has(c.name)) continue;
    for (const hand of [0, 2, 3, 4]) for (const [turn, first] of [[5, 0], [1, 1]]) {
      const k = inst(c), hurt = { damage: 30, energyAttached: [en('W')] };
      const st = board({ hand: [k, ...[inst(WATER), en('W'), en('F'), inst(PSY)].slice(0, hand)], deck: [], active: inst(rocket, hurt), bench: [inst(DARK, hurt), inst2('超級袋獸ex', null, hurt)],
        discard: [...Object.keys(ZH).map(en), inst(WATER), inst(PSY)] },
      { bench: [inst(WATER), MEGA()], prizes: deckOf(2), hand: deckOf(2) },
      { turn, firstPlayerIdx: first, oppAttackKOdMeInLastOppTurn: [1, 1], oppAttackKOdMyRocketInLastOppTurn: [1, 1], oppAttackKOdMyMegaExInLastOppTurn: [1, 1] });
      if (canPlay(st, k)) bad.push(c.name);
    }
  }
  if (M === engines.head) assert.deepEqual([...new Set(bad)], []); else assert.ok(bad.includes('高級球'), 'BASE 上掃描器必須抓得到（反安慰劑）');
});

// ═════════════════════════════ 4 換對手備戰 ═════════════════════════════
const GUST = ['老大的指令', '頂尖捕捉器', '寶可夢捕捉器', '琉琪亞的展示'];
/** 琉琪亞只能選【基礎】⇒ 免疫的那隻用陳舊的鰭之化石；其他用浩大鯨ex */
const immuneOf = name => name === '琉琪亞的展示' ? inst2('陳舊的鰭之化石', null, { fossilOnField: true }) : wail();
// 哪個亂數是正面由引擎決定 ⇒ 兩種都試，取有開視窗的那次
const playHeads = (st, k) => { for (const r of [0.01, 0.99]) { const o = withRandom([r], () => play(st, k)); if (o.pendingSelection) return o; } return withRandom([0.01], () => play(st, k)); };
for (const name of GUST) {
  T_NEW(`4a-${name}`, `${name}：對手備戰只剩免疫的 ⇒ 可以用、對手不換、「然後」不做、進棄牌區`, () => {
    const k = inst2(name), im = immuneOf(name), mine = inst(WATER), opp = inst(WATER);
    let st = board({ hand: [k], active: mine, bench: [inst(DARK)] }, { active: opp, bench: [im] });
    assert.equal(canPlay(st, k) && glow(st, k), true);
    st = playHeads(st, k); assert.deepEqual(st.pendingSelection?.params?.immuneIids, [im.iid], '要標「🛡 不受影響」');
    st = res(st, [im.iid]);
    assert.equal(st.players[1].active.iid, opp.iid); assert.equal(st.players[1].active.status ?? null, null); assert.equal(st.players[0].active.iid, mine.iid);
    assert.equal(st.pendingSelection ?? null, null); assert.ok(st.players[0].discard.some(c => c.iid === k.iid)); assert.match(logs(st), /不受對手(物品卡|支援者卡)的效果影響，不會互換/);
  });
  T_NEW(`4b-${name}`, `${name}：免疫與普通都有 ⇒ 都可以選；選普通照常互換、AI 不選免疫的`, () => {
    const k = inst2(name), im = immuneOf(name), ok = inst(WATER);
    const st = playHeads(board({ hand: [k] }, { bench: [im, ok] }), k);
    assert.deepEqual([...st.pendingSelection.params.validIids].sort(), [im.iid, ok.iid].sort()); assert.deepEqual(st.pendingSelection.params.immuneIids, [im.iid]);
    assert.equal(res(st, [ok.iid]).players[1].active.iid, ok.iid);
    assert.deepEqual(M.getAIAction(st, pool).selectedIids, [ok.iid]);
  });
  T_CTRL(`4c-${name}`, `${name}：對手備戰完全沒有寶可夢 ⇒ 不能用`, () => {
    const k = inst2(name), st = board({ hand: [k] }, { bench: [] }); assert.equal(canPlay(st, k), false); assert.equal(play(st, k), st);
  });
  T_CTRL(`4d-${name}`, `${name}：AI 不會對只剩免疫的對手白打`, () => {
    const k = inst2(name), a = M.getAIAction(board({ hand: [k] }, { bench: [immuneOf(name)] }), pool); assert.notEqual(a?.iid, k.iid);
  });
}
T_CTRL('4e', '頂尖捕捉器選普通的 ⇒ 對手換、自己也換', () => {
  const k = inst2('頂尖捕捉器'), ok = inst(WATER), b = inst(DARK); let st = play(board({ hand: [k], bench: [b] }, { bench: [ok] }), k);
  st = res(res(st, [ok.iid]), [b.iid]); assert.equal(st.players[1].active.iid, ok.iid); assert.equal(st.players[0].active.iid, b.iid);
});
T_CTRL('4f', '除蟲噴霧（由對手選）不受這次改動影響', () => {
  const k = inst2('除蟲噴霧'), st = board({ hand: [k] }, { bench: [wail()] }); assert.equal(canPlay(st, k), true);
});

T_NEW('4g', '除蟲噴霧：對手戰鬥場不受物品影響 ⇒ 可以用、不互換（站長 2026-12-28；手冊 E-29）', () => {
  const k = inst2('除蟲噴霧'), st0 = board({ hand: [k] }, { active: wail(), bench: [inst(WATER)] }); assert.equal(canPlay(st0, k) && glow(st0, k), true);
  const st = play(st0, k); assert.equal(st.pendingSelection ?? null, null); assert.equal(st.players[1].active.iid, st0.players[1].active.iid); assert.ok(st.players[0].discard.some(c => c.iid === k.iid));
});
T_CTRL('4h', '除蟲噴霧：AI 不會對不受影響的對手白打；對手沒有備戰 ⇒ 不能用；一般情況照常由對手選', () => {
  const k = inst2('除蟲噴霧'); assert.notEqual(M.getAIAction(board({ hand: [k] }, { active: wail(), bench: [inst(WATER)] }), pool)?.iid, k.iid);
  assert.equal(canPlay(board({ hand: [k] }, { bench: [] }), k), false);
  const st = play(board({ hand: [k] }, { bench: [inst(WATER)] }), k); assert.equal(st.pendingSelection?.actorIdx, 1);
});

// ═════════════════════════════ 5 改造之錘型 ═════════════════════════════
const KO1 = { oppAttackKOdMeInLastOppTurn: [1, 0] }, T1 = { turn: 1, firstPlayerIdx: 1 };
const tool = () => inst2('氣球');
const DISCARD = [   // [卡名, 目標身上的東西, 額外手牌, 額外狀態]
  ['改造之錘', () => ({ energyAttached: [spE()] })], ['粉碎之錘', () => ({ energyAttached: [en('W')] })],
  ['悠哉尾草棒', () => ({ energyAttached: [en('W')] }), [], T1], ['鏽蝕組手下', () => ({ energyAttached: [en('W')] }), [], KO1],
  ['可怕的哥哥', () => ({ toolAttached: tool() })], ['高溫燃燒器', () => ({ toolAttached: tool() }), ['F']], ['道具拆除器', () => ({ toolAttached: tool() })],
  ['百萬噸吹風機', () => ({ toolAttached: tool() })],
];
const stuff = c => c.energyAttached.length + (c.toolAttached ? 1 : 0);
const resolveAll = (st, prefer) => { for (let i = 0; i < 6 && st.pendingSelection; i++) {
  const p = st.pendingSelection, ids = p.params?.options?.map(o => o.id) ?? p.params?.validIids ?? find(st, p.params?.targetIid)?.energyAttached.map(e => e.iid) ?? [];
  st = res(st, [ids.find(x => x.includes(prefer)) ?? ids.find(x => x === 'end') ?? ids[0]]);
} return st; };
for (const [name, on, extra = [], x = {}] of DISCARD) {
  const go = (oppP, more = {}) => { const k = inst2(name); return [board({ hand: [k, ...extra.map(en)] }, oppP, { ...x, ...more }), k]; };
  T_NEW(`5a-${name}`, `${name}：對手只剩免疫的目標 ⇒ 可以用、丟不掉`, () => {
    const im = wail(on()); const [st0, k] = go({ bench: [im] }); assert.equal(canPlay(st0, k) && glow(st0, k), true);
    const st = resolveAll(playHeads(st0, k), im.iid);
    assert.equal(stuff(find(st, im.iid)), 1, '身上的東西還在'); assert.ok(st.players[0].discard.some(c => c.iid === k.iid)); assert.match(logs(st), /不受對手(物品卡|支援者卡)的效果影響/);
  });
  if (name !== '百萬噸吹風機') T_NEW(`5b-${name}`, `${name}：免疫與普通都有 ⇒ 都可以選；選免疫丟不掉、選普通照常；AI 選普通`, () => {
    const im = wail(on()), ok = inst(WATER, on()); const [st0, k] = go({ bench: [im, ok] }); const st = playHeads(st0, k);
    const ids = st.pendingSelection.params.options?.map(o => o.id) ?? st.pendingSelection.params.validIids;
    assert.ok(ids.some(i => i.includes(im.iid)) && ids.some(i => i.includes(ok.iid)));
    assert.ok(st.pendingSelection.params.immuneIids.every(i => i.includes(im.iid)) && st.pendingSelection.params.immuneIids.length === 1);
    if (st.pendingSelection.params.options) assert.match(st.pendingSelection.params.options.find(o => o.id.includes(im.iid)).text, /🛡 不受影響/);
    assert.equal(stuff(find(resolveAll(st, im.iid), im.iid)), 1); assert.equal(stuff(find(resolveAll(st, ok.iid), ok.iid)), 0);
    assert.ok(M.getAIAction(st, pool).selectedIids[0].includes(ok.iid));
  });
  T_CTRL(`5c-${name}`, `${name}：完全沒有目標 ⇒ 不能用`, () => { const [st, k] = go({ bench: [inst(WATER)] }); assert.equal(canPlay(st, k), false); assert.equal(play(st, k), st); });
  (name === '道具拆除器' ? T_NEW : T_CTRL)(`5d-${name}`, `${name}：AI 不會對只剩免疫目標的對手白打`, () => { const [st, k] = go({ bench: [wail(on())] }); assert.notEqual(M.getAIAction(st, pool)?.iid, k.iid); });
  T_CTRL(`5e-${name}`, `${name}：普通目標照常丟掉（悠哉尾草棒＝放回手牌）`, () => { const ok = inst(WATER, on()); const [st, k] = go({ bench: [ok] }); assert.equal(stuff(find(resolveAll(playHeads(st, k), ok.iid), ok.iid)), 0); });
}
T_CTRL('5f', '粉碎之錘：只剩免疫目標時照樣擲幣（反面＝無效）', () => {
  const im = wail({ energyAttached: [en('W')] }), k = inst2('粉碎之錘'), st = board({ hand: [k] }, { bench: [im] });
  if (M !== engines.head) return;   // BASE 打不出來，由 5a 覆蓋
  const rs = [0.01, 0.99].map(r => withRandom([r], () => play(st, k))); assert.equal(rs.filter(s => s.pendingSelection).length, 1); assert.ok(rs.every(s => /粉碎之錘/.test(logs(s))));
});
T_CTRL('5g', '高溫燃燒器：場上有競技場時，免疫的目標以外還可以選競技場', () => {
  const im = wail({ toolAttached: tool() }), k = inst2('高溫燃燒器');
  let st = play(board({ hand: [k, en('F')] }, { bench: [im] }, { activeStadium: inst2('零之大空洞'), activeStadiumOwnerIdx: 1 }), k);
  st = res(st, ['stadium']); assert.equal(st.activeStadium ?? null, null);
});
T_CTRL('5h', '卡面掃描：「選擇…對手…寶可夢（身上的…）」的物品／支援者全部在已核對清單', () => {
  const RE = /選擇[^。]*對手的[^。]*寶可夢[^。]*(?:互換|丟棄|放回)|雙方的場上寶可夢身上附加的「寶可夢道具」|從對手的場上寶可夢身上附加的|將對手的所有寶可夢身上附加的|選擇1隻對手的寶可夢/;
  const KNOWN = new Set([...GUST, ...DISCARD.map(d => d[0]), '火箭隊的坂木']); const got = new Set();
  for (const c of STD) if (c.supertype === 'Trainer' && ['Item', 'Supporter'].includes(c.subtype) && RE.test(T(c.rulesText))) got.add(c.name);
  assert.deepEqual([...got].sort(), [...KNOWN].sort());
});

// ═════════════════════════════ 6 坂木 ═════════════════════════════
const RK = () => inst(STD.find(c => c.supertype === 'Pokemon' && c.name.startsWith('火箭隊的') && c.stage === 'Basic' && !(c.abilities ?? []).length));
T_NEW('6a', '坂木：對手沒有備戰 ⇒ 可以用，只換自己的', () => {
  const k = inst2('火箭隊的坂木'), a = RK(), b = RK(); let st = board({ hand: [k], active: a, bench: [b] }, { bench: [] });
  assert.equal(canPlay(st, k) && glow(st, k), true); const opp = st.players[1].active.iid;
  st = res(play(st, k), [b.iid]); assert.equal(st.players[0].active.iid, b.iid); assert.equal(st.players[1].active.iid, opp); assert.equal(st.pendingSelection ?? null, null);
});
T_NEW('6b', '坂木：對手備戰免疫的可以選 ⇒ 自己換、對手不換', () => {
  const k = inst2('火箭隊的坂木'), b = RK(), im = wail(); let st = res(play(board({ hand: [k], active: RK(), bench: [b] }, { bench: [im, inst(WATER)] }), k), [b.iid]);
  assert.deepEqual(st.pendingSelection.params.immuneIids, [im.iid]); const opp = st.players[1].active.iid; st = res(st, [im.iid]);
  assert.equal(st.players[0].active.iid, b.iid); assert.equal(st.players[1].active.iid, opp);
});
T_CTRL('6c', '坂木：自己備戰沒有火箭隊的寶可夢 ⇒ 不能用', () => { const k = inst2('火箭隊的坂木'), st = board({ hand: [k], active: RK(), bench: [inst(WATER)] }); assert.equal(canPlay(st, k), false); });

T_NEW('6d', '暗黑鈴：對手的「緊張感／融合為雪」⇒ 可以用、不混亂；自己的照樣混亂', () => {
  const k = inst2('暗黑鈴'); const st0 = board({ hand: [k], active: wail() }, { active: wail(), bench: [inst(WATER)] }); assert.equal(canPlay(st0, k), true);
  const st = play(st0, k); assert.deepEqual([0, 1].map(i => st.players[i].active.status ?? null), ['confused', null]);
});
T_CTRL('6e', '暗黑鈴：對手沒有免疫 ⇒ 雙方都混亂', () => { const k = inst2('暗黑鈴'), st = play(board({ hand: [k], active: inst(WATER) }, { active: inst(WATER), bench: [inst(WATER)] }), k); assert.deepEqual([0, 1].map(i => st.players[i].active.status ?? null), ['confused', 'confused']); });

// ═════════════════════════════ 7 選最多 N 張 ═════════════════════════════
const skipOK = p => M.selectionAllowsSkip({ type: p.type, actorIdx: p.actorIdx, sourcePlayerIdx: p.sourcePlayerIdx, effectKey: p.effectKey, minCount: p.minCount, allowSkipZero: p.params?.allowSkipZero === true });
T_NEW('7a', '金色火焰：可以選 0（有【不選】），能量留在手牌', () => {
  const k = inst2('阿響的鳳王ex', '金色火焰'), b = inst2('阿響的鳳王ex'), e = en('F'); let st = useAbility(board({ active: k, bench: [b], hand: [e] }), k, '金色火焰');
  assert.equal(skipOK(st.pendingSelection), true); st = res(st, []); assert.equal(st.pendingSelection ?? null, null); assert.equal(st.players[0].hand.length, 1);
});
const retreat = hand => { const k = inst2('鋼炮臂蝦', '返回重載', { energyAttached: [en('W'), en('W'), en('W'), en('W')] }), b = inst(WATER);
  let st = act(board({ active: k, bench: [b], hand }), { type: 'RETREAT', benchIid: b.iid, newActiveIid: b.iid });
  if (st.pendingSelection?.effectKey === 'retreat-energy-discard') st = res(st, k.energyAttached.slice(0, st.pendingSelection.minCount).map(e => e.iid)); return [st, k]; };
T_NEW('7b', '返回重載：可以選 0', () => {
  let [st] = retreat([en('W')]); assert.equal(st.pendingSelection?.effectKey, 'resolve-retreat-to-bench-ability-prompt'); st = res(st, ['yes']);
  assert.equal(skipOK(st.pendingSelection), true); st = res(st, []); assert.equal(st.pendingSelection ?? null, null); assert.equal(st.players[0].hand.length, 1);
});
T_NEW('7c', '返回重載：手牌沒有基本【水】能量 ⇒ 不詢問', () => { const [st] = retreat([en('F')]); assert.equal(st.pendingSelection ?? null, null); });
T_CTRL('7d', '金色火焰：手牌沒有基本【火】能量 ⇒ 不能發動', () => { const k = inst2('阿響的鳳王ex', '金色火焰'); assert.equal(canUse(board({ active: k, bench: [inst2('阿響的鳳王ex')], hand: [en('W')] }), k, '金色火焰'), false); });
T_CTRL('7e', '沙儷：手牌沒有寶可夢卡 ⇒ 不亮黃框、打出沒有作用', () => { const k = inst2('沙儷'), st = board({ hand: [k, en('W')] }); assert.equal(canPlay(st, k) || glow(st, k), false); assert.equal(play(st, k), st); });
T_NEW('7f', '沙儷：至少要選 1 張（沒有【不選】、送空的退回）', () => {
  const k = inst2('沙儷'), w = inst(WATER); const st = play(board({ hand: [k, w] }), k); assert.equal(st.pendingSelection.minCount, 1); assert.equal(skipOK(st.pendingSelection), false);
  assert.ok(res(st, []).pendingSelection?.effectKey === 'sari-return-then-search'); assert.equal(res(st, [w.iid]).pendingSelection?.effectKey, 'sari-search');
});
T_CTRL('7g', '卡面掃描：從自己手牌選「最多 N 張」的特性與支援者只有這幾張（新卡要先確認能不能選 0）', () => {
  const got = new Set(); const RE = /從自己的手牌(?:選擇|將)[^。]*最多/;
  for (const c of STD) { for (const a of c.abilities ?? []) if (RE.test(T(a.effect))) got.add(a.name); if (c.supertype === 'Trainer' && RE.test(T(c.rulesText))) got.add(c.name); }
  assert.deepEqual([...got].sort(), ['金色火焰', '返回重載', '經驗法則', '拍檔提升', '火焰蹈舞', '沙儷', '沐淨'].sort());
});

// ═════════════════════════════ 執行 ═════════════════════════════
const engines = { head: await loadEngine(ROOT) };
const runAll = (eng, list = checks) => { M = eng; const red = new Map(); for (const c of list) { try { c.run(); } catch (e) { red.set(c.id, String(e?.message ?? e).split('\n')[0]); } } return red; };
let fail = 0;
const headRed = runAll(engines.head);
for (const c of checks) { const r = headRed.get(c.id); if (r) { fail++; console.log(`❌ ${c.id} ${c.name}\n     ${r}`); } }
console.log(`本版：${checks.length - headRed.size}/${checks.length} 綠`);

if (hasBaseCommit(ROOT, BASE_SHA)) {
  const B = join(TMP, 'base'); const { mkdirSync } = await import('node:fs'); mkdirSync(B);
  extractBaseArchive(ROOT, BASE_SHA, ['src'], B);
  engines.base = await loadEngine(B); const baseRed = runAll(engines.base);
  for (const c of checks) {
    if (c.kind === 'new' && !baseRed.has(c.id)) { fail++; console.log(`❌ HEAD-FAIL ${c.id} 在 BASE 也綠（沒有證明力）：${c.name}`); }
    if (c.kind === 'ctrl' && baseRed.has(c.id)) { fail++; console.log(`❌ 對照組 ${c.id} 在 BASE 是紅的：${c.name}\n     ${baseRed.get(c.id)}`); }
  }
  console.log(`BASE v6.769：new ${checks.filter(c => c.kind === 'new' && baseRed.has(c.id)).length}/${checks.filter(c => c.kind === 'new').length} 紅、對照組 ${checks.filter(c => c.kind === 'ctrl' && !baseRed.has(c.id)).length}/${checks.filter(c => c.kind === 'ctrl').length} 綠`);
} else shallowSkip('test-v6771-c 的 HEAD-FAIL', '沒有 BASE commit');

const G = 'src/lib/game/', SW = G + 'effects/swap-immune.ts';
const MUTS = [   // expect＝這些條目至少要有一條翻紅
  { name: '出口不觸發特殊能量', file: G + 'effects/cards/v3000_g3_wave2.ts', from: '  state = fireSpecialEnergyOnHandAttach(state, attacherIdx, targetIid, pool, n);', to: '  ', expect: ['1a', '1b', '1f', '1g', '1j'] },
  { name: '能量躍遷不走出口', file: G + 'effects/cards/m7_wave3.ts', from: 'dIdx, tIid, pool, 1);', to: 'dIdx, "x", pool, 1);', expect: ['1a', '1b', '1c', '1d'] },
  { name: '幸福禮物捷徑漏張數', file: G + 'effects/cards/v2380_j_attacks_batch.ts', from: 'target.iid, pool, allIids.length)', to: 'target.iid, pool, 1)', expect: ['1h'] },
  { name: '按鈕不問牌庫', file: G + 'engine.ts', from: '      if (!abilityDeckUsable(state, state.activePlayerIndex as 0 | 1, ab.name)) return;', to: '', expect: ['2-重步跳躍', '2-月光循環', '2-滿手牌', '2-勸誘亮光', '2-掃描'] },
  { name: '詢問不問牌庫', file: G + 'effects.ts', from: '    if (!abilityDeckUsable(state, aIdx, ab.name)) continue;', to: '', expect: ['2-詢問'] },
  { name: '滿手牌差一', file: G + 'usable-gates.ts', from: 'c.hand - need.handCost < need.fillTo', to: 'c.hand - need.handCost <= need.fillTo', expect: ['2-滿手牌'] },
  { name: '訓練家不問牌庫', file: G + 'effects/_shared.ts', from: '  if (!trainerDeckUsable(state, actorIdx, cardName)) return false;', to: '', expect: ['3-高級球', '3-艾莉絲的鬥志', '3-莉莉艾', '3-裁判', '3-掃描'] },
  { name: '競技場不問牌庫', file: G + 'engine.ts', from: 'if (!stadiumDeckUsable(state, aIdx, stadiumCard.name)) {', to: 'if (false) {', expect: ['3-密阿雷市', '3-壯偉碩木'] },
  { name: '免疫的不列候選', file: SW, from: 'validIids: all.map(pk => pk.iid),', to: 'validIids: all.filter(pk => !immuneToOppTrainerKind(st, idx, pk, pool, spec.kind, src)).map(pk => pk.iid),', expect: ['4a-老大的指令', '4b-頂尖捕捉器', '5a-改造之錘', '5a-可怕的哥哥'] },
  { name: '選到免疫的照樣生效', file: SW, from: "if (!Array.isArray(immune) || pick == null || !immune.includes(pick)) return null;", to: 'return null;', expect: ['4a-老大的指令', '4a-頂尖捕捉器', '4a-琉琪亞的展示', '5a-改造之錘', '5a-粉碎之錘', '5a-鏽蝕組手下', '6b'] },
  { name: 'AI 白打', file: SW, from: 'return t.validIids.every(i => t.immuneIids.includes(i));', to: 'return false;', expect: ['5d-改造之錘', '5d-可怕的哥哥'] },
  { name: '坂木又要求對手備戰', file: G + 'effects.ts', from: '  return activeIsRocket && benchHasRocket;', to: '  return activeIsRocket && benchHasRocket && st.players[1 - idx].bench.length > 0;', expect: ['6a'] },
  { name: '沙儷可以選 0', file: G + 'effects/cards/v172_hij_batch.ts', from: 'minCount: 1, maxCount: Math.min(2, handPokeIids.length)', to: 'minCount: 0, maxCount: Math.min(2, handPokeIids.length)', expect: ['7f'] },
];
for (const m of MUTS) {
  const red = runAll(engines[m.name] = await loadEngine(ROOT, m), checks.filter(c => m.expect.includes(c.id)).map(c => c));
  const miss = m.expect.filter(id => !red.has(id) && !id.endsWith('掃描'));
  if (miss.length) { fail++; console.log(`❌ 突變存活「${m.name}」：${miss.join('、')} 沒有翻紅`); }
}
console.log(`突變 ${MUTS.length} 個`);
if (fail) { console.log(`\n❌ ${fail} 項不通過`); process.exit(1); }
console.log('✅ v6.771 C 組守衛全數通過');
