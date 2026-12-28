#!/usr/bin/env node
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const baseArg = process.argv.indexOf('--src-base');
const base = baseArg === -1 ? null : process.argv[baseArg + 1] || '750970fd';
if (base && !hasBaseCommit(ROOT, base)) {
  shallowSkip('v6.703 HEAD-FAIL', base);
  process.exit(0);
}
const dir = join(ROOT, 'static/cards');
const cards = new Map();
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map(c => c.code + '.json'));
for (const file of readdirSync(dir)) {
  if (!live.has(file)) continue;
  for (const c of JSON.parse(readFileSync(join(dir, file), 'utf8'))) cards.set(String(c.id), c);
}
const want = (name, predicate = () => true) => {
  const c = [...cards.values()].find(c => c.name === name && predicate(c));
  assert.ok(c, '缺卡 ' + name);
  return String(c.id);
};
const metalBronzor = want('銅鏡怪', c => c.pokemonType === 'Metal' && c.attacks?.[0].name === '鏡面攻擊');
const psychicBronzor = want('銅鏡怪', c => c.pokemonType === 'Psychic' && c.attacks?.[0].name === '鏡面攻擊');
const clefable = want('皮可西', c => c.attacks?.[0].name === '揮指');
const kecleon = want('變隱龍', c => c.abilities?.some(a => a.name === '同步之軀'));
const togedemaru = want('托戈德瑪爾ex', c => c.abilities?.some(a => a.name === '雙重屬性'));
const watchtower = want('火箭隊的監視塔');
const lab = want('全金屬實驗室');
const gengar = want('超級耿鬼ex', c => c.abilities?.some(a => a.name === '影藏'));
const relicanth = want('獵斑魚', c => c.abilities?.some(a => a.name === '潛者捕捉'));
const salamence = want('暴飛龍ex', c => c.attacks?.some(a => a.name === '廣域爆破'));
const energy = { Metal: want('基本【鋼】能量'), Psychic: want('基本【超】能量'), Fire: want('基本【火】能量'), Water: want('基本【水】能量'), Darkness: want('基本【惡】能量'), Fighting: want('基本【鬥】能量') };
const lily = want('莉莉艾的皮皮ex');
const spiritomb = want('花岩怪', c => c.abilities?.some(a => a.name === '怨恨旋渦'));
const dragon = want('暴飛龍ex');
const frog = want('甲賀忍蛙ex', c => c.attacks?.some(a => a.name === '分身連打'));
const ironThorns = want('鐵荊棘ex', c => c.abilities?.some(a => a.name === '初始化'));
const vaporeon = want('水伊布ex', c => c.attacks?.some(a => a.name === '重磅驟雨'));
const flutterMane = want('振翼髮', c => c.attacks?.some(a => a.name === '飛來橫禍'));
const hardRock = want('硬岩【鬥】能量');
const fightingMon = want('利歐路', c => ['H', 'I', 'J'].includes(c.regulationMark) && c.pokemonType === 'Fighting');
const kyurem = want('酋雷姆ex', c => c.attacks?.some(a => a.name === '雪爆發'));
const zygarde = want('超級基格爾德ex', c => c.attacks?.some(a => a.name === '虛無歸零'));
const grassMon = want('狠辣椒ex', c => c.abilities?.some(a => a.name === '雙重屬性'));
const grassBoost = want('增強【草】能量');
const blank = want('尾立', c => c.supertype === 'Pokemon' && !c.abilities?.length);
let seq = 0;
const inst = (id, fields = {}) => ({ iid: 'i' + (++seq), cardId: id, damage: 0, energyAttached: [], ...fields });
const mkPlayer = (active, bench) => ({
  name: '測試玩家', active, bench, hand: [], deck: [inst(blank)],
  discard: [], prizes: Array.from({ length: 6 }, () => inst(blank)), supportUsed: false,
});
const battle = (a, d, bench, stadium) => ({
  phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 4,
  isFirstTurn: false, setupDone: [true, true], log: [], pendingSelection: null,
  activeStadium: stadium ? inst(stadium) : undefined,
  players: [mkPlayer(a, []), mkPlayer(d, bench)],
});
const low = (id, hpLeft, fields = {}) => inst(id, { damage: cards.get(id).hp - hpLeft, ...fields });
const spread = (applyAction, bench, stadium = null) => {
  const a = inst(salamence, { energyAttached: [inst(energy.Fire), inst(energy.Fire), inst(energy.Fire)] });
  const s = battle(a, inst(blank), bench, stadium);
  return applyAction(s, { type: 'ATTACK', attackIndex: cards.get(salamence).attacks.findIndex(a => a.name === '廣域爆破') }, cards);
};
function cloneStrike(applyAction, victim, bench, { stadium = null, attackerBench = [], flatReduce } = {}) {
  const a = inst(frog, { energyAttached: [inst(energy.Water), inst(energy.Fire), inst(energy.Fire)] });
  const state = battle(a, victim, bench, stadium);
  state.players[0].bench = attackerBench;
  if (flatReduce) state.players[1].flatDamageReduceThisTurn = flatReduce;
  const pending = applyAction(state, {
    type: 'ATTACK', attackIndex: cards.get(frog).attacks.findIndex(a => a.name === '分身連打'),
    discardedEnergyIids: [a.energyAttached[0].iid, a.energyAttached[1].iid],
  }, cards);
  assert.equal(pending.pendingSelection?.effectKey, 'clone-strike-multi-hit');
  return applyAction(pending, { type: 'RESOLVE_SELECTION', selectedIids: [bench[0].iid, victim.iid] }, cards);
}
const logText = (state) => state.log.map(l => l.message ?? l.text ?? String(l)).join('\n');

const cases = {
  A1({ applyAction }) {
    const a = inst(clefable, { energyAttached: [inst(energy.Psychic), inst(energy.Psychic)] });
    const d = inst(metalBronzor);
    const out = applyAction(battle(a, d, [], null), {
      type: 'ATTACK', attackIndex: 0, copyAttackChoice: { pokeIid: d.iid, attackIndex: 0 },
    }, cards);
    assert.equal(out.players[1].active?.damage, 40);
  },
  A2({ applyAction }) {
    const a = inst(clefable, { energyAttached: [inst(energy.Psychic), inst(energy.Psychic)] });
    const d = inst(psychicBronzor);
    const out = applyAction(battle(a, d, [], null), {
      type: 'ATTACK', attackIndex: 0, copyAttackChoice: { pokeIid: d.iid, attackIndex: 0 },
    }, cards);
    assert.equal(out.players[1].active?.damage, 40);
  },
  A3({ applyAction }) {
    const a = inst(metalBronzor, { energyAttached: [inst(energy.Metal)] });
    const out = applyAction(battle(a, inst(kecleon), [inst(togedemaru)], null), {
      type: 'ATTACK', attackIndex: 0,
    }, cards);
    assert.equal(out.players[1].active?.damage, 40);
  },
  A4({ applyAction }) {
    const a = inst(metalBronzor, { energyAttached: [inst(energy.Metal)] });
    const out = applyAction(battle(a, inst(kecleon), [inst(togedemaru)], watchtower), {
      type: 'ATTACK', attackIndex: 0,
    }, cards);
    assert.equal(out.players[1].active?.damage, 10);
  },
  A5({ applyAction }) {
    const a = inst(psychicBronzor, { energyAttached: [inst(energy.Psychic)] });
    const out = applyAction(battle(a, inst(metalBronzor), [], null), { type: 'ATTACK', attackIndex: 0 }, cards);
    assert.equal(out.players[1].active?.damage, 10);
  },
  K1({ applyAction }) {
    for (const reverse of [false, true]) {
      const targets = [low(gengar, 30), low(kecleon, 30)];
      const out = spread(applyAction, reverse ? targets.reverse() : targets);
      assert.equal(out.players[1].bench.length, 0);
      assert.match(logText(out), /廣域爆破：變隱龍 昏厥！\+0 張獎賞卡/);
    }
  },
  K2({ applyAction }) {
    const out = spread(applyAction, [low(gengar, 30), low(kecleon, 30)], watchtower);
    assert.equal(out.players[1].bench.length, 0);
    assert.match(logText(out), /廣域爆破：變隱龍 昏厥！\+1 張獎賞卡/);
  },
  K3({ applyAction }) {
    const water = inst(energy.Water);
    const targets = [low(relicanth, 30), low(kecleon, 30, { energyAttached: [water] })];
    const out = spread(applyAction, targets);
    assert.equal(out.players[1].bench.length, 0);
    assert.ok(!out.players[1].discard.some(c => c.iid === water.iid), '同步昏厥仍可讓變隱龍的基本水進入回手確認');
    // Claude 審查 P3-5：只驗「不在棄牌區」太弱（突變版的基本水直接消失也會綠）⇒ 必須真的開出潛者捕捉的回手確認
    assert.equal(out.pendingSelection?.effectKey, 'diver-catch-confirm', '同批昏厥的變隱龍必須觸發潛者捕捉的回手確認');
  },
  K4({ applyAction }) {
    for (const reverse of [false, true]) {
      const k = inst(kecleon);
      const targets = [low(togedemaru, 10), k];
      const out = spread(applyAction, reverse ? targets.reverse() : targets, lab);
      assert.equal(out.players[1].bench.length, 1);
      assert.equal(out.players[1].bench[0].iid, k.iid);
      assert.equal(out.players[1].bench[0].damage, 20);
    }
  },
  K5({ applyAction }) {
    const out = cloneStrike(applyAction, inst(kecleon), [low(togedemaru, 20)], { stadium: lab });
    assert.equal(out.players[1].bench.length, 0);
    assert.match(logText(out), /「全金屬實驗室」：變隱龍（鋼）受傷害 -30/);
  },
  K6({ applyAction }) {
    const boost = inst(grassBoost);
    const k = low(kecleon, 40, { energyAttached: [boost] });
    const out = spread(applyAction, [low(grassMon, 20), k]);
    assert.match(logText(out), /廣域爆破：對 變隱龍 造成 50 傷害/);
    // 站長裁定（2026-12-08）：屬性來源同批先昏厥、受益者因最大 HP 下降而昏厥 ⇒ 屬系統昏厥（不是招式昏厥）
    assert.match(logText(out), /系統昏厥檢查：[^\n]*變隱龍\uE102? 昏厥/, '變隱龍必須走系統昏厥檢查');
    assert.doesNotMatch(logText(out), /廣域爆破：變隱龍 昏厥/, '不可算成廣域爆破造成的昏厥');
    assert.equal(out.players[1].bench.length, 0);
  },
  K7({ applyAction }) {
    const out = cloneStrike(applyAction, inst(kecleon), [low(dragon, 20)], { attackerBench: [inst(lily)] });
    const event = logText(out).split('\n').find(line => line.includes('分身連打：變隱龍 昏厥'));
    assert.ok(event);
    assert.doesNotMatch(event, /弱點/);
  },
  K8({ applyAction }) {
    const out = cloneStrike(applyAction, inst(kecleon), [low(spiritomb, 20)]);
    assert.equal(out.players[0].active?.damage, 10);
  },
  K9({ applyAction }) {
    const out = cloneStrike(applyAction, inst(kecleon), [low(spiritomb, 20), inst(dragon)], {
      attackerBench: [inst(lily)], flatReduce: 70,
    });
    assert.equal(out.players[1].active?.damage, 50);
    assert.equal(out.players[0].active?.damage, 10);
  },
  K10({ applyAction }) {
    const a = inst(kyurem, { energyAttached: [inst(energy.Water), inst(energy.Water), inst(energy.Darkness)] });
    const state = battle(a, inst(dragon), [low(togedemaru, 10), inst(kecleon)], lab);
    state.players[1].prizes = state.players[1].prizes.slice(0, 1);
    const out = applyAction(state, { type: 'ATTACK', attackIndex: cards.get(kyurem).attacks.findIndex(a => a.name === '雪爆發') }, cards);
    assert.equal(out.players[1].bench.length, 1);
    assert.equal(out.players[1].bench[0].damage, 20, logText(out));
  },
  K11({ applyAction }) {
    const a = inst(zygarde, { energyAttached: [inst(energy.Fighting), inst(energy.Fighting), inst(energy.Fighting), inst(energy.Fighting), inst(energy.Fighting)] });
    const state = battle(a, inst(dragon), [low(togedemaru, 10), inst(kecleon)], lab);
    state.players[1].flatDamageReduceThisTurn = 100;
    const random = Math.random;
    try {
      Math.random = () => 0;
      const out = applyAction(state, { type: 'ATTACK', attackIndex: cards.get(zygarde).attacks.findIndex(a => a.name === '虛無歸零') }, cards);
      assert.equal(out.players[1].bench.length, 1);
      assert.equal(out.players[1].bench[0].damage, 20, logText(out));
    } finally {
      Math.random = random;
    }
  },
  K12({ applyAction }) {
    const a = inst(vaporeon, { energyAttached: [inst(energy.Water), inst(energy.Fire)] });
    const bench = low(grassMon, 50, { energyAttached: [inst(grassBoost)] });
    const state = battle(a, low(ironThorns, 20), [bench], null);
    const out = applyAction(state, { type: 'ATTACK', attackIndex: cards.get(vaporeon).attacks.findIndex(a => a.name === '重磅驟雨') }, cards);
    assert.equal(out.players[1].bench.length, 0, logText(out));
    assert.match(logText(out), /重磅驟雨：狠辣椒ex 昏厥/);
  },
  K13({ applyAction }) {
    for (const reverse of [false, true]) {
      const a = inst(flutterMane, { energyAttached: [inst(energy.Psychic), inst(energy.Fire), inst(energy.Fire)] });
      const k = inst(kecleon, { energyAttached: [inst(hardRock)] });
      const provider = low(fightingMon, 10);
      const state = battle(a, inst(dragon), [provider, k], null);
      let out = applyAction(state, { type: 'ATTACK', attackIndex: cards.get(flutterMane).attacks.findIndex(a => a.name === '飛來橫禍') }, cards);
      assert.equal(out.pendingSelection?.effectKey, 'dragapult-snipe');
      const targets = [provider.iid, k.iid];
      out = applyAction(out, { type: 'RESOLVE_SELECTION', selectedIids: reverse ? targets.reverse() : targets }, cards);
      assert.equal(out.players[1].bench[0]?.iid, k.iid);
      assert.equal(out.players[1].bench[0]?.damage, 0, logText(out));
    }
  },
};

const scratch = mkdtempSync(join(tmpdir(), 'ptcg-v6703-'));
try {
  const sourceRoot = base ? join(scratch, 'base') : ROOT;
  if (base) {
    mkdirSync(sourceRoot);
    const archive = execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', base, 'src'], { maxBuffer: 32 * 1024 ** 2 });
    execFileSync('tar', ['-x', '-f', '-', '-C', sourceRoot], { input: archive });
  }
  async function loadRuntime(name, mutant) {
    const out = join(scratch, name + '.mjs');
    let edited = false;
    await build({
      entryPoints: [join(sourceRoot, 'src/lib/game/engine.ts')], bundle: true, outfile: out,
      format: 'esm', platform: 'node', target: 'node20', tsconfigRaw: '{}',
      nodePaths: [join(ROOT, 'node_modules')],
      alias: { '$lib': join(sourceRoot, 'src/lib'), '$app/paths': join(ROOT, 'scripts/shim-app-paths.mjs') },
      plugins: mutant ? [{
        name: '行為守衛突變',
        setup(builder) {
          builder.onLoad({ filter: /\.ts$/ }, ({ path }) => {
            if (path !== join(sourceRoot, mutant.file)) return;
            const contents = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
            assert.equal(contents.split(mutant.before).length, 2, name + ' 錨點');
            edited = true;
            return { contents: contents.replace(mutant.before, () => mutant.after), loader: 'ts' };
          });
        },
      }] : [],
    });
    if (mutant) assert.ok(edited, name + ' 必須編譯變異後的程式');
    return import(pathToFileURL(out).href);
  }
  const runtime = await loadRuntime('engine');
  const failures = [];
  for (const [name, scenario] of Object.entries(cases)) {
    try { scenario(runtime); console.log('PASS ' + name); }
    catch (error) {
      if (!(error instanceof assert.AssertionError)) throw error;
      failures.push(name);
      console.log('FAIL ' + name + '\n' + error.message);
    }
  }
  console.log(`${Object.keys(cases).length - failures.length} PASS / ${failures.length} FAIL`);
  if (base === '750970fd' || base === '750970fd1405a03270587bf115a676f1bca3c63e') {
    assert.deepEqual(failures, ['A1', 'K1', 'K3', 'K4', 'K5', 'K6', 'K7', 'K8', 'K9', 'K10', 'K11', 'K12', 'K13'], 'HEAD-FAIL 必須逐條命中修正項目');
  }
  if (!base && failures.length) process.exitCode = 1;
  if (!base && !failures.length) {
    const effects = 'src/lib/game/effects.ts';
    const mutations = [
      ['直接出招忽略選定卡面', 'A3', 'src/lib/game/engine.ts',
        'workingState, aIdx, pool, action, attack);', 'workingState, aIdx, pool, action);'],
      ['借招忽略被選中的卡面', 'A1', 'src/lib/game/effects/_shared.ts',
        's, aIdx, pool, next, sourceAttack)', 's, aIdx, pool, next)'],
      ['同名的超版誤用鋼條件', 'A2', effects,
        "required === '超' ? 'Psychic'", "required === '超' ? 'Metal'"],
      ['鏡面攻擊誤讀印刷屬性', 'A3', effects,
        'fieldPokemonHasType(state, dIdx, def, pool, type)', 'pool.get(def?.cardId ?? "")?.pokemonType === type'],
      ['影藏誤用逐隻移除後的場面', 'K1', effects,
        '\n      boardState: damageGroupBoard ?? s, ancientFlagsState: s', '\n      boardState: s, ancientFlagsState: s'],
      ['潛者捕捉誤用逐隻移除後的場面', 'K3', effects,
        'getEffectivePokemonTypes(damageBoard, dIdx, koInst, _dcCard, pool)',
        'getEffectivePokemonTypes(s0, dIdx, koInst, _dcCard, pool)'],
      ['備戰減傷誤用逐隻移除後的場面', 'K4', effects,
        '_applyBenchAbilityReduce(opts?.damageGroupBoard ?? st, target', '_applyBenchAbilityReduce(st, target'],
      ['戰鬥場減傷誤用逐隻移除後的場面', 'K5', effects,
        'st, opts?.damageGroupBoard ?? st, _defP, _atkP', 'st, st, _defP, _atkP'],
      ['受傷時的 HP 誤用逐隻移除後的場面', 'K6', effects,
        'effectiveHPInline(targetNow, pool, opts?.damageGroupBoard ?? st)', 'effectiveHPInline(targetNow, pool, st)'],
      ['弱點誤用逐隻移除後的場面', 'K7', effects,
        'applyWeakRes(opts?.damageGroupBoard ?? st, actorIdx', 'applyWeakRes(st, actorIdx'],
      ['當場反擊遺失受傷時條件', 'K8', effects,
        'fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool, qualifiedAtHit)', 'fireDefenderOnDamaged(st, dIdx, actorIdx, effDmg, pool)'],
      ['延後反擊遺失受傷時條件', 'K9', 'src/lib/game/engine.ts',
        'v.players[dIdx].active, rec.fieldWideQualifiedAtHit);', 'v.players[dIdx].active);'],
      ['雪爆發重新逐隻讀取場面', 'K10', 'src/lib/game/effects/cards/v2650_i_wave15_misc8.ts',
        "return dealAttackDamageToOppTargets(s, aIdx, s.players[dIdx].bench.map(b => b.iid), amount, pool, '雪爆發');",
        "return s.players[dIdx].bench.reduce((live, b) => dealAttackDamageToTarget(live, aIdx, b.iid, amount, pool, { label: '雪爆發' }), s);"],
      ['虛無歸零遺失同批場面', 'K11', 'src/lib/game/effects/cards/v2349_j_mark_batch.ts',
        'noWeakness: _coinIsBench, damageGroupBoard: state', 'noWeakness: _coinIsBench'],
      ['重磅驟雨重新逐隻讀取場面', 'K12', effects,
        'return dealAttackDamageToOppTargets(s, aIdx, targetIids, dmg, pool, label, { noWeakness });',
        'return targetIids.reduce((live, iid) => dealAttackDamageToTarget(live, aIdx, iid, dmg, pool, { label, noWeakness }), s);'],
      ['分配指示物按逐隻移除後的場面判免疫', 'K13', effects,
        "const _snipeGuard = canApplyEffectToTarget(st, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });",
        "const _snipeGuard = canApplyEffectToTarget(s, actorIdx, target, targetCard, 'attack-effect', pool, { isBench: true });"],
    ];
    for (const [index, [label, expected, file, before, after]] of mutations.entries()) {
      const altered = await loadRuntime('mutation-' + index, { file, before, after });
      assert.throws(() => cases[expected](altered), assert.AssertionError, '突變存活：' + label);
      console.log('MUTATION ' + expected + ' ' + label);
    }
  }

} finally {
  rmSync(scratch, { recursive: true, force: true });
}
