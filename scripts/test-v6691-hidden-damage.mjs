/** v6.691：預估傷害不因兩種隱藏牌況剛好同值而公開結果。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '7008de61b1472b986b347894663a559c4d3f6615';
const FILE = 'src/lib/game/damage-estimate.ts';
const read = name => JSON.parse(readFileSync(join(ROOT, 'static/cards', name + '.json'), 'utf8'));
const live = read('index').flatMap(({ code }) => read(code));
const pool = new Map(live.map(c => [c.id, c]));
const get = id => {
  const c = pool.get(id);
  assert.ok(c, '找不到卡片 ' + id);
  return c;
};
const energy = type => {
  const c = live.find(c => c.supertype === 'Energy' && c.subtype === 'Basic' && c.name === `基本【${type}】能量`);
  assert.ok(c, '找不到基本能量 ' + type);
  return c;
};
const water = energy('水');
const supporter = live.find(c => c.subtype === 'Supporter' && c.name === '博士的研究');
assert.ok(supporter);
const filler = get('9824'); // 咕咕｜靜默之翼，固定 20 傷害，另查看對方手牌。
const target = { ...filler, id: 'v6691-target', hp: 600, weakness: null, resistance: null };
pool.set(target.id, target);

async function load(source) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6691-preview-'));
  const app = join(tmp, 'app.mjs'), bundle = join(tmp, 'engine.mjs');
  const src = join(ROOT, 'src', 'lib').replace(/\\/g, '/');
  writeFileSync(app, 'export const base=""; export const assets=""; export const browser=false;');
  let injected = 0;
  try {
    await build({
      stdin: { contents: `
        export {estimateAttackDamage,estimateShortText} from '${src}/game/damage-estimate';
        export {applyAction,createGame,getEffectiveAttacks} from '${src}/game/engine';
        import '${src}/game/effects';
      `, resolveDir: ROOT, loader: 'ts' },
      outfile: bundle, bundle: true, format: 'esm', platform: 'node', target: 'node20',
      alias: { '$lib': src, '$app/paths': app, '$app/environment': app }, logLevel: 'error',
      plugins: source === undefined ? [] : [{ name: 'v6691-source', setup(b) {
        b.onLoad({ filter: /damage-estimate\.ts$/ }, () => {
          injected++;
          return { contents: source, loader: 'ts' };
        });
      } }],
    });
    if (source !== undefined) assert.equal(injected, 1, '須載入指定的預估原始碼');
    return await import(pathToFileURL(bundle).href);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function verify(M) {
  let seq = 0;
  const inst = (card, extra = {}) => ({ iid: 'v6691-' + ++seq, cardId: card.id, damage: 0, energyAttached: [], ...extra });
  const stack = (n, card = filler) => Array.from({ length: n }, () => inst(card));
  const fill = { Water: '水', Grass: '草', Lightning: '雷', Fighting: '鬥', Fire: '火',
    Metal: '鋼', Psychic: '超', Darkness: '惡', Colorless: '水' };
  const deckSpec = { name: '預估守衛', entries: [{ cardId: filler.id, count: 60 }] };
  function make(host, attack, noise = filler) {
    const seed = M.createGame(deckSpec, deckSpec, pool, { forceLegacyOpening: true });
    const player = i => ({ ...seed.players[i], active: inst(target), bench: [], hand: [], discard: [],
      deck: stack(22, noise), prizes: stack(6, noise) });
    const a = player(0);
    a.active = inst(host, { energyAttached: (attack.cost ?? []).map(t => inst(energy(fill[t]))) });
    return { ...seed, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0,
      isFirstTurn: false, turn: 5, log: [], pendingSelection: null, pendingPrizes: [0,0],
      setupDone: [true,true], players: [a,player(1)] };
  }
  function layout(host, attack, zone, match, noise = filler) {
    const s = make(host, attack, noise);
    const [me, opp] = s.players;
    switch (zone) {
      case 'own-copy':
      case 'top':
        me.deck[0] = inst(match);
        me.prizes[5] = inst(match);
        break;
      case 'bottom':
        me.deck[6] = inst(match); // 反轉並把獎賞切回去後，原本第 7 張會到牌庫最下方。
        me.deck[me.deck.length - 1] = inst(match);
        break;
      case 'opp-copy':
      case 'both':
        opp.deck[0] = inst(match);
        opp.prizes[5] = inst(match);
        break;
      case 'hand':
        opp.hand = [inst(match), ...stack(2, noise)];
        opp.deck[0] = inst(match);
        break;
      default:
        throw new Error('未知測試牌況 ' + zone);
    }
    return s;
  }
  const hidden = (s, index) => {
    const before = JSON.stringify(s);
    const result = M.estimateAttackDamage(s, index, pool, s.activePlayerIndex);
    assert.equal(JSON.stringify(s), before, '不可改動原始盤面');
    return result.kind === 'depends' && result.why === 'hidden'
      && M.estimateShortText(result) === '預估：依看不到的牌而定';
  };
  const exact = (s, index, damage) => {
    const result = M.estimateAttackDamage(s, index, pool, s.activePlayerIndex);
    return result.kind === 'exact' && result.value === damage;
  };
  const actual = (s, index, extra = {}) => {
    const result = M.applyAction(structuredClone(s), { type: 'ATTACK', attackIndex: index, ...extra }, pool);
    return result.attackDamageToDefActive ?? result.lastDealtDamage ?? 0;
  };
  const outcomes = {};
  const cases = [
    ['12684','嘩啦嘩啦恐慌','top',get('12680'),70],
    ['16629','嘩啦嘩啦恐慌','top',get('12680'),70],
    ['10110','濕透頭擊','top',water,80],
    ['16752','壞死壓榨','top',get('16752'),70],
    ['12357','壊死壓榨','top',get('16752'),70],
    ['14223','山崩之錘','top',water,100],
    ['18444','冰山崩裂','top',water,60],
    ...['19631','19152','19556','19594'].map(id => [id,'蟲蟲恐慌','bottom',get('19556'),50]),
    ['16567','大地灼燒','both',water,280],
    ['20163','魔法觸手','both',supporter,200],
    ['16244','能量吸管','hand',water,80],
    ['16515','奇跡棉花','hand',supporter,50],
    ['10934','耀閃挑戰','own-copy',filler,20,water],
    ['17031','高傲指令','opp-copy',filler,20,water],
  ];
  for (const [id,name,zone,match,damage,noise] of cases) {
    const host = get(id);
    const index = host.attacks.findIndex(attack => attack.name === name);
    assert.ok(index >= 0, id + ' ' + name);
    const state = layout(host, host.attacks[index], zone, match, noise);
    outcomes['隱藏 ' + id] = hidden(state,index);
    outcomes['實戰 ' + id] = actual(state,index) === damage;
  }

  const misty = get('12684');
  const a = layout(misty, misty.attacks[0], 'top', get('12680'), water);
  const zero = structuredClone(a);
  const me = zero.players[0];
  [me.deck[0],me.deck[8]] = [me.deck[8],me.deck[0]];
  [me.prizes[5],me.deck[9]] = [me.deck[9],me.prizes[5]];
  outcomes['零傷害同文案'] = hidden(a,0) && hidden(zero,0) && actual(a,0) === 70 && actual(zero,0) === 0;

  const opponentTurn = structuredClone(a);
  opponentTurn.activePlayerIndex = 1;
  opponentTurn.players.reverse();
  outcomes['另一座位'] = hidden(opponentTurn,0) && actual(opponentTurn,0) === 70;

  const notEnough = structuredClone(a);
  notEnough.players[0].active.energyAttached = [];
  outcomes['沒有能量仍不讀牌'] = hidden(notEnough,0);

  const cleanPublic = make(filler, filler.attacks[0]);
  cleanPublic.players[1].hand = stack(4, supporter);
  outcomes['傷害固定而後查手牌'] = exact(cleanPublic,0,20);
  const lamp = get('10435');
  const count = make(lamp,lamp.attacks[0]);
  count.players[1].hand = stack(4, water);
  outcomes['只看手牌張數'] = exact(count,0,120);
  const sandslash = get('19586');
  const mill = make(sandslash,sandslash.attacks[0]);
  outcomes['傷害固定而後棄牌庫頂'] = exact(mill,0,60);

  const mew = get('19969');
  const memory = layout(mew,misty.attacks[0],'top',get('12680'),water);
  memory.players[0].bench = [inst(misty)];
  const options = M.getEffectiveAttacks(memory,memory.players[0].active,pool);
  const borrowed = options.findIndex(e => e.sourceCardName === misty.name && e.atk.name === misty.attacks[0].name);
  assert.ok(borrowed > 0, '必須走記憶螺旋的非首招索引');
  outcomes['記憶螺旋照原來源'] = hidden(memory,borrowed) && actual(memory,borrowed) === 70;

  const clefairy = get('10460');
  const copy = layout(clefairy, clefairy.attacks[0], 'top', get('12680'),water);
  copy.players[1].active = inst(misty);
  const targetIid = copy.players[1].active.iid;
  outcomes['場上借用隱藏招式'] = hidden(copy,0) && actual(copy,0,{copyAttackChoice:{pokeIid:targetIid,attackIndex:0}}) === 70;
  const nested = layout(clefairy, clefairy.attacks[0], 'opp-copy', filler,water);
  nested.players[1].active = inst(get('17031'));
  outcomes['借到以隱藏牌庫選招的招式'] = hidden(nested,0);
  const publicCopy = make(clefairy,clefairy.attacks[0]);
  publicCopy.players[1].active = inst(filler);
  outcomes['借用固定傷害仍可預估'] = exact(publicCopy,0,20);

  const ninetales = get('13968');
  const boss = live.find(c => c.name === '老大的指令' && c.subtype === 'Supporter');
  assert.ok(boss);
  const supporterCopy = layout(ninetales,ninetales.attacks[0],'top',boss,water);
  supporterCopy.players[1].bench = [inst(filler)];
  const noSupporter = structuredClone(supporterCopy);
  const sDeck = noSupporter.players[0].deck;
  [sDeck[0],sDeck[8]] = [sDeck[8],sDeck[0]];
  const asAttack = state => M.applyAction(structuredClone(state),{ type:'ATTACK',attackIndex:0 },pool);
  assert.ok(asAttack(supporterCopy).pendingSelection,'測資的牌庫頂支援者確實會開選擇');
  assert.equal(asAttack(noSupporter).pendingSelection,null,'牌庫頂普通能量不會開選擇');
  outcomes['預估有無不提示隱藏支援者'] = hidden(supporterCopy,0) && hidden(noSupporter,0);

  const noHint = (state,index) => M.estimateShortText(M.estimateAttackDamage(state,index,pool,0)) === '';
  const hat = get('19616');
  const hatsWithEnergy = make(filler,hat.attacks[0]);
  hatsWithEnergy.players[0].active.toolAttached = inst(hat);
  hatsWithEnergy.players[0].bench = [inst(filler,{toolAttached:inst(hat)})];
  hatsWithEnergy.players[0].deck[0] = inst(water);
  const hatsWithoutEnergy = structuredClone(hatsWithEnergy);
  const hatPlayer = hatsWithoutEnergy.players[0];
  [hatPlayer.deck[0],hatPlayer.prizes[0]] = [hatPlayer.prizes[0],hatPlayer.deck[0]];
  assert.equal(M.applyAction(structuredClone(hatsWithEnergy),{type:'ATTACK',attackIndex:1},pool).pendingSelection?.effectKey,'m6-delta-gift-pick-host');
  assert.equal(M.applyAction(structuredClone(hatsWithoutEnergy),{type:'ATTACK',attackIndex:1},pool).pendingSelection,null);
  outcomes['德爾塔之禮不提示牌庫基本能量'] = hidden(hatsWithEnergy,1) && hidden(hatsWithoutEnergy,1);

  const meloetta = get('20159');
  const recruit = meloetta.attacks.findIndex(x => x.name === '歡迎曲');
  assert.ok(recruit >= 0);
  const recruitable = make(meloetta,meloetta.attacks[recruit],water);
  const missingBasic = structuredClone(recruitable);
  recruitable.players[0].deck[0] = inst(filler);
  assert.equal(M.applyAction(structuredClone(recruitable),{type:'ATTACK',attackIndex:recruit},pool).pendingSelection?.type,'deck-search');
  assert.equal(M.applyAction(structuredClone(missingBasic),{type:'ATTACK',attackIndex:recruit},pool).pendingSelection,null);
  outcomes['零傷害搜尋不以預估暴露對象'] = noHint(recruitable,recruit) && noHint(missingBasic,recruit);

  const zacian = get('12159');
  const steel = make(zacian,zacian.attacks[0]);
  steel.players[1].active.immuneToAttackDamageThisTurn = true;
  const steelWithEnergy = structuredClone(steel);
  steelWithEnergy.players[0].deck[0] = inst(energy('鋼'));
  assert.equal(M.applyAction(structuredClone(steel),{type:'ATTACK',attackIndex:0},pool).pendingSelection?.type,'deck-search');
  assert.equal(M.applyAction(structuredClone(steelWithEnergy),{type:'ATTACK',attackIndex:0},pool).pendingSelection,null);
  outcomes['免疫後零傷不提示牌庫能量'] = noHint(steel,0) && noHint(steelWithEnergy,0);
  delete steel.players[1].active.immuneToAttackDamageThisTurn;
  outcomes['鋼鐵武器的固定傷害'] = exact(steel,0,20);

  const cresselia = get('16788');
  const crescent = cresselia.attacks.findIndex(x => x.name === '弦月光芒');
  assert.ok(crescent >= 0);
  const prizeUp = make(cresselia,cresselia.attacks[crescent]);
  prizeUp.players[0].prizes.forEach(card => { card.faceUp = true; });
  outcomes['公開獎賞固定時顯示確切傷害'] = exact(prizeUp,crescent,80) && actual(prizeUp,crescent) === 80;

  const changed = new Set([
    ...cases.map(([id]) => '隱藏 ' + id), '零傷害同文案','另一座位','沒有能量仍不讀牌',
    '記憶螺旋照原來源','場上借用隱藏招式','借到以隱藏牌庫選招的招式','預估有無不提示隱藏支援者','德爾塔之禮不提示牌庫基本能量',
    '零傷害搜尋不以預估暴露對象','免疫後零傷不提示牌庫能量','公開獎賞固定時顯示確切傷害',
  ]);
  return {outcomes,changed};
}

const {outcomes,changed} = verify(await load());
for (const [label,pass] of Object.entries(outcomes)) assert.equal(pass,true,label);
console.log(`現版 ${Object.keys(outcomes).length} 項通過`);
if (hasBaseCommit(ROOT,BASE)) {
  const source = normEol(execFileSync('git',['show',BASE + ':' + FILE],{cwd:ROOT,encoding:'utf8'}));
  const old = verify(await load(source)).outcomes;
  for (const [label,pass] of Object.entries(old)) {
    assert.equal(pass,!changed.has(label),label + ' 舊版對照');
    if (changed.has(label)) console.log('  舊版反證 ' + label);
  }
} else shallowSkip('v6691 隱藏牌傷害預估','需要 v6.690 基準');

const source = normEol(readFileSync(join(ROOT,FILE),'utf8'));
const mutants = [
  ['忽略小霞的牌庫頂', "  '小霞的暴鯉龍|嘩啦嘩啦恐慌',\n", '', '隱藏 12684'],
  ['漏掉牌庫底的來源', "  '燒火蚣|蟲蟲恐慌',\n", '', '隱藏 19152'],
  ['漏掉對手手牌內容', "  '風妖精ex|奇跡棉花',\n", '', '隱藏 16515'],
  ['漏掉從對手牌庫挑招', "  '火箭隊的貓老大ex|高傲指令',\n", '', '隱藏 17031'],
  ['支援者借用未保護預估有無', "  '九尾|靈怪變化',\n", '', '預估有無不提示隱藏支援者'],
  ['使用搜尋提示暴露候選', 'pending: publicSelection,', 'pending: !!out.pendingSelection,', '零傷害搜尋不以預估暴露對象'],
  ['重排時動到原本公開的獎賞',
    'if (prizes) p.prizes = prizes.map(card => card.faceUp ? card : pooled[k++]);',
    'if (prizes) p.prizes = prizes.map((card, index) => index === 0 ? { ...card, faceUp: false } : card);', '公開獎賞固定時顯示確切傷害'],
  ['帽子附能候選未保護', "  '超級烈空坐帽子|德爾塔之禮',\n", '', '德爾塔之禮不提示牌庫基本能量'],
  ['漏看場上借招候選', 'if (!isCopyAttackKey(key) || depth >= COPY_ATTACK_MAX_DEPTH) return false;',
    'if (isCopyAttackKey(key) || depth >= COPY_ATTACK_MAX_DEPTH) return false;', '場上借用隱藏招式'],
  ['以當前持有者取代招式原來源', 'previewUsesHiddenCards(`${entry.sourceCardName}|${entry.atk.name}`, base, idx, pool)',
    'previewUsesHiddenCards(`${pool.get(active.cardId)?.name}|${entry.atk.name}`, base, idx, pool)', '記憶螺旋照原來源'],
];
for (const [label,from,to,example] of mutants) {
  assert.equal(source.split(from).length,2,label + ' 突變錨點');
  const {outcomes:mutated} = verify(await load(source.replace(from,to)));
  assert.equal(mutated[example],false,label + ' 必須翻紅');
  console.log('  突變反證 ' + label);
}
console.log(`v6.691：${changed.size} 條舊版反證、${mutants.length} 個突變，0 失敗`);
