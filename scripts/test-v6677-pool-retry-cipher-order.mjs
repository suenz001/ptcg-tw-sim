// v6.677 守衛：①卡包下載失敗後會重抓（新卡顯示不出來、對戰卡死）②暗碼迷的解讀在卡上標放回後的位置
// 站長 2026-11-30 玩家回報：
//   「最近會看到新卡會顯示不出來，然後對戰會卡死」（截圖：戰鬥寶可夢空白、HP 0/0）
//   「每次都搞錯暗碼迷的順序…卡片上有數字 1、2（1是上面那張，2是下面那張）」；站長裁定：順序不變，只標最終位置。
//
// 【A】卡包載入（src/lib/cards/pool.ts）
//   A1 loadSet 第一次下載失敗 ⇒ 退避期（5 秒）內不再發請求；過了退避會重抓並成功（原本永遠拿到同一個失敗）
//   A2 loadCardSetMap 同上
//   A3 正對照：成功之後再呼叫不重抓（快取照舊）
//   A4 service worker 退回的舊資料（X-PTCG-Stale: 1）照用但不快取；退避過後會重抓到新的
//   A5 連續失敗退避拉長（5 秒 → 15 秒）；service worker 退回舊資料時會加這個標頭
//   A6 loadDeckSets：一個卡包失敗不連累其他卡包（回 failedSets）；loadAllSetsSettled 同理
//   A7 cardDataRetryAfterMs 回報退避剩餘時間；線上建局在退避中不算重試、等退避結束再排一次；顯示卡住後仍每 30 秒續試
//   A8 下載掛住 ⇒ CARD_DATA_FETCH_TIMEOUT_MS（20 秒）後中止、記一次失敗（不讓在途記錄一直卡著）
// 【B】對戰頁補載（+page.svelte）
//   B1 休閒線上（含觀戰）收到房間盤面 ⇒ 依盤面補載卡包（ensurePoolForStateIds(incoming)）
//   B2 依盤面補載也收場上的競技場（activeStadium／activeStadiumPartner）
//   B3 ensurePoolForDeckEntries 等完所有下載才併進當下的 pool（不會蓋掉同時完成的另一次補載）
// 【C】暗碼迷的解讀
//   C1 deckTopPositions：點 [甲, 乙] ⇒ 乙＝1（最上面）、甲＝2；沒有宣告 ⇒ 不標
//   C2 引擎實跑：打出暗碼迷的解讀 ⇒ pending 宣告 topOrderMode；送 [甲, 乙] ⇒ 牌庫頂是 乙、甲，與 C1 的數字一致
//   C3 選擇視窗：卡上畫 selTopPositions 的數字，判準只讀 pendingSelection.params.topOrderMode
//   C4 送出的順序就是點選順序（payload = [...selectionPicked]，徽章與引擎才會一致）
// 【H】HEAD-FAIL：BASE（v6.676）A1 A2 A4～A8 B1 B2 B3 C1 C2 C3 紅；A3 C4 正對照綠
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
const BASE_SHA = '9b527304';   // v6.676（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };
const MISSING = '__MISSING__';

async function bundle(srcRoot, entryCode) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6677-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";');
  writeFileSync(E, entryCode(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20',
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S }, logLevel: 'silent', nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}

// ── 卡池（C2 用）──
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map(); const all = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) { pool.set(String(c.id), c); all.push(c); }
}
const CIPHER = String(all.find((c) => c.name === '暗碼迷的解讀')?.id);
const PLAIN = all.filter((c) => ['H', 'I', 'J'].includes(c.regulationMark) && c.supertype === 'Pokemon' && c.stage === 'Basic' && !(c.abilities || []).length)[0];

async function runAll(srcRoot, pageRaw) {
  const r = {};
  // A
  const L = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`);
  if (L) {
    const realNow = Date.now; let off = 0; Date.now = () => realNow() + off;
    try {
      // A1：失敗 → 馬上再叫（退避中，不發請求）→ 過 6 秒再叫（重抓成功）→ 再叫（快取）
      let n = 0; const f = async () => { n++; if (n === 1) throw new Error('net'); return { ok: true, json: async () => [{ id: '1', name: 'x' }] }; };
      const a = [];
      a.push(await L.loadSet('ZZ', f).then((x) => 'ok' + x.length, () => 'fail') + n);
      a.push(await L.loadSet('ZZ', f).then((x) => 'ok' + x.length, () => 'fail') + n);
      off += 6000;
      a.push(await L.loadSet('ZZ', f).then((x) => 'ok' + x.length, () => 'fail') + n);
      a.push(await L.loadSet('ZZ', f).then((x) => 'ok' + x.length, () => 'fail') + n);
      r.A1 = a.join(',');
      let k = 0; const g = async () => { k++; if (k === 1) throw new Error('net'); return { ok: true, json: async () => ({ 1: 'ZZ' }) }; };
      const b = [];
      b.push(await L.loadCardSetMap(g).then(() => 'ok', () => 'fail') + k);
      b.push(await L.loadCardSetMap(g).then(() => 'ok', () => 'fail') + k);
      off += 6000;
      b.push(await L.loadCardSetMap(g).then(() => 'ok', () => 'fail') + k);
      b.push(await L.loadCardSetMap(g).then(() => 'ok', () => 'fail') + k);
      r.A2 = b.join(',');
      let m = 0; const h = async () => { m++; return { ok: true, json: async () => [{ id: '2', name: 'y' }] }; };
      await L.loadSet('YY', h); await L.loadSet('YY', h);
      r.A3 = m;
      // A4：第一次拿到 service worker 的舊資料（1 張）→ 退避中再叫：給舊資料、不發請求 → 過退避：抓到新的（2 張）
      let q = 0; const st = async () => { q++; const stale = q === 1;
        return { ok: true, headers: { get: (h2) => (stale && h2 === 'X-PTCG-Stale' ? '1' : null) }, json: async () => (stale ? [{ id: '3', name: 'old' }] : [{ id: '3', name: 'new' }, { id: '4', name: 'new' }]) }; };
      const c = [];
      c.push((await L.loadSet('SS', st)).length + '/' + q);
      c.push((await L.loadSet('SS', st)).length + '/' + q);
      off += 6000;
      c.push((await L.loadSet('SS', st)).length + '/' + q);
      c.push((await L.loadSet('SS', st)).length + '/' + q);
      // 對照表也一樣：舊資料不快取
      let qm = 0; const stm = async () => { qm++; const stale = qm === 1;
        return { ok: true, headers: { get: (h2) => (stale && h2 === 'X-PTCG-Stale' ? '1' : null) }, json: async () => (stale ? { 3: 'OLD' } : { 3: 'NEW' }) }; };
      off += 70000;   // 先前 A2 的對照表已快取 ⇒ 這裡要驗的是「第一次就拿到舊資料」：另起一個模組實例
      const L2 = await bundle(srcRoot, (pp) => `export * from '${pp}/src/lib/cards/pool';`);
      const mm = [];
      mm.push((await L2.loadCardSetMap(stm))[3] + qm);
      off += 6000;
      mm.push((await L2.loadCardSetMap(stm))[3] + qm);
      mm.push((await L2.loadCardSetMap(stm))[3] + qm);
      c.push(mm.join('/'));
      r.A4 = c.join(',');
      // A5：連續失敗 ⇒ 第二次失敗後 6 秒內仍不重抓、16 秒後才抓
      let w = 0; const bad = async () => { w++; throw new Error('net'); };
      await L.loadSet('BB', bad).catch(() => {}); off += 6000;
      await L.loadSet('BB', bad).catch(() => {}); const w2 = w; off += 6000;
      await L.loadSet('BB', bad).catch(() => {}); const w3 = w; off += 10000;
      await L.loadSet('BB', bad).catch(() => {});
      r.A5 = `${w2},${w3},${w}` + '|' + /h\.set\('X-PTCG-Stale', '1'\); h\.delete\('content-length'\); h\.delete\('content-encoding'\);/.test(readFileSync(join(srcRoot, 'src/service-worker.ts'), 'utf8'));
      // A6：對照表 {a: GOOD, b: BAD}；BAD 卡包下載失敗 ⇒ GOOD 的卡照樣回來
      if (typeof L.loadAllSetsSettled === 'function') {
        const L3 = await bundle(srcRoot, (pp) => `export * from '${pp}/src/lib/cards/pool';`);
        const fx = async (u) => {
          const url = String(u);
          if (url.includes('card-set-map')) return { ok: true, json: async () => ({ a: 'GOOD', b: 'BAD' }) };
          if (url.includes('index.json')) return { ok: true, json: async () => [{ code: 'GOOD' }, { code: 'BAD' }] };
          if (url.includes('BAD')) throw new Error('net');
          return { ok: true, json: async () => [{ id: 'a', name: 'A' }] };
        };
        const d = await L3.loadDeckSets(['a', 'b'], fx).then((x) => `${x.cards.map((c) => c.id).join('')}/${(x.failedSets || []).join('')}`, () => 'throw');
        const all = await L3.loadAllSetsSettled(fx).then((x) => x.map((c) => c.id).join(''), () => 'throw');
        // A7：剛失敗 ⇒ 退避剩餘 > 0；撥過 16 秒 ⇒ 0
        const ra = L3.cardDataRetryAfterMs(), rg = L3.cardDataRetryAfterMs(['GOOD']), rbad = L3.cardDataRetryAfterMs(['BAD']);
        off += 16000; const rb = L3.cardDataRetryAfterMs();
        const fi = await L3.loadDeckSets(['a', 'b'], fx).then((x) => (x.failedIds || []).join(''), () => 'throw');
        r.A6 = `${d}|${all}|${fi}`;
        r.A7 = `${ra > 0 && ra <= 5000},${rg},${rbad > 0},${rb}`;
        // A8：下載一直不回、只在中止時結束 ⇒ 縮短計時器後應該失敗並進退避
        const L4 = await bundle(srcRoot, (pp) => `export * from '${pp}/src/lib/cards/pool';`);
        const rst = globalThis.setTimeout;
        globalThis.setTimeout = (fn, ms, ...x) => rst(fn, ms === L4.CARD_DATA_FETCH_TIMEOUT_MS ? 5 : ms, ...x);
        let hung = 0;
        try {
          const hang = (u, init) => { hung++; return new Promise((_, rej) => init?.signal?.addEventListener('abort', () => rej(new Error('aborted')))); };
          const res8 = await Promise.race([L4.loadSet('HH', hang).then(() => 'ok', () => 'fail'), new Promise((res) => rst(() => res('HANG'), 500))]);
          r.A8 = `${res8},${L4.CARD_DATA_FETCH_TIMEOUT_MS},${L4.cardDataRetryAfterMs(['HH']) > 0},${hung}`;
        } finally { globalThis.setTimeout = rst; }
      } else { r.A6 = MISSING; r.A7 = MISSING; r.A8 = MISSING; }
    } finally { Date.now = realNow; }
  } else { r.A1 = MISSING; r.A2 = MISSING; r.A3 = MISSING; r.A4 = MISSING; r.A5 = MISSING; }
  // B
  const page = stripCommentsBlankChecked(normEol(pageRaw), 'svelte');
  const hru = (() => { const a = page.indexOf('function handleRoomUpdate('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  const cs = (() => { const a = page.indexOf('function checkAndStartOnlineGame('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  r.A7b = /if \(_poolEnsuring\) return;\s*_poolEnsuring = true;\s*ensurePoolForDeckEntries\(\[p1\.deckEntries, p2\.deckEntries\], true\)\.then\(\(failedSets\) => \{[\s\S]{0,400}?const _wait = cardDataRetryAfterMs\(failedSets \?\? \[\]\);\s*if \(_wait > 0\) \{\s*if \(_poolWaitTimer === null\) _poolWaitTimer = setTimeout\(\(\) => \{ _poolWaitTimer = null; checkAndStartOnlineGame\(\); \}, _wait \+ 300\);\s*return;\s*\}\s*_poolRetry \+= 1;/.test(cs)
    && /if \(_poolWaitTimer === null\) _poolWaitTimer = setTimeout\(\(\) => \{ _poolWaitTimer = null; checkAndStartOnlineGame\(\); \}, Math\.max\(cardDataRetryAfterMs\(failedSets \?\? \[\]\), 30000\)\);\s*return;/.test(cs)
    && /if \(failedSets\.length > 0\) throw new Error\(/.test(stripCommentsBlankChecked(normEol(readFileSync(join(srcRoot, 'src/routes/deck-posts/+page.svelte'), 'utf8')), 'svelte'));
  r.B1 = /if \(room\.gameState\) \{\s*const incoming = room\.gameState;\s*void ensurePoolForStateIds\(incoming\);/.test(hru);
  const eps = (() => { const a = page.indexOf('async function ensurePoolForStateIds('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  // ⭐v6.680（Rule 40）：盤面卡號的收集抽成 src/lib/cards/state-card-ids.ts（唯一一份）⇒ 補載呼叫它時改驗 lib 也收競技場
  const _scl = (() => { try { return readFileSync(join(srcRoot, 'src/lib/cards/state-card-ids.ts'), 'utf8'); } catch { return ''; } })();
  r.B2 = /pushInst\(state\.activeStadium\);\s*pushInst\(state\.activeStadiumPartner\);/.test(eps)
    || (/const ids = collectStateCardIds\(state\);/.test(eps) && /pushInst\(s!\.activeStadium\);\s*pushInst\(s!\.activeStadiumPartner\);/.test(_scl));
  const epd = (() => { const a = page.indexOf('async function ensurePoolForDeckEntries('); return a < 0 ? '' : page.slice(a, page.indexOf('\n  }\n', a)); })();
  const cip = (() => { const m = /function _cardInPool\(id: string\): boolean \{[^\n]*\}/.exec(page); return m ? m[0] : 'function _cardInPool(id) { return pool.has(id); }'; })();
  r.B3 = await runEnsure(epd, cip);
  // C1
  const D = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/game/deck-top-order';`);
  if (D && typeof D.deckTopPositions === 'function' && typeof D.deckTopOrderFromPicks === 'function') {
    const one = D.deckTopPositions(['甲'], 'last-is-top', 2), two = D.deckTopPositions(['甲', '乙'], 'last-is-top', 2);
    const eng = D.deckTopOrderFromPicks(['甲', '乙'], 'last-is-top');   // 引擎放回後由上而下
    r.C1 = `${one.get('甲')}|${two.get('甲')},${two.get('乙')}|${eng.every((iid, i) => two.get(iid) === i + 1)}|${D.deckTopPositions(['甲', '乙'], undefined, 2).size}`;
  } else r.C1 = MISSING;
  // C2
  const M = await bundle(srcRoot, (p) => `export { applyAction, createGame } from '${p}/src/lib/game/engine';\nimport '${p}/src/lib/game/effects';`);
  if (M && CIPHER !== 'undefined' && PLAIN) {
    let n = 0; const inst = (cid) => ({ iid: 'i' + (++n), cardId: String(cid), damage: 0, energyAttached: [] });
    const s0 = M.createGame({ name: 'A', entries: [{ cardId: String(PLAIN.id), count: 1 }] }, { name: 'B', entries: [{ cardId: String(PLAIN.id), count: 1 }] }, pool);
    const card = inst(CIPHER); const deck = Array.from({ length: 8 }, () => inst(PLAIN.id));
    const st = { ...s0, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, turn: 5, isFirstTurn: false,
      setupDone: [true, true], pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null, activeStadium: null, log: [],
      players: [{ ...s0.players[0], hand: [card], deck, discard: [], prizes: Array.from({ length: 6 }, () => inst(PLAIN.id)), bench: [], active: inst(PLAIN.id), supporterPlayedThisTurn: false },
        { ...s0.players[1], hand: [], deck: Array.from({ length: 8 }, () => inst(PLAIN.id)), discard: [], prizes: Array.from({ length: 6 }, () => inst(PLAIN.id)), bench: [], active: inst(PLAIN.id) }] };
    const unwrap = (x) => (x && x.state ? x.state : x);
    const s1 = unwrap(M.applyAction(st, { type: 'PLAY_TRAINER', iid: card.iid }, pool));
    const ps = s1.pendingSelection;
    const A = deck[2].iid, B = deck[5].iid;
    const s2 = ps ? unwrap(M.applyAction(s1, { type: 'RESOLVE_SELECTION', selectedIids: [A, B] }, pool)) : null;
    const top = s2 ? s2.players[0].deck.slice(0, 2).map((c) => c.iid) : [];
    r.C2 = { mode: ps?.params?.topOrderMode ?? null, top0isB: top[0] === B, top1isA: top[1] === A };
  } else r.C2 = MISSING;
  // C3
  r.C4 = /payload = \[\.\.\.selectionPicked\];/.test(page);
  r.C3 = /const selTopPositions = \$derived\(deckTopPositions\(\[\.\.\.selectionPicked\], \(pendingSelection\?\.params as \{ topOrderMode\?: DeckTopOrderMode \} \| undefined\)\?\.topOrderMode, pendingSelection\?\.maxCount \?\? 0\)\);/.test(page)
    && /\{#if selTopPositions\.has\(item\.iid\)\}<span class="sel-top-pos"[^>]*>\{selTopPositions\.get\(item\.iid\)\}<\/span>\{\/if\}/.test(page)
    && !/cipher-geek-arrange-top/.test(page);
  return r;
}

const LABEL = {
  A1: '★★★ A1 loadSet 下載失敗一次 ⇒ 下一次會重抓並成功',
  A2: '★★★ A2 loadCardSetMap 下載失敗一次 ⇒ 下一次會重抓並成功',
  A3: '★ A3 正對照：成功後再呼叫不重抓',
  A4: '★★★ A4 service worker 退回的舊資料照用、不快取，退避過後重抓到新的',
  A5: '★★ A5 連續失敗退避拉長（5→15 秒）；service worker 退回舊資料會加標頭（並拿掉長度／壓縮標頭）',
  A6: '★★★ A6 一個卡包失敗不連累其他卡包（loadDeckSets 回 failedSets、loadAllSetsSettled 只回成功的）',
  A7: '★★★ A7 退避剩餘時間可查；線上建局在退避中不算重試、等退避結束再排一次；卡住後仍續試',
  A8: '★★ A8 下載掛住 ⇒ 20 秒上限中止、記失敗進退避',
  B1: '★★★ B1 休閒線上（含觀戰）收到房間盤面就依盤面補載卡包',
  B2: '★★ B2 依盤面補載也收場上的競技場',
  B3: '★★★ B3 實跑補載：兩個同時跑不互相蓋掉；沒有新卡就不換 pool；已下架舊 id 不會讓它每次重來',
  C1: '★★★ C1 deckTopPositions：後點的＝1（最上面）、先點的＝2；沒宣告不標',
  C2: '★★★ C2 引擎實跑暗碼迷的解讀：pending 宣告 last-is-top；牌庫頂順序與 C1 的數字一致',
  C3: '★★★ C3 選擇視窗卡上畫放回位置，只讀 params.topOrderMode 與 maxCount（不寫死 effectKey）',
  C4: '★ C4 送出順序＝點選順序（正對照：徽章依點選順序算）',
};
const judge = (r) => ({
  A1: r.A1 === 'fail1,fail1,ok12,ok12',
  A2: r.A2 === 'fail1,fail1,ok2,ok2',
  A4: r.A4 === '1/1,1/1,2/2,2/2,OLD1/NEW2/NEW2',
  A5: r.A5 === '2,2,3|true',
  A6: r.A6 === 'a/BAD|a|b',
  A7: r.A7 === 'true,0,true,0' && r.A7b === true,
  A8: r.A8 === 'fail,20000,true,1',
  A3: r.A3 === 1,
  B1: r.B1 === true, B2: r.B2 === true, B3: r.B3 === 'true,true,true,0,0,["NEW"]',
  C1: r.C1 === '2|2,1|true|0',
  C4: r.C4 === true,
  C2: r.C2 !== MISSING && r.C2.mode === 'last-is-top' && r.C2.top0isB && r.C2.top1isA,
  C3: r.C3 === true,
});
const POSITIVE = ['A3', 'C4'];

// B3：把 ensurePoolForDeckEntries 抽出來實跑（假的 loadDeckSets／loadAllSets／migrateCardId）
async function runEnsure(fnSrc, cipSrc) {
  if (!fnSrc) return MISSING;
  const { transformSync } = await import('esbuild');
  let js;
  try { js = transformSync(fnSrc + '\n  }\n' + cipSrc, { loader: 'ts', target: 'node20' }).code; } catch (e) { return 'transform:' + e.message.slice(0, 80); }
  const mk = new Function('env', `let pool = env.pool; const loadDeckSets = env.loadDeckSets, loadAllSets = env.loadAllSets, migrateCardId = env.migrateCardId;
    const loadAllSetsSettled = env.loadAllSetsSettled || env.loadAllSets;
    const console = { error() {} };
    ${js}
    return { ensurePoolForDeckEntries, get pool() { return pool; }, set pool(v) { pool = v; } };`);
  const card = (id) => ({ id, name: 'c' + id });
  const delay = (ms) => new Promise((res) => setTimeout(res, ms));
  // ① 兩個同時跑：A 慢、B 快 ⇒ 兩邊的卡都要在
  const env1 = { pool: new Map(), migrateCardId: (x) => x,
    loadDeckSets: async (ids) => { await delay(ids[0] === 'a' ? 40 : 5); return { cards: ids.map(card), missingIds: [], failedSets: [], failedIds: [] }; },
    loadAllSets: async () => [] };
  const h1 = mk(env1);
  await Promise.all([h1.ensurePoolForDeckEntries([[{ cardId: 'a' }]]), h1.ensurePoolForDeckEntries([[{ cardId: 'b' }]])]);
  const both = h1.pool.has('a') && h1.pool.has('b');
  // ② 已全部在 pool ⇒ 不換 pool（同一個物件）；載回來的卡都已經有 ⇒ 也不換
  const p0 = new Map([['x', card('x')]]);
  const env2 = { pool: p0, migrateCardId: (x) => x, loadDeckSets: async (ids) => ({ cards: ids.map(card), missingIds: [] }), loadAllSets: async () => [card('x')] };
  const h2 = mk(env2);
  await h2.ensurePoolForDeckEntries([[{ cardId: 'x' }]], true);
  const same1 = h2.pool === p0;
  const env3 = { pool: p0, migrateCardId: (x) => x, loadDeckSets: async () => ({ cards: [card('x')], missingIds: ['zz'], failedSets: [], failedIds: [] }), loadAllSets: async () => [card('x')] };
  const h3 = mk(env3);
  await h3.ensurePoolForDeckEntries([[{ cardId: 'zz' }]], true);
  const same2 = h3.pool === p0;
  // ③ 已下架舊 id（old → new）：new 已在 pool ⇒ 不做事、不呼叫 loadDeckSets
  let calls = 0;
  const env4 = { pool: new Map([['new', card('new')]]), migrateCardId: (x) => (x === 'old' ? 'new' : x), loadDeckSets: async () => { calls++; return { cards: [], missingIds: [], failedSets: [], failedIds: [] }; }, loadAllSets: async () => [] };
  const h4 = mk(env4);
  await h4.ensurePoolForDeckEntries([[{ cardId: 'old' }]], true);
  // ④ 缺的卡全屬於下載失敗的卡包 ⇒ 不走全載（全載救不回同一個失敗的卡包）
  let allCalls = 0;
  const env5 = { pool: new Map(), migrateCardId: (x) => x, loadDeckSets: async () => ({ cards: [], missingIds: [], failedSets: ['NEW'], failedIds: ['n1'] }), loadAllSets: async () => [], loadAllSetsSettled: async () => { allCalls++; return []; } };
  const h5 = mk(env5);
  const ret5 = await h5.ensurePoolForDeckEntries([[{ cardId: 'n1' }]], true);
  return `${both},${same1},${same2},${calls},${allCalls},${JSON.stringify(ret5)}`;
}

ok('00 harness：暗碼迷的解讀／基礎寶可夢', CIPHER !== 'undefined' && !!PLAIN);
const H = await runAll(ROOT, readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')), J = judge(H);
console.log('【A～C】');
for (const k of Object.keys(LABEL)) ok(LABEL[k], J[k], JSON.stringify(H[k]));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6677-pool-retry-cipher-order\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6677b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await runAll(tmp, readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), BJ = judge(B), reds = [];
    for (const k of Object.keys(LABEL)) {
      if (POSITIVE.includes(k)) ok(`★[H 正對照] v6.676：${k} 綠`, BJ[k] === true, JSON.stringify(B[k]));
      else { ok(`★★★[H] v6.676：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    }
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6677 H', '需要 v6.676 commit');

console.log(`\n=== v6.677 卡包重抓＋暗碼迷順序標號：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
