/** v6.691：借招的額外能量判定以實際宣告的招式費用為準。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = '7008de61b1472b986b347894663a559c4d3f6615';
const gameDir = 'src/lib/game/';
const engine = gameDir + 'engine.ts';
const drillFile = gameDir + 'effects/cards/m5_preview.ts';
const spearFile = gameDir + 'effects/cards/v155_attacks.ts';
const vineFile = gameDir + 'effects/cards/v2560_i_wave6_complex.ts';
const pressureFile = gameDir + 'effects/cards/v2600_i_wave10_conditional.ts';
const copyFile = gameDir + 'copy-attack.ts';
const sources = [engine, drillFile, spearFile, vineFile, pressureFile];

const read = name => JSON.parse(readFileSync(join(root, 'static/cards', name + '.json'), 'utf8'));
const cards = read('index').flatMap(({ code }) => read(code));
const pool = new Map(cards.map(c => [c.id, c]));
const get = id => {
  const card = pool.get(id);
  assert.ok(card, '卡表缺少 ' + id);
  return card;
};
const byName = name => get(cards.find(card => card.name === name)?.id);
const dark = byName('基本【惡】能量'), psychic = byName('基本【超】能量');
const grass = byName('基本【草】能量'), metal = byName('基本【鋼】能量');
const lightning = byName('基本【雷】能量'), burning = byName('燃火能量');
const amplifier = byName('反擊增幅器');
const malamar = get('20179'), drill = get('19207'), clefable = get('10460');
const slowking = get('10934'), spear = get('18452'), vine = get('14022');
const pressure = get('13070'), highVoltage = get('12693');
const filler = { ...get('9824'), id: 'v6691-surplus-target', hp: 600, weakness: null, resistance: null };
pool.set(filler.id, filler);
const raised = card => {
  const target = { ...card, id: 'v6691-high-hp-' + card.id, hp: 600 };
  pool.set(target.id, target);
  return target;
};
const highVoltageTarget = raised(highVoltage), spearTarget = raised(spear), vineTarget = raised(vine);
// 換牌面順序只為證明宣告索引不必為 0，保留其餘烏賊王資料與效果登記。
const reorderedMalamar = { ...malamar, id:'v6691-malamar-reordered', attacks:[...malamar.attacks].reverse() };
pool.set(reorderedMalamar.id,reorderedMalamar);

async function load(overlay = {}, must = Object.keys(overlay)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6691-surplus-'));
  const bundle = join(tmp, 'engine.mjs'), app = join(tmp, 'app.mjs');
  const src = join(root, 'src/lib').replace(/\\/g, '/');
  const loaded = new Set();
  try {
    writeFileSync(app, 'export const base=""; export const assets=""; export const browser=false;');
    await build({
      stdin: { contents: 'export {applyAction,createGame,getEffectiveAttacks} from "./src/lib/game/engine"; import "./src/lib/game/effects";',
        resolveDir: root, loader: 'ts' },
      outfile: bundle, bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'error',
      alias: { '$lib': src, '$app/paths': app, '$app/environment': app },
      plugins: [{ name: 'surplus-overlay', setup(b) {
        b.onLoad({ filter: /\.ts$/ }, ({ path }) => {
          const key = relative(root, path).replace(/\\/g,'/');
          if (!Object.hasOwn(overlay, key)) return;
          loaded.add(key);
          return { contents: overlay[key], loader: 'ts' };
        });
      }}],
    });
    assert.deepEqual(must.filter(f => !loaded.has(f)), [], '指定變體都必須進入實際引擎');
    return await import(pathToFileURL(bundle).href);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

function verify(M) {
  let sequence = 0;
  const inst = (card, extra = {}) => ({ iid: 'surplus-' + ++sequence, cardId: card.id, damage: 0, energyAttached: [], ...extra });
  const many = (n, card) => Array.from({length:n}, () => inst(card));
  const spec = { name:'守衛',entries:[{cardId:filler.id,count:60}] };
  function setup(host, attached, defender, opts = {}) {
    const seed = M.createGame(spec, spec, pool, { forceLegacyOpening:true });
    const player = i => ({...seed.players[i], active:inst(i ? defender : host), bench:[inst(filler)], hand:[],
      discard:[], deck:many(20,filler), prizes:many(i ? 4 : 6,dark)});
    const players = [player(0),player(1)];
    players[0].active = inst(host,{energyAttached:attached.map(c=>inst(c)), ...opts});
    return {...seed, players, phase:'playing',turnPhase:'main',activePlayerIndex:0,firstPlayerIdx:0,turn:5,
      isFirstTurn:false,setupDone:[true,true],pendingPrizes:[0,0],pendingSelection:null,log:[]};
  }
  function attack(s, name, choices = []) {
    const attackIndex = M.getEffectiveAttacks(s,s.players[0].active,pool).findIndex(({ atk })=>atk.name===name);
    assert.ok(attackIndex >= 0,name);
    return M.applyAction(s,{ type:'ATTACK',attackIndex, ...(choices.length
      ? { copyAttackChoice:choices[0],copyAttackChain:choices.slice(1) } : {}) },pool);
  }
  const target = (s, card, name) => ({ pokeIid:s.players[1].active.iid, attackIndex:card.attacks.findIndex(at=>at.name===name) });
  const borrowed = (host, name, source, move, energies, opts) => {
    const s = setup(host,energies,source,opts);
    return attack(s,name,[target(s,source,move)]);
  };
  const damage = s => s.players[1].active?.damage;
  const clef = (source, move, energies, opts) => borrowed(clefable,'揮指',source,move,energies,opts);
  const drillByMalamar = (energies, opts) => borrowed(malamar,'技能操控',drill,'極限鑽',energies,opts);
  const energyTax = {attackCostIncreaseColorlessThisTurn:1};
  const boost = {toolAttached:inst(amplifier)};
  const nested = energies => {
    const s = setup(slowking,energies,drill);
    s.players[0].deck[0] = inst(malamar);
    return attack(s,'耀閃挑戰',[
      {pokeIid:s.players[0].deck[0].iid,attackIndex:0},
      target(s,drill,'極限鑽'),
    ]);
  };
  const post = clef(spearTarget,'精神尖槍',[dark,dark,dark,dark]);
  const pending = post.pendingSelection;
  const finished = pending?.effectKey === 'bench-hit-N' ? M.applyAction(post,{
    type:'RESOLVE_SELECTION', effectKey:pending.effectKey, pendingToken:pending.token,
    actorIdx:0, selectedIids:[post.players[1].bench[0].iid],
  },pool) : post;
  const fixed = {
    '官方：燃火能量技能操控借極限鑽造成 330': damage(drillByMalamar([burning])) === 330,
    '三顆基本能量也達到 330': damage(drillByMalamar([dark,dark,dark])) === 330,
    '加費後四個單位達標': damage(drillByMalamar([burning,dark],energyTax)) === 330,
    '有效反擊增幅器讓兩個單位達標': damage(drillByMalamar([dark,dark],boost)) === 330,
    '揮指的兩個費用加二才能借到 330': damage(clef(drill,'極限鑽',[dark,dark,dark,dark])) === 330,
    '耀閃挑戰跨兩層：四個單位可以增傷': damage(nested([psychic,burning])) === 330,
    '皮可西借肌力鞭打有 260': damage(clef(vineTarget,'肌力鞭打',[dark,dark,dark,dark])) === 260,
    '皮可西借高電壓壓制有 280': damage(clef(highVoltageTarget,'高電壓壓制',[dark,dark,dark,dark])) === 280,
    '皮可西減費借力量壓制有 160': damage(clef(pressure,'力量壓制',[dark,dark,dark],boost)) === 160,
    '借精神尖槍四個單位會選擇備戰並造成 120': damage(post)===120
      && pending?.effectKey==='bench-hit-N' && finished.players[1].bench[0].damage===120,
    '宣告位置不是第一招時仍依該招費用': damage(borrowed(reorderedMalamar,'技能操控',drill,'極限鑽',[burning])) === 330,
  };
  const controls = {
    '兩層借招不把中間的技能操控 1 個當費用': damage(nested([psychic,dark,dark])) === 200,
    '精神尖槍三個單位未過門檻': clef(spearTarget,'精神尖槍',[dark,dark,dark]).pendingSelection == null,
    '未達技能操控費用拒絕招式': damage(drillByMalamar([])) === 0,
    '兩個單位只打 200': damage(drillByMalamar([dark,dark])) === 200,
    '附三個單位但增加一個費用只打 200': damage(drillByMalamar([burning],energyTax)) === 200,
    '原版極限鑽仍要有五個單位才增傷': damage(attack(setup(drill,[metal,metal,metal,metal],filler),'極限鑽')) === 200
      && damage(attack(setup(drill,[metal,metal,metal,metal,metal],filler),'極限鑽')) === 330,
    '電擊魔獸原招依官方的反擊增幅器加傷': damage(attack(setup(highVoltage,[lightning,lightning,lightning,lightning],filler,boost),'高電壓壓制')) === 280,
    '代歐奇希斯原招全超費用不能用反擊增幅器扣減': attack(setup(spear,[psychic,psychic,psychic,psychic],filler,boost),'精神尖槍').pendingSelection == null,
    '原招肌力鞭打仍按原費計算': damage(attack(setup(vine,[grass,grass,grass,grass,grass],filler),'肌力鞭打')) === 120,
  };
  return { fixed, controls };
}

const sourceFor = f => normEol(readFileSync(join(root,f),'utf8'));
const {fixed,controls} = verify(await load());
const outcomes = {...fixed,...controls};
for (const [label,pass] of Object.entries(outcomes)) assert.equal(pass,true,label);
console.log(Object.keys(outcomes).length + ' 項現版攻擊行為通過');
const changed = new Set(Object.keys(fixed));
if (hasBaseCommit(root,base)) {
  // v6.771：整個 src/lib/game 一起換成舊版（只換幾個檔會和新的匯入對不起來）
  const oldFiles = execFileSync('git',['ls-tree','-r','--name-only',base,gameDir],{cwd:root,encoding:'utf8'}).split('\n').filter(f=>f.endsWith('.ts'));
  const overlay = Object.fromEntries(oldFiles.map(f=>[f,normEol(execFileSync('git',['show',base+':'+f],{cwd:root,encoding:'utf8',maxBuffer:64*1024**2}))]));
  const old = verify(await load(overlay, sources));
  for (const [label,pass] of Object.entries({...old.fixed,...old.controls})) {
    assert.equal(pass,!changed.has(label),label + ' 舊版對照');
    if (changed.has(label)) console.log('  舊版反證 ' + label);
  }
} else shallowSkip('v6.691 宣告招式費用','需要 v6.690 基準');

const mutations = [
  [drillFile,"'極限鑽', pool, 3, action?.attackIndex","'極限鑽', pool, 3",'官方：燃火能量技能操控借極限鑽造成 330'],
  [spearFile,"'精神尖槍', pool, 3, action?.attackIndex","'精神尖槍', pool, 3",'借精神尖槍四個單位會選擇備戰並造成 120'],
  [vineFile,"'肌力鞭打', pool, 4, action?.attackIndex","'肌力鞭打', pool, 4",'皮可西借肌力鞭打有 260'],
  [pressureFile,"label, pool, costCount, action?.attackIndex","label, pool, costCount",'皮可西借高電壓壓制有 280'],
  [engine,"? attacks.find(x => x.atk.name === attackName)\n    : attacks[declaredAttackIndex]", "? attacks.find(x => x.atk.name === attackName)\n    : attacks.find(x => x.atk.name === attackName)",'官方：燃火能量技能操控借極限鑽造成 330'],
  [copyFile,"const next: Record<string, unknown> = { ...base };","const next: Record<string, unknown> = { ...base }; if (base.attackIndex !== undefined) next.attackIndex = undefined;",'耀閃挑戰跨兩層：四個單位可以增傷'],
];
for (const [path,from,to,label] of mutations) {
  const src = sourceFor(path);
  assert.equal(src.split(from).length,2,path+' 突變錨點');
  const mutated = verify(await load({[path]:src.replace(from,to)}));
  assert.equal(mutated.fixed[label],false,'突變應翻紅 '+label);
  console.log('  突變反證 '+label);
}
console.log(changed.size + ' 條舊版反證、' + mutations.length + ' 個突變完成');
