#!/usr/bin/env node
// v6.761 守衛：積分賽雙方都接受之後沒有「離開」，只能進對戰、要走只能投降；對戰沒開成 ⇒ 自動取消回積分賽頁（不扣分）。
//   A 遮罩按鈕　B 沒開成的各種情況（實跑對戰頁自動配對區塊）　C 投降就是輸　D 一般自動配對不變　Y HEAD-FAIL　Z 突變
// Rule 40：先還原 v6.782 的復盤與投降接線，原版守衛逐字驗證，現行流程由 v6782 實跑。
import { revertV6782IfPresent } from './lib/revert-v6782-replay-choice.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeClock, makePlayer, pageBlockJs } from './lib/casual-match-harness.mjs';
import { transformSync } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'f77904c402db9e872eba581504ed916e9fadc2e5';   // v6.760
const PAGE = normEol(revertV6782IfPresent('src/routes/game/+page.svelte', readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 700)); fail++; } }
const times = (n) => ({ get: () => n-- > 0, set: () => {}, configurable: true });

/** 一位玩家接手一筆雙方都已接受的配對，走到進房。host＝他是不是房主。 */
async function enter(page, { kind = 'ranked', host = true, deckFail = 0, readyFail = 0, firstFail = false, release } = {}) {
  const clock = makeClock(), leaves = [], shared = { rooms: { RKXY: { seats: [{ uid: 'tB' }, { uid: null }], status: 'lobby' } }, seq: 0, pollMs: (s) => (s === 'wait-host' ? 1000 : 0), roomName: () => 'x', firstFail, release };
  Object.defineProperty(shared, 'readyFail', times(readyFail));
  const server = { dbRooms: {}, call: async (k, tk, b) => { if (k === 'leave') leaves.push(b); return { ok: true, view: { casualMatchApi: 1, state: k === 'room' ? 'hosting' : 'idle', matchId: 'm1', waitingCount: 0, opponentNick: '小華' } }; } };
  const A = await makePlayer(await pageBlockJs(page), server, clock, { token: 'tA', email: 'a@x.com', name: '小明' }, shared); assert.ok(!A.err, A.err);
  Object.defineProperty(A.st, 'deckFail', times(deckFail)); A.st.onDeckFail = () => A.api.runEffects();   // 真的頁面：第一次失敗寫了錯誤，重試之前 effect 就會跑
  A.api.takeOver({ uid: 'fbA', deckId: 'd1', deck: { id: 'd1', name: 'd', entries: [{ cardId: '1', count: 60 }] }, name: '小明', firstPref: 'random', kind, cid: 'flow-abc', view: { casualMatchApi: 1, state: host ? 'host' : 'join', roomCode: host ? null : 'RKXY', matchId: 'm1', waitingCount: 0, opponentNick: '小華' } });
  await clock.advance(10);
  const me = host ? 0 : 1, room = (opp, status = 'lobby') => { const s = [null, null]; s[me] = { uid: 'tA' }; s[1 - me] = { uid: opp ? 'tB' : null }; A.api.setSeat(me); A.api.setRoomData({ status, seats: s }); A.api.runEffects(); };
  return { A, clock, leaves, room, calls: A.st.calls, notice: () => A.st.calls.filter((c) => c.startsWith('notice:')).map((c) => c.slice(7)), left: () => A.st.calls.filter((c) => c === 'leaveOnlineGame').length, released: () => A.st.calls.filter((c) => c === 'release').length };
}
/** 自動取消：說明原因、離開房間、告訴伺服器不是玩家自己要走、遮罩拿掉。 */
const aborted = (x, why) => { assert.deepEqual(x.notice(), [why + '，已取消這次配對，可以重新開始。']); assert.equal(x.left(), 1); assert.deepEqual([x.leaves.length, x.leaves.at(-1)?.fail, x.leaves.at(-1)?.matchId], [1, true, 'm1']); assert.equal(x.A.peek().overlay, null); assert.equal(x.A.peek().view, null); };
const running = (x) => { assert.deepEqual(x.notice(), []); assert.equal(x.left(), 0); assert.equal(x.leaves.length, 0); assert.ok(x.A.peek().overlay, '遮罩要留著'); };

const C = {
  /** 遮罩上的「離開」與提示都由同一個條件決定；積分賽只有「還沒進房而且超過 60 秒」才有。 */
  async button(page) {
    const m = /const cmOverlayCanLeave = \$derived\(([^\n]+)\);\n/.exec(page); assert.ok(m); const f = new Function('cmKind', 'onlineStep', 'cmOverlaySecs', 'return ' + m[1]);
    for (const [a, want] of [[['ranked', 'join', 0], false], [['ranked', 'join', 60], false], [['ranked', 'room', 5], false], [['ranked', 'room', 100], false], [['ranked', 'join', 61], true], [['casual', 'join', 0], true], [['casual', 'room', 5], true]]) assert.equal(f(...a), want, a.join());
    const i = page.indexOf('{#if cmRoomOverlay}\n'), ov = page.slice(i, page.indexOf('「找到對手」視窗改由全站', i)); assert.ok(i > 0); assert.equal(ov.split('>離開</button>').length - 1, 1); assert.ok(ov.includes('{#if cmOverlayCanLeave}<div class="form-btns"><button class="btn-sm" onclick={cmLeaveFromOverlay}>離開</button></div>{/if}'));
    assert.match(ov, /\{#if cmOverlayCanLeave\}\{#if cmOverlaySecs \* 1000 >= CM_OVERLAY_LEAVE_HINT_MS[^\n]+cm-wait-hint[^\n]+\{\/if\}\{\/if\}/); assert.equal(page.split('onclick={cmLeaveFromOverlay}').length - 1, 1);
  },
  async timeout(page) {
    for (const host of [true, false]) { const x = await enter(page, { host }); x.room(true); await x.clock.advance(59000); running(x); await x.clock.advance(1500); aborted(x, '對戰沒有開成'); await x.clock.advance(120000); assert.equal(x.left(), 1, '只取消一次'); }
    const y = await enter(page); y.room(true, 'playing'); await y.clock.advance(61000); y.A.api.runEffects(); running(y); assert.equal(y.released(), 0, '已經開打 ⇒ 不可以自動離開（會變成丟下對局）');
    // 手上還是等待中、伺服器其實已經開打（切到背景再回來）⇒ 留著等對戰畫面；真的讓出座位才取消
    let playing = true; const z = await enter(page, { host: false, release: () => !playing }); z.room(true); await z.clock.advance(61000); running(z); await z.clock.advance(30000); running(z); assert.equal(z.released(), 4); playing = false; await z.clock.advance(10000); aborted(z, '對戰沒有開成');
    const w = await enter(page, { host: false, release: () => false }); w.room(true); await w.clock.advance(61000); w.A.api.setGame({ phase: 'setup' }); w.A.api.runEffects(); assert.equal(w.A.peek().overlay, null, '對戰畫面出來 ⇒ 遮罩拿掉'); await w.clock.advance(60000); assert.equal(w.left(), 0); assert.equal(w.released(), 1, '開打後不再查');
    const v = await enter(page, { release: async () => { throw new Error('斷線'); } }); v.room(true); await v.clock.advance(61000); running(v);
  },
  /** 房主等 45 秒：手上的資料可能是舊的，一樣先確認。 */
  async hostWait(page) {
    const x = await enter(page); x.room(false); await x.clock.advance(46000); aborted(x, '對手沒有進房'); assert.equal(x.released(), 1);
    for (const kind of ['ranked', 'casual']) { const y = await enter(page, { kind, release: () => false }); y.room(false); await y.clock.advance(46000); assert.equal(y.left(), 0, kind + '：其實已經開打 ⇒ 不離開'); }
    const c = await enter(page, { kind: 'casual' }); c.room(false); await c.clock.advance(46000); assert.equal(c.left(), 1); assert.deepEqual(c.notice(), []);
  },
  /** 進房後出錯或房間不見：不露出有「離開房間」的房間畫面，60 秒的檢查照常。 */
  async errors(page) {
    const x = await enter(page); x.room(true); x.A.api.setOnlineError('建局逾時診斷 → …'); x.A.api.runEffects(); running(x); await x.clock.advance(61000); aborted(x, '對戰沒有開成');
    const y = await enter(page); y.room(true); y.A.api.setOnlineError('房間不存在或連線中斷'); y.A.api.setRoomGone(true); y.A.api.runEffects(); aborted(y, '房間已經不存在');
    const c = await enter(page, { kind: 'casual' }); c.room(true); c.A.api.setOnlineError('建局失敗'); c.A.api.runEffects(); assert.equal(c.A.peek().overlay, null, '一般自動配對照舊露出房間畫面');
    assert.match(page, /\{#if cmKind === 'ranked' && onlineStep === 'room' && onlineError\}<p class="cm-err">⚠ \{onlineError\}<\/p>\{\/if\}\n\s*\{#if cmStartSlow && onlineStep === 'room'\}<div class="form-btns"><button class="btn-sm" onclick=\{\(\) => \{ location\.href = base \+ '\/game\?mode=online&rkback=' \+ roomCode; \}\}>重新整理<\/button>/);
  },
  async oppLeft(page) {
    for (const host of [true, false]) { const x = await enter(page, { host }); if (host) { x.room(false); running(x); } x.room(true); running(x); x.room(false); aborted(x, '對手離開了'); }
    const y = await enter(page); y.room(true); y.room(false, 'ended'); assert.equal(y.left(), 0, '不是等待中的房間不處理');
  },
  async deck(page) {
    const a = await enter(page, { deckFail: 1 }); a.room(true); running(a); assert.equal(a.A.st.deckSet, 'd1', '再試一次就好 ⇒ 照常進對戰'); assert.equal(a.A.st.ready, true);
    const b = await enter(page, { deckFail: 9 }); aborted(b, '牌組沒有套用成功'); const c = await enter(page, { firstFail: true }); aborted(c, '先後攻設定失敗');
  },
  async ready(page) {
    const a = await enter(page, { readyFail: 1 }); a.room(true); running(a); assert.equal(a.A.st.ready, true);
    const b = await enter(page, { readyFail: 9 }); b.room(true); assert.equal(b.left(), 0, '可能只是回應遺失、其實已經開局 ⇒ 不當場離開'); assert.ok(b.A.peek().overlay); assert.equal(b.leaves.filter((l) => l.report && l.fail).length, 1);
    b.room(true, 'playing'); await b.clock.advance(61000); assert.equal(b.left(), 0); const c = await enter(page, { readyFail: 9 }); c.room(true); await c.clock.advance(61000); assert.equal(c.left(), 1);
  },
};
for (const [k, n] of [['button', 'A 積分賽遮罩沒有「離開」；網路斷了一直確認不到房間才有'], ['timeout', 'B1 進房 60 秒沒開局 ⇒ 確認還是等待中的房間才取消；其實已開打不碰'], ['hostWait', 'B5 房主等 45 秒對手沒進來 ⇒ 一樣先確認'], ['errors', 'B6 進房後出錯、房間不見 ⇒ 不露出「離開房間」'], ['oppLeft', 'B2 對手進來又走了 ⇒ 立刻取消，不用乾等'], ['deck', 'B3 牌組或先後攻寫不進去：先再試一次，仍失敗才取消'], ['ready', 'B4 準備失敗 ⇒ 再試一次，不當場丟下可能已開打的對局']]) await t(n, () => C[k](PAGE));

await t('C 對戰畫面要離開只能投降（桌機、手機同一支），確認後以這一局的 id 棄賽', () => {
  assert.ok(PAGE.includes("{#if mode === 'online' && !isSpectator}\n      <button class=\"small-back\" onclick={surrenderLeave}>🏳 投降離開</button>")); assert.ok(PAGE.includes("else if (mode === 'online') surrenderLeave();"));
  const i = PAGE.indexOf('  async function surrenderLeave() {'), f = PAGE.slice(i, PAGE.indexOf('\n  }\n', i)); assert.ok(f.includes("rkGame ? '現在離開算輸，會扣積分。確定要投降嗎？'") && f.includes('if (game?.id) leaveOnlineGame(game.id);'));
});
await t('D 一般自動配對不變：套牌失敗、逾時都露出房間畫面，不自動離開', async () => {
  const a = await enter(PAGE, { kind: 'casual', deckFail: 1 }); assert.equal(a.left(), 0); assert.equal(a.A.peek().overlay, null); assert.equal(a.A.st.ready, false);
  const b = await enter(PAGE, { kind: 'casual' }); b.room(true); b.room(false); assert.equal(b.left(), 0); b.room(true); await b.clock.advance(61000); assert.equal(b.left(), 0); assert.match(b.A.peek().onlineError, /自動開局逾時/); assert.deepEqual([...a.notice(), ...b.notice()], []);
});
/** 對手的開局封包還在路上，我這邊剛好讓出座位 ⇒ 撞版本重做時不可以開成一局對面沒有人的對戰（實跑 room-oracle 的 oracleTx／startGame／releaseLobbySeat 原文）。 */
const ORA = revertV6782IfPresent('src/lib/game/room-oracle.ts', readFileSync(join(ROOT, 'src/lib/game/room-oracle.ts'), 'utf8'));
async function race(src) {
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return src.slice(i, j).replace(/^export /gm, ''); };
  const js = transformSync(cut('async function oracleTx(', '/**\n * ⭐⭐⭐v6.265') + cut('async function oracleTxFlagged(', 'async function getMyUid') + cut('export async function releaseLobbySeat(', '// <<< v6525') + cut('export async function startGame(', 'export async function pushGameState('), { loader: 'ts' }).code;
  const run = async (seats, leave) => {
    let room = { _version: 5, createdAt: 1, status: 'lobby', gameState: null, seats };
    const put = async (c, n, v) => { await new Promise((r) => setTimeout(r, n.gameState ? 30 : 5)); if (v !== room._version) return { conflict: true }; room = { ...structuredClone(n), _version: v + 1 }; return { ok: true, room: structuredClone(room) }; };
    const mk = (uid) => new Function('oracleGetRoom', 'oracleUpsertRoom', 'isOracleTimeout', 'isOracleUploadBudgetTimeout', 'TX_TIMEOUT_RETRY_MAX', 'ORACLE_SIDEEFFECT_TIMEOUT_MS', 'findMySeatIdx', 'computeMemberUids', 'oracleCurrentUid', js + ';return { releaseLobbySeat, startGame };')(async () => structuredClone(room), put, () => false, () => false, 1, 60000, (s, u) => s.findIndex((x) => x.uid === u), () => [], () => uid);
    const [won, rel] = await Promise.all([mk('op').startGame('A', { id: 'g1' }), leave ? mk('me').releaseLobbySeat('A') : null]); return { won, rel, status: room.status };
  };
  const two = () => [{ uid: 'op', ready: true }, { uid: 'me', ready: true }];
  assert.deepEqual(await run(two(), true), { won: false, rel: true, status: 'lobby' }); assert.deepEqual(await run(two(), false), { won: true, rel: null, status: 'playing' }, '正對照：兩個人都在照常開局');
}
await t('E 開局與讓座同時發生 ⇒ 不會開成對面沒有人的對戰', () => race(ORA));
await t('Y HEAD-FAIL：v6.760', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6761 Y', '由 Z 突變涵蓋'); return; }
  const b = readBaseBlob(ROOT, BASE, 'src/routes/game/+page.svelte'); assert.ok(b.ok); for (const k of Object.keys(C)) await assert.rejects(async () => C[k](normEol(b.out)), undefined, k);
});
await t('Z 突變都要翻紅', async () => {
  const alive = [], mut = async (name, a, b, f) => { assert.equal(PAGE.split(a).length - 1, 1, '錨點不唯一：' + name); try { await f(PAGE.replace(a, () => b)); alive.push(name); } catch { /* 預期 */ } };
  await assert.rejects(() => race(ORA.replace(/      if \(Array\.isArray\(data\.seats\) && data\.seats\.length > 1[^\n]+\n/, '')), undefined, '開局不看座位');
  await mut('積分賽照樣有離開', "$derived(cmKind !== 'ranked' || (onlineStep", "$derived(true || (onlineStep", C.button); await mut('斷線時沒有出口', "(onlineStep !== 'room' && cmOverlaySecs > 60)", 'false', C.button); await mut('進房後也出現', "(onlineStep !== 'room' && cmOverlaySecs > 60)", '(cmOverlaySecs > 60)', C.button);
  await mut('逾時不取消', "{ void cmRankedStartCheck('對戰沒有開成'); return; }", '{ return; }', C.timeout); await mut('不看伺服器就取消', 'await releaseLobbySeat(code).catch(() => false));', 'true);', C.timeout); await mut('開打也去讓座位', "roomData?.status !== 'playing' && await", 'await', C.timeout);
  await mut('只看一次', 'cmOverlayTimer = setTimeout(cmOverlayFire, 10000);', '', C.timeout); await mut('房主直接離開', "{ void cmRankedStartCheck('對手沒有進房'); return; }", "{ cmRankedAbort('對手沒有進房'); return; }", C.hostWait); await mut('一般配對房主直接離開', "if (!(await releaseLobbySeat(_code).catch(() => false)) || roomCode !== _code) return;", '', C.hostWait);
  await mut('出錯就露出房間畫面', "if (cmKind === 'ranked' && cmRoomOverlay?.inRoom && onlineStep === 'room') return", "if (false) return", C.errors); await mut('房間不見不處理', "if (roomGone) { untrack", 'if (false) { untrack', C.errors); await mut('套牌失敗一次就露出房間畫面', "if (cmKind === 'ranked' && cmRoomOverlay?.inRoom && onlineStep === 'room') return", "if (false) return", C.deck);
  await mut('當成玩家自己離開', "    cmStop(false, true, 'fail');\n    leaveOnlineGame()", "    cmStop(false, true);\n    leaveOnlineGame()", C.timeout); await mut('不離開房間', "    cmStop(false, true, 'fail');\n    leaveOnlineGame().catch(() => { /* noop */ });", "    cmStop(false, true, 'fail');", C.timeout);
  await mut('對手還沒進來就取消', 'else if (cmOppSat === roomCode) untrack', 'else untrack', C.oppLeft); await mut('對手走了不處理', 'else if (cmOppSat === roomCode) untrack', 'else if (false) untrack', C.oppLeft);
  await mut('套牌不再試', "if (!ok && cmKind === 'ranked' && !_stale()) ok = await handleSetDeck(_hd);", '', C.deck); await mut('準備失敗當場離開', '() => false)) && !_stale()) cmReportFault();', "() => false)) && !_stale()) cmRankedAbort('x');", C.ready); await mut('準備不再試', "if (await setSeatReady(roomCode, true).then(() => true, () => false) || _stale()) return;", '', C.ready);
  assert.deepEqual(alive, []);
});
console.log(`\n=== v6.761（積分賽接受後不能離開）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
