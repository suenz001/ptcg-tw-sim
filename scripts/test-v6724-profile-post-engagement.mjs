import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'acorn';
import { build } from 'esbuild';
import { compile } from 'svelte/compiler';
import { pwLaunch } from './lib/pw.mjs';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { V6724_PAIRS, revertV6724IfPresent } from './lib/revert-v6724-profile-post-engagement.mjs';
import { TAIL_ANCHOR, TEV_ANCHOR, NEW_TAIL_SHA_V6724, NEW_TEV_SHA_V6724, NEW_TEV_LEN_V6724, revertV6724 } from './lib/tourn-revert-v6724.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SAP = 'oracle-admin/server_admin_patch.js';
const BASE = '856ff5173466682db2883b783242b03a7bb193f8';
const headFail = process.argv.includes('--src-base');
const read = rel => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const getBase = () => {
  const b = readBaseBlob(ROOT, BASE, SAP);
  assert.ok(b.ok, 'HEAD-FAIL 要有上一版提交');
  return b.out;
};
const source = headFail ? getBase() : read(SAP);

const email = 'post-fixture@example.test';
const uid = 'author-fixture';
const viewer = { uid, email, name: '作者名', verified: true, emailVerified: true };
const exits = {
  me: '/api/player-profile/me',
  save: '/api/player-profile/save',
  view: '/api/player-profile/view',
  post: '/api/deck-posts',
  mine: '/api/deck-posts-mine',
};
function extract(source) {
  const names = new Map();
  const routes = new Map();
  const constants = new Map();
  const selected = new Set(Object.values(exits));
  const piece = node => source.slice(node.start, node.end);
  function visit(node) {
    if (node.type === 'FunctionDeclaration') names.set(node.id.name, piece(node));
    if (node.type === 'VariableDeclarator' && node.init && node.id.type === 'Identifier') constants.set(node.id.name, piece(node.init));
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.object.name === 'app'
        && selected.has(node.arguments[0]?.value)) routes.set(node.arguments[0].value, piece(node));
    for (const v of Object.values(node)) {
      if (Array.isArray(v)) v.filter(item => item?.type).forEach(visit);
      else if (v?.type) visit(v);
    }
  }
  visit(parse(source, { ecmaVersion: 'latest' }));
  const functionNames = [
    '_frNormEmail', '_profCleanText', '_profFirstNick', '_profCleanBio', '_profReadPostEngagement', '_profLoadPostEngagement', '_profBuildPublicCard',
    // v6.726（Rule 40）：投稿互動改成三態（沒設定過 ⇒ 互動 > 0 才顯示），判準在這兩支；/me 多回好友邀請收件碼（替身）
    '_profEffectiveShowPostEngagement', '_profPostEngagementPref',
    'dpIdentity', 'dpNormalizeEntries', 'dpValidateDeck', 'dpHash', 'dpPublic', 'dpDefaultAuthorName', 'dpHasNoDailyPostLimit',
    'dpHasUnlimitedPosts', 'dpIsOfficialPublisher', 'dpVerifyOfficialPublisher', 'dpInsert',
  ];
  const constantNames = [
    'FR_EMAIL_RE', 'PROF_COLL', 'PROF_NICK_MAX', 'PROF_BIO_MAX', 'PROF_MAX_HONORS', 'PROF_TTL_MS',
    '_profPostEngagementCache', '_profPostEngagementInFlight', '_profRateMap',
    'DP_PER_DAY', 'DP_ALIVE_CAP', 'DP_POST_COOLDOWN', 'DP_MAX_NAME', 'DP_MAX_NOTES', 'DP_OWNER_PAGE_INDEX',
  ];
  assert.equal(routes.size, selected.size);
  return new Function('deps', `
    const { app, db, DPOSTS, profileVerify, tournIdentity, TADMIN } = deps;
    const FR_REG_COLL = 'tournamentRegistrations', FR_COLL = 'friendships';
    const TPOOL = new Map([['1', {}]]), TENG = {}, _dpListCache = new Map();
    const _profVerifyAuth = profileVerify, _profClampCrop = () => null, _profClampFrame = () => null;
    const _profIsGoogleVerified = async () => false, friendsEnabled = async () => false;
    const _profKeyForEmail = () => 'profile-fixture';
    const _frRinvKeyFor = async () => 'k'.repeat(24);   // v6.726 /me 的收件碼（替身）
    const _profLoadSummary = async () => ({ honors: [], champOfficial: 0, champCommunity: 0, totalWins: 15 });
    const _profResolveTarget = async () => ({ email: '${email}', uid: 'wrong-fallback', fallbackNick: '備用名' });
    const dpRate = () => true, dpRateRefund = () => {}, dpClassify = async () => '其他';
    const getLastRegisteredNick = async () => '報名暱稱';
    ${constantNames.filter(name => constants.has(name)).map(name => 'const ' + name + ' = ' + constants.get(name) + ';').join('\n')}
    ${functionNames.filter(name => names.has(name)).map(name => names.get(name)).join('\n')}
    ${[...routes.values()].join(';\n')}
  `);
}

function harness(register, opts = {}) {
  const routes = new Map(), calls = [];
  let doc = { _id: email, uid, nick: '名片', profileKey: 'profile-fixture', ...opts.profile };
  let rows = opts.rows || [];
  const identity = opts.identity || viewer;
  const app = {
    get: (path, handler) => routes.set(path, handler),
    post: (path, handler) => routes.set(path, handler),
  };
  const DPOSTS = {
    findOne: async () => null,
    countDocuments: async query => {
      calls.push(['count', query]);
      return query.createdAt ? opts.day || 0 : opts.alive || 0;
    },
    insertOne: async post => { calls.push(['insert', post]); },
    aggregate: (pipeline, options) => {
      calls.push(['aggregate', pipeline, options]);
      return { toArray: async () => {
        if (opts.wait) await opts.wait;
        if (opts.dbError) throw new Error('索引未完成');
        const matched = rows.filter(row => Object.entries(pipeline[0].$match).every(([key, v]) => row[key] === v));
        const totals = Object.fromEntries(Object.entries(pipeline[1].$group).filter(([name]) => name !== '_id').map(([name, { $sum }]) => [
          name, matched.reduce((sum, row) => sum + (row[$sum.slice(1)] || 0), 0),
        ]));
        return matched.length ? [totals] : [];
      } };
    },
    find: (query, options) => {
      calls.push(['find', query, options]);
      let found = rows.filter(row => row.uid === query.uid && (!query.$or || row.createdAt < query.$or[0].createdAt.$lt
        || (row.createdAt === query.$or[1].createdAt && row._id < query.$or[1]._id.$lt)));
      return {
        sort(sort) {
          found = found.slice().sort((a, b) => (b.createdAt - a.createdAt) || (sort._id ? b._id.localeCompare(a._id) : 0));
          return this;
        },
        limit(n) {
          found = found.slice(0, n);
          return this;
        },
        async toArray() {
          if (opts.indexBuilding && options.hint?.createdAt) throw Object.assign(new Error('hint index 未就緒'), { code: 2 });
          return found;
        },
      };
    },
  };
  const db = {
    collection(name) {
      if (name === 'deckPosts') return DPOSTS;
      if (name === 'tournamentRegistrations') return {
        find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => opts.regs ?? [{ name: '報名暱稱' }] }) }) }),
      };
      assert.equal(name, 'playerProfiles');
      return {
        findOne: async () => doc,
        updateOne: async (_, change) => { doc = { ...doc, ...change.$set }; },
      };
    },
  };
  register({
    app, db, DPOSTS, tournIdentity: async () => identity,
    TADMIN: { auth: () => ({ getUser: async id => {
      calls.push(['auth', id]);
      if (!opts.liveAuth) throw Object.assign(new Error('無法讀取帳號'), { code: opts.authErrorCode });
      return opts.liveAuth;
    } }) },
    profileVerify: async (_req, { required }) => required ? { ...identity, ...opts.me } : {},
  });
  async function request(route, query = {}, body = {}) {
    let code = 200, value;
    const headers = new Map();
    await routes.get(exits[route])({ query, body }, {
      set(name, data) { headers.set(name, data); }, status(status) { code = status; return this; }, json(data) { value = data; },
    });
    return { code, value, headers };
  }
  return { request, calls };
}

const statsRows = [
  { uid, status: 'published', likeCount: 25, downloadCount: 300 },
  { uid, status: 'published', downloadCount: 923 },
  { uid, status: 'hidden', likeCount: 9000 },
  { uid, status: 'deleted', downloadCount: 9000 },
  { uid: 'wrong-fallback', status: 'published', likeCount: 7000 },
];
const mineRows = Array.from({ length: 110 }, (_, i) => ({
  _id: 'dp_fixture_' + (i + 100).toString(36), uid, status: 'published', createdAt: 1000,
})).concat([{ _id: 'dp_someone_else', uid: 'wrong-fallback', createdAt: 1001 }]);
const deck = { deckName: '測試投稿', entries: [{ cardId: '1', count: 60 }] };
const checks = {
  unlimited: async register => {
    const h = harness(register, { alive: 37 });
    assert.equal((await h.request('post', {}, deck)).code, 200);
    assert.equal(h.calls.filter(([kind]) => kind === 'count').length, 1);
  },
  daily: async register => {
    const h = harness(register, { day: 3 });
    assert.equal((await h.request('post', {}, deck)).code, 429);
    const official = harness(register, { identity: { ...viewer, email: 'admin@ptcg-tw-sim.com' }, day: 3 });
    assert.equal((await official.request('post', {}, deck)).code, 200);
  },
  staleOfficial: async register => {
    const official = { ...viewer, email: 'admin@ptcg-tw-sim.com', emailVerified: false };
    const live = { uid, email: official.email, emailVerified: true };
    const h = harness(register, { identity: official, day: 3, liveAuth: live });
    assert.equal((await h.request('post', {}, deck)).code, 200);
    assert.deepEqual(h.calls.find(([kind]) => kind === 'auth'), ['auth', uid]);
    for (const mismatch of [{ emailVerified: false }, { email: 'other@example.test' }, { uid: 'wrong' }, { disabled: true }]) {
      const current = harness(register, { identity: official, day: 3, liveAuth: { ...live, ...mismatch } });
      const result = await current.request('post', {}, deck);
      assert.equal(result.code, 403);
      assert.match(result.value.error, /驗證/);
      assert.equal(current.calls.some(([kind]) => kind === 'insert'), false);
    }
    const missing = harness(register, { identity: official, day: 3, authErrorCode: 'auth/user-not-found' });
    assert.equal((await missing.request('post', {}, deck)).code, 403);
    const unavailable = harness(register, { identity: official, day: 3 });
    assert.equal((await unavailable.request('post', {}, deck)).code, 503);
  },
  publicSum: async register => {
    const h = harness(register, { profile: { showPostEngagement: true }, rows: statsRows });
    const { value, headers } = await h.request('view');
    assert.equal(value.postEngagement, 1248);
    assert.equal(headers.get('Cache-Control'), 'private, no-store');
    assert.equal(value.showPostEngagement, true);
    assert.equal(value.email, undefined);
    assert.deepEqual(h.calls[0][2], { hint: { uid: 1 }, maxTimeMS: 600 });
    await h.request('view');
    assert.equal(h.calls.length, 1);
  },
  hidden: async register => {
    // ⭐v6.726（Rule 40，站長 2026-12-14 改成「預設顯示、互動 0 不顯示」）：
    //   原意「玩家關閉 ⇒ 不顯示、連查都不查」保留，但「明確關閉」現在要帶 showPostEngagementSetAt（v2.08 起玩家真的按過才寫）。
    const h = harness(register, { profile: { showPostEngagement: false, showPostEngagementSetAt: 1 }, rows: statsRows });
    const { value } = await h.request('view');
    assert.equal(value.showPostEngagement, false);
    assert.equal(value.postEngagement, null);
    assert.equal(h.calls.length, 0);
    // 沒設定過（含 v6.724～v6.725 舊編輯器寫進去、沒有 SetAt 的 false）＋互動 > 0 ⇒ 顯示
    for (const profile of [{}, { showPostEngagement: false }]) {
      const a = harness(register, { profile, rows: statsRows });
      const r = (await a.request('view')).value;
      assert.equal(r.showPostEngagement, true);
      assert.equal(r.postEngagement, 1248);
    }
    // 沒設定過＋互動 0 ⇒ 不顯示
    const z = harness(register, { profile: {}, rows: [] });
    const rz = (await z.request('view')).value;
    assert.equal(rz.showPostEngagement, false);
    assert.equal(rz.postEngagement, null);
  },
  mineStats: async register => {
    const h = harness(register, { rows: statsRows });
    const bootstrap = await h.request('me');
    assert.equal(bootstrap.code, 200);
    assert.equal(bootstrap.value.profile.postEngagement, undefined);
    assert.equal(h.calls.length, 0);
    const edit = await h.request('me', { postEngagement: '1' });
    assert.equal(edit.value.profile.postEngagement, 1248);
    assert.equal(edit.value.profile.defaultNick, '報名暱稱');
    const blank = harness(register, { profile: { nick: '' }, rows: statsRows });   // v6.778 沒設過名稱 ⇒ 帶入報名暱稱並存進名片（一次）
    assert.equal((await blank.request('me')).value.profile.nick, '報名暱稱');
    assert.equal((await blank.request('view')).value.nick, '報名暱稱');
    const lobby = async (ln, name) => (await harness(register, { profile: { nick: '' }, rows: statsRows, regs: [], me: { name } }).request('me', { ln })).value.profile.nick;   // v6.778 複審：舊版會把 Google 名字自動放進大廳名稱
    assert.equal(await lobby('阿強', 'Wang Xiao Ming'), '阿強');
    assert.match(await lobby('Wang Xiao Ming', 'Wang Xiao Ming'), /^訪客\d{4}$/);
    assert.match(await lobby('Alexander Hamil', 'Alexander  Hamil'), /^訪客\d{4}$/);
    assert.equal(edit.value.profile.nick, '名片');
  },
  save: async register => {
    const h = harness(register, { rows: statsRows });
    const saved = await h.request('save', {}, { showPostEngagement: true, postEngagement: 99999 });
    assert.equal(saved.value.profile.showPostEngagement, true);
    assert.equal(saved.value.profile.postEngagement, 1248);
    assert.equal((await h.request('view')).value.postEngagement, 1248);
    const off = harness(register, { profile: { showPostEngagement: true }, rows: statsRows });
    // ⭐v6.726（Rule 40）：舊版編輯器每次存檔都送 false ⇒ 不帶 postEngagementExplicit 的 false 忽略（維持原設定）；
    //   新版前端玩家按過切換鈕才送，而且一定帶旗標 ⇒ 照樣關得掉。
    assert.equal((await off.request('save', {}, { showPostEngagement: false })).value.profile.showPostEngagement, true);
    const offx = harness(register, { profile: { showPostEngagement: true }, rows: statsRows });   // 另開一份（存檔有頻率限制）
    assert.equal((await offx.request('save', {}, { showPostEngagement: false, postEngagementExplicit: true })).value.profile.showPostEngagement, false);
    assert.equal((await offx.request('view')).value.postEngagement, null);
    const legacy = harness(register, { profile: { showPostEngagement: true }, rows: statsRows });
    assert.equal((await legacy.request('save', {}, { showPostEngagement: 'false' })).value.profile.showPostEngagement, true);
  },
  fault: async register => {
    const h = harness(register, { profile: { showPostEngagement: true }, dbError: true });
    const card = await h.request('view');
    assert.equal(card.code, 200);
    assert.equal(card.value.postEngagement, null);
    assert.equal((await h.request('me', { postEngagement: '1' })).code, 200);
    assert.equal(h.calls.length, 1);
  },
  coalesce: async register => {
    let release;
    const wait = new Promise(resolve => { release = resolve; });
    const h = harness(register, { profile: { showPostEngagement: true }, rows: statsRows, wait });
    const views = Promise.all(Array.from({ length: 12 }, () => h.request('view')));
    await new Promise(resolve => setImmediate(resolve));
    release();
    assert.deepEqual((await views).map(r => r.value.postEngagement), new Array(12).fill(1248));
    assert.equal(h.calls.length, 1);
  },
  page: async register => {
    const h = harness(register, { rows: mineRows });
    let query = { paged: '1' };
    const results = [];
    for (const size of [50, 50, 10]) {
      const { value } = await h.request('mine', query);
      assert.equal(value.posts.length, size);
      results.push(...value.posts.map(post => post.id));
      query = { paged: '1', before: value.nextCursor ?? undefined };
    }
    assert.equal(query.before, undefined);
    assert.equal(new Set(results).size, 110);
    assert.ok(!results.includes('dp_someone_else'));
    assert.equal((await h.request('mine')).value.posts.length, 100);
    assert.equal((await h.request('mine', { before: '錯誤' })).code, 400);
    assert.deepEqual(h.calls[0][2].hint, { uid: 1, createdAt: -1, _id: -1 });
  },
  pageFallback: async register => {
    const h = harness(register, { rows: mineRows, indexBuilding: true });
    assert.equal((await h.request('mine', { paged: '1' })).value.posts.length, 50);
    assert.deepEqual(h.calls[1][2].hint, { uid: 1 });
  },
};
async function verifyProfileInBrowser() {
  const browser = await pwLaunch('v6.724 名片投稿互動');
  if (!browser) return;
  try {
    const { outputFiles } = await build({
      stdin: {
        resolveDir: ROOT,
        contents: [
          "import { mount } from 'svelte';",
          "import Editor from './src/lib/profile/PlayerProfileEditor.svelte';",
          "import { renderProfileCardToCanvas } from './src/lib/profile/profile-api.ts';",
          "window.renderProfileCardToCanvas = renderProfileCardToCanvas;",
          "mount(Editor, { target: document.getElementById('app'), props: { getAuthCtx: async () => ({ uid: 'me', token: 'fixture' }) } });",
        ].join('\n'),
      },
      bundle: true, write: false, format: 'iife', logLevel: 'silent',
      define: { 'import.meta.env': JSON.stringify({ VITE_ORACLE_API_URL: 'https://profile.test' }) },
      alias: { '$lib': join(ROOT, 'src/lib') },
      plugins: [{
        name: 'svelte-profile',
        setup(build) {
          build.onResolve({ filter: /^\$app\/paths$/ }, ({ path }) => ({ path, namespace: 'profile-stub' }));
          build.onLoad({ filter: /.*/, namespace: 'profile-stub' }, () => ({ contents: "export const base = '';" }));
          build.onLoad({ filter: /\.svelte$/ }, ({ path }) => ({
            contents: compile(readFileSync(path, 'utf8'), { filename: path, generate: 'client', css: 'injected' }).js.code,
          }));
        },
      }],
    });
    const fixture = {
      profileKey: 'test', nick: '森林巡守員還有很長的暱稱', found: true, friendStatus: 'self',
      defaultNick: '', bio: '喜歡研究不同的牌組，對戰場上見！', avatar: null, googleVerified: true,
      champOfficial: 12, champCommunity: 100, totalWins: 1243, showPostEngagement: false, postEngagement: 1248,
      pinnedHonorIds: [], availableHonors: [], pinnedHonors: [],
    };
    const page = await browser.newPage({ viewport: { width: 320, height: 700 } });
    const sent = [];
    await page.route('https://profile.test/**', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/api/player-profile/me') {
        return route.fulfill({ json: { profile: fixture } });
      }
      if (path === '/api/player-profile/save') {
        const body = route.request().postDataJSON();
        sent.push(body);
        return route.fulfill({ json: { profile: { ...fixture, ...body } } });
      }
      return route.fulfill({ contentType: 'text/html', body: '<div id="app"></div>' });
    });
    await page.goto('https://profile.test/');
    await page.addScriptTag({ content: outputFiles[0].text });
    const toggle = page.getByRole('button', { name: /投稿互動/ });
    await toggle.waitFor();
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false');
    const open = page.locator('.ppe-self-card-btn');
    const modal = page.locator('.ppm-card');
    const badge = modal.locator('.ppm-post-badge');
    const close = modal.locator('.ppm-close');
    await open.click();
    await modal.waitFor();
    assert.equal(await badge.count(), 0);
    await close.click();
    await toggle.click();
    await page.locator('button').filter({ hasText: '儲存個人名片' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('已儲存個人名片'));
    assert.equal(sent[0].showPostEngagement, true);
    assert.equal(sent[0].postEngagement, undefined);
    await open.click();
    await badge.waitFor();
    assert.match(await badge.textContent(), /1,248/);
    for (const [width, theme] of [[320, 'dark'], [360, 'dark'], [393, 'light'], [1280, 'light']]) {
      await page.setViewportSize({ width, height: 700 });
      await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
      const layout = await modal.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const badge = el.querySelector('.ppm-post-badge').getBoundingClientRect();
        const identity = el.querySelector('.ppm-sub-row').getBoundingClientRect();
        const bio = el.querySelector('.ppm-bio').getBoundingClientRect();
        return {
          fits: rect.left <= badge.left && badge.right <= rect.right && el.scrollWidth <= el.clientWidth,
          vertical: identity.bottom <= badge.top && badge.bottom <= bio.top,
        };
      });
      assert.deepEqual(layout, { fits: true, vertical: true }, width + 'px ' + theme);
    }
    const painted = await page.evaluate(async card => {
      const old = CanvasRenderingContext2D.prototype.fillText;
      const texts = [];
      CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
        texts.push(text);
        return old.call(this, text, ...args);
      };
      try {
        const visible = await window.renderProfileCardToCanvas({ ...card, showPostEngagement: true });
        const drawn = texts.includes('投稿互動 1,248');
        texts.length = 0;
        const hidden = await window.renderProfileCardToCanvas({ ...card, showPostEngagement: false });
        return { width: visible.width, extraHeight: visible.height > hidden.height, drawn, hidden: !texts.includes('投稿互動 1,248') };
      } finally {
        CanvasRenderingContext2D.prototype.fillText = old;
      }
    }, fixture);
    assert.deepEqual(painted, { width: 780, extraHeight: true, drawn: true, hidden: true });
    console.log('PASS 名片瀏覽器：320／360／393／1280px 開關與 PNG');
  } finally {
    await browser.close();
  }
}
const register = extract(source);
let failed = 0;
for (const [name, fn] of Object.entries(checks)) {
  try {
    await fn(register);
    console.log('PASS ' + name);
  } catch (error) {
    if (error.code !== 'ERR_ASSERTION') throw error;
    failed++;
    console.log('FAIL ' + name + ': ' + error.message);
  }
}
if (!headFail) {
  await verifyProfileInBrowser();
  if (hasBaseCommit(ROOT, BASE)) {
    const freeze = execFileSync('git', ['log', '-1', '--diff-filter=A', '--format=%H', '--',
      'scripts/lib/revert-v6724-profile-post-engagement.mjs'], { cwd: ROOT, encoding: 'utf8' }).trim();
    const canonical = text => text.replace(/\r\n/g, '\n');
    for (const path of Object.keys(V6724_PAIRS)) {
      const b = readBaseBlob(ROOT, BASE, path);
      const now = freeze ? readBaseBlob(ROOT, freeze, path) : { ok: true, out: read(path) };
      assert.ok(b.ok && now.ok, path);
      assert.equal(revertV6724IfPresent(path, now.out), canonical(b.out), path + ' 還原差異');
      assert.equal(revertV6724IfPresent(path, b.out), canonical(b.out), path + ' 歷史 no-op');
      if (path === SAP) {
        const hash = value => createHash('sha256').update(value).digest('hex');
        const prod = canonical(now.out), base = canonical(b.out);
        const tail = prod.slice(prod.indexOf(TAIL_ANCHOR));
        const tev = prod.slice(prod.indexOf(TEV_ANCHOR));
        assert.deepEqual([hash(tail), hash(tev), tev.length], [NEW_TAIL_SHA_V6724, NEW_TEV_SHA_V6724, NEW_TEV_LEN_V6724]);
        assert.equal(revertV6724(tail), base.slice(base.indexOf(TAIL_ANCHOR)));
        assert.equal(revertV6724(tev), base.slice(base.indexOf(TEV_ANCHOR)));
        assert.notEqual(hash(tail + ' '), NEW_TAIL_SHA_V6724);
      }
    }
    console.log('PASS 逐位元還原、歷史 no-op 與錦標賽指紋');
  } else {
    shallowSkip('v6724', '需 v6.723 Git 提交');
  }
  const mutants = [
    ['staleOfficial', 'current.uid === id.uid && !current.disabled && current.emailVerified === true', 'current.uid === id.uid && !current.disabled',],
    ['publicSum', "{ $match: { uid, status: 'published' } }", "{ $match: { uid } }"],
    ['publicSum', "+ Math.max(0, Number(row?.downloads) || 0)", ''],
    ['hidden', '(postEngagementPref !== false && doc && doc.uid) ?', '(doc && doc.uid) ?'],   // v6.726 錨點跟著判準移動（Rule 40）
    ['mineStats', 'includePostEngagement ? _profLoadPostEngagement(me.uid) : null,', '_profLoadPostEngagement(me.uid),'],
    ['save', '(b.showPostEngagement === false && b.postEngagementExplicit === true)', '(b.showPostEngagement === false)'],   // v6.726 錨點跟著判準移動（Rule 40）
    ['coalesce', 'if (existing) return existing;', 'if (false) return existing;'],
    ['page', "const paged = req.query?.paged === '1' || before !== undefined;", 'const paged = false;'],
  ];
  for (const [name, from, to] of mutants) {
    assert.equal(source.split(from).length, 2, '突變錨點：' + from);
    await assert.rejects(() => checks[name](extract(source.replace(from, to))), { code: 'ERR_ASSERTION' });
    console.log('PASS 真程式突變 ' + name);
  }
}
console.log(`${Object.keys(checks).length - failed} PASS / ${failed} FAIL${headFail ? '（HEAD-FAIL）' : ''}`);
if (failed) process.exitCode = 1;
