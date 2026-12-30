#!/usr/bin/env node
// v6.750 守衛：A／B 積分賽排行榜拿掉勝敗；C 帳號選單「我的名片」在目前這一頁打開（不再跳到對戰頁）
//   積分賽排行榜只顯示積分，不顯示勝敗戰績（站長 2026-12-22）。自己的「我的積分」卡片照樣有勝敗。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { pwLaunch } from './lib/pw.mjs';
import { envSkip } from './lib/env-skip.mjs';
import { bundleAccount, openAccount } from './lib/mount-account-panel.mjs';
import { bundlePanel, openPanel } from './lib/mount-ranked-panel.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'b104313437adc3427e8f48bdedde8b7dd303084c';   // v6.749
const FILE = 'src/routes/ranked/+page.svelte', norm = (s) => s.replace(/\r\n/g, '\n');
const PAGE = norm(readFileSync(join(ROOT, FILE), 'utf8'));
let pass = 0, fail = 0;
async function t(name, fn) { try { await fn(); console.log('  ✅ ' + name); pass++; } catch (e) { console.log('  ❌ ' + name + '：' + String(e?.message ?? e).slice(0, 300)); fail++; } }
const board = (src) => {
  const i = src.indexOf('<table class="lb">'), j = src.indexOf('</table>', i); assert.ok(i > 0 && j > i); const tb = src.slice(i, j);
  assert.ok(!/r\.(wins|losses)|戰績|勝率| 勝 | 敗/.test(tb), '排行榜不可顯示勝敗');
  const cols = (s) => (s.match(/<t[hd][ >]/g) ?? []).length; assert.deepEqual([cols(tb.slice(0, tb.indexOf('</thead>'))), cols(tb.slice(tb.indexOf('</thead>')))], [4, 4], '表頭與內容欄數一致：名次、玩家、階級、積分');
  assert.ok(tb.includes('<td class="num rt">{r.rating}</td>'), '積分要留著');
};
await t('A1 排行榜（寬窄版）沒有勝敗，欄數對齊', () => board(PAGE));
await t('A2 自己的勝敗照樣顯示', () => { assert.ok(PAGE.includes('<b>{me.wins}</b><span>勝</span>') && PAGE.includes('<b>{me.losses}</b><span>敗</span>')); });
// ── A3／A4 自己的頭像（積分賽頁不再只寫「我」）──
const mineOf = (src) => { const i = src.indexOf('  const mine = $derived('); assert.ok(i > 0, '沒有讀自己的名片'); return src.slice(i, src.indexOf('  // 這台瀏覽器從沒讀過名片', i)).replace(/\$derived\(/g, '(').replace(/\$accountCache/g, 'C'); };
const avatarChk = (src) => {
  assert.equal((src.match(/<AvatarCircle avatar=\{myAvatar\} frame=\{myFrame\} name=\{myNick\} size=\{(72|26)\} \/>/g) ?? []).length, 2, '我的積分、我的名次兩處都要用名片頭像'); assert.ok(!/<AvatarCircle[^>]*name="我"/.test(src));
  assert.equal(src.split('  $effect(() => { if (uid && me) void ensureMyProfileCached(uid); });').length - 1, 1, '補讀只看 uid 與 me（不可讀 accountCache，會自我觸發）');
  const f = new Function('C', 'uid', 'accountDisplayName', mineOf(src) + '\nreturn [myAvatar, myNick];'), dn = (c) => (c ? c.nick || '' : ''), av = { cardId: '1', x: 0.5, y: 0.5, zoom: 1 };
  assert.deepEqual(f({ uid: 'u1', nick: '小明', avatar: av }, 'u1', dn), [av, '小明']); assert.deepEqual(f({ uid: 'u2', nick: '別人', avatar: av }, 'u1', dn), [null, '玩家'], '別的帳號的頭像不可以拿來用'); assert.deepEqual(f(null, 'u1', dn), [null, '玩家']);
};
await t('A3 我的積分、我的名次顯示自己的名片頭像；別的帳號的不用', () => avatarChk(PAGE));
await t('A4 補讀名片：從沒讀過才讀、一次為限、讀過就零請求；換帳號不寫回舊的', async () => {
  let build; try { ({ build } = await import('esbuild')); } catch { envSkip('test-v6750 A4', '沒有 esbuild'); return; }
  const o = await build({ entryPoints: [join(ROOT, 'src/lib/profile/my-profile-cache.ts')], bundle: true, write: false, format: 'iife', globalName: 'M', footer: { js: 'return { M, S: globalThis.__S };' }, plugins: [{ name: 's', setup(b) {
    b.onResolve({ filter: /account-store$/ }, () => ({ path: 'a', namespace: 'st' })); b.onResolve({ filter: /auth-ctx$/ }, () => ({ path: 'c', namespace: 'st' })); b.onResolve({ filter: /profile-api$/ }, () => ({ path: 'p', namespace: 'st' })); b.onResolve({ filter: /^svelte\/store$/ }, () => ({ path: 's', namespace: 'st' }));
    b.onLoad({ filter: /.*/, namespace: 'st' }, (a) => ({ contents: { a: 'export const accountCache = T; export const writeAccountCache = (x) => { T.w.push(x); T.cache = { ...x }; };', c: "export const friendsCtxFromAuth = async () => (T.user ? { uid: T.user, token: 't' } : null);", p: "export const fetchMyProfile = async () => { T.reads++; await T.during?.(); return T.fail ? { ok: false } : { ok: true, data: { nick: '', defaultNick: '預設', avatar: null, avatarFrame: null } }; };", s: 'export const get = (x) => x.cache;' }[a.path] })); } }] });
  const run = async (T, n = 3) => { Object.assign(T, { reads: 0, w: [] }); const { M } = new Function('T', o.outputFiles[0].text)(T); for (let i = 0; i < n; i++) await M.ensureMyProfileCached('u1'); return T; };
  let T = await run({ user: 'u1', cache: { uid: 'u1', nick: '小明', named: true } }); assert.equal(T.reads, 0, '讀過就不再發請求'); T = await run({ user: 'u1', cache: { uid: 'u1', nick: '' } }); assert.equal(T.reads, 1); assert.equal(T.w[0].nick, '預設');
  T = await run({ user: 'u1', cache: null, fail: true }); assert.equal(T.reads, 1, '失敗也不重試'); assert.equal(T.w.length, 0); T = { user: 'u1', cache: null }; T.during = () => { T.user = 'u2'; }; await run(T, 1); assert.equal(T.w.length, 0, '讀取期間換帳號 ⇒ 不寫'); T = { user: 'u1', cache: null }; T.during = () => { T.cache = { uid: 'u1', nick: '剛存的', named: true }; }; await run(T, 1); assert.equal(T.w.length, 0, '讀取期間剛存好新名片 ⇒ 不可蓋回舊的');
});
await t('A5 網站更新後載不到舊的樣式檔 ⇒ 認得出是舊分頁', () => { assert.ok(norm(readFileSync(join(ROOT, 'src/lib/sw-policy.ts'), 'utf8')).includes("m.includes('unable to preload css')")); });
await t('B1 HEAD-FAIL：v6.749 會顯示', () => { if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6750 B1', '由 B2 突變涵蓋'); return; } const r = readBaseBlob(ROOT, BASE, FILE); assert.ok(r.ok); assert.throws(() => board(norm(r.out))); assert.throws(() => avatarChk(norm(r.out))); });
await t('B2 突變翻紅', () => { const a = '<td class="num rt">{r.rating}</td>'; assert.equal(PAGE.split(a).length - 1, 1); assert.throws(() => board(PAGE.replace(a, () => '<td class="num">{r.wins}</td>' + a))); assert.throws(() => board(PAGE.replace(a, ''))); const m = '$accountCache.uid === uid'; assert.equal(PAGE.split(m).length - 1, 1); assert.throws(() => avatarChk(PAGE.replace(m, () => 'true'))); });

// ── C 我的名片（真的編譯、掛載帳號選單＋帳號面板）──
const C = {};
const openMine = async (h) => { await h.menu(); assert.equal(await h.item().count(), 1, '選單要有「我的名片」'); await h.item().click(); await h.pg.waitForTimeout(250); };
const nick = (h) => h.pg.locator('.aph input[type=text], .aph input.ppe-input').first();
const done = async (h) => { assert.deepEqual(h.errors, []); await h.pg.close(); };
C.here = async (b, c) => {
  for (const width of [1280, 390]) for (const reg of [null, {}]) {   // null＝沒註冊的頁面（首頁、積分賽…）；{}＝有註冊但沒有名片面板（牌組編輯器）
    const h = await openAccount(b, c, { width, reg }); await openMine(h); assert.equal(await h.path(), '/ranked', '不可以換頁'); assert.deepEqual((await h.T()).goto, []);
    assert.equal(await nick(h).inputValue(), '小明', '名片編輯器要在這一頁打開'); assert.equal((await h.T()).reads, 1, '名片只讀一次'); assert.equal((await h.pg.evaluate(() => JSON.parse(localStorage.getItem('ptcg_acct_v1')))).nick, '小明');
    const box = await h.panel().boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= width + 0.5, '不可超出畫面'); assert.ok(await h.pg.evaluate(() => { const e = document.querySelector('.aph-body'); return e.scrollWidth <= e.clientWidth; }), '面板不可左右捲');
    await h.pg.locator(width >= 1024 ? '.aph-x' : '.aph-back').click(); await h.pg.waitForTimeout(50); assert.equal(await h.panel().count(), 0); await done(h);
  }
};
C.late = async (b, c) => { const h = await openAccount(b, c, { ready: false }); await openMine(h); assert.ok(!(await h.panel().innerText()).includes('請先使用'), '登入狀態還在還原 ⇒ 等，不可誤報沒登入'); await h.pg.evaluate(() => { T.ready = true; }); await h.pg.waitForTimeout(250); assert.equal(await nick(h).inputValue(), '小明'); await done(h); };
C.own = async (b, c) => {
  const h = await openAccount(b, c, { reg: { own: true } }); await openMine(h); assert.equal(await h.pg.locator('#own').count(), 1, '頁面有自己的名片面板 ⇒ 用頁面的'); assert.equal((await h.T()).reads, 0); await done(h);
};
C.keep = async (b, c) => {   // 打開之後頁面才註冊自己的面板（登入狀態晚一點還原）⇒ 填到一半的內容不可以不見
  const h = await openAccount(b, c, {}); await openMine(h); await nick(h).fill('改到一半'); await h.pg.evaluate(() => { T.setReg({ own: true }); }); await h.pg.waitForTimeout(100); assert.equal(await nick(h).inputValue(), '改到一半'); assert.equal((await h.T()).reads, 1); await done(h);
};
C.blocked = async (b, c) => {   // 牌桌、房間等待室、錦標賽等待進場：照舊不提供；途中進了牌桌或登出 ⇒ 面板收起
  let h = await openAccount(b, c, { reg: { navBlocked: true } }); await h.menu(); assert.equal(await h.item().count(), 0); await done(h);
  h = await openAccount(b, c, { reg: {} }); await openMine(h); await h.pg.evaluate(() => { T.setReg({ navBlocked: true }); }); await h.pg.waitForTimeout(80); assert.equal(await h.panel().count(), 0); await done(h);
  h = await openAccount(b, c, {}); await openMine(h); await h.pg.evaluate(() => { T.logout(); }); await h.pg.waitForTimeout(80); assert.equal(await h.panel().count(), 0, '登出 ⇒ 收起'); await done(h);
  h = await openAccount(b, c, { cache: null }); await h.menu(); assert.equal(await h.item().count(), 0, '沒登入沒有這一項'); await done(h);
};
C.save = async (b, c) => {   // 在別頁改暱稱並儲存 ⇒ 對戰與積分賽配對用的名稱跟著換；只讀不存 ⇒ 不動
  const h = await openAccount(b, c, {}); await h.pg.evaluate(() => {}); const nm = () => h.pg.evaluate(() => JSON.parse(localStorage.getItem('ptcg_acct_v1') || '{}').nick);   // ⭐v6.778 對戰名稱只讀這一份存檔
  await openMine(h); await nick(h).fill('新名字'); await h.pg.locator('.ppe-save').click(); await h.pg.waitForTimeout(150); assert.equal(await nm(), '新名字'); assert.equal(await h.pg.evaluate(() => T.saves.length), 1); await done(h);
};
C.top = async (b, c) => {   // 單卡頁右上角的 ✕、私訊視窗、牌組頁視窗都是頁面自己的浮動元素 ⇒ 不可以疊在名片面板上（按到會離開頁面）
  const h = await openAccount(b, c, { width: 390 }); await h.pg.evaluate(() => { const x = document.createElement('button'); x.id = 'pagex'; x.style.cssText = 'position:fixed;top:8px;right:10px;width:45px;height:45px;z-index:200'; document.body.appendChild(x); });
  await openMine(h); assert.ok(await h.pg.evaluate(() => !!document.elementFromPoint(360, 30).closest('.aph')), '右上角要是面板，不是頁面的 ✕'); await done(h);
};
C.switch = async (b, c) => { const h = await openAccount(b, c, { cache: { uid: 'old' } }); await openMine(h); assert.equal((await h.T()).reads, 1, '存檔是舊帳號 ⇒ 仍只讀一次'); await h.pg.evaluate(() => { T.user = { uid: 'u2', isAnonymous: false }; }); await h.pg.waitForTimeout(200); assert.equal((await h.T()).reads, 2, '換了帳號 ⇒ 重讀新帳號的'); await done(h); };
const R = {};
R.nick = async (b, c) => { const h = await openPanel(b, c); assert.equal(await h.pg.locator('.mt input[type=text]').count(), 0, '⭐v6.778 沒有名稱欄'); await h.pg.evaluate(() => T.nick('新名字')); await h.wait(50); await h.pg.click('.mt .go'); await h.wait(300); assert.equal((await h.T()).log.find((x) => x[0] === 'join')?.[2], '新名字', '在本頁存了新暱稱 ⇒ 配對名稱跟著換'); assert.deepEqual(h.errors, []); await h.pg.close(); };
R.queueName = async (b, c) => {   // 排隊中改名片 ⇒ 這一場仍用排隊時的名稱（對手看到的前後一致）
  const h = await openPanel(b, c, { reply: "if (k === 'join') return V('found', { matchId: 'q1', opponentNick: '小華', msLeft: 15000 }); if (k === 'accept') return V('host', { matchId: 'q1' }); return V('found', { matchId: 'q1', opponentNick: '小華', msLeft: 9000 });" });
  await h.pg.click('.go'); await h.pg.waitForSelector('.dlg'); await h.pg.evaluate(() => T.nick('新名字')); await h.pg.click('.dlg .go'); await h.wait(200); assert.equal(await h.pg.evaluate(() => JSON.parse(sessionStorage.getItem('ptcg-ranked-handoff')).name), '阿明'); await h.pg.close();
};
const FOUND = "return k === 'leave' ? undefined : V('found', { matchId: 'q1', opponentNick: '小華', msLeft: 15000, opponentTier: 0 });";
R.focus = async (b, c) => {
  let h = await openPanel(b, c, { reply: FOUND }); await h.pg.evaluate(() => { const i = document.createElement('input'); i.id = 'typing'; document.body.appendChild(i); document.querySelector('.go').click(); i.focus(); }); await h.pg.waitForSelector('.dlg'); await h.wait(50);
  assert.ok(await h.pg.evaluate(() => document.activeElement?.classList.contains('dlg')), '正在打字 ⇒ 焦點放視窗，不放「接受」'); await h.pg.keyboard.press('Space'); await h.pg.keyboard.press('Enter'); await h.wait(50); assert.equal((await h.T()).log.filter((x) => x[0] === 'accept').length, 0, '不可誤觸接受'); await h.pg.keyboard.press('Tab'); assert.equal(await h.pg.evaluate(() => document.activeElement?.tagName), 'BUTTON'); await h.pg.close();
  h = await openPanel(b, c, { reply: FOUND }); await h.pg.click('.go'); await h.pg.waitForSelector('.dlg'); assert.equal(await h.pg.evaluate(() => document.activeElement?.textContent), '接受', '平常照舊放到「接受」'); await h.pg.close();
};
const browser = await pwLaunch('test-v6750 C 我的名片');
if (browser) {
  // 只有工具不在才算環境問題；編譯失敗就是失敗
  const tools = await Promise.all([import('esbuild'), import('svelte/compiler')]).then(() => true, () => false); let code = null;
  if (!tools) envSkip('test-v6750 C', '沒有 esbuild／svelte'); else await t('C0 編譯掛載', async () => { code = await bundleAccount(ROOT); });
  if (code) {
    for (const [k, v] of Object.entries({ here: 'C1 首頁、積分賽、牌組頁：就地打開、不換頁（桌機與手機）', late: 'C2 登入狀態還沒還原就按 ⇒ 等到還原再讀', own: 'C3 對戰頁照舊用自己的面板', keep: 'C4 打開後頁面才註冊 ⇒ 填到一半的內容留著', blocked: 'C5 牌桌／等待室不提供；登出就收起', save: 'C7 儲存暱稱 ⇒ 對戰名稱同步', top: 'C8 高過頁面自己的浮動元素', switch: 'C9 換帳號重讀、存檔過期不多讀' })) await t(v, () => C[k](browser, code));
    const rp = await bundlePanel(ROOT); await t('D1 配對名稱跟著名片暱稱換', () => R.nick(browser, rp)); await t('D3 排隊中改名片 ⇒ 這一場名稱前後一致', () => R.queueName(browser, rp)); await t('D2 打字時找到對手 ⇒ 不會誤觸接受', () => R.focus(browser, rp));
    await t('C6 突變都要翻紅', async () => {
      const alive = [];
      for (const [name, a, b, k] of [['名稱不跟', '$derived((void $accountCache, playerNameOf(uid)))', 'playerNameOf(uid)', 'nick'], ['照舊搶焦點', "if (el instanceof HTMLElement && el.matches(", 'if (false && el.matches(', 'focus']]) { let hit = 0; const c = await bundlePanel(ROOT, (s) => { hit += s.split(a).length - 1; return s.replace(a, () => b); }); assert.equal(hit, 1, name); try { await R[k](browser, c); alive.push(name); } catch { /* 預期翻紅 */ } }
      for (const [name, f, a, b, k] of [['不等登入狀態', 'MyProfilePanel.svelte', 'let uid = $state<string | null>(null);', "let uid = $state<string | null>('');", 'late'], ['不同步對戰名稱', 'MyProfilePanel.svelte', 'function saved(p: PlayerProfileSelf) { if (uid) cacheMyProfile(uid, p); }', 'function saved(p: PlayerProfileSelf) { void p; }', 'save'], ['疊層不提高', 'AccountPanelHost.svelte', ' class:aph-top={sharedOn}', '', 'top'], ['換帳號不重讀', 'MyProfilePanel.svelte', '{#key uid}', '{#key 1}', 'switch'],
        ['面板來源不鎖定', 'AccountPanelHost.svelte', 'const content = $derived(panel && !shared && reg', 'const content = $derived(panel && reg', 'keep'], ['進牌桌不收起', 'AccountPanelHost.svelte', 'shared && !reg?.navBlocked && ', 'shared && ', 'blocked'],
        ['登出不收起', 'AccountPanelHost.svelte', ' && acctView(reg, $accountCache).loggedIn);', ');', 'blocked'], ['一律用共用面板', 'AccountPanelHost.svelte', "p === 'profile' && !reg?.panels?.profile", "p === 'profile'", 'own'], ['共用面板不顯示', 'AccountPanelHost.svelte', '{#if panel && (content || sharedOn)}', '{#if panel && content}', 'here']]) {
        let hit = 0; const c = await bundleAccount(ROOT, (p, s) => { if (!p.endsWith('/' + f)) return s; hit = s.split(a).length - 1; return s.replace(a, () => b); }); assert.equal(hit, 1, '突變錨點不唯一：' + name);
        try { await C[k](browser, c); alive.push(name); } catch { /* 預期翻紅 */ }
      }
      assert.deepEqual(alive, []);
    });
  }
  await browser.close();
}
console.log(`\n=== v6.750：${pass} PASS / ${fail} FAIL ===`);
if (fail) process.exitCode = 1;
