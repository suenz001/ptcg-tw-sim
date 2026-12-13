// ⭐v6.721（server v2.04）公開 /api/tournament/champions 加上系統判斷的牌組原型（站長 2026-12-13，供小秘書自動發文）。
//   用真的 Express 掛上「出貨碼本尊」：本版前置區塊（哨兵 v204-champions-archetype）、原本的 champions 端點、
//   admin 奪冠報告 /api/admin/champion-report，以及分類用的 deckToSets／deckMatchesRule／ruleStrictness／ruleRank／classifyDeck／_detectCutPlacements
//   （全部用 acorn 從 server_admin_patch.js 抽出來，一個字都不改），接假 Mongo 實跑。
//   A 加了 championArchetype／top4，原有欄位逐一不變（向下相容）
//   B 判斷結果與 admin 奪冠報告完全一致（同一套邏輯，不是另寫一份）
//   C 只給公開名稱與原型：沒有 uid、email
//   D 負擔：每類只算最近 10 場；第二次請求零歸檔查詢（快取）；同時請求合併
//   E 補欄位失敗（卡名對照還沒載入）⇒ 原樣送出、200
//   F 錦標賽區塊沒動（原端點逐字等於 v6.720）；HEAD-FAIL：v6.720 沒有這兩個欄位
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const acorn = require('acorn');
const express = require('express');

let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
import { normEol } from './lib/eol-agnostic.mjs';
const norm = normEol;   // 行尾中性（v6.377 C-9 掃描器要求在讀檔處收斂）
const CUR_SAP = normEol(readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8'));
let BASE_SAP = null;
try { BASE_SAP = norm(execFileSync('git', ['show', '69b59b7c:oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })); } catch { BASE_SAP = null; }

function walk(n, f) { if (!n || typeof n.type !== 'string') return; f(n); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, f)); else if (v && typeof v.type === 'string') walk(v, f); } }
function extract(src) {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true });
  const routes = {}; const fns = {};
  const WANT = new Set(['deckToSets', 'deckMatchesRule', 'ruleStrictness', 'ruleRank', 'classifyDeck', '_detectCutPlacements']);
  walk(ast, (n) => {
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'app' && n.callee.property.name === 'get'
      && n.arguments[0] && n.arguments[0].type === 'Literal') {
      const last = n.arguments[n.arguments.length - 1];
      const key = String(n.arguments[0].value);
      if (!routes[key] && last && /Function/.test(last.type)) routes[key] = src.slice(last.start, last.end);
    }
    if (n.type === 'FunctionDeclaration' && n.id && WANT.has(n.id.name) && !fns[n.id.name]) fns[n.id.name] = src.slice(n.start, n.end);
  });
  const TAG = 'v204-champions-archetype';
  const bs = src.indexOf('    // >>> ' + TAG + '\n'), be = src.indexOf('    // <<< ' + TAG + '\n');
  return { routes, fns, block: bs >= 0 && be > bs ? src.slice(bs, be) : '' };
}
const CUR = extract(CUR_SAP);
const BASE = BASE_SAP ? extract(BASE_SAP) : null;
chk('Z0 抽得到本版區塊、champions、奪冠報告與六支分類函式', CUR.block.length > 2000 && CUR.routes['/api/tournament/champions'] && CUR.routes['/api/admin/champion-report'] && Object.keys(CUR.fns).length === 6);
chk('F1 原本的 champions 端點、奪冠報告、分類函式逐字等於 v6.720（錦標賽區塊沒動）', !BASE || (['/api/tournament/champions', '/api/admin/champion-report'].every((k) => CUR.routes[k] === BASE.routes[k])
  && Object.keys(CUR.fns).every((k) => CUR.fns[k] === BASE.fns[k])));
chk('F2 區塊裡沒有「註冊 GET＋錦標賽路徑」字面（TAIL_ANCHOR 不會被往前拉）', CUR.block && !CUR.block.includes("app.get('/api/tournament"));

// ── S：自由識別字掃描（審查 P1：區塊用到別的 IIFE 裡的名稱，正式站會 ReferenceError 而被吞掉）──
//   區塊裡用到、但沒有在區塊自己宣告的名稱，必須在「包住區塊的那個函式」自己這一層宣告過（不含更深的巢狀函式），或是內建全域。
function freeNamesCheck(src, tag) {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true, locations: false });
  const bs = src.indexOf('    // >>> ' + tag + '\n'), be = src.indexOf('    // <<< ' + tag + '\n');
  if (bs < 0 || be < 0) return { ok: false, why: '找不到區塊' };
  const isFn = (n) => /Function/.test(n.type);
  // 1) 包住區塊的所有外層函式（作用域鏈）
  const ancestors = [];
  walk(ast, (n) => { if (isFn(n) && n.start < bs && n.end > be) ancestors.push(n); });
  if (!ancestors.length) return { ok: false, why: '找不到外層函式' };
  // 2) 外層函式「這一層」的宣告（不進入巢狀函式）
  const outer = new Set();
  const collectDecl = (n, set) => {
    if (n.type === 'VariableDeclarator') addPat(n.id, set);
    if (n.type === 'FunctionDeclaration' && n.id) set.add(n.id.name);
    if (n.type === 'ClassDeclaration' && n.id) set.add(n.id.name);
  };
  function addPat(p, set) { if (!p) return; if (p.type === 'Identifier') set.add(p.name); else if (p.type === 'ObjectPattern') p.properties.forEach((x) => addPat(x.value || x.argument, set)); else if (p.type === 'ArrayPattern') p.elements.forEach((x) => addPat(x, set)); else if (p.type === 'RestElement') addPat(p.argument, set); else if (p.type === 'AssignmentPattern') addPat(p.left, set); }
  // ⭐（複審 P3）區塊作用域：BlockStatement／for／switch／catch 若「沒有包住本區塊」，裡面的 let／const／class／函式宣告讀不到，只有 var 算整個函式。
  const BLOCKY = new Set(['BlockStatement', 'ForStatement', 'ForInStatement', 'ForOfStatement', 'SwitchStatement', 'CatchClause', 'StaticBlock']);
  for (const encl of ancestors) {
    (function shallow(n, lexicalOk) {
      if (!n || typeof n.type !== 'string') return;
      if (isFn(n)) { if (lexicalOk && n.type === 'FunctionDeclaration' && n.id) outer.add(n.id.name); return; }   // 巢狀函式裡的宣告讀不到
      if (n !== encl.body && BLOCKY.has(n.type)) lexicalOk = lexicalOk && n.start <= bs && n.end >= be;
      if (n.type === 'VariableDeclaration') { if (n.kind === 'var' || lexicalOk) n.declarations.forEach((d) => addPat(d.id, outer)); }
      else if (lexicalOk) collectDecl(n, outer);
      for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => shallow(x, lexicalOk)); else if (v && typeof v.type === 'string') shallow(v, lexicalOk); }
    })(encl.body, true);
    for (const p of encl.params || []) addPat(p, outer);
  }
  // 外層函式之外更外層（模組層）的宣告也算（例如 require／module 層 const）
  const top = new Set();
  for (const st of ast.body) { collectDecl(st, top); if (st.type === 'VariableDeclaration') st.declarations.forEach((d) => addPat(d.id, top)); }
  // 3) 區塊內的宣告與用到的名稱
  const inner = new Set(), used = new Set();
  walk(ast, (n) => {
    if (n.start < bs || n.end > be) return;
    collectDecl(n, inner);
    if (isFn(n)) { (n.params || []).forEach((p) => addPat(p, inner)); if (n.id) inner.add(n.id.name); }
    if (n.type === 'CatchClause' && n.param) addPat(n.param, inner);
  });
  walk(ast, (n) => {
    if (n.start < bs || n.end > be) return;
    if (n.type === 'MemberExpression' && !n.computed) n.property._skip = true;
    if (n.type === 'Property' && !n.computed) n.key._skip = true;
    if (n.type === 'Identifier' && !n._skip) used.add(n.name);
  });
  // app、db、require 由宿主 server.js 提供（本補丁是接在宿主檔案後面執行的，全檔各處都直接用 app／db）
  const GLOBALS = new Set(['app', 'db', 'require', 'console', 'Date', 'Map', 'Set', 'WeakMap', 'Promise', 'Number', 'String', 'Array', 'Object', 'JSON', 'Error', 'Math', 'setInterval', 'setTimeout', 'clearInterval', 'clearTimeout', 'undefined', 'Symbol', 'Boolean', 'RegExp', 'isFinite', 'parseInt', 'encodeURIComponent']);
  const free = [...used].filter((x) => !inner.has(x) && !GLOBALS.has(x) && !outer.has(x) && !top.has(x));
  return { ok: free.length === 0, why: '讀不到的名稱：' + free.join(', ') };
}
{
  const r204 = freeNamesCheck(CUR_SAP, 'v204-champions-archetype');
  chk('S1 ⭐ v204 區塊用到的名稱，在正式伺服器的作用域裡都讀得到（沒有別的 IIFE 裡的 helper）', r204.ok, r204.why);
  const r202 = freeNamesCheck(CUR_SAP, 'v202-replay-opp-lock');
  chk('S2 v202 區塊（回放鎖）同樣檢查', r202.ok, r202.why);
  // 正對照：把 v204 區塊改回直接呼叫 getCardNameMap（審查抓到的寫法）必須被掃出來
  const bad = CUR_SAP.replace('const nameMap = await H.getCardNameMap();', 'const nameMap = await getCardNameMap();');
  const rb = freeNamesCheck(bad, 'v204-champions-archetype');
  chk('S3 正對照：直接呼叫另一個 IIFE 的 getCardNameMap 會被掃出來', bad !== CUR_SAP && !rb.ok && /getCardNameMap/.test(rb.why), rb.why);
  // 正對照（複審 P3）：外層函式裡「兄弟 if 區塊」宣告的 const，本區塊引用它必須被掃出來；同一個名字改成 var 就讀得到
  const anchor = '    // >>> v204-champions-archetype\n';
  const sib = (kind) => CUR_SAP.replace(anchor, '    if (Date.now() < 0) { ' + kind + ' __SIB_X__ = 1; }\n' + anchor)
    .replace('const _caArchives = db.collection(\'tournamentArchives\');', 'const _caArchives = db.collection(\'tournamentArchives\'); void __SIB_X__;');
  const rs = freeNamesCheck(sib('const'), 'v204-champions-archetype');
  chk('S4 正對照：兄弟區塊裡的 const 讀不到，會被掃出來', !rs.ok && /__SIB_X__/.test(rs.why), rs.why);
  const rv = freeNamesCheck(sib('var'), 'v204-champions-archetype');
  chk('S5 對照：同樣的名字改成 var（函式作用域）就讀得到，不誤報', rv.ok, rv.why);
}

// ── 假 Mongo ──
function match(doc, f) {
  for (const [k, v] of Object.entries(f || {})) {
    const d = doc[k] === undefined ? null : doc[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if ('$ne' in v && d === v.$ne) return false;
      if ('$in' in v && !v.$in.includes(d)) return false;
      if ('$gte' in v && !(d >= v.$gte)) return false;
      continue;
    }
    if (d !== v) return false;
  }
  return true;
}
function coll(name, docs, Q) {
  return {
    async findOne(f) { Q[name] = (Q[name] || 0) + 1; const d = docs.find((x) => match(x, f)); return d ? JSON.parse(JSON.stringify(d)) : null; },
    find(f) {
      Q[name] = (Q[name] || 0) + 1;
      let res = docs.filter((x) => match(x, f)).map((d) => JSON.parse(JSON.stringify(d)));
      const cur = {
        sort(s) { const [k, dir] = Object.entries(s || {})[0] || []; if (k) res.sort((a, b) => ((a[k] > b[k]) - (a[k] < b[k])) * (dir < 0 ? -1 : 1)); return cur; },
        limit(n) { res = res.slice(0, n); return cur; },
        async toArray() { return res; },
        [Symbol.asyncIterator]() { let i = 0; return { next: async () => (i < res.length ? { value: res[i++], done: false } : { value: undefined, done: true }) }; },
      };
      return cur;
    },
  };
}

// ── 資料：卡名、規則、歸檔、冠軍 ──
// 卡池（＝伺服器的 tournament-pool.json 形狀）；卡名對照由它導出（正式機也是同一份）
const card = (name, supertype, subtype, mark) => ({ name, supertype, subtype, regulationMark: mark, imageUrl: 'https://img.test/' + encodeURIComponent(name) + '-' + mark + '.png' });
const POOL = {
  1: card('噴火龍ex', 'Pokemon', 'ex', 'H'), 101: card('噴火龍ex', 'Pokemon', 'ex', 'J'),
  2: card('沙奈朵ex', 'Pokemon', 'ex', 'H'), 3: card('密勒頓ex', 'Pokemon', 'ex', 'H'), 4: card('基本火能量', 'Energy', 'Basic', 'H'),
  5: card('多龍巴魯托ex', 'Pokemon', 'ex', 'H'), 6: card('火恐龍', 'Pokemon', 'Stage1', 'H'), 106: card('火恐龍', 'Pokemon', 'Stage1', 'G'),
  7: card('神奇糖果', 'Trainer', 'Item', 'H'), 8: card('小火龍', 'Pokemon', 'Basic', 'I'), 9: card('大比鳥ex', 'Pokemon', 'ex', 'I'),
  10: card('老大的指令', 'Trainer', 'Supporter', 'H'),
};
const NAMES = new Map(Object.entries(POOL).map(([k, c]) => [String(k), c.name]));
const POOL_PATH = '/opt/ptcg/api/tournament/tournament-pool.json';
const fakeRequire = (p) => { if (p === POOL_PATH) return POOL; throw new Error('Cannot find module ' + p); };
const RULES = [
  // 必須包含：訓練家、1 階、ex、基本寶可夢、支援者，再加 includeIds 指定的大比鳥ex ⇒ 代表卡應排成 ex、ex、寶可夢、寶可夢
  { _id: 'r1', name: '噴火龍ex', includes: ['神奇糖果', '火恐龍', '噴火龍ex', '小火龍', '老大的指令'], includeIds: ['9'], enabled: true, priority: 100 },
  { _id: 'r2', name: '沙奈朵ex', includes: ['沙奈朵ex'], enabled: true, priority: 100 },
  { _id: 'r3', name: '密勒頓ex', includes: ['密勒頓ex'], enabled: true, priority: 100 },
  { _id: 'r4', name: '停用的規則', includes: ['基本火能量'], enabled: false, priority: 1 },
];
const deck = (...ids) => ids.map((id) => ({ cardId: id, count: 4 }));
function seArchive(eventId, community) {
  // 8 人單淘汰：P1 冠軍、P2 亞軍、P3／P4 四強、P5～P8 八強
  const P = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8'].map((u) => u + '-' + eventId);
  // 冠軍是 P2（索引 1）：四強集合裡冠軍不在第一個 ⇒ 驗「冠軍排第一」真的有作用
  //   冠軍牌組放的是 H 標的噴火龍ex（1，不是卡池編號較大的 J 標 101）與 G 標的火恐龍（106）⇒ 代表卡要用牌組裡實際放的印刷
  const decks = { 0: deck('2'), 1: deck('1', '7', '106', '8', '10', '9', '4'), 2: deck('3', '4'), 3: deck('5'), 4: deck('1'), 5: deck('2'), 6: deck('3'), 7: deck('4') };
  const m = (round, idx, a, b, w) => ({ round, idx, p1uid: P[a], p1name: 'n' + a, p2uid: P[b], p2name: 'n' + b, winnerUid: P[w], status: 'done', bye: false });
  return {
    _id: 'arch_' + eventId, eventId, eventName: '網站賽 ' + eventId, championUid: P[1], championName: 'n1', communityEvent: !!community,
    finishedAt: 1000, startedAt: 900, playerCount: 8, format: 'single-elim',
    players: P.map((uid, i) => ({ uid, name: '玩家' + i, email: 'p' + i + '@mail.test', deckName: '自取名字' + i, deckEntries: decks[i] })),
    matches: [m(1, 0, 0, 4, 0), m(1, 1, 1, 5, 1), m(1, 2, 2, 6, 2), m(1, 3, 3, 7, 3), m(2, 0, 0, 2, 0), m(2, 1, 1, 3, 1), m(3, 0, 0, 1, 1)],
  };
}
function seed() {
  const archives = [], champs = [];
  for (let i = 0; i < 12; i++) { const id = 'evtO' + String(i).padStart(2, '0'); archives.push(seArchive(id, false)); champs.push({ _id: 'c_' + id, eventId: id, eventName: '網站賽 ' + id, championName: '玩家0', deckName: '劍盾最靚的妹', playerCount: 8, finishedAt: 2000 - i, startedAt: 1900 - i }); }
  for (let i = 0; i < 11; i++) { const id = 'evtC' + String(i).padStart(2, '0'); archives.push(seArchive(id, true)); champs.push({ _id: 'c_' + id, eventId: id, eventName: '社群賽 ' + id, championName: '玩家0', deckName: '我的牌', playerCount: 8, finishedAt: 1500 - i, startedAt: 1400 - i, communityEvent: true }); }
  return { archives, champs };
}

async function start(EX, opt = {}) {
  const Q = {}; const S = seed();
  const C = { tournamentArchives: coll('TARCHIVE', S.archives, Q), tournamentChampions: coll('TCHAMPS', S.champs, Q), deckRules: coll('TRULES', RULES, Q) };
  const db = { collection: (n) => { if (!C[n]) throw new Error('未預期的 collection ' + n); return C[n]; } };
  const app = express();
  app.locals = {};
  const nameState = { ready: opt.namesReady !== false };
  const getCardNameMap = async () => (nameState.ready ? NAMES : new Map());
  const fnSrc = Object.values(EX.fns).join('\n');
  const H = new Function('app', 'db', 'getCardNameMap', 'TRULES', fnSrc + '\napp.locals._detectCutPlacements = _detectCutPlacements;\nreturn { deckToSets, classifyDeck };')(app, db, getCardNameMap, C.deckRules);
  // ⭐（審查 P1）正式伺服器上，分類 helper 在另一個 IIFE 裡，本區塊只能從 app.locals._deckRuleHelpers 取（伺服器 2927 行登記）。
  //   ⇒ 這裡照正式環境的樣子登記，區塊執行時「只」給它作用域裡真的有的 app、db、require，不再注入任何 helper 名稱（否則就是安慰劑）。
  app.locals._deckRuleHelpers = { getCardNameMap, deckToSets: H.deckToSets, classifyDeck: H.classifyDeck };
  if (EX.block) new Function('app', 'db', 'require', '"use strict";\n' + EX.block)(app, db, fakeRequire);
  const env = { TCHAMPS: C.tournamentChampions, TARCHIVE: C.tournamentArchives, TRULES: C.deckRules, getCardNameMap, classifyDeck: H.classifyDeck, deckToSets: H.deckToSets, app, db };
  const mk = (src) => new Function('env', 'const {' + Object.keys(env).join(',') + '} = env; return (' + src + ');')(env);
  app.get('/api/tournament/champions', mk(EX.routes['/api/tournament/champions']));
  app.get('/api/admin/champion-report', mk(EX.routes['/api/admin/champion-report']));
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = 'http://127.0.0.1:' + srv.address().port;
  const get = async (p) => { const r = await fetch(base + p); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* */ } return { status: r.status, j, text }; };
  return { get, Q, reset: () => { for (const k of Object.keys(Q)) delete Q[k]; }, close: () => new Promise((r) => srv.close(r)) };
}

// ── 本版 ──
const s = await start(CUR);
try {
  const r = await s.get('/api/tournament/champions');
  const cs = (r.j && r.j.champions) || [];
  chk('A1 回應 200、冠軍 23 筆（官方 12＋社群 11）', r.status === 200 && cs.length === 23, r.status + ' ' + cs.length);
  const c0 = cs[0] || {};
  chk('A2 ⭐ 冠軍牌組原型＝系統判斷（噴火龍ex），不是玩家自取的「劍盾最靚的妹」', c0.championArchetype === '噴火龍ex' && c0.deckName === '劍盾最靚的妹', JSON.stringify(c0));
  chk('A3 四強：冠軍排第一，四位都有公開名稱與原型', Array.isArray(c0.top4) && c0.top4.length === 4 && c0.top4[0].displayName === '玩家1' && c0.top4[0].archetype === '噴火龍ex'
    && JSON.stringify(c0.top4.slice(1).map((x) => x.displayName + ':' + x.archetype).sort()) === JSON.stringify(['玩家0:沙奈朵ex', '玩家2:密勒頓ex', '玩家3:null'].sort()), JSON.stringify(c0.top4));
  chk('A4 原型判斷不到 ⇒ null；停用的規則不算（玩家2 若算進停用規則會被判成別的）', c0.top4 && c0.top4.some((x) => x.displayName === '玩家3' && x.archetype === null && x.repCards.length === 0)
    && c0.top4.some((x) => x.displayName === '玩家2' && x.archetype === '密勒頓ex'));
  // R：代表卡
  const rc = c0.championRepCards || [];
  chk('R1 ⭐ 代表卡排序：ex 寶可夢優先 → 其他寶可夢 → 其餘；同類照規則順序；最多 4 張', JSON.stringify(rc.map((x) => x.name)) === JSON.stringify(['噴火龍ex', '大比鳥ex', '火恐龍', '小火龍']), JSON.stringify(rc.map((x) => x.name)));
  chk('R2 ⭐ 印刷版本用冠軍牌組裡實際放的那張（噴火龍ex 用 1 不用 101、火恐龍用 106）', rc[0] && rc[0].cardId === '1' && rc[2] && rc[2].cardId === '106', JSON.stringify(rc));
  chk('R3 每張代表卡都有 name／cardId／imageUrl 三個欄位，imageUrl 取自卡池', rc.length === 4 && rc.every((x) => Object.keys(x).sort().join(',') === 'cardId,imageUrl,name' && x.imageUrl === POOL[x.cardId].imageUrl));
  chk('R4 四強裡冠軍那筆的代表卡＝championRepCards', JSON.stringify(c0.top4[0].repCards) === JSON.stringify(rc));
  chk('R5 只有寶可夢以外的必放卡時也照規則順序（沙奈朵ex 單卡規則）', c0.top4.some((x) => x.displayName === '玩家0' && JSON.stringify(x.repCards.map((y) => y.cardId)) === JSON.stringify(['2'])));
  // 原有欄位逐一不變
  const OLD_KEYS = ['id', 'eventId', 'eventName', 'championName', 'deckName', 'playerCount', 'startedAt', 'finishedAt', 'communityEvent'];
  chk('A5 原有欄位一個都沒少、也沒改名', cs.every((c) => OLD_KEYS.every((k) => k in c)) && cs.every((c) => Object.keys(c).filter((k) => !OLD_KEYS.includes(k)).sort().join(',') === 'championArchetype,championRepCards,top4'));
  // B：和 admin 奪冠報告一致
  const rep = await s.get('/api/admin/champion-report');
  const evs = (rep.j && rep.j.events) || [];
  const byEv = new Map(evs.map((e) => [e.eventId, e]));
  const S0 = seed();
  const nameOf = new Map(); for (const a of S0.archives) for (const p of a.players) nameOf.set(p.uid, p.name);
  const computed = cs.filter((c) => c.championArchetype !== null || c.top4.length);
  chk('B1 ⭐ 每一筆有算的冠軍原型都等於 admin 奪冠報告', computed.length === 20 && computed.every((c) => byEv.get(c.eventId) && byEv.get(c.eventId).championArchetype === c.championArchetype), computed.length);
  chk('B2 ⭐ 四強的名單與原型也等於 admin 奪冠報告', computed.every((c) => {
    const e = byEv.get(c.eventId);
    const a = e.top4.map((x) => nameOf.get(x.uid) + ':' + x.archetype).sort().join('|');
    const b = c.top4.map((x) => x.displayName + ':' + x.archetype).sort().join('|');
    return a === b;
  }));
  // C：不洩漏 uid／email
  chk('C1 回應裡沒有任何玩家 uid', !/P\d-evt/.test(r.text));
  chk('C2 回應裡沒有任何 email', !/@mail\.test/.test(r.text));
  chk('C3 四強每筆只有 displayName、archetype、repCards 三個欄位', cs.every((c) => c.top4.every((x) => Object.keys(x).sort().join(',') === 'archetype,displayName,repCards')));
  // D：負擔
  const off = cs.filter((c) => !c.communityEvent), com = cs.filter((c) => c.communityEvent);
  chk('D1 官方賽只算最近 10 場、第 11 場起是 null／[]', off.slice(0, 10).every((c) => c.championArchetype) && off.slice(10).every((c) => c.championArchetype === null && c.top4.length === 0 && c.championRepCards.length === 0));
  chk('D2 社群賽同樣只算最近 10 場', com.slice(0, 10).every((c) => c.championArchetype) && com.slice(10).every((c) => c.championArchetype === null && c.top4.length === 0));
  s.reset();
  await s.get('/api/tournament/champions');
  chk('D3 ⭐ 第二次請求：零歸檔查詢、零規則查詢（快取）', !s.Q.TARCHIVE && !s.Q.TRULES, JSON.stringify(s.Q));
} finally { await s.close(); }
{
  const s2 = await start(CUR);
  try {
    await Promise.all([1, 2, 3].map(() => s2.get('/api/tournament/champions')));
    chk('D4 三個同時進來的請求合併：歸檔只讀 20 次、規則只讀 1 次', s2.Q.TARCHIVE === 20 && s2.Q.TRULES === 1, JSON.stringify(s2.Q));
  } finally { await s2.close(); }
}
{
  const s3 = await start(CUR, { namesReady: false });
  try {
    const r = await s3.get('/api/tournament/champions');
    const cs = (r.j && r.j.champions) || [];
    chk('E1 卡名對照還沒載入 ⇒ 200、原有資料照送、新欄位 null／[]', r.status === 200 && cs.length === 23 && cs.every((c) => c.championArchetype === null && Array.isArray(c.top4) && c.top4.length === 0 && Array.isArray(c.championRepCards) && c.championRepCards.length === 0));
  } finally { await s3.close(); }
}
// HEAD-FAIL：v6.720
if (BASE) {
  const sb = await start(BASE);
  try {
    const r = await sb.get('/api/tournament/champions');
    const c0 = ((r.j && r.j.champions) || [])[0] || {};
    chk('H1 HEAD-FAIL：v6.720 沒有 championArchetype（只有玩家自取的名稱）', !('championArchetype' in c0) && c0.deckName === '劍盾最靚的妹');
  } finally { await sb.close(); }
} else console.log('  ⏭  H SHALLOW-SKIP');

console.log(`\n結果：${pass} 通過、${fail} 失敗`);
if (fail) { console.log('失敗項目：' + fails.join('、')); process.exit(1); }
process.exit(0);
