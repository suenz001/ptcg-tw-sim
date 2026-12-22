#!/usr/bin/env node
// ⭐server v2.14（2026-12-19，站長核准「只開預組上架」；身分要憑證驗證＋信箱已驗證）：小秘書（admin@ptcg-tw-sim.com）可以自己上架預設牌組，但只有這一項。
//   實跑真伺服器路由（從 server_admin_patch.js 抽出 v175-managed-presets 區塊，注入假身分與假服務）：
//   A 小秘書（信箱已驗證）：讀目錄、預覽、新增都可以；下架／復原 403 且零寫入
//   B 信箱沒驗證、別的信箱、身分錯誤 ⇒ 一律 403 且零寫入（大小寫不同的同一信箱仍算本人）
//   C 管理員照舊什麼都能做（零回歸）
//   D 範圍：isPresetEditor 只在預組區塊裡被用到（其他 admin 端點不受影響），名單只有這一個信箱
//   E 新增仍由伺服器重新解析驗證（不合法的牌表 400 且零寫入）
//   B4 Firebase 再查（uid 綁定、停用、取消驗證）；L 限制（名稱、行數、前綴、數量、頻率、目錄形狀）；S 真的 createPresetService（同名、重送）
// HEAD-FAIL：v2.13 沒有這個權限 ⇒ A 的讀目錄／預覽／新增都是 403。
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const scratch = mkdtempSync(join(tmpdir(), 'preset-editor-'));
process.on('exit', () => { try { rmSync(scratch, { recursive: true, force: true }); } catch { /* noop */ } });
let pass = 0, fail = 0; const fails = [];
async function test(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + e.message); fail++; fails.push(name); } }

const out = join(scratch, 'api.cjs');
await build({ stdin: { contents: "export * from './src/lib/decks/managed-presets'; export * from './src/lib/decks/preset-catalog-shape'; export {validateDeck} from './src/lib/decks/validation'; export { PRESET_DECKS } from './src/lib/decks/presets';", resolveDir: ROOT },
  outfile: out, bundle: true, platform: 'node', format: 'cjs', alias: { $lib: join(ROOT, 'src/lib') }, logLevel: 'silent' });
const api = createRequire(import.meta.url)(out);
const pool = new Map();
for (const s of JSON.parse(readFileSync(join(ROOT, 'static/cards/index.json'), 'utf8'))) for (const c of JSON.parse(readFileSync(join(ROOT, 'static/cards', s.code + '.json'), 'utf8'))) pool.set(String(c.id), c);
const valid = api.PRESET_DECKS.find((d) => { try { return api.validateDeck(d, pool).legal; } catch { return false; } });
assert.ok(valid, '至少一副真預組合法');
const text = valid.entries.map((e) => `${e.count} ${pool.get(e.cardId).name} #${e.cardId}`).join('\n');

const sap = readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8').replace(/\r\n/g, '\n');
const block = sap.split('// >>> v175-managed-presets\n')[1]?.split('// <<< v175-managed-presets')[0] || '';

// 假 Firebase Auth：admin@ptcg-tw-sim.com 的正式帳號是 uid 'muse'
const fakeAuth = (over = {}) => ({ auth: () => ({ getUserByEmail: async (e) => {
  if (e !== 'admin@ptcg-tw-sim.com') { const err = new Error('nf'); err.code = 'auth/user-not-found'; throw err; }
  return { uid: 'muse', disabled: false, emailVerified: true, ...over };
} }) });
/** 記憶體版 Mongo collection，給「真的」createPresetService 用（CAS、upsert） */
function memCollection(seedDoc) {
  let doc = seedDoc ? JSON.parse(JSON.stringify(seedDoc)) : null; let writes = 0;
  return {
    get writes() { return writes; }, get doc() { return doc; },
    findOne: async () => (doc ? JSON.parse(JSON.stringify(doc)) : null),
    updateOne: async (filter, upd, opts) => {
      if (!doc) { if (opts?.upsert && upd.$setOnInsert) { doc = { _id: 'catalog', ...JSON.parse(JSON.stringify(upd.$setOnInsert)) }; writes++; return { modifiedCount: 0, upsertedCount: 1 }; } return { modifiedCount: 0 }; }
      if (filter.revision !== undefined && filter.revision !== doc.revision) return { modifiedCount: 0 };
      if (upd.$set) { Object.assign(doc, JSON.parse(JSON.stringify(upd.$set))); writes++; return { modifiedCount: 1 }; }
      return { modifiedCount: 0 };
    },
  };
}
function mount({ firebase = fakeAuth(), teng = {}, svcReal = null, decks = [] } = {}) {
  const routes = new Map(); const calls = [];
  const svc = { read: async () => ({ revision: 1, decks }), mutate: async (b, actor, parse) => { if (b.action === 'add') parse(); calls.push(b.action); return { revision: 2, decks: [] }; } };
  const TENG = { ...api, createPresetService: svcReal ? api.createPresetService : () => svc, ...teng };
  new Function('app', 'TENG', 'TPOOL', 'db', 'tournIdentity', 'isTournAdmin', 'TADMIN', block)(
    { get: (p, h) => routes.set('GET ' + p, h), post: (p, h) => routes.set('POST ' + p, h) }, TENG, pool, { collection: () => svcReal ?? ({}) },
    async (req) => req.identity || { error: 'no token' },
    (id) => !!(id && id.verified && id.email === 'wilson@example.com'),   // 管理員＝ADMIN_EMAILS 裡的信箱（此處用假信箱代表）
    firebase);
  const call = async (method, body, identity) => {
    let code = 200, data; const res = { status(n) { code = n; return this; }, set() { return this; }, json(d) { data = d; return this; } };
    const h = routes.get(method + ' /api/admin-preset-decks'); if (!h) throw new Error('路由不存在');
    await h({ body, identity }, res); return { code, data };
  };
  return { call, calls };
}
const MUSE = { uid: 'muse', email: 'admin@ptcg-tw-sim.com', verified: true, emailVerified: true };   // 同 tournIdentity 的回傳形狀
let rid = 0; const RID = () => 'muse_' + String(++rid).padStart(8, '0');
const ADMIN = { uid: 'wilson', email: 'wilson@example.com', verified: true };

console.log('A 小秘書');
await test('A1 讀目錄 200', async () => { const m = mount(); assert.equal((await m.call('GET', {}, MUSE)).code, 200); });
await test('A2 預覽 200（回傳解析後的卡）', async () => { const m = mount(); const r = await m.call('POST', { action: 'preview', name: '測試', text }, MUSE); assert.equal(r.code, 200); assert.ok(r.data.cards.length > 3); assert.deepEqual(m.calls, []); });
await test('A3 新增 200 且真的寫入一次', async () => { const m = mount(); const r = await m.call('POST', { action: 'add', name: '測試', text, requestId: RID(), revision: 1 }, MUSE); assert.equal(r.code, 200, JSON.stringify(r.data)); assert.deepEqual(m.calls, ['add']); });
await test('A4 下架／復原／不明動作 403 且零寫入', async () => {
  for (const action of ['delete', 'restore', 'nuke', undefined]) { const m = mount(); const r = await m.call('POST', { action, name: 't', text, id: '__preset_alakazam__', requestId: RID(), revision: 1 }, MUSE); assert.equal(r.code, 403, String(action)); assert.deepEqual(m.calls, []); }
});

console.log('B 不是小秘書');
await test('B1 同信箱但信箱沒驗證（emailVerified 不是 true）或憑證沒驗證 ⇒ 讀、預覽、新增全 403 零寫入', async () => {
  for (const id of [{ ...MUSE, emailVerified: false }, { ...MUSE, emailVerified: false, googleLinked: true }, { ...MUSE, emailVerified: undefined }, { ...MUSE, verified: false }])
  for (const [mth, body] of [['GET', {}], ['POST', { action: 'preview', name: 't', text }], ['POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }]]) {
    const m = mount(); assert.equal((await m.call(mth, body, id)).code, 403, JSON.stringify(id)); assert.deepEqual(m.calls, []);
  }
});
await test('B2 別的已驗證信箱、身分錯誤 ⇒ 403 零寫入', async () => {
  for (const id of [{ uid: 'x', email: 'someone@gmail.com', verified: true }, { error: 'bad token', email: 'admin@ptcg-tw-sim.com', verified: true }, undefined]) {
    const m = mount(); assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, id)).code, 403); assert.deepEqual(m.calls, []);
  }
});
await test('B3 信箱大小寫不同仍是本人（Firebase 回傳的大小寫不保證）', async () => { const m = mount(); assert.equal((await m.call('GET', {}, { ...MUSE, email: 'Admin@PTCG-tw-sim.com' })).code, 200); });

await test('B4 Firebase 再查：同信箱但 uid 不是正式帳號、帳號被停用、信箱被取消驗證、查不到 Firebase ⇒ 403 零寫入', async () => {
  for (const [label, fb] of [['另一個 uid', fakeAuth({ uid: 'other' })], ['停用', fakeAuth({ disabled: true })], ['取消驗證', fakeAuth({ emailVerified: false })], ['沒有 Firebase', null]]) {
    const m = mount({ firebase: fb });
    assert.equal((await m.call('GET', {}, MUSE)).code, 403, label);
    assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE)).code, 403, label);
    assert.deepEqual(m.calls, [], label);
  }
});

console.log('B2 限制（防灌爆、防拖慢）');
await test('L1 名稱超過 30 字、含換行／零寬／方向覆寫字元 ⇒ 400 零寫入', async () => {
  for (const name of ['長'.repeat(31), '貓老大\n官方公告', '貓\u200b老大', '\u202e大老貓']) {
    const m = mount(); const r = await m.call('POST', { action: 'add', name, text, requestId: RID(), revision: 1 }, MUSE); assert.equal(r.code, 400, JSON.stringify(name)); assert.deepEqual(m.calls, []);
  }
});
await test('L2 牌表超過 80 行 ⇒ 預覽與新增都 400（不讓它拖慢伺服器）', async () => {
  const big = Array.from({ length: 81 }, (_, i) => `1 卡${i} #${i}`).join('\n');
  for (const action of ['preview', 'add']) { const m = mount(); const r = await m.call('POST', { action, name: 't', text: big, requestId: RID(), revision: 1 }, MUSE); assert.equal(r.code, 400, action); assert.match(r.data.error, /80 行/); }
});
await test('L3 操作識別碼不是 muse_ 開頭 ⇒ 400（伺服器靠前綴數小秘書上架了幾副）', async () => {
  const m = mount(); const r = await m.call('POST', { action: 'add', name: 't', text, requestId: 'abcdefgh12', revision: 1 }, MUSE); assert.equal(r.code, 400); assert.deepEqual(m.calls, []);
});
await test('L4 上架中已 20 副 ⇒ 400；累計（含已下架）60 副 ⇒ 400；別人上架的不算', async () => {
  const mk = (n, deleted, pre = 'muse_') => Array.from({ length: n }, (_, i) => ({ id: `__preset_admin_${pre}${deleted ? 'd' : 'a'}${i}`, deleted }));
  let m = mount({ decks: [...mk(20, false)] }); assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE)).code, 400);
  m = mount({ decks: [...mk(19, false), ...mk(41, true)] }); assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE)).code, 400);
  m = mount({ decks: [...mk(19, false), ...mk(40, true), ...mk(100, false, 'x')] }); assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE)).code, 200);
  assert.deepEqual(m.calls, ['add']);
});
await test('L5 同一種動作 2 秒內連發 ⇒ 第二次 400（管理員不受限）', async () => {
  const m = mount();
  assert.equal((await m.call('POST', { action: 'preview', name: 't', text }, MUSE)).code, 200);
  assert.equal((await m.call('POST', { action: 'preview', name: 't', text }, MUSE)).code, 400);
  assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE)).code, 200, '新增有自己的額度');
  assert.equal((await m.call('POST', { action: 'add', name: 't2', text, requestId: RID(), revision: 1 }, MUSE)).code, 400);
  assert.equal((await m.call('POST', { action: 'preview', name: 't', text }, ADMIN)).code, 200);
  assert.equal((await m.call('POST', { action: 'preview', name: 't', text }, ADMIN)).code, 200);
});
await test('L6 會讓玩家端預組目錄判壞的牌（卡片 id 不是純數字，例：傳說競技場右半）⇒ 擋下；舊引擎沒有目錄檢查 ⇒ 小秘書擋、管理員照舊', async () => {
  const bad = { parsePresetText: (n) => ({ name: n, entries: [{ cardId: '19621-1', count: 1 }, { cardId: '1', count: 59 }] }) };
  let m = mount({ teng: bad }); let r = await m.call('POST', { action: 'preview', name: 't', text }, MUSE);
  assert.equal(r.code, 400); assert.match(r.data.error, /預組目錄不支援/);
  m = mount({ teng: bad }); r = await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, ADMIN);
  assert.equal(r.code, 400, '管理員也擋（整份目錄會壞）'); assert.deepEqual(m.calls, []);
  const old = { parsePresetCatalog: undefined };
  m = mount({ teng: old }); r = await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, MUSE); assert.equal(r.code, 400); assert.match(r.data.error, /引擎太舊/);
  m = mount({ teng: old }); r = await m.call('POST', { action: 'add', name: 't', text, requestId: RID(), revision: 1 }, ADMIN); assert.equal(r.code, 200);
});

await test('L7 上架工具的順序「預覽 → 讀目錄 → 新增」不等待直接跑 ⇒ 成功（頻率限制不可以擋到正常上架）', async () => {
  const col = memCollection(null); const m = mount({ svcReal: col });
  assert.equal((await m.call('POST', { action: 'preview', name: '順序測試', text }, MUSE)).code, 200);
  const g = await m.call('GET', {}, MUSE); assert.equal(g.code, 200);
  const r = await m.call('POST', { action: 'add', name: '順序測試', text, requestId: RID(), revision: g.data.revision }, MUSE);
  assert.equal(r.code, 200, JSON.stringify(r.data));
});
await test('L8 名稱含行分隔、軟連字號、字間隱形字元 ⇒ 400', async () => {
  for (const name of ['貓\u2028老大', '貓\u00ad老大', '貓\u2060老大']) { const m = mount(); assert.equal((await m.call('POST', { action: 'preview', name, text }, MUSE)).code, 400, JSON.stringify(name)); }
});
await test('L9 Firebase 再查有 30 秒快取：連讀兩次目錄只查一次', async () => {
  let n = 0; const fb = { auth: () => ({ getUserByEmail: async () => { n++; return { uid: 'muse', disabled: false, emailVerified: true }; } }) };
  const m = mount({ firebase: fb }); await m.call('GET', {}, MUSE); await m.call('GET', {}, MUSE); assert.equal(n, 1);
});

console.log('S 真的預組服務（記憶體資料庫）');
await test('S1 小秘書新增真的寫進目錄；同名再送 ⇒ 擋；同一識別碼重送 ⇒ 不重寫', async () => {
  const col = memCollection(null);
  const m = mount({ svcReal: col });
  const g = await m.call('GET', {}, ADMIN); const rev = g.data.revision;
  const id1 = RID();
  const r1 = await m.call('POST', { action: 'add', name: '小秘書測試', text, requestId: id1, revision: rev }, MUSE);
  assert.equal(r1.code, 200, JSON.stringify(r1.data)); const w1 = col.writes;
  assert.ok(col.doc.decks.some((d) => d.id === '__preset_admin_' + id1 && d.name === '小秘書測試' && !d.deleted));
  await new Promise((r) => setTimeout(r, 2100));
  const r2 = await m.call('POST', { action: 'add', name: '小秘書測試', text, requestId: RID(), revision: col.doc.revision }, MUSE);
  assert.equal(r2.code, 400); assert.match(r2.data.error, /同名/); assert.equal(col.writes, w1);
  await new Promise((r) => setTimeout(r, 2100));
  const r3 = await m.call('POST', { action: 'add', name: '小秘書測試', text, requestId: id1, revision: rev }, MUSE);
  assert.equal(col.writes, w1, '重送不可以再寫一次'); void r3;
});

console.log('C 管理員零回歸');
await test('C1 管理員新增、下架都照舊', async () => {
  const m = mount();
  assert.equal((await m.call('POST', { action: 'add', name: 't', text, requestId: 'abcdefgh12', revision: 1 }, ADMIN)).code, 200);
  assert.equal((await m.call('POST', { action: 'delete', id: '__preset_alakazam__', requestId: 'abcdefgh13', revision: 1 }, ADMIN)).code, 200);
  assert.deepEqual(m.calls, ['add', 'delete']);
});

console.log('D 範圍');
await test('D1 isPresetEditor 只在預組區塊裡被用到；名單只有 admin@ptcg-tw-sim.com', () => {
  const uses = sap.split('isPresetEditor(').length - 1, inBlock = block.split('isPresetEditor(').length - 1;
  assert.equal(uses, inBlock, '預組區塊以外也用到了');
  assert.equal(inBlock, 3, '定義 1 次＋讀目錄、寫入各 1 次');
  assert.equal(sap.split('presetEditorAccountOk(').length - 1, 3, 'Firebase 再查：定義 1 次＋讀目錄、寫入各 1 次');
  assert.match(block, /const PRESET_EDITOR_EMAILS = \['admin@ptcg-tw-sim\.com'\];/);
  assert.ok(!/ADMIN_EMAILS\s*=.*admin@ptcg-tw-sim/.test(sap), '不可把小秘書加進管理員名單');
});

await test('D2 身分來源沒被改鬆：tournIdentity 擋匿名帳號、emailVerified 直接取自 token 的 email_verified', () => {
  assert.match(sap, /if \(dec\.firebase && dec\.firebase\.sign_in_provider === 'anonymous'\) return \{ error:/);
  // ⭐v6.750（Rule 40）後面多帶 googleLinked（積分賽用）；emailVerified 本身仍只取自 token
  assert.match(sap, /verified: true, emailVerified: dec\.email_verified === true, \.\.\.\(dec\.firebase && dec\.firebase\.identities && dec\.firebase\.identities\['google\.com'\] \? \{ googleLinked: true \} : \{\}\) \}/);
  assert.match(readFileSync(join(ROOT, 'scripts/build-server-engine.mjs'), 'utf8'), /export \{ parsePresetCatalog \} from '\$lib\/decks\/preset-catalog-shape';/, '伺服器引擎要匯出玩家端目錄檢查');
});

console.log('E 伺服器重新驗證');
await test('E1 小秘書送不合法的牌表 ⇒ 400 且零寫入', async () => {
  const m = mount(); const r = await m.call('POST', { action: 'add', name: 't', text: '1 不存在 #999999', requestId: RID(), revision: 1 }, MUSE);
  assert.equal(r.code, 400); assert.deepEqual(m.calls, []);
});

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
