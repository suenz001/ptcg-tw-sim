/**
 * ⭐v6.747 把 RankedMatchPanel.svelte **真的編譯、掛載**到瀏覽器裡跑（請求、牌組、換頁換成替身並計次）。
 *   第一版只用字串比對與純邏輯測，全綠卻漏掉「effect 自己觸發自己 ⇒ 無限重讀雲端」（獨立審查 P1）⇒ 元件行為一律用這支守。
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const STUBS = {
  '$app/paths': "export const base = '';",
  '$app/navigation': "export const goto = async (u) => { T.goto.push(u); }; export const preloadCode = async () => {};",
  '$lib/decks/member-deck-read': 'export const readMemberDecksLocal = (u) => { T.local++; return T.localDecks ? structuredClone(T.localDecks) : null; }; export const readMemberDecks = async (u) => { T.cloud++; await T.cloudGate; return structuredClone(T.cloudDecks); };',
  '$lib/decks/PresetCatalog.svelte': "import { onMount } from 'svelte'; export default function P(_, p) { onMount(() => { T.presets++; p.onupdate([]); }); }",
  '$lib/casual-match/match-api': "const r = (k, ...a) => { T.log.push([k, ...a]); return T.reply(k, ...a); }; export const casualMatchJoin = (e, n, name) => r('join', n, name, e.length), casualMatchPoll = () => r('poll'), casualMatchAccept = (i, ok) => r('accept', ok), casualMatchLeave = () => r('leave'), newMatchFlow = () => ({ who: { uid: T.uid }, cid: 'flow-test' }), matchPollBoth = async () => ({ both: false }); export const casualMatchPollMs = (s) => (s === 'searching' ? 60 : s === 'found' ? 40 : 0);",
  'firebase/auth': 'export const onAuthStateChanged = (_, f) => { T.authFn = (u) => f(u); f(T.uid ? { uid: T.uid } : null); return () => {}; };',   // ⭐v6.755 全站的配對管理員自己看登入狀態
  '$lib/firebase': 'export const auth = { get currentUser() { return T.uid ? { uid: T.uid } : null; } };',
  '$lib/hard-refresh': 'export const hardRefreshNow = async () => { T.refresh = 1; };',
  '$lib/audio/sfx': 'export const playSfx = (n) => { T.sfx.push(n); };',
  '$lib/audio/settings': 'export const loadAudioPrefs = () => { T.prefs++; };',
};
/** 回傳可以塞進頁面的 IIFE；沒有 esbuild／svelte 就丟錯（呼叫端走 envSkip）。 */
export async function bundlePanel(root, mutate = (s) => s) {
  const esbuild = await import('esbuild'), { compile } = await import('svelte/compiler');
  const PANEL = join(root, 'src/lib/ranked/RankedMatchPanel.svelte');
  const entry = `import { mount, unmount, flushSync } from 'svelte'; import Host from 'virtual:host'; window.__mount = () => { const h = mount(Host, { target: document.getElementById('app') }); flushSync(); return h; }; window.__unmount = (h) => unmount(h);`;
  // ⭐v6.755 「找到對手」視窗搬到全站的 MatchDock ⇒ 一起掛上（正式站由 +layout 在有配對時載入）；舊版本沒有這個檔就不掛
  const dock = join(root, 'src/lib/casual-match/MatchDock.svelte'), DOCK_IMPORT = existsSync(dock) && readFileSync(PANEL, 'utf8').includes('match-hub-live') ? `import DockC from ${JSON.stringify(dock)}; Dock = DockC;` : '';
  const host = `<script>import Panel from ${JSON.stringify(PANEL)}; import { writeAccountCache } from ${JSON.stringify(join(root, 'src/lib/account/account-store.ts'))}; T.nick = (nick) => writeAccountCache({ uid: T.uid, anon: false, nick, named: true }); let uid = $state(T.uid); let status = $state.raw(T.status); let show = $state(true); let Dock = $state.raw(null); ${DOCK_IMPORT} T.set = (o) => { if ('uid' in o) { uid = o.uid; T.authFn?.(o.uid ? { uid: o.uid } : null); } if ('status' in o) status = o.status; if ('show' in o) show = o.show; };</script>{#snippet seasonChips()}<span class="chip">賽季</span>{/snippet}{#if show}<Panel {status} {uid} {seasonChips} onrecheck={async () => { T.recheck++; }} />{/if}{#if Dock}<Dock pathname="/ranked" />{/if}`;
  const r = await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, write: false, format: 'iife', platform: 'browser', conditions: ['browser', 'svelte'], logLevel: 'silent', define: { 'import.meta.env': '{}' },
    plugins: [{ name: 'panel', setup(b) {
      b.onResolve({ filter: /^virtual:host$/ }, () => ({ path: 'host.svelte', namespace: 'host' }));
      b.onLoad({ filter: /.*/, namespace: 'host' }, () => ({ contents: compile(host, { generate: 'client', filename: 'host.svelte' }).js.code, loader: 'js', resolveDir: root }));
      b.onResolve({ filter: /^(\$(app|lib)\/|firebase\/auth$)/ }, (a) => (STUBS[a.path] ? { path: a.path, namespace: 'stub' } : { path: join(root, 'src/lib', a.path.slice(5)) + (/\.(svelte|ts|js)$/.test(a.path) ? '' : '.ts') }));
      b.onResolve({ filter: /^\.\/match-api$/ }, () => ({ path: '$lib/casual-match/match-api', namespace: 'stub' }));   // ⭐v6.755 match-hub-live 用相對路徑
      b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({ contents: 'const T = window.T;\n' + STUBS[a.path], loader: 'js', resolveDir: root }));
      b.onLoad({ filter: /\.svelte$/ }, (a) => { let s = readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n'); if (a.path === PANEL || a.path === dock) s = mutate(s); return { contents: compile(s, { generate: 'client', filename: a.path }).js.code, loader: 'js', resolveDir: dirname(a.path) }; });
    } }] });
  return r.outputFiles[0].text;
}
export const DECK = (id, n = 60) => ({ id, name: '牌組' + id, entries: [{ cardId: 'c', count: n }] });
/** 開一頁、掛上元件。o：{ uid, status, localDecks, cloudDecks, ls, reply }（reply 是在頁面裡跑的函式字串）。 */
export async function openPanel(browser, code, o = {}) {
  const pg = await browser.newPage({ viewport: { width: 390, height: 800 } }), errors = [];
  pg.on('pageerror', (e) => errors.push(String(e)));
  await pg.route('**/*', (rt) => (rt.request().url().endsWith('/client-min-version') ? rt.fulfill({ contentType: 'application/json', body: o.minVer || '{}' }) : rt.fulfill({ contentType: 'text/html', body: '<!doctype html><title>積分賽</title><div id="app"></div>' })));
  await pg.goto('http://localhost/ranked');
  const cfg = { uid: 'u1', status: { visible: true, open: true, season: { id: 's', name: 'S' }, tiers: [{ name: '青銅', min: 0 }] }, localDecks: [DECK('a'), DECK('b')], cloudDecks: [DECK('a'), DECK('b')], ls: { ptcg_acct_v1: JSON.stringify({ uid: 'u1', anon: false, nick: '阿明', named: true }), 'ptcg-tw-sim:rankedLastDeck': 'a' }, ...o };
  await pg.evaluate(([c, rep]) => {
    for (const [k, v] of Object.entries(c.ls)) localStorage.setItem(k, v);
    window.T = { ...c, local: 0, cloud: 0, presets: 0, prefs: 0, recheck: 0, goto: [], log: [], sfx: [], cloudGate: null, reply: new Function('k', 'ok', rep) };
    window.V = (state, x = {}) => ({ ok: true, view: { casualMatchApi: 1, state, waitingCount: 1, ...x } });
  }, [cfg, o.reply || "return k === 'join' || k === 'poll' ? V('searching') : V('idle');"]);
  await pg.addScriptTag({ content: code });
  await pg.evaluate(() => { try { window.H = window.__mount(); } catch (e) { window.T.mountErr = String(e); } });
  await pg.waitForTimeout(150);
  return { pg, errors, T: () => pg.evaluate(() => ({ ...window.T, cloudGate: null, reply: null, set: null, n: (0, window.T.log.length) })), set: (x) => pg.evaluate((y) => window.T.set(y), x), wait: (ms) => pg.waitForTimeout(ms), text: () => pg.evaluate(() => document.getElementById('app').innerText) };
}
