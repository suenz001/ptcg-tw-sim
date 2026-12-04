// v6.689：用正式引擎重現兩類連續出招，依台灣官方 Q&A 驗證招式來源。
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'e27ae878f8d0dd75a41c8a7b491fdacdcefa27fc';
const read = name => JSON.parse(readFileSync(join(ROOT,'static/cards',name+'.json'),'utf8'));
const cards = read('index').flatMap(({code})=>read(code)).filter(card=>['H','I','J'].includes(card.regulationMark));
const pickCard = name => cards.find(card=>card.name === name);
const c = {
  pawmot:read('M7').find(card=>card.id==='20152'), pawmi:read('M7').find(card=>card.collectorNumber==='023/078'),
  memory:pickCard('古空棘魚'), hat:pickCard('超級烈空坐帽子'), tm:pickCard('招式學習器 螢石'),
  festival:read('SV6').find(card=>card.id==='10426'), applin:read('SV6').find(card=>card.id==='10425'), venue:pickCard('祭典會場'),
  thunder:pickCard('基本【雷】能量'), grass:pickCard('基本【草】能量'),
  volt:pickCard('伏特【雷】能量'), stadium:pickCard('戰鬥體育場'), jammer:pickCard('阻礙之塔'),
  flutter:pickCard('振翼髮'), filler:pickCard('米立龍'),
  swirlix:read('SV6').find(card=>card.id==='10465'), fan:pickCard('手持循環扇'),
  walrein:cards.find(card=>card.name==='帝牙海獅'&&card.attacks?.some(attack=>attack.name==='凍結獠牙')),
};
for(const [label, card] of Object.entries(c)) assert.ok(card?.id,label);
const target = { ...c.filler, id:'v6689-target', name:'測試靶', hp:500, weakness:null, resistance:null };
const pool = new Map([...cards,target].map(card=>[card.id,card]));

async function load(root, mutation) {
  const tmp = mkdtempSync(join(tmpdir(),'v6689-engine-'));
  const app = join(tmp,'paths.mjs'), bundle = join(tmp,'engine.mjs');
  const src = join(root,'src','lib').replace(/\\/g,'/');
  writeFileSync(app,'export const base=""; export const assets=""; export const browser=false;');
  let hits = 0;
  try {
    await build({
      stdin:{contents:`
        export {applyAction,createGame,getAvailableAttacks,getEffectiveAttacks,getRetreatBlockReason,hasPendingActions,tryPromoteToMainForFestival} from '${src}/game/engine';
        export {getAIAction} from '${src}/game/ai';
        import '${src}/game/effects';
      `,resolveDir:root,loader:'ts'}, outfile:bundle, bundle:true, format:'esm', platform:'node',
      target:'node20', alias:{'$lib':src,'$app/paths':app,'$app/environment':app}, nodePaths:[join(ROOT,'node_modules')],logLevel:'error',
      plugins:mutation?[{name:'v6689-mutation',setup(b){
        b.onLoad({filter:/(engine|festival|ai)\.ts$/},args=>{
          const name=args.path.replace(/\\/g,'/').split('/').at(-1);
          if(name!==mutation.file)return;
          const text=readFileSync(args.path,'utf8').replace(/\r\n/g,'\n');
          assert.equal(text.split(mutation.from).length,2,mutation.label+' 突變錨點');
          hits++;
          return{contents:text.replace(mutation.from,mutation.to),loader:'ts'};
        });
      }}]:[],
    });
    if(mutation)assert.equal(hits,1,mutation.label+' 必須進入真 bundle');
    return await import(pathToFileURL(bundle).href);
  } finally {rmSync(tmp,{recursive:true,force:true});}
}

function verification(M) {
  let id=0;
  const make = (card, extra={})=>({iid:'v6689-'+ ++id, cardId:card.id, damage:0,energyAttached:[],...extra});
  const deck = {name:'守衛',entries:[{cardId:c.filler.id,count:60}]};
  const mk = (active, a={}, d={}, more={})=>{
    const seed=M.createGame(deck,deck,pool,{forceLegacyOpening:true});
    const player=(i,extra)=>({...seed.players[i],active:make(target),bench:[make(c.filler)],hand:[],discard:[],
      deck:[make(c.thunder),make(c.thunder),make(c.thunder),make(c.grass),make(c.filler)],
      prizes:Array.from({length:6},()=>make(c.filler)),...extra});
    return {...seed,phase:'playing',turnPhase:'main',activePlayerIndex:0,firstPlayerIdx:0,turn:4,isFirstTurn:false,
      setupDone:[true,true],pendingPrizes:[0,0],pendingMulliganDraw:[0,0],pendingSelection:null,log:[],
      players:[player(0,{active,...a}),player(1,d)],...more};
  };
  const pawmot=(extra={})=>make(c.pawmot,{energyAttached:[make(c.thunder),make(c.thunder)],...extra});
  const dipplin=(extra={})=>make(c.festival,{energyAttached:[make(c.grass)],...extra});
  const venue=()=>({activeStadium:make(c.venue),activeStadiumOwnerIdx:1});
  const action=(state,type,fields={})=>M.applyAction(state,{type,...fields},pool);
  const attack=(state,name,fields={})=>{
    const host=state.players[state.activePlayerIndex].active;
    const attackIndex=M.getEffectiveAttacks(state,host,pool).findIndex(e=>e.atk.name===name);
    assert.ok(attackIndex>=0,' fixture 應有招式 '+name);
    return action(state,'ATTACK',{attackIndex,...fields});
  };
  const options=state=>M.getAvailableAttacks(state,pool).map(i=>M.getEffectiveAttacks(state,state.players[state.activePlayerIndex].active,pool)[i].atk.name);
  const pick=(state,...selectedIids)=>action(state,'RESOLVE_SELECTION',{selectedIids,pendingToken:state.pendingSelection?.token,senderIdx:state.pendingSelection?.actorIdx});
  const pass=state=>action(state,'END_TURN');
  const ready=state=>state.turnPhase==='main'&&!!state.festivalDancePendingSecondAttack&&!state.pendingSelection;
  const done=state=>state.turnPhase==='end'&&!state.festivalDancePendingSecondAttack;
  const damage=state=>state.players[1].active?.damage;
  const out={};
  {
    const hat=make(c.hat), host=pawmot();
    const s=action(mk(host,{hand:[hat]}),'PLAY_TRAINER',{iid:hat.iid});
    const attached=s.pendingSelection?pick(s,host.iid):s;
    assert.equal(attached.players[0].active.toolAttached?.iid,hat.iid);
    const first=attack(attached,'德爾塔之禮');
    assert.equal(first.pendingSelection?.effectKey,'m6-delta-gift-step');
    const state=pick(first,first.players[0].deck[0].iid);
    out.hatPicker=ready(state)&&state.players[0].active.energyAttached.length===3;
    out.hatSwitch=ready(state)&&damage(attack(state,'音速伏特'))===100&&done(attack(state,'音速伏特'));
    const reverse=attack(attached,'音速伏特');
    const cast=attack(reverse,'德爾塔之禮');
    out.reverse=cast.pendingSelection?.effectKey==='m6-delta-gift-step'
      &&done(pick(cast,cast.players[0].deck[0].iid));
  }
  {
    const s=mk(pawmot({evolvedFromStack:[make(c.pawmi)]}),{bench:[make(c.memory)]});
    const first=attack(s,'音速伏特');
    const second=attack(first,'快速抽出');
    out.memorySwap=ready(first)&&done(second)&&damage(second)===130&&second.players[0].hand.length===1;
    const firstBorrow=attack(s,'快速抽出');
    out.memoryTwice=ready(firstBorrow)&&damage(attack(firstBorrow,'快速抽出'))===60;
    const skip=pass(first);
    out.skip=skip.activePlayerIndex===1&&damage(skip)===100&&!skip.festivalDancePendingSecondAttack;
    const lacking={...first,players:[{...first.players[0],active:{...first.players[0].active,energyAttached:[]}},first.players[1]]};
    out.cost=options(lacking).length===0&&damage(attack(lacking,'快速抽出'))===100;
    const changed={...first,players:[{...first.players[0],active:{...first.players[0].active,iid:'same-print-different-iid'}},first.players[1]]};
    out.identity=done(M.tryPromoteToMainForFestival(changed,pool));
    const late={...first,players:[{...first.players[0],active:{...first.players[0].active,abilityNullifiedThisTurn:true}},first.players[1]]};
    out.nullified=options(late).length===0&&damage(attack(late,'快速抽出'))===100;
    const withHand={...firstBorrow,players:[{...firstBorrow.players[0],hand:[make(c.grass),make(c.filler)]},firstBorrow.players[1]]};
    const ai=M.getAIAction(withHand,pool,0);
    const afterAi=ai?.type==='ATTACK'?M.applyAction(withHand,ai,pool):withHand;
    out.ai=done(afterAi)&&damage(afterAi)===130;
  }
  {
    const s=mk(pawmot({energyAttached:[make(c.volt),make(c.thunder)]}));
    const first=attack(s,'音速伏特');
    const second=attack(first,'音速伏特');
    out.volt=damage(first)===120&&damage(second)===240&&done(second);
    out.third=attack(second,'音速伏特')===second;
    const blocked={...first,players:[{...first.players[0],active:{...first.players[0].active,attackFailureFlipCountThisTurn:1}},first.players[1]]};
    const random=Math.random;
    Math.random=()=>0.9;
    try {
      const fail=attack(blocked,'音速伏特',{_gateOnly:true});
      out.spentFailure=damage(fail)===100+20&&done(fail)&&M.tryPromoteToMainForFestival(fail,pool)===fail;
      const confused={...first,players:[{...first.players[0],active:{...first.players[0].active,status:'confused'}},first.players[1]]};
      const miss=attack(confused,'音速伏特');
      out.confusionSpent=damage(miss)===120&&miss.players[0].active.damage===30&&done(miss);
      Math.random=()=>0.1;
      const cleared=attack(blocked,'音速伏特',{_gateOnly:true});
      out.gateSuccess=ready(cleared)&&!!cleared.attackGatePassed
        &&damage(cleared)===120&&damage(attack(cleared,'音速伏特'))===240;
    } finally {Math.random=random;}
  }
  {
    const s=mk(dipplin({toolAttached:make(c.hat),evolvedFromStack:[make(c.applin)]}),{bench:[make(c.memory)]},{},venue());
    const first=attack(s,'朋友之環');
    const borrowed=M.getEffectiveAttacks(s,s.players[0].active,pool).find(e=>e.sourceCardName===c.applin.name).atk.name;
    const powered={...s,players:[{...s.players[0],active:{...s.players[0].active,energyAttached:[make(c.grass),make(c.grass),make(c.grass)]}},s.players[1]]};
    const copiedFirst=attack(powered,borrowed);
    const finished=copiedFirst.pendingSelection ? pick(copiedFirst) : copiedFirst;
    out.festivalPicker=ready(first)&&options(first).join(',')==='朋友之環';
    out.rejectToolSecond=attack(first,'德爾塔之禮')===first;
    out.rejectMemorySecond=attack(first,borrowed)===first;
    const capFirst=attack(s,'德爾塔之禮');
    out.rejectToolFirst=capFirst.pendingSelection?.effectKey==='m6-delta-gift-step'&&done(pick(capFirst,capFirst.players[0].deck[0].iid));
    out.rejectMemoryFirst=done(finished);
    out.festivalTwice=ready(first)&&done(attack(first,'朋友之環'))&&damage(attack(first,'朋友之環'))===40;
    out.noVenue=done(attack({...s,activeStadium:null},'朋友之環'));
    const legacy={...first,festivalDancePendingSecondAttack:{idx:0,attackIndex:0,originalCardId:c.festival.id}};
    out.legacy=options(legacy).join(',')==='朋友之環'&&done(attack(legacy,'朋友之環'));
    const lostVenue={...first,activeStadium:make(c.stadium)};
    out.lostVenue=options(lostVenue).length===0&&done(M.tryPromoteToMainForFestival(lostVenue,pool));
  }
  {
    const s=mk(pawmot(),{}, {active:make(target,{damage:450}),bench:[make(target)]});
    let first=attack(s,'音速伏特');
    assert.equal(first.players[1].active,null);
    out.koWait=first.turnPhase==='end'&&!!first.festivalDancePendingSecondAttack;
    if(first.pendingPrizes?.[0]) first=action(first,'TAKE_PRIZES',{count:first.pendingPrizes[0],playerIdx:0,senderIdx:0});
    const promoted=action(first,'SEND_NEW_ACTIVE',{iid:first.players[1].bench[0].iid,senderIdx:1});
    out.koResume=ready(promoted)&&damage(attack(promoted,'音速伏特'))===100;
  }
  {
    const s=mk(dipplin(),{}, {active:make(target,{damage:490}),bench:[make(c.flutter)]},venue());
    const first=attack(s,'朋友之環');
    assert.equal(first.players[1].active,null);
    const prize=first.pendingPrizes?.[0] ? action(first,'TAKE_PRIZES',{count:first.pendingPrizes[0],playerIdx:0,senderIdx:0}) : first;
    const promoted=action(prize,'SEND_NEW_ACTIVE',{iid:prize.players[1].bench[0].iid,senderIdx:1});
    out.flutterStops=done(promoted)&&promoted.players[1].active.cardId===c.flutter.id;
  }
  {
    const host=make(c.swirlix,{energyAttached:c.swirlix.attacks[0].cost.map(()=>make(pickCard('基本【超】能量')))});
    const s=mk(host,{}, {active:make(c.flutter,{damage:c.flutter.hp-20}),bench:[make(target)]},venue());
    const first=attack(s,'悄聲加害');
    assert.ok(first.pendingSelection,'悄聲加害選擇傷害指示物目標');
    const noKo=pick(first,s.players[1].bench[0].iid);
    out.flutterSurvives=done(noKo)&&noKo.players[1].active.cardId===c.flutter.id
      &&!noKo.festivalDanceUsedThisTurn?.[0];
    const ko=pick(first,s.players[1].active.iid);
    assert.equal(ko.players[1].active,null);
    const prize=ko.pendingPrizes?.[0] ? action(ko,'TAKE_PRIZES',{count:ko.pendingPrizes[0],playerIdx:0,senderIdx:0}) : ko;
    const promoted=action(prize,'SEND_NEW_ACTIVE',{iid:prize.players[1].bench[0].iid,senderIdx:1});
    out.pickerKoRecovers=ready(promoted)&&options(promoted).includes('悄聲加害');
  }
  {
    const host=pawmot({energyAttached:[make(c.thunder),make(c.thunder),make(c.thunder)]});
    const fan=make(c.fan);
    const opponent=make(c.walrein,{energyAttached:c.walrein.attacks.find(atk=>atk.name==='凍結獠牙').cost.map(type=>
      make(type==='Water'?pickCard('基本【水】能量'):c.thunder))});
    const before=mk(host,{}, {active:opponent}, {activePlayerIndex:1});
    const afflicted=pass(attack(before,'凍結獠牙'));
    assert.ok(afflicted.lowEnergyCantAttackThisTurn?.[0],'帝牙海獅先造成封鎖');
    assert.equal(afflicted.players[0].active.iid,host.iid);
    const withFan={...afflicted,players:[afflicted.players[0],{...afflicted.players[1],active:{...afflicted.players[1].active,damage:0,toolAttached:fan,cardId:target.id}}]};
    const first=attack(withFan,'音速伏特');
    assert.equal(first.pendingSelection?.effectKey,'cycle-fan-step1-pick-energy');
    const selectEnergy=pick(first,host.energyAttached[0].iid);
    assert.equal(selectEnergy.pendingSelection?.effectKey,'cycle-fan-step2-place-energy');
    const resolved=pick(selectEnergy,first.players[0].bench[0].iid);
    assert.equal(resolved.players[0].active.energyAttached.length,2);
    assert.equal(resolved.players[0].bench[0].energyAttached[0].iid,host.energyAttached[0].iid);
    out.fanStopsLocked=done(resolved)&&options(resolved).length===0&&M.tryPromoteToMainForFestival(resolved,pool)===resolved;
    const {lowEnergyCantAttackThisTurn:unused,...withoutLock}=withFan;
    const free=attack(withoutLock,'音速伏特');
    const reduced=pick(pick(free,host.energyAttached[0].iid),free.players[0].bench[0].iid);
    out.fanAllowsAffordable=ready(reduced)&&damage(attack(reduced,'音速伏特'))===200;
    const reopened={...reduced,lowEnergyCantAttackThisTurn:[true,false]};
    out.directLock=options(reopened).length===0&&done(attack(reopened,'音速伏特'));
    const legalRetreat=mk(host);
    const second=attack(legalRetreat,'音速伏特');
    const newActiveIid=legalRetreat.players[0].bench[0].iid;
    const allowed=action(legalRetreat,'RETREAT',{newActiveIid});
    const denied=action(second,'RETREAT',{newActiveIid});
    out.retreatState=allowed.players[0].active.iid===newActiveIid
      &&ready(second)&&denied.players[0].active.iid===host.iid&&denied.pendingSelection===null;
    out.retreatUI=ready(second)&&M.getRetreatBlockReason(legalRetreat,pool)===null
      &&M.getRetreatBlockReason(second,pool)==='第 2 次招式期間無法撤退';
  }
  {
    const host=pawmot({toolAttached:make(c.hat)});
    const s=mk(host,{}, {active:make(target,{toolAttached:make(c.fan)})});
    const first=attack(s,'音速伏特');
    const moving=pick(first,host.energyAttached[0].iid);
    assert.equal(moving.pendingSelection?.effectKey,'cycle-fan-step2-place-energy');
    const partial=new Map(pool);
    partial.delete(c.hat.id);
    const wait=M.applyAction(moving,{type:'RESOLVE_SELECTION',senderIdx:1,
      pendingToken:moving.pendingSelection.token,selectedIids:[s.players[0].bench[0].iid]},partial);
    const hydrated=M.tryPromoteToMainForFestival(wait,pool);
    out.missingFieldCard=wait.turnPhase==='end'&&!wait.pendingSelection&&!!wait.festivalDancePendingSecondAttack
      &&M.hasPendingActions(wait,true)&&!M.hasPendingActions(wait)&&pass(wait).activePlayerIndex===1
      &&M.tryPromoteToMainForFestival(wait,partial)===wait
      &&ready(hydrated)&&options(hydrated).join(',')==='德爾塔之禮';
    const hiddenDeckCard=make({id:'only-in-hidden-zone'});
    const completeField={...wait,players:[{...wait.players[0],deck:[hiddenDeckCard,...wait.players[0].deck]},wait.players[1]]};
    out.recheckOnlyField=ready(M.tryPromoteToMainForFestival(completeField,pool));
  }
  {
    const hosts=cards.filter(card=>card.abilities?.some(a=>a.name==='祭典樂舞'));
    assert.equal(new Set(hosts.map(card=>card.name)).size,4);
    const basicCost={Grass:c.grass,Lightning:c.thunder,Colorless:c.grass,Psychic:pickCard('基本【超】能量')};
    for(const host of hosts){
      const printed=host.attacks[0];
      const active=make(host,{energyAttached:printed.cost.map(type=>make(basicCost[type])),toolAttached:make(c.hat)});
      const first=attack(mk(active,{bench:[make(c.filler)]},{},venue()),printed.name);
      const after=first.pendingSelection?pick(first,first.players[1].active.iid):first;
      out['printed-'+host.id]=ready(after)&&options(after).includes(printed.name);
      out['tool-'+host.id]=ready(after)&&!options(after).includes('德爾塔之禮');
    }
  }
  return out;
}

const allFestivalIds=cards.filter(card=>card.abilities?.some(a=>a.name==='祭典樂舞')).map(card=>card.id);
const diffs = [...allFestivalIds.map(id=>'tool-'+id),'hatSwitch','reverse','memorySwap','identity','nullified','ai','spentFailure','confusionSpent',
  'festivalPicker','rejectToolSecond','rejectMemorySecond','rejectToolFirst','rejectMemoryFirst','legacy','lostVenue','pickerKoRecovers','fanStopsLocked','directLock','retreatUI','missingFieldCard'];
const controls = [...allFestivalIds.map(id=>'printed-'+id),'flutterStops','hatPicker','memoryTwice','skip','cost','volt','third','festivalTwice','noVenue','koWait','koResume','flutterSurvives','fanAllowsAffordable','retreatState','gateSuccess','recheckOnlyField'];
function assertCase(answers,name){assert.equal(answers[name],true,name);}
const current=verification(await load(ROOT));
for(const k of [...diffs,...controls]) assertCase(current,k);
console.log(`現版行為 ${diffs.length+controls.length} 通過`);
if (hasBaseCommit(ROOT,BASE_SHA)) {
  const archive=mkdtempSync(join(tmpdir(),'v6689-base-'));
  try {
    extractBaseArchive(ROOT,BASE_SHA,['src'],archive);
    const old=verification(await load(archive));
    for(const k of diffs) {assert.equal(old[k],false,'舊版應逐項翻紅 '+k);console.log('  舊版反證 '+k);}
    for(const k of controls) assertCase(old,k);
    console.log(`舊版正對照 ${controls.length} 通過`);
  } finally {rmSync(archive,{recursive:true,force:true});}
} else shallowSkip('v6689 基準反證','需要 v6.688 目標 commit');

const mutations=[
  {label:'二連打退回鎖同招',file:'festival.ts',from:'return source !== null && sourceAllowsAttack(state, idx, pool, source, attackIndex);',to:'return source !== null && state.festivalDancePendingSecondAttack?.attackIndex === attackIndex;',case:'hatSwitch'},
  {label:'祭典外借判準放寬',file:'festival.ts',from:'return attackIndex === undefined || isPrintedAttack(state, idx, pool, attackIndex);',to:'return true;',case:'rejectToolFirst'},
  {label:'權威入口未查可選招式',file:'engine.ts',from:'if (!canSelectDoubleAttack(state, aIdx, pool, action.attackIndex)) return state;',to:'',case:'rejectToolSecond'},
  {label:'候選入口未查可選招式',file:'engine.ts',from:'if (!canSelectDoubleAttack(state, state.activePlayerIndex, pool, i)) return -1;',to:'',case:'festivalPicker'},
  {label:'第二次攻擊失敗未消耗',file:'engine.ts',from:"addLog(spendSecondAttack({ ...s, players, turnPhase: 'end' }, aIdx), '干擾命中判定：",to:"addLog({ ...s, players, turnPhase: 'end' }, '干擾命中判定：",case:'spentFailure'},
  {label:'未結算便判斷特性是否生效',file:'engine.ts',from:'if (!source) return state;\n  const next: GameState',to:'if (!source || !pendingDoubleAttackSource({ ...state, festivalDancePendingSecondAttack: { idx, attackIndex, originalCardId: active.cardId, sourceName: source } }, idx, pool)) return state;\n  const next: GameState',case:'pickerKoRecovers'},
  {label:'漏判連擊沒有合法招式',file:'engine.ts',from:'if (getAvailableAttacks(ready, pool).length === 0)',to:'if (false)',case:'fanStopsLocked'},
  {label:'缺場上卡片時直接結算',file:'engine.ts',from:'if (collectStateCardIds(state, true).some(id => !pool.has(id))) return state;',to:'',case:'missingFieldCard'},
  {label:'待開窗時提早自動結束',file:'engine.ts',from:"(includeSecondAttack && state.turnPhase === 'end' && !!state.festivalDancePendingSecondAttack) ||",to:'',case:'missingFieldCard'},
  {label:'把始終受封的首招誤認為已使用',file:'engine.ts',from:'pendingDoubleAttackSource(next, idx, pool) ? markFirstRepeatAttackUsed(next, idx) : next',to:'markFirstRepeatAttackUsed(next, idx)',case:'flutterSurvives'},
  {label:'撤退 UI 未檢查連擊',file:'engine.ts',from:"if (state.festivalDancePendingSecondAttack) return '第 2 次招式期間無法撤退';",to:'',case:'retreatUI'},
  {label:'忽略同卡號但非原本寶可夢',file:'festival.ts',from:'|| (pending.originalIid !== undefined && active.iid !== pending.originalIid)',to:'',case:'identity'},
];
for(const m of mutations){
  assert.equal(verification(await load(ROOT,m))[m.case],false,m.label+' 未被驗出');
  console.log('  突變反證 '+m.label);
}
console.log(`test-v6689-double-attack: ${diffs.length+controls.length} current pass, ${mutations.length} mutations, 0 fail`);
