#!/usr/bin/env node
// v6.676 守衛：v6.673～v6.675 審查留下的項目一次收尾（站長 2026-11-29「請你繼續把還沒處理好的東西都處理好」）
//
// 【A】推播登記：瀏覽器推播服務呼叫（getSubscription／unsubscribe／subscribe）各 15 秒上限（v6.674 複審 P3-b）
//   A1 withPushTimeout：慢的 ⇒ 丟出「<步驟> timeout」；快的 ⇒ 原值；拒絕 ⇒ 原錯誤
//   A2 subscribePush 三個推播服務呼叫都包上 withPushTimeout
// 【B】自動配對請求 15 秒上限（v6.675 審查 P3-4）：post() 用 AbortController、keepalive 的離開通知不加、計時器一定清掉
// 【C】通知
//   C1 勾選框：開關記著開但權限不是 granted ⇒ 不顯示成已勾（v6.674 複審 P3-1，個人資料分頁與設定視窗兩處）
//   C2 大廳提醒：封鎖／不支援／登記失敗要等診斷讀回來（不支援的瀏覽器不閃「被封鎖」，v6.674 複審 P3-2）；off／ios 不用等
// 【D】自動配對收尾（v6.675 複審）
//   D1 已離開之後，自動準備失敗、套牌失敗的訊息不留在大廳
//   D2 客人進房後座位被搶走 ⇒ 也通知伺服器取消（cmStop(false, true)）
// 【E】對戰畫面錯誤保護（v6.675 審查 P2-2）：整個對戰畫面（battle-root）包在 svelte:boundary 裡，
//   出錯 ⇒ 顯示錯誤、重新整理鈕、（一般連線對戰）離開對戰鈕；記錄到主控台與 sessionStorage，不打請求
// 【F】電腦對手：吉憲的熱血唯一能選的是自己的戰鬥寶可夢 ⇒ 不打（v6.673 審查 P3-3）；有備戰【水】候選 ⇒ 照打
//   B2（審查 P2-1／P3-1）實跑 post()：取登入憑證不回 ⇒ 有上限、回 casual-match-auth；請求不回 ⇒ network；
//     讀回應讀到一半被中止 ⇒ network（不是 unsupported）；keepalive 不帶 signal；正常回應照回
// 【I】審查 P2-2／P3-2／P3-3／P3-4
//   I1 failed 畫面有「再試一次」（呼叫 reset）、本機對戰有「回到選單」；onerror 裡不呼叫 reset
//   I2 兩個勾選框 onchange 後把畫面拉回實際狀態
//   I3 回到前景時重讀通知權限（只讀本機）
//   I4 battleCrashText 自己不會再丟錯（String(stack)、整段 try）
// 【H】HEAD-FAIL：BASE（v6.675）A1 A2 B B2 C1 C2 D1 D2 E I1～I4 F1 F2 紅；F3 正對照綠
import { readFileSync, readdirSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';
import { stripCommentsBlankChecked } from './lib/strip-comments.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '3ae0a953';   // v6.675（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };
const MISSING = '__MISSING__';
const nl = (t) => String(t).replace(/\r\n/g, '\n');

async function bundle(srcRoot, entryCode) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6676-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";');
  writeFileSync(E, entryCode(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S }, logLevel: 'silent', nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}

// ── 卡池（F 用）──
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map(); const all = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) { pool.set(String(c.id), c); all.push(c); }
}
const HIJ = (c) => ['H', 'I', 'J'].includes(c.regulationMark);
const byName = (n) => String(all.find((c) => c.name === n && (c.supertype !== 'Pokemon' || HIJ(c)))?.id);
const HOT = byName('吉憲的熱血'), SQUIRTLE = byName('傑尼龜');
const PLAIN = all.filter((c) => HIJ(c) && c.supertype === 'Pokemon' && c.stage === 'Basic' && !(c.abilities || []).length
  && c.pokemonType !== 'Water' && !/ex$/.test(c.name)).sort((a, b) => Number(a.hp) - Number(b.hp))[0];

// 只打包 match-api.ts：登入替身（globalThis.__auth）、API 網址、加速過的計時器
async function bundleMatchApi(srcRoot) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6676m-'));
  const E = join(tmp, 'e.ts'), O = join(tmp, 'o.mjs');
  writeFileSync(E, `export * from '${srcRoot.replace(/\\/g, '/')}/src/lib/casual-match/match-api';`);
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent',
      define: { 'import.meta.env': JSON.stringify({ VITE_ORACLE_API_URL: 'https://api.test' }) },
      plugins: [{ name: 'fb', setup(b) {
        b.onResolve({ filter: /^\$lib\/firebase$/ }, () => ({ path: 'fb', namespace: 'fb' }));
        b.onResolve({ filter: /^\$lib\// }, (a) => ({ path: join(srcRoot, 'src/lib', a.path.slice(5)) + '.ts' }));
        b.onLoad({ filter: /.*/, namespace: 'fb' }, () => ({ contents: 'export const auth = { get currentUser() { return globalThis.__auth; } };', loader: 'js' }));
      } }] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}
async function runMatchApi(srcRoot) {
  const MA = await bundleMatchApi(srcRoot);
  if (!MA || typeof MA.casualMatchPoll !== 'function') return MISSING;
  const realST = globalThis.setTimeout, realFetch = globalThis.fetch;
  // 15 秒／6 秒的上限 ⇒ 測試裡縮成 5 毫秒（只看「有沒有上限」與逾時後回什麼）；外面再包 400 毫秒判「卡住」
  globalThis.setTimeout = (fn, ms, ...a) => realST(fn, Math.min(ms ?? 0, 5), ...a);
  const hang = (p) => Promise.race([p, new Promise((res) => realST(() => res('HANG'), 400))]);
  const out = {};
  const user = (tok) => ({ isAnonymous: false, getIdToken: () => tok });
  let lastInit = null;
  try {
    globalThis.__auth = user(new Promise(() => {}));
    let fetched = 0;
    globalThis.fetch = async () => { fetched++; throw new Error('不該發請求'); };
    out.tokenHang = await hang(MA.casualMatchPoll()).then((r) => r === 'HANG' ? r : r.code);
    out.tokenNoFetch = fetched === 0;   // 憑證逾時 ⇒ 不可以拿假憑證去發請求
    globalThis.__auth = user(Promise.resolve('tok'));
    globalThis.fetch = (u, init) => { lastInit = init; return new Promise((_, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))); };
    out.fetchHang = await hang(MA.casualMatchPoll()).then((r) => r === 'HANG' ? r : r.code);
    globalThis.fetch = async (u, init) => ({ ok: true, status: 200, json: () => new Promise((_, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))) });
    out.bodyHang = await hang(MA.casualMatchPoll()).then((r) => r === 'HANG' ? r : r.code);
    globalThis.fetch = async (u, init) => { lastInit = init; return { ok: true, status: 200, json: async () => ({ casualMatchApi: 1, state: 'idle', waitingCount: 0 }) }; };
    out.okRes = await hang(MA.casualMatchPoll()).then((r) => r === 'HANG' ? r : (r.ok ? r.view.state : r.code));
    out.okSignal = !!lastInit?.signal;
    await hang(MA.casualMatchLeave({ keepalive: true }));
    out.keepaliveNoSignal = lastInit?.keepalive === true && !lastInit?.signal;
  } finally { globalThis.setTimeout = realST; globalThis.fetch = realFetch; delete globalThis.__auth; }
  return out;
}

async function runAll(srcRoot, pageRaw) {
  const r = {};
  const page = stripCommentsBlankChecked(nl(pageRaw), 'svelte');
  // A
  const N = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/notify';`);
  if (N && typeof N.withPushTimeout === 'function') {
    const slow = await N.withPushTimeout(new Promise(() => {}), 'subscribe', 30).then(() => 'resolved', (e) => e.message);
    const fast = await N.withPushTimeout(Promise.resolve(7), 'x', 1000);
    const rej = await N.withPushTimeout(Promise.reject(new Error('boom')), 'x', 1000).then(() => 'resolved', (e) => e.message);
    r.A1 = { slow, fast, rej, ms: N.PUSH_STEP_TIMEOUT_MS };
  } else r.A1 = MISSING;
  const notifySrc = stripCommentsBlankChecked(normEol(readFileSync(join(srcRoot, 'src/lib/notify.ts'), 'utf8')), 'ts');
  const subFn = (() => { const a = notifySrc.indexOf('export async function subscribePush'); return a < 0 ? '' : notifySrc.slice(a, notifySrc.indexOf('\n}\n', a)); })();
  r.A2 = { getSub: /withPushTimeout\(reg\.pushManager\.getSubscription\(\), 'getSubscription'\)/.test(subFn),
    unsub: /withPushTimeout\(sub\.unsubscribe\(\), 'unsubscribe'\)/.test(subFn),
    sub: /withPushTimeout\(reg\.pushManager\.subscribe\(\{/.test(subFn),
    bare: /await reg\.pushManager\.(getSubscription|subscribe)\(/.test(subFn),
    diag: (() => { const a = notifySrc.indexOf('export async function getNotifyDiagnostics'); const f = a < 0 ? '' : notifySrc.slice(a, notifySrc.indexOf('\n}\n', a)); return /withPushTimeout\(reg\.pushManager\.getSubscription\(\), 'getSubscription', 5000\)/.test(f) && !/await reg\.pushManager\.getSubscription\(/.test(f); })() };
  // B
  const ma = stripCommentsBlankChecked(normEol(readFileSync(join(srcRoot, 'src/lib/casual-match/match-api.ts'), 'utf8')), 'ts');
  r.B = { ms: /export const CASUAL_MATCH_FETCH_TIMEOUT_MS = 15000;/.test(ma),
    tms: /export const CASUAL_MATCH_TOKEN_TIMEOUT_MS = 6000;/.test(ma),
    // Rule 40（v6.700）：常數改經 _lim() 套用（呼叫端給更短的 timeoutMs 時取較短者）；沒給 timeoutMs 時 _lim 原值返回 ⇒ 仍是這兩個常數
    useMs: /setTimeout\(\(\) => ctl\.abort\(\), (?:CASUAL_MATCH_FETCH_TIMEOUT_MS|_lim\(CASUAL_MATCH_FETCH_TIMEOUT_MS\))\)/.test(ma)
      && (!/_lim\(/.test(ma) || /const _lim = \(ms: number\) => \(typeof opts\.timeoutMs === 'number' && opts\.timeoutMs > 0 \? [^:]+ : ms\);/.test(ma)),
    useTms: /setTimeout\(\(\) => res\(TOKEN_TIMEOUT\), (?:CASUAL_MATCH_TOKEN_TIMEOUT_MS|_lim\(CASUAL_MATCH_TOKEN_TIMEOUT_MS\))\)/.test(ma),
    ctl: /const ctl = !opts\.keepalive && typeof AbortController !== 'undefined' \? new AbortController\(\) : null;/.test(ma),
    sig: /\.\.\.\(ctl \? \{ signal: ctl\.signal \} : \{\}\)/.test(ma),
    clear: /\} finally \{ if \(timer\) clearTimeout\(timer\);[^\n]* \}/.test(ma) };
  r.B2 = await runMatchApi(srcRoot);
  // C
  r.C1 = (page.match(/checked=\{notifyEnabled && notifyPerm === 'granted'\}/g) || []).length === 2 && !/checked=\{notifyEnabled\}/.test(page);
  const m6 = /const tNotifyAlertOn = \$derived\(([\s\S]*?)\);\n/.exec(page);
  if (m6) {
    const f = new Function('tNotifyAlertHidden', 'tHasLiveReg', 'pushSelfTestMsg', 'notifyOverall', '_pushSubTried', 'notifyDiag', 'return (' + m6[1] + ');');
    r.C2 = [f(false, true, null, 'blocked', false, null), f(false, true, null, 'blocked', false, { serverStage: '' }),
      f(false, true, null, 'unsupported', false, null), f(false, true, null, 'off', false, null), f(false, true, null, 'ios', false, null)].join(',');
  } else r.C2 = MISSING;
  // D
  const seat = (() => { const a = page.indexOf('async function cmSeatReady()'); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  r.D1 = { deck: /if \(_stale\(\)\) \{ if \(!ok\) onlineError = ''; return; \}/.test(seat), ready: /setSeatReady\(roomCode, true, readReplayShare\(replayOwner\)\)\.catch\(\(e: any\) => \{ if \(_stale\(\)\) return;/.test(seat) };
  const gj = (() => { const a = page.indexOf('async function cmGuestJoin('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  r.D2 = /'對戰位置被別人佔走了，請重新開始自動配對';\s*cmStop\(false, true(?:, 'fail')?\);/.test(gj) && !/cmStop\(\);/.test(gj);
  // E
  const bOpen = page.indexOf('<svelte:boundary onerror={onBattleRenderError}>');
  const root = page.indexOf('<div class="battle-root"');
  const failed = page.indexOf('{#snippet failed(err, reset)}', root);
  const bClose = page.indexOf('</svelte:boundary>', failed);
  const ifClose = page.indexOf('{/if}', bClose);
  const crash = failed > 0 && bClose > failed ? page.slice(failed, bClose) : '';
  r.E = { wrap: bOpen > 0 && root > bOpen && root - bOpen < 120 && failed > root && bClose > failed && ifClose > bClose && ifClose - bClose < 120,
    reload: crash.includes('onclick={() => location.reload()}'), leave: /\{#if mode === 'online' && onlineStep === 'room' && !isTournament\}<button class="btn-secondary" onclick=\{\(\) => \{ leaveOnlineGame\(\)/.test(crash),
    msg: crash.includes('{battleCrashText(err)}'), log: /function onBattleRenderError\(err: unknown\) \{[\s\S]{0,400}sessionStorage\.setItem\('ptcg\.battleCrash'/.test(page),
    noNet: (() => { const a = page.indexOf('function onBattleRenderError'); return a > 0 && !/tApi\(|fetch\(/.test(page.slice(a, a + 600)); })(),
    one: (page.match(/<svelte:boundary/g) || []).length === 1 };
  // I
  r.I1 = { retry: crash.includes('onclick={() => reset()}'),
    replay: crash.includes("{#if isTReplay}<button class=\"btn-secondary\" onclick={() => tExitReplay()}>離開回放</button>{/if}"),
    menu: /\{#if mode !== 'online' && !isTournament\}<button class="btn-secondary" onclick=\{\(\) => \{ game = null; mode = null; \}\}>回到選單<\/button>\{\/if\}/.test(crash),
    noSyncReset: (() => { const a = page.indexOf('function onBattleRenderError'); return a > 0 && !/reset\(/.test(page.slice(a, page.indexOf('\n  }\n', a))); })() };
  r.I2 = (page.match(/onchange=\{\(e\) => \{ const el = e\.currentTarget; void onNotifyToggle\(el\.checked\)\.finally\(\(\) => \{ el\.checked = notifyEnabled && notifyPerm === 'granted'; \}\); \}\}/g) || []).length === 2;
  r.I3 = /const onVis = \(\) => \{ if \(document\.visibilityState === 'visible'\) notifyPerm = getNotifyPermission\(\); \};\s*document\.addEventListener\('visibilitychange', onVis\);\s*return \(\) => document\.removeEventListener\('visibilitychange', onVis\);/.test(page);
  const bct = (() => { const a = page.indexOf('function battleCrashText('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  r.I4 = /String\(e\?\.stack \?\? ''\)/.test(bct) && /\{\s*try \{[\s\S]*\} catch \{ return '未知錯誤'; \}\s*$/.test(bct);
  // F
  const M = await bundle(srcRoot, (p) => `export { applyAction, createGame } from '${p}/src/lib/game/engine';\nexport * as AI from '${p}/src/lib/game/ai';\nimport '${p}/src/lib/game/effects';`);
  if (M) {
    let n = 0;
    const inst = (cid, x = {}) => ({ iid: 'i' + (++n), cardId: String(cid), damage: 0, energyAttached: [], ...x });
    const mk = (p0) => {
      const s = M.createGame({ name: 'A', entries: [{ cardId: String(PLAIN.id), count: 1 }] }, { name: 'B', entries: [{ cardId: String(PLAIN.id), count: 1 }] }, pool);
      return { ...s, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5, isFirstTurn: false,
        setupDone: [true, true], pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null, activeStadium: null, log: [],
        players: [{ ...s.players[0], hand: [], deck: Array.from({ length: 8 }, () => inst(PLAIN.id)), discard: [], prizes: Array.from({ length: 6 }, () => inst(PLAIN.id)), bench: [], active: null, supporterPlayedThisTurn: false, ...p0 },
          { ...s.players[1], hand: [], deck: Array.from({ length: 8 }, () => inst(PLAIN.id)), discard: [], prizes: Array.from({ length: 6 }, () => inst(PLAIN.id)), bench: [inst(PLAIN.id)], active: inst(PLAIN.id) }] };
    };
    const only = typeof M.AI.aiHotBloodOnlyActive === 'function' ? M.AI.aiHotBloodOnlyActive : () => MISSING;
    const t1 = inst(HOT); const s1 = mk({ hand: [t1], active: inst(SQUIRTLE), bench: [inst(PLAIN.id)] });
    const a1 = M.AI.getAIAction(s1, pool, 0);
    r.F1 = { only: only(s1, 0, t1.iid, pool), playsHot: a1?.type === 'PLAY_TRAINER' && a1.iid === t1.iid };
    const t2 = inst(HOT); const s2 = mk({ hand: [t2], active: inst(SQUIRTLE), bench: [inst(SQUIRTLE)] });
    r.F2 = only(s2, 0, t2.iid, pool);
    const a2 = M.AI.getAIAction(s2, pool, 0);
    r.F3 = { playsHot: a2?.type === 'PLAY_TRAINER' && a2.iid === t2.iid };
  } else { r.F1 = MISSING; r.F2 = MISSING; r.F3 = MISSING; }
  return r;
}

const LABEL = {
  A1: '★★★ A1 withPushTimeout：慢的逾時丟「subscribe timeout」、快的照回、拒絕照丟；上限 15 秒',
  A2: '★★★ A2 subscribePush 三個推播服務呼叫、診斷的 getSubscription 都有上限（沒有裸呼叫）',
  B: '★★★ B 自動配對請求 15 秒、取憑證 6 秒上限（AbortController 用常數，keepalive 不加，計時器一定清）',
  B2: '★★★ B2 實跑 post()：憑證不回（回 network）／請求不回／讀回應被中止都會結束且回對的代碼；keepalive 不帶 signal；正常照回',
  C1: '★★★ C1 勾選框：權限不是 granted 不顯示成已勾（兩處）',
  C2: '★★★ C2 大廳提醒：封鎖／不支援等診斷讀回來才顯示；off／ios 不用等',
  D1: '★★★ D1 已離開後，套牌／自動準備失敗的訊息不留在大廳',
  D2: '★★★ D2 座位被搶走也通知伺服器取消',
  E: '★★★ E 對戰畫面包在 svelte:boundary（錯誤訊息、重新整理、離開對戰、記錄到 sessionStorage、不打請求、只有一個）',
  I1: '★★★ I1 failed 畫面有「再試一次」（reset）、本機「回到選單」、回放「離開回放」；onerror 裡不呼叫 reset',
  I2: '★★★ I2 兩個勾選框 onchange 後拉回實際狀態',
  I3: '★★★ I3 回到前景時重讀通知權限',
  I4: '★★★ I4 battleCrashText 不會再丟錯',
  F1: '★★★ F1 電腦對手：吉憲的熱血只能選自己的戰鬥寶可夢 ⇒ 判準為真、不打',
  F2: '★★ F2 有備戰【水】候選 ⇒ 判準為假',
  F3: '★ F3 正對照：有備戰【水】候選 ⇒ 照打（v6.673 起會選備戰那隻）',
};
const judge = (r) => ({
  A1: r.A1 !== MISSING && r.A1.slow === 'subscribe timeout' && r.A1.fast === 7 && r.A1.rej === 'boom' && r.A1.ms === 15000,
  A2: r.A2.getSub && r.A2.unsub && r.A2.sub && !r.A2.bare && r.A2.diag,
  B: Object.values(r.B).every((v) => v === true),
  B2: r.B2 !== MISSING && r.B2.tokenHang === 'network' && r.B2.tokenNoFetch === true && r.B2.fetchHang === 'network' && r.B2.bodyHang === 'network'
    && r.B2.okRes === 'idle' && r.B2.okSignal === true && r.B2.keepaliveNoSignal === true,
  C1: r.C1 === true,
  C2: r.C2 === 'false,true,false,true,true',
  D1: r.D1.deck && r.D1.ready,
  D2: r.D2 === true,
  E: Object.values(r.E).every((v) => v === true),
  I1: Object.values(r.I1).every((v) => v === true),
  I2: r.I2 === true, I3: r.I3 === true, I4: r.I4 === true,
  F1: r.F1 !== MISSING && r.F1.only === true && r.F1.playsHot === false,
  F2: r.F2 === false,
  F3: r.F3 !== MISSING && r.F3.playsHot === true,
});
const POSITIVE = ['F3'];

ok('00 harness：吉憲的熱血／傑尼龜／非水基礎寶可夢', HOT !== 'undefined' && SQUIRTLE !== 'undefined' && !!PLAIN);
const H = await runAll(ROOT, readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')), J = judge(H);
console.log('【A～F】');
for (const k of Object.keys(LABEL)) ok(LABEL[k], J[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6676-loose-ends\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6676b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await runAll(tmp, readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), BJ = judge(B), reds = [];
    for (const k of Object.keys(LABEL)) {
      if (POSITIVE.includes(k)) ok(`★[H 正對照] v6.675：${k} 綠`, BJ[k] === true, JSON.stringify(B[k]));
      else if (k === 'F2') { if (!BJ[k]) reds.push(k); }
      else { ok(`★★★[H] v6.675：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6676 H', '需要 v6.675 commit');

console.log(`\n=== v6.676 審查遺留項目收尾：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
