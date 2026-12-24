// v6.759 牌組查詢（server v2.29）測試架：從產品檔抽出**真的** handler 與它用到的中央函式，換上假 Mongo 實跑。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normEol } from './eol-agnostic.mjs';

export const sentinel = (src, tag) => { const a = src.indexOf('// >>> ' + tag), b = src.indexOf('// <<< ' + tag); if (a < 0 || b < a) throw new Error('找不到區塊 ' + tag); return src.slice(a, b); };
function grab(src, name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('找不到 ' + name);
  const ind = ' '.repeat(i - src.lastIndexOf('\n', i) - 1 - (src.slice(0, i).endsWith('async ') ? 6 : 0));
  const e = src.indexOf('\n' + ind + '}', i);
  return (src.slice(0, i).endsWith('async ') ? 'async ' : '') + src.slice(i, e + ind.length + 2);
}
const constLine = (src, name) => { const l = src.split('\n').find((x) => x.includes('const ' + name)); if (!l) throw new Error('找不到 ' + name); return l; };
export const readServer = (root) => normEol(readFileSync(join(root, 'oracle-admin/server_admin_patch.js'), 'utf8'));

/** 假 Mongo：真的套用 projection 的頂層與點路徑；查詢條件交給 want(filter, doc)。 */
function fakeDb(data, log) {
  const pick = (doc, proj) => { const out = {}; for (const k of Object.keys(proj)) { const ps = k.split('.'); const go = (s, d, i) => { if (s == null) return; const h = ps[i]; if (!(h in s)) return; if (i === ps.length - 1) { d[h] = s[h]; return; }
    if (Array.isArray(s[h])) { const a = d[h] || (d[h] = s[h].map(() => ({}))); s[h].forEach((x, j) => go(x, a[j], i + 1)); } else go(s[h], d[h] || (d[h] = {}), i + 1); }; go(doc, out, 0); } return out; };
  const ok = (doc, f) => Object.entries(f).every(([k, c]) => {
    if (k === '$or') return c.some((x) => ok(doc, x)); if (k === '$and') return c.every((x) => ok(doc, x));
    const v = doc[k];
    if (c && typeof c === 'object' && !(c instanceof RegExp)) return Object.entries(c).every(([op, x]) => op === '$gte' ? typeof v === 'number' && v >= x : op === '$ne' ? v !== x : op === '$type' ? typeof v === 'string' : op === '$not' ? !x.test(v || '') : (() => { throw new Error('假 Mongo 不認得 ' + op); })());
    return v === c;
  });
  return { collection: (name) => ({ find(filter, opts = {}) {
    log.push({ name, filter, opts });
    let rows = (data[name] || []).filter((d) => ok(d, filter)); let srt = null;
    const cur = { sort(x) { srt = x; return cur; }, async toArray() { return rows; }, async *[Symbol.asyncIterator]() { const [k, dir] = Object.entries(srt || {})[0] || []; if (k) rows = rows.slice().sort((a, b) => dir * ((a[k] || 0) - (b[k] || 0))); for (const r of rows) yield opts.projection ? pick(r, opts.projection) : r; } };
    return cur;
  } }) };
}

/** 載入產品的牌組查詢；data＝{ matchRecords, tournamentArchives, deckRules }。回 call(query) 與紀錄。 */
export function loadDeckFinder(src, { data, nameMap, attrMap = new Map(), max }) {
  const log = [], routes = {}, st = { heavy: 0, busy: false };
  let block = sentinel(src, 'v229-deck-finder'); if (max) block = block.replace(/DF_MAX_DECKS = \d+/, 'DF_MAX_DECKS = ' + max);
  const body = [constLine(src, 'CASUAL_LEAVE_RE'), constLine(src, 'CASUAL_NOSHOW_RE'), grab(src, 'casualNoShowExcludeClause'), grab(src, 'buildCasualCleanFilter'), sentinel(src, 'v222-arch-sources').replace('// >>> v222-arch-sources', ''),
    constLine(src, 'ADMIN_SCAN_YIELD_EVERY'), grab(src, 'adminScanYield'), 'const TRULES = db.collection("deckRules");', "let _rulesCache = { at: 0, rules: null };", grab(src, 'getEnabledRulesCached'), grab(src, 'deckToSets'), grab(src, 'deckMatchesRule'),
    grab(src, 'casualSideResult'), grab(src, 'tournSideResult'), grab(src, 'archTournMatchCounts'), grab(src, 'ruleStrictness'), grab(src, 'ruleRank'), grab(src, 'classifyDeck'), grab(src, 'wilsonLower'), grab(src, 'normCardName'), grab(src, 'build60'), block,
    'return { cache: _dfCache, wilsonLower, dropRules: () => { _rulesCache = { at: 0, rules: null }; } };'].join('\n');
  const app = { locals: {}, get: (p, g, h) => { routes[p] = { gate: g, h }; } };
  app.locals._detectCutPlacements = new Function(grab(src, '_detectCutPlacements') + '\nreturn _detectCutPlacements;')();
  const gate = function requireFirebaseAdmin() {};
  const api = new Function('console', 'app', 'db', 'requireFirebaseAdmin', 'getCardNameMap', 'getCardAttrMap', 'adminHeavyEnter', 'ADMIN_HEAVY_BUSY', body)({ ...console, warn() {} }, app, fakeDb(data, log), gate, async () => nameMap, async () => attrMap,
    async () => { if (st.busy) return null; st.heavy++; const f = () => { st.heavy--; }; f.check = () => {}; return f; }, '忙碌中');
  const call = async (query) => { const out = { code: 200 }; const res = { status(c) { out.code = c; return res; }, json(b) { out.body = b; return res; } }; await routes['/api/admin/deck-finder'].h({ query }, res); return out; };
  return { call, log, st, api, gate: routes['/api/admin/deck-finder'].gate === gate };
}
