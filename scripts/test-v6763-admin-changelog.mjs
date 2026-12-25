#!/usr/bin/env node
// v6.763 守衛（站長 2026-12-25：「不給玩家看的更新紀錄不用寫在正式站的首頁，但還是要寫在admin的紀錄裏面」）
//   A 內部紀錄的每一版（v6.567 起）在後台「更新紀錄」都查得到　B 不公開的版本沒有跑到對外檔　C 後台畫面　D 升版工具　Y HEAD-FAIL　Z 突變
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'ac4289032e266a891b001f6ad8f8aa12e3bb6b73';   // v6.762
const rd = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const ADMIN = rd('oracle-admin/admin.html'), LOG = rd('docs/changelog-internal.md'), PUB = ['static/changelog.html', 'static/changelog-bodies.html', 'static/changelog-archive.html'].map(rd);
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.stack ?? e).slice(0, 600)); fail++; } }
/** 實跑後台那一段：專用條目、解析、產生畫面。 */
function admin(html) {
  const a = html.indexOf('const CL_ADMIN_ONLY_ENTRIES = ['), b = html.indexOf('let _clAdminEntries = null;', a); assert.ok(a > 0 && b > a);
  return new Function('escapeHtml', html.slice(a, b) + '\nreturn { own: CL_ADMIN_ONLY_ENTRIES, clParseEntries, clEntriesHtml };')((s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]));
}
const key = (v) => { const [a, b = ''] = v.replace(/^v/, '').split('.'); return a + '.' + b.padEnd(3, '0'); };   // v6.56＝v6.560
/** 內部紀錄有、後台查不到的版本。 */
function missing(html, log = LOG) {
  const A = admin(html), have = new Set([...A.own, ...A.clParseEntries(...PUB)].map((e) => key(e.ver)));
  const vs = [...new Set([...log.matchAll(/^## v(6\.\d+)/gm)].map((m) => m[1]))].filter((v) => key(v) >= '6.567'); assert.ok(vs.length >= 190, '內部紀錄只讀到 ' + vs.length + ' 版'); const own = A.own.map((e) => e.summaryHtml + e.bodyHtml).join('\n'), sv = [...log.slice(0, log.indexOf('\n## v6.567')).matchAll(/^## server v(\d+\.\d+)/gm)].map((m) => 'server v' + m[1]); assert.ok(sv.length >= 5);
  return [...vs.filter((v) => !have.has(key(v))), ...sv.filter((v) => !new RegExp(v.replace('.', '\\.') + '(?!\\d)').test(own))];
}
const A = (html) => assert.deepEqual(missing(html), []);
await t('A 內部紀錄的每一版在後台都查得到', () => A(ADMIN));
await t('B 只在後台的條目：有白話標題與說明、不重複、沒有寫進對外檔', () => {
  const { own, clParseEntries } = admin(ADMIN), pub = new Set(clParseEntries(...PUB).map((e) => key(e.ver))), seen = new Set();
  for (const e of own) { assert.match(e.ver, /^v\d+\.\d+$/); assert.equal(e.internal, true, e.ver); assert.match(e.summaryHtml, /^<b>[^<]{4,}<\/b>/, e.ver); assert.ok(e.bodyHtml.length >= 10, e.ver); const id = e.dup ? e.ver + e.summaryHtml : e.ver; assert.ok(!seen.has(id), id + ' 重複'); seen.add(id); if (!e.dup) assert.ok(!pub.has(key(e.ver)), e.ver + ' 不該出現在對外檔'); }
  for (const v of ['v6.759', 'v6.762', 'v6.763']) assert.ok(seen.has(v), v);
});
await t('C 後台畫面：標示內部、搜尋得到', () => { const X = admin(ADMIN), h = X.clEntriesHtml(X.own, '小秘書'); assert.ok(h.includes('v6.762') && h.includes('🔒 內部（玩家看不到）') && !h.includes('v6.704')); });
await t('D 升版工具實跑：沒寫說明 ⇒ 什麼檔都沒改就停；特殊字元原樣寫進後台；對外檔不動', () => {
  const py = ['python3', 'python'].find((c) => { try { return /Python 3/.test(execFileSync(c, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return false; } }); if (!py) { console.log('  ⚠ ENV-SKIP D：這台沒有 python3（CI 有）'); return; }
  const dir = mkdtempSync(join(tmpdir(), 'bump6763-')), FILES = ['src/lib/version.ts', 'static/site-version.txt', 'oracle-admin/admin.html', 'package.json', 'docs/changelog-internal.md', 'scripts/test-v6272-firestore-read-reduction.mjs', 'scripts/test-v6264-changelog-lazy-body.mjs', 'scripts/bump-version.py', 'static/changelog.html', 'static/changelog-bodies.html', 'static/changelog-archive.html'];
  for (const p of FILES) { mkdirSync(dirname(join(dir, p)), { recursive: true }); writeFileSync(join(dir, p), rd(p)); } const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8' });
  try {
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'x'); const spec = { ver: '9.999', test: 'test-v9999-x.mjs', title: "站長's 標題", lead: '', body: "a'b \\n \"雙\" `x` ${1}\r\n第二行 </script>", hidden: true, allowed: [], allowedNote: 'x', internal: '## v9.999 x\n- {PREV}\n' };
    const run = (o) => { writeFileSync(join(dir, 'spec.json'), JSON.stringify({ ...spec, ...o })); try { execFileSync(py, ['-X', 'utf8', join(dir, 'scripts/bump-version.py'), join(dir, 'spec.json')], { stdio: 'pipe' }); return true; } catch { return false; } }, changed = () => git('diff', '--name-only').trim().split('\n').filter(Boolean);
    assert.equal(run({ body: ' ' }), false); assert.deepEqual(changed(), [], '沒寫說明 ⇒ 一個檔都不可以改'); assert.equal(run({}), true);
    const html = normEol(readFileSync(join(dir, 'oracle-admin/admin.html'), 'utf8')), e = admin(html).own[0]; assert.deepEqual([e.ver, e.internal, e.summaryHtml, e.bodyHtml], ['v9.999', true, "<b>站長's 標題</b>", "a'b \\n \"雙\" `x` ${1}  第二行 </script>"]); assert.equal(html.split('</script>').length, ADMIN.split('</script>').length, '不可以提早結束後台程式'); assert.ok(!changed().some((f) => f.startsWith('static/changelog')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
await t('Y HEAD-FAIL：v6.762 缺 27 版＋5 個伺服器版', () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6763 Y', '由 Z 突變涵蓋'); return; }
  const g = (p) => { const b = readBaseBlob(ROOT, BASE, p); assert.ok(b.ok); return normEol(b.out); }; assert.equal(missing(g('oracle-admin/admin.html'), g('docs/changelog-internal.md')).length, 32);
});
await t('Z 拿掉任何一條專用條目都要翻紅', () => { for (const v of ['v6.762', 'v6.738', 'v6.567', 'v6.737', 'v6.640']) { const m = ADMIN.replace(new RegExp("  \\{ ver:'" + v.replace('.', '\\.') + "', [^\\n]*\\n"), ''); assert.notEqual(m, ADMIN, v); assert.throws(() => A(m), undefined, v); } });
console.log(`\n=== v6.763（後台更新紀錄）：${pass} PASS / ${fail} FAIL ===`);
process.exitCode = fail ? 1 : 0;
