#!/usr/bin/env node
/**
 * v6.698 守衛：積分賽 v6.695／v6.696 獨立複審（sol 6.2，2026-12-07）的修正（伺服器 v1.95）
 *
 *  【A】結算與作廢只有一個有效結果：先以條件更新接受終局依據（playing → settling），作廢只認 playing；
 *       兩種先後順序、寫入點中斷、回應遺失、重啟都只會有一個結果、只套用一次。
 *  【B】衝突處置完成後，舊請求不得把比賽寫回衝突、不得重加保留；處置收尾中斷 ⇒ 排隊時按保留的比賽 id 補齊（不清他場保留）。
 *  【C】admin 補上（finish）：玩家自快照後沒變 ⇒ 套用完整 Glicko-2 計畫；有後續對局 ⇒ 增量並回報非精確欄位。
 *  【G】首局鎖定用「寫入成功的那一次」的內容當開局證據（全量／差分 PUT、只認成功寫入、房號重用、重開、換 UID、失敗重試、重啟後備援）。
 *  【R】建房回報：寫入成功但回應遺失 ⇒ 重送接回原配對；處理中回「確認中」；取消時把結果不明的寫入作廢；前端不確定時不收房。
 *  【S】賽季／設定在等待中改過 ⇒ 入列、輪詢、接受、建房都以同一判準重讀（改名不取消）。
 *  【M】兩個存活突變的行為守衛：同一秒連續輪詢只跑一次完整配對；建房讀房間時停用 ⇒ 不寫入正式配對。
 *  【E】Email 驗證：走真的 tournIdentity＋Firebase SDK 替身，email_verified false／缺席 ⇒ 不能排隊；true ⇒ 可以。
 *  【W】戰報誤標：同房號的新一般房不標 ranked；同一間積分賽房標；晚到的正確積分戰報以鎖定的首局 id 認回；一般戰報 DB 次數不變。
 *  【Z】零影響與成本：剝掉本版逐位元等於 v6.697；註冊零 DB／計時器；停用時直接呼叫零 DB（每個行程最多讀一次設定）；
 *       依賴查詢在索引建好之後；一般自動配對（v185）與 v6.691 逐欄相同。
 *  【D】真程式突變：每個都要紅在預期那一條。HEAD-FAIL：--src-base 對 v6.697（cae53f09，伺服器與 053a9eea 相同）逐條紅（Rule 41）。
 */
import { flowSrc } from './lib/match-flow-src.mjs';   // ⭐v6.753
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6698IfPresent } from './lib/revert-v6698-ranked-review.mjs';
import { block, tick, loadRanked, DECK, NOW, CFG_OPEN, SEASON, U, ADMIN, P, base, ROOM, PAIRING, pl } from './lib/ranked-harness-v6698.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'cae53f09';   // v6.697
const V691_SHA = '34fafa7c';   // v6.691（一般自動配對的對照）
const SRV = 'oracle-admin/server_admin_patch.js';
const PAGE = 'src/routes/game/+page.svelte';
const HEAD_FAIL = process.argv.includes('--src-base');
const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  try { return normEol(readFileSync(pjoin(ROOT, p), 'utf8')); } catch { return ''; }
};
let SRC = read(SRV), PAGE_SRC = read(PAGE);

let pass = 0, fail = 0;
const TESTS = {};
const FAILED = [];
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    fail++; FAILED.push(name.split(' ')[0]); console.log('  FAIL ' + name + ' :: ' + (e && e.message));
    if (!(e instanceof assert.AssertionError) && !HEAD_FAIL && !(e && e.__rk)) throw e;
  }
};
/** 等某個故障注入點被走到；等不到（舊版根本不會走到）⇒ 斷言失敗，而不是卡住。 */
const reach = (p, what, ms = 1500) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new assert.AssertionError({ message: '沒有走到：' + what })), ms))]);
const gate = () => { let open; const g = new Promise((r) => { open = r; }); let hit; const at = new Promise((r) => { hit = r; }); return { g, open, at, hit }; };
const L = (seed, opt) => loadRanked(SRC, seed, opt);
const LS = (seed, opt) => { const x = L(seed, opt); x.seedRooms(); return x; };
const setup = (extra = {}, opt) => LS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()], ...extra }), opt);
const report = (x, n, code = 'RK12') => x.callAs(U(n), 'POST /api/ranked/report', { roomCode: code });
const join = (x, n, ip) => x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, ip || ('10.0.0.' + n));
const games = (x) => (x.data.rankedPlayers || []).map((p) => p.games);

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【A】結算與作廢只有一個有效結果' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.697）' : ''));
await T('A1 一方讀到終局後停住、另一方因房間已清掉先作廢 ⇒ 只有作廢（沒有比賽紀錄、雙方場數不變）', async () => {
  const k = gate(); let once = true;
  const x = setup({}, { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'after') { once = false; k.hit(); await k.g; } } });
  const a = report(x, 1); await reach(k.at, '讀房間');
  x.data.rooms = [];
  const b = await report(x, 2);
  k.open(); const r = await a;
  assert.equal(x.data.rankedPairings[0].status, 'void', '配對不是作廢');
  assert.equal((x.data.rankedMatches || []).length, 0, '作廢之後還產生了比賽紀錄（結算與作廢兩個結果並存）');
  assert.deepEqual(games(x), [20, 20], '作廢的配對竟然計了場數');
  assert.equal(r.code, 200); assert.equal(r.body.result.scored, false, '讀到終局的那一方仍顯示已計分');
  assert.equal(b.body.result.scored, false);
});
await T('A2 一方已接受終局（settling）後、另一方看到房間已清掉 ⇒ 不可作廢，照已接受的依據計分一次', async () => {
  const k = gate(); let once = true;
  const x = setup({}, { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'settling') { once = false; k.hit(); await k.g; } } });
  const a = report(x, 1); await reach(k.at, '接受終局（playing → settling）');
  x.data.rooms = [];
  const b = await report(x, 2);
  k.open(); const r = await a;
  assert.equal(x.data.rankedMatches.length, 1);
  assert.equal(x.data.rankedMatches[0].status, 'scored');
  assert.equal(x.data.rankedPairings[0].status, 'done');
  assert.deepEqual(games(x), [21, 21], '只能計一次');
  assert.equal(b.body.result.scored, true, '房間清掉後的回報應照已接受的終局顯示計分');
  assert.equal(r.body.result.scored, true);
  assert.equal(x.data.rankedPairings[0].verdict.winnerIdx, 0, '終局依據沒有持久化在配對上');
});
await T('A2b 另一方讀到 playing 後停住、期間這一方接受了終局；之後它看到房間已清掉 ⇒ 作廢條件不成立，改照依據計分', async () => {
  const kb = gate(), ka = gate(); let onceB = true, onceA = true;
  const x = setup({}, { async fault(n, op, f, p, u) {
    // ⭐v6.699（Rule 40）回報改用配對 id 讀配對 ⇒ 停點改成「回報讀配對」（依房號或依 id 都算），意圖不變
    if (onceB && n === 'rankedPairings' && op === 'findOne' && p === 'after' && f && (f.roomCode || f._id === 'pr1')) { onceB = false; kb.hit(); await kb.g; }
    if (onceA && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'settling') { onceA = false; ka.hit(); await ka.g; }
  } });
  const b = report(x, 2); await reach(kb.at, '另一方讀配對');
  const a = report(x, 1); await reach(ka.at, '接受終局');
  x.data.rooms = [];
  kb.open(); const rb = await b;
  ka.open(); const ra = await a;
  assert.equal(rb.body.result.scored, true, '讀到舊狀態的一方回了作廢：' + JSON.stringify(rb.body.result));
  assert.equal(ra.body.result.scored, true);
  assert.equal(x.data.rankedPairings[0].status, 'done');
  assert.deepEqual(games(x), [21, 21]);
});
await T('A3 接受終局後寫比賽紀錄前中斷、之後房間被清掉 ⇒ 下一次回報照依據計分（不作廢、不重算）', async () => {
  let once = true;
  const x = setup({}, { fault(n, op, f, p) { if (once && n === 'rankedMatches' && op === 'insertOne' && p === 'before') { once = false; throw new Error('斷線'); } } });
  const r1 = await report(x, 1);
  assert.equal(r1.code, 500);
  x.data.rooms = [];
  const r2 = await report(x, 1);
  assert.equal(r2.code, 200);
  assert.equal(x.data.rankedPairings[0].status, 'done', '配對被作廢了（終局依據沒有保護住）');
  assert.deepEqual(games(x), [21, 21]);
});
await T('A4 重啟：已接受終局但還沒記帳 ⇒ 新行程載入名單後照依據計分', async () => {
  let once = true;
  const x = setup({}, { fault(n, op, f, p) { if (once && n === 'rankedMatches' && op === 'insertOne' && p === 'before') { once = false; throw new Error('斷線'); } } });
  await report(x, 1);
  const seed = structuredClone(x.data); seed.rooms = [];
  const y = L(seed);   // 新行程：名單沒有預先放入（等同重啟）
  const r = await report(y, 2);
  assert.equal(r.code, 200, '重啟後回報失敗：' + JSON.stringify(r.body));
  assert.equal(y.data.rankedPairings[0].status, 'done');
  assert.deepEqual(games(y), [21, 21]);
});
await T('A6 接受終局後中斷、沒有人再回報 ⇒ 任一方排隊時照依據補算（計分一次、不帶著沒記完的分數排下一場）', async () => {
  for (const [label, fault] of [['寫比賽紀錄前中斷', (n, op, f, p) => n === 'rankedMatches' && op === 'insertOne' && p === 'before'],
    ['只套用了一方', (n, op, f, p) => n === 'rankedPlayers' && op === 'updateOne' && p === 'after' && f && f._id === 's1__p1@x.com' && f.ver === 3]])
  for (const who of [1, 2]) {   // 兩邊（配對的 a、b）各排一次：查詢的兩半都要含記帳中
    let once = true;
    const x = setup({}, { fault(n, op, f, p) { if (once && fault(n, op, f, p)) { once = false; throw new Error('斷線'); } } });
    assert.equal((await report(x, 1)).code, 500, label);
    assert.equal(x.data.rankedPairings[0].status, 'settling', label + '：前提（已接受終局）');
    const j = await join(x, who);
    assert.equal(x.data.rankedPairings[0].status, 'done', label + '：p' + who + ' 排隊沒有補算記帳中的配對');
    assert.deepEqual(games(x), [21, 21], label);
    assert.equal(j.body.state, 'searching', label);
  }
});
await T('A7 舊請求拿著還沒到終態的比賽物件，而比賽已被 admin 撤銷 ⇒ 不可寫旗標、不可蓋回 scored', async () => {
  const plan = [{ pid: 's1__p1@x.com', fromVer: 3, set: { ver: 4, lastMatch: 'pr1', lastPlayedAt: NOW } }, { pid: 's1__p2@x.com', fromVer: 3, set: { ver: 4, lastMatch: 'pr1', lastPlayedAt: NOW } }];
  const doc = { _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', status: 'reverted', resolveAction: 'revert', conflictAt: NOW - 1, scored: true, plan, appliedA: false, appliedB: false, voided: true };
  // ①旗標：玩家 A 已是本場（lastMatch）⇒ 舊請求要寫 appliedA
  const x = setup({ rankedPlayers: [P(1, 1500, { ver: 9, lastMatch: 'pr1' }), P(2, 1500, { ver: 9, lastMatch: 'pr1' })], rankedMatches: [structuredClone(doc)] });
  await x.api._rkResumeMatch({ ...structuredClone(doc), status: 'pending' }, NOW, true);
  assert.equal(x.data.rankedMatches[0].status, 'reverted', '舊請求把撤銷蓋掉了');
  assert.equal(x.data.rankedMatches[0].appliedA, false, '舊請求在已撤銷的比賽上寫了旗標');
  // ②終態：舊物件雙方都已套用 ⇒ 要寫 scored
  const y = setup({ rankedMatches: [structuredClone(doc)] });
  await y.api._rkResumeMatch({ ...structuredClone(doc), status: 'pending', appliedA: true, appliedB: true }, NOW, true);
  assert.equal(y.data.rankedMatches[0].status, 'reverted', '舊請求把 reverted 蓋回 scored');
});
await T('A5 正對照：記帳全部完成、配對收尾寫完才遺失回應 ⇒ 重送同樣結果，不重算', async () => {
  let once = true;
  const x = setup({}, { fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'done') { once = false; throw new Error('回應遺失'); } } });
  assert.equal((await report(x, 1)).code, 500);
  const r = await report(x, 1);
  assert.equal(r.code, 200); assert.equal(r.body.result.scored, true);
  assert.deepEqual(games(x), [21, 21]);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【B】衝突處置完成後，舊請求不回寫、不重加保留；收尾中斷按 id 補齊');
const conflictSetup = (opt) => setup({}, opt);
await T('B1 舊請求停在「寫衝突」之前，期間另一回報＋admin 撤銷 ⇒ 比賽維持 reverted、雙方保留解除', async () => {
  let phase = 'start'; const k = gate();
  const x = conflictSetup({ async fault(n, op, f, p, u) {
    if (phase === 'start' && n === 'rankedPlayers' && op === 'updateOne' && p === 'after' && f._id === 's1__p1@x.com' && f.ver === 3) { phase = 'hold'; const b = pl(x, 'p2@x.com'); b.ver = 4; b.lastMatch = 'prior'; }
    if (phase === 'hold' && n === 'rankedMatches' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.status === 'conflict') { phase = 'ready'; k.hit(); await k.g; }
  } });
  const a = report(x, 1); await reach(k.at, '寫衝突之前');
  const b = await report(x, 2);
  const r = await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' });
  k.open(); await a;
  assert.equal(r.body.status, 'reverted');
  assert.equal(x.data.rankedMatches[0].status, 'reverted', '舊請求把處置完的比賽寫回 conflict');
  assert.equal(x.data.rankedPairings[0].status, 'void');
  assert.deepEqual(x.data.rankedPlayers.map((p) => p.holds || []), [[], []], '處置完成後又被加回保留');
  assert.equal(b.body.result.blockReason, 'conflict');
});
await T('B2 admin 撤銷已寫終態、解除保留前失敗 ⇒ 玩家排隊時按保留的比賽 id 補齊收尾，可以排隊', async () => {
  let phase = 'settle';
  const x = conflictSetup({ fault(n, op, f, p, u) {
    if (phase === 'settle' && n === 'rankedPlayers' && op === 'updateOne' && p === 'after' && f._id === 's1__p1@x.com' && f.ver === 3) { phase = 'idle'; const o = pl(x, 'p2@x.com'); o.ver = 4; o.lastMatch = 'unrelated'; }
    if (phase === 'release' && n === 'rankedPlayers' && p === 'before' && u && u.$pull) { phase = 'idle'; throw new Error('斷線'); }
  } });
  await report(x, 1);
  phase = 'release';
  const r = await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' });
  assert.equal(r.code, 500);
  assert.equal(x.data.rankedMatches[0].status, 'reverted');
  const j = await join(x, 1);
  assert.equal(j.body.code, undefined, '仍被保留擋住：' + JSON.stringify(j.body));
  assert.equal(j.body.state, 'searching');
  assert.deepEqual(x.data.rankedPlayers.map((p) => p.holds || []), [[], []]);
});
await T('B3 只補齊已處置那一場：另一場仍在衝突的保留要留著（不清他場保留）', async () => {
  const x = setup({ rankedPlayers: [P(1, 1500, { holds: ['prX', 'pr1'] }), P(2, 1500, { holds: ['pr1'] })], rankedPairings: [PAIRING({ status: 'void', voidReason: 'admin-reverted', doneAt: NOW })],
    rankedMatches: [{ _id: 'pr1', seasonId: 's1', a: 'p1@x.com', b: 'p2@x.com', status: 'reverted', resolveAction: 'revert', conflictAt: NOW - 1000, plan: [{ pid: 's1__p1@x.com' }, { pid: 's1__p2@x.com' }] },
      { _id: 'prX', seasonId: 's1', a: 'p1@x.com', b: 'p9@x.com', status: 'conflict', conflictAt: NOW - 1000, plan: [{ pid: 's1__p1@x.com' }, { pid: 's1__p9@x.com' }] }] });
  const j = await join(x, 1);
  assert.deepEqual(pl(x, 'p1@x.com').holds, ['prX'], '已處置那一場的保留沒解除，或把另一場的保留也清掉了');
  assert.deepEqual(pl(x, 'p2@x.com').holds, []);
  assert.equal(j.body.code, 'ranked-hold', '另一場仍在衝突，應該擋住');
});
await T('B4 正對照：同一動作重試會補完收尾；不同動作互斥', async () => {
  let phase = 'settle';
  const x = conflictSetup({ fault(n, op, f, p, u) {
    if (phase === 'settle' && n === 'rankedPlayers' && op === 'updateOne' && p === 'after' && f._id === 's1__p1@x.com' && f.ver === 3) { phase = 'idle'; const o = pl(x, 'p2@x.com'); o.ver = 4; o.lastMatch = 'unrelated'; }
    if (phase === 'release' && n === 'rankedPlayers' && p === 'before' && u && u.$pull) { phase = 'idle'; throw new Error('斷線'); }
  } });
  await report(x, 1);
  phase = 'release';
  assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' })).code, 500);
  assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' })).code, 409, '不同動作沒有被拒絕');
  const r = await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'revert' });
  assert.equal(r.code, 200);
  assert.deepEqual(x.data.rankedPlayers.map((p) => p.holds || []), [[], []]);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【C】admin 補上：沒變動的一方套用完整計畫');
await T('C1 另一方在快照後有別場結果 ⇒ 這一方（沒變）套完整計畫；有變的一方增量並回報非精確欄位', async () => {
  let once = true;
  const x = setup({}, { fault(n, op, f, p) { if (once && n === 'rankedMatches' && op === 'insertOne' && p === 'after') { once = false; const a = pl(x, 'p1@x.com'); a.ver = 4; a.lastMatch = 'unrelated'; } } });
  await report(x, 1);
  const m = x.data.rankedMatches[0];
  assert.equal(m.status, 'conflict');
  const r = await x.callAs(ADMIN, 'POST /api/admin/ranked/conflicts', { matchId: 'pr1', action: 'finish' });
  assert.equal(r.code, 200);
  const b = pl(x, 'p2@x.com'), set = m.plan[1].set;
  for (const k of ['rating', 'rd', 'vol', 'games', 'wins', 'losses', 'peakTier', 'peakRating']) assert.deepEqual(b[k], set[k], 'p2 的 ' + k + ' 不是計畫的精確值：' + b[k] + ' vs ' + set[k]);
  assert.deepEqual(b.daily, set.daily, '每日計數不是計畫值');
  assert.equal(b.lastMatch, 'pr1');
  assert.ok(r.body.inexact && Array.isArray(r.body.inexact.a) && !r.body.inexact.b, '有變動的那一方沒有回報非精確欄位，或沒變的一方被誤報：' + JSON.stringify(r.body.inexact));
  assert.ok(x.data.rankedMatches[0].resolveInexact && x.data.rankedMatches[0].resolveInexact.a, '非精確欄位沒有記在比賽上');
  const v = await report(x, 2);
  assert.equal(v.body.result.scored, true); assert.equal(v.body.result.after, Math.round(set.rating), '結果畫面分數不對');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【G】首局鎖定：寫入成功的內容就是開局證據');
const START = (over = {}, st = {}) => ({ data: { createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'playing', setupDone: [true, true], ...st } } });
const unbound = (extra = {}) => setup({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], ...extra });
await T('G1 寫入時已開局、掛勾執行時房間已打完 ⇒ 仍鎖定首局、計分（不會 unbound）', async () => {
  const x = unbound();
  const c0 = x.calls.length;
  await x.roomPut('RK12', START());
  assert.equal(x.data.rankedPairings[0].gameId, 'g1', '沒鎖到首局');
  assert.deepEqual(x.data.rankedPairings[0].seatEmails, ['p1@x.com', 'p2@x.com']);
  assert.ok(!x.calls.slice(c0).includes('rooms.findOne'), '寫入內容有建立時間時不該再讀房間');
  const r = await report(x, 1);
  assert.equal(r.body.result.blockReason, null); assert.equal(r.body.result.scored, true);
});
await T('G1b 瞬間終局：第一次看到雙方完成開局的成功寫入已經分出勝負（同一局）⇒ 掛勾照樣鎖定', async () => {
  const x = unbound();
  await x.roomPut('RK12', START({}, { phase: 'game-over', winner: 0 }));
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
});
await T('G2 差分 PUT：核心寫入前 req.body 被改寫成全量 ⇒ 用改寫後（實際寫入）的內容鎖定', async () => {
  const x = unbound();
  await x.roomPut('RK12', { patchProto: 1, expectedVersion: 3, fullHash: 'a-b', patch: { set: {} } }, 200, START());
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
});
await T('G3 寫入失敗（409）⇒ 不鎖定、不讀 DB', async () => {
  const x = unbound();
  const c0 = x.calls.length;
  await x.roomPut('RK12', START(), 409);
  assert.equal(x.data.rankedPairings[0].gameId, null);
  assert.deepEqual(x.calls.slice(c0), []);
});
await T('G4 寫入內容沒帶建立時間 ⇒ 只讀房間建立時間；房號已重用（建立時間不同）⇒ 不鎖定、不再看這個房號', async () => {
  const x = unbound({ rooms: [ROOM({ status: 'playing' }, { phase: 'playing', winner: null })] });
  const d = START(); delete d.data.createdAt;
  await x.roomPut('RK12', d);
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  const y = unbound({ rooms: [ROOM({ createdAt: 112 })] });
  await y.roomPut('RK12', d);
  assert.equal(y.data.rankedPairings[0].gameId, null, '房號重用後鎖到別間房的對局');
  assert.ok(!y.api._rkBindWatch.has('RK12'), '房號重用後仍在待鎖定名單（之後每次寫入都會讀 DB）');
  const z = unbound();
  await z.roomPut('RK12', START({ createdAt: 112 }));
  assert.equal(z.data.rankedPairings[0].gameId, null, '寫入內容是別間房（建立時間不同）卻鎖定了');
});
await T('G5 已鎖定後重開／再來一局 ⇒ 首局不變、不讀 DB', async () => {
  const x = unbound();
  await x.roomPut('RK12', START());
  const c0 = x.calls.length;
  await x.roomPut('RK12', START({}, { id: 'g2' }));
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.deepEqual(x.calls.slice(c0), []);
});
await T('G6 合法重連換 UID ⇒ 照常鎖定；座位不是配對雙方 ⇒ 不鎖定（等下一次寫入）', async () => {
  const x = unbound();
  await x.roomPut('RK12', START({ seats: [{ uid: 'x9', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }] }));
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  const y = unbound();
  await y.roomPut('RK12', START({ seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x3', email: 'p3@x.com' }] }));
  assert.equal(y.data.rankedPairings[0].gameId, null);
  assert.ok(y.api._rkBindWatch.has('RK12'));
});
await T('G7 鎖定寫入暫時失敗 ⇒ 下一次寫入重試成功', async () => {
  let once = true;
  const x = unbound(); x.data.__ = 0;
  const y = loadRanked(SRC, structuredClone(x.data), { fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.gameId) { once = false; throw new Error('斷線'); } } });
  y.seedRooms();
  await y.roomPut('RK12', START());
  assert.equal(y.data.rankedPairings[0].gameId, null);
  await y.roomPut('RK12', START());
  assert.equal(y.data.rankedPairings[0].gameId, 'g1');
});
await T('G8 重啟後掛勾名單還沒載入 ⇒ 前端登記備援；房間已打完（同一局、雙方完成開局）也能鎖定', async () => {
  const x = L(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], rooms: [ROOM()] }));
  const r = await x.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
});
await T('G9 一般房的寫入（名單上有別的積分賽房）⇒ 零 DB', async () => {
  const x = unbound();
  const c0 = x.calls.length;
  await x.roomPut('ZZZZ', START({ createdAt: 999 }));
  assert.deepEqual(x.calls.slice(c0), []);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【R】建房回報：已提交但回應遺失');
const arrange = async (x) => {
  await join(x, 1); await join(x, 2);
  const m = [...x.api._rqMatches.values()][0];
  assert.ok(m, '沒有配到');
  await x.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  await x.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  assert.equal(m.phase, 'create');
  x.data.rooms = [ROOM({ status: 'lobby' })];
  return m;
};
await T('R1 寫入後才失敗（回應遺失）⇒ 用配對 id 確認是同一筆 ⇒ 成功交付；重送也成功', async () => {
  let once = true;
  const x = L(base(), { fault(n, op, f, p) { if (once && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { once = false; throw new Error('ack lost'); } } });
  const m = await arrange(x);
  const a = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  const b = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.deepEqual([a.code, b.code], [200, 200]);
  assert.equal(a.body.state, 'hosting'); assert.equal(b.body.state, 'hosting');
  assert.equal(m.phase, 'done'); assert.equal(m.roomCode, 'RK12');
  assert.equal(x.data.rankedPairings.length, 1); assert.equal(x.data.rankedPairings[0].status, 'playing');
  const g = await x.callAs(U(2), 'POST /api/ranked-match/poll', {});
  assert.equal(g.body.state, 'join'); assert.equal(g.body.roomCode, 'RK12');
});
await T('R2 完整成功但回應遺失 ⇒ 重送同房號回成功；換房號 ⇒ 明確失敗', async () => {
  const x = L(base());
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 200);
  const again = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(again.code, 200, '重送被當成失效：' + JSON.stringify(again.body)); assert.equal(again.body.state, 'hosting');
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK99' })).code, 409);
  assert.equal(x.data.rankedPairings.length, 1);
});
await T('R3 配對已從記憶體清掉後重送 ⇒ 仍回成功（不讀 DB）', async () => {
  const x = L(base());
  const m = await arrange(x);
  await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  x.api._rqMatches.delete(m.id);
  const c0 = x.calls.length;
  const r = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 200); assert.equal(r.body.state, 'hosting');
  assert.deepEqual(x.calls.slice(c0), []);
});
await T('R4 寫入結果不明（確認也失敗）後配對被取消 ⇒ 資料庫那一筆作廢，不復活、不卡位', async () => {
  let ins = true, conf = true;
  const x = L(base(), { fault(n, op, f, p) {
    if (ins && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { ins = false; throw new Error('ack lost'); }
    if (!ins && conf && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id) { conf = false; throw new Error('db down'); }
  } });
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 500);
  await x.callAs(U(2), 'POST /api/ranked-match/leave', {});
  assert.equal(x.data.rankedPairings[0].status, 'void', '取消後那一筆仍是 playing（雙方會被擋住）');
  const r = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 409);
});
await T('R4b 寫入結果不明後建房逾時（伺服器自己取消）⇒ 房主重送時把那一筆作廢', async () => {
  let ins = true, conf = true;
  const x = L(base(), { fault(n, op, f, p) {
    if (ins && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { ins = false; throw new Error('ack lost'); }
    if (!ins && conf && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id) { conf = false; throw new Error('db down'); }
  } });
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 500);
  // Rule 40（v6.701）：等原房的確認寬限也結束，守的仍是逾時後作廢未知寫入。
  x.api._rqSweep(m.deadline + 30_001);
  assert.equal(m.phase, 'cancelled');
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 409);
  assert.equal(x.data.rankedPairings[0].status, 'void', '逾時取消後那一筆仍是 playing');
});
await T('R7 資料庫裡同一個配對 id 是另一間房的寫入 ⇒ 不當成成功：作廢那一筆、這次的房號移出名單、對手回到排隊', async () => {
  const x = L(base());
  const m = await arrange(x);
  // Rule 40（v6.700）：同一個配對 id 只會是本行程（同版）先前那次建房寫入的 ⇒ 帶 dlv:0（未交付）；v6.700 起作廢只認未交付的那一筆
  x.data.rankedPairings = [{ ...PAIRING({ _id: m.id, roomCode: 'OLD1', roomCreatedAt: 99, gameId: null, seatEmails: null, dlv: 0 }) }];
  const r = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 409);
  assert.equal(m.phase, 'cancelled');
  assert.equal(x.data.rankedPairings[0].status, 'void');
  assert.ok(!x.api._rkBindWatch.has('RK12'), '這次回報的房號仍在待鎖定名單');
  assert.ok(x.api._rkRooms.get('RK12').doneAt > 0, '這次回報的房號仍是進行中的積分賽房');
  assert.ok(x.api._rqQueue.has('u2') && !x.api._rqQueue.has('u1'));
});
await T('R5 上一次回報還在處理中 ⇒ 重送回「確認中」（503），不是失效', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const a = x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  await reach(k.at, '建房讀房間');
  const b = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  k.open(); await a;
  assert.equal(b.code, 503); assert.equal(b.body.code, 'ranked-pending');
});
await T('R6 前端：結果不確定（網路／5xx／確認中）時保留房間、用同一房號重送；明確拒絕才收房', async () => {
  const i = PAGE_SRC.indexOf('function cmReportUncertain(');
  assert.ok(i > 0, '找不到 cmReportUncertain');
  const fnSrc = PAGE_SRC.slice(i, PAGE_SRC.indexOf('\n  }\n', i) + 4).replace(/\(r: \{[^)]*\}\): boolean/, '(r)');
  const f = new Function(fnSrc + '\nreturn cmReportUncertain;')();
  assert.equal(f({ ok: false, code: 'network', status: 0 }), true);
  assert.equal(f({ ok: false, code: 'ranked-pending', status: 503 }), true);
  assert.equal(f({ ok: false, code: 'ranked-error', status: 500 }), true);
  assert.equal(f({ ok: false, code: 'casual-match-stale', status: 409 }), false);
  assert.equal(f({ ok: false, code: 'casual-match-room-check', status: 409 }), false);
  const h = PAGE_SRC.slice(PAGE_SRC.indexOf('async function cmHostCreate('), PAGE_SRC.indexOf('async function cmGuestJoin('));
  // Rule 40（v6.700）：重送條件改寫在迴圈前的 if（同一判準：只限積分賽、結果不確定），迴圈只到確認期限為止；每次重送帶剩下的期限當請求上限
  const _gi = h.indexOf("if (cmKind === 'ranked' && !r.ok && cmReportUncertain(r)");
  assert.ok(_gi > 0, '重送條件不對（只限積分賽、結果不確定）');
  const loop = h.slice(h.indexOf('for (let _k = 0;'), h.indexOf('if (cmRankedConfirm && cmRankedConfirm.gen === gen)'));
  assert.ok(_gi < h.indexOf('for (let _k = 0;') && /!r\.ok && cmReportUncertain\(r\)/.test(loop), '重送條件不對（只限積分賽、結果不確定）');
  assert.ok(/r = await casualMatchReportRoom\(v\.matchId \?\? '', code, cmKind, _by - Date\.now\(\), cmFlow\)/.test(loop), '重送沒有用同一個房號');
  assert.ok(!/leaveRoom\(/.test(loop), '重送迴圈裡收掉了房間');
  assert.ok(h.indexOf('for (let _k = 0;') < h.indexOf("if (!r.ok || r.view.state !== 'hosting')"), '收房判斷在重送之前');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【S】等待中改了賽季或設定 ⇒ 同一判準重讀');
await T('S1 排隊等待玩家資料時 admin 提早結束賽季 ⇒ 不入列', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p) { if (once && n === 'rankedPlayers' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const j = join(x, 1); await reach(k.at, '讀玩家資料');
  assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/seasons', { action: 'end', id: 's1' })).code, 200);
  k.open(); const r = await j;
  assert.equal(x.api._rqQueue.size, 0, '賽季已結束仍被排進去');
  assert.notEqual(r.body.state, 'searching');
});
await T('S2 正對照：等待中只是改名 ⇒ 照常入列（改名不可取消）', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p) { if (once && n === 'rankedPlayers' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const j = join(x, 1); await reach(k.at, '讀玩家資料');
  await x.callAs(ADMIN, 'POST /api/admin/ranked/seasons', { action: 'rename', id: 's1', name: '改名後' });
  k.open(); const r = await j;
  assert.equal(r.body.state, 'searching');
});
const qEntry = (n, rating, extra = {}) => ({ uid: 'u' + n, email: 'p' + n + '@x.com', nick: 'n' + n, joinedAt: Date.now() - 1000 * n, lastSeen: Date.now(), rating, games: 20, ip: '10.1.0.' + n, seasonId: 's1', deck: '', ...extra });
await T('S3 輪詢讀賽季時 admin 停用 ⇒ 不再配對、還在搜尋的人移出', async () => {
  const k = gate(); let armed = false;
  const x = L(base(), { async fault(n, op, f, p) { if (armed && n === 'rankedSeasons' && op === 'findOne' && p === 'before') { armed = false; k.hit(); await k.g; } } });
  x.api._rqQueue.set('u1', qEntry(1, 1500)); x.api._rqQueue.set('u2', qEntry(2, 1500));
  x.api.__setPairAt(0); x.api.__seasonReset(); armed = true;
  const p = x.callAs(U(1), 'POST /api/ranked-match/poll', {}); await reach(k.at, '輪詢讀賽季');
  assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false } })).code, 200);
  k.open(); const r = await p;
  assert.equal(x.api._rqMatches.size, 0, '停用之後還建立了新配對');
  assert.ok(!x.api._rqQueue.has('u1'), '停用之後還在搜尋');
  assert.notEqual(r.body.state, 'found');
});
await T('S4 正對照：接受時讀賽季期間 admin 停用 ⇒ 配對取消', async () => {
  const k = gate(); let armed = false;
  const x = L(base(), { async fault(n, op, f, p) { if (armed && n === 'rankedSeasons' && op === 'findOne' && p === 'before') { armed = false; k.hit(); await k.g; } } });
  await join(x, 1); await join(x, 2);
  const m = [...x.api._rqMatches.values()][0];
  x.api.__seasonReset(); armed = true;
  const a = x.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true }); await reach(k.at, '接受讀賽季');
  await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false } });
  k.open(); await a;
  assert.equal(m.phase, 'cancelled');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【M】存活突變的行為守衛');
await T('M1 同一秒內連續輪詢只跑一次完整配對（第二次不配；過了一秒才配）', async () => {
  const x = L(base());
  x.api._rqQueue.set('u1', qEntry(1, 1500)); x.api._rqQueue.set('u2', qEntry(2, 3000));
  x.api.__setPairAt(0);
  await x.callAs(U(1), 'POST /api/ranked-match/poll', {});
  assert.equal(x.api._rqMatches.size, 0);
  x.api._rqQueue.get('u2').rating = 1500;
  await x.callAs(U(1), 'POST /api/ranked-match/poll', {});
  assert.equal(x.api._rqMatches.size, 0, '同一秒內第二次輪詢又跑了完整配對');
  x.api.__setPairAt(Date.now() - 1001);
  await x.callAs(U(1), 'POST /api/ranked-match/poll', {});
  assert.equal(x.api._rqMatches.size, 1, '過了一秒仍沒有配對（正對照）');
});
await T('M2 建房讀房間期間 admin 停用 ⇒ 不寫入正式配對', async () => {
  const k = gate(); let armed = false;
  const x = L(base(), { async fault(n, op, f, p) { if (armed && n === 'rooms' && op === 'findOne' && p === 'before') { armed = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  armed = true;
  const a = x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' }); await reach(k.at, '建房讀房間');
  await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false } });
  k.open(); const r = await a;
  assert.equal(r.code, 409);
  assert.equal((x.data.rankedPairings || []).length, 0, '停用後仍寫入了正式配對');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【E】Email 驗證（真 tournIdentity＋Firebase SDK 替身）');
const realIdentity = (decoded) => {
  const s = SRC.indexOf('    async function tournIdentity(req)');
  const e = SRC.indexOf('    // ── v6.291 TOURN VERIFIED GATE BEGIN', s);
  assert.ok(s > 0 && e > s, '抽不到 tournIdentity');
  const sdk = { apps: [{}], auth: () => ({ verifyIdToken: async () => decoded }) };
  return new Function('TADMIN', SRC.slice(s, e) + '\nreturn tournIdentity;')(sdk);
};
for (const [tag, ev, ok] of [['E1', false, false], ['E2', undefined, false], ['E3', true, true]]) {
  await T(tag + ' email_verified=' + ev + ' ⇒ ' + (ok ? '可以排隊' : '不能排隊（403）'), async () => {
    const identity = realIdentity({ uid: 'fx', email: 'p1@x.com', ...(ev === undefined ? {} : { email_verified: ev }), firebase: { sign_in_provider: 'password' } });
    const x = L(base(), { identity });
    const r = await x.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
    if (ok) { assert.equal(r.code, 200); assert.equal(r.body.state, 'searching'); }
    else { assert.equal(r.code, 403, '未驗證 Email 也能排隊：' + JSON.stringify(r.body)); assert.equal(r.body.code, 'ranked-email'); assert.equal(x.api._rqQueue.size, 0); }
  });
}
// ⭐v2.21（玩家回報：明明已綁定 Google 卻被擋）：綁定 Google 也算；identities 是空的、只有信箱 ⇒ 照樣擋
for (const [tag, fb, ok] of [['E5', { sign_in_provider: 'password', identities: { 'google.com': ['123'], email: ['p1@x.com'] } }, true], ['E6', { sign_in_provider: 'password', identities: { email: ['p1@x.com'] } }, false]]) {
  await T(tag + ' 信箱沒驗證、' + (ok ? '已綁定 Google（信箱不同）⇒ 可以排隊' : '沒綁 Google ⇒ 不能排隊，說明要綁定'), async () => {
    const identity = realIdentity({ uid: 'fx', email: 'p1@x.com', email_verified: false, firebase: fb }), x = L(base(), { identity });
    const id = await identity({ headers: { authorization: 'Bearer t' } }); assert.equal(id.emailVerified, false, '綁定不可改變「信箱已驗證」的意思（官方發布靠它）');
    const r = await x.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK });
    if (ok) assert.equal(r.body.state, 'searching', JSON.stringify(r.body)); else { assert.equal(r.code, 403); assert.ok(r.body.error.includes('綁定 Google')); }
  });
}
await T('E4 一般自動配對／錦標賽契約不變：tournIdentity 回傳只多一個 emailVerified 欄位', async () => {
  const id = await realIdentity({ uid: 'fx', email: 'a@x.com', email_verified: false, name: 'A', firebase: { sign_in_provider: 'password' } })({ headers: { authorization: 'Bearer t' } });
  assert.deepEqual(id, { uid: 'fx', email: 'a@x.com', name: 'A', verified: true, emailVerified: false });
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【W】戰報的 ranked 標記');
const segment = () => {
  const a = SRC.indexOf('        // >>> v193-ranked-record-mark\n'), b = SRC.indexOf('        // <<< v193-ranked-record-mark-write\n');
  assert.ok(a > 0 && b > a, '抽不到戰報區段');
  return SRC.slice(a, b);
};
const runRecord = async (x, body, room) => {
  const calls = [];
  const projs = [];
  // 照 projection 回傳（正式 Mongo 的行為）：沒有投影的欄位一律拿不到
  const project = (doc, proj) => { if (!doc) return null; const out = {}; for (const k of Object.keys(proj || {})) { const [a, b] = k.split('.'); if (!(a in doc)) continue;
    if (b === undefined) out[a] = structuredClone(doc[a]); else if (Array.isArray(doc[a])) { out[a] = out[a] || doc[a].map(() => ({})); doc[a].forEach((x, i) => { if (x && b in x) out[a][i][b] = x[b]; }); }
    else if (doc[a] && typeof doc[a] === 'object') { out[a] = out[a] || {}; if (b in doc[a]) out[a][b] = doc[a][b]; } } return out; };
  const db = { collection: (n) => ({ findOne: async (q, o) => { calls.push(n + '.findOne'); projs.push(Object.keys((o && o.projection) || {}).sort()); return room === undefined ? null : project(room, o && o.projection); } }) };
  const doc = { _id: body.matchId, roomCode: body.roomCode, mode: 'online', p1: { name: 'a' }, p2: { name: 'b' } };
  const fn = new Function('app', 'db', 'doc', 'body', 'req', 'mrEmail', 'verifyProfileMatchWinner', 'sanitizeDeckId',
    '"use strict"; return (async () => {\n' + segment() + '\nreturn write;\n})();');
  const write = await fn(x.app, db, doc, body, {}, (s) => s || null, async () => null, () => null);
  return { ranked: !!(write.$set && write.$set.ranked === true) || doc.ranked === true, calls, projs };
};
const doneRoomSetup = () => LS(base({ rankedPairings: [PAIRING({ status: 'done', doneAt: NOW })] }));
await T('W1 舊積分賽房結束、同房號開了新的一般房 ⇒ 新房戰報不標 ranked', async () => {
  const r = await runRecord(doneRoomSetup(), { matchId: 'later-ordinary', roomCode: 'RK12' }, ROOM({ createdAt: 112 }, { id: 'later-ordinary' }));
  assert.equal(r.ranked, false);
});
await T('W2 正對照：同一間積分賽房（建立時間相同）的戰報 ⇒ 標 ranked', async () => {
  // 用同一間房的「再來一局」（不是鎖定的首局 g1）⇒ 只能靠房間實例（建立時間）認出來
  const r = await runRecord(doneRoomSetup(), { matchId: 'g5', roomCode: 'RK12' }, ROOM({}, { id: 'g5' }));
  assert.equal(r.ranked, true);
  assert.ok(r.projs[0].includes('createdAt'), '積分賽候選的房間查詢沒有取建立時間');
});
await T('W3 晚到的正確積分戰報：房號已重用（或房間已清掉）但對局 id 是鎖定的首局 ⇒ 仍標 ranked', async () => {
  assert.equal((await runRecord(doneRoomSetup(), { matchId: 'g1', roomCode: 'RK12' }, ROOM({ createdAt: 112 }, { id: 'later' }))).ranked, true);
  assert.equal((await runRecord(doneRoomSetup(), { matchId: 'g1', roomCode: 'RK12' }, undefined)).ranked, true);
  assert.equal((await runRecord(doneRoomSetup(), { matchId: 'g9', roomCode: 'RK12' }, undefined)).ranked, false);
});
await T('W4 一般戰報（房號不在名單）：不標 ranked、只有原本那一次房間讀取；玩家端送 ranked 旗標也不採信', async () => {
  const x = LS(base());
  const r = await runRecord(x, { matchId: 'o1', roomCode: 'ZZZZ', ranked: true }, ROOM({ _id: 'ZZZZ' }, { id: 'o1' }));
  assert.equal(r.ranked, false);
  assert.deepEqual(r.calls, ['rooms.findOne']);
  // 一般戰報的房間查詢與 v6.697 逐欄相同（只有積分賽候選才多取 createdAt）
  assert.deepEqual(r.projs[0], ['gameState.id', 'gameState.phase', 'gameState.turn', 'gameState.winReason', 'gameState.winner', 'seats.deckId', 'seats.email', 'seats.uid', 'status']);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Z】零影響與成本');
await T('Z1 剝掉本版後，伺服器與前端逐位元等於 v6.697', () => {
  if (HEAD_FAIL) assert.fail('HEAD-FAIL 模式');
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('Z1', BASE_SHA); return; }
  for (const p of [SRV, PAGE]) {
    const b = readBaseBlob(ROOT, BASE_SHA, p); assert.ok(b.ok);
    const cur = read(p);
    assert.notEqual(cur, normEol(b.out), p + ' 本版沒有改動？');
    assert.equal(revertV6698IfPresent(p, cur), normEol(b.out), p + ' 還原後和 v6.697 不同');
  }
});
await T('Z2 註冊零 DB 呼叫、零計時器、積分賽路由與 v6.697 相同', () => {
  const x = L({});
  assert.deepEqual(x.calls, []); assert.deepEqual(x.timers, []);
  // Rule 40（v6.709）：v6.709 新增 4 條「管理員專用」路由（查玩家／禁賽名單／最終排名／管理操作）。原意是「玩家端的積分賽路由沒有變」⇒
  //   恰好剔除這 4 條（不放寬成 /api/admin/ 全部），其餘仍須與 v6.697 逐條相同；這 4 條另由 test-v6709 驗證。
  const V6709_ADMIN = ['GET /api/admin/ranked/bans', 'GET /api/admin/ranked/player', 'GET /api/admin/ranked/standings', 'POST /api/admin/ranked/manage',
    'GET /api/admin/ranked/stats', 'GET /api/admin/ranked/player-stats'];   // v6.751 積分賽統計（管理員、只讀；由 test-v6751 實跑驗證）
  // Rule 40（v6.743）：v6.743 新增 3 條玩家端路由（排行榜／最近 20 場／選戴外框）⇒ 恰好剔除這 3 條（不放寬成 /api/ranked/ 全部），
  //   其餘仍須與 v6.697 逐條相同；這 3 條另由 test-v6743 實跑驗證。
  const V6743_PLAYER = ['GET /api/ranked/history', 'GET /api/ranked/leaderboard', 'POST /api/ranked/frame'];
  // Rule 40（v6.762）：整場紀錄 4 條（上傳、還缺不缺、管理員存量與刪除）⇒ 恰好剔除這 4 條；由 test-v6762 實跑驗證。
  const V6762 = ['GET /api/ranked/replay-want', 'POST /api/ranked/replay', 'GET /api/admin/ranked/replays', 'POST /api/admin/ranked/replays'];
  const all = Object.keys(x.routes).filter((k) => /ranked/.test(k));
  for (const k of V6762) assert.ok(all.includes(k), '缺 v6.762 路由 ' + k);
  for (const k of V6709_ADMIN) assert.ok(all.includes(k), '缺 v6.709 路由 ' + k);
  for (const k of V6743_PLAYER) assert.ok(all.includes(k), '缺 v6.743 路由 ' + k);
  const keys = all.filter((k) => !V6709_ADMIN.includes(k) && !V6743_PLAYER.includes(k) && !V6762.includes(k)).sort();
  if (hasBaseCommit(ROOT, BASE_SHA)) {
    const b = readBaseBlob(ROOT, BASE_SHA, SRV);
    const y = loadRanked(normEol(b.out), {});
    assert.deepEqual(keys, Object.keys(y.routes).filter((k) => /ranked/.test(k)).sort());
  }
  assert.equal(x.uses.length, 1, '應該只有一個房間寫入掛勾');
});
await T('Z3 全新行程、停用：輪詢／接受／取消／建房零 DB；回報／登記／狀態頁整個行程最多讀一次設定（之後含快取變舊都不再讀）', async () => {
  const x = L({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: [] } }] });
  const per = {};
  for (const path of ['/api/ranked-match/poll', '/api/ranked-match/accept', '/api/ranked-match/leave', '/api/ranked-match/room']) {
    const c0 = x.calls.length;
    await x.callAs(U(1), 'POST ' + path, { roomCode: 'RK12', matchId: 'rqx' });
    per[path] = x.calls.slice(c0);
  }
  for (const [k, v] of Object.entries(per)) assert.deepEqual(v, [], k + ' 停用時讀了 DB：' + v.join(','));
  // 回報／登記／狀態頁要知道積分賽有沒有開（新行程沒有任何記憶體狀態可以判斷）⇒ 整個行程最多讀一次設定，之後（含快取變舊）不再讀
  const c1 = x.calls.length;
  await x.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  x.api.__cfgAge();
  for (let i = 0; i < 5; i++) { await x.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'RK12' }); await x.callAs(U(1), 'POST /api/ranked/bind', { roomCode: 'RK12' }); await x.callAs(U(1), 'GET /api/ranked/status', {}); }
  assert.deepEqual(x.calls.slice(c1), ['rankedConfig.findOne'], '停用時重複讀設定：' + x.calls.slice(c1).join(','));
  assert.deepEqual(x.timers, []);
});
await T('Z4 依賴查詢在索引建好之後才執行（狀態頁、回報、登記）', async () => {
  for (const [key, body, first] of [['GET /api/ranked/status', {}, 'rankedSeasons.'], ['POST /api/ranked/report', { roomCode: 'RK12' }, 'rankedPairings.find'], ['POST /api/ranked/bind', { roomCode: 'RK12' }, 'rankedPairings.find']]) {
    const x = L(base({ rankedPairings: [PAIRING()], rooms: [ROOM()] }));
    await x.callAs(U(1), key, body);
    const iIdx = x.calls.indexOf('rankedPairings.createIndex'), iDep = x.calls.findIndex((c) => c.startsWith(first));
    assert.ok(iIdx >= 0, key + ' 沒有確保索引');
    assert.ok(iDep < 0 || iIdx < iDep, key + ' 在索引建好之前就查了 ' + first);
  }
});
await T('Z5 一般自動配對（v185）與 v6.691 逐欄相同：回應與 DB 次數；一般房寫入掛勾零 DB', async () => {
  if (HEAD_FAIL) assert.fail('HEAD-FAIL 模式');
  if (!hasBaseCommit(ROOT, V691_SHA)) { shallowSkip('Z5', V691_SHA); return; }
  const old = normEol(readBaseBlob(ROOT, V691_SHA, SRV).out);
  class FixedClock extends Date { static now() { return NOW; } }
  const runFlow = async (src, withRanked) => {
    const v185 = flowSrc(src) + block(src, 'v185-casual-automatch', 6000);
    const rb = withRanked ? block(src, 'v190-ranked', 15000) + block(src, 'v191-ranked-queue', 8000) : '';
    const { makeDb, makeApp } = await import('./lib/ranked-harness-v6698.mjs');
    const m = makeDb({}); const a = makeApp();
    const fa = src.indexOf('    const PROF_FRAME_CATALOG = [');
    const fb = src.indexOf('\n', src.indexOf('    const PROF_VALID_FRAMES = new Set('));
    const PVF = fa > 0 ? new Function(src.slice(fa, fb) + '\nreturn PROF_VALID_FRAMES;')() : new Set();
    new Function('app', 'db', 'tournIdentity', 'tournDeckIssue', 'FR_COLL', 'PROF_VALID_FRAMES', 'console', 'Date', v185 + rb)(
      a.app, m.db, async (req) => ({ uid: 'u' + req.n, email: 'p' + req.n + '@x.com', verified: true }), () => null, 'friends', PVF, { log() {}, warn() {}, error() {} }, FixedClock);
    const norm = (o) => Array.isArray(o) ? o.map(norm) : (!o || typeof o !== 'object') ? o
      : Object.fromEntries(Object.entries(o).map(([k, v]) => [k, k === 'matchId' && v ? 'id' : /At$/.test(k) && typeof v === 'number' ? 'ts' : norm(v)]));
    const views = [];
    const call = async (n, path, body = {}) => {
      const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(v) { this.body = v; return this; } };
      await a.routes['POST /api/casual-match/' + path]({ n, body, headers: {} }, res);
      views.push([res.code, norm(res.body)]); return res.body;
    };
    await call(1, 'join', { deckEntries: DECK, name: '甲' }); await call(2, 'join', { deckEntries: DECK, name: '乙' });
    const v = await call(1, 'poll');
    await call(1, 'accept', { matchId: v.matchId, accept: true }); await call(2, 'accept', { matchId: v.matchId, accept: true });
    m.data.rooms = [ROOM({ status: 'lobby', createdAt: NOW })];
    await call(1, 'room', { matchId: v.matchId, roomCode: 'RK12' });
    await call(2, 'poll'); await call(1, 'leave');
    // 一般房的寫入（開局、重開、再來一局）經過所有掛勾
    const c0 = m.calls.length;
    for (const st of [{ id: 'g1', phase: 'playing' }, { id: 'g1', phase: 'game-over' }, { id: 'g2', phase: 'playing' }]) {
      const fins = []; const res = { statusCode: 200, on(ev, cb) { if (ev === 'finish') fins.push(cb); return this; } };
      const req = { method: 'PUT', originalUrl: '/api/rooms/RK12', body: { data: { createdAt: NOW, seats: [], gameState: { ...st, setupDone: [true, true] } } } };
      for (const l of a.stack) if (!l.route && typeof l.handle === 'function') l.handle(req, res, () => {});
      for (const f of fins) f();
      for (let i = 0; i < 10; i++) await tick();
    }
    return { views, db: m.calls.slice(0, c0), putDb: m.calls.slice(c0) };
  };
  const o = await runFlow(old, false), n = await runFlow(SRC, true);
  assert.deepEqual(n.views, o.views, '一般自動配對的回應與 v6.691 不同');
  assert.deepEqual(n.db, o.db, '一般自動配對的 DB 呼叫與 v6.691 不同');
  assert.deepEqual(n.putDb, [], '一般房寫入多了 DB 呼叫');
});

// ═══════════════════════════════════════════════════════════════════════════
const ORIG = SRC, ORIG_PAGE = PAGE_SRC;
if (!HEAD_FAIL) {
  console.log('\n【D】真程式突變（每個都要紅在預期那一條）');
  const mutate = async (name, file, from, to, expect) => {
    await T('D ' + name + '（→' + expect + '）', async () => {
      const src = file === 'PAGE' ? ORIG_PAGE : ORIG;
      assert.equal(src.split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      if (file === 'PAGE') PAGE_SRC = src.replace(from, () => to); else SRC = src.replace(from, () => to);
      try {
        let red = false, msg = '';
        try { await TESTS[expect](); } catch (e) { if (e instanceof assert.AssertionError) { red = true; msg = e.message; } else throw e; }
        assert.ok(red, '突變存活：' + name);
      } finally { SRC = ORIG; PAGE_SRC = ORIG_PAGE; }
    });
  };
  // ⭐v6.699（Rule 40）下列錨點跟著 v6.699 的寫法移動（加了首局條件、回傳 Promise、pid 收尾等），突變的意圖不變
  await mutate('接受終局改成不看條件', 'SRV', "const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });",
    "const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id }, { $set: { status: 'settling', verdict } });", 'A1');
  await mutate('作廢不看條件是否成立', 'SRV', "      if (!r || !r.matchedCount) return null;\n      if (gid) { try { await _rkMarkRecord(gid);", "      if (gid) { try { await _rkMarkRecord(gid);", 'A2b');
  await mutate('終局依據不持久化', 'SRV', "const c = await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });",
    "const c = { matchedCount: 1 };", 'A3');
  await mutate('重啟不載入記帳中的配對', 'SRV', "const live = await db.collection(RK_PAIR_COLL).find({ status: { $in: RK_PAIR_LIVE } }, proj)", "const live = await db.collection(RK_PAIR_COLL).find({ status: 'playing' }, proj)", 'A4');
  await mutate('排隊不補算記帳中的配對（a 邊）', 'SRV', "{ 'a.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }", "{ 'a.email': me.email, status: { $in: ['playing', 'conflict'] } }", 'A6');
  await mutate('排隊不補算記帳中的配對（b 邊）', 'SRV', "{ 'b.email': me.email, status: { $in: [...RK_PAIR_LIVE, 'conflict'] } }", "{ 'b.email': me.email, status: { $in: ['playing', 'conflict'] } }", 'A6');
  await mutate('旗標改回無條件寫入', 'SRV', "const fr = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { [flag]: true } });",
    "const fr = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { [flag]: true } });", 'A7');
  await mutate('終態改回無條件寫入', 'SRV', "const fs = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: finalStatus, settledAt: nowMs } });",
    "const fs = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: finalStatus, settledAt: nowMs } });", 'A7');
  await mutate('戰報房間查詢不取建立時間', 'SRV', "status: 1, ...((typeof _rkCand !== 'undefined' && _rkCand) ? { createdAt: 1 } : {}),", "status: 1,", 'W2');
  await mutate('一般戰報也多取建立時間', 'SRV', "status: 1, ...((typeof _rkCand !== 'undefined' && _rkCand) ? { createdAt: 1 } : {}),", "status: 1, createdAt: 1,", 'W4');
  await mutate('掛勾只認對戰中', 'SRV', "if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || (g.phase !== 'playing' && g.phase !== 'game-over')) return Promise.resolve();",
    "if (!Array.isArray(sd) || sd[0] !== true || sd[1] !== true || g.phase !== 'playing') return Promise.resolve();", 'G1b');
  await mutate('逾時取消不作廢結果不明的寫入', 'SRV', "          if (m.hostUid === me.uid && m.phase === 'cancelled' && m.commitUnknown) { try { await _rqVoidIfCommitted(m, now, await _rkGetConfig()); } catch (e) { /* 雙方下次排隊結算時會作廢 */ } }\n", "", 'R4b');
  await mutate('不核對是不是同一筆', 'SRV', "          if (!_rqSamePairing(got, pairing)) {", "          if (false) {", 'R7');
  await mutate('另一間房的分支不移出名單', 'SRV', "            _rkRoomsDone(code, m.doneAt, pairing._id);   // 這次回報的房號不是正式配對的房間 ⇒ 移出積分賽房名單\n", "", 'R7');
  await mutate('衝突改回無條件寫入', 'SRV', "const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id, status: { $nin: RK_MATCH_FINAL } }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });",
    "const r = await db.collection(RK_MATCH_COLL).updateOne({ _id: m._id }, { $set: { status: 'conflict', conflictAt: nowMs, conflictSide: side } });", 'B1');
  await mutate('排隊不補齊已處置的保留', 'SRV', "            if (hm && RK_MATCH_FINAL.includes(hm.status) && hm.status !== 'conflict') await _rkSealMatch(hm, Date.now());", "", 'B2');
  await mutate('補齊時連其他場保留一起清', 'SRV', "          const p2 = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) }, { projection: { holds: 1 } });",
    "          await db.collection(RK_PLAYER_COLL).updateOne({ _id: _rkPlayerId(season._id, me.email) }, { $set: { holds: [] } });\n          const p2 = await db.collection(RK_PLAYER_COLL).findOne({ _id: _rkPlayerId(season._id, me.email) }, { projection: { holds: 1 } });", 'B3');
  await mutate('補上一律走增量', 'SRV', "if (!done && want && Array.isArray(m.plan) && pl.set && curVer ===", "if (false && !done && want && Array.isArray(m.plan) && pl.set && curVer ===", 'C1');
  await mutate('掛勾改回事後讀房間', 'SRV', "        const gid = await _rkLockFirstGame(e.pid, e.roomCreatedAt, it.ev, Date.now(), by || it.by);",
    "        const _rr = await db.collection('rooms').findOne({ _id: it.code });\n        const _ev2 = _rkStartEvidence([e.a, e.b], _rr);\n        if (_ev2.error) { e.pend.shift(); return null; }\n        const gid = await _rkLockFirstGame(e.pid, e.roomCreatedAt, _ev2, Date.now(), by || it.by);", 'G1');
  await mutate('掛勾不比房間實例', 'SRV', "        if (it.ca !== e.roomCreatedAt) {", "        if (false) {", 'G4');
  await mutate('掛勾不認成功寫入', 'SRV', "res.on('finish', () => { if (res.statusCode >= 200 && res.statusCode < 300) _rkAfterRoomPut(code, req.body).catch(() => {}); });",
    "res.on('finish', () => { _rkAfterRoomPut(code, req.body).catch(() => {}); });", 'G3');
  await mutate('登記只認對戰中', 'SRV', "(st.phase === 'playing' || st.phase === 'game-over');\n      if (!started", "st.phase === 'playing';\n      if (!started", 'G8');
  await mutate('寫入失敗不確認', 'SRV', "          if (!got) { m.commitUnknown = false; throw e; }", "          throw e;", 'R1');
  await mutate('重送不冪等', 'SRV', "          if (_rqReplayLive(m.doneAt, now)) return res.json(_rqHostingView(mid, code));\n", "", 'R2');
  await mutate('不記建房完成', 'SRV', "        _rqRoomDone.set(m.id, { hostUid: m.hostUid, roomCode: code, at: now });\n", "", 'R3');
  await mutate('取消不作廢結果不明的寫入', 'SRV', "          try { await _rqVoidIfCommitted(m, now, cfg); } catch (e) { /* 雙方下次排隊結算時會作廢 */ }\n          return res.json(", "          return res.json(", 'R4');
  await mutate('處理中回失效', 'SRV', "          return res.status(503).json({ ...(await _rqViewAuto(me.uid, now, body)), error: '房間確認中，請稍候', code: 'ranked-pending' });", "          return _stale(now);", 'R5');
  await mutate('前端 409 也重送', 'PAGE', "return r.code === 'network' || r.code === 'ranked-pending' || r.status >= 500;", "return r.code === 'network' || r.code === 'ranked-pending' || r.status >= 400;", 'R6');
  await mutate('等待後判準忽略代次', 'SRV', "        if (cg === _rkCfgGen && sg === _rkSeasonGen) return { cfg, season: se ? _rkSeasonLive(se, Date.now()) : se };",
    "        return { cfg, season: se ? _rkSeasonLive(se, Date.now()) : se };", 'S1');
  await mutate('輪詢不用等待後判準', 'SRV', "        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        if (!_rqFlow.live(me.uid, body)) return _rqIdle();   // ⭐v2.36 讀賽季期間取消也一樣\n        if (!_ctx) return _rqView(me.uid, cfg, Date.now());",
    "        const _ctx = { cfg, season: _se ? _rkSeasonLive(_se, Date.now()) : _se };", 'S3');
  await mutate('移除完整配對的一秒節流', 'SRV', '      if (!force && now - _rqPairAt < 1000) return;\n', '', 'M1');
  await mutate('移除建房等待後的設定重讀', 'SRV', "        const _ctx = await _rkCtxAfterWait(cfg, _cg, _se, _sg);\n        now = Date.now();\n        const cfgR",
    "        const _ctx = { cfg, season: _se ? _rkSeasonLive(_se, Date.now()) : _se };\n        now = Date.now();\n        const cfgR", 'M2');
  await mutate('不看 Email 驗證', 'SRV', "      if (id.emailVerified !== true && id.googleLinked !== true) { _rqErr(res, 403, 'ranked-email',", "      if (false) { _rqErr(res, 403, 'ranked-email',", 'E1');
  await mutate('tournIdentity 把缺席當成已驗證', 'SRV', "emailVerified: dec.email_verified === true, ...", "emailVerified: dec.email_verified !== false, ...", 'E2');
  await mutate('綁定 Google 不算', 'SRV', ' && id.googleLinked !== true) {', ') {', 'E5');
  await mutate('沒綁也算有綁', 'SRV', "dec.firebase.identities['google.com'] ?", 'dec.firebase.identities ?', 'E6');
  await mutate('戰報不比房間實例', 'SRV', "        if (room && room.createdAt != null && e.roomCreatedAt != null && room.createdAt === e.roomCreatedAt) return true;", "        return true;", 'W1');
  await mutate('戰報不認首局 id', 'SRV', "      if (e.gameId && typeof gameId === 'string' && gameId === e.gameId) return true;\n", "", 'W3');
  await mutate('戰報採信玩家端旗標', 'SRV', "if (_rkCand && typeof _rkRec === 'function' && _rkRec(doc.roomCode, _rkRoomSeen, body.matchId)) write.$set",
    "if ((body.ranked === true || _rkCand) && typeof _rkRec === 'function' && (body.ranked === true || _rkRec(doc.roomCode, _rkRoomSeen, body.matchId))) write.$set", 'W4');
  await mutate('輪詢不分有沒有狀態', 'SRV', "        if (!_rqQueue.has(me.uid) && !_rqByUid.has(me.uid)) return _rqView(me.uid, null, now);\n        const _cg = _rkCfgGen;\n        const cfg = await _rkGetConfig();",
    "        const _cg = _rkCfgGen;\n        const cfg = await _rkGetConfig();", 'Z3');
  await mutate('設定快取改回 30 秒到期', 'SRV', "if (!force && _rkCfgCache && (_rkCfgOk || now - _rkCfgAt < 30000)) return _rkCfgCache;", "if (!force && _rkCfgCache && now - _rkCfgAt < 30000) return _rkCfgCache;", 'Z3');
  await mutate('回報不等索引', 'SRV', "        if (!(await _rqEnsureIndexes()) || !(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });",
    "        if (!(await _rkRoomsEnsure())) return res.status(503).json({ rankedApi: 1, error: '結算中，請稍後再試' });", 'Z4');
}

console.log('\n' + pass + ' PASS / ' + fail + ' FAIL' + (HEAD_FAIL ? '（HEAD-FAIL 模式；紅的：' + FAILED.join(' ') + '）' : ''));
if (!HEAD_FAIL && fail) process.exit(1);
