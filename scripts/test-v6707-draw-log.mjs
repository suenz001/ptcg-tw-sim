import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { loadLivePool } from './lib/ai-sim-harness.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = 'ec7fb554e9868a3439c837d3589952ccdc0abbc2';
const useBase = process.argv.includes('--src-base');
const mutation = process.argv.find(arg => arg.startsWith('--mutate='))?.slice(9);
const game = 'src/lib/game/';
const v168 = game + 'effects/cards/v168_supporters.ts';
const shared = game + 'effects/_shared.ts';
const paths = [
  v168, shared, game + 'effects.ts', game + 'engine.ts',
  ...['draw_supporters', 'stadiums', 'v2306_meta_pokemon', 'v2930_high_use_abilities',
    'v172_hij_batch', 'm5_preview', 'items_misc', 'maroon_dragon_deck',
    'v2353_j_mark_batch', 'v2660_i_wave16_misc9'].map(name => game + 'effects/cards/' + name + '.ts'),
];
const mutations = {
  preDraw: [v168, 'if (first.players[idx].hand.length < 10)', 'if (st.players[idx].hand.length < 10)'],
  threshold: [v168, 'if (first.players[idx].hand.length < 10)', 'if (first.players[idx].hand.length <= 10)'],
  bonusLog: [v168, 'return drawCards(first, idx, 2, n => n > 0', 'return drawCards(first, idx, 2, n => false'],
  bonusDraw: [v168, 'return drawCards(first, idx, 2, n => n > 0', 'return drawCards(first, idx, 1, n => n > 0'],
  plannedCount: [shared, 'formatLog(next.players[idx].hand.length - state.players[idx].hand.length)', 'formatLog(count)'],
  noLog: [shared, 'return message === null ? next : addLog(next, message, idx);', 'return next;'],
  wrongSide: [shared, 'addLog(next, message, idx);', 'addLog(next, message, (1 - idx) as 0 | 1);'],
};
if (useBase && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6707 抽牌紀錄舊版反證', '需要 v6.706 Git 物件');
  process.exit(0);
}
if (mutation) assert.ok(!useBase && Object.hasOwn(mutations, mutation), '未知突變');

const sourceByPath = new Map();
for (const path of paths) {
  if (useBase) {
    const blob = readBaseBlob(ROOT, BASE, path);
    assert.ok(blob.ok, path);
    sourceByPath.set(path, blob.out);
  } else if (mutation && path === mutations[mutation][0]) {
    const [, from, to] = mutations[mutation];
    const text = readFileSync(join(ROOT, path), 'utf8');
    assert.equal(text.split(from).length, 2, '突變錨點須唯一');
    sourceByPath.set(path, text.replace(from, to));
  }
}
const result = await build({
  stdin: {
    resolveDir: ROOT,
    loader: 'ts',
    contents: "export { applyAction } from './src/lib/game/engine';\n"
      + "export { drawCards, RESOLVERS } from './src/lib/game/effects/_shared';",
  },
  bundle: true, format: 'esm', platform: 'node', target: 'node20',
  tsconfigRaw: {}, write: false, logLevel: 'error',
  alias: { '$lib': join(ROOT, 'src/lib') },
  plugins: [{
    name: 'draw-log-source',
    setup(b) {
      b.onResolve({ filter: /^\$app\/paths$/ }, () => ({ path: 'app-paths', namespace: 'app-paths' }));
      b.onLoad({ filter: /.*/, namespace: 'app-paths' }, () => ({ contents: 'export const base="";export const assets="";' }));
      b.onLoad({ filter: /\.ts$/ }, args => {
        const contents = sourceByPath.get(relative(ROOT, args.path).replaceAll('\\', '/'));
        return contents === undefined ? null : { contents, loader: 'ts' };
      });
    },
  }],
});
const { applyAction, drawCards, RESOLVERS } = await import(
  'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0].text).toString('base64')
);

const pool = loadLivePool(ROOT);
function card(name, predicate = () => true) {
  const match = [...pool.values()].find(c => c.name === name && ['H', 'I', 'J'].includes(c.regulationMark) && predicate(c));
  assert.ok(match, name);
  return match;
}
let nextId = 0;
const inst = c => ({ cardId: String(c.id), iid: 'draw-case-' + ++nextId, damage: 0, energyAttached: [] });
const ordinary = card('尾立', c => !c.abilities?.length);
const secret = card('鬼斯', c => !c.abilities?.length);
const psychic = card('基本【超】能量');
const fire = card('基本【火】能量');
const copies = (c, n) => Array.from({ length: n }, () => inst(c));
const side = (name, extra = {}) => ({
  name, hand: [], deck: copies(secret, 12), discard: [], active: inst(ordinary),
  prizes: copies(ordinary, 6), bench: [], ...extra,
});
const state = (p = {}, q = {}, extra = {}) => ({
  phase: 'playing', turn: 4, turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0,
  isFirstTurn: false, setupDone: [true, true], pendingPrizes: [0, 0], pendingSelection: null, log: [],
  players: [side('甲方', p), side('乙方', q)], ...extra,
});
function play(name, p, q, extra) {
  const trainer = inst(card(name));
  const start = state({ ...p, hand: [trainer, ...(p?.hand ?? [])] }, q, extra);
  const end = applyAction(start, { type: 'PLAY_TRAINER', iid: trainer.iid }, pool);
  assert.ok(end.players[0].discard.some(c => c.iid === trainer.iid), name + ' 必須確實打出');
  return { start, end };
}
function resolve(st, iids, idx = 0) {
  assert.equal(st.pendingSelection?.actorIdx, idx, '選擇視窗及行動方');
  return applyAction(st, { type: 'RESOLVE_SELECTION', selectedIids: iids,
    actorIdx: idx, senderIdx: idx, pendingToken: st.pendingSelection.token }, pool);
}
const entries = (s, name) => s.log.filter(row => row.message.startsWith(name + '：'));
const counts = (s, name) => entries(s, name).flatMap(row => {
  const m = row.message.match(/抽 (\d+) 張/);
  return m ? [Number(m[1])] : [];
});
const log = (s, name) => entries(s, name).map(row => row.message).join('\n');

let fails = 0, passes = 0;
function check(name, fn) {
  try { fn(); passes++; console.log('PASS', name); }
  catch (err) { fails++; console.error('FAIL', name, '\n ', err.message); }
}
for (const [label, hand, deck, actual, logCounts] of [
  ['H1 第一段抽到剛好 10 張，紀錄分兩段', 8, 9, 4, [2, 2]],
  ['H2 第一段抽完 9 張，沒有追加', 7, 9, 2, [2]],
  ['H3 追加只能抽 1 張', 8, 3, 3, [2, 1]],
  ['H4 達門檻但牌庫已空', 8, 2, 2, [2]],
  ['H5 第一段只能抽 1 張，仍未達門檻', 8, 1, 1, [1]],
  ['H6 初始手牌已超過門檻，仍只追加一次', 11, 8, 4, [2, 2]],
]) {
  check(label, () => {
    const ordered = copies(secret, deck);
    const { start, end } = play('毅萬與馥好', { hand: copies(ordinary, hand), deck: ordered });
    assert.deepEqual(end.players[0].hand.slice(hand).map(c => c.iid), ordered.slice(0, actual).map(c => c.iid));
    assert.deepEqual(end.players[0].deck.map(c => c.iid), ordered.slice(actual).map(c => c.iid));
    assert.equal(start.players[0].deck.length, deck);
    assert.deepEqual(counts(end, '毅萬與馥好'), logCounts);
    if (label.startsWith('H4')) assert.match(log(end, '毅萬與馥好'), /牌庫已空，未追加抽牌/);
    if (actual > 2) assert.match(log(end, '毅萬與馥好'), /追加抽/);
    assert.ok(entries(end, '毅萬與馥好').every(row => row.playerIndex === 0 && !row.privateMessage));
    assert.ok(!log(end, '毅萬與馥好').includes(secret.name), '不能公開抽到哪張卡');
  });
}
check('H7 牌庫空不能打出，維持原手牌及支援者資格', () => {
  const t = inst(card('毅萬與馥好'));
  const start = state({ hand: [t, ...copies(ordinary, 10)], deck: [], supporterPlayedThisTurn: false });
  const end = applyAction(start, { type: 'PLAY_TRAINER', iid: t.iid }, pool);
  assert.equal(end.players[0].hand.length, 11);
  assert.equal(end.players[0].discard.length, 0);
  assert.equal(end.players[0].supporterPlayedThisTurn, false);
  assert.deepEqual(counts(end, '毅萬與馥好'), []);
});
for (const [label, prizes, deck, actual] of [['I1 獎賞 3 張、牌庫剩 3 張', 3, 3, 3], ['I2 獎賞 4 張', 4, 8, 2]]) {
  check(label, () => {
    const { end } = play('主持人的帶動', { deck: copies(secret, deck) }, { prizes: copies(ordinary, prizes) });
    assert.equal(end.players[0].hand.length, actual);
    assert.deepEqual(counts(end, '主持人的帶動'), [actual]);
  });
}
check('S1 衝浪手直接換位後，紀錄實抽 1 張及手牌 1 張', () => {
  const bench = inst(ordinary);
  let { end } = play('衝浪手', { bench: [bench], deck: copies(secret, 1) });
  end = resolve(end, [bench.iid]);
  assert.equal(end.players[0].active.iid, bench.iid);
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '衝浪手'), [1]);
  assert.match(log(end, '衝浪手'), /手牌 1 張/);
});
check('S2 衝浪手特殊換位先抽分支與一般分支張數相同', () => {
  const formerActive = inst(card('海豚俠', c => c.abilities?.some(a => a.name === '全能變身')));
  const bench = inst(ordinary);
  let { end } = play('衝浪手', { active: formerActive, bench: [bench], deck: copies(secret, 1) });
  end = resolve(end, [bench.iid]);
  assert.equal(end.pendingSelection?.effectKey, 'surfer-order');
  end = resolve(end, ['draw-first']);
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '衝浪手'), [1]);
  assert.match(log(end, '衝浪手'), /手牌 1 張/);
});
check('S3 衝浪手特性失效的備援也記錄實抽', () => {
  const st = state({ deck: copies(secret, 1) });
  const end = RESOLVERS.get('surfer-order')(st, 0, ['ability-first'], { demotedIid: '已離場' }, pool);
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '衝浪手'), [1]);
});
check('A1 艾莉絲的鬥志完成丟棄後才寫抽牌', () => {
  const discard = inst(ordinary);
  let { end } = play('艾莉絲的鬥志', { hand: [discard], deck: copies(secret, 2) });
  assert.deepEqual(counts(end, '艾莉絲的鬥志'), []);
  end = resolve(end, [discard.iid]);
  assert.ok(end.players[0].discard.includes(discard));
  assert.equal(end.players[0].hand.length, 2);
  assert.deepEqual(counts(end, '艾莉絲的鬥志'), [2]);
});
check('A2 海岱保留牌庫底指定順序與私密紀錄，另寫實抽', () => {
  const hand = copies(ordinary, 2);
  let { end } = play('海岱', { hand, deck: [] });
  const pendingLogCount = end.log.length;
  end = resolve(end, [hand[1].iid, hand[0].iid]);
  assert.deepEqual(end.players[0].hand.map(c => c.iid), [hand[1].iid, hand[0].iid]);
  const privateEntry = entries(end, '海岱').find(row => row.privateMessage);
  assert.match(privateEntry?.privateMessage ?? '', /尾立/);
  assert.ok(!privateEntry.message.includes('尾立'));
  assert.deepEqual(counts({ log: end.log.slice(pendingLogCount) }, '海岱'), [2]);
});
check('A3 神秘花園付代價後才寫抽牌', () => {
  const energy = inst(psychic);
  const poke = card('拉魯拉絲', c => c.pokemonType === 'Psychic');
  const start = state({ active: inst(poke), bench: [inst(poke)], hand: [energy], deck: copies(secret, 1) },
    {}, { activeStadium: inst(card('神秘花園')) });
  let end = applyAction(start, { type: 'USE_STADIUM' }, pool);
  assert.deepEqual(counts(end, '神秘花園'), []);
  end = resolve(end, [energy.iid]);
  assert.ok(end.players[0].discard.some(c => c.iid === energy.iid));
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '神秘花園'), [1]);
});
for (const name of ['紫竽', '莉莉艾的決意', '野餐女孩', '朵拉塞娜', '火箭隊的雅典娜']) {
  check('C1 牌庫不足仍按實際張數記錄 ' + name, () => {
    const { end } = play(name, { deck: copies(secret, 1) }, { prizes: copies(ordinary, 3) });
    assert.equal(end.players[0].hand.length, 1);
    assert.deepEqual(counts(end, name), [1]);
  });
}
check('C2 沐淨選擇卡片後記錄實抽，維持公開棄牌卡名', () => {
  const discard = inst(ordinary);
  let { end } = play('沐淨', { deck: copies(secret, 2), hand: [discard] });
  end = resolve(end, [discard.iid]);
  assert.ok(end.players[0].discard.some(c => c.iid === discard.iid));
  assert.equal(end.players[0].hand.length, 2);
  assert.deepEqual(counts(end, '沐淨'), [2]);
  assert.match(log(end, '沐淨'), /尾立/);
});
check('C3 松葉的信心由實抽量紀錄，保留棄牌步驟', () => {
  const discard = inst(ordinary);
  let { end } = play('松葉的信心', { deck: copies(secret, 1), hand: [discard] }, { bench: copies(ordinary, 3) });
  end = resolve(end, [discard.iid]);
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '松葉的信心'), [1]);
});
check('C4 雙方洗回重抽各自紀錄實抽與玩家歸屬', () => {
  const { end } = play('不公印章', { deck: copies(secret, 1) }, { deck: copies(secret, 1) },
    { oppAttackKOdMeInLastOppTurn: [1, 0] });
  assert.deepEqual(end.players.map(p => p.hand.length), [1, 1]);
  const rows = entries(end, '不公印章').filter(row => /抽 \d+ 張/.test(row.message));
  assert.deepEqual(rows.map(row => row.playerIndex), [0, 1]);
  assert.deepEqual(counts(end, '不公印章'), [1, 1]);
});
check('C5 瑪琪艾兒保留私有卡名，追加紀錄只寫實抽張數', () => {
  const { end } = play('瑪琪艾兒', { deck: copies(secret, 1) }, { hand: copies(ordinary, 3) });
  assert.equal(end.players[0].hand.length, 1);
  const rows = entries(end, '瑪琪艾兒');
  assert.match(rows.find(row => row.privateMessage)?.privateMessage ?? '', /尾立/);
  assert.ok(rows.every(row => !row.message.includes('尾立') && !row.message.includes('鬼斯')));
  assert.deepEqual(counts(end, '瑪琪艾兒'), [1]);
});
check('C6 閃焰魔法實抽 1 張，保留丟棄能量', () => {
  const fox = card('妖火紅狐', c => c.abilities?.some(a => a.name === '閃焰魔法'));
  const ember = inst(fire);
  const active = inst(fox);
  const st = state({ active, hand: [ember], deck: copies(secret, 1) });
  let end = applyAction(st, { type: 'USE_ABILITY', iid: active.iid, abilityIndex: 0, actorIdx: 0 }, pool);
  end = resolve(end, [ember.iid]);
  assert.equal(end.players[0].hand.length, 1);
  assert.ok(end.players[0].discard.some(c => c.iid === ember.iid));
  assert.deepEqual(counts(end, '閃焰魔法'), [1]);
});
check('C7 未指定格式的中央抽牌維持靜默，也沒有新增揭露', () => {
  const start = state({ deck: copies(secret, 2) });
  const end = drawCards(start, 0, 4);
  assert.equal(end.players[0].hand.length, 2);
  assert.equal(end.players[0].deck.length, 0);
  assert.equal(start.players[0].deck.length, 2);
  assert.equal(end.log.length, 0);
});


check('C8 快節奏保留牌庫底放回，回報短牌庫實抽', () => {
  const dance = card('狂歡浪舞鴨', c => c.abilities?.some(a => a.name === '快節奏'));
  const active = inst(dance);
  const chosen = inst(ordinary);
  const top = inst(secret);
  let end = applyAction(state({ active, hand: [chosen], deck: [top] }),
    { type: 'USE_ABILITY', iid: active.iid, abilityIndex: 0, actorIdx: 0 }, pool);
  end = resolve(end, [chosen.iid]);
  assert.deepEqual(end.players[0].hand.map(c => c.iid), [top.iid, chosen.iid]);
  assert.deepEqual(counts(end, '快節奏'), [2]);
});
check('C9 捷朵按實抽量記錄，保留超級進化數量', () => {
  const mega = card('超級路卡利歐ex');
  const { end } = play('捷朵', { deck: copies(secret, 1) }, { active: inst(mega), bench: [inst(mega)] });
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '捷朵'), [1]);
  assert.match(log(end, '捷朵'), /有 2 隻/);
});
check('C10 阿波羅洗回後兩方實抽量與玩家歸屬', () => {
  const name = '火箭隊的阿波羅';
  const { end } = play(name, { deck: copies(secret, 2) }, { deck: copies(secret, 1) },
    { oppAttackKOdMyRocketInLastOppTurn: [1, 0] });
  assert.deepEqual(end.players.map(p => p.hand.length), [2, 1]);
  assert.deepEqual(entries(end, name).filter(row => /抽 \d+ 張/.test(row.message)).map(row => row.playerIndex), [0, 1]);
  assert.deepEqual(counts(end, name), [2, 1]);
});
check('C11 馬志士的交易遭拒，抽牌歸屬於提案方', () => {
  let { end } = play('馬志士的交易', { deck: copies(secret, 1) });
  end = resolve(end, ['no'], 1);
  assert.equal(end.players[0].hand.length, 1);
  assert.equal(end.players[1].hand.length, 0);
  assert.deepEqual(counts(end, '馬志士的交易'), [1]);
  assert.equal(entries(end, '馬志士的交易').find(row => /抽 1 張/.test(row.message)).playerIndex, 0);
});
for (const correct of [false, true]) {
  check('C12 泰姆依答題結果記錄正確抽牌方：' + correct, () => {
    const picked = inst(ordinary);
    let { end } = play('泰姆', { hand: [picked], deck: copies(secret, 1) }, { deck: copies(secret, 1) });
    end = resolve(end, [picked.iid]);
    end = resolve(end, [String(ordinary.hp + (correct ? 0 : 10))], 1);
    assert.deepEqual(end.players.map(p => p.hand.length), correct ? [1, 1] : [2, 0]);
    assert.deepEqual(counts(end, '泰姆'), [1]);
    assert.equal(entries(end, '泰姆').find(row => /抽 1 張/.test(row.message)).playerIndex, correct ? 1 : 0);
  });
}
check('C13 琵魯空手直接抽及選擇後抽，牌庫不足依實抽量', () => {
  const { end } = play('琵魯', { deck: copies(secret, 1) });
  assert.deepEqual(counts(end, '琵魯'), [1]);
  const chosen = inst(ordinary);
  const open = play('琵魯', { hand: [chosen], deck: copies(secret, 1) }).end;
  const resolved = resolve(open, [chosen.iid]);
  assert.deepEqual(counts(resolved, '琵魯'), [1]);
  assert.equal(resolved.players[0].hand.length, 1);
});
check('S4 衝浪手先處理全能變身，確認選擇後才寫實抽', () => {
  const formerActive = inst(card('海豚俠', c => c.abilities?.some(a => a.name === '全能變身')));
  const bench = inst(ordinary);
  const palafin = inst(card('海豚俠ex'));
  let { end } = play('衝浪手', { active: formerActive, bench: [bench], deck: [palafin, inst(secret)] });
  end = resolve(end, [bench.iid]);
  end = resolve(end, ['ability-first']);
  assert.equal(end.pendingSelection?.effectKey, 'hugin-allmight-swap');
  assert.deepEqual(counts(end, '衝浪手'), []);
  end = resolve(end, []);
  assert.equal(end.players[0].hand.length, 2);
  assert.deepEqual(counts(end, '衝浪手'), [2]);
  assert.match(log(end, '衝浪手'), /手牌 2 張/);
});


check('S5 衝浪手可在牌庫空或手牌滿時換位，且維持無抽牌紀錄', () => {
  for (const [handCount, deckCount] of [[0, 0], [5, 3]]) {
    const bench = inst(ordinary);
    const p = { hand: copies(ordinary, handCount), deck: copies(secret, deckCount), bench: [bench] };
    const { end } = play('衝浪手', p);
    const done = resolve(end, [bench.iid]);
    assert.equal(done.players[0].active.iid, bench.iid);
    assert.deepEqual(done.players[0].deck, p.deck);
    assert.deepEqual(done.players[0].hand, p.hand);
    assert.deepEqual(counts(done, '衝浪手'), []);
  }
});
check('C14 特殊紅牌保留牌庫原有順序，對手實抽 2 張', () => {
  const top = inst(secret);
  const old = inst(ordinary);
  const { end } = play('特殊紅牌', {}, { hand: [old], deck: [top], prizes: copies(ordinary, 3) });
  assert.deepEqual(end.players[1].hand.map(c => c.iid), [top.iid, old.iid]);
  assert.deepEqual(counts(end, '特殊紅牌'), [2]);
  assert.equal(entries(end, '特殊紅牌').find(row => /抽 2 張/.test(row.message)).playerIndex, 1);
});
for (const [name, attack, energy, resultCounts] of [
  ['巨翅飛魚', '掀起波浪', '基本【水】能量', [1, 2]],
  ['滑滑小子', '挑毛病', '基本【惡】能量', [2]],
]) {
  check('C15 招式洗回結算的實抽張數 ' + attack, () => {
    const poke = card(name, c => c.attacks?.some(a => a.name === attack));
    const active = { ...inst(poke), energyAttached: [inst(card(energy))] };
    const base = state({ active, deck: copies(secret, 1) }, { deck: copies(secret, 2) });
    const out = applyAction(base, { type: 'ATTACK', attackIndex: poke.attacks.findIndex(a => a.name === attack) }, pool);
    assert.equal(out.players[0].hand.length, resultCounts.length === 2 ? 1 : 0);
    assert.equal(out.players[1].hand.length, 2);
    assert.deepEqual(counts(out, attack), resultCounts);
    assert.deepEqual(entries(out, attack).filter(row => /抽 \d+ 張/.test(row.message)).map(row => row.playerIndex),
      resultCounts.length === 2 ? [0, 1] : [1]);
  });
}


check('C16 覺醒戰鼓場上兩隻古代寶可夢，牌庫剩 1 張', () => {
  const ancient = card('故勒頓', c => c.tags?.includes('古代'));
  const { end } = play('覺醒戰鼓', { active: inst(ancient), bench: [inst(ancient)], deck: copies(secret, 1) });
  assert.equal(end.players[0].hand.length, 1);
  assert.deepEqual(counts(end, '覺醒戰鼓'), [1]);
  assert.match(log(end, '覺醒戰鼓'), /場上 2 隻/);
});
for (const [name, attack, energy, p1, p2] of [
  ['比克提尼', '啪噠啪噠', fire, 2, null],
  ['猛雷鼓ex', '濺射咆哮', fire, 1, null],
  ['魔牆人偶', '模仿', psychic, 2, null],
  ['戰舞郎', '旋轉抽出', fire, 2, null],
  ['花療環環', '花流浴', psychic, 1, 1],
]) {
  check('C17 招式實抽結算紀錄 ' + attack, () => {
    const poke = card(name, c => c.attacks?.some(a => a.name === attack));
    const active = { ...inst(poke), energyAttached: [inst(energy)] };
    const startHand = name === '花療環環' ? [] : [inst(ordinary)];
    const start = state({ active, hand: startHand, deck: [inst(secret)] }, { hand: copies(ordinary, 4), deck: [inst(secret)] });
    const out = applyAction(start, { type: 'ATTACK', attackIndex: poke.attacks.findIndex(a => a.name === attack) }, pool);
    assert.equal(out.players[0].hand.length, p1);
    assert.deepEqual(counts(out, attack), p2 === null ? [p1] : [p1, p2]);
    if (name === '猛雷鼓ex') assert.ok(out.players[0].discard.some(c => c.iid === startHand[0].iid));
    if (p2 !== null) assert.equal(out.players[1].hand.length, 5);
  });
}

console.log(passes + ' PASS / ' + fails + ' FAIL');
process.exitCode = fails ? 1 : 0;
