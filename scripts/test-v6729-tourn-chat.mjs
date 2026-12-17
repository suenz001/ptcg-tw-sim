import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const serverPath = 'oracle-admin/server_admin_patch.js';
const pagePath = 'src/routes/game/+page.svelte';
const old = process.argv.includes('--src-base');
const read = (path) => (old ? execFileSync('git', ['show', 'e5300548:' + path], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }) : readFileSync(path, 'utf8')).replace(/\r\n/g, '\n');
const server = read(serverPath);
const page = read(pagePath);
const block = (name) => server.match(new RegExp('    // >>> ' + name + '\\n[\\s\\S]*?    // <<< ' + name + '\\n'))?.[0] ?? '';
const from = server.indexOf("    app.get('/api/tournament/chat',");
const to = server.indexOf("    app.post('/api/tournament/admin/chat/clear',", from);
assert.ok(from >= 0 && to > from, '聊天端點失蹤');
const publicRoutes = server.slice(from, to);
const routes = { GET: [], POST: [], USE: [] };
const app = { post: (_, f) => routes.POST.push(f), get: (_, f) => routes.GET.push(f), use: (f) => routes.USE.push(f) };
const persisted = [];
let now = 100000;
let profileReads = 0;
let legacyReads = 0;
let msgQueries = 0;
let failProfile = false;
let failWrite = false;
let holdWrite;
const avatars = { nick: '名片暱稱', avatar: { cardId: '20150', x: 0.5, y: 0.4, zoom: 2 }, avatarFrame: 'admin_gold' };
const cursor = (rows) => ({
  sort(order) { rows.sort((a, b) => (a.ts - b.ts) * order.ts); return this; },
  limit(n) { rows = rows.slice(0, n); return this; },
  async toArray() { return rows; },
});
const TCHAT = {
  async insertOne(doc) {
    if (holdWrite) await holdWrite;
    if (failWrite) throw Error('寫入失敗');
    persisted.push({ _id: String(persisted.length), ...doc });
  },
  find(q) {
    msgQueries++;
    return cursor(persisted.filter(m => m.room === q.room && (!q.ts || (q.ts.$gt !== undefined ? m.ts > q.ts.$gt : m.ts < q.ts.$lt))));
  },
  async countDocuments() { msgQueries++; return 1; },
};
const TEVENTS = { find: () => cursor([{ _id: 'event', status: 'running' }]) };
const TREGS = { findOne: async ({ uid }) => uid === 'registered' ? { name: '報名暱稱' } : null };
const db = { collection(name) {
  if (name === 'tournamentChat') return TCHAT;
  if (name === 'tournamentEvents') return TEVENTS;
  if (name === 'tournamentRegistrations') return TREGS;
  assert.equal(name, 'playerProfiles');
  return {
    async findOne() { profileReads++; if (failProfile) throw Error('名片失敗'); return avatars; },
    find(q, opts) {
      legacyReads++;
      assert.deepEqual(opts.hint, { uid: 1 });
      assert.ok(opts.maxTimeMS <= 300 && opts.limit <= 80);
      return cursor(q.uid.$in.map(uid => ({ uid, ...avatars })));
    },
  };
} };
const profileLegacy = server.match(/    app\.use\(async function _profTournChatMw[\s\S]+?\n    \}\);/)?.[0] ?? '';
new Function('app', 'TCHAT', 'TEVENTS', 'TREGS', 'db', 'tournIdentity', 'tournRequireVerified', 'isTournAdmin',
  'getLastRegisteredNick', 'chatClearedAt', '_frNormEmail', '_profClampCrop', '_profClampFrame', 'Date',
  "const PROF_COLL='playerProfiles', FR_REG_COLL='tournamentRegistrations', _chatRate=new Map(), _profChatRate=new Map(); const listOpenEvents=async()=>[{_id:'event'}];\n" +
  block('v168-chat-dedupe') + block('v210-tourn-chat-quota') + block('v210-tourn-chat-avatars') + profileLegacy + publicRoutes)(
  app, TCHAT, TEVENTS, TREGS, db, async (req) => { if (req.identity.uid === 'identity-error') throw Error('驗證暫時失敗'); return req.identity; }, (id, res) => !id.verified && res.status(403).json({}),
  id => id.uid === 'admin', async () => '既有暱稱', async () => 0, x => x, x => x ?? null, x => x ?? null, { now: () => now });
function call(method, uid, payload, verified = true) {
  const req = { method, path: '/api/tournament/chat', identity: { uid, email: 'person@example.invalid', verified }, body: payload, query: payload };
  const result = { status: 200, headers: {} };
  const res = { set(k, v) { result.headers[k] = v; }, status(code) { result.status = code; return this; }, json(body) { result.body = body; return result; } };
  const stack = method === 'GET' ? routes.GET : [...routes.POST.slice(0, -1), ...routes.USE, routes.POST.at(-1)];
  let i = 0;
  return Promise.resolve(stack[i++](req, res, function next() { return stack[i++](req, res, next); })).then(() => result);
}
const send = (uid, text) => call('POST', uid, { text });
const check = async (title, fn) => {
  failWrite = false;
  failProfile = false;
  holdWrite = null;
  try { await fn(); console.log('PASS ' + title); }
  catch (err) { console.error('FAIL ' + title + '｜' + err.message); process.exitCode = 1; }
};

await check('Q1 滾動十秒：四則放行，第五則在查名片前拒絕，到點恢復', async () => {
  for (let i = 0; i < 4; i++) { assert.equal((await send('short', '短測 ' + i)).status, 200); now += 1250; }
  const reads = profileReads;
  const denied = await send('short', '第五');
  assert.deepEqual([denied.status, denied.body?.code, denied.headers['Retry-After'], profileReads], [429, 'chat-rate-limit', '5', reads]);
  now += 5000;
  assert.equal((await send('short', '第五')).status, 200);
});
await check('Q2 滾動六十秒：相隔兩個短週期的八則同樣受限', async () => {
  for (let i = 0; i < 8; i++) { assert.equal((await send('minute', '長測 ' + i)).status, 200); now += (i === 3 ? 10000 : 1250); }
  now += 10000;
  const denied = await send('minute', '第九');
  assert.equal(denied.body?.code, 'chat-rate-limit');
  assert.equal(denied.body?.retryAfterSeconds, 32);
  assert.equal((await send('other', '各自計算')).status, 200);
  now += 45000;
  assert.equal((await send('minute', '第九')).status, 200);
});
await check('Q3 Unicode 100 字完整寫入，101 字退回而不寫', async () => {
  assert.equal((await send('length', '⚡'.repeat(100))).status, 200);
  assert.equal(persisted.at(-1)?.text, '⚡'.repeat(100));
  assert.equal((await send('emoji', '😀'.repeat(100))).status, 200);
  assert.equal(persisted.at(-1)?.text, '😀'.repeat(100));
  assert.equal((await send('reject', '😀'.repeat(101))).body?.code, 'chat-text-length');
});
await check('Q4 並發預留，失敗送出立即退回額度', async () => {
  let release;
  holdWrite = new Promise(resolve => { release = resolve; });
  failWrite = true;
  const pending = send('pending', '先送');
  try {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal((await send('pending', '同時送')).body?.code, 'chat-rate-limit');
  } finally { release(); }
  assert.equal((await pending).status, 500);
  failWrite = false;
  holdWrite = null;
  assert.equal((await send('pending', '重送')).status, 200);
});
await check('Q5 既有去重與未驗證拒絕保留', async () => {
  assert.equal((await send('dedupe', 'hello')).status, 200);
  now += 1250;
  assert.equal((await send('dedupe', 'ＨＥＬＬＯ')).body?.code, 'chat-duplicate');
  assert.equal((await call('POST', 'anon', { text: '留言' }, false)).status, 403);
});
await check('Q6 同文正在送出時只短暫等待，失敗後可原句重送', async () => {
  let release;
  holdWrite = new Promise(resolve => { release = resolve; });
  failWrite = true;
  const pending = send('same-pending', '未送出的原句');
  try {
    await new Promise(resolve => setImmediate(resolve));
    now += 1250;
    const second = await Promise.race([
      send('same-pending', '未送出的原句'),
      new Promise(resolve => setImmediate(() => resolve(null))),
    ]);
    assert.deepEqual([second?.status, second?.body?.code, second?.body?.retryAfterSeconds], [429, 'chat-rate-limit', 1]);
  } finally { release(); }
  assert.equal((await pending).status, 500);
  failWrite = false;
  holdWrite = null;
  assert.equal((await send('same-pending', '未送出的原句')).status, 200);
});
await check('Q7 驗證服務錯誤時仍回 HTTP 錯誤', async () => {
  const response = await send('identity-error', '先處理登入錯誤');
  assert.deepEqual([response.status, response.body?.error], [500, '暫時無法送出訊息，請稍後再試']);
});
await check('A1 名片公開快照、報名暱稱與名片故障降級', async () => {
  assert.equal((await send('registered', '保留報名暱稱')).status, 200);
  assert.equal(persisted.at(-1)?.name, '報名暱稱');
  assert.deepEqual(persisted.at(-1)?.avatar, avatars.avatar);
  failProfile = true;
  now += 1300;
  const reply = await send('registered', '名片異常仍可聊天');
  failProfile = false;
  assert.equal(reply.status, 200);
  assert.equal(persisted.at(-1)?.avatar, null);
});
await check('A2 首頁舊訊息補圖快取，增量只讀聊天及既有快照', async () => {
  persisted.length = 0;
  for (let i = 0; i < 81; i++) persisted.push({ _id: String(i), room: 'lobby', uid: 'old', ts: i + 1 });
  const before = msgQueries;
  const first = (await call('GET', '', {})).body;
  assert.equal(first.hasMore, true);
  assert.equal(first.messages.length, 80);
  assert.deepEqual(first.messages[0].avatar, avatars.avatar);
  assert.equal(Object.hasOwn(first.messages[0], 'email'), false);
  assert.equal(msgQueries - before, 1);
  assert.equal(legacyReads, 1);
  await call('GET', '', { before: 2 });
  await call('GET', '', { since: 79 });
  assert.equal(legacyReads, 1);
});
await check('F1 兩處聊天都接到共用的明確歷史按鈕與頭像列', () => {
  assert.ok(page.includes('tournChatOlder(tLobbyChatEl)'));
  assert.ok(page.includes('tournChatOlder(chatPanelScrollEl)'));
  assert.ok(page.includes('tournChatName(m, false)'));
  assert.ok(page.includes('tournChatName(m, true)'));
});
