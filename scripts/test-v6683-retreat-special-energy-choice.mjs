// v6.683 守衛：撤退時，不同的特殊能量即使提供相同的能量，也要讓玩家選丟哪一張（玩家回報：長耳兔附薄霧能量＋富裕能量，撤退自動丟掉富裕能量）
//   卡面查證（static/cards）：14074 長耳兔（撤退費【無】1）、12462 薄霧能量（提供 1 個【無】；附有的寶可夢不受對手招式效果影響）、
//   17211 富裕能量（提供 1 個【無】；從手牌附上時抽 4 張）。兩張都是特殊能量、都提供 1 個【無】，但效果不同。
// 【A】引擎（applyAction 完整流程）
//   A1 長耳兔附薄霧＋富裕撤退 ⇒ 開撤退能量選擇（retreat-energy-discard），兩張都是候選
//   A2 玩家選丟薄霧 ⇒ 丟的是薄霧、富裕還在身上、完成換位
//   A3 正對照：兩張同名的薄霧能量 ⇒ 照舊自動丟 1 張、不開選擇
//   A4 正對照：兩張基本【草】能量 ⇒ 照舊自動丟、不開選擇；基本【雷】＋特殊能量 ⇒ 照舊開選擇
//   A5 AI 遇到這個選擇會選出合法的答案（解完沒有卡住；丟最後附上的那張）
//   A6 唯一合法的選法就是全丟（撤退費 2、身上基本雷＋薄霧）⇒ 不開選擇、自動全丟
//   D1 「唯一選法是全丟」中央述詞直接呼叫（多單位能量的正反對照）
//   C4 AI 回答滑燒火焰的選擇（從最後附上的累加，與撤退同方向）
//   C1～C3 熔蟻獸｜滑燒火焰（同一維度，審查 P2-1）：不同能量開選擇、可互換自動、要丟的比身上多就全丟
// 【B】卡包下載（v6.682 未修的 P3，Rule 96 帶進本版）
//   B1 重抓時剛好離線（SW 退回舊資料）⇒ 只標舊資料、60 秒後可再重抓（不鎖滿 10 分鐘）
//   B2 重抓時原點回錯誤碼 ⇒ 卡池診斷碼記 VH＋狀態碼（不是 S）
//   B3 重抓時原點回錯誤碼 ⇒ 10 分鐘內不再重抓（不可加重伺服器負擔）
// 【H】HEAD-FAIL：BASE（v6.682）A1 A2 A6 C1 D1 B1 B2 紅（C4 在 BASE 是引擎自動丟最後一張，結果相同 ⇒ 屬本版的退化鎖，由突變驗證）；A3 A4 C2 綠
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { extractBaseArchive } from './lib/base-archive.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = '788a5714';   // v6.682（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 400) : '')); } };
const h10 = (s) => createHash('sha1').update(s).digest('hex').slice(0, 10);

async function bundle(srcRoot, code, define = {}) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6683-'));
  const E = join(tmp, 'e.ts'), S = join(tmp, 's.js'), O = join(tmp, 'o.mjs');
  writeFileSync(S, 'export const base="";export const assets="";export const browser=false;');
  writeFileSync(E, code(srcRoot.replace(/\\/g, '/')));
  try {
    await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'silent', define,
      alias: { '$lib': join(srcRoot, 'src/lib'), '$app/paths': S, '$app/environment': S }, nodePaths: [join(ROOT, 'node_modules')] });
    return await import(pathToFileURL(O).href);
  } catch { return null; } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
}

// 卡池（live 卡包）
const dir = join(ROOT, 'static/cards');
const live = new Set(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((e) => e.code));
const pool = new Map();
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json') || f === 'index.json' || !live.has(f.slice(0, -5))) continue;
  for (const c of JSON.parse(readFileSync(join(dir, f), 'utf8'))) if (c?.id != null) pool.set(String(c.id), c);
}
const CID = { lopunny: '14074', mist: '12462', rich: '17211', grass: '14102', fire: '14428', lightning: null, def: '13163', bench: '14086', lapras: '14085', magcargo: '12089' };
//   14085 拉普拉斯ex 撤退費 2；12089 熔蟻獸（H）｜滑燒火焰：「擲3次硬幣，選擇與反面出現的次數相同數量的這隻寶可夢身上附加的能量，將其丟棄。」
// 基本【雷】能量與一張提供【雷】的特殊能量（現查，不寫死）
for (const c of pool.values()) {
  if (!CID.lightning && c.supertype === 'Energy' && c.subtype !== 'Special' && /基本【雷】能量/.test(c.name)) CID.lightning = String(c.id);
}

async function runA(srcRoot) {
  const M = await bundle(srcRoot, (p) => `export { createGame, applyAction, energyDiscardForcedAll } from '${p}/src/lib/game/engine';\nexport { ATTACK_POST } from '${p}/src/lib/game/effects/_shared';\nexport { getAIAction } from '${p}/src/lib/game/ai';\nimport '${p}/src/lib/game/effects';`);
  if (!M) return { err: 'MISSING' };
  const { createGame, applyAction, getAIAction } = M;
  let nn = 0;
  const inst = (cid, e = [], x = {}) => ({ iid: 'i' + (++nn), cardId: String(cid), damage: 0, energyAttached: e, ...x });
  const en = (cid) => ({ iid: 'e' + (++nn), cardId: String(cid), damage: 0, energyAttached: [] });
  const mk = (energies, activeCid = CID.lopunny) => {
    const s = createGame({ name: 'P1', entries: [{ cardId: CID.def, count: 1 }] }, { name: 'P2', entries: [{ cardId: CID.def, count: 1 }] }, pool);
    const promote = inst(CID.bench);
    const st = { ...s, phase: 'playing', turnPhase: 'main', activePlayerIndex: 0, firstPlayerIdx: 0, isFirstTurn: false, setupDone: [true, true],
      pendingMulliganDraw: [0, 0], pendingPrizes: [0, 0], pendingSelection: null,
      players: [
        { ...s.players[0], hand: [], deck: [inst(CID.def)], discard: [], prizes: Array.from({ length: 6 }, () => inst(CID.def)),
          active: inst(activeCid, energies), bench: [promote], retreatedThisTurn: false },
        { ...s.players[1], hand: [], deck: [inst(CID.def)], discard: [], prizes: Array.from({ length: 6 }, () => inst(CID.def)),
          active: inst(CID.def), bench: [] }] };
    return { st, promote };
  };
  const names = (arr) => arr.map((e) => pool.get(e.cardId)?.name).sort().join('+');
  const r = {};
  // A1／A2
  {
    const mist = en(CID.mist), rich = en(CID.rich);
    const { st, promote } = mk([mist, rich]);
    const a = applyAction(st, { type: 'RETREAT', newActiveIid: promote.iid }, pool);
    const ps = a.pendingSelection;
    r.A1 = `${ps?.effectKey ?? 'none'}/${ps?.type ?? ''}/${a.players[0].active?.iid === promote.iid}`;
    if (ps) {
      const b = applyAction(a, { type: 'RESOLVE_SELECTION', selectedIids: [mist.iid] }, pool);
      r.A2 = `${b.pendingSelection ? 'pending' : 'done'}/${b.players[0].active?.iid === promote.iid}/discard:${names(b.players[0].discard)}/kept:${names(b.players[0].bench.find((x) => x.cardId === CID.lopunny)?.energyAttached ?? [])}`;
      // A5 AI 解同一個選擇
      let c = a, steps = 0;
      while (c.pendingSelection && steps < 5) { const act = getAIAction(c, pool, 0); if (!act) break; c = applyAction(c, act, pool); steps++; }
      // 審查 P3：把 AI 丟哪一張釘住（從最後附上的往前丟，和以前引擎自動丟的順序相同；附著順序 薄霧→富裕 ⇒ 丟富裕）
      r.A5 = `${c.pendingSelection ? 'stuck' : 'done'}/${c.players[0].active?.iid === promote.iid}/${names(c.players[0].discard)}`;
    } else { r.A2 = 'no-picker:discard:' + names(a.players[0].discard); r.A5 = 'no-picker'; }
  }
  // A3 兩張同名薄霧 ⇒ 自動
  { const { st, promote } = mk([en(CID.mist), en(CID.mist)]); const a = applyAction(st, { type: 'RETREAT', newActiveIid: promote.iid }, pool);
    r.A3 = `${a.pendingSelection ? 'picker' : 'auto'}/${a.players[0].active?.iid === promote.iid}/${a.players[0].discard.length}`; }
  // A4 兩張基本草 ⇒ 自動；基本雷＋薄霧 ⇒ 選擇
  { const { st, promote } = mk([en(CID.grass), en(CID.grass)]); const a = applyAction(st, { type: 'RETREAT', newActiveIid: promote.iid }, pool);
    const { st: st2, promote: p2 } = mk([en(CID.lightning), en(CID.mist)]); const b = applyAction(st2, { type: 'RETREAT', newActiveIid: p2.iid }, pool);
    r.A4 = `${a.pendingSelection ? 'picker' : 'auto'}/${a.players[0].discard.length}/${b.pendingSelection ? 'picker' : 'auto'}`; }
  // A6（審查 P3-4）撤退費 2、身上只有基本雷＋薄霧（以前會開選擇、要玩家手動全選）⇒ 唯一合法選法是全丟 ⇒ 不開選擇、自動全丟、完成換位
  { const { st, promote } = mk([en(CID.lightning), en(CID.mist)], CID.lapras); const a = applyAction(st, { type: 'RETREAT', newActiveIid: promote.iid }, pool);
    r.A6 = `${a.pendingSelection ? 'picker' : 'auto'}/${a.players[0].active?.iid === promote.iid}/${names(a.players[0].discard)}`; }
  // C（審查 P2-1）熔蟻獸｜滑燒火焰：注入擲幣結果，直接跑已註冊的 ATTACK_POST（引擎出招也是呼叫它），再用 applyAction 回答選擇
  const post = M.ATTACK_POST?.get('熔蟻獸|滑燒火焰');
  const runFlame = (energies, flips) => { const { st } = mk(energies, CID.magcargo); return post({ ...st, _retryInjectedFlipsQueue: flips }, 0, pool); };
  if (typeof post !== 'function') { r.C1 = r.C2 = r.C3 = 'MISSING'; }
  else {
    // C1 薄霧＋富裕＋基本火、1 次反面 ⇒ 開選擇（unitTarget 1）；選薄霧 ⇒ 只丟薄霧
    const mist = en(CID.mist), rich = en(CID.rich), fire = en(CID.fire);
    const a = runFlame([mist, rich, fire], ['正面', '正面', '反面']);
    const ps = a.pendingSelection;
    let after = '';
    if (ps) { const b = applyAction(a, { type: 'RESOLVE_SELECTION', selectedIids: [mist.iid] }, pool); after = `${names(b.players[0].discard)}/${names(b.players[0].active.energyAttached)}`; }
    r.C1 = `${ps?.effectKey ?? 'none'}/${ps?.params?.unitTarget ?? ''}/${after || names(a.players[0].discard)}`;
    // C2 兩張基本火、1 次反面 ⇒ 可互換 ⇒ 自動丟 1 張
    const c2 = runFlame([en(CID.fire), en(CID.fire)], ['正面', '正面', '反面']);
    r.C2 = `${c2.pendingSelection ? 'picker' : 'auto'}/${c2.players[0].discard.length}/${c2.players[0].active.energyAttached.length}`;
    // C3 薄霧＋富裕、3 次反面 ⇒ 要丟的比身上多 ⇒ 全丟、不開選擇
    const c3 = runFlame([en(CID.mist), en(CID.rich)], ['反面', '反面', '反面']);
    r.C3 = `${c3.pendingSelection ? 'picker' : 'auto'}/${names(c3.players[0].discard)}/${c3.players[0].active.energyAttached.length}`;
    // C4（複審 P3-3／P3-1）AI 回答滑燒火焰的選擇：從最後附上的往前累加單位、夠了就停（不丟最先附上的薄霧、不多丟）
    const aiSolve = (st) => { let c = st, k = 0; while (c.pendingSelection && k < 5) { const act = getAIAction(c, pool, 0); if (!act) break; c = applyAction(c, act, pool); k++; } return c; };
    const c4a = aiSolve(runFlame([en(CID.mist), en(CID.rich), en(CID.fire)], ['正面', '正面', '反面']));
    const c4b = aiSolve(runFlame([en(CID.fire), en(CID.mist), en(CID.rich)], ['正面', '正面', '反面']));
    r.C4 = `${c4a.pendingSelection ? 'stuck' : names(c4a.players[0].discard)}|${c4b.pendingSelection ? 'stuck' : names(c4b.players[0].discard)}`;
  }
  // D1 「唯一選法是全丟」的中央述詞（直接呼叫）：火箭隊能量（2 個）＋基本（1 個）要 2 個 ⇒ 不是全丟（丟火箭隊那張就夠）；
  //    基本雷＋薄霧要 2 個 ⇒ 全丟；只有 1 張要 1 個 ⇒ 全丟；要 0 個 ⇒ 不是
  { const F = M.energyDiscardForcedAll;
    r.D1 = typeof F !== 'function' ? 'MISSING' : [F([en('14853'), en(CID.fire)], 2, pool), F([en(CID.lightning), en(CID.mist)], 2, pool), F([en(CID.mist)], 1, pool), F([en(CID.mist)], 0, pool)].join('/'); }
  return r;
}

async function runB(srcRoot) {
  const out = {};
  const D = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/data-url';`);
  if (!D || typeof D.fetchCardData !== 'function') return { B1: 'MISSING', B2: 'MISSING' };
  const GOOD = '[{"id":"x","name":"x"}]', BAD = '[]';
  const hashes = { 'cards/j.json': h10(GOOD) };
  const mkRes = (body, headers = {}, status = 200) => new Response(body, { status, headers });
  // B1：第一次重抓時離線（SW 退回舊資料，帶 Stale）⇒ 只標 Stale；30 秒後不重抓、61 秒後會重抓
  {
    let n = 0;
    const f1 = async () => (++n === 1 ? mkRes(BAD) : mkRes(BAD, { 'X-PTCG-Stale': '1' }));
    const x = await D.fetchCardData('', 'cards/j.json', f1, undefined, hashes);
    const real = Date.now; let c30 = 0, c61 = 0, body61 = '';
    try {
      Date.now = () => real() + 30 * 1000; await D.fetchCardData('', 'cards/j.json', async (u) => { c30++; return mkRes(c30 === 1 ? BAD : GOOD); }, undefined, hashes);
      Date.now = () => real() + 61 * 1000; const y = await D.fetchCardData('', 'cards/j.json', async (u) => { c61++; return mkRes(c61 === 1 ? BAD : GOOD); }, undefined, hashes); body61 = await y.text();
    } finally { Date.now = real; }
    out.B1 = `${n}/${x.headers.get('X-PTCG-Stale')}/${x.headers.get('X-PTCG-Verify')}/${c30}/${c61}/${body61 === GOOD}`;
  }
  // B2：卡池：重抓時原點回 404 ⇒ 診斷碼 H404
  {
    const MAP = '{"x":"A"}';
    const L = await bundle(srcRoot, (p) => `export * from '${p}/src/lib/cards/pool';`, { __CARD_DATA_HASHES__: JSON.stringify({ 'cards/A.json': h10(GOOD), 'card-set-map.json': h10(MAP) }) });
    if (!L) out.B2 = 'MISSING';
    else {
      let a = 0;
      const f = async (u) => (String(u).includes('card-set-map') ? mkRes(MAP) : (++a === 1 ? mkRes(BAD) : mkRes('nf', {}, 404)));
      const r = await L.loadDeckSets(['x'], f);
      const diag = String(L.cardDataDiag?.(['x']) ?? '');
      out.B2 = `${r.failedIds.join('')}/${/VH404/.test(diag)}`;
    }
  }
  // B3（審查 P3-1，伺服器負擔）：重抓時原點回 503 ⇒ 算一次完整重抓，10 分鐘內不可以再打原點（61 秒後也只發 1 個請求）
  {
    const hs = { 'cards/k.json': h10(GOOD) };
    let n = 0;
    const x = await D.fetchCardData('', 'cards/k.json', async () => (++n === 1 ? mkRes(BAD) : mkRes('x', {}, 503)), undefined, hs);
    const real = Date.now; let c61 = 0;
    try { Date.now = () => real() + 61 * 1000; await D.fetchCardData('', 'cards/k.json', async () => { c61++; return mkRes(c61 === 1 ? BAD : GOOD); }, undefined, hs); } finally { Date.now = real; }
    out.B3 = `${n}/${x.headers.get('X-PTCG-Verify')}/${c61}`;
  }
  return out;
}

async function judge(srcRoot) {
  const safe = async (fn) => { try { return await fn(); } catch (e) { return { err: 'THROW:' + (e?.message ?? e) }; } };
  return { ...(await safe(() => runA(srcRoot))), ...(await safe(() => runB(srcRoot))) };
}
const LABEL = {
  A1: '★★★ A1 長耳兔附薄霧＋富裕撤退 ⇒ 開撤退能量選擇，還沒換位',
  A2: '★★★ A2 選丟薄霧 ⇒ 丟薄霧、富裕留著、完成換位',
  A3: '★★ A3 正對照：兩張同名薄霧 ⇒ 自動丟 1 張',
  A4: '★★ A4 正對照：兩張基本草自動；基本雷＋特殊能量照舊開選擇',
  A5: '★★ A5 AI 解這個選擇不會卡住（丟最後附上的富裕）',
  A6: '★★ A6 撤退費等於全部能量（唯一選法是全丟）⇒ 不開選擇、自動全丟',
  D1: '★★ D1 中央述詞「唯一選法是全丟」：多單位能量時不會誤判',
  C1: '★★★ C1 滑燒火焰：不同能量、1 次反面 ⇒ 開選擇；選薄霧只丟薄霧',
  C2: '★★ C2 滑燒火焰：能量可互換 ⇒ 自動丟',
  C3: '★★ C3 滑燒火焰：反面次數 ≥ 身上能量 ⇒ 全丟、不開選擇',
  C4: '★★ C4 AI 回答滑燒火焰：丟最後附上的那張（與撤退同方向；不會丟掉最先附上的薄霧）',
  B1: '★★ B1 重抓時離線 ⇒ 只標舊資料、61 秒後可再重抓',
  B2: '★★ B2 重抓回 404 ⇒ 診斷碼 VH404',
  B3: '★★★ B3 重抓回 503 ⇒ 10 分鐘內不再打原點（伺服器負擔）',
};
const J = (r) => ({
  A1: r.A1 === 'retreat-energy-discard/active-energy-discard/false',
  A2: r.A2 === 'done/true/discard:薄霧能量/kept:富裕能量',
  A3: r.A3 === 'auto/true/1',
  A4: r.A4 === 'auto/1/picker',
  A5: r.A5 === 'done/true/富裕能量',
  A6: r.A6 === 'auto/true/基本【雷】能量+薄霧能量',
  C1: r.C1 === 'slither-flame-discard-pick/1/薄霧能量/基本【火】能量+富裕能量',
  C2: r.C2 === 'auto/1/1',
  D1: r.D1 === 'false/true/true/false',
  C3: r.C3 === 'auto/富裕能量+薄霧能量/0',
  C4: r.C4 === '基本【火】能量|富裕能量',
  B1: r.B1 === '2/1/null/1/2/true',
  B2: r.B2 === 'x/true',
  B3: r.B3 === '2/VH503/1',
});
ok('前提：卡號都在 live 卡池、基本【雷】能量找得到', [CID.lopunny, CID.mist, CID.rich, CID.grass, CID.def, CID.bench].every((c) => pool.has(c)) && !!CID.lightning
  && pool.get(CID.lopunny).retreatCost?.length === 1 && pool.get(CID.mist).subtype === 'Special' && pool.get(CID.rich).subtype === 'Special', JSON.stringify(CID));
const H = await judge(ROOT), HJ = J(H);
for (const k of Object.keys(LABEL)) ok(LABEL[k], HJ[k], JSON.stringify(H[k] ?? H.err));
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6683-retreat-special-energy-choice\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const tmp = mkdtempSync(join(tmpdir(), 'v6683b-'));
  try {
    extractBaseArchive(ROOT, BASE_SHA, ['src'], tmp);
    const B = await judge(tmp), BJ = J(B), reds = [];
    for (const k of ['A1', 'A2', 'A6', 'C1', 'D1', 'B1', 'B2']) { ok(`★★★[H] v6.682：${k} 紅`, BJ[k] === false, JSON.stringify(B[k])); if (!BJ[k]) reds.push(k); }
    for (const k of ['A3', 'A4', 'C2']) ok(`[H] v6.682：${k} 綠（正對照兩版都成立）`, BJ[k] === true, JSON.stringify(B[k]));
    console.log('  （BASE 紅：' + reds.join(' ') + '）');
  } finally { try { rmSync(tmp, { recursive: true, force: true }); } catch { /* */ } }
} else shallowSkip('v6683 H', '需要 v6.682 commit');
console.log(`\n=== v6.683 撤退特殊能量選擇＋卡包重抓收尾：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
