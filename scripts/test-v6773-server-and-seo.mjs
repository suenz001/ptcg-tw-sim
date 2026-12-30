#!/usr/bin/env node
// v6.773 守衛：後端少做工、安全補強、搜尋頁面、早點知道出問題（server v2.37／admin v2.09）。
//   全部抽出真程式實跑；每一組都有對照（改壞會紅）。在 v6.772 上：新函式不存在 ⇒ 各條各自紅，不整支中斷。
import { readFileSync, existsSync, writeFileSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => { try { return readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n'); } catch { return ''; } };
const SRV = rd('oracle-admin/server_admin_patch.js'), GAME = rd('src/routes/game/+page.svelte'), ADMIN = rd('oracle-admin/admin.html');
let pass = 0; const bad = [];
const chk = (n, ok, more = '') => { if (ok) pass++; else { bad.push(n); console.log('❌ ' + n + (more ? '：' + String(more).slice(0, 300) : '')); } };
const T = async (n, f) => { try { chk(n, await f() !== false); } catch (e) { chk(n, false, e && e.message); } };
/** 從 sig 開始，用大括號配對切出整個函式（字串與註解裡的括號不成對時要自己換切法）。 */
function fn(src, sig, open = '{') {
  const i = src.indexOf(sig); if (i < 0) throw new Error('找不到 ' + sig);
  let d = 0; for (let k = src.indexOf(open, i + sig.length - 1); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); }
  throw new Error('括號不成對 ' + sig);
}
const between = (src, a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('找不到區段 ' + a); return src.slice(i, j); };
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('不同：' + JSON.stringify(a).slice(0, 140) + ' ≠ ' + JSON.stringify(b).slice(0, 140)); };

// ── A 共用小工具 ──
const helpers = () => new Function(between(SRV, '// >>> v237-shared-helpers', '// <<< v237-shared-helpers') + ';return { ptcgClientIp, ptcgCapMap, ptcgCapRateMap, ptcgTracePath, ptcgTraceReq, ptcgTraceBg, ptcgTraceText };')();
await T('A1 IP：Cloudflare 標頭優先，偽造的 x-forwarded-for 沒有用；與公布欄同一個判準', () => {
  const H = helpers(), dp = new Function(fn(SRV, 'function dpIp(req) {') + ';return dpIp;')();
  for (const h of [{ 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 1.1.1.1' }, { 'x-forwarded-for': '2.2.2.2, 3.3.3.3' }, {}]) for (const ip of ['4.4.4.4', undefined]) eq(H.ptcgClientIp({ headers: h, ip }), dp({ headers: h, ip }));
  eq(H.ptcgClientIp({ headers: { 'cf-connecting-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9' } }), '1.1.1.1');
});
await T('A2 四個公開端點都改用同一支，沒有殘留舊寫法', () => {
  eq(SRV.split('const ip = ptcgClientIp(req);').length - 1, 4);
  return !/const ip = \(req\.headers\['x-forwarded-for'\]/.test(SRV);
});
await T('A3 記憶體表有上限：先刪過期的，還太多才刪最舊的；沒超過就不動', () => {
  const H = helpers(), now = Date.now(), m = new Map();
  for (let i = 0; i < 6000; i++) m.set('k' + i, [i < 3000 ? now - 120000 : now]);
  H.ptcgCapRateMap(m, 60000); eq(m.size, 3000); if (!m.has('k5999') || m.has('k0')) return false;
  const f = new Map(); for (let i = 0; i < 6000; i++) f.set('k' + i, [now]);
  H.ptcgCapRateMap(f, 60000); eq(f.size, 4000); if (!f.has('k5999') || f.has('k0')) return false;
  const s = new Map([['a', [now - 1e9]]]); H.ptcgCapRateMap(s, 60000); eq(s.size, 1);
  for (const n of ['mrRateBuckets, MR_RATE_WINDOW', 'rateBuckets, RATE_WINDOW', 'exportRateBuckets, RATE_HR_WINDOW']) if (!SRV.includes(`ptcgCapRateMap(${n});`)) throw new Error('沒接上 ' + n);
  return SRV.includes('ptcgCapMap(deckCache, 500,');
});
await T('A4 卡頓紀錄不含房號、帳號、信箱、參數', () => {
  const H = helpers();
  eq(H.ptcgTracePath('/api/rooms/AB12/messages?since=5&uid=x'), '/api/rooms/:id/messages');
  eq(H.ptcgTracePath('/api/tournament/state?room=evt_1'), '/api/tournament/state');
  eq(H.ptcgTracePath('/api/player/a.b@c.com/Xy9'), '/api/player/:id/:id');
  for (let i = 0; i < 40; i++) H.ptcgTraceReq('GET', '/api/x' + '?n=' + i);
  H.ptcgTraceBg('scheduler');
  const t = H.ptcgTraceText(Date.now()); eq((t.match(/GET /g) ?? []).length, 5);
  return t.includes('scheduler') && !/[?@]/.test(t);
});

// ── B 排行榜：只取需要的欄位，輸出與整份讀取逐位元相同 ──
const agg = () => new Function(fn(SRV, 'function _detectCutPlacements(matches) {') + '\n' + fn(SRV, 'function _aggregateArchives(archives) {') + ';return _aggregateArchives;')();
const project = (doc, proj) => {   // 只支援本檔用到的包含式投影（一層或陣列裡的一層）
  const out = {}; for (const k of Object.keys(proj)) { const [a, b] = k.split('.'); if (!b) { if (a in doc) out[a] = doc[a]; } else if (Array.isArray(doc[a])) { out[a] ??= doc[a].map(() => ({})); doc[a].forEach((x, i) => { if (b in x) out[a][i][b] = x[b]; }); } }
  return out;
};
let seed = 7; const rnd = (n) => ((seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff) >>> 12) % n;
const archives = Array.from({ length: 60 }, (_, e) => {
  const n = 2 ** (1 + rnd(4)), players = Array.from({ length: n }, (_, i) => ({ uid: 'u' + i, email: i === 1 ? null : 'p' + ((i * 7 + e) % 23) + '@x', name: 'n' + i + (e % 3), deckName: 'd', deckEntries: [1, 2] }));
  const matches = []; let live = players.map((p) => p.uid), r = 1;
  while (live.length > 1) { const nx = []; for (let i = 0; i < live.length; i += 2) { const w = live[i + rnd(2)]; const draw = e % 3 === 0 && rnd(5) === 0 && live.length > 2; matches.push({ round: r, idx: i, p1uid: live[i], p2uid: live[i + 1], winnerUid: draw ? null : w, status: 'done', bye: e % 3 === 0 && rnd(6) === 0, junk: 'x' }); nx.push(w); } live = nx; r++; }
  return { _id: 'arch_' + e, eventId: 'e' + e, eventName: 'E' + e, format: e % 2 ? 'swiss' : undefined, communityEvent: e % 4 === 0, championUid: live[0], startedAt: e % 5 ? 1000 + e : null, createdAt: 900 + e, finishedAt: 2000 + (e % 9), playerCount: n, players, matches };
});
await T('B1 投影後的統計與整份讀取完全相同；少取一個欄位就會不同（對照）', () => {
  const A = agg(), P = new Function(between(SRV, 'const SEASON_ARCHIVE_OPTS = {', 'const SEASON_RANK_TTL_MS') + ';return SEASON_ARCHIVE_OPTS;')();
  const full = [...A(archives)]; eq([...A(archives.map((a) => project(a, P.projection)))], full);
  if (full.length < 15 || !full.some(([, s]) => s.top8 > 0) || !full.some(([, s]) => s.champCommunity > 0)) throw new Error('測試資料沒有代表性');
  for (const k of Object.keys(P.projection)) { const q = { ...P.projection }; delete q[k]; if (JSON.stringify([...A(archives.map((a) => project(a, q)))]) === JSON.stringify(full)) throw new Error('多取了用不到的欄位或測資沒蓋到 ' + k); }
  eq(P.batchSize, 50);
});
await T('B2 排行榜快取 30 分鐘；歸檔、刪歸檔、換季、建立與刪除賽事都會作廢', () => {
  if (!SRV.includes('const SEASON_RANK_TTL_MS = 30 * 60 * 1000;') || !SRV.includes('Date.now()-cached.at < SEASON_RANK_TTL_MS')) return false;
  for (const a of ['await TEVENTS.insertOne(ev);\n        seasonRankInvalidate();', 'await TEVENTS.deleteOne({ _id: ev._id });\n        seasonRankInvalidate();']) if (!SRV.includes(a)) throw new Error('沒接上 ' + a);
  return (SRV.match(/seasonRankInvalidate\(\);/g) ?? []).length >= 5 && !/TARCHIVE\.find\([^\n]*'players\.deckEntries': ?0/.test(between(SRV, 'async function seasonArchivesFor', "'/api/tournament/admin/champions/update'"));
});
await T('B3 清理已結束賽事：開機第一次與每天一次全掃，其他只看最近 3 天；都只取編號；失敗不算掃過', async () => {
  const qs = []; let del = 0, fail = true, clk = Date.now();
  const f = new Function('TEVENTS', 'TMATCH', 'ptcgTraceBg', 'console', 'Date', between(SRV, 'let _staleSweepFullAt = 0;', 'async function tournamentSchedulerTick()') + ';return sweepFinishedEventLeftoverMatches;')(
    { find: (q, o) => { qs.push([q, o]); return { toArray: async () => [{ _id: 'e1' }] }; } }, { deleteMany: async (q) => { if (fail) throw new Error('db'); del++; eq(q, { eventId: { $in: ['e1'] }, status: { $ne: 'done' } }); return { deletedCount: 0 }; } }, () => {}, { log() {} }, { now: () => clk });
  await f().catch(() => {}); fail = false; await f(); await f(); clk += 86400001; await f(); clk -= 86400001;
  eq(qs.map(([q]) => !!q.$or), [false, false, true, false]); eq(qs[2][1], { projection: { _id: 1 } }); eq(del, 3);
  const lim = qs[2][0].$or.map((x) => Object.values(x)[0].$gte); return lim.length === 3 && lim.every((x) => x === clk - 3 * 86400000);
});

// ── C 安全 ──
await T('C1 意見回饋、房間：文件裡自填的編號蓋不掉真正的編號', () => {
  const m = new Function('tsToMillis', fn(SRV, 'function _fbMapDoc(d) {') + ';return _fbMapDoc;')((x) => x);
  eq(m({ id: 'real', data: () => ({ id: '<img>', content: 'a' }) }).id, 'real');
  return /\.\.\.data,\n\s+_id: d\.id,/.test(SRV) && !/_id: d\.id,\n\s+\.\.\.data,/.test(SRV);
});
await T('C2 查無房間的線上戰績標成未核實；有房間、查詢失敗、本機、沒有房號（錦標賽）都不標；房間裡正是這一場才清標記', async () => {
  const body = between(SRV, '// >>> PTCG-MATCH-EMAIL-ENRICH-START', '// <<< PTCG-MATCH-EMAIL-ENRICH-END');
  const run = async (doc, find) => { const F = Object.getPrototypeOf(async function () {}).constructor; const ok = await new F('doc', 'db', 'mrEmail', 'sanitizeDeckId', 'verifyProfileMatchWinner', 'req', 'let verifiedWin;' + body + ';return _mrRoomOk;')(doc, { collection: () => ({ findOne: find }) }, (x) => x, (x) => x, async () => null, {}); return (doc.unverified ? 'U' : '') + (ok ? 'R' : ''); };
  const d = (o) => ({ _id: 'g1', mode: 'online', roomCode: 'AB12', p1: {}, p2: {}, ...o });
  eq([await run(d(), async () => null), await run(d({ roomCode: null }), async () => null), await run(d(), async () => ({ seats: [], gameState: { id: 'other' } })), await run(d(), async () => ({ seats: [], gameState: { id: 'g1' } })), await run(d(), async () => { throw new Error('x'); }), await run(d({ mode: 'local', roomCode: null }), async () => null)], ['U', '', '', 'R', '', '']);
  const q = new Function('CASUAL_LEAVE_RE', 'casualNoShowExcludeClause', fn(SRV, 'function buildCasualCleanFilter(opts) {') + ';return buildCasualCleanFilter;')(/x/, () => ({}));
  eq(q({}).unverified, { $ne: true }); eq((SRV.match(/= \{ unverified: \{ \$ne: true \} \};/g) ?? []).length, 3);
  return SRV.includes("\n        if (_mrRoomOk) write.$unset = { unverified: '' };") && SRV.includes('unverified: _cf.unverified }');
});
await T('C3 後台的內容安全規則涵蓋所有外部來源', () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(ADMIN)[1];
  const dir = Object.fromEntries(csp.split(';').map((x) => { const [k, ...v] = x.trim().split(/\s+/); return [k, v]; }));
  for (const u of [...ADMIN.matchAll(/from "(https:\/\/[^/"]+)/g)].map((m) => m[1])) if (!dir['script-src'].includes(u)) throw new Error('script-src 少 ' + u);
  for (const u of new Set([...ADMIN.replace(csp, '').matchAll(/https:\/\/[a-z0-9.-]+/g)].map((m) => m[0]))) if (!dir['connect-src'].includes(u)) throw new Error('connect-src 少 ' + u);
  // ⭐v6.779 Rule 40：後台升版後仍須同時更新標題與頁首，且不能倒退。
  const version = ADMIN.match(/<title>PTCG 後台 v(\d+)\.(\d{2})<\/title>/);
  if (!version || Number(version[1]) * 100 + Number(version[2]) < 209 || !ADMIN.includes('class="small">v' + version[1] + '.' + version[2] + '<')) throw new Error('後台版本號');
  for (const u of ['https://*.googleapis.com', "'self'"]) if (!dir['connect-src'].includes(u)) throw new Error('後台連不上 Firebase：' + u);   // SDK 自己連的，檔案裡看不到
  return dir['object-src'][0] === "'none'" && !csp.includes("script-src *") && !csp.includes('unsafe-eval');
});

// ── D 重啟與告警 ──
// ⭐v6.775 改成穿過正式的推播函式：一次查詢取訂閱、逐台送
const subsDb = (n) => ({ collection: () => ({ find: (q) => ({ limit: () => ({ toArray: async () => Array.from({ length: n }, () => ({ _id: 1, sub: q.uid.$in })) }) }), deleteOne: async () => {} }) });
globalThis.db = subsDb(1);   // ⭐v6.774 送通知前先確認管理員有登記裝置
const ops = (buf, flush, ex, opt = {}) => new Function('_rsJobs', '_rsBuf', 'tReplayStepsFlush', 'process', 'app', 'TADMIN', '_webpush', 'ptcgBackupCheck', 'setTimeout', 'setInterval', 'console', between(SRV, 'let _ptClosing = false;', '// <<< v237-shutdown-and-alert') + ';return { ptcgFlushAndExit, ptcgAdminAlert, ptcgDiskCheck };')(
  opt.jobs ?? new Set(), buf, flush, { exit: ex, on: opt.on ?? (() => {}), uptime: () => opt.up ?? 999, env: { ADMIN_EMAILS: 'a@x, b@x' } }, opt.app ?? { locals: {} }, { auth: () => ({ getUserByEmail: async (e) => { if (e === 'b@x') throw new Error('none'); return { uid: 'U-' + e }; } }) }, { sendNotification: async (u, b) => (opt.push ?? (async () => {}))(u, JSON.parse(b)) }, async () => '', opt.st ?? (() => ({})), () => ({}), { warn() {} });
await T('D1 重啟：先寫完回放才退出；沒東西就立刻退出；寫不完最多等 1.2 秒', async () => {
  let exits = 0, done; const wrote = [], waits = [], sig = [], jobs = new Set(); const buf = new Map([['m1', { steps: [1] }], ['m2', { steps: [] }]]);
  const o = ops(buf, (id) => { wrote.push(id); jobs.add(new Promise((r) => { done = r; })); }, () => { exits++; }, { jobs, on: (k) => sig.push(k), st: (f, ms) => { waits.push(ms); return {}; } });
  o.ptcgFlushAndExit(); await null; eq(waits.at(-1), 1200); eq([wrote, exits], [['m1'], 0]); done(); await new Promise((r) => setImmediate(r)); eq(exits, 1);
  eq(sig, ['SIGINT', 'SIGTERM']); let e2 = 0; ops(new Map(), () => {}, () => { e2++; }).ptcgFlushAndExit(); eq(e2, 1);
  let e3 = 0; ops(new Map(), () => {}, () => { e3++; }, { jobs: new Set([new Promise(() => {})]) }).ptcgFlushAndExit(); await new Promise((r) => setImmediate(r)); eq(e3, 0);   // 寫到一半的也要等
  return /_rsJobs\.add\(_job\);/.test(fn(SRV, 'function tReplayStepsFlush(matchId) {')) && /_rsJobs\.delete\(_job\);/.test(SRV);
});
await T('D2 告警：1 分鐘內卡住兩次才推播，1 小時最多一次，只推給管理員', async () => {
  const sent = [], app = { locals: {} }; ops(new Map(), () => {}, () => {}, { app, push: async (u, p) => sent.push([u, p]) });
  const t = Date.now(); app.locals._ptLagAlert(t, 1500); await new Promise((r) => setTimeout(r, 5)); eq(sent.length, 0);
  app.locals._ptLagAlert(t + 30000, 1500); app.locals._ptLagAlert(t + 40000, 1500); await new Promise((r) => setTimeout(r, 20));
  eq(sent.length, 1); eq(sent[0][0], ['U-a@x']);
  const s2 = [], a2 = { locals: {} }; ops(new Map(), () => {}, () => {}, { app: a2, up: 30, push: async (u) => s2.push(u) }); a2.locals._ptLagAlert(t, 1500); a2.locals._ptLagAlert(t + 1, 1500); await new Promise((r) => setTimeout(r, 10)); eq(s2.length, 0);
  // ⭐v6.774 管理員沒有登記裝置 ⇒ 回 false、不算已通知
  const s3 = [], db0 = globalThis.db; globalThis.db = subsDb(0); const o3 = ops(new Map(), () => {}, () => {}, { push: async (u) => s3.push(u) }); eq([await o3.ptcgAdminAlert('x', 't', 'b'), s3.length], [false, 0]); globalThis.db = db0; eq(await ops(new Map(), () => {}, () => {}, { push: async (u) => s3.push(u) }).ptcgAdminAlert('x', 't', 'b'), true);
  if (!SRV.includes('if (lag >= 1000) app.locals._ptLagAlert?.(now, lag);')) throw new Error('卡頓紀錄沒接上告警');
  return SRV.includes('if (pct < 15) void ptcgAdminAlert(') && SRV.includes('setInterval(ptcgDiskCheck, 3600000)');
});
await T('D3 前端當機回報：全站每分鐘最多 20 筆；前端每分頁最多 3 次、同一種一次、只收會員、不送牌組暱稱網址', async () => {
  const ep = fn(SRV, "app.post('/api/tournament/clientdiag', async (req, res) => {"); let h, clk = 1e6; const rows = [];
  new Function('app', 'tournIdentity', '_cdiagThrottle', '_cdiagPack', 'TCDIAG', 'isCasualReason', '_crashWin', 'Date', ep + ');')({ post: (_p, f) => { h = f; } }, async (q) => q.id, new Map(), () => ({ s: '', truncated: false, rawLen: 0 }), { insertOne: async (d) => rows.push(d) }, () => false, { at: 0, n: 0 }, { now: () => clk });
  const hit = (id) => h({ id, body: { reason: 'client-crash' } }, { json() {} });
  for (let i = 0; i < 30; i++) await hit({ uid: 'anon' + i, verified: false }); eq(rows.length, 0);
  for (let i = 0; i < 30; i++) await hit({ uid: 'same', verified: true }); eq(rows.length, 1);
  for (let i = 0; i < 30; i++) await hit({ uid: 'u' + i, verified: true }); eq(rows.length, 20);
  clk += 60000; await hit({ uid: 'z', verified: true }); eq(rows.length, 21);
  if (!/battleCrashReport\(err\);\n  \}/.test(GAME)) throw new Error('當機畫面沒有呼叫回報');
  const src = fn(GAME, 'function battleCrashReport(err: unknown) {').replace('(err: unknown)', '(err)'); const calls = [];
  const mk = (u) => new Function('battleCrashText', 'firebaseUser', '_crashSent', '_tPostClientDiag', 'VERSION', src + ';return battleCrashReport;')((e) => e, u, new Set(), (b) => { calls.push(['', b]); }, '6');
  mk(null)('a'); mk({ isAnonymous: true })('a'); eq(calls.length, 0);
  const r = mk({ isAnonymous: false }); for (const m of ['a', 'a', 'b', 'c', 'd']) r(m); eq(calls.map(([, b]) => b.crash.msg), ['a', 'b', 'c']);
  eq(Object.keys(calls[0][1]).sort(), ['crash', 'reason', 'room', 'ts', 'ver']); return calls[0][1].reason === 'client-crash';
});

// ── E 對戰中少問 ──
await T('E1 聊天：安靜 60 秒後 4 秒一次；有新訊息或打開聊天立刻回 1.5 秒', async () => {
  let src = fn(rd('src/lib/game/room-oracle.ts'), 'export function subscribeMessages(', ' {\n').replace('export ', '');
  src = (await (await import('esbuild')).transform(src, { loader: 'ts' })).code;
  let now = 1e6, msg = null, job = null; const L = {}, delays = [], doc = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  const win = { addEventListener: (k, f) => { L[k] = f; }, removeEventListener: (k) => { delete L[k]; } };
  const off = new Function('oracleListMessages', 'MESSAGES_LIMIT', 'setTimeout', 'clearTimeout', 'Date', 'window', 'console', 'document', src + ';return subscribeMessages;')(
    async () => { const m = msg; msg = null; return m; }, 100, (f, ms) => { delays.push(ms); job = f; return delays.length; }, () => { job = null; }, { now: () => now }, win, { warn() {} }, doc)('ab', () => {});
  const idle = () => new Promise((r) => setImmediate(r)), step = async () => { const f = job; job = null; await f(); };
  await idle(); eq(delays.at(-1), 1500); now += 59000; await step(); eq(delays.at(-1), 1500); now += 2000; await step(); eq(delays.at(-1), 4000);
  const n = delays.length; L['ptcg:chat-active'](); await idle(); if (delays.length !== n + 1) throw new Error('打開聊天沒有立刻補問'); eq(delays.at(-1), 1500);
  now += 61000; await step(); eq(delays.at(-1), 4000); doc.visibilityState = 'hidden'; await step(); eq(delays.at(-1), 5000); doc.visibilityState = 'visible'; msg = [{ createdAt: 5, uid: 'u', text: 't' }]; await step(); eq(delays.at(-1), 1500);
  off(); return !L['ptcg:chat-active'] && (GAME.match(/new Event\('ptcg:chat-active'\)/g) ?? []).length === 2;
});
await T('E2 錦標賽：背景分頁對戰 2.4 秒、觀戰 10 秒；前景節奏與打完後的節奏不變；觀戰回前景立刻補抓', async () => {
  const src = (await (await import('esbuild')).transform(fn(GAME, 'function tPollDesiredMs(', ': number {'), { loader: 'ts' })).code;
  const f = (hid, game) => new Function('game', '_tTabHidden', '_tLastStateChangeAt', 'mySeatIdx', src + ';return tPollDesiredMs;')(game, hid, Date.now(), 0);
  const pl = { phase: 'playing', activePlayerIndex: 1 }, over = { phase: 'game-over', winner: 0 };
  eq([f(true, pl)(false), f(true, pl)(true), f(false, pl)(false), f(false, { ...pl, activePlayerIndex: 0 })(false), f(false, pl)(true), f(true, over)(false), f(true, over)(true)], [2400, 10000, 800, 1200, 4000, 12000, 10000]);
  const line = /\n( +if \(isTournSpectator && tSpectateRoom && tPollTimer [^\n]*)/.exec(GAME)[1].replace('(game as any)', 'game'); let n = 0;
  const run = (sp, g) => new Function('isTournSpectator', 'tSpectateRoom', 'tPollTimer', 'game', 'startSpectatePoll', line)(sp, 'r', 1, g, () => { n++; });
  run(true, pl); run(false, pl); run(true, over); eq(n, 1);
});

// ── F 搜尋 ──
const seo = await import(pathToFileURL(join(ROOT, 'scripts/seo-prerender-meta.mjs')).href).catch(() => ({}));
await T('F1 卡片頁只剩一個標題、一條 canonical、一組分享資料（都是卡片自己的）', () => {
  const head = '<title>卡A</title><link rel="canonical" href="https://www.ptcg-tw-sim.com/card/1/"/><meta property="og:title" content="卡A"/><meta name="description" content="說明"/><meta property="og:description" content="說明"/><meta property="og:image" content="https://x/a.png"/><meta name="robots" content="index,follow"/></head>';
  const h = seo.transformCard(rd('src/app.html').replace('</head>', head)).html;
  for (const re of [/<title>/g, /rel="canonical"/g, /name="robots"/g, /property="og:title"/g, /name="description"/g, /property="og:description"/g, /property="og:image"/g, /property="og:url"/g]) eq((h.match(re) ?? []).length, 1);
  return h.includes('card/1/') && !h.includes('og:image:width') && !h.includes('href="https://www.ptcg-tw-sim.com/"');
});
await T('F2 好友頁不收錄；公布欄不寫首頁的 canonical；sitemap 日期自動寫、有積分賽', () => {
  const h = seo.transformNoindex(rd('src/app.html')).html; if (!h.includes('content="noindex"') || h.includes('rel="canonical"')) return false;
  eq(seo.stampSitemap('<lastmod>2020-01-01</lastmod><lastmod>x</lastmod>', 'D'), '<lastmod>D</lastmod><lastmod>D</lastmod>');
  const s = rd('scripts/seo-prerender-meta.mjs'); if (!/const NOINDEX = \['friends'\];/.test(s) || !/for \(const slug of NOINDEX\) processRoute/.test(s) || !s.includes("d === 'sets' ?")) throw new Error('好友頁或卡包目錄沒處理到'); return /'deck-posts': \{\n\s+noCanonical: true/.test(s) && rd('static/sitemap.xml').includes('.com/ranked<') && !rd('src/routes/ranked/+page.svelte').includes('noindex');
});
await T('F3 分享頁 canonical 指自己、sitemap 每篇只列一次、備用分享圖真的存在', () => {
  const img = [...new Set([...SRV.matchAll(/https:\/\/www\.ptcg-tw-sim\.com\/([\w-]+\.(?:png|jpg))/g)].map((m) => m[1]))];
  if (!img.length || !img.every((f) => existsSync(join(ROOT, 'static', f)))) throw new Error('圖不存在 ' + img);
  return SRV.includes('<link rel="canonical" href="${_seoHtmlEsc(shareUrl)}" />') && !SRV.includes('_seoXmlEsc(locPost)') && SRV.includes('_seoXmlEsc(locShare)');
});
await T('F4 離線程式的清單修剪認得卡包目錄（否則每次更新多下載 200KB）', async () => {
  const { trimServiceWorker } = await import(pathToFileURL(join(ROOT, 'scripts/route-preload.mjs')).href);
  const src = 'x=[a+"/cards"' + Array.from({ length: 120 }, (_, i) => `,a+"/card/${i}/",a+"/card/${i}/__data.json"`).join('') + ',a+"/card/sets/",a+"/card/sets/__data.json",a+"/card/sets/M7/",a+"/card/sets/M7/__data.json"]';
  eq(trimServiceWorker(src), { src: 'x=[a+"/cards"]', removed: 244 });
});
await T('F5 每張單卡頁都從卡包目錄走得到；相關卡牌的連結都存在、不連到自己、同名列不重複', async () => {
  const E = join(ROOT, '.x-v6773-e.ts'), O = join(ROOT, '.x-v6773-o.mjs');
  try {
    writeFileSync(E, "export * from './src/lib/server/cardIndex';");
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', alias: { '$lib': join(ROOT, 'src/lib') }, logLevel: 'silent' });
    const cwd = process.cwd(); process.chdir(ROOT);
    try {
      const M = await import(pathToFileURL(O).href), ids = new Set(M.getStdCardIds()); if (ids.size < 5000) throw new Error('卡太少');
      const seen = new Set(M.getDirectorySets().flatMap((s) => M.getDirectoryCards(s.code)).map((c) => c.id)); eq(seen.size, ids.size);
      let evo = 0; for (const id of ids) { const L = M.getCardLinks(M.getCardMap().get(id)); const all = [...L.same, ...L.from, ...L.to, L.prev, L.next].filter(Boolean); if (!all.every((c) => ids.has(c.id) && c.id !== id) || L.same.length > 12 || new Set(L.same.map((c) => c.no)).size !== L.same.length) throw new Error('連結不對 ' + id); evo += L.to.length; }
      return evo > 1000;
    } finally { process.chdir(cwd); }
  } finally { for (const p of [E, O]) try { unlinkSync(p); } catch { /* 沒產生 */ } }
});
await T('F6 熱門牌組場數不到 20 場不顯示勝率', () => { eq((rd('src/routes/deck-posts/+page.svelte').match(/m\.winRate !== null && m\.games >= 20/g) ?? []).length, 2); });

await T('G1 線索中介層：用真的 express 跑，排在最前面、會放行、連提早回應的請求都記得到；其他中介層順序不變', async () => {
  const express = (await import('express')).default; const app = express(), seen = [], order = [];
  app.use((q, r, n) => { order.push('a'); if (q.url === '/early') return r.end('e'); n(); }); app.get('/x', (_q, r) => { order.push('x'); r.end('x'); });
  new Function('app', 'ptcgTraceReq', 'console', between(SRV, '// >>> v237-trace-mw', '// <<< v237-trace-mw'))(app, (m, u) => { seen.push(u); order.push('t'); }, { log: (s) => { if (!s.includes('hoisted=true')) throw new Error(s); }, warn: (s) => { throw new Error(s); } });
  const srv = app.listen(0); await new Promise((r) => srv.once('listening', r));
  try { const u = 'http://127.0.0.1:' + srv.address().port; eq([await (await fetch(u + '/x')).text(), await (await fetch(u + '/early')).text()], ['x', 'e']); } finally { srv.closeAllConnections?.(); srv.close(); }
  eq(seen, ['/x', '/early']); eq(order, ['t', 'a', 'x', 't', 'a']);
});
await T('G2 主辦次數投影夠用、個人戰績用同一份投影、記憶體回收觀察器有接上、伺服器建置不合併小片段', () => {
  return SRV.includes("{ projection: { createdBy: 1, proposerName: 1, createdAt: 1 } }).toArray();") && SRV.includes("TARCHIVE.find({ 'players.email': id.email }, SEASON_ARCHIVE_OPTS)") && SRV.includes("observe({ entryTypes: ['gc'] })")
    && /if \(c\.build\.ssr\) for \(const o of [^\n]+delete o\.experimentalMinChunkSize;/.test(rd('vite.config.js'));
});

console.log(`\ntest-v6773-server-and-seo：${pass} 通過、${bad.length} 失敗`);
if (bad.length) process.exit(1);
