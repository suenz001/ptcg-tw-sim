#!/usr/bin/env node
// ⭐v6.733 全站帳號區塊（站長 2026-12-18 定案）的守衛：
//   A 純函式（esbuild 打包實跑）：信箱遮罩、?acct= 白名單、本機存檔（換帳號丟掉舊頭像、匿名不存名片、壞資料不信任）、
//     選單動作 acctMenuAction 與 ?acct= 的 acctIntentAction 真值表（含「不可以把人從牌桌帶走」「錦標賽等待進場不給登出」）。
//   B layout 接線：頂端列與底部選單各掛一份 SiteAccount、底部選單的「深色」按鈕拿掉（收進帳號面板）、layout 掛一份 AccountPanelHost；
//     這三支在每一頁的第一批載入裡 ⇒ 不可靜態 import firebase／profile-api／GoogleAuthButton，不可用 each 區塊。
//   C 選單與面板只呼叫 account-store 的判準（Rule 38：不各寫一份）。
//   D 對戰頁：兩個 AccountBar 拿掉、改成註冊；註冊的按鈕與原本 AccountBar 同一支函式；錦標賽等待進場時不給登出／改密碼；
//     名片、好友、通知各只在帳號面板 snippet 裡出現一次；錦標賽「好友」分頁與「個人」字樣拿掉、改「戰績」；大廳分頁列拿掉；
//     好友私訊輪詢的唯一判準改成帳號面板；名片讀回來時寫本機存檔。
//   E 牌組頁：完整帳號列拿掉、改成註冊（流程函式不變），只留未存檔／離線提醒。
//   F 零新請求：account 模組沒有 fetch／輪詢；對戰頁沒有為帳號區塊新增任何請求。
// HEAD-FAIL：v6.732 沒有這些東西，逐條各自紅（缺檔、缺函式都包成單條失敗，不整支 throw）。
import { readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { stripCommentsBlank } from './lib/strip-comments.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let pass = 0, fail = 0; const fails = [];
function chk(name, cond, extra) {
  if (cond) { pass++; console.log('  ✅ ' + name); }
  else { fail++; fails.push(name); console.log('  ❌ ' + name + (extra ? '  ' + String(extra).slice(0, 300) : '')); }
}
const R = (p) => { try { return normEol(readFileSync(join(ROOT, p), 'utf8')); } catch { return ''; } };
const strip = (s) => { try { return stripCommentsBlank(s); } catch { return s; } };
const count = (s, needle) => s.split(needle).length - 1;

// ── A 純函式 ──
const E = join(ROOT, '.v6733-e.ts'), O = join(ROOT, '.v6733-o.mjs');
process.on('exit', () => { for (const p of [E, O]) { try { unlinkSync(p); } catch { /* noop */ } } });
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); } };
let A = null;
try {
  writeFileSync(E, "export * from './src/lib/account/account-store';\n");
  await build({ entryPoints: [E], outfile: O, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'error' });
  A = await import(pathToFileURL(O).href + '?t=' + Date.now());
} catch (e) { console.log('  （account-store 載入失敗：' + String(e?.message ?? e).slice(0, 200) + '）'); }
const F = (n) => (A && typeof A[n] === 'function' ? A[n] : () => { throw new Error('MISSING ' + n); });
const T = (name, f) => { try { chk(name, f()); } catch (e) { chk(name, false, e?.message); } };

console.log('A 純函式');
T('A1 信箱遮罩：@ 前超過 3 字只留 3 字＋…；短的原樣；沒有 @ ⇒ 空字串',
  () => F('maskEmail')('wilson@gmail.com') === 'wil…@gmail.com' && F('maskEmail')('ab@x.tw') === 'ab@x.tw' && F('maskEmail')('nope') === '' && F('maskEmail')(null) === '');
T('A2 ?acct= 白名單：六種之外一律 null（含大小寫、注入字串）',
  () => ['profile', 'friends', 'notify', 'login', 'password', 'signout'].every((v) => F('parseAcctIntent')('?acct=' + v) === v)
    && [null, 'Profile', 'javascript:alert(1)', '', 'friends%00'].every((v) => F('parseAcctIntent')(v == null ? '' : '?acct=' + v) === null));
T('A3 本機存檔：同一個 uid 累加；換 uid ⇒ 丟掉上一個帳號的暱稱與頭像', () => {
  mem.clear(); A.accountCache.set(null);
  const av = { cardId: '19286', x: 0.2, y: 0.1, zoom: 1.5 };
  F('writeAccountCache')({ uid: 'u1', anon: false, email: 'wil…@gmail.com' });
  F('writeAccountCache')({ uid: 'u1', nick: 'Wilson', avatar: av, frame: 'gold' });
  const a = F('readAccountCache')();
  F('writeAccountCache')({ uid: 'u2', anon: false, email: 'x@y.z' });
  const b = F('readAccountCache')();
  return a && a.nick === 'Wilson' && a.avatar?.cardId === '19286' && a.email === 'wil…@gmail.com' && a.frame === 'gold'
    && b && b.uid === 'u2' && b.nick === '' && b.avatar === null && b.frame === null;
});
T('A4 匿名帳號不存名片與信箱；uid 為空 ⇒ 整份清掉', () => {
  F('writeAccountCache')({ uid: 'u3', anon: false, nick: 'X', avatar: { cardId: '1', x: 0, y: 0, zoom: 1 }, email: 'a@b.c' });
  F('writeAccountCache')({ uid: 'u3', anon: true });
  const a = F('readAccountCache')();
  F('writeAccountCache')({ uid: null });
  return a && a.anon === true && a.nick === '' && a.avatar === null && a.email === '' && F('readAccountCache')() === null && !mem.has('ptcg_acct_v1');
});
T('A5 不信任 localStorage：壞 JSON、cardId 帶怪字元、frame 帶怪字元都當沒有／丟掉', () => {
  mem.set('ptcg_acct_v1', '{bad'); const a = F('readAccountCache')();
  mem.set('ptcg_acct_v1', JSON.stringify({ uid: 'u', avatar: { cardId: '"><img src=x>', x: 0, y: 0, zoom: 1 }, frame: '<x>', nick: 'n' }));
  const b = F('readAccountCache')();
  return a === null && b && b.avatar === null && b.frame === null && b.nick === 'n';
});
T('A6 顯示名稱：暱稱 → 信箱 @ 前（去掉遮罩的 …）→ 玩家；首字',
  () => F('accountDisplayName')({ nick: 'Wilson', email: '' }) === 'Wilson' && F('accountDisplayName')({ nick: '', email: 'wil…@gmail.com' }) === 'wil'
    && F('accountDisplayName')({ nick: '', email: '' }) === '玩家' && F('accountInitial')('wilson', '') === 'W');

const snip = () => 'S';
const fns = { c: () => {}, p: () => {}, o: () => {} };
const regFull = { uid: 'u1', ready: true, email: 'a@b.c', anonymous: false, syncStatus: null, busy: false,
  onCreateAccount: undefined, onChangePassword: fns.p, onSignOut: fns.o, panels: { profile: snip, friends: snip, notify: snip } };
const regDecks = { uid: 'u1', ready: true, email: 'a@b.c', anonymous: false, syncStatus: 'synced', onChangePassword: fns.p, onSignOut: fns.o };
const regAnon = { uid: 'a1', ready: true, email: null, anonymous: true, syncStatus: null, onCreateAccount: fns.c };
const regWaiting = { uid: 'u1', ready: true, email: 'a@b.c', anonymous: false, syncStatus: null, navBlocked: true, panels: { notify: snip } };   // 錦標賽等待進場
const M = (r, i) => F('acctMenuAction')(r, i);
const I = (r, i) => F('acctIntentAction')(r, i);
T('A7 選單：有面板就地打開；有流程直接呼叫同一支函式',
  () => M(regFull, 'friends').kind === 'panel' && M(regFull, 'friends').panel === 'friends' && M(regFull, 'notify').panel === 'notify'
    && M(regFull, 'signout').kind === 'call' && M(regFull, 'signout').fn === fns.o && M(regFull, 'password').fn === fns.p && M(regAnon, 'login').fn === fns.c);
T('A8 選單：沒註冊的頁面（首頁等）導到有那個功能的頁面；名片就地打開（⭐v6.750，Rule 40：站長回報會跳到對戰頁）',
  () => M(null, 'profile').kind === 'panel' && M(regDecks, 'profile').kind === 'panel' && M(null, 'friends').href === '/friends' && M(null, 'notify').href === '/tournament?acct=notify'
    && M(null, 'login').href === '/decks?acct=login' && M(null, 'password').href === '/decks?acct=password' && M(null, 'signout').href === '/decks?acct=signout');
T('A9 選單：牌組頁沒有好友面板 ⇒ 導到 /friends；但有註冊卻刻意不給的流程（錦標賽等待進場的登出）⇒ 什麼都不做，不導頁',
  () => M(regDecks, 'friends').kind === 'nav' && M(regDecks, 'friends').href === '/friends'
    && M(regWaiting, 'signout').kind === 'none' && M(regWaiting, 'password').kind === 'none' && M(regFull, 'login').kind === 'none');
T('A10 頁面宣告 navBlocked（牌桌、房間等待室、錦標賽等待進場）：面板不在就什麼都不做，不可以把人導走；沒宣告才導頁',
  () => M({ ...regFull, panels: undefined, navBlocked: true }, 'friends').kind === 'none' && M(regWaiting, 'profile').kind === 'none'
    && M(regWaiting, 'notify').kind === 'panel' && M({ ...regFull, panels: undefined }, 'friends').kind === 'nav');
T('A13 帳號區塊顯示：登入狀態還沒還原（ready=false）⇒ 用本機存檔，不會閃成「登入」；還原後以頁面為準', () => {
  const c = { uid: 'u1', anon: false, email: 'wil…@gmail.com', nick: 'Wilson', avatar: { cardId: '1', x: 0, y: 0, zoom: 1 }, frame: null, pw: true };
  const pre = F('acctView')({ uid: null, ready: false, email: null, anonymous: true, syncStatus: null }, c);
  const anonNow = F('acctView')({ uid: 'a9', ready: true, email: null, anonymous: true, syncStatus: null }, c);
  const other = F('acctView')({ ...regFull, uid: 'u2' }, c);
  return pre.loggedIn && pre.name === 'Wilson' && pre.avatar && !anonNow.loggedIn && anonNow.anonAccount
    && other.loggedIn && other.avatar === null && other.name === 'a' && other.email === 'a@b.c';
});
T('A14 選單按鈕：有註冊照頁面給的；沒註冊照存檔（沒有密碼的帳號不給改密碼）；匿名沒有登入流程就不顯示登入鈕', () => {
  const c = { uid: 'u1', anon: false, email: 'x', nick: 'N', avatar: null, frame: null, pw: false };
  return F('acctView')(null, c).showPassword === false && F('acctView')(null, { ...c, pw: true }).showPassword === true
    && F('acctView')(regWaiting, null).showSignOut === false && F('acctView')(regWaiting, null).showPassword === false
    && F('acctView')(regFull, null).showSignOut === true && F('acctView')(null, null).showLogin === true
    && F('acctView')({ uid: null, ready: true, email: null, anonymous: true, syncStatus: null }, null).showLogin === false
    && F('acctView')(regAnon, null).showLogin === true;
});
T('A15 頁面的 $effect 依賴一變會 cleanup 再註冊：打開的面板不可以被關掉（否則私訊也被關）；舊 cleanup 不可以清掉新的註冊', () => {
  A.accountPanel.set('friends');
  const c1 = F('registerAccountPage')(regFull); c1(); const c2 = F('registerAccountPage')({ ...regFull });
  const val = (st) => { let x; st.subscribe((v) => { x = v; })(); return x; };
  const panel = val(A.accountPanel), page = val(A.accountPage);
  c1(); const page2 = val(A.accountPage);
  c2(); const page3 = val(A.accountPage);
  return panel === 'friends' && page && page.uid === 'u1' && page2 === page && page3 === null;
});
T('A16 頁面已註冊但登入狀態還沒還原：選單什麼都不做（面板、navBlocked 都還沒算出來，不可以導頁）',
  () => ['profile', 'friends', 'notify', 'login', 'password', 'signout'].every((i) => M({ ...regFull, ready: false, panels: undefined }, i).kind === 'none')
    && M(null, 'friends').kind === 'nav');
T('A11 ?acct=：頁面還沒註冊／還在還原登入／忙碌 ⇒ 等',
  () => I(null, 'login').kind === 'wait' && I({ ...regFull, ready: false }, 'signout').kind === 'wait' && I({ ...regFull, busy: true }, 'friends').kind === 'wait');
T('A12 ?acct=：登入只給匿名；登出／改密碼只給已登入；面板沒登入不開、還沒註冊就等',
  () => I(regAnon, 'login').fn === fns.c && I({ ...regFull, onCreateAccount: fns.c }, 'login').kind === 'none' && I(regAnon, 'signout').kind === 'none' && I(regAnon, 'friends').kind === 'none'
    && I(regFull, 'signout').kind === 'menu' /* ⭐v6.734（Rule 40，sol 審查 P1）網址只打開選單、不直接登出；細節由 test-v6734 A2 守 */ && I(regDecks, 'profile').kind === 'wait' && I(regFull, 'profile').panel === 'profile');

// ── B layout 接線 ──
console.log('B layout 接線');
const TOP = strip(R('src/lib/SiteTopBar.svelte'));
const BOT = strip(R('src/lib/SiteBottomNav.svelte'));
const LAY = strip(R('src/routes/+layout.svelte'));
const SA = R('src/lib/account/SiteAccount.svelte');
const APH = R('src/lib/account/AccountPanelHost.svelte');
const STORE = R('src/lib/account/account-store.ts');
chk('B1 頂端列掛一份帳號區塊（variant="top"），在主題按鈕之後', count(TOP, '<SiteAccount variant="top"') === 1 && TOP.indexOf('class="stb-theme"') < TOP.indexOf('<SiteAccount variant="top"'));
chk('B2 底部選單：最右邊是帳號分頁（variant="bottom"，主題開關傳進去），原本的「深色」按鈕拿掉',
  count(BOT, '<SiteAccount variant="bottom" {base} {theme} {ontoggle} />') === 1 && !/sbn-theme/.test(BOT)
  && BOT.lastIndexOf('<SiteAccount') > BOT.lastIndexOf('href="{base}/tournament"'));
chk('B3 layout 在頂端列／底部選單旁掛一份 AccountPanelHost（同一個 topBarOn 條件）',
  /\{#if topBarOn\}\s*<SiteTopBar[^\n]*\n\s*<SiteBottomNav[^\n]*\n\s*<AccountPanelHost \{base\} \/>\s*\{\/if\}/.test(LAY));
const staticImports = (s) => [...s.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
const heavy = (s) => staticImports(s).filter((m) => /firebase|profile-api|GoogleAuthButton|AvatarCircle|MyProfilePanel|my-profile-cache|PlayerProfileEditor|friends\/|\/game\//.test(m));
chk('B4 每一頁第一批載入的三支元件／模組不靜態 import firebase、profile-api、頭像、Google 按鈕',
  SA.length > 0 && APH.length > 0 && STORE.length > 0 && heavy(SA).length === 0 && heavy(APH).length === 0 && heavy(STORE).length === 0,
  JSON.stringify([heavy(SA), heavy(APH), heavy(STORE)]));
chk('B5 頭像、Google 按鈕走動態 import', /import\('\$lib\/profile\/AvatarCircle\.svelte'\)/.test(SA) && /import\('\$lib\/auth\/GoogleAuthButton\.svelte'\)/.test(SA));
chk('B6 不用 each 區塊（layout 第一批載入，理由同 SiteTopBar）', SA.length > 0 && APH.length > 0 && !/\{#each/.test(strip(SA)) && !/\{#each/.test(strip(APH)));

// ── C 判準只有一份 ──
console.log('C 判準只有一份');
const SAc = strip(SA), APHc = strip(APH);
chk('C1 選單的每一項都走 run(intent) → acctMenuAction（六項）',
  ['profile', 'friends', 'notify', 'login', 'password', 'signout'].every((i) => count(SAc, `onclick={() => run('${i}')}`) === 1)
  && /const a = acctMenuAction\(reg, intent\);/.test(SAc) && !/location\.assign\(base \+ ACCT_FALLBACK/.test(SAc)
  && /noSlash\(target\.split\('\?'\)\[0\]\) === noSlash\(location\.pathname\)/.test(SAc));
chk('C2 面板分頁切換走 acctMenuAction、?acct= 走 acctIntentAction；元件裡沒有自己的導頁表',
  /const a = acctMenuAction\(reg, p\);/.test(APHc) && /const a = acctIntentAction\(reg, it\);/.test(APHc) && !/\/tournament\?acct=|\/game\?acct=|\/decks\?acct=/.test(SAc + APHc));
chk('C3 ?acct= 讀完就從網址拿掉（重新整理不會再觸發），而且用 SvelteKit 的 replaceState', /searchParams\.delete\('acct'\)/.test(APHc) && /import \{ afterNavigate, replaceState \} from '\$app\/navigation'/.test(APH) && !/history\.replaceState/.test(APHc));
chk('C4 牌桌畫面不顯示面板（CSS）＋ 面板內容不在就自動收起', /html\[data-battle-view\]\) \.aph/.test(APH) && /if \(panel && !content && !sharedOn\) accountPanel\.set\(null\)/.test(APHc));
chk('C5 登入狀態寫本機存檔要等 ready（避免初始化時把頭像清掉）', /if \(!r \|\| !r\.ready\) return;\s*writeAccountCache\(/.test(APHc));
chk('C6 顯示只走 acctView（不在元件裡自己判斷登入）；?acct= 只在第一次進頁讀、站內換頁就丟掉並收起面板',
  /const v = \$derived\(acctView\(reg, \$accountCache\)\);/.test(SAc) && !/reg\.anonymous|reg\?\.uid/.test(SAc.replace('reg ? reg.uid : $accountCache?.uid', ''))
  && /afterNavigate\(\(nav\) => \{\s*signOutUid = takeAccountSignOut\(\);\s*if \(nav\.type !== 'enter'\) \{ pending = null; accountPanel\.set\(null\); return; \}/.test(APHc)
  && /untrack\(\(\) => a\.fn\(\)\)/.test(APHc));
chk('C7 手機選單搬到 body 底下（不被底部選單的疊層困住）且背景不捲動；打開選單先收起帳號面板',
  // ⭐v6.736（Rule 40）背景不捲動改用 pageScrollLock 的 body:false 模式（把 body 改成 fixed 會讓 iOS 整頁上跳）；意圖不變，細節由 test-v6736 守
  /<div class="sa-portal" use:toBody use:pageScrollLock=\{\{ body: false \}\}>/.test(SAc) && /if \(open\) \{\s*\/\/[^\n]*\n\s*accountPanel\.set\(null\);/.test(SA));

// ── D 對戰頁 ──
console.log('D 對戰頁');
const GP = R('src/routes/game/+page.svelte');
const G = strip(GP);
chk('D1 兩個 AccountBar（錦標賽、大廳）拿掉，import 也拿掉', G.length > 0 && !/<AccountBar\b/.test(G) && !/import AccountBar/.test(G) && !/lobbyAccount|tournAccount/.test(G));
const regBlk = (() => { const i = G.indexOf('return registerAccountPage({'); return i < 0 ? '' : G.slice(i, G.indexOf('\n    });', i)); })();
chk('D2 註冊一份，按鈕與原本 AccountBar 同一支函式（大廳 openAuthModal／handleSignOut、錦標賽 tournLogout、改密碼 openChangePasswordModal）',
  count(G, 'registerAccountPage({') === 1 && /onCreateAccount: !anon \? undefined : \(isTournament \? focusTournLogin : openAuthModal\)/.test(regBlk)
  && /onSignOut: anon \|\| tWaiting \? undefined : \(isTournament \? tournLogout : handleSignOut\)/.test(regBlk)
  && /onChangePassword: !anon && !tWaiting && accountAuthState\.password \? openChangePasswordModal : undefined/.test(regBlk));
chk('D3 錦標賽等待進場（原本不顯示帳號列）不給登出／改密碼；錦標賽不顯示同步狀態（與原本相同）；牌桌、房間等待室、錦標賽等待進場不導頁',
  /const tWaiting = isTournament && tStep === 'waiting';/.test(G) && /syncStatus: isTournament \? null : syncStatus/.test(regBlk)
  && /navBlocked: acctInBattle \|\| tWaiting \|\| \(!isTournament && mode === 'online' && onlineStep === 'room'\)/.test(regBlk)
  && /hasPassword: !anon && !!accountAuthState\.password/.test(regBlk));
chk('D4 牌桌畫面不給面板；好友要 friendsEntryOn，名片與通知只要已登入（錦標賽原本的名片編輯器不受 friendsEntryOn 控制）',
  /const acctInBattle = \$derived\(isTournament \? tStep === 'playing' : !!game\);/.test(G)
  && /const acctPanelsOn = \$derived\(!acctInBattle && !!firebaseUser && !isAnonymous\);/.test(G)
  && /panels: acctPanelsOn\s*\? \{ profile: acctProfilePanel, \.\.\.\(friendsEntryOn \? \{ friends: acctFriendsPanel \} : \{\}\), notify: acctNotifyPanel \}\s*: undefined/.test(regBlk));
const snipBody = (name) => { const i = G.indexOf('{#snippet ' + name + '()}'); return i < 0 ? '' : G.slice(i, G.indexOf('{/snippet}', i)); };
const sProf = snipBody('acctProfilePanel'), sFr = snipBody('acctFriendsPanel'), sNt = snipBody('acctNotifyPanel');
chk('D5 名片編輯器、好友名單、通知卡各只出現一次，而且都在帳號面板的 snippet 裡',
  count(G, '<PlayerProfileEditor') === 1 && sProf.includes('<PlayerProfileEditor')
  && count(G, '<FriendsPanel') === 1 && sFr.includes('<FriendsPanel')
  && count(G, '<div class="tourn-nt">') === 1 && sNt.includes('<div class="tourn-nt">') && sNt.includes('onNotifyToggle(el.checked)'));
// ⭐v6.774（Rule 40）：按鈕改由伺服器決定、任何頁面都有 ⇒ 觀測點換成共用的 friendGo；意圖（房間／對戰中不給走、按了先收起面板）不變。
const GO = R('src/lib/friends/friend-go.ts');
chk('D6 好友名單的加入／觀戰／邀請走共用的 friendGo：房間、對戰、配對中不放行，按了先收起面板',
  /ongo=\{friendGo\}/.test(sFr) && /navBlocked\) return '/.test(GO) && /if \(hubBusy\(v\)\) return '/.test(GO) && /s\.busy \|\| s\.answering \|\| s\.entered \|\| \(!!s\.view/.test(GO)   /* ⭐v6.775 剛按下、正在進場也算忙 */
  && GO.indexOf('if (why) return why;') > 0 && GO.indexOf('if (why) return why;') < GO.indexOf('accountPanel.set(null);') && GO.indexOf('accountPanel.set(null);') < GO.indexOf('host?.(at)'));
chk('D7 錦標賽分頁：「👥 好友」分頁拿掉、「🪪 個人」改「📈 戰績」', !/tSwitchTab\('friends'\)/.test(G) && !/>🪪 個人</.test(G) && count(G, ">📈 戰績</button>") === 1
  && !/\{:else if tTab === 'friends'\}/.test(G));
{
  // D12：現行錦標賽分頁列（接手 v6.303 B1／B2 的站長規格：每顆「icon＋半形空白＋恰 2 個字」）
  const tb = (() => { const i = G.indexOf('<div class="tourn-tabs" role="tablist">'); return i < 0 ? '' : G.slice(i, G.indexOf('</div>', i)); })();
  const texts = [...tb.matchAll(/<button class="tourn-tab"(?:=>|[^>])*>([^<]*)<\/button>/g)].map((m) => m[1]);
  chk('D12 錦標賽分頁列恰三顆「🏆 賽事／📊 排行／📈 戰績」，每顆 icon＋空白＋2 個字',
    JSON.stringify(texts) === JSON.stringify(['🏆 賽事', '📊 排行', '📈 戰績']) && texts.every((t) => /^\p{Extended_Pictographic}\S* \S{2}$/u.test(t)), JSON.stringify(texts));
}
chk('D8 大廳分頁列拿掉（只剩一個分頁）：分頁狀態、條件、樣式都拿掉', !/class="lobby-tabs"/.test(G) && !/lobbyTab|lobbySwitchTab/.test(G) && !/\.lobby-tab/.test(G)
  && !/lobby-tab/.test(strip(R('src/lib/LobbyUnify.svelte'))));
chk('D11 打開通知面板就刷新診斷（原本進「個人」分頁時刷新；少了會顯示「運作中」假綠燈）；設定視窗的說明指到新位置',
  /\$effect\(\(\) => \{ if \(\$accountPanel === 'notify'\) untrack\(\(\) => \{ void refreshNotifyDiag\(\); \}\); \}\);/.test(G)
  && G.includes('（測試與診斷請到帳號選單的「🔔 通知設定」）') && !GP.includes('「🪪 個人」）'));
chk('D9 私訊輪詢的唯一判準改成帳號面板（面板關掉 ⇒ closeDm）',
  /const friendsPaneOpen = \$derived\(acctPanelsOn && friendsEntryOn && \$accountPanel === 'friends'\);/.test(G) && /\$effect\(\(\) => \{ if \(!friendsPaneOpen\) closeDm\(\); \}\);/.test(G));
chk('D10 名片讀回來／存檔後寫本機存檔（只有非匿名），帳號圖示才會是名片頭像',
  /function syncMyProfileNick\(p: PlayerProfileSelf\) \{\s*profileSelf = p;\s*if \(firebaseUser && !firebaseUser\.isAnonymous\) \{\s*writeAccountCache\(\{ uid: firebaseUser\.uid, anon: false, nick: p\.nick \|\| p\.defaultNick \|\| '', avatar: p\.avatar \?\? null, frame: p\.avatarFrame \?\? null, named: !!p\.nick \}\);/.test(G));

// ── E 牌組頁 ──
console.log('E 牌組頁');
const D = strip(R('src/routes/decks/+page.svelte'));
const dReg = (() => { const i = D.indexOf('registerAccountPage({'); return i < 0 ? '' : D.slice(i, D.indexOf('\n  }));', i)); })();
chk('E1 完整帳號列拿掉，只留未存檔／離線提醒（不傳任何按鈕）',
  count(D, '<AccountBar') === 1 && /\{#if dirtyDeckIds\.size > 0 \|\| syncStatus === 'error'\}\s*<div class="deck-sync-hint"><AccountBar \{syncStatus\} \{syncError\} unsaved=\{dirtyDeckIds\.size\} \/><\/div>/.test(D));
chk('E2 註冊的按鈕與原本同一支函式（openAuthModal／openChangePasswordModal／handleSignOut），同步狀態與未存檔數照傳',
  /onCreateAccount: firebaseUser \? openAuthModal : undefined/.test(dReg) && /onSignOut: firebaseUser \? handleSignOut : undefined/.test(dReg)
  && /onChangePassword: firebaseUser && accountAuthState\.password \? openChangePasswordModal : undefined/.test(dReg)
  && /hasPassword: !!firebaseUser && !isAnonymous && !!accountAuthState\.password/.test(dReg)
  && /unsaved: dirtyDeckIds\.size/.test(dReg) && /ready: !authInitializing/.test(dReg));

// ── F 零新請求 ──
console.log('F 零新請求');
chk('F1 account 模組與兩支元件沒有任何網路請求或計時輪詢', [STORE, SA, APH].every((s) => s.length > 0 && !/\bfetch\(|setInterval\(|XMLHttpRequest|EventSource|WebSocket/.test(strip(s))));
chk('F2 對戰頁新增的帳號區塊程式（註冊與三個 snippet）沒有任何請求', regBlk.length > 0 && !/fetch|Api\(/.test(regBlk) && !/fetch\(/.test(sProf + sFr + sNt));

console.log(`\n${pass} PASS / ${fail} FAIL`);
if (fail) { console.log('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
