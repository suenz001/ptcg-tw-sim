/** v6.690：道具的黃框、操作與擲幣前出牌檢查共用合法附加對象。 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '0ceeec8df1df8abcfa8026546f2c07a2367e0032';
const readCards = name => JSON.parse(readFileSync(join(ROOT, 'static/cards', name + '.json'), 'utf8'));
const cards = readCards('index').flatMap(({ code }) => readCards(code));
const pool = new Map(cards.map(card => [card.id, card]));
const tools = ['19616', '11281', '18049'].map(id => pool.get(id));
const basic = cards.find(card => card.name === '米立龍');
const pawmi = readCards('M7').find(card => card.collectorNumber === '023/078');
const rotom = cards.find(card => card.name === '洛托姆ex' && card.abilities?.some(a => a.name === '多重轉接'));
const balloon = cards.find(card => card.name === '氣球' && card.regulationMark === 'I');
const kygarde = cards.find(card => card.name === '超級基格爾德ex');
assert.deepEqual(tools.map(c => c?.name), ['超級烈空坐帽子', '招式學習器 螢石', '核心記憶碟']);
assert.equal(pawmi?.name, '布撥');
for (const card of [basic, rotom, balloon, kygarde]) assert.ok(card);

async function load(root, mutation) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6690-tool-'));
  const app = join(tmp, 'app.mjs');
  const bundle = join(tmp, 'engine.mjs');
  const src = join(root, 'src', 'lib').replace(/\\/g, '/');
  writeFileSync(app, 'export const base=""; export const assets=""; export const browser=false;');
  let hits = 0;
  try {
    await build({
      stdin: { contents: `
        export {applyAction,createGame,getPlayableTrainers,getEffectiveAttacks} from '${src}/game/engine';
        export {getHandCardOps,handCardDraggable} from '${src}/game/hand-card-ops';
      `, resolveDir: root, loader: 'ts' },
      outfile: bundle, bundle: true, format: 'esm', platform: 'node', target: 'node20',
      alias: { '$lib': src, '$app/paths': app, '$app/environment': app },
      nodePaths: [join(ROOT, 'node_modules')], logLevel: 'error',
      plugins: mutation ? [{ name: 'tool-guard-mutant', setup(b) {
        b.onLoad({ filter: /(?:tools|engine)\.ts$/ }, ({ path }) => {
          if (path.split(/[\\/]/).at(-1) !== mutation.file) return;
          const text = normEol(readFileSync(path, 'utf8'));
          let changed = text;
          for (const [from, to] of mutation.pairs) {
            assert.equal(changed.split(from).length, 2, mutation.label + '：錨點只能有一處');
            changed = changed.replace(from, to);
          }
          hits++;
          return { contents: changed, loader: 'ts' };
        });
      } }] : [],
    });
    if (mutation) assert.equal(hits, 1, mutation.label + '：突變必須進入實際 bundle');
    return await import(pathToFileURL(bundle).href);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function verify(M) {
  let sequence = 0;
  const inst = (card, extra = {}) => ({ iid: 'v6690-' + ++sequence, cardId: card.id, damage: 0, energyAttached: [], ...extra });
  const deck = { name: '道具守衛', entries: [{ cardId: basic.id, count: 60 }] };
  const fixture = (tool, { host = pawmi, occupied = true, bench = [], locked = false, extra = [] } = {}) => {
    const seed = M.createGame(deck, deck, pool, { forceLegacyOpening: true });
    return {
      ...seed, phase: 'playing', turnPhase: 'main', activePlayerIndex: 1,
      firstPlayerIdx: 0, turn: 4, isFirstTurn: false, setupDone: [true, true], pendingSelection: null, pendingPrizes: [0, 0], log: [],
      players: [
        { ...seed.players[0], active: inst(basic), hand: [], bench: [] },
        { ...seed.players[1], hand: [inst(tool)], discard: [], bench,
          active: inst(host, { toolAttached: occupied ? inst(balloon) : null, extraTools: extra }),
          trainerCoinFlipThisTurn: locked },
      ],
    };
  };
  const iid = state => state.players[1].hand[0].iid;
  const available = state => M.getPlayableTrainers(state, pool).includes(iid(state));
  const operable = state => {
    const ops = M.getHandCardOps(state, 1, pool, { isMyTurn: true }).get(iid(state));
    return !!ops?.has('tool') && M.handCardDraggable(ops);
  };
  const play = state => M.applyAction(state, { type: 'PLAY_TRAINER', iid: iid(state) }, pool);
  const attach = (state, holder) => state.pendingSelection?.effectKey === 'attach-tool'
    ? M.applyAction(state, {
      type: 'RESOLVE_SELECTION', selectedIids: [holder.iid], senderIdx: 1, pendingToken: state.pendingSelection.token,
    }, pool) : state;
  const withFlip = (state, value) => {
    const random = Math.random;
    let flips = 0;
    Math.random = () => { flips++; return value; };
    try {
      return { next: play(state), flips };
    } finally {
      Math.random = random;
    }
  };
  const outcome = {};
  for (const tool of tools) {
    const start = fixture(tool);
    outcome['手牌清單 ' + tool.name] = !available(start);
    outcome['雙端操作 ' + tool.name] = !operable(start);
    outcome['提前拒絕 ' + tool.name] = play(start) === start;
    const locked = fixture(tool, { locked: true });
    const denied = withFlip(locked, 0.9);
    outcome['擲幣前拒絕 ' + tool.name] = denied.flips === 0 && denied.next === locked;

    const free = fixture(tool, { occupied: false });
    const selected = attach(play(free), free.players[1].active);
    outcome['合法附加 ' + tool.name] = available(free) && operable(free) && !selected.pendingSelection
      && selected.players[1].active.toolAttached?.iid === iid(free);

    const bench = inst(basic);
    const benchOnly = fixture(tool, { bench: [bench] });
    const opened = play(benchOnly);
    const placed = attach(opened, bench);
    outcome['只可附備戰 ' + tool.name] = available(benchOnly) && operable(benchOnly)
      && JSON.stringify(opened.pendingSelection?.params?.validIids) === JSON.stringify([bench.iid])
      && placed.players[1].bench[0].toolAttached?.iid === iid(benchOnly)
      && placed.players[1].active.toolAttached?.iid === benchOnly.players[1].active.toolAttached?.iid;

    const relay = fixture(tool, { host: rotom });
    const relayed = attach(play(relay), relay.players[1].active);
    outcome['多重轉接第二張 ' + tool.name] = available(relay) && operable(relay)
      && relayed.players[1].active.extraTools?.[0]?.iid === iid(relay);
    const filledRelay = fixture(tool, { host: rotom, extra: [inst(balloon)] });
    outcome['多重轉接已滿 ' + tool.name] = !available(filledRelay) && !operable(filledRelay) && play(filledRelay) === filledRelay;
  }
  const core = tools[2];
  const matched = fixture(core, { host: kygarde, occupied: false });
  const kygardeHasCore = attach(play(matched), matched.players[1].active);
  const otherHost = fixture(core, { occupied: false });
  const pawmiHasCore = attach(play(otherHost), otherHost.players[1].active);
  const moveNames = state => M.getEffectiveAttacks(state, state.players[1].active, pool).map(x => x.atk.name);
  outcome['大地光炮的使用者限制'] = moveNames(kygardeHasCore).includes('大地光炮')
    && pawmiHasCore.players[1].active.toolAttached?.iid === iid(otherHost)
    && !moveNames(pawmiHasCore).includes('大地光炮');
  const flippedHat = fixture(tools[0], { occupied: false, locked: true });
  const heads = withFlip(flippedHat, 0.1);
  const tails = withFlip(flippedHat, 0.9);
  outcome['合法道具依然先擲幣'] = heads.flips === 1 && heads.next.pendingSelection?.effectKey === 'attach-tool'
    && tails.flips === 1 && tails.next.players[1].discard.some(card => card.iid === iid(flippedHat));
  const guardedOrdinary = fixture(balloon);
  outcome['既有道具判準保留'] = !available(guardedOrdinary) && !operable(guardedOrdinary) && play(guardedOrdinary) === guardedOrdinary;

  const liveTools = [...new Map(cards.filter(card =>
    ['H', 'I', 'J'].includes(card.regulationMark) && card.supertype === 'Trainer' && card.subtype === 'PokemonTool')
    .map(card => [card.name, card])).values()];
  assert.ok(liveTools.length >= 30, '現役道具盤點不可漏掉整個卡包');
  const misleading = liveTools.filter(tool => {
    const state = fixture(tool);
    return available(state) || operable(state) || play(state) !== state;
  }).map(tool => tool.name).sort();
  return { outcome, count: liveTools.length, misleading };
}

const diffs = tools.flatMap(tool => ['手牌清單 ', '雙端操作 ', '提前拒絕 ', '擲幣前拒絕 ', '多重轉接已滿 ']
  .map(label => label + tool.name));
const current = verify(await load(ROOT));
for (const [label, pass] of Object.entries(current.outcome)) assert.equal(pass, true, label);
assert.deepEqual(current.misleading, [], '現役道具的無目標盤面都應提前拒絕');
console.log(`現版 ${Object.keys(current.outcome).length} 項通過，盤點 ${current.count} 個 H／I／J 標道具名稱`);
if (hasBaseCommit(ROOT, BASE)) {
  const archive = mkdtempSync(join(tmpdir(), 'v6690-base-'));
  try {
    extractBaseArchive(ROOT, BASE, ['src'], archive);
    const prev = verify(await load(archive));
    for (const [label, pass] of Object.entries(prev.outcome)) {
      assert.equal(pass, !diffs.includes(label), label + ' 上一版正負對照');
      if (diffs.includes(label)) console.log('  舊版反證 ' + label);
    }
    assert.deepEqual(prev.misleading, tools.map(tool => tool.name).sort());
  } finally {
    rmSync(archive, { recursive: true, force: true });
  }
} else {
  shallowSkip('v6690 道具可用性舊版反證', '需要 v6.689 基準');
}

const mutations = [
  ...tools.map(tool => ({
    label: tool.name + ' 漏接共用檢查', case: '手牌清單 ' + tool.name, file: 'tools.ts',
    pairs: [
      [`  '${tool.name}',\n`, ''],
      ["reg('氣球', toolAttachEffect('氣球'));", `reg('氣球', toolAttachEffect('氣球'));\nreg('${tool.name}', toolAttachEffect('${tool.name}'));`],
    ],
  })),
  {
    label: '將合法性檢查移到擲幣後', case: '擲幣前拒絕 超級烈空坐帽子', file: 'engine.ts',
    pairs: [
      ['    if (!canPlayTrainer(trainerCard.name, state, aIdx, pool)) return state;\n', ''],
      ['    // <<< v6356-tremor-punch-play-trainer\n', '    // <<< v6356-tremor-punch-play-trainer\n    if (!canPlayTrainer(trainerCard.name, state, aIdx, pool)) return state;\n'],
    ],
  },
  {
    label: '漏掉合法備戰對象', case: '只可附備戰 超級烈空坐帽子', file: 'tools.ts',
    pairs: [['const allInPlay = [...(p.active ? [p.active] : []), ...p.bench];', 'const allInPlay = p.active ? [p.active] : [];']],
  },
  {
    label: '忘記多重轉接加開一格', case: '多重轉接第二張 超級烈空坐帽子', file: 'tools.ts',
    pairs: [['(pk.extraTools?.length ?? 0) < 1', '(pk.extraTools?.length ?? 0) < 0']],
  },
];
for (const mutation of mutations) {
  const changed = verify(await load(ROOT, mutation));
  assert.equal(changed.outcome[mutation.case], false, mutation.label + ' 必須翻紅');
  console.log('  突變反證 ' + mutation.label);
}
console.log(`v6.690 道具可用性：${diffs.length} 條舊版反證，${mutations.length} 個突變，0 失敗`);
