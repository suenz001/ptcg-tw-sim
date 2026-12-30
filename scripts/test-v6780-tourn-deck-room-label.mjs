// v6.780 共用牌組列與對戰中房間標題
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const base = '88a1901049f544ac47c82169b9055abe183ff564';
const game = 'src/routes/game/+page.svelte';
const css = 'src/lib/battle-entry/BattleHubCss.svelte';
const read = path => normEol(readFileSync(join(root, path), 'utf8'));
function inspect(page, style) {
  const part = page.slice(page.indexOf('<BattleTabs active="tournament"'), page.indexOf('<BattleTabs active="game"'));
  const fn = page.match(/  function playingRoomLabel\([\s\S]*?\n  \}/)?.[0];
  const label = fn && new Function(transformSync(fn, { loader: 'ts' }).code + '\nreturn playingRoomLabel;')();
  const room = { roomId: 'Z5EX', autoMatch: true, roomName: '⚡ 自動配對：甲 vs 乙' };
  return {
    選牌: !part.includes('bind:value={tDeckId}') && (part.match(/報名牌組：<b>\{tDeckObj\?\.name/g) ?? []).length === 2,
    送出: (part.match(/disabled=\{tBusy \|\| !tDeckObj \|\| !tNickname/g) ?? []).length === 2,
    一般: label?.(room) === '⚡ 自動配對：Z5EX',
    積分: label?.({ ...room, roomName: '🏆 積分賽：甲 vs 乙' }) === '🏆 積分賽：Z5EX',
    自訂: label?.({ ...room, autoMatch: false }) === '⚡ 自動配對：甲 vs 乙 · Z5EX',
    接線: page.includes('{playingRoomLabel(r)}{#if r.allowUndo}'),
    底色: /\.be-r-s\.be-arch\) \{[^}]*background: var\(--ui-accent-soft\)/.test(style),
  };
}
const src = read(game), style = read(css);
for (const [name, ok] of Object.entries(inspect(src, style))) assert.ok(ok, name);
const previous = [game, css].map(path => readBaseBlob(root, base, path));
if (previous.every(b => b.ok)) {
  const results = inspect(...previous.map(b => normEol(b.out)));
  for (const [name, ok] of Object.entries(results)) {
    assert.equal(ok, false, 'BASE ' + name);
    console.log('BASE 翻紅 ' + name);
  }
} else shallowSkip('v6780 HEAD-FAIL', base);
for (const [name, from, to] of [
  ['選牌', '報名牌組：', '選擇牌組：'],
  ['送出', '!tDeckObj || !tNickname', '!tDeckId || !tNickname'],
  ['一般', "return '⚡ 自動配對：' + room.roomId", 'return room.roomName'],
  ['積分', "return '🏆 積分賽：' + room.roomId", 'return room.roomName'],
  ['自訂', 'if (room.autoMatch)', 'if (true)'],
  ['接線', '{playingRoomLabel(r)}', '{r.roomName}'],
]) {
  const mutated = src.replace(from, to);
  assert.notEqual(mutated, src, name);
  assert.equal(inspect(mutated, style)[name], false, name);
}
assert.equal(inspect(src, style.replace('background: var(--ui-accent-soft); color: var(--ui-text);', 'background: transparent; color: var(--ui-text);')).底色, false);
console.log('v6780 7 項通過，7 次突變皆攔截');

// ⭐v6.780 帳號選單：實際掛載共用元件，登入及跨頁替身不連外。
const { bundleAccount, openAccount } = await import('./lib/mount-account-panel.mjs');
const { pwLaunch } = await import('./lib/pw.mjs');
const { build } = await import('esbuild');
const store = 'src/lib/account/account-store.ts';
const menu = 'src/lib/account/SiteAccount.svelte';
const host = 'src/lib/account/AccountPanelHost.svelte';
const sourceMenu = read(menu);
const sourceHost = read(host);
const sourceStore = read(store);
function accountWiring(s, h, m) {
  return {
    fallback: s.includes("import('$lib/firebase')") && s.includes('await auth.authStateReady()'),
    wait: s.includes('reg.ready && !!reg.googleUser') && s.includes('!reg || !!reg.onGoogleComplete'),
    retry: s.includes('googleAttempt++') && s.includes('googleFailed = true'),
    once: h.includes('signOutUid = takeAccountSignOut();') && m.includes('sessionStorage.removeItem(SIGNOUT_KEY);'),
    owner: h.includes('signOutUid === reg?.uid') && h.includes('reg.onSignOut?.()'),
  };
}
const wiring = accountWiring(sourceMenu, sourceHost, sourceStore);
for (const [name, ok] of Object.entries(wiring)) assert.ok(ok, name);
for (const [name, path, from, to] of [
  ['fallback', 0, 'await auth.authStateReady()', 'void auth.currentUser'],
  ['wait', 0, '!reg || !!reg.onGoogleComplete', 'true'],
  ['retry', 0, 'googleAttempt++', 'googleAttempt = 0'],
  ['once', 1, 'signOutUid = takeAccountSignOut();', 'signOutUid = null;'],
  ['owner', 1, 'signOutUid === reg?.uid', 'true'],
]) {
  const samples = [sourceMenu, sourceHost, sourceStore];
  samples[path] = samples[path].replace(from, to);
  assert.equal(accountWiring(...samples)[name], false, name);
}
const previousMenu = readBaseBlob(root, base, menu);
const previousStore = readBaseBlob(root, base, store);
if (previousMenu.ok && previousStore.ok) {
  const oldHost = readBaseBlob(root, base, host);
  assert.ok(oldHost.ok);
  for (const [name, ok] of Object.entries(accountWiring(previousMenu.out, oldHost.out, previousStore.out))) {
    assert.equal(ok, false, 'BASE ' + name);
  }
  assert.ok(!previousStore.out.includes('takeAccountSignOut'));
  console.log('BASE 缺少未註冊頁還原及一次性登出');
} else shallowSkip('v6780 帳號 HEAD-FAIL', base);

const api = await build({ entryPoints: [join(root, store)], bundle: true, write: false, format: 'esm', platform: 'node' });
const account = await import('data:text/javascript;base64,' + Buffer.from(api.outputFiles[0].text).toString('base64'));
const storage = new Map();
globalThis.sessionStorage = {
  setItem: (k, v) => storage.set(k, v),
  getItem: k => storage.get(k) ?? null,
  removeItem: k => storage.delete(k),
};
account.markAccountSignOut('u1', 1000);
assert.equal(account.takeAccountSignOut(60999), 'u1');
assert.equal(account.takeAccountSignOut(60999), null);
account.markAccountSignOut('u1', 1000);
assert.equal(account.takeAccountSignOut(61000), null);
account.markAccountSignOut('u1', 1000);
assert.equal(account.takeAccountSignOut(999), null);
delete globalThis.sessionStorage;
assert.equal(account.takeAccountSignOut(), null);
const reg = { uid: 'u1', ready: true, anonymous: false, onSignOut: () => {} };
assert.equal(account.acctIntentAction(reg, 'signout').kind, 'menu');
for (const blocked of [{ navBlocked: true }, { anonymous: true }, { onSignOut: undefined }]) {
  assert.equal(account.acctIntentAction({ ...reg, ...blocked }, 'signout').kind, 'none');
}
// 確認視窗期間切換帳號，必須在隔離牌組前停止。
for (const path of ['src/routes/decks/+page.svelte', game]) {
  const fn = read(path).match(/  async function handleSignOut\(\) \{[\s\S]*?\n  \}/)[0];
  const auth = { currentUser: { uid: 'u1' } };
  let isolated = 0;
  const confirm = async () => { auth.currentUser = { uid: 'u2' }; return true; };
  const run = new Function('auth', '$googleAuthBusy', 'dirtyDeckIds', 'uiConfirm', '_authSessionEpoch', 'authGeneration',
    'isolateCrossAccountLocalStorage', transformSync(fn, { loader: 'ts' }).code + '\nreturn handleSignOut();');
  await run(auth, false, new Set(), confirm, 0, { invalidate: () => { isolated++; } }, () => { isolated++; });
  assert.equal(isolated, 0, path);
}
const browser = await pwLaunch('v6780 帳號選單');
if (browser) {
  try {
    const code = await bundleAccount(root);
    let count = 0;
    for (const width of [390, 1280]) {
      for (const path of ['/', '/cards', '/decks', '/deck-posts', '/game', '/ranked', '/tournament', '/friends']) {
        const registered = ['/decks', '/game', '/tournament'].includes(path);
        for (const linked of [true, false]) {
          for (const ready of [true, false]) {
            const { pg, errors } = await openAccount(browser, code, { width, path, linked, ready });
            if (registered) await pg.evaluate(() => T.register(T.ready));
            await pg.locator('[aria-haspopup=menu]').click();
            const row = pg.locator('.sa-google');
            const exit = pg.locator('.sa-out');
            if (!ready) {
              await row.getByText('Google 讀取中…').waitFor({ timeout: 2000 });
              const before = await exit.boundingBox();
              await pg.evaluate(registered => {
                T.ready = true;
                if (registered) T.register(true);
                else T.resolveAuth();
              }, registered);
              await row.getByText(linked ? 'Google 已綁定' : '綁定 Google').waitFor({ timeout: 2000 });
              assert.equal((await exit.boundingBox()).y, before.y, '登出位置偏移 ' + path);
            }
            await row.getByText(linked ? 'Google 已綁定' : '綁定 Google').waitFor({ timeout: 2000 });
            if (linked) assert.ok(await row.getByRole('button', { name: '解除綁定' }).isEnabled());
            if (!registered) {
              // 真的換頁，目的頁才掛入原本的帳號面板與登出回呼。
              await pg.addInitScript(() => {
                window.T = { nav: [], goto: [], reads: 0, saves: [], variant: innerWidth >= 1024 ? 'top' : 'bottom',
                  reg: { uid: 'u1', ready: true, onSignOut: () => { T.signouts = (T.signouts ?? 0) + 1; } } };
              });
            }
            await exit.click();
            if (registered) assert.equal(await pg.evaluate(() => T.signouts), 1);
            else {
              await pg.waitForURL('**/decks?acct=signout', { timeout: 3000 });
              const mark = await pg.evaluate(() => sessionStorage.getItem('ptcg:account-signout'));
              assert.equal(JSON.parse(mark).uid, 'u1');
              await pg.addScriptTag({ content: code });
              await pg.evaluate(() => { window.__mount(); T.nav.forEach(f => f({ type: 'enter' })); });
              await pg.waitForFunction(() => T.signouts === 1, null, { timeout: 2000 });
              assert.equal(await pg.evaluate(() => sessionStorage.getItem('ptcg:account-signout')), null);
            }
            assert.deepEqual(errors, []);
            await pg.close();
            count++;
          }
        }
      }
      for (const mark of [null, 'u1', 'u2']) {
        const { pg } = await openAccount(browser, code, { width, path: '/decks?acct=signout' });
        await pg.evaluate(uid => {
          if (uid) sessionStorage.setItem('ptcg:account-signout', JSON.stringify({ uid, at: Date.now() }));
          T.register(false);
          T.nav.forEach(f => f({ type: 'enter' }));
          T.register(true);
        }, mark);
        await pg.waitForFunction(() => T.signouts || document.querySelector('.sa-menu'), null, { timeout: 2000 });
        assert.equal(await pg.evaluate(() => T.signouts || 0), mark === 'u1' ? 1 : 0);
        assert.equal(await pg.evaluate(() => sessionStorage.getItem('ptcg:account-signout')), null);
        await pg.close();
      }
      const { pg } = await openAccount(browser, code, { width, path: '/tournament' });
      await pg.evaluate(() => T.register(true, true));
      await pg.locator('[aria-haspopup=menu]').click();
      assert.equal(await pg.locator('.sa-google,.sa-out').count(), 0);
      await pg.close();
      const retry = await openAccount(browser, code, { width });
      await retry.pg.evaluate(() => { T.failAuth = true; });
      await retry.pg.locator('[aria-haspopup=menu]').click();
      await retry.pg.getByText('Google 讀取失敗，重試').waitFor({ timeout: 2000 });
      await retry.pg.evaluate(() => { T.failAuth = false; });
      await retry.pg.getByText('Google 讀取失敗，重試').click();
      await retry.pg.getByText('綁定 Google').waitFor({ timeout: 2000 });
      await retry.pg.close();
    }
    const failOnce = await bundleAccount(root, (path, s) => path.endsWith('/SiteAccount.svelte')
      ? s.replace("await import('$lib/auth/GoogleAuthButton.svelte')", "await (window.T.failedOnce ? import('$lib/auth/GoogleAuthButton.svelte') : (window.T.failedOnce = true, Promise.reject(new Error('chunk'))))")
      : s);
    const failure = await openAccount(browser, failOnce, { width: 390 });
    await failure.pg.locator('[aria-haspopup=menu]').click();
    await failure.pg.getByText('Google 讀取失敗，重試').click({ timeout: 2000 });
    await failure.pg.getByText('綁定 Google').waitFor({ timeout: 2000 });
    await failure.pg.close();
    console.log('帳號選單 ' + count + ' 組，另驗證外部連結、換帳號、等待進場、重試');
  } finally { await browser.close(); }
}
