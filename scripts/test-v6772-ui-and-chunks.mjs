// v6.772 畫面與速度：刪說明文字、手機按鈕可點範圍、選牌格不塌、資料庫搜尋列、編輯器更多篩選、封面縮圖、引擎獨立成一檔、SW 清單瘦身。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { normEol } from './lib/eol-agnostic.mjs';
import { readBaseBlob, hasBaseCommit, shallowSkip } from './lib/base-blob.mjs';
import { trimServiceWorker } from './route-preload.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = '4dc71b46f674ea543dca5baf57e37cdab4c8c9e7';
const read = (p) => normEol(readFileSync(join(ROOT, p), 'utf8'));
const GAME = read('src/routes/game/+page.svelte'), HOME = read('src/routes/+page.svelte'), MOBILE = read('src/routes/game/MobilePortraitBattle.svelte'), CARDS = read('src/routes/cards/+page.svelte'), DECKS = read('src/routes/decks/+page.svelte');
let pass = 0, fail = 0; const t = async (n, f) => { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { fail++; console.log('  ❌ ' + n + '\n     ' + String(e.stack || e).split('\n').slice(0, 8).join('\n     ')); } };
const ts = async (p) => import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [join(ROOT, p)], bundle: true, write: false, format: 'esm', logLevel: 'error' })).outputFiles[0].text).toString('base64'));

await t('A 首頁不放「和 AI 打一場」「找真人對戰」（站長 2026-12-28：這個不需要）；標題與準備階段不誤導', () => {
  assert.doesNotMatch(HOME, /hm-cta|mode=ai|和 AI 打一場|找真人對戰/); assert.doesNotMatch(GAME, /quickAi|quick-ai/);
  assert.match(GAME, /\{aiPlayerIndex === 1 \? 'AI 練習' : '同機雙人'\}<\/h2>/); assert.match(GAME, /\{#if game\.phase !== 'setup'\}<strong>\{activePlayer\?\.name\}<\/strong> 行動中/);
});
await t('C 站長點名的說明文字不再出現；免責聲明內容還在', () => {
  for (const x of ['請先在上方填寫玩家名稱', '選擇對戰方式', '建立或加入房間，與其他玩家即時對戰', '選好牌組就幫你找對手', '產生房號等對手加入', '別人就不會進去空等', '準備完成後點下方按鈕', '存在這台裝置']) assert.ok(!GAME.includes(x), x);
  for (const x of ['掃描 QR Code', '或點擊連結直接加入', '隨時可退出', 'Deck building testing']) assert.ok(!HOME.includes(x), x);
  const f = HOME.slice(HOME.indexOf('<footer class="disclaimer">'), HOME.indexOf('</footer>')); assert.match(f, /<details>\s*<summary class="disclaimer-title">/); for (const x of ['非官方、非營利', '資料來源聲明', '版權與智慧財產權聲明', '權利人聯絡管道', '點此提交意見']) assert.ok(f.includes(x), x);

});
await t('D 桌機準備階段只顯示「設置」；選牌格有固定比例；手機按鈕可點範圍放大', () => {
  assert.match(GAME, /\{#if game\.phase === 'setup'\}🎴 設置\n\s*\{:else if game\.turnPhase === 'draw'\}/); assert.match(GAME, /\{#if game\.phase !== 'setup' && game\.isFirstTurn && aIdx === game\.firstPlayerIdx\}/);
  assert.match(GAME, /\.sel-card img\{[^}]*aspect-ratio:868 \/ 1212;[^}]*\}/);
  assert.match(MOBILE, /\.mp-end-btn::after, \.mp-icon-btn::after \{ content: ''; position: absolute; inset: -5px -2px -17px; \}/); assert.match(MOBILE, /\.mp > \.mp-top \{ overflow-x: clip; overflow-y: visible; z-index: 2; \}/);
});
await t('E 資料庫第一列是搜尋（送到全部卡牌）；編輯器桌機收合、手機照舊', () => {
  assert.match(CARDS, /<form class="allSearch" action="\{base\}\/cards" method="get"[^>]*>\s*<input type="hidden" name="set" value="ALL" \/>\s*<input type="search" name="q"/);
  assert.match(DECKS, /const showMoreFilters = \$derived\(filtersOpen\);/); assert.equal(DECKS.split('{#if showMoreFilters}').length, 3);
  const i = DECKS.indexOf('aria-label="屬性"'), j = DECKS.lastIndexOf('{#if showMoreFilters}', i); assert.ok(DECKS.slice(j, i).includes('{/if}'), '屬性列不可以被收起來');
});
await t('F 站內封面都有 400px WebP，合計 1MB 內', () => {
  const sets = JSON.parse(read('static/cards/index.json')).filter((s) => !/^http/.test(s.coverImageUrl)); assert.ok(sets.length >= 30);
  let sum = 0; for (const s of sets) { const p = join(ROOT, 'static', s.coverImageUrl.replace(/\.png$/, '.webp')); assert.ok(existsSync(p), s.code + ' 要跑 scripts/gen-covers.py'); sum += statSync(p).size; } assert.ok(sum < 1e6, String(sum));
});
await t('G 引擎獨立成一檔：其他頁共用的模組清單和實際匯入關係一致', async () => {
  const src = read('vite.config.js'), i = src.indexOf('export const BATTLE_SHARED'), j = src.indexOf('export default defineConfig('), { BATTLE_SHARED, LAYOUT_SHARED, battleChunks } = await import('data:text/javascript;base64,' + Buffer.from(src.slice(i, j)).toString('base64'));
  assert.match(src, /manualChunks: battleChunks/); const L = 'src/lib/';
  const stub = { name: 's', setup(b) { b.onResolve({ filter: /^(\$app\/|firebase\/)/ }, (a) => ({ path: a.path, external: true })); } };
  const inputs = async (entry) => new Set(Object.keys((await build({ entryPoints: entry.map((e) => join(ROOT, e)), bundle: true, write: false, outdir: join(ROOT, 'x'), metafile: true, format: 'esm', alias: { '$lib': join(ROOT, 'src/lib') }, plugins: [stub], logLevel: 'error', absWorkingDir: ROOT })).metafile.inputs));
  const engine = await inputs([L + 'game/engine.ts', L + 'game/effects.ts']); assert.ok(engine.size > 100); assert.ok(![...engine].some((f) => /version\.ts$/.test(f)), '引擎不可以依賴版本號（每版都會變）');
  // 其他頁的靜態匯入閉包
  const seen = new Set(), at = (from, sp) => { const p = sp.startsWith('$lib/') ? join(ROOT, 'src/lib', sp.slice(5)) : sp.startsWith('.') ? resolve(dirname(from), sp) : ''; return p && [p, p + '.ts', p + '.js', p + '.svelte', join(p, 'index.ts')].find((c) => existsSync(c) && statSync(c).isFile()); };
  const walk = (f) => { if (!f || seen.has(f)) return; seen.add(f); for (const m of readFileSync(f, 'utf8').matchAll(/^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s*['"]([^'"]+)['"]/gm)) walk(at(f, m[1])); };
  const pages = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) { if (e.name !== 'game' && e.name !== 'tournament') pages(p); } else if (/^\+(page|layout)\.(svelte|ts)$/.test(e.name)) walk(p); } }; pages(join(ROOT, 'src/routes'));
  const rel = [...seen].map((f) => f.slice(ROOT.length + 1).replace(/\\/g, '/')).filter((f) => engine.has(f)).map((f) => f.slice(L.length).replace(/\.ts$/, '')).sort();
  assert.deepEqual([...BATTLE_SHARED, ...LAYOUT_SHARED].sort(), rel);
  for (const f of LAYOUT_SHARED) assert.doesNotMatch(read(`src/lib/${f}.ts`), /^\s*import\s+(?!type\b)/m, f + ' 要零匯入，否則 svelte 執行環境會被拉進引擎匯入的那一檔');
  assert.equal(battleChunks('\0vite/preload-helper.js'), 'layout-shared'); assert.equal(battleChunks('E:\\a\\node_modules\\svelte\\src\\store\\index.js'), 'svelte'); assert.equal(battleChunks('/a/node_modules/svelte-x/i.js'), undefined);
  assert.equal(battleChunks('E:\\a\\src\\lib\\game\\effects\\cards\\tools.ts'), 'battle-engine'); assert.equal(battleChunks('/a/src/lib/game/ai.ts'), undefined); assert.equal(battleChunks('/a/src/lib/cards/energy.ts'), 'battle-shared');
});
await t('H service-worker 只拿掉卡片頁清單，其他一字不動；格式不同就不動', () => {
  const card = (n) => Array.from({ length: n }, (_, i) => `,a+"/card/${1e4 + i}/",a+"/card/${1e4 + i}/__data.json"`).join(''), mk = (n) => `const l=[a+"/",a+"/cards"${card(n)},a+"/zz"],g=d=>d.includes("/card/");`;
  assert.deepEqual(trimServiceWorker(mk(200)), { src: mk(0), removed: 400 }); assert.equal(trimServiceWorker(mk(5)).src, mk(5)); const odd = mk(200) + 'x+"/card/怪/東西"'; assert.equal(trimServiceWorker(odd).src, odd);
});
await t('I 每張卡的機率：和實際洗牌（要重抽的起手不算）一致', async () => {
  const { build: b } = await import('esbuild');
  const src = (await b({ entryPoints: [join(ROOT, 'src/lib/decks/opening-hand.ts')], bundle: true, write: false, format: 'esm', logLevel: 'error', alias: { $lib: join(ROOT, 'src/lib') } })).outputFiles[0].text;
  const M = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64')), mk = (name, n, basic) => Array.from({ length: n }, () => ({ name, supertype: basic ? 'Pokemon' : 'Trainer', subtype: basic ? 'Basic' : 'Item', stage: basic ? 'Basic' : undefined, abilities: [] }));
  const deck = [...mk('A', 4, true), ...mk('B', 2, true), ...mk('C', 4, false), ...mk('D', 1, false), ...mk('E', 49, false)].map((card, key) => ({ key, card }));
  let x = 12345; const rng = () => { x = (x + 0x6D2B79F5) | 0; let r = Math.imul(x ^ (x >>> 15), 1 | x); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }, T = 60000, h = {}, z = {}; let k = 0;
  while (k < T) { const st = M.dealOpening(deck, rng); if (!st.hand.some((c) => M.canStartActive(c.card))) continue; k++; for (const n of new Set(st.hand.map((c) => c.card.name))) h[n] = (h[n] ?? 0) + 1; for (const n of new Set(st.prizes.map((c) => c.card.name))) z[n] = (z[n] ?? 0) + 1; }
  const o = M.cardOdds(deck); assert.equal(o.length, 5); for (const r of o) { assert.ok(Math.abs(r.hand - h[r.name] / T) < 0.012, r.name + ' 起手'); assert.ok(Math.abs(r.prize - z[r.name] / T) < 0.012, r.name + ' 獎賞'); }
  assert.deepEqual(M.cardOdds(deck.slice(6)), []); assert.deepEqual(M.cardOdds(deck.slice(0, 12)), []);   // 沒有基礎、張數不夠 ⇒ 不亂給數字
});
await t('J 複製對戰紀錄只有雙方都看得到的內容；讀到之前不說沒有房間；字型底不碰牌桌', async () => {
  const V = await ts('src/lib/game/log_view.ts'), names = { ...V.buildLogNames([]), players: ['甲', '乙'] };
  const txt = V.logPlainText(V.buildLogView([{ turn: 1, playerIndex: null, message: '回合結束，換 甲 行動' }, { turn: 1, playerIndex: 0, message: '甲 抽了 1 張牌（手牌 7 張）', privateMessage: '甲 抽了 秘密卡（手牌 7 張）' }], null, names));
  assert.ok(txt.includes('甲') && txt.includes('抽出 1 張卡') && !txt.includes('秘密卡') && !/[\uE100-\uE102]/.test(txt), txt);
  assert.match(GAME, /logPlainText\(buildLogView\(logShown, null, logNames\)\)/); assert.match(GAME, /openRoomsReady \? '目前沒有等待中的房間' : '⏳ 讀取中…'/);
  const L = read('src/routes/+layout.svelte'); assert.match(L, /:global\(:where\(html:not\(\[data-battle-view\]\)\) body\) \{ font-family:/); assert.match(L, /:is\(button, input, select, textarea\)\)\) \{ font-family: inherit; \}/);
  assert.match(CARDS, /<main style="display:contents">/); assert.doesNotMatch(HOME, /\.community-desc,\n/);
});
await t('K 公布欄「來源：網址」：認得的網站變小連結，其他一字不動', async () => {
  const { splitNoteSource: f } = await ts('src/lib/deck-posts/note-source.ts');
  assert.deepEqual(f('7勝1敗，選手ありぽけ。來源：https://pokekameshi.com/a/'), { text: '7勝1敗，選手ありぽけ', url: 'https://pokekameshi.com/a/' });
  for (const [n, t] of [['好用。來源：https://x.com/a。', '好用'], ['（來源：https://x.com/a）', ''], ['第一（來源：https://x.com/a）。', '第一']]) assert.deepEqual(f(n), { text: t, url: 'https://x.com/a' }, n);
  assert.equal(f('來源：https://x.com/a，感謝原作者').url, '', '後面還有文字 ⇒ 原樣顯示'); assert.equal(f('來源：https://x.com/a（感謝作者讓我轉貼）').text, '來源：https://x.com/a（感謝作者讓我轉貼）'); assert.equal(f('好用(來源:https://x.com/deck_(ex))').url, 'https://x.com/deck_(ex)'); assert.equal(f('(來源:https://x.com/a)').url, 'https://x.com/a'); assert.equal(f('來源：https://x.com/deck_(ex)').url, 'https://x.com/deck_(ex)');
  for (const n of ['來源：https://evil.example/x.com', '來源：https://x.com.evil.io/a', '來源：https://x.com@evil.io/a', '來源：http://x.com/a', '來源：javascript:alert(1)', '看 https://x.com/a', '一般備註', '']) assert.deepEqual(f(n), { text: n, url: '' }, n);
});
await t('L 選項視窗標題：問句不再接「：選擇效果」，其他照舊', () => {
  const m = /if \(type === 'modal-choice'\) \{\s*const label = [^\n]*\n([\s\S]*?)\n    \}/.exec(GAME); assert.ok(m);
  const f = new Function('label', m[1]); assert.equal(f('寶可夢檢查：先處理哪一項？'), '寶可夢檢查：先處理哪一項？'); assert.equal(f('潔淨支援'), '潔淨支援：選擇效果'); assert.equal(f(undefined), '選擇效果');
});
await t('M 訪客名稱只在確定沒登入時給、不存檔 ⇒ 不會帶進登入帳號的積分賽', () => {
  assert.ok(!/localStorage\.setItem\('ptcg-tw-sim:lastMyName'/.test(GAME), '⭐v6.778 對戰名稱不再另外存（只有玩家檔案一份）'); assert.match(GAME, /let myName      = \$state\(\(\(\) => \{ const c = readAccountCache\(\); return c && !c\.anon \? c\.nick : ''; \}\)\(\)\);/);
  assert.match(GAME, /else if \(u && !isAnonymous\) untrack\(\(\) => \{ useGuestName\(false\); myName = playerNameOf\(u\); \}\); \}\);/, '當場綁定 Google 也要收掉訪客名稱');
  assert.ok(HOME.includes(':global(html:not([data-ui-wide])) .disclaimer details[open] { border: 0; background: none; }'), '手機的免責聲明也不吃外框');
  assert.match(GAME, /useGuestName\(u\.isAnonymous\);/);
  assert.match(GAME, /if \(u && !u\.isAnonymous\) useGuestName\(false\);[^\n]*\n\s*void rkReturnToUnfinished\(!u \|\| u\.isAnonymous\);/, '回房間前先收掉訪客名稱');
  assert.match(GAME, /await linkWithCredential\(auth\.currentUser!, credential\);\n\s*googleAuthRevision\.update\(\(v\) => v \+ 1\);/, '信箱綁定後要更新登入狀態');
  assert.ok(GAME.includes("await sendMessage(roomCode, myName.trim() || roomData?.seats[mySeatIdx]?.name || '玩家', text);"), '名稱空白時聊天用座位名稱');
  assert.ok(GAME.includes("openRoomsErr ? '讀取失敗' : '⏳ 讀取中…'"), '讀不到房間不可一直寫讀取中');
  const body = /function useGuestName\(anon: boolean\) \{([\s\S]*?)\n  \}/.exec(GAME)[1];
  const run = (steps, start = '') => new Function('steps', 'start', `const sessionStorage = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } }; let myName = start, guestName = ''; const out = []; const use = (anon) => {${body}}; for (const x of steps) { if (typeof x === 'string') myName = x; else use(x); out.push(myName); } return out;`)(steps, start);
  const [g, afterLogin] = run([true, false]); assert.match(g, /^訪客\d{4}$/); assert.equal(afterLogin, '');
  { const guest = (m) => new Function('m', `const sessionStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; let myName = '', guestName = ''; const anon = true; (() => {${body}})(); return myName;`)(m), m = new Map(), g1 = guest(m); assert.match(g1, /^訪客\d{4}$/); assert.deepEqual([...m.values()], [g1]); m.set([...m.keys()][0], '訪客0001'); assert.equal(guest(m), '訪客0001', '重新整理後名稱不變'); }
  assert.deepEqual(run([false]), ['']); { const r = run([true, false], '小智'); assert.match(r[0], /^訪客\d{4}$/, '⭐v6.778 登出後不留上一個帳號的名稱'); assert.equal(r[1], ''); } assert.deepEqual(run([true, '阿明', false]).slice(1), ['阿明', '阿明']);
});
await t('N 紀錄用詞：已經寫好的【1階進化】不再多一個括號；好友頁未登入有「登入」按鈕', async () => {
  const { officialWording } = await ts('src/lib/game/log_wording.ts'), V = await ts('src/lib/game/log_view.ts'), names = { ...V.buildLogNames([]), players: ['甲', '乙'] };
  for (const x of ['將 【1階進化】土龍節節 加入手牌', '將 1階土龍節節 加入手牌', '【2階進化】寶可夢']) assert.ok(!/】】/.test(officialWording(x, names)), officialWording(x, names));
  assert.match(read('src/lib/friends/FriendsPanel.svelte'), /\{#if onlogin\}<button type="button" class="fr-login" onclick=\{onlogin\}>登入<\/button>/); assert.match(read('src/routes/friends/+page.svelte'), /onlogin=\{\(\) => accountMenuRequest\.update/);
});
await t('Y HEAD-FAIL：v6.770 上 A、C、D 都不成立', () => {
  if (!hasBaseCommit(ROOT, BASE)) { shallowSkip('test-v6772 Y', '由 A～H 涵蓋'); return; }
  const old = normEol(readBaseBlob(ROOT, BASE, 'src/routes/game/+page.svelte').out); assert.ok(old.includes('請先在上方填寫玩家名稱才能觀戰') && !/\.sel-card img\{[^}]*aspect-ratio/.test(old));
});
console.log(`=== v6.772（畫面與速度）：${pass} PASS / ${fail} FAIL ===`);
console.log('=== SCRIPT-END v6772-ui-and-chunks ===');
process.exit(fail ? 1 : 0);
