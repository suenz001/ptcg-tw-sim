// v6.732 還原表；歷史守衛只還原本文確實改動的快照保存段。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6754Tail } from './revert-v6754-sol-review.mjs';   // ⭐v6.754 動到公布欄 API（錦標賽區塊錨點往後那一段）
import { revertV6733IfPresent } from './revert-v6733-site-account.mjs';   // ⭐v6.733：還原鏈由新到舊，先退回 v6.732

const EDITS = {
 "oracle-admin/server_admin_patch.js": {
  "marker": "// >>> v213-replay-permanent-steps",
  "pairs": [
   [
    "    //   讀取端 GET /api/replay/tourn-steps：開放條件與 /api/tournament/replay 完全相同（已結束或賽事已歸檔）；\n    //     回傳 base64 的 gzip 包，由瀏覽器自己解壓（伺服器不做解壓＋再壓縮）；回哨兵 replayStepsApi:1，舊伺服器 404 ⇒ 前端照用半回合格。\n    // >>> v213-replay-permanent-steps\n    // 站長擴充主機硬碟後裁定永久保存錦標賽復盤；既有 TTL 索引已由維護作業移除，不再自動建立。\n    const TREPSTEP = db.collection('tournamentReplaySteps');\n    TREPSTEP.createIndex({ matchId: 1, firstVer: 1 }).catch(() => { /* best-effort */ });\n    const REPLAY_STEPS_ENABLED = true;   // 出事一鍵關（只關記錄；讀取端照常回已存的）\n    // <<< v213-replay-permanent-steps\n    const REPLAY_STEPS_MAX_PER_BATCH = 40;\n    const REPLAY_STEPS_MAX_BUFFERS = 200;   // 同時進行中的對局上限（超過就先寫出最久沒動的那一場）。⭐server v1.81：128→200（目標 200 人以上同時參賽＋並行社群賽；每場緩衝在換手時就寫出，通常只有幾格）\n",
    "    //   讀取端 GET /api/replay/tourn-steps：開放條件與 /api/tournament/replay 完全相同（已結束或賽事已歸檔）；\n    //     回傳 base64 的 gzip 包，由瀏覽器自己解壓（伺服器不做解壓＋再壓縮）；回哨兵 replayStepsApi:1，舊伺服器 404 ⇒ 前端照用半回合格。\n    const TREPSTEP = db.collection('tournamentReplaySteps');\n    TREPSTEP.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { /* TTL best-effort */ });\n    TREPSTEP.createIndex({ matchId: 1, firstVer: 1 }).catch(() => { /* best-effort */ });\n    const REPLAY_STEPS_ENABLED = true;   // 出事一鍵關（只關記錄；讀取端照常回已存的）\n    const REPLAY_STEPS_TTL_MS = 90 * 24 * 3600 * 1000;   // 與 snapshotTurn 的 REPLAY_TTL_MS 相同（90 天）\n    const REPLAY_STEPS_MAX_PER_BATCH = 40;\n    const REPLAY_STEPS_MAX_BUFFERS = 200;   // 同時進行中的對局上限（超過就先寫出最久沒動的那一場）。⭐server v1.81：128→200（目標 200 人以上同時參賽＋並行社群賽；每場緩衝在換手時就寫出，通常只有幾格）\n"
   ],
   [
    "        matchId, eventId: b.eventId || null,\n        at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,\n      })).catch(() => { /* 重複 _id／寫入失敗：回放端退回半回合格 */ });\n    }\n",
    "        matchId, eventId: b.eventId || null,\n        at: steps[0].at, firstVer: steps[0].ver, n: steps.length, gz,\n        expireAt: new Date(Date.now() + REPLAY_STEPS_TTL_MS),\n      })).catch(() => { /* 重複 _id／寫入失敗：回放端退回半回合格 */ });\n    }\n"
   ],
   [
    "      } catch (e) { res.status(500).json({ error: e.message }); }\n    });\n    // >>> v213-replay-permanent-turns\n    // v0.81 對戰回放:逐回合盤面快照存獨立 collection(不塞TMATCH避免既有無projection查詢讀放大);原先 TTL 90天，v2.13 起永久保存;冪等upsert;fire-and-forget。\n    const TREPLAY = db.collection('tournamentReplayTurns');\n    // v6.119：回放快照是全站最大的 collection 之一（每半回合一份完整盤面），\n    //   但 find({ matchId })（看回放，行為公開端點）與 deleteMany({ matchId })（重賽清舊局）\n    //   以前都是全表掃。\n    TREPLAY.createIndex({ matchId: 1 }).catch(() => { /* best-effort，已存在即略過 */ });\n    const REPLAY_SNAPSHOT_ENABLED = true;  // 出事一鍵關\n    function snapshotTurn(matchId, eventId, gs) {\n      if (!REPLAY_SNAPSHOT_ENABLED || !matchId || !gs) return;\n",
    "      } catch (e) { res.status(500).json({ error: e.message }); }\n    });\n    // v0.81 對戰回放:逐回合盤面快照存獨立 collection(不塞TMATCH避免既有無projection查詢讀放大);TTL 90天;冪等upsert;fire-and-forget。\n    const TREPLAY = db.collection('tournamentReplayTurns');\n    TREPLAY.createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }).catch(() => { /* TTL index best-effort */ });\n    // v6.119：回放快照是全站最大的 collection 之一（90 天 × 每半回合一份完整盤面），\n    //   但 find({ matchId })（看回放，行為公開端點）與 deleteMany({ matchId })（重賽清舊局）\n    //   以前都是全表掃。\n    TREPLAY.createIndex({ matchId: 1 }).catch(() => { /* best-effort，已存在即略過 */ });\n    const REPLAY_SNAPSHOT_ENABLED = true;  // 出事一鍵關\n    const REPLAY_TTL_MS = 90 * 24 * 3600 * 1000;\n    function snapshotTurn(matchId, eventId, gs) {\n      if (!REPLAY_SNAPSHOT_ENABLED || !matchId || !gs) return;\n"
   ],
   [
    "        const state = Object.assign({}, gs); state.log = [];  // strip log(佔~73%;逐回合文字由 finalLog 供)\n        // key 每半回合唯一:同 turn 的先攻/後攻靠 activePlayerIndex 區分,不碰撞(舊 v0.81 的 _t{turn} 格式不同→不衝突)\n        TREPLAY.updateOne({ _id: matchId + '_t' + turn + '_p' + ap }, { $setOnInsert: { matchId, eventId: eventId || null, turn, activePlayerIndex: ap, logLen, state, createdAt: Date.now() } }, { upsert: true }).catch(() => { /* fire-and-forget,缺回合回放端 fallback */ });\n      } catch (e) { /* 絕不影響對戰 */ }\n    }\n    // <<< v213-replay-permanent-turns\n    try { await TMATCH.createIndex({ eventId: 1 }); } catch (e) { /* v0.70：去重查詢走 eventId,建索引(best-effort) */ }\n    // v6.120：排程器每 30 秒對每個 running 賽事做 find({ eventId, status }) / find({ eventId, round, status })。\n",
    "        const state = Object.assign({}, gs); state.log = [];  // strip log(佔~73%;逐回合文字由 finalLog 供)\n        // key 每半回合唯一:同 turn 的先攻/後攻靠 activePlayerIndex 區分,不碰撞(舊 v0.81 的 _t{turn} 格式不同→不衝突)\n        TREPLAY.updateOne({ _id: matchId + '_t' + turn + '_p' + ap }, { $setOnInsert: { matchId, eventId: eventId || null, turn, activePlayerIndex: ap, logLen, state, createdAt: Date.now(), expireAt: new Date(Date.now() + REPLAY_TTL_MS) } }, { upsert: true }).catch(() => { /* fire-and-forget,缺回合回放端 fallback */ });\n      } catch (e) { /* 絕不影響對戰 */ }\n    }\n    try { await TMATCH.createIndex({ eventId: 1 }); } catch (e) { /* v0.70：去重查詢走 eventId,建索引(best-effort) */ }\n    // v6.120：排程器每 30 秒對每個 running 賽事做 find({ eventId, status }) / find({ eventId, round, status })。\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "SITE_VERSION_HINT = '6.732'",
  "pairs": [
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.732';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.731';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "VERSION = '6.732'",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.732';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.731';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.732",
  "pairs": [
   [
    "6.732\n",
    "6.731\n"
   ]
  ]
 }
};

const TAIL_PAIRS = [2, 3].map(i => EDITS['oracle-admin/server_admin_patch.js'].pairs[i]);

function restore(source, pairs, marker, path) {
  let text = normEol(source);
  if (!text.includes(marker)) return text;
  for (const [from, to] of pairs) {
    // ⭐v6.733 修 v6.732 的還原鏈：錦標賽區塊的兩組（TAIL_PAIRS）可能已經先被 revertV6732Tail 退回過
    //   （v6671 D 段走 tourn-revert 的 tail 轉接，之後又經 revertV6725IfPresent 整檔還原），這時跳過、不要誤報錨點不見（CI 因此紅）。
    if (!text.includes(from) && text.split(to).length === 2) continue;
    assert.equal(text.split(from).length, 2, 'v6732 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
export function revertV6732Tail(source) {
  return restore(revertV6754Tail(source), TAIL_PAIRS, '// >>> v213-replay-permanent-turns', '錦標賽區塊');
}
export function revertV6732IfPresent(path, source) {
  source = revertV6733IfPresent(path, source);
  const edit = EDITS[path];
  return edit ? restore(source, edit.pairs, edit.marker, path) : normEol(source);
}
export const NEW_TAIL_SHA_V6732 = '2874497d57a0d495d6f6f67dfa522beb73b5ac6ac77f70c2153f4da590f01176';
export const NEW_TEV_SHA_V6732 = '9020e687b279369343c2cc5ea9fd2073b0dfd0946cfeaa016d1deecb749eed12';
export const NEW_TEV_LEN_V6732 = 269063;
