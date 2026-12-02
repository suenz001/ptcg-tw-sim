// v6.684 固定數量丟能量：直接出招、借招、撤退、擲幣後選擇、畫面點選與突變對照。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { revertV6684IfPresent, V6684_PAIRS } from './lib/revert-v6684-energy-discard.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '777594b0587f1f32a297c7b141c4fc8f1f359cc5';
const cardsDir = join(ROOT, 'static/cards');
const pool = new Map();
for (const { code } of JSON.parse(readFileSync(join(cardsDir, 'index.json'), 'utf8'))) {
  for (const card of JSON.parse(readFileSync(join(cardsDir, code + '.json'), 'utf8'))) {
    pool.set(String(card.id), card);
  }
}
const basic = type => [...pool.values()].find(c => c.supertype === 'Energy'
  && c.subtype === 'Basic' && c.name === '基本【' + type + '】能量').id;
const fire = basic('火'), water = basic('水'), grass = basic('草'), metal = basic('鋼');
const ids = { frog: '10292', bounty: '19196', flame: '12089', lopunny: '14074',
  lapras: '14085', newJet: '9770', rocket: '14853', burning: '14851',
  mist: '12462', rich: '17211', bloom: '14025', reshiram: '14689', opponent: '14085', bench: '14085' };
for (const id of Object.values(ids)) assert.ok(pool.has(id), '卡池缺 ' + id);
assert.equal(pool.get(ids.frog).attacks[1].name, '分身連打');
assert.equal(pool.get(ids.flame).attacks[1].name, '滑燒火焰');

async function load(root, mutant) {
  const temp = mkdtempSync(join(tmpdir(), 'v6684-run-'));
  const stub = join(temp, 'stub.mjs'), out = join(temp, 'game.mjs');
  writeFileSync(stub, 'export const base=""; export const assets=""; export const browser=false;');
  let hits = 0;
  function replace(source) {
    const [from, to] = mutant.slice(1);
    assert.equal(source.split(from).length, 2, '突變位置需恰好一處：' + from);
    hits++;
    return source.replace(from, to);
  }
  try {
    const pageFile = join(root, 'src/routes/game/+page.svelte');
    let page = readFileSync(pageFile, 'utf8').replace(/\r\n/g, '\n');
    if (mutant?.[0] === 'page') page = replace(page);
    const start = page.indexOf('  function computePickedAmount(');
    const end = page.indexOf('  function confirmPreAttackDiscard(', start);
    assert.ok(start > 0 && end > start, '找不到牌面能量點選函式');
    const source = page.slice(start, end);
    const modern = source.includes('fixedAttackEnergyDiscard');
    const lib = join(root, 'src/lib').replace(/\\/g, '/');
    await build({
      stdin: { contents: `
        export { createGame, applyAction } from '${lib}/game/engine';
        ${modern ? `import { energyUnitCounter } from '${lib}/game/engine'; import { energySelectionValid } from '${lib}/game/energy-selection';` : ''}
        export { getAIAction } from '${lib}/game/ai';
        import { ATTACK_PRE_DISCARD_CHOICE, effectivePreDiscardMin, getEnergyDiscardUnits${modern ? ', fixedAttackEnergyDiscard' : ''} } from '${lib}/game/effects/_shared';
        import '${lib}/game/effects';
        export { ATTACK_PRE_DISCARD_CHOICE };
        export function clickTest(state, pool, energies, clicks) {
          const game = state, aIdx = 0;
          const spec = ATTACK_PRE_DISCARD_CHOICE.get('甲賀忍蛙ex|分身連打');
          let preAttackDiscard = { spec, picked: new Set() };
          const getDiscardableEnergies = () => energies;
          ${source}
          for (const iid of clicks) togglePreAttackEnergy(iid);
          return [...preAttackDiscard.picked];
        }
      `, resolveDir: root, loader: 'ts' },
      outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'node20',
      alias: { '$lib': lib, '$app/paths': stub, '$app/environment': stub },
      nodePaths: [join(ROOT, 'node_modules')],
      plugins: mutant && mutant[0] !== 'page' ? [{
        name: 'guard-mutation',
        setup(context) {
          context.onLoad({ filter: /\.ts$/ }, ({ path }) => {
            if (!path.replace(/\\/g, '/').endsWith(mutant[0])) return;
            return { contents: replace(readFileSync(path, 'utf8').replace(/\r\n/g, '\n')), loader: 'ts' };
          });
        },
      }] : [],
    });
    if (mutant) assert.equal(hits, 1, '突變必須進入實際 bundle');
    return await import(pathToFileURL(out).href);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function cases({ createGame, applyAction, getAIAction, clickTest, ATTACK_PRE_DISCARD_CHOICE }) {
  let serial = 0;
  const card = (cid, energyAttached = []) => ({ iid: 'c' + (++serial), cardId: String(cid), energyAttached, damage: 0 });
  function board(cid, energies, opp = ids.opponent) {
    const deck = { name: '守衛', entries: [{ cardId: ids.opponent, count: 1 }] };
    const state = createGame(deck, deck, pool);
    const attach = energies.map(id => card(id));
    function player(i, active) {
      return {
        ...state.players[i], active, hand: [], discard: [], deck: [card(ids.opponent)],
        prizes: Array.from({ length: 6 }, () => card(ids.opponent)), bench: [card(ids.bench)],
      };
    }
    const game = {
      ...state, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0,
      firstPlayerIdx: 0, isFirstTurn: false, turnNumber: 3, setupDone: [true, true],
      pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null,
      players: [player(0, card(cid, attach)), player(1, card(opp))],
    };
    return { game, attach };
  }
  const attack = (state, idx, selected, copyAttackChoice) => applyAction(state, {
    type: 'ATTACK', attackIndex: idx, discardedEnergyIids: selected, copyAttackChoice,
    ...(state._retryInjectedFlipsQueue ? { _retryBadgeAlreadyAsked: true } : {}),
  }, pool);
  const resolve = (state, selectedIids) => applyAction(state, {
    type: 'RESOLVE_SELECTION', selectedIids,
  }, pool);
  const discard = state => state.players[0].discard.map(e => e.iid);
  const sameIds = (actual, expected) => JSON.stringify([...actual].sort()) === JSON.stringify([...expected].sort());
  const result = {};
  const frog = board(ids.frog, [ids.newJet, water, fire, grass]);
  const [multi, w, f, g] = frog.attach.map(e => e.iid);
  const mixed = attack(frog.game, 1, [multi, w]);
  const solved = resolve(mixed, [frog.game.players[1].active.iid, frog.game.players[1].bench[0].iid]);
  result.mixedAttack = sameIds(discard(mixed), [multi, w])
    && mixed.pendingSelection?.effectKey === 'clone-strike-multi-hit'
    && !solved.pendingSelection && solved.players[1].bench[0]?.damage === 120;
  result.oneMulti = sameIds(discard(attack(frog.game, 1, [multi])), [multi]);
  result.noOverCardCount = attack(frog.game, 1, [w, f, g]) === frog.game;
  result.noUnderUnits = attack(frog.game, 1, [w]) === frog.game;
  result.noDuplicate = attack(frog.game, 1, [multi, multi]) === frog.game;
  result.noUnknown = attack(frog.game, 1, [multi, 'foreign']) === frog.game;
  result.noMalformed = attack(frog.game, 1, null) === frog.game;
  result.defaultFewest = sameIds(discard(attack(frog.game, 1)), [multi]);
  const confused = { ...frog.game, players: [
    { ...frog.game.players[0], active: { ...frog.game.players[0].active, status: 'confused' } },
    frog.game.players[1],
  ] };
  const realRandom = Math.random;
  try {
    Math.random = () => 0;
    const declared = applyAction(confused, { type: 'ATTACK', attackIndex: 1, _gateOnly: true }, pool);
    const afterInvalid = attack(declared, 1, [w]);
    const oneStep = attack(confused, 1, [w]);
    Math.random = () => 1; // 若重新擲混亂，合法補送就會失敗。
    result.keepsDeclaration = !!declared.attackGatePassed
      && afterInvalid.attackGatePassed?.at === declared.attackGatePassed.at
      && applyAction(afterInvalid, { type: 'END_TURN' }, pool).activePlayerIndex === 0
      && sameIds(discard(attack(afterInvalid, 1, [multi])), [multi]);
    result.oneStepDeclaration = !!oneStep.attackGatePassed
      && discard(oneStep).length === 0 && sameIds(discard(attack(oneStep, 1, [multi])), [multi]);
    const attackCount = state => (state.players[0].currentTurnActions ?? []).filter(row => row.type === 'attack').length;
    result.noPhantomAttack = !!oneStep.attackGatePassed
      && attackCount(oneStep) === 0 && attackCount(attack(oneStep, 1, [multi])) === 1;
  } finally { Math.random = realRandom; }
  const candidates = frog.attach.map(e => ({ ...e, hostInst: frog.game.players[0].active }));
  result.clickAfterEnough = sameIds(clickTest(frog.game, pool, candidates, [multi, w, f]), [multi, w]);
  result.clickReverse = sameIds(clickTest(frog.game, pool, candidates, [w, multi]), [w, multi]);

  const borrowed = board(ids.bounty, [water, fire, grass], ids.frog);
  const choice = { pokeIid: borrowed.game.players[1].active.iid, attackIndex: 1 };
  result.borrowActualHost = attack(borrowed.game, 0, [borrowed.attach[0].iid], choice) === borrowed.game;
  result.borrowLegal = sameIds(discard(attack(borrowed.game, 0, borrowed.attach.slice(0, 2).map(e => e.iid), choice)),
    borrowed.attach.slice(0, 2).map(e => e.iid));

  const retreat = board(ids.lopunny, [ids.mist, ids.rich]);
  const go = state => applyAction(state, { type: 'RETREAT', newActiveIid: state.players[0].bench[0].iid }, pool);
  const ready = go(retreat.game);
  const rejected = resolve(ready, retreat.attach.map(e => e.iid));
  result.retreatRejectAndRetry = rejected.pendingSelection?.effectKey === 'retreat-energy-discard'
    && discard(rejected).length === 0
    && sameIds(discard(resolve(rejected, [retreat.attach[0].iid])), [retreat.attach[0].iid]);
  const retreatTwo = board(ids.lapras, [ids.mist, ids.rich, fire]);
  const waitTwo = go(retreatTwo.game);
  result.retreatUnder = resolve(waitTwo, [retreatTwo.attach[0].iid]).pendingSelection?.effectKey === 'retreat-energy-discard';
  const retreatMulti = board(ids.lopunny, [ids.burning]);
  result.retreatSingleCard = sameIds(discard(go(retreatMulti.game)), [retreatMulti.attach[0].iid]);

  function withBloom({game, attach}) {
    game.players[0].bench.push(card(ids.bloom));
    return {game, attach};
  }
  // 熔蟻獸以兩張基本火滿足火色，繁茂使基本草提供兩個能量。
  const flame = withBloom(board(ids.flame, [grass, grass, fire, fire]));
  const flameAfter = attack({ ...flame.game, _retryInjectedFlipsQueue: ['反面', '反面', '正面'] }, 1);
  const [r1, r2, f1] = flame.attach.map(e => e.iid);
  result.flameMixed = flameAfter.pendingSelection?.effectKey === 'slither-flame-discard-pick'
    && sameIds(discard(resolve(flameAfter, [r1, f1])), [r1, f1]);
  result.flameAI = sameIds(discard(resolve(flameAfter, getAIAction(flameAfter, pool, 0)?.selectedIids ?? [])), [r2]);
  result.flameNoOverCardCount = resolve(flameAfter, [r1, r2, f1]) === flameAfter;
  // 借招可完全由同名多單位能量支付。兩張草受繁茂影響，仍有一張或兩張兩種合法選法。
  const coinCopy = withBloom(board(ids.bounty, [grass, grass], ids.flame));
  const pickCoin = { pokeIid: coinCopy.game.players[1].active.iid, attackIndex: 1 };
  const coinState = attack({ ...coinCopy.game, _retryInjectedFlipsQueue: ['反面', '反面', '正面'] }, 0, undefined, pickCoin);
  result.sameNameOpens = coinState.pendingSelection?.effectKey === 'slither-flame-discard-pick'
    && sameIds(discard(resolve(coinState, coinCopy.attach.map(e => e.iid))), coinCopy.attach.map(e => e.iid));
  const burst = board(ids.reshiram, [fire, fire, grass]);
  result.fireBurstRejectsForeign = attack(burst.game, 1, ['foreign']) === burst.game;
  result.fireBurstPays = sameIds(discard(attack(burst.game, 1, [burst.attach[0].iid])), [burst.attach[0].iid]);
  const opt = board('18479', [ids.newJet, metal, metal, grass]);
  const [jet, m1, , gr] = opt.attach.map(e => e.iid);
  result.optInKeepsMixed = sameIds(discard(attack(opt.game, 1, [jet, m1, opt.attach[2].iid])), opt.attach.slice(0, 3).map(e => e.iid));
  result.optInOff = discard(attack(opt.game, 1, [])).length === 0;
  try {
    result.optInMalformed = discard(attack(opt.game, 1, null)).length === 0;
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    result.optInMalformed = false;
  }
  result.optInFiltersWrongType = !discard(attack(opt.game, 1, [jet, gr])).includes(gr);
  result.gPreserved = ['尖牙陸鯊|力量爆破', '古劍豹|氣忿利刃', '噴火龍ex|爆焰旋渦', '火恐龍|大字爆炎']
    .every(key => Boolean(ATTACK_PRE_DISCARD_CHOICE.get(key)?.legacyFixedDiscard));
  return result;
}

const head = cases(await load(ROOT));
for (const [name, pass] of Object.entries(head)) {
  console.log('HEAD', name, pass ? 'PASS' : 'FAIL');
  if (!pass) process.exitCode = 1;
}
if (hasBaseCommit(ROOT, BASE)) {
  // 用還原表首次提交的產品檔做逐位元比對，未來升版不會被新差異誤判。
  const versionCommit = execFileSync('git', ['log', '-1', '--diff-filter=A', '--format=%H', '--',
    'scripts/lib/revert-v6684-energy-discard.mjs'], { cwd: ROOT, encoding: 'utf8' }).trim();
  for (const file of Object.keys(V6684_PAIRS)) {
    const historic = readBaseBlob(ROOT, BASE, file);
    const version = versionCommit ? readBaseBlob(ROOT, versionCommit, file) : { ok: true, out: readFileSync(join(ROOT, file), 'utf8') };
    assert.ok(historic.ok && version.ok, '無法讀取歷史檔 ' + file);
    const baseText = historic.out.replace(/\r\n/g, '\n');
    assert.equal(revertV6684IfPresent(file, version.out), baseText, '還原 v6.683 ' + file);
    assert.equal(revertV6684IfPresent(file, baseText), baseText, '歷史檔維持原樣 ' + file);
  }
  const dir = mkdtempSync(join(tmpdir(), 'v6684-base-'));
  try {
    extractBaseArchive(ROOT, BASE, ['src'], dir);
    const base = cases(await load(dir));
    const expectedRed = ['noOverCardCount', 'noUnderUnits', 'noDuplicate', 'noUnknown', 'defaultFewest',
      'clickAfterEnough', 'clickReverse', 'borrowActualHost', 'retreatRejectAndRetry', 'retreatUnder', 'flameAI', 'sameNameOpens',
      'flameNoOverCardCount', 'fireBurstRejectsForeign', 'noMalformed', 'optInKeepsMixed',
      'keepsDeclaration', 'oneStepDeclaration', 'optInMalformed', 'noPhantomAttack'];
    const control = ['mixedAttack', 'oneMulti', 'borrowLegal', 'retreatSingleCard', 'flameMixed', 'optInOff', 'fireBurstPays'];
    for (const [names, expect] of [[expectedRed, false], [control, true]]) for (const name of names) {
      const ok = base[name] === expect;
      console.log('BASE', name, base[name], ok ? '符合預期' : '不符預期');
      if (!ok) process.exitCode = 1;
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
} else shallowSkip('v6684', '需要 v6.683 commit');

const mutations = [
  ['noOverCardCount', ['/energy-selection.ts', 'units.length > need || ', '']],
  ['noUnderUnits', ['/energy-selection.ts', 'total >= need &&', 'total > 0 &&']],
  ['mixedAttack', ['/energy-selection.ts', "rule === 'fixed' || ", '']],
  ['keepsDeclaration', ['/engine.ts', 'if (declaredAttackForRetry) return declaredAttackForRetry;', 'if (declaredAttackForRetry) return preAttackStateForRetry;']],
  ['noPhantomAttack', ['/engine.ts', '&& attackGateMatches(after, aIdx, action.attackIndex)) rec = null;', '&& action._gateOnly === true && after.attackGatePassed) rec = null;']],
  ['noUnknown', ['/effects/_shared.ts', '(iids !== undefined && iids.length !== picked.length) || ', '']],
  ['retreatRejectAndRetry', ['/engine.ts', "if (effectKey === 'retreat-energy-discard' || effectKey === 'slither-flame-discard-pick') {", "if (effectKey === 'slither-flame-discard-pick') {"]],
  ['clickAfterEnough', ['page', '|| picked.size >= effectivePreDiscardMin(preAttackDiscard.spec, _maxDiscardAmount(preAttackDiscard.spec))', '|| computePickedAmount(preAttackDiscard.spec, picked, energies) >= preAttackDiscard.spec.min']],
  ['sameNameOpens', ['/v2760_h_wave3_complex.ts', 'fewest === most && energiesInterchangeable', 'energiesInterchangeable']],
];
for (const [name, mutation] of mutations) {
  const observed = cases(await load(ROOT, mutation))[name];
  console.log('MUTATION', name, observed === false ? '已攔住' : '未攔住');
  if (observed !== false) process.exitCode = 1;
}
