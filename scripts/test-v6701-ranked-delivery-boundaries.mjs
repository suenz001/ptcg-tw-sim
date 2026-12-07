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
    assert.equal((await room(x, m)).body.state, 'hosting');
    assert.deepEqual(x.data.rankedPairings.map((p) => p.roomCode), ['RK12']);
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
  async S3(src) {
    // Claude 審查：舊版（v1.97）寫入、沒有記座位的結算依據 ⇒ 晚到的開局證據不補認，維持不計分
    assert.deepEqual(await settling(src, false, true), { http: 200, scored: false, games: [20, 20] });
  },
  async R8(src) {
    // Claude 審查：讀賽季的等待期間跨過首次建房期限 ⇒ 不進入驗證、不寫入（不可以拖到 55 秒的驗證上限才擋）
    const k = gate(); let hold = false;
    const { x, advance } = queued(src, async (c, op, query, point) => { if (hold && c === 'rankedSeasons' && point === 'before') { hold = false; await k.hold(); } });
    for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK }, '192.0.2.' + n);
    const m = [...x.api._rqMatches.values()][0];
    advance(12000);   // 接受前賽季快取已有 12 秒
    for (const n of [1, 2]) await x.callAs(U(n), 'POST /api/ranked-match/accept', { matchId: m.id, accept: true });
    x.data.rooms = [ROOM({ status: 'lobby' })];
    advance(24000);   // 建房期限前 1 秒；賽季快取已過期 ⇒ 會讀一次賽季
    hold = true;
    const pending = room(x, m);
    await until(k.entered);
    advance(2000);    // 讀賽季期間跨過首次建房期限
    k.release();
    const r = await until(pending);
    assert.deepEqual([r.code, x.data.rankedPairings?.length ?? 0, m.phase], [409, 0, 'cancelled'], '跨過首次建房期限沒有立刻判逾時（房客要等掃除）');
  },
  async D1(src) { await disableDuringDelivery(src, 'insertOne'); },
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
  ['R6', '到達首次建房期限後還可換房', 'if (now > m.deadline && m.confirmCode !== code) return _stale(now);', ''],
  ['R7', '確定失敗不清原房標記', "{ if (m.phase === 'verifying') m.phase = 'create'; m.confirmCode = null; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間'", "{ if (m.phase === 'verifying') m.phase = 'create'; return res.status(409).json({ ..._rqView(me.uid, cfg, now), error: '找不到剛建立的房間'"],
  ['S3', '舊依據缺座位也補認', "!Array.isArray(vm.seatEmails) ? 'unbound'", "!Array.isArray(vm.seatEmails) ? _rkBoundBlockReason(vm)"],
  ['R8', '驗證前不擋超過首次建房期限', '        if (now > _rqCreateBy(m)) { _rqCreateTimeout(m, now); return _stale(now); }\n', ''],
  ['D4', '寫入後只看總開關、不看測試名單', "if (!_rkVisibleFor(cfg, m.a.email) || !_rkVisibleFor(cfg, m.b.email)) {", "if (!cfg.enabled && !cfg.testers.length) {"],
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
