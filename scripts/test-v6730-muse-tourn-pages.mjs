// v6.730：實際抽出伺服器路由與共用分類判準，在本機記憶體資料上執行。
// 不連正式機、不讀實際權杖，所有查詢必須在白名單且無寫入。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync, gunzipSync } from 'node:zlib';
import { normEol } from './lib/eol-agnostic.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const baseArg = process.argv.find(a => a.startsWith('--src-base='));
const sap = normEol(readFileSync(join(baseArg ? baseArg.slice(11) : root, 'oracle-admin/server_admin_patch.js'), 'utf8'));
const block = (src, tag) => {
  const a = src.indexOf('// >>> ' + tag);
  const b = src.indexOf('// <<< ' + tag);
  return a >= 0 && b > a ? src.slice(a, b) : '';
};
const epoch = Date.UTC(2026, 11, 18, 0);
const token = 'test-token-' + 'x'.repeat(40);
const listPath = '/api/ro/battle-matches';
const accessPath = '/api/ro/tourn-match-access';
const stepsPath = '/api/ro/tourn-step-batches';
const match = (idx, winnerUid = 'A', extra = {}) => ({ round: 1, idx, status: 'done', p1uid: 'A', p2uid: 'B',
  p1name: 'A@example.com', p2name: '選手二', winnerUid, ...extra });
const archive = (id, matches, wanted = true) => ({
  _id: 'arch_' + id, eventId: id, eventName: '賽事', finishedAt: epoch - 50000, format: 'swiss',
  players: [{ uid: 'A', email: 'private@example.com', deckName: '假原型', deckEntries: [{ cardId: wanted ? 'one' : 'other' }] },
    { uid: 'B', deckEntries: [{ cardId: 'two' }] }], matches,
});
function setup(src, archives, stepDocs = [{ gz: Buffer.from('test'), firstVer: 1 }]) {
  const routes = new Map(), queries = [];
  let now = epoch;
  const collection = name => {
    const record = { name, method: null }; queries.push(record);
    return {
      find(filter, options) {
        Object.assign(record, { method: 'find', filter, options });
        let data = name === 'tournamentArchives' ? archives.filter(a => a.finishedAt >= filter.finishedAt.$gte && a.finishedAt < filter.finishedAt.$lt)
          : name === 'tournamentMatches' ? filter._id.$in.map(_id => ({ _id, finalTurn: 8 }))
          : name === 'tournamentReplaySteps' ? stepDocs : [];
        const cursor = {
          sort(order) {
            record.sort = order;
            if (name === 'tournamentArchives') data = [...data].sort((a,b) => b.finishedAt-a.finishedAt || a._id.localeCompare(b._id));
            return this;
          },
          hint(hint) { record.hint = hint; return this; },
          skip(n) { record.skip = n; data = data.slice(n); return this; },
          limit(n) { record.limit = n; data = data.slice(0,n); return this; },
          batchSize() { return this; },
          maxTimeMS(ms) { record.ms = ms; return this; },
          toArray: async () => data,
          async *[Symbol.asyncIterator]() { yield* data; },
          async close() {},
        };
        return cursor;
      },
      async findOne(filter, options) {
        Object.assign(record, { method: 'findOne', filter, options });
        if (name === 'tournamentArchives') return archives.find(a => a._id === filter._id && a.finishedAt >= filter.finishedAt.$gte &&
          a.finishedAt <= filter.finishedAt.$lte && a.matches.some(m => Object.entries(filter.matches.$elemMatch).every(([k,v]) =>
            v && typeof v === 'object' && '$ne' in v ? m[k] !== v.$ne : m[k] === v))) || null;
        if (name === 'tournamentMatches') return { gameStartedAt: 0 };
        throw Error('未預期的查詢');
      }
    };
  };
  const app = { get(path, handler) { routes.set(path, handler); }, locals: {} };
  const classifier = src.slice(src.indexOf('    function deckToSets('), src.indexOf('    // 供批次3 統計端點重用'));
  const auth = block(src,'v207-readonly-stats-token');
  const feature = block(src,'v211-muse-tournament-pages');
  if (!feature) return { routes, queries, request: async () => ({ status: 404, body: {} }) };
  new Function('app','db','Date','fs','getCardNameMap','getEnabledRulesCached',auth+'\n'+classifier+'\n'+feature)(
    app,{ collection },class extends Date { static now() { return now; } },{ readFileSync: () => token },
    async () => new Map([['one','原型一'],['two','原型二'],['other','其他']]),
    async () => [{ _id:'r1',name:'原型一',includes:['原型一'] },{ _id:'r2',name:'原型二',includes:['原型二'] }]
  );
  async function request(path, query = {}, opt = {}) {
    now = opt.now ?? now + 2000;
    const result = { status: 200, body: null };
    const res = { set() { return this; }, status(n) { result.status = n; return this; }, json(b) { result.body = b; return this; }, end() {} };
    const req = { path, query, method: opt.method || 'GET', headers: opt.headers ?? { 'x-ptcg-readonly-stats': token }, socket: { remoteAddress: opt.ip || '127.0.0.1' } };
    if (!routes.has(path)) return { status:404,body:{} };
    await routes.get(path)(req,res);
    return result;
  }
  return { routes, queries, request };
}
const data = [archive('a',[match(0),match(1,'B'),match(2,null),match(3,'A',{ noShow:true }),match(4,'A',{ bye:true }),match(5,'A',{doubleNoShow:true}),match(6,'A',{status:'playing'})]),
  archive('b',[match(0,'B',{p1uid:'B',p2uid:'A',winnerUid:'A'})]),
  ...Array.from({length:5},(_,i)=>archive('c'+i,[match(0)], false)), archive('z',[match(0)])];
const cases = [
  ['A1 未授權與代理請求皆拒絕，零 DB', async s => {
    const a = await s.request(listPath,{}, {headers:{}});
    const b = await s.request(listPath,{}, {headers:{'x-ptcg-readonly-stats':token,'x-forwarded-for':'127.0.0.1'}});
    return a.status===401 && b.status===401 && s.queries.length===0;
  }],
  ['A2 HEAD 及尖峰零 DB', async s => {
    const a=await s.request(listPath,{}, {method:'HEAD'});
    const b=await s.request(listPath,{}, {now:Date.UTC(2026,11,18,10,30)});
    return a.status===204 && b.status===403 && s.queries.length===0;
  }],
  ['A3 錯誤參數（casual／無原型勝局／重複）零 DB', async s => {
    for(const q of [{source:'casual'},{onlyWins:'1'},{limit:['1','2']},{cursor:'0.0.0.0'}]) {
      if((await s.request(listPath,q)).status!==400) return false;
    }
    return s.queries.length===0;
  }],
  ['B1 系統原型、公開欄位、排除未進場與輪空', async s => {
    const {body:b}=await s.request(listPath,{limit:'20'});
    if (!b?.matches) return false;
    return b.matches.length===6 && b.matches[0].p1Archetype.ruleId==='r1' &&
      b.matches[0].p1name==='[email]' && b.matches[0].turns===8 && b.matches[0].rounds===1 &&
      !JSON.stringify(b).includes('private@example.com') && !JSON.stringify(b).includes('假原型') &&
      !JSON.stringify(b).includes('winnerUid') && s.queries[0].hint==='ro_tourn_finished_at_id' && s.queries[0].limit===5;
  }],
  ['B2 雙方勝局、同時間分頁、空頁繼續、無重複', async s => {
    const q={archetype:'r1',onlyWins:'1',limit:'1'};
    let r=await s.request(listPath,q), out=[], empty=false, pages=0;
    while(r.body?.matches && pages++<15) {
      const b=r.body;
      if(!b.matches.length && b.hasMore) empty=true;
      out.push(...b.matches.map(m=>m.matchId));
      if(!b.hasMore) break;
      if(!b.nextCursor) return false;
      r=await s.request(listPath,{...q,since:String(b.since),until:String(b.until),cursor:b.nextCursor});
    }
    return out.join(',')==='a_r1_m0,b_r1_m0,z_r1_m0' && empty;
  }],
  ['B3 offset 深頁耗盡仍有前進游標', async s => {
    const r=await s.request(listPath,{archetype:'r1',onlyWins:'1',offset:'2',limit:'1'});
    const b=r.body;
    if(!b?.hasMore || b.matches.length || b.nextOffset!==null) return false;
    const n=await s.request(listPath,{archetype:'r1',onlyWins:'1',limit:'1',since:String(b.since),until:String(b.until),cursor:b.nextCursor});
    return n.body?.matches?.[0]?.matchId==='z_r1_m0';
  }],
  ['C1 已歸檔對局放行，未入場與未知拒絕', async s => {
    const a=await s.request(accessPath,{matchId:'a_r1_m0'});
    const b=await s.request(accessPath,{matchId:'a_r1_m3'});
    const c=await s.request(accessPath,{matchId:'missing_r1_m0'});
    const invalid=[];
    for(const idx of [4,5,6]) invalid.push((await s.request(accessPath,{matchId:'a_r1_m'+idx})).status);
    return a.status===200 && a.body.matchId==='a_r1_m0' && b.status===404 && c.status===404 && invalid.every(x=>x===404) &&
      s.queries.every(q=>q.options.hint==='_id_');
  }],
  ['C2 步驟直接讀已保存批次與指定索引', async s => {
    const r=await s.request(stepsPath,{matchId:'a_r1_m0'});
    return r.status===200 && r.body?.batches?.[0]===Buffer.from('test').toString('base64') &&
      s.queries.at(-1).hint==='matchId_1_firstVer_1' && s.queries.at(-1).limit===401;
  }],
];
let failures=0;
for(const [label, run] of cases) {
  try {
    const pass=await run(setup(sap,data));
    console.log((pass?'PASS ':'FAIL ')+label);
    if(!pass) failures++;
  } catch(error) { console.log('FAIL '+label+' '+error.message); failures++; }
}
if(!baseArg) {
  const big = setup(sap,data,Array.from({length:401},()=>({gz:Buffer.from('t')})));
  const bytes = setup(sap,data,[{gz:Buffer.alloc(16*1024*1024+1)}]);
  for(const [label,instance] of [['401 批',big],['壓縮超過 16 MiB',bytes]]) {
    const r=await instance.request(stepsPath,{matchId:'a_r1_m0'});
    const pass=r.status===413 && !r.body?.batches;
    console.log((pass?'PASS ':'FAIL ')+'C3 '+label);
    if(!pass) failures++;
  }

  const helper=normEol(readFileSync(join(root,'docs/muse-readonly/ptcg-ro-battle.mjs.txt'),'utf8'));
  const scrubSrc=helper.slice(helper.indexOf('const PII_KEY'),helper.indexOf('function taipeiMinutes'));
  const querySrc=helper.slice(helper.indexOf('function matchesQuery'),helper.indexOf('async function main'));
  const decodeSrc=helper.slice(helper.indexOf('    if (!j || !Array.isArray(j.batches))'),helper.indexOf('    return out(scrub({ roBattle: 1, matchId: mid, steps }));'));
  const fail=msg=>{throw new Error(msg);};
  const query=new Function('MATCH_QUERY_KEYS','fail',querySrc+'return matchesQuery')(
    new Set(['source','days','limit','since','until','offset','cursor','archetype','onlyWins']),fail);
  const scrub=new Function(scrubSrc+'return scrub')();
  const decode=new Function('j','zlib','MAX_RESPONSE_BYTES','fail',decodeSrc+'return steps');
  const sanitized=scrub({ name:'測試 private@example.com', nested:{ uid:'x',email:'y',ip:'z',device:'s' }, public:'OK' });
  const gatewayChecks=[
    ['去識別',() => sanitized.name==='測試 [email]' && Object.keys(sanitized.nested).length===0 && sanitized.public==='OK'],
    ['合法游標',() => query('/api/ro/battle-matches?source=tourn&cursor=1.2.0.3').get('cursor')==='1.2.0.3'],
    ['禁止未知及重複參數',() => ['/api/ro/battle-matches?source=casual','/api/ro/battle-matches?limit=1&limit=2','/api/ro/battle-matches?token=x'].every(p=>{try{query(p);return false;}catch{return true;}})],
    ['gzip 多批完整',() => decode({batches:[gzipSync('[1,2]').toString('base64'),gzipSync('[3]').toString('base64')]},{gunzipSync},1024,fail).join(',')==='1,2,3'],
    ['壞批次拒絕',() => {try{decode({batches:['bad']},{gunzipSync},1024,fail);return false;}catch{return true;}}],
  ];
  for(const [label,run] of gatewayChecks) {
    let pass=false;
    try {pass=run();}catch{}
    console.log((pass?'PASS ':'FAIL ')+'D '+label);
    if(!pass)failures++;
  }
  const mutations=[
    ['授權移除','if (!readonlyStatsAllowed(req, RO_TOURN_PATHS))','if (false)',0],
    ['尖峰移除','>= 18 * 60 + 30) return roTournError','>= 24 * 60) return roTournError',1],
    ['未進場納入','m.bye || m.noShow || m.doubleNoShow','m.bye || m.doubleNoShow',3],
    ['勝方判準改壞',"(isB && winner === 'p2')","(isB && winner === 'p1')",4],
    ['捨棄游標位置','[p.eventOffset, p.matchOffset, p.skip, p.seen].join','[0, 0, p.skip, p.seen].join',4],
    ['取消未進場驗證',"noShow: { $ne: true }, doubleNoShow: { $ne: true }","doubleNoShow: { $ne: true }",6],
    ['取消歸檔驗證',"if (!archive) { roTournError","if (false) { roTournError",6],
    ['移除索引提示',".hint('matchId_1_firstVer_1')",".hint('_id_')",7],
  ];
  for(const [label,needle,replacement,i] of mutations) {
    assert.ok(sap.includes(needle),label);
    let caught=false;
    try { caught=!(await cases[i][1](setup(sap.replace(needle,replacement),data))); } catch { caught=true; }
    console.log((caught?'PASS ':'FAIL ')+'突變 '+label);
    if(!caught) failures++;
  }
}
console.log('v6730 '+failures+' 失敗');
process.exitCode=failures?1:0;
