import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { revertV6724IfPresent } from './lib/revert-v6724-profile-post-engagement.mjs';
import { V6723_PAIRS, revertV6723IfPresent } from './lib/revert-v6723-deck-post-author.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SAP = 'oracle-admin/server_admin_patch.js';
const BASE = '675db1cd312ff4af64a32f5caa1fd06d0657d3cd';
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const current = revertV6724IfPresent(SAP, read(SAP));
const headFail = process.argv.includes('--src-base');
const base = () => {
  const blob = readBaseBlob(ROOT, BASE, SAP);
  assert.ok(blob.ok, '--src-base 需要上一版 Git 提交');
  return blob.out.replace(/\r\n/g, '\n');
};
const official = 'admin@ptcg-tw-sim.com';
const email = 'the-long-account-prefix-before-at@example.test';
const member = { uid: 'uid-fixture', email, name: email.split('@')[0].slice(0, 24), verified: true, emailVerified: true };
const entries = [{ cardId: '1', count: 60 }];

function compile(source) {
  const tree = parse(source, { ecmaVersion: 'latest' });
  const functions = new Map();
  const routes = new Map();
  let emailRegex;
  function visit(node) {
    if (node.type === 'FunctionDeclaration') functions.set(node.id.name, node);
    if (node.type === 'VariableDeclarator' && node.id.name === 'FR_EMAIL_RE') emailRegex = node.init;
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression'
      && node.callee.object.name === 'app' && node.callee.property.name === 'post') {
      const route = node.arguments[0]?.value;
      if (route === '/api/deck-posts' || route === '/api/deck-posts-tournament/submit') routes.set(route, node);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.filter((item) => item?.type).forEach(visit);
      else if (value?.type) visit(value);
    }
  }
  visit(tree);
  const pick = (node) => source.slice(node.start, node.end);
  const names = ['dpIdentity', 'dpNormalizeEntries', 'dpValidateDeck', 'dpHash', 'dpPublic', 'dpInsert'];
  if (functions.has('dpDefaultAuthorName')) names.push('_frNormEmail', '_profCleanText', 'dpDefaultAuthorName', 'dpHasUnlimitedPosts');
  const code = names.map((name) => pick(functions.get(name))).join('\n');
  return new Function('deps', `
    const { app, db, DPOSTS, TARCHIVE, tournIdentity, getLastRegisteredNick, dpRate, dpRateRefund, TENG } = deps;
    const PROF_COLL = 'playerProfiles', PROF_NICK_MAX = 16, FR_EMAIL_RE = ${pick(emailRegex)};
    const DP_PER_DAY = 3, DP_ALIVE_CAP = 10, DP_MAX_NAME = 40, DP_MAX_NOTES = 200;
    const DP_POST_COOLDOWN = 60000, DP_TOURN_WINDOW_MS = 86400000 * 30;
    const TPOOL = new Map([['1', {}]]), _dpListCache = new Map();
    const dpPlacementOf = () => '冠軍', dpClassify = async () => '';
    ${code}
    ${[...routes.values()].map(pick).join(';\n')}
    return { dpPublic };
  `);
}

async function submit(register, opts = {}) {
  const calls = [], docs = [], routes = new Map();
  const id = opts.id || member;
  const input = { deckName: '測試牌組', entries, email: official, emailVerified: true, authorName: '偽造作者', ...opts.body };
  const handlers = register({
    app: { post: (path, fn) => routes.set(path, fn) },
    tournIdentity: async () => id,
    getLastRegisteredNick: async (uid) => { calls.push(['registration', uid]); return opts.registered; },
    db: { collection: (name) => ({
      findOne: async (query, options) => {
        calls.push(['profile', name, query, options]);
        if (opts.profileError) throw new Error('名片暫時無法讀取');
        return opts.nick == null ? null : { nick: opts.nick };
      },
    }) },
    DPOSTS: {
      findOne: async (query) => { calls.push(['dedup', query]); return opts.duplicate ? { _id: 'existing' } : null; },
      countDocuments: async (query) => {
        calls.push(['count', query]);
        return (query.createdAt ? opts.day : opts.alive) || 0;
      },
      insertOne: async (doc) => { docs.push(doc); },
    },
    TARCHIVE: { findOne: async () => ({
      eventName: '賽事', finishedAt: Date.now(),
      players: [{ uid: id.uid, name: '歸檔參賽名', deckEntries: entries }],
    }) },
    TENG: opts.invalidDeck ? { validateDeck: () => ({ legal: false, issues: ['牌組不合法'] }) } : {},
    dpRate: () => !opts.cooldown,
    dpRateRefund: () => {},
  });
  let status = 200;
  let body;
  const res = { status(code) { status = code; return this; }, json(data) { body = data; return this; } };
  const path = opts.tournament ? '/api/deck-posts-tournament/submit' : '/api/deck-posts';
  await routes.get(path)({ body: input }, res);
  return { status, body, calls, publicPost: docs[0] ? handlers.dpPublic(docs[0]) : null };
}

const checks = [
  ['一般投稿優先公開名片暱稱，命中即省掉賽事查詢', { nick: '  名片暱稱  ', registered: '報名暱稱' }, (r) => {
    assert.equal(r.status, 200);
    assert.equal(r.publicPost.authorName, '名片暱稱');
    assert.equal(r.publicPost.email, undefined);
    assert.equal(r.calls.some(([kind]) => kind === 'registration'), false);
    assert.deepEqual(r.calls.find(([kind]) => kind === 'profile'),
      ['profile', 'playerProfiles', { _id: email }, { projection: { _id: 0, nick: 1 } }]);
  }],
  ['無名片時保留真正的報名暱稱', { registered: '報名暱稱' }, (r) => assert.equal(r.publicPost.authorName, '報名暱稱')],
  ['名片暫時讀不到時採用真正的帳號顯示名', { profileError: true, id: { ...member, name: '帳號顯示名' } },
    (r) => assert.equal(r.publicPost.authorName, '帳號顯示名')],
  ['舊版預填報名暱稱與帳號名稱都不能帶出截短的 Email 前綴', { registered: email.slice(0, 16) },
    (r) => assert.equal(r.publicPost.authorName, '玩家')],
  ['未設公開暱稱時不以完整信箱當備援名稱', { registered: email, id: { ...member, name: 'other@example.test' } },
    (r) => assert.equal(r.publicPost.authorName, '玩家')],
  ['已驗證官方帳號超過兩種篇數上限仍可投稿', { id: { ...member, email: official.toUpperCase() }, day: 23, alive: 50 }, (r) => {
    assert.equal(r.status, 200);
    assert.equal(r.calls.filter(([kind]) => kind === 'count').length, 0);
  }],
  ['一般會員每天仍限三篇，即使請求自行宣告官方信箱', { day: 3 }, (r) => {
    assert.equal(r.status, 429);
    assert.match(r.body.error, /每日/);
  }],
  ['一般會員仍限十篇未刪除的文章', { alive: 10 }, (r) => {
    assert.equal(r.status, 429);
    assert.match(r.body.error, /10 篇/);
  }],
  ['同一個官方地址但沒有驗證信箱仍有篇數上限', { id: { ...member, email: official, emailVerified: false }, day: 3 },
    (r) => assert.equal(r.status, 429)],
  ['已驗證近似地址仍有上限', { id: { ...member, email: official + '.test' }, alive: 10 }, (r) => assert.equal(r.status, 429)],
  ['尚未登入不能靠 payload 投稿', { id: { ...member, email: official, verified: false } }, (r) => assert.equal(r.status, 403)],
  ['官方帳號仍防止重複牌組', { id: { ...member, email: official }, duplicate: true }, (r) => assert.equal(r.status, 409)],
  ['官方帳號保留防連點冷卻', { id: { ...member, email: official }, cooldown: true }, (r) => assert.equal(r.status, 429)],
  ['遭拒絕的牌組不提前讀名片', { body: { entries: [] }, nick: '名片暱稱' }, (r) => {
    assert.equal(r.status, 400);
    assert.deepEqual(r.calls, []);
  }],
  ['已核實名次的投稿維持該場歸檔暱稱', { tournament: true, body: { eventId: 'event-fixture' }, nick: '名片暱稱' }, (r) => {
    assert.equal(r.publicPost.authorName, '歸檔參賽名');
    assert.equal(r.calls.some(([kind]) => kind === 'profile' || kind === 'registration'), false);
  }],
  ['官方帳號免計篇數仍須通過完整牌組驗證',
    { id: { ...member, email: official }, day: 23, alive: 50, invalidDeck: true }, (r) => {
      assert.equal(r.status, 400);
      assert.equal(r.body.error, '牌組不合法');
      assert.equal(r.publicPost, null);
      assert.equal(r.calls.some(([kind]) => kind === 'count' || kind === 'profile' || kind === 'dedup'), false);
    }],
];

const build = compile(headFail ? base() : current);
let failed = 0;
for (const [name, opts, verify] of checks) {
  try { verify(await submit(build, opts)); console.log('  ✓ ' + name); }
  catch (error) { failed++; console.error('  ✗ ' + name + '\n    ' + error.message); }
}

if (!headFail) {
  const mutations = [
    ['if (nick) return nick;', 'if (false) return nick;', 0],
    ['prefix.slice(0, 16), prefix.slice(0, 24), email?.slice(0, 16), ', 'prefix.slice(0, 24), ', 3],
    ['!_frNormEmail(name) && ', '', 4],
    ['if (!dpHasUnlimitedPosts(id)) {', 'if (true) {', 5],
    ["id.emailVerified === true && _frNormEmail(id.email)", "_frNormEmail(id.email)", 8],
    ["_frNormEmail(id.email) === 'admin@ptcg-tw-sim.com'", "_frNormEmail(id.email).startsWith('admin@ptcg-tw-sim.com')", 9],
    ["tournament ? (authorName || '玩家') : await dpDefaultAuthorName(id)", 'await dpDefaultAuthorName(id)', 14],
    ['const bad = tournament ? null : dpValidateDeck(norm, deckName);',
      'const bad = tournament || dpHasUnlimitedPosts(id) ? null : dpValidateDeck(norm, deckName);', 15],
  ];
  for (const [from, to, index] of mutations) {
    assert.equal(current.split(from).length, 2, '突變錨點必須唯一：' + from);
    const [name, opts, verify] = checks[index];
    const result = await submit(compile(current.replace(from, to)), opts);
    assert.throws(() => verify(result), { code: 'ERR_ASSERTION' }, '突變存活：' + from);
    console.log('  ✓ 真程式突變被抓到：' + name);
  }
  if (hasBaseCommit(ROOT, BASE)) {
    const release = execFileSync('git', ['log', '-1', '--diff-filter=A', '--format=%H', '--',
      'scripts/lib/revert-v6723-deck-post-author.mjs'], { cwd: ROOT, encoding: 'utf8' }).trim();
    for (const path of Object.keys(V6723_PAIRS)) {
      const historical = readBaseBlob(ROOT, BASE, path);
      const releaseFile = release ? readBaseBlob(ROOT, release, path) : { ok: true, out: read(path) };
      assert.ok(historical.ok && releaseFile.ok, '缺少指定版次：' + path);
      const expected = historical.out.replace(/\r\n/g, '\n');
      assert.equal(revertV6723IfPresent(path, releaseFile.out), expected, '還原差異：' + path);
      assert.equal(revertV6723IfPresent(path, expected), expected, '歷史原樣：' + path);
      console.log('  ✓ 精確還原與歷史 no-op：' + path);
    }
  } else {
    shallowSkip('v6723', '需 v6.722 commit');
  }
}
console.log(`${failed} 失敗／${checks.length} 行為${headFail ? '（HEAD-FAIL）' : ''}`);
if (failed) process.exitCode = 1;
