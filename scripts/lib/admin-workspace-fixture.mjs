// 使用完整真 admin HTML／模組；只替身外部 SDK、Auth 與資料回應，絕不連正式服務。
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
export function workspaceData() {
  const now=Date.UTC(2026,10,5,4),entries=[{cardId:'900001',count:50},{cardId:'900002',count:10}];
  const users=Array.from({length:120},(_,i)=>({uid:'fixture-user-'+i,email:'player'+i+'@example.test',displayName:'測試玩家 '+i,anonymous:false,emailVerified:true,createdAt:new Date(now-i*60000).toISOString(),lastSignIn:new Date(now-i*1000).toISOString()}));
  const seats=users.slice(0,2).map(u=>({uid:u.uid,email:u.email,name:u.displayName,deckEntries:entries,deckName:'測試牌組',archetype:'測試原型'}));
  const rooms=Array.from({length:50},(_,i)=>({_id:'ROOM'+String(i).padStart(3,'0'),roomName:'手機操作測試房 '+i,status:'playing',seats,createdAt:now-i*1000,updatedAt:now-i*1000,allowSpectate:true,messageCount:3,gameStateSummary:{turn:5,phase:'main',winner:null}}));
  const archives=users.map((u,i)=>({eventId:'event-'+i,eventName:'網站賽 '+i,playerCount:2,startedAt:now-i*86400000,finishedAt:now-i*86400000+60000,championUid:u.uid,championName:u.displayName,championEmail:u.email,players:[{...u,name:u.displayName,deckEntries:entries},{...users[(i+1)%users.length],name:'對手',deckEntries:entries}],matches:[{round:1,idx:0,p1uid:u.uid,p1name:u.displayName,p2uid:users[(i+1)%users.length].uid,p2name:'對手',status:'done',winnerUid:u.uid}]}));
  const event={_id:'live-event',name:'網站賽【進行中】',status:'running',format:'single-elim',roundLimitMin:25,noShowMin:5,roundCountdownMin:3};
  const cards=[{id:'900001',name:'測試寶可夢',supertype:'Pokemon',subtype:'Basic',stage:'Basic',pokemonType:'Grass',regulationMark:'J',collectorNumber:'001/002',setCode:'FIXTURE',attacks:[],abilities:[]},{id:'900002',name:'基本【草】能量',supertype:'Energy',subtype:'Basic',regulationMark:'J',collectorNumber:'002/002',setCode:'FIXTURE'}];
  const overview={total:{all:1200,online:1100,local:100},new24h:120,new24hPrev:100,new7d:600,new30d:1200,firstMover:{all:{firstWin:500,secondWin:450,draws:10}},duration:{avgMs:650000,sampleCount:960,histogram:[{_id:300000,count:250},{_id:600000,count:350}]},turns:{avg:12,sampleCount:960,distribution:[{_id:8,count:300},{_id:12,count:400}]},winReasons:[{reason:'取得所有獎賞卡',count:600},{reason:'對手投降',count:350}]};
  return {now,entries,users,seats,rooms,archives,event,cards,overview};
}
/** v6.759 牌組查詢的假回應（形狀與 server v2.29 相同；真的計算由 test-v6759 用真 handler 驗）。 */
function deckFinder(d,q) {
  const kind=q.get('kind'),src=kind==='champion'||kind==='top4'?['tourn']:q.get('src').split(','),cards=d.entries.map(e=>[e.cardId,e.count]);
  const base={deckFinder:1,kind,sources:src,days:Number(q.get('days')),at:d.now,scanned:Object.fromEntries(src.map(k=>[k,1234])),truncated:[],unknownCards:[]};
  const row=i=>({deck:'測試原型',who:'很長的玩家暱稱測試寬度'+i,email:d.users[i].email,w:20-i,l:5,t:0,by:Object.fromEntries(src.map(k=>[k,[10,2]])),at:d.now-i*86400000,cards,...(src[0]==='tourn'&&src.length===1?{place:i%3===0?1:i%3===1?2:4,event:'網站賽-'+(200-i),eventPlayers:24,comm:false}:{})});
  if(kind==='usage')return {...base,total:2,rows:[{deck:'測試原型',w:300,l:200,t:3,players:40,trust:2,cards,total60:60},{deck:'',w:30,l:40,t:0,players:9,trust:1,cards,total60:60}]};
  const rows=Array.from({length:12},(_,i)=>row(i));
  if(kind!=='build')return {...base,total:rows.length,rows};
  return {...base,total:12,rows,archs:[{deck:'測試原型',w:300,l:200,t:0,players:40,trust:2}],partners:[{name:'基本【草】能量',id:'900002',diff:.08,low:.02,games:300,without:200,copies:10}],suggest:{deck:'測試原型',wins:300,cards}};
}
export async function mountWorkspace(page,root,{user=true,delay=0}={}) {
  const html=readFileSync(join(root,'oracle-admin/admin.html'),'utf8'),d=workspaceData();
  const state={reads:[],mutations:[],unknown:[],blocked:[],pageerrors:[],firestoreReads:0,firestoreWrites:0,hold:null};
  page.on('pageerror',e=>state.pageerrors.push(e.message));
  page.on('dialog',dialog=>dialog.dismiss());
  const sdk=`const user=${user?"{uid:'fixture-admin',email:'fixture-admin@example.test',providerData:[{providerId:'password'}],getIdToken:async()=> 'fixture-only'}":'null'};
    export const initializeApp=()=>({}),getAuth=()=>({currentUser:user}),getFirestore=()=>({}),doc=(db,...p)=>p.join('/');
    export const getDoc=async path=>{window.__fixtureFsReads=(window.__fixtureFsReads||0)+1;if(window.__fsFail)throw Error('fixture 讀取失敗');return {exists:()=>false,data:()=>({})};};
    export const setDoc=async()=>{window.__fixtureFsWrites=(window.__fixtureFsWrites||0)+1;throw Error('禁止正式資料寫入');};
    export const onAuthStateChanged=(auth,cb)=>{setTimeout(()=>cb(user),0);return()=>{};},signOut=async()=>{},signInWithEmailAndPassword=async()=>{throw Error('fixture不登入真帳號');};`;
  const respond=(path,request)=>{
    const p=path.pathname;
    if(p==='/api/admin/stats')return {users:{enabled:true,total:55001,members:40001,anonymous:15000,active24h:2400,complete:true,at:d.now},oracle:{total:120,playing:50,lobby:20,ended:50},firebase:{enabled:true,total:30,playing:5,lobby:3,ended:22},feedback:{enabled:true,total:120,unreplied:8,new24h:12}};
    if(p==='/api/admin/firebase/users-all')return {users:d.users,cachedAt:d.now,capped:false};
    if(p==='/api/admin/oracle/rooms'||p==='/api/admin/firebase/rooms')return {rooms:d.rooms,counts:{playing:120,lobby:20,ended:900},paged:true,total:120,page:Number(path.searchParams.get('page')||1),pageSize:50,totalPages:3,cap:50,matchedTotal:120,truncated:false,orderedBy:'updatedAt'};
    if(p==='/api/admin/deck-rules')return {rules:[{_id:'fixture-rule',name:'測試原型',enabled:true,priority:1,includes:['測試寶可夢'],excludes:[]}],rulesApi:1};
    if(p==='/api/admin/deck-rules/classify-decks'){const body=JSON.parse(request.postData()||'{}');return {results:Object.fromEntries((body.decks||[]).map(r=>[r.key,'測試原型']))};}
    if(p==='/api/admin/cards/tags')return {tags:{}};
    if(p==='/api/tournament/admin/events')return {events:[d.event]};
    if(p==='/api/tournament/admin/event/registrations')return {event:d.event,regs:d.users.slice(0,24).map(u=>({...u,name:u.displayName,deckCount:60,deckEntries:d.entries,deckText:'50 測試寶可夢 #900001\n10 基本【草】能量 #900002',registeredAt:d.now}))};
    if(p==='/api/tournament/admin/tie-matches')return {ties:[{matchId:'t1',round:2,p1name:'阿志',p2name:'小安'}]};
    if(p.startsWith('/api/admin/stats/players/'))return {summary:{matches:207,wins:128,losses:79,draws:0,winRate:.618},recentMatches:Array.from({length:6},(_,i)=>({_id:'m'+i,roomCode:'E5D'+i,endedAt:d.now-i*3e6,winner:i%2,finalTurn:7,p1:{name:'阿志',email:d.users[0].email,cardCounts:{'900001':50,'900002':10}},p2:{name:'小安',email:d.users[1].email,cardCounts:{'900001':50,'900002':10}}})),topCards:[{cardId:'14129',totalCount:4,deckCount:1}]};
    if(p==='/api/admin/player-profile')return {account:{uid:'u',createdAt:d.now,lastSignInAt:d.now,displayName:'阿志'},nicknames:[{name:'阿志',sources:['對戰']}],tournament:{events:14,wins:30,losses:12,winRate:.71,championships:2,list:[{eventId:'e1',eventName:'網站賽-213',startedAt:d.now,champion:true,deckName:'竹蘭',wins:5,losses:0,playerCount:24}]},feedbackCount:1,feedbacks:[{createdAt:d.now,content:'測試'}],savedDeckCount:3,regs:[]};
    if(p==='/api/admin/player-profile/frame')return {ok:true,avatarFrame:null};
    if(p.startsWith('/api/admin/users/by-email/'))return {decks:[{id:'x1',name:'我的牌組',entries:d.entries,updatedAt:'2026-12-20'}]};
    if(p==='/api/admin/moderation/lookup')return {moderationApi:1,user:{uid:'u',email:'a@b.c',name:'x'},active:[],items:[],next:null,activeTruncated:false};
    if(p==='/api/admin/deck-finder')return deckFinder(d,path.searchParams);
    if(p==='/api/tournament/admin/pending-matches')return {pending:[{matchId:'m1',round:2,status:'playing',p1name:'小智',p2name:'小霞',hasP1:true,hasP2:true},{matchId:'m2',round:2,status:'ready',p1name:'阿金',p2name:'小銀',hasP1:true,hasP2:true}]};
    if(p==='/api/tournament/champions')return {champions:d.archives.map((a,i)=>({id:'c'+i,championName:'冠軍 '+i,eventName:'網站賽-'+(200-i),deckName:'噴火龍ex',playerCount:24,startedAt:a.startedAt,finishedAt:a.finishedAt}))};
    if(p==='/api/tournament/admin/daily-preset')return {dailyApi:1,twDateStr:'2026-11-05',maxNo:213,slots:[{hhmm:'15:00',willCreate:true,name:'網站賽-214【15:00】',closeAt:d.now,settings:{from:'網站賽-213'}},{hhmm:'21:00',willCreate:true,name:'網站賽-215【21:00】',closeAt:d.now,settings:{from:'網站賽-213'}}]};
    if(p==='/api/tourn-chat-pin')return {pinApi:1,pin:null};
    if(p==='/api/tourn-time-limit-verdict')return {tlvApi:1,config:{mode:'double-loss'}};
    if(p==='/api/tournament/admin/stats')return {archives:d.archives,champions:[],paged:true,total:120,totalPages:1};
    if(p==='/api/admin-tourn-seasons')return {seasonApi:1,seasons:[{id:'2026-1',name:'2026年第一季',startAt:d.now-86400000}],pending:null};
    if(p==='/api/admin-preset-decks')return {managedPresetsApi:1,revision:1,decks:Array.from({length:24},(_,i)=>({id:'deck-'+i,name:'預設牌組 '+i,entries:d.entries,deleted:false}))};
    if(p==='/api/admin/firebase/feedback')return {feedback:Array.from({length:80},(_,i)=>({_id:'feedback-'+i,id:'feedback-'+i,email:d.users[i].email,name:d.users[i].displayName,text:'手機介面建議 '+i,createdAt:d.now-i*1000,status:'open'}))};
    if(p==='/api/admin/match-records')return {records:d.rooms.map((r,i)=>({...r,id:'match-'+i,players:d.seats,winner:0,turnCount:10,totalTurns:10,durationMs:600000,finishedAt:d.now})),total:120,totalPages:3,page:1};
    if(p==='/api/admin/stats/overview')return d.overview;
    if(p==='/api/admin/stats/cards')return {totalDecks:240,cards:d.cards.map(c=>({cardId:c.id,deckCount:100,totalCount:300})),topPokemon:[],topTrainers:[],energyDistribution:[]};
    if(p==='/api/admin/stats/players')return {players:d.users.map((u,i)=>({...u,name:u.displayName,total:40,wins:20,losses:20,winRate:50}))};
    if(p==='/api/admin/stats/cards/winrate')return {cards:d.cards.map(c=>({cardId:c.id,totalDecks:100,winDecks:50,winRate:50}))};
    if(p==='/api/admin/stats/heatmap')return {cells:[{day:1,hour:12,count:50},{day:2,hour:15,count:100}]};
    if(p==='/api/admin/stats/trends')return {days:7,granularity:'day',buckets:Array.from({length:7},(_,i)=>({bucket:'2026-11-0'+(i+1),total:80+i,online:75,local:5}))};
    // ⭐v6.709 積分賽管理分頁（admin v1.94）：讀取端點的替身（寫入一律在下面被擋成 405）
    if(p==='/api/admin/ranked/config')return {rankedApi:1,ok:true,config:{enabled:false,testers:['tester@example.test'],windows:[{days:[0,1,2,3,4,5,6],start:'10:00',end:'03:00'}],placementGames:5,tiers:[{name:'青銅',min:0,frame:null},{name:'白銀',min:1500,frame:null},{name:'黃金',min:1650,frame:null}],dailyScoredCap:30,dayResetHour:0,pairDailyScoredCap:3,seasonResetRatio:0.5,leaderboardSize:100,showOppTier:true,showOppRating:false,matchRange:100,matchRangeStep:50,matchRangeMax:400,blockSameIp:true,reportButton:false,keepPrevSeasonFrames:false},defaults:{},frameIds:['steel_gear','frost_glacier']};
    if(p==='/api/admin/ranked/seasons')return {rankedApi:1,ok:true,now:d.now,manageApi:1,seasons:[{_id:'rs_fixture2',name:'第二季（很長的賽季名稱測試換行與寬度）',startAt:d.now-86400000,endAt:d.now+86400000*30,endedEarly:false,settled:false},{_id:'rs_fixture1',name:'第一季',startAt:d.now-86400000*60,endAt:d.now-86400000*2,endedEarly:false,settled:true,settledAt:d.now-86400000}]};
    if(p==='/api/admin/ranked/replays')return {rankedApi:1,ok:true,fmt:'IJK',bytes:5.2*1024**3,cap:30*1024**3,full:false,eras:[{era:'H',fmt:'HIJ',n:131415,now:false,old:true},{era:'I',fmt:'IJK',n:927,now:true}]};   // ⭐v6.762
    if(p==='/api/admin/ranked/conflicts')return {rankedApi:1,ok:true,conflicts:[{_id:'rq_fixture_conflict_with_a_long_identifier',a:d.users[0].email,b:d.users[1].email,winner:0,roomCode:'ABCD12',conflictAt:d.now,appliedA:true,appliedB:false}]};
    if(p==='/api/admin/ranked/bans')return {rankedApi:1,ok:true,bans:[{_id:d.users[2].email,active:true,reason:'測試禁賽原因（很長的說明文字也要能換行不撐破版面）',by:'fixture-admin@example.test',at:d.now}]};
    if(p==='/api/admin/ranked/player-stats'){const m=(i,o={})=>({id:'pm'+i,at:d.now-i*3600000,roomCode:'RK0'+i,state:'scored',blockReason:null,won:i%2===0,reason:'對手承認技不如人，先行離開了',turn:7,dur:600000,before:1611,after:i%2===0?1620:1600,deck:'測試原型',opp:d.users[1].email,oppNick:'對手暱稱',oppDeck:'測試原型',oppRating:1580,first:true,...o});return {rankedApi:1,ok:true,email:d.users[0].email,nick:'測試',season:'rs_fixture2',truncated:false,matches:[m(0),m(1),m(2,{state:'unscored',blockReason:'daily-cap',after:null})]};}
    if(p==='/api/admin/ranked/player')return {rankedApi:1,ok:true,email:d.users[0].email,seasons:[{_id:'rs_fixture2',name:'第二季'}],tiers:['青銅','白銀','黃金'],placementGames:5,players:[{seasonId:'rs_fixture2',rating:1620,rd:80,games:12,wins:7,losses:5,peakTier:2,hold:false,holds:[],carriedFrom:null,lastPlayedAt:d.now,adjustments:[],tier:1,placement:false,ver:3}],ban:null,recent:[]};
    if(p==='/api/admin/ranked/stats')return {rankedApi:1,ok:true,rankedStats:1,seasons:[{id:'rs_fixture2',name:'第二季（很長的賽季名稱測試換行與寬度）',startAt:d.now-86400000,endAt:d.now+86400000,settled:false}],stats:{season:{id:'rs_fixture2',name:'第二季（很長的賽季名稱測試換行與寬度）',startAt:d.now-86400000,endAt:d.now+86400000},at:d.now,tiers:[{name:'青銅',min:0},{name:'白銀',min:1500}],placementGames:5,
      summary:{matches:12,scored:9,unscored:2,voided:1,pending:0,turns:120,turnN:11,dur:6600000,durN:11,first:[6,5],blocked:{'pair-cap':2},voidPairs:{'never-started':3}},daily:[{day:'2026-12-22',n:12}],decks:[{name:'很長的牌組原型名稱測試寬度',n:20,w:11,first:[6,5],second:[5,4]}],
      players:d.users.slice(0,3).map((u,i)=>({email:u.email,nick:'很長的玩家暱稱測試寬度'+i,rating:1600-i*50,rd:80,games:8,wins:5,losses:3,unscored:1,tier:1,placement:false,peakTier:1,peakRating:1650,last:d.now,hold:i===1,banned:i===2,decks:[{name:'很長的牌組原型名稱測試寬度',n:8,w:5}],deckKinds:1,first:[3,1],second:[2,2],opponents:4,topOpp:null}))}};
    if(p==='/api/admin/ranked/standings')return {rankedApi:1,ok:true,season:{id:'rs_fixture1',name:'第一季',settled:true,settledAt:d.now,tierNames:['青銅','白銀','黃金']},standings:[]};
    if(p==='/api/replay/admin/open')return {replayOpenApi:1,site:true,comm:false};   // ⭐v6.767
    if(p==='/api/tourn-player-clock')return {playerClockApi:1,policy:{enabled:false,minutes:15}};
    if(p.startsWith('/api/tournament/admin/clientdiag'))return {hours:24,summary:{},rows:[],recent:[],fingerprints:[],groups:[],total:0};
    if(p.startsWith('/api/tournament/admin/')||p==='/api/friends/admin/config'||p==='/api/friends/admin/dm-config')return {config:{enabled:true,maxWaitMs:25000,min:'6.752',minutes:3},enabled:true,held:12,rooms:6,floorMin:2};
    state.unknown.push(p);return {error:'fixture尚未提供 '+p};
  };
  await page.route('**/*',async route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.hostname==='www.gstatic.com'&&url.pathname.includes('/firebasejs/'))return route.fulfill({contentType:'text/javascript',body:sdk});
    if(url.hostname==='admin.fixture.test'&&url.pathname==='/admin')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
    if(url.hostname==='admin.fixture.test'&&url.pathname.startsWith('/api/')){
      const read=request.method()==='GET'||/* 以下兩支是 POST 的唯讀查詢 */url.pathname==='/api/admin/deck-rules/classify-decks'||url.pathname==='/api/admin/moderation/lookup';
      (read?state.reads:state.mutations).push({path:url.pathname,query:url.search,method:request.method()});
      if(!read)return route.fulfill({status:405,contentType:'application/json',body:JSON.stringify({error:'fixture禁止異動'})});
      if(state.hold)await state.hold(url);
      if(delay)await new Promise(r=>setTimeout(r,delay));
      return route.fulfill({contentType:'application/json',body:JSON.stringify(respond(url,request))});
    }
    if(url.hostname==='suenz001.github.io'){
      if(url.pathname.endsWith('/cards/index.json'))return route.fulfill({contentType:'application/json',body:JSON.stringify([{code:'FIXTURE',name:'測試資料',cardCount:d.cards.length}])});
      if(url.pathname.endsWith('/cards/FIXTURE.json'))return route.fulfill({contentType:'application/json',body:JSON.stringify(d.cards)});
      for(const n of ['changelog.html','changelog-bodies.html','changelog-archive.html'])if(url.pathname.endsWith('/'+n))return route.fulfill({contentType:'text/html; charset=utf-8',body:readFileSync(join(root,'static',n),'utf8')});
    }
    state.blocked.push(url.hostname+url.pathname);return route.fulfill({status:404,body:''});
  });
  await page.goto('http://admin.fixture.test/admin');
  await page.locator(user?'#app-section':'#login-section').waitFor({state:'visible'});
  if(user)await page.locator('#tab-overview .home-list').waitFor();
  return {state,data:d};
}
export async function openWorkspaceTab(page,name) {
  await page.evaluate(async name=>{await window.switchTab(name);},name);
  await page.waitForTimeout(80);
}
