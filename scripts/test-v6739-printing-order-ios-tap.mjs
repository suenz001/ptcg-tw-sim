#!/usr/bin/env node
// ⭐v6.739 五項（站長 2026-12-20）：
//   A 手機帳號鈕重複按關不掉（iPhone）：遮罩在 pointerdown 就收起 ⇒ 遮罩消失，接著的 click 落到底下的帳號鈕又打開。
//     ⇒ 遮罩改由自己的 click 收起。真瀏覽器觸控連點 4 下要「開、關、開、關」；點遮罩別處收起；桌機滑鼠照舊。
//   B 牌組編輯器文字匯入「樂園度假地 M-P-J M-P」被對成同卡號的勝利之證 ⇒ 查卡要看卡名（中央 findPrinting）
//   C 同一印刷多個 id：牌組編輯器與 admin 預組選同一個（中央 canonicalCard，排除下架卡後取最小）——全卡庫逐組比對
//   D 新上架的預組排在目錄最上面
//   E admin 可以調整預組順序（move）與「已下架的全部移到最後」（sinkDeleted）；小秘書的上架權限不能排序
// HEAD-FAIL：v6.738 沒有 printing.ts、add 接在最後、沒有 move／sinkDeleted、遮罩在 pointerdown 收起。
import { adminVersion } from './lib/admin-version.mjs';   // v6.759（Rule 40）後台改名，版本標示改走中央讀法；意圖（兩處一致、版本夠新）不變
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync, mkdtempSync, rmSync, existsSync, statSync, createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import http from 'node:http';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const scratch = mkdtempSync(join(tmpdir(), 'v6739-'));
process.on('exit', () => { try { rmSync(scratch, { recursive: true, force: true }); } catch { /* noop */ } });
let pass = 0, fail = 0; const fails = [];
const t = async (name, fn) => { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 400)); fail++; fails.push(name); } };
const R = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

let api = null;
try {
  const out = join(scratch, 'api.cjs');
  await build({ stdin: { contents: "export * from './src/lib/decks/managed-presets'; export * from './src/lib/cards/printing';", resolveDir: ROOT }, outfile: out, bundle: true, platform: 'node', format: 'cjs', alias: { $lib: join(ROOT, 'src/lib') }, logLevel: 'silent' });
  api = createRequire(import.meta.url)(out);
} catch (e) { console.log('  （打包失敗：' + String(e?.message ?? e).slice(0, 200) + '）'); }
const pool = new Map();
for (const s of JSON.parse(R('static/cards/index.json'))) for (const c of JSON.parse(R('static/cards/' + s.code + '.json'))) pool.set(String(c.id), c);
const need = (f) => { if (typeof api?.[f] !== 'function') throw new Error('缺 ' + f); return api[f]; };

console.log('B／C 同一印刷對應哪張卡');
await t('B1 「樂園度假地 M-P-J M-P」對到樂園度假地（19670），不是同卡號的勝利之證；「勝利之證 M-P-J M-P」對到勝利之證', () => {
  const idx = need('buildPrintingIndex')(pool.values()), find = need('findPrinting');
  assert.equal(find(idx, '樂園度假地', 'M-P-J', 'M-P')?.id, '19670');
  assert.equal(find(idx, '勝利之證', 'M-P-J', 'M-P')?.name, '勝利之證');
  assert.equal(find(idx, '', 'M-P-J', 'M-P'), undefined, '不給卡名、候選又不同名 ⇒ 對不到（不亂猜）');
  assert.equal(find(idx, '官網改過的名字', 'M2a', '012/193')?.name, '謝米', '卡名對不到但候選全同名 ⇒ 仍對得到（官網改名）');
});
await t('B2 牌組編輯器四個查卡點（文字匯入三種格式＋官網代碼）都走 findPrinting，沒有留「卡包-卡號 → 一張」的舊查法', () => {
  const s = R('src/routes/decks/+page.svelte');
  assert.match(s, /const poolBySetNum = \$derived\(buildPrintingIndex\(pool\)\);/);
  assert.equal((s.match(/findPrinting\(poolBySetNum, /g) || []).length, 4);
  assert.ok(!/poolBySetNum\.get\(/.test(s));
});
await t('C1 全卡庫每一組同印刷多 id：牌組編輯器（findPrinting）與 admin 預組（parsePresetText）選到同一個 id，且不是下架卡', () => {
  const idx = need('buildPrintingIndex')(pool.values()), find = need('findPrinting'), canon = need('canonicalCard');
  const groups = new Map();
  for (const c of pool.values()) { const k = `${c.name}|${c.setCode}|${c.collectorNumber}`; (groups.get(k) || groups.set(k, []).get(k)).push(c); }
  const multi = [...groups.values()].filter((g) => g.length > 1);
  assert.ok(multi.length > 400, '前提：同印刷多 id 的組數 ' + multi.length);
  const vis = R('src/lib/cards/visibility.ts'); const hidden = new Set([...vis.matchAll(/^\s*'(\d+)':\s*\{/gm)].map((m) => m[1]));
  let checked = 0;
  for (const g of multi) {
    const e = find(idx, g[0].name, g[0].setCode, g[0].collectorNumber), c = canon(g);
    assert.equal(e?.id, c?.id, g[0].name + ' ' + g[0].setCode + ' ' + g[0].collectorNumber);
    // ⭐審查 P3：上面只證明「兩邊呼叫同一支」；這裡把期望值直接寫在測試裡（排除下架卡後數字最小，純數字優先）⇒ canonicalCard 改成取最大也會紅
    const exp = g.filter((x) => !hidden.has(String(x.id))).map((x) => String(x.id)).sort((x, y) => {
      const nx = /^\d+$/.test(x), ny = /^\d+$/.test(y);
      return nx !== ny ? (nx ? -1 : 1) : nx ? Number(x) - Number(y) : (x < y ? -1 : x > y ? 1 : 0);
    })[0];
    assert.equal(e?.id, exp, '期望最小 id ' + exp + '，實際 ' + e?.id);
    assert.ok(!hidden.has(e.id), '選到下架卡 ' + e.id);
    checked++;
  }
  assert.ok(checked === multi.length);
});
await t('B3 卡名退回比對（卡包卡號對不到時）：取牌池順序第一張所屬的印刷，該印刷有多個 id 時走 canonicalCard；編輯器三處退回都用它', () => {
  const fp = need('firstPrintingCard');
  const mk = (id, sc, no) => ({ id, name: 'X', setCode: sc, collectorNumber: no });
  assert.equal(fp([mk('20000', 'A', '1'), mk('30000', 'B', '2'), mk('19999', 'A', '1')]).id, '19999', '同印刷取最小');
  assert.equal(fp([mk('30000', 'B', '2'), mk('19999', 'A', '1')]).id, '30000', '印刷維持牌池順序第一個');
  assert.equal(fp([]), undefined);
  const ol = need('otherPrintingLabels');
  assert.deepEqual(ol([mk('20000', 'A', '1'), mk('30000', 'B', '2'), mk('19999', 'A', '1'), mk('30001', 'B', '2')], mk('19999', 'A', '1')), ['B · 2'], '同印刷只列一次、排除選中的印刷');
  assert.equal((R('src/routes/decks/+page.svelte').match(/alternatives: otherPrintingLabels\(exact, card\)/g) || []).length, 2);
  assert.ok(R('src/routes/decks/+page.svelte').includes('if (others.length > 0) ambiguities.push({'), '同印刷多 id 不該跳歧義確認');
  const s = R('src/routes/decks/+page.svelte');
  assert.equal((s.match(/card = firstPrintingCard\(exact\)/g) || []).length, 4, '三處退回＋無卡號的多版本');
  assert.ok(!/card = exact\[0\];\n\s*ambiguities/.test(s), '還有退回處直接取 exact[0]');
});
await t('C2 admin 預組解析（managed-presets）用同一支 canonicalCard，不再自己寫一份取最小', () => {
  const s = R('src/lib/decks/managed-presets.ts');
  assert.match(s, /import \{ canonicalCard \} from '\.\.\/cards\/printing';/);
  assert.ok(!/cards\.reduce\(/.test(s));
});

console.log('D／E 預組順序');
function memCollection() {
  let doc = null;
  return { get doc() { return doc; },
    findOne: async () => (doc ? JSON.parse(JSON.stringify(doc)) : null),
    updateOne: async (f, u, o) => {
      if (!doc) { if (o?.upsert && u.$setOnInsert) { doc = { _id: 'catalog', ...JSON.parse(JSON.stringify(u.$setOnInsert)) }; return { modifiedCount: 0 }; } return { modifiedCount: 0 }; }
      if (f.revision !== undefined && f.revision !== doc.revision) return { modifiedCount: 0 };
      Object.assign(doc, JSON.parse(JSON.stringify(u.$set))); return { modifiedCount: 1 };
    } };
}
const seed = (n) => Array.from({ length: n }, (_, i) => ({ id: `__preset_s${i}__`, name: 'S' + i, entries: [], createdAt: '', updatedAt: '' }));
const fakeDeck = (name) => () => ({ id: '', name, entries: [], createdAt: '', updatedAt: '' });
let rq = 0; const RQ = () => 'req_' + String(++rq).padStart(8, '0');
await t('D1 新上架的預組排在目錄最上面（後上架的又在更上面）', async () => {
  const svc = need('createPresetService')(memCollection(), seed(3));
  let d = await svc.read();
  d = await svc.mutate({ action: 'add', requestId: RQ(), revision: d.revision }, 'a', fakeDeck('新一'));
  d = await svc.mutate({ action: 'add', requestId: RQ(), revision: d.revision }, 'a', fakeDeck('新二'));
  assert.deepEqual(d.decks.map((x) => x.name), ['新二', '新一', 'S0', 'S1', 'S2']);
});
await t('E1 move：移到指定位置（上移、下移、最上、最下），其他順序不變；位置錯誤或找不到 ⇒ 擋且不寫', async () => {
  const col = memCollection(); const svc = need('createPresetService')(col, seed(5));
  let d = await svc.read();
  d = await svc.mutate({ action: 'move', id: '__preset_s4__', to: 0, requestId: RQ(), revision: d.revision }, 'a', () => { throw new Error('不該解析'); });
  assert.deepEqual(d.decks.map((x) => x.name), ['S4', 'S0', 'S1', 'S2', 'S3']);
  d = await svc.mutate({ action: 'move', id: '__preset_s0__', to: 2, requestId: RQ(), revision: d.revision }, 'a', () => null);
  assert.deepEqual(d.decks.map((x) => x.name), ['S4', 'S1', 'S0', 'S2', 'S3']);
  const rev = d.revision;
  for (const bad of [{ id: '__preset_s0__', to: 5 }, { id: '__preset_s0__', to: -1 }, { id: '__preset_s0__', to: 1.5 }, { id: 'nope', to: 0 }]) {
    await assert.rejects(svc.mutate({ action: 'move', ...bad, requestId: RQ(), revision: rev }, 'a', () => null));
  }
  assert.equal((await svc.read()).revision, rev, '被擋的不可以寫入');
});
await t('E2 sinkDeleted：已下架的全部移到最後，上架中與已下架各自的相對順序不變', async () => {
  const svc = need('createPresetService')(memCollection(), seed(6));
  let d = await svc.read();
  for (const id of ['__preset_s1__', '__preset_s3__']) d = await svc.mutate({ action: 'delete', id, requestId: RQ(), revision: d.revision }, 'a', () => null);
  d = await svc.mutate({ action: 'sinkDeleted', requestId: RQ(), revision: d.revision }, 'a', () => null);
  assert.deepEqual(d.decks.map((x) => x.name + (x.deleted ? '×' : '')), ['S0', 'S2', 'S4', 'S5', 'S1×', 'S3×']);
  assert.deepEqual(need('presetPublicCatalog')(d).decks.map((x) => x.name), ['S0', 'S2', 'S4', 'S5'], '玩家端照目錄順序、不含已下架');
});
await t('E3 小秘書的預組上架權限不能排序（伺服器只放行預覽／新增）', () => {
  const sap = R('oracle-admin/server_admin_patch.js');
  assert.ok(sap.includes("if (b.action !== 'preview' && b.action !== 'add') return '預組上架權限只能預覽與新增"));
});
await t('E4 admin 每一列有 ⤒ ↑ ↓ ⤓，送出 move 帶目標位置；有「把已下架的全部移到最後」鈕；版本 ≥ v1.99', () => {
  const h = R('oracle-admin/admin.html');
  assert.ok(h.includes("[['⤒', 0, '移到最上面'], ['↑', i - 1, '上移一格'], ['↓', i + 1, '下移一格'], ['⤓', last, '移到最下面']]"));
  assert.ok(/body:JSON\.stringify\(\{ action:'move', id:deck\.id, to, revision:presetAdminData\.revision/.test(h));
  assert.ok(h.includes('onclick="presetSinkDeleted()"') && /action:'sinkDeleted'/.test(h));
  assert.ok(adminVersion(h) >= 1099, String(adminVersion(h)));
});

await t('E5 admin 排序／下架／復原後重新載入，停在剛操作那副所在的分頁（通用分頁本來會回第 1 頁）', () => {
  const h = R('oracle-admin/admin.html');
  const at = h.indexOf('function listPager(list,pageSize){'); assert.ok(at > 0);
  let i = h.indexOf('{', at), d = 0, end = -1;
  for (; i < h.length; i++) { if (h[i] === '{') d++; else if (h[i] === '}') { d--; if (d === 0) { end = i + 1; break; } } }
  const src = h.slice(at, end); assert.ok(src.length > 200 && src.length < 3000);
  const listPager = new Function('create', 'button', 'listStates', src + '\nreturn listPager;')(
    () => ({ hidden: false, dataset: {}, replaceChildren() {}, append() {}, scrollIntoView() {} }), () => ({}), new WeakMap());
  const rows = (n) => Array.from({ length: n }, () => ({ tagName: 'P', hidden: false, classList: { toggle(c, on) { this.o.hidden = on; } } })).map((r) => (r.classList.o = r, r));
  const list = { id: 'preset-list', dataset: {}, children: rows(25), before() {}, after() {} };
  const shown = () => Array.from(list.children).map((r, k) => (r.hidden ? -1 : k)).filter((k) => k >= 0);
  listPager(list, 10); assert.deepEqual(shown(), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  list.children = rows(25); list.dataset.focusIndex = '13'; listPager(list, 10);   // 重建清單＋指定焦點
  assert.equal(shown()[0], 10, '要在第 2 頁'); assert.equal(list.dataset.focusIndex, undefined, '讀完要刪');
  list.children = rows(25); listPager(list, 10); assert.equal(shown()[0], 0, '沒有焦點 ⇒ 維持舊行為回第 1 頁');
  assert.equal((h.match(/presetFocusId = deck\.id; await loadPresetDecks\(\);/g) || []).length, 2, 'move 與下架／復原都要設焦點');
  assert.ok(h.includes("if (focusIdx >= 0) list.dataset.focusIndex = String(focusIdx);"));
});

console.log('A 手機帳號鈕連點（真瀏覽器，build/）');
const BUILD = join(ROOT, 'build');
const chromium = pwChromium('v6.739');
const browser = chromium && existsSync(join(BUILD, '404.html')) ? await pwLaunchWith(chromium, 'v6.739') : null;
await t('A0 靜態：遮罩上的 pointerdown 不收起（交給遮罩自己的 click）', () => {
  const s = R('src/lib/account/SiteAccount.svelte');
  assert.match(s, /if \(t instanceof Element && t\.closest\('\.sa-dim'\)\) return;/);
  assert.match(s, /<button class="sa-dim"[^>]*onclick=\{closeMenu\}>/);
});
if (!browser) console.log('  ENV-SKIP A1～A3（沒有 build/ 或 Chromium）');
else {
  const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css' };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = join(BUILD, decodeURIComponent(u.pathname));
    if (u.pathname.startsWith('/api/')) { res.writeHead(404); res.end(); return; }
    if (existsSync(p.replace(/\/$/, '') + '.html') && !p.endsWith('.html')) p = p.replace(/\/$/, '') + '.html'; else if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
    if (!existsSync(p)) p = join(BUILD, '404.html');
    res.writeHead(200, { 'content-type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); createReadStream(p).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  const B = 'http://127.0.0.1:' + srv.address().port;
  const open = async (opt) => {
    const c = await browser.newContext({ serviceWorkers: 'block', ...opt });
    await c.route(/googleapis|firebase|gstatic|asia\.pokemon-card|github\.io/, (r) => r.abort());
    const p = await c.newPage(); await p.goto(B + '/cards'); await p.waitForSelector('.sa-bottom .sa-tab', { timeout: 20000 }); await p.waitForTimeout(1200);
    return { c, p, box: await p.locator('.sa-bottom .sa-tab').boundingBox(), isOpen: () => p.evaluate(() => !!document.querySelector('.sa-sheet')) };
  };
  try {
    await t('A1 觸控（iPhone 模擬）連點帳號鈕 4 下 ⇒ 開、關、開、關', async () => {
      const { c, p, box, isOpen } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const seq = [];
      for (let k = 0; k < 4; k++) { await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(400); seq.push(await isOpen()); }
      await c.close();
      assert.deepEqual(seq, [true, false, true, false]);
    });
    await t('A2 觸控點遮罩其他地方 ⇒ 收起；點選單裡的項目區域不收起', async () => {
      const { c, p, box, isOpen } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(400);
      const sheet = await p.locator('.sa-sheet').boundingBox();
      await p.touchscreen.tap(sheet.x + 8, sheet.y + 4); await p.waitForTimeout(300);
      const stillOpen = await isOpen();
      await p.touchscreen.tap(195, 120); await p.waitForTimeout(400);
      const closed = !(await isOpen());
      await c.close();
      assert.ok(stillOpen && closed, JSON.stringify({ stillOpen, closed }));
    });
    await t('A3 桌機滑鼠（手機寬度）連點 4 下 ⇒ 開、關、開、關（零回歸）', async () => {
      const { c, p, box, isOpen } = await open({ viewport: { width: 390, height: 844 } });
      const seq = [];
      for (let k = 0; k < 4; k++) { await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(400); seq.push(await isOpen()); }
      await c.close();
      assert.deepEqual(seq, [true, false, true, false]);
    });
  } finally { srv.close(); await browser.close(); }
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
