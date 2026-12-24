#!/usr/bin/env node
// v6.759 守衛：後台 12 頁新選單＋牌組查詢（server v2.29）。
//   S 伺服器（真 handler＋假 Mongo）　P 選單設定　U 真後台頁面（Playwright）　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadDeckFinder, readServer, sentinel } from './lib/deck-finder-harness-v6759.mjs';
import { mountWorkspace, openWorkspaceTab } from './lib/admin-workspace-fixture.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { adminVersion } from './lib/admin-version.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'd7fa6b288d92fdf8e6bcbb157adf7bea78ebed94';   // v6.758
const norm = (s) => s.replace(/\r\n/g, '\n');
const SRC = readServer(ROOT), HTML = norm(readFileSync(join(ROOT, 'oracle-admin/admin.html'), 'utf8'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 900)); fail++; } }

// ── 假資料：卡號 → 卡名；同名不同插畫（1 與 11、3 與 12）要合併 ──
const NAMES = { 1: '甲ex', 11: '甲ex', 12: '丙（異圖）', 2: '乙ex', 3: '丙', 4: '丁', 5: '戊', 6: '己', 7: '基本能量' };
const nameMap = new Map(Object.entries(NAMES)), attrMap = new Map([['7', { basicEnergy: true }]]);
const RULES = () => [{ _id: 'r1', name: '甲型', includes: ['甲ex'], priority: 1 }, { _id: 'r2', name: '乙型', includes: ['乙ex'], priority: 2 }];
const DAY = 86400000, now = Date.now();
const deck = (o) => { const d = { ...o }; const n = Object.values(d).reduce((a, b) => a + b, 0); d[7] = 60 - n; return d; };
let uid = 0;
const rec = (p1, p2, winner, o = {}) => ({ _id: 'm' + (++uid), roomCode: 'R' + uid, endedAt: now - DAY, finalTurn: 8, winReason: '取得所有獎賞卡', winner, p1, p2, ...o });
const pl = (name, cardCounts, email = name + '@x.com') => ({ name, email, cardCounts });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const mk = (matchRecords, tournamentArchives = [], o = {}, src = SRC) => { const data = { matchRecords, tournamentArchives, deckRules: RULES() }; return { data, ...loadDeckFinder(src, { data, nameMap, attrMap, ...o }) }; };
const ok = async (f, q) => { const r = await f.call(q); assert.equal(r.code, 200, JSON.stringify(r.body).slice(0, 200)); assert.equal(r.body.deckFinder, 1); return r.body; };
const A = deck({ 1: 4, 3: 4 }), A2 = deck({ 11: 4, 4: 4 }), B = deck({ 2: 4, 3: 4 }), N = deck({ 5: 4 });

const S = {
  /** 來源自己勾：積分賽＝ranked:true、其餘＝一般對戰、錦標賽另一個集合；一起勾只掃一次。 */
  async src(src) {
    const f = mk([...many(6, () => rec(pl('小明', A), pl('小華', B), 0, { ranked: true })), ...many(4, () => rec(pl('小明', A), pl('小華', B), 1))],
      [{ _id: 'e1', eventId: 'e1', eventName: '網站賽-1', startedAt: now - DAY, finishedAt: now - DAY, playerCount: 2, championUid: 'u1', players: [{ uid: 'u1', name: '小明', email: '小明@x.com', deckEntries: [{ cardId: '1', count: 4 }, { cardId: '7', count: 56 }] }, { uid: 'u2', name: '小華', deckEntries: [{ cardId: '2', count: 4 }, { cardId: '7', count: 56 }] }], matches: [{ round: 1, idx: 0, p1uid: 'u1', p2uid: 'u2', winnerUid: 'u1' }] }], {}, src);
    assert.ok(f.gate, '要走管理員驗證');
    const one = async (s) => (await ok(f, { kind: 'wr', src: s, days: '30', min: '1' })).rows.find((r) => r.who === '小明');
    assert.deepEqual((({ w, l }) => [w, l])(await one('ranked')), [6, 0]); assert.deepEqual((({ w, l }) => [w, l])(await one('casual')), [0, 4]); assert.deepEqual((({ w, l }) => [w, l])(await one('tourn')), [1, 0]);
    const all = await one('ranked,tourn,casual'); assert.deepEqual([all.w, all.l, all.by], [7, 4, { ranked: [6, 0], tourn: [1, 0], casual: [0, 4] }]);
    const g = mk(f.data.matchRecords, [], {}, src); await ok(g, { kind: 'wr', src: 'ranked,casual', days: '30' }); assert.equal(g.log.filter((l) => l.name === 'matchRecords').length, 1, '兩種一起勾只掃一次');
    assert.equal((await f.call({ kind: 'wr', src: '', days: '30' })).code, 400); assert.equal((await f.call({ kind: 'wr', src: 'x', days: '30' })).code, 400);
    for (const l of f.log.filter((x) => x.name !== 'deckRules')) { const k = Object.keys(l.opts.projection || {}); assert.ok(k.length > 5 && !k.some((x) => /^(p1|p2|players|matches|log|gameState)$/.test(x)), l.name + ' 要有 projection，不可以整包讀'); assert.ok(l.opts.maxTimeMS, '要有逾時'); }
  },
  /** 排名＝Wilson 下界：20 勝 5 敗贏過 2 勝 0 敗；同玩家同原型合併、給最近用的那一份。 */
  async rank(src) {
    const f = mk([...many(20, () => rec(pl('老手', A), pl('靶', B), 0, { endedAt: now - 5 * DAY })), ...many(5, () => rec(pl('老手', A2), pl('靶', B), 1, { endedAt: now - DAY })), ...many(2, () => rec(pl('新手', A), pl('靶', B), 0))], [], {}, src);
    const d = await ok(f, { kind: 'wr', src: 'casual', days: '30', min: '1' }); assert.deepEqual(d.rows.slice(0, 2).map((r) => [r.who, r.w, r.l]), [['老手', 20, 5], ['新手', 2, 0]]);
    assert.deepEqual(d.rows[0].cards.filter(([id]) => id !== '7'), [['11', 4], ['4', 4]], '牌表要是最近用的那一份'); assert.equal(d.rows[0].cards.reduce((n, x) => n + x[1], 0), 60);
    assert.ok(!(await ok(f, { kind: 'wr', src: 'casual', days: '30', min: '10' })).rows.some((r) => r.who === '新手'), '最少場數要有用');
    assert.equal((await ok(f, { kind: 'wr', src: 'casual', days: '7', min: '1' })).days, 7); assert.equal((await ok(f, { kind: 'wr', src: 'casual', days: '3', min: '1' })).days, 30, '亂給天數 ⇒ 30 天');
  },
  /** 篩選：原型、未分類、必含幾張卡（全部都要有、異圖算同名）、玩家。 */
  async pick(src) {
    const f = mk([rec(pl('小明', A), pl('小華', B), 0), rec(pl('小美', { ...A2, 12: 2, 7: 50 }), pl('阿呆', N), 0)], [], {}, src), who = async (q) => (await ok(f, { kind: 'wr', src: 'casual', days: '30', min: '1', ...q })).rows.map((r) => r.who).sort();
    assert.deepEqual(await who({ arch: '甲型' }), ['小明', '小美'].sort()); assert.deepEqual(await who({ arch: '未分類' }), ['阿呆']); assert.deepEqual(await who({ cards: '甲ex|丁' }), ['小美']); assert.deepEqual(await who({ cards: '丙' }), ['小明', '小華', '小美'].sort()); assert.deepEqual(await who({ player: '小華@X' }), ['小華']);
    const u = await ok(f, { kind: 'wr', src: 'casual', days: '30', cards: '沒這張' }); assert.deepEqual([u.rows.length, u.unknownCards], [0, ['沒這張']]);
  },
  /** 冠軍／前四：名次、只看錦標賽；未進場判的不算勝敗；新的在前。 */
  async tourn(src) {
    const P = (i) => ({ uid: 'u' + i, name: '選手' + i, deckEntries: [{ cardId: i % 2 ? '1' : '2', count: 4 }, { cardId: '7', count: 56 }] });
    const M = (round, idx, a, b, w, o = {}) => ({ round, idx, p1uid: 'u' + a, p2uid: 'u' + b, winnerUid: 'u' + w, ...o });
    const ev = (id, at) => ({ _id: id, eventId: id, eventName: id, startedAt: at, finishedAt: at, playerCount: 8, championUid: 'u1', players: many(8, (i) => P(i + 1)), matches: [M(1, 0, 1, 2, 1, { noShow: true }), M(1, 1, 3, 4, 3), M(1, 2, 5, 6, 5), M(1, 3, 7, 8, 7), M(2, 0, 1, 3, 1), M(2, 1, 5, 7, 5), M(3, 0, 1, 5, 1)] });
    const f = mk([], [ev('舊賽', now - 9 * DAY), ev('新賽', now - DAY)], {}, src);
    const c = await ok(f, { kind: 'champion', src: 'casual', days: '30' }); assert.deepEqual(c.sources, ['tourn'], '冠軍只看錦標賽'); assert.deepEqual(c.rows.map((r) => [r.event, r.who, r.place, r.w, r.l]), [['新賽', '選手1', 1, 2, 0], ['舊賽', '選手1', 1, 2, 0]]);
    const q = await ok(f, { kind: 'top4', src: '', days: '30' }); assert.deepEqual(q.rows.filter((r) => r.event === '新賽').map((r) => [r.who, r.place]), [['選手1', 1], ['選手5', 2], ['選手3', 4], ['選手7', 4]]);
  },
  async usage(src) {
    const f = mk([...many(3, (i) => rec(pl('甲' + i, A), pl('乙', B), 0)), rec(pl('甲9', A2), pl('丙', N), 1)], [], {}, src), d = await ok(f, { kind: 'usage', src: 'casual', days: '30' });
    assert.deepEqual(d.rows.map((r) => [r.deck, r.w, r.l, r.players]).slice(0, 2), [['甲型', 3, 1, 4], ['乙型', 0, 3, 1]]); assert.equal(d.rows[0].total60, 60); assert.equal(d.rows[0].cards.reduce((n, x) => n + x[1], 0), 60); assert.ok(d.rows[0].cards.some((x) => x[0] === '1'), '代表卡號要用最多人用的那一張');
  },
  /** 用卡片找構築：搭配卡只看同一個原型內的差別；強勢原型的招牌卡不可以混進來。 */
  async build(src) {
    // 己（6）每副都放。甲型很強、乙型很弱：丙（3）只在甲型裡常見但放不放沒差；丁（4）在兩個原型裡都真的提高勝率。
    const rows = []; const foe = (i) => pl('靶' + (i % 9), N);
    for (const [ace, base, common] of [[1, .7, .8], [2, .3, .2]]) for (const c3 of [0, 1]) for (const c4 of [0, 1]) {
      const n = Math.round(400 * (c3 ? common : 1 - common)), p = base + (c4 ? .12 : -.12);
      for (let i = 0; i < n; i++) rows.push(rec(pl('p' + ace + c3 + c4 + (i % 10), deck({ [ace]: 4, 6: 3, ...(c3 ? { 3: 2 } : {}), ...(c4 ? { 4: 4 } : {}) })), foe(i), i < n * p ? 0 : 1));
    }
    const f = mk(rows, [], {}, src), d = await ok(f, { kind: 'build', src: 'casual', days: '90', cards: '己', min: '5' });
    assert.deepEqual(d.archs.map((a) => a.deck), ['甲型', '乙型']); assert.equal(d.archs[0].trust, 2);
    assert.deepEqual(d.partners.map((p) => [p.name, p.copies]), [['丁', 4]], '只有真的提高勝率的卡可以列出來'); assert.ok(Math.abs(d.partners[0].diff - .24) < .02 && d.partners[0].low > 0);
    assert.equal(d.suggest.deck, '甲型'); const s = new Map(d.suggest.cards); assert.equal([...s.values()].reduce((a, b) => a + b, 0), 60); assert.ok(s.get('6') >= 3 && s.get('1') === 4, '指定的卡一定要在建議構築裡');
    assert.equal((await f.call({ kind: 'build', src: 'casual', days: '90', cards: '' })).code, 400);
    const few = await ok(mk([rec(pl('一', A), pl('二', B), 0)], [], {}, src), { kind: 'build', src: 'casual', days: '90', cards: '丙' }); assert.deepEqual([few.partners, few.suggest], [[], null], '場數太少 ⇒ 不給建議');
  },
  /** 不可以把運氣或別的原因講成實力：沒作用的卡不列、同暱稱的匿名玩家不合併、社群賽不推亞軍四強。 */
  async fair(src) {
    let k = 20251225; const rnd = () => (k = (k * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
    const nm = new Map([...nameMap, ...Array.from({ length: 60 }, (_, i) => [String(100 + i), '雜卡' + i])]); let shown = 0;
    for (let round = 0; round < 12; round++) {   // 60 位玩家實力不同、60 張完全沒作用的卡
      const rows = []; for (let i = 0; i < 60; i++) { const c = { 1: 4, 6: 2, 7: 20 }; for (let j = 0; j < 60; j++) if (rnd() < .4) c[100 + j] = 1; const wr = Math.min(.9, Math.max(.1, .5 + .1 * gauss())); for (let g = 0; g < 30; g++) rows.push(rec(pl('p' + i, c), pl('靶' + g, N), rnd() < wr ? 0 : 1)); }
      const data = { matchRecords: rows, tournamentArchives: [], deckRules: RULES() }; shown += (await ok(loadDeckFinder(src, { data, nameMap: nm, attrMap }), { kind: 'build', src: 'casual', days: '90', cards: '己' })).partners.length;
    }
    assert.ok(shown <= 5, '沒作用的卡列出來 ' + shown + ' 次');
    const anon = await ok(mk(many(40, (i) => rec(pl('玩家', A, null), pl('靶' + i, B), 0)), [], {}, src), { kind: 'wr', src: 'casual', days: '30', min: '1' }); assert.ok(!anon.rows.some((x) => x.who === '玩家'), '40 位不同的匿名玩家不可以變成一位 40 連勝');
    const u = (i) => ({ uid: 'u' + i, name: '選手' + i, deckEntries: [{ cardId: '1', count: 4 }, { cardId: '7', count: 56 }] }), m = (round, a, b, w) => ({ round, idx: 0, p1uid: 'u' + a, p2uid: 'u' + b, winnerUid: 'u' + w });
    const comm = await ok(mk([], [{ _id: 'c', eventId: 'c', eventName: '社群賽', communityEvent: true, startedAt: now - DAY, finishedAt: now - DAY, championUid: 'u1', players: [u(1), u(2), u(3)], matches: [m(1, 1, 2, 1), m(2, 1, 3, 1)] }], {}, src), { kind: 'top4', src: 'tourn', days: '30' }); assert.deepEqual(comm.rows.map((x) => [x.who, x.place, x.comm]), [['選手1', 1, true]]);
  },
  /** 不增加伺服器負擔：同範圍 10 分鐘只掃一次、忙碌就退、出錯也放開、牌表有上限、規則改了要重算。 */
  async load(src) {
    const gone = mk(many(5, () => rec(pl('小明', A), pl('小華', B), 0)), [], {}, src); await Promise.all([1, 2, 3].map(() => ok(gone, { kind: 'usage', src: 'casual', days: '30' }))); assert.equal(gone.st.heavy, 0); await gone.call({ kind: 'build', src: 'casual', days: '30' }); await ok(gone, { kind: 'wr', src: 'casual', days: '30' });   // 同時送、參數錯之後都不會卡住
    const f = mk(many(5, () => rec(pl('小明', A), pl('小華', B), 0, { ranked: true })), [], {}, src), scans = () => f.log.filter((l) => l.name !== 'deckRules').length;
    for (const q of [{ kind: 'wr' }, { kind: 'usage' }, { kind: 'wr', arch: '甲型' }, { kind: 'build', cards: '丙' }]) await ok(f, { src: 'ranked', days: '30', ...q }); assert.equal(scans(), 1, '換條件不可以再掃');
    f.data.deckRules = [{ _id: 'r9', name: '改名', includes: ['甲ex'], priority: 1 }]; f.api.dropRules(); assert.equal((await ok(f, { kind: 'wr', src: 'ranked', days: '30' })).rows[0].deck, '改名', '規則改了要重新分類'); assert.equal(scans(), 2);
    f.st.busy = true; const b = await f.call({ kind: 'wr', src: 'casual', days: '30' }); assert.deepEqual([b.code, b.body.error], [503, '忙碌中']); await ok(f, { kind: 'wr', src: 'ranked', days: '30' }); f.st.busy = false; assert.equal(f.st.heavy, 0, '算完要放開');
    const bad = mk([{ ...rec(pl('x', A), pl('y', B), 0), get winner() { throw new Error('讀壞了'); } }], [], {}, src); assert.equal((await bad.call({ kind: 'wr', src: 'casual', days: '30' })).code, 500); assert.equal(bad.st.heavy, 0, '出錯也要放開');
    for (const d of ['7', '30', '90', '180', '365', '0', '7']) await ok(f, { kind: 'wr', src: 'ranked', days: d }); assert.ok(f.api.cache.size <= 6, '記憶體裡的索引要有上限');
    const cap = await ok(mk(many(30, (i) => rec(pl('p' + i, deck({ 1: 1, 3: 1 + i })), pl('靶', B), 0, { endedAt: now - i * 3600000 })), [], { max: 10 }, src), { kind: 'wr', src: 'casual', days: '30', min: '1' }); assert.equal(cap.truncated.length, 1); assert.ok(cap.truncated[0].since > now - 12 * 3600000);
    assert.ok(!/\.(insert|update|replace|delete|bulkWrite|findOneAnd|createIndex)\w*\(/.test(sentinel(src, 'v229-deck-finder').replace(/_dfCache\.delete\(/g, '')), '不可以寫入或建索引'); assert.ok(!/adminDb|firestore/i.test(sentinel(src, 'v229-deck-finder').replace(/零 Firestore/g, '')), '不可以碰 Firestore');
  },
  /** 首頁不數測試站房間；沒帶 home 的（維護工具）照舊。 */
  async home(src) {
    const i = src.indexOf("app.get('/api/admin/stats', requireFirebaseAdmin"), a = src.indexOf('async (req, res)', i), e = src.indexOf('\n  });', a); let fs = 0;
    const cnt = { count: () => ({ get: async () => { fs++; return { data: () => ({ count: 1 }) }; } }) }, h = new Function('db', 'fbInitialized', 'adminDb', 'admin', 'getUsersStatsCached', 'console', 'return ' + src.slice(a, e) + '\n};')({ collection: () => ({ countDocuments: async () => 1 }) }, true, { collection: (n) => (n === 'rooms' ? { where: () => cnt } : { ...cnt, where: () => cnt, get: async () => ({ size: 0, docs: [], forEach() {} }), select: () => ({ get: async () => ({ size: 0, docs: [], forEach() {} }) }) }) }, { firestore: { Timestamp: { fromMillis: () => 0 } } }, async () => ({ total: 1 }), { warn() {}, error() {}, log() {} });
    const run = async (query) => { fs = 0; let b; const res = { json: (x) => { b = x; return res; }, status: () => res }; await h({ query }, res); return [fs, b.firebase]; };
    const full = await run({}), home = await run({ home: '1' }); assert.equal(full[1].total, 3); assert.equal(full[0] - home[0], 4, '首頁要少 4 次 Firestore count'); assert.equal(home[1].total, undefined);
  },
};
console.log('【S】伺服器');
for (const [k, n] of [['src', '來源可以自己勾、三種都能一起算'], ['rank', '勝率排名不讓「2 場全勝」排第一'], ['pick', '原型、卡片、玩家篩選'], ['tourn', '冠軍與前四'], ['usage', '常用牌組與常見構築'], ['build', '用卡片找構築：搭配卡在同一原型內比'], ['fair', '沒作用的卡、匿名同暱稱、社群賽名次不會誤導'], ['load', '只掃一次、忙碌就退、有上限、不寫入'], ['home', '首頁不數測試站房間']]) await t('S-' + k + ' ' + n, () => S[k](SRC));

// ── P 選單設定 ──
const OLD = ['overview', 'oracle-rooms', 'firebase-rooms', 'users', 'moderation', 'feedback', 'tournament', 'ranked', 'ranked-stats', 'tournament-stats', 'deck-rules', 'preset-decks', 'card-policy', 'matches', 'stats', 'monitor', 'broadcast', 'changelog'];
const P = {
  pages(h) {
    const src = h.split('// >>> v6759-admin-pages')[1]?.split('// <<< v6759-admin-pages')[0]; assert.ok(src, '沒有選單設定');
    const { ADMIN_PAGES, adminViewOf } = new Function('window', src + '\nreturn { ADMIN_PAGES, adminViewOf };')({}); assert.equal(ADMIN_PAGES.length, 12);
    const shown = new Set(ADMIN_PAGES.flatMap((p) => p.views.flatMap((v) => [v.tab, v.extra?.tab]).filter(Boolean)));
    for (const o of OLD) { assert.ok(shown.has(o), '舊分頁不見了：' + o); if (o !== 'broadcast') assert.ok(adminViewOf(o), '舊代號進不去：' + o); }
    for (const s of shown) assert.ok(h.includes('id="tab-' + s + '"'), '沒有容器 ' + s);
    for (const p of ADMIN_PAGES) for (const v of p.views) { assert.equal(adminViewOf(p.id + '/' + v.id)?.view, v); const x = [[v.tab, v.part], [v.extra?.tab, v.extra?.part]]; for (const [tab, part] of x) if (part) assert.ok(new RegExp('data-av="[^"]*\\b' + part + '\\b').test(h), tab + ' 沒有標 ' + part); }
    // 每一個 switchTab('…') 的去處都要存在
    const go = [...h.matchAll(/switchTab\(\\?'([\w-]+(?:\/[\w-]+)?)\\?'/g)].map((m) => m[1]); assert.ok(go.length >= 6, String(go)); for (const g of go) assert.ok(adminViewOf(g), '跳到不存在的頁：' + g);
  },
};
console.log('【P】選單');
await t('P1 12 頁；舊的 18 個分頁一個都沒少、舊代號與站內跳轉都進得去', () => P.pages(HTML));
await t('P2 版本標示一致', () => assert.ok(adminVersion(HTML) >= 2000));

// ── U 真後台頁面 ──
await t('P3 點擊事件裡的參數一律走 jsArgAttr（&apos; 會被解碼回引號，玩家暱稱可以變成程式）', () => { assert.ok(!/replace\(\/'\/g, ?'&apos;'\)/.test(HTML)); });
console.log('【U】後台');
const browser = await pwLaunch('v6759 後台改版');
if (browser) {
  const U = async (name, run, o = {}) => t(name, async () => {
    const c = await browser.newContext({ viewport: { width: o.width || 1280, height: 860 }, serviceWorkers: 'block' }); c.setDefaultTimeout(6000); const p = await c.newPage();
    try {
      await p.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (s) => { window.__copied = s; } } }); });
      const f = await mountWorkspace(p, ROOT); await p.waitForTimeout(100); await run(p, f); assert.deepEqual(f.state.pageerrors, []); assert.deepEqual(f.state.unknown, []); assert.deepEqual(f.state.mutations, []);
    } finally { await c.close(); }
  });
  const api = (l) => l.map((r) => r.path);
  const total = (s) => s.split('\n').filter((l) => /^\d+ .+ #\d+$/.test(l)).reduce((n, l) => n + parseInt(l), 0);
  await U('U1 首頁：待辦與選單數字、只讀一次、不數測試站', async (p, { state }) => {
    const n = api(state.reads); assert.ok(state.reads.some((r) => r.path === '/api/admin/stats' && r.query === '?home=1')); assert.equal(n.length, new Set(n).size, '同一支不可以讀兩次');
    const txt = await p.locator('#tab-overview').innerText(); for (const x of ['平手', '意見回饋', '還沒建立', '進行中的對戰']) assert.ok(txt.includes(x), x); assert.equal(await p.locator('.admin-sidebar .tab[data-page=feedback] .badge').innerText(), '8');
    await p.waitForTimeout(1500); assert.equal(state.reads.length, n.length, '不可以輪詢'); await p.getByRole('button', { name: '去裁定' }).click(); await p.locator('#tab-tournament').waitFor(); assert.equal(await p.locator('.admin-subtab[aria-current=true]').innerText(), '賽事');
  });
  await U('U2 同一個監控容器：全站設定、錦標賽規則、異常各讀各的', async (p, { state }) => {
    const read = async (v) => { const n = state.reads.length; await openWorkspaceTab(p, v); await p.waitForTimeout(150); return api(state.reads.slice(n)); };
    const a = await read('settings/settings'), b = await read('health/diag'), c = await read('tournament/rules'), diag = (l) => l.some((x) => x.includes('clientdiag')), lp = (l) => l.some((x) => x.includes('longpoll')), ns = (l) => l.some((x) => x.includes('noshow') || x.includes('player-clock'));
    assert.deepEqual([diag(a), lp(a), ns(a)], [false, true, false]); assert.deepEqual([diag(b), lp(b), ns(b)], [true, false, false]); assert.deepEqual([diag(c), lp(c), ns(c)], [false, false, true]);
    const n = state.reads.length; await openWorkspaceTab(p, 'tournament/season'); assert.deepEqual(api(state.reads.slice(n)), [], '同一次載入換子分頁不可以重讀');
  });
  await U('U3 牌組查詢：來源勾選送出、冠軍、複製出來是 60 張', async (p, { state }) => {
    await openWorkspaceTab(p, 'decks/rank'); const last = () => { const r = state.reads.filter((x) => x.path === '/api/admin/deck-finder').at(-1); return r && new URLSearchParams(r.query); }; assert.equal(last(), undefined, '沒按之前不可以查');
    const box = (i) => p.locator('[data-av=rank] .df-src input').nth(i); await box(2).check(); await p.locator('[data-av=rank]').getByRole('button', { name: '查詢', exact: true }).click(); await p.locator('.df-detail').waitFor(); assert.equal(last().get('src'), 'ranked,tourn,casual');
    await p.locator('.df-detail').getByRole('button', { name: '複製牌組文字' }).click(); const s = await p.evaluate(() => window.__copied); assert.equal(total(s), 60, s); assert.match(s, /^\/\/ 測試原型/);
    await p.locator('.df-t tbody tr').nth(1).getByRole('button', { name: '複製' }).click(); assert.ok((await p.evaluate(() => window.__copied)).includes('寬度1'), '每一列複製的是自己那一副');
    await p.getByRole('button', { name: '冠軍牌組' }).click(); await p.waitForTimeout(200); assert.equal(last().get('kind'), 'champion');
    const n = state.reads.length; for (const i of [0, 1, 2]) await box(i).uncheck(); await p.getByRole('button', { name: '依勝率' }).click(); await p.locator('#df-rank-out [role=alert]').waitFor(); assert.equal(state.reads.length, n, '都沒勾 ⇒ 不送');
  });
  await U('U4 用卡片找構築：加卡、搭配卡一鍵加入、建議構築可複製', async (p, { state }) => {
    await openWorkspaceTab(p, 'decks/build'); await p.fill('#df-add', '測試寶'); await p.locator('[data-av=build]').getByRole('button', { name: '加入', exact: true }).click(); assert.match(await p.locator('#df-chips').innerText(), /測試寶可夢/, '只打一部分、只有一張符合 ⇒ 直接加入');
    await p.getByRole('button', { name: '找構築', exact: true }).click(); await p.locator('.df-build').waitFor(); await p.locator('#df-build-out').getByRole('button', { name: '加入', exact: true }).first().click(); await p.waitForTimeout(200);
    assert.equal(new URLSearchParams(state.reads.filter((x) => x.path === '/api/admin/deck-finder').at(-1).query).get('cards'), '測試寶可夢|基本【草】能量');
    await p.locator('#df-build-out .df-detail').getByRole('button', { name: '複製牌組文字' }).click(); assert.equal(total(await p.evaluate(() => window.__copied)), 60);
  });
  await U('U5 玩家頁：點到那一格才讀、上一頁回原本那一頁', async (p, { state }) => {
    await openWorkspaceTab(p, 'players/accounts'); await p.fill('.admin-find input', 'player0@example.test'); await p.press('.admin-find input', 'Enter'); await p.locator('.pl-tabs').waitFor(); await p.waitForTimeout(200); const lazy = ['/api/admin/ranked/player', '/api/admin/moderation/lookup']; assert.ok(!api(state.reads).some((x) => lazy.includes(x) || x.includes('/users/by-email/')), '沒點之前不可以讀');
    for (const k of ['decks', 'ranked', 'cases', 'ranked']) { await p.evaluate((x) => playerPart(x), k); await p.waitForTimeout(120); } assert.equal(api(state.reads).filter((x) => x === lazy[0]).length, 1, '再點回來不重讀'); assert.ok(api(state.reads).includes(lazy[1]));
    await p.goBack(); await p.waitForTimeout(150); assert.equal(await p.locator('#tab-users').isVisible(), true);
  });
  await U('U6 強制裁定看得到玩家名字；對戰紀錄每一側各自複製一副', async (p) => {
    await openWorkspaceTab(p, 'tournament/event'); const b = p.locator('#tab-tournament b').filter({ hasText: '小智' }).first(); const lum = await b.evaluate((e) => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).reduce((a, x) => a + Number(x), 0)); assert.ok(lum < 380, '名字是白字');
    await p.evaluate(() => showPlayerDetail('player0@example.test')); await p.locator('.pl-tabs').waitFor(); await p.waitForTimeout(150); await p.evaluate(() => showMatchDeck('m0')); const c = p.locator('#modal-container').getByRole('button', { name: /複製/ }); await c.first().waitFor(); assert.equal(await c.count(), 2);
    for (const i of [0, 1]) { await c.nth(i).click(); assert.equal(total(await p.evaluate(() => window.__copied)), 60, '一次只能是一副'); }
  });
  await U('U7 玩家排行的暱稱含引號也不會變成程式', async (p, { data }) => {
    data.users[3].email = null; data.users[3].displayName = "x');window.__x=1;//"; await openWorkspaceTab(p, 'stats/stats'); const a = p.locator('#tab-stats a.player-name').filter({ hasText: 'window.__x' }).first(); await a.waitFor({ state: 'attached' }); await a.evaluate((e) => e.click()); await p.waitForTimeout(200);
    assert.equal(await p.evaluate(() => window.__x), undefined); assert.equal(await p.locator('#tab-player').isVisible(), true, '沒有 Email 的玩家也要點得開');
  });
  await U('U8 排行還在算時去查構築，兩邊都要有結果；換條件只留最後一次', async (p, { state }) => {
    await openWorkspaceTab(p, 'decks/build'); await p.fill('#df-add', '測試寶可夢'); let free; state.hold = (u) => (u.pathname === '/api/admin/deck-finder' && u.searchParams.get('kind') === 'wr' ? new Promise((k) => { free = k; }) : null);
    await openWorkspaceTab(p, 'decks/rank'); await p.locator('[data-av=rank]').getByRole('button', { name: '查詢', exact: true }).click(); await p.waitForTimeout(100); await openWorkspaceTab(p, 'decks/build'); await p.getByRole('button', { name: '找構築', exact: true }).click(); await p.locator('.df-build').waitFor(); free(); await p.waitForTimeout(200);
    await openWorkspaceTab(p, 'decks/rank'); assert.ok(await p.locator('#df-rank-out .df-t').isVisible(), '排行停在計算中');
  });
  await U('U9 每一頁的按鈕都看得到字（對比至少 3）、按下去的函式都存在', async (p) => {
    const bad = [], pages = await p.locator('.admin-sidebar .tab').evaluateAll((l) => l.map((b) => b.dataset.page));
    for (const pg of pages) { await p.locator(`.admin-sidebar .tab[data-page=${pg}]`).click(); const n = Math.max(1, await p.locator('.admin-subtab').count());
      for (let i = 0; i < n; i++) { if (i) await p.locator('.admin-subtab').nth(i).click(); if (pg === 'decks' && !i) await p.locator('[data-av=rank]').getByRole('button', { name: '查詢', exact: true }).click(); await p.waitForTimeout(250);
        bad.push(...await p.evaluate((w) => { const rgb = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.length > 3 && m[3] < .5 ? null : m.slice(0, 3); }, L = (c) => { const f = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
          const gone = [...document.querySelectorAll('#app-section [onclick],#app-section [onchange]')].flatMap((e) => [...((e.getAttribute('onclick') || '') + ';' + (e.getAttribute('onchange') || '')).matchAll(/(?:^|[;\s{])([A-Za-z_$][\w$]*)\(/g)].map((m) => m[1])).filter((f) => !['if', 'for', 'return'].includes(f) && typeof window[f] !== 'function').map((f) => w + ' 沒有這個函式 ' + f);
          return [...new Set([...gone, ...[...document.querySelectorAll('#app-section button')].filter((b) => !b.disabled && b.textContent.trim() && b.checkVisibility()).map((b) => { let e = b, bg = null; while (e && !bg) { bg = rgb(getComputedStyle(e).backgroundColor); e = e.parentElement; } const x = L(rgb(getComputedStyle(b).color)), y = L(bg || [255, 255, 255]), c = (Math.max(x, y) + .05) / (Math.min(x, y) + .05); return c < 3 ? w + ' ' + b.textContent.trim().slice(0, 12) + ' ' + c.toFixed(1) : ''; }).filter(Boolean)])]; }, pg + '-' + i)); } }
    assert.deepEqual(bad, []);
  });
  await U('U10 讀取失敗：廣播不給空白表單、儲存牌組再點會重讀、未進場時間說讀不到', async (p, { state }) => {
    const fake = { by: 1, ns: 1 }; await p.route('**/api/**', async (route) => { const u = new URL(route.request().url()).pathname; if ((u.includes('/users/by-email/') && fake.by-- > 0) || u.includes('/admin/noshow')) { state.reads.push({ path: u, query: '' }); return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"壞了"}' }); } return route.fallback(); });
    await openWorkspaceTab(p, 'tournament/rules'); await p.waitForTimeout(200); assert.match(await p.locator('#tab-monitor').innerText(), /讀不到目前的設定/);
    await p.evaluate(() => openPlayer('player0@example.test')); await p.locator('.pl-tabs').waitFor(); await p.evaluate(() => playerPart('decks')); await p.waitForTimeout(200); assert.match(await p.locator('#player-decks-section').innerText(), /讀取失敗/); await p.evaluate(() => playerPart('decks')); await p.waitForTimeout(200); assert.match(await p.locator('#player-decks-section').innerText(), /我的牌組/);
    await p.evaluate(() => { window.__fsFail = true; }); await openWorkspaceTab(p, 'settings/settings'); await p.waitForTimeout(200); assert.equal(await p.locator('#bc-save').count(), 0, '讀不到還給儲存，會把原本的廣播蓋掉'); assert.match(await p.locator('#tab-broadcast').innerText(), /讀不到/);
  });
  await U('U12 首頁某一項讀不到 ⇒ 選單上原本的數字不可以被清掉', async (p) => {
    const b = p.locator('.admin-sidebar .tab[data-page=feedback] .badge'); assert.equal(await b.innerText(), '8'); await p.route('**/api/admin/stats?home=1', (r) => r.fulfill({ status: 500, body: 'x' })); await openWorkspaceTab(p, 'home/home'); await p.waitForTimeout(300); assert.match(await p.locator('#tab-overview').innerText(), /讀不到/); assert.equal(await b.innerText(), '8');
  });
  await U('U11 處理完選單上的數字跟著變；全站設定同一份 Firestore 文件只讀一次', async (p) => {
    const b = p.locator('.admin-sidebar .tab[data-page=tournament] .badge'); assert.equal(await b.innerText(), '1'); await p.route('**/tie-matches**', (r) => r.fulfill({ contentType: 'application/json', body: '{"ties":[]}' })); await openWorkspaceTab(p, 'tournament/event'); await p.waitForTimeout(200); assert.equal(await b.isVisible(), false);
    const fs = () => p.evaluate(() => window.__fixtureFsReads || 0), n = await fs(); await openWorkspaceTab(p, 'settings/settings'); await p.waitForTimeout(200); assert.equal(await fs() - n, 2, '卡片政策一次、廣播一次');
  });
  await browser.close();
}

await t('Y1 HEAD-FAIL：v6.758', async () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6759 Y1', '由 Z1 突變涵蓋'); return; }
  const g = (p) => { const r = readBaseBlob(ROOT, BASE, p); assert.ok(r.ok); return norm(r.out); }, s = g('oracle-admin/server_admin_patch.js'), h = g('oracle-admin/admin.html');
  for (const f of [() => S.src(s), () => S.home(s), () => P.pages(h), () => assert.ok(adminVersion(h) >= 2000)]) await assert.rejects(async () => f());
});
await t('Z1 突變都要翻紅', async () => {
  const alive = [], mut = async (name, src, a, b, f) => { assert.equal(src.split(a).length - 1, 1, '突變錨點不唯一：' + name); await f(src); try { await f(src.replace(a, () => b)); alive.push(name); } catch { /* 預期翻紅 */ } };
  await mut('改用原始勝率排序', SRC, '.sort((a, b) => wilsonLower(b.w, b.w + b.l, DF_Z) - wilsonLower(a.w, a.w + a.l, DF_Z) || (b.w + b.l) - (a.w + a.l)', '.sort((a, b) => _dfRate(b.w, b.l) - _dfRate(a.w, a.l) || (b.w + b.l) - (a.w + a.l)', S.rank);
  await mut('給最早用的牌表', SRC, 'if (!e.last || r.at >= e.at) { e.at', 'if (!e.last || r.at < e.at) { e.at', S.rank);
  await mut('必含的卡只要一張', SRC, 'need.every((k) => _dfHas(r.deck, k))', 'need.some((k) => _dfHas(r.deck, k))', S.pick);
  await mut('搭配卡不分原型', SRC, "let s = S.get(r.deck.arch); if (!s) S.set(r.deck.arch, s", "let s = S.get('x'); if (!s) S.set('x', s", S.build);
  await mut('搭配卡不看信心', SRC, '.filter((e) => e.low > 0)', '', S.build);
  await mut('門檻不看比較幾張', SRC, '_dfCrit(0.1 / list.length,', '_dfCrit(0.05,', S.fair);
  await mut('每場當成獨立', SRC, 'v += e * e;', 'v += 0 * e;', S.fair);
  await mut('匿名同暱稱合併', SRC, 'if (!r.email) continue;', '', S.fair);
  await mut('社群賽也推亞軍四強', SRC, "&& !a.communityEvent /*", '/*', S.fair);
  await mut('每次都重掃', SRC, 'ix.sig === sig && Date.now() - ix.at < DF_TTL_MS ? ix : null', 'false ? ix : null', S.load);
  await mut('規則改了不重算', SRC, 'return ix && ix.sig === sig &&', 'return ix &&', S.load);
  await mut('出錯不放開', SRC, 'return sources.map((s, i) => have[i] || made[s]);\n      } finally { heavy(); }', 'heavy(); return sources.map((s, i) => have[i] || made[s]);\n      } finally { }', S.load);
  await mut('牌表沒有上限', SRC, 'if (ix.decks.size >= DF_MAX_DECKS) { ix.truncated = true; return null; }', '', S.load);
  await mut('未進場也算戰績', SRC, 'if (!archTournMatchCounts(m)) continue;\n          for (const uid of [m.p1uid, m.p2uid]) { const r', 'for (const uid of [m.p1uid, m.p2uid]) { const r', S.tourn);
  await mut('冠軍含一般對戰', SRC, "kind === 'champion' || kind === 'top4' ? ['tourn'] :", 'false ? [] :', S.tourn);
  await mut('首頁照數測試站', SRC, "if (!(req.query && req.query.home === '1')) try {", 'try {', S.home);
  await mut('舊分頁漏掉', HTML, "{ id:'preset', label:'預設牌組', tab:'preset-decks'", "{ id:'preset', label:'預設牌組', tab:'decks'", P.pages);
  assert.deepEqual(alive, [], '沒翻紅：' + alive.join('、'));
});
console.log(`\n=== v6.759（後台改版）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
