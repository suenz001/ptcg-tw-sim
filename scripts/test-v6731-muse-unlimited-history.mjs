// v6.731：取消歷史日期門檻，測試沿用上一版的記憶體查詢與真路由。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const root=fileURLToPath(new URL('..',import.meta.url));
const base=process.argv.find(a=>a.startsWith('--src-base='));
const read=path=>normEol(readFileSync(join(root,path),'utf8'));
const serverPath='oracle-admin/server_admin_patch.js';
const gatewayPath='docs/muse-readonly/ptcg-ro-battle.mjs.txt';
const server=base?normEol(readFileSync(join(base.slice(11),serverPath),'utf8')):read(serverPath);
const gateway=base?normEol(readFileSync(join(base.slice(11),gatewayPath),'utf8')):read(gatewayPath);
const oldGuard=read('scripts/test-v6730-muse-tourn-pages.mjs');
const fixtureSrc=oldGuard.slice(oldGuard.indexOf('const epoch ='),oldGuard.indexOf('const data = [archive'));
function block(src,tag) {
  const a=src.indexOf('// >>> '+tag), b=src.indexOf('// <<< '+tag);
  return a>=0&&b>a?src.slice(a,b):'';
}
const {setup,epoch,match,archive,listPath,accessPath,stepsPath,token}=new Function('block',fixtureSrc+
  '\nreturn {setup,epoch,match,archive,listPath,accessPath,stepsPath,token};')(block);
const DAY=86400000;
const old=(id,days,items=[match(0)])=>({...archive(id,items),finishedAt:epoch-days*DAY});
const archives=[old('recent',2),old('mid',45),old('older',95),old('oldest',190,[match(0),match(1,'A',{status:'playing'})]),old('future',-1)];
const cases=[
  ['A1 days=all 讀全部歷史並保留索引、頁面上限',async s=>{
    const r=await s.request(listPath,{days:'all',limit:'10'});
    return r.status===200&&r.body?.since===0&&r.body.days==='all'&&
      r.body.matches.map(m=>m.eventId).join(',')==='recent,mid,older,oldest'&&
      s.queries[0]?.hint==='ro_tourn_finished_at_id'&&s.queries[0]?.limit===5;
  }],
  ['A2 days=180 可查超過30天',async s=>{
    const r=await s.request(listPath,{days:'180',limit:'10'});
    return r.status===200&&r.body?.matches?.map(m=>m.eventId).join(',')==='recent,mid,older';
  }],
  ['A3 明確查詢過去時間範圍與 since=0',async s=>{
    const r=await s.request(listPath,{since:String(epoch-200*DAY),until:String(epoch-80*DAY)});
    const z=await s.request(listPath,{since:'0',until:String(epoch-80*DAY)});
    return r.status===200&&z.status===200&&r.body.matches.map(m=>m.eventId).join(',')==='older,oldest'&&z.body.since===0&&z.body.matches.length===2;
  }],
  ['A4 舊資料游標可續頁，區間不漂移',async s=>{
    const a=await s.request(listPath,{days:'all',limit:'2'});
    if(a.status!==200||!a.body?.nextCursor)return false;
    const b=await s.request(listPath,{days:'all',limit:'2',since:String(a.body.since),until:String(a.body.until),cursor:a.body.nextCursor});
    return b.status===200&&b.body.since===0&&b.body.until===a.body.until&&
      a.body.matches.map(m=>m.eventId).join(',')==='recent,mid'&&b.body.matches.map(m=>m.eventId).join(',')==='older,oldest';
  }],
  ['A5 預設七天，非法日期、重複值拒絕',async s=>{
    const a=await s.request(listPath);
    if(a.status!==200||a.body.days!==7||a.body.matches.length!==1)return false;
    for(const q of [{days:'0'},{days:'-1'},{days:['all','7']},{days:'x'},{since:'-1'},{since:String(epoch),until:String(epoch-1)},{until:String(epoch+DAY)}]){
      if((await s.request(listPath,q)).status!==400)return false;
    }
    return true;
  }],
  ['B1 超過90天的歸檔對局可以讀取，未知、未完成及未來對局拒絕',async s=>{
    const a=await s.request(accessPath,{matchId:'oldest_r1_m0'});
    const b=await s.request(accessPath,{matchId:'future_r1_m0'});
    const c=await s.request(accessPath,{matchId:'missing_r1_m0'});
    const d=await s.request(accessPath,{matchId:'oldest_r1_m1'});
    return a.status===200&&b.status===404&&c.status===404&&d.status===404&&s.queries.every(x=>x.options.hint==='_id_');
  }],
  ['B2 已不存在的逐動作快照明確標 available=false',async s=>{
    const r=await s.request(stepsPath,{matchId:'oldest_r1_m0'});
    return r.status===200&&r.body.available===false&&r.body.batches.length===0&&s.queries.at(-1).hint==='matchId_1_firstVer_1';
  }],
  ['B3 舊步驟仍存在可正常取出',async s=>{
    const r=await s.request(stepsPath,{matchId:'mid_r1_m0'});
    return r.status===200&&r.body.available===true&&r.body.batches.length===1;
  }],
  ['C1 尖峰及外部權杖均拒絕，零查詢',async s=>{
    const peak=await s.request(listPath,{days:'all'},{now:Date.UTC(2026,11,18,10,30)});
    const proxy=await s.request(listPath,{days:'all'},{headers:{'x-ptcg-readonly-stats':token,'x-forwarded-for':'127.0.0.1'}});
    return peak.status===403&&proxy.status===401&&s.queries.length===0;
  }],
];
const run=(src,i)=>cases[i][1](setup(src,archives,i===6?[]:undefined));

// 真 helper 的 main 在假 HTTP 下執行；無主機、無權杖。
async function gatewayRun(src,q,{oldServer=false,clamped=false,cmd='matches',batches=[]}={}) {
  const querySrc=src.slice(src.indexOf('function matchesQuery'),src.indexOf('async function main'));
  const mainSrc=src.slice(src.indexOf('async function main'),src.lastIndexOf('main().catch'));
  const fail=msg=>{throw new Error(msg);};
  const requests=[];
  const legacyMissing=e=>e?.status===404;
  const oldError=Object.assign(new Error('old server'),{status:404});
  const out=x=>x;
  const get=async p=>{requests.push(p);if(oldServer)throw oldError;return cmd==='steps'?{roBattle:2,matchId:q,batches}:{roBattle:2,matches:[],since:clamped?epoch-30*DAY:0,days:'all'};};
  const args=['MATCH_QUERY_KEYS','fail','process','offPeakOrDie','gap','get','out','scrub','legacyMissing','RO_LEGACY_MAX_DAYS','RO_MAX_DAYS','RO_MAX_LIST','RO_MAX_EVENTS','recentEvents','champions','sleep','Date','MATCH_ID_RE','zlib','MAX_RESPONSE_BYTES'];
  const source=querySrc.replace(/function legacyMissing\([^]*?\}\n/,'')+mainSrc+'\nreturn main();';
  try {
    const result=await new Function(...args,source)(
      new Set(['source','days','limit','since','until','offset','cursor','archetype','onlyWins']),fail,{argv:['node','helper',cmd,q]},
      ()=>{},async()=>{},get,out,x=>x,legacyMissing,30,30,200,20,()=>[],async()=>[],async()=>{},Date,
      /^([A-Za-z0-9_-]{1,100})_r([0-9]{1,3})_m([0-9]{1,4})$/,{gunzipSync},64*1024*1024);
    return {result,requests};
  }catch(e){return {error:String(e.message),requests};}
}
async function gatewayAll(src) {
  const r=await gatewayRun(src,'/api/ro/battle-matches?days=all&limit=10');
  return r.result?.apiVersion===2&&r.requests[0]?.includes('days=all');
}
async function gatewayOld(src) {
  const r=await gatewayRun(src,'/api/ro/battle-matches?days=all&limit=10',{oldServer:true});
  return r.error?.includes('更新伺服器')&&r.requests.length===1;
}

async function gatewayClamped(src) {
  const q='/api/ro/battle-matches?since=0&limit=10';
  const a=await gatewayRun(src,q,{clamped:true});
  const b=await gatewayRun(src,q);
  return a.error?.includes('更新伺服器')&&b.result?.since===0;
}
async function gatewaySteps(src) {
  const a=await gatewayRun(src,'oldest_r1_m0',{cmd:'steps'});
  const b=await gatewayRun(src,'mid_r1_m0',{cmd:'steps',batches:[gzipSync('[{"v":1}]').toString('base64')]});
  return a.result?.available===false&&a.result?.steps?.length===0&&b.result?.available===true&&b.result?.steps?.[0]?.v===1;
}

let failures=0;
async function check(label,fn){let ok=false;try{ok=await fn();}catch(e){console.log(e.message);}console.log((ok?'PASS ':'FAIL ')+label);if(!ok)failures++;}
for(let i=0;i<cases.length;i++)await check(cases[i][0],()=>run(server,i));
await check('D1 gateway 轉送 days=all',()=>gatewayAll(gateway));
await check('D2 未部署新版時拒絕假裝提供完整歷史',()=>gatewayOld(gateway));
await check('D3 舊站200但縮短 since 時明確拒絕，新站完整區間正常',()=>gatewayClamped(gateway));
await check('D4 gateway 空步驟與正常步驟明確 available',()=>gatewaySteps(gateway));

if(!base){
  const mutations=[
    ['移除 all 支援',"q.days === 'all' ? 'all' : num('days', 7, Number.MAX_SAFE_INTEGER)","num('days', 7, Number.MAX_SAFE_INTEGER)",0],
    ['恢復數字天數30天限制',"num('days', 7, Number.MAX_SAFE_INTEGER)","num('days', 7, 30)",1],
    ['恢復 since 30天裁切',"const since = num('since', days === 'all' ? 0 : Math.max(0, until - days * RO_TOURN_DAY), now);","const since = Math.max(now - 30 * RO_TOURN_DAY, num('since', days === 'all' ? 0 : Math.max(0, until - days * RO_TOURN_DAY), now));",2],
    ['恢復舊回放30天門檻',"finishedAt: { $gte: 0, $lte: now },","finishedAt: { $gte: now - 30 * RO_TOURN_DAY, $lte: now },",5],
    ['把缺步驟誤標存在',"available: batches.length > 0","available: true",6],
    ['把存在步驟誤標不存在',"available: batches.length > 0","available: false",7],
  ];
  for(const [label,from,to,i] of mutations){
    assert.ok(server.includes(from),label);
    await check('突變 '+label,async()=>!(await run(server.replace(from,to),i)));
  }
  const marker="(q.has('days') && (!/^\\d+$/.test(q.get('days')) || Number(q.get('days')) > RO_LEGACY_MAX_DAYS))";
  assert.ok(gateway.includes(marker));
  await check('突變 舊站偷偷縮短歷史範圍',async()=>!(await gatewayOld(gateway.replace(marker,'false'))));
  const clampMarker="q.has('since') && result.since !== Number(q.get('since'))";
  assert.ok(gateway.includes(clampMarker));
  await check('突變 舊站200偷偷縮短指定區間',async()=>!(await gatewayClamped(gateway.replace(clampMarker,'false'))));
  // 固定前一版 Git blob 行為反證，淺複製下已有上面獨立突變。
  const BASE_SHA='5ad6cb75a244789cccbcdb37fd34ef59b13f91ae';
  if(!hasBaseCommit(root,BASE_SHA)){
    shallowSkip('v6731 HEAD-FAIL','已由獨立突變覆蓋');
  }else{
    const sb=readBaseBlob(root,BASE_SHA,serverPath), gb=readBaseBlob(root,BASE_SHA,gatewayPath);
    if(!sb.ok||!gb.ok)throw new Error('v6730 基準 blob 讀不到');
    const oldServer=normEol(sb.out), oldGateway=normEol(gb.out);
    for(const i of [0,1,2,3,5,6,7])await check('HEAD-FAIL '+cases[i][0],async()=>!(await run(oldServer,i)));
    await check('HEAD-FAIL D2',async()=>!(await gatewayOld(oldGateway)));
    await check('HEAD-FAIL D3',async()=>!(await gatewayClamped(oldGateway)));
    await check('HEAD-FAIL D4',async()=>!(await gatewaySteps(oldGateway)));
    for(const i of [4,8])await check('舊版正對照 '+cases[i][0],()=>run(oldServer,i));
  }
}
console.log('v6731 '+failures+' 失敗');
process.exitCode=failures?1:0;
