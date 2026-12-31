// v6.681 守衛：sol 6.2 審查（站長 2026-12-01 轉交）兩項 P2＋復盤匯入上限
// 【A】舊卡包退避漏報（pool.ts loadDeckSets＋對戰頁補載）
//   A1 實跑 loadDeckSets（service worker 退回舊資料＝X-PTCG-Stale）：
//      a 舊包已含所需卡 ⇒ 照用、不算失敗；b 舊包缺所需卡 ⇒ 算失敗（failedSets／failedIds，不列 missingIds）；
//      c 新的對照表確實沒有這張 ⇒ missingIds（照舊走全載）；d 對照表本身是舊資料而且沒有這張 ⇒ 算失敗、不全載；
//      e（審查 P3-1）並發：手上這份是舊的，等其他慢卡包期間另一次 loadSet 已把新的寫進快取 ⇒ 手上這份仍算舊資料
//   A2 實跑對戰頁補載：舊包缺卡 ⇒ 不全載其他卡包、排自動重試（等退避）；重試時新資料到了 ⇒ 補齊
// 【B】線上復盤寫入失敗卻顯示已儲存（replay-store.ts saveReplay＋終局視窗）
//   B1 實跑 saveReplay（假 IndexedDB）：寫入完成 ⇒ 回 id；交易中止／寫入丟錯（空間不足）⇒ 回 null；
//      寫入丟錯時前面排好的刪除不可以送出（審查 P3-3，舊紀錄要還在）；讀舊紀錄失敗 ⇒ 回 null（審查 P3-2）
//   B2 對戰頁：等寫入確認才「已存」；失敗照實說並保留下載鈕；寫入中顯示「正在存」；快速換局不會蓋到別局的狀態（實跑終局存檔區塊，審查 P3-6）
// 【C】復盤匯入上限（sol 6.2 P3）
//   C1 parseReplayBytes：gzip 超過壓縮檔上限 ⇒ 擋；解壓後超過上限 ⇒ 中途停止（不整份解完）；
//      合法的 gzip 與未壓縮 JSON 讀得出來而且逐字相同（含跨區塊的中文）；未壓縮檔走 JSON 上限（大於 30MB 的合法長局不擋，審查 P3-4／P3-5）
//   C2 匯入入口先看檔案大小（依 gzip／原文分上限）再讀進記憶體
// 【H】HEAD-FAIL：BASE（v6.680）A1 A2 B1 B2 C1 C2 紅
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build, transformSync } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6735IfPresent } from './lib/revert-v6735-gameover.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '07ad2512';   // v6.680（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };

async function bundle(srcRoot, code) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6681-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";export const browser=false;');
  writeFileSync(E, code(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent',
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S, '$app/environment': S }, nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}
const resp = (json, stale) => ({ ok: true, status: 200, headers: { get: (h) => (stale && h === 'X-PTCG-Stale' ? '1' : null) }, json: async () => json });

async function runA1(srcRoot) {
  const mk = () => bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`);
  const out = [];
  // a／b：對照表新的；卡包 OLD 是舊資料（只有 1）
  {
    const L = await mk(); if (!L) return 'MISSING';
    const f = async (u) => String(u).includes('card-set-map') ? resp({ 1: 'OLD', 2: 'OLD' }) : resp([{ id: '1', name: 'a' }], true);
    const ra = await L.loadDeckSets(['1'], f);
    out.push(`a:${ra.cards.length}/${ra.failedSets.join('')}/${ra.failedIds.join('')}/${ra.missingIds.join('')}`);
    const L2 = await mk();
    const rb = await L2.loadDeckSets(['2'], f);
    out.push(`b:${rb.failedSets.join('')}/${rb.failedIds.join('')}/${rb.missingIds.join('')}`);
  }
  // c：新的對照表沒有 9
  {
    const L = await mk();
    const rc = await L.loadDeckSets(['9'], async (u) => String(u).includes('card-set-map') ? resp({ 1: 'A' }) : resp([]));
    out.push(`c:${rc.missingIds.join('')}/${rc.failedIds.join('')}`);
  }
  // d：對照表是舊資料而且沒有 9
  {
    const L = await mk();
    const rd = await L.loadDeckSets(['9'], async (u) => String(u).includes('card-set-map') ? resp({ 1: 'A' }, true) : resp([]));
    out.push(`d:${rd.missingIds.join('')}/${rd.failedIds.join('')}/${rd.failedSets.length > 0}`);
  }
  // e：A 先拿到舊的（沒有 x）、SLOW 還在等；期間撥過退避，另一次 loadSet(A) 拿到新的寫進快取；然後 SLOW 才回來
  {
    const L = await mk();
    let releaseSlow; const slowGate = new Promise((r) => { releaseSlow = r; });
    let aFresh = false;
    const f = async (u) => {
      const url = String(u);
      if (url.includes('card-set-map')) return resp({ x: 'A', y: 'SLOW' });
      if (url.includes('SLOW')) { await slowGate; return resp([{ id: 'y', name: 'y' }]); }
      return aFresh ? resp([{ id: 'x', name: 'x' }]) : resp([], true);
    };
    const pr = L.loadDeckSets(['x', 'y'], f);
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    const real = Date.now; Date.now = () => real() + 70000; aFresh = true;
    try { await L.loadSet('A', f); } finally { Date.now = real; }
    releaseSlow();
    const re = await pr;
    out.push(`e:${re.failedSets.join('')}/${re.failedIds.join('')}/${re.missingIds.join('')}`);
  }
  return out.join(' ');
}

async function runA2(pg, srcRoot) {
  const fnOf = (head) => { const a = pg.indexOf(head); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)) + '\n  }\n'; };
  const s1 = fnOf('async function ensurePoolForStateIds('), s2 = fnOf('async function ensurePoolForDeckEntries(');
  const cip = (/function _cardInPool\(id: string\): boolean \{[^\n]*\}/.exec(pg) || [''])[0];
  if (!s1 || !s2 || !cip) return 'MISSING';
  let js, col;
  try { js = transformSync(s1 + s2 + cip, { loader: 'ts', target: 'node20' }).code; col = transformSync(readFileSync(join(srcRoot, 'src/lib/cards/state-card-ids.ts'), 'utf8').replace(/export /g, ''), { loader: 'ts', target: 'node20' }).code; } catch { return 'transform'; }
  const L = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`);
  if (!L) return 'MISSING';
  // 真的 pool.ts：第一次拿到舊的 NEW 卡包（沒有 n1），之後拿到新的
  let fresh = false, setFetches = 0;
  const fetchFn = async (u) => {
    const url = String(u);
    if (url.includes('card-set-map')) return resp({ n1: 'NEW', o1: 'OTHER' });
    if (url.includes('index.json')) return resp([{ code: 'NEW' }, { code: 'OTHER' }]);
    setFetches++;
    if (url.includes('OTHER')) return resp([{ id: 'o1', name: 'o' }]);
    return fresh ? resp([{ id: 'n1', name: 'n' }]) : resp([], true);
  };
  const timers = [];
  const env = { pool: new Map(), game: null,
    loadDeckSets: (ids) => L.loadDeckSets(ids, fetchFn), loadAllSetsSettled: () => L.loadAllSetsSettled(fetchFn), loadAllSets: () => L.loadAllSets(fetchFn),
    retry: (x) => L.cardDataRetryAfterMs(x), setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; } };
  const mk = new Function('env', `let pool = env.pool, poolUnknownCardIds = [], _poolStateRetryTimer = null, game = env.game;
    ${col}
    const loadDeckSets = env.loadDeckSets, loadAllSets = env.loadAllSets, loadAllSetsSettled = env.loadAllSetsSettled, migrateCardId = (x) => x, cardDataRetryAfterMs = env.retry;
    const setTimeout = env.setTimeout; const console = { error() {} };
    ${js}
    return { ensurePoolForStateIds, get pool() { return pool; }, setGame(g) { game = g; } };`);
  const st = { players: [{ active: { cardId: 'n1' }, bench: [], hand: [], deck: [], discard: [], prizes: [] }, null] };
  const h = mk(env); h.setGame(st);
  await h.ensurePoolForStateIds(st);
  const otherLoaded = h.pool.has('o1');
  const scheduled = timers.length;
  // 撥過退避，新資料到了，觸發計時器
  const real = Date.now; Date.now = () => real() + 70000; fresh = true;
  try { timers[0]?.fn(); for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); } finally { Date.now = real; }
  return `noFullLoad:${!otherLoaded},timer:${scheduled},healed:${h.pool.has('n1')}`;
}

// 假 IndexedDB：mode 'ok'＝寫入完成；'abort'＝交易中止；'throw'＝put 丟錯（空間不足）
function fakeIDB(mode, rows = new Map()) {
  const mkReq = (result) => { const r = { result, onsuccess: null }; return r; };
  const db = {
    objectStoreNames: { contains: () => true }, close() {},
    transaction(_s, m) {
      const snap = new Map(rows);   // 交易開始時的快照（中止就還原）
      let aborted = false;
      const t = { oncomplete: null, onerror: null, onabort: null,
        abort() { if (aborted) return; aborted = true; rows.clear(); for (const [k, v] of snap) rows.set(k, v); setTimeout(() => t.onabort && t.onabort(), 0); } };
      const store = {
        getAll: () => mkReq([...rows.values()]), get: (k) => mkReq(rows.get(k)),
        put: (v) => { if (m === 'readwrite' && mode === 'throw') throw new DOMException('QuotaExceededError', 'QuotaExceededError'); rows.set(v.id, v); return mkReq(v.id); },
        delete: (k) => { rows.delete(k); return mkReq(undefined); },
      };
      t.objectStore = () => store;
      setTimeout(() => {
        if (aborted) return;
        if (m === 'readwrite' && mode === 'abort') { t.abort(); return; }
        if (m === 'readonly' && mode === 'readfail') { t.onerror && t.onerror(); return; }
        t.oncomplete && t.oncomplete();   // 沒中止 ⇒ 已排的寫入（含刪除）都送出
      }, 0);
      return t;
    },
  };
  return { open() { const req = { result: db, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null }; setTimeout(() => req.onsuccess && req.onsuccess(), 0); return req; } };
}
async function runB1(srcRoot) {
  const RS = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/game/replay-store';`);
  if (!RS) return 'MISSING';
  const data = { format: 'ptcg-tw-sim-replay', v: 1, meta: { gameId: 'g1', savedAt: 1, kind: 'online' }, steps: [] };
  const out = [];
  for (const m of ['ok', 'abort', 'throw', 'readfail']) {
    const rows = new Map([['old', { id: 'old', meta: { gameId: 'g1', savedAt: 0, kind: 'online' }, gz: new Uint8Array(1), savedAt: 0 }]]);   // 同一局的舊紀錄（會被刪掉換新）
    globalThis.indexedDB = fakeIDB(m, rows);
    let r; try { r = await RS.saveReplay(data, 'test'); } catch (e) { r = 'THROW'; }
    out.push(m + ':' + (r === null ? 'null' : r === 'THROW' ? 'throw' : 'id') + (m === 'throw' ? (rows.has('old') ? ':kept' : ':lost') : ''));
  }
  delete globalThis.indexedDB;
  return out.join(',');
}
// 實跑終局存檔區塊（if (data) { … }）：本機只下載、寫入成功、失敗、例外、快速換局（上一局晚到的結果不可以蓋到這一局）
async function runB2(ogs) {
  const a = ogs.indexOf('      if (data) {\n'); if (a < 0) return 'MISSING';
  const b = ogs.indexOf('\n      }\n', a); if (b < 0) return 'MISSING';
  const blk = ogs.slice(a, b + 8);
  let js; try { js = transformSync(blk, { loader: 'ts', target: 'node20' }).code; } catch { return 'transform'; }
  const mk = new Function('saveReplay', `let lastSavedReplay = null, lastReplayStored = null, replaySaveState = 'none';
    return { run(data, _store) { ${js} }, get st() { return replaySaveState; }, get stored() { return lastReplayStored; } };`);
  const tick = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
  const out = [];
  { const h = mk(async () => 'id'); h.run({ n: 1 }, false); await tick(); out.push('local:' + h.st); }
  { const h = mk(async () => 'id'); h.run({ n: 1 }, true); await tick(); out.push(`saved:${h.st}/${h.stored}`); }
  { const h = mk(async () => null); h.run({ n: 1 }, true); await tick(); out.push(`failed:${h.st}/${h.stored}`); }
  { const h = mk(() => Promise.reject(new Error('x'))); h.run({ n: 1 }, true); await tick(); out.push('rejected:' + h.st); }
  { // 第一局的寫入還沒回來就換成第二局（第二局的寫入一直沒回來）⇒ 第一局的結果不可以把狀態改成 saved
    let rel1; const p1 = new Promise((r) => { rel1 = r; });
    let n = 0; const h = mk(() => (++n === 1 ? p1 : new Promise(() => {})));
    h.run({ n: 1 }, true); h.run({ n: 2 }, true); rel1('id'); await tick(); out.push('race:' + h.st);
  }
  return out.join(',');
}
async function runC1(srcRoot) {
  const RS = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/game/replay-store';`);
  if (!RS || typeof RS.REPLAY_FILE_MAX_BYTES !== 'number') return 'MISSING';
  const out = [];
  // 合法的復盤資料（validateReplayData 要 snapshots＋finalLog）；log 放大量中文，讓解壓的區塊邊界切在多位元組字元中間
  const good = { format: 'ptcg-tw-sim-replay', v: 1, meta: { gameId: 'g', savedAt: 1, kind: 'online' },
    snapshots: [{ turn: 1, activePlayerIndex: 0, logLen: 0, state: { phase: 'playing', players: [{}, {}] } }],
    finalLog: Array.from({ length: 20000 }, (_, i) => '第' + i + '步：皮卡丘使出十萬伏特，造成傷害。') };
  const goodJson = JSON.stringify(good);
  const gz = new Uint8Array(gzipSync(Buffer.from(goodJson)));
  const same = (r) => 'data' in r && JSON.stringify(r.data) === goodJson;
  const r1 = await RS.parseReplayBytes(gz); out.push('gz:' + same(r1));
  const r2 = await RS.parseReplayBytes(new TextEncoder().encode(goodJson)); out.push('plain:' + same(r2));
  // gzip 超過壓縮檔上限 ⇒ 擋
  const big = new Uint8Array(RS.REPLAY_FILE_MAX_BYTES + 1); big[0] = 0x1f; big[1] = 0x8b;
  const r3 = await RS.parseReplayBytes(big); out.push('bigfile:' + ('error' in r3 && /太大/.test(r3.error)));
  // 未壓縮、大於 30MB 的檔案不可以因為大小被擋（只會因為內容不是 JSON 而失敗）
  const plainBig = new Uint8Array(RS.REPLAY_FILE_MAX_BYTES + 1).fill(0x20); plainBig[0] = 0x7b;
  const r4 = await RS.parseReplayBytes(plainBig); out.push('plainbig:' + ('error' in r4 && !/太大/.test(r4.error)));
  // 未壓縮超過 JSON 上限 ⇒ 擋（不實際配置 120MB：用長度假物件，parseReplayBytes 只看 length 與前兩個位元組）
  const fakeHuge = Object.assign(new Uint8Array(2).fill(0x7b), {});
  Object.defineProperty(fakeHuge, 'length', { value: RS.REPLAY_JSON_MAX_BYTES + 1 });
  const r5 = await RS.parseReplayBytes(fakeHuge); out.push('plainhuge:' + ('error' in r5 && /太大/.test(r5.error)));
  // 解壓炸彈：上限縮小到 1000 bytes，餵 100KB 的零 ⇒ 中途停止
  const bomb = new Uint8Array(gzipSync(Buffer.alloc(100000)));
  let msg = ''; try { await RS.gunzipText(bomb, 1000); msg = 'no-throw'; } catch (e) { msg = String(e.message); }
  out.push('bomb:' + /太大/.test(msg));
  out.push('limits:' + (RS.REPLAY_FILE_MAX_BYTES === 30 * 1024 * 1024 && RS.REPLAY_JSON_MAX_BYTES === 120 * 1024 * 1024
    && typeof RS.replayImportByteLimit === 'function' && RS.replayImportByteLimit(new Uint8Array([0x1f, 0x8b])) === RS.REPLAY_FILE_MAX_BYTES
    && RS.replayImportByteLimit(new Uint8Array([0x7b, 0x22])) === RS.REPLAY_JSON_MAX_BYTES));
  return out.join(',');
}

async function judge(srcRoot, pgRaw) {
  const pg = normEol(pgRaw);
  const r = {};
  r.A1 = await runA1(srcRoot);
  r.A2 = await runA2(pg, srcRoot);
  r.B1 = await runB1(srcRoot);
  const ogs = (() => { const a = pg.indexOf('function onReplayGameState(g: any) {'); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)); })();
  r.B2 = /lastSavedReplay = data; lastReplayStored = false; replaySaveState = _store \? 'saving' : 'local';/.test(ogs)
    && /void saveReplay\(d\)\.then\(\(sid\) => \{ if \(lastSavedReplay !== d\) return; lastReplayStored = !!sid; replaySaveState = sid \? 'saved' : 'failed'; \}/.test(ogs)
    && (pg.match(/replaySaveState === 'failed'\}<p class="muted small replay-saved-note">⚠️ 這場沒能存進這台裝置的復盤紀錄/g) || []).length === 2
    && (pg.match(/replaySaveState === 'saving'\}<p class="muted small replay-saved-note">/g) || []).length === 2
    && (pg.match(/\{#if replayForThisGame && !isTReplay\}<button class="btn-secondary" onclick=\{downloadLastReplay\}/g) || []).length === 2
    && (await runB2(ogs)) === 'local:local,saved:saved/true,failed:failed/false,rejected:failed,race:saving';
  r.C1 = await runC1(srcRoot);
  const ofc = (() => { const a = pg.indexOf('async function onReplayFileChosen('); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)); })();
  r.C2 = /if \(f\.size > replayImportByteLimit\(new Uint8Array\(await f\.slice\(0, 2\)\.arrayBuffer\(\)\)\)\) \{ replayLobbyMsg = '匯入失敗：檔案太大，不像是復盤檔'; return; \}[^\n]*\n\s*const r = await parseReplayBytes\(new Uint8Array\(await f\.arrayBuffer\(\)\)\);/.test(ofc);
  return r;
}
const LABEL = {
  A1: '★★★ A1 loadDeckSets 分得出：舊包已含所需卡／舊包缺卡（算失敗）／對照表確實沒有／對照表舊資料沒有／並發時手上仍是舊的',
  A2: '★★★ A2 舊包缺卡 ⇒ 不全載其他卡包、排自動重試，退避後補齊',
  B1: '★★★ B1 saveReplay：寫入完成才回 id；中止或空間不足回 null（舊紀錄不被刪）；讀舊紀錄失敗回 null',
  B2: '★★★ B2 終局視窗：寫入確認才說已存；失敗照實說、保留下載；快速換局不會蓋到別局',
  C1: '★★ C1 復盤匯入有檔案與解壓後上限（gzip／原文分開）；合法 gzip 與未壓縮 JSON 逐字讀回',
  C2: '★★ C2 匯入先看檔案大小（依 gzip／原文分上限）再讀',
};
const J = (r) => ({
  A1: r.A1 === 'a:1/// b:OLD/2/ c:9/ d:/9/true e:A/x/',
  A2: r.A2 === 'noFullLoad:true,timer:1,healed:true',
  B1: r.B1 === 'ok:id,abort:null,throw:null:kept,readfail:null',
  B2: r.B2 === true,
  C1: r.C1 === 'gz:true,plain:true,bigfile:true,plainbig:true,plainhuge:true,bomb:true,limits:true',
  C2: r.C2 === true,
});
// ⭐v6.735（Rule 40，站長 2026-12-19）結算視窗的復盤狀態與下載鈕收進兩個視窗共用的 gameoverExtras（只寫一份）：
//   本守衛數「兩個視窗各一份」守的是 v6.734 以前的結構 ⇒ 先退回 v6.735 的改動再驗；現行結構由 test-v6735-gameover-tidy.mjs B1／C1／C4 守。
const H = await judge(ROOT, revertV6735IfPresent('src/routes/game/+page.svelte', readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8'))), HJ = J(H);
for (const k of Object.keys(LABEL)) ok(LABEL[k], HJ[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6681-stale-pack-replay-save\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6681b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await judge(tmp, readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), BJ = J(B), reds = [];
    for (const k of Object.keys(LABEL)) { ok(`★★★[H] v6.680：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6681 H', '需要 v6.680 commit');
console.log(`\n=== v6.681 舊卡包退避＋復盤存檔確認＋匯入上限：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
