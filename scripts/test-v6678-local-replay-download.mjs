// v6.678 守衛：本機雙人對戰結束時也可以下載復盤檔（玩家建議，站長 2026-11-30）
//   「本機雙人對戰的時候，結束時，也提供下載對戰檔案留存的功能(但不用像跟玩家對戰一樣自動存最新的10場)」
// 【A】
//   A1 replayLocalDownloadOnly 真值表：本機雙人 ⇒ 記；vs AI、線上、錦標賽、回放、觀戰、admin、沒有對局 ⇒ 不記（由這條）
//   A2 記錄 effect 兩種情況都會跑（線上存裝置／本機只給下載）
//   A3 只有線上存進裝置：saveReplay、saveInProgress、讀回進行中、問對手原型都綁 _store（mode === 'online'）
//   A4 終局兩個視窗：已存進裝置才說「已自動存到這台裝置」；本機雙人改說「不會自動保存，請下載」
//   A5 終局視窗只認這一局的復盤檔（審查 P2-1：本機雙人打完改開 vs AI，結算視窗不會出現上一局的下載鈕）
//   （本機雙人實際跑一局的行為：test-v6560 W5 ——不存裝置、不存進度、結束時有一份 kind=local 的攤開紀錄可下載）
// 【H】HEAD-FAIL：BASE（v6.677）A1～A5 紅
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasBaseCommit, readBaseBlob, shallowSkip } from './lib/base-blob.mjs';
import { normEol } from './lib/eol-agnostic.mjs';
import { revertV6735IfPresent } from './lib/revert-v6735-gameover.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE_SHA = 'dbd4b42f';   // v6.677（main 上）
let pass = 0, fail = 0;
const ok = (n, c, x) => { if (c) { pass++; console.log('  PASS ' + n); } else { fail++; console.log('  FAIL ' + n + (x !== undefined ? ' — ' + String(x).slice(0, 300) : '')); } };

function judge(pgRaw) {
  const pg = normEol(pgRaw);
  const r = {};
  const m = pg.match(/const replayLocalDownloadOnly = \$derived\(([\s\S]*?)\);\n/);
  const ev = (o) => { try { /* eslint-disable-next-line no-new-func */ return new Function(...Object.keys(o), 'return (' + m[1] + ');')(...Object.values(o)); } catch { return 'ERR'; } };
  const base = { game: { id: 'x' }, isTournament: false, isTReplay: false, isTournSpectator: false, isAdminMode: false, mode: 'local', aiPlayerIndex: null };
  r.A1 = !!m && ev(base) === true
    && [{ aiPlayerIndex: 1 }, { aiPlayerIndex: 0 }, { mode: 'online' }, { mode: null }, { isTournament: true }, { isTReplay: true }, { isTournSpectator: true }, { isAdminMode: true }, { game: null }]
      .every((d) => ev({ ...base, ...d }) === false);
  r.A2 = /if \(!g \|\| !\(replayRecordable \|\| replayLocalDownloadOnly\)\) return;\s*untrack\(\(\) => onReplayGameState\(g\)\);/.test(pg);
  const a = pg.indexOf('function onReplayGameState(g: any) {');
  const fn = a < 0 ? '' : pg.slice(a, pg.indexOf('\n  }\n', a));
  r.A3 = /const _store = mode === 'online';/.test(fn)
    && /if \(_store\) replayFetchOppArchetype\(g\);/.test(fn)
    && /if \(_store\) loadInProgress\(g\.id\)\.then\(/.test(fn)
    && /if \(_store && half !== _replayLastHalf\) \{/.test(fn)
    // ⭐v6.681（Rule 40）：等寫入確認才算已存
    && /if \(data\) \{\s*lastSavedReplay = data; lastReplayStored = false; replaySaveState = _store \? 'saving' : 'local';\s*if \(_store\) \{ const d = data; void saveReplay\(d\)\.then\(\(sid\) => \{ if \(lastSavedReplay !== d\) return; lastReplayStored = !!sid; replaySaveState = sid \? 'saved' : 'failed'; \}/.test(fn)
    && (fn.match(/saveReplay\(|saveInProgress\(/g) || []).length === 2;
  r.A4 = (pg.match(/\{#if replayForThisGame && !isTReplay && lastReplayStored\}<p class="muted small replay-saved-note">🎞️ 這場已自動存到這台裝置/g) || []).length === 2
    && (pg.match(/\{#if replayForThisGame && !isTReplay && (?:!lastReplayStored|replaySaveState === 'local')\}<p class="muted small replay-saved-note">🎞️ 本機雙人對戰不會自動保存；想留存請按「下載復盤檔」/g) || []).length === 2   /* ⭐v6.681（Rule 40）改看 replaySaveState */
    && (pg.match(/\{#if replayForThisGame && !isTReplay\}<button class="btn-secondary" onclick=\{downloadLastReplay\}/g) || []).length === 2
    && /\{ lastSavedReplay = null; lastReplayStored = false;(?: replaySaveState = 'none';)? \}/.test(fn);
  // A5：只認這一局的檔（實跑 derived 的式子）＋下載也用它
  const m5 = pg.match(/const replayForThisGame = \$derived\(([\s\S]*?)\);\n/);
  const ev5 = (o) => { try { /* eslint-disable-next-line no-new-func */ return new Function(...Object.keys(o), 'return (' + m5[1] + ');')(...Object.values(o)); } catch { return 'ERR'; } };
  const rep = { meta: { gameId: 'g1' } };
  r.A5 = !!m5 && ev5({ lastSavedReplay: rep, game: { id: 'g1' } }) === rep && ev5({ lastSavedReplay: rep, game: { id: 'g2' } }) === null
    && ev5({ lastSavedReplay: rep, game: null }) === null && ev5({ lastSavedReplay: null, game: { id: 'g1' } }) === null
    && /if \(replayForThisGame\) await downloadReplayFile\(replayForThisGame\);/.test(pg)
    && !/\{#if lastSavedReplay && !isTReplay/.test(pg);
  return r;
}
const LABEL = {
  A1: '★★★ A1 只有本機雙人（不含 vs AI）多記一份給下載',
  A2: '★★★ A2 記錄 effect 線上與本機雙人都會跑',
  A3: '★★★ A3 只有線上存進裝置（存檔、進度、讀回、問原型都綁 _store）',
  A4: '★★ A4 終局視窗：存了才說已存；本機雙人提示要下載；下載鈕兩處都在',
  A5: '★★★ A5 終局視窗只認這一局的復盤檔（換到 vs AI／錦標賽不會出現上一局的下載鈕）',
};
// ⭐v6.735（Rule 40，站長 2026-12-19）結算視窗的復盤狀態與下載鈕收進兩個視窗共用的 gameoverExtras（只寫一份）：
//   本守衛數「兩個視窗各一份」守的是 v6.734 以前的結構 ⇒ 先退回 v6.735 的改動再驗；現行結構由 test-v6735-gameover-tidy.mjs B1／C1／C4 守。
const H = judge(revertV6735IfPresent('src/routes/game/+page.svelte', readFileSync(join(ROOT, 'src/routes/game/+page.svelte'), 'utf8')));
for (const k of Object.keys(LABEL)) ok(LABEL[k], H[k] === true);
{
  const pkg = readFileSync(join(ROOT, 'package.json'), 'utf8');
  ok('G1 本檔在 npm test chain 裡恰好一次', (pkg.match(/test-v6678-local-replay-download\.mjs/g) || []).length === 1);
}
console.log('\n【H】HEAD-FAIL');
if (hasBaseCommit(ROOT, BASE_SHA)) {
  const B = judge(readBaseBlob(ROOT, BASE_SHA, 'src/routes/game/+page.svelte').out), reds = [];
  for (const k of Object.keys(LABEL)) { ok(`★★★[H] v6.677：${k} 紅`, B[k] === false); if (!B[k]) reds.push(k); }
  console.log('  （BASE 紅：' + reds.join(' ') + '）');
} else shallowSkip('v6678 H', '需要 v6.677 commit');
console.log(`\n=== v6.678 本機雙人復盤下載：${pass} PASS / ${fail} FAIL ===`);
process.exit(fail ? 1 : 0);
