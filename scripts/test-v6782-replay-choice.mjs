// v6.782 雙方同意才互看，投降沿用現有交易，分帳號存檔。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { build, transformSync } from 'esbuild';
import { pwLaunch } from './lib/pw.mjs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => normEol(readFileSync(join(root, path), 'utf8'));
const game = 'src/routes/game/+page.svelte';
const oracle = 'src/lib/game/room-oracle.ts';
const policy = 'src/lib/game/replay-policy.ts';
const store = 'src/lib/game/replay-store.ts';
const base = '0537c504ae0e788f5014b7300e730e56b18e2a7e';
const page = read(game);
const room = read(oracle);
const cut = (s, start, end) => {
  const i = s.indexOf(start), j = s.indexOf(end, i);
  assert.ok(i >= 0 && j > i, start);
  return s.slice(i, j).replace(/^export /gm, '');
};
const js = s => transformSync(s, { loader: 'ts' }).code;
const bundle = async (code, platform = 'node') => (await build({
  stdin: { contents: code, loader: 'ts', resolveDir: join(root, 'src/lib/game') },
  platform, bundle: true, write: false, format: platform === 'node' ? 'esm' : 'iife',
})).outputFiles[0].text;
const mod = async s => import('data:text/javascript;base64,' + Buffer.from(await bundle(s)).toString('base64'));
const P = await mod(read(policy));
const R = await mod("export * from './replay-record';");
const seat = (uid, replayShare) => ({ uid, replayShare, role: uid === 'a' ? 'p1' : 'p2', deckEntries: [{ count: 60 }] });
const state = () => ({
  id: 'g1', phase: 'playing', turn: 1, activePlayerIndex: 0, log: [],
  players: ['a', 'b'].map(name => ({
    name, hand: [{ cardId: name + 'hand', iid: name + 'h' }],
    deck: [{ cardId: name + 'deck', iid: name + 'd' }],
    prizes: [{ cardId: name + 'prize', iid: name + 'p' }], discard: [],
  })),
});
const checks = [];
function check(name, f) { checks.push([name, f]); }
const storage = new Map();
globalThis.localStorage = { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) };

check('本機設定預設開啟、依帳號分隔', () => {
  assert.equal(P.readReplayShare('a'), true);
  assert.equal(P.writeReplayShare('a', false), true);
  assert.equal(P.readReplayShare('a'), false);
  assert.equal(P.readReplayShare('b'), true);
  assert.equal(P.readReplayShare(''), false);
});
function consent(lib) {
  const allowed = (ranked, seats) => lib.maySeeOpponentReplay(ranked, lib.agreedReplayShare(seats));
  lib.setReplayRevealOppPref(undefined);
  lib.setReplayRevealRankedPref(undefined);
  for (const ranked of [false, true]) {
    for (const a of [true, false, undefined, 'true']) for (const b of [true, false, undefined]) {
      assert.equal(allowed(ranked, [seat('a', a), seat('b', b)]), a === true && b === true);
    }
    assert.equal(allowed(ranked, undefined), false);
  }
  const both = [seat('a', true), seat('b', true)];
  lib.setReplayRevealOppPref(false);
  assert.equal(allowed(false, both), false);
  assert.equal(allowed(true, both), false);
  lib.setReplayRevealRankedPref(true);
  assert.equal(allowed(true, both), true);
  lib.setReplayRevealOppPref(true);
  lib.setReplayRevealRankedPref(false);
  assert.equal(allowed(true, both), false);
  lib.setReplayRevealRankedPref(undefined);
}
check('雙方都開才公開，缺欄位與後台關閉一律遮蔽', () => consent(P));
const roomCode = js(cut(room, 'export async function setSeatReady(', 'export async function setSeatFirstChoice(')
  + cut(room, 'export async function leaveRoom(', '// ── Rematch')
  + cut(room, 'export async function startGame(', 'export async function pushGameState('));
const pageCode = js(cut(page, '  async function surrenderLeave()', '  async function tForfeitAndLeave()'));
const recordCode = js(cut(page, '  function onReplayGameState(', '  async function downloadLastReplay()'));
function setup({ ranked = true, flags = [true, true], player = 0, fail = false } = {}) {
  const uid = player ? 'b' : 'a';
  const db = { status: 'playing', createdAt: 10, seats: [seat('a', flags[0]), seat('b', flags[1])], gameState: state() };
  db.gameState.replayShared = P.agreedReplayShare(db.seats);
  const calls = { writes: 0, leaves: 0, alerts: 0, confirm: 0, saved: [], progress: [] };
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const h = new Function('R', 'P', 'db', 'calls', 'uid', 'player', 'ranked', 'wait', 'fail', `
    const {createReplayRecorder, recordStep, stepsForStorage, finalizeReplay} = R;
    const {maySeeOpponentReplay, agreedReplayShare} = P;
    let game = db.gameState, roomData = db, roomCode = 'R', replayOwner = uid, rankedSurrenderId = '';
    const rkGame = ranked, myPlayerIndex = player, mode = 'online', isTournament = false, canAct = true;
    const aiPlayerIndex = null, VERSION = 'test', gameClockNow = () => 123;
    const getMyUid = async () => uid, oracleCurrentUid = () => uid, oracleGetRoom = async () => db;
    const findMySeatIdx = (s, u) => s.findIndex(x => x.uid === u), countDeckCards = () => 60, computeMemberUids = () => [];
    const oracleTx = async (_, fn) => { await wait; if (fail) throw Error('斷線'); Object.assign(db, fn(db)); calls.writes++; return db; };
    const console = { warn() {} };
    const oracleTxFlagged = async (_, fn) => {
      let marked = false;
      const mark = () => { marked = true; };
      fn(db, mark);
      db.seats[1].replayShare = false;
      return { room: fn(db, mark), marked };
    };
    const ORACLE_SIDEEFFECT_TIMEOUT_MS = 60000;
    const uiConfirm = async () => { calls.confirm++; return true; }, uiAlert = () => calls.alerts++;
    const leaveOnlineGame = id => { calls.leaves++; calls.gid = id; game = null; };
    const replayFetchOppArchetype = () => {}, replayMyDeckName = () => null, loadInProgress = async () => null;
    const saveInProgress = (_, steps, owner) => calls.progress.push({steps, owner});
    const saveReplay = async (data, owner) => { calls.saved.push({data, owner}); return 'saved'; };
    let _replayRec = null, replaySession = null, _replayLastHalf = '', _replayDecks, _replayFinalizedId = '', _replayResumedId = '';
    let lastSavedReplay = null, lastReplayStored = false, replaySaveState = '';
    ${roomCode}
    ${pageCode}
    ${recordCode}
    return { ready: setSeatReady, start: startGame, surrender: surrenderLeave, frame: () => onReplayGameState(game),
      current: () => game, swap: () => { game = {...game,id:'g2'}; }, switchOwner: () => {replayOwner='other';} };
  `)(R, P, db, calls, uid, player, ranked, wait, fail);
  return {h, db, calls, release};
}
check('同一筆準備交易寫入公開設定，取消即清掉', async () => {
  const {h, db, calls, release} = setup();
  db.status = 'lobby'; db.gameState = null; release();
  await h.ready('R', true, true); assert.equal(db.seats[0].replayShare, true);
  await h.ready('R', false, true); assert.equal(db.seats[0].replayShare, false);
  await h.ready('R', true, false); assert.equal(db.seats[0].replayShare, false);
  assert.equal(calls.writes, 3);
});
check('建局重試採用最新同意狀態，開打後禁止改寫準備', async () => {
  const {h, db, release} = setup();
  release();
  await assert.rejects(h.ready('R', true, true), /對戰已開始/);
  db.status = 'lobby'; db.gameState = null;
  const g = state();
  assert.equal(await h.start('R', g), true);
  assert.equal(g.replayShared, false);
});
check('積分賽投降只寫一次，保留結算，兩邊的暫存與終盤一致', async () => {
  for (const player of [0, 1]) for (const flags of [[true,true],[false,true],[true,false]]) {
    const {h, calls, release} = setup({player, flags});
    h.frame();
    const p = h.surrender(); await Promise.resolve(); await h.surrender(); release(); await p;
    assert.equal(calls.writes, 1); assert.equal(calls.leaves, 0);
    assert.equal(h.current().phase, 'game-over'); assert.equal(h.current().winner, 1 - player);
    h.frame(); h.frame();
    assert.equal(calls.saved.length, 1);
    const {data, owner} = calls.saved[0];
    assert.equal(owner, player ? 'b' : 'a');
    assert.equal(data.meta.result, 'loss'); assert.equal(data.meta.revealed, flags.every(Boolean));
    for (const s of [calls.progress[0].steps[0].state, data.snapshots[0].state, data.finalState]) {
      for (const zone of ['hand','deck','prizes']) {
        assert.equal(s.players[player][zone][0].cardId, state().players[player][zone][0].cardId);
        assert.equal(s.players[1-player][zone][0].cardId, flags.every(Boolean) ? state().players[1-player][zone][0].cardId : R.HIDDEN_CARD_ID);
      }
    }
  }
});
check('一般對戰仍直接離開，投降失敗或換局不覆寫現況', async () => {
  const casual = setup({ranked:false}); await casual.h.surrender();
  assert.equal(casual.calls.leaves, 1); assert.equal(casual.calls.gid, 'g1');
  const failed = setup({fail:true}); failed.release(); await failed.h.surrender();
  assert.equal(failed.h.current().phase, 'playing'); assert.equal(failed.calls.alerts, 1);
  for (const act of ['swap','switchOwner']) {
    const {h, release} = setup(); const p = h.surrender(); await Promise.resolve(); await Promise.resolve();
    h[act](); release(); await p; assert.equal(h.current().phase, 'playing');
  }
});
check('帳號切換不沿用前一人的進度，本局仍可存檔', () => {
  const {h, calls} = setup();
  h.frame();
  h.switchOwner(); h.frame();
  assert.deepEqual(calls.progress.map(p => p.owner), ['a','other']);
  assert.equal(calls.progress[1].steps.length, 1);
});
check('錦標賽建立、報名與補報名共用上方先後攻', () => {
  const form = cut(page, '<BattleTabs active="tournament"', '<BattleTabs active="game"');
  assert.equal((form.match(/coinPrefLabel\(tCoinPref\)/g) ?? []).length, 2);
  assert.ok(!form.includes('<FirstPrefPicker'));
  assert.ok(form.includes('options={FIRST_PREF_TOURN} pref={tCoinPref}'));
  for (const route of ['/propose', '/register', '/register-and-checkin']) {
    assert.ok(page.split("tApi('" + route + "', ")[1].split('});')[0].includes('coinPref: tCoinPref'));
  }
});
check('帳號分區：同局不互蓋，進度、下載、刪除都隔離', async () => {
  const code = await bundle("import * as S from './replay-store'; window.S = S;", 'browser');
  const browser = await pwLaunch('v6782 帳號分區');
  if (!browser) return;
  try {
    const pg = await browser.newPage();
    await pg.route('**/*', r => r.fulfill({body:'<body></body>', contentType:'text/html'}));
    await pg.goto('http://localhost/'); await pg.addScriptTag({content:code});
    const g = state(), rec = R.createReplayRecorder(g.id);
    R.recordStep(rec, g);
    const data = R.finalizeReplay({rec, finalState:{...g,phase:'game-over', winner:1}, online:true, seat:0, ai:false, revealOpp:false, now:1, appVersion:'1'});
    const result = await pg.evaluate(async d => {
      const S = window.S;
      await S.saveInProgress('g1', d.snapshots, 'a');
      const hidden = await S.loadInProgress('g1','b');
      const id = await S.saveReplay(d,'a');
      const before = await S.loadReplay(id,'b');
      await S.deleteReplay(id,'b');
      const ours = await S.loadReplay(id,'a');
      const list = await S.listReplays('b');
      const after = await S.loadInProgress('g1','a');
      return [hidden, !!id, before, ours?.meta.revealed, list.length, after];
    }, data);
    assert.deepEqual(result, [null,true,null,false,0,null]);
  } finally { await browser.close(); }
});
check('舊版缺雙方同意、分區及投降結算，三項均會紅', () => {
  if (!hasBaseCommit(root, base)) {
    shallowSkip('v6782 HEAD-FAIL', '由現行行為與突變涵蓋');
    return;
  }
  const prev = path => readBaseBlob(root, base, path).out;
  for (const [path, marker] of [[policy,'maySeeOpponentReplay'], [store,"DB_NAME + ':' + owner"], [game,'await surrenderRanked(gid)']]) {
    assert.ok(read(path).includes(marker)); assert.ok(!prev(path).includes(marker));
  }
});
check('五個反例：單方公開、缺欄位、強制公開、跳過後台、忽略積分賽設定', async () => {
  for (const [a,b] of [
    ['&& seats?.[1]?.replayShare === true',''],
    ['seats?.[0]?.replayShare === true','seats?.[0]?.replayShare !== false'],
    ['return agreed === true','return true || agreed === true'],
    ['&& replayRevealsOpponent(ranked)',''],
    ['return ranked && _ranked !== null','return false && _ranked !== null'],
  ]) {
    assert.ok(read(policy).includes(a));
    const m = await mod(read(policy).replace(a,b));
    assert.throws(() => consent(m), assert.AssertionError);
  }
});
let failed = 0;
for (const [name, fn] of checks) {
  try { await fn(); console.log('通過 ' + name); }
  catch (e) { failed++; console.error('失敗 ' + name, String(e).slice(0, 320)); }
}
console.log('=== SCRIPT-END v6782-replay-choice ===');
if (failed) process.exitCode = 1;
