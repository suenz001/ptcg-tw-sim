// ⭐v6.725（server v2.07）小秘書（muse 帳號）用唯讀權杖讀 admin 牌組統計（站長 2026-12-14）。
//   用真的 Express 起本機伺服器，掛上「出貨碼本尊」：requireFirebaseAdmin（含哨兵 v207-readonly-stats-gate）＋權杖區塊 v207-readonly-stats-token，
//   後面接替身 handler（只記錄有沒有被叫到），以真的 HTTP 請求驗證：
//   A 權杖對、白名單路徑、GET／HEAD、直連本機 ⇒ 放行，標記 readonly
//   B 少任何一道條件都不放行（非白名單路徑、POST、權杖錯、長度不同、代理標頭、權杖檔不存在或太短）
//   C 原本的 Firebase 管理員驗證照常（真管理員放行、非管理員 403、沒帶 401）
//   D 權杖檔 60 秒重讀；非迴路位址拒絕（直接呼叫判準）
//   E 白名單三支統計端點的回應不含 uid／email（讀出貨碼的 res.json 欄位）
//   S 自由識別字掃描（共用 lib）；HEAD-FAIL：v6.724 沒有這道閘，權杖請求一律 401
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { normEol } from './lib/eol-agnostic.mjs';
import { freeNamesCheck } from './lib/free-names-check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const acorn = require('acorn');
const express = require('express');

let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const CUR_SAP = normEol(readFileSync(join(ROOT, 'oracle-admin/server_admin_patch.js'), 'utf8'));
let BASE_SAP = null;
try { BASE_SAP = normEol(execFileSync('git', ['show', '8bcd7338:oracle-admin/server_admin_patch.js'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 })); } catch { BASE_SAP = null; }

function walk(n, f) { if (!n || typeof n.type !== 'string') return; f(n); for (const k of Object.keys(n)) { const v = n[k]; if (Array.isArray(v)) v.forEach((x) => walk(x, f)); else if (v && typeof v.type === 'string') walk(v, f); } }
function extract(src) {
  const ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true });
  let rfa = null;
  walk(ast, (n) => { if (!rfa && n.type === 'FunctionDeclaration' && n.id && n.id.name === 'requireFirebaseAdmin') rfa = src.slice(n.start, n.end); });
  const bs = src.indexOf('  // >>> v207-readonly-stats-token\n'), be = src.indexOf('  // <<< v207-readonly-stats-token\n');
  return { rfa, block: bs >= 0 && be > bs ? src.slice(bs, be) : '' };
}
const CUR = extract(CUR_SAP);
const BASE = BASE_SAP ? extract(BASE_SAP) : null;
chk('Z0 抽得到 requireFirebaseAdmin 與權杖區塊', !!CUR.rfa && CUR.rfa.includes('v207-readonly-stats-gate') && CUR.block.length > 1500);
chk('Z1 requireFirebaseAdmin 去掉本版哨兵後逐字等於 v6.724（原本的管理員驗證一個字都沒改）', !BASE || CUR.rfa.replace(/ *\/\/ >>> v207-readonly-stats-gate\n[\s\S]*? *\/\/ <<< v207-readonly-stats-gate\n/, '') === BASE.rfa);

const TOKEN_FILE = '/opt/ptcg/api/.readonly-stats-token';
const GOOD = 'tok_' + 'x'.repeat(40);
const T_NOW = Date.now; let skew = 0; Date.now = () => T_NOW() + skew;
const warns = []; const _cw = console.warn; console.warn = (...a) => { warns.push(a.join(' ')); };

async function start(EX, opt = {}) {
  const files = { [TOKEN_FILE]: opt.token === undefined ? GOOD + '\n' : opt.token };
  const fsFake = { readFileSync(p) { if (!(p in files) || files[p] === null) { const e = new Error('ENOENT'); e.code = 'ENOENT'; throw e; } return files[p]; } };
  const ADMIN_EMAILS = ['admin@ptcg-tw-sim.com'];
  const adminAuth = { verifyIdToken: async (t) => { if (t === 'ADMIN') return { uid: 'a1', email: 'admin@ptcg-tw-sim.com' }; if (t === 'USER') return { uid: 'u1', email: 'u@x' }; throw new Error('bad'); } };
  const src = (EX.block || '') + '\n' + EX.rfa + '\nreturn { requireFirebaseAdmin, readonlyStatsAllowed: (typeof readonlyStatsAllowed === "function" ? readonlyStatsAllowed : null) };';
  const M = new Function('fs', 'fbInitialized', 'adminAuth', 'ADMIN_EMAILS', '"use strict";\n' + src)(fsFake, true, adminAuth, ADMIN_EMAILS);
  const hits = [];
  const app = express();
  const h = (req, res) => { hits.push({ path: req.path, user: req.adminUser }); res.json({ ok: true, path: req.path, readonly: !!(req.adminUser && req.adminUser.readonly) }); };
  for (const p of ['/api/admin/deck-archetype-stats', '/api/admin/deck-archetype-matchups', '/api/admin/deck-archetype-detail', '/api/admin/stats/overview', '/api/admin/champion-report']) {
    app.get(p, M.requireFirebaseAdmin, h);
    app.post(p, M.requireFirebaseAdmin, h);
  }
  const srv = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = 'http://127.0.0.1:' + srv.address().port;
  const req = async (path, { method = 'GET', headers = {} } = {}) => { const r = await fetch(base + path, { method, headers }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch { /* */ } return { status: r.status, j, text }; };
  return { M, req, hits, files, close: () => new Promise((r) => srv.close(r)) };
}
const TOK = (v = GOOD) => ({ 'x-ptcg-readonly-stats': v });

const s = await start(CUR);
try {
  // A
  for (const p of ['/api/admin/deck-archetype-stats?source=all&since=0', '/api/admin/deck-archetype-matchups?source=tourn', '/api/admin/deck-archetype-detail?ruleId=r1&source=casual']) {
    const r = await s.req(p, { headers: TOK() });
    chk('A1 ⭐ 權杖對＋白名單＋GET＋直連 ⇒ 放行並標記唯讀：' + p.split('?')[0], r.status === 200 && r.j && r.j.readonly === true, r.status + ' ' + r.text);
  }
  let r = await s.req('/api/admin/deck-archetype-stats', { method: 'HEAD', headers: TOK() });
  chk('A2 HEAD 同樣放行、沒有內容', r.status === 200 && r.text === '');
  // B
  r = await s.req('/api/admin/stats/overview', { headers: TOK() });
  chk('B1 ⭐ 白名單外的 admin 端點 ⇒ 不放行（走管理員驗證 401）', r.status === 401);
  r = await s.req('/api/admin/champion-report', { headers: TOK() });
  chk('B2 含 uid 的奪冠報告不在白名單 ⇒ 401', r.status === 401);
  r = await s.req('/api/admin/deck-archetype-stats', { method: 'POST', headers: TOK() });
  chk('B3 POST ⇒ 不放行', r.status === 401);
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK('tok_' + 'y'.repeat(40)) });
  chk('B4 權杖同長度但不同 ⇒ 401', r.status === 401);
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK(GOOD + 'z') });
  chk('B5 權杖長度不同 ⇒ 401', r.status === 401);
  r = await s.req('/api/admin/deck-archetype-stats');
  chk('B6 沒帶權杖 ⇒ 401', r.status === 401);
  for (const hd of ['cf-ray', 'cf-connecting-ip', 'x-forwarded-for', 'x-real-ip']) {
    r = await s.req('/api/admin/deck-archetype-stats', { headers: { ...TOK(), [hd]: '1.2.3.4' } });
    chk('B7 ⭐ 帶代理標頭 ' + hd + '（經 Cloudflare／nginx 進來）⇒ 不認權杖', r.status === 401);
  }
  // C
  r = await s.req('/api/admin/stats/overview', { headers: { authorization: 'Bearer ADMIN' } });
  chk('C1 真管理員照常放行（不是唯讀）', r.status === 200 && r.j && r.j.readonly === false);
  r = await s.req('/api/admin/deck-archetype-stats', { headers: { authorization: 'Bearer USER' } });
  chk('C2 非管理員 ⇒ 403', r.status === 403);
  // D：權杖檔
  s.files[TOKEN_FILE] = 'tok_' + 'n'.repeat(40);
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK() });
  chk('D1 換權杖後 60 秒內仍認舊的（快取）', r.status === 200);
  skew += 61000;
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK() });
  const r2 = await s.req('/api/admin/deck-archetype-stats', { headers: TOK('tok_' + 'n'.repeat(40)) });
  chk('D2 60 秒後重讀：舊權杖 401、新權杖放行', r.status === 401 && r2.status === 200);
  s.files[TOKEN_FILE] = null; skew += 61000;
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK('tok_' + 'n'.repeat(40)) });
  chk('D3 ⭐ 權杖檔不存在 ⇒ 整個功能關閉', r.status === 401);
  s.files[TOKEN_FILE] = 'short'; skew += 61000;
  r = await s.req('/api/admin/deck-archetype-stats', { headers: TOK('short') });
  chk('D4 權杖太短（< 32 字）⇒ 功能關閉', r.status === 401);
  chk('D4b 權杖太短會記 log（節流）；檔案不存在（刻意關閉）不記', warns.some((w) => /少於 32 字/.test(w)) && !warns.some((w) => /ENOENT/.test(w)), JSON.stringify(warns));
  s.files[TOKEN_FILE] = GOOD; skew += 61000;
  const fakeReq = (ra) => ({ method: 'GET', path: '/api/admin/deck-archetype-stats', headers: TOK(), socket: { remoteAddress: ra } });
  chk('D5 ⭐ 非迴路位址 ⇒ 拒絕；三種迴路寫法 ⇒ 接受', s.M.readonlyStatsAllowed && !s.M.readonlyStatsAllowed(fakeReq('10.0.0.5'))
    && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].every((x) => s.M.readonlyStatsAllowed(fakeReq(x))));
  chk('D6 唯讀身分不是任何真帳號（uid／email 是固定的本機標記）', s.hits.some((h) => h.user && h.user.uid === 'readonly-stats' && h.user.email === 'readonly-stats@localhost'));
} finally { await s.close(); }

// E：白名單三支端點的回應欄位不含 uid／email（讀出貨碼）
{
  const ast = acorn.parse(CUR_SAP, { ecmaVersion: 'latest', sourceType: 'module', allowAwaitOutsideFunction: true, allowReturnOutsideFunction: true, allowHashBang: true });
  const bodies = {};
  walk(ast, (n) => {
    if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'app' && n.callee.property.name === 'get'
      && n.arguments[0] && n.arguments[0].type === 'Literal' && /^\/api\/admin\/deck-archetype-(stats|matchups|detail)$/.test(n.arguments[0].value)) {
      const last = n.arguments[n.arguments.length - 1];
      bodies[n.arguments[0].value] = CUR_SAP.slice(last.start, last.end);
    }
  });
  const keys = Object.keys(bodies);
  chk('E0 三支白名單端點都抽得到', keys.length === 3, keys.join(','));
  // 回應物件的建構點（out.push／res.json）裡不可以出現 uid、email 欄位
  const leaky = keys.filter((k) => /(out\.push|res\.json|picked\.push|return \{)[^;]*\b(uid|email|p1uid|p2uid|winnerUid)\s*:/.test(bodies[k]));
  chk('E1 ⭐ 回應欄位沒有 uid／email', leaky.length === 0, leaky.join(','));
  // 正對照：在其中一支的回應物件塞 uid 欄位，判準必須抓得到
  const k0 = keys.find((k) => /out\.push\(\{ ruleId:/.test(bodies[k]));
  const poisoned = k0 ? bodies[k0].replace('out.push({ ruleId:', 'out.push({ uid: x, ruleId:') : '';
  chk('E2 正對照：回應物件多了 uid 欄位會被抓到', !!k0 && /(out\.push|res\.json|picked\.push|return \{)[^;]*\b(uid|email|p1uid|p2uid|winnerUid)\s*:/.test(poisoned));
}

// S：自由識別字
for (const tag of ['v207-readonly-stats-token', 'v207-readonly-stats-gate']) {
  const r = freeNamesCheck(CUR_SAP, tag);
  chk('S1 ' + tag + ' 用到的名稱在正式伺服器的作用域裡都讀得到', r.ok, r.why);
}
{
  const bad = CUR_SAP.replace("const t = String(fs.readFileSync(READONLY_STATS_TOKEN_FILE, 'utf8') || '').trim();", "const t = String(nodeFs.readFileSync(READONLY_STATS_TOKEN_FILE, 'utf8') || '').trim();");
  const r = freeNamesCheck(bad, 'v207-readonly-stats-token');
  chk('S2 正對照：改用作用域裡沒有的名稱會被掃出來', bad !== CUR_SAP && !r.ok && /nodeFs/.test(r.why), r.why);
}

// HEAD-FAIL
if (BASE) {
  const b = await start(BASE);
  try {
    const r = await b.req('/api/admin/deck-archetype-stats', { headers: TOK() });
    chk('H1 HEAD-FAIL：v6.724 沒有唯讀權杖，帶權杖一樣 401', r.status === 401);
  } finally { await b.close(); }
}

Date.now = T_NOW; console.warn = _cw;
console.log(`\n結果：${pass} 通過、${fail} 失敗`);
if (fail) { console.log('失敗項目：' + fails.join('、')); process.exit(1); }
process.exit(0);
