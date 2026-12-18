// v6.731 還原表，保持歷史守衛原版行為。
import assert from 'node:assert/strict';
import { revertV6732IfPresent } from './revert-v6732-permanent-tourn-replays.mjs';

const EDITS = {
 "oracle-admin/server_admin_patch.js": {
  "marker": "// >>> v212-muse-history-range",
  "pairs": [
   [
    "        return typeof v === 'string' && /^[0-9]{1,13}$/.test(v) && Number(v) <= max ? Number(v) : NaN;\n      };\n      // >>> v212-muse-history-range\n      // 站長 2026-12-18：歷史歸檔可查全部年份，預設仍讀最近七天，保留每頁與節流上限。\n      const days = q.days === 'all' ? 'all' : num('days', 7, Number.MAX_SAFE_INTEGER);\n      const limit = num('limit', 50, 200);\n      const until = num('until', now + 1, now + 1);\n      const since = num('since', days === 'all' ? 0 : Math.max(0, until - days * RO_TOURN_DAY), now);\n      // <<< v212-muse-history-range\n      const offset = num('offset', 0, 20000);\n      const archetype = q.archetype === undefined ? '' : q.archetype;\n      const onlyWins = q.onlyWins === '1';\n      if ((days !== 'all' && (!Number.isFinite(days) || days < 1)) ||\n          !Number.isFinite(limit + since + until + offset) || limit < 1 || until <= since) return null;\n      if (typeof archetype !== 'string' || (q.archetype !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(archetype))) return null;\n      if (q.onlyWins !== undefined && q.onlyWins !== '0' && !onlyWins) return null;\n",
    "        return typeof v === 'string' && /^[0-9]{1,13}$/.test(v) && Number(v) <= max ? Number(v) : NaN;\n      };\n      const days = num('days', 7, 30);\n      const limit = num('limit', 50, 200);\n      const until = num('until', now + 1, now + 1);\n      const since = Math.max(now - 30 * RO_TOURN_DAY, num('since', until - days * RO_TOURN_DAY, now));\n      const offset = num('offset', 0, 20000);\n      const archetype = q.archetype === undefined ? '' : q.archetype;\n      const onlyWins = q.onlyWins === '1';\n      if (!Number.isFinite(days + limit + since + until + offset) || days < 1 || limit < 1 || until <= since) return null;\n      if (typeof archetype !== 'string' || (q.archetype !== undefined && !/^[A-Za-z0-9_-]{1,64}$/.test(archetype))) return null;\n      if (q.onlyWins !== undefined && q.onlyWins !== '0' && !onlyWins) return null;\n"
   ],
   [
    "      if (Object.keys(q).length !== 1 || !m) { roTournError(res, 400, 'matchId 不正確'); return null; }\n      const archive = await db.collection('tournamentArchives').findOne({\n        _id: 'arch_' + m[1], finishedAt: { $gte: 0, $lte: now },\n        matches: { $elemMatch: { round: Number(m[2]), idx: Number(m[3]), status: 'done', bye: { $ne: true }, noShow: { $ne: true }, doubleNoShow: { $ne: true } } },\n      }, { projection: { _id: 1 }, hint: '_id_', maxTimeMS: 1000 });\n      if (!archive) { roTournError(res, 404, '找不到已歸檔且實際完賽的對局'); return null; }\n      return mid;\n    }\n",
    "      if (Object.keys(q).length !== 1 || !m) { roTournError(res, 400, 'matchId 不正確'); return null; }\n      const archive = await db.collection('tournamentArchives').findOne({\n        _id: 'arch_' + m[1], finishedAt: { $gte: now - 30 * RO_TOURN_DAY, $lte: now },\n        matches: { $elemMatch: { round: Number(m[2]), idx: Number(m[3]), status: 'done', bye: { $ne: true }, noShow: { $ne: true }, doubleNoShow: { $ne: true } } },\n      }, { projection: { _id: 1 }, hint: '_id_', maxTimeMS: 1000 });\n      if (!archive) { roTournError(res, 404, '只開放最近 30 天內已歸檔的對局'); return null; }\n      return mid;\n    }\n"
   ],
   [
    "        }\n      } finally { await cursor.close(); }\n      return res.json({ roBattle: 2, matchId: mid, batches, available: batches.length > 0 });\n    }));\n    // <<< v211-muse-tournament-pages\n",
    "        }\n      } finally { await cursor.close(); }\n      return res.json({ roBattle: 2, matchId: mid, batches });\n    }));\n    // <<< v211-muse-tournament-pages\n"
   ]
  ]
 },
 "oracle-admin/admin.html": {
  "marker": "SITE_VERSION_HINT = '6.731'",
  "pairs": [
   [
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.731';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n",
    "//   ⚠ 這只影響「門檻高於現行版本」那句紅字警告要不要出現 —— 過期了最多是多叫一次，\n//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.730';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n//   ⚠ 不可以用 parseFloat 或字串比：'10.0' vs '6.159' 字串比會判反。\n"
   ]
  ]
 },
 "src/lib/version.ts": {
  "marker": "VERSION = '6.731'",
  "pairs": [
   [
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.731';\n",
    " * 讓使用者確認瀏覽器是否同步到最新版本（vs 快取舊版）。\n */\nexport const VERSION = '6.730';\n"
   ]
  ]
 },
 "static/site-version.txt": {
  "marker": "6.731",
  "pairs": [
   [
    "6.731\n",
    "6.730\n"
   ]
  ]
 }
};

export function revertV6731IfPresent(path, source) {
  let text = revertV6732IfPresent(path, source);
  const edit = EDITS[path];
  if (!edit || !text.includes(edit.marker)) return text;
  for (const [from, to] of edit.pairs) {
    assert.equal(text.split(from).length, 2, 'v6731 還原錨點：' + path);
    text = text.replace(from, () => to);
  }
  return text;
}
