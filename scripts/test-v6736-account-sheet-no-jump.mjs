#!/usr/bin/env node
// ⭐v6.736 手機帳號選單／帳號面板打開時「有的時候內容往上跳，選單介面也會往上跳」（站長 2026-12-19 iPhone 截圖）
//   根因：v6.733 起選單與面板用 pageScrollLock（v6.457），它把 body 改成 position:fixed＋top:-捲動量；
//   iOS Safari 在頁面變得不能捲動時會展開收起的工具列，可視高度改變，固定元素與整頁內容一起被推上去。
//   修法：中央 page-scroll-lock 新增 body:false 模式——不動 body／html，改在節點上攔觸控拖曳（shouldBlockTouchMove），
//     桌機滾輪擋板與關閉後還焦點照舊；alsoBlock 另外擋開著時底部選單上的拖曳。帳號選單、帳號面板、Google 綁定視窗、名片視窗改用它。
//   A 接線；B 判準與 action（假 DOM）；S 合成頁真瀏覽器（觸控、滾輪，含正對照）；C 真站 build/（手機選單）。
//   ⚠ Chromium 驗的是「body 沒被改成 fixed、背景不捲」這個替代指標，重現不了 iOS 工具列本身；iOS 實機請站長回測。
// HEAD-FAIL：v6.735 沒有 body:false 模式 ⇒ A、B、S、C 都紅。
import { readFileSync, writeFileSync, unlinkSync, existsSync, createReadStream, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import http from 'node:http';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlank } from './lib/strip-comments.mjs';
import { pwChromium, pwLaunchWith } from './lib/pw.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const R = (p) => { try { return normEol(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; } };
const strip = (s) => { try { return stripCommentsBlank(s); } catch { return s; } };

console.log('A 接線');
const SA = strip(R('src/lib/account/SiteAccount.svelte')), H = strip(R('src/lib/account/AccountPanelHost.svelte'));
const PSL = strip(R('src/lib/page-scroll-lock.ts'));
chk('A1 手機選單外層（遮罩＋選單）用 body:false 模式；遮罩標 data-scroll-outside、touch-action:none',
  /<div class="sa-portal" use:toBody use:pageScrollLock=\{\{ body: false \}\}>\s*<button class="sa-dim" data-scroll-outside /.test(SA)
  && /\.sa-dim \{[^}]*touch-action: none;/.test(SA) && (SA.match(/use:pageScrollLock/g) || []).length === 1);
chk('A2 帳號面板外層（遮罩＋面板）用 body:false 且擋底部選單（.sbn）與頂端列（.stb）；遮罩標 data-scroll-outside',
  /<div class="aph-wrap" use:pageScrollLock=\{\{ body: false, alsoBlock: '\.sbn, \.stb' \}\}>\s*<button class="aph-dim" data-scroll-outside /.test(H)
  && (H.match(/use:pageScrollLock/g) || []).length === 1
  && /\.aph-dim \{[^}]*touch-action: none;/.test(H) && /\.aph-head \{[^}]*touch-action: none;/.test(H));   // 捲不動的地方 CSS 兜底（複審 P3）
chk('A3 從選單／面板打開的 Google 綁定視窗、名片視窗也用 body:false',
  /use:mountDialog use:pageScrollLock=\{\{ body: false \}\} oncancel/.test(strip(R('src/lib/auth/GoogleAuthButton.svelte')))
  && /use:pageScrollLock=\{\{ body: false \}\}\s*class="ppm-backdrop"/.test(strip(R('src/lib/profile/PlayerProfileModal.svelte'))));
chk('A4 判準只有一份：沒有另寫的擋板模組；滾輪與觸控共用 anyAncestorCanScroll',
  !existsSync(join(ROOT, 'src/lib/account/touch-scroll-guard.ts'))
  && (PSL.match(/canScrollToward\(el, dx, dy\)/g) || []).length === 1 && /return !anyAncestorCanScroll\(overlay, target, dx, dy\);/.test(PSL)
  && /return horizontal \? !anyAncestorCanScroll\(overlay, target, dx, 0\) : !anyAncestorCanScroll\(overlay, target, 0, dy\);/.test(PSL));

console.log('B 判準與 action（假 DOM）');
const E = join(ROOT, '.v6736-e.ts'), O = join(ROOT, '.v6736-o.mjs');
process.on('exit', () => { for (const p of [E, O]) { try { unlinkSync(p); } catch { /* noop */ } } });
let M = null;
try {
  writeFileSync(E, "export * from './src/lib/page-scroll-lock';\n");
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error' });
  M = await import(pathToFileURL(O).href + '?t=' + Date.now());
} catch (e) { console.log('  （page-scroll-lock 載入失敗：' + String(e?.message ?? e).slice(0, 200) + '）'); }
// 假 DOM：getComputedStyle 依 el._ov／_ovx；捲動量照屬性
globalThis.getComputedStyle = (el) => ({ overflowY: el._ov || 'visible', overflowX: el._ovx || 'visible' });
const mkEl = (parent, o = {}) => ({ parentElement: parent, scrollHeight: 0, clientHeight: 0, scrollTop: 0, scrollWidth: 0, clientWidth: 0,
  closest: (sel) => (o._sel && sel.split(',').some((x) => o._sel.includes(x.trim().split(':')[0])) ? {} : null), ...o });
const docLs = {};
let mq = false;
const bodyStyle = { position: '', top: '', left: '', right: '', width: '', overflow: '' };
globalThis.window = { matchMedia: () => ({ matches: mq }), scrollY: 600, scrollTo: () => {} };
globalThis.document = { body: { style: bodyStyle }, documentElement: { classList: { add() {}, remove() {} } }, activeElement: null,
  addEventListener: (t, f) => { docLs[t] = f; }, removeEventListener: (t) => { delete docLs[t]; } };
function mkNode() {
  const ls = {};
  const node = mkEl(null, { addEventListener: (t, f) => { ls[t] = f; }, removeEventListener: (t) => { delete ls[t]; }, contains: () => false });
  const fire = (target, x0, y0, x1, y1, touches = 1) => {
    let prevented = false;
    ls.touchstart?.({ touches: [{ clientX: x0, clientY: y0 }], target });
    ls.touchmove?.({ touches: Array.from({ length: touches }, () => ({ clientX: x1, clientY: y1 })), target, cancelable: true, preventDefault: () => { prevented = true; } });
    return prevented;
  };
  const wheel = (target, dy) => { let prevented = false; ls.wheel?.({ target, deltaX: 0, deltaY: dy, ctrlKey: false, preventDefault: () => { prevented = true; } }); return prevented; };
  return { node, fire, wheel, ls };
}
const TB = (name, f) => { try { chk(name, !!M?.pageScrollLock && !!M?.shouldBlockTouchMove && f()); } catch (e) { chk(name, false, e?.message); } };
const Lock = (node, o) => M.pageScrollLock(node, o);
TB('B1 觸控裝置＋body:false：body 樣式完全不動；拖遮罩 ⇒ 擋下', () => {
  mq = true; const { node, fire } = mkNode(); const g = Lock(node, { body: false }); const dim = mkEl(node);
  const r = bodyStyle.position === '' && fire(dim, 0, 300, 0, 200) === true; g.destroy(); return r && bodyStyle.position === '';
});
TB('B2 拖可捲的面板內容、往還能捲的方向 ⇒ 放行（兩個方向）', () => {
  const { node, fire } = mkNode(); Lock(node, { body: false }); const body = mkEl(node, { _ov: 'auto', scrollHeight: 1000, clientHeight: 400, scrollTop: 100 }); const item = mkEl(body);
  return fire(item, 0, 300, 0, 200) === false && fire(item, 0, 200, 0, 300) === false;
});
TB('B3 面板內容捲到底再往下捲 ⇒ 擋下；往上照放', () => {
  const { node, fire } = mkNode(); Lock(node, { body: false }); const body = mkEl(node, { _ov: 'auto', scrollHeight: 1000, clientHeight: 400, scrollTop: 600 }); const item = mkEl(body);
  return fire(item, 0, 300, 0, 200) === true && fire(item, 0, 200, 0, 300) === false;
});
TB('B4 雙指（縮放）不擋；拆除後不再攔', () => {
  const { node, fire, ls } = mkNode(); const g = Lock(node, { body: false }); const dim = mkEl(node);
  const two = fire(dim, 0, 300, 0, 200, 2); g.destroy(); return two === false && !ls.touchmove && !ls.touchstart;
});
TB('B5 滑桿任何方向不擋；文字框橫向（選字）不擋、直向且捲不動照擋（不讓拖曳從輸入框漏到背景）', () => {
  const { node, fire } = mkNode(); Lock(node, { body: false });
  const rng = mkEl(node, { _sel: 'input[type="range"] input' }); const ta = mkEl(node, { _sel: 'textarea' });
  return fire(rng, 100, 300, 160, 300) === false && fire(rng, 100, 300, 100, 200) === false
    && fire(ta, 100, 300, 160, 300) === false && fire(ta, 0, 300, 0, 200) === true;
});
TB('B6 位移不到 6px 先不擋；橫向要明顯為主（>2 倍）才算橫向：直捲清單裡斜著起手照放、明顯橫拖且橫向捲不動才擋', () => {
  const { node, fire } = mkNode(); Lock(node, { body: false }); const body = mkEl(node, { _ov: 'auto', scrollHeight: 1000, clientHeight: 400, scrollTop: 100 }); const item = mkEl(body);
  return fire(item, 0, 300, 5, 296) === false && fire(item, 0, 300, 9, 294) === false && fire(item, 0, 300, 40, 295) === true
    && M.shouldBlockTouchMove(node, item, 0, 0) === false && M.shouldBlockTouchMove(node, item, 30, 0) === true
    && M.shouldBlockTouchMove(node, item, 12, 8) === false   // 斜拖（dx 12、dy 8，直向捲得動）⇒ 當直向，放行
    && M.shouldBlockTouchMove(node, mkEl(node), 0, 5) === false && M.shouldBlockTouchMove(node, mkEl(node), 0, 6) === true;   // 死區：捲不動的地方 5px 不擋、6px 擋
});
TB('B7 alsoBlock：開著時底部選單（.sbn）上的拖曳擋下、其他地方不管；拆除後移除', () => {
  const { node } = mkNode(); const g = Lock(node, { body: false, alsoBlock: '.sbn' });
  const ev = (target) => { let p = false; docLs.touchmove?.({ target, cancelable: true, preventDefault: () => { p = true; } }); return p; };
  const nav = mkEl(null, { _sel: '.sbn' }), other = mkEl(null);
  const r = ev(nav) === true && ev(other) === false; g.destroy(); return r && !docLs.touchmove;
});
// B8 是零回歸（上一版本來就成立）：只要求 pageScrollLock 存在，不要求新函式 ⇒ BASE 上也該綠
const TB0 = (name, f) => { try { chk(name, !!M?.pageScrollLock && f()); } catch (e) { chk(name, false, e?.message); } };
TB0('B8 零回歸：不帶選項時觸控裝置照舊鎖 body（其他頁面不受影響），關掉還原', () => {
  mq = true; const { node } = mkNode(); const g = Lock(node); const locked = bodyStyle.position === 'fixed'; g.destroy(); return locked && bodyStyle.position === '';
});
TB('B9 桌機（滑鼠）＋body:false：滾輪擋板仍在——面板頁首上滾不傳到整頁，遮罩（data-scroll-outside）上照常捲', () => {
  mq = false; const { node, wheel } = mkNode(); const g = Lock(node, { body: false });
  const head = mkEl(node); const dim = mkEl(node, { _sel: '[data-scroll-outside]' });
  const r = wheel(head, 100) === true && wheel(dim, 100) === false; g.destroy(); return r;
});

console.log('S 合成頁（真瀏覽器，打包本版 page-scroll-lock）');
const chromium = pwChromium('v6.736');
const browser = chromium ? await pwLaunchWith(chromium, 'v6.736') : null;
if (!browser) console.log('  ENV-SKIP S、C（沒有可用的 Chromium）');
else {
  let IIFE = '';
  try {
    const r = await build({ entryPoints: [join(ROOT, 'src/lib/page-scroll-lock.ts')], bundle: true, format: 'iife', globalName: 'PSL', write: false, logLevel: 'error' });
    IIFE = r.outputFiles[0].text;
  } catch (e) { console.log('  （IIFE 打包失敗：' + String(e?.message ?? e).slice(0, 200) + '）'); }
  const HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
    body{margin:0} .tall{height:4000px;background:linear-gradient(#eee,#999)}
    .sbn{position:fixed;left:0;right:0;bottom:0;height:56px;background:#cde;z-index:50}
    #dim{position:fixed;inset:0;z-index:44;background:rgba(0,0,0,.2);border:0}
    #aph{position:fixed;z-index:45;display:flex;flex-direction:column;background:#fff}
    #head{height:80px;flex:none;background:#efe} #bd{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain}
    @media (min-width:1024px){#aph{top:58px;right:0;bottom:0;width:460px}}
    @media (max-width:1023px){#dim{display:none}#aph{left:0;right:0;top:0;bottom:56px}}
  </style></head><body><div class="tall"></div><nav class="sbn">nav</nav>
  <div id="wrap"><button id="dim" data-scroll-outside></button><section id="aph"><header id="head">head</header><div id="bd"><div style="height:2000px">content</div></div></section></div>
  </body></html>`;
  const page = async (opt) => {
    const c = await browser.newContext(opt); const p = await c.newPage(); await p.setContent(HTML);
    if (IIFE) await p.addScriptTag({ content: IIFE });
    await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(100); return { c, p };
  };
  const st = (p) => p.evaluate(() => ({ y: Math.round(scrollY), bd: Math.round(document.getElementById('bd').scrollTop), pos: document.body.style.position }));
  try {
    { // 觸控（手機 390）
      const { c, p } = await page({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const cdp = await c.newCDPSession(p);
      const drag = async (x, y0, y1) => {
        const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        await tp('touchStart', y0); for (let i = 1; i <= 6; i++) await tp('touchMove', Math.round(y0 + (y1 - y0) * i / 6));
        for (let k = 0; k < 3; k++) { await new Promise((r) => setTimeout(r, 60)); await tp('touchMove', y1); }   // 停住再放開：不要甩動慣性，免得放開後還在捲
        await tp('touchEnd', y1); await p.waitForTimeout(250);
      };
      const reset = () => p.evaluate(() => { window.scrollTo(0, 600); document.getElementById('bd').scrollTop = 0; });
      await drag(195, 60, 10); const ctl = await st(p); await reset();
      chk('S0 正對照：沒掛擋板時，在面板頁首上拖曳會捲動背景（證明這個拖法真的捲得動）', ctl.y > 600, JSON.stringify(ctl));
      await p.waitForTimeout(300); await drag(195, 830, 780); const ctlNav = await st(p); await reset(); await p.waitForTimeout(300);
      chk('S0b 正對照：沒掛擋板時，在底部選單（fixed）上拖曳也會捲動背景（S3 才有意義）', ctlNav.y > 600, JSON.stringify(ctlNav));
      const ok = await p.evaluate(() => { if (!window.PSL?.pageScrollLock) return false; window.__g = window.PSL.pageScrollLock(document.getElementById('wrap'), { body: false, alsoBlock: '.sbn' }); return true; });
      await drag(195, 60, 10); const s1 = await st(p);
      chk('S1 掛上 body:false：body 沒被改成 fixed；在面板頁首上拖曳背景不捲', ok && s1.pos !== 'fixed' && s1.y === 600, JSON.stringify(s1));
      await drag(195, 600, 300); const s2 = await st(p);
      chk('S2 在面板內容上拖曳：面板自己捲、背景不動', ok && s2.bd > 0 && s2.y === 600, JSON.stringify(s2));
      await reset(); await drag(195, 830, 780); const s3 = await st(p);
      chk('S3 面板開著時在底部選單（.sbn）上拖曳：背景不捲', ok && s3.y === 600, JSON.stringify(s3));
      await p.evaluate(() => window.__g?.destroy()); await reset(); await drag(195, 60, 10); const s4 = await st(p);
      chk('S4 拆除後同樣拖法又會捲（監聽器有確實移除）', ok && s4.y > 600, JSON.stringify(s4));
      await c.close();
    }
    { // 桌機滑鼠（1280）
      const { c, p } = await page({ viewport: { width: 1280, height: 800 } });
      const wh = async (x, y) => { await p.mouse.move(x, y); await p.mouse.wheel(0, 300); await p.waitForTimeout(400); };
      const reset = () => p.evaluate(() => { window.scrollTo(0, 600); document.getElementById('bd').scrollTop = 0; });
      await wh(1100, 100); const ctl = await st(p); await reset();
      chk('S5 正對照：沒掛擋板時，滑鼠在抽屜頁首上滾輪會捲到背景', ctl.y > 600, JSON.stringify(ctl));
      const ok = await p.evaluate(() => { if (!window.PSL?.pageScrollLock) return false; window.PSL.pageScrollLock(document.getElementById('wrap'), { body: false, alsoBlock: '.sbn' }); return true; });
      await wh(1100, 100); const w1 = await st(p); await reset();
      await wh(1100, 500); const w2 = await st(p); await reset();
      await wh(300, 400); const w3 = await st(p);
      chk('S6 body:false 在桌機仍擋滾輪：抽屜頁首上不捲背景；抽屜內容自己捲；遮罩（外面）照常捲整頁（v6.458 裁定）',
        ok && w1.y === 600 && w2.bd > 0 && w2.y === 600 && w3.y > 600, JSON.stringify({ w1, w2, w3 }));
      await c.close();
    }
  } catch (e) { chk('S 合成頁流程沒有拋錯', false, e?.message); }

  console.log('C 真站（build/）');
  const BUILD = join(ROOT, 'build');
  if (!existsSync(join(BUILD, '404.html'))) console.log('  ENV-SKIP C（沒有 build/；CI 的 build 步驟之後才有）');
  else {
    const MIME = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
    const srv = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x'); let p = join(BUILD, decodeURIComponent(u.pathname));
      if (u.pathname.startsWith('/api/')) { res.writeHead(404); res.end(); return; }
      if (existsSync(p.replace(/\/$/, '') + '.html') && !p.endsWith('.html')) p = p.replace(/\/$/, '') + '.html'; else if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html');
      if (!existsSync(p)) p = join(BUILD, '404.html');
      res.writeHead(200, { 'content-type': MIME[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream' }); createReadStream(p).pipe(res);
    });
    await new Promise((r) => srv.listen(0, r));
    const B = 'http://127.0.0.1:' + srv.address().port;
    try {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      await c.addInitScript(() => { try { localStorage.setItem('ptcg_acct_v1', JSON.stringify({ uid: 'u1', anon: false, email: 'w…@x.tw', nick: 'W', avatar: null, frame: null, pw: true })); } catch { /* */ } });
      await c.route(/googleapis|firebase|gstatic|asia\.pokemon-card|github\.io/, (r) => r.abort());
      const p = await c.newPage();
      await p.goto(B + '/cards'); await p.waitForSelector('.sa-bottom .sa-tab', { timeout: 20000 }); await p.waitForTimeout(1500);
      // 讓頁面夠長並捲到中間（模擬玩家已經往下滑過）
      await p.evaluate(() => { const pad = document.createElement('div'); pad.style.height = '3000px'; document.body.appendChild(pad); window.scrollTo(0, 600); });
      await p.waitForTimeout(200);
      const snap = () => p.evaluate(() => ({ y: Math.round(window.scrollY), bodyPos: document.body.style.position, navBottom: Math.round(document.querySelector('.sbn')?.getBoundingClientRect().bottom ?? -1), vh: innerHeight }));
      const cdp = await c.newCDPSession(p);
      const drag = async (y0, y1) => {
        const tp = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 195, y }] });
        await tp('touchStart', y0); for (let i = 1; i <= 6; i++) await tp('touchMove', Math.round(y0 + (y1 - y0) * i / 6));
        for (let k = 0; k < 3; k++) { await new Promise((r) => setTimeout(r, 60)); await tp('touchMove', y1); }   // 停住再放開：不要甩動慣性，免得放開後還在捲
        await tp('touchEnd', y1); await p.waitForTimeout(300);
      };
      await drag(200, 60); const ctl = await snap(); await p.evaluate(() => window.scrollTo(0, 600)); await p.waitForTimeout(600);
      chk('C0 正對照：選單關著時同樣的拖法會捲動頁面', ctl.y > 600, JSON.stringify(ctl));
      const s0 = await snap();
      await p.click('.sa-bottom .sa-tab'); await p.waitForTimeout(300);
      const s1 = await snap();
      // 先拖選單（遮罩上的拖曳結束時算一次點擊，會把選單關掉，所以放最後）
      const sheetTop = await p.evaluate(() => Math.round(document.querySelector('.sa-sheet')?.getBoundingClientRect().top ?? -1));
      await drag(sheetTop + 70, sheetTop + 5);   // 在選單上往上拖（選單內容不夠長、捲不動 ⇒ 由 JS 擋板擋）
      const s3 = await snap();
      await drag(200, 60);   // 在遮罩上往上拖（⚠ 遮罩另有 CSS touch-action:none，這一條主要守「body 不 fixed、不跳」；JS 判準由 B／S 守）
      const s2 = await snap();
      chk('C1 已捲到頁面中間時打開手機選單：body 沒被改成 fixed、捲動位置不變、底部選單仍貼齊畫面底部',
        s1.bodyPos !== 'fixed' && s1.y === s0.y && s0.y > 0 && s1.navBottom === s0.navBottom && s1.navBottom === s1.vh, JSON.stringify({ s0, s1 }));
      chk('C2 在遮罩上、選單上拖曳：背景都不會被帶著捲', s2.y === s1.y && s3.y === s1.y && sheetTop > 0 && s2.bodyPos !== 'fixed', JSON.stringify({ s1, s2, s3, sheetTop }));
      await c.close();
    } catch (e) { chk('C 真站流程沒有拋錯', false, e?.message); }
    finally { srv.close(); }
  }
  await browser.close();
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
