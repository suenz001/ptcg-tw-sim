#!/usr/bin/env node
// v6.711 Firestore 讀取降載第二版：對戰頁「雲端牌組沒變就不重拉」補回 v6.657 之前就登入的裝置。
//   v6.657（2026-11-17）替對戰頁的快速路徑加了「本機歸屬紀錄＝這位會員」的前提，但對戰頁從不寫這份紀錄
//   ⇒ 之後沒再進過牌組頁的會員，每次開對戰都整批 getDocs（30 副＝31～32 次讀取）。
//   Firestore 用量頁：11/12～11/16 每日約 1.6～2.2 萬次讀取，11/17、11/18 跳到 4.5、5.9 萬，之後維持 3～5 萬。
//   本守衛：
//   A 中央判準 canGameDeckFastHit 的真值表（含不可放行的情境：登出過的匿名紀錄、跨帳號、待上傳、本機空、rev 屬於別人）。
//   B 對戰頁只呼叫中央判準（不留第二份就地判斷，Rule 38）。
//   C 讀取次數（替身 Firestore，依官方口徑：查詢回 N 份＝N 次、0 份也算 1 次；單文件 1 次）：
//     把對戰頁進場流程的「判斷 → 讀 meta → 整批讀 → 記錄 rev」用真的 cloud.ts 跑一遍，比較改前／改後。
//   --src-base：用 v6.710（fb7364a7）的 member-sync.ts 與對戰頁跑（HEAD-FAIL），逐條列出紅了哪幾條。
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlankChecked } from './lib/strip-comments.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'd7486f32';   // v6.710（含審查與複審修正）
const headFail = process.argv.includes('--src-base');
const MS = 'src/lib/decks/member-sync.ts', GAME = 'src/routes/game/+page.svelte';
function src(rel) {
  if (!headFail) return readFileSync(join(ROOT, rel), 'utf8');
  const r = readBaseBlob(ROOT, BASE_SHA, rel);
  if (!r.ok) { shallowSkip('v6.711 HEAD-FAIL', '缺 v6.710 的 Git 物件'); process.exit(0); }
  return r.out;
}

let pass = 0, fail = 0;
const failed = [];
async function T(name, fn) {
  try { await fn(); pass++; console.log('  PASS', name); }
  catch (e) { fail++; failed.push(name.split(' ')[0]); console.log('  FAIL', name, '::', String(e && e.message).split('\n')[0]); }
}

// ── 打包 member-sync.ts 與 cloud.ts（firebase 換成替身，localStorage 用記憶體） ──
const tmp = mkdtempSync(join(tmpdir(), 'v6711-'));
process.on('exit', () => { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* noop */ } });
const msPath = '__member_sync__';   // 由外掛載入（HEAD-FAIL 時換成 v6.710 的內容，相對 import 仍從 src/lib/decks 解析）
const meter = { reads: 0, docGets: 0, queries: 0, writes: 0 };
globalThis.__fs = { meter, store: new Map() };   // path → data
writeFileSync(join(tmp, 'fake-firestore.ts'), `
const S = (globalThis as any).__fs;
export const doc = (_db: unknown, ...p: string[]) => ({ path: p.join('/') });
export const collection = (_db: unknown, ...p: string[]) => ({ path: p.join('/'), coll: true });
export async function getDoc(r: { path: string }) { S.meter.reads++; S.meter.docGets++; const d = S.store.get(r.path); return { exists: () => d !== undefined, data: () => d }; }
export async function getDocs(c: { path: string }) { const pre = c.path + '/'; const docs = [...S.store.entries()].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/')).map(([k, v]) => ({ id: k.slice(pre.length), data: () => v }));
  S.meter.queries++; S.meter.reads += Math.max(1, docs.length); return { docs }; }
export async function setDoc(r: { path: string }, v: any, o?: { merge?: boolean }) { S.meter.writes++; S.store.set(r.path, o && o.merge ? { ...(S.store.get(r.path) || {}), ...v } : v); }
export async function deleteDoc(r: { path: string }) { S.meter.writes++; S.store.delete(r.path); }
export const serverTimestamp = () => 'ts';
`);
writeFileSync(join(tmp, 'fake-firebase.ts'), 'export const db = {};\n');
writeFileSync(join(tmp, 'entry.ts'), `
export * as MS from ${JSON.stringify(msPath)};
export * as CLOUD from ${JSON.stringify(join(ROOT, 'src/lib/decks/cloud.ts'))};
`);
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };
const out = join(tmp, 'bundle.mjs');
await build({
  entryPoints: [join(tmp, 'entry.ts')], outfile: out, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error',
  alias: { $lib: join(ROOT, 'src/lib'), 'firebase/firestore': join(tmp, 'fake-firestore.ts'), '$lib/firebase': join(tmp, 'fake-firebase.ts') },
  plugins: [{ name: 'fb', setup(b) {
    b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: join(tmp, 'fake-firebase.ts') }));
    b.onResolve({ filter: /^__member_sync__$/ }, () => ({ path: 'member-sync', namespace: 'ms' }));
    b.onLoad({ filter: /.*/, namespace: 'ms' }, () => ({ contents: src(MS), loader: 'ts', resolveDir: join(ROOT, 'src/lib/decks') }));
  } }],
});
const { MS: M, CLOUD } = await import(pathToFileURL(out).href);
// HEAD-FAIL 模式：v6.710 沒有中央判準 ⇒ A 組直接紅；C 組改用 v6.710 對戰頁就地寫的條件（逐字照抄自 fb7364a7）跑同一批讀取情境。
const V6710_INLINE = (p) => !p.isCrossAccount && p.ownership.kind === 'member' && p.ownership.memberUid === p.uid
  && p.ownership.pendingUpsertIds.length === 0 && p.ownership.pendingDeleteIds.length === 0 && p.localCount > 0;
const F = (n) => (typeof M[n] === 'function' ? M[n] : () => { throw new Error('沒有 ' + n + '（v6.710 之前不存在）'); });
const FAST = typeof M.canGameDeckFastHit === 'function' ? M.canGameDeckFastHit : V6710_INLINE;

const UID = 'memberA', OTHER = 'memberB';
const memberOwn = (over = {}) => ({ kind: 'member', memberUid: UID, knownCloudIds: ['d1'], pendingUpsertIds: [], pendingDeleteIds: [], anonIds: [], pendingFavorites: false, ...over });
const anonOwn = (over = {}) => ({ kind: 'anon', memberUid: null, knownCloudIds: [], pendingUpsertIds: [], pendingDeleteIds: [], anonIds: [], pendingFavorites: false, ...over });
const P = (over) => ({ uid: UID, ownership: anonOwn(), hasOwnershipRecord: false, legacyCloudRevUid: UID, isCrossAccount: false, localCount: 20, ...over });

console.log('【A】中央判準 canGameDeckFastHit');
await T('A1 ★v6.657 之前就登入、沒有歸屬紀錄、rev 紀錄屬於本人 ⇒ 放行（v6.656 語意）', () => {
  assert.equal(F('canGameDeckFastHit')(P({})), true);
});
await T('A2 會員紀錄＝本人、沒有待上傳／待刪除 ⇒ 放行（v6.657 原條件不變）', () => {
  assert.equal(F('canGameDeckFastHit')(P({ ownership: memberOwn(), hasOwnershipRecord: true, legacyCloudRevUid: UID })), true);
  assert.equal(F('canGameDeckFastHit')(P({ ownership: memberOwn(), hasOwnershipRecord: true, legacyCloudRevUid: null })), true, 'rev 由 cloudDecksUnchanged 另外判斷');
});
await T('A3 ★不可放行：登出過（有紀錄但屬於匿名）——登出隔離不清 rev，本機可能只剩匿名牌組', () => {
  assert.equal(F('canGameDeckFastHit')(P({ ownership: anonOwn(), hasOwnershipRecord: true })), false);
  assert.equal(F('canGameDeckFastHit')(P({ ownership: anonOwn({ anonIds: ['a1'], pendingUpsertIds: ['a1'] }), hasOwnershipRecord: true })), false);
});
await T('A4 不可放行：跨帳號、待上傳、待刪除、本機空、rev 紀錄屬於別人或沒有、會員紀錄是別人', () => {
  const f = F('canGameDeckFastHit');
  assert.equal(f(P({ isCrossAccount: true })), false, '跨帳號');
  assert.equal(f(P({ localCount: 0 })), false, '本機空');
  assert.equal(f(P({ legacyCloudRevUid: OTHER })), false, 'rev 屬於別人');
  assert.equal(f(P({ legacyCloudRevUid: null })), false, '沒有 rev');
  assert.equal(f(P({ ownership: memberOwn({ pendingUpsertIds: ['d2'] }), hasOwnershipRecord: true })), false, '待上傳');
  assert.equal(f(P({ ownership: memberOwn({ pendingDeleteIds: ['d2'] }), hasOwnershipRecord: true })), false, '待刪除');
  assert.equal(f(P({ ownership: memberOwn({ memberUid: OTHER }), hasOwnershipRecord: true })), false, '會員紀錄是別人');
  assert.equal(f(P({ uid: '' })), false, '沒有 uid');
});

console.log('【B】對戰頁接線');
const game = stripCommentsBlankChecked(normEol(src(GAME)));
await T('B1 ★對戰頁的 canFastHit 只來自中央判準，且把歸屬紀錄、rev 紀錄、跨帳號、本機張數都傳進去', () => {
  const i = game.indexOf('const canFastHit');
  assert.ok(i > 0, '找不到 canFastHit');
  const seg = game.slice(i, game.indexOf(';', i) + 1);
  assert.ok(/canGameDeckFastHit\(\{/.test(seg), '沒有呼叫 canGameDeckFastHit：' + seg.slice(0, 120));
  for (const k of ['hasOwnershipRecord: hasOwnerRec', 'legacyCloudRevUid: legacyRevUid', 'isCrossAccount: isCross', 'localCount: local.length', 'ownership']) assert.ok(seg.includes(k), '少傳 ' + k);
});
await T('B2 對戰頁不再就地寫一份快速路徑的判斷（判準只有一份）', () => {
  const blk = game.slice(game.indexOf('if (u && !u.isAnonymous) {'), game.indexOf('} else if (u && u.isAnonymous) {'));
  assert.ok(blk.length > 200 && blk.length < 6000, '區塊定位失效：' + blk.length);
  assert.ok(!/pendingUpsertIds\.length === 0/.test(blk) && !/pendingDeleteIds\.length === 0/.test(blk), '仍有就地判斷（待上傳／待刪除條件）');
  assert.ok(/cloudDecksUnchanged\(u\.uid, local\.length\)/.test(blk), 'rev 比對被拿掉了');
});

console.log('【C】讀取次數（真的 cloud.ts＋替身 Firestore）');
/** 對戰頁進場的讀取流程（與 +page.svelte 的會員分支相同順序）：判斷 → meta → 整批 → 記錄 rev */
async function gameEnter(fastHitInput) {
  const before = meter.reads;
  const can = FAST(fastHitInput);
  const unchanged = can ? await CLOUD.cloudDecksUnchanged(UID, fastHitInput.localCount) : false;
  if (!unchanged) {
    const cloud = await CLOUD.loadDecksFromCloud(UID);
    if (cloud.length > 0) await CLOUD.recordCloudDecksRev(UID);
  }
  return { reads: meter.reads - before, fullPull: !unchanged };
}
function seedCloud(n) {
  globalThis.__fs.store.clear(); mem.clear();
  for (let i = 0; i < n; i++) globalThis.__fs.store.set(`users/${UID}/decks/d${i}`, { id: 'd' + i, name: '牌組' + i, entries: [], updatedAt: '2026-11-01T00:00:00Z' });
  globalThis.__fs.store.set(`users/${UID}/meta/decks`, { rev: 'r1' });
  localStorage.setItem('ptcg_decks_cloud_rev_v1', JSON.stringify({ uid: UID, rev: 'r1' }));
}
await T('C1 ★沒有歸屬紀錄的老會員、30 副牌、連開 10 場對戰：每場 1 次讀取（v6.710 每場 32 次）', async () => {
  seedCloud(30);
  let total = 0, pulls = 0;
  for (let i = 0; i < 10; i++) { const r = await gameEnter(P({ localCount: 30 })); total += r.reads; pulls += r.fullPull ? 1 : 0; }
  console.log('     讀取合計 ' + total + '（整批重讀 ' + pulls + ' 次）');
  assert.equal(pulls, 0, '還在整批重讀');
  assert.equal(total, 10);
});
await T('C2 ★另一台裝置改過牌組（雲端 rev 變了）⇒ 照樣整批重讀一次、記下新 rev，下一場回到 1 次', async () => {
  seedCloud(30);
  globalThis.__fs.store.set(`users/${UID}/meta/decks`, { rev: 'r2' });
  const r1 = await gameEnter(P({ localCount: 30 }));
  assert.equal(r1.fullPull, true, '跨裝置修改沒有重讀');
  assert.equal(r1.reads, 1 + 30 + 1);
  assert.deepEqual(JSON.parse(localStorage.getItem('ptcg_decks_cloud_rev_v1')), { uid: UID, rev: 'r2' });
  const r2 = await gameEnter(P({ localCount: 30 }));
  assert.equal(r2.reads, 1); assert.equal(r2.fullPull, false);
});
await T('C3 登出過的裝置（匿名紀錄）⇒ 維持整批重讀（安全優先，不放行）', async () => {
  seedCloud(5);
  const r = await gameEnter(P({ ownership: anonOwn(), hasOwnershipRecord: true, localCount: 5 }));
  assert.equal(r.fullPull, true); assert.equal(r.reads, 5 + 1, '不放行時不讀 meta：整批 5＋記錄 rev 1');
});
await T('C4 換帳號（rev 紀錄屬於別人）⇒ 整批重讀，不會拿前一位會員的本機牌組', async () => {
  seedCloud(5);
  localStorage.setItem('ptcg_decks_cloud_rev_v1', JSON.stringify({ uid: OTHER, rev: 'r1' }));
  const r = await gameEnter(P({ legacyCloudRevUid: OTHER, localCount: 5 }));
  assert.equal(r.fullPull, true);
});

console.log(`\n${pass} PASS / ${fail} FAIL` + (fail ? '（紅：' + failed.join('、') + '）' : ''));
if (headFail) {
  const MUST = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'C1', 'C2'];   // C3、C4 改前改後都不放行 ⇒ 兩邊都綠
  const green = MUST.filter((k) => !failed.includes(k)), red34 = ['C3', 'C4'].filter((k) => failed.includes(k));
  console.log('HEAD-FAIL 模式（v6.710）：' + (green.length || red34.length ? '⚠ 應紅卻綠：' + green.join('、') + '；應綠卻紅：' + red34.join('、') : '應紅 8 條全紅、C3／C4 綠'));
  process.exit(green.length || red34.length ? 1 : 0);
}
process.exit(fail ? 1 : 0);
