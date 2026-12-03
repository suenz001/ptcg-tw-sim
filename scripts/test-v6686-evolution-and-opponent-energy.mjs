// v6.686：手牌進化觸發順序／神奇糖果、H/I/J 同型的對手能量放回。
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '2f0b45d93f05960f9dffbe595d294ef79aafaa13';
const read = name => JSON.parse(readFileSync(join(ROOT, 'static/cards', name + '.json'), 'utf8'));
const pool = new Map(read('index').flatMap(({ code }) => read(code)).map(card => [String(card.id), card]));
const maintained = card => ['H', 'I', 'J'].includes(card.regulationMark);
const cards = [...pool.values()];
const named = name => cards.find(card => card.name === name && maintained(card));
const basic = type => cards.find(card => card.name === `基本【${type}】能量` && card.subtype === 'Basic');
const c = {
  hoot: pool.get('10971'), owl: pool.get('10972'), tera: pool.get('10430'), pulse: pool.get('12786'),
  sea: pool.get('19163'), sea1: pool.get('19162'), sea0: named('球球海獅'), candy: pool.get('14229'),
  phantump: pool.get('18513'), tree: named('朽木妖'),
  dog: pool.get('10941'), dog0: pool.get('10940'), wind: pool.get('9778'), cotton: pool.get('9777'),
  desert: pool.get('20191'), reverse: pool.get('9900'), thrust: pool.get('11204'), flush: pool.get('12098'),
  rocketHost: pool.get('14723'), rocket: pool.get('12848'), jet: pool.get('9770'), mist: named('薄霧能量'),
  cave: pool.get('19623'), ball: named('高級球'), grass: basic('草'), psychic: basic('超'),
  fighter: basic('鬥'), fire: basic('火'), water: basic('水'),
};
for (const [label, card] of Object.entries(c)) assert.ok(card, `卡池缺 ${label}`);
const orderKey = 'hand-evolution-trigger-order';
const promptKey = 'resolve-play-ability-prompt';
const moves = [
  [c.desert, '沙漠之風', [c.grass, c.fighter], 'deck'],
  [c.reverse, '反轉之風', [c.water, c.water, c.water], 'hand'],
  [c.thrust, '上搗角擊', [c.water, c.water, c.water], 'hand'],
  [c.flush, '付諸東流', [c.water, c.water, c.water], 'hand'],
];

async function load(root, mutant, legacyPage) {
  const temp = mkdtempSync(join(tmpdir(), 'v6686-engine-'));
  const stub = join(temp, 'stub.mjs');
  const out = join(temp, 'built.mjs');
  writeFileSync(stub, 'export const base=""; export const assets=""; export const browser=false;');
  let hits = 0;
  const mutate = source => {
    const [, from, to] = mutant;
    assert.equal(source.split(from).length, 2, '突變位置需恰好一處：' + from);
    hits++;
    return source.replace(from, to);
  };
  try {
    const path = join(root, 'src/routes/game/+page.svelte');
    let page = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
    const modern = page.includes('validateOpponentEnergyReturn');
    if (mutant?.[0] === 'page') page = mutate(page);
    const marker = '  const selectionValid = $derived.by(() => {';
    const start = page.indexOf(marker) + marker.length;
    const end = page.indexOf('\n  });', start);
    assert.ok(start > marker.length && end > start, '選擇有效性入口不存在');
    const legacyStart = legacyPage?.indexOf(marker) + marker.length;
    const legacyEnd = legacyPage?.indexOf('\n  });', legacyStart);
    if (legacyPage) assert.ok(legacyStart > marker.length && legacyEnd > legacyStart, '舊版選擇有效性入口不存在');
    const lib = join(root, 'src/lib').replace(/\\/g, '/');
    await build({
      stdin: { contents: `
        export { applyAction, createGame, getUsableAbilities } from '${lib}/game/engine';
        import { energyUnitCounter } from '${lib}/game/engine';
        import { energySelectionValid } from '${lib}/game/energy-selection';
        import { selectionConfirmFloor } from '${lib}/game/selection-ui';
        ${modern ? `import { validateOpponentEnergyReturn } from '${lib}/game/effects';` : ''}
        export { timeoutAction } from '${lib}/game/timeout-action';
        export function uiValid(game, pool, selectionItems, ids) {
          const pendingSelection = game.pendingSelection;
          const selectionPicked = new Set(ids), selGroups = null, akamatsuSameTypeBlocked = false;
          ${page.slice(start, end)}
        }
        ${legacyPage ? `export function legacyUiValid(game, pool, selectionItems, ids) {
          const pendingSelection = game.pendingSelection;
          const selectionPicked = new Set(ids), selGroups = null, akamatsuSameTypeBlocked = false;
          ${legacyPage.slice(legacyStart, legacyEnd)}
        }` : ''}
      `, resolveDir: root, loader: 'ts' },
      outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error',
      alias: { '$lib': lib, '$app/paths': stub, '$app/environment': stub }, nodePaths: [join(ROOT, 'node_modules')],
      plugins: mutant && mutant[0] !== 'page' ? [{
        name: 'guard-mutation',
        setup(context) {
          context.onLoad({ filter: /\.ts$/ }, ({ path }) => {
            if (!path.replace(/\\/g, '/').endsWith(mutant[0])) return;
            return { contents: mutate(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')), loader: 'ts' };
          });
        },
      }] : [],
    });
    if (mutant) assert.equal(hits, 1, '突變必須進入實際 bundle');
    return await import(pathToFileURL(out).href);
  } finally { rmSync(temp, { recursive: true, force: true }); }
}

function cases({ applyAction, createGame, getUsableAbilities, uiValid, legacyUiValid, timeoutAction }) {
  let serial = 0;
  const instance = (card, extra = {}) => ({ iid: `i${++serial}`, cardId: String(card.id), damage: 0, energyAttached: [], ...extra });
  const deck = { name: '守衛', entries: [{ cardId: String(c.hoot.id), count: 1 }] };
  const result = {};
  function board(a, d, more = {}) {
    const state = createGame(deck, deck, pool);
    const player = (n, extra) => ({ ...state.players[n], active: instance(c.hoot), bench: [instance(c.tera)], hand: [],
      deck: [instance(c.ball), instance(c.ball), instance(c.grass), instance(c.hoot)], discard: [],
      prizes: Array.from({ length: 6 }, () => instance(c.hoot)), ...extra });
    return { ...state, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0,
      turn: 5, isFirstTurn: false, setupDone: [true, true], pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0],
      pendingSelection: null, log: [], players: [player(0, a), player(1, d)], ...more };
  }
  const act = (state, action) => applyAction(state, action, pool);
  const key = state => state.pendingSelection?.effectKey;
  const logCount = (state, word) => state.log.filter(line => (line.message ?? line.text ?? '').includes(word)).length;
  const pick = (state, ...selectedIids) => act(state, { type: 'RESOLVE_SELECTION', selectedIids, pendingToken: state.pendingSelection?.token });
  const damage = state => state.players[0].active?.damage;
  function evolve(base, upgrade, dealt, withPulse = true, extra = {}) {
    const host = instance(base, { damage: dealt });
    const card = instance(upgrade);
    const before = board({ active: host, hand: [card] }, { active: instance(withPulse ? c.pulse : c.hoot) }, extra);
    const after = act(before, { type: 'EVOLVE', fromIid: host.iid, toIid: card.iid });
    assert.equal(before.players[0].active.damage, dealt, '進化不能突變原盤面');
    return { after, host };
  }
  {
    const { after } = evolve(c.hoot, c.owl, 60);
    result.owlOrder = key(after) === orderKey && damage(after) === 60
      && after.pendingSelection.actorIdx === 0 && after.pendingSelection.params.options.length === 2;
    const own = JSON.parse(JSON.stringify(pick(after, 'ability-first')));
    const search = pick(own, 'yes');
    const targets = search.players[0].deck.slice(0, 2).map(e => e.iid);
    const final = pick(search, ...targets);
    result.owlFirst = key(own) === promptKey && damage(own) === 60 && damage(search) === 60
      && final.players[0].active === null && final.players[0].hand.length === 2
      && final.players[1].prizes.length === 5 && logCount(final, '身上放置 4 個傷害指示物') === 1;
    const pulse = pick(after, 'pulse-first');
    result.owlPulseFirst = key(after) === orderKey && pulse.players[0].active === null && !pulse.pendingSelection
      && pulse.players[0].hand.length === 0 && pulse.players[1].prizes.length === 5;
    let invalid = after;
    for (let count = 0; count < 5; count++) invalid = pick(invalid, 'wrong');
    invalid = pick(invalid, 'wrong', 'ability-first');
    result.orderInvalid = key(invalid) === orderKey && damage(invalid) === 60;
    const timeout = timeoutAction(after, pool, 0);
    result.orderTimeout = key(after) === orderKey && timeout?.type === 'RESOLVE_SELECTION'
      && timeout.selectedIids[0] === 'ability-first' && !timeoutAction(after, pool, 1);
  }
  for (const [name, base, upgrade] of [['sea', c.sea1, c.sea], ['dog', c.dog0, c.dog], ['wind', c.cotton, c.wind]]) {
    const { after, host } = evolve(base, upgrade, 20);
    const branch = first => {
      let state = pick(pick(after, first), 'yes');
      if (state.pendingSelection) state = pick(state, host.iid);
      return state;
    };
    result[`${name}Orders`] = key(after) === orderKey && damage(branch('ability-first')) === 40 && damage(branch('pulse-first')) === 0;
    const skip = pick(pick(after, 'ability-first'), 'no');
    result[`${name}Skip`] = key(after) === orderKey && damage(skip) === 60 && !skip.pendingSelection
      && !getUsableAbilities(skip, pool).some(ability => ability.iid === host.iid);
  }
  {
    const { after } = evolve(c.hoot, c.owl, 20, false);
    result.noPulse = key(after) === promptKey && damage(after) === 20;
    const cave = evolve(c.sea1, c.sea, 20, true, { activeStadium: instance(c.cave) }).after;
    result.cave = !cave.pendingSelection && damage(cave) === 20;
    const unaffected = evolve(c.hoot, pool.get('9825'), 20).after;
    result.pulseAlone = !unaffected.pendingSelection && damage(unaffected) === 60;
  }
  function candy(withPulse, withSameActive) {
    const base = instance(c.sea0, { damage: 20 });
    const stage2 = instance(c.sea), item = instance(c.candy);
    const other = withSameActive ? instance(c.sea, { damage: 50 }) : base;
    const state = board({ active: other, bench: [withSameActive ? base : instance(c.tera)], hand: [stage2, item] },
      { active: instance(withPulse ? c.pulse : c.hoot) });
    let next = act(state, { type: 'PLAY_TRAINER', iid: item.iid });
    next = pick(pick(next, stage2.iid), base.iid);
    return { next, base, other };
  }
  {
    const { next } = candy(true, false);
    const skipped = pick(pick(next, 'ability-first'), 'no');
    result.candyPulse = key(next) === orderKey && damage(skipped) === 60 && logCount(skipped, '身上放置 4 個傷害指示物') === 1;
    const ctrl = candy(false, false).next;
    result.candyNoPulse = key(ctrl) === promptKey && damage(pick(ctrl, 'no')) === 20;
    const { next: same, base } = candy(false, true);
    result.candyIdentity = key(same) === promptKey && same.pendingSelection.params.targetIid === base.iid;
  }
  {
    const phantump = instance(c.phantump);
    const tree = instance(c.tree);
    const abilityIndex = c.phantump.abilities.findIndex(a => a.name === '怨恨進化');
    const grudge = withPulse => {
      const initial = board({ active: phantump, hand: [tree] }, { active: instance(withPulse ? c.pulse : c.hoot) });
      return pick(act(initial, { type: 'USE_ABILITY', iid: phantump.iid, abilityIndex }), tree.iid);
    };
    const triggered = grudge(true), control = grudge(false);
    result.grudge = triggered.players[0].active?.cardId === String(c.tree.id) && damage(triggered) === 60;
    result.grudgeControl = control.players[0].active?.cardId === String(c.tree.id) && damage(control) === 20;
  }
  moves.forEach(([attacker, name, attackEnergy, dest], i) => {
    const host = i === 2 ? c.sea : c.rocketHost;
    const multiCard = i === 2 ? c.jet : c.rocket;
    const multi = instance(multiCard), single = instance(c.psychic), third = instance(c.fire);
    const energies = [multi, single, third];
    const a = instance(attacker, { energyAttached: attackEnergy.map(card => instance(card)) });
    const d = instance(host, { energyAttached: energies });
    const index = attacker.attacks.findIndex(move => move.name === name);
    assert.ok(index >= 0);
    const initial = board({ active: a }, { active: d });
    const started = act(initial, { type: 'ATTACK', attackIndex: index, discardedEnergyIids: ['yes'] });
    const one = pick(started, multi.iid);
    const mixed = pick(started, multi.iid, single.iid);
    const singles = pick(started, single.iid, third.iid);
    const under = pick(started, single.iid);
    const excess = pick(started, multi.iid, single.iid, third.iid);
    const foreign = pick(started, multi.iid, initial.players[1].deck[0].iid);
    const endpoint = state => state.players[1][dest];
    const hasMoved = (state, ...moved) => moved.every(e => endpoint(state).some(card => card.iid === e.iid));
    result[`one_${i}`] = !!key(started) && uiValid(started, pool, energies, [multi.iid]) && hasMoved(one, multi)
      && one.players[1].active.energyAttached.length === 2;
    if (i === 2 && legacyUiValid) result.legacyEnergyOwner = legacyUiValid(started, pool, energies, [multi.iid]);
    result[`both_${i}`] = hasMoved(mixed, multi, single) && hasMoved(singles, single, third);
    result[`raw_${i}`] = !!key(started) && under.pendingSelection?.token === started.pendingSelection?.token
      && !hasMoved(under, single) && !hasMoved(excess, multi) && !hasMoved(foreign, multi);
    const timeout = timeoutAction(started, pool, 0);
    result[`ai_${i}`] = timeout?.type === 'RESOLVE_SELECTION' && timeout.selectedIids.length === 1
      && timeout.selectedIids[0] === multi.iid && hasMoved(act(started, timeout), multi);
    const refused = act(initial, { type: 'ATTACK', attackIndex: index, discardedEnergyIids: [] });
    result[`decline_${i}`] = !refused.pendingSelection && refused.players[1].active.energyAttached.length === 3;
    const mist = instance(c.mist);
    const blocked = act(board({ active: a }, { active: { ...d, energyAttached: [single, mist] } }),
      { type: 'ATTACK', attackIndex: index, discardedEnergyIids: ['yes'] });
    result[`mist_${i}`] = !blocked.pendingSelection && blocked.players[1].active.energyAttached.length === 2;
    if (i === 0) {
      const two = act(board({ active: a }, { active: { ...d, energyAttached: [multi, single] } }),
        { type: 'ATTACK', attackIndex: index, discardedEnergyIids: ['yes'] });
      result.desertDoesNotForce = !!two.pendingSelection && two.players[1].active.energyAttached.length === 2;
      const only = act(board({ active: a }, { active: { ...d, energyAttached: [single] } }),
        { type: 'ATTACK', attackIndex: index, discardedEnergyIids: ['yes'] });
      result.desertOnly = !only.pendingSelection && hasMoved(only, single);
      const lethal = act(board({ active: a }, { active: { ...d, damage: host.hp - 90 } }),
        { type: 'ATTACK', attackIndex: index, discardedEnergyIids: ['yes'] });
      const afterKO = pick(lethal, multi.iid);
      result.desertBeforeKO = !!lethal.pendingSelection && hasMoved(afterKO, multi)
        && afterKO.players[1].active === null && afterKO.players[0].prizes.length === 4;
    }
  });
  return result;
}

function check(label, actual, keys, expected) {
  for (const key of keys) {
    const ok = actual[key] === expected;
    console.log(ok ? 'PASS' : 'FAIL', label, key, actual[key]);
    if (!ok) process.exitCode = 1;
  }
}

const baselineFails = ['owlOrder', 'owlFirst', 'owlPulseFirst', 'orderTimeout', 'orderInvalid', 'seaOrders', 'dogOrders', 'windOrders',
  'seaSkip', 'dogSkip', 'windSkip', 'candyPulse', 'candyIdentity', 'grudge', 'desertDoesNotForce',
  ...moves.flatMap((_, index) => [`ai_${index}`, `raw_${index}`]), 'one_0'];
const baselinePasses = ['noPulse', 'pulseAlone', 'cave', 'candyNoPulse', 'grudgeControl', 'desertOnly',
  ...moves.flatMap((_, index) => [`both_${index}`, `decline_${index}`]), 'mist_0', 'mist_2'];
let legacyPage;
if (hasBaseCommit(ROOT, BASE)) {
  const temp = mkdtempSync(join(tmpdir(), 'v6686-base-'));
  try {
    extractBaseArchive(ROOT, BASE, ['src'], temp);
    legacyPage = readFileSync(join(temp, 'src/routes/game/+page.svelte'), 'utf8').replace(/\r\n/g, '\n');
    const base = cases(await load(temp));
    check('BASE-FAIL', base, baselineFails, false);
    check('BASE-PASS', base, baselinePasses, true);
  } finally { rmSync(temp, { recursive: true, force: true }); }
} else shallowSkip('v6686', '需要 v6.685 commit');
const head = cases(await load(ROOT, undefined, legacyPage));
check('HEAD', head, Object.keys(head), true);

const mutants = [
  ['owlOrder', ['/effects.ts', 'own.pendingSelection === state.pendingSelection || handEvolutionPulseBlock', 'own.pendingSelection !== state.pendingSelection || handEvolutionPulseBlock']],
  ['grudge', ['/v2360_j_mark_batch.ts', "return finishHandEvolution(completed, aIdx, evoCard, evolved, pool, 'effect');", 'return completed;']],
  ['owlFirst', ['/engine.ts', 'if (next._afterHandEvolutionPulse) next = settleHandEvolutionPulse(next, pool);', '']],
  ['orderInvalid', ['/engine.ts', '!params.options.some(option => option?.id === _rawIids[0])', '_cleanIids.length !== 1']],
  ['candyPulse', ['/effects.ts', "result = finishHandEvolution(result, idx, evoCard, evolvedInst, pool, 'effect');", 'result = promptPlayAbilities(result, idx, evoCard, evolvedInst, pool, true);']],
  ['one_0', ['page', 'return validateOpponentEnergyReturn(game, pendingSelection.actorIdx, pendingSelection.params, [...selectionPicked], pool);', 'return selectionPicked.size === pendingSelection.maxCount;']],
  ['raw_0', ['/engine.ts', 'if (params?.opponentEnergyReturn === true && !validateOpponentEnergyReturn(state, actorIdx, params, _rawIids, pool)) return state;', '']],
  ['ai_0', ['/ai.ts', 'if (sel.params?.opponentEnergyReturn === true) {', 'if (false && sel.params?.opponentEnergyReturn === true) {']],
  ['desertDoesNotForce', ['/effects.ts', "dest === 'deck' && candidates.every(e => total - unitOf(e) < need)", "dest === 'deck' && candidates.length <= need"]],
];
if (legacyPage) mutants.push(['legacyEnergyOwner', ['/effects.ts', 'unitOwnerIdx: owner,', '']]);
for (const [key, mutant] of mutants) check('MUTATION', cases(await load(ROOT, mutant, legacyPage)), [key], false);
