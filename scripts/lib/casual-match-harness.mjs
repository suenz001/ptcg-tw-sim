// 休閒「⚡ 自動配對」守衛共用的 harness（v6.645 起；v6.646 抽出成共用 lib，test-v6645／test-v6646 都用這一份，Rule 38）
//   makeClock：假時鐘＋計時器；makeServer：接上 server_admin_patch.js 真的 v185-casual-automatch 區塊；
//   pageBlockJs：把 +page.svelte 的 v6645-casual-automatch 腳本區塊轉成可執行 JS（esbuild 去型別、runes 換成一般變數）；
//   makePlayer：一位玩家（假的房間模組與座位操作，記錄呼叫）。
import { flowSrc } from './match-flow-src.mjs';   // ⭐v6.753
import { build, transform } from 'esbuild';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
// ⭐v6.752 輪詢席位用真的那一份（頁面 import 它）
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const slotJs = (await transform(readFileSync(join(ROOT, 'src/lib/casual-match/poll-slot.ts'), 'utf8'), { loader: 'ts' })).code;
const SLOT = await import('data:text/javascript;base64,' + Buffer.from(slotJs).toString('base64'));
// ⭐v6.755 排隊與「找到對手」搬到全站共用的管理員（match-hub.ts）⇒ 用真的那一份接起來；頁面還沒有 matchHub 的舊版本（HEAD-FAIL）照舊
const HUB = await import('data:text/javascript;base64,' + Buffer.from((await build({ stdin: { contents: "export { createMatchHub } from './src/lib/casual-match/match-hub.ts';", resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent' })).outputFiles[0].text).toString('base64'));
export const blockOf = (src, tag) => { const i = src.indexOf('// >>> ' + tag), j = src.indexOf('// <<< ' + tag); return i >= 0 && j > i ? src.slice(i, j) : ''; };

// ── 假時鐘＋計時器（兩個玩家與伺服器共用）
export function makeClock() {
  const c = { t: 1_800_000_000_000, q: [], seq: 0 };
  c.setTimeout = (fn, ms) => { const id = ++c.seq; c.q.push({ id, at: c.t + (ms || 0), fn }); return id; };
  c.clearTimeout = (id) => { c.q = c.q.filter((x) => x.id !== id); };
  c.advance = async (ms) => {
    const end = c.t + ms;
    for (;;) {
      c.q.sort((a, b) => a.at - b.at);
      const nx = c.q[0];
      if (!nx || nx.at > end) break;
      c.q.shift(); c.t = nx.at;
      await nx.fn();
      for (let k = 0; k < 20; k++) await Promise.resolve();
    }
    c.t = end;
    for (let k = 0; k < 20; k++) await Promise.resolve();
  };
  return c;
}

// ── 真的伺服器區塊
export function makeServer(sapSrc, clock) {
  const blk = flowSrc(sapSrc) + blockOf(sapSrc, 'v185-casual-automatch');
  const routes = {};
  const app = { post: (p, f) => { routes[p] = f; }, get: () => {} };
  const ids = { tA: { uid: 'fA', email: 'a@x.com', verified: true }, tB: { uid: 'fB', email: 'b@x.com', verified: true } };
  const dbRooms = {};
  const db = { collection: (name) => ({ find: () => ({ limit: () => ({ toArray: async () => [] }) }), findOne: async (q) => (name === 'rooms' ? dbRooms[q._id] ?? null : null) }) };
  let err = null;
  try { new Function('app', 'tournIdentity', 'tournDeckIssue', 'db', 'FR_COLL', 'Date', blk)(app, async (r) => ids[r.headers.authorization] || { error: 'x', code: 401 }, () => null, db, 'friendships', { now: () => clock.t }); } catch (e) { err = e.message; }
  const calls = [];
  async function call(path, token, body) {
    calls.push({ path, token });
    const f = routes['/api/casual-match/' + path];
    if (!f) return { ok: false, message: '伺服器尚未支援自動配對', code: 'unsupported', status: 404 };
    let status = 200, out = null;
    const res = { status: (c) => { status = c; return res; }, json: (o) => { out = o; return res; } };
    await f({ headers: { authorization: token }, body: body || {} }, res);
    if (!out || out.casualMatchApi !== 1) return { ok: false, message: '伺服器尚未支援自動配對', code: 'unsupported', status };
    if (status >= 400) return { ok: false, message: out.error, code: out.code, status };
    return { ok: true, view: out };
  }
  return { call, calls, ok: !!blk && !err, err, dbRooms };
}

// ── 把頁面腳本區塊變成可執行的「一個玩家」
export async function pageBlockJs(pageSrc) {
  const blk = blockOf(pageSrc, 'v6645-casual-automatch');
  if (!blk) return null;
  let code = blk
    .replace(/\$state\.snapshot\(/g, '(').replace(/\$state<[^>]*?>\(/g, '(').replace(/\$state\(/g, '(')
    .replace(/const cmActive = \$derived\(([\s\S]*?)\);\n/, 'const __cmActive = () => ($1);\n')
    // ⭐v6.742（Rule 40，意圖不變）：積分賽入口 rkEntry 改成 $derived（線上大廳就是正式入口）⇒ 跟 cmActive 一樣轉成函式；
    //   替身給 isTournament: true ⇒ 入口關閉、不發積分賽請求，一般自動配對的流程與斷言一個字都不改（積分賽入口由 test-v6742 驗）。
    .replace(/const rkEntry = \$derived\(([^\n]*)\);\n/, 'const __rkEntry = () => ($1);\n')
    .replace(/onDestroy\(\(\) => cmStop\(true\)\);/, '__onDestroy(() => cmStop(true));')
    .replace(/\$effect\(/g, '__effect(');
  code = code.replace(/\bcmActive\b/g, '__cmActive()');
  code = code.replace(/\brkEntry\b/g, '__rkEntry()');
  const r = await transform(code, { loader: 'ts' });
  return r.code;
}
export async function makePlayer(js, server, clock, me, shared) {
  const st = { effects: [], vis: null, calls: [], seat: null, ready: false, deckSet: null, rooms: shared.rooms, onlineError: '', onlineStep: 'join', roomCode: '', amIHost: false, destroy: null, left: [] };
  const DECKS = [{ id: 'd1', name: '我的牌組', entries: [{ cardId: '1', count: 60 }], coinPref: 'first' }, { id: 'bad', name: '59張', entries: [{ cardId: '1', count: 59 }] }, { id: 'd2', name: '沒設先後攻', entries: [{ cardId: '1', count: 60 }] }, { id: 'd3', name: '偏好後攻', entries: [{ cardId: '1', count: 60 }], coinPref: 'second' }, { id: 'd4', name: '亂值', entries: [{ cardId: '1', count: 60 }], coinPref: 'opponent' }];
  const env = {
    casualMatchAvailable: () => true,
    casualMatchPollMs: shared.pollMs,
    casualMatchJoin: (en, dn, name) => server.call('join', me.token, { deckEntries: en, deckName: dn, name }),
    casualMatchPoll: () => server.call('poll', me.token),
    casualMatchAccept: (mid, a) => server.call('accept', me.token, { matchId: mid, accept: a }),
    casualMatchReportRoom: async (mid, code) => { const r = await server.call('room', me.token, { matchId: mid, roomCode: code }); if (shared.onReport) await shared.onReport(me); return r; },
    casualMatchLeave: (o) => server.call('leave', me.token, o),
    casualMatchRoomName: shared.roomName,
    newMatchFlow: () => ({ who: { uid: me.token }, cid: 'flow' + (++clock.seq) }), MATCH_ACCOUNT_CHANGED: 'account-changed', createPollSlot: () => SLOT.createPollSlot(() => clock.t),   // ⭐v6.752
    countDeckCards: (en) => en.reduce((s, e) => s + e.count, 0),
    normalizeDeckCoinPref: shared.normalizeDeckCoinPref ?? ((x) => x),   // v6.646 起 test-v6646 傳入真的 coin-pref.ts（審查：mock 會讓亂值照單全收）
    casualVerGate: async (k, act) => { st.calls.push('gate:' + k); return false; },
    createRoom: async (name, host, undo, visible, extra) => { if (shared.createGate) await shared.createGate; const code = 'R' + (++shared.seq) + 'XY'; shared.rooms[code] = { name, host, undo, visible, extra, seats: [{ uid: me.token }, { uid: null }], status: 'lobby' }; server.dbRooms[code] = { status: 'lobby', seats: [{ email: me.email }] }; st.calls.push('createRoom'); if (shared.onCreate) await shared.onCreate(me); return code; },
    joinRoom: async (code, name) => { if (shared.joinGate) await shared.joinGate; const r = shared.rooms[code]; if (!r) throw new Error('找不到房間'); const idx = r.seats[1].uid ? 2 : 1; r.seats[idx] = { uid: me.token }; st.calls.push('joinRoom:' + code); return r; },
    findMySeatIdx: (seats, uid) => seats.findIndex((x) => x && x.uid === uid),
    oracleAuth: async () => ({ uid: me.token }),
    __effect: (f) => { st.effects.push(f); },
    leaveRoom: async (code) => { st.left.push(code); },
    releaseOldLobbyRooms: () => {},
    releaseLobbySeat: async (code) => { st.calls.push('release'); return shared.release ? shared.release(code) : true; },   // ⭐v6.761 伺服器上還是等待中的房間才讓出座位
    startRoomSubscription: () => { st.calls.push('subscribe'); },
    setIdleTimeout: async () => {}, rankedIdleMinutes: () => 3,
    _readLastIdle: () => 60,
    _readLastFirstPref: () => (shared.lastPref ?? 'random'),
    _saveFirstPref: (p) => { st.calls.push('save:' + p); },
    setSeatFirstChoice: async (code, cp) => { if (shared.firstFail) throw new Error('寫入失敗'); st.calls.push('first:' + cp); },
    setSeatReady: async (code, v) => { if (shared.readyFail) throw new Error('寫入失敗'); st.ready = v; st.calls.push('ready:' + code); },
    leaveOnlineGame: async () => { st.calls.push('leaveOnlineGame'); st.onlineStep = 'join'; },
    __onDestroy: (f) => { st.destroy = f; },
    setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout,
    window: { addEventListener: (ev, f) => { if (ev === 'pagehide') st.pagehide = f; }, removeEventListener: () => {} },
    document: { title: 'PTCG', visibilityState: 'visible', addEventListener: (ev, f) => { st.vis = f; }, removeEventListener: () => {} },
    // ⭐v6.693（Rule 40，意圖不變）：積分賽 B 版在同一個腳本區塊裡加了 cmKind 與積分賽入口（v6693-ranked-queue），
    //   它在頁面上讀 ranked-api 的四個函式與 firebaseUser。這裡給「沒帶 ?ranked=1」的替身（入口關閉、不發請求），
    //   一般自動配對的流程與斷言一個字都不改；積分賽本身由 test-v6693 實跑。
    rankedEntryRequested: () => false,
    saveRankedNotice: (t) => { st.calls.push('notice:' + t); },   // ⭐v6.761 積分賽對戰沒開成 ⇒ 回積分賽頁的說明（一般自動配對不會呼叫）
    isTournament: true, isTReplay: false,   // ⭐v6.742 見 pageBlockJs 的說明（rkEntry 永遠為假；mode 替身本來就有）
    rankedStatus: async () => { st.calls.push('rankedStatus'); return null; },
    rankedReport: async () => { st.calls.push('rankedReport'); return { ok: false, status: 0, result: null, error: '' }; },
    rankedResultText: () => '',
    rankedBind: async () => { st.calls.push('rankedBind'); return false; },   // ⭐v6.694 同上（開局登記；一般配對永遠不會呼叫）
  };
  // ⭐v6.755 真的管理員；雙方都接受 ⇒ 交給頁面的 cmTakeOver 接手（正式站的接線在 match-hub-live.ts）
  const useHub = js.includes('cmTakeOver'); let hubView = { casual: null, ranked: null }, inst;
  const hub = useHub ? HUB.createMatchHub({ begin: () => env.newMatchFlow(), join: (k, m) => env.casualMatchJoin(m.deck.entries, m.deck.name, m.name), poll: () => env.casualMatchPoll(), pollBoth: async () => ({ both: false }), accept: (k, id, ok) => env.casualMatchAccept(id, ok),
    leave: (k, keepalive, flow, auto) => { void env.casualMatchLeave({ keepalive, flow, auto, fail: false }); }, pollMs: shared.pollMs, setTimer: clock.setTimeout, clearTimer: clock.clearTimeout, now: () => clock.t, onChange: (v) => { hubView = v; env.document.title = v.casual?.state.view?.state === 'found' ? '⚔️ 找到對手！' : 'PTCG'; }, onFound: () => { st.calls.push('sfx'); }, onEnter: (h) => { inst.api.takeOver(h); hub.entered(); } }) : null;
  Object.assign(env, { matchHub: hub, startMatch: (k, m) => hub.start(k, m), setMatchHost: () => {} });
  const names = Object.keys(env);
  const body = `
    let isAnonymous = __anon, myName = __name, myDeckId = '', myOldRooms = [], myUid = null, mode = 'online';
    const allDecks = __decks; let cmPlaying = false, onlineLoading = false, friendBusy = false;
    const __st = __S;
    let mySeatIdx = -1; const untrack = (f) => f(); let roomData = null, game = null, roomGone = false, firebaseUser = { uid: 'fbA' };
    // Rule 40：準備時多帶本機復盤選擇，替身只提供測試帳號的偏好。
    const replayOwner = firebaseUser.uid, readReplayShare = uid => uid === replayOwner;
    Object.defineProperty(__st, 'roomCodeLive', { get: () => roomCode });
    let roomCode = '', onlineError = '', amIHost = false, onlineStep = 'join';
    async function handleSetDeck() { onlineError = ''; if (__st.deckFail) { onlineError = '設定牌組失敗'; __st.onDeckFail?.(); return false; } __st.deckSet = myDeckId; return true; }
    ${js}
    return {
      api: { cmAccountCheck: typeof cmAccountCheck === 'undefined' ? undefined : cmAccountCheck, cmStart, cmStop, cmAnswer: typeof cmAnswer === 'undefined' ? undefined : cmAnswer, takeOver: typeof cmTakeOver === 'undefined' ? undefined : cmTakeOver, setDeck: (id) => { if (typeof cmPickDeck === 'function') cmPickDeck(id); else cmDeckId = id; }, setGame: (g) => { game = g; }, setFirstPref: (v) => { cmFirstPref = v; }, setOnlineStep: (v) => { onlineStep = v; }, setRoomGone: (v) => { roomGone = v; }, setOnlineError: (v) => { onlineError = v; }, setCmError: (v) => { cmError = v; }, leaveOverlay: () => (typeof cmLeaveFromOverlay === 'function' ? cmLeaveFromOverlay() : null), setAnon: (v) => { isAnonymous = v; }, setRoomData: (r) => { roomData = r; }, setSeat: (i) => { mySeatIdx = i; }, setMode: (m) => { mode = m; }, runEffects: () => { for (const f of __st.effects) f(); } },
      peek: () => ({ view: cmView, err: cmError, notice: cmNotice, roomCode, amIHost, onlineStep, onlineError, active: __cmActive(), overlay: typeof cmRoomOverlay === 'undefined' ? undefined : cmRoomOverlay, firstPref: typeof cmFirstPref === 'undefined' ? undefined : cmFirstPref }),
    };`;
  try { inst = new Function(...names, '__anon', '__name', '__decks', '__S', body)(...names.map((k) => env[k]), !!me.anon, me.name, DECKS, st); }
  catch (e) { return { err: e.message, st }; }
  if (hub) {
    const p = inst.peek, a = inst.api, stop0 = a.cmStop, acc0 = a.cmAccountCheck, live = () => hub.active('casual'), e = () => hubView.casual?.state;
    inst.peek = () => { const x = p(); return { ...x, view: x.view ?? e()?.view ?? null, err: x.err || e()?.error || '', notice: x.notice || e()?.notice || '', active: x.active || !!e()?.view }; };
    a.cmAnswer = (ok) => hub.answer('casual', ok); a.hub = hub;
    a.cmStop = (...x) => { if (live() && !p().view) { if (x[0]) hub.stopAll('', true); else hub.stop('casual'); } else stop0(...x); };
    a.cmAccountCheck = (u) => { hub.account(u); acc0?.(u); };
    let vis = st.vis, ph = st.pagehide; a.stopPage = stop0; st.visPage = () => vis?.();
    Object.defineProperty(st, 'vis', { get: () => () => { hub.wake(); vis?.(); }, set: (f) => { vis = f; } });
    Object.defineProperty(st, 'pagehide', { get: () => () => { hub.stopAll('', true); ph?.(); }, set: (f) => { ph = f; } });
  }
  return { ...inst, st, env };
}

