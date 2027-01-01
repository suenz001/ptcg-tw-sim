#!/usr/bin/env node
/**
 * v6.700 守衛：積分賽 v6.699 獨立複審（sol 6.2，2026-12-07）的修正（伺服器 v1.97）
 *
 *  【P】P1 首局證據：成功寫入的開局證據在寫入當下就記在配對上（e.pend），不因前端登記的鎖定在途而丟掉；
 *       結算、前端登記、掛勾共用 _rkUsePend；記帳（applying）前先用手上的證據（_rkFirstGameGate）。兩種交錯都只計分一次；
 *       沒有證據、不同房間實例、不同局號仍安全拒絕計分。
 *  【V】P2-1 未交付的配對持久化：建房寫入帶 dlv:0，交付前條件寫入改 1；沒交付、行程裡也沒有建房流程能交付它（取消、清掃、重啟）
 *       ⇒ 雙方自己的排隊／回報結算以 { dlv: 0 } 條件作廢。已交付（dlv:1）與舊資料（沒有 dlv）一律不動。
 *  【Q】P2-2 停用與無關玩家零 DB：輪詢不做作廢待辦；停用時（曾啟用後也一樣）輪詢／接受／取消／建房零 DB；
 *       排隊結算逐筆、失敗退避、不擋其他筆；沒有全站計時器。
 *  【E】P2-4 絕對期限：已交付的成功回放（主名單與備援快取）、驗證中的重送、等待後提交都用同一個期限，不等掃除。
 *  【R】P2-5 晚到的回報：新版前端附上對局 id，伺服器找回原配對並核對參與者；舊版前端照舊。
 *  【U】P2-3＋P3 前端：遮罩、每次請求（含耗時）、重送都以同一個絕對期限為準；60 秒遮罩不收掉期限內的原房；
 *       等待期間離開 ⇒ 不再送舊請求（sol 指出 v6699 U5 抓不到的突變）；一般自動配對 60 秒照舊、事件與 v6.691 相同。
 *  【Z】還原鏈逐位元回 v6.699；註冊零 DB／計時器。
 *  【D】真程式突變（每個都要紅在預期那一條）。HEAD-FAIL：--src-base 對 v6.699（5e04b413）逐條紅（Rule 41）。
 */
import { revertV6753IfPresent } from './lib/revert-v6753-sol-review.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6700IfPresent } from './lib/revert-v6700-ranked-review3.mjs';
import { tick, loadRanked, DECK, NOW, U, ADMIN, P, base, ROOM, PAIRING } from './lib/ranked-harness-v6698.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '5e04b413';   // v6.699
const V691_SHA = '34fafa7c';   // v6.691（一般自動配對的對照）
const SRV = 'oracle-admin/server_admin_patch.js';
const PAGE = 'src/routes/game/+page.svelte';
const MAPI = 'src/lib/casual-match/match-api.ts';
const RAPI = 'src/lib/ranked/ranked-api.ts';
const HEAD_FAIL = process.argv.includes('--src-base');
const read = (p) => {
  if (HEAD_FAIL) { const b = readBaseBlob(ROOT, BASE_SHA, p); return b.ok ? normEol(b.out) : ''; }
  try { return normEol(readFileSync(pjoin(ROOT, p), 'utf8')); } catch { return ''; }
};
// Rule 40（v6.701，Claude 審查）：本守衛的行為測試與突變一律跑「現行」伺服器（不先還原成 v6.700，否則 95 條都不再守正式程式）；
//   只有受 v6.701 合法改動影響的 V8b（時間點）與兩個突變錨點跟著調整。
let SRC = read(SRV), PAGE_SRC = read(PAGE), MAPI_SRC = read(MAPI), RAPI_SRC = read(RAPI);

let pass = 0, fail = 0, na = 0;
const TESTS = {};
const FAILED = [];
const NA = () => { const e = new Error('N/A'); e.__na = 1; throw e; };   // HEAD-FAIL 模式下不適用（不算紅）
const T = async (name, fn) => {
  TESTS[name.split(' ')[0]] = fn;
  try { await fn(); pass++; console.log('  PASS ' + name); }
  catch (e) {
    const isNa = !!(e && e.__na);
    if (isNa) na++;
    else { fail++; FAILED.push(name.split(' ')[0]); }
    console.log(isNa ? '  N/A  ' + name : '  FAIL ' + name + ' :: ' + (e && e.message));
    if (!isNa && !(e instanceof assert.AssertionError) && !HEAD_FAIL && !(e && e.__rk)) throw e;
  }
};
const gate = () => { let open; const g = new Promise((r) => { open = r; }); let hit; const at = new Promise((r) => { hit = r; }); return { g, open, at, hit }; };
const reach = (p, what, ms = 1500) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new assert.AssertionError({ message: '沒有走到：' + what })), ms))]);
const L = (seed, opt) => loadRanked(SRC, seed, opt);
const LS = (seed, opt) => { const x = L(seed, opt); x.seedRooms(); return x; };
const setup = (extra = {}, opt) => LS(base({ rankedPlayers: [P(1, 1500), P(2, 1500)], rankedPairings: [PAIRING()], rooms: [ROOM()], ...extra }), opt);
const unbound = (extra = {}, opt) => setup({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], ...extra }, opt);
const report = (x, n, body = {}) => x.callAs(U(n), 'POST /api/ranked/report', { roomCode: 'RK12', ...body });
const bind = (x, n) => x.callAs(U(n), 'POST /api/ranked/bind', { roomCode: 'RK12' });
const join = (x, n) => x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '玩家' + n }, '10.0.0.' + n);
const poll = (x, n) => x.callAs(U(n), 'POST /api/ranked-match/poll', {});
const leave = (x, n) => x.callAs(U(n), 'POST /api/ranked-match/leave', {});
const games = (x) => (x.data.rankedPlayers || []).map((p) => p.games);
const setCfg = (x, on) => x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: on } });
const RUNNING = ROOM({ status: 'playing' }, { phase: 'playing', winner: null });
const SETUP_ROOM = ROOM({ status: 'playing' }, { phase: 'setup', setupDone: [true, false], winner: null });
const START = (over = {}, st = {}) => ({ data: { createdAt: 111, seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }], ...over,
  gameState: { id: 'g1', phase: 'playing', setupDone: [true, true], ...st } } });
const arrange = async (x) => {
  await join(x, 1); await join(x, 2);
  const m = [...x.api._rqMatches.values()][0];
  assert.ok(m, '沒有配到');
  for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  assert.equal(m.phase, 'create');
  x.data.rooms = [ROOM({ status: 'lobby' })];
  return m;
};
const room = (x, m, code = 'RK12') => x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode: code });
/** 寫入後才失敗、確認讀取也失敗（結果不明）。 */
const unknownCommit = (extraFault) => { let ins = true, conf = false; return { fault(n, op, f, p, u) {
  if (ins && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { ins = false; conf = true; throw new Error('ack lost'); }
  if (conf && n === 'rankedPairings' && op === 'findOne' && p === 'before' && f && f._id) { conf = false; throw new Error('confirm down'); }
  if (extraFault) return extraFault(n, op, f, p, u);
} }; };
/** 可推進的假時鐘（只在 with185 載入時生效）。 */
const clock = () => { const c = { now: NOW }; c.Date = class extends Date { static now() { return c.now; } }; return c; };

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【P】P1 首局證據不遺失、與記帳同一份判準' + (HEAD_FAIL ? '（HEAD-FAIL：BASE v6.699）' : ''));
await T('P1 前端登記讀到準備中的盤面後停住；期間開局與終局寫入都成功 ⇒ 證據不被吞掉：登記回成功、終局照首局計分一次', async () => {
  const k = gate(); let once = true;
  const x = unbound({ rooms: [SETUP_ROOM] }, { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'after') { once = false; k.hit(); await k.g; } } });
  const b = bind(x, 1); await reach(k.at, '登記讀房間');
  x.data.rooms = [RUNNING]; await x.roomPut('RK12', { data: RUNNING });
  x.data.rooms = [ROOM()]; await x.roomPut('RK12', { data: ROOM() });
  k.open(); const br = await b;
  const r = await report(x, 1);
  assert.equal(x.data.rankedPairings[0].gameId, 'g1', '開局證據被吞掉，沒鎖定首局');
  assert.equal(r.code, 200);
  assert.equal(r.body.result.blockReason, null, '被判成 ' + r.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21], '沒有正常計分一次');
  assert.equal(br.code, 200, '登記仍回 ' + br.code + ' ' + JSON.stringify(br.body));
  const r2 = await report(x, 2);
  assert.equal(r2.code, 200); assert.deepEqual(games(x), [21, 21], '重複計分');
});
await T('P2 終局已寫入 settling、還沒標 applying 時，同局的成功寫入開始鎖定（鎖定停在寫入前）⇒ 證據補進依據、照首局計分一次', async () => {
  const ka = gate(), kl = gate(); let onceA = true, onceL = true;
  const x = unbound({}, { async fault(n, op, f, p, u) {
    if (onceA && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'settling') { onceA = false; ka.hit(); await ka.g; }
    if (onceL && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { onceL = false; kl.hit(); await kl.g; }
  } });
  const r = report(x, 1); await reach(ka.at, '接受終局');
  const put = x.roomPut('RK12', { data: RUNNING }); await reach(kl.at, '掛勾鎖定');
  ka.open(); const res = await reach(r, '回報（不可以卡在等在途的鎖定）', 3000);
  kl.open(); await put;
  assert.equal(res.code, 200);
  assert.equal(res.body.result.blockReason, null, '在途的同局證據沒補進去：' + res.body.result.blockReason);
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.deepEqual(games(x), [21, 21]);
});
await T('P3 同 P2 但鎖定先完成、回報後恢復（另一種順序）⇒ 一樣只計分一次', async () => {
  const ka = gate(); let onceA = true;
  const x = unbound({}, { async fault(n, op, f, p, u) {
    if (onceA && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.status === 'settling') { onceA = false; ka.hit(); await ka.g; }
  } });
  const r = report(x, 1); await reach(ka.at, '接受終局');
  await x.roomPut('RK12', { data: RUNNING });
  ka.open(); const res = await r;
  assert.equal(res.body.result.blockReason, null, '被判成 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
  await report(x, 2); assert.deepEqual(games(x), [21, 21], '重複計分');
});
await T('P4 前端登記的鎖定在途、而伺服器手上沒有開局證據 ⇒ 結算仍先等登記（只等一次），照首局計分', async () => {
  const k = gate(); let once = true;
  const x = unbound({ rooms: [ROOM({ status: 'ended' })] }, { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'client') { once = false; k.hit(); await k.g; } } });
  x.data.rooms = [RUNNING];
  const b = bind(x, 2); await reach(k.at, '登記寫入');
  x.data.rooms = [ROOM({ status: 'ended' })];
  const r = report(x, 1);
  for (let i = 0; i < 30; i++) await tick();
  k.open(); await b; const res = await r;
  assert.ok(res.body && res.body.result, '回報沒有結果：' + JSON.stringify(res.body));
  assert.equal(res.body.result.blockReason, null, '登記在途被判成 ' + res.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('P5 正對照：真的沒有首局證據（沒有任何開局寫入、也沒登記）⇒ unbound 不計分', async () => {
  const x = unbound();
  const r = await report(x, 1);
  assert.equal(r.body.result.blockReason, 'unbound');
  assert.deepEqual(games(x), [20, 20]);
});
await T('P6 正對照：開局證據來自不同房間實例（建立時間不同）⇒ 不鎖定、不計分', async () => {
  const x = unbound();
  await x.roomPut('RK12', START({ createdAt: 999 }));
  const r = await report(x, 1);
  assert.equal(x.data.rankedPairings[0].gameId, null, '別的房間實例的證據被拿去鎖定');
  assert.equal(r.body.result.blockReason, 'unbound');
  assert.deepEqual(games(x), [20, 20]);
});
await T('P7 正對照：證據是 g1、房間結束的是 g2（換局）⇒ 不把 g2 當首局：作廢 game-changed、不計分', async () => {
  const x = unbound({ rooms: [ROOM({}, { id: 'g2' })] });
  await x.roomPut('RK12', START());
  const r = await report(x, 1);
  assert.equal(x.data.rankedPairings[0].gameId, 'g1');
  assert.equal(r.body.result.scored, false);
  assert.equal(r.body.result.blockReason, 'game-changed');
  assert.deepEqual(games(x), [20, 20]);
});
await T('P8 掛勾鎖定寫入失敗 ⇒ 證據留著；之後的回報用它重鎖並計分（失敗不判 unbound）', async () => {
  let failOnce = true;
  const x = unbound({}, { fault(n, op, f, p, u) { if (failOnce && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy === 'server') { failOnce = false; throw new Error('db down'); } } });
  await x.roomPut('RK12', START());
  assert.equal(x.data.rankedPairings[0].gameId, null, '前置：第一次鎖定失敗');
  const r = await report(x, 1);
  assert.equal(r.body.result.blockReason, null, '證據沒留著：' + r.body.result.blockReason);
  assert.deepEqual(games(x), [21, 21]);
});
await T('P9 （審查 M10）首局 g1 的鎖定失敗兩次（證據留著）、同房再來一局 g2 ⇒ 用最早的 g1 當首局：g2 的結果 game-changed 不計分', async () => {
  let failLock = 2;
  const x = unbound({ rooms: [RUNNING] }, { fault(n, op, f, p, u) { if (failLock > 0 && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.boundBy) { failLock--; throw new Error('db blip'); } } });
  await x.roomPut('RK12', START());
  await x.roomPut('RK12', START({}, { id: 'g2' }));
  x.data.rooms = [ROOM({}, { id: 'g2' })];
  const r = await report(x, 1, { gameId: 'g2' });
  assert.equal(x.data.rankedPairings[0].gameId, 'g1', '把再來一局當成首局：' + x.data.rankedPairings[0].gameId);
  assert.equal(r.body.result.scored, false);
  assert.deepEqual(games(x), [20, 20]);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【V】P2-1 未交付的配對持久化（重啟、清掃後仍能安全作廢；已交付絕不作廢）');
await T('V1 寫入成功但回應與確認都失敗後伺服器重啟 ⇒ 原房號重送回失效；對手排隊不被擋、那一筆作廢', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 500);
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：寫入其實成功');
  const y = L(structuredClone(x.data));   // 重啟：記憶體全清
  assert.equal((await room(y, m)).code, 409);
  const j = await join(y, 2);
  assert.equal(j.body.state, 'searching', '對手被擋住：' + JSON.stringify(j.body));
  assert.equal(y.data.rankedPairings[0].status, 'void');
});
await T('V2 同上，但重啟前房主已取消（作廢也失敗）⇒ 重啟後一樣作廢、不卡位', async () => {
  const x = L(base(), unknownCommit((n, op, f, p, u) => { if (n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.voidReason === 'cancelled') throw new Error('db down'); }));
  const m = await arrange(x);
  await room(x, m); await leave(x, 1);
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：作廢失敗');
  const y = L(structuredClone(x.data));
  const j = await join(y, 2);
  assert.equal(j.body.state, 'searching', JSON.stringify(j.body));
  assert.equal(y.data.rankedPairings[0].status, 'void');
});
await T('V3 同一行程：寫入在途時取消、61 秒後配對被清掃，晚到的寫入成功但回應與確認都失敗 ⇒ 之後排隊時那一筆作廢', async () => {
  const c = clock(); const k = gate(); let stage = 0;
  const x = L(base(), { with185: true, Date: c.Date, async fault(n, op, f, p) {
    if (stage === 0 && n === 'rankedPairings' && op === 'insertOne' && p === 'before') { stage = 1; k.hit(); await k.g; }
    if (stage === 1 && n === 'rankedPairings' && op === 'insertOne' && p === 'after') { stage = 2; throw new Error('ack lost'); }
    if (stage === 2 && n === 'rankedPairings' && op === 'findOne' && p === 'before') { stage = 3; throw new Error('confirm down'); }
  } });
  const m = await arrange(x);
  const orig = room(x, m); await reach(k.at, '寫入');
  await leave(x, 1);
  c.now += 61000; await poll(x, 2);
  assert.ok(!x.api._rqMatches.has(m.id), '前置：配對已被清掃');
  await poll(x, 2);   // 同 sol 的重現：清掃後再一輪輪詢（v6.699 的記憶體待辦在這時候被丟掉）
  k.open(); await orig;
  assert.equal(x.data.rankedPairings[0].status, 'playing', '前置：晚到的寫入成功');
  const j = await join(x, 1);
  assert.ok(['searching', 'found'].includes(j.body.state), '被擋住：' + JSON.stringify(j.body));
  assert.equal(x.data.rankedPairings[0].status, 'void');
});
await T('V4 正對照：已交付（dlv:1）開打的局，重啟、清掃、雙方排隊都不作廢', async () => {
  const x = L(base());
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 200);
  assert.equal(x.data.rankedPairings[0].dlv, 1, '交付前沒有標成已交付');
  x.data.rooms = [RUNNING];
  const y = L(structuredClone(x.data));
  const j = await join(y, 2);
  assert.equal(j.body.code, 'ranked-busy', '已交付開打的局被當成未交付');
  assert.equal(y.data.rankedPairings[0].status, 'playing');
});
await T('V5 正對照：舊版寫入的配對（沒有 dlv 欄位）一律視為已交付，不作廢', async () => {
  const x = setup({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })], rooms: [RUNNING] });
  const j = await join(x, 1);
  assert.equal(j.body.code, 'ranked-busy');
  assert.equal(x.data.rankedPairings[0].status, 'playing');
});
await T('V6 交付前那一筆已被作廢（取消後被結算作廢）⇒ 交付的條件寫入不成立，不把房號交給雙方', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.dlv === 1) { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const r = room(x, m); await reach(k.at, '交付寫入');
  x.data.rankedPairings[0].status = 'void';   // 期間被作廢（例如雙方的結算）
  k.open(); const res = await r;
  assert.equal(res.code, 409, '已被作廢仍交付：' + JSON.stringify(res.body));
  assert.notEqual(m.phase, 'done');
});
await T('V7 交付寫入期間房主取消 ⇒ 不交付，那一筆（已標 dlv:1、但沒交給任何人）作廢', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p, u) { if (once && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.dlv === 1) { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const r = room(x, m); await reach(k.at, '交付寫入');
  await leave(x, 1);
  k.open(); const res = await r;
  assert.equal(res.code, 409);
  assert.equal(x.data.rankedPairings[0].status, 'void', '取消後那一筆仍是 playing');
});
await T('V8 （審查 N1）交付標記寫入成功但回應遺失、房主之後取消 ⇒ 那一筆（dlv:1 但從沒交付）當下就作廢，雙方可以馬上再排', async () => {
  let lost = true;
  const x = L(base(), { fault(n, op, f, p, u) { if (lost && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.dlv === 1) { lost = false; throw new Error('ack lost'); } } });
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 500, '前置：交付標記的回應遺失');
  assert.equal(x.data.rankedPairings[0].dlv, 1, '前置：交付標記其實寫進去了');
  await leave(x, 1);
  assert.equal(x.data.rankedPairings[0].status, 'void', '從沒交付的 dlv:1 被卡住');
  const j = await join(x, 2);
  assert.ok(['searching', 'found'].includes(j.body.state), JSON.stringify(j.body));
});
await T('V8b 同上但由建房逾時取消（沒有人呼叫取消）⇒ 雙方排隊時就作廢，不必等 10 分鐘', async () => {
  const c = clock(); let lost = true;
  const x = L(base(), { with185: true, Date: c.Date, fault(n, op, f, p, u) { if (lost && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.dlv === 1) { lost = false; throw new Error('ack lost'); } } });
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 500);
  // Rule 40（v6.701）：原房已開始驗證 ⇒ 建房期限延到驗證寬限結束（建房期限＋30 秒）；跨過它才是建房逾時
  c.now = m.deadline + 30001; await poll(x, 2);
  assert.equal(m.phase, 'cancelled', '前置：建房逾時');
  const j = await join(x, 1);
  assert.ok(['searching', 'found'].includes(j.body.state), '被擋住：' + JSON.stringify(j.body));
  assert.equal(x.data.rankedPairings[0].status, 'void');
});
await T('V9 （審查 M1）結算拿到的是舊快照（dlv:0），等待期間那一筆已交付（dlv:1）⇒ 作廢的條件寫入不成立，已交付的局不被作廢', async () => {
  const k = gate(); let once = true;
  const x = setup({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null, dlv: 0, createdAt: NOW - 1000 })], rooms: [RUNNING] },
    { async fault(n, op, f, p) { if (once && n === 'rankedMatches' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const j = join(x, 1); await reach(k.at, '結算');
  x.data.rankedPairings[0].dlv = 1;   // 等待期間另一個請求完成交付
  k.open(); const r = await j;
  assert.equal(x.data.rankedPairings[0].status, 'playing', '已交付的局被作廢');
  assert.equal(r.body.code, 'ranked-busy');
});
await T('V10 （審查 M4）交付標記寫入成功但回應遺失 ⇒ 房主照前端流程重送同一個房號 ⇒ 交付（hosting），對手拿到房號', async () => {
  let lost = true;
  const x = L(base(), { with185: true, fault(n, op, f, p, u) { if (lost && n === 'rankedPairings' && op === 'updateOne' && p === 'after' && u && u.$set && u.$set.dlv === 1) { lost = false; throw new Error('ack lost'); } } });
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 500);
  const r2 = await room(x, m);
  assert.equal(r2.code, 200, '重送沒有交付：' + JSON.stringify(r2.body));
  assert.equal(r2.body.state, 'hosting');
  assert.equal((await poll(x, 2)).body.state, 'join');
  assert.equal(x.data.rankedPairings[0].status, 'playing');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Q】P2-2 停用與無關玩家零 DB、排隊結算有界公平');
await T('Q1 開關關閉、名單空白，無關玩家輪詢 ⇒ 零 DB（不替別場配對讀寫）', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  await room(x, m);
  await setCfg(x, false);
  await room(x, m);
  const c0 = x.calls.length;
  const r = await poll(x, 3);
  assert.equal(r.body.state, 'idle');
  assert.deepEqual(x.calls.slice(c0), [], '無關玩家的輪詢讀寫了 DB');
});
await T('Q2 曾啟用後停用：手上還有配對（含結果不明）的玩家輪詢／接受／取消／建房 ⇒ 全部零 DB', async () => {
  for (const first of ['leave', 'room']) {
    const x = L(base(), unknownCommit());
    const m = await arrange(x);
    assert.equal((await room(x, m)).code, 500, '前置：結果不明');
    await setCfg(x, false);
    const c0 = x.calls.length;
    await poll(x, 1); await poll(x, 2);
    if (first === 'leave') { await leave(x, 1); await room(x, m); } else { await room(x, m); await leave(x, 1); }
    await x.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
    await leave(x, 2); await poll(x, 3);
    assert.deepEqual(x.calls.slice(c0), [], first + '：停用後仍讀寫 DB：' + x.calls.slice(c0).join(','));
  }
});
await T('Q2b （上一條的單一順序，保留作為記錄）', async () => {
  const x = L(base(), unknownCommit());
  const m = await arrange(x);
  assert.equal((await room(x, m)).code, 500, '前置：結果不明');
  await setCfg(x, false);
  const c0 = x.calls.length;
  await room(x, m);
  await poll(x, 3);
  assert.deepEqual(x.calls.slice(c0), [], '停用後仍讀寫 DB：' + x.calls.slice(c0).join(','));
});
await T('Q3 啟用中，無關玩家的輪詢也不碰任何配對（沒有作廢待辦；取消時的作廢失敗也不留給別人的輪詢）', async () => {
  let failOnce = true;
  const x = L(base(), unknownCommit((n, op, f, p, u) => { if (failOnce && n === 'rankedPairings' && op === 'updateOne' && p === 'before' && u && u.$set && u.$set.voidReason === 'cancelled') { failOnce = false; throw new Error('db down'); } }));
  const m = await arrange(x);
  await room(x, m); await leave(x, 1);
  const c0 = x.calls.length;
  await poll(x, 3);
  assert.ok(!x.calls.slice(c0).some((c) => c.startsWith('rankedPairings.')), '輪詢替別場配對讀寫 DB：' + x.calls.slice(c0).join(','));
});
await T('Q4 一個人有五筆配對前四筆持續失敗 ⇒ 第五筆照樣處理；另一個人的第六筆也不受影響（沒有全站待辦）', async () => {
  const bad = ['b1', 'b2', 'b3', 'b4'];
  const pairs = [...bad.map((_id, i) => PAIRING({ _id, roomCode: 'RB' + i, gameId: null, seatEmails: null })),
    PAIRING({ _id: 'ok5', roomCode: 'RK15', gameId: null, seatEmails: null, dlv: 0 }),
    PAIRING({ _id: 'ok6', roomCode: 'RK16', gameId: null, seatEmails: null, dlv: 0, a: { email: 'p3@x.com' }, b: { email: 'p4@x.com' } })];
  const x = LS(base({ rankedPairings: pairs }), { fault(n, op, f) { if (n === 'rankedMatches' && op === 'findOne' && f && bad.includes(f._id)) throw new Error('read failed'); } });
  const j1 = await join(x, 1);
  assert.equal(x.data.rankedPairings[4].status, 'void', '第五筆被前面的失敗擋住');
  assert.equal(j1.code, 503, '有失敗的配對時不該讓人排進去：' + JSON.stringify(j1.body));
  const j3 = await join(x, 3);
  assert.equal(x.data.rankedPairings[5].status, 'void', '別人的第六筆被擋住');
  assert.equal(j3.body.state, 'searching');
});
await T('Q5 失敗的那幾筆退避：緊接著再排隊不再讀它們；退避過後再試', async () => {
  const c = clock();
  const bad = ['b1', 'b2'];
  const x = L(base({ rankedPairings: bad.map((_id, i) => PAIRING({ _id, roomCode: 'RB' + i })) }), { with185: true, Date: c.Date, fault(n, op, f) { if (n === 'rankedMatches' && op === 'findOne' && f && bad.includes(f._id)) throw new Error('read failed'); } });
  x.seedRooms();
  await join(x, 1);
  const reads = () => x.calls.filter((s) => s === 'rankedMatches.findOne').length;
  const r0 = reads();
  const j = await join(x, 1);
  assert.equal(reads(), r0, '退避期間又讀了失敗的配對');
  assert.equal(j.code, 503);
  c.now += 61000;
  await join(x, 1);
  assert.ok(reads() > r0, '退避過後沒有再試');
});
await T('Q6 註冊、停用時直接呼叫：零 DB、零計時器', async () => {
  const x = L({ rankedConfig: [{ _id: 'main', config: { enabled: false, testers: [] } }] });
  assert.deepEqual(x.calls, []); assert.deepEqual(x.timers, []);
  for (const path of ['/api/ranked-match/poll', '/api/ranked-match/accept', '/api/ranked-match/leave', '/api/ranked-match/room']) {
    const c0 = x.calls.length;
    await x.callAs(U(1), 'POST ' + path, { roomCode: 'RK12', matchId: 'rqx' });
    assert.deepEqual(x.calls.slice(c0), [], path);
  }
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【E】P2-4 建房回應的絕對期限');
await T('E1 已交付的配對仍在主名單、交付後超過 10 分鐘、沒有任何掃除 ⇒ 重送一律拒絕；期限內照常成功', async () => {
  const c = clock();
  const x = L(base(), { with185: true, Date: c.Date });
  const m = await arrange(x);
  await room(x, m);
  c.now += 9 * 60000;
  assert.equal((await room(x, m)).body.state, 'hosting', '期限內應成功');
  c.now += 2 * 60000;
  const late = await room(x, m);
  assert.equal(late.code, 409, '過期仍回 ' + late.code + ' ' + late.body.state);
});
await T('E2 備援快取（主名單已清掉）同一個期限：剛到期拒絕、期限內成功', async () => {
  const c = clock();
  const x = L(base(), { with185: true, Date: c.Date });
  const m = await arrange(x);
  await room(x, m);
  x.api._rqMatches.delete(m.id);
  c.now += 10 * 60000;
  assert.equal((await room(x, m)).body.state, 'hosting', '剛好期限內應成功');
  c.now += 1;
  assert.equal((await room(x, m)).code, 409, '剛到期仍成功');
});
await T('E3 驗證中卡住超過絕對期限、沒有輪詢觸發掃除 ⇒ 重送回失效（不是確認中）；在途那次恢復後也不交付', async () => {
  const c = clock(); const k = gate(); let once = true;
  const x = L(base(), { with185: true, Date: c.Date, async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const first = room(x, m); await reach(k.at, '建房讀房間');
  c.now += 2 * 60000;
  const second = await room(x, m);
  assert.equal(second.code, 409, '期限過後仍回 ' + second.code + ' ' + second.body.code);
  k.open(); const f = await first;
  assert.equal(f.code, 409, '在途那次期限過後仍交付');
  assert.ok(!(x.data.rankedPairings || []).some((p) => p.status === 'playing'), '期限過後仍寫入了進行中的配對');
});
await T('E4 等待寫入期間跨過期限 ⇒ 不交付、剛寫的那一筆作廢', async () => {
  const c = clock(); const k = gate(); let once = true;
  const x = L(base(), { with185: true, Date: c.Date, async fault(n, op, f, p) { if (once && n === 'rankedPairings' && op === 'insertOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const r = room(x, m); await reach(k.at, '寫入');
  c.now += 2 * 60000;
  k.open(); const res = await r;
  assert.equal(res.code, 409, '跨過期限仍交付');
  assert.equal(x.data.rankedPairings[0].status, 'void');
});
await T('E6 （審查 M8）建房絕對期限的邊界：剛好到期限仍是確認中（503），超過 1 毫秒即失效（409）', async () => {
  for (const [dt, want] of [[0, 503], [1, 409]]) {
    const c = clock(); const k = gate(); let once = true;
    const x = L(base(), { with185: true, Date: c.Date, async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
    const m = await arrange(x);
    const first = room(x, m); await reach(k.at, '建房讀房間');
    c.now = m.deadline + 30000 + dt;
    const second = await room(x, m);
    assert.equal(second.code, want, '期限 +' + dt + 'ms 回 ' + second.code);
    k.open(); await first;
  }
});
await T('E7 （複審 M49）掃除與建房端點同一個期限：別人的輪詢在建房期限後 15 秒觸發掃除 ⇒ 驗證中的配對不被提早取消，之後照常交付', async () => {
  const c = clock(); const k = gate(); let once = true;
  const x = L(base(), { with185: true, Date: c.Date, async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const first = room(x, m); await reach(k.at, '建房讀房間');
  c.now = m.deadline + 15000;
  await join(x, 3); await poll(x, 3);   // 別人的請求觸發掃除
  assert.equal(m.phase, 'verifying', '掃除比建房端點早取消：' + m.phase);
  k.open(); assert.equal((await first).code, 200, '期限內的建房沒有交付');
});
await T('E5 正對照：驗證中、期限內重送 ⇒ 確認中（503 ranked-pending），在途那次照常交付', async () => {
  const k = gate(); let once = true;
  const x = L(base(), { async fault(n, op, f, p) { if (once && n === 'rooms' && op === 'findOne' && p === 'before') { once = false; k.hit(); await k.g; } } });
  const m = await arrange(x);
  const first = room(x, m); await reach(k.at, '建房讀房間');
  const second = await room(x, m);
  assert.equal(second.code, 503); assert.equal(second.body.code, 'ranked-pending');
  k.open(); assert.equal((await first).code, 200);
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【R】P2-5 同一個玩家、同房號新舊兩場的晚到回報');
const twoGames = () => {
  const old = PAIRING({ status: 'done', doneAt: NOW - 1000, verdict: { winnerIdx: 0, meta: { gameId: 'g1' }, at: NOW - 2000 } });
  const next = PAIRING({ _id: 'new', createdAt: NOW, roomCreatedAt: 222, gameId: 'g2', a: { email: 'p1@x.com' }, b: { email: 'p3@x.com' }, seatEmails: ['p1@x.com', 'p3@x.com'] });
  const oldMatch = { _id: 'pr1', seasonId: 's1', status: 'scored', gameId: 'g1', a: 'p1@x.com', b: 'p2@x.com', scored: true, appliedA: true, appliedB: true };
  return setup({ rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500)], rankedPairings: [old, next], rankedMatches: [oldMatch], rooms: [ROOM({ createdAt: 222, status: 'playing', seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x3', email: 'p3@x.com' }] }, { id: 'g2', phase: 'playing', winner: null })] });
};
await T('R1 舊局 g1 已計分、新局 g2 同房號還在打；共用玩家晚到的回報附上 g1 ⇒ 回 g1 的結果（不是「還沒結束」）', async () => {
  const x = twoGames();
  const r = await report(x, 1, { gameId: 'g1' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.result.gameId, 'g1');
  assert.equal(x.data.rankedPairings[1].status, 'playing', '新局被動到');
});
await T('R2 新局回報附上 g2 ⇒ 仍是新局（還沒結束 409）；新局的對手附上舊局 g1 ⇒ 仍是自己那一場（不被帶到別人的舊局）；不相干的人 ⇒ 403', async () => {
  const x = twoGames();
  assert.equal((await report(x, 1, { gameId: 'g2' })).code, 409);
  const y = twoGames();
  const r3 = await report(y, 3, { gameId: 'g1' });
  assert.equal(r3.code, 409, '新局的對手被帶到不是自己的舊局：' + r3.code + ' ' + JSON.stringify(r3.body));
  const z = twoGames();
  assert.equal((await report(z, 4, { gameId: 'g1' })).code, 403, '不是那一場的玩家拿到了結果');
});
await T('R3 重啟後（名單從 DB 載入）一樣找得回舊局：結算依據裡的局號會載入名單', async () => {
  const x = twoGames();
  const y = L(structuredClone(x.data));   // 不 seedRooms：走 _rkRoomsEnsure 從 DB 載入
  // 假 DB 不套用投影 ⇒ 另外核對載入的投影真的取了結算局號與作廢局號（正式 DB 只回投影裡的欄位）
  const ens = SRC.slice(SRC.indexOf('function _rkRoomsEnsure('), SRC.indexOf('function _rkRoomsEnsure(') + 1500);
  assert.ok(/const proj = \{ projection: \{[^}]*'verdict\.meta\.gameId': 1, recGameId: 1(?:, idleMin: 1)?(?:, setupMin: 1)? \} \};/.test(ens), '名單載入沒有取結算局號');
  const r = await report(y, 1, { gameId: 'g1' });
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(r.body.result.gameId, 'g1');
});
await T('R5 （審查 M11／M13）舊配對沒鎖到首局（unbound 結算、作廢都一樣）⇒ 結算時讀到的局號記下來，同玩家的新局還在打時舊局晚到的回報仍找回它', async () => {
  for (const kind of ['settled', 'voided']) {
    const old = PAIRING({ gameId: null, seatEmails: null, createdAt: NOW - 120000 });
    const x = setup({ rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500)], rankedPairings: [old], rooms: [kind === 'settled' ? ROOM() : ROOM({ status: 'ended' }, { winner: null })] });
    const r0 = await report(x, 2, { gameId: 'g1' });
    assert.equal(r0.code, 200, '前置');
    const next = PAIRING({ _id: 'new', createdAt: NOW, roomCreatedAt: 222, gameId: 'g2', a: { email: 'p1@x.com' }, b: { email: 'p3@x.com' }, seatEmails: ['p1@x.com', 'p3@x.com'] });
    x.data.rankedPairings.push(next); x.api._rkRoomsPut(next);
    x.data.rooms = [ROOM({ createdAt: 222, status: 'playing', seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x3', email: 'p3@x.com' }] }, { id: 'g2', phase: 'playing', winner: null })];
    const r = await report(x, 1, { gameId: 'g1' });
    assert.equal(r.code, 200, kind + '：舊局的晚到回報被帶到新局：' + r.code + ' ' + JSON.stringify(r.body));
  }
});
await T('R6 （審查 M11b）舊配對已鎖定首局 g1、但因房間不見而作廢（沒有讀到局號）⇒ 晚到的 g1 回報靠鎖定的首局找回它，不被帶到同房號的新局', async () => {
  const old = PAIRING({ status: 'void', voidReason: 'room-gone', doneAt: NOW - 1000 });
  const next = PAIRING({ _id: 'new', createdAt: NOW, roomCreatedAt: 222, gameId: 'g2', a: { email: 'p1@x.com' }, b: { email: 'p3@x.com' }, seatEmails: ['p1@x.com', 'p3@x.com'] });
  const x = setup({ rankedPlayers: [P(1, 1500), P(2, 1500), P(3, 1500)], rankedPairings: [old, next], rooms: [ROOM({ createdAt: 222, status: 'playing', seats: [{ uid: 'x1', email: 'p1@x.com' }, { uid: 'x3', email: 'p3@x.com' }] }, { id: 'g2', phase: 'playing', winner: null })] });
  const r = await report(x, 1, { gameId: 'g1' });
  assert.equal(r.code, 200, '舊局的晚到回報被帶到新局：' + r.code + ' ' + JSON.stringify(r.body));
  assert.equal(r.body.result.scored, false);
});
await T('R4 前端回報附上自己這一局的對局 id（舊伺服器忽略）', async () => {
  assert.ok(/rankedReport\(code, String\(g\.id \?\? ''\)(?:, _rpKind)?\)/.test(PAGE_SRC), '前端回報沒有附對局 id');
  const i = RAPI_SRC.indexOf('export async function rankedReport(');
  assert.ok(i > 0 && /gameId \? \{ roomCode, gameId \} : \{ roomCode \}/.test(RAPI_SRC.slice(i, i + 600)), 'ranked-api 沒有送出 gameId');
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【U】P2-3／P3 前端：遮罩、請求、重送同一個絕對期限（實跑 cmShowRoomOverlay／cmHostCreate，請求本身也耗時）');
function getFn(s, n) {
  const i = s.search(new RegExp('\\n  (?:async )?function ' + n + '\\('));
  const line = i >= 0 ? s.slice(i + 1, s.indexOf('\n', i + 1)) : '';
  if (line && line.split('{').length === line.split('}').length && line.trimEnd().endsWith('}')) return line + '\n';   // 單行函式
  const j = s.indexOf('\n  }\n', i + 1);
  if (i < 0 || j < i) { const e = new Error('找不到 ' + n); e.__rk = 1; throw e; }
  return s.slice(i + 1, j + 5);
}
/** 前端實跑替身：可排程的假計時器＋假時鐘；每次建房回報花 cost(n) 毫秒（受請求上限限制，超過就算網路逾時）。 */
function fe(src, { kind = 'ranked', reply, cost = () => 0, onDelay } = {}) {
  const names = ['cmHostCreate', 'cmShowRoomOverlay', 'cmOverlayTimeout', 'cmHideRoomOverlay'];
  if (src.includes('function cmReportUncertain(')) names.push('cmReportUncertain');
  if (src.includes('function cmOverlayFire(')) names.push('cmOverlayFire');
  const consts = ['CM_RANKED_REPORT_TRIES', 'CM_RANKED_CONFIRM_MS', 'CM_RANKED_CONFIRMING'].map((c) => (src.match(new RegExp('\\n {2}const ' + c + ' = [^;]+;')) || [''])[0]).join('');
  const code = transformSync(consts + '\n' + names.map((n) => getFn(src, n)).join('\n') + '\nreturnApi({ cmHostCreate, cmShowRoomOverlay, bump: () => { cmGen++; }, st: () => ({ cmGen, cmError, onlineStep, overlay: !!cmRoomOverlay }) });', { loader: 'ts' }).code;
  const init = "let __now=0,__seq=0;const __timers=[];const Date={now:()=>__now};\n"
    + "const setTimeout=(f,t)=>{const id=++__seq;__timers.push({id,at:__now+Math.max(0,t||0),f,t});if(options.onDelay)options.onDelay(t,api,__now);return id;};\n"
    + "const clearTimeout=(id)=>{const i=__timers.findIndex((x)=>x.id===id);if(i>=0)__timers.splice(i,1);};\n"
    // Rule 40：原情境為普通配對，沒有跨頁交接快照，仍須實跑原本的進房與取消判準。
    + "let rkHandoffDeck=null,cmGen=1,cmKind=options.kind,cmEntering=false,myOldRooms=[],myName='Player',cmReqSeq=0,cmAppliedSeq=0,cmView=null,cmError='',roomCode='',rkRoomCode='',rkResultText='',rkResultGameId='',amIHost=false,onlineStep='menu',cmHostWaitTimer=null,roomData=null,onlineError='',cmRoomOverlay=null,cmOverlayTimer=null,cmRankedConfirm=null,cmFlow;const cmReportFault=()=>{};\n"
    + "const events=[],rec=(k)=>(...a)=>{events.push([k,__now,...a]);return Promise.resolve();};\n"
    + "const createRoom=()=>{events.push(['createRoom',__now]);return Promise.resolve('RK12');};\n"
    + "const casualMatchRoomName=(a,b)=>a+' vs '+b;\n"
    + "let __n=0;const casualMatchReportRoom=(id,c,k,tmo)=>{const n=++__n;events.push(['reportRoom',__now,c,tmo]);const lim=Math.min(15000+6000,typeof tmo==='number'&&tmo>0?tmo:Infinity);const cst=options.cost(n);"
    + "return new Promise((res)=>{setTimeout(()=>res(cst>lim?{ok:false,code:'network',status:0,message:'x'}:options.reply(n,__now)),Math.min(cst,lim));});};\n"
    + "const cmStop=(...a)=>{events.push(['cmStop',__now,...a]);cmGen++;return Promise.resolve();};\n"
    + "const leaveRoom=rec('leaveRoom'),cmApply=rec('cmApply'),cmSchedule=rec('cmSchedule'),releaseOldLobbyRooms=rec('release'),startRoomSubscription=rec('sub'),setIdleTimeout=rec('idle'),rankedIdleMinutes=()=>3,cmSeatReady=rec('ready'),leaveOnlineGame=rec('leaveGame'),_readLastIdle=()=>180,cmRankedStartCheck=()=>{onlineError='逾時檢查';},releaseLobbySeat=async()=>true;\n"   // ⭐v6.761 進房後保險絲到期改呼叫 cmRankedStartCheck（處理方式由 test-v6761 驗）；這裡只看期限有沒有到
    + "let api; const returnApi=(a)=>{api=a; result.api=a; result.err=()=>onlineError; result.events=events; result.timers=__timers; result.now=()=>__now; result.adv=(t)=>{__now=t;};};\n";
  const result = {};
  new Function('options', 'result', init + code)({ kind, reply, cost, onDelay }, result);
  /** 跑到沒有計時器（或超過 limit 毫秒）為止。 */
  result.run = async (limit = 40 * 60000) => {
    for (let i = 0; i < 5000; i++) {
      for (let k = 0; k < 20; k++) await tick();
      const ts = result.timers.filter((t) => t.t !== 45000).sort((a, b) => a.at - b.at || a.id - b.id);
      if (!ts.length || ts[0].at > limit) return;
      const t = ts[0]; result.timers.splice(result.timers.indexOf(t), 1); result.adv(t.at); t.f();
    }
    throw new Error('計時器沒有停');
  };
  return result;
}
const OKV = { ok: true, view: { state: 'hosting', roomCode: 'RK12' } };
const NETR = { ok: false, code: 'network', status: 0, message: 'x' };
const STALE = { ok: false, code: 'casual-match-stale', status: 409, message: 'x' };
const reportsOf = (h) => h.events.filter((e) => e[0] === 'reportRoom');
await T('U1 積分賽：遮罩 60 秒到了但還在確認期限內、第 16 次才成功（每次請求 15 秒）⇒ 不收房、不離開配對，成功後照常進房', async () => {
  const h = fe(PAGE_SRC, { reply: (n) => (n >= 16 ? OKV : NETR), cost: () => 15000 });
  h.api.cmShowRoomOverlay('O', false);
  const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  await h.run(); await p;
  const ev = h.events.map((e) => e[0]);
  assert.equal(reportsOf(h).length, 16, '請求次數 ' + reportsOf(h).length + '：' + JSON.stringify(h.events.slice(0, 12)));
  assert.ok(!ev.includes('cmStop'), '確認期間被 60 秒遮罩結束配對：' + JSON.stringify(h.events.filter((e) => e[0] === 'cmStop')));
  assert.ok(!h.events.some((e) => e[0] === 'leaveRoom'), '確認期間收掉了原房');
  assert.equal(h.api.st().onlineStep, 'room', '成功後沒有進房');
});
await T('U2 積分賽：一直不確定、每次請求 15 秒 ⇒ 包含請求耗時在內，最後一次請求在 9 分鐘內結束，之後收房並結束配對', async () => {
  for (const c of [15000, 4000]) {   // 4 秒：最後一段等待比 10 秒短（等待也不可以超過剩下的時間）
    const h = fe(PAGE_SRC, { reply: () => NETR, cost: () => c });
    if (c === 15000) h.api.cmShowRoomOverlay('O', false);   // 另一種：沒有遮罩兜底時，重送流程本身也要在期限內結束
    const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
    await h.run(); await p;
    const reps = reportsOf(h);
    const stop = h.events.find((e) => e[0] === 'cmStop');
    assert.ok(stop, '一直不確定卻沒有結束配對');
    assert.ok(stop[1] <= 9 * 60000, '請求 ' + c + 'ms：超過 9 分鐘才結束：' + stop[1]);
    assert.ok(reps.every((e) => e[1] < 9 * 60000), '期限後還送了請求');
    assert.ok(reps.slice(1).every((e) => typeof e[3] === 'number' && e[1] + e[3] <= 9 * 60000), '請求上限超過剩下的期限：' + JSON.stringify(reps.slice(-3)));
    assert.ok(h.events.some((e) => e[0] === 'leaveRoom'), '到期沒有收房');
  }
});
await T('U3 積分賽：等待重送期間玩家離開（世代號變了）⇒ 不再送舊請求，只收自己的原房', async () => {
  let fired = false;
  const h = fe(PAGE_SRC, { reply: () => NETR, onDelay: (t, api) => { if (!fired && t === 3000 && api) { fired = true; api.bump(); } } });
  const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  await h.run(); await p;
  assert.equal(reportsOf(h).length, 1, '離開後又送了 ' + (reportsOf(h).length - 1) + ' 次舊請求');
  assert.ok(h.events.some((e) => e[0] === 'leaveRoom' && e[2] === 'RK12'));
  assert.equal(h.api.st().cmError, '', '離開後「正在確認」的提示還留著');
});
await T('U4 積分賽：請求在途時玩家離開、晚到的成功回應不碰新的流程（不進房、不改狀態）', async () => {
  let h;
  h = fe(PAGE_SRC, { reply: (n) => { if (n === 2) h.api.bump(); return n >= 2 ? OKV : NETR; }, cost: () => 1000 });
  const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  await h.run(); await p;
  assert.notEqual(h.api.st().onlineStep, 'room', '晚到的回應讓玩家進了舊房');
  assert.ok(h.events.some((e) => e[0] === 'leaveRoom'), '舊房沒有收');
});
await T('U5 一般自動配對：遮罩照舊 60 秒結束（不受積分賽期限影響）', async () => {
  const h = fe(PAGE_SRC, { kind: 'casual', reply: () => NETR, cost: () => 120000 });
  h.api.cmShowRoomOverlay('O', false);
  const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  await h.run(); await p;
  const stop = h.events.find((e) => e[0] === 'cmStop');
  assert.ok(stop && stop[1] === 60000, '一般配對的遮罩逾時不是 60 秒：' + JSON.stringify(stop));
});
await T('U6 一般自動配對：成功、失效、網路三種回應的事件與 v6.691 完全相同（同一套實跑替身）', async () => {
  if (HEAD_FAIL) NA();
  if (!hasBaseCommit(ROOT, V691_SHA)) { shallowSkip('U6', V691_SHA); return; }
  const old = normEol(readBaseBlob(ROOT, V691_SHA, PAGE).out);
  for (const fb of [OKV, STALE, NETR]) {
    const a = fe(old, { kind: 'casual', reply: () => fb }), b = fe(PAGE_SRC, { kind: 'casual', reply: () => fb });
    const pa = a.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1), pb = b.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
    await a.run(); await pa; await b.run(); await pb;
    assert.deepEqual(b.events, a.events, '一般自動配對 ' + (fb.code || 'ok') + ' 與 v6.691 不同');
  }
});
await T('U8 （審查 M22）積分賽確認成功之後，遮罩保險絲回到 60 秒（不沿用 9 分鐘的確認期限）', async () => {
  const h = fe(PAGE_SRC, { reply: (n) => (n >= 2 ? OKV : NETR), cost: () => 1000 });
  h.api.cmShowRoomOverlay('O', false);
  const p = h.api.cmHostCreate({ matchId: 'm', opponentNick: 'O' }, 1);
  await h.run(10000); await p;
  const okAt = h.now();
  assert.equal(h.api.st().onlineStep, 'room', '前置：成功進房');
  await h.run(okAt + 61000);
  assert.ok(h.err(), '成功後 61 秒遮罩保險絲還沒觸發（被延到確認期限）');
});
await T('U7 請求上限：給了 timeoutMs 時取憑證與送出都不超過剩下的時間；沒給時與原本相同', async () => {
  const i = MAPI_SRC.indexOf('async function post(');
  const body = MAPI_SRC.slice(i, MAPI_SRC.indexOf('\n}\n', i));
  assert.ok(/const _lim = \(ms: number\) => \(typeof opts\.timeoutMs === 'number' && opts\.timeoutMs > 0 \? Math\.max\(1, Math\.min\(ms, opts\.timeoutMs - \(Date\.now\(\) - _t0\)\)\) : ms\);/.test(body), '沒有統一的上限函式');
  assert.ok(/_lim\(CASUAL_MATCH_TOKEN_TIMEOUT_MS\)/.test(body) && /setTimeout\(\(\) => ctl\.abort\(\), _lim\(CASUAL_MATCH_FETCH_TIMEOUT_MS\)\)/.test(body), '取憑證或送出沒有套上限');
  // 審查 P3：不在守衛裡另寫一份 _lim，直接從原始碼抽出那兩行實跑
  const a = body.indexOf('  const _t0 = Date.now();'), b = body.indexOf('\n', body.indexOf('  const _lim = '));
  assert.ok(a > 0 && b > a, '找不到 _t0／_lim');
  const lim = new Function('opts', 'Date', transformSync(body.slice(a, b), { loader: 'ts' }).code + '\nreturn _lim;');
  let t = 0; const D = { now: () => t };
  const f1 = lim({}, D); assert.equal(f1(15000), 15000);
  const f2 = lim({ timeoutMs: 8000 }, D); t = 5000; assert.equal(f2(15000), 3000);
  assert.ok(/casualMatchReportRoom\(matchId: string, roomCode: string, kind: MatchKind = 'casual', timeoutMs\?: number, flow\?: MatchFlow\)/.test(MAPI_SRC));
});

// ═══════════════════════════════════════════════════════════════════════════
console.log('\n【Z】還原與註冊');
await T('Z1 剝掉本版後，伺服器、前端與兩支 API 逐位元等於 v6.699', () => {
  if (HEAD_FAIL) NA();
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('Z1', BASE_SHA); return; }
  for (const p of [SRV, PAGE, MAPI, RAPI]) {
    const b = readBaseBlob(ROOT, BASE_SHA, p); assert.ok(b.ok);
    const cur = read(p);
    assert.notEqual(cur, normEol(b.out), p + ' 本版沒有改動？');
    assert.equal(revertV6700IfPresent(p, cur), normEol(b.out), p + ' 還原後和 v6.699 不同');
  }
});
await T('Z2 一般自動配對（v185）區塊與 v6.699 逐位元相同（與 v6.691 的行為對照見 U6 與 test-v6698 Z5）；本版沒有新增全站計時器', () => {
  if (HEAD_FAIL) NA();
  if (!hasBaseCommit(ROOT, BASE_SHA)) { shallowSkip('Z2', BASE_SHA); return; }
  const old = normEol(readBaseBlob(ROOT, BASE_SHA, SRV).out);
  const blk = (s) => { const a = s.indexOf('    // >>> v185-casual-automatch\n'), b = s.indexOf('    // <<< v185-casual-automatch\n'); return s.slice(a, b); };
  // ⭐v6.753（Rule 40）站長要求一般配對也認流程代號 ⇒ 先剝掉那一版再比（行為相容由 test-v6753 B5、test-v185 實跑）
  assert.equal(blk(revertV6753IfPresent(SRV, SRC)), blk(old), '一般自動配對區塊被動到');
  const rk = SRC.slice(SRC.indexOf('    // >>> v190-ranked\n'), SRC.indexOf('    // <<< v191-ranked-queue\n'));
  assert.ok(!/setInterval\(/.test(rk), '積分賽區塊出現 setInterval');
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
  // P1
  await mutate('掛勾看到在途鎖定就丟掉證據（v6.699 寫法）', 'SRV', "      if (!e.pend) e.pend = [];\n", "      if (e.lockP) return Promise.resolve();\n      if (!e.pend) e.pend = [];\n", 'P1');
  await mutate('登記失敗不看後到的證據', 'SRV', "          if (_be.pend && _be.pend.length) await _rkUsePend(_be, 'server-retry');\n", "", 'P1',
    "          if (p2 && p2.gameId) b = { ok: true, gameId: p2.gameId };", "");
  await mutate('記帳前不先用手上的證據', 'SRV', "            const _g = await _rkFirstGameGate(p, waited);\n            if (_g) { waited = _g.waited; p = await db.collection(RK_PAIR_COLL).findOne({ _id: p._id }); continue; }\n            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });",
    "            await db.collection(RK_PAIR_COLL).updateOne({ _id: p._id, status: 'settling' }, { $set: { applying: true } });", 'P2');
  await mutate('結算改回等在途的鎖定（不用手上的證據）', 'SRV', "      if (e.pend && e.pend.length) { await _rkUsePend(e, 'server-retry'); return { waited }; }\n", "", 'P2');
  await mutate('結算不等前端登記', 'SRV', "      if (e.lockP && e.lockP !== waited) { const w = e.lockP; await w; return { waited: w }; }\n", "", 'P4');
  await mutate('證據不比房間實例', 'SRV', "        if (it.ca !== e.roomCreatedAt) {", "        if (false) {", 'P6');
  await mutate('證據不留到下次（失敗就清掉）', 'SRV', "      const job = _rkUsePend(e, 'server').catch((err) => { console.warn", "      const job = _rkUsePend(e, 'server').catch((err) => { if (e.pend) e.pend.length = 0; console.warn", 'P8');
  // P2-1
  await mutate('建房寫入不帶未交付標記', 'SRV', "status: 'playing', createdAt: now, gameId: null, seatEmails: null, dlv: 0,", "status: 'playing', createdAt: now, gameId: null, seatEmails: null,", 'V1');
  await mutate('結算不作廢未交付的配對', 'SRV', "        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", "        if (false) {", 'V3');
  await mutate('未交付的作廢不核對 dlv', 'SRV', "          const v = await _rkVoidPairing(p, 'cancelled', nowMs, null, { dlv: p.dlv });", "          const v = await _rkVoidPairing(p, 'cancelled', nowMs, null);", 'V4',
    "        if ((p.dlv === 0 && !_rqDeliveryAlive(p._id)) || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", "        if (p.dlv !== 1 || !_rqDeliveryAlive(p._id)) {");
  await mutate('作廢的條件寫入不帶額外條件（審查 M1）', 'SRV', "{ _id: p._id, status: 'playing', ...(extraCond || {}) }", "{ _id: p._id, status: 'playing' }", 'V9');
  await mutate('交付標記回應遺失後重送不重讀（審查 M4）', 'SRV', "      return !!got && got.status === 'playing' && got.dlv === 1;", "      return false;", 'V10');
  await mutate('從沒交付的 dlv:1 不作廢（取消時）', 'SRV', "status: 'playing', dlv: { $in: [0, 1] } }", "status: 'playing', dlv: 0 }", 'V8');
  await mutate('從沒交付的 dlv:1 不作廢（結算時）', 'SRV', " || (p.dlv === 1 && _rqNeverDelivered(p._id))) {", ") {", 'V8b');
  // 註：「交付不記曾經交付」（拿掉 everDone）是等價突變——done 不會再變回 cancelled、交付時 commitUnknown 也已清掉，everDone 只是多一層保險，如實標記不列入
  await mutate('新的證據插在前面（審查 M10）', 'SRV', "e.pend.push({ ev, ca, code, by: 'server' });", "e.pend.unshift({ ev, ca, code, by: 'server' });", 'P9');
  await mutate('不標已交付就交付', 'SRV', "        const delivered = await _rqMarkDelivered(pairing._id, Date.now());", "        const delivered = true;", 'V4');
  await mutate('交付前不核對是否已被作廢', 'SRV', "      return !!got && got.status === 'playing' && got.dlv === 1;", "      return true;", 'V6');
  // Rule 40（v6.701）：交付寫入後的重驗收成 _rqCheckDelivery ⇒ 錨點跟著移動
  await mutate('交付寫入期間取消仍交付', 'SRV', "        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n        if (m.phase !== 'verifying') {\n          // 標記期間被取消",
    "        if (false) {\n          // 標記期間被取消", 'V7');
  // P2-2
  await mutate('輪詢替別場配對讀 DB', 'SRV', "        // ⭐v1.97 輪詢不做任何作廢待辦（v1.96 會替別場配對讀寫 DB）；結果不明的配對由雙方自己的排隊／回報結算處理\n        const now = Date.now();",
    "        const now = Date.now();\n        await db.collection(RK_PAIR_COLL).findOne({ status: 'playing', dlv: 0 });", 'Q1');
  await mutate('停用時建房仍先讀房間', 'SRV', "        if (_rkDisabled(cfg) || !_rkVisibleFor(cfg, me.email)) {\n          _rqCancel(m, now);", "        if (false) {\n          _rqCancel(m, now);", 'Q2');
  await mutate('停用時取消仍作廢', 'SRV', "      if (!m.commitUnknown || _rkDisabled(cfg) || m.everDone === true) return;", "      if (!m.commitUnknown || m.everDone === true) return;", 'Q2');
  await mutate('一筆失敗就整個中斷', 'SRV', "          try { st = await _rkSettlePairing(ap, cfg, now, 'auto', me.email); }\n          catch (e) {",
    "          try { st = await _rkSettlePairing(ap, cfg, now, 'auto', me.email); }\n          catch (e) { throw e;", 'Q4');
  await mutate('失敗不退避', 'SRV', "          if (bo && now < bo.until) { _failed = true; continue; }\n", "", 'Q5');
  // P2-4
  await mutate('主名單成功回放不驗期限', 'SRV', "          if (_rqReplayLive(m.doneAt, now)) return res.json(_rqHostingView(mid, code));\n          return _stale(now);",
    "          return res.json(_rqHostingView(mid, code));", 'E1');
  await mutate('備援快取期限差一毫秒', 'SRV', "    const _rqReplayLive = (doneAt, now) => now - doneAt <= RQ_ROOM_DONE_KEEP_MS;", "    const _rqReplayLive = (doneAt, now) => now - doneAt <= RQ_ROOM_DONE_KEEP_MS + 1;", 'E2');
  await mutate('驗證中的重送不驗期限', 'SRV', "          if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n", "", 'E3');
  await mutate('等待後不重驗期限（讀房間後）', 'SRV', "        if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return res.status(409).json({ ..._rqView(me.uid, cfgR, now), error: '這場配對已經失效', code: 'casual-match-stale' }); }\n", "", 'E3',
    "          if (now > _rqConfirmBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n", "");
  await mutate('寫入後不重驗期限', 'SRV', "        _rqCheckDelivery(m, _rkCfgCache || cfgR, Date.now());\n", "", 'E4',
    "        _rqCheckDelivery(m, _rkCfgCache || cfgR, now);\n", "");
  // P2-5
  await mutate('依對局 id 只比首局（審查 M11）', 'SRV', "(e.gameId === gameId || e.endGameId === gameId)) return e;", "e.gameId === gameId) return e;", 'R5');
  await mutate('依對局 id 只比結算局號（審查 M11b）', 'SRV', "(e.gameId === gameId || e.endGameId === gameId)) return e;", "e.endGameId === gameId) return e;", 'R6');
  await mutate('作廢不記局號（審查 M13）', 'SRV', "{ const _ve = _rkRoomEntry(p.roomCode, p._id); if (_ve && gid) _ve.endGameId = gid; }", "", 'R5');
  await mutate('建房期限的寬限拿掉（審查 M8）', 'SRV', "    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;", "    const _rqConfirmBy = (m) => m.deadline;", 'E6');
  await mutate('掃除的驗證期限少了寬限（複審 M49）', 'SRV', "        if (m.phase === 'verifying' && now > _rqConfirmBy(m)) _rqCreateTimeout(m, now);   // 驗證卡住超過絕對期限 ⇒ 建房逾時",
    "        if (m.phase === 'verifying' && now > m.deadline) _rqCreateTimeout(m, now);", 'E7');
  await mutate('建房期限的寬限加倍（審查 M8b）', 'SRV', "    const _rqConfirmBy = (m) => m.deadline + RQ_VERIFY_GRACE_MS;", "    const _rqConfirmBy = (m) => m.deadline + 2 * RQ_VERIFY_GRACE_MS;", 'E6');
  await mutate('回報不看對局 id', 'SRV', "        const _re = _rkRoomFor(code, email, _rgid);", "        const _re = _rkRoomFor(code, email);", 'R1');
  await mutate('依對局 id 找配對時不核對參與者', 'SRV', "        for (let e = _rkRooms.get(code); e; e = e.prev) if ((e.a === email || e.b === email) && (e.gameId === gameId || e.endGameId === gameId)) return e;",
    "        for (let e = _rkRooms.get(code); e; e = e.prev) if (e.gameId === gameId || e.endGameId === gameId) return e;", 'R2');
  await mutate('名單載入不帶結算局號', 'SRV', ", 'verdict.meta.gameId': 1, recGameId: 1, idleMin: 1, setupMin: 1 } };", " } };", 'R3');
  // P2-3／P3 前端
  await mutate('成功後不清確認期限（審查 M22）', 'PAGE', "        if (cmRankedConfirm && cmRankedConfirm.gen === gen) cmRankedConfirm = null;\n", "", 'U8');
  await mutate('遮罩 60 秒不看確認期限', 'PAGE', "    if (_hold > 0) { cmOverlayTimer = setTimeout(cmOverlayFire, _hold); return; }\n", "", 'U1');
  await mutate('重送間隔不受剩下時間限制', 'PAGE', "Math.max(0, Math.min(_k < 10 ? 3000 : 10000, _by - Date.now()))", "(_k < 10 ? 3000 : 10000)", 'U2');
  await mutate('重送請求不帶剩下的期限', 'PAGE', "          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, _by - Date.now(), cmFlow);", "          r = await casualMatchReportRoom(v.matchId ?? '', code, cmKind, undefined, cmFlow);", 'U2');
  await mutate('期限從確認開始才起算（不含第一次請求）', 'PAGE', "        const _by = _sentAt + CM_RANKED_CONFIRM_MS;", "        const _by = Date.now() + CM_RANKED_CONFIRM_MS;", 'U2');
  await mutate('只拿掉等待結束後的世代號檢查（sol 指出的存活突變）', 'PAGE', "          if (gen !== cmGen || Date.now() >= _by) break;   // 等待期間離開或到期 ⇒ 不再送\n", "          if (Date.now() >= _by) break;\n", 'U3');
  await mutate('晚到回應不看世代號', 'PAGE', "      if (gen !== cmGen) { leaveRoom(code).catch(() => { /* noop */ }); return; }   // 這段時間離開了頁面／大廳 ⇒ 收掉房間\n      if (!r.ok || r.view.state !== 'hosting') {",
    "      if (!r.ok || r.view.state !== 'hosting') {", 'U4');
  await mutate('遮罩保留不分積分賽與一般', 'PAGE', "    const _hold = cmRankedConfirm && cmRankedConfirm.gen === cmGen ? cmRankedConfirm.by - Date.now() : 0;", "    const _hold = 9 * 60 * 1000 - (Date.now() - (cmRoomOverlay?.at ?? 0));", 'U5');
}

console.log('\n' + pass + ' PASS / ' + fail + ' FAIL' + (na ? ' / ' + na + ' N/A' : '') + (HEAD_FAIL ? '（HEAD-FAIL 模式；紅的：' + FAILED.join(' ') + '）' : ''));
if (!HEAD_FAIL && fail) process.exit(1);
