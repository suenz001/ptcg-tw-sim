#!/usr/bin/env node
// ⭐ AI 練習場：離線批次對戰（headless，不連網、不碰資料庫、不需要帳號）
//
// 用途：在自己的電腦上用「跟正式站同一份」對戰引擎與 AI 跑大量對局，比較 AI 改動前後的勝率、匯出逐步 log。
//   給小秘書（站長的助理 AI）在自己的 clone 裡試打法用；成果以 md 報告＋程式差異交給維護 AI 審核後才上正式站。
//   說明書：scripts/sim/README.md
//
// 用法（最常用）：
//   node scripts/sim/sim-batch.mjs --a 胡地 --b 魔靈多龍 --games 100 --seed 1 --out out/alakazam-vs-dragapult
//   node scripts/sim/sim-batch.mjs --list-presets
//   node scripts/sim/sim-batch.mjs --a ./my-deck.txt --b 呆呆王 --games 20 --log actions --out out/x
//   node scripts/sim/sim-batch.mjs --a 胡地 --b 呆呆王 --games 10 --verify-repro
//
// 參數：
//   --a / --b        牌組：內建預組的名稱或 id（--list-presets 列出），或牌表文字檔路徑（每行「張數 卡名 #卡片ID」）
//   --games N        總場數（預設 100）。--first alt 時一個種子打兩場（A 先攻一場、B 先攻一場），N 須為偶數
//   --seed S         種子起點（預設 1）。第 k 個種子 = S + k；同參數同 commit ⇒ 結果完全一樣
//   --first alt|a|b  先攻方式：alt＝先後攻各半（預設）、a＝全部 A 先攻、b＝全部 B 先攻
//   --opp-ai same|<git rev>   B 那一側用哪一版 AI：same＝跟 A 一樣用工作樹（預設）；給 commit／HEAD ⇒ B 用那一版的整組 ai*.ts
//   --log none|actions|full   逐場 log：none 不寫（預設）、actions 每步動作＋引擎訊息、full 再加每步盤面快照（檔案很大）
//   --log-games 1,5,9         只寫這幾場（從 1 起算）的 log；不給 ⇒ 全部
//   --out DIR        輸出資料夾：summary.json（彙總＋逐場結果）與 games/game-0001.json（逐場 log）
//   --no-playbook    雙方都不載入打法表（static/ai-playbooks）；預設照正式站，依各自牌組自動載入適用的表
//   --max-steps N    單場步數上限（預設 20000，超過算「步數上限」異常）
//   --check-deck F [--name 名稱]   檢查自己組的牌表檔是否合法，並印出可直接貼到 admin「📚 預設牌組」的標準格式
//   --verify-repro   跑前 min(10, games) 場兩次（第二次倒著跑），逐場比對動作序列雜湊，不一致就以 exit 2 結束
//
// ⚠ 這支只讀 repo 裡的程式與卡表，不改任何檔案（輸出只寫到 --out）。
import { mkdirSync, writeFileSync, existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { join, resolve as pResolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { buildAiBundle, loadLivePool, playGame, wilson } from '../lib/ai-sim-harness.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

// ─────────────────────────────────────────────────────────────────────────────
// 0. 隔離：本程序內任何網路請求一律丟錯（練習場不可以連到正式站或任何服務）
// ─────────────────────────────────────────────────────────────────────────────
import http from 'node:http';
import https from 'node:https';
import http2 from 'node:http2';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';
const NET_BLOCKED = (what) => function blocked() { throw new Error(`練習場禁止網路請求（${what}）`); };
globalThis.fetch = NET_BLOCKED('fetch');
if (typeof globalThis.WebSocket !== 'undefined') globalThis.WebSocket = NET_BLOCKED('WebSocket');   // Node 22 起內建
for (const [m, name] of [[http, 'http'], [https, 'https']]) { m.request = NET_BLOCKED(name + '.request'); m.get = NET_BLOCKED(name + '.get'); }
http2.connect = NET_BLOCKED('http2.connect');
net.connect = NET_BLOCKED('net.connect'); net.createConnection = NET_BLOCKED('net.createConnection');
net.Socket.prototype.connect = NET_BLOCKED('net.Socket.connect');
tls.connect = NET_BLOCKED('tls.connect');
dgram.createSocket = NET_BLOCKED('dgram.createSocket');
for (const k of ['lookup', 'resolve', 'resolve4', 'resolve6']) dns[k] = NET_BLOCKED('dns.' + k);
if (dns.promises) for (const k of ['lookup', 'resolve', 'resolve4', 'resolve6']) dns.promises[k] = NET_BLOCKED('dns.promises.' + k);
syncBuiltinESMExports();   // 讓 `import { request } from 'node:https'` 這種具名匯入也拿到封鎖後的版本
if (process.env.SIM_SELFTEST_FETCH === '1') {
  // 守衛用正對照：逐一真的發出請求，證明封鎖生效（任何一個沒被擋 ⇒ exit 3）
  const probes = {
    fetch: () => fetch('https://www.ptcg-tw-sim.com/'),
    'https.get': () => https.get('https://www.ptcg-tw-sim.com/'),
    'http.request': () => http.request('http://www.ptcg-tw-sim.com/'),
    'net.connect': () => net.connect(443, 'www.ptcg-tw-sim.com'),
    'new net.Socket().connect': () => new net.Socket().connect(443, 'www.ptcg-tw-sim.com'),
    'tls.connect': () => tls.connect(443, 'www.ptcg-tw-sim.com'),
    'dns.lookup': () => dns.lookup('www.ptcg-tw-sim.com', () => {}),
  };
  let leaked = 0;
  for (const [k, f] of Object.entries(probes)) {
    try { await f(); console.log(`SELFTEST-NET: ${k} 沒被擋`); leaked++; } catch (e) { console.log(`SELFTEST-NET: ${k} 已擋下`); }
  }
  console.log(leaked ? 'SELFTEST-NET: 隔離失效' : 'SELFTEST-NET: 全部已擋下');
  process.exit(leaked ? 3 : 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. 參數
// ─────────────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const has = (k) => argv.includes(k);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 && i + 1 < argv.length ? argv[i + 1] : d; };
const die = (msg) => { console.error('❌ ' + msg); process.exit(1); };

const OPP_AI = arg('--opp-ai', 'same');
if (OPP_AI !== 'same') process.env.AI_BASELINE_REV = OPP_AI;   // buildAiBundle 依這個變數取基準版 AI
const mod = await buildAiBundle(ROOT, {
  withBaseline: OPP_AI !== 'same',
  extraExports: [
    "export { parsePresetText } from './src/lib/decks/managed-presets';",
    "export { getEffectiveHP } from './src/lib/game/engine';",
  ],
});
const pool = loadLivePool(ROOT);

// ── 自己組牌：檢查牌表檔，印出「可以直接貼到 admin 📚 預設牌組」的標準格式 ──
//   用的是 admin 新增預組時伺服器呼叫的同一支解析器（parsePresetText：張數、卡名、合法性），這裡過了，admin 那邊就會過。
if (has('--check-deck')) {
  const f = arg('--check-deck');
  if (!f || !existsSync(pResolve(f))) die('--check-deck 要給牌表檔路徑');
  const name = arg('--name', f.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''));
  let d;
  try { d = mod.parsePresetText(name, readFileSync(pResolve(f), 'utf8'), pool); }
  catch (e) { console.log(`❌ 不合法：${e.message}`); process.exit(1); }
  const lines = d.entries.map((e) => { const c = pool.get(String(e.cardId)); return { n: e.count, line: `${e.count} ${c.name} #${c.id}`, sup: c.supertype }; });
  const order = { Pokemon: 0, Trainer: 1, Energy: 2 };
  lines.sort((a, b) => (order[a.sup] ?? 9) - (order[b.sup] ?? 9));
  console.log(`✅ 合法：「${name}」共 ${lines.reduce((s, l) => s + l.n, 0)} 張\n`);
  console.log('── 以下可直接貼到 admin「📚 預設牌組」的牌表欄（名稱填「' + name + '」）──');
  for (const l of lines) console.log(l.line);
  process.exit(0);
}

if (has('--list-presets')) {
  for (const d of mod.PRESET_DECKS) console.log(`${d.name}\t${d.id}`);
  process.exit(0);
}

/** 牌組：檔案 ⇒ 用站內管理預組的嚴格解析器（同一份規則，含合法性檢查）；否則找內建預組的名稱或 id。 */
function resolveDeck(spec, label) {
  if (!spec) die(`缺少 --${label}（牌組名稱、id 或牌表檔路徑）`);
  const p = pResolve(spec);
  if (existsSync(p) && statSync(p).isFile()) {
    try { const d = mod.parsePresetText(spec.split(/[\\/]/).pop().replace(/\.[^.]+$/, ''), readFileSync(p, 'utf8'), pool); return { ...d, source: 'file:' + spec }; }
    catch (e) { die(`牌表 ${spec} 解析失敗：${e.message}`); }
  }
  const hits = mod.PRESET_DECKS.filter((d) => d.id === spec || d.name === spec);
  if (hits.length === 1) return { ...hits[0], source: 'preset:' + hits[0].id };
  if (hits.length > 1) die(`「${spec}」對到多副預組，請改用 id：${hits.map((d) => d.id).join('、')}`);
  die(`找不到牌組「${spec}」：不是檔案，也不是內建預組的名稱或 id（用 --list-presets 查）`);
}
/** 牌組內容指紋（依卡片 id 排序）：牌表檔被改過、或預組換了卡，比較時才抓得到。 */
const deckHash = (d) => createHash('sha256').update(JSON.stringify([...d.entries].map((e) => [String(e.cardId), e.count]).sort())).digest('hex').slice(0, 16);
const deckA = resolveDeck(arg('--a'), 'a');
const deckB = resolveDeck(arg('--b'), 'b');

const GAMES = Number(arg('--games', 100));
const SEED0 = Number(arg('--seed', 1));
const FIRST = arg('--first', 'alt');
const LOG = arg('--log', 'none');
const MAX_STEPS = Number(arg('--max-steps', 20000));
const OUT = arg('--out', null);
const LOG_GAMES = arg('--log-games', null) ? new Set(arg('--log-games').split(',').map((x) => Number(x.trim()))) : null;
if (!Number.isInteger(GAMES) || GAMES < 1) die('--games 要是正整數');
if (!Number.isInteger(SEED0) || SEED0 < 0) die('--seed 要是 0 以上的整數');
if (!['alt', 'a', 'b'].includes(FIRST)) die('--first 只能是 alt、a、b');
if (FIRST === 'alt' && GAMES % 2) die('--first alt 時 --games 要是偶數（一個種子打兩場，先後攻各一）');
if (!['none', 'actions', 'full'].includes(LOG)) die('--log 只能是 none、actions、full');
if (LOG !== 'none' && !OUT) die('要寫 log 請同時給 --out 資料夾');

// ─────────────────────────────────────────────────────────────────────────────
// 2. 版本標示（哪個版本的程式跑出這個數字）
// ─────────────────────────────────────────────────────────────────────────────
const git = (...a) => { try { return execFileSync('git', ['-C', ROOT, ...a], { maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8').trim(); } catch { return null; } };
/** 「AI」＝ src/lib/game/ai*.ts 加上 static/ai-playbooks/*.json（打法表）。改了任何一個，指紋就會變。 */
const isAiFile = (rel) => /^src\/lib\/game\/ai[^/]*\.ts$/.test(rel) || /^static\/ai-playbooks\/[^/]+\.json$/.test(rel);
/** 內容指紋：換行統一成 \n 再算（Windows 的 git 會把檔案轉成 \r\n，同一個 commit 在兩種機器上才會得到同一個指紋）。 */
function hashFiles(rels) {
  const h = createHash('sha256');
  for (const r of [...rels].sort()) {
    h.update(r + '\0');
    try { h.update(readFileSync(join(ROOT, r), 'utf8').replace(/\r\n/g, '\n')); } catch { h.update('(missing)'); }
    h.update('\0');
  }
  return h.digest('hex').slice(0, 16);
}
/** 列出某資料夾的檔案：已追蹤＋還沒 git add 的新檔，排除 .gitignore 裡的雜檔（.DS_Store、暫存檔…）。沒有 git 就退回直接掃。 */
function listFiles(dir) {
  const out = git('ls-files', '-co', '--exclude-standard', '--', dir);
  if (out != null) return out.split('\n').filter(Boolean).filter((r) => existsSync(join(ROOT, r)));
  const res = [];
  const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const r = d + '/' + e.name; e.isDirectory() ? walk(r) : res.push(r); } };
  if (existsSync(join(ROOT, dir))) walk(dir);
  return res;
}
const workingAiSig = () => hashFiles([...listFiles('src/lib/game'), ...listFiles('static/ai-playbooks')].filter(isAiFile));
/** 「引擎與卡表」＝ src/ 與 static/cards/ 裡 AI 以外的全部檔案。改前改後這個指紋必須相同，勝率差才能算在 AI 頭上。 */
const engineSig = () => hashFiles([...listFiles('src'), ...listFiles('static/cards')].filter((r) => !isAiFile(r)));
const META = {
  tool: 'sim-batch v2',
  commit: git('rev-parse', 'HEAD'),
  dirty: (git('status', '--porcelain', '--', 'src', 'static') ?? '') !== '',   // 工作樹的 src／static 有沒有未提交的改動
  aiSigA: workingAiSig(),
  engineSig: engineSig(),
  toolSig: hashFiles(['scripts/sim/sim-batch.mjs', 'scripts/lib/ai-sim-harness.mjs']),   // 量尺本身的版本
  oppAi: OPP_AI === 'same' ? 'same（同 A：工作樹）' : `${OPP_AI}（${git('rev-parse', OPP_AI) ?? '?'}）`,
  oppAiSha: OPP_AI === 'same' ? 'same' : (git('rev-parse', OPP_AI) ?? null),
  maxSteps: MAX_STEPS,
  noPlaybook: has('--no-playbook'),
  node: process.version,
  args: argv.join(' '),
  networkBlocked: true,
  decks: { A: { name: deckA.name, source: deckA.source, entriesHash: deckHash(deckA) }, B: { name: deckB.name, source: deckB.source, entriesHash: deckHash(deckB) } },
  firstMode: FIRST, games: GAMES, seed: SEED0,
};

// ─────────────────────────────────────────────────────────────────────────────
// 3. 跑一場（含 log 收集）
// ─────────────────────────────────────────────────────────────────────────────
// ── 打法表：正式站開 AI 對戰時，依「AI 那一側的牌組」載入適用的表（prepareAIPlaybook）。練習場照做，而且雙方各自一份 ──
//   打法表是模組層級的單例 ⇒ 每次輪到某一側要決策前，先把那一側的表設進去（同一個模組被雙方共用時也不會串）。
function loadPlaybookFor(deck, side) {
  const ns = side === 'new' ? mod.pbNew : mod.pbOld;   // 該版的 ai-playbook 模組（舊版可能沒有）
  const keys = ns?.KNOWN_PLAYBOOK_KEYS, applies = ns?.playbookApplies, usable = ns?.isUsablePlaybook;
  if (!keys || !applies || !usable) return null;   // 那一版還沒有打法表機制 ⇒ 照它當時的行為：不載入
  const names = new Set(deck.entries.map((e) => pool.get(String(e.cardId))?.name).filter(Boolean));
  for (const key of keys) {
    let txt = null;
    if (side === 'new') { const f = join(ROOT, 'static/ai-playbooks', key + '.json'); if (existsSync(f)) txt = readFileSync(f, 'utf8'); }
    else txt = git('show', `${OPP_AI}:static/ai-playbooks/${key}.json`);   // 對手 AI 釘版 ⇒ 打法表也用那一版的
    if (!txt) continue;
    let pb; try { pb = JSON.parse(txt); } catch { die(`打法表 ${key}.json 不是合法 JSON`); }
    if (!usable(pb)) die(`打法表 ${key}.json 格式不符（isUsablePlaybook 不接受）`);
    if (applies(pb, names)) return { key, pb };
  }
  return null;
}
const NO_PB = has('--no-playbook');   // 比較「有表／沒表」用：雙方都不載入打法表
const pbA = NO_PB ? null : loadPlaybookFor(deckA, 'new');
const pbB = NO_PB ? null : loadPlaybookFor(deckB, OPP_AI === 'same' ? 'new' : 'old');
const aiA = (st, idx) => { mod.pbNew?.setPlaybook?.(pbA?.pb ?? null); return mod.aiNew(st, pool, idx); };
const aiB = OPP_AI === 'same'
  ? (st, idx) => { mod.pbNew?.setPlaybook?.(pbB?.pb ?? null); return mod.aiNew(st, pool, idx); }
  : (st, idx) => { mod.pbOld?.setPlaybook?.(pbB?.pb ?? null); return mod.aiOld(st, pool, idx); };
META.playbooks = { A: pbA?.key ?? null, B: pbB?.key ?? null };

/** 第 i 場（0 起算）的種子與先攻方。alt：同一個種子連打兩場，先攻方 A、B 各一。 */
function plan(i) {
  if (FIRST === 'alt') return { seed: SEED0 + Math.floor(i / 2), first: i % 2 };
  return { seed: SEED0 + i, first: FIRST === 'a' ? 0 : 1 };
}

const nameOf = (cardId) => pool.get(String(cardId))?.name ?? String(cardId);
/** 依 iid 在動作前的盤面找到那張卡，讓 log 看得懂「打了哪張」。 */
function findIid(st, iid) {
  for (const [pi, p] of st.players.entries()) {
    const zones = { hand: p.hand, deck: p.deck, discard: p.discard, prizes: p.prizes, bench: p.bench, active: p.active ? [p.active] : [] };
    for (const [z, arr] of Object.entries(zones)) {
      for (const c of arr) {
        if (c.iid === iid) return { owner: pi, zone: z, name: nameOf(c.cardId) };
        for (const e of [...(c.energyAttached ?? []), ...(c.toolAttached ? [c.toolAttached] : []), ...(c.extraTools ?? [])]) if (e.iid === iid) return { owner: pi, zone: z + '(附加)', name: nameOf(e.cardId) };
      }
    }
  }
  return null;
}
function describe(st, act) {
  const out = { ...act };
  for (const k of ['iid', 'targetIid', 'energyIid', 'toolIid', 'benchIid', 'fromIid', 'toIid']) if (typeof act[k] === 'string') out[k + 'Card'] = findIid(st, act[k]);
  if (Array.isArray(act.selectedIids)) out.selectedCards = act.selectedIids.map((x) => findIid(st, x) ?? x);
  if (act.type === 'ATTACK' && st.players[st.activePlayerIndex]?.active) {
    const inst = st.players[st.activePlayerIndex].active;
    out.attackName = mod.getEffectiveAttacks(st, inst, pool)?.[act.attackIndex]?.atk?.name ?? null;
  }
  return out;
}
const pokeView = (st, c) => c && ({ name: nameOf(c.cardId), hp: mod.getEffectiveHP(c, pool, st), damage: c.damage ?? 0,
  energy: (c.energyAttached ?? []).map((e) => nameOf(e.cardId)), tools: [c.toolAttached, ...(c.extraTools ?? [])].filter(Boolean).map((t) => nameOf(t.cardId)),
  status: [c.status, c.secondaryStatus, c.tertiaryStatus].filter(Boolean) });
/** 盤面快照（離線分析用，雙方資訊全開）。 */
function snapshot(st) {
  return {
    turn: st.turn, phase: st.phase, turnPhase: st.turnPhase, activePlayer: st.activePlayerIndex,
    stadium: st.stadium ? nameOf(st.stadium.cardId) : null,
    pending: st.pendingSelection ? { type: st.pendingSelection.type, actor: st.pendingSelection.actorIdx, effectKey: st.pendingSelection.effectKey ?? null } : null,
    players: st.players.map((p) => ({
      active: pokeView(st, p.active), bench: p.bench.map((c) => pokeView(st, c)),
      hand: p.hand.map((c) => nameOf(c.cardId)), deck: p.deck.length, discard: p.discard.length, prizesLeft: p.prizes.length,
    })),
  };
}

function runOne(i, wantLog) {
  const { seed, first } = plan(i);
  const steps = [];
  const h = createHash('sha256');
  const onStep = (prev, act, next, actor) => {
    h.update(JSON.stringify([actor, act]));   // 動作序列雜湊（重現性比對用）
    if (!wantLog) return;
    // ⚠ 這裡的任何錯誤都只記在這一步（logError），不可以讓整場或整批中止（harness 會把觀察點的錯誤往外拋）
    const row = { step: steps.length + 1, turn: prev.turn, actor: actor === 0 ? 'A' : 'B' };
    const errs = [];
    try { row.action = describe(prev, act); } catch (e) { row.action = act; errs.push('describe: ' + e.message); }
    // 引擎自己的中文訊息（這一步新增的）。卡名前後有 \ue100 iid \ue101 卡名 \ue102 的點擊標記 ⇒ 只留卡名
    try { row.engineLog = next.log.slice(prev.log.length).map((l) => String(l.message).replace(/\ue100[^\ue101]*\ue101([^\ue102]*)\ue102/g, '$1')); }
    catch (e) { row.engineLog = []; errs.push('engineLog: ' + e.message); }
    if (LOG === 'full') { try { row.after = snapshot(next); } catch (e) { errs.push('snapshot: ' + e.message); } }
    if (errs.length) row.logError = errs.join('；');
    steps.push(row);
  };
  // 每局開頭：把跨局殘留的 AI 快取歸零；Date.now 換成由種子決定的假時鐘（少數卡用時間產生 iid，不換的話同種子會不同）
  mod.__resetGustNew?.(); mod.__resetGustOld?.();
  const realNow = Date.now;
  let tick = 1_700_000_000_000 + seed * 1_000_000;
  Date.now = () => tick++;
  let r;
  try { r = playGame({ mod, pool, decks: [deckA, deckB], agents: [aiA, aiB], seed, firstPlayer: first, maxSteps: MAX_STEPS, onStep }); }
  finally { Date.now = realNow; }
  const res = {
    game: i + 1, seed, first: first === 0 ? 'A' : 'B',
    winner: r.outcome === 'ended' && r.winner != null ? (r.winner === 0 ? 'A' : 'B') : null,
    outcome: r.outcome, reason: r.reason ?? null, turns: r.turns, steps: r.steps,
    error: r.error ?? null, actionsHash: h.digest('hex').slice(0, 16),
  };
  return { res, steps };
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. 重現性自檢
// ─────────────────────────────────────────────────────────────────────────────
if (has('--verify-repro')) {
  const k = Math.min(10, GAMES);
  let bad = 0;
  // 第一輪照順序跑、第二輪倒著跑：順序不同結果也要一樣 ⇒ 證明沒有跨局殘留（批次第 i 場＝單獨重跑第 i 場）
  const first = Array.from({ length: k }, (_, i) => runOne(i, false).res);
  const second = [];
  for (let i = k - 1; i >= 0; i--) second[i] = runOne(i, false).res;
  for (let i = 0; i < k; i++) {
    const x = first[i], y = second[i];
    const same = x.actionsHash === y.actionsHash && x.winner === y.winner && x.turns === y.turns;
    if (!same) bad++;
    console.log(`  第 ${i + 1} 場（種子 ${x.seed}、${x.first} 先攻）：${same ? '✅ 一致' : '❌ 不一致'} ${x.actionsHash} / ${y.actionsHash}`);
  }
  console.log(bad ? `❌ 重現性失敗：${bad}/${k} 場不一致` : `✅ 重現性通過：${k} 場兩次完全一致`);
  process.exit(bad ? 2 : 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// 5. 批次
// ─────────────────────────────────────────────────────────────────────────────
if (OUT) mkdirSync(join(OUT, 'games'), { recursive: true });
const results = [];
const t0 = Date.now();
for (let i = 0; i < GAMES; i++) {
  const wantLog = LOG !== 'none' && (!LOG_GAMES || LOG_GAMES.has(i + 1));
  const { res, steps } = runOne(i, wantLog);
  results.push(res);
  if (wantLog) {
    writeFileSync(join(OUT, 'games', `game-${String(i + 1).padStart(4, '0')}.json`),
      JSON.stringify({ meta: { ...META, logLevel: LOG }, result: res, steps }, null, 1));
  }
  if ((i + 1) % 50 === 0 || i + 1 === GAMES) process.stderr.write(`  ${i + 1}/${GAMES} 場（${((Date.now() - t0) / 1000).toFixed(0)} 秒）\n`);
}

// 彙總：勝率只算有分出勝負的場次；未分出（平手、卡住、例外、步數上限）另列
function tally(rows) {
  const decided = rows.filter((r) => r.winner);
  const wA = decided.filter((r) => r.winner === 'A').length;
  const [lo, hi] = decided.length ? wilson(wA, decided.length) : [NaN, NaN];
  return { games: rows.length, decided: decided.length, winsA: wA, winsB: decided.length - wA,
    winRateA: decided.length ? wA / decided.length : null, ci95A: [lo, hi],
    avgTurns: decided.length ? decided.reduce((s, r) => s + r.turns, 0) / decided.length : null };   // 只算分出勝負的場次
}
const anomalies = results.filter((r) => !r.winner).map((r) => ({ game: r.game, seed: r.seed, outcome: r.outcome, error: r.error }));
const summary = {
  meta: META,
  total: tally(results),
  aFirst: tally(results.filter((r) => r.first === 'A')),
  bFirst: tally(results.filter((r) => r.first === 'B')),
  anomalies: { count: anomalies.length, byOutcome: anomalies.reduce((m, a) => ((m[a.outcome] = (m[a.outcome] ?? 0) + 1), m), {}), list: anomalies.slice(0, 50) },
  seconds: (Date.now() - t0) / 1000,
  games: results,
};
const pctS = (x) => (x == null || !Number.isFinite(x) ? '—' : (x * 100).toFixed(1) + '%');
console.log(`\n${deckA.name}（A）vs ${deckB.name}（B）｜${GAMES} 場｜種子 ${SEED0} 起｜先攻 ${FIRST}｜B 的 AI：${META.oppAi}`);
console.log(`commit ${META.commit?.slice(0, 8) ?? '?'}${META.dirty ? '（工作樹有未提交改動）' : ''}｜A 的 AI 指紋 ${META.aiSigA}｜引擎指紋 ${META.engineSig}｜Node ${process.version}`);
if (META.playbooks.A || META.playbooks.B) console.log(`打法表：A ${META.playbooks.A ?? '無'}、B ${META.playbooks.B ?? '無'}`);
const line = (label, t) => console.log(`  ${label}：A 勝 ${t.winsA}／${t.decided}＝${pctS(t.winRateA)}（95% 區間 ${pctS(t.ci95A[0])}～${pctS(t.ci95A[1])}），平均 ${t.avgTurns?.toFixed(1) ?? '—'} 回合`);
line('全部', summary.total); line('A 先攻', summary.aFirst); line('B 先攻', summary.bFirst);
console.log(`  未分出勝負：${anomalies.length} 場 ${JSON.stringify(summary.anomalies.byOutcome)}｜耗時 ${summary.seconds.toFixed(0)} 秒`);
if (OUT) { writeFileSync(join(OUT, 'summary.json'), JSON.stringify(summary, null, 1)); console.log(`  已寫出 ${join(OUT, 'summary.json')}`); }
