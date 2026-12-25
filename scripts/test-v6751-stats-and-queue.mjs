#!/usr/bin/env node
// v6.751 守衛（伺服器／後台／配對）：
//   S 積分賽統計端點實跑　T 牌組原型三個維度　U 後台積分賽統計頁（瀏覽器實跑）
//   V 接受之前看不到對手名稱　W 上一場還沒結束 ⇒ 給「回到那一場對戰」
//   站長 2026-12-22：「錦標賽、一般對戰、積分賽，分三個維度去統計」「積分賽也要製作自己的統計分頁」「不要顯示對手的名稱，直到確定可以進入對戰」「出現還有一場積分賽對局還沒結束…請修正」
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { NOW, SEASON, P, U, DECK, base, ROOM, PAIRING, loadRanked } from './lib/ranked-harness-v6698.mjs';
import { load, fnSrc, ADMIN } from './lib/ranked-player-harness-v6743.mjs';
import { bundlePanel, openPanel } from './lib/mount-ranked-panel.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { pwLaunch } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'bd890f00a933e53cd410b19629f894b7400f7774';   // v6.750
const norm = (s) => s.replace(/\r\n/g, '\n');
const rd = (p) => norm(readFileSync(join(ROOT, p), 'utf8'));
const SRC = rd('oracle-admin/server_admin_patch.js'), ADM = rd('oracle-admin/admin.html'), PAGE = rd('src/routes/game/+page.svelte'), MCH = rd('src/lib/ranked/ranked-match-client.ts');
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 500)); fail++; } }
const em = (n) => 'p' + n + '@x.com';

// ── S：統計端點 ──
const iterDb = (reads) => (db) => ({ collection: (n) => { const c = db.collection(n); return { ...c, find: (f, o) => { reads.push([n, f]); const cur = c.find(f, o); cur[Symbol.asyncIterator] = async function* () { for (const d of await cur.toArray()) yield d; }; return cur; } }; } });
const M1 = (i, a, b, winner, over = {}) => ({ _id: 'm' + i, seasonId: 's1', roomCode: 'R' + i, gameId: 'g' + i, a: em(a), b: em(b), winner, winReason: '拿完獎賞卡', finalTurn: 10, scored: true, status: 'scored', createdAt: NOW - i * 60000, before: [{ rating: 1500.4 }, { rating: 1510 }], after: [{ rating: 1512.6 }, { rating: 1498 }], ...over });
const PR = (i, da, db, over = {}) => ({ _id: 'm' + i, seasonId: 's1', status: 'done', a: { deck: da, nick: '甲' }, b: { deck: db, nick: '乙' }, ...over });
const seedS = () => base({
  rankedPlayers: [P(1, 1620.4, { games: 3, wins: 2, losses: 1, nick: '一號', peakRating: 1650, lastPlayedAt: NOW }), P(2, 1480, { games: 2, wins: 1, losses: 1, lastPlayedAt: NOW }), P(3, 1700, { games: 1, wins: 0, losses: 1, holds: ['x'] })],
  rankedBans: [{ _id: em(2), active: true }],
  rankedMatches: [M1(1, 1, 2, 0), M1(2, 2, 1, 0), M1(3, 1, 3, 0), M1(4, 1, 2, 1, { status: 'unscored', scored: false, blockReason: 'pair-cap' }), M1(5, 1, 2, 0, { status: 'reverted', voided: true }), { ...M1(6, 1, 2, 0), seasonId: 's0' }],
  rankedPairings: [PR(1, 'A:60', 'B:60'), PR(2, 'B:60', 'A:60'), PR(3, 'A:60', 'C:59,D:1'), PR(4, 'B:60', 'B:60'), PR(5, 'A:60', 'A:60'), { _id: 'v1', seasonId: 's1', status: 'void', voidReason: 'never-started', a: {}, b: {} }],
  matchRecords: [{ _id: 'g1', firstSeat: 0, durationMs: 600000, p1: { email: em(2) }, p2: { email: em(1) } }, { _id: 'g2', firstSeat: 1, p1: { email: em(2) }, p2: { email: em(1) } }, { _id: 'g3', p1: {}, p2: {} }],
  playerProfiles: [{ _id: em(3), nick: '三號' }],
});
const boot = (src, opt = {}) => { const reads = []; const L = load(src, opt.seed || seedS(), { ...opt, wrapDb: iterDb(reads) }); L.reads = reads; L.classified = 0; if (!opt.noRules) L.locals._archetypeClassifier = async () => (cc) => { L.classified++; return cc.A ? '噴火龍' : cc.B ? '沙奈朵' : '未分類'; }; return L; };
const get = (L, q = {}, who = ADMIN, path = '/api/admin/ranked/stats') => L.call(who, 'GET', path, { query: q });
const S = {};
S.sum = async (src) => {
  const L = boot(src), r = await get(L); assert.equal(r.code, 200, JSON.stringify(r.body)); assert.equal(r.body.rankedStats, 1); const s = r.body.stats, u = s.summary;
  assert.deepEqual([u.matches, u.scored, u.unscored, u.voided], [5, 3, 1, 1], '別季的不算'); assert.deepEqual([u.blocked, u.voidPairs], [{ 'pair-cap': 1 }, { 'never-started': 1 }]);
  assert.deepEqual(u.first, [0, 2], 'g1：先攻是 p1＝2 號、1 號贏 ⇒ 後攻贏；g2：先攻是 p2＝1 號、2 號贏 ⇒ 後攻贏'); assert.deepEqual([u.durN, u.dur], [1, 600000]);
  assert.deepEqual(s.players.map((p) => [p.email, p.rating, p.nick]), [[em(3), 1700, '三號'], [em(1), 1620, '一號'], [em(2), 1480, '乙']], '依積分排；暱稱：名片 → 積分賽記下的 → 配對時的');
  const [p3, p1, p2] = s.players; assert.deepEqual([p3.hold, p2.banned, p1.banned, p1.hold], [true, true, false, false]);
  assert.deepEqual(p1.decks, [{ name: '噴火龍', n: 3, w: 2 }, { name: '沙奈朵', n: 1, w: 0 }], '作廢的場次不算'); assert.deepEqual([p1.first, p1.second, p1.unscored, p1.opponents, p1.topOpp], [[0, 1], [1, 0], 1, 2, { email: em(2), n: 3 }]);
  assert.deepEqual(s.decks.map((d) => [d.name, d.n, d.w]), [['噴火龍', 3, 2], ['沙奈朵', 4, 2], ['未分類', 1, 0]].sort((a, b) => b[1] - a[1])); assert.equal(s.daily.reduce((n, d) => n + d.n, 0), 5);
};
S.player = async (src) => {
  const L = boot(src), r = await get(L, { email: em(1).toUpperCase(), season: 's1' }, ADMIN, '/api/admin/ranked/player-stats'); assert.equal(r.code, 200, JSON.stringify(r.body)); const m = r.body.matches; assert.equal(r.body.nick, '甲');
  assert.deepEqual(m.map((x) => x.id), ['m1', 'm2', 'm3', 'm4', 'm5'], '新到舊、只有這一季');
  assert.deepEqual([m[0].won, m[0].deck, m[0].oppDeck, m[0].before, m[0].after, m[0].first, m[0].opp], [true, '噴火龍', '沙奈朵', 1500, 1513, false, em(2)]);
  assert.deepEqual([m[1].won, m[1].before, m[1].after, m[1].oppRating, m[1].first], [false, 1510, 1498, 1500, true], '這位玩家是 b 那一方'); assert.deepEqual([m[3].state, m[3].after, m[4].state], ['unscored', null, 'voided']);
};
S.auth = async (src) => { const L = boot(src); for (const p of ['/api/admin/ranked/stats', '/api/admin/ranked/player-stats']) { assert.equal((await get(L, { email: em(1), season: 's1' }, U(1), p)).code, 403); assert.equal((await get(L, {}, null, p)).code, 401); } assert.equal(L.reads.length, 0, '不是管理員 ⇒ 不碰資料庫'); assert.equal((await get(L, { season: 'zz' })).code, 404); };
S.cache = async (src) => {   // Rule 92：同時請求合併、5 分鐘快取、失敗退避
  let L = boot(src); const scans = () => L.reads.filter(([n, f]) => n === 'rankedMatches' && f.seasonId === 's1' && !f.a && !f.b).length; await Promise.all([get(L), get(L), get(L)]); await get(L); await get(L, { fresh: '1' }); assert.equal(scans(), 1, '同時三個＋再一次＋馬上重新整理 ⇒ 只掃一次');
  let boom = true; L = boot(src, { fault: async (n, op) => { if (boom && n === 'rankedPairings' && op === 'find') throw new Error('db'); } }); assert.equal((await get(L)).code, 503); const n = L.reads.length; assert.equal((await get(L)).code, 503); assert.equal(L.reads.slice(n).filter(([x]) => x === 'rankedMatches').length, 0, '30 秒內不重試'); boom = false;
  let bad = false, clock = NOW; const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock; } }; L = boot(src, { Date: D, fault: async (x, op) => { if (bad && x === 'rankedPairings' && op === 'find') throw new Error('db'); } });
  assert.equal((await get(L)).code, 200); bad = true; clock += 31000; assert.equal((await get(L, { fresh: '1' })).code, 503); assert.equal((await get(L)).code, 200, '重新整理失敗 ⇒ 原本那份還能看');
};
S.big = async (src) => {   // 分批：每批最多 200 場；同一副牌只分類一次；不寫資料
  const sd = seedS(); sd.rankedMatches = Array.from({ length: 450 }, (_, i) => M1(i, 1, 2, i % 2)); sd.rankedPairings = sd.rankedMatches.map((_, i) => PR(i, 'A:60', 'B:60')); const L = boot(src, { seed: sd }); const r = await get(L); assert.equal(r.body.stats.summary.matches, 450);
  const inN = L.reads.filter(([n, f]) => n === 'rankedPairings' && f._id).map(([, f]) => f._id.$in.length); assert.deepEqual(inN, [200, 200, 50]); assert.equal(L.classified, 2); assert.deepEqual(L.calls.filter((c) => /insert|update|delete/i.test(c)), []);
  const p = await get(L, { email: em(1), season: 's1' }, ADMIN, '/api/admin/ranked/player-stats'); assert.deepEqual([p.body.matches.length, p.body.truncated], [300, true]);
};
S.norules = async (src) => { const L = boot(src, { noRules: true }); const s = (await get(L)).body.stats; assert.deepEqual(s.decks, [], '規則還沒載入 ⇒ 沒有牌型，其他數字照常'); assert.equal(s.summary.matches, 5); };
for (const [k, v] of Object.entries({ sum: 'S1 整季統計：場數、先後攻、牌組、玩家（積分、暱稱、email、禁賽、保留）', player: 'S2 單一玩家每一場：以他的角度算勝敗、分數、先後攻', auth: 'S3 只有管理員；非管理員零資料庫讀取', cache: 'S4 快取、合併、失敗退避', big: 'S5 大量場次分批、只讀不寫', norules: 'S6 原型規則沒載入也能用' })) await t(v, () => S[k](SRC));

// ── T：三個維度（伺服器端的分桶由 test-admin-v180／v181／v6242 實跑，這裡守三桶各自正確） ──
const archFns = (src) => new Function('buildCasualCleanFilter', src.split('// >>> v222-arch-sources')[1].split('// <<< v222-arch-sources')[0] + '\nreturn { archSourceOf, archRecordFilter, archRecordBucket };')((o) => o);
const T1 = (src) => { const f = archFns(src); assert.deepEqual(['casual', 'ranked', 'tourn', 'all', 'x', undefined].map(f.archSourceOf), ['casual', 'ranked', 'tourn', 'all', 'all', 'all']); assert.deepEqual(['casual', 'ranked', 'all'].map((s) => f.archRecordFilter(s, {}).ranked), ['exclude', 'only', undefined]); assert.equal(f.archRecordFilter('tourn', {}), null); assert.deepEqual([{ ranked: true }, { ranked: false }, {}, null].map(f.archRecordBucket), ['ranked', 'casual', 'casual', 'casual']); };
await t('T1 伺服器：一般對戰不含積分賽、積分賽只有積分賽、全部只掃一次再分', () => { T1(SRC); const c = new Function('const CASUAL_LEAVE_RE = /a/, CASUAL_NOSHOW_RE = /b/;\n' + fnSrc(SRC, 'function casualNoShowExcludeClause(') + '\n' + fnSrc(SRC, 'function buildCasualCleanFilter(') + '\nreturn buildCasualCleanFilter;')(); assert.deepEqual([c({ ranked: 'only' }).ranked, c({ ranked: 'exclude' }).ranked, 'ranked' in c({})], [true, { $ne: true }, false]); });
const mx = (adm) => new Function(fnSrc(adm, 'function mxMergeBuckets(') + fnSrc(adm, 'function mxBucket(') + fnSrc(adm, 'function mxKnownTurn(') + fnSrc(adm, 'function miDeckKey(') + '\nreturn { mxBucket, mxKnownTurn, miDeckKey };')();
const T2 = (adm) => {
  const f = mx(adm), b = (n) => ({ usage: { a: [n, 0, 0] }, pairs: {}, turnOrder: {} }), d = { casual: b(1), ranked: b(10), tourn: b(100) }; assert.deepEqual(['casual', 'ranked', 'tourn', 'all'].map((k) => f.mxBucket(d, k).usage.a[0]), [1, 10, 100, 111]);
  assert.equal(f.mxBucket({ casual: b(1), tourn: b(100) }, 'all').usage.a[0], 101, '舊伺服器沒有積分賽 ⇒ 照舊兩個合計'); assert.equal(f.mxBucket({ casual: b(1), tourn: b(1) }, 'ranked'), null);
  const sc = { casualTurnKnown: 1, rankedTurnKnown: 10, tournTurnKnown: 100 }; assert.deepEqual(['casual', 'ranked', 'tourn', 'all'].map((k) => f.mxKnownTurn(sc, k)), [1, 10, 100, 111]); assert.deepEqual(['casual', 'ranked', 'tourn'].map(f.miDeckKey), ['casualDecks', 'rankedDecks', 'tournDecks']);
  for (const x of ["tbl('ranked', '🎖️ 積分賽', d.ranked,", '<option value="ranked">積分賽</option>', "['casual', 'ranked', 'tourn'].forEach(function (srcKey)", "tab('ranked', '🎖️ 積分賽')", "ranked: miTrend(days, cur, wide, 'ranked')", "MX_SRC_LABEL[d.source]"]) assert.ok(adm.includes(x), '少了 ' + x);
};
await t('T2 後台：三個來源各自顯示、合計三個相加；舊伺服器照舊', () => T2(ADM));

// ── V：接受之前不給對手名稱 ──
const V1 = async (src) => {
  const cfg = { rankedConfig: [{ _id: 'main', config: { enabled: true, blockSameIp: false, showOppRating: true, windows: [{ days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '00:00' }] } }] };
  const L = loadRanked(src, base({ ...cfg, rankedPlayers: [P(1, 1700), P(2, 1680)] })); const J = (n, nm) => L.callAs(U(n), 'POST /api/ranked-match/join', { deckEntries: DECK, name: nm }, '9.0.0.' + n);
  await J(1, '世界冠軍'); const f = await J(2, '乙'); assert.equal(f.body.state, 'found'); const poll = (n) => L.callAs(U(n), 'POST /api/ranked-match/poll', {}); const hid = (r) => { const s = JSON.stringify(r.body); assert.ok(!/世界冠軍|乙|opponentNick|opponentRating/.test(s), '接受前外洩：' + s); };
  hid(f); hid(await poll(1)); const a = await L.callAs(U(2), 'POST /api/ranked-match/accept', { matchId: f.body.matchId, accept: true }); assert.equal(a.body.state, 'found'); hid(a); hid(await poll(2));
  const g = await L.callAs(U(1), 'POST /api/ranked-match/accept', { matchId: f.body.matchId, accept: true }); assert.equal(g.body.state, 'host'); assert.deepEqual([g.body.opponentNick, g.body.opponentRating], ['乙', 1680]); assert.equal((await poll(2)).body.opponentNick, '世界冠軍', '雙方都接受 ⇒ 才顯示');
};
await t('V1 伺服器：雙方都接受之前，回應裡沒有對手名稱與分數；接受後才有', () => V1(SRC));

// ── W：上一場還沒結束 ──
const W1 = async (src) => {
  const mk = (room, over = {}) => loadRanked(src, base({ rankedPlayers: [P(1, 1500)], rankedPairings: [PAIRING(over)], rooms: [room] })); const J = (L) => L.callAs(U(1), 'POST /api/ranked-match/join', { deckEntries: DECK, name: '甲' });
  const r = await J(mk(ROOM({ status: 'playing' }, { phase: 'playing', winner: null }))); assert.deepEqual([r.code, r.body.code, r.body.roomCode], [409, 'ranked-busy', 'RK12']);
  assert.equal((await J(mk(ROOM({ status: 'lobby' }, {}), { createdAt: NOW - 4 * 60000, gameId: null }))).body.state, 'searching', '有人沒進房、停在等待中 4 分鐘 ⇒ 作廢，不再卡住'); assert.equal((await J(mk(ROOM({ status: 'lobby' }, {}), { createdAt: NOW - 60000, gameId: null }))).code, 409, '本人還坐在房裡（別的分頁）⇒ 不可以作廢');
  const gone = (a, b) => ROOM({ status: 'lobby', seats: [{ uid: a && 'x1', email: a }, { uid: b && 'x2', email: b }] }, {}), one = (r) => mk(r, { createdAt: NOW - 20000, gameId: null });
  let L = one(gone(null, 'p2@x.com')); assert.equal((await J(L)).body.state, 'searching', '沒開打就離開房間 ⇒ 立刻可以再排'); assert.deepEqual([L.data.rankedPairings[0].status, L.data.rankedPairings[0].voidReason], ['void', 'never-started']);
  L = one(gone('P1@x.com', null)); assert.equal((await J(L)).code, 409, '對手沒進來、本人還在等 ⇒ 照舊');
  const J2 = async (over, room) => J(mk(room ?? gone(null, "p2@x.com"), over));
  let q = await J2({ createdAt: NOW - 5000, gameId: null }); assert.deepEqual([q.code, q.body.code], [409, 'ranked-just-paired'], '剛成立 15 秒內：可能正在另一個分頁進房 ⇒ 請他稍等');
  q = await J2({ createdAt: NOW - 20000, gameId: 'g1' }); assert.equal(q.code, 409, '已經登記開局的不可以用這條作廢'); q = await J2({ createdAt: NOW - 4 * 60000, gameId: 'g1' }); assert.equal(q.code, 409); q = await J2({ createdAt: NOW - 11 * 60000, gameId: 'g1' }); assert.equal(q.body.state, 'searching', '登記過開局又退回等待中 ⇒ 10 分鐘上限，不會永遠卡住');
  q = await J2({ createdAt: NOW - 20000, gameId: null }, ROOM({ status: 'lobby', seats: [{ uid: null, email: 'p1@x.com' }, { uid: 'x2', email: 'p2@x.com' }] }, {})); assert.equal(q.body.state, 'searching', '離座後殘留的 email 不算還坐著');
  L = one(ROOM({ status: 'playing', seats: [{ email: null }, { email: 'p2@x.com' }] }, { phase: 'playing', winner: null })); assert.equal((await J(L)).code, 409, '已經開打的不可以靠離開座位逃掉');
  L = one(gone(null, 'p2@x.com')); assert.equal((await L.callAs(U(1), 'POST /api/ranked/report', { roomCode: 'RK12' })).code, 409, '只有本人重新排隊才作廢，其他入口照舊');
};
await t('W1 伺服器：附上房號；沒開打的 3 分鐘就放人', () => W1(SRC));
const mod = async (code) => { const o = await build({ stdin: { contents: code, resolveDir: join(ROOT, 'src/lib/ranked'), loader: 'ts' }, bundle: true, write: false, format: 'esm', logLevel: 'silent' }); return import('data:text/javascript;base64,' + Buffer.from(o.outputFiles[0].text).toString('base64')); };
const W2 = async (code) => { const M = await mod(code), f = M.rankedUnfinishedRoom, e = (o) => ({ ok: false, message: '', code: 'ranked-busy', status: 409, ...o }); assert.equal(f(e({ roomCode: 'ab12' })), 'AB12'); assert.equal(f(e({ message: '還有一場積分賽對局沒有結束（房號 AB12）' })), 'AB12', '舊伺服器只寫在訊息裡'); assert.equal(f(e({ message: '正在一般自動配對中，請先取消再加入積分賽' })), ''); assert.equal(f(e({ code: 'ranked-hold', roomCode: 'AB12' })), ''); assert.equal(f(e({ roomCode: '"><x' })), ''); };
await t('W2 房號：新舊伺服器都讀得到；其他訊息、怪字元不算', () => W2(MCH));
const W3 = async (page) => {   // 對戰頁：認回座位再進房；進不去 ⇒ 回積分賽頁說明
  const _lk = page.indexOf('  const RK_LIVE_KEY = '), i = _lk > 0 ? _lk : page.indexOf('  let rkBackCode = '), j = page.indexOf('  // <<< v6751-ranked-return', i); assert.ok(i > 0 && j > i); const js = (await import('esbuild')).transformSync(page.slice(i, j), { loader: 'ts' }).code;
  const run = async (o) => { const log = [], X = { $state: (v) => v, isTournament: false, rkHandoffWait: false, dpReplayIdOfSearch: () => null, rankedReplayIdOf: () => null, setTimeout: (g, ms) => { if (ms < 5000) g(); return 0; }, oldRoomGone: true, roomCode: '', rkRoomCode: '', mode: null, onlineError: '', myName: o.name ?? '甲', casualVerModalKey: '', rkResultText: '', rkResultGameId: '', game: o.game ?? null, cmKind: 'casual', cmShowRoomOverlay: (t) => log.push(['overlay', t, X.cmKind]) };   // v6.762 遮罩
    const f = new Function('X', 'log', 'o', 'RANKED_ROOM_RE', 'location', 'history', 'saveRankedNotice', 'goto', 'base', `with (X) { const handleReturnToOldRoom = async (r) => { log.push(['back', r.roomId, r.via, rkRoomCode]); if (o.ok) roomCode = r.roomId; else if (o.ver) casualVerModalKey = 'k'; else onlineError = '找不到這間房'; }; ${js}\n return rkReturnToUnfinished; }`);
    const fn = f(X, log, o, /^[A-Z0-9]{4,12}$/, { search: o.search ?? '?mode=online&rkback=ab12', href: 'http://l/game?mode=online&rkback=ab12' }, { state: null, replaceState: (a, b, u) => log.push(['url', String(u)]) }, (s) => log.push(['notice', s]), async (u) => log.push(['goto', u]), ''); if (o.anonFirst) await fn(true); await fn(false); await fn(false); return { log, X }; };
  let r = await run({ ok: true, anonFirst: true }); assert.deepEqual(r.log, [['back', 'AB12', 'email', 'AB12'], ['url', 'http://l/game?mode=online'], ['overlay', '', 'ranked']], '只做一次；匿名登入先不動；⭐v6.762 盤面還沒出來 ⇒ 用積分賽遮罩'); assert.ok(!(await run({ ok: true, game: { id: 'g' } })).log.some((x) => x[0] === 'overlay'), '盤面已經在 ⇒ 不蓋'); assert.deepEqual([r.X.rkRoomCode, r.X.mode], ['AB12', 'online'], '仍當成積分賽房（計時、投降後回積分賽頁）');
  r = await run({}); assert.ok(r.log.some((x) => x[0] === 'notice' && x[1].includes('找不到這間房')) && r.log.some((x) => x[0] === 'goto' && x[1] === '/ranked')); assert.equal(r.X.rkRoomCode, ''); r = await run({ ver: true }); assert.ok(!r.log.some((x) => x[0] === 'goto' || x[0] === 'url'), '版本提示開著 ⇒ 等玩家選，網址留著房號（更新重載後再進一次）'); assert.deepEqual((await run({ search: '?rkback=%3Cx' })).log, []);
  assert.ok(page.includes('void rkReturnToUnfinished(!u || u.isAnonymous);'));
};
await t('W3 對戰頁：認回座位、進房；進不去回積分賽頁說明', () => W3(PAGE));

// ── 瀏覽器：積分賽頁與後台頁 ──
const B = {};
B.panel = async (b, c) => {
  let h = await openPanel(b, c, { reply: "return V('found', { matchId: 'q1', opponentNick: '世界冠軍', opponentRating: 2100, msLeft: 15000, opponentTier: 0 });" }); await h.pg.click('.go'); await h.pg.waitForSelector('.dlg'); const x = await h.pg.locator('.dlg').innerText(); assert.ok(!x.includes('世界冠軍') && !x.includes('2100'), '舊伺服器有給也不顯示：' + x); assert.ok(x.includes('雙方都接受後，才會顯示對手的名稱')); await h.pg.close();
  h = await openPanel(b, c, { reply: "return { ok: false, message: '還有一場積分賽對局沒有結束（房號 AB12）', code: 'ranked-busy', status: 409 };" }); await h.pg.click('.go'); await h.pg.waitForSelector('.uf'); assert.equal(await h.pg.locator('.uf a').getAttribute('href'), '/game?mode=online&rkback=AB12'); assert.ok((await h.pg.locator('.uf').innerText()).includes('投降')); assert.equal(await h.pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); assert.deepEqual(h.errors, []); await h.pg.close();
};
const adminPage = async (b, adm, data, width = 1280) => {
  const cut = (a, z) => { const i = adm.indexOf(a), j = adm.indexOf(z, i); assert.ok(i > 0 && j > i, '抽不到 ' + a); return adm.slice(i, j); };
  const js = ['const adminSearches', 'const TV_PAGE_SIZE'].length && cut('// >>> v6629-explicit-admin-search', '// ── window 接口（inline on*') + cut('window.tvSort = function', 'window.tvRender = tvRender;') + cut('const rkTime = ', 'const rkParseLocal') + fnSrc(adm, 'function rkCheck(') + cut('const RK_VOID_REASONS', 'const RK_PAIR_STATUS') + fnSrc(adm, 'function _tsFmtDuration(') + fnSrc(adm, 'function jsArgAttr(') + cut('// >>> v202-ranked-stats-ui', '// <<< v202-ranked-stats-ui');
  const pg = await b.newPage({ viewport: { width, height: 900 } }), errors = []; pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.setContent('<meta charset=utf8><style>' + [...adm.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n') + '</style><main id="app-section"><div id="tab-ranked-stats"></div></main>');
  await pg.evaluate((d) => { window.D = d; window.LOG = []; }, data);
  await pg.addScriptTag({ type: 'module', content: "const escapeHtml = (s) => String(s ?? '').replace(/[&<>\"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c])); window.playerLink = (e) => '<a href=#>' + escapeHtml(e) + '</a>'; const playerLink = window.playerLink; const api = async (u) => { LOG.push(u); return u.includes('player-stats') ? D.player : D.stats; }; window.switchTab = async (n) => { LOG.push(['tab', n]); }; window.rkPlayerLookup = async (e) => { LOG.push(['lookup', e]); };\n" + js + '\nwindow.RKS = { rksPlayerAgg, rksHistogram, rksCsvText, rks }; window.READY = 1;' });
  await pg.waitForFunction(() => window.READY === 1, null, { timeout: 5000 }).catch(() => { throw new Error('後台程式沒載起來：' + errors.join('|')); }); await pg.evaluate(() => loadRankedStats()); return { pg, errors };
};
const adminData = async () => { const L = boot(SRC); const stats = (await get(L)).body, player = (await get(L, { email: em(1), season: 's1' }, ADMIN, '/api/admin/ranked/player-stats')).body; stats.stats.players[0].nick = '=cmd<img src=x onerror=window.XSS=1>'; player.matches[0].oppNick = '<img src=x onerror=window.XSS=1>'; return { stats, player }; };
B.admin = async (b, adm) => {
  const { pg, errors } = await adminPage(b, adm, await adminData()); const txt = () => pg.locator('#tab-ranked-stats').innerText(); let x = await txt(); for (const w of ['第一季', em(1), '1620', '噴火龍', '禁賽中', '保留中', '同一對手當天已達上限 1', '沒有開打 1', '階級分布', '分數分布']) assert.ok(x.includes(w), '少了 ' + w);
  await pg.fill('#tv-search-rksPlayers', 'P2@x'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(80); assert.equal(await pg.locator('#tv-mount-rksPlayers tbody tr').count(), 1, 'Email 搜尋'); await pg.fill('#tv-search-rksPlayers', '沙奈朵'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(80); assert.equal(await pg.locator('#tv-mount-rksPlayers tbody tr').count(), 2, '牌組搜尋');
  await pg.evaluate((e) => rksPlayer(e), em(1)); x = await pg.locator('#rks-player').innerText(); for (const w of ['使用的牌組', '對上的牌組', '常遇對手', '1500 → 1513（+13）', '後攻', '作廢', '分數走勢']) assert.ok(x.includes(w), '明細少了 ' + w);
  await pg.evaluate((e) => rksManage(e), em(1)); assert.deepEqual((await pg.evaluate(() => LOG)).slice(-2), [['tab', 'ranked/cases'], ['lookup', em(1)]]);
  const csv = await pg.evaluate(() => RKS.rksCsvText(RKS.rks.st)); assert.ok(csv.startsWith('\uFEFF"名次') && csv.includes('"\'=cmd'), '暱稱不可以被試算表當公式'); assert.equal(csv.split('\r\n').length, 4);
  assert.equal(await pg.evaluate(() => window.XSS), undefined, '暱稱要跳脫'); assert.deepEqual(errors, []); await pg.close();
};
const browser = await pwLaunch('test-v6751 瀏覽器'); let panelCode = null;
if (browser) { await t('X0 編譯積分賽配對面板', async () => { panelCode = await bundlePanel(ROOT); }); if (panelCode) await t('X1 積分賽頁：接受前不顯示名稱；上一場沒結束 ⇒ 回到對戰按鈕', () => B.panel(browser, panelCode)); await t('X2 後台積分賽統計頁：總覽、搜尋、玩家明細、CSV、跳脫', () => B.admin(browser, ADM)); } else envSkip('test-v6751 X', '沒有瀏覽器');

// ── Z：宣告棄權再核對、首頁、每一頁都能更新 ──
const Z1 = async (rm) => {
  const f = new Function('oracleCurrentUid', 'oracleTx', 'findMySeatIdx', '_waitingOnOpp', 'gameClockNow', 'console', (await import('esbuild')).transformSync(fnSrc(rm, 'async function claimOpponentForfeit('), { loader: 'ts' }).code + '\nreturn claimOpponentForfeit;');
  const run = async (ok) => { let out = null; const c = f(() => 'u', async (_c, fn) => { out = fn({ status: 'playing', seats: [], gameState: { players: [{ name: 'A' }, { name: 'B' }], idle: 0 } }); }, () => 0, () => true, () => 1, { warn() {} }); return [await c('R', 0, ok), out?.status]; };
  assert.deepEqual(await run(undefined), [true, 'ended'], '休閒的照舊'); assert.deepEqual(await run(() => true), [true, 'ended']); assert.deepEqual(await run(() => false), [false, undefined], '對手剛回來動過 ⇒ 不判');
};
await t('Z1 宣告棄權：寫入當下對手已回來 ⇒ 不判；確認視窗自動收起', async () => { await Z1(rd('src/lib/game/room-oracle.ts')); assert.ok(rd('src/lib/game/room.ts').includes('if (stillOk && !stillOk(myGs as GameState)) return false;')); assert.ok(PAGE.includes('const _opp = (1 - mySeatIdx) as 0 | 1, _stillOk = (!oppInactivityWarn || rkGame) && typeof rkOppAway !== \'undefined\' && rkOppAway ? (cur: GameState) => rankedSeatAway(cur, _opp) : undefined;\n    oppInactivityWarn = false;')); assert.ok(PAGE.includes('$effect(() => { if (showForfeitConfirm && (!oppInactivityWarn || rkGame) && !rkAwayWarn) showForfeitConfirm = false; });')); });
const Z2 = async (ask) => {
  const js = (await import('esbuild')).transformSync(ask.replace(/^import .*$/gm, ''), { loader: 'ts' }).code.replace(/^export /gm, '').replace(/export \{[^}]*\};?/g, ''); const log = [];
  const mk = (ans, unsaved, navBlocked = false) => new Function('get', 'accountPage', 'uiConfirm', 'hardRefreshNow', 'setTimeout', 'location', 'history', js + '\nreturn askHardRefresh;')(() => ({ unsaved, navBlocked }), 0, async (m) => { log.push(m); return ans; }, async () => { log.push('GO'); }, () => 0, { pathname: '/game', href: 'http://l/game' }, { state: null, replaceState: (a, b, u) => log.push(String(u)) });
  await mk(false, 0)(); assert.equal(log.length, 1, '取消 ⇒ 不動'); assert.ok(!log[0].includes('還沒存檔')); await mk(true, 2)(); assert.ok(log[1].includes('有 2 個牌組還沒存檔')); assert.equal(log[2], 'GO'); await mk(true, 0, true)(); assert.ok(log[3].includes('回到房間')); assert.deepEqual(log.slice(4), ['http://l/game?mode=online', 'GO']);
};
await t('Z2 每一頁都能更新版本：先問、提醒未存檔的牌組；三個入口同一支', async () => { await Z2(rd('src/lib/hard-refresh-ask.ts')); for (const p of ['src/lib/SiteTopBar.svelte', 'src/lib/account/SiteAccount.svelte']) assert.ok(rd(p).includes('runHardRefresh()'), p); assert.ok(/import\('\$lib\/hard-refresh-ask'\)\.then\(\(m\) => m\.askHardRefresh\(\), async \(\) => \{[^]*unregister\(\)[^]*location\.reload\(\)/.test(rd('src/lib/site-theme.ts'))); assert.ok(rd('src/routes/+page.svelte').includes('await askHardRefresh();')); });
await t('Z3 首頁：六個入口、積分賽與對戰／錦標賽同色（手機與網頁版）', () => { const h = rd('src/routes/+page.svelte'); assert.deepEqual([...h.matchAll(/<a class="hm-card [^"]*" href="\{base\}([^"]*)"/g)].map((m) => m[1]), ['/cards', '/decks', '/deck-posts', '/game', '/ranked', '/tournament']); assert.equal((h.match(/\.hm-card-ranked/g) || []).length - 1, (h.match(/\.hm-card-tourn/g) || []).length - 1); });

await t('Y1 HEAD-FAIL：v6.750', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6751 Y1', '由 Y2 突變涵蓋'); return; }
  const g = (p) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return norm(r.out); }; const s = g('oracle-admin/server_admin_patch.js');
  for (const f of [() => S.sum(s), () => T1(s), () => V1(s), () => W1(s), () => T2(g('oracle-admin/admin.html')), () => W2(g('src/lib/ranked/ranked-match-client.ts')), () => W3(g('src/routes/game/+page.svelte'))]) await assert.rejects(async () => f());
});
await t('Y2 突變都要翻紅', async () => {
  const alive = []; const mut = async (name, src, a, b, f) => { assert.equal(src.split(a).length - 1, 1, '突變錨點不唯一：' + name); try { await f(src.replace(a, () => b)); alive.push(name); } catch { /* 預期翻紅 */ } };
  await mut('作廢也算牌組', SRC, "if (x.state === 'voided' || !_rkWinnerOk(m)) return;", 'if (!_rkWinnerOk(m)) return;', S.sum);
  await mut('先攻不看座位', SRC, '(r.firstSeat === seatA ? 0 : 1) : null;', 'r.firstSeat : null;', S.sum);
  await mut('玩家分數拿錯邊', SRC, 'before: rt(m.before, i), after:', 'before: rt(m.before, 0), after:', S.player);
  await mut('不合併同時請求', SRC, 'if (_rkStatsIn.has(id)) return _rkStatsIn.get(id);', '', S.cache);
  await mut('不快取', SRC, 'const RK_STATS_TTL_MS = 5 * 60 * 1000,', 'const RK_STATS_TTL_MS = 0,', S.cache);
  await mut('失敗不退避', SRC, 'now - c.failAt < RK_STATS_FAIL_MS', 'false', S.cache);
  await mut('一次讀整季', SRC, 'RK_STATS_BATCH = 200,', 'RK_STATS_BATCH = 100000,', S.big);
  await mut('不驗管理員', SRC, "app.get('/api/admin/ranked/stats', async (req, res) => {\n      try {\n        if (!(await _rkAdmin(req, res))) return;", "app.get('/api/admin/ranked/stats', async (req, res) => {\n      try {", S.auth);
  await mut('積分賽沒分出來', SRC, "(m && m.ranked === true ? 'ranked' : 'casual')", "'casual'", T1);
  await mut('合計漏積分賽', ADM, 'data.ranked ? mxMergeBuckets(data.casual, data.ranked) : data.casual', 'data.casual', T2);
  await mut('接受前就給名稱', SRC, "const hideOpp = m.phase === 'accept';", 'const hideOpp = false;', V1);
  await mut('接受前給分數', SRC, 'cfg.showOppRating && !hideOpp', 'cfg.showOppRating', V1);
  await mut('等待中仍卡 10 分鐘', SRC, 'RK_LOBBY_GIVEUP_MS = 3 * 60', 'RK_LOBBY_GIVEUP_MS = 10 * 60', W1);
  await mut('離開房間仍卡住', SRC, "else if (asker && room.status === 'lobby'", "else if (false && room.status === 'lobby'", W1);
  await mut('開打後離座也作廢', SRC, "else if (asker && room.status === 'lobby' && !p.gameId &&", 'else if (asker &&', W1);
  await mut('剛配對就作廢', SRC, 'RK_JUST_PAIRED_MS = 15 * 1000', 'RK_JUST_PAIRED_MS = 0', W1);
  await mut('重整失敗丟掉舊資料', SRC, '...(o && o.data ? { at: o.at, data: o.data } : {}), ', '', S.cache);
  await mut('宣告不再核對', rd('src/lib/game/room-oracle.ts'), 'if (stillOk && !stillOk(', 'if (false && !stillOk(', Z1);
  await mut('不附房號', SRC, ", { roomCode: _busyCode });", ');', W1);
  await mut('舊伺服器讀不到房號', MCH, "(/房號 ([A-Za-z0-9]+)/.exec(r.message) ?? [])[1]", "''", W2);
  await mut('進不去也停在原地', PAGE, "saveRankedNotice('回不到那一場對戰", "return; saveRankedNotice('回不到那一場對戰", W3);
  await mut('不當成積分賽房', PAGE, "rkRoomCode = code; rkResultText = ''; rkResultGameId = '';\n    const still", 'const still', W3);
  if (browser && panelCode) { await mut('CSV 公式', ADM, "t = \"'\" + t;", '', (s) => B.admin(browser, s)); await mut('暱稱不跳脫', ADM, "escapeHtml(m.oppNick || '（沒有暱稱）')", "(m.oppNick || '')", (s) => B.admin(browser, s)); }
  assert.deepEqual(alive, []);
});
if (process.env.SHOT && browser) { const d = await adminData(); for (const w of [1280, 390]) { const { pg } = await adminPage(browser, ADM, d, w); await pg.evaluate((e) => rksPlayer(e), em(1)); await pg.screenshot({ path: `${process.env.SHOT}-${w}.png`, fullPage: true }); await pg.close(); } }
if (browser) await browser.close();
console.log(`\n=== v6.751（統計與配對）：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
