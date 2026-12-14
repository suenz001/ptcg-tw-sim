// 自由識別字掃描（v6.721 審查 P1 起；v6.725 抽成共用，Rule 38：判準只有一份）。
//   伺服器補丁裡的哨兵區塊用到的名稱，必須在「包住區塊的各層函式」裡、且作用域包得到的地方宣告過，
//   或是宿主提供（app、db、require）／內建全域。用到別的 IIFE 裡的 helper，正式站會 ReferenceError，常被 try/catch 吞掉變成靜默失效。
//   哨兵行的縮排不拘（「// >>> tag」與「// <<< tag」各自獨佔一行）。
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const acorn = require('acorn');
function walk(n, f) { if (!n || typeof n.type !== 'string') return; f(n); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, f)); else if (v && typeof v.type === 'string') walk(v, f); } }
function sentinelRange(src, tag) {
  const esc = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ms = new RegExp('^[ \\t]*// >>> ' + esc + '\\n', 'm').exec(src);
  const me = new RegExp('^[ \\t]*// <<< ' + esc + '\\n', 'm').exec(src);
  return ms && me && me.index > ms.index ? [ms.index, me.index] : [-1, -1];
}
export function freeNamesCheck(src, tag) {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true, locations: false });
  const [bs, be] = sentinelRange(src, tag);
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
  const GLOBALS = new Set(['app', 'db', 'require', 'console', 'Date', 'Map', 'Set', 'WeakMap', 'Promise', 'Number', 'String', 'Array', 'Object', 'JSON', 'Error', 'Math', 'setInterval', 'setTimeout', 'clearInterval', 'clearTimeout', 'undefined', 'Symbol', 'Boolean', 'RegExp', 'isFinite', 'parseInt', 'encodeURIComponent', 'decodeURIComponent']);
  const free = [...used].filter((x) => !inner.has(x) && !GLOBALS.has(x) && !outer.has(x) && !top.has(x));
  return { ok: free.length === 0, why: '讀不到的名稱：' + free.join(', ') };
}
