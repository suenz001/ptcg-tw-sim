// ⭐v6.719 錦標賽回放：本輪對手的場次上鎖＋賽事進行中看回放要登入（server v2.02，哨兵 v202-replay-opp-lock）。
//   站長 2026-12-12 裁定：
//     ① 賽事進行中（尚未歸檔）看回放一律要登入；歸檔後維持公開。
//     ② 下一輪對手公布後，不給看「本輪對手」打過的場次（只鎖那些場次），這一輪打完就解開。
//     ③ 觀戰不受影響。
//   A 組：伺服器前置 handler 實跑（假 Mongo、假身分），逐情境斷言放行／401／403／500。
//   B 組：前置 handler 註冊在兩支原端點之前、原端點一個字都沒動（對 BASE 逐字比對）。
//   C 組：前端 lib 行為（帶憑證、錯誤文字、上鎖提示）。
//   D 組：對戰頁接線（兩個取用點都帶憑證、上鎖按鈕在一般回放按鈕之前）。
//   HEAD-FAIL：BASE 沒有這個區塊／lib ⇒ 各條各自紅（Rule 41，不整支 throw）。
import { readFileSync, existsSync, writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

import { revertV6723IfPresent } from './lib/revert-v6723-deck-post-author.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SAP_PATH = join(ROOT, 'oracle-admin/server_admin_patch.js');
const PAGE_PATH = join(ROOT, 'src/routes/game/+page.svelte');
const LIB_PATH = join(ROOT, 'src/lib/tournament/replay-lock.ts');
const SAP = readFileSync(SAP_PATH, 'utf8').replace(/\r\n/g, '\n');
const PAGE = readFileSync(PAGE_PATH, 'utf8').replace(/\r\n/g, '\n');

let pass = 0, fail = 0;
const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + extra : '')); }
}

// ─────────────────────────────────────────────── A 組：伺服器前置 handler 實跑
console.log('A. 伺服器前置 handler（v202-replay-opp-lock）');
const TAG = 'v202-replay-opp-lock';
const _bs = SAP.indexOf('    // >>> ' + TAG + '\n');
const _be = SAP.indexOf('    // <<< ' + TAG + '\n');
const BLOCK = (_bs >= 0 && _be > _bs) ? SAP.slice(_bs, _be + ('    // <<< ' + TAG + '\n').length) : null;
chk('A0 找得到哨兵區塊且長度合理', !!BLOCK && BLOCK.length > 1500 && BLOCK.length < 12000, BLOCK ? 'len=' + BLOCK.length : '沒有區塊');

/** 假 Mongo：只做這個區塊真的用到的 findOne 條件（_id、eventId 相等、$ne、$or）。 */
function matchFilter(doc, f) {
  for (const [k, v] of Object.entries(f)) {
    if (k === '$or') { if (!v.some((sub) => matchFilter(doc, sub))) return false; continue; }
    const dv = doc[k] === undefined ? null : doc[k];
    if (v && typeof v === 'object' && '$in' in v) { if (!v.$in.includes(dv)) return false; continue; }
    if (v && typeof v === 'object' && '$ne' in v) { if (dv === v.$ne) return false; continue; }
    if (dv !== v) return false;
  }
  return true;
}
function fakeColl(docs, counter, opts = {}) {
  return {
    async findOne(f, o) {
      counter.n++;
      if (opts.throwOn && opts.throwOn(f)) throw new Error('db down');
      const d = docs.find((x) => matchFilter(x, f));
      if (!d) return null;
      if (o && o.projection) { const r = { _id: d._id }; for (const k of Object.keys(o.projection)) if (o.projection[k] && k in d) r[k] = d[k]; return r; }
      return d;
    },
    // ⭐v6.720（Rule 40）server v2.03 的背景「已結束場次」名單用 find；不計入 counter（counter 量的是請求路徑上的查詢）
    find(f) { const res = docs.filter((x) => matchFilter(x, f)); return { async toArray() { return res; } }; },
  };
}
function runGate(BLK, { matches, archives, identity, admin = false, throwOn, query }) {
  const counter = { n: 0 }, idCalls = { n: 0 };
  const colls = {
    tournamentMatches: fakeColl(matches, counter, { throwOn }),
    tournamentArchives: fakeColl(archives, counter),
    // ⭐v6.720（Rule 40）server v2.03：本輪條件與 /match/enter 一致（賽事 running＋currentRound）、退賽豁免查報名
    tournamentEvents: fakeColl([{ _id: 'E', status: 'running', currentRound: 2 }, { _id: 'G', status: 'running', currentRound: 1 }], counter),
    tournamentRegistrations: fakeColl([], counter),
  };
  const routes = [];
  const app = { get: (p, h) => routes.push([p, h]), post: (p, h) => routes.push(['POST ' + p, h]) };   // ⭐v6.720 同區塊多了 /reset 前置 handler（由 test-v6720 守）
  const db = { collection: (n) => { if (!colls[n]) throw new Error('未預期的 collection ' + n); return colls[n]; } };
  const tournIdentity = async () => { idCalls.n++; return identity; };
  const isTournAdmin = () => admin;
  new Function('app', 'db', 'tournIdentity', 'isTournAdmin', BLK)(app, db, tournIdentity, isTournAdmin);
  return { routes, counter, idCalls, async call(path) {
    await new Promise((ok) => setTimeout(ok, 0));   // ⭐v6.720 讓背景名單第一次查詢跑完（還沒查好時盤面閘一律檢查）
    const r = routes.find((x) => x[0] === path);
    if (!r) return { missingRoute: true };
    const out = { status: 200, body: null, next: false };
    const res = { status(c) { out.status = c; return res; }, json(b) { out.body = b; return res; } };
    await r[1]({ query: query, headers: {} }, res, () => { out.next = true; });
    return out;
  } };
}

// 盤面：賽事 E（進行中）。第 1 輪：U 對 X（done）、O 對 Y（done）、A 對 B（done）。第 2 輪：U 對 O（playing）、X 對 Y（pending）。
const BASE_MATCHES = [
  { _id: 'E_r1_m0', eventId: 'E', round: 1, p1uid: 'U', p2uid: 'X', status: 'done' },
  { _id: 'E_r1_m1', eventId: 'E', round: 1, p1uid: 'O', p2uid: 'Y', status: 'done' },
  { _id: 'E_r1_m2', eventId: 'E', round: 1, p1uid: 'A', p2uid: 'B', status: 'done' },
  { _id: 'E_r1_m3', eventId: 'E', round: 1, p1uid: 'Z', p2uid: 'O', status: 'done' },   // O 在 p2 側
  { _id: 'E_r2_m0', eventId: 'E', round: 2, p1uid: 'U', p2uid: 'O', status: 'playing' },
  { _id: 'E_r2_m1', eventId: 'E', round: 2, p1uid: 'X', p2uid: 'Y', status: 'pending' },
  { _id: 'F_r1_m0', eventId: 'F', round: 1, p1uid: 'O', p2uid: 'Q', status: 'done' },     // 另一場已歸檔的賽事
];
const ARCH = [{ _id: 'arch_F' }];
const U_ID = { uid: 'U', verified: true, email: 'u@x' };

if (BLOCK) {
  const R = (path, mid, o = {}) => runGate(BLOCK, { matches: o.matches || BASE_MATCHES, archives: o.archives || ARCH, identity: o.identity === undefined ? U_ID : o.identity, admin: o.admin, throwOn: o.throwOn, query: { matchId: mid } }).call(path);
  for (const path of ['/api/tournament/replay', '/api/replay/tourn-steps']) {
    console.log(' 端點 ' + path);
    let r = await R(path, 'E_r1_m1');
    chk(`A1 ${path}：本輪對手 O 打過的場（O 在 p1）⇒ 403 replay-opponent-locked`, r.status === 403 && r.body && r.body.code === 'replay-opponent-locked' && !r.next, JSON.stringify(r));
    r = await R(path, 'E_r1_m3');
    chk(`A2 ${path}：O 在 p2 側的場次也鎖`, r.status === 403 && r.body && r.body.code === 'replay-opponent-locked' && !r.next, JSON.stringify(r));
    r = await R(path, 'E_r1_m2');
    chk(`A3 ${path}：跟本輪對手無關的場（A 對 B）⇒ 放行`, r.next === true && r.body === null, JSON.stringify(r));
    r = await R(path, 'E_r1_m0');
    chk(`A4 ${path}：自己打過的場 ⇒ 放行`, r.next === true && r.body === null, JSON.stringify(r));
    r = await R(path, 'E_r1_m1', { identity: { error: '需要登入', code: 401 } });
    chk(`A5 ${path}：進行中的賽事、沒登入 ⇒ 401 replay-login-required`, r.status === 401 && r.body && r.body.code === 'replay-login-required' && !r.next, JSON.stringify(r));
    r = await R(path, 'E_r1_m2', { identity: { uid: 'U', verified: false } });
    chk(`A6 ${path}：只帶 playerId（未驗證）⇒ 401（不可以冒用別人的 uid 繞過）`, r.status === 401 && !r.next, JSON.stringify(r));
    // 已歸檔：免登入、免身分驗證
    const g = runGate(BLOCK, { matches: BASE_MATCHES, archives: ARCH, identity: { error: 'x', code: 401 }, query: { matchId: 'F_r1_m0' } });
    r = await g.call(path);
    chk(`A7 ${path}：已歸檔的賽事 ⇒ 沒登入也放行，而且不驗身分`, r.next === true && g.idCalls.n === 0, JSON.stringify(r) + ' idCalls=' + g.idCalls.n);
    // 這一輪打完 ⇒ 解開
    const doneMs = BASE_MATCHES.map((m) => m._id === 'E_r2_m0' ? { ...m, status: 'done' } : m);
    r = await R(path, 'E_r1_m1', { matches: doneMs });
    chk(`A8 ${path}：我們這一輪打完 ⇒ 解開`, r.next === true, JSON.stringify(r));
    // 單淘汰：下一場只排了我（對手還沒決定）⇒ 不鎖
    const waitMs = BASE_MATCHES.map((m) => m._id === 'E_r2_m0' ? { ...m, p2uid: null } : m);
    r = await R(path, 'E_r1_m1', { matches: waitMs });
    chk(`A9 ${path}：下一場對手還沒決定（p2uid 是 null）⇒ 不鎖`, r.next === true, JSON.stringify(r));
    // 已淘汰／沒有未結束的場
    r = await R(path, 'E_r1_m1', { identity: { uid: 'A', verified: true, email: 'a@x' } });
    chk(`A10 ${path}：沒有本輪對戰的玩家（已淘汰）⇒ 放行`, r.next === true, JSON.stringify(r));
    r = await R(path, 'E_r1_m1', { admin: true });
    chk(`A11 ${path}：系統管理員 ⇒ 放行`, r.next === true, JSON.stringify(r));
    r = await R(path, 'NOPE');
    chk(`A12 ${path}：沒有這場 ⇒ 交給原端點（next）`, r.next === true && r.body === null, JSON.stringify(r));
    r = await R(path, 'E_r1_m1', { throwOn: (f) => !!f.$or });
    chk(`A13 ${path}：資料庫例外 ⇒ 500，不放行`, r.status === 500 && !r.next, JSON.stringify(r));
    // 另一位玩家 X 的本輪對手是 Y ⇒ O 的場次（O 對 Y）也包含 Y ⇒ 鎖；U 對 X 那場包含 X 自己 ⇒ 放行
    r = await R(path, 'E_r1_m1', { identity: { uid: 'X', verified: true, email: 'x@x' } });
    chk(`A14 ${path}：X 的本輪對手 Y 打過的場 ⇒ 鎖（以請求者自己的對手為準）`, r.status === 403 && !r.next, JSON.stringify(r));
    r = await R(path, 'E_r1_m3', { identity: { uid: 'X', verified: true, email: 'x@x' } });
    chk(`A15 ${path}：X 看 Z 對 O（與 Y 無關）⇒ 放行`, r.next === true, JSON.stringify(r));
    r = await R(path, 'E_r2_m0');
    chk(`A18 ${path}：我自己這一輪（對手正是 O）的場 ⇒ 不套對手鎖，交給原端點（未結束由原端點回 403）`, r.next === true && r.body === null, JSON.stringify(r));
  }
  // 查詢次數（負擔）：歸檔 2 次、進行中最多 3 次
  const g1 = runGate(BLOCK, { matches: BASE_MATCHES, archives: ARCH, identity: U_ID, query: { matchId: 'E_r1_m1' } });
  await g1.call('/api/tournament/replay');
  // ⭐v6.720（Rule 40）本輪條件改成與 /match/enter 一致（多查賽事），鎖住時再查退賽 ⇒ 上限 3 → 5
  chk('A16 進行中的賽事：最多 5 次查詢、1 次身分驗證', g1.counter.n <= 5 && g1.idCalls.n === 1, 'n=' + g1.counter.n + ' id=' + g1.idCalls.n);
  const g2 = runGate(BLOCK, { matches: BASE_MATCHES, archives: ARCH, identity: U_ID, query: {} });
  const r2 = await g2.call('/api/tournament/replay');
  chk('A17 沒帶 matchId ⇒ 不查資料庫，交給原端點', r2.next === true && g2.counter.n === 0, JSON.stringify(r2));
  // 審查 P3：等站長裁定的僵局（pending-admin）仍算本輪對戰 ⇒ 鎖維持到這一輪真的結束
  const paMs = BASE_MATCHES.map((m) => m._id === 'E_r2_m0' ? { ...m, status: 'pending-admin' } : m);
  const r3 = await R('/api/tournament/replay', 'E_r1_m1', { matches: paMs });
  chk('A19 本輪對戰等站長裁定（pending-admin）⇒ 仍鎖', r3.status === 403 && !r3.next, JSON.stringify(r3));
  // 另一場賽事（已歸檔的 F）裡 O 打過的場 ⇒ 依那場賽事判定（歸檔 ⇒ 公開）
  const r4 = await R('/api/tournament/replay', 'F_r1_m0');
  chk('A20 本輪對手在另一場已歸檔賽事的場次 ⇒ 公開', r4.next === true, JSON.stringify(r4));
  // 另一場進行中的賽事 G：我在 G 沒有本輪對戰 ⇒ G 的場次不受 E 的對手影響
  const gMs = [...BASE_MATCHES, { _id: 'G_r1_m0', eventId: 'G', round: 1, p1uid: 'O', p2uid: 'Q', status: 'done' }];
  const r5 = await R('/api/tournament/replay', 'G_r1_m0', { matches: gMs });
  chk('A21 本輪對手在另一場進行中賽事的場次（我在那場沒有本輪對戰）⇒ 放行（裁定：只鎖本輪對手在本賽事的場次）', r5.next === true, JSON.stringify(r5));
} else {
  for (const n of ['A1', 'A2', 'A5', 'A7', 'A8', 'A13']) chk(n + '（沒有區塊）', false);
}

// ─────────────────────────────────────────────── E 組：已結束房間的盤面（/state、/spectate/state）
console.log('E. 已結束房間的盤面閘（審查 P1-1／P2-1）');
async function callRoom(path, room, body, o = {}) {
  const g = runGate(BLOCK, { matches: o.matches || BASE_MATCHES, archives: ARCH, identity: o.identity === undefined ? U_ID : o.identity, throwOn: o.throwOn, query: { room } });
  await new Promise((ok) => setTimeout(ok, 0));   // ⭐v6.720 同上
  const r = g.routes.find((x) => x[0] === path);
  if (!r) return { missingRoute: true };
  const out = { status: 200, body: undefined, sent: 0 };
  let resolveSent; const sent = new Promise((ok) => { resolveSent = ok; });
  const res = { statusCode: 200, status(c) { this.statusCode = c; out.status = c; return res; }, json(b) { out.body = b; out.sent++; resolveSent(); return res; } };
  // 原端點替身：照原本的樣子呼叫 res.json(body)（若帶 preStatus 先設狀態碼）
  await r[1]({ query: { room }, headers: {} }, res, () => { if (o.preStatus) res.status(o.preStatus); res.json(body); });
  await Promise.race([sent, new Promise((ok) => setTimeout(ok, 500))]);
  return { ...out, q: g.counter.n, id: g.idCalls.n };
}
if (BLOCK) {
  const over = { gameState: { phase: 'game-over', players: [{ deck: ['x'] }] }, version: 9 };
  const live = { gameState: { phase: 'playing' }, version: 3 };
  for (const path of ['/api/tournament/state', '/api/tournament/spectate/state']) {
    let r = await callRoom(path, 'mr_E_r1_m1', over);
    chk(`E1 ${path}：本輪對手已結束的房間 ⇒ 403、不送盤面`, r.status === 403 && r.body && r.body.code === 'replay-opponent-locked' && !r.body.gameState && r.sent === 1, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r1_m1', over, { identity: { error: 'x', code: 401 } });
    chk(`E2 ${path}：沒登入 ⇒ 401、不送盤面`, r.status === 401 && r.body && !r.body.gameState, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r1_m2', over);
    chk(`E3 ${path}：無關的已結束房間 ⇒ 原樣送出`, r.status === 200 && r.body === over, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r2_m0', { gameState: { phase: 'game-over' }, version: 5 });
    chk(`E4 ${path}：自己這一場打完（當事人）⇒ 原樣送出`, r.status === 200 && r.body && r.body.version === 5, JSON.stringify(r));
    // ⭐v6.720（Rule 40，sol 審查 P1-1）：場次已 done 的房間就算盤面還不是 game-over 也要檢查 ⇒ 「進行中」改用真的進行中場次 E_r2_m1
    r = await callRoom(path, 'mr_E_r2_m1', live);
    chk(`E5 ${path}：進行中的盤面 ⇒ 原樣送出，零查詢、不驗身分（對戰中零負擔）`, r.status === 200 && r.body === live && r.q === 0 && r.id === 0, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r1_m1', { version: 9, unchanged: true });
    chk(`E6 ${path}：版本相符的精簡回應 ⇒ 原樣送出，零查詢`, r.status === 200 && r.body.unchanged === true && r.q === 0, JSON.stringify(r));
    r = await callRoom(path, 'TOURNAMENT-TEST', over);
    chk(`E7 ${path}：不是 mr_ 房（測試房）⇒ 不包、原樣送出`, r.status === 200 && r.body === over && r.q === 0, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r1_m1', { error: '不能觀戰自己的對戰' }, { preStatus: 403 });
    chk(`E8 ${path}：原端點自己的錯誤回應 ⇒ 原樣送出`, r.status === 403 && r.body && r.body.error === '不能觀戰自己的對戰' && r.q === 0, JSON.stringify(r));
    r = await callRoom(path, 'mr_E_r1_m1', over, { throwOn: () => true });
    chk(`E9 ${path}：資料庫例外 ⇒ 500、不送盤面`, r.status === 500 && r.body && !r.body.gameState, JSON.stringify(r));
    r = await callRoom(path, 'mr_F_r1_m0', over, { identity: { error: 'x', code: 401 } });
    chk(`E10 ${path}：已歸檔賽事的房間 ⇒ 原樣送出`, r.status === 200 && r.body === over, JSON.stringify(r));
  }
  chk('E11 兩條路徑都由已結束房間閘先註冊', BLOCK.includes("const TOURN_FINISHED_ROOM_PATHS = ['/api/tournament/state', '/api/tournament/spectate/state'];") && BLOCK.includes('for (const _p of TOURN_FINISHED_ROOM_PATHS) app.get(_p, tournFinishedRoomGate);'));
} else {
  for (const n of ['E1', 'E2', 'E5', 'E9']) chk(n + '（沒有區塊）', false);
}

// ─────────────────────────────────────────────── B 組：註冊順序與原端點未動
console.log('B. 註冊順序與原端點未動');
const iGate = SAP.indexOf("for (const _p of TOURN_REPLAY_GATED_PATHS) app.get(_p, tournReplayGate);");
const iPaths = SAP.indexOf("const TOURN_REPLAY_GATED_PATHS = ['/api/tournament/replay', '/api/replay/tourn-steps'];");
const iOrigSteps = SAP.indexOf("app.get('/api/replay/tourn-steps', async (req, res) => {");
const iTail = SAP.indexOf("app.get('/api/tournament");
const iOrigReplay = SAP.indexOf("app.get('/api/tournament/replay', async (req, res) => {");
chk('B1 兩條路徑都由前置 handler 先註冊（同一份路徑表）', iPaths > 0 && iGate > iPaths);
chk('B2 前置 handler 在原本的逐動作端點之前註冊', iGate > 0 && iOrigSteps > iGate, `${iGate} / ${iOrigSteps}`);
chk('B3 前置 handler 在錦標賽區塊（TAIL_ANCHOR）之前，而且區塊裡沒有 TAIL_ANCHOR 字面（不移動 28 把鎖的起點）', iGate > 0 && iGate < iTail && iTail < iOrigReplay && !!BLOCK && !BLOCK.includes("app.get('/api/tournament"), `${iGate} / ${iTail} / ${iOrigReplay}`);
// 原端點對 BASE（v6.718）逐字相同
let BASE_SAP = null;
try {
  const { execFileSync } = await import('node:child_process');
  const base = execFileSync('git', ['log', '--format=%H', '-1', '--', 'oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8' }).trim();
  // 找第一個「還沒有本版區塊」的祖先（BASE），與現行逐字比較兩支原端點
  const revs = execFileSync('git', ['rev-list', '-n', '40', 'HEAD', '--', 'oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n');
  for (const r of revs) {
    const t = execFileSync('git', ['show', r + ':oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }).replace(/\r\n/g, '\n');
    if (!t.includes('// >>> ' + TAG)) { BASE_SAP = t; break; }
  }
  void base;
} catch (_e) { BASE_SAP = null; }
if (BASE_SAP == null) {
  console.log('  ⏭  B4 SHALLOW-SKIP：沒有 git 歷史可取 BASE');
} else {
  // ⭐v6.720（Rule 40）server v2.03 在 tournIdentity 加了同請求只驗一次（哨兵 v203-tid-memo／v203-tid-memo-end，區塊外）⇒ 一併剝掉；意圖（原端點與錦標賽區塊都沒動）不變
  const stripMemo = (t) => t.replace(/ *\/\/ >>> v203-tid-memo\n[\s\S]*? *\/\/ <<< v203-tid-memo\n/, '').replace(/ *\/\/ >>> v203-tid-memo-end\n[\s\S]*? *\/\/ <<< v203-tid-memo-end\n/, '');
  // ⭐v6.721（Rule 40）server v2.04 在區塊後面新增 v204-champions-archetype（公開冠軍加牌組原型，由 test-v6721 守）⇒ 一併剝掉
  const stripV204 = (t) => t.replace(/ *\/\/ >>> v204-champions-archetype\n[\s\S]*? *\/\/ <<< v204-champions-archetype\n/, '');
  // ⭐v6.767 區塊裡多記了進行中的賽事名單 ⇒ 還原後的區塊和現行的不同，改用還原後那一份自己的區塊來剝
  const strip = (t) => { const i = t.indexOf('    // >>> ' + TAG + '\n'), e = '    // <<< ' + TAG + '\n', j = t.indexOf(e); return stripV204(stripMemo(BLOCK && i >= 0 && j > i ? t.slice(0, i) + t.slice(j + e.length) : t)); };
  chk('B4 拿掉本版區塊後，伺服器補丁逐字等於 BASE（原端點與錦標賽區塊都沒動）', strip(revertV6723IfPresent('oracle-admin/server_admin_patch.js', SAP)) === BASE_SAP);
}

// ─────────────────────────────────────────────── C 組：前端 lib
console.log('C. 前端 lib（replay-lock.ts）');
let L = null;
if (existsSync(LIB_PATH)) {
  const dir = mkdtempSync(join(tmpdir(), 'v6719-'));
  const out = join(dir, 'lib.mjs');
  await build({ entryPoints: [LIB_PATH], outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error' });
  L = await import(pathToFileURL(out).href);
  try { unlinkSync(out); } catch { /* */ }
}
const F = (n) => (L && typeof L[n] === 'function') ? L[n] : null;
{
  const hdr = F('tournReplayHeaders');
  if (hdr) {
    const email = { authStateReady: async () => {}, currentUser: { isAnonymous: false, getIdToken: async () => 'TOK' } };
    const anon = { authStateReady: async () => {}, currentUser: { isAnonymous: true, getIdToken: async () => 'ANON' } };
    chk('C1 email 帳號 ⇒ 帶 Bearer token', (await hdr(email)).Authorization === 'Bearer TOK');
    chk('C2 匿名帳號 ⇒ 不帶', !('Authorization' in (await hdr(anon))));
    chk('C3 沒有 auth ⇒ 不帶', !('Authorization' in (await hdr(null))));
    // 先等登入狀態：authStateReady 之後 currentUser 才出現（分享連結直接打開的情況）
    const late = { currentUser: null, authStateReady() { return new Promise((r) => setTimeout(() => { late.currentUser = email.currentUser; r(); }, 20)); } };
    chk('C4 會等 Firebase 還原登入狀態再取 token', (await hdr(late)).Authorization === 'Bearer TOK');
    const hang = { authStateReady: () => new Promise(() => {}), currentUser: { isAnonymous: false, getIdToken: () => new Promise(() => {}) } };
    const t0 = Date.now(); const h = await hdr(hang, 30);
    chk('C5 登入狀態／token 卡住 ⇒ 逾時後不帶（不會讓回放鈕永遠沒反應）', !('Authorization' in h) && Date.now() - t0 < 1000);
  } else chk('C1～C5 tournReplayHeaders 存在', false);
  const mk = F('makeTournReplayFetch');
  if (mk) {
    let seen = null;
    const f = mk(() => ({ currentUser: { isAnonymous: false, getIdToken: async () => 'TK' } }), async (u, init) => { seen = { u, init }; return { ok: true }; });
    await f('/api/x?matchId=1', { headers: { 'X-A': '1' } });
    chk('C6 帶憑證的 fetch：網址不變、原本的標頭保留、加上 Authorization', seen && seen.u === '/api/x?matchId=1' && seen.init.headers['X-A'] === '1' && seen.init.headers.Authorization === 'Bearer TK');
  } else chk('C6 makeTournReplayFetch 存在', false);
  const ft = F('tournReplayFailText');
  if (ft) {
    chk('C7 對手鎖 ⇒ 顯示伺服器說明', ft(403, { code: 'replay-opponent-locked', error: '鎖住了' }) === '鎖住了');
    chk('C8 要登入 ⇒ 顯示伺服器說明', ft(401, { code: 'replay-login-required', error: '請登入' }) === '請登入');
    chk('C9 其他錯誤 ⇒ 維持原本的文字', ft(403, { error: '此對戰尚未結束' }) === '回放載入失敗（403）' && ft(500, null) === '回放載入失敗（500）');
  } else chk('C7～C9 tournReplayFailText 存在', false);
  const lk = F('tournReplayOppLocked');
  if (lk) {
    const mm = { eventId: 'E', round: 2, oppName: '小明' };
    const done = (p1, p2, extra = {}) => ({ status: 'done', p1name: p1, p2name: p2, ...extra });
    chk('C10 對手在 p1 ⇒ 標鎖', lk(done('小明', '阿華'), 'E', mm, false) === true);
    chk('C11 對手在 p2 ⇒ 標鎖', lk(done('阿華', '小明'), 'E', mm, false) === true);
    chk('C12 無關的場 ⇒ 不鎖', lk(done('阿華', '阿強'), 'E', mm, false) === false);
    chk('C13 自己的場（mine）⇒ 不鎖', lk(done('小明', '我', { mine: true }), 'E', mm, false) === false);
    chk('C14 別的賽事 ⇒ 不鎖', lk(done('小明', '阿華'), 'F', mm, false) === false);
    chk('C15 沒有本輪對戰（myMatch=null）⇒ 不鎖', lk(done('小明', '阿華'), 'E', null, false) === false);
    chk('C16 賽程表已顯示我這輪打完 ⇒ 不鎖', lk(done('小明', '阿華'), 'E', mm, true) === false);
    chk('C17 還沒打完的場、輪空 ⇒ 不標（那裡本來就沒有回放鈕）', lk({ status: 'playing', p1name: '小明', p2name: '阿華' }, 'E', mm, false) === false && lk(done('小明', null, { bye: true }), 'E', mm, false) === false);
    chk('C18 oppName 空字串 ⇒ 不鎖（不可以把 p2name 為空的場誤標）', lk(done('阿華', ''), 'E', { eventId: 'E', oppName: '' }, false) === false);
  } else chk('C10～C18 tournReplayOppLocked 存在', false);
  const rl = F('tournRoomLockText');
  if (rl) {
    const mk = (status, body) => Object.assign(new Error(status + ': ' + JSON.stringify(body).slice(0, 160)), { status });
    chk('C19 觀戰被對手鎖擋下 ⇒ 說明文字', rl(mk(403, { error: 'x', code: 'replay-opponent-locked' })) === L.REPLAY_OPP_LOCK_TEXT);
    chk('C20 觀戰要登入 ⇒ 說明文字', rl(mk(401, { error: 'x', code: 'replay-login-required' })) === L.REPLAY_LOGIN_TEXT);
    chk('C21 其他 401／403、網路錯誤 ⇒ null（照舊忽略）', rl(mk(403, { error: '不能觀戰自己的對戰' })) === null && rl(mk(401, { error: '登入狀態已失效' })) === null && rl(new Error('timeout')) === null && rl(null) === null);
    // 伺服器實際送出的 403 本文在 tApi 截 160 字後仍含代碼
    const srvBody = { error: '這是你本輪對手打過的場次，你們這一輪打完後就可以看', code: 'replay-opponent-locked' };
    chk('C22 伺服器的鎖本文截 160 字後仍認得出代碼', rl(mk(403, srvBody)) === L.REPLAY_OPP_LOCK_TEXT);
  } else chk('C19～C22 tournRoomLockText 存在', false);
}

// ─────────────────────────────────────────────── D 組：對戰頁接線
console.log('D. 對戰頁接線');
const fnStart = PAGE.indexOf('function fetchTournReplay(');
const fnBody = fnStart >= 0 ? PAGE.slice(fnStart, PAGE.indexOf('\n  }', fnStart)) : '';
chk('D1 fetchTournReplay 走帶憑證的 fetch', /return tournReplayFetch\(T_API \+ '\/replay\?matchId=' \+ encodeURIComponent\(matchId\)\)/.test(fnBody), fnBody.slice(0, 200));
chk('D2 全頁沒有裸 fetch 打錦標賽 /replay', !/\bfetch\(T_API \+ '\/replay/.test(PAGE));
const wt = PAGE.match(/withTournPerActionSteps\([^)]*\)/g) || [];
chk('D3 逐動作資料的兩個取用點都帶憑證', wt.length === 2 && wt.every((x) => /,\s*tournReplayFetch\)$/.test(x)), JSON.stringify(wt));
chk('D4 tournReplayFetch 由中央 makeTournReplayFetch 建立', /const tournReplayFetch = makeTournReplayFetch\(\(\) => auth\);/.test(PAGE));
const iLock = PAGE.indexOf("tournReplayOppLocked(m, brk.event._id, tMyMatch, tMatchAlreadyDone(brk, tMyMatch))");
const iReplayBtn = PAGE.indexOf(`onclick={() => tStartReplay(_mid)} disabled={tBusy}>▶回放</button>`);
chk('D5 上鎖按鈕的分支排在一般回放按鈕之前（同一個條件區塊）', iLock > 0 && iReplayBtn > iLock && iReplayBtn - iLock < 800, `${iLock} / ${iReplayBtn}`);
const lockBtn = iLock > 0 ? PAGE.slice(iLock, iReplayBtn) : '';
// ⭐v6.720（Rule 40，sol 審查）：鎖頭只是名字比對的提示（同名、參賽中的管理員、配對還沒更新時會誤擋）⇒ 照樣送請求由伺服器判定。原意「看得出上鎖、被鎖時有說明」改由伺服器回應的說明（D7）達成
chk('D6 上鎖按鈕仍顯示鎖頭，點了走 tStartReplay 由伺服器判定（不只跳提示）', lockBtn.includes('🔒回放') && lockBtn.includes('onclick={() => tStartReplay(_mid)}') && !lockBtn.includes('uiAlert('));
chk('D7 回放失敗時顯示伺服器的說明（鎖住／要登入）', /tReplayFail\(tournReplayFailText\(res\.status, _eb\)\)/.test(PAGE));
{
  const i0 = PAGE.indexOf('function tReplayFail(msg: string) {');
  const body = i0 >= 0 ? PAGE.slice(i0, PAGE.indexOf('\n  }', i0)) : '';
  chk('D8 不在錦標賽畫面（分享連結、牌組公布欄）時，失敗原因用頁內視窗告知', /tError = msg;/.test(body) && /if \(!isTournament && !replayFromCasualLobby\) void uiAlert\(msg\);/.test(body), body.slice(0, 200));
  const j0 = PAGE.indexOf('async function tStartReplay(matchId: string) {');
  const sr = j0 >= 0 ? PAGE.slice(j0, PAGE.indexOf('\n  }\n', j0)) : '';
  chk('D9 tStartReplay 的所有失敗都走 tReplayFail（沒有直接寫 tError 的分支）', sr.length > 200 && !/\btError = /.test(sr.replace("tError = '';", '')) && (sr.match(/tReplayFail\(/g) || []).length >= 4, sr.slice(0, 120));
  const k0 = PAGE.indexOf('function startSpectatePoll() {');
  const sp = k0 >= 0 ? PAGE.slice(k0, k0 + 4000) : '';
  chk('D10 觀戰輪詢被鎖住 ⇒ 離開觀戰並說明（只認本代輪詢）', /const _lk = gen === tPollGen \? tournRoomLockText\(e\) : null;\s*if \(_lk\) \{ tLeaveSpectate\(\); void uiAlert\(_lk\); \}/.test(sp));
  chk('D11 一開始觀戰就被鎖住 ⇒ 顯示說明', /tError = tournRoomLockText\(e\) \?\? \('觀戰失敗：'/.test(PAGE));
}

// ─────────────────────────────────────────────── F 組：還原表（複審 P1：錨點過期時 every 會靜默放棄）
console.log('F. 還原表 revert-v6719 能把本版每個檔逐位元還原成 v6.718');
try {
  const { execFileSync } = await import('node:child_process');
  const { revertV6719IfPresent, V6719_PAIRS } = await import(pathToFileURL(join(ROOT, 'scripts/lib/revert-v6719-replay-opp-lock.mjs')).href);
  const files = Object.keys(V6719_PAIRS);
  chk('F0 還原表涵蓋伺服器與對戰頁', files.includes('oracle-admin/server_admin_patch.js') && files.includes('src/routes/game/+page.svelte'));
  let base = null;
  try { base = execFileSync('git', ['rev-parse', '--verify', '0f69733a3e1f30a43dd06b38ab41e2a1803183f0^{commit}'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { base = null; }
  if (!base) console.log('  ⏭  F1 SHALLOW-SKIP：沒有 v6.718 的 commit');
  else for (const f of files) {
    const cur = readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
    const old = execFileSync('git', ['show', base + ':' + f], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 }).replace(/\r\n/g, '\n');
    chk('F1 ' + f + '：還原後逐位元等於 v6.718', revertV6719IfPresent(f, cur) === old);
  }
} catch (e) { chk('F 還原表載入', false, String(e && e.message)); }

console.log(`\n結果：${pass} 通過、${fail} 失敗`);
if (fail) { console.log('失敗項目：' + fails.join('、')); process.exit(1); }
