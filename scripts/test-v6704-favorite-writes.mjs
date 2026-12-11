import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import ts from 'typescript';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PAGE = 'src/routes/decks/+page.svelte';
const BASE = '54bcb3285948d0011410bbb6e94c52a94f051735';
const baseMode = process.argv.includes('--src-base');
if (baseMode && !hasBaseCommit(ROOT, BASE)) {
  shallowSkip('v6704 舊版收藏同步', '需要 v6.703 的 Git 物件');
  process.exit(0);
}
function fromBase(path) {
  const blob = readBaseBlob(ROOT, BASE, path);
  assert.ok(blob.ok, '找不到 v6.703 的 Git blob：' + path);
  return blob.out;
}
let source = (baseMode ? fromBase(PAGE)
  : readFileSync(join(ROOT, PAGE), 'utf8')).replace(/\r\n/g, '\n');

const mutations = {
  unchanged: ['if ((favBefore.pendingOwner === uid || (ownBefore.pendingFavorites && !favBefore.pendingOwner))', 'if (true'],
  ownership: ['&& favoriteOwnerBefore === uid && readFavOwner() === uid && canEditLocalFavorites(uid)', ''],
  failedUpload: ['let favoritesUploaded = false;', 'let favoritesUploaded = true;'],
  changedDuringUpload: ['&& favoriteSnapshotMatches(favBefore, latestFavorites)', ''],
  retryLocal: ['const favSaved = persistFavoriteLocalEdit();', 'const favSaved = true;'],
  staleRetry: ['const favSaved = persistFavoriteLocalEdit();', "const favSaved = !_localSaveErrSlots.favs || recordLocalSaveResult(saveFavoritesChecked(favorites), 'favs');"],
  staleOwner: ["if (!canEditLocalFavorites(owner)) {\n      syncStatus", 'if (false) {\n      syncStatus'],
  legacyOwner: ["hasDeckOwnershipRecord(), readLocalDecksRevUid());", "true, null);"],
  readFailure: ["favOk = false;\n            const currentFavorites", "favOk = false;\n            pendingFavoritesRemaining = true;\n            const currentFavorites"],
  hydrateRetry: ['saveLocalFavoriteSnapshot({ ...favBeforeRead, readRetryUid: uid })', 'saveLocalFavoriteSnapshot(favBeforeRead)'],
};
const mutation = process.argv.find((arg) => arg.startsWith('--mutate='))?.slice(9);
if (mutation) {
  assert.ok(!baseMode && Object.hasOwn(mutations, mutation), '未知的突變');
  const [from, to] = mutations[mutation];
  assert.equal(source.split(from).length, 2, '突變錨點須唯一');
  source = source.replace(from, to);
}

const bodies = [...source.matchAll(/<script lang="ts">([\s\S]*?)<\/script>/g)];
assert.equal(bodies.length, 1);
const tree = ts.createSourceFile('page.ts', bodies[0][1], ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
assert.deepEqual(tree.parseDiagnostics, []);
const required = ['trackSessionUid', 'isOpAlive', 'recordLocalSaveResult', 'toggleFavorite', 'saveAllDecksToCloud', 'saveAllDecksToCloudNow', 'syncMemberAccount'];
const optional = ['currentFavoriteLocalEdit', 'canEditLocalFavorites', 'persistFavoriteLocalEdit', 'favoriteSnapshotMatches'];
const mocked = ['alert', 'uiAlert', 'uiConfirm', 'uiPrompt',   // v6.717（Rule 40）：原生視窗換成頁內視窗
  'syncDeckToCloud', 'removeDeckFromCloud', 'loadFavoritesFromCloud', 'saveFavoritesToCloud',
  'bumpCloudDecksRev', 'readLocalDecksRevUid', 'loadDecksFromCloud', 'cloudDecksUnchanged', 'recordCloudDecksRev', 'clearLocalDecksRev',
  // ⭐v6.711（Rule 40）：牌組頁改呼叫 checkCloudDecksRev／revBeforeFullPull／retryPendingDecksRevBump（rev 與牌組快照一致）；
  //   替身沿用舊語意（checkCloudDecksRev＝cloudDecksUnchanged、不讀 rev），本檔守的收藏寫入行為不受影響。
  'checkCloudDecksRev', 'revBeforeFullPull', 'retryPendingDecksRevBump'];
const found = tree.statements.filter((n) => ts.isFunctionDeclaration(n) && [...required, ...optional].includes(n.name?.text));
for (const name of required) assert.equal(found.filter((n) => n.name.text === name).length, 1, name);
const favoriteEdit = tree.statements.find((n) => ts.isVariableStatement(n)
  && n.declarationList.declarations.some((decl) => decl.name.getText(tree) === 'favoriteLocalEdit'));

const temp = mkdtempSync(join(tmpdir(), 'ptcg-v6704-favorites-'));
try {
  const bundle = join(temp, 'harness.mjs');
  await build({
    stdin: {
      resolveDir: ROOT,
      loader: 'ts',
      contents: [
        "import {loadFavorites,readLocalFavoriteSnapshot,saveFavoritesChecked,saveLocalFavoriteSnapshot} from './src/lib/decks/favorites.ts';",
        "import {loadDecks,saveDecksChecked,sortDecks,newDeck} from './src/lib/decks/storage.ts';",
        "import {isCrossAccountOwnership,isolateCrossAccountLocalStorage,planFavoritesMigration,planMemberDeckSync,combineLocalSaveResults,hasDeckOwnershipRecord,readDeckOwnership,writeDeckOwnership,readFavOwner,writeFavOwner,readLocalRecovery,markFavoritesLocalChange,DECKS_OWNER_LS_KEY,FAVS_OWNER_LS_KEY} from './src/lib/decks/member-sync.ts';",
        "import {createCloudTaskQueue,cloneDecks,reconcileDeckSync,favoritesEqual} from './src/lib/decks/sync-commit.ts';",
        'export { loadFavorites, readLocalFavoriteSnapshot, saveFavoritesChecked, saveDecksChecked, readDeckOwnership, writeDeckOwnership, writeFavOwner, DECKS_OWNER_LS_KEY, FAVS_OWNER_LS_KEY };',
        'export function page(api) {',
        'let decks = loadDecks(), favorites = loadFavorites(), firebaseUser = api.auth.currentUser;',
        'let _authSessionEpoch = 0, _lastEpochUid = firebaseUser?.uid ?? null, _pageDestroyed = false;',
        'let syncStatus, syncError, localSaveError, recoveryCount, activeId, _activeMemberSync, _localSaveErrSlots = {}, dirtyDeckIds = new Set();',
        'const isMemberUser = (u) => !!u && !u.isAnonymous;',
        'const { auth } = api;',
        ...mocked.map((name) => 'const ' + name + ' = (...args) => api.' + name + '(...args);'),
        'const enqueueCloudTask = createCloudTaskQueue(() => auth.currentUser?.uid ?? null), withTimeout = (p) => p;',
        favoriteEdit?.getText(tree) ?? '',
        ...found.map((n) => n.getText(tree)),
        'return { toggleFavorite, save: saveAllDecksToCloud, sync: (forceCloudRead = true) => syncMemberAccount(firebaseUser, () => firebaseUser === auth.currentUser, { forceCloudRead }), setUser(u) { trackSessionUid(u?.uid ?? null); firebaseUser = auth.currentUser = u; }, state: () => ({ syncStatus, syncError, localSaveError, favorites }) };',
        '}',
      ].join('\n'),
    },
    outfile: bundle,
    alias: { '$lib': join(ROOT, 'src/lib') },
    tsconfigRaw: {},
    plugins: baseMode ? [{
      name: 'v6703-favorites-baseline',
      setup(bundler) {
        bundler.onLoad({ filter: /[\\/]decks[\\/](?:favorites|member-sync)\.ts$/ }, ({ path }) => {
          const name = path.replaceAll('\\', '/').split('/').at(-1);
          let contents = fromBase('src/lib/decks/' + name);
          if (name === 'favorites.ts') {
            // 舊版收藏沒有內嵌同步標記，僅為守衛提供一致的觀測介面。
            contents += '\nexport const readLocalFavoriteSnapshot = () => ({ values: loadFavorites() });';
          }
          return { contents, loader: 'ts', resolveDir: join(ROOT, 'src/lib/decks') };
        });
      },
    }] : [],
    platform: 'node',
    format: 'esm',
    bundle: true,
  });
  const local = await import(pathToFileURL(bundle).href);
  const member = { uid: 'A', isAnonymous: false };
  const anon = { uid: 'guest', isAnonymous: true };
  const makeDeck = (id) => ({ id, name: id, entries: [], createdAt: '2026-12-08', updatedAt: '2026-12-08' });

  function setup({ targets = [], deletions = [], pending = false, favoriteOwner = member.uid, user = member, legacyUid = null } = {}) {
    const data = new Map();
    const failedKeys = new Set();
    globalThis.localStorage = {
      getItem: (key) => data.get(key) ?? null,
      setItem(key, value) {
        if (failedKeys.has(key)) throw new Error('模擬本機儲存失敗');
        data.set(key, value);
      },
      removeItem: (key) => data.delete(key),
    };
    local.saveDecksChecked(targets.map(makeDeck));
    local.saveFavoritesChecked(new Set(['old']));
    local.writeFavOwner(favoriteOwner);
    const owner = (uid, favoritePending = false) => local.writeDeckOwnership({
      kind: uid ? 'member' : 'anon', memberUid: uid, knownCloudIds: deletions, pendingDeleteIds: deletions,
      pendingUpsertIds: targets, anonIds: [], pendingFavorites: favoritePending,
    });
    if (!legacyUid) owner(user.isAnonymous ? null : user.uid, pending);
    const events = [];
    const api = {
      auth: { currentUser: user },
      alert: () => {},
      uiAlert: async () => {}, uiConfirm: async () => true, uiPrompt: async () => null,
      readLocalDecksRevUid: () => legacyUid,
      loadDecksFromCloud: async () => [],
      loadFavoritesFromCloud: async () => new Set(),
      cloudDecksUnchanged: async () => false,
      checkCloudDecksRev: async (u, n) => ({ unchanged: await api.cloudDecksUnchanged(u, n), cloudRev: undefined }),
      revBeforeFullPull: async () => null,
      retryPendingDecksRevBump: async () => {},
      clearLocalDecksRev: () => {},
      recordCloudDecksRev: async () => {},
      syncDeckToCloud: async (uid, d) => { events.push(['deck', uid, d.id]); },
      saveFavoritesToCloud: async (uid, ids) => { events.push(['favs', uid, [...ids]]); },
      removeDeckFromCloud: async (uid, id) => { events.push(['delete', uid, id]); },
      bumpCloudDecksRev: async (uid) => { events.push(['rev', uid]); },
    };
    return { ui: local.page(api), failedKeys, events, api, owner };
  }

  const tests = [
    ['A1', '無變更時存檔，零雲端呼叫', async () => {
      const m = setup();
      await m.ui.save();
      assert.deepEqual(m.events, []);
    }],
    ['A2', '只改牌組時只有牌組與 revision 寫入', async () => {
      const m = setup({ targets: ['deck'] });
      await m.ui.save();
      assert.deepEqual(m.events, [['deck', 'A', 'deck'], ['rev', 'A']]);
    }],
    ['A3', '待刪牌組照常刪除，不附帶收藏寫入', async () => {
      const m = setup({ deletions: ['deck'] });
      await m.ui.save();
      assert.deepEqual(m.events, [['delete', 'A', 'deck'], ['rev', 'A']]);
    }],
    ['B1', '移除最後一張收藏也要上傳空清單', async () => {
      const m = setup();
      m.ui.toggleFavorite('old');
      await m.ui.save();
      assert.deepEqual(m.events, [['favs', 'A', []]]);
      assert.equal(local.readDeckOwnership().pendingFavorites, false);
    }],
    ['B2', '雲端失敗時保留待同步旗標，下次重試', async () => {
      const m = setup({ pending: true });
      const save = m.api.saveFavoritesToCloud;
      m.api.saveFavoritesToCloud = async () => { throw new Error('離線'); };
      await m.ui.save();
      assert.equal(local.readDeckOwnership().pendingFavorites, true);
      assert.equal(m.ui.state().syncStatus, 'error');
      m.api.saveFavoritesToCloud = save;
      await m.ui.save();
      assert.deepEqual(m.events, [['favs', 'A', ['old']]]);
      assert.equal(local.readDeckOwnership().pendingFavorites, false);
    }],
    ['B3', '未寫收藏期間新收藏仍待同步', async () => {
      const m = setup({ targets: ['deck'] });
      m.api.syncDeckToCloud = async () => { m.ui.toggleFavorite('new'); };
      await m.ui.save();
      assert.deepEqual(m.events, [['rev', 'A']]);
      assert.equal(local.readLocalFavoriteSnapshot().pendingOwner, 'A');
      await m.ui.save();
      assert.deepEqual(m.events.at(-1), ['favs', 'A', ['old', 'new']]);
    }],
    ['B4', '上傳途中再編輯保留待同步', async () => {
      const m = setup({ pending: true });
      const save = m.api.saveFavoritesToCloud;
      m.api.saveFavoritesToCloud = async (...args) => { await save(...args); m.ui.toggleFavorite('new'); };
      await m.ui.save();
      assert.equal(local.readLocalFavoriteSnapshot().pendingOwner, 'A');
      assert.deepEqual(m.events, [['favs', 'A', ['old']]]);
    }],
    ['C1', '收藏內容曾寫入失敗，成功重試後上傳同一份', async () => {
      const m = setup();
      const key = 'ptcg-tw-sim:favorites';
      m.failedKeys.add(key);
      m.ui.toggleFavorite('new');
      await m.ui.save();
      assert.deepEqual(m.events, []);
      assert.deepEqual([...local.loadFavorites()], ['old']);
      m.failedKeys.delete(key);
      await m.ui.save();
      assert.deepEqual(m.events, [['favs', 'A', ['old', 'new']]]);
      assert.equal(m.ui.state().localSaveError, null);
    }],
    ['C2', '另一個頁籤可存檔，收藏待傳紀錄與牌組歸屬寫入無關', async () => {
      const m = setup();
      const otherTab = local.page(m.api);
      m.failedKeys.add(local.DECKS_OWNER_LS_KEY);
      m.ui.toggleFavorite('new');
      await otherTab.save();
      assert.deepEqual(m.events, [['favs', 'A', ['old', 'new']]]);
    }],
    ['C3', '雲端傳輸中發生本機收藏錯誤，完成時仍提示並可重試', async () => {
      const m = setup({ targets: ['deck'], pending: true });
      const key = 'ptcg-tw-sim:favorites';
      m.api.syncDeckToCloud = async () => { m.failedKeys.add(key); m.ui.toggleFavorite('new'); };
      await m.ui.save();
      assert.match(m.ui.state().localSaveError, /儲存失敗/);
      assert.equal(local.readDeckOwnership().pendingFavorites, true);
      m.failedKeys.delete(key);
      await m.ui.save();
      assert.deepEqual(m.events.at(-1), ['favs', 'A', ['old', 'new']]);
    }],
    ['D1', '收藏屬於其他會員，仍保留待傳但不寫到本帳號', async () => {
      const m = setup({ pending: true, favoriteOwner: 'B' });
      await m.ui.save();
      assert.deepEqual(m.events, []);
      assert.equal(local.readDeckOwnership().pendingFavorites, true);
    }],
    ['D2', '切換帳號後不可重播舊帳號未存進本機的收藏', async () => {
      const m = setup();
      const key = 'ptcg-tw-sim:favorites';
      m.failedKeys.add(key);
      m.ui.toggleFavorite('unsaved-A');
      m.failedKeys.delete(key);
      m.ui.setUser({ uid: 'B', isAnonymous: false });
      m.owner('B');
      local.writeFavOwner('B');
      local.saveFavoritesChecked(new Set(['B']));
      await m.ui.save();
      assert.deepEqual(m.events, []);
      assert.deepEqual([...local.loadFavorites()], ['B']);
    }],
    ['D3', '匿名收藏仍可存本機', async () => {
      const m = setup({ user: anon, favoriteOwner: 'anon' });
      m.ui.toggleFavorite('new');
      await m.ui.save();
      assert.deepEqual(m.events, []);
      assert.deepEqual([...local.loadFavorites()], ['old', 'new']);
    }],
    ['D4', '舊分頁不可編輯現有其他會員的本機收藏', async () => {
      const m = setup({ favoriteOwner: 'B' });
      m.ui.toggleFavorite('new-A');
      assert.deepEqual([...local.loadFavorites()], ['old']);
      assert.equal(local.readDeckOwnership().pendingFavorites, false);
      assert.equal(m.ui.state().localSaveError, undefined);
    }],
    ['E1', '只有舊 revision UID 時先隔離，不能從點星星改寫歸屬', async () => {
      const m = setup({ legacyUid: 'B', favoriteOwner: null });
      m.ui.toggleFavorite('new-A');
      assert.deepEqual([...local.loadFavorites()], ['old']);
      await m.ui.sync();
      assert.deepEqual(m.events, []);
      assert.deepEqual([...local.loadFavorites()], []);
    }],
    ['E2', '本機儲存重試只補這次改動，保留其他分頁已存的收藏', async () => {
      const m = setup();
      const otherTab = local.page(m.api);
      const key = 'ptcg-tw-sim:favorites';
      m.failedKeys.add(key);
      m.ui.toggleFavorite('first-tab');
      m.failedKeys.delete(key);
      otherTab.toggleFavorite('second-tab');
      await otherTab.save();
      await m.ui.save();
      assert.deepEqual(m.events, [
        ['favs', 'A', ['old', 'second-tab']],
        ['favs', 'A', ['old', 'second-tab', 'first-tab']],
      ]);
    }],
    ['E3', '雲端讀取失敗只留下讀取重試，手動存檔不會寫舊收藏', async () => {
      const m = setup();
      let reads = 0;
      m.api.loadFavoritesFromCloud = async () => {
        reads++;
        if (reads === 1) throw new Error('離線');
        return new Set(['old', 'remote']);
      };
      const ui = local.page(m.api);
      await ui.sync();
      await ui.save();
      assert.deepEqual(m.events, []);
      assert.equal(reads, 1);
      assert.equal(local.readLocalFavoriteSnapshot().readRetryUid, 'A');
      await ui.sync();
      assert.equal(reads, 2);
      assert.deepEqual([...local.loadFavorites()], ['old', 'remote']);
      assert.equal(local.readLocalFavoriteSnapshot().readRetryUid, undefined);
    }],
    ['E4', '匿名升級後沿用原本的收藏合併', async () => {
      const m = setup({ user: anon, favoriteOwner: 'anon' });
      m.ui.toggleFavorite('anon-only');
      m.api.loadFavoritesFromCloud = async () => new Set(['cloud-only']);
      const ui = local.page(m.api);
      ui.setUser({ uid: 'guest', isAnonymous: false });
      await ui.sync();
      assert.deepEqual(m.events, [['favs', 'guest', ['cloud-only', 'old', 'anon-only']]]);
    }],
    ['E5', '登入既有會員後在初次讀取前改收藏，保留兩邊清單', async () => {
      const m = setup({ user: anon, favoriteOwner: 'anon' });
      m.api.loadFavoritesFromCloud = async () => new Set(['cloud-only']);
      const ui = local.page(m.api);
      ui.setUser(member);
      ui.toggleFavorite('before-read');
      await ui.sync();
      assert.deepEqual(m.events, [['favs', 'A', ['cloud-only', 'old', 'before-read']]]);
    }],
    ['E6', '清除已上傳標記失敗後，舊頁籤重試不覆寫新收藏', async () => {
      const m = setup();
      const key = 'ptcg-tw-sim:favorites';
      const otherTab = local.page(m.api);
      otherTab.toggleFavorite('new');
      const save = m.api.saveFavoritesToCloud;
      m.api.saveFavoritesToCloud = async (...args) => { await save(...args); m.failedKeys.add(key); };
      await m.ui.save();
      assert.match(m.ui.state().localSaveError, /儲存失敗/);
      m.failedKeys.delete(key);
      otherTab.toggleFavorite('newer');
      m.api.saveFavoritesToCloud = save;
      await m.ui.save();
      assert.deepEqual(m.events, [['favs', 'A', ['old', 'new']], ['favs', 'A', ['old', 'new', 'newer']]]);
      assert.deepEqual([...local.loadFavorites()], ['old', 'new', 'newer']);
    }],
    ['E7', '首次同步牌組完成但收藏歸屬未寫入，新分頁仍會補讀收藏', async () => {
      const m = setup({ user: anon, favoriteOwner: null });
      local.saveFavoritesChecked(new Set());
      m.api.loadFavoritesFromCloud = async () => new Set(['cloud-only']);
      m.api.loadDecksFromCloud = async () => [makeDeck('stored')];
      const ui = local.page(m.api);
      ui.setUser(member);
      m.failedKeys.add(local.FAVS_OWNER_LS_KEY);
      await ui.sync(false);
      assert.equal(local.readDeckOwnership().memberUid, 'A');
      assert.equal(local.readLocalFavoriteSnapshot().readRetryUid, 'A');
      m.failedKeys.delete(local.FAVS_OWNER_LS_KEY);
      await local.page(m.api).sync(false);
      assert.deepEqual([...local.loadFavorites()], ['cloud-only']);
      assert.deepEqual(m.events, []);
    }],
    ['E8', '收藏上傳尚未完成時切帳號，舊任務不可清除新帳號的待傳資料', async () => {
      const m = setup();
      m.ui.toggleFavorite('A-edit');
      const save = m.api.saveFavoritesToCloud;
      m.api.saveFavoritesToCloud = async (...args) => {
        await save(...args);
        m.ui.setUser({ uid: 'B', isAnonymous: false });
        m.owner('B');
        local.saveFavoritesChecked(new Set(['B']));
        local.writeFavOwner('B');
        m.ui.toggleFavorite('B-edit');
      };
      await m.ui.save();
      assert.deepEqual(m.events, [['favs', 'A', ['old', 'A-edit']]]);
      assert.deepEqual([...local.loadFavorites()], ['B', 'B-edit']);
      assert.equal(local.readLocalFavoriteSnapshot().pendingOwner ?? (local.readDeckOwnership().pendingFavorites ? 'B' : null), 'B');
    }],
  ];

  let failed = 0;
  for (const [id, label, test] of tests) {
    try { await test(); console.log('PASS', id, label); }
    catch (error) { failed++; console.error('FAIL', id, label, '\n', error.message); }
  }
  console.log('PASS', tests.length - failed, '/ FAIL', failed);
  process.exitCode = Number(failed > 0);
} finally {
  delete globalThis.localStorage;
  rmSync(temp, { recursive: true, force: true });
}
