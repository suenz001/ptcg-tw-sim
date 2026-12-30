#!/usr/bin/env node
// ⭐v6.734 sol 6.2 獨立審查（v6.733）1 P1／3 P2／4 P3 的守衛（行為為主）：
//   A ?acct= 只在自己的目的頁有效；登出絕不由網址直接執行（只打開選單）；牌桌／等待室／等待進場一律不動作（P1）
//   B 全站登入回呼 → 本機存檔（老會員不再被當成未登入；換帳號、登出、匿名隔離）（P2-2）
//   C 私聊第一次動態載入的競態：載入期間關面板／離頁／換帳號 ⇒ 不啟動輪詢（P2-3）
//   D 選單項目只在按了有作用時顯示（P3-1）；「⬜ 本機」恢復（P3-3）；錦標賽等待進場不給 Google 綁定（P3-2）
//   E 接線：tracking.ts 的既有回呼呼叫中央函式；Host 驗目的頁；SiteAccount 選單生命週期；對戰頁改用 dm-opener
//   F 真瀏覽器（build/）：手機選單開著 ⇒ 進牌桌畫面／切到桌機版 ⇒ 選單、遮罩、捲動鎖都解除（P2-1）
// HEAD-FAIL：v6.733 沒有這些函式與接線 ⇒ 逐條各自紅（缺函式包成單條失敗）。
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
const T = async (name, f) => { try { chk(name, await f()); } catch (e) { chk(name, false, e?.message); } };

// ── 打包兩支模組（account-store、dm-opener）──
const E = join(ROOT, '.v6734-e.ts'), O = join(ROOT, '.v6734-o.mjs');
process.on('exit', () => { for (const p of [E, O]) { try { unlinkSync(p); } catch { /* noop */ } } });
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let A = null;
try {
  const dmPath = existsSync(join(ROOT, 'src/lib/friends/dm-opener.ts')) ? "export * from './src/lib/friends/dm-opener';\n" : '';
  writeFileSync(E, "export * from './src/lib/account/account-store';\n" + dmPath);
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error' });
  A = await import(pathToFileURL(O).href + '?t=' + Date.now());
} catch (e) { console.log('  （模組載入失敗：' + String(e?.message ?? e).slice(0, 200) + '）'); }
const F = (n) => (A && typeof A[n] === 'function' ? A[n] : () => { throw new Error('MISSING ' + n); });
const val = (st) => { let x; st.subscribe((v) => { x = v; })(); return x; };

const fns = { c: () => {}, p: () => {}, o: () => {} };
const snip = () => 'S';
const regLogged = { uid: 'u1', ready: true, email: 'a@b.c', anonymous: false, syncStatus: 'synced', onChangePassword: fns.p, onSignOut: fns.o, panels: { profile: snip, friends: snip, notify: snip } };
const regAnon = { uid: 'a1', ready: true, email: null, anonymous: true, syncStatus: 'idle', onCreateAccount: fns.c };

console.log('A ?acct=（P1）');
await T('A1 每種參數只在自己的目的頁有效（/tournament?acct=signout 之類一律不收）；結尾斜線不影響；好友沒有網址參數',
  () => F('acctIntentAllowedOn')('signout', '/decks') && F('acctIntentAllowedOn')('signout', '/decks/') && !F('acctIntentAllowedOn')('signout', '/tournament')
    && !F('acctIntentAllowedOn')('signout', '/game') && !F('acctIntentAllowedOn')('password', '/tournament') && F('acctIntentAllowedOn')('profile', '/game')
    && F('acctIntentAllowedOn')('notify', '/tournament') && !F('acctIntentAllowedOn')('notify', '/game') && !F('acctIntentAllowedOn')('friends', '/friends')
    && F('acctIntentAllowedOn')('login', '/decks') && !F('acctIntentAllowedOn')('login', '/'));
await T('A1b 進頁判讀（Host 唯一呼叫的 acctIntentFromLocation）：/tournament?acct=signout ⇒ null；含 base 的 /decks?acct=signout ⇒ signout；白名單外 ⇒ null',
  () => F('acctIntentFromLocation')('?acct=signout', '/tournament', '') === null && F('acctIntentFromLocation')('?acct=signout', '/ptcg-tw-sim/tournament', '/ptcg-tw-sim') === null
    && F('acctIntentFromLocation')('?acct=signout', '/ptcg-tw-sim/decks', '/ptcg-tw-sim') === 'signout' && F('acctIntentFromLocation')('?acct=signout', '/decks/', '') === 'signout'
    && F('acctIntentFromLocation')('?acct=evil', '/decks', '') === null && F('acctIntentFromLocation')('?acct=profile', '/decks', '') === null);
await T('A2 登出絕不由網址直接執行：已登入 ⇒ 只回「打開選單」，不回登出函式本身',
  () => { const a = F('acctIntentAction')(regLogged, 'signout'); return a.kind === 'menu' && !('fn' in a); });
await T('A3 牌桌、房間等待室、錦標賽等待進場（navBlocked）：任何網址參數都不動作',
  () => ['profile', 'notify', 'login', 'password', 'signout'].every((i) => F('acctIntentAction')({ ...regLogged, navBlocked: true }, i).kind === 'none')
    && F('acctIntentAction')({ ...regAnon, navBlocked: true }, 'login').kind === 'none');
await T('A4 正對照：正常跨頁登入、改密碼、面板照常（只對合法的人）',
  () => F('acctIntentAction')(regAnon, 'login').fn === fns.c && F('acctIntentAction')(regLogged, 'password').fn === fns.p
    && F('acctIntentAction')(regLogged, 'profile').panel === 'profile' && F('acctIntentAction')(regAnon, 'signout').kind === 'none');

console.log('B 登入回呼 → 本機存檔（P2-2）');
await T('B1 老會員（沒有存檔）登入回呼一來就寫：uid、遮罩信箱、有沒有密碼', () => {
  mem.clear(); A.accountCache.set(null);
  F('accountCacheFromAuth')({ uid: 'u1', isAnonymous: false, email: 'wilson@gmail.com', providerData: [{ providerId: 'password' }] });
  const c = F('readAccountCache')();
  return c && c.uid === 'u1' && !c.anon && c.email === 'wil…@gmail.com' && c.pw === true
    && F('acctView')(null, c).loggedIn === true && F('acctView')(null, c).showPassword === true;
});
await T('B1b 密碼信箱與 Google 信箱不同：存檔的信箱固定取密碼信箱（與對戰頁、牌組頁的 authUiState 一致，不會來回變）', () => {
  F('accountCacheFromAuth')({ uid: 'u1', isAnonymous: false, email: 'google@gmail.com', providerData: [{ providerId: 'google.com', email: 'google@gmail.com' }, { providerId: 'password', email: 'wilson@gmail.com' }] });
  const c = F('readAccountCache')();
  return c.email === 'wil…@gmail.com' && c.pw === true;
});
await T('B2 只有 Google 登入（沒有密碼）⇒ 不給改密碼；名片頭像不會被登入回呼洗掉', () => {
  F('writeAccountCache')({ uid: 'u1', nick: 'Wilson', avatar: { cardId: '19286', x: 0, y: 0, zoom: 1 } });
  F('accountCacheFromAuth')({ uid: 'u1', isAnonymous: false, email: 'wilson@gmail.com', providerData: [{ providerId: 'google.com' }] });
  const c = F('readAccountCache')();
  return c.pw === false && c.nick === 'Wilson' && c.avatar?.cardId === '19286' && F('acctView')(null, c).showPassword === false;
});
await T('B3 換帳號 ⇒ 上一個帳號的暱稱、頭像丟掉；匿名 ⇒ 不算登入；登出（null）⇒ 存檔清掉', () => {
  F('accountCacheFromAuth')({ uid: 'u2', isAnonymous: false, email: 'other@x.tw', providerData: [] });
  const c2 = F('readAccountCache')();
  F('accountCacheFromAuth')({ uid: 'a9', isAnonymous: true, email: null });
  const c3 = F('readAccountCache')();
  F('accountCacheFromAuth')(null);
  return c2.uid === 'u2' && c2.nick === '' && c2.avatar === null && c3.anon && F('acctView')(null, c3).loggedIn === false
    && F('readAccountCache')() === null && !mem.has('ptcg_acct_v1');
});

console.log('C 私聊動態載入競態（P2-3）');
const mkSess = () => { const s = { opened: [], closed: 0, open(f, n) { this.opened.push(f); }, close() { this.closed++; } }; return s; };
const deferred = () => { let res; const p = new Promise((r) => { res = r; }); return { p, res }; };
await T('C1 載入期間關掉面板（close）⇒ 載入完成後不 open（不會在背景輪詢）', async () => {
  const d = deferred(); const s = mkSess(); let gate = { open: true, uid: 'u1' };
  const op = F('createDmOpener')({ load: () => d.p, gate: () => gate });
  const pr = op.open('f1', 'n'); gate = { open: false, uid: 'u1' }; op.close(); d.res(s); const r = await pr;
  return r === false && s.opened.length === 0;
});
await T('C2 載入期間換帳號（uid 變）或面板已不在（gate 關）⇒ 不 open', async () => {
  const d1 = deferred(); const s1 = mkSess(); let g1 = { open: true, uid: 'u1' };
  const o1 = F('createDmOpener')({ load: () => d1.p, gate: () => g1 }); const p1 = o1.open('f', 'n'); g1 = { open: true, uid: 'u2' }; d1.res(s1);
  const d2 = deferred(); const s2 = mkSess(); let g2 = { open: true, uid: 'u1' };
  const o2 = F('createDmOpener')({ load: () => d2.p, gate: () => g2 }); const p2 = o2.open('f', 'n'); g2 = { open: false, uid: 'u1' }; d2.res(s2);
  return (await p1) === false && s1.opened.length === 0 && (await p2) === false && s2.opened.length === 0;
});
await T('C3 正對照：沒有被打斷 ⇒ 正常 open；第二次直接 open 不再載入；載入中再按另一位 ⇒ 只開最後那一位', async () => {
  const d = deferred(); const s = mkSess(); let loads = 0; const gate = { open: true, uid: 'u1' };
  const op = F('createDmOpener')({ load: () => { loads++; return d.p; }, gate: () => gate });
  const a = op.open('f1', 'n'); const b = op.open('f2', 'n'); d.res(s);
  const ra = await a, rb = await b; const rc = await op.open('f3', 'n');
  return ra === false && rb === true && rc === true && loads === 1 && JSON.stringify(s.opened) === '["f2","f3"]' && op.session === s;
});
await T('C5 模組下載失敗：錯誤照樣丟出（layout 的自動重新整理接得到）；下次再按會重新載入', async () => {
  let loads = 0; const s = mkSess(); const boom = new Error('Failed to fetch dynamically imported module');
  const op = F('createDmOpener')({ load: () => { loads++; return loads === 1 ? Promise.reject(boom) : Promise.resolve(s); }, gate: () => ({ open: true, uid: 'u1' }) });
  let thrown = null; try { await op.open('f1', 'n'); } catch (e) { thrown = e; }
  const r2 = await op.open('f2', 'n');
  return thrown === boom && r2 === true && loads === 2 && JSON.stringify(s.opened) === '["f2"]';
});
await T('C6 模組已載好、但面板已關（gate 關）⇒ 不 open', async () => {
  const s = mkSess(); let gate = { open: true, uid: 'u1' };
  const op = F('createDmOpener')({ load: () => Promise.resolve(s), gate: () => gate });
  await op.open('f1', 'n'); gate = { open: false, uid: 'u1' }; const r = await op.open('f2', 'n');
  return r === false && JSON.stringify(s.opened) === '["f1"]';
});
await T('C4 匿名或面板沒開時按 💬 ⇒ 連模組都不載入（零請求）', async () => {
  let loads = 0; const op = F('createDmOpener')({ load: () => { loads++; return Promise.resolve(mkSess()); }, gate: () => ({ open: true, uid: null }) });
  const op2 = F('createDmOpener')({ load: () => { loads++; return Promise.resolve(mkSess()); }, gate: () => ({ open: false, uid: 'u1' }) });
  return (await op.open('f', 'n')) === false && (await op2.open('f', 'n')) === false && loads === 0;
});

console.log('D 選單項目（P3-1）');
await T('D1 好友功能不可用（沒註冊好友面板）且這頁不准導頁 ⇒ 不顯示好友；可導頁或有面板 ⇒ 顯示', () => {
  const blocked = { ...regLogged, navBlocked: true, panels: { profile: snip, notify: snip } };
  const v1 = F('acctView')(blocked, null), v2 = F('acctView')({ ...blocked, navBlocked: false }, null), v3 = F('acctView')(regLogged, null);
  return v1.showFriends === false && v1.showProfile === true && v1.showNotify === true && v2.showFriends === true && v3.showFriends === true;
});

console.log('E 接線');
const TR = strip(R('src/lib/tracking.ts'));
const H = strip(R('src/lib/account/AccountPanelHost.svelte'));
const SA = strip(R('src/lib/account/SiteAccount.svelte'));
const G = strip(R('src/routes/game/+page.svelte'));
chk('E0 守衛會用 esbuild 直接打包的模組（account-store、dm-opener）不可以用 $lib 別名 import（CI 沒有 .svelte-kit，打包會失敗、整段變紅）',
  ['src/lib/account/account-store.ts', 'src/lib/friends/dm-opener.ts'].every((f) => { const t = strip(R(f)); return t.length > 0 && !/from ['"`]\$lib\//.test(t) && !/import\(['"`]\$lib\//.test(t); }));
chk('E1 tracking.ts 既有的 onAuthStateChanged 一進來就呼叫 accountCacheFromAuth（每一頁都有、零新請求）',
  /onAuthStateChanged\(auth, async \(user\) => \{\s*try \{ accountCacheFromAuth\(user\); \}/.test(TR) && /import \{ accountCacheFromAuth \} from '\.\/account\/account-store';/.test(TR));
chk('E2 Host：參數先從網址拿掉，只有目的頁才收（判讀只走 acctIntentFromLocation）；沒有同帳號的一次性記號只打開選單',
  /pending = acctIntentFromLocation\(location\.search, location\.pathname, base\);/.test(H) && H.indexOf('acctIntentFromLocation(location.search') < H.indexOf("searchParams.delete('acct')")
  && !/acctIntentAllowedOn/.test(H)
  && /signOutUid = takeAccountSignOut\(\);/.test(H)
  && /if \(signOutUid && signOutUid === reg\?\.uid && reg\.onSignOut\) untrack\(\(\) => reg\.onSignOut\?\.\(\)\);\s*else accountMenuRequest\.update\(\(n\) => n \+ 1\);/.test(H));
chk('E3 SiteAccount 選單生命週期：換頁收起；開著時監看牌桌畫面屬性與 1024px 斷點，任一成立就收起',
  /afterNavigate\(\(\) => \{ open = false; \}\);/.test(SA) && /attributeFilter: \['data-battle-view'\]/.test(SA)
  && /if \(html\.hasAttribute\('data-battle-view'\) \|\| !isMyBreakpoint\(\)\) open = false;/.test(SA));
chk('E4 選單項目照 acctView 顯示；同步狀態恢復「⬜ 本機」（syncStatus 為 null 的頁面不顯示）',
  ['showProfile', 'showFriends', 'showNotify'].every((k) => SA.includes('{#if v.' + k + '}')) && /: syncStatus != null \? '⬜ 本機'/.test(SA));
chk('E5 對戰頁私聊改用 createDmOpener（gate＝好友面板開著＋非匿名 uid＋頁面還在），舊的 _dmLoading 拿掉',
  /const _dmOpener = createDmOpener<DmSession>\(\{/.test(G) && /gate: \(\) => \(\{ open: friendsPaneOpen && !_dmDestroyed, uid: firebaseUser && !firebaseUser\.isAnonymous \? firebaseUser\.uid : null \}\)/.test(G)
  && !/_dmLoading/.test(G) && !/\b_dm\b/.test(G) && /onretry=\{\(\) => _dmSess\(\)\?\.retry\(\)\}/.test(G) && /onDestroy\(\(\) => \{ _dmDestroyed = true; closeDm\(\); \}\);/.test(G));
chk('E6 錦標賽等待進場不提供 Google 綁定／解除（與登出、改密碼一致）',
  /googleUser: tWaiting \? undefined : firebaseUser,/.test(G) && /onGoogleComplete: tWaiting \? undefined :/.test(G));

// ── F 真瀏覽器 ──
console.log('F 真瀏覽器（build/）');
const BUILD = join(ROOT, 'build');
if (!existsSync(join(BUILD, '404.html'))) console.log('  ENV-SKIP F（沒有 build/；CI 的 build 步驟之後才有）');
else {
  const chromium = pwChromium('v6.734');
  const browser = chromium ? await pwLaunchWith(chromium, 'v6.734') : null;
  if (!browser) console.log('  ENV-SKIP F（沒有可用的 Chromium）');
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
    const cache = JSON.stringify({ uid: 'u1', anon: false, email: 'wil…@gmail.com', nick: 'Wilson', avatar: null, frame: null, pw: true });
    const ctxOf = async (opt) => {
      const c = await browser.newContext({ ...opt, serviceWorkers: 'block' });
      await c.addInitScript((x) => { try { localStorage.setItem('ptcg_acct_v1', x); } catch { /* */ } }, cache);
      await c.route(/googleapis|firebase|gstatic|asia\.pokemon-card|github\.io/, (r) => r.abort());
      return c;
    };
    // ⭐v6.736（Rule 40）手機選單不再改 body（不加 page-scroll-locked、不設 position:fixed），改用 pageScrollLock 的 body:false 模式（觸控擋板掛在 .sa-portal 上）；
    //   「收起後沒有殘留」的意圖不變：選單、遮罩、觸控擋板都要不見，body 也不可以是 fixed
    const state = (p) => p.evaluate(() => ({ menu: !!document.querySelector('.sa-sheet, .sa-menu'), dim: !!document.querySelector('.sa-dim'), lock: document.documentElement.classList.contains('page-scroll-locked'), guard: !!document.querySelector('.sa-portal'), bodyFixed: document.body.style.position === 'fixed' }));
    try {
      const mob = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
      // F1 手機選單開著 ⇒ 進牌桌畫面
      { const c = await ctxOf(mob); const p = await c.newPage(); await p.goto(B + '/'); await p.waitForSelector('.sa-bottom .sa-tab', { timeout: 15000 });
        await p.waitForTimeout(800); await p.click('.sa-bottom .sa-tab'); await p.waitForTimeout(300); const before = await state(p);
        await p.evaluate(() => document.documentElement.setAttribute('data-battle-view', '')); await p.waitForTimeout(300); const after = await state(p);
        chk('F1 手機選單開著時進牌桌畫面 ⇒ 選單、遮罩、背景捲動鎖都解除', before.menu && before.dim && before.guard && !before.bodyFixed && !after.menu && !after.dim && !after.guard && !after.lock && !after.bodyFixed, JSON.stringify({ before, after }));
        await c.close(); }
      // F2 手機選單開著 ⇒ 視窗拉寬到桌機版
      { const c = await ctxOf(mob); const p = await c.newPage(); await p.goto(B + '/'); await p.waitForSelector('.sa-bottom .sa-tab', { timeout: 15000 });
        await p.waitForTimeout(800); await p.click('.sa-bottom .sa-tab'); await p.waitForTimeout(300); const before = await state(p);
        await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400); const after = await state(p);
        chk('F2 手機選單開著時切到 1280px 桌機版 ⇒ 選單、遮罩、背景捲動鎖都解除', before.menu && before.guard && !after.menu && !after.dim && !after.guard && !after.lock && !after.bodyFixed, JSON.stringify({ before, after }));
        await c.close(); }
      // （複審 P3：原 F3「/tournament?acct=signout」在擋掉 Firebase 的環境裡頁面永遠不會 ready，v6.733 也會綠＝安慰劑，已拿掉；
      //   目的頁判讀改由 A1b 直接驗 Host 唯一呼叫的 acctIntentFromLocation）
    } catch (e) { chk('F 真瀏覽器流程沒有拋錯', false, e?.message); }
    finally { await browser.close(); srv.close(); }
  }
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
