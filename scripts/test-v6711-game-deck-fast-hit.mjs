#!/usr/bin/env node
// v6.711 Firestore 讀取降載第二版：對戰頁「雲端牌組沒變就不重拉」補回 v6.657 之前就登入的裝置。
//   v6.657（2026-11-17）替對戰頁的快速路徑加了「本機歸屬紀錄＝這位會員」的前提，但對戰頁從不寫這份紀錄
//   ⇒ 之後沒再進過牌組頁的會員，每次開對戰都整批 getDocs（30 副＝31～32 次讀取）。
//   Firestore 用量頁：11/12～11/16 每日約 1.6～2.2 萬次讀取，11/17、11/18 跳到 4.5、5.9 萬，之後維持 3～5 萬。
//   審查後追加（v6.711 Opus 審查 P2／P3）：
//   ・條件 ① 不再要求「沒有待上傳／待刪除」（rev 相同時本機＝上次合併＋本機修改，整批合併結果一樣）。
//   ・rev 一律記「整批讀取之前」讀到的那一個（checkCloudDecksRev／revBeforeFullPull），不會記到比牌組新的 rev。
//   ・bump 失敗記「欠一次」，下次同步前補（retryPendingDecksRevBump）；牌組公佈欄匯入寫雲端後也 bump。
//   本守衛：
//   A 中央判準 canGameDeckFastHit 的真值表（含不可放行的情境：登出過的匿名紀錄、跨帳號、待上傳、本機空、rev 屬於別人）。
//   B 對戰頁只呼叫中央判準（不留第二份就地判斷，Rule 38）。
//   C 讀取次數（替身 Firestore，依官方口徑：查詢回 N 份＝N 次、0 份也算 1 次；單文件 1 次）：
//     把對戰頁進場流程的「判斷 → 讀 meta → 整批讀 → 記錄 rev」用真的 cloud.ts 跑一遍，比較改前／改後。
//   ⚠ C 組只驗 member-sync.ts＋cloud.ts（gameEnter 照對戰頁的順序呼叫）；對戰頁本身的接線由 B 組的原始碼比對負責。
//   --src-base：用 v6.710（d7486f32）的 member-sync.ts、cloud.ts 與對戰頁跑（HEAD-FAIL），逐條列出紅了哪幾條。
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
export async function getDoc(r: { path: string }) { if (S.failReads) throw new Error('UNAVAILABLE'); S.meter.reads++; S.meter.docGets++; const d = S.store.get(r.path); return { exists: () => d !== undefined, data: () => d }; }
export async function getDocs(c: { path: string }) { const pre = c.path + '/'; const docs = [...S.store.entries()].filter(([k]) => k.startsWith(pre) && !k.slice(pre.length).includes('/')).map(([k, v]) => ({ id: k.slice(pre.length), data: () => v }));
  S.meter.queries++; S.meter.reads += Math.max(1, docs.length); return { docs }; }
export async function setDoc(r: { path: string }, v: any, o?: { merge?: boolean }) { if (S.hangWrites) return new Promise(() => {}); S.meter.writes++; S.store.set(r.path, o && o.merge ? { ...(S.store.get(r.path) || {}), ...v } : v); }
export async function deleteDoc(r: { path: string }) { S.meter.writes++; S.store.delete(r.path); }
export const serverTimestamp = () => 'ts';
`);
writeFileSync(join(tmp, 'fake-firebase.ts'), 'export const db = {};\n');
writeFileSync(join(tmp, 'entry.ts'), `
export * as MS from ${JSON.stringify(msPath)};
export * as CLOUD from '__cloud__';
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
    b.onResolve({ filter: /^__cloud__$/ }, () => ({ path: 'cloud', namespace: 'ms' }));
    b.onLoad({ filter: /.*/, namespace: 'ms' }, (a) => ({ contents: src(a.path === 'cloud' ? 'src/lib/decks/cloud.ts' : MS), loader: 'ts', resolveDir: join(ROOT, 'src/lib/decks') }));
  } }],
});
const { MS: M, CLOUD } = await import(pathToFileURL(out).href);
// HEAD-FAIL 模式：v6.710 沒有中央判準 ⇒ A 組直接紅；C 組改用 v6.710 對戰頁就地寫的條件（逐字照抄自 d7486f32，與 fb7364a7 相同）跑同一批讀取情境。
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
await T('A2 會員紀錄＝本人 ⇒ 放行（含有待上傳／待刪除：rev 相同時本機就是正確的顯示）', () => {
  assert.equal(F('canGameDeckFastHit')(P({ ownership: memberOwn({ pendingUpsertIds: ['d2'], pendingDeleteIds: ['d3'] }), hasOwnershipRecord: true })), true, '待上傳／待刪除不必重讀');
  assert.equal(F('canGameDeckFastHit')(P({ ownership: memberOwn(), hasOwnershipRecord: true, legacyCloudRevUid: UID })), true);
  assert.equal(F('canGameDeckFastHit')(P({ ownership: memberOwn(), hasOwnershipRecord: true, legacyCloudRevUid: null })), true, 'rev 由 cloudDecksUnchanged 另外判斷');
});
await T('A3 ★不可放行：登出過（有紀錄但屬於匿名）——登出隔離不清 rev，本機可能只剩匿名牌組', () => {
  assert.equal(F('canGameDeckFastHit')(P({ ownership: anonOwn(), hasOwnershipRecord: true })), false);
  assert.equal(F('canGameDeckFastHit')(P({ ownership: anonOwn({ anonIds: ['a1'], pendingUpsertIds: ['a1'] }), hasOwnershipRecord: true })), false);
});
await T('A4 不可放行：跨帳號、本機空、rev 紀錄屬於別人或沒有、會員紀錄是別人、沒有 uid', () => {
  const f = F('canGameDeckFastHit');
  assert.equal(f(P({ isCrossAccount: true })), false, '跨帳號');
  assert.equal(f(P({ localCount: 0 })), false, '本機空');
  assert.equal(f(P({ legacyCloudRevUid: OTHER })), false, 'rev 屬於別人');
  assert.equal(f(P({ legacyCloudRevUid: null })), false, '沒有 rev');
  assert.equal(f(P({ ownership: memberOwn({ memberUid: OTHER }), hasOwnershipRecord: true })), false, '會員紀錄是別人');
  assert.equal(f(P({ uid: '', legacyCloudRevUid: '' })), false, '沒有 uid（rev 紀錄也是空字串，兩邊相等時仍不可放行）');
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
  const _end = game.indexOf('} else if (u && u.isAnonymous) {'), blk = game.slice(game.lastIndexOf('if (u && !u.isAnonymous) {', game.indexOf('checkCloudDecksRev(u.uid', 0)), _end);   // ⭐v6.778 前面多了一處同樣的判斷 ⇒ 從這一段往回找
  assert.ok(blk.length > 200 && blk.length < 6000, '區塊定位失效：' + blk.length);
  assert.ok(!/pendingUpsertIds\.length === 0/.test(blk) && !/pendingDeleteIds\.length === 0/.test(blk), '仍有就地判斷（待上傳／待刪除條件）');
  assert.ok(/checkCloudDecksRev\(u\.uid, local\.length\)/.test(blk), 'rev 比對被拿掉了');
  assert.ok(/await retryPendingDecksRevBump\(u\.uid\)/.test(blk), '沒有先補欠的 bump');
  const iRev = blk.indexOf('revBeforeFullPull(u.uid, chk.cloudRev)'), iPull = blk.indexOf('loadDecksFromCloud(u.uid)');
  assert.ok(iRev > 0 && iPull > iRev, '整批讀取之前要先取得 rev');
  assert.ok(/recordCloudDecksRev\(u\.uid, \{ revBefore \}\)/.test(blk), '記錄 rev 要用讀取前的那一個');
});

await T('B3 ★牌組頁與牌組公佈欄：整批讀取前取 rev、記錄用它；公佈欄匯入寫雲端後 bump', () => {
  const dk = stripCommentsBlankChecked(normEol(src('src/routes/decks/+page.svelte')));
  const iRev = dk.indexOf('revBeforeFullPull(uid, knownCloudRev)'), iPull = dk.indexOf('loadDecksFromCloud(uid)');
  assert.ok(iRev > 0 && iPull > iRev, '牌組頁整批讀取之前要先取得 rev');
  assert.ok(/recordCloudDecksRev\(uid, \{ revBefore \}\)/.test(dk), '牌組頁記錄 rev 要用讀取前的那一個');
  assert.ok(/await retryPendingDecksRevBump\(uid\)/.test(dk), '牌組頁沒有先補欠的 bump');
  const dp = stripCommentsBlankChecked(normEol(src('src/routes/deck-posts/+page.svelte')));
  const seg = dp.slice(dp.indexOf('void syncDeckToCloud(u.uid, d)'), dp.indexOf('void syncDeckToCloud(u.uid, d)') + 1200);
  assert.ok(/markMemberCloudPushSucceeded[\s\S]*bumpCloudDecksRev\(u\.uid\)/.test(seg), '公佈欄匯入沒有 bump：' + seg.slice(0, 160));
  assert.ok(/auth\.currentUser\?\.uid !== u\.uid\) \{ markDecksRevBumpPending\(u\.uid\); return; \}/.test(seg), '匯入途中換帳號要記舊帳號欠一次');
});

console.log('【C】讀取次數（真的 cloud.ts＋替身 Firestore）');
/** 對戰頁進場的讀取流程（與 +page.svelte 的會員分支相同順序）：判斷 → meta → 整批 → 記錄 rev */
async function gameEnter(fastHitInput, { between } = {}) {
  const before = meter.reads;
  const can = FAST(fastHitInput);
  if (typeof CLOUD.checkCloudDecksRev !== 'function') {   // HEAD-FAIL：v6.710 的流程
    const unchanged = can ? await CLOUD.cloudDecksUnchanged(UID, fastHitInput.localCount) : false;
    if (!unchanged) { const cloud = await CLOUD.loadDecksFromCloud(UID); if (between) between(); if (cloud.length > 0) await CLOUD.recordCloudDecksRev(UID); }
    return { reads: meter.reads - before, fullPull: !unchanged };
  }
  await CLOUD.retryPendingDecksRevBump(UID);
  const chk = can ? await CLOUD.checkCloudDecksRev(UID, fastHitInput.localCount) : { unchanged: false, cloudRev: undefined };
  if (!chk.unchanged) {
    const revBefore = await CLOUD.revBeforeFullPull(UID, chk.cloudRev);
    const cloud = await CLOUD.loadDecksFromCloud(UID);
    if (between) between();
    if (cloud.length > 0) await CLOUD.recordCloudDecksRev(UID, { revBefore });
  }
  return { reads: meter.reads - before, fullPull: !chk.unchanged };
}
function seedCloud(n) {
  globalThis.__fs.store.clear(); mem.clear();
  for (let i = 0; i < n; i++) globalThis.__fs.store.set(`users/${UID}/decks/d${i}`, { id: 'd' + i, name: '牌組' + i, entries: [], updatedAt: '2026-11-01T00:00:00Z' });
  globalThis.__fs.store.set(`users/${UID}/meta/decks`, { rev: 'r1' });
  localStorage.setItem('ptcg_decks_cloud_rev_v1', JSON.stringify({ uid: UID, rev: 'r1' }));
}
await T('C1 ★沒有歸屬紀錄的老會員、30 副牌、連開 10 場對戰：每場 1 次讀取（v6.710 每場 31 次）', async () => {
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
  assert.equal(r1.reads, 1 + 30, 'meta 1＋整批 30（記錄 rev 沿用剛讀到的，不再讀）');
  assert.deepEqual(JSON.parse(localStorage.getItem('ptcg_decks_cloud_rev_v1')), { uid: UID, rev: 'r2' });
  const r2 = await gameEnter(P({ localCount: 30 }));
  assert.equal(r2.reads, 1); assert.equal(r2.fullPull, false);
});
await T('C3 登出過的裝置（匿名紀錄）⇒ 維持整批重讀（安全優先，不放行）', async () => {
  seedCloud(5);
  const r = await gameEnter(P({ ownership: anonOwn(), hasOwnershipRecord: true, localCount: 5 }));
  assert.equal(r.fullPull, true); assert.equal(r.reads, 1 + 5, '讀取前 rev 1＋整批 5');
});
await T('C4 換帳號（rev 紀錄屬於別人）⇒ 整批重讀，不會拿前一位會員的本機牌組', async () => {
  seedCloud(5);
  localStorage.setItem('ptcg_decks_cloud_rev_v1', JSON.stringify({ uid: OTHER, rev: 'r1' }));
  const r = await gameEnter(P({ legacyCloudRevUid: OTHER, localCount: 5 }));
  assert.equal(r.fullPull, true);
});

await T('C5 ★整批讀取期間另一台裝置改了牌組 ⇒ 記下的是讀取前的 rev，下一場會再重讀（不會卡在舊牌組）', async () => {
  seedCloud(5);
  globalThis.__fs.store.set(`users/${UID}/meta/decks`, { rev: 'r2' });   // 本機 r1 ⇒ 要整批讀
  await gameEnter(P({ localCount: 5 }), { between: () => globalThis.__fs.store.set(`users/${UID}/meta/decks`, { rev: 'r3' }) });
  assert.deepEqual(JSON.parse(localStorage.getItem('ptcg_decks_cloud_rev_v1')), { uid: UID, rev: 'r2' }, '記到了比牌組新的 rev');
  const r2 = await gameEnter(P({ localCount: 5 }));
  assert.equal(r2.fullPull, true, '應該再重讀一次拿到 r3 的牌組');
});
await T('C6 ★rev 更新失敗 ⇒ 記下欠一次，下次同步前補上（其他裝置才看得到這次修改）', async () => {
  seedCloud(3);
  const fsMod = globalThis.__fs; const realSet = fsMod.store.set.bind(fsMod.store);
  fsMod.store.set = (k, v) => { if (k.endsWith('/meta/decks')) throw new Error('UNAVAILABLE'); return realSet(k, v); };
  await CLOUD.bumpCloudDecksRev(UID);
  fsMod.store.set = realSet;
  assert.ok(JSON.parse(localStorage.getItem('ptcg_decks_rev_bump_pending_v1') || '[]').includes(UID), '沒有記下欠一次');
  assert.equal(globalThis.__fs.store.get(`users/${UID}/meta/decks`).rev, 'r1');
  const r = await gameEnter(P({ localCount: 3 }));
  const bumped = globalThis.__fs.store.get(`users/${UID}/meta/decks`).rev;
  assert.notEqual(bumped, 'r1', '下次沒有補 bump');
  assert.equal(localStorage.getItem('ptcg_decks_rev_bump_pending_v1'), null, '補完沒清旗標');
  assert.equal(r.fullPull, true, '補 bump 後本機不是最新，應整批重讀');
  assert.deepEqual(JSON.parse(localStorage.getItem('ptcg_decks_cloud_rev_v1')), { uid: UID, rev: bumped }, '整批重讀後記下補上的 rev');
  const w0 = meter.writes; await CLOUD.retryPendingDecksRevBump(UID); assert.equal(meter.writes, w0, '沒欠時不可以寫');
});

await T('C7 ★欠 bump 期間另一台裝置改了牌組 ⇒ 補 bump 後仍然整批重讀，不會因為本機被標成最新而漏掉（複審 P1-A）', async () => {
  seedCloud(3);
  const fsMod = globalThis.__fs; const realSet = fsMod.store.set.bind(fsMod.store);
  fsMod.store.set = (k, v) => { if (k.endsWith('/meta/decks')) throw new Error('PERMISSION_DENIED'); return realSet(k, v); };
  await CLOUD.bumpCloudDecksRev(UID);
  fsMod.store.set = realSet;
  realSet(`users/${UID}/decks/d1`, { id: 'd1', name: '另一台改過', entries: [], updatedAt: '2026-12-01T00:00:00Z' });
  realSet(`users/${UID}/meta/decks`, { rev: 'r2' });
  const r = await gameEnter(P({ localCount: 3 }));
  assert.equal(r.fullPull, true, '補 bump 後跳過了整批重讀 ⇒ 看不到另一台的修改');
});
await T('C8 ★補 bump 時離線（setDoc 一直不完成）⇒ 最多等 3 秒就繼續，不卡住頁面（複審 P2-A）', async () => {
  seedCloud(2);
  localStorage.setItem('ptcg_decks_rev_bump_pending_v1', JSON.stringify([UID]));
  globalThis.__fs.hangWrites = true;
  const t0 = Date.now();
  try { await CLOUD.retryPendingDecksRevBump(UID); } finally { globalThis.__fs.hangWrites = false; }
  const dt = Date.now() - t0;
  assert.ok(dt < (CLOUD.RETRY_BUMP_TIMEOUT_MS || 3000) + 1500, '等了 ' + dt + 'ms');
  assert.ok(localStorage.getItem('ptcg_decks_rev_bump_pending_v1').includes(UID), '逾時要當作還欠著');
});
await T('C9 讀 meta 失敗不可當成「meta 不存在」而多 bump 一次（複審 P3-1）；兩個帳號各欠一次不互蓋（P3-4）', async () => {
  seedCloud(2);
  globalThis.__fs.failReads = true;
  let rev;
  try { rev = await CLOUD.readCloudDecksRev(UID); } finally { globalThis.__fs.failReads = false; }
  assert.equal(rev, undefined, '讀取失敗應回 undefined');
  const w0 = meter.writes;
  globalThis.__fs.failReads = true;
  try { await CLOUD.recordCloudDecksRev(UID); } finally { globalThis.__fs.failReads = false; }
  assert.equal(meter.writes, w0, '讀取失敗卻 bump 了');
  mem.delete('ptcg_decks_rev_bump_pending_v1');
  const fsMod = globalThis.__fs; const realSet = fsMod.store.set.bind(fsMod.store);
  fsMod.store.set = (k, v) => { if (k.endsWith('/meta/decks')) throw new Error('PERMISSION_DENIED'); return realSet(k, v); };
  try { await CLOUD.bumpCloudDecksRev(UID); await CLOUD.bumpCloudDecksRev(OTHER); } finally { fsMod.store.set = realSet; }
  const pend = JSON.parse(localStorage.getItem('ptcg_decks_rev_bump_pending_v1'));
  assert.ok(pend.includes(UID) && pend.includes(OTHER), JSON.stringify(pend));
});

await T('C10 ★讀取前那次 rev 讀取失敗 ⇒ 整批讀完不再讀 meta、不記 rev（不會記到比牌組新的 rev，複審 P3-1）', async () => {
  seedCloud(2);
  const r0 = meter.reads;
  await CLOUD.recordCloudDecksRev(UID, { revBefore: undefined });
  assert.equal(meter.reads, r0, '給了 revBefore（undefined）卻又去讀 meta');
  assert.equal(localStorage.getItem('ptcg_decks_cloud_rev_v1'), null, '讀取失敗時不可以留著 rev');
});
await T('C11 ★補 bump 一直被拒（例：寫入額度用完）⇒ 本機 rev 留著、不會每次進頁都整批重讀（複審 P3-2）', async () => {
  seedCloud(3);
  localStorage.setItem('ptcg_decks_rev_bump_pending_v1', JSON.stringify([UID]));
  const fsMod = globalThis.__fs; const realSet = fsMod.store.set.bind(fsMod.store);
  fsMod.store.set = (k, v) => { if (k.endsWith('/meta/decks')) throw new Error('RESOURCE_EXHAUSTED'); return realSet(k, v); };
  try {
    const a = await gameEnter(P({ localCount: 3 }));
    const b = await gameEnter(P({ localCount: 3 }));
    assert.equal(a.fullPull || b.fullPull, false, '補 bump 失敗後還在整批重讀');
  } finally { fsMod.store.set = realSet; }
  assert.ok(JSON.parse(localStorage.getItem('ptcg_decks_rev_bump_pending_v1')).includes(UID), '旗標要保留');
});

console.log(`\n${pass} PASS / ${fail} FAIL` + (fail ? '（紅：' + failed.join('、') + '）' : ''));
if (headFail) {
  // C3、C4 改前改後都不放行；C7 是 v6.710 本來就對（bump 失敗清本機 rev ⇒ 一定重讀），守的是本版補 bump 不可退步 ⇒ 三條兩邊都綠
  const MUST = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'C1', 'C2', 'C5', 'C6', 'C8', 'C9', 'C10', 'C11'];
  const green = MUST.filter((k) => !failed.includes(k)), red34 = ['C3', 'C4', 'C7'].filter((k) => failed.includes(k));
  console.log('HEAD-FAIL 模式（v6.710）：' + (green.length || red34.length ? '⚠ 應紅卻綠：' + green.join('、') + '；應綠卻紅：' + red34.join('、') : '應紅 ' + MUST.length + ' 條全紅、C3／C4／C7 綠'));
  process.exit(green.length || red34.length ? 1 : 0);
}
process.exit(fail ? 1 : 0);
