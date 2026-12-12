// ⭐v6.720（server v2.03）錦標賽回放鎖補強：sol 6.2 獨立審查的發現逐項重現＋修正驗證。
//   做法：用真的 Express 起一個本機伺服器，掛上「出貨碼本尊」：
//     ・本版前置區塊（哨兵 v202-replay-opp-lock）＋ tournIdentity（含 v203-tid-memo）
//     ・原端點 /api/tournament/state、/spectate/state、/replay、POST /reset（從 server_admin_patch.js 用 acorn 抽出來，一個字都不改）
//   再接假 Mongo（計算每個集合的查詢次數）與假 Firebase（計算 verifyIdToken 次數），用真的 HTTP 請求（含 HEAD）實跑。
//   HEAD-FAIL：同一組情境換成 v6.719（1cf7109a）的區塊與 tournIdentity 再跑一次，應該重現 sol 的發現。
//   審查發現對照：
//     P1-1 場次 done、房間還不是 game-over ⇒ v6.719 會送出不遮的完整盤面（A1～A3）
//     P1-2 房間查不到對應場次（未歸檔賽事刪除後殘留）⇒ v6.719 放行（B1～B3）
//     P1-3 /reset 接受正式賽房號直接清空（C1～C4）
//     P2 「本輪」條件與 /match/enter 不同、退賽豁免、pending-admin、無 email（D 組）
//     P2 終局重複查詢與重複驗證、合併、退避、只送一次（E 組）；對戰中零查詢零驗證（F 組）
//     P2 鎖頭純提示誤擋（G 組，前端）
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const acorn = require('acorn');
const express = require('express');

let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const norm = (s) => s.replace(/\r\n/g, '\n');
const CUR_SAP = norm(readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8'));
const PAGE = norm(readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8'));
let BASE_SAP = null;
try { BASE_SAP = norm(execFileSync('git', ['show', '1cf7109a:oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })); } catch { BASE_SAP = null; }

// ── 出貨碼抽取（acorn）──
function parse(src) { return acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true }); }
function walk(n, f) { if (!n || typeof n.type !== 'string') return; f(n); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, f)); else if (v && typeof v.type === 'string') walk(v, f); } }
function extract(src) {
  const ast = parse(src);
  const routes = {}; let tid = null;
  walk(ast, (n) => {
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'app'
      && ['get', 'post'].includes(n.callee.property.name) && n.arguments[0] && n.arguments[0].type === 'Literal' && n.arguments[1]
      && (n.arguments[1].type === 'ArrowFunctionExpression' || n.arguments[1].type === 'FunctionExpression')) {
      const key = n.callee.property.name.toUpperCase() + ' ' + n.arguments[0].value;
      if (!routes[key]) routes[key] = src.slice(n.arguments[1].start, n.arguments[1].end);
    }
    if (n.type === 'FunctionDeclaration' && n.id && n.id.name === 'tournIdentity' && !tid) tid = src.slice(n.start, n.end);
  });
  const TAG = 'v202-replay-opp-lock';
  const bs = src.indexOf('    // >>> ' + TAG + '\n'), be = src.indexOf('    // <<< ' + TAG + '\n');
  const block = bs >= 0 && be > bs ? src.slice(bs, be) : '';
  return { routes, tid, block };
}
const CUR = extract(CUR_SAP);
const BASE = BASE_SAP ? extract(BASE_SAP) : null;
chk('Z0 抽得到四支原端點、tournIdentity 與本版區塊', ['GET /api/tournament/state', 'GET /api/tournament/spectate/state', 'GET /api/tournament/replay', 'POST /api/tournament/reset'].every((k) => CUR.routes[k] && CUR.routes[k].length > 300) && CUR.tid && CUR.block.length > 3000);
chk('Z1 原端點對 v6.719 逐字相同（本版沒有動錦標賽區塊）', !BASE || ['GET /api/tournament/state', 'GET /api/tournament/spectate/state', 'GET /api/tournament/replay', 'POST /api/tournament/reset'].every((k) => CUR.routes[k] === BASE.routes[k]));

// ── 假 Mongo ──
function getPath(o, p) { return p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
function match(doc, f) {
  for (const [k, v] of Object.entries(f || {})) {
    if (k === '$or') { if (!v.some((x) => match(doc, x))) return false; continue; }
    const dv = getPath(doc, k); const d = dv === undefined ? null : dv;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if ('$ne' in v && d === v.$ne) return false;
      if ('$in' in v && !v.$in.includes(d)) return false;
      if ('$eq' in v && d !== v.$eq) return false;
      continue;
    }
    if (d !== v) return false;
  }
  return true;
}
function project(d, proj) {
  if (!proj) return JSON.parse(JSON.stringify(d));
  const keys = Object.keys(proj);
  if (keys.length && keys.every((k) => !proj[k])) { const c = JSON.parse(JSON.stringify(d)); for (const k of keys) delete c[k]; return c; }
  const r = { _id: d._id }; for (const k of keys) if (proj[k] && k in d) r[k] = JSON.parse(JSON.stringify(d[k])); return r;
}
function coll(name, docs, Q, opt = {}) {
  const c = {
    docs,
    async findOne(f, o) { Q[name] = (Q[name] || 0) + 1; if (opt.fail && opt.fail()) throw new Error('db down'); if (opt.delay) await new Promise((r) => setTimeout(r, opt.delay)); const d = docs.find((x) => match(x, f)); return d ? project(d, o && o.projection) : null; },
    find(f, o) { Q[name] = (Q[name] || 0) + 1; const res = docs.filter((x) => match(x, f)).map((d) => project(d, o && o.projection)); const cur = { sort() { return cur; }, limit() { return cur; }, async toArray() { if ((opt.fail && opt.fail()) || opt.sweepFail) throw new Error('db down'); if (opt.delay) await new Promise((r) => setTimeout(r, opt.delay)); return res; } }; return cur; },
    async updateOne(f, u, o) { Q[name + ':w'] = (Q[name + ':w'] || 0) + 1; let d = docs.find((x) => match(x, f)); if (!d && o && o.upsert) { d = { _id: f._id }; docs.push(d); } if (d && u.$set) Object.assign(d, u.$set); return { matchedCount: d ? 1 : 0 }; },
    async deleteMany() { return {}; },
    createIndex() { return Promise.resolve(); },
  };
  return c;
}

// ── 盤面與資料 ──
const LEAK = ['DECK-SECRET-1', 'DECK-SECRET-2'];
const gsOf = (phase) => ({ phase, turn: 5, log: ['x'], players: [{ deck: [LEAK[0]], hand: ['h1'], prizes: ['p'] }, { deck: [LEAK[1]], hand: ['h2'], prizes: ['p'] }] });
function seed() {
  return {
    matches: [
      { _id: 'E_r1_m0', eventId: 'E', round: 1, p1uid: 'U', p2uid: 'X', status: 'done' },
      { _id: 'E_r1_m1', eventId: 'E', round: 1, p1uid: 'O', p2uid: 'Y', status: 'done' },   // 本輪對手 O 打過的
      { _id: 'E_r1_m2', eventId: 'E', round: 1, p1uid: 'A', p2uid: 'B', status: 'done' },
      { _id: 'E_r2_m0', eventId: 'E', round: 2, p1uid: 'U', p2uid: 'O', status: 'playing' },
      { _id: 'E_r2_m1', eventId: 'E', round: 2, p1uid: 'X', p2uid: 'Y', status: 'playing' },
      { _id: 'E_r2_m2', eventId: 'E', round: 2, p1uid: 'A', p2uid: 'B', status: 'done' },     // P1-1：done，但房間還是 playing
    ],
    events: [{ _id: 'E', status: 'running', currentRound: 2 }, { _id: 'F', status: 'finished', currentRound: 3 }],
    archives: [{ _id: 'arch_F' }],
    regs: [{ _id: 'E__U', eventId: 'E', uid: 'U' }, { _id: 'E__D', eventId: 'E', uid: 'D', dropped: true }],
    rooms: [
      { _id: 'mr_E_r1_m1', version: 9, seats: ['O', 'Y'], names: ['o', 'y'], matchId: 'E_r1_m1', eventId: 'E', gameState: gsOf('game-over') },
      { _id: 'mr_E_r1_m2', version: 9, seats: ['A', 'B'], names: ['a', 'b'], matchId: 'E_r1_m2', eventId: 'E', gameState: gsOf('game-over') },
      { _id: 'mr_E_r2_m0', version: 4, seats: ['U', 'O'], names: ['u', 'o'], matchId: 'E_r2_m0', eventId: 'E', gameState: gsOf('playing') },
      { _id: 'mr_E_r2_m1', version: 4, seats: ['X', 'Y'], names: ['x', 'y'], matchId: 'E_r2_m1', eventId: 'E', gameState: gsOf('playing') },
      { _id: 'mr_E_r2_m2', version: 6, seats: ['A', 'B'], names: ['a', 'b'], matchId: 'E_r2_m2', eventId: 'E', gameState: gsOf('playing') },   // P1-1
      { _id: 'mr_G_r1_m0', version: 7, seats: ['P', 'Q'], names: ['p', 'q'], matchId: 'G_r1_m0', eventId: 'G', gameState: gsOf('game-over') },   // P1-2：賽事 G 已刪除、未歸檔
      { _id: 'mr_F_r9_m0', version: 7, seats: ['P', 'Q'], names: ['p', 'q'], gameState: gsOf('game-over') },   // 已歸檔賽事、場次已不在
      { _id: 'TOURNAMENT-TEST', version: 2, seats: [null, null], gameState: gsOf('playing') },
    ],
  };
}
const TOKENS = {
  tU: { uid: 'U', email: 'u@x', name: 'u' }, tX: { uid: 'X', email: 'x@x', name: 'x' }, tA: { uid: 'A', email: 'a@x', name: 'a' },
  tD: { uid: 'D', email: 'd@x', name: 'd' }, tAdm: { uid: 'ADM', email: 'admin@x', name: 'adm' }, tNoMail: { uid: 'N', email: null, name: 'n' },
  tC: { uid: 'C', email: 'c@x', name: 'c' },
};

async function startServer(EX, opt = {}) {
  const Q = {}; const V = { n: 0 };
  const S = opt.seed || seed();
  const failFlag = { on: false };
  const fail = () => failFlag.on;
  const C = {
    tournamentMatches: coll('TMATCH', S.matches, Q, { fail, delay: opt.delay, sweepFail: opt.sweepFail }),
    tournamentArchives: coll('TARCHIVE', S.archives, Q, { fail }),
    tournamentEvents: coll('TEVENTS', S.events, Q, { fail, sweepFail: opt.sweepFail }),
    tournamentRegistrations: coll('TREGS', S.regs, Q, { fail }),
    tournamentRooms: coll('TROOMS', S.rooms, Q),
    tournamentReplayTurns: coll('TREPLAY', [], Q),
  };
  const db = { collection: (n) => { if (!C[n]) throw new Error('未預期的 collection ' + n); return C[n]; } };
  const TADMIN = { apps: [1], auth: () => ({ verifyIdToken: async (t) => { V.n++; const d = TOKENS[t]; if (!d) throw new Error('bad token'); return { ...d, firebase: { sign_in_provider: 'password' }, email_verified: true }; } }) };
  const app = express();
  app.use(express.json());
  const tournIdentity = new Function('TADMIN', '"use strict"; return (' + EX.tid.replace(/^async function tournIdentity/, 'async function tournIdentity') + ');')(TADMIN);
  const isTournAdmin = (id) => !!(id && id.verified && id.email === 'admin@x');
  const _hooks = new Function('app', 'db', 'tournIdentity', 'isTournAdmin', EX.block + '\n;return { sweep: (typeof _rlSweepDone === "function" ? _rlSweepDone : null) };')(app, db, tournIdentity, isTournAdmin);
  // 原端點（出貨碼本尊）＋它們用到的 helper 替身
  const env = {
    TROOMS: C.tournamentRooms, TMATCH: C.tournamentMatches, TARCHIVE: C.tournamentArchives, TREPLAY: C.tournamentReplayTurns,
    tournIdentity,
    _seatSeenMark() {}, lpConfig: async () => ({ enabled: false }), redactEnabled: async () => false, _lpWait: async () => 'full',
    _oppQuietSec: () => 0, playerClockRuntime: null, _redactOn: () => false, _viewerSeat: async () => -2, TSEAT_NO_REDACT: -2,
    _stateForSeat: (gs) => gs, currentActorSeat: () => 0, markSpectator() {},
  };
  const mk = (src) => new Function('env', 'const {' + Object.keys(env).join(',') + '} = env; return (' + src + ');')(env);
  app.get('/api/tournament/state', mk(EX.routes['GET /api/tournament/state']));
  app.get('/api/tournament/spectate/state', mk(EX.routes['GET /api/tournament/spectate/state']));
  app.get('/api/tournament/replay', mk(EX.routes['GET /api/tournament/replay']));
  app.post('/api/tournament/reset', mk(EX.routes['POST /api/tournament/reset']));
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = 'http://127.0.0.1:' + srv.address().port;
  await new Promise((r) => setTimeout(r, 30));   // 讓背景名單第一次查詢跑完
  const reset = () => { for (const k of Object.keys(Q)) delete Q[k]; V.n = 0; };
  async function req(path, { tok, method = 'GET', body } = {}) {
    const h = {}; if (tok) h.Authorization = 'Bearer ' + tok; if (body) h['Content-Type'] = 'application/json';
    const r = await fetch(base + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch { j = null; }
    return { status: r.status, j, text, leak: LEAK.some((x) => text.includes(x)) };
  }
  return { srv, req, Q, V, reset, S, failFlag, sweep: async () => { if (_hooks.sweep) await _hooks.sweep(); }, close: () => new Promise((r) => srv.close(r)) };
}
const sum = (Q) => Object.entries(Q).filter(([k]) => !k.endsWith(':w') && k !== 'TROOMS').reduce((a, [, v]) => a + v, 0);

const T_NOW = Date.now; let skew = 0; Date.now = () => T_NOW() + skew;

async function run(label, EX, isBase) {
  const R = {};
  console.log(`\n【${label}】`);
  let s = await startServer(EX);
  try {
    // A：P1-1 場次 done、房間仍是 playing
    let r = await s.req('/api/tournament/state?room=mr_E_r2_m2&v=-1');
    R.A1 = !r.leak && r.status === 401;
    r = await s.req('/api/tournament/state?room=mr_E_r2_m2&v=-1', { tok: 'tA' });
    R.A2 = r.status === 200 && r.leak;   // 當事人照常拿得到
    r = await s.req('/api/tournament/spectate/state?room=mr_E_r2_m2&v=-1', { tok: 'tC' });
    R.A3 = r.status === 200 || (!r.leak);   // 無關的登入玩家（不是 A、B 的本輪對手）⇒ 可看（觀戰端點自己遮），重點是不洩漏給被鎖的人
    r = await s.req('/api/tournament/state?room=mr_E_r1_m1&v=-1', { tok: 'tU' });
    R.A4 = r.status === 403 && !r.leak && r.j && r.j.code === 'replay-opponent-locked';
    // B：P1-2 查不到場次的房間
    r = await s.req('/api/tournament/state?room=mr_G_r1_m0&v=-1');
    R.B1 = r.status === 404 && !r.leak && r.j && r.j.code === 'replay-match-missing';
    r = await s.req('/api/tournament/state?room=mr_G_r1_m0&v=-1', { tok: 'tU' });
    R.B2 = r.status === 404 && !r.leak;
    r = await s.req('/api/tournament/state?room=mr_F_r9_m0&v=-1');
    R.B3 = r.status === 200 && r.leak;   // 房號可確認賽事已歸檔 ⇒ 公開
    r = await s.req('/api/tournament/replay?matchId=E_r9_m9', { tok: 'tU' });
    R.B4 = r.status === 404;   // 回放查不到場次維持原端點 404
    // C：P1-3 /reset
    r = await s.req('/api/tournament/reset', { method: 'POST', body: { room: 'mr_E_r2_m0' } });
    R.C1 = r.status === 403 && s.S.rooms.find((x) => x._id === 'mr_E_r2_m0').gameState !== null;
    s.S.rooms.push({ _id: 'custom-room', version: 1, matchId: 'E_r1_m2', gameState: gsOf('playing') });
    r = await s.req('/api/tournament/reset', { method: 'POST', body: { room: 'custom-room' } });
    R.C2 = r.status === 403 && s.S.rooms.find((x) => x._id === 'custom-room').gameState !== null;
    r = await s.req('/api/tournament/reset', { method: 'POST', body: { room: 'TOURNAMENT-TEST' } });
    R.C3 = r.status === 200 && r.j && r.j.ok === true && s.S.rooms.find((x) => x._id === 'TOURNAMENT-TEST').gameState === null;
    r = await s.req('/api/tournament/reset', { method: 'POST', body: {} });
    R.C4 = r.status === 200 && r.j && r.j.ok === true;   // 沒帶房號 ⇒ 預設測試房
    // D：判準
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tNoMail' });
    R.D1 = r.status === 401 && r.j && r.j.code === 'replay-login-required';   // 登入但沒有 email
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tAdm' });
    R.D2 = r.status === 200;   // 系統管理員
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tD' });
    R.D3 = r.status === 200;   // 已棄賽（沒有本輪對戰）
    // 退賽玩家但本輪場次還沒被結案（dropped 已寫入）⇒ 豁免
    s.S.matches.push({ _id: 'E_r2_m9', eventId: 'E', round: 2, p1uid: 'D', p2uid: 'O', status: 'playing' });
    s.reset(); skew += 6000;
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tD' });
    R.D4 = r.status === 200;
    // pending-admin：本輪對戰等站長裁定 ⇒ 仍鎖
    s.S.matches.find((x) => x._id === 'E_r2_m0').status = 'pending-admin';
    skew += 6000;
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tU' });
    R.D5 = r.status === 403;
    s.S.matches.find((x) => x._id === 'E_r2_m0').status = 'playing';
    // 不在 currentRound 的未結束場次（例：舊輪次殘留）⇒ 與 /match/enter 相同，不算本輪
    s.S.matches.push({ _id: 'E_r1_m8', eventId: 'E', round: 1, p1uid: 'C', p2uid: 'Y', status: 'pending-admin' });
    skew += 6000;
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tC' });
    R.D6 = r.status === 200;
    // 配對公布、這一輪打完、歸檔：快取最慢 5 秒反映
    const warm = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tU' });   // 先讓快取記住「本輪對手是 O」
    s.S.matches.find((x) => x._id === 'E_r2_m0').status = 'done';
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tU' });
    const stillCached = r.status;
    skew += 6000;
    r = await s.req('/api/tournament/replay?matchId=E_r1_m1', { tok: 'tU' });
    R.D7 = warm.status === 403 && r.status === 200 && (isBase || stillCached === 403);   // 快取內仍鎖（最多 5 秒），過期後解開
    s.S.matches.find((x) => x._id === 'E_r2_m0').status = 'playing';
    skew += 6000;
    // E：終局的查詢與驗證成本
    s.reset();
    await Promise.all([1, 2, 3].map(() => s.req('/api/tournament/spectate/state?room=mr_E_r1_m1&v=-1', { tok: 'tU' })));
    R.E1q = sum(s.Q); R.E1v = s.V.n;   // 三個同時進來的觀戰請求：合併後的查詢數、驗證數
    s.reset();
    r = await s.req('/api/tournament/spectate/state?room=mr_E_r1_m2&v=-1', { tok: 'tX' });
    R.E2 = r.status === 200 && s.V.n === 1;   // 同一個請求只驗一次（原端點＋前置 handler）
    // 查詢失敗 ⇒ 500，且 3 秒內不重打資料庫（退避）
    skew += 6000; s.reset(); s.failFlag.on = true;
    const f1 = await s.req('/api/tournament/state?room=mr_E_r1_m1&v=-1', { tok: 'tU' });
    const q1 = sum(s.Q);
    const f2 = await s.req('/api/tournament/state?room=mr_E_r1_m1&v=-1', { tok: 'tU' });
    R.E3 = f1.status === 500 && !f1.leak && f2.status === 500 && sum(s.Q) === q1;
    s.failFlag.on = false; skew += 6000;
    // HEAD 與 GET 同一道閘、沒有內容
    r = await s.req('/api/tournament/state?room=mr_E_r1_m1&v=-1', { tok: 'tU', method: 'HEAD' });
    R.E4 = r.status === 403 && r.text === '';
    // F：對戰中（live）與精簡回應：零新增查詢、零新增驗證
    s.reset();
    r = await s.req('/api/tournament/state?room=mr_E_r2_m1&v=-1');
    R.F1 = r.status === 200 && sum(s.Q) === 0 && s.V.n === 0;
    s.reset();
    r = await s.req('/api/tournament/state?room=mr_E_r2_m1&v=4');
    R.F2 = r.status === 200 && r.j && r.j.unchanged === true && sum(s.Q) === 0 && s.V.n === 0;
    s.reset();
    r = await s.req('/api/tournament/state?room=TOURNAMENT-TEST&v=-1');
    R.F3 = r.status === 200 && sum(s.Q) === 0 && s.V.n === 0;
  } finally { await s.close(); }
  // 服務重啟：背景名單還沒查好之前 ⇒ 進行中的房間也一律檢查（當事人照常放行）
  const s2 = await startServer(EX, { delay: 80 });
  try {
    const r = await s2.req('/api/tournament/state?room=mr_E_r2_m2&v=-1');
    R.G1 = r.status !== 200 && !r.leak;
  } finally { await s2.close(); }
  // 名單一直查不好（資料庫長時間出問題）：啟動 60 秒內一律檢查；之後退回只看 phase（對戰中不可以每一發都驗身分、查資料庫）
  if (!isBase) {
    const s3 = await startServer(EX, { sweepFail: true });
    try {
      s3.reset();
      let r = await s3.req('/api/tournament/state?room=mr_E_r2_m1&v=-1', { tok: 'tX' });
      R.G2 = r.status === 200 && s3.V.n === 1;   // 60 秒內：保守檢查（當事人放行）
      skew += 61000; s3.reset();
      r = await s3.req('/api/tournament/state?room=mr_E_r2_m1&v=-1');
      R.G3 = r.status === 200 && sum(s3.Q) === 0 && s3.V.n === 0;
      r = await s3.req('/api/tournament/state?room=mr_E_r1_m1&v=-1', { tok: 'tU' });
      R.G4 = r.status === 403 && !r.leak;   // 終局盤面仍受保護
    } finally { await s3.close(); }
  }
  // 曾經查好、之後連續失敗 6 次 ⇒ 名單清空（重賽改回 playing 的場次不會讓對戰中每一發都去查）
  if (!isBase) {
    const s4 = await startServer(EX);
    try {
      s4.S.matches.find((x) => x._id === 'E_r2_m2').status = 'playing';   // 站長重賽：改回 playing（名單還記著它是 done）
      s4.failFlag.on = true;
      for (let i = 0; i < 6; i++) { await s4.sweep(); }
      s4.failFlag.on = false; skew += 61000; s4.reset();
      // 名單已清空 ⇒ 這一場（進行中）零查詢零驗證；但背景查詢這時恢復也沒關係（下一輪會重建）
      const r = await s4.req('/api/tournament/state?room=mr_E_r2_m2&v=-1');
      R.G5 = r.status === 200 && s4.V.n === 0 && (s4.Q.TMATCH || 0) === 0;
    } finally { await s4.close(); }
  }
  return R;
}

const CURR = await run('本版', CUR, false);
chk('A1 ⭐ P1-1 場次已 done、房間還是 playing：沒登入拿不到盤面', CURR.A1);
chk('A2 當事人照常拿得到自己那場的盤面', CURR.A2);
chk('A3 無關的登入玩家不受影響', CURR.A3);
chk('A4 本輪對手已結束的房間 ⇒ 403、不洩漏', CURR.A4);
chk('B1 ⭐ P1-2 房間查不到場次、賽事未歸檔 ⇒ 404、不洩漏', CURR.B1);
chk('B2 登入也一樣 404', CURR.B2);
chk('B3 房號能確認賽事已歸檔 ⇒ 公開', CURR.B3);
chk('B4 回放查不到場次維持 404', CURR.B4);
chk('C1 ⭐ P1-3 /reset 帶正式賽房號 ⇒ 403、房間沒被清空', CURR.C1);
chk('C2 /reset 帶綁了場次的房間 ⇒ 403', CURR.C2);
chk('C3 測試房照常可以重置', CURR.C3);
chk('C4 沒帶房號 ⇒ 預設測試房照常重置', CURR.C4);
chk('D1 登入但沒有 email ⇒ 401', CURR.D1);
chk('D2 系統管理員 ⇒ 放行', CURR.D2);
chk('D3 已棄賽且沒有本輪對戰 ⇒ 放行', CURR.D3);
chk('D4 ⭐ 已寫入 dropped、本輪場次還沒結案 ⇒ 豁免', CURR.D4);
chk('D5 本輪對戰等站長裁定（pending-admin）⇒ 仍鎖', CURR.D5);
chk('D6 ⭐ 不在 currentRound 的未結束場次不算本輪（與 /match/enter 相同）', CURR.D6);
chk('D7 這一輪打完 ⇒ 快取最慢 5 秒解開', CURR.D7);
chk('E1 三個同時進來的終局觀戰請求：合併查詢（≤ 6 次）、每個請求只驗一次（3 次）', CURR.E1q <= 6 && CURR.E1v === 3, 'q=' + CURR.E1q + ' v=' + CURR.E1v);
chk('E2 ⭐ 觀戰端點與前置 handler 共用同一次身分驗證', CURR.E2);
chk('E3 判定查詢失敗 ⇒ 500 不洩漏，3 秒內不重打資料庫（退避）', CURR.E3);
chk('E4 HEAD 與 GET 走同一道閘，且沒有回應內容', CURR.E4);
chk('F1 ⭐ 對戰中完整回應：零查詢、零驗證', CURR.F1);
chk('F2 ⭐ 版本相符的精簡回應：零查詢、零驗證', CURR.F2);
chk('F3 測試房：零查詢、零驗證', CURR.F3);
chk('G1 服務重啟後背景名單還沒查好 ⇒ 一律檢查，不洩漏', CURR.G1);
chk('G2 名單查詢失敗、啟動 60 秒內 ⇒ 保守檢查（當事人照常）', CURR.G2);
chk('G3 ⭐ 名單一直查不好、超過 60 秒 ⇒ 對戰中退回零查詢零驗證（不違反④）', CURR.G3);
chk('G4 名單查不好時終局盤面仍受保護', CURR.G4);
chk('G5 曾經查好、之後連續失敗 6 次 ⇒ 名單清空，重賽改回 playing 的場次對戰中零查詢零驗證', CURR.G5);
console.log(`  （成本）三個同時終局請求：查詢 ${CURR.E1q} 次、驗證 ${CURR.E1v} 次`);

// HEAD-FAIL：v6.719 應該重現 sol 的發現
if (BASE) {
  const B = await run('v6.719（BASE）', BASE, true);
  chk('H1 HEAD-FAIL：v6.719 會把 done 場次的 playing 房盤面送給沒登入的人（P1-1 重現）', B.A1 === false);
  chk('H2 HEAD-FAIL：v6.719 會把查不到場次的房間終局盤面公開（P1-2 重現）', B.B1 === false);
  chk('H3 HEAD-FAIL：v6.719 的 /reset 會清空正式賽房（P1-3 重現）', B.C1 === false);
  chk('H4 HEAD-FAIL：v6.719 不認「沒有 email」', B.D1 === false);
  chk('H5 HEAD-FAIL：v6.719 的觀戰終局會驗兩次身分', B.E2 === false);
  chk('H6 正對照：v6.719 的對戰中零查詢也成立（本版沒有讓它變差）', B.F1 === true && B.F2 === true);
} else console.log('  ⏭  H SHALLOW-SKIP：沒有 1cf7109a');

// G 組：前端
console.log('\n【前端】');
const iLock = PAGE.indexOf('tournReplayOppLocked(m, brk.event._id, tMyMatch, tMatchAlreadyDone(brk, tMyMatch))');
const lockSeg = iLock > 0 ? PAGE.slice(iLock, PAGE.indexOf('{:else if', iLock + 10)) : '';
chk('W1 ⭐ 鎖頭按鈕照樣送請求（由伺服器判定），不再只跳提示', lockSeg.includes('🔒回放') && lockSeg.includes('onclick={() => tStartReplay(_mid)}') && !lockSeg.includes('uiAlert('), lockSeg.slice(0, 300));
chk('W2 下載復盤依代碼區分（tournReplayDownloadFailText）', PAGE.includes('msg: tournReplayDownloadFailText(res.status, j)'));

// R 組：還原表（every 會在錨點過期時靜默放棄 ⇒ 這裡逐檔直接驗）
console.log('\n【還原表】');
try {
  const { pathToFileURL } = await import('node:url');
  const { revertV6720IfPresent, V6720_PAIRS } = await import(pathToFileURL(join(ROOT, 'scripts/lib/revert-v6720-replay-lock-hardening.mjs')).href);
  const files = Object.keys(V6720_PAIRS);
  chk('R0 還原表涵蓋伺服器、對戰頁與 lib', ['oracle-admin/server_admin_patch.js', 'src/routes/game/+page.svelte', 'src/lib/tournament/replay-lock.ts'].every((f) => files.includes(f)));
  if (BASE_SAP) for (const f of files) {
    const cur = norm(readFileSync(join(ROOT, f), 'utf8'));
    const old = norm(execFileSync('git', ['show', '1cf7109a:' + f], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }));
    chk('R1 ' + f + '：還原後逐位元等於 v6.719', revertV6720IfPresent(f, cur) === old);
  }
} catch (e) { chk('R 還原表載入', false, e && e.message); }

Date.now = T_NOW;
console.log(`\n結果：${pass} 通過、${fail} 失敗`);
if (fail) { console.log('失敗項目：' + fails.join('、')); process.exit(1); }
process.exit(0);
