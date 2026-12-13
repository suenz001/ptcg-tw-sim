import { revertV6723IfPresent } from './lib/revert-v6723-deck-post-author.mjs';
// v6.685 牌組公布欄：投稿含站內已有的非純數字卡號時保留兩個半張的識別。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { revertV6685IfPresent, V6685_PAIRS } from './lib/revert-v6685-deck-post-card-ids.mjs';
import { TAIL_ANCHOR, TEV_ANCHOR, NEW_TAIL_SHA_V6685, NEW_TEV_SHA_V6685, NEW_TEV_LEN_V6685 } from './lib/tourn-revert-v6685.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = '4a3e2c9ffc71487542fabfbd293826e39cc5d255';
const SAP = 'oracle-admin/server_admin_patch.js';
const fromRoot = name => readFileSync(join(ROOT, name), 'utf8').replace(/\r\n/g, '\n');
// Rule 40：本守衛重播 v6.685 的牌組格式；投稿暱稱與額度由 v6.723 的端點守衛驗證。
const current = revertV6723IfPresent(SAP, fromRoot(SAP));
const cards = JSON.parse(fromRoot('static/cards/index.json'))
  .flatMap(({code}) => JSON.parse(fromRoot('static/cards/' + code + '.json')));
const pool = new Map(cards.map(c => [String(c.id), c]));
const { outputFiles } = await build({
  entryPoints: [join(ROOT, 'src/lib/decks/validation.ts')],
  alias: { $lib: join(ROOT, 'src/lib') }, bundle: true, write: false, format: 'esm', platform: 'node', tsconfigRaw: {},
});
const { validateDeck } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

const input = `4 M6a 100/103
4 SV8 091/106
1 SV8a 129/187
2 SV9 078/100
3 SV8a 130/187
1 MC 481/742
1 M-P-J 212/M-P
2 SV8a 131/187
1 SV9a 066/063
4 M1S 081/063
2 M1L 083/063
1 M2a 216/193
1 M3 102/080
4 M3 103/080
3 SV11B 081/086
1 SV7 095/102
3 MC 760/742
2 SV6a 086/064
2 M6 101/076
4 M1L 091/063
1 SV6a 063/064
2 M6 073/076
2 M6 074/076
1 M2 108/080
5 M6a DAR
3 SV8a 186/187`;
const name = '一家鼠控制';
const reported = input.split('\n').map(row => {
  const [count, set, number] = row.split(' ');
  const card = cards.find(c => c.setCode === set && c.collectorNumber === number);
  assert.ok(card, '未找到牌表卡片：' + row);
  return { cardId: String(card.id), count: Number(count) };
});
assert.equal(reported.reduce((sum, e) => sum + e.count, 0), 60);
assert.equal(pool.get('19622-1')?.name, '傳說的山頂');
assert.ok(reported.some(e => e.cardId === '19622-1' && e.count === 2));
assert.deepEqual(validateDeck({ id: 'fixture', name, entries: reported }, pool).issues, []);

function codeBetween(source, start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, '抽取投稿函式失敗 ' + start);
  return source.slice(a, b);
}
function setup(source) {
  const collection = {
    rows: [],
    findOne: async () => null,
    countDocuments: async () => 0,
    async insertOne(doc) { this.rows.push(doc); },
  };
  const insert = new Function('TPOOL', 'TENG', 'DPOSTS', '_dpListCache', 'dpClassify',
    [...source.matchAll(/^\s*const DP_(?:MAX_NAME|MAX_NOTES|PER_DAY|ALIVE_CAP)\s*=\s*\d+;/gm)].map(m => m[0]).join('\n')
      + codeBetween(source, 'function dpNormalizeEntries(raw)', '// ── 原型分類：')
      + codeBetween(source, 'async function dpInsert(', "app.post('/api/deck-posts',")
      + 'return dpInsert;'
  )(pool, { validateDeck }, collection, new Map(), async () => '');
  const post = (entries, tournament = null) => insert({ uid: 'fixture' }, { entries, tournament, deckName: name });
  return { post, collection };
}
function replaceEntry(entries, previous, cardId, count) {
  return entries.map(e => e.cardId === previous ? { cardId, count: count ?? e.count } : e);
}
const numeric = reported.filter(e => !['19622', '19622-1'].includes(e.cardId)).map(e => ({ ...e }));
const dark = numeric.find(e => pool.get(e.cardId)?.name === '基本【惡】能量');
assert.ok(dark);
dark.count += 4;
const results = async source => {
  const { post, collection } = setup(source);
  const player = await post(reported);
  const archived = await post(reported, { eventId: 'fixture' });
  const allPairs = [];
  for (const [first, second] of [['19621', '19621-1'], ['19622', '19622-1'], ['19623', '19623-1']]) {
    let adjusted = replaceEntry(reported, '19622', first);
    adjusted = replaceEntry(adjusted, '19622-1', second);
    allPairs.push(await post(adjusted));
  }
  const splitPair = replaceEntry(reported, '19622-1', '19622-1', 1).concat({ cardId: '19622-1', count: 1 });
  const split = await post(splitPair);
  const malformed = await post(replaceEntry(reported, '19622-1', '__proto__'));
  const unknownSuffix = await post(replaceEntry(reported, '19622-1', '19622-99'), { eventId: 'fixture' });
  const wrongPair = await post(replaceEntry(reported, '19622-1', '19621-1'));
  const invalidCount = await post(replaceEntry(reported, '19622-1', '19622-1', 0));
  const short = await post(numeric.filter(e => e !== dark));
  const standard = await post(numeric);
  const unknownNumeric = await post(replaceEntry(numeric, dark.cardId, '99999999'));
  const both = doc => doc?.entries?.find(e => e.cardId === '19622')?.count === 2
    && doc?.entries?.find(e => e.cardId === '19622-1')?.count === 2 && doc.cardTotal === 60;
  return {
    player: both(player.doc),
    archived: both(archived.doc),
    allPairs: allPairs.every(r => r.doc?.cardTotal === 60),
    malformedBlocked: malformed.error === '牌組資料格式不正確',
    archiveFakeBlocked: unknownSuffix.error === '牌組資料格式不正確',
    wrongPairBlocked: wrongPair.code === 400 && wrongPair.error !== '牌組資料格式不正確',
    countBlocked: invalidCount.error === '牌組資料格式不正確',
    sizeBlocked: short.error?.includes('牌組必須剛好 60 張'),
    numericStillPosts: standard.doc?.cardTotal === 60,
    numericUnknownBlocked: unknownNumeric.error?.includes('本站沒有的卡片'),
    duplicateRowsMerge: both(split.doc),
    writesOnlyValid: collection.rows.length === (player.doc ? 1 : 0) + (archived.doc ? 1 : 0)
      + allPairs.filter(r => r.doc).length + (standard.doc ? 1 : 0) + (split.doc ? 1 : 0),
    baseMessage: player.error,
  };
};
const currentResult = await results(current);
if (process.argv.includes('--diagnose')) {
  console.log(JSON.stringify(currentResult, null, 2));
  process.exit(0);
}
for (const [key, pass] of Object.entries(currentResult)) {
  if (key === 'baseMessage') continue;
  assert.equal(pass, true, key);
  console.log('PASS', key);
}
if (hasBaseCommit(ROOT, BASE)) {
  const version = readBaseBlob(ROOT, BASE, SAP);
  assert.ok(version.ok);
  const base = await results(version.out);
  assert.equal(base.baseMessage, '牌組資料格式不正確');
  for (const name of ['player', 'archived', 'allPairs', 'duplicateRowsMerge']) {
    assert.equal(base[name], false, 'HEAD-FAIL ' + name);
    console.log('BASE-FAIL', name);
  }
  for (const name of ['numericStillPosts', 'sizeBlocked', 'archiveFakeBlocked']) {
    assert.equal(base[name], true, '基準正對照 ' + name);
    console.log('BASE-PASS', name);
  }
  const versionCommit = execFileSync('git', ['log', '-1', '--diff-filter=A', '--format=%H', '--',
    'scripts/lib/revert-v6685-deck-post-card-ids.mjs'], { cwd: ROOT, encoding: 'utf8' }).trim();
  for (const path of Object.keys(V6685_PAIRS)) {
    const historic = readBaseBlob(ROOT, BASE, path);
    const change = versionCommit ? readBaseBlob(ROOT, versionCommit, path) : { ok: true, out: fromRoot(path) };
    assert.ok(historic.ok && change.ok, '找不到指定版次：' + path);
    const baseText = historic.out.replace(/\r\n/g, '\n');
    assert.equal(revertV6685IfPresent(path, change.out), baseText, '還原差異 ' + path);
    assert.equal(revertV6685IfPresent(path, baseText), baseText, '歷史原樣 ' + path);
    if (path === SAP) {
      const source = change.out.replace(/\r\n/g, '\n');
      const hash = text => createHash('sha256').update(text, 'utf8').digest('hex');
      const tail = source.slice(source.indexOf(TAIL_ANCHOR));
      const tev = source.slice(source.indexOf(TEV_ANCHOR));
      assert.deepEqual([hash(tail), hash(tev), tev.length],
        [NEW_TAIL_SHA_V6685, NEW_TEV_SHA_V6685, NEW_TEV_LEN_V6685]);
    }
    console.log('REVERT', path);
  }
} else shallowSkip('v6685', '需要 v6.684 commit');

const gate = 'if (!/^[0-9]+$/.test(cid) && !TPOOL.has(cid)) return null;';
const mutations = [
  ['player', gate, 'if (!/^[0-9]+$/.test(cid)) return null;'],
  ['archiveFakeBlocked', gate, 'if (!/^[0-9]+(?:-[0-9]+)?$/.test(cid)) return null;'],
  ['malformedBlocked', gate, 'if (!cid) return null;'],
  ['countBlocked', 'if (!Number.isInteger(n) || n < 1 || n > 60) return null;', 'if (!Number.isInteger(n) || n < 0 || n > 60) return null;'],
  ['duplicateRowsMerge', 'merged.set(cid, (merged.get(cid) || 0) + n);', 'merged.set(cid, n);'],
];
for (const [name, before, after] of mutations) {
  const normalizer = codeBetween(current, 'function dpNormalizeEntries(raw)', '// ── 牌組合法性');
  assert.equal(normalizer.split(before).length, 2, '突變位置 ' + name);
  const mutated = current.replace(normalizer, normalizer.replace(before, after));
  const result = await results(mutated);
  assert.equal(result[name], false, '存活突變 ' + name);
  console.log('MUTATION', name);
}