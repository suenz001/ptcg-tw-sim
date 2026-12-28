// v6.732：實跑兩種復盤寫入及索引註冊，永久保存且原查詢索引保留。
import './lib/v6773-server-globals.mjs';   // v6.773 補丁最上層的共用函式
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6732IfPresent, revertV6732Tail } from './lib/revert-v6732-permanent-tourn-replays.mjs';
import { NEW_TAIL_SHA_V6773, NEW_TEV_SHA_V6773, NEW_TEV_LEN_V6773 } from './lib/tourn-fp-v6773.mjs';
const root = fileURLToPath(new URL('..',import.meta.url));
const path = 'oracle-admin/server_admin_patch.js';
const baseArg=process.argv.find(x=>x.startsWith('--src-base='));
const source=normEol(readFileSync(join(baseArg?baseArg.slice(11):root,path),'utf8'));
const TAIL="app.get('/api/tournament", TEV="const TEVENTS = db.collection('tournamentEvents');";
const sha = x => createHash('sha256').update(x).digest('hex');
const gs={phase:'playing',turn:2,activePlayerIndex:0,log:[{message:'測試'}],players:[]};
async function readWriters(src) {
  const calls={turns:{indexes:[],writes:[]},steps:{indexes:[],writes:[]}};
  const db={collection(name){
    const c=name==='tournamentReplayTurns'?calls.turns:calls.steps;
    return {
      async createIndex(key,options){c.indexes.push({key,options});},
      async updateOne(filter,update,options){c.writes.push({filter,update,options});},
      async insertOne(doc){c.writes.push(doc);},
    };
  }};
  const turnSrc=src.slice(src.indexOf("const TREPLAY = db.collection('tournamentReplayTurns');"),src.indexOf("    try { await TMATCH.createIndex({ eventId: 1 });"));
  const stepSrc=src.slice(src.indexOf("const TREPSTEP = db.collection('tournamentReplaySteps');"),src.indexOf('    function _rsSweep('));
  const turn=new Function('db',turnSrc+'\nreturn snapshotTurn;')(db);
  turn('m','e',gs);turn('m','e',{...gs,phase:'game-over'});
  const api=await new Function('db','Buffer', 'return (async()=>{'+stepSrc+'\nreturn {_rsBuf,tReplayStepsFlush};})();')(db,Buffer);
  api._rsBuf.set('m',{eventId:'e',ended:true,steps:[{ver:12,at:1234,state:gs},{ver:13,at:1235,state:gs}]});
  await api.tReplayStepsFlush('m');
  return calls;
}
const labels=[
  '半回合只建立 matchId 讀取索引',
  '逐動作只建立 matchId＋firstVer 讀取索引',
  '半回合寫入不含過期欄位且仍用冪等 upsert',
  '逐動作寫入不含過期欄位且 gzip 資料完整',
];
function verify(c){
  return [
    c.turns.indexes.length===1&&c.turns.indexes[0].key.matchId===1&&!Object.hasOwn(c.turns.indexes[0].options||{},'expireAfterSeconds'),
    c.steps.indexes.length===1&&c.steps.indexes[0].key.matchId===1&&c.steps.indexes[0].key.firstVer===1&&!Object.hasOwn(c.steps.indexes[0].options||{},'expireAfterSeconds'),
    c.turns.writes.length===1&&!Object.hasOwn(c.turns.writes[0].update.$setOnInsert,'expireAt')&&c.turns.writes[0].options.upsert===true&&c.turns.writes[0].filter._id==='m_t2_p0'&&c.turns.writes[0].update.$setOnInsert.state.log.length===0,
    c.steps.writes.length===1&&!Object.hasOwn(c.steps.writes[0],'expireAt')&&c.steps.writes[0].matchId==='m'&&c.steps.writes[0].n===2&&JSON.parse(gunzipSync(c.steps.writes[0].gz).toString('utf8'))[1].ver===13,
  ];
}
let fails=0;
function check(label,result){console.log((result?'PASS ':'FAIL ')+label);if(!result)fails++;}
const flags=verify(await readWriters(source));
for(let i=0;i<labels.length;i++)check(labels[i],flags[i]);
if(!baseArg){
  const mutations=[
    ["TReplay TTL","TREPLAY.createIndex({ matchId: 1 })","TREPLAY.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });\n    TREPLAY.createIndex({ matchId: 1 })",0],
    ["TRepStep TTL","TREPSTEP.createIndex({ matchId: 1, firstVer: 1 })","TREPSTEP.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 });\n    TREPSTEP.createIndex({ matchId: 1, firstVer: 1 })",1],
    ["回復半回合到期時間","logLen, state, createdAt: Date.now() }","logLen, state, createdAt: Date.now(), expireAt: new Date() }",2],
    ["回復逐動作到期時間","at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,","at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz, expireAt: new Date(),",3],
    ["逐動作索引遺漏 firstVer","TREPSTEP.createIndex({ matchId: 1, firstVer: 1 })","TREPSTEP.createIndex({ matchId: 1 })",1],
  ];
  for(const [label,from,to,i] of mutations){assert.ok(source.includes(from));check('突變 '+label,!verify(await readWriters(source.replace(from,to)))[i]);}
  const tail=source.slice(source.indexOf(TAIL)),tev=source.slice(source.indexOf(TEV));
  check('現行錦標賽指紋',sha(tail)===NEW_TAIL_SHA_V6773&&sha(tev)===NEW_TEV_SHA_V6773&&tev.length===NEW_TEV_LEN_V6773);
  const base='7a7f8ef8b53c4b599a47aa24a5e78d3bdda8bdbd';
  if(!hasBaseCommit(root,base))shallowSkip('v6732 歷史對照','真突變仍驗證舊 TTL 路徑');
  else{
    const b=readBaseBlob(root,base,path);
    assert.ok(b.ok);
    const old=normEol(b.out);
    const oldFlags=verify(await readWriters(old));
    for(let i=0;i<labels.length;i++)check('HEAD-FAIL '+labels[i],!oldFlags[i]);
    check('整檔及錦標賽尾段逐位元還原',revertV6732IfPresent(path,source)===old&&revertV6732Tail(tail)===old.slice(old.indexOf(TAIL)));
    check('舊版還原 no-op',revertV6732IfPresent(path,old)===old);
  }
}
console.log('v6732 '+fails+' 失敗');process.exitCode=fails?1:0;
