/** ⭐v6.750 把帳號選單（SiteAccount）＋帳號面板（AccountPanelHost）**真的編譯、掛載**到瀏覽器裡跑；登入、名片 API、換頁換成替身並計次。 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const STUBS = {
  '$app/paths': "export const base = '';",
  '$app/navigation': 'export const afterNavigate = (f) => { T.nav.push(f); }; export const replaceState = () => {}; export const goto = async (u) => { T.goto.push(u); };',
  '$lib/firebase': "export const auth = { async authStateReady() { if (T.failAuth) throw new Error('offline'); if (!T.ready) await new Promise(resolve => { T.resolveAuth = resolve; }); }, get currentUser() { return T.user && T.ready ? { ...T.user, getIdToken: async () => 'tok' } : null; }, };",
  'firebase/auth': "export const onAuthStateChanged = (_, f) => { let on = true, last; const k = () => { if (!on) return; if (T.ready && last !== T.user) { last = T.user; f(T.user); } setTimeout(k, 10); }; k(); return () => { on = false; }; };",
  '$lib/ranked/ranked-api': 'export const rankedStatus = async () => null; export const rankedSetFrame = async () => ({ ok: false, error: "" }); export const rankedBlockText = () => "";',
  // v6.780 實際掛載 GoogleAuthButton，只有登入操作及登入服務使用替身。
  '$lib/auth/google-auth': "import { writable } from 'svelte/store'; export { authUiState } from '$lib/auth/google-flow'; export const googleAuthBusy = writable(false), googleAuthRevision = writable(0); export const continueGoogle = () => {}, disconnectGoogle = () => {};",

};
const PROFILE = "{ profileKey: 'k', nick: '小明', defaultNick: '小明', bio: '', avatar: null, googleVerified: true, champOfficial: 0, champCommunity: 0, totalWins: 3, showTotalWins: true, showOfficialCrowns: true, showCommunityCrowns: true, avatarFrame: null, pinnedHonorIds: [], availableHonors: [] }";
export async function bundleAccount(root, mutate = (p, s) => s) {
  const esbuild = await import('esbuild'), { compile, compileModule } = await import('svelte/compiler');
  const L = (p) => JSON.stringify(join(root, 'src/lib', p));
  const host = `<script>import SiteAccount from ${L('account/SiteAccount.svelte')}; import Host from ${L('account/AccountPanelHost.svelte')}; import { registerAccountPage, accountPanel, writeAccountCache } from ${L('account/account-store.ts')};
    let reg = $state.raw(T.reg); $effect(() => (reg ? registerAccountPage({ email: 'a@b.c', anonymous: false, syncStatus: null, uid: 'u1', ready: true, ...reg, panels: reg.own ? { profile: own } : undefined }) : undefined)); T.setReg = (r) => { reg = r; }; T.register = (ready, waiting = false) => { reg = { ready, hasPassword: true, onChangePassword: waiting ? undefined : () => {}, googleUser: ready && !waiting ? T.user : null, onGoogleComplete: waiting ? undefined : () => {}, navBlocked: waiting, onSignOut: waiting ? undefined : () => { T.signouts = (T.signouts ?? 0) + 1; } }; }; T.close = () => accountPanel.set(null); T.logout = () => writeAccountCache({ uid: null });</script>
    {#snippet own()}<p id="own">頁面自己的名片</p>{/snippet}<div class="stb" style="display:flex;justify-content:flex-end"><SiteAccount variant={T.variant} base="" /></div><Host base="" />`;
  const r = await esbuild.build({ stdin: { contents: "import { mount } from 'svelte'; import H from 'virtual:host'; window.__mount = () => mount(H, { target: document.getElementById('app') });", resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser', 'svelte'], logLevel: 'silent', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.DEV': 'false' },
    plugins: [{ name: 'acct', setup(b) {
      b.onResolve({ filter: /^virtual:host$/ }, () => ({ path: 'host.svelte', namespace: 'host' }));
      b.onLoad({ filter: /.*/, namespace: 'host' }, () => ({ contents: compile(host, { generate: 'client', filename: 'host.svelte' }).js.code, loader: 'js', resolveDir: root }));
      b.onResolve({ filter: /^\.\/google-auth$/ }, () => ({ path: '$lib/auth/google-auth', namespace: 'stub' }));
      b.onResolve({ filter: /^firebase\/auth$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
      b.onResolve({ filter: /^\$(app|lib|env)\// }, (a) => { if (STUBS[a.path]) return { path: a.path, namespace: 'stub' }; const p = join(root, 'src/lib', a.path.slice(5)); return { path: [p, p + '.ts', p + '.svelte.ts', join(p, 'index.ts')].find((x) => /\.\w+$/.test(x) && existsSync(x)) ?? p }; });
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: 'const T = window.T;\n' + STUBS[a.path], loader: 'js', resolveDir: root }));
      b.onLoad({ filter: /profile-api\.ts$/ }, (a) => ({ contents: readFileSync(a.path, 'utf8').replace(/export async function fetchMyProfile\([^)]*\)/, (m) => `export async function fetchMyProfile(ctx: any, ..._r: any[]): Promise<any> { (window as any).T.reads++; return { ok: true, data: ${PROFILE} }; }\n` + m.replace('fetchMyProfile', 'fetchMyProfile0')).replace(/export async function saveMyProfile\(/, () => `export async function saveMyProfile(_c: any, x: any): Promise<any> { (window as any).T.saves.push(x); return { ok: true, data: { ...${PROFILE}, nick: x.nick } }; }\nasync function saveMyProfile0(`), loader: 'ts' }));
      b.onLoad({ filter: /\.svelte\.ts$/ }, async (a) => ({ contents: compileModule((await esbuild.transform(readFileSync(a.path, 'utf8'), { loader: 'ts' })).code, { generate: 'client', filename: a.path }).js.code, loader: 'js' }));
      b.onLoad({ filter: /\.svelte$/ }, (a) => ({ contents: compile(mutate(a.path.replace(/\\/g, '/'), readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n')), { generate: 'client', filename: a.path, css: 'injected' }).js.code, loader: 'js' }));
    } }] });
  return r.outputFiles[0].text;
}
/** o：{ reg, ready, cache, width, theme } */
export async function openAccount(browser, code, o = {}) {
  const width = o.width ?? 1280, pg = await browser.newPage({ viewport: { width, height: 800 } }), errors = [];
  pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.route('**/*', (rt) => { const u = new URL(rt.request().url()); if (rt.request().isNavigationRequest()) return rt.fulfill({ contentType: 'text/html', body: `<!doctype html><html data-theme="${o.theme ?? 'light'}"><head><meta charset="utf-8"><style>${o.css ?? ''}</style></head><body><div id="app"></div></body></html>` }); return rt.fulfill({ status: 404, body: '' }); });
  await pg.goto('http://localhost' + (o.path ?? '/ranked'));
  await pg.evaluate((c) => { if (c.cache) localStorage.setItem('ptcg_acct_v1', JSON.stringify(c.cache)); window.T = { ...c, nav: [], goto: [], reads: 0, saves: [] }; },
    { reg: o.reg ?? null, ready: o.ready !== false, user: { uid: 'u1', isAnonymous: false, email: 'a@b.c', providerData: [{ providerId: 'password', email: 'a@b.c' }, ...(o.linked ? [{ providerId: 'google.com', uid: 'g1' }] : [])] }, variant: width >= 1024 ? 'top' : 'bottom', cache: o.cache === null ? null : { uid: 'u1', anon: false, email: 'a@b.c', nick: '小明', avatar: null, frame: null, pw: true, ...o.cache } });
  await pg.addScriptTag({ content: code }); await pg.evaluate(() => { window.__mount(); }); await pg.waitForTimeout(80);
  return { pg, errors, path: () => pg.evaluate(() => location.pathname + location.search), T: () => pg.evaluate(() => ({ reads: T.reads, goto: T.goto })),
    menu: async () => { await pg.locator('.stb button').first().click(); await pg.waitForTimeout(80); }, item: () => pg.locator('[role=menuitem]', { hasText: '我的名片' }), panel: () => pg.locator('.aph') };
}
