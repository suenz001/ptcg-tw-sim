// v6.679 守衛：對手用了這個網頁還不認得的卡（卡片資料比對手舊）⇒ 提示「更新網站」
// 站長 2026-12-01 玩家回報（截圖）：對手的戰鬥寶可夢顯示「?」、HP 0/0，按招式跳出「這個動作發生錯誤，已略過」，不能攻擊。
//   v6.677 修掉了「卡包下載失敗後永遠不重抓」；但如果玩家開著的網頁比對手舊（對手用了新卡包），
//   這個網頁的卡片資料裡根本沒有那張卡，重抓也救不回來 ⇒ 要請玩家更新網站（連線對戰重新整理後會接回對局）。
// 【A】
//   A1 實跑 ensurePoolForStateIds：全部卡包載完仍找不到 ⇒ 列入 poolUnknownCardIds；
//      卡包下載失敗或還在退避中 ⇒ 不列（交給重抓）；之後找得到 ⇒ 清掉
//   A2 對戰畫面上方有「更新網站」橫幅（呼叫 hardRefreshNow），回放時不顯示
//   A3 動作出錯時：有不認得的卡 ⇒ 改請玩家更新網站；否則維持原訊息並馬上再補載一次
//   A4 換局／離開對戰就清掉；橫幅可收合、對戰結束不顯示、在選擇視窗之下；「更新網站」有 5 秒解鎖、休閒線上更新後落在線上大廳
//   A5 v6477 淺色的兩條手調規則（復盤清單列、參賽紀錄 hover）還在（審查 P1：重產產生器輸出時不可以蓋掉手調段）
// 【H】HEAD-FAIL：BASE（v6.678）A1～A4 紅；A5 正對照綠
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const ROOT_FOR_LIB = ROOT;
const BASE_SHA = '30b303be';   // v6.678（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 300) : '')); } };
const fnOf = (pg, head) => { const a = pg.indexOf(head); return a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a)) + '\n  }\n'; };

async function runA1(pg) {
  const s1 = fnOf(pg, 'async function ensurePoolForStateIds(');
  const s2 = fnOf(pg, 'async function ensurePoolForDeckEntries(');
  const cip = (/function _cardInPool\(id: string\): boolean \{[^\n]*\}/.exec(pg) || [''])[0];
  if (!s1 || !s2 || !cip) return 'MISSING';
  let js;
  try { js = transformSync(s1 + s2 + cip, { loader: 'ts', target: 'node20' }).code; } catch (e) { return 'transform:' + e.message.slice(0, 80); }
  // ⭐v6.680（Rule 40）：ensurePoolForStateIds 改呼叫 src/lib/cards/state-card-ids.ts ⇒ 用真的那支（不是替身）
  let collectSrc = 'function collectStateCardIds() { return []; }';
  try { collectSrc = transformSync(readFileSync(join(ROOT_FOR_LIB, 'src/lib/cards/state-card-ids.ts'), 'utf8').replace(/export /g, ''), { loader: 'ts', target: 'node20' }).code; } catch { /* BASE 沒有這支：BASE 的函式也不會呼叫它 */ }
  const mk = new Function('env', `let pool = env.pool, poolUnknownCardIds = [], _poolStateRetryTimer = 1, game = null;   /* ⭐v6.680（Rule 40）重試計時器替身：設成非 null ⇒ 不排計時器（本支只驗提示判斷） */
    ${collectSrc}
    const loadDeckSets = env.loadDeckSets, loadAllSets = env.loadAllSets, loadAllSetsSettled = env.loadAllSetsSettled, migrateCardId = (x) => x, cardDataRetryAfterMs = env.retry;
    const console = { error() {} };
    ${js}
    return { ensurePoolForStateIds, get unknown() { return poolUnknownCardIds; }, set pool(v) { pool = v; } };`);
  const card = (id) => ({ id, name: id });
  const st = (ids) => ({ players: [{ active: { cardId: ids[0] }, bench: ids.slice(1).map((cardId) => ({ cardId })), hand: [], deck: [], discard: [], prizes: [] }, null] });
  const out = [];
  // ① 資料過舊：對照表沒有 zz、全載也沒有 ⇒ 列入
  const h1 = mk({ pool: new Map([['a', card('a')]]), loadDeckSets: async () => ({ cards: [], missingIds: ['zz'], failedSets: [], failedIds: [] }), loadAllSetsSettled: async () => [card('a')], loadAllSets: async () => [], retry: () => 0 });
  await h1.ensurePoolForStateIds(st(['zz', 'a'])); out.push(h1.unknown.join(''));
  // ② 卡包下載失敗（退避已過也一樣）⇒ 不列（只靠 failedSets 判斷，retry 給 0）
  const h2 = mk({ pool: new Map(), loadDeckSets: async () => ({ cards: [], missingIds: [], failedSets: ['M7'], failedIds: ['n1'] }), loadAllSetsSettled: async () => [], loadAllSets: async () => [], retry: () => 0 });
  await h2.ensurePoolForStateIds(st(['n1'])); out.push(h2.unknown.length);
  // ②b 對照表就下載失敗（補載回 null）⇒ 不列
  const h2b = mk({ pool: new Map(), loadDeckSets: async () => { throw new Error('net'); }, loadAllSetsSettled: async () => { throw new Error('net'); }, loadAllSets: async () => [], retry: () => 0 });
  await h2b.ensurePoolForStateIds(st(['n1'])); out.push(h2b.unknown.length);
  // ③ 沒有失敗紀錄但還在退避中（例如對照表失敗）⇒ 不列
  const h3 = mk({ pool: new Map(), loadDeckSets: async () => ({ cards: [], missingIds: ['zz'], failedSets: [], failedIds: [] }), loadAllSetsSettled: async () => [], loadAllSets: async () => [], retry: () => 3000 });
  await h3.ensurePoolForStateIds(st(['zz'])); out.push(h3.unknown.length);
  // ④ 之後找得到（例如更新後）⇒ 清掉
  h1.pool = new Map([['a', card('a')], ['zz', card('zz')]]);
  await h1.ensurePoolForStateIds(st(['zz', 'a'])); out.push(h1.unknown.length);
  return out.join(',');
}

async function judge(pgRaw) {
  const pg = normEol(pgRaw);
  const r = {};
  r.A1 = await runA1(pg);
  r.A2 = /\{#if game && !isTReplay && game\.phase !== 'game-over' && poolUnknownCardIds\.length > 0\}[\s\S]{0,300}?<div class="pool-stale-banner" role="alert">[\s\S]{0,500}?onclick=\{poolStaleUpdateNow\}/.test(pg)
    && /async function poolStaleUpdateNow\(\) \{[\s\S]{0,900}?await hardRefreshNow\(\);/.test(pg);
  const d = fnOf(pg, 'async function dispatch(');
  r.A3 = /if \(poolUnknownCardIds\.length > 0\) \{\s*poolStaleCollapsed = false;\s*try \{ (?:alert|void uiAlert)\('這場有網頁還不認得的卡/.test(d)
    // ⭐v6.680（Rule 40）：訊息後面多接診斷碼（+ '\n\n' + poolDiagText(game, err)）；意圖（原訊息＋馬上再補載）不變
    && /\} else \{\s*try \{ (?:alert|void uiAlert)\('這個動作發生錯誤，已略過。[^']*'(?: \+ poolDiagText\(game, err(?:, \(action as \{ type\?: string \}\)\?\.type)?\))?\); \} catch \{ \/\* ignore \*\/ \}\s*void ensurePoolForStateIds\(game\);/.test(d);
  // ⭐v6.680（Rule 40）：換局時多清一個重試計時器 ⇒ 區塊改成多行；意圖（換局清掉提示與收合）不變
  r.A4 = /if \(gid !== _poolStaleGameId\) \{\s*_poolStaleGameId = gid; poolUnknownCardIds = \[\]; poolStaleCollapsed = false;/.test(pg)
    && /\{#if game && !isTReplay && game\.phase !== 'game-over' && poolUnknownCardIds\.length > 0\}\s*\{#if poolStaleCollapsed\}/.test(pg)
    && /setTimeout\(\(\) => \{ poolStaleUpdating = false; \}, 5000\);\s*try \{ await hardRefreshNow\(\); \}/.test(pg)
    && /if \(mode === 'online' && !isTournament\) \{ const u = new URL\(location\.href\); u\.searchParams\.set\('mode', 'online'\);/.test(pg)
    && /\.pool-stale-banner\{[^}]*z-index:95;/.test(pg);
  r.A5 = pg.includes(":global(html[data-theme='light']:not([data-battle-view])) .replay-list li { background: var(--ui-bg-elev); }")
    && pg.includes(":global(html[data-theme='light']:not([data-battle-view])) .tourn-pf-evrow.tourn-pf-evrow-go:hover { background: #dfe8df; }");
  return r;
}
const LABEL = {
  A1: '★★★ A1 卡片資料比對手舊 ⇒ 列入「不認得的卡」；下載失敗／退避中不列；找得到就清掉',
  A2: '★★★ A2 對戰畫面上方有「更新網站」橫幅（回放時不顯示）',
  A3: '★★ A3 動作出錯時依情況改請玩家更新網站，或馬上再補載一次',
  A4: '★★★ A4 換局清掉、可收合、結束不顯示、5 秒解鎖、休閒線上落在線上大廳、在選擇視窗之下',
  A5: '★★ A5 淺色手調規則（復盤清單列、參賽紀錄 hover）還在（正對照）',
};
const J = (r) => ({ A1: r.A1 === 'zz,0,0,0,0', A2: r.A2 === true, A3: r.A3 === true, A4: r.A4 === true, A5: r.A5 === true });
const POSITIVE = ['A5'];
const H = await judge(readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')), HJ = J(H);
for (const k of Object.keys(LABEL)) ok(LABEL[k], HJ[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6679-pool-stale-client\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const B = await judge(readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), BJ = J(B), reds = [];
  for (const k of Object.keys(LABEL)) {
    if (POSITIVE.includes(k)) ok(`★[H 正對照] v6.678：${k} 綠`, BJ[k] === true);
    else { ok(`★★★[H] v6.678：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
  }
  console.log('  （BASE 紅：' + reds.join(' ') + '）');
} else shallowSkip('v6679 H', '需要 v6.678 commit');
console.log(`\n=== v6.679 卡片資料過舊提示：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
