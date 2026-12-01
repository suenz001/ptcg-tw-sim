// v6.682 守衛：卡包資料下載時驗證內容雜湊（玩家回報 v6.681 診斷碼「缺 20220(M-P-J:已載入/卡包裡沒有(n152))」）
//   成因：網址 ?v= 是內容雜湊，但部署途中抓到的舊內容被當成新網址的內容，永久存在 service worker 卡包快取（或 CDN 邊緣）。
// 【A】
//   A1 實跑 fetchCardData：內容相符 ⇒ 一次請求、原樣；不符 ⇒ 繞過快取（cache:'no-store'＋網址加 r）重抓一次，相符就用新的；
//      同一網址 10 分鐘內只重抓一次（審查 P2-1：內容一直不符時不可以每分鐘打原點）；重抓網路失敗只標舊資料（審查 P3-3）；
//      重抓仍不符 ⇒ 回第一份並標成舊資料（X-PTCG-Stale＋X-PTCG-Verify: bad）；沒有雜湊／service worker 退回的舊資料 ⇒ 不驗證、不多抓；
//      呼叫端逾時中止 ⇒ 照樣丟出
//   A2 實跑 pool.ts loadDeckSets（注入雜湊表）：卡包內容不符、重抓拿到對的 ⇒ 找得到卡、算新資料；重抓仍不符 ⇒ 算失敗（failedIds），診斷碼為 V
//   A3 實跑 service worker 卡包分支：網址帶 r ⇒ 不讀快取、抓到的存回原本網址（蓋掉錯的那份）、不留 r 網址；一般網址照舊快取優先
//   A4 卡池與卡牌資料庫頁的卡包下載一律走 fetchCardData（不再直接 fetch(cardDataUrl(…))）
//   A5 雜湊算法與建置時（vite.config.js cardDataHashes）一致：實際卡包檔算出來相同
// 【H】HEAD-FAIL：BASE（v6.681）A1～A4 紅
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build, transformSync } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'd0e69876';   // v6.681（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };
const h10 = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

async function bundle(srcRoot, code, define = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6682-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";export const browser=false;');
  writeFileSync(E, code(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent', define,
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S, '$app/environment': S }, nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}
const mkRes = (body, headers = {}) => new Response(body, { status: 200, headers });

async function runA1(srcRoot) {
  const D = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/data-url';`);
  if (!D || typeof D.fetchCardData !== 'function') return 'MISSING';
  const GOOD = '[{"id":"x"}]', BAD = '[]';
  // 每個情境用不同的檔名（重抓節流以網址為單位，不可以互相影響）
  const hashes = Object.fromEntries('abcdefghi'.split('').map((k) => ['cards/' + k + '.json', h10(GOOD)]));
  const out = [];
  const run = async (seq, opts = {}) => {
    const calls = [];
    const f = async (u, init) => { calls.push({ u: String(u), cache: init?.cache }); const s = seq[Math.min(calls.length, seq.length) - 1]; return typeof s === 'function' ? s(init) : mkRes(s, opts.headers); };
    const r = await D.fetchCardData('', 'cards/' + opts.k + '.json', f, opts.init, opts.hashes === undefined ? hashes : opts.hashes);
    return { r, calls, body: await r.text() };
  };
  { const x = await run([GOOD], { k: 'a' }); out.push(`a:${x.calls.length}/${x.body === GOOD}/${x.calls[0].u === '/cards/a.json?v=c' + hashes['cards/a.json']}`); }
  { const x = await run([BAD, GOOD], { k: 'b' }); out.push(`b:${x.calls.length}/${x.body === GOOD}/${/^\/cards\/b\.json\?v=c[0-9a-f]{10}&r=\d+$/.test(x.calls[1]?.u ?? '')}/${x.calls[1]?.cache}/${x.r.headers.get('X-PTCG-Stale')}`); }
  { const x = await run([BAD, BAD], { k: 'c' }); out.push(`c:${x.calls.length}/${x.body === BAD}/${x.r.headers.get('X-PTCG-Stale')}/${x.r.headers.get('X-PTCG-Verify')}`); }
  { const x = await run([BAD], { k: 'd', hashes: null }); out.push(`d:${x.calls.length}/${x.body === BAD}/${x.r.headers.get('X-PTCG-Verify')}`); }
  { const x = await run([BAD], { k: 'e', headers: { 'X-PTCG-Stale': '1' } }); out.push(`e:${x.calls.length}/${x.body === BAD}/${x.r.headers.get('X-PTCG-Verify')}`); }
  { // 重抓途中呼叫端逾時中止 ⇒ 丟出（不可以吞掉變成「舊資料」）
    const ctl = new AbortController();
    let threw = false;
    try { await run([BAD, () => { ctl.abort(); throw new DOMException('aborted', 'AbortError'); }], { k: 'f', init: { signal: ctl.signal } }); } catch { threw = true; }
    out.push(`f:${threw}`);
  }
  { // 審查 P2-1 節流：同一網址連續兩次內容不符 ⇒ 第二次不再繞過快取重抓（只 1 個請求），直接當舊資料
    await run([BAD, BAD], { k: 'g' });
    const x = await run([BAD, GOOD], { k: 'g' });
    // 過了 10 分鐘 ⇒ 又可以重抓
    const real = Date.now; Date.now = () => real() + 11 * 60 * 1000;
    let y; try { y = await run([BAD, GOOD], { k: 'g' }); } finally { Date.now = real; }
    out.push(`g:${x.calls.length}/${x.r.headers.get('X-PTCG-Verify')}/${y.calls.length}/${y.body === GOOD}`);
  }
  { // 審查 P3-3：重抓本身網路失敗 ⇒ 只標舊資料，不標「內容不符」
    const x = await run([BAD, () => { throw new TypeError('Failed to fetch'); }], { k: 'h' });
    out.push(`h:${x.calls.length}/${x.r.headers.get('X-PTCG-Stale')}/${x.r.headers.get('X-PTCG-Verify')}`);
    // 複審 P3-1：網路失敗不鎖 10 分鐘——30 秒後還不重抓、61 秒後可以再重抓
    const real = Date.now; let y, z;
    try { Date.now = () => real() + 30 * 1000; y = await run([BAD, GOOD], { k: 'h' }); Date.now = () => real() + 61 * 1000; z = await run([BAD, GOOD], { k: 'h' }); } finally { Date.now = real; }
    out.push(`i:${y.calls.length}/${z.calls.length}/${z.body === GOOD}`);
  }
  return out.join(' ');
}

async function runA2(srcRoot) {
  const GOOD = '[{"id":"x","name":"x"}]', BAD = '[]';
  const MAP = '{"x":"A"}';
  const define = { __CARD_DATA_HASHES__: JSON.stringify({ 'cards/A.json': h10(GOOD), 'card-set-map.json': h10(MAP) }) };
  const out = [];
  for (const bustGood of [true, false]) {
    const L = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`, define);
    if (!L) return 'MISSING';
    let aCalls = 0;
    const f = async (u) => {
      const url = String(u);
      if (url.includes('card-set-map')) return mkRes(MAP);
      aCalls++;
      return mkRes(aCalls === 1 ? BAD : (bustGood ? GOOD : BAD));
    };
    const r = await L.loadDeckSets(['x'], f);
    const diag = typeof L.cardDataDiag === 'function' ? String(L.cardDataDiag(['x'])) : '';
    out.push(`${bustGood ? 'heal' : 'bad'}:${r.cards.map((c) => c.id).join('')}/${r.failedIds.join('')}/${r.missingIds.join('')}/${aCalls}/${/V/.test(diag)}`);
  }
  return out.join(' ');
}

async function runA3(swRaw, policySrcRoot) {
  const sw = normEol(swRaw);
  const a = sw.indexOf('// >>> v6509-card-data-cache'), b = sw.indexOf('// <<< v6509-card-data-cache');
  if (a < 0 || b < 0) return 'MISSING';
  let js; try { js = transformSync(sw.slice(a, b), { loader: 'ts', target: 'node20' }).code; } catch { return 'transform'; }
  const P = await bundle(policySrcRoot, (p) => `export * from '${p}/src/lib/sw-policy';`);
  if (!P) return 'MISSING';
  const store = new Map();
  const keyOf = (k) => (typeof k === 'string' ? k : k.url);
  const dc = { match: async (k) => store.get(keyOf(k)), put: async (k, v) => { store.set(keyOf(k), v); }, keys: async () => [...store.keys()].map((url) => ({ url })), delete: async (k) => store.delete(keyOf(k)) };
  const caches = { open: async () => dc };
  const NORMAL = 'https://x.test/cards/A.json?v=c1234567890';
  store.set(NORMAL, mkRes('POISON'));
  let netCalls = 0;
  const fetchFn = async () => { netCalls++; return mkRes('GOOD'); };
  const fire = async (href) => {
    let p = null;
    const event = { request: { url: href }, respondWith: (x) => { p = x; } };
    const run = new Function('event', 'url', 'caches', 'fetch', 'CARD_DATA_CACHE', 'cardDataCacheKey', 'isCardDataPath', 'staleCardDataUrls', js);
    run(event, new URL(href), caches, fetchFn, 'c', P.cardDataCacheKey ?? ((x) => x), P.isCardDataPath, P.staleCardDataUrls);
    return p ? await (await p).text() : 'NO-RESPOND';
  };
  const first = await fire(NORMAL);   // 一般網址：快取優先（就算內容錯也照回；由頁面驗證）
  const n1 = netCalls;
  const bust = await fire(NORMAL + '&r=99');
  const after = store.get(NORMAL) ? await store.get(NORMAL).clone().text() : 'NONE';
  const leftBust = [...store.keys()].some((k) => k.includes('r=99'));
  return `normal:${first}/${n1},bust:${bust}/${netCalls},stored:${after},bustKey:${leftBust}`;
}

function judgeA4(pool, cardsPage) {
  return !/cardDataUrl\(/.test(pool) && /fetchCardData\(base, rel, fetchFn, /.test(pool)
    && !/cardDataUrl\(/.test(cardsPage) && (cardsPage.match(/fetchCardData\(base, /g) || []).length === 5;
}

async function judge(srcRoot, get) {
  const r = {};
  // 每一項各自誠實翻紅（Rule 41：不可以一條丟錯就整支停掉）
  const safe = async (fn) => { try { return await fn(); } catch (e) { return 'THROW:' + (e?.message ?? e); } };
  r.A1 = await safe(() => runA1(srcRoot));
  r.A2 = await safe(() => runA2(srcRoot));
  r.A3 = await safe(() => runA3(get('src/service-worker.ts'), srcRoot));
  r.A4 = judgeA4(normEol(get('src/lib/cards/pool.ts')), normEol(get('src/routes/cards/+page.ts')));
  return r;
}
const LABEL = {
  A1: '★★★ A1 fetchCardData：相符一次請求；不符繞過快取重抓（同網址 10 分鐘最多一次）；仍不符標成舊資料；無雜湊／SW 舊資料不多抓；中止照丟；重抓網路失敗不標內容不符',
  A2: '★★★ A2 卡池：卡包內容不符、重抓對的 ⇒ 找得到卡；仍不符 ⇒ 算失敗、診斷碼 V',
  A3: '★★★ A3 service worker：帶 r 不讀快取、存回原網址蓋掉錯的、不留 r 網址；一般網址快取優先不變',
  A4: '★★ A4 卡池與卡牌資料庫頁一律走 fetchCardData',
};
const J = (r) => ({
  A1: r.A1 === 'a:1/true/true b:2/true/true/no-store/null c:2/true/1/bad d:1/true/null e:1/true/null f:true g:1/bad/2/true h:2/1/null i:1/2/true',
  A2: r.A2 === 'heal:x///2/false bad:/x//2/true',
  A3: r.A3 === 'normal:POISON/0,bust:GOOD/1,stored:GOOD,bustKey:false',
  A4: r.A4 === true,
});
const H = await judge(ROOT, (f) => readFileSync(join(ROOT, f), 'utf8')), HJ = J(H);
for (const k of Object.keys(LABEL)) ok(LABEL[k], HJ[k], JSON.stringify(H[k]));
{
  // A5 雜湊算法一致：拿實際卡包檔，建置端（vite.config.js）與前端（cardDataSha1Hex10）算出來要相同
  const D = await bundle(ROOT, (p) => `export * from '${p}/src/lib/cards/data-url';`);
  let same = false, n = 0;
  try {
    const { cardDataHashes } = await import(pathToFileURL(join(ROOT, 'vite.config.js')).href);
    const map = cardDataHashes(ROOT);
    same = true;
    for (const rel of ['cards/M-P-J.json', 'cards/index.json', 'card-set-map.json']) {
      const buf = readFileSync(join(ROOT, 'static', rel));
      const got = await D.cardDataSha1Hex10(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
      n++; if (!map[rel] || got !== map[rel]) same = false;
    }
  } catch (e) { same = String(e); }
  ok('★★ A5 前端驗證與建置時的雜湊算法一致（實際卡包檔 3 個）', same === true && n === 3, String(same));
}
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6682-card-data-verify\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6682b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await judge(tmp, (f) => readBaseBlob(ROOT, BASE_SHA, f).out), BJ = J(B), reds = [];
    for (const k of Object.keys(LABEL)) { ok(`★★★[H] v6.681：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6682 H', '需要 v6.681 commit');
console.log(`\n=== v6.682 卡包內容雜湊驗證：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
