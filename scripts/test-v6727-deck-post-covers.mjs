// 實跑兩條投稿入口、舊稿補圖與列表，含舊版和單點突變對照。
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { build } from 'esbuild';
import { revertV6727IfPresent } from './lib/revert-v6727-deck-post-covers.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const sap = 'oracle-admin/server_admin_patch.js';
const baseSha = 'fb9b40a5dd93413c249fea53e8514d98a94a3ec6';
const normalized = (value) => value.replace(/\r\n/g, '\n');
const read = (file) => normalized(readFileSync(join(root, file), 'utf8'));
const current = read(sap);
const headFail = process.argv.includes('--src-base');
const baseBlob = readBaseBlob(root, baseSha, sap);
const baseline = baseBlob.ok ? normalized(baseBlob.out) : null;
if (headFail && baseline === null) throw new Error('HEAD-FAIL 需取得 v6.726 的基準 commit');
const source = headFail ? baseline : current;
const { outputFiles: [migration] } = await build({
  stdin: { contents: 'export { repairHistoricPostEntries } from "./src/lib/decks/cardIdMigration"; export { withPostDeadline } from "./src/lib/deck-posts/request-deadline";', resolveDir: root },
  alias: { '$lib': root + '/src/lib' }, bundle: true, platform: 'node', format: 'esm', write: false,
});
const { repairHistoricPostEntries, withPostDeadline } = await import('data:text/javascript;base64,' + Buffer.from(migration.contents).toString('base64'));

const pool = new Map([
  ['1', { name: '既有寶可夢', supertype: 'Pokemon', imageUrl: 'https://img.test/1.png' }],
  ['2', { name: '主力ex', supertype: 'Pokemon', subtype: 'ex', imageUrl: 'https://img.test/2.png' }],
  ['3', { name: '物品', supertype: 'Trainer', imageUrl: 'https://img.test/3.png' }],
  ['4', { name: '未在牌組ex', supertype: 'Pokemon', subtype: 'ex', imageUrl: 'https://img.test/4.png' }],
  ['19622', { name: '傳說的山頂', supertype: 'Trainer', imageUrl: 'https://img.test/stadium.png' }],
  ['19622-1', { name: '傳說的山頂', supertype: 'Trainer', imageUrl: 'https://img.test/stadium.png' }],
  ['19625', { name: '超級米立龍ex', supertype: 'Pokemon', subtype: 'ex', imageUrl: 'https://img.test/5.png' }],
]);
const rules = [
  { _id: 'wrong', name: '舊號真是寶可夢', includes: ['超級米立龍ex'], rank: 99 },
  { _id: 'stadium', name: '山頂', includes: ['傳說的山頂'], rank: 90 },
  { _id: 'main', name: '主力', includes: ['物品', '既有寶可夢', '主力ex'] },
];
const entries = [{cardId:'1',count:4},{cardId:'2',count:4},{cardId:'3',count:52}];
const uid = 'owner';
const TENG = { repairHistoricPostEntries };

function extracts(text) {
  const functions = new Map(), routes = new Map(), vars = new Map();
  const visit = (node) => {
    if (node.type === 'FunctionDeclaration') functions.set(node.id.name, node);
    if (node.type === 'VariableDeclarator' && node.id.name) vars.set(node.id.name, node);
    if (node.type === 'CallExpression' && node.callee.object?.name === 'app' && node.arguments[0]?.value) {
      routes.set(node.callee.property.name.toUpperCase() + ' ' + node.arguments[0].value, node);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.filter(row => row?.type).forEach(visit);
      else if (value?.type) visit(value);
    }
  };
  visit(parse(text, { ecmaVersion: 'latest' }));
  const slice = (node) => node ? text.slice(node.start, node.end) : '';
  return { fn: (name) => slice(functions.get(name)), route: (name) => slice(routes.get(name)), variable: (name) => 'const ' + slice(vars.get(name)) + ';' };
}

function fixture(text, { posts = [] } = {}) {
  const parts = extracts(text);
  const dbOperations = [], dates = [];
  const archived = { _id:'arch_x', eventId:'x', eventName:'測試賽', championUid:uid, finishedAt:Date.now(), players:[
    {uid:'other',name:'其他人',deckEntries:[{cardId:'4',count:60}]},
    {uid,name:'參賽者',deckEntries:entries},
  ] };
  const routes = new Map();
  const app = { locals: {}, get(path,...handlers){routes.set('GET ' + path,handlers);}, post(path,...handlers){routes.set('POST ' + path,handlers);} };
  const DPOSTS = {
    find(query, { projection } = {}) {
      dbOperations.push({ type:'find', query, projection });
      const docs = query['tournament.eventId'] ? [] :
        query.coverCardId ? posts.filter(p=>p.status==='published' && (p.coverCardId == null || p.coverCardId === '')) : posts;
      return { sort(){return this;}, skip(){return this;}, limit(){return this;}, batchSize(){return this;},
        async toArray(){return docs;}, async *[Symbol.asyncIterator](){yield* docs;} };
    },
    async countDocuments(query){ dbOperations.push({type:'count',query}); return 0; },
    async findOne(){ return null; },
    async insertOne(doc){posts.push(doc);},
    async bulkWrite(ops){
      let modifiedCount=0;
      for (const {updateOne:{filter,update}} of ops) {
        const post = posts.find(p=>p._id===filter._id && p.status===filter.status && (p.coverCardId == null || p.coverCardId === ''));
        if (post) { Object.assign(post,update.$set); modifiedCount++; }
      }
      return {modifiedCount};
    },
  };
  const TARCHIVE = {
    async findOne(){return archived;},
    find(query,{projection}){
      dates.push({query,projection});
      return { sort(){return this;}, limit(){return this;}, async toArray(){return [archived];} };
    },
  };
  const db = {collection(name) {
    if (name === 'deckPosts') return DPOSTS;
    if (name === 'deckRules') return {find(){return {async toArray(){return rules;}};}};
    throw Error(name);
  }};
  const names = new Map([...pool].map(([id,c])=>[id,c.name]));
  const registered = [
    'deckToSets','deckMatchesRule','ruleStrictness','ruleRank','classifyDeck','_caCardInfo','_caPickPrinting','_caRepCards',
    'dpClassify','dpNormalizeEntries','dpValidateDeck','dpHash','dpPublic','dpInsert','dpEligibility','dpPlacementOf','normDeckEntries','dpSearchTokens',
  ].map(parts.fn).join('\n');
  const chosenStart = text.indexOf('// >>> v209-deck-post-cover-rule');
  const chosenEnd = text.indexOf('// <<< v209-deck-post-cover-rule',chosenStart);
  const coverCode = chosenStart < 0 ? '' : text.slice(chosenStart,chosenEnd);
  const code = [
    "GET /api/deck-posts", "GET /api/deck-posts-tournament/eligibility",
    "POST /api/deck-posts", "POST /api/deck-posts-tournament/submit", "POST /api/admin/deck-rules/backfill-post-covers",
  ].map(parts.route).filter(Boolean).join(';\n');
  const wire = new Function('app','db','TPOOL','TENG','DPOSTS','TARCHIVE','names', 'rules', `
    const DEFAULT_RULE_RANK = 50, CA_STD_MARKS = new Set(['H','I','J']);
    const DP_MAX_NAME=40, DP_MAX_NOTES=200, DP_TOURN_WINDOW_MS=2592000000, DP_PER_DAY=3, DP_POST_COOLDOWN=60000, DP_LIST_TTL=30000;
    const DP_PLACEMENT={CHAMPION:'冠軍',FINALS:'亞軍',TOP4:'四強'};
    const _dpListCache=new Map(), dpRate=()=>true, dpIp=()=>'', dpRateRefund=()=>{};
    const getCardNameMap=async()=>names, getEnabledRulesCached=async()=>rules, _archYield=()=>null;
    const dpIsOfficialPublisher=()=>false, dpDefaultAuthorName=async()=> '作者', dpIdentity=async()=>({uid:'owner'});
    const requireFirebaseAdmin=(req,res,next)=>req.admin?next():res.status(403).json({error:'需要權限'});
    let _reclassifyBusy=false;
    ${registered}
    app.locals._deckRuleHelpers={getCardNameMap,deckToSets,classifyDeck};
    ${coverCode}
    ${code}
    return { dpPublic, _caRepCards };
  `);
  const helpers = wire(app,db,pool,TENG,DPOSTS,TARCHIVE,names,rules);
  return {
    ...helpers, posts, dbOperations, dates, names, routes, archived,
    async call(route, body={}, admin=false) {
      const chain=routes.get(route);
      if (!chain) return {status:404};
      const out={status:200, data:null};
      const res={status(code){out.status=code;return this;},json(data){out.data=data;return this;},set(){}};
      let i=0; const next=()=>chain[i++]({body,admin,query:{},params:{}},res,next);
      await next();
      return out;
    },
  };
}

const submit = 'POST /api/deck-posts';
const tourn = 'POST /api/deck-posts-tournament/submit';
const backfill = 'POST /api/admin/deck-rules/backfill-post-covers';
const eligibility = 'GET /api/deck-posts-tournament/eligibility';
const tests = [
  ['A1 一般手選優先於自動', async text => {
    const env=fixture(text);
    assert.equal((await env.call(submit,{entries,coverCardId:'3'})).status,200);
    assert.equal(env.posts[0].coverCardId,'3');
    assert.deepEqual(env.dpPublic(env.posts[0]).coverCard,{cardId:'3',name:'物品',imageUrl:'https://img.test/3.png'});
  }],
  ['A2 一般手選不能指定牌組外的卡', async text => {
    const env=fixture(text);
    assert.equal((await env.call(submit,{entries,coverCardId:'4'})).status,400);
    assert.equal(env.posts.length,0);
  }],
  ['A3 未選時按 ex 順序挑牌組內印刷', async text => {
    const env=fixture(text);
    assert.equal((await env.call(submit,{entries})).status,200);
    assert.equal(env.posts[0].coverCardId,'2');
    assert.equal(env.posts[0].archetype,'主力');
  }],
  ['A4 賽事手選以歸檔牌組為準', async text => {
    const env=fixture(text);
    assert.equal((await env.call(tourn,{eventId:'x',coverCardId:'4',entries:[{cardId:'4',count:60}]})).status,400);
    assert.equal((await env.call(tourn,{eventId:'x',coverCardId:'1'})).status,200);
    assert.equal(env.posts[0].coverCardId,'1');
    assert.equal(env.posts[0].authorName,'參賽者');
  }],
  ['A5 賽事未選與一般共用自動結果', async text => {
    const env=fixture(text);
    assert.equal((await env.call(tourn,{eventId:'x'})).status,200);
    assert.equal(env.posts[0].coverCardId,'2');
  }],
  ['A6 賽事資格只回本人可用卡號', async text => {
    const env=fixture(text);
    const response=await env.call(eligibility);
    assert.deepEqual(response.data.events[0].coverCardIds,['1','2','3']);
    assert.deepEqual(env.dates[0].projection.players,{$elemMatch:{uid}});
    assert.ok(!JSON.stringify(response.data).includes('其他人'));
    assert.ok(!JSON.stringify(response.data).includes('deckEntries'));
  }],
  ['A7 公開列表沿用兩次既有查詢和快取', async text => {
    const env=fixture(text,{posts:[{_id:'demo',uid, entries, coverCardId:'1'}]});
    const first=await env.call('GET /api/deck-posts');
    const second=await env.call('GET /api/deck-posts');
    assert.equal(first.status,200,JSON.stringify(first));
    assert.deepEqual(second,first);
    assert.equal(env.dbOperations.length,2);
    assert.equal(env.dbOperations[0].projection.entries,0);
    assert.equal(first.data.posts[0].coverCard?.cardId,'1');
    assert.equal(first.data.posts[0].uid,undefined);
  }],
  ['A8 舊稿只補缺圖公開稿並套用歷史卡號', async text => {
    const keep={_id:'keep',status:'published',entries,coverCardId:'3'};
    const hidden={_id:'hidden',status:'hidden',entries};
    const legacy={_id:'legacy',status:'published',createdAt:Date.parse('2026-09-01'),entries:[{cardId:'19622',count:1},{cardId:'19625',count:1}]};
    const env=fixture(text,{posts:[keep,hidden,legacy]});
    assert.equal((await env.call(backfill)).status,403);
    const repaired=await env.call(backfill,{},true);
    assert.equal(repaired.status,200,JSON.stringify(repaired));
    assert.equal(repaired.data?.filled,1);
    assert.equal(legacy.coverCardId,'19622');
    assert.equal(keep.coverCardId,'3');
    assert.equal(hidden.coverCardId,undefined);
    assert.equal((await env.call(backfill,{},true)).data?.filled,0);
  }],
  ['C1 正對照：缺欄位的摘要沒有偽造卡圖', text => {
    assert.equal(fixture(text).dpPublic({_id:'old'}).coverCard,undefined);
  }],
  ['C3 正對照：取憑證前可逾時，遲到時收到已中止的訊號', async () => {
    let finish;
    let signal;
    const pending = withPostDeadline((received) => {
      signal = received;
      return new Promise(resolve => { finish = resolve; });
    }, 5);
    await assert.rejects(pending, /連線逾時/);
    assert.equal(signal.aborted, true);
    finish();
    assert.equal(await withPostDeadline(async () => 123, 100), 123);
  }],
  ['C2 正對照：明細與補圖共用的歷史修復保留換號後真正的卡', () => {
    const legacy=[{cardId:'19622',count:1},{cardId:'19625',count:1}];
    assert.equal(repairHistoricPostEntries(legacy,Date.parse('2026-09-01'))[1].cardId,'19622-1');
    assert.equal(repairHistoricPostEntries(legacy,Date.parse('2026-10-01')),legacy);
  }],
];

let failures=0;
for (const [name,run] of tests) {
  try { await run(source); console.log('PASS ' + name); }
  catch (error) { failures++; console.error('FAIL ' + name + ': ' + error.message); }
}
if (!headFail) {
  const mutants = [
    ['A1','const classified = await dpClassify(norm, coverCardId);','const classified = await dpClassify(norm);'],
    ['A2','!norm.some(e => e.cardId === coverCardId) || ',''],
    ['A3','if (!result.coverCardId && rule && typeof choose', 'if (false && !result.coverCardId && rule && typeof choose'],
    ['A4','coverCardId: req.body?.coverCardId,','coverCardId: undefined,'],
    ['A6','players: { $elemMatch: { uid } }, matches: 1','players: 1, matches: 1'],
    ['A7','        if (cover?.imageUrl && cover.name) o.coverCard','        if (false && cover?.imageUrl && cover.name) o.coverCard'],
    ['A8','const entries = repair(normDeckEntries(doc.entries), doc.tournament ? doc.tournament.finishedAt : doc.createdAt);','const entries = normDeckEntries(doc.entries);'],
  ];
  for (const [id,anchor,replace] of mutants) {
    assert.equal(current.split(anchor).length,2,'突變錨點 ' + id);
    await assert.rejects(async()=>tests.find(([n])=>n.startsWith(id+' '))[1](current.replace(anchor,()=>replace)), {name:'AssertionError'});
    console.log('MUTATION PASS ' + id);
  }
  if (baseline === null) shallowSkip('v6727 逐位元還原與歷史 no-op');
  else {
    const historicalPaths = [
      sap, 'oracle-admin/admin.html', 'src/lib/version.ts', 'src/routes/deck-posts/+page.svelte',
      'src/lib/decks/cardIdMigration.ts', 'static/site-version.txt',
      'static/changelog.html', 'static/changelog-bodies.html', 'static/changelog-archive.html',
    ];
    for (const file of historicalPaths) {
      const old = readBaseBlob(root, baseSha, file);
      assert.ok(old.ok, '基準檔案讀取失敗：' + file);
      const base = normalized(old.out);
      assert.equal(revertV6727IfPresent(file, read(file)), base, '補圖版還原不完整：' + file);
      assert.equal(revertV6727IfPresent(file, base), base, '補圖版歷史還原應原樣回傳：' + file);
    }
    console.log('PASS 9 個檔案逐位元還原與歷史 no-op');
  }
}
console.log('合計 ' + (tests.length-failures) + ' 通過、' + failures + ' 失敗');
process.exitCode=failures?1:0;
