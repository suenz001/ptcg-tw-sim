// v6725 歷史守衛的精確還原，逐區塊回到 v6724（工具產生：比對 BASE blob 與本版，當場驗證可逐位元還原）。
import assert from 'node:assert/strict';
import { normEol } from './eol-agnostic.mjs';
import { revertV6726IfPresent } from './revert-v6726-friend-invite.mjs';

export const V6725_PAIRS = {
 "oracle-admin/admin.html": [
  [
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.725';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n",
   "//     絕不影響版本閘本身的行為（門檻是伺服器給的，擋人判斷在玩家端且處處 fail-open）。\nwindow.SITE_VERSION_HINT = '6.724';\n// v6.160 十進位版本比較（與 src/lib/version-compare.ts 同語義：minor 右補 0 到等長再比）。\n"
  ]
 ],
 "oracle-admin/server_admin_patch.js": [
  [
   "  // Firebase ID token auth middleware\n  // >>> v207-readonly-stats-token\n  // ⭐server v2.07（v6.725，站長 2026-12-14）：小秘書（muse 帳號，SSH 強制指令）要定時讀 admin 的牌組統計做宣傳貼文。\n  //   只開放三支「只有彙總數字、不含 uid／email」的統計端點的 GET（白名單），用主機上的唯讀權杖檔驗證，不給任何 Firebase 管理員權限。\n  //   ⚠ 四道條件全部成立才放行（否則照舊走 Firebase 管理員驗證）：\n  //     ① GET／HEAD 而且路徑在白名單；② 請求直接打到本機 node（遠端位址是迴路位址）；\n  //     ③ 沒有任何代理標頭（cf-ray、cf-connecting-ip、x-forwarded-for、x-real-ip）⇒ 經 Cloudflare 隧道／nginx 進來的外部請求一律不認；\n  //     ④ 標頭 x-ptcg-readonly-stats 與權杖檔內容相同（固定時間比對；檔案不存在、太短 ⇒ 整個功能關閉）。\n  //   權杖檔 /opt/ptcg/api/.readonly-stats-token：擁有者 ubuntu、群組 muse、權限 640（node 與 muse 的唯讀程式讀得到，其他人讀不到）。\n  //   檔案內容 60 秒重讀一次（換權杖不必重啟）。\n  const READONLY_STATS_PATHS = new Set(['/api/admin/deck-archetype-stats', '/api/admin/deck-archetype-matchups', '/api/admin/deck-archetype-detail']);\n  const READONLY_STATS_TOKEN_FILE = '/opt/ptcg/api/.readonly-stats-token';\n  let _roTok = { at: 0, v: null, warnedAt: 0 };\n  function _readonlyStatsToken() {\n    const now = Date.now();\n    if (now - _roTok.at < 60000) return _roTok.v;\n    let v = null, problem = null;\n    try {\n      // fs：本 IIFE 開頭已 await import('fs')（宿主是 ESM，沒有 require）\n      const t = String(fs.readFileSync(READONLY_STATS_TOKEN_FILE, 'utf8') || '').trim();\n      v = t.length >= 32 ? t : null;\n      if (!v) problem = '權杖少於 32 字，唯讀統計已關閉';\n    } catch (e) {\n      v = null;\n      // 檔案不存在＝刻意關閉，不記；其他錯誤（權限設錯等）才記（審查 P3）\n      if (!(e && e.code === 'ENOENT')) problem = '讀不到權杖檔（' + String((e && (e.code || e.message)) || e).slice(0, 60) + '），唯讀統計已關閉';\n    }\n    if (problem && now - _roTok.warnedAt >= 10 * 60000) {\n      try { console.warn('[readonly-stats] ' + problem); } catch (_e2) { /* ignore */ }\n      _roTok.warnedAt = now;\n    }\n    _roTok = { at: now, v, warnedAt: _roTok.warnedAt };\n    return v;\n  }\n  function readonlyStatsAllowed(req) {\n    try {\n      const m = String(req.method || '').toUpperCase();\n      if (m !== 'GET' && m !== 'HEAD') return false;\n      if (!READONLY_STATS_PATHS.has(String(req.path || ''))) return false;\n      const h = req.headers || {};\n      if (h['cf-ray'] || h['cf-connecting-ip'] || h['x-forwarded-for'] || h['x-real-ip']) return false;\n      const ra = String((req.socket && req.socket.remoteAddress) || '');\n      if (ra !== '127.0.0.1' && ra !== '::1' && ra !== '::ffff:127.0.0.1') return false;\n      const given = h['x-ptcg-readonly-stats'];\n      if (typeof given !== 'string' || !given) return false;\n      const tok = _readonlyStatsToken();\n      if (!tok) return false;\n      // 固定時間比對（宿主是 ESM、沒有 require('crypto')）：長度不同直接拒絕，相同長度逐字元 XOR 累加\n      if (given.length !== tok.length) return false;\n      let diff = 0;\n      for (let i = 0; i < tok.length; i++) diff |= given.charCodeAt(i) ^ tok.charCodeAt(i);\n      return diff === 0;\n    } catch (_e) { return false; }\n  }\n  // <<< v207-readonly-stats-token\n  async function requireFirebaseAdmin(req, res, next) {\n    // >>> v207-readonly-stats-gate\n    if (readonlyStatsAllowed(req)) { req.adminUser = { uid: 'readonly-stats', email: 'readonly-stats@localhost', readonly: true }; return next(); }\n    // <<< v207-readonly-stats-gate\n    if (!fbInitialized || !adminAuth) {\n",
   "  // Firebase ID token auth middleware\n  async function requireFirebaseAdmin(req, res, next) {\n    if (!fbInitialized || !adminAuth) {\n"
  ]
 ],
 "src/lib/version.ts": [
  [
   " */\nexport const VERSION = '6.725';\n",
   " */\nexport const VERSION = '6.724';\n"
  ]
 ],
 "static/site-version.txt": [
  [
   "6.725\n",
   "6.724\n"
  ]
 ]
};

export function revertV6725IfPresent(path, source) {
  let text = revertV6726IfPresent(path, normEol(String(source)));   // 鏈：先回到 v6.725
  const pairs = V6725_PAIRS[path];
  if (!pairs || !pairs.every(([from]) => text.includes(from))) return text;
  for (const [index, [from, to]] of pairs.entries()) {
    assert.equal(text.split(from).length, 2, 'v6725 還原錨點變動 ' + path + ' #' + (index + 1));
    text = text.replace(from, () => to);
  }
  return text;
}
