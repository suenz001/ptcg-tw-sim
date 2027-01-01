#!/usr/bin/env node
/**
 * v6.699 守衛：積分賽 v6.698 獨立複審（sol 6.2，2026-12-07）的修正（伺服器 v1.96）
 *
 *  【F】首局鎖定與終局結算交錯：掛勾鎖定在途時回報先等它；判定時拿舊快照（期間首局剛鎖定）⇒ 接受終局的條件核對首局 id、重讀重判。
 *       兩種順序、瞬間終局、鎖定寫入成功但回應遺失、重啟；真正沒有首局證據時仍不計分。
 *  【N】同房號的新舊配對：收尾、移除待鎖定、在途回呼都核對配對 id；新房仍可鎖定首局，舊局仍可續做；戰報逐筆分類。
 *  【K】建房結果不明：停用、逾時、取消共用作廢待辦（記在行程記憶體、可重試，成功時把資料庫那一筆作廢；重啟後由結算的房間判斷兜底）；已交付開打的局不作廢；
 *       重送依原配對與房號回確認結果；已完成建房的記憶在讀取時就驗期限。
 *  【J】索引就緒：排隊、狀態頁、回報、登記、admin 賽季與衝突清單的依賴查詢都等索引建好（可暫停的建索引替身）；回報／登記用配對 id 查。
 *  【U】前端 cmHostCreate 實跑：不確定就保留原房、同房號重送；明確拒絕才收房；一般自動配對與 v6.691 逐事件相同。
 *  【Z】還原鏈逐位元回 v6.698；註冊零 DB／計時器。
 *  【D】真程式突變（含 sol 指出的三個存活突變：前端重送上限改 0、建索引不 await、狀態頁跳過賽季查詢）。
 *  HEAD-FAIL：--src-base 對 v6.698（af7d4c95）逐條紅（Rule 41）。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6699IfPresent } from './lib/revert-v6699-ranked-review2.mjs';
import { tick, loadRanked, DECK, NOW, U, ADMIN, P, base, ROOM, PAIRING, SEASON } from './lib/ranked-harness-v6698.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'af7d4c95';   // v6.698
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
let na = 0;
const NA = () => { const e = new Error('N/A'); e.__na = 1; throw e; };   // HEAD-FAIL 模式下不適用（不算紅）
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    // HEAD-FAIL 模式下不適用的條目記為 N/A（不算紅，也不算綠）；其餘照常記紅
    const isNa = !!(e && e.__na);
    if (isNa) na++;
    else { fail++; FAILED.push(name.split(' ')[0]); }
    console.log((isNa ? '  N/A  ' + name : '  FAIL ' + name + ' :: ' + (e && e.message)));
    if (!isNa && !(e instanceof assert.AssertionError) && !HEAD_FAIL && !(e && e.__rk)) throw e;
  }
};
const gate = () => { let open; const g = new Promise((r) => { open = r; }); let hit; const at = new Promise((r) => { hit = r; }); return { g, open, at, hit }; };
const reach = (p, what, ms = 1500) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new assert.AssertionError({ message: '沒有走到：' + what })), ms))]);
const L = (seed, opt) => loadRanked(SRC, seed, opt);
const LS = (seed, opt) => { const x = L(seed, opt); x.seedRooms(); return x; };
const setup = (extra = {}, opt) => LS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()], ...extra }), opt);
const report = (x, n, code = 'RK12') => x.callAs(U(n), 'POST /api/ranked/report', { roomCode: code });
const join = (x, n) => x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, '10.0.0.' + n);
const games = (x) => (x.data.rankedPlayers || []).map((p) => p.games);
const START = (over = {}, st = {}) => ({ data: { createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'playing', setupDone: [true, true], ...st } } });
const unbound = (extra = {}, opt) => setup({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], ...extra }, opt);
const setCfg = (x, on) => x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: on } });
const arrange = async (x) => {
  await join(x, 1); await join(x, 2);
  const m = [...x.api._rqMatches.values()][0];
  assert.ok(m, '沒有配到');
  for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  assert.equal(m.phase, 'create');
  x.data.rooms = [ROOM({ status: 'lobby' })];
  return m;
};
/** 寫入後才失敗、確認讀取也失敗（結果不明）。 */
const unknownCommit = (extraFault) => { let ins = true, conf = false; return { fault(n, op, f, p, u) {
  if (ins && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { ins = false; conf = true; throw new Error('ack lost'); }
  if (conf && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id) { conf = false; throw new Error('confirm down'); }
  if (extraFault) return extraFault(n, op, f, p, u);
} }; };

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【F】首局鎖定與終局結算交錯' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.698）' : ''));
await T('F1 掛勾鎖定在途（寫入前停住）時回報 ⇒ 回報先等鎖定完成，照首局計分（不是 unbound）', async () => {
  const k = gate(); let once = true;
  const x = unbound({}, { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { once = false; k.hit(); await k.g; } } });
  const ev = x.roomPut('RK12', START());
  await reach(k.at, '掛勾鎖定');
  const r = report(x, 1);
  for (let i = 0; i < 30; i++) await tick();
  k.open(); const res = await r; await ev;
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(res.body.result.blockReason, null, '鎖定途中被判成 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F2 回報讀到還沒鎖定的配對後停住、期間前端登記完成鎖定 ⇒ 接受終局的條件不成立，重讀後照首局計分', async () => {
  const k = gate(); let once = true;
  const x = unbound({}, { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const r = report(x, 1); await reach(k.at, '回報讀房間');
  const b = await x.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  assert.equal(b.code, 200, '前置：登記沒有成功 ' + JSON.stringify(b.body));
  k.open(); const res = await r;
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(res.body.result.blockReason, null, '拿舊快照寫入了 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F3 瞬間終局：第一個看到雙方完成開局的寫入已分出勝負，鎖定在途時就回報 ⇒ 計分', async () => {
  const k = gate(); let once = true;
  const x = unbound({}, { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { once = false; k.hit(); await k.g; } } });
  const ev = x.roomPut('RK12', START({}, { phase: 'game-over', winner: 0 }));
  await reach(k.at, '掛勾鎖定');
  const r = report(x, 2);
  for (let i = 0; i < 20; i++) await tick();
  k.open(); const res = await r; await ev;
  assert.equal(res.body.result.scored, true);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F4 鎖定寫入成功但回應遺失（之後的讀取失敗）＋重啟 ⇒ 新行程回報照已寫入的首局計分', async () => {
  let once = true;
  const x = unbound({}, { fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.boundBy === 'server') { once = false; throw new Error('回應遺失'); } } });
  await x.roomPut('RK12', START());
  assert.equal(x.data.rankedPairings[0].gameId, 'g1', '前置：寫入應已成功');
  const y = L(structuredClone(x.data));   // 重啟
  const res = await report(y, 1);
  assert.equal(res.body.result.scored, true);
  assert.deepEqual(games(y), [21, 21]);
});
await T('F6 前端登記的鎖定在途（讀房間時停住）時回報 ⇒ 回報先等它，照首局計分', async () => {
  const k = gate(); let once = true;
  const x = unbound({ rooms: [ROOM({ status: 'ended' })] }, { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const b = x.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  await reach(k.at, '前端登記讀房間');
  const r = report(x, 1);
  for (let i = 0; i < 30; i++) await tick();
  k.open(); const bres = await b; const res = await r;
  assert.equal(bres.code, 200, '前置：登記成功 ' + JSON.stringify(bres.body));
  assert.ok(res.body && res.body.result, '回報沒有拿到結果（v6.700 補：先斷言有結果）：' + res.code + ' ' + JSON.stringify(res.body));
  assert.equal(res.body.result.blockReason, null, '登記途中被判成 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F7 回報已用 unbound 接受終局、還沒開始記帳時，前端登記拿到同一局的證據 ⇒ 補上首局、改寫依據，照首局計分', async () => {
  const kr = gate(), kb = gate(); let onceR = true, onceB = true;
  const x = unbound({ rooms: [ROOM({ status: 'ended' })] }, { async fault(n, op, f, p, u) {
    if (onceR && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'settling') { onceR = false; kr.hit(); await kr.g; }
    if (onceB && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'client') { onceB = false; kb.hit(); await kb.g; }
  } });
  const b = x.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' });
  await reach(kb.at, '前端登記寫入前');
  // 回報這時看到的是登記的在途鎖定 ⇒ 會等；為了重現「回報先接受了 unbound」，讓回報跳過等待：把在途鎖定暫時拿掉
  const e = x.api._rkRooms.get('RK12'); const lp = e.lockP; e.lockP = null;
  const r = report(x, 1);
  await reach(kr.at, '回報接受 unbound 終局');
  assert.equal(x.data.rankedPairings[0].verdict.meta.blockReason, 'unbound', '前置：依據是 unbound');
  e.lockP = lp; kb.open(); await b;
  kr.open(); const res = await r;
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(res.body.result.blockReason, null, '依據沒有改寫：' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F8 掛勾的鎖定寫入暫時失敗、對局已經打完 ⇒ 回報用留下的開局證據自己重鎖，照首局計分（不判 unbound、不卡 5xx）', async () => {
  let once = true;
  const x = unbound({}, { fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { once = false; throw new Error('db blip'); } } });
  await x.roomPut('RK12', START({}, { phase: 'game-over', winner: 0 }));
  assert.equal(x.data.rankedPairings[0].gameId, null, '前置：鎖定失敗');
  const res = await report(x, 1);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  assert.equal(res.body.result.blockReason, null, '鎖定失敗後被判成 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F9 掛勾的鎖定失敗一次後，下一次成功寫入會重新鎖定（在途鎖定有清掉）', async () => {
  let once = true;
  const x = unbound({}, { fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { once = false; throw new Error('db blip'); } } });
  await x.roomPut('RK12', START());
  assert.equal(x.data.rankedPairings[0].gameId, null);
  await x.roomPut('RK12', START());
  assert.equal(x.data.rankedPairings[0].gameId, 'g1', '第二次寫入沒有重新鎖定');
});
const SETTLING = (meta = {}, over = {}) => PAIRING({ status: 'settling', gameId: null, seatEmails: null,
  verdict: { winnerIdx: 0, meta: { gameId: 'g1', blockReason: 'unbound', winReason: '拿完獎賞卡', finalTurn: 6, ...meta }, at: NOW }, ...over });
const EV = (gid = 'g1') => ({ gameId: gid, seatEmails: ['p1@x.com', 'p2@x.com'] });
const lockFn = (x) => { assert.equal(typeof x.api._rkLockFirstGame, 'function', '前置：抽得到鎖定函式'); return x.api._rkLockFirstGame; };
await T('F10 已標 applying（開始記帳）之後鎖定才到 ⇒ 不改寫依據、不寫首局（與記帳互斥）', async () => {
  const x = setup({ rankedPairings: [SETTLING({}, { applying: true })] });
  await lockFn(x)('pr1', 111, EV(), NOW, 'server');
  assert.equal(x.data.rankedPairings[0].gameId, null);
  assert.equal(x.data.rankedPairings[0].verdict.meta.blockReason, 'unbound');
  const g = await lockFn(x)('pr1', 111, EV(), NOW, 'server');
  assert.equal(g, null);
});
await T('F11 晚到的開局證據是別局（g2）⇒ 不改寫依據', async () => {
  const x = setup({ rankedPairings: [SETTLING()] });
  await lockFn(x)('pr1', 111, EV('g2'), NOW, 'server');
  assert.equal(x.data.rankedPairings[0].gameId, null);
  assert.equal(x.data.rankedPairings[0].verdict.meta.blockReason, 'unbound');
});
await T('F12 改寫依據時照同一判準：無回應判負而連回合數都沒有 ⇒ early-idle（不計分）；第 1 回合無回應、正常結束 ⇒ 空白（計分）', async () => {
  // Rule 40（v6.701）：補齊本來就符合開局的終局座位；仍驗證提前無回應與正常結束的差異。
  const seatEmails = EV().seatEmails;
  // Rule 40（v6.760，站長 2026-12-25 授權調整）：第 1 回合就離開也算輸；仍驗證「改寫依據」與終局判定同一份判準
  const z = setup({ rankedPairings: [SETTLING({ seatEmails, winReason: '對手無回應', finalTurn: 1 })] });
  await lockFn(z)('pr1', 111, EV(), NOW, 'server');
  assert.equal(z.data.rankedPairings[0].verdict.meta.blockReason, '');
  const x = setup({ rankedPairings: [SETTLING({ seatEmails, winReason: '對手無回應', finalTurn: null })] });
  await lockFn(x)('pr1', 111, EV(), NOW, 'server');
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(x.data.rankedPairings[0].verdict.meta.blockReason, 'early-idle');
  const y = setup({ rankedPairings: [SETTLING({ seatEmails })] });
  await lockFn(y)('pr1', 111, EV(), NOW, 'server');
  assert.equal(y.data.rankedPairings[0].verdict.meta.blockReason, '');
});
await T('F13 掛勾鎖定失敗、結算重鎖也失敗 ⇒ 回報是 5xx（可重試），配對仍在進行、沒有判 unbound', async () => {
  let n = 0;
  const x = unbound({}, { fault(nm, op, f, p, u) { if (n < 2 && nm === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.gameId) { n++; throw new Error('db down'); } } });
  await x.roomPut('RK12', START({}, { phase: 'game-over', winner: 0 }));
  const res = await report(x, 1);
  assert.ok(res.code >= 500, '重鎖失敗卻回 ' + res.code + ' ' + JSON.stringify(res.body));
  assert.equal(x.data.rankedPairings[0].status, 'playing', '重鎖失敗後配對被結案');
  assert.equal((x.data.rankedMatches || []).length, 0);
  const again = await report(x, 1);
  assert.equal(again.body.result && again.body.result.scored, true, '之後重試沒有照首局計分');
});
await T('F14 結算判定途中才開始的前端登記 ⇒ 接受終局之前回去等它，照首局計分', async () => {
  const kr = gate(), kb = gate(); let onceR = true, onceB = true;
  const x = unbound({ rooms: [ROOM({ status: 'ended' })] }, { async fault(n, op, f, p) {
    if (onceR && n === 'rooms' && op === 'findOne' && p === 'before') { onceR = false; kr.hit(); await kr.g; }
    if (!onceR && onceB && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id === 'pr1') { onceB = false; kb.hit(); await kb.g; }
  } });
  const r = report(x, 1); await reach(kr.at, '回報讀房間');
  const b = x.callAs(U(2), 'POST /api/ranked/bind', { roomCode: 'RK12' }); await reach(kb.at, '前端登記讀配對');
  kr.open();
  for (let i = 0; i < 30; i++) await tick();
  kb.open(); await b; const res = await r;
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(res.body.result.blockReason, null, '判定途中開始的登記沒有等：' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('F5 正對照：真的沒有任何首局證據 ⇒ 仍是 unbound、不計分（安全）', async () => {
  const x = unbound();
  const res = await report(x, 1);
  assert.equal(res.body.result.blockReason, 'unbound');
  assert.deepEqual(games(x), [20, 20]);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【N】同房號的新舊配對');
const OLD = () => PAIRING({ status: 'settling', verdict: { winnerIdx: 0, meta: { gameId: 'g1', blockReason: '' }, at: NOW }, gameId: 'g1' });
const NEWP = (over = {}) => PAIRING({ _id: 'new', createdAt: NOW, roomCreatedAt: 222, gameId: null, seatEmails: null, a: { email: 'p3@x.com' }, b: { email: 'p4@x.com' }, ...over });
const NEWROOM = (st = {}, seats) => ROOM({ createdAt: 222, status: 'playing', seats: seats || [{ uid: 'x3', email: 'p3@x.com' }, { uid: 'x4', email: 'p4@x.com' }] }, { id: 'g2', phase: 'playing', ...st });
await T('N1 舊局停在 settling、新配對沿用同房號在待鎖定 ⇒ 舊玩家排隊補算舊局，不動新房；新房寫入照常鎖定首局', async () => {
  const x = setup({ rankedPairings: [OLD(), NEWP()], rooms: [NEWROOM()], rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500), P(4, 1500)] });
  assert.ok(x.api._rkBindWatch.has('RK12'), '前置：新房在待鎖定');
  await join(x, 1);
  assert.equal(x.data.rankedPairings[0].status, 'done', '舊局沒有續做完');
  assert.ok(x.api._rkBindWatch.has('RK12'), '舊局收尾把新房移出了待鎖定');
  await x.roomPut('RK12', { data: { createdAt: 222, seats: [{ uid: 'x9', email: 'p3@x.com' }, { uid: 'x4', email: 'p4@x.com' }], gameState: { id: 'g2', phase: 'playing', setupDone: [true, true] } } });
  assert.equal(x.data.rankedPairings[1].gameId, 'g2', '新房（換過 UID 的合法重連）沒有鎖到首局');
});
await T('N2 舊局作廢（房間已換成新房）也只收尾舊局：新房仍待鎖定', async () => {
  const x = setup({ rankedPairings: [PAIRING({ createdAt: NOW - 600000 }), NEWP()], rooms: [NEWROOM()], rankedPlayers: [P(1, 1500), P(2, 1500)] });
  await join(x, 1);
  assert.equal(x.data.rankedPairings[0].status, 'void');
  assert.ok(x.api._rkBindWatch.has('RK12'));
  assert.ok(!x.api._rkRooms.get('RK12').doneAt, '新房被標成已結束');
});
await T('N3 舊配對的鎖定還在途時新配對接手同房號 ⇒ 舊的回呼收尾不動新房的待鎖定', async () => {
  const k = gate(); let once = true;
  const x = unbound({}, { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { once = false; k.hit(); await k.g; } } });
  const ev = x.roomPut('RK12', START());
  await reach(k.at, '舊配對的鎖定');
  const np = NEWP(); x.data.rankedPairings.push(structuredClone(np)); x.api._rkRoomsPut(np);
  k.open(); await ev;
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.ok(x.api._rkBindWatch.has('RK12'), '舊配對的鎖定回呼把新房移出了待鎖定');
});
await T('N5 舊局玩家對同房號回報（新配對已接手這個房號）⇒ 結算的是自己那一場，新房不受影響', async () => {
  const x = setup({ rankedPairings: [OLD(), NEWP()], rooms: [NEWROOM()], rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500), P(4, 1500)] });
  const r = await report(x, 1);
  assert.equal(r.code, 200, '舊局玩家回報失敗：' + JSON.stringify(r.body));
  assert.equal(r.body.result.scored, true);
  assert.equal(x.data.rankedPairings[0].status, 'done');
  assert.ok(x.api._rkBindWatch.has('RK12'), '新房被移出待鎖定');
  const r3 = await report(x, 3);
  assert.equal(r3.code, 409, '新配對的玩家回報應是「對局還沒結束」');
});
await T('N6 戰報逐筆驗期限：舊配對結束超過保留期 ⇒ 舊房實例、舊首局 id 都不再算積分賽', async () => {
  const x = setup({ rankedPairings: [PAIRING({ status: 'done', doneAt: NOW - 31 * 60 * 1000 }), NEWP()], rooms: [] });
  const isR = x.app.locals.ptcgRankedRecord;
  assert.equal(isR('RK12', { createdAt: 111 }, 'zz'), false, '過期的舊房實例仍算積分賽');
  assert.equal(isR('RK12', null, 'g1'), false, '過期的舊首局仍算積分賽');
  assert.equal(isR('RK12', { createdAt: 222 }, 'g2'), true, '正對照：新房');
});
await T('N7 同房號被重用兩次（三筆配對）⇒ 最舊那一場晚到的戰報仍認得', async () => {
  const mid = PAIRING({ _id: 'mid', createdAt: NOW - 30000, roomCreatedAt: 150, status: 'done', doneAt: NOW, gameId: 'gm', a: { email: 'p5@x.com' }, b: { email: 'p6@x.com' } });
  const x = setup({ rankedPairings: [PAIRING({ status: 'done', doneAt: NOW, createdAt: NOW - 60000 }), mid, NEWP()], rooms: [] });
  const isR = x.app.locals.ptcgRankedRecord;
  assert.equal(isR('RK12', null, 'g1'), true, '最舊那一場的首局認不得');
  assert.equal(isR('RK12', null, 'gm'), true);
});
await T('N4 戰報逐筆分類：舊局晚到的戰報、新積分賽房的戰報算積分賽；之後同房號的一般房不算', async () => {
  const x = setup({ rankedPairings: [PAIRING({ status: 'done', doneAt: NOW }), NEWP()], rooms: [] });
  const isR = x.app.locals.ptcgRankedRecord;
  assert.equal(isR('RK12', { createdAt: 222 }, 'g1'), true, '舊局晚到的戰報沒有認出來');
  assert.equal(isR('RK12', { createdAt: 222 }, 'g2'), true, '新積分賽房的戰報沒有認出來');
  assert.equal(isR('RK12', { createdAt: 333 }, 'g9'), false, '新一般房被當成積分賽');
  assert.equal(isR('RK12', null, 'g1'), true);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【K】建房結果不明的收尾、重送與期限');
await T('K1 寫入成功但回應與確認都失敗、接著停用 ⇒ 房主重送時那一筆作廢；重新啟用後對手可以排隊', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  const room = () => x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal((await room()).code, 500);
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：寫入其實成功');
  await setCfg(x, false);
  // Rule 40（v6.700，sol 6.2 複審）：停用時建房端點零 DB ⇒ 停用中不作廢；那一筆是未交付（dlv:0），重新啟用後雙方的排隊結算時作廢
  const c0 = x.calls.length;
  assert.equal((await room()).code, 409);
  assert.deepEqual(x.calls.slice(c0), [], '停用時建房端點讀寫了 DB');
  await setCfg(x, true);
  const j = await join(x, 2);
  assert.equal(j.body.state, 'searching', '對手被擋住：' + JSON.stringify(j.body));
  assert.equal(x.data.rankedPairings[0].status, 'void', '重新啟用後那一筆仍是 playing');
});
await T('K2 結果不明後建房逾時（伺服器自己取消）、房主沒再重送 ⇒ 對手排隊時照作廢待辦處理，可以排', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 500);
  // Rule 40（v6.701）：跨過原房確認寬限再驗證輪詢零配對讀寫與自行作廢。
  x.api._rqSweep(m.deadline + 30_001);
  // Rule 40（v6.700，sol 6.2 複審）：輪詢不做任何作廢待辦（不替別場讀寫 DB）；對手照常回到搜尋，那一筆在雙方自己的排隊結算時作廢
  const c0 = x.calls.length;
  const p = await x.callAs(U(2), 'POST /api/ranked-match/poll', {});
  assert.equal(p.body.state, 'searching');
  assert.ok(!x.calls.slice(c0).some((c) => c.startsWith('rankedPairings.')), '輪詢讀寫了配對：' + x.calls.slice(c0).join(','));
  // 房主之後再排隊也不會被擋
  const j = await join(x, 1);
  assert.ok(['searching', 'found'].includes(j.body.state), '房主被擋住：' + JSON.stringify(j.body));
  assert.equal(x.data.rankedPairings[0].status, 'void', '逾時取消後那一筆仍是 playing');
});
await T('K2b 同上但沒有人輪詢、房主直接再排隊 ⇒ 結算照作廢待辦處理那一筆，不擋人', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 500);
  // Rule 40（v6.701）：讓已開始驗證的原房也跨過既有寬限。
  x.api._rqSweep(m.deadline + 30_001);
  const j = await join(x, 1);
  assert.ok(['searching', 'found'].includes(j.body.state), '房主被擋住：' + JSON.stringify(j.body));
  assert.equal(x.data.rankedPairings[0].status, 'void');
});
await T('K3 作廢本身失敗一次 ⇒ 留在待辦，下一次積分賽請求再試成功', async () => {
  let failOnce = true;
  const x = L(base(), unknownCommit((n, op, f, p, u) => { if (failOnce && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.voidReason === 'cancelled') { failOnce = false; throw new Error('db down'); } }));
  const m = await arrange(x);
  await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  await x.callAs(U(2), 'POST /api/ranked-match/leave', {});
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：第一次作廢失敗');
  const j = await join(x, 2);
  assert.equal(x.data.rankedPairings[0].status, 'void', '作廢失敗後沒有再試');
  assert.ok(['searching', 'found'].includes(j.body.state), '被擋住：' + JSON.stringify(j.body));
});
await T('K7 作廢待辦處理時那一筆還在寫入中（讀不到）⇒ 不移出待辦；寫入後回應遺失、確認也失敗 ⇒ 之後的輪詢仍會作廢它', async () => {
  const k = gate(); let pause = true, ackLost = false, confirmFail = false;
  const x = L(base(), { async fault(n, op, f, p) {
    if (pause && n === 'rankedPairings' && op === 'insertOne' && p === 'before') { pause = false; k.hit(); await k.g; }
    if (ackLost && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { ackLost = false; confirmFail = true; throw new Error('ack lost'); }
    if (confirmFail && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id) { confirmFail = false; throw new Error('confirm down'); }
  } });
  const m = await arrange(x);
  const r = x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  await reach(k.at, '寫入正式配對');
  await x.callAs(U(2), 'POST /api/ranked-match/leave', {});   // 取消 ⇒ 待辦處理時讀不到（寫入還在途）
  ackLost = true; k.open();
  const res = await r;
  assert.equal(res.code, 500, '前置：寫入後回應遺失、確認失敗');
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：資料庫其實寫進去了');
  await x.callAs(U(1), 'POST /api/ranked-match/poll', {});
  await join(x, 2);
  assert.equal(x.data.rankedPairings[0].status, 'void', '待辦在寫入途中被移出，那一筆永遠是 playing');
});
await T('K8 同一個人有兩筆未交付的配對（不同房號）⇒ 一次排隊就把兩筆都作廢（不必等下一次請求）', async () => {
  // Rule 40（v6.700）：v1.96 的記憶體作廢待辦（_rqFlushVoids 補跑一輪）已移除；意圖改由持久化的 dlv:0 與排隊結算達成
  const x = L(base({ rankedPairings: [PAIRING({ _id: 'A', gameId: null, seatEmails: null, dlv: 0 }), PAIRING({ _id: 'B', roomCode: 'RK13', gameId: null, seatEmails: null, dlv: 0 })] }));
  x.seedRooms();
  const j = await join(x, 1);
  assert.equal(x.data.rankedPairings[0].status, 'void');
  assert.equal(x.data.rankedPairings[1].status, 'void', '第二筆沒有在這次排隊處理到');
  assert.equal(j.body.state, 'searching', JSON.stringify(j.body));
});
await T('K4 正對照：已交付（建房成功）而開打的局，房主取消排隊或停用都不作廢', async () => {
  const x = L(base());
  const m = await arrange(x);
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).code, 200);
  x.data.rooms = [ROOM({ status: 'playing' }, { phase: 'playing', winner: null })];
  await x.callAs(U(1), 'POST /api/ranked-match/leave', {});
  await setCfg(x, false); await setCfg(x, true);
  const j = await join(x, 2);
  assert.equal(x.data.rankedPairings[0].status, 'playing', '已交付開打的局被作廢');
  assert.equal(j.body.code, 'ranked-busy');
});
await T('K5 建房已完成、玩家之後又開始排隊（目前的配對索引已換掉）⇒ 同房號重送仍回這場的確認（hosting＋房號）', async () => {
  const x = L(base());
  const m = await arrange(x);
  await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  await join(x, 1);
  const r = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(r.code, 200); assert.equal(r.body.state, 'hosting'); assert.equal(r.body.roomCode, 'RK12');
});
await T('K6 已完成建房的記憶：期限內同房號成功；過期或不同房號一律拒絕（讀取時就驗期限）', async () => {
  const x = L(base());
  const m = await arrange(x);
  await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  x.api._rqMatches.delete(m.id);
  const rd = x.api._rqRoomDone.get(m.id);
  rd.at = Date.now() - 9 * 60 * 1000;
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' })).body.state, 'hosting', '期限內應成功');
  assert.equal((await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK99' })).code, 409);
  rd.at = Date.now() - 11 * 60 * 1000;
  const late = await x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: 'RK12' });
  assert.equal(late.code, 409, '過期仍回 ' + late.body.state);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【J】依賴查詢等索引建好（可暫停的建索引替身）');
const DEP = /^(rankedSeasons|rankedPairings|rankedPlayers|rankedMatches)\.(find|findOne|insertOne|updateOne)$/;
const gatedRun = async (seed, call, expectAfter) => {
  const k = gate();
  const x = L(seed, { indexGate: k.g });
  x.seedRooms();
  const pr = call(x);
  for (let i = 0; i < 30; i++) await tick();
  const before = x.calls.filter((c) => DEP.test(c));
  assert.ok(x.calls.some((c) => c.endsWith('.createIndex')), '沒有建索引');
  k.open(); const r = await pr;
  const after = x.calls.filter((c) => DEP.test(c));
  return { before, after, r, x };
};
await T('J1 排隊：索引建好之前不讀賽季、配對、玩家；建好之後真的去讀', async () => {
  const { before, after, r } = await gatedRun(base(), (x) => join(x, 1));
  assert.deepEqual(before, [], '索引還沒好就查了：' + before.join(','));
  assert.ok(after.includes('rankedSeasons.findOne') && after.includes('rankedPlayers.findOne'), '索引好了之後沒有查');
  assert.equal(r.body.state, 'searching');
});
await T('J2 狀態頁：索引建好之前不讀賽季；建好之後讀到賽季與自己的分數', async () => {
  const { before, after, r } = await gatedRun(base({ rankedPlayers: [P(1, 1600)] }), (x) => x.callAs(U(1), 'GET /api/ranked/status', {}));
  assert.deepEqual(before, [], '索引還沒好就查了：' + before.join(','));
  assert.ok(after.includes('rankedSeasons.findOne'), '索引好了之後沒有讀賽季');
  assert.equal(r.body.season && r.body.season.id, 's1');
  assert.equal(r.body.me && r.body.me.rating, 1600);
});
await T('J3 回報與登記：索引建好之前不查配對；建好之後用配對 id 查（主鍵）', async () => {
  for (const [key, seed] of [['POST /api/ranked/report', base({ rankedPairings: [PAIRING()], rooms: [ROOM()], rankedPlayers: [P(1, 1500), P(2, 1500)] })],
    ['POST /api/ranked/bind', base({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], rooms: [ROOM({ status: 'playing' }, { phase: 'playing' })] })]]) {
    const filters = [];
    const k = gate();
    const x = L(seed, { indexGate: k.g, fault(n, op, f) { if (n === 'rankedPairings' && op === 'findOne') filters.push(f); } });
    x.seedRooms();
    const pr = x.callAs(U(1), key, { roomCode: 'RK12' });
    for (let i = 0; i < 30; i++) await tick();
    assert.deepEqual(x.calls.filter((c) => DEP.test(c)), [], key + ' 索引還沒好就查了');
    k.open(); const r = await pr;
    assert.equal(r.code, 200, key + '：' + JSON.stringify(r.body));
    assert.ok(filters.length && filters[0]._id === 'pr1' && !('roomCode' in filters[0]), key + ' 沒有用配對 id 查：' + JSON.stringify(filters[0]));
  }
});
await T('J4 admin 賽季清單、建賽季的重疊檢查、衝突清單：都先等索引', async () => {
  for (const [key, body] of [['GET /api/admin/ranked/seasons', {}], ['POST /api/admin/ranked/seasons', { action: 'create', name: '第二季', startAt: NOW + 86400000 * 40, endAt: NOW + 86400000 * 70 }], ['GET /api/admin/ranked/conflicts', {}]]) {
    // Rule 40（v6.709）：建新賽季要求上一季已結算（站長裁定 2026-12-09）⇒ 建季這一條讓上一季標成已結算；原意（先等索引才查）不變
    const seed = key === 'POST /api/admin/ranked/seasons' ? base({ rankedSeasons: [{ ...SEASON, settled: true }] }) : base();
    const { before, r } = await gatedRun(seed, (x) => x.callAs(ADMIN, key, body));
    assert.deepEqual(before, [], key + ' 索引還沒好就查了：' + before.join(','));
    assert.equal(r.code, 200, key);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【U】前端 cmHostCreate 實跑');
function getFn(s, n) {
  const i = s.search(new RegExp('(?:async )?function ' + n + '\\('));
  const j = s.indexOf('\n  }\n', i);
  if (i < 0 || j < i) { const e = new Error('找不到 ' + n); e.__rk = 1; throw e; }
  return s.slice(i, j + 5);
}
function hostHarness(src, kind, replies, fallback, onReport) {
  const names = src.includes('function cmReportUncertain(') ? ['cmHostCreate', 'cmReportUncertain'] : ['cmHostCreate'];
  const triesLine = (src.match(/\n {2}const CM_RANKED_REPORT_TRIES = \d+;/) || [''])[0] + (src.match(/\n {2}const CM_RANKED_CONFIRM_MS = [\d *]+;/) || [''])[0]
    + (src.match(/\n {2}const CM_RANKED_CONFIRMING = '[^']*';/) || [''])[0];   // Rule 40（v6.700）：次數上限改成絕對期限 CM_RANKED_CONFIRM_MS
  const code = transformSync(triesLine + '\n' + names.map((n) => getFn(src, n)).join('\n') + '\nreturnApi({ cmHostCreate, bump: () => { cmGen++; }, err: () => cmError });', { loader: 'ts' }).code;
  const init = "let __now=1000000;const Date={now:()=>__now};let cmRankedConfirm=null,cmFlow;\n"   // Rule 40（v6.700）：假時鐘（等待會推進時間）
    // Rule 40：原情境為普通配對，沒有跨頁交接快照，仍須實跑原本的進房與取消判準。
    + "let rkHandoffDeck=null,cmGen=1,cmKind=options.kind,cmEntering=false,myOldRooms=[],myName='Player',cmReqSeq=0,cmAppliedSeq=0,cmView=null,cmError='',roomCode='',rkRoomCode='',rkResultText='',rkResultGameId='',amIHost=false,onlineStep='',cmHostWaitTimer=null,roomData=null,onlineError='';\n"
    + "const events=[],rec=(k)=>(...a)=>{events.push([k,...a]);return Promise.resolve();};\n"
    + "const createRoom=(...a)=>{events.push(['createRoom']);return Promise.resolve('RK12');};\n"
    + "const casualMatchRoomName=(a,b)=>a+' vs '+b;\n"
    + "const casualMatchReportRoom=async (id,c,k)=>{events.push(['reportRoom',c]); if (options.onReport) options.onReport(events.filter((e)=>e[0]==='reportRoom').length, api); return options.replies.length ? options.replies.shift() : options.fallback;};\n"
    + "const leaveRoom=rec('leaveRoom'),cmStop=rec('cmStop'),cmApply=rec('cmApply'),cmSchedule=rec('cmSchedule'),releaseOldLobbyRooms=rec('release'),cmShowRoomOverlay=rec('overlay'),startRoomSubscription=rec('sub'),setIdleTimeout=rec('idle'),rankedIdleMinutes=()=>3,cmSeatReady=rec('ready'),leaveOnlineGame=rec('leaveGame'),_readLastIdle=()=>180;\n"
    + "const setTimeout=(f,t)=>{events.push(['delay',t]); if (t!==45000) { __now+=t; f(); } return 1;};\n"
    + "let api; const returnApi=(a)=>{api=a; result.api=a; result.events=events;};\n";
  const result = {};
  new Function('options', 'result', init + code)({ kind, replies: replies.slice(), fallback, onReport }, result);
  return result;
}
const OKV = { ok: true, view: { state: 'hosting', roomCode: 'RK12' } };
const NET = { ok: false, code: 'network', status: 0, message: 'x' };
const STALE = { ok: false, code: 'casual-match-stale', status: 409, message: 'x' };
const pick = (ev) => ev.filter((e) => ['reportRoom', 'leaveRoom', 'delay', 'cmSchedule', 'cmStop'].includes(e[0])).map((e) => e.join(':'));
await T('U1 積分賽：不確定（網路）兩次後成功 ⇒ 同房號重送三次、不收房', async () => {
  const h = hostHarness(PAGE_SRC, 'ranked', [NET, NET, OKV], NET);
  await h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  const ev = pick(h.events);
  assert.equal(ev.filter((e) => e === 'reportRoom:RK12').length, 3, JSON.stringify(ev));
  assert.ok(!ev.some((e) => e.startsWith('leaveRoom')), '成功前收掉了房間：' + JSON.stringify(ev));
  assert.equal(h.api.err(), '', '確認成功後「正在確認」的提示沒拿掉');
});
await T('U2 積分賽：明確拒絕（409）⇒ 不重送，馬上收房', async () => {
  const h = hostHarness(PAGE_SRC, 'ranked', [STALE], STALE);
  await h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  const ev = pick(h.events);
  assert.deepEqual(ev.slice(0, 2), ['reportRoom:RK12', 'leaveRoom:RK12']);
});
await T('U3 積分賽：不確定超過建房期限（15 次）才成功 ⇒ 仍保留原房、拿到確定答案才決定', async () => {
  const h = hostHarness(PAGE_SRC, 'ranked', Array(15).fill(NET).concat([OKV]), NET);
  await h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  const ev = pick(h.events);
  assert.equal(ev.filter((e) => e === 'reportRoom:RK12').length, 16, '重送次數 ' + ev.filter((e) => e.startsWith('reportRoom')).length);
  assert.ok(!ev.some((e) => e.startsWith('leaveRoom')), '確定答案前收掉了房間');
});
await T('U4 積分賽：一直不確定 ⇒ 重送到上限（約 9 分鐘，比伺服器的 10 分鐘記憶短）才收房', async () => {
  const h = hostHarness(PAGE_SRC, 'ranked', [], NET);
  await h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  const ev = pick(h.events);
  const delays = ev.filter((e) => e.startsWith('delay:')).map((e) => Number(e.split(':')[1])).filter((t) => t !== 45000);
  const total = delays.reduce((a, b) => a + b, 0);
  assert.ok(total >= 8.5 * 60 * 1000 && total <= 9.5 * 60 * 1000, '重送總時間 ' + total);
  assert.equal(ev[ev.length - 1 - ev.slice().reverse().findIndex((e) => e.startsWith('leaveRoom'))].startsWith('leaveRoom'), true);
  assert.ok(ev.indexOf('leaveRoom:RK12') > ev.lastIndexOf('reportRoom:RK12'), '還在重送就收房了');
});
await T('U5 積分賽：重送途中玩家離開（世代號變了）⇒ 停止重送並收房', async () => {
  const h = hostHarness(PAGE_SRC, 'ranked', [], NET, (n, a) => { if (n === 3) a.bump(); });
  await h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  const ev = pick(h.events);
  assert.equal(ev.filter((e) => e.startsWith('reportRoom')).length, 3);
  assert.ok(ev.includes('leaveRoom:RK12'));
  assert.equal(h.api.err(), '', '離開後「正在確認」的提示還留著');
});
await T('U6 一般自動配對：成功、失效、網路三種回應的事件與 v6.691 完全相同', async () => {
  if (HEAD_FAIL) NA();
  if (!hasBaseCommit(ROOT, V691_SHA)) { shallowSkip('U6', V691_SHA); return; }
  const old = normEol(readBaseBlob(ROOT, V691_SHA, PAGE).out);
  for (const fb of [OKV, STALE, NET]) {
    const a = hostHarness(old, 'casual', [], fb), b = hostHarness(PAGE_SRC, 'casual', [], fb);
    await a.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1); await b.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
    assert.deepEqual(b.events, a.events, '一般自動配對 ' + (fb.code || 'ok') + ' 與 v6.691 不同');
  }
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Z】還原與註冊');
await T('Z1 剝掉本版後，伺服器與前端逐位元等於 v6.698', () => {
  if (HEAD_FAIL) NA();
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('Z1', BASE_SHA); return; }
  for (const p of [SRV, PAGE]) {
    const b = readBaseBlob(ROOT, BASE_SHA, p); assert.ok(b.ok);
    const cur = read(p);
    assert.notEqual(cur, normEol(b.out), p + ' 本版沒有改動？');
    assert.equal(revertV6699IfPresent(p, cur), normEol(b.out), p + ' 還原後和 v6.698 不同');
  }
});
await T('Z2 註冊零 DB、零計時器；停用時直接呼叫輪詢／接受／取消／建房零 DB', async () => {
  const x = L({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: [] } }] });
  assert.deepEqual(x.calls, []); assert.deepEqual(x.timers, []);
  for (const path of ['/api/ranked-match/poll', '/api/ranked-match/accept', '/api/ranked-match/leave', '/api/ranked-match/room']) {
    const c0 = x.calls.length;
    await x.callAs(U(1), 'POST ' + path, { roomCode: 'RK12', matchId: 'rqx' });
    assert.deepEqual(x.calls.slice(c0), [], path);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
const ORIG = SRC, ORIG_PAGE = PAGE_SRC;
if (!HEAD_FAIL) {
  console.log('\n【D】真程式突變（每個都要紅在預期那一條）');
  const mutate = async (name, file, from, to, expect, from2, to2) => {
    await T('D ' + name + '（→' + expect + '）', async () => {
      let src = file === 'PAGE' ? ORIG_PAGE : ORIG;
      assert.equal(src.split(from).length, 2, '突變錨點不唯一或沒命中：' + name);
      src = src.replace(from, () => to);
      if (from2) { assert.equal(src.split(from2).length, 2, '第二個突變錨點不唯一或沒命中：' + name); src = src.replace(from2, () => to2); }
      if (file === 'PAGE') PAGE_SRC = src; else SRC = src;
      try {
        let red = false;
        try { await TESTS[expect](); } catch (e) { if (e instanceof assert.AssertionError) red = true; else throw e; }
        assert.ok(red, '突變存活：' + name);
      } finally { SRC = ORIG; PAGE_SRC = ORIG_PAGE; }
    });
  };
  // Rule 40（v6.700）：掛勾在途的鎖定改由「結算直接用手上的開局證據鎖定」處理（不必等在途工作）⇒ F1 的突變改成拿掉這一步；
  //   「等前端登記在途的鎖定」另以 F6 守住
  await mutate('結算不用手上的開局證據', 'SRV', "      if (e.pend && e.pend.length) { await _rkUsePend(e, 'server-retry'); return { waited }; }\n", "", 'F1');
  await mutate('結算不等前端登記在途的鎖定', 'SRV', "      if (e.lockP && e.lockP !== waited) { const w = e.lockP; await w; return { waited: w }; }\n", "", 'F6');
  await mutate('前端登記不掛在途鎖定', 'SRV', "        if (_be && !_be.lockP) { const _gp = new Promise((r) => { _release = r; }); _be.lockP = _gp;", "        if (false) { const _gp = new Promise((r) => { _release = r; }); _be.lockP = _gp;", 'F6');
  await mutate('鎖定不補 unbound 依據', 'SRV', "      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm", "      if (false && cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm", 'F7');
  await mutate('記帳前不重讀依據', 'SRV', "            p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id });\n            continue;\n          }\n          const v = p.verdict;", "            p = { ...p, applying: true };\n            continue;\n          }\n          const v = p.verdict;", 'F7');
  await mutate('鎖定失敗不留證據', 'SRV', "      const job = _rkUsePend(e, 'server').catch((err) => { console.warn", "      const job = _rkUsePend(e, 'server').catch((err) => { if (e.pend) e.pend.length = 0; console.warn", 'F8');
  await mutate('結算不用留下的證據重鎖', 'SRV', "      if (e.pend && e.pend.length) { await _rkUsePend(e, 'server-retry'); return { waited }; }\n", "", 'F8');
  await mutate('在途鎖定不清掉', 'SRV', "      return job.then(() => { if (e.drainP === job) e.drainP = null; });", "      return job;", 'F9');
  await mutate('回報只看目前那一筆', 'SRV', "      for (let e = _rkRooms.get(code); e; e = e.prev) if (e.a === email || e.b === email) return e;", "      { const e = _rkRooms.get(code); if (e && (e.a === email || e.b === email)) return e; }", 'N5');
  await mutate('戰報不逐筆驗期限', 'SRV', "        if (!_rkEntryLive(e, t)) continue;\n        if (e.gameId", "        if (e.gameId", 'N6');
  await mutate('名單只留 2 筆', 'SRV', "        let n = 0; for (let x = e; x; x = x.prev) if (++n >= 3) { x.prev = null; break; }", "        let n = 0; for (let x = e; x; x = x.prev) if (++n >= 2) { x.prev = null; break; }", 'N7');
  await mutate('改寫不看是否已記帳（兩層都拿掉）', 'SRV', "      if (cur && cur.status === 'settling' && !cur.gameId && cur.applying !== true && vm",
    "      if (cur && cur.status === 'settling' && !cur.gameId && vm", 'F10', "        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, applying: { $ne: true }, ", "        await db.collection(RK_PAIR_COLL).updateOne({ _id: pid, status: 'settling', gameId: null, ");
  await mutate('改寫不核對局號（兩層都拿掉）', 'SRV', " && vm.blockReason === 'unbound' && vm.gameId === ev.gameId) {", " && vm.blockReason === 'unbound') {", 'F11', "'verdict.meta.blockReason': 'unbound', 'verdict.meta.gameId': ev.gameId },", "'verdict.meta.blockReason': 'unbound' },");
  // Rule 40（v6.701）：定位到實際寫入的判準，仍用相同 F12 行為斷言抓住誤計分。
  await mutate('改寫後一律計分', 'SRV', "'verdict.meta.blockReason': blockReason } });", "'verdict.meta.blockReason': '' } });", 'F12');
  await mutate('重鎖失敗吞掉', 'SRV', "      if (e.pend && e.pend.length) { await _rkUsePend(e, 'server-retry'); return { waited }; }", "      if (e.pend && e.pend.length) { try { await _rkUsePend(e, 'server-retry'); } catch (er) { e.pend.length = 0; } return { waited }; }", 'F13');
  await mutate('判定後不回去等新鎖定', 'SRV', "          else if (!p.gameId && le && ((le.lockP && le.lockP !== waited) || (le.pend && le.pend.length))) continue;   // ⭐v1.96 判定途中有新的鎖定或開局證據 ⇒ 先回去處理\n", "", 'F14');
  await mutate('排隊只處理第一筆未交付的配對', 'SRV', "        for (const ap of act) {\n          const bo = _rqSettleBackoff.get(ap._id);", "        for (const ap of act.slice(0, 1)) {\n          const bo = _rqSettleBackoff.get(ap._id);", 'K8');
  await mutate('結算不作廢未交付的配對', 'SRV', "        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", "        if (false) {", 'K7');
  await mutate('接受終局不核對首局', 'SRV', "updateOne({ _id: p._id, status: 'playing', gameId: p.gameId || null }, { $set: { status: 'settling', verdict } });",
    "updateOne({ _id: p._id, status: 'playing' }, { $set: { status: 'settling', verdict } });", 'F2');
  await mutate('掛勾不登記開局證據', 'SRV', "      if (e.pend.length < 4 && !e.pend.some((x) => x.ev.gameId === ev.gameId && x.ca === ca)) e.pend.push({ ev, ca, code, by: 'server' });\n", "", 'F3');
  await mutate('收尾不核對配對 id', 'SRV', "      if (e && e === cur) _rkBindWatch.delete(code);", "      _rkBindWatch.delete(code);", 'N1');
  await mutate('作廢收尾不核對配對 id', 'SRV', "      _rkRoomsDone(p.roomCode, nowMs, p._id);\n      { const _ve", "      { const _e = _rkRooms.get(p.roomCode); if (_e) _e.doneAt = nowMs; _rkBindWatch.delete(p.roomCode); }\n      { const _ve", 'N2');
  await mutate('鎖定回呼不核對配對 id', 'SRV', "    function _rkWatchDrop(code, pid) {\n      const cur = _rkRooms.get(code);\n      if (cur && cur.pid === pid) _rkBindWatch.delete(code);",
    "    function _rkWatchDrop(code, pid) {\n      const cur = _rkRooms.get(code);\n      _rkBindWatch.delete(code);", 'N3');
  await mutate('戰報只看目前那一筆', 'SRV', "      for (let e = _rkRooms.get(code); e; e = e.prev) {\n        if (!_rkEntryLive(e, t)) continue;",
    "      for (let e = _rkRooms.get(code); e; e = null) {\n        if (!_rkEntryLive(e, t)) continue;", 'N4');
  await mutate('建房寫入不帶未交付標記', 'SRV', "status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0,", "status: 'playing', createdAt: now, gameId: null, seatEmails: null,", 'K1');
  await mutate('結算不處理未交付的配對', 'SRV', "        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", "        if (false) {", 'K2b');
  // 審查（v6.700）：K3 原本與 K1 同一個突變 ⇒ 改成 K3 專屬：取消時作廢失敗後，結算只在記憶體已沒有那場配對時才補作廢（記憶體仍有取消紀錄 ⇒ 不再試）
  await mutate('作廢失敗就不再處理', 'SRV', "        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", "        if (p.dlv === 0 && !_rqMatches.has(p._id)) {", 'K3');
  await mutate('已完成的重送依目前的配對索引回應', 'SRV', "          if (_rqReplayLive(m.doneAt, now)) return res.json(_rqHostingView(mid, code));",
    "          if (_rqReplayLive(m.doneAt, now)) return res.json(_rqView(me.uid, await _rkGetConfig(), now));", 'K5');
  await mutate('完成記憶不驗期限', 'SRV', "          if (d && !_rqReplayLive(d.at, now)) _rqRoomDone.delete(mid);\n          else if (d", "          if (d", 'K6');
  await mutate('排隊先讀賽季再建索引', 'SRV', "        if (!(await _rqEnsureIndexes())) return _rqErr(res, 503, 'ranked-not-ready', '積分賽尚未就緒，請稍後再試');\n        const _sg = _rkSeasonGen, _cg = _cg0;",
    "        const _sg = _rkSeasonGen, _cg = _cg0;", 'J1');
  await mutate('狀態頁建索引不 await', 'SRV', "        if (!(await _rqEnsureIndexes(RK_IDX_RETRY_MS))) return res.status(503).json({ rankedApi: 1, error: '積分賽尚未就緒，請稍後再試' });\n        const season = await _rkSeasonForPages(now);",
    "        void _rqEnsureIndexes();\n        const season = await _rkSeasonForPages(now);", 'J2');
  await mutate('狀態頁跳過賽季查詢', 'SRV', "        const season = await _rkSeasonForPages(now);   // ⭐v1.93 走快取（30 秒＋合併），不再每次讀 DB", "        const season = null;", 'J2');
  await mutate('回報改回依房號查', 'SRV', "        const pairing = _re ? await db.collection(RK_PAIR_COLL).findOne({ _id: _re.pid })", "        const pairing = false ? null", 'J3');
  await mutate('admin 衝突清單不等索引', 'SRV', "        if (!(await _rqEnsureIndexes())) return res.status(503).json({ rankedApi: 1, error: '積分賽索引尚未就緒，請稍後再試' });   // ⭐v1.96 走 rankedMatches.status 索引\n", "", 'J4');
  await mutate('前端確認期限改 0', 'PAGE', "  const CM_RANKED_CONFIRM_MS = 9 * 60 * 1000;", "  const CM_RANKED_CONFIRM_MS = 0;", 'U1');
  await mutate('前端確認期限改回約 36 秒', 'PAGE', "  const CM_RANKED_CONFIRM_MS = 9 * 60 * 1000;", "  const CM_RANKED_CONFIRM_MS = 36 * 1000;", 'U3');
  await mutate('前端確認期限超過伺服器記憶', 'PAGE', "  const CM_RANKED_CONFIRM_MS = 9 * 60 * 1000;", "  const CM_RANKED_CONFIRM_MS = 11 * 60 * 1000;", 'U4');
  await mutate('前端成功後不清提示', 'PAGE', "      if (cmError === CM_RANKED_CONFIRMING && (r.ok || gen !== cmGen)) cmError = '';", "", 'U1');
  await mutate('前端離開後不清提示', 'PAGE', "(r.ok || gen !== cmGen)) cmError = '';", "r.ok) cmError = '';", 'U5');
  await mutate('前端換房號重送', 'PAGE', "          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, _by - Date.now(), cmFlow);", "          r = await casualMatchReportRoom(v.matchId ?? '', code + 'X', cmKind, _by - Date.now(), cmFlow);", 'U1');
  await mutate('前端 409 也重送', 'PAGE', "return r.code === 'network' || r.code === 'ranked-pending' || r.status >= 500;", "return r.code === 'network' || r.code === 'ranked-pending' || r.status >= 400;", 'U2');
  await mutate('前端離開後還繼續重送', 'PAGE', "          if (gen !== cmGen || Date.now() >= _by) break;\n          await new Promise",
    "          if (Date.now() >= _by) break;\n          await new Promise", 'U5', "          if (gen !== cmGen || Date.now() >= _by) break;   // 等待期間離開或到期 ⇒ 不再送\n", "          if (Date.now() >= _by) break;\n");
  await mutate('輪詢替別場配對讀 DB', 'SRV', "        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n        const now = Date.now();", "        const now = Date.now();\n        await db.collection(RK_PAIR_COLL).findOne({ status: 'playing' });", 'K2');
}

console.log('\n' + pass + ' PASS / ' + fail + ' FAIL' + (na ? ' / ' + na + ' N/A' : '') + (HEAD_FAIL ? '（HEAD-FAIL 模式；紅的：' + FAILED.join(' ') + '）' : ''));
if (!HEAD_FAIL && fail) process.exit(1);
