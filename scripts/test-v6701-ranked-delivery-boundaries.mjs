#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ADMIN, DECK, NOW, P, PAIRING, ROOM, U, base, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { fileURLToPath } from 'node:url';

const serverPath = 'oracle-admin/server_admin_patch.js';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const headFail = process.argv.includes('--src-base');
const historical = headFail && readBaseBlob(ROOT, '713430e4bc490ea62cae51780c386454f2c94f70', serverPath);
if (headFail && !historical.ok) {
  shallowSkip('v6.701 HEAD-FAIL', '缺 v6.700 伺服器 blob');
  process.exit(0);
}
const source = (headFail ? historical.out : readFileSync(join(ROOT, serverPath), 'utf8')).replace(/\r\n/g, '\n');

function gate() {
  let hit, release;
  const entered = new Promise((r) => { hit = r; });
  const blocked = new Promise((r) => { release = r; });
  return { entered, release, async hold() { hit(); await blocked; } };
}
async function until(promise) {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('未進入預定的資料庫操作')), 2500);
    })]);
  } finally {
    clearTimeout(timer);
  }
}
function queued(src, fault) {
  let now = NOW;
  class Clock extends Date { static now() { return now; } }
  const x = loadRanked(src, base(), { with185: true, Date: Clock, fault });
  return { x, advance(ms) { now += ms; } };
}
async function match(x) {
  for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK }, '192.0.2.' + n);
  const m = [...x.api._rqMatches.values()][0];
  assert.ok(m, '沒有配到對手');
  for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
  assert.equal(m.phase, 'create');
  x.data.rooms = [ROOM({ status: 'lobby' })];
  return m;
}
const room = (x, m, roomCode = 'RK12') => x.callAs(U(1), 'POST /api/ranked-match/room', { matchId: m.id, roomCode });
const pollGuest = (x) => x.callAs(U(2), 'POST /api/ranked-match/poll', {});
const report = (x) => x.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'RK12', gameId: 'g1' });

async function settling(src, swap, stripSeats) {
  const start = gate();
  let pause = true;
  const terminal = ROOM();
  if (swap) terminal.seats.reverse();
  const x = loadRanked(src, base({ rankedPairings: [PAIRING({ gameId: null, seatEmails: null })],
    rankedPlayers: [P(1, 1500), P(2, 1500)], rooms: [terminal] }), {
    async fault(c, op, query, point, update) {
      if (pause && c === 'rankedPairings' && op === 'updateOne' && point === 'after' && update?.$set?.status === 'settling') {
        pause = false;
        // 審查補：模擬 v1.97 寫下、沒有座位的結算依據
        if (stripSeats) { const vm = x.data.rankedPairings[0].verdict?.meta; if (vm) delete vm.seatEmails; }
        await start.hold();
      }
    },
  });
  x.seedRooms();
  const pending = report(x);
  try {
    await until(start.entered);
    await x.roomPut('RK12', { data: ROOM({ status: 'playing' }, { phase: 'playing', winner: null }) });
  } finally {
    start.release();
  }
  const r = await until(pending);
  return { http: r.code, scored: r.body.result?.scored, games: x.data.rankedPlayers.map((p) => p.games) };
}

const cases = {
  async S1(src) {
    assert.deepEqual(await settling(src, true), { http: 200, scored: false, games: [20, 20] });
  },
  async S2(src) {
    assert.deepEqual(await settling(src, false), { http: 200, scored: true, games: [21, 21] });
  },
  async R1(src) {
    let fail = true;
    const { x } = queued(src, (c, op, query, point) => {
      if (fail && c === 'rooms' && op === 'findOne' && point === 'before') {
        fail = false;
        throw new Error('暫時無法查房');
      }
    });
    const m = await match(x);
    const first = await room(x, m);
    assert.deepEqual([first.code, first.body.code, x.data.rankedPairings?.length ?? 0], [503, 'ranked-pending', 0]);
    assert.equal((await room(x, m)).body.state, 'hosting');
    assert.equal((await pollGuest(x)).body.state, 'join');
  },
  async R2(src) {
    let lost = true;
    const { x, advance } = queued(src, (c, op, query, point, update) => {
      if (lost && c === 'rankedPairings' && op === 'updateOne' && point === 'after' && update?.$set?.dlv === 1) {
        lost = false;
        throw new Error('交付標記已提交，但未收到確認');
      }
    });
    const m = await match(x);
    advance(24000);
    assert.equal((await room(x, m)).code, 500);
    assert.equal(x.data.rankedPairings[0].dlv, 1);
    advance(4000);   // 已過首次建房的 25 秒，仍在原本的 55 秒上限內。
    assert.equal((await room(x, m)).body.state, 'hosting');
    assert.equal((await pollGuest(x)).body.state, 'join');
    assert.equal(x.data.rankedPairings.length, 1);
  },
  async R3(src) {
    const { x, advance } = queued(src);
    const m = await match(x);
    advance(26000);
    // Claude 審查：先只讓房客輪詢（掃除）——從未回報的建房在首次期限到時就被掃掉，不靠房主之後的回報
    await pollGuest(x);
    assert.equal(m.phase, 'cancelled', '從未回報的建房被延長到驗證上限');
    assert.equal((await room(x, m)).code, 409, '從未回報的建房只有原本的期限');
    assert.equal(m.phase, 'cancelled');
    assert.equal(x.data.rankedPairings?.length ?? 0, 0);
  },
  async R4(src) {
    let fail = true;
    const { x, advance } = queued(src, (c, op, query, point) => {
      if (fail && c === 'rooms' && op === 'findOne' && point === 'before') {
        fail = false;
        throw new Error('暫時無法查房');
      }
    });
    const m = await match(x);
    advance(24000);
    await room(x, m);
    advance(31001);
    const before = x.calls.length;
    assert.equal((await room(x, m)).code, 409);
    assert.ok(!x.calls.slice(before).includes('rooms.findOne'), '到期後仍讀房間');
    assert.equal(x.data.rankedPairings?.length ?? 0, 0);
  },
  async R5(src) {
    const { x } = queued(src);
    const m = await match(x);
    x.data.rooms = [];
    const r = await room(x, m);
    assert.deepEqual([r.code, r.body.code], [409, 'casual-match-room-check']);
  },
  async R6(src) {
    let fail = true;
    const { x, advance } = queued(src, (c, op, query, point) => {
      if (fail && c === 'rooms' && op === 'findOne' && point === 'before') {
        fail = false;
        throw new Error('暫時無法查房');
      }
    });
    const m = await match(x);
    x.data.rooms.push(ROOM({ _id: 'RK22', status: 'lobby' }));
    advance(24000);
    await room(x, m);
    advance(4000);
    assert.equal((await room(x, m, 'RK22')).code, 409);
    // Claude 審查 P3-1：過了首次建房期限又換房號 ⇒ 直接判建房逾時（不讓房主反覆建房、房客空等到 55 秒）；兩個房號都不交付
    assert.equal(m.phase, 'cancelled', '換房號被拒後配對仍留在建房中');
    // Claude 複審 P1b：必須走「建房逾時」整套（房主退出佇列、房客回佇列並收到提示），不可只取消配對
    const guestN = m.hostUid === 'u1' ? 2 : 1;
    assert.ok(!x.api._rqQueue.has(m.hostUid) && !x.api._rqByUid.has(m.hostUid), '房主仍在佇列（只取消、沒判建房逾時）');
    const gp = await x.callAs(U(guestN), 'POST /api/ranked-match/poll', {});
    assert.equal(gp.body.state, 'searching', '房客沒有回到配對佇列');
    assert.equal(gp.body.notice, '對手開房失敗，繼續配對', '房客沒收到對手開房失敗的提示');
    assert.notEqual((await pollGuest(x)).body.state, 'wait-host', '房客還在等房主');
    assert.equal((await room(x, m)).code, 409);
    assert.equal(x.data.rankedPairings?.length ?? 0, 0);
  },
  async R6b(src) {
    // Claude 審查 N1：首次建房期限內，暫時失敗後換房號仍可以（正對照）
    let fail = true;
    const { x, advance } = queued(src, (c, op, query, point) => {
      if (fail && c === 'rooms' && op === 'findOne' && point === 'before') { fail = false; throw new Error('暫時無法查房'); }
    });
    const m = await match(x);
    x.data.rooms.push(ROOM({ _id: 'RK22', status: 'lobby' }));
    advance(10000);
    assert.equal((await room(x, m)).code, 503);
    advance(5000);
    const r = await room(x, m, 'RK22');
    assert.deepEqual([r.code, r.body.state], [200, 'hosting']);
    assert.deepEqual(x.data.rankedPairings.map((p) => p.roomCode), ['RK22']);
  },
  async R7(src) {
    // Claude 審查 P3：房間確定不對（找不到）的 409 會清掉原房標記 ⇒ 回到首次建房期限，房客在 25 秒後就回到排隊（不必多等 30 秒寬限）
    const { x, advance } = queued(src);
    const m = await match(x);
    x.data.rooms = [];
    assert.equal((await room(x, m)).code, 409);
    advance(26000);
    await pollGuest(x);
    assert.equal(m.phase, 'cancelled', '確定失敗後仍延長建房期限');
  },
  async R7b(src) {
    // Claude 審查 M3：房間資料不完整（沒有建立時間）的 409 也一樣清掉原房標記
    const { x, advance } = queued(src);
    const m = await match(x);
    x.data.rooms = [ROOM({ status: 'lobby', createdAt: null })];
    const r = await room(x, m);
    assert.deepEqual([r.code, r.body.code], [409, 'casual-match-room-check']);
    advance(26000);
    await pollGuest(x);
    assert.equal(m.phase, 'cancelled', '資料不完整的確定失敗後仍延長建房期限');
  },
  async S3(src) {
    // Claude 審查：舊版（v1.97）寫入、沒有記座位的結算依據 ⇒ 晚到的開局證據不補認，維持不計分
    assert.deepEqual(await settling(src, false, true), { http: 200, scored: false, games: [20, 20] });
  },
  async R8(src) {
    // Claude 審查：原房（暫時失敗後保留的房號）重送時，讀賽季的等待期間跨過驗證上限 ⇒ 不再讀房間、立刻判逾時
    const k = gate(); let hold = false, failRoom = true;
    const { x, advance } = queued(src, async (c, op, query, point) => {
      if (failRoom && c === 'rooms' && op === 'findOne' && point === 'before') { failRoom = false; throw new Error('暫時無法查房'); }
      if (hold && c === 'rankedSeasons' && point === 'before') { hold = false; await k.hold(); }
    });
    for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK }, '192.0.2.' + n);
    const m = [...x.api._rqMatches.values()][0];
    advance(12000);
    for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
    x.data.rooms = [ROOM({ status: 'lobby' })];
    advance(1000);
    assert.equal((await room(x, m)).code, 503, '前置：暫時失敗、保留原房號');
    advance(53000);   // 驗證上限前 1 秒；賽季快取已過期 ⇒ 會讀一次賽季
    hold = true;
    const pending = room(x, m);
    await until(k.entered);
    advance(2000);    // 讀賽季期間跨過驗證上限
    const before = x.calls.length;
    k.release();
    const r = await until(pending);
    assert.deepEqual([r.code, x.data.rankedPairings?.length ?? 0, m.phase], [409, 0, 'cancelled']);
    assert.ok(!x.calls.slice(before).includes('rooms.findOne'), '過了驗證上限仍讀房間');
  },
  async D1(src) { await disableDuringDelivery(src, 'insertOne'); },
  async D4b(src) {
    // Claude 審查 M35b：把房主（不是房客）移出測試名單 ⇒ 一樣不交付、作廢
    const write = gate();
    const { x } = queued(src, async (c, op, query, point) => { if (c === 'rankedPairings' && op === 'insertOne' && point === 'after') await write.hold(); });
    assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: ['p1@x.com', 'p2@x.com'] } })).code, 200);
    const m = await match(x);
    const pending = room(x, m);
    try {
      await until(write.entered);
      assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: ['p2@x.com'] } })).code, 200);
    } finally { write.release(); }
    const r = await until(pending);
    assert.deepEqual([r.code, x.data.rankedPairings[0].status], [409, 'void']);
  },
  async D4(src) {
    // Claude 審查：總開關關閉、只開放測試名單時，寫入期間把其中一人移出名單 ⇒ 不交付、作廢
    const write = gate();
    const { x } = queued(src, async (c, op, query, point) => { if (c === 'rankedPairings' && op === 'insertOne' && point === 'after') await write.hold(); });
    assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: ['p1@x.com', 'p2@x.com'] } })).code, 200);
    const m = await match(x);
    const pending = room(x, m);
    try {
      await until(write.entered);
      assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: ['p1@x.com'] } })).code, 200);
    } finally { write.release(); }
    const r = await until(pending);
    assert.deepEqual([r.code, x.data.rankedPairings[0].status], [409, 'void']);
  },
  async D2(src) { await disableDuringDelivery(src, 'updateOne'); },
  async D3(src) {
    const { x } = queued(src);
    const m = await match(x);
    assert.equal((await room(x, m)).body.state, 'hosting');
    assert.equal((await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: [] } })).code, 200);
    const before = x.calls.length;
    const replay = await room(x, m);
    assert.deepEqual([replay.code, replay.body.state], [200, 'hosting']);
    assert.equal(x.data.rankedPairings[0].status, 'playing');
    assert.equal(x.calls.length, before);
  },
};

async function disableDuringDelivery(src, operation) {
  const write = gate();
  let deliveryWrites = 0;
  const { x } = queued(src, async (c, op, query, point, update) => {
    if (c === 'rankedPairings' && op === 'updateOne' && point === 'before' && update?.$set?.dlv === 1) deliveryWrites++;
    if (c === 'rankedPairings' && op === operation && point === 'after' && (op === 'insertOne' || update?.$set?.dlv === 1)) await write.hold();
  });
  const m = await match(x);
  const pending = room(x, m);
  try {
    await until(write.entered);
    const r = await x.callAs(ADMIN, 'POST /api/admin/ranked/config', { config: { enabled: false, testers: [] } });
    assert.equal(r.code, 200);
  } finally {
    write.release();
  }
  const r = await until(pending);
  assert.deepEqual([r.code, x.data.rankedPairings[0].status], [409, 'void']);
  assert.equal(deliveryWrites, operation === 'insertOne' ? 0 : 1);
  // Claude 審查 M7／M29：停用取消時雙方都退出配對與佇列（房客不回佇列）
  assert.ok(!x.api._rqQueue.has('u1') && !x.api._rqQueue.has('u2'), '停用後仍有人在佇列');
  assert.ok(!x.api._rqByUid.has('u1') && !x.api._rqByUid.has('u2'), '停用後仍綁著配對');
  const before = x.calls.length;
  assert.equal((await pollGuest(x)).body.roomCode, undefined);
  assert.equal(x.calls.length, before, '停用狀態下的後續輪詢仍有資料庫查詢');
}

let failed = 0;
for (const [name, run] of Object.entries(cases)) {
  try {
    await run(source);
    console.log('PASS ' + name);
  } catch (e) {
    if (!(e instanceof assert.AssertionError)) throw e;
    failed++;
    console.log('FAIL ' + name + '\n' + e.message);
  }
}
const mutations = [
  ['S1', '忽略終局座位順序', "!_rkSameSeats(vm.seatEmails, ev.seatEmails) ? 'seat-changed'", "false ? 'seat-changed'"],
  ['S2', '同座位也判成不符', "!_rkSameSeats(vm.seatEmails, ev.seatEmails) ? 'seat-changed'", "true ? 'seat-changed'"],
  ['R1', '讀取失敗時誤稱查無房間', 'catch (e) { /* v1.98：undefined 為讀取失敗，null 才確認查無房間。 */ }', 'catch (e) { _room = null; }'],
  ['R2', '已開始驗證的原房也只有 25 秒', 'const _rqCreateBy = (m) => m.confirmCode ? _rqConfirmBy(m) : m.deadline;', 'const _rqCreateBy = (m) => m.deadline;'],
  ['R3', '從未回報也可以延長建房期限', 'const _rqCreateBy = (m) => m.confirmCode ? _rqConfirmBy(m) : m.deadline;', 'const _rqCreateBy = (m) => _rqConfirmBy(m);'],
  ['R4', '重試期限不設上限', 'm.confirmCode ? _rqConfirmBy(m) : m.deadline', 'm.confirmCode ? Infinity : m.deadline'],
  ['R5', '查無房間時誤當暫時讀取失敗', 'if (_room === undefined) { m.phase', 'if (!_room) { m.phase'],
  ['R6', '到達首次建房期限後還可換房', '        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }\n', ''],
  ['R7', '確定失敗不清原房標記', "{ if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間'", "{ if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間'"],
  ['S3', '舊依據缺座位也補認', "!Array.isArray(vm.seatEmails) ? 'unbound'", "!Array.isArray(vm.seatEmails) ? _rkBoundBlockReason(vm)"],
  ['R8', '驗證前不擋超過首次建房期限', '        if (now > _rqCreateBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n', ''],
  ['D4', '寫入後只看總開關、不看測試名單', "if (!_rkVisibleFor(cfg, m.a.email) || !_rkVisibleFor(cfg, m.b.email)) {", "if (!cfg.enabled && !cfg.testers.length) {"],
  ['R6', '過了首次期限換房號不取消配對', "        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }", "        if (now > m.deadline && m.confirmCode !== code) return _stale(now);"],
  ['R6', '換房號逾時只取消、不走建房逾時（複審 P1b）', "        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }", "        if (now > m.deadline && m.confirmCode !== code) { _rqCancel(m, now); return _stale(now); }"],
  ['R6b', '期限內也只接受原房號', "        if (now > m.deadline && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }", "        if (m.confirmCode && m.confirmCode !== code) { _rqCreateTimeout(m, now); return _stale(now); }"],
  ['R7b', '資料不完整的確定失敗不清原房標記', "{ if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整", "{ if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '房間資料不完整"],
  ['D4b', '寫入後只檢查房客', "if (!_rkVisibleFor(cfg, m.a.email) || !_rkVisibleFor(cfg, m.b.email)) {", "if (!_rkVisibleFor(cfg, m.b.email)) {"],
  ['D1', '停用取消時房客回佇列', "        for (const player of [m.a, m.b]) _rqDropUser(player.uid, '積分賽目前沒有開放', now);", "        _rqDropUser(m.a.uid, '積分賽目前沒有開放', now); _rqRequeue(m.b, '對手開房失敗，繼續配對', now);"],
  ['D1', '建房寫入後跳過停用檢查', '_rqCheckDelivery(m, _rkCfgCache || cfgR, Date.now());', ''],
  ['D2', '交付標記寫入後跳過停用檢查', '_rqCheckDelivery(m, _rkCfgCache || cfgR, now);', ''],
  ['D3', '停用後拒絕已交付的成功重送', 'if (_rqReplayLive(m.doneAt, now)) return res.json', 'if (_rqReplayLive(m.doneAt, now) && !_rkDisabled(_rkCfgCache)) return res.json'],
];
let mutationFailures = 0;
if (!headFail) {
  for (const [name, description, from, to] of mutations) {
    assert.equal(source.split(from).length, 2, '突變錨點：' + description);
    try {
      await cases[name](source.replace(from, () => to));
      mutationFailures++;
      console.log('SURVIVED ' + name + ' ' + description);
    } catch (e) {
      if (!(e instanceof assert.AssertionError)) throw e;
      console.log('KILLED ' + name + ' ' + description);
    }
  }
}
console.log(`${Object.keys(cases).length - failed} PASS / ${failed} FAIL`);
if (mutationFailures) process.exitCode = 1;
if (!headFail && failed) process.exitCode = 1;
