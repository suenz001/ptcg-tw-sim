// v6.680 守衛：對戰動作出錯時顯示「診斷碼」（站長 2026-12-01 同意）
//   背景：玩家回報對手的卡 HP 0/0、不能攻擊；站長確認版本已 ≥ 6.677 仍發生；
//   VM 實查最近 300 場休閒盤面：沒有不存在的卡號、卡號全是文字 ⇒ 問題在玩家網頁載入那一端，但程式找不到其他路徑。
//   ⇒ 出錯時在訊息後面附診斷碼（缺哪張、它的卡包在這個網頁的載入狀態、卡池張數、版本、模式、錯誤訊息），玩家截圖就能定位。
//   只在玩家畫面顯示，不回傳伺服器（零伺服器負擔）。
// 【A】
//   A1 collectStateCardIds（唯一一份）：收戰鬥位／備戰／手牌／牌庫／棄牌／獎賞／能量／道具／進化前／競技場；不收 __HIDDEN__
//   A2 cardDataDiag 實跑：對照表未載入／對照表沒有／卡包未載入／已載入／下載失敗＋退避秒數／卡包裡沒有
//   A3 對戰頁：ensurePoolForStateIds 用 collectStateCardIds；dispatch 兩種錯誤訊息都附 poolDiagText(game, err, 動作類型)；
//      poolDiagText 只查原 id（與引擎 getCard 一致）、含卡池張數與版本、錦標賽先判；錯誤訊息裡點名的卡號也查；橫幅也顯示診斷碼
//   A4 （審查找到的缺卡路徑）卡包下載失敗後自己排一次補載：輪到自己出招、對手不動時，不必等下一次盤面更新
//      實跑：下載失敗 ⇒ 排一個計時器（等退避）；資料過舊（沒有失敗）⇒ 不排；計時器到了再補載一次；只排一個
//   A5 下載失敗記原因（N 網路／T 逾時／H 狀態碼／J 內容不對／S 舊資料），內容形狀不對（例：200 但不是陣列）也算失敗並退避
// 【H】HEAD-FAIL：BASE（v6.679）A1～A5 紅
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '1aea7639';   // v6.679（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };

async function bundle(srcRoot, code) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6680-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";');
  writeFileSync(E, code(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent',
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S }, nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}

async function judge(srcRoot, pgRaw) {
  const r = {};
  // A1
  const S = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/state-card-ids';`);
  if (S && typeof S.collectStateCardIds === 'function') {
    const st = { activeStadium: { cardId: 'stad' }, activeStadiumPartner: { cardId: 'stad2' },
      players: [{ active: { cardId: 'a', energyAttached: [{ cardId: 'e1' }], toolAttached: { cardId: 't1' }, extraTools: [{ cardId: 't2' }], evolvedFromStack: [{ cardId: 'pre' }] },
        bench: [{ cardId: 'b' }], hand: [{ cardId: 'h' }], deck: [{ cardId: 'd' }], discard: [{ cardId: 'x' }], prizes: [{ cardId: 'p' }] },
        { active: { cardId: '__HIDDEN__' }, bench: [], hand: [{ cardId: '__HIDDEN__' }], deck: [], discard: [], prizes: [] }] };
    r.A1 = S.collectStateCardIds(st).slice().sort().join(',') + '|' + S.collectStateCardIds(null).length;
  } else r.A1 = 'MISSING';
  // A2
  const L = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`);
  if (L && typeof L.cardDataDiag === 'function') {
    const out = [];
    out.push(L.cardDataDiag(['1'])[0]);   // 對照表還沒載
    await L.loadCardSetMap(async () => ({ ok: true, json: async () => ({ 1: 'GOOD', 2: 'BAD', 3: 'GOOD' }) }));
    out.push(L.cardDataDiag(['9'])[0]);   // 對照表沒有
    out.push(L.cardDataDiag(['1'])[0]);   // 卡包未載入
    await L.loadSet('GOOD', async () => ({ ok: true, json: async () => [{ id: '1', name: 'x' }] }));
    out.push(L.cardDataDiag(['1'])[0]);   // 已載入
    out.push(L.cardDataDiag(['3'])[0]);   // 已載入但卡包裡沒有
    await L.loadSet('BAD', async () => { throw new Error('net'); }).catch(() => {});
    out.push(L.cardDataDiag(['2'])[0].replace(/\d+s後重試/, 'Ns後重試'));   // 失敗＋退避
    out.push(L.cardDataDiag(['1'], () => false)[0]);   // 已載入、卡包裡有、pool 卻沒有 ⇒ 未併入
    r.A2 = out.join(' ; ');
    // A5：內容形狀不對（200 但是物件）⇒ 失敗 J、進退避；HTTP 500 ⇒ 失敗 H500
    const L5 = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`);
    await L5.loadCardSetMap(async () => ({ ok: true, json: async () => ({ 5: 'SHAPE', 6: 'H5' }) }));
    const shapeRes = await L5.loadSet('SHAPE', async () => ({ ok: true, json: async () => ({ not: 'array' }) })).then(() => 'ok', () => 'fail');
    await L5.loadSet('H5', async () => ({ ok: false, status: 500, json: async () => [] })).catch(() => {});
    r.A5 = shapeRes + '|' + L5.cardDataDiag(['5', '6']).map((x) => x.replace(/\d+s後重試/, 'Ns後重試')).join(';');
  } else { r.A2 = 'MISSING'; r.A5 = 'MISSING'; }
  if (false) {
  }
  // A3
  const pg = normEol(pgRaw);
  const eps = (() => { const a = pg.indexOf('async function ensurePoolForStateIds('); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)); })();
  const pdt = (() => { const a = pg.indexOf('function poolDiagText('); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)); })();
  r.A3 = /const ids = collectStateCardIds\(state\);/.test(eps) && !/pushInst/.test(eps)
    && /collectStateCardIds\(state\)\.filter\(\(id\) => !pool\.has\(id\)\)/.test(pdt) && /cardDataDiag\(/.test(pdt) && /'卡池 ' \+ pool\.size/.test(pdt) && /'v' \+ VERSION/.test(pdt)
    && (pg.match(/try \{ (?:alert|void uiAlert)\('[^\n]*\\n\\n'? \+ poolDiagText\(game, err, \(action as \{ type\?: string \}\)\?\.type\)\); \} catch \{ \/\* ignore \*\/ \}/g) || []).length === 2
    && /parts\.push\(isTournament \? \(isSpectator \? '錦標賽觀戰' : '錦標賽'\) : mode === 'online'/.test(pdt)
    && /\/Card not found in pool: \(\\S\+\)\/\.exec\(m\)/.test(pdt)
    && /if \(named && !miss\.includes\(named\) && !pool\.has\(named\)\) miss\.unshift\(named\);/.test(pdt)
    && /<small class="pool-stale-diag">\{poolDiagText\(game\)\}<\/small>/.test(pg);
  // A4：實跑 ensurePoolForStateIds 的重試排程
  r.A4 = await runRetry(pg, srcRoot);
  return r;
}
async function runRetry(pg, srcRoot) {
  const fnOf = (head) => { const a = pg.indexOf(head); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)) + '\n  }\n'; };
  const s1 = fnOf('async function ensurePoolForStateIds('), s2 = fnOf('async function ensurePoolForDeckEntries(');
  const cip = (/function _cardInPool\(id: string\): boolean \{[^\n]*\}/.exec(pg) || [''])[0];
  if (!s1 || !s2 || !cip) return 'MISSING';
  const { transformSync } = await import('esbuild');
  let js, col = 'function collectStateCardIds(){return [];}';
  try { js = transformSync(s1 + s2 + cip, { loader: 'ts', target: 'node20' }).code; } catch (e) { return 'transform'; }
  try { col = transformSync(readFileSync(join(srcRoot, 'src/lib/cards/state-card-ids.ts'), 'utf8').replace(/export /g, ''), { loader: 'ts', target: 'node20' }).code; } catch { /* BASE */ }
  const mk = new Function('env', `let pool = env.pool, poolUnknownCardIds = [], _poolStateRetryTimer = null, game = env.game;
    ${col}
    const loadDeckSets = env.loadDeckSets, loadAllSets = async () => [], loadAllSetsSettled = env.loadAllSetsSettled, migrateCardId = (x) => x, cardDataRetryAfterMs = env.retry;
    const setTimeout = env.setTimeout; const console = { error() {} };
    ${js}
    return { ensurePoolForStateIds, timer: () => _poolStateRetryTimer };`);
  const st = { players: [{ active: { cardId: 'n1' }, bench: [], hand: [], deck: [], discard: [], prizes: [] }, null] };
  const out = [];
  // ① 下載失敗 ⇒ 排一個計時器，延遲 = 退避 + 300；計時器觸發後再補載一次
  const timers = []; let calls = 0;
  const env = { pool: new Map(), game: st, retry: () => 5000, setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    loadDeckSets: async () => { calls++; return { cards: [], missingIds: [], failedSets: ['M7'], failedIds: ['n1'] }; }, loadAllSetsSettled: async () => [] };
  const h = mk(env);
  await h.ensurePoolForStateIds(st);
  await h.ensurePoolForStateIds(st);   // 第二次：已經有計時器 ⇒ 不再排
  out.push(timers.length + ':' + (timers[0]?.ms ?? '-'));
  const c0 = calls; timers[0]?.fn(); await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r));
  out.push(calls > c0 ? 'retried' : 'no-retry');
  // ② 資料過舊（沒有下載失敗）⇒ 不排
  const t2 = [];
  const h2 = mk({ pool: new Map(), game: st, retry: () => 0, setTimeout: (fn, ms) => { t2.push(ms); return 1; },
    loadDeckSets: async () => ({ cards: [], missingIds: ['n1'], failedSets: [], failedIds: [] }), loadAllSetsSettled: async () => [] });
  await h2.ensurePoolForStateIds(st);
  out.push('stale:' + t2.length);
  // ③ 失敗卻沒有退避紀錄（retry 回 0）⇒ 至少等 5 秒（不可以每 300ms 空轉）
  const t3 = [];
  const h3 = mk({ pool: new Map(), game: st, retry: () => 0, setTimeout: (fn, ms) => { t3.push(ms); return 1; },
    loadDeckSets: async () => ({ cards: [], missingIds: [], failedSets: ['M7'], failedIds: ['n1'] }), loadAllSetsSettled: async () => [] });
  await h3.ensurePoolForStateIds(st);
  out.push('floor:' + t3[0]);
  return out.join(',');
}
const LABEL = {
  A1: '★★★ A1 collectStateCardIds 收齊盤面卡號、不收隱藏佔位',
  A2: '★★★ A2 cardDataDiag 各種載入狀態都說得出來',
  A3: '★★★ A3 對戰頁：補載用同一份收集；兩種錯誤訊息（附動作類型）與橫幅都附診斷碼；錦標賽先判；錯誤點名的卡號也查',
  A4: '★★★ A4 卡包下載失敗後自己排一次補載（只排一個、等退避）；資料過舊不排',
  A5: '★★ A5 失敗記原因；內容形狀不對也算失敗並退避',
};
const EXP_A1 = 'a,b,d,e1,h,p,pre,stad,stad2,t1,t2,x|0';
const EXP_A2 = '1(對照表:未載入) ; 9(對照表沒有/idx:未載入) ; 1(GOOD:未載入) ; 1(GOOD:已載入) ; 3(GOOD:已載入/卡包裡沒有(n1)) ; 2(BAD:失敗1次N/Ns後重試) ; 1(GOOD:已載入/未併入)';
const EXP_A5 = 'fail|5(SHAPE:失敗1次J/Ns後重試);6(H5:失敗1次H500/Ns後重試)';
const J = (r) => ({ A1: r.A1 === EXP_A1, A2: r.A2 === EXP_A2, A3: r.A3 === true, A4: r.A4 === '1:5300,retried,stale:0,floor:5000', A5: r.A5 === EXP_A5 });
const H = await judge(ROOT, readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')), HJ = J(H);
for (const k of Object.keys(LABEL)) ok(LABEL[k], HJ[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6680-pool-diag-code\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6680b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await judge(tmp, readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), BJ = J(B), reds = [];
    for (const k of Object.keys(LABEL)) { ok(`★★★[H] v6.679：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6680 H', '需要 v6.679 commit');
console.log(`\n=== v6.680 診斷碼：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
